#!/usr/bin/env python3
"""Reusable Playwright + Static QA Benchmark for APEX CIRCUIT (PC & Mobile).

Checks:
1. `node --check` on every JS file in PC and Mobile asset directories.
2. `node scripts/sync-core.mjs --check` (18 canonical core files SHA-256 parity).
3. PC (1280x720, ?view=pc) WebGL render stats via `window.__apexRenderStats()` across:
   Garage, AI Race (apex_gp, 6 cars), Track Switch (seoul_downtown, 6 cars),
   and Return Switch (apex_gp, 6 cars — memory leak check).
   Compares against `.qa-artifacts/baseline.json` and computes draw-call reduction %.
4. Weather preset contract (all 5 presets: track, clear, sunset, night, rain) via
   `window.__apexSetWeather()`, plus Time Attack lock (`'track'`, pills disabled,
   `#weather-lock-hint` populated), and `#mp-host-weather` select options.
5. `updateStandings()` DOM node reuse (row identity preserved) & XSS safety.
6. HUD & Mobile contract (`#drift-gauge-wrap[data-hud-widget="drift_gauge"]`,
   Mobile `#weather-preset-row` fit/overlap at 844x390, `#hud-mobile-pause-btn`
   and `#hud-mobile-more-btn` >= 44x44px and interactive).
7. Screenshots saved to `.qa-artifacts/`:
   `pc_garage.png`, `pc_race_rain.png`, `pc_race_night.png`,
   `mob_title.png`, `mob_race_rain.png`.
8. Captures `pageerror` and console `error` counts (target: 0).
"""
import argparse
import http.server
import json
import mimetypes
import socketserver
import subprocess
import sys
import threading
import time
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
                rel = req_path[len("/mobile/"):]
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

    return {
        "js_files_checked": len(js_files),
        "syntax_failures": syntax_failures,
        "syntax_ok": len(syntax_failures) == 0,
        "core_sync": sync_result,
    }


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


def read_render_stats(page, settle_ms=600, raf_frames=3):
    if settle_ms > 0:
        page.wait_for_timeout(settle_ms)
    wait_raf(page, raf_frames)
    return page.evaluate(
        "() => (typeof window.__apexRenderStats === 'function' ? window.__apexRenderStats() : null)"
    )


def pct_reduction(base_val, cur_val):
    if base_val is None or cur_val is None or base_val <= 0:
        return None
    return round(((base_val - cur_val) / base_val) * 100.0, 2)


def is_external_network_noise(msg_text: str) -> bool:
    low = msg_text.lower()
    return (
        "failed to load resource" in low
        and any(k in low for k in ("fonts.googleapis", "fonts.gstatic", "peerjs", "favicon.ico", "api/", "run.app"))
    )


def verify_standings_reuse_and_xss(page):
    return page.evaluate(
        """() => {
            const hud = window.ApexHudController;
            if (!hud || typeof hud.updateStandings !== 'function') {
                return { ok: false, reason: 'window.ApexHudController.updateStandings missing' };
            }
            const listEl = document.getElementById('standings-list') || (hud.el && hud.el.standingsList);
            if (!listEl) {
                return { ok: false, reason: 'standingsList element missing' };
            }
            const visRows = () => Array.from(listEl.children).filter((el) => el.style.display !== 'none' && !el.classList.contains('hidden'));
            window.__xss = undefined;
            const payload = '<img src=x onerror=window.__xss=1>DRV';
            const rows1 = [
                { rank: 1, rankLabel: '1', name: payload, color: '#ef4444', gapText: 'LEAD', gapState: 'lead', isPlayer: true },
                { rank: 2, rankLabel: '2', name: '<b>BOT2</b>', color: '#38bdf8', gapText: '+0.42s', gapState: '', isPlayer: false },
                { rank: 3, rankLabel: '3', name: 'BOT3', color: '#22c55e', gapText: '+1.10s', gapState: '', isPlayer: false },
                { rank: 4, rankLabel: '4', name: 'BOT4', color: '#f59e0b', gapText: '+2.35s', gapState: '', isPlayer: false },
                { rank: 5, rankLabel: '5', name: 'BOT5', color: '#a855f7', gapText: '+3.10s', gapState: '', isPlayer: false },
                { rank: 6, rankLabel: '6', name: 'BOT6', color: '#14b8a6', gapText: '+4.25s', gapState: '', isPlayer: false },
            ];
            hud.standingsTimer = 0;
            hud.updateStandings({ mode: 'race', cpIndex: 2, cpTotal: 8, rows: rows1 }, 0.2);
            const nodes1 = visRows();
            const imgsAfter1 = listEl.querySelectorAll('img').length;
            const hasLiteralPayload = nodes1[0] ? nodes1[0].textContent.includes('<img src=x') : false;

            const rows2 = [
                { rank: 1, rankLabel: '1', name: 'BOT2', color: '#38bdf8', gapText: 'LEAD', gapState: 'lead', isPlayer: false },
                { rank: 2, rankLabel: '2', name: payload, color: '#ef4444', gapText: '+0.15s', gapState: '', isPlayer: true },
                { rank: 3, rankLabel: '3', name: 'BOT3', color: '#22c55e', gapText: '+1.88s', gapState: '', isPlayer: false },
                { rank: 4, rankLabel: '4', name: 'BOT4', color: '#f59e0b', gapText: '+3.01s', gapState: '', isPlayer: false },
                { rank: 5, rankLabel: '5', name: 'BOT5', color: '#a855f7', gapText: '+3.90s', gapState: '', isPlayer: false },
                { rank: 6, rankLabel: '6', name: 'BOT6', color: '#14b8a6', gapText: '+5.11s', gapState: '', isPlayer: false },
            ];
            hud.standingsTimer = 0;
            hud.updateStandings({ mode: 'race', cpIndex: 3, cpTotal: 8, rows: rows2 }, 0.2);
            const nodes2 = visRows();
            const imgsAfter2 = listEl.querySelectorAll('img').length;
            const sameIdentity = nodes1.length === 6 && nodes2.length === 6 && nodes1.every((n, i) => n === nodes2[i]);
            const updatedTextOk = nodes2[0]?.textContent.includes('BOT2') && nodes2[1]?.textContent.includes('+0.15s');
            const xssTriggered = window.__xss !== undefined;
            const xssSafe = !xssTriggered && imgsAfter1 === 0 && imgsAfter2 === 0 && hasLiteralPayload;
            const bTagInjected = listEl.querySelectorAll('b').length > 0;
            return {
                ok: sameIdentity && xssSafe && !bTagInjected && Boolean(updatedTextOk),
                nodeCount: nodes2.length,
                sameNodeIdentity: sameIdentity,
                updatedTextOk: Boolean(updatedTextOk),
                hasLiteralPayload,
                injectedImgCount: imgsAfter1 + imgsAfter2,
                injectedBTagCount: listEl.querySelectorAll('b').length,
                xssTriggered,
                xssSafe: xssSafe && !bTagInjected,
            };
        }"""
    )


def verify_weather_dom(page):
    return page.evaluate(
        """(expected) => {
            const row = document.getElementById('weather-preset-row');
            const pills = Array.from(document.querySelectorAll('[data-weather-preset]'));
            const pillValues = pills.map(p => p.getAttribute('data-weather-preset'));
            const hint = document.getElementById('weather-lock-hint');
            const mpSelect = document.getElementById('mp-host-weather');
            const mpOptions = mpSelect ? Array.from(mpSelect.options).map(o => o.value) : [];
            const pillsMatch = expected.every(v => pillValues.includes(v));
            const mpMatch = expected.every(v => mpOptions.includes(v));
            return {
                ok: Boolean(row && hint && mpSelect && pillsMatch && mpMatch),
                hasRow: Boolean(row),
                hasLockHint: Boolean(hint),
                hasMpHostWeather: Boolean(mpSelect),
                pillValues,
                mpOptions,
            };
        }""",
        WEATHER_PRESETS,
    )


def verify_drift_gauge_attr(page):
    return page.evaluate(
        """() => {
            const el = document.getElementById('drift-gauge-wrap');
            if (!el) return { ok: false, exists: false, attr: null, hasHudWidgetClass: false };
            const attr = el.getAttribute('data-hud-widget');
            return {
                ok: attr === 'drift_gauge',
                exists: true,
                attr,
                hasHudWidgetClass: el.classList.contains('hud-widget'),
                hudLabel: el.getAttribute('data-hud-label'),
            };
        }"""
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


def run_pc_checks(browser, base_url: str, artifacts_dir: Path):
    page_errors = []
    console_errors = []
    console_errors_non_net = []

    ctx = browser.new_context(viewport={"width": 1280, "height": 720})
    page = ctx.new_page()
    install_external_route_stub(page, base_url)
    page.on("pageerror", lambda err: page_errors.append(str(err)))

    def on_console(msg):
        if msg.type == "error":
            console_errors.append(msg.text)
            if not is_external_network_noise(msg.text):
                console_errors_non_net.append(msg.text)

    page.on("console", on_console)

    print("[qa] PC loading...", file=sys.stderr, flush=True)
    page.goto(f"{base_url}/?view=pc", wait_until="domcontentloaded", timeout=45000)
    page.wait_for_selector("#enter-garage-btn", timeout=20000)
    dismiss_nickname_modal(page)
    wait_raf(page, 4)

    globals_check = page.evaluate(
        """() => ({
            hasRenderStats: typeof window.__apexRenderStats === 'function',
            hasSetWeather: typeof window.__apexSetWeather === 'function',
            hasHudController: Boolean(window.ApexHudController),
        })"""
    )
    weather_dom = verify_weather_dom(page)
    drift_gauge = verify_drift_gauge_attr(page)

    # Enter Garage Showroom
    page.click("#enter-garage-btn")
    page.wait_for_selector("#garage-overlay:not(.hidden)", timeout=15000)
    garage_stats = read_render_stats(page, settle_ms=800, raf_frames=2)
    print(f"[qa] PC garage: {garage_stats}", file=sys.stderr, flush=True)
    page.screenshot(path=str(artifacts_dir / "pc_garage.png"), timeout=90000)

    # Select AI Race + 6 cars + apex_gp
    page.click('[data-mode="race"]')
    page.wait_for_timeout(150)
    page.click('[data-race-grid="6"]')
    page.wait_for_timeout(150)
    page.click('#garage-track-cat-tabs [data-track-cat="circuit"]')
    page.wait_for_timeout(150)
    page.wait_for_selector('#track-list [data-track-id="apex_gp"]', timeout=10000)
    page.click('#track-list [data-track-id="apex_gp"]')
    page.wait_for_timeout(400)

    # Start Race (apex_gp, 6 cars)
    page.click("#start-race-btn")
    apex_gp_stats = read_render_stats(page, settle_ms=1200, raf_frames=2)
    print(f"[qa] PC apex_gp race: {apex_gp_stats}", file=sys.stderr, flush=True)

    # Verify updateStandings DOM node reuse & XSS safety in active race
    standings_check = verify_standings_reuse_and_xss(page)
    print(f"[qa] standings check: {standings_check}", file=sys.stderr, flush=True)

    # Test all 5 weather presets in Race mode
    weather_results = {}
    if globals_check["hasSetWeather"]:
        for preset in WEATHER_PRESETS:
            page.evaluate("(p) => window.__apexSetWeather(p)", preset)
            st = read_render_stats(page, settle_ms=250, raf_frames=2)
            weather_results[preset] = {
                "reported": st.get("weatherPreset") if isinstance(st, dict) else None,
                "calls": st.get("calls") if isinstance(st, dict) else None,
                "ok": bool(isinstance(st, dict) and st.get("weatherPreset") == preset),
            }
            print(f"[qa] weather {preset}: {weather_results[preset]}", file=sys.stderr, flush=True)
            if preset == "rain":
                page.screenshot(path=str(artifacts_dir / "pc_race_rain.png"), timeout=90000)
            elif preset == "night":
                page.screenshot(path=str(artifacts_dir / "pc_race_night.png"), timeout=90000)
        # Restore 'track' before track-switch benchmark comparisons
        page.evaluate("() => window.__apexSetWeather('track')")
        page.wait_for_timeout(200)

    # Return to garage & check Time Attack forces 'track' + disables pills + lock hint
    page.click("#hud-esc-btn")
    page.wait_for_selector("#garage-overlay:not(.hidden)", timeout=15000)
    page.wait_for_timeout(300)

    # Set non-track preset first in race mode, then switch to time_attack
    if globals_check["hasSetWeather"]:
        page.evaluate("() => window.__apexSetWeather('rain')")
        page.wait_for_timeout(150)
    page.click('[data-mode="time_attack"]')
    page.wait_for_timeout(250)
    if globals_check["hasSetWeather"]:
        page.evaluate("() => window.__apexSetWeather('night')")
        page.wait_for_timeout(200)
    ta_lock = page.evaluate(
        """() => {
            const st = typeof window.__apexRenderStats === 'function' ? window.__apexRenderStats() : null;
            const pills = Array.from(document.querySelectorAll('[data-weather-preset]'));
            const allDisabled = pills.length === 5 && pills.every(p => p.disabled);
            const hint = document.getElementById('weather-lock-hint');
            const hintText = hint ? hint.textContent.trim() : '';
            return {
                ok: Boolean(st && st.weatherPreset === 'track' && allDisabled && hintText.length > 0),
                weatherPreset: st ? st.weatherPreset : null,
                pillCount: pills.length,
                allDisabled,
                hintText,
            };
        }"""
    )
    print(f"[qa] TA lock: {ta_lock}", file=sys.stderr, flush=True)

    # Switch back to AI Race (6 cars), reset weather to 'track', switch to seoul_downtown
    page.click('[data-mode="race"]')
    page.wait_for_timeout(150)
    if globals_check["hasSetWeather"]:
        page.evaluate("() => window.__apexSetWeather('track')")
    page.click('[data-race-grid="6"]')
    page.wait_for_timeout(150)
    page.wait_for_selector('#track-list [data-track-id="seoul_downtown"]', timeout=10000)
    page.click('#track-list [data-track-id="seoul_downtown"]')
    page.wait_for_timeout(500)
    page.click("#start-race-btn")
    seoul_stats = read_render_stats(page, settle_ms=1200, raf_frames=2)
    print(f"[qa] PC seoul race: {seoul_stats}", file=sys.stderr, flush=True)

    # Return to apex_gp for memory leak check
    page.click("#hud-esc-btn")
    page.wait_for_selector("#garage-overlay:not(.hidden)", timeout=15000)
    page.wait_for_timeout(300)
    page.wait_for_selector('#track-list [data-track-id="apex_gp"]', timeout=10000)
    page.click('#track-list [data-track-id="apex_gp"]')
    page.wait_for_timeout(500)
    page.click("#start-race-btn")
    apex_return_stats = read_render_stats(page, settle_ms=1200, raf_frames=2)
    print(f"[qa] PC apex_gp return: {apex_return_stats}", file=sys.stderr, flush=True)

    leak_check = {"ok": False}
    if isinstance(apex_gp_stats, dict) and isinstance(apex_return_stats, dict):
        geo_diff = apex_return_stats["geometries"] - apex_gp_stats["geometries"]
        tex_diff = apex_return_stats["textures"] - apex_gp_stats["textures"]
        prog_diff = apex_return_stats["programs"] - apex_gp_stats["programs"]
        leak_check = {
            "ok": geo_diff <= 10 and tex_diff <= 10 and prog_diff <= 5,
            "geometries_delta": geo_diff,
            "textures_delta": tex_diff,
            "programs_delta": prog_diff,
        }

    ctx.close()

    return {
        "globals": globals_check,
        "weather_dom": weather_dom,
        "drift_gauge": drift_gauge,
        "stats": {
            "garage": garage_stats,
            "race_apex_gp": apex_gp_stats,
            "race_seoul_downtown": seoul_stats,
            "race_apex_gp_return": apex_return_stats,
        },
        "memory_leak_check": leak_check,
        "weather_presets": {
            "ok": len(weather_results) == 5
            and all(v["ok"] for v in weather_results.values()),
            "results": weather_results,
        },
        "time_attack_lock": ta_lock,
        "standings_reuse_and_xss": standings_check,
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

    print("[qa] Mobile loading...", file=sys.stderr, flush=True)
    page.goto(f"{base_url}/mobile/", wait_until="domcontentloaded", timeout=45000)
    page.wait_for_selector("#enter-garage-btn", timeout=20000)
    dismiss_nickname_modal(page)
    wait_raf(page, 4)
    page.wait_for_timeout(600)

    drift_gauge = verify_drift_gauge_attr(page)
    weather_dom = verify_weather_dom(page)

    # Check #weather-preset-row fits inside 844x390 without clipping or overlap
    weather_layout = page.evaluate(
        """() => {
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const row = document.getElementById('weather-preset-row');
            if (!row) return { ok: false, reason: '#weather-preset-row missing' };
            const rr = row.getBoundingClientRect();
            const inViewport = rr.width > 0 && rr.height > 0 && rr.left >= -1 && rr.top >= -1 && rr.right <= vw + 1 && rr.bottom <= vh + 1;
            const pills = Array.from(row.querySelectorAll('[data-weather-preset]'));
            const clippedPills = pills.filter(p => {
                const pr = p.getBoundingClientRect();
                return pr.width <= 0 || pr.height <= 0 || pr.left < -1 || pr.right > vw + 1 || pr.top < -1 || pr.bottom > vh + 1 || pr.right > rr.right + 2;
            }).map(p => p.getAttribute('data-weather-preset'));

            const blockSelectors = ['#enter-garage-btn', '#title-quick-race-btn', '#title-mp-open-btn', '#title-mode-grid .title-mode-card'];
            const overlaps = [];
            for (const sel of blockSelectors) {
                for (const el of document.querySelectorAll(sel)) {
                    const style = getComputedStyle(el);
                    if (style.display === 'none' || style.visibility === 'hidden') continue;
                    const er = el.getBoundingClientRect();
                    if (er.width <= 0 || er.height <= 0) continue;
                    const ix = Math.max(0, Math.min(rr.right, er.right) - Math.max(rr.left, er.left));
                    const iy = Math.max(0, Math.min(rr.bottom, er.bottom) - Math.max(rr.top, er.top));
                    if (ix > 2 && iy > 2) {
                        overlaps.push({ sel: el.id || sel, ix: Math.round(ix), iy: Math.round(iy) });
                    }
                }
            }
            return {
                ok: inViewport && clippedPills.length === 0 && overlaps.length === 0,
                viewport: { vw, vh },
                rowRect: { x: Math.round(rr.x), y: Math.round(rr.y), w: Math.round(rr.width), h: Math.round(rr.height), right: Math.round(rr.right), bottom: Math.round(rr.bottom) },
                inViewport,
                clippedPills,
                overlaps,
            };
        }"""
    )
    print(f"[qa] MOB weather layout: {weather_layout}", file=sys.stderr, flush=True)
    page.screenshot(path=str(artifacts_dir / "mob_title.png"), timeout=90000)

    # Select AI Race from the mobile Title Screen and launch straight into Race
    page.click('[data-title-mode="race"]')
    page.wait_for_timeout(200)
    page.click('#title-quick-race-btn')
    mob_race_stats = read_render_stats(page, settle_ms=1400, raf_frames=2)
    print(f"[qa] MOB apex_gp race: {mob_race_stats}", file=sys.stderr, flush=True)

    # Set Rain weather & capture screenshot
    has_set_weather = page.evaluate("() => typeof window.__apexSetWeather === 'function'")
    if has_set_weather:
        page.evaluate("() => window.__apexSetWeather('rain')")
        mob_race_rain_stats = read_render_stats(page, settle_ms=400, raf_frames=2)
    else:
        mob_race_rain_stats = mob_race_stats
    print(f"[qa] MOB rain stats: {mob_race_rain_stats}", file=sys.stderr, flush=True)
    page.screenshot(path=str(artifacts_dir / "mob_race_rain.png"), timeout=90000)

    # Verify Mobile Pause & Gear button sizes >= 44x44 and tappability
    buttons_check = page.evaluate(
        """() => {
            const pauseBtn = document.getElementById('hud-mobile-pause-btn');
            const moreBtn = document.getElementById('hud-mobile-more-btn');
            const info = (el) => {
                if (!el) return null;
                const r = el.getBoundingClientRect();
                return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width * 10) / 10, height: Math.round(r.height * 10) / 10 };
            };
            const p = info(pauseBtn);
            const m = info(moreBtn);
            return {
                pauseBtn: p,
                moreBtn: m,
                pauseSizeOk: Boolean(p && p.width >= 44 && p.height >= 44),
                moreSizeOk: Boolean(m && m.width >= 44 && m.height >= 44),
            };
        }"""
    )

    # Tap Gear button -> verify menu opens and stays open after 600ms
    gear_menu_check = {"ok": False}
    if buttons_check["moreBtn"]:
        page.locator("#hud-mobile-more-btn").tap()
        page.wait_for_timeout(150)
        opened_immediate = page.evaluate(
            "() => { const bd = document.getElementById('hud-mobile-menu-backdrop'); return Boolean(bd && !bd.classList.contains('hidden')); }"
        )
        page.wait_for_timeout(600)
        stayed_open = page.evaluate(
            "() => { const bd = document.getElementById('hud-mobile-menu-backdrop'); return Boolean(bd && !bd.classList.contains('hidden')); }"
        )
        gear_menu_check = {
            "ok": opened_immediate and stayed_open,
            "opened_immediate": opened_immediate,
            "stayed_open_600ms": stayed_open,
        }
        # Close menu cleanly via its close button before tapping pause
        if stayed_open:
            if page.locator("#hud-mobile-menu-close").count() > 0:
                page.locator("#hud-mobile-menu-close").tap()
            else:
                page.locator("#hud-mobile-menu-backdrop").tap(position={"x": 10, "y": 10})
            page.wait_for_timeout(350)

    # Tap Pause button -> verify Escape fires
    pause_escape_check = {"ok": False}
    if buttons_check["pauseBtn"]:
        page.evaluate(
            """() => {
                window.__qaEscEvents = 0;
                window.__qaOrigPressOnce = window.ApexTouchInput && window.ApexTouchInput.pressOnce;
                window.__qaEscListener = (e) => { if (e.key === 'Escape' || e.code === 'Escape') window.__qaEscEvents++; };
                window.addEventListener('keydown', window.__qaEscListener, true);
                if (window.ApexTouchInput && typeof window.ApexTouchInput.pressOnce === 'function') {
                    window.ApexTouchInput.pressOnce = function(code) {
                        if (code === 'Escape') window.__qaEscEvents++;
                        return window.__qaOrigPressOnce.apply(this, arguments);
                    };
                }
            }"""
        )
        page.wait_for_timeout(360)  # clear 320ms debounce
        page.locator("#hud-mobile-pause-btn").tap()
        page.wait_for_timeout(250)
        esc_info = page.evaluate(
            """() => {
                const count = window.__qaEscEvents || 0;
                const escModal = document.querySelector('#pause-overlay:not(.hidden), #esc-menu:not(.hidden), #garage-overlay:not(.hidden), #hud-pit-modal:not(.hidden)');
                if (window.__qaEscListener) window.removeEventListener('keydown', window.__qaEscListener, true);
                if (window.ApexTouchInput && window.__qaOrigPressOnce) window.ApexTouchInput.pressOnce = window.__qaOrigPressOnce;
                return { escCount: count, triggeredUi: escModal ? escModal.id : null };
            }"""
        )
        pause_escape_check = {
            "ok": esc_info["escCount"] >= 1,
            **esc_info,
        }

    ctx.close()

    return {
        "drift_gauge": drift_gauge,
        "weather_dom": weather_dom,
        "weather_layout": weather_layout,
        "stats": {
            "race_apex_gp": mob_race_stats,
            "race_rain": mob_race_rain_stats,
        },
        "buttons": buttons_check,
        "gear_menu_tap": gear_menu_check,
        "pause_escape_tap": pause_escape_check,
        "page_errors": page_errors,
        "console_errors": console_errors,
        "console_errors_non_net": console_errors_non_net,
    }


def main():
    parser = argparse.ArgumentParser(description="APEX CIRCUIT QA Benchmark")
    parser.add_argument("--pc-root", type=Path, default=DEFAULT_PC_ROOT)
    parser.add_argument("--mob-root", type=Path, default=DEFAULT_MOB_ROOT)
    parser.add_argument("--baseline", type=Path, default=DEFAULT_ARTIFACTS / "baseline.json")
    parser.add_argument("--out", type=Path, default=DEFAULT_ARTIFACTS / "qa-scorecard.json")
    parser.add_argument("--artifacts-dir", type=Path, default=DEFAULT_ARTIFACTS)
    parser.add_argument("--skip-sync", action="store_true")
    parser.add_argument(
        "--min-drawcall-reduction",
        type=float,
        default=None,
        help="Optional threshold %% reduction in PC race draw calls vs baseline",
    )
    args = parser.parse_args()

    args.artifacts_dir.mkdir(parents=True, exist_ok=True)

    static_res = run_static_checks(args.pc_root, args.mob_root, skip_sync=args.skip_sync)

    handler = make_dual_handler(args.pc_root, args.mob_root)
    server = QuietTCPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    t = threading.Thread(target=server.serve_forever, daemon=True)
    t.start()
    base_url = f"http://127.0.0.1:{port}"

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
            pc_res = run_pc_checks(browser, base_url, args.artifacts_dir)
            mob_res = run_mobile_checks(browser, base_url, args.artifacts_dir)
            browser.close()
    finally:
        server.shutdown()

    baseline_cmp = {"baseline_loaded": False}
    if args.baseline.exists():
        base = json.loads(args.baseline.read_text())
        b_garage = base.get("pc_garage") or {}
        b_apex = base.get("pc_race_apex_gp_6cars") or {}
        b_seoul = base.get("pc_race_seoul_downtown_6cars") or {}
        c_garage = pc_res["stats"].get("garage") or {}
        c_apex = pc_res["stats"].get("race_apex_gp") or {}
        c_seoul = pc_res["stats"].get("race_seoul_downtown") or {}
        baseline_cmp = {
            "baseline_loaded": True,
            "baseline_commit": base.get("commit"),
            "garage_calls": {"baseline": b_garage.get("calls"), "current": c_garage.get("calls"), "reduction_pct": pct_reduction(b_garage.get("calls"), c_garage.get("calls"))},
            "race_apex_gp_calls": {"baseline": b_apex.get("calls"), "current": c_apex.get("calls"), "reduction_pct": pct_reduction(b_apex.get("calls"), c_apex.get("calls"))},
            "race_seoul_calls": {"baseline": b_seoul.get("calls"), "current": c_seoul.get("calls"), "reduction_pct": pct_reduction(b_seoul.get("calls"), c_seoul.get("calls"))},
            "race_apex_gp_triangles": {"baseline": b_apex.get("triangles"), "current": c_apex.get("triangles"), "reduction_pct": pct_reduction(b_apex.get("triangles"), c_apex.get("triangles"))},
            "race_apex_gp_geometries": {"baseline": b_apex.get("geometries"), "current": c_apex.get("geometries"), "delta": (c_apex.get("geometries", 0) - b_apex.get("geometries", 0)) if b_apex.get("geometries") is not None and c_apex.get("geometries") is not None else None},
        }

    drawcall_threshold_ok = True
    if args.min_drawcall_reduction is not None:
        red = (baseline_cmp.get("race_apex_gp_calls") or {}).get("reduction_pct")
        drawcall_threshold_ok = red is not None and red >= args.min_drawcall_reduction

    checks = {
        "js_syntax": static_res["syntax_ok"],
        "core_sync": True if args.skip_sync else bool(static_res["core_sync"]["ok"]),
        "pc_globals": all(pc_res["globals"].values()),
        "pc_weather_dom": pc_res["weather_dom"]["ok"],
        "pc_drift_gauge": pc_res["drift_gauge"]["ok"],
        "pc_weather_presets": pc_res["weather_presets"]["ok"],
        "pc_time_attack_lock": pc_res["time_attack_lock"]["ok"],
        "pc_standings_reuse_and_xss": pc_res["standings_reuse_and_xss"]["ok"],
        "pc_memory_leak": pc_res["memory_leak_check"]["ok"],
        "pc_zero_page_errors": len(pc_res["page_errors"]) == 0,
        "pc_zero_console_errors": len(pc_res["console_errors_non_net"]) == 0,
        "mob_drift_gauge": mob_res["drift_gauge"]["ok"],
        "mob_weather_dom": mob_res["weather_dom"]["ok"],
        "mob_weather_layout": mob_res["weather_layout"]["ok"],
        "mob_pause_more_size": mob_res["buttons"]["pauseSizeOk"] and mob_res["buttons"]["moreSizeOk"],
        "mob_gear_menu_tap": mob_res["gear_menu_tap"]["ok"],
        "mob_pause_escape_tap": mob_res["pause_escape_tap"]["ok"],
        "mob_zero_page_errors": len(mob_res["page_errors"]) == 0,
        "mob_zero_console_errors": len(mob_res["console_errors_non_net"]) == 0,
        "drawcall_threshold": drawcall_threshold_ok,
    }

    scorecard = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "overall_pass": all(checks.values()),
        "checks": checks,
        "static": static_res,
        "baseline_comparison": baseline_cmp,
        "pc": pc_res,
        "mobile": mob_res,
        "screenshots": [
            str(args.artifacts_dir / name)
            for name in [
                "pc_garage.png",
                "pc_race_rain.png",
                "pc_race_night.png",
                "mob_title.png",
                "mob_race_rain.png",
            ]
        ],
    }

    args.out.write_text(json.dumps(scorecard, indent=2, ensure_ascii=False))
    print(json.dumps(scorecard, indent=2, ensure_ascii=False))
    sys.exit(0 if scorecard["overall_pass"] else 1)


if __name__ == "__main__":
    main()
