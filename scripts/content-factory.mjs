#!/usr/bin/env node
/**
 * APEX CIRCUIT — Declarative Content Factory Compiler (Phase 4)
 * Pure Node.js ESM, zero external dependencies.
 *
 * Commands:
 *   node scripts/content-factory.mjs --list [--json]
 *   node scripts/content-factory.mjs --audit-touchpoints [--json]
 *   node scripts/content-factory.mjs --new-car <blueprint.json> [--dry-run | --apply]
 *   node scripts/content-factory.mjs --new-track <blueprint.json> [--dry-run | --apply]
 *   node scripts/content-factory.mjs --sync-registry [--dry-run | --apply]
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const GAME_ROOT = path.join(REPO_ROOT, 'apex-circuit', 'apex-circuit');
const CARS_JS_PATH = path.join(GAME_ROOT, 'js', 'cars.js');
const CARS_CONFIG_JS_PATH = path.join(GAME_ROOT, 'js', 'cars-config.js');
const SOUND_CONFIG_JS_PATH = path.join(GAME_ROOT, 'js', 'engine-sound-config.js');
const TRACKS_JS_PATH = path.join(GAME_ROOT, 'js', 'tracks.js');
const AUDIO_JS_PATH = path.join(GAME_ROOT, 'js', 'audio.js');
const FASCIA_JS_PATH = path.join(GAME_ROOT, 'js', 'car-fascia-assets.js');
const SERVER_JS_PATH = path.join(REPO_ROOT, 'leaderboard-server', 'server.js');
const REGISTRY_JSON_PATH = path.join(REPO_ROOT, 'leaderboard-server', 'content-registry.json');
const VALIDATOR_PATH = path.join(REPO_ROOT, 'scripts', 'validate-blueprint.mjs');

const REGISTRY_ID_RE = /^[a-zA-Z0-9_-]{2,48}$/;
const VALID_CAR_GROUPS = new Set(['standard', 'performance', 'extreme']);
const VALID_CONCEPTS = new Set(['straight', 'corner', 'drift', 'balance']);
const VALID_DRIVETRAINS = new Set(['FR', 'MR', 'RR', 'AWD', 'FF']);
const VALID_INDUCTIONS = new Set(['na', 'turbo', 'supercharger']);

const GROUP_META = {
  standard: { label: '스탠다드', shortLabel: 'STD', maxHp: 299 },
  performance: { label: '퍼포먼스', shortLabel: 'PERF', minHp: 300, maxHp: 500 },
  extreme: { label: '익스트림', shortLabel: 'EXT', minHp: 500 },
};

const INDUCTION_LABELS = {
  na: '자연흡기 NA',
  turbo: '터보 TURBO',
  supercharger: '슈퍼차저 SC',
};

const DEFAULT_FASCIA_DONORS = {
  standard: {
    straight: 'wrx',
    corner: 'mx5',
    drift: 'gt86',
    balance: 'avante_n',
  },
  performance: {
    straight: 'boss_v8',
    corner: 'exige',
    drift: 'rx7',
    balance: 'm4',
  },
  extreme: {
    straight: 'hellcat',
    corner: 'gt3',
    drift: 'gtr',
    balance: 'huracan',
  },
};

const DEFAULT_SOUND_PROFILES = {
  i4_na:       { idleDonor: 'mx5',  idleSoundType: 'i4_na',     popcornStyle: 'na_light',       enginePitchBase: 62, idleRpm: 850,  redline: 7600, popcornIntensity: 0.65 },
  boxer4_na:   { idleDonor: 'gt86', idleSoundType: 'boxer4_na', popcornStyle: 'na_light',       enginePitchBase: 58, idleRpm: 820,  redline: 7600, popcornIntensity: 0.72 },
  i4_vtec:     { idleDonor: 's2k',  idleSoundType: 'i4_vtec',   popcornStyle: 'na_light',       enginePitchBase: 72, idleRpm: 950,  redline: 9000, popcornIntensity: 0.74 },
  boxer4_t:    { idleDonor: 'gt86', idleSoundType: 'boxer4_na', popcornStyle: 'rally_antilag',  enginePitchBase: 54, idleRpm: 860,  redline: 7400, popcornIntensity: 0.98 },
  i4_n:        { idleDonor: 'mx5',  idleSoundType: 'i4_na',     popcornStyle: 'n_machinegun',   enginePitchBase: 60, idleRpm: 880,  redline: 6800, popcornIntensity: 1.15 },
  i4_amg:      { idleDonor: 'mx5',  idleSoundType: 'i4_amg',    popcornStyle: 'turbo_crackle',  enginePitchBase: 56, idleRpm: 860,  redline: 7200, popcornIntensity: 1.08 },
  rotary_t:    { idleDonor: 's2k',  idleSoundType: 'i4_vtec',   popcornStyle: 'rotary_gunshot', enginePitchBase: 80, idleRpm: 1150, redline: 9200, popcornIntensity: 1.20 },
  v6_sc:       { idleDonor: 'gt86', idleSoundType: 'boxer4_na', popcornStyle: 'sc_burble',      enginePitchBase: 66, idleRpm: 950,  redline: 7800, popcornIntensity: 0.90 },
  v6_tt:       { idleDonor: 'mx5',  idleSoundType: 'i4_na',     popcornStyle: 'turbo_crackle',  enginePitchBase: 58, idleRpm: 920,  redline: 7400, popcornIntensity: 0.96 },
  i6_tt:       { idleDonor: 's2k',  idleSoundType: 'i4_vtec',   popcornStyle: 'turbo_crackle',  enginePitchBase: 64, idleRpm: 900,  redline: 7400, popcornIntensity: 1.04 },
  flat6_na:    { idleDonor: 'gt86', idleSoundType: 'boxer4_na', popcornStyle: 'exotic_bark',    enginePitchBase: 76, idleRpm: 1050, redline: 9000, popcornIntensity: 0.88 },
  v8_na:       { idleDonor: 'gt86', idleSoundType: 'boxer4_na', popcornStyle: 'v8_thunder',     enginePitchBase: 44, idleRpm: 750,  redline: 7500, popcornIntensity: 1.12 },
  v8_sc:       { idleDonor: 'mx5',  idleSoundType: 'i4_na',     popcornStyle: 'v8_thunder',     enginePitchBase: 48, idleRpm: 780,  redline: 6800, popcornIntensity: 1.18 },
  v10_na:      { idleDonor: 's2k',  idleSoundType: 'i4_vtec',   popcornStyle: 'exotic_bark',    enginePitchBase: 86, idleRpm: 1000, redline: 8700, popcornIntensity: 1.05 },
};

const GEAR_RATIO_PRESETS = {
  5: [0, 3.48, 2.02, 1.39, 1.00, 0.76],
  6: [0, 3.63, 2.24, 1.56, 1.21, 0.98, 0.80],
  7: [0, 3.85, 2.48, 1.82, 1.42, 1.15, 0.98, 0.84],
  8: [0, 4.45, 2.92, 2.02, 1.56, 1.24, 1.00, 0.83, 0.69],
};

// ---------------- Minimal pure-JS Three.js spline shim (centripetal Catmull-Rom) ----------------

class Vec3 {
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
  subVectors(a, b) {
    this.x = a.x - b.x;
    this.y = a.y - b.y;
    this.z = a.z - b.z;
    return this;
  }
  crossVectors(a, b) {
    this.x = a.y * b.z - a.z * b.y;
    this.y = a.z * b.x - a.x * b.z;
    this.z = a.x * b.y - a.y * b.x;
    return this;
  }
  normalize() {
    const l = Math.hypot(this.x, this.y, this.z) || 1;
    this.x /= l;
    this.y /= l;
    this.z /= l;
    return this;
  }
  distanceTo(b) {
    return Math.hypot(this.x - b.x, this.y - b.y, this.z - b.z);
  }
}

function evalCatmullRomCentripetal(p0, p1, p2, p3, t, alpha = 0.5) {
  const tj = (ti, pa, pb) => {
    const d = Math.hypot(pb.x - pa.x, pb.y - pa.y, pb.z - pa.z);
    return ti + Math.pow(Math.max(d, 1e-6), alpha);
  };
  const t0 = 0;
  const t1 = tj(t0, p0, p1);
  const t2 = tj(t1, p1, p2);
  const t3 = tj(t2, p2, p3);
  const tt = t1 + (t2 - t1) * t;
  const interp = (a, b, ta, tb) => {
    const span = tb - ta || 1;
    const wA = (tb - tt) / span;
    const wB = (tt - ta) / span;
    return new Vec3(wA * a.x + wB * b.x, wA * a.y + wB * b.y, wA * a.z + wB * b.z);
  };
  const A1 = interp(p0, p1, t0, t1);
  const A2 = interp(p1, p2, t1, t2);
  const A3 = interp(p2, p3, t2, t3);
  const B1 = interp(A1, A2, t0, t2);
  const B2 = interp(A2, A3, t1, t3);
  return interp(B1, B2, t1, t2);
}

class CatmullRomCurve3Shim {
  constructor(points, closed = false, _curveType = 'centripetal', tension = 0.5) {
    this.points = points;
    this.closed = !!closed;
    this.alpha = tension > 0 ? tension : 0.5;
    this._arcCache = null;
  }
  _buildArcSamples(samplesPerSeg = 16) {
    if (this._arcCache) return this._arcCache;
    const pts = this.points;
    const n = pts.length;
    const segs = this.closed ? n : Math.max(0, n - 1);
    const sampled = [];
    const cumLen = [0];
    let total = 0;
    for (let i = 0; i < segs; i++) {
      const p0 = this.closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = this.closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
      const p3 = this.closed ? pts[(i + 2) % n] : pts[Math.min(n - 1, i + 2)];
      for (let j = 0; j < samplesPerSeg; j++) {
        const p = evalCatmullRomCentripetal(p0, p1, p2, p3, j / samplesPerSeg, this.alpha);
        if (sampled.length > 0) {
          total += p.distanceTo(sampled[sampled.length - 1]);
          cumLen.push(total);
        }
        sampled.push(p);
      }
    }
    if (n > 0) {
      const last = this.closed ? new Vec3(pts[0].x, pts[0].y, pts[0].z) : new Vec3(pts[n - 1].x, pts[n - 1].y, pts[n - 1].z);
      if (sampled.length > 0) {
        total += last.distanceTo(sampled[sampled.length - 1]);
        cumLen.push(total);
      }
      sampled.push(last);
    }
    this._arcCache = { sampled, cumLen, total };
    return this._arcCache;
  }
  getLength() {
    return this._buildArcSamples(20).total;
  }
  getSpacedPoints(divisions) {
    const { sampled, cumLen, total } = this._buildArcSamples(20);
    if (sampled.length === 0) return [];
    const out = [];
    let cursor = 0;
    for (let i = 0; i <= divisions; i++) {
      const target = (i / Math.max(1, divisions)) * total;
      while (cursor < cumLen.length - 2 && cumLen[cursor + 1] < target) cursor++;
      const l0 = cumLen[cursor];
      const l1 = cumLen[cursor + 1];
      const frac = l1 > l0 ? (target - l0) / (l1 - l0) : 0;
      const a = sampled[cursor];
      const b = sampled[Math.min(sampled.length - 1, cursor + 1)];
      out.push(new Vec3(a.x + (b.x - a.x) * frac, a.y + (b.y - a.y) * frac, a.z + (b.z - a.z) * frac));
    }
    return out;
  }
}

// ---------------- Live codebase loaders ----------------

function createBaseSandbox() {
  const storage = new Map();
  const win = { ApexGP: {} };
  return {
    window: win,
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    THREE: { Vector3: Vec3, CatmullRomCurve3: CatmullRomCurve3Shim },
    Float32Array,
    Math,
    Array,
    Object,
    JSON,
    Set,
    Map,
    Number,
    Infinity,
    isFinite,
    parseFloat,
    parseInt,
    console,
  };
}

function loadCars() {
  const src = fs.readFileSync(CARS_JS_PATH, 'utf8');
  const sb = createBaseSandbox();
  vm.runInNewContext(src, sb, { filename: CARS_JS_PATH });
  return sb.window.ApexGP.Cars;
}

function loadCarSpecs() {
  const carsApi = loadCars();
  const src = fs.readFileSync(CARS_CONFIG_JS_PATH, 'utf8');
  const sb = createBaseSandbox();
  sb.window.ApexGP.Cars = carsApi;
  vm.runInNewContext(src, sb, { filename: CARS_CONFIG_JS_PATH });
  return sb.window.ApexGP.GitCarSpecs || sb.window.ApexGP.FileCarSpecs || {};
}

function loadDualSoundConfig() {
  const src = fs.readFileSync(SOUND_CONFIG_JS_PATH, 'utf8');
  const sb = createBaseSandbox();
  vm.runInNewContext(src, sb, { filename: SOUND_CONFIG_JS_PATH });
  return sb.window.ApexGP.DualSoundConfig || {};
}

function loadTracks() {
  const src = fs.readFileSync(TRACKS_JS_PATH, 'utf8');
  const sb = createBaseSandbox();
  vm.runInNewContext(src, sb, { filename: TRACKS_JS_PATH });
  return sb.window.ApexGP.Tracks;
}

function extractObjectLiteralKeys(filePath, constName) {
  const src = fs.readFileSync(filePath, 'utf8');
  const marker = new RegExp(`const\\s+${constName}\\s*=\\s*\\{`);
  const match = marker.exec(src);
  if (!match) return [];
  const start = src.indexOf('{', match.index);
  let depth = 0;
  let end = -1;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end < 0) return [];
  const body = src.slice(start + 1, end);
  const keys = [];
  let d = 0;
  let lineStartDepth = 0;
  let buf = '';
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === '\n') {
      if (lineStartDepth === 0) {
        const m = /^\s*(?:['"]?)([a-zA-Z0-9_]+)(?:['"]?)\s*:/.exec(buf);
        if (m) keys.push(m[1]);
      }
      buf = '';
      lineStartDepth = d;
      continue;
    }
    if (d === 0) buf += ch;
    if (ch === '{' || ch === '[') d++;
    else if (ch === '}' || ch === ']') d = Math.max(0, d - 1);
  }
  if (lineStartDepth === 0 && buf.trim()) {
    const m = /^\s*(?:['"]?)([a-zA-Z0-9_]+)(?:['"]?)\s*:/.exec(buf);
    if (m) keys.push(m[1]);
  }
  return keys;
}

function extractObjectLiteral(filePath, constName) {
  const src = fs.readFileSync(filePath, 'utf8');
  const marker = new RegExp(`const\\s+${constName}\\s*=\\s*\\{`);
  const match = marker.exec(src);
  if (!match) return {};
  const start = src.indexOf('{', match.index);
  let depth = 0;
  let end = -1;
  for (let i = start; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end < 0) return {};
  const lit = src.slice(start, end + 1);
  return vm.runInNewContext(`(${lit})`, { Object, Math, Array, Number });
}

function loadServerRegistryState() {
  const baseTracks = extractObjectLiteral(SERVER_JS_PATH, 'BASE_TRACKS');
  const baseCarGroupMap = extractObjectLiteral(SERVER_JS_PATH, 'BASE_CAR_GROUP_MAP');
  let registry = null;
  if (fs.existsSync(REGISTRY_JSON_PATH)) {
    try {
      registry = JSON.parse(fs.readFileSync(REGISTRY_JSON_PATH, 'utf8'));
    } catch (err) {
      console.error(`[WARN] Failed to parse ${REGISTRY_JSON_PATH}: ${err.message}`);
    }
  }
  return { baseTracks, baseCarGroupMap, registry };
}

function loadAudioVocab() {
  return {
    soundTypes: new Set(extractObjectLiteralKeys(AUDIO_JS_PATH, 'SOUND_TEMPLATES')),
    popcornStyles: new Set(extractObjectLiteralKeys(AUDIO_JS_PATH, 'POPCORN_SPECS')),
  };
}

function loadFasciaVocab() {
  return {
    assetCars: new Set(extractObjectLiteralKeys(FASCIA_JS_PATH, 'ASSET_CARS')),
    themes: new Set(extractObjectLiteralKeys(FASCIA_JS_PATH, 'CAR_FASCIA_THEMES')),
  };
}

// ---------------- Helpers ----------------

function round2(v) {
  return Math.round(v * 100) / 100;
}

function round3(v) {
  return Math.round(v * 1000) / 1000;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function parseFlags(argv) {
  const positional = [];
  const flags = new Set();
  for (const arg of argv) {
    if (arg.startsWith('--')) flags.add(arg);
    else positional.push(arg);
  }
  return { positional, flags };
}

function runExternalValidator(blueprintPath, kind = 'car') {
  if (!fs.existsSync(VALIDATOR_PATH)) {
    console.warn(`[WARN] scripts/validate-blueprint.mjs not found; running built-in checks only.`);
    return true;
  }
  const flag = kind === 'track' ? '--track' : '--car';
  try {
    const out = execFileSync(process.execPath, [VALIDATOR_PATH, flag, blueprintPath], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    if (out.trim()) console.log(out.trim());
    return true;
  } catch (err) {
    const stdout = err.stdout ? String(err.stdout).trim() : '';
    const stderr = err.stderr ? String(err.stderr).trim() : '';
    console.error(`[FAIL] validate-blueprint.mjs rejected ${blueprintPath}:`);
    if (stdout) console.error(stdout);
    if (stderr) console.error(stderr);
    return false;
  }
}

function checkJsSyntax(filePath) {
  execFileSync(process.execPath, ['--check', filePath], { cwd: REPO_ROOT, stdio: 'pipe' });
}

function readRegistryEntries(registry) {
  const tracks = {};
  const cars = {};
  if (registry && typeof registry === 'object' && !Array.isArray(registry)) {
    if (Array.isArray(registry.tracks)) {
      for (const item of registry.tracks) {
        if (item && item.id) tracks[item.id] = { laps: item.laps, minSec: item.minSec };
      }
    } else if (registry.tracks && typeof registry.tracks === 'object') {
      for (const [id, spec] of Object.entries(registry.tracks)) {
        tracks[id] = spec;
      }
    }
    if (Array.isArray(registry.cars)) {
      for (const item of registry.cars) {
        if (item && item.id) cars[item.id] = item.group;
      }
    } else if (registry.cars && typeof registry.cars === 'object') {
      for (const [id, val] of Object.entries(registry.cars)) {
        cars[id] = typeof val === 'string' ? val : (val && val.group);
      }
    }
  }
  return { tracks, cars };
}

// ---------------- Track geometry & anti-cheat balance ----------------

function analyzeTrackSpline(controlPoints, opts = {}) {
  const isPointToPoint = !!opts.isPointToPoint;
  const isClosed = !isPointToPoint;
  const vectors = controlPoints.map((p) =>
    Array.isArray(p) ? new Vec3(Number(p[0]), Number(p[1]), Number(p[2])) : new Vec3(Number(p.x), Number(p.y || 0), Number(p.z))
  );
  const curve = new CatmullRomCurve3Shim(vectors, isClosed, 'centripetal', 0.5);
  const totalLength = curve.getLength();
  const n = opts.samples || clamp(Math.round(totalLength / 4), 240, 1520);
  const rawPts = curve.getSpacedPoints(isClosed ? n : n - 1);
  const points = rawPts.slice(0, n);
  const ds = totalLength / (isClosed ? n : Math.max(1, n - 1));
  const wrapOrClamp = (idx) => (isClosed ? ((idx % n) + n) % n : clamp(idx, 0, n - 1));

  // Tangents & curvature (matching tracks.js)
  const tangents = new Array(n);
  let minY = Infinity;
  let maxY = -Infinity;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < n; i++) {
    const p = points[i];
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
    const prev = points[wrapOrClamp(i - 1)];
    const next = points[wrapOrClamp(i + 1)];
    tangents[i] = new Vec3().subVectors(next, prev).normalize();
  }

  const curvatures = new Array(n);
  for (let i = 0; i < n; i++) {
    const tPrev = tangents[wrapOrClamp(i - 2)];
    const tNext = tangents[wrapOrClamp(i + 2)];
    const crossY = tPrev.z * tNext.x - tPrev.x * tNext.z;
    curvatures[i] = crossY / Math.max(4 * ds, 1e-3);
  }
  const smoothCurv = new Array(n);
  let maxCurv = 0;
  let sumAbsCurv = 0;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = -2; k <= 2; k++) s += curvatures[wrapOrClamp(i + k)];
    smoothCurv[i] = s / 5;
    const ac = Math.abs(smoothCurv[i]);
    if (ac > maxCurv) maxCurv = ac;
    sumAbsCurv += ac;
  }

  // Exact tracks.js speed profile pass
  const maxCruise = opts.maxCruise || 74;
  const latGrip = 14.4;
  const idealSpeed = new Array(n);
  for (let i = 0; i < n; i++) {
    const k = Math.max(Math.abs(smoothCurv[i]), 0.0004);
    idealSpeed[i] = Math.min(maxCruise, Math.sqrt(latGrip / k));
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let i = n - 1; i >= 0; i--) {
      if (!isClosed && i === n - 1) continue;
      const vNext = idealSpeed[wrapOrClamp(i + 1)];
      const vAllowed = Math.sqrt(vNext * vNext + 2 * 14.5 * ds);
      if (vAllowed < idealSpeed[i]) idealSpeed[i] = vAllowed;
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      if (!isClosed && i === 0) continue;
      const vPrev = idealSpeed[wrapOrClamp(i - 1)];
      const vAllowed = Math.sqrt(vPrev * vPrev + 2 * 8.8 * ds);
      if (vAllowed < idealSpeed[i]) idealSpeed[i] = vAllowed;
    }
  }

  let idealLapSec = 0;
  for (let i = 0; i < (isClosed ? n : n - 1); i++) {
    idealLapSec += ds / Math.max(8, idealSpeed[i]);
  }

  // Endpoint closure check (for closed circuits, warn if start/end gap exceeds 220m)
  let closureGapM = 0;
  if (isClosed && vectors.length >= 2) {
    closureGapM = vectors[0].distanceTo(vectors[vectors.length - 1]);
  }

  let zeroSegCount = 0;
  for (let i = 1; i < vectors.length; i++) {
    if (vectors[i].distanceTo(vectors[i - 1]) < 1.0) zeroSegCount++;
  }

  return {
    isClosed,
    isPointToPoint,
    totalLengthM: Math.round(totalLength),
    samples: n,
    elevationSpanM: Math.round(maxY - minY),
    minY: round2(minY),
    maxY: round2(maxY),
    netElevationDeltaM: vectors.length ? Math.round(vectors[vectors.length - 1].y - vectors[0].y) : 0,
    bounds: { minX: Math.round(minX), maxX: Math.round(maxX), minZ: Math.round(minZ), maxZ: Math.round(maxZ) },
    avgCurvature: +((sumAbsCurv / Math.max(1, n)).toFixed(4)),
    maxCurvature: +maxCurv.toFixed(4),
    idealLapSec: round2(idealLapSec),
    avgIdealKmh: round2((totalLength / Math.max(1, idealLapSec)) * 3.6),
    closureGapM: Math.round(closureGapM),
    zeroSegCount,
  };
}

function recommendTrackBalance(stats, opts = {}) {
  const isPractice = opts.category === 'practice' || !!opts.isSkidpad || !!opts.isOpenArena;
  const isP2P = !!opts.isPointToPoint;
  let laps = opts.raceLaps || opts.laps;
  if (!laps || !Number.isFinite(Number(laps))) {
    if (isPractice) laps = 5;
    else if (isP2P || stats.totalLengthM >= 3200) laps = 1;
    else if (stats.totalLengthM < 1150) laps = 3;
    else laps = 2;
  }
  laps = clamp(Math.round(Number(laps)), 1, 20);

  // Anti-cheat minSec: aligned with validate-blueprint.mjs (totalRaceDistM / 95 m/s ≈ 342 km/h max avg)
  // and ideal racing-line pace, rounded to nearest 5s and clamped [5, 3600].
  let minSec;
  if (isPractice) {
    minSec = null;
  } else {
    const totalM = stats.totalLengthM * laps;
    const distFloor = Math.round((totalM / 95) / 5) * 5;
    const paceFloor = Math.round((stats.idealLapSec * laps * 0.65) / 5) * 5;
    minSec = clamp(Math.max(distFloor, paceFloor), 15, 3600);
  }
  return { laps, minSec, totalDistanceM: stats.totalLengthM * laps };
}

// ---------------- Car blueprint derivation & balance ----------------

function pickSoundType(bp, soundVocab) {
  const audio = bp.audio && typeof bp.audio === 'object' ? bp.audio : (bp.sound && typeof bp.sound === 'object' ? bp.sound : {});
  if (audio.soundType && soundVocab.soundTypes.has(audio.soundType)) return audio.soundType;
  if (bp.soundType && soundVocab.soundTypes.has(bp.soundType)) return bp.soundType;
  const cyl = Number(bp.cylinders || 4);
  const ind = bp.induction || 'na';
  if (cyl === 2) return 'rotary_t';
  if (cyl === 10) return 'v10_na';
  if (cyl === 8) return ind === 'supercharger' ? 'v8_sc' : 'v8_na';
  if (cyl === 6) return ind === 'supercharger' ? 'v6_sc' : ind === 'turbo' ? 'i6_tt' : 'flat6_na';
  return ind === 'turbo' ? 'i4_n' : 'i4_na';
}

function inferGearRatios(gearCount, drivetrain, concept, induction) {
  const g = clamp(Math.round(gearCount || 6), 5, 8);
  const base = (GEAR_RATIO_PRESETS[g] || GEAR_RATIO_PRESETS[6]).slice();
  const mult = concept === 'straight' ? 0.96 : concept === 'corner' ? 1.04 : 1.0;
  return base.map((r, idx) => (idx === 0 ? 0 : round2(clamp(r * (idx >= g - 1 ? mult : 1 + (mult - 1) * 0.4), 0.55, 5.4))));
}

function inferFasciaFallback(bp, group, concept, fasciaVocab) {
  const explicit = (bp.fascia && bp.fascia.templateId) || bp.fasciaDonor || (bp.visual && bp.visual.fasciaDonor);
  if (explicit && fasciaVocab.themes.has(explicit)) {
    return { donor: explicit, explicit: true, runtimeFallback: 'gtr' };
  }
  const byGroup = DEFAULT_FASCIA_DONORS[group] || DEFAULT_FASCIA_DONORS.performance;
  const donor = byGroup[concept] || byGroup.balance || 'gtr';
  return {
    donor: fasciaVocab.themes.has(donor) ? donor : 'gtr',
    explicit: false,
    runtimeFallback: 'gtr',
    note: 'car-fascia-assets.js falls back to CAR_FASCIA_THEMES.gtr when an ID is not registered in CAR_FASCIA_THEMES.',
  };
}

function buildSoundConfigEntry(car, bp, soundVocab) {
  const preset = DEFAULT_SOUND_PROFILES[car.soundType] || DEFAULT_SOUND_PROFILES.i4_na;
  const srcSound = (bp.audio && typeof bp.audio === 'object')
    ? bp.audio
    : ((bp.sound && typeof bp.sound === 'object') ? bp.sound : {});
  const popcornStyle = (srcSound.popcornStyle && soundVocab.popcornStyles.has(srcSound.popcornStyle))
    ? srcSound.popcornStyle
    : (car.popcornStyle && soundVocab.popcornStyles.has(car.popcornStyle) ? car.popcornStyle : preset.popcornStyle);
  const idleDonor = srcSound.idleDonor || preset.idleDonor;
  const idleSoundType = srcSound.idleSoundType || preset.idleSoundType;
  const isV8 = car.soundType === 'v8_na' || car.soundType === 'v8_sc';
  const isHighRev = car.redline >= 8500;
  const idlePitchSemis = isV8 ? -3.5 : isHighRev ? 1.0 : -1.0;
  const revPitchSemis = isV8 ? -10 : car.soundType === 'v10_na' ? -6 : car.induction === 'turbo' ? -2.0 : -1.0;
  const semitoneToMult = (s) => round3(Math.pow(2, s / 12));

  const defaultIdle = {
    targetRpm: Math.round(clamp(car.idleRpm * 0.88, 650, 960)),
    volume: isV8 ? 1.3 : 1.22,
    body: isV8 ? 1.14 : 0.98,
    pitchSemis: idlePitchSemis,
    warmthHz: isV8 ? 190 : isHighRev ? 245 : 225,
    lopeDepth: isV8 ? 0.22 : car.induction === 'turbo' ? 0.08 : 0.04,
    lopeIntervalMs: isV8 ? 380 : 320,
    pitchMult: semitoneToMult(idlePitchSemis),
  };
  const defaultRev = {
    volume: isHighRev ? 1.25 : 1.12,
    pitchSemis: revPitchSemis,
    drive: car.induction === 'turbo' ? 1.35 : 1.05,
    toneOpen: 1.1,
    tipIn: car.induction === 'na' ? 1.05 : 1.25,
    inductionGain: car.induction === 'na' ? 1.45 : car.induction === 'supercharger' ? 0.75 : 0.38,
    popcornStyle,
    crackleVolume: isV8 ? 0.35 : car.induction === 'turbo' ? 1.25 : 1.0,
    crackleFreq: isV8 ? 0.25 : car.induction === 'turbo' ? 0.78 : 0.5,
    pitchMult: semitoneToMult(revPitchSemis),
    mix: {
      core: 0.78,
      exhaust: 0.88,
      intake: 0.75,
      mech: 0.58,
      space: isV8 ? 0.62 : 0.38,
    },
  };
  const defaultCrossfade = {
    spanRpm: 560,
    curveMode: 'early_rev',
    throttleAssist: 0.44,
  };

  const idle = Object.assign({}, defaultIdle, srcSound.idle || {});
  const revMix = Object.assign({}, defaultRev.mix, (srcSound.rev && srcSound.rev.mix) || {});
  const rev = Object.assign({}, defaultRev, srcSound.rev || {}, { popcornStyle, mix: revMix });
  const crossfade = Object.assign({}, defaultCrossfade, srcSound.crossfade || {});

  return {
    id: car.id,
    name: car.name,
    soundType: car.soundType,
    idleDonor,
    idleSoundType,
    induction: car.induction,
    redline: car.redline,
    idle,
    rev,
    crossfade,
  };
}

function normalizeCarBlueprint(raw) {
  const specs = raw.specs || raw;
  const identity = raw.identity || raw;
  const visual = raw.visual || raw.style || {};
  const audio = raw.audio && typeof raw.audio === 'object' ? raw.audio : (raw.sound && typeof raw.sound === 'object' ? raw.sound : {});
  const physics = raw.physics || raw.handling || raw;
  const drivetrainBlock = raw.drivetrain && typeof raw.drivetrain === 'object' ? raw.drivetrain : {};
  const engineBlock = raw.engine && typeof raw.engine === 'object' ? raw.engine : {};
  const suspensionBlock = raw.suspension && typeof raw.suspension === 'object' ? raw.suspension : {};

  const id = String(raw.id || identity.id || '').trim();
  const name = String(raw.name || identity.name || id).trim();
  const baseHP = Number(specs.baseHP ?? engineBlock.hp ?? raw.hp ?? 350);
  const group = raw.group && VALID_CAR_GROUPS.has(raw.group)
    ? raw.group
    : (baseHP < 300 ? 'standard' : baseHP < 500 ? 'performance' : 'extreme');
  const concept = raw.concept && VALID_CONCEPTS.has(raw.concept) ? raw.concept : 'balance';
  const drivetrain = (typeof raw.drivetrain === 'string' ? raw.drivetrain : drivetrainBlock.layout) || specs.drivetrain || 'FR';
  const induction = engineBlock.induction || specs.induction || raw.induction || 'turbo';
  const cylinders = Number(engineBlock.cylinders ?? specs.cylinders ?? raw.cylinders ?? 4);
  const mass = Math.round(Number(specs.mass ?? raw.massKg ?? raw.mass ?? (group === 'standard' ? 1280 : group === 'performance' ? 1440 : 1490)));
  const redline = Math.round(Number(engineBlock.redline ?? specs.redline ?? raw.redline ?? (induction === 'na' ? 7800 : 7200)));
  const idleRpm = Math.round(Number(engineBlock.idleRpm ?? specs.idleRpm ?? raw.idleRpm ?? (cylinders >= 8 ? 780 : 860)));
  const baseTorqueNm = Math.round(Number(
    engineBlock.torqueNm ?? specs.baseTorqueNm ?? raw.torqueNm ?? ((baseHP * 7127) / (redline * 0.82))
  ));

  const gearCount = clamp(Math.round(Number(
    drivetrainBlock.gearCount ?? specs.gearCount ?? raw.gearCount ??
    (Array.isArray(drivetrainBlock.gearRatios || raw.gearRatios) ? (drivetrainBlock.gearRatios || raw.gearRatios).length - 1 : 6)
  )), 5, 8);
  const rawRatios = drivetrainBlock.gearRatios || specs.gearRatios || raw.gearRatios;
  const gearRatios = Array.isArray(rawRatios) && rawRatios.length >= 6 && rawRatios.length <= 9
    ? rawRatios.map((r, i) => (i === 0 ? 0 : round2(Number(r))))
    : inferGearRatios(gearCount, drivetrain, concept, induction);

  const gripDefaults = {
    standard:    { f: 1.07, r: 1.04, turn: 1.12, aero: 0.93, df: 42, susp: 60, drift: 46 },
    performance: { f: 1.09, r: 1.06, turn: 1.12, aero: 0.98, df: 48, susp: 64, drift: 48 },
    extreme:     { f: 1.12, r: 1.10, turn: 1.12, aero: 1.08, df: 60, susp: 68, drift: 42 },
  }[group];

  const conceptMod = {
    straight: { f: -0.02, r: 0.01, turn: -0.04, aero: -0.02, df: -8, susp: -4, drift: 4 },
    corner:   { f: 0.04,  r: 0.03, turn: 0.06,  aero: 0.08,  df: 14, susp: 8,  drift: -12 },
    drift:    { f: 0.00,  r: -0.04, turn: 0.02, aero: -0.02, df: -4, susp: -2, drift: 22 },
    balance:  { f: 0.01,  r: 0.01, turn: 0.01,  aero: 0.01,  df: 2,  susp: 2,  drift: 0 },
  }[concept];

  const baseFrontGrip = round2(Number(physics.baseFrontGrip ?? raw.frontGrip ?? (gripDefaults.f + conceptMod.f)));
  const baseRearGrip = round2(Number(physics.baseRearGrip ?? raw.rearGrip ?? (gripDefaults.r + conceptMod.r)));
  const baseTurnIn = round2(Number(physics.baseTurnIn ?? raw.turnIn ?? (gripDefaults.turn + conceptMod.turn)));
  const baseAero = round2(Number(physics.baseAero ?? raw.aero ?? (gripDefaults.aero + conceptMod.aero)));
  const baseAeroDownforce = Math.round(Number(physics.baseAeroDownforce ?? raw.aeroDownforce ?? (gripDefaults.df + conceptMod.df)));
  const baseDriftBias = clamp(Math.round(Number(physics.baseDriftBias ?? raw.driftBias ?? (gripDefaults.drift + conceptMod.drift))), 15, 90);
  const baseSuspension = clamp(Math.round(Number(suspensionBlock.stiffness ?? physics.baseSuspension ?? (gripDefaults.susp + conceptMod.susp))), 20, 95);
  const baseBrakeBalance = clamp(Math.round(Number(physics.baseBrakeBalance ?? raw.brakeBalance ?? (drivetrain === 'FF' ? 60 : drivetrain === 'FR' ? 55 : 57))), 45, 70);
  const baseFinalDrive = clamp(Math.round(Number(drivetrainBlock.finalDrive ?? physics.baseFinalDrive ?? (concept === 'straight' ? 56 : concept === 'corner' ? 38 : 46))), 4, 98);

  const styleSrc = (raw.style && typeof raw.style === 'object') ? raw.style : (visual.style || visual);
  const styleDefaults = {
    bodyLen: round2(Number(styleSrc.bodyLen ?? 4.46)),
    bodyWidth: round2(Number(styleSrc.bodyWidth ?? (group === 'extreme' ? 1.94 : 1.84))),
    bodyHeight: round2(Number(styleSrc.bodyHeight ?? (group === 'extreme' ? 1.18 : 1.24))),
    wingStyle: styleSrc.wingStyle || (concept === 'corner' ? 'swan' : concept === 'drift' ? 'gt' : 'lip'),
    exhaustLayout: styleSrc.exhaustLayout || (cylinders >= 8 ? 'quad' : 'dual'),
    blowerScoop: !!(styleSrc.blowerScoop ?? false),
    hoodScoop: !!(styleSrc.hoodScoop ?? false),
    noseSlope: round2(Number(styleSrc.noseSlope ?? 0.22)),
    cabinBack: round2(Number(styleSrc.cabinBack ?? -0.18)),
    wheelStyle: styleSrc.wheelStyle || (concept === 'drift' ? 'te37_6' : concept === 'corner' ? 'y_split' : 'multi_10'),
    cabinSeats: String(styleSrc.cabinSeats ?? (concept === 'corner' ? '2' : '4')),
    cabinLen: round2(Number(styleSrc.cabinLen ?? 1.06)),
  };
  const style = Object.assign({}, styleSrc, styleDefaults);

  return {
    id,
    group,
    concept,
    name,
    category: raw.category || identity.category || `${drivetrain} · ${cylinders}기통 ${INDUCTION_LABELS[induction] || induction}`,
    cylindersLabel: raw.cylindersLabel || `${cylinders}기통`,
    engineSpec: raw.engineSpec || engineBlock.spec || `${cylinders}기통 ${INDUCTION_LABELS[induction] || induction}`,
    desc: raw.desc || identity.desc || `[${concept} · ${drivetrain}] ${Math.round(baseHP)}마력 ${name}`,
    drivetrain,
    induction,
    inductionLabel: raw.inductionLabel || INDUCTION_LABELS[induction] || '자연흡기 NA',
    cylinders,
    soundType: audio.soundType || raw.soundType || engineBlock.soundType || '',
    popcornStyle: audio.popcornStyle || raw.popcornStyle || '',
    popcornIntensity: Number(audio.popcornIntensity ?? raw.popcornIntensity ?? (induction === 'turbo' ? 1.02 : 0.84)),
    enginePitchBase: audio.enginePitchBase ?? raw.enginePitchBase,
    mass,
    baseHP: Math.round(baseHP),
    baseTorqueNm,
    redline,
    idleRpm,
    baseFrontGrip,
    baseRearGrip,
    baseTurnIn,
    baseAero,
    baseDriftBias,
    baseSuspension,
    suspensionType: suspensionBlock.type || raw.suspensionType || 'double_wishbone_multilink',
    suspensionLabel: suspensionBlock.label || raw.suspensionLabel || '전륜 더블 위시본 / 후륜 멀티링크',
    baseBrakeBalance,
    baseFinalDrive,
    transmissionLabel: drivetrainBlock.transmissionLabel || raw.transmissionLabel || `${gearRatios.length - 1}MT`,
    transmissionName: drivetrainBlock.transmissionName || raw.transmissionName || `${gearRatios.length - 1}단 변속기`,
    gearCount: gearRatios.length - 1,
    gearRatios,
    baseAeroDownforce,
    defaultColor: raw.defaultColor || visual.defaultColor || '#2563eb',
    colorName: raw.colorName || visual.colorName || '레이싱 블루',
    style,
  };
}

function buildCarDerivedStats(car, carsApi) {
  // Run exact js/cars.js straight-line physics simulator by temporarily pushing car into CAR_DEFS inside isolated sandbox
  const src = fs.readFileSync(CARS_JS_PATH, 'utf8');
  const sb = createBaseSandbox();
  vm.runInNewContext(src, sb, { filename: CARS_JS_PATH });
  const api = sb.window.ApexGP.Cars;
  api.list.push(Object.assign({}, car, { defaultTuning: Object.assign({}, api.defaultTuning) }));
  const computed = api.computeCarStats(car.id, api.defaultTuning);
  const aeroNorm = clamp((car.baseAeroDownforce ?? 50) / 100, 0.1, 0.95);
  const aeroDrag = round3(0.31 + aeroNorm * 0.085);
  return Object.assign({}, computed, { aeroDrag });
}

function renderCarJsSnippet(car) {
  const obj = {
    id: car.id,
    group: car.group,
    concept: car.concept,
    name: car.name,
    category: car.category,
    cylindersLabel: car.cylindersLabel,
    engineSpec: car.engineSpec,
    desc: car.desc,
    drivetrain: car.drivetrain,
    induction: car.induction,
    inductionLabel: car.inductionLabel,
    cylinders: car.cylinders,
    soundType: car.soundType,
    popcornStyle: car.popcornStyle,
    popcornIntensity: car.popcornIntensity,
    mass: car.mass,
    baseHP: car.baseHP,
    baseTorqueNm: car.baseTorqueNm,
    redline: car.redline,
    idleRpm: car.idleRpm,
    enginePitchBase: car.enginePitchBase,
    baseFrontGrip: car.baseFrontGrip,
    baseRearGrip: car.baseRearGrip,
    baseTurnIn: car.baseTurnIn,
    baseAero: car.baseAero,
    baseDriftBias: car.baseDriftBias,
    baseSuspension: car.baseSuspension,
    suspensionType: car.suspensionType,
    suspensionLabel: car.suspensionLabel,
    baseBrakeBalance: car.baseBrakeBalance,
    baseFinalDrive: car.baseFinalDrive,
    transmissionLabel: car.transmissionLabel,
    transmissionName: car.transmissionName,
    gearCount: car.gearCount,
    gearRatios: car.gearRatios,
    baseAeroDownforce: car.baseAeroDownforce,
    defaultColor: car.defaultColor,
    colorName: car.colorName,
    style: car.style,
  };
  const jsonLines = JSON.stringify(obj, null, 2).split('\n');
  // Insert defaultTuning property right before final closing brace
  jsonLines.splice(jsonLines.length - 1, 0, '  "defaultTuning": Object.assign({}, DEFAULT_TUNING)');
  // Add trailing comma to style line
  const styleCloseIdx = jsonLines.length - 3;
  if (jsonLines[styleCloseIdx] && !jsonLines[styleCloseIdx].trim().endsWith(',')) {
    jsonLines[styleCloseIdx] += ',';
  }
  return jsonLines.map((l) => `    ${l}`).join('\n');
}

function renderCarConfigSnippet(car) {
  const entry = {
    mass: car.mass,
    baseHP: car.baseHP,
    baseTorqueNm: car.baseTorqueNm,
    redline: car.redline,
    idleRpm: car.idleRpm,
    baseFrontGrip: car.baseFrontGrip,
    baseRearGrip: car.baseRearGrip,
    baseTurnIn: car.baseTurnIn,
    baseAero: car.baseAero,
    baseDriftBias: car.baseDriftBias,
    baseSuspension: car.baseSuspension,
    baseBrakeBalance: car.baseBrakeBalance,
    baseFinalDrive: car.baseFinalDrive,
    baseAeroDownforce: car.baseAeroDownforce,
    drivetrain: car.drivetrain,
    induction: car.induction,
    gearCount: car.gearCount,
    gearRatios: car.gearRatios,
    gearSchemaVer: 2,
    specSchemaVer: 3,
    defaultColor: car.defaultColor,
    colorName: car.colorName,
    style: Object.assign({
      wingScale: 1,
      wheelScale: 1,
      wheelWidthScale: 1,
      rideHeightDelta: 0,
      camberDeg: 0,
      trackOffset: 0,
      windowTint: 75,
      splitterScale: 1,
      diffuserScale: 1,
      diffuserColor: '#151922',
      exhaustColor: '#dbe3ee',
      hoodStyle: car.style.blowerScoop ? 'blower' : car.style.hoodScoop ? 'scoop' : 'clean',
      paintFinish: 'metallic',
      rimColor: '#262d3a',
      caliperColor: '#ef4444',
      exhaustTipStyle: 'titanium',
      diffuserStyle: 'gt_fins',
      plateStyle: 'model',
      roofStyle: 'auto',
      roofColor: '#141820',
      sunroof: 'none',
      headlightTint: 'clear',
      taillightTint: 'ruby',
    }, car.style),
  };
  return `    ${JSON.stringify(car.id)}: ${JSON.stringify(entry, null, 2).replace(/\n/g, '\n    ')}`;
}

function renderSoundConfigSnippet(soundEntry) {
  return `    ${JSON.stringify(soundEntry.id)}: ${JSON.stringify(soundEntry, null, 2).replace(/\n/g, '\n    ')}`;
}

function renderTrackJsSnippet(def) {
  const clean = {
    id: def.id,
    name: def.name,
    badge: def.badge,
    subtitle: def.subtitle,
    theme: def.theme,
    isSkidpad: !!def.isSkidpad,
    ...(def.isPointToPoint ? { isPointToPoint: true } : {}),
    raceLaps: def.raceLaps,
    width: def.width,
    runoffWidth: def.runoffWidth,
    wallOffset: def.wallOffset,
    samples: def.samples,
    ...(def.maxCruise ? { maxCruise: def.maxCruise } : {}),
    ...(Array.isArray(def.surfaceZones) && def.surfaceZones.length ? { surfaceZones: def.surfaceZones } : {}),
    ...(Array.isArray(def.widthZones) && def.widthZones.length ? { widthZones: def.widthZones } : {}),
    ...(Array.isArray(def.bumps) && def.bumps.length ? { bumps: def.bumps } : {}),
    ...(Array.isArray(def.bridgeRange) && def.bridgeRange.length === 2 ? { bridgeRange: def.bridgeRange } : {}),
    brakingZones: def.brakingZones || [],
    controlPoints: def.controlPoints,
  };
  return JSON.stringify(clean, null, 2).split('\n').map((l) => `    ${l}`).join('\n');
}

// ---------------- Safe idempotent file insertion helpers ----------------

function insertBeforeArrayClose(filePath, markerRegex, snippet, idCheckPattern) {
  const src = fs.readFileSync(filePath, 'utf8');
  if (idCheckPattern.test(src)) {
    throw new Error(`Duplicate ID already exists in ${path.relative(REPO_ROOT, filePath)}`);
  }
  const m = markerRegex.exec(src);
  if (!m) {
    throw new Error(`Could not find insertion anchor in ${path.relative(REPO_ROOT, filePath)}`);
  }
  const insertPos = m.index;
  const before = src.slice(0, insertPos).replace(/\s*$/, '');
  const needsComma = !before.endsWith(',') && !before.endsWith('[');
  const updated = `${before}${needsComma ? ',' : ''}\n${snippet}\n${src.slice(insertPos)}`;
  fs.writeFileSync(filePath, updated, 'utf8');
  checkJsSyntax(filePath);
}

function insertBeforeObjectClose(filePath, markerRegex, snippet, idCheckPattern) {
  const src = fs.readFileSync(filePath, 'utf8');
  if (idCheckPattern.test(src)) {
    throw new Error(`Duplicate ID already exists in ${path.relative(REPO_ROOT, filePath)}`);
  }
  const m = markerRegex.exec(src);
  if (!m) {
    throw new Error(`Could not find insertion anchor in ${path.relative(REPO_ROOT, filePath)}`);
  }
  const insertPos = m.index;
  const before = src.slice(0, insertPos).replace(/\s*$/, '');
  const needsComma = !before.endsWith(',') && !before.endsWith('{');
  const updated = `${before}${needsComma ? ',' : ''}\n${snippet}\n${src.slice(insertPos)}`;
  fs.writeFileSync(filePath, updated, 'utf8');
  checkJsSyntax(filePath);
}

function mergeIntoRegistryFile({ cars = {}, tracks = {} }) {
  let existing = { cars: {}, tracks: {} };
  if (fs.existsSync(REGISTRY_JSON_PATH)) {
    const parsed = JSON.parse(fs.readFileSync(REGISTRY_JSON_PATH, 'utf8'));
    const cur = readRegistryEntries(parsed);
    existing = { cars: cur.cars, tracks: cur.tracks };
  }
  const merged = {
    cars: Object.assign({}, existing.cars, cars),
    tracks: Object.assign({}, existing.tracks, tracks),
  };
  fs.writeFileSync(REGISTRY_JSON_PATH, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
  return merged;
}

// ---------------- Commands ----------------

function cmdList(asJson) {
  const carsApi = loadCars();
  const tracksApi = loadTracks();
  const { baseTracks, baseCarGroupMap, registry } = loadServerRegistryState();
  const regEntries = readRegistryEntries(registry);

  const circuitTracks = tracksApi.getCircuitTracks();
  const practiceTracks = tracksApi.getPracticeTracks();

  const groupCounts = { standard: 0, performance: 0, extreme: 0 };
  for (const c of carsApi.list) {
    if (groupCounts[c.group] !== undefined) groupCounts[c.group]++;
  }

  if (asJson) {
    console.log(JSON.stringify({
      cars: carsApi.list.map((c) => ({
        id: c.id, name: c.name, group: c.group, concept: c.concept,
        hp: c.baseHP, mass: c.mass, drivetrain: c.drivetrain,
        induction: c.induction, soundType: c.soundType,
        inServerBase: Object.prototype.hasOwnProperty.call(baseCarGroupMap, c.id),
      })),
      groupCounts,
      tracks: circuitTracks.map((t) => ({
        id: t.id, name: t.name, category: t.category, theme: t.theme,
        laps: t.raceLaps, lengthM: Math.round(t.totalLength),
        elevationSpanM: t.elevationSpan, isPointToPoint: !!t.isPointToPoint,
        minSec: baseTracks[t.id] ? baseTracks[t.id].minSec : null,
      })),
      practiceTracks: practiceTracks.map((t) => ({
        id: t.id, name: t.name, category: t.category, laps: t.raceLaps,
        lengthM: Math.round(t.totalLength),
      })),
      registryAdditions: regEntries,
    }, null, 2));
    return;
  }

  console.log(`=== APEX CIRCUIT LIVE CARS (${carsApi.list.length}: STD=${groupCounts.standard}, PERF=${groupCounts.performance}, EXT=${groupCounts.extreme}) ===`);
  console.log('ID'.padEnd(12) + 'GROUP'.padEnd(13) + 'HP'.padStart(5) + '  MASS'.padStart(8) + '  DRV  IND          SOUND       NAME');
  for (const c of carsApi.list) {
    console.log(
      c.id.padEnd(12) +
      c.group.padEnd(13) +
      String(c.baseHP).padStart(5) +
      `${c.mass}kg`.padStart(8) +
      `  ${c.drivetrain.padEnd(3)}  ${c.induction.padEnd(12)} ${(c.soundType || '-').padEnd(11)} ${c.name}`
    );
  }

  console.log(`\n=== COMPETITIVE CIRCUITS (${circuitTracks.length}) ===`);
  console.log('ID'.padEnd(22) + 'CAT'.padEnd(10) + 'LAPS'.padStart(4) + '  LEN'.padStart(8) + '  MINSEC'.padStart(8) + '  ELEV'.padStart(7) + '  TYPE  THEME');
  for (const t of circuitTracks) {
    const srv = baseTracks[t.id];
    const minSec = srv ? `${srv.minSec}s` : (regEntries.tracks[t.id] ? `${regEntries.tracks[t.id].minSec}s*` : '-');
    console.log(
      t.id.padEnd(22) +
      t.category.padEnd(10) +
      String(t.raceLaps).padStart(4) +
      `${Math.round(t.totalLength)}m`.padStart(8) +
      minSec.padStart(8) +
      `${t.elevationSpan}m`.padStart(7) +
      `  ${t.isPointToPoint ? 'P2P ' : 'LOOP'}  ${t.theme}`
    );
  }

  console.log(`\n=== PRACTICE TRACKS (${practiceTracks.length}, excluded from leaderboard) ===`);
  for (const t of practiceTracks) {
    console.log(`${t.id.padEnd(22)} ${t.category.padEnd(10)} ${String(t.raceLaps).padStart(3)}L  ${Math.round(t.totalLength)}m  ${t.name}`);
  }

  const regCarKeys = Object.keys(regEntries.cars);
  const regTrackKeys = Object.keys(regEntries.tracks);
  console.log(`\n=== content-registry.json ADDITIONS (${fs.existsSync(REGISTRY_JSON_PATH) ? 'present' : 'not created yet'}) ===`);
  console.log(`Cars:   ${regCarKeys.length ? regCarKeys.map((k) => `${k} (${regEntries.cars[k]})`).join(', ') : '(none)'}`);
  console.log(`Tracks: ${regTrackKeys.length ? regTrackKeys.map((k) => `${k} (${regEntries.tracks[k].laps}L, ${regEntries.tracks[k].minSec}s)`).join(', ') : '(none)'}`);
}

function walkSourceFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'vendor' || entry.name === 'assets' || entry.name === 'node_modules') continue;
      if (/[^\x00-\x7F]/.test(entry.name)) continue; // skip backup folders like 외관따놓은거
      walkSourceFiles(full, out);
    } else if (/\.(html|js)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function cmdAuditTouchpoints(asJson) {
  const carsApi = loadCars();
  const tracksApi = loadTracks();
  const carIds = carsApi.list.map((c) => c.id);
  const trackIds = tracksApi.list.map((t) => t.id);

  const carIdGroup = carIds.map((id) => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const trackIdGroup = trackIds.map((id) => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');

  const countRe = /(14종|14대|14개|10종|10대|10개|12종|12대|12개|전체\s*\(14\)|스탠다드\s*\(5\)|퍼포먼스\s*\(5\)|익스트림\s*\(4\)|5\s*\/\s*5\s*\/\s*4|총\s*4대)/;
  const carBranchRe = new RegExp(`(?:\\b(?:carId|id|car\\.id)\\s*(?:===|!==)\\s*['"](?:${carIdGroup})['"]|case\\s+['"](?:${carIdGroup})['"]\\s*:|^\\s*(?:['"]?)(?:${carIdGroup})(?:['"]?)\\s*:)`);
  const trackBranchRe = new RegExp(`(?:\\b(?:trackId|track\\.id|id)\\s*(?:===|!==)\\s*['"](?:${trackIdGroup})['"]|case\\s+['"](?:${trackIdGroup})['"]\\s*:|^\\s*(?:['"]?)(?:${trackIdGroup})(?:['"]?)\\s*:)`);
  const canonicalDataFiles = new Set([
    'apex-circuit/apex-circuit/js/cars.js',
    'apex-circuit/apex-circuit/js/cars-config.js',
    'apex-circuit/apex-circuit/js/engine-sound-config.js',
    'apex-circuit/apex-circuit/js/tracks.js',
  ]);

  const files = walkSourceFiles(GAME_ROOT).sort();
  const counts = [];
  const carTables = [];
  const trackTables = [];
  const canonicalSummary = [];

  for (const file of files) {
    const rel = path.relative(REPO_ROOT, file).replace(/\\/g, '/');
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);

    let carHits = 0;
    let trackHits = 0;
    const isCanonical = canonicalDataFiles.has(rel);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      const ln = i + 1;

      if (countRe.test(line)) {
        counts.push({ file: rel, line: ln, text: trimmed.slice(0, 140) });
      }
      if (carBranchRe.test(line)) {
        carHits++;
        if (!isCanonical) carTables.push({ file: rel, line: ln, text: trimmed.slice(0, 140) });
      }
      if (trackBranchRe.test(line)) {
        trackHits++;
        if (!isCanonical) trackTables.push({ file: rel, line: ln, text: trimmed.slice(0, 140) });
      }
    }
    if (isCanonical) {
      canonicalSummary.push({ file: rel, carRefLines: carHits, trackRefLines: trackHits });
    }
  }

  // Also flag leaderboard-server/server.js canonical maps
  const srvLines = fs.readFileSync(SERVER_JS_PATH, 'utf8').split(/\r?\n/);
  const serverHits = [];
  for (let i = 0; i < srvLines.length; i++) {
    if (/\b(BASE_TRACKS|BASE_CAR_GROUP_MAP|canonical\s+10|canonical\s+14)\b/i.test(srvLines[i])) {
      serverHits.push({ file: 'leaderboard-server/server.js', line: i + 1, text: srvLines[i].trim().slice(0, 120) });
    }
  }

  // Aggregate counts per file for compact summary
  const countByFile = (arr) => {
    const m = {};
    for (const item of arr) m[item.file] = (m[item.file] || 0) + 1;
    return m;
  };

  if (asJson) {
    console.log(JSON.stringify({ counts, carTables, trackTables, canonicalSummary, serverHits }, null, 2));
    return;
  }

  console.log('=== PHASE 5 HARDCODED TOUCHPOINT AUDIT ===');
  console.log(`Scanned ${files.length} source files under apex-circuit/apex-circuit/ (skipped vendor/, assets/, non-ASCII backup dirs)\n`);

  console.log(`1. HARDCODED COUNT / GROUP-BADGE LABELS (${counts.length} hits)`);
  for (const h of counts) {
    console.log(`   ${h.file}:${h.line}  ${h.text}`);
  }

  console.log(`\n2. NON-DATA CAR ID BRANCHES / SWITCH / MAP TABLES (${carTables.length} hits)`);
  const carByFile = countByFile(carTables);
  for (const [f, n] of Object.entries(carByFile)) {
    console.log(`   [summary] ${f}: ${n} line(s)`);
  }
  for (const h of carTables.slice(0, 80)) {
    console.log(`   ${h.file}:${h.line}  ${h.text}`);
  }
  if (carTables.length > 80) {
    console.log(`   ... (${carTables.length - 80} more line(s); pass --json for complete list)`);
  }

  console.log(`\n3. NON-DATA TRACK ID BRANCHES / SWITCH / MAP TABLES (${trackTables.length} hits)`);
  const trkByFile = countByFile(trackTables);
  for (const [f, n] of Object.entries(trkByFile)) {
    console.log(`   [summary] ${f}: ${n} line(s)`);
  }
  for (const h of trackTables) {
    console.log(`   ${h.file}:${h.line}  ${h.text}`);
  }

  console.log('\n4. CANONICAL DATA FILES (managed directly by content-factory)');
  for (const c of canonicalSummary) {
    console.log(`   ${c.file}  (carRefLines=${c.carRefLines}, trackRefLines=${c.trackRefLines})`);
  }

  console.log('\n5. LEADERBOARD SERVER REGISTRY HOOKS');
  for (const h of serverHits) {
    console.log(`   ${h.file}:${h.line}  ${h.text}`);
  }
  console.log('\nNote: After editing any of the 18 shared core files in apex-circuit/apex-circuit/, run `node scripts/sync-core.mjs`.');
}

function cmdNewCar(blueprintArg, apply) {
  if (!blueprintArg) {
    console.error('Usage: node scripts/content-factory.mjs --new-car <blueprint.json> [--dry-run | --apply]');
    process.exit(1);
  }
  const bpPath = path.resolve(REPO_ROOT, blueprintArg);
  if (!fs.existsSync(bpPath)) {
    console.error(`[ERROR] Blueprint file not found: ${bpPath}`);
    process.exit(1);
  }

  if (!runExternalValidator(bpPath, 'car')) {
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(bpPath, 'utf8'));
  const carsApi = loadCars();
  const soundVocab = loadAudioVocab();
  const fasciaVocab = loadFasciaVocab();

  const car = normalizeCarBlueprint(raw);
  if (!REGISTRY_ID_RE.test(car.id)) {
    console.error(`[ERROR] Invalid car id "${car.id}" (must match ${REGISTRY_ID_RE})`);
    process.exit(1);
  }
  if (!VALID_CAR_GROUPS.has(car.group)) {
    console.error(`[ERROR] Invalid group "${car.group}"`);
    process.exit(1);
  }
  if (!VALID_DRIVETRAINS.has(car.drivetrain)) {
    console.error(`[ERROR] Invalid drivetrain "${car.drivetrain}"`);
    process.exit(1);
  }
  if (!VALID_INDUCTIONS.has(car.induction)) {
    console.error(`[ERROR] Invalid induction "${car.induction}"`);
    process.exit(1);
  }
  if (carsApi.list.some((c) => c.id === car.id)) {
    console.error(`[ERROR] Car id "${car.id}" already exists in apex-circuit/apex-circuit/js/cars.js`);
    process.exit(1);
  }

  car.soundType = pickSoundType(raw, soundVocab);
  const soundPreset = DEFAULT_SOUND_PROFILES[car.soundType] || DEFAULT_SOUND_PROFILES.i4_na;
  car.popcornStyle = (car.popcornStyle && soundVocab.popcornStyles.has(car.popcornStyle))
    ? car.popcornStyle
    : soundPreset.popcornStyle;
  car.enginePitchBase = Number(car.enginePitchBase ?? soundPreset.enginePitchBase);

  const stats = buildCarDerivedStats(car, carsApi);
  const fascia = inferFasciaFallback(raw, car.group, car.concept, fasciaVocab);
  const soundEntry = buildSoundConfigEntry(car, raw, soundVocab);

  const carsJsSnippet = renderCarJsSnippet(car);
  const carsCfgSnippet = renderCarConfigSnippet(car);
  const soundCfgSnippet = renderSoundConfigSnippet(soundEntry);
  const registryEntry = { cars: { [car.id]: car.group }, tracks: {} };

  console.log(`=== NEW CAR COMPILE SUMMARY (${apply ? 'APPLY' : 'DRY-RUN'}) ===`);
  console.log(`ID:          ${car.id}  (${car.name})`);
  console.log(`Class:       ${car.group} (${GROUP_META[car.group].label}) / ${car.concept} / ${car.drivetrain} / ${car.induction}`);
  console.log(`Powertrain:  ${stats.hp} HP | ${stats.torqueNm} Nm (${stats.torqueKgM} kg·m) | ${stats.weightKg} kg | P/W ${stats.pwRatio} kg/HP`);
  console.log(`Redline:     ${car.redline} RPM (idle ${car.idleRpm}) | ${car.gearCount} speeds ${JSON.stringify(car.gearRatios.slice(1))}`);
  console.log(`Sim Perf:    0-100 ${stats.zeroToHundred}s | 0-200 ${stats.zeroToTwoHundred ?? '-'}s | Top ${stats.topSpeedKmh} km/h`);
  console.log(`Scores:      Accel ${stats.accelScore} | Grip ${stats.gripScore} | Drift ${stats.driftScore} | AeroDrag ${stats.aeroDrag}`);
  console.log(`Sound:       soundType=${car.soundType} idleDonor=${soundEntry.idleDonor} popcorn=${soundEntry.rev.popcornStyle}`);
  console.log(`Fascia:      donorTheme=${fascia.donor}${fascia.explicit ? ' (explicit)' : ' (fallback)'} | runtimeFallback=${fascia.runtimeFallback}`);

  console.log('\n--- [1/4] apex-circuit/apex-circuit/js/cars.js (insert into CAR_DEFS) ---');
  console.log(carsJsSnippet);
  console.log('\n--- [2/4] apex-circuit/apex-circuit/js/cars-config.js (insert into FILE_CAR_SPECS) ---');
  console.log(carsCfgSnippet);
  console.log('\n--- [3/4] apex-circuit/apex-circuit/js/engine-sound-config.js (insert into DualSoundConfig) ---');
  console.log(soundCfgSnippet);
  console.log('\n--- [4/4] leaderboard-server/content-registry.json entry ---');
  console.log(JSON.stringify(registryEntry, null, 2));

  if (!apply) {
    console.log('\n[DRY-RUN] No files were modified. Re-run with --apply to insert idempotently.');
    return;
  }

  // Safe idempotent insertion
  const carIdRe = new RegExp(`id\\s*:\\s*['"]${car.id}['"]`);
  const cfgKeyRe = new RegExp(`["']${car.id}["']\\s*:`);
  insertBeforeArrayClose(CARS_JS_PATH, /\n\s*\];\s*\n\s*\/\/\s*Backward-compatible reference list/, carsJsSnippet, carIdRe);
  insertBeforeObjectClose(CARS_CONFIG_JS_PATH, /\n\};\s*\n\s*function deepClone/, carsCfgSnippet, cfgKeyRe);
  insertBeforeObjectClose(SOUND_CONFIG_JS_PATH, /\n\};\s*\n\}\)\(\);/, soundCfgSnippet, cfgKeyRe);
  mergeIntoRegistryFile(registryEntry);

  console.log(`\n[APPLIED] Inserted "${car.id}" into cars.js, cars-config.js, engine-sound-config.js, and content-registry.json.`);
  console.log('Next steps: run `node scripts/content-factory.mjs --audit-touchpoints`, update UI counts, `node scripts/sync-core.mjs`, and `python3 scripts/qa-content-visual.py --car ' + car.id + '`.');
}

function cmdNewTrack(blueprintArg, apply) {
  if (!blueprintArg) {
    console.error('Usage: node scripts/content-factory.mjs --new-track <blueprint.json> [--dry-run | --apply]');
    process.exit(1);
  }
  const bpPath = path.resolve(REPO_ROOT, blueprintArg);
  if (!fs.existsSync(bpPath)) {
    console.error(`[ERROR] Blueprint file not found: ${bpPath}`);
    process.exit(1);
  }

  if (!runExternalValidator(bpPath, 'track')) {
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(bpPath, 'utf8'));
  const tracksApi = loadTracks();
  const id = String(raw.id || '').trim();
  if (!REGISTRY_ID_RE.test(id)) {
    console.error(`[ERROR] Invalid track id "${id}" (must match ${REGISTRY_ID_RE})`);
    process.exit(1);
  }
  if (tracksApi.list.some((t) => t.id === id)) {
    console.error(`[ERROR] Track id "${id}" already exists in apex-circuit/apex-circuit/js/tracks.js`);
    process.exit(1);
  }

  const pts = raw.controlPoints || (raw.geometry && raw.geometry.controlPoints) || [];
  const isPointToPoint = raw.isClosed === false
    ? true
    : !!(raw.isPointToPoint ?? (raw.geometry && raw.geometry.isPointToPoint));
  const minPts = isPointToPoint ? 2 : 4;
  if (!Array.isArray(pts) || pts.length < minPts) {
    console.error(`[ERROR] Track "${id}" requires at least ${minPts} controlPoints (got ${Array.isArray(pts) ? pts.length : 0}).`);
    process.exit(1);
  }

  const normalizedPts = pts.map((p) => (Array.isArray(p) ? [round2(Number(p[0])), round2(Number(p[1])), round2(Number(p[2]))] : [round2(Number(p.x)), round2(Number(p.y || 0)), round2(Number(p.z))]));
  const stats = analyzeTrackSpline(normalizedPts, {
    isPointToPoint,
    samples: raw.samples,
    maxCruise: raw.maxCruise,
  });
  if (stats.zeroSegCount > 0) {
    console.error(`[ERROR] Track "${id}" has ${stats.zeroSegCount} degenerate (<1m) control point segment(s).`);
    process.exit(1);
  }

  const bal = recommendTrackBalance(stats, {
    category: raw.category,
    isSkidpad: raw.isSkidpad,
    isOpenArena: raw.isOpenArena,
    isPointToPoint,
    raceLaps: raw.defaultLaps ?? raw.raceLaps,
    laps: raw.laps,
  });
  const effectiveMinSec = bal.minSec === null
    ? null
    : (Number.isFinite(Number(raw.minSec)) && Number(raw.minSec) >= 5 ? Math.round(Number(raw.minSec)) : bal.minSec);

  const width = round2(Number(raw.width ?? (raw.geometry && raw.geometry.width) ?? 13.5));
  const runoffWidth = round2(Number(raw.runoffWidth ?? (raw.geometry && raw.geometry.runoffWidth) ?? 4.2));
  const wallOffset = round2(Number(raw.wallOffset ?? (raw.geometry && raw.geometry.wallOffset) ?? (width * 0.5 + runoffWidth + 0.8)));
  const surfaceZones = Array.isArray(raw.surfaceZones)
    ? raw.surfaceZones
    : (raw.surface && Array.isArray(raw.surface.zones) ? raw.surface.zones : []);

  const def = {
    id,
    name: raw.name || id,
    badge: raw.badge || String(raw.category || 'CIRCUIT').toUpperCase(),
    subtitle: raw.subtitle || `${stats.totalLengthM}m · 고저차 ${stats.elevationSpanM}m (기본 ${bal.laps}L)`,
    theme: raw.theme || 'daylight',
    isSkidpad: !!raw.isSkidpad,
    isPointToPoint,
    raceLaps: bal.laps,
    width,
    runoffWidth,
    wallOffset,
    samples: raw.samples || stats.samples,
    ...(raw.maxCruise ? { maxCruise: raw.maxCruise } : {}),
    surfaceZones,
    widthZones: raw.widthZones || [],
    bumps: raw.bumps || [],
    bridgeRange: raw.bridgeRange || null,
    brakingZones: raw.brakingZones || [],
    controlPoints: normalizedPts,
  };

  const trackSnippet = renderTrackJsSnippet(def);
  const registryEntry = effectiveMinSec !== null
    ? { cars: {}, tracks: { [def.id]: { laps: bal.laps, minSec: effectiveMinSec } } }
    : null;

  console.log(`=== NEW TRACK COMPILE SUMMARY (${apply ? 'APPLY' : 'DRY-RUN'}) ===`);
  console.log(`ID:          ${def.id}  (${def.name})`);
  console.log(`Type:        ${isPointToPoint ? 'point-to-point' : 'closed loop'} | category=${raw.category || 'circuit'} | theme=${def.theme} | weatherPreset=${raw.weatherPreset || 'track'} (Time Attack locked to 'track')`);
  console.log(`Geometry:    length=${stats.totalLengthM}m | samples=${def.samples} | elev=${stats.elevationSpanM}m (${stats.minY}m..${stats.maxY}m, net ${stats.netElevationDeltaM}m)`);
  console.log(`Closure:     ${isPointToPoint ? 'N/A (open P2P)' : `gap=${stats.closureGapM}m`}${!isPointToPoint && stats.closureGapM > 520 ? ' [WARN: wide start/end control-point span]' : ''}`);
  console.log(`Pacing:      idealLap=${stats.idealLapSec}s (${stats.avgIdealKmh} km/h avg) | laps=${bal.laps} (${bal.totalDistanceM}m total) | recommendedMinSec=${bal.minSec ?? 'N/A'} | finalMinSec=${effectiveMinSec ?? 'N/A (practice)'}`);
  if (Array.isArray(raw.landmarks) && raw.landmarks.length) {
    console.log(`Landmarks:   ${raw.landmarks.length} defined in blueprint (add custom 3D scenery in renderer.js if desired)`);
  }

  console.log('\n--- [1/2] apex-circuit/apex-circuit/js/tracks.js (insert into TRACK_DEFS) ---');
  console.log(trackSnippet);
  console.log('\n--- [2/2] leaderboard-server/content-registry.json entry ---');
  console.log(registryEntry ? JSON.stringify(registryEntry, null, 2) : '(practice track — excluded from leaderboard registry)');

  if (!apply) {
    console.log('\n[DRY-RUN] No files were modified. Re-run with --apply to insert idempotently.');
    return;
  }

  const trkIdRe = new RegExp(`id\\s*:\\s*['"]${def.id}['"]`);
  insertBeforeArrayClose(TRACKS_JS_PATH, /\n\s*\];\s*\n\s*function buildTrack/, trackSnippet, trkIdRe);
  if (registryEntry) mergeIntoRegistryFile(registryEntry);

  console.log(`\n[APPLIED] Inserted "${def.id}" into tracks.js${registryEntry ? ' and content-registry.json' : ''}.`);
  console.log('Next steps: run `node scripts/sync-core.mjs`, and `python3 scripts/qa-content-visual.py --track ' + def.id + '`.');
}

function cmdSyncRegistry(apply) {
  const carsApi = loadCars();
  const tracksApi = loadTracks();
  const { baseTracks, baseCarGroupMap, registry } = loadServerRegistryState();
  const existing = readRegistryEntries(registry);

  const carAdditions = {};
  const carGroupMismatches = [];
  for (const c of carsApi.list) {
    if (!REGISTRY_ID_RE.test(c.id)) {
      console.warn(`[WARN] Skipping car "${c.id}": does not match REGISTRY_ID_RE`);
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(baseCarGroupMap, c.id)) {
      if (baseCarGroupMap[c.id] !== c.group) {
        carGroupMismatches.push({ id: c.id, liveGroup: c.group, serverGroup: baseCarGroupMap[c.id] });
      }
      continue;
    }
    carAdditions[c.id] = c.group;
  }

  const trackAdditions = {};
  const trackLapMismatches = [];
  for (const t of tracksApi.getCircuitTracks()) {
    if (!REGISTRY_ID_RE.test(t.id)) {
      console.warn(`[WARN] Skipping track "${t.id}": does not match REGISTRY_ID_RE`);
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(baseTracks, t.id)) {
      if (baseTracks[t.id].laps !== t.raceLaps) {
        trackLapMismatches.push({ id: t.id, liveLaps: t.raceLaps, serverLaps: baseTracks[t.id].laps });
      }
      continue;
    }
    // Preserve custom minSec from existing registry if present, else compute balanced floor
    const prev = existing.tracks[t.id];
    const pts = t.points.map((p) => [p.x, p.y, p.z]);
    const approxStats = {
      totalLengthM: Math.round(t.totalLength),
      idealLapSec: round2(t.totalLength / Math.max(20, 62)),
    };
    const rec = recommendTrackBalance(approxStats, { isPointToPoint: t.isPointToPoint, raceLaps: t.raceLaps });
    trackAdditions[t.id] = {
      laps: t.raceLaps,
      minSec: prev && Number.isFinite(Number(prev.minSec)) ? Number(prev.minSec) : rec.minSec,
    };
  }

  const payload = { cars: carAdditions, tracks: trackAdditions };
  console.log(`=== REGISTRY SYNC DIFF (${apply ? 'APPLY' : 'DRY-RUN'}) ===`);
  console.log(`Base server cars:   ${Object.keys(baseCarGroupMap).length}  | Live cars:   ${carsApi.list.length}  | Additions: ${Object.keys(carAdditions).length}`);
  console.log(`Base server tracks: ${Object.keys(baseTracks).length}  | Live circuits: ${tracksApi.getCircuitTracks().length}  | Additions: ${Object.keys(trackAdditions).length}`);
  if (carGroupMismatches.length) {
    console.log(`[WARN] Car group mismatches vs BASE_CAR_GROUP_MAP: ${JSON.stringify(carGroupMismatches)}`);
  }
  if (trackLapMismatches.length) {
    console.log(`[WARN] Track lap mismatches vs BASE_TRACKS: ${JSON.stringify(trackLapMismatches)}`);
  }
  console.log('\nProposed leaderboard-server/content-registry.json:');
  console.log(JSON.stringify(payload, null, 2));

  if (!apply) {
    console.log('\n[DRY-RUN] No files were modified. Re-run with --apply to write leaderboard-server/content-registry.json.');
    return;
  }
  fs.writeFileSync(REGISTRY_JSON_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`\n[APPLIED] Wrote ${path.relative(REPO_ROOT, REGISTRY_JSON_PATH)}.`);
}

// ---------------- Entry point ----------------

function main() {
  const { positional, flags } = parseFlags(process.argv.slice(2));
  const apply = flags.has('--apply');
  const asJson = flags.has('--json');

  if (flags.has('--list')) {
    cmdList(asJson);
  } else if (flags.has('--audit-touchpoints')) {
    cmdAuditTouchpoints(asJson);
  } else if (flags.has('--new-car')) {
    cmdNewCar(positional[0], apply);
  } else if (flags.has('--new-track')) {
    cmdNewTrack(positional[0], apply);
  } else if (flags.has('--sync-registry')) {
    cmdSyncRegistry(apply);
  } else {
    console.log(`APEX CIRCUIT Content Factory
Usage:
  node scripts/content-factory.mjs --list [--json]
  node scripts/content-factory.mjs --audit-touchpoints [--json]
  node scripts/content-factory.mjs --new-car <blueprint.json> [--dry-run | --apply]
  node scripts/content-factory.mjs --new-track <blueprint.json> [--dry-run | --apply]
  node scripts/content-factory.mjs --sync-registry [--dry-run | --apply]`);
    process.exit(flags.has('--help') || flags.has('-h') ? 0 : 1);
  }
}

main();
