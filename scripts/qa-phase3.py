#!/usr/bin/env python3
"""Reusable Phase 3 Independent QA Verifier for APEX CIRCUIT (PC & Mobile).

Verifies all Phase 3 deliverables end-to-end:
1. Static checks:
   - `node scripts/sync-core.mjs --check` (unless --skip-sync)
   - `node --check` on ALL PC/Mobile JS files plus `leaderboard-server/server.js`
2. Real HTTP Ghost Server End-to-End Test (`APEX_MOCK_DB=1`):
   - Spawns `APEX_MOCK_DB=1 PORT=<free> node leaderboard-server/server.js` and waits
     for `GET /api/health` -> HTTP 200.
   - Verifies `GET /api/ghost?trackId=apex_gp&group=all` initially returns
     `{ ok: true, ghost: null }`.
   - Verifies valid `POST /api/ghost` (60 stride-6 samples, t=0..60000, lapTime=60.0)
     returns `{ ok: true, updatedAll: true, updatedGroup: true }`.
   - Verifies slower `POST /api/ghost` (lapTime=65.0) returns
     `{ ok: true, updatedAll: false, updatedGroup: false }`.
   - Verifies invalid payloads (non-monotonic `tMs`, stride != 6) return HTTP 400.
   - Verifies faster `POST /api/ghost` (lapTime=55.0, nickname='GLOBAL_ACE',
     carId='gtr') returns `{ ok: true, updatedAll: true, updatedGroup: true }`.
   - Verifies `GET /api/ghost?trackId=apex_gp&group=all` returns `GLOBAL_ACE`
     (`lapTime=55.0`, `sampleCount=60`), and `group=extreme` matches too.
3. Playwright PC (`1280x720`, `?view=pc`) + Local Ghost Server Test:
   - Injects `window.APEX_LEADERBOARD_API = http://127.0.0.1:<server_port>` via
     `add_init_script`.
   - Selects Time Attack, toggles `#ta-ghost-toggle-btn` to `'global'`, starts
     Time Attack on `apex_gp`, waits for async fetch, asserts
     `window.__apexPhase3State().hasGlobalGhost === true` and `#hud-ghost-badge`
     contains `'GLOBAL_ACE'`.
   - Captures `.qa-artifacts/p3_pc_global_ghost.png`.
4. Playwright PC (`1280x720`) + Mobile (`844x390`, `has_touch=True`, `is_mobile=True`)
   MP 2.0 UI & XSS Safety Tests:
   - Exercises `window.__apexInjectMpTest(...)`:
     - `#hud-mp-ping-badge` displays `good` / `fair` / `poor` classes, distinct
       colors, and ms text.
     - `#hud-mp-chat-toggle` opens `#hud-mp-chat-bar`; clicking `.mp-qchat-btn`
       triggers quick chat and closes the bar.
     - Injects XSS payload `{ senderName: '<img src=x onerror=window.__xss3=1>',
       text: '<b>hi</b>', type: 'chat' }` and asserts `window.__xss3` is
       `undefined`, zero `<img>`/`<b>` inside `#hud-mp-chat-feed`, and literal
       text is rendered.
     - Shows `#mp-spectate-bar` and checks PC & Mobile (`844x390`) layout for
       ZERO overlap with Pause/Gear (`>=44x44px`), `시점`/`복귀`, `#hud-aero-status`,
       radar, `#hud-widget-standings`, `#hud-widget-unified`, `.rm-quick-rail`,
       and touch pad controls.
   - Captures `.qa-artifacts/p3_pc_mp2.png` and `.qa-artifacts/p3_mob_mp2.png`.
   - Asserts 0 `pageerror` and 0 non-network console errors across PC & Mobile.
   - Cleanly terminates the spawned mock leaderboard server in `finally`.
"""

import argparse
import http.server
import json
import mimetypes
import os
import socket
import socketserver
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_PC_ROOT = REPO_ROOT / "apex-circuit" / "apex-circuit"
DEFAULT_MOB_ROOT = (
    REPO_ROOT / "모바일 에이팩스 서킷" / "app" / "src" / "main" / "assets" / "www"
)
DEFAULT_SERVER_JS = REPO_ROOT / "leaderboard-server" / "server.js"
DEFAULT_ARTIFACTS = REPO_ROOT / ".qa-artifacts"

XSS_SENDER = "<img src=x onerror=window.__xss3=1>"
XSS_TEXT = "<b>hi</b>"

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


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def http_json(method: str, url: str, payload=None, timeout: float = 5.0):
    data = None
    headers = {}
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            try:
                body = json.loads(raw)
            except json.JSONDecodeError:
                body = raw
            return int(resp.status), body
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="replace")
        try:
            body = json.loads(raw)
        except json.JSONDecodeError:
            body = raw
        return int(err.code), body


def start_mock_ghost_server(server_js: Path):
    port = find_free_port()
    base_url = f"http://127.0.0.1:{port}"
    env = os.environ.copy()
    env["APEX_MOCK_DB"] = "1"
    env["PORT"] = str(port)
    proc = subprocess.Popen(
        ["node", str(server_js)],
        cwd=str(server_js.parent),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    logs = []

    def drain():
        try:
            assert proc.stdout is not None
            for line in proc.stdout:
                logs.append(line.rstrip())
                if len(logs) > 200:
                    del logs[:50]
        except Exception:
            pass

    threading.Thread(target=drain, daemon=True).start()

    deadline = time.time() + 10.0
    last_err = None
    while time.time() < deadline:
        if proc.poll() is not None:
            raise RuntimeError(
                f"Mock ghost server exited early (code={proc.returncode}): "
                + " | ".join(logs[-10:])
            )
        try:
            status, body = http_json("GET", f"{base_url}/api/health", timeout=1.0)
            if status == 200 and isinstance(body, dict) and body.get("ok"):
                return proc, base_url, logs
        except Exception as exc:
            last_err = str(exc)
        time.sleep(0.15)

    stop_mock_ghost_server(proc)
    raise RuntimeError(
        f"Mock ghost server did not become healthy within 10s (last_err={last_err}): "
        + " | ".join(logs[-10:])
    )


def stop_mock_ghost_server(proc):
    if proc is None:
        return
    try:
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait(timeout=5)
    except Exception:
        pass


def make_compact_samples(count: int = 60, duration_ms: int = 60000):
    samples = []
    denom = max(1, count - 1)
    for i in range(count):
        t_ms = round(duration_ms * i / denom)
        x_cm = round(i * 150)
        y_cm = 0
        z_cm = round(i * 800)
        h_mrad = round((i % 12) * 10)
        st_mrad = round(((i % 5) - 2) * 15)
        samples.extend([t_ms, x_cm, y_cm, z_cm, h_mrad, st_mrad])
    return samples


def run_ghost_server_tests(ghost_base_url: str):
    results = {}

    # 1) Initial GET returns ghost: null
    st, body = http_json("GET", f"{ghost_base_url}/api/ghost?trackId=apex_gp&group=all")
    results["initial_get"] = {
        "ok": st == 200 and isinstance(body, dict) and body.get("ok") is True and body.get("ghost") is None,
        "status": st,
        "body": body,
    }

    # 2) Valid initial POST (60 samples, t=0..60000, lapTime=60.0)
    samples_60 = make_compact_samples(60, 60000)
    st, body = http_json(
        "POST",
        f"{ghost_base_url}/api/ghost",
        {
            "playerId": "qa_ghost_tester_01",
            "nickname": "BASELINE_60",
            "trackId": "apex_gp",
            "carId": "gtr",
            "lapTime": 60.0,
            "formatVersion": 1,
            "samples": samples_60,
        },
    )
    results["post_initial"] = {
        "ok": (
            st == 200
            and isinstance(body, dict)
            and body.get("ok") is True
            and body.get("updatedAll") is True
            and body.get("updatedGroup") is True
        ),
        "status": st,
        "body": body,
    }

    # 3) Slower POST (lapTime=65.0) must NOT overwrite
    samples_65 = make_compact_samples(60, 65000)
    st, body = http_json(
        "POST",
        f"{ghost_base_url}/api/ghost",
        {
            "playerId": "qa_ghost_tester_02",
            "nickname": "SLOWER_65",
            "trackId": "apex_gp",
            "carId": "gtr",
            "lapTime": 65.0,
            "formatVersion": 1,
            "samples": samples_65,
        },
    )
    results["post_slower_rejected"] = {
        "ok": (
            st == 200
            and isinstance(body, dict)
            and body.get("ok") is True
            and body.get("updatedAll") is False
            and body.get("updatedGroup") is False
        ),
        "status": st,
        "body": body,
    }

    # 4a) Invalid payload: non-monotonic tMs -> HTTP 400
    bad_mono = make_compact_samples(60, 52000)
    bad_mono[12] = bad_mono[6] - 10  # sample 2 tMs < sample 1 tMs
    st, body = http_json(
        "POST",
        f"{ghost_base_url}/api/ghost",
        {
            "playerId": "qa_ghost_bad_01",
            "nickname": "BAD_MONO",
            "trackId": "apex_gp",
            "carId": "gtr",
            "lapTime": 52.0,
            "formatVersion": 1,
            "samples": bad_mono,
        },
    )
    results["post_invalid_monotonic"] = {
        "ok": st == 400,
        "status": st,
        "body": body,
    }

    # 4b) Invalid payload: stride != 6 -> HTTP 400
    bad_stride = make_compact_samples(60, 52000)[:-1]
    st, body = http_json(
        "POST",
        f"{ghost_base_url}/api/ghost",
        {
            "playerId": "qa_ghost_bad_02",
            "nickname": "BAD_STRIDE",
            "trackId": "apex_gp",
            "carId": "gtr",
            "lapTime": 52.0,
            "formatVersion": 1,
            "samples": bad_stride,
        },
    )
    results["post_invalid_stride"] = {
        "ok": st == 400,
        "status": st,
        "body": body,
    }

    # 5) Faster POST (lapTime=55.0, nickname='GLOBAL_ACE', carId='gtr') replaces
    samples_55 = make_compact_samples(60, 55000)
    st, body = http_json(
        "POST",
        f"{ghost_base_url}/api/ghost",
        {
            "playerId": "qa_ghost_tester_03",
            "nickname": "GLOBAL_ACE",
            "trackId": "apex_gp",
            "carId": "gtr",
            "lapTime": 55.0,
            "formatVersion": 1,
            "samples": samples_55,
        },
    )
    results["post_faster_replace"] = {
        "ok": (
            st == 200
            and isinstance(body, dict)
            and body.get("ok") is True
            and body.get("updatedAll") is True
            and body.get("updatedGroup") is True
        ),
        "status": st,
        "body": body,
    }

    # 6) Final GET group=all returns GLOBAL_ACE (55.0s, 60 samples)
    st, body = http_json("GET", f"{ghost_base_url}/api/ghost?trackId=apex_gp&group=all")
    ghost_all = body.get("ghost") if isinstance(body, dict) else None
    results["final_get_all"] = {
        "ok": (
            st == 200
            and isinstance(body, dict)
            and body.get("ok") is True
            and isinstance(ghost_all, dict)
            and ghost_all.get("nickname") == "GLOBAL_ACE"
            and ghost_all.get("carId") == "gtr"
            and abs(float(ghost_all.get("lapTime", -1)) - 55.0) < 1e-6
            and ghost_all.get("sampleCount") == 60
            and isinstance(ghost_all.get("samples"), list)
            and len(ghost_all["samples"]) == 360
        ),
        "status": st,
        "summary": (
            {
                "nickname": ghost_all.get("nickname"),
                "carId": ghost_all.get("carId"),
                "group": ghost_all.get("group"),
                "lapTime": ghost_all.get("lapTime"),
                "sampleCount": ghost_all.get("sampleCount"),
                "samplesLen": len(ghost_all.get("samples", [])),
            }
            if isinstance(ghost_all, dict)
            else body
        ),
    }

    # 7) Bonus check: group=extreme also has GLOBAL_ACE
    st, body = http_json("GET", f"{ghost_base_url}/api/ghost?trackId=apex_gp&group=extreme")
    ghost_ext = body.get("ghost") if isinstance(body, dict) else None
    results["final_get_extreme"] = {
        "ok": (
            st == 200
            and isinstance(body, dict)
            and body.get("ok") is True
            and isinstance(ghost_ext, dict)
            and ghost_ext.get("nickname") == "GLOBAL_ACE"
            and abs(float(ghost_ext.get("lapTime", -1)) - 55.0) < 1e-6
            and ghost_ext.get("sampleCount") == 60
        ),
        "status": st,
        "summary": (
            {
                "nickname": ghost_ext.get("nickname"),
                "carId": ghost_ext.get("carId"),
                "group": ghost_ext.get("group"),
                "lapTime": ghost_ext.get("lapTime"),
                "sampleCount": ghost_ext.get("sampleCount"),
            }
            if isinstance(ghost_ext, dict)
            else body
        ),
    }

    results["ok"] = all(v["ok"] for k, v in results.items() if isinstance(v, dict))
    return results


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


def install_external_route_stub(page, base_url: str, ghost_base_url: str = ""):
    def handle_route(route):
        url = route.request.url
        if (
            url.startswith(base_url)
            or (ghost_base_url and url.startswith(ghost_base_url))
            or url.startswith("data:")
            or url.startswith("blob:")
        ):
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


def load_seeded_save_script(pc_root: Path):
    save_path = pc_root / "assets" / "apex_save.json"
    if not save_path.exists():
        return None
    raw = json.loads(save_path.read_text(encoding="utf-8"))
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


def run_static_checks(pc_root: Path, mob_root: Path, server_js: Path, skip_sync: bool = False):
    js_files = sorted(
        list((pc_root / "js").rglob("*.js"))
        + list((mob_root / "js").rglob("*.js"))
        + [server_js]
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
        "server_js_checked": server_js.exists(),
        "syntax_failures": syntax_failures,
        "syntax_ok": len(syntax_failures) == 0,
        "core_sync": sync_result,
    }


def rects_helper_js() -> str:
    return """
    function isElVisible(el) {
        if (!el) return false;
        if (el.classList && (el.classList.contains('hidden') || el.classList.contains('hud-extra-hidden'))) {
            return false;
        }
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) {
            return false;
        }
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
    }
    function rectIfVisible(sel) {
        const el = document.querySelector(sel);
        if (!isElVisible(el)) return null;
        return el.getBoundingClientRect();
    }
    function rectInfo(r) {
        if (!r) return null;
        return {
            x: Math.round(r.x), y: Math.round(r.y),
            w: Math.round(r.width), h: Math.round(r.height),
            right: Math.round(r.right), bottom: Math.round(r.bottom)
        };
    }
    function overlap(a, b, tol = 2) {
        if (!a || !b || a.width <= 0 || a.height <= 0 || b.width <= 0 || b.height <= 0) return null;
        const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        if (ix > tol && iy > tol) {
            return { ix: Math.round(ix), iy: Math.round(iy) };
        }
        return null;
    }
    function inViewport(r) {
        if (!r) return true;
        return r.left >= -2 && r.top >= -2 && r.right <= window.innerWidth + 2 && r.bottom <= window.innerHeight + 2;
    }
    """


def run_mp2_ui_xss_and_layout(page, mode_label: str, is_mobile: bool, screenshot_path: Path):
    has_inject = page.evaluate("() => typeof window.__apexInjectMpTest === 'function'")
    if not has_inject:
        return {
            "ok": False,
            "error": "window.__apexInjectMpTest is not defined",
        }

    # 1) Ping badge states: good / fair / poor
    ping_states = {}
    for qual, rtt in (("good", 32), ("fair", 95), ("poor", 215)):
        page.evaluate(
            "(arg) => window.__apexInjectMpTest(arg)",
            {"active": True, "rttMs": rtt, "quality": qual, "spectateVisible": False},
        )
        page.wait_for_timeout(120)
        info = page.evaluate(
            """(expected) => {
                const badge = document.getElementById('hud-mp-ping-badge');
                const txt = badge ? badge.querySelector('#hud-mp-ping-val') : null;
                const dot = badge ? badge.querySelector('.ping-dot') : null;
                const vis = Boolean(badge && !badge.classList.contains('hidden') && getComputedStyle(badge).display !== 'none' && badge.getBoundingClientRect().width > 0);
                const hasClass = Boolean(badge && badge.classList.contains(expected.qual));
                const textStr = txt ? txt.textContent.trim() : '';
                const textOk = textStr.includes(String(expected.rtt)) && textStr.toLowerCase().includes('ms');
                return {
                    ok: vis && hasClass && textOk,
                    visible: vis,
                    hasClass,
                    className: badge ? badge.className : '',
                    text: textStr,
                    badgeColor: badge ? getComputedStyle(badge).color : '',
                    badgeBorder: badge ? getComputedStyle(badge).borderColor : '',
                    dotBg: dot ? getComputedStyle(dot).backgroundColor : '',
                };
            }""",
            {"qual": qual, "rtt": rtt},
        )
        ping_states[qual] = info

    distinct_dot_colors = len(
        {
            (ping_states[q]["dotBg"], ping_states[q]["badgeColor"], ping_states[q]["badgeBorder"])
            for q in ("good", "fair", "poor")
        }
    )
    ping_ok = all(ping_states[q]["ok"] for q in ("good", "fair", "poor")) and distinct_dot_colors == 3

    # 2) Quick-chat toggle & preset button click
    quickchat_check = page.evaluate(
        """() => {
            const wrap = document.getElementById('hud-mp-quickchat');
            const toggle = document.getElementById('hud-mp-chat-toggle');
            const bar = document.getElementById('hud-mp-chat-bar');
            const btn = document.querySelector('.mp-qchat-btn');
            if (!wrap || !toggle || !bar || !btn) {
                return { ok: false, exists: { wrap: !!wrap, toggle: !!toggle, bar: !!bar, btn: !!btn } };
            }
            const wrapVisible = !wrap.classList.contains('hidden') && getComputedStyle(wrap).display !== 'none';
            const wasHidden = bar.classList.contains('hidden');
            toggle.click();
            const opened = !bar.classList.contains('hidden');
            const btnCount = document.querySelectorAll('.mp-qchat-btn').length;
            btn.click();
            const closedAfterClick = bar.classList.contains('hidden');
            return {
                ok: wrapVisible && wasHidden && opened && btnCount === 6 && closedAfterClick,
                wrapVisible,
                wasHidden,
                opened,
                btnCount,
                closedAfterClick,
            };
        }"""
    )

    # 3) XSS payload injection + Spectate bar activation (right before screenshot so 5s chat auto-remove doesn't fire)
    spectate_label = "👁️ 관전: GLOBAL_ACE"
    page.evaluate(
        """() => { delete window.__xss3; }"""
    )
    page.evaluate(
        "(arg) => window.__apexInjectMpTest(arg)",
        {
            "active": True,
            "rttMs": 42,
            "quality": "good",
            "chatMessage": {
                "senderName": XSS_SENDER,
                "text": XSS_TEXT,
                "type": "chat",
            },
            "spectateVisible": True,
            "spectateLabel": spectate_label,
        },
    )
    page.wait_for_timeout(150)

    xss_check = page.evaluate(
        """(payload) => {
            const feed = document.getElementById('hud-mp-chat-feed');
            const xssGlobal = window.__xss3;
            const imgs = feed ? feed.querySelectorAll('img').length : -1;
            const bolds = feed ? feed.querySelectorAll('b').length : -1;
            const scripts = feed ? feed.querySelectorAll('script').length : -1;
            const text = feed ? feed.textContent : '';
            const hasLiteralSender = text.includes(payload.sender);
            const hasLiteralText = text.includes(payload.text);
            const p3State = typeof window.__apexPhase3State === 'function' ? window.__apexPhase3State() : null;
            return {
                ok: Boolean(
                    feed &&
                    xssGlobal === undefined &&
                    imgs === 0 &&
                    bolds === 0 &&
                    scripts === 0 &&
                    hasLiteralSender &&
                    hasLiteralText
                ),
                xssTriggered: xssGlobal !== undefined,
                imgs,
                bolds,
                scripts,
                hasLiteralSender,
                hasLiteralText,
                feedText: text,
                chatFeedCount: p3State ? p3State.chatFeedCount : null,
            };
        }""",
        {"sender": XSS_SENDER, "text": XSS_TEXT},
    )

    spectate_check = page.evaluate(
        """(expectedLabel) => {
            const bar = document.getElementById('mp-spectate-bar');
            const lbl = document.getElementById('mp-spec-label');
            const vis = Boolean(
                bar &&
                !bar.classList.contains('hidden') &&
                getComputedStyle(bar).display !== 'none' &&
                bar.getBoundingClientRect().width > 0
            );
            const labelText = lbl ? lbl.textContent.trim() : '';
            return {
                ok: vis && labelText.includes('GLOBAL_ACE'),
                visible: vis,
                labelText,
                expectedLabel,
            };
        }""",
        spectate_label,
    )

    # 4) Layout & overlap audit
    layout_check = page.evaluate(
        """(isMobile) => {"""
        + rects_helper_js()
        + """
            const p3Selectors = {
                ping: '#hud-mp-ping-badge',
                chatToggle: '#hud-mp-chat-toggle',
                chatFeed: '#hud-mp-chat-feed',
                spectateBar: '#mp-spectate-bar',
            };
            const existingSelectors = isMobile
                ? {
                    pauseBtn: '#hud-mobile-pause-btn',
                    moreBtn: '#hud-mobile-more-btn',
                    camBtn: '#hud-btn-cam',
                    resetBtn: '#hud-mobile-reset-btn',
                    aeroStatus: '#hud-aero-status',
                    radar: '#hud-widget-navmap',
                    standings: '#hud-widget-standings',
                    unified: '#hud-widget-unified',
                    padSteer: '.wtpad-steer',
                    padBrake: '.wtpad-brake',
                    padThrottle: '.wtpad-throttle',
                    padHandbrake: '.wtpad-handbrake',
                }
                : {
                    unified: '#hud-widget-unified',
                    standings: '#hud-widget-standings',
                    radar: '#hud-widget-navmap',
                    aeroStatus: '#hud-aero-status',
                    quickRail: '.rm-quick-rail',
                    minimap: '#hud-widget-minimap',
                };

            const p3Rects = {};
            const p3Infos = {};
            const outOfViewport = {};
            for (const [k, sel] of Object.entries(p3Selectors)) {
                const r = rectIfVisible(sel);
                p3Rects[k] = r;
                p3Infos[k] = rectInfo(r);
                if (r && !inViewport(r)) {
                    outOfViewport[k] = rectInfo(r);
                }
            }

            const existingRects = {};
            const existingInfos = {};
            for (const [k, sel] of Object.entries(existingSelectors)) {
                const r = rectIfVisible(sel);
                existingRects[k] = r;
                existingInfos[k] = rectInfo(r);
            }

            const overlaps = [];
            // Phase 3 vs Existing
            for (const [pk, pr] of Object.entries(p3Rects)) {
                if (!pr) continue;
                for (const [ek, er] of Object.entries(existingRects)) {
                    if (!er) continue;
                    const ov = overlap(pr, er, 2);
                    if (ov) {
                        overlaps.push({ pair: `${pk} vs ${ek}`, ...ov, a: rectInfo(pr), b: rectInfo(er) });
                    }
                }
            }
            // Phase 3 vs Phase 3
            const p3Keys = Object.keys(p3Rects);
            for (let i = 0; i < p3Keys.length; i++) {
                for (let j = i + 1; j < p3Keys.length; j++) {
                    const aKey = p3Keys[i];
                    const bKey = p3Keys[j];
                    const ov = overlap(p3Rects[aKey], p3Rects[bKey], 2);
                    if (ov) {
                        overlaps.push({ pair: `${aKey} vs ${bKey}`, ...ov, a: rectInfo(p3Rects[aKey]), b: rectInfo(p3Rects[bKey]) });
                    }
                }
            }

            let pauseMoreSizeOk = true;
            let pauseMoreSizes = null;
            if (isMobile) {
                const pr = existingRects.pauseBtn;
                const mr = existingRects.moreBtn;
                const pOk = Boolean(pr && pr.width >= 44 && pr.height >= 44);
                const mOk = Boolean(mr && mr.width >= 44 && mr.height >= 44);
                pauseMoreSizeOk = pOk && mOk;
                pauseMoreSizes = { pauseOk: pOk, moreOk: mOk, pause: rectInfo(pr), more: rectInfo(mr) };
            }

            const requiredVisible = Boolean(p3Rects.ping && p3Rects.chatToggle && p3Rects.spectateBar);
            return {
                ok: requiredVisible && overlaps.length === 0 && Object.keys(outOfViewport).length === 0 && pauseMoreSizeOk,
                viewport: { w: window.innerWidth, h: window.innerHeight },
                requiredVisible,
                p3Rects: p3Infos,
                existingRects: existingInfos,
                outOfViewport,
                overlaps,
                pauseMoreSizeOk,
                pauseMoreSizes,
            };
        }""",
        is_mobile,
    )

    if is_mobile:
        page.evaluate(
            """(arg) => {
                const feed = document.getElementById('hud-mp-chat-feed');
                if (feed) feed.replaceChildren();
                window.__apexInjectMpTest(arg);
            }""",
            {
                "active": True,
                "rttMs": 42,
                "quality": "good",
                "chatMessage": {
                    "senderName": XSS_SENDER,
                    "text": XSS_TEXT,
                    "type": "chat",
                },
                "spectateVisible": True,
                "spectateLabel": spectate_label,
            },
        )
    page.screenshot(path=str(screenshot_path), timeout=90000)

    print(
        f"[qa-p3] {mode_label} ping={ping_ok} (distinctColors={distinct_dot_colors}) "
        f"qchat={quickchat_check['ok']} xss={xss_check['ok']} "
        f"spectate={spectate_check['ok']} layout={layout_check['ok']} "
        f"overlaps={len(layout_check.get('overlaps', []))}",
        file=sys.stderr,
        flush=True,
    )

    return {
        "ok": (
            ping_ok
            and quickchat_check["ok"]
            and xss_check["ok"]
            and spectate_check["ok"]
            and layout_check["ok"]
        ),
        "ping": {"ok": ping_ok, "distinct_colors": distinct_dot_colors, "states": ping_states},
        "quickchat": quickchat_check,
        "xss": xss_check,
        "spectate": spectate_check,
        "layout": layout_check,
        "screenshot": str(screenshot_path.relative_to(REPO_ROOT)),
    }


def run_pc_checks(browser, base_url: str, ghost_base_url: str, pc_root: Path, artifacts_dir: Path):
    page_errors = []
    console_errors = []
    console_errors_non_net = []

    ctx = browser.new_context(viewport={"width": 1280, "height": 720})
    page = ctx.new_page()
    install_external_route_stub(page, base_url, ghost_base_url)

    seed_script = load_seeded_save_script(pc_root)
    if seed_script:
        page.add_init_script(seed_script)
    page.add_init_script(
        f"""
        window.APEX_LEADERBOARD_API = {json.dumps(ghost_base_url)};
        try {{ localStorage.removeItem('apex_circuit_ghost_source_v1'); }} catch (e) {{}}
        """
    )

    page.on("pageerror", lambda err: page_errors.append(str(err)))

    def on_console(msg):
        if msg.type == "error":
            console_errors.append(msg.text)
            if not is_external_network_noise(msg.text):
                console_errors_non_net.append(msg.text)

    page.on("console", on_console)

    print("[qa-p3] PC loading (1280x720, ?view=pc)...", file=sys.stderr, flush=True)
    page.goto(f"{base_url}/?view=pc", wait_until="domcontentloaded", timeout=45000)
    page.wait_for_selector("#enter-garage-btn", timeout=20000)
    dismiss_nickname_modal(page)
    wait_raf(page, 4)

    # 1) Switch to Time Attack, toggle #ta-ghost-toggle-btn to 'global', start apex_gp
    page.click('[data-title-mode="time_attack"]')
    page.wait_for_timeout(300)

    toggle_state = page.evaluate(
        """() => {
            const btn = document.getElementById('ta-ghost-toggle-btn');
            const stBefore = typeof window.__apexPhase3State === 'function' ? window.__apexPhase3State() : null;
            if (!btn) return { ok: false, exists: false, stBefore };
            const visible = !btn.classList.contains('hidden') && getComputedStyle(btn).display !== 'none';
            const beforeSrc = stBefore ? stBefore.ghostSource : null;
            if (beforeSrc !== 'global') {
                btn.click();
            }
            const stAfter = typeof window.__apexPhase3State === 'function' ? window.__apexPhase3State() : null;
            return {
                ok: Boolean(visible && stAfter && stAfter.ghostSource === 'global'),
                exists: true,
                visible,
                beforeSrc,
                afterSrc: stAfter ? stAfter.ghostSource : null,
                btnText: btn.textContent.trim(),
                isGlobalClass: btn.classList.contains('is-global'),
            };
        }"""
    )
    print(f"[qa-p3] PC TA ghost toggle: {toggle_state}", file=sys.stderr, flush=True)

    # Select apex_gp in title map panel and launch Time Attack
    if page.locator('#title-track-cat-tabs [data-track-cat="circuit"]').count() > 0:
        page.click('#title-track-cat-tabs [data-track-cat="circuit"]')
        page.wait_for_timeout(150)
    if page.locator('#title-track-list [data-track-id="apex_gp"]').count() > 0:
        page.click('#title-track-list [data-track-id="apex_gp"]')
        page.wait_for_timeout(250)
    if page.locator("#title-map-go-btn").is_visible():
        page.click("#title-map-go-btn")
    else:
        page.click("#enter-garage-btn")
        page.wait_for_selector("#garage-overlay:not(.hidden)", timeout=15000)
        page.wait_for_timeout(300)
        page.click('[data-mode="time_attack"]')
        page.wait_for_timeout(200)
        page.click('#garage-track-cat-tabs [data-track-cat="circuit"]')
        page.wait_for_timeout(150)
        page.wait_for_selector('#track-list [data-track-id="apex_gp"]', timeout=10000)
        page.click('#track-list [data-track-id="apex_gp"]')
        page.wait_for_timeout(250)
        page.click("#start-race-btn")

    page.wait_for_timeout(1000)
    wait_raf(page, 4)

    # Wait for async global ghost fetch to populate state and badge
    try:
        page.wait_for_function(
            """() => {
                if (typeof window.__apexPhase3State !== 'function') return false;
                const st = window.__apexPhase3State();
                const badge = document.getElementById('hud-ghost-badge');
                return Boolean(st && st.hasGlobalGhost === true && badge && badge.textContent.includes('GLOBAL_ACE'));
            }""",
            timeout=6000,
        )
    except Exception:
        pass

    global_ghost_check = page.evaluate(
        """() => {"""
        + rects_helper_js()
        + """
            const st = typeof window.__apexPhase3State === 'function' ? window.__apexPhase3State() : null;
            const badge = document.getElementById('hud-ghost-badge');
            const badgeVisible = isElVisible(badge);
            const badgeText = badge ? badge.textContent.trim() : '';
            const badgeHasAce = badgeText.includes('GLOBAL_ACE');
            const hasGlobal = Boolean(st && st.hasGlobalGhost === true);
            const badgeRect = badgeVisible ? badge.getBoundingClientRect() : null;
            const overlaps = [];
            if (badgeRect) {
                for (const [k, sel] of Object.entries({
                    unified: '#hud-widget-unified',
                    standings: '#hud-widget-standings',
                    radar: '#hud-widget-navmap',
                    quickRail: '.rm-quick-rail',
                })) {
                    const er = rectIfVisible(sel);
                    const ov = overlap(badgeRect, er, 2);
                    if (ov) overlaps.push({ pair: `ghostBadge vs ${k}`, ...ov });
                }
            }
            return {
                ok: hasGlobal && badgeVisible && badgeHasAce && overlaps.length === 0,
                phase3State: st,
                badgeExists: Boolean(badge),
                badgeVisible,
                badgeText,
                badgeHasAce,
                badgeRect: rectInfo(badgeRect),
                overlaps,
            };
        }"""
    )
    print(f"[qa-p3] PC global ghost check: {global_ghost_check}", file=sys.stderr, flush=True)
    pc_ghost_shot = artifacts_dir / "p3_pc_global_ghost.png"
    page.screenshot(path=str(pc_ghost_shot), timeout=90000)

    # 2) MP 2.0 UI, XSS Safety, Spectate Bar & Overlap checks on PC (1280x720)
    mp2_check = run_mp2_ui_xss_and_layout(
        page, "PC", False, artifacts_dir / "p3_pc_mp2.png"
    )

    ctx.close()

    ok = (
        toggle_state["ok"]
        and global_ghost_check["ok"]
        and mp2_check["ok"]
        and len(page_errors) == 0
        and len(console_errors_non_net) == 0
    )
    return {
        "ok": ok,
        "save_seeded": bool(seed_script),
        "ta_ghost_toggle": toggle_state,
        "global_ghost": global_ghost_check,
        "global_ghost_screenshot": str(pc_ghost_shot.relative_to(REPO_ROOT)),
        "mp2": mp2_check,
        "page_errors": page_errors,
        "console_errors": console_errors,
        "console_errors_non_net": console_errors_non_net,
    }


def run_mobile_checks(browser, base_url: str, ghost_base_url: str, artifacts_dir: Path):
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
    install_external_route_stub(page, base_url, ghost_base_url)
    page.add_init_script(f"window.APEX_LEADERBOARD_API = {json.dumps(ghost_base_url)};")

    page.on("pageerror", lambda err: page_errors.append(str(err)))

    def on_console(msg):
        if msg.type == "error":
            console_errors.append(msg.text)
            if not is_external_network_noise(msg.text):
                console_errors_non_net.append(msg.text)

    page.on("console", on_console)

    print("[qa-p3] Mobile loading (844x390, touch)...", file=sys.stderr, flush=True)
    page.goto(f"{base_url}/mobile/", wait_until="domcontentloaded", timeout=45000)
    page.wait_for_selector("#enter-garage-btn", timeout=20000)
    dismiss_nickname_modal(page)
    wait_raf(page, 4)

    # Enter Garage -> start rain race on apex_gp so #hud-aero-status (WET pill) is visible too
    page.click("#enter-garage-btn")
    page.wait_for_selector("#garage-overlay:not(.hidden)", timeout=15000)
    wait_raf(page, 3)
    if page.locator('#mobile-garage-tabs [data-gtab="track"]').count() > 0:
        page.click('#mobile-garage-tabs [data-gtab="track"]')
        page.wait_for_timeout(250)
    page.click('[data-mode="race"]')
    page.wait_for_timeout(150)
    if page.locator('#garage-weather-preset-row [data-weather-preset="rain"]').count() > 0:
        page.click('#garage-weather-preset-row [data-weather-preset="rain"]')
        page.wait_for_timeout(150)
    if page.locator('#garage-track-cat-tabs [data-track-cat="circuit"]').count() > 0:
        page.click('#garage-track-cat-tabs [data-track-cat="circuit"]')
        page.wait_for_timeout(150)
    page.wait_for_selector('#track-list [data-track-id="apex_gp"]', timeout=10000)
    page.click('#track-list [data-track-id="apex_gp"]')
    page.wait_for_timeout(250)
    page.click("#start-race-btn")
    page.wait_for_timeout(1400)
    wait_raf(page, 4)

    # Ensure rain active so #hud-aero-status WET pill is visible for overlap verification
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

    # Run MP 2.0 UI, XSS safety, Spectate bar & 844x390 overlap verification
    mp2_check = run_mp2_ui_xss_and_layout(
        page, "MOB", True, artifacts_dir / "p3_mob_mp2.png"
    )

    ctx.close()

    ok = (
        mp2_check["ok"]
        and len(page_errors) == 0
        and len(console_errors_non_net) == 0
    )
    return {
        "ok": ok,
        "mp2": mp2_check,
        "page_errors": page_errors,
        "console_errors": console_errors,
        "console_errors_non_net": console_errors_non_net,
    }


def main():
    parser = argparse.ArgumentParser(description="APEX CIRCUIT Phase 3 QA Verifier")
    parser.add_argument("--pc-root", type=Path, default=DEFAULT_PC_ROOT)
    parser.add_argument("--mob-root", type=Path, default=DEFAULT_MOB_ROOT)
    parser.add_argument("--server-js", type=Path, default=DEFAULT_SERVER_JS)
    parser.add_argument("--artifacts", type=Path, default=DEFAULT_ARTIFACTS)
    parser.add_argument("--skip-sync", action="store_true")
    parser.add_argument("--skip-browser", action="store_true")
    parser.add_argument("--skip-server", action="store_true")
    args = parser.parse_args()

    args.artifacts.mkdir(parents=True, exist_ok=True)

    report = {
        "static": run_static_checks(
            args.pc_root, args.mob_root, args.server_js, skip_sync=args.skip_sync
        ),
    }

    ghost_proc = None
    ghost_base_url = ""
    ghost_logs = []
    try:
        if not args.skip_server:
            ghost_proc, ghost_base_url, ghost_logs = start_mock_ghost_server(args.server_js)
            print(f"[qa-p3] Mock ghost server healthy at {ghost_base_url}", file=sys.stderr, flush=True)
            report["ghost_server"] = run_ghost_server_tests(ghost_base_url)

        if not args.skip_browser:
            if not ghost_base_url:
                raise RuntimeError("Browser tests require the mock ghost server (do not pass --skip-server).")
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
                            report["pc"] = run_pc_checks(
                                browser, base_url, ghost_base_url, args.pc_root, args.artifacts
                            )
                            report["mobile"] = run_mobile_checks(
                                browser, base_url, ghost_base_url, args.artifacts
                            )
                        finally:
                            browser.close()
                finally:
                    httpd.shutdown()
    except Exception as exc:
        report["error"] = str(exc)
        if ghost_logs:
            report["ghost_server_logs"] = ghost_logs[-20:]
    finally:
        stop_mock_ghost_server(ghost_proc)

    overall_ok = (
        "error" not in report
        and report["static"]["ok"]
        and (args.skip_server or report.get("ghost_server", {}).get("ok", False))
        and (
            args.skip_browser
            or (
                report.get("pc", {}).get("ok", False)
                and report.get("mobile", {}).get("ok", False)
            )
        )
    )
    report["ok"] = overall_ok

    out_path = args.artifacts / "phase3_report.json"
    out_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report, indent=2, ensure_ascii=False))
    sys.exit(0 if overall_ok else 1)


if __name__ == "__main__":
    main()
