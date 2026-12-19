/* =====================================================================
   APEX CIRCUIT — Android Mobile Runtime & Native Touch Bridge
   Separates Mobile HUD storage from PC and exposes native pad editor.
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
    KeyG: 'g',
    KeyE: 'e',
    KeyQ: 'q',
    KeyM: 'm',
    KeyB: 'b',
    KeyH: 'h',
    ShiftLeft: 'Shift',
    Space: ' ',
    Escape: 'Escape'
  };

  var pressedCodes = Object.create(null);

  function fireKey(type, code) {
    var ev = new KeyboardEvent(type, {
      code: code,
      key: KEY_NAME_MAP[code] || code,
      bubbles: true,
      cancelable: true
    });
    window.dispatchEvent(ev);
  }

  window.ApexTouchInput = {
    setKey: function (code, down) {
      if (!code) return;
      if (down) {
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

  // 3. Report active game screen & HUD edit mode to Android host.
  var lastReported = '';
  var lastHudEditing = null;

  function isVisible(id) {
    var el = document.getElementById(id);
    if (!el) return false;
    return !el.classList.contains('hidden');
  }

  function detectGameScreen() {
    if (isVisible('records-modal') || isVisible('volume-mixer-modal') || isVisible('title-car-modal')) {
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
    if (!rail || document.getElementById('hud-mobile-pad-btn')) return;

    var padBtn = createQuickActionBtn(
      'hud-mobile-pad-btn',
      '🎮',
      '패드',
      '터치 버튼 위치·크기 편집',
      function () {
        closeMoreMenu();
        window.ApexTouchInput.releaseAll();
        if (window.ApexAndroidBridge && typeof window.ApexAndroidBridge.openPadEditor === 'function') {
          try {
            window.ApexAndroidBridge.openPadEditor();
          } catch (e) {}
        }
      }
    );
    padBtn.classList.add('rm-rail-mobile-pad');

    var recoverBtn = createQuickActionBtn(
      'hud-mobile-recover-btn',
      '🧭',
      '복귀',
      '트랙 중앙 복귀',
      function () {
        closeMoreMenu();
        window.ApexTouchInput.pressOnce('KeyR');
      }
    );

    var moreBtn = createQuickActionBtn(
      'hud-mobile-more-btn',
      '⋯',
      '더보기',
      '추가 기능 및 설정 열기',
      function () {
        var menu = document.getElementById('hud-mobile-more-menu');
        if (!menu) return;
        var nextOpen = menu.classList.contains('hidden');
        menu.classList.toggle('hidden', !nextOpen);
        moreBtn.classList.toggle('active', nextOpen);
      }
    );
    moreBtn.classList.add('rm-rail-mobile-more');

    var raceHud = document.getElementById('race-hud');
    var moreMenu = document.getElementById('hud-mobile-more-menu');
    if (!moreMenu && raceHud) {
      moreMenu = document.createElement('div');
      moreMenu.id = 'hud-mobile-more-menu';
      moreMenu.className = 'mobile-more-menu hidden';
      raceHud.appendChild(moreMenu);
    }

    function closeMoreMenu() {
      var menu = document.getElementById('hud-mobile-more-menu');
      if (menu) menu.classList.add('hidden');
      moreBtn.classList.remove('active');
    }

    // Relocate secondary buttons into 2-column popover drawer
    var secondarySelectors = [
      '#hud-btn-pit',
      '#hud-btn-detail',
      '#hud-edit-btn',
      '.rm-rail-vol',
      '#hud-btn-hide',
      '#hud-btn-lowspec',
      '#hud-save-default-btn',
      '#hud-reset-btn',
      '#hud-ta-result-btn'
    ];
    if (moreMenu) {
      secondarySelectors.forEach(function (sel) {
        var el = rail.querySelector(sel);
        if (el) {
          el.addEventListener('click', function () {
            closeMoreMenu();
          });
          moreMenu.appendChild(el);
        }
      });

      // Add mobile-accessible toggles for Racing Line (L), TCS (T), and AT/MT (G)
      moreMenu.appendChild(
        createQuickActionBtn(
          'hud-mobile-line-btn',
          '🛣️',
          '라인',
          '레이싱 라인 표시/숨김',
          function () {
            window.ApexTouchInput.pressOnce('KeyL');
            closeMoreMenu();
          }
        )
      );
      moreMenu.appendChild(
        createQuickActionBtn(
          'hud-mobile-tcs-btn',
          '⚙️',
          'TCS',
          'TCS 차체 자세제어 토글',
          function () {
            window.ApexTouchInput.pressOnce('KeyT');
            closeMoreMenu();
          }
        )
      );
      moreMenu.appendChild(
        createQuickActionBtn(
          'hud-mobile-trans-btn',
          '🔀',
          'AT/MT',
          '자동/수동 변속 전환',
          function () {
            window.ApexTouchInput.pressOnce('KeyG');
            closeMoreMenu();
          }
        )
      );
    }

    // Keep 5 primary buttons visible in slim top-right rail: 차고, 시점, 복귀, 패드, 더보기
    var escBtn = document.getElementById('hud-esc-btn');
    var camBtn = document.getElementById('hud-btn-cam');
    var oldSep = rail.querySelector('.rm-rail-sep');
    if (oldSep) oldSep.remove();
    if (escBtn) {
      var escLbl = escBtn.querySelector('.rm-rail-lbl');
      if (escLbl) escLbl.textContent = '차고';
      rail.appendChild(escBtn);
    }
    if (camBtn) {
      var camLbl = camBtn.querySelector('.rm-rail-lbl');
      if (camLbl) camLbl.textContent = '시점';
      rail.appendChild(camBtn);
    }
    rail.appendChild(recoverBtn);
    rail.appendChild(padBtn);
    rail.appendChild(moreBtn);

    // Close popover when tapping outside
    document.addEventListener('pointerdown', function (e) {
      if (!moreMenu || moreMenu.classList.contains('hidden')) return;
      if (moreMenu.contains(e.target) || moreBtn.contains(e.target)) return;
      closeMoreMenu();
    });

    // Add manual transmission paddle buttons (visible only when #hud-uni-trans === 'MT')
    injectMobileMtPaddles();
  }

  function injectMobileMtPaddles() {
    var raceHud = document.getElementById('race-hud');
    if (!raceHud || document.getElementById('mobile-mt-paddles')) return;

    var wrap = document.createElement('div');
    wrap.id = 'mobile-mt-paddles';
    wrap.className = 'mobile-mt-paddles hidden';

    var downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'mt-paddle-btn down';
    downBtn.textContent = '− 기어';
    downBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      e.stopPropagation();
      window.ApexTouchInput.pressOnce('KeyQ');
    });

    var upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'mt-paddle-btn up';
    upBtn.textContent = '+ 기어';
    upBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      e.stopPropagation();
      window.ApexTouchInput.pressOnce('KeyE');
    });

    wrap.appendChild(downBtn);
    wrap.appendChild(upBtn);
    raceHud.appendChild(wrap);

    var transEl = document.getElementById('hud-uni-trans');
    function syncMtVisibility() {
      if (!transEl) return;
      var isMt = (transEl.textContent || '').trim().toUpperCase() === 'MT';
      wrap.classList.toggle('hidden', !isMt);
    }
    if (transEl) {
      syncMtVisibility();
      var transObs = new MutationObserver(syncMtVisibility);
      transObs.observe(transEl, { childList: true, characterData: true, subtree: true });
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

    // Replace PC-only wording ("노트북 최적화", "Esc", "휠") in titles/labels
    var els = document.querySelectorAll('[title], .vol-ch-sub, .rec-tune-title-wrap span');
    els.forEach(function (el) {
      if (el.title && el.title.indexOf('노트북 최적화') !== -1) {
        el.title = el.title.replace(/노트북 최적화/g, '모바일 최적화');
      }
      if (el.classList && el.classList.contains('vol-ch-sub') && el.textContent.indexOf('노트북') !== -1) {
        el.textContent = el.textContent.replace(/노트북 최적화/g, '모바일 최적화');
      }
      if (el.parentElement && el.parentElement.classList && el.parentElement.classList.contains('rec-tune-title-wrap')) {
        el.textContent = '변경 즉시 현재 주행 차량에 적용됩니다 · 상단 더보기에서 TCS 전환';
      }
    });

    var lowSpecTitle = document.querySelector('#low-spec-btns');
    if (lowSpecTitle && lowSpecTitle.parentElement) {
      var lbl = lowSpecTitle.parentElement.querySelector('.vol-ch-lbl');
      if (lbl) lbl.textContent = '🔋 저사양 모드 (모바일 최적화)';
    }

    var lowSpecOnBtn = document.querySelector('[data-low-spec="on"]');
    if (lowSpecOnBtn) {
      lowSpecOnBtn.textContent = '켜기 (권장·발열/배터리 절약)';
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

  window.addEventListener('DOMContentLoaded', function () {
    if (document.body) {
      document.body.classList.add('apex-mobile');
    }

    injectMobileQuickRailButtons();
    injectMobileGarageTabs();
    applyMobileCopyCleanup();

    // Open engine-studio.html in the same WebView instead of popup tab
    document.addEventListener(
      'click',
      function (e) {
        var anchor = e.target && e.target.closest ? e.target.closest('a[target="_blank"]') : null;
        if (!anchor) return;
        var href = anchor.getAttribute('href') || '';
        if (href && href.indexOf('http://') !== 0 && href.indexOf('https://') !== 0) {
          e.preventDefault();
          window.location.href = href;
        }
      },
      true
    );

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
      'spectator-panel',
      'finish-modal',
      'records-modal',
      'volume-mixer-modal',
      'title-car-modal'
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
