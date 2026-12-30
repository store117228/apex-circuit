#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const SRC_ROOT = path.join(REPO_ROOT, 'apex-circuit', 'apex-circuit');
const DST_ROOT = path.join(REPO_ROOT, '모바일 에이팩스 서킷', 'app', 'src', 'main', 'assets', 'www');

const CORE_FILES = [
  'js/ai.js',
  'js/audio.js',
  'js/car-fascia-assets.js',
  'js/cars-config.js',
  'js/cars.js',
  'js/combustion-worklet.js',
  'js/engine-sound-config.js',
  'js/hud.js',
  'js/leaderboard-client.js',
  'js/main.js',
  'js/multiplayer.js',
  'js/physics-config.js',
  'js/physics.js',
  'js/records.js',
  'js/renderer.js',
  'js/save-sync.js',
  'js/tracks.js',
  'styles.css',
  'engine-studio.html',
];

const MOBILE_OVERLAY_FILES = new Set([
  'index.html',
  'manifest.json',
  'mobile-android.css',
  'web-touch-pad.css',
  'js/android-bridge.js',
  'js/web-touch-pad.js',
]);

for (const rel of CORE_FILES) {
  if (MOBILE_OVERLAY_FILES.has(rel)) {
    throw new Error(`Configuration error: mobile overlay file listed in CORE_FILES: ${rel}`);
  }
}

function sha256File(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

const args = new Set(process.argv.slice(2));
const checkOnly = args.has('--check');

let mismatchCount = 0;
let copiedCount = 0;
let okCount = 0;

for (const rel of CORE_FILES) {
  const srcPath = path.join(SRC_ROOT, rel);
  const dstPath = path.join(DST_ROOT, rel);
  const srcHash = sha256File(srcPath);

  if (srcHash === null) {
    console.error(`[MISSING-SRC] ${rel}`);
    mismatchCount += 1;
    continue;
  }

  let dstHash = sha256File(dstPath);

  if (srcHash === dstHash) {
    okCount += 1;
    if (!checkOnly) {
      console.log(`[OK]     ${rel}  ${srcHash.slice(0, 12)}`);
    }
    continue;
  }

  if (checkOnly) {
    const reason = dstHash === null ? 'MISSING-DST' : 'DIFF';
    console.error(
      `[${reason}] ${rel}  src=${srcHash.slice(0, 12)}  dst=${dstHash ? dstHash.slice(0, 12) : 'missing'}`
    );
    mismatchCount += 1;
    continue;
  }

  fs.mkdirSync(path.dirname(dstPath), { recursive: true });
  fs.copyFileSync(srcPath, dstPath);
  dstHash = sha256File(dstPath);

  if (dstHash !== srcHash) {
    console.error(`[VERIFY-FAIL] ${rel}  src=${srcHash.slice(0, 12)}  dst=${dstHash ? dstHash.slice(0, 12) : 'missing'}`);
    mismatchCount += 1;
    continue;
  }

  copiedCount += 1;
  console.log(`[SYNCED] ${rel}  ${dstHash.slice(0, 12)}`);
}

if (checkOnly) {
  if (mismatchCount > 0) {
    console.error(`\nsync-core --check FAILED: ${mismatchCount}/${CORE_FILES.length} file(s) out of sync.`);
    process.exit(1);
  }
  console.log(`sync-core --check PASSED: all ${okCount}/${CORE_FILES.length} canonical core files match SHA-256.`);
} else {
  if (mismatchCount > 0) {
    console.error(`\nsync-core FAILED: ${mismatchCount}/${CORE_FILES.length} file(s) failed verification.`);
    process.exit(1);
  }
  console.log(`\nsync-core DONE: ${copiedCount} synced, ${okCount} already identical (${CORE_FILES.length} total).`);
}
