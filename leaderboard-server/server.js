'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Firestore } = require('@google-cloud/firestore');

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

const db = new Firestore({
  projectId: PROJECT_ID,
  databaseId: DATABASE_ID,
});

const RECORDS_COL = 'leaderboard_records';
const PLAYERS_COL = 'players';
const MAX_BODY_BYTES = 16 * 1024;
const PLAYER_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;

// Canonical allowlists synchronized with js/tracks.js and js/cars.js
const VALID_TRACKS = Object.freeze({
  apex_gp: 25,
  sunset_touge: 25,
  winding_pass: 25,
  highspeed_ring: 20,
  drift_pad: 8,
  proving_ground: 8,
  seoul_ring: 35,
  seoul_downtown: 25,
  pibanryeong_uphill: 25,
  pibanryeong_downhill: 25,
  coastal_bay: 25,
  alpine_rally: 25,
});

const CAR_GROUP_MAP = Object.freeze({
  mx5: 'standard',
  gt86: 'standard',
  s2k: 'standard',
  wrx: 'standard',
  avante_n: 'standard',
  rx7: 'performance',
  exige: 'performance',
  boss_v8: 'performance',
  m4: 'performance',
  gt3: 'extreme',
  gtr: 'extreme',
  huracan: 'extreme',
  hellcat: 'extreme',
});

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
    for (const [k, v] of rateBuckets.entries()) {
      if (!v.length || v[v.length - 1] <= cutoff) rateBuckets.delete(k);
    }
  }
  return true;
}

function publicPlayerTag(playerId) {
  return crypto.createHash('sha256').update(`apex:${playerId}`).digest('hex').slice(0, 12);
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

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        const err = new Error('payload_too_large');
        err.statusCode = 413;
        req.destroy(err);
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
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
    req.on('error', (err) => reject(err));
  });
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
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    ecu: sanitizeToken(src.ecu, 'stock', 20),
    tire: sanitizeToken(src.tire, 'stock', 20),
    manualGear: Boolean(src.manualGear),
    tcsEnabled: src.tcsEnabled !== false,
  };
}

function sortRecords(list) {
  return list.sort((a, b) => {
    const ac = Boolean(a.clean);
    const bc = Boolean(b.clean);
    if (ac !== bc) return ac ? -1 : 1;
    const diff = Number(a.lapTime) - Number(b.lapTime);
    if (Math.abs(diff) > 1e-6) return diff;
    return Number(a.updatedAt || 0) - Number(b.updatedAt || 0);
  });
}

async function handleGetLeaderboard(res, url) {
  const trackId = url.searchParams.get('trackId') || '';
  if (!Object.prototype.hasOwnProperty.call(VALID_TRACKS, trackId)) {
    return sendJson(res, 400, { ok: false, error: 'invalid_track' });
  }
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
    const entry = {
      rank: idx + 1,
      playerTag: publicPlayerTag(d.playerId || ''),
      isMe,
      nickname: d.nickname || 'DRIVER',
      trackId: d.trackId,
      carId: d.carId,
      carGroup: d.carGroup,
      lapTime: Number(d.lapTime),
      gapSec: leaderTime !== null ? Number((Number(d.lapTime) - leaderTime).toFixed(3)) : 0,
      clean: Boolean(d.clean),
      sectors: Array.isArray(d.sectors) ? d.sectors.slice(0, 3) : [null, null, null],
      topSpeedKmh: Number(d.topSpeedKmh || 0),
      platform: d.platform === 'mobile' ? 'mobile' : 'pc',
      setup: d.setup && typeof d.setup === 'object' ? d.setup : { ecu: 'stock', tire: 'stock', manualGear: false, tcsEnabled: true },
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
  const carId = typeof body.carId === 'string' ? body.carId.trim() : '';
  if (!Object.prototype.hasOwnProperty.call(CAR_GROUP_MAP, carId)) {
    return sendJson(res, 400, { ok: false, error: 'invalid_car' });
  }
  const lapTimeRaw = Number(body.lapTime);
  const minFloor = VALID_TRACKS[trackId];
  if (!Number.isFinite(lapTimeRaw) || lapTimeRaw < minFloor || lapTimeRaw > 3600) {
    return sendJson(res, 400, { ok: false, error: 'invalid_lap_time', minAllowed: minFloor });
  }
  const lapTime = Number(lapTimeRaw.toFixed(3));
  const clean = Boolean(body.clean);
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
    const isBetter =
      !existing ||
      (clean && !existing.clean) ||
      (Boolean(existing.clean) === clean && lapTime < Number(existing.lapTime));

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
      });
    }

    if (method === 'GET' && url.pathname === '/api/leaderboard') {
      if (!checkRateLimit(ip, 'get', 120, 60 * 1000)) {
        return sendJson(res, 429, { ok: false, error: 'rate_limited' });
      }
      return await handleGetLeaderboard(res, url);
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

    return sendJson(res, 404, { ok: false, error: 'not_found' });
  } catch (err) {
    const code = err && err.statusCode ? err.statusCode : 500;
    if (code >= 500) {
      console.error('Server error:', err);
    }
    return sendJson(res, code, { ok: false, error: code >= 500 ? 'internal_error' : err.message });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`APEX CIRCUIT leaderboard API listening on :${PORT} (project=${PROJECT_ID}, db=${DATABASE_ID})`);
});
