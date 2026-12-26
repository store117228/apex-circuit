---
name: apex-content-factory
description: Declarative Content Factory workflow for adding, validating, syncing, and visually QA-checking cars and tracks in APEX CIRCUIT (Phase 4/5). Use when creating car or track blueprints, running validate-blueprint.mjs, content-factory.mjs, sync-core.mjs, or qa-content-visual.py, auditing hardcoded UI counts/touchpoints, or syncing leaderboard-server/content-registry.json.
---

# APEX CIRCUIT Content Factory

End-to-end runbook for adding new cars and tracks declaratively via blueprints in `/home/antigravity/apex-circuit-repo`.

For schemas, car group balance envelopes, track conventions, audit touchpoint maps, and the Phase 5 starter checklist, read [references/blueprint-guide.md](./references/blueprint-guide.md).

## Standing Constraints (MUST NEVER Violate)

1. **Canonical core files only**: Edit the 18 shared core files ONLY under `apex-circuit/apex-circuit/` (`js/ai.js`, `js/audio.js`, `js/car-fascia-assets.js`, `js/cars-config.js`, `js/cars.js`, `js/engine-sound-config.js`, `js/hud.js`, `js/leaderboard-client.js`, `js/main.js`, `js/multiplayer.js`, `js/physics-config.js`, `js/physics.js`, `js/records.js`, `js/renderer.js`, `js/save-sync.js`, `js/tracks.js`, `styles.css`, `engine-studio.html`). Always sync to the mobile asset copy with `node scripts/sync-core.mjs` and verify with `node scripts/sync-core.mjs --check` (must report `18/18` SHA-256 match).
2. **No Android APK native edits**: NEVER modify `.kt`, `.java`, `.gradle`, `AndroidManifest.xml`, or `res/`.
3. **No AI driving logic edits**: NEVER modify `AIDriver` driving logic in `apex-circuit/apex-circuit/js/ai.js`.
4. **Pure realistic physics only**: No arcade nitro, boost pads, drift boost, speed boost, slipstream boost, or tire-temp minigame. Schemas reject banned arcade keys.
5. **Time Attack weather lock**: Time Attack always runs on dry `'track'` weather at runtime (`VALID_WEATHER_PRESETS = ['track', 'clear', 'sunset', 'night', 'rain']`).
6. **Excluded features**: Do NOT add drift score attack, XP/medals/daily challenges, photo mode, or real-time `ShadowMap`.
7. **ASCII IDs**: All car and track IDs must match `REGISTRY_ID_RE` in `leaderboard-server/server.js`: `^[a-zA-Z0-9_-]{2,48}$`.
8. **Preserve unrelated legacy data**: Live `cars.js` currently has 14 cars (`STD=5`, `PERF=5`, `EXT=4`, with `boss_v8` pre-existing at `group: 'performance'` / `baseHP: 580`). Do not silently mutate existing cars/tracks unless explicitly tasked.

## CLI Tool Reference

All commands run from `/home/antigravity/apex-circuit-repo`:

| Tool | Exact Command & Flags | Purpose |
| :--- | :--- | :--- |
| Validator | `node scripts/validate-blueprint.mjs --car <file.json> [--car <file2.json> ...] [--json]` | Schema + domain balance validation for car blueprints |
| Validator | `node scripts/validate-blueprint.mjs --track <file.json> [--track <file2.json> ...] [--json]` | Schema + spline geometry + anti-cheat `minSec` validation for track blueprints |
| Validator | `node scripts/validate-blueprint.mjs --self-test [--json]` | Verifies sample blueprints pass and synthetic broken blueprints fail |
| Compiler | `node scripts/content-factory.mjs --list [--json]` | Lists live cars, competitive/practice tracks, `BASE_TRACKS` `minSec`, and registry additions |
| Compiler | `node scripts/content-factory.mjs --audit-touchpoints [--json]` | Scans `apex-circuit/apex-circuit/` and `leaderboard-server/server.js` for hardcoded counts and ID branches |
| Compiler | `node scripts/content-factory.mjs --new-car <blueprint.json> [--dry-run \| --apply]` | Validates car blueprint, simulates physics stats, emits or inserts `cars.js`, `cars-config.js`, `engine-sound-config.js`, and registry snippets (default: `--dry-run`) |
| Compiler | `node scripts/content-factory.mjs --new-track <blueprint.json> [--dry-run \| --apply]` | Validates track spline, computes length/elevation/`laps`/`minSec`, emits or inserts `tracks.js` and registry snippets (default: `--dry-run`) |
| Compiler | `node scripts/content-factory.mjs --sync-registry [--dry-run \| --apply]` | Diffs live JS cars/circuits vs `BASE_CAR_GROUP_MAP`/`BASE_TRACKS` to build `leaderboard-server/content-registry.json` (default: `--dry-run`) |
| Core Sync | `node scripts/sync-core.mjs [--check]` | Copies 18 canonical core files to mobile `assets/www` or checks SHA-256 parity |
| Visual QA | `python3 scripts/qa-content-visual.py --car <carId> [--track <trackId>] [--track-car <carId>] [--smoke] [--report <path>] [--out-dir <path>] [--root <path>] [--keep-frames]` | SwiftShader WebGL 1280x720 visual & telemetry QA; writes 2x2 contact sheets and JSON report |

> **Note**: `--smoke` runs `--car a45 --track apex_gp` (`a45`, not `a45amg`). Unknown IDs fail loudly.

## End-to-End Content Pipeline

1. **Author blueprint JSON**
   - Cars: copy `content/examples/sample-car.blueprint.json` to `content/cars/<id>.blueprint.json`.
   - Tracks: copy `content/examples/sample-track.blueprint.json` to `content/tracks/<id>.blueprint.json`.
   - Schemas: `content/schema/car-blueprint.schema.json` and `content/schema/track-blueprint.schema.json` (Draft 2020-12).
2. **Validate blueprint**
   ```bash
   node scripts/validate-blueprint.mjs --car content/cars/<id>.blueprint.json
   # or
   node scripts/validate-blueprint.mjs --track content/tracks/<id>.blueprint.json
   ```
   Fix any schema, envelope, spline spacing (`>= 8m`), self-intersection, `weatherPreset`, or unsafe `minSec` errors before proceeding.
3. **Compile dry-run**
   ```bash
   node scripts/content-factory.mjs --new-car content/cars/<id>.blueprint.json --dry-run
   # or
   node scripts/content-factory.mjs --new-track content/tracks/<id>.blueprint.json --dry-run
   ```
   Review computed stats (`pwRatio`, `0-100s`, `topSpeedKmh`, `accelScore`/`gripScore`/`driftScore`, `soundType`, `idleDonor`, `donorTheme` for cars; `length`, `elevation`, `idealLapSec`, `laps`, `recommendedMinSec` for tracks) and generated JS snippets.
4. **Apply insertion**
   Re-run with `--apply` (performs duplicate-ID-checked insertion + `node --check` verification on modified JS files).
5. **Update hardcoded UI counts & touchpoints**
   Run `node scripts/content-factory.mjs --audit-touchpoints` and update every affected location listed in the audit (see [references/blueprint-guide.md](./references/blueprint-guide.md#3-audit-touchpoints-phase-5)):
   - `apex-circuit/apex-circuit/index.html` (car count badges, `전체 (N)`, group counts `스탠다드`/`퍼포먼스`/`익스트림`)
   - `apex-circuit/apex-circuit/engine-studio.html` (car counts + SVG thumbnail entry)
   - `apex-circuit/apex-circuit/js/hud.js` (SVG thumbnail entry; `apex_gp` fallback if relevant)
   - `apex-circuit/apex-circuit/js/car-fascia-assets.js` (`ASSET_CARS` / `CAR_FASCIA_THEMES` if not using `gtr` fallback)
   - `apex-circuit/apex-circuit/js/renderer.js` (custom car/track visual hooks if desired)
   - Comments in `js/cars-config.js` and `js/engine-sound-config.js`
   - Mobile `index.html` (outside 18-file core sync) if it displays hardcoded totals.
6. **Sync and verify 18 shared core files**
   ```bash
   node scripts/sync-core.mjs
   node scripts/sync-core.mjs --check
   ```
   Must exit `0` with all `18/18` canonical core files matching SHA-256.
7. **Run visual & telemetry QA**
   ```bash
   python3 scripts/qa-content-visual.py --car <carId> --track <trackId>
   # or baseline sanity:
   python3 scripts/qa-content-visual.py --smoke
   ```
   Exit code is `0` only when all sanity checks pass with zero page/console errors. Expect ~3–8 min on SwiftShader WebGL.
8. **Inspect 4-view contact sheets & report**
   Open:
   - `.qa-artifacts/content-qa/car-<carId>-sheet.png` (Front 3/4, Side, Rear 3/4, Elevated 3/4)
   - `.qa-artifacts/content-qa/track-<trackId>-sheet.png` (Start grid, throttle straight, steering turn, overhead `free_cam`)
   - `.qa-artifacts/content-qa/report.json` (`all_finite`, `total_est_distance_m > 0.5`, SVG thumbnail check, orbit/motion pixel deltas, errors)
9. **Sync leaderboard server registry**
   ```bash
   node scripts/content-factory.mjs --sync-registry --dry-run
   node scripts/content-factory.mjs --sync-registry --apply
   ```
   Updates `leaderboard-server/content-registry.json` with additions beyond `BASE_CAR_GROUP_MAP` (14) and `BASE_TRACKS` (10). Practice tracks (`category: "practice"`) are excluded automatically.
10. **Commit, push, and optional Cloud Run redeploy**
    - Confirm `git status -s` contains only intended blueprint, core, synced mobile asset, and registry changes (no APK native files, no `ai.js` edits).
    - Commit and push to `origin main`.
    - Optional: redeploy `leaderboard-server/` to Cloud Run when adding competitive tracks or cars so server-side validation accepts the new IDs from `content-registry.json`.
