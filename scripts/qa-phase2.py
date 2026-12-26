#!/usr/bin/env python3
"""Reusable Phase 2 Independent QA Verifier for APEX CIRCUIT (PC & Mobile).

Verifies all Phase 2 deliverables and Phase 1 visual polish fixes:
1. Static checks: `node scripts/sync-core.mjs --check` + `node --check` on all JS files.
2. Quantitative headless physics tests (Node vm against real `physics.js`):
   - Dry baseline: `wetness=0` -> `slipstream=0`, `hydroplane=0`, `slipstreamDragFactor=1.0`.
   - Slipstream: `setSlipstream(1.0)` reduces aero drag factor to ~0.68 and reaches
     measurably higher speed in a simulated straight-line run.
   - Wet physics: braking from 160->0 km/h on `wetness=1.0` takes measurably longer
     distance & time than `wetness=0.0`, and `hydroplane > 0` above 130 km/h.
3. Playwright PC (1280x720, ?view=pc):
   - Garage `#garage-weather-preset-row` visible; clicking 'rain' in race mode sets
     `weatherPreset === 'rain'`; switching to `time_attack` disables all garage
     `[data-weather-preset]` pills and shows `"타임어택: 기본 드라이 고정"` in
     `#garage-weather-lock-hint`. Saves `.qa-artifacts/p2_pc_garage_weather.png`.
   - MP lobby `#mp-lobby-weather` exists with all 5 `<option>` values.
   - Race HUD at 1280x720 (with 1920x1080 `apex_save.json` seeded): `#hud-widget-unified`
     and `#hud-widget-standings` do NOT overlap each other or `.rm-quick-rail`.
     Saves `.qa-artifacts/p2_pc_race_1280.png`.
   - Options modal `#opt-haptic-chk` exists and toggles
     `window.__apexPhysicsState().hapticEnabled`.
   - Rain race: `window.__apexPhysicsState().wetness === 1` and `#hud-wet-badge` visible.
   - Zero `pageerror` and non-network console errors.
4. Playwright Mobile (844x390, has_touch=True, is_mobile=True):
   - Garage `#garage-weather-preset-row` visible inside 844x390 viewport without clipping.
   - Race HUD (`apex_gp`, rain): handbrake touch button (`.wtpad-handbrake`) does NOT
     overlap `#hud-widget-standings`, Pause/Gear buttons still >= 44x44px and tappable.
     Saves `.qa-artifacts/p2_mob_race_844.png`.
   - Zero `pageerror` and non-network console errors.
"""
import argparse
import http.server
import json
import mimetypes
import socketserver
import subprocess
import sys
import threading
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_PC_ROOT = REPO_ROOT / "apex-circuit" / "apex-circuit"
DEFAULT_MOB_ROOT = (
    REPO_ROOT / "모바일 에이팩스 서킷" / "app" / "src" / "main" / "assets" / "www"
)
DEFAULT_ARTIFACTS = REPO_ROOT / ".qa-artifacts"
WEATHER_PRESETS = ["track", "clear", "sunset", "night", "rain"]
TIME_ATTACK_HINT = "타임어택: 기본 드라이 고정"

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("application/json", ".json")
mimetypes.add_type("image/svg+xml", ".svg")


def make_dual_handler(pc_root: Path, mob_root: Path):
    pc_resolved = pc_root.resolve()
    mob_resolved = mob_root.resolve()

    class DualRootHandler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, format, *args):
            pass

        def translate_path(self, path):
            req_path = unquote(urlparse(path).path)
            if req_path.startswith("/mobile/"):
                rel = req_path[len("/mobile/") :]
                root = mob_resolved
            elif req_path == "/mobile":
                rel = ""
                root = mob_resolved
            else:
                rel = req_path.lstrip("/")
                root = pc_resolved
            target = (root / rel).resolve()
            try:
                target.relative_to(root)
            except ValueError:
                return str(root / "__forbidden__")
            if target.is_dir():
                return str(target / "index.html")
            return str(target)

    return DualRootHandler


class QuietTCPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def wait_raf(page, count=3, timeout_ms=30000):
    try:
        page.evaluate(
            f"""() => new Promise((resolve) => {{
                let left = {count};
                const start = performance.now();
                function step() {{
                    left--;
                    if (left <= 0 || performance.now() - start > {timeout_ms}) {{
                        resolve();
                    }} else {{
                        requestAnimationFrame(step);
                    }}
                }}
                requestAnimationFrame(step);
            }})"""
        )
    except Exception:
        page.wait_for_timeout(1200)


def install_external_route_stub(page, base_url: str):
    def handle_route(route):
        url = route.request.url
        if url.startswith(base_url) or url.startswith("data:") or url.startswith("blob:"):
            route.continue_()
        elif "run.app" in url or "/api/" in url:
            route.fulfill(status=200, content_type="application/json", body="{}")
        else:
            route.fulfill(status=200, content_type="text/css", body="")

    page.route("**/*", handle_route)


def is_external_network_noise(msg_text: str) -> bool:
    low = msg_text.lower()
    return "failed to load resource" in low and any(
        k in low
        for k in ("fonts.googleapis", "fonts.gstatic", "peerjs", "favicon.ico", "api/", "run.app")
    )


def dismiss_nickname_modal(page):
    page.wait_for_timeout(400)
    try:
        if page.locator("#nickname-modal:not(.hidden)").count() > 0:
            page.fill("#nick-modal-input", "QA_DRIVER")
            page.click("#nick-modal-save")
            page.wait_for_selector("#nickname-modal.hidden", state="attached", timeout=5000)
            page.wait_for_timeout(200)
    except Exception:
        pass


def run_static_checks(pc_root: Path, mob_root: Path, skip_sync: bool = False):
    js_files = sorted(
        list((pc_root / "js").rglob("*.js")) + list((mob_root / "js").rglob("*.js"))
    )
    syntax_failures = []
    for js_path in js_files:
        proc = subprocess.run(
            ["node", "--check", str(js_path)],
            capture_output=True,
            text=True,
            cwd=str(REPO_ROOT),
        )
        if proc.returncode != 0:
            syntax_failures.append(
                {
                    "file": str(js_path.relative_to(REPO_ROOT)),
                    "error": (proc.stderr or proc.stdout).strip()[:400],
                }
            )

    sync_result = {"skipped": skip_sync, "ok": None, "output": ""}
    if not skip_sync:
        sync_script = REPO_ROOT / "scripts" / "sync-core.mjs"
        if not sync_script.exists():
            sync_result = {
                "skipped": False,
                "ok": False,
                "output": "scripts/sync-core.mjs not found",
            }
        else:
            proc = subprocess.run(
                ["node", str(sync_script), "--check"],
                capture_output=True,
                text=True,
                cwd=str(REPO_ROOT),
            )
            sync_result = {
                "skipped": False,
                "ok": proc.returncode == 0,
                "output": (proc.stdout + proc.stderr).strip()[:1200],
            }

    ok = len(syntax_failures) == 0 and (skip_sync or bool(sync_result["ok"]))
    return {
        "ok": ok,
        "js_files_checked": len(js_files),
        "syntax_failures": syntax_failures,
        "syntax_ok": len(syntax_failures) == 0,
        "core_sync": sync_result,
    }


def run_physics_tests(pc_root: Path):
    js_dir = str((pc_root / "js").resolve())
    node_script = r"""
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const jsDir = process.argv[1];
const ctx = {
  window: {},
  console,
  Math,
  performance: { now: () => Date.now() },
  Date, Array, Object, Number, String, Boolean, JSON, Map, Set,
  Float32Array, Float64Array, Int32Array
};
ctx.globalThis = ctx;

for (const f of ['physics-config.js', 'cars-config.js', 'cars.js', 'physics.js']) {
  const code = fs.readFileSync(path.join(jsDir, f), 'utf8');
  vm.runInNewContext(code, ctx, { filename: f });
}

const ApexGP = ctx.window.ApexGP;
const carDef = ApexGP.Cars.get('gtr');
const tuning = ApexGP.Cars.defaultTuning;

function makeFlatTrack() {
  const len = 10000;
  return {
    id: 'flat_qa',
    length: len,
    totalLength: len,
    halfWidth: 12,
    isPointToPoint: true,
    isOpenArena: false,
    getPointAtProgress(p) {
      const z = p * len;
      return {
        point: { x: 0, y: 0, z },
        tangent: { x: 0, y: 0, z: 1 },
        right: { x: 1, y: 0, z: 0 },
        heading: 0,
        slope: 0,
        bank: 0,
        curvature: 0,
        index: 0,
        progress: p,
        s: z,
        halfWidth: 12,
        width: 24,
        wallDist: 18,
        surface: 'asphalt'
      };
    },
    query(x, z, idx, out) {
      const o = out || {};
      o.point = o.point || { x: 0, y: 0, z: 0 };
      o.tangent = o.tangent || { x: 0, y: 0, z: 1 };
      o.right = o.right || { x: 1, y: 0, z: 0 };
      o.point.x = 0; o.point.y = 0; o.point.z = z;
      o.tangent.x = 0; o.tangent.y = 0; o.tangent.z = 1;
      o.right.x = 1; o.right.y = 0; o.right.z = 0;
      o.x = 0; o.y = 0; o.z = z;
      o.px = 0; o.py = 0; o.pz = z;
      o.tx = 0; o.tz = 1; o.nx = 1; o.nz = 0; o.rx = 1; o.rz = 0;
      o.heading = 0; o.slope = 0; o.pitch = 0; o.roll = 0; o.grade = 0; o.bank = 0; o.curvature = 0;
      o.index = 0; o.s = z; o.progress = Math.max(0, Math.min(1, z / len));
      o.lateral = x; o.dist = Math.abs(x);
      o.halfWidth = 12; o.width = 24; o.runoffWidth = 10; o.wallDist = 18;
      o.surface = 'asphalt';
      o.kerbSide = 0; o.onKerb = false; o.isKerb = false;
      return o;
    }
  };
}

function makeCar() {
  const c = new ApexGP.Physics.CarPhysics(makeFlatTrack(), carDef, tuning);
  c.resetToGrid(0.01, 0);
  return c;
}

const dt = 1 / 120;
const throttleIn = { throttle: 1, brake: 0, steer: 0, handbrake: false, shiftUp: false, shiftDown: false };
const brakeIn = { throttle: 0, brake: 1, steer: 0, handbrake: false, shiftUp: false, shiftDown: false };

// 1) Dry baseline
const base = makeCar();
const hasSlipApi = typeof base.setSlipstream === 'function';
const hasWetApi = typeof base.setWeatherWetness === 'function';
const dryBaseline = {
  hasSlipApi,
  hasWetApi,
  wetness: base.wetness,
  slipstream: base.slipstream,
  hydroplane: base.hydroplane,
  slipstreamDragFactor: base.slipstreamDragFactor
};
const dryBaselineOk =
  hasSlipApi &&
  hasWetApi &&
  dryBaseline.wetness === 0 &&
  dryBaseline.slipstream === 0 &&
  dryBaseline.hydroplane === 0 &&
  dryBaseline.slipstreamDragFactor === 1.0;

// 2) Slipstream straight-line acceleration / terminal speed
const noDraft = makeCar();
const withDraft = makeCar();
if (hasSlipApi) withDraft.setSlipstream(1.0);
const dragFactorWithDraft = withDraft.slipstreamDragFactor;
for (let i = 0; i < 120 * 18; i++) {
  noDraft.step(dt, throttleIn, true, false);
  withDraft.step(dt, throttleIn, true, false);
}
const noDraftKmh = noDraft.getSpeedKmh();
const withDraftKmh = withDraft.getSpeedKmh();
const slipstreamOk =
  hasSlipApi &&
  Math.abs(dragFactorWithDraft - 0.68) < 0.02 &&
  withDraftKmh > noDraftKmh + 1.0;

// 3) Wet physics: hydroplane > 0 above 130 km/h and braking 160 -> 0 km/h
function runBrakeTest(wetness) {
  const c = makeCar();
  if (hasWetApi) c.setWeatherWetness(wetness);
  let maxHydroAbove130 = 0;
  let guard = 0;
  while (c.getSpeedKmh() < 160 && guard < 120 * 25) {
    c.step(dt, throttleIn, true, false);
    if (c.getSpeedKmh() > 130 && typeof c.hydroplane === 'number') {
      if (c.hydroplane > maxHydroAbove130) maxHydroAbove130 = c.hydroplane;
    }
    guard++;
  }
  const startSpeedKmh = c.getSpeedKmh();
  const startZ = c.z;
  let steps = 0;
  while (c.getSpeedKmh() > 1.0 && steps < 120 * 20) {
    c.step(dt, brakeIn, true, false);
    steps++;
  }
  return {
    startSpeedKmh: Number(startSpeedKmh.toFixed(2)),
    endSpeedKmh: Number(c.getSpeedKmh().toFixed(2)),
    distanceM: Number((c.z - startZ).toFixed(2)),
    timeS: Number((steps * dt).toFixed(3)),
    maxHydroAbove130: Number(maxHydroAbove130.toFixed(4))
  };
}

const dryBrake = runBrakeTest(0.0);
const wetBrake = runBrakeTest(1.0);
const wetOk =
  hasWetApi &&
  dryBrake.maxHydroAbove130 === 0 &&
  wetBrake.maxHydroAbove130 > 0 &&
  wetBrake.distanceM > dryBrake.distanceM + 2.0 &&
  wetBrake.timeS > dryBrake.timeS + 0.1;

console.log(JSON.stringify({
  ok: dryBaselineOk && slipstreamOk && wetOk,
  dry_baseline: { ok: dryBaselineOk, ...dryBaseline },
  slipstream: {
    ok: slipstreamOk,
    dragFactorNoDraft: noDraft.slipstreamDragFactor,
    dragFactorWithDraft,
    speedNoDraftKmh: Number(noDraftKmh.toFixed(2)),
    speedWithDraftKmh: Number(withDraftKmh.toFixed(2)),
    deltaKmh: Number((withDraftKmh - noDraftKmh).toFixed(2))
  },
  wet_physics: {
    ok: wetOk,
    dryBrake,
    wetBrake,
    distanceDeltaM: Number((wetBrake.distanceM - dryBrake.distanceM).toFixed(2)),
    timeDeltaS: Number((wetBrake.timeS - dryBrake.timeS).toFixed(3))
  }
}));
"""
    proc = subprocess.run(
        ["node", "-e", node_script, js_dir],
        capture_output=True,
        text=True,
        cwd=str(REPO_ROOT),
    )
    if proc.returncode != 0:
        return {
            "ok": False,
            "error": (proc.stderr or proc.stdout).strip()[:800],
        }
    return json.loads(proc.stdout.strip())


def load_seeded_save_script(pc_root: Path):
    save_path = pc_root / "assets" / "apex_save.json"
    if not save_path.exists():
        return None
    raw = json.loads(save_path.read_text(encoding="utf-8"))
    # Support either { key: value } or { data: { key: value } } or { keys: { ... } }
    if isinstance(raw, dict):
        if isinstance(raw.get("data"), dict):
            mapping = raw["data"]
        elif isinstance(raw.get("keys"), dict):
            mapping = raw["keys"]
        else:
            mapping = raw
    else:
        return None
    payload = json.dumps(mapping, ensure_ascii=False)
    return f"""
        (() => {{
            try {{
                const save = {payload};
                for (const [k, v] of Object.entries(save)) {{
                    if (typeof k !== 'string') continue;
                    if (k === 'version' || k === 'savedAt' || k === 'updatedAt') continue;
                    const val = typeof v === 'string' ? v : JSON.stringify(v);
                    localStorage.setItem(k, val);
                }}
            }} catch (e) {{}}
        }})();
    """


def rects_overlap_js():
    return """
    function overlap(a, b, tol = 2) {
        if (!a || !b || a.width <= 0 || a.height <= 0 || b.width <= 0 || b.height <= 0) return null;
        const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        if (ix > tol && iy > tol) {
            return { ix: Math.round(ix), iy: Math.round(iy) };
        }
        return null;
    }
    function rectInfo(r) {
        if (!r) return null;
        return {
            x: Math.round(r.x), y: Math.round(r.y),
            w: Math.round(r.width), h: Math.round(r.height),
            right: Math.round(r.right), bottom: Math.round(r.bottom)
        };
    }
    """


def run_pc_checks(browser, base_url: str, pc_root: Path, artifacts_dir: Path):
    page_errors = []
    console_errors = []
    console_errors_non_net = []

    ctx = browser.new_context(viewport={"width": 1280, "height": 720})
    page = ctx.new_page()
    install_external_route_stub(page, base_url)
    seed_script = load_seeded_save_script(pc_root)
    if seed_script:
        page.add_init_script(seed_script)

    page.on("pageerror", lambda err: page_errors.append(str(err)))

    def on_console(msg):
        if msg.type == "error":
            console_errors.append(msg.text)
            if not is_external_network_noise(msg.text):
                console_errors_non_net.append(msg.text)

    page.on("console", on_console)

    print("[qa-p2] PC loading (1280x720, ?view=pc)...", file=sys.stderr, flush=True)
    page.goto(f"{base_url}/?view=pc", wait_until="domcontentloaded", timeout=45000)
    page.wait_for_selector("#enter-garage-btn", timeout=20000)
    dismiss_nickname_modal(page)
    wait_raf(page, 4)

    # 1) MP Lobby weather selector check (DOM presence & all 5 options)
    mp_lobby_weather = page.evaluate(
        """(expected) => {
            const sel = document.getElementById('mp-lobby-weather');
            const options = sel ? Array.from(sel.options).map(o => o.value) : [];
            const ok = Boolean(sel && expected.every(v => options.includes(v)) && options.length >= expected.length);
            return { ok, exists: Boolean(sel), options };
        }""",
        WEATHER_PRESETS,
    )
    print(f"[qa-p2] PC mp-lobby-weather: {mp_lobby_weather}", file=sys.stderr, flush=True)

    # 2) Enter Garage & test #garage-weather-preset-row + Time Attack lock
    page.click("#enter-garage-btn")
    page.wait_for_selector("#garage-overlay:not(.hidden)", timeout=15000)
    wait_raf(page, 4)
    page.wait_for_timeout(400)

    # Switch to race mode and click 'rain' inside garage weather row
    page.click('[data-mode="race"]')
    page.wait_for_timeout(200)
    garage_row_visible = page.locator("#garage-weather-preset-row").is_visible()
    garage_rain_check = {"ok": False, "garageRowVisible": garage_row_visible}
    if garage_row_visible:
        page.click('#garage-weather-preset-row [data-weather-preset="rain"]')
        page.wait_for_timeout(250)
        garage_rain_check = page.evaluate(
            """() => {
                const row = document.getElementById('garage-weather-preset-row');
                const visible = Boolean(row && row.getBoundingClientRect().width > 0 && row.getBoundingClientRect().height > 0);
                const rStats = typeof window.__apexRenderStats === 'function' ? window.__apexRenderStats() : null;
                const pState = typeof window.__apexPhysicsState === 'function' ? window.__apexPhysicsState() : null;
                const weatherPreset = (pState && pState.effectiveWeather) || (rStats && rStats.weatherPreset) || null;
                const activeBtn = row ? row.querySelector('[data-weather-preset="rain"]') : null;
                const rainActive = Boolean(activeBtn && activeBtn.classList.contains('active'));
                return {
                    ok: visible && weatherPreset === 'rain' && rainActive,
                    garageRowVisible: visible,
                    weatherPreset,
                    renderWeather: rStats ? rStats.weatherPreset : null,
                    physicsWeather: pState ? pState.effectiveWeather : null,
                    rainActive,
                };
            }"""
        )
    print(f"[qa-p2] PC garage rain: {garage_rain_check}", file=sys.stderr, flush=True)
    wait_raf(page, 2)
    page.screenshot(path=str(artifacts_dir / "p2_pc_garage_weather.png"), timeout=90000)

    # Switch to time_attack and verify all garage pills disabled + lock hint text
    page.click('[data-mode="time_attack"]')
    page.wait_for_timeout(250)
    garage_ta_lock = page.evaluate(
        """(expectedHint) => {
            const row = document.getElementById('garage-weather-preset-row');
            const pills = row ? Array.from(row.querySelectorAll('[data-weather-preset]')) : [];
            const allDisabled = pills.length === 5 && pills.every(p => p.disabled);
            const hint = document.getElementById('garage-weather-lock-hint');
            const hintText = hint ? hint.textContent.trim() : '';
            const rStats = typeof window.__apexRenderStats === 'function' ? window.__apexRenderStats() : null;
            const pState = typeof window.__apexPhysicsState === 'function' ? window.__apexPhysicsState() : null;
            return {
                ok: allDisabled && hintText === expectedHint,
                pillCount: pills.length,
                allDisabled,
                hintText,
                expectedHint,
                renderWeather: rStats ? rStats.weatherPreset : null,
                physicsWeather: pState ? pState.effectiveWeather : null,
            };
        }""",
        TIME_ATTACK_HINT,
    )
    print(f"[qa-p2] PC garage TA lock: {garage_ta_lock}", file=sys.stderr, flush=True)

    # 3) Options modal: verify #opt-haptic-chk exists & toggles hapticEnabled
    page.click("#garage-options-btn")
    page.wait_for_timeout(300)
    haptic_check = page.evaluate(
        """() => {
            const chk = document.getElementById('opt-haptic-chk');
            const hasStateFn = typeof window.__apexPhysicsState === 'function';
            if (!chk || !hasStateFn) {
                return { ok: false, exists: Boolean(chk), hasStateFn };
            }
            const before = window.__apexPhysicsState().hapticEnabled;
            chk.click();
            const after1 = window.__apexPhysicsState().hapticEnabled;
            chk.click();
            const after2 = window.__apexPhysicsState().hapticEnabled;
            return {
                ok: (after1 === !before) && (after2 === before),
                exists: true,
                hasStateFn: true,
                before,
                after1,
                after2,
            };
        }"""
    )
    print(f"[qa-p2] PC haptic option: {haptic_check}", file=sys.stderr, flush=True)
    # Close options modal
    try:
        close_btn = page.locator("#options-modal .modal-close-btn, #options-close-btn, #opt-close-btn").first
        if close_btn.count() > 0 and close_btn.is_visible():
            close_btn.click()
        else:
            page.keyboard.press("Escape")
    except Exception:
        page.keyboard.press("Escape")
    page.wait_for_timeout(250)

    # 4) Start Rain Race (apex_gp, 6 cars) at 1280x720 with seeded 1920x1080 apex_save.json
    page.click('[data-mode="race"]')
    page.wait_for_timeout(150)
    if garage_row_visible:
        page.click('#garage-weather-preset-row [data-weather-preset="rain"]')
        page.wait_for_timeout(150)
    if page.locator('[data-race-grid="6"]').count() > 0:
        page.click('[data-race-grid="6"]')
        page.wait_for_timeout(120)
    page.click('#garage-track-cat-tabs [data-track-cat="circuit"]')
    page.wait_for_timeout(150)
    page.wait_for_selector('#track-list [data-track-id="apex_gp"]', timeout=10000)
    page.click('#track-list [data-track-id="apex_gp"]')
    page.wait_for_timeout(350)
    page.click("#start-race-btn")
    page.wait_for_timeout(1200)
    wait_raf(page, 4)

    # Check rain physics state + #hud-wet-badge visibility
    rain_race_state = page.evaluate(
        """() => {
            const pState = typeof window.__apexPhysicsState === 'function' ? window.__apexPhysicsState() : null;
            const wetBadge = document.getElementById('hud-wet-badge');
            const aeroStatus = document.getElementById('hud-aero-status');
            const wetVisible = Boolean(
                wetBadge &&
                !wetBadge.classList.contains('hidden') &&
                (!aeroStatus || !aeroStatus.classList.contains('hidden')) &&
                getComputedStyle(wetBadge).display !== 'none' &&
                getComputedStyle(wetBadge).visibility !== 'hidden'
            );
            return {
                ok: Boolean(pState && pState.wetness === 1 && wetVisible),
                hasPhysicsStateFn: Boolean(pState),
                physicsState: pState,
                wetBadgeExists: Boolean(wetBadge),
                wetBadgeVisible: wetVisible,
            };
        }"""
    )
    print(f"[qa-p2] PC rain race state: {rain_race_state}", file=sys.stderr, flush=True)

    # Check HUD overlaps at 1280x720 with seeded 1920x1080 save
    hud_overlap_1280 = page.evaluate(
        """() => {"""
        + rects_overlap_js()
        + """
            const unified = document.getElementById('hud-widget-unified');
            const standings = document.getElementById('hud-widget-standings');
            const rail = document.querySelector('.rm-quick-rail');
            const uR = unified ? unified.getBoundingClientRect() : null;
            const sR = standings ? standings.getBoundingClientRect() : null;
            const qR = rail ? rail.getBoundingClientRect() : null;
            const unifiedVsStandings = overlap(uR, sR);
            const unifiedVsRail = overlap(uR, qR);
            const standingsVsRail = overlap(sR, qR);
            return {
                ok: Boolean(uR && sR && !unifiedVsStandings && !unifiedVsRail && !standingsVsRail),
                unified: rectInfo(uR),
                standings: rectInfo(sR),
                quickRail: rectInfo(qR),
                overlaps: {
                    unifiedVsStandings,
                    unifiedVsRail,
                    standingsVsRail,
                },
            };
        }"""
    )
    print(f"[qa-p2] PC 1280x720 HUD overlap: {hud_overlap_1280}", file=sys.stderr, flush=True)
    page.screenshot(path=str(artifacts_dir / "p2_pc_race_1280.png"), timeout=90000)

    ctx.close()

    ok = (
        mp_lobby_weather["ok"]
        and garage_rain_check["ok"]
        and garage_ta_lock["ok"]
        and haptic_check["ok"]
        and rain_race_state["ok"]
        and hud_overlap_1280["ok"]
        and len(page_errors) == 0
        and len(console_errors_non_net) == 0
    )
    return {
        "ok": ok,
        "save_seeded": bool(seed_script),
        "mp_lobby_weather": mp_lobby_weather,
        "garage_rain": garage_rain_check,
        "garage_time_attack_lock": garage_ta_lock,
        "haptic_option": haptic_check,
        "rain_race_state": rain_race_state,
        "hud_overlap_1280": hud_overlap_1280,
        "page_errors": page_errors,
        "console_errors": console_errors,
        "console_errors_non_net": console_errors_non_net,
    }


def run_mobile_checks(browser, base_url: str, artifacts_dir: Path):
    page_errors = []
    console_errors = []
    console_errors_non_net = []

    ctx = browser.new_context(
        viewport={"width": 844, "height": 390},
        has_touch=True,
        is_mobile=True,
        device_scale_factor=2,
        user_agent=(
            "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
        ),
    )
    page = ctx.new_page()
    install_external_route_stub(page, base_url)
    page.on("pageerror", lambda err: page_errors.append(str(err)))

    def on_console(msg):
        if msg.type == "error":
            console_errors.append(msg.text)
            if not is_external_network_noise(msg.text):
                console_errors_non_net.append(msg.text)

    page.on("console", on_console)

    print("[qa-p2] Mobile loading (844x390, touch)...", file=sys.stderr, flush=True)
    page.goto(f"{base_url}/mobile/", wait_until="domcontentloaded", timeout=45000)
    page.wait_for_selector("#enter-garage-btn", timeout=20000)
    dismiss_nickname_modal(page)
    wait_raf(page, 4)

    # 1) Garage screen: open '모드·서킷' tab on mobile, verify #garage-weather-preset-row visible inside 844x390 without clipping
    page.click("#enter-garage-btn")
    page.wait_for_selector("#garage-overlay:not(.hidden)", timeout=15000)
    wait_raf(page, 4)
    page.wait_for_timeout(300)
    if page.locator('#mobile-garage-tabs [data-gtab="track"]').count() > 0:
        page.click('#mobile-garage-tabs [data-gtab="track"]')
        page.wait_for_timeout(300)
        wait_raf(page, 2)

    mob_garage_weather = page.evaluate(
        """() => {
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const row = document.getElementById('garage-weather-preset-row');
            if (!row) return { ok: false, reason: '#garage-weather-preset-row missing' };
            const rr = row.getBoundingClientRect();
            const inViewport = rr.width > 0 && rr.height > 0 && rr.left >= -1 && rr.top >= -1 && rr.right <= vw + 1 && rr.bottom <= vh + 1;
            const pills = Array.from(row.querySelectorAll('[data-weather-preset]'));
            const clippedPills = pills.filter(p => {
                const pr = p.getBoundingClientRect();
                return pr.width <= 0 || pr.height <= 0 || pr.left < -1 || pr.right > vw + 1 || pr.top < -1 || pr.bottom > vh + 1 || pr.right > rr.right + 2;
            }).map(p => p.getAttribute('data-weather-preset'));
            return {
                ok: inViewport && pills.length === 5 && clippedPills.length === 0,
                viewport: { vw, vh },
                rowRect: { x: Math.round(rr.x), y: Math.round(rr.y), w: Math.round(rr.width), h: Math.round(rr.height), right: Math.round(rr.right), bottom: Math.round(rr.bottom) },
                inViewport,
                pillCount: pills.length,
                clippedPills,
            };
        }"""
    )
    print(f"[qa-p2] MOB garage weather: {mob_garage_weather}", file=sys.stderr, flush=True)

    # 2) Start apex_gp rain race from Garage
    page.click('[data-mode="race"]')
    page.wait_for_timeout(150)
    if page.locator('#garage-weather-preset-row [data-weather-preset="rain"]').count() > 0:
        page.click('#garage-weather-preset-row [data-weather-preset="rain"]')
        page.wait_for_timeout(150)
    page.click('#garage-track-cat-tabs [data-track-cat="circuit"]')
    page.wait_for_timeout(150)
    page.wait_for_selector('#track-list [data-track-id="apex_gp"]', timeout=10000)
    page.click('#track-list [data-track-id="apex_gp"]')
    page.wait_for_timeout(300)
    page.click("#start-race-btn")
    page.wait_for_timeout(1400)
    wait_raf(page, 4)

    # Ensure rain active (fallback if garage row wasn't wired)
    page.evaluate(
        """() => {
            if (typeof window.__apexSetWeather === 'function') {
                const st = typeof window.__apexPhysicsState === 'function' ? window.__apexPhysicsState() : null;
                if (!st || st.effectiveWeather !== 'rain') {
                    window.__apexSetWeather('rain');
                }
            }
        }"""
    )
    page.wait_for_timeout(350)
    wait_raf(page, 3)

    # Check handbrake vs standings overlap + Pause/Gear 44x44px
    mob_race_layout = page.evaluate(
        """() => {"""
        + rects_overlap_js()
        + """
            const hb = document.querySelector('.wtpad-handbrake');
            const st = document.getElementById('hud-widget-standings');
            const pauseBtn = document.getElementById('hud-mobile-pause-btn');
            const moreBtn = document.getElementById('hud-mobile-more-btn');
            const hbR = hb ? hb.getBoundingClientRect() : null;
            const stR = st ? st.getBoundingClientRect() : null;
            const pR = pauseBtn ? pauseBtn.getBoundingClientRect() : null;
            const mR = moreBtn ? moreBtn.getBoundingClientRect() : null;
            const hbVsStandings = overlap(hbR, stR);
            const pauseSizeOk = Boolean(pR && pR.width >= 44 && pR.height >= 44);
            const moreSizeOk = Boolean(mR && mR.width >= 44 && mR.height >= 44);
            const pState = typeof window.__apexPhysicsState === 'function' ? window.__apexPhysicsState() : null;
            return {
                ok: Boolean(hbR && stR && !hbVsStandings && pauseSizeOk && moreSizeOk),
                handbrake: rectInfo(hbR),
                standings: rectInfo(stR),
                handbrakeVsStandings: hbVsStandings,
                pauseBtn: rectInfo(pR),
                moreBtn: rectInfo(mR),
                pauseSizeOk,
                moreSizeOk,
                physicsState: pState,
            };
        }"""
    )
    print(f"[qa-p2] MOB race layout: {mob_race_layout}", file=sys.stderr, flush=True)
    page.screenshot(path=str(artifacts_dir / "p2_mob_race_844.png"), timeout=90000)

    # Verify Pause and Gear buttons are tappable
    pause_tap_ok = False
    more_tap_ok = False
    try:
        page.tap("#hud-mobile-more-btn", timeout=5000)
        page.wait_for_timeout(300)
        more_open = page.locator("#hud-mobile-menu-backdrop:not(.hidden)").count() > 0
        if more_open:
            more_tap_ok = True
            close = page.locator("#hud-mobile-menu-close")
            if close.count() > 0:
                close.tap(timeout=5000)
                page.wait_for_timeout(200)
    except Exception as exc:
        print(f"[qa-p2] MOB more tap err: {exc}", file=sys.stderr)

    try:
        page.evaluate(
            """() => {
                window.__qaEscCount = 0;
                window.addEventListener('keydown', (e) => {
                    if (e.key === 'Escape' || e.code === 'Escape') window.__qaEscCount++;
                });
            }"""
        )
        page.tap("#hud-mobile-pause-btn", timeout=5000)
        page.wait_for_timeout(250)
        esc_count = page.evaluate("() => window.__qaEscCount || 0")
        pause_tap_ok = esc_count >= 1
    except Exception as exc:
        print(f"[qa-p2] MOB pause tap err: {exc}", file=sys.stderr)

    tappability = {"ok": pause_tap_ok and more_tap_ok, "pause_tap_ok": pause_tap_ok, "more_tap_ok": more_tap_ok}
    print(f"[qa-p2] MOB tappability: {tappability}", file=sys.stderr, flush=True)

    ctx.close()

    ok = (
        mob_garage_weather["ok"]
        and mob_race_layout["ok"]
        and tappability["ok"]
        and len(page_errors) == 0
        and len(console_errors_non_net) == 0
    )
    return {
        "ok": ok,
        "garage_weather": mob_garage_weather,
        "race_layout": mob_race_layout,
        "tappability": tappability,
        "page_errors": page_errors,
        "console_errors": console_errors,
        "console_errors_non_net": console_errors_non_net,
    }


def main():
    parser = argparse.ArgumentParser(description="APEX CIRCUIT Phase 2 QA Verifier")
    parser.add_argument("--pc-root", type=Path, default=DEFAULT_PC_ROOT)
    parser.add_argument("--mob-root", type=Path, default=DEFAULT_MOB_ROOT)
    parser.add_argument("--artifacts", type=Path, default=DEFAULT_ARTIFACTS)
    parser.add_argument("--skip-sync", action="store_true")
    parser.add_argument("--skip-browser", action="store_true")
    args = parser.parse_args()

    args.artifacts.mkdir(parents=True, exist_ok=True)

    report = {
        "static": run_static_checks(args.pc_root, args.mob_root, skip_sync=args.skip_sync),
        "physics": run_physics_tests(args.pc_root),
    }

    if not args.skip_browser:
        handler = make_dual_handler(args.pc_root, args.mob_root)
        with QuietTCPServer(("127.0.0.1", 0), handler) as httpd:
            port = httpd.server_address[1]
            base_url = f"http://127.0.0.1:{port}"
            thread = threading.Thread(target=httpd.serve_forever, daemon=True)
            thread.start()
            try:
                with sync_playwright() as p:
                    browser = p.chromium.launch(
                        headless=True,
                        args=[
                            "--use-gl=angle",
                            "--use-angle=swiftshader",
                            "--enable-unsafe-swiftshader",
                            "--ignore-gpu-blocklist",
                            "--no-sandbox",
                        ],
                    )
                    try:
                        report["pc"] = run_pc_checks(browser, base_url, args.pc_root, args.artifacts)
                        report["mobile"] = run_mobile_checks(browser, base_url, args.artifacts)
                    finally:
                        browser.close()
            finally:
                httpd.shutdown()

    overall_ok = (
        report["static"]["ok"]
        and report["physics"]["ok"]
        and (args.skip_browser or (report["pc"]["ok"] and report["mobile"]["ok"]))
    )
    report["ok"] = overall_ok

    out_path = args.artifacts / "phase2_report.json"
    out_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report, indent=2, ensure_ascii=False))
    sys.exit(0 if overall_ok else 1)


if __name__ == "__main__":
    main()
