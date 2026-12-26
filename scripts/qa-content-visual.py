#!/usr/bin/env python3
"""Visual & telemetry QA validator for APEX CIRCUIT declarative content (cars & tracks).

Usage:
  python3 scripts/qa-content-visual.py --car a45
  python3 scripts/qa-content-visual.py --track apex_gp
  python3 scripts/qa-content-visual.py --car a45 --track apex_gp --report .qa-artifacts/content-qa/report.json
  python3 scripts/qa-content-visual.py --smoke

Outputs:
  - 2x2 labeled contact sheet for each car:   .qa-artifacts/content-qa/car-<carId>-sheet.png
  - 2x2 labeled contact sheet for each track: .qa-artifacts/content-qa/track-<trackId>-sheet.png
  - JSON report:                              .qa-artifacts/content-qa/report.json (or --report)
"""
import argparse
import http.server
import io
import json
import math
import mimetypes
import socketserver
import sys
import threading
import time
from pathlib import Path
from typing import Dict, List, Optional, Tuple
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright

try:
    from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageStat

    HAS_PIL = True
except ImportError:
    HAS_PIL = False

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_PC_ROOT = REPO_ROOT / "apex-circuit" / "apex-circuit"
DEFAULT_OUT_DIR = REPO_ROOT / ".qa-artifacts" / "content-qa"
DEFAULT_REPORT_PATH = DEFAULT_OUT_DIR / "report.json"

VIEWPORT = {"width": 1280, "height": 720}
# Open center area of the 1280x720 garage overlay where the 3D showroom canvas is unobscured.
GARAGE_DRAG_CENTER = (555, 310)
GARAGE_CANVAS_CROP = (335, 110, 765, 505)
RACE_CANVAS_CROP = (220, 120, 1060, 560)

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("application/json", ".json")
mimetypes.add_type("image/svg+xml", ".svg")


def make_static_handler(pc_root: Path):
    pc_resolved = pc_root.resolve()

    class QuietStaticHandler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, format, *args):
            pass

        def translate_path(self, path):
            req_path = unquote(urlparse(path).path)
            rel = req_path.lstrip("/")
            target = (pc_resolved / rel).resolve()
            try:
                target.relative_to(pc_resolved)
            except ValueError:
                return str(pc_resolved / "__forbidden__")
            if target.is_dir():
                return str(target / "index.html")
            return str(target)

    return QuietStaticHandler


class QuietTCPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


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
        for k in (
            "fonts.googleapis",
            "fonts.gstatic",
            "peerjs",
            "favicon.ico",
            "api/",
            "run.app",
        )
    )


def inject_nickname_bypass(context):
    context.add_init_script(
        """() => {
            try {
                localStorage.setItem('apex_circuit_mp_nickname_v1', 'QA_DRIVER');
                localStorage.setItem('apex_circuit_nick_onboarded_v1', '1');
            } catch (e) {}
        }"""
    )


def dismiss_nickname_modal(page):
    page.wait_for_timeout(300)
    try:
        if page.locator("#nickname-modal:not(.hidden)").count() > 0:
            page.fill("#nick-modal-input", "QA_DRIVER")
            page.click("#nick-modal-save")
            page.wait_for_selector(
                "#nickname-modal.hidden", state="attached", timeout=5000
            )
            page.wait_for_timeout(150)
    except Exception:
        pass


def wait_raf(page, count: int = 3, timeout_ms: int = 30000):
    try:
        page.evaluate(
            """([frames, limitMs]) => new Promise((resolve) => {
                let left = frames;
                const start = performance.now();
                function step() {
                    left--;
                    if (left <= 0 || performance.now() - start > limitMs) {
                        resolve();
                    } else {
                        requestAnimationFrame(step);
                    }
                }
                requestAnimationFrame(step);
            })""",
            [count, timeout_ms],
        )
    except Exception:
        page.wait_for_timeout(1000)


def load_font(size: int):
    if not HAS_PIL:
        return None
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


def analyze_png_bytes(
    png_bytes: bytes, crop: Optional[Tuple[int, int, int, int]] = None
) -> Dict:
    info = {
        "bytes": len(png_bytes),
        "method": "pil" if HAS_PIL else "png_size",
        "non_blank": len(png_bytes) > 15000,
    }
    if not HAS_PIL:
        return info

    img = Image.open(io.BytesIO(png_bytes)).convert("RGB")
    full_stat = ImageStat.Stat(img)
    full_std_mean = sum(full_stat.stddev) / 3.0
    info["size"] = [img.width, img.height]
    info["full_rgb_mean"] = [round(v, 2) for v in full_stat.mean]
    info["full_rgb_stddev_mean"] = round(full_std_mean, 2)

    if crop is not None:
        cropped = img.crop(crop)
        c_stat = ImageStat.Stat(cropped)
        c_std_mean = sum(c_stat.stddev) / 3.0
        info["crop"] = list(crop)
        info["crop_rgb_mean"] = [round(v, 2) for v in c_stat.mean]
        info["crop_rgb_stddev_mean"] = round(c_std_mean, 2)
        info["non_blank"] = bool(len(png_bytes) > 15000 and full_std_mean > 5.0 and c_std_mean > 4.0)
    else:
        info["non_blank"] = bool(len(png_bytes) > 15000 and full_std_mean > 5.0)
    return info


def image_diff_mean(png_a: bytes, png_b: bytes, crop: Optional[Tuple[int, int, int, int]] = None) -> Optional[float]:
    if not HAS_PIL:
        return None
    im_a = Image.open(io.BytesIO(png_a)).convert("RGB")
    im_b = Image.open(io.BytesIO(png_b)).convert("RGB")
    if crop is not None:
        im_a = im_a.crop(crop)
        im_b = im_b.crop(crop)
    if im_a.size != im_b.size:
        return None
    diff = ImageChops.difference(im_a, im_b)
    stat = ImageStat.Stat(diff)
    return round(sum(stat.mean) / 3.0, 3)


def compose_contact_sheet(
    views: List[Tuple[str, bytes]],
    title: str,
    subtitle: str,
    out_path: Path,
    fallback_dir: Optional[Path] = None,
    fallback_prefix: str = "view",
) -> Dict:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if not HAS_PIL:
        saved = []
        target_dir = fallback_dir or out_path.parent
        target_dir.mkdir(parents=True, exist_ok=True)
        for idx, (label, data) in enumerate(views, start=1):
            slug = label.lower().replace(" ", "_").replace("/", "-")
            p = target_dir / f"{fallback_prefix}-{idx}-{slug}.png"
            p.write_bytes(data)
            saved.append(str(p))
        return {"mode": "individual_pngs", "sheet_path": None, "paths": saved}

    tile_w, tile_h = 640, 360
    header_h = 54
    pad = 8
    sheet_w = tile_w * 2 + pad * 3
    sheet_h = header_h + tile_h * 2 + pad * 3

    sheet = Image.new("RGB", (sheet_w, sheet_h), (14, 18, 28))
    draw = ImageDraw.Draw(sheet)
    title_font = load_font(20)
    sub_font = load_font(13)
    badge_font = load_font(15)

    draw.rectangle([(0, 0), (sheet_w, header_h)], fill=(20, 26, 40))
    draw.text((pad + 6, 8), title, fill=(241, 245, 249), font=title_font)
    draw.text((pad + 6, 33), subtitle, fill=(148, 163, 184), font=sub_font)

    positions = [
        (pad, header_h + pad),
        (pad * 2 + tile_w, header_h + pad),
        (pad, header_h + pad * 2 + tile_h),
        (pad * 2 + tile_w, header_h + pad * 2 + tile_h),
    ]

    for (label, data), (px, py) in zip(views[:4], positions):
        img = Image.open(io.BytesIO(data)).convert("RGB")
        resized = img.resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        sheet.paste(resized, (px, py))
        draw.rectangle([(px, py), (px + tile_w - 1, py + tile_h - 1)], outline=(51, 65, 85), width=1)

        bbox = draw.textbbox((0, 0), label, font=badge_font)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
        bx1, by1 = px + 8, py + 8
        bx2, by2 = bx1 + tw + 16, by1 + th + 10
        draw.rounded_rectangle([(bx1, by1), (bx2, by2)], radius=5, fill=(15, 23, 42))
        draw.text((bx1 + 8, by1 + 4), label, fill=(248, 250, 252), font=badge_font)

    sheet.save(str(out_path), format="PNG", optimize=True)
    return {"mode": "contact_sheet", "sheet_path": str(out_path), "paths": [str(out_path)]}


def drag_canvas(page, dx: int, dy: int, start: Tuple[int, int] = GARAGE_DRAG_CENTER, steps: int = 8):
    sx, sy = start
    page.mouse.move(sx, sy)
    page.mouse.down(button="left")
    page.wait_for_timeout(40)
    for i in range(1, steps + 1):
        nx = sx + (dx * i) / steps
        ny = sy + (dy * i) / steps
        page.mouse.move(nx, ny)
        page.wait_for_timeout(20)
    page.mouse.up(button="left")
    page.wait_for_timeout(60)


def validate_car(browser, base_url: str, car_id: str, out_dir: Path, keep_frames: bool) -> Dict:
    t0 = time.monotonic()
    page_errors: List[str] = []
    console_errors: List[str] = []
    console_errors_non_net: List[str] = []

    ctx = browser.new_context(viewport=VIEWPORT)
    inject_nickname_bypass(ctx)
    page = ctx.new_page()
    page.set_default_timeout(20000)
    install_external_route_stub(page, base_url)
    page.on("pageerror", lambda err: page_errors.append(str(err)))

    def on_console(msg):
        if msg.type == "error":
            console_errors.append(msg.text)
            if not is_external_network_noise(msg.text):
                console_errors_non_net.append(msg.text)

    page.on("console", on_console)

    views_meta: List[Dict] = []
    views_bytes: List[Tuple[str, bytes]] = []
    car_meta = None
    svg_check = {"ok": False}
    orbit_deltas: Dict[str, Optional[float]] = {}
    sheet_info = {"mode": None, "sheet_path": None, "paths": []}
    car_found = False

    try:
        print(f"[content-qa] car={car_id}: loading garage showroom...", file=sys.stderr, flush=True)
        page.goto(f"{base_url}/?view=pc&car={car_id}", wait_until="domcontentloaded", timeout=45000)
        page.wait_for_selector("#enter-garage-btn", timeout=25000)
        dismiss_nickname_modal(page)
        wait_raf(page, 4)

        car_meta = page.evaluate(
            """(targetId) => {
                const list = (window.ApexGP && window.ApexGP.Cars && window.ApexGP.Cars.list) || [];
                const found = list.find(c => c.id === targetId);
                return {
                    exists: Boolean(found),
                    totalCars: list.length,
                    id: found ? found.id : null,
                    name: found ? found.name : null,
                    group: found ? found.group : null,
                    baseHP: found ? found.baseHP : null,
                    mass: found ? found.mass : null,
                    drivetrain: found ? found.drivetrain : null,
                    defaultColor: found ? found.defaultColor : null,
                };
            }""",
            car_id,
        )
        car_found = bool(car_meta and car_meta.get("exists"))
        if not car_found:
            raise RuntimeError(f"Car ID '{car_id}' not found in ApexGP.Cars.list (count={car_meta.get('totalCars') if car_meta else 0})")

        # Check title SVG car thumbnail as well
        title_svg_ok = page.evaluate(
            """() => {
                const svg = document.querySelector('#title-car-svg svg');
                if (!svg) return false;
                const r = svg.getBoundingClientRect();
                const shapes = svg.querySelectorAll('path, rect, circle, ellipse, polygon, polyline').length;
                return shapes > 0 && r.width > 0 && r.height > 0;
            }"""
        )

        # Enter garage showroom
        page.click("#enter-garage-btn")
        page.wait_for_selector("#garage-overlay:not(.hidden)", timeout=15000)
        wait_raf(page, 6)
        page.wait_for_timeout(400)

        # Ensure carousel filters show all cars and verify the requested car card is active
        svg_check = page.evaluate(
            """(expectedName) => {
                const activeCard = document.querySelector('#car-list .game-car-card.active');
                if (!activeCard) {
                    return { ok: false, reason: 'no active car card in #car-list' };
                }
                const nameEl = activeCard.querySelector('.car-card-name');
                const activeName = nameEl ? nameEl.textContent.trim() : '';
                const svg = activeCard.querySelector('.car-card-thumb svg');
                if (!svg) {
                    return { ok: false, activeName, reason: 'missing .car-card-thumb svg' };
                }
                const r = svg.getBoundingClientRect();
                const shapes = svg.querySelectorAll('path, rect, circle, ellipse, polygon, polyline').length;
                const viewBox = svg.getAttribute('viewBox') || '';
                const nameMatches = expectedName ? activeName === expectedName : Boolean(activeName);
                return {
                    ok: nameMatches && shapes >= 2 && r.width > 20 && r.height > 10,
                    activeName,
                    expectedName,
                    nameMatches,
                    shapes,
                    width: Math.round(r.width * 10) / 10,
                    height: Math.round(r.height * 10) / 10,
                    viewBox,
                };
            }""",
            car_meta.get("name"),
        )
        svg_check["title_svg_ok"] = bool(title_svg_ok)

        # If car card wasn't active (unexpected), try clicking matching card by name
        if not svg_check.get("nameMatches"):
            clicked = page.evaluate(
                """(expectedName) => {
                    const cards = Array.from(document.querySelectorAll('#car-list .game-car-card'));
                    const match = cards.find(c => {
                        const n = c.querySelector('.car-card-name');
                        return n && n.textContent.trim() === expectedName;
                    });
                    if (match) { match.click(); return true; }
                    return false;
                }""",
                car_meta.get("name"),
            )
            if clicked:
                wait_raf(page, 6)
                svg_check["fallback_clicked"] = True

        # Scroll active car card into view inside horizontal carousel
        page.evaluate(
            """() => {
                const active = document.querySelector('#car-list .game-car-card.active');
                if (active && typeof active.scrollIntoView === 'function') {
                    active.scrollIntoView({ behavior: 'instant', inline: 'center', block: 'nearest' });
                }
            }"""
        )

        # Check whether an explicit camera orbit API is exposed on window (not currently exposed).
        has_window_orbit_api = page.evaluate(
            "() => typeof window.__apexOrbitGarage === 'function'"
        )

        # Capture 4 showroom orbit views:
        # Default garageTargetYaw=0.62 rad (front-3/4), pitch=0.25 rad.
        # orbitGarageCamera(dx, dy): yaw -= dx * 0.0068, pitch = clamp(pitch + dy * 0.0052, 0.06, 0.80)
        # Note: dragging keeps pointerdown inside the unobscured center window (555, 310).
        # With frameDt capped at 0.05s, lerp k=0.6/frame => 4 frames reaches ~97.5% convergence.
        orbit_plan = [
            ("1. Front 3/4", None, None, 1),
            ("2. Side", -140, 0, 4),
            ("3. Rear 3/4", -145, 0, 4),
            ("4. Elevated 3/4", 190, 120, 4),
        ]

        for label, dx, dy, settle_frames in orbit_plan:
            if dx is not None and dy is not None:
                if has_window_orbit_api:
                    page.evaluate("([x, y]) => window.__apexOrbitGarage(x, y)", [dx, dy])
                else:
                    # Slight anchor shift keeps drag trajectory inside viewport bounds
                    sx = 660 if dx < 0 else 430
                    sy = 260 if dy > 0 else GARAGE_DRAG_CENTER[1]
                    drag_canvas(page, dx, dy, start=(sx, sy), steps=3)
            else:
                # Tiny no-op click/nudge pauses showroom auto-turntable without moving angle
                drag_canvas(page, -1, 0, start=GARAGE_DRAG_CENTER, steps=1)
            wait_raf(page, settle_frames)
            shot = page.screenshot(type="png", timeout=60000)
            stats = analyze_png_bytes(shot, crop=GARAGE_CANVAS_CROP)
            views_bytes.append((label, shot))
            views_meta.append({"label": label, "drag": [dx or 0, dy or 0], **stats})
            print(
                f"[content-qa] [+{time.monotonic()-t0:.1f}s] car={car_id} {label}: bytes={stats['bytes']} non_blank={stats['non_blank']} crop_std={stats.get('crop_rgb_stddev_mean')}",
                file=sys.stderr,
                flush=True,
            )

        if keep_frames:
            frames_dir = out_dir / f"car-{car_id}-frames"
            frames_dir.mkdir(parents=True, exist_ok=True)
            for idx, (label, data) in enumerate(views_bytes, start=1):
                slug = label.split(".", 1)[-1].strip().lower().replace(" ", "_").replace("/", "-")
                (frames_dir / f"{idx}-{slug}.png").write_bytes(data)

        if len(views_bytes) == 4:
            orbit_deltas["front_to_side"] = image_diff_mean(views_bytes[0][1], views_bytes[1][1], GARAGE_CANVAS_CROP)
            orbit_deltas["side_to_rear"] = image_diff_mean(views_bytes[1][1], views_bytes[2][1], GARAGE_CANVAS_CROP)
            orbit_deltas["rear_to_elevated"] = image_diff_mean(views_bytes[2][1], views_bytes[3][1], GARAGE_CANVAS_CROP)

        sheet_path = out_dir / f"car-{car_id}-sheet.png"
        subtitle = (
            f"{car_meta.get('name')} | {car_meta.get('group')} | "
            f"{car_meta.get('baseHP')} HP | {car_meta.get('mass')} kg | "
            f"{str(car_meta.get('drivetrain') or '').upper()}"
        )
        sheet_info = compose_contact_sheet(
            views_bytes,
            title=f"APEX CIRCUIT — CAR QA: {car_id}",
            subtitle=subtitle,
            out_path=sheet_path,
            fallback_dir=out_dir / f"car-{car_id}-frames",
            fallback_prefix=f"car-{car_id}",
        )
    finally:
        ctx.close()

    all_non_blank = len(views_meta) == 4 and all(v.get("non_blank") for v in views_meta)
    orbit_changed = True
    if HAS_PIL and orbit_deltas:
        orbit_changed = all((d is not None and d > 0.8) for d in orbit_deltas.values())

    checks = {
        "car_exists": car_found,
        "svg_thumbnail_ok": bool(svg_check.get("ok")),
        "all_views_non_blank": all_non_blank,
        "orbit_views_distinct": orbit_changed,
        "zero_page_errors": len(page_errors) == 0,
        "zero_console_errors": len(console_errors_non_net) == 0,
    }
    return {
        "car_id": car_id,
        "ok": all(checks.values()),
        "duration_s": round(time.monotonic() - t0, 2),
        "checks": checks,
        "car_meta": car_meta,
        "svg_thumbnail": svg_check,
        "orbit_pixel_deltas": orbit_deltas,
        "views": views_meta,
        "sheet": sheet_info,
        "page_errors": page_errors,
        "console_errors": console_errors,
        "console_errors_non_net": console_errors_non_net,
    }


def wait_countdown_cleared(page, max_wait_s: float = 90.0) -> Dict:
    start = time.monotonic()
    frames = 0
    last_text = None
    while time.monotonic() - start < max_wait_s:
        info = page.evaluate(
            """() => {
                const b = document.getElementById('countdown-banner');
                if (!b || b.classList.contains('hidden')) return { cleared: true, text: '' };
                return { cleared: false, text: (b.textContent || '').trim() };
            }"""
        )
        if info["cleared"]:
            return {"cleared": True, "elapsed_s": round(time.monotonic() - start, 2), "frames_polled": frames}
        if info["text"] != last_text:
            last_text = info["text"]
            print(
                f"[content-qa]   countdown='{last_text}' ({time.monotonic()-start:.1f}s, {frames} frames)",
                file=sys.stderr,
                flush=True,
            )
        wait_raf(page, 4, timeout_ms=15000)
        frames += 4
    return {"cleared": False, "elapsed_s": round(time.monotonic() - start, 2), "frames_polled": frames, "last_text": last_text}


def install_telemetry_sampler(page):
    page.evaluate(
        """() => {
            if (window.__qaTelActive) return;
            window.__qaTelActive = true;
            window.__qaTel = {
                samples: 0,
                simTimeSec: 0,
                estDistM: 0,
                maxSpeedKmh: 0,
                minSpeedKmh: Infinity,
                lastSpeedKmh: 0,
                allFinite: true,
                nanEvents: 0,
                effectiveWeather: null,
                lastTs: performance.now(),
            };
            function tick(now) {
                if (!window.__qaTelActive) return;
                const dt = Math.min(0.05, Math.max(0.001, (now - window.__qaTel.lastTs) / 1000));
                window.__qaTel.lastTs = now;
                if (typeof window.__apexPhysicsState === 'function') {
                    const st = window.__apexPhysicsState();
                    const spd = st ? st.speedKmh : NaN;
                    const vals = st ? [st.speedKmh, st.slipstream, st.wetness, st.hydroplane] : [NaN];
                    const finite = vals.every(v => typeof v === 'number' && Number.isFinite(v));
                    if (!finite) {
                        window.__qaTel.allFinite = false;
                        window.__qaTel.nanEvents++;
                    } else {
                        window.__qaTel.samples++;
                        window.__qaTel.simTimeSec += dt;
                        window.__qaTel.estDistM += (Math.abs(spd) / 3.6) * dt;
                        window.__qaTel.lastSpeedKmh = spd;
                        if (spd > window.__qaTel.maxSpeedKmh) window.__qaTel.maxSpeedKmh = spd;
                        if (spd < window.__qaTel.minSpeedKmh) window.__qaTel.minSpeedKmh = spd;
                        window.__qaTel.effectiveWeather = st.effectiveWeather;
                    }
                }
                requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
        }"""
    )


def read_and_reset_telemetry(page, stop: bool = False) -> Dict:
    return page.evaluate(
        """(shouldStop) => {
            const t = window.__qaTel || null;
            if (shouldStop) window.__qaTelActive = false;
            if (!t) return null;
            const hudSpdEl = document.getElementById('hud-uni-speed');
            const hudSpeedText = hudSpdEl ? hudSpdEl.textContent.trim() : null;
            const out = {
                samples: t.samples,
                simTimeSec: Math.round(t.simTimeSec * 1000) / 1000,
                estDistM: Math.round(t.estDistM * 100) / 100,
                maxSpeedKmh: Math.round(t.maxSpeedKmh * 100) / 100,
                minSpeedKmh: Number.isFinite(t.minSpeedKmh) ? Math.round(t.minSpeedKmh * 100) / 100 : null,
                lastSpeedKmh: Math.round(t.lastSpeedKmh * 100) / 100,
                allFinite: Boolean(t.allFinite),
                nanEvents: t.nanEvents,
                effectiveWeather: t.effectiveWeather,
                hudSpeedText,
            };
            if (!shouldStop) {
                t.samples = 0;
                t.simTimeSec = 0;
                t.estDistM = 0;
                t.maxSpeedKmh = 0;
                t.minSpeedKmh = Infinity;
                t.lastTs = performance.now();
            }
            return out;
        }""",
        stop,
    )


def validate_track(
    browser,
    base_url: str,
    track_id: str,
    car_id: str,
    out_dir: Path,
    keep_frames: bool,
) -> Dict:
    t0 = time.monotonic()
    page_errors: List[str] = []
    console_errors: List[str] = []
    console_errors_non_net: List[str] = []

    ctx = browser.new_context(viewport=VIEWPORT)
    inject_nickname_bypass(ctx)
    page = ctx.new_page()
    page.set_default_timeout(20000)
    install_external_route_stub(page, base_url)
    page.on("pageerror", lambda err: page_errors.append(str(err)))

    def on_console(msg):
        if msg.type == "error":
            console_errors.append(msg.text)
            if not is_external_network_noise(msg.text):
                console_errors_non_net.append(msg.text)

    page.on("console", on_console)

    views_meta: List[Dict] = []
    views_bytes: List[Tuple[str, bytes]] = []
    track_meta = None
    track_found = False
    countdown_info = {"cleared": False}
    start_tel = None
    straight_tel = None
    turn_tel = None
    total_dist_m = 0.0
    max_speed_kmh = 0.0
    all_finite = False
    weather_after = None
    view_deltas: Dict[str, Optional[float]] = {}
    sheet_info = {"mode": None, "sheet_path": None, "paths": []}

    try:
        print(f"[content-qa] track={track_id}: loading free_drive...", file=sys.stderr, flush=True)
        page.goto(
            f"{base_url}/?view=pc&track={track_id}&car={car_id}&mode=free_drive",
            wait_until="domcontentloaded",
            timeout=45000,
        )
        page.wait_for_selector("#enter-garage-btn", timeout=25000)
        dismiss_nickname_modal(page)
        wait_raf(page, 4)

        track_meta = page.evaluate(
            """(targetId) => {
                const list = (window.ApexGP && window.ApexGP.Tracks && window.ApexGP.Tracks.list) || [];
                const found = list.find(t => t.id === targetId);
                return {
                    exists: Boolean(found),
                    totalTracks: list.length,
                    id: found ? found.id : null,
                    name: found ? found.name : null,
                    category: found ? found.category : null,
                    raceLaps: found ? found.raceLaps : null,
                    totalLength: found ? Math.round(found.totalLength || 0) : null,
                    isPointToPoint: found ? Boolean(found.isPointToPoint) : null,
                };
            }""",
            track_id,
        )
        track_found = bool(track_meta and track_meta.get("exists"))
        if not track_found:
            raise RuntimeError(
                f"Track ID '{track_id}' not found in ApexGP.Tracks.list (count={track_meta.get('totalTracks') if track_meta else 0})"
            )

        # Force dry 'track' weather explicitly
        if page.evaluate("() => typeof window.__apexSetWeather === 'function'"):
            weather_after = page.evaluate("() => window.__apexSetWeather('track')")

        # Enter garage & launch free_drive
        page.click("#enter-garage-btn")
        page.wait_for_selector("#garage-overlay:not(.hidden)", timeout=15000)
        wait_raf(page, 3)

        # Explicitly confirm free_drive mode button active
        if page.locator('[data-mode="free_drive"]').count() > 0:
            page.click('[data-mode="free_drive"]')
            page.wait_for_timeout(150)

        page.click("#start-race-btn")
        print(f"[content-qa] [+{time.monotonic()-t0:.1f}s] track={track_id} clicked #start-race-btn", file=sys.stderr, flush=True)
        wait_raf(page, 2)

        countdown_info = wait_countdown_cleared(page, max_wait_s=90.0)
        print(f"[content-qa] [+{time.monotonic()-t0:.1f}s] track={track_id} countdown: {countdown_info}", file=sys.stderr, flush=True)

        # Ensure keyboard inputs go directly to the game window rather than a focused button
        page.evaluate("() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }")

        # Verify physics telemetry right at start grid
        start_tel = page.evaluate(
            """() => typeof window.__apexPhysicsState === 'function' ? window.__apexPhysicsState() : null"""
        )
        if isinstance(start_tel, dict):
            weather_after = start_tel.get("effectiveWeather") or weather_after

        # View 1: Start grid
        shot_start = page.screenshot(type="png", timeout=60000)
        st_start = analyze_png_bytes(shot_start, crop=RACE_CANVAS_CROP)
        views_bytes.append(("1. Start Grid", shot_start))
        views_meta.append({"label": "1. Start Grid", **st_start})
        print(
            f"[content-qa] [+{time.monotonic()-t0:.1f}s] track={track_id} 1. Start Grid: bytes={st_start['bytes']} non_blank={st_start['non_blank']}",
            file=sys.stderr,
            flush=True,
        )

        # Begin per-frame telemetry integration
        install_telemetry_sampler(page)

        # View 2: Throttle straightaway (~1.5s game time; bounded wall-clock timeout)
        page.keyboard.down("KeyW")
        wait_start = time.monotonic()
        while time.monotonic() - wait_start < 60.0:
            wait_raf(page, 4, timeout_ms=15000)
            sim_t = page.evaluate("() => (window.__qaTel ? window.__qaTel.simTimeSec : 0)")
            if sim_t >= 1.5:
                break
        straight_tel = read_and_reset_telemetry(page, stop=False)
        shot_straight = page.screenshot(type="png", timeout=60000)
        st_straight = analyze_png_bytes(shot_straight, crop=RACE_CANVAS_CROP)
        views_bytes.append(("2. Throttle Straight", shot_straight))
        views_meta.append({"label": "2. Throttle Straight", **st_straight})
        print(
            f"[content-qa] [+{time.monotonic()-t0:.1f}s] track={track_id} 2. Throttle Straight: tel={straight_tel}",
            file=sys.stderr,
            flush=True,
        )

        # View 3: Steering turn (throttle + right steer)
        page.keyboard.down("KeyD")
        wait_start = time.monotonic()
        while time.monotonic() - wait_start < 35.0:
            wait_raf(page, 3, timeout_ms=15000)
            sim_t = page.evaluate("() => (window.__qaTel ? window.__qaTel.simTimeSec : 0)")
            if sim_t >= 0.7:
                break
        page.keyboard.up("KeyD")
        page.keyboard.up("KeyW")
        turn_tel = read_and_reset_telemetry(page, stop=True)
        shot_turn = page.screenshot(type="png", timeout=60000)
        st_turn = analyze_png_bytes(shot_turn, crop=RACE_CANVAS_CROP)
        views_bytes.append(("3. Steering Turn", shot_turn))
        views_meta.append({"label": "3. Steering Turn", **st_turn})
        print(
            f"[content-qa] [+{time.monotonic()-t0:.1f}s] track={track_id} 3. Steering Turn: tel={turn_tel}",
            file=sys.stderr,
            flush=True,
        )

        # View 4: Camera cycle to free_cam (chase_near -> hood -> free_cam) + elevated overhead drag
        page.keyboard.press("KeyC")
        wait_raf(page, 1)
        page.keyboard.press("KeyC")
        wait_raf(page, 2)
        drag_canvas(page, -90, 220, start=(640, 240), steps=3)
        wait_raf(page, 4)
        shot_overhead = page.screenshot(type="png", timeout=60000)
        st_overhead = analyze_png_bytes(shot_overhead, crop=RACE_CANVAS_CROP)
        views_bytes.append(("4. Overhead Free Cam", shot_overhead))
        views_meta.append({"label": "4. Overhead Free Cam", **st_overhead})
        print(
            f"[content-qa] [+{time.monotonic()-t0:.1f}s] track={track_id} 4. Overhead Free Cam: bytes={st_overhead['bytes']} non_blank={st_overhead['non_blank']}",
            file=sys.stderr,
            flush=True,
        )

        # Aggregate telemetry stats
        for seg in (straight_tel, turn_tel):
            if isinstance(seg, dict):
                total_dist_m += float(seg.get("estDistM") or 0.0)
                max_speed_kmh = max(max_speed_kmh, float(seg.get("maxSpeedKmh") or 0.0))
        total_dist_m = round(total_dist_m, 2)
        max_speed_kmh = round(max_speed_kmh, 2)
        start_finite = isinstance(start_tel, dict) and all(
            isinstance(start_tel.get(k), (int, float)) and math.isfinite(start_tel.get(k))
            for k in ("speedKmh", "slipstream", "wetness", "hydroplane")
        )
        all_finite = bool(
            start_finite
            and isinstance(straight_tel, dict)
            and straight_tel.get("allFinite")
            and isinstance(turn_tel, dict)
            and turn_tel.get("allFinite")
            and math.isfinite(total_dist_m)
            and math.isfinite(max_speed_kmh)
        )

        if keep_frames:
            frames_dir = out_dir / f"track-{track_id}-frames"
            frames_dir.mkdir(parents=True, exist_ok=True)
            for idx, (label, data) in enumerate(views_bytes, start=1):
                slug = label.split(".", 1)[-1].strip().lower().replace(" ", "_").replace("/", "-")
                (frames_dir / f"{idx}-{slug}.png").write_bytes(data)

        if len(views_bytes) == 4:
            view_deltas["start_to_straight"] = image_diff_mean(views_bytes[0][1], views_bytes[1][1], RACE_CANVAS_CROP)
            view_deltas["straight_to_turn"] = image_diff_mean(views_bytes[1][1], views_bytes[2][1], RACE_CANVAS_CROP)
            view_deltas["turn_to_overhead"] = image_diff_mean(views_bytes[2][1], views_bytes[3][1], RACE_CANVAS_CROP)

        sheet_path = out_dir / f"track-{track_id}-sheet.png"
        subtitle = (
            f"{track_meta.get('name')} | {track_meta.get('category')} | "
            f"{track_meta.get('totalLength')}m | weather={weather_after} | "
            f"dist={total_dist_m}m | vmax={max_speed_kmh} km/h"
        )
        sheet_info = compose_contact_sheet(
            views_bytes,
            title=f"APEX CIRCUIT — TRACK QA: {track_id}",
            subtitle=subtitle,
            out_path=sheet_path,
            fallback_dir=out_dir / f"track-{track_id}-frames",
            fallback_prefix=f"track-{track_id}",
        )
    finally:
        try:
            page.keyboard.up("KeyD")
            page.keyboard.up("KeyW")
        except Exception:
            pass
        ctx.close()

    all_non_blank = len(views_meta) == 4 and all(v.get("non_blank") for v in views_meta)
    moved_ok = total_dist_m > 0.5 and max_speed_kmh > 1.0
    visual_moved = True
    if HAS_PIL and view_deltas.get("start_to_straight") is not None:
        visual_moved = view_deltas["start_to_straight"] > 0.5

    checks = {
        "track_exists": track_found,
        "countdown_cleared": bool(countdown_info.get("cleared")),
        "weather_is_track": weather_after == "track",
        "all_views_non_blank": all_non_blank,
        "telemetry_finite": all_finite,
        "car_moved_gt_0_5m": moved_ok,
        "visual_motion_detected": visual_moved,
        "zero_page_errors": len(page_errors) == 0,
        "zero_console_errors": len(console_errors_non_net) == 0,
    }
    return {
        "track_id": track_id,
        "car_id": car_id,
        "ok": all(checks.values()),
        "duration_s": round(time.monotonic() - t0, 2),
        "checks": checks,
        "track_meta": track_meta,
        "countdown": countdown_info,
        "telemetry": {
            "weather": weather_after,
            "total_est_distance_m": total_dist_m,
            "max_speed_kmh": max_speed_kmh,
            "all_finite": all_finite,
            "start_grid": start_tel,
            "throttle_straight": straight_tel,
            "steering_turn": turn_tel,
        },
        "view_pixel_deltas": view_deltas,
        "views": views_meta,
        "sheet": sheet_info,
        "page_errors": page_errors,
        "console_errors": console_errors,
        "console_errors_non_net": console_errors_non_net,
    }


def main():
    parser = argparse.ArgumentParser(
        description="APEX CIRCUIT visual & telemetry QA validator for cars and tracks"
    )
    parser.add_argument(
        "--car",
        action="append",
        default=[],
        help="Car ID to visually validate in garage showroom (repeatable)",
    )
    parser.add_argument(
        "--track",
        action="append",
        default=[],
        help="Track ID to visually & physically validate in free_drive (repeatable)",
    )
    parser.add_argument(
        "--track-car",
        default="a45",
        help="Car ID used when running --track validation (default: a45)",
    )
    parser.add_argument(
        "--smoke",
        action="store_true",
        help="Run smoke test: --car a45 --track apex_gp",
    )
    parser.add_argument(
        "--report",
        type=Path,
        default=DEFAULT_REPORT_PATH,
        help="JSON report output path (default: .qa-artifacts/content-qa/report.json)",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=DEFAULT_OUT_DIR,
        help="Directory for contact sheets (default: .qa-artifacts/content-qa)",
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=DEFAULT_PC_ROOT,
        help="Path to PC web root (default: apex-circuit/apex-circuit)",
    )
    parser.add_argument(
        "--keep-frames",
        action="store_true",
        help="Also save individual raw PNG frames alongside contact sheets",
    )
    args = parser.parse_args()

    cars = list(args.car)
    tracks = list(args.track)
    if args.smoke:
        if "a45" not in cars:
            cars.append("a45")
        if "apex_gp" not in tracks:
            tracks.append("apex_gp")

    if not cars and not tracks:
        parser.error("Provide at least one of --car <id>, --track <id>, or --smoke")

    args.out_dir.mkdir(parents=True, exist_ok=True)
    args.report.parent.mkdir(parents=True, exist_ok=True)

    if not args.root.exists():
        print(f"ERROR: PC web root not found: {args.root}", file=sys.stderr)
        sys.exit(2)

    handler = make_static_handler(args.root)
    server = QuietTCPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base_url = f"http://127.0.0.1:{port}"

    car_results = []
    track_results = []
    fatal_error = None
    t_start = time.monotonic()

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
                for cid in cars:
                    car_results.append(
                        validate_car(browser, base_url, cid, args.out_dir, args.keep_frames)
                    )
                for tid in tracks:
                    track_results.append(
                        validate_track(
                            browser,
                            base_url,
                            tid,
                            args.track_car,
                            args.out_dir,
                            args.keep_frames,
                        )
                    )
            finally:
                browser.close()
    except Exception as exc:
        fatal_error = str(exc)
        print(f"[content-qa] FATAL: {fatal_error}", file=sys.stderr, flush=True)
    finally:
        server.shutdown()
        server.server_close()

    overall_pass = (
        fatal_error is None
        and all(r["ok"] for r in car_results)
        and all(r["ok"] for r in track_results)
    )

    report = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "duration_s": round(time.monotonic() - t_start, 2),
        "pil_available": HAS_PIL,
        "overall_pass": overall_pass,
        "fatal_error": fatal_error,
        "requested": {
            "cars": cars,
            "tracks": tracks,
            "track_car": args.track_car,
            "smoke": args.smoke,
        },
        "cars": car_results,
        "tracks": track_results,
    }

    args.report.write_text(json.dumps(report, indent=2, ensure_ascii=False))
    print(json.dumps(report, indent=2, ensure_ascii=False))
    sys.exit(0 if overall_pass else 1)


if __name__ == "__main__":
    main()
