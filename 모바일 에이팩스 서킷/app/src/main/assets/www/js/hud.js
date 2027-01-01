(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const IS_MOBILE_HUD = !!(
    typeof window !== 'undefined' &&
    (window.APEX_MOBILE ||
      window.ApexAndroidBridge ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches))
  );
  const HUD_LAYOUT_STORAGE_KEY = IS_MOBILE_HUD
    ? 'apex_circuit_hud_layout_mobile_v2'
    : 'apex_circuit_hud_layout_v4';
  const HUD_USER_DEFAULT_KEY = IS_MOBILE_HUD
    ? 'apex_circuit_hud_user_default_mobile_v1'
    : 'apex_circuit_hud_user_default_v1';
  const HUD_MIN_SCALE = IS_MOBILE_HUD ? 0.34 : 0.55;
  const HUD_MAX_SCALE = IS_MOBILE_HUD ? 1.45 : 1.95;
  const MOBILE_DEFAULT_SCALES = {
    timing: 0.70,
    navmap: 0.62,
    standings: 0.68,
    unified: 0.60,
    minimap: 0.52,
    lap_banner: 0.68,
    hud_toast: 0.78,
    drift_gauge: 0.68,
    mobile_cam: 1.0,
    mobile_reset: 1.0
  };
  const HUD_WIDGET_LABELS = {
    timing: '타이밍 바',
    navmap: '레이더 맵',
    standings: '순위 / 랩',
    unified: '통합 계기판',
    minimap: '전체 코스맵',
    lap_banner: '랩 완주 팝업',
    hud_toast: '알림 팝업',
    drift_gauge: '드리프트 게이지',
    mobile_cam: '시점 변경',
    mobile_reset: '트랙 복귀'
  };
  const VALID_WEATHER_PRESETS = ['track', 'clear', 'sunset', 'night', 'rain'];
  const _warnedHudKeys = new Set();

  function warnHudOnce(tag, err) {
    if (_warnedHudKeys.has(tag)) return;
    _warnedHudKeys.add(tag);
    if (typeof console !== 'undefined' && console.warn) {
      console.warn(`[ApexGP.HUD] ${tag}:`, err && err.message ? err.message : err);
    }
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeCssColor(val, fallback) {
    const fb = fallback || '#38bdf8';
    if (typeof val !== 'string') return fb;
    const trimmed = val.trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
    if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/.test(trimmed)) {
      return trimmed;
    }
    return fb;
  }

  function normalizeWeatherPreset(preset) {
    const p = typeof preset === 'string' ? preset.trim().toLowerCase() : '';
    return VALID_WEATHER_PRESETS.includes(p) ? p : 'track';
  }

  function buildCarThumbSVG(car, paintHex) {
    const id = car.id || 'gtr';
    const st = car.style || {};
    const len = st.bodyLen !== undefined ? st.bodyLen : 4.4;
    const ht = st.bodyHeight !== undefined ? st.bodyHeight : 1.2;
    const slope = st.noseSlope !== undefined ? st.noseSlope : 0.22;
    const cabBack = st.cabinBack !== undefined ? st.cabinBack : -0.2;
    const wing = st.wingStyle || 'lip';
    const wingSc = Math.max(0.7, Math.min(1.4, st.wingScale || 1.0));
    const wheelSc = Math.max(0.86, Math.min(1.15, st.wheelScale || 1.0));
    const rideOffY = -(Math.max(-0.08, Math.min(0.10, st.rideHeightDelta || 0)) * 22);
    const isOpenTop = id === 'mx5' || id === 's2k';
    const isHatch = id === 'a45';
    const halfLen = 54 + Math.max(-6, Math.min(8, (len - 4.35) * 14));
    const rearX = 80 - halfLen;
    const noseX = 80 + halfLen;
    const beltY = 26.5 - (ht - 1.18) * 12 + rideOffY;
    const roofY = 17.5 - (ht - 1.18) * 26 + rideOffY;
    const hoodY = beltY + slope * 13;
    const cabShift = cabBack * 20;
    const winRearX = 80 + cabShift - 20;
    const winFrontX = 80 + cabShift + 16;
    const trunkEndX = rearX + 4;
    const hatchRoofBackX = rearX + 18;
    const wbL = rearX + 18;
    const wbR = noseX - 18;
    const safePaint = (typeof paintHex === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(paintHex.trim()))
      ? paintHex.trim()
      : '';
    const color = safePaint || car.defaultColor || '#ef4444';
    const wheelRim = st.rimColor || (
      id === 'wrx' || id === 'gt3' || id === 'rx7'
        ? '#d4a73c'
        : id === 'm4' || id === 'a45' || id === 'gtr' || id === 'huracan' || id === 'hellcat' || id === 'avante_n'
          ? '#334155'
          : '#cbd5e1'
    );
    const caliperHex = st.caliperColor || (
      id === 'gt3' || id === 'exige' || id === 'huracan'
        ? '#facc15'
        : id === 'wrx'
          ? '#a3e635'
          : id === 'gtr'
            ? '#f97316'
            : id === 'm4'
              ? '#2563eb'
              : '#ef4444'
    );

    let wingSvg = '';
    if (wing === 'none') {
      wingSvg = '';
    } else if (wing === 'roof_wing') {
      wingSvg = `<path d="M ${hatchRoofBackX + 2} ${roofY + 0.8} L ${hatchRoofBackX - 7.5 * wingSc} ${roofY - 2.4 * wingSc} L ${hatchRoofBackX - 6 * wingSc} ${roofY + 1.2} L ${hatchRoofBackX + 1} ${roofY + 2.0} Z" fill="#0f172a" stroke="#94a3b8" stroke-width="0.75"/>`;
    } else if (wing === 'swan' || wing === 'gt') {
      const wLift = (id === 'gt3' ? 2.5 : 0.8) * wingSc;
      const wTop = roofY - wLift;
      const wFill = id === 'huracan' ? '#18181b' : '#0f172a';
      wingSvg = `<path d="M ${rearX + 8} ${beltY + 1} L ${rearX + 4} ${wTop + 1} M ${rearX - 2 * wingSc} ${wTop} L ${rearX + 12 * wingSc} ${wTop + 1.5} L ${rearX + 11 * wingSc} ${wTop + 3.4} L ${rearX - 2 * wingSc} ${wTop + 1.8} Z" fill="${wFill}" stroke="#94a3b8" stroke-width="0.6"/>`;
    } else if (wing === 'rally') {
      const wTop = roofY + 0.5 - (wingSc - 1) * 3;
      wingSvg = `<path d="M ${rearX + 2} ${beltY + 1} L ${rearX + 2} ${wTop} L ${rearX + 13} ${wTop} L ${rearX + 11} ${beltY + 1} Z" fill="${color}" stroke="#0f172a" stroke-width="0.7"/>`;
    } else if (wing === 'ducktail') {
      wingSvg = `<path d="M ${rearX + 1} ${beltY + 1} Q ${rearX - 2.5 * wingSc} ${beltY - 3.8 * wingSc} ${rearX - 4.0 * wingSc} ${beltY - 4.4 * wingSc} L ${rearX + 10} ${beltY + 0.4} Z" fill="${color}" stroke="#0f172a" stroke-width="0.6"/>`;
    } else if (wing === 'wicker') {
      wingSvg = `<path d="M ${rearX + 1} ${beltY + 1} L ${rearX - 3.2 * wingSc} ${beltY - 3.6 * wingSc} L ${rearX + 8} ${beltY + 0.5} Z" fill="#0f172a"/><line x1="${rearX - 3.2 * wingSc}" y1="${beltY - 3.6 * wingSc}" x2="${rearX - 4.6 * wingSc}" y2="${beltY - 5.2 * wingSc}" stroke="#94a3b8" stroke-width="1.3" stroke-linecap="round"/>`;
    } else if (wing === 'm_lip' || wing === 'split_lip') {
      wingSvg = `<path d="M ${rearX + 1} ${beltY + 1} L ${rearX - 3.8 * wingSc} ${beltY - 3.6 * wingSc} L ${rearX + 1.5} ${beltY - 1.8 * wingSc} L ${rearX + 9} ${beltY + 0.5} Z" fill="#111827" stroke="#475569" stroke-width="0.5"/>`;
    } else {
      wingSvg = `<path d="M ${rearX + 1} ${beltY + 1} L ${rearX - 2.4 * wingSc} ${beltY - 2.2 * wingSc} L ${rearX + 9} ${beltY + 0.5} Z" fill="#1e293b"/>`;
    }

    let detailSvg = '';
    const hasBlower = st.hoodStyle ? st.hoodStyle === 'blower' : !!st.blowerScoop;
    const hasScoop = st.hoodStyle ? st.hoodStyle === 'scoop' : !!st.hoodScoop;
    if (hasBlower) {
      detailSvg += `<path d="M ${winFrontX + 7} ${hoodY - 0.5} L ${winFrontX + 22} ${hoodY - 5.2} L ${winFrontX + 24} ${hoodY + 0.2} Z" fill="#cbd5e1" stroke="#ef4444" stroke-width="0.8"/>`;
    } else if (hasScoop) {
      detailSvg += `<path d="M ${winFrontX + 7} ${hoodY} L ${winFrontX + 17} ${hoodY - 3.2} L ${winFrontX + 19} ${hoodY + 0.3} Z" fill="${color}" stroke="#0f172a" stroke-width="0.6"/>`;
    }
    if (id === 'wrx') {
      detailSvg += `<rect x="${wbL - 10}" y="35.5" width="2.4" height="4.2" fill="#ef4444"/><rect x="${wbR - 10}" y="35.5" width="2.4" height="4.2" fill="#ef4444"/>`;
    } else if (id === 'exige') {
      detailSvg += `<path d="M ${winRearX + 2} ${roofY + 0.5} L ${winRearX + 14} ${roofY - 2.4} L ${winRearX + 15} ${roofY + 0.8} Z" fill="#111827"/>`;
      detailSvg += `<line x1="${rearX + 6}" y1="${beltY + 3.5}" x2="${noseX - 6}" y2="${hoodY + 4}" stroke="#facc15" stroke-width="1.3"/>`;
    } else if (id === 'huracan') {
      detailSvg += `<path d="M ${rearX + 12} ${beltY} L ${winRearX + 6} ${roofY + 1.4} L ${winRearX + 2} ${beltY} Z" fill="#18181b"/>`;
    } else if (id === 'avante_n') {
      detailSvg += `<line x1="${rearX + 4}" y1="${34.2 + rideOffY}" x2="${noseX - 3}" y2="${34.2 + rideOffY}" stroke="#ef4444" stroke-width="1.8"/>`;
    } else if (id === 'ioniq6n') {
      detailSvg += `<line x1="${rearX + 3}" y1="${34.2 + rideOffY}" x2="${noseX - 3}" y2="${34.2 + rideOffY}" stroke="#e11d48" stroke-width="1.7"/>`;
      detailSvg += `<line x1="${rearX + 3}" y1="${beltY + 3.2}" x2="${rearX + 10}" y2="${beltY + 3.2}" stroke="#ef4444" stroke-width="1.4" stroke-dasharray="1.5 1.2"/>`;
      detailSvg += `<line x1="${wbL + 8}" y1="${beltY + 2.5}" x2="${wbR - 8}" y2="${hoodY + 3.2}" stroke="#0f172a" stroke-width="0.9" opacity="0.45"/>`;
    } else if (id === 'a45') {
      detailSvg += `<line x1="${hatchRoofBackX}" y1="${roofY + 0.4}" x2="${winFrontX - 4}" y2="${roofY + 0.4}" stroke="#0f172a" stroke-width="1.5"/>`;
      detailSvg += `<line x1="${wbL + 9}" y1="${34.2 + rideOffY}" x2="${wbR - 9}" y2="${34.2 + rideOffY}" stroke="#0f172a" stroke-width="1.6"/>`;
    } else if (id === 'gtr') {
      detailSvg += `<line x1="${rearX + 4}" y1="${34.2 + rideOffY}" x2="${noseX - 3}" y2="${34.2 + rideOffY}" stroke="#dc2626" stroke-width="1.4"/>`;
    } else if (id === 'm4') {
      detailSvg += `<line x1="${wbL + 10}" y1="${33.2 + rideOffY}" x2="${wbR - 10}" y2="${33.2 + rideOffY}" stroke="#38bdf8" stroke-width="1.1"/><line x1="${wbL + 10}" y1="${34.4 + rideOffY}" x2="${wbR - 10}" y2="${34.4 + rideOffY}" stroke="#ef4444" stroke-width="1.1"/>`;
    } else if (id === 'boss_v8') {
      detailSvg += `<line x1="${winRearX + 2}" y1="${beltY - 2}" x2="${winRearX + 7}" y2="${roofY + 3}" stroke="#0f172a" stroke-width="1.3"/><line x1="${winRearX + 5}" y1="${beltY - 2}" x2="${winRearX + 10}" y2="${roofY + 3}" stroke="#0f172a" stroke-width="1.3"/>`;
    } else if (id === 'gt3' || id === 'rx7') {
      detailSvg += `<path d="M ${winFrontX + 4} ${hoodY - 0.3} L ${noseX - 10} ${hoodY + 2.4} L ${noseX - 12} ${hoodY + 3.4} L ${winFrontX + 2} ${hoodY + 0.8} Z" fill="#111827" opacity="0.88"/>`;
    }

    const sillY = 34.5 + rideOffY;
    const archY = 35.5 + rideOffY;
    let bodyPath;
    let glassPath;
    if (isOpenTop) {
      const hoopX = winRearX + 8;
      bodyPath = `M ${rearX + 2} ${sillY} L ${trunkEndX} ${beltY + 1} L ${hoopX} ${beltY - 0.5} L ${winFrontX + 10} ${hoodY} L ${noseX - 4} ${hoodY + 3} Q ${noseX + 2} ${30 + rideOffY} ${noseX - 1} ${sillY} L ${wbR + 10} ${archY} A 10 10 0 0 0 ${wbR - 10} ${archY} L ${wbL + 10} ${archY} A 10 10 0 0 0 ${wbL - 10} ${archY} Z`;
      glassPath = `M ${winFrontX + 1} ${roofY + 2.2} L ${winFrontX + 9} ${hoodY - 0.2}`;
      const hoopStroke = id === 'mx5' ? '#e2e8f0' : '#1e293b';
      detailSvg += `<path d="M ${hoopX - 3} ${beltY} Q ${hoopX} ${roofY + 2.5} ${hoopX + 3} ${beltY}" fill="none" stroke="${hoopStroke}" stroke-width="1.8"/>`;
      if (id === 's2k') {
        detailSvg += `<path d="M ${rearX + 10} ${beltY + 0.5} Q ${hoopX - 5} ${beltY - 3.6} ${hoopX + 1} ${beltY - 0.2}" fill="${color}" stroke="#0f172a" stroke-width="0.6"/>`;
      }
    } else if (isHatch) {
      bodyPath = `M ${rearX + 2} ${sillY} L ${rearX + 3} ${beltY + 0.5} L ${hatchRoofBackX} ${roofY} L ${winFrontX - 4} ${roofY} L ${winFrontX + 11} ${hoodY} L ${noseX - 4} ${hoodY + 3} Q ${noseX + 2} ${30 + rideOffY} ${noseX - 1} ${sillY} L ${wbR + 10} ${archY} A 10 10 0 0 0 ${wbR - 10} ${archY} L ${wbL + 10} ${archY} A 10 10 0 0 0 ${wbL - 10} ${archY} Z`;
      glassPath = `M ${rearX + 8} ${beltY - 1.2} L ${hatchRoofBackX + 2} ${roofY + 1.8} L ${winFrontX - 4} ${roofY + 1.8} L ${winFrontX + 8} ${hoodY - 0.6} Z`;
    } else {
      bodyPath = `M ${rearX + 2} ${sillY} L ${trunkEndX} ${beltY + 1} L ${winRearX - 4} ${beltY} L ${winRearX + 5} ${roofY} L ${winFrontX - 4} ${roofY} L ${winFrontX + 11} ${hoodY} L ${noseX - 4} ${hoodY + 3} Q ${noseX + 2} ${30 + rideOffY} ${noseX - 1} ${sillY} L ${wbR + 10} ${archY} A 10 10 0 0 0 ${wbR - 10} ${archY} L ${wbL + 10} ${archY} A 10 10 0 0 0 ${wbL - 10} ${archY} Z`;
      glassPath = `M ${winRearX - 1} ${beltY - 0.8} L ${winRearX + 6} ${roofY + 1.8} L ${winFrontX - 4} ${roofY + 1.8} L ${winFrontX + 8} ${hoodY - 0.6} Z`;
    }

    const glassEl = isOpenTop
      ? `<path d="${glassPath}" fill="none" stroke="#94a3b8" stroke-width="2.1" stroke-linecap="round"/>`
      : `<path d="${glassPath}" fill="#0f172a" opacity="0.88" stroke="rgba(148,163,184,0.42)" stroke-width="0.6"/>`;

    const rTire = +(8.6 * wheelSc).toFixed(2);
    const rRim = +(5.2 * wheelSc).toFixed(2);
    const rHub = +(2.2 * wheelSc).toFixed(2);
    const wCY = +(44.1 - rTire).toFixed(2);

    return `<svg viewBox="0 0 160 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="80" cy="40.5" rx="${halfLen + 4}" ry="3.2" fill="rgba(0,0,0,0.55)"/>
      ${wingSvg}
      <path d="${bodyPath}" fill="${color}" stroke="rgba(255,255,255,0.28)" stroke-width="0.8" stroke-linejoin="round"/>
      ${glassEl}
      ${detailSvg}
      <path d="M ${noseX - 7} ${hoodY + 3.2} L ${noseX - 1} ${hoodY + 4.2}" stroke="${id === 'hellcat' ? '#ef4444' : '#e0f2fe'}" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M ${trunkEndX - 1} ${beltY + 2.2} L ${trunkEndX + 3} ${beltY + 2.4}" stroke="#ef4444" stroke-width="2" stroke-linecap="round"/>
      <g>
        <circle cx="${wbL}" cy="${wCY}" r="${rTire}" fill="#090d14" stroke="#334155" stroke-width="0.9"/>
        <circle cx="${wbL}" cy="${wCY}" r="${rRim}" fill="${wheelRim}"/>
        <circle cx="${wbL}" cy="${wCY}" r="${rHub}" fill="#1e293b"/>
        <path d="M ${wbL - rRim * 0.8} ${wCY - rRim * 0.35} A ${rRim * 0.86} ${rRim * 0.86} 0 0 1 ${wbL - rRim * 0.38} ${wCY - rRim * 0.82}" stroke="${caliperHex}" stroke-width="1.6" fill="none"/>
      </g>
      <g>
        <circle cx="${wbR}" cy="${wCY}" r="${rTire}" fill="#090d14" stroke="#334155" stroke-width="0.9"/>
        <circle cx="${wbR}" cy="${wCY}" r="${rRim}" fill="${wheelRim}"/>
        <circle cx="${wbR}" cy="${wCY}" r="${rHub}" fill="#1e293b"/>
        <path d="M ${wbR - rRim * 0.8} ${wCY - rRim * 0.35} A ${rRim * 0.86} ${rRim * 0.86} 0 0 1 ${wbR - rRim * 0.38} ${wCY - rRim * 0.82}" stroke="${caliperHex}" stroke-width="1.6" fill="none"/>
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

  function formatRecordDate(ms, compact) {
    const n = Number(ms);
    if (!Number.isFinite(n) || n <= 0) return '';
    const d = new Date(n);
    if (isNaN(d.getTime())) return '';
    const yyyy = d.getFullYear();
    const yy = String(yyyy).slice(-2);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return compact ? `${yy}.${mm}.${dd} ${hh}:${mi}` : `${yyyy}.${mm}.${dd} ${hh}:${mi}`;
  }

  class HUDController {
    constructor(callbacks) {
      this.cb = callbacks;
      this.toastTimer = 0;
      this.lapBannerTimer = 0;
      this.trackCat = 'circuit';

      this.el = {
        titleScreen: document.getElementById('title-screen'),
        titleShell: document.getElementById('title-shell'),
        titleMain: document.getElementById('title-main'),
        titleMapPanel: document.getElementById('title-map-panel'),
        titleMapModeBadge: document.getElementById('title-map-mode-badge'),
        titleMapClose: document.getElementById('title-map-close'),
        titleTrackCatTabs: document.getElementById('title-track-cat-tabs'),
        titleTrackCatBtns: document.querySelectorAll('#title-track-cat-tabs [data-track-cat]'),
        titleTrackList: document.getElementById('title-track-list'),
        garageTrackCatTabs: document.getElementById('garage-track-cat-tabs'),
        garageTrackCatBtns: document.querySelectorAll('#garage-track-cat-tabs [data-track-cat]'),
        taFixedLapsBadge: document.getElementById('ta-fixed-laps-badge'),
        taFixedLapsVal: document.getElementById('ta-fixed-laps-val'),
        lapOptionsPanel: document.getElementById('lap-options-panel'),
        titleMapSelectedDesc: document.getElementById('title-map-selected-desc'),
        titleMapRaceDiff: document.getElementById('title-map-race-diff'),
        titleMapDiffBtns: document.querySelectorAll('[data-title-diff]'),
        titleMapGoBtn: document.getElementById('title-map-go-btn'),
        enterGarageBtn: document.getElementById('enter-garage-btn'),
        titleQuickRaceBtn: document.getElementById('title-quick-race-btn'),
        titleModeCards: document.querySelectorAll('[data-title-mode]'),
        titleShowcaseCard: document.getElementById('title-showcase-card'),
        titleCarPrev: document.getElementById('title-car-prev'),
        titleCarNext: document.getElementById('title-car-next'),
        titleCarSvg: document.getElementById('title-car-svg'),
        titleCarName: document.getElementById('title-car-name'),
        titleCarSpec: document.getElementById('title-car-spec'),
        titleActiveTrack: document.getElementById('title-active-track'),
        titleCarModal: document.getElementById('title-car-modal'),
        titleCarModalCard: document.querySelector('[data-title-car-modal-card]'),
        titleCarModalClose: document.getElementById('title-car-modal-close'),
        titleCarFilters: document.querySelectorAll('[data-tcm-group]'),
        titleCarGrid: document.getElementById('title-car-grid'),
        returnTitleBtn: document.getElementById('return-title-btn'),
        garageOverlay: document.getElementById('garage-overlay'),
        garageTuningModal: document.getElementById('garage-tuning-modal'),
        garageTuneDetailBtn: document.getElementById('garage-tune-detail-btn'),
        garageTuningCloseBtn: document.getElementById('garage-tuning-close'),
        garageTuningDoneBtn: document.getElementById('garage-tuning-done'),
        garageTuneSummary: document.getElementById('garage-tune-summary'),
        raceHud: document.getElementById('race-hud'),
        pitModal: document.getElementById('pit-modal'),
        pitCarThumb: document.getElementById('pit-car-thumb'),
        pitCarGroup: document.getElementById('pit-car-group'),
        pitCarConcept: document.getElementById('pit-car-concept'),
        pitCarDrive: document.getElementById('pit-car-drive'),
        pitCarInd: document.getElementById('pit-car-ind'),
        pitCarName: document.getElementById('pit-car-name'),
        pitColorDot: document.getElementById('pit-color-dot'),
        pitCarSpecText: document.getElementById('pit-car-spec-text'),
        pitStatHp: document.getElementById('pit-stat-hp'),
        pitStatTorque: document.getElementById('pit-stat-torque'),
        pitStatWeight: document.getElementById('pit-stat-weight'),
        pitStatPw: document.getElementById('pit-stat-pw'),
        pitStat0100: document.getElementById('pit-stat-0100'),
        pitStatTopSpeed: document.getElementById('pit-stat-topspeed'),
        pitAccelBar: document.getElementById('pit-accel-bar'),
        pitGripBar: document.getElementById('pit-grip-bar'),
        pitDriftBar: document.getElementById('pit-drift-bar'),
        pitGearTitle: document.getElementById('pit-gear-title'),
        pitFdInfo: document.getElementById('pit-fd-info'),
        pitGearChips: document.getElementById('pit-gear-chips'),
        pitGripRatio: document.getElementById('pit-grip-ratio'),
        pitTransMode: document.getElementById('pit-trans-mode'),
        pitTcsState: document.getElementById('pit-tcs-state'),
        finishModal: document.getElementById('finish-modal'),
        countdown: document.getElementById('countdown-banner'),
        ghostBanner: document.getElementById('ghost-banner'),
        ghostBannerSec: document.getElementById('ghost-banner-sec'),
        lapBanner: document.getElementById('lap-banner'),
        lapBannerTag: document.getElementById('lap-banner-tag'),
        lapBannerTime: document.getElementById('lap-banner-time'),
        lapBannerSub: document.getElementById('lap-banner-sub'),
        toast: document.getElementById('hud-toast'),

        trackList: document.getElementById('track-list'),
        carList: document.getElementById('car-list'),
        sigColorDot: document.getElementById('car-signature-color-dot'),
        sigColorName: document.getElementById('car-signature-color-name'),
        groupFilterBtns: document.querySelectorAll('.group-filter-btn'),
        indFilterBtns: document.querySelectorAll('.ind-filter-btn'),
        selectedTrackDesc: document.getElementById('selected-track-desc'),
        gtabCars: document.getElementById('gtab-cars'),
        topbarSummary: document.getElementById('topbar-summary'),
        heroCarName: document.getElementById('hero-car-name'),
        heroCarGroup: document.getElementById('hero-car-group'),
        heroCarConcept: document.getElementById('hero-car-concept'),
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
        modeRaceLaps: document.getElementById('mode-race-laps'),
        lapCountVal: document.getElementById('lap-count-val'),
        lapStepBtns: document.querySelectorAll('[data-lap-delta]'),
        lapPresetBtns: document.querySelectorAll('[data-lap-preset]'),
        raceOptionsPanel: document.getElementById('race-options-panel'),
        aiSimOptionsPanel: document.getElementById('ai-sim-options-panel'),
        aiSimCollisionChk: document.getElementById('ai-sim-collision-chk'),
        aiSimTotalBadge: document.getElementById('ai-sim-total-badge'),
        aiSimAddBtn: document.getElementById('ai-sim-add-btn'),
        aiSimPresetBtns: document.querySelectorAll('[data-sim-preset]'),
        aiSimRosterList: document.getElementById('ai-sim-roster-list'),
        simCountBtns: document.querySelectorAll('[data-sim-style][data-sim-val]'),
        raceDiffBtns: document.querySelectorAll('[data-race-diff]'),
        raceGridBtns: document.querySelectorAll('[data-race-grid]'),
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
        volWraps: document.querySelectorAll('[data-vol-wrap]'),
        volToggles: document.querySelectorAll('[data-vol-toggle]'),
        openOptionsBtns: document.querySelectorAll('[data-open-options]'),
        volModal: document.querySelector('[data-vol-modal]'),
        volModalCard: document.querySelector('[data-vol-modal-card]'),
        optTabBtns: document.querySelectorAll('[data-opt-tab]'),
        optPanes: document.querySelectorAll('[data-opt-pane]'),
        volCloseBtns: document.querySelectorAll('[data-vol-close]'),
        volIcons: document.querySelectorAll('[data-vol-icon]'),
        volChSliders: document.querySelectorAll('[data-ch-slider]'),
        volChVals: document.querySelectorAll('[data-ch-val]'),
        volChMutes: document.querySelectorAll('[data-ch-mute]'),
        volumePcts: document.querySelectorAll('[data-volume-pct]'),
        speedFxCanvas: document.getElementById('speed-fx-canvas'),
        speedFxBtns: document.querySelectorAll('[data-speed-fx]'),
        lowSpecBtns: document.querySelectorAll('[data-low-spec]'),
        lowSpecToggleBtns: document.querySelectorAll('[data-low-spec-toggle]'),
        resQualityBtns: document.querySelectorAll('[data-res-quality]'),
        renderResBadge: document.getElementById('render-res-badge'),
        racingLineBtns: document.querySelectorAll('[data-racing-line]'),
        racingLineToggleBtns: document.querySelectorAll('[data-racing-line-toggle]'),

        hudTopProg: document.getElementById('hud-top-prog'),
        hudTopProgressFill: document.getElementById('hud-top-progress-fill'),
        hudTopProgressCar: document.getElementById('hud-top-progress-car'),
        hudTaResultBtn: document.getElementById('hud-ta-result-btn'),
        hudTaResultIco: document.getElementById('hud-ta-result-ico'),
        hudTaResultLbl: document.getElementById('hud-ta-result-lbl'),
        hudEscBtn: document.getElementById('hud-esc-btn'),
        lapBannerActions: document.getElementById('lap-banner-actions'),
        lapBannerResultBtn: document.getElementById('lap-banner-result-btn'),
        hudBtnPit: document.getElementById('hud-btn-pit'),
        hudBtnCam: document.getElementById('hud-btn-cam'),
        hudBtnDetail: document.getElementById('hud-btn-detail'),
        hudBtnHide: document.getElementById('hud-btn-hide'),
        hudRestoreBtn: document.getElementById('hud-restore-btn'),
        minimapWidget: document.getElementById('hud-widget-minimap'),
        telemetryWidget: document.getElementById('hud-widget-telemetry'),

        uniRank: document.getElementById('hud-uni-rank'),
        uniCar: document.getElementById('hud-uni-car'),
        uniModeBadge: document.getElementById('hud-uni-mode-badge'),
        uniProg: document.getElementById('hud-uni-prog'),
        segThrWrap: document.getElementById('hud-seg-thr'),
        segBrkWrap: document.getElementById('hud-seg-brk'),
        segHbWrap: document.getElementById('hud-seg-hb'),
        uniTrans: document.getElementById('hud-uni-trans'),
        uniSteerWheel: document.getElementById('hud-uni-steer-wheel'),
        uniSteerArc: document.getElementById('hud-uni-steer-arc'),
        uniSteerDeg: document.getElementById('hud-uni-steer-deg'),
        uniSpeed: document.getElementById('hud-uni-speed'),
        uniRpmSegsWrap: document.getElementById('hud-uni-rpm-segs'),
        uniGearsWrap: document.getElementById('hud-uni-gears'),

        telemetryCanvas: document.getElementById('telemetry-canvas'),
        tireGripCanvas: document.getElementById('hud-tire-canvas'),
        driftGaugeWrap: document.getElementById('drift-gauge-wrap'),
        driftGaugeCanvas: document.getElementById('drift-gauge-canvas'),
        tachoCanvas: document.getElementById('tacho-canvas'),
        minimapCanvas: document.getElementById('minimap-canvas'),
        minimapTrackName: document.getElementById('minimap-track-name'),
        minimapTrackMeta: document.getElementById('minimap-track-meta'),
        navmapCanvas: document.getElementById('navmap-canvas'),
        navCornerBadge: document.getElementById('nav-corner-badge'),
        navZoomLabel: document.getElementById('nav-zoom-label'),
        navSpeedHint: document.getElementById('nav-speed-hint'),

        standingsWidget: document.getElementById('hud-widget-standings'),
        standingsTitle: document.getElementById('standings-title'),
        standingsCpBadge: document.getElementById('standings-cp-badge'),
        standingsList: document.getElementById('standings-list'),

        hudEditBtn: document.getElementById('hud-edit-btn'),
        hudSaveDefaultBtn: document.getElementById('hud-save-default-btn'),
        hudResetBtn: document.getElementById('hud-reset-btn'),
        hudWidgets: document.querySelectorAll('[data-hud-widget]'),

        finishTitle: document.getElementById('finish-title'),
        finishCard: document.querySelector('#finish-modal .modal-card'),
        finishSummary: document.getElementById('finish-summary'),
        finishReportWrap: document.getElementById('finish-report-wrap'),
        finishPos: document.getElementById('finish-pos'),
        finishTotal: document.getElementById('finish-total'),
        finishBest: document.getElementById('finish-best'),
        finishContinueBtn: document.getElementById('finish-continue-btn'),
        finishTaAutoWrap: document.getElementById('finish-ta-auto-wrap'),
        finishTaAutoCheck: document.getElementById('finish-ta-auto-check'),
        finishRetryBtn: document.getElementById('finish-retry-btn'),
        finishGarageBtn: document.getElementById('finish-garage-btn'),
        finishSimHeader: document.getElementById('finish-sim-header'),
        finishBroadcastBody: document.getElementById('finish-broadcast-body'),
        finishRankBig: document.getElementById('finish-rank-big'),
        finishRankUnit: document.getElementById('finish-rank-unit'),
        finishModeBadge: document.getElementById('finish-mode-badge'),
        finishCarPill: document.getElementById('finish-car-pill'),
        finishTrackName: document.getElementById('finish-track-name'),
        finishMainTime: document.getElementById('finish-main-time'),
        finishOpenRecordsBtn: document.getElementById('finish-open-records-btn'),
        finishTrackBest: document.getElementById('finish-track-best'),
        finishTrackNew: document.getElementById('finish-track-new'),
        finishCarBest: document.getElementById('finish-car-best'),
        finishCarNew: document.getElementById('finish-car-new'),
        finishGradeLaurel: document.getElementById('finish-grade-laurel'),
        finishGradeLetter: document.getElementById('finish-grade-letter'),
        finishBadgesCol: document.getElementById('finish-badges-col'),
        finishTopSpeed: document.getElementById('finish-topspeed'),

        titleCarBest: document.getElementById('title-car-best'),
        titleCarRank: document.getElementById('title-car-rank'),
        titleCarOdo: document.getElementById('title-car-odo'),
        heroCarBest: document.getElementById('hero-car-best'),
        heroCarRank: document.getElementById('hero-car-rank'),
        heroCarOdo: document.getElementById('hero-car-odo'),

        openRecordsBtns: document.querySelectorAll('[data-open-records]'),
        recordsModal: document.getElementById('records-modal'),
        recordsModalCard: document.querySelector('[data-records-modal-card]'),
        recordsModalClose: document.getElementById('records-modal-close'),
        recModalHeading: document.getElementById('rec-modal-heading'),
        recMainTabs: document.querySelectorAll('[data-rec-tab]'),
        recTabTuning: document.getElementById('rec-tab-tuning'),
        recTabCompare: document.getElementById('rec-tab-compare'),
        recScopeBtns: document.querySelectorAll('[data-rec-scope]'),
        recLbRefreshBtn: document.getElementById('rec-lb-refresh-btn'),
        recPaneLeaderboard: document.getElementById('rec-pane-leaderboard'),
        recPaneTuning: document.getElementById('rec-pane-tuning'),
        recPaneProfile: document.getElementById('rec-pane-profile'),
        recPaneCompare: document.getElementById('rec-pane-compare'),
        recTrackPrev: document.getElementById('rec-track-prev'),
        recTrackNext: document.getElementById('rec-track-next'),
        recTrackSelect: document.getElementById('rec-track-select'),
        recGroupTabs: document.querySelectorAll('[data-rec-group]'),
        recLbList: document.getElementById('rec-lb-list'),
        recCurrentRunBar: document.getElementById('rec-current-run-bar'),
        recThisGroup: document.getElementById('rec-this-group'),
        recThisCar: document.getElementById('rec-this-car'),
        recThisTime: document.getElementById('rec-this-time'),
        recThisThumb: document.getElementById('rec-this-thumb'),
        nickModal: document.getElementById('nickname-modal'),
        nickModalClose: document.getElementById('nick-modal-close'),
        nickModalForm: document.getElementById('nick-modal-form'),
        nickModalInput: document.getElementById('nick-modal-input'),
        nickModalErr: document.getElementById('nick-modal-err'),
        nickModalSkip: document.getElementById('nick-modal-skip'),
        recProfCarList: document.getElementById('rec-prof-car-list'),
        recProfSvg: document.getElementById('rec-prof-svg'),
        recProfBadges: document.getElementById('rec-prof-badges'),
        recProfName: document.getElementById('rec-prof-name'),
        recProfSub: document.getElementById('rec-prof-sub'),
        recProfDriveBtn: document.getElementById('rec-prof-drive-btn'),
        recProfKpis: document.getElementById('rec-prof-kpis'),
        recPerf0100: document.getElementById('rec-perf-0100'),
        recPerf0200: document.getElementById('rec-perf-0200'),
        recPerfBrake: document.getElementById('rec-perf-brake'),
        recProfCompletion: document.getElementById('rec-prof-completion'),
        recProfCompFill: document.getElementById('rec-prof-comp-fill'),
        recProfTracks: document.getElementById('rec-prof-tracks'),
        recVsCarA: document.getElementById('rec-vs-car-a'),
        recVsCarB: document.getElementById('rec-vs-car-b'),
        recVsTrack: document.getElementById('rec-vs-track'),
        recVsBoard: document.getElementById('rec-vs-board'),
        recFootDriveRow: document.getElementById('rec-foot-drive-row'),
        recResumeBtn: document.getElementById('rec-resume-btn'),
        recTaResultBtn: document.getElementById('rec-ta-result-btn'),
        recMpLobbyBtn: document.getElementById('rec-mp-lobby-btn'),
        recGarageBtn: document.getElementById('rec-garage-btn'),
        recDataTools: document.getElementById('rec-data-tools'),
        recFootHint: document.getElementById('rec-foot-hint'),
        recAdminBtn: document.getElementById('rec-admin-btn'),
        recAdminClearTrackBtn: document.getElementById('rec-admin-clear-track-btn'),
        adminPinModal: document.getElementById('admin-pin-modal'),
        adminPinClose: document.getElementById('admin-pin-close'),
        adminPinCancel: document.getElementById('admin-pin-cancel'),
        adminPinForm: document.getElementById('admin-pin-form'),
        adminPinInput: document.getElementById('admin-pin-input'),
        adminPinErr: document.getElementById('admin-pin-err'),
        adminPinSubmit: document.getElementById('admin-pin-submit'),
        recClearScopeBtn: document.getElementById('rec-clear-scope-btn'),
        recResetAllBtn: document.getElementById('rec-reset-all-btn'),

        pitCloseBtn: document.getElementById('pit-close-btn'),
        pitResetBtn: document.getElementById('pit-reset-btn'),

        spectatorPanel: document.getElementById('spectator-panel'),
        specTitle: document.querySelector('#spectator-panel .spec-title'),
        specCamBadge: document.getElementById('spec-cam-badge'),
        specOptBar: document.getElementById('spec-opt-bar'),
        specOptStatus: document.getElementById('spec-opt-status'),
        specSpeedBtns: document.querySelectorAll('[data-sim-speed]'),
        specSimCollisionChk: document.getElementById('spec-sim-collision-chk'),
        specReportBtn: document.getElementById('spec-report-btn'),
        specCardsWrap: document.getElementById('spectator-cards'),
        specCard3: document.getElementById('spec-card-3'),
        specOverviewTitle: document.getElementById('spec-overview-title'),
        specOverviewStats: document.getElementById('spec-overview-stats'),
        specOverviewSub: document.getElementById('spec-overview-sub'),

        // Multiplayer UI
        titleMpOpenBtn: document.getElementById('title-mp-open-btn'),
        hudMpBadge: document.getElementById('hud-mp-badge'),
        hudMpRoomText: document.getElementById('hud-mp-room-text'),
        hudMpModeText: document.getElementById('hud-mp-mode-text'),
        hudMpPlayersText: document.getElementById('hud-mp-players-text'),
        hudMpPingText: document.getElementById('hud-mp-ping-text'),
        hudMpSummonBtn: document.getElementById('hud-mp-summon-btn'),
        mpModal: document.getElementById('mp-modal'),
        mpModalCard: document.querySelector('[data-mp-modal-card]'),
        mpModalClose: document.getElementById('mp-modal-close'),
        mpConnPill: document.getElementById('mp-conn-pill'),
        mpEntryView: document.getElementById('mp-entry-view'),
        mpNicknameInput: document.getElementById('mp-nickname-input'),
        mpTabBtns: document.querySelectorAll('[data-mp-tab]'),
        mpTabHost: document.getElementById('mp-tab-host'),
        mpTabJoin: document.getElementById('mp-tab-join'),
        mpPaneHost: document.getElementById('mp-pane-host'),
        mpPaneJoin: document.getElementById('mp-pane-join'),
        mpEntryModeBtns: document.querySelectorAll('[data-mp-entry-mode]'),
        weatherPresetRow: document.getElementById('weather-preset-row'),
        weatherPresetRows: document.querySelectorAll('#weather-preset-row, #garage-weather-preset-row'),
        weatherPresetBtns: document.querySelectorAll('[data-weather-preset]'),
        weatherLockHint: document.getElementById('weather-lock-hint'),
        weatherLockHints: document.querySelectorAll('#weather-lock-hint, #garage-weather-lock-hint'),
        mpHostTrackSelect: document.getElementById('mp-host-track-select'),
        mpHostWeather: document.getElementById('mp-host-weather'),
        mpHostLapsField: document.getElementById('mp-host-laps-field'),
        mpEntryLapsBtns: document.querySelectorAll('[data-mp-entry-laps]'),
        mpEntryGroupBtns: document.querySelectorAll('[data-mp-entry-group]'),
        mpHostFillAiChk: document.getElementById('mp-host-fill-ai-chk'),
        mpHostCollisionChk: document.getElementById('mp-host-collision-chk'),
        mpCreateRoomBtn: document.getElementById('mp-create-room-btn'),
        mpRoomCodeInput: document.getElementById('mp-room-code-input'),
        mpJoinRoomBtn: document.getElementById('mp-join-room-btn'),
        mpEntryStatus: document.getElementById('mp-entry-status'),
        mpLobbyView: document.getElementById('mp-lobby-view'),
        mpLobbyCode: document.getElementById('mp-lobby-code'),
        mpLobbyRoleBadge: document.getElementById('mp-lobby-role-badge'),
        mpCopyInviteBtn: document.getElementById('mp-copy-invite-btn'),
        mpLeaveRoomBtn: document.getElementById('mp-leave-room-btn'),
        mpLobbySlotCount: document.getElementById('mp-lobby-slot-count'),
        mpPlayerList: document.getElementById('mp-player-list'),
        mpSettingsLockNote: document.getElementById('mp-settings-lock-note'),
        mpLobbyModeBtns: document.querySelectorAll('[data-mp-mode]'),
        mpLobbyTrackSelect: document.getElementById('mp-lobby-track-select'),
        mpLobbyWeather: document.getElementById('mp-lobby-weather'),
        optHapticChk: document.getElementById('opt-haptic-chk'),
        hudAeroStatus: document.getElementById('hud-aero-status'),
        hudSlipstreamBadge: document.getElementById('hud-slipstream-badge'),
        hudSlipstreamPct: document.getElementById('hud-slipstream-pct'),
        hudWetBadge: document.getElementById('hud-wet-badge'),
        hudHydroBadge: document.getElementById('hud-hydro-badge'),
        mpLobbyLapsRow: document.getElementById('mp-lobby-laps-row'),
        mpLobbyLapsBtns: document.querySelectorAll('[data-mp-laps]'),
        mpLobbyGroupBtns: document.querySelectorAll('[data-mp-group]'),
        mpLobbyCarGroupNote: document.getElementById('mp-lobby-car-group-note'),
        mpLobbyFillAi: document.getElementById('mp-lobby-fill-ai'),
        mpLobbyCollisionChk: document.getElementById('mp-lobby-collision-chk'),
        mpLobbyCollisionLabel: document.getElementById('mp-lobby-collision-label'),
        mpLobbyCarSelect: document.getElementById('mp-lobby-car-select'),
        mpLobbyCarCard: document.getElementById('mp-lobby-car-card'),
        mpLobbyCarThumb: document.getElementById('mp-lobby-car-thumb'),
        mpLobbyCarBadges: document.getElementById('mp-lobby-car-badges'),
        mpLobbyCarName: document.getElementById('mp-lobby-car-name'),
        mpLobbyCarSub: document.getElementById('mp-lobby-car-sub'),
        mpLobbyCarOpenBtn: document.getElementById('mp-lobby-car-open-btn'),
        mpLobbyCarSpecs: document.getElementById('mp-lobby-car-specs'),
        mpLobbyCarBars: document.getElementById('mp-lobby-car-bars'),
        mpCarPickerModal: document.getElementById('mp-car-picker-modal'),
        mpCarPickerCard: document.querySelector('[data-mp-car-picker-card]'),
        mpCarPickerTitle: document.getElementById('mp-car-picker-title'),
        mpCarPickerSub: document.getElementById('mp-car-picker-sub'),
        mpCarPickerClose: document.getElementById('mp-car-picker-close'),
        mpCarPickerFilters: document.getElementById('mp-car-picker-filters'),
        mpCarPickerFilterBtns: document.querySelectorAll('#mp-car-picker-filters [data-mp-pick-group]'),
        mpCarPickerGrid: document.getElementById('mp-car-picker-grid'),
        mpLobbyPaintSwatches: document.getElementById('mp-lobby-paint-swatches'),
        mpLobbyHint: document.getElementById('mp-lobby-hint'),
        mpReadyToggleBtn: document.getElementById('mp-ready-toggle-btn'),
        mpStartSessionBtn: document.getElementById('mp-start-session-btn'),
        // Phase 3: Global #1 Ghost & Multiplayer 2.0
        ghostToggleBtns: document.querySelectorAll('[data-ghost-toggle]'),
        hudGhostBadge: document.getElementById('hud-ghost-badge'),
        hudMpPingBadge: document.getElementById('hud-mp-ping-badge'),
        hudMpPingVal: document.getElementById('hud-mp-ping-val'),
        hudMpQuickchat: document.getElementById('hud-mp-quickchat'),
        hudMpChatToggle: document.getElementById('hud-mp-chat-toggle'),
        hudMpChatBar: document.getElementById('hud-mp-chat-bar'),
        hudMpChatFeed: document.getElementById('hud-mp-chat-feed'),
        mpQchatBtns: document.querySelectorAll('.mp-qchat-btn[data-qchat-idx]'),
        mpSpectateBar: document.getElementById('mp-spectate-bar'),
        mpSpecPrev: document.getElementById('mp-spec-prev'),
        mpSpecLabel: document.getElementById('mp-spec-label'),
        mpSpecNext: document.getElementById('mp-spec-next'),
        mpSpecResultsBtn: document.getElementById('mp-spec-results-btn'),
        finishMpSpectateBtn: document.getElementById('finish-mp-spectate-btn')
      };

      this.telemetryCtx = this.el.telemetryCanvas ? this.el.telemetryCanvas.getContext('2d') : null;
      this.tireGripCtx = this.el.tireGripCanvas ? this.el.tireGripCanvas.getContext('2d') : null;
      this.driftGaugeCtx = this.el.driftGaugeCanvas ? this.el.driftGaugeCanvas.getContext('2d') : null;
      this.tachoCtx = this.el.tachoCanvas ? this.el.tachoCanvas.getContext('2d') : null;
      this.minimapCtx = this.el.minimapCanvas ? this.el.minimapCanvas.getContext('2d') : null;
      this.navmapCtx = this.el.navmapCanvas ? this.el.navmapCanvas.getContext('2d') : null;
      this.speedFxCtx = this.el.speedFxCanvas ? this.el.speedFxCanvas.getContext('2d') : null;
      this.speedFxRays = [];
      const rayTotal = 36;
      const arcStart = -Math.PI * 1.16;
      const arcSpan = Math.PI * 1.32; // upper & side perimeter only, skipping 6 o'clock car zone
      for (let i = 0; i < rayTotal; i++) {
        const tier = i % 3;
        const u = (i + 0.5) / rayTotal;
        this.speedFxRays.push({
          angle: arcStart + u * arcSpan + (Math.random() - 0.5) * 0.07,
          phase: Math.random(),
          speed: tier === 2 ? 2.1 + Math.random() * 1.1 : 1.45 + Math.random() * 0.9,
          len: tier === 2 ? 0.14 + Math.random() * 0.07 : 0.10 + Math.random() * 0.06,
          halfW: tier === 2 ? 1.45 + Math.random() * 0.55 : 0.90 + Math.random() * 0.45,
          alpha: tier === 2 ? 0.65 + Math.random() * 0.35 : 0.48 + Math.random() * 0.40,
          radOffset: (Math.random() - 0.5) * 0.08,
          tier
        });
      }
      // Pooled crisp peripheral radial speedlines (> 155 km/h, zero per-frame allocations)
      this._speedFxCrispRays = [];
      const crispTotal = 28;
      for (let i = 0; i < crispTotal; i++) {
        const u = (i + 0.5) / crispTotal;
        this._speedFxCrispRays.push({
          angle: -Math.PI * 1.18 + u * (Math.PI * 1.36) + (Math.random() - 0.5) * 0.05,
          phase: Math.random(),
          speed: 2.8 + Math.random() * 1.8,
          len: 0.08 + Math.random() * 0.11,
          bright: i % 3 === 0 ? 1 : 0,
          radBias: (Math.random() - 0.5) * 0.06
        });
      }
      // Pooled raindrop lens streaks (subtle 2D glass streaks in 'rain', zero per-frame allocations)
      this._rainLensStreaks = [];
      const rainTotal = 28;
      for (let i = 0; i < rainTotal; i++) {
        this._rainLensStreaks.push({
          u: Math.random(),
          v: Math.random(),
          speed: 0.95 + Math.random() * 0.85,
          len: 26 + Math.random() * 34,
          thick: 0.9 + Math.random() * 0.9,
          bright: i % 3 === 0 ? 1 : 0
        });
      }
      this._weatherPreset = 'track';
      this._aeroDraftOn = null;
      this._aeroWetOn = null;
      this._aeroHydroOn = null;
      this._aeroAnyOn = null;
      this._aeroDraftPct = -1;
      this._mpPingVisible = null;
      this._mpPingQuality = '';
      this._mpPingRtt = -1;
      this._mpQuickchatVisible = null;
      this._ghostBadgeVisible = null;
      this._ghostSource = 'personal';
      this._ghostActiveMeta = null;
      this._mpSpectateVisible = null;
      this._mpSpectateLabel = '';
      this._effectiveWeather = 'track';
      this._currentMode = 'race';
      this._mpEntryWeather = 'track';
      this._standingsRowPool = [];
      this.speedFxActivePrev = false;
      this.lowSpecMode = false;
      this._lowSpecHudAccum = 0;
      this._lowSpecHudDrawnOnce = false;
      this._speedFxVigCache = null;
      this._speedFxRimCache = null;
      this._speedFxCacheW = 0;
      this._speedFxCacheH = 0;
      this._speedFxBuckets = [];
      const _sfxColors = ['215, 240, 255', '245, 252, 255'];
      const _sfxAlphas = [0.11, 0.24, 0.42];
      for (let c = 0; c < _sfxColors.length; c++) {
        for (let aIdx = 0; aIdx < _sfxAlphas.length; aIdx++) {
          this._speedFxBuckets.push({
            fillStyle: `rgba(${_sfxColors[c]}, ${_sfxAlphas[aIdx]})`,
            coords: []
          });
        }
      }
      this.uiHidden = false;
      this.detailWidgetsVisible = false;
      this.lastDriftGaugeSide = 'left';

      const buildSegs = (wrap, count) => {
        if (!wrap) return [];
        wrap.innerHTML = '';
        const list = [];
        for (let i = 0; i < count; i++) {
          const el = document.createElement('i');
          wrap.appendChild(el);
          list.push(el);
        }
        return list;
      };
      this.thrSegs = buildSegs(this.el.segThrWrap, 10);
      this.brkSegs = buildSegs(this.el.segBrkWrap, 10);
      this.hbSegs = buildSegs(this.el.segHbWrap, 10);
      this.rpmSegs = buildSegs(this.el.uniRpmSegsWrap, 22);
      this._gearStripMax = 6;
      this.gearEls = this.el.uniGearsWrap
        ? Array.from(this.el.uniGearsWrap.querySelectorAll('[data-gear]'))
        : [];
      this.gTrail = [];
      this.standingsTimer = 0;
      this.lastStandingsMode = '';
      this.lastStandingsRows = -1;
      this.hudEditMode = false;
      this.hudLayout = this.loadHudLayout();

      this.bindStaticEvents();
      this.initHudWidgetLayout();
      window.ApexHudController = this;
    }

    prepareHiDpiCanvas(canvas, ctx, logicalW, logicalH, widgetId) {
      if (!canvas || !ctx) return { w: logicalW, h: logicalH, dpr: 1 };
      const widgetScale =
        widgetId && this.hudLayout && this.hudLayout[widgetId] && this.hudLayout[widgetId].scale
          ? this.hudLayout[widgetId].scale
          : 1;
      const maxDpr = this.lowSpecMode ? 1.5 : 4;
      const baseDpr = Math.min(maxDpr, window.devicePixelRatio || 1);
      const effDpr = Math.min(maxDpr, Math.max(1, baseDpr * Math.max(1, widgetScale)));
      const targetW = Math.round(logicalW * effDpr);
      const targetH = Math.round(logicalH * effDpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(effDpr, 0, 0, effDpr, 0, 0);
      return { w: logicalW, h: logicalH, dpr: effDpr };
    }

    loadHudLayout() {
      try {
        const raw = localStorage.getItem(HUD_LAYOUT_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch (e) {
        warnHudOnce('loadHudLayout', e);
        return {};
      }
    }

    saveHudLayout() {
      try {
        localStorage.setItem(HUD_LAYOUT_STORAGE_KEY, JSON.stringify(this.hudLayout || {}));
      } catch (e) {
        warnHudOnce('saveHudLayout', e);
      }
    }

    getDefaultWidgetScale(id) {
      if (IS_MOBILE_HUD && id && MOBILE_DEFAULT_SCALES[id] !== undefined) {
        return MOBILE_DEFAULT_SCALES[id];
      }
      return 1;
    }

    clampWidgetRect(el, left, top, scale) {
      const s = Math.max(HUD_MIN_SCALE, Math.min(HUD_MAX_SCALE, scale || 1));
      const baseW = el.offsetWidth || 180;
      const baseH = el.offsetHeight || 120;
      const maxScaleW = Math.max(HUD_MIN_SCALE, (window.innerWidth - 12) / Math.max(baseW, 1));
      const maxScaleH = Math.max(HUD_MIN_SCALE, (window.innerHeight - 12) / Math.max(baseH, 1));
      const effScale = Math.min(s, maxScaleW, maxScaleH);
      const scaledW = baseW * effScale;
      const scaledH = baseH * effScale;
      const clampedLeft = Math.max(4, Math.min(window.innerWidth - scaledW - 4, left));
      const clampedTop = Math.max(4, Math.min(window.innerHeight - scaledH - 4, top));
      const res = {
        left: Math.round(clampedLeft),
        top: Math.round(clampedTop),
        scale: Number(effScale.toFixed(3))
      };
      if (el && el.dataset && el.dataset.hudWidget === 'drift_gauge') {
        const centerX = clampedLeft + scaledW * 0.5;
        const side = centerX > window.innerWidth * 0.5 ? 'right' : 'left';
        const rawInset = side === 'right' ? window.innerWidth - scaledW - clampedLeft : clampedLeft;
        const maxInset = Math.max(4, window.innerWidth * 0.5 - scaledW * 0.5);
        res.edgeInset = Math.round(Math.max(4, Math.min(maxInset, rawInset)));
        res.editSide = side;
      }
      return res;
    }

    applyWidgetLayout(el, cfg) {
      if (!el || !cfg) return;
      el.classList.add('hud-positioned');
      let effLeft = cfg.left;
      if (el.dataset && el.dataset.hudWidget === 'drift_gauge' && isFinite(cfg.edgeInset)) {
        const scaledW = (el.offsetWidth || 176) * (cfg.scale || 1);
        const side = el.classList.contains('hud-dragging')
          ? (cfg.editSide || this.lastDriftGaugeSide || 'left')
          : (this.lastDriftGaugeSide || cfg.editSide || 'left');
        if (!el.classList.contains('hud-dragging')) {
          effLeft =
            side === 'right'
              ? Math.max(4, Math.min(window.innerWidth - scaledW - 4, Math.round(window.innerWidth - scaledW - cfg.edgeInset)))
              : Math.max(4, Math.min(window.innerWidth - scaledW - 4, Math.round(cfg.edgeInset)));
        }
      }
      el.style.left = `${effLeft}px`;
      el.style.top = `${cfg.top}px`;
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.setProperty('--hud-scale', String(cfg.scale));
      el.dataset.scalePct = `${Math.round(cfg.scale * 100)}%`;
    }

    applyAllHudLayouts() {
      if (!this.el.raceHud) return;
      if (this._bindSingleHudWidget) {
        const nodes = document.querySelectorAll('[data-hud-widget], [data-hud-id]');
        this.el.hudWidgets = nodes;
        nodes.forEach((el) => this._bindSingleHudWidget(el));
      }
      if (!this.el.hudWidgets) return;
      if (this.el.raceHud.classList.contains('hidden')) return;

      const vw = window.innerWidth || 0;
      if (!IS_MOBILE_HUD && vw > 0 && vw <= 1560) {
        const rects = {};
        let hasCollisionOrClip = false;
        const criticalIds = ['unified', 'standings', 'navmap'];

        this.el.hudWidgets.forEach((el) => {
          if (el.offsetWidth === 0 && el.offsetHeight === 0) return;
          const id = el.dataset.hudWidget || el.dataset.hudId;
          if (!id || criticalIds.indexOf(id) === -1) return;
          const saved = this.hudLayout[id];
          if (!saved || !isFinite(saved.left) || !isFinite(saved.top)) return;
          if (saved.left > vw - 180) {
            hasCollisionOrClip = true;
            return;
          }
          const c = this.clampWidgetRect(el, saved.left, saved.top, saved.scale || 1);
          const s = c.scale || 1;
          const w = (el.offsetWidth || 180) * s;
          const h = (el.offsetHeight || 120) * s;
          rects[id] = { left: c.left, top: c.top, right: c.left + w, bottom: c.top + h };
        });

        const overlaps = (a, b, pad) => {
          if (!a || !b) return false;
          const p = pad || 4;
          return a.left < b.right + p && a.right + p > b.left && a.top < b.bottom + p && a.bottom + p > b.top;
        };

        if (!hasCollisionOrClip) {
          if (
            overlaps(rects.unified, rects.standings, 6) ||
            overlaps(rects.unified, rects.navmap, 6) ||
            overlaps(rects.standings, rects.navmap, 6)
          ) {
            hasCollisionOrClip = true;
          }
        }
        if (!hasCollisionOrClip) {
          const railEl = this.el.raceHud.querySelector('.rm-quick-rail');
          if (railEl && railEl.offsetWidth > 0 && railEl.offsetHeight > 0) {
            const rr = railEl.getBoundingClientRect();
            const railRect = { left: rr.left, top: rr.top, right: rr.right, bottom: rr.bottom };
            if (
              overlaps(rects.unified, railRect, 8) ||
              overlaps(rects.standings, railRect, 8)
            ) {
              hasCollisionOrClip = true;
            }
          }
        }

        if (hasCollisionOrClip) {
          this._clearInlineHudStyles();
          return;
        }
      }

      this.el.hudWidgets.forEach((el) => {
        if (el.offsetWidth === 0 && el.offsetHeight === 0) return;
        const id = el.dataset.hudWidget || el.dataset.hudId;
        const saved = id ? this.hudLayout[id] : null;
        if (saved && isFinite(saved.left) && isFinite(saved.top)) {
          const clamped = this.clampWidgetRect(el, saved.left, saved.top, saved.scale || 1);
          if (id === 'drift_gauge' && isFinite(saved.edgeInset)) {
            clamped.edgeInset = saved.edgeInset;
          }
          this.hudLayout[id] = clamped;
          this.applyWidgetLayout(el, clamped);
        }
      });
    }

    loadUserDefaultHudLayout() {
      try {
        const raw = localStorage.getItem(HUD_USER_DEFAULT_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : null;
      } catch (e) {
        warnHudOnce('loadUserDefaultHudLayout', e);
        return null;
      }
    }

    saveCurrentAsUserDefault() {
      this.saveHudLayout();
      try {
        localStorage.setItem(HUD_USER_DEFAULT_KEY, JSON.stringify(this.hudLayout || {}));
      } catch (e) {
        warnHudOnce('saveCurrentAsUserDefault', e);
      }
      if (this.cb.onSaveDriveDefaults) {
        this.cb.onSaveDriveDefaults();
      }
      if (this.hudEditMode) {
        this.toggleHudEditMode(false, true);
      }
      this.showToast('💾 현재 HUD 위치(랩 팝업 포함) · 상세 계측 · 주행 기본 세팅을 로컬에 저장했습니다', 3.2);
    }

    _clearInlineHudStyles() {
      if (!this.el.hudWidgets) return;
      this.el.hudWidgets.forEach((el) => {
        el.classList.remove('hud-positioned', 'hud-dragging', 'hud-resizing');
        el.style.left = '';
        el.style.top = '';
        el.style.right = '';
        el.style.bottom = '';
        el.style.removeProperty('--hud-scale');
        delete el.dataset.scalePct;
      });
    }

    resetHudLayout(forceFactory) {
      const savedUserDef = !forceFactory ? this.loadUserDefaultHudLayout() : null;
      this._clearInlineHudStyles();
      if (savedUserDef) {
        this.hudLayout = JSON.parse(JSON.stringify(savedUserDef));
        this.saveHudLayout();
        this.applyAllHudLayouts();
        if (this.cb.onRestoreDriveDefaults) {
          this.cb.onRestoreDriveDefaults(false);
        }
        this.showToast('↺ 로컬에 저장된 내 기본 세팅(HUD · 상세 계측 · 주행 옵션)으로 복원했습니다', 2.8);
        return;
      }
      this.hudLayout = {};
      try {
        localStorage.removeItem(HUD_LAYOUT_STORAGE_KEY);
        if (forceFactory) localStorage.removeItem(HUD_USER_DEFAULT_KEY);
      } catch (e) {
        warnHudOnce('resetHudLayout', e);
      }
      if (this.cb.onRestoreDriveDefaults) {
        this.cb.onRestoreDriveDefaults(true);
      }
      this.showToast('↺ HUD 위치 · 상세 계측 · 주행 세팅이 순정 기본값으로 초기화되었습니다', 2.8);
    }

    _ensureMobileHudInspector() {
      if (!IS_MOBILE_HUD || !this.el.raceHud) return null;
      if (this._mobileInspectorBar) return this._mobileInspectorBar;

      const bar = document.createElement('div');
      bar.id = 'mobile-hud-editor-bar';
      bar.className = 'mobile-hud-editor-bar hidden';
      bar.innerHTML =
        '<div class="mhe-head" id="mhe-drag-handle" title="드래그해 편집 바 이동">' +
          '<span class="mhe-grip" aria-hidden="true">⋮⋮</span>' +
          '<span class="mhe-badge">HUD</span>' +
          '<strong id="mhe-widget-name" class="mhe-name">위젯을 탭해 선택</strong>' +
          '<span id="mhe-scale-val" class="mhe-pct">100%</span>' +
        '</div>' +
        '<div class="mhe-scale-row">' +
          '<button type="button" id="mhe-scale-minus" class="mhe-step-btn" aria-label="크기 축소">−</button>' +
          '<input type="range" id="mhe-scale-slider" class="mhe-slider" min="34" max="145" step="1" value="60" aria-label="위젯 크기 조절" />' +
          '<button type="button" id="mhe-scale-plus" class="mhe-step-btn" aria-label="크기 확대">+</button>' +
        '</div>' +
        '<div class="mhe-actions">' +
          '<button type="button" id="mhe-reset-btn" class="mhe-act-btn">↺ 기본</button>' +
          '<button type="button" id="mhe-save-btn" class="mhe-act-btn primary">💾 저장</button>' +
          '<button type="button" id="mhe-done-btn" class="mhe-act-btn done">✓ 완료</button>' +
        '</div>';

      bar.addEventListener('pointerdown', (e) => e.stopPropagation());
      this.el.raceHud.appendChild(bar);

      // Make the compact HUD editor bar draggable anywhere on screen
      const dragHandle = bar.querySelector('#mhe-drag-handle');
      if (dragHandle) {
        let barDrag = null;
        dragHandle.addEventListener('pointerdown', (e) => {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          e.preventDefault();
          e.stopPropagation();
          const rect = bar.getBoundingClientRect();
          bar.style.left = `${Math.round(rect.left)}px`;
          bar.style.top = `${Math.round(rect.top)}px`;
          bar.style.bottom = 'auto';
          bar.style.transform = 'none';
          bar.classList.add('mhe-dragging');
          barDrag = {
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            origLeft: rect.left,
            origTop: rect.top,
            w: rect.width,
            h: rect.height
          };
          try {
            if (dragHandle.setPointerCapture) dragHandle.setPointerCapture(e.pointerId);
          } catch (err) {}
        });
        dragHandle.addEventListener('pointermove', (e) => {
          if (!barDrag || e.pointerId !== barDrag.pointerId) return;
          const nextL = Math.max(4, Math.min(window.innerWidth - barDrag.w - 4, barDrag.origLeft + (e.clientX - barDrag.startX)));
          const nextT = Math.max(4, Math.min(window.innerHeight - barDrag.h - 4, barDrag.origTop + (e.clientY - barDrag.startY)));
          bar.style.left = `${Math.round(nextL)}px`;
          bar.style.top = `${Math.round(nextT)}px`;
        });
        const endBarDrag = (e) => {
          if (!barDrag || (e.pointerId !== undefined && e.pointerId !== barDrag.pointerId)) return;
          bar.classList.remove('mhe-dragging');
          try {
            if (dragHandle.hasPointerCapture && dragHandle.hasPointerCapture(barDrag.pointerId)) {
              dragHandle.releasePointerCapture(barDrag.pointerId);
            }
          } catch (err) {}
          barDrag = null;
        };
        dragHandle.addEventListener('pointerup', endBarDrag);
        dragHandle.addEventListener('pointercancel', endBarDrag);
      }
      this._mobileInspectorBar = bar;
      this._mheNameEl = bar.querySelector('#mhe-widget-name');
      this._mheValEl = bar.querySelector('#mhe-scale-val');
      this._mheSliderEl = bar.querySelector('#mhe-scale-slider');

      const applyScaleFromInspector = (nextScale) => {
        const el = this._selectedHudWidgetEl;
        if (!el) return;
        const id = el.dataset.hudWidget;
        const rect = el.getBoundingClientRect();
        const curCfg = id && this.hudLayout[id];
        const baseLeft = curCfg ? curCfg.left : rect.left;
        const baseTop = curCfg ? curCfg.top : rect.top;
        const clamped = this.clampWidgetRect(el, baseLeft, baseTop, nextScale);
        this.applyWidgetLayout(el, clamped);
        if (id) {
          this.hudLayout[id] = clamped;
          this.saveHudLayout();
        }
        this._syncMobileHudInspector();
      };

      if (this._mheSliderEl) {
        this._mheSliderEl.addEventListener('input', () => {
          applyScaleFromInspector(Number(this._mheSliderEl.value) / 100);
        });
      }
      const minusBtn = bar.querySelector('#mhe-scale-minus');
      const plusBtn = bar.querySelector('#mhe-scale-plus');
      if (minusBtn) {
        minusBtn.addEventListener('click', () => {
          const cur = Number(this._mheSliderEl ? this._mheSliderEl.value : 60) / 100;
          applyScaleFromInspector(cur - 0.05);
        });
      }
      if (plusBtn) {
        plusBtn.addEventListener('click', () => {
          const cur = Number(this._mheSliderEl ? this._mheSliderEl.value : 60) / 100;
          applyScaleFromInspector(cur + 0.05);
        });
      }
      const resetBtn = bar.querySelector('#mhe-reset-btn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          this.resetHudLayout(true);
          this._syncMobileHudInspector();
        });
      }
      const saveBtn = bar.querySelector('#mhe-save-btn');
      if (saveBtn) {
        saveBtn.addEventListener('click', () => {
          this.saveCurrentAsUserDefault();
        });
      }
      const doneBtn = bar.querySelector('#mhe-done-btn');
      if (doneBtn) {
        doneBtn.addEventListener('click', () => {
          this.toggleHudEditMode(false);
        });
      }
      return bar;
    }

    _selectHudWidget(el) {
      if (this.el.hudWidgets) {
        this.el.hudWidgets.forEach((w) => w.classList.remove('hud-selected'));
      }
      this._selectedHudWidgetEl = el || null;
      if (el) {
        el.classList.add('hud-selected');
      }
      this._syncMobileHudInspector();
    }

    _syncMobileHudInspector() {
      if (!IS_MOBILE_HUD) return;
      const bar = this._ensureMobileHudInspector();
      if (!bar) return;
      bar.classList.toggle('hidden', !this.hudEditMode);
      if (!this.hudEditMode) return;

      const el = this._selectedHudWidgetEl;
      if (!el) {
        if (this._mheNameEl) this._mheNameEl.textContent = '위젯을 탭해 선택 · 드래그 이동';
        if (this._mheValEl) this._mheValEl.textContent = '--%';
        if (this._mheSliderEl) this._mheSliderEl.disabled = true;
        return;
      }
      const id = el.dataset.hudWidget || el.dataset.hudId;
      const scale =
        (id && this.hudLayout[id] && this.hudLayout[id].scale) ||
        this.getDefaultWidgetScale(id);
      const pct = Math.round(scale * 100);
      if (this._mheNameEl) {
        this._mheNameEl.textContent = HUD_WIDGET_LABELS[id] || el.dataset.hudLabel || id || 'HUD 위젯';
      }
      if (this._mheValEl) this._mheValEl.textContent = `${pct}%`;
      if (this._mheSliderEl) {
        this._mheSliderEl.disabled = false;
        this._mheSliderEl.value = String(Math.max(34, Math.min(145, pct)));
      }
    }

    toggleHudEditMode(force, silent) {
      this.hudEditMode = typeof force === 'boolean' ? force : !this.hudEditMode;
      if (this.el.raceHud) {
        this.el.raceHud.classList.toggle('hud-edit-mode', this.hudEditMode);
      }
      if (this.el.hudEditBtn) {
        this.el.hudEditBtn.classList.toggle('active', this.hudEditMode);
      }
      if (this.hudEditMode) {
        if (this.el.lapBanner && this.lapBannerTimer <= 0) {
          if (this.el.lapBannerTag) this.el.lapBannerTag.textContent = 'LAP 1 COMPLETE · 위치 편집';
          if (this.el.lapBannerTime) this.el.lapBannerTime.textContent = '01:02.345';
          if (this.el.lapBannerSub) {
            this.el.lapBannerSub.textContent = IS_MOBILE_HUD
              ? '드래그: 이동 · 하단 바/두 손가락 핀치: 크기 조절'
              : '드래그: 이동 · 휠: 크기 · 💾 저장으로 기본값 보관';
          }
          if (this.el.lapBannerActions) this.el.lapBannerActions.classList.add('hidden');
          this.el.lapBanner.classList.remove('is-best', 'is-final');
        }
        if (this.el.toast) {
          if (!this.el.toast.textContent || this.el.toast.classList.contains('hidden')) {
            this.el.toast.textContent = IS_MOBILE_HUD
              ? '⏱️ 알림 팝업 (드래그 이동 · 슬라이더/핀치 크기)'
              : '⏱️ 0-100 · HUD 알림 팝업 (드래그 이동 · 휠 크기 조절)';
          }
          this.el.toast.classList.remove('hidden');
        }
        this.applyAllHudLayouts();
        this.drawDriftGauge(null);
        if (IS_MOBILE_HUD) {
          const defaultSel =
            this._selectedHudWidgetEl ||
            document.getElementById('hud-widget-unified') ||
            (this.el.hudWidgets && this.el.hudWidgets[0]);
          this._selectHudWidget(defaultSel);
        }
        if (!silent) {
          this.showToast(
            IS_MOBILE_HUD
              ? 'HUD 편집: 위젯을 탭/드래그해 이동하고 하단 슬라이더나 두 손가락으로 크기 조절'
              : 'HUD 편집 모드: 0-100·알림/랩 팝업 포함 드래그 이동 · 휠 크기 조절 · [💾 저장] 보관',
            3.6
          );
        }
      } else {
        if (IS_MOBILE_HUD) {
          this._selectHudWidget(null);
        }
        if (this.el.lapBanner && this.lapBannerTimer <= 0) {
          this.el.lapBanner.classList.add('hidden');
        }
        if (this.el.driftGaugeWrap && !this._lastDriftActive) {
          this.el.driftGaugeWrap.classList.remove('visible');
        }
        this.saveHudLayout();
        if (!silent) {
          this.showToast('HUD 편집 완료 (자동 로컬 저장됨)');
        }
      }
    }

    initHudWidgetLayout() {
      if (this.el.hudEditBtn) {
        this.el.hudEditBtn.addEventListener('click', () => {
          this.toggleHudEditMode();
          this.el.hudEditBtn.blur();
        });
      }
      if (this.el.hudSaveDefaultBtn) {
        this.el.hudSaveDefaultBtn.addEventListener('click', () => {
          this.saveCurrentAsUserDefault();
          this.el.hudSaveDefaultBtn.blur();
        });
      }
      if (this.el.hudResetBtn) {
        this.el.hudResetBtn.addEventListener('click', (e) => {
          this.resetHudLayout(!!(e && e.shiftKey));
          this.el.hudResetBtn.blur();
        });
      }

      if (!this.el.hudWidgets || this.el.hudWidgets.length === 0) return;

      let activeDrag = null;
      let activePinch = null;
      const widgetPointers = new Map();

      const onPointerMove = (e) => {
        if (activePinch && widgetPointers.has(e.pointerId)) {
          widgetPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const pts = Array.from(widgetPointers.values());
          if (pts.length >= 2) {
            const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            const ratio = dist / Math.max(12, activePinch.startDist);
            const nextScale = Math.max(
              HUD_MIN_SCALE,
              Math.min(HUD_MAX_SCALE, activePinch.startScale * ratio)
            );
            const next = this.clampWidgetRect(
              activePinch.el,
              activePinch.startLeft,
              activePinch.startTop,
              nextScale
            );
            activePinch.latestCfg = next;
            this.applyWidgetLayout(activePinch.el, next);
            this._syncMobileHudInspector();
          }
          return;
        }

        if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
        const dx = e.clientX - activeDrag.startClientX;
        const dy = e.clientY - activeDrag.startClientY;

        let next;
        if (activeDrag.isResize) {
          const denom = Math.max(
            1,
            activeDrag.baseW * activeDrag.baseW + activeDrag.baseH * activeDrag.baseH
          );
          const deltaScale = ((dx * activeDrag.baseW + dy * activeDrag.baseH) / denom) * 1.25;
          const targetScale = Math.max(HUD_MIN_SCALE, Math.min(HUD_MAX_SCALE, activeDrag.startScale + deltaScale));
          const newW = activeDrag.baseW * targetScale;
          const newH = activeDrag.baseH * targetScale;
          const adjLeft = Math.min(activeDrag.startLeft, window.innerWidth - newW - 6);
          const adjTop = Math.min(activeDrag.startTop, window.innerHeight - newH - 6);
          next = this.clampWidgetRect(
            activeDrag.el,
            adjLeft,
            adjTop,
            targetScale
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
        if (e.pointerId !== undefined) {
          widgetPointers.delete(e.pointerId);
        }
        if (activePinch && widgetPointers.size < 2) {
          const pDone = activePinch;
          activePinch = null;
          pDone.el.classList.remove('hud-resizing');
          if (pDone.id && pDone.latestCfg) {
            this.hudLayout[pDone.id] = pDone.latestCfg;
            this.saveHudLayout();
          }
        }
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
          if (finished.id === 'drift_gauge' && finished.latestCfg.editSide) {
            this.lastDriftGaugeSide = finished.latestCfg.editSide;
            this.drawDriftGauge(null);
          }
          this.hudLayout[finished.id] = finished.latestCfg;
          this.saveHudLayout();
        }
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerEnd);
      window.addEventListener('pointercancel', onPointerEnd);
      window.addEventListener('resize', () => this.applyAllHudLayouts());

      this._bindSingleHudWidget = (el) => {
        if (!el || el._hudWidgetBound) return;
        const id = el.dataset.hudWidget || el.dataset.hudId;
        if (!id) return;
        if (!el.dataset.hudWidget) el.dataset.hudWidget = id;
        el._hudWidgetBound = true;

        // Suppress normal button clicks while dragging/selecting widgets in HUD Edit Mode
        el.addEventListener(
          'click',
          (e) => {
            if (this.hudEditMode) {
              e.preventDefault();
              e.stopImmediatePropagation();
            }
          },
          true
        );

        el.addEventListener('pointerdown', (e) => {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          if (IS_MOBILE_HUD && !this.hudEditMode) return;
          if ((id === 'lap_banner' || id === 'hud_toast' || id === 'drift_gauge') && !this.hudEditMode) return;
          e.preventDefault();

          const rect = el.getBoundingClientRect();
          const baseW = el.offsetWidth || rect.width || 180;
          const baseH = el.offsetHeight || rect.height || 120;
          const curScale =
            (id && this.hudLayout[id] && this.hudLayout[id].scale) ||
            this.getDefaultWidgetScale(id);
          const initialCfg = this.clampWidgetRect(el, rect.left, rect.top, curScale);
          this.applyWidgetLayout(el, initialCfg);
          if (id) {
            this.hudLayout[id] = initialCfg;
          }

          if (IS_MOBILE_HUD) {
            this._selectHudWidget(el);
            widgetPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (widgetPointers.size >= 2) {
              activeDrag = null;
              const pts = Array.from(widgetPointers.values());
              const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
              el.classList.remove('hud-dragging');
              el.classList.add('hud-resizing');
              activePinch = {
                id,
                el,
                startDist: Math.max(12, dist),
                startLeft: initialCfg.left,
                startTop: initialCfg.top,
                startScale: initialCfg.scale,
                latestCfg: initialCfg
              };
              return;
            }
          }

          const isResize = false;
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

        el.addEventListener(
          'wheel',
          (e) => {
            if ((id === 'lap_banner' || id === 'hud_toast') && !this.hudEditMode) return;
            e.preventDefault();
            e.stopPropagation();
            const rect = el.getBoundingClientRect();
            const baseW = el.offsetWidth || rect.width || 180;
            const baseH = el.offsetHeight || rect.height || 120;
            const curScale =
              (id && this.hudLayout[id] && this.hudLayout[id].scale) ||
              this.getDefaultWidgetScale(id);
            const step = e.deltaY < 0 ? 0.08 : -0.08;
            const nextScale = Math.max(HUD_MIN_SCALE, Math.min(HUD_MAX_SCALE, curScale + step));
            const newW = baseW * nextScale;
            const newH = baseH * nextScale;
            const adjLeft = Math.min(rect.left, window.innerWidth - newW - 8);
            const adjTop = Math.min(rect.top, window.innerHeight - newH - 8);
            const cfg = this.clampWidgetRect(el, adjLeft, adjTop, nextScale);
            this.applyWidgetLayout(el, cfg);
            el.classList.add('hud-resizing');
            clearTimeout(el._wheelResizeT);
            el._wheelResizeT = setTimeout(() => el.classList.remove('hud-resizing'), 650);
            if (id) {
              this.hudLayout[id] = cfg;
              this.saveHudLayout();
            }
          },
          { passive: false }
        );
      };

      this.refreshHudWidgets = () => {
        const nodes = document.querySelectorAll('[data-hud-widget], [data-hud-id]');
        this.el.hudWidgets = nodes;
        nodes.forEach((el) => this._bindSingleHudWidget(el));
        this.applyAllHudLayouts();
      };

      this.refreshHudWidgets();
      window.addEventListener('DOMContentLoaded', () => this.refreshHudWidgets());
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
      if (this.el.hudTaResultBtn) {
        this.el.hudTaResultBtn.addEventListener('click', () => {
          if (this.cb.onOpenTimeAttackResult) this.cb.onOpenTimeAttackResult();
          this.el.hudTaResultBtn.blur();
        });
      }
      if (this.el.lapBannerResultBtn) {
        this.el.lapBannerResultBtn.addEventListener('click', () => {
          if (this.cb.onOpenTimeAttackResult) this.cb.onOpenTimeAttackResult();
          this.el.lapBannerResultBtn.blur();
        });
      }
      if (this.el.hudEscBtn) {
        this.el.hudEscBtn.addEventListener('click', () => {
          if (this.cb.onHudExit) this.cb.onHudExit();
          else if (this.cb.onReturnGarage) this.cb.onReturnGarage();
          this.el.hudEscBtn.blur();
        });
      }
      if (this.el.hudBtnPit) {
        this.el.hudBtnPit.addEventListener('click', () => {
          if (this.cb.onOpenPit) this.cb.onOpenPit();
          this.el.hudBtnPit.blur();
        });
      }
      if (this.el.hudBtnCam) {
        this.el.hudBtnCam.addEventListener('click', () => {
          if (this.cb.onCycleCamera) this.cb.onCycleCamera();
          this.el.hudBtnCam.blur();
        });
      }
      this.toggleDetailWidgets = (force, silent) => {
        this.detailWidgetsVisible = typeof force === 'boolean' ? force : !this.detailWidgetsVisible;
        if (this.el.minimapWidget) this.el.minimapWidget.classList.toggle('hud-extra-hidden', !this.detailWidgetsVisible);
        if (this.el.telemetryWidget) this.el.telemetryWidget.classList.toggle('hud-extra-hidden', !this.detailWidgetsVisible);
        if (this.el.hudBtnDetail) this.el.hudBtnDetail.classList.toggle('active', this.detailWidgetsVisible);
        if (this.detailWidgetsVisible) this.applyAllHudLayouts();
        if (!silent && this.cb.onDetailWidgetsChanged) {
          this.cb.onDetailWidgetsChanged(this.detailWidgetsVisible);
        }
      };
      if (this.el.hudBtnDetail) {
        this.el.hudBtnDetail.addEventListener('click', () => {
          this.toggleDetailWidgets();
          this.el.hudBtnDetail.blur();
        });
      }
      this.toggleRaceUiHidden = (force) => {
        this.uiHidden = typeof force === 'boolean' ? force : !this.uiHidden;
        if (this.el.raceHud) this.el.raceHud.classList.toggle('rm-ui-hidden', this.uiHidden);
        if (this.el.hudRestoreBtn) this.el.hudRestoreBtn.classList.toggle('hidden', !this.uiHidden);
      };
      if (this.el.hudBtnHide) {
        this.el.hudBtnHide.addEventListener('click', () => {
          this.toggleRaceUiHidden(true);
          this.el.hudBtnHide.blur();
        });
      }
      if (this.el.hudRestoreBtn) {
        this.el.hudRestoreBtn.addEventListener('click', () => {
          this.toggleRaceUiHidden(false);
          this.el.hudRestoreBtn.blur();
        });
      }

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

      if (this.el.raceDiffBtns) {
        this.el.raceDiffBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSelectRaceDifficulty) {
              this.cb.onSelectRaceDifficulty(btn.dataset.raceDiff);
            }
          });
        });
      }

      if (this.el.raceGridBtns) {
        this.el.raceGridBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSelectRaceGridSize) {
              this.cb.onSelectRaceGridSize(Number(btn.dataset.raceGrid));
            }
          });
        });
      }

      if (this.el.lapStepBtns) {
        this.el.lapStepBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onStepLaps) {
              this.cb.onStepLaps(Number(btn.dataset.lapDelta) || 0);
            }
          });
        });
      }
      if (this.el.lapPresetBtns) {
        this.el.lapPresetBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSelectLaps) {
              this.cb.onSelectLaps(Number(btn.dataset.lapPreset) || 1);
            }
          });
        });
      }
      if (this.el.simCountBtns) {
        this.el.simCountBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSetAiSimCount) {
              this.cb.onSetAiSimCount(btn.dataset.simStyle, Number(btn.dataset.simVal) || 0);
            }
          });
        });
      }
      if (this.el.aiSimCollisionChk) {
        this.el.aiSimCollisionChk.addEventListener('change', () => {
          if (this.cb.onToggleAiSimCollision) {
            this.cb.onToggleAiSimCollision(this.el.aiSimCollisionChk.checked);
          }
          this.el.aiSimCollisionChk.blur();
        });
      }
      if (this.el.aiSimAddBtn) {
        this.el.aiSimAddBtn.addEventListener('click', () => {
          if (this.cb.onSimRosterAdd) this.cb.onSimRosterAdd();
          this.el.aiSimAddBtn.blur();
        });
      }
      if (this.el.aiSimPresetBtns) {
        this.el.aiSimPresetBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSimRosterPreset) this.cb.onSimRosterPreset(btn.dataset.simPreset);
            btn.blur();
          });
        });
      }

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
      if (this.el.enterGarageBtn) {
        this.el.enterGarageBtn.addEventListener('click', () => {
          if (this.cb.onEnterGarage) this.cb.onEnterGarage();
        });
      }
      if (this.el.titleQuickRaceBtn) {
        this.el.titleQuickRaceBtn.addEventListener('click', () => {
          if (this.cb.onQuickStartFromTitle) this.cb.onQuickStartFromTitle();
        });
      }
      this.setTrackCategory = (cat) => {
        this.trackCat = cat === 'practice' ? 'practice' : 'circuit';
        if (this.el.titleTrackCatBtns) {
          this.el.titleTrackCatBtns.forEach((b) => {
            b.classList.toggle('active', b.dataset.trackCat === this.trackCat);
          });
        }
        if (this.el.garageTrackCatBtns) {
          this.el.garageTrackCatBtns.forEach((b) => {
            b.classList.toggle('active', b.dataset.trackCat === this.trackCat);
          });
        }
        if (this._lastTitleState) this.renderTitleTrackList(this._lastTitleState);
        if (this._lastUiState) this.renderGarageOptions(this._lastUiState);
      };
      if (this.el.titleTrackCatBtns) {
        this.el.titleTrackCatBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            this.setTrackCategory(btn.dataset.trackCat);
            btn.blur();
          });
        });
      }
      if (this.el.garageTrackCatBtns) {
        this.el.garageTrackCatBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            this.setTrackCategory(btn.dataset.trackCat);
            btn.blur();
          });
        });
      }
      this.openTitleMapPanel = () => {
        if (!this.el.titleMapPanel) return;
        this.el.titleMapPanel.classList.remove('hidden');
        if (this.el.titleMain) this.el.titleMain.classList.add('map-open');
        if (this.el.titleShell) this.el.titleShell.classList.add('map-open');
        if (this._lastTitleState) {
          this.trackCat = (ApexGP.Tracks && ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(this._lastTitleState.trackId))
            ? 'practice'
            : 'circuit';
          this.setTrackCategory(this.trackCat);
        }
      };
      this.closeTitleMapPanel = () => {
        if (this.el.titleMapPanel) this.el.titleMapPanel.classList.add('hidden');
        if (this.el.titleMain) this.el.titleMain.classList.remove('map-open');
        if (this.el.titleShell) this.el.titleShell.classList.remove('map-open');
      };
      this.isTitleMapPanelOpen = () => !!(this.el.titleMapPanel && !this.el.titleMapPanel.classList.contains('hidden'));

      if (this.el.titleModeCards) {
        this.el.titleModeCards.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSelectMode) this.cb.onSelectMode(btn.dataset.titleMode);
            this.openTitleMapPanel();
          });
        });
      }
      if (this.el.titleMapClose) {
        this.el.titleMapClose.addEventListener('click', () => {
          this.closeTitleMapPanel();
          this.el.titleMapClose.blur();
        });
      }
      if (this.el.titleMapGoBtn) {
        this.el.titleMapGoBtn.addEventListener('click', () => {
          if (this.cb.onQuickStartFromTitle) this.cb.onQuickStartFromTitle();
        });
      }
      if (this.el.titleMapDiffBtns) {
        this.el.titleMapDiffBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSelectRaceDifficulty) this.cb.onSelectRaceDifficulty(btn.dataset.titleDiff);
            btn.blur();
          });
        });
      }

      // Title Lobby Quick Car Picker Modal & Prev/Next/Track Controls
      this.titleCarFilter = 'all';
      this._lastTitleState = null;

      this.openTitleCarModal = () => {
        if (!this.el.titleCarModal) return;
        this.renderTitleCarGrid();
        this.el.titleCarModal.classList.remove('hidden');
      };
      this.closeTitleCarModal = () => {
        if (this.el.titleCarModal) this.el.titleCarModal.classList.add('hidden');
      };
      this.isTitleCarModalOpen = () => !!(this.el.titleCarModal && !this.el.titleCarModal.classList.contains('hidden'));

      if (this.el.titleShowcaseCard) {
        this.el.titleShowcaseCard.addEventListener('click', () => {
          this.openTitleCarModal();
        });
        this.el.titleShowcaseCard.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this.openTitleCarModal();
          }
        });
      }
      if (this.el.titleCarPrev) {
        this.el.titleCarPrev.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.cb.onStepTitleCar) this.cb.onStepTitleCar(-1);
          this.el.titleCarPrev.blur();
        });
      }
      if (this.el.titleCarNext) {
        this.el.titleCarNext.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.cb.onStepTitleCar) this.cb.onStepTitleCar(1);
          this.el.titleCarNext.blur();
        });
      }
      if (this.el.titleActiveTrack) {
        this.el.titleActiveTrack.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.isTitleMapPanelOpen && this.isTitleMapPanelOpen()) {
            this.closeTitleMapPanel();
          } else if (this.openTitleMapPanel) {
            this.openTitleMapPanel();
          }
          this.el.titleActiveTrack.blur();
        });
      }
      if (this.el.titleCarModal) {
        this.el.titleCarModal.addEventListener('click', (e) => {
          if (e.target === this.el.titleCarModal) this.closeTitleCarModal();
        });
      }
      if (this.el.titleCarModalCard) {
        this.el.titleCarModalCard.addEventListener('click', (e) => e.stopPropagation());
      }
      if (this.el.titleCarModalClose) {
        this.el.titleCarModalClose.addEventListener('click', () => {
          this.closeTitleCarModal();
          this.el.titleCarModalClose.blur();
        });
      }
      if (this.el.titleCarFilters) {
        this.el.titleCarFilters.forEach((btn) => {
          btn.addEventListener('click', () => {
            this.titleCarFilter = btn.dataset.tcmGroup || 'all';
            this.renderTitleCarGrid();
          });
        });
      }
      if (this.el.returnTitleBtn) {
        this.el.returnTitleBtn.addEventListener('click', () => {
          if (this.cb.onReturnTitle) this.cb.onReturnTitle();
        });
      }
      if (this.el.pitCloseBtn) this.el.pitCloseBtn.addEventListener('click', () => this.cb.onClosePit());
      if (this.el.pitResetBtn) this.el.pitResetBtn.addEventListener('click', () => this.cb.onSelectPreset('stock'));
      if (this.el.finishContinueBtn) {
        this.el.finishContinueBtn.addEventListener('click', () => {
          if (this.cb.onContinueTimeAttack) this.cb.onContinueTimeAttack();
          this.el.finishContinueBtn.blur();
        });
      }
      if (this.el.finishTaAutoCheck) {
        this.el.finishTaAutoCheck.addEventListener('change', () => {
          if (this.cb.onToggleTaAutoResult) this.cb.onToggleTaAutoResult(this.el.finishTaAutoCheck.checked);
          this.el.finishTaAutoCheck.blur();
        });
      }
      this.el.finishRetryBtn.addEventListener('click', () => this.cb.onRetryRace());
      this.el.finishGarageBtn.addEventListener('click', () => this.cb.onReturnGarage());

      // ================= RECORDS HALL MODAL CONTROLS (v20.0) =================
      const ADMIN_PIN_SESSION_KEY = 'apex_admin_records_pin_v1';
      this._getAdminPin = () => {
        try { return (sessionStorage.getItem(ADMIN_PIN_SESSION_KEY) || '').trim(); } catch (e) { warnHudOnce('readAdminPin', e); return ''; }
      };
      this.recState = {
        tab: 'leaderboard',
        lbScope: 'global',
        trackId: 'apex_gp',
        group: 'all',
        profileCarId: 'gtr',
        vsCarA: 'gtr',
        vsCarB: 'm4',
        vsTrackId: 'apex_gp',
        expandedCarId: null,
        expandedGlobalKey: null,
        adminMode: !!this._getAdminPin(),
        _lbReqSeq: 0
      };

      this.openRecordsModal = (opts) => {
        if (!this.el.recordsModal) return;
        const o = opts || {};
        const curState = this._lastUiState || this._lastTitleState || {};
        if (o.tab) this.recState.tab = o.tab;
        if (o.lbScope === 'global' || o.lbScope === 'local') this.recState.lbScope = o.lbScope;
        if (o.trackId) {
          this.recState.trackId = o.trackId;
          this.recState.vsTrackId = o.trackId;
        } else if (curState.trackId) {
          this.recState.trackId = curState.trackId;
          this.recState.vsTrackId = curState.trackId;
        }
        if (ApexGP.Tracks && ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(this.recState.trackId)) {
          this.recState.trackId = 'apex_gp';
        }
        if (ApexGP.Tracks && ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(this.recState.vsTrackId)) {
          this.recState.vsTrackId = 'apex_gp';
        }
        this.recState.adminMode = !!this._getAdminPin();
        if (o.group) {
          this.recState.group = o.group;
        } else if (o.autoCarGroup && curState.carId && ApexGP.Cars) {
          const cObj = ApexGP.Cars.get(curState.carId);
          this.recState.group = (cObj && cObj.group) || 'all';
        }
        if (o.carId) {
          this.recState.profileCarId = o.carId;
          this.recState.vsCarA = o.carId;
        } else if (curState.carId) {
          this.recState.profileCarId = curState.carId;
          this.recState.vsCarA = curState.carId;
        }
        if (this.recState.vsCarB === this.recState.vsCarA && ApexGP.Cars && ApexGP.Cars.list.length > 1) {
          const alt = ApexGP.Cars.list.find((c) => c.id !== this.recState.vsCarA);
          if (alt) this.recState.vsCarB = alt.id;
        }
        this.recState.expandedCarId = null;
        this.recState.expandedGlobalKey = null;
        const inRacePause = !!o.fromDriving;
        this.recState.fromDriving = inRacePause;
        this.recState.canShowTaResult = !!o.canShowTaResult;
        if (!inRacePause && this.recState.tab === 'tuning') {
          this.recState.tab = 'leaderboard';
        }
        if (inRacePause && this.recState.tab === 'compare') {
          this.recState.tab = 'profile';
        }
        const inMp = !!(ApexGP.Multiplayer && ApexGP.Multiplayer.isInRoom());
        const isMpHost = !!(inMp && ApexGP.Multiplayer.isHost());
        if (this.el.recTabTuning) this.el.recTabTuning.classList.toggle('hidden', !inRacePause);
        if (this.el.recTabCompare) this.el.recTabCompare.classList.toggle('hidden', inRacePause);
        if (this.el.recFootDriveRow) this.el.recFootDriveRow.classList.toggle('hidden', !inRacePause);
        if (this.el.recResumeBtn) {
          this.el.recResumeBtn.classList.toggle('hidden', !inRacePause);
          this.el.recResumeBtn.textContent = inMp
            ? (window.APEX_MOBILE ? '▶ 주행 계속' : '▶ 주행 계속 (Esc)')
            : (window.APEX_MOBILE ? '▶ 주행 재개 (3·2·1)' : '▶ 주행 재개 (3·2·1 · Esc)');
        }
        if (this.el.recTaResultBtn) this.el.recTaResultBtn.classList.toggle('hidden', !(inRacePause && this.recState.canShowTaResult));
        if (this.el.recMpLobbyBtn) this.el.recMpLobbyBtn.classList.toggle('hidden', !(inRacePause && isMpHost));
        if (this.el.recGarageBtn) {
          this.el.recGarageBtn.classList.toggle('hidden', !inRacePause);
          this.el.recGarageBtn.textContent = inMp
            ? (isMpHost ? '🚪 방 닫고 나가기' : '🚪 방 나가기')
            : '🏠 차고로 이동';
        }
        if (this.el.recFootHint) {
          if (window.APEX_MOBILE) {
            this.el.recFootHint.textContent = inRacePause
              ? (inMp ? '뒤로가기 또는 ✕ 버튼으로 주행 계속' : '뒤로가기 또는 ✕ 버튼으로 주행 재개 (3·2·1)')
              : '기록은 기기 및 글로벌 랭킹 서버에 자동 저장됩니다';
          } else {
            this.el.recFootHint.textContent = inRacePause
              ? (inMp ? 'Esc: 주행 계속 · 전원 로비 소환/방 나가기는 버튼 클릭' : 'Esc: 주행 재개 (3·2·1) · 차고 이동은 버튼 클릭')
              : '기록은 브라우저 및 글로벌 랭킹 서버에 저장됩니다 · Esc 닫기';
          }
        }
        this._populateRecordSelects();
        this.renderRecordsModal();
        this.el.recordsModal.classList.remove('hidden');
      };
      this.closeRecordsModal = (skipResumeCallback) => {
        const wasOpen = this.isRecordsModalOpen && this.isRecordsModalOpen();
        if (this.el.recordsModal) this.el.recordsModal.classList.add('hidden');
        if (wasOpen && !skipResumeCallback && this.cb.onCloseRecordsModal) {
          this.cb.onCloseRecordsModal();
        }
      };
      this.isRecordsModalOpen = () => !!(this.el.recordsModal && !this.el.recordsModal.classList.contains('hidden'));

      if (this.el.openRecordsBtns) {
        this.el.openRecordsBtns.forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.openRecordsModal({ tab: 'leaderboard' });
            btn.blur();
          });
        });
      }
      if (this.el.finishOpenRecordsBtn) {
        this.el.finishOpenRecordsBtn.addEventListener('click', () => {
          const cur = this._lastFinishSummary || this._lastUiState || {};
          this.openRecordsModal({
            tab: 'leaderboard',
            trackId: cur.trackId,
            carId: cur.carId,
            autoCarGroup: true
          });
          this.el.finishOpenRecordsBtn.blur();
        });
      }
      if (this.el.recordsModal) {
        this.el.recordsModal.addEventListener('click', (e) => {
          if (e.target === this.el.recordsModal) this.closeRecordsModal();
        });
      }
      if (this.el.recordsModalCard) {
        this.el.recordsModalCard.addEventListener('click', (e) => e.stopPropagation());
      }
      if (this.el.recordsModalClose) {
        this.el.recordsModalClose.addEventListener('click', () => {
          this.closeRecordsModal();
          this.el.recordsModalClose.blur();
        });
      }
      if (this.el.recResumeBtn) {
        this.el.recResumeBtn.addEventListener('click', () => {
          this.closeRecordsModal(false);
          this.el.recResumeBtn.blur();
        });
      }
      if (this.el.recTaResultBtn) {
        this.el.recTaResultBtn.addEventListener('click', () => {
          this.closeRecordsModal(true);
          if (this.cb.onShowTimeAttackFinish) this.cb.onShowTimeAttackFinish();
          this.el.recTaResultBtn.blur();
        });
      }
      if (this.el.recMpLobbyBtn) {
        this.el.recMpLobbyBtn.addEventListener('click', () => {
          this.closeRecordsModal(true);
          if (this.cb.onMpReturnAllToLobby) this.cb.onMpReturnAllToLobby();
          this.el.recMpLobbyBtn.blur();
        });
      }
      if (this.el.hudMpSummonBtn) {
        this.el.hudMpSummonBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.cb.onMpReturnAllToLobby) this.cb.onMpReturnAllToLobby();
          this.el.hudMpSummonBtn.blur();
        });
      }
      if (this.el.recGarageBtn) {
        this.el.recGarageBtn.addEventListener('click', () => {
          this.closeRecordsModal(true);
          if (this.cb.onReturnGarage) this.cb.onReturnGarage();
          this.el.recGarageBtn.blur();
        });
      }
      if (this.el.recMainTabs) {
        this.el.recMainTabs.forEach((btn) => {
          btn.addEventListener('click', () => {
            const nextTab = btn.dataset.recTab || 'leaderboard';
            if (this.recState.fromDriving && nextTab === 'compare') return;
            this.recState.tab = nextTab;
            this.renderRecordsModal();
          });
        });
      }
      if (this.el.recScopeBtns) {
        this.el.recScopeBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            this.recState.lbScope = btn.dataset.recScope === 'local' ? 'local' : 'global';
            this.recState.expandedCarId = null;
            this.recState.expandedGlobalKey = null;
            this.renderRecordsLeaderboard(false);
          });
        });
      }
      if (this.el.recLbRefreshBtn) {
        this.el.recLbRefreshBtn.addEventListener('click', () => {
          this.recState.lbScope = 'global';
          this.renderRecordsLeaderboard(true);
          this.el.recLbRefreshBtn.blur();
        });
      }
      this.syncDriverNicknameUI = () => {
        if (ApexGP.Leaderboard && ApexGP.Leaderboard.syncNickElements) {
          ApexGP.Leaderboard.syncNickElements(ApexGP.Leaderboard.getNickname(true) || 'DRIVER');
        }
      };
      this.openNicknameModal = (opts) => {
        if (!this.el.nickModal) return;
        const o = opts || {};
        const allowClose = !o.required;
        if (this.el.nickModalClose) this.el.nickModalClose.classList.toggle('hidden', !allowClose);
        if (this.el.nickModalSkip) this.el.nickModalSkip.classList.toggle('hidden', !allowClose);
        if (this.el.nickModalErr) this.el.nickModalErr.classList.add('hidden');
        if (this.el.nickModalInput) {
          const cur = ApexGP.Leaderboard ? ApexGP.Leaderboard.getNickname(true) : '';
          this.el.nickModalInput.value = cur;
        }
        this.el.nickModal.classList.remove('hidden');
        setTimeout(() => {
          if (this.el.nickModalInput && this.el.nickModalInput.focus) this.el.nickModalInput.focus();
        }, 60);
      };
      this.closeNicknameModal = () => {
        if (this.el.nickModal) this.el.nickModal.classList.add('hidden');
      };
      this.isNicknameModalOpen = () => !!(this.el.nickModal && !this.el.nickModal.classList.contains('hidden'));
      document.querySelectorAll('[data-open-nickname]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.openNicknameModal({ required: false });
          if (btn.blur) btn.blur();
        });
      });
      if (this.el.nickModalClose) {
        this.el.nickModalClose.addEventListener('click', () => this.closeNicknameModal());
      }
      if (this.el.nickModalSkip) {
        this.el.nickModalSkip.addEventListener('click', () => this.closeNicknameModal());
      }
      if (this.el.nickModal) {
        this.el.nickModal.addEventListener('click', (e) => {
          const canClose = this.el.nickModalClose && !this.el.nickModalClose.classList.contains('hidden');
          if (e.target === this.el.nickModal && canClose) this.closeNicknameModal();
        });
      }
      if (this.el.nickModalForm) {
        this.el.nickModalForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const raw = this.el.nickModalInput ? this.el.nickModalInput.value : '';
          const clean = ApexGP.Leaderboard ? ApexGP.Leaderboard.sanitizeNickname(raw) : String(raw || '').trim().slice(0, 16);
          if (!clean) {
            if (this.el.nickModalErr) this.el.nickModalErr.classList.remove('hidden');
            return;
          }
          if (this.el.nickModalErr) this.el.nickModalErr.classList.add('hidden');
          if (ApexGP.Leaderboard) {
            ApexGP.Leaderboard.setNickname(clean);
          } else {
            try {
              localStorage.setItem('apex_circuit_mp_nickname_v1', clean);
              localStorage.setItem('apex_circuit_nick_onboarded_v1', '1');
            } catch (err) {
              warnHudOnce('saveNickOnboard', err);
            }
          }
          this.closeNicknameModal();
          this.showToast(`🏁 드라이버 등록: ${clean}`);
          if (this.isRecordsModalOpen && this.isRecordsModalOpen() && this.recState.tab === 'leaderboard') {
            this.renderRecordsLeaderboard(true);
          }
        });
      }
      this.syncDriverNicknameUI();
      if (this.el.recGroupTabs) {
        this.el.recGroupTabs.forEach((btn) => {
          btn.addEventListener('click', () => {
            this.recState.group = btn.dataset.recGroup || 'all';
            this.recState.expandedCarId = null;
            this.renderRecordsLeaderboard();
          });
        });
      }
      if (this.el.recTrackSelect) {
        this.el.recTrackSelect.addEventListener('change', () => {
          this.recState.trackId = this.el.recTrackSelect.value;
          this.recState.expandedCarId = null;
          this.renderRecordsLeaderboard();
        });
      }
      const stepRecTrack = (delta) => {
        const list = (ApexGP.Tracks && ApexGP.Tracks.getCircuitTracks)
          ? ApexGP.Tracks.getCircuitTracks()
          : ((ApexGP.Tracks && ApexGP.Tracks.list) || []);
        if (list.length <= 1) return;
        const idx = list.findIndex((t) => t.id === this.recState.trackId);
        const nxt = list[(idx + delta + list.length) % list.length];
        if (nxt) {
          this.recState.trackId = nxt.id;
          if (this.el.recTrackSelect) this.el.recTrackSelect.value = nxt.id;
          this.recState.expandedCarId = null;
          this.recState.expandedGlobalKey = null;
          this.renderRecordsLeaderboard();
        }
      };
      if (this.el.recTrackPrev) this.el.recTrackPrev.addEventListener('click', () => stepRecTrack(-1));
      if (this.el.recTrackNext) this.el.recTrackNext.addEventListener('click', () => stepRecTrack(1));
      if (this.el.recProfDriveBtn) {
        this.el.recProfDriveBtn.addEventListener('click', () => {
          this.closeRecordsModal(true);
          if (this.cb.onSelectTrackAndCar) {
            this.cb.onSelectTrackAndCar(null, this.recState.profileCarId, false);
          } else if (this.cb.onSelectCar) {
            this.cb.onSelectCar(this.recState.profileCarId);
          }
        });
      }
      [this.el.recVsCarA, this.el.recVsCarB, this.el.recVsTrack].forEach((sel) => {
        if (!sel) return;
        sel.addEventListener('change', () => {
          if (this.el.recVsCarA) this.recState.vsCarA = this.el.recVsCarA.value;
          if (this.el.recVsCarB) this.recState.vsCarB = this.el.recVsCarB.value;
          if (this.el.recVsTrack) this.recState.vsTrackId = this.el.recVsTrack.value;
          this.renderRecordsCompare();
        });
      });

      this.openAdminPinModal = () => {
        if (!this.el.adminPinModal) return;
        if (this.el.adminPinErr) this.el.adminPinErr.classList.add('hidden');
        if (this.el.adminPinInput) this.el.adminPinInput.value = '';
        if (this.el.adminPinSubmit) this.el.adminPinSubmit.disabled = false;
        this.el.adminPinModal.classList.remove('hidden');
        setTimeout(() => {
          if (this.el.adminPinInput && this.el.adminPinInput.focus) this.el.adminPinInput.focus();
        }, 60);
      };
      this.closeAdminPinModal = () => {
        if (this.el.adminPinModal) this.el.adminPinModal.classList.add('hidden');
      };
      this.isAdminPinModalOpen = () => !!(this.el.adminPinModal && !this.el.adminPinModal.classList.contains('hidden'));
      this._clearAdminMode = () => {
        try { sessionStorage.removeItem(ADMIN_PIN_SESSION_KEY); } catch (e) { warnHudOnce('clearAdminPin', e); }
        this.recState.adminMode = false;
      };
      if (this.el.recAdminBtn) {
        this.el.recAdminBtn.addEventListener('click', () => {
          if (this.recState.adminMode && this._getAdminPin()) {
            this._clearAdminMode();
            this.showToast('🛡️ 관리자기록 모드 OFF');
            this.renderRecordsLeaderboard(false);
          } else {
            this.openAdminPinModal();
          }
          this.el.recAdminBtn.blur();
        });
      }
      if (this.el.adminPinClose) this.el.adminPinClose.addEventListener('click', () => this.closeAdminPinModal());
      if (this.el.adminPinCancel) this.el.adminPinCancel.addEventListener('click', () => this.closeAdminPinModal());
      if (this.el.adminPinModal) {
        this.el.adminPinModal.addEventListener('click', (e) => {
          if (e.target === this.el.adminPinModal) this.closeAdminPinModal();
        });
      }
      if (this.el.adminPinForm) {
        this.el.adminPinForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const pin = String((this.el.adminPinInput && this.el.adminPinInput.value) || '').trim();
          if (!pin) {
            if (this.el.adminPinErr) {
              this.el.adminPinErr.textContent = '비밀번호를 입력해 주세요.';
              this.el.adminPinErr.classList.remove('hidden');
            }
            return;
          }
          if (!ApexGP.Leaderboard || !ApexGP.Leaderboard.verifyAdminPasscode) {
            if (this.el.adminPinErr) {
              this.el.adminPinErr.textContent = '서버 연결 모듈을 찾을 수 없습니다.';
              this.el.adminPinErr.classList.remove('hidden');
            }
            return;
          }
          if (this.el.adminPinSubmit) this.el.adminPinSubmit.disabled = true;
          if (this.el.adminPinErr) this.el.adminPinErr.classList.add('hidden');
          ApexGP.Leaderboard.verifyAdminPasscode(pin).then((res) => {
            if (this.el.adminPinSubmit) this.el.adminPinSubmit.disabled = false;
            if (res && res.ok) {
              try { sessionStorage.setItem(ADMIN_PIN_SESSION_KEY, pin); } catch (err) { warnHudOnce('saveAdminPin', err); }
              this.recState.adminMode = true;
              this.recState.lbScope = 'global';
              this.closeAdminPinModal();
              this.showToast('🛡️ 관리자기록 모드 ON');
              this.renderRecordsLeaderboard(true);
            } else {
              if (this.el.adminPinErr) {
                this.el.adminPinErr.textContent =
                  res && res.error === 'invalid_passcode'
                    ? '비밀번호가 올바르지 않습니다.'
                    : `서버 확인 실패 (${(res && res.error) || 'network_error'})`;
                this.el.adminPinErr.classList.remove('hidden');
              }
              if (this.el.adminPinInput) {
                this.el.adminPinInput.focus();
                this.el.adminPinInput.select();
              }
            }
          });
        });
      }
      if (this.el.recAdminClearTrackBtn) {
        this.el.recAdminClearTrackBtn.addEventListener('click', () => {
          const pin = this._getAdminPin ? this._getAdminPin() : '';
          if (!this.recState.adminMode || !pin || !ApexGP.Leaderboard || !ApexGP.Leaderboard.adminClearTrack) return;
          const tr = ApexGP.Tracks && ApexGP.Tracks.get(this.recState.trackId);
          if (!confirm(`[${tr ? tr.name : this.recState.trackId}] 서킷의 글로벌 서버 기록을 모두 초기화할까요?`)) return;
          this.el.recAdminClearTrackBtn.disabled = true;
          ApexGP.Leaderboard.adminClearTrack(pin, this.recState.trackId).then((res) => {
            this.el.recAdminClearTrackBtn.disabled = false;
            if (res && res.ok) {
              this.showToast(`🧹 서버 기록 ${res.deletedCount || 0}건 초기화 완료`);
              this.renderRecordsLeaderboard(true);
            } else if (res && res.error === 'invalid_passcode') {
              this._clearAdminMode();
              this.showToast('⚠️ 관리자 인증이 만료되었습니다');
              this.renderRecordsLeaderboard(false);
            } else {
              this.showToast(`⚠️ 초기화 실패 (${(res && res.error) || 'error'})`);
            }
          });
          this.el.recAdminClearTrackBtn.blur();
        });
      }
      if (this.el.recClearScopeBtn) {
        this.el.recClearScopeBtn.addEventListener('click', () => {
          if (!ApexGP.Records) return;
          if (this.recState.tab === 'profile') {
            const c = ApexGP.Cars && ApexGP.Cars.get(this.recState.profileCarId);
            if (!confirm(`[${c ? c.name : this.recState.profileCarId}] 차량의 내 기기 로컬 기록을 삭제할까요?\n(서버 기록은 유지됩니다)`)) return;
            ApexGP.Records.deleteCarRecords(this.recState.profileCarId);
            this.showToast('선택한 차량의 내 기록을 삭제했습니다');
          } else {
            const tr = ApexGP.Tracks && ApexGP.Tracks.get(this.recState.trackId);
            if (!confirm(`[${tr ? tr.name : this.recState.trackId}] 서킷의 내 기기 로컬 기록을 삭제할까요?\n(서버 기록은 유지됩니다)`)) return;
            ApexGP.Records.deleteTrackRecords(this.recState.trackId);
            this.showToast('선택한 서킷의 내 기록을 삭제했습니다');
          }
          this.renderRecordsModal();
          if (this.cb.onRecordsChanged) this.cb.onRecordsChanged();
        });
      }
      if (this.el.recResetAllBtn) {
        this.el.recResetAllBtn.addEventListener('click', () => {
          if (!ApexGP.Records) return;
          if (!confirm('모든 서킷·차량의 내 기기 로컬 기록과 실측 데이터를 삭제할까요?\n(서버 기록은 유지됩니다)')) return;
          ApexGP.Records.resetAllRecords();
          this.renderRecordsModal();
          if (this.cb.onRecordsChanged) this.cb.onRecordsChanged();
          this.showToast('↩️ 내 기록 전체가 삭제되었습니다');
        });
      }

      // Centered Tabbed Game Options Modal open/close & tab switching
      this.activeOptionsTab = 'audio';
      this.setSettingsTab = (tabName) => {
        let target = tabName === 'graphics' || tabName === 'data' ? tabName : 'audio';
        if (target === 'data') {
          const dataBtn = this.el.optTabBtns
            ? Array.from(this.el.optTabBtns).find((b) => b.dataset.optTab === 'data')
            : null;
          const hiddenOnMobile =
            IS_MOBILE_HUD ||
            (dataBtn && window.getComputedStyle && window.getComputedStyle(dataBtn).display === 'none');
          if (hiddenOnMobile) target = 'graphics';
        }
        this.activeOptionsTab = target;
        if (this.el.volModalCard) {
          this.el.volModalCard.dataset.activeTab = target;
        }
        if (this.el.optTabBtns) {
          this.el.optTabBtns.forEach((b) => {
            const active = b.dataset.optTab === target;
            b.classList.toggle('active', active);
            b.setAttribute('aria-selected', active ? 'true' : 'false');
          });
        }
        if (this.el.optPanes) {
          this.el.optPanes.forEach((p) => {
            p.classList.toggle('active', p.dataset.optPane === target);
          });
        }
        if (target === 'graphics' && this.cb.onRefreshRenderStats) {
          this.cb.onRefreshRenderStats();
        }
      };
      this.openSettingsModal = (tabName) => {
        this.setSettingsTab(tabName || 'audio');
        if (this.el.volModal) this.el.volModal.classList.remove('hidden');
      };
      this.openVolumeModal = (tabName) => {
        this.openSettingsModal(tabName || 'audio');
      };
      this.closeVolumeModal = () => {
        if (this.el.volModal) this.el.volModal.classList.add('hidden');
      };
      this.isVolumeModalOpen = () => !!(this.el.volModal && !this.el.volModal.classList.contains('hidden'));
      this.setSettingsTab('audio');

      if (this.el.optTabBtns) {
        this.el.optTabBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            this.setSettingsTab(btn.dataset.optTab || 'audio');
            btn.blur();
          });
        });
      }

      this.el.volToggles.forEach((btn) => {
        btn._optBound = true;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.isVolumeModalOpen() && this.activeOptionsTab === 'audio') {
            this.closeVolumeModal();
          } else {
            this.openSettingsModal('audio');
          }
          btn.blur();
        });
      });
      if (this.el.openOptionsBtns) {
        this.el.openOptionsBtns.forEach((btn) => {
          btn._optBound = true;
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const tab = btn.dataset.openOptions || 'graphics';
            if (this.isVolumeModalOpen() && this.activeOptionsTab === tab) {
              this.closeVolumeModal();
            } else {
              this.openSettingsModal(tab);
            }
            btn.blur();
          });
        });
      }
      document.addEventListener('click', (e) => {
        const trigger = e.target && e.target.closest ? e.target.closest('[data-open-options]') : null;
        if (!trigger || trigger._optBound) return;
        e.stopPropagation();
        const tab = trigger.dataset.openOptions || 'graphics';
        if (this.isVolumeModalOpen() && this.activeOptionsTab === tab) {
          this.closeVolumeModal();
        } else {
          this.openSettingsModal(tab);
        }
        if (trigger.blur) trigger.blur();
      });
      if (this.el.volModal) {
        this.el.volModal.addEventListener('click', (e) => {
          if (e.target === this.el.volModal) this.closeVolumeModal();
        });
      }
      if (this.el.volModalCard) {
        this.el.volModalCard.addEventListener('click', (e) => e.stopPropagation());
      }
      this.el.volCloseBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.closeVolumeModal();
          btn.blur();
        });
      });
      if (this.el.speedFxBtns) {
        this.el.speedFxBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSelectSpeedFx) this.cb.onSelectSpeedFx(btn.dataset.speedFx);
            btn.blur();
          });
        });
      }
      const allWeatherBtns = document.querySelectorAll('[data-weather-preset]');
      if (allWeatherBtns && allWeatherBtns.length > 0) {
        this.el.weatherPresetBtns = allWeatherBtns;
        allWeatherBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (btn.disabled || this._currentMode === 'time_attack') return;
            const preset = normalizeWeatherPreset(btn.dataset.weatherPreset);
            this._weatherPreset = preset;
            this.syncWeatherUI(preset, this._currentMode);
            if (this.cb.onWeatherChange) this.cb.onWeatherChange(preset);
            btn.blur();
          });
        });
      }
      const optHapticEl = this.el.optHapticChk || document.getElementById('opt-haptic-chk');
      if (optHapticEl) {
        this.el.optHapticChk = optHapticEl;
        optHapticEl.addEventListener('change', () => {
          if (this.cb.onHapticChange) this.cb.onHapticChange(!!optHapticEl.checked);
        });
      }
      // Phase 3: Global #1 Ghost toggle buttons
      const ghostToggleBtns = document.querySelectorAll('[data-ghost-toggle]');
      if (ghostToggleBtns && ghostToggleBtns.length > 0) {
        this.el.ghostToggleBtns = ghostToggleBtns;
        ghostToggleBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onGhostSourceToggle) this.cb.onGhostSourceToggle();
            btn.blur();
          });
        });
      }
      // Phase 3: Multiplayer quick-chat controls
      const mpChatToggleEl = this.el.hudMpChatToggle || document.getElementById('hud-mp-chat-toggle');
      if (mpChatToggleEl) {
        this.el.hudMpChatToggle = mpChatToggleEl;
        mpChatToggleEl.addEventListener('click', (e) => {
          e.stopPropagation();
          const barEl = this.el.hudMpChatBar || document.getElementById('hud-mp-chat-bar');
          if (barEl) {
            this.el.hudMpChatBar = barEl;
            barEl.classList.toggle('hidden');
          }
          mpChatToggleEl.blur();
        });
      }
      const mpQchatBtns = document.querySelectorAll('.mp-qchat-btn[data-qchat-idx]');
      if (mpQchatBtns && mpQchatBtns.length > 0) {
        this.el.mpQchatBtns = mpQchatBtns;
        const fallbackPresets = ['출발! 🏁', '나이스! 🔥', '조심! ⚠️', 'GG! 👏', '리매치? 🔄', 'ㅋㅋ 😂'];
        mpQchatBtns.forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const idx = Number(btn.dataset.qchatIdx);
            const presets = (ApexGP.Multiplayer && Array.isArray(ApexGP.Multiplayer.QUICK_CHAT_PRESETS))
              ? ApexGP.Multiplayer.QUICK_CHAT_PRESETS
              : fallbackPresets;
            const text = (Number.isInteger(idx) && idx >= 0 && idx < presets.length) ? presets[idx] : '';
            if (text && this.cb.onMpQuickChat) {
              this.cb.onMpQuickChat(text);
            }
            const barEl = this.el.hudMpChatBar || document.getElementById('hud-mp-chat-bar');
            if (barEl) {
              this.el.hudMpChatBar = barEl;
              barEl.classList.add('hidden');
            }
            btn.blur();
          });
        });
      }
      // Phase 3: Multiplayer post-finish spectator controls
      const finishSpecBtn = this.el.finishMpSpectateBtn || document.getElementById('finish-mp-spectate-btn');
      if (finishSpecBtn) {
        this.el.finishMpSpectateBtn = finishSpecBtn;
        finishSpecBtn.addEventListener('click', () => {
          if (this.cb.onMpSpectateCycle) this.cb.onMpSpectateCycle(0);
          finishSpecBtn.blur();
        });
      }
      const mpSpecPrev = this.el.mpSpecPrev || document.getElementById('mp-spec-prev');
      if (mpSpecPrev) {
        this.el.mpSpecPrev = mpSpecPrev;
        mpSpecPrev.addEventListener('click', () => {
          if (this.cb.onMpSpectateCycle) this.cb.onMpSpectateCycle(-1);
          mpSpecPrev.blur();
        });
      }
      const mpSpecNext = this.el.mpSpecNext || document.getElementById('mp-spec-next');
      if (mpSpecNext) {
        this.el.mpSpecNext = mpSpecNext;
        mpSpecNext.addEventListener('click', () => {
          if (this.cb.onMpSpectateCycle) this.cb.onMpSpectateCycle(1);
          mpSpecNext.blur();
        });
      }
      const mpSpecResultsBtn = this.el.mpSpecResultsBtn || document.getElementById('mp-spec-results-btn');
      if (mpSpecResultsBtn) {
        this.el.mpSpecResultsBtn = mpSpecResultsBtn;
        mpSpecResultsBtn.addEventListener('click', () => {
          if (this.cb.onMpSpectateToggleResults) this.cb.onMpSpectateToggleResults(true);
          mpSpecResultsBtn.blur();
        });
      }
      if (this.el.lowSpecBtns) {
        this.el.lowSpecBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSelectLowSpec) this.cb.onSelectLowSpec(btn.dataset.lowSpec === 'on');
            btn.blur();
          });
        });
      }
      if (this.el.lowSpecToggleBtns) {
        this.el.lowSpecToggleBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSelectLowSpec) this.cb.onSelectLowSpec(!this.lowSpecMode);
            btn.blur();
          });
        });
      }
      if (this.el.racingLineBtns) {
        this.el.racingLineBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSelectRacingLine) this.cb.onSelectRacingLine(btn.dataset.racingLine === 'on');
            btn.blur();
          });
        });
      }
      if (this.el.racingLineToggleBtns) {
        this.el.racingLineToggleBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onToggleRacingLine) this.cb.onToggleRacingLine();
            btn.blur();
          });
        });
      }
      if (this.el.resQualityBtns) {
        this.el.resQualityBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSelectResQuality) this.cb.onSelectResQuality(btn.dataset.resQuality);
            btn.blur();
          });
        });
      }

      this.el.muteBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.cb.onToggleMute) this.cb.onToggleMute();
          btn.blur();
        });
      });

      this.el.volChMutes.forEach((btn) => {
        btn.addEventListener('click', () => {
          const ch = btn.dataset.chMute || 'master';
          if (this.cb.onToggleChannelMute) this.cb.onToggleChannelMute(ch);
          btn.blur();
        });
      });

      this.el.volChSliders.forEach((slider) => {
        slider.addEventListener('input', () => {
          const ch = slider.dataset.chSlider || 'master';
          const val = Number(slider.value) / 100;
          if (this.cb.onChannelVolumeChange) this.cb.onChannelVolumeChange(ch, val);
          else if (ch === 'master' && this.cb.onVolumeChange) this.cb.onVolumeChange(val);
        });
        const blurSelf = () => slider.blur();
        slider.addEventListener('change', blurSelf);
        slider.addEventListener('pointerup', blurSelf);
      });

      // Bind both Garage and Pit 4-part tuning buttons & presets
      document.querySelectorAll('[data-tune-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.tuneOpt;
          const choice = btn.dataset.tuneChoice;
          this.cb.onTuningChange(key, choice);
        });
      });

      document.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.cb.onSelectPreset(btn.dataset.preset);
        });
      });

      if (this.el.garageTuneDetailBtn) {
        this.el.garageTuneDetailBtn.addEventListener('click', () => {
          this.openGarageTuningModal();
        });
      }
      if (this.el.garageTuningCloseBtn) {
        this.el.garageTuningCloseBtn.addEventListener('click', () => {
          this.closeGarageTuningModal();
        });
      }
      if (this.el.garageTuningDoneBtn) {
        this.el.garageTuningDoneBtn.addEventListener('click', () => {
          this.closeGarageTuningModal();
        });
      }
      if (this.el.garageTuningModal) {
        this.el.garageTuningModal.addEventListener('click', (e) => {
          if (e.target === this.el.garageTuningModal) {
            this.closeGarageTuningModal();
          }
        });
      }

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
      if (this.el.specSimCollisionChk) {
        this.el.specSimCollisionChk.addEventListener('change', () => {
          if (this.cb.onToggleAiSimCollision) {
            this.cb.onToggleAiSimCollision(this.el.specSimCollisionChk.checked);
          }
          this.el.specSimCollisionChk.blur();
        });
      }
      if (this.el.specReportBtn) {
        this.el.specReportBtn.addEventListener('click', () => {
          if (this.cb.onShowSimReport) this.cb.onShowSimReport();
        });
      }
      const specCollapseBtn = document.getElementById('spec-collapse-btn');
      if (specCollapseBtn && this.el.spectatorPanel) {
        specCollapseBtn.addEventListener('click', () => {
          const min = this.el.spectatorPanel.classList.toggle('is-minimized');
          specCollapseBtn.textContent = min ? '▴ 펼치기' : '▾ 접기';
          specCollapseBtn.classList.toggle('active', min);
          specCollapseBtn.blur();
        });
      }

      this.bindMultiplayerEvents();
    }

    _escapeHtml(str) {
      return escapeHtml(str);
    }

    syncWeatherUI(preset, mode) {
      const normPreset = normalizeWeatherPreset(preset || this._weatherPreset || 'track');
      if (mode) this._currentMode = mode;
      this._weatherPreset = normPreset;
      const locked = this._currentMode === 'time_attack';
      const activePreset = locked ? 'track' : normPreset;
      const lockText = locked ? '타임어택: 기본 드라이 고정' : '';

      const rows = this.el.weatherPresetRows || document.querySelectorAll('#weather-preset-row, #garage-weather-preset-row');
      rows.forEach((row) => {
        row.classList.toggle('is-locked', locked);
      });
      const btns = this.el.weatherPresetBtns || document.querySelectorAll('[data-weather-preset]');
      btns.forEach((btn) => {
        const val = btn.dataset.weatherPreset;
        btn.disabled = locked;
        btn.classList.toggle('active', val === activePreset);
      });
      const hints = this.el.weatherLockHints || document.querySelectorAll('#weather-lock-hint, #garage-weather-lock-hint');
      hints.forEach((hint) => {
        hint.textContent = lockText;
        hint.classList.toggle('is-locked', locked);
      });
    }

    syncHapticUI(enabled) {
      const el = this.el.optHapticChk || document.getElementById('opt-haptic-chk');
      if (el) {
        this.el.optHapticChk = el;
        el.checked = !!enabled;
      }
    }

    syncGhostUI(source, activeMeta, mode, carGroup) {
      const src = source === 'global' ? 'global' : 'personal';
      if (mode !== undefined && mode !== null) {
        this._currentMode = mode;
      }
      this._ghostSource = src;
      this._ghostActiveMeta = activeMeta || null;
      const isTA = this._currentMode === 'time_attack';
      const isGlobal = src === 'global';
      const rawGrp = carGroup || (activeMeta && activeMeta.group) || '';
      const grp = rawGrp === 'standard' || rawGrp === 'performance' || rawGrp === 'extreme' ? rawGrp : '';
      const grpKo = grp === 'standard' ? '스탠다드' : grp === 'performance' ? '퍼포먼스' : grp === 'extreme' ? '익스트림' : '';
      const grpShort = grp === 'standard' ? 'STD' : grp === 'performance' ? 'PERF' : grp === 'extreme' ? 'EXT' : '';
      const btnText = isGlobal
        ? (grpKo ? `👑 ${grpKo} 1위 고스트` : '👑 글로벌 1위 고스트')
        : '👻 내 베스트 고스트';

      const btns = this.el.ghostToggleBtns || document.querySelectorAll('[data-ghost-toggle]');
      if (btns && btns.length > 0) {
        this.el.ghostToggleBtns = btns;
        btns.forEach((btn) => {
          btn.classList.toggle('hidden', !isTA);
          btn.classList.toggle('is-global', isGlobal);
          btn.textContent = btnText;
        });
      }

      const badge = this.el.hudGhostBadge || document.getElementById('hud-ghost-badge');
      if (badge) {
        this.el.hudGhostBadge = badge;
        this._ghostBadgeVisible = isTA;
        badge.classList.toggle('hidden', !isTA);
        badge.classList.toggle('is-global', isGlobal);
        if (isGlobal) {
          const hasGlobalMeta = !!(
            activeMeta &&
            (activeMeta.source === 'global_top' ||
              activeMeta.isGlobal ||
              (activeMeta.nickname && activeMeta.lapTime !== undefined && activeMeta.lapTime !== null))
          );
          if (hasGlobalMeta) {
            const nick = String(activeMeta.nickname || 'TOP').trim().slice(0, 16) || 'TOP';
            const tVal = Number(activeMeta.lapTime);
            const tStr = Number.isFinite(tVal) && tVal > 0 ? formatTime(tVal) : '--:--.---';
            const tag = grpShort ? `[${grpShort}]` : '#1';
            badge.textContent = `👑 ${tag} ${nick} (${tStr})`;
          } else {
            badge.textContent = grpKo ? `👻 ${grpKo} 1위 대기중` : '👻 서버 고스트 대기중';
          }
        } else {
          badge.textContent = '👻 내 기록';
        }
      }
    }

    pushMpChatMessage(payload) {
      const feed = this.el.hudMpChatFeed || document.getElementById('hud-mp-chat-feed');
      if (!feed) return;
      this.el.hudMpChatFeed = feed;

      let senderName = '';
      let text = '';
      let type = 'chat';
      if (typeof payload === 'string') {
        text = payload;
      } else if (payload && typeof payload === 'object') {
        senderName = payload.senderName != null
          ? String(payload.senderName)
          : (payload.sender != null ? String(payload.sender) : (payload.name != null ? String(payload.name) : ''));
        text = payload.text != null
          ? String(payload.text)
          : (payload.message != null ? String(payload.message) : '');
        type = payload.type === 'system' ? 'system' : 'chat';
      } else {
        return;
      }

      if (!text.trim()) return;

      const row = document.createElement('div');
      row.className = type === 'system' ? 'mp-chat-item is-system' : 'mp-chat-item';
      if (senderName) {
        const senderEl = document.createElement('span');
        senderEl.className = 'mp-chat-sender';
        senderEl.textContent = senderName + ': ';
        row.appendChild(senderEl);
      }
      const textEl = document.createElement('span');
      textEl.className = 'mp-chat-text';
      textEl.textContent = text;
      row.appendChild(textEl);

      while (feed.children.length >= 4) {
        feed.removeChild(feed.firstElementChild);
      }
      feed.appendChild(row);

      window.setTimeout(() => {
        if (row.parentNode === feed) {
          feed.removeChild(row);
        }
      }, 5000);
    }

    updateMpPingBadge(netQual, isMp) {
      const badge = this.el.hudMpPingBadge || document.getElementById('hud-mp-ping-badge');
      if (!badge) return;
      this.el.hudMpPingBadge = badge;

      const show = !!(isMp && netQual && typeof netQual === 'object');
      if (this._mpPingVisible !== show) {
        this._mpPingVisible = show;
        badge.classList.toggle('hidden', !show);
      }
      if (!show) return;

      const qRaw = String(netQual.quality || 'good').toLowerCase();
      const qual = qRaw === 'poor' || qRaw === 'fair' || qRaw === 'good' ? qRaw : 'good';
      const rttNum = Number(netQual.rttMs);
      const rtt = Number.isFinite(rttNum) ? Math.max(0, Math.round(rttNum)) : -1;

      if (this._mpPingQuality !== qual) {
        this._mpPingQuality = qual;
        badge.classList.remove('good', 'fair', 'poor');
        badge.classList.add(qual);
      }
      if (this._mpPingRtt !== rtt) {
        this._mpPingRtt = rtt;
        const valEl =
          this.el.hudMpPingVal ||
          document.getElementById('hud-mp-ping-val') ||
          badge.querySelector('.ping-text');
        if (valEl) {
          this.el.hudMpPingVal = valEl;
          valEl.textContent = rtt >= 0 ? `${rtt}ms` : '--ms';
        }
      }
    }

    updateMpSpectateBar(visible, targetLabel) {
      const bar = this.el.mpSpectateBar || document.getElementById('mp-spectate-bar');
      if (!bar) return;
      this.el.mpSpectateBar = bar;

      const show = !!visible;
      if (this._mpSpectateVisible !== show) {
        this._mpSpectateVisible = show;
        bar.classList.toggle('hidden', !show);
      }
      if (show && targetLabel !== undefined && targetLabel !== null) {
        const lblText = String(targetLabel);
        if (this._mpSpectateLabel !== lblText) {
          this._mpSpectateLabel = lblText;
          const lblEl = this.el.mpSpecLabel || document.getElementById('mp-spec-label');
          if (lblEl) {
            this.el.mpSpecLabel = lblEl;
            lblEl.textContent = lblText;
          }
        }
      }
    }

    getMultiplayerNickname() {
      const storageKey = 'apex_circuit_mp_nickname_v1';
      let nick = '';
      if (this.el.mpNicknameInput && this.el.mpNicknameInput.value.trim()) {
        nick = this.el.mpNicknameInput.value.trim().slice(0, 16);
      } else {
        try {
          nick = (localStorage.getItem(storageKey) || '').trim().slice(0, 16);
        } catch (e) {
          warnHudOnce('readMpNickname', e);
        }
      }
      if (!nick) {
        nick = 'RACER-' + String(Math.floor(1000 + Math.random() * 9000));
        try {
          localStorage.setItem(storageKey, nick);
        } catch (e) {
          warnHudOnce('writeMpNickname', e);
        }
      }
      if (this.el.mpNicknameInput && this.el.mpNicknameInput.value !== nick) {
        this.el.mpNicknameInput.value = nick;
      }
      return nick;
    }

    _syncMultiplayerTrackOptions(sel, mode, preferredTrackId) {
      if (!sel || !ApexGP.Tracks) return;
      const effMode = mode === 'multi_freeroam' ? 'multi_freeroam' : 'multi_race';
      const tracks = effMode === 'multi_freeroam'
        ? (ApexGP.Tracks.list || [])
        : (ApexGP.Tracks.getCircuitTracks ? ApexGP.Tracks.getCircuitTracks() : (ApexGP.Tracks.list || []));
      const prevVal = preferredTrackId || sel.value || 'apex_gp';
      if (sel.dataset.mpTrackMode !== effMode || sel.options.length !== tracks.length) {
        sel.innerHTML = '';
        tracks.forEach((t) => {
          const opt = document.createElement('option');
          opt.value = t.id;
          opt.textContent = `${t.name} (${(t.totalLength / 1000).toFixed(2)}km)`;
          sel.appendChild(opt);
        });
        sel.dataset.mpTrackMode = effMode;
      }
      if (tracks.some((t) => t.id === prevVal)) {
        sel.value = prevVal;
      } else if (tracks.some((t) => t.id === 'apex_gp')) {
        sel.value = 'apex_gp';
      }
    }

    _syncMultiplayerCarOptions(sel, carGroup, preferredCarId) {
      if (!sel || !ApexGP.Cars) return;
      const effGroup = (carGroup === 'standard' || carGroup === 'performance' || carGroup === 'extreme') ? carGroup : 'all';
      const allCars = ApexGP.Cars.list || [];
      const filtered = effGroup === 'all' ? allCars : allCars.filter((c) => c.group === effGroup);
      const list = filtered.length > 0 ? filtered : allCars;
      if (sel.dataset.mpCarGroup !== effGroup || sel.options.length !== list.length) {
        sel.innerHTML = '';
        list.forEach((c) => {
          const opt = document.createElement('option');
          opt.value = c.id;
          const grpObj = ApexGP.Cars.groups && ApexGP.Cars.groups[c.group];
          const grpTag = grpObj ? grpObj.shortLabel : String(c.group || '').toUpperCase();
          const hp = c.hp || c.baseHP || '';
          opt.textContent = effGroup === 'all'
            ? `[${grpTag}] ${c.name} (${c.drivetrain} · ${hp}HP)`
            : `${c.name} (${c.drivetrain} · ${hp}HP)`;
          sel.appendChild(opt);
        });
        sel.dataset.mpCarGroup = effGroup;
      }
      if (preferredCarId && list.some((c) => c.id === preferredCarId)) {
        sel.value = preferredCarId;
      } else if (list.length > 0 && !list.some((c) => c.id === sel.value)) {
        sel.value = list[0].id;
      }
    }

    _populateMultiplayerSelects() {
      this._syncMultiplayerTrackOptions(this.el.mpHostTrackSelect, this._mpEntryMode || 'multi_race');
      this._syncMultiplayerTrackOptions(this.el.mpLobbyTrackSelect, 'multi_race');
      this._syncMultiplayerCarOptions(this.el.mpLobbyCarSelect, 'all');
    }

    _renderMpPaintSwatches(activeHex, carId) {
      const wrap = this.el.mpLobbyPaintSwatches;
      if (!wrap) return;
      const car = ApexGP.Cars && ApexGP.Cars.get(carId);
      const baseColors = [
        car && car.defaultColor ? car.defaultColor : '#38bdf8',
        '#ef4444',
        '#f97316',
        '#eab308',
        '#22c55e',
        '#06b6d4',
        '#3b82f6',
        '#a855f7',
        '#ec4899',
        '#f8fafc',
        '#1e293b'
      ];
      const unique = [];
      baseColors.forEach((hex) => {
        const norm = String(hex || '').toLowerCase();
        if (norm && !unique.includes(norm)) unique.push(norm);
      });
      const activeNorm = String(activeHex || '').toLowerCase();
      wrap.innerHTML = unique
        .map(
          (hex) => {
            const safeHex = escapeHtml(safeCssColor(hex, '#38bdf8'));
            return `<button type="button" class="mp-paint-btn${hex === activeNorm ? ' active' : ''}" data-mp-paint="${safeHex}" style="background:${safeHex}" title="${safeHex}"></button>`;
          }
        )
        .join('');
      wrap.querySelectorAll('[data-mp-paint]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const hex = btn.dataset.mpPaint;
          btn.blur();
          this._lastMpActivePaint = hex;
          const targetCarId =
            this._lastMpActiveCarId ||
            (this.el.mpLobbyCarSelect && this.el.mpLobbyCarSelect.value) ||
            carId;
          if (targetCarId) {
            this._renderMpSelectedCarCard(targetCarId, hex);
            this._renderMpPaintSwatches(hex, targetCarId);
          }
          if (this.cb.onMpUpdateLocalVehicle) {
            this.cb.onMpUpdateLocalVehicle({ paintHex: hex });
          }
        });
      });
    }

    _renderMpSelectedCarCard(carId, paintHex) {
      if (!ApexGP.Cars) return;
      const car = ApexGP.Cars.get(carId) || (ApexGP.Cars.list && ApexGP.Cars.list[0]);
      if (!car) return;
      const tuning = ApexGP.Cars.getTuning ? ApexGP.Cars.getTuning(car.id) : null;
      const stats = ApexGP.Cars.computeCarStats(car.id, tuning);
      const safePaint = (typeof paintHex === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(paintHex.trim()))
        ? paintHex.trim()
        : (car.defaultColor || '#38bdf8');
      const grp = (ApexGP.Cars.groups && ApexGP.Cars.groups[car.group]) || { id: 'extreme', shortLabel: 'EXT' };
      const cpt = (ApexGP.Cars.concepts && ApexGP.Cars.concepts[car.concept]) || { id: 'balance', shortLabel: '밸런스' };
      const clampPct = (v) => Math.max(0, Math.min(100, Number(v) || 0));

      if (this.el.mpLobbyCarCard) {
        this.el.mpLobbyCarCard.style.setProperty('--mp-car-accent', safePaint);
      }
      if (this.el.mpLobbyCarThumb) {
        this.el.mpLobbyCarThumb.innerHTML = buildCarThumbSVG(car, safePaint);
      }
      if (this.el.mpLobbyCarBadges) {
        this.el.mpLobbyCarBadges.innerHTML = `
          <span class="group-badge ${this._escapeHtml(grp.id)}">${this._escapeHtml(grp.shortLabel)}</span>
          <span class="concept-badge ${this._escapeHtml(cpt.id)}">${this._escapeHtml(cpt.shortLabel)}</span>
          <span class="card-tag">${this._escapeHtml(formatDriveLabel(car.drivetrain))}</span>
        `;
      }
      if (this.el.mpLobbyCarName) {
        this.el.mpLobbyCarName.textContent = car.name;
      }
      if (this.el.mpLobbyCarSub) {
        this.el.mpLobbyCarSub.textContent = `${car.drivetrain} · ${stats.transmissionLabel} · ${car.inductionLabel || car.induction}`;
      }
      if (this.el.mpLobbyCarSpecs) {
        this.el.mpLobbyCarSpecs.innerHTML = `
          <div class="mp-spec-chip"><span class="mp-spec-k">출력</span> <strong class="mp-spec-v">${stats.hp}HP</strong></div>
          <div class="mp-spec-chip"><span class="mp-spec-k">토크</span> <strong class="mp-spec-v">${stats.torqueNm}Nm</strong></div>
          <div class="mp-spec-chip"><span class="mp-spec-k">중량</span> <strong class="mp-spec-v">${stats.weightKg.toLocaleString()}kg</strong></div>
          <div class="mp-spec-chip"><span class="mp-spec-k">최고속</span> <strong class="mp-spec-v">${stats.topSpeedKmh}km/h</strong></div>
          <div class="mp-spec-chip"><span class="mp-spec-k">0-100</span> <strong class="mp-spec-v">${stats.zeroToHundred}s</strong></div>
        `;
      }
      if (this.el.mpLobbyCarBars) {
        this.el.mpLobbyCarBars.innerHTML = `
          <div class="mp-stat-bar-item">
            <div class="mp-stat-bar-head"><span>가속</span> <strong>${stats.accelScore}</strong></div>
            <div class="mp-stat-bar-track"><div class="mp-stat-bar-fill accel" style="width:${clampPct(stats.accelScore)}%"></div></div>
          </div>
          <div class="mp-stat-bar-item">
            <div class="mp-stat-bar-head"><span>그립</span> <strong>${stats.gripScore}</strong></div>
            <div class="mp-stat-bar-track"><div class="mp-stat-bar-fill grip" style="width:${clampPct(stats.gripScore)}%"></div></div>
          </div>
          <div class="mp-stat-bar-item">
            <div class="mp-stat-bar-head"><span>드리프트</span> <strong>${stats.driftScore}</strong></div>
            <div class="mp-stat-bar-track"><div class="mp-stat-bar-fill drift" style="width:${clampPct(stats.driftScore)}%"></div></div>
          </div>
        `;
      }
    }

    bindMultiplayerEvents() {
      this._mpEntryMode = 'multi_race';
      this._mpEntryLaps = 3;
      this._mpEntryCarGroup = 'all';
      this._mpActiveTab = 'host';
      this._mpBusy = false;
      this._mpCarPickerFilter = 'all';
      this._lastMpState = null;
      this._lastMpActiveCarId = null;
      this._lastMpActivePaint = null;

      this._populateMultiplayerSelects();
      this.getMultiplayerNickname();

      const setTab = (tab) => {
        this._mpActiveTab = tab === 'join' ? 'join' : 'host';
        if (this.el.mpTabBtns) {
          this.el.mpTabBtns.forEach((b) => {
            b.classList.toggle('active', b.dataset.mpTab === this._mpActiveTab);
          });
        }
        if (this.el.mpPaneHost) this.el.mpPaneHost.classList.toggle('active', this._mpActiveTab === 'host');
        if (this.el.mpPaneJoin) this.el.mpPaneJoin.classList.toggle('active', this._mpActiveTab === 'join');
        this.setMultiplayerError('');
      };
      this._setMpTab = setTab;

      if (this.el.titleMpOpenBtn) {
        this.el.titleMpOpenBtn.addEventListener('click', () => {
          this.openMultiplayerModal();
          this.el.titleMpOpenBtn.blur();
        });
      }
      if (this.el.mpModalClose) {
        this.el.mpModalClose.addEventListener('click', () => {
          this.closeMultiplayerModal();
          this.el.mpModalClose.blur();
        });
      }
      if (this.el.mpModal) {
        this.el.mpModal.addEventListener('click', (e) => {
          if (e.target === this.el.mpModal && !(ApexGP.Multiplayer && ApexGP.Multiplayer.isInRoom())) {
            this.closeMultiplayerModal();
          }
        });
      }
      if (this.el.mpModalCard) {
        this.el.mpModalCard.addEventListener('click', (e) => e.stopPropagation());
      }

      if (this.el.mpNicknameInput) {
        this.el.mpNicknameInput.addEventListener('input', () => {
          const v = this.el.mpNicknameInput.value.trim().slice(0, 16);
          if (v) {
            try {
              localStorage.setItem('apex_circuit_mp_nickname_v1', v);
            } catch (e) {
              warnHudOnce('saveMpNicknameInput', e);
            }
          }
        });
      }

      if (this.el.mpTabBtns) {
        this.el.mpTabBtns.forEach((btn) => {
          btn.addEventListener('click', () => setTab(btn.dataset.mpTab));
        });
      }

      if (this.el.mpEntryModeBtns) {
        this.el.mpEntryModeBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            this._mpEntryMode = btn.dataset.mpEntryMode === 'multi_freeroam' ? 'multi_freeroam' : 'multi_race';
            this.el.mpEntryModeBtns.forEach((b) =>
              b.classList.toggle('active', b.dataset.mpEntryMode === this._mpEntryMode)
            );
            if (this.el.mpHostLapsField) {
              this.el.mpHostLapsField.classList.toggle('hidden', this._mpEntryMode === 'multi_freeroam');
            }
            this._syncMultiplayerTrackOptions(this.el.mpHostTrackSelect, this._mpEntryMode);
          });
        });
      }

      if (this.el.mpEntryLapsBtns) {
        this.el.mpEntryLapsBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            this._mpEntryLaps = Number(btn.dataset.mpEntryLaps) || 3;
            this.el.mpEntryLapsBtns.forEach((b) =>
              b.classList.toggle('active', Number(b.dataset.mpEntryLaps) === this._mpEntryLaps)
            );
          });
        });
      }

      if (this.el.mpEntryGroupBtns) {
        this.el.mpEntryGroupBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            const g = btn.dataset.mpEntryGroup;
            this._mpEntryCarGroup = (g === 'standard' || g === 'performance' || g === 'extreme') ? g : 'all';
            this.el.mpEntryGroupBtns.forEach((b) =>
              b.classList.toggle('active', b.dataset.mpEntryGroup === this._mpEntryCarGroup)
            );
          });
        });
      }

      if (this.el.mpRoomCodeInput) {
        this.el.mpRoomCodeInput.addEventListener('paste', (e) => {
          const text = e && e.clipboardData ? (e.clipboardData.getData('text') || '') : '';
          if (!text) return;
          const m = text.match(/[?&]room=([A-Za-z0-9]{4,8})/i);
          if (m && m[1]) {
            e.preventDefault();
            this.el.mpRoomCodeInput.value = m[1].toUpperCase().slice(0, 6);
          }
        });
        this.el.mpRoomCodeInput.addEventListener('input', () => {
          const clean = (ApexGP.Multiplayer && ApexGP.Multiplayer.normalizeRoomCode)
            ? ApexGP.Multiplayer.normalizeRoomCode(this.el.mpRoomCodeInput.value)
            : this.el.mpRoomCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
          if (this.el.mpRoomCodeInput.value !== clean) {
            this.el.mpRoomCodeInput.value = clean;
          }
        });
        this.el.mpRoomCodeInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && this.el.mpJoinRoomBtn) {
            e.preventDefault();
            this.el.mpJoinRoomBtn.click();
          }
        });
      }

      if (this.el.mpHostWeather) {
        this.el.mpHostWeather.addEventListener('change', () => {
          const weather = normalizeWeatherPreset(this.el.mpHostWeather.value);
          this._mpEntryWeather = weather;
          const inRoom = !!(ApexGP.Multiplayer && ApexGP.Multiplayer.isInRoom());
          const isHost = !!(ApexGP.Multiplayer && ApexGP.Multiplayer.isHost && ApexGP.Multiplayer.isHost());
          if (inRoom && isHost && !this.el.mpHostWeather.disabled && this.cb.onMpUpdateSettings) {
            this.cb.onMpUpdateSettings({ weather });
          }
        });
      }

      if (this.el.mpCreateRoomBtn) {
        this.el.mpCreateRoomBtn.addEventListener('click', () => {
          if (this._mpBusy) return;
          const opts = {
            name: this.getMultiplayerNickname(),
            mode: this._mpEntryMode,
            trackId: (this.el.mpHostTrackSelect && this.el.mpHostTrackSelect.value) || 'apex_gp',
            weather: normalizeWeatherPreset(
              (this.el.mpHostWeather && this.el.mpHostWeather.value) || this._mpEntryWeather || 'track'
            ),
            totalLaps: this._mpEntryLaps,
            carGroup: this._mpEntryCarGroup || 'all',
            fillAi: !!(this.el.mpHostFillAiChk && this.el.mpHostFillAiChk.checked),
            collisionEnabled: this.el.mpHostCollisionChk ? !!this.el.mpHostCollisionChk.checked : true
          };
          if (this.cb.onMpCreateRoom) this.cb.onMpCreateRoom(opts);
        });
      }

      if (this.el.mpJoinRoomBtn) {
        this.el.mpJoinRoomBtn.addEventListener('click', () => {
          if (this._mpBusy) return;
          const rawCode = this.el.mpRoomCodeInput ? this.el.mpRoomCodeInput.value : '';
          const code = (ApexGP.Multiplayer && ApexGP.Multiplayer.normalizeRoomCode)
            ? ApexGP.Multiplayer.normalizeRoomCode(rawCode)
            : rawCode.trim().toUpperCase();
          if (code.length < 4) {
            this.setMultiplayerError('6자리 방 코드를 입력해 주세요.');
            return;
          }
          if (this.cb.onMpJoinRoom) {
            this.cb.onMpJoinRoom(code, { name: this.getMultiplayerNickname() });
          }
        });
      }

      if (this.el.mpCopyInviteBtn) {
        this.el.mpCopyInviteBtn.addEventListener('click', () => {
          const code = this.el.mpLobbyCode ? this.el.mpLobbyCode.textContent.trim() : '';
          if (!code || code === '------') return;
          const url = (ApexGP.Multiplayer && ApexGP.Multiplayer.buildInviteUrl)
            ? ApexGP.Multiplayer.buildInviteUrl(code)
            : window.location.href;
          const done = () => {
            this.showToast('🔗 초대 링크가 클립보드에 복사되었습니다!', 2.4);
            const orig = this.el.mpCopyInviteBtn.textContent;
            this.el.mpCopyInviteBtn.textContent = '✅ 복사 완료!';
            setTimeout(() => {
              if (this.el.mpCopyInviteBtn) this.el.mpCopyInviteBtn.textContent = orig;
            }, 1500);
          };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(done).catch(() => {
              const ta = document.createElement('textarea');
              ta.value = url;
              document.body.appendChild(ta);
              ta.select();
              try { document.execCommand('copy'); } catch (err) {}
              document.body.removeChild(ta);
              done();
            });
          } else {
            const ta = document.createElement('textarea');
            ta.value = url;
            document.body.appendChild(ta);
            ta.select();
            try { document.execCommand('copy'); } catch (err) {}
            document.body.removeChild(ta);
            done();
          }
        });
      }

      if (this.el.mpLeaveRoomBtn) {
        this.el.mpLeaveRoomBtn.addEventListener('click', () => {
          if (this.cb.onMpLeaveRoom) this.cb.onMpLeaveRoom();
        });
      }

      if (this.el.mpLobbyModeBtns) {
        this.el.mpLobbyModeBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (btn.disabled) return;
            const nextMode = btn.dataset.mpMode;
            const patch = { mode: nextMode };
            if (
              nextMode === 'multi_race' &&
              this.el.mpLobbyTrackSelect &&
              ApexGP.Tracks &&
              ApexGP.Tracks.isPracticeTrack &&
              ApexGP.Tracks.isPracticeTrack(this.el.mpLobbyTrackSelect.value)
            ) {
              patch.trackId = 'apex_gp';
            }
            if (this.cb.onMpUpdateSettings) {
              this.cb.onMpUpdateSettings(patch);
            }
          });
        });
      }

      if (this.el.mpLobbyTrackSelect) {
        this.el.mpLobbyTrackSelect.addEventListener('change', () => {
          if (this.el.mpLobbyTrackSelect.disabled) return;
          if (this.cb.onMpUpdateSettings) {
            this.cb.onMpUpdateSettings({ trackId: this.el.mpLobbyTrackSelect.value });
          }
        });
      }

      if (this.el.mpLobbyWeather) {
        this.el.mpLobbyWeather.addEventListener('change', () => {
          if (this.el.mpLobbyWeather.disabled) return;
          const inRoom = !!(ApexGP.Multiplayer && ApexGP.Multiplayer.isInRoom && ApexGP.Multiplayer.isInRoom());
          const isHost = !!(ApexGP.Multiplayer && ApexGP.Multiplayer.isHost && ApexGP.Multiplayer.isHost());
          if (inRoom && isHost && this.cb.onMpUpdateSettings) {
            const val = normalizeWeatherPreset(this.el.mpLobbyWeather.value);
            this.cb.onMpUpdateSettings({ weather: val });
          }
        });
      }

      if (this.el.mpLobbyLapsBtns) {
        this.el.mpLobbyLapsBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (btn.disabled) return;
            if (this.cb.onMpUpdateSettings) {
              this.cb.onMpUpdateSettings({ totalLaps: Number(btn.dataset.mpLaps) || 3 });
            }
          });
        });
      }

      if (this.el.mpLobbyGroupBtns) {
        this.el.mpLobbyGroupBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            if (btn.disabled) return;
            if (this.cb.onMpUpdateSettings) {
              this.cb.onMpUpdateSettings({ carGroup: btn.dataset.mpGroup || 'all' });
            }
          });
        });
      }

      if (this.el.mpLobbyFillAi) {
        this.el.mpLobbyFillAi.addEventListener('change', () => {
          if (this.el.mpLobbyFillAi.disabled) return;
          if (this.cb.onMpUpdateSettings) {
            this.cb.onMpUpdateSettings({ fillAi: !!this.el.mpLobbyFillAi.checked });
          }
        });
      }

      if (this.el.mpLobbyCollisionChk) {
        this.el.mpLobbyCollisionChk.addEventListener('change', () => {
          if (this.el.mpLobbyCollisionChk.disabled) return;
          if (this.cb.onMpUpdateSettings) {
            this.cb.onMpUpdateSettings({ collisionEnabled: !!this.el.mpLobbyCollisionChk.checked });
          }
        });
      }

      if (this.el.mpLobbyCarSelect) {
        this.el.mpLobbyCarSelect.addEventListener('change', () => {
          const carId = this.el.mpLobbyCarSelect.value;
          const car = ApexGP.Cars && ApexGP.Cars.get(carId);
          const nextPaint = car ? car.defaultColor : undefined;
          this._lastMpActiveCarId = carId;
          if (nextPaint) this._lastMpActivePaint = nextPaint;
          this._renderMpSelectedCarCard(carId, nextPaint);
          if (this.cb.onMpUpdateLocalVehicle) {
            this.cb.onMpUpdateLocalVehicle({
              carId,
              paintHex: nextPaint
            });
          }
        });
      }

      if (this.el.mpLobbyCarCard) {
        this.el.mpLobbyCarCard.addEventListener('click', () => {
          this.openMpCarPicker();
        });
        this.el.mpLobbyCarCard.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this.openMpCarPicker();
          }
        });
      }

      if (this.el.mpLobbyCarOpenBtn) {
        this.el.mpLobbyCarOpenBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.openMpCarPicker();
          this.el.mpLobbyCarOpenBtn.blur();
        });
      }

      if (this.el.mpCarPickerModal) {
        this.el.mpCarPickerModal.addEventListener('click', (e) => {
          if (e.target === this.el.mpCarPickerModal) {
            this.closeMpCarPicker();
          }
        });
      }

      if (this.el.mpCarPickerCard) {
        this.el.mpCarPickerCard.addEventListener('click', (e) => e.stopPropagation());
      }

      if (this.el.mpCarPickerClose) {
        this.el.mpCarPickerClose.addEventListener('click', () => {
          this.closeMpCarPicker();
          this.el.mpCarPickerClose.blur();
        });
      }

      if (this.el.mpCarPickerFilterBtns) {
        this.el.mpCarPickerFilterBtns.forEach((btn) => {
          btn.addEventListener('click', () => {
            const rawRoomGroup = (this._lastMpState && this._lastMpState.carGroup) || 'all';
            if (rawRoomGroup !== 'all') return;
            const g = btn.dataset.mpPickGroup;
            this._mpCarPickerFilter = (g === 'standard' || g === 'performance' || g === 'extreme') ? g : 'all';
            this.renderMpCarPickerGrid();
            btn.blur();
          });
        });
      }

      window.addEventListener(
        'keydown',
        (e) => {
          if ((e.key === 'Escape' || e.code === 'Escape') && this.isMpCarPickerOpen()) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            this.closeMpCarPicker();
          }
        },
        true
      );

      if (this.el.mpReadyToggleBtn) {
        this.el.mpReadyToggleBtn.addEventListener('click', () => {
          if (this.cb.onMpToggleReady) this.cb.onMpToggleReady();
        });
      }

      if (this.el.mpStartSessionBtn) {
        this.el.mpStartSessionBtn.addEventListener('click', () => {
          if (this.cb.onMpStartSession) this.cb.onMpStartSession();
        });
      }
    }

    openMultiplayerModal(opts) {
      if (!this.el.mpModal) return;
      this._populateMultiplayerSelects();
      this.getMultiplayerNickname();
      if (this.closeTitleMapPanel) this.closeTitleMapPanel();
      if (this.closeTitleCarModal) this.closeTitleCarModal();

      const inRoom = !!(ApexGP.Multiplayer && ApexGP.Multiplayer.isInRoom());
      if (this.el.mpEntryView) this.el.mpEntryView.classList.toggle('hidden', inRoom);
      if (this.el.mpLobbyView) this.el.mpLobbyView.classList.toggle('hidden', !inRoom);

      if (!inRoom && opts) {
        if (opts.tab && this._setMpTab) this._setMpTab(opts.tab);
        if (opts.roomCode && this.el.mpRoomCodeInput) {
          this.el.mpRoomCodeInput.value = opts.roomCode;
        }
        if (opts.trackId && this.el.mpHostTrackSelect) {
          this.el.mpHostTrackSelect.value = opts.trackId;
        }
      }
      this.el.mpModal.classList.remove('hidden');
    }

    closeMultiplayerModal() {
      this.closeMpCarPicker();
      if (this.el.mpModal) this.el.mpModal.classList.add('hidden');
    }

    isMultiplayerModalOpen() {
      return !!(this.el.mpModal && !this.el.mpModal.classList.contains('hidden'));
    }

    isMpCarPickerOpen() {
      return !!(this.el.mpCarPickerModal && !this.el.mpCarPickerModal.classList.contains('hidden'));
    }

    openMpCarPicker() {
      if (!this.el.mpCarPickerModal) return;
      const rawRoomGroup = (this._lastMpState && this._lastMpState.carGroup) || 'all';
      if (rawRoomGroup === 'all') {
        this._mpCarPickerFilter = 'all';
      }
      this.renderMpCarPickerGrid();
      this.el.mpCarPickerModal.classList.remove('hidden');
    }

    closeMpCarPicker() {
      if (this.el.mpCarPickerModal) this.el.mpCarPickerModal.classList.add('hidden');
    }

    renderMpCarPickerGrid() {
      const grid = this.el.mpCarPickerGrid;
      if (!grid || !ApexGP.Cars || !Array.isArray(ApexGP.Cars.list)) return;

      const allCars = ApexGP.Cars.list;
      const rawRoomGroup = (this._lastMpState && this._lastMpState.carGroup) || 'all';
      const roomGroup = (rawRoomGroup === 'standard' || rawRoomGroup === 'performance' || rawRoomGroup === 'extreme')
        ? rawRoomGroup
        : 'all';
      const activeCarId = this._lastMpActiveCarId || (this.el.mpLobbyCarSelect && this.el.mpLobbyCarSelect.value) || 'gtr';
      const activePaint = this._lastMpActivePaint || '';
      const clampPct = (v) => Math.max(0, Math.min(100, Number(v) || 0));

      let filtered = allCars;
      if (roomGroup !== 'all') {
        filtered = allCars.filter((c) => c.group === roomGroup);
        const grpObj = ApexGP.Cars.groups && ApexGP.Cars.groups[roomGroup];
        const grpLabel = grpObj ? grpObj.label : roomGroup;
        if (this.el.mpCarPickerFilters) this.el.mpCarPickerFilters.classList.add('hidden');
        if (this.el.mpCarPickerTitle) {
          this.el.mpCarPickerTitle.textContent = `🏎️ 멀티플레이 차량 선택 · 🔒 ${grpLabel} 전용 (${filtered.length}종)`;
        }
        if (this.el.mpCarPickerSub) {
          this.el.mpCarPickerSub.textContent = `🔒 ${grpLabel} 전용 (${filtered.length}종) — 호스트가 설정한 등급 차량만 선택할 수 있습니다`;
        }
      } else {
        const effFilter = (this._mpCarPickerFilter === 'standard' || this._mpCarPickerFilter === 'performance' || this._mpCarPickerFilter === 'extreme')
          ? this._mpCarPickerFilter
          : 'all';
        const counts = {
          all: allCars.length,
          standard: allCars.filter((c) => c.group === 'standard').length,
          performance: allCars.filter((c) => c.group === 'performance').length,
          extreme: allCars.filter((c) => c.group === 'extreme').length
        };
        const labelMap = {
          all: `전체 (${counts.all})`,
          standard: `스탠다드 (${counts.standard})`,
          performance: `퍼포먼스 (${counts.performance})`,
          extreme: `익스트림 (${counts.extreme})`
        };
        if (this.el.mpCarPickerFilters) this.el.mpCarPickerFilters.classList.remove('hidden');
        if (this.el.mpCarPickerFilterBtns) {
          this.el.mpCarPickerFilterBtns.forEach((btn) => {
            const g = btn.dataset.mpPickGroup || 'all';
            if (labelMap[g]) btn.textContent = labelMap[g];
            btn.classList.toggle('active', g === effFilter);
          });
        }
        if (this.el.mpCarPickerTitle) {
          this.el.mpCarPickerTitle.textContent = `🏎️ 멀티플레이 차량 선택 (${allCars.length}종)`;
        }
        if (this.el.mpCarPickerSub) {
          this.el.mpCarPickerSub.textContent = '원하는 차량을 클릭하면 멀티플레이 로비에 즉시 적용됩니다 · 전체 등급 허용';
        }
        filtered = effFilter === 'all' ? allCars : allCars.filter((c) => c.group === effFilter);
      }

      grid.innerHTML = '';
      filtered.forEach((car) => {
        const isSelected = car.id === activeCarId;
        const thumbPaint = (isSelected && activePaint) ? activePaint : car.defaultColor;
        const accent = (typeof thumbPaint === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(thumbPaint.trim()))
          ? thumbPaint.trim()
          : (car.defaultColor || '#38bdf8');
        const tuning = ApexGP.Cars.getTuning ? ApexGP.Cars.getTuning(car.id) : null;
        const stats = ApexGP.Cars.computeCarStats(car.id, tuning);
        const grp = (ApexGP.Cars.groups && ApexGP.Cars.groups[car.group]) || { id: 'extreme', shortLabel: 'EXT' };
        const cpt = (ApexGP.Cars.concepts && ApexGP.Cars.concepts[car.concept]) || { id: 'balance', shortLabel: '밸런스' };
        const engLabel = car.cylindersLabel || `${car.cylinders}기통`;
        const indLabel = car.inductionLabel || car.induction;

        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'mp-pick-card' + (isSelected ? ' active' : '');
        item.dataset.mpPickCar = car.id;
        item.innerHTML = `
          <div class="mp-pick-bar" style="background:${this._escapeHtml(accent)}"></div>
          ${isSelected ? '<span class="mp-pick-active-tag">선택됨</span>' : ''}
          <div class="mp-pick-thumb">${buildCarThumbSVG(car, thumbPaint)}</div>
          <div class="mp-pick-badges">
            <span class="group-badge ${this._escapeHtml(grp.id)}">${this._escapeHtml(grp.shortLabel)}</span>
            <span class="concept-badge ${this._escapeHtml(cpt.id)}">${this._escapeHtml(cpt.shortLabel)}</span>
            <span class="card-tag">${this._escapeHtml(formatDriveLabel(car.drivetrain))}</span>
          </div>
          <div class="mp-pick-name">${this._escapeHtml(car.name)}</div>
          <div class="mp-pick-sub">${this._escapeHtml(`${engLabel} · ${stats.transmissionLabel} · ${indLabel}`)}</div>
          <div class="mp-pick-specs">
            <span class="mp-pick-spec-pill">${stats.hp} HP</span>
            <span class="mp-pick-spec-pill">${stats.torqueNm} Nm</span>
            <span class="mp-pick-spec-pill">${stats.weightKg.toLocaleString()} kg</span>
            <span class="mp-pick-spec-pill">${stats.topSpeedKmh} km/h</span>
            <span class="mp-pick-spec-pill">0-100 ${stats.zeroToHundred}s</span>
          </div>
          <div class="mp-pick-bars">
            <div class="mp-pick-bar-row">
              <span class="mp-pick-bar-lbl">가속</span>
              <div class="mp-stat-bar-track"><div class="mp-stat-bar-fill accel" style="width:${clampPct(stats.accelScore)}%"></div></div>
              <span class="mp-pick-bar-val">${stats.accelScore}</span>
            </div>
            <div class="mp-pick-bar-row">
              <span class="mp-pick-bar-lbl">그립</span>
              <div class="mp-stat-bar-track"><div class="mp-stat-bar-fill grip" style="width:${clampPct(stats.gripScore)}%"></div></div>
              <span class="mp-pick-bar-val">${stats.gripScore}</span>
            </div>
            <div class="mp-pick-bar-row">
              <span class="mp-pick-bar-lbl">드리프트</span>
              <div class="mp-stat-bar-track"><div class="mp-stat-bar-fill drift" style="width:${clampPct(stats.driftScore)}%"></div></div>
              <span class="mp-pick-bar-val">${stats.driftScore}</span>
            </div>
          </div>
        `;
        item.addEventListener('click', () => {
          const nextPaint = car.defaultColor || '#38bdf8';
          this._lastMpActiveCarId = car.id;
          this._lastMpActivePaint = nextPaint;
          if (this.el.mpLobbyCarSelect) this.el.mpLobbyCarSelect.value = car.id;
          this._renderMpSelectedCarCard(car.id, nextPaint);
          this._renderMpPaintSwatches(nextPaint, car.id);
          if (this.cb.onMpUpdateLocalVehicle) {
            this.cb.onMpUpdateLocalVehicle({
              carId: car.id,
              paintHex: car.defaultColor
            });
          }
          this.closeMpCarPicker();
        });
        grid.appendChild(item);
      });
    }

    setMultiplayerBusy(busy, statusText) {
      this._mpBusy = !!busy;
      if (this.el.mpCreateRoomBtn) this.el.mpCreateRoomBtn.disabled = this._mpBusy;
      if (this.el.mpJoinRoomBtn) this.el.mpJoinRoomBtn.disabled = this._mpBusy;
      if (this.el.mpConnPill) {
        this.el.mpConnPill.classList.toggle('busy', this._mpBusy);
        if (this._mpBusy) {
          this.el.mpConnPill.textContent = 'CONNECTING...';
        } else if (!(ApexGP.Multiplayer && ApexGP.Multiplayer.isInRoom())) {
          this.el.mpConnPill.textContent = 'SERVER READY';
        }
      }
      if (this.el.mpEntryStatus) {
        if (statusText) {
          this.el.mpEntryStatus.textContent = statusText;
          this.el.mpEntryStatus.classList.remove('hidden', 'error');
        } else if (!this._mpBusy) {
          this.el.mpEntryStatus.textContent = '';
          this.el.mpEntryStatus.classList.add('hidden');
        }
      }
    }

    setMultiplayerError(msg) {
      if (!this.el.mpEntryStatus) return;
      if (!msg) {
        this.el.mpEntryStatus.classList.add('hidden');
        this.el.mpEntryStatus.classList.remove('error');
        return;
      }
      this.el.mpEntryStatus.textContent = `⚠️ ${msg}`;
      this.el.mpEntryStatus.classList.remove('hidden');
      this.el.mpEntryStatus.classList.add('error');
    }

    renderMultiplayerLobby(mpState, appState) {
      this._populateMultiplayerSelects();
      const inRoom = !!(mpState && mpState.roomCode);
      if (this.el.mpEntryView) this.el.mpEntryView.classList.toggle('hidden', inRoom);
      if (this.el.mpLobbyView) this.el.mpLobbyView.classList.toggle('hidden', !inRoom);

      if (!inRoom) {
        this._lastMpState = null;
        this.closeMpCarPicker();
        if (this.el.mpHostWeather) {
          this.el.mpHostWeather.disabled = false;
        }
        if (this.el.mpConnPill) {
          this.el.mpConnPill.classList.remove('connected', 'busy');
          this.el.mpConnPill.textContent = 'SERVER READY';
        }
        return;
      }

      const localId = ApexGP.Multiplayer ? ApexGP.Multiplayer.getLocalPlayerId() : null;
      const isHost = ApexGP.Multiplayer ? ApexGP.Multiplayer.isHost() : false;
      const players = Array.isArray(mpState.players) ? mpState.players : [];
      const maxSlots = mpState.maxPlayers || 4;
      const localPlayer = players.find((p) => p.id === localId) || null;
      const roomWeather = normalizeWeatherPreset(
        mpState.weather || (mpState.settings && mpState.settings.weather) || 'track'
      );

      if (this.el.mpConnPill) {
        this.el.mpConnPill.classList.remove('busy');
        this.el.mpConnPill.classList.add('connected');
        this.el.mpConnPill.textContent = `ONLINE · ${players.length}/${maxSlots}`;
      }
      if (this.el.mpLobbyCode) this.el.mpLobbyCode.textContent = mpState.roomCode;
      if (this.el.mpLobbyRoleBadge) {
        this.el.mpLobbyRoleBadge.textContent = isHost ? 'HOST' : 'GUEST';
        this.el.mpLobbyRoleBadge.className = `mp-badge ${isHost ? 'host' : 'guest'}`;
      }
      if (this.el.mpLobbySlotCount) {
        const aiCnt = mpState.fillAi ? Math.max(0, maxSlots - players.length) : 0;
        this.el.mpLobbySlotCount.textContent = aiCnt > 0
          ? `${players.length}명 + AI ${aiCnt}대 / ${maxSlots}`
          : `${players.length} / ${maxSlots}`;
      }

      // Render 4 slots
      if (this.el.mpPlayerList) {
        const slotMap = new Map();
        players.forEach((p, idx) => {
          const s = typeof p.slotIndex === 'number' ? p.slotIndex : idx;
          slotMap.set(s, p);
        });
        let html = '';
        for (let s = 0; s < maxSlots; s++) {
          const p = slotMap.get(s);
          if (p) {
            const car = ApexGP.Cars && ApexGP.Cars.get(p.carId);
            const carName = car ? car.name : p.carId || 'GT-R R35';
            const grpObj = car && ApexGP.Cars.groups ? ApexGP.Cars.groups[car.group] : null;
            const grpShort = grpObj ? grpObj.shortLabel : '';
            const carLabel = grpShort ? `[${grpShort}] ${carName}` : carName;
            const swatch = safeCssColor(p.paintHex || (car && car.defaultColor), '#38bdf8');
            const isLocal = p.id === localId;
            const pingTxt = p.isHost ? 'HOST' : `${Math.max(1, Math.round(p.pingMs || 0))}ms`;
            const slotThumb = car ? `<span class="mp-slot-thumb">${buildCarThumbSVG(car, swatch)}</span>` : '';
            html += `
              <div class="mp-slot-card${isLocal ? ' is-local' : ''}">
                <div class="mp-slot-left">
                  <span class="mp-slot-num">${s + 1}</span>
                  ${slotThumb}
                  <span class="mp-paint-swatch" style="background:${escapeHtml(swatch)}"></span>
                  <div class="mp-slot-info">
                    <span class="mp-slot-name">${escapeHtml(p.name)}${isLocal ? ' (나)' : ''}</span>
                    <span class="mp-slot-car">${escapeHtml(carLabel)}</span>
                  </div>
                </div>
                <div class="mp-slot-right">
                  ${p.isHost ? '<span class="mp-badge host">HOST</span>' : ''}
                  <span class="mp-badge ${p.ready ? 'ready' : 'wait'}">${p.ready ? 'READY' : '대기'}</span>
                  <span class="mp-badge ping">${escapeHtml(pingTxt)}</span>
                </div>
              </div>
            `;
          } else if (mpState.fillAi) {
            html += `
              <div class="mp-slot-card is-ai">
                <div class="mp-slot-left">
                  <span class="mp-slot-num">${s + 1}</span>
                  <span class="mp-paint-swatch" style="background:#f59e0b"></span>
                  <div class="mp-slot-info">
                    <span class="mp-slot-name">AI 드라이버 #${s + 1}</span>
                    <span class="mp-slot-car">호스트 연산 동기화</span>
                  </div>
                </div>
                <div class="mp-slot-right">
                  <span class="mp-badge ai">AI</span>
                </div>
              </div>
            `;
          } else {
            html += `
              <div class="mp-slot-card is-empty">
                <div class="mp-slot-left">
                  <span class="mp-slot-num">${s + 1}</span>
                  <div class="mp-slot-info">
                    <span class="mp-slot-name">빈 슬롯</span>
                    <span class="mp-slot-car">초대 링크로 친구를 초대하세요</span>
                  </div>
                </div>
              </div>
            `;
          }
        }
        this.el.mpPlayerList.innerHTML = html;
      }

      // Room settings (Host editable, Client read-only)
      if (this.el.mpSettingsLockNote) {
        this.el.mpSettingsLockNote.textContent = isHost ? '호스트 제어' : '호스트 설정 동기화';
      }
      if (this.el.mpHostWeather) {
        this.el.mpHostWeather.value = roomWeather;
        this.el.mpHostWeather.disabled = !isHost;
      }
      if (this.el.mpLobbyWeather) {
        this.el.mpLobbyWeather.value = normalizeWeatherPreset(
          mpState.weather || (mpState.settings && mpState.settings.weather) || 'track'
        );
        this.el.mpLobbyWeather.disabled = !isHost;
      }
      if (this.el.mpLobbyModeBtns) {
        this.el.mpLobbyModeBtns.forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.mpMode === mpState.mode);
          btn.disabled = !isHost;
        });
      }
      if (this.el.mpLobbyTrackSelect) {
        this._syncMultiplayerTrackOptions(this.el.mpLobbyTrackSelect, mpState.mode || 'multi_race', mpState.trackId || 'apex_gp');
        this.el.mpLobbyTrackSelect.disabled = !isHost;
      }
      if (this.el.mpLobbyLapsRow) {
        this.el.mpLobbyLapsRow.classList.toggle('hidden', mpState.mode === 'multi_freeroam');
      }
      if (this.el.mpLobbyLapsBtns) {
        this.el.mpLobbyLapsBtns.forEach((btn) => {
          btn.classList.toggle('active', Number(btn.dataset.mpLaps) === Number(mpState.totalLaps || 3));
          btn.disabled = !isHost;
        });
      }
      const roomCarGroup = (mpState.carGroup === 'standard' || mpState.carGroup === 'performance' || mpState.carGroup === 'extreme')
        ? mpState.carGroup
        : 'all';
      if (this.el.mpLobbyGroupBtns) {
        this.el.mpLobbyGroupBtns.forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.mpGroup === roomCarGroup);
          btn.disabled = !isHost;
        });
      }
      if (this.el.mpLobbyCarGroupNote) {
        if (roomCarGroup === 'all') {
          this.el.mpLobbyCarGroupNote.textContent = '전체 등급 허용';
          this.el.mpLobbyCarGroupNote.classList.remove('is-locked');
        } else {
          const gObj = ApexGP.Cars && ApexGP.Cars.groups && ApexGP.Cars.groups[roomCarGroup];
          const gLabel = gObj ? gObj.label : roomCarGroup;
          const gCount = ((ApexGP.Cars && ApexGP.Cars.list) || []).filter((c) => c.group === roomCarGroup).length;
          this.el.mpLobbyCarGroupNote.textContent = `🔒 ${gLabel} 전용 (${gCount}종)`;
          this.el.mpLobbyCarGroupNote.classList.add('is-locked');
        }
      }
      if (this.el.mpLobbyFillAi) {
        this.el.mpLobbyFillAi.checked = !!mpState.fillAi;
        this.el.mpLobbyFillAi.disabled = !isHost;
      }
      if (this.el.mpLobbyCollisionChk) {
        const colOn = mpState.collisionEnabled !== false;
        this.el.mpLobbyCollisionChk.checked = colOn;
        this.el.mpLobbyCollisionChk.disabled = !isHost;
        if (this.el.mpLobbyCollisionLabel) {
          this.el.mpLobbyCollisionLabel.textContent = colOn
            ? '💥 차량 충돌 허용 (해제 시 고스팅)'
            : '👻 고스팅 모드 (충돌 미허용 · 통과)';
        }
      }

      // Local car & paint
      const activeCarId = (localPlayer && localPlayer.carId) || (appState && appState.carId) || 'gtr';
      const activeCarObj = ApexGP.Cars && ApexGP.Cars.get(activeCarId);
      const activePaint = (localPlayer && localPlayer.paintHex) || (appState && appState.paintHex) || (activeCarObj && activeCarObj.defaultColor) || '#38bdf8';
      this._lastMpState = mpState;
      this._lastMpActiveCarId = activeCarId;
      this._lastMpActivePaint = activePaint;
      this._syncMultiplayerCarOptions(this.el.mpLobbyCarSelect, roomCarGroup, activeCarId);
      this._renderMpSelectedCarCard(activeCarId, activePaint);
      this._renderMpPaintSwatches(activePaint, activeCarId);

      // Footer buttons
      if (this.el.mpStartSessionBtn) {
        this.el.mpStartSessionBtn.classList.toggle('hidden', !isHost);
        this.el.mpStartSessionBtn.textContent =
          mpState.mode === 'multi_freeroam' ? '🌀 자유 주행 시작' : '🏁 레이스 시작';
      }
      if (this.el.mpReadyToggleBtn) {
        this.el.mpReadyToggleBtn.classList.toggle('hidden', isHost);
        const isReady = !!(localPlayer && localPlayer.ready);
        this.el.mpReadyToggleBtn.classList.toggle('is-ready', isReady);
        this.el.mpReadyToggleBtn.textContent = isReady ? '⏸️ 준비 취소' : '✅ 준비 완료';
      }
      if (this.el.mpLobbyHint) {
        const unreadyGuests = players.filter((p) => !p.isHost && !p.ready).length;
        if (isHost) {
          this.el.mpLobbyHint.textContent =
            unreadyGuests > 0
              ? `준비 대기 중인 참가자 ${unreadyGuests}명 (호스트는 언제든 시작 가능)`
              : '모든 준비가 완료되었습니다! 레이스를 시작하세요.';
        } else {
          this.el.mpLobbyHint.textContent =
            localPlayer && localPlayer.ready
              ? '준비 완료! 호스트가 세션을 시작할 때까지 기다려 주세요.'
              : '차량과 도색을 선택한 뒤 [준비 완료]를 눌러주세요.';
        }
      }

      if (this.isMpCarPickerOpen()) {
        this.renderMpCarPickerGrid();
      }
    }

    updateMultiplayerHudBadge() {
      if (!this.el.hudMpBadge) return;
      this.el.hudMpBadge.classList.add('hidden');
    }

    drawTrackPreview(canvas, track) {
      if (!canvas || !track) return;
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (track.isOpenArena && track.arenaZones) {
        const halfA = track.arenaHalfSize || 176;
        const pad = 7;
        const sc = Math.min((w - pad * 2) / (halfA * 2), (h - pad * 2) / (halfA * 2));
        const ox = w * 0.5;
        const oy = h * 0.5;
        const mx = (wx) => ox + wx * sc;
        const my = (wz) => oy - wz * sc;
        ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.fillRect(ox - halfA * sc, oy - halfA * sc, halfA * 2 * sc, halfA * 2 * sc);
        ctx.strokeRect(ox - halfA * sc, oy - halfA * sc, halfA * 2 * sc, halfA * 2 * sc);
        track.arenaZones.forEach((z) => {
          ctx.fillStyle = z.color;
          ctx.globalAlpha = 0.72;
          if (z.r) {
            ctx.beginPath();
            ctx.arc(mx(z.cx), my(z.cz), z.r * sc, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const xL = mx(z.x0), xR = mx(z.x1), yT = my(z.z1), yB = my(z.z0);
            ctx.fillRect(xL, yT, xR - xL, yB - yT);
          }
        });
        ctx.globalAlpha = 1;
        return;
      }

      const pad = Math.min(8, Math.floor(Math.min(w, h) * 0.16));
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
      if (!track.isPointToPoint) {
        ctx.closePath();
      }
      ctx.lineWidth = w < 64 ? 4 : 6;
      ctx.strokeStyle = track.isSkidpad ? 'rgba(245, 158, 11, 0.28)' : 'rgba(56, 189, 248, 0.25)';
      ctx.stroke();
      ctx.lineWidth = w < 64 ? 2 : 2.6;
      ctx.strokeStyle = track.isSkidpad ? '#fbbf24' : '#38bdf8';
      ctx.stroke();

      const sf = track.getPointAtProgress(0);
      ctx.fillStyle = track.isPointToPoint ? '#22c55e' : '#ef4444';
      ctx.beginPath();
      ctx.arc(sf.point.x * scale + offX, sf.point.z * scale + offY, w < 64 ? 2.4 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (track.isPointToPoint) {
        const fin = track.getPointAtProgress(1);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(fin.point.x * scale + offX, fin.point.z * scale + offY, w < 64 ? 2.4 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    renderTitleCarGrid() {
      const grid = this.el.titleCarGrid;
      if (!grid || !ApexGP.Cars || !Array.isArray(ApexGP.Cars.list)) return;
      const activeId = (this._lastTitleState && this._lastTitleState.carId) || 'gtr';
      const filter = this.titleCarFilter || 'all';

      if (this.el.titleCarFilters) {
        this.el.titleCarFilters.forEach((btn) => {
          btn.classList.toggle('active', (btn.dataset.tcmGroup || 'all') === filter);
        });
      }

      grid.innerHTML = '';
      ApexGP.Cars.list
        .filter((car) => filter === 'all' || car.group === filter)
        .forEach((car) => {
          const isSelected = car.id === activeId;
          const accent = car.defaultColor || '#38bdf8';
          const tuning = ApexGP.Cars.getTuning(car.id);
          const stats = ApexGP.Cars.computeCarStats(car.id, tuning);
          const grp = (ApexGP.Cars.groups && ApexGP.Cars.groups[car.group]) || { id: 'extreme', shortLabel: 'EXT' };
          const cpt = (ApexGP.Cars.concepts && ApexGP.Cars.concepts[car.concept]) || { id: 'balance', shortLabel: '밸런스' };

          const item = document.createElement('button');
          item.type = 'button';
          item.className = 'tcm-car-item' + (isSelected ? ' active' : '');
          item.innerHTML = `
            <div class="tcm-car-bar" style="background:${escapeHtml(safeCssColor(accent, '#38bdf8'))}"></div>
            <div class="tcm-car-thumb">${buildCarThumbSVG(car, accent)}</div>
            <div class="tcm-car-badges">
              <span class="group-badge ${escapeHtml(grp.id)}">${escapeHtml(grp.shortLabel)}</span>
              <span class="concept-badge ${escapeHtml(cpt.id)}">${escapeHtml(cpt.shortLabel)}</span>
              <span class="card-tag">${escapeHtml(formatDriveLabel(car.drivetrain))}</span>
            </div>
            <div class="tcm-car-name">${escapeHtml(car.name)}</div>
            <div class="tcm-car-stats">
              <span>${stats.hp} HP · ${stats.weightKg.toLocaleString()}kg</span>
              <span>${escapeHtml(car.inductionLabel || car.induction)}</span>
            </div>
          `;
          item.addEventListener('click', () => {
            if (this.cb.onSelectCar) this.cb.onSelectCar(car.id);
            this.closeTitleCarModal();
          });
          grid.appendChild(item);
        });
    }

    renderTitleLobby(state) {
      if (!state) return;
      this._lastTitleState = state;
      const car = ApexGP.Cars.get(state.carId);
      const track = ApexGP.Tracks.get(state.trackId);
      const tuning = state.tuning || ApexGP.Cars.getTuning(state.carId);
      const stats = ApexGP.Cars.computeCarStats(car.id, tuning);
      if (this.el.titleCarSvg) {
        this.el.titleCarSvg.innerHTML = buildCarThumbSVG(car, state.paintHex || car.defaultColor);
      }
      if (this.el.titleCarName) this.el.titleCarName.textContent = car.name;
      if (this.el.titleCarSpec) {
        this.el.titleCarSpec.textContent = `${car.drivetrain} · ${stats.transmissionLabel} · ${stats.hp} HP · ${stats.weightKg.toLocaleString()} kg · ${car.inductionLabel || car.induction}`;
      }
      if (this.el.titleActiveTrack && track) {
        this.el.titleActiveTrack.textContent = `${track.name} ▾`;
      }
      if (this.el.titleModeCards) {
        this.el.titleModeCards.forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.titleMode === state.mode);
        });
      }
      if (this.syncWeatherUI) {
        this.syncWeatherUI(state.weatherPreset || this._weatherPreset || 'track', state.mode);
      }
      if (ApexGP.Records && car && track) {
        const rec = ApexGP.Records.getCarTrackRecord(track.id, car.id);
        const rk = ApexGP.Records.getCarTrackRank(track.id, car.id, 'all');
        const prof = ApexGP.Records.getCarProfile(car.id);
        if (this.el.titleCarBest) this.el.titleCarBest.textContent = rec ? formatTime(rec.bestLap) : '--:--.---';
        if (this.el.titleCarRank) this.el.titleCarRank.textContent = rk.rank ? `#${rk.rank} / ${rk.total}` : '미기록';
        if (this.el.titleCarOdo) this.el.titleCarOdo.textContent = `${(prof.career.odometerKm || 0).toFixed(1)} km`;
      }
      if (this.isTitleCarModalOpen && this.isTitleCarModalOpen()) {
        this.renderTitleCarGrid();
      }
      if (this.isTitleMapPanelOpen && this.isTitleMapPanelOpen()) {
        this.renderTitleTrackList(state);
      }
    }

    renderTitleTrackList(state) {
      if (!state || !this.el.titleTrackList || !ApexGP.Tracks || !Array.isArray(ApexGP.Tracks.list)) return;
      const modeLabels = {
        time_attack: '⏱️ 타임어택(서버기록측정) · 서킷 선택',
        race: '🏁 AI 레이스 · 서킷 선택',
        ai_style_battle: '📊 AI 시뮬 관전 · 서킷 선택',
        free_drive: '🌀 자율주행 · 서킷 & 연습장'
      };
      if (this.el.titleMapModeBadge) {
        this.el.titleMapModeBadge.textContent = modeLabels[state.mode] || '🏁 서킷 선택';
      }
      if (this.el.titleTrackCatBtns) {
        this.el.titleTrackCatBtns.forEach((b) => {
          b.classList.toggle('active', b.dataset.trackCat === this.trackCat);
        });
      }
      if (this.el.titleMapRaceDiff) {
        this.el.titleMapRaceDiff.classList.toggle('hidden', state.mode !== 'race');
      }
      if (this.el.titleMapDiffBtns) {
        const diff = state.raceDifficulty || 'intermediate';
        this.el.titleMapDiffBtns.forEach((b) => {
          b.classList.toggle('active', b.dataset.titleDiff === diff);
        });
      }

      const activeCarId = state.carId || 'gtr';
      const activeCarDef = ApexGP.Cars ? ApexGP.Cars.get(activeCarId) : null;
      const activeCarGroup = activeCarDef ? activeCarDef.group : 'all';
      const activeGrpShort =
        activeCarGroup === 'standard' ? 'STD' : activeCarGroup === 'performance' ? 'PERF' : activeCarGroup === 'extreme' ? 'EXT' : '';
      const tracks = this.trackCat === 'practice'
        ? (ApexGP.Tracks.getPracticeTracks ? ApexGP.Tracks.getPracticeTracks() : [])
        : (ApexGP.Tracks.getCircuitTracks ? ApexGP.Tracks.getCircuitTracks() : ApexGP.Tracks.list);
      this.el.titleTrackList.innerHTML = '';
      tracks.forEach((tr) => {
        const isPractice = !!(ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(tr));
        const carRec = !isPractice && ApexGP.Records && ApexGP.Records.getCarTrackRecord(tr.id, activeCarId);
        const trackBestObj = !isPractice && ApexGP.Records && ApexGP.Records.getTrackOverallBest(tr.id, activeCarGroup);
        const bestSec = isPractice ? null : (carRec ? carRec.bestLap : (trackBestObj ? trackBestObj.lapTime : null));
        const bestLbl = carRec ? '차량 최고' : (activeGrpShort ? `${activeGrpShort} 최고` : '트랙 최고');

        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'title-track-card' + (state.trackId === tr.id ? ' active' : '');
        const lapLabel = isPractice ? '연습장' : `${tr.raceLaps || 2}L`;
        const extraTag = tr.isPointToPoint ? ' · 편도' : tr.theme === 'night' ? ' · 야간' : tr.theme === 'sunset' ? ' · 노을' : '';
        const bestHtml = isPractice
          ? `<div class="ttc-best"><span>자율주행</span><strong>연습장</strong></div>`
          : `<div class="ttc-best"><span>${escapeHtml(bestLbl)} (${tr.raceLaps || 2}L)</span><strong>${escapeHtml(formatTime(bestSec))}</strong></div>`;
        card.innerHTML = `
          <div class="ttc-top">
            <canvas class="ttc-canvas" width="50" height="34"></canvas>
            <div class="ttc-info">
              <span class="ttc-badge ${tr.isSkidpad || tr.isOpenArena ? 'skidpad' : ''}">${escapeHtml(tr.badge || 'CIRCUIT')}</span>
              <span class="ttc-name">${escapeHtml(tr.name)}</span>
              <span class="ttc-meta">${(tr.totalLength / 1000).toFixed(2)}km · ${escapeHtml(lapLabel)}${escapeHtml(extraTag)}</span>
            </div>
          </div>
          ${bestHtml}
        `;
        const cv = card.querySelector('.ttc-canvas');
        this.drawTrackPreview(cv, tr);
        card.addEventListener('click', () => {
          if (this.cb.onSelectTrack) this.cb.onSelectTrack(tr.id);
        });
        card.addEventListener('dblclick', () => {
          if (this.cb.onSelectTrack) this.cb.onSelectTrack(tr.id);
          if (this.cb.onQuickStartFromTitle) this.cb.onQuickStartFromTitle();
        });
        this.el.titleTrackList.appendChild(card);
      });

      const activeTr = ApexGP.Tracks.get(state.trackId);
      if (this.el.titleMapSelectedDesc && activeTr) {
        const elev = (activeTr.elevationSpan || 0) >= 4 ? ` · 고저차 ${activeTr.elevationSpan}m` : '';
        this.el.titleMapSelectedDesc.textContent = `${activeTr.name} — ${activeTr.subtitle}${elev}`;
      }
      if (this.el.titleMapGoBtn && activeTr) {
        this.el.titleMapGoBtn.textContent = `⚡ ${activeTr.name} 바로 출격`;
      }
    }

    renderGarageOptions(state) {
      this._lastUiState = state;
      if (this.el.gtabCars) {
        this.el.gtabCars.classList.remove('hidden');
      }

      const activeCar = ApexGP.Cars.get(state.carId);
      const activeTrack = ApexGP.Tracks.get(state.trackId);

      if (ApexGP.Records && activeCar && activeTrack) {
        const rec = ApexGP.Records.getCarTrackRecord(activeTrack.id, activeCar.id);
        const rk = ApexGP.Records.getCarTrackRank(activeTrack.id, activeCar.id, 'all');
        const prof = ApexGP.Records.getCarProfile(activeCar.id);
        if (this.el.heroCarBest) this.el.heroCarBest.textContent = rec ? formatTime(rec.bestLap) : '--:--.---';
        if (this.el.heroCarRank) this.el.heroCarRank.textContent = rk.rank ? `#${rk.rank}/${rk.total}` : '미기록';
        if (this.el.heroCarOdo) this.el.heroCarOdo.textContent = `${(prof.career.odometerKm || 0).toFixed(1)}km`;
      }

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
        if (this.el.heroCarConcept) {
          const cpt = (ApexGP.Cars.concepts && ApexGP.Cars.concepts[activeCar.concept]) || {
            id: 'balance',
            label: '밸런스'
          };
          this.el.heroCarConcept.textContent = cpt.label;
          this.el.heroCarConcept.className = `concept-badge ${cpt.id}`;
        }
        this.el.heroCarName.textContent = activeCar.name;
        this.el.heroCarInd.textContent = activeCar.inductionLabel;
        this.el.heroCarInd.className = `ind-badge ${activeCar.induction}`;
        this.el.heroCarDrive.textContent = formatDriveLabel(activeCar.drivetrain);
        this.el.heroCarCat.textContent = `${activeCar.engineSpec || activeCar.category}${activeCar.suspensionLabel ? ' · ' + activeCar.suspensionLabel : ''}`;
        this.el.heroCarDesc.textContent = activeCar.desc;
        if (this.el.heroSpecEngine) {
          this.el.heroSpecEngine.textContent = activeCar.cylindersLabel || `${activeCar.cylinders}기통`;
        }
      }

      if (this.el.garageTrackCatBtns) {
        this.el.garageTrackCatBtns.forEach((b) => {
          b.classList.toggle('active', b.dataset.trackCat === this.trackCat);
        });
      }

      // Visual Circuit Cards in 2-Column Grid (Right Panel in Unified Showroom)
      const gTracks = this.trackCat === 'practice'
        ? (ApexGP.Tracks.getPracticeTracks ? ApexGP.Tracks.getPracticeTracks() : [])
        : (ApexGP.Tracks.getCircuitTracks ? ApexGP.Tracks.getCircuitTracks() : ApexGP.Tracks.list);
      this.el.trackList.innerHTML = '';
      const gActiveCarId = state.carId || 'gtr';
      const gActiveCarDef = ApexGP.Cars ? ApexGP.Cars.get(gActiveCarId) : null;
      const gActiveGroup = gActiveCarDef ? gActiveCarDef.group : 'all';
      const gActiveGrpShort =
        gActiveGroup === 'standard' ? 'STD' : gActiveGroup === 'performance' ? 'PERF' : gActiveGroup === 'extreme' ? 'EXT' : '';
      gTracks.forEach((tr) => {
        const isPractice = !!(ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(tr));
        const trackBestObj = !isPractice && ApexGP.Records ? ApexGP.Records.getTrackOverallBest(tr.id, gActiveGroup) : null;
        const best = trackBestObj ? trackBestObj.lapTime : null;
        const card = document.createElement('button');
        card.type = 'button';
        card.dataset.trackId = tr.id;
        card.className = 'track-game-card' + (state.trackId === tr.id ? ' active' : '');
        const lapLabel = isPractice ? '연습장' : `${tr.raceLaps || 2}L`;
        const openLabel = tr.isPointToPoint ? ' · 편도' : '';
        const timeLabel = tr.theme === 'night' ? ' · 야간' : tr.theme === 'sunset' ? ' · 노을' : '';
        const bestLbl = gActiveGrpShort ? `${gActiveGrpShort} BEST` : 'BEST';
        const bestHtml = isPractice
          ? `<div class="track-card-best"><span>자율주행</span><strong>연습장</strong></div>`
          : `<div class="track-card-best"><span>${escapeHtml(bestLbl)} (${tr.raceLaps || 2}L)</span><strong>${escapeHtml(formatTime(best))}</strong></div>`;
        card.innerHTML = `
          <div class="track-card-top">
            <canvas class="track-preview-canvas" width="52" height="34"></canvas>
            <div class="track-card-info">
              <span class="track-badge ${tr.isSkidpad || tr.isOpenArena ? 'skidpad' : ''}">${escapeHtml(tr.badge || 'CIRCUIT')}</span>
              <span class="track-card-title">${escapeHtml(tr.name)}</span>
              <span class="track-card-metrics">${(tr.totalLength / 1000).toFixed(2)}km · ${escapeHtml(lapLabel)}${escapeHtml(openLabel)}${escapeHtml(timeLabel)}</span>
            </div>
          </div>
          ${bestHtml}
        `;
        const previewCanvas = card.querySelector('.track-preview-canvas');
        this.drawTrackPreview(previewCanvas, tr);
        card.addEventListener('click', () => this.cb.onSelectTrack(tr.id));
        this.el.trackList.appendChild(card);
      });
      if (this.el.selectedTrackDesc) {
        const elevText = (activeTrack.elevationSpan || 0) >= 4 ? ` · 고저차 ${activeTrack.elevationSpan}m` : '';
        this.el.selectedTrackDesc.textContent = `${activeTrack.name} — ${activeTrack.subtitle}${elevText}`;
      }

      // Horizontal Game Car Carousel (filtered by class group & induction type)
      const gFilter = state.groupFilter || 'all';
      if (this.el.groupFilterBtns) {
        this.el.groupFilterBtns.forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.group === gFilter);
        });
      }
      if (this.el.indFilterBtns && this.el.indFilterBtns.length) {
        this.el.indFilterBtns.forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.ind === (state.inductionFilter || 'all'));
        });
      }

      this.el.carList.innerHTML = '';
      ApexGP.Cars.list
        .filter((car) => gFilter === 'all' || car.group === gFilter)
        .forEach((car) => {
          const isSelected = state.carId === car.id;
          const accentColor = car.defaultColor;
          const grp = (ApexGP.Cars.groups && ApexGP.Cars.groups[car.group]) || {
            id: 'extreme',
            shortLabel: 'EXT'
          };
          const cpt = (ApexGP.Cars.concepts && ApexGP.Cars.concepts[car.concept]) || {
            id: 'balance',
            shortLabel: '밸런스'
          };
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'game-car-card' + (isSelected ? ' active' : '');
          card.innerHTML = `
            <div class="car-card-accent" style="background:${escapeHtml(safeCssColor(accentColor, '#38bdf8'))}"></div>
            <div class="car-card-thumb">${buildCarThumbSVG(car, accentColor)}</div>
            <div class="car-card-body">
              <div class="card-badges">
                <span class="group-badge ${escapeHtml(grp.id)}">${escapeHtml(grp.shortLabel)}</span>
                <span class="concept-badge ${escapeHtml(cpt.id)}">${escapeHtml(cpt.shortLabel)}</span>
                <span class="card-tag">${escapeHtml(formatDriveLabel(car.drivetrain))}</span>
              </div>
              <div class="car-card-name">${escapeHtml(car.name)}</div>
              <div class="car-card-stats">
                <span>${escapeHtml(car.cylindersLabel || `${car.cylinders}기통`)}</span>
                <span>${car.baseHP} HP · ${car.mass}kg</span>
              </div>
            </div>
          `;
          card.addEventListener('click', () => this.cb.onSelectCar(car.id));
          this.el.carList.appendChild(card);
        });

      // Fixed curated signature factory color badge (paint selection disabled)
      const selCar = ApexGP.Cars.get(state.carId);
      if (this.el.sigColorDot && selCar) {
        this.el.sigColorDot.style.backgroundColor = selCar.defaultColor;
      }
      if (this.el.sigColorName && selCar) {
        this.el.sigColorName.textContent = selCar.colorName || selCar.name;
      }

      // Mode buttons, Laps, AI race & AI simulation options
      this.el.modeBtns.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.mode === state.mode);
      });
      if (this.syncWeatherUI) {
        this.syncWeatherUI(state.weatherPreset || this._weatherPreset || 'track', state.mode);
      }
      const isTA = state.mode === 'time_attack';
      const isFree = state.mode === 'free_drive';
      const officialTaLaps = activeTrack ? (activeTrack.raceLaps || 2) : 2;
      const selLaps = Math.max(1, Number(state.selectedLaps || officialTaLaps));
      if (this.el.taFixedLapsBadge) {
        this.el.taFixedLapsBadge.classList.toggle('hidden', !isTA);
      }
      if (this.el.taFixedLapsVal) {
        this.el.taFixedLapsVal.textContent = `${officialTaLaps} LAP`;
      }
      if (this.el.lapOptionsPanel) {
        this.el.lapOptionsPanel.classList.toggle('hidden', isTA || isFree);
      }
      if (this.el.lapCountVal) {
        this.el.lapCountVal.textContent = `${selLaps} LAP`;
      }
      if (this.el.modeRaceLaps) {
        this.el.modeRaceLaps.textContent = `${selLaps}L · 2~8인`;
      }
      if (this.el.lapPresetBtns) {
        this.el.lapPresetBtns.forEach((btn) => {
          btn.classList.toggle('active', Number(btn.dataset.lapPreset) === selLaps);
        });
      }
      if (this.el.raceOptionsPanel) {
        this.el.raceOptionsPanel.classList.toggle('hidden', state.mode !== 'race');
      }
      if (this.el.aiSimOptionsPanel) {
        this.el.aiSimOptionsPanel.classList.toggle('hidden', state.mode !== 'ai_style_battle');
      }
      this.syncAiSimCollision(!!state.aiSimCollision);
      if (this.el.aiSimRosterList && Array.isArray(state.aiSimRoster)) {
        const roster = state.aiSimRoster;
        if (this.el.aiSimTotalBadge) {
          this.el.aiSimTotalBadge.textContent = `총 ${roster.length}대`;
        }
        if (this.el.aiSimCollisionChk) {
        this.el.aiSimCollisionChk.addEventListener('change', () => {
          if (this.cb.onToggleAiSimCollision) {
            this.cb.onToggleAiSimCollision(this.el.aiSimCollisionChk.checked);
          }
          this.el.aiSimCollisionChk.blur();
        });
      }
      if (this.el.aiSimAddBtn) {
          this.el.aiSimAddBtn.disabled = roster.length >= 6;
        }
        if (this.el.aiSimPresetBtns) {
          this.el.aiSimPresetBtns.forEach((b) => {
            b.classList.toggle('active', b.dataset.simPreset === state.aiSimPresetId);
          });
        }
        const carsList = (ApexGP.Cars && ApexGP.Cars.list) || [];
        const grpShort = { extreme: 'EXT', performance: 'PRF', standard: 'STD' };
        const palette = ['#ef4444', '#38bdf8', '#22c55e', '#f59e0b', '#a855f7', '#ec4899'];

        this.el.aiSimRosterList.innerHTML = roster
          .map((slot, idx) => {
            const cObj = ApexGP.Cars && ApexGP.Cars.get(slot.carId);
            const dotCol = safeCssColor((cObj && cObj.defaultColor) || palette[idx % palette.length], '#38bdf8');
            const carOpts = carsList
              .map(
                (c) =>
                  `<option value="${escapeHtml(c.id)}"${c.id === slot.carId ? ' selected' : ''}>[${escapeHtml(grpShort[c.group] || '')}] ${escapeHtml(c.name)} (${c.baseHP}HP)</option>`
              )
              .join('');
            const styleOpts = [
              ['optimal', '최적(자동)'],
              ['grip', '그립'],
              ['drift', '드리프트'],
              ['hybrid', '혼합']
            ]
              .map(([k, lbl]) => `<option value="${k}"${k === slot.styleMode ? ' selected' : ''}>${lbl}</option>`)
              .join('');
            const diffOpts = [
              ['ace', '에이스 ACE'],
              ['pro', '고급 PRO'],
              ['intermediate', '중급'],
              ['beginner', '초급']
            ]
              .map(([k, lbl]) => `<option value="${k}"${k === slot.difficulty ? ' selected' : ''}>${lbl}</option>`)
              .join('');
            return `
              <div class="sim-roster-row" data-slot-idx="${idx}">
                <span class="sim-slot-dot" style="background:${escapeHtml(dotCol)}">${idx + 1}</span>
                <select class="sim-sel" data-roster-field="carId" data-roster-idx="${idx}" aria-label="차량 선택">${carOpts}</select>
                <select class="sim-sel" data-roster-field="styleMode" data-roster-idx="${idx}" aria-label="주행 스타일">${styleOpts}</select>
                <select class="sim-sel" data-roster-field="difficulty" data-roster-idx="${idx}" aria-label="AI 지능">${diffOpts}</select>
                <button type="button" class="sim-del-btn" data-roster-del="${idx}" ${roster.length <= 1 ? 'disabled' : ''} title="엔트리 삭제">✕</button>
              </div>
            `;
          })
          .join('');

        this.el.aiSimRosterList.querySelectorAll('[data-roster-field]').forEach((sel) => {
          sel.addEventListener('change', () => {
            if (this.cb.onSimRosterUpdate) {
              this.cb.onSimRosterUpdate(Number(sel.dataset.rosterIdx), sel.dataset.rosterField, sel.value);
            }
          });
        });
        this.el.aiSimRosterList.querySelectorAll('[data-roster-del]').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (this.cb.onSimRosterRemove) {
              this.cb.onSimRosterRemove(Number(btn.dataset.rosterDel));
            }
          });
        });
      }
      if (this.el.raceDiffBtns) {
        const diff = state.raceDifficulty || 'intermediate';
        this.el.raceDiffBtns.forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.raceDiff === diff);
        });
      }
      if (this.el.raceGridBtns) {
        const gridSize = String(state.raceGridSize || 4);
        this.el.raceGridBtns.forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.raceGrid === gridSize);
        });
      }
    }

    syncTuningControls(carId, tuning, runtimeMeta) {
      const stats = ApexGP.Cars.computeCarStats(carId, tuning);
      if (this.el.statHp) this.el.statHp.textContent = `${stats.hp} HP`;
      if (this.el.statTopSpeed) this.el.statTopSpeed.textContent = `${stats.topSpeedKmh} km/h`;
      if (this.el.statZeroHundred) this.el.statZeroHundred.textContent = `${stats.zeroToHundred} s`;
      if (this.el.statGripBar) this.el.statGripBar.style.width = `${stats.gripScore}%`;
      if (this.el.statDriftBar) this.el.statDriftBar.style.width = `${stats.driftScore}%`;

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

      const cleanTuning = ApexGP.Cars.sanitizeTuning
        ? ApexGP.Cars.sanitizeTuning(tuning)
        : tuning || {};
      const opts = ApexGP.Cars.tuningOptions || {};

      document.querySelectorAll('[data-tune-opt]').forEach((btn) => {
        const key = btn.dataset.tuneOpt;
        const choice = btn.dataset.tuneChoice;
        btn.classList.toggle('active', cleanTuning[key] === choice);
      });

      document.querySelectorAll('[data-tune-val]').forEach((span) => {
        const key = span.dataset.tuneVal;
        const choice = cleanTuning[key];
        const meta = opts[key] && opts[key][choice];
        span.textContent = meta ? meta.label : String(choice || '');
      });

      document.querySelectorAll('[data-tune-desc]').forEach((el) => {
        const key = el.dataset.tuneDesc;
        const choice = cleanTuning[key];
        const meta = opts[key] && opts[key][choice];
        el.textContent = meta ? meta.desc : '';
      });

      // Highlight matching tuning preset buttons and update compact 1-line summary
      const presetDefs = ApexGP.Cars.presets || {};
      let matchedPreset = null;
      document.querySelectorAll('[data-preset]').forEach((btn) => {
        const pid = btn.dataset.preset;
        const def = presetDefs[pid];
        const target = def && typeof def.apply === 'function' ? def.apply() : null;
        const isMatch = !!(
          target &&
          cleanTuning.ecu === target.ecu &&
          cleanTuning.tire === target.tire &&
          cleanTuning.suspension === target.suspension &&
          cleanTuning.cg === target.cg
        );
        btn.classList.toggle('active', isMatch);
        if (isMatch && !matchedPreset) matchedPreset = pid;
      });

      if (this.el.garageTuneSummary) {
        const ecuLabel = (opts.ecu && opts.ecu[cleanTuning.ecu] && opts.ecu[cleanTuning.ecu].label) || cleanTuning.ecu || '기본';
        const tireLabel = (opts.tire && opts.tire[cleanTuning.tire] && opts.tire[cleanTuning.tire].label) || cleanTuning.tire || '기본';
        const suspLabel = (opts.suspension && opts.suspension[cleanTuning.suspension] && opts.suspension[cleanTuning.suspension].label) || cleanTuning.suspension || '기본';
        const cgLabel = (opts.cg && opts.cg[cleanTuning.cg] && opts.cg[cleanTuning.cg].label) || cleanTuning.cg || '기본';
        const cleanTire = String(tireLabel).replace(/\s*\(.*?\)\s*/g, '');
        this.el.garageTuneSummary.textContent = `${ecuLabel} · ${cleanTire} · ${suspLabel} · ${cgLabel}`;
        this.el.garageTuneSummary.title = this.el.garageTuneSummary.textContent;
      }

      // Populate Live Pit Vehicle Info Panel (T-key modal)
      const pitCar = ApexGP.Cars.get(carId);
      if (pitCar && this.el.pitCarName) {
        const grp = (ApexGP.Cars.groups && ApexGP.Cars.groups[pitCar.group]) || { id: 'extreme', shortLabel: 'EXT' };
        const cpt = (ApexGP.Cars.concepts && ApexGP.Cars.concepts[pitCar.concept]) || { id: 'balance', shortLabel: '밸런스' };
        if (this.el.pitCarThumb) this.el.pitCarThumb.innerHTML = buildCarThumbSVG(pitCar, pitCar.defaultColor);
        if (this.el.pitCarGroup) {
          this.el.pitCarGroup.className = `group-badge ${grp.id}`;
          this.el.pitCarGroup.textContent = grp.shortLabel;
        }
        if (this.el.pitCarConcept) {
          this.el.pitCarConcept.className = `concept-badge ${cpt.id}`;
          this.el.pitCarConcept.textContent = cpt.shortLabel;
        }
        if (this.el.pitCarDrive) this.el.pitCarDrive.textContent = formatDriveLabel(pitCar.drivetrain);
        if (this.el.pitCarInd) {
          this.el.pitCarInd.className = `ind-badge ${pitCar.induction || 'na'}`;
          this.el.pitCarInd.textContent = pitCar.inductionLabel || pitCar.induction;
        }
        this.el.pitCarName.textContent = pitCar.name;
        if (this.el.pitColorDot) this.el.pitColorDot.style.backgroundColor = pitCar.defaultColor;
        if (this.el.pitCarSpecText) {
          this.el.pitCarSpecText.textContent = `${pitCar.engineSpec || pitCar.category}${pitCar.suspensionLabel ? ' · ' + pitCar.suspensionLabel : ''}${pitCar.colorName ? ' · ' + pitCar.colorName : ''}`;
        }
        if (this.el.pitStatHp) this.el.pitStatHp.textContent = `${stats.hp} HP`;
        if (this.el.pitStatTorque) this.el.pitStatTorque.textContent = `${stats.torqueNm} Nm (${stats.torqueKgM} kg·m)`;
        if (this.el.pitStatWeight) this.el.pitStatWeight.textContent = `${stats.weightKg.toLocaleString()} kg`;
        if (this.el.pitStatPw) this.el.pitStatPw.textContent = `${stats.pwRatio} kg/HP`;
        if (this.el.pitStat0100) this.el.pitStat0100.textContent = `${stats.zeroToHundred} s`;
        if (this.el.pitStatTopSpeed) this.el.pitStatTopSpeed.textContent = `${stats.topSpeedKmh} km/h`;
        if (this.el.pitAccelBar) this.el.pitAccelBar.style.width = `${stats.accelScore}%`;
        if (this.el.pitGripBar) this.el.pitGripBar.style.width = `${stats.gripScore}%`;
        if (this.el.pitDriftBar) this.el.pitDriftBar.style.width = `${stats.driftScore}%`;

        const ecuOpt = (opts.ecu && opts.ecu[cleanTuning.ecu]) || { finalDriveDelta: 0 };
        const effFd = Math.max(4, Math.min(98, (pitCar.baseFinalDrive ?? 50) + (ecuOpt.finalDriveDelta || 0)));
        const fdRatio = ApexGP.Cars.computeFinalDriveRatio
          ? ApexGP.Cars.computeFinalDriveRatio(effFd)
          : 5.00 + (2.50 - 5.00) * (effFd / 100);
        const gr = ApexGP.Cars.getGearRatios ? ApexGP.Cars.getGearRatios(pitCar) : [0, 3.35, 2.24, 1.62, 1.24, 0.98, 0.80];
        const maxG = ApexGP.Cars.getMaxGear ? ApexGP.Cars.getMaxGear(pitCar) : (gr.length - 1);
        if (this.el.pitGearTitle) {
          this.el.pitGearTitle.textContent = `⚙️ ${pitCar.transmissionName || maxG + '단'} 기어비 & 종감속`;
        }
        if (this.el.pitFdInfo) {
          this.el.pitFdInfo.textContent = `종감속 ${fdRatio.toFixed(2)}:1 · RED ${stats.redline.toLocaleString()}`;
        }
        if (this.el.pitGearChips) {
          this.el.pitGearChips.style.setProperty('--gear-cols', String(maxG));
          this.el.pitGearChips.classList.toggle('gears-8', maxG >= 8);
          let chipsHtml = '';
          for (let g = 1; g <= maxG; g++) {
            chipsHtml += `<div class="pit-gear-chip"><span>${g}단</span><strong>${Number(gr[g]).toFixed(2)}</strong></div>`;
          }
          this.el.pitGearChips.innerHTML = chipsHtml;
        }
        if (this.el.pitGripRatio) {
          this.el.pitGripRatio.textContent = `${Number(pitCar.baseFrontGrip || 1).toFixed(2)} / ${Number(pitCar.baseRearGrip || 1).toFixed(2)}`;
        }
        if (runtimeMeta) {
          if (this.el.pitTransMode && runtimeMeta.manualGear !== undefined) {
            this.el.pitTransMode.textContent = runtimeMeta.manualGear ? '수동 MT' : '자동 AT';
          }
          if (this.el.pitTcsState && runtimeMeta.tcsEnabled !== undefined) {
            this.el.pitTcsState.textContent = runtimeMeta.tcsEnabled ? 'ON' : 'OFF';
            this.el.pitTcsState.style.color = runtimeMeta.tcsEnabled ? '#34d399' : '#f87171';
          }
        }
      }
    }

    openGarageTuningModal() {
      const modal = this.el.garageTuningModal || document.getElementById('garage-tuning-modal');
      if (!modal) return;
      modal.classList.remove('hidden');
    }

    closeGarageTuningModal() {
      const modal = this.el.garageTuningModal || document.getElementById('garage-tuning-modal');
      if (!modal) return;
      modal.classList.add('hidden');
    }

    isGarageTuningModalOpen() {
      const modal = this.el.garageTuningModal || document.getElementById('garage-tuning-modal');
      return !!(modal && !modal.classList.contains('hidden'));
    }

    setScreen(screen) {
      if (this.el.titleScreen) {
        this.el.titleScreen.classList.toggle('hidden', screen !== 'title');
      }
      if (screen !== 'title') {
        if (this.closeTitleCarModal) this.closeTitleCarModal();
        if (this.closeTitleMapPanel) this.closeTitleMapPanel();
      }
      this.el.garageOverlay.classList.toggle('hidden', screen !== 'garage');
      if (screen !== 'garage') {
        this.closeGarageTuningModal();
      }
      this.el.raceHud.classList.toggle('hidden', screen === 'title' || screen === 'garage');
      if (this.el.pitModal) this.el.pitModal.classList.toggle('hidden', screen !== 'pit');
      this.el.finishModal.classList.toggle('hidden', screen !== 'finish');
      if (screen === 'title' || screen === 'garage' || screen === 'pit' || screen === 'finish') {
        this.showCountdown(null);
        this.updateGhostBanner(0);
      }
      if (screen === 'title' || screen === 'garage') {
        if (this.hudEditMode) this.toggleHudEditMode(false, true);
        this.hideLapBanner();
        if (this.toggleRaceUiHidden) this.toggleRaceUiHidden(false);
        this.updateMpSpectateBar(false);
        const qcBar = this.el.hudMpChatBar || document.getElementById('hud-mp-chat-bar');
        if (qcBar) qcBar.classList.add('hidden');
      }
      if (screen !== 'title' && screen !== 'garage') {
        this.applyAllHudLayouts();
      }
    }

    hideLapBanner() {
      this.lapBannerTimer = 0;
      if (this.el.lapBanner) {
        this.el.lapBanner.classList.add('hidden');
      }
    }

    showLapBanner(info) {
      if (!this.el.lapBanner || !info) return;
      const isBest = !!info.isNewBest;
      const isFinish = !!info.isFinish;
      const isFinalLap = !isFinish && info.totalLaps && info.lapNumber + 1 === info.totalLaps;

      const isTrackRec = !!info.isNewTrackBest;
      const isCarRec = !!info.isNewCarBest;
      let tagText = `LAP ${info.lapNumber} COMPLETE`;
      if (isFinish) {
        tagText = isTrackRec ? '👑 FINISH · 서킷 전체 1위 갱신!' : isCarRec ? '🏆 FINISH · 차량 신기록!' : `FINISH · LAP ${info.lapNumber}`;
      } else if (isTrackRec) {
        tagText = `👑 서킷 전체 1위 갱신! · LAP ${info.lapNumber}`;
      } else if (isCarRec) {
        tagText = `🏆 차량 신기록! · LAP ${info.lapNumber}`;
      } else if (isBest && isFinalLap) {
        tagText = 'NEW BEST · FINAL LAP!';
      } else if (isBest) {
        tagText = `NEW BEST LAP · LAP ${info.lapNumber}`;
      } else if (isFinalLap) {
        tagText = 'FINAL LAP!';
      }

      let subText = '';
      if (info.prevBest !== null && info.prevBest !== undefined) {
        const delta = info.lapTime - info.prevBest;
        const sign = delta <= 0 ? '-' : '+';
        subText = `BEST ${formatTime(info.bestLap)} (${sign}${Math.abs(delta).toFixed(3)}s)`;
      } else if (info.bestLap !== null && info.bestLap !== undefined) {
        subText = `FIRST RECORDED LAP · BEST ${formatTime(info.bestLap)}`;
      }

      this.el.lapBannerTag.textContent = tagText;
      this.el.lapBannerTime.textContent = formatTime(info.lapTime);
      this.el.lapBannerSub.textContent = subText;
      this.el.lapBanner.classList.toggle('is-best', isBest);
      this.el.lapBanner.classList.toggle('is-final', !isBest && (isFinalLap || isFinish));
      if (this.el.lapBannerActions) {
        this.el.lapBannerActions.classList.toggle('hidden', !info.showResultBtn);
      }
      this.el.lapBanner.classList.remove('hidden');
      const savedLapCfg = this.hudLayout && this.hudLayout.lap_banner;
      if (savedLapCfg && isFinite(savedLapCfg.left) && isFinite(savedLapCfg.top)) {
        const clampedLap = this.clampWidgetRect(this.el.lapBanner, savedLapCfg.left, savedLapCfg.top, savedLapCfg.scale || 1);
        this.hudLayout.lap_banner = clampedLap;
        this.applyWidgetLayout(this.el.lapBanner, clampedLap);
      }
      this.lapBannerTimer = info.showResultBtn ? 4.8 : 3.0;
    }

    showCountdown(text) {
      if (!text) {
        this.el.countdown.classList.add('hidden');
        return;
      }
      this.el.countdown.textContent = text;
      this.el.countdown.classList.remove('hidden');
    }

    updateGhostBanner(remainingSec) {
      if (!this.el.ghostBanner) return;
      if (!remainingSec || remainingSec <= 0) {
        this.el.ghostBanner.classList.add('hidden');
        return;
      }
      const secInt = Math.max(1, Math.ceil(remainingSec));
      if (this.el.ghostBannerSec) {
        this.el.ghostBannerSec.textContent = String(secInt);
      } else {
        this.el.ghostBanner.textContent = `👻 고스팅 적용중 ${secInt}`;
      }
      this.el.ghostBanner.classList.remove('hidden');
    }

    showToast(msg, duration) {
      if (!this.el.toast) return;
      this.el.toast.textContent = msg;
      this.el.toast.classList.remove('hidden');
      this.toastTimer = duration || 2.2;
      const saved = this.hudLayout && this.hudLayout.hud_toast;
      if (saved && isFinite(saved.left) && isFinite(saved.top)) {
        const clamped = this.clampWidgetRect(this.el.toast, saved.left, saved.top, saved.scale || 1);
        this.applyWidgetLayout(this.el.toast, clamped);
      }
    }

    showFinish(summary) {
      this._lastFinishSummary = summary;
      if (this.el.finishCard) this.el.finishCard.classList.remove('finish-wide');
      if (this.el.finishSimHeader) this.el.finishSimHeader.classList.add('hidden');
      if (this.el.finishBroadcastBody) this.el.finishBroadcastBody.classList.remove('hidden');
      if (this.el.finishReportWrap) {
        this.el.finishReportWrap.classList.add('hidden');
        this.el.finishReportWrap.innerHTML = '';
      }

      const isRace = summary.mode === 'race';
      const isTA = summary.mode === 'time_attack';
      const diffMeta =
        summary.difficulty && ApexGP.AI && ApexGP.AI.RACE_DIFFICULTIES
          ? ApexGP.AI.RACE_DIFFICULTIES[summary.difficulty]
          : null;
      const diffTxt = diffMeta ? ` · ${diffMeta.label}` : '';
      const rankNum = isRace ? (summary.position || 1) : (summary.groupRank || 1);

      if (this.el.finishRankBig) this.el.finishRankBig.textContent = String(rankNum);
      if (this.el.finishRankUnit) this.el.finishRankUnit.textContent = isRace ? '등' : '위';
      if (this.el.finishModeBadge) {
        if (isRace) {
          const lapSuffix = summary.isPointToPoint
            ? ' · STAGE CLEAR'
            : (summary.targetLaps || summary.lapsCompleted)
              ? ` · ${summary.targetLaps || summary.lapsCompleted} LAP`
              : '';
          this.el.finishModeBadge.textContent = `AI RACE${diffTxt} · ${summary.position || 1}/${summary.totalCars || 4}${lapSuffix}`;
        } else {
          const grpMap = { extreme: '익스트림', performance: '퍼포먼스', standard: '스탠다드' };
          const grpLbl = grpMap[summary.carGroup] || '그룹';
          const lapLbl = summary.isPointToPoint
            ? 'STAGE CLEAR'
            : `${summary.targetLaps || summary.lapsCompleted || summary.lapNumber || 1} LAP`;
          this.el.finishModeBadge.textContent = `TIME ATTACK · ${grpLbl} ${rankNum}/${summary.groupTotal || 1} · ${lapLbl}`;
        }
      }
      if (this.el.finishCarPill) this.el.finishCarPill.textContent = summary.carName || 'APEX';
      if (this.el.finishTrackName) this.el.finishTrackName.textContent = summary.trackName || 'APEX GP 서킷';

      if (this.el.finishContinueBtn) {
        const showCont = isTA && !!summary.canContinue;
        this.el.finishContinueBtn.classList.toggle('hidden', !showCont);
        if (showCont) {
          this.el.finishContinueBtn.textContent = summary.isPointToPoint ? '▶ 다음 어택 시작' : '▶ 계속 달리기';
        }
      }
      if (this.el.finishTaAutoWrap) {
        this.el.finishTaAutoWrap.classList.toggle('hidden', !isTA || !!summary.isPointToPoint || !summary.canContinue);
      }
      if (this.el.finishTaAutoCheck && isTA) {
        this.el.finishTaAutoCheck.checked = summary.taAutoResult !== false;
      }

      const mainTime = summary.displayTime || summary.totalTime || summary.bestLap;
      if (this.el.finishMainTime) this.el.finishMainTime.textContent = formatTime(mainTime);
      const finishCarDef =
        summary.carId && ApexGP.Cars && typeof ApexGP.Cars.get === 'function'
          ? ApexGP.Cars.get(summary.carId)
          : null;
      const finGrpRaw = summary.carGroup || (finishCarDef && finishCarDef.group) || '';
      const finGrpShort =
        finGrpRaw === 'standard' ? 'STD' : finGrpRaw === 'performance' ? 'PERF' : finGrpRaw === 'extreme' ? 'EXT' : '';
      const trackBestLblEl = document.querySelector('#finish-modal .fin-ribbon.track-best .fin-rib-lbl');
      if (trackBestLblEl) {
        trackBestLblEl.textContent = finGrpShort ? `역대 최고 · ${finGrpShort}` : '역대 최고';
      }
      if (this.el.finishTrackBest) {
        this.el.finishTrackBest.textContent =
          summary.trackBest !== null && summary.trackBest !== undefined
            ? formatTime(summary.trackBest)
            : formatTime(mainTime);
      }
      if (this.el.finishTrackNew) this.el.finishTrackNew.classList.toggle('hidden', !summary.isNewTrackBest);
      if (this.el.finishCarBest) {
        this.el.finishCarBest.textContent =
          summary.carBest !== null && summary.carBest !== undefined
            ? formatTime(summary.carBest)
            : formatTime(mainTime);
      }
      if (this.el.finishCarNew) this.el.finishCarNew.classList.toggle('hidden', !summary.isNewCarBest);

      const grade = summary.grade || 'A';
      if (this.el.finishGradeLetter) this.el.finishGradeLetter.textContent = grade;
      if (this.el.finishGradeLaurel) {
        this.el.finishGradeLaurel.className = `fin-laurel grade-${grade}`;
      }
      if (this.el.finishBadgesCol) {
        const badges = Array.isArray(summary.badges) && summary.badges.length > 0
          ? summary.badges
          : [{ label: '완주 성공', tier: 'gold' }];
        this.el.finishBadgesCol.innerHTML = badges
          .map((b) => `<span class="fin-title-ribbon ${escapeHtml(b.tier || 'gold')}">${escapeHtml(b.label)}</span>`)
          .join('');
      }

      if (this.el.finishPos) {
        this.el.finishPos.textContent = isRace ? `${summary.position}위 / ${summary.totalCars || 4}대` : 'TIME ATTACK';
      }
      if (this.el.finishTotal) this.el.finishTotal.textContent = formatTime(summary.totalTime);
      if (this.el.finishBest) this.el.finishBest.textContent = formatTime(summary.bestLap);
      if (this.el.finishTopSpeed) this.el.finishTopSpeed.textContent = `${Math.round(summary.topSpeedKmh || 0)} km/h`;

      if (this.el.finishRetryBtn) {
        this.el.finishRetryBtn.classList.remove('hidden');
        this.el.finishRetryBtn.textContent = '다시 달리기';
      }
      if (this.el.finishGarageBtn) {
        this.el.finishGarageBtn.textContent = '차고로 이동';
      }
      const specBtnSingle = this.el.finishMpSpectateBtn || document.getElementById('finish-mp-spectate-btn');
      if (specBtnSingle) {
        this.el.finishMpSpectateBtn = specBtnSingle;
        specBtnSingle.classList.add('hidden');
      }

      this.setScreen('finish');
    }

    showSimReport(report) {
      if (!report) return;
      if (this.el.finishCard) this.el.finishCard.classList.add('finish-wide');
      if (this.el.finishSimHeader) this.el.finishSimHeader.classList.remove('hidden');
      if (this.el.finishBroadcastBody) this.el.finishBroadcastBody.classList.add('hidden');
      if (this.el.finishContinueBtn) this.el.finishContinueBtn.classList.add('hidden');
      if (this.el.finishTaAutoWrap) this.el.finishTaAutoWrap.classList.add('hidden');
      const specBtnSim = this.el.finishMpSpectateBtn || document.getElementById('finish-mp-spectate-btn');
      if (specBtnSim) {
        this.el.finishMpSpectateBtn = specBtnSim;
        specBtnSim.classList.add('hidden');
      }
      if (this.el.finishRetryBtn) {
        this.el.finishRetryBtn.classList.remove('hidden');
        this.el.finishRetryBtn.textContent = '다시 달리기';
      }
      if (this.el.finishGarageBtn) {
        this.el.finishGarageBtn.textContent = '차고로 이동';
      }
      this.el.finishTitle.textContent = `AI 시뮬레이션 최종 결과 (${report.trackName} · ${report.totalLaps}L)`;
      if (this.el.finishReportWrap) {
        const rowsHtml = (report.rows || [])
          .map((r) => {
            const reqSt = r.requestedStyle || r.styleMode;
            const styleLabel =
              reqSt === 'optimal'
                ? `최적(${r.styleMode === 'hybrid' ? '혼합' : '그립'})`
                : r.styleMode === 'drift'
                  ? '드리프트'
                  : r.styleMode === 'hybrid'
                    ? '혼합주행'
                    : '그립';
            const styleCls =
              reqSt === 'optimal' ? 'optimal' : r.styleMode === 'drift' ? 'drift' : r.styleMode === 'hybrid' ? 'hybrid' : 'grip';
            const diffId = r.difficultyId || 'pro';
            const diffLbl = diffId === 'beginner' ? '초급' : diffId === 'intermediate' ? '중급' : 'PRO';
            const dtTag = r.drivetrain ? ` <span style="opacity:0.65;font-size:10px;">(${escapeHtml(r.drivetrain)})</span>` : '';
            const gapStr = r.rank === 1 ? 'WINNER' : `+${(r.gapSec || 0).toFixed(2)}s`;
            const timeStr = r.finished ? formatTime(r.totalTime) : `${r.lapsDone}/${report.totalLaps}L 진행`;
            return `
              <tr class="${r.rank === 1 ? 'winner-row' : ''}">
                <td><strong>${escapeHtml(r.rank)}위</strong></td>
                <td><span class="standing-dot" style="display:inline-block;margin-right:5px;background:${escapeHtml(safeCssColor(r.color, '#38bdf8'))}"></span>${escapeHtml(r.name)}${dtTag}</td>
                <td><span class="rep-style-tag ${escapeHtml(styleCls)}">${escapeHtml(styleLabel)}</span></td>
                <td><span class="rep-diff-tag ${escapeHtml(diffId)}">${escapeHtml(diffLbl)}</span></td>
                <td><strong>${escapeHtml(timeStr)}</strong></td>
                <td>${escapeHtml(gapStr)}</td>
                <td>${escapeHtml(formatTime(r.bestLap))}</td>
                <td>${Number(r.avgSpeedKmh || 0).toFixed(1)} km/h</td>
                <td>${escapeHtml(r.wallHits)}</td>
              </tr>
            `;
          })
          .join('');
        this.el.finishReportWrap.innerHTML = `
          <table class="finish-report-table">
            <thead>
              <tr>
                <th>순위</th>
                <th>차량 / 엔트리</th>
                <th>주행 스타일</th>
                <th>지능</th>
                <th>완주 / 진행</th>
                <th>1위 격차</th>
                <th>베스트 랩</th>
                <th>평균 속도</th>
                <th>벽 충돌</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        `;
        this.el.finishReportWrap.classList.remove('hidden');
      }
      this.setScreen('finish');
    }

    showMultiplayerFinish(report) {
      if (!report) return;
      if (this.el.finishCard) this.el.finishCard.classList.add('finish-wide');
      if (this.el.finishSimHeader) this.el.finishSimHeader.classList.remove('hidden');
      if (this.el.finishBroadcastBody) this.el.finishBroadcastBody.classList.add('hidden');
      if (this.el.finishContinueBtn) this.el.finishContinueBtn.classList.add('hidden');
      if (this.el.finishTaAutoWrap) this.el.finishTaAutoWrap.classList.add('hidden');

      if (this.el.finishTitle) {
        this.el.finishTitle.textContent = `🌐 멀티플레이 레이스 결과 (${report.trackName || ''} · ${report.totalLaps || 3}L)`;
      }
      if (this.el.finishReportWrap) {
        const rowsHtml = (report.rows || [])
          .map((r) => {
            const badgeHtml = r.isAi
              ? ' <span class="mp-badge ai">AI</span>'
              : r.isHost
                ? ' <span class="mp-badge host">HOST</span>'
                : '';
            const meTag = r.isLocal ? ' (나)' : '';
            const timeStr = r.finished
              ? formatTime(r.finishTime)
              : `주행중 (${r.lapsCompleted || 0}/${report.totalLaps || 3}L)`;
            const bestStr = r.bestLap ? formatTime(r.bestLap) : '--:--.---';
            return `
              <tr class="${r.rank === 1 ? 'winner-row' : ''}">
                <td><strong>${escapeHtml(r.rank)}위</strong></td>
                <td><span class="standing-dot" style="display:inline-block;margin-right:6px;background:${escapeHtml(safeCssColor(r.color, '#38bdf8'))}"></span>${escapeHtml(r.name)}${meTag}${badgeHtml}</td>
                <td>${escapeHtml(r.carName || '')}</td>
                <td><strong>${escapeHtml(timeStr)}</strong></td>
                <td>${escapeHtml(bestStr)}</td>
              </tr>
            `;
          })
          .join('');
        this.el.finishReportWrap.innerHTML = `
          <table class="finish-report-table">
            <thead>
              <tr>
                <th>순위</th>
                <th>드라이버</th>
                <th>차량</th>
                <th>완주 기록</th>
                <th>베스트 랩</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        `;
        this.el.finishReportWrap.classList.remove('hidden');
      }

      if (this.el.finishRetryBtn) {
        this.el.finishRetryBtn.classList.remove('hidden');
        this.el.finishRetryBtn.textContent = report.isHost ? '🏠 전원 로비로 소환' : '⏳ 호스트 로비 소환 대기';
      }
      if (this.el.finishGarageBtn) {
        this.el.finishGarageBtn.textContent = report.isHost ? '🚪 방 닫고 나가기' : '🚪 방 나가기';
      }
      const specBtnMp = this.el.finishMpSpectateBtn || document.getElementById('finish-mp-spectate-btn');
      if (specBtnMp) {
        this.el.finishMpSpectateBtn = specBtnMp;
        const canSpectate = !report.isTimeAttack && report.mode !== 'time_attack';
        specBtnMp.classList.toggle('hidden', !canSpectate);
      }

      this.setScreen('finish');
    }

    _populateRecordSelects() {
      const tracks = (ApexGP.Tracks && ApexGP.Tracks.getCircuitTracks)
        ? ApexGP.Tracks.getCircuitTracks()
        : ((ApexGP.Tracks && ApexGP.Tracks.list) || []);
      const cars = (ApexGP.Cars && ApexGP.Cars.list) || [];
      if (ApexGP.Tracks && ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(this.recState.trackId)) {
        this.recState.trackId = 'apex_gp';
      }
      if (ApexGP.Tracks && ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(this.recState.vsTrackId)) {
        this.recState.vsTrackId = 'apex_gp';
      }
      const fillSel = (sel, items, curVal, lblFn) => {
        if (!sel) return;
        sel.innerHTML = items.map((it) => `<option value="${escapeHtml(it.id)}">${escapeHtml(lblFn(it))}</option>`).join('');
        if (curVal && items.some((it) => it.id === curVal)) sel.value = curVal;
      };
      fillSel(this.el.recTrackSelect, tracks, this.recState.trackId, (t) => `${t.name} (${(t.totalLength / 1000).toFixed(2)}km)`);
      fillSel(this.el.recVsTrack, tracks, this.recState.vsTrackId, (t) => t.name);
      fillSel(this.el.recVsCarA, cars, this.recState.vsCarA, (c) => `${c.name} (${c.drivetrain})`);
      fillSel(this.el.recVsCarB, cars, this.recState.vsCarB, (c) => `${c.name} (${c.drivetrain})`);
    }

    renderRecordsModal() {
      if (!ApexGP.Records) return;
      let tab = this.recState.tab || 'leaderboard';
      if (this.recState.fromDriving && tab === 'compare') {
        tab = 'profile';
        this.recState.tab = 'profile';
      }
      if (this.el.recMainTabs) {
        this.el.recMainTabs.forEach((b) => b.classList.toggle('active', b.dataset.recTab === tab));
      }
      if (this.el.recPaneLeaderboard) this.el.recPaneLeaderboard.classList.toggle('active', tab === 'leaderboard');
      if (this.el.recPaneTuning) this.el.recPaneTuning.classList.toggle('active', tab === 'tuning');
      if (this.el.recPaneProfile) this.el.recPaneProfile.classList.toggle('active', tab === 'profile');
      if (this.el.recPaneCompare) this.el.recPaneCompare.classList.toggle('active', tab === 'compare');
      if (this.el.recDataTools) this.el.recDataTools.classList.toggle('hidden', tab === 'tuning');

      if (tab === 'tuning') {
        if (this.el.recModalHeading) this.el.recModalHeading.textContent = '차량 정보 · 피트 튜닝';
        if (this.cb.onSyncTuningView) this.cb.onSyncTuningView();
      } else if (tab === 'leaderboard') {
        this.renderRecordsLeaderboard(false);
      } else if (tab === 'profile') {
        this.renderRecordsProfile();
      } else {
        this.renderRecordsCompare();
      }
    }

    _updateRecThisBar(tagText, carObj, timeSec, subText) {
      if (!this.el.recCurrentRunBar) return;
      const show = !!(carObj && isFinite(timeSec) && timeSec > 0);
      this.el.recCurrentRunBar.classList.toggle('hidden', !show);
      if (!show) return;
      const tagEl = this.el.recCurrentRunBar.querySelector('.rec-this-tag');
      if (tagEl) tagEl.textContent = tagText || '이번';
      if (this.el.recThisGroup) {
        this.el.recThisGroup.textContent = subText || `${(carObj.group || '').toUpperCase()} · ${carObj.drivetrain}`;
      }
      if (this.el.recThisCar) this.el.recThisCar.textContent = carObj.name;
      if (this.el.recThisTime) this.el.recThisTime.textContent = formatTime(timeSec);
      if (this.el.recThisThumb) {
        this.el.recThisThumb.innerHTML = buildCarThumbSVG(carObj, carObj.defaultColor);
      }
    }

    _renderRecThisFromLastRun(lastRun, trackId, fallbackLaps) {
      if (!(lastRun && lastRun.trackId === trackId && ApexGP.Cars)) {
        if (this.el.recCurrentRunBar) this.el.recCurrentRunBar.classList.add('hidden');
        return;
      }
      const carObj = ApexGP.Cars.get(lastRun.carId);
      const isTA = lastRun.mode === 'time_attack';
      const isRace = lastRun.mode === 'race';
      const displayTime =
        (isTA || isRace) && isFinite(lastRun.totalTime) && lastRun.totalTime > 0
          ? lastRun.totalTime
          : lastRun.lapTime;
      const baseSub = carObj ? `${(carObj.group || '').toUpperCase()} · ${carObj.drivetrain}` : '';
      const subText = (isTA || isRace)
        ? `${baseSub} · ${Number(lastRun.targetLaps || fallbackLaps || 2)} LAP`
        : baseSub;
      this._updateRecThisBar('이번', carObj, displayTime, subText);
    }

    renderRecordsLeaderboard(forceRefresh) {
      if (!ApexGP.Records || !this.el.recLbList) return;
      if (ApexGP.Tracks && ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(this.recState.trackId)) {
        this.recState.trackId = 'apex_gp';
      }
      const trackId = this.recState.trackId;
      const group = this.recState.group || 'all';
      const scope = this.recState.lbScope === 'local' ? 'local' : 'global';
      const track = ApexGP.Tracks && ApexGP.Tracks.get(trackId);
      const officialLaps = (track && track.raceLaps) || 2;
      const curState = this._lastUiState || this._lastTitleState || {};
      const activeCarId = curState.carId || null;
      const adminPin = this._getAdminPin ? this._getAdminPin() : '';
      const adminOn = !!(this.recState.adminMode && adminPin);

      if (this.el.recAdminBtn) {
        this.el.recAdminBtn.classList.toggle('active', adminOn);
        this.el.recAdminBtn.textContent = adminOn ? '🛡️ 관리자 ON (끄기)' : '🛡️ 관리자기록';
      }
      if (this.el.recAdminClearTrackBtn) {
        this.el.recAdminClearTrackBtn.classList.toggle('hidden', !(adminOn && scope === 'global'));
      }

      if (this.el.recModalHeading && track) {
        this.el.recModalHeading.textContent = `${track.name}${scope === 'global' ? ' · 글로벌' : ''}`;
      }
      if (this.el.recTrackSelect && this.el.recTrackSelect.value !== trackId) {
        this.el.recTrackSelect.value = trackId;
      }
      if (this.el.recGroupTabs) {
        this.el.recGroupTabs.forEach((b) => b.classList.toggle('active', b.dataset.recGroup === group));
      }
      if (this.el.recScopeBtns) {
        this.el.recScopeBtns.forEach((b) => b.classList.toggle('active', b.dataset.recScope === scope));
      }
      if (this.syncDriverNicknameUI) this.syncDriverNicknameUI();

      if (scope === 'global' && ApexGP.Leaderboard && ApexGP.Leaderboard.fetchTrackLeaderboard) {
        const reqSeq = (this.recState._lbReqSeq = (this.recState._lbReqSeq || 0) + 1);
        const grpTxt = group === 'all' ? '전체' : group === 'extreme' ? '익스트림' : group === 'performance' ? '퍼포먼스' : '스탠다드';
        this.el.recLbList.innerHTML = `<div class="rec-lb-empty">🌐 글로벌 랭킹 불러오는 중...</div>`;

        ApexGP.Leaderboard.fetchTrackLeaderboard(trackId, group, !!forceRefresh).then((res) => {
          if (reqSeq !== this.recState._lbReqSeq) return;
          if (this.recState.tab !== 'leaderboard' || this.recState.lbScope !== 'global') return;
          if (!res || !res.ok) {
            this.el.recLbList.innerHTML = `
              <div class="rec-lb-empty">
                ⚠️ 글로벌 랭킹 서버에 연결할 수 없습니다.<br />
                <span style="font-size:11.5px;opacity:0.8;">(${this._escapeHtml((res && res.error) || 'offline')})</span><br />
                <button type="button" class="rec-offline-btn" data-switch-local>👤 내 기록 보기</button>
              </div>
            `;
            const sw = this.el.recLbList.querySelector('[data-switch-local]');
            if (sw) {
              sw.addEventListener('click', () => {
                this.recState.lbScope = 'local';
                this.renderRecordsLeaderboard(false);
              });
            }
            this._renderRecThisFromLastRun(ApexGP.Records.getLastRun(), trackId, officialLaps);
            return;
          }

          const entries = res.entries || [];
          if (entries.length === 0) {
            this.el.recLbList.innerHTML = `
              <div class="rec-lb-empty">
                🏁 <b>${this._escapeHtml(track ? track.name : trackId)}</b> (${grpTxt})에 아직 글로벌 기록이 없습니다.<br />
                타임어택(서버기록측정) 공식 ${officialLaps}LAP 완주 시 자동으로 서버에 등록됩니다!
              </div>
            `;
          } else {
            const grpLblMap = { extreme: 'EXTREME', performance: 'PERFORMANCE', standard: 'STANDARD' };
            this.el.recLbList.innerHTML = entries
              .map((r) => {
                const car = ApexGP.Cars ? ApexGP.Cars.get(r.carId) : null;
                if (!car) return '';
                const rowKey = `${r.playerTag || r.nickname}|${r.carId}|${r.rank}`;
                const isExp = this.recState.expandedGlobalKey === rowKey;
                const rCls = r.rank === 1 ? 'r1' : r.rank === 2 ? 'r2' : r.rank === 3 ? 'r3' : '';
                const secs = Array.isArray(r.sectors) ? r.sectors : [null, null, null];
                const s1 = secs[0] ? formatTime(secs[0]) : '--';
                const s2 = secs[1] ? formatTime(secs[1]) : '--';
                const s3 = secs[2] ? formatTime(secs[2]) : '--';
                const setup = r.setup || {};
                const setupStr = [setup.ecu || 'stock', setup.tire || 'stock', setup.manualGear ? 'MT' : 'AT', setup.tcsEnabled === false ? 'TCS OFF' : 'TCS ON'].join(' · ');
                const gapHtml = r.rank === 1 ? '<span class="rec-gap-txt leader">LEADER</span>' : `<span class="rec-gap-txt">+${Number(r.gapSec || 0).toFixed(3)}s</span>`;
                const platLbl = r.platform === 'mobile' ? 'MOBILE' : 'PC';
                const lapsBadge = Number(r.targetLaps || officialLaps || 2);
                const hits = Number.isFinite(Number(r.collisionHits))
                  ? Number(r.collisionHits)
                  : ((Number(r.wallHits) || 0) + (Number(r.carHits) || 0));
                const colGrade = r.collisionGrade || (ApexGP.Records && ApexGP.Records.computeCollisionGrade ? ApexGP.Records.computeCollisionGrade(hits) : 'S');
                const dateCompact = formatRecordDate(r.updatedAt, true);
                const dateFull = formatRecordDate(r.updatedAt, false);
                const dateBadgeHtml = dateCompact ? `<span class="rec-date-tag">${escapeHtml(dateCompact)}</span>` : '';
                const dateDetailHtml = dateFull ? `<span>기록일시 <b>${escapeHtml(dateFull)}</b></span>` : '';
                const adminDelHtml = adminOn
                  ? `<button type="button" class="rec-row-admin-del" data-glb-admin-del="${escapeHtml(r.carId)}" data-glb-admin-tag="${escapeHtml(r.playerTag || '')}" data-glb-admin-nick="${escapeHtml(r.nickname || 'DRIVER')}">🗑️ 삭제</button>`
                  : '';
                return `
                  <div class="rec-lb-item${r.isMe ? ' is-current' : ''}${isExp ? ' expanded' : ''}" data-glb-key="${escapeHtml(rowKey)}">
                    <div class="rec-lb-row${adminOn ? ' has-admin-del' : ''}" data-glb-toggle="${escapeHtml(rowKey)}">
                      <div class="rec-rank-block ${rCls}">${escapeHtml(r.rank)}</div>
                      <div class="rec-car-info">
                        <div class="rec-driver-row">
                          <span class="rec-driver-name">${escapeHtml(r.nickname || 'DRIVER')}</span>
                          ${r.isMe ? '<span class="rec-me-tag">ME</span>' : ''}
                          <span class="rec-plat-tag ${r.platform === 'mobile' ? 'mobile' : 'pc'}">${platLbl}</span>
                          <span class="rec-lap-tag">${lapsBadge} LAP</span>
                        </div>
                        <div class="rec-car-sub">
                          <span>${escapeHtml(car.name)} · ${escapeHtml(grpLblMap[car.group] || '')} · ${escapeHtml(car.drivetrain)}</span>
                          ${dateBadgeHtml}
                        </div>
                      </div>
                      <div class="rec-time-col">
                        <div class="rec-time-pill">${escapeHtml(formatTime(r.lapTime))}</div>
                        ${gapHtml}
                      </div>
                      <div class="rec-car-thumb">${buildCarThumbSVG(car, car.defaultColor)}</div>
                      ${adminDelHtml}
                    </div>
                    <div class="rec-lb-detail">
                      <div class="rec-detail-metrics">
                        ${dateDetailHtml}
                        <span>충돌 등급 <b class="rec-col-grade grade-${escapeHtml(colGrade)}">${escapeHtml(colGrade)} (${hits}회)</b></span>
                        <span>S1 <b>${escapeHtml(s1)}</b></span>
                        <span>S2 <b>${escapeHtml(s2)}</b></span>
                        <span>S3 <b>${escapeHtml(s3)}</b></span>
                        <span>최고속 <b>${Number(r.topSpeedKmh) || 0}km/h</b></span>
                        <span>셋업 <b>${escapeHtml(setupStr)}</b></span>
                      </div>
                      <div class="rec-detail-actions">
                        <button type="button" class="rec-mini-btn" data-lb-challenge="${escapeHtml(r.carId)}">▶ 이 차량으로 도전</button>
                      </div>
                    </div>
                  </div>
                `;
              })
              .join('');

            this.el.recLbList.querySelectorAll('[data-glb-toggle]').forEach((el) => {
              el.addEventListener('click', () => {
                const k = el.dataset.glbToggle;
                this.recState.expandedGlobalKey = this.recState.expandedGlobalKey === k ? null : k;
                this.renderRecordsLeaderboard(false);
              });
            });
            this.el.recLbList.querySelectorAll('[data-lb-challenge]').forEach((btn) => {
              btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const cid = btn.dataset.lbChallenge;
                this.closeRecordsModal(true);
                if (this.cb.onSelectTrackAndCar) {
                  this.cb.onSelectTrackAndCar(trackId, cid, true);
                }
              });
            });
            this.el.recLbList.querySelectorAll('[data-glb-admin-del]').forEach((btn) => {
              btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const pin = this._getAdminPin ? this._getAdminPin() : '';
                if (!pin || !ApexGP.Leaderboard || !ApexGP.Leaderboard.adminDeleteRecord) return;
                const carId = btn.dataset.glbAdminDel;
                const playerTag = btn.dataset.glbAdminTag;
                const nick = btn.dataset.glbAdminNick || 'DRIVER';
                if (!confirm(`[${nick}]님의 이 기록을 글로벌 서버에서 삭제할까요?`)) return;
                btn.disabled = true;
                ApexGP.Leaderboard.adminDeleteRecord(pin, trackId, carId, playerTag).then((delRes) => {
                  if (delRes && delRes.ok) {
                    this.showToast('🗑️ 서버 기록 삭제 완료');
                    this.renderRecordsLeaderboard(true);
                  } else if (delRes && delRes.error === 'invalid_passcode') {
                    if (this._clearAdminMode) this._clearAdminMode();
                    this.showToast('⚠️ 관리자 인증이 만료되었습니다');
                    this.renderRecordsLeaderboard(false);
                  } else {
                    btn.disabled = false;
                    this.showToast(`⚠️ 삭제 실패 (${(delRes && delRes.error) || 'error'})`);
                  }
                });
              });
            });
          }

          if (res.myBest && ApexGP.Cars) {
            const myCar = ApexGP.Cars.get(res.myBest.carId);
            const myHits = Number.isFinite(Number(res.myBest.collisionHits))
              ? Number(res.myBest.collisionHits)
              : ((Number(res.myBest.wallHits) || 0) + (Number(res.myBest.carHits) || 0));
            const myGrade = res.myBest.collisionGrade || (ApexGP.Records && ApexGP.Records.computeCollisionGrade ? ApexGP.Records.computeCollisionGrade(myHits) : 'S');
            this._updateRecThisBar(
              `내 #${res.myBest.rank}`,
              myCar,
              res.myBest.lapTime,
              `${res.myBest.nickname} · ${(myCar && myCar.group ? myCar.group.toUpperCase() : '')} · ${res.myBest.targetLaps || officialLaps}L · 등급 ${myGrade}`
            );
          } else {
            this._renderRecThisFromLastRun(ApexGP.Records.getLastRun(), trackId, officialLaps);
          }
        });
        return;
      }

      // Local personal records view
      this.recState._lbReqSeq = (this.recState._lbReqSeq || 0) + 1;
      const rows = ApexGP.Records.getTrackLeaderboard(trackId, group);
      if (rows.length === 0) {
        const grpTxt = group === 'all' ? '이 서킷' : group === 'extreme' ? '익스트림 그룹' : group === 'performance' ? '퍼포먼스 그룹' : '스탠다드 그룹';
        this.el.recLbList.innerHTML = `
          <div class="rec-lb-empty">
            🏁 <b>${escapeHtml(track ? track.name : trackId)}</b> (${escapeHtml(grpTxt)})에 아직 완주 기록이 없습니다.<br />
            타임어택(서버기록측정) 공식 ${officialLaps}LAP 완주 시 차량별 기록이 자동으로 순위표에 등록됩니다!
          </div>
        `;
      } else {
        const grpLblMap = { extreme: 'EXTREME', performance: 'PERFORMANCE', standard: 'STANDARD' };
        this.el.recLbList.innerHTML = rows
          .map((r) => {
            const isCur = r.carId === activeCarId;
            const isExp = this.recState.expandedCarId === r.carId;
            const rCls = r.rank === 1 ? 'r1' : r.rank === 2 ? 'r2' : r.rank === 3 ? 'r3' : '';
            const rec = r.record;
            const secs = Array.isArray(rec.bestSectors) ? rec.bestSectors : [null, null, null];
            const s1 = secs[0] ? formatTime(secs[0]) : '--';
            const s2 = secs[1] ? formatTime(secs[1]) : '--';
            const s3 = secs[2] ? formatTime(secs[2]) : '--';
            const setup = rec.setup || {};
            const setupStr = [setup.ecu || 'stock', setup.tire || 'stock', setup.manualGear ? 'MT' : 'AT', setup.tcsEnabled === false ? 'TCS OFF' : 'TCS ON'].join(' · ');
            const gapHtml = r.rank === 1 ? '<span class="rec-gap-txt leader">LEADER</span>' : `<span class="rec-gap-txt">+${r.gapSec.toFixed(3)}s</span>`;
            const lapsBadge = Number(rec.targetLaps || officialLaps || 2);
            const hits = Number.isFinite(Number(rec.collisionHits))
              ? Number(rec.collisionHits)
              : ((Number(rec.wallHits) || 0) + (Number(rec.carHits) || 0));
            const colGrade = rec.collisionGrade || (ApexGP.Records && ApexGP.Records.computeCollisionGrade ? ApexGP.Records.computeCollisionGrade(hits) : 'S');
            const dateCompact = formatRecordDate(rec.updatedAt, true);
            const dateFull = formatRecordDate(rec.updatedAt, false);
            const dateBadgeHtml = dateCompact ? `<span class="rec-date-tag">${escapeHtml(dateCompact)}</span>` : '';
            const dateDetailHtml = dateFull ? `<span>기록일시 <b>${escapeHtml(dateFull)}</b></span>` : '';
            return `
              <div class="rec-lb-item${isCur ? ' is-current' : ''}${isExp ? ' expanded' : ''}" data-lb-car="${escapeHtml(r.carId)}">
                <div class="rec-lb-row" data-lb-toggle="${escapeHtml(r.carId)}">
                  <div class="rec-rank-block ${rCls}">${escapeHtml(r.rank)}</div>
                  <div class="rec-car-info">
                    <div class="rec-car-sub">
                      <span>${escapeHtml(grpLblMap[r.car.group] || '')} · ${escapeHtml(r.car.drivetrain)}</span>
                      <span class="rec-lap-tag">${lapsBadge} LAP</span>
                      ${dateBadgeHtml}
                    </div>
                    <div class="rec-car-title">${escapeHtml(r.car.name)}</div>
                  </div>
                  <div class="rec-time-col">
                    <div class="rec-time-pill">${escapeHtml(formatTime(r.bestLap))}</div>
                    ${gapHtml}
                  </div>
                  <div class="rec-car-thumb">${buildCarThumbSVG(r.car, r.car.defaultColor)}</div>
                </div>
                <div class="rec-lb-detail">
                  <div class="rec-detail-metrics">
                    ${dateDetailHtml}
                    <span>충돌 등급 <b class="rec-col-grade grade-${escapeHtml(colGrade)}">${escapeHtml(colGrade)} (${hits}회)</b></span>
                    <span>S1 <b>${escapeHtml(s1)}</b></span>
                    <span>S2 <b>${escapeHtml(s2)}</b></span>
                    <span>S3 <b>${escapeHtml(s3)}</b></span>
                    <span>최고속 <b>${Number(rec.topSpeedKmh) || 0}km/h</b></span>
                    <span>셋업 <b>${escapeHtml(setupStr)}</b></span>
                  </div>
                  <div class="rec-detail-actions">
                    <button type="button" class="rec-mini-btn" data-lb-challenge="${escapeHtml(r.carId)}">▶ 이 차량으로 도전</button>
                    <button type="button" class="rec-mini-btn del" data-lb-delete="${escapeHtml(r.carId)}">삭제</button>
                  </div>
                </div>
              </div>
            `;
          })
          .join('');

        this.el.recLbList.querySelectorAll('[data-lb-toggle]').forEach((el) => {
          el.addEventListener('click', () => {
            const cid = el.dataset.lbToggle;
            this.recState.expandedCarId = this.recState.expandedCarId === cid ? null : cid;
            this.renderRecordsLeaderboard(false);
          });
        });
        this.el.recLbList.querySelectorAll('[data-lb-challenge]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const cid = btn.dataset.lbChallenge;
            this.closeRecordsModal(true);
            if (this.cb.onSelectTrackAndCar) {
              this.cb.onSelectTrackAndCar(trackId, cid, true);
            }
          });
        });
        this.el.recLbList.querySelectorAll('[data-lb-delete]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const cid = btn.dataset.lbDelete;
            ApexGP.Records.deleteCarTrackRecord(trackId, cid);
            this.recState.expandedCarId = null;
            this.renderRecordsLeaderboard(false);
            if (this.cb.onRecordsChanged) this.cb.onRecordsChanged();
            this.showToast('해당 차량 기록을 삭제했습니다');
          });
        });
      }

      // Sticky Bottom "이번" Comparison Bar (shows latest run on this track)
      this._renderRecThisFromLastRun(ApexGP.Records.getLastRun(), trackId, officialLaps);
    }

    renderRecordsProfile() {
      if (!ApexGP.Records || !ApexGP.Cars) return;
      const cars = ApexGP.Cars.list || [];
      const activeId = this.recState.profileCarId || (cars[0] && cars[0].id);
      if (this.el.recModalHeading) this.el.recModalHeading.textContent = '차량별 종합 프로필';

      if (this.el.recProfCarList) {
        this.el.recProfCarList.innerHTML = cars
          .map((c) => {
            const p = ApexGP.Records.getCarProfile(c.id);
            return `
              <button type="button" class="rec-pcar-btn${c.id === activeId ? ' active' : ''}" data-pcar="${escapeHtml(c.id)}">
                <span class="rec-pcar-bar" style="background:${escapeHtml(safeCssColor(c.defaultColor, '#38bdf8'))}"></span>
                <span>${escapeHtml(c.name)}</span>
                <span class="rec-pcar-cnt${p.recordedTracks > 0 ? ' has-any' : ''}">${p.recordedTracks}/${p.totalTracks}</span>
              </button>
            `;
          })
          .join('');
        this.el.recProfCarList.querySelectorAll('[data-pcar]').forEach((b) => {
          b.addEventListener('click', () => {
            this.recState.profileCarId = b.dataset.pcar;
            this.renderRecordsProfile();
          });
        });
      }

      const prof = ApexGP.Records.getCarProfile(activeId);
      const car = prof.car;
      if (!car) return;
      const c = prof.career;
      const grp = (ApexGP.Cars.groups && ApexGP.Cars.groups[car.group]) || { id: 'extreme', shortLabel: 'EXT' };

      if (this.el.recProfSvg) this.el.recProfSvg.innerHTML = buildCarThumbSVG(car, car.defaultColor);
      if (this.el.recProfBadges) {
        this.el.recProfBadges.innerHTML = `
          <span class="group-badge ${escapeHtml(grp.id)}">${escapeHtml(grp.shortLabel)}</span>
          <span class="card-tag">${escapeHtml(car.drivetrain)}</span>
          <span class="ind-badge ${escapeHtml(car.induction)}">${escapeHtml(car.inductionLabel || car.induction)}</span>
        `;
      }
      if (this.el.recProfName) this.el.recProfName.textContent = car.name;
      if (this.el.recProfSub) this.el.recProfSub.textContent = `${car.baseHP} HP · ${car.mass.toLocaleString()} kg · 트랙 1위 ${prof.trackWins}개 보유`;

      if (this.el.recProfKpis) {
        const winRate = c.racesEntered > 0 ? `${Math.round((c.raceWins / c.racesEntered) * 100)}%` : '-';
        this.el.recProfKpis.innerHTML = `
          <div class="rec-kpi-card"><span class="rec-kpi-k">누적 주행거리</span><strong class="rec-kpi-v">${(c.odometerKm || 0).toFixed(1)} km</strong></div>
          <div class="rec-kpi-card"><span class="rec-kpi-k">총 완주 랩</span><strong class="rec-kpi-v">${c.totalLaps || 0} L</strong></div>
          <div class="rec-kpi-card"><span class="rec-kpi-k">역대 최고속</span><strong class="rec-kpi-v">${c.topSpeedKmh || 0} km/h</strong></div>
          <div class="rec-kpi-card"><span class="rec-kpi-k">최장 드리프트 / 최대각</span><strong class="rec-kpi-v">${(c.longestDriftSec || 0).toFixed(1)}s · ${c.maxSlipDeg || 0}°</strong></div>
          <div class="rec-kpi-card"><span class="rec-kpi-k">AI 레이스 출전</span><strong class="rec-kpi-v">${c.racesEntered || 0}회</strong></div>
          <div class="rec-kpi-card"><span class="rec-kpi-k">우승 / 포디움</span><strong class="rec-kpi-v">${c.raceWins || 0}승 · ${c.racePodiums || 0}회</strong></div>
          <div class="rec-kpi-card"><span class="rec-kpi-k">레이스 승률</span><strong class="rec-kpi-v">${winRate}</strong></div>
          <div class="rec-kpi-card"><span class="rec-kpi-k">그룹 1위 서킷</span><strong class="rec-kpi-v">${prof.groupWins} / ${prof.totalTracks}</strong></div>
        `;
      }

      if (this.el.recPerf0100) this.el.recPerf0100.textContent = c.perf.zeroTo100 !== null ? `${c.perf.zeroTo100.toFixed(2)} s` : '--.-- s';
      if (this.el.recPerf0200) this.el.recPerf0200.textContent = c.perf.zeroTo200 !== null ? `${c.perf.zeroTo200.toFixed(2)} s` : '--.-- s';
      if (this.el.recPerfBrake) this.el.recPerfBrake.textContent = c.perf.brake100To0 !== null ? `${c.perf.brake100To0.toFixed(1)} m` : '--.- m';
      if (this.el.recProfCompletion) this.el.recProfCompletion.textContent = `${prof.recordedTracks} / ${prof.totalTracks} 서킷 완주`;
      if (this.el.recProfCompFill) {
        const pct = prof.totalTracks > 0 ? Math.round((prof.recordedTracks / prof.totalTracks) * 100) : 0;
        this.el.recProfCompFill.style.width = `${pct}%`;
      }

      if (this.el.recProfTracks) {
        this.el.recProfTracks.innerHTML = prof.trackRows
          .map((row) => {
            const rec = row.record;
            const rkTxt = rec ? `전체 #${row.overallRank} · 그룹 #${row.groupRank}${rec.clean ? ' · CLEAN' : ''}` : '미완주 · 클릭하여 도전';
            return `
              <div class="rec-ptrack-card${rec ? ' has-rec' : ''}" data-ptrack="${escapeHtml(row.track.id)}">
                <div class="rec-ptrack-info">
                  <div class="rec-ptrack-name">${escapeHtml(row.track.name)}</div>
                  <div class="rec-ptrack-meta">${escapeHtml(rkTxt)}</div>
                </div>
                <div class="rec-ptrack-time${rec ? '' : ' empty'}">${rec ? escapeHtml(formatTime(rec.bestLap)) : '도전 ▶'}</div>
              </div>
            `;
          })
          .join('');
        this.el.recProfTracks.querySelectorAll('[data-ptrack]').forEach((card) => {
          card.addEventListener('click', () => {
            const tid = card.dataset.ptrack;
            this.closeRecordsModal(true);
            if (this.cb.onSelectTrackAndCar) {
              this.cb.onSelectTrackAndCar(tid, activeId, true);
            }
          });
        });
      }
    }

    renderRecordsCompare() {
      if (!ApexGP.Records || !ApexGP.Cars || !this.el.recVsBoard) return;
      const idA = this.recState.vsCarA;
      const idB = this.recState.vsCarB;
      const trackId = this.recState.vsTrackId;
      const carA = ApexGP.Cars.get(idA);
      const carB = ApexGP.Cars.get(idB);
      const track = ApexGP.Tracks && ApexGP.Tracks.get(trackId);
      if (this.el.recModalHeading) this.el.recModalHeading.textContent = `차량 VS 비교 · ${track ? track.name : ''}`;

      const recA = ApexGP.Records.getCarTrackRecord(trackId, idA);
      const recB = ApexGP.Records.getCarTrackRecord(trackId, idB);
      const profA = ApexGP.Records.getCarProfile(idA).career;
      const profB = ApexGP.Records.getCarProfile(idB).career;

      const winA = recA && (!recB || recA.bestLap < recB.bestLap);
      const winB = recB && (!recA || recB.bestLap < recA.bestLap);

      const cmpRow = (label, vA, vB, lowerIsBetter, fmtFn) => {
        const hasA = vA !== null && vA !== undefined && isFinite(vA) && vA > 0;
        const hasB = vB !== null && vB !== undefined && isFinite(vB) && vB > 0;
        let clsA = '', clsB = '';
        if (hasA && hasB && Math.abs(vA - vB) > 0.001) {
          const aBetter = lowerIsBetter ? vA < vB : vA > vB;
          clsA = aBetter ? 'vs-win' : 'vs-lose';
          clsB = aBetter ? 'vs-lose' : 'vs-win';
        }
        return `
          <div class="vs-row">
            <div class="vs-val-a ${clsA}">${hasA ? escapeHtml(fmtFn(vA)) : '--'}</div>
            <div class="vs-lbl">${escapeHtml(label)}</div>
            <div class="vs-val-b ${clsB}">${hasB ? escapeHtml(fmtFn(vB)) : '--'}</div>
          </div>
        `;
      };

      const secA = (recA && recA.bestSectors) || [null, null, null];
      const secB = (recB && recB.bestSectors) || [null, null, null];

      this.el.recVsBoard.innerHTML = `
        <div class="vs-hero-grid">
          <div class="vs-car-box${winA ? ' winner' : ''}">
            ${buildCarThumbSVG(carA, carA.defaultColor)}
            <strong style="font-size:16px;">${escapeHtml(carA.name)}</strong>
            <span style="font-size:11px;color:#94a3b8;">${escapeHtml(carA.drivetrain)} · ${carA.baseHP}HP · ${carA.mass}kg</span>
          </div>
          <div class="vs-badge-mid">VS</div>
          <div class="vs-car-box${winB ? ' winner' : ''}">
            ${buildCarThumbSVG(carB, carB.defaultColor)}
            <strong style="font-size:16px;">${escapeHtml(carB.name)}</strong>
            <span style="font-size:11px;color:#94a3b8;">${escapeHtml(carB.drivetrain)} · ${carB.baseHP}HP · ${carB.mass}kg</span>
          </div>
        </div>
        <div class="vs-table">
          ${cmpRow('서킷 최고 랩', recA && recA.bestLap, recB && recB.bestLap, true, formatTime)}
          ${cmpRow('섹터 1 (S1)', secA[0], secB[0], true, formatTime)}
          ${cmpRow('섹터 2 (S2)', secA[1], secB[1], true, formatTime)}
          ${cmpRow('섹터 3 (S3)', secA[2], secB[2], true, formatTime)}
          ${cmpRow('랩 최고속도', recA && recA.topSpeedKmh, recB && recB.topSpeedKmh, false, (v) => `${Math.round(v)} km/h`)}
          ${cmpRow('0-100 km/h 실측', profA.perf.zeroTo100, profB.perf.zeroTo100, true, (v) => `${v.toFixed(2)} s`)}
          ${cmpRow('0-200 km/h 실측', profA.perf.zeroTo200, profB.perf.zeroTo200, true, (v) => `${v.toFixed(2)} s`)}
          ${cmpRow('100-0 제동거리', profA.perf.brake100To0, profB.perf.brake100To0, true, (v) => `${v.toFixed(1)} m`)}
          ${cmpRow('역대 최고속', profA.topSpeedKmh, profB.topSpeedKmh, false, (v) => `${Math.round(v)} km/h`)}
          ${cmpRow('누적 주행거리', profA.odometerKm, profB.odometerKm, false, (v) => `${v.toFixed(1)} km`)}
        </div>
      `;
    }

    syncAudioControls(volumesOrNum, mutedArg) {
      const st =
        volumesOrNum && typeof volumesOrNum === 'object'
          ? volumesOrNum
          : {
              master: typeof volumesOrNum === 'number' ? volumesOrNum : 0.72,
              exhaust: 0.88,
              sfx: 0.78,
              muted: !!mutedArg,
              exhaustMuted: false,
              sfxMuted: false
            };
      const mPct = Math.round(Math.max(0, Math.min(1, st.master ?? 0.72)) * 100);
      const ePct = Math.round(Math.max(0, Math.min(1, st.exhaust ?? 0.88)) * 100);
      const sPct = Math.round(Math.max(0, Math.min(1, st.sfx ?? 0.78)) * 100);
      const pctMap = { master: mPct, exhaust: ePct, sfx: sPct };
      const muteMap = { master: !!st.muted, exhaust: !!st.exhaustMuted, sfx: !!st.sfxMuted };

      if (this.el.volIcons) {
        this.el.volIcons.forEach((ic) => {
          ic.textContent = st.muted || mPct === 0 ? '🔇' : '🔊';
        });
      }
      if (this.el.volumePcts) {
        this.el.volumePcts.forEach((lbl) => {
          lbl.textContent = st.muted ? '음소거' : `${mPct}%`;
        });
      }
      if (this.el.muteBtns) {
        this.el.muteBtns.forEach((btn) => {
          btn.textContent = st.muted ? '음소거 해제' : '전체 음소거';
          btn.classList.toggle('muted', !!st.muted);
        });
      }
      if (this.el.volChSliders) {
        this.el.volChSliders.forEach((sl) => {
          const ch = sl.dataset.chSlider || 'master';
          sl.value = String(pctMap[ch] ?? mPct);
        });
      }
      if (this.el.volChVals) {
        this.el.volChVals.forEach((el) => {
          const ch = el.dataset.chVal || 'master';
          el.textContent = muteMap[ch] ? 'OFF' : `${pctMap[ch] ?? mPct}%`;
        });
      }
      if (this.el.volChMutes) {
        this.el.volChMutes.forEach((btn) => {
          const ch = btn.dataset.chMute || 'master';
          const isM = muteMap[ch];
          btn.classList.toggle('muted', isM);
          if (ch === 'master') btn.textContent = isM ? '🔇' : '🔊';
        });
      }
    }

    setMutedState(muted) {
      if (this.el.volIcons) {
        this.el.volIcons.forEach((ic) => {
          ic.textContent = muted ? '🔇' : '🔊';
        });
      }
    }

    syncSpeedFxButtons(level) {
      if (!this.el.speedFxBtns) return;
      this.el.speedFxBtns.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.speedFx === level);
      });
    }

    syncLowSpecButtons(enabled) {
      const on = !!enabled;
      if (this.el.lowSpecBtns) {
        const target = on ? 'on' : 'off';
        this.el.lowSpecBtns.forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.lowSpec === target);
        });
      }
      if (this.el.lowSpecToggleBtns) {
        this.el.lowSpecToggleBtns.forEach((btn) => {
          btn.classList.toggle('active', on);
          const lbl = btn.querySelector ? btn.querySelector('[data-low-spec-lbl]') : null;
          if (lbl) {
            lbl.textContent = on ? '저사양 ON' : '저사양';
          } else {
            btn.textContent = on ? '🔋 저사양 ON' : '🔋 저사양 OFF';
          }
        });
      }
    }

    syncRacingLineButtons(visible) {
      const on = visible !== false;
      if (this.el.racingLineBtns) {
        const target = on ? 'on' : 'off';
        this.el.racingLineBtns.forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.racingLine === target);
        });
      }
      if (this.el.racingLineToggleBtns) {
        this.el.racingLineToggleBtns.forEach((btn) => {
          btn.classList.toggle('active', on);
          const lbl = btn.querySelector ? btn.querySelector('[data-racing-line-lbl]') : null;
          if (lbl) {
            lbl.textContent = on ? '주행라인' : '라인 OFF';
          }
        });
      }
    }

    syncResQualityButtons(preset, statsText) {
      const activePreset = preset || 'native';
      if (this.el.resQualityBtns) {
        this.el.resQualityBtns.forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.resQuality === activePreset);
        });
      }
      if (this.el.renderResBadge && typeof statsText === 'string' && statsText) {
        this.el.renderResBadge.textContent = statsText;
      }
    }

    setLowSpecMode(enabled) {
      this.lowSpecMode = !!enabled;
      this._lowSpecHudAccum = 0;
      this._lowSpecHudDrawnOnce = false;
      this.syncLowSpecButtons(this.lowSpecMode);
      const canvas = this.el.speedFxCanvas;
      if (canvas) {
        if (this.lowSpecMode) {
          if (this.speedFxCtx && canvas.width > 0 && canvas.height > 0) {
            this.speedFxCtx.setTransform(1, 0, 0, 1, 0, 0);
            this.speedFxCtx.clearRect(0, 0, canvas.width, canvas.height);
          }
          this.speedFxActivePrev = false;
          canvas.style.display = 'none';
        } else {
          canvas.style.display = '';
        }
      }
    }

    _ensureSpeedFxVignetteCache(targetW, targetH) {
      if (
        this._speedFxVigCache &&
        this._speedFxRimCache &&
        this._speedFxCacheW === targetW &&
        this._speedFxCacheH === targetH
      ) {
        return;
      }
      this._speedFxCacheW = targetW;
      this._speedFxCacheH = targetH;

      const mkCanvas = () => {
        const cv = document.createElement('canvas');
        cv.width = targetW;
        cv.height = targetH;
        return cv;
      };
      const cx = targetW * 0.5;
      const cy = targetH * 0.5;
      const maxR = Math.hypot(cx, cy);

      const vigCv = mkCanvas();
      const vCtx = vigCv.getContext('2d');
      if (vCtx) {
        const gV = vCtx.createRadialGradient(cx, cy, maxR * 0.64, cx, cy, maxR * 1.05);
        gV.addColorStop(0.0, 'rgba(6, 14, 28, 0)');
        gV.addColorStop(0.60, 'rgba(6, 14, 28, 0)');
        gV.addColorStop(1.0, 'rgba(6, 14, 28, 1)');
        vCtx.fillStyle = gV;
        vCtx.fillRect(0, 0, targetW, targetH);
      }
      this._speedFxVigCache = vigCv;

      const rimCv = mkCanvas();
      const rCtx = rimCv.getContext('2d');
      if (rCtx) {
        const gR = rCtx.createRadialGradient(cx, cy, maxR * 0.66, cx, cy, maxR * 1.04);
        gR.addColorStop(0.0, 'rgba(120, 200, 255, 0)');
        gR.addColorStop(0.68, 'rgba(120, 200, 255, 0)');
        gR.addColorStop(0.89, 'rgba(120, 200, 255, 1)');
        gR.addColorStop(1.0, 'rgba(120, 200, 255, 0)');
        rCtx.fillStyle = gR;
        rCtx.fillRect(0, 0, targetW, targetH);
      }
      this._speedFxRimCache = rimCv;
    }

    syncAiSimCollision(enabled) {
      const on = !!enabled;
      [this.el.aiSimCollisionChk, this.el.specSimCollisionChk].forEach((chk) => {
        if (!chk) return;
        chk.checked = on;
        if (chk.parentElement) {
          chk.parentElement.classList.toggle('active', on);
        }
      });
    }

    updateSpeedFxCanvas(speedKmh, speedFxLevel, isRain, dt) {
      const scale =
        typeof speedFxLevel === 'number'
          ? speedFxLevel
          : speedFxLevel === 'off'
            ? 0
            : speedFxLevel === 'low'
              ? 0.55
              : speedFxLevel === 'high' || speedFxLevel === 'strong'
                ? 1.3
                : 1.0;
      const effWeather = isRain ? 'rain' : (this._effectiveWeather === 'rain' ? 'track' : this._effectiveWeather);
      this.updateSpeedFx(dt, { getSpeedKmh: () => Number(speedKmh) || 0, latG: 0, longG: 0 }, true, scale, effWeather);
    }

    updateSpeedFx(dt, phys, active, fxScale, effectiveWeather) {
      if (this.lowSpecMode) return;
      const canvas = this.el.speedFxCanvas;
      const ctx = this.speedFxCtx;
      if (!canvas || !ctx) return;

      const effWeather = effectiveWeather
        ? normalizeWeatherPreset(effectiveWeather)
        : (this._effectiveWeather || 'track');
      const isRain = !!(active && effWeather === 'rain');
      const speedKmh = active && phys && phys.getSpeedKmh ? phys.getSpeedKmh() : 0;
      const safeScale = typeof fxScale === 'number' && isFinite(fxScale) ? Math.max(0, fxScale) : 0;

      // Convex-lens aerodynamic pressure curve starting smoothly at 85 km/h up to 270+ km/h
      let qAero = 0;
      if (active && safeScale > 0.01 && speedKmh > 85) {
        const rawV = Math.max(0, Math.min(1, (speedKmh - 85) / 185));
        const qQuad = Math.max(0, Math.min(1, (speedKmh * speedKmh - 85 * 85) / (270 * 270 - 85 * 85)));
        qAero = rawV * 0.38 + qQuad * 0.62;
      }

      if (qAero <= 0.004 && !isRain) {
        if (this.speedFxActivePrev) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          this.speedFxActivePrev = false;
        }
        return;
      }
      this.speedFxActivePrev = true;

      const w = window.innerWidth;
      const h = window.innerHeight;
      const targetW = Math.max(1, Math.round(w * 0.5));
      const targetH = Math.max(1, Math.round(h * 0.5));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.scale(0.5, 0.5);

      const stepDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
      const latShift = phys ? Math.max(-1, Math.min(1, (phys.latG || 0) * 0.55)) : 0;
      const longShift = phys ? Math.max(-0.8, Math.min(0.8, (phys.longG || 0) * 0.45)) : 0;
      const cx = w * (0.5 - latShift * 0.055);
      const cy = h * (0.48 + longShift * 0.025);
      const maxR = Math.hypot(w * 0.5, h * 0.5);

      if (qAero > 0.004 && safeScale > 0.01) {
        // 1. Cached offscreen radial vignette & optical refraction rim (zero per-frame gradient allocation, 1/4 fillrate)
        const vigAlpha = Math.min(0.28, (0.03 + Math.pow(qAero, 1.1) * 0.23) * safeScale);
        const rimAlpha = qAero > 0.16 ? Math.min(0.16, ((qAero - 0.16) / 0.84) * 0.14 * safeScale) : 0;
        if (vigAlpha > 0.01 || rimAlpha > 0.008) {
          this._ensureSpeedFxVignetteCache(targetW, targetH);
          const shiftX = cx - w * 0.5;
          const shiftY = cy - h * 0.5;
          const drawX = shiftX - w * 0.07;
          const drawY = shiftY - h * 0.07;
          const drawW = w * 1.14;
          const drawH = h * 1.14;
          if (vigAlpha > 0.01 && this._speedFxVigCache) {
            ctx.globalAlpha = vigAlpha;
            ctx.drawImage(this._speedFxVigCache, drawX, drawY, drawW, drawH);
          }
          if (rimAlpha > 0.008 && this._speedFxRimCache) {
            ctx.globalAlpha = rimAlpha;
            ctx.drawImage(this._speedFxRimCache, drawX, drawY, drawW, drawH);
          }
          ctx.globalAlpha = 1.0;
        }

        // 2. Needle-tip tapered peripheral optical motion-blur wisps batched by color/alpha tier (<=6 fill calls total)
        const buckets = this._speedFxBuckets;
        for (let b = 0; b < buckets.length; b++) {
          buckets[b].coords.length = 0;
        }
        const wispAlphaBase = Math.min(0.55, (0.08 + Math.pow(qAero, 0.82) * 0.44) * safeScale);
        const tier1Gate = Math.max(0, Math.min(1, (speedKmh - 125) / 45));
        const tier2Gate = Math.max(0, Math.min(1, (speedKmh - 175) / 55));
        for (let i = 0; i < this.speedFxRays.length; i++) {
          const r = this.speedFxRays[i];
          r.phase += stepDt * r.speed * (0.95 + Math.pow(qAero, 0.80) * 2.0);
          if (r.phase > 1) {
            r.phase -= 1;
            r.angle += (Math.random() - 0.5) * 0.06;
            if (r.angle < -Math.PI * 1.18) r.angle = -Math.PI * 1.16 + Math.random() * 0.08;
            else if (r.angle > Math.PI * 0.18) r.angle = Math.PI * 0.16 - Math.random() * 0.08;
          }
          if (r.tier === 1 && tier1Gate <= 0.01) continue;
          if (r.tier === 2 && tier2Gate <= 0.01) continue;

          const ca = Math.cos(r.angle);
          const sa = Math.sin(r.angle);
          const bottomMask = sa > 0.24 ? Math.max(0, Math.min(1, 1 - (sa - 0.24) / 0.34)) : 1.0;
          if (bottomMask <= 0.01) continue;

          const edgeR = Math.min(
            Math.abs(ca) > 1e-4 ? (w * 0.5) / Math.abs(ca) : maxR,
            Math.abs(sa) > 1e-4 ? (h * 0.5) / Math.abs(sa) : maxR
          );
          const tierScale = r.tier === 2 ? tier2Gate : r.tier === 1 ? tier1Gate : 1.0;
          const baseStart = r.tier === 2 ? 0.67 : r.tier === 1 ? 0.72 : 0.76;
          const innerR = edgeR * (baseStart - qAero * 0.11 + r.phase * 0.22 + r.radOffset);
          const outerR = innerR + edgeR * r.len * (1.20 + qAero * 1.50);

          const xTip = cx + ca * innerR;
          const yTip = cy + sa * innerR;
          const xEnd = cx + ca * outerR;
          const yEnd = cy + sa * outerR;

          const env = Math.sin(r.phase * Math.PI);
          const a = wispAlphaBase * r.alpha * env * tierScale * bottomMask;
          if (a <= 0.008) continue;

          const hw = r.halfW * (0.80 + qAero * 0.90);
          const px = -sa * hw;
          const py = ca * hw;
          const colorIdx = r.tier === 2 ? 1 : 0;
          const alphaIdx = a < 0.17 ? 0 : a < 0.32 ? 1 : 2;
          buckets[colorIdx * 3 + alphaIdx].coords.push(xTip, yTip, xEnd + px, yEnd + py, xEnd - px, yEnd - py);
        }

        for (let b = 0; b < buckets.length; b++) {
          const coords = buckets[b].coords;
          if (coords.length === 0) continue;
          ctx.fillStyle = buckets[b].fillStyle;
          ctx.beginPath();
          for (let k = 0; k < coords.length; k += 6) {
            ctx.moveTo(coords[k], coords[k + 1]);
            ctx.lineTo(coords[k + 2], coords[k + 3]);
            ctx.lineTo(coords[k + 4], coords[k + 5]);
            ctx.closePath();
          }
          ctx.fill();
        }

        // 3. Crisp peripheral radial speedlines above 155 km/h (2 batched strokes, zero allocation)
        const crispGate = Math.max(0, Math.min(1, (speedKmh - 155) / 115));
        const crispRays = this._speedFxCrispRays;
        if (crispGate > 0.01 && crispRays && crispRays.length > 0) {
          const crispRate = 1.1 + crispGate * 1.9;
          ctx.lineCap = 'round';
          for (let tier = 0; tier <= 1; tier++) {
            const alpha = Math.min(0.46, (tier === 1 ? 0.34 : 0.20) * crispGate * safeScale);
            if (alpha <= 0.01) continue;
            ctx.strokeStyle = tier === 1
              ? `rgba(240, 249, 255, ${alpha.toFixed(3)})`
              : `rgba(148, 215, 255, ${alpha.toFixed(3)})`;
            ctx.lineWidth = tier === 1 ? 1.7 : 1.05;
            ctx.beginPath();
            for (let i = 0; i < crispRays.length; i++) {
              const cr = crispRays[i];
              if (cr.bright !== tier) continue;
              cr.phase += stepDt * cr.speed * crispRate;
              if (cr.phase >= 1) cr.phase -= Math.floor(cr.phase);
              const ca = Math.cos(cr.angle);
              const sa = Math.sin(cr.angle);
              if (sa > 0.42) continue;
              const edgeR = Math.min(
                Math.abs(ca) > 1e-4 ? (w * 0.5) / Math.abs(ca) : maxR,
                Math.abs(sa) > 1e-4 ? (h * 0.5) / Math.abs(sa) : maxR
              );
              const innerR = edgeR * (0.74 - crispGate * 0.14 + cr.phase * 0.26 + cr.radBias);
              const outerR = innerR + edgeR * cr.len * (0.85 + crispGate * 1.15);
              ctx.moveTo(cx + ca * innerR, cy + sa * innerR);
              ctx.lineTo(cx + ca * outerR, cy + sa * outerR);
            }
            ctx.stroke();
          }
        }
      }

      // 4. Subtle raindrop lens streaks when effectiveWeather === 'rain' (2 batched strokes, zero allocation)
      const rainStreaks = this._rainLensStreaks;
      if (isRain && rainStreaks && rainStreaks.length > 0) {
        const rainSpdFactor = 0.85 + Math.min(1.6, speedKmh / 140);
        const tilt = 0.16 + Math.max(-0.18, Math.min(0.18, latShift * 0.14));
        ctx.lineCap = 'round';
        for (let tier = 0; tier <= 1; tier++) {
          const rainAlpha = tier === 1 ? 0.24 : 0.14;
          ctx.strokeStyle = `rgba(210, 232, 250, ${rainAlpha})`;
          ctx.lineWidth = tier === 1 ? 1.5 : 0.95;
          ctx.beginPath();
          for (let i = 0; i < rainStreaks.length; i++) {
            const rs = rainStreaks[i];
            if (rs.bright !== tier) continue;
            rs.v += stepDt * rs.speed * rainSpdFactor * 1.35;
            rs.u -= stepDt * rs.speed * rainSpdFactor * tilt * 0.65;
            if (rs.v > 1.14) {
              rs.v -= 1.24;
              rs.u = Math.random();
            } else if (rs.u < -0.1) {
              rs.u += 1.2;
            } else if (rs.u > 1.1) {
              rs.u -= 1.2;
            }
            // Keep streaks predominantly along windshield edges so center apex sightline stays crisp
            if (rs.u > 0.28 && rs.u < 0.72 && rs.v > 0.22 && rs.v < 0.78) continue;
            const x1 = rs.u * w;
            const y1 = rs.v * h;
            const sLen = rs.len * (0.75 + Math.min(1.1, speedKmh / 180));
            ctx.moveTo(x1, y1);
            ctx.lineTo(x1 - sLen * tilt, y1 + sLen);
          }
          ctx.stroke();
        }
      }
    }

    updateInRace(dt, state) {
      if (state && state.effectiveWeather) {
        this._effectiveWeather = normalizeWeatherPreset(state.effectiveWeather);
      }
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0 && !this.hudEditMode) {
          this.el.toast.classList.add('hidden');
        }
      }
      if (this.lapBannerTimer > 0) {
        this.lapBannerTimer -= dt;
        if (this.lapBannerTimer <= 0) {
          this.hideLapBanner();
        }
      }
      if (this.uiHidden) return;

      const p = state.playerPhys;
      if (!p) return;

      const slip = (p && p.slipstream) || 0;
      const isWet = state.effectiveWeather === 'rain';
      const hydro = (p && p.hydroplane) || 0;
      const draftOn = slip > 0.12;
      const hydroOn = hydro > 0.22;

      if (this._aeroDraftOn !== draftOn) {
        this._aeroDraftOn = draftOn;
        const draftEl = this.el.hudSlipstreamBadge || document.getElementById('hud-slipstream-badge');
        if (draftEl) {
          this.el.hudSlipstreamBadge = draftEl;
          draftEl.classList.toggle('hidden', !draftOn);
        }
        if (!draftOn) {
          this._aeroDraftPct = -1;
        }
      }
      if (draftOn) {
        const draftEl = this.el.hudSlipstreamBadge || document.getElementById('hud-slipstream-badge');
        if (draftEl) {
          this.el.hudSlipstreamBadge = draftEl;
          const pct = Math.max(0, Math.min(100, Math.round(slip * 100)));
          if (this._aeroDraftPct < 0 || Math.abs(pct - this._aeroDraftPct) >= 2) {
            this._aeroDraftPct = pct;
            draftEl.style.setProperty('--draft-pct', String(pct));
            const pctEl = this.el.hudSlipstreamPct || document.getElementById('hud-slipstream-pct');
            if (pctEl) {
              this.el.hudSlipstreamPct = pctEl;
              pctEl.textContent = `${pct}%`;
            }
          }
        }
      }
      if (this._aeroWetOn !== isWet) {
        this._aeroWetOn = isWet;
        const wetEl = this.el.hudWetBadge || document.getElementById('hud-wet-badge');
        if (wetEl) {
          this.el.hudWetBadge = wetEl;
          wetEl.classList.toggle('hidden', !isWet);
        }
      }
      if (this._aeroHydroOn !== hydroOn) {
        this._aeroHydroOn = hydroOn;
        const hydroEl = this.el.hudHydroBadge || document.getElementById('hud-hydro-badge');
        if (hydroEl) {
          this.el.hudHydroBadge = hydroEl;
          hydroEl.classList.toggle('hidden', !hydroOn);
        }
      }

      const isMpActive = !!state.isMultiplayer;
      this.updateMpPingBadge(state.mpNetQuality, isMpActive);
      if (this._mpQuickchatVisible !== isMpActive) {
        this._mpQuickchatVisible = isMpActive;
        const qcEl = this.el.hudMpQuickchat || document.getElementById('hud-mp-quickchat');
        if (qcEl) {
          this.el.hudMpQuickchat = qcEl;
          qcEl.classList.toggle('hidden', !isMpActive);
        }
        if (!isMpActive) {
          const barEl = this.el.hudMpChatBar || document.getElementById('hud-mp-chat-bar');
          if (barEl) {
            this.el.hudMpChatBar = barEl;
            barEl.classList.add('hidden');
          }
        }
      }
      const showGhostBadge = state.mode === 'time_attack';
      if (this._ghostBadgeVisible !== showGhostBadge) {
        this._ghostBadgeVisible = showGhostBadge;
        const gbEl = this.el.hudGhostBadge || document.getElementById('hud-ghost-badge');
        if (gbEl) {
          this.el.hudGhostBadge = gbEl;
          gbEl.classList.toggle('hidden', !showGhostBadge);
        }
      }

      const isBattleMode = state.mode === 'ai_style_battle';
      const isFreeDrive = state.mode === 'free_drive';
      const isMultiRace = state.mode === 'multi_race';
      const isMultiFree = state.mode === 'multi_freeroam';
      const isTA = state.mode === 'time_attack';
      const totalLapsSafe = Math.max(1, state.totalLaps || 1);
      const lapCur = Math.min(p.lap || 1, totalLapsSafe);
      const rawLapProg = p.trackInfo && typeof p.trackInfo.s === 'number' ? p.trackInfo.s : 0;
      const raceProgPct =
        isFreeDrive || isMultiFree
          ? Math.max(0, Math.min(100, Math.round(rawLapProg * 100)))
          : Math.max(0, Math.min(100, Math.round((((lapCur - 1) + rawLapProg) / totalLapsSafe) * 100)));

      if (isBattleMode) {
        const tgt = state.spectatorTarget;
        const activeAi =
          typeof tgt === 'number' && state.aiDrivers && state.aiDrivers[tgt]
            ? state.aiDrivers[tgt]
            : null;
        if (this.el.hudModePos) this.el.hudModePos.textContent = activeAi ? activeAi.label : '전체 조감';
        if (this.el.hudLap) this.el.hudLap.textContent = `${lapCur}/${totalLapsSafe}`;
      } else if (state.mode === 'race' || isMultiRace) {
        if (this.el.hudModePos) this.el.hudModePos.textContent = `POS ${state.position}/${state.totalCars}`;
        if (this.el.hudLap) this.el.hudLap.textContent = `${lapCur}/${totalLapsSafe}`;
      } else if (isMultiFree) {
        if (this.el.hudModePos) this.el.hudModePos.textContent = 'FREE ROAM';
        if (this.el.hudLap) this.el.hudLap.textContent = `L${p.lap || 1}`;
      } else if (isFreeDrive) {
        if (this.el.hudModePos) this.el.hudModePos.textContent = 'FREE DRIVE';
        if (this.el.hudLap) this.el.hudLap.textContent = `L${p.lap || 1}`;
      } else {
        if (this.el.hudModePos) this.el.hudModePos.textContent = 'TIME ATTACK';
        if (this.el.hudLap) this.el.hudLap.textContent = `${lapCur}/${totalLapsSafe}`;
      }
      if (this.el.hudEscBtn) {
        const lbl = this.el.hudEscBtn.querySelector('.rm-rail-lbl');
        if (isMultiRace || isMultiFree) {
          const isMpHost = !!(ApexGP.Multiplayer && ApexGP.Multiplayer.isHost());
          if (lbl) lbl.textContent = isMpHost ? '전원 로비' : '방 나가기';
          this.el.hudEscBtn.title = isMpHost
            ? '모든 참가자를 호스트 로비로 불러들이기'
            : '멀티플레이 방 나가기';
        } else {
          if (lbl) lbl.textContent = window.APEX_MOBILE ? '차고지' : '차고';
          this.el.hudEscBtn.title = '차고로 나가기';
        }
      }
      if (this.el.hudTaResultBtn) {
        const showTaBtn = isTA && state.screen === 'racing';
        this.el.hudTaResultBtn.classList.toggle('hidden', !showTaBtn);
        if (showTaBtn) {
          if (this.el.hudTaResultIco && this.el.hudTaResultLbl) {
            this.el.hudTaResultIco.textContent = '🏆';
            this.el.hudTaResultLbl.textContent = '순위표';
          } else {
            this.el.hudTaResultBtn.textContent = '🏆 순위표';
          }
        }
      }

      if (this._lastRaceProgPct !== raceProgPct) {
        this._lastRaceProgPct = raceProgPct;
        if (this.el.hudTopProg) this.el.hudTopProg.textContent = `${raceProgPct}%`;
        if (this.el.hudTopProgressFill) this.el.hudTopProgressFill.style.width = `${raceProgPct}%`;
        if (this.el.hudTopProgressCar) this.el.hudTopProgressCar.style.left = `${raceProgPct}%`;
        if (this.el.uniProg) this.el.uniProg.textContent = `${raceProgPct}%`;
      }

      if (this.el.spectatorPanel) {
        this.el.spectatorPanel.classList.toggle('hidden', !isBattleMode);
        if (isBattleMode) {
          this.updateSpectatorPanel(state.aiDrivers, state.spectatorTarget, state.cameraModeInfo, {
            mode: state.mode,
            simSpeed: state.simSpeed,
            totalLaps: state.totalLaps,
            styleSummary: state.styleSummary,
            overviewZoom: state.overviewZoom
          });
        }
      }

      if (this.el.hudCurTime) {
        this.el.hudCurTime.textContent = formatTime(isTA && totalLapsSafe > 1 ? p.totalTime : p.lapTime);
      }
      if (this.el.hudBestTime) {
        this.el.hudBestTime.textContent = formatTime(
          isTA && totalLapsSafe > 1 ? state.savedBestLap : (p.bestLap !== null ? p.bestLap : state.savedBestLap)
        );
      }

      if (this.el.hudDelta) {
        if (p.liveDelta !== null) {
          const sign = p.liveDelta <= 0 ? '-' : '+';
          this.el.hudDelta.textContent = `${sign}${Math.abs(p.liveDelta).toFixed(3)}s`;
          this.el.hudDelta.className = 'delta-pill ' + (p.liveDelta <= 0 ? 'ahead' : 'behind');
        } else {
          this.el.hudDelta.textContent = '---';
          this.el.hudDelta.className = 'delta-pill';
        }
      }

      if (this.el.hudS1) this.el.hudS1.textContent = p.sectorTimes[0] !== null ? formatTime(p.sectorTimes[0]) : '--:--';
      if (this.el.hudS2) this.el.hudS2.textContent = p.sectorTimes[1] !== null ? formatTime(p.sectorTimes[1]) : '--:--';
      if (this.el.hudS3) this.el.hudS3.textContent = p.sectorTimes[2] !== null ? formatTime(p.sectorTimes[2]) : '--:--';

      const absSlip = Math.abs(p.slipAngleDeg || 0);
      if (this.el.hudSlip) {
        this.el.hudSlip.textContent = `${absSlip.toFixed(0)}°`;
        this.el.hudSlip.classList.toggle('drifting', p.isDrifting);
      }
      if (this.el.hudLatG) this.el.hudLatG.textContent = `${Math.abs(p.latG || 0).toFixed(2)}`;
      if (this.el.hudLongG) this.el.hudLongG.textContent = `${p.longG >= 0 ? '+' : ''}${(p.longG || 0).toFixed(2)}`;

      const hbActive = (p.handbrakeBlend || 0) > 0.1;
      const absActive = !!p.absActive;
      const tcsActive = !!p.tcsActive;
      const driftActive = p.isDrifting || hbActive;
      const modeLabel = p.isDrifting
        ? 'DRIFT'
        : hbActive
          ? 'H-BRK'
          : absActive
            ? 'ABS'
            : tcsActive
              ? 'TCS'
              : 'GRIP';

      [this.el.hudModeBadge, this.el.uniModeBadge].forEach((b) => {
        if (!b) return;
        b.textContent = modeLabel;
        b.classList.toggle('drift', driftActive);
        b.classList.toggle('abs', !driftActive && absActive);
        b.classList.toggle('tcs', !driftActive && !absActive && tcsActive);
      });

      if (this.el.hudAbsLamp) {
        this.el.hudAbsLamp.classList.toggle('active', absActive);
      }
      if (this.el.hudTcsLamp) {
        this.el.hudTcsLamp.classList.toggle('on', !!p.tcsEnabled);
        this.el.hudTcsLamp.classList.toggle('off', !p.tcsEnabled);
        const tcsBlinkOn = tcsActive && Math.sin(p.tcsPhase || 0) > -0.25;
        this.el.hudTcsLamp.classList.toggle('active', tcsBlinkOn);
      }

      // Unified Bottom-Left Cluster: Rank, Car Name, Progress, Pedals, Rotating Wheel, Speed, RPM, Gear
      if (this.el.uniRank) {
        this.el.uniRank.textContent =
          isTA
            ? 'TA'
            : isFreeDrive
              ? 'FD'
              : isMultiFree
                ? 'MP'
                : String(state.position || 1);
      }
      if (this.el.uniCar && p.carDef) {
        const cNm = p.carDef.name || 'APEX';
        if (this._lastCarNm !== cNm) { this._lastCarNm = cNm; this.el.uniCar.textContent = cNm; }
      }
      if (this.el.uniTrans) {
        const isMt = !!p.manualGear;
        if (this._lastManualGear !== isMt) {
          this._lastManualGear = isMt;
          this.el.uniTrans.textContent = isMt ? 'MT' : 'AT';
          this.el.uniTrans.classList.toggle('mt', isMt);
        }
      }

      const updateSegBar = (segs, norm, cacheKey) => {
        const litCount = Math.round(Math.max(0, Math.min(1, norm || 0)) * segs.length);
        if (this[cacheKey] === litCount) return;
        this[cacheKey] = litCount;
        for (let i = 0; i < segs.length; i++) {
          segs[i].classList.toggle('lit', i < litCount);
        }
      };
      updateSegBar(this.thrSegs, p.throttle, '_lastThrLit');
      updateSegBar(this.brkSegs, p.brake, '_lastBrkLit');
      updateSegBar(this.hbSegs, p.handbrakeBlend, '_lastHbLit');

      // Rotating steering wheel icon + glowing rim arc (dirty-checked)
      const steerNorm = Math.max(-1, Math.min(1, p.steerNormalized || 0));
      const wheelRotQ = Math.round(steerNorm * 260) * 0.5;
      if (this.el.uniSteerWheel && this._lastWheelRotQ !== wheelRotQ) {
        this._lastWheelRotQ = wheelRotQ;
        this.el.uniSteerWheel.setAttribute('transform', `rotate(${wheelRotQ.toFixed(1)} 32 32)`);
      }
      const arcColor = driftActive ? '#fb923c' : '#38bdf8';
      if (this.el.uniSteerArc && (this._lastSteerArcQ !== wheelRotQ || this._lastSteerArcCol !== arcColor)) {
        this._lastSteerArcQ = wheelRotQ;
        this._lastSteerArcCol = arcColor;
        const absN = Math.abs(steerNorm);
        if (absN < 0.03) {
          this.el.uniSteerArc.setAttribute('d', '');
        } else {
          const rArc = 28;
          const startA = -Math.PI * 0.5;
          const endA = startA + steerNorm * Math.PI * 0.72;
          const x1 = 32 + Math.cos(startA) * rArc;
          const y1 = 32 + Math.sin(startA) * rArc;
          const x2 = 32 + Math.cos(endA) * rArc;
          const y2 = 32 + Math.sin(endA) * rArc;
          const sweep = steerNorm >= 0 ? 1 : 0;
          this.el.uniSteerArc.setAttribute('d', `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${rArc} ${rArc} 0 0 ${sweep} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
          this.el.uniSteerArc.setAttribute('stroke', arcColor);
        }
      }
      if (this.el.uniSteerDeg) {
        const degVal = Math.round(((p.steerAngle || 0) * 180) / Math.PI);
        if (this._lastSteerDeg !== degVal) {
          this._lastSteerDeg = degVal;
          this.el.uniSteerDeg.textContent = `${degVal > 0 ? '+' : ''}${degVal}°`;
        }
      }

      if (this.el.uniSpeed) {
        const spdStr = String(Math.round(p.getSpeedKmh()));
        if (this._lastSpdStr !== spdStr) { this._lastSpdStr = spdStr; this.el.uniSpeed.textContent = spdStr; }
      }

      // Horizontal 22-segment RPM Bar (dirty-checked)
      const redline = (p.carDef && p.carDef.redline) || 7800;
      const idleRpm = (p.carDef && p.carDef.idleRpm) || 800;
      const rpmFrac = Math.max(0, Math.min(1, (p.rpm - idleRpm * 0.6) / Math.max(1000, redline - idleRpm * 0.6)));
      const rpmLit = Math.round(rpmFrac * this.rpmSegs.length);
      if (this._lastRpmLit !== rpmLit) {
        this._lastRpmLit = rpmLit;
        for (let i = 0; i < this.rpmSegs.length; i++) {
          const seg = this.rpmSegs[i];
          const isLit = i < rpmLit;
          const fracI = i / this.rpmSegs.length;
          seg.className = isLit
            ? fracI >= 0.85
              ? 'lit red'
              : fracI >= 0.70
                ? 'lit warn'
                : fracI >= 0.45
                  ? 'lit mid'
                  : 'lit'
            : '';
        }
      }

      // Dynamic gear strip (R 1..N matching each car's real 5~8 speed gearbox)
      const maxGear = p.getMaxGear ? p.getMaxGear() : (ApexGP.Cars && ApexGP.Cars.getMaxGear ? ApexGP.Cars.getMaxGear(p.carDef) : 6);
      if (this.el.uniGearsWrap && this._gearStripMax !== maxGear) {
        this._gearStripMax = maxGear;
        let gHtml = '<span data-gear="-1">R</span>';
        for (let g = 1; g <= maxGear; g++) {
          gHtml += `<span data-gear="${g}">${g}</span>`;
        }
        this.el.uniGearsWrap.innerHTML = gHtml;
        this.el.uniGearsWrap.classList.toggle('gears-7', maxGear === 7);
        this.el.uniGearsWrap.classList.toggle('gears-8', maxGear >= 8);
        this.gearEls = Array.from(this.el.uniGearsWrap.querySelectorAll('[data-gear]'));
      }
      const curGear = p.gear === -1 ? -1 : Math.max(1, Math.min(maxGear, p.gear || 1));
      if (this._lastCurGear !== curGear) {
        this._lastCurGear = curGear;
        for (let i = 0; i < this.gearEls.length; i++) {
          const gEl = this.gearEls[i];
          gEl.classList.toggle('active', Number(gEl.dataset.gear) === curGear);
        }
      }

      if (this.lowSpecMode) {
        this._lowSpecHudAccum = (this._lowSpecHudAccum || 0) + dt;
        if (!this._lowSpecHudDrawnOnce || this._lowSpecHudAccum >= 0.04) {
          this._lowSpecHudDrawnOnce = true;
          this._lowSpecHudAccum = 0;
          this.drawDriftGauge(p);
          this.drawTelemetryMonitor(p);
          this.drawTireGripMonitor(p);
          this.drawNavMinimap(state);
          if (this.detailWidgetsVisible || this.hudEditMode) {
            this.drawMinimap(state);
          }
        }
      } else {
        this.drawDriftGauge(p);
        this.drawTelemetryMonitor(p);
        this.drawTireGripMonitor(p);
        this._hudCanvasAccum = (this._hudCanvasAccum || 0) + dt;
        if (!this._hudCanvasInit || this._hudCanvasAccum >= 0.032) {
          this._hudCanvasInit = true;
          this._hudCanvasAccum = 0;
          this.drawNavMinimap(state);
        }
        if (this.detailWidgetsVisible || this.hudEditMode) {
          this.drawMinimap(state);
        }
      }
      this.updateStandings(state.standings, dt);
      this.updateGhostBanner(state.ghostTimer || 0);
    }

    drawDriftGauge(phys) {
      const wrap = this.el.driftGaugeWrap;
      const ctx = this.driftGaugeCtx;
      if (!wrap || !ctx) return;

      const hasPhys = !!phys;
      const absRawSlipLive = hasPhys ? Math.abs(phys.slipAngleDeg || 0) : 0;
      const speedKmh = hasPhys && phys.getSpeedKmh ? phys.getSpeedKmh() : 0;
      const liveActive = hasPhys && (phys.isDrifting || (absRawSlipLive >= 7.5 && speedKmh > 25));
      this._lastDriftActive = liveActive;

      const editPreview = this.hudEditMode && !liveActive;
      const active = liveActive || editPreview;

      wrap.classList.toggle('visible', active);
      if (!active) return;

      const effPhys = editPreview
        ? {
            slipAngleDeg: this.lastDriftGaugeSide === 'right' ? 26 : -26,
            driftDir: this.lastDriftGaugeSide === 'right' ? -1 : 1,
            driftZone: 'optimal',
            driftAngleOptMin: 14,
            driftAngleOptMax: 30,
            driftAngleDeepMax: 39,
            driftBoostReady: 0.72
          }
        : phys;
      const absRawSlip = editPreview ? 26 : absRawSlipLive;

      // Directional placement requested by user:
      //  - Left drift  (driftDir < 0, slipAngleDeg > 0) -> RIGHT side ('right')
      //  - Right drift (driftDir > 0, slipAngleDeg < 0) -> LEFT side  ('left')
      const dirSign = effPhys.driftDir !== 0 ? effPhys.driftDir : -Math.sign(effPhys.slipAngleDeg || 0);
      const side = dirSign < 0 ? 'right' : dirSign > 0 ? 'left' : this.lastDriftGaugeSide;
      const sideChanged = side !== this.lastDriftGaugeSide;
      this.lastDriftGaugeSide = side;

      wrap.classList.toggle('drift-side-left', side === 'left');
      wrap.classList.toggle('drift-side-right', side === 'right');

      // Mirror custom horizontal edgeInset automatically when drift side switches
      if (this.hudLayout && this.hudLayout.drift_gauge && !wrap.classList.contains('hud-dragging')) {
        if (sideChanged || !wrap.classList.contains('hud-positioned')) {
          this.applyWidgetLayout(wrap, this.hudLayout.drift_gauge);
        }
      }

      const { w, h } = this.prepareHiDpiCanvas(this.el.driftGaugeCanvas, ctx, 176, 236, 'drift_gauge');
      ctx.clearRect(0, 0, w, h);

      const isRightSide = side === 'right';
      const maxDeg = 46;
      const absSlip = Math.min(maxDeg, absRawSlip);

      // Vertical crescent arc curving outward away from car center (pure frameless gauge, zero box)
      const r = 104;
      const cy = h * 0.52;
      const cx = isRightSide ? 24 : w - 24;
      const startAng = isRightSide ? Math.PI * 0.34 : Math.PI * 0.66;
      const endAng = isRightSide ? -Math.PI * 0.34 : Math.PI * 1.34;
      const ccw = isRightSide;
      const degToAng = (deg) => {
        const f = Math.max(0, Math.min(1, deg / maxDeg));
        return startAng + (endAng - startAng) * f;
      };

      const zoneColor =
        effPhys.driftZone === 'optimal'
          ? '#4ade80'
          : effPhys.driftZone === 'deep'
            ? '#fbbf24'
            : effPhys.driftZone === 'over'
              ? '#f87171'
              : '#38bdf8';

      ctx.save();
      // 1. Subtle dark translucent arc rail
      ctx.beginPath();
      ctx.arc(cx, cy, r, startAng, endAng, ccw);
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(8, 12, 22, 0.48)';
      ctx.stroke();

      // 2. Subtle colored zone guide segments (car-specific shallow / optimal / deep / over bounds)
      const gz = effPhys.driftGaugeZones || { shallow: 12, optimal: 28, deep: 38, max: maxDeg };
      const zones = [
        { from: 0, to: gz.shallow, color: 'rgba(56, 189, 248, 0.30)' },
        { from: gz.shallow, to: gz.optimal, color: 'rgba(74, 222, 128, 0.36)' },
        { from: gz.optimal, to: gz.deep, color: 'rgba(251, 191, 36, 0.36)' },
        { from: gz.deep, to: maxDeg, color: 'rgba(248, 113, 113, 0.40)' }
      ];
      zones.forEach((z) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, degToAng(z.from), degToAng(z.to), ccw);
        ctx.lineWidth = 8;
        ctx.lineCap = 'butt';
        ctx.strokeStyle = z.color;
        ctx.stroke();
      });

      // 3. Glowing filled progress arc
      const curAng = degToAng(absSlip);
      ctx.beginPath();
      ctx.arc(cx, cy, r, startAng, curAng, ccw);
      ctx.lineWidth = 9.5;
      ctx.lineCap = 'round';
      ctx.shadowColor = zoneColor;
      ctx.shadowBlur = 14;
      ctx.strokeStyle = zoneColor;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 4. Crisp tick notches at dynamic shallow / optimal / deep zone boundaries
      [gz.shallow, gz.optimal, gz.deep].forEach((markDeg) => {
        const a = degToAng(markDeg);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
        ctx.lineTo(cx + Math.cos(a) * (r + 8), cy + Math.sin(a) * (r + 8));
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.stroke();
      });

      // 5. Glowing needle indicator pip
      const px = cx + Math.cos(curAng) * r;
      const py = cy + Math.sin(curAng) * r;
      ctx.beginPath();
      ctx.arc(px, py, 6.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = zoneColor;
      ctx.shadowBlur = 14;
      ctx.fill();
      ctx.shadowBlur = 0;

      // 6. Floating typographic angle & zone label (zero box)
      const textX = isRightSide ? cx + 46 : cx - 46;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
      ctx.shadowBlur = 8;

      ctx.fillStyle = '#ffffff';
      ctx.font = 'italic 900 30px Inter, sans-serif';
      ctx.fillText(`${Math.round(absSlip)}°`, textX, cy - 8);

      const zoneLabels = {
        optimal: 'OPTIMAL',
        deep: 'DEEP',
        over: 'OVER!',
        shallow: 'DRIFT'
      };
      ctx.fillStyle = zoneColor;
      ctx.font = '900 10.5px Inter, sans-serif';
      ctx.fillText(zoneLabels[effPhys.driftZone] || 'DRIFT', textX, cy + 16);

      if ((effPhys.driftDuration || 0) >= 0.4) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
        ctx.font = '700 9.5px "JetBrains Mono", monospace';
        ctx.fillText(`${effPhys.driftDuration.toFixed(1)}s`, textX, cy + 31);
      }
      ctx.restore();
    }

    drawTelemetryMonitor(phys) {
      // Legacy hook preserved for compatibility; weight-transfer G-Force is now overlaid inside drawTireGripMonitor()
      if (!this.telemetryCtx || !this.el.telemetryCanvas) return;
    }

    drawTireGripMonitor(phys) {
      const ctx = this.tireGripCtx;
      if (!ctx || !this.el.tireGripCanvas) return;
      const { w, h } = this.prepareHiDpiCanvas(this.el.tireGripCanvas, ctx, 112, 134, 'unified');
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.5;
      const gMaxR = 46;

      // 1. Real Weight-Transfer Vector from Actual 4-Wheel Vertical Loads
      //    Brake -> front (UP, -Y) | Accel -> rear (DOWN, +Y)
      //    Right turn -> left outer (LEFT, -X) | Left turn -> right outer (RIGHT, +X)
      const wheels = phys.wheels || {
        fl: { load: 0.5, grip: 0 },
        fr: { load: 0.5, grip: 0 },
        rl: { load: 0.5, grip: 0 },
        rr: { load: 0.5, grip: 0 }
      };
      const sumL = Math.max(0.08, wheels.fl.load + wheels.fr.load + wheels.rl.load + wheels.rr.load);
      const shiftX =
        typeof phys.weightShiftX === 'number'
          ? phys.weightShiftX
          : ((wheels.fr.load + wheels.rr.load) - (wheels.fl.load + wheels.rl.load)) / sumL;
      const shiftY =
        typeof phys.weightShiftY === 'number'
          ? phys.weightShiftY
          : ((wheels.rl.load + wheels.rr.load) - (wheels.fl.load + wheels.fr.load)) / sumL;

      const normX = shiftX / 0.40;
      const normY = shiftY / 0.44;
      const rawMag = Math.hypot(normX, normY);
      const clampedMag = Math.min(1.0, rawMag);
      const gx = cx + (rawMag > 1e-4 ? (normX / rawMag) * clampedMag : 0) * gMaxR;
      const gy = cy + (rawMag > 1e-4 ? (normY / rawMag) * clampedMag : 0) * gMaxR;

      // Dynamic state color: Braking (crimson-coral) / Cornering & Drift (vivid amber-orange) / Accel (electric cyan)
      const isBrakingLoad = (phys.brake || 0) > 0.14 || (phys.longG || 0) < -0.28 || shiftY < -0.11;
      const isHeavyCorner = !!phys.isDrifting || Math.abs(phys.latG || 0) > 0.52 || Math.abs(shiftX) > 0.13;
      const isTrailBrake = isBrakingLoad && isHeavyCorner;

      let accentHex = '#38bdf8';
      let accentRgb = '56, 189, 248';
      if (isTrailBrake) {
        accentHex = '#fb7185';
        accentRgb = '251, 113, 133';
      } else if (isBrakingLoad) {
        accentHex = '#f43f5e';
        accentRgb = '244, 63, 94';
      } else if (phys.isDrifting) {
        accentHex = '#fb923c';
        accentRgb = '251, 146, 60';
      } else if (isHeavyCorner) {
        accentHex = '#f59e0b';
        accentRgb = '245, 158, 11';
      }

      // 2. Background Concentric Weight-Transfer / G-Force Reticle Rings + Directional Glow Arc
      [0.36, 0.68, 1.0].forEach((frac, idx) => {
        ctx.beginPath();
        ctx.arc(cx, cy, gMaxR * frac, 0, Math.PI * 2);
        ctx.lineWidth = idx === 2 ? 1.35 : 0.85;
        ctx.strokeStyle =
          idx === 2
            ? `rgba(${accentRgb}, ${(0.24 + clampedMag * 0.28).toFixed(3)})`
            : 'rgba(255, 255, 255, 0.10)';
        ctx.stroke();
      });

      ctx.beginPath();
      ctx.moveTo(cx - gMaxR - 4, cy);
      ctx.lineTo(cx + gMaxR + 4, cy);
      ctx.moveTo(cx, cy - gMaxR - 4);
      ctx.lineTo(cx, cy + gMaxR + 4);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
      ctx.lineWidth = 0.95;
      ctx.stroke();

      // Highlighted directional arc on outer ring pointing toward loaded tires
      if (clampedMag > 0.12) {
        const ang = Math.atan2(gy - cy, gx - cx);
        const arcHalf = 0.34 + clampedMag * 0.32;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, gMaxR, ang - arcHalf, ang + arcHalf);
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 3.0;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // Strong radial load-concentration glow on the loaded quadrant
      if (clampedMag > 0.06) {
        const glowR = 35 + clampedMag * 16;
        const glowGrad = ctx.createRadialGradient(gx, gy, 2, gx, gy, glowR);
        glowGrad.addColorStop(0, `rgba(${accentRgb}, ${(0.18 + 0.38 * clampedMag).toFixed(3)})`);
        glowGrad.addColorStop(0.55, `rgba(${accentRgb}, ${(0.08 + 0.16 * clampedMag).toFixed(3)})`);
        glowGrad.addColorStop(1, `rgba(${accentRgb}, 0)`);
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(gx, gy, glowR, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Taller, Bolder Car Chassis Silhouette + Front/Rear Axles
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(cx - 15, cy - 43, 30, 86, 8);
      ctx.fill();
      ctx.stroke();

      // Windshield visor (marks front orientation clearly)
      ctx.fillStyle = isBrakingLoad ? 'rgba(244, 63, 94, 0.32)' : 'rgba(56, 189, 248, 0.25)';
      ctx.beginPath();
      ctx.roundRect(cx - 10, cy - 21, 20, 11.5, 3);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx - 24, cy - 26);
      ctx.lineTo(cx + 24, cy - 26);
      ctx.moveTo(cx - 24, cy + 26);
      ctx.lineTo(cx + 24, cy + 26);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.19)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // 4. 4-Wheel Tire Grip Blocks (15x27) with Vivid Per-Tire Load Glow, Contrast & Hot Load Bars
      const tireW = 15;
      const tireH = 27;
      const wheelLayouts = [
        { key: 'fl', label: 'FL', x: cx - 36, y: cy - 40, loadSide: -1, isFront: true },
        { key: 'fr', label: 'FR', x: cx + 21, y: cy - 40, loadSide: 1, isFront: true },
        { key: 'rl', label: 'RL', x: cx - 36, y: cy + 13, loadSide: -1, isFront: false },
        { key: 'rr', label: 'RR', x: cx + 21, y: cy + 13, loadSide: 1, isFront: false }
      ];

      wheelLayouts.forEach((wl) => {
        const wState = wheels[wl.key];
        const g = wState.grip || 0;
        const load = wState.load || 0;
        const loadFocus = Math.max(0, Math.min(1, (load - 0.38) / 0.42));
        const tireAlpha = 0.56 + 0.44 * Math.max(0, Math.min(1, load / 0.48));

        let fillCol = '#34d399';
        if (g >= 0.86 || (isBrakingLoad && wl.isFront && loadFocus > 0.72)) {
          fillCol = '#ef4444';
        } else if (g >= 0.52 || (isHeavyCorner && loadFocus > 0.58)) {
          fillCol = '#fb923c';
        } else if (isBrakingLoad && wl.isFront && loadFocus > 0.35) {
          fillCol = '#f59e0b';
        }

        if (loadFocus > 0.16) {
          const tCx = wl.x + tireW * 0.5;
          const tCy = wl.y + tireH * 0.5;
          const haloRgb =
            g >= 0.85 || (isBrakingLoad && wl.isFront)
              ? '244, 63, 94'
              : isHeavyCorner
                ? '251, 146, 60'
                : '56, 189, 248';
          const haloR = 18 + loadFocus * 8;
          const halo = ctx.createRadialGradient(tCx, tCy, 2, tCx, tCy, haloR);
          halo.addColorStop(0, `rgba(${haloRgb}, ${(0.48 * loadFocus).toFixed(3)})`);
          halo.addColorStop(1, `rgba(${haloRgb}, 0)`);
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(tCx, tCy, haloR, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.globalAlpha = tireAlpha;
        ctx.fillStyle = fillCol;
        ctx.beginPath();
        ctx.roundRect(wl.x, wl.y, tireW, tireH, 3.5);
        ctx.fill();

        ctx.strokeStyle =
          loadFocus > 0.35
            ? `rgba(255, 255, 255, ${(0.55 + loadFocus * 0.42).toFixed(2)})`
            : 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 0.95 + loadFocus * 0.95;
        ctx.stroke();

        // Outer vertical load bar (3.8 x 27) with dynamic heat color
        const barW = 3.8;
        const lx = wl.loadSide < 0 ? wl.x - 6.8 : wl.x + tireW + 3.0;
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(lx, wl.y, barW, tireH);
        const lFill = Math.max(2.5, Math.min(tireH, load * tireH));
        const barCol =
          load > 0.76
            ? (isBrakingLoad && wl.isFront ? '#fb7185' : '#fb923c')
            : load > 0.58
              ? '#fbbf24'
              : '#38bdf8';
        ctx.fillStyle = barCol;
        ctx.fillRect(lx, wl.y + (tireH - lFill), barW, lFill);

        ctx.fillStyle = '#090d16';
        ctx.font = '900 8px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(wl.label, wl.x + tireW * 0.5, wl.y + tireH * 0.5);
        ctx.restore();
      });

      // 5. Overlaid Real Weight-Transfer G-Force Vector, Trail & Load Ball
      if (clampedMag > 0.04) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(gx, gy);
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = `rgba(${accentRgb}, ${(0.76 + clampedMag * 0.24).toFixed(2)})`;
        ctx.stroke();
        ctx.restore();
      }

      this.gTrail.push({ x: gx, y: gy, rgb: accentRgb });
      if (this.gTrail.length > 10) this.gTrail.shift();
      for (let i = 0; i < this.gTrail.length - 1; i++) {
        const t = this.gTrail[i];
        const frac = (i + 1) / this.gTrail.length;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 1.5 + frac * 2.3, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${t.rgb || accentRgb}, ${(frac * 0.48).toFixed(3)})`;
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(gx, gy, 7.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${accentRgb}, 0.24)`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(gx, gy, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = accentHex;
      ctx.fill();
      ctx.lineWidth = 1.7;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    drawTachometer(phys) {
      const ctx = this.tachoCtx;
      if (!ctx || !this.el.tachoCanvas) return;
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
        const pulse = 0.72 + 0.28 * Math.sin(phys.absActive ? (phys.absPhase || 0) : (phys.tcsPhase || 0));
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
      if (this._lastMinimapTrackId !== track.id) {
        this._lastMinimapTrackId = track.id;
        if (this.el.minimapTrackName) {
          this.el.minimapTrackName.textContent = track.name || 'COURSE MAP';
        }
        if (this.el.minimapTrackMeta) {
          const kmTxt = `${(track.totalLength / 1000).toFixed(2)}km`;
          const elevTxt =
            Math.abs(track.netElevationDelta || 0) >= 20
              ? ` · ${track.netElevationDelta > 0 ? `+${track.netElevationDelta}m↑` : `${track.netElevationDelta}m↓`}`
              : (track.elevationSpan || 0) >= 4
                ? ` · 고저 ${track.elevationSpan}m`
                : '';
          this.el.minimapTrackMeta.textContent = `${kmTxt}${elevTxt}`;
        }
      }
      const ctx = this.minimapCtx;
      if (!ctx || !this.el.minimapCanvas) return;
      const { w, h, dpr } = this.prepareHiDpiCanvas(this.el.minimapCanvas, ctx, 180, 136, 'minimap');
      ctx.clearRect(0, 0, w, h);

      const pad = 14;
      const b = track.bounds;
      const spanX = Math.max(1, b.maxX - b.minX);
      const spanZ = Math.max(1, b.maxZ - b.minZ);
      const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
      const offX = (w - spanX * scale) * 0.5 - b.minX * scale;
      const offY = (h - spanZ * scale) * 0.5 - b.minZ * scale;

      const mapX = (wx) => wx * scale + offX;
      const mapY = (wz) => (track.isOpenArena ? (h - (wz * scale + offY)) : (wz * scale + offY));

      const cacheKey = `${track.id}|${this.el.minimapCanvas.width}|${this.el.minimapCanvas.height}`;
      if (!this._minimapBgCanvas) {
        this._minimapBgCanvas = document.createElement('canvas');
      }
      if (this._minimapBgKey !== cacheKey) {
        this._minimapBgKey = cacheKey;
        const bgCv = this._minimapBgCanvas;
        bgCv.width = this.el.minimapCanvas.width;
        bgCv.height = this.el.minimapCanvas.height;
        const bgCtx = bgCv.getContext('2d');
        bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        bgCtx.clearRect(0, 0, w, h);

        if (track.isOpenArena && track.arenaZones) {
          const halfA = track.arenaHalfSize || 176;
          bgCtx.save();
          const x0 = mapX(-halfA), x1 = mapX(halfA), y0 = mapY(halfA), y1 = mapY(-halfA);
          bgCtx.fillStyle = 'rgba(15, 23, 42, 0.72)';
          bgCtx.fillRect(x0, y0, x1 - x0, y1 - y0);
          bgCtx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
          bgCtx.lineWidth = 2;
          bgCtx.strokeRect(x0, y0, x1 - x0, y1 - y0);

          track.arenaZones.forEach((z) => {
            bgCtx.fillStyle = z.color;
            bgCtx.globalAlpha = 0.42;
            bgCtx.strokeStyle = z.color;
            bgCtx.lineWidth = 1.1;
            if (z.r) {
              bgCtx.beginPath();
              bgCtx.arc(mapX(z.cx), mapY(z.cz), z.r * scale, 0, Math.PI * 2);
              bgCtx.fill();
              bgCtx.globalAlpha = 0.85;
              bgCtx.stroke();
            } else {
              const zx0 = mapX(z.x0), zx1 = mapX(z.x1), zy0 = mapY(z.z1), zy1 = mapY(z.z0);
              bgCtx.fillRect(zx0, zy0, zx1 - zx0, zy1 - zy0);
              bgCtx.globalAlpha = 0.85;
              bgCtx.strokeRect(zx0, zy0, zx1 - zx0, zy1 - zy0);
            }
          });
          bgCtx.restore();
        } else {
          const traceTrack = () => {
            bgCtx.beginPath();
            for (let i = 0; i < track.samples; i++) {
              const pt = track.points[i];
              const px = mapX(pt.x);
              const py = mapY(pt.z);
              if (i === 0) bgCtx.moveTo(px, py);
              else bgCtx.lineTo(px, py);
            }
            if (!track.isPointToPoint) bgCtx.closePath();
          };
          bgCtx.save();
          bgCtx.lineJoin = 'round';
          bgCtx.lineCap = 'round';
          traceTrack();
          bgCtx.lineWidth = 8.4;
          bgCtx.strokeStyle = 'rgba(2, 6, 16, 0.58)';
          bgCtx.stroke();
          traceTrack();
          bgCtx.lineWidth = 5.6;
          bgCtx.strokeStyle = 'rgba(226, 238, 252, 0.88)';
          bgCtx.stroke();
          traceTrack();
          bgCtx.lineWidth = 2.8;
          bgCtx.strokeStyle = 'rgba(51, 65, 85, 0.92)';
          bgCtx.stroke();

          const sf = track.getPointAtProgress(0);
          const sfX = mapX(sf.point.x);
          const sfY = mapY(sf.point.z);
          bgCtx.fillStyle = track.isPointToPoint ? '#22c55e' : '#ef4444';
          bgCtx.fillRect(sfX - 3.2, sfY - 3.2, 6.4, 6.4);
          bgCtx.strokeStyle = '#ffffff';
          bgCtx.lineWidth = 1;
          bgCtx.strokeRect(sfX - 3.2, sfY - 3.2, 6.4, 6.4);
          if (track.isPointToPoint) {
            const fin = track.getPointAtProgress(1);
            const fx = mapX(fin.point.x);
            const fy = mapY(fin.point.z);
            bgCtx.fillStyle = '#ef4444';
            bgCtx.fillRect(fx - 3.2, fy - 3.2, 6.4, 6.4);
            bgCtx.strokeRect(fx - 3.2, fy - 3.2, 6.4, 6.4);
          }
          bgCtx.restore();
        }
      }

      ctx.drawImage(this._minimapBgCanvas, 0, 0, w, h);

      if (track.isOpenArena) {
        if (state.remoteVehicles && state.remoteVehicles.length > 0) {
          for (let i = 0; i < state.remoteVehicles.length; i++) {
            const rv = state.remoteVehicles[i];
            if (!rv || !isFinite(rv.x) || !isFinite(rv.z)) continue;
            const rx = mapX(rv.x), ry = mapY(rv.z);
            ctx.beginPath();
            ctx.arc(rx, ry, rv.isAi ? 4.0 : 4.6, 0, Math.PI * 2);
            ctx.fillStyle = rv.paintHex || (rv.isAi ? '#f59e0b' : '#38bdf8');
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = rv.isAi ? '#fde68a' : '#ffffff';
            ctx.stroke();
          }
        }
        const p = state.playerPhys;
        if (p && state.mode !== 'ai_style_battle') {
          const px = mapX(p.x), py = mapY(p.z);
          ctx.beginPath();
          ctx.arc(px, py, 5.2, 0, Math.PI * 2);
          ctx.fillStyle = '#22c55e';
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        }
        return;
      }

      if (state.ghostSample) {
        ctx.beginPath();
        ctx.arc(mapX(state.ghostSample.x), mapY(state.ghostSample.z), 3.6, 0, Math.PI * 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fill();
      }

      if (state.aiDrivers) {
        for (let i = 0; i < state.aiDrivers.length; i++) {
          const ai = state.aiDrivers[i];
          const ax = mapX(ai.phys.x);
          const ay = mapY(ai.phys.z);
          ctx.beginPath();
          ctx.arc(ax, ay, 3.8, 0, Math.PI * 2);
          ctx.fillStyle = ai.color || '#f59e0b';
          ctx.fill();
          ctx.lineWidth = 1.1;
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.stroke();
        }
      }

      if (state.remoteVehicles && state.remoteVehicles.length > 0) {
        for (let i = 0; i < state.remoteVehicles.length; i++) {
          const rv = state.remoteVehicles[i];
          if (!rv || !isFinite(rv.x) || !isFinite(rv.z)) continue;
          const rx = mapX(rv.x);
          const ry = mapY(rv.z);
          ctx.beginPath();
          ctx.arc(rx, ry, rv.isAi ? 4.0 : 4.6, 0, Math.PI * 2);
          ctx.fillStyle = rv.paintHex || (rv.isAi ? '#f59e0b' : '#38bdf8');
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = rv.isAi ? '#fde68a' : '#ffffff';
          ctx.stroke();
        }
      }

      const p = state.playerPhys;
      if (p && state.mode !== 'ai_style_battle') {
        const px = mapX(p.x);
        const py = mapY(p.z);
        ctx.beginPath();
        ctx.arc(px, py, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = '#22c55e';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
    }

    updateStandings(standings, dt) {
      const listEl = this.el.standingsList;
      if (!listEl || !standings || !Array.isArray(standings.rows)) return;

      this.standingsTimer -= dt || 0.016;
      const modeChanged = standings.mode !== this.lastStandingsMode;
      const countChanged = standings.rows.length !== this.lastStandingsRows;
      if (!modeChanged && !countChanged && this.standingsTimer > 0) return;
      this.standingsTimer = 0.08;
      this.lastStandingsMode = standings.mode;
      this.lastStandingsRows = standings.rows.length;

      if (this.el.standingsTitle) {
        const nextTitle =
          standings.mode === 'time_attack'
            ? 'CHECKPOINT SPLIT'
            : standings.mode === 'ai_style_battle'
              ? 'BATTLE STANDINGS'
              : 'RACE STANDINGS';
        if (this.el.standingsTitle.textContent !== nextTitle) {
          this.el.standingsTitle.textContent = nextTitle;
        }
      }
      if (this.el.standingsCpBadge) {
        const nextCp = `CP ${standings.cpIndex || 1}/${standings.cpTotal || 8}`;
        if (this.el.standingsCpBadge.textContent !== nextCp) {
          this.el.standingsCpBadge.textContent = nextCp;
        }
      }

      if (!this._standingsRowPool) this._standingsRowPool = [];
      const pool = this._standingsRowPool;
      const rows = standings.rows;
      const count = rows.length;

      // Also clear any non-pooled leftover children if DOM was externally reset
      if (pool.length === 0 && listEl.children.length > 0) {
        listEl.textContent = '';
      }

      for (let i = 0; i < count; i++) {
        const r = rows[i];
        let entry = pool[i];
        if (!entry) {
          const rowEl = document.createElement('div');
          rowEl.className = 'standing-row';
          const rankEl = document.createElement('span');
          rankEl.className = 'standing-rank';
          const dotEl = document.createElement('span');
          dotEl.className = 'standing-dot';
          const nameEl = document.createElement('span');
          nameEl.className = 'standing-name';
          const gapEl = document.createElement('span');
          gapEl.className = 'standing-gap';
          rowEl.appendChild(rankEl);
          rowEl.appendChild(dotEl);
          rowEl.appendChild(nameEl);
          rowEl.appendChild(gapEl);
          entry = {
            rowEl,
            rankEl,
            dotEl,
            nameEl,
            gapEl,
            rowCls: 'standing-row',
            rankCls: 'standing-rank',
            rankText: '',
            dotBg: '',
            nameText: '',
            gapCls: 'standing-gap',
            gapText: ''
          };
          pool[i] = entry;
        }
        if (entry.rowEl.parentNode !== listEl) {
          listEl.appendChild(entry.rowEl);
        }

        const rankCls =
          r.rank === 1 && standings.mode !== 'time_attack'
            ? 'standing-rank p1'
            : r.rank === 2 && standings.mode !== 'time_attack'
              ? 'standing-rank p2'
              : r.rank === 3 && standings.mode !== 'time_attack'
                ? 'standing-rank p3'
                : 'standing-rank';
        const rowCls = r.isPlayer ? 'standing-row is-player' : 'standing-row';
        const gapCls = r.gapState ? `standing-gap ${r.gapState}` : 'standing-gap';
        const rankText = String(r.rankLabel != null ? r.rankLabel : (r.rank != null ? r.rank : ''));
        const dotBg = safeCssColor(r.color, '#38bdf8');
        const nameText = r.name != null ? String(r.name) : '';
        const gapText = r.gapText != null ? String(r.gapText) : '';

        if (entry.rowCls !== rowCls) {
          entry.rowCls = rowCls;
          entry.rowEl.className = rowCls;
        }
        if (entry.rankCls !== rankCls) {
          entry.rankCls = rankCls;
          entry.rankEl.className = rankCls;
        }
        if (entry.rankText !== rankText) {
          entry.rankText = rankText;
          entry.rankEl.textContent = rankText;
        }
        if (entry.dotBg !== dotBg) {
          entry.dotBg = dotBg;
          entry.dotEl.style.background = dotBg;
        }
        if (entry.nameText !== nameText) {
          entry.nameText = nameText;
          entry.nameEl.textContent = nameText;
        }
        if (entry.gapCls !== gapCls) {
          entry.gapCls = gapCls;
          entry.gapEl.className = gapCls;
        }
        if (entry.gapText !== gapText) {
          entry.gapText = gapText;
          entry.gapEl.textContent = gapText;
        }
      }

      while (listEl.children.length > count) {
        listEl.removeChild(listEl.lastChild);
      }
    }

    drawNavMinimap(state) {
      const track = state.track;
      const p = state.playerPhys;
      const ctx = this.navmapCtx;
      const canvas = this.el.navmapCanvas;
      if (!track || !p || !ctx || !canvas) return;

      const { w, h } = this.prepareHiDpiCanvas(canvas, ctx, 168, 168, 'navmap');
      ctx.clearRect(0, 0, w, h);

      const speedKmh = p.getSpeedKmh();
      const speedNorm = Math.max(0, Math.min(1, (speedKmh - 35) / 210));
      const lookAheadM = 175 + speedNorm * 85; // visible forward horizon in semi-3D perspective

      // Semi-3D tilted GPS camera (Naver Map style): slightly zooms out smoothly at high speed
      const cx = w * 0.5;
      const anchorY = h * 0.77;
      const camBack = 54 + speedNorm * 14;
      const camH = 50 + speedNorm * 12;
      const pitch = (35.5 * Math.PI) / 180;
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const focal = 152;

      const projectRaw = (fwd, right) => {
        const dz = fwd + camBack;
        const zEye = dz * cosP + camH * sinP;
        const yEye = dz * sinP - camH * cosP;
        if (zEye < 5.0) return null;
        return {
          x: cx + (right / zEye) * focal,
          y: h * 0.5 - (yEye / zEye) * focal,
          s: focal / zEye,
          zEye
        };
      };
      const p0 = projectRaw(0, 0);
      const yShift = p0 ? anchorY - p0.y : 0;

      const sinH = Math.sin(p.heading);
      const cosH = Math.cos(p.heading);
      // Player forward = (sinH, cosH), driver's right = (-cosH, sinH)
      const toNav3D = (wx, wz) => {
        const dx = wx - p.x;
        const dz = wz - p.z;
        const fwd = dx * sinH + dz * cosH;
        const right = dx * -cosH + dz * sinH;
        const pr = projectRaw(fwd, right);
        if (!pr) return null;
        return { x: pr.x, y: pr.y + yShift, s: pr.s, fwd, right };
      };

      // Circular radar clip
      ctx.save();
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.5 - 1, 0, Math.PI * 2);
      ctx.clip();

      // 0. Subtle Naver-Map 3D horizon depth backdrop + perspective ground lines
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0.0, 'rgba(30, 58, 108, 0.42)');
      skyGrad.addColorStop(0.32, 'rgba(15, 25, 46, 0.20)');
      skyGrad.addColorStop(1.0, 'rgba(8, 13, 24, 0.34)');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle perspective horizon rings/lines so 3D tilt is immediately legible
      ctx.strokeStyle = 'rgba(148, 197, 255, 0.085)';
      ctx.lineWidth = 1;
      for (let d = 30; d <= 180; d += 45) {
        const lPt = projectRaw(d, -95);
        const rPt = projectRaw(d, 95);
        if (lPt && rPt) {
          ctx.beginPath();
          ctx.moveTo(lPt.x, lPt.y + yShift);
          ctx.lineTo(rPt.x, rPt.y + yShift);
          ctx.stroke();
        }
      }

      if (track.isOpenArena && track.arenaZones) {
        const halfA = track.arenaHalfSize || 176;
        // Project outer square perimeter + all color-coded proving-ground zones in semi-3D!
        const draw3DPoly = (pts, fillStyle, strokeStyle, lw) => {
          const proj = [];
          for (let i = 0; i < pts.length; i++) {
            const pr = toNav3D(pts[i][0], pts[i][1]);
            if (pr) proj.push(pr);
          }
          if (proj.length < 3) return;
          ctx.beginPath();
          ctx.moveTo(proj[0].x, proj[0].y);
          for (let i = 1; i < proj.length; i++) ctx.lineTo(proj[i].x, proj[i].y);
          ctx.closePath();
          if (fillStyle) { ctx.fillStyle = fillStyle; ctx.fill(); }
          if (strokeStyle) { ctx.strokeStyle = strokeStyle; ctx.lineWidth = lw || 1.4; ctx.stroke(); }
        };
        // Subdivided zone quads so perspective clipping never drops long boxes
        track.arenaZones.forEach((z) => {
          if (z.r) {
            const ringPts = [];
            for (let k = 0; k < 24; k++) {
              const a = (k / 24) * Math.PI * 2;
              ringPts.push([z.cx + Math.cos(a) * z.r, z.cz + Math.sin(a) * z.r]);
            }
            draw3DPoly(ringPts, 'rgba(167, 139, 250, 0.30)', z.color, 1.8);
          } else {
            const steps = 6;
            const dzS = (z.z1 - z.z0) / steps;
            for (let s = 0; s < steps; s++) {
              const za = z.z0 + s * dzS;
              const zb = za + dzS;
              draw3DPoly(
                [[z.x0, za], [z.x1, za], [z.x1, zb], [z.x0, zb]],
                z.color + '44',
                z.color + 'bb',
                1.2
              );
            }
          }
        });
        // Perimeter boundary line segments
        const bSegs = [
          [[-halfA, -halfA], [halfA, -halfA]],
          [[halfA, -halfA], [halfA, halfA]],
          [[halfA, halfA], [-halfA, halfA]],
          [[-halfA, halfA], [-halfA, -halfA]]
        ];
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
        ctx.lineWidth = 2.4;
        bSegs.forEach(([p1, p2]) => {
          for (let s = 0; s < 8; s++) {
            const tA = s / 8, tB = (s + 1) / 8;
            const a = toNav3D(p1[0] + (p2[0] - p1[0]) * tA, p1[1] + (p2[1] - p1[1]) * tA);
            const b = toNav3D(p1[0] + (p2[0] - p1[0]) * tB, p1[1] + (p2[1] - p1[1]) * tB);
            if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
          }
        });

        // Soft top horizon fade + 3D player arrow
        const topFade = ctx.createLinearGradient(0, 0, 0, 36);
        topFade.addColorStop(0, 'rgba(11, 20, 38, 0.72)');
        topFade.addColorStop(1, 'rgba(11, 20, 38, 0.0)');
        ctx.fillStyle = topFade;
        ctx.fillRect(0, 0, w, 36);

        ctx.beginPath();
        ctx.ellipse(cx, anchorY, 10.5, 7.0, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx, anchorY - 8.5);
        ctx.lineTo(cx + 6.4, anchorY + 4.4);
        ctx.lineTo(cx, anchorY + 1.8);
        ctx.lineTo(cx - 6.4, anchorY + 4.4);
        ctx.closePath();
        ctx.fillStyle = '#22c55e';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
        return;
      }

      const n = track.samples;
      const ds = Math.max(track.ds || 4, 1);
      const curIdx = typeof p.splineIndex === 'number' ? p.splineIndex : 0;
      const backSteps = Math.max(6, Math.ceil(32 / ds));
      const fwdSteps = Math.max(30, Math.ceil((lookAheadM + 60) / ds));
      const totalWindow = backSteps + fwdSteps;

      // Generously widened road half-width (intuitive Naver-Map road ribbon width!)
      const visualHalfW = Math.max(track.halfWidth || 7.5, 8.2) * 1.48;
      const curbHalfW = visualHalfW * 1.15;

      const slices = [];
      for (let off = -backSteps; off <= fwdSteps; off++) {
        const rawIdx = curIdx + off;
        if (track.isPointToPoint && (rawIdx < 0 || rawIdx >= n)) continue;
        const idx = ((rawIdx % n) + n) % n;
        const pt = track.points[idx];
        const rt = track.rights[idx];
        const cP = toNav3D(pt.x, pt.z);
        const lP = toNav3D(pt.x - rt.x * visualHalfW, pt.z - rt.z * visualHalfW);
        const rP = toNav3D(pt.x + rt.x * visualHalfW, pt.z + rt.z * visualHalfW);
        const clP = toNav3D(pt.x - rt.x * curbHalfW, pt.z - rt.z * curbHalfW);
        const crP = toNav3D(pt.x + rt.x * curbHalfW, pt.z + rt.z * curbHalfW);
        if (!cP || !lP || !rP || !clP || !crP) continue;
        slices.push({
          off,
          idx,
          c: cP,
          l: lP,
          r: rP,
          cl: clP,
          cr: crP,
          curv: Math.abs((track.curvatures && track.curvatures[idx]) || 0)
        });
      }

      // Group contiguous visible slices into continuous runs to eliminate per-quad AA seams
      const runs = [];
      let curRun = [];
      for (let i = 0; i < slices.length; i++) {
        const s = slices[i];
        if (curRun.length > 0) {
          const prev = curRun[curRun.length - 1];
          if (s.off !== prev.off + 1 || Math.hypot(s.c.x - prev.c.x, s.c.y - prev.c.y) > 95) {
            if (curRun.length >= 2) runs.push(curRun);
            curRun = [];
          }
        }
        curRun.push(s);
      }
      if (curRun.length >= 2) runs.push(curRun);

      // 1. Draw 3D extruded road shadow / shoulder as continuous polygons FAR -> NEAR
      ctx.fillStyle = 'rgba(4, 9, 20, 0.56)';
      for (let rIdx = runs.length - 1; rIdx >= 0; rIdx--) {
        const run = runs[rIdx];
        ctx.beginPath();
        for (let i = 0; i < run.length; i++) {
          const s = run[i];
          const drop = Math.max(1.6, s.c.s * 1.9);
          if (i === 0) ctx.moveTo(s.cl.x, s.cl.y + drop);
          else ctx.lineTo(s.cl.x, s.cl.y + drop);
        }
        for (let i = run.length - 1; i >= 0; i--) {
          const s = run[i];
          const drop = Math.max(1.6, s.c.s * 1.9);
          ctx.lineTo(s.cr.x, s.cr.y + drop);
        }
        ctx.closePath();
        ctx.fill();
      }

      // 2. Draw main wide 3D tapered road surface & outer borders as continuous polygons FAR -> NEAR
      const roadGrad = ctx.createLinearGradient(0, 0, 0, h);
      roadGrad.addColorStop(0.0, 'rgba(205, 224, 246, 0.36)');
      roadGrad.addColorStop(0.35, 'rgba(205, 224, 246, 0.62)');
      roadGrad.addColorStop(0.75, 'rgba(205, 224, 246, 0.86)');
      roadGrad.addColorStop(1.0, 'rgba(205, 224, 246, 0.88)');

      const edgeGrad = ctx.createLinearGradient(0, 0, 0, h);
      edgeGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.48)');
      edgeGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.76)');
      edgeGrad.addColorStop(0.78, 'rgba(255, 255, 255, 0.92)');
      edgeGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.94)');

      for (let rIdx = runs.length - 1; rIdx >= 0; rIdx--) {
        const run = runs[rIdx];
        ctx.fillStyle = roadGrad;
        ctx.beginPath();
        for (let i = 0; i < run.length; i++) {
          const s = run[i];
          if (i === 0) ctx.moveTo(s.l.x, s.l.y);
          else ctx.lineTo(s.l.x, s.l.y);
        }
        for (let i = run.length - 1; i >= 0; i--) {
          const s = run[i];
          ctx.lineTo(s.r.x, s.r.y);
        }
        ctx.closePath();
        ctx.fill();

        // Crisp glowing outer lane borders along left & right edges
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = edgeGrad;
        ctx.beginPath();
        for (let i = 0; i < run.length; i++) {
          const s = run[i];
          if (i === 0) ctx.moveTo(s.l.x, s.l.y);
          else ctx.lineTo(s.l.x, s.l.y);
        }
        for (let i = 0; i < run.length; i++) {
          const s = run[i];
          if (i === 0) ctx.moveTo(s.r.x, s.r.y);
          else ctx.lineTo(s.r.x, s.r.y);
        }
        ctx.stroke();
      }

      // 3. Draw curvature-coded 3D center guidance ribbon (tapers with perspective!)
      ctx.lineCap = 'round';
      for (let i = slices.length - 2; i >= 0; i--) {
        const a = slices[i];
        const b = slices[i + 1];
        if (Math.hypot(b.c.x - a.c.x, b.c.y - a.c.y) > 95) continue;
        const c = Math.max(a.curv, b.curv);
        ctx.lineWidth = Math.max(1.4, Math.min(4.8, a.c.s * 2.1));
        ctx.strokeStyle =
          c >= 0.017
            ? '#ef4444'
            : c >= 0.0085
              ? '#fbbf24'
              : '#0ea5e9';
        ctx.beginPath();
        ctx.moveTo(a.c.x, a.c.y);
        ctx.lineTo(b.c.x, b.c.y);
        ctx.stroke();
      }

      // 4. Start/Finish band projected cleanly across the 3D road
      const sfIdx = track.startIndex;
      const sfDiff = ((sfIdx - curIdx + n + Math.floor(n / 2)) % n) - Math.floor(n / 2);
      if (sfDiff >= -backSteps && sfDiff <= fwdSteps) {
        const sfPt = track.points[sfIdx];
        const sfRight = track.rights[sfIdx];
        const pA = toNav3D(sfPt.x - sfRight.x * visualHalfW, sfPt.z - sfRight.z * visualHalfW);
        const pB = toNav3D(sfPt.x + sfRight.x * visualHalfW, sfPt.z + sfRight.z * visualHalfW);
        if (pA && pB) {
          ctx.beginPath();
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
          ctx.lineWidth = Math.max(2.2, pA.s * 1.8);
          ctx.strokeStyle = '#ef4444';
          ctx.stroke();
        }
      }

      // 5. Scan ahead (+15m..+230m) for the next corner apex & direction
      let cornerInfo = null;
      const scanStart = Math.max(2, Math.ceil(15 / ds));
      const scanEnd = Math.min(totalWindow, Math.ceil(230 / ds));
      let peakIdx = -1;
      let peakCurv = 0;
      let peakDistM = 0;
      for (let off = scanStart; off <= scanEnd; off++) {
        const rawIdx = curIdx + off;
        if (track.isPointToPoint && (rawIdx < 0 || rawIdx >= n)) break;
        const idx = ((rawIdx % n) + n) % n;
        const c = Math.abs((track.curvatures && track.curvatures[idx]) || 0);
        if (c >= 0.0085) {
          let bestOff = off;
          let bestC = c;
          const localLimit = Math.min(scanEnd, off + Math.ceil(55 / ds));
          for (let j = off + 1; j <= localLimit; j++) {
            const jRaw = curIdx + j;
            if (track.isPointToPoint && (jRaw < 0 || jRaw >= n)) break;
            const jIdx = ((jRaw % n) + n) % n;
            const jc = Math.abs((track.curvatures && track.curvatures[jIdx]) || 0);
            if (jc >= bestC) {
              bestC = jc;
              bestOff = j;
            } else if (jc < bestC * 0.72) {
              break;
            }
          }
          const peakRaw = curIdx + bestOff;
          peakIdx = track.isPointToPoint ? Math.max(0, Math.min(n - 1, peakRaw)) : ((peakRaw % n) + n) % n;
          peakCurv = bestC;
          peakDistM = Math.round(off * ds);
          break;
        }
      }

      if (peakIdx >= 0) {
        const prevIdx = track.isPointToPoint ? Math.max(0, peakIdx - 2) : ((peakIdx - 2) % n + n) % n;
        const nextIdx = track.isPointToPoint ? Math.min(n - 1, peakIdx + 2) : (peakIdx + 2) % n;
        const tNext = track.tangents[nextIdx];
        const rBase = track.rights[prevIdx];
        const dotRight = tNext.x * rBase.x + tNext.z * rBase.z;
        const isRightTurn = dotRight >= 0;
        const idealKmh = Math.round(((track.idealSpeed && track.idealSpeed[peakIdx]) || 30) * 3.6);
        const sev = peakCurv >= 0.017 ? 'sharp' : peakCurv >= 0.0115 ? 'medium' : 'gentle';
        cornerInfo = { isRightTurn, peakDistM, idealKmh, sev, peakIdx };

        const apexPt = track.points[peakIdx];
        const apNav = toNav3D(apexPt.x, apexPt.z);
        if (apNav && apNav.x >= -8 && apNav.x <= w + 8 && apNav.y >= -8 && apNav.y <= h + 8) {
          const rx = Math.max(4.5, Math.min(10, apNav.s * 5.8));
          const ry = rx * 0.62; // perspective-foreshortened ground ellipse!
          ctx.beginPath();
          ctx.ellipse(apNav.x, apNav.y, rx, ry, 0, 0, Math.PI * 2);
          ctx.fillStyle =
            sev === 'sharp'
              ? 'rgba(239, 68, 68, 0.34)'
              : sev === 'medium'
                ? 'rgba(245, 158, 11, 0.34)'
                : 'rgba(34, 197, 94, 0.28)';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = sev === 'sharp' ? '#ef4444' : sev === 'medium' ? '#fbbf24' : '#4ade80';
          ctx.stroke();
        }
      }

      // 6. Ghost marker in 3D perspective
      if (state.ghostSample) {
        const gp = toNav3D(state.ghostSample.x, state.ghostSample.z);
        if (gp && gp.x >= 4 && gp.x <= w - 4 && gp.y >= 4 && gp.y <= h - 4) {
          ctx.beginPath();
          ctx.arc(gp.x, gp.y, Math.max(2.6, Math.min(5.2, gp.s * 2.6)), 0, Math.PI * 2);
          ctx.fillStyle = '#38bdf8';
          ctx.fill();
        }
      }

      // 7. Nearby AI rival directional chevrons (perspective-scaled)
      if (state.aiDrivers && state.aiDrivers.length > 0) {
        for (let i = 0; i < state.aiDrivers.length; i++) {
          const ai = state.aiDrivers[i];
          if (!ai || !ai.phys || ai.phys === p) continue;
          const ap = toNav3D(ai.phys.x, ai.phys.z);
          if (!ap || ap.x < 4 || ap.x > w - 4 || ap.y < 4 || ap.y > h - 4) continue;
          const sc = Math.max(0.65, Math.min(1.25, ap.s * 0.62));
          const relAngle = -(ai.phys.heading - p.heading);
          ctx.save();
          ctx.translate(ap.x, ap.y);
          ctx.scale(sc, sc * 0.85);
          ctx.rotate(relAngle);
          ctx.beginPath();
          ctx.moveTo(0, -6.5);
          ctx.lineTo(5.0, 5.0);
          ctx.lineTo(0, 2.5);
          ctx.lineTo(-5.0, 5.0);
          ctx.closePath();
          ctx.fillStyle = ai.color || '#f59e0b';
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
          ctx.restore();
        }
      }

      // 7b. Nearby Multiplayer remote vehicles (humans + host-synced AI)
      if (state.remoteVehicles && state.remoteVehicles.length > 0) {
        for (let i = 0; i < state.remoteVehicles.length; i++) {
          const rv = state.remoteVehicles[i];
          if (!rv || !isFinite(rv.x) || !isFinite(rv.z)) continue;
          const rp = toNav3D(rv.x, rv.z);
          if (!rp || rp.x < 4 || rp.x > w - 4 || rp.y < 4 || rp.y > h - 4) continue;
          const sc = Math.max(0.7, Math.min(1.35, rp.s * 0.68));
          const relAngle = -((rv.heading || 0) - p.heading);
          ctx.save();
          ctx.translate(rp.x, rp.y);
          ctx.scale(sc, sc * 0.85);
          ctx.rotate(relAngle);
          ctx.beginPath();
          ctx.moveTo(0, -7.2);
          ctx.lineTo(5.4, 5.2);
          ctx.lineTo(0, 2.6);
          ctx.lineTo(-5.4, 5.2);
          ctx.closePath();
          ctx.fillStyle = rv.paintHex || (rv.isAi ? '#f59e0b' : '#38bdf8');
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = rv.isAi ? '#fde68a' : '#ffffff';
          ctx.stroke();
          ctx.restore();
        }
      }

      // 8. Soft top horizon fade mask (enhances Naver-Map 3D distance depth)
      const topFade = ctx.createLinearGradient(0, 0, 0, 38);
      topFade.addColorStop(0, 'rgba(11, 20, 38, 0.72)');
      topFade.addColorStop(1, 'rgba(11, 20, 38, 0.0)');
      ctx.fillStyle = topFade;
      ctx.fillRect(0, 0, w, 38);

      // 9. Naver-Map-style 3D Navigation Puck + Forward Vision Cone + Glowing Player Arrow
      // Vision cone ahead of car
      const coneGrad = ctx.createRadialGradient(cx, anchorY, 4, cx, anchorY - 26, 36);
      coneGrad.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
      coneGrad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(cx, anchorY);
      ctx.arc(cx, anchorY, 36, -Math.PI * 0.68, -Math.PI * 0.32);
      ctx.closePath();
      ctx.fill();

      // Grounded 3D oval puck shadow & white rim
      ctx.beginPath();
      ctx.ellipse(cx, anchorY + 2.5, 11.5, 7.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(2, 6, 16, 0.55)';
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(cx, anchorY, 10.5, 7.0, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.stroke();

      // Crisp upward green/white navigation arrow
      ctx.beginPath();
      ctx.moveTo(cx, anchorY - 8.5);
      ctx.lineTo(cx + 6.4, anchorY + 4.4);
      ctx.lineTo(cx, anchorY + 1.8);
      ctx.lineTo(cx - 6.4, anchorY + 4.4);
      ctx.closePath();
      ctx.fillStyle = '#22c55e';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.restore();

      if (this.el.navZoomLabel) {
        this.el.navZoomLabel.textContent = `전방 ${Math.round(lookAheadM)}m`;
      }
      if (this.el.navCornerBadge) {
        if (cornerInfo) {
          const arrow = cornerInfo.isRightTurn ? '↱ 우커브' : '↰ 좌커브';
          const sevText = cornerInfo.sev === 'sharp' ? '급커브' : '';
          this.el.navCornerBadge.textContent = sevText
            ? `${arrow} ${sevText} ${cornerInfo.peakDistM}m`
            : `${arrow} ${cornerInfo.peakDistM}m`;
          this.el.navCornerBadge.className = `nav-corner-badge ${cornerInfo.sev}`;
        } else {
          this.el.navCornerBadge.textContent = '↑ 직선 가속';
          this.el.navCornerBadge.className = 'nav-corner-badge straight';
        }
      }
      if (this.el.navSpeedHint) {
        if (cornerInfo) {
          const brakeAlert = speedKmh > cornerInfo.idealKmh + 22 ? '감속! ' : '';
          this.el.navSpeedHint.textContent = `${brakeAlert}권장 ${cornerInfo.idealKmh}km/h`;
        } else {
          this.el.navSpeedHint.textContent = '전개 구간';
        }
      }
    }

    updateSpectatorPanel(aiDrivers, selectedTarget, cameraModeInfo, opts) {
      const panel = this.el.spectatorPanel;
      if (!panel || !aiDrivers || aiDrivers.length === 0) return;

      const o = opts || {};
      const isStyleBattle = o.mode === 'ai_style_battle';
      const simSpeed = o.simSpeed || 1;
      const totalLaps = o.totalLaps || 2;
      const cnt = aiDrivers.length;

      panel.classList.toggle('style-battle', isStyleBattle);
      if (this.el.specOptBar) {
        this.el.specOptBar.classList.toggle('hidden', !isStyleBattle);
      }
      if (this.el.specTitle) {
        this.el.specTitle.textContent = `AI 시뮬레이션 (${cnt}대 · 목표 ${totalLaps}L) · 카드 또는 3D 차량 클릭 시 시점 전환`;
      }

      const sorted = aiDrivers
        .map((ai, idx) => ({
          idx,
          finished: !!ai.phys.raceFinished,
          finishTime: ai.phys.finishTime || 0,
          prog: ai.phys.totalProgress || 0
        }))
        .sort((a, b) => {
          if (a.finished && b.finished) return a.finishTime - b.finishTime;
          if (a.finished !== b.finished) return a.finished ? -1 : 1;
          return b.prog - a.prog;
        });
      const ranks = {};
      sorted.forEach((entry, r) => {
        ranks[entry.idx] = r + 1;
      });

      if (this.el.specCamBadge) {
        const isOv = selectedTarget === 'overview';
        const ovZoom = opts && typeof opts.overviewZoom === 'number' ? opts.overviewZoom : 1.0;
        const camName = isOv
          ? `전체 조감 카메라 (${ovZoom.toFixed(2).replace(/0$/, '')}×)`
          : cameraModeInfo
            ? cameraModeInfo.name
            : '체이스';
        const keyNums = aiDrivers.map((_, i) => String(i + 1)).concat([String(cnt + 1)]).join('·');
        const isFree = !isOv && cameraModeInfo && cameraModeInfo.id === 'free_cam';
        this.el.specCamBadge.textContent = isOv
          ? `${camName} · 드래그 회전/각도 · 휠·핀치 확대/축소 · 더블클릭 초기화 · ${keyNums} / C`
          : isFree
            ? `${camName} · 드래그 회전 · 휠 확대/축소 · 더블클릭 초기화 · ${keyNums} / C`
            : `${camName} · ${keyNums} / C 시점변경`;
      }

      if (this.el.specCardsWrap) {
        if (this.el.specCardsWrap.children.length !== cnt + 1) {
          this.el.specCardsWrap.innerHTML = '';
          for (let i = 0; i < cnt; i++) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'spec-card';
            btn.dataset.specTarget = String(i);
            btn.innerHTML = `
              <div class="spec-card-head"><span class="spec-dot"></span><strong data-spec-name="${i}"></strong><span class="spec-rank" data-spec-rank="${i}"></span></div>
              <div class="spec-card-stats" data-spec-stats="${i}"></div>
              <div class="spec-card-sub" data-spec-sub="${i}"></div>
            `;
            btn.addEventListener('click', () => {
              if (this.cb.onSelectSpectatorTarget) this.cb.onSelectSpectatorTarget(i);
            });
            this.el.specCardsWrap.appendChild(btn);
          }
          const ovBtn = document.createElement('button');
          ovBtn.type = 'button';
          ovBtn.className = 'spec-card overview';
          ovBtn.dataset.specTarget = 'overview';
          ovBtn.style.setProperty('--spec-accent', '#38bdf8');
          ovBtn.innerHTML = `
            <div class="spec-card-head"><span class="spec-dot"></span><strong>전체 조감 (${cnt + 1})</strong><span class="spec-rank">ALL</span></div>
            <div class="spec-card-stats">${cnt}대 동시 관전</div>
            <div class="spec-card-sub">클릭 또는 ${cnt + 1} 키</div>
          `;
          ovBtn.addEventListener('click', () => {
            if (this.cb.onSelectSpectatorTarget) this.cb.onSelectSpectatorTarget('overview');
          });
          this.el.specCardsWrap.appendChild(ovBtn);
        }

        this.el.specCardsWrap.querySelectorAll('[data-spec-target]').forEach((btn) => {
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
      let finishedCnt = 0;
      for (let i = 0; i < aiDrivers.length; i++) {
        const ai = aiDrivers[i];
        if (ai.phys.raceFinished) finishedCnt += 1;
        const m = ai.getMetrics();
        const spd = Math.round(ai.phys.getSpeedKmh());
        const slip = Math.round(Math.abs(ai.phys.slipAngleDeg || 0));
        const shiftTxt = (ai.phys.handbrakeBlend || 0) > 0.15 ? ' · SHIFT!' : '';
        const lapStr = ai.phys.raceFinished
          ? `완주 ${formatTime(ai.phys.finishTime)}`
          : `L${Math.min(ai.phys.lap, totalLaps)}/${totalLaps}`;
        const bestTxt =
          ai.phys.bestLap !== null
            ? `BEST ${formatTime(ai.phys.bestLap)}`
            : `${Math.min(99, Math.round((ai.phys.totalProgress % 1) * 100))}%`;

        const nameEl = panel.querySelector(`[data-spec-name="${i}"]`);
        const rankEl = panel.querySelector(`[data-spec-rank="${i}"]`);
        const statsEl = panel.querySelector(`[data-spec-stats="${i}"]`);
        const subEl = panel.querySelector(`[data-spec-sub="${i}"]`);
        if (nameEl) nameEl.textContent = ai.label || ai.name;
        if (rankEl) rankEl.textContent = `${ranks[i] || i + 1}위`;
        if (statsEl) statsEl.textContent = `${spd} km/h · SLIP ${slip}°${shiftTxt}`;
        if (subEl) {
          const stShort = ai.requestedStyle === 'optimal' ? '최적' : ai.styleMode === 'drift' ? '드립' : ai.styleMode === 'hybrid' ? '혼합' : '그립';
          const dfShort = ai.difficultyId === 'beginner' ? '초' : ai.difficultyId === 'intermediate' ? '중' : 'PRO';
          subEl.textContent = `${stShort}/${dfShort} · ${lapStr} · ${bestTxt} · 벽 ${m.wallHits}`;
        }
        summary.push({
          idx: i,
          role: ai.role,
          styleMode: ai.styleMode,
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

      if (isStyleBattle) {
        if (this.el.specSpeedBtns) {
          this.el.specSpeedBtns.forEach((b) => {
            b.classList.toggle('active', Number(b.dataset.simSpeed) === simSpeed);
          });
        }
        if (this.el.specOptStatus) {
          const lead = aiDrivers[sorted[0].idx];
          const leadLap = Math.min(lead.phys.lap, totalLaps);
          this.el.specOptStatus.textContent = `🏁 ${simSpeed}× AI 시뮬레이션 · 선두 ${lead.label} (L${leadLap}/${totalLaps}) · 완주 ${finishedCnt}/${cnt}`;
        }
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
