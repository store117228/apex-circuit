(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const FIXED_DT = 1 / 120;
  const TOTAL_RACE_LAPS = 3;

  const canvas = document.getElementById('game-canvas');
  const world = new ApexGP.Renderer.WorldRenderer(canvas);
  const sound = new ApexGP.Audio.SoundEngine();
  window.ApexSoundEngine = sound;
  const ghost = new ApexGP.AI.GhostRecorder();
  if (window.__apexBootLoader) window.__apexBootLoader.set(90, '렌더러 · 오디오 초기화 완료');

  const initialCar = ApexGP.Cars.get('gtr');
  const DRIVE_PREFS_KEY = 'apex_circuit_drive_prefs_v1';
  const DRIVE_USER_DEFAULT_KEY = 'apex_circuit_drive_user_default_v1';
  const LOW_SPEC_STORAGE_KEY = 'apex_circuit_low_spec_v1';
  const RES_QUALITY_STORAGE_KEY = 'apex_circuit_res_quality_v1';
  const WEATHER_STORAGE_KEY = 'apex_circuit_weather_v1';
  const HAPTIC_STORAGE_KEY = 'apex_circuit_haptic_v1';
  const GHOST_SOURCE_STORAGE_KEY = 'apex_circuit_ghost_source_v1';
  const FALLBACK_QUICK_CHAT_PRESETS = ['출발! 🏁', '나이스! 🔥', '조심! ⚠️', 'GG! 👏', '리매치? 🔄', 'ㅋㅋ 😂'];
  const MP_QUICK_CHAT_COOLDOWN_MS = 800;
  let _ghostLoadToken = 0;
  let lastMpQuickChatAt = 0;
  let _qaMpInjectState = null;

  function loadStoredGhostSource() {
    try {
      if (ghost && typeof ghost.getGhostSource === 'function') {
        const fromGhost = ghost.getGhostSource();
        if (fromGhost === 'global' || fromGhost === 'personal') return fromGhost;
      }
      const saved = localStorage.getItem(GHOST_SOURCE_STORAGE_KEY);
      return saved === 'global' ? 'global' : 'personal';
    } catch (e) {
      return 'personal';
    }
  }

  function loadStoredHapticEnabled() {
    try {
      const saved = localStorage.getItem(HAPTIC_STORAGE_KEY);
      return saved === '0' ? false : true;
    } catch (e) {
      return true;
    }
  }
  const VALID_WEATHER_PRESETS = ['track', 'clear', 'sunset', 'night', 'rain'];
  const WEATHER_LABELS = {
    track: '기본',
    clear: '맑음',
    sunset: '노을',
    night: '야간',
    rain: '비 (Wet)'
  };
  function sanitizeWeatherPreset(preset) {
    return typeof preset === 'string' && VALID_WEATHER_PRESETS.indexOf(preset) >= 0 ? preset : 'track';
  }
  function loadStoredWeatherPreset() {
    try {
      return sanitizeWeatherPreset(localStorage.getItem(WEATHER_STORAGE_KEY));
    } catch (e) {
      console.warn('[ApexGP] failed to load weather preset:', e && e.message || e);
      return 'track';
    }
  }
  const RES_QUALITY_PRESETS = {
    native: { scale: 1.0, pct: 100, label: '네이티브 100%' },
    high: { scale: 0.85, pct: 85, label: '고화질 85%' },
    balanced: { scale: 0.70, pct: 70, label: '균형 70%' },
    low: { scale: 0.55, pct: 55, label: '55% 저사양' }
  };
  const FACTORY_DRIVE_PREFS = {
    detailWidgetsVisible: false,
    tcsEnabled: true,
    manualGear: false,
    showRacingLine: true,
    cameraMode: 1,
    speedFxLevel: 'subtle',
    taAutoResult: true,
    lowSpecMode: false
  };

  function loadStoredDrivePrefs(storageKey) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return null;
      const p = JSON.parse(raw);
      return p && typeof p === 'object' ? Object.assign({}, FACTORY_DRIVE_PREFS, p) : null;
    } catch (e) {
      console.warn('[ApexGP] failed to read drive prefs:', storageKey, e && e.message || e);
      return null;
    }
  }

  const initialDrivePrefs =
    loadStoredDrivePrefs(DRIVE_PREFS_KEY) ||
    loadStoredDrivePrefs(DRIVE_USER_DEFAULT_KEY) ||
    Object.assign({}, FACTORY_DRIVE_PREFS);

  const AI_SIM_ROSTER_KEY = 'apex_circuit_ai_sim_roster_v1';

  function buildSimRosterPreset(presetId, currentCarId) {
    const curId = currentCarId || 'gtr';
    if (presetId === 'perf4') {
      return [
        { carId: 'm4', styleMode: 'optimal', difficulty: 'ace' },
        { carId: 'exige', styleMode: 'optimal', difficulty: 'ace' },
        { carId: 'rx7', styleMode: 'optimal', difficulty: 'ace' },
        { carId: 'boss_v8', styleMode: 'optimal', difficulty: 'ace' }
      ];
    }
    if (presetId === 'std4') {
      return [
        { carId: 'mx5', styleMode: 'optimal', difficulty: 'ace' },
        { carId: 'gt86', styleMode: 'optimal', difficulty: 'ace' },
        { carId: 's2k', styleMode: 'optimal', difficulty: 'ace' },
        { carId: 'avante_n', styleMode: 'optimal', difficulty: 'ace' }
      ];
    }
    if (presetId === 'same_diffs' || presetId === 'same_styles') {
      return [
        { carId: curId, styleMode: 'optimal', difficulty: 'ace' },
        { carId: curId, styleMode: 'optimal', difficulty: 'pro' },
        { carId: curId, styleMode: 'optimal', difficulty: 'intermediate' },
        { carId: curId, styleMode: 'optimal', difficulty: 'beginner' }
      ];
    }
    // Default: extreme4 flagship 4-way battle at max intelligence (ACE)
    return [
      { carId: 'gtr', styleMode: 'optimal', difficulty: 'ace' },
      { carId: 'gt3', styleMode: 'optimal', difficulty: 'ace' },
      { carId: 'huracan', styleMode: 'optimal', difficulty: 'ace' },
      { carId: 'hellcat', styleMode: 'optimal', difficulty: 'ace' }
    ];
  }

  function loadStoredSimRoster() {
    try {
      const raw = localStorage.getItem(AI_SIM_ROSTER_KEY);
      if (!raw) return buildSimRosterPreset('extreme4', 'gtr');
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr) || arr.length === 0) return buildSimRosterPreset('extreme4', 'gtr');
      const validIds = new Set((ApexGP.Cars && ApexGP.Cars.list || []).map((c) => c.id));
      const clean = arr
        .slice(0, 6)
        .map((r) => ({
          carId: validIds.has(r.carId) ? r.carId : 'gtr',
          styleMode: 'optimal',
          difficulty: ['beginner', 'intermediate', 'pro', 'ace'].includes(r.difficulty) ? r.difficulty : 'ace'
        }));
      return clean.length > 0 ? clean : buildSimRosterPreset('extreme4', 'gtr');
    } catch (e) {
      console.warn('[ApexGP] failed to read AI sim roster:', e && e.message || e);
      return buildSimRosterPreset('extreme4', 'gtr');
    }
  }

  function saveStoredSimRoster(roster) {
    try {
      localStorage.setItem(AI_SIM_ROSTER_KEY, JSON.stringify(roster || []));
    } catch (e) {
      console.warn('[ApexGP] failed to save AI sim roster:', e && e.message || e);
    }
  }

  const state = {
    screen: 'title', // 'title' | 'garage' | 'countdown' | 'racing' | 'pit' | 'finish'
    garageLoaded: false,
    trackId: 'apex_gp',
    carId: initialCar.id,
    groupFilter: 'all',
    inductionFilter: 'all',
    paintHex: initialCar.defaultColor,
    garageRevHold: false,
    garageAudioTimer: 0,
    tcsEnabled: initialDrivePrefs.tcsEnabled !== false,
    manualGear: window.APEX_MOBILE ? false : !!initialDrivePrefs.manualGear,
    taAutoResult: (() => {
      try {
        const legacy = localStorage.getItem('apex_circuit_ta_auto_result_v1');
        if (legacy === '0' || legacy === '1') return legacy !== '0';
        return initialDrivePrefs.taAutoResult !== false;
      } catch (e) {
        console.warn('[ApexGP] failed to read taAutoResult:', e && e.message || e);
        return true;
      }
    })(),
    taSessionLaps: 0,
    taLastShownLap: 0,
    taPendingP2PReposition: false,
    taSessionNewCarBest: false,
    taSessionNewTrackBest: false,
    taLastCompletedLap: null,
    speedFxLevel: (() => {
      try {
        const saved = localStorage.getItem('apex_circuit_speed_fx_v1');
        return saved === 'off' || saved === 'subtle' || saved === 'strong' ? saved : 'subtle';
      } catch (e) {
        console.warn('[ApexGP] failed to read speedFxLevel:', e && e.message || e);
        return 'subtle';
      }
    })(),
    lowSpecMode: (() => {
      try {
        const saved = localStorage.getItem(LOW_SPEC_STORAGE_KEY);
        if (saved === '1' || saved === '0') return saved === '1';
        return !!initialDrivePrefs.lowSpecMode;
      } catch (e) {
        console.warn('[ApexGP] failed to read lowSpecMode:', e && e.message || e);
        return !!initialDrivePrefs.lowSpecMode;
      }
    })(),
    resQuality: (() => {
      try {
        const savedQ = localStorage.getItem(RES_QUALITY_STORAGE_KEY);
        if (savedQ && RES_QUALITY_PRESETS[savedQ]) return savedQ;
        return 'native';
      } catch (e) {
        console.warn('[ApexGP] failed to read resQuality:', e && e.message || e);
        return 'native';
      }
    })(),
    weatherPreset: loadStoredWeatherPreset(),
    hapticEnabled: loadStoredHapticEnabled(),
    ghostSource: loadStoredGhostSource(),
    globalGhostMeta: null,
    mpSpectateId: null,
    mode: 'time_attack', // 'time_attack' | 'race' | 'ai_style_battle' | 'free_drive'
    raceDifficulty: 'intermediate', // 'beginner' | 'intermediate' | 'pro' | 'ace'
    raceGridSize: 4, // 2..8 cars including player
    selectedLaps: (ApexGP.Tracks.get('apex_gp') && ApexGP.Tracks.get('apex_gp').raceLaps) || 2,
    aiSimConfig: { grip: 1, drift: 1, hybrid: 1 },
    aiSimPresetId: 'extreme4',
    aiSimRoster: loadStoredSimRoster(),
    aiSimCollision: (() => {
      try {
        return localStorage.getItem('apex_circuit_ai_sim_collision_v1') === '1';
      } catch (e) {
        console.warn('[ApexGP] failed to read aiSimCollision:', e && e.message || e);
        return false;
      }
    })(),
    spectatorTarget: 'overview', // 0..5 | 'overview'
    simSpeed: 1,
    styleOptimizer: null,
    simReportShown: false,
    tuning: ApexGP.Cars.getTuning(initialCar.id),
    track: null,
    playerPhys: null,
    aiDrivers: [],
    savedBestLap: null,
    countdownTimer: 0,
    resumeCountdown: false,
    goBannerTimer: 0,
    ghostTimer: 0,
    position: 1,
    totalCars: 1,
    totalLaps: TOTAL_RACE_LAPS,
    mpActive: false,
    mpRoomState: null,
    mpRemoteVehicles: [],
    mpLocalPopSeq: 0,
    mpLocalTelSeq: 0,
    taBestGhostTime: null,
    mpLastAudioPopCount: 0,
    mpLastFlameTimer: 0,
    mpFinishReported: false,
    mpSessionPrepared: false,
    mpRemoteColCooldowns: Object.create(null),
    mpRemoteGhostTimers: Object.create(null),
    mpCollisionSeq: 0,
    mpSeenCollisionIds: new Set()
  };

  // Input state
  const keys = Object.create(null);
  let accumulator = 0;
  let lastTime = performance.now();
  let wasSoloOverlayPaused = false;

  function getRuntimeHudMeta() {
    return {
      tcsEnabled: state.tcsEnabled,
      manualGear: !!(state.playerPhys && state.playerPhys.manualGear)
    };
  }

  function getEffectiveWeather() {
    if (state.mode === 'time_attack') return 'track';
    if (state.mode === 'multiplayer' || isMultiplayerMode()) {
      const mpApi = ApexGP.Multiplayer;
      const mpState = mpApi
        ? (typeof mpApi.getRoomState === 'function'
            ? mpApi.getRoomState()
            : (typeof mpApi.getState === 'function' ? mpApi.getState() : null))
        : null;
      const curMp = mpState || state.mpRoomState;
      const mpWeather =
        (curMp && curMp.weather) ||
        (curMp && curMp.settings && curMp.settings.weather) ||
        'track';
      return sanitizeWeatherPreset(mpWeather);
    }
    return sanitizeWeatherPreset(state.weatherPreset);
  }

  function syncWetnessToPhysics() {
    const w = getEffectiveWeather() === 'rain' ? 1.0 : 0.0;
    if (state.playerPhys && typeof state.playerPhys.setWeatherWetness === 'function') {
      state.playerPhys.setWeatherWetness(w);
    }
    if (state.aiDrivers && state.aiDrivers.length > 0) {
      for (let i = 0; i < state.aiDrivers.length; i++) {
        const p = state.aiDrivers[i] && state.aiDrivers[i].phys;
        if (p && typeof p.setWeatherWetness === 'function') {
          p.setWeatherWetness(w);
        }
      }
    }
    return w;
  }

  function applyEffectiveWeather(silent) {
    const effWeather = getEffectiveWeather();
    if (world && typeof world.setWeatherPreset === 'function') {
      world.setWeatherPreset(effWeather);
    }
    syncWetnessToPhysics();
    if (hud && typeof hud.syncWeatherUI === 'function') {
      hud.syncWeatherUI(state.weatherPreset, state.mode);
    }
    if (!silent && hud && typeof hud.showToast === 'function') {
      hud.showToast(`날씨/시간대: ${WEATHER_LABELS[effWeather] || effWeather}`, 2.0);
    }
    return effWeather;
  }

  function getGhostGroupForCar(carId) {
    const carDef =
      ApexGP.Cars && typeof ApexGP.Cars.get === 'function'
        ? ApexGP.Cars.get(carId || state.carId)
        : null;
    const grp = carDef && carDef.group ? String(carDef.group).toLowerCase() : '';
    return grp === 'standard' || grp === 'performance' || grp === 'extreme' ? grp : 'all';
  }

  function getGhostGroupLabelKo(grp) {
    if (grp === 'standard') return '스탠다드';
    if (grp === 'performance') return '퍼포먼스';
    if (grp === 'extreme') return '익스트림';
    return '전체';
  }

  function getGhostGroupShort(grp) {
    if (grp === 'standard') return 'STD';
    if (grp === 'performance') return 'PERF';
    if (grp === 'extreme') return 'EXT';
    return '';
  }

  function syncGhostHud() {
    if (hud && typeof hud.syncGhostUI === 'function') {
      const carGroup = getGhostGroupForCar(state.carId);
      const activeMeta =
        ghost && typeof ghost.getActiveGhostMeta === 'function'
          ? ghost.getActiveGhostMeta()
          : (state.ghostSource === 'global' ? state.globalGhostMeta : null);
      hud.syncGhostUI(state.ghostSource, activeMeta, state.mode, carGroup);
    }
  }

  function applyGhostVisualStyle() {
    const currentCarDef = ApexGP.Cars && typeof ApexGP.Cars.get === 'function' ? ApexGP.Cars.get(state.carId) : null;
    const hasExt = !!(ghost && typeof ghost.hasExternalGhost === 'function' && ghost.hasExternalGhost());
    if (state.ghostSource === 'global' && hasExt) {
      const meta =
        state.globalGhostMeta ||
        (ghost && typeof ghost.getActiveGhostMeta === 'function' ? ghost.getActiveGhostMeta() : null) ||
        {};
      const ghostCarDef =
        (ApexGP.Cars && typeof ApexGP.Cars.get === 'function' && meta.carId && ApexGP.Cars.get(meta.carId)) ||
        currentCarDef;
      const fmtTime =
        meta.lapTime != null && isFinite(meta.lapTime) && ApexGP.HUD && typeof ApexGP.HUD.formatTime === 'function'
          ? ApexGP.HUD.formatTime(meta.lapTime)
          : '';
      const grpShort = getGhostGroupShort(meta.group || getGhostGroupForCar(state.carId));
      const labelText =
        '👑 ' +
        (grpShort ? '[' + grpShort + '] ' : '#1 ') +
        (meta.nickname || 'TOP') +
        (fmtTime ? ' · ' + fmtTime : '');
      if (world && typeof world.setGhostStyle === 'function' && ghostCarDef) {
        world.setGhostStyle(ghostCarDef, '#facc15', labelText);
      }
    } else if (world && typeof world.setGhostStyle === 'function' && currentCarDef) {
      world.setGhostStyle(currentCarDef, '#38bdf8', '');
    }
  }

  function loadGlobalTopGhostForTrack(trackId, carGroupOverride) {
    const reqToken = ++_ghostLoadToken;
    const targetTrackId = trackId || state.trackId;
    const targetGroup =
      carGroupOverride === 'standard' ||
      carGroupOverride === 'performance' ||
      carGroupOverride === 'extreme' ||
      carGroupOverride === 'all'
        ? carGroupOverride
        : getGhostGroupForCar(state.carId);
    const isPractice = !!(
      !targetTrackId ||
      (ApexGP.Tracks && ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(targetTrackId))
    );
    if (isPractice || !ApexGP.Leaderboard || typeof ApexGP.Leaderboard.fetchTopGhost !== 'function') {
      if (ghost && typeof ghost.clearExternalGhost === 'function') ghost.clearExternalGhost();
      state.globalGhostMeta = null;
      applyGhostVisualStyle();
      syncGhostHud();
      return Promise.resolve(null);
    }

    if (
      state.globalGhostMeta &&
      ((state.globalGhostMeta.trackId && state.globalGhostMeta.trackId !== targetTrackId) ||
        (state.globalGhostMeta.group && state.globalGhostMeta.group !== targetGroup))
    ) {
      if (ghost && typeof ghost.clearExternalGhost === 'function') ghost.clearExternalGhost();
      state.globalGhostMeta = null;
      applyGhostVisualStyle();
      syncGhostHud();
    }

    return ApexGP.Leaderboard.fetchTopGhost(targetTrackId, targetGroup)
      .then((res) => {
        if (reqToken !== _ghostLoadToken) return null;
        if (res && res.ok && res.ghost && Array.isArray(res.ghost.samples) && res.ghost.samples.length > 0) {
          if (ghost && typeof ghost.loadExternalGhost === 'function') {
            ghost.loadExternalGhost(res.ghost, res.ghost);
          }
          state.globalGhostMeta = {
            trackId: res.ghost.trackId || targetTrackId,
            group: res.ghost.group || targetGroup,
            carId: res.ghost.carId || null,
            nickname: res.ghost.nickname || 'TOP',
            lapTime: typeof res.ghost.lapTime === 'number' && isFinite(res.ghost.lapTime) ? res.ghost.lapTime : null,
            sampleCount: res.ghost.sampleCount || Math.floor(res.ghost.samples.length / 6),
            updatedAt: res.ghost.updatedAt || null
          };
        } else {
          if (ghost && typeof ghost.clearExternalGhost === 'function') {
            ghost.clearExternalGhost();
          }
          state.globalGhostMeta = null;
        }
        applyGhostVisualStyle();
        syncGhostHud();
        return state.globalGhostMeta;
      })
      .catch((err) => {
        if (reqToken !== _ghostLoadToken) return null;
        console.warn('[ApexGP] fetchTopGhost failed:', (err && err.message) || err);
        if (ghost && typeof ghost.clearExternalGhost === 'function') {
          ghost.clearExternalGhost();
        }
        state.globalGhostMeta = null;
        applyGhostVisualStyle();
        syncGhostHud();
        return null;
      });
  }

  let _ghostProgCache = null;

  function ensureGhostProgressTable(samples, track) {
    if (!Array.isArray(samples) || samples.length < 2 || !track || typeof track.query !== 'function') {
      return null;
    }
    if (
      _ghostProgCache &&
      _ghostProgCache.samplesRef === samples &&
      _ghostProgCache.trackId === track.id &&
      _ghostProgCache.len === samples.length
    ) {
      return _ghostProgCache;
    }
    const isOpen = !!track.isPointToPoint;
    const n = samples.length;
    const progArr = new Float64Array(n);
    const timeArr = new Float64Array(n);
    const tmp = {
      centerPoint: { x: 0, y: 0, z: 0 },
      tangent: { x: 0, y: 0, z: 0 },
      right: { x: 0, y: 0, z: 0 }
    };
    let info = track.query(samples[0].x, samples[0].z, undefined, tmp);
    let hintIdx = info.index;
    let prevS = info.s || 0;
    let cumProg = !isOpen && prevS > 0.8 ? prevS - 1 : prevS;
    let monoProg = cumProg;
    progArr[0] = monoProg;
    timeArr[0] = Number(samples[0].t) || 0;
    for (let i = 1; i < n; i++) {
      const sObj = samples[i];
      info = track.query(sObj.x, sObj.z, hintIdx, tmp);
      hintIdx = info.index;
      const curS = info.s || 0;
      let ds = curS - prevS;
      if (!isOpen) {
        if (ds < -0.5) ds += 1;
        else if (ds > 0.5) ds -= 1;
      }
      prevS = curS;
      cumProg += ds;
      if (cumProg > monoProg) monoProg = cumProg;
      progArr[i] = monoProg;
      timeArr[i] = Number(sObj.t) || 0;
    }
    _ghostProgCache = {
      samplesRef: samples,
      trackId: track.id,
      len: n,
      progArr,
      timeArr
    };
    return _ghostProgCache;
  }

  function getLiveDeltaVsGhost(phys, track) {
    if (!phys || !track || !ghost) return null;
    const useGlobal =
      state.ghostSource === 'global' &&
      typeof ghost.hasExternalGhost === 'function' &&
      ghost.hasExternalGhost() &&
      Array.isArray(ghost.externalSamples) &&
      ghost.externalSamples.length >= 2;
    const samples = useGlobal
      ? ghost.externalSamples
      : (Array.isArray(ghost.bestSamples) && ghost.bestSamples.length >= 2 ? ghost.bestSamples : null);
    if (!samples) return null;
    const tbl = ensureGhostProgressTable(samples, track);
    if (!tbl) return null;
    const { progArr, timeArr } = tbl;
    const n = progArr.length;
    const myProg = Number(phys.totalProgress);
    if (!isFinite(myProg)) return null;
    if ((phys.totalTime || 0) < 0.2) return 0;
    if (myProg <= progArr[0]) {
      return (phys.totalTime || 0) - timeArr[0];
    }
    if (myProg >= progArr[n - 1]) {
      return null;
    }
    let lo = 0;
    let hi = n - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (progArr[mid] <= myProg) lo = mid;
      else hi = mid;
    }
    const span = progArr[hi] - progArr[lo];
    const alpha = span > 1e-7 ? (myProg - progArr[lo]) / span : 0;
    const ghostTime = timeArr[lo] + (timeArr[hi] - timeArr[lo]) * alpha;
    return (phys.totalTime || 0) - ghostTime;
  }

  function isMpRoomActive() {
    return !!(
      isMultiplayerMode() &&
      ApexGP.Multiplayer &&
      (typeof ApexGP.Multiplayer.isInRoom === 'function' ? ApexGP.Multiplayer.isInRoom() : state.mpActive)
    );
  }

  function sendMpQuickChat(text) {
    if (typeof text !== 'string') return false;
    const clean = text.trim();
    if (!clean) return false;
    const inRoom = !!(ApexGP.Multiplayer && typeof ApexGP.Multiplayer.isInRoom === 'function' && ApexGP.Multiplayer.isInRoom());
    if (!isMpRoomActive() && !inRoom) return false;
    if (!ApexGP.Multiplayer || typeof ApexGP.Multiplayer.sendChat !== 'function') return false;
    const nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (nowMs - lastMpQuickChatAt < MP_QUICK_CHAT_COOLDOWN_MS) return false;
    lastMpQuickChatAt = nowMs;
    return !!ApexGP.Multiplayer.sendChat(clean);
  }

  function clearMpSpectate(hideBar) {
    state.mpSpectateId = null;
    if (hideBar && hud && typeof hud.updateMpSpectateBar === 'function') {
      hud.updateMpSpectateBar(false, '');
    }
  }

  function getMpSpectateCandidates() {
    const localPlayer =
      ApexGP.Multiplayer && typeof ApexGP.Multiplayer.getLocalPlayer === 'function'
        ? ApexGP.Multiplayer.getLocalPlayer()
        : null;
    const localId =
      ApexGP.Multiplayer && typeof ApexGP.Multiplayer.getLocalPlayerId === 'function'
        ? ApexGP.Multiplayer.getLocalPlayerId()
        : null;
    const candidates = [
      {
        id: null,
        isOwn: true,
        name: (localPlayer && localPlayer.name) || '내 차량'
      }
    ];
    const seen = new Set();
    if (localId) seen.add(localId);
    const remotes = Array.isArray(state.mpRemoteVehicles) ? state.mpRemoteVehicles : [];
    for (let i = 0; i < remotes.length; i++) {
      const rv = remotes[i];
      if (!rv || rv.isAi || !rv.id || seen.has(rv.id)) continue;
      if (world && typeof world.getRemoteCarProxy === 'function' && !world.getRemoteCarProxy(rv.id)) continue;
      seen.add(rv.id);
      candidates.push({
        id: rv.id,
        isOwn: false,
        name: rv.name || 'RACER'
      });
    }
    return candidates;
  }

  function cycleMpSpectate(delta) {
    if (!isMultiplayerMode()) return;
    const isFinishedNow = state.screen === 'finish' || !!(state.playerPhys && state.playerPhys.raceFinished);
    if (!isFinishedNow) return;

    const candidates = getMpSpectateCandidates();
    if (candidates.length <= 1) {
      if (hud && typeof hud.showToast === 'function') {
        hud.showToast('관전 가능한 다른 플레이어가 없습니다.', 1.8);
      }
      return;
    }

    const finishModal = (hud && hud.el && hud.el.finishModal) || document.getElementById('finish-modal');
    let curIdx = state.mpSpectateId
      ? candidates.findIndex((c) => c.id === state.mpSpectateId)
      : 0;
    if (curIdx < 0) curIdx = 0;

    let nextIdx;
    if (delta === 0) {
      nextIdx = curIdx === 0 ? 1 : curIdx;
    } else {
      const step = delta < 0 ? -1 : 1;
      nextIdx = (curIdx + step + candidates.length) % candidates.length;
    }

    const target = candidates[nextIdx] || candidates[0];
    state.mpSpectateId = target.isOwn ? null : target.id;
    if (finishModal) finishModal.classList.add('hidden');
    if (hud && typeof hud.updateMpSpectateBar === 'function') {
      const label = target.isOwn ? `👁️ 관전: ${target.name} (나)` : `👁️ 관전: ${target.name}`;
      hud.updateMpSpectateBar(true, label);
    }
  }

  function toggleMpSpectateResults(showResults) {
    const finishModal = (hud && hud.el && hud.el.finishModal) || document.getElementById('finish-modal');
    if (showResults) {
      clearMpSpectate(true);
      if (finishModal && state.screen === 'finish') {
        finishModal.classList.remove('hidden');
      }
    } else {
      cycleMpSpectate(0);
    }
  }

  function updateSlipstream(cars, dt) {
    if (!cars || cars.length === 0) {
      if (sound && typeof sound.setSlipstream === 'function') sound.setSlipstream(0);
      return;
    }
    const alpha = Math.min(1, (dt || FIXED_DT) * 6);
    for (let i = 0; i < cars.length; i++) {
      const a = cars[i];
      if (!a || typeof a.setSlipstream !== 'function') continue;
      let best = 0;
      const spdKmh = typeof a.getSpeedKmh === 'function' ? a.getSpeedKmh() : Math.abs(a.vLong || 0) * 3.6;
      if (spdKmh > 70 && cars.length > 1) {
        const aH = a.heading || 0;
        const sinH = Math.sin(aH);
        const cosH = Math.cos(aH);
        const rightX = -cosH;
        const rightZ = sinH;
        const spdFactor = Math.min(1, (spdKmh - 70) / 80);
        for (let j = 0; j < cars.length; j++) {
          if (i === j) continue;
          const b = cars[j];
          if (!b) continue;
          const dx = (b.x || 0) - (a.x || 0);
          const dz = (b.z || 0) - (a.z || 0);
          const fwdDist = dx * sinH + dz * cosH;
          if (fwdDist <= 3.5 || fwdDist >= 38.0) continue;
          const latDist = Math.abs(dx * rightX + dz * rightZ);
          if (latDist >= 3.4) continue;
          if (Math.cos((b.heading || 0) - aH) <= 0.72) continue;
          const distFactor = Math.max(0, Math.min(1, 1.0 - Math.max(0, (fwdDist - 8.0) / 30.0)));
          const latFactor = 1.0 - latDist / 3.4;
          const strength = distFactor * latFactor * spdFactor;
          if (strength > best) best = strength;
        }
      }
      const cur = a.slipstream || 0;
      a.setSlipstream(cur + (best - cur) * alpha);
    }
    if (sound && typeof sound.setSlipstream === 'function') {
      sound.setSlipstream(state.playerPhys ? (state.playerPhys.slipstream || 0) : 0);
    }
  }

  const hapticLastByKey = Object.create(null);
  const lastHapticSnapshots = new WeakMap();

  function triggerHaptic(pattern, key, minIntervalMs) {
    if (!state.hapticEnabled) return false;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
    const nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const k = key || 'default';
    const minMs = typeof minIntervalMs === 'number' ? minIntervalMs : 140;
    const lastMs = hapticLastByKey[k] || 0;
    if (nowMs - lastMs < minMs) return false;
    hapticLastByKey[k] = nowMs;
    try {
      navigator.vibrate(pattern);
      return true;
    } catch (e) {
      return false;
    }
  }

  function pollPlayerHaptics() {
    const p = state.playerPhys;
    if (!p) return;
    let snap = lastHapticSnapshots.get(p);
    const wallHits = p.wallHitCount || p.wallHits || 0;
    const carHits = p.carHitCount || 0;
    const onKerb = p.surface === 'kerb' || (p.kerbWheelRatio || 0) > 0;
    if (!snap) {
      snap = { wallHits, carHits, onKerb };
      lastHapticSnapshots.set(p, snap);
      return;
    }
    if (wallHits > snap.wallHits) {
      const mag = Math.max(0, Math.min(1, ((p.lastImpactMag || 0.7) - 0.35) / 1.15));
      triggerHaptic([Math.round(18 + mag * 24)], 'wall', 160);
    }
    if (carHits > snap.carHits) {
      const mag = Math.max(0, Math.min(1, ((p.lastImpactMag || 0.7) - 0.35) / 1.15));
      triggerHaptic([Math.round(16 + mag * 18)], 'car', 140);
    }
    if (onKerb) {
      const spdKmh = typeof p.getSpeedKmh === 'function' ? p.getSpeedKmh() : Math.abs(p.vLong || 0) * 3.6;
      if (!snap.onKerb || spdKmh > 16) {
        const kMs = (p.kerbWheelRatio || 0) >= 0.5 ? 12 : 9;
        triggerHaptic([kMs], 'kerb', 110);
      }
    }
    snap.wallHits = wallHits;
    snap.carHits = carHits;
    snap.onKerb = onKerb;
  }

  const lastHitSnapshots = new WeakMap();

  function getSparkFocusPhys() {
    if (isSpectatorBattleMode() && state.aiDrivers.length > 0) {
      const fIdx = typeof state.spectatorTarget === 'number' ? state.spectatorTarget : 0;
      return (state.aiDrivers[fIdx] || state.aiDrivers[0]).phys;
    }
    return state.playerPhys;
  }

  function emitWallSparksForPhys(phys, focusPhys) {
    if (!phys || !world || typeof world.emitSparks !== 'function') return;
    const wallHits = phys.wallHitCount || phys.wallHits || 0;
    let snap = lastHitSnapshots.get(phys);
    if (!snap) {
      snap = { wallHits: 0, carHits: 0 };
      lastHitSnapshots.set(phys, snap);
    }
    const prevWall = snap.wallHits;
    snap.wallHits = wallHits;
    if (wallHits <= prevWall) return;
    if (focusPhys && phys !== focusPhys) {
      const dxF = phys.x - focusPhys.x;
      const dzF = phys.z - focusPhys.z;
      if (dxF * dxF + dzF * dzF > 140 * 140) return;
    }
    const sinH = Math.sin(phys.heading || 0);
    const cosH = Math.cos(phys.heading || 0);
    const rx = -cosH;
    const rz = sinH;
    const vx = (phys.vLong || 0) * sinH + (phys.vLat || 0) * rx;
    const vz = (phys.vLong || 0) * cosH + (phys.vLat || 0) * rz;
    const info = phys.trackInfo;
    const sideSign = info && typeof info.signedOffset === 'number'
      ? (info.signedOffset >= 0 ? 1 : -1)
      : (phys.vLat >= 0 ? 1 : -1);
    const nX = info && info.right ? info.right.x * sideSign : rx * sideSign;
    const nZ = info && info.right ? info.right.z * sideSign : rz * sideSign;
    const contactX = phys.x + nX * (phys.halfWid || 0.95) + sinH * 0.45;
    const contactZ = phys.z + nZ * (phys.halfWid || 0.95) + cosH * 0.45;
    const contactY = (phys.y || 0) + 0.42;
    const intensity = Math.max(0.35, Math.min(1.5, phys.lastImpactMag || 0.7));
    world.emitSparks(
      contactX,
      contactY,
      contactZ,
      -vx * 0.25 - nX * 3.5,
      2.2 + intensity * 1.8,
      -vz * 0.25 - nZ * 3.5,
      intensity
    );
  }

  function emitCarCollisionSparks(cars, focusPhys) {
    if (!cars || cars.length < 2 || !world || typeof world.emitSparks !== 'function') return;
    const hitCars = [];
    for (let i = 0; i < cars.length; i++) {
      const p = cars[i];
      if (!p) continue;
      const carHits = p.carHitCount || 0;
      let snap = lastHitSnapshots.get(p);
      if (!snap) {
        snap = { wallHits: p.wallHitCount || p.wallHits || 0, carHits: 0 };
        lastHitSnapshots.set(p, snap);
      }
      if (carHits > snap.carHits) {
        hitCars.push(p);
      }
      snap.carHits = carHits;
    }
    if (hitCars.length < 2) return;
    for (let i = 0; i < hitCars.length; i++) {
      for (let j = i + 1; j < hitCars.length; j++) {
        const a = hitCars[i];
        const b = hitCars[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        if (dx * dx + dz * dz > 8.5 * 8.5) continue;
        if (focusPhys && a !== focusPhys && b !== focusPhys) {
          const mx0 = (a.x + b.x) * 0.5 - focusPhys.x;
          const mz0 = (a.z + b.z) * 0.5 - focusPhys.z;
          if (mx0 * mx0 + mz0 * mz0 > 140 * 140) continue;
        }
        const sinA = Math.sin(a.heading || 0);
        const cosA = Math.cos(a.heading || 0);
        const sinB = Math.sin(b.heading || 0);
        const cosB = Math.cos(b.heading || 0);
        const vax = (a.vLong || 0) * sinA + (a.vLat || 0) * -cosA;
        const vaz = (a.vLong || 0) * cosA + (a.vLat || 0) * sinA;
        const vbx = (b.vLong || 0) * sinB + (b.vLat || 0) * -cosB;
        const vbz = (b.vLong || 0) * cosB + (b.vLat || 0) * sinB;
        const intensity = Math.max(0.4, Math.min(1.5, Math.max(a.lastImpactMag || 0.7, b.lastImpactMag || 0.7)));
        world.emitSparks(
          (a.x + b.x) * 0.5,
          ((a.y || 0) + (b.y || 0)) * 0.5 + 0.55,
          (a.z + b.z) * 0.5,
          (vax - vbx) * 0.45,
          2.6 + intensity * 2.0,
          (vaz - vbz) * 0.45,
          intensity
        );
      }
    }
  }

  const hud = new ApexGP.HUD.HUDController({
    onEnterGarage() {
      enterGarage();
    },
    onQuickStartFromTitle() {
      sound.unlock();
      if (!state.garageLoaded) {
        loadGarageScene();
        state.garageLoaded = true;
      }
      startSession(false);
    },
    onSelectTrackAndCar(trackId, carId, autoStart) {
      sound.unlock();
      let needSceneReload = !state.garageLoaded;
      if (trackId) {
        const isPrac = !!(ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(trackId));
        if (isPrac) {
          state.mode = 'free_drive';
          hud.trackCat = 'practice';
        } else if (autoStart) {
          state.mode = 'time_attack';
          hud.trackCat = 'circuit';
        }
        applyEffectiveWeather(true);
      }
      if (trackId && state.trackId !== trackId) {
        state.trackId = trackId;
        const tr = ApexGP.Tracks.get(trackId);
        state.selectedLaps = tr ? tr.raceLaps || 2 : 2;
        needSceneReload = true;
      }
      if (carId && state.carId !== carId) {
        state.carId = carId;
        const carDef = ApexGP.Cars.get(carId);
        sound.setCarProfile(carDef);
        state.paintHex = carDef.defaultColor;
        state.tuning = ApexGP.Cars.getTuning(carId);
        publishGameSyncState('car_selected');
      }
      ghost.clearAll(); state.taBestGhostTime = null;
      if (needSceneReload || autoStart) {
        loadGarageScene();
        state.garageLoaded = true;
      } else if (state.garageLoaded && state.track) {
        rebuildPlayerVehicle();
      }
      if (!autoStart) {
        loadGlobalTopGhostForTrack(state.trackId);
      }
      hud.renderTitleLobby(state);
      hud.renderGarageOptions(state);
      hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
      if (autoStart) {
        startSession(false);
      }
    },
    onRecordsChanged() {
      if (state.track && ApexGP.Records) {
        const cRec = ApexGP.Records.getCarTrackRecord(state.track.id, state.carId);
        state.savedBestLap = cRec ? cRec.bestLap : null;
      }
      hud.renderTitleLobby(state);
      if (state.garageLoaded) hud.renderGarageOptions(state);
    },
    onReturnTitle() {
      returnToTitle();
    },
    onSelectTrack(trackId) {
      const isPractice = !!(ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(trackId));
      let modeChanged = false;
      if (isPractice && state.mode !== 'free_drive') {
        state.mode = 'free_drive';
        modeChanged = true;
        hud.showToast('🌀 연습장 선택 · 자율주행 모드로 전환되었습니다', 2.4);
      }
      hud.trackCat = isPractice ? 'practice' : 'circuit';
      if (state.trackId === trackId) {
        if (modeChanged) {
          applyEffectiveWeather(true);
          syncGhostHud();
          if (state.garageLoaded) hud.renderGarageOptions(state);
          hud.renderTitleLobby(state);
        }
        return;
      }
      state.trackId = trackId;
      const tr = ApexGP.Tracks.get(trackId);
      state.selectedLaps = tr ? tr.raceLaps || 2 : 2;
      ghost.clearAll(); state.taBestGhostTime = null;
      if (modeChanged) applyEffectiveWeather(true);
      if (state.garageLoaded) {
        loadGarageScene();
        hud.renderGarageOptions(state);
      }
      loadGlobalTopGhostForTrack(state.trackId);
      hud.renderTitleLobby(state);
    },
    onCycleTitleTrack() {
      const list = state.mode === 'free_drive'
        ? ((ApexGP.Tracks && ApexGP.Tracks.list) || [])
        : ((ApexGP.Tracks && ApexGP.Tracks.getCircuitTracks)
          ? ApexGP.Tracks.getCircuitTracks()
          : ((ApexGP.Tracks && ApexGP.Tracks.list) || []));
      if (list.length <= 1) return;
      const curIdx = list.findIndex((t) => t.id === state.trackId);
      const nextTrack = list[(curIdx + 1) % list.length];
      if (nextTrack) this.onSelectTrack(nextTrack.id);
    },
    onStepTitleCar(delta) {
      const list = (ApexGP.Cars && ApexGP.Cars.list) || [];
      if (list.length <= 1) return;
      const curIdx = list.findIndex((c) => c.id === state.carId);
      const nextIdx = (curIdx + (delta || 1) + list.length) % list.length;
      if (list[nextIdx]) this.onSelectCar(list[nextIdx].id);
    },
    onSelectCar(carId) {
      state.carId = carId;
      const carDef = ApexGP.Cars.get(carId);
      sound.setCarProfile(carDef);
      state.paintHex = carDef.defaultColor;
      state.tuning = ApexGP.Cars.getTuning(carId);
      ghost.clearAll(); state.taBestGhostTime = null;
      if (state.garageLoaded && state.track) {
        rebuildPlayerVehicle();
        hud.renderGarageOptions(state);
        hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
      }
      if (state.mode === 'time_attack') {
        loadGlobalTopGhostForTrack(state.trackId);
      } else {
        applyGhostVisualStyle();
        syncGhostHud();
      }
      hud.renderTitleLobby(state);
      publishGameSyncState('car_selected');
    },
    onSelectGroupFilter(group) {
      state.groupFilter = group || 'all';
      hud.renderGarageOptions(state);
    },
    onSelectInductionFilter(ind) {
      state.inductionFilter = ind || 'all';
      hud.renderGarageOptions(state);
    },
    onRevStart() {
      sound.unlock();
      sound.setCarProfile(ApexGP.Cars.get(state.carId));
      state.garageRevHold = true;
      state.garageAudioTimer = 0;
      if (hud.el.revBtn) hud.el.revBtn.classList.add('revving');
    },
    onRevStop() {
      if (!state.garageRevHold) return;
      state.garageRevHold = false;
      state.garageAudioTimer = 2.6;
      if (hud.el.revBtn) hud.el.revBtn.classList.remove('revving');
    },
    onSelectPaint() {
      const carDef = ApexGP.Cars.get(state.carId);
      state.paintHex = carDef.defaultColor;
      world.setPlayerCar(carDef, state.paintHex);
      applyGhostVisualStyle();
      hud.renderGarageOptions(state);
    },
    onSelectMode(mode) {
      state.mode = mode;
      if (
        mode !== 'free_drive' &&
        ApexGP.Tracks &&
        ApexGP.Tracks.isPracticeTrack &&
        ApexGP.Tracks.isPracticeTrack(state.trackId)
      ) {
        state.trackId = 'apex_gp';
        const defTr = ApexGP.Tracks.get('apex_gp');
        state.selectedLaps = defTr ? (defTr.raceLaps || 2) : 2;
        hud.trackCat = 'circuit';
        ghost.clearAll(); state.taBestGhostTime = null;
        if (state.garageLoaded) loadGarageScene();
        hud.showToast('🏁 서킷 전용 모드 · APEX GP 서킷으로 전환되었습니다', 2.2);
      }
      applyEffectiveWeather(true);
      if (state.mode === 'time_attack') {
        loadGlobalTopGhostForTrack(state.trackId);
      } else {
        applyGhostVisualStyle();
        syncGhostHud();
      }
      hud.renderGarageOptions(state);
      hud.renderTitleLobby(state);
    },
    onWeatherChange(preset) {
      const clean = sanitizeWeatherPreset(preset);
      if (state.mode === 'time_attack') {
        applyEffectiveWeather(true);
        hud.showToast('타임어택: 기본 드라이 고정 (공정 랭킹)', 2.2);
        return;
      }
      state.weatherPreset = clean;
      try {
        localStorage.setItem(WEATHER_STORAGE_KEY, clean);
      } catch (e) {
        console.warn('[ApexGP] failed to save weather preset:', e && e.message || e);
      }
      if (isMultiplayerMode() && ApexGP.Multiplayer && ApexGP.Multiplayer.isHost && ApexGP.Multiplayer.isHost()) {
        ApexGP.Multiplayer.updateSettings({ weather: clean });
      }
      applyEffectiveWeather(false);
      if (hud && hud.renderTitleLobby) hud.renderTitleLobby(state);
    },
    onSelectRaceDifficulty(diff) {
      if (ApexGP.AI && ApexGP.AI.RACE_DIFFICULTIES && ApexGP.AI.RACE_DIFFICULTIES[diff]) {
        state.raceDifficulty = diff;
        hud.renderGarageOptions(state);
        hud.renderTitleLobby(state);
      }
    },
    onSelectRaceGridSize(size) {
      const n = Math.max(2, Math.min(8, Math.round(Number(size) || 4)));
      state.raceGridSize = n;
      hud.renderGarageOptions(state);
    },
    onSelectLaps(laps) {
      state.selectedLaps = Math.max(1, Math.min(20, Math.round(Number(laps) || 1)));
      hud.renderGarageOptions(state);
    },
    onStepLaps(delta) {
      state.selectedLaps = Math.max(1, Math.min(20, (state.selectedLaps || 2) + (Number(delta) || 0)));
      hud.renderGarageOptions(state);
    },
    onSetAiSimCount(style, count) {
      if (!state.aiSimConfig) state.aiSimConfig = { grip: 1, drift: 1, hybrid: 1 };
      if (!['grip', 'drift', 'hybrid'].includes(style)) return;
      const val = Math.max(0, Math.min(4, Math.round(Number(count) || 0)));
      const next = Object.assign({}, state.aiSimConfig, { [style]: val });
      const total = (next.grip || 0) + (next.drift || 0) + (next.hybrid || 0);
      if (total <= 0) {
        hud.showToast('AI 시뮬레이션은 최소 1대 이상이어야 합니다', 1.8);
        return;
      }
      if (total > 6) {
        hud.showToast('최대 6대까지 조합할 수 있습니다', 1.8);
        return;
      }
      state.aiSimConfig = next;
      hud.renderGarageOptions(state);
    },
    onSimRosterUpdate(index, field, value) {
      if (!Array.isArray(state.aiSimRoster) || !state.aiSimRoster[index]) return;
      if (field === 'styleMode') return;
      state.aiSimRoster[index][field] = value;
      state.aiSimRoster[index].styleMode = 'optimal';
      state.aiSimPresetId = 'custom';
      saveStoredSimRoster(state.aiSimRoster);
      hud.renderGarageOptions(state);
    },
    onSimRosterAdd() {
      if (!Array.isArray(state.aiSimRoster)) state.aiSimRoster = [];
      if (state.aiSimRoster.length >= 6) {
        hud.showToast('최대 6대까지 편성할 수 있습니다', 1.8);
        return;
      }
      const list = (ApexGP.Cars && ApexGP.Cars.list) || [];
      const used = new Set(state.aiSimRoster.map((r) => r.carId));
      const pick = list.find((c) => !used.has(c.id)) || list[0];
      state.aiSimRoster.push({
        carId: pick ? pick.id : state.carId,
        styleMode: 'optimal',
        difficulty: 'ace'
      });
      state.aiSimPresetId = 'custom';
      saveStoredSimRoster(state.aiSimRoster);
      hud.renderGarageOptions(state);
    },
    onSimRosterRemove(index) {
      if (!Array.isArray(state.aiSimRoster) || state.aiSimRoster.length <= 1) return;
      state.aiSimRoster.splice(index, 1);
      state.aiSimPresetId = 'custom';
      saveStoredSimRoster(state.aiSimRoster);
      hud.renderGarageOptions(state);
    },
    onSimRosterPreset(presetId) {
      state.aiSimRoster = buildSimRosterPreset(presetId, state.carId);
      state.aiSimPresetId = presetId;
      saveStoredSimRoster(state.aiSimRoster);
      hud.renderGarageOptions(state);
      const lbls = {
        extreme4: '익스트림 4파전 (ACE · STOCK)',
        perf4: '퍼포먼스 4파전 (ACE · STOCK)',
        std4: '스탠다드 4파전 (ACE · STOCK)',
        same_diffs: '현재 차량 지능전 (ACE · PRO · 중급 · 초급)'
      };
      hud.showToast(`배틀 프리셋 적용: ${lbls[presetId] || presetId}`, 2.0);
    },
    onTuningChange(key, value) {
      state.tuning[key] = value;
      state.tuning = ApexGP.Cars.sanitizeTuning(state.tuning);
      ApexGP.Cars.saveTuning(state.carId, state.tuning);
      if (state.playerPhys) {
        state.playerPhys.setTuning(state.tuning);
        if (state.screen === 'racing') {
          state.playerPhys.lapTuningChanged = true;
        }
      }
      hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
      publishGameSyncState('tuning_changed');
    },
    onSelectPreset(presetId) {
      const preset = ApexGP.Cars.presets[presetId];
      if (!preset) return;
      const carDef = ApexGP.Cars.get(state.carId);
      state.tuning = preset.apply(carDef);
      ApexGP.Cars.saveTuning(state.carId, state.tuning);
      if (state.playerPhys) {
        state.playerPhys.setTuning(state.tuning);
        if (state.screen === 'racing') {
          state.playerPhys.lapTuningChanged = true;
        }
      }
      hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
      publishGameSyncState('tuning_changed');
      if (state.screen === 'racing' || state.screen === 'pit') {
        hud.showToast(`셋업 적용: ${preset.label}`);
      }
    },
    onStartRace() {
      sound.unlock();
      startSession();
    },
    onOpenPit() {
      if (state.screen === 'racing') {
        openInRaceEscMenu('tuning');
      }
    },
    onCycleCamera() {
      if (state.screen !== 'garage' && state.screen !== 'title') {
        const camInfo = world.cycleCamera();
        saveActiveDrivePrefs();
        const msg =
          camInfo.id === 'free_cam'
            ? window.APEX_MOBILE
              ? '카메라: 자유 시점 (드래그: 360° 회전 · 두 손가락: 확대/축소 · 더블탭: 초기화)'
              : '카메라: 자유 시점 (드래그: 360° 회전 · 휠: 확대/축소 · 더블클릭: 초기화)'
            : `카메라: ${camInfo.name}`;
        hud.showToast(msg, camInfo.id === 'free_cam' ? 3.2 : 1.8);
      }
    },
    onClosePit() {
      if (hud.isRecordsModalOpen && hud.isRecordsModalOpen()) {
        hud.closeRecordsModal(false);
      }
    },
    onSyncTuningView() {
      hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
    },
    onRetryRace() {
      sound.unlock();
      if (isMultiplayerMode()) {
        if (ApexGP.Multiplayer && ApexGP.Multiplayer.isHost()) {
          ApexGP.Multiplayer.returnToLobby();
        } else {
          hud.showToast('호스트가 로비로 복귀할 때까지 기다리거나 [방 나가기]를 눌러주세요.', 2.6);
        }
        return;
      }
      startSession();
    },
    onReturnGarage() {
      if (isMultiplayerMode()) {
        leaveMultiplayerAndReturnTitle();
        return;
      }
      returnToGarage();
    },
    onHudExit() {
      if (isMultiplayerMode()) {
        if (ApexGP.Multiplayer && ApexGP.Multiplayer.isHost()) {
          ApexGP.Multiplayer.returnToLobby();
        } else {
          leaveMultiplayerAndReturnTitle();
        }
        return;
      }
      // Mouse click on HUD "차고" button -> direct exit to garage
      returnToGarage();
    },
    onMpReturnAllToLobby() {
      if (isMultiplayerMode() && ApexGP.Multiplayer && ApexGP.Multiplayer.isHost()) {
        ApexGP.Multiplayer.returnToLobby();
      }
    },
    onOpenTimeAttackResult() {
      if (state.mode !== 'time_attack' || state.screen !== 'racing') return;
      openInRaceEscMenu('leaderboard');
    },
    onShowTimeAttackFinish() {
      if (state.mode === 'time_attack' && state.taSessionLaps > 0 && state.playerPhys && state.playerPhys.bestLap !== null) {
        showTimeAttackBroadcastResult('manual');
      }
    },
    onCloseRecordsModal() {
      // Unified overlay pause/resume edge-trigger in loop() starts the 3-2-1 countdown once all overlays close.
      return;
    },
    onDetailWidgetsChanged() {
      saveActiveDrivePrefs();
    },
    onSaveDriveDefaults() {
      const snap = collectCurrentDrivePrefs();
      try {
        localStorage.setItem(DRIVE_PREFS_KEY, JSON.stringify(snap));
        localStorage.setItem(DRIVE_USER_DEFAULT_KEY, JSON.stringify(snap));
      } catch (e) {
        console.warn('[ApexGP] failed to save drive defaults:', e && e.message || e);
      }
    },
    onRestoreDriveDefaults(forceFactory) {
      if (forceFactory) {
        try {
          localStorage.removeItem(DRIVE_PREFS_KEY);
          localStorage.removeItem(DRIVE_USER_DEFAULT_KEY);
        } catch (e) {
          console.warn('[ApexGP] failed to clear drive defaults:', e && e.message || e);
        }
        applyDrivePrefsObj(FACTORY_DRIVE_PREFS, true);
      } else {
        const userDef = loadStoredDrivePrefs(DRIVE_USER_DEFAULT_KEY);
        if (userDef) {
          applyDrivePrefsObj(userDef, true);
        }
      }
    },
    onContinueTimeAttack() {
      if (state.screen !== 'finish' || state.mode !== 'time_attack') return;
      startResumeCountdown();
    },
    onToggleTaAutoResult(enabled) {
      state.taAutoResult = !!enabled;
      try {
        localStorage.setItem('apex_circuit_ta_auto_result_v1', state.taAutoResult ? '1' : '0');
      } catch (e) {
        console.warn('[ApexGP] failed to save taAutoResult:', e && e.message || e);
      }
      saveActiveDrivePrefs();
      hud.showToast(
        state.taAutoResult
          ? '랩 완주마다 결과 화면을 자동으로 표시합니다'
          : '연속 핫랩 모드: 상단 [🏁 결과] 또는 Esc로 언제든 결과를 볼 수 있습니다',
        2.6
      );
    },
    onToggleMute() {
      sound.unlock();
      const muted = sound.toggleMute();
      hud.syncAudioControls(sound.getVolumes());
      if (state.screen !== 'garage') {
        hud.showToast(muted ? '사운드: 음소거' : '사운드: 켜짐');
      }
    },
    onVolumeChange(vol) {
      sound.unlock();
      sound.setVolume(vol);
      hud.syncAudioControls(sound.getVolumes());
    },
    onChannelVolumeChange(ch, vol) {
      sound.unlock();
      sound.setChannelVolume(ch, vol);
      hud.syncAudioControls(sound.getVolumes());
    },
    onSelectSpeedFx(level) {
      if (level !== 'off' && level !== 'subtle' && level !== 'strong') return;
      state.speedFxLevel = level;
      world.setSpeedFxLevel(level);
      hud.syncSpeedFxButtons(level);
      try {
        localStorage.setItem('apex_circuit_speed_fx_v1', level);
      } catch (e) {
        console.warn('[ApexGP] failed to save speedFxLevel:', e && e.message || e);
      }
      saveActiveDrivePrefs();
      const lblMap = { off: '끄기', subtle: '은은하게', strong: '강하게' };
      if (state.screen !== 'garage' && state.screen !== 'title') {
        hud.showToast(`고속 바람·카메라 연출: ${lblMap[level]}`);
      }
    },
    onSelectResQuality(preset) {
      applyResQuality(preset, false);
    },
    onSelectLowSpec(enabled) {
      setLowSpecMode(enabled, false);
    },
    onSelectRacingLine(visible) {
      setRacingLineVisible(visible, false);
    },
    onToggleRacingLine() {
      setRacingLineVisible(!(world && world.showRacingLine), false);
    },
    onRefreshRenderStats() {
      pushRenderStatsToBridge(typeof fpsLastShown === 'number' && fpsLastShown > 0 ? fpsLastShown : 0);
    },
    onToggleChannelMute(ch) {
      sound.unlock();
      sound.toggleChannelMute(ch);
      hud.syncAudioControls(sound.getVolumes());
    },
    onToggleTcs() {
      state.tcsEnabled = !state.tcsEnabled;
      if (state.playerPhys) {
        state.playerPhys.tcsEnabled = state.tcsEnabled;
    state.playerPhys.manualGear = state.manualGear;
      }
      if (hud.isRecordsModalOpen && hud.isRecordsModalOpen()) {
        hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
      }
      saveActiveDrivePrefs();
      if (state.screen !== 'garage') {
        hud.showToast(
          state.tcsEnabled ? 'TCS 차체 자세제어: 켜짐 (T)' : 'TCS 차체 자세제어: 꺼짐 (T)'
        );
      }
    },
    onSelectSpectatorTarget(target) {
      if (!isSpectatorBattleMode()) return;
      const maxIdx = Math.max(0, state.aiDrivers.length - 1);
      state.spectatorTarget =
        target === 'overview' ? 'overview' : Math.max(0, Math.min(maxIdx, Number(target) || 0));
      const label =
        state.spectatorTarget === 'overview'
          ? `전체 조감 카메라 (${state.aiDrivers.length}대 동시 관전)`
          : state.aiDrivers[state.spectatorTarget]
            ? `관전: ${state.aiDrivers[state.spectatorTarget].label}`
            : '관전 전환';
      hud.showToast(label, 1.8);
    },
    onSetSimSpeed(spd) {
      if (!isSpectatorBattleMode()) return;
      const n = Number(spd) || 1;
      state.simSpeed = Math.max(1, Math.min(40, Math.round(n * 2) / 2));
      if (state.simSpeed > 1) sound.silence();
      hud.showToast(`시뮬레이션 속도: ${state.simSpeed}× 배속`, 1.6);
    },
    onToggleAiSimCollision(enabled) {
      state.aiSimCollision = !!enabled;
      try {
        localStorage.setItem('apex_circuit_ai_sim_collision_v1', state.aiSimCollision ? '1' : '0');
      } catch (e) {
        console.warn('[ApexGP] failed to save aiSimCollision:', e && e.message || e);
      }
      hud.syncAiSimCollision(state.aiSimCollision);
      if (!state.aiSimCollision && state.aiDrivers.length > 0) {
        for (let i = 0; i < state.aiDrivers.length; i++) {
          if (state.aiDrivers[i].phys) state.aiDrivers[i].phys.collisionGhostTimer = 0;
        }
      }
      if (state.screen !== 'garage' && state.screen !== 'title') {
        hud.showToast(
          state.aiSimCollision
            ? '💥 AI 시뮬 차량 충돌: 켜짐 (접촉 시 충격량 비례 고스팅)'
            : '👻 AI 시뮬 차량 충돌: 꺼짐 (고스팅 · 최적 주행)',
          2.0
        );
      }
    },
    onHapticChange(on) {
      state.hapticEnabled = !!on;
      try {
        localStorage.setItem(HAPTIC_STORAGE_KEY, state.hapticEnabled ? '1' : '0');
      } catch (e) {
        console.warn('[ApexGP] failed to save haptic pref:', e && e.message || e);
      }
      if (hud && typeof hud.syncHapticUI === 'function') {
        hud.syncHapticUI(state.hapticEnabled);
      }
    },
    onShowSimReport() {
      if (!isSpectatorBattleMode() || state.aiDrivers.length === 0) return;
      state.simReportShown = true;
      state.screen = 'finish';
      sound.silence();
      hud.showSimReport(buildSimReport());
    },
    onMpCreateRoom(opts) {
      sound.unlock();
      if (!ApexGP.Multiplayer) {
        hud.setMultiplayerError('멀티플레이 모듈을 불러오지 못했습니다.');
        return;
      }
      hud.setMultiplayerError('');
      hud.setMultiplayerBusy(true, '멀티플레이 방을 생성하는 중...');
      ApexGP.Multiplayer.createRoom({
        name: opts.name,
        carId: state.carId,
        paintHex: state.paintHex,
        trackId: opts.trackId || state.trackId,
        totalLaps: opts.totalLaps || 3,
        mode: opts.mode || 'multi_race',
        carGroup: opts.carGroup || 'all',
        weather: sanitizeWeatherPreset(opts.weather || state.weatherPreset),
        fillAi: !!opts.fillAi,
        collisionEnabled: opts.collisionEnabled !== false
      })
        .then((res) => {
          hud.setMultiplayerBusy(false, '');
          state.mpRoomState = res.state;
          hud.renderMultiplayerLobby(res.state, state);
          hud.showToast(`🌐 방 생성 완료! 코드: ${res.roomCode}`, 2.6);
        })
        .catch((err) => {
          hud.setMultiplayerBusy(false, '');
          hud.setMultiplayerError((err && err.message) || '방 생성에 실패했습니다.');
        });
    },
    onMpJoinRoom(code, opts) {
      sound.unlock();
      if (!ApexGP.Multiplayer) {
        hud.setMultiplayerError('멀티플레이 모듈을 불러오지 못했습니다.');
        return;
      }
      hud.setMultiplayerError('');
      hud.setMultiplayerBusy(true, `방 ${code}에 연결하는 중...`);
      ApexGP.Multiplayer.joinRoom(code, {
        name: opts.name,
        carId: state.carId,
        paintHex: state.paintHex
      })
        .then((res) => {
          hud.setMultiplayerBusy(false, '');
          state.mpRoomState = res.state;
          hud.renderMultiplayerLobby(res.state, state);
          hud.showToast(`⚡ 방 ${res.roomCode}에 참가했습니다!`, 2.4);
        })
        .catch((err) => {
          hud.setMultiplayerBusy(false, '');
          hud.setMultiplayerError((err && err.message) || '방 참가에 실패했습니다.');
        });
    },
    onMpLeaveRoom() {
      leaveMultiplayerAndReturnTitle();
    },
    onMpUpdateSettings(patch) {
      if (!ApexGP.Multiplayer || !ApexGP.Multiplayer.isHost()) return;
      let nextPatch = patch ? Object.assign({}, patch) : {};
      const curRoom = typeof ApexGP.Multiplayer.getState === 'function'
        ? ApexGP.Multiplayer.getState()
        : (typeof ApexGP.Multiplayer.getRoomState === 'function' ? ApexGP.Multiplayer.getRoomState() : null);
      const effMode = nextPatch.mode || (curRoom && curRoom.mode) || 'multi_race';
      const effTrack = nextPatch.trackId || (curRoom && curRoom.trackId) || state.trackId || 'apex_gp';
      if (
        effMode === 'multi_race' &&
        ApexGP.Tracks &&
        ApexGP.Tracks.isPracticeTrack &&
        ApexGP.Tracks.isPracticeTrack(effTrack)
      ) {
        nextPatch.trackId = 'apex_gp';
      }
      if (typeof nextPatch.weather === 'string') {
        nextPatch.weather = sanitizeWeatherPreset(nextPatch.weather);
      }
      ApexGP.Multiplayer.updateSettings(nextPatch);
    },
    onMpUpdateLocalVehicle({ carId, paintHex }) {
      if (carId && ApexGP.Multiplayer && ApexGP.Multiplayer.isInRoom()) {
        const curMp = ApexGP.Multiplayer.getState();
        const allowedGroup = (curMp && curMp.carGroup) || 'all';
        if (allowedGroup !== 'all') {
          const chosen = ApexGP.Cars && ApexGP.Cars.get(carId);
          if (chosen && chosen.group !== allowedGroup) {
            hud.showToast('🔒 현재 방은 해당 등급 차량만 선택 가능합니다.', 2.2);
            return;
          }
        }
      }
      if (carId) {
        const carDef = ApexGP.Cars.get(carId);
        if (carDef) {
          state.carId = carDef.id;
          state.tuning = ApexGP.Cars.getTuning(carDef.id);
          sound.setCarProfile(carDef);
          if (!paintHex) state.paintHex = carDef.defaultColor;
        }
      }
      if (paintHex) {
        state.paintHex = paintHex;
      }
      if (ApexGP.Multiplayer && ApexGP.Multiplayer.isInRoom()) {
        ApexGP.Multiplayer.updateLocalPlayer({
          carId: state.carId,
          paintHex: state.paintHex
        });
      }
      hud.renderTitleLobby(state);
    },
    onMpToggleReady() {
      if (!ApexGP.Multiplayer || !ApexGP.Multiplayer.isInRoom()) return;
      const me = ApexGP.Multiplayer.getLocalPlayer();
      if (!me) return;
      ApexGP.Multiplayer.updateLocalPlayer({ ready: !me.ready });
    },
    onMpStartSession() {
      sound.unlock();
      if (!ApexGP.Multiplayer || !ApexGP.Multiplayer.isHost()) return;
      ApexGP.Multiplayer.startSession();
    },
    onGhostSourceToggle() {
      const next = state.ghostSource === 'global' ? 'personal' : 'global';
      state.ghostSource = next;
      if (ghost && typeof ghost.setGhostSource === 'function') {
        ghost.setGhostSource(next);
      }
      try {
        localStorage.setItem(GHOST_SOURCE_STORAGE_KEY, next);
      } catch (e) {
        console.warn('[ApexGP] failed to save ghost source:', (e && e.message) || e);
      }
      applyGhostVisualStyle();
      syncGhostHud();
      if (next === 'global') {
        loadGlobalTopGhostForTrack(state.trackId);
      }
      if (hud && typeof hud.showToast === 'function') {
        const grpKo = getGhostGroupLabelKo(getGhostGroupForCar(state.carId));
        hud.showToast(
          next === 'global' ? `👑 ${grpKo} 1위 고스트 모드` : '👻 내 베스트 고스트 모드',
          2.0
        );
      }
    },
    onMpQuickChat(text) {
      sendMpQuickChat(text);
    },
    onMpSpectateCycle(delta) {
      cycleMpSpectate(typeof delta === 'number' ? delta : 1);
    },
    onMpSpectateToggleResults(showResults) {
      toggleMpSpectateResults(!!showResults);
    }
  });


  function collectCurrentDrivePrefs() {
    return {
      detailWidgetsVisible: !!(hud && hud.detailWidgetsVisible),
      tcsEnabled: !!state.tcsEnabled,
      manualGear: !!state.manualGear,
      showRacingLine: !!(world && world.showRacingLine),
      cameraMode: world && typeof world.cameraMode === 'number' ? world.cameraMode : 1,
      speedFxLevel: state.speedFxLevel || 'subtle',
      taAutoResult: state.taAutoResult !== false,
      lowSpecMode: !!state.lowSpecMode
    };
  }

  function saveActiveDrivePrefs() {
    try {
      localStorage.setItem(DRIVE_PREFS_KEY, JSON.stringify(collectCurrentDrivePrefs()));
    } catch (e) {
      console.warn('[ApexGP] failed to save active drive prefs:', e && e.message || e);
    }
  }

  function applyDrivePrefsObj(prefs, persistActive) {
    const p = Object.assign({}, FACTORY_DRIVE_PREFS, prefs || {});
    state.tcsEnabled = p.tcsEnabled !== false;
    state.manualGear = window.APEX_MOBILE ? false : !!p.manualGear;
    state.taAutoResult = p.taAutoResult !== false;
    state.lowSpecMode = !!p.lowSpecMode;
    if (p.speedFxLevel === 'off' || p.speedFxLevel === 'subtle' || p.speedFxLevel === 'strong') {
      state.speedFxLevel = p.speedFxLevel;
    }
    if (state.playerPhys) {
      state.playerPhys.tcsEnabled = state.tcsEnabled;
      state.playerPhys.manualGear = state.manualGear;
    }
    if (world) {
      if (world.setRacingLineVisible) world.setRacingLineVisible(p.showRacingLine !== false);
      if (world.setCameraMode) world.setCameraMode(p.cameraMode);
      if (world.setSpeedFxLevel) world.setSpeedFxLevel(state.speedFxLevel);
      if (world.setLowSpecMode) world.setLowSpecMode(state.lowSpecMode);
    }
    if (hud) {
      if (hud.toggleDetailWidgets) hud.toggleDetailWidgets(!!p.detailWidgetsVisible, true);
      if (hud.syncSpeedFxButtons) hud.syncSpeedFxButtons(state.speedFxLevel);
      if (hud.setLowSpecMode) hud.setLowSpecMode(state.lowSpecMode);
      if (hud.syncRacingLineButtons) hud.syncRacingLineButtons(p.showRacingLine !== false);
    }
    if (sound && sound.setLowSpecMode) {
      sound.setLowSpecMode(state.lowSpecMode);
    }
    if (persistActive) {
      saveActiveDrivePrefs();
      try {
        localStorage.setItem('apex_circuit_speed_fx_v1', state.speedFxLevel);
        localStorage.setItem('apex_circuit_ta_auto_result_v1', state.taAutoResult ? '1' : '0');
        localStorage.setItem(LOW_SPEC_STORAGE_KEY, state.lowSpecMode ? '1' : '0');
      } catch (e) {
        console.warn('[ApexGP] failed to persist drive prefs:', e && e.message || e);
      }
    }
  }

  function formatRenderStatsBadge() {
    if (!world || !world.getRenderStats) return '네이티브 100%';
    const st = world.getRenderStats();
    const cfg = RES_QUALITY_PRESETS[state.resQuality] || RES_QUALITY_PRESETS.native;
    const pct = cfg.pct || Math.round((cfg.scale || 1) * 100);
    return `${st.width}×${st.height} · ${pct}% · DPR ${st.pixelRatio.toFixed(2)} · AF${st.maxAnisotropy}x`;
  }

  let bridgeStatsWarned = false;

  function pushRenderStatsToBridge(fpsValue) {
    if (!world || !world.getRenderStats) return;
    const st = world.getRenderStats();
    const badge = formatRenderStatsBadge();
    if (hud && hud.syncResQualityButtons) {
      hud.syncResQualityButtons(state.resQuality, badge);
    }
    if (
      window.ApexAndroidBridge &&
      typeof window.ApexAndroidBridge.onRenderStatsUpdated === 'function'
    ) {
      try {
        window.ApexAndroidBridge.onRenderStatsUpdated(
          st.width,
          st.height,
          st.pixelRatio,
          Math.max(0, Math.round(fpsValue || 0)),
          state.resQuality
        );
      } catch (e) {
        if (!bridgeStatsWarned) {
          bridgeStatsWarned = true;
          console.warn('[ApexGP] AndroidBridge render stats failed:', e && e.message || e);
        }
      }
    }
  }

  function applyResQuality(preset, silent) {
    const key = RES_QUALITY_PRESETS[preset] ? preset : 'native';
    const cfg = RES_QUALITY_PRESETS[key];
    state.resQuality = key;
    if (world && world.setResolutionScale) world.setResolutionScale(cfg.scale);
    try {
      localStorage.setItem(RES_QUALITY_STORAGE_KEY, key);
    } catch (e) {
      console.warn('[ApexGP] failed to save resQuality:', e && e.message || e);
    }
    const safeFps = typeof fpsLastShown === 'number' && fpsLastShown > 0 ? fpsLastShown : 0;
    pushRenderStatsToBridge(safeFps);
    if (!silent && state.screen !== 'garage' && state.screen !== 'title') {
      const st = world && world.getRenderStats ? world.getRenderStats() : null;
      const resTxt = st ? ` (${st.width}×${st.height})` : '';
      hud.showToast(`렌더 해상도: ${cfg.label}${resTxt}`);
    }
  }

  function setRacingLineVisible(visible, silent) {
    const on = !!visible;
    if (world && world.setRacingLineVisible) world.setRacingLineVisible(on);
    if (hud && hud.syncRacingLineButtons) hud.syncRacingLineButtons(on);
    saveActiveDrivePrefs();
    if (!silent && state.screen !== 'garage' && state.screen !== 'title') {
      hud.showToast(
        window.APEX_MOBILE
          ? (on ? '주행 라인: 표시' : '주행 라인: 숨김')
          : (on ? '주행 라인: 표시 (L)' : '주행 라인: 숨김 (L)')
      );
    }
  }

  function setLowSpecMode(enabled, silent) {
    state.lowSpecMode = !!enabled;
    if (world && world.setLowSpecMode) world.setLowSpecMode(state.lowSpecMode);
    if (hud && hud.setLowSpecMode) hud.setLowSpecMode(state.lowSpecMode);
    if (sound && sound.setLowSpecMode) sound.setLowSpecMode(state.lowSpecMode);
    if (state.playerPhys && world && world.playerCar && world.syncCarMesh) {
      world.syncCarMesh(
        world.playerCar,
        state.playerPhys,
        0.016,
        state.screen === 'garage' ? state.tuning : null
      );
    }
    try {
      localStorage.setItem(LOW_SPEC_STORAGE_KEY, state.lowSpecMode ? '1' : '0');
    } catch (e) {
      console.warn('[ApexGP] failed to save lowSpecMode:', e && e.message || e);
    }
    saveActiveDrivePrefs();
    const safeFps = typeof fpsLastShown === 'number' && fpsLastShown > 0 ? fpsLastShown : 0;
    pushRenderStatsToBridge(safeFps);
    if (!silent && state.screen !== 'garage' && state.screen !== 'title') {
      hud.showToast(state.lowSpecMode ? '🔋 저사양 모드: 켜짐' : '🔋 저사양 모드: 꺼짐');
    }
  }

  function applyGraphicsQuality(preset, silent) {
    applyResQuality(preset, silent);
  }

  window.ApexGraphicsControl = {
    setQuality(preset) {
      applyResQuality(preset, true);
    },
    setLowSpec(enabled) {
      setLowSpecMode(enabled, true);
    },
    getQuality() {
      return state.resQuality;
    },
    getStats() {
      return world && world.getRenderStats ? world.getRenderStats() : null;
    }
  };

  function isSpectatorBattleMode() {
    return state.mode === 'ai_style_battle';
  }

  function isMultiplayerMode() {
    return state.mode === 'multi_race' || state.mode === 'multi_freeroam';
  }

  let _garageLoadingNow = false;
  function finishEnterGarage() {
    applyEffectiveWeather(true);
    world.setGarageMode(true, state.playerPhys);
    state.screen = 'garage';
    hud.setScreen('garage');
    hud.renderGarageOptions(state);
    hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
    if (state.mode === 'time_attack') {
      loadGlobalTopGhostForTrack(state.trackId);
    } else {
      syncGhostHud();
    }
  }

  function enterGarage() {
    sound.unlock();
    if (!state.garageLoaded) {
      if (_garageLoadingNow) return;
      _garageLoadingNow = true;
      const bl = window.__apexBootLoader;
      if (bl && typeof bl.show === 'function') {
        bl.show('차고지 3D 쇼룸 불러오는 중...', 32);
      }
      const runBuild = () => {
        try {
          if (bl && typeof bl.set === 'function') bl.set(68, '트랙 · 차량 메시 생성 중...');
          loadGarageScene();
          state.garageLoaded = true;
          finishEnterGarage();
        } finally {
          _garageLoadingNow = false;
          if (bl && typeof bl.finish === 'function') bl.finish('차고지 준비 완료!');
        }
      };
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => requestAnimationFrame(runBuild));
      } else {
        setTimeout(runBuild, 16);
      }
      return;
    }
    finishEnterGarage();
  }

  function returnToTitle() {
    wasSoloOverlayPaused = false;
    clearMpSpectate(true);
    if (ApexGP.Records) ApexGP.Records.flushTelemetry();
    sound.silence();
    if (sound.clearRemoteVehicles) sound.clearRemoteVehicles();
    if (world.clearRemoteCars) world.clearRemoteCars();
    if (hud.updateMultiplayerHudBadge) hud.updateMultiplayerHudBadge(null);
    state.garageRevHold = false;
    state.garageAudioTimer = 0;
    state.goBannerTimer = 0;
    state.ghostTimer = 0;
    state.taSessionLaps = 0;
    state.taLastShownLap = 0;
    state.taPendingP2PReposition = false;
    state.taSessionNewCarBest = false;
    state.taSessionNewTrackBest = false;
    state.taLastCompletedLap = null;
    state.postFinishPlayerAi = null;
    clearAI();
    state.screen = 'title';
    applyEffectiveWeather(true);
    syncGhostHud();
    hud.renderTitleLobby(state);
    hud.setScreen('title');
  }

  function loadGarageScene() {
    state.track = ApexGP.Tracks.get(state.trackId);
    state.totalLaps = state.selectedLaps || state.track.raceLaps || TOTAL_RACE_LAPS;
    const garageCarRec = ApexGP.Records && ApexGP.Records.getCarTrackRecord(state.track.id, state.carId);
    state.savedBestLap = garageCarRec ? garageCarRec.bestLap : null;
    world.loadTrack(state.track, getEffectiveWeather());
    rebuildPlayerVehicle();
    world.setGarageMode(true, state.playerPhys);
    clearAI();
  }

  function rebuildPlayerVehicle() {
    const carDef = ApexGP.Cars.get(state.carId);
    sound.setCarProfile(carDef);
    state.playerPhys = new ApexGP.Physics.CarPhysics(state.track, carDef, state.tuning);
    state.playerPhys.tcsEnabled = state.tcsEnabled;
    state.playerPhys.manualGear = state.manualGear;
    syncWetnessToPhysics();
    state.playerPhys.resetToGrid(0, 0);
    world.setPlayerCar(carDef, state.paintHex);
    applyGhostVisualStyle();
    world.syncCarMesh(world.playerCar, state.playerPhys, 0.016, null);
  }

  function clearAI() {
    state.aiDrivers = [];
    state.styleOptimizer = null;
    state.simSpeed = 1;
    world.setAICars([]);
  }

  // ================= MULTIPLAYER ORCHESTRATION =================
  function computeGridSlot(track, slotIndex, totalSlots) {
    const total = Math.max(1, Math.min(12, Number(totalSlots) || 1));
    const idx = Math.max(0, Math.min(total - 1, Number(slotIndex) || 0));
    const trackLen = Math.max((track && track.totalLength) || 1000, 100);
    const m = 1 / trackLen;
    const baseHalfW = (track && track.halfWidth) || 7.5;
    const slotSpacing = 7.5;
    const isOpen = !!(track && track.isPointToPoint);
    let sOff;
    if (isOpen) {
      // Anchor the last slot safely ahead of s=0 so no slot wraps or clamps to 0
      const startMarginM = 6.0;
      const maxSpanM = Math.max(0, trackLen * 0.08 - startMarginM);
      const effSpacing = total > 1 ? Math.min(slotSpacing, maxSpanM / (total - 1)) : 0;
      const distM = startMarginM + (total - 1 - idx) * effSpacing;
      sOff = Math.min(0.08, Math.max(0, distM * m));
    } else {
      const poleMeters = 14;
      sOff = (((poleMeters - idx * slotSpacing) * m) % 1 + 1) % 1;
    }
    let localHalfW = baseHalfW;
    if (track && track.halfWidths && track.getPointAtProgress) {
      const info = track.getPointAtProgress(sOff);
      if (info && typeof info.index === 'number' && track.halfWidths[info.index] > 0) {
        localHalfW = track.halfWidths[info.index];
      }
    }
    const laneX = Math.min(2.6, Math.max(1.6, Math.min(baseHalfW - 2.6, localHalfW - 2.2)));
    const lane = total === 1 ? 0 : (idx % 2 === 0 ? -laneX : laneX);
    return { sOff, lane };
  }

  function computeMultiplayerGridSlot(slotIndex, totalSlots) {
    const mpRoom = state.mpRoomState;
    const maxSlots = Math.max(
      1,
      Number(totalSlots) ||
        (mpRoom && Number(mpRoom.maxPlayers)) ||
        (mpRoom && Array.isArray(mpRoom.players) && mpRoom.players.length) ||
        4
    );
    return computeGridSlot(state.track, slotIndex, maxSlots);
  }

  const AI_DUPLICATE_PAINT_PALETTE = [
    '#dc2626', // Rosso Corsa
    '#2563eb', // Estoril Blue
    '#eab308', // Racing Yellow
    '#f8fafc', // Championship White
    '#16a34a', // Racing Green
    '#f97316', // Papaya Orange
    '#7c3aed', // Ultraviolet
    '#06b6d4', // Miami Blue
    '#ec4899', // Ruby Star
    '#64748b', // Nardo Grey
    '#1e293b', // Obsidian Slate
    '#b91c1c', // Imola Red
    '#0ea5e9', // Laguna Blue
    '#84cc16'  // Signal Green
  ];

  function assignUniqueAiPaints(carDefs, reservedEntries) {
    if (ApexGP.AI && typeof ApexGP.AI.assignUniqueAiPaints === 'function') {
      return ApexGP.AI.assignUniqueAiPaints(carDefs, reservedEntries);
    }
    const counts = Object.create(null);
    const usedByCar = Object.create(null);
    const markUsed = (cid, hex) => {
      if (!cid || !hex) return;
      if (!usedByCar[cid]) usedByCar[cid] = new Set();
      usedByCar[cid].add(String(hex).trim().toLowerCase());
    };
    const reserved = Array.isArray(reservedEntries) ? reservedEntries : [];
    for (let i = 0; i < reserved.length; i++) {
      const r = reserved[i];
      if (!r || !r.carId) continue;
      counts[r.carId] = (counts[r.carId] || 0) + 1;
      markUsed(r.carId, r.color);
    }
    for (let i = 0; i < carDefs.length; i++) {
      const d = carDefs[i];
      if (!d || !d.id) continue;
      counts[d.id] = (counts[d.id] || 0) + 1;
    }

    const out = new Array(carDefs.length);
    for (let i = 0; i < carDefs.length; i++) {
      const d = carDefs[i];
      if (!d) {
        out[i] = AI_DUPLICATE_PAINT_PALETTE[i % AI_DUPLICATE_PAINT_PALETTE.length];
        continue;
      }
      const defColor = d.defaultColor || AI_DUPLICATE_PAINT_PALETTE[i % AI_DUPLICATE_PAINT_PALETTE.length];
      if ((counts[d.id] || 0) <= 1) {
        out[i] = defColor;
        markUsed(d.id, defColor);
        continue;
      }
      const used = usedByCar[d.id] || (usedByCar[d.id] = new Set());
      const defLow = String(defColor).trim().toLowerCase();
      if (!used.has(defLow)) {
        out[i] = defColor;
        used.add(defLow);
        continue;
      }
      const candidates = AI_DUPLICATE_PAINT_PALETTE.filter((c) => !used.has(c.toLowerCase()));
      const pool = candidates.length > 0 ? candidates : AI_DUPLICATE_PAINT_PALETTE;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      out[i] = picked;
      used.add(picked.toLowerCase());
    }
    return out;
  }

  function spawnMultiplayerHostAi(mpState) {
    clearAI();
    if (!mpState || !mpState.fillAi) return;
    if (!ApexGP.Multiplayer || !ApexGP.Multiplayer.isHost()) return;

    const maxSlots = mpState.maxPlayers || 4;
    const players = Array.isArray(mpState.players) ? mpState.players : [];
    const occupied = new Set(players.map((p, i) => (typeof p.slotIndex === 'number' ? p.slotIndex : i)));
    const emptySlots = [];
    for (let s = 0; s < maxSlots; s++) {
      if (!occupied.has(s)) emptySlots.push(s);
    }
    if (emptySlots.length === 0) return;

    const playerDef = ApexGP.Cars.get(state.carId);
    const roomGroup = mpState.carGroup && mpState.carGroup !== 'all' ? mpState.carGroup : null;
    let pool;
    if (roomGroup) {
      const inRoomGroup = ApexGP.Cars.list.filter((c) => c.group === roomGroup);
      const othersInGroup = inRoomGroup.filter((c) => c.id !== state.carId);
      pool = othersInGroup.length > 0 ? othersInGroup : (inRoomGroup.length > 0 ? inRoomGroup : ApexGP.Cars.list);
    } else {
      const sameGroup = ApexGP.Cars.list.filter((c) => c.group === playerDef.group && c.id !== state.carId);
      pool = sameGroup.length > 0 ? sameGroup : ApexGP.Cars.list;
    }

    const aiDefs = emptySlots.map((_, i) => pool[i % pool.length]);
    const reserved = players.map((p) => ({
      carId: p.carId || state.carId,
      color: p.paintHex || (ApexGP.Cars.get(p.carId || state.carId) || {}).defaultColor
    }));
    const aiAssignedColors = assignUniqueAiPaints(aiDefs, reserved);

    const aiRenderEntries = [];
    const mpAiSeed = Math.floor(Math.random() * 1e9);
    for (let i = 0; i < emptySlots.length; i++) {
      const slotIdx = emptySlots[i];
      const def = aiDefs[i];
      const color = aiAssignedColors[i];
      const grid = computeMultiplayerGridSlot(slotIdx, maxSlots);
      const optStyle = ApexGP.AI.resolveOptimalStyle ? ApexGP.AI.resolveOptimalStyle(def, state.track) : 'grip';
      const profile = ApexGP.AI.buildRaceProfile('intermediate', i, emptySlots.length, optStyle, mpAiSeed);
      const phys = new ApexGP.Physics.CarPhysics(state.track, def, def.defaultTuning);
      phys.isAi = true;
      phys.tcsEnabled = optStyle !== 'drift';
      phys.resetToGrid(grid.sOff, grid.lane);

      const aiName = `AI ${def.name}`;
      aiRenderEntries.push({
        carDef: def,
        color,
        paintHex: color,
        nameTag: aiName,
        badge: 'AI',
        isAi: true
      });
      const drv = new ApexGP.AI.AIDriver(aiName, phys, profile.paceFactor, grid.lane, {
        profile,
        color,
        styleMode: optStyle,
        requestedStyle: 'optimal',
        difficultyId: 'intermediate'
      });
      drv.mpId = `ai_slot_${slotIdx}`;
      drv.slotIndex = slotIdx;
      drv.carId = def.id;
      drv.paintHex = color;
      drv.isAi = true;
      state.aiDrivers.push(drv);
    }
    world.setAICars(aiRenderEntries);
  }

  function prepareMultiplayerSession(mpState) {
    if (!mpState) return;
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
    sound.unlock();

    state.mpActive = true;
    clearMpSpectate(true);
    state.mpRoomState = mpState;
    state.mpSessionPrepared = true;
    state.mpFinishReported = false;
    state.mpRemoteVehicles = [];
    state.mpRemoteColCooldowns = Object.create(null);
    state.mpLocalPopSeq = 0;
    state.mpLocalTelSeq = 0;
    state.mpLastAudioPopCount = (sound.engineTelemetry && sound.engineTelemetry.popCount) || 0;
    state.mpLastFlameTimer = 0;

    state.mode = mpState.mode === 'multi_freeroam' ? 'multi_freeroam' : 'multi_race';
    state.trackId = mpState.trackId || 'apex_gp';
    state.totalLaps = Math.max(1, Number(mpState.totalLaps) || 3);
    state.selectedLaps = state.totalLaps;

    const localPlayer = ApexGP.Multiplayer ? ApexGP.Multiplayer.getLocalPlayer() : null;
    if (localPlayer && localPlayer.carId) {
      const c = ApexGP.Cars.get(localPlayer.carId);
      if (c) {
        state.carId = c.id;
        state.tuning = ApexGP.Cars.getTuning(c.id);
      }
    }
    if (localPlayer && localPlayer.paintHex) {
      state.paintHex = localPlayer.paintHex;
    }

    state.track = ApexGP.Tracks.get(state.trackId);
    world.loadTrack(state.track, getEffectiveWeather());
    if (hud && typeof hud.syncWeatherUI === 'function') {
      hud.syncWeatherUI(state.weatherPreset, state.mode);
    }
    state.garageLoaded = true;
    world.setGarageMode(false);
    world.skidmarks.clear();
    world.smoke.clear();
    ghost.clearAll();
    state.taBestGhostTime = null;
    if (world.clearRemoteCars) world.clearRemoteCars();
    if (sound.clearRemoteVehicles) sound.clearRemoteVehicles();
    state.postFinishPlayerAi = null;

    const carDef = ApexGP.Cars.get(state.carId);
    sound.setCarProfile(carDef);
    state.playerPhys = new ApexGP.Physics.CarPhysics(state.track, carDef, state.tuning);
    state.playerPhys.tcsEnabled = state.tcsEnabled;
    state.playerPhys.manualGear = state.manualGear;
    world.setPlayerCar(carDef, state.paintHex, true);
    if (world.playerCar && world.playerCar.root) {
      world.playerCar.root.visible = true;
    }

    const mySlot = localPlayer && typeof localPlayer.slotIndex === 'number' ? localPlayer.slotIndex : 0;
    const mpMaxSlots = mpState.maxPlayers || Math.max(4, (mpState.players || []).length);
    const myGrid = computeMultiplayerGridSlot(mySlot, mpMaxSlots);
    state.playerPhys.resetToGrid(myGrid.sOff, myGrid.lane);
    world.syncCarMesh(world.playerCar, state.playerPhys, 0.016, null);

    // Host spawns AI for empty slots if fillAi is enabled; clients only render host-synced AI
    if (mpState.fillAi && ApexGP.Multiplayer && ApexGP.Multiplayer.isHost()) {
      spawnMultiplayerHostAi(mpState);
    } else {
      clearAI();
    }
    syncWetnessToPhysics();

    // Pre-register remote human cars so meshes/nameplates are ready during countdown
    const localId = ApexGP.Multiplayer ? ApexGP.Multiplayer.getLocalPlayerId() : null;
    const remoteEntries = (mpState.players || [])
      .filter((p) => p && p.id !== localId)
      .map((p) => ({
        id: p.id,
        carId: p.carId || 'gtr',
        paintHex: p.paintHex || '#38bdf8',
        nameTag: p.name || 'RACER',
        badge: p.isHost ? 'HOST' : '',
        isHost: !!p.isHost,
        isAi: false
      }));
    if (world.setRemoteCars) world.setRemoteCars(remoteEntries);

    const humanCount = (mpState.players || []).length;
    const aiCount = mpState.fillAi ? Math.max(0, (mpState.maxPlayers || 4) - humanCount) : 0;
    state.totalCars = Math.max(1, humanCount + aiCount);
    state.position = mySlot + 1;
    state.goBannerTimer = 0;
    state.ghostTimer = 0;
    state.resumeCountdown = false;
    cachedStandings = null;
    cachedStandingsStamp = -1;

    // Snap chase camera behind local car
    const sinH = Math.sin(state.playerPhys.heading);
    const cosH = Math.cos(state.playerPhys.heading);
    world.camPos.set(
      state.playerPhys.x - sinH * 10,
      state.playerPhys.y + 4.5,
      state.playerPhys.z - cosH * 10
    );
    world.camLook.set(
      state.playerPhys.x + sinH * 6.5,
      state.playerPhys.y + 1.05,
      state.playerPhys.z + cosH * 6.5
    );

    if (hud.closeMultiplayerModal) hud.closeMultiplayerModal();
    state.screen = 'countdown';
    hud.hideLapBanner();
    hud.setScreen('racing');
    hud.showCountdown('준비 중...');
    requestAnimationFrame(() => {
      if (state.mpSessionPrepared && ApexGP.Multiplayer && ApexGP.Multiplayer.notifySceneReady) {
        ApexGP.Multiplayer.notifySceneReady();
      }
    });
  }

  function cleanupMultiplayerSession(clearMode) {
    clearMpSpectate(true);
    state.mpActive = false;
    state.mpSessionPrepared = false;
    state.mpFinishReported = false;
    state.mpRemoteVehicles = [];
    state.mpRemoteColCooldowns = Object.create(null);
    state.mpRemoteGhostTimers = Object.create(null);
    state.mpCollisionSeq = 0;
    state.mpLocalTelSeq = 0;
    if (state.mpSeenCollisionIds) state.mpSeenCollisionIds.clear();
    if (world.clearRemoteCars) world.clearRemoteCars();
    if (sound.clearRemoteVehicles) sound.clearRemoteVehicles();
    if (hud.updateMultiplayerHudBadge) hud.updateMultiplayerHudBadge(null);
    if (clearMode && isMultiplayerMode()) {
      state.mode = 'race';
    }
  }

  function leaveMultiplayerAndReturnTitle() {
    if (ApexGP.Multiplayer && ApexGP.Multiplayer.isInRoom()) {
      ApexGP.Multiplayer.leaveRoom();
    }
    state.mpRoomState = null;
    cleanupMultiplayerSession(true);
    const curCar = ApexGP.Cars && ApexGP.Cars.get(state.carId);
    if (curCar && curCar.defaultColor) {
      state.paintHex = curCar.defaultColor;
    }
    if (hud.renderMultiplayerLobby) hud.renderMultiplayerLobby(null, state);
    if (hud.closeMultiplayerModal) hud.closeMultiplayerModal();
    returnToTitle();
  }

  function applyCollisionImpulseToPhys(phys, ev) {
    if (!phys || !ev) return;
    const clampVal = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
    const sepX = isFinite(ev.sepX) ? ev.sepX : 0;
    const sepZ = isFinite(ev.sepZ) ? ev.sepZ : 0;
    const dvX = isFinite(ev.dvX) ? ev.dvX : 0;
    const dvZ = isFinite(ev.dvZ) ? ev.dvZ : 0;
    const retain = isFinite(ev.retain) ? clampVal(ev.retain, 0.5, 1.0) : 1.0;
    const dYaw = isFinite(ev.dYaw) ? ev.dYaw : 0;
    const ghostDur = isFinite(ev.ghostDur) ? clampVal(ev.ghostDur, 0, 5.5) : 0;
    const impactMag = isFinite(ev.impactMag) ? ev.impactMag : 0;
    const closing = isFinite(ev.closing) ? ev.closing : 0;
    const dv = isFinite(ev.dv) ? ev.dv : 0;

    phys.x += sepX;
    phys.z += sepZ;

    const sinH = Math.sin(phys.heading);
    const cosH = Math.cos(phys.heading);
    const fx = sinH;
    const fz = cosH;
    const rx = -cosH;
    const rz = sinH;

    let vx = (phys.vLong || 0) * fx + (phys.vLat || 0) * rx;
    let vz = (phys.vLong || 0) * fz + (phys.vLat || 0) * rz;

    vx = (vx + dvX) * retain;
    vz = (vz + dvZ) * retain;

    // Optional minimum outward repel nudge already included in dvX/dvZ from host
    phys.vLong = vx * fx + vz * fz;
    phys.vLat = vx * rx + vz * rz;
    phys.yawRate = clampVal((phys.yawRate || 0) + dYaw, -4.4, 4.4);

    if (ghostDur > 0) {
      phys.collisionGhostTimer = Math.max(phys.collisionGhostTimer || 0, ghostDur);
    }

    if (closing > 0.5 && typeof phys.resetDriftLatchesOnImpact === 'function') {
      phys.resetDriftLatchesOnImpact();
    }

    if (closing > 0.5 || dv > 0.8) {
      const mag = clampVal(impactMag || ((closing / 12.0) * 1.15 + (dv / 14.0) * 0.55), 0.28, 1.50);
      phys.carHitCount = (phys.carHitCount || 0) + 1;
      phys.lastImpactMag = mag;
      if ((phys.impactSoundCooldown || 0) <= 0) {
        if (phys.pendingImpacts && phys.pendingImpacts.length < 3) {
          phys.pendingImpacts.push({ intensity: mag, type: 'car', closing, dv });
        }
        phys.impactSoundCooldown = 0.14;
        phys.impactShake = Math.max(phys.impactShake || 0, clampVal(mag, 0.25, 1.45));
      }
    }

    if (typeof phys.resolveWallCollision === 'function') {
      phys.resolveWallCollision(0.008, true);
    }
  }

  function applyRemoteCollisionEvent(ev) {
    if (!ev || !isMultiplayerMode() || state.screen !== 'racing' || !state.playerPhys) return;
    const mpCur = ApexGP.Multiplayer && ApexGP.Multiplayer.getState();
    if (mpCur && mpCur.collisionEnabled === false) return;
    if (ApexGP.Multiplayer && ApexGP.Multiplayer.isHost()) return; // Host applies directly
    const evId = ev.eventId;
    if (evId != null) {
      if (state.mpSeenCollisionIds.has(evId)) return;
      state.mpSeenCollisionIds.add(evId);
      if (state.mpSeenCollisionIds.size > 128) {
        const first = state.mpSeenCollisionIds.values().next().value;
        state.mpSeenCollisionIds.delete(first);
      }
    }
    applyCollisionImpulseToPhys(state.playerPhys, ev);
    if (world && typeof world.emitSparks === 'function' && ((ev.closing || 0) > 0.5 || (ev.dv || 0) > 0.8)) {
      const p = state.playerPhys;
      const mag = Math.max(0.35, Math.min(1.5, ev.impactMag || 0.8));
      const sepLen = Math.hypot(ev.sepX || 0, ev.sepZ || 0) || 1;
      const dirX = -(ev.sepX || 0) / sepLen;
      const dirZ = -(ev.sepZ || 0) / sepLen;
      world.emitSparks(
        p.x + dirX * (p.halfWid || 0.95),
        (p.y || 0) + 0.55,
        p.z + dirZ * (p.halfWid || 0.95),
        (ev.dvX || 0) * -0.35,
        2.6 + mag * 2.0,
        (ev.dvZ || 0) * -0.35,
        mag
      );
    }
  }

  function resolveHostMultiplayerCollisions(dt) {
    if (!ApexGP.Multiplayer || !ApexGP.Multiplayer.isHost()) return;
    const mpColState = ApexGP.Multiplayer.getState();
    if (mpColState && mpColState.collisionEnabled === false) return;
    if (state.ghostTimer > 0) return;
    if (!state.playerPhys) return;

    const clampVal = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
    const gTimers = state.mpRemoteGhostTimers;
    for (const k in gTimers) {
      if (gTimers[k] > 0) gTimers[k] = Math.max(0, gTimers[k] - dt);
    }

    const getDeepestContact = (cx, cz, fx, fz, rx, rz, hl, hw, dirX, dirZ) => {
      let maxProj = -Infinity;
      const pts = [];
      for (let si = -1; si <= 1; si += 2) {
        for (let sj = -1; sj <= 1; sj += 2) {
          const ox = si * hw * rx + sj * hl * fx;
          const oz = si * hw * rz + sj * hl * fz;
          const proj = ox * dirX + oz * dirZ;
          pts.push({ x: cx + ox, z: cz + oz, proj });
          if (proj > maxProj) maxProj = proj;
        }
      }
      let sumX = 0;
      let sumZ = 0;
      let cnt = 0;
      for (let p = 0; p < pts.length; p++) {
        if (pts[p].proj >= maxProj - 0.12) {
          sumX += pts[p].x;
          sumZ += pts[p].z;
          cnt++;
        }
      }
      return cnt > 0 ? { x: sumX / cnt, z: sumZ / cnt } : { x: cx, z: cz };
    };

    const makePhysEntity = (kind, id, phys) => {
      const sinH = Math.sin(phys.heading || 0);
      const cosH = Math.cos(phys.heading || 0);
      const fx = sinH;
      const fz = cosH;
      const rx = -cosH;
      const rz = sinH;
      return {
        kind,
        id,
        phys,
        x: phys.x,
        y: phys.y || 0,
        z: phys.z,
        heading: phys.heading || 0,
        fx, fz, rx, rz,
        hl: phys.halfLen || 2.2,
        hw: phys.halfWid || 0.95,
        vx: (phys.vLong || 0) * fx + (phys.vLat || 0) * rx,
        vz: (phys.vLong || 0) * fz + (phys.vLat || 0) * rz,
        yawRate: phys.yawRate || 0,
        mass: Math.max((phys.carDef && phys.carDef.mass) || 1400, 100),
        ghost: phys.collisionGhostTimer || 0
      };
    };

    const entities = [];
    const localId = ApexGP.Multiplayer.getLocalPlayerId() || 'host';
    entities.push(makePhysEntity('local', localId, state.playerPhys));

    for (let i = 0; i < state.aiDrivers.length; i++) {
      const ai = state.aiDrivers[i];
      if (!ai || !ai.phys) continue;
      entities.push(makePhysEntity('ai', ai.mpId || `host_ai_${i}`, ai.phys));
    }

    const remotes = (ApexGP.Multiplayer && typeof ApexGP.Multiplayer.getCollisionRemoteVehicles === 'function')
      ? ApexGP.Multiplayer.getCollisionRemoteVehicles(performance.now())
      : (state.mpRemoteVehicles || []);
    for (let i = 0; i < remotes.length; i++) {
      const r = remotes[i];
      if (!r || r.isAi || !isFinite(r.x) || !isFinite(r.z)) continue;
      if ((r.staleMs || 0) > 650) continue;
      const rCar = ApexGP.Cars && r.carId ? ApexGP.Cars.get(r.carId) : null;
      const rStyle = (rCar && rCar.style) || {};
      const rHead = isFinite(r.heading) ? r.heading : 0;
      const sinB = Math.sin(rHead);
      const cosB = Math.cos(rHead);
      const rSpd = isFinite(r.speed) ? r.speed : 0;
      let rY = isFinite(r.y) ? r.y : null;
      if (rY === null && state.track && typeof state.track.query === 'function') {
        const q = state.track.query(r.x, r.z);
        rY = (q && q.centerPoint && isFinite(q.centerPoint.y)) ? q.centerPoint.y : 0;
      }
      if (rY === null) rY = 0;
      const rGhost = Math.max(gTimers[r.id] || 0, r.collisionGhostTimer || 0, r.ghostTimer || 0);
      entities.push({
        kind: 'remote',
        id: r.id,
        phys: null,
        x: r.x,
        y: rY,
        z: r.z,
        heading: rHead,
        fx: sinB, fz: cosB, rx: -cosB, rz: sinB,
        hl: (rStyle.bodyLen || 4.4) * 0.5,
        hw: (rStyle.bodyWidth || 1.9) * 0.5,
        vx: isFinite(r.vx) ? r.vx : sinB * rSpd,
        vz: isFinite(r.vz) ? r.vz : cosB * rSpd,
        yawRate: isFinite(r.yawRate) ? r.yawRate : 0,
        mass: Math.max((rCar && rCar.mass) || 1400, 100),
        ghost: rGhost
      });
    }

    if (entities.length < 2) return;

    const testObbPair = (axPos, azPos, aEnt, bxPos, bzPos, bEnt) => {
      const dx = bxPos - axPos;
      const dz = bzPos - azPos;
      const axes = [
        { x: aEnt.fx, z: aEnt.fz, fromA: true },
        { x: aEnt.rx, z: aEnt.rz, fromA: true },
        { x: bEnt.fx, z: bEnt.fz, fromA: false },
        { x: bEnt.rx, z: bEnt.rz, fromA: false }
      ];
      let minOverlap = Infinity;
      let bestAxis = null;
      for (let k = 0; k < 4; k++) {
        const ax = axes[k];
        const rA = aEnt.hl * Math.abs(aEnt.fx * ax.x + aEnt.fz * ax.z) + aEnt.hw * Math.abs(aEnt.rx * ax.x + aEnt.rz * ax.z);
        const rB = bEnt.hl * Math.abs(bEnt.fx * ax.x + bEnt.fz * ax.z) + bEnt.hw * Math.abs(bEnt.rx * ax.x + bEnt.rz * ax.z);
        const dist = Math.abs(dx * ax.x + dz * ax.z);
        const overlap = rA + rB - dist;
        if (overlap <= 0) return null;
        if (overlap < minOverlap) {
          minOverlap = overlap;
          bestAxis = ax;
        }
      }
      if (!bestAxis) return null;
      return { minOverlap, bestAxis, dx, dz, axPos, azPos, bxPos, bzPos };
    };

    // Exact solo ApexGP.Physics.resolveCarCollisions parameters (symmetric 2-car impulse + 2.0~5.0s car-wide ghosting)
    const CAR_IMPULSE_MULT = 1.5;
    const RESTITUTION = 0.54;
    const MU_CAR = 0.17;

    for (let i = 0; i < entities.length; i++) {
      for (let j = i + 1; j < entities.length; j++) {
        const a = entities[i];
        const b = entities[j];
        if (a.ghost > 0 || b.ghost > 0) continue;
        if (Math.abs(a.y - b.y) > 2.2) continue;

        const dx0 = b.x - a.x;
        const dz0 = b.z - a.z;
        const relSpd = Math.hypot(b.vx - a.vx, b.vz - a.vz);
        const maxBound = a.hl + b.hl + a.hw + b.hw + relSpd * dt;
        if (dx0 * dx0 + dz0 * dz0 > maxBound * maxBound) continue;

        let hit = testObbPair(a.x, a.z, a, b.x, b.z, b);
        if (!hit && relSpd > 18) {
          const axMid = a.x - a.vx * dt * 0.5;
          const azMid = a.z - a.vz * dt * 0.5;
          const bxMid = b.x - b.vx * dt * 0.5;
          const bzMid = b.z - b.vz * dt * 0.5;
          hit = testObbPair(axMid, azMid, a, bxMid, bzMid, b);
        }
        if (!hit) continue;

        const { minOverlap, bestAxis, dx, dz, axPos, azPos, bxPos, bzPos } = hit;

        let nx = bestAxis.x;
        let nz = bestAxis.z;
        if (dx * nx + dz * nz < 0) {
          nx = -nx;
          nz = -nz;
        }

        const contactPt = bestAxis.fromA
          ? getDeepestContact(bxPos, bzPos, b.fx, b.fz, b.rx, b.rz, b.hl, b.hw, -nx, -nz)
          : getDeepestContact(axPos, azPos, a.fx, a.fz, a.rx, a.rz, a.hl, a.hw, nx, nz);

        const rAx = contactPt.x - axPos;
        const rAz = contactPt.z - azPos;
        const rBx = contactPt.x - bxPos;
        const rBz = contactPt.z - bzPos;

        const invMA = 1 / a.mass;
        const invMB = 1 / b.mass;
        const invIA = 1 / Math.max(a.mass * 1.55, 100);
        const invIB = 1 / Math.max(b.mass * 1.55, 100);
        const invMSum = invMA + invMB;

        const sep = minOverlap * 1.12 + 0.06;
        const sepShareA = invMA / invMSum;
        const sepShareB = invMB / invMSum;
        const sepAX = -nx * sep * sepShareA;
        const sepAZ = -nz * sep * sepShareA;
        const sepBX = nx * sep * sepShareB;
        const sepBZ = nz * sep * sepShareB;

        const vCAx = a.vx + a.yawRate * rAz;
        const vCAz = a.vz - a.yawRate * rAx;
        const vCBx = b.vx + b.yawRate * rBz;
        const vCBz = b.vz - b.yawRate * rBx;

        const rvX = vCBx - vCAx;
        const rvZ = vCBz - vCAz;
        const velAlongN = rvX * nx + rvZ * nz;
        const closing = Math.max(0, -velAlongN);

        let dvAX = 0, dvAZ = 0, dvBX = 0, dvBZ = 0;
        let retainA = 1.0, retainB = 1.0;
        let dYawA = 0, dYawB = 0;
        let maxDv = 0;

        if (velAlongN < 0) {
          const rACrossN = rAz * nx - rAx * nz;
          const rBCrossN = rBz * nx - rBx * nz;
          const denomN = invMSum + rACrossN * rACrossN * invIA + rBCrossN * rBCrossN * invIB;
          const jN = (-(1 + RESTITUTION) * velAlongN / Math.max(denomN, 1e-6)) * CAR_IMPULSE_MULT;

          const tx = -nz;
          const tz = nx;
          const rvT = rvX * tx + rvZ * tz;
          const rACrossT = rAz * tx - rAx * tz;
          const rBCrossT = rBz * tx - rBx * tz;
          const denomT = invMSum + rACrossT * rACrossT * invIA + rBCrossT * rBCrossT * invIB;
          const jT = clampVal(-rvT / Math.max(denomT, 1e-6), -MU_CAR * jN, MU_CAR * jN) * 1.25;

          const jx = jN * nx + jT * tx;
          const jz = jN * nz + jT * tz;
          const jMag = Math.hypot(jx, jz);
          const dvA = Math.min(26, jMag * invMA);
          const dvB = Math.min(26, jMag * invMB);
          maxDv = Math.max(dvA, dvB);
          const scaleA = jMag * invMA > 1e-5 ? dvA / (jMag * invMA) : 1;
          const scaleB = jMag * invMB > 1e-5 ? dvB / (jMag * invMB) : 1;

          dvAX = -jx * invMA * scaleA;
          dvAZ = -jz * invMA * scaleA;
          dvBX = jx * invMB * scaleB;
          dvBZ = jz * invMB * scaleB;

          if (closing > 1.5) {
            retainA = 1 - clampVal(dvA * 0.018 + closing * 0.010, 0, 0.26);
            retainB = 1 - clampVal(dvB * 0.018 + closing * 0.010, 0, 0.26);
          }

          dYawA = clampVal(-((rAz * jx - rAx * jz) * invIA) * 0.56, -3.2, 3.2);
          dYawB = clampVal(((rBz * jx - rBx * jz) * invIB) * 0.56, -3.2, 3.2);
        }

        const postVxA = (a.vx + dvAX) * retainA;
        const postVzA = (a.vz + dvAZ) * retainA;
        const postVxB = (b.vx + dvBX) * retainB;
        const postVzB = (b.vz + dvBZ) * retainB;
        const postVelN = (postVxB - postVxA) * nx + (postVzB - postVzA) * nz;
        const minRepel = Math.max(4.8, closing * 0.825);
        if (postVelN < minRepel) {
          const boost = minRepel - postVelN;
          const bA = boost * sepShareA;
          const bB = boost * sepShareB;
          dvAX -= nx * bA / Math.max(retainA, 0.5);
          dvAZ -= nz * bA / Math.max(retainA, 0.5);
          dvBX += nx * bB / Math.max(retainB, 0.5);
          dvBZ += nz * bB / Math.max(retainB, 0.5);
        }

        // Exact solo impulse-scaled post-collision ghosting (2.0s light ~ 5.0s heavy)
        const ghostSeverity = clampVal(((maxDv - 1.5) / 14.5) * 0.70 + ((closing - 1.0) / 13.0) * 0.30, 0, 1);
        const ghostDur = 2.0 + ghostSeverity * 3.0;
        const impactMag = clampVal((closing / 12.0) * 1.15 + (maxDv / 14.0) * 0.55, 0.28, 1.50);

        const evIdA = ++state.mpCollisionSeq;
        const evA = {
          eventId: evIdA,
          sepX: sepAX, sepZ: sepAZ,
          dvX: dvAX, dvZ: dvAZ,
          retain: retainA,
          dYaw: dYawA,
          ghostDur,
          impactMag,
          closing,
          dv: maxDv
        };
        const evIdB = ++state.mpCollisionSeq;
        const evB = {
          eventId: evIdB,
          sepX: sepBX, sepZ: sepBZ,
          dvX: dvBX, dvZ: dvBZ,
          retain: retainB,
          dYaw: dYawB,
          ghostDur,
          impactMag,
          closing,
          dv: maxDv
        };

        a.ghost = ghostDur;
        b.ghost = ghostDur;

        if (a.phys) {
          applyCollisionImpulseToPhys(a.phys, evA);
        } else {
          gTimers[a.id] = Math.max(gTimers[a.id] || 0, ghostDur);
          ApexGP.Multiplayer.sendHostCollisionEvent(a.id, evA);
        }

        if (b.phys) {
          applyCollisionImpulseToPhys(b.phys, evB);
        } else {
          gTimers[b.id] = Math.max(gTimers[b.id] || 0, ghostDur);
          ApexGP.Multiplayer.sendHostCollisionEvent(b.id, evB);
        }

        if (world && typeof world.emitSparks === 'function' && (closing > 0.5 || maxDv > 0.8)) {
          const sparkY = ((a.y || 0) + (b.y || 0)) * 0.5 + 0.55;
          const focusX = state.playerPhys ? state.playerPhys.x : contactPt.x;
          const focusZ = state.playerPhys ? state.playerPhys.z : contactPt.z;
          const dSq = (contactPt.x - focusX) * (contactPt.x - focusX) + (contactPt.z - focusZ) * (contactPt.z - focusZ);
          if (dSq <= 160 * 160) {
            world.emitSparks(
              contactPt.x,
              sparkY,
              contactPt.z,
              rvX * 0.35 + (a.vx + b.vx) * 0.15,
              2.6 + impactMag * 2.0,
              rvZ * 0.35 + (a.vz + b.vz) * 0.15,
              impactMag
            );
          }
        }
      }
    }
  }

  function buildMultiplayerFinishReport() {
    const mpState = (ApexGP.Multiplayer && ApexGP.Multiplayer.getState()) || state.mpRoomState || {};
    const localId = ApexGP.Multiplayer ? ApexGP.Multiplayer.getLocalPlayerId() : null;
    const isHost = ApexGP.Multiplayer ? ApexGP.Multiplayer.isHost() : false;
    const rows = [];

    const players = Array.isArray(mpState.players) ? mpState.players : [];
    players.forEach((p) => {
      const isLocal = p.id === localId;
      const carDef = ApexGP.Cars && ApexGP.Cars.get(p.carId);
      const finished = isLocal && state.playerPhys ? !!state.playerPhys.raceFinished : !!p.finished;
      const finishTime = isLocal && state.playerPhys && state.playerPhys.finishTime != null
        ? state.playerPhys.finishTime
        : p.finishTime;
      const bestLap = isLocal && state.playerPhys && state.playerPhys.bestLap != null
        ? state.playerPhys.bestLap
        : p.bestLap;
      const lapsCompleted = isLocal && state.playerPhys
        ? Math.min(state.totalLaps, (state.playerPhys.lap || 1) - (finished ? 0 : 1))
        : (p.lapsCompleted || 0);
      const remoteObj = !isLocal ? state.mpRemoteVehicles.find((rv) => rv.id === p.id) : null;
      const progress = isLocal && state.playerPhys
        ? (state.playerPhys.totalProgress || 0)
        : (remoteObj ? ((Math.max(1, remoteObj.lap || 1) - 1) + (remoteObj.lapProgress || 0)) : lapsCompleted);
      rows.push({
        id: p.id,
        name: p.name || 'RACER',
        carName: carDef ? carDef.name : (p.carId || ''),
        color: p.paintHex || (carDef && carDef.defaultColor) || '#38bdf8',
        isLocal,
        isHost: !!p.isHost,
        isAi: false,
        finished,
        finishTime: finished && finishTime != null ? finishTime : Infinity,
        bestLap,
        lapsCompleted,
        totalProgress: progress
      });
    });

    // Include AI participants (host's local AI or client's host-synced AI)
    if (isHost && state.aiDrivers.length > 0) {
      state.aiDrivers.forEach((ai) => {
        const carDef = ai.phys && ai.phys.carDef;
        rows.push({
          id: ai.mpId || ai.name,
          name: ai.name || 'AI',
          carName: carDef ? carDef.name : '',
          color: ai.color || '#f59e0b',
          isLocal: false,
          isHost: false,
          isAi: true,
          finished: !!(ai.phys && ai.phys.raceFinished),
          finishTime: ai.phys && ai.phys.raceFinished ? ai.phys.finishTime : Infinity,
          bestLap: ai.phys ? ai.phys.bestLap : null,
          lapsCompleted: ai.phys ? Math.min(state.totalLaps, ai.phys.lap || 1) : 0,
          totalProgress: ai.phys ? (ai.phys.totalProgress || 0) : 0
        });
      });
    } else {
      state.mpRemoteVehicles
        .filter((rv) => rv && rv.isAi)
        .forEach((rv) => {
          const carDef = ApexGP.Cars && ApexGP.Cars.get(rv.carId);
          rows.push({
            id: rv.id,
            name: rv.name || 'AI',
            carName: carDef ? carDef.name : (rv.carId || ''),
            color: rv.paintHex || '#f59e0b',
            isLocal: false,
            isHost: false,
            isAi: true,
            finished: !!rv.finished,
            finishTime: rv.finished && rv.finishTime != null ? rv.finishTime : Infinity,
            bestLap: rv.bestLap || null,
            lapsCompleted: Math.max(0, (rv.lap || 1) - (rv.finished ? 0 : 1)),
            totalProgress: (Math.max(1, rv.lap || 1) - 1) + (rv.lapProgress || 0)
          });
        });
    }

    sortRaceEntries(rows);
    rows.forEach((r, idx) => {
      r.rank = idx + 1;
    });

    return {
      trackName: state.track ? state.track.name : '',
      totalLaps: state.totalLaps,
      isHost,
      rows
    };
  }

  function wireMultiplayerEvents() {
    if (!ApexGP.Multiplayer) return;
    ApexGP.Multiplayer.onStateChange((mpState) => {
      state.mpRoomState = mpState;
      const lp = ApexGP.Multiplayer.getLocalPlayer && ApexGP.Multiplayer.getLocalPlayer();
      if (lp && lp.carId && mpState && mpState.phase === 'lobby' && lp.carId !== state.carId) {
        const cDef = ApexGP.Cars && ApexGP.Cars.get(lp.carId);
        if (cDef) {
          state.carId = cDef.id;
          state.tuning = ApexGP.Cars.getTuning(cDef.id);
          sound.setCarProfile(cDef);
          state.paintHex = lp.paintHex || cDef.defaultColor;
          hud.renderTitleLobby(state);
        }
      }
      if (hud.renderMultiplayerLobby) hud.renderMultiplayerLobby(mpState, state);
      if (isMultiplayerMode()) {
        applyEffectiveWeather(true);
      } else if (hud && typeof hud.syncWeatherUI === 'function') {
        hud.syncWeatherUI(state.weatherPreset, state.mode);
      }
      if (mpState && mpState.phase === 'countdown' && !state.mpSessionPrepared) {
        prepareMultiplayerSession(mpState);
      }
    });

    ApexGP.Multiplayer.onCountdown((ev) => {
      const mpState = ApexGP.Multiplayer.getState();
      if (mpState && !state.mpSessionPrepared) {
        prepareMultiplayerSession(mpState);
      }
      if (state.screen === 'countdown') {
        hud.showCountdown((ev && ev.label) || String((ev && ev.value) || '3'));
      }
    });

    ApexGP.Multiplayer.onRaceStart((mpState) => {
      state.mpRoomState = mpState;
      if (!state.mpSessionPrepared && mpState) {
        prepareMultiplayerSession(mpState);
      }
      state.screen = 'racing';
      state.resumeCountdown = false;
      state.goBannerTimer = 0.75;
      // Match solo race: 5.0s start ghosting in multi_race when collisions are ON; freeroam/ghost mode has no countdown timer
      state.ghostTimer = state.mode === 'multi_race' && (!mpState || mpState.collisionEnabled !== false) ? 5.0 : 0;
      applyEffectiveWeather(true);
      hud.showCountdown('GO!');
    });

    if (typeof ApexGP.Multiplayer.onCollision === 'function') {
      ApexGP.Multiplayer.onCollision(applyRemoteCollisionEvent);
    }

    ApexGP.Multiplayer.onRaceFinish((ev) => {
      if (ev && ev.state) state.mpRoomState = ev.state;
      const localId = ApexGP.Multiplayer.getLocalPlayerId();
      if (ev && ev.player && ev.player.id !== localId) {
        hud.showToast(`🏁 ${ev.player.name || '플레이어'} 완주!`, 2.4);
      }
      if (state.screen === 'finish' && state.mode === 'multi_race') {
        hud.showMultiplayerFinish(buildMultiplayerFinishReport());
        if (state.mpSpectateId) {
          const fm = (hud && hud.el && hud.el.finishModal) || document.getElementById('finish-modal');
          if (fm) fm.classList.add('hidden');
        }
      }
    });

    ApexGP.Multiplayer.onBackToLobby((mpState) => {
      state.mpRoomState = mpState;
      if (hud.closeRecordsModal) hud.closeRecordsModal(true);
      if (hud.closeVolumeModal) hud.closeVolumeModal();
      if (hud.hudEditMode && hud.toggleHudEditMode) hud.toggleHudEditMode(false, true);
      if (window.ApexTouchInput) {
        if (typeof window.ApexTouchInput.setPadEditMode === 'function') window.ApexTouchInput.setPadEditMode(false);
        if (typeof window.ApexTouchInput.closeInRaceMenu === 'function') window.ApexTouchInput.closeInRaceMenu();
      }
      state.goBannerTimer = 0;
      state.ghostTimer = 0;
      state.resumeCountdown = false;
      hud.showCountdown(null);
      hud.hideLapBanner();
      sound.silence();
      cleanupMultiplayerSession(false);
      clearAI();
      state.screen = 'title';
      hud.setScreen('title');
      applyEffectiveWeather(true);
      hud.renderTitleLobby(state);
      if (hud.renderMultiplayerLobby) hud.renderMultiplayerLobby(mpState, state);
      if (hud.openMultiplayerModal) hud.openMultiplayerModal();
      const isHostBack = !!(ApexGP.Multiplayer && ApexGP.Multiplayer.isHost());
      hud.showToast(
        isHostBack
          ? '🏠 모든 참가자를 호스트 로비로 불러들였습니다.'
          : '🏠 호스트가 전원 로비로 소환했습니다.',
        2.6
      );
    });

    ApexGP.Multiplayer.onChatOrToast((ev) => {
      if (ev && ev.text) {
        if (ev.type === 'chat' && hud && typeof hud.pushMpChatMessage === 'function') {
          hud.pushMpChatMessage(ev);
        } else {
          hud.showToast(ev.text, 2.5);
        }
      }
    });

    ApexGP.Multiplayer.onError((err) => {
      const msg = (err && err.message) || '멀티플레이 연결 오류가 발생했습니다.';
      hud.setMultiplayerBusy(false, '');
      hud.setMultiplayerError(msg);
      hud.showToast(`⚠️ ${msg}`, 3.0);
    });

    ApexGP.Multiplayer.onDisconnect((ev) => {
      const wasActive = state.mpActive || isMultiplayerMode();
      state.mpRoomState = null;
      cleanupMultiplayerSession(true);
      applyEffectiveWeather(true);
      hud.setMultiplayerBusy(false, '');
      if (hud.renderMultiplayerLobby) hud.renderMultiplayerLobby(null, state);
      if (wasActive && state.screen !== 'title') {
        returnToTitle();
      }
      if (ev && ev.message) {
        hud.showToast(`🌐 ${ev.message}`, 3.0);
      }
    });
  }

  function spawnAIRivals(totalGrid) {
    const playerDef = ApexGP.Cars.get(state.carId);
    const sameGroup = ApexGP.Cars.list.filter(
      (c) => c.group === playerDef.group && c.id !== state.carId
    );
    const fallback = ApexGP.Cars.list.filter((c) => c.id !== state.carId);
    const pool = sameGroup.length > 0 ? sameGroup : fallback;
    const gridTotal = Math.max(2, Math.min(8, totalGrid || state.raceGridSize || 4));
    const rivalCount = gridTotal - 1;
    const aiDefs = Array.from({ length: rivalCount }, (_, i) => pool[i % pool.length]);
    const aiAssignedColors = assignUniqueAiPaints(aiDefs, [
      { carId: state.carId, color: state.paintHex || playerDef.defaultColor }
    ]);

    const aiRenderEntries = [];
    state.aiDrivers = [];
    const aiRaceSeed = Math.floor(Math.random() * 1e9);
    for (let i = 0; i < rivalCount; i++) {
      const def = aiDefs[i];
      const color = aiAssignedColors[i];
      const grid = computeGridSlot(state.track, i, gridTotal);
      const lane = grid.lane;
      const sOff = grid.sOff;
      const optStyle = ApexGP.AI.resolveOptimalStyle ? ApexGP.AI.resolveOptimalStyle(def, state.track) : 'grip';
      const profile = ApexGP.AI.buildRaceProfile(state.raceDifficulty, i, rivalCount, optStyle, aiRaceSeed);
      const aiTuning =
        state.raceDifficulty === 'pro' || state.raceDifficulty === 'ace'
          ? Object.assign({}, def.defaultTuning, { tire: optStyle === 'drift' ? 'drift' : 'track' })
          : def.defaultTuning;
      const phys = new ApexGP.Physics.CarPhysics(state.track, def, aiTuning);
      phys.isAi = true;
      phys.tcsEnabled = optStyle !== 'drift';
      phys.resetToGrid(sOff, lane);
      aiRenderEntries.push({ carDef: def, color });
      state.aiDrivers.push(
        new ApexGP.AI.AIDriver(def.name, phys, profile.paceFactor, lane, {
          profile,
          color,
          styleMode: optStyle,
          requestedStyle: 'optimal',
          difficultyId: state.raceDifficulty
        })
      );
    }
    world.setAICars(aiRenderEntries);
    syncWetnessToPhysics();
  }

  function startCustomSimBattle() {
    const carDef = ApexGP.Cars.get(state.carId);
    const simData = ApexGP.AI.createCustomSimDrivers(
      state.track,
      carDef,
      state.tuning,
      state.aiSimRoster && state.aiSimRoster.length > 0 ? state.aiSimRoster : state.aiSimConfig
    );
    state.styleOptimizer = null;
    state.simReportShown = false;
    state.aiDrivers = simData.drivers;
    world.setAICars(simData.renderEntries);
    world.skidmarks.clear();
    world.smoke.clear();
    state.simSpeed = 1;
    state.spectatorTarget = 'overview';
    state.totalCars = state.aiDrivers.length;
    accumulator = 0;
  }

  function buildSimReport() {
    const entries = state.aiDrivers.map((ai, i) => ({
      idx: i,
      name: ai.label || ai.name,
      drivetrain: ai.carDrivetrain || (ai.phys && ai.phys.carDef ? ai.phys.carDef.drivetrain : ''),
      styleMode: ai.styleMode || (ai.useDrift ? 'drift' : 'grip'),
      requestedStyle: ai.requestedStyle || ai.styleMode || 'grip',
      difficultyId: ai.difficultyId || 'pro',
      color: ai.color || '#38bdf8',
      phys: ai.phys,
      metrics: ai.getMetrics(),
      finished: !!ai.phys.raceFinished,
      finishTime: ai.phys.finishTime,
      totalProgress: ai.phys.totalProgress || 0
    }));
    sortRaceEntries(entries);
    const leaderPhys = entries[0] ? entries[0].phys : null;
    const rows = entries.map((e, r) => {
      let gapSec = 0;
      if (r > 0 && leaderPhys) {
        const g = sampleCheckpointGapSec(leaderPhys, e.phys, state.track);
        gapSec = g.gapSec !== null ? g.gapSec : 99.99;
      }
      return {
        rank: r + 1,
        name: e.name,
        drivetrain: e.drivetrain,
        styleMode: e.styleMode,
        requestedStyle: e.requestedStyle,
        difficultyId: e.difficultyId,
        color: e.color,
        finished: e.finished,
        totalTime: e.finished ? e.finishTime : e.phys.totalTime,
        lapsDone: Math.min(e.phys.lap, state.totalLaps),
        gapSec,
        bestLap: e.phys.bestLap,
        avgSpeedKmh: e.metrics.avgSpeedKmh || 0,
        wallHits: e.metrics.wallHits || 0
      };
    });
    return {
      trackName: state.track ? state.track.name : '',
      totalLaps: state.totalLaps,
      rows
    };
  }

  function startSession(fastCountdown) {
    wasSoloOverlayPaused = false;
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
    if (world.clearRemoteCars) world.clearRemoteCars();
    if (sound.clearRemoteVehicles) sound.clearRemoteVehicles();
    if (hud.updateMultiplayerHudBadge) hud.updateMultiplayerHudBadge(null);
    world.setGarageMode(false);
    world.skidmarks.clear();
    world.smoke.clear();
    ghost.resetCurrentLap();

    const carDef = ApexGP.Cars.get(state.carId);
    sound.setCarProfile(carDef);
    state.playerPhys = new ApexGP.Physics.CarPhysics(state.track, carDef, state.tuning);
    state.playerPhys.tcsEnabled = state.tcsEnabled;
    state.playerPhys.manualGear = state.manualGear;
    cachedStandings = null;
    cachedStandingsStamp = -1;
    const carSavedSplits = ApexGP.Records && ApexGP.Records.getCarSplitTable
      ? ApexGP.Records.getCarSplitTable(state.track.id, state.carId)
      : null;
    if (carSavedSplits) {
      state.playerPhys.loadBestSplitTable(carSavedSplits);
    }
    const carSavedRec = ApexGP.Records && ApexGP.Records.getCarTrackRecord
      ? ApexGP.Records.getCarTrackRecord(state.track.id, state.carId)
      : null;
    state.savedBestLap = carSavedRec ? carSavedRec.bestLap : null;
    if (
      state.mode !== 'free_drive' &&
      !isMultiplayerMode() &&
      ApexGP.Tracks &&
      ApexGP.Tracks.isPracticeTrack &&
      ApexGP.Tracks.isPracticeTrack(state.track.id)
    ) {
      state.mode = 'free_drive';
    }
    clearMpSpectate(true);
    applyEffectiveWeather(true);
    if (state.mode === 'time_attack') {
      loadGlobalTopGhostForTrack(state.trackId);
    } else {
      applyGhostVisualStyle();
      syncGhostHud();
    }
    if (state.mode === 'time_attack') {
      state.totalLaps = Math.max(1, Number(state.track.raceLaps || 2));
    } else if (state.mode === 'free_drive') {
      state.totalLaps = 0;
    } else {
      state.totalLaps = Math.max(
        1,
        Number(state.selectedLaps || state.track.raceLaps || TOTAL_RACE_LAPS)
      );
    }
    state.taSessionLaps = 0;
    state.taSessionNewCarBest = false;
    state.taSessionNewTrackBest = false;
    state.taLastCompletedLap = null;
    state.postFinishPlayerAi = null;
    state.taPendingP2PReposition = false;
    state.simSpeed = 1;
    state.styleOptimizer = null;
    state.simReportShown = false;
    state.goBannerTimer = 0;
    state.ghostTimer = 0;

    const m = 1 / Math.max(state.track.totalLength, 100);
    const isOpen = !!state.track.isPointToPoint;
    if (state.mode === 'ai_style_battle') {
      state.playerPhys.resetToGrid(isOpen ? 0.004 : 0.95, 0);
      if (world.playerCar && world.playerCar.root) {
        world.playerCar.root.visible = false;
      }
      startCustomSimBattle();
    } else {
      if (world.playerCar && world.playerCar.root) {
        world.playerCar.root.visible = true;
      }
      if (state.mode === 'race') {
        const totalGrid = Math.max(2, Math.min(8, state.raceGridSize || 4));
        const rivalCount = totalGrid - 1;
        const playerGrid = computeGridSlot(state.track, rivalCount, totalGrid);
        state.playerPhys.resetToGrid(playerGrid.sOff, playerGrid.lane);
        spawnAIRivals(totalGrid);
        state.totalCars = 1 + state.aiDrivers.length;
      } else {
        state.playerPhys.resetToGrid(isOpen ? 0.004 : (1 - 6 * m) % 1, 0);
        clearAI();
        state.totalCars = 1;
      }
    }
    syncWetnessToPhysics();

    // Snap chase camera behind lead / player car immediately
    const camTarget =
      isSpectatorBattleMode() && state.aiDrivers.length > 0
        ? state.aiDrivers[0].phys
        : state.playerPhys;
    const sinH = Math.sin(camTarget.heading);
    const cosH = Math.cos(camTarget.heading);
    world.camPos.set(
      camTarget.x - sinH * 10,
      camTarget.y + 4.5,
      camTarget.z - cosH * 10
    );
    world.camLook.set(
      camTarget.x + sinH * 6.5,
      camTarget.y + 1.05,
      camTarget.z + cosH * 6.5
    );

    if (state.mode === 'ai_style_battle') {
      state.screen = 'racing';
      state.countdownTimer = 0;
      state.goBannerTimer = 0;
      state.ghostTimer = state.aiDrivers.length > 1 ? 5.0 : 0;
      hud.hideLapBanner();
      hud.setScreen('racing');
      hud.showCountdown(null);
      hud.showToast(
        `🏁 1× AI 시뮬레이션 시작 (${state.aiDrivers.length}대 · ${state.totalLaps}L)`,
        2.4
      );
    } else {
      state.screen = 'countdown';
      state.resumeCountdown = false;
      state.countdownTimer = fastCountdown ? 0.45 : 2.1;
      state.goBannerTimer = 0;
      state.ghostTimer = 0;
      hud.hideLapBanner();
      hud.setScreen('racing');
      hud.showCountdown(fastCountdown ? '1' : '3');
    }
  }

  function showTimeAttackBroadcastResult(trigger, latestCompleted, latestRecRes) {
    if (!state.playerPhys || !state.track) return;
    const p = state.playerPhys;
    const carDef = ApexGP.Cars.get(state.carId);
    const isLapTrigger = trigger === 'lap';
    const comp = latestCompleted || state.taLastCompletedLap || {};
    const finishTime = isLapTrigger && comp.lapTime ? comp.lapTime : p.totalTime;
    const bestLapTime = p.bestLap || finishTime;
    const targetLaps = (comp && comp.targetLaps) || state.totalLaps || (state.track && state.track.raceLaps) || 2;
    const isNewCarBest = isLapTrigger
      ? (latestRecRes ? !!latestRecRes.isNewCarBest : !!comp.isNewBest)
      : !!state.taSessionNewCarBest;
    const isNewTrackBest = isLapTrigger
      ? (latestRecRes ? !!latestRecRes.isNewTrackBest : false)
      : !!state.taSessionNewTrackBest;

    const grpRankInfo = ApexGP.Records
      ? ApexGP.Records.getCarTrackRank(state.track.id, state.carId, carDef ? carDef.group : 'all')
      : { rank: 1, total: 1 };

    const wallHits = isLapTrigger ? (comp.wallHits || 0) : (p.sessionWallHits || 0);
    const carHits = isLapTrigger ? (comp.carHits || 0) : (p.sessionCarHits || 0);
    const optDrift = isLapTrigger ? (comp.optimalDriftSec || 0) : (p.sessionOptimalDriftSec || 0);
    const maxDrift = isLapTrigger ? (comp.maxDriftSec || 0) : (p.sessionMaxDriftSec || 0);
    const topSpd = isLapTrigger ? (comp.topSpeedKmh || p.sessionMaxSpeedKmh || 0) : (p.sessionMaxSpeedKmh || comp.topSpeedKmh || 0);
    const launchOk = isLapTrigger ? !!comp.launchSuccess : !!p.sessionLaunchSuccess;

    const finEval = ApexGP.Records
      ? ApexGP.Records.recordRaceFinish({
          trackId: state.track.id,
          carId: state.carId,
          mode: 'time_attack',
          position: grpRankInfo.rank || 1,
          totalCars: grpRankInfo.total || 1,
          totalTime: finishTime,
          bestLap: bestLapTime,
          lastLap: finishTime,
          targetLaps,
          wallHits,
          carHits,
          optimalDriftSec: optDrift,
          maxDriftSec: maxDrift,
          topSpeedKmh: topSpd,
          launchSuccess: launchOk,
          isNewCarBest,
          isNewTrackBest
        })
      : null;

    state.screen = 'finish';
    state.taLastShownLap = state.taSessionLaps;
    sound.silence();

    hud.showFinish({
      mode: 'time_attack',
      trackId: state.track.id,
      trackName: state.track.name,
      carId: state.carId,
      carName: carDef ? carDef.name : state.carId,
      carGroup: carDef ? carDef.group : 'extreme',
      isPointToPoint: !!state.track.isPointToPoint,
      groupRank: grpRankInfo.rank || 1,
      groupTotal: grpRankInfo.total || 1,
      targetLaps,
      lapNumber: targetLaps,
      lapsCompleted: targetLaps,
      displayTime: finishTime,
      totalTime: finishTime,
      bestLap: bestLapTime,
      topSpeedKmh: topSpd,
      trackBest: finEval ? finEval.trackBest : (latestRecRes && latestRecRes.trackBest),
      carBest: finEval ? finEval.carBest : (latestRecRes && latestRecRes.carBest),
      isNewTrackBest,
      isNewCarBest,
      grade: finEval ? finEval.grade : 'A',
      badges: finEval ? finEval.badges : [],
      canContinue: false,
      taAutoResult: state.taAutoResult
    });
  }

  function openInRaceEscMenu(defaultTab) {
    if (!state.track) return;
    sound.silence();
    hud.showCountdown(null);
    hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
    hud.openRecordsModal({
      tab: defaultTab || 'profile',
      trackId: state.track.id,
      carId: state.carId,
      autoCarGroup: true,
      fromDriving: true,
      canShowTaResult: false
    });
  }

  function startResumeCountdown() {
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
    if (state.taPendingP2PReposition && state.playerPhys) {
      state.playerPhys.repositionForNextStage(0.004, 0);
      state.taPendingP2PReposition = false;
    }
    state.resumeCountdown = true;
    state.screen = 'countdown';
    state.countdownTimer = 2.1; // 3 -> 2 -> 1 -> GO!
    state.goBannerTimer = 0;
    accumulator = 0;
    hud.hideLapBanner();
    hud.setScreen('racing');
    hud.showCountdown('3');
  }

  function handleRaceExitRequest() {
    returnToGarage();
  }

  function returnToGarage() {
    wasSoloOverlayPaused = false;
    if (ApexGP.Records) ApexGP.Records.flushTelemetry();
    sound.silence();
    if (sound.clearRemoteVehicles) sound.clearRemoteVehicles();
    if (world.clearRemoteCars) world.clearRemoteCars();
    if (hud.updateMultiplayerHudBadge) hud.updateMultiplayerHudBadge(null);
    state.resumeCountdown = false;
    state.goBannerTimer = 0;
    state.ghostTimer = 0;
    if (state.playerPhys) state.playerPhys.collisionGhostTimer = 0;
    hud.hideLapBanner();
    state.screen = 'garage';
    hud.showCountdown(null);
    hud.setScreen('garage');
    clearAI();
    if (world.playerCar && world.playerCar.root) {
      world.playerCar.root.visible = true;
    }
    if (hud.el.spectatorPanel) {
      hud.el.spectatorPanel.classList.add('hidden');
    }
    world.skidmarks.clear();
    world.smoke.clear();
    world.updateGhost(null);
    state.playerPhys.resetToGrid(0, 0);
    world.setGarageMode(true, state.playerPhys);
    world.syncCarMesh(world.playerCar, state.playerPhys, 0.016, null);
    clearMpSpectate(true);
    applyEffectiveWeather(true);
    if (state.mode === 'time_attack') {
      loadGlobalTopGhostForTrack(state.trackId);
    } else {
      syncGhostHud();
    }
    hud.renderGarageOptions(state);
    hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
  }

  function readInput() {
    let throttle = keys['Space'] || keys['KeyW'] || keys['ArrowUp'] ? 1 : 0;
    let brake = keys['KeyS'] || keys['ArrowDown'] ? 1 : 0;
    let steer = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
    let drift = keys['ShiftLeft'] || keys['ShiftRight'] ? 1 : 0;

    // Optional Gamepad polling
    if (navigator.getGamepads) {
      const pads = navigator.getGamepads();
      const pad = pads && pads[0];
      if (pad) {
        const ax = Math.abs(pad.axes[0] || 0) > 0.08 ? pad.axes[0] : 0;
        if (Math.abs(ax) > Math.abs(steer)) steer = ax;
        const rt = pad.buttons[7] ? pad.buttons[7].value : 0;
        const lt = pad.buttons[6] ? pad.buttons[6].value : 0;
        const hb = pad.buttons[1] && pad.buttons[1].pressed ? 1 : 0;
        if (rt > throttle) throttle = rt;
        if (lt > brake) brake = lt;
        if (hb > drift) drift = hb;
      }
    }

    return { throttle, brake, steer, drift };
  }

  function sampleCheckpointGapSec(leaderPhys, trailingPhys, track) {
    if (!leaderPhys || !trailingPhys) return { gapSec: 0, lapsDown: 0 };
    if (leaderPhys.raceFinished && trailingPhys.raceFinished) {
      return {
        gapSec: Math.max(0, (trailingPhys.finishTime || 0) - (leaderPhys.finishTime || 0)),
        lapsDown: 0
      };
    }

    const progDiff = (leaderPhys.totalProgress || 0) - (trailingPhys.totalProgress || 0);
    if (progDiff >= 1.0) {
      return { gapSec: null, lapsDown: Math.floor(progDiff) };
    }
    if (progDiff <= 0) {
      return { gapSec: 0, lapsDown: 0 };
    }

    const cpPerLap = (ApexGP.Physics && ApexGP.Physics.RACE_CP_PER_LAP) || 40;
    const fCp = (trailingPhys.totalProgress || 0) * cpPerLap;
    const k0 = Math.floor(fCp);
    const k1 = k0 + 1;
    const alpha = fCp - k0;
    const tMap = leaderPhys.cpCrossTimes;
    const t0 = tMap ? tMap[k0] : undefined;
    const t1 = tMap ? tMap[k1] : undefined;

    if (typeof t0 === 'number') {
      const leaderTimeAtPos =
        typeof t1 === 'number'
          ? t0 + (t1 - t0) * alpha
          : t0 + (leaderPhys.totalTime - t0) * Math.min(1, alpha);
      return {
        gapSec: Math.max(0, trailingPhys.totalTime - leaderTimeAtPos),
        lapsDown: 0
      };
    }

    const trackLen = track && track.totalLength ? track.totalLength : 1500;
    const leaderSpd = Math.max(Math.hypot(leaderPhys.vLong || 0, leaderPhys.vLat || 0), 16);
    return {
      gapSec: Math.max(0, (progDiff * trackLen) / leaderSpd),
      lapsDown: 0
    };
  }

  function sortRaceEntries(entries) {
    entries.sort((a, b) => {
      if (a.finished && b.finished) {
        return (a.finishTime || 0) - (b.finishTime || 0);
      }
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return (b.totalProgress || 0) - (a.totalProgress || 0);
    });
  }

  function computePosition() {
    if (state.mode === 'multi_race') {
      const mpStandings = computeStandings();
      if (mpStandings && mpStandings.rows) {
        const me = mpStandings.rows.find((r) => r.isPlayer);
        if (me) return me.rank;
      }
      return 1;
    }
    if (state.mode !== 'race' || state.aiDrivers.length === 0) return 1;
    const entries = [
      {
        isPlayer: true,
        finished: !!state.playerPhys.raceFinished,
        finishTime: state.playerPhys.finishTime,
        totalProgress: state.playerPhys.totalProgress || 0
      }
    ];
    for (let i = 0; i < state.aiDrivers.length; i++) {
      const p = state.aiDrivers[i].phys;
      entries.push({
        isPlayer: false,
        finished: !!p.raceFinished,
        finishTime: p.finishTime,
        totalProgress: p.totalProgress || 0
      });
    }
    sortRaceEntries(entries);
    const idx = entries.findIndex((e) => e.isPlayer);
    return idx >= 0 ? idx + 1 : 1;
  }

  let cachedStandings = null;
  let cachedStandingsStamp = -1;

  function computeStandings() {
    const p = state.playerPhys;
    if (!p) return null;
    const cpIndex = p.currentCheckpoint || 1;

    if (state.mode === 'multi_race' || state.mode === 'multi_freeroam') {
      const localPlayer = ApexGP.Multiplayer ? ApexGP.Multiplayer.getLocalPlayer() : null;
      const isHost = ApexGP.Multiplayer ? ApexGP.Multiplayer.isHost() : false;
      const entries = [
        {
          name: (localPlayer && localPlayer.name) || 'YOU',
          color: state.paintHex || '#22c55e',
          isPlayer: true,
          finished: !!p.raceFinished,
          finishTime: p.finishTime,
          totalProgress: p.totalProgress || 0,
          lap: p.lap || 1,
          speedKmh: Math.round(p.getSpeedKmh())
        }
      ];

      // Add remote vehicles (humans on host; humans + host-synced AI on clients)
      const seenIds = new Set();
      for (let i = 0; i < state.mpRemoteVehicles.length; i++) {
        const rv = state.mpRemoteVehicles[i];
        if (!rv) continue;
        seenIds.add(rv.id);
        const lapNum = Math.max(1, rv.lap || 1);
        const prog = (lapNum - 1) + Math.max(0, Math.min(0.999, rv.lapProgress || 0));
        entries.push({
          name: rv.name || (rv.isAi ? 'AI' : 'RACER'),
          color: rv.paintHex || (rv.isAi ? '#f59e0b' : '#38bdf8'),
          isPlayer: false,
          finished: !!rv.finished,
          finishTime: rv.finishTime,
          totalProgress: prog,
          lap: lapNum,
          speedKmh: Math.round(Math.abs(rv.speed || 0) * 3.6)
        });
      }

      // On Host with fillAi, include local AI drivers
      if (isHost && state.aiDrivers.length > 0) {
        for (let i = 0; i < state.aiDrivers.length; i++) {
          const ai = state.aiDrivers[i];
          if (!ai || !ai.phys || (ai.mpId && seenIds.has(ai.mpId))) continue;
          entries.push({
            name: ai.name || `AI ${i + 1}`,
            color: ai.color || '#f59e0b',
            isPlayer: false,
            finished: !!ai.phys.raceFinished,
            finishTime: ai.phys.finishTime,
            totalProgress: ai.phys.totalProgress || 0,
            lap: ai.phys.lap || 1,
            speedKmh: Math.round(ai.phys.getSpeedKmh())
          });
        }
      }

      state.totalCars = entries.length;

      if (state.mode === 'multi_freeroam') {
        const rows = entries.map((e, idx) => ({
          rank: idx + 1,
          rankLabel: e.isPlayer ? 'YOU' : `P${idx + 1}`,
          name: e.name,
          color: e.color,
          isPlayer: e.isPlayer,
          gapSec: null,
          lapsDown: 0,
          gapText: `${e.speedKmh} km/h`,
          gapState: 'neutral',
          lap: e.lap,
          speedKmh: e.speedKmh
        }));
        return { mode: 'multi_freeroam', cpIndex, cpTotal: 8, rows };
      }

      sortRaceEntries(entries);
      const leader = entries[0];
      const trackLen = (state.track && state.track.totalLength) || 1500;
      const leaderSpd = Math.max((leader.speedKmh || 80) / 3.6, 18);
      const rows = entries.map((e, idx) => {
        let gapText = 'LEADER';
        let gapState = 'leader';
        let gapSec = 0;
        let lapsDown = 0;
        if (idx > 0) {
          if (leader.finished && e.finished) {
            gapSec = Math.max(0, (e.finishTime || 0) - (leader.finishTime || 0));
            gapText = `+${gapSec.toFixed(2)}s`;
            gapState = 'behind';
          } else {
            const diff = Math.max(0, (leader.totalProgress || 0) - (e.totalProgress || 0));
            if (diff >= 1.0) {
              lapsDown = Math.floor(diff);
              gapText = `+${lapsDown} LAP`;
              gapState = 'behind';
            } else {
              gapSec = (diff * trackLen) / leaderSpd;
              gapText = `+${gapSec.toFixed(2)}s`;
              gapState = 'behind';
            }
          }
        }
        return {
          rank: idx + 1,
          rankLabel: String(idx + 1),
          name: e.name,
          color: e.color,
          isPlayer: e.isPlayer,
          gapSec,
          lapsDown,
          gapText,
          gapState,
          lap: e.lap,
          speedKmh: e.speedKmh
        };
      });
      return { mode: 'multi_race', cpIndex, cpTotal: 8, rows };
    }

    if (state.mode === 'race' && state.aiDrivers.length > 0) {
      const playerDef = ApexGP.Cars.get(state.carId);
      const entries = [
        {
          name: playerDef ? playerDef.name : 'PLAYER',
          color: '#22c55e',
          isPlayer: true,
          phys: p,
          finished: !!p.raceFinished,
          finishTime: p.finishTime,
          totalProgress: p.totalProgress || 0
        }
      ];
      for (let i = 0; i < state.aiDrivers.length; i++) {
        const ai = state.aiDrivers[i];
        entries.push({
          name: ai.name || `AI ${i + 1}`,
          color: ai.color || '#f59e0b',
          isPlayer: false,
          phys: ai.phys,
          finished: !!ai.phys.raceFinished,
          finishTime: ai.phys.finishTime,
          totalProgress: ai.phys.totalProgress || 0
        });
      }
      sortRaceEntries(entries);
      const leaderPhys = entries[0].phys;
      const rows = entries.map((e, idx) => {
        let gapText = 'LEADER';
        let gapState = 'leader';
        let gapSec = 0;
        let lapsDown = 0;
        if (idx > 0) {
          const g = sampleCheckpointGapSec(leaderPhys, e.phys, state.track);
          gapSec = g.gapSec;
          lapsDown = g.lapsDown;
          if (lapsDown > 0) {
            gapText = `+${lapsDown} LAP`;
            gapState = 'behind';
          } else {
            gapText = `+${(gapSec || 0).toFixed(2)}s`;
            gapState = 'behind';
          }
        }
        return {
          rank: idx + 1,
          rankLabel: String(idx + 1),
          name: e.name,
          color: e.color,
          isPlayer: e.isPlayer,
          gapSec,
          lapsDown,
          gapText,
          gapState,
          lap: e.phys.lap,
          speedKmh: Math.round(e.phys.getSpeedKmh())
        };
      });
      return { mode: 'race', cpIndex, cpTotal: 8, rows };
    }

    if (state.mode === 'ai_style_battle' && state.aiDrivers.length > 0) {
      const entries = state.aiDrivers.map((ai, i) => ({
        name: ai.label || ai.name || `AI ${i + 1}`,
        color: ai.color || '#38bdf8',
        isPlayer: false,
        phys: ai.phys,
        finished: !!ai.phys.raceFinished,
        finishTime: ai.phys.finishTime,
        totalProgress: ai.phys.totalProgress || 0
      }));
      sortRaceEntries(entries);
      const leaderPhys = entries[0].phys;
      const rows = entries.map((e, idx) => {
        let gapText = 'LEADER';
        let gapState = 'leader';
        let gapSec = 0;
        let lapsDown = 0;
        if (idx > 0) {
          const g = sampleCheckpointGapSec(leaderPhys, e.phys, state.track);
          gapSec = g.gapSec;
          lapsDown = g.lapsDown;
          gapText = lapsDown > 0 ? `+${lapsDown} LAP` : `+${(gapSec || 0).toFixed(2)}s`;
          gapState = 'behind';
        }
        return {
          rank: idx + 1,
          rankLabel: String(idx + 1),
          name: e.name,
          color: e.color,
          isPlayer: false,
          gapSec,
          lapsDown,
          gapText,
          gapState,
          lap: e.phys.lap,
          speedKmh: Math.round(e.phys.getSpeedKmh())
        };
      });
      return { mode: 'ai_style_battle', cpIndex, cpTotal: 8, rows };
    }

    // Time Attack: live delta vs active #1 group ghost (or personal BEST split fallback)
    const playerDef = ApexGP.Cars.get(state.carId);
    const hasGlobalActive = !!(
      state.ghostSource === 'global' &&
      ghost &&
      typeof ghost.hasExternalGhost === 'function' &&
      ghost.hasExternalGhost()
    );
    const ghostDelta = hasGlobalActive ? getLiveDeltaVsGhost(p, state.track) : null;
    const effDelta =
      ghostDelta !== null && isFinite(ghostDelta)
        ? ghostDelta
        : (p.liveDelta !== null && p.liveDelta !== undefined ? p.liveDelta : null);
    const hasDelta = effDelta !== null;
    let deltaTxt = '기준 측정중';
    let deltaState = 'neutral';
    if (hasDelta) {
      if (hasGlobalActive && (p.totalTime || 0) < 0.2) {
        deltaTxt = '0.00s';
        deltaState = 'neutral';
      } else {
        deltaTxt = `${effDelta <= 0 ? '-' : '+'}${Math.abs(effDelta).toFixed(2)}s`;
        deltaState = effDelta <= 0 ? 'ahead' : 'behind';
      }
    }
    const bestLapTime = p.bestLap !== null ? p.bestLap : state.savedBestLap;
    return {
      mode: 'time_attack',
      cpIndex,
      cpTotal: 8,
      rows: [
        {
          rank: 1,
          rankLabel: 'YOU',
          name: playerDef ? playerDef.name : 'PLAYER',
          color: '#22c55e',
          isPlayer: true,
          gapSec: hasDelta ? effDelta : null,
          lapsDown: 0,
          gapText: deltaTxt,
          gapState: deltaState,
          lap: p.lap,
          speedKmh: Math.round(p.getSpeedKmh())
        },
        {
          rank: 2,
          rankLabel: '★',
          name: '이전 최고 랩 (BEST)',
          color: '#38bdf8',
          isPlayer: false,
          gapSec: null,
          lapsDown: 0,
          gapText: ApexGP.HUD.formatTime(bestLapTime),
          gapState: 'leader',
          lap: p.lap,
          speedKmh: 0
        }
      ]
    };
  }

  window.addEventListener('keydown', (e) => {
    const target = e.target;
    const isTyping = !!(
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    );
    if (isTyping) return;

    const navKeys =
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight';
    if (
      navKeys &&
      (state.screen === 'racing' || state.screen === 'countdown' || state.screen === 'garage')
    ) {
      e.preventDefault();
      if (
        e.code === 'Space' &&
        document.activeElement &&
        document.activeElement.tagName === 'BUTTON'
      ) {
        document.activeElement.blur();
      }
    }

    keys[e.code] = true;
    sound.unlock();

    if (e.code === 'Space') {
      if (state.screen === 'garage') {
        if (!e.repeat && !state.garageRevHold && hud.cb && hud.cb.onRevStart) {
          hud.cb.onRevStart();
        }
        return;
      }
    }
    if (e.repeat) return;

    if (e.code === 'KeyT' && state.screen === 'racing' && !(hud.isRecordsModalOpen && hud.isRecordsModalOpen())) {
      state.tcsEnabled = !state.tcsEnabled;
      if (state.playerPhys) {
        state.playerPhys.tcsEnabled = state.tcsEnabled;
      }
      saveActiveDrivePrefs();
      hud.showToast(
        state.tcsEnabled ? 'TCS 차체 자세제어: 켜짐 (T)' : 'TCS 차체 자세제어: 꺼짐 (T)'
      );
    } else if (e.code === 'Escape') {
      if (hud.isAdminPinModalOpen && hud.isAdminPinModalOpen()) {
        hud.closeAdminPinModal();
        return;
      }
      if (hud.isNicknameModalOpen && hud.isNicknameModalOpen()) {
        const closeBtn = document.getElementById('nick-modal-close');
        if (closeBtn && !closeBtn.classList.contains('hidden')) hud.closeNicknameModal();
        return;
      }
      if (hud.hudEditMode && hud.toggleHudEditMode) {
        hud.toggleHudEditMode(false);
        return;
      }
      if (hud.isRecordsModalOpen && hud.isRecordsModalOpen()) {
        // Esc again inside ESC menu -> closes menu and resumes driving (3-2-1 countdown if racing)
        hud.closeRecordsModal(false);
        return;
      }
      if (hud.isMultiplayerModalOpen && hud.isMultiplayerModalOpen()) {
        if (!(ApexGP.Multiplayer && ApexGP.Multiplayer.isInRoom())) {
          hud.closeMultiplayerModal();
        }
        return;
      }
      if (hud.isTitleCarModalOpen && hud.isTitleCarModalOpen()) {
        hud.closeTitleCarModal();
        return;
      }
      if (hud.isTitleMapPanelOpen && hud.isTitleMapPanelOpen()) {
        hud.closeTitleMapPanel();
        return;
      }
      if (hud.isVolumeModalOpen && hud.isVolumeModalOpen()) {
        hud.closeVolumeModal();
        return;
      }
      if (hud.isGarageTuningModalOpen && hud.isGarageTuningModalOpen()) {
        hud.closeGarageTuningModal();
        return;
      }
      if (state.screen === 'racing' || state.screen === 'countdown') {
        // Open unified ESC menu defaulting to [차량 프로필] (works during 3·2·1 countdown too!)
        openInRaceEscMenu('profile');
      }
      // Note: Esc NEVER exits to garage on countdown/finish/racing (mouse-only exit!)
    } else if (e.code === 'KeyC' && state.screen !== 'garage' && state.screen !== 'title') {
      const camInfo = world.cycleCamera();
      saveActiveDrivePrefs();
      const msg =
        camInfo.id === 'free_cam'
          ? window.APEX_MOBILE
            ? '카메라: 자유 시점 (드래그: 360° 회전 · 두 손가락: 확대/축소 · 더블탭: 초기화)'
            : '카메라: 자유 시점 (드래그: 360° 회전 · 휠: 확대/축소 · 더블클릭: 초기화)'
          : `카메라: ${camInfo.name}`;
      hud.showToast(msg, camInfo.id === 'free_cam' ? 3.2 : 1.8);
    } else if (e.code === 'KeyB' && (state.screen === 'racing' || state.screen === 'countdown') && !(hud.isRecordsModalOpen && hud.isRecordsModalOpen())) {
      if (hud.toggleDetailWidgets) {
        hud.toggleDetailWidgets();
        hud.showToast(
          hud.detailWidgetsVisible ? '전체 코스맵: 표시 (B)' : '전체 코스맵: 숨김 (B)'
        );
      }
    } else if (e.code === 'KeyH' && state.screen === 'racing') {
      if (hud.toggleRaceUiHidden) {
        hud.toggleRaceUiHidden();
        hud.showToast(hud.uiHidden ? '인터페이스 숨김 (H로 복원)' : '인터페이스 표시');
      }
    } else if (e.code === 'KeyL' && state.screen !== 'garage') {
      setRacingLineVisible(!(world && world.showRacingLine), false);
    } else if (e.code === 'KeyR' && state.screen === 'racing') {
      state.playerPhys.recoverToTrack();
      hud.showToast('트랙 중앙으로 복귀');
    } else if (e.code === 'KeyM') {
      const muted = sound.toggleMute();
      hud.syncAudioControls(sound.getVolumes());
      if (state.screen !== 'garage') {
        hud.showToast(muted ? '사운드: 음소거' : '사운드: 켜짐');
      }
    } else if (e.code === 'KeyG' && state.screen === 'racing') {
      if (window.APEX_MOBILE) {
        state.manualGear = false;
        if (state.playerPhys) state.playerPhys.manualGear = false;
        return;
      }
      state.manualGear = !state.playerPhys.manualGear;
      state.playerPhys.manualGear = state.manualGear;
      state.playerPhys.autoOverrideTimer = 0;
      saveActiveDrivePrefs();
      hud.showToast(
        state.playerPhys.manualGear ? '변속: 수동 (MT · Q/E)' : '변속: 자동 (AT · Q/E 임시수동)'
      );

    } else if (e.code === 'KeyE' && state.screen === 'racing') {
      if (!window.APEX_MOBILE) state.playerPhys.shiftUp();
    } else if (e.code === 'KeyQ' && state.screen === 'racing') {
      if (!window.APEX_MOBILE) state.playerPhys.shiftDown();
    } else if (
      e.code === 'Tab' &&
      isMultiplayerMode() &&
      (state.screen === 'finish' || (state.playerPhys && state.playerPhys.raceFinished))
    ) {
      e.preventDefault();
      if (state.mpSpectateId) {
        cycleMpSpectate(1);
      } else {
        cycleMpSpectate(0);
      }
    } else if (
      isMultiplayerMode() &&
      (state.screen === 'racing' || state.screen === 'countdown' || state.screen === 'finish') &&
      !(hud.isRecordsModalOpen && hud.isRecordsModalOpen()) &&
      /^Digit[1-6]$/.test(e.code)
    ) {
      const idx = Number(e.code.charAt(5)) - 1;
      const presets =
        ApexGP.Multiplayer && Array.isArray(ApexGP.Multiplayer.QUICK_CHAT_PRESETS)
          ? ApexGP.Multiplayer.QUICK_CHAT_PRESETS
          : FALLBACK_QUICK_CHAT_PRESETS;
      if (presets[idx]) {
        sendMpQuickChat(presets[idx]);
      }
    } else if (isSpectatorBattleMode() && state.screen !== 'garage' && state.screen !== 'title') {
      const cnt = state.aiDrivers.length;
      const digitMap = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5, Digit7: 6 };
      if (digitMap[e.code] !== undefined) {
        const idx = digitMap[e.code];
        if (idx < cnt) hud.cb.onSelectSpectatorTarget(idx);
        else if (idx === cnt) hud.cb.onSelectSpectatorTarget('overview');
      }
    }
  });

  let lastCameraDragEndTime = 0;
  canvas.addEventListener('click', (e) => {
    sound.unlock();
    if (performance.now() - lastCameraDragEndTime < 220) return;
    if (!isSpectatorBattleMode() || state.screen === 'garage') return;
    const hitIdx = world.pickCarAtScreenPoint(e.clientX, e.clientY);
    if (hitIdx >= 0) {
      hud.cb.onSelectSpectatorTarget(hitIdx);
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'Space' && state.screen === 'garage') {
      if (hud.cb && hud.cb.onRevStop) {
        hud.cb.onRevStop();
      }
    }
  });

  window.addEventListener('blur', () => {
    if (state.garageRevHold && hud.cb && hud.cb.onRevStop) {
      hud.cb.onRevStop();
    }
  });

  function createPostFinishAutopilot(phys) {
    if (!phys || !ApexGP.AI || !ApexGP.AI.AIDriver) return null;
    const carDef = phys.carDef || (ApexGP.Cars && ApexGP.Cars.get(state.carId));
    const optStyle =
      ApexGP.AI.resolveOptimalStyle && state.track
        ? ApexGP.AI.resolveOptimalStyle(carDef, state.track)
        : 'grip';
    const profile = ApexGP.AI.buildRaceProfile
      ? ApexGP.AI.buildRaceProfile('pro', 0, 1, optStyle)
      : { paceFactor: 0.92 };
    return new ApexGP.AI.AIDriver('AUTOPILOT', phys, profile.paceFactor || 0.92, 0, {
      profile,
      styleMode: optStyle,
      requestedStyle: 'optimal',
      difficultyId: 'pro'
    });
  }

  const AI_PRO_LAUNCH_INPUT = { throttle: 1, brake: 0, steer: 0, handbrake: 0 };

  function stepFixed(dt) {
    if (state.screen === 'countdown') {
      if (state.resumeCountdown) {
        // Mid-drive resume 3-2-1: freeze car in place while preserving speed, gear & trajectory
        return;
      }
      // Standstill grid start: 2-step Launch Control staging while holding car stationary
      const inp = readInput();
      state.playerPhys.stepLaunchCountdown(dt, inp);
      for (let i = 0; i < state.aiDrivers.length; i++) {
        const ai = state.aiDrivers[i];
        if (!ai || !ai.phys || !ai.phys.stepLaunchCountdown) continue;
        if (ai.difficultyId === 'pro' || ai.difficultyId === 'ace') {
          ai.phys.stepLaunchCountdown(dt, AI_PRO_LAUNCH_INPUT);
          // Keep AI throttle/brake command history synced so GO frame 1 doesn't ramp from 0 and cancel launch boost
          ai.prevThrottleCmd = 1;
          ai.prevBrakeCmd = 0;
        }
      }
      return;
    }

    if (state.screen !== 'racing' && state.screen !== 'finish') return;

    if (state.ghostTimer > 0) {
      state.ghostTimer = Math.max(0, state.ghostTimer - dt);
    }

    if (state.mode === 'ai_style_battle' && state.aiDrivers.length > 0) {
      const battleCars = state.aiDrivers.map((a) => a.phys);
      const isFast = state.screen !== 'finish' && (state.simSpeed || 1) >= 4;
      const sparkFocus = isFast ? null : getSparkFocusPhys();
      let allFinished = true;
      for (let i = 0; i < state.aiDrivers.length; i++) {
        const ai = state.aiDrivers[i];
        const aiInp = ai.computeInput(battleCars, dt);
        const aiComp = ai.phys.step(dt, aiInp, true, isFast);
        if (!isFast) emitWallSparksForPhys(ai.phys, sparkFocus);
        if (!ai.phys.raceFinished) {
          if (aiComp && aiComp.lapNumber >= state.totalLaps) {
            ai.phys.raceFinished = true;
            ai.phys.finishTime = ai.phys.totalTime;
          } else {
            if (aiComp && state.track.isPointToPoint) {
              ai.phys.repositionForNextStage(0.004, ai.preferredLane);
            }
            allFinished = false;
          }
        } else if (state.track.isPointToPoint && ai.phys.trackInfo && ai.phys.trackInfo.s >= 0.992) {
          ai.phys.repositionForNextStage(0.004, ai.preferredLane);
        }
      }
      if (state.aiSimCollision && state.ghostTimer <= 0) {
        ApexGP.Physics.resolveCarCollisions(battleCars);
        if (!isFast) emitCarCollisionSparks(battleCars, sparkFocus);
      }
      if (!isFast) {
        updateSlipstream(battleCars, dt);
      }
      if (allFinished && !state.simReportShown) {
        state.simReportShown = true;
        state.screen = 'finish';
        sound.silence();
        hud.showSimReport(buildSimReport());
      }
      return;
    }

    const postFinishMode = state.screen === 'finish' || !!(state.playerPhys && state.playerPhys.raceFinished);
    if (postFinishMode) {
      const allCars = [state.playerPhys].concat(state.aiDrivers.map((a) => a.phys));
      if (!state.postFinishPlayerAi) {
        state.postFinishPlayerAi = createPostFinishAutopilot(state.playerPhys);
      }
      const autoInp = state.postFinishPlayerAi
        ? state.postFinishPlayerAi.computeInput(allCars, dt)
        : { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
      state.playerPhys.step(dt, autoInp, true);
      emitWallSparksForPhys(state.playerPhys, state.playerPhys);
      if (state.track.isPointToPoint && state.playerPhys.trackInfo && state.playerPhys.trackInfo.s >= 0.992) {
        state.playerPhys.repositionForNextStage(0.004, 0);
      }

      const isMpHostAiFin =
        isMultiplayerMode() &&
        ApexGP.Multiplayer &&
        ApexGP.Multiplayer.isHost() &&
        state.aiDrivers.length > 0;
      if ((state.mode === 'race' || isMpHostAiFin) && state.aiDrivers.length > 0) {
        for (let i = 0; i < state.aiDrivers.length; i++) {
          const ai = state.aiDrivers[i];
          const aiInp = ai.computeInput(allCars, dt);
          const aiCompleted = ai.phys.step(dt, aiInp, true);
          emitWallSparksForPhys(ai.phys, state.playerPhys);
          if (!ai.phys.raceFinished) {
            if (aiCompleted && state.mode !== 'multi_freeroam' && aiCompleted.lapNumber >= state.totalLaps) {
              ai.phys.raceFinished = true;
              ai.phys.finishTime = ai.phys.totalTime;
            } else if (aiCompleted && state.track.isPointToPoint) {
              ai.phys.repositionForNextStage(0.004, ai.preferredLane);
            }
          } else if (state.track.isPointToPoint && ai.phys.trackInfo && ai.phys.trackInfo.s >= 0.992) {
            ai.phys.repositionForNextStage(0.004, ai.preferredLane);
          }
        }
        if (!isMpHostAiFin && state.ghostTimer <= 0) {
          ApexGP.Physics.resolveCarCollisions(allCars);
          emitCarCollisionSparks(allCars, state.playerPhys);
        }
      }
      return;
    }

    const inp = readInput();
    const prevBestLap = state.playerPhys.bestLap !== null ? state.playerPhys.bestLap : state.savedBestLap;
    const completed = state.playerPhys.step(dt, inp, true);
    emitWallSparksForPhys(state.playerPhys, state.playerPhys);

    if (ApexGP.Records && state.playerPhys) {
      if (state.playerPhys.pendingPerfEvents && state.playerPhys.pendingPerfEvents.length > 0) {
        while (state.playerPhys.pendingPerfEvents.length > 0) {
          const ev = state.playerPhys.pendingPerfEvents.shift();
          const res = ApexGP.Records.recordPerfMetric(state.carId, ev.type, ev.value);
          if (res) {
            const tag = res.improved ? ' 🏆 신기록!' : '';
            if (ev.type === 'zeroTo100') {
              hud.showToast(`⏱️ 0-100 km/h 실측: ${res.value.toFixed(2)}초${tag}`, 3.0);
            } else if (ev.type === 'zeroTo200') {
              hud.showToast(`🚀 0-200 km/h 실측: ${res.value.toFixed(2)}초${tag}`, 3.0);
            } else if (ev.type === 'brake100To0') {
              hud.showToast(`🛑 100-0 제동거리: ${res.value.toFixed(1)}m${tag}`, 3.0);
            }
          }
        }
      }
    }

    if (state.mode === 'time_attack') {
      ghost.record(state.playerPhys.totalTime, state.playerPhys);
    }

    if (completed) {
      const isModded = !!(ApexGP.isPhysicsModded && ApexGP.isPhysicsModded(state.carId));
      const setupSnap = Object.assign({}, state.tuning, {
        manualGear: !!state.playerPhys.manualGear,
        tcsEnabled: !!state.playerPhys.tcsEnabled
      });

      if (state.mode === 'time_attack') {
        const targetLaps = Math.max(1, Number(state.totalLaps || (state.track && state.track.raceLaps) || 2));
        const isTaFinish = completed.lapNumber >= targetLaps;

        if (!isTaFinish) {
          sound.playLapChime(completed.isNewBest, false);
          hud.showLapBanner({
            lapNumber: completed.lapNumber,
            totalLaps: targetLaps,
            lapTime: completed.lapTime,
            isNewBest: completed.isNewBest,
            bestLap: state.playerPhys.bestLap,
            prevBest: prevBestLap,
            isFinish: false,
            showResultBtn: false
          });
          hud.showToast(
            `⏱️ LAP ${completed.lapNumber}/${targetLaps} 완료 (${ApexGP.HUD.formatTime(completed.lapTime)}) · 누적 ${ApexGP.HUD.formatTime(state.playerPhys.totalTime)}`,
            2.6
          );
          if (state.track.isPointToPoint) {
            state.playerPhys.repositionForNextStage(0.004, 0);
          }
        } else {
          const finishTime = state.playerPhys.totalTime;
          const totalWallHits = state.playerPhys.sessionWallHits || 0;
          const totalCarHits = state.playerPhys.sessionCarHits || 0;
          const sessionTopSpeed = Math.max(state.playerPhys.sessionMaxSpeedKmh || 0, completed.topSpeedKmh || 0);
          const recRes = ApexGP.Records
            ? ApexGP.Records.recordLapCompletion({
                trackId: state.track.id,
                carId: state.carId,
                mode: 'time_attack',
                lapTime: finishTime,
                targetLaps,
                sectors: completed.sectors,
                topSpeedKmh: sessionTopSpeed,
                wallHits: totalWallHits,
                carHits: totalCarHits,
                offTrackSec: completed.offTrackSec,
                recovered: completed.recovered,
                tuningChanged: completed.tuningChanged,
                modded: isModded,
                setup: setupSnap,
                splitTable: completed.splitTable
              })
            : null;

          if (!isModded && ApexGP.Leaderboard && ApexGP.Leaderboard.submitLap) {
            ApexGP.Leaderboard.submitLap({
              trackId: state.track.id,
              carId: state.carId,
              lapTime: finishTime,
              targetLaps,
              wallHits: totalWallHits,
              carHits: totalCarHits,
              clean: (totalWallHits + totalCarHits) === 0,
              modded: false,
              sectors: completed.sectors,
              topSpeedKmh: sessionTopSpeed,
              setup: setupSnap
            }).then((lbRes) => {
              if (lbRes && lbRes.ok && lbRes.improved && lbRes.rank) {
                hud.showToast(`🌐 글로벌 랭킹 #${lbRes.rank} 갱신! (${targetLaps}LAP)`, 2.8);
              }
            });
          }

          state.savedBestLap = (recRes && recRes.carBest !== null) ? recRes.carBest : finishTime;
          const isNewCarBest = recRes ? !!recRes.isNewCarBest : !!completed.isNewBest;
          const isNewTrackBest = recRes ? !!recRes.isNewTrackBest : false;
          if (!isModded) {
            const isPracticeTa = !!(
              ApexGP.Tracks &&
              ApexGP.Tracks.isPracticeTrack &&
              ApexGP.Tracks.isPracticeTrack(state.track.id)
            );
            const isDryCanonical = getEffectiveWeather() === 'track';
            const knownGlobalLap =
              state.globalGhostMeta &&
              typeof state.globalGhostMeta.lapTime === 'number' &&
              isFinite(state.globalGhostMeta.lapTime)
                ? state.globalGhostMeta.lapTime
                : null;
            const beatPersonal = isNewCarBest || isNewTrackBest || prevBestLap === null;
            const beatGlobal = knownGlobalLap !== null && finishTime < knownGlobalLap;
            if (
              isDryCanonical &&
              !isPracticeTa &&
              (beatPersonal || beatGlobal || knownGlobalLap === null) &&
              Array.isArray(ghost.recording) &&
              ghost.recording.length >= 12 &&
              typeof ghost.exportCompact === 'function' &&
              ApexGP.Leaderboard &&
              typeof ApexGP.Leaderboard.uploadTopGhost === 'function'
            ) {
              const compact = ghost.exportCompact();
              if (compact && Array.isArray(compact.samples) && compact.samples.length >= 12 * 6) {
                const uploadTrackId = state.track.id;
                const uploadCarId = state.carId;
                const uploadGroup = getGhostGroupForCar(uploadCarId);
                const uploadGrpKo = getGhostGroupLabelKo(uploadGroup);
                ApexGP.Leaderboard.uploadTopGhost({
                  playerId: ApexGP.Leaderboard.getPlayerId(),
                  nickname: ApexGP.Leaderboard.getNickname(),
                  trackId: uploadTrackId,
                  carId: uploadCarId,
                  lapTime: finishTime,
                  formatVersion: 1,
                  samples: compact.samples
                })
                  .then((gRes) => {
                    if (gRes && gRes.ok && (gRes.updatedAll || gRes.updatedGroup)) {
                      if (hud && typeof hud.showToast === 'function') {
                        hud.showToast(
                          gRes.updatedAll
                            ? `👑 전체 & ${uploadGrpKo} #1 고스트 갱신!`
                            : `👑 ${uploadGrpKo} #1 고스트 기록 갱신!`,
                          3.0
                        );
                      }
                      if (state.trackId === uploadTrackId && getGhostGroupForCar(state.carId) === uploadGroup) {
                        loadGlobalTopGhostForTrack(uploadTrackId, uploadGroup);
                      }
                    }
                  })
                  .catch((err) => {
                    console.warn('[ApexGP] uploadTopGhost failed:', (err && err.message) || err);
                  });
              }
            }

            const beatGhost = !ghost.bestSamples || isNewCarBest || state.taBestGhostTime === null || finishTime < state.taBestGhostTime;
            if (beatGhost) {
              ghost.commitLap(true);
              state.taBestGhostTime = finishTime;
            } else {
              ghost.resetCurrentLap();
            }
          }
          state.playerPhys.raceFinished = true;
          state.playerPhys.collisionGhostTimer = 0;
          state.playerPhys.finishTime = finishTime;
          state.taSessionLaps = completed.lapNumber;
          if (isNewCarBest) state.taSessionNewCarBest = true;
          if (isNewTrackBest) state.taSessionNewTrackBest = true;
          const finalComp = Object.assign({}, completed, {
            lapTime: finishTime,
            targetLaps,
            wallHits: totalWallHits,
            carHits: totalCarHits,
            topSpeedKmh: sessionTopSpeed
          });
          state.taLastCompletedLap = finalComp;

          sound.playLapChime(isNewCarBest || isNewTrackBest, true);
          hud.showLapBanner({
            lapNumber: completed.lapNumber,
            totalLaps: targetLaps,
            lapTime: finishTime,
            isNewBest: isNewCarBest || isNewTrackBest,
            isNewCarBest,
            isNewTrackBest,
            bestLap: state.savedBestLap,
            prevBest: prevBestLap,
            isFinish: true
          });
          showTimeAttackBroadcastResult('lap', finalComp, recRes);
        }
      } else if (state.mode === 'free_drive') {
        sound.playLapChime(completed.isNewBest, false);
        hud.showLapBanner({
          lapNumber: completed.lapNumber,
          totalLaps: null,
          lapTime: completed.lapTime,
          isNewBest: completed.isNewBest,
          bestLap: state.playerPhys.bestLap,
          prevBest: prevBestLap,
          isFinish: false
        });
        hud.showToast(`🌀 자율주행 LAP ${completed.lapNumber}: ${ApexGP.HUD.formatTime(completed.lapTime)}`, 2.6);
        if (state.track.isPointToPoint) {
          state.playerPhys.repositionForNextStage(0.004, 0);
        }
      } else {
        const isSingleRaceFinish = state.mode === 'race' && completed.lapNumber >= state.totalLaps;
        const isMultiRaceFinish = state.mode === 'multi_race' && completed.lapNumber >= state.totalLaps;
        const isRaceFinish = isSingleRaceFinish || isMultiRaceFinish;
        sound.playLapChime(completed.isNewBest, isRaceFinish);
        hud.showLapBanner({
          lapNumber: completed.lapNumber,
          totalLaps: state.mode === 'race' || state.mode === 'multi_race' ? state.totalLaps : null,
          lapTime: completed.lapTime,
          isNewBest: completed.isNewBest,
          isNewCarBest: false,
          isNewTrackBest: false,
          bestLap: state.playerPhys.bestLap,
          prevBest: prevBestLap,
          isFinish: isRaceFinish
        });

        if (isMultiRaceFinish) {
          state.playerPhys.raceFinished = true;
          state.playerPhys.collisionGhostTimer = 0;
          state.playerPhys.finishTime = state.playerPhys.totalTime;
          state.screen = 'finish';
          sound.silence();
          if (sound.clearRemoteVehicles) sound.clearRemoteVehicles();
          if (!state.mpFinishReported && ApexGP.Multiplayer) {
            state.mpFinishReported = true;
            ApexGP.Multiplayer.reportRaceFinish({
              finishTime: state.playerPhys.finishTime,
              bestLap: state.playerPhys.bestLap,
              lapsCompleted: completed.lapNumber
            });
          }
          hud.showMultiplayerFinish(buildMultiplayerFinishReport());
        } else if (isSingleRaceFinish) {
          state.playerPhys.raceFinished = true;
          state.playerPhys.collisionGhostTimer = 0;
          state.playerPhys.finishTime = state.playerPhys.totalTime;
          state.screen = 'finish';
          sound.silence();
          const pos = computePosition();
          const carDef = ApexGP.Cars.get(state.carId);
          const raceTargetLaps = Math.max(1, Number(state.totalLaps || (state.track && state.track.raceLaps) || 2));
          const finEval = ApexGP.Records
            ? ApexGP.Records.recordRaceFinish({
                trackId: state.track.id,
                carId: state.carId,
                mode: 'race',
                position: pos,
                totalCars: state.totalCars,
                totalTime: state.playerPhys.totalTime,
                bestLap: state.playerPhys.bestLap,
                lastLap: completed.lapTime,
                targetLaps: raceTargetLaps,
                wallHits: state.playerPhys.sessionWallHits || 0,
                carHits: state.playerPhys.sessionCarHits || 0,
                optimalDriftSec: state.playerPhys.sessionOptimalDriftSec || 0,
                maxDriftSec: state.playerPhys.sessionMaxDriftSec || 0,
                topSpeedKmh: state.playerPhys.sessionMaxSpeedKmh || completed.topSpeedKmh || 0,
                launchSuccess: !!state.playerPhys.sessionLaunchSuccess,
                isNewCarBest: false,
                isNewTrackBest: false
              })
            : null;

          hud.showFinish({
            mode: 'race',
            trackId: state.track.id,
            trackName: state.track.name,
            carId: state.carId,
            carName: carDef ? carDef.name : state.carId,
            carGroup: carDef ? carDef.group : 'extreme',
            isPointToPoint: !!state.track.isPointToPoint,
            position: pos,
            totalCars: state.totalCars,
            difficulty: state.raceDifficulty,
            targetLaps: raceTargetLaps,
            lapsCompleted: completed.lapNumber,
            displayTime: state.playerPhys.totalTime,
            totalTime: state.playerPhys.totalTime,
            bestLap: state.playerPhys.bestLap,
            topSpeedKmh: state.playerPhys.sessionMaxSpeedKmh || completed.topSpeedKmh || 0,
            trackBest: finEval ? finEval.trackBest : null,
            carBest: finEval ? finEval.carBest : null,
            isNewTrackBest: false,
            isNewCarBest: false,
            grade: finEval ? finEval.grade : 'A',
            badges: finEval ? finEval.badges : []
          });
        } else {
          hud.showToast(`LAP ${completed.lapNumber}: ${ApexGP.HUD.formatTime(completed.lapTime)}`, 2.6);
          if (state.track.isPointToPoint) {
            state.playerPhys.repositionForNextStage(0.004, 0);
          }
        }
      }
    }

    // Step AI rivals (single-player race OR multiplayer host AI fill)
    const isMpHostAi =
      isMultiplayerMode() &&
      ApexGP.Multiplayer &&
      ApexGP.Multiplayer.isHost() &&
      state.aiDrivers.length > 0;
    if ((state.mode === 'race' || isMpHostAi) && state.aiDrivers.length > 0) {
      const allCars = [state.playerPhys].concat(state.aiDrivers.map((a) => a.phys));
      for (let i = 0; i < state.aiDrivers.length; i++) {
        const ai = state.aiDrivers[i];
        const aiInp = ai.computeInput(allCars, dt);
        const aiCompleted = ai.phys.step(dt, aiInp, true);
        emitWallSparksForPhys(ai.phys, state.playerPhys);
        if (!ai.phys.raceFinished) {
          if (aiCompleted && state.mode !== 'multi_freeroam' && aiCompleted.lapNumber >= state.totalLaps) {
            ai.phys.raceFinished = true;
            ai.phys.finishTime = ai.phys.totalTime;
          } else if (aiCompleted && state.track.isPointToPoint) {
            ai.phys.repositionForNextStage(0.004, ai.preferredLane);
          }
        } else if (state.track.isPointToPoint && ai.phys.trackInfo && ai.phys.trackInfo.s >= 0.992) {
          ai.phys.repositionForNextStage(0.004, ai.preferredLane);
        }
      }
      if (isMpHostAi) {
        // Handled cleanly in unified resolveHostMultiplayerCollisions() below
      } else if (state.ghostTimer <= 0) {
        ApexGP.Physics.resolveCarCollisions(allCars);
        emitCarCollisionSparks(allCars, state.playerPhys);
      }
    }

    // Multiplayer Car-to-Car Collision: Host-Authoritative ONLY (symmetric solo math + 2.0~5.0s ghosting)
    if (isMultiplayerMode() && state.screen === 'racing' && ApexGP.Multiplayer && ApexGP.Multiplayer.isHost()) {
      resolveHostMultiplayerCollisions(dt);
    }

    // Pure Real Slipstream (Drafting) solver for active racing modes
    if (isMultiplayerMode()) {
      const slipCars = [state.playerPhys];
      for (let i = 0; i < state.aiDrivers.length; i++) {
        if (state.aiDrivers[i] && state.aiDrivers[i].phys) slipCars.push(state.aiDrivers[i].phys);
      }
      if (state.mpRemoteVehicles && state.mpRemoteVehicles.length > 0) {
        for (let i = 0; i < state.mpRemoteVehicles.length; i++) {
          const rv = state.mpRemoteVehicles[i];
          if (rv && !rv.isAi) slipCars.push(rv);
        }
      }
      updateSlipstream(slipCars, dt);
    } else if (state.mode === 'race' && state.aiDrivers.length > 0) {
      const slipCars = [state.playerPhys];
      for (let i = 0; i < state.aiDrivers.length; i++) {
        if (state.aiDrivers[i] && state.aiDrivers[i].phys) slipCars.push(state.aiDrivers[i].phys);
      }
      updateSlipstream(slipCars, dt);
    } else {
      if (state.playerPhys && typeof state.playerPhys.setSlipstream === 'function' && (state.playerPhys.slipstream || 0) > 0) {
        state.playerPhys.setSlipstream(0);
      }
      if (sound && typeof sound.setSlipstream === 'function') sound.setSlipstream(0);
    }

    pollPlayerHaptics();
  }



  // ================= BIDIRECTIONAL LIVE SYNC (GAME <---> ENGINE STUDIO) =================
  const STUDIO_STATE_KEY = 'apex_circuit_active_state_v1';
  const SYNC_CHANNEL_NAME = 'apex_circuit_live_sync_v1';
  const syncChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(SYNC_CHANNEL_NAME) : null;
  let lastHandledSyncStamp = 0;

  function publishGameSyncState(reason) {
    const payload = {
      source: 'game',
      reason: reason || 'update',
      carId: state.carId,
      tuning: state.tuning,
      screen: state.screen,
      stamp: Date.now()
    };
    lastHandledSyncStamp = payload.stamp;
    try {
      localStorage.setItem(STUDIO_STATE_KEY, JSON.stringify(payload));
    } catch (e) {
      console.warn('[ApexGP] failed to persist studio sync state:', e && e.message || e);
    }
    if (syncChannel) {
      try { syncChannel.postMessage(payload); } catch (e) {
        console.warn('[ApexGP] studio BroadcastChannel post failed:', e && e.message || e);
      }
    }
  }

  function syncCloudStudioConfig(silentToast, skipIfSameVersion, allowRetry) {
    if (!ApexGP.Leaderboard || !ApexGP.Leaderboard.fetchStudioConfig) return;
    ApexGP.Leaderboard.fetchStudioConfig().then((cfg) => {
      if (!cfg || !cfg.ok) {
        if (allowRetry) {
          setTimeout(() => syncCloudStudioConfig(silentToast, skipIfSameVersion, false), 2500);
        }
        return;
      }
      const prevVer = Number(ApexGP.CloudStudioConfigVersion || -1);
      const nextVer = Number(cfg.version || 0);
      if (skipIfSameVersion && nextVer === prevVer) return;
      ApexGP.Leaderboard.applyCloudStudioConfig(cfg);
      const curCar = ApexGP.Cars.get(state.carId);
      if (curCar) {
        sound.setCarProfile(curCar);
        const keepMpPaint = isMultiplayerMode() || !!(ApexGP.Multiplayer && ApexGP.Multiplayer.isInRoom());
        if (!keepMpPaint) {
          state.paintHex = curCar.defaultColor;
        }
        if (state.playerPhys) {
          state.playerPhys.carDef = curCar;
          state.playerPhys.setTuning(state.tuning);
          world.setPlayerCar(curCar, state.paintHex, keepMpPaint);
          applyGhostVisualStyle();
          world.syncCarMesh(world.playerCar, state.playerPhys, 0.016, null);
        }
      }
      if (state.screen === 'title') {
        hud.renderTitleLobby(state);
      } else if (state.screen === 'garage') {
        if (state.garageLoaded && state.track && curCar) {
          world.setPlayerCar(curCar, state.paintHex);
          applyGhostVisualStyle();
        }
        hud.renderGarageOptions(state);
        hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
      }
      if ((!silentToast || (prevVer >= 0 && nextVer !== prevVer)) && nextVer > 0) {
        hud.showToast(`☁️ 서버 디자인·밸런스 v${nextVer} 적용됨`, 2.0);
      }
    });
  }

  function applyIncomingStudioSync(kind, optCarId, silent) {
    if (kind === 'cloud_reload') {
      syncCloudStudioConfig(false);
      return;
    }
    let changed = false;
    if (kind === 'all' || kind === 'cars' || kind === 'apex_circuit_live_cars_v1') {
      if (ApexGP.reloadCarSpecs) ApexGP.reloadCarSpecs();
      changed = true;
    }
    if (kind === 'all' || kind === 'physics' || kind === 'apex_circuit_live_physics_v5') {
      if (ApexGP.reloadPhysicsConfig) ApexGP.reloadPhysicsConfig();
      changed = true;
    }
    if (kind === 'all' || kind === 'sound' || kind === 'apex_circuit_live_sound_v1') {
      if (sound && sound.reloadLiveConfig) sound.reloadLiveConfig();
      changed = true;
    }
    if (kind === 'all' || kind === 'tuning' || kind === 'apex_circuit_tuning_v2') {
      state.tuning = ApexGP.Cars.getTuning(state.carId);
      if (state.playerPhys) state.playerPhys.setTuning(state.tuning);
      changed = true;
    }
    if (optCarId && optCarId !== state.carId && (state.screen === 'garage' || state.screen === 'title')) {
      const targetCar = ApexGP.Cars.get(optCarId);
      if (targetCar) {
        state.carId = targetCar.id;
        state.paintHex = targetCar.defaultColor;
        state.tuning = ApexGP.Cars.getTuning(targetCar.id);
        sound.setCarProfile(targetCar);
        if (state.garageLoaded && state.track) {
          rebuildPlayerVehicle();
        }
        changed = true;
      }
    }
    if (changed) {
      if (state.playerPhys) {
        const curCar = ApexGP.Cars.get(state.carId);
        state.playerPhys.carDef = curCar;
        state.playerPhys.setTuning(state.tuning);
        if (kind === 'all' || kind === 'cars' || kind === 'apex_circuit_live_cars_v1') {
          const keepMpPaint = isMultiplayerMode() || !!(ApexGP.Multiplayer && ApexGP.Multiplayer.isInRoom());
          if (!keepMpPaint) {
            state.paintHex = curCar.defaultColor;
          }
          world.setPlayerCar(curCar, state.paintHex, keepMpPaint);
          applyGhostVisualStyle();
          world.syncCarMesh(world.playerCar, state.playerPhys, 0.016, null);
        }
      } else if (kind === 'all' || kind === 'cars' || kind === 'apex_circuit_live_cars_v1') {
        const keepMpPaint = isMultiplayerMode() || !!(ApexGP.Multiplayer && ApexGP.Multiplayer.isInRoom());
        const curCar = ApexGP.Cars.get(state.carId);
        if (curCar && !keepMpPaint) state.paintHex = curCar.defaultColor;
      }
      if (state.screen === 'title') {
        hud.renderTitleLobby(state);
      } else if (state.screen === 'garage') {
        hud.renderGarageOptions(state);
        hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
      } else if (state.screen === 'pit' || (hud.isRecordsModalOpen && hud.isRecordsModalOpen())) {
        hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
      }
      if (!silent) {
        const msgMap = {
          cars: '🚗 차량 제원·기어비가 스튜디오에서 실시간 반영되었습니다',
          physics: '🌀 물리·드리프트 설정이 스튜디오에서 실시간 반영되었습니다',
          sound: '🔊 사운드 설정이 스튜디오에서 실시간 반영되었습니다',
          tuning: '🔧 4종 튜닝 셋업이 스튜디오에서 실시간 반영되었습니다'
        };
        hud.showToast(msgMap[kind] || '🛠️ 엔진 스튜디오 설정이 실시간 반영되었습니다', 1.7);
      }
    }
  }

  window.addEventListener('storage', (e) => {
    if (!e || !e.key) return;
    if (e.key === 'apex_circuit_live_cars_v1') applyIncomingStudioSync('cars', null, false);
    else if (e.key === 'apex_circuit_live_physics_v5') applyIncomingStudioSync('physics', null, false);
    else if (e.key === 'apex_circuit_live_sound_v1') applyIncomingStudioSync('sound', null, false);
    else if (e.key === 'apex_circuit_tuning_v2') applyIncomingStudioSync('tuning', null, false);
    else if (e.key === STUDIO_STATE_KEY && e.newValue) {
      try {
        const msg = JSON.parse(e.newValue);
        if (msg && msg.source === 'studio' && msg.stamp > lastHandledSyncStamp) {
          lastHandledSyncStamp = msg.stamp;
          applyIncomingStudioSync(msg.kind || 'all', msg.selectInGame ? msg.carId : null, !!msg.silent);
        }
      } catch (err) {
        console.warn('[ApexGP] failed to parse studio sync storage event:', err && err.message || err);
      }
    }
  });

  if (syncChannel) {
    syncChannel.onmessage = (ev) => {
      const msg = ev && ev.data;
      if (!msg || msg.source !== 'studio') return;
      if (msg.stamp && msg.stamp <= lastHandledSyncStamp) return;
      if (msg.stamp) lastHandledSyncStamp = msg.stamp;
      applyIncomingStudioSync(msg.kind || 'all', msg.selectInGame ? msg.carId : null, !!msg.silent);
    };
  }

  function pollStudioSync() {
    try {
      const raw = localStorage.getItem(STUDIO_STATE_KEY);
      if (!raw) return;
      const msg = JSON.parse(raw);
      if (msg && msg.source === 'studio' && msg.stamp > lastHandledSyncStamp) {
        lastHandledSyncStamp = msg.stamp;
        applyIncomingStudioSync(msg.kind || 'all', msg.selectInGame ? msg.carId : null, !!msg.silent);
      }
    } catch (e) {
      console.warn('[ApexGP] failed to poll studio sync state:', e && e.message || e);
    }
  }
  if (!syncChannel) {
    setInterval(pollStudioSync, 1000);
  }
  window.addEventListener('focus', pollStudioSync);

  // ================= GARAGE / LOBBY MANUAL CAMERA ORBIT (DRAG + WHEEL) =================
  function isFreeCamActive() {
    if (state.screen !== 'racing' && state.screen !== 'countdown') return false;
    if (hud.hudEditMode) return false;
    if (isSpectatorBattleMode() && state.spectatorTarget === 'overview') return false;
    const modalOpen =
      (hud.isRecordsModalOpen && hud.isRecordsModalOpen()) ||
      (hud.isVolumeModalOpen && hud.isVolumeModalOpen());
    if (modalOpen) return false;
    return !!(world.isFreeCameraMode && world.isFreeCameraMode());
  }

  let cameraDragMode = null; // null | 'garage' | 'free'
  let garageLastX = 0;
  let garageLastY = 0;
  let garagePointerId = null;
  let cameraDragMovedPx = 0;
  const activeCanvasPointers = new Map();
  let lastPinchDist = null;
  let lastTouchTapTime = 0;
  let lastTouchTapX = 0;
  let lastTouchTapY = 0;

  function isOverviewZoomActive() {
    const modalOpen =
      (hud.isRecordsModalOpen && hud.isRecordsModalOpen()) ||
      (hud.isVolumeModalOpen && hud.isVolumeModalOpen());
    return (
      !modalOpen &&
      isSpectatorBattleMode() &&
      state.spectatorTarget === 'overview' &&
      (state.screen === 'racing' || state.screen === 'countdown')
    );
  }

  function triggerCameraReset() {
    if (state.screen === 'garage') {
      world.resetGarageCamera();
      return;
    }
    if (isFreeCamActive()) {
      world.resetFreeCamera();
      hud.showToast('자유 시점 각도 · 거리 초기화', 1.5);
      return;
    }
    if (isOverviewZoomActive()) {
      world.resetOverviewCamera();
      hud.showToast('전체 조감 카메라 각도 · 배율 초기화 (1.0×)', 1.5);
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      activeCanvasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeCanvasPointers.size === 2) {
        const pts = Array.from(activeCanvasPointers.values());
        lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        cameraDragMode = null;
        garagePointerId = null;
        canvas.classList.remove('orbit-dragging');
        if (world.setGarageDragging) world.setGarageDragging(false);
        return;
      }
    }
    if (state.screen === 'garage') {
      cameraDragMode = 'garage';
    } else if (isFreeCamActive()) {
      cameraDragMode = 'free';
    } else if (isOverviewZoomActive()) {
      cameraDragMode = 'overview';
    } else {
      return;
    }
    garagePointerId = e.pointerId;
    garageLastX = e.clientX;
    garageLastY = e.clientY;
    cameraDragMovedPx = 0;
    canvas.classList.add('orbit-dragging');
    if (cameraDragMode === 'garage' && world.setGarageDragging) world.setGarageDragging(true);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {
      console.warn('[ApexGP] setPointerCapture skipped:', err && err.message || err);
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (activeCanvasPointers.has(e.pointerId)) {
      activeCanvasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeCanvasPointers.size === 2) {
        const pts = Array.from(activeCanvasPointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (lastPinchDist !== null) {
          const delta = (lastPinchDist - dist) * 2.4;
          if (Math.abs(delta) > 0.5) {
            if (state.screen === 'garage') {
              world.zoomGarageCamera(delta);
            } else if (isFreeCamActive()) {
              world.zoomFreeCamera(delta);
            } else if (isOverviewZoomActive()) {
              world.zoomOverviewCamera(delta);
            }
          }
        }
        lastPinchDist = dist;
        return;
      }
    }
    if (!cameraDragMode) return;
    if (garagePointerId !== null && e.pointerId !== garagePointerId) return;
    const dx = e.clientX - garageLastX;
    const dy = e.clientY - garageLastY;
    garageLastX = e.clientX;
    garageLastY = e.clientY;
    cameraDragMovedPx += Math.hypot(dx, dy);
    if (cameraDragMode === 'garage' && state.screen === 'garage') {
      world.orbitGarageCamera(dx, dy);
    } else if (cameraDragMode === 'free' && isFreeCamActive()) {
      world.orbitFreeCamera(dx, dy);
    } else if (cameraDragMode === 'overview' && isOverviewZoomActive() && world.orbitOverviewCamera) {
      world.orbitOverviewCamera(dx, dy);
    }
  });

  const endCameraOrbit = (e) => {
    const isTouchPointer = e && (e.pointerType === 'touch' || e.pointerType === 'pen');
    const hadSingleTapMove = cameraDragMovedPx < 14;
    if (e && e.pointerId !== undefined && activeCanvasPointers.has(e.pointerId)) {
      const wasPinching = activeCanvasPointers.size >= 2;
      activeCanvasPointers.delete(e.pointerId);
      if (activeCanvasPointers.size < 2) {
        lastPinchDist = null;
      }
      if (isTouchPointer && !wasPinching && activeCanvasPointers.size === 0 && hadSingleTapMove && e.type === 'pointerup') {
        const now = performance.now();
        const tapDist = Math.hypot(e.clientX - lastTouchTapX, e.clientY - lastTouchTapY);
        if (now - lastTouchTapTime < 300 && tapDist < 28) {
          lastTouchTapTime = 0;
          triggerCameraReset();
        } else {
          lastTouchTapTime = now;
          lastTouchTapX = e.clientX;
          lastTouchTapY = e.clientY;
        }
      }
    }
    if (!cameraDragMode) return;
    if (e && garagePointerId !== null && e.pointerId !== undefined && e.pointerId !== garagePointerId) return;
    const prevMode = cameraDragMode;
    cameraDragMode = null;
    garagePointerId = null;
    canvas.classList.remove('orbit-dragging');
    if (prevMode === 'garage' && world.setGarageDragging) world.setGarageDragging(false);
    if (cameraDragMovedPx > 5) {
      lastCameraDragEndTime = performance.now();
    }
  };
  window.addEventListener('pointerup', endCameraOrbit);
  window.addEventListener('pointercancel', endCameraOrbit);

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (state.screen === 'garage') {
        e.preventDefault();
        world.zoomGarageCamera(e.deltaY);
        return;
      }
      if (isFreeCamActive()) {
        e.preventDefault();
        world.zoomFreeCamera(e.deltaY);
        return;
      }
      if (isOverviewZoomActive()) {
        e.preventDefault();
        world.zoomOverviewCamera(e.deltaY);
      }
    },
    { passive: false }
  );

  canvas.addEventListener('dblclick', triggerCameraReset);

  const fpsMonitorEl = document.getElementById('fps-monitor');
  let fpsFrames = 0;
  let fpsLastSample = performance.now();
  let fpsLastShown = -1;
  let fpsLastResShown = '';
  let bridgeStatsLastSent = 0;
  const MOBILE_TARGET_FPS = 60;
  const MOBILE_FRAME_MS = 1000 / MOBILE_TARGET_FPS;
  // iOS Safari rounds rAF timestamps to 1ms and can jitter slightly below 16.67ms;
  // skip only frames arriving well under 60Hz (e.g. 90/120Hz displays) to avoid halving to 30fps.
  const MOBILE_SKIP_THRESHOLD_MS = 12.5;
  let lastMobileRenderAt = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    if (window.APEX_MOBILE) {
      if (lastMobileRenderAt > 0 && (now - lastMobileRenderAt) < MOBILE_SKIP_THRESHOLD_MS) {
        return;
      }
      lastMobileRenderAt = now;
    }

    fpsFrames += 1;
    const fpsElapsed = now - fpsLastSample;
    if (fpsElapsed >= 250) {
      const rawFps = Math.round((fpsFrames * 1000) / Math.max(1, fpsElapsed));
      const fps = window.APEX_MOBILE ? Math.min(60, rawFps) : rawFps;
      fpsFrames = 0;
      fpsLastSample = now;
      const rw = canvas ? canvas.width : 0;
      const rh = canvas ? canvas.height : 0;
      const resKey = `${rw}x${rh}`;
      if (fpsMonitorEl && (fps !== fpsLastShown || resKey !== fpsLastResShown)) {
        fpsLastShown = fps;
        fpsLastResShown = resKey;
        fpsMonitorEl.textContent = rw > 0 ? `${fps} FPS · ${rw}×${rh}` : `${fps} FPS`;
        fpsMonitorEl.classList.toggle('mid', fps >= 35 && fps < 55);
        fpsMonitorEl.classList.toggle('low', fps < 35);
      }
      if (now - bridgeStatsLastSent >= 1000) {
        bridgeStatsLastSent = now;
        pushRenderStatsToBridge(fps);
      }
    }

    const frameDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (state.screen === 'title') {
      hud.updateSpeedFx(frameDt, null, false, 0, getEffectiveWeather());
      return;
    }

    window.ApexMobileOptions = {
      tcsEnabled: !!state.tcsEnabled,
      showRacingLine: !!(world && world.showRacingLine)
    };
    const mobileMenuOpen = !!(
      window.ApexTouchInput &&
      typeof window.ApexTouchInput.isInRaceMenuOpen === 'function' &&
      window.ApexTouchInput.isInRaceMenuOpen()
    );
    const padEditOpen = !!(
      window.ApexTouchInput &&
      typeof window.ApexTouchInput.isPadEditMode === 'function' &&
      window.ApexTouchInput.isPadEditMode()
    );
    const volumeModalOpen = !!(hud.isVolumeModalOpen && hud.isVolumeModalOpen());
    const recordsModalOpen = !!(hud.isRecordsModalOpen && hud.isRecordsModalOpen());
    const hudEditOpen = !!hud.hudEditMode;
    const anyOverlayPaused = recordsModalOpen || volumeModalOpen || hudEditOpen || mobileMenuOpen || padEditOpen;
    const mpNow = isMultiplayerMode() && !!(ApexGP.Multiplayer && ApexGP.Multiplayer.isInRoom());
    const inDriveScreen = state.screen === 'racing' || state.screen === 'countdown';
    const soloOverlayPaused = anyOverlayPaused && !mpNow;
    if (inDriveScreen && !mpNow && !isSpectatorBattleMode()) {
      if (soloOverlayPaused && !wasSoloOverlayPaused) {
        hud.showCountdown(null);
        state.goBannerTimer = 0;
      } else if (wasSoloOverlayPaused && !soloOverlayPaused) {
        startResumeCountdown();
      }
      wasSoloOverlayPaused = soloOverlayPaused;
    } else {
      wasSoloOverlayPaused = false;
    }

    if (state.screen === 'countdown' && !anyOverlayPaused && !mpNow) {
      state.countdownTimer -= frameDt;
      if (state.countdownTimer > 1.4) {
        hud.showCountdown('3');
      } else if (state.countdownTimer > 0.7) {
        hud.showCountdown('2');
      } else if (state.countdownTimer > 0) {
        hud.showCountdown('1');
      } else {
        state.resumeCountdown = false;
        state.screen = 'racing';
        state.goBannerTimer = 0.70;
        if (state.mode === 'race' && state.aiDrivers.length > 0) {
          state.ghostTimer = 5.0;
        }
        hud.showCountdown('GO!');
      }
    } else if (state.goBannerTimer > 0 && (!anyOverlayPaused || mpNow)) {
      state.goBannerTimer = Math.max(0, state.goBannerTimer - frameDt);
      if (state.goBannerTimer <= 0 || state.screen !== 'racing') {
        state.goBannerTimer = 0;
        hud.showCountdown(null);
      }
    }

    const isBattleNow = isSpectatorBattleMode() && state.aiDrivers.length > 0;
    const speedMult =
      state.screen === 'racing' && isBattleNow ? Math.max(1, Math.min(40, state.simSpeed || 1)) : 1;
    if (anyOverlayPaused && !mpNow) {
      accumulator = 0;
    }
    if ((state.screen === 'racing' || state.screen === 'countdown' || state.screen === 'finish') && (!anyOverlayPaused || mpNow)) {
      accumulator += frameDt * speedMult;
      const maxAccum = FIXED_DT * speedMult * 4;
      if (accumulator > maxAccum) accumulator = maxAccum;
      const tStart = performance.now();
      let stepsDone = 0;
      while (accumulator >= FIXED_DT) {
        const wasOpt =
          state.mode === 'ai_style_battle' &&
          state.styleOptimizer &&
          state.styleOptimizer.phase === 'optimizing';
        stepFixed(FIXED_DT);
        accumulator -= FIXED_DT;
        stepsDone += 1;
        if (wasOpt && state.styleOptimizer && state.styleOptimizer.phase === 'battle') {
          accumulator = 0;
          break;
        }
        if (stepsDone >= 6 && performance.now() - tStart > 14) {
          if (speedMult > 1) {
            accumulator = Math.min(accumulator, FIXED_DT * 2);
          }
          break;
        }
      }
    }

    canvas.classList.toggle('orbit-ready', state.screen === 'garage' || isFreeCamActive());
    if (state.screen === 'garage') {
      if (state.garageAudioTimer > 0) {
        state.garageAudioTimer = Math.max(0, state.garageAudioTimer - frameDt);
      }
      const revNow = state.garageRevHold;
      state.playerPhys.stepGarageRev(frameDt, revNow);
      world.syncCarMesh(world.playerCar, state.playerPhys, frameDt, null);
      world.updateGarageCamera(frameDt, state.playerPhys);
      const keepAudio = revNow || state.garageAudioTimer > 0;
      if (!keepAudio) {
        state.garageAudioTimer = 0;
      }
      hud.updateSpeedFx(frameDt, null, false, 0);
      sound.update(state.playerPhys, keepAudio, { fxScale: 0, cameraMode: 0 });
    } else {
      const isBattle = isSpectatorBattleMode() && state.aiDrivers.length > 0;
      const activeFx = !isBattle && (state.screen === 'racing' || state.screen === 'finish') ? { id: 'player' } : null;
      const isFast = isBattle && state.screen !== 'finish' && (state.simSpeed || 1) >= 4;
      if (!isBattle) {
        world.syncCarMesh(world.playerCar, state.playerPhys, frameDt, activeFx);
      }

      for (let i = 0; i < state.aiDrivers.length; i++) {
        world.syncCarMesh(
          world.aiCars[i],
          state.aiDrivers[i].phys,
          frameDt,
          (state.screen === 'racing' || state.screen === 'finish') && !isFast ? { id: 'ai_' + i } : null
        );
      }

      // Multiplayer telemetry send, Host AI relay, remote vehicle visuals & spatial audio
      if (mpNow && state.playerPhys) {
        const p = state.playerPhys;
        const audioPopCount = (sound.engineTelemetry && sound.engineTelemetry.popCount) || 0;
        if (audioPopCount > state.mpLastAudioPopCount) {
          state.mpLocalPopSeq += audioPopCount - state.mpLastAudioPopCount;
          state.mpLastAudioPopCount = audioPopCount;
        } else if ((p.flameTimer || 0) > state.mpLastFlameTimer + 0.025) {
          state.mpLocalPopSeq += 1;
        }
        state.mpLastFlameTimer = p.flameTimer || 0;

        const sinH = Math.sin(p.heading || 0);
        const cosH = Math.cos(p.heading || 0);
        const vxW = (p.vLong || 0) * sinH + (p.vLat || 0) * -cosH;
        const vzW = (p.vLong || 0) * cosH + (p.vLat || 0) * sinH;
        const spdMs = Math.hypot(p.vLong || 0, p.vLat || 0);

        if (state.screen === 'racing' || state.screen === 'countdown' || state.screen === 'finish') {
          ApexGP.Multiplayer.sendLocalTelemetry({
            seq: ++state.mpLocalTelSeq,
            x: p.x,
            y: p.y || 0,
            z: p.z,
            heading: p.heading,
            speed: spdMs,
            vx: vxW,
            vz: vzW,
            yawRate: p.yawRate || 0,
            steer: p.steerAngle || 0,
            steerAngle: p.steerAngle || 0,
            wheelSpin: p.wheelSpin || 0,
            brake: p.brake || 0,
            drift: p.handbrakeBlend || (p.isDrifting ? 1 : 0),
            rpm: p.rpm || 900,
            throttle: p.throttle || 0,
            gear: p.gear || 1,
            popSeq: state.mpLocalPopSeq,
            lap: p.lap || 1,
            lapProgress: p.trackInfo && typeof p.trackInfo.s === 'number' ? p.trackInfo.s : 0,
            lapTime: p.lapTime || 0,
            bestLap: p.bestLap,
            totalTime: p.totalTime || 0,
            finished: !!p.raceFinished,
            finishTime: p.finishTime,
            ghostTimer: Math.max(0, p.collisionGhostTimer || 0)
          });

          if (ApexGP.Multiplayer.isHost() && state.aiDrivers.length > 0) {
            const aiStates = state.aiDrivers.map((ai) => {
              const ap = ai.phys;
              const aSin = Math.sin(ap.heading || 0);
              const aCos = Math.cos(ap.heading || 0);
              return {
                id: ai.mpId || ai.name,
                name: ai.name,
                carId: ai.carId || (ap.carDef && ap.carDef.id) || 'gtr',
                paintHex: ai.paintHex || ai.color || '#f59e0b',
                slotIndex: ai.slotIndex,
                x: ap.x,
                y: ap.y || 0,
                z: ap.z,
                heading: ap.heading,
                speed: Math.hypot(ap.vLong || 0, ap.vLat || 0),
                vx: (ap.vLong || 0) * aSin + (ap.vLat || 0) * -aCos,
                vz: (ap.vLong || 0) * aCos + (ap.vLat || 0) * aSin,
                yawRate: ap.yawRate || 0,
                steer: ap.steerAngle || 0,
                wheelSpin: ap.wheelSpin || 0,
                brake: ap.brake || 0,
                drift: ap.isDrifting ? 1 : 0,
                rpm: ap.rpm || 1000,
                throttle: ap.throttle || 0,
                gear: ap.gear || 1,
                popSeq: 0,
                lap: ap.lap || 1,
                lapProgress: ap.trackInfo && typeof ap.trackInfo.s === 'number' ? ap.trackInfo.s : 0,
                lapTime: ap.lapTime || 0,
                bestLap: ap.bestLap,
                totalTime: ap.totalTime || 0,
                finished: !!ap.raceFinished,
                finishTime: ap.finishTime,
                ghostTimer: Math.max(0, ap.collisionGhostTimer || 0)
              };
            });
            ApexGP.Multiplayer.sendHostAiStates(aiStates);
          }
        }

        const remotes = ApexGP.Multiplayer.getRemoteVehicles(now) || [];
        state.mpRemoteVehicles = remotes;
        const mpStateNow = ApexGP.Multiplayer.getState();
        const hostIdNow = mpStateNow ? mpStateNow.hostId : null;
        const mpCollisionOn = !mpStateNow || mpStateNow.collisionEnabled !== false;

        if (world.updateRemoteCars) {
          const renderStates = remotes.map((r) => {
            const isHostPeer = !r.isAi && hostIdNow && r.id === hostIdNow;
            const localPairGhost = (state.mpRemoteGhostTimers && state.mpRemoteGhostTimers[r.id]) || 0;
            const effGhost = mpCollisionOn
              ? Math.max(r.collisionGhostTimer || 0, r.ghostTimer || 0, localPairGhost, state.ghostTimer || 0)
              : 1.0;
            return {
              id: r.id,
              carId: r.carId || 'gtr',
              paintHex: r.paintHex || (r.isAi ? '#f59e0b' : '#38bdf8'),
              nameTag: r.name || (r.isAi ? 'AI' : 'RACER'),
              badge: r.isAi ? 'AI' : isHostPeer ? 'HOST' : '',
              isHost: !!isHostPeer,
              isAi: !!r.isAi,
              x: r.x,
              z: r.z,
              heading: r.heading,
              steerAngle: r.steerAngle != null ? r.steerAngle : r.steer,
              wheelSpin: r.wheelSpin,
              brake: r.brake,
              drift: r.drift,
              isDrifting: (r.drift || 0) > 0.25,
              speed: r.speed,
              vx: r.vx,
              vz: r.vz,
              popTriggered: !!r.popTriggered,
              collisionGhostTimer: effGhost
            };
          });
          world.updateRemoteCars(renderStates, frameDt, {
            emitFx: state.screen === 'racing',
            pruneMissing: true
          });
        }

        if (hud.updateMultiplayerHudBadge && mpStateNow) {
          const localP = ApexGP.Multiplayer.getLocalPlayer();
          hud.updateMultiplayerHudBadge({
            active: true,
            roomCode: mpStateNow.roomCode,
            mode: state.mode,
            playerCount: (mpStateNow.players || []).length,
            maxPlayers: mpStateNow.maxPlayers || 4,
            isHost: ApexGP.Multiplayer.isHost(),
            pingMs: localP ? localP.pingMs : 0,
            collisionEnabled: mpCollisionOn,
            carGroup: (mpStateNow && mpStateNow.carGroup) || 'all'
          });
        }
      } else {
        state.mpRemoteVehicles = [];
      }

      const focusIdx = typeof state.spectatorTarget === 'number' ? state.spectatorTarget : 0;
      const focusPhys = isBattle
        ? (state.aiDrivers[focusIdx] || state.aiDrivers[0]).phys
        : state.playerPhys;

      let ghostSample = null;
      if (state.mode === 'time_attack' && (state.screen === 'racing' || state.screen === 'countdown')) {
        const ghostT = state.screen === 'countdown'
          ? (state.resumeCountdown ? (state.playerPhys.totalTime || 0) : 0)
          : (state.playerPhys.totalTime || 0);
        ghostSample = ghost.sampleAt(ghostT);
      }
      world.updateGhost(ghostSample);

      let camFocusPhys = focusPhys;
      if (
        isMultiplayerMode() &&
        state.mpSpectateId &&
        (state.screen === 'finish' || (state.playerPhys && state.playerPhys.raceFinished))
      ) {
        const proxy =
          world && typeof world.getRemoteCarProxy === 'function'
            ? world.getRemoteCarProxy(state.mpSpectateId)
            : null;
        if (proxy) {
          camFocusPhys = proxy;
        } else {
          clearMpSpectate(true);
          const finishModal = (hud && hud.el && hud.el.finishModal) || document.getElementById('finish-modal');
          if (finishModal && state.screen === 'finish') {
            finishModal.classList.remove('hidden');
          }
        }
      }

      if (isBattle && state.spectatorTarget === 'overview') {
        world.updateOverviewCamera(frameDt, state.aiDrivers.map((a) => a.phys));
      } else {
        world.updateRaceCamera(frameDt, camFocusPhys, !!keys['KeyV'] && !isBattle && camFocusPhys === focusPhys);
      }

      const fxScaleNow = world.getSpeedFxScale ? world.getSpeedFxScale() : 1.0;
      const showSpeedFx =
        state.screen === 'racing' &&
        !isFast &&
        !isFreeCamActive() &&
        !(isBattle && state.spectatorTarget === 'overview');
      hud.updateSpeedFx(frameDt, focusPhys, showSpeedFx, fxScaleNow, getEffectiveWeather());

      if (
        state.screen === 'racing' &&
        !isBattle &&
        !anyOverlayPaused &&
        ApexGP.Records &&
        state.playerPhys
      ) {
        ApexGP.Records.addLiveTelemetry(state.carId, frameDt, state.playerPhys);
      }

      const volumeLiveAudio =
        volumeModalOpen &&
        !recordsModalOpen &&
        !hudEditOpen &&
        !mobileMenuOpen &&
        !padEditOpen &&
        !mpNow &&
        !isBattle &&
        !isFast &&
        (state.screen === 'racing' || state.screen === 'countdown');
      const audioActiveNow =
        !(isFast || anyOverlayPaused || (state.screen === 'countdown' && state.resumeCountdown)) &&
        (state.screen === 'racing' || state.screen === 'countdown');
      if (volumeLiveAudio) {
        sound.update(focusPhys, true, { fxScale: 0, cameraMode: world.cameraMode });
        if (sound.clearRemoteVehicles) {
          sound.clearRemoteVehicles();
        }
      } else if (!audioActiveNow) {
        sound.silence();
        if (sound.clearRemoteVehicles) {
          sound.clearRemoteVehicles();
        }
      } else {
        sound.update(
          focusPhys,
          true,
          { fxScale: fxScaleNow, cameraMode: world.cameraMode }
        );
        if (sound.updateRemoteVehicles && focusPhys) {
          if (mpNow && state.playerPhys) {
            const audioRemotes = state.mpRemoteVehicles.map((r) => ({
              id: r.id,
              carId: r.carId || 'gtr',
              x: r.x,
              z: r.z,
              rpm: typeof r.rpm === 'number' && isFinite(r.rpm) ? r.rpm : 1200,
              throttle: r.throttle || 0,
              speed: r.speed || 0,
              popTriggered: !!r.popTriggered
            }));
            // On Host with fillAi, include local AI vehicles in spatial audio as well
            if (ApexGP.Multiplayer.isHost() && state.aiDrivers.length > 0) {
              for (let i = 0; i < state.aiDrivers.length; i++) {
                const ai = state.aiDrivers[i];
                if (!ai || !ai.phys) continue;
                audioRemotes.push({
                  id: ai.mpId || `host_ai_${i}`,
                  carId: ai.carId || (ai.phys.carDef && ai.phys.carDef.id) || 'gtr',
                  x: ai.phys.x,
                  z: ai.phys.z,
                  rpm: typeof ai.phys.rpm === 'number' && isFinite(ai.phys.rpm) ? ai.phys.rpm : 1200,
                  throttle: ai.phys.throttle || 0,
                  speed: Math.hypot(ai.phys.vLong || 0, ai.phys.vLat || 0),
                  popTriggered: (ai.phys.flameTimer || 0) > 0.04
                });
              }
            }
            sound.updateRemoteVehicles(
              {
                x: state.playerPhys.x,
                z: state.playerPhys.z,
                heading: state.playerPhys.heading,
                active: true
              },
              audioRemotes,
              frameDt
            );
          } else if (state.aiDrivers && state.aiDrivers.length > 0 && !isFast) {
            // Solo race & 1x~2x AI battle: hear nearby AI cars' spatial engine & popcorn exhaust!
            const aiAudioRemotes = [];
            for (let i = 0; i < state.aiDrivers.length; i++) {
              const ai = state.aiDrivers[i];
              if (!ai || !ai.phys) continue;
              if (isBattle && ai.phys === focusPhys) continue;
              aiAudioRemotes.push({
                id: `solo_ai_${i}`,
                carId: ai.carId || (ai.phys.carDef && ai.phys.carDef.id) || 'gtr',
                x: ai.phys.x,
                z: ai.phys.z,
                rpm: typeof ai.phys.rpm === 'number' && isFinite(ai.phys.rpm) ? ai.phys.rpm : 1200,
                throttle: ai.phys.throttle || 0,
                speed: Math.hypot(ai.phys.vLong || 0, ai.phys.vLat || 0),
                popTriggered: (ai.phys.flameTimer || 0) > 0.04
              });
            }
            sound.updateRemoteVehicles(
              {
                x: focusPhys.x,
                z: focusPhys.z,
                heading: focusPhys.heading,
                active: true
              },
              aiAudioRemotes,
              frameDt
            );
          } else if (sound.clearRemoteVehicles) {
            sound.clearRemoteVehicles();
          }
        }
      }

      if (!cachedStandings || (now - cachedStandingsStamp) >= 100 || state.screen !== 'racing') {
        cachedStandings = computeStandings();
        cachedStandingsStamp = now;
      }
      let derivedPos = 1;
      if ((state.mode === 'race' && state.aiDrivers.length > 0) || state.mode === 'multi_race') {
        if (cachedStandings && cachedStandings.rows) {
          const playerRow = cachedStandings.rows.find((r) => r.isPlayer);
          derivedPos = playerRow ? playerRow.rank : computePosition();
        } else {
          derivedPos = computePosition();
        }
      }
      state.position = derivedPos;
      const mpNetQualityNow =
        mpNow && ApexGP.Multiplayer && typeof ApexGP.Multiplayer.getNetworkQuality === 'function'
          ? ApexGP.Multiplayer.getNetworkQuality()
          : null;
      const effIsMp = mpNow || !!(_qaMpInjectState && _qaMpInjectState.active);
      const effMpNetQuality =
        _qaMpInjectState && _qaMpInjectState.active
          ? {
              rttMs: _qaMpInjectState.rttMs,
              jitterMs: 0,
              quality: _qaMpInjectState.quality,
              staleCount: _qaMpInjectState.quality === 'poor' ? 1 : 0
            }
          : mpNetQualityNow;
      hud.updateInRace(frameDt, {
        track: state.track,
        mode: state.mode,
        effectiveWeather: getEffectiveWeather(),
        isMultiplayer: effIsMp,
        mpNetQuality: effMpNetQuality,
        raceDifficulty: state.raceDifficulty,
        position: state.position,
        totalCars: state.totalCars,
        totalLaps: state.totalLaps,
        playerPhys: focusPhys,
        savedBestLap: state.savedBestLap,
        aiDrivers: state.aiDrivers,
        remoteVehicles: state.mpRemoteVehicles,
        ghostSample,
        spectatorTarget: state.spectatorTarget,
        cameraModeInfo: world.getCameraModeInfo(),
        overviewZoom: world.getOverviewZoomScale ? world.getOverviewZoomScale() : 1.0,
        simSpeed: state.simSpeed,
        styleSummary: state.styleOptimizer ? state.styleOptimizer.getSummary(state.simSpeed) : null,
        standings: cachedStandings,
        ghostTimer: Math.max(state.ghostTimer || 0, (state.playerPhys && state.playerPhys.collisionGhostTimer) || 0)
      });
    }

    world.render(frameDt);
  }

  // Boot (supports optional query params for direct spectator/comparison links)
  const urlParams = new URLSearchParams(window.location.search || '');
  const qTrack = urlParams.get('track');
  if (qTrack) state.trackId = ApexGP.Tracks.get(qTrack).id;
  const qCar = urlParams.get('car');
  if (qCar) {
    const c = ApexGP.Cars.get(qCar);
    if (c) {
      state.carId = c.id;
      state.paintHex = c.defaultColor;
      state.tuning = ApexGP.Cars.getTuning(c.id);
    }
  }
  const qMode = urlParams.get('mode');
  if (
    qMode === 'time_attack' ||
    qMode === 'race' ||
    qMode === 'ai_style_battle' ||
    qMode === 'free_drive'
  ) {
    state.mode = qMode;
  }
  if (ApexGP.Tracks && ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(state.trackId)) {
    state.mode = 'free_drive';
    if (hud) hud.trackCat = 'practice';
  }

  hud.syncAudioControls(sound.getVolumes());
  const _bootLowSpecOverride = state.lowSpecMode;
  const _bootResQualityOverride = state.resQuality;
  applyDrivePrefsObj(initialDrivePrefs, false);
  try {
    const rawLow = localStorage.getItem(LOW_SPEC_STORAGE_KEY);
    const rawQ = localStorage.getItem(RES_QUALITY_STORAGE_KEY);
    if (rawQ && RES_QUALITY_PRESETS[rawQ]) {
      state.resQuality = rawQ;
    } else {
      state.resQuality = _bootResQualityOverride;
    }
    if (rawLow === '1' || rawLow === '0') {
      state.lowSpecMode = rawLow === '1';
    } else {
      state.lowSpecMode = _bootLowSpecOverride;
    }
  } catch (e) {
    console.warn('[ApexGP] failed to read boot graphics settings:', e && e.message || e);
    state.lowSpecMode = _bootLowSpecOverride;
    state.resQuality = _bootResQualityOverride;
  }
  const _bootCfg = RES_QUALITY_PRESETS[state.resQuality] || RES_QUALITY_PRESETS.native;
  if (world.setResolutionScale) world.setResolutionScale(_bootCfg.scale);
  if (world.setLowSpecMode) world.setLowSpecMode(state.lowSpecMode);
  if (hud.setLowSpecMode) hud.setLowSpecMode(state.lowSpecMode);
  if (sound && sound.setLowSpecMode) sound.setLowSpecMode(state.lowSpecMode);
  pushRenderStatsToBridge(0);
  window.addEventListener('resize', () => {
    const safeFps = typeof fpsLastShown === 'number' && fpsLastShown > 0 ? fpsLastShown : 0;
    pushRenderStatsToBridge(safeFps);
    setTimeout(() => pushRenderStatsToBridge(typeof fpsLastShown === 'number' && fpsLastShown > 0 ? fpsLastShown : 0), 80);
  });
  world.setSpeedFxLevel(state.speedFxLevel);
  hud.syncSpeedFxButtons(state.speedFxLevel);
  hud.syncAiSimCollision(state.aiSimCollision);
  if (hud && typeof hud.syncHapticUI === 'function') {
    hud.syncHapticUI(state.hapticEnabled);
  }
  applyEffectiveWeather(true);
  wireMultiplayerEvents();

  window.__apexRenderStats = () =>
    world && typeof world.getRenderInfo === 'function' ? world.getRenderInfo() : null;
  window.__apexPhysicsState = () => ({
    speedKmh: state.playerPhys && typeof state.playerPhys.getSpeedKmh === 'function' ? state.playerPhys.getSpeedKmh() : 0,
    slipstream: state.playerPhys ? (state.playerPhys.slipstream || 0) : 0,
    wetness: state.playerPhys ? (state.playerPhys.wetness || 0) : 0,
    hydroplane: state.playerPhys ? (state.playerPhys.hydroplane || 0) : 0,
    hapticEnabled: !!state.hapticEnabled,
    effectiveWeather: getEffectiveWeather()
  });
  window.__apexSetWeather = (preset) => {
    const clean = sanitizeWeatherPreset(preset);
    state.weatherPreset = state.mode === 'time_attack' ? 'track' : clean;
    try {
      localStorage.setItem(WEATHER_STORAGE_KEY, state.weatherPreset);
    } catch (e) {
      console.warn('[ApexGP] failed to save weather preset:', e && e.message || e);
    }
    if (isMultiplayerMode() && ApexGP.Multiplayer && ApexGP.Multiplayer.isHost && ApexGP.Multiplayer.isHost()) {
      ApexGP.Multiplayer.updateSettings({ weather: state.weatherPreset });
    }
    applyEffectiveWeather(true);
    return getEffectiveWeather();
  };
  window.__apexPhase3State = () => {
    const chatFeedEl = document.getElementById('hud-mp-chat-feed');
    const mpLiveQual =
      isMultiplayerMode() &&
      ApexGP.Multiplayer &&
      typeof ApexGP.Multiplayer.getNetworkQuality === 'function'
        ? ApexGP.Multiplayer.getNetworkQuality()
        : null;
    const effQual =
      _qaMpInjectState && _qaMpInjectState.active
        ? {
            rttMs: _qaMpInjectState.rttMs,
            jitterMs: 0,
            quality: _qaMpInjectState.quality,
            staleCount: _qaMpInjectState.quality === 'poor' ? 1 : 0
          }
        : mpLiveQual;
    return {
      ghostSource: state.ghostSource,
      ghostGroup: getGhostGroupForCar(state.carId),
      hasGlobalGhost: !!(ghost && typeof ghost.hasExternalGhost === 'function' && ghost.hasExternalGhost()),
      globalGhostMeta: state.globalGhostMeta ? Object.assign({}, state.globalGhostMeta) : null,
      mpPingQuality: effQual,
      mpSpectateId: state.mpSpectateId || null,
      chatFeedCount: chatFeedEl ? chatFeedEl.children.length : 0
    };
  };
  window.__apexInjectMpTest = (opts) => {
    const o = opts || {};
    if (o.active === false) {
      _qaMpInjectState = null;
      if (hud && typeof hud.updateMpPingBadge === 'function') {
        hud.updateMpPingBadge(null, false);
      }
      const qchatEl = document.getElementById('hud-mp-quickchat');
      if (qchatEl && !isMpRoomActive()) {
        qchatEl.classList.add('hidden');
      }
    } else if (o.active === true) {
      const rttMs = typeof o.rttMs === 'number' && isFinite(o.rttMs) ? o.rttMs : 42;
      const quality = o.quality === 'good' || o.quality === 'fair' || o.quality === 'poor' ? o.quality : 'good';
      _qaMpInjectState = { active: true, rttMs, quality };
      if (hud && typeof hud.updateMpPingBadge === 'function') {
        hud.updateMpPingBadge(
          { rttMs, jitterMs: 4, quality, staleCount: quality === 'poor' ? 1 : 0 },
          true
        );
      }
      const qchatEl = document.getElementById('hud-mp-quickchat');
      if (qchatEl) qchatEl.classList.remove('hidden');
    }
    if (o.chatMessage != null && hud && typeof hud.pushMpChatMessage === 'function') {
      const msg =
        typeof o.chatMessage === 'string'
          ? { senderName: 'QA', text: o.chatMessage, type: 'chat' }
          : o.chatMessage;
      hud.pushMpChatMessage(msg);
    }
    if (typeof o.spectateVisible === 'boolean' && hud && typeof hud.updateMpSpectateBar === 'function') {
      hud.updateMpSpectateBar(o.spectateVisible, o.spectateLabel || '👁️ 관전 중');
    }
    return window.__apexPhase3State();
  };

  if (hud.syncDriverNicknameUI) hud.syncDriverNicknameUI();
  const inviteRoomCode = ApexGP.Multiplayer && ApexGP.Multiplayer.getRoomCodeFromUrl
    ? ApexGP.Multiplayer.getRoomCodeFromUrl()
    : null;
  if (inviteRoomCode) {
    hud.renderTitleLobby(state);
    hud.setScreen('title');
    if (hud.openMultiplayerModal) {
      hud.openMultiplayerModal({ tab: 'join', roomCode: inviteRoomCode });
    }
    syncGhostHud();
  } else if (urlParams.get('autostart') === '1') {
    loadGarageScene();
    state.garageLoaded = true;
    hud.renderGarageOptions(state);
    hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
    startSession(true);
  } else {
    hud.renderTitleLobby(state);
    hud.setScreen('title');
    if (state.mode === 'time_attack') {
      loadGlobalTopGhostForTrack(state.trackId);
    } else {
      syncGhostHud();
    }
  }
  if (
    ApexGP.Leaderboard &&
    !ApexGP.Leaderboard.isNickOnboarded() &&
    urlParams.get('autostart') !== '1' &&
    hud.openNicknameModal
  ) {
    hud.openNicknameModal({ required: true });
  }
  // Unlock Web Audio cleanly on first pointer interaction (autoplay policy)
  window.addEventListener('pointerdown', () => {
    sound.unlock();
  }, { passive: true });

  // Fullscreen toggle synchronization (Title bar + Race HUD rail)
  function isDocFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function syncFullscreenButtons() {
    const active = isDocFullscreen();
    document.querySelectorAll('[data-fullscreen-toggle]').forEach((btn) => {
      btn.classList.toggle('active', active);
      const lbl = btn.querySelector('[data-fullscreen-lbl]');
      if (lbl) {
        lbl.textContent = active ? '창모드' : '전체화면';
      } else {
        btn.textContent = active ? '⛶ 창모드' : '⛶ 전체화면';
      }
      btn.title = active ? '전체화면 종료' : '전체화면 전환';
    });
  }
  function toggleDocFullscreen() {
    const docEl = document.documentElement;
    if (isDocFullscreen()) {
      const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
      if (typeof exitFn === 'function') {
        try {
          const p = exitFn.call(document);
          if (p && typeof p.catch === 'function') {
            p.catch((err) => console.warn('[ApexGP] exitFullscreen failed:', err && err.message || err));
          }
        } catch (err) {
          console.warn('[ApexGP] exitFullscreen threw:', err && err.message || err);
        }
      }
    } else {
      const reqFn = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
      if (typeof reqFn === 'function') {
        try {
          const p = reqFn.call(docEl);
          if (p && typeof p.catch === 'function') {
            p.catch((err) => console.warn('[ApexGP] requestFullscreen failed:', err && err.message || err));
          }
        } catch (err) {
          console.warn('[ApexGP] requestFullscreen threw:', err && err.message || err);
        }
      }
    }
  }
  document.querySelectorAll('[data-fullscreen-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      toggleDocFullscreen();
      btn.blur();
    });
  });
  document.addEventListener('fullscreenchange', syncFullscreenButtons);
  document.addEventListener('webkitfullscreenchange', syncFullscreenButtons);
  syncFullscreenButtons();

  // Refresh title lobby once async static save seed completes on first visit
  window.addEventListener('apex-save-seeded', () => {
    if (state.screen === 'title' && hud && hud.renderTitleLobby) {
      hud.renderTitleLobby(state);
    }
  });

  let lastCloudStudioRefreshAt = Date.now();
  function refreshCloudStudioIfStale() {
    if (Date.now() - lastCloudStudioRefreshAt < 5000) return;
    if (state.screen === 'race' || state.screen === 'countdown') return;
    lastCloudStudioRefreshAt = Date.now();
    syncCloudStudioConfig(true, true, false);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshCloudStudioIfStale();
  });
  window.addEventListener('focus', () => {
    refreshCloudStudioIfStale();
  });
  window.addEventListener('pageshow', (e) => {
    if (e && e.persisted) refreshCloudStudioIfStale();
  });

  if (window.__apexBootLoader) window.__apexBootLoader.set(95, '최신 설정 동기화 중...');
  syncCloudStudioConfig(true, false, true);
  publishGameSyncState('boot');
  requestAnimationFrame(loop);
  if (window.__apexBootLoader) {
    requestAnimationFrame(() => {
      setTimeout(() => {
        if (window.__apexBootLoader) window.__apexBootLoader.finish('준비 완료!');
      }, 240);
    });
  }
})();

window.addEventListener('beforeunload', function () { if (window.ApexGP && window.ApexGP.Records) window.ApexGP.Records.flushTelemetry(); });
document.addEventListener('visibilitychange', function () {
  if (document.hidden && window.ApexGP && window.ApexGP.Records) {
    window.ApexGP.Records.flushTelemetry();
  }
});
