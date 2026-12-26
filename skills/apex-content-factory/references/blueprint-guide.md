# APEX CIRCUIT Blueprint & Balance Guide

Reference companion for [`SKILL.md`](../SKILL.md). Aligned with:
- `content/schema/car-blueprint.schema.json` (Draft 2020-12)
- `content/schema/track-blueprint.schema.json` (Draft 2020-12)
- `scripts/validate-blueprint.mjs`
- `scripts/content-factory.mjs`
- `scripts/qa-content-visual.py`
- `leaderboard-server/server.js`

---

## 1. Car Blueprint Reference

Example blueprint: `content/examples/sample-car.blueprint.json` (`id: "gr_yaris_spec"`, GR Yaris-inspired AWD turbo, 280 HP / 1,280 kg, non-live).

### Group Balance Envelopes (`CAR_GROUP_ENVELOPES`)

Matches `CAR_GROUPS` in `apex-circuit/apex-circuit/js/cars.js`, `VALID_CAR_GROUPS` in `leaderboard-server/server.js`, and `allOf` `if/then` bounds in `car-blueprint.schema.json`:

| `group` | Display | `baseHP` Envelope | P/W Ratio (`kg/HP`) | Top Speed (`km/h`) | Redline (`RPM`) | Live Count |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `standard` | 스탠다드 (`STD`) | `80 <= HP < 300` (`hpMax: 299.999`) | `3.2 – 12.0` | `165 – 265` | `5000 – 9600` | `5` (`mx5`, `gt86`, `s2k`, `wrx`, `avante_n`) |
| `performance` | 퍼포먼스 (`PERF`) | `300 <= HP <= 500` | `2.0 – 6.5` | `220 – 325` | `5500 – 10000` | `5` (`rx7`, `exige`, `boss_v8`*, `m4`, `a45`) |
| `extreme` | 익스트림 (`EXT`) | `500 < HP <= 1500` (`hpMin: 500.001`) | `1.0 – 4.5` | `265 – 440` | `5500 – 11500` | `4` (`gt3`, `gtr`, `huracan`, `hellcat`) |

*\*Pre-existing live quirk: `boss_v8` is currently `group: 'performance'` with `baseHP: 580` in `js/cars.js`. Do not alter it during unrelated content additions; new blueprints must obey the strict envelope above.*

### Core Enums & Field Conventions

- **Strict schema**: `additionalProperties: false`, `schemaVersion: 1`, `id` matching `REGISTRY_ID_RE = /^[a-zA-Z0-9_-]{2,48}$/`.
- **Banned arcade keys** (rejected by validator): `nitro`, `nitrous`, `boostPad`, `boostPads`, `driftBoost`, `arcadeBoost`, `tireTempMinigame`, `speedBoost`, `slipstreamBoost`.
- **`concept`** (`CAR_CONCEPTS`): `straight` | `corner` | `drift` | `balance`.
- **`drivetrain`**: `FF` | `FR` | `MR` | `RR` | `AWD`.
- **`induction`**: `na` | `turbo` | `supercharger`.
- **`suspensionType`** (9 keys in `SUSPENSION_ARCHITECTURES`): `macpherson_solid_axle`, `macpherson_multilink`, `macpherson_wishbone`, `rally_macpherson_dw`, `double_wishbone`, `double_wishbone_multilink`, `gt_wishbone_multilink`, `track_double_wishbone`, `supercar_wishbone`.
- **`gearCount` & `gearRatios`**: `gearCount` in `5..8`; `gearRatios` length `6..9`, starting with `0` (neutral) followed by strictly descending forward ratios (`0.35 < r < 6.8`).
- **`baseFinalDrive`**: normalized slider `4..98` mapped by `computeFinalDriveRatio()` (`0 -> 5.00`, `100 -> 2.50`).
- **`defaultTuning`** (optional): `ecu` (`stock|topspeed|spurt`), `tire` (`stock|track|drift|offroad`), `suspension` (`stock|hard|soft`), `cg` (`stock|high|low`).
- **`style` required keys**: `bodyLen` (`3.4–5.3`), `bodyWidth` (`1.6–2.2`), `bodyHeight` (`1.0–1.65`), `wingStyle` (`none|lip|m_lip|ducktail|gt|rally|roof_wing|swan|wicker`), `exhaustLayout` (`center|dual|quad|twin`), `wheelStyle` (`mesh_10|multi_10|muscle_5|petal_5|te37_6|twin_5|y_split`), `cabinSeats` (`"2"|"4"`).
- **`fascia`** (optional): `templateId` (matching `REGISTRY_ID_RE`), `headlightStyle`, `grilleStyle`, `taillightStyle`, `bumperStyle`, `badgeText`. Unknown IDs fall back to `gtr` in `js/car-fascia-assets.js` unless registered.
- **`audio` required keys**:
  - `soundType`: `boxer4_na`, `boxer4_t`, `flat6_na`, `i4_amg`, `i4_n`, `i4_na`, `i4_vtec`, `i6_tt`, `rotary_t`, `v10_na`, `v6_sc`, `v6_tt`, `v8_na`, `v8_sc`.
  - `popcornStyle`: `exotic_bark`, `n_machinegun`, `na_light`, `rally_antilag`, `rotary_gunshot`, `sc_burble`, `turbo_crackle`, `v8_thunder`.
  - `popcornIntensity`: `0..1.6`; `enginePitchBase`: `30..120`.
  - Optional: `idleDonor` (`mx5|gt86|s2k`), `idleSoundType` (`i4_na|boxer4_na|i4_vtec|i4_amg`), `idle`, `rev`, `crossfade`.

---

## 2. Track Blueprint Reference

Example blueprint: `content/examples/sample-track.blueprint.json` (`id: "wangan_bay_loop"`, closed 6,521 m Wangan night loop, `defaultLaps: 1`, `minSec: 70`, non-live).

### Categories, Themes, and Weather

- **`category`**:
  - Competitive (registered in `leaderboard-server/content-registry.json`, `minSec` required): `circuit`, `touge`, `street`.
  - Non-competitive (excluded from leaderboard & `content-registry.json`): `practice` (mirrors live `drift_pad`, `proving_ground`).
- **`theme`** (environment visuals in `js/tracks.js`): `daylight` | `sunset` | `night` | `city_day` | `coastal` | `alpine_rally`.
- **`weatherPreset`** (`VALID_WEATHER_PRESETS` in `js/main.js` / `js/hud.js`): `track` | `clear` | `sunset` | `night` | `rain`.
  - Unsupported values (e.g. `blizzard`) are rejected by `validate-blueprint.mjs`.
  - **Time Attack always locks weather to dry `'track'` at runtime**, regardless of blueprint default.

### Spline Geometry & Anti-Cheat `minSec`

- **`controlPoints`**: `8..80` tuples of `[x, y, z]` meters (`x, z` in `-10000..10000`, `y` in `-500..1000`).
- **Topology**: `isClosed: true` for loop circuits; `isClosed: false` maps to `isPointToPoint: true` in `js/tracks.js`. Optional `isSkidpad`, `isOpenArena`.
- **Dimensions**: `width` (`7.5–30.0m`), `runoffWidth` (`0.5–12.0m`), `wallOffset` (`5.0–200.0m`, must exceed `width / 2` for spline tracks), `samples` (`120–2400`), optional `maxCruise` (`40–130 m/s`, default `74 m/s`).
- **Validator checks**: finite points, minimum segment spacing (`>= 8m`), self-intersection detection, minimum curvature/width sanity, safe `minSec`.
- **Laps & `minSec`**: `defaultLaps` in `1..20`; `minSec` in `5..3600`. `content-factory.mjs --new-track` estimates `recommendedMinSec` from `totalRaceDistM / 95` rounded to `5s`.
- **Optional track details**: `elevation` (`flat|rolling|touge|coastal|highway`, `minY`, `maxY`, `maxGradePct`), `surface` (`asphalt|concrete|sand|gravel` + `zones`), `widthZones`, `bumps`, `bridgeRange`, `brakingZones`, `landmarks` (`gantry|bridge|tunnel|tower|overpass|grandstand|tollgate|bay_arch`).

### Live Competitive Baseline (`BASE_TRACKS`, 10 Circuits)

| Track ID | `laps` | `minSec` |
| :--- | :--- | :--- |
| `apex_gp` | 2 | 45 |
| `sunset_touge` | 2 | 45 |
| `winding_pass` | 3 | 65 |
| `highspeed_ring` | 2 | 36 |
| `seoul_ring` | 1 | 35 |
| `seoul_downtown` | 3 | 65 |
| `pibanryeong_uphill` | 1 | 25 |
| `pibanryeong_downhill` | 1 | 25 |
| `coastal_bay` | 2 | 45 |
| `alpine_rally` | 2 | 45 |

*(Live practice tracks excluded from `BASE_TRACKS`: `drift_pad`, `proving_ground`.)*

---

## 3. Audit Touchpoints (Phase 5)

Baseline findings from `node scripts/content-factory.mjs --audit-touchpoints`:

- **Hardcoded UI counts (26 hits)**:
  - `apex-circuit/apex-circuit/index.html`: L7, L10, L83, L109 (`14종`), L444 (`14대`), L446 / L1137 / L1542 (`전체 (14)`), L1131 (`14종`), L1543–L1545 (`스탠다드 (5)` / `퍼포먼스 (5)` / `익스트림 (4)`).
  - `apex-circuit/apex-circuit/engine-studio.html`: L1286, L1297, L1301, L2866–L2869, L3787, L3793 (`14종` / `14대`).
  - Comments: `js/cars-config.js:1`, `js/engine-sound-config.js:1`.
  - Also check mobile `index.html` (outside 18-file core sync) if displaying car/track totals.
- **Car ID branches/maps (240 hits)**:
  - `js/renderer.js` (149), `js/car-fascia-assets.js` (34: `ASSET_CARS`, `CAR_FASCIA_THEMES`, `gtr`/`a45` checks; unknown IDs fall back to `gtr`), `engine-studio.html` (25: SVG thumbnail), `js/hud.js` (22: SVG thumbnail), `js/physics.js` (9: `rx7`/`hellcat` tuning), `js/audio.js` (1: `rx7` step).
- **Track ID branches/maps (21 hits)**:
  - `js/renderer.js` (20: L10039–L10042, L10397–L10401, L10493, L10713, L10788, L10970, L11001–L11234), `js/hud.js:3034` (`apex_gp` fallback).
- **Server registry hooks**:
  - `leaderboard-server/server.js`: `BASE_TRACKS` (L245), `BASE_CAR_GROUP_MAP` (L258), `content-registry.json` merge (L279–L326).

Always re-run `--audit-touchpoints` after each `--apply` so line numbers stay current.

---

## 4. Visual & Telemetry QA (`scripts/qa-content-visual.py`)

- **Car mode (`--car <carId>`)**: opens garage showroom (`1280x720`, SwiftShader WebGL), verifies car exists and active SVG thumbnail renders (`shapes >= 2`, non-zero bounding box), captures 4 orbit views (Front 3/4, Side, Rear 3/4, Elevated 3/4), verifies non-blank RGB variance (Pillow if available, else PNG size) and distinct orbit pixel deltas, outputs `.qa-artifacts/content-qa/car-<carId>-sheet.png` (or 4 individual PNGs if Pillow is unavailable).
- **Track mode (`--track <trackId>`)**: loads `free_drive` (`1280x720`) in dry `'track'` weather with `--track-car` (default `a45`), waits for `#countdown-banner` to clear, holds throttle (`KeyW`, `>= 1.5s` sim) then steering (`KeyW`+`KeyD`), cycles `KeyC` x2 to `free_cam` overhead, checks `total_est_distance_m > 0.5`, `all_finite === true` (zero `NaN`/`Infinity`), and motion pixel deltas, outputs `.qa-artifacts/content-qa/track-<trackId>-sheet.png`.
- **Report**: `.qa-artifacts/content-qa/report.json` (override with `--report`). Pass `--keep-frames` to retain raw per-view PNGs.
- **Known cosmetic note**: DejaVuSans renders Hangul glyphs in the contact sheet subtitle banner as `□□`; this does not affect the game canvas or pass/fail status.

---

## 5. Phase 5 Starter Checklist

Starting point for the first live declarative content drop. Complete the full 10-step pipeline in [`SKILL.md`](../SKILL.md) for each item:

### Cars
- [ ] **GR Yaris** (`standard`, `< 300 HP`, `AWD`, `turbo`, `corner`) — copy & refine `content/examples/sample-car.blueprint.json` (note: live baseline uses ASCII IDs like `gr_yaris`).
- [ ] **Supra A90 GT** (`performance`, `300–500 HP`, `FR`, `turbo`, `balance` or `drift`, `i6_tt` soundType).
- [ ] **APEX V12 Hypercar** (`extreme`, `500+ HP`, `MR` or `AWD`, `na`, `corner` or `straight`; pick valid `audio.soundType` such as `v10_na` unless a new sound bank is added separately).

### Tracks
- [ ] **Wangan Midnight** (`street`, `theme: "night"`, `weatherPreset: "night"`, `isClosed: true`, `defaultLaps: 1`) — copy & refine `content/examples/sample-track.blueprint.json`.
- [ ] **Alpine Snow/Wet Pass** (`touge`, `theme: "alpine_rally"`, `weatherPreset: "rain"` or `"track"` — remember `'blizzard'` is invalid; Time Attack still locks to dry `'track'`).

### Release Gate (per Phase 5 batch)
- [ ] `node scripts/validate-blueprint.mjs --car/--track ...` passes for every new blueprint.
- [ ] `node scripts/content-factory.mjs --audit-touchpoints` reviewed and all UI counts / SVG thumbs / renderer hooks updated.
- [ ] `node scripts/sync-core.mjs --check` passes `18/18` SHA-256.
- [ ] `python3 scripts/qa-content-visual.py --car ... --track ...` exits `0` and all 2x2 contact sheets inspected.
- [ ] `node scripts/content-factory.mjs --sync-registry --apply` updates `leaderboard-server/content-registry.json` (practice tracks excluded).
- [ ] `git status -s` clean of APK native edits and `ai.js` edits; pushed to `origin main` (+ optional Cloud Run redeploy for `leaderboard-server/`).
