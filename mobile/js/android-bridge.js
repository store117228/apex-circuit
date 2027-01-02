/* =====================================================================
   APEX CIRCUIT — Android Mobile Runtime & Native Touch Bridge
   Separates Mobile HUD storage from PC, enforces AT-only & 60fps mobile UX,
   and provides the in-race popup menu + native pad editor bridge.
   ===================================================================== */
(function () {
  'use strict';

  // Mark runtime as dedicated Mobile/Android build before other scripts boot
  window.APEX_MOBILE = true;
  if (document.documentElement) {
    document.documentElement.classList.add('apex-mobile');
  }

  var PC_ONLY_KEYS = {
    apex_circuit_hud_layout_v4: true,
    apex_circuit_hud_user_default_v1: true
  };

  // 1. Seed existing apex_save.json once on first install, excluding PC HUD coordinates.
  try {
    var SEED_FLAG = 'apex_circuit_android_seeded_v2';
    var HUD_MIGRATED_FLAG = 'apex_circuit_mobile_hud_migrated_v2';

    // Remove legacy PC HUD coordinates if previously seeded by v1 APK
    if (!window.localStorage.getItem(HUD_MIGRATED_FLAG)) {
      window.localStorage.removeItem('apex_circuit_hud_layout_v4');
      window.localStorage.removeItem('apex_circuit_hud_user_default_v1');
      window.localStorage.setItem(HUD_MIGRATED_FLAG, '1');
    }

    if (!window.localStorage.getItem(SEED_FLAG)) {
      var hasExistingRecords = !!window.localStorage.getItem('apex_circuit_records_v1');
      if (!hasExistingRecords) {
        var xhr = new XMLHttpRequest();
        xhr.open('GET', 'assets/apex_save.json', false);
        xhr.send(null);
        if (xhr.status >= 200 && xhr.status < 300 && xhr.responseText) {
          var parsed = JSON.parse(xhr.responseText);
          var keys = parsed && parsed.keys ? parsed.keys : parsed;
          if (keys && typeof keys === 'object') {
            Object.keys(keys).forEach(function (k) {
              if (k.indexOf('apex_circuit_') === 0 && !PC_ONLY_KEYS[k] && keys[k] != null) {
                window.localStorage.setItem(
                  k,
                  typeof keys[k] === 'string' ? keys[k] : JSON.stringify(keys[k])
                );
              }
            });
          }
        }
      }
      window.localStorage.setItem(SEED_FLAG, '1');
    }
  } catch (e) {}

  // 2. Virtual keyboard dispatcher for Jetpack Compose multi-touch gamepad.
  var KEY_NAME_MAP = {
    ArrowLeft: 'ArrowLeft',
    ArrowRight: 'ArrowRight',
    ArrowUp: 'ArrowUp',
    ArrowDown: 'ArrowDown',
    KeyW: 'w',
    KeyA: 'a',
    KeyS: 's',
    KeyD: 'd',
    KeyC: 'c',
    KeyR: 'r',
    KeyT: 't',
    KeyL: 'l',
    KeyM: 'm',
    KeyB: 'b',
    KeyH: 'h',
    ShiftLeft: 'Shift',
    Space: ' ',
    Escape: 'Escape'
  };

  var pressedCodes = Object.create(null);
  var padEditMode = false;
  var padEditOpenedAt = 0;
  var nativePadEditSynced = false;
  var lastOverlayTapBtn = null;
  var lastOverlayTapAt = 0;

  function clearFallbackPadEdit() {
    if (
      padEditMode &&
      !nativePadEditSynced &&
      !(window.ApexWebTouchPad && typeof window.ApexWebTouchPad.isEditing === 'function' && window.ApexWebTouchPad.isEditing()) &&
      (Date.now() - padEditOpenedAt) > 250
    ) {
      padEditMode = false;
    }
  }

  function fireKey(type, code) {
    var ev = new KeyboardEvent(type, {
      code: code,
      key: KEY_NAME_MAP[code] || code,
      bubbles: true,
      cancelable: true
    });
    window.dispatchEvent(ev);
  }

  function closeInRaceMenuPopup() {
    var backdrop = document.getElementById('hud-mobile-menu-backdrop');
    var moreBtn = document.getElementById('hud-mobile-more-btn');
    if (backdrop && !backdrop.classList.contains('hidden')) {
      backdrop.classList.add('hidden');
      if (moreBtn) moreBtn.classList.remove('active');
      reportStateNow();
      return true;
    }
    return false;
  }

  window.addEventListener(
    'pointerdown',
    function () {
      clearFallbackPadEdit();
    },
    true
  );

  window.ApexTouchInput = {
    setKey: function (code, down) {
      if (!code) return;
      if (down) {
        clearFallbackPadEdit();
        if (pressedCodes[code]) return;
        pressedCodes[code] = true;
        fireKey('keydown', code);
      } else {
        if (!pressedCodes[code]) return;
        delete pressedCodes[code];
        fireKey('keyup', code);
      }
    },
    releaseAll: function () {
      Object.keys(pressedCodes).forEach(function (code) {
        delete pressedCodes[code];
        fireKey('keyup', code);
      });
    },
    pressOnce: function (code) {
      if (!code) return;
      fireKey('keydown', code);
      setTimeout(function () {
        fireKey('keyup', code);
      }, 40);
    },
    handleOverlayTap: function (fx, fy) {
      if (padEditMode) return false;
      var raceHud = document.getElementById('race-hud');
      if (raceHud && raceHud.classList.contains('hud-edit-mode')) return false;

      var nx = Number(fx);
      var ny = Number(fy);
      if (!isFinite(nx) || !isFinite(ny)) return false;

      var vw = window.innerWidth || (document.documentElement && document.documentElement.clientWidth) || 0;
      var vh = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
      if (vw <= 0 || vh <= 0) return false;

      var x = Math.max(0, Math.min(vw - 1, nx * vw));
      var y = Math.max(0, Math.min(vh - 1, ny * vh));
      var hit = document.elementFromPoint(x, y);
      if (!hit || !hit.closest) return false;

      var btn = hit.closest('button, [role="button"]');
      if (!btn || btn.disabled || btn.getAttribute('aria-disabled') === 'true') return false;

      if (window.getComputedStyle) {
        var style = window.getComputedStyle(btn);
        if (
          style &&
          (style.display === 'none' ||
            style.visibility === 'hidden' ||
            style.pointerEvents === 'none' ||
            parseFloat(style.opacity) === 0)
        ) {
          return false;
        }
      }

      var now = Date.now();
      if (btn === lastOverlayTapBtn && (now - lastOverlayTapAt) < 90) {
        return false;
      }
      lastOverlayTapBtn = btn;
      lastOverlayTapAt = now;

      btn.click();
      return true;
    },
    isInRaceMenuOpen: function () {
      return isVisible('hud-mobile-menu-backdrop');
    },
    isPadEditMode: function () {
      return !!padEditMode;
    },
    setPadEditMode: function (editing) {
      nativePadEditSynced = true;
      padEditMode = !!editing;
      if (padEditMode) {
        padEditOpenedAt = Date.now();
        window.ApexTouchInput.releaseAll();
      } else {
        padEditOpenedAt = 0;
      }
      reportStateNow();
    },
    closeInRaceMenu: function () {
      return closeInRaceMenuPopup();
    },
    exitHudEditMode: function () {
      var hudEditBtn = document.getElementById('hud-edit-btn');
      var raceHud = document.getElementById('race-hud');
      if (raceHud && raceHud.classList.contains('hud-edit-mode')) {
        if (hudEditBtn) {
          hudEditBtn.click();
        } else {
          raceHud.classList.remove('hud-edit-mode');
        }
      }
    },
    closeTitleMap: function () {
      var closeBtn = document.getElementById('title-map-close');
      if (closeBtn) {
        closeBtn.click();
      } else {
        var panel = document.getElementById('title-map-panel');
        if (panel) panel.classList.add('hidden');
      }
    },
    returnToTitle: function () {
      var btn = document.getElementById('return-title-btn');
      if (btn) btn.click();
    },
    setGraphicsQuality: function (preset) {
      if (window.ApexGraphicsControl && typeof window.ApexGraphicsControl.setQuality === 'function') {
        try {
          window.ApexGraphicsControl.setQuality(preset);
        } catch (e) {}
      }
    },
    setAudioPaused: function (paused) {
      var sound = window.ApexSoundEngine;
      if (!sound) return;
      try {
        if (paused && typeof sound.suspend === 'function') {
          sound.suspend();
        } else if (!paused && typeof sound.resume === 'function') {
          sound.resume();
        }
      } catch (e) {}
    }
  };

  // Intercept Escape (Android Back) when the in-race menu popup is open
  window.addEventListener(
    'keydown',
    function (e) {
      if (e.code === 'Escape' && closeInRaceMenuPopup()) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );

  // 3. Report active game screen & HUD edit mode to Android host.
  var lastReported = '';
  var lastHudEditing = null;

  function isVisible(id) {
    var el = document.getElementById(id);
    if (!el) return false;
    return !el.classList.contains('hidden');
  }

  function detectGameScreen() {
    if (
      isVisible('nickname-modal') ||
      isVisible('admin-pin-modal') ||
      isVisible('hud-mobile-menu-backdrop') ||
      isVisible('records-modal') ||
      isVisible('volume-mixer-modal') ||
      isVisible('title-car-modal') ||
      isVisible('garage-tuning-modal')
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

  function reportStateNow() {
    var screen = detectGameScreen();
    if (screen !== lastReported) {
      lastReported = screen;
      if (screen !== 'racing') {
        window.ApexTouchInput.releaseAll();
      }
      if (window.ApexAndroidBridge && typeof window.ApexAndroidBridge.onGameStateChanged === 'function') {
        try {
          window.ApexAndroidBridge.onGameStateChanged(screen);
        } catch (e) {}
      }
    }

    var raceHud = document.getElementById('race-hud');
    var hudEditing = !!(raceHud && raceHud.classList.contains('hud-edit-mode'));
    if (hudEditing !== lastHudEditing) {
      lastHudEditing = hudEditing;
      if (hudEditing) {
        window.ApexTouchInput.releaseAll();
      }
      if (window.ApexAndroidBridge && typeof window.ApexAndroidBridge.onHudEditModeChanged === 'function') {
        try {
          window.ApexAndroidBridge.onHudEditModeChanged(hudEditing);
        } catch (e) {}
      }
    }
  }

  function createQuickActionBtn(id, icon, label, title, onClick) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = id;
    btn.className = 'rm-rail-btn';
    btn.title = title;
    btn.innerHTML = '<span class="rm-rail-ico">' + icon + '</span><span class="rm-rail-lbl">' + label + '</span>';
    btn.addEventListener('click', function () {
      onClick(btn);
      btn.blur();
    });
    return btn;
  }

  function injectMobileQuickRailButtons() {
    var rail = document.getElementById('hud-quick-rail');
    if (!rail || document.getElementById('hud-mobile-more-btn')) return;

    var raceHud = document.getElementById('race-hud');
    if (!raceHud) return;

    // Prevent standalone quick buttons from firing camera/reset clicks while dragging in HUD Edit Mode
    if (!raceHud._mobileQuickEditGuard) {
      raceHud._mobileQuickEditGuard = true;
      raceHud.addEventListener(
        'click',
        function (e) {
          if (!raceHud.classList.contains('hud-edit-mode')) return;
          if (e.target && e.target.closest && e.target.closest('.mobile-quick-btn')) {
            e.preventDefault();
            e.stopImmediatePropagation();
          }
        },
        true
      );
    }

    // Sync live ON/OFF visual state for driving option toggles inside the popup
    function syncMenuOptionStates() {
      var opts = window.ApexMobileOptions || {};
      var lineBtn = document.getElementById('hud-mobile-line-btn');
      var tcsBtn = document.getElementById('hud-mobile-tcs-btn');
      var detailBtn = document.getElementById('hud-btn-detail');
      var lowspecBtn = document.getElementById('hud-btn-lowspec');

      if (lineBtn) {
        var lineOn = opts.showRacingLine !== false;
        lineBtn.classList.toggle('opt-on', lineOn);
        var lineLbl = lineBtn.querySelector('.rm-rail-lbl');
        if (lineLbl) lineLbl.textContent = lineOn ? '라인 ON' : '라인 OFF';
      }
      if (tcsBtn) {
        var tcsLamp = document.getElementById('hud-tcs-lamp');
        var tcsOn =
          opts.tcsEnabled !== undefined
            ? !!opts.tcsEnabled
            : !(tcsLamp && tcsLamp.classList.contains('off'));
        tcsBtn.classList.toggle('opt-on', tcsOn);
        var tcsLbl = tcsBtn.querySelector('.rm-rail-lbl');
        if (tcsLbl) tcsLbl.textContent = tcsOn ? 'TCS ON' : 'TCS OFF';
      }
      if (detailBtn) {
        var detOn = detailBtn.classList.contains('active');
        detailBtn.classList.toggle('opt-on', detOn);
        var detLbl = detailBtn.querySelector('.rm-rail-lbl');
        if (detLbl) detLbl.textContent = detOn ? '코스맵 ON' : '코스맵 OFF';
      }
      if (lowspecBtn) {
        var lowOn = lowspecBtn.classList.contains('active');
        lowspecBtn.classList.toggle('opt-on', lowOn);
      }
    }

    // Build grouped, slim centered popup modal with backdrop for in-race menu (pauses race)
    var backdrop = document.getElementById('hud-mobile-menu-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'hud-mobile-menu-backdrop';
      backdrop.className = 'mobile-menu-backdrop hidden';

      var card = document.createElement('div');
      card.id = 'hud-mobile-more-menu';
      card.className = 'mobile-more-menu';

      var head = document.createElement('div');
      head.className = 'mobile-menu-head';
      head.innerHTML =
        '<div class="mobile-menu-title"><span class="mobile-pause-pill">⏸ 일시정지</span> 주행 메뉴</div>' +
        '<button type="button" id="hud-mobile-menu-close" class="mobile-menu-close" aria-label="계속 주행">▶ 계속</button>';

      var secActionsTitle = document.createElement('div');
      secActionsTitle.className = 'mobile-menu-sec-title';
      secActionsTitle.textContent = '메뉴';

      var actionsGrid = document.createElement('div');
      actionsGrid.id = 'hud-mobile-menu-grid';
      actionsGrid.className = 'mobile-menu-grid';

      var secOptsTitle = document.createElement('div');
      secOptsTitle.className = 'mobile-menu-sec-title';
      secOptsTitle.textContent = '주행 옵션';

      var optsGrid = document.createElement('div');
      optsGrid.id = 'hud-mobile-options-grid';
      optsGrid.className = 'mobile-menu-grid mobile-options-grid';

      card.appendChild(head);
      card.appendChild(secActionsTitle);
      card.appendChild(actionsGrid);
      card.appendChild(secOptsTitle);
      card.appendChild(optsGrid);
      backdrop.appendChild(card);
      (document.body || raceHud).appendChild(backdrop);

      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop && Date.now() - (backdrop._openedAt || 0) > 380) {
          closeInRaceMenuPopup();
        }
      });
      var closeX = head.querySelector('#hud-mobile-menu-close');
      if (closeX) {
        closeX.addEventListener('click', function () {
          closeInRaceMenuPopup();
        });
      }
    }

    var menuGrid = document.getElementById('hud-mobile-menu-grid');
    var optionsGrid = document.getElementById('hud-mobile-options-grid');

    var padBtn = createQuickActionBtn(
      'hud-mobile-pad-btn',
      '🎮',
      '패드 편집',
      '터치 버튼 위치·크기 편집',
      function () {
        closeInRaceMenuPopup();
        window.ApexTouchInput.releaseAll();
        padEditMode = true;
        padEditOpenedAt = Date.now();
        if (window.ApexAndroidBridge && typeof window.ApexAndroidBridge.openPadEditor === 'function') {
          try {
            window.ApexAndroidBridge.openPadEditor();
          } catch (e) {}
        } else if (window.ApexWebTouchPad && typeof window.ApexWebTouchPad.openEditor === 'function') {
          try {
            window.ApexWebTouchPad.openEditor();
          } catch (e) {}
        }
      }
    );
    padBtn.classList.add('rm-rail-mobile-pad');

    // Minimalist top-right Pause icon button (same size as Gear, sits directly above it) -> opens unified ESC menu
    var pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.id = 'hud-mobile-pause-btn';
    pauseBtn.className = 'rm-rail-btn rm-rail-mobile-pause';
    pauseBtn.title = '일시정지 / ESC 메뉴 열기';
    pauseBtn.setAttribute('aria-label', '일시정지 / ESC 메뉴 열기');
    pauseBtn.innerHTML =
      '<svg class="rm-pause-ico" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">' +
        '<rect x="6" y="4.5" width="4.2" height="15" rx="1.4"></rect>' +
        '<rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4"></rect>' +
      '</svg>';
    var lastPauseTap = 0;
    var triggerPause = function (e) {
      var now = Date.now();
      if (e) e.stopPropagation();
      if (now - lastPauseTap < 320) return;
      lastPauseTap = now;
      closeInRaceMenuPopup();
      if (window.ApexTouchInput) {
        if (typeof window.ApexTouchInput.releaseAll === 'function') {
          window.ApexTouchInput.releaseAll();
        }
        if (typeof window.ApexTouchInput.pressOnce === 'function') {
          window.ApexTouchInput.pressOnce('Escape');
        }
      }
      pauseBtn.blur();
    };
    pauseBtn.addEventListener('pointerup', function (e) {
      if (e.pointerType === 'touch') {
        e.preventDefault();
        triggerPause(e);
      }
    });
    pauseBtn.addEventListener('click', triggerPause);

    // Minimalist top-right Gear icon button to open the centered in-race menu popup
    var moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.id = 'hud-mobile-more-btn';
    moreBtn.className = 'rm-rail-btn rm-rail-mobile-gear';
    moreBtn.title = '주행 메뉴 열기';
    moreBtn.setAttribute('aria-label', '주행 메뉴 열기');
    moreBtn.innerHTML = '<span class="rm-gear-ico" aria-hidden="true">⚙️</span>';
    var lastMoreTap = 0;
    var triggerMore = function (e) {
      var now = Date.now();
      if (e) e.stopPropagation();
      if (now - lastMoreTap < 320) return;
      lastMoreTap = now;
      var bd = document.getElementById('hud-mobile-menu-backdrop');
      if (!bd) return;
      var nextOpen = bd.classList.contains('hidden');
      if (nextOpen) bd._openedAt = now;
      bd.classList.toggle('hidden', !nextOpen);
      moreBtn.classList.toggle('active', nextOpen);
      if (nextOpen) {
        window.ApexTouchInput.releaseAll();
        syncMenuOptionStates();
      }
      reportStateNow();
      moreBtn.blur();
    };
    moreBtn.addEventListener('pointerup', function (e) {
      if (e.pointerType === 'touch') {
        e.preventDefault();
        triggerMore(e);
      }
    });
    moreBtn.addEventListener('click', triggerMore);

    var escBtn = document.getElementById('hud-esc-btn');
    var camBtn = document.getElementById('hud-btn-cam');
    var oldSep = rail.querySelector('.rm-rail-sep');
    if (oldSep) oldSep.remove();

    // Hide duplicate HUD save/reset buttons from the popup (kept inside HUD Edit Mode bar)
    ['#hud-save-default-btn', '#hud-reset-btn'].forEach(function (sel) {
      var dup = rail.querySelector(sel);
      if (dup) dup.style.display = 'none';
    });

    // Group 1: Main Actions (close popup on tap)
    if (menuGrid) {
      if (escBtn) {
        var escLbl = escBtn.querySelector('.rm-rail-lbl');
        if (escLbl) escLbl.textContent = '차고지';
        escBtn.addEventListener('click', function () {
          closeInRaceMenuPopup();
        });
        menuGrid.appendChild(escBtn);
      }

      ['#hud-btn-pit'].forEach(function (sel) {
        var el = rail.querySelector(sel);
        if (el) {
          el.addEventListener('click', function () {
            closeInRaceMenuPopup();
          });
          menuGrid.appendChild(el);
        }
      });

      menuGrid.appendChild(padBtn);

      if (!window.ApexAndroidBridge) {
        var fsBtn = createQuickActionBtn(
          'hud-mobile-fullscreen-btn',
          '⛶',
          '전체화면',
          '전체화면 + 가로 고정',
          function () {
            closeInRaceMenuPopup();
            if (window.ApexWebTouchPad && typeof window.ApexWebTouchPad.enterFullscreenLandscape === 'function') {
              window.ApexWebTouchPad.enterFullscreenLandscape();
            }
          }
        );
        menuGrid.appendChild(fsBtn);
      }

      ['#hud-edit-btn', '.rm-rail-vol', '#hud-ta-result-btn'].forEach(function (sel) {
        var el = rail.querySelector(sel);
        if (el) {
          if (el.classList.contains('rm-rail-vol')) {
            el.title = '게임 설정 (사운드 · 그래픽)';
            var volIco = el.querySelector('.rm-rail-ico');
            var volLbl = el.querySelector('.rm-rail-lbl');
            if (volIco) {
              volIco.removeAttribute('data-vol-icon');
              volIco.textContent = '⚙️';
            }
            if (volLbl) {
              volLbl.removeAttribute('data-volume-pct');
              volLbl.textContent = '게임 설정';
            }
          }
          el.addEventListener('click', function () {
            closeInRaceMenuPopup();
          });
          menuGrid.appendChild(el);
        }
      });
    }

    // Group 2: Driving Options (live ON/OFF toggles; stay open for quick multi-toggle except UI 숨김)
    if (optionsGrid) {
      var detailBtn = rail.querySelector('#hud-btn-detail');
      if (detailBtn) {
        detailBtn.addEventListener('click', function () {
          setTimeout(syncMenuOptionStates, 20);
        });
        optionsGrid.appendChild(detailBtn);
      }

      optionsGrid.appendChild(
        createQuickActionBtn(
          'hud-mobile-line-btn',
          '🛣️',
          '라인 ON',
          '레이싱 라인 표시/숨김',
          function () {
            window.ApexTouchInput.pressOnce('KeyL');
            setTimeout(syncMenuOptionStates, 60);
          }
        )
      );

      optionsGrid.appendChild(
        createQuickActionBtn(
          'hud-mobile-tcs-btn',
          '🛡️',
          'TCS ON',
          'TCS 차체 자세제어 토글',
          function () {
            window.ApexTouchInput.pressOnce('KeyT');
            setTimeout(syncMenuOptionStates, 60);
          }
        )
      );

      var lowspecBtn = rail.querySelector('#hud-btn-lowspec');
      if (lowspecBtn) {
        lowspecBtn.addEventListener('click', function () {
          setTimeout(syncMenuOptionStates, 20);
        });
        optionsGrid.appendChild(lowspecBtn);
      }

      var hideBtn = rail.querySelector('#hud-btn-hide');
      if (hideBtn) {
        hideBtn.addEventListener('click', function () {
          closeInRaceMenuPopup();
        });
        optionsGrid.appendChild(hideBtn);
      }
    }

    // Standalone Floating HUD Widget 1: Camera View (#hud-btn-cam) — draggable & resizable in HUD Edit Mode
    if (camBtn) {
      camBtn.className = 'hud-widget mobile-quick-btn mobile-cam-btn';
      camBtn.setAttribute('data-hud-widget', 'mobile_cam');
      camBtn.setAttribute('data-hud-id', 'mobile_cam');
      camBtn.setAttribute('data-hud-label', '시점 변경');
      camBtn.title = '카메라 시점 변경';
      camBtn.setAttribute('aria-label', '시점 변경');
      camBtn.innerHTML =
        '<span class="mqb-ico" aria-hidden="true">📷</span><span class="mqb-lbl">시점</span>';
      if (!camBtn._multiTouchBound) {
        camBtn._multiTouchBound = true;
        var lastCamTouchAt = 0;
        var camAllowSynthetic = false;
        camBtn.addEventListener('pointerdown', function (e) {
          if (raceHud.classList.contains('hud-edit-mode')) return;
          if (e.pointerType === 'touch') {
            e.stopPropagation();
          }
        });
        camBtn.addEventListener('pointerup', function (e) {
          if (e.pointerType !== 'touch') return;
          if (raceHud.classList.contains('hud-edit-mode')) return;
          var now = Date.now();
          e.preventDefault();
          e.stopPropagation();
          if (now - lastCamTouchAt < 260) return;
          lastCamTouchAt = now;
          camAllowSynthetic = true;
          try {
            camBtn.click();
          } finally {
            camAllowSynthetic = false;
          }
          camBtn.blur();
        });
        camBtn.addEventListener(
          'click',
          function (e) {
            if (!camAllowSynthetic && Date.now() - lastCamTouchAt < 350) {
              e.preventDefault();
              e.stopImmediatePropagation();
            }
          },
          true
        );
      }
      raceHud.appendChild(camBtn);
    }

    // Standalone Floating HUD Widget 2: Track Reset (#hud-mobile-reset-btn) — draggable & resizable in HUD Edit Mode
    var resetBtn = document.getElementById('hud-mobile-reset-btn');
    if (!resetBtn) {
      resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.id = 'hud-mobile-reset-btn';
      resetBtn.className = 'hud-widget mobile-quick-btn mobile-reset-btn';
      resetBtn.setAttribute('data-hud-widget', 'mobile_reset');
      resetBtn.setAttribute('data-hud-id', 'mobile_reset');
      resetBtn.setAttribute('data-hud-label', '트랙 복귀');
      resetBtn.title = '트랙 중앙 복귀';
      resetBtn.setAttribute('aria-label', '트랙 복귀');
      resetBtn.innerHTML =
        '<span class="mqb-ico" aria-hidden="true">↺</span><span class="mqb-lbl">복귀</span>';
      var lastResetTap = 0;
      var triggerReset = function (e) {
        if (raceHud.classList.contains('hud-edit-mode')) {
          if (e) {
            e.preventDefault();
            e.stopImmediatePropagation();
          }
          return;
        }
        var now = Date.now();
        if (e) e.stopPropagation();
        if (now - lastResetTap < 260) return;
        lastResetTap = now;
        closeInRaceMenuPopup();
        window.ApexTouchInput.pressOnce('KeyR');
        resetBtn.blur();
      };
      resetBtn.addEventListener('pointerdown', function (e) {
        if (raceHud.classList.contains('hud-edit-mode')) return;
        if (e.pointerType === 'touch') {
          e.stopPropagation();
        }
      });
      resetBtn.addEventListener('pointerup', function (e) {
        if (e.pointerType === 'touch' && !raceHud.classList.contains('hud-edit-mode')) {
          e.preventDefault();
          triggerReset(e);
        }
      });
      resetBtn.addEventListener('click', triggerReset);
      raceHud.appendChild(resetBtn);
    }

    // Keep top-right Pause (ESC) directly above Gear icon button inside #hud-quick-rail
    rail.appendChild(pauseBtn);
    rail.appendChild(moreBtn);

    if (window.ApexHudController && typeof window.ApexHudController.refreshHudWidgets === 'function') {
      try {
        window.ApexHudController.refreshHudWidgets();
      } catch (e) {}
    }
  }

  function injectMobileGarageTabs() {
    var garage = document.getElementById('garage-overlay');
    if (!garage || document.getElementById('mobile-garage-tabs')) return;

    var bar = document.createElement('div');
    bar.id = 'mobile-garage-tabs';
    bar.className = 'mobile-garage-tabs';
    var tabs = [
      { id: 'showroom', label: '🚗 3D 쇼룸' },
      { id: 'spec', label: '📊 스펙·튜닝' },
      { id: 'track', label: '🏁 모드·서킷' }
    ];

    function setActiveTab(tabId) {
      garage.setAttribute('data-mobile-gtab', tabId);
      var btns = bar.querySelectorAll('.mgt-btn');
      btns.forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-gtab') === tabId);
      });
    }

    tabs.forEach(function (t) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mgt-btn';
      btn.setAttribute('data-gtab', t.id);
      btn.textContent = t.label;
      btn.addEventListener('click', function () {
        setActiveTab(t.id);
        btn.blur();
      });
      bar.appendChild(btn);
    });

    var topbar = document.getElementById('garage-topbar');
    if (topbar && topbar.parentNode === garage) {
      garage.insertBefore(bar, topbar.nextSibling);
    } else {
      garage.insertBefore(bar, garage.firstChild);
    }
    setActiveTab('showroom');
  }

  function applyMobileCopyCleanup() {
    var revBtn = document.getElementById('garage-rev-btn');
    if (revBtn) {
      revBtn.textContent = '🔥 REV (길게 터치)';
      revBtn.title = '버튼을 누르고 있는 동안 배기음이 재생됩니다';
    }

    var recHint = document.getElementById('rec-foot-hint');
    if (recHint) {
      recHint.textContent = '기록은 기기에 자동 저장됩니다 · 뒤로가기 또는 ✕ 닫기';
    }

    var volFootSpan = document.querySelector('.vol-modal-foot span');
    if (volFootSpan) {
      volFootSpan.textContent = '바깥 영역 터치 또는 뒤로가기 버튼으로 닫기';
    }

    var specCamBadge = document.getElementById('spec-cam-badge');
    if (specCamBadge) {
      specCamBadge.textContent = '전체 조감 카메라 · 두 손가락 확대/축소 · 더블탭 초기화';
    }

    var specTitle = document.querySelector('#spectator-panel .spec-title');
    if (specTitle) {
      specTitle.textContent = 'AI 시뮬레이션 관전 · 카드 또는 3D 차량 탭으로 시점 전환';
    }

    // Replace PC-only wording ("노트북 최적화", "클릭", "Esc", "휠") in titles/labels
    var els = document.querySelectorAll('[title], .vol-ch-sub, .rec-tune-title-wrap span');
    els.forEach(function (el) {
      if (el.title && el.title.indexOf('노트북 최적화') !== -1) {
        el.title = el.title.replace(/노트북 최적화/g, '모바일 최적화');
      }
      if (el.classList && el.classList.contains('vol-ch-sub') && el.textContent.indexOf('노트북') !== -1) {
        el.textContent = el.textContent.replace(/노트북 최적화/g, '모바일 최적화');
      }
      if (el.parentElement && el.parentElement.classList && el.parentElement.classList.contains('rec-tune-title-wrap')) {
        el.textContent = '변경 즉시 현재 주행 차량에 적용됩니다 · 메뉴 팝업에서 TCS 전환';
      }
    });

    var lowSpecTitle = document.querySelector('#low-spec-btns');
    if (lowSpecTitle && lowSpecTitle.parentElement) {
      var lbl = lowSpecTitle.parentElement.querySelector('.vol-ch-lbl');
      if (lbl) lbl.textContent = '🔋 저사양 모드 (모바일 최적화)';
    }

    var lowSpecOnBtn = document.querySelector('[data-low-spec="on"]');
    if (lowSpecOnBtn) {
      lowSpecOnBtn.textContent = '켜기 (발열·배터리 절약)';
    }

    var lapBannerResultBtn = document.getElementById('lap-banner-result-btn');
    if (lapBannerResultBtn) {
      lapBannerResultBtn.textContent = '🏆 결과 · 순위표 보기';
    }

    var resumeBtn = document.getElementById('rec-resume-btn');
    if (resumeBtn) {
      resumeBtn.textContent = '▶ 주행 재개 (3·2·1)';
    }

    // Also keep audio suspended when WebView goes hidden
    document.addEventListener('visibilitychange', function () {
      window.ApexTouchInput.setAudioPaused(document.hidden);
    });
  }

  // Inject standalone mobile HUD widgets synchronously before hud.js / main.js boot
  // so HUDController discovers [data-hud-widget] on #hud-btn-cam & #hud-mobile-reset-btn immediately.
  if (document.body) {
    document.body.classList.add('apex-mobile');
  }
  if (document.getElementById('hud-quick-rail') && document.getElementById('race-hud')) {
    injectMobileQuickRailButtons();
  }

  window.addEventListener('DOMContentLoaded', function () {
    if (document.body) {
      document.body.classList.add('apex-mobile');
    }

    injectMobileQuickRailButtons();
    if (window.ApexHudController && typeof window.ApexHudController.refreshHudWidgets === 'function') {
      try {
        window.ApexHudController.refreshHudWidgets();
      } catch (e) {}
    }
    injectMobileGarageTabs();
    applyMobileCopyCleanup();

    // Disable browser context menu during touch play
    window.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });

    // Observe screen/modal/HUD edit class changes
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
      'garage-tuning-modal'
    ];
    var observer = new MutationObserver(reportStateNow);
    watchedIds.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        observer.observe(el, { attributes: true, attributeFilter: ['class'] });
      }
    });

    reportStateNow();
    setTimeout(reportStateNow, 300);
    setTimeout(reportStateNow, 1000);
  });
})();
