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

  const initialCar = ApexGP.Cars.get('gtr');
  const DRIVE_PREFS_KEY = 'apex_circuit_drive_prefs_v1';
  const DRIVE_USER_DEFAULT_KEY = 'apex_circuit_drive_user_default_v1';
  const LOW_SPEC_STORAGE_KEY = 'apex_circuit_low_spec_v1';
  const RES_QUALITY_STORAGE_KEY = 'apex_circuit_res_quality_v1';
  const RES_QUALITY_PRESETS = {
    native: { scale: 1.0, lowSpec: false, label: '네이티브 100%' },
    high: { scale: 0.85, lowSpec: false, label: '고화질 85%' },
    balanced: { scale: 0.70, lowSpec: false, label: '균형 70%' },
    low: { scale: 1.0, lowSpec: true, label: '저사양' }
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
        { carId: 'm4', styleMode: 'optimal', difficulty: 'pro' },
        { carId: 'exige', styleMode: 'optimal', difficulty: 'pro' },
        { carId: 'rx7', styleMode: 'optimal', difficulty: 'pro' },
        { carId: 'boss_v8', styleMode: 'optimal', difficulty: 'pro' }
      ];
    }
    if (presetId === 'std4') {
      return [
        { carId: 'mx5', styleMode: 'optimal', difficulty: 'pro' },
        { carId: 'gt86', styleMode: 'optimal', difficulty: 'pro' },
        { carId: 's2k', styleMode: 'optimal', difficulty: 'pro' },
        { carId: 'avante_n', styleMode: 'optimal', difficulty: 'pro' }
      ];
    }
    if (presetId === 'same_styles') {
      return [
        { carId: curId, styleMode: 'grip', difficulty: 'pro' },
        { carId: curId, styleMode: 'drift', difficulty: 'pro' },
        { carId: curId, styleMode: 'hybrid', difficulty: 'pro' }
      ];
    }
    // Default: extreme4 flagship 4-way battle at max intelligence
    return [
      { carId: 'gtr', styleMode: 'optimal', difficulty: 'pro' },
      { carId: 'gt3', styleMode: 'optimal', difficulty: 'pro' },
      { carId: 'huracan', styleMode: 'optimal', difficulty: 'pro' },
      { carId: 'hellcat', styleMode: 'optimal', difficulty: 'pro' }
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
          styleMode: ['optimal', 'grip', 'drift', 'hybrid'].includes(r.styleMode) ? r.styleMode : 'optimal',
          difficulty: ['beginner', 'intermediate', 'pro'].includes(r.difficulty) ? r.difficulty : 'pro'
        }));
      return clean.length > 0 ? clean : buildSimRosterPreset('extreme4', 'gtr');
    } catch (e) {
      return buildSimRosterPreset('extreme4', 'gtr');
    }
  }

  function saveStoredSimRoster(roster) {
    try {
      localStorage.setItem(AI_SIM_ROSTER_KEY, JSON.stringify(roster || []));
    } catch (e) {}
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
        return 'subtle';
      }
    })(),
    lowSpecMode: (() => {
      try {
        const saved = localStorage.getItem(LOW_SPEC_STORAGE_KEY);
        if (saved === '1' || saved === '0') return saved === '1';
        return !!initialDrivePrefs.lowSpecMode;
      } catch (e) {
        return !!initialDrivePrefs.lowSpecMode;
      }
    })(),
    resQuality: (() => {
      try {
        const savedQ = localStorage.getItem(RES_QUALITY_STORAGE_KEY);
        if (savedQ && RES_QUALITY_PRESETS[savedQ]) return savedQ;
        const savedLow = localStorage.getItem(LOW_SPEC_STORAGE_KEY);
        if (savedLow === '1') return 'low';
        return initialDrivePrefs.lowSpecMode ? 'low' : 'native';
      } catch (e) {
        return initialDrivePrefs.lowSpecMode ? 'low' : 'native';
      }
    })(),
    mode: 'time_attack', // 'time_attack' | 'race' | 'ai_style_battle'
    raceDifficulty: 'intermediate', // 'beginner' | 'intermediate' | 'pro'
    raceGridSize: 4, // 2..8 cars including player
    selectedLaps: (ApexGP.Tracks.get('apex_gp') && ApexGP.Tracks.get('apex_gp').raceLaps) || 2,
    aiSimConfig: { grip: 1, drift: 1, hybrid: 1 },
    aiSimPresetId: 'extreme4',
    aiSimRoster: loadStoredSimRoster(),
    aiSimCollision: (() => {
      try {
        return localStorage.getItem('apex_circuit_ai_sim_collision_v1') === '1';
      } catch (e) {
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
    totalLaps: TOTAL_RACE_LAPS
  };

  // Input state
  const keys = Object.create(null);
  let accumulator = 0;
  let lastTime = performance.now();

  function getRuntimeHudMeta() {
    return {
      tcsEnabled: state.tcsEnabled,
      manualGear: !!(state.playerPhys && state.playerPhys.manualGear)
    };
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
      ghost.clearAll();
      if (needSceneReload || autoStart) {
        loadGarageScene();
        state.garageLoaded = true;
      } else if (state.garageLoaded && state.track) {
        rebuildPlayerVehicle();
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
      if (state.trackId === trackId) return;
      state.trackId = trackId;
      const tr = ApexGP.Tracks.get(trackId);
      state.selectedLaps = tr ? tr.raceLaps || 2 : 2;
      ghost.clearAll();
      if (state.garageLoaded) {
        loadGarageScene();
        hud.renderGarageOptions(state);
      }
      hud.renderTitleLobby(state);
    },
    onCycleTitleTrack() {
      const list = (ApexGP.Tracks && ApexGP.Tracks.list) || [];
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
      ghost.clearAll();
      if (state.garageLoaded && state.track) {
        rebuildPlayerVehicle();
        hud.renderGarageOptions(state);
        hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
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
      hud.renderGarageOptions(state);
    },
    onSelectMode(mode) {
      state.mode = mode;
      hud.renderGarageOptions(state);
      hud.renderTitleLobby(state);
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
      state.aiSimRoster[index][field] = value;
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
        difficulty: 'pro'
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
        extreme4: '익스트림 4파전 (최고 지능)',
        perf4: '퍼포먼스 4파전 (최고 지능)',
        std4: '스탠다드 4파전 (최고 지능)',
        same_styles: '현재 차량 그립 vs 드리프트 vs 혼합'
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
            ? '카메라: 자유 시점 (드래그: 360° 회전 · 휠: 확대/축소 · 더블클릭: 초기화)'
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
      startSession();
    },
    onReturnGarage() {
      returnToGarage();
    },
    onHudExit() {
      // Mouse click on HUD "차고" button -> direct exit to garage
      returnToGarage();
    },
    onOpenTimeAttackResult() {
      if (state.mode !== 'time_attack' || state.screen !== 'racing') return;
      if (state.taSessionLaps > 0 && state.playerPhys && state.playerPhys.bestLap !== null) {
        showTimeAttackBroadcastResult('manual');
      } else {
        openInRaceEscMenu('leaderboard');
      }
    },
    onShowTimeAttackFinish() {
      if (state.mode === 'time_attack' && state.taSessionLaps > 0 && state.playerPhys && state.playerPhys.bestLap !== null) {
        showTimeAttackBroadcastResult('manual');
      }
    },
    onCloseRecordsModal() {
      if (state.screen === 'racing' || state.screen === 'countdown') {
        startResumeCountdown();
      }
    },
    onDetailWidgetsChanged() {
      saveActiveDrivePrefs();
    },
    onSaveDriveDefaults() {
      const snap = collectCurrentDrivePrefs();
      try {
        localStorage.setItem(DRIVE_PREFS_KEY, JSON.stringify(snap));
        localStorage.setItem(DRIVE_USER_DEFAULT_KEY, JSON.stringify(snap));
      } catch (e) {}
    },
    onRestoreDriveDefaults(forceFactory) {
      if (forceFactory) {
        try {
          localStorage.removeItem(DRIVE_PREFS_KEY);
          localStorage.removeItem(DRIVE_USER_DEFAULT_KEY);
        } catch (e) {}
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
      } catch (e) {}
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
      } catch (e) {}
      saveActiveDrivePrefs();
      const lblMap = { off: '끄기', subtle: '은은하게', strong: '강하게' };
      if (state.screen !== 'garage' && state.screen !== 'title') {
        hud.showToast(`고속 바람·카메라 연출: ${lblMap[level]}`);
      }
    },
    onSelectResQuality(preset) {
      applyGraphicsQuality(preset, false);
    },
    onSelectLowSpec(enabled) {
      applyGraphicsQuality(enabled ? 'low' : 'native', false);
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
      } catch (e) {}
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
    onShowSimReport() {
      if (!isSpectatorBattleMode() || state.aiDrivers.length === 0) return;
      state.simReportShown = true;
      state.screen = 'finish';
      sound.silence();
      hud.showSimReport(buildSimReport());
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
    } catch (e) {}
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
    }
    if (persistActive) {
      saveActiveDrivePrefs();
      try {
        localStorage.setItem('apex_circuit_speed_fx_v1', state.speedFxLevel);
        localStorage.setItem('apex_circuit_ta_auto_result_v1', state.taAutoResult ? '1' : '0');
        localStorage.setItem(LOW_SPEC_STORAGE_KEY, state.lowSpecMode ? '1' : '0');
      } catch (e) {}
    }
  }

  function formatRenderStatsBadge() {
    if (!world || !world.getRenderStats) return '네이티브 100%';
    const st = world.getRenderStats();
    const cfg = RES_QUALITY_PRESETS[state.resQuality] || RES_QUALITY_PRESETS.native;
    return `${cfg.label} · ${st.width}×${st.height} · DPR ${st.pixelRatio.toFixed(2)} · AF${st.maxAnisotropy}x`;
  }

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
      } catch (e) {}
    }
  }

  function applyGraphicsQuality(preset, silent) {
    const key = RES_QUALITY_PRESETS[preset] ? preset : 'native';
    const cfg = RES_QUALITY_PRESETS[key];
    state.resQuality = key;
    state.lowSpecMode = !!cfg.lowSpec;
    if (world && world.setResolutionScale) world.setResolutionScale(cfg.scale);
    if (world && world.setLowSpecMode) world.setLowSpecMode(state.lowSpecMode);
    if (hud && hud.setLowSpecMode) hud.setLowSpecMode(state.lowSpecMode);
    if (state.playerPhys && world && world.playerCar && world.syncCarMesh) {
      world.syncCarMesh(
        world.playerCar,
        state.playerPhys,
        0.016,
        state.screen === 'garage' ? state.tuning : null
      );
    }
    try {
      localStorage.setItem(RES_QUALITY_STORAGE_KEY, key);
      localStorage.setItem(LOW_SPEC_STORAGE_KEY, state.lowSpecMode ? '1' : '0');
    } catch (e) {}
    saveActiveDrivePrefs();
    pushRenderStatsToBridge(fpsLastShown > 0 ? fpsLastShown : 0);
    if (!silent && state.screen !== 'garage' && state.screen !== 'title') {
      const st = world && world.getRenderStats ? world.getRenderStats() : null;
      const resTxt = st ? ` (${st.width}×${st.height})` : '';
      hud.showToast(`렌더 품질: ${cfg.label}${resTxt}`);
    }
  }

  window.ApexGraphicsControl = {
    setQuality(preset) {
      applyGraphicsQuality(preset, true);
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

  function enterGarage() {
    sound.unlock();
    if (!state.garageLoaded) {
      loadGarageScene();
      state.garageLoaded = true;
    }
    world.setGarageMode(true, state.playerPhys);
    state.screen = 'garage';
    hud.setScreen('garage');
    hud.renderGarageOptions(state);
    hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
  }

  function returnToTitle() {
    if (ApexGP.Records) ApexGP.Records.flushTelemetry();
    sound.silence();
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
    clearAI();
    state.screen = 'title';
    hud.renderTitleLobby(state);
    hud.setScreen('title');
  }

  function loadGarageScene() {
    state.track = ApexGP.Tracks.get(state.trackId);
    state.totalLaps = state.selectedLaps || state.track.raceLaps || TOTAL_RACE_LAPS;
    const garageCarRec = ApexGP.Records && ApexGP.Records.getCarTrackRecord(state.track.id, state.carId);
    state.savedBestLap = garageCarRec ? garageCarRec.bestLap : null;
    world.loadTrack(state.track);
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
    state.playerPhys.resetToGrid(0, 0);
    world.setPlayerCar(carDef, state.paintHex);
    world.syncCarMesh(world.playerCar, state.playerPhys, 0.016, null);
  }

  function clearAI() {
    state.aiDrivers = [];
    state.styleOptimizer = null;
    state.simSpeed = 1;
    world.setAICars([]);
  }

  function spawnAIRivals(totalGrid) {
    const playerDef = ApexGP.Cars.get(state.carId);
    const sameGroup = ApexGP.Cars.list.filter(
      (c) => c.group === playerDef.group && c.id !== state.carId
    );
    const fallback = ApexGP.Cars.list.filter((c) => c.id !== state.carId);
    const pool = sameGroup.length > 0 ? sameGroup : fallback;
    const rivalColors = ['#e11d48', '#f59e0b', '#10b981', '#3b82f6', '#a855f7', '#06b6d4', '#ec4899'];
    const gridTotal = Math.max(2, Math.min(8, totalGrid || state.raceGridSize || 4));
    const rivalCount = gridTotal - 1;
    const m = 1 / Math.max(state.track.totalLength, 100);
    const laneX = Math.min(2.6, Math.max(1.85, state.track.halfWidth - 2.6));
    const poleMeters = 14;
    const slotSpacing = 7.5;

    const aiRenderEntries = [];
    state.aiDrivers = [];
    const isOpen = !!state.track.isPointToPoint;
    for (let i = 0; i < rivalCount; i++) {
      const def = pool[i % pool.length];
      const color = rivalColors[i % rivalColors.length];
      const lane = i % 2 === 0 ? -laneX : laneX;
      const sOff = isOpen
        ? Math.min(0.08, (6 + (rivalCount - i) * slotSpacing) * m)
        : (((poleMeters - i * slotSpacing) * m) % 1 + 1) % 1;
      const optStyle = ApexGP.AI.resolveOptimalStyle ? ApexGP.AI.resolveOptimalStyle(def, state.track) : 'grip';
      const profile = ApexGP.AI.buildRaceProfile(state.raceDifficulty, i, rivalCount, optStyle);
      const aiTuning =
        state.raceDifficulty === 'pro'
          ? Object.assign({}, def.defaultTuning, { tire: optStyle === 'drift' ? 'drift' : 'track' })
          : def.defaultTuning;
      const phys = new ApexGP.Physics.CarPhysics(state.track, def, aiTuning);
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
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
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
    state.totalLaps = Math.max(
      1,
      Number(state.selectedLaps || state.track.raceLaps || TOTAL_RACE_LAPS)
    );
    state.simSpeed = 1;
    state.styleOptimizer = null;
    state.simReportShown = false;
    state.goBannerTimer = 0;
    state.ghostTimer = 0;

    const m = 1 / Math.max(state.track.totalLength, 100);
    const laneX = Math.min(2.6, Math.max(1.85, state.track.halfWidth - 2.6));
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
        const playerSOff = isOpen
          ? 0.004
          : (((14 - rivalCount * 7.5) * m) % 1 + 1) % 1;
        const playerLane = rivalCount % 2 === 0 ? -laneX : laneX;
        state.playerPhys.resetToGrid(playerSOff, playerLane);
        spawnAIRivals(totalGrid);
        state.totalCars = 1 + state.aiDrivers.length;
      } else {
        state.playerPhys.resetToGrid(isOpen ? 0.004 : (1 - 6 * m) % 1, 0);
        clearAI();
        state.totalCars = 1;
      }
    }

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
    const displayLapTime = isLapTrigger && comp.lapTime ? comp.lapTime : (p.bestLap || comp.lapTime || p.totalTime);
    const bestLapTime = p.bestLap || displayLapTime;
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
          totalTime: p.totalTime,
          bestLap: bestLapTime,
          lastLap: displayLapTime,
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
      lapNumber: isLapTrigger ? (comp.lapNumber || state.taSessionLaps) : null,
      lapsCompleted: state.taSessionLaps,
      displayTime: displayLapTime,
      totalTime: p.totalTime,
      bestLap: bestLapTime,
      topSpeedKmh: topSpd,
      trackBest: finEval ? finEval.trackBest : (latestRecRes && latestRecRes.trackBest),
      carBest: finEval ? finEval.carBest : (latestRecRes && latestRecRes.carBest),
      isNewTrackBest,
      isNewCarBest,
      grade: finEval ? finEval.grade : 'A',
      badges: finEval ? finEval.badges : [],
      canContinue: true,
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
      canShowTaResult: state.mode === 'time_attack' && state.taSessionLaps > 0 && !!(state.playerPhys && state.playerPhys.bestLap !== null)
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
    const p = state.playerPhys;
    const isMoving = !!(p && Math.hypot(p.vLong || 0, p.vLat || 0) > 1.5);
    state.resumeCountdown = isMoving;
    state.screen = 'countdown';
    state.countdownTimer = 2.1; // 3 -> 2 -> 1 -> GO!
    state.goBannerTimer = 0;
    accumulator = 0;
    hud.hideLapBanner();
    hud.setScreen('racing');
    hud.showCountdown('3');
  }

  function handleRaceExitRequest() {
    if (
      state.screen === 'racing' &&
      state.mode === 'time_attack' &&
      state.taSessionLaps > 0 &&
      state.playerPhys &&
      state.playerPhys.bestLap !== null &&
      state.taLastShownLap < state.taSessionLaps
    ) {
      showTimeAttackBroadcastResult('session_end');
      return;
    }
    returnToGarage();
  }

  function returnToGarage() {
    if (ApexGP.Records) ApexGP.Records.flushTelemetry();
    sound.silence();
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

    // Time Attack: live checkpoint split comparison vs previous session / track best
    const playerDef = ApexGP.Cars.get(state.carId);
    const hasDelta = p.liveDelta !== null && p.liveDelta !== undefined;
    const deltaTxt = hasDelta
      ? `${p.liveDelta <= 0 ? '-' : '+'}${Math.abs(p.liveDelta).toFixed(2)}s`
      : '기준 측정중';
    const deltaState = !hasDelta ? 'neutral' : p.liveDelta <= 0 ? 'ahead' : 'behind';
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
          gapSec: hasDelta ? p.liveDelta : null,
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
    keys[e.code] = true;
    sound.unlock();

    if (e.code === 'Space') {
      e.preventDefault();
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
      if (hud.isRecordsModalOpen && hud.isRecordsModalOpen()) {
        // Esc again inside ESC menu -> closes menu and resumes driving (3-2-1 countdown if racing)
        hud.closeRecordsModal(false);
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
      if (state.screen === 'racing' || state.screen === 'countdown') {
        // Open unified ESC menu defaulting to [차량 프로필] (works during 3·2·1 countdown too!)
        openInRaceEscMenu('profile');
      } else if (state.screen === 'finish' && state.mode === 'time_attack') {
        // On Time Attack finish screen, Esc resumes driving (3-2-1); exiting to garage is mouse-click only!
        startResumeCountdown();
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
      const nextVis = !world.showRacingLine;
      world.setRacingLineVisible(nextVis);
      saveActiveDrivePrefs();
      hud.showToast(nextVis ? '레이싱 라인: 켜짐' : '레이싱 라인: 꺼짐');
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
        state.playerPhys.manualGear = false;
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

  function stepFixed(dt) {
    if (state.screen === 'countdown') {
      if (state.resumeCountdown) {
        // Mid-drive resume 3-2-1: freeze car in place while preserving speed, gear & trajectory
        return;
      }
      // Standstill grid start: 2-step Launch Control staging while holding car stationary
      const inp = readInput();
      state.playerPhys.stepLaunchCountdown(dt, inp);
      return;
    }

    if (state.screen !== 'racing') return;

    if (state.ghostTimer > 0) {
      state.ghostTimer = Math.max(0, state.ghostTimer - dt);
    }

    if (state.mode === 'ai_style_battle' && state.aiDrivers.length > 0) {
      const battleCars = state.aiDrivers.map((a) => a.phys);
      const isFast = (state.simSpeed || 1) >= 4;
      let allFinished = true;
      for (let i = 0; i < state.aiDrivers.length; i++) {
        const ai = state.aiDrivers[i];
        if (!ai.phys.raceFinished) {
          const aiInp = ai.computeInput(battleCars, dt);
          const aiComp = ai.phys.step(dt, aiInp, true, isFast);
          if (aiComp && aiComp.lapNumber >= state.totalLaps) {
            ai.phys.raceFinished = true;
            ai.phys.finishTime = ai.phys.totalTime;
          } else {
            if (aiComp && state.track.isPointToPoint) {
              ai.phys.repositionForNextStage(0.004, ai.preferredLane);
            }
            allFinished = false;
          }
        }
      }
      if (state.aiSimCollision && state.ghostTimer <= 0) {
        ApexGP.Physics.resolveCarCollisions(battleCars);
      }
      if (allFinished && !state.simReportShown) {
        state.simReportShown = true;
        state.screen = 'finish';
        sound.silence();
        hud.showSimReport(buildSimReport());
      }
      return;
    }

    const inp = readInput();
    const prevBestLap = state.playerPhys.bestLap !== null ? state.playerPhys.bestLap : state.savedBestLap;
    const completed = state.playerPhys.step(dt, inp, true);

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
      ghost.record(state.playerPhys.lapTime, state.playerPhys);
    }

    if (completed) {
      const isModded = !!(ApexGP.isPhysicsModded && ApexGP.isPhysicsModded(state.carId));
      if (!isModded) {
        ghost.commitLap(completed.isNewBest);
      }
      const isGlobalBest =
        !isModded && ApexGP.AI.saveBestLapTime
          ? ApexGP.AI.saveBestLapTime(state.track.id, completed.lapTime)
          : false;
      if (!isModded && ApexGP.AI.saveBestSplitTable && state.playerPhys.bestSplitTable) {
        ApexGP.AI.saveBestSplitTable(state.track.id, state.playerPhys.bestSplitTable, isGlobalBest);
      }

      const setupSnap = Object.assign({}, state.tuning, {
        manualGear: !!state.playerPhys.manualGear,
        tcsEnabled: !!state.playerPhys.tcsEnabled
      });
      const recRes = ApexGP.Records
        ? ApexGP.Records.recordLapCompletion({
            trackId: state.track.id,
            carId: state.carId,
            mode: state.mode,
            lapTime: completed.lapTime,
            sectors: completed.sectors,
            topSpeedKmh: completed.topSpeedKmh,
            wallHits: completed.wallHits,
            carHits: completed.carHits,
            offTrackSec: completed.offTrackSec,
            recovered: completed.recovered,
            tuningChanged: completed.tuningChanged,
            modded: isModded,
            setup: setupSnap,
            splitTable: completed.splitTable
          })
        : null;

      if (recRes && recRes.carBest !== null) {
        state.savedBestLap = recRes.carBest;
      } else if (isGlobalBest) {
        state.savedBestLap = completed.lapTime;
      }

      const isNewCarBest = recRes ? !!recRes.isNewCarBest : !!completed.isNewBest;
      const isNewTrackBest = recRes ? !!recRes.isNewTrackBest : !!isGlobalBest;
      const isRaceFinish = state.mode === 'race' && completed.lapNumber >= state.totalLaps;
      sound.playLapChime(isNewCarBest || completed.isNewBest, isRaceFinish);
      hud.showLapBanner({
        lapNumber: completed.lapNumber,
        totalLaps: state.mode === 'race' ? state.totalLaps : null,
        lapTime: completed.lapTime,
        isNewBest: isNewCarBest || completed.isNewBest,
        isNewCarBest,
        isNewTrackBest,
        bestLap: state.savedBestLap || state.playerPhys.bestLap,
        prevBest: prevBestLap,
        isFinish: isRaceFinish
      });

      if (isRaceFinish) {
        state.playerPhys.raceFinished = true;
        state.playerPhys.collisionGhostTimer = 0;
        state.playerPhys.finishTime = state.playerPhys.totalTime;
        state.screen = 'finish';
        sound.silence();
        const pos = computePosition();
        const carDef = ApexGP.Cars.get(state.carId);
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
              wallHits: state.playerPhys.sessionWallHits || 0,
              carHits: state.playerPhys.sessionCarHits || 0,
              optimalDriftSec: state.playerPhys.sessionOptimalDriftSec || 0,
              maxDriftSec: state.playerPhys.sessionMaxDriftSec || 0,
              topSpeedKmh: state.playerPhys.sessionMaxSpeedKmh || completed.topSpeedKmh || 0,
              launchSuccess: !!state.playerPhys.sessionLaunchSuccess,
              isNewCarBest,
              isNewTrackBest
            })
          : null;

        hud.showFinish({
          mode: 'race',
          trackId: state.track.id,
          trackName: state.track.name,
          carId: state.carId,
          carName: carDef ? carDef.name : state.carId,
          position: pos,
          totalCars: state.totalCars,
          difficulty: state.raceDifficulty,
          totalTime: state.playerPhys.totalTime,
          bestLap: state.playerPhys.bestLap,
          topSpeedKmh: state.playerPhys.sessionMaxSpeedKmh || completed.topSpeedKmh || 0,
          trackBest: finEval ? finEval.trackBest : (recRes && recRes.trackBest),
          carBest: finEval ? finEval.carBest : (recRes && recRes.carBest),
          isNewTrackBest,
          isNewCarBest,
          grade: finEval ? finEval.grade : 'A',
          badges: finEval ? finEval.badges : []
        });
      } else {
        const carDef = ApexGP.Cars.get(state.carId);
        const cName = carDef ? carDef.name : '';
        if (state.mode === 'time_attack') {
          state.taSessionLaps += 1;
          if (isNewCarBest) state.taSessionNewCarBest = true;
          if (isNewTrackBest) state.taSessionNewTrackBest = true;
          state.taLastCompletedLap = completed;
          if (state.track.isPointToPoint) {
            state.taPendingP2PReposition = true;
          }
          if (state.taAutoResult || state.track.isPointToPoint) {
            showTimeAttackBroadcastResult('lap', completed, recRes);
          } else {
            hud.showLapBanner({
              lapNumber: completed.lapNumber,
              totalLaps: null,
              lapTime: completed.lapTime,
              isNewBest: isNewCarBest || completed.isNewBest,
              isNewCarBest,
              isNewTrackBest,
              bestLap: state.savedBestLap || state.playerPhys.bestLap,
              prevBest: prevBestLap,
              isFinish: false,
              showResultBtn: true
            });
            const msg = isNewTrackBest
              ? `👑 서킷 전체 1위 갱신! ${ApexGP.HUD.formatTime(completed.lapTime)}`
              : isNewCarBest
                ? `🏆 ${cName} 차량 신기록! ${ApexGP.HUD.formatTime(completed.lapTime)}`
                : `LAP ${completed.lapNumber}: ${ApexGP.HUD.formatTime(completed.lapTime)}`;
            hud.showToast(msg, 3.0);
          }
        } else {
          const msg = isNewTrackBest
            ? `👑 서킷 전체 1위 갱신! ${ApexGP.HUD.formatTime(completed.lapTime)}`
            : isNewCarBest
              ? `🏆 ${cName} 차량 신기록! ${ApexGP.HUD.formatTime(completed.lapTime)}`
              : `LAP ${completed.lapNumber}: ${ApexGP.HUD.formatTime(completed.lapTime)}`;
          hud.showToast(msg, 3.0);
          if (state.track.isPointToPoint) {
            state.playerPhys.repositionForNextStage(0.004, 0);
          }
        }
      }
    }

    // Step AI rivals
    if (state.mode === 'race' && state.aiDrivers.length > 0) {
      const allCars = [state.playerPhys].concat(state.aiDrivers.map((a) => a.phys));
      for (let i = 0; i < state.aiDrivers.length; i++) {
        const ai = state.aiDrivers[i];
        if (ai.phys.raceFinished) continue;
        const aiInp = ai.computeInput(allCars, dt);
        const aiCompleted = ai.phys.step(dt, aiInp, true);
        if (aiCompleted && aiCompleted.lapNumber >= state.totalLaps) {
          ai.phys.raceFinished = true;
          ai.phys.finishTime = ai.phys.totalTime;
        } else if (aiCompleted && state.track.isPointToPoint) {
          ai.phys.repositionForNextStage(0.004, ai.preferredLane);
        }
      }
      if (state.ghostTimer <= 0) {
        ApexGP.Physics.resolveCarCollisions(allCars);
      }
    }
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
    } catch (e) {}
    if (syncChannel) {
      try { syncChannel.postMessage(payload); } catch (e) {}
    }
  }

  function applyIncomingStudioSync(kind, optCarId, silent) {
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
          state.paintHex = curCar.defaultColor;
          world.setPlayerCar(curCar, state.paintHex);
          world.syncCarMesh(world.playerCar, state.playerPhys, 0.016, null);
        }
      } else if (kind === 'all' || kind === 'cars' || kind === 'apex_circuit_live_cars_v1') {
        const curCar = ApexGP.Cars.get(state.carId);
        if (curCar) state.paintHex = curCar.defaultColor;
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
      } catch (err) {}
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
    } catch (e) {}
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
      hud.showToast('전체 조감 카메라 배율: 1.0× (초기화)', 1.5);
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
    } else {
      return;
    }
    garagePointerId = e.pointerId;
    garageLastX = e.clientX;
    garageLastY = e.clientY;
    cameraDragMovedPx = 0;
    canvas.classList.add('orbit-dragging');
    if (cameraDragMode === 'garage' && world.setGarageDragging) world.setGarageDragging(true);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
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
  let lastMobileRenderAt = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    if (window.APEX_MOBILE) {
      if (lastMobileRenderAt > 0 && (now - lastMobileRenderAt) < (MOBILE_FRAME_MS - 0.75)) {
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
      hud.updateSpeedFx(frameDt, null, false, 0);
      return;
    }

    window.ApexMobileOptions = {
      tcsEnabled: !!state.tcsEnabled,
      showRacingLine: !!(world && world.showRacingLine)
    };
    const mobileMenuPaused = !!(
      window.ApexTouchInput &&
      typeof window.ApexTouchInput.isInRaceMenuOpen === 'function' &&
      window.ApexTouchInput.isInRaceMenuOpen()
    );
    const recordsModalPaused = !!(hud.isRecordsModalOpen && hud.isRecordsModalOpen()) || mobileMenuPaused || !!hud.hudEditMode;

    if (state.screen === 'countdown' && !recordsModalPaused) {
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
    } else if (state.goBannerTimer > 0 && !recordsModalPaused) {
      state.goBannerTimer = Math.max(0, state.goBannerTimer - frameDt);
      if (state.goBannerTimer <= 0 || state.screen !== 'racing') {
        state.goBannerTimer = 0;
        hud.showCountdown(null);
      }
    }

    const isBattleNow = isSpectatorBattleMode() && state.aiDrivers.length > 0;
    const speedMult =
      state.screen === 'racing' && isBattleNow ? Math.max(1, Math.min(40, state.simSpeed || 1)) : 1;
    if ((state.screen === 'racing' || state.screen === 'countdown') && !recordsModalPaused) {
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
      const activeFx = !isBattle && state.screen === 'racing' ? { id: 'player' } : null;
      const isFast = isBattle && (state.simSpeed || 1) >= 4;
      if (!isBattle) {
        world.syncCarMesh(world.playerCar, state.playerPhys, frameDt, activeFx);
      }

      for (let i = 0; i < state.aiDrivers.length; i++) {
        world.syncCarMesh(
          world.aiCars[i],
          state.aiDrivers[i].phys,
          frameDt,
          state.screen === 'racing' && !isFast ? { id: 'ai_' + i } : null
        );
      }

      const focusIdx = typeof state.spectatorTarget === 'number' ? state.spectatorTarget : 0;
      const focusPhys = isBattle
        ? (state.aiDrivers[focusIdx] || state.aiDrivers[0]).phys
        : state.playerPhys;

      let ghostSample = null;
      if (state.mode === 'time_attack' && state.screen === 'racing') {
        ghostSample = ghost.sampleAt(state.playerPhys.lapTime);
      }
      world.updateGhost(ghostSample);

      if (isBattle && state.spectatorTarget === 'overview') {
        world.updateOverviewCamera(frameDt, state.aiDrivers.map((a) => a.phys));
      } else {
        world.updateRaceCamera(frameDt, focusPhys, !!keys['KeyV'] && !isBattle);
      }

      const fxScaleNow = world.getSpeedFxScale ? world.getSpeedFxScale() : 1.0;
      const showSpeedFx =
        state.screen === 'racing' &&
        !isFast &&
        !isFreeCamActive() &&
        !(isBattle && state.spectatorTarget === 'overview');
      hud.updateSpeedFx(frameDt, focusPhys, showSpeedFx, fxScaleNow);

      if (
        state.screen === 'racing' &&
        !isBattle &&
        !recordsModalPaused &&
        ApexGP.Records &&
        state.playerPhys
      ) {
        ApexGP.Records.addLiveTelemetry(state.carId, frameDt, state.playerPhys);
      }

      if (isFast || recordsModalPaused || (state.screen === 'countdown' && state.resumeCountdown)) {
        sound.silence();
      } else {
        sound.update(
          focusPhys,
          state.screen === 'racing' || state.screen === 'countdown',
          { fxScale: fxScaleNow, cameraMode: world.cameraMode }
        );
      }

      if (!cachedStandings || (now - cachedStandingsStamp) >= 100 || state.screen !== 'racing') {
        cachedStandings = computeStandings();
        cachedStandingsStamp = now;
      }
      let derivedPos = 1;
      if (state.mode === 'race' && state.aiDrivers.length > 0) {
        if (cachedStandings && cachedStandings.rows) {
          const playerRow = cachedStandings.rows.find((r) => r.isPlayer);
          derivedPos = playerRow ? playerRow.rank : computePosition();
        } else {
          derivedPos = computePosition();
        }
      }
      state.position = derivedPos;
      hud.updateInRace(frameDt, {
        track: state.track,
        mode: state.mode,
        raceDifficulty: state.raceDifficulty,
        position: state.position,
        totalCars: state.totalCars,
        totalLaps: state.totalLaps,
        playerPhys: focusPhys,
        savedBestLap: state.savedBestLap,
        aiDrivers: state.aiDrivers,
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
    qMode === 'ai_style_battle'
  ) {
    state.mode = qMode;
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
      state.lowSpecMode = !!RES_QUALITY_PRESETS[rawQ].lowSpec;
    } else if (rawLow === '1' || rawLow === '0') {
      state.lowSpecMode = rawLow === '1';
      state.resQuality = state.lowSpecMode ? 'low' : 'native';
    } else {
      state.lowSpecMode = _bootLowSpecOverride;
      state.resQuality = _bootResQualityOverride;
    }
  } catch (e) {
    state.lowSpecMode = _bootLowSpecOverride;
    state.resQuality = _bootResQualityOverride;
  }
  const _bootCfg = RES_QUALITY_PRESETS[state.resQuality] || RES_QUALITY_PRESETS.native;
  if (world.setResolutionScale) world.setResolutionScale(_bootCfg.scale);
  if (world.setLowSpecMode) world.setLowSpecMode(state.lowSpecMode);
  if (hud.setLowSpecMode) hud.setLowSpecMode(state.lowSpecMode);
  pushRenderStatsToBridge(0);
  window.addEventListener('resize', () => {
    setTimeout(() => pushRenderStatsToBridge(fpsLastShown > 0 ? fpsLastShown : 0), 80);
  });
  world.setSpeedFxLevel(state.speedFxLevel);
  hud.syncSpeedFxButtons(state.speedFxLevel);
  hud.syncAiSimCollision(state.aiSimCollision);
  if (urlParams.get('autostart') === '1') {
    loadGarageScene();
    state.garageLoaded = true;
    hud.renderGarageOptions(state);
    hud.syncTuningControls(state.carId, state.tuning, getRuntimeHudMeta());
    startSession(true);
  } else {
    hud.renderTitleLobby(state);
    hud.setScreen('title');
  }
  publishGameSyncState('boot');
  requestAnimationFrame(loop);
})();

window.addEventListener('beforeunload', function () { if (window.ApexGP && window.ApexGP.Records) window.ApexGP.Records.flushTelemetry(); });
document.addEventListener('visibilitychange', function () {
  if (document.hidden && window.ApexGP && window.ApexGP.Records) {
    window.ApexGP.Records.flushTelemetry();
  }
});
