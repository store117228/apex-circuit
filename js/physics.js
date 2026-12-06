(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // Pacejka-inspired lateral force shape with controllable drift plateau
  function tireCurve(alpha, peakGrip, slideRetention, slipPeakRad) {
    const absA = Math.abs(alpha);
    if (absA < 1e-5) return 0;
    const norm = absA / slipPeakRad;
    let mag;
    if (norm <= 1.0) {
      // Smooth rise to peak
      mag = Math.sin(norm * Math.PI * 0.5) * peakGrip;
    } else {
      // Controlled progressive drop-off into drift plateau
      const over = Math.min(norm - 1.0, 3.0);
      const decay = Math.exp(-over * 0.55);
      const plateau = peakGrip * slideRetention;
      mag = plateau + (peakGrip - plateau) * decay;
    }
    return -Math.sign(alpha) * mag;
  }

  const GEAR_RATIOS = [0, 3.35, 2.24, 1.62, 1.24, 0.98, 0.8];
  const REVERSE_RATIO = -3.1;
  const WHEEL_RADIUS = 0.335;
  const DELTA_BUCKETS = 120;

  const DRIFT_LOGICS = {
    apex_bite: { id: 'apex_bite', badge: 'A', label: 'A · 에이펙스 턱인', short: '에이펙스 턱인', color: '#ef4444' },
    torque_vector: { id: 'torque_vector', badge: 'B', label: 'B · 토크 벡터링', short: '토크 벡터링', color: '#06b6d4' },
    rear_lock: { id: 'rear_lock', badge: 'C', label: 'C · 리어 락 제어', short: '리어 락 제어', color: '#f59e0b' }
  };

  class CarPhysics {
    constructor(track, carDef, tuning) {
      this.track = track;
      this.carDef = carDef;
      this.tuning = Object.assign({}, carDef.defaultTuning, tuning || {});

      this.manualGear = false;
      this.tcsEnabled = true;
      this.driftLogic = 'torque_vector';
      this.splineIndex = track.startIndex;

      const st = (carDef && carDef.style) || {};
      this.halfLen = (st.bodyLen || 4.4) * 0.5;
      this.halfWid = (st.bodyWidth || 1.9) * 0.5;

      this.resetToGrid(0, 0);
      this.resetLapStats();
    }

    setTuning(tuning) {
      this.tuning = Object.assign({}, this.carDef.defaultTuning, tuning || {});
    }

    resetLapStats() {
      this.lap = 1;
      this.lapTime = 0;
      this.totalTime = 0;
      this.bestLap = null;
      this.lastLap = null;
      this.sectorIndex = 0;
      this.sectorStartTime = 0;
      this.sectorTimes = [null, null, null];
      this.bestSectors = [null, null, null];
      this.checkpointsHit = 0; // bitmask: 1 (0.25), 2 (0.50), 4 (0.75)
      this.prevS = 0;
      this.currentSplitTable = new Float32Array(DELTA_BUCKETS);
      this.bestSplitTable = null;
      this.liveDelta = null;
      this.raceFinished = false;
      this.lapStarted = false;
    }

    resetToGrid(sOffset, lateralOffset) {
      const info = this.track.getPointAtProgress(sOffset || 0);
      const p = info.point;
      const t = info.tangent;
      const r = info.right;

      const lat = lateralOffset || 0;
      this.x = p.x + r.x * lat;
      this.y = p.y;
      this.z = p.z + r.z * lat;
      this.heading = Math.atan2(t.x, t.z);

      this.vLong = 0;
      this.vLat = 0;
      this.yawRate = 0;
      this.steerAngle = 0;
      this.wheelSpin = 0;
      this.rearWheelSpin = 0;
      this.gear = 1;
      this.pendingGear = 1;
      this.clutchEngagement = 0.0;
      this.rpm = this.carDef.idleRpm;
      this.throttle = 0;
      this.brake = 0;
      this.handbrake = 0;
      this.handbrakeBlend = 0;
      this.driftInput = 0;
      this.driftBlend = 0;
      this.driftDir = 0;
      this.driftDuration = 0;
      this.driftZone = 'none';
      this.driftTargetDeg = 0;
      this.steerNormalized = 0;
      this.boostPsi = 0;
      this.bovPulse = 0;
      this.prevThrottle = 0;
      this.hadHighThrottle = false;
      this.wheels = {
        fl: { load: 0.5, grip: 0 },
        fr: { load: 0.5, grip: 0 },
        rl: { load: 0.5, grip: 0 },
        rr: { load: 0.5, grip: 0 }
      };
      this.pitch = 0;
      this.slopePitch = 0;
      this.roll = 0;
      this.slipAngleDeg = 0;
      this.frontSlip = 0;
      this.rearSlip = 0;
      this.latG = 0;
      this.longG = 0;
      this.isDrifting = false;
      this.surface = 'asphalt';
      this.pendingImpacts = [];
      this.impactSoundCooldown = 0;
      this.wallHitCount = 0;
      this.carHitCount = 0;
      this.lastImpactMag = 0;
      this.impactShake = 0;
      this.shiftTimer = 0;
      this.shiftDuration = 0;
      this.shiftSwapped = true;
      this.shiftDir = 0;
      this.autoOverrideTimer = 0;
      this.autoShiftCooldown = 0;
      this.shiftRejectTimer = 0;
      this.shiftRejectReason = '';
      this.fuelCutActive = false;
      this.fuelCutPulse = false;
      this.fuelCutPhase = 0;
      this.manualDownshiftGrace = 0;
      this.launchControlArmed = false;
      this.launchPhase = 0;
      this.launchPulse = false;
      this.launchBoostTimer = 0;
      this.launchPopCooldown = 0;
      this.absActive = false;
      this.absIntensity = 0;
      this.absPhase = 0;
      this.absModFactor = 1.0;
      this.brakeLockSlip = 0;
      this.tcsActive = false;
      this.tcsIntensity = 0;
      this.intentionalDriftLock = false;
      this.driftGraceTimer = 0;
      this.steerHoldTime = 0;
      this.steerHoldDir = 0;
      this.splineIndex = info.index;
      this.trackInfo = this.track.query(this.x, this.z, this.splineIndex);
      this.prevS = this.trackInfo.s;
      this.totalProgress = 0;
      this.backfirePulse = 0;
      this.overrunTimer = 0;
      this.nextPopCooldown = 0;
      this.pendingPops = [];
      this.flameTimer = 0;
      this.revBounceCooldown = 0;
      this.garageRevving = false;
    }

    emitPop(intensity, kind) {
      const clamped = clamp(intensity || 0.7, 0.25, 1.35);
      if (this.pendingPops.length < 6) {
        this.pendingPops.push({ intensity: clamped, kind: kind || 'overrun' });
      }
      this.backfirePulse = Math.max(this.backfirePulse, clamped);
      this.flameTimer = Math.max(this.flameTimer, 0.06 + clamped * 0.07);
    }

    updateOverrunAndInduction(dt, rpmNorm, isRevLimiting) {
      const car = this.carDef;

      if (this.flameTimer > 0) {
        this.flameTimer = Math.max(0, this.flameTimer - dt);
      }
      if (this.revBounceCooldown > 0) {
        this.revBounceCooldown = Math.max(0, this.revBounceCooldown - dt);
      }

      if (this.throttle > 0.38) {
        this.hadHighThrottle = true;
      }
      const liftedOff = this.hadHighThrottle && this.throttle < 0.20;
      if (liftedOff) {
        this.hadHighThrottle = false;
      }

      // Induction Boost / Supercharger Dynamics
      if (car.induction === 'turbo') {
        const maxBoost = car.id === 'rx7' ? 1.65 : 1.38;
        const spoolRate = car.id === 'rx7' ? 3.8 : 5.6;
        const targetBoost = this.throttle * clamp((rpmNorm - 0.16) / 0.62, 0, 1) * maxBoost;
        this.boostPsi = lerp(
          this.boostPsi,
          targetBoost,
          clamp(dt * (targetBoost > this.boostPsi ? spoolRate : 7.5), 0, 1)
        );
        if (liftedOff && this.boostPsi > 0.40) {
          this.bovPulse = 1.0;
        }
      } else if (car.induction === 'supercharger') {
        const maxBoost = car.id === 'hellcat' ? 1.3 : 1.05;
        const targetBoost = this.throttle * (0.35 + 0.65 * rpmNorm) * maxBoost;
        this.boostPsi = lerp(this.boostPsi, targetBoost, clamp(dt * 14.0, 0, 1));
      } else {
        this.boostPsi = 0;
      }

      // Vehicle-attribute-tuned Popcorn / Overrun Bangs on throttle lift-off
      const popScale = car.popcornIntensity || 0.8;
      const pStyle = car.popcornStyle || 'turbo_crackle';
      const popTimingMap = {
        n_machinegun: { rpmMin: 0.24, durBase: 0.72, durRpm: 0.78, initAmp: 1.00, gapMin: 0.078, gapSpan: 0.068, tailMin: 0.62, tailSpan: 0.44 },
        rotary_gunshot: { rpmMin: 0.22, durBase: 0.70, durRpm: 0.85, initAmp: 1.12, gapMin: 0.115, gapSpan: 0.110, tailMin: 0.70, tailSpan: 0.48 },
        v8_thunder: { rpmMin: 0.20, durBase: 0.82, durRpm: 0.92, initAmp: 1.04, gapMin: 0.095, gapSpan: 0.092, tailMin: 0.66, tailSpan: 0.46 },
        rally_antilag: { rpmMin: 0.24, durBase: 0.68, durRpm: 0.76, initAmp: 0.96, gapMin: 0.082, gapSpan: 0.070, tailMin: 0.58, tailSpan: 0.44 },
        turbo_crackle: { rpmMin: 0.28, durBase: 0.58, durRpm: 0.72, initAmp: 0.88, gapMin: 0.095, gapSpan: 0.082, tailMin: 0.54, tailSpan: 0.44 },
        exotic_bark: { rpmMin: 0.34, durBase: 0.52, durRpm: 0.68, initAmp: 0.94, gapMin: 0.082, gapSpan: 0.064, tailMin: 0.56, tailSpan: 0.40 },
        sc_burble: { rpmMin: 0.30, durBase: 0.58, durRpm: 0.72, initAmp: 0.86, gapMin: 0.110, gapSpan: 0.088, tailMin: 0.52, tailSpan: 0.42 },
        na_light: { rpmMin: 0.42, durBase: 0.42, durRpm: 0.52, initAmp: 0.76, gapMin: 0.125, gapSpan: 0.088, tailMin: 0.42, tailSpan: 0.36 }
      };
      const pt = popTimingMap[pStyle] || popTimingMap.turbo_crackle;

      if (liftedOff && rpmNorm > pt.rpmMin) {
        this.overrunTimer = (pt.durBase + rpmNorm * pt.durRpm) * clamp(popScale, 0.7, 1.3);
        this.emitPop(pt.initAmp * popScale, 'overrun');
        this.nextPopCooldown = pt.gapMin * 0.85 + Math.random() * (pt.gapSpan * 0.65);
      }

      if (this.overrunTimer > 0 && this.throttle < 0.2 && rpmNorm > Math.max(0.14, pt.rpmMin * 0.65)) {
        this.overrunTimer = Math.max(0, this.overrunTimer - dt);
        this.nextPopCooldown -= dt;
        if (this.nextPopCooldown <= 0) {
          this.emitPop(
            (pt.tailMin + Math.random() * pt.tailSpan) * popScale,
            'overrun'
          );
          this.nextPopCooldown = pt.gapMin + Math.random() * pt.gapSpan;
        }
      } else if (this.throttle >= 0.25) {
        this.overrunTimer = 0;
      }

      // Rev-limiter staccato bounce bangs
      if (isRevLimiting && this.throttle > 0.5 && this.revBounceCooldown <= 0) {
        this.emitPop(0.84 * popScale, 'limiter');
        this.revBounceCooldown = pStyle === 'rotary_gunshot' ? 0.105 : 0.085;
      }

      this.prevThrottle = this.throttle;
    }

    stepGarageRev(dt, revving) {
      const car = this.carDef;
      this.garageRevving = !!revving;
      const targetThr = revving ? 1 : 0;
      const thrRate = car.induction === 'na' ? 22 : car.induction === 'supercharger' ? 20 : 14;
      this.throttle = lerp(this.throttle, targetThr, clamp(dt * thrRate, 0, 1));
      this.brake = 0;

      if (this.backfirePulse > 0) this.backfirePulse = Math.max(0, this.backfirePulse - dt * 4.5);
      if (this.bovPulse > 0) this.bovPulse = Math.max(0, this.bovPulse - dt * 3.5);

      if (revving) {
        const revSpeed = car.induction === 'na' ? 11500 : car.id === 'rx7' ? 12000 : 9800;
        this.rpm = Math.min(car.redline * 0.992, this.rpm + revSpeed * dt);
        if (this.rpm >= car.redline * 0.975) {
          this.rpm -= 240; // authentic bounce
        }
      } else {
        const fallRate = car.induction === 'na' ? 3600 : 2800;
        this.rpm = Math.max(car.idleRpm, this.rpm - fallRate * dt);
      }

      const rpmNorm = clamp((this.rpm - car.idleRpm) / (car.redline - car.idleRpm), 0, 1);
      this.updateOverrunAndInduction(dt, rpmNorm, revving && this.rpm >= car.redline * 0.97);
    }

    recoverToTrack() {
      const info = this.track.query(this.x, this.z, this.splineIndex);
      this.x = info.centerPoint.x;
      this.y = info.centerPoint.y;
      this.z = info.centerPoint.z;
      this.heading = Math.atan2(info.tangent.x, info.tangent.z);
      this.vLong = 0;
      this.vLat = 0;
      this.yawRate = 0;
      this.steerAngle = 0;
      this.pitch = 0;
      this.slopePitch = 0;
      this.roll = 0;
      this.gear = 1;
      this.pendingGear = 1;
      this.impactShake = 0;
      this.impactSoundCooldown = 0;
      this.pendingImpacts.length = 0;
      this.clutchEngagement = 0.0;
      this.shiftTimer = 0;
      this.shiftDuration = 0;
      this.shiftSwapped = true;
      this.shiftDir = 0;
      this.autoOverrideTimer = 0;
      this.autoShiftCooldown = 0;
      this.shiftRejectTimer = 0;
      this.shiftRejectReason = '';
      this.fuelCutActive = false;
      this.fuelCutPulse = false;
      this.fuelCutPhase = 0;
      this.manualDownshiftGrace = 0;
      this.launchControlArmed = false;
      this.launchPhase = 0;
      this.launchPulse = false;
      this.launchBoostTimer = 0;
      this.launchPopCooldown = 0;
      this.absActive = false;
      this.absIntensity = 0;
      this.absPhase = 0;
      this.absModFactor = 1.0;
      this.brakeLockSlip = 0;
      this.tcsActive = false;
      this.tcsIntensity = 0;
      this.intentionalDriftLock = false;
      this.driftGraceTimer = 0;
      this.steerHoldTime = 0;
      this.steerHoldDir = 0;
      this.handbrake = 0;
      this.handbrakeBlend = 0;
      this.driftDir = 0;
      this.driftBlend = 0;
      this.driftDuration = 0;
      this.driftZone = 'none';
      this.driftTargetDeg = 0;
      this.isDrifting = false;
      this.slipAngleDeg = 0;
    }

    getLaunchTargetRpm() {
      return this.carDef.idleRpm + (this.carDef.redline - this.carDef.idleRpm) * 0.56;
    }

    stepLaunchCountdown(dt, input) {
      const car = this.carDef;
      const rawThrottle = clamp(input.throttle || 0, 0, 1);
      const rawBrake = clamp(input.brake || 0, 0, 1);
      const thrRate = car.induction === 'na' ? 22 : car.induction === 'supercharger' ? 20 : 14;
      this.throttle = lerp(this.throttle, rawThrottle, clamp(dt * thrRate, 0, 1));
      this.brake = lerp(this.brake, rawBrake, clamp(dt * 18, 0, 1));
      this.vLong = 0;
      this.vLat = 0;
      this.yawRate = 0;
      this.gear = 1;
      this.pendingGear = 1;
      this.clutchEngagement = 0.0;
      this.launchBoostTimer = 0;
      if (this.flameTimer > 0) this.flameTimer = Math.max(0, this.flameTimer - dt);
      if (this.launchPopCooldown > 0) {
        this.launchPopCooldown = Math.max(0, this.launchPopCooldown - dt);
      }

      if (this.throttle > 0.65) {
        this.launchControlArmed = true;
        const target = this.getLaunchTargetRpm();
        if (this.rpm < target - 150) {
          this.rpm = lerp(this.rpm, target + 80, clamp(dt * 12, 0, 1));
          this.launchPulse = false;
        } else {
          this.launchPhase += dt * 78;
          this.launchPulse = Math.sin(this.launchPhase) > 0.1;
          this.rpm = this.launchPulse ? target - 125 : target + 85;
          if (this.launchPopCooldown <= 0) {
            this.emitPop(0.78 * (car.popcornIntensity || 0.85), 'limiter');
            this.launchPopCooldown = 0.16 + Math.random() * 0.08;
          }
        }
        if (car.induction === 'turbo') {
          const maxB = car.id === 'rx7' ? 1.65 : 1.38;
          this.boostPsi = lerp(this.boostPsi, maxB * 0.85, clamp(dt * 4.5, 0, 1));
        } else if (car.induction === 'supercharger') {
          const maxB = car.id === 'hellcat' ? 1.3 : 1.05;
          this.boostPsi = lerp(this.boostPsi, maxB * 0.72, clamp(dt * 12, 0, 1));
        } else {
          this.boostPsi = 0;
        }
      } else {
        this.launchControlArmed = false;
        this.launchPulse = false;
        const freeTarget = car.idleRpm + this.throttle * 2600;
        this.rpm = lerp(this.rpm, freeTarget, clamp(dt * 10, 0, 1));
        this.boostPsi = lerp(this.boostPsi, 0, clamp(dt * 7, 0, 1));
      }
      this.prevThrottle = this.throttle;
    }

    getFinalDriveRatio() {
      return lerp(4.15, 2.95, (this.tuning.finalDrive || 50) / 100);
    }

    getWheelRpmForGear(gear, vLong, finalDriveRatio) {
      const ratio = gear === -1 ? Math.abs(REVERSE_RATIO) : GEAR_RATIOS[gear] || GEAR_RATIOS[1];
      const fd = finalDriveRatio || this.getFinalDriveRatio();
      return Math.abs(((vLong / WHEEL_RADIUS) * ratio * fd * 60) / (2 * Math.PI));
    }

    getMinEngagementRpm(gear) {
      if (gear <= 1) return 0;
      return Math.max(this.carDef.idleRpm * 1.45, 1450 + (gear - 2) * 180);
    }

    canEngageGear(targetGear) {
      if (targetGear === this.gear || targetGear < -1 || targetGear === 0 || targetGear > 6) {
        return { ok: false, reason: '' };
      }
      if (targetGear === -1) {
        return this.vLong <= 2.2 ? { ok: true, reason: '' } : { ok: false, reason: 'LOW SPD' };
      }
      if (targetGear === 1) {
        if (this.gear === -1) {
          return this.vLong >= -2.2 ? { ok: true, reason: '' } : { ok: false, reason: 'LOW SPD' };
        }
        const proj = this.getWheelRpmForGear(1, Math.max(0, this.vLong));
        return proj <= this.carDef.redline * 1.14
          ? { ok: true, reason: '' }
          : { ok: false, reason: 'OVER REV' };
      }
      const proj = this.getWheelRpmForGear(targetGear, Math.max(0, this.vLong));
      if (targetGear > this.gear) {
        return this.vLong > 3.5 && proj >= this.getMinEngagementRpm(targetGear)
          ? { ok: true, reason: '' }
          : { ok: false, reason: 'LOW SPD' };
      }
      return proj <= this.carDef.redline * 1.14
        ? { ok: true, reason: '' }
        : { ok: false, reason: 'OVER REV' };
    }

    requestShift(targetGear, isPlayerManual) {
      if (this.shiftTimer > 0 && !this.shiftSwapped) {
        return { ok: false, reason: '' };
      }
      const check = this.canEngageGear(targetGear);
      if (!check.ok) {
        if (isPlayerManual && check.reason) {
          this.shiftRejectTimer = 0.85;
          this.shiftRejectReason = check.reason;
        }
        return check;
      }

      const dir = targetGear > this.gear ? 1 : -1;
      this.pendingGear = targetGear;
      this.shiftDir = dir;
      this.shiftDuration = dir === -1 ? 0.13 : 0.11;
      this.shiftTimer = this.shiftDuration;
      this.shiftSwapped = false;
      this.shiftRejectTimer = 0;
      this.shiftRejectReason = '';

      if (isPlayerManual && !this.manualGear && targetGear > 0) {
        this.autoOverrideTimer = 7.0;
      }
      if (isPlayerManual && dir === -1 && targetGear > 0) {
        this.manualDownshiftGrace = 1.4;
      } else if (dir === 1) {
        this.manualDownshiftGrace = 0;
      }
      if (!isPlayerManual) {
        this.autoShiftCooldown = 0.34;
      }

      const rpmNorm =
        (this.rpm - this.carDef.idleRpm) / (this.carDef.redline - this.carDef.idleRpm);
      if (dir === 1 && rpmNorm > 0.72) {
        this.emitPop(0.92 * (this.carDef.popcornIntensity || 0.8), 'shift');
      } else if (dir === -1 && targetGear > 0 && this.vLong > 6) {
        this.emitPop(1.00 * (this.carDef.popcornIntensity || 0.8), 'shift');
        this.overrunTimer = Math.max(this.overrunTimer, 0.52);
      }

      return { ok: true, gear: targetGear };
    }

    selectOptimalAutoGear(finalDriveRatio) {
      const car = this.carDef;
      const fwdV = Math.max(0, this.vLong);
      let targetRpm;
      if (this.isDrifting || this.handbrakeBlend > 0.2) {
        targetRpm = car.redline * 0.84;
      } else if (this.brake > 0.35) {
        targetRpm = car.redline * 0.72;
      } else if (this.throttle > 0.8) {
        targetRpm = car.redline * 0.76;
      } else {
        targetRpm = lerp(car.redline * 0.36, car.redline * 0.68, clamp(this.throttle, 0, 1));
      }

      let bestGear = 1;
      let bestScore = Infinity;
      for (let g = 1; g <= 6; g++) {
        const proj = this.getWheelRpmForGear(g, fwdV, finalDriveRatio);
        if (proj > car.redline * 0.88) continue;
        if (g > 1 && proj < this.getMinEngagementRpm(g) * 1.08) continue;
        const score = Math.abs(proj - targetRpm);
        if (score < bestScore) {
          bestScore = score;
          bestGear = g;
        }
      }
      return bestGear;
    }

    shiftUp() {
      if (this.gear === -1) {
        return this.requestShift(1, true);
      }
      if (this.gear < 6) {
        return this.requestShift(this.gear + 1, true);
      }
      return { ok: false, reason: '' };
    }

    shiftDown() {
      if (this.gear > 1) {
        return this.requestShift(this.gear - 1, true);
      }
      if (this.gear === 1) {
        return this.requestShift(-1, true);
      }
      return { ok: false, reason: '' };
    }

    step(dt, input, isRaceActive) {
      const car = this.carDef;
      const tun = this.tuning;
      const tires = ApexGP.Cars.tires[tun.tireCompound] || ApexGP.Cars.tires[1];

      if (this.impactSoundCooldown > 0) {
        this.impactSoundCooldown = Math.max(0, this.impactSoundCooldown - dt);
      }
      if (this.impactShake > 0) {
        this.impactShake = Math.max(0, this.impactShake - dt * 5.5);
      }

      const rawThrottle = clamp(input.throttle || 0, 0, 1);
      const rawBrake = clamp(input.brake || 0, 0, 1);
      const rawSteer = clamp(input.steer || 0, -1, 1); // +1 = right, -1 = left
      const handbrakeBtn = input.handbrake || input.drift ? 1 : 0;

      // Handle Launch Control staging & forward/reverse transition cleanly on automatic gearbox
      const preSpeed = Math.hypot(this.vLong, this.vLat);
      const wantLaunchStage =
        isRaceActive &&
        preSpeed < 1.1 &&
        rawThrottle > 0.65 &&
        (rawBrake > 0.35 || handbrakeBtn > 0.5);

      let effThrottle = rawThrottle;
      let effBrake = rawBrake;

      if (wantLaunchStage) {
        this.gear = 1;
        this.pendingGear = 1;
        this.shiftTimer = 0;
        this.shiftSwapped = true;
        this.autoOverrideTimer = 0;
      } else if (!this.manualGear) {
        if (this.gear !== -1) {
          if (rawBrake > 0.15 && this.vLong <= 1.4 && rawThrottle < 0.05) {
            this.gear = -1;
            this.pendingGear = -1;
            this.autoOverrideTimer = 0;
            this.shiftTimer = 0;
            this.shiftSwapped = true;
          }
        } else {
          // In reverse: Brake key (S / Down) drives backward, Throttle key (Space / W / Up) brakes to forward
          if (rawThrottle > 0.15 && this.vLong >= -1.4) {
            this.gear = 1;
            this.pendingGear = 1;
            this.autoOverrideTimer = 0;
            this.shiftTimer = 0;
            this.shiftSwapped = true;
          } else {
            effThrottle = rawBrake;
            effBrake = rawThrottle;
          }
        }
      }

      const speed = Math.hypot(this.vLong, this.vLat);
      const speedKmh = speed * 3.6;
      const driftNorm = tun.driftBias / 100; // 0..1
      const prevAbsSlip = Math.abs(this.slipAngleDeg);
      const isFF = car.drivetrain === 'FF';
      const isAWD = car.drivetrain === 'AWD';
      const isRWD = !isFF && !isAWD;
      const powerMultPre = 0.85 + (tun.enginePower / 100) * 0.37;
      const baseTorqueNorm = clamp(
        (((car.baseTorqueNm || 360) * powerMultPre) / Math.max(car.mass, 900)) / 0.48,
        0.25,
        1.35
      );

      const thrRate = car.induction === 'na' ? 22 : car.induction === 'supercharger' ? 20 : 14;
      this.throttle = lerp(this.throttle, effThrottle, clamp(dt * thrRate, 0, 1));
      if (effBrake > this.brake) {
        const brkRate = this.brake < 0.72 ? 11.5 : 3.4;
        const stepAdd =
          (effBrake - this.brake) * clamp(dt * brkRate, 0, 1) +
          dt * (this.brake < 0.72 ? 0.55 : 0.16);
        this.brake = Math.min(effBrake, this.brake + stepAdd);
      } else {
        this.brake = lerp(this.brake, effBrake, clamp(dt * 20, 0, 1));
      }

      // Shift = true mechanical rear-wheel handbrake (strictly separate from foot brake)
      this.handbrake = handbrakeBtn;
      this.handbrakeBlend = lerp(
        this.handbrakeBlend,
        handbrakeBtn,
        clamp(dt * (handbrakeBtn ? 16.0 : 12.0), 0, 1)
      );
      this.driftInput = handbrakeBtn;

      // Track intentional handbrake-initiated drift with grace window for shallow drifts
      if (this.driftGraceTimer > 0) {
        this.driftGraceTimer = Math.max(0, this.driftGraceTimer - dt);
      }
      const prevSlipRad = speed > 4 ? Math.atan2(this.vLat, Math.max(this.vLong, 2.5)) : 0;
      const isCounterPre = rawSteer * prevSlipRad > 0.01 ? Math.abs(rawSteer) : 0;
      const isInwardPre = rawSteer * prevSlipRad < -0.01 ? Math.abs(rawSteer) : 0;
      if (handbrakeBtn > 0.5 && speedKmh > 20) {
        this.intentionalDriftLock = true;
        this.driftGraceTimer = 0.85;
      } else if (
        this.driftGraceTimer <= 0 &&
        this.handbrakeBlend < 0.05 &&
        !(isInwardPre > 0.08 && this.throttle > 0.25 && prevAbsSlip >= 4.5) &&
        (prevAbsSlip < 8.5 ||
          (isCounterPre > 0.12 && prevAbsSlip < 13.5) ||
          (isCounterPre > 0.12 && this.throttle < 0.14))
      ) {
        this.intentionalDriftLock = false;
      }

      // Smoothed drift slip-angle target shaped by drivetrain personality (RWD torque oversteer / AWD crab-walk / FF pull-straight)
      if (this.handbrakeBlend > 0.1 && speedKmh > 20) {
        if (isFF) {
          this.driftTargetDeg = clamp(Math.max(12, Math.min(26, prevAbsSlip + 3)), 12, 26);
        } else if (isAWD) {
          this.driftTargetDeg = clamp(Math.max(16, Math.min(27, prevAbsSlip + 4)), 16, 27);
        } else {
          const minRwdHb = handbrakeBtn > 0.5 ? 20 : 16;
          this.driftTargetDeg = clamp(Math.max(minRwdHb, Math.min(36, prevAbsSlip + 6)), 16, 38);
        }
      } else if (this.intentionalDriftLock && this.throttle > 0.18 && speedKmh > 22) {
        const curT = this.driftTargetDeg || prevAbsSlip;
        if (isCounterPre > 0.08) {
          // Counter-steering intuitively unwinds & catches oversteer across all drivetrains
          this.driftTargetDeg = Math.max(0, curT - dt * (isRWD ? 82 : 74));
        } else if (isFF) {
          // FF power pulls the nose out straight (mild understeer character)
          this.driftTargetDeg = Math.max(0, curT - dt * (12 + 18 * this.throttle));
        } else if (isRWD) {
          // RWD (FR / MR / RR): throttle induces inward oversteer proportionally to vehicle torque
          const rwdLayoutMult = car.drivetrain === 'MR' ? 1.07 : car.drivetrain === 'RR' ? 1.04 : 1.0;
          const rwdMaxOverDeg = clamp(24 + baseTorqueNorm * 18, 28, 43);
          if (isInwardPre > 0.08) {
            const baseT = Math.max(curT, 16);
            const curlRate = (1.8 + baseTorqueNorm * 1.9) * rwdLayoutMult;
            this.driftTargetDeg = lerp(baseT, rwdMaxOverDeg, clamp(dt * curlRate, 0, 1));
          } else if (this.throttle > 0.35 && prevAbsSlip >= 7.5) {
            // Even with neutral steer, strong gas curls high-torque RWD cars deeper inward
            const baseT = Math.max(curT, 14);
            const gasCurlRate = (0.45 + baseTorqueNorm * 1.25) * this.throttle * rwdLayoutMult;
            this.driftTargetDeg = lerp(baseT, rwdMaxOverDeg - 3, clamp(dt * gasCurlRate, 0, 1));
          } else if (prevAbsSlip >= 8.5) {
            this.driftTargetDeg = Math.max(13.5, curT - dt * 3.5);
          } else {
            this.driftTargetDeg = 0;
          }
        } else {
          // AWD: flat, planted 4-wheel crab-walk slide (never whips nose inward like high-torque RWD)
          if (isInwardPre > 0.08) {
            const baseT = Math.max(curT, 15);
            this.driftTargetDeg = lerp(baseT, 25, clamp(dt * 1.9, 0, 1));
          } else if (prevAbsSlip >= 9.0) {
            const crabTarget = clamp(curT, 15, 22);
            this.driftTargetDeg = lerp(curT, crabTarget, clamp(dt * 2.5, 0, 1));
          } else {
            this.driftTargetDeg = 0;
          }
        }
      } else {
        this.driftTargetDeg = 0;
      }

      // Track steering hold duration so initial tap sensitivity & progressive hold travel adapt cleanly
      const steerDir = Math.abs(rawSteer) > 0.05 ? Math.sign(rawSteer) : 0;
      if (steerDir !== 0 && steerDir === this.steerHoldDir) {
        this.steerHoldTime = Math.min(0.65, this.steerHoldTime + dt);
      } else {
        this.steerHoldTime = 0;
        this.steerHoldDir = steerDir;
      }
      const hiSpdSteer = Math.pow(clamp((speedKmh - 45) / 165, 0, 1), 0.78);
      const holdProg = clamp(this.steerHoldTime / 0.38, 0, 1);
      const thrFactor = clamp(this.throttle, 0, 1);
      const dynSteerBlend = clamp((speedKmh - 15) / 45, 0.25, 1.0);

      // Calmer mid-high speed steering envelope; throttle vs lift-off turn-in contrast
      const baseMaxSteerRad = lerp(0.42, 0.095, Math.pow(clamp((speedKmh - 20) / 200, 0, 1), 0.82));
      const throttleSteerEnv = lerp(1.13, 0.84 + 0.16 * holdProg, thrFactor);
      const accelSteerScale = lerp(1.0, throttleSteerEnv, dynSteerBlend);
      const maxSteerRad = baseMaxSteerRad * accelSteerScale;
      const slideStartDeg = this.intentionalDriftLock || this.handbrakeBlend > 0.2 ? 9.0 : 11.5;
      const slideFactor = clamp((prevAbsSlip - slideStartDeg) / 16.0, 0, 1);

      // True self-aligning drift equilibrium (active only with throttle):
      // Front wheels quickly track travel vector (prevSlipRad -> alphaF ~ 0) so Shift release never lags inward.
      const steerIntoCorner = rawSteer * prevSlipRad < -0.01 ? Math.abs(rawSteer) : 0;
      const isCounterSteerInput = rawSteer * prevSlipRad > 0.01 ? Math.abs(rawSteer) : 0;
      const driftMaintainThr = clamp((this.throttle - 0.06) / 0.24, 0, 1);
      const angleCatch = clamp((prevAbsSlip - 12) / 14, 0, 1);

      const baseCasterGain = (isAWD ? lerp(0.64, 0.78, angleCatch) : lerp(0.58, 0.72, angleCatch)) * driftMaintainThr;
      const casterYield = lerp(1.0, lerp(0.70, 0.90, angleCatch), steerIntoCorner);
      const casterAlign = clamp(prevSlipRad * baseCasterGain * casterYield, -0.66, 0.66);

      const spdSteerNorm = clamp(speedKmh / 200, 0, 1);
      const inwardTrim = lerp(0.08, 0.0, angleCatch);
      const driftSteerAuthority =
        isCounterSteerInput > 0
          ? lerp(0.46, 0.34, spdSteerNorm) + 0.14
          : steerIntoCorner > 0
            ? inwardTrim
            : lerp(0.24, 0.16, spdSteerNorm);
      const driftSteerMax = isCounterSteerInput > 0 ? 0.72 : 0.66;
      const driftTargetSteer = clamp(
        casterAlign + rawSteer * driftSteerAuthority,
        -driftSteerMax,
        driftSteerMax
      );
      const targetSteer = lerp(rawSteer * maxSteerRad, driftTargetSteer, slideFactor);

      const tapTurnRate = lerp(6.2, 1.35, hiSpdSteer) * lerp(1.22, 0.72, thrFactor);
      const holdTurnRate = lerp(7.8, 4.1, hiSpdSteer) * lerp(1.16, 0.90, thrFactor);
      const turnInRate = lerp(tapTurnRate, holdTurnRate, holdProg * holdProg);
      const returnRate = lerp(11.0, 5.8, hiSpdSteer);
      const steerSpeed =
        slideFactor > 0.15
          ? 22.0
          : Math.abs(targetSteer) > Math.abs(this.steerAngle)
            ? turnInRate
            : returnRate;
      this.steerAngle = lerp(this.steerAngle, targetSteer, clamp(dt * steerSpeed, 0, 1));
      this.steerNormalized = clamp(
        slideFactor > 0.25
          ? this.steerAngle / Math.max(driftSteerAuthority, 0.25)
          : this.steerAngle / Math.max(baseMaxSteerRad, 0.05),
        -1,
        1
      );
      this.driftBlend = Math.max(this.handbrakeBlend, slideFactor);

      // Query current track surface & position
      const tInfo = this.track.query(this.x, this.z, this.splineIndex);
      this.splineIndex = tInfo.index;
      this.surface = tInfo.surface;
      this.trackInfo = tInfo;

      // Surface grip & rolling drag
      let surfaceGrip = 1.0;
      let rollingDrag = 0.014;
      if (this.surface === 'kerb') {
        surfaceGrip = 0.92;
        rollingDrag = 0.018;
      } else if (this.surface === 'offtrack') {
        surfaceGrip = 0.56;
        rollingDrag = 0.055;
      }

      // Tuning modifiers
      const powerMult = 0.85 + (tun.enginePower / 100) * 0.37;
      const finalDriveRatio = lerp(4.15, 2.95, tun.finalDrive / 100);
      const suspNorm = tun.suspension / 100;
      const aeroNorm = tun.aeroDownforce / 100;
      const brakeFrontFrac = clamp(tun.brakeBalance / 100, 0.35, 0.75);

      // Shift reject, cooldown, BOV & clutched transmission logic
      if (this.shiftRejectTimer > 0) {
        this.shiftRejectTimer = Math.max(0, this.shiftRejectTimer - dt);
      }
      if (this.autoShiftCooldown > 0) {
        this.autoShiftCooldown = Math.max(0, this.autoShiftCooldown - dt);
      }
      if (this.manualDownshiftGrace > 0) {
        this.manualDownshiftGrace = Math.max(0, this.manualDownshiftGrace - dt);
      }
      if (this.launchPopCooldown > 0) {
        this.launchPopCooldown = Math.max(0, this.launchPopCooldown - dt);
      }
      if (this.backfirePulse > 0) {
        this.backfirePulse = Math.max(0, this.backfirePulse - dt * 4.5);
      }
      if (this.bovPulse > 0) {
        this.bovPulse = Math.max(0, this.bovPulse - dt * 3.5);
      }

      // 2-Step Launch Control state machine (countdown release OR S+Space / Shift+Space at stop)
      if (wantLaunchStage) {
        this.launchControlArmed = true;
        this.launchBoostTimer = 0;
        this.clutchEngagement = 0.0;
        const launchTarget = this.getLaunchTargetRpm();
        if (this.rpm < launchTarget - 150) {
          this.rpm = lerp(this.rpm, launchTarget + 80, clamp(dt * 12, 0, 1));
          this.launchPulse = false;
        } else {
          this.launchPhase += dt * 78;
          this.launchPulse = Math.sin(this.launchPhase) > 0.1;
          this.rpm = this.launchPulse ? launchTarget - 125 : launchTarget + 85;
          if (this.launchPopCooldown <= 0) {
            this.emitPop(0.80 * (car.popcornIntensity || 0.85), 'limiter');
            this.launchPopCooldown = 0.16 + Math.random() * 0.08;
          }
        }
        if (car.induction === 'turbo') {
          const maxB = car.id === 'rx7' ? 1.65 : 1.38;
          this.boostPsi = lerp(this.boostPsi, maxB * 0.88, clamp(dt * 4.5, 0, 1));
        } else if (car.induction === 'supercharger') {
          const maxB = car.id === 'hellcat' ? 1.3 : 1.05;
          this.boostPsi = lerp(this.boostPsi, maxB * 0.75, clamp(dt * 12, 0, 1));
        } else {
          this.boostPsi = 0;
        }
      } else {
        if (this.launchControlArmed) {
          this.launchControlArmed = false;
          this.launchPulse = false;
          if (this.throttle > 0.55 && this.gear === 1 && speed < 3.0) {
            this.brake = 0;
            this.handbrakeBlend = 0;
            this.launchBoostTimer = 1.85;
            this.clutchEngagement = 0.92;
            const launchKick = car.drivetrain === 'AWD' ? 3.2 : 2.6;
            this.vLong = Math.max(this.vLong, launchKick);
            this.emitPop(1.18 * (car.popcornIntensity || 0.9), 'shift');
          }
        }
        if (this.launchBoostTimer > 0) {
          this.launchBoostTimer = Math.max(0, this.launchBoostTimer - dt);
          if (rawThrottle < 0.35 || rawBrake > 0.25 || this.gear < 1 || this.gear > 2) {
            this.launchBoostTimer = 0;
          }
        }
      }

      if (this.shiftTimer > 0) {
        this.shiftTimer = Math.max(0, this.shiftTimer - dt);
        const shiftProg = 1 - this.shiftTimer / Math.max(this.shiftDuration, 0.01);
        if (shiftProg >= 0.45 && !this.shiftSwapped) {
          this.gear = this.pendingGear;
          this.shiftSwapped = true;
        }
        const targetWheelRpm = this.getWheelRpmForGear(
          this.pendingGear,
          this.vLong,
          finalDriveRatio
        );
        if (shiftProg < 0.45) {
          this.clutchEngagement = lerp(this.clutchEngagement, 0.06, clamp(dt * 38, 0, 1));
          if (this.shiftDir === -1 && this.pendingGear > 0) {
            // Rev-match blip on downshift
            this.rpm = lerp(
              this.rpm,
              clamp(targetWheelRpm * 1.04, car.idleRpm, car.redline * 0.995),
              clamp(dt * 28, 0, 1)
            );
          } else {
            this.rpm = lerp(
              this.rpm,
              clamp(targetWheelRpm, car.idleRpm, car.redline),
              clamp(dt * 14, 0, 1)
            );
          }
        } else {
          const reEngage = clamp((shiftProg - 0.45) / 0.55, 0.08, 1.0);
          this.clutchEngagement = lerp(this.clutchEngagement, reEngage, clamp(dt * 34, 0, 1));
          this.rpm = lerp(
            this.rpm,
            clamp(targetWheelRpm, car.idleRpm, car.redline),
            clamp(dt * 24, 0, 1)
          );
        }
      } else if (!this.launchControlArmed) {
        const wheelRpm = this.getWheelRpmForGear(this.gear, this.vLong, finalDriveRatio);
        const absV = Math.abs(this.vLong);
        let clutchTarget;
        if (this.gear === -1) {
          if (absV < 0.25 && this.throttle < 0.05) {
            clutchTarget = 0.0;
          } else {
            clutchTarget = clamp(0.45 + (absV / 3.2) * 0.55 + this.throttle * 0.35, 0.45, 1.0);
          }
        } else if (this.gear === 1) {
          if (this.launchBoostTimer > 0) {
            clutchTarget = clamp(0.92 + (absV / 6.0) * 0.08, 0.92, 1.0);
          } else if (absV < 0.25 && this.throttle < 0.05) {
            clutchTarget = 0.0;
          } else if (absV < 4.5) {
            clutchTarget = clamp(0.68 + (absV / 4.5) * 0.32, 0.68, 1.0);
          } else {
            clutchTarget = 1.0;
          }
        } else {
          clutchTarget =
            wheelRpm < car.idleRpm * 1.25
              ? clamp((wheelRpm - car.idleRpm * 0.45) / (car.idleRpm * 0.8), 0.12, 1.0)
              : 1.0;
        }
        this.clutchEngagement = lerp(this.clutchEngagement, clutchTarget, clamp(dt * 22, 0, 1));
        const freeRpm =
          this.gear === 1 && this.launchBoostTimer > 0
            ? this.getLaunchTargetRpm() + 950
            : car.idleRpm + this.throttle * (this.gear === -1 ? 2600 : 2400);
        const launchRpmFlare =
          this.gear === 1 && this.launchBoostTimer > 1.4
            ? ((this.launchBoostTimer - 1.4) / 0.45) * 900
            : 0;
        const minSlipWheelRpm =
          this.gear === 1 && absV < 4.5 && this.throttle > 0.1
            ? Math.max(wheelRpm, car.idleRpm + this.throttle * 1450)
            : wheelRpm;
        const coupledRpm = lerp(freeRpm, minSlipWheelRpm, this.clutchEngagement) + launchRpmFlare;
        this.rpm = lerp(
          this.rpm,
          clamp(coupledRpm, car.idleRpm, car.redline * (this.launchBoostTimer > 1.4 ? 0.98 : 1.0)),
          clamp(dt * 20, 0, 1)
        );
      }

      const curGearWheelRpm = this.getWheelRpmForGear(
        this.gear,
        Math.max(0, this.vLong),
        finalDriveRatio
      );

      // BMW Steptronic temporary manual override (M·AT) & smart AT shift scheduler
      if (!this.manualGear && this.gear > 0 && this.shiftTimer <= 0 && isRaceActive) {
        if (this.autoOverrideTimer > 0) {
          let decayRate = 1.0;
          if (speed < 0.4) {
            decayRate = 3.5;
          } else if (
            this.isDrifting ||
            Math.abs(this.latG) > 0.55 ||
            this.handbrakeBlend > 0.2 ||
            this.throttle > 0.78 ||
            this.brake > 0.45
          ) {
            decayRate = 0.15;
          }
          this.autoOverrideTimer = Math.max(0, this.autoOverrideTimer - dt * decayRate);

          if (
            this.gear > 1 &&
            curGearWheelRpm < this.getMinEngagementRpm(this.gear) * 0.9 &&
            this.autoShiftCooldown <= 0
          ) {
            this.requestShift(this.gear - 1, false);
          } else if (
            this.gear < 6 &&
            this.manualDownshiftGrace <= 0 &&
            this.rpm >= car.redline * 0.985 &&
            this.throttle > 0.85 &&
            !this.isDrifting &&
            !handbrakeBtn &&
            this.autoShiftCooldown <= 0
          ) {
            this.requestShift(this.gear + 1, false);
          } else if (this.autoOverrideTimer <= 0) {
            const optGear = this.selectOptimalAutoGear(finalDriveRatio);
            if (optGear !== this.gear) {
              this.requestShift(optGear, false);
            }
          }
        } else if (this.autoShiftCooldown <= 0) {
          const driftActive =
            this.isDrifting ||
            handbrakeBtn > 0.2 ||
            (Math.abs(this.slipAngleDeg) > 10 && speed > 7);
          let bestDriftGear = this.gear;
          if (driftActive && this.gear > 1) {
            for (let g = this.gear - 1; g >= 1; g--) {
              const proj = this.getWheelRpmForGear(g, Math.max(0, this.vLong), finalDriveRatio);
              if (proj <= car.redline * 0.87) {
                bestDriftGear = g;
              }
            }
          }

          if (driftActive && this.throttle > 0.12 && bestDriftGear < this.gear && this.rpm < car.redline * 0.78) {
            this.requestShift(bestDriftGear, false);
          } else if (
            this.gear > 1 &&
            curGearWheelRpm < this.getMinEngagementRpm(this.gear) * 0.94
          ) {
            this.requestShift(this.gear - 1, false);
          } else {
            const holdInCorner =
              (driftActive || Math.abs(this.latG) > 0.72) &&
              this.rpm < car.redline * (driftActive ? 0.965 : 0.955);
            const upRpm = lerp(car.redline * 0.58, car.redline * 0.93, clamp(this.throttle, 0, 1));
            const downRpm =
              this.brake > 0.35
                ? car.redline * 0.56
                : this.throttle > 0.85
                  ? car.redline * 0.52
                  : car.redline * 0.36;

            if (!holdInCorner && this.gear < 6 && this.rpm >= upRpm && this.throttle > 0.08) {
              const nextProj = this.getWheelRpmForGear(
                this.gear + 1,
                Math.max(0, this.vLong),
                finalDriveRatio
              );
              if (nextProj >= this.getMinEngagementRpm(this.gear + 1) * 1.15) {
                this.requestShift(this.gear + 1, false);
              }
            } else if (this.gear > 1 && this.rpm <= downRpm) {
              if (
                this.gear > 2 &&
                (this.throttle > 0.85 || this.brake > 0.45) &&
                this.getWheelRpmForGear(
                  this.gear - 2,
                  Math.max(0, this.vLong),
                  finalDriveRatio
                ) <=
                  car.redline * 0.84
              ) {
                this.requestShift(this.gear - 2, false);
              } else {
                this.requestShift(this.gear - 1, false);
              }
            }
          }
        }
      }

      // Induction-specific torque curve
      const rpmNorm = clamp(
        (this.rpm - car.idleRpm) / (car.redline - car.idleRpm),
        0,
        1
      );
      let torqueShape;
      if (car.induction === 'na') {
        // Smooth linear naturally aspirated pull with responsive low-end torque
        torqueShape = 0.78 + 0.24 * Math.pow(rpmNorm, 0.68);
      } else if (car.induction === 'supercharger') {
        // Immediate flat belt-driven low-to-top pull
        torqueShape = 0.90 + 0.16 * Math.sin(clamp(rpmNorm * 1.05, 0, 1) * Math.PI * 0.78);
      } else {
        // Responsive modern turbo with smooth mid-range boost swell
        const baseCurve = 0.74 + 0.24 * Math.sin(clamp(rpmNorm * 1.12, 0, 1) * Math.PI * 0.85);
        torqueShape = baseCurve * (0.94 + this.boostPsi * 0.11);
      }
      const activeRatio =
        this.gear === -1 ? REVERSE_RATIO : GEAR_RATIOS[this.gear] || GEAR_RATIOS[1];
      const peakTorqueNm = (car.baseHP * powerMult * 7127) / (car.redline * 0.82);
      const isDisengaged = this.shiftTimer > 0 && !this.shiftSwapped;
      let driveTorque = isDisengaged
        ? 0
        : this.throttle *
          peakTorqueNm *
          torqueShape *
          activeRatio *
          finalDriveRatio *
          0.92 *
          (0.18 + 0.82 * this.clutchEngagement);
      if (!isDisengaged && this.gear >= 2) {
        const minR = this.getMinEngagementRpm(this.gear);
        const lugFactor =
          curGearWheelRpm < minR
            ? lerp(0.45, 1.0, clamp(curGearWheelRpm / Math.max(minR, 1), 0, 1))
            : 1.0;
        driveTorque *= lugFactor;
      }
      if (!isDisengaged && this.launchBoostTimer > 0) {
        const launchFrac = clamp(this.launchBoostTimer / 1.85, 0, 1);
        const launchGain = car.drivetrain === 'AWD' ? 0.68 : 0.55;
        driveTorque *= 1 + launchGain * Math.pow(launchFrac, 0.7);
      }

      // Brake Override System (BOS): hydraulic brakes always overpower engine drive while moving
      // Standstill S + Space Launch Control staging remains intact via !wantLaunchStage
      if (!wantLaunchStage && !this.launchControlArmed && this.brake > 0.08) {
        const brakeOverride = clamp(1 - this.brake * 1.18, 0.04, 1.0);
        driveTorque *= brakeOverride;
        if (this.brake > 0.45 && Math.abs(this.vLong) > 2.0) {
          this.launchBoostTimer = 0;
        }
      }

      // Snappy reverse torque & ~70 km/h reverse speed limiter
      if (this.gear === -1) {
        const revSpeed = Math.max(0, -this.vLong);
        const revLimiter = clamp(1 - (revSpeed - 16.5) / 3.0, 0, 1);
        driveTorque *= 0.78 * revLimiter;
      }

      // Longitudinal force & pulsing fuel-cut rev-limiter
      let fDrive = this.launchControlArmed ? 0 : driveTorque / WHEEL_RADIUS;
      // 3-zone slip-angle drive traction loss (Narrow 7-18 deg / Medium 18-30 deg / Large 30-48 deg)
      if (fDrive > 0 && speed > 2.5) {
        let driftDriveFactor = 1.0;
        if (prevAbsSlip > 7) {
          const narrowFloor = isAWD ? 0.92 : 0.88;
          const medFloor = isAWD ? 0.76 : 0.68;
          const largeFloor = isAWD ? 0.58 : 0.50;
          if (prevAbsSlip <= 18) {
            driftDriveFactor = lerp(1.0, narrowFloor, (prevAbsSlip - 7) / 11);
          } else if (prevAbsSlip <= 30) {
            driftDriveFactor = lerp(narrowFloor, medFloor, (prevAbsSlip - 18) / 12);
          } else {
            driftDriveFactor = lerp(medFloor, largeFloor, clamp((prevAbsSlip - 30) / 18, 0, 1));
          }
        }
        const hbDriveFactor = lerp(
          1.0,
          isAWD ? 0.38 : 0.22,
          this.handbrakeBlend
        );
        fDrive *= driftDriveFactor * hbDriveFactor;
      }
      const isOverRedline =
        this.gear > 0 &&
        this.shiftTimer <= 0 &&
        (curGearWheelRpm >= car.redline * 0.985 || this.rpm >= car.redline * 0.988);
      this.fuelCutActive = isOverRedline;
      if (isOverRedline) {
        this.fuelCutPhase += dt * 92;
        this.fuelCutPulse = Math.sin(this.fuelCutPhase) > -0.15;
        this.rpm = this.fuelCutPulse ? car.redline * 0.968 : car.redline * 0.996;
        // Hold drive force steadily at 0 on rev-limiter instead of 15 Hz hammering on longitudinal acceleration
        fDrive = 0;
      } else {
        this.fuelCutPhase = 0;
        this.fuelCutPulse = false;
      }

      // Compression engine braking when lifting off throttle or under fuel-cut (clutch-coupled)
      let fEngineBrake = 0;
      if (!this.launchControlArmed && Math.abs(this.vLong) > 0.5 && this.shiftTimer <= 0) {
        let coastFrac = clamp(1 - this.throttle * 1.45, 0, 1);
        let overRevScale = 1.0;
        if (this.fuelCutActive && curGearWheelRpm > car.redline) {
          coastFrac = Math.max(coastFrac, 0.35);
          overRevScale = 1 + clamp((curGearWheelRpm - car.redline) / (car.redline * 0.2), 0, 0.25);
        }
        const gearBrakeScale = this.gear === -1 ? 0.55 : 1.0;
        const engineDragNm =
          coastFrac *
          (0.18 + rpmNorm * 0.42) *
          peakTorqueNm *
          0.58 *
          gearBrakeScale *
          overRevScale;
        fEngineBrake =
          -Math.sign(this.vLong) *
          ((engineDragNm * Math.abs(activeRatio) * finalDriveRatio * this.clutchEngagement) /
            WHEEL_RADIUS);
      }

      // Aero downforce computed before braking so high-speed ABS uses live downforce load
      const g = 9.81;
      const downforceN = 0.5 * 1.225 * (0.45 + aeroNorm * 1.35) * car.baseAero * speed * speed;
      const preAeroLoad = (downforceN / (car.mass * g)) * 0.45;

      // Braking force (4-wheel foot brake with selective wheel-lockup ABS)
      const rawBrakeDemand = this.brake * car.mass * 14.0;
      const steerDemand = Math.min(1, Math.abs(this.steerAngle) / Math.max(maxSteerRad, 0.08));
      const prevAlphaRatio = clamp(
        Math.abs(prevSlipRad) / Math.max((tires.slipPeakDeg * Math.PI) / 180, 0.08),
        0,
        1
      );
      const steerLoad = clamp(prevAlphaRatio * 0.6 + steerDemand * 0.4, 0, 1);
      const brakeGripCapacity =
        car.mass *
        g *
        tires.peakGrip *
        surfaceGrip *
        (1.14 + preAeroLoad * 0.62) *
        (1 - steerLoad * 0.30);
      let fBrake = 0;
      if (this.brake > 0.01 && Math.abs(this.vLong) > 0.4) {
        const lockRatio = rawBrakeDemand / Math.max(brakeGripCapacity, 1);
        const excessDemand = lockRatio - 0.97;
        if (excessDemand > 0 && speedKmh > 24 && this.gear > 0) {
          this.brakeLockSlip = clamp(this.brakeLockSlip + dt * excessDemand * 5.2, 0, 1);
        } else {
          this.brakeLockSlip = Math.max(0, this.brakeLockSlip - dt * 4.8);
        }

        const wantAbs =
          speedKmh > 24 &&
          this.brake > 0.45 &&
          this.gear > 0 &&
          (this.absActive ? this.brakeLockSlip > 0.05 : this.brakeLockSlip > 0.16);
        if (wantAbs) {
          this.absActive = true;
          this.absIntensity = clamp(this.brakeLockSlip * 1.15, 0.18, 1.0);
          this.absPhase += dt * 84;
          this.absModFactor = 0.89 + 0.11 * Math.sin(this.absPhase);
          if (Math.sin(this.absPhase) < -0.3) {
            this.brakeLockSlip = Math.max(0, this.brakeLockSlip - dt * 1.6);
          }
          const effBrakeMag = Math.min(rawBrakeDemand, brakeGripCapacity * 0.985) * this.absModFactor;
          fBrake = -Math.sign(this.vLong) * effBrakeMag;
        } else {
          this.absActive = false;
          this.absIntensity = lerp(this.absIntensity, 0, clamp(dt * 14, 0, 1));
          this.absModFactor = 1.0;
          fBrake = -Math.sign(this.vLong) * Math.min(rawBrakeDemand, brakeGripCapacity);
        }
      } else {
        if (this.brake > 0.01 && Math.abs(this.vLong) <= 0.4) {
          this.vLong = 0;
          if (!wantLaunchStage && this.brake > 0.12) {
            fDrive = 0;
          }
        }
        this.absActive = false;
        this.absIntensity = 0;
        this.absModFactor = 1.0;
        this.brakeLockSlip = 0;
      }

      // Mechanical rear-wheel handbrake drag tailored to active drift logic
      const dLogic = this.driftLogic || 'torque_vector';
      const hbDragG = dLogic === 'apex_bite' ? 3.5 : dLogic === 'torque_vector' ? 3.8 : 4.6;
      const fHandbrake =
        this.handbrakeBlend > 0.01 && Math.abs(this.vLong) > 0.5
          ? -Math.sign(this.vLong) * this.handbrakeBlend * car.mass * hbDragG
          : 0;

      // Aero drag, tire rolling resistance & drivetrain viscous drag
      const aeroAreaDrag = 0.31 + aeroNorm * 0.085;
      const fAeroDrag = -0.5 * 1.225 * aeroAreaDrag * 2.15 * this.vLong * Math.abs(this.vLong);
      const crr = this.surface === 'offtrack' ? 0.11 : this.surface === 'kerb' ? 0.032 : 0.024;
      const fRolling =
        Math.abs(this.vLong) > 0.15
          ? -Math.sign(this.vLong) * crr * car.mass * g - this.vLong * rollingDrag * car.mass * 0.9
          : 0;

      const sinHPre = Math.sin(this.heading);
      const cosHPre = Math.cos(this.heading);
      const gradeSin = clamp(
        tInfo.tangent.y * (tInfo.tangent.x * sinHPre + tInfo.tangent.z * cosHPre),
        -0.32,
        0.32
      );
      const fSlope = -car.mass * g * gradeSin;

      const fLongTotal = fDrive + fBrake + fHandbrake + fEngineBrake + fAeroDrag + fRolling + fSlope;
      const aLong = fLongTotal / car.mass;

      // Weight transfer (m/s^2 -> front/rear axle load normalized around 0.5)
      const loadTransfer = clamp((aLong / g) * 0.068, -0.068, 0.068);
      const aeroLoad = preAeroLoad;
      const frontLoad = clamp(0.5 - loadTransfer + aeroLoad * 0.44, 0.32, 0.74);
      const rearLoad = clamp(0.5 + loadTransfer + aeroLoad * 0.56, 0.28, 0.78);

      // Lateral tire dynamics (conservative circuit grip; zero lateral force at standstill)
      const Lf = 1.28;
      const Lr = 1.38;
      const vxDenom = Math.max(Math.abs(this.vLong), 2.8);
      const vLatF = this.vLat - Lf * this.yawRate;
      const vLatR = this.vLat + Lr * this.yawRate;

      const latActive = clamp((speed - 0.12) / 2.2, 0, 1);
      const steerSign = this.vLong >= 0 ? 1 : -1;
      const steerEff = this.steerAngle * clamp(Math.abs(this.vLong) / 2.2, 0, 1) * steerSign;
      const alphaF = latActive * (Math.atan2(vLatF, vxDenom) - steerEff);
      const alphaR = latActive * Math.atan2(vLatR, vxDenom);

      const slipPeakRad = (tires.slipPeakDeg * Math.PI) / 180;
      const baseCornerG = 15.9 * car.baseFrontGrip * tires.peakGrip * surfaceGrip;

      const turnInFactor = 1 + (car.baseTurnIn - 1) * 0.45;
      const frontBiteBoost =
        dLogic === 'apex_bite'
          ? 1 + this.handbrakeBlend * 0.18 + (speed > 7 && prevAbsSlip > 9.5 ? 0.06 : 0)
          : dLogic === 'torque_vector'
            ? 1 + this.handbrakeBlend * 0.10
            : 1.0;
      let frontPeak =
        baseCornerG *
        (frontLoad * 2.0) *
        (0.96 + suspNorm * 0.06) *
        turnInFactor *
        frontBiteBoost;
      if (isFF && this.throttle > 0.12 && speed > 5) {
        const ffPush = this.throttle * clamp(Math.abs(alphaF) / (slipPeakRad * 1.6), 0, 1);
        frontPeak *= lerp(1.0, 0.82, ffPush);
      }

      const carSlipRad = speed > 4 ? Math.atan2(this.vLat, Math.max(this.vLong, 2.5)) : 0;
      const absSlipDeg = Math.abs((carSlipRad * 180) / Math.PI);

      // Active High-Speed TCS / ESC (prevents unintended lift-off / trail-brake drift; yields on handbrake)
      const highSpeedFrac = clamp((speedKmh - 50) / 110, 0, 1);
      const safeSlipDeg = lerp(7.5, 3.8, highSpeedFrac);
      const slipExcess = clamp((absSlipDeg - safeSlipDeg) / 7.5, 0, 1);
      const rearSat =
        clamp((Math.abs(alphaR) - slipPeakRad * 0.88) / (slipPeakRad * 0.75), 0, 1) *
        (0.35 + 0.65 * highSpeedFrac);
      const tcsDemand = Math.max(slipExcess, rearSat);
      const tcsEligible =
        this.tcsEnabled &&
        !this.launchControlArmed &&
        !this.intentionalDriftLock &&
        this.gear > 0 &&
        speedKmh > 42 &&
        this.handbrakeBlend < 0.15;

      if (tcsEligible && tcsDemand > 0.06) {
        this.tcsActive = true;
        this.tcsIntensity = clamp(
          lerp(this.tcsIntensity, tcsDemand, clamp(dt * 14, 0, 1)),
          0.15,
          1.0
        );
      } else {
        this.tcsActive = false;
        this.tcsIntensity = lerp(this.tcsIntensity, 0, clamp(dt * 12, 0, 1));
      }

      const tcsRelax = 1 - this.tcsIntensity * 0.75;

      // Subtle conservative trail-braking rotation (never spins the car under normal braking)
      const trailBrakeFree =
        this.brake *
        Math.abs(rawSteer) *
        clamp((0.62 - brakeFrontFrac) * 0.20, 0.01, 0.04) *
        tcsRelax;

      // Conservative power-on throttle oversteer
      const powerOversteer =
        this.throttle *
        (car.drivetrain === 'FR' ? 0.06 : car.drivetrain === 'RR' ? 0.035 : 0.02) *
        (0.3 + driftNorm * 0.7) *
        tcsRelax;

      // Kamm's Friction Circle rear tire grip + gradual breakaway + gentle recovery intent
      const slipKinetic = clamp(
        (Math.abs(alphaR) - slipPeakRad * 0.95) / (slipPeakRad * 2.4),
        0,
        1
      );
      const rearDriveSplit = car.drivetrain === 'AWD' ? lerp(0.58, 0.76, driftNorm) : 1.0;
      const driveSpinLoad =
        this.throttle * rearDriveSplit * (0.36 + driftNorm * 0.25) * slipKinetic;
      const kammLatFactor = Math.sqrt(Math.max(0.54, 1.0 - driveSpinLoad * driveSpinLoad));
      const hbMinRear = dLogic === 'apex_bite' ? 0.50 : dLogic === 'torque_vector' ? 0.46 : 0.42;
      const handbrakeLatFactor = lerp(1.0, hbMinRear, this.handbrakeBlend);
      const slipCatch =
        dLogic === 'rear_lock' && absSlipDeg > 23
          ? clamp((absSlipDeg - 23) / 15, 0, 1)
          : 0;

      const isSteerInto = rawSteer * carSlipRad < -0.01 ? Math.abs(rawSteer) : 0;
      const isCounterSteer = rawSteer * carSlipRad > 0.01 ? Math.abs(rawSteer) : 0;
      const nearCenterFade = clamp((absSlipDeg - 6.5) / 6.0, 0, 1);
      const counterStraighten =
        isCounterSteer > 0.1 && (absSlipDeg < 14.0 || this.throttle < 0.18)
          ? isCounterSteer
          : 0;
      const poweredHold =
        this.intentionalDriftLock && this.throttle > 0.18 && speed > 6
          ? clamp((this.throttle - 0.15) / 0.55, 0, 1) *
            nearCenterFade *
            (1 - counterStraighten * 0.88) *
            (0.60 + isSteerInto * 0.40)
          : 0;
      const sustainFloor = isFF
        ? 0.98
        : isAWD
          ? 0.89
          : clamp(0.87 - baseTorqueNorm * 0.09, 0.74, 0.86);
      const sustainRearFactor = lerp(1.0, sustainFloor, poweredHold);

      const isLiftRecover =
        !this.intentionalDriftLock &&
        this.throttle < 0.12 &&
        this.handbrakeBlend < 0.08 &&
        this.driftGraceTimer <= 0
          ? clamp(1 - this.throttle / 0.12, 0, 1)
          : 0;
      const centerStraighten =
        absSlipDeg > 3.0 &&
        absSlipDeg < 12.0 &&
        isSteerInto < 0.05 &&
        this.driftGraceTimer <= 0 &&
        this.handbrakeBlend < 0.08
          ? clamp((12.0 - absSlipDeg) / 7.0, 0, 1) * 0.65
          : 0;
      const straightenAssist =
        poweredHold < 0.25 && this.handbrakeBlend < 0.08 && speed > 5
          ? Math.max(counterStraighten * 0.90, centerStraighten)
          : 0;
      const recoveryIntent =
        absSlipDeg > 9.0 && speed > 5 && this.handbrakeBlend < 0.12
          ? Math.max(
              straightenAssist,
              poweredHold < 0.35 ? Math.max(isCounterSteer * 0.72, isLiftRecover * 0.08) : 0
            )
          : 0;

      const normalRearFactor =
        lerp(1.08, 1.01, driftNorm) -
        trailBrakeFree -
        powerOversteer +
        this.tcsIntensity * 0.12 +
        recoveryIntent * 0.08;
      let rearPeak =
        15.9 *
        car.baseRearGrip *
        tires.peakGrip *
        surfaceGrip *
        (rearLoad * 2.0) *
        clamp(normalRearFactor * kammLatFactor * handbrakeLatFactor * sustainRearFactor, 0.32, 1.24);
      if (slipCatch > 0) {
        rearPeak *= 1 + slipCatch * 0.24;
      }

      const fyF_g = tireCurve(
        alphaF,
        frontPeak,
        tires.slideRetention,
        slipPeakRad * (0.95 + (1 - suspNorm) * 0.12)
      );
      const baseRearRet = Math.max(0.86, Math.min(0.95, tires.slideRetention + driftNorm * 0.05));
      const fyR_g = tireCurve(
        alphaR,
        rearPeak,
        lerp(baseRearRet, 0.84, poweredHold),
        slipPeakRad * (1.0 + driftNorm * 0.08)
      );

      const fyF = fyF_g * car.mass * 0.5;
      const fyR = fyR_g * car.mass * 0.5;

      // Natural yaw moment, progressive yaw damping, ESC counter-yaw, recovery & spin ceiling
      const izz = car.mass * 1.55;
      let yawTorque = -Lf * fyF * Math.cos(this.steerAngle) + Lr * fyR;

      const baseYawDamp = lerp(2100, 3200, clamp((absSlipDeg - 12) / 28, 0, 1));
      const handbrakeDampScale = lerp(1.0, 0.52, this.handbrakeBlend);
      yawTorque -= this.yawRate * baseYawDamp * handbrakeDampScale;
      if (this.brake > 0.15) yawTorque -= this.yawRate * this.brake * 1800;
      if (this.absActive) yawTorque -= this.yawRate * this.absIntensity * 950;
      if (speedKmh > 110 && absSlipDeg < 5.0 && this.handbrakeBlend < 0.1) {
        yawTorque -= this.yawRate * hiSpdSteer * 850;
      }
      if (this.tcsIntensity > 0.02) {
        const escYaw =
          -Math.sign(carSlipRad) * this.tcsIntensity * car.mass * lerp(4.2, 8.8, highSpeedFrac) -
          this.yawRate * this.tcsIntensity * lerp(1900, 3800, highSpeedFrac);
        yawTorque += escYaw;
      }
      if (recoveryIntent > 0.08) {
        const recScale = clamp((absSlipDeg - 9.0) / 22.0, 0, 1) * recoveryIntent;
        yawTorque +=
          -Math.sign(carSlipRad) * recScale * car.mass * 3.2 -
          this.yawRate * recoveryIntent * 1150;
      }

      const spinCeilingDeg = isRWD ? 42 : 35;
      if (absSlipDeg > spinCeilingDeg && speed > 7) {
        const spinExcess = clamp((absSlipDeg - spinCeilingDeg) / 10, 0, 2.0);
        const spinningDeeper = this.yawRate * carSlipRad > 0;
        if (spinningDeeper) {
          // Stop extreme outward spin cleanly without slingshot rebound back to 0 deg
          yawTorque -= this.yawRate * spinExcess * 3000;
        }
        const restoreExcess = clamp((absSlipDeg - spinCeilingDeg) / 14, 0, 1.5);
        yawTorque +=
          -Math.sign(carSlipRad) * restoreExcess * car.mass * 2.4 -
          this.yawRate * restoreExcess * 1200;
      }

      // Bounded Shift initiation yaw + full-authority closed-loop active-diff equilibrium PD controller
      if (speed > 5 && this.handbrakeBlend > 0.02) {
        const hbFade = clamp(1 - Math.max(0, absSlipDeg - 14) / 16, 0.15, 1.0);
        const tuckScale =
          (dLogic === 'apex_bite' ? 3.8 : dLogic === 'torque_vector' ? 2.7 : 2.2) * hbFade;
        yawTorque += -rawSteer * this.handbrakeBlend * car.mass * tuckScale;
        if (this.handbrakeBlend > 0.15 && Math.abs(this.yawRate) > 1.05 && this.yawRate * carSlipRad > 0) {
          yawTorque -= this.yawRate * 2800;
        }
      }
      if (
        dLogic === 'torque_vector' &&
        this.intentionalDriftLock &&
        speed > 7 &&
        this.throttle > 0.18 &&
        absSlipDeg >= 6.0 &&
        this.handbrakeBlend < 0.25
      ) {
        const fLatPre = fyF * Math.cos(this.steerAngle) + fyR;
        const cornerRate = fLatPre / (car.mass * Math.max(this.vLong, 6.0));
        const driftSign = Math.sign(carSlipRad);
        const maxTargetDeg = isRWD ? 43 : isAWD ? 27 : 22;
        const targetRad = (clamp(this.driftTargetDeg || absSlipDeg, 0, maxTargetDeg) * Math.PI) / 180;
        const betaErrRad = driftSign * targetRad - carSlipRad;
        const kpBeta = isCounterSteer > 0.08 ? 3.4 : isRWD ? 2.8 : 2.5;
        const desiredYawRate = -cornerRate + clamp(betaErrRad * kpBeta, -1.35, 1.35);
        const yawErr = desiredYawRate - this.yawRate;
        const tvAuthority = clamp((this.throttle - 0.14) / 0.35, 0, 1);
        const tvYawTorque =
          clamp(yawErr * car.mass * 7.5, -car.mass * 14.0, car.mass * 14.0);
        yawTorque = lerp(yawTorque, tvYawTorque, tvAuthority * 0.80);
      }
      if (slipCatch > 0) {
        yawTorque -= this.yawRate * slipCatch * 1400;
      }

      const yawAccel = yawTorque / izz;
      const fLatTotal = fyF * Math.cos(this.steerAngle) + fyR;

      // Softened 3-zone slip-angle tire-scrub drag + steered front-wheel drag + low-speed forward carry
      let scrubCoeff = 0.08;
      let frontDragCoeff = 0.12;
      if (absSlipDeg > 7) {
        if (absSlipDeg <= 18) {
          const t = (absSlipDeg - 7) / 11;
          scrubCoeff = lerp(0.07, 0.13, t);
          frontDragCoeff = lerp(0.12, 0.14, t);
        } else if (absSlipDeg <= 30) {
          const t = (absSlipDeg - 18) / 12;
          scrubCoeff = lerp(0.13, 0.26, t);
          frontDragCoeff = lerp(0.14, 0.22, t);
        } else {
          const t = clamp((absSlipDeg - 30) / 18, 0, 1);
          scrubCoeff = lerp(0.26, 0.44, t);
          frontDragCoeff = lerp(0.22, 0.34, t);
        }
      }
      if (this.throttle > 0.35 && absSlipDeg > 22 && speedKmh < 75) {
        scrubCoeff *= lerp(0.62, 1.0, clamp((speedKmh - 32) / 43, 0, 1));
      }
      const fFrontSteerDrag = -Math.abs(fyF * Math.sin(this.steerAngle)) * frontDragCoeff;
      const fScrub = -Math.abs(fLatTotal * Math.sin(carSlipRad)) * scrubCoeff + fFrontSteerDrag;

      let fTcsLong = 0;
      if (this.tcsActive && this.vLong > 5) {
        if (fDrive > 0 && this.throttle > 0.35 && this.launchBoostTimer <= 0) {
          fTcsLong -= fDrive * this.tcsIntensity * 0.45;
        }
        fTcsLong -= this.tcsIntensity * car.mass * 0.85;
      }

      // Integrate body-frame velocities
      const dvLong = (fLongTotal + fTcsLong + fScrub) / car.mass - this.vLat * this.yawRate;
      const dvLat = fLatTotal / car.mass + this.vLong * this.yawRate;

      this.vLong += dvLong * dt;
      this.vLat += dvLat * dt;
      if (recoveryIntent > 0.08) {
        this.vLat *= Math.exp(-dt * recoveryIntent * 0.85);
      }

      // Logic-specific lateral washout control & corner push
      if (speed > 6) {
        if (dLogic === 'apex_bite' && (slideFactor > 0.15 || this.handbrakeBlend > 0.1)) {
          const biteAmt = Math.max(this.handbrakeBlend, slideFactor);
          this.vLat *= Math.exp(-dt * 0.75 * biteAmt);
          this.vLat += rawSteer * Math.max(this.handbrakeBlend, slideFactor * 0.6) * dt * 2.2;
        } else if (dLogic === 'torque_vector' && absSlipDeg > 7.5) {
          const washThresh = isRWD ? 36 : 27;
          const excessWash = clamp((absSlipDeg - washThresh) / 14, 0, 1);
          if (poweredHold > 0.20) {
            if (isAWD && absSlipDeg <= 27) {
              // AWD 4-wheel crab-walk carries sideways smoothly without lateral washout collapse
            } else {
              const sustainWashDamp = lerp(0.0, 0.55, excessWash);
              this.vLat *= Math.exp(-dt * sustainWashDamp);
            }
          } else {
            const vecActive = Math.max(this.handbrakeBlend * 0.55, straightenAssist);
            if (vecActive > 0.04 || excessWash > 0) {
              const dampRate = lerp(0.45, 1.25, Math.max(excessWash, straightenAssist));
              this.vLat *= Math.exp(-dt * dampRate * Math.max(vecActive, excessWash));
            }
          }
        } else if (dLogic === 'rear_lock' && slipCatch > 0) {
          this.vLat *= Math.exp(-dt * slipCatch * 1.1);
        }
      }

      this.yawRate += yawAccel * dt;

      // Hard safety cap for reverse speed (~70.2 km/h)
      if (this.gear === -1 && this.vLong < -19.5) {
        this.vLong = -19.5;
      }

      // Low-speed standstill lock & Ackermann kinematic blend (never rotates in place)
      if (this.launchControlArmed || (speed < 0.2 && this.throttle < 0.05 && Math.abs(fDrive) < 10)) {
        this.vLong = 0;
        this.vLat = 0;
        this.yawRate = 0;
      } else if (speed < 3.5) {
        const kinBlend = clamp(1 - (speed - 0.2) / 3.3, 0, 1);
        const kinYaw = -(this.vLong / (Lf + Lr)) * Math.tan(this.steerAngle);
        this.yawRate = lerp(this.yawRate, kinYaw, clamp(dt * 14 * kinBlend, 0, 1));
        this.vLat *= Math.exp(-dt * (6 + 10 * kinBlend));
      }

      // World position & heading integration
      this.heading += this.yawRate * dt;
      const sinH = Math.sin(this.heading);
      const cosH = Math.cos(this.heading);
      const rightX = -cosH;
      const rightZ = sinH;

      const vxWorld = this.vLong * sinH + this.vLat * rightX;
      const vzWorld = this.vLong * cosH + this.vLat * rightZ;

      this.x += vxWorld * dt;
      this.z += vzWorld * dt;

      // Exact exterior-body OBB wall/barrier collision response with elastic bounce
      const postInfo = this.resolveWallCollision(dt, false);

      // Smooth Y elevation & visual road grade pitch from track surface
      this.y = lerp(this.y, postInfo.centerPoint.y, clamp(dt * 24, 0, 1));
      const postGrade = clamp(
        postInfo.tangent.y * (postInfo.tangent.x * sinH + postInfo.tangent.z * cosH),
        -0.32,
        0.32
      );
      this.slopePitch = lerp(this.slopePitch, -Math.asin(postGrade), clamp(dt * 14, 0, 1));

      // Telemetry outputs
      this.wheelSpin += (this.vLong / WHEEL_RADIUS) * dt;
      if (this.handbrakeBlend <= 0.5) {
        this.rearWheelSpin += (this.vLong / WHEEL_RADIUS) * dt;
      }
      const rawLongG = clamp((fLongTotal + fTcsLong + fScrub) / (car.mass * g), -2.5, 2.5);
      this.longG = lerp(this.longG, rawLongG, clamp(dt * 9.5, 0, 1));
      this.latG = clamp(fLatTotal / (car.mass * g), -2.8, 2.8);

      const suspStiff = lerp(1.35, 0.72, suspNorm);
      this.pitch = lerp(this.pitch, -this.longG * 0.028 * suspStiff, clamp(dt * 7.5, 0, 1));
      this.roll = lerp(this.roll, this.latG * 0.044 * suspStiff, clamp(dt * 12, 0, 1));

      this.frontSlip = clamp(Math.abs(alphaF) / 0.35, 0, 1.5);
      const launchWheelspin =
        this.launchBoostTimer > 1.05
          ? lerp(0.25, 0.95, clamp((this.launchBoostTimer - 1.05) / 0.8, 0, 1))
          : 0;
      this.rearSlip = clamp(Math.abs(alphaR) / 0.35 + launchWheelspin, 0, 1.5);
      this.slipAngleDeg = speed > 4.5 ? (carSlipRad * 180) / Math.PI : 0;
      this.isDrifting = speed > 7 && Math.abs(this.slipAngleDeg) > 9.5;
      this.driftDir = this.isDrifting ? -Math.sign(this.slipAngleDeg) : 0;

      if (this.isDrifting) {
        this.driftDuration += dt;
        const absD = Math.abs(this.slipAngleDeg);
        if (absD < 12) this.driftZone = 'shallow';
        else if (absD <= 28) this.driftZone = 'optimal';
        else if (absD <= 38) this.driftZone = 'deep';
        else this.driftZone = 'over';
      } else {
        this.driftDuration = 0;
        this.driftZone = 'none';
      }

      // 4-wheel vertical load & combined grip-circle demand telemetry
      const latTransfer = clamp(this.latG * 0.24, -0.34, 0.34);
      const flLoad = clamp(frontLoad * (1 + latTransfer), 0.08, 1.0);
      const frLoad = clamp(frontLoad * (1 - latTransfer), 0.08, 1.0);
      const rlLoad = clamp(rearLoad * (1 + latTransfer), 0.08, 1.0);
      const rrLoad = clamp(rearLoad * (1 - latTransfer), 0.08, 1.0);

      const fLatDem = Math.abs(alphaF) / Math.max(slipPeakRad, 0.05);
      const rLatDem = Math.abs(alphaR) / Math.max(slipPeakRad, 0.05);
      const absBrakeMod = this.absActive ? 0.86 + 0.10 * Math.sin(this.absPhase) : 1.0;
      const fLongDem =
        this.brake * brakeFrontFrac * 1.15 * absBrakeMod +
        (car.drivetrain === 'AWD' ? this.throttle * 0.25 : 0);
      const rLongDem =
        this.brake * (1 - brakeFrontFrac) * 0.9 * absBrakeMod +
        this.throttle * (car.drivetrain === 'AWD' ? 0.35 : 0.55) +
        this.handbrakeBlend * 0.95;

      const outerBiasL = 1 + Math.max(0, latTransfer) * 0.35;
      const outerBiasR = 1 + Math.max(0, -latTransfer) * 0.35;
      this.wheels.fl.load = flLoad;
      this.wheels.fl.grip = clamp(Math.hypot(fLatDem * outerBiasL, fLongDem), 0, 1.3);
      this.wheels.fr.load = frLoad;
      this.wheels.fr.grip = clamp(Math.hypot(fLatDem * outerBiasR, fLongDem), 0, 1.3);
      this.wheels.rl.load = rlLoad;
      this.wheels.rl.grip = clamp(Math.hypot(rLatDem * outerBiasL, rLongDem), 0, 1.3);
      this.wheels.rr.load = rrLoad;
      this.wheels.rr.grip = clamp(Math.hypot(rLatDem * outerBiasR, rLongDem), 0, 1.3);

      if (!this.launchControlArmed) {
        this.updateOverrunAndInduction(dt, rpmNorm, this.fuelCutActive);
      } else {
        if (this.flameTimer > 0) this.flameTimer = Math.max(0, this.flameTimer - dt);
        this.prevThrottle = this.throttle;
      }

      // Update lap & sector progress when race is active
      let completedLap = null;
      if (isRaceActive && !this.raceFinished) {
        completedLap = this.updateLapProgress(dt, postInfo.s);
      }
      return completedLap;
    }

    updateLapProgress(dt, s) {
      this.lapTime += dt;
      this.totalTime += dt;

      // Record current bucket time for live delta
      const bucket = Math.min(DELTA_BUCKETS - 1, Math.floor(s * DELTA_BUCKETS));
      if (this.currentSplitTable[bucket] === 0 || this.lapTime < this.currentSplitTable[bucket]) {
        this.currentSplitTable[bucket] = this.lapTime;
      }

      if (this.bestSplitTable && this.bestSplitTable[bucket] > 0) {
        this.liveDelta = this.lapTime - this.bestSplitTable[bucket];
      }

      // Checkpoint flags (0.25, 0.50, 0.75) to prevent reverse lap cheating
      if (s > 0.22 && s < 0.35) this.checkpointsHit |= 1;
      if (s > 0.48 && s < 0.62 && (this.checkpointsHit & 1)) this.checkpointsHit |= 2;
      if (s > 0.72 && s < 0.88 && (this.checkpointsHit & 2)) this.checkpointsHit |= 4;

      // Sectors at 0.333 and 0.666
      if (this.sectorIndex === 0 && s >= 0.333 && s < 0.5 && (this.checkpointsHit & 1)) {
        const secT = this.lapTime - this.sectorStartTime;
        this.sectorTimes[0] = secT;
        if (this.bestSectors[0] === null || secT < this.bestSectors[0]) this.bestSectors[0] = secT;
        this.sectorIndex = 1;
        this.sectorStartTime = this.lapTime;
      } else if (this.sectorIndex === 1 && s >= 0.666 && s < 0.85 && (this.checkpointsHit & 2)) {
        const secT = this.lapTime - this.sectorStartTime;
        this.sectorTimes[1] = secT;
        if (this.bestSectors[1] === null || secT < this.bestSectors[1]) this.bestSectors[1] = secT;
        this.sectorIndex = 2;
        this.sectorStartTime = this.lapTime;
      }

      // Continuous totalProgress for race standings
      let ds = s - this.prevS;
      if (ds < -0.5) ds += 1;
      if (ds > 0.5) ds -= 1;
      this.totalProgress = (this.lap - 1) + s;

      // Detect finish line wrap (prevS > 0.85 -> s < 0.15)
      let completedLap = null;
      if (this.prevS > 0.82 && s < 0.18 && this.checkpointsHit === 7) {
        const sec3 = this.lapTime - this.sectorStartTime;
        this.sectorTimes[2] = sec3;
        if (this.bestSectors[2] === null || sec3 < this.bestSectors[2]) this.bestSectors[2] = sec3;

        const finishedTime = this.lapTime;
        this.lastLap = finishedTime;
        let isNewBest = false;
        if (this.bestLap === null || finishedTime < this.bestLap) {
          this.bestLap = finishedTime;
          this.bestSplitTable = new Float32Array(this.currentSplitTable);
          isNewBest = true;
        }

        completedLap = {
          lapNumber: this.lap,
          lapTime: finishedTime,
          isNewBest
        };

        this.lap += 1;
        this.lapTime = 0;
        this.sectorIndex = 0;
        this.sectorStartTime = 0;
        this.sectorTimes = [null, null, null];
        this.checkpointsHit = 0;
        this.currentSplitTable.fill(0);
        this.totalProgress = (this.lap - 1) + s;
      }

      this.prevS = s;
      return completedLap;
    }

    resolveWallCollision(dt, silent) {
      let postInfo = this.track.query(this.x, this.z, this.splineIndex);
      this.splineIndex = postInfo.index;
      this.surface = postInfo.surface;
      this.trackInfo = postInfo;

      const sinH = Math.sin(this.heading);
      const cosH = Math.cos(this.heading);
      const fx = sinH;
      const fz = cosH;
      const rx = -cosH;
      const rz = sinH;
      const nrX = postInfo.right.x;
      const nrZ = postInfo.right.z;
      const wallDist = postInfo.wallDist;

      // Test all 4 exterior car corners against both guardrails
      let maxPen = 0;
      let hitWallSign = 0;
      const corners = [];
      for (let si = -1; si <= 1; si += 2) {
        for (let sj = -1; sj <= 1; sj += 2) {
          const ox = si * this.halfWid * rx + sj * this.halfLen * fx;
          const oz = si * this.halfWid * rz + sj * this.halfLen * fz;
          const cornerSigned = postInfo.signedOffset + (ox * nrX + oz * nrZ);
          const penR = cornerSigned - wallDist;
          const penL = -wallDist - cornerSigned;
          if (penR > 0 || penL > 0) {
            const pen = Math.max(penR, penL);
            const sign = penR >= penL ? 1 : -1;
            corners.push({ ox, oz, pen, sign });
            if (pen > maxPen) {
              maxPen = pen;
              hitWallSign = sign;
            }
          }
        }
      }

      if (maxPen > 0 && hitWallSign !== 0) {
        // Outward normal pointing back toward track center
        const nx = -hitWallSign * nrX;
        const nz = -hitWallSign * nrZ;

        // Average corners near deepest penetration for realistic lever arm
        let sumOx = 0;
        let sumOz = 0;
        let count = 0;
        for (let i = 0; i < corners.length; i++) {
          const c = corners[i];
          if (c.sign === hitWallSign && c.pen >= maxPen - 0.10) {
            sumOx += c.ox;
            sumOz += c.oz;
            count++;
          }
        }
        const contactOx = count > 0 ? sumOx / count : 0;
        const contactOz = count > 0 ? sumOz / count : 0;

        // Push car cleanly inside guardrail by its exterior corner
        this.x += nx * (maxPen + 0.015);
        this.z += nz * (maxPen + 0.015);

        const vxW = this.vLong * fx + this.vLat * rx;
        const vzW = this.vLong * fz + this.vLat * rz;
        const vCx = vxW + this.yawRate * contactOz;
        const vCz = vzW - this.yawRate * contactOx;
        const vRelN = vCx * nx + vCz * nz;
        const izz = this.carDef.mass * 1.55;

        let newVx = vxW;
        let newVz = vzW;
        let closing = 0;

        if (vRelN < 0) {
          closing = -vRelN;
          const e = clamp(0.32 + Math.min(0.16, closing * 0.008), 0.32, 0.48);
          const rCrossN = contactOz * nx - contactOx * nz;
          const invMassEff = 1 / this.carDef.mass + (rCrossN * rCrossN) / izz;
          const jN = -(1 + e) * vRelN / Math.max(invMassEff, 1e-6);

          const tx = -nz;
          const tz = nx;
          const muWall = 0.24;
          const vRelT = vCx * tx + vCz * tz;
          const rCrossT = contactOz * tx - contactOx * tz;
          const invMassEffT = 1 / this.carDef.mass + (rCrossT * rCrossT) / izz;
          const jT = clamp(-vRelT / Math.max(invMassEffT, 1e-6), -muWall * jN, muWall * jN);

          const jx = jN * nx + jT * tx;
          const jz = jN * nz + jT * tz;
          newVx += jx / this.carDef.mass;
          newVz += jz / this.carDef.mass;

          // Guarantee crisp bounce-off instead of getting glued to barrier
          const postN = newVx * nx + newVz * nz;
          if (closing > 1.2 && postN < 1.5) {
            const addN = 1.5 - postN;
            newVx += nx * addN;
            newVz += nz * addN;
          }

          const dYaw = ((contactOz * jx - contactOx * jz) / izz) * 0.68;
          this.yawRate = clamp(this.yawRate + dYaw, -4.0, 4.0);
        }

        // Anti-stick protection when pushing steadily into wall at low speed
        const postRelN = newVx * nx + newVz * nz;
        if (postRelN <= 0.35 && maxPen > 0.01) {
          newVx += nx * 0.65;
          newVz += nz * 0.65;
          const fwdDotWall = fx * (-nx) + fz * (-nz);
          if (fwdDotWall > 0.25) {
            const turnAway = fx * nz - fz * nx;
            const yawSign = Math.abs(turnAway) > 0.05 ? Math.sign(turnAway) : hitWallSign;
            this.heading += yawSign * clamp(dt * 1.4, 0, 0.03);
          }
        }

        const f2x = Math.sin(this.heading);
        const f2z = Math.cos(this.heading);
        const r2x = -f2z;
        const r2z = f2x;
        this.vLong = newVx * f2x + newVz * f2z;
        this.vLat = newVx * r2x + newVz * r2z;

        if (!silent && closing > 1.5) {
          this.wallHitCount += 1;
          this.lastImpactMag = clamp(closing / 24, 0.15, 1.0);
          if (this.impactSoundCooldown <= 0) {
            if (this.pendingImpacts.length < 3) {
              this.pendingImpacts.push({ intensity: this.lastImpactMag, type: 'wall' });
            }
            this.impactSoundCooldown = 0.14;
            this.impactShake = Math.max(this.impactShake, this.lastImpactMag);
          }
        }

        postInfo = this.track.query(this.x, this.z, this.splineIndex);
        this.splineIndex = postInfo.index;
        this.surface = postInfo.surface;
        this.trackInfo = postInfo;
      }

      return postInfo;
    }

    getSpeedKmh() {
      return Math.hypot(this.vLong, this.vLat) * 3.6;
    }
  }

  function resolveCarCollisions(cars) {
    if (!cars || cars.length < 2) return;
    const touched = new Set();

    const getObb = (c) => {
      const sinH = Math.sin(c.heading);
      const cosH = Math.cos(c.heading);
      const fx = sinH;
      const fz = cosH;
      const rx = -cosH;
      const rz = sinH;
      return { fx, fz, rx, rz, hl: c.halfLen || 2.2, hw: c.halfWid || 0.95 };
    };

    const getDeepestContact = (car, obb, dirX, dirZ) => {
      let maxProj = -Infinity;
      const pts = [];
      for (let si = -1; si <= 1; si += 2) {
        for (let sj = -1; sj <= 1; sj += 2) {
          const ox = si * obb.hw * obb.rx + sj * obb.hl * obb.fx;
          const oz = si * obb.hw * obb.rz + sj * obb.hl * obb.fz;
          const proj = ox * dirX + oz * dirZ;
          pts.push({ x: car.x + ox, z: car.z + oz, proj });
          if (proj > maxProj) maxProj = proj;
        }
      }
      let sumX = 0;
      let sumZ = 0;
      let cnt = 0;
      for (let i = 0; i < pts.length; i++) {
        if (pts[i].proj >= maxProj - 0.12) {
          sumX += pts[i].x;
          sumZ += pts[i].z;
          cnt++;
        }
      }
      return cnt > 0 ? { x: sumX / cnt, z: sumZ / cnt } : { x: car.x, z: car.z };
    };

    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i];
        const b = cars[j];
        if (!a || !b) continue;
        if (Math.abs((a.y || 0) - (b.y || 0)) > 2.2) continue;

        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const maxBound = (a.halfLen || 2.2) + (b.halfLen || 2.2) + (a.halfWid || 0.95) + (b.halfWid || 0.95);
        if (dx * dx + dz * dz > maxBound * maxBound) continue;

        const obbA = getObb(a);
        const obbB = getObb(b);

        const axes = [
          { x: obbA.fx, z: obbA.fz, fromA: true },
          { x: obbA.rx, z: obbA.rz, fromA: true },
          { x: obbB.fx, z: obbB.fz, fromA: false },
          { x: obbB.rx, z: obbB.rz, fromA: false }
        ];

        let minOverlap = Infinity;
        let bestAxis = null;
        let separated = false;

        for (let k = 0; k < 4; k++) {
          const ax = axes[k];
          const rA =
            obbA.hl * Math.abs(obbA.fx * ax.x + obbA.fz * ax.z) +
            obbA.hw * Math.abs(obbA.rx * ax.x + obbA.rz * ax.z);
          const rB =
            obbB.hl * Math.abs(obbB.fx * ax.x + obbB.fz * ax.z) +
            obbB.hw * Math.abs(obbB.rx * ax.x + obbB.rz * ax.z);
          const dist = Math.abs(dx * ax.x + dz * ax.z);
          const overlap = rA + rB - dist;
          if (overlap <= 0) {
            separated = true;
            break;
          }
          if (overlap < minOverlap) {
            minOverlap = overlap;
            bestAxis = ax;
          }
        }

        if (separated || !bestAxis) continue;

        let nx = bestAxis.x;
        let nz = bestAxis.z;
        if (dx * nx + dz * nz < 0) {
          nx = -nx;
          nz = -nz;
        }

        const contactPt = bestAxis.fromA
          ? getDeepestContact(b, obbB, -nx, -nz)
          : getDeepestContact(a, obbA, nx, nz);

        const rAx = contactPt.x - a.x;
        const rAz = contactPt.z - a.z;
        const rBx = contactPt.x - b.x;
        const rBz = contactPt.z - b.z;

        const invMA = 1 / Math.max(a.carDef.mass || 1400, 100);
        const invMB = 1 / Math.max(b.carDef.mass || 1400, 100);
        const invIA = 1 / Math.max((a.carDef.mass || 1400) * 1.55, 100);
        const invIB = 1 / Math.max((b.carDef.mass || 1400) * 1.55, 100);
        const invMSum = invMA + invMB;

        const sep = minOverlap + 0.01;
        a.x -= nx * sep * (invMA / invMSum);
        a.z -= nz * sep * (invMA / invMSum);
        b.x += nx * sep * (invMB / invMSum);
        b.z += nz * sep * (invMB / invMSum);

        const vxA = a.vLong * obbA.fx + a.vLat * obbA.rx;
        const vzA = a.vLong * obbA.fz + a.vLat * obbA.rz;
        const vxB = b.vLong * obbB.fx + b.vLat * obbB.rx;
        const vzB = b.vLong * obbB.fz + b.vLat * obbB.rz;

        const vCAx = vxA + a.yawRate * rAz;
        const vCAz = vzA - a.yawRate * rAx;
        const vCBx = vxB + b.yawRate * rBz;
        const vCBz = vzB - b.yawRate * rBx;

        const rvX = vCBx - vCAx;
        const rvZ = vCBz - vCAz;
        const velAlongN = rvX * nx + rvZ * nz;

        if (velAlongN < 0) {
          const closing = -velAlongN;
          const e = 0.34;
          const rACrossN = rAz * nx - rAx * nz;
          const rBCrossN = rBz * nx - rBx * nz;
          const denomN = invMSum + rACrossN * rACrossN * invIA + rBCrossN * rBCrossN * invIB;
          const jN = -(1 + e) * velAlongN / Math.max(denomN, 1e-6);

          const tx = -nz;
          const tz = nx;
          const rvT = rvX * tx + rvZ * tz;
          const rACrossT = rAz * tx - rAx * tz;
          const rBCrossT = rBz * tx - rBx * tz;
          const denomT = invMSum + rACrossT * rACrossT * invIA + rBCrossT * rBCrossT * invIB;
          const muCar = 0.22;
          const jT = clamp(-rvT / Math.max(denomT, 1e-6), -muCar * jN, muCar * jN);

          const jx = jN * nx + jT * tx;
          const jz = jN * nz + jT * tz;

          const newVxA = vxA - jx * invMA;
          const newVzA = vzA - jz * invMA;
          const newVxB = vxB + jx * invMB;
          const newVzB = vzB + jz * invMB;

          a.vLong = newVxA * obbA.fx + newVzA * obbA.fz;
          a.vLat = newVxA * obbA.rx + newVzA * obbA.rz;
          b.vLong = newVxB * obbB.fx + newVzB * obbB.fz;
          b.vLat = newVxB * obbB.rx + newVzB * obbB.rz;

          const dYawA = -((rAz * jx - rAx * jz) * invIA) * 0.65;
          const dYawB = ((rBz * jx - rBx * jz) * invIB) * 0.65;
          a.yawRate = clamp(a.yawRate + dYawA, -3.8, 3.8);
          b.yawRate = clamp(b.yawRate + dYawB, -3.8, 3.8);

          if (closing > 0.8) {
            const mag = clamp(closing / 18, 0.15, 1.0);
            a.carHitCount += 1;
            b.carHitCount += 1;
            a.lastImpactMag = mag;
            b.lastImpactMag = mag;
            if (closing > 1.0) {
              if (a.impactSoundCooldown <= 0) {
                if (a.pendingImpacts.length < 3) {
                  a.pendingImpacts.push({ intensity: mag, type: 'car' });
                }
                a.impactSoundCooldown = 0.14;
                a.impactShake = Math.max(a.impactShake, mag);
              }
              if (b.impactSoundCooldown <= 0) {
                if (b.pendingImpacts.length < 3) {
                  b.pendingImpacts.push({ intensity: mag, type: 'car' });
                }
                b.impactSoundCooldown = 0.14;
                b.impactShake = Math.max(b.impactShake, mag);
              }
            }
          }
        }

        touched.add(a);
        touched.add(b);
      }
    }

    touched.forEach((car) => {
      car.resolveWallCollision(0.008, true);
    });
  }

  ApexGP.Physics = {
    CarPhysics,
    resolveCarCollisions,
    DRIFT_LOGICS
  };
})();
