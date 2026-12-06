(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const HUD_LAYOUT_STORAGE_KEY = 'apex_circuit_hud_layout_v2';

  function buildCarThumbSVG(car, paintHex) {
    const st = car.style || {};
    const len = st.bodyLen || 4.4;
    const ht = st.bodyHeight || 1.2;
    const slope = st.noseSlope || 0.22;
    const cabBack = st.cabinBack || -0.2;
    const wing = st.wingStyle || 'lip';
    const halfLen = 54 + Math.max(-6, Math.min(8, (len - 4.35) * 14));
    const rearX = 80 - halfLen;
    const noseX = 80 + halfLen;
    const beltY = 26.5 - (ht - 1.18) * 12;
    const roofY = 17.5 - (ht - 1.18) * 26;
    const hoodY = beltY + slope * 13;
    const cabShift = cabBack * 20;
    const winRearX = 80 + cabShift - 20;
    const winFrontX = 80 + cabShift + 16;
    const trunkEndX = rearX + 4;
    const wbL = rearX + 18;
    const wbR = noseX - 18;
    const color = paintHex || car.defaultColor || '#ef4444';

    let wingSvg = '';
    if (wing === 'swan' || wing === 'gt') {
      const wTop = roofY - 1;
      wingSvg = `<path d="M ${rearX + 7} ${beltY + 1} L ${rearX + 4} ${wTop + 1} M ${rearX - 2} ${wTop} L ${rearX + 12} ${wTop + 1.5} L ${rearX + 11} ${wTop + 3.2} L ${rearX - 2} ${wTop + 1.6} Z" fill="#0f172a" stroke="#94a3b8" stroke-width="0.6"/>`;
    } else if (wing === 'rally') {
      const wTop = roofY + 1;
      wingSvg = `<path d="M ${rearX + 2} ${beltY + 1} L ${rearX + 2} ${wTop} L ${rearX + 12} ${wTop} L ${rearX + 10} ${beltY + 1} Z" fill="${color}" stroke="#0f172a" stroke-width="0.7"/>`;
    } else {
      wingSvg = `<path d="M ${rearX + 1} ${beltY + 1} L ${rearX - 2} ${beltY - 2.2} L ${rearX + 8} ${beltY + 0.5} Z" fill="#1e293b"/>`;
    }

    let scoopSvg = '';
    if (st.blowerScoop) {
      scoopSvg = `<path d="M ${winFrontX + 8} ${hoodY - 0.5} L ${winFrontX + 20} ${hoodY - 4.2} L ${winFrontX + 22} ${hoodY + 0.2} Z" fill="#cbd5e1" stroke="#334155" stroke-width="0.6"/>`;
    } else if (st.hoodScoop) {
      scoopSvg = `<path d="M ${winFrontX + 8} ${hoodY} L ${winFrontX + 17} ${hoodY - 2.3} L ${winFrontX + 18} ${hoodY + 0.3} Z" fill="${color}" stroke="#0f172a" stroke-width="0.6"/>`;
    }

    const bodyPath = `M ${rearX + 2} 34.5 L ${trunkEndX} ${beltY + 1} L ${winRearX - 4} ${beltY} L ${winRearX + 5} ${roofY} L ${winFrontX - 4} ${roofY} L ${winFrontX + 11} ${hoodY} L ${noseX - 4} ${hoodY + 3} Q ${noseX + 2} 30 ${noseX - 1} 34.5 L ${wbR + 10} 35.5 A 10 10 0 0 0 ${wbR - 10} 35.5 L ${wbL + 10} 35.5 A 10 10 0 0 0 ${wbL - 10} 35.5 Z`;
    const glassPath = `M ${winRearX - 1} ${beltY - 0.8} L ${winRearX + 6} ${roofY + 1.8} L ${winFrontX - 4} ${roofY + 1.8} L ${winFrontX + 8} ${hoodY - 0.6} Z`;

    return `<svg viewBox="0 0 160 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="80" cy="40.5" rx="${halfLen + 4}" ry="3.2" fill="rgba(0,0,0,0.55)"/>
      ${wingSvg}
      ${scoopSvg}
      <path d="${bodyPath}" fill="${color}" stroke="rgba(255,255,255,0.28)" stroke-width="0.8" stroke-linejoin="round"/>
      <path d="${glassPath}" fill="#0f172a" opacity="0.88" stroke="rgba(148,163,184,0.42)" stroke-width="0.6"/>
      <path d="M ${noseX - 7} ${hoodY + 3.2} L ${noseX - 1} ${hoodY + 4.2}" stroke="#e0f2fe" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M ${trunkEndX - 1} ${beltY + 2.2} L ${trunkEndX + 3} ${beltY + 2.4}" stroke="#ef4444" stroke-width="2" stroke-linecap="round"/>
      <g>
        <circle cx="${wbL}" cy="35.5" r="8.6" fill="#090d14" stroke="#334155" stroke-width="0.9"/>
        <circle cx="${wbL}" cy="35.5" r="5.2" fill="#94a3b8"/>
        <circle cx="${wbL}" cy="35.5" r="2.2" fill="#1e293b"/>
        <path d="M ${wbL - 4.2} 33.5 A 4.5 4.5 0 0 1 ${wbL - 2} 31.2" stroke="#ef4444" stroke-width="1.5" fill="none"/>
      </g>
      <g>
        <circle cx="${wbR}" cy="35.5" r="8.6" fill="#090d14" stroke="#334155" stroke-width="0.9"/>
        <circle cx="${wbR}" cy="35.5" r="5.2" fill="#94a3b8"/>
        <circle cx="${wbR}" cy="35.5" r="2.2" fill="#1e293b"/>
        <path d="M ${wbR - 4.2} 33.5 A 4.5 4.5 0 0 1 ${wbR - 2} 31.2" stroke="#ef4444" stroke-width="1.5" fill="none"/>
      </g>
    </svg>`;
  }

  function formatDriveLabel(dt) {
    if (dt === 'FF') return '전륜 FF';
    if (dt === 'AWD') return '사륜 AWD';
    return '후륜 ' + (dt || 'FR');
  }

  function formatTime(sec) {
    if (sec === null || sec === undefined || !isFinite(sec)) return '--:--.---';
    const totalMs = Math.max(0, Math.round(sec * 1000));
    const mins = Math.floor(totalMs / 60000);
    const secs = Math.floor((totalMs % 60000) / 1000);
    const ms = totalMs % 1000;
    return (
      String(mins).padStart(2, '0') +
      ':' +
      String(secs).padStart(2, '0') +
      '.' +
      String(ms).padStart(3, '0')
    );
  }

  class HUDController {
    constructor(callbacks) {
      this.cb = callbacks;
      this.toastTimer = 0;

      this.el = {
        garageOverlay: document.getElementById('garage-overlay'),
        raceHud: document.getElementById('race-hud'),
        pitModal: document.getElementById('pit-modal'),
        finishModal: document.getElementById('finish-modal'),
        countdown: document.getElementById('countdown-banner'),
        toast: document.getElementById('hud-toast'),

        trackList: document.getElementById('track-list'),
        carList: document.getElementById('car-list'),
        paintList: document.getElementById('paint-list'),
        groupFilterBtns: document.querySelectorAll('.group-filter-btn'),
        indFilterBtns: document.querySelectorAll('.ind-filter-btn'),
        gtabBtns: document.querySelectorAll('[data-gtab]'),
        gtabPanes: {
          cars: document.getElementById('gtab-cars'),
          tuning: document.getElementById('gtab-tuning')
        },
        topbarSummary: document.getElementById('topbar-summary'),
        heroCarName: document.getElementById('hero-car-name'),
        heroCarGroup: document.getElementById('hero-car-group'),
        heroCarInd: document.getElementById('hero-car-ind'),
        heroCarDrive: document.getElementById('hero-car-drive'),
        heroCarCat: document.getElementById('hero-car-cat'),
        heroCarDesc: document.getElementById('hero-car-desc'),
        heroSpecEngine: document.getElementById('hero-spec-engine'),
        heroSpecWeight: document.getElementById('hero-spec-weight'),
        heroStatHp: document.getElementById('hero-stat-hp'),
        heroSpecTorque: document.getElementById('hero-spec-torque'),
        heroStatTopSpeed: document.getElementById('hero-stat-topspeed'),
        heroStatZeroHundred: document.getElementById('hero-stat-0100'),
        heroSpecRedline: document.getElementById('hero-spec-redline'),
        heroSpecPw: document.getElementById('hero-spec-pw'),
        heroAccelBar: document.getElementById('hero-accel-bar'),
        heroGripBar: document.getElementById('hero-grip-bar'),
        heroDriftBar: document.getElementById('hero-drift-bar'),
        revBtn: document.getElementById('garage-rev-btn'),
        modeBtns: document.querySelectorAll('.mode-btn'),
        startBtn: document.getElementById('start-race-btn'),

        statHp: document.getElementById('stat-hp'),
        statTopSpeed: document.getElementById('stat-topspeed'),
        statZeroHundred: document.getElementById('stat-0100'),
        statGripBar: document.getElementById('stat-grip-bar'),
        statDriftBar: document.getElementById('stat-drift-bar'),

        hudModePos: document.getElementById('hud-mode-pos'),
        hudLap: document.getElementById('hud-lap'),
        hudCurTime: document.getElementById('hud-cur-time'),
        hudBestTime: document.getElementById('hud-best-time'),
        hudDelta: document.getElementById('hud-delta'),
        hudS1: document.getElementById('hud-s1'),
        hudS2: document.getElementById('hud-s2'),
        hudS3: document.getElementById('hud-s3'),

        hudSlip: document.getElementById('hud-slip'),
        hudLatG: document.getElementById('hud-latg'),
        hudLongG: document.getElementById('hud-longg'),
        hudModeBadge: document.getElementById('hud-mode-badge'),
        hudAbsLamp: document.getElementById('hud-abs-lamp'),
        hudAbsState: document.getElementById('hud-abs-state'),
        hudTcsLamp: document.getElementById('hud-tcs-lamp'),
        hudTcsState: document.getElementById('hud-tcs-state'),
        muteBtns: document.querySelectorAll('[data-mute-btn]'),
        volumeSliders: document.querySelectorAll('[data-volume-slider]'),
        volumePcts: document.querySelectorAll('[data-volume-pct]'),

        steerIndicator: document.getElementById('steer-indicator'),
        pedalBrk: document.getElementById('pedal-brk'),
        pedalThr: document.getElementById('pedal-thr'),
        pedalDrf: document.getElementById('pedal-drf'),
        barBrk: document.getElementById('bar-brk'),
        barThr: document.getElementById('bar-thr'),
        barDrf: document.getElementById('bar-drf'),

        telemetryCanvas: document.getElementById('telemetry-canvas'),
        driftGaugeWrap: document.getElementById('drift-gauge-wrap'),
        driftGaugeCanvas: document.getElementById('drift-gauge-canvas'),
        tachoCanvas: document.getElementById('tacho-canvas'),
        minimapCanvas: document.getElementById('minimap-canvas'),

        hudEditBtn: document.getElementById('hud-edit-btn'),
        hudResetBtn: document.getElementById('hud-reset-btn'),
        hudWidgets: document.querySelectorAll('[data-hud-widget]'),

        finishTitle: document.getElementById('finish-title'),
        finishPos: document.getElementById('finish-pos'),
        finishTotal: document.getElementById('finish-total'),
        finishBest: document.getElementById('finish-best'),
        finishRetryBtn: document.getElementById('finish-retry-btn'),
        finishGarageBtn: document.getElementById('finish-garage-btn'),

        pitCloseBtn: document.getElementById('pit-close-btn'),
        pitResetBtn: document.getElementById('pit-reset-btn'),

        spectatorPanel: document.getElementById('spectator-panel'),
        specTitle: document.querySelector('#spectator-panel .spec-title'),
        specCamBadge: document.getElementById('spec-cam-badge'),
        specOptBar: document.getElementById('spec-opt-bar'),
        specOptStatus: document.getElementById('spec-opt-status'),
        specSpeedBtns: document.querySelectorAll('[data-sim-speed]'),
        specReoptBtn: document.getElementById('spec-reopt-btn'),
        specBattleNowBtn: document.getElementById('spec-battle-now-btn'),
        specCardsWrap: document.getElementById('spectator-cards'),
        specCards: document.querySelectorAll('[data-spec-target]'),
        specCard3: document.getElementById('spec-card-3'),
        specOverviewTitle: document.getElementById('spec-overview-title'),
        specOverviewStats: document.getElementById('spec-overview-stats'),
        specOverviewSub: document.getElementById('spec-overview-sub')
      };

      this.telemetryCtx = this.el.telemetryCanvas.getContext('2d');
      this.driftGaugeCtx = this.el.driftGaugeCanvas.getContext('2d');
      this.tachoCtx = this.el.tachoCanvas.getContext('2d');
      this.minimapCtx = this.el.minimapCanvas.getContext('2d');
      this.gTrail = [];
      this.hudEditMode = false;
      this.hudLayout = this.loadHudLayout();

      this.bindStaticEvents();
      this.initHudWidgetLayout();
    }

    loadHudLayout() {
      try {
        const raw = localStorage.getItem(HUD_LAYOUT_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch (e) {
        return {};
      }
    }

    saveHudLayout() {
      try {
        localStorage.setItem(HUD_LAYOUT_STORAGE_KEY, JSON.stringify(this.hudLayout || {}));
      } catch (e) {}
    }

    clampWidgetRect(el, left, top, scale) {
      const s = Math.max(0.6, Math.min(1.85, scale || 1));
      const baseW = el.offsetWidth || 180;
      const baseH = el.offsetHeight || 120;
      const maxScaleW = Math.max(0.6, (window.innerWidth - 16) / Math.max(baseW, 1));
      const maxScaleH = Math.max(0.6, (window.innerHeight - 16) / Math.max(baseH, 1));
      const effScale = Math.min(s, maxScaleW, maxScaleH);
      const scaledW = baseW * effScale;
      const scaledH = baseH * effScale;
      const clampedLeft = Math.max(6, Math.min(window.innerWidth - scaledW - 6, left));
      const clampedTop = Math.max(6, Math.min(window.innerHeight - scaledH - 6, top));
      return {
        left: Math.round(clampedLeft),
        top: Math.round(clampedTop),
        scale: Number(effScale.toFixed(3))
      };
    }

    applyWidgetLayout(el, cfg) {
      if (!el || !cfg) return;
      el.classList.add('hud-positioned');
      el.style.left = `${cfg.left}px`;
      el.style.top = `${cfg.top}px`;
      el.style.setProperty('--hud-scale', String(cfg.scale));
      el.dataset.scalePct = `${Math.round(cfg.scale * 100)}%`;
    }

    applyAllHudLayouts() {
      if (!this.el.hudWidgets || !this.el.raceHud) return;
      if (this.el.raceHud.classList.contains('hidden')) return;

      this.el.hudWidgets.forEach((el) => {
        const id = el.dataset.hudWidget;
        const saved = id ? this.hudLayout[id] : null;
        if (saved && isFinite(saved.left) && isFinite(saved.top)) {
          const clamped = this.clampWidgetRect(el, saved.left, saved.top, saved.scale || 1);
          this.hudLayout[id] = clamped;
          this.applyWidgetLayout(el, clamped);
        }
      });
    }

    resetHudLayout() {
      this.hudLayout = {};
      try {
        localStorage.removeItem(HUD_LAYOUT_STORAGE_KEY);
      } catch (e) {}

      if (this.el.hudWidgets) {
        this.el.hudWidgets.forEach((el) => {
          el.classList.remove('hud-positioned', 'hud-dragging', 'hud-resizing');
          el.style.left = '';
          el.style.top = '';
          el.style.removeProperty('--hud-scale');
          delete el.dataset.scalePct;
        });
      }
      this.showToast('HUD 위치 · 크기가 초기화되었습니다');
    }

    toggleHudEditMode(force) {
      this.hudEditMode = typeof force === 'boolean' ? force : !this.hudEditMode;
      if (this.el.raceHud) {
        this.el.raceHud.classList.toggle('hud-edit-mode', this.hudEditMode);
      }
      if (this.el.hudEditBtn) {
        this.el.hudEditBtn.classList.toggle('active', this.hudEditMode);
      }
      if (this.hudEditMode) {
        this.showToast('HUD 편집 모드: 위젯을 드래그해 이동 · 우하단 모서리로 크기 조절', 3.2);
      } else {
        this.showToast('HUD 편집 완료');
      }
    }

    initHudWidgetLayout() {
      if (this.el.hudEditBtn) {
        this.el.hudEditBtn.addEventListener('click', () => {
          this.toggleHudEditMode();
          this.el.hudEditBtn.blur();
        });
      }
      if (this.el.hudResetBtn) {
        this.el.hudResetBtn.addEventListener('click', () => {
          this.resetHudLayout();
          this.el.hudResetBtn.blur();
        });
      }

      if (!this.el.hudWidgets || this.el.hudWidgets.length === 0) return;

      let activeDrag = null;

      const onPointerMove = (e) => {
        if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
        const dx = e.clientX - activeDrag.startClientX;
        const dy = e.clientY - activeDrag.startClientY;

        let next;
        if (activeDrag.isResize) {
          const denom = Math.max(
            1,
            activeDrag.baseW * activeDrag.baseW + activeDrag.baseH * activeDrag.baseH
          );
          const deltaScale = (dx * activeDrag.baseW + dy * activeDrag.baseH) / denom;
          next = this.clampWidgetRect(
            activeDrag.el,
            activeDrag.startLeft,
            activeDrag.startTop,
            activeDrag.startScale + deltaScale
          );
        } else {
          next = this.clampWidgetRect(
            activeDrag.el,
            activeDrag.startLeft + dx,
            activeDrag.startTop + dy,
            activeDrag.startScale
          );
        }

        activeDrag.latestCfg = next;
        this.applyWidgetLayout(activeDrag.el, next);
      };

      const onPointerEnd = (e) => {
        if (!activeDrag || (e.pointerId !== undefined && e.pointerId !== activeDrag.pointerId)) {
          return;
        }
        const finished = activeDrag;
        activeDrag = null;
        finished.el.classList.remove('hud-dragging', 'hud-resizing');
        try {
          if (finished.el.hasPointerCapture && finished.el.hasPointerCapture(finished.pointerId)) {
            finished.el.releasePointerCapture(finished.pointerId);
          }
        } catch (err) {}

        if (finished.id && finished.latestCfg) {
          this.hudLayout[finished.id] = finished.latestCfg;
          this.saveHudLayout();
        }
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerEnd);
      window.addEventListener('pointercancel', onPointerEnd);
      window.addEventListener('resize', () => this.applyAllHudLayouts());

      this.el.hudWidgets.forEach((el) => {
        const id = el.dataset.hudWidget;
        el.addEventListener('pointerdown', (e) => {
          if (e.button !== 0) return;
          e.preventDefault();

          const isResize = !!e.target.closest('[data-hud-resize]');
          const rect = el.getBoundingClientRect();
          const baseW = el.offsetWidth || rect.width || 180;
          const baseH = el.offsetHeight || rect.height || 120;
          const curScale = (id && this.hudLayout[id] && this.hudLayout[id].scale) || 1;
          const initialCfg = this.clampWidgetRect(el, rect.left, rect.top, curScale);
          this.applyWidgetLayout(el, initialCfg);

          el.classList.add('hud-dragging');
          if (isResize) el.classList.add('hud-resizing');

          activeDrag = {
            id,
            el,
            isResize,
            pointerId: e.pointerId,
            startClientX: e.clientX,
            startClientY: e.clientY,
            startLeft: initialCfg.left,
            startTop: initialCfg.top,
            startScale: initialCfg.scale,
            baseW,
            baseH,
            latestCfg: initialCfg
          };

          try {
            if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
          } catch (err) {}
        });
      });

      this.applyAllHudLayouts();
    }

    bindStaticEvents() {
      if (this.el.hudTcsLamp) {
        this.el.hudTcsLamp.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
        });
        this.el.hudTcsLamp.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.cb.onToggleTcs) this.cb.onToggleTcs();
          this.el.hudTcsLamp.blur();
        });
      }

      this.el.gtabBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.cb.onSelectGarageTab) {
            this.cb.onSelectGarageTab(btn.dataset.gtab);
          }
        });
      });

      if (this.el.carList) {
        this.el.carList.addEventListener(
          'wheel',
          (e) => {
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
              this.el.carList.scrollLeft += e.deltaY;
              e.preventDefault();
            }
          },
          { passive: false }
        );
      }

      this.el.modeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.cb.onSelectMode(btn.dataset.mode);
        });
      });

      if (this.el.groupFilterBtns) {
        this.el.groupFilterBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSelectGroupFilter) {
              this.cb.onSelectGroupFilter(btn.dataset.group);
            }
          });
        });
      }

      this.el.indFilterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.cb.onSelectInductionFilter) {
            this.cb.onSelectInductionFilter(btn.dataset.ind);
          }
        });
      });

      if (this.el.revBtn) {
        this.el.revBtn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (this.cb.onRevStart) this.cb.onRevStart();
        });
        const stopRev = () => {
          if (this.cb.onRevStop) this.cb.onRevStop();
        };
        this.el.revBtn.addEventListener('pointerup', stopRev);
        this.el.revBtn.addEventListener('pointercancel', stopRev);
        this.el.revBtn.addEventListener('pointerleave', stopRev);
        window.addEventListener('pointerup', stopRev);
        window.addEventListener('blur', stopRev);
      }

      this.el.startBtn.addEventListener('click', () => this.cb.onStartRace());
      this.el.pitCloseBtn.addEventListener('click', () => this.cb.onClosePit());
      this.el.pitResetBtn.addEventListener('click', () => this.cb.onSelectPreset('stock'));
      this.el.finishRetryBtn.addEventListener('click', () => this.cb.onRetryRace());
      this.el.finishGarageBtn.addEventListener('click', () => this.cb.onReturnGarage());

      this.el.muteBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.cb.onToggleMute) this.cb.onToggleMute();
          btn.blur();
        });
      });

      this.el.volumeSliders.forEach((slider) => {
        slider.addEventListener('input', () => {
          const val = Number(slider.value) / 100;
          if (this.cb.onVolumeChange) this.cb.onVolumeChange(val);
        });
        const blurSelf = () => slider.blur();
        slider.addEventListener('change', blurSelf);
        slider.addEventListener('pointerup', blurSelf);
      });

      // Bind both Garage and Pit Tuning sliders/presets using data-tune / data-preset
      document.querySelectorAll('[data-tune]').forEach((input) => {
        input.addEventListener('input', () => {
          const key = input.dataset.tune;
          const val = Number(input.value);
          this.cb.onTuningChange(key, val);
        });
      });

      document.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.cb.onSelectPreset(btn.dataset.preset);
        });
      });

      if (this.el.specCards) {
        this.el.specCards.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSelectSpectatorTarget) {
              const raw = btn.dataset.specTarget;
              const target = raw === 'overview' ? 'overview' : Number(raw);
              this.cb.onSelectSpectatorTarget(target);
            }
          });
        });
      }

      if (this.el.specSpeedBtns) {
        this.el.specSpeedBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSetSimSpeed) {
              this.cb.onSetSimSpeed(Number(btn.dataset.simSpeed) || 1);
            }
          });
        });
      }
      if (this.el.specReoptBtn) {
        this.el.specReoptBtn.addEventListener('click', () => {
          if (this.cb.onRestartStyleOpt) this.cb.onRestartStyleOpt();
        });
      }
      if (this.el.specBattleNowBtn) {
        this.el.specBattleNowBtn.addEventListener('click', () => {
          if (this.cb.onSkipToStyleBattle) this.cb.onSkipToStyleBattle();
        });
      }
    }

    drawTrackPreview(canvas, track) {
      if (!canvas || !track) return;
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const pad = 12;
      const b = track.bounds;
      const spanX = Math.max(1, b.maxX - b.minX);
      const spanZ = Math.max(1, b.maxZ - b.minZ);
      const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
      const offX = (w - spanX * scale) * 0.5 - b.minX * scale;
      const offY = (h - spanZ * scale) * 0.5 - b.minZ * scale;

      ctx.beginPath();
      for (let i = 0; i < track.samples; i += 2) {
        const pt = track.points[i];
        const px = pt.x * scale + offX;
        const py = pt.z * scale + offY;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.lineWidth = 6;
      ctx.strokeStyle = track.isSkidpad ? 'rgba(245, 158, 11, 0.28)' : 'rgba(56, 189, 248, 0.25)';
      ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = track.isSkidpad ? '#fbbf24' : '#38bdf8';
      ctx.stroke();

      const sf = track.getPointAtProgress(0);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(sf.point.x * scale + offX, sf.point.z * scale + offY, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    renderGarageOptions(state) {
      // Garage Navigation Tabs
      const activeTab = state.garageTab || 'cars';
      this.el.gtabBtns.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.gtab === activeTab);
      });
      Object.keys(this.el.gtabPanes).forEach((key) => {
        if (this.el.gtabPanes[key]) {
          this.el.gtabPanes[key].classList.toggle('hidden', key !== activeTab);
        }
      });

      const activeCar = ApexGP.Cars.get(state.carId);
      const activeTrack = ApexGP.Tracks.get(state.trackId);

      // Topbar summary & Hero Car Showcase
      if (this.el.topbarSummary) {
        this.el.topbarSummary.textContent = `${activeCar.name} · ${activeTrack.name}`;
      }
      if (this.el.heroCarName) {
        const grp = (ApexGP.Cars.groups && ApexGP.Cars.groups[activeCar.group]) || {
          id: 'extreme',
          label: '익스트림'
        };
        if (this.el.heroCarGroup) {
          this.el.heroCarGroup.textContent = grp.label;
          this.el.heroCarGroup.className = `group-badge ${grp.id}`;
        }
        this.el.heroCarName.textContent = activeCar.name;
        this.el.heroCarInd.textContent = activeCar.inductionLabel;
        this.el.heroCarInd.className = `ind-badge ${activeCar.induction}`;
        this.el.heroCarDrive.textContent = formatDriveLabel(activeCar.drivetrain);
        this.el.heroCarCat.textContent = activeCar.engineSpec || activeCar.category;
        this.el.heroCarDesc.textContent = activeCar.desc;
        if (this.el.heroSpecEngine) {
          this.el.heroSpecEngine.textContent = activeCar.cylindersLabel || `${activeCar.cylinders}기통`;
        }
      }

      // Visual Circuit Cards with Compact Canvas Preview (Right Panel in Unified Showroom)
      this.el.trackList.innerHTML = '';
      ApexGP.Tracks.list.forEach((tr) => {
        const best = ApexGP.AI.loadBestLapTime(tr.id);
        const card = document.createElement('button');
        card.type = 'button';
        card.dataset.trackId = tr.id;
        card.className = 'track-game-card' + (state.trackId === tr.id ? ' active' : '');
        const elevLabel = (tr.elevationSpan || 0) >= 4 ? ` · 고저 ${tr.elevationSpan}m` : '';
        card.innerHTML = `
          <div class="track-card-top">
            <canvas class="track-preview-canvas" width="76" height="50"></canvas>
            <div class="track-card-info">
              <span class="track-badge ${tr.isSkidpad ? 'skidpad' : ''}">${tr.badge || 'CIRCUIT'}</span>
              <span class="track-card-title">${tr.name}</span>
              <span class="track-card-metrics">${(tr.totalLength / 1000).toFixed(2)} km · 폭 ${tr.width.toFixed(0)}m${elevLabel}</span>
              <span class="track-card-metrics">BEST <strong>${formatTime(best)}</strong></span>
            </div>
          </div>
          <div class="track-card-desc">${tr.subtitle}</div>
        `;
        const previewCanvas = card.querySelector('.track-preview-canvas');
        this.drawTrackPreview(previewCanvas, tr);
        card.addEventListener('click', () => this.cb.onSelectTrack(tr.id));
        this.el.trackList.appendChild(card);
      });

      // Horizontal Game Car Carousel (filtered by class group & induction type)
      const gFilter = state.groupFilter || 'all';
      if (this.el.groupFilterBtns) {
        this.el.groupFilterBtns.forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.group === gFilter);
        });
      }
      this.el.indFilterBtns.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.ind === (state.inductionFilter || 'all'));
      });

      this.el.carList.innerHTML = '';
      const filter = state.inductionFilter || 'all';
      ApexGP.Cars.list
        .filter(
          (car) =>
            (gFilter === 'all' || car.group === gFilter) &&
            (filter === 'all' || car.induction === filter)
        )
        .forEach((car) => {
          const isSelected = state.carId === car.id;
          const accentColor = isSelected ? state.paintHex : car.defaultColor;
          const grp = (ApexGP.Cars.groups && ApexGP.Cars.groups[car.group]) || {
            id: 'extreme',
            shortLabel: 'EXT'
          };
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'game-car-card' + (isSelected ? ' active' : '');
          card.innerHTML = `
            <div class="car-card-accent" style="background:${accentColor}"></div>
            <div class="car-card-thumb">${buildCarThumbSVG(car, accentColor)}</div>
            <div class="car-card-body">
              <div class="card-badges">
                <span class="group-badge ${grp.id}">${grp.shortLabel}</span>
                <span class="ind-badge ${car.induction}">${car.inductionLabel}</span>
                <span class="card-tag">${formatDriveLabel(car.drivetrain)}</span>
              </div>
              <div class="car-card-name">${car.name}</div>
              <div class="car-card-stats">
                <span>${car.cylindersLabel || `${car.cylinders}기통`}</span>
                <span>${car.baseHP} HP · ${car.mass}kg</span>
              </div>
            </div>
          `;
          card.addEventListener('click', () => this.cb.onSelectCar(car.id));
          this.el.carList.appendChild(card);
        });

      // Paint swatches
      this.el.paintList.innerHTML = '';
      ApexGP.Cars.paints.forEach((sw) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.title = sw.name;
        dot.className = 'swatch-btn' + (state.paintHex === sw.hex ? ' active' : '');
        dot.style.backgroundColor = sw.hex;
        dot.addEventListener('click', () => this.cb.onSelectPaint(sw.hex));
        this.el.paintList.appendChild(dot);
      });

      // Mode buttons
      this.el.modeBtns.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.mode === state.mode);
      });
    }

    syncTuningControls(carId, tuning) {
      const stats = ApexGP.Cars.computeCarStats(carId, tuning);
      this.el.statHp.textContent = `${stats.hp} HP`;
      this.el.statTopSpeed.textContent = `${stats.topSpeedKmh} km/h`;
      this.el.statZeroHundred.textContent = `${stats.zeroToHundred} s`;
      this.el.statGripBar.style.width = `${stats.gripScore}%`;
      this.el.statDriftBar.style.width = `${stats.driftScore}%`;

      if (this.el.heroStatHp) {
        const carDef = ApexGP.Cars.get(carId);
        if (this.el.heroSpecEngine) {
          this.el.heroSpecEngine.textContent = carDef.cylindersLabel || `${carDef.cylinders}기통`;
        }
        if (this.el.heroSpecWeight) {
          this.el.heroSpecWeight.textContent = `${stats.weightKg.toLocaleString()} kg`;
        }
        this.el.heroStatHp.textContent = `${stats.hp} HP`;
        if (this.el.heroSpecTorque) {
          this.el.heroSpecTorque.textContent = `${stats.torqueKgM} kg·m`;
        }
        this.el.heroStatTopSpeed.textContent = `${stats.topSpeedKmh} km/h`;
        this.el.heroStatZeroHundred.textContent = `${stats.zeroToHundred} s`;
        if (this.el.heroSpecRedline) {
          this.el.heroSpecRedline.textContent = `${stats.redline.toLocaleString()} RPM`;
        }
        if (this.el.heroSpecPw) {
          this.el.heroSpecPw.textContent = `${stats.pwRatio} kg/HP`;
        }
        if (this.el.heroAccelBar) {
          this.el.heroAccelBar.style.width = `${stats.accelScore}%`;
        }
        this.el.heroGripBar.style.width = `${stats.gripScore}%`;
        this.el.heroDriftBar.style.width = `${stats.driftScore}%`;
      }

      const tireNames = ['드리프트', '스포츠', '세미슬릭'];
      document.querySelectorAll('[data-tune]').forEach((input) => {
        const key = input.dataset.tune;
        if (tuning[key] !== undefined) {
          input.value = String(tuning[key]);
        }
      });

      document.querySelectorAll('[data-tune-val]').forEach((span) => {
        const key = span.dataset.tuneVal;
        const val = tuning[key];
        if (key === 'tireCompound') {
          span.textContent = tireNames[val] || '스포츠';
        } else if (key === 'brakeBalance') {
          span.textContent = `F ${val}% : R ${100 - val}%`;
        } else if (key === 'driftBias') {
          span.textContent = val >= 65 ? `${val} (드리프트)` : val <= 30 ? `${val} (그립)` : `${val} (밸런스)`;
        } else {
          span.textContent = `${val}`;
        }
      });
    }

    setScreen(screen) {
      this.el.garageOverlay.classList.toggle('hidden', screen !== 'garage');
      this.el.raceHud.classList.toggle('hidden', screen === 'garage');
      this.el.pitModal.classList.toggle('hidden', screen !== 'pit');
      this.el.finishModal.classList.toggle('hidden', screen !== 'finish');
      if (screen !== 'garage') {
        this.applyAllHudLayouts();
      }
    }

    showCountdown(text) {
      if (!text) {
        this.el.countdown.classList.add('hidden');
        return;
      }
      this.el.countdown.textContent = text;
      this.el.countdown.classList.remove('hidden');
    }

    showToast(msg, duration) {
      this.el.toast.textContent = msg;
      this.el.toast.classList.remove('hidden');
      this.toastTimer = duration || 2.2;
    }

    showFinish(summary) {
      this.el.finishTitle.textContent = summary.mode === 'race' ? '레이스 완주!' : '세션 완료';
      this.el.finishPos.textContent = summary.mode === 'race' ? `${summary.position}위 / 4대` : 'TIME ATTACK';
      this.el.finishTotal.textContent = formatTime(summary.totalTime);
      this.el.finishBest.textContent = formatTime(summary.bestLap);
      this.setScreen('finish');
    }

    syncAudioControls(volume, muted) {
      const pct = Math.round(Math.max(0, Math.min(1, volume)) * 100);
      if (this.el.volumeSliders) {
        this.el.volumeSliders.forEach((sl) => {
          sl.value = String(pct);
        });
      }
      if (this.el.volumePcts) {
        this.el.volumePcts.forEach((lbl) => {
          lbl.textContent = muted ? '음소거' : `${pct}%`;
        });
      }
      if (this.el.muteBtns) {
        this.el.muteBtns.forEach((btn) => {
          btn.textContent = muted || pct === 0 ? '🔇' : '🔊';
          btn.classList.toggle('muted', !!muted);
        });
      }
    }

    setMutedState(muted) {
      if (!this.el.muteBtns) return;
      this.el.muteBtns.forEach((btn) => {
        btn.textContent = muted ? '🔇' : '🔊';
        btn.classList.toggle('muted', !!muted);
      });
    }

    updateInRace(dt, state) {
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) {
          this.el.toast.classList.add('hidden');
        }
      }

      const p = state.playerPhys;
      if (!p) return;

      const isBattleMode = state.mode === 'ai_drift_battle' || state.mode === 'ai_style_battle';
      if (isBattleMode) {
        const tgt = state.spectatorTarget;
        const activeAi =
          typeof tgt === 'number' && state.aiDrivers && state.aiDrivers[tgt]
            ? state.aiDrivers[tgt]
            : null;
        this.el.hudModePos.textContent = activeAi ? activeAi.label : '전체 조감 (ALL)';
        if (state.mode === 'ai_style_battle') {
          const stSum = state.styleSummary;
          if (stSum && stSum.phase === 'optimizing') {
            this.el.hudLap.textContent = `${stSum.simSpeed}× 탐색 R${stSum.round}/${stSum.totalRounds}`;
          } else {
            const spdTag = state.simSpeed > 1 ? `${state.simSpeed}× ` : '';
            this.el.hudLap.textContent = `${spdTag}그립2 vs 드리프트2 · LAP ${p.lap}`;
          }
        } else {
          this.el.hudLap.textContent = `AI 3종 대결 · LAP ${p.lap}`;
        }
      } else if (state.mode === 'race') {
        this.el.hudModePos.textContent = `POS ${state.position} / ${state.totalCars}`;
        this.el.hudLap.textContent = `LAP ${Math.min(p.lap, state.totalLaps)} / ${state.totalLaps}`;
      } else {
        this.el.hudModePos.textContent = 'TIME ATTACK';
        this.el.hudLap.textContent = `LAP ${p.lap}`;
      }

      if (this.el.spectatorPanel) {
        this.el.spectatorPanel.classList.toggle('hidden', !isBattleMode);
        if (isBattleMode) {
          this.updateSpectatorPanel(state.aiDrivers, state.spectatorTarget, state.cameraModeInfo, {
            mode: state.mode,
            simSpeed: state.simSpeed,
            styleSummary: state.styleSummary
          });
        }
      }

      this.el.hudCurTime.textContent = formatTime(p.lapTime);
      this.el.hudBestTime.textContent = formatTime(p.bestLap !== null ? p.bestLap : state.savedBestLap);

      if (p.liveDelta !== null) {
        const sign = p.liveDelta <= 0 ? '-' : '+';
        this.el.hudDelta.textContent = `${sign}${Math.abs(p.liveDelta).toFixed(3)}s`;
        this.el.hudDelta.className = 'delta-pill ' + (p.liveDelta <= 0 ? 'ahead' : 'behind');
      } else {
        this.el.hudDelta.textContent = '---';
        this.el.hudDelta.className = 'delta-pill';
      }

      this.el.hudS1.textContent = p.sectorTimes[0] !== null ? formatTime(p.sectorTimes[0]) : '--:--.---';
      this.el.hudS2.textContent = p.sectorTimes[1] !== null ? formatTime(p.sectorTimes[1]) : '--:--.---';
      this.el.hudS3.textContent = p.sectorTimes[2] !== null ? formatTime(p.sectorTimes[2]) : '--:--.---';

      const absSlip = Math.abs(p.slipAngleDeg);
      this.el.hudSlip.textContent = `${absSlip.toFixed(0)}°`;
      this.el.hudSlip.classList.toggle('drifting', p.isDrifting);
      this.el.hudLatG.textContent = `${Math.abs(p.latG).toFixed(2)} G`;
      this.el.hudLongG.textContent = `${p.longG >= 0 ? '+' : ''}${p.longG.toFixed(2)} G`;

      const hbActive = (p.handbrakeBlend || 0) > 0.1;
      const absActive = !!p.absActive;
      const tcsActive = !!p.tcsActive;
      const driftActive = p.isDrifting || hbActive;
      this.el.hudModeBadge.textContent = p.isDrifting
        ? 'DRIFT'
        : hbActive
          ? 'H-BRK'
          : absActive
            ? 'ABS'
            : tcsActive
              ? 'TCS'
              : 'GRIP';
      this.el.hudModeBadge.classList.toggle('drift', driftActive);
      this.el.hudModeBadge.classList.toggle('abs', !driftActive && absActive);
      this.el.hudModeBadge.classList.toggle('tcs', !driftActive && !absActive && tcsActive);
      if (this.el.hudAbsLamp) {
        this.el.hudAbsLamp.classList.toggle('active', absActive);
      }
      if (this.el.hudAbsState) {
        this.el.hudAbsState.textContent = absActive ? '개입!' : '대기';
      }
      if (this.el.hudTcsLamp) {
        this.el.hudTcsLamp.classList.toggle('on', !!p.tcsEnabled);
        this.el.hudTcsLamp.classList.toggle('off', !p.tcsEnabled);
        this.el.hudTcsLamp.classList.toggle('active', tcsActive);
      }
      if (this.el.hudTcsState) {
        this.el.hudTcsState.textContent = !p.tcsEnabled ? 'OFF' : tcsActive ? '개입!' : 'ON';
      }

      // Live Input & Pedal Cluster (H-BRK shows real handbrake state only)
      const brkPct = Math.round(p.brake * 100);
      const thrPct = Math.round(p.throttle * 100);
      const hbPct = Math.round((p.handbrakeBlend || 0) * 100);

      this.el.barBrk.style.height = `${brkPct}%`;
      this.el.barThr.style.height = `${thrPct}%`;
      this.el.barDrf.style.height = `${hbPct}%`;

      this.el.pedalBrk.classList.toggle('active', brkPct > 8);
      this.el.pedalBrk.classList.toggle('brk-on', brkPct > 8);
      this.el.pedalThr.classList.toggle('active', thrPct > 8);
      this.el.pedalThr.classList.toggle('thr-on', thrPct > 8);
      this.el.pedalDrf.classList.toggle('active', hbPct > 8);
      this.el.pedalDrf.classList.toggle('drf-on', hbPct > 8);

      const steerPct = 50 + (p.steerNormalized || 0) * 42;
      this.el.steerIndicator.style.left = `${steerPct.toFixed(1)}%`;

      this.drawDriftGauge(p);
      this.drawTelemetryMonitor(p);
      this.drawTachometer(p);
      this.drawMinimap(state);
    }

    drawDriftGauge(phys) {
      const wrap = this.el.driftGaugeWrap;
      const ctx = this.driftGaugeCtx;
      if (!wrap || !ctx) return;

      const isPreview = !phys.isDrifting && this.hudEditMode;
      const active = !!phys.isDrifting || isPreview;
      wrap.classList.toggle('visible', active);
      if (!active) return;

      const gaugePhys = isPreview
        ? {
            slipAngleDeg: 22,
            driftDir: 1,
            driftZone: 'optimal',
            driftDuration: 0
          }
        : phys;

      const w = this.el.driftGaugeCanvas.width;
      const h = this.el.driftGaugeCanvas.height;
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h - 18;
      const r = 74;
      const startAng = Math.PI * 1.12;
      const endAng = Math.PI * 1.88;
      const span = endAng - startAng;
      const maxDeg = 48;

      const degToAng = (deg) => startAng + (Math.min(maxDeg, Math.max(0, deg)) / maxDeg) * span;

      // Track background arc
      ctx.beginPath();
      ctx.arc(cx, cy, r, startAng, endAng);
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineCap = 'butt';
      ctx.stroke();

      // Color-coded zones: SHALLOW (0-12), OPTIMAL (12-28), DEEP (28-38), OVER (38-48)
      const zones = [
        { from: 0, to: 12, color: 'rgba(56, 189, 248, 0.45)' },
        { from: 12, to: 28, color: 'rgba(34, 197, 94, 0.85)' },
        { from: 28, to: 38, color: 'rgba(245, 158, 11, 0.8)' },
        { from: 38, to: 48, color: 'rgba(239, 68, 68, 0.85)' }
      ];
      zones.forEach((z) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, degToAng(z.from), degToAng(z.to));
        ctx.lineWidth = z.from === 12 ? 11 : 9;
        ctx.strokeStyle = z.color;
        ctx.stroke();
      });

      // Current slip angle needle & glowing tip
      const absSlip = Math.min(maxDeg, Math.abs(gaugePhys.slipAngleDeg));
      const needleAng = degToAng(absSlip);
      const nx = cx + Math.cos(needleAng) * (r + 3);
      const ny = cy + Math.sin(needleAng) * (r + 3);
      const ix = cx + Math.cos(needleAng) * (r - 16);
      const iy = cy + Math.sin(needleAng) * (r - 16);

      ctx.beginPath();
      ctx.moveTo(ix, iy);
      ctx.lineTo(nx, ny);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(nx, ny, 4.5, 0, Math.PI * 2);
      ctx.fillStyle =
        gaugePhys.driftZone === 'optimal'
          ? '#4ade80'
          : gaugePhys.driftZone === 'deep'
            ? '#fbbf24'
            : gaugePhys.driftZone === 'over'
              ? '#f87171'
              : '#38bdf8';
      ctx.fill();

      // Center Angle & Zone Label
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const dirTxt = isPreview
        ? 'DRIFT GAUGE PREVIEW'
        : gaugePhys.driftDir > 0
          ? 'RIGHT DRIFT ▶'
          : gaugePhys.driftDir < 0
            ? '◀ LEFT DRIFT'
            : 'DRIFT';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 9px Inter, sans-serif';
      ctx.fillText(dirTxt, cx, cy - 46);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 24px Inter, sans-serif';
      ctx.fillText(`${Math.round(absSlip)}°`, cx, cy - 24);

      const zoneMap = {
        optimal: { text: 'OPTIMAL', color: '#4ade80' },
        deep: { text: 'DEEP', color: '#fbbf24' },
        over: { text: 'OVER ANGLE!', color: '#f87171' },
        shallow: { text: 'SHALLOW', color: '#38bdf8' },
        none: { text: 'SLIDE', color: '#94a3b8' }
      };
      const zInfo = zoneMap[gaugePhys.driftZone] || zoneMap.none;
      const durTxt = gaugePhys.driftDuration > 0 ? `${gaugePhys.driftDuration.toFixed(1)}s` : '';
      ctx.fillStyle = isPreview ? '#38bdf8' : zInfo.color;
      ctx.font = '800 10px Inter, sans-serif';
      ctx.fillText(
        isPreview ? '드래그 이동 · 모서리 크기 조절' : [zInfo.text, durTxt].filter(Boolean).join(' · '),
        cx,
        cy + 2
      );
    }

    drawTelemetryMonitor(phys) {
      const ctx = this.telemetryCtx;
      const w = this.el.telemetryCanvas.width;
      const h = this.el.telemetryCanvas.height;
      ctx.clearRect(0, 0, w, h);

      // ===== LEFT: 2D G-Force Friction Circle =====
      const gcx = 58;
      const gcy = 72;
      const gMaxR = 44;
      const gScale = 1.6;

      // Rings (0.5G, 1.0G, 1.5G)
      [0.33, 0.66, 1.0].forEach((frac, idx) => {
        ctx.beginPath();
        ctx.arc(gcx, gcy, gMaxR * frac, 0, Math.PI * 2);
        ctx.lineWidth = idx === 2 ? 1.4 : 1;
        ctx.strokeStyle = idx === 2 ? 'rgba(148, 163, 184, 0.32)' : 'rgba(148, 163, 184, 0.16)';
        ctx.stroke();
      });

      // Crosshairs
      ctx.beginPath();
      ctx.moveTo(gcx - gMaxR - 4, gcy);
      ctx.lineTo(gcx + gMaxR + 4, gcy);
      ctx.moveTo(gcx, gcy - gMaxR - 4);
      ctx.lineTo(gcx, gcy + gMaxR + 4);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Axis labels
      ctx.fillStyle = '#64748b';
      ctx.font = '700 8px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ACC', gcx, gcy - gMaxR - 11);
      ctx.fillText('BRK', gcx, gcy + gMaxR + 11);
      ctx.fillText('L', gcx - gMaxR - 9, gcy);
      ctx.fillText('R', gcx + gMaxR + 9, gcy);

      // Update G-ball position & trail
      const rawGx = phys.latG / gScale;
      const rawGy = -phys.longG / gScale;
      const mag = Math.hypot(rawGx, rawGy);
      const clampedMag = Math.min(1, mag);
      const gx = gcx + (mag > 1e-4 ? (rawGx / mag) * clampedMag : 0) * gMaxR;
      const gy = gcy + (mag > 1e-4 ? (rawGy / mag) * clampedMag : 0) * gMaxR;

      this.gTrail.push({ x: gx, y: gy });
      if (this.gTrail.length > 14) this.gTrail.shift();

      for (let i = 0; i < this.gTrail.length - 1; i++) {
        const t = this.gTrail[i];
        const frac = (i + 1) / this.gTrail.length;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 1.5 + frac * 2.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(56, 189, 248, ${frac * 0.38})`;
        ctx.fill();
      }

      // G-ball dot
      ctx.beginPath();
      ctx.arc(gx, gy, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = phys.isDrifting ? '#fbbf24' : '#38bdf8';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Divider
      ctx.beginPath();
      ctx.moveTo(120, 10);
      ctx.lineTo(120, h - 10);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // ===== RIGHT: 4-Wheel Tire Grip & Load Monitor =====
      const carCx = 178;
      const carCy = 73;

      // Top-down chassis outline
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(carCx - 16, carCy - 42, 32, 84, 7);
      ctx.fill();
      ctx.stroke();

      // Axle lines
      ctx.beginPath();
      ctx.moveTo(carCx - 24, carCy - 26);
      ctx.lineTo(carCx + 24, carCy - 26);
      ctx.moveTo(carCx - 24, carCy + 26);
      ctx.lineTo(carCx + 24, carCy + 26);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.stroke();

      const wheels = phys.wheels || {
        fl: { load: 0.5, grip: 0 },
        fr: { load: 0.5, grip: 0 },
        rl: { load: 0.5, grip: 0 },
        rr: { load: 0.5, grip: 0 }
      };

      const wheelLayouts = [
        { key: 'fl', label: 'FL', x: carCx - 36, y: carCy - 40, loadSide: -1 },
        { key: 'fr', label: 'FR', x: carCx + 22, y: carCy - 40, loadSide: 1 },
        { key: 'rl', label: 'RL', x: carCx - 36, y: carCy + 14, loadSide: -1 },
        { key: 'rr', label: 'RR', x: carCx + 22, y: carCy + 14, loadSide: 1 }
      ];

      wheelLayouts.forEach((wl) => {
        const wState = wheels[wl.key];
        const g = wState.grip;
        let fillCol = '#10b981'; // Optimal grip
        if (g >= 0.88) fillCol = '#ef4444'; // Peak / sliding limit
        else if (g >= 0.55) fillCol = '#f59e0b'; // High load cornering

        // Tire block
        ctx.fillStyle = fillCol;
        ctx.beginPath();
        ctx.roundRect(wl.x, wl.y, 14, 26, 3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Vertical Load bar right beside each tire
        const lx = wl.loadSide < 0 ? wl.x - 6 : wl.x + 17;
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fillRect(lx, wl.y, 3, 26);
        const lFill = Math.max(2, Math.min(26, wState.load * 26));
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(lx, wl.y + (26 - lFill), 3, lFill);

        // Tire label
        ctx.fillStyle = '#0f172a';
        ctx.font = '800 8px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(wl.label, wl.x + 7, wl.y + 13);
      });

      ctx.fillStyle = '#64748b';
      ctx.font = '700 8px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TIRE GRIP & LOAD', carCx, h - 7);
    }

    drawTachometer(phys) {
      const ctx = this.tachoCtx;
      const w = this.el.tachoCanvas.width;
      const h = this.el.tachoCanvas.height;
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.53;
      const r = 74;
      const startAng = Math.PI * 0.78;
      const endAng = Math.PI * 2.22;
      const totalSpan = endAng - startAng;

      const dialMaxK = Math.max(8, Math.ceil((phys.carDef.redline + 350) / 1000));
      const dialMaxRpm = dialMaxK * 1000;
      const redStartFrac = Math.min(0.94, (phys.carDef.redline * 0.90) / dialMaxRpm);
      const redExactFrac = Math.min(1, phys.carDef.redline / dialMaxRpm);
      const rpmDialFrac = Math.max(0, Math.min(1, phys.rpm / dialMaxRpm));
      const rpmRedFrac = Math.max(0, Math.min(1, phys.rpm / phys.carDef.redline));

      // Background plate (+ high-visibility pulsing amber rim flash when ABS or TCS is intervening)
      ctx.beginPath();
      ctx.arc(cx, cy, r + 15, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(9, 13, 21, 0.88)';
      ctx.fill();
      if (phys.absActive || phys.tcsActive) {
        const pulse = 0.72 + 0.28 * Math.sin(phys.absActive ? phys.absPhase || 0 : performance.now() * 0.03);
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = `rgba(251, 191, 36, ${pulse.toFixed(2)})`;
      } else {
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      }
      ctx.stroke();

      // Base RPM track arc
      ctx.beginPath();
      ctx.arc(cx, cy, r, startAng, endAng);
      ctx.lineWidth = 8.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineCap = 'round';
      ctx.stroke();

      // Redline arc (exact redline zone up to redExactFrac)
      const redStart = startAng + totalSpan * redStartFrac;
      const redEnd = startAng + totalSpan * redExactFrac;
      ctx.beginPath();
      ctx.arc(cx, cy, r, redStart, redEnd);
      ctx.lineWidth = 8.5;
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.48)';
      ctx.stroke();

      // Active RPM arc
      const activeEnd = startAng + totalSpan * rpmDialFrac;
      ctx.beginPath();
      ctx.arc(cx, cy, r, startAng, activeEnd);
      ctx.lineWidth = 8.5;
      ctx.strokeStyle = rpmRedFrac > 0.86 ? '#ef4444' : rpmRedFrac > 0.7 ? '#f59e0b' : '#38bdf8';
      ctx.stroke();

      // 8 Shift-Light LEDs along top arc
      for (let i = 0; i < 8; i++) {
        const ledAng = Math.PI * 1.24 + (i / 7) * (Math.PI * 0.52);
        const lx = cx + Math.cos(ledAng) * (r + 9);
        const ly = cy + Math.sin(ledAng) * (r + 9);
        const threshold = 0.64 + (i / 7) * 0.30;
        const lit = rpmRedFrac >= threshold;
        ctx.beginPath();
        ctx.arc(lx, ly, 2.7, 0, Math.PI * 2);
        if (lit) {
          ctx.fillStyle = i < 3 ? '#22c55e' : i < 6 ? '#f59e0b' : '#ef4444';
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        }
        ctx.fill();
      }

      // Uniformly spaced tick marks (0 .. dialMaxK, never overlapping 9 & 10)
      ctx.font = '600 9px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let k = 0; k <= dialMaxK; k++) {
        const frac = k / dialMaxK;
        const ang = startAng + totalSpan * frac;
        const inRedZone = k * 1000 >= phys.carDef.redline * 0.90;
        const x1 = cx + Math.cos(ang) * (r - 12);
        const y1 = cy + Math.sin(ang) * (r - 12);
        const x2 = cx + Math.cos(ang) * (r - 5);
        const y2 = cy + Math.sin(ang) * (r - 5);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineWidth = 2;
        ctx.strokeStyle = inRedZone ? '#f87171' : '#94a3b8';
        ctx.stroke();

        const tx = cx + Math.cos(ang) * (r - 21);
        const ty = cy + Math.sin(ang) * (r - 21);
        ctx.fillStyle = inRedZone ? '#fca5a5' : '#cbd5e1';
        ctx.fillText(String(k), tx, ty);
      }

      // Digital Speed (km/h)
      const speedKmh = Math.round(phys.getSpeedKmh());
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 32px Inter, sans-serif';
      ctx.fillText(String(speedKmh), cx, cy - 5);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 9px Inter, sans-serif';
      ctx.fillText('KM/H', cx, cy + 16);

      // Gear Badge & BMW Steptronic temporary M·AT indicator + DOM telemetry
      const isAutoOverride = !phys.manualGear && (phys.autoOverrideTimer || 0) > 0;
      const modeLabel = phys.manualGear ? 'MT' : isAutoOverride ? 'M·AT' : 'AT';
      const rejected = (phys.shiftRejectTimer || 0) > 0;

      const tachoEl = this.el.tachoCanvas;
      if (tachoEl && tachoEl.dataset) {
        tachoEl.dataset.gear = phys.gear === -1 ? 'R' : String(phys.gear);
        tachoEl.dataset.mode = modeLabel;
        tachoEl.dataset.clutch = (phys.clutchEngagement || 0).toFixed(2);
        tachoEl.dataset.override = (phys.autoOverrideTimer || 0).toFixed(2);
        tachoEl.dataset.reject = rejected ? phys.shiftRejectReason || '' : '';
        tachoEl.dataset.fuelcut = phys.fuelCutActive ? '1' : '0';
        tachoEl.dataset.abs = phys.absActive ? '1' : '0';
        tachoEl.dataset.tcs = phys.tcsActive ? '1' : '0';
        tachoEl.dataset.tcsEnabled = phys.tcsEnabled ? '1' : '0';
        tachoEl.dataset.speed = String(speedKmh);
        tachoEl.dataset.dialmaxk = String(dialMaxK);
        tachoEl.dataset.launch = phys.launchControlArmed
          ? 'armed'
          : (phys.launchBoostTimer || 0) > 0
            ? 'active'
            : 'off';
        const audioInst = ApexGP.Audio && ApexGP.Audio._lastInstance;
        if (audioInst && audioInst.tireTelemetry) {
          const tt = audioInst.tireTelemetry;
          tachoEl.dataset.audioState = audioInst.ctx ? audioInst.ctx.state : 'none';
          tachoEl.dataset.tireTone = (tt.toneVol || 0).toFixed(3);
          tachoEl.dataset.tireSqueal = (tt.squealVol || 0).toFixed(3);
          tachoEl.dataset.tireScrub = (tt.scrubVol || 0).toFixed(3);
          tachoEl.dataset.tireSizzle = (tt.sizzleVol || 0).toFixed(3);
          tachoEl.dataset.tireHz = String(Math.round(tt.toneHz || 0));
          tachoEl.dataset.tireChatter = (tt.chatterDepth || 0).toFixed(3);
          tachoEl.dataset.tireGravel = (tt.gravelVol || 0).toFixed(3);
          tachoEl.dataset.tireBus = (tt.tireBusGain || 0).toFixed(2);
          tachoEl.dataset.surface = tt.surface || 'asphalt';
          tachoEl.dataset.skidSamples = tt.samplesReady ? 'ready' : 'loading';
          tachoEl.dataset.skidSustain = (tt.sustainVol || 0).toFixed(3);
          tachoEl.dataset.skidChirp = (tt.chirpVol || 0).toFixed(3);
          tachoEl.dataset.skidRate = (tt.sampleRate || 1).toFixed(2);
          tachoEl.dataset.dirtSample = tt.dirtSampleReady ? 'ready' : 'loading';
          tachoEl.dataset.dirtVol = (tt.dirtVol || 0).toFixed(3);
        }
        const et = audioInst && audioInst.engineTelemetry;
        if (et) {
          tachoEl.dataset.engSamples = et.samplesReady ? 'ready' : 'loading';
          tachoEl.dataset.engRealVol = (et.realVol || 0).toFixed(3);
          tachoEl.dataset.engRate = (et.realRate || 1).toFixed(2);
          tachoEl.dataset.offloadSamples = et.offLoadReady ? 'ready' : 'loading';
          tachoEl.dataset.engOffloadVol = (et.offLoadVol || 0).toFixed(3);
          tachoEl.dataset.engLpHz = String(Math.round(et.realLpHz || 0));
          tachoEl.dataset.popSamples = et.popSamplesReady ? 'ready' : 'loading';
          tachoEl.dataset.popStyle = et.popStyle || 'turbo_crackle';
          tachoEl.dataset.popCount = String(et.popCount || 0);
        }
        tachoEl.dataset.wallHits = String(phys.wallHitCount || 0);
        tachoEl.dataset.carHits = String(phys.carHitCount || 0);
        tachoEl.dataset.elevation = (phys.y || 0).toFixed(1);
        tachoEl.dataset.signedOffset = (phys.trackInfo ? phys.trackInfo.signedOffset : 0).toFixed(2);
        tachoEl.dataset.wallDist = (phys.trackInfo ? phys.trackInfo.wallDist : 0).toFixed(2);
      }

      const gearLabel = phys.gear === -1 ? 'R' : String(phys.gear);
      ctx.fillStyle = rejected
        ? '#f87171'
        : phys.gear === -1
          ? '#f59e0b'
          : isAutoOverride
            ? '#fbbf24'
            : '#38bdf8';
      ctx.font = '800 22px Inter, sans-serif';
      ctx.fillText(gearLabel, cx - 10, cy + 40);

      ctx.fillStyle = isAutoOverride ? '#f59e0b' : phys.manualGear ? '#cbd5e1' : '#64748b';
      ctx.font = '700 9px Inter, sans-serif';
      ctx.fillText(modeLabel, cx + 15, cy + 39);

      if (isAutoOverride) {
        const frac = Math.max(0, Math.min(1, (phys.autoOverrideTimer || 0) / 7.0));
        ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
        ctx.fillRect(cx + 3, cy + 45, 24, 2.5);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(cx + 3, cy + 45, 24 * frac, 2.5);
      }

      // Numeric RPM + Induction Boost / Shift Reject / Launch / Fuel Cut footer
      const ind = phys.carDef.induction;
      let footerTxt = `${Math.round(phys.rpm).toLocaleString()} RPM`;
      if (rejected) {
        footerTxt = phys.shiftRejectReason === 'LOW SPD' ? '저속 체결불가' : '고회전 차단';
      } else if (phys.launchControlArmed) {
        footerTxt = `LAUNCH READY · ${Math.round(phys.rpm).toLocaleString()}`;
      } else if ((phys.launchBoostTimer || 0) > 0) {
        footerTxt = `LAUNCH! · ${Math.round(phys.rpm).toLocaleString()}`;
      } else if (phys.fuelCutActive) {
        footerTxt = `FUEL CUT · ${Math.round(phys.rpm).toLocaleString()}`;
      } else if (phys.absActive) {
        footerTxt = `ABS 개입! · ${Math.round(phys.rpm).toLocaleString()} RPM`;
      } else if (phys.tcsActive) {
        footerTxt = `TCS 개입! · ${Math.round(phys.rpm).toLocaleString()} RPM`;
      } else if (ind === 'turbo') {
        footerTxt = `TURBO ${(phys.boostPsi || 0).toFixed(2)}B · ${Math.round(phys.rpm).toLocaleString()}`;
      } else if (ind === 'supercharger') {
        footerTxt = `SC ${(phys.boostPsi || 0).toFixed(2)}B · ${Math.round(phys.rpm).toLocaleString()}`;
      } else {
        footerTxt = `NA · ${Math.round(phys.rpm).toLocaleString()} RPM`;
      }
      ctx.fillStyle = rejected
        ? '#f87171'
        : phys.launchControlArmed
          ? '#fbbf24'
          : (phys.launchBoostTimer || 0) > 0
            ? '#38bdf8'
            : phys.fuelCutActive
              ? '#ef4444'
              : phys.absActive || phys.tcsActive
                ? '#fbbf24'
                : ind === 'turbo'
                ? '#38bdf8'
                : ind === 'supercharger'
                  ? '#fbbf24'
                  : '#4ade80';
      ctx.font = '700 8.5px Inter, sans-serif';
      ctx.fillText(footerTxt, cx, cy + 62);
    }

    drawMinimap(state) {
      const track = state.track;
      if (!track) return;
      const ctx = this.minimapCtx;
      const w = this.el.minimapCanvas.width;
      const h = this.el.minimapCanvas.height;
      ctx.clearRect(0, 0, w, h);

      const pad = 16;
      const b = track.bounds;
      const spanX = Math.max(1, b.maxX - b.minX);
      const spanZ = Math.max(1, b.maxZ - b.minZ);
      const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
      const offX = (w - spanX * scale) * 0.5 - b.minX * scale;
      const offY = (h - spanZ * scale) * 0.5 - b.minZ * scale;

      const mapX = (wx) => wx * scale + offX;
      const mapY = (wz) => wz * scale + offY;

      // Track outline
      ctx.beginPath();
      for (let i = 0; i < track.samples; i += 2) {
        const pt = track.points[i];
        const px = mapX(pt.x);
        const py = mapY(pt.z);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#94a3b8';
      ctx.stroke();

      // Start/Finish marker
      const sf = track.getPointAtProgress(0);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(mapX(sf.point.x) - 3, mapY(sf.point.z) - 3, 6, 6);

      // Ghost dot
      if (state.ghostSample) {
        ctx.beginPath();
        ctx.arc(mapX(state.ghostSample.x), mapY(state.ghostSample.z), 4, 0, Math.PI * 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fill();
      }

      // AI dots
      if (state.aiDrivers) {
        state.aiDrivers.forEach((ai) => {
          ctx.beginPath();
          ctx.arc(mapX(ai.phys.x), mapY(ai.phys.z), 4.5, 0, Math.PI * 2);
          ctx.fillStyle = ai.color || '#f59e0b';
          ctx.fill();
        });
      }

      // Player marker (hidden during AI-only spectator comparison)
      const p = state.playerPhys;
      if (p && state.mode !== 'ai_drift_battle' && state.mode !== 'ai_style_battle') {
        const px = mapX(p.x);
        const py = mapY(p.z);
        ctx.beginPath();
        ctx.arc(px, py, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = '#22c55e';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
    }

    updateSpectatorPanel(aiDrivers, selectedTarget, cameraModeInfo, opts) {
      const panel = this.el.spectatorPanel;
      if (!panel || !aiDrivers || aiDrivers.length === 0) return;

      const o = opts || {};
      const isStyleBattle = o.mode === 'ai_style_battle';
      const isFourCars = aiDrivers.length >= 4;
      const simSpeed = o.simSpeed || 1;
      const stSum = o.styleSummary || null;

      panel.classList.toggle('style-battle', isStyleBattle);
      if (this.el.specCardsWrap) {
        this.el.specCardsWrap.classList.toggle('four-cars', isFourCars);
      }
      if (this.el.specCard3) {
        this.el.specCard3.classList.toggle('hidden', !isFourCars);
      }
      if (this.el.specOptBar) {
        this.el.specOptBar.classList.toggle('hidden', !isStyleBattle);
      }
      if (this.el.specTitle) {
        this.el.specTitle.textContent = isStyleBattle
          ? '그립 2대 vs 드리프트 2대 실시간 비교 · 카드 또는 3D 차량 클릭 시 시점 전환'
          : 'AI 드리프트 3종 로직 실시간 비교 · 카드 또는 3D 차량 클릭 시 시점 전환';
      }

      const sorted = aiDrivers
        .map((ai, idx) => ({ idx, prog: ai.phys.totalProgress || 0 }))
        .sort((a, b) => b.prog - a.prog);
      const ranks = {};
      sorted.forEach((entry, r) => {
        ranks[entry.idx] = r + 1;
      });

      if (this.el.specCamBadge) {
        const camName =
          selectedTarget === 'overview'
            ? '전체 조감 카메라'
            : cameraModeInfo
              ? cameraModeInfo.name
              : '체이스';
        const keyHint = isFourCars ? '1·2·3·4·5 / C 시점변경' : '1·2·3·4 / C 시점변경';
        this.el.specCamBadge.textContent = `${camName} · ${keyHint}`;
      }

      if (this.el.specOverviewTitle) {
        this.el.specOverviewTitle.textContent = isFourCars ? '전체 조감 (5)' : '전체 조감 (4)';
      }
      if (this.el.specOverviewStats) {
        this.el.specOverviewStats.textContent = isFourCars ? '4대 동시 관전' : '3대 동시 관전';
      }
      if (this.el.specOverviewSub) {
        this.el.specOverviewSub.textContent = isFourCars ? '클릭 또는 5 키' : '클릭 또는 4 키';
      }

      if (this.el.specCards) {
        this.el.specCards.forEach((btn) => {
          const tgt = btn.dataset.specTarget;
          const numIdx = tgt === 'overview' ? -1 : Number(tgt);
          if (numIdx >= 0 && aiDrivers[numIdx] && aiDrivers[numIdx].color) {
            btn.style.setProperty('--spec-accent', aiDrivers[numIdx].color);
          }
          const isMatch =
            selectedTarget === 'overview'
              ? tgt === 'overview'
              : String(selectedTarget) === tgt;
          btn.classList.toggle('active', isMatch);
        });
      }

      const summary = [];
      for (let i = 0; i < aiDrivers.length; i++) {
        const ai = aiDrivers[i];
        const m = ai.getMetrics();
        const spd = Math.round(ai.phys.getSpeedKmh());
        const slip = Math.round(Math.abs(ai.phys.slipAngleDeg || 0));
        const shiftTxt = (ai.phys.handbrakeBlend || 0) > 0.15 ? ' · SHIFT!' : '';
        const bestTxt =
          ai.phys.bestLap !== null
            ? `BEST ${formatTime(ai.phys.bestLap)}`
            : `진행 ${Math.min(99, Math.round((ai.phys.totalProgress % 1) * 100))}%`;

        const nameEl = panel.querySelector(`[data-spec-name="${i}"]`);
        const rankEl = panel.querySelector(`[data-spec-rank="${i}"]`);
        const statsEl = panel.querySelector(`[data-spec-stats="${i}"]`);
        const subEl = panel.querySelector(`[data-spec-sub="${i}"]`);
        if (nameEl) nameEl.textContent = ai.label || ai.name;
        if (rankEl) rankEl.textContent = `${ranks[i] || i + 1}위`;
        if (statsEl) statsEl.textContent = `${spd} km/h · SLIP ${slip}°${shiftTxt}`;
        if (subEl) {
          subEl.textContent = isStyleBattle
            ? `${bestTxt} · 벽 ${m.wallHits} · Shift ${m.shiftUses}`
            : `평균드리프트 ${m.avgDriftSpeed.toFixed(0)} · 벽 ${m.wallHits} · 부드러움 ${m.smoothness}`;
        }
        summary.push({
          idx: i,
          role: ai.role,
          logic: ai.logicId,
          rank: ranks[i] || i + 1,
          speedKmh: spd,
          slipDeg: slip,
          maxSlipDeg: Math.round(m.maxSlipDeg),
          avgSpeedKmh: Number(m.avgSpeedKmh.toFixed(1)),
          avgDriftSpeed: Number(m.avgDriftSpeed.toFixed(1)),
          bestLap: ai.phys.bestLap !== null ? Number(ai.phys.bestLap.toFixed(3)) : null,
          wallHits: m.wallHits,
          smoothness: m.smoothness,
          shiftUses: m.shiftUses,
          progress: Number((ai.phys.totalProgress || 0).toFixed(4))
        });
      }

      if (isStyleBattle && stSum) {
        if (this.el.specSpeedBtns) {
          this.el.specSpeedBtns.forEach((b) => {
            b.classList.toggle('active', Number(b.dataset.simSpeed) === simSpeed);
          });
        }
        if (this.el.specBattleNowBtn) {
          this.el.specBattleNowBtn.classList.toggle('hidden', stSum.phase === 'battle');
        }
        if (this.el.specOptStatus) {
          const gStr =
            stSum.gripBest && stSum.gripBest.lapTime !== null
              ? formatTime(stSum.gripBest.lapTime)
              : '--:--.---';
          const dStr =
            stSum.driftBest && stSum.driftBest.lapTime !== null
              ? formatTime(stSum.driftBest.lapTime)
              : '--:--.---';
          if (stSum.phase === 'optimizing') {
            this.el.specOptStatus.textContent = `⚡ ${simSpeed}× 베스트랩 탐색 R${stSum.round}/${stSum.totalRounds} · 그립 BEST ${gStr} | 드리프트 BEST ${dStr}`;
          } else {
            const diffTxt =
              stSum.deltaSec !== null
                ? stSum.winner === 'grip'
                  ? `그립 ${Math.abs(stSum.deltaSec).toFixed(3)}s 우세`
                  : `드리프트 ${Math.abs(stSum.deltaSec).toFixed(3)}s 우세`
                : '최선 조합 결승 진행 중';
            this.el.specOptStatus.textContent = `🏆 최선 BEST (${simSpeed}×) · 그립 ${gStr} vs 드리프트 ${dStr} (${diffTxt})`;
          }
        }
        panel.dataset.styleSummary = JSON.stringify(stSum);
      } else {
        delete panel.dataset.styleSummary;
      }

      panel.dataset.specTarget = String(selectedTarget);
      panel.dataset.specCam = cameraModeInfo ? cameraModeInfo.id : 'chase_far';
      panel.dataset.aiSummary = JSON.stringify(summary);
    }
  }

  ApexGP.HUD = {
    HUDController,
    formatTime
  };
})();
