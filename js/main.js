(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const FIXED_DT = 1 / 120;
  const TOTAL_RACE_LAPS = 3;

  const canvas = document.getElementById('game-canvas');
  const world = new ApexGP.Renderer.WorldRenderer(canvas);
  const sound = new ApexGP.Audio.SoundEngine();
  const ghost = new ApexGP.AI.GhostRecorder();

  const initialCar = ApexGP.Cars.get('gtr');
  const state = {
    screen: 'garage', // 'garage' | 'countdown' | 'racing' | 'pit' | 'finish'
    trackId: 'apex_gp',
    carId: initialCar.id,
    garageTab: 'cars',
    groupFilter: 'all',
    inductionFilter: 'all',
    paintHex: initialCar.defaultColor,
    garageRevHold: false,
    garageAudioTimer: 0,
    tcsEnabled: true,
    mode: 'time_attack', // 'time_attack' | 'race' | 'ai_drift_battle' | 'ai_style_battle'
    spectatorTarget: 'overview', // 0 | 1 | 2 | 3 | 'overview'
    simSpeed: 1,
    styleOptimizer: null,
    tuning: ApexGP.Cars.getTuning(initialCar.id),
    track: null,
    playerPhys: null,
    aiDrivers: [],
    savedBestLap: null,
    countdownTimer: 0,
    position: 1,
    totalCars: 1,
    totalLaps: TOTAL_RACE_LAPS
  };

  // Input state
  const keys = Object.create(null);
  let accumulator = 0;
  let lastTime = performance.now();

  const hud = new ApexGP.HUD.HUDController({
    onSelectTrack(trackId) {
      if (state.trackId === trackId) return;
      state.trackId = trackId;
      ghost.clearAll();
      loadGarageScene();
      hud.renderGarageOptions(state);
    },
    onSelectCar(carId) {
      state.carId = carId;
      const carDef = ApexGP.Cars.get(carId);
      sound.setCarProfile(carDef);
      state.paintHex = carDef.defaultColor;
      state.tuning = ApexGP.Cars.getTuning(carId);
      ghost.clearAll();
      rebuildPlayerVehicle();
      hud.renderGarageOptions(state);
      hud.syncTuningControls(state.carId, state.tuning);
    },
    onSelectGroupFilter(group) {
      state.groupFilter = group || 'all';
      hud.renderGarageOptions(state);
    },
    onSelectInductionFilter(ind) {
      state.inductionFilter = ind || 'all';
      hud.renderGarageOptions(state);
    },
    onSelectGarageTab(tabId) {
      state.garageTab = tabId || 'cars';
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
    onSelectPaint(hex) {
      state.paintHex = hex;
      world.setPlayerCar(ApexGP.Cars.get(state.carId), state.paintHex);
      hud.renderGarageOptions(state);
    },
    onSelectMode(mode) {
      state.mode = mode;
      hud.renderGarageOptions(state);
    },
    onTuningChange(key, value) {
      state.tuning[key] = value;
      ApexGP.Cars.saveTuning(state.carId, state.tuning);
      if (state.playerPhys) {
        state.playerPhys.setTuning(state.tuning);
      }
      hud.syncTuningControls(state.carId, state.tuning);
    },
    onSelectPreset(presetId) {
      const preset = ApexGP.Cars.presets[presetId];
      if (!preset) return;
      const carDef = ApexGP.Cars.get(state.carId);
      state.tuning = preset.apply(carDef);
      ApexGP.Cars.saveTuning(state.carId, state.tuning);
      if (state.playerPhys) {
        state.playerPhys.setTuning(state.tuning);
      }
      hud.syncTuningControls(state.carId, state.tuning);
      if (state.screen === 'racing' || state.screen === 'pit') {
        hud.showToast(`셋업 적용: ${preset.label}`);
      }
    },
    onStartRace() {
      sound.unlock();
      startSession();
    },
    onClosePit() {
      if (state.screen === 'pit') {
        if (document.activeElement && document.activeElement.blur) {
          document.activeElement.blur();
        }
        state.screen = 'racing';
        hud.setScreen('racing');
        hud.showToast('셋업이 적용되었습니다');
      }
    },
    onRetryRace() {
      sound.unlock();
      startSession();
    },
    onReturnGarage() {
      returnToGarage();
    },
    onToggleMute() {
      sound.unlock();
      const muted = sound.toggleMute();
      hud.syncAudioControls(sound.getVolume(), muted);
      if (state.screen !== 'garage') {
        hud.showToast(muted ? '사운드: 음소거' : '사운드: 켜짐');
      }
    },
    onVolumeChange(vol) {
      sound.unlock();
      sound.setVolume(vol);
      hud.syncAudioControls(sound.getVolume(), sound.muted);
    },
    onToggleTcs() {
      state.tcsEnabled = !state.tcsEnabled;
      if (state.playerPhys) {
        state.playerPhys.tcsEnabled = state.tcsEnabled;
      }
      if (state.screen !== 'garage') {
        hud.showToast(
          state.tcsEnabled ? 'TCS 차체 자세제어: 켜짐 (V)' : 'TCS 차체 자세제어: 꺼짐 (V)'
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
      state.simSpeed = Math.max(1, Math.min(50, Math.round(Number(spd) || 1)));
      if (state.simSpeed > 1) sound.silence();
      hud.showToast(`시뮬레이션 속도: ${state.simSpeed}× 배속`, 1.6);
    },
    onRestartStyleOpt() {
      if (state.mode !== 'ai_style_battle') return;
      startStyleOptimization();
      state.screen = 'racing';
      hud.setScreen('racing');
      hud.showCountdown(null);
      hud.showToast('⚡ 40× 베스트랩 탐색 재시작', 2.0);
    },
    onSkipToStyleBattle() {
      if (state.mode !== 'ai_style_battle' || !state.styleOptimizer) return;
      if (state.styleOptimizer.phase === 'optimizing') {
        state.styleOptimizer.evaluateRound(state.aiDrivers);
        launchOptimizedStyleBattle();
      }
    }
  });

  function isSpectatorBattleMode() {
    return state.mode === 'ai_drift_battle' || state.mode === 'ai_style_battle';
  }

  function loadGarageScene() {
    state.track = ApexGP.Tracks.get(state.trackId);
    state.savedBestLap = ApexGP.AI.loadBestLapTime(state.track.id);
    world.loadTrack(state.track);
    rebuildPlayerVehicle();
    clearAI();
  }

  function rebuildPlayerVehicle() {
    const carDef = ApexGP.Cars.get(state.carId);
    sound.setCarProfile(carDef);
    state.playerPhys = new ApexGP.Physics.CarPhysics(state.track, carDef, state.tuning);
    state.playerPhys.tcsEnabled = state.tcsEnabled;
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

  function spawnAIRivals() {
    const playerDef = ApexGP.Cars.get(state.carId);
    const sameGroup = ApexGP.Cars.list.filter(
      (c) => c.group === playerDef.group && c.id !== state.carId
    );
    const fallback = ApexGP.Cars.list.filter((c) => c.id !== state.carId);
    const pool = sameGroup.length >= 3 ? sameGroup : fallback;
    const rivalColors = ['#e11d48', '#f59e0b', '#10b981'];
    const paces = [0.96, 0.91, 0.87];
    const m = 1 / Math.max(state.track.totalLength, 100);
    const laneX = Math.min(2.6, Math.max(1.85, state.track.halfWidth - 2.6));
    const lanes = [-laneX, laneX, -laneX];
    const sOffs = [20 * m, 11 * m, 2 * m];

    const aiRenderEntries = [];
    state.aiDrivers = [0, 1, 2].map((i) => {
      const def = pool[i % pool.length];
      const color = rivalColors[i];
      const phys = new ApexGP.Physics.CarPhysics(state.track, def, def.defaultTuning);
      phys.resetToGrid(sOffs[i], lanes[i]);
      aiRenderEntries.push({ carDef: def, color });
      return new ApexGP.AI.AIDriver(def.name, phys, paces[i], lanes[i]);
    });
    world.setAICars(aiRenderEntries);
  }

  function spawnAIDriftBattle() {
    const carDef = ApexGP.Cars.get(state.carId);
    const logics = [
      ApexGP.Physics.DRIFT_LOGICS.apex_bite,
      ApexGP.Physics.DRIFT_LOGICS.torque_vector,
      ApexGP.Physics.DRIFT_LOGICS.rear_lock
    ];
    const m = 1 / Math.max(state.track.totalLength, 100);
    const laneX = Math.min(2.4, Math.max(1.75, state.track.halfWidth - 2.6));
    const lanes = [-laneX, laneX, 0];
    const sOffs = [10 * m, 5 * m, 0];

    const aiRenderEntries = [];
    state.aiDrivers = logics.map((logic, i) => {
      const phys = new ApexGP.Physics.CarPhysics(state.track, carDef, state.tuning);
      phys.tcsEnabled = true;
      phys.driftLogic = logic.id;
      phys.resetToGrid(sOffs[i], lanes[i]);
      aiRenderEntries.push({ carDef, color: logic.color });
      return new ApexGP.AI.AIDriver(logic.label, phys, 0.98, lanes[i], {
        useDrift: true,
        logicId: logic.id,
        color: logic.color,
        label: logic.label
      });
    });
    world.setAICars(aiRenderEntries);
  }

  function startStyleOptimization() {
    const carDef = ApexGP.Cars.get(state.carId);
    state.styleOptimizer = new ApexGP.AI.StyleBattleOptimizer(state.track, carDef, state.tuning, {
      totalRounds: 5
    });
    const roundData = state.styleOptimizer.startNextRound();
    state.aiDrivers = roundData.drivers;
    world.setAICars(roundData.renderEntries);
    world.skidmarks.clear();
    world.smoke.clear();
    state.simSpeed = 40;
    state.spectatorTarget = 'overview';
    state.totalCars = state.aiDrivers.length;
    accumulator = 0;
  }

  function launchOptimizedStyleBattle() {
    if (!state.styleOptimizer) return;
    const battleData = state.styleOptimizer.createFinalBattleDrivers();
    state.aiDrivers = battleData.drivers;
    world.skidmarks.clear();
    world.smoke.clear();
    state.simSpeed = 1;
    state.spectatorTarget = 'overview';
    state.totalCars = state.aiDrivers.length;
    accumulator = 0;

    const sum = state.styleOptimizer.getSummary(1);
    const gStr =
      sum.gripBest && sum.gripBest.lapTime !== null
        ? ApexGP.HUD.formatTime(sum.gripBest.lapTime)
        : '--';
    const dStr =
      sum.driftBest && sum.driftBest.lapTime !== null
        ? ApexGP.HUD.formatTime(sum.driftBest.lapTime)
        : '--';
    const winTxt =
      sum.winner === 'grip'
        ? `그립 ${Math.abs(sum.deltaSec || 0).toFixed(3)}s 우세`
        : sum.winner === 'drift'
          ? `드리프트 ${Math.abs(sum.deltaSec || 0).toFixed(3)}s 우세`
          : '결승 시작';
    hud.showToast(`🏆 탐색 완료 · 그립 ${gStr} vs 드리프트 ${dStr} (${winTxt})`, 3.6);
  }

  function startSession(fastCountdown) {
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
    world.skidmarks.clear();
    world.smoke.clear();
    ghost.resetCurrentLap();

    const carDef = ApexGP.Cars.get(state.carId);
    sound.setCarProfile(carDef);
    state.playerPhys = new ApexGP.Physics.CarPhysics(state.track, carDef, state.tuning);
    state.playerPhys.tcsEnabled = state.tcsEnabled;
    state.savedBestLap = ApexGP.AI.loadBestLapTime(state.track.id);
    state.simSpeed = 1;
    state.styleOptimizer = null;

    const m = 1 / Math.max(state.track.totalLength, 100);
    const laneX = Math.min(2.6, Math.max(1.85, state.track.halfWidth - 2.6));
    if (state.mode === 'ai_style_battle') {
      state.playerPhys.resetToGrid(0.95, 0);
      if (world.playerCar && world.playerCar.root) {
        world.playerCar.root.visible = false;
      }
      startStyleOptimization();
    } else if (state.mode === 'ai_drift_battle') {
      state.playerPhys.resetToGrid(0.95, 0);
      if (world.playerCar && world.playerCar.root) {
        world.playerCar.root.visible = false;
      }
      spawnAIDriftBattle();
      state.spectatorTarget = 'overview';
      state.totalCars = state.aiDrivers.length;
    } else {
      if (world.playerCar && world.playerCar.root) {
        world.playerCar.root.visible = true;
      }
      if (state.mode === 'race') {
        state.playerPhys.resetToGrid((1 - 7 * m) % 1, laneX);
        spawnAIRivals();
        state.totalCars = 1 + state.aiDrivers.length;
      } else {
        state.playerPhys.resetToGrid((1 - 6 * m) % 1, 0);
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
      hud.setScreen('racing');
      hud.showCountdown(null);
      hud.showToast('⚡ 40× 베스트랩 탐색 시작 (R1/5)', 2.4);
    } else {
      state.screen = 'countdown';
      state.countdownTimer = fastCountdown ? 0.45 : 2.1;
      hud.setScreen('racing');
      hud.showCountdown(fastCountdown ? '1' : '3');
    }
  }

  function returnToGarage() {
    sound.silence();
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
    world.syncCarMesh(world.playerCar, state.playerPhys, 0.016, null);
    hud.renderGarageOptions(state);
    hud.syncTuningControls(state.carId, state.tuning);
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

  function computePosition() {
    if (state.mode !== 'race' || state.aiDrivers.length === 0) return 1;
    const pProg = state.playerPhys.totalProgress;
    let rank = 1;
    for (let i = 0; i < state.aiDrivers.length; i++) {
      if (state.aiDrivers[i].phys.totalProgress > pProg) {
        rank++;
      }
    }
    return rank;
  }

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    sound.unlock();

    if (e.code === 'Space' && state.screen !== 'garage') {
      e.preventDefault();
    }
    if (e.repeat) return;

    if (e.code === 'KeyT') {
      if (state.screen === 'racing') {
        state.screen = 'pit';
        sound.silence();
        hud.syncTuningControls(state.carId, state.tuning);
        hud.setScreen('pit');
      } else if (state.screen === 'pit') {
        if (document.activeElement && document.activeElement.blur) {
          document.activeElement.blur();
        }
        state.screen = 'racing';
        hud.setScreen('racing');
        hud.showToast('셋업이 적용되었습니다');
      }
    } else if (e.code === 'Escape') {
      if (state.screen === 'pit') {
        state.screen = 'racing';
        hud.setScreen('racing');
      } else if (state.screen === 'racing' || state.screen === 'countdown' || state.screen === 'finish') {
        returnToGarage();
      }
    } else if (e.code === 'KeyC' && state.screen !== 'garage') {
      const camInfo = world.cycleCamera();
      hud.showToast(`카메라: ${camInfo.name}`);
    } else if (e.code === 'KeyL' && state.screen !== 'garage') {
      const nextVis = !world.showRacingLine;
      world.setRacingLineVisible(nextVis);
      hud.showToast(nextVis ? '레이싱 라인: 켜짐' : '레이싱 라인: 꺼짐');
    } else if (e.code === 'KeyR' && state.screen === 'racing') {
      state.playerPhys.recoverToTrack();
      hud.showToast('트랙 중앙으로 복귀');
    } else if (e.code === 'KeyM') {
      const muted = sound.toggleMute();
      hud.syncAudioControls(sound.getVolume(), muted);
      if (state.screen !== 'garage') {
        hud.showToast(muted ? '사운드: 음소거' : '사운드: 켜짐');
      }
    } else if (e.code === 'KeyG' && state.screen === 'racing') {
      state.playerPhys.manualGear = !state.playerPhys.manualGear;
      state.playerPhys.autoOverrideTimer = 0;
      hud.showToast(
        state.playerPhys.manualGear ? '변속: 수동 (MT · Q/E)' : '변속: 자동 (AT · Q/E 임시수동)'
      );
    } else if (e.code === 'KeyV' && state.screen === 'racing') {
      state.tcsEnabled = !state.tcsEnabled;
      state.playerPhys.tcsEnabled = state.tcsEnabled;
      hud.showToast(
        state.tcsEnabled ? 'TCS 차체 자세제어: 켜짐 (V)' : 'TCS 차체 자세제어: 꺼짐 (V)'
      );
    } else if (e.code === 'KeyE' && state.screen === 'racing') {
      state.playerPhys.shiftUp();
    } else if (e.code === 'KeyQ' && state.screen === 'racing') {
      state.playerPhys.shiftDown();
    } else if (isSpectatorBattleMode() && state.screen !== 'garage') {
      if (e.code === 'Digit1') hud.cb.onSelectSpectatorTarget(0);
      else if (e.code === 'Digit2') hud.cb.onSelectSpectatorTarget(1);
      else if (e.code === 'Digit3') hud.cb.onSelectSpectatorTarget(2);
      else if (e.code === 'Digit4') {
        hud.cb.onSelectSpectatorTarget(state.mode === 'ai_style_battle' ? 3 : 'overview');
      } else if (e.code === 'Digit5' && state.mode === 'ai_style_battle') {
        hud.cb.onSelectSpectatorTarget('overview');
      }
    }
  });

  canvas.addEventListener('click', (e) => {
    sound.unlock();
    if (!isSpectatorBattleMode() || state.screen === 'garage') return;
    const hitIdx = world.pickCarAtScreenPoint(e.clientX, e.clientY);
    if (hitIdx >= 0) {
      hud.cb.onSelectSpectatorTarget(hitIdx);
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  function stepFixed(dt) {
    if (state.screen === 'countdown') {
      // 2-step Launch Control staging on grid while holding car stationary
      const inp = readInput();
      state.playerPhys.stepLaunchCountdown(dt, inp);
      return;
    }

    if (state.screen !== 'racing') return;

    if (state.mode === 'ai_style_battle' && state.aiDrivers.length > 0) {
      const opt = state.styleOptimizer;
      if (opt && opt.phase === 'optimizing') {
        opt.roundSimTime += dt;
        let allDone = true;
        for (let i = 0; i < state.aiDrivers.length; i++) {
          const ai = state.aiDrivers[i];
          if (!ai.roundDone) {
            const aiInp = ai.computeInput([ai.phys], dt);
            const comp = ai.phys.step(dt, aiInp, true);
            if (comp) {
              ai.roundDone = true;
            } else {
              allDone = false;
            }
          }
        }
        if (allDone || opt.roundSimTime >= opt.maxRoundSimTime) {
          opt.evaluateRound(state.aiDrivers);
          if (opt.round < opt.totalRounds) {
            const next = opt.startNextRound();
            state.aiDrivers = next.drivers;
            hud.showToast(`⚡ ${state.simSpeed}× 베스트랩 탐색 R${opt.round}/${opt.totalRounds}`, 1.2);
          } else {
            launchOptimizedStyleBattle();
          }
        }
      } else {
        const battleCars = state.aiDrivers.map((a) => a.phys);
        for (let i = 0; i < state.aiDrivers.length; i++) {
          const ai = state.aiDrivers[i];
          const aiInp = ai.computeInput(battleCars, dt);
          ai.phys.step(dt, aiInp, true);
        }
        ApexGP.Physics.resolveCarCollisions(battleCars);
      }
      return;
    }

    if (state.mode === 'ai_drift_battle' && state.aiDrivers.length > 0) {
      const battleCars = state.aiDrivers.map((a) => a.phys);
      for (let i = 0; i < state.aiDrivers.length; i++) {
        const ai = state.aiDrivers[i];
        const aiInp = ai.computeInput(battleCars, dt);
        ai.phys.step(dt, aiInp, true);
      }
      ApexGP.Physics.resolveCarCollisions(battleCars);
      return;
    }

    const inp = readInput();
    const completed = state.playerPhys.step(dt, inp, true);

    if (state.mode === 'time_attack') {
      ghost.record(state.playerPhys.lapTime, state.playerPhys);
    }

    if (completed) {
      ghost.commitLap(completed.isNewBest);
      const isGlobalBest = ApexGP.AI.saveBestLapTime(state.track.id, completed.lapTime);
      if (isGlobalBest) {
        state.savedBestLap = completed.lapTime;
      }

      if (state.mode === 'race' && completed.lapNumber >= TOTAL_RACE_LAPS) {
        state.playerPhys.raceFinished = true;
        state.screen = 'finish';
        sound.silence();
        hud.showFinish({
          mode: 'race',
          position: computePosition(),
          totalTime: state.playerPhys.totalTime,
          bestLap: state.playerPhys.bestLap
        });
      } else {
        const msg = completed.isNewBest
          ? `NEW BEST LAP! ${ApexGP.HUD.formatTime(completed.lapTime)}`
          : `LAP ${completed.lapNumber}: ${ApexGP.HUD.formatTime(completed.lapTime)}`;
        hud.showToast(msg, 3.0);
      }
    }

    // Step AI rivals
    if (state.mode === 'race' && state.aiDrivers.length > 0) {
      const allCars = [state.playerPhys].concat(state.aiDrivers.map((a) => a.phys));
      for (let i = 0; i < state.aiDrivers.length; i++) {
        const ai = state.aiDrivers[i];
        const aiInp = ai.computeInput(allCars, dt);
        ai.phys.step(dt, aiInp, true);
      }
      ApexGP.Physics.resolveCarCollisions(allCars);
    }
  }

  function loop(now) {
    requestAnimationFrame(loop);

    const frameDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (state.screen === 'countdown') {
      state.countdownTimer -= frameDt;
      if (state.countdownTimer > 1.4) {
        hud.showCountdown('3');
      } else if (state.countdownTimer > 0.7) {
        hud.showCountdown('2');
      } else if (state.countdownTimer > 0) {
        hud.showCountdown('1');
      } else {
        state.screen = 'racing';
        hud.showCountdown('GO!');
        setTimeout(() => {
          if (state.screen === 'racing') hud.showCountdown(null);
        }, 650);
      }
    }

    const isBattleNow = isSpectatorBattleMode() && state.aiDrivers.length > 0;
    const speedMult =
      state.screen === 'racing' && isBattleNow ? Math.max(1, Math.min(50, state.simSpeed || 1)) : 1;

    if (state.screen === 'racing' || state.screen === 'countdown') {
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
          break;
        }
      }
    }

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
      sound.update(state.playerPhys, keepAudio);
    } else {
      const isBattle = isSpectatorBattleMode() && state.aiDrivers.length > 0;
      const activeFx = !isBattle && state.screen === 'racing' ? { id: 'player' } : null;
      const isFast = isBattle && (state.simSpeed || 1) > 1;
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
        world.updateRaceCamera(frameDt, focusPhys);
      }

      if (isFast) {
        sound.silence();
      } else {
        sound.update(
          focusPhys,
          state.screen === 'racing' || state.screen === 'countdown'
        );
      }

      state.position = computePosition();
      hud.updateInRace(frameDt, {
        track: state.track,
        mode: state.mode,
        position: state.position,
        totalCars: state.totalCars,
        totalLaps: TOTAL_RACE_LAPS,
        playerPhys: focusPhys,
        savedBestLap: state.savedBestLap,
        aiDrivers: state.aiDrivers,
        ghostSample,
        spectatorTarget: state.spectatorTarget,
        cameraModeInfo: world.getCameraModeInfo(),
        simSpeed: state.simSpeed,
        styleSummary: state.styleOptimizer ? state.styleOptimizer.getSummary(state.simSpeed) : null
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
    qMode === 'ai_drift_battle' ||
    qMode === 'ai_style_battle'
  ) {
    state.mode = qMode;
  }

  loadGarageScene();
  hud.renderGarageOptions(state);
  hud.syncTuningControls(state.carId, state.tuning);
  hud.syncAudioControls(sound.getVolume(), sound.muted);
  if (urlParams.get('autostart') === '1') {
    startSession(true);
  } else {
    hud.setScreen('garage');
  }
  requestAnimationFrame(loop);
})();
