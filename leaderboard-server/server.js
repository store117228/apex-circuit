'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { attachMpWebSocket } = require('./mp-ws');
const USE_MOCK_DB = process.env.APEX_MOCK_DB === '1';

// Load optional firebase-applet-config.json fallback
let appCfg = {};
try {
  const cfgPath = path.join(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    appCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  }
} catch (err) {
  console.warn('Could not read firebase-applet-config.json:', err.message);
}

const PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT || appCfg.projectId || undefined;
const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || appCfg.firestoreDatabaseId || 'apex-circuit-db';
const PORT = Number(process.env.PORT) || 8080;
const ADMIN_PASSCODE = String(process.env.ADMIN_PASSCODE || '4012');

function cloneDocData(data) {
  if (data === undefined || data === null) return data;
  return JSON.parse(JSON.stringify(data));
}

function createMockFirestore() {
  const collections = new Map();
  let txQueue = Promise.resolve();

  function ensureCol(name) {
    let col = collections.get(name);
    if (!col) {
      col = new Map();
      collections.set(name, col);
    }
    return col;
  }

  function makeSnap(id, ref, raw) {
    const exists = raw !== undefined;
    const copy = exists ? cloneDocData(raw) : undefined;
    return {
      id,
      ref,
      exists,
      data: () => (exists ? cloneDocData(copy) : undefined),
    };
  }

  function applySet(colName, id, data, options) {
    const col = ensureCol(colName);
    if (options && options.merge && col.has(id)) {
      const merged = Object.assign({}, cloneDocData(col.get(id)), cloneDocData(data));
      col.set(id, merged);
    } else {
      col.set(id, cloneDocData(data));
    }
  }

  function applyUpdate(colName, id, patch) {
    const col = ensureCol(colName);
    if (!col.has(id)) {
      const err = new Error(`NOT_FOUND: ${colName}/${id}`);
      err.code = 5;
      throw err;
    }
    const merged = Object.assign({}, cloneDocData(col.get(id)), cloneDocData(patch));
    col.set(id, merged);
  }

  function applyDelete(colName, id) {
    const col = ensureCol(colName);
    col.delete(id);
  }

  function makeDocRef(colName, id) {
    return {
      id,
      path: `${colName}/${id}`,
      _colName: colName,
      get: async () => makeSnap(id, makeDocRef(colName, id), ensureCol(colName).get(id)),
      set: async (data, options) => {
        applySet(colName, id, data, options);
      },
      update: async (patch) => {
        applyUpdate(colName, id, patch);
      },
      delete: async () => {
        applyDelete(colName, id);
      },
    };
  }

  function makeQuery(colName, filters, maxCount) {
    return {
      where(field, op, value) {
        return makeQuery(colName, filters.concat([{ field, op, value }]), maxCount);
      },
      limit(n) {
        return makeQuery(colName, filters, Math.max(0, Number(n) || 0));
      },
      async get() {
        const col = ensureCol(colName);
        const docs = [];
        for (const [id, raw] of col.entries()) {
          let match = true;
          for (const f of filters) {
            const val = raw ? raw[f.field] : undefined;
            if (f.op === '==') {
              if (val !== f.value) {
                match = false;
                break;
              }
            } else if (f.op === '!=') {
              if (val === f.value) {
                match = false;
                break;
              }
            } else if (f.op === '<') {
              if (!(val < f.value)) {
                match = false;
                break;
              }
            } else if (f.op === '<=') {
              if (!(val <= f.value)) {
                match = false;
                break;
              }
            } else if (f.op === '>') {
              if (!(val > f.value)) {
                match = false;
                break;
              }
            } else if (f.op === '>=') {
              if (!(val >= f.value)) {
                match = false;
                break;
              }
            } else {
              match = false;
              break;
            }
          }
          if (match) {
            docs.push(makeSnap(id, makeDocRef(colName, id), raw));
            if (maxCount !== null && docs.length >= maxCount) break;
          }
        }
        return {
          empty: docs.length === 0,
          size: docs.length,
          docs,
          forEach(cb) {
            docs.forEach(cb);
          },
        };
      },
    };
  }

  return {
    collection(colName) {
      return {
        doc: (id) => makeDocRef(colName, String(id)),
        where: (field, op, value) => makeQuery(colName, [{ field, op, value }], null),
        limit: (n) => makeQuery(colName, [], Math.max(0, Number(n) || 0)),
        get: () => makeQuery(colName, [], null).get(),
      };
    },
    batch() {
      const ops = [];
      return {
        set(ref, data, options) {
          ops.push(() => applySet(ref._colName, ref.id, data, options));
        },
        update(ref, patch) {
          ops.push(() => applyUpdate(ref._colName, ref.id, patch));
        },
        delete(ref) {
          ops.push(() => applyDelete(ref._colName, ref.id));
        },
        async commit() {
          for (const op of ops) op();
        },
      };
    },
    runTransaction(fn) {
      const run = txQueue.then(async () => {
        const staged = [];
        const tx = {
          async get(ref) {
            return makeSnap(ref.id, ref, ensureCol(ref._colName).get(ref.id));
          },
          set(ref, data, options) {
            staged.push(() => applySet(ref._colName, ref.id, data, options));
          },
          update(ref, patch) {
            staged.push(() => applyUpdate(ref._colName, ref.id, patch));
          },
          delete(ref) {
            staged.push(() => applyDelete(ref._colName, ref.id));
          },
        };
        const result = await fn(tx);
        for (const op of staged) op();
        return result;
      });
      txQueue = run.catch(() => {});
      return run;
    },
  };
}

let db;
if (USE_MOCK_DB) {
  db = createMockFirestore();
} else {
  const { Firestore } = require('@google-cloud/firestore');
  db = new Firestore({
    projectId: PROJECT_ID,
    databaseId: DATABASE_ID,
  });
}

const RECORDS_COL = 'leaderboard_records';
const GHOSTS_COL = 'leaderboard_ghosts';
const PLAYERS_COL = 'players';
const STUDIO_COL = 'studio_config';
const STUDIO_DOC = 'live';
const DEFAULT_MAX_BODY_BYTES = 16 * 1024;
const GHOST_MAX_BODY_BYTES = 128 * 1024;
const STUDIO_MAX_BODY_BYTES = 512 * 1024;
const GHOST_CACHE_TTL_MS = 30 * 1000;
const GHOST_MIN_SAMPLES = 12;
const GHOST_MAX_SAMPLES = 2400;
const GHOST_STRIDE = 6;
const PLAYER_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;
const REGISTRY_ID_RE = /^[a-zA-Z0-9_-]{2,48}$/;

// Canonical 10 competitive circuits synchronized with js/tracks.js (practice tracks excluded)
const BASE_TRACKS = {
  apex_gp: Object.freeze({ laps: 2, minSec: 45 }),
  sunset_touge: Object.freeze({ laps: 2, minSec: 45 }),
  winding_pass: Object.freeze({ laps: 3, minSec: 65 }),
  highspeed_ring: Object.freeze({ laps: 2, minSec: 36 }),
  seoul_ring: Object.freeze({ laps: 1, minSec: 35 }),
  seoul_downtown: Object.freeze({ laps: 3, minSec: 65 }),
  pibanryeong_uphill: Object.freeze({ laps: 1, minSec: 25 }),
  pibanryeong_downhill: Object.freeze({ laps: 1, minSec: 25 }),
  coastal_bay: Object.freeze({ laps: 2, minSec: 45 }),
  alpine_rally: Object.freeze({ laps: 2, minSec: 45 }),
};

const BASE_CAR_GROUP_MAP = {
  mx5: 'standard',
  gt86: 'standard',
  s2k: 'standard',
  wrx: 'standard',
  avante_n: 'standard',
  rx7: 'performance',
  exige: 'performance',
  boss_v8: 'performance',
  m4: 'performance',
  a45: 'performance',
  gt3: 'extreme',
  gtr: 'extreme',
  huracan: 'extreme',
  hellcat: 'extreme',
};

const VALID_CAR_GROUPS = new Set(['standard', 'performance', 'extreme']);

// Merge optional content-registry.json additions while keeping canonical 10 tracks / 14 cars intact
try {
  const regPath = path.join(__dirname, 'content-registry.json');
  if (fs.existsSync(regPath)) {
    const reg = JSON.parse(fs.readFileSync(regPath, 'utf8'));
    if (reg && typeof reg === 'object' && !Array.isArray(reg)) {
      const regTracks = reg.tracks;
      const addTrack = (id, spec) => {
        if (typeof id !== 'string' || !REGISTRY_ID_RE.test(id)) return;
        if (Object.prototype.hasOwnProperty.call(BASE_TRACKS, id)) return;
        if (!spec || typeof spec !== 'object' || Array.isArray(spec)) return;
        const laps = Math.round(Number(spec.laps));
        const minSec = Number(spec.minSec);
        if (!Number.isFinite(laps) || laps < 1 || laps > 20) return;
        if (!Number.isFinite(minSec) || minSec < 5 || minSec > 3600) return;
        BASE_TRACKS[id] = Object.freeze({ laps, minSec });
      };
      if (Array.isArray(regTracks)) {
        for (const item of regTracks) {
          if (item && typeof item === 'object') addTrack(item.id, item);
        }
      } else if (regTracks && typeof regTracks === 'object') {
        for (const [id, spec] of Object.entries(regTracks)) {
          addTrack(id, spec);
        }
      }

      const regCars = reg.cars;
      const addCar = (id, val) => {
        if (typeof id !== 'string' || !REGISTRY_ID_RE.test(id)) return;
        if (Object.prototype.hasOwnProperty.call(BASE_CAR_GROUP_MAP, id)) return;
        const group = typeof val === 'string' ? val : (val && typeof val === 'object' ? val.group : '');
        if (typeof group === 'string' && VALID_CAR_GROUPS.has(group)) {
          BASE_CAR_GROUP_MAP[id] = group;
        }
      };
      if (Array.isArray(regCars)) {
        for (const item of regCars) {
          if (item && typeof item === 'object') addCar(item.id, item.group);
        }
      } else if (regCars && typeof regCars === 'object') {
        for (const [id, val] of Object.entries(regCars)) {
          addCar(id, val);
        }
      }
    }
  }
} catch (err) {
  console.warn('Could not read content-registry.json:', err.message);
}

const VALID_TRACKS = Object.freeze(BASE_TRACKS);
const CAR_GROUP_MAP = Object.freeze(BASE_CAR_GROUP_MAP);
const VALID_GROUPS = new Set(['all', 'standard', 'performance', 'extreme']);

// Sliding-window in-memory rate limiter per IP
const rateBuckets = new Map();
function checkRateLimit(ip, kind, maxReq, windowMs) {
  const now = Date.now();
  const key = `${kind}:${ip}`;
  let arr = rateBuckets.get(key);
  if (!arr) {
    arr = [];
    rateBuckets.set(key, arr);
  }
  const cutoff = now - windowMs;
  while (arr.length > 0 && arr[0] <= cutoff) {
    arr.shift();
  }
  if (arr.length >= maxReq) {
    return false;
  }
  arr.push(now);
  if (rateBuckets.size > 5000) {
    const evictCutoff = now - Math.max(windowMs, 5 * 60 * 1000);
    for (const [k, v] of rateBuckets.entries()) {
      if (!v.length || v[v.length - 1] <= evictCutoff) rateBuckets.delete(k);
    }
  }
  return true;
}

function publicPlayerTag(playerId) {
  return crypto.createHash('sha256').update(`apex:${playerId}`).digest('hex').slice(0, 12);
}

function verifyPasscode(raw) {
  if (typeof raw !== 'string') return false;
  const a = crypto.createHash('sha256').update(raw.trim(), 'utf8').digest();
  const b = crypto.createHash('sha256').update(ADMIN_PASSCODE, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

function computeCollisionGrade(hits) {
  const n = Math.max(0, Math.round(Number(hits) || 0));
  if (n === 0) return 'S';
  if (n <= 2) return 'A';
  if (n <= 5) return 'B';
  if (n <= 9) return 'C';
  return 'D';
}

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    const parts = xff.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
}

function sendJson(res, statusCode, payload) {
  setCorsHeaders(res);
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, maxBytes = DEFAULT_MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const contentLength = Number(req.headers && req.headers['content-length']);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      req.pause();
      const err = new Error('payload_too_large');
      err.statusCode = 413;
      reject(err);
      return;
    }
    let total = 0;
    let settled = false;
    const chunks = [];
    req.on('data', (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        settled = true;
        chunks.length = 0;
        req.pause();
        const err = new Error('payload_too_large');
        err.statusCode = 413;
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        if (!raw.trim()) {
          resolve({});
          return;
        }
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          const err = new Error('invalid_json');
          err.statusCode = 400;
          reject(err);
          return;
        }
        resolve(parsed);
      } catch (_) {
        const err = new Error('invalid_json');
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function sanitizeNickname(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').replace(/\s+/g, ' ').trim();
  const chars = Array.from(cleaned);
  if (chars.length === 0) return '';
  return chars.slice(0, 16).join('');
}

function sanitizePlatform(raw) {
  return raw === 'mobile' ? 'mobile' : 'pc';
}

function sanitizeSectors(raw) {
  if (!Array.isArray(raw)) return [null, null, null];
  const out = [];
  for (let i = 0; i < 3; i++) {
    const v = raw[i];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= 3600) {
      out.push(Number(v.toFixed(3)));
    } else {
      out.push(null);
    }
  }
  return out;
}

function sanitizeToken(raw, fallback, maxLen = 24) {
  if (typeof raw !== 'string') return fallback;
  const s = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen);
  return s || fallback;
}

function sanitizeSetup(raw) {
  const src = isPlainObject(raw) ? raw : {};
  return {
    ecu: sanitizeToken(src.ecu, 'stock', 20),
    tire: sanitizeToken(src.tire, 'stock', 20),
    manualGear: Boolean(src.manualGear),
    tcsEnabled: src.tcsEnabled !== false,
  };
}

function sanitizeHitCount(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(999, Math.round(n));
}

// Strictly sort by total finish time ascending (collisions only affect grade in details)
function sortRecords(list) {
  return list.sort((a, b) => {
    const diff = Number(a.lapTime) - Number(b.lapTime);
    if (Math.abs(diff) > 1e-6) return diff;
    return Number(a.updatedAt || 0) - Number(b.updatedAt || 0);
  });
}

// In-memory cache for live studio config (refreshed on publish/reset or every 15s)
let studioConfigCache = null;
let studioConfigCacheAt = 0;
const STUDIO_CACHE_TTL_MS = 15 * 1000;

async function getStudioConfigPayload(forceFresh = false) {
  const now = Date.now();
  if (!forceFresh && studioConfigCache && now - studioConfigCacheAt < STUDIO_CACHE_TTL_MS) {
    return studioConfigCache;
  }
  const snap = await db.collection(STUDIO_COL).doc(STUDIO_DOC).get();
  if (!snap.exists) {
    studioConfigCache = {
      ok: true,
      version: 0,
      updatedAt: 0,
      cars: null,
      physics: null,
      sound: null,
    };
  } else {
    const d = snap.data() || {};
    studioConfigCache = {
      ok: true,
      version: Number(d.version || 0),
      updatedAt: Number(d.updatedAt || 0),
      cars: isPlainObject(d.cars) ? d.cars : null,
      physics: isPlainObject(d.physics) ? d.physics : null,
      sound: isPlainObject(d.sound) ? d.sound : null,
    };
  }
  studioConfigCacheAt = now;
  return studioConfigCache;
}

async function handleGetLeaderboard(res, url) {
  const trackId = url.searchParams.get('trackId') || '';
  if (!Object.prototype.hasOwnProperty.call(VALID_TRACKS, trackId)) {
    return sendJson(res, 400, { ok: false, error: 'invalid_track' });
  }
  const trackSpec = VALID_TRACKS[trackId];
  const groupParam = url.searchParams.get('group') || 'all';
  const group = VALID_GROUPS.has(groupParam) ? groupParam : 'all';
  const rawLimit = Number(url.searchParams.get('limit') || 50);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(100, Math.round(rawLimit))) : 50;
  const playerIdParam = url.searchParams.get('playerId') || '';
  const playerId = PLAYER_ID_RE.test(playerIdParam) ? playerIdParam : '';

  // Single-field equality query so no composite Firestore index is required
  const snap = await db.collection(RECORDS_COL).where('trackId', '==', trackId).get();
  const docs = [];
  snap.forEach((doc) => {
    const d = doc.data();
    if (!d || typeof d.lapTime !== 'number' || !Number.isFinite(d.lapTime) || d.lapTime <= 0) return;
    if (group !== 'all' && d.carGroup !== group) return;
    docs.push(d);
  });

  sortRecords(docs);
  const leaderTime = docs.length > 0 ? Number(docs[0].lapTime) : null;
  let myBest = null;

  const ranked = docs.map((d, idx) => {
    const isMe = Boolean(playerId && d.playerId === playerId);
    const wallHits = sanitizeHitCount(d.wallHits);
    const carHits = sanitizeHitCount(d.carHits);
    const collisionHits = Number.isFinite(Number(d.collisionHits))
      ? Math.max(0, Math.round(Number(d.collisionHits)))
      : wallHits + carHits;
    const collisionGrade =
      typeof d.collisionGrade === 'string' && /^[SABCD]$/.test(d.collisionGrade)
        ? d.collisionGrade
        : computeCollisionGrade(collisionHits);
    const targetLaps = Number.isFinite(Number(d.targetLaps)) && Number(d.targetLaps) > 0
      ? Math.round(Number(d.targetLaps))
      : trackSpec.laps;
    const entry = {
      rank: idx + 1,
      playerTag: publicPlayerTag(d.playerId || ''),
      isMe,
      nickname: d.nickname || 'DRIVER',
      trackId: d.trackId,
      carId: d.carId,
      carGroup: d.carGroup,
      lapTime: Number(d.lapTime),
      targetLaps,
      wallHits,
      carHits,
      collisionHits,
      collisionGrade,
      gapSec: leaderTime !== null ? Number((Number(d.lapTime) - leaderTime).toFixed(3)) : 0,
      clean: collisionHits === 0,
      sectors: Array.isArray(d.sectors) ? d.sectors.slice(0, 3) : [null, null, null],
      topSpeedKmh: Number(d.topSpeedKmh || 0),
      platform: d.platform === 'mobile' ? 'mobile' : 'pc',
      setup: isPlainObject(d.setup) ? d.setup : { ecu: 'stock', tire: 'stock', manualGear: false, tcsEnabled: true },
      updatedAt: Number(d.updatedAt || 0),
    };
    if (isMe && !myBest) {
      myBest = entry;
    }
    return entry;
  });

  return sendJson(res, 200, {
    ok: true,
    trackId,
    officialLaps: trackSpec.laps,
    group,
    totalCount: ranked.length,
    entries: ranked.slice(0, limit),
    myBest,
  });
}

async function handlePostRecord(req, res) {
  const body = await readJsonBody(req);
  if (body.modded === true) {
    return sendJson(res, 400, { ok: false, error: 'modded_rejected' });
  }
  const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
  if (!PLAYER_ID_RE.test(playerId)) {
    return sendJson(res, 400, { ok: false, error: 'invalid_player_id' });
  }
  const nickname = sanitizeNickname(body.nickname);
  if (!nickname) {
    return sendJson(res, 400, { ok: false, error: 'invalid_nickname' });
  }
  const trackId = typeof body.trackId === 'string' ? body.trackId.trim() : '';
  if (!Object.prototype.hasOwnProperty.call(VALID_TRACKS, trackId)) {
    return sendJson(res, 400, { ok: false, error: 'invalid_track' });
  }
  const trackSpec = VALID_TRACKS[trackId];
  if (body.targetLaps !== undefined && body.targetLaps !== null) {
    const reqLaps = Math.round(Number(body.targetLaps));
    if (reqLaps !== trackSpec.laps) {
      return sendJson(res, 400, { ok: false, error: 'invalid_target_laps', officialLaps: trackSpec.laps });
    }
  }
  const carId = typeof body.carId === 'string' ? body.carId.trim() : '';
  if (!Object.prototype.hasOwnProperty.call(CAR_GROUP_MAP, carId)) {
    return sendJson(res, 400, { ok: false, error: 'invalid_car' });
  }
  const lapTimeRaw = Number(body.lapTime);
  const minFloor = trackSpec.minSec;
  if (!Number.isFinite(lapTimeRaw) || lapTimeRaw < minFloor || lapTimeRaw > 3600) {
    return sendJson(res, 400, { ok: false, error: 'invalid_lap_time', minAllowed: minFloor });
  }
  const lapTime = Number(lapTimeRaw.toFixed(3));
  const wallHits = sanitizeHitCount(body.wallHits);
  const carHits = sanitizeHitCount(body.carHits);
  const collisionHits = wallHits + carHits;
  const collisionGrade = computeCollisionGrade(collisionHits);
  const clean = collisionHits === 0;
  const carGroup = CAR_GROUP_MAP[carId];
  const platform = sanitizePlatform(body.platform);
  const topSpeedRaw = Number(body.topSpeedKmh);
  const topSpeedKmh = Number.isFinite(topSpeedRaw) ? Math.max(0, Math.min(600, Math.round(topSpeedRaw))) : 0;
  const sectors = sanitizeSectors(body.sectors);
  const setup = sanitizeSetup(body.setup);
  const now = Date.now();
  const recordId = `${trackId}__${carId}__${playerId}`;
  const docRef = db.collection(RECORDS_COL).doc(recordId);
  const playerRef = db.collection(PLAYERS_COL).doc(playerId);

  let improved = false;
  let finalRecord = null;

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    const existing = snap.exists ? snap.data() : null;
    // Pure finish time improvement rule
    const isBetter = !existing || lapTime < Number(existing.lapTime);

    if (isBetter) {
      improved = true;
      finalRecord = {
        recordId,
        playerId,
        nickname,
        trackId,
        carId,
        carGroup,
        lapTime,
        targetLaps: trackSpec.laps,
        wallHits,
        carHits,
        collisionHits,
        collisionGrade,
        clean,
        sectors,
        topSpeedKmh,
        platform,
        setup,
        updatedAt: now,
      };
      tx.set(docRef, finalRecord);
    } else {
      finalRecord = Object.assign({}, existing);
      if (existing.nickname !== nickname || existing.platform !== platform) {
        finalRecord.nickname = nickname;
        finalRecord.platform = platform;
        tx.update(docRef, { nickname, platform });
      }
    }

    tx.set(
      playerRef,
      {
        playerId,
        nickname,
        platform,
        updatedAt: now,
      },
      { merge: true }
    );
  });

  // Compute current overall track rank (single-field query)
  const rankSnap = await db.collection(RECORDS_COL).where('trackId', '==', trackId).get();
  const allRows = [];
  rankSnap.forEach((doc) => {
    const d = doc.data();
    if (d && typeof d.lapTime === 'number' && Number.isFinite(d.lapTime) && d.lapTime > 0) {
      allRows.push(d);
    }
  });
  sortRecords(allRows);
  const rankIdx = allRows.findIndex((d) => d.recordId === recordId);

  return sendJson(res, 200, {
    ok: true,
    improved,
    recordId,
    bestLap: Number(finalRecord.lapTime),
    targetLaps: Number(finalRecord.targetLaps || trackSpec.laps),
    collisionHits: Number(finalRecord.collisionHits || 0),
    collisionGrade: finalRecord.collisionGrade || computeCollisionGrade(finalRecord.collisionHits || 0),
    clean: Boolean(finalRecord.clean),
    rank: rankIdx >= 0 ? rankIdx + 1 : null,
  });
}

async function handlePostPlayer(req, res) {
  const body = await readJsonBody(req);
  const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
  if (!PLAYER_ID_RE.test(playerId)) {
    return sendJson(res, 400, { ok: false, error: 'invalid_player_id' });
  }
  const nickname = sanitizeNickname(body.nickname);
  if (!nickname) {
    return sendJson(res, 400, { ok: false, error: 'invalid_nickname' });
  }
  const platform = sanitizePlatform(body.platform);
  const now = Date.now();

  await db.collection(PLAYERS_COL).doc(playerId).set(
    {
      playerId,
      nickname,
      platform,
      updatedAt: now,
    },
    { merge: true }
  );

  // Sync updated nickname to player's existing records (single-field query, capped at 200 docs)
  const snap = await db.collection(RECORDS_COL).where('playerId', '==', playerId).limit(200).get();
  let updatedCount = 0;
  if (!snap.empty) {
    const batch = db.batch();
    snap.forEach((doc) => {
      const d = doc.data();
      if (!d || d.nickname !== nickname || d.platform !== platform) {
        batch.update(doc.ref, { nickname, platform });
        updatedCount += 1;
      }
    });
    if (updatedCount > 0) {
      await batch.commit();
    }
  }

  return sendJson(res, 200, {
    ok: true,
    nickname,
    updatedCount,
  });
}

async function handleAdminVerify(req, res) {
  const body = await readJsonBody(req);
  if (!verifyPasscode(body.passcode)) {
    return sendJson(res, 403, { ok: false, error: 'invalid_passcode' });
  }
  return sendJson(res, 200, { ok: true });
}

async function handleAdminDeleteRecord(req, res) {
  const body = await readJsonBody(req);
  if (!verifyPasscode(body.passcode)) {
    return sendJson(res, 403, { ok: false, error: 'invalid_passcode' });
  }
  const trackId = typeof body.trackId === 'string' ? body.trackId.trim() : '';
  const carId = typeof body.carId === 'string' ? body.carId.trim() : '';
  const playerTag = typeof body.playerTag === 'string' ? body.playerTag.trim() : '';
  if (!Object.prototype.hasOwnProperty.call(VALID_TRACKS, trackId)) {
    return sendJson(res, 400, { ok: false, error: 'invalid_track' });
  }
  if (!Object.prototype.hasOwnProperty.call(CAR_GROUP_MAP, carId)) {
    return sendJson(res, 400, { ok: false, error: 'invalid_car' });
  }
  if (!/^[a-f0-9]{12}$/.test(playerTag)) {
    return sendJson(res, 400, { ok: false, error: 'invalid_player_tag' });
  }

  // Single-field query avoids composite index
  const snap = await db.collection(RECORDS_COL).where('trackId', '==', trackId).get();
  const toDelete = [];
  let remainingAll = 0;
  const carGroup = CAR_GROUP_MAP[carId];
  let remainingGroup = 0;
  snap.forEach((doc) => {
    const d = doc.data();
    const isMatch = d && d.carId === carId && publicPlayerTag(d.playerId || '') === playerTag;
    if (isMatch) {
      toDelete.push(doc.ref);
    } else if (d) {
      remainingAll += 1;
      if (d.carId && CAR_GROUP_MAP[d.carId] === carGroup) remainingGroup += 1;
    }
  });
  if (toDelete.length > 0) {
    const batch = db.batch();
    toDelete.forEach((ref) => batch.delete(ref));
    await batch.commit();
  }

  // Delete matching or orphaned #1 ghost docs and clear server ghostCache immediately
  const ghostTargets = [
    { docId: `${trackId}__all`, remaining: remainingAll },
    { docId: `${trackId}__${carGroup}`, remaining: remainingGroup },
  ];
  const ghostRefsToDelete = [];
  for (const tgt of ghostTargets) {
    const gRef = db.collection(GHOSTS_COL).doc(tgt.docId);
    const gSnap = await gRef.get();
    if (gSnap.exists) {
      const gd = gSnap.data() || {};
      const ownerMatch = gd.carId === carId && gd.playerTag === playerTag;
      if (ownerMatch || tgt.remaining === 0) {
        ghostRefsToDelete.push(gRef);
      }
    }
    invalidateGhostCacheEntry(tgt.docId);
  }
  let deletedGhosts = 0;
  if (ghostRefsToDelete.length > 0) {
    const gBatch = db.batch();
    ghostRefsToDelete.forEach((ref) => gBatch.delete(ref));
    await gBatch.commit();
    deletedGhosts = ghostRefsToDelete.length;
  }

  return sendJson(res, 200, { ok: true, deletedCount: toDelete.length, deletedGhosts });
}

async function handleAdminClearTrack(req, res) {
  const body = await readJsonBody(req);
  if (!verifyPasscode(body.passcode)) {
    return sendJson(res, 403, { ok: false, error: 'invalid_passcode' });
  }
  const trackId = typeof body.trackId === 'string' ? body.trackId.trim() : '';
  if (!Object.prototype.hasOwnProperty.call(VALID_TRACKS, trackId)) {
    return sendJson(res, 400, { ok: false, error: 'invalid_track' });
  }

  const snap = await db.collection(RECORDS_COL).where('trackId', '==', trackId).get();
  const refs = [];
  snap.forEach((doc) => refs.push(doc.ref));

  let deletedCount = 0;
  for (let i = 0; i < refs.length; i += 400) {
    const chunk = refs.slice(i, i + 400);
    const batch = db.batch();
    chunk.forEach((ref) => batch.delete(ref));
    await batch.commit();
    deletedCount += chunk.length;
  }

  // Delete all 4 ghost docs (all + 3 vehicle classes) for this track and invalidate server ghostCache
  const ghostRefsToDelete = [];
  for (const grp of VALID_GROUPS) {
    const docId = `${trackId}__${grp}`;
    const gRef = db.collection(GHOSTS_COL).doc(docId);
    const gSnap = await gRef.get();
    if (gSnap.exists) ghostRefsToDelete.push(gRef);
    invalidateGhostCacheEntry(docId);
  }
  let deletedGhosts = 0;
  if (ghostRefsToDelete.length > 0) {
    const gBatch = db.batch();
    ghostRefsToDelete.forEach((ref) => gBatch.delete(ref));
    await gBatch.commit();
    deletedGhosts = ghostRefsToDelete.length;
  }

  return sendJson(res, 200, { ok: true, trackId, deletedCount, deletedGhosts });
}

async function handleGetStudioConfig(res) {
  const payload = await getStudioConfigPayload(false);
  return sendJson(res, 200, payload);
}

async function handlePostStudioConfig(req, res) {
  const body = await readJsonBody(req, STUDIO_MAX_BODY_BYTES);
  if (!verifyPasscode(body.passcode)) {
    return sendJson(res, 403, { ok: false, error: 'invalid_passcode' });
  }
  const cars = isPlainObject(body.cars) && Object.keys(body.cars).length > 0 ? body.cars : null;
  const physics = isPlainObject(body.physics) && Object.keys(body.physics).length > 0 ? body.physics : null;
  const sound = isPlainObject(body.sound) && Object.keys(body.sound).length > 0 ? body.sound : null;

  if (!cars && !physics && !sound) {
    return sendJson(res, 400, { ok: false, error: 'empty_config' });
  }

  const docRef = db.collection(STUDIO_COL).doc(STUDIO_DOC);
  const now = Date.now();
  let nextVersion = 1;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    const curVer = snap.exists ? Number((snap.data() || {}).version || 0) : 0;
    nextVersion = curVer + 1;
    tx.set(docRef, {
      version: nextVersion,
      updatedAt: now,
      cars,
      physics,
      sound,
    });
  });

  studioConfigCache = {
    ok: true,
    version: nextVersion,
    updatedAt: now,
    cars,
    physics,
    sound,
  };
  studioConfigCacheAt = now;

  return sendJson(res, 200, {
    ok: true,
    version: nextVersion,
    updatedAt: now,
  });
}

async function handleResetStudioConfig(req, res) {
  const body = await readJsonBody(req);
  if (!verifyPasscode(body.passcode)) {
    return sendJson(res, 403, { ok: false, error: 'invalid_passcode' });
  }
  await db.collection(STUDIO_COL).doc(STUDIO_DOC).delete();
  studioConfigCache = {
    ok: true,
    version: 0,
    updatedAt: Date.now(),
    cars: null,
    physics: null,
    sound: null,
  };
  studioConfigCacheAt = Date.now();
  return sendJson(res, 200, { ok: true, version: 0 });
}

// In-memory cache for Global #1 ghosts (30s TTL, invalidated immediately on faster upload)
const ghostCache = new Map();

function invalidateGhostCacheEntry(key) {
  ghostCache.delete(key);
}

function validateGhostSamples(raw) {
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'invalid_samples_type' };
  }
  if (raw.length % GHOST_STRIDE !== 0) {
    return { ok: false, error: 'invalid_samples_stride' };
  }
  const sampleCount = raw.length / GHOST_STRIDE;
  if (sampleCount < GHOST_MIN_SAMPLES || sampleCount > GHOST_MAX_SAMPLES) {
    return { ok: false, error: 'invalid_samples_count' };
  }
  let prevTMs = -1;
  let firstTMs = 0;
  let lastTMs = 0;
  const clean = new Array(raw.length);
  for (let i = 0; i < sampleCount; i++) {
    const base = i * GHOST_STRIDE;
    const tMs = raw[base];
    if (typeof tMs !== 'number' || !Number.isInteger(tMs) || tMs < 0 || tMs > 3600000) {
      return { ok: false, error: 'invalid_sample_time' };
    }
    if (i === 0) {
      firstTMs = tMs;
    } else if (tMs < prevTMs) {
      return { ok: false, error: 'non_monotonic_time' };
    }
    prevTMs = tMs;
    lastTMs = tMs;
    clean[base] = tMs;
    for (let j = 1; j < GHOST_STRIDE; j++) {
      const v = raw[base + j];
      if (typeof v !== 'number' || !Number.isInteger(v) || Math.abs(v) > 1e9) {
        return { ok: false, error: 'invalid_sample_value' };
      }
      clean[base + j] = v;
    }
  }
  if (lastTMs <= firstTMs) {
    return { ok: false, error: 'non_monotonic_time' };
  }
  return { ok: true, sampleCount, samples: clean };
}

async function handleGetGhost(res, url) {
  const trackId = url.searchParams.get('trackId') || '';
  if (!Object.prototype.hasOwnProperty.call(VALID_TRACKS, trackId)) {
    return sendJson(res, 400, { ok: false, error: 'invalid_track' });
  }
  const groupParam = url.searchParams.get('group') || 'all';
  const group = VALID_GROUPS.has(groupParam) ? groupParam : 'all';
  const docId = `${trackId}__${group}`;

  const now = Date.now();
  const cached = ghostCache.get(docId);
  if (cached && now - cached.at < GHOST_CACHE_TTL_MS) {
    return sendJson(res, 200, cached.payload);
  }

  const snap = await db.collection(GHOSTS_COL).doc(docId).get();
  let payload;
  if (!snap.exists) {
    payload = { ok: true, ghost: null };
  } else {
    const d = snap.data() || {};
    const samples = Array.isArray(d.samples) ? d.samples : [];
    payload = {
      ok: true,
      ghost: {
        trackId: d.trackId || trackId,
        group: d.group || group,
        carId: d.carId || '',
        nickname: d.nickname || 'DRIVER',
        lapTime: Number(d.lapTime),
        updatedAt: Number(d.updatedAt || 0),
        sampleCount: Number(d.sampleCount || Math.floor(samples.length / GHOST_STRIDE)),
        formatVersion: 1,
        samples,
      },
    };
  }
  ghostCache.set(docId, { at: now, payload });
  if (ghostCache.size > 200) {
    const cutoff = now - GHOST_CACHE_TTL_MS;
    for (const [k, v] of ghostCache.entries()) {
      if (v.at <= cutoff) ghostCache.delete(k);
    }
  }
  return sendJson(res, 200, payload);
}

async function handlePostGhost(req, res) {
  const body = await readJsonBody(req, GHOST_MAX_BODY_BYTES);
  const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
  if (!PLAYER_ID_RE.test(playerId)) {
    return sendJson(res, 400, { ok: false, error: 'invalid_player_id' });
  }
  const nickname = sanitizeNickname(body.nickname);
  if (!nickname) {
    return sendJson(res, 400, { ok: false, error: 'invalid_nickname' });
  }
  const trackId = typeof body.trackId === 'string' ? body.trackId.trim() : '';
  if (!Object.prototype.hasOwnProperty.call(VALID_TRACKS, trackId)) {
    return sendJson(res, 400, { ok: false, error: 'invalid_track' });
  }
  const carId = typeof body.carId === 'string' ? body.carId.trim() : '';
  if (!Object.prototype.hasOwnProperty.call(CAR_GROUP_MAP, carId)) {
    return sendJson(res, 400, { ok: false, error: 'invalid_car' });
  }
  const trackSpec = VALID_TRACKS[trackId];
  const lapTimeRaw = Number(body.lapTime);
  if (!Number.isFinite(lapTimeRaw) || lapTimeRaw < trackSpec.minSec || lapTimeRaw > 3600) {
    return sendJson(res, 400, { ok: false, error: 'invalid_lap_time', minAllowed: trackSpec.minSec });
  }
  if (Number(body.formatVersion) !== 1) {
    return sendJson(res, 400, { ok: false, error: 'invalid_format_version' });
  }
  const sampleCheck = validateGhostSamples(body.samples);
  if (!sampleCheck.ok) {
    return sendJson(res, 400, { ok: false, error: sampleCheck.error });
  }

  const lapTime = Number(lapTimeRaw.toFixed(3));
  const carGroup = CAR_GROUP_MAP[carId];
  const now = Date.now();
  const playerTag = publicPlayerTag(playerId);
  const allDocId = `${trackId}__all`;
  const grpDocId = `${trackId}__${carGroup}`;
  const allRef = db.collection(GHOSTS_COL).doc(allDocId);
  const grpRef = db.collection(GHOSTS_COL).doc(grpDocId);

  let updatedAll = false;
  let updatedGroup = false;

  await db.runTransaction(async (tx) => {
    const allSnap = await tx.get(allRef);
    const grpSnap = await tx.get(grpRef);

    const existingAll = allSnap.exists ? allSnap.data() : null;
    const existingGrp = grpSnap.exists ? grpSnap.data() : null;

    const fasterAll =
      !existingAll ||
      !Number.isFinite(Number(existingAll.lapTime)) ||
      lapTime < Number(existingAll.lapTime);
    const fasterGrp =
      !existingGrp ||
      !Number.isFinite(Number(existingGrp.lapTime)) ||
      lapTime < Number(existingGrp.lapTime);

    const baseDoc = {
      trackId,
      carId,
      carGroup,
      nickname,
      playerTag,
      lapTime,
      updatedAt: now,
      sampleCount: sampleCheck.sampleCount,
      formatVersion: 1,
      samples: sampleCheck.samples,
    };

    if (fasterAll) {
      tx.set(allRef, Object.assign({}, baseDoc, { group: 'all' }));
      updatedAll = true;
    }
    if (fasterGrp) {
      tx.set(grpRef, Object.assign({}, baseDoc, { group: carGroup }));
      updatedGroup = true;
    }
  });

  if (updatedAll) invalidateGhostCacheEntry(allDocId);
  if (updatedGroup) invalidateGhostCacheEntry(grpDocId);

  return sendJson(res, 200, { ok: true, updatedAll, updatedGroup });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const method = (req.method || 'GET').toUpperCase();
    const ip = getClientIp(req);

    if (method === 'OPTIONS') {
      setCorsHeaders(res);
      res.writeHead(204);
      res.end();
      return;
    }

    if (method === 'GET' && url.pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        service: 'apex-circuit-leaderboard',
        database: DATABASE_ID,
        mockDb: USE_MOCK_DB,
        mpRelay: typeof mpRelay !== 'undefined' && mpRelay ? mpRelay.getStats() : null,
      });
    }

    if (method === 'GET' && url.pathname === '/api/leaderboard') {
      if (!checkRateLimit(ip, 'get', 120, 60 * 1000)) {
        return sendJson(res, 429, { ok: false, error: 'rate_limited' });
      }
      return await handleGetLeaderboard(res, url);
    }

    if (method === 'GET' && url.pathname === '/api/ghost') {
      if (!checkRateLimit(ip, 'ghost_get', 120, 60 * 1000)) {
        return sendJson(res, 429, { ok: false, error: 'rate_limited' });
      }
      return await handleGetGhost(res, url);
    }

    if (method === 'POST' && url.pathname === '/api/ghost') {
      if (!checkRateLimit(ip, 'ghost_post', 15, 60 * 1000)) {
        return sendJson(res, 429, { ok: false, error: 'rate_limited' });
      }
      return await handlePostGhost(req, res);
    }

    if (method === 'POST' && url.pathname === '/api/records') {
      if (!checkRateLimit(ip, 'post', 30, 60 * 1000)) {
        return sendJson(res, 429, { ok: false, error: 'rate_limited' });
      }
      return await handlePostRecord(req, res);
    }

    if (method === 'POST' && url.pathname === '/api/player') {
      if (!checkRateLimit(ip, 'post', 30, 60 * 1000)) {
        return sendJson(res, 429, { ok: false, error: 'rate_limited' });
      }
      return await handlePostPlayer(req, res);
    }

    if (method === 'POST' && url.pathname === '/api/admin/verify') {
      if (!checkRateLimit(ip, 'admin', 20, 5 * 60 * 1000)) {
        return sendJson(res, 429, { ok: false, error: 'rate_limited' });
      }
      return await handleAdminVerify(req, res);
    }

    if (method === 'POST' && url.pathname === '/api/admin/delete') {
      if (!checkRateLimit(ip, 'admin', 20, 5 * 60 * 1000)) {
        return sendJson(res, 429, { ok: false, error: 'rate_limited' });
      }
      return await handleAdminDeleteRecord(req, res);
    }

    if (method === 'POST' && url.pathname === '/api/admin/clear-track') {
      if (!checkRateLimit(ip, 'admin', 20, 5 * 60 * 1000)) {
        return sendJson(res, 429, { ok: false, error: 'rate_limited' });
      }
      return await handleAdminClearTrack(req, res);
    }

    if (method === 'GET' && url.pathname === '/api/studio-config') {
      if (!checkRateLimit(ip, 'studio_get', 120, 60 * 1000)) {
        return sendJson(res, 429, { ok: false, error: 'rate_limited' });
      }
      return await handleGetStudioConfig(res);
    }

    if (method === 'POST' && url.pathname === '/api/studio-config') {
      if (!checkRateLimit(ip, 'admin', 20, 5 * 60 * 1000)) {
        return sendJson(res, 429, { ok: false, error: 'rate_limited' });
      }
      return await handlePostStudioConfig(req, res);
    }

    if (method === 'POST' && url.pathname === '/api/studio-config/reset') {
      if (!checkRateLimit(ip, 'admin', 20, 5 * 60 * 1000)) {
        return sendJson(res, 429, { ok: false, error: 'rate_limited' });
      }
      return await handleResetStudioConfig(req, res);
    }

    return sendJson(res, 404, { ok: false, error: 'not_found' });
  } catch (err) {
    const code = err && err.statusCode ? err.statusCode : 500;
    if (code >= 500) {
      console.error('Server error:', err);
    }
    if (code === 413 && !res.headersSent) {
      res.setHeader('Connection', 'close');
      res.once('finish', () => {
        try { req.destroy(); } catch (_) {}
      });
    }
    return sendJson(res, code, { ok: false, error: code >= 500 ? 'internal_error' : err.message });
  }
});

const mpRelay = attachMpWebSocket(server);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`APEX CIRCUIT leaderboard API listening on :${PORT} (project=${PROJECT_ID}, db=${DATABASE_ID}, mockDb=${USE_MOCK_DB}, ws=/ws/mp)`);
});
