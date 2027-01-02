/* =====================================================================
   APEX CIRCUIT — Web Browser Multi-Touch Gamepad & Rotate Overlay
   Active ONLY when window.ApexAndroidBridge is NOT present (web browser).
   Inside Android APK, native Jetpack Compose controls handle touch input.
   Key bindings verified against js/main.js readInput():
     - Steer Left:       ArrowLeft
     - Steer Right:      ArrowRight
     - Throttle:         ArrowUp
     - Brake:            ArrowDown
     - Handbrake/Drift:  ShiftLeft (Space is throttle in main.js)
   ===================================================================== */
(function () {
  'use strict';

  var STORAGE_KEY = 'apex_web_touch_pad_v2';
  var VALID_MODES = { auto: true, always: true, hidden: true };
  var SCALE_MIN = 0.65;
  var SCALE_MAX = 1.45;
  var OPACITY_MIN = 0.3;
  var OPACITY_MAX = 1.0;

  // Strict APK coexistence: expose harmless no-op API and exit cleanly.
  if (window.ApexAndroidBridge) {
    window.ApexWebTouchPad = {
      isAvailable: function () { return false; },
      openEditor: function () {},
      closeEditor: function () {},
      isEditing: function () { return false; },
      resetLayout: function () {},
      getConfig: function () { return null; }
    };
    return;
  }

  var CONTROL_LABELS = {
    steer: '조향 (L/R)',
    brake: '브레이크',
    throttle: '액셀',
    handbrake: '사이드브레이크'
  };

  var DEFAULT_PLACEMENTS = {
    steer: { x: 0.165, y: 0.805, scale: 1.0 },
    brake: { x: 0.755, y: 0.805, scale: 0.96 },
    throttle: { x: 0.885, y: 0.790, scale: 1.0 },
    handbrake: { x: 0.750, y: 0.565, scale: 0.78 }
  };

  var CONTROL_IDS = ['steer', 'brake', 'throttle', 'handbrake'];

  var CONTROL_KEYS = {
    brake: 'ArrowDown',
    throttle: 'ArrowUp',
    handbrake: 'ShiftLeft'
  };

  // Crisp icon-only SVG artwork (no text labels on buttons, no +/- shift buttons)
  var SVGS = {
    steerLeft:
      '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M29 11L16 24l13 13"/>' +
      '<path d="M35 16L27 24l8 8" stroke-opacity="0.45" stroke-width="3.2"/>' +
      '</svg>',
    steerRight:
      '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M19 11l13 13-13 13"/>' +
      '<path d="M13 16l8 8-8 8" stroke-opacity="0.45" stroke-width="3.2"/>' +
      '</svg>',
    brake:
      '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="24" cy="24" r="14" stroke-width="3.4"/>' +
      '<circle cx="24" cy="24" r="5" stroke-width="2.6" stroke-opacity="0.8"/>' +
      '<path d="M11 13.5A17.5 17.5 0 0 0 11 34.5" stroke-width="4.2"/>' +
      '<path d="M37 13.5A17.5 17.5 0 0 1 37 34.5" stroke-width="4.2"/>' +
      '<circle cx="24" cy="15" r="1.4" fill="currentColor" stroke="none"/>' +
      '<circle cx="24" cy="33" r="1.4" fill="currentColor" stroke="none"/>' +
      '</svg>',
    throttle:
      '<svg viewBox="0 0 48 72" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="12" y="8" width="24" height="54" rx="8" stroke-width="3.4"/>' +
      '<line x1="18" y1="20" x2="30" y2="20" stroke-width="3.2"/>' +
      '<line x1="18" y1="30" x2="30" y2="30" stroke-width="3.2"/>' +
      '<line x1="18" y1="40" x2="30" y2="40" stroke-width="3.2"/>' +
      '<line x1="18" y1="50" x2="30" y2="50" stroke-width="3.2" stroke-opacity="0.55"/>' +
      '<path d="M18 15l6-5 6 5" stroke-width="2.6" stroke-opacity="0.7"/>' +
      '</svg>',
    handbrake:
      '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="24" cy="24" r="11" stroke-width="3.2"/>' +
      '<path d="M9 15.5a17 17 0 0 0 0 17" stroke-width="3.8"/>' +
      '<path d="M39 15.5a17 17 0 0 1 0 17" stroke-width="3.8"/>' +
      '<path d="M24 18v12" stroke-width="3.6"/>' +
      '<path d="M19 22l5-5 5 5" stroke-width="2.6" stroke-opacity="0.8"/>' +
      '</svg>',
    rotatePhone:
      '<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="30" y="14" width="36" height="62" rx="7"/>' +
      '<line x1="43" y1="67" x2="53" y2="67" stroke-width="3.4"/>' +
      '<path d="M17 37a32 32 0 0 1 11-18" stroke-opacity="0.8"/>' +
      '<path d="M14 28l3 9 9-3" stroke-opacity="0.8"/>' +
      '<path d="M79 59a32 32 0 0 1-11 18" stroke-opacity="0.8"/>' +
      '<path d="M82 68l-3-9-9 3" stroke-opacity="0.8"/>' +
      '</svg>'
  };

  function clamp(val, min, max) {
    if (!isFinite(val)) return min;
    return Math.max(min, Math.min(max, val));
  }

  function cloneDefaults() {
    var placements = {};
    CONTROL_IDS.forEach(function (id) {
      placements[id] = {
        x: DEFAULT_PLACEMENTS[id].x,
        y: DEFAULT_PLACEMENTS[id].y,
        scale: DEFAULT_PLACEMENTS[id].scale
      };
    });
    return {
      mode: 'auto',
      opacity: 0.85,
      placements: placements
    };
  }

  function sanitizeConfig(raw) {
    var base = cloneDefaults();
    if (!raw || typeof raw !== 'object') return base;
    if (typeof raw.mode === 'string' && VALID_MODES[raw.mode]) {
      base.mode = raw.mode;
    }
    if (typeof raw.opacity === 'number' && isFinite(raw.opacity)) {
      base.opacity = clamp(raw.opacity, OPACITY_MIN, OPACITY_MAX);
    }
    if (raw.placements && typeof raw.placements === 'object') {
      CONTROL_IDS.forEach(function (id) {
        var p = raw.placements[id];
        if (!p || typeof p !== 'object') return;
        if (typeof p.x === 'number' && isFinite(p.x)) base.placements[id].x = clamp(p.x, 0.04, 0.96);
        if (typeof p.y === 'number' && isFinite(p.y)) base.placements[id].y = clamp(p.y, 0.06, 0.94);
        if (typeof p.scale === 'number' && isFinite(p.scale)) {
          base.placements[id].scale = clamp(p.scale, SCALE_MIN, SCALE_MAX);
        }
      });
    }
    return base;
  }

  function loadConfig() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneDefaults();
      return sanitizeConfig(JSON.parse(raw));
    } catch (e) {
      return cloneDefaults();
    }
  }

  function saveConfig(cfg) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch (e) {}
  }

  function triggerHaptic() {
    try {
      if (navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate(12);
      }
    } catch (e) {}
  }

  function isTouchCapable() {
    try {
      if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
      if (navigator && navigator.maxTouchPoints > 0) return true;
      if ('ontouchstart' in window) return true;
    } catch (e) {}
    return false;
  }

  function isVisible(id) {
    var el = document.getElementById(id);
    if (!el) return false;
    return !el.classList.contains('hidden');
  }

  // Matches js/android-bridge.js detectGameScreen() exactly
  function detectGameScreen() {
    if (
      isVisible('nickname-modal') ||
      isVisible('admin-pin-modal') ||
      isVisible('hud-mobile-menu-backdrop') ||
      isVisible('records-modal') ||
      isVisible('volume-mixer-modal') ||
      isVisible('title-car-modal')
    ) {
      return 'modal';
    }
    if (isVisible('finish-modal')) return 'finish';
    if (isVisible('title-screen')) {
      return isVisible('title-map-panel') ? 'title_map' : 'title';
    }
    if (isVisible('garage-overlay')) return 'garage';
    if (isVisible('race-hud')) {
      return isVisible('spectator-panel') ? 'spectator' : 'racing';
    }
    return 'title';
  }

  function isHudEditMode() {
    var raceHud = document.getElementById('race-hud');
    return !!(raceHud && raceHud.classList.contains('hud-edit-mode'));
  }

  function isPortraitOrientation() {
    var vw = window.innerWidth || (document.documentElement && document.documentElement.clientWidth) || 0;
    var vh = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
    if (vw > 0 && vh > 0) return vh > vw;
    try {
      return !!(window.matchMedia && window.matchMedia('(orientation: portrait)').matches);
    } catch (e) {
      return false;
    }
  }

  // State
  var config = loadConfig();
  var editing = false;
  var selectedId = 'steer';
  var mounted = false;
  var fullscreenAttempted = false;

  // Multi-touch pointer tracking
  // activePointers: Map<pointerId, { controlId, key }>
  var activePointers = new Map();
  // keyRefCount: { [code]: number }
  var keyRefCount = Object.create(null);

  // Active drag state in editor
  var dragState = null;

  // DOM references
  var safeProbeEl = null;
  var padRootEl = null;
  var rotateOverlayEl = null;
  var editorBarEl = null;
  var controlEls = {};
  var editorSelectedPill = null;
  var editorScaleSlider = null;
  var editorScaleVal = null;
  var editorOpacitySlider = null;
  var editorOpacityVal = null;
  var editorModeBtns = [];

  function readSafeInsets() {
    if (!safeProbeEl || !window.getComputedStyle) {
      return { top: 0, right: 0, bottom: 0, left: 0 };
    }
    var st = window.getComputedStyle(safeProbeEl);
    return {
      top: parseFloat(st.paddingTop) || 0,
      right: parseFloat(st.paddingRight) || 0,
      bottom: parseFloat(st.paddingBottom) || 0,
      left: parseFloat(st.paddingLeft) || 0
    };
  }

  function dispatchKey(code, down) {
    if (!code) return;
    if (window.ApexTouchInput && typeof window.ApexTouchInput.setKey === 'function') {
      window.ApexTouchInput.setKey(code, down);
    } else {
      try {
        window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {
          code: code,
          key: code === 'ShiftLeft' ? 'Shift' : code,
          bubbles: true,
          cancelable: true
        }));
      } catch (e) {}
    }
  }

  function incKey(code) {
    if (!code) return;
    var next = (keyRefCount[code] || 0) + 1;
    keyRefCount[code] = next;
    if (next === 1) {
      dispatchKey(code, true);
    }
  }

  function decKey(code) {
    if (!code) return;
    var cur = keyRefCount[code] || 0;
    if (cur <= 1) {
      delete keyRefCount[code];
      dispatchKey(code, false);
    } else {
      keyRefCount[code] = cur - 1;
    }
  }

  function updateVisualActiveStates() {
    var steerEl = controlEls.steer;
    if (steerEl) {
      steerEl.classList.toggle('active-left', !!keyRefCount.ArrowLeft);
      steerEl.classList.toggle('active-right', !!keyRefCount.ArrowRight);
    }
    if (controlEls.brake) {
      controlEls.brake.classList.toggle('is-active', !!keyRefCount.ArrowDown);
    }
    if (controlEls.throttle) {
      controlEls.throttle.classList.toggle('is-active', !!keyRefCount.ArrowUp);
    }
    if (controlEls.handbrake) {
      controlEls.handbrake.classList.toggle('is-active', !!keyRefCount.ShiftLeft);
    }
  }

  function releaseAllInputs() {
    activePointers.clear();
    var codes = Object.keys(keyRefCount);
    codes.forEach(function (code) {
      delete keyRefCount[code];
      dispatchKey(code, false);
    });
    if (window.ApexTouchInput && typeof window.ApexTouchInput.releaseAll === 'function') {
      try {
        window.ApexTouchInput.releaseAll();
      } catch (e) {}
    }
    updateVisualActiveStates();
  }

  function resolveSteerKey(clientX, rect, currentKey) {
    if (!rect || rect.width <= 0) return currentKey || 'ArrowLeft';
    var centerX = rect.left + rect.width * 0.5;
    // Slight hysteresis when sliding across center to avoid flicker
    if (currentKey) {
      var hysteresis = rect.width * 0.04;
      if (currentKey === 'ArrowLeft' && clientX > centerX + hysteresis) return 'ArrowRight';
      if (currentKey === 'ArrowRight' && clientX < centerX - hysteresis) return 'ArrowLeft';
      return currentKey;
    }
    return clientX < centerX ? 'ArrowLeft' : 'ArrowRight';
  }

  var PEDAL_IDS = ['throttle', 'brake', 'handbrake'];

  function pointInRect(x, y, r, expandPx) {
    var pad = expandPx || 0;
    return (
      x >= r.left - pad &&
      x <= r.right + pad &&
      y >= r.top - pad &&
      y <= r.bottom + pad
    );
  }

  function resolvePedalControlAt(clientX, clientY, expandPx) {
    var i, id, el, r;
    // Exact hit first (priority matches APK: throttle -> brake -> handbrake)
    for (i = 0; i < PEDAL_IDS.length; i++) {
      id = PEDAL_IDS[i];
      el = controlEls[id];
      if (!el) continue;
      r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (pointInRect(clientX, clientY, r, 0)) return id;
    }
    if (!expandPx || expandPx <= 0) return null;
    // Expanded nearest-center fallback so sliding across gaps never drops input
    var bestId = null;
    var bestDistSq = Infinity;
    for (i = 0; i < PEDAL_IDS.length; i++) {
      id = PEDAL_IDS[i];
      el = controlEls[id];
      if (!el) continue;
      r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (pointInRect(clientX, clientY, r, expandPx)) {
        var cx = r.left + r.width * 0.5;
        var cy = r.top + r.height * 0.5;
        var dx = clientX - cx;
        var dy = clientY - cy;
        var dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestId = id;
        }
      }
    }
    return bestId;
  }

  function clampPlacementToViewport(id, nx, ny, scale) {
    var vw = window.innerWidth || (document.documentElement && document.documentElement.clientWidth) || 800;
    var vh = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 400;
    var el = controlEls[id];
    var insets = readSafeInsets();
    var s = clamp(scale, SCALE_MIN, SCALE_MAX);

    var halfW = el ? (el.offsetWidth * s) * 0.5 : 40 * s;
    var halfH = el ? (el.offsetHeight * s) * 0.5 : 40 * s;

    var minX = Math.min(vw * 0.5, insets.left + halfW + 4);
    var maxX = Math.max(vw * 0.5, vw - insets.right - halfW - 4);
    var minY = Math.min(vh * 0.5, insets.top + halfH + 4);
    var maxY = Math.max(vh * 0.5, vh - insets.bottom - halfH - 4);

    var px = clamp(nx * vw, minX, maxX);
    var py = clamp(ny * vh, minY, maxY);

    return {
      x: vw > 0 ? px / vw : 0.5,
      y: vh > 0 ? py / vh : 0.5,
      scale: s,
      px: px,
      py: py
    };
  }

  function applyLayout() {
    if (!padRootEl) return;
    padRootEl.style.setProperty('--wtpad-opacity', String(clamp(config.opacity, OPACITY_MIN, OPACITY_MAX)));

    CONTROL_IDS.forEach(function (id) {
      var el = controlEls[id];
      var p = config.placements[id];
      if (!el || !p) return;
      var clamped = clampPlacementToViewport(id, p.x, p.y, p.scale);
      el.style.setProperty('--wtpad-scale', clamped.scale.toFixed(3));
      el.style.left = clamped.px.toFixed(1) + 'px';
      el.style.top = clamped.py.toFixed(1) + 'px';
      el.classList.toggle('is-selected', editing && id === selectedId);
    });
  }

  function syncEditorUI() {
    if (!editorBarEl) return;
    var p = config.placements[selectedId] || { scale: 1.0 };
    if (editorSelectedPill) {
      editorSelectedPill.textContent = CONTROL_LABELS[selectedId] || selectedId;
    }
    if (editorScaleSlider) {
      editorScaleSlider.value = String(p.scale.toFixed(2));
    }
    if (editorScaleVal) {
      editorScaleVal.textContent = Math.round(p.scale * 100) + '%';
    }
    if (editorOpacitySlider) {
      editorOpacitySlider.value = String(config.opacity.toFixed(2));
    }
    if (editorOpacityVal) {
      editorOpacityVal.textContent = Math.round(config.opacity * 100) + '%';
    }
    editorModeBtns.forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-wtpad-mode') === config.mode);
    });
  }

  function shouldShowPad() {
    if (editing) return true;
    if (config.mode === 'hidden') return false;
    if (config.mode === 'auto' && !isTouchCapable()) return false;
    if (isPortraitOrientation()) return false;
    if (isHudEditMode()) return false;
    return detectGameScreen() === 'racing';
  }

  function updateVisibility() {
    if (!mounted) return;
    var portrait = isPortraitOrientation();
    if (rotateOverlayEl) {
      rotateOverlayEl.classList.toggle('hidden', !portrait);
    }

    var showPad = shouldShowPad();
    if (padRootEl) {
      padRootEl.classList.toggle('hidden', !showPad);
      padRootEl.classList.toggle('is-editing', editing);
    }
    if (editorBarEl) {
      editorBarEl.classList.toggle('hidden', !editing || portrait);
    }

    if (showPad) {
      applyLayout();
    }
    if (!showPad || editing || portrait) {
      if (activePointers.size > 0 || Object.keys(keyRefCount).length > 0) {
        releaseAllInputs();
      }
    }
  }

  function bindControlEvents(el, id) {
    el.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.stopPropagation();

      try {
        el.setPointerCapture(e.pointerId);
      } catch (err) {}

      if (editing) {
        selectedId = id;
        var p = config.placements[id];
        var vw = window.innerWidth || 1;
        var vh = window.innerHeight || 1;
        dragState = {
          id: id,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          originPxX: p.x * vw,
          originPxY: p.y * vh
        };
        el.classList.add('is-dragging');
        applyLayout();
        syncEditorUI();
        return;
      }

      if (!shouldShowPad()) return;

      var key = null;
      if (id === 'steer') {
        key = resolveSteerKey(e.clientX, el.getBoundingClientRect(), null);
      } else {
        key = CONTROL_KEYS[id];
      }
      if (!key) return;

      activePointers.set(e.pointerId, { controlId: id, key: key });
      incKey(key);
      triggerHaptic();
      updateVisualActiveStates();
    });

    el.addEventListener('pointermove', function (e) {
      if (editing) {
        if (!dragState || dragState.pointerId !== e.pointerId || dragState.id !== id) return;
        e.preventDefault();
        var vw = window.innerWidth || 1;
        var vh = window.innerHeight || 1;
        var nextX = (dragState.originPxX + (e.clientX - dragState.startX)) / vw;
        var nextY = (dragState.originPxY + (e.clientY - dragState.startY)) / vh;
        var clamped = clampPlacementToViewport(id, nextX, nextY, config.placements[id].scale);
        config.placements[id].x = clamped.x;
        config.placements[id].y = clamped.y;
        applyLayout();
        return;
      }

      var entry = activePointers.get(e.pointerId);
      if (!entry) return;
      e.preventDefault();

      if (entry.isSteer || id === 'steer') {
        var nextSteerKey = resolveSteerKey(e.clientX, el.getBoundingClientRect(), entry.key);
        if (nextSteerKey !== entry.key) {
          if (entry.key) decKey(entry.key);
          entry.key = nextSteerKey;
          incKey(nextSteerKey);
          triggerHaptic();
          updateVisualActiveStates();
        }
        return;
      }

      // Unified pedal slide handoff across throttle / brake / handbrake (matches APK PedalSlideTouchLayer)
      var nextPedalId = resolvePedalControlAt(e.clientX, e.clientY, 18);
      var nextPedalKey = nextPedalId ? CONTROL_KEYS[nextPedalId] : null;
      if (nextPedalKey !== entry.key) {
        if (entry.key) decKey(entry.key);
        entry.controlId = nextPedalId;
        entry.key = nextPedalKey;
        if (nextPedalKey) {
          incKey(nextPedalKey);
          triggerHaptic();
        }
        updateVisualActiveStates();
      }
    });

    function onPointerEnd(e) {
      if (editing && dragState && dragState.pointerId === e.pointerId) {
        dragState = null;
        el.classList.remove('is-dragging');
        saveConfig(config);
        return;
      }
      var entry = activePointers.get(e.pointerId);
      if (!entry) return;
      activePointers.delete(e.pointerId);
      if (entry.key) decKey(entry.key);
      updateVisualActiveStates();
    }

    el.addEventListener('pointerup', onPointerEnd);
    el.addEventListener('pointercancel', onPointerEnd);
    el.addEventListener('lostpointercapture', onPointerEnd);
    el.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });
  }

  function isFullscreenActive() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function lockLandscape() {
    try {
      if (screen && screen.orientation && typeof screen.orientation.lock === 'function') {
        var lockRes = screen.orientation.lock('landscape');
        if (lockRes && typeof lockRes.catch === 'function') {
          lockRes.catch(function () {});
        }
        return lockRes;
      }
    } catch (e) {}
    return null;
  }

  function enterFullscreenLandscape() {
    try {
      var docEl = document.documentElement;
      if (!isFullscreenActive() && docEl) {
        var req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
        if (typeof req === 'function') {
          var res = req.call(docEl, { navigationUI: 'hide' });
          if (res && typeof res.then === 'function') {
            return res
              .then(function () {
                lockLandscape();
                syncFullscreenButtons();
                setTimeout(updateVisibility, 120);
                setTimeout(updateVisibility, 360);
              })
              .catch(function () {
                lockLandscape();
                syncFullscreenButtons();
              });
          }
        }
      }
    } catch (e) {}
    lockLandscape();
    syncFullscreenButtons();
    setTimeout(updateVisibility, 120);
    setTimeout(updateVisibility, 360);
    return Promise.resolve();
  }

  function tryFullscreenAndLandscape() {
    if (fullscreenAttempted || !isTouchCapable()) return;
    fullscreenAttempted = true;
    enterFullscreenLandscape();
  }

  var fsHeaderBtnEl = null;
  var rotateFsHintEl = null;

  function syncFullscreenButtons() {
    var fs = isFullscreenActive();
    if (fsHeaderBtnEl) {
      fsHeaderBtnEl.classList.toggle('is-active', fs);
      fsHeaderBtnEl.textContent = fs ? '⛶ 전체화면 ON' : '⛶ 전체화면';
    }
  }

  function openEditor() {
    if (!mounted) buildDOM();
    if (editing) return;
    editing = true;
    dragState = null;
    releaseAllInputs();
    if (window.ApexTouchInput && typeof window.ApexTouchInput.setPadEditMode === 'function') {
      try {
        window.ApexTouchInput.setPadEditMode(true);
      } catch (e) {}
    }
    syncEditorUI();
    updateVisibility();
  }

  function closeEditor() {
    if (!editing) return;
    editing = false;
    dragState = null;
    Object.keys(controlEls).forEach(function (id) {
      if (controlEls[id]) controlEls[id].classList.remove('is-dragging');
    });
    saveConfig(config);
    if (window.ApexTouchInput && typeof window.ApexTouchInput.setPadEditMode === 'function') {
      try {
        window.ApexTouchInput.setPadEditMode(false);
      } catch (e) {}
    }
    updateVisibility();
  }

  function resetLayout() {
    config = cloneDefaults();
    saveConfig(config);
    applyLayout();
    syncEditorUI();
    updateVisibility();
  }

  function buildControl(id, className, ariaLabel, innerHtml) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'wtpad-btn-' + id;
    btn.className = 'wtpad-control ' + className;
    btn.setAttribute('data-wtpad-id', id);
    btn.setAttribute('aria-label', ariaLabel);
    btn.innerHTML = innerHtml;
    bindControlEvents(btn, id);
    return btn;
  }

  function buildDOM() {
    if (mounted || !document.body) return;
    mounted = true;

    // Safe area CSS inset probe
    safeProbeEl = document.createElement('div');
    safeProbeEl.id = 'apex-web-safe-probe';
    safeProbeEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(safeProbeEl);

    // Touch pad root
    padRootEl = document.createElement('div');
    padRootEl.id = 'apex-web-touch-pad';
    padRootEl.className = 'hidden';

    controlEls.steer = buildControl(
      'steer',
      'wtpad-steer',
      '좌우 조향',
      '<span class="wtpad-steer-half wtpad-steer-left">' + SVGS.steerLeft + '</span>' +
      '<span class="wtpad-steer-divider" aria-hidden="true"></span>' +
      '<span class="wtpad-steer-half wtpad-steer-right">' + SVGS.steerRight + '</span>'
    );
    controlEls.brake = buildControl('brake', 'wtpad-brake', '브레이크', SVGS.brake);
    controlEls.throttle = buildControl('throttle', 'wtpad-throttle', '액셀', SVGS.throttle);
    controlEls.handbrake = buildControl('handbrake', 'wtpad-handbrake', '사이드브레이크', SVGS.handbrake);

    CONTROL_IDS.forEach(function (id) {
      padRootEl.appendChild(controlEls[id]);
    });
    document.body.appendChild(padRootEl);

    // Floating compact pad editor toolbar
    editorBarEl = document.createElement('div');
    editorBarEl.id = 'apex-web-pad-editor-bar';
    editorBarEl.className = 'hidden';
    editorBarEl.innerHTML =
      '<div class="wtpe-head">' +
        '<div class="wtpe-title">' +
          '<span>패드 편집</span>' +
          '<span id="wtpe-selected-pill" class="wtpe-selected-pill">조향 (L/R)</span>' +
        '</div>' +
        '<div class="wtpe-actions">' +
          '<button type="button" id="wtpe-reset-btn" class="wtpe-btn">초기화</button>' +
          '<button type="button" id="wtpe-done-btn" class="wtpe-btn wtpe-btn-done">완료</button>' +
        '</div>' +
      '</div>' +
      '<div class="wtpe-row">' +
        '<span class="wtpe-label">크기</span>' +
        '<input type="range" id="wtpe-scale-slider" class="wtpe-slider" min="' + SCALE_MIN + '" max="' + SCALE_MAX + '" step="0.01" />' +
        '<span id="wtpe-scale-val" class="wtpe-val">100%</span>' +
      '</div>' +
      '<div class="wtpe-row">' +
        '<span class="wtpe-label">투명도</span>' +
        '<input type="range" id="wtpe-opacity-slider" class="wtpe-slider" min="' + OPACITY_MIN + '" max="' + OPACITY_MAX + '" step="0.01" />' +
        '<span id="wtpe-opacity-val" class="wtpe-val">85%</span>' +
      '</div>' +
      '<div class="wtpe-mode-row">' +
        '<span class="wtpe-label">표시</span>' +
        '<div class="wtpe-modes">' +
          '<button type="button" class="wtpe-mode-btn" data-wtpad-mode="auto">자동</button>' +
          '<button type="button" class="wtpe-mode-btn" data-wtpad-mode="always">항상</button>' +
          '<button type="button" class="wtpe-mode-btn" data-wtpad-mode="hidden">숨김</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(editorBarEl);

    editorSelectedPill = editorBarEl.querySelector('#wtpe-selected-pill');
    editorScaleSlider = editorBarEl.querySelector('#wtpe-scale-slider');
    editorScaleVal = editorBarEl.querySelector('#wtpe-scale-val');
    editorOpacitySlider = editorBarEl.querySelector('#wtpe-opacity-slider');
    editorOpacityVal = editorBarEl.querySelector('#wtpe-opacity-val');
    editorModeBtns = Array.prototype.slice.call(editorBarEl.querySelectorAll('.wtpe-mode-btn'));

    editorScaleSlider.addEventListener('input', function () {
      var v = clamp(parseFloat(editorScaleSlider.value), SCALE_MIN, SCALE_MAX);
      config.placements[selectedId].scale = v;
      editorScaleVal.textContent = Math.round(v * 100) + '%';
      applyLayout();
      saveConfig(config);
    });

    editorOpacitySlider.addEventListener('input', function () {
      var v = clamp(parseFloat(editorOpacitySlider.value), OPACITY_MIN, OPACITY_MAX);
      config.opacity = v;
      editorOpacityVal.textContent = Math.round(v * 100) + '%';
      applyLayout();
      saveConfig(config);
    });

    editorModeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-wtpad-mode');
        if (!VALID_MODES[mode]) return;
        config.mode = mode;
        saveConfig(config);
        syncEditorUI();
      });
    });

    editorBarEl.querySelector('#wtpe-reset-btn').addEventListener('click', function () {
      resetLayout();
    });

    editorBarEl.querySelector('#wtpe-done-btn').addEventListener('click', function () {
      closeEditor();
    });

    // App-wide portrait rotate-to-landscape overlay
    rotateOverlayEl = document.createElement('div');
    rotateOverlayEl.id = 'apex-rotate-overlay';
    rotateOverlayEl.className = 'hidden';
    rotateOverlayEl.setAttribute('role', 'dialog');
    rotateOverlayEl.setAttribute('aria-modal', 'true');
    rotateOverlayEl.innerHTML =
      '<div class="wtro-card">' +
        '<div class="wtro-icon">' + SVGS.rotatePhone + '</div>' +
        '<div class="wtro-badge">APEX CIRCUIT</div>' +
        '<h2 class="wtro-title">가로 모드로 회전해 주세요</h2>' +
        '<p class="wtro-desc">최적의 레이싱 화면과 멀티터치 조작을 위해<br />기기를 가로 방향으로 돌려주세요.</p>' +
        '<button type="button" id="wtro-fs-btn" class="wtro-fs-btn">⛶ 전체화면 + 가로 화면</button>' +
        '<p id="wtro-hint" class="wtro-hint">자동 회전이 안 되면 브라우저 설정 또는 기기를 직접 돌려주세요.</p>' +
      '</div>';
    document.body.appendChild(rotateOverlayEl);

    rotateFsHintEl = rotateOverlayEl.querySelector('#wtro-hint');
    var rotateFsBtn = rotateOverlayEl.querySelector('#wtro-fs-btn');
    if (rotateFsBtn) {
      rotateFsBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        enterFullscreenLandscape();
      });
    }

    // Quick fullscreen + landscape button in the title top bar (web mode only)
    var titleTopRight = document.querySelector('.title-top-right');
    if (titleTopRight && !document.getElementById('wtpad-fs-quick-btn')) {
      fsHeaderBtnEl = document.createElement('button');
      fsHeaderBtnEl.type = 'button';
      fsHeaderBtnEl.id = 'wtpad-fs-quick-btn';
      fsHeaderBtnEl.className = 'lowspec-quick-btn wtpad-fs-quick-btn';
      fsHeaderBtnEl.title = '전체화면 + 가로 고정';
      fsHeaderBtnEl.textContent = '⛶ 전체화면';
      fsHeaderBtnEl.addEventListener('click', function () {
        if (isFullscreenActive()) {
          try {
            var exit = document.exitFullscreen || document.webkitExitFullscreen;
            if (typeof exit === 'function') exit.call(document);
          } catch (e) {}
        } else {
          enterFullscreenLandscape();
        }
        fsHeaderBtnEl.blur();
      });
      var optBtn = document.getElementById('title-options-btn');
      if (optBtn && optBtn.parentNode === titleTopRight) {
        titleTopRight.insertBefore(fsHeaderBtnEl, optBtn);
      } else {
        titleTopRight.appendChild(fsHeaderBtnEl);
      }
      syncFullscreenButtons();
    }

    document.addEventListener('fullscreenchange', syncFullscreenButtons);
    document.addEventListener('webkitfullscreenchange', syncFullscreenButtons);

    // Observe screen / modal / HUD edit changes
    var watchedIds = [
      'title-screen',
      'title-map-panel',
      'garage-overlay',
      'race-hud',
      'hud-mobile-menu-backdrop',
      'spectator-panel',
      'finish-modal',
      'records-modal',
      'volume-mixer-modal',
      'title-car-modal',
      'nickname-modal',
      'admin-pin-modal'
    ];
    if (typeof MutationObserver === 'function') {
      var observer = new MutationObserver(updateVisibility);
      watchedIds.forEach(function (id) {
        var el = document.getElementById(id);
        if (el) {
          observer.observe(el, { attributes: true, attributeFilter: ['class'] });
        }
      });
    }

    // Window & lifecycle listeners
    window.addEventListener('resize', updateVisibility);
    window.addEventListener('orientationchange', function () {
      setTimeout(updateVisibility, 120);
      setTimeout(updateVisibility, 360);
    });
    if (window.matchMedia) {
      try {
        var mq = window.matchMedia('(orientation: portrait)');
        if (mq && typeof mq.addEventListener === 'function') {
          mq.addEventListener('change', updateVisibility);
        }
      } catch (e) {}
    }

    window.addEventListener('blur', releaseAllInputs);
    window.addEventListener('pagehide', releaseAllInputs);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) releaseAllInputs();
    });

    window.addEventListener('keydown', function (e) {
      if (editing && e.code === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeEditor();
      }
    }, true);

    // First user gesture: gracefully request fullscreen + landscape orientation lock
    window.addEventListener('pointerdown', tryFullscreenAndLandscape, { once: true, passive: true });
    window.addEventListener('click', tryFullscreenAndLandscape, { once: true, passive: true });

    // Web-only Back button / swipe guard (mirrors APK MainActivity.kt BackHandler)
    function ensureBackGuardState() {
      try {
        if (!window.history || typeof window.history.pushState !== 'function') return;
        if (!window.history.state || !window.history.state.apexBackGuard) {
          window.history.pushState({ apexBackGuard: true }, '', window.location.href);
        }
      } catch (e) {}
    }

    function dispatchEscapeKey() {
      releaseAllInputs();
      try {
        var opts = { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true };
        window.dispatchEvent(new KeyboardEvent('keydown', opts));
        window.dispatchEvent(new KeyboardEvent('keyup', opts));
      } catch (e) {}
    }

    function handleWebBackAction() {
      if (editing) {
        closeEditor();
        return;
      }
      if (isHudEditMode()) {
        if (window.ApexTouchInput && typeof window.ApexTouchInput.exitHudEditMode === 'function') {
          window.ApexTouchInput.exitHudEditMode();
        }
        return;
      }
      var menuBd = document.getElementById('hud-mobile-menu-backdrop');
      if (menuBd && !menuBd.classList.contains('hidden')) {
        dispatchEscapeKey();
        if (!menuBd.classList.contains('hidden')) {
          menuBd.classList.add('hidden');
          var gearBtn = document.getElementById('hud-mobile-more-btn');
          if (gearBtn) gearBtn.classList.remove('active');
        }
        return;
      }
      var screen = detectGameScreen();
      if (screen === 'title_map') {
        if (window.ApexTouchInput && typeof window.ApexTouchInput.closeTitleMap === 'function') {
          window.ApexTouchInput.closeTitleMap();
        } else {
          dispatchEscapeKey();
        }
        return;
      }
      if (screen === 'garage') {
        if (window.ApexTouchInput && typeof window.ApexTouchInput.returnToTitle === 'function') {
          window.ApexTouchInput.returnToTitle();
        } else {
          dispatchEscapeKey();
        }
        return;
      }
      if (screen === 'racing' || screen === 'spectator' || screen === 'modal' || screen === 'finish') {
        dispatchEscapeKey();
      }
    }

    ensureBackGuardState();
    window.addEventListener('pointerdown', ensureBackGuardState, { passive: true });
    window.addEventListener('popstate', function () {
      handleWebBackAction();
      ensureBackGuardState();
    });

    syncEditorUI();
    updateVisibility();
    setTimeout(updateVisibility, 250);
    setTimeout(updateVisibility, 900);
  }

  window.ApexWebTouchPad = {
    isAvailable: function () { return true; },
    openEditor: openEditor,
    closeEditor: closeEditor,
    isEditing: function () { return editing; },
    resetLayout: resetLayout,
    enterFullscreenLandscape: enterFullscreenLandscape,
    isFullscreen: isFullscreenActive,
    getConfig: function () { return JSON.parse(JSON.stringify(config)); }
  };

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', buildDOM);
  } else {
    buildDOM();
  }
})();
