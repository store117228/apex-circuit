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
    const safePeak = Math.max(slipPeakRad || 0.14, 0.02);
    const norm = absA / safePeak;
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
  const RACE_CP_PER_LAP = 40;

  const DRIFT_LOGICS = {
    apex_bite: { id: 'apex_bite', badge: 'A', label: 'A · 에이펙스 턱인', short: '에이펙스 턱인', color: '#ef4444' },
    torque_vector: { id: 'torque_vector', badge: 'B', label: 'B · 토크 벡터링', short: '토크 벡터링', color: '#06b6d4' },
    rear_lock: { id: 'rear_lock', badge: 'C', label: 'C · 리어 락 제어', short: '리어 락 제어', color: '#f59e0b' }
  };

  const POP_TIMING_MAP = {
    n_machinegun: { rpmMin: 0.24, durBase: 0.72, durRpm: 0.78, initAmp: 1.00, gapMin: 0.078, gapSpan: 0.068, tailMin: 0.62, tailSpan: 0.44 },
    rotary_gunshot: { rpmMin: 0.22, durBase: 0.70, durRpm: 0.85, initAmp: 1.12, gapMin: 0.115, gapSpan: 0.110, tailMin: 0.70, tailSpan: 0.48 },
    v8_thunder: { rpmMin: 0.20, durBase: 0.82, durRpm: 0.92, initAmp: 1.04, gapMin: 0.095, gapSpan: 0.092, tailMin: 0.66, tailSpan: 0.46 },
    rally_antilag: { rpmMin: 0.24, durBase: 0.68, durRpm: 0.76, initAmp: 0.96, gapMin: 0.082, gapSpan: 0.070, tailMin: 0.58, tailSpan: 0.44 },
    turbo_crackle: { rpmMin: 0.28, durBase: 0.58, durRpm: 0.72, initAmp: 0.88, gapMin: 0.095, gapSpan: 0.082, tailMin: 0.54, tailSpan: 0.44 },
    exotic_bark: { rpmMin: 0.34, durBase: 0.52, durRpm: 0.68, initAmp: 0.94, gapMin: 0.082, gapSpan: 0.064, tailMin: 0.56, tailSpan: 0.40 },
    sc_burble: { rpmMin: 0.30, durBase: 0.58, durRpm: 0.72, initAmp: 0.86, gapMin: 0.110, gapSpan: 0.088, tailMin: 0.52, tailSpan: 0.42 },
    na_light: { rpmMin: 0.42, durBase: 0.42, durRpm: 0.52, initAmp: 0.76, gapMin: 0.125, gapSpan: 0.088, tailMin: 0.42, tailSpan: 0.36 }
  };

  // Real-world calibrated braking hardware profiles (100->0 & 200->100 km/h, curb mass, stock tires)
  // baseG: nominal tire/hydraulic braking G near 100 km/h
  // gripCapMult: tire/chassis braking grip ceiling factor
  // hiSpdFade: rotor-speed/thermal μ drop above 70 km/h toward 200+ km/h (PCCB/track cars fade less)
  // lowSpdBite: extra mechanical pad bite + low rotor-speed μ gain below 108 km/h toward 0 km/h
  // regenG: EV blended regenerative braking G (peaks at low/mid speeds)
  const CAR_BRAKE_PROFILES = {
    // STANDARD
    mx5:      { baseG: 1.25, gripCapMult: 1.17, hiSpdFade: 0.23, lowSpdBite: 0.19 },
    gt86:     { baseG: 1.21, gripCapMult: 1.13, hiSpdFade: 0.25, lowSpdBite: 0.18 },
    s2k:      { baseG: 1.23, gripCapMult: 1.15, hiSpdFade: 0.24, lowSpdBite: 0.19 },
    wrx:      { baseG: 1.19, gripCapMult: 1.11, hiSpdFade: 0.26, lowSpdBite: 0.18 },
    avante_n: { baseG: 1.28, gripCapMult: 1.20, hiSpdFade: 0.22, lowSpdBite: 0.19 },
    // PERFORMANCE
    rx7:      { baseG: 1.29, gripCapMult: 1.21, hiSpdFade: 0.21, lowSpdBite: 0.19 },
    exige:    { baseG: 1.42, gripCapMult: 1.34, hiSpdFade: 0.18, lowSpdBite: 0.20 },
    boss_v8:  { baseG: 1.28, gripCapMult: 1.20, hiSpdFade: 0.22, lowSpdBite: 0.19 },
    m4:       { baseG: 1.36, gripCapMult: 1.28, hiSpdFade: 0.19, lowSpdBite: 0.19 },
    a45:      { baseG: 1.34, gripCapMult: 1.26, hiSpdFade: 0.20, lowSpdBite: 0.19 },
    // EXTREME
    gt3:      { baseG: 1.56, gripCapMult: 1.48, hiSpdFade: 0.14, lowSpdBite: 0.21 },
    gtr:      { baseG: 1.46, gripCapMult: 1.38, hiSpdFade: 0.16, lowSpdBite: 0.20 },
    huracan:  { baseG: 1.52, gripCapMult: 1.44, hiSpdFade: 0.15, lowSpdBite: 0.21 },
    hellcat:  { baseG: 1.43, gripCapMult: 1.35, hiSpdFade: 0.17, lowSpdBite: 0.20 },
    ioniq6n:  { baseG: 1.42, gripCapMult: 1.34, hiSpdFade: 0.18, lowSpdBite: 0.20 }
  };

  function getCarBrakeProfile(car) {
    if (car && CAR_BRAKE_PROFILES[car.id]) return CAR_BRAKE_PROFILES[car.id];
    const m = (car && car.mass) || 1450;
    const massNorm = clamp((m - 1020) / 1180, 0, 1);
    const grp = car && car.group;
    const grpBonus = grp === 'extreme' ? 0.22 : grp === 'performance' ? 0.10 : 0.0;
    const cpt = car && car.concept;
    const cptBonus = cpt === 'corner' ? 0.07 : cpt === 'straight' ? -0.02 : 0.0;
    const baseG = clamp(1.25 - massNorm * 0.07 + grpBonus + cptBonus, 1.18, 1.56);
    return {
      baseG,
      gripCapMult: baseG * 0.94,
      hiSpdFade: clamp((grp === 'extreme' ? 0.15 : grp === 'performance' ? 0.20 : 0.24) + massNorm * 0.03, 0.13, 0.27),
      lowSpdBite: grp === 'extreme' ? 0.20 : grp === 'performance' ? 0.19 : 0.18,
      regenG: 0
    };
  }

  class CarPhysics {
    constructor(track, carDef, tuning) {
      this.track = track;
      this.carDef = carDef;
      this.tuning =
        ApexGP.Cars && ApexGP.Cars.sanitizeTuning
          ? ApexGP.Cars.sanitizeTuning(tuning || carDef.defaultTuning)
          : Object.assign({}, carDef.defaultTuning, tuning || {});

      this.manualGear = false;
      this.tcsEnabled = true;
      this.driftLogic = 'torque_vector';
      this.splineIndex = track.startIndex;
      this.slipstream = 0;
      this.slipstreamDragFactor = 1.0;
      this.wetness = 0;
      this.hydroplane = 0;

      const st = (carDef && carDef.style) || {};
      this.halfLen = (st.bodyLen || 4.4) * 0.5;
      this.halfWid = (st.bodyWidth || 1.9) * 0.5;

      this.resetToGrid(0, 0);
      this.resetLapStats();
    }

    setSlipstream(strength) {
      const s = clamp(Number(strength) || 0, 0, 1);
      this.slipstream = s;
      this.slipstreamDragFactor = 1.0 - s * 0.32;
    }

    setWeatherWetness(wetness) {
      const w = clamp(Number(wetness) || 0, 0, 1);
      this.wetness = w;
      if (w <= 0) {
        this.hydroplane = 0;
      }
    }

    setTuning(tuning) {
      this.tuning =
        ApexGP.Cars && ApexGP.Cars.sanitizeTuning
          ? ApexGP.Cars.sanitizeTuning(tuning || this.carDef.defaultTuning)
          : Object.assign({}, this.carDef.defaultTuning, tuning || {});
    }

    getResolvedTuning() {
      const car = this.carDef;
      const opts = ApexGP.Cars && ApexGP.Cars.tuningOptions;
      const pCfg = ApexGP.getEffectivePhysicsForCar
        ? ApexGP.getEffectivePhysicsForCar(car.id)
        : (ApexGP.PhysicsConfig || {});
      const tCur = this.tuning || {};
      if (
        this._rtCache &&
        this._rtCachePCfg === pCfg &&
        this._rtCacheCar === car &&
        this._rtCacheEcu === tCur.ecu &&
        this._rtCacheTire === tCur.tire &&
        this._rtCacheSusp === tCur.suspension &&
        this._rtCacheCg === tCur.cg &&
        this._rtCacheMass === car.mass &&
        this._rtCacheFD === car.baseFinalDrive &&
        this._rtCacheDF === car.baseAeroDownforce
      ) {
        return this._rtCache;
      }
      const gVeh = pCfg.globalVehicle || {};
      const carOv = {};
      const t = this.tuning || {};
      const ecuOpt = (opts && opts.ecu && opts.ecu[t.ecu]) || {
        id: 'stock',
        powerMult: 1.0,
        lowTorqueMult: 1.0,
        finalDriveDelta: 0,
        aeroDragMult: 1.0
      };
      const tireOpt = (opts && opts.tire && opts.tire[t.tire]) || {
        id: 'stock',
        peakGrip: 1.10,
        slideRetention: 0.82,
        slipPeakDeg: 6.6,
        gripTurnInMult: 1.0,
        driftGripBoost: 1.0,
        driftScrubMult: 1.0,
        driftExitAssistMult: 1.0,
        offtrackGrip: 0.72,
        offtrackDrag: 0.036,
        offtrackCrr: 0.062
      };
      const suspOpt = (opts && opts.suspension && opts.suspension[t.suspension]) || {
        id: 'stock',
        suspDelta: 0,
        kerbGripMult: 1.0,
        rollScale: 1.0
      };
      const cgOpt = (opts && opts.cg && opts.cg[t.cg]) || {
        id: 'stock',
        turnInMult: 1.0,
        recoveryRateMult: 1.0,
        deepDriftStab: 1.0,
        rollCgMult: 1.0
      };
      const baseFinalDrive = car.baseFinalDrive !== undefined ? car.baseFinalDrive : 50;
      const finalDriveVal = clamp(baseFinalDrive + ecuOpt.finalDriveDelta, 4, 98);
      const driftBiasVal = clamp(
        (car.baseDriftBias !== undefined ? car.baseDriftBias : 45) +
          (gVeh.driftBiasDelta || 0) +
          (carOv.driftBiasDelta || 0),
        10,
        95
      );
      const baseSusp = car.baseSuspension !== undefined ? car.baseSuspension : 58;
      const suspVal = clamp(baseSusp + suspOpt.suspDelta, 15, 98);
      const brakeBalVal = car.baseBrakeBalance !== undefined ? car.baseBrakeBalance : 56;
      const aeroVal = car.baseAeroDownforce !== undefined ? car.baseAeroDownforce : 50;

      const res = {
        ecuOpt,
        tireOpt,
        suspOpt,
        cgOpt,
        gVeh,
        carOv,
        powerMult: ecuOpt.powerMult * (gVeh.powerMult || 1.0) * (carOv.powerMult || 1.0),
        torqueMult: gVeh.torqueMult || 1.0,
        massMult: gVeh.massMult || 1.0,
        effMass: Math.max(650, car.mass * (gVeh.massMult || 1.0)),
        frontGripMult: (gVeh.frontGripMult || 1.0) * (carOv.frontGripMult || 1.0),
        rearGripMult: (gVeh.rearGripMult || 1.0) * (carOv.rearGripMult || 1.0),
        turnInMult: (gVeh.turnInMult || 1.0) * (carOv.turnInMult || 1.0),
        brakeMult: gVeh.brakeMult || 1.0,
        aeroMult: gVeh.aeroMult || 1.0,
        finalDriveVal,
        driftNorm: clamp(driftBiasVal / 100, 0.1, 0.95),
        suspNorm: clamp(suspVal / 100, 0.15, 0.98),
        brakeFrontFrac: clamp(brakeBalVal / 100, 0.35, 0.75),
        aeroNorm: clamp(aeroVal / 100, 0.1, 0.95)
      };
      this._rtCache = res;
      this._rtCachePCfg = pCfg;
      this._rtCacheCar = car;
      this._rtCacheEcu = tCur.ecu;
      this._rtCacheTire = tCur.tire;
      this._rtCacheSusp = tCur.suspension;
      this._rtCacheCg = tCur.cg;
      this._rtCacheMass = car.mass;
      this._rtCacheFD = car.baseFinalDrive;
      this._rtCacheDF = car.baseAeroDownforce;
      return res;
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
      this.cpCrossTimes = Object.create(null);
      this.prevTotalProgress = this.totalProgress || 0;
      this.cpCrossTimes[Math.floor(this.prevTotalProgress * RACE_CP_PER_LAP)] = 0;
      this.finishTime = null;
      this.currentCheckpoint = 1;
      this.prevSplitBucket = -1;
      this.lapMaxSpeedKmh = 0;
      this.lapWallHits = 0;
      this.lapCarHits = 0;
      this.lapOptimalDriftSec = 0;
      this.lapMaxDriftSec = 0;
      this.lapLaunchSuccess = false;
      this.lapOffTrackSec = 0;
      this.lapRecovered = false;
      this.lapTuningChanged = false;
      this._queryOut = this._queryOut || {
        centerPoint: { x: 0, y: 0, z: 0 },
        tangent: { x: 0, y: 0, z: 1 },
        right: { x: 1, y: 0, z: 0 }
      };
      this.sessionMaxSpeedKmh = 0;
      this.sessionWallHits = 0;
      this.sessionCarHits = 0;
      this.sessionOptimalDriftSec = 0;
      this.sessionMaxDriftSec = 0;
      this.sessionLaunchSuccess = false;
      this._prevWallHitSnap = this.wallHitCount || 0;
      this._prevCarHitSnap = this.carHitCount || 0;
      this.perfAccelState = 'idle';
      this.perfAccelTimer = 0;
      this.perfAccelHit100 = false;
      this.perfBrakeState = 'idle';
      this.perfBrakeDist = 0;
      this.perfBrakeTime = 0;
      this._perfPrevSpeedKmh = 0;
      this.pendingPerfEvents = [];
      this.slipstream = 0;
      this.slipstreamDragFactor = 1.0;
      this.hydroplane = 0;
    }

    loadBestSplitTable(table) {
      if (table && table.length === DELTA_BUCKETS) {
        this.bestSplitTable = new Float32Array(table);
      }
    }

    getSuspensionArch() {
      const archMap = ApexGP.Cars && ApexGP.Cars.suspensionArchitectures;
      const key = (this.carDef && this.carDef.suspensionType) || 'double_wishbone_multilink';
      if (archMap && archMap[key]) return archMap[key];
      return {
        id: 'double_wishbone_multilink',
        label: '전륜 더블 위시본 / 후륜 멀티링크',
        frontType: 'wishbone',
        rearType: 'multilink',
        kScale: 1.0,
        arbF: 28.0,
        arbR: 26.0,
        rearSolidCoupling: 0.0,
        bumpTravelMult: 1.0,
        droopTravelMult: 0.94,
        camberGainF: 0.32,
        camberGainR: 0.32,
        bumpGripRet: 0.95,
        antiDive: 0.24,
        antiSquat: 0.26
      };
    }

    settleSuspensionToSurface(info, isRecover) {
      const car = this.carDef || {};
      const cStyle = car.style || {};
      const wFrontZ = (cStyle.bodyLen || 4.46) * 0.31 + clamp(Number(cStyle.dashToAxle) || 0, -0.28, 0.36) * 0.62;
      const wRearZ = -wFrontZ;
      const wHalfTrack = (cStyle.bodyWidth || 1.88) * 0.470;
      const wLocalX = [wHalfTrack, -wHalfTrack, wHalfTrack, -wHalfTrack];
      const wLocalZ = [wFrontZ, wFrontZ, wRearZ, wRearZ];
      const sinH = Math.sin(this.heading || 0);
      const cosH = Math.cos(this.heading || 0);
      const baseInfo = info || (this.track ? this.track.query(this.x, this.z, this.splineIndex) : null);
      const fallbackY = baseInfo && baseInfo.centerPoint ? baseInfo.centerPoint.y : (this.y || 0);
      const hasCornerSampler = !!(this.track && typeof this.track.sampleCornerHeight === 'function');

      const wGY = [fallbackY, fallbackY, fallbackY, fallbackY];
      for (let wi = 0; wi < 4; wi++) {
        if (hasCornerSampler && baseInfo) {
          const wx = this.x + wLocalZ[wi] * sinH + wLocalX[wi] * cosH;
          const wz = this.z + wLocalZ[wi] * cosH - wLocalX[wi] * sinH;
          wGY[wi] = this.track.sampleCornerHeight(wx, wz, baseInfo);
        }
      }

      const avgY = (wGY[0] + wGY[1] + wGY[2] + wGY[3]) * 0.25;
      const frontY = (wGY[0] + wGY[1]) * 0.5;
      const rearY = (wGY[2] + wGY[3]) * 0.5;
      const leftY = (wGY[0] + wGY[2]) * 0.5;
      const rightY = (wGY[1] + wGY[3]) * 0.5;

      const eqPitch = clamp(-Math.atan2(frontY - rearY, Math.max(1.2, wFrontZ - wRearZ)), -0.34, 0.34);
      const eqRoll = clamp(-Math.atan2(leftY - rightY, Math.max(1.0, wHalfTrack * 2)), -0.26, 0.26);

      this.y = avgY;
      this.vy = 0;
      this.prevGroundY = avgY;
      this.groundVySmooth = 0;
      this.prevWheelGroundY = [wGY[0], wGY[1], wGY[2], wGY[3]];
      this.wheelOffsetY = [0, 0, 0, 0];
      this.wheelCompression = [0, 0, 0, 0];
      this.wheelCamberDyn = [0, 0, 0, 0];
      this.wheelSurfaces = ['asphalt', 'asphalt', 'asphalt', 'asphalt'];
      this.wheelSurfaceGrip = [1.0, 1.0, 1.0, 1.0];
      this.wheelSurfaceDrag = [0.014, 0.014, 0.014, 0.014];
      this.wheelSurfaceCrr = [0.024, 0.024, 0.024, 0.024];
      this.offtrackWheelRatio = 0;
      this.kerbWheelRatio = 0;
      this.looseWheelRatio = 0;
      this.splitMuYawNorm = 0;
      this.kerbPhase = 0;
      this.kerbShake = 0;
      this._wheelSurfOut = this._wheelSurfOut || { surface: 'asphalt', density: 0, offDepth: 0 };
      this.rearAxleRoll = 0;
      this.chassisPitch = eqPitch;
      this.chassisPitchVel = 0;
      this.chassisRoll = eqRoll;
      this.chassisRollVel = 0;
      this.pitch = 0;
      this.roll = 0;
      this.slopePitch = eqPitch;
      this.slopeRoll = eqRoll;
      this.normalLoad = 1.0;
      this.airborne = false;
      this.suspCompression = 0;
      this.wasAirborne = false;
      this.airTime = 0;
      this.peakAirHeight = 0;
      this.landingUnsettleTimer = 0;
      this.landingImpact = 0;
      this.landingPitchShock = 0;
      this.landingRollShock = 0;
      this.landingCamDip = 0;
      this.landingCamShake = 0;
      this.landingCamPhase = 0;
      this.resetSettleTimer = isRecover ? 0.45 : 0.22;
      if (baseInfo) {
        this.splineIndex = baseInfo.index;
        this.trackInfo = baseInfo;
      }
    }

    resetToGrid(sOffset, lateralOffset) {
      const info = this.track.getPointAtProgress(sOffset || 0);
      const p = info.point;
      const t = info.tangent;
      const r = info.right;

      const lat = lateralOffset || 0;
      if (this.track && this.track.isOpenArena) {
        const spawnZ = Math.max(-156, Math.min(130, -124 + (sOffset ? (sOffset - 0.95) * 40 : 0)));
        const spawnX = lat;
        const surfY = this.track.sampleHeight ? this.track.sampleHeight(spawnX, spawnZ) : 0;
        this.x = spawnX;
        this.y = surfY;
        this.z = spawnZ;
        this.heading = 0;
      } else {
        this.x = p.x + r.x * lat;
        this.y = p.y;
        this.z = p.z + r.z * lat;
        this.heading = Math.atan2(t.x, t.z);
      }

      this.vLong = 0;
      this.vLat = 0;
      this.vy = 0;
      this.prevGroundY = this.y;
      this.groundVySmooth = 0;
      this.normalLoad = 1.0;
      this.airborne = false;
      this.suspCompression = 0;
      this.prevWheelGroundY = [this.y, this.y, this.y, this.y];
      this.wheelOffsetY = [0, 0, 0, 0];
      this.wheelCompression = [0, 0, 0, 0];
      this.chassisPitch = 0;
      this.chassisPitchVel = 0;
      this.chassisRoll = 0;
      this.chassisRollVel = 0;
      this.slopeRoll = 0;
      this.wasAirborne = false;
      this.airTime = 0;
      this.peakAirHeight = 0;
      this.landingUnsettleTimer = 0;
      this.landingImpact = 0;
      this.landingKickSign = 1;
      this.landingPitchShock = 0;
      this.landingRollShock = 0;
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
      this.prevHandbrakeBtn = 0;
      this.clutchKickTimer = 0;
      this.clutchKickStrength = 0;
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
      this.slipstream = 0;
      this.slipstreamDragFactor = 1.0;
      this.hydroplane = 0;
      this.wheels = {
        fl: { load: 0.5, grip: 0, friction: 0, skid: 0, surface: 'asphalt', surfaceGrip: 1.0 },
        fr: { load: 0.5, grip: 0, friction: 0, skid: 0, surface: 'asphalt', surfaceGrip: 1.0 },
        rl: { load: 0.5, grip: 0, friction: 0, skid: 0, surface: 'asphalt', surfaceGrip: 1.0 },
        rr: { load: 0.5, grip: 0, friction: 0, skid: 0, surface: 'asphalt', surfaceGrip: 1.0 }
      };
      this.wheelFriction = [0, 0, 0, 0];
      this.wheelSkid = [0, 0, 0, 0];
      this.pitch = 0;
      this.slopePitch = 0;
      this.roll = 0;
      this.slipAngleDeg = 0;
      this.frontSlip = 0;
      this.rearSlip = 0;
      this.latG = 0;
      this.longG = 0;
      this.weightShiftX = 0;
      this.weightShiftY = 0;
      this.isDrifting = false;
      this.surface = 'asphalt';
      this.wheelSurfaces = ['asphalt', 'asphalt', 'asphalt', 'asphalt'];
      this.wheelSurfaceGrip = [1.0, 1.0, 1.0, 1.0];
      this.wheelSurfaceDrag = [0.014, 0.014, 0.014, 0.014];
      this.wheelSurfaceCrr = [0.024, 0.024, 0.024, 0.024];
      this.offtrackWheelRatio = 0;
      this.kerbWheelRatio = 0;
      this.looseWheelRatio = 0;
      this.splitMuYawNorm = 0;
      this.kerbPhase = 0;
      this.kerbShake = 0;
      this._wheelSurfOut = this._wheelSurfOut || { surface: 'asphalt', density: 0, offDepth: 0 };
      this.pendingImpacts = [];
      this.impactSoundCooldown = 0;
      this.collisionGhostTimer = 0;
      this.landingSoundCooldown = 0;
      this.wallHitCount = 0;
      this.carHitCount = 0;
      this.lastImpactMag = 0;
      this.impactShake = 0;
      this.shiftTimer = 0;
      this.shiftDuration = 0;
      this.shiftSwapped = true;
      this.shiftDir = 0;
      const _txInit = this.getTransmissionProfile(this.carDef);
      this.shiftFeelType = _txInit.shiftFeelType;
      this.shiftCutFrac = _txInit.cutFrac;
      this.lastShiftWasWot = false;
      this.shiftKickTimer = 0;
      this.shiftKickStrength = 0;
      this.autoOverrideTimer = 0;
      this.autoShiftCooldown = 0;
      this.shiftRejectTimer = 0;
      this.shiftRejectReason = '';
      this.fuelCutActive = false;
      this.fuelCutPulse = false;
      this.fuelCutPhase = 0;
      this.driftGearHold = false;
      this.deepDriftGearHold = false;
      this.driftUpshiftTimer = 0;
      this.deepDriftExitTimer = 0;
      this.deepDriftPopCooldown = 0;
      this._driftLimiterDemand = false;
      this.upShiftHoldTimer = 0;
      this.manualDownshiftGrace = 0;
      this.launchControlArmed = false;
      this.launchPhase = 0;
      this.launchPulse = false;
      this.launchBoostTimer = 0;
      this.longWheelspin = 0;
      this.launchSquat = 0;
      this.launchPopCooldown = 0;
      this.absActive = false;
      this.absIntensity = 0;
      this.absPhase = 0;
      this.absModFactor = 1.0;
      this.brakeLockSlip = 0;
      this.frontBrakeSlip = 0;
      this.tcsActive = false;
      this.tcsIntensity = 0;
      this.tcsPhase = 0;
      this.tcsPulseWave = 0;
      this.tcsModFactor = 1.0;
      this.intentionalDriftLock = false;
      this.driftGraceTimer = 0;
      this.steerHoldTime = 0;
      this.steerHoldDir = 0;
      this.brakeHoldTime = 0;
      this.driftSettleTimer = 0;
      this.lastDriftSign = 0;
      this.postZeroTimer = 0;
      this.postZeroHoldLatch = false;
      this.postZeroHoldTimer = 0;
      this.postZeroLatchUsed = false;
      this.postZeroReleaseTimer = 0;
      this.postImpactDirectSteerTimer = 0;
      this.counterSteerLatch = false;
      this.peakDriftSlipDeg = 0;
      this.driftTargetInitialized = false;
      this.splineIndex = info.index;
      this.trackInfo = this.track.query(this.x, this.z, this.splineIndex, this._queryOut);
      this.settleSuspensionToSurface(this.trackInfo, false);
      this.prevS = this.trackInfo.s;
      const normS = ((sOffset || 0) % 1 + 1) % 1;
      const initProg = this.track.isPointToPoint
        ? clamp(sOffset || 0.004, 0.002, 0.995)
        : normS > 0.8
          ? normS - 1
          : this.prevS > 0.8
            ? this.prevS - 1
            : this.prevS;
      this.totalProgress = initProg;
      this.prevTotalProgress = initProg;
      this.cpCrossTimes = Object.create(null);
      this.cpCrossTimes[Math.floor(initProg * RACE_CP_PER_LAP)] = 0;
      this.finishTime = null;
      this.currentCheckpoint = (Math.floor((((this.prevS % 1) + 1) % 1) * 8) % 8) + 1;
      this.prevSplitBucket = -1;
      this.backfirePulse = 0;
      this.overrunTimer = 0;
      this.nextPopCooldown = 0;
      this.pendingPops = [];
      this.flameTimer = 0;
      this.revBounceCooldown = 0;
      this.garageRevving = false;
    }

    repositionForNextStage(sOffset, lateralOffset) {
      const info = this.track.getPointAtProgress(sOffset || 0.004);
      const p = info.point;
      const t = info.tangent;
      const r = info.right;
      const lat = lateralOffset || 0;
      this.x = p.x + r.x * lat;
      this.y = p.y;
      this.z = p.z + r.z * lat;
      this.heading = Math.atan2(t.x, t.z);
      this.vLong = Math.min(this.vLong, 22);
      this.vLat = 0;
      this.vy = 0;
      this.prevGroundY = p.y;
      this.groundVySmooth = 0;
      this.normalLoad = 1.0;
      this.airborne = false;
      this.suspCompression = 0;
      this.prevWheelGroundY = [p.y, p.y, p.y, p.y];
      this.wheelOffsetY = [0, 0, 0, 0];
      this.wheelCompression = [0, 0, 0, 0];
      this.chassisPitch = 0;
      this.chassisPitchVel = 0;
      this.chassisRoll = 0;
      this.chassisRollVel = 0;
      this.slopePitch = 0;
      this.slopeRoll = 0;
      this.wasAirborne = false;
      this.airTime = 0;
      this.peakAirHeight = 0;
      this.landingUnsettleTimer = 0;
      this.landingImpact = 0;
      this.landingKickSign = 1;
      this.landingPitchShock = 0;
      this.landingRollShock = 0;
      this.yawRate = 0;
      this.steerAngle = 0;
      this.splineIndex = info.index;
      this.trackInfo = this.track.query(this.x, this.z, this.splineIndex, this._queryOut);
      this.settleSuspensionToSurface(this.trackInfo, false);
      this.prevS = this.trackInfo.s;
      this.lapOffTrackSec = 0;
      this.lapRecovered = false;
      this.lapTuningChanged = false;
      this.collisionGhostTimer = 0;
      this.absActive = false;
      this.absIntensity = 0;
      this.tcsActive = false;
      this.tcsIntensity = 0;
      this.intentionalDriftLock = false;
      this.counterSteerLatch = false;
      this.driftGraceTimer = 0;
      this.driftSettleTimer = 0;
      this.handbrake = 0;
      this.handbrakeBlend = 0;
      this.isDrifting = false;
      this.slipAngleDeg = 0;
      this.wheelSurfaces = ['asphalt', 'asphalt', 'asphalt', 'asphalt'];
      this.wheelSurfaceGrip = [1.0, 1.0, 1.0, 1.0];
      this.wheelFriction = [0, 0, 0, 0];
      this.wheelSkid = [0, 0, 0, 0];
      if (this.wheels) {
        this.wheels.fl.friction = 0; this.wheels.fl.skid = 0;
        this.wheels.fr.friction = 0; this.wheels.fr.skid = 0;
        this.wheels.rl.friction = 0; this.wheels.rl.skid = 0;
        this.wheels.rr.friction = 0; this.wheels.rr.skid = 0;
      }
      this.wheelSurfaceDrag = [0.014, 0.014, 0.014, 0.014];
      this.wheelSurfaceCrr = [0.024, 0.024, 0.024, 0.024];
      this.offtrackWheelRatio = 0;
      this.kerbWheelRatio = 0;
      this.looseWheelRatio = 0;
      this.splitMuYawNorm = 0;
      this.kerbPhase = 0;
      this.kerbShake = 0;
    }

    triggerExhaustFlame(duration, intensity) {
      const amp = clamp(intensity || 0.85, 0.2, 1.4);
      const dur = clamp(duration || (0.06 + amp * 0.065), 0.04, 0.18);
      this.backfirePulse = Math.max(this.backfirePulse, amp);
      this.flameTimer = Math.max(this.flameTimer, dur);
    }

    _isPopSoundEnabled() {
      const cfg = ApexGP.DualSoundConfig && this.carDef && ApexGP.DualSoundConfig[this.carDef.id];
      if (!cfg || !cfg.rev) return true;
      return (cfg.rev.crackleVolume ?? 1) > 0.001 && (cfg.rev.crackleFreq ?? 1) > 0.001;
    }

    emitPop(intensity, kind) {
      if (this.carDef && (this.carDef.induction === 'electric' || this.carDef.popcornStyle === 'none')) return;
      const clamped = clamp(intensity || 0.7, 0.25, 1.35);
      const k = kind || 'overrun';
      if (this.pendingPops.length < 6) {
        this.pendingPops.push({ intensity: clamped, kind: k });
      }
      // Audio engine is single source of truth for player car flames on overrun/shift/limiter.
      // Only trigger fallback visual flash here for non-audio-driven shift/limiter when car has popcorn enabled.
      if (k !== 'overrun' && this._isPopSoundEnabled() && !this._audioDrivenFlames) {
        this.triggerExhaustFlame(0.06 + clamped * 0.065, clamped);
      }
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
      const pt = POP_TIMING_MAP[pStyle] || POP_TIMING_MAP.turbo_crackle;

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

      // Rev-limiter staccato bounce bangs (skip during driftGearHold where 10 Hz rising-edge limiter owns pops 1:1)
      if (!this.driftGearHold && isRevLimiting && this.throttle > 0.5 && this.revBounceCooldown <= 0) {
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
        const revSpeed = car.induction === 'na' ? 7400 : car.id === 'rx7' ? 8200 : 6600;
        this.rpm = Math.min(car.redline * 0.994, this.rpm + revSpeed * dt);
        if (this.rpm >= car.redline * 0.985) {
          this.rpm -= 220; // authentic rev-limiter bounce
        }
      } else {
        const fallRate = car.induction === 'na' ? 3400 : 2900;
        this.rpm = Math.max(car.idleRpm, this.rpm - fallRate * dt);
      }

      const rpmNorm = clamp((this.rpm - car.idleRpm) / (car.redline - car.idleRpm), 0, 1);
      this.updateOverrunAndInduction(dt, rpmNorm, revving && this.rpm >= car.redline * 0.97);
    }

    recoverToTrack() {
      // Full-precision track query so off-track / hairpin recovery always finds exact centerline & splineIndex
      if (this.lapTime > 0.5) {
        this.lapRecovered = true;
      }
      const info = this.track.query(this.x, this.z, undefined, this._queryOut);
      this.x = info.centerPoint.x;
      this.y = info.centerPoint.y;
      this.z = info.centerPoint.z;
      this.heading = Math.atan2(info.tangent.x, info.tangent.z);
      this.splineIndex = info.index;
      this.trackInfo = info;
      this.prevS = info.s;
      this.rpm = (this.carDef && this.carDef.idleRpm) || 950;
      this.throttle = 0;
      this.brake = 0;
      this.boostPsi = 0;
      this.longG = 0;
      this.latG = 0;
      this.vLong = 0;
      this.vLat = 0;
      this.vy = 0;
      this.prevGroundY = info.centerPoint.y;
      this.groundVySmooth = 0;
      this.normalLoad = 1.0;
      this.airborne = false;
      this.suspCompression = 0;
      this.prevWheelGroundY = [info.centerPoint.y, info.centerPoint.y, info.centerPoint.y, info.centerPoint.y];
      this.wheelOffsetY = [0, 0, 0, 0];
      this.wheelCompression = [0, 0, 0, 0];
      this.chassisPitch = 0;
      this.chassisPitchVel = 0;
      this.chassisRoll = 0;
      this.chassisRollVel = 0;
      this.slopeRoll = 0;
      this.wasAirborne = false;
      this.airTime = 0;
      this.peakAirHeight = 0;
      this.landingUnsettleTimer = 0;
      this.landingImpact = 0;
      this.landingKickSign = 1;
      this.landingPitchShock = 0;
      this.landingRollShock = 0;
      this.yawRate = 0;
      this.steerAngle = 0;
      this.settleSuspensionToSurface(info, true);
      this.gear = 1;
      this.pendingGear = 1;
      this.impactShake = 0;
      this.impactSoundCooldown = 0;
      this.collisionGhostTimer = 0;
      this.landingSoundCooldown = 0;
      this.pendingImpacts.length = 0;
      this.clutchEngagement = 0.0;
      this.shiftTimer = 0;
      this.shiftDuration = 0;
      this.shiftSwapped = true;
      this.shiftDir = 0;
      const _txInit = this.getTransmissionProfile(this.carDef);
      this.shiftFeelType = _txInit.shiftFeelType;
      this.shiftCutFrac = _txInit.cutFrac;
      this.lastShiftWasWot = false;
      this.shiftKickTimer = 0;
      this.shiftKickStrength = 0;
      this.autoOverrideTimer = 0;
      this.autoShiftCooldown = 0;
      this.shiftRejectTimer = 0;
      this.shiftRejectReason = '';
      this.fuelCutActive = false;
      this.fuelCutPulse = false;
      this.fuelCutPhase = 0;
      this.driftGearHold = false;
      this.deepDriftGearHold = false;
      this.driftUpshiftTimer = 0;
      this.deepDriftExitTimer = 0;
      this.deepDriftPopCooldown = 0;
      this._driftLimiterDemand = false;
      this.upShiftHoldTimer = 0;
      this.manualDownshiftGrace = 0;
      this.launchControlArmed = false;
      this.launchPhase = 0;
      this.launchPulse = false;
      this.launchBoostTimer = 0;
      this.longWheelspin = 0;
      this.launchSquat = 0;
      this.launchPopCooldown = 0;
      this.absActive = false;
      this.absIntensity = 0;
      this.absPhase = 0;
      this.absModFactor = 1.0;
      this.brakeLockSlip = 0;
      this.frontBrakeSlip = 0;
      this.tcsActive = false;
      this.tcsIntensity = 0;
      this.tcsPhase = 0;
      this.tcsPulseWave = 0;
      this.tcsModFactor = 1.0;
      this.intentionalDriftLock = false;
      this.driftGraceTimer = 0;
      this.steerHoldTime = 0;
      this.steerHoldDir = 0;
      this.brakeHoldTime = 0;
      this.driftSettleTimer = 0;
      this.lastDriftSign = 0;
      this.postZeroTimer = 0;
      this.postZeroHoldLatch = false;
      this.postZeroHoldTimer = 0;
      this.postZeroLatchUsed = false;
      this.postZeroReleaseTimer = 0;
      this.postImpactDirectSteerTimer = 0;
      this.counterSteerLatch = false;
      this.peakDriftSlipDeg = 0;
      this.driftTargetInitialized = false;
      this.handbrake = 0;
      this.handbrakeBlend = 0;
      this.prevHandbrakeBtn = 0;
      this.clutchKickTimer = 0;
      this.clutchKickStrength = 0;
      this.driftDir = 0;
      this.driftBlend = 0;
      this.driftDuration = 0;
      this.driftZone = 'none';
      this.driftTargetDeg = 0;
      this.isDrifting = false;
      this.slipAngleDeg = 0;
      this.wheelFriction = [0, 0, 0, 0];
      this.wheelSkid = [0, 0, 0, 0];
      if (this.wheels) {
        this.wheels.fl.friction = 0; this.wheels.fl.skid = 0;
        this.wheels.fr.friction = 0; this.wheels.fr.skid = 0;
        this.wheels.rl.friction = 0; this.wheels.rl.skid = 0;
        this.wheels.rr.friction = 0; this.wheels.rr.skid = 0;
      }
    }

    getLaunchTargetRpm() {
      const ind = this.carDef.induction || 'na';
      const frac = ind === 'na' ? 0.72 : ind === 'turbo' ? 0.68 : 0.66;
      return this.carDef.idleRpm + (this.carDef.redline - this.carDef.idleRpm) * frac;
    }

    stepLaunchCountdown(dt, input) {
      const car = this.carDef;
      const rawThrottle = clamp(input.throttle || 0, 0, 1);
      const rawBrake = clamp(input.brake || 0, 0, 1);
      const thrRate = car.induction === 'electric' ? 40 : car.induction === 'na' ? 22 : car.induction === 'supercharger' ? 20 : 14;
      this.throttle = lerp(this.throttle, rawThrottle, clamp(dt * thrRate, 0, 1));
      this.brake = lerp(this.brake, rawBrake, clamp(dt * 18, 0, 1));
      this.brakeHoldTime = 0;
      this.vLong = 0;
      this.vLat = 0;
      this.yawRate = 0;
      this.gear = 1;
      this.pendingGear = 1;
      this.clutchEngagement = 0.0;
      this.launchBoostTimer = 0;
      this.longWheelspin = 0;
      this.launchSquat = 0;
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
          if (this.launchPopCooldown <= 0 && car.induction !== 'electric' && (car.popcornIntensity || 0) > 0) {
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
      this.perfAccelState = 'armed';
      this.perfAccelTimer = 0;
      this.perfAccelHit100 = false;
      this._perfPrevSpeedKmh = 0;
      this.prevThrottle = this.throttle;
    }

    getTransmissionProfile(car) {
      const c = car || this.carDef || {};
      if (c === this.carDef && this._txProfile && this._txProfileCar === c && this._txProfileHp === c.baseHP && this._txProfileTq === c.baseTorqueNm) {
        return this._txProfile;
      }
      const id = c.id || '';
      const ind = c.induction || 'na';
      const hp = Math.max(80, Number(c.baseHP) || 300);
      const tq = Math.max(80, Number(c.baseTorqueNm) || 320);
      const massT = Math.max(0.7, (Number(c.mass) || 1400) / 1000);
      const tqToHp = tq / hp;
      const tqPerTon = tq / massT;

      // Classify gearbox personality & shift feel
      let shiftFeelType = 'mt_sport';
      let shiftUpDur = 0.160;
      let shiftDownDur = 0.130;
      let cutFrac = 0.46;
      let shiftKick = 0.11;
      let redlineKissSec = 0.045;

      if (ind === 'electric') {
        shiftFeelType = 'ev_single';
        shiftUpDur = 0.080;
        shiftDownDur = 0.080;
        cutFrac = 0.30;
        shiftKick = 0.06;
        redlineKissSec = 0.0;
      } else if (id === 'gt3' || id === 'huracan') {
        shiftFeelType = 'dct_race';
        shiftUpDur = 0.088;
        shiftDownDur = 0.090;
        cutFrac = 0.34;
        shiftKick = 0.16;
        redlineKissSec = 0.025;
      } else if (id === 'gtr' || id === 'avante_n' || id === 'a45' || id === 'm4') {
        shiftFeelType = 'dct_sport';
        shiftUpDur = id === 'gtr' ? 0.106 : id === 'a45' ? 0.108 : id === 'avante_n' ? 0.112 : 0.118;
        shiftDownDur = id === 'm4' ? 0.104 : 0.102;
        cutFrac = 0.38;
        shiftKick = 0.14;
        redlineKissSec = 0.032;
      } else if (id === 'hellcat') {
        shiftFeelType = 'at_muscle';
        shiftUpDur = 0.135;
        shiftDownDur = 0.125;
        cutFrac = 0.40;
        shiftKick = 0.22;
        redlineKissSec = 0.040;
      } else if (id === 'rx7') {
        shiftFeelType = 'mt_rotary';
        shiftUpDur = 0.168;
        shiftDownDur = 0.135;
        cutFrac = 0.46;
        shiftKick = 0.13;
        redlineKissSec = 0.050;
      } else if (id === 'boss_v8') {
        shiftFeelType = 'mt_muscle';
        shiftUpDur = 0.178;
        shiftDownDur = 0.140;
        cutFrac = 0.48;
        shiftKick = 0.18;
        redlineKissSec = 0.048;
      } else {
        shiftFeelType = 'mt_sport';
        shiftUpDur = id === 's2k' ? 0.155 : id === 'mx5' ? 0.156 : id === 'gt86' ? 0.160 : id === 'exige' ? 0.162 : 0.172;
        shiftDownDur = id === 'wrx' ? 0.134 : 0.128;
        cutFrac = 0.46;
        shiftKick = 0.11;
        redlineKissSec = id === 'exige' || id === 'wrx' ? 0.042 : 0.045;
      }

      // HP/Torque-differentiated WOT upshift redzone-kiss fraction:
      // High-rev NA & Rotary climb straight to redline (0.976..0.986);
      // High-torque Turbo/SC hand off cleanly in meaty powerband (0.950..0.970).
      let wotUpFrac;
      if (ind === 'electric') {
        wotUpFrac = 0.975;
      } else if (ind === 'na' || id === 'rx7') {
        wotUpFrac = clamp(0.986 - clamp((tqToHp - 0.90) * 0.024, 0, 0.010), 0.976, 0.986);
      } else {
        const scTrim = ind === 'supercharger' && id === 'hellcat' ? 0.014 : 0;
        wotUpFrac = clamp(0.970 - clamp((tqToHp - 1.05) * 0.042, 0, 0.020) - scTrim, 0.950, 0.970);
      }

      // Active powerband drift gear floors (lands drifts squarely in 75–86% RPM) & torque-band 1st-gear ceiling
      let driftBogFloor;
      let downLandingCap;
      let firstGearDriftMaxKmh;
      const firstGearLandingCap = 0.86;
      if (id === 's2k' || id === 'mx5' || id === 'gt86' || id === 'rx7') {
        driftBogFloor = id === 's2k' ? 0.73 : id === 'mx5' ? 0.71 : id === 'gt86' ? 0.70 : 0.69;
        downLandingCap = 0.88;
        firstGearDriftMaxKmh = id === 's2k' || id === 'mx5' ? 42 : 44;
      } else if (id === 'hellcat' || id === 'boss_v8' || id === 'm4' || id === 'gtr' || id === 'huracan') {
        driftBogFloor = id === 'hellcat' ? 0.62 : id === 'boss_v8' ? 0.64 : id === 'm4' ? 0.65 : id === 'gtr' ? 0.66 : 0.68;
        downLandingCap = id === 'hellcat' ? 0.84 : id === 'boss_v8' || id === 'm4' ? 0.85 : 0.86;
        firstGearDriftMaxKmh = id === 'hellcat' ? 38 : id === 'boss_v8' || id === 'm4' ? 40 : 42;
      } else {
        const midNorm = clamp((tqPerTon - 240) / 140, 0, 1);
        driftBogFloor = lerp(0.69, 0.65, midNorm);
        downLandingCap = lerp(0.87, 0.85, midNorm);
        firstGearDriftMaxKmh = Math.round(lerp(42, 39, midNorm));
      }

      const prof = {
        shiftFeelType,
        shiftUpDur,
        shiftDownDur,
        cutFrac,
        shiftKick,
        redlineKissSec,
        wotUpFrac,
        driftBogFloor,
        downLandingCap,
        firstGearDriftMaxKmh,
        firstGearLandingCap
      };
      if (c === this.carDef) {
        this._txProfile = prof;
        this._txProfileCar = c;
        this._txProfileHp = c.baseHP;
        this._txProfileTq = c.baseTorqueNm;
      }
      return prof;
    }

    getMaxGear() {
      if (ApexGP.Cars && ApexGP.Cars.getMaxGear) {
        return ApexGP.Cars.getMaxGear(this.carDef);
      }
      const custom = this.carDef && Array.isArray(this.carDef.gearRatios) ? this.carDef.gearRatios : null;
      return custom && custom.length >= 6 && custom.length <= 9 ? custom.length - 1 : 6;
    }

    getFinalDriveRatio() {
      const rt = this.getResolvedTuning();
      if (ApexGP.Cars && ApexGP.Cars.computeFinalDriveRatio) {
        return ApexGP.Cars.computeFinalDriveRatio(rt.finalDriveVal);
      }
      return lerp(5.00, 2.50, clamp(rt.finalDriveVal, 4, 98) / 100);
    }

    getGearRatio(gear) {
      if (gear === -1) return REVERSE_RATIO;
      const maxG = this.getMaxGear();
      const gClamped = clamp(Math.round(gear || 1), 1, maxG);
      const custom = this.carDef && Array.isArray(this.carDef.gearRatios) ? this.carDef.gearRatios : null;
      if (custom && typeof custom[gClamped] === 'number' && custom[gClamped] > 0.3) {
        return custom[gClamped];
      }
      return GEAR_RATIOS[gClamped] || GEAR_RATIOS[1];
    }

    getWheelRpmForGear(gear, vLong, finalDriveRatio) {
      const ratio = Math.abs(this.getGearRatio(gear));
      const fd = finalDriveRatio || this.getFinalDriveRatio();
      return Math.abs(((vLong / WHEEL_RADIUS) * ratio * fd * 60) / (2 * Math.PI));
    }

    getMinEngagementRpm(gear) {
      if (gear <= 1) return 0;
      return Math.max(this.carDef.idleRpm * 1.35, 1350 + (gear - 2) * 140);
    }

    canEngageGear(targetGear) {
      const maxG = this.getMaxGear();
      if (targetGear === this.gear || targetGear < -1 || targetGear === 0 || targetGear > maxG) {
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
      const tx = this.getTransmissionProfile(this.carDef);
      this.pendingGear = targetGear;
      this.shiftDir = dir;
      this.shiftFeelType = tx.shiftFeelType;
      this.shiftCutFrac = tx.cutFrac;
      this.lastShiftWasWot = dir === 1 ? this.throttle > 0.72 : false;
      const isRapidAutoDown = !isPlayerManual && dir === -1 && (this.brake > 0.15 || this.throttle > 0.72);
      const isGentleCruiseUp = dir === 1 && this.throttle < 0.45;
      const upDur = isGentleCruiseUp ? tx.shiftUpDur * 1.12 : tx.shiftUpDur;
      this.shiftDuration = dir === -1 ? (isRapidAutoDown ? tx.shiftDownDur * 0.88 : tx.shiftDownDur) : upDur;
      this.shiftTimer = this.shiftDuration;
      this.upShiftHoldTimer = 0;
      this.driftUpshiftTimer = 0;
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
        if (dir === -1) {
          this.autoShiftCooldown = this.driftGearHold
            ? 0.36
            : this.brake > 0.20
              ? 0.09
              : this.throttle > 0.72
                ? 0.12
                : 0.20;
        } else {
          this.autoShiftCooldown = tx.shiftFeelType === 'dct_race' ? 0.20 : 0.26;
        }
      }

      const rpmNorm =
        (this.rpm - this.carDef.idleRpm) / (this.carDef.redline - this.carDef.idleRpm);
      if (dir === 1 && rpmNorm > 0.72 && this.throttle > 0.55) {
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
        targetRpm = car.redline * 0.85;
      } else if (this.brake > 0.20) {
        targetRpm = car.redline * 0.82;
      } else if (this.throttle > 0.72) {
        targetRpm = car.redline * 0.82;
      } else {
        targetRpm = lerp(car.redline * 0.44, car.redline * 0.72, clamp(this.throttle, 0, 1));
      }

      let bestGear = 1;
      let bestScore = Infinity;
      const maxG = this.getMaxGear();
      for (let g = 1; g <= maxG; g++) {
        const proj = this.getWheelRpmForGear(g, fwdV, finalDriveRatio);
        if (proj > car.redline * 0.89) continue;
        if (g > 1 && proj < this.getMinEngagementRpm(g) * 1.06) continue;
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
      if (this.gear < this.getMaxGear()) {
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

    step(dt, input, isRaceActive, fastSim) {
      const g = 9.81;
      const car = this.carDef;
      const rt = this.getResolvedTuning();
      const tires = rt.tireOpt;
      const pCfg = ApexGP.getEffectivePhysicsForCar
        ? ApexGP.getEffectivePhysicsForCar(car.id)
        : (ApexGP.PhysicsConfig || {});
      const stCfg = pCfg.steering || {};
      const drCfg = pCfg.drift || {};
      const dtCfg = pCfg.drivetrain || {};
      const suCfg = pCfg.suspension || {};
      const carOv = rt.carOv || {};
      const effMass = rt.effMass || car.mass;
      const globalTorqueMult = rt.torqueMult || 1.0;
      const globalBrakeMult = rt.brakeMult || 1.0;
      const globalAeroMult = rt.aeroMult || 1.0;

      if (this.impactSoundCooldown > 0) {
        this.impactSoundCooldown = Math.max(0, this.impactSoundCooldown - dt);
      }
      if (this.collisionGhostTimer > 0) {
        this.collisionGhostTimer = Math.max(0, this.collisionGhostTimer - dt);
      }
      if (this.landingSoundCooldown > 0) {
        this.landingSoundCooldown = Math.max(0, this.landingSoundCooldown - dt);
      }
      if (this.impactShake > 0) {
        this.impactShake = Math.max(0, this.impactShake - dt * 5.5);
      }
      if ((this.landingCamShake || 0) > 0) {
        this.landingCamShake = Math.max(0, this.landingCamShake - dt * 3.1);
        this.landingCamPhase = (this.landingCamPhase || 0) + dt * 34;
      } else {
        this.landingCamShake = 0;
      }
      if (Math.abs(this.landingCamDip || 0) > 0.0005) {
        this.landingCamDip = lerp(this.landingCamDip, 0, clamp(dt * 8.5, 0, 1));
      } else {
        this.landingCamDip = 0;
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
      const driftNorm = rt.driftNorm; // 0..1
      const prevAbsSlip = Math.abs(this.slipAngleDeg);
      const isFF = car.drivetrain === 'FF';
      const isAWD = car.drivetrain === 'AWD';
      const isRWD = !isFF && !isAWD;
      const isMR = car.drivetrain === 'MR';
      const isRR = car.drivetrain === 'RR';
      const powerMultPre = rt.powerMult;
      const driftSkill = clamp(
        (driftNorm - 0.42) / 0.36 + (car.concept === 'drift' ? 0.28 : 0),
        0,
        1
      );
      const baseTorqueNorm = clamp(
        (((car.baseTorqueNm || 360) * powerMultPre * globalTorqueMult) / Math.max(effMass, 700)) / 0.48,
        0.25,
        1.35
      );

      const thrRate = car.induction === 'na' ? 22 : car.induction === 'supercharger' ? 20 : 14;
      this.throttle = lerp(this.throttle, effThrottle, clamp(dt * thrRate, 0, 1));
      if (effBrake > 0.05) {
        this.brakeHoldTime = Math.min(1.0, this.brakeHoldTime + dt);
      } else {
        this.brakeHoldTime = Math.max(0, this.brakeHoldTime - dt * 6.5);
      }
      // Progressive hold-based hydraulic brake pressure (like steering hold: quick tap = gentle trim, deeper hold = full threshold braking)
      const brkHoldProg = clamp(this.brakeHoldTime / 0.56, 0, 1);
      const brkHoldScale = 0.42 + 0.58 * (0.48 * brkHoldProg + 0.52 * Math.pow(brkHoldProg, 1.45));
      const targetBrake = effBrake * brkHoldScale;
      if (targetBrake > this.brake) {
        this.brake = lerp(this.brake, targetBrake, clamp(dt * 19, 0, 1));
      } else {
        this.brake = lerp(this.brake, targetBrake, clamp(dt * 24, 0, 1));
      }

      // Shift = true mechanical rear-wheel handbrake (strictly separate from foot brake)
      // On RWD (FR/MR/RR), pulling handbrake locks rear wheels and auto-declutches; releasing with gas triggers a Clutch Kick
      if (this.clutchKickTimer > 0) {
        this.clutchKickTimer = Math.max(0, this.clutchKickTimer - dt);
      }
      if (
        this.prevHandbrakeBtn > 0.5 &&
        handbrakeBtn < 0.5 &&
        this.throttle > 0.32 &&
        speedKmh > 18 &&
        !isFF
      ) {
        this.clutchKickTimer = isRWD ? 0.38 : 0.24;
        this.clutchKickStrength = clamp(this.throttle * (isRWD ? 1.0 : 0.45), 0.25, 1.0);
      }
      this.prevHandbrakeBtn = handbrakeBtn;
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
      if (this.postImpactDirectSteerTimer > 0) {
        this.postImpactDirectSteerTimer = Math.max(0, this.postImpactDirectSteerTimer - dt);
      }
      // Always guarantee direct player steering on offroad (offtrack / sand / gravel) or right after wall/car impact
      const isOffSurface =
        this.surface === 'offtrack' ||
        this.surface === 'sand' ||
        this.surface === 'gravel' ||
        (this.offtrackWheelRatio || 0) >= 0.5;
      const isDirectSteerPriority = isOffSurface || this.postImpactDirectSteerTimer > 0;

      const prevSlipRad = speed > 4 && this.vLong > 1.5 ? Math.atan2(this.vLat, Math.max(this.vLong, 2.5)) : 0;
      const preLr = isMR ? 1.32 : isRR ? 1.28 : 1.40;
      const prevVLatR = this.vLat + preLr * this.yawRate;
      const prevRearSlipRad = speed > 3.5 && this.vLong > 1.5 ? Math.atan2(prevVLatR, Math.max(this.vLong, 2.5)) : 0;
      const prevRearSlipDeg = Math.abs((prevRearSlipRad * 180) / Math.PI);
      const isTrueRearSlide =
        !isDirectSteerPriority && this.vLong > 3.0 && this.vLat * prevVLatR > 0.02 && prevRearSlipDeg >= 3.5;

      // V19: Genuine drift steering assist ONLY engages above 8.5 deg rear slide (never locks or swallows mild slides!)
      const inRealDrift = isTrueRearSlide && prevAbsSlip >= 8.5;
      const isCounterPre =
        (inRealDrift || (this.counterSteerLatch && isTrueRearSlide && prevAbsSlip >= 5.0)) &&
        rawSteer * prevSlipRad > 0.01
          ? Math.abs(rawSteer)
          : 0;
      const isInwardPre = inRealDrift && rawSteer * prevSlipRad < -0.01 ? Math.abs(rawSteer) : 0;

      if ((isTrueRearSlide && prevAbsSlip >= 7.5) || (!isDirectSteerPriority && this.handbrakeBlend > 0.15)) {
        if (Math.abs(prevSlipRad) > 0.04) {
          this.lastDriftSign = Math.sign(prevSlipRad);
        }
        this.peakDriftSlipDeg = Math.max(this.peakDriftSlipDeg || 0, prevAbsSlip);
        this.driftSettleTimer = 0.65;
      } else {
        this.driftSettleTimer = Math.max(0, this.driftSettleTimer - dt);
        if (this.driftSettleTimer <= 0) {
          this.peakDriftSlipDeg = 0;
        }
      }

      if (inRealDrift && isCounterPre > 0.10) {
        this.counterSteerLatch = true;
      }
      if (
        isDirectSteerPriority ||
        handbrakeBtn > 0.5 ||
        Math.abs(rawSteer) < 0.08 ||
        prevAbsSlip < 4.5 ||
        !isTrueRearSlide ||
        isInwardPre > 0.08
      ) {
        this.counterSteerLatch = false;
      }
      // V19: Zero-degree steering lock removed completely — player steering input is never blocked!
      this.postZeroHoldLatch = false;
      this.postZeroHoldTimer = 0;
      this.postZeroTimer = 0;
      this.postZeroReleaseTimer = 0;

      if (isCounterPre > 0.14 && handbrakeBtn < 0.5) {
        this.driftGraceTimer = 0;
      }
      if (handbrakeBtn > 0.5 && speedKmh > 20) {
        this.intentionalDriftLock = true;
        this.driftGraceTimer = 0.70;
      } else if (
        this.driftGraceTimer <= 0 &&
        this.handbrakeBlend < 0.05 &&
        !(isInwardPre > 0.08 && !this.postZeroHoldLatch && this.throttle > 0.25 && isTrueRearSlide) &&
        (prevAbsSlip < 2.6 || !isTrueRearSlide)
      ) {
        this.intentionalDriftLock = false;
        this.driftTargetInitialized = false;
      }

      // Smoothed drift slip-angle target shaped by drivetrain, torque & speed:
      //  - Handbrake / Inward steer + gas: builds & holds drift angle according to car specs
      //  - Neutral steer: gently unwinds toward 0 deg (never locks indefinitely, never snaps)
      //  - Counter-steer: briskly unwinds toward 0 deg
      if (this.handbrakeBlend > 0.1 && speedKmh > 20) {
        this.driftTargetInitialized = true;
        if (isFF) {
          this.driftTargetDeg = clamp(Math.max(12, Math.min(26, prevAbsSlip + 3)), 12, 26);
        } else if (isAWD) {
          this.driftTargetDeg = clamp(Math.max(16, Math.min(28, prevAbsSlip + 4)), 16, 28);
        } else {
          const minRwdHb = handbrakeBtn > 0.5 ? 20 : 16;
          this.driftTargetDeg = clamp(Math.max(minRwdHb, Math.min(38, prevAbsSlip + 6)), 16, 39);
        }
      } else if (this.intentionalDriftLock && this.throttle > 0.18 && speedKmh > 22) {
        const curT = this.driftTargetInitialized ? this.driftTargetDeg : prevAbsSlip;
        this.driftTargetInitialized = true;
        const spdTorqueScale = lerp(1.15, 0.78, clamp((speedKmh - 45) / 160, 0, 1));
        const livePowerNorm = baseTorqueNorm * spdTorqueScale;
        if (isCounterPre > 0.08 || this.counterSteerLatch || this.postZeroHoldLatch) {
          this.driftTargetDeg = 0;
        } else if (isFF) {
          // FF e-LSD front pull cleanly straightens the car under throttle
          this.driftTargetDeg = Math.max(0, curT - dt * (18 + 22 * this.throttle));
        } else if (isRWD) {
          const rwdLayoutMult = car.drivetrain === 'MR' ? 1.08 : car.drivetrain === 'RR' ? 1.04 : 1.0;
          const rwdMaxOverDeg = clamp(24 + livePowerNorm * 18, 27, 44);
          if (isInwardPre > 0.08) {
            const baseT = Math.max(curT, 16);
            const curlRate = (1.7 + livePowerNorm * 1.8) * rwdLayoutMult;
            this.driftTargetDeg = lerp(baseT, rwdMaxOverDeg, clamp(dt * curlRate, 0, 1));
          } else {
            // Neutral steer: gradual, controlled unwind toward 0 deg (~14 deg/s)
            this.driftTargetDeg = Math.max(0, curT - dt * (drCfg.neutralUnwindRate !== undefined ? drCfg.neutralUnwindRate : 14.0));
          }
        } else {
          // AWD: planted 4-wheel power-slide angle
          const awdMaxDeg = clamp(21 + livePowerNorm * 6, 21, 28);
          if (isInwardPre > 0.08) {
            const baseT = Math.max(curT, 15);
            this.driftTargetDeg = lerp(baseT, awdMaxDeg, clamp(dt * 1.85, 0, 1));
          } else {
            this.driftTargetDeg = Math.max(0, curT - dt * ((drCfg.neutralUnwindRate !== undefined ? drCfg.neutralUnwindRate : 14.0) * 1.14));
          }
        }
      } else {
        this.driftTargetDeg = 0;
        this.driftTargetInitialized = false;
      }

      // Track steering hold duration so initial tap sensitivity & progressive hold travel adapt cleanly
      const steerDir = Math.abs(rawSteer) > 0.05 ? Math.sign(rawSteer) : 0;
      if (steerDir !== 0 && steerDir === this.steerHoldDir) {
        this.steerHoldTime = Math.min(2.4, this.steerHoldTime + dt);
      } else {
        this.steerHoldTime = 0;
        this.steerHoldDir = steerDir;
      }
      const massNorm = clamp((effMass - 1000) / 850, 0, 1);
      const massSteerScale = lerp(1.10, 0.84, massNorm);
      let conceptSteerMult = 1.0;
      let conceptIzzMult = 1.0;
      let conceptMaxSteerMult = 1.0;
      if (car.concept === 'corner') {
        conceptSteerMult = 1.22;
        conceptIzzMult = 0.86;
        conceptMaxSteerMult = 1.16;
      } else if (car.concept === 'drift') {
        conceptSteerMult = 1.04;
        conceptIzzMult = 0.96;
        conceptMaxSteerMult = 1.08;
      } else if (car.concept === 'straight') {
        conceptSteerMult = 0.93;
        conceptIzzMult = 1.06;
        conceptMaxSteerMult = 0.98;
      }
      const carHandlingResp = conceptSteerMult * massSteerScale;

      const hiSpdSteer = Math.pow(clamp((speedKmh - 45) / 165, 0, 1), 0.78);
      const thrFactor = clamp(this.throttle, 0, 1);
      const dynSteerBlend = clamp((speedKmh - 15) / 45, 0.25, 1.0);

      // Weightier speed-dependent steering envelope (~30% reduced input for planted, realistic steering weight)
      const cfgLowRad = ((stCfg.maxSteerLowDeg !== undefined ? stCfg.maxSteerLowDeg : 16.9) * Math.PI) / 180;
      const cfgHighRad = ((stCfg.maxSteerHighDeg !== undefined ? stCfg.maxSteerHighDeg : 3.8) * Math.PI) / 180;
      const baseMaxSteerRad =
        lerp(cfgLowRad, cfgHighRad, Math.pow(clamp((speedKmh - 20) / 200, 0, 1), 0.82)) * conceptMaxSteerMult;
      const throttleSteerEnv = lerp(1.04, 0.96, thrFactor);
      const accelSteerBase = lerp(1.0, throttleSteerEnv, dynSteerBlend);

      // Single smooth, continuous, monotonic steering hold ramp (0 -> 1.40s) with zero mid-hold knee/surge.
      // At mid-high speeds (> ~55 km/h), short taps start lighter/calmer and sustained holds climb evenly to full lock.
      const holdRamp = clamp(this.steerHoldTime / 1.40, 0, 1);
      const holdInputScale = lerp(0.45, 1.0, clamp((Math.abs(rawSteer) - 0.25) / 0.55, 0, 1));
      const tapGate = clamp((speedKmh - 55) / 75, 0, 1) * (1 - clamp(this.handbrakeBlend, 0, 1));
      const hiSpdHoldGate = clamp((speedKmh - 55) / 95, 0, 1);
      const fullHoldMult = car.concept === 'corner' ? 2.80 : 2.45;
      const cornerHardCapRad = (18.0 * Math.PI) / 180;
      const conceptCapRad =
        car.concept === 'corner'
          ? Math.min(cornerHardCapRad, cfgLowRad * conceptMaxSteerMult * 1.04)
          : cfgLowRad * conceptMaxSteerMult * 0.92;
      const endTargetRad = Math.min(
        conceptCapRad,
        lerp(
          baseMaxSteerRad * accelSteerBase,
          Math.min(conceptCapRad, baseMaxSteerRad * fullHoldMult),
          hiSpdHoldGate * holdInputScale
        )
      );
      const tapStartFrac = lerp(1.0, 0.32, tapGate);
      const startTargetRad = Math.min(endTargetRad, baseMaxSteerRad * tapStartFrac);
      const maxSteerRad = Math.min(conceptCapRad, lerp(startTargetRad, endTargetRad, holdRamp));
      const slideStartDeg = this.intentionalDriftLock || this.handbrakeBlend > 0.2 ? 9.0 : 11.5;
      const slideFactor = clamp((prevAbsSlip - slideStartDeg) / 16.0, 0, 1);

      const driftLockRad = ((stCfg.driftMaxLockDeg !== undefined ? stCfg.driftMaxLockDeg : 29.8) * Math.PI) / 180;
      const physMaxLockRad = car.concept === 'drift' ? driftLockRad : driftLockRad * 0.88;
      const inDriftOrSettle =
        !isDirectSteerPriority &&
        (this.intentionalDriftLock || this.driftSettleTimer > 0 || inRealDrift);
      const steerIntoCorner = inRealDrift && rawSteer * prevSlipRad < -0.01 ? Math.abs(rawSteer) : 0;
      const isCounterSteerInput = inRealDrift && rawSteer * prevSlipRad > 0.01 ? Math.abs(rawSteer) : 0;
      // Neutral drift self-align only activates when releasing steering in an active >= 5.5 deg rear slide
      const lowSpdAlignGate = clamp((speedKmh - 28.0) / 22.0, 0, 1);
      const alignBlend =
        isTrueRearSlide && prevAbsSlip >= 5.5
          ? clamp((prevAbsSlip - 5.5) / 6.0, 0, 1) * lowSpdAlignGate
          : 0;
      const driftSteerAuthority = endTargetRad;
      const cfgCounterExtra = drCfg.counterExtraDeg !== undefined ? drCfg.counterExtraDeg : 4.2;
      const cfgCounterLeadYaw = drCfg.counterLeadYaw !== undefined ? drCfg.counterLeadYaw : 1.15;
      const cfgNeutralAlign = drCfg.neutralAlignRatio !== undefined ? drCfg.neutralAlignRatio : 0.84;

      // V19: Direct steering is ALWAYS honored below 8.5 deg; zero 0-deg locking or near-zero attenuation!
      let targetSteer;
      if (!isDirectSteerPriority && isCounterSteerInput > 0.08) {
        const slipProg = clamp(prevAbsSlip / 24.0, 0, 1);
        const extraCounterRad =
          ((cfgCounterExtra * Math.pow(slipProg, 1.15)) * Math.PI) / 180 * isCounterSteerInput;
        const unwindSpd = prevAbsSlip > 0.5 ? Math.max(0, -(this.yawRate * Math.sign(prevSlipRad))) : 0;
        const leadBackoff = clamp(1.0 - unwindSpd / Math.max(0.45, cfgCounterLeadYaw), 0, 1);
        const counterAlignSteer = clamp(
          prevSlipRad * lerp(0.86, 0.94, leadBackoff) + Math.sign(prevSlipRad) * extraCounterRad * leadBackoff,
          -physMaxLockRad,
          physMaxLockRad
        );
        const cBlend = clamp((prevAbsSlip - 8.5) / 5.0, 0, 1);
        targetSteer = lerp(rawSteer * maxSteerRad, counterAlignSteer, cBlend);
      } else if (!isDirectSteerPriority && Math.abs(rawSteer) < 0.08 && alignBlend > 0.01) {
        targetSteer = clamp(prevSlipRad * cfgNeutralAlign * alignBlend, -physMaxLockRad * 0.80, physMaxLockRad * 0.80);
      } else if (!isDirectSteerPriority && steerIntoCorner > 0.08) {
        const inwardBlend = clamp((prevAbsSlip - 8.5) / 8.0, 0, 1);
        const angleCatch = clamp((prevAbsSlip - 14.0) / 14.0, 0, 1);
        const inwardCast = prevSlipRad * lerp(0.36, 0.52, angleCatch);
        const inwardAdd = rawSteer * maxSteerRad * lerp(0.24, 0.06, angleCatch);
        const inwardDriftSteer = clamp(inwardCast + inwardAdd, -physMaxLockRad * 0.78, physMaxLockRad * 0.78);
        targetSteer = lerp(rawSteer * maxSteerRad, inwardDriftSteer, inwardBlend);
      } else {
        targetSteer = rawSteer * maxSteerRad;
      }

      const tireGripResp = lerp(tires.gripTurnInMult !== undefined ? tires.gripTurnInMult : 1.0, 1.0, Math.max(slideFactor, alignBlend));
      const agilityFactor = clamp(carHandlingResp * tireGripResp * rt.turnInMult, 0.80, 1.28);
      const rateLo = stCfg.uniformRateLow !== undefined ? stCfg.uniformRateLow : 8.6;
      const rateHi = stCfg.uniformRateHigh !== undefined ? stCfg.uniformRateHigh : 6.0;
      const unwindReturnRate = stCfg.unwindReturnRate !== undefined ? stCfg.unwindReturnRate : 18.0;
      const straightDriftSluggish =
        car.concept === 'straight'
          ? Math.max(clamp((prevAbsSlip - 6.0) / 14.0, 0, 1), clamp(this.handbrakeBlend * 0.55, 0, 0.55))
          : 0;
      const straightSteerScale = lerp(1.0, 0.54, straightDriftSluggish);
      const effUnwindRate = lerp(unwindReturnRate, unwindReturnRate * 0.45, straightDriftSluggish);
      const baseSteerSpeed = lerp(rateLo, rateHi, hiSpdSteer) * agilityFactor * straightSteerScale;
      // Weighty turn-in preserved, while drift unwinding & neutral steering release return crisply to 0 deg!
      // Straight-line cars feel intentionally heavier/sluggish on drift entry and recovery.
      const isUnwindSteer =
        Math.abs(targetSteer) < Math.abs(this.steerAngle) - 0.005 || targetSteer * this.steerAngle < 0;
      const steerSpeed =
        inDriftOrSettle && isUnwindSteer
          ? Math.max(baseSteerSpeed, effUnwindRate)
          : Math.abs(rawSteer) < 0.08 && Math.abs(targetSteer) < 0.01
            ? Math.max(baseSteerSpeed, lerp(11.5, 6.2, straightDriftSluggish))
            : baseSteerSpeed;
      this.steerAngle = clamp(
        lerp(this.steerAngle, targetSteer, clamp(dt * steerSpeed, 0, 1)),
        -physMaxLockRad,
        physMaxLockRad
      );
      this.steerNormalized = clamp(
        slideFactor > 0.25
          ? this.steerAngle / Math.max(driftSteerAuthority, 0.25)
          : this.steerAngle / Math.max(baseMaxSteerRad, 0.05),
        -1,
        1
      );
      this.driftBlend = Math.max(this.handbrakeBlend, slideFactor);

      // Reuse cached trackInfo from previous substep's resolveWallCollision when available
      const tInfo = this.trackInfo || this.track.query(this.x, this.z, this.splineIndex, this._queryOut);
      this.splineIndex = tInfo.index;
      this.surface = tInfo.surface;
      this.trackInfo = tInfo;
      if (isRaceActive && this.surface === 'offtrack' && this.track && !this.track.isOpenArena) {
        this.lapOffTrackSec = (this.lapOffTrackSec || 0) + dt;
      }

      // Per-wheel surface sampling, grip, rolling drag & Crr (FL=0, FR=1, RL=2, RR=3)
      const brakeFrontFrac = rt.brakeFrontFrac;
      const cStyle = car.style || {};
      const wFrontZ = (cStyle.bodyLen || 4.46) * 0.31 + clamp(Number(cStyle.dashToAxle) || 0, -0.28, 0.36) * 0.62;
      const wRearZ = -wFrontZ;
      const wWheelbase = Math.max(1.8, wFrontZ - wRearZ);
      const wHalfTrack = (cStyle.bodyWidth || 1.88) * 0.470;
      const wLocalX = this._wLocalX || (this._wLocalX = [0, 0, 0, 0]);
      wLocalX[0] = wHalfTrack; wLocalX[1] = -wHalfTrack; wLocalX[2] = wHalfTrack; wLocalX[3] = -wHalfTrack;
      const wLocalZ = this._wLocalZ || (this._wLocalZ = [0, 0, 0, 0]);
      wLocalZ[0] = wFrontZ; wLocalZ[1] = wFrontZ; wLocalZ[2] = wRearZ; wLocalZ[3] = wRearZ;
      const sinHPre = Math.sin(this.heading);
      const cosHPre = Math.cos(this.heading);

      if (!this.wheelSurfaces || this.wheelSurfaces.length !== 4) {
        this.wheelSurfaces = ['asphalt', 'asphalt', 'asphalt', 'asphalt'];
      }
      if (!this.wheelSurfaceGrip || this.wheelSurfaceGrip.length !== 4) {
        this.wheelSurfaceGrip = [1.0, 1.0, 1.0, 1.0];
      }
      if (!this.wheelSurfaceDrag || this.wheelSurfaceDrag.length !== 4) {
        this.wheelSurfaceDrag = [0.014, 0.014, 0.014, 0.014];
      }
      if (!this.wheelSurfaceCrr || this.wheelSurfaceCrr.length !== 4) {
        this.wheelSurfaceCrr = [0.024, 0.024, 0.024, 0.024];
      }
      const surfOut = this._wheelSurfOut || (this._wheelSurfOut = { surface: 'asphalt', density: 0, offDepth: 0 });
      const hasCornerSurfSampler = !!(this.track && typeof this.track.sampleCornerSurface === 'function');
      const lowSpdOffBlend = clamp(1 - (speedKmh - 12) / 48, 0, 1);
      const surfSmoothAlpha = clamp(dt * 22, 0, 1);
      const rawWGrip = this._rawWGrip || (this._rawWGrip = [1, 1, 1, 1]);
      const rawWDrag = this._rawWDrag || (this._rawWDrag = [0.014, 0.014, 0.014, 0.014]);
      const rawWCrr = this._rawWCrr || (this._rawWCrr = [0.024, 0.024, 0.024, 0.024]);
      const rawWOffFlag = this._rawWOffFlag || (this._rawWOffFlag = [0, 0, 0, 0]);
      let offCount = 0;
      let kerbCount = 0;
      let looseCount = 0;

      for (let wi = 0; wi < 4; wi++) {
        let wSurf = this.surface || 'asphalt';
        let wDens = tInfo.surfaceDensity !== undefined ? tInfo.surfaceDensity : 0.6;
        let wOffDepth = (wSurf === 'offtrack' || wSurf === 'sand' || wSurf === 'gravel') ? 1.0 : 0;
        if (hasCornerSurfSampler) {
          const wx = this.x + wLocalZ[wi] * sinHPre + wLocalX[wi] * cosHPre;
          const wz = this.z + wLocalZ[wi] * cosHPre - wLocalX[wi] * sinHPre;
          this.track.sampleCornerSurface(wx, wz, tInfo, surfOut);
          wSurf = surfOut.surface || 'asphalt';
          wDens = surfOut.density !== undefined ? surfOut.density : 0;
          wOffDepth = surfOut.offDepth !== undefined ? surfOut.offDepth : 0;
        }
        this.wheelSurfaces[wi] = wSurf;

        let gW = 1.0;
        let dW = 0.014;
        let cW = 0.024;
        let isOffW = 0;
        if (wSurf === 'kerb') {
          gW = 0.87 * rt.suspOpt.kerbGripMult;
          dW = 0.022;
          cW = 0.038;
          kerbCount++;
        } else if (wSurf === 'sand' || wSurf === 'gravel') {
          isOffW = 1;
          offCount++;
          looseCount++;
          const baseOffGrip = rt.tireOpt.offtrackGrip;
          const offDensity = clamp(wDens, 0.2, 1.0);
          const surfGripMult = wSurf === 'sand'
            ? lerp(0.96, 0.74, offDensity)
            : lerp(1.00, 0.80, offDensity);
          const surfDragMult = wSurf === 'sand'
            ? lerp(0.95, 1.65, offDensity)
            : lerp(0.95, 1.45, offDensity);
          const densCrrScale = wSurf === 'sand'
            ? lerp(0.95, 1.70, offDensity)
            : lerp(0.90, 1.45, offDensity);
          const effOffGrip = baseOffGrip * surfGripMult;
          gW = lerp(effOffGrip, Math.max(effOffGrip, Math.min(0.90, effOffGrip + 0.14)), lowSpdOffBlend);
          dW = rt.tireOpt.offtrackDrag * surfDragMult * lerp(1.0, 0.55, lowSpdOffBlend);
          cW = rt.tireOpt.offtrackCrr * densCrrScale;
        } else if (wSurf === 'offtrack') {
          isOffW = 1;
          offCount++;
          const baseOffGrip = rt.tireOpt.offtrackGrip;
          const fullOffGrip = lerp(baseOffGrip, Math.max(baseOffGrip, Math.min(0.92, baseOffGrip + 0.16)), lowSpdOffBlend);
          const fullOffDrag = rt.tireOpt.offtrackDrag * lerp(1.0, 0.55, lowSpdOffBlend);
          const fullOffCrr = rt.tireOpt.offtrackCrr;
          const edgeBlend = clamp(wOffDepth, 0.35, 1.0);
          gW = lerp(1.0, fullOffGrip, edgeBlend);
          dW = lerp(0.014, fullOffDrag, edgeBlend);
          cW = lerp(0.024, fullOffCrr, edgeBlend);
        }
        rawWGrip[wi] = gW;
        rawWDrag[wi] = dW;
        rawWCrr[wi] = cW;
        rawWOffFlag[wi] = isOffW;
      }

      this.offtrackWheelRatio = offCount * 0.25;
      this.kerbWheelRatio = kerbCount * 0.25;
      this.looseWheelRatio = looseCount * 0.25;

      if (this.wetness > 0) {
        const pavedWheelRatio = 1.0 - this.offtrackWheelRatio;
        const hydroTarget =
          speedKmh > 130 && this.wetness > 0.35
            ? clamp((speedKmh - 130) / 130, 0, 1) * this.wetness * pavedWheelRatio
            : 0;
        this.hydroplane = lerp(this.hydroplane || 0, hydroTarget, Math.min(1, dt * 4.5));
        const wetPavedMult = (1.0 - 0.18 * this.wetness) * (1.0 - this.hydroplane * 0.08);
        const wetOffMult = 1.0 - 0.06 * this.wetness;
        for (let wi = 0; wi < 4; wi++) {
          rawWGrip[wi] *= rawWOffFlag[wi] ? wetOffMult : wetPavedMult;
        }
      } else {
        this.hydroplane = 0;
      }

      for (let wi = 0; wi < 4; wi++) {
        this.wheelSurfaceGrip[wi] = lerp(this.wheelSurfaceGrip[wi], rawWGrip[wi], surfSmoothAlpha);
        this.wheelSurfaceDrag[wi] = lerp(this.wheelSurfaceDrag[wi], rawWDrag[wi], surfSmoothAlpha);
        this.wheelSurfaceCrr[wi] = lerp(this.wheelSurfaceCrr[wi], rawWCrr[wi], surfSmoothAlpha);
      }

      const gFL = this.wheelSurfaceGrip[0];
      const gFR = this.wheelSurfaceGrip[1];
      const gRL = this.wheelSurfaceGrip[2];
      const gRR = this.wheelSurfaceGrip[3];
      const frontSurfaceGrip = (gFL + gFR) * 0.5;
      const rearSurfaceGrip = (gRL + gRR) * 0.5;
      const surfaceGrip = (frontSurfaceGrip + rearSurfaceGrip) * 0.5;
      const driveSurfaceGrip = isFF
        ? frontSurfaceGrip
        : isRWD
          ? rearSurfaceGrip
          : frontSurfaceGrip * 0.45 + rearSurfaceGrip * 0.55;
      const brakeSurfaceGrip = frontSurfaceGrip * brakeFrontFrac + rearSurfaceGrip * (1 - brakeFrontFrac);
      const rollingDrag =
        (this.wheelSurfaceDrag[0] + this.wheelSurfaceDrag[1] + this.wheelSurfaceDrag[2] + this.wheelSurfaceDrag[3]) * 0.25;
      const crr =
        (this.wheelSurfaceCrr[0] + this.wheelSurfaceCrr[1] + this.wheelSurfaceCrr[2] + this.wheelSurfaceCrr[3]) * 0.25;

      const bumpMag = tInfo.bump || 0;
      const suspBumpMult =
        rt.suspOpt.id === 'soft' ? 0.55 : rt.suspOpt.id === 'hard' ? 1.55 : 1.0;
      const bumpActive = bumpMag > 0.08 && speed > 10;
      const curNormalLoad = this.normalLoad !== undefined ? this.normalLoad : 1.0;
      this.landingUnsettleTimer = Math.max(0, (this.landingUnsettleTimer || 0) - dt);
      const landingGripDip =
        this.landingUnsettleTimer > 0
          ? clamp((this.landingImpact || 0) * 0.28 * (this.landingUnsettleTimer / 0.45), 0, 0.34)
          : 0;
      const suspArch = this.getSuspensionArch();
      const bumpLoadRet = suspArch.bumpGripRet !== undefined ? suspArch.bumpGripRet : 0.95;
      const effNormLoad = curNormalLoad < 1.0 ? lerp(curNormalLoad, 1.0, (bumpLoadRet - 0.85) * 1.4) : curNormalLoad;
      const gripLoadScale = this.airborne
        ? 0.03
        : Math.pow(clamp(effNormLoad, 0.12, 1.65), 0.72) * (1 - landingGripDip);

      // Tuning modifiers (inherent chassis + 4 selectable parts)
      const powerMult = rt.powerMult;
      const maxGear = this.getMaxGear();
      const finalDriveRatio = this.getFinalDriveRatio();
      const suspNorm = rt.suspNorm;
      const aeroNorm = rt.aeroNorm;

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
      this.longWheelspin = 0;
      this.launchSquat = 0;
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
            this.launchBoostTimer = 1.35;
            this.clutchEngagement = 0.95;
            this.launchSquat = 1.0;
            // Crisp clutch-drop leap off the line + immediate driven-wheel slip chirp
            const launchKick = car.drivetrain === 'AWD' ? 1.10 : (car.drivetrain === 'MR' || car.drivetrain === 'RR') ? 0.92 : 0.78;
            this.vLong = Math.max(this.vLong, launchKick);
            this.longWheelspin = Math.max(this.longWheelspin, car.drivetrain === 'AWD' ? 0.52 : 0.78);
            this.emitPop(1.25 * (car.popcornIntensity || 0.92), 'shift');
          }
        }
        if (this.launchSquat > 0) {
          this.launchSquat = Math.max(0, this.launchSquat - dt * 1.9);
        }
        if (this.launchBoostTimer > 0) {
          this.launchBoostTimer = Math.max(0, this.launchBoostTimer - dt);
          if (rawThrottle < 0.35 || rawBrake > 0.25 || this.gear < 1 || this.gear > 2) {
            this.launchBoostTimer = 0;
      this.longWheelspin = 0;
      this.launchSquat = 0;
          }
        }
      }

      const tx = this.getTransmissionProfile(car);
      if (this.shiftKickTimer > 0) {
        this.shiftKickTimer = Math.max(0, this.shiftKickTimer - dt);
      }

      if (this.shiftTimer > 0) {
        this.shiftTimer = Math.max(0, this.shiftTimer - dt);
        const shiftProg = 1 - this.shiftTimer / Math.max(this.shiftDuration, 0.01);
        const cutFrac = this.shiftCutFrac || tx.cutFrac || 0.42;
        if (shiftProg >= cutFrac && !this.shiftSwapped) {
          this.gear = this.pendingGear;
          this.shiftSwapped = true;
          if (this.shiftDir === 1 && this.throttle > 0.72 && this.gear > 1) {
            this.shiftKickTimer = 0.06;
            this.shiftKickStrength = tx.shiftKick * clamp((this.throttle - 0.50) / 0.50, 0, 1);
          }
        }
        const targetWheelRpm = this.getWheelRpmForGear(
          this.pendingGear,
          this.vLong,
          finalDriveRatio
        );
        if (shiftProg < cutFrac) {
          const dipFloor = tx.shiftFeelType === 'at_muscle' ? 0.10 : tx.shiftFeelType === 'mt_sport' || tx.shiftFeelType === 'mt_rotary' || tx.shiftFeelType === 'mt_muscle' ? 0.04 : 0.05;
          this.clutchEngagement = lerp(this.clutchEngagement, dipFloor, clamp(dt * 42, 0, 1));
          if (this.shiftDir === -1 && this.pendingGear > 0) {
            // Crisp rev-match blip on downshift
            this.rpm = lerp(
              this.rpm,
              clamp(targetWheelRpm * 1.04, car.idleRpm, car.redline * 0.995),
              clamp(dt * 28, 0, 1)
            );
          } else {
            const dropRate = tx.shiftFeelType === 'dct_race' ? 20 : tx.shiftFeelType === 'dct_sport' ? 17 : 13;
            this.rpm = lerp(
              this.rpm,
              clamp(targetWheelRpm, car.idleRpm, car.redline),
              clamp(dt * dropRate, 0, 1)
            );
          }
        } else {
          const reEngage = clamp((shiftProg - cutFrac) / Math.max(1 - cutFrac, 0.20), 0.08, 1.0);
          const reRate = tx.shiftFeelType === 'dct_race' ? 40 : tx.shiftFeelType === 'dct_sport' ? 36 : 30;
          this.clutchEngagement = lerp(this.clutchEngagement, reEngage, clamp(dt * reRate, 0, 1));
          this.rpm = lerp(
            this.rpm,
            clamp(targetWheelRpm, car.idleRpm, car.redline),
            clamp(dt * 26, 0, 1)
          );
        }
        this._driftLimiterDemand = false;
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
        // RWD handbrake auto-declutch: prevents rear wheel lock from fighting engine and allows free-rev staging for clutch kick
        const rwdHbDeclutch = isRWD && absV > 1.5 ? this.handbrakeBlend : 0;
        const effClutchTarget = rwdHbDeclutch > 0.05 ? lerp(clutchTarget, 0.04, rwdHbDeclutch) : clutchTarget;
        this.clutchEngagement = lerp(this.clutchEngagement, effClutchTarget, clamp(dt * (rwdHbDeclutch > 0.1 ? 30 : 22), 0, 1));
        const hbFreeRevTarget = car.idleRpm + this.throttle * (car.redline - car.idleRpm) * 0.74;
        const freeRpm =
          rwdHbDeclutch > 0.15
            ? Math.max(wheelRpm * 0.85, hbFreeRevTarget)
            : this.gear === 1 && this.launchBoostTimer > 0
              ? this.getLaunchTargetRpm() + 950
              : car.idleRpm + this.throttle * (this.gear === -1 ? 2600 : 2400);
        const launchRpmFlare =
          this.gear === 1 && this.launchBoostTimer > 0.55
            ? Math.pow(clamp((this.launchBoostTimer - 0.55) / 0.80, 0, 1), 1.15) * 1250
            : 0;
        const wheelspinRpmFlare =
          this.gear <= 2 && this.longWheelspin > 0.12
            ? this.longWheelspin * (this.gear === 1 ? 920 : 480)
            : 0;
        // 2-Stage angle-proportional drift wheelspin RPM model (physics-bounded by gear leverage & powerband):
        //   - Prevents unrealistic +4,000 RPM surges when lugging tall gears (e.g. manual 5th @ low RPM)
        //   - Stage 1 (12..24°): natural wheelspin flare inside powerband without premature fuel-cut
        //   - Stage 2 (25°+ RWD/drift, 28°+ AWD, heavy throttle): climbs into 97–100% fuel-cut ONLY when gear torque supports it
        const absSlipDegRpm = Math.abs(this.slipAngleDeg || 0);
        const driftFlareActive =
          this.gear > 0 &&
          absV > 4.0 &&
          this.throttle > 0.22 &&
          absSlipDegRpm > 12.0 &&
          car.induction !== 'electric';
        const stage1 = driftFlareActive ? clamp((absSlipDegRpm - 12.0) / 12.0, 0, 1) : 0;
        const thrF = driftFlareActive ? clamp((this.throttle - 0.22) / 0.68, 0, 1) : 0;
        const tqPerTonNow = (car.baseTorqueNm || 320) / Math.max((car.mass || 1400) / 1000, 0.7);
        const pwrFlareNorm = clamp((tqPerTonNow - 180) / 380, 0, 1);
        const minSlipWheelRpm =
          this.gear === 1 && absV < 5.5 && this.throttle > 0.1
            ? Math.max(wheelRpm, car.idleRpm + this.throttle * 1650)
            : wheelRpm;

        const wheelRpmFrac = clamp(minSlipWheelRpm / Math.max(car.redline, 1000), 0, 1.05);
        const effGearRatio = Math.abs(this.getGearRatio(this.gear) || 1.0) * (finalDriveRatio / 3.7);
        const gearSpinLev = clamp((effGearRatio - 0.55) / 1.05, 0.14, 1.0);
        const rawBand = clamp((wheelRpmFrac - 0.34) / 0.24, 0, 1);
        const bandAvail = rawBand * rawBand * (3 - 2 * rawBand);
        const lowGearBonus = clamp((effGearRatio - 1.55) / 0.90, 0, 0.62);
        const tallGearDamp = this.gear >= 5 ? 0.42 : this.gear === 4 ? 0.72 : 1.0;
        const torqueAuthority = clamp(
          gearSpinLev * Math.max(bandAvail, lowGearBonus) * tallGearDamp * (0.72 + 0.38 * pwrFlareNorm),
          0,
          1.0
        );

        const dtFlareMax = isRWD
          ? lerp(0.16, 0.24, pwrFlareNorm)
          : isAWD
            ? lerp(0.12, 0.18, pwrFlareNorm)
            : lerp(0.06, 0.10, pwrFlareNorm);
        const driftRpmFlare = stage1 * thrF * car.redline * dtFlareMax * torqueAuthority;
        const clutchKickFlare =
          this.clutchKickTimer > 0 && isRWD
            ? (this.clutchKickTimer / 0.38) * 650 * this.clutchKickStrength * clamp(torqueAuthority + 0.25, 0.25, 1.0)
            : 0;
        let coupledRpm =
          lerp(freeRpm, minSlipWheelRpm, this.clutchEngagement) +
          launchRpmFlare +
          wheelspinRpmFlare +
          driftRpmFlare +
          clutchKickFlare;

        // Stage 1: only lift RPM toward powerband when gear leverage & wheel RPM physically support wheelspin
        if (driftFlareActive && thrF > 0.15 && torqueAuthority > 0.20) {
          const s1Auth = clamp((torqueAuthority - 0.20) / 0.42, 0, 1);
          const s1FloorFrac = isFF ? lerp(0.75, 0.87, stage1) : lerp(0.80, 0.925, stage1);
          const s1Target = Math.min(
            car.redline * s1FloorFrac,
            minSlipWheelRpm + car.redline * 0.32 * torqueAuthority
          );
          const s1Blended = Math.max(coupledRpm, lerp(coupledRpm, s1Target, stage1 * thrF * 0.84 * s1Auth));
          const s1Cap = Math.max(
            minSlipWheelRpm + car.redline * 0.06 * torqueAuthority,
            car.redline * (isFF ? 0.895 : 0.942)
          );
          coupledRpm = Math.min(s1Blended, s1Cap);
        }

        // Stage 2: high-angle (25°+ RWD/drift, 28°+ AWD) WOT climbs into redzone fuel-cut
        // ONLY when gear leverage (1st–4th, non-overdrive) and wheel RPM can physically spin the driven tires to redline
        const deepStartDeg = (isRWD || car.concept === 'drift') ? 23.5 : isAWD ? 27.0 : 999;
        const deepAngle = driftFlareActive && deepStartDeg < 900
          ? clamp((absSlipDegRpm - deepStartDeg) / 4.0, 0, 1)
          : 0;
        const deepThr = driftFlareActive ? clamp((this.throttle - 0.58) / 0.32, 0, 1) : 0;
        const canSpinToRedline =
          this.gear <= 4 && wheelRpmFrac >= 0.48 && effGearRatio >= 1.12 && torqueAuthority >= 0.38;
        const stage2On = this.driftGearHold && canSpinToRedline && deepAngle > 0 && deepThr > 0;
        if (stage2On) {
          const s2Auth = clamp((torqueAuthority - 0.38) / 0.32, 0.45, 1.0);
          const s2Target = car.redline * lerp(0.942, 1.016, deepAngle * deepThr * s2Auth);
          const s2Bounded = Math.min(s2Target, minSlipWheelRpm + car.redline * 0.52 * torqueAuthority);
          coupledRpm = Math.max(coupledRpm, s2Bounded);
        }
        this._driftLimiterDemand = stage2On && coupledRpm >= car.redline * 0.992;

        const rpmCapMult = stage2On ? 1.016 : this.launchBoostTimer > 0.75 ? 0.985 : 1.0;
        const rpmRise = coupledRpm > this.rpm;
        const rpmRate = stage2On
          ? (rpmRise ? 13.5 : 15.0)
          : driftFlareActive
            ? (rpmRise ? 10.5 : 13.0)
            : 20.0;
        this.rpm = lerp(
          this.rpm,
          clamp(coupledRpm, car.idleRpm, car.redline * rpmCapMult),
          clamp(dt * rpmRate, 0, 1)
        );
      } else {
        this._driftLimiterDemand = false;
      }

      const curGearWheelRpm = this.getWheelRpmForGear(
        this.gear,
        Math.max(0, this.vLong),
        finalDriveRatio
      );
      const shiftEvalRpm = Math.max(this.rpm, curGearWheelRpm);

      // Powerband Drift Gear Controller hysteresis (enter >=15.0°, exit <15.0° for >=0.15s or lift/low-speed/EV)
      const prevSlipDegGear = Math.abs(this.slipAngleDeg || 0);
      if (this.driftGearHold) {
        if (this.gear <= 0 || this.throttle < 0.10 || speed < 4.0 || car.induction === 'electric') {
          this.driftGearHold = false;
          this.deepDriftExitTimer = 0;
          this.driftUpshiftTimer = 0;
        } else if (prevSlipDegGear < 15.0) {
          this.deepDriftExitTimer += dt;
          if (this.deepDriftExitTimer >= 0.15) {
            this.driftGearHold = false;
            this.deepDriftExitTimer = 0;
            this.driftUpshiftTimer = 0;
            if (this.rpm >= car.redline * 0.90) {
              this.autoShiftCooldown = Math.min(this.autoShiftCooldown, 0.04);
            }
          }
        } else {
          this.deepDriftExitTimer = 0;
        }
      } else if (
        this.gear > 0 &&
        speed > 5.0 &&
        this.throttle > 0.18 &&
        prevSlipDegGear >= 15.0 &&
        car.induction !== 'electric'
      ) {
        this.driftGearHold = true;
        this.deepDriftExitTimer = 0;
        this.driftUpshiftTimer = 0;
      }
      this.deepDriftGearHold = this.driftGearHold;

      // BMW Steptronic temporary manual override (M·AT) & AAA automatic shift scheduler
      if (!this.manualGear && this.gear > 0 && this.shiftTimer <= 0 && isRaceActive) {
        const isEvCar = car.induction === 'electric';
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
            this.gear < maxGear &&
            this.manualDownshiftGrace <= 0 &&
            shiftEvalRpm >= car.redline * 0.985 &&
            this.throttle > 0.85 &&
            !this.driftGearHold &&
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
          if (this.driftGearHold) {
            this.upShiftHoldTimer = 0;
            const curVDrift = Math.max(0, this.vLong);
            const canDownOne = this.gear > 1 && curGearWheelRpm < car.redline * tx.driftBogFloor;
            let didDriftShift = false;
            if (canDownOne) {
              const targetDown = this.gear - 1;
              const inHandbrake = handbrakeBtn > 0.15 || this.handbrakeBlend > 0.12;
              const projLower = this.getWheelRpmForGear(targetDown, curVDrift, finalDriveRatio);
              const landCap = targetDown === 1 ? tx.firstGearLandingCap : tx.downLandingCap;
              // Allow 1st gear actively in slow hairpins (< firstGearDriftMaxKmh, 38-44 km/h) when 2nd bogs & 1st lands <= 86%
              const passFirstGuard =
                targetDown > 1 || (speedKmh < tx.firstGearDriftMaxKmh && (!inHandbrake || speedKmh < 36));
              if (passFirstGuard && projLower <= car.redline * landCap) {
                this.driftUpshiftTimer = 0;
                this.requestShift(targetDown, false);
                didDriftShift = true;
              }
            }
            if (!didDriftShift && this.gear < maxGear) {
              if (curGearWheelRpm > car.redline * 1.03) {
                this.driftUpshiftTimer = 0;
                this.requestShift(this.gear + 1, false);
              } else if (curGearWheelRpm >= car.redline * 0.992 && prevSlipDegGear < 24.5) {
                this.driftUpshiftTimer = (this.driftUpshiftTimer || 0) + dt;
                if (this.driftUpshiftTimer >= 0.22) {
                  this.driftUpshiftTimer = 0;
                  this.requestShift(this.gear + 1, false);
                }
              } else {
                this.driftUpshiftTimer = 0;
              }
            } else if (!didDriftShift) {
              this.driftUpshiftTimer = 0;
            }
          } else {
            this.driftUpshiftTimer = 0;
            const curV = Math.max(0, this.vLong);
            const isActiveBraking = this.brake > 0.12 || (this.longG || 0) < -0.35;
            const isFullKickdown = !isActiveBraking && this.throttle > 0.72;
            const isCornerCoast =
              !isActiveBraking &&
              this.throttle <= 0.18 &&
              (Math.abs(this.latG || 0) > 0.32 || Math.abs(this.steerAngle || 0) > 0.085);
            const driftActive =
              this.isDrifting ||
              handbrakeBtn > 0.2 ||
              (prevSlipDegGear > 10 && speed > 7);

            const nextGearRatio = this.gear < maxGear ? this.getGearRatio(this.gear + 1) : 1.0;
            const isTallOverdriveNext = this.gear < maxGear && nextGearRatio < 0.76 && this.throttle > 0.70;
            const upFrac = isEvCar
              ? tx.wotUpFrac
              : lerp(0.56, tx.wotUpFrac, Math.pow(clamp(this.throttle, 0, 1), 0.78));
            const upRpm = isTallOverdriveNext
              ? car.redline * Math.max(tx.wotUpFrac, 0.968)
              : car.redline * upFrac;

            // Gentle corner hold releases cleanly at min(wotUpFrac, 96.8%) so Turbo/SC cars upshift immediately on drift exit
            const holdInCorner =
              (driftActive || Math.abs(this.latG) > 0.72) &&
              shiftEvalRpm < car.redline * Math.min(tx.wotUpFrac, 0.968);

            // Predictive Peak-Power Downshift Target (hysteresis-guaranteed >= 10% below upRpm!)
            const inHandbrake = handbrakeBtn > 0.15 || this.handbrakeBlend > 0.12;
            const proj1st = this.getWheelRpmForGear(1, curV, finalDriveRatio);
            const canUseFirst =
              speedKmh < tx.firstGearDriftMaxKmh &&
              (!inHandbrake || speedKmh < 36) &&
              proj1st <= car.redline * tx.firstGearLandingCap &&
              (driftActive ? curGearWheelRpm < car.redline * tx.driftBogFloor : true);
            const blockAutoFirst = !canUseFirst;
            const minAutoDown = blockAutoFirst ? 2 : 1;

            let wantDownGear = this.gear;
            if (this.gear > minAutoDown && curV > 1.2) {
              if (driftActive && this.throttle > 0.12 && !isActiveBraking) {
                // Transitional 10..15.0° drift entry: at most 1 gear, torque-band 1st-gear allowed when not handbrake-tugging
                if (curGearWheelRpm < car.redline * tx.driftBogFloor) {
                  const targetDown = this.gear - 1;
                  const passFirstGuard = targetDown > 1 || canUseFirst;
                  const projLower = this.getWheelRpmForGear(targetDown, curV, finalDriveRatio);
                  const landCap = targetDown === 1 ? tx.firstGearLandingCap : tx.downLandingCap;
                  if (passFirstGuard && projLower <= car.redline * landCap) {
                    wantDownGear = targetDown;
                  }
                }
              } else if (
                curGearWheelRpm < this.getMinEngagementRpm(this.gear) * 0.94 &&
                (this.gear - 1 >= minAutoDown)
              ) {
                wantDownGear = this.gear - 1;
              } else if (isActiveBraking) {
                // Account for ongoing deceleration over the shift blip so apex gear lands right in peak powerband
                const predDecel = Math.min(0, (this.longG || 0) * g);
                const predV = Math.max(0, curV + predDecel * 0.10);
                const brakeCeil = car.redline * lerp(0.83, 0.875, clamp(this.brake, 0, 1));
                for (let gIdx = this.gear - 1; gIdx >= minAutoDown; gIdx--) {
                  const projPred = this.getWheelRpmForGear(gIdx, predV, finalDriveRatio);
                  const projNow = this.getWheelRpmForGear(gIdx, curV, finalDriveRatio);
                  if (projPred <= brakeCeil && projNow <= car.redline * 0.935) {
                    wantDownGear = gIdx;
                  } else {
                    break;
                  }
                }
                if (wantDownGear < this.gear - 2) {
                  wantDownGear = this.gear - 2;
                }
              } else if (isFullKickdown) {
                // Guarantee >= 10% hysteresis gap below upRpm across all 15 cars & gear ratios
                const kickCeil = car.redline * Math.min(0.835, upFrac - 0.10);
                for (let gIdx = this.gear - 1; gIdx >= minAutoDown; gIdx--) {
                  const proj = this.getWheelRpmForGear(gIdx, curV, finalDriveRatio);
                  if (proj <= kickCeil) {
                    wantDownGear = gIdx;
                  } else {
                    break;
                  }
                }
                if (wantDownGear < this.gear - 2) {
                  wantDownGear = this.gear - 2;
                }
              } else if (isCornerCoast) {
                const projLower = this.getWheelRpmForGear(this.gear - 1, curV, finalDriveRatio);
                if (this.gear - 1 >= minAutoDown && projLower <= car.redline * 0.78) {
                  wantDownGear = this.gear - 1;
                }
              } else {
                // Calm straight-line partial throttle cruise (wide >= 12% hysteresis -> ZERO hunting)
                const coastCeil = car.redline * Math.min(lerp(0.54, 0.72, clamp(this.throttle / 0.72, 0, 1)), upFrac - 0.12);
                const lowRpmTrig = car.redline * Math.min(0.52, upFrac - 0.16);
                const projLower = this.getWheelRpmForGear(this.gear - 1, curV, finalDriveRatio);
                if (this.gear - 1 >= minAutoDown && projLower <= coastCeil && curGearWheelRpm < lowRpmTrig) {
                  wantDownGear = this.gear - 1;
                }
              }
            }
            if (wantDownGear === 1 && blockAutoFirst) {
              wantDownGear = this.gear;
            }

            const holdArmed =
              !isEvCar &&
              this.throttle > 0.85 &&
              this.upShiftHoldTimer > 0 &&
              shiftEvalRpm >= car.redline * 0.955;
            if (wantDownGear < this.gear) {
              this.upShiftHoldTimer = 0;
              this.requestShift(wantDownGear, false);
            } else if (!holdInCorner && !isActiveBraking && this.gear < maxGear && (shiftEvalRpm >= upRpm || holdArmed) && this.throttle > 0.08) {
              const nextProj = this.getWheelRpmForGear(
                this.gear + 1,
                curV,
                finalDriveRatio
              );
              const minEngMult = shiftEvalRpm >= car.redline * 0.90 ? 1.0 : 1.15;
              if (nextProj >= this.getMinEngagementRpm(this.gear + 1) * minEngMult) {
                const needHold = !isEvCar && this.throttle > 0.85 && tx.redlineKissSec > 0;
                if (needHold && this.upShiftHoldTimer < tx.redlineKissSec) {
                  this.upShiftHoldTimer += dt;
                } else {
                  this.upShiftHoldTimer = 0;
                  this.requestShift(this.gear + 1, false);
                }
              }
            } else {
              this.upShiftHoldTimer = Math.max(0, (this.upShiftHoldTimer || 0) - dt * 2.5);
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
      if (car.induction === 'electric') {
        // Dual-motor EV: instant peak torque 0-150 km/h, steep back-EMF power fade 150-max
        torqueShape = rpmNorm < 0.56
          ? 1.0
          : rpmNorm < 0.75
            ? lerp(1.0, 0.36, (rpmNorm - 0.56) / 0.19)
            : lerp(0.36, 0.24, clamp((rpmNorm - 0.75) / 0.25, 0, 1));
      } else if (car.induction === 'na') {
        // Smooth linear naturally aspirated pull with responsive low-end torque
        torqueShape = 0.78 + 0.24 * Math.pow(rpmNorm, 0.68);
      } else if (car.induction === 'supercharger') {
        // Immediate flat belt-driven low-to-top pull (extra mid-high surge on Hellfire V8)
        torqueShape = car.id === 'hellcat'
          ? 0.94 + 0.22 * Math.sin(clamp(rpmNorm * 1.02, 0, 1) * Math.PI * 0.80)
          : 0.90 + 0.16 * Math.sin(clamp(rpmNorm * 1.05, 0, 1) * Math.PI * 0.78);
      } else {
        // Responsive modern turbo with smooth mid-range boost swell
        const baseCurve = 0.74 + 0.24 * Math.sin(clamp(rpmNorm * 1.12, 0, 1) * Math.PI * 0.85);
        torqueShape = baseCurve * (0.94 + this.boostPsi * 0.11);
      }
      const activeRatio = this.getGearRatio(this.gear);
      const ecuLowBlend = lerp(
        rt.ecuOpt.lowTorqueMult || 1.0,
        1.0,
        clamp((rpmNorm - 0.35) / 0.50, 0, 1)
      );
      const hpDerivedTorqueNm = (car.baseHP * powerMult * 7127) / (car.redline * 0.82);
      const specTorqueNm = (car.baseTorqueNm ? car.baseTorqueNm * powerMult : hpDerivedTorqueNm) * globalTorqueMult;
      const peakTorqueNm = car.induction === 'electric'
        ? specTorqueNm
        : lerp(specTorqueNm, hpDerivedTorqueNm, clamp((rpmNorm - 0.35) / 0.55, 0, 1));
      const isDisengaged = this.shiftTimer > 0 && !this.shiftSwapped;
      let driveTorque = isDisengaged
        ? 0
        : this.throttle *
          peakTorqueNm *
          torqueShape *
          ecuLowBlend *
          activeRatio *
          finalDriveRatio *
          0.92 *
          (0.18 + 0.82 * this.clutchEngagement);
      if (!isDisengaged && this.gear >= 2) {
        const minR = this.getMinEngagementRpm(this.gear);
        const lugFloor = this.isDrifting && this.throttle > 0.45 ? 0.85 : 0.45;
        const lugFactor =
          curGearWheelRpm < minR
            ? lerp(lugFloor, 1.0, clamp(curGearWheelRpm / Math.max(minR, 1), 0, 1))
            : 1.0;
        driveTorque *= lugFactor;
      }
      if (!isDisengaged && this.launchBoostTimer > 0) {
        const launchFrac = clamp(this.launchBoostTimer / 1.35, 0, 1);
        const launchGain = isAWD ? 0.36 : (isMR || isRR) ? 0.28 : isRWD ? 0.26 : 0.20;
        driveTorque *= 1 + launchGain * Math.pow(launchFrac, 1.25);
      }
      if (!isDisengaged && this.clutchKickTimer > 0 && this.handbrakeBlend < 0.15) {
        const kickFrac = clamp(this.clutchKickTimer / 0.38, 0, 1);
        driveTorque *= 1 + 0.28 * this.clutchKickStrength * kickFrac;
      }
      if (!isDisengaged && this.shiftKickTimer > 0 && this.throttle > 0.5 && this.handbrakeBlend < 0.15) {
        const sKickFrac = clamp(this.shiftKickTimer / 0.06, 0, 1);
        driveTorque *= 1 + this.shiftKickStrength * sKickFrac * sKickFrac;
      }

      // Brake Override System (BOS): hydraulic brakes always overpower engine drive while moving
      // Standstill S + Space Launch Control staging remains intact via !wantLaunchStage
      if (!wantLaunchStage && !this.launchControlArmed && this.brake > 0.08) {
        const brakeOverride = clamp(1 - this.brake * 1.18, 0.04, 1.0);
        driveTorque *= brakeOverride;
        if (this.brake > 0.45 && Math.abs(this.vLong) > 2.0) {
          this.launchBoostTimer = 0;
      this.longWheelspin = 0;
      this.launchSquat = 0;
        }
      }

      // Snappy reverse torque & ~70 km/h reverse speed limiter
      if (this.gear === -1) {
        const revSpeed = Math.max(0, -this.vLong);
        const revLimiter = clamp(1 - (revSpeed - 16.5) / 3.0, 0, 1);
        driveTorque *= 0.78 * revLimiter;
      }

      // Aero downforce computed before drive & braking so high-speed traction & ABS use live aero load
      const downforceN = 0.5 * 1.225 * (0.45 + aeroNorm * 1.35) * car.baseAero * globalAeroMult * speed * speed;
      const preAeroLoad = (downforceN / (effMass * g)) * 0.45;

      // Longitudinal force & pulsing fuel-cut rev-limiter
      let fDrive = this.launchControlArmed ? 0 : driveTorque / WHEEL_RADIUS;
      // RWD handbrake locks the driven rear axle: cut reverse drive at all speeds (and low-speed forward drive)
      if (isRWD && this.handbrakeBlend > 0.01 && (this.gear === -1 || fDrive < 0 || speed <= 2.5)) {
        fDrive *= clamp(1 - this.handbrakeBlend * 1.25, 0, 1);
      }
      if (fDrive > 0 && (this.airborne || curNormalLoad < 0.96)) {
        fDrive *= clamp(gripLoadScale, 0.02, 1.0);
      }
      // 3-zone slip-angle drive traction preservation (non-drift ~4:2:2; drift-tuned 6:3:1 across 7..48 deg)
      const driftZoneBlend = car.concept === 'drift' ? 1.0 : clamp((driftNorm - 0.54) / 0.16, 0, 1);
      const narrowEndDeg = lerp(18.0, 31.6, driftZoneBlend); // 60% of 41 deg span (7..48)
      const medEndDeg = lerp(30.0, 43.9, driftZoneBlend);    // +30% of 41 deg span
      const largeSpanDeg = Math.max(4.1, 48.0 - medEndDeg);  // final 10% of 41 deg span
      this.driftGaugeZones = {
        shallow: 12,
        optimal: lerp(28, narrowEndDeg, driftZoneBlend),
        deep: lerp(38, medEndDeg, driftZoneBlend),
        max: 46
      };
      if (fDrive > 0 && speed > 2.5) {
        let driftDriveFactor = 1.0;
        if (prevAbsSlip > 7) {
          const narrowFloor = isAWD ? 0.99 : 0.98;
          const medFloor = isAWD ? 0.96 : 0.94;
          const largeFloor = isAWD ? 0.90 : 0.87;
          if (prevAbsSlip <= narrowEndDeg) {
            driftDriveFactor = lerp(1.0, narrowFloor, (prevAbsSlip - 7) / Math.max(1, narrowEndDeg - 7));
          } else if (prevAbsSlip <= medEndDeg) {
            driftDriveFactor = lerp(narrowFloor, medFloor, (prevAbsSlip - narrowEndDeg) / Math.max(1, medEndDeg - narrowEndDeg));
          } else {
            driftDriveFactor = lerp(medFloor, largeFloor, clamp((prevAbsSlip - medEndDeg) / largeSpanDeg, 0, 1));
          }
        }
        // Mechanical drivetrain physics under rear handbrake lock:
        //  - RWD (FR/MR/RR): rear axle is locked -> 0% drive traction (declutched until Shift is released)
        //  - AWD: center diff decouples rear -> only ~38% front axle pull remains
        //  - FF: front wheels stay free -> ~82% front pull remains for handbrake turns
        const hbDriveFloor = isFF ? 0.82 : isAWD ? 0.38 : 0.0;
        const hbDriveFactor = lerp(
          1.0,
          hbDriveFloor,
          clamp(this.handbrakeBlend * (isRWD ? 1.15 : 1.0), 0, 1)
        );
        fDrive *= driftDriveFactor * hbDriveFactor;
      }
      // V26.7 Drivetrain-aware longitudinal tire traction envelope (incl. FF e-LSD) + traction-channel TCS demand
      let targetLongSpin = 0;
      let tcsSpinDemand = 0;
      let longTractionCapVal = effMass * g;
      if (fDrive > 0 && this.gear > 0) {
        // Real FF e-LSD sports cars (Avante N) hold ~0.88G base traction (not 0.72G worn-tire cap!)
        const baseTractionG = isAWD ? 1.24 : isRR ? 1.07 : isMR ? 0.99 : isRWD ? (car.concept === 'straight' ? 1.03 : 0.91) : 0.88;
        const drivenGrip = isAWD
          ? (car.baseFrontGrip * rt.frontGripMult + car.baseRearGrip * rt.rearGripMult) * 0.5
          : isFF
            ? car.baseFrontGrip * rt.frontGripMult
            : car.baseRearGrip * rt.rearGripMult;
        const launchFracNow = this.launchBoostTimer > 0 ? clamp(this.launchBoostTimer / 1.35, 0, 1) : 0;
        const launchGripBonus = 1 + (isAWD ? 0.10 : 0.06) * Math.pow(launchFracNow, 1.1);
        const longTractionCap =
          effMass *
          g *
          baseTractionG *
          (tires.peakGrip / 1.10) *
          drivenGrip *
          driveSurfaceGrip *
          gripLoadScale *
          (1 + preAeroLoad * 0.45) *
          launchGripBonus;
        longTractionCapVal = longTractionCap;

        // Excess wheel force above longitudinal grip limit drives realistic tire slip, screech & smoke!
        const rawDriveRatio = fDrive / Math.max(longTractionCap, 1.0);
        if (rawDriveRatio > 0.82 && this.throttle > 0.45 && this.vLong > 0.25 && this.gear <= 2) {
          const overSlip = clamp((rawDriveRatio - 0.82) / 0.52, 0, 1.0);
          const dtSpinBias = isFF ? 0.92 : isRWD && !isMR && !isRR ? (car.concept === 'straight' ? 1.04 : 1.12) : (isMR || isRR) ? 0.96 : 0.78;
          const speedFade = clamp(1 - (speedKmh - 28) / 92, 0.20, 1.0);
          targetLongSpin = clamp(overSlip * dtSpinBias * speedFade, 0, 1.0);
        }
        const drvGripDiff = Math.abs(
          isFF ? gFL - gFR : isRWD ? gRL - gRR : (gFL * 0.45 + gRL * 0.55) - (gFR * 0.45 + gRR * 0.55)
        );
        if (drvGripDiff > 0.08 && this.throttle > 0.35 && rawDriveRatio > 0.55) {
          targetLongSpin = Math.max(targetLongSpin, clamp(drvGripDiff * 1.4 * this.throttle * rawDriveRatio, 0, 0.75));
        }
        if (launchFracNow > 0.35 && this.throttle > 0.55 && this.gear === 1 && this.vLong > 0.25) {
          const lcBite = Math.pow((launchFracNow - 0.35) / 0.65, 0.85) * (isAWD ? 0.58 : isRR || isMR ? 0.74 : isFF ? 0.72 : 0.92);
          targetLongSpin = Math.max(targetLongSpin, lcBite * clamp(rawDriveRatio / 0.72, 0.45, 1.15));
        }
        // Traction-channel TCS demand (triggers smooth ABS-like pulsed feathering on wheelspin during corner exit / accel)
        if (this.tcsEnabled && this.launchBoostTimer <= 0 && !this.intentionalDriftLock && speedKmh > 12) {
          const steerLoadBoost = 1 + clamp(Math.abs(this.steerAngle) / Math.max(maxSteerRad, 0.08), 0, 1) * 0.45;
          if (targetLongSpin > 0.14) {
            tcsSpinDemand = clamp(((targetLongSpin - 0.12) / 0.55) * steerLoadBoost, 0, 1.0);
            targetLongSpin *= lerp(1.0, 0.42, tcsSpinDemand);
          }
        }

        if (fDrive > longTractionCap * 0.86) {
          const excess = (fDrive - longTractionCap * 0.86) / Math.max(longTractionCap * 0.14, 1.0);
          fDrive = longTractionCap * (0.86 + 0.14 * (1 - Math.exp(-excess)));
        }
      }
      this.longWheelspin = lerp(
        this.longWheelspin,
        clamp(targetLongSpin, 0, 1.0),
        clamp(dt * (targetLongSpin > this.longWheelspin ? 24 : 9.5), 0, 1)
      );
      this.deepDriftPopCooldown = Math.max(0, (this.deepDriftPopCooldown || 0) - dt);
      const inAutoShiftHeadroom =
        !this.manualGear &&
        this.gear < maxGear &&
        !this.driftGearHold &&
        !(this.autoOverrideTimer > 0 && this.manualDownshiftGrace > 0);
      const hitDriftSpinRedline =
        this._driftLimiterDemand &&
        (this.rpm >= car.redline * 0.990 || (this.fuelCutActive && this.rpm >= car.redline * 0.935));
      const isOverRedline =
        this.gear > 0 &&
        this.shiftTimer <= 0 &&
        !inAutoShiftHeadroom &&
        (curGearWheelRpm >= car.redline * 0.990 || this.rpm >= car.redline * 0.992 || hitDriftSpinRedline);
      const isDriftLimiter = this.driftGearHold && this.throttle > 0.35 && isOverRedline;
      this.fuelCutActive = isOverRedline;
      if (isDriftLimiter) {
        const prevPulse = !!this.fuelCutPulse;
        this.fuelCutPhase += dt * 63; // ~10.03 Hz authentic tuner "방-방-방" rhythm
        this.fuelCutPulse = Math.sin(this.fuelCutPhase) > -0.10;
        this.rpm = this.fuelCutPulse ? car.redline * 0.945 : car.redline * 0.998;
        // Retain 85–92% average peak torque (~88.5%) fighting drift drag cleanly
        fDrive *= this.fuelCutPulse ? 0.78 : 0.98;
        // 1:1 rising-edge pop & flame locked to each tuner cut beat (~100ms)
        if (this.fuelCutPulse && !prevPulse && this.deepDriftPopCooldown <= 0) {
          this.emitPop(0.96 * (car.popcornIntensity || 0.92), 'limiter');
          const nextCd = car.popcornStyle === 'rotary_gunshot' ? 0.095 : 0.080;
          this.deepDriftPopCooldown = nextCd;
          this.revBounceCooldown = Math.max(this.revBounceCooldown || 0, nextCd);
        }
      } else if (isOverRedline) {
        this.fuelCutPhase += dt * 92;
        this.fuelCutPulse = Math.sin(this.fuelCutPhase) > -0.15;
        this.rpm = this.fuelCutPulse ? car.redline * 0.968 : car.redline * 0.996;
        // Hard fuel cut only in top gear at Vmax or manual mode / Steptronic hold redline
        fDrive = 0;
      } else {
        this.fuelCutPhase = 0;
        this.fuelCutPulse = false;
      }

      // Intelligent gear-, RPM-, engine- & transmission-aware compression engine braking (v24.0)
      let fEngineBrake = 0;
      if (!this.launchControlArmed && Math.abs(this.vLong) > 0.5 && this.shiftTimer <= 0) {
        let coastFrac = clamp(1 - this.throttle * 1.55, 0, 1);
        let overRevScale = 1.0;
        if (this.fuelCutActive && curGearWheelRpm > car.redline && !isDriftLimiter) {
          coastFrac = Math.max(coastFrac, 0.35);
          overRevScale = 1 + clamp((curGearWheelRpm - car.redline) / (car.redline * 0.2), 0, 0.28);
        }

        // 1) Gear-stage compression leverage (1~3rd strong bite, 4~5th progressive, 6~8th overdrive coast glide)
        let gearBrakeScale = 0.50;
        if (this.gear === 1) gearBrakeScale = 1.00;
        else if (this.gear === 2) gearBrakeScale = 0.78;
        else if (this.gear === 3) gearBrakeScale = 0.56;
        else if (this.gear === 4) gearBrakeScale = 0.36;
        else if (this.gear === 5) gearBrakeScale = maxGear >= 7 ? 0.22 : 0.24;
        else if (this.gear === 6) gearBrakeScale = maxGear >= 8 ? 0.12 : 0.15;
        else if (this.gear === 7) gearBrakeScale = 0.065;
        else if (this.gear >= 8) gearBrakeScale = 0.030;

        // Overdrive ratio taper (ratios < 1.0 naturally glide with minimal driveline compression)
        const absRatio = Math.abs(activeRatio);
        if (this.gear >= 4 && absRatio < 1.0) {
          gearBrakeScale *= clamp(absRatio, 0.45, 1.0);
        }

        // 2) Quadratic RPM pumping-loss curve (minimal drag at cruising RPM, strong bite on high-RPM downshifts)
        const rpmCompCurve = 0.04 + 0.58 * Math.pow(rpmNorm, 1.65);

        // 3) Engine architecture compression ratio (NA high-comp > SC > Turbo > Rotary)
        const engCompMult =
          car.id === 'rx7'
            ? 0.55
            : car.induction === 'na'
              ? 1.06
              : car.induction === 'supercharger'
                ? 0.90
                : 0.76;

        // 4) Modern 7/8-speed AT/DCT overdrive coasting freewheel (silky lift-off glide in top cruising gears)
        let txCoastMult = 1.0;
        if (maxGear >= 8 && this.gear >= 6) {
          txCoastMult = lerp(0.30, 0.85, clamp((rpmNorm - 0.42) / 0.40, 0, 1));
        } else if (maxGear === 7 && this.gear >= 6) {
          txCoastMult = lerp(0.48, 0.92, clamp((rpmNorm - 0.45) / 0.38, 0, 1));
        } else if (maxGear === 6 && this.gear === 6 && absRatio < 0.92) {
          txCoastMult = lerp(0.60, 0.95, clamp((rpmNorm - 0.45) / 0.38, 0, 1));
        }

        const engineDragNm =
          coastFrac *
          rpmCompCurve *
          peakTorqueNm *
          0.56 *
          gearBrakeScale *
          engCompMult *
          txCoastMult *
          overRevScale;
        fEngineBrake =
          -Math.sign(this.vLong) *
          ((engineDragNm * absRatio * finalDriveRatio * this.clutchEngagement) /
            WHEEL_RADIUS);
      }


      // Braking force (4-wheel foot brake with real-world mass/hardware scaling, speed-dependent pad bite/fade & Bosch-style ABS)
      const brakeProf = getCarBrakeProfile(car);
      const refMass = Math.max(650, car.mass || 1450);
      const massBrakeScale = clamp(Math.pow(refMass / Math.max(effMass, 650), 0.40), 0.72, 1.28);
      const massFadeScale = clamp(Math.pow(effMass / refMass, 0.30), 0.78, 1.32);
      const lowSpdFrac = Math.pow(clamp((108 - speedKmh) / 108, 0, 1), 1.25);
      const hiSpdFrac = Math.pow(clamp((speedKmh - 70) / 130, 0, 1), 1.08);
      const speedBrakeBite = Math.max(
        0.60,
        1.0 + brakeProf.lowSpdBite * lowSpdFrac - brakeProf.hiSpdFade * massFadeScale * hiSpdFrac
      );
      const evRegenG = brakeProf.regenG
        ? brakeProf.regenG * (0.30 + 0.70 * clamp((135 - speedKmh) / 115, 0, 1))
        : 0;
      // Deep full-brake panic squeeze boost when holding brake longest (past ~0.45s -> 0.95s)
      const fullBrakeHoldBoost =
        this.brake > 0.72
          ? clamp((this.brakeHoldTime - 0.45) / 0.50, 0, 1) * clamp((this.brake - 0.72) / 0.28, 0, 1)
          : 0;
      const deepBrakeForceMult = 1.0 + fullBrakeHoldBoost * 0.26;
      const deepBrakeGripMult = 1.0 + fullBrakeHoldBoost * 0.14;
      // Progressive pedal force curve: fine modulation on light taps, deeper authority as held toward 100% full brake
      const pedalDemand = 0.85 * this.brake + 0.15 * this.brake * this.brake;
      const rawBrakeDemand =
        pedalDemand *
        effMass *
        g *
        (brakeProf.baseG * massBrakeScale * speedBrakeBite + evRegenG * massBrakeScale) *
        deepBrakeForceMult *
        globalBrakeMult;
      const steerDemand = Math.min(1, Math.abs(this.steerAngle) / Math.max(maxSteerRad, 0.08));
      const prevAlphaRatio = clamp(
        Math.abs(prevSlipRad) / Math.max((tires.slipPeakDeg * Math.PI) / 180, 0.08),
        0,
        1
      );
      const steerLoad = clamp(prevAlphaRatio * 0.6 + steerDemand * 0.4, 0, 1);
      const tireBrakeScale = tires.peakGrip / 1.10;
      const tireLoadSens = clamp(Math.pow(refMass / Math.max(effMass, 650), 0.14), 0.88, 1.12);
      const brakeGripCapacity =
        effMass *
        g *
        tireBrakeScale *
        tireLoadSens *
        brakeSurfaceGrip *
        gripLoadScale *
        Math.pow(globalBrakeMult, 0.72) *
        (brakeProf.gripCapMult * speedBrakeBite + evRegenG * 0.45 + preAeroLoad * 0.14) *
        deepBrakeGripMult *
        (1 - steerLoad * 0.30);
      let fBrake = 0;
      if (this.brake > 0.01 && Math.abs(this.vLong) > 0.4) {
        const lockRatio = rawBrakeDemand / Math.max(brakeGripCapacity, 1);
        const excessDemand = lockRatio - 0.92;
        if (excessDemand > 0 && speedKmh > 12 && this.gear > 0) {
          this.brakeLockSlip = clamp(this.brakeLockSlip + dt * excessDemand * 5.8, 0, 1);
        } else {
          this.brakeLockSlip = Math.max(0, this.brakeLockSlip - dt * 4.5);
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
          const absBlend = clamp((speedKmh - 24) / 14, 0, 1);
          this.absModFactor = lerp(1.0, 0.93 + 0.07 * Math.sin(this.absPhase), absBlend);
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
        // Live front-axle lock/slip ratio (0..1) driving front-wheel tire smoke & skidmarks
        const lockFrontBias = clamp(brakeFrontFrac / 0.56, 0.85, 1.20);
        const absModSlip = this.absActive ? (0.85 + 0.15 * Math.sin(this.absPhase)) : 1.0;
        this.frontBrakeSlip =
          this.brake > 0.18 && speedKmh > 12 && this.gear > 0 && Math.abs(this.vLong) > 0.8
            ? clamp(this.brakeLockSlip * lockFrontBias * absModSlip, 0, 1)
            : 0;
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
        this.frontBrakeSlip = 0;
      }

      // Mechanical rear-wheel handbrake braking drag differentiated by drivetrain
      const dLogic = this.driftLogic || 'torque_vector';
      const baseHbDragG = isFF ? 2.35 : isAWD ? 3.05 : 3.85;
      const hbDragG = dLogic === 'rear_lock' ? baseHbDragG * 1.12 : baseHbDragG;
      const fHandbrake =
        this.handbrakeBlend > 0.01 && Math.abs(this.vLong) > 0.4
          ? -Math.sign(this.vLong) * this.handbrakeBlend * effMass * hbDragG * Math.pow(globalBrakeMult, 0.55)
          : 0;

      // Aero drag, tire rolling resistance & drivetrain viscous drag
      const aeroAreaDrag = (0.31 + aeroNorm * 0.085) * rt.ecuOpt.aeroDragMult * (0.7 + 0.3 * globalAeroMult);
      const fAeroDrag = -0.5 * 1.225 * aeroAreaDrag * 2.15 * (this.slipstreamDragFactor || 1.0) * this.vLong * Math.abs(this.vLong);
      const fRolling =
        Math.abs(this.vLong) > 0.15
          ? -Math.sign(this.vLong) * crr * effMass * g - this.vLong * rollingDrag * effMass * 0.9
          : 0;

      const gradeSin = tInfo.isOpenArena
        ? clamp((tInfo.slopeX || 0) * sinHPre + (tInfo.slopeZ || 0) * cosHPre, -0.34, 0.34)
        : clamp(
            tInfo.tangent.y * (tInfo.tangent.x * sinHPre + tInfo.tangent.z * cosHPre),
            -0.32,
            0.32
          );
      if (this.resetSettleTimer > 0) {
        if (this.throttle > 0.08 || this.brake > 0.08) {
          this.resetSettleTimer = 0;
        } else {
          this.resetSettleTimer = Math.max(0, this.resetSettleTimer - dt);
        }
      }
      const fSlope = this.resetSettleTimer > 0 && speed < 1.2 ? 0 : -effMass * g * gradeSin;

      const fLongTotal = fDrive + fBrake + fHandbrake + fEngineBrake + fAeroDrag + fRolling + fSlope;
      const aLong = fLongTotal / effMass;

      // Weight transfer (m/s^2 -> front/rear axle load normalized around 0.5)
      const loadTransfer = clamp((aLong / g) * 0.068, -0.068, 0.068);
      const aeroLoad = preAeroLoad;
      const cfgRrRear = dtCfg.rrRearBias !== undefined ? dtCfg.rrRearBias : 0.61;
      const staticFrontBias = isMR ? 0.44 : isRR ? (1.0 - cfgRrRear) : isAWD ? 0.53 : isFF ? 0.58 : 0.51;
      const staticRearBias = 1.0 - staticFrontBias;
      const frontLoad = clamp(staticFrontBias - loadTransfer + aeroLoad * 0.44, 0.30, 0.74);
      const rearLoad = clamp(staticRearBias + loadTransfer + aeroLoad * 0.56, 0.28, 0.80);

      // Layout-aware wheelbase weight geometry matching static weight distribution (FF 58/42 -> CG forward!)
      const Lf = isFF ? 1.12 : isMR ? 1.34 : isRR ? 1.38 : 1.26;
      const Lr = isFF ? 1.54 : isMR ? 1.32 : isRR ? 1.28 : 1.40;
      const vxDenom = Math.max(Math.abs(this.vLong), 2.8);
      const vLatF = this.vLat - Lf * this.yawRate;
      const vLatR = this.vLat + Lr * this.yawRate;

      const latActive = clamp((speed - 0.12) / 2.2, 0, 1);
      const steerSign = this.vLong >= 0 ? 1 : -1;
      const steerEff = this.steerAngle * clamp(Math.abs(this.vLong) / 2.2, 0, 1) * steerSign;
      const alphaF = latActive * (Math.atan2(vLatF, vxDenom) - steerEff);
      const alphaR = latActive * Math.atan2(vLatR, vxDenom);

      const slipPeakRad = (tires.slipPeakDeg * Math.PI) / 180;
      const cfgCornerG = dtCfg.globalCornerGrip !== undefined ? dtCfg.globalCornerGrip : 14.7;
      const baseCornerG = cfgCornerG * car.baseFrontGrip * rt.frontGripMult * tires.peakGrip * frontSurfaceGrip;

      const turnInFactor = (1 + (car.baseTurnIn - 1) * 0.45) * rt.cgOpt.turnInMult * rt.turnInMult;
      const frontBiteBoost =
        dLogic === 'apex_bite'
          ? 1 + this.handbrakeBlend * 0.18 + (speed > 7 && prevAbsSlip > 9.5 ? 0.06 : 0)
          : dLogic === 'torque_vector'
            ? 1 + this.handbrakeBlend * 0.10
            : 1.0;
      const hiSpdFrontGate = clamp((speedKmh - 65) / 115, 0, 1);
      const cornerHiSpdGrip =
        car.concept === 'corner' ? 1.0 + 0.025 * clamp((speedKmh - 75) / 115, 0, 1) : 1.0;
      const hiSpdFrontBite =
        1.0 + hiSpdFrontGate * (car.concept === 'corner' ? 0.02 : car.concept === 'straight' ? 0.04 : 0.05);
      let frontPeak =
        baseCornerG *
        (frontLoad * 2.0) *
        (0.96 + suspNorm * 0.06) *
        turnInFactor *
        frontBiteBoost *
        cornerHiSpdGrip *
        hiSpdFrontBite *
        gripLoadScale;
      if (isFF && this.throttle > 0.15 && speed > 5) {
        // Real e-LSD (Avante N) retains strong corner-carving front bite under throttle (mild progressive washout only at extreme slip)
        const ffPush = this.throttle * clamp((Math.abs(alphaF) - slipPeakRad * 0.35) / (slipPeakRad * 1.65), 0, 1);
        frontPeak *= lerp(1.0, 0.90, ffPush);
      }

      const carSlipRad = speed > 4 ? Math.atan2(this.vLat, Math.max(this.vLong, 2.5)) : 0;
      const absSlipDeg = Math.abs((carSlipRad * 180) / Math.PI);
      const slipDirSmooth = clamp(carSlipRad / 0.14, -1, 1);
      const isUnwinding = this.yawRate * carSlipRad < -0.002;

      // V26.7 Realistic ABS-Style High-Frequency Pulsed ("가가가각") Dual-Channel TCS & ESC
      // Continuously feathers torque & outer-wheel yaw stability at ~15-20 Hz so the car never snaps in one blunt tick!
      const highSpeedFrac = clamp((speedKmh - 42) / 115, 0, 1);
      const safeSlipDeg = lerp(6.8, 3.4, highSpeedFrac);
      const slipExcess = clamp((absSlipDeg - safeSlipDeg) / 8.5, 0, 1);
      const rearSat =
        clamp((Math.abs(alphaR) - slipPeakRad * 0.82) / (slipPeakRad * 0.78), 0, 1) *
        (0.30 + 0.70 * highSpeedFrac);
      // Detect active outward yaw divergence (tail actively stepping out vs already straightening cleanly)
      const outwardYaw = this.yawRate * carSlipRad > 0 ? clamp((Math.abs(this.yawRate) - 0.45) / 1.4, 0, 1) * clamp(absSlipDeg / 7.0, 0, 1) : 0;
      const tcsSettleScale = isUnwinding ? 0.22 : 1.0;
      const escLatDemand = Math.max(slipExcess, rearSat * 0.92, outwardYaw * 0.85) * tcsSettleScale;
      const tcsCombinedDemand = Math.max(escLatDemand, tcsSpinDemand * 0.95);
      const tcsEligible =
        this.tcsEnabled &&
        !this.launchControlArmed &&
        !this.intentionalDriftLock &&
        this.gear > 0 &&
        speedKmh > 12 &&
        this.handbrakeBlend < 0.15;

      // Hysteresis thresholds (engage > 0.07, hold smoothly down to 0.025) prevent abrupt on/off chattering
      const tcsEngageThresh = this.tcsActive ? 0.025 : 0.07;
      if (tcsEligible && tcsCombinedDemand > tcsEngageThresh) {
        this.tcsActive = true;
        this.tcsIntensity = clamp(
          lerp(this.tcsIntensity, tcsCombinedDemand, clamp(dt * 14, 0, 1)),
          0.10,
          1.0
        );
        // High-frequency ABS-style solenoid / ignition-cut modulation (~14-20 Hz "가가가각")
        const tcsPulseFreqRad = lerp(84, 124, this.tcsIntensity);
        this.tcsPhase += dt * tcsPulseFreqRad;
        this.tcsPulseWave = Math.sin(this.tcsPhase);
        // Duty-modulated factor oscillates crisply between 0.56 and 1.00 during active intervention
        this.tcsModFactor = 0.78 + 0.22 * this.tcsPulseWave;
      } else {
        this.tcsActive = false;
        this.tcsIntensity = lerp(this.tcsIntensity, 0, clamp(dt * 10, 0, 1));
        if (this.tcsIntensity < 0.015) {
          this.tcsIntensity = 0;
          this.tcsPulseWave = 0;
          this.tcsModFactor = 1.0;
        } else {
          this.tcsPhase += dt * 80;
          this.tcsPulseWave = Math.sin(this.tcsPhase) * (this.tcsIntensity * 4);
          this.tcsModFactor = lerp(1.0, 0.78 + 0.22 * Math.sin(this.tcsPhase), clamp(this.tcsIntensity * 3, 0, 1));
        }
      }

      const tcsRelax = 1 - this.tcsIntensity * 0.65 * this.tcsModFactor;

      // Subtle conservative trail-braking rotation (never spins the car under normal braking)
      const trailBrakeFree =
        this.brake *
        Math.abs(rawSteer) *
        clamp((0.62 - brakeFrontFrac) * 0.20, 0.01, 0.04) *
        tcsRelax;

      // Torque-proportional power-on throttle oversteer (allows high-HP RWD to spin/slide under full lock + gas)
      const fullLockGasBoost =
        isRWD &&
        this.throttle > 0.70 &&
        Math.abs(rawSteer) > 0.65 &&
        speedKmh < 85 &&
        this.handbrakeBlend < 0.1
          ? lerp(0.0, 0.10 * baseTorqueNorm, clamp((this.throttle - 0.70) / 0.30, 0, 1)) *
            (!this.tcsActive || !this.tcsEnabled ? 1.0 : 0.35)
          : 0;
      // Speed-, torque- & drivetrain-aware rear slip load (high-torque RWD breaks traction harder at low/mid speed; AWD stays more planted)
      const spdTorqueFactor = lerp(1.16, 0.76, clamp((speedKmh - 45) / 165, 0, 1));
      const effTorqueOver = baseTorqueNorm * spdTorqueFactor;
      const cfgRwdOver = dtCfg.rwdOversteerMult !== undefined ? dtCfg.rwdOversteerMult : 1.04;
      const cfgAwdOver = dtCfg.awdOversteerMult !== undefined ? dtCfg.awdOversteerMult : 0.52;
      const layoutOverMult = isMR ? cfgRwdOver * 1.04 : isRR ? cfgRwdOver * 0.85 : car.drivetrain === 'FR' ? cfgRwdOver : isAWD ? cfgAwdOver : 0.0;
      const counterRecoverCalm =
        (this.postZeroHoldLatch || this.counterSteerLatch || (Math.abs(rawSteer) < 0.08 && this.driftSettleTimer > 0)) && (this.postZeroHoldLatch || isInwardPre < 0.08)
          ? 0.24
          : 1.0;
      const clutchKickBreakaway =
        this.clutchKickTimer > 0 && isRWD && this.throttle > 0.35 && isCounterPre < 0.08
          ? (this.clutchKickTimer / 0.38) * 0.13 * this.clutchKickStrength
          : 0;
      const powerOversteer =
        (this.throttle *
          ((0.052 * layoutOverMult * effTorqueOver) + fullLockGasBoost) *
          (0.32 + driftNorm * 0.68) *
          tcsRelax +
          clutchKickBreakaway) *
        counterRecoverCalm;

      // Kamm's Friction Circle rear tire grip + gradual breakaway + gentle recovery intent
      const slipKinetic = clamp(
        (Math.abs(alphaR) - slipPeakRad * 0.95) / (slipPeakRad * 2.4),
        0,
        1
      );
      const rearDriveSplit = isFF ? 0.0 : car.drivetrain === 'AWD' ? lerp(0.58, 0.76, driftNorm) : 1.0;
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
        isCounterSteer > 0.1
          ? absSlipDeg < 14.0 || this.throttle < 0.18
            ? isCounterSteer
            : isCounterSteer * clamp(0.64 + (isCounterSteer - 0.15) * 0.45, 0.58, 1.0)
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
        absSlipDeg > 8.5 && speed > 5 && this.handbrakeBlend < 0.12
          ? Math.max(
              straightenAssist,
              poweredHold < 0.35
                ? Math.max(isCounterSteer * 0.80, isLiftRecover * 0.08)
                : isCounterSteer * 0.64
            )
          : 0;

      const normalRearFactor =
        lerp(1.08, 1.01, driftNorm) -
        trailBrakeFree -
        powerOversteer +
        this.tcsIntensity * 0.12 +
        recoveryIntent * 0.08;
      let rearPeak =
        cfgCornerG *
        car.baseRearGrip * rt.rearGripMult *
        tires.peakGrip *
        rearSurfaceGrip *
        cornerHiSpdGrip *
        gripLoadScale *
        (rearLoad * 2.0) *
        clamp(normalRearFactor * kammLatFactor * handbrakeLatFactor * sustainRearFactor, 0.32, 1.24);
      if (slipCatch > 0) {
        rearPeak *= 1 + slipCatch * 0.24;
      }

      const rawDriftZone = clamp((absSlipDeg - 6.0) / 16.0, 0, 1);
      const tireDriftZone = rawDriftZone * rawDriftZone * (3 - 2 * rawDriftZone);
      const tireDriftGripMult = lerp(
        1.0,
        tires.driftGripBoost !== undefined ? tires.driftGripBoost : 1.0,
        tireDriftZone * (1 - clamp(recoveryIntent * 0.45, 0, 0.45))
      );
      frontPeak *= lerp(1.0, tireDriftGripMult, 0.85);
      rearPeak *= tireDriftGripMult;

      // Reduce high-speed front washout when steering past slipPeakRad so cars carve tighter instead of plowing
      // Corner-concept cars run slightly more natural front push at the limit so they don't feel like zero-understeer rails
      const frontRetTarget = car.concept === 'corner' ? 0.90 : 0.94;
      const frontPeakBoost = car.concept === 'corner' ? 0.10 : 0.18;
      const frontHiSpdRet = lerp(
        tires.slideRetention,
        Math.max(tires.slideRetention, frontRetTarget),
        hiSpdFrontGate * (1 - this.handbrakeBlend * 0.5)
      );
      const frontSlipPeakRad =
        slipPeakRad * (0.95 + (1 - suspNorm) * 0.12) * (1.0 + hiSpdFrontGate * frontPeakBoost);
      const fyF_g = tireCurve(
        alphaF,
        frontPeak,
        frontHiSpdRet,
        frontSlipPeakRad
      );
      const baseRearRet = Math.max(
        0.72,
        Math.min(0.96, tires.slideRetention + driftNorm * 0.06 + (rt.cgOpt.deepDriftStab - 1.0) * 0.20)
      );
      const driftTireRetFloor = tires.id === 'drift' ? lerp(0.92, 0.88, clamp(recoveryIntent, 0, 1)) : 0.87;
      const fyR_g = tireCurve(
        alphaR,
        rearPeak,
        lerp(baseRearRet, driftTireRetFloor, poweredHold),
        slipPeakRad * (1.0 + driftNorm * 0.08)
      );

      const fyF = fyF_g * effMass * 0.5;
      const fyR = fyR_g * effMass * 0.5;

      // Natural yaw moment shaped by drivetrain polar inertia (MR agile rotation, heavy V8 momentum, AWD planted)
      const cfgMrIzz = dtCfg.mrInertiaMult !== undefined ? dtCfg.mrInertiaMult : 0.85;
      const layoutIzzMult = isMR ? cfgMrIzz : isRR ? 0.93 : isAWD ? 1.06 : 1.0;
      const izz = effMass * lerp(1.50, 1.90, massNorm) * conceptIzzMult * layoutIzzMult;
      let yawTorque = -Lf * fyF * Math.cos(this.steerAngle) + Lr * fyR;

      const deepDriftDampMult =
        absSlipDeg > 14 ? lerp(1.0, rt.cgOpt.deepDriftStab, clamp((absSlipDeg - 14) / 14, 0, 1)) : 1.0;
      const cfgYawDamp = dtCfg.yawDampBase !== undefined ? dtCfg.yawDampBase : 2150;
      const baseYawDamp = lerp(cfgYawDamp, cfgYawDamp * 1.48, clamp((absSlipDeg - 12) / 28, 0, 1)) * deepDriftDampMult;
      const handbrakeDampScale = lerp(1.0, 0.52, this.handbrakeBlend);
      yawTorque -= this.yawRate * baseYawDamp * handbrakeDampScale;
      if (this.brake > 0.15) yawTorque -= this.yawRate * this.brake * 1800;
      if (this.absActive) yawTorque -= this.yawRate * this.absIntensity * 950;
      if (speedKmh > 110 && absSlipDeg < (car.concept === 'straight' ? 7.5 : 5.0) && this.handbrakeBlend < 0.1) {
        const straightStabMult = car.concept === 'straight' ? 1.45 : 1.0;
        yawTorque -= this.yawRate * hiSpdSteer * 850 * straightStabMult * (1 - holdRamp * holdInputScale * 0.55);
      }
      if (this.tcsIntensity > 0.02 && escLatDemand > 0.01) {
        // Real ESC pulsed outer-wheel brake modulation (~14-20 Hz "가가가각"): catches slide progressively without a blunt snap!
        const escPulse = 0.64 + 0.36 * (0.5 + 0.5 * this.tcsPulseWave);
        const escLatFrac = clamp(escLatDemand / Math.max(tcsCombinedDemand, 0.08), 0.25, 1.0);
        const escRestoreScale = isUnwinding ? 0.12 : 1.0;
        const escYaw =
          (-slipDirSmooth * this.tcsIntensity * escRestoreScale * effMass * lerp(2.6, 5.8, highSpeedFrac) -
            this.yawRate * this.tcsIntensity * lerp(1650, 3400, highSpeedFrac)) *
          escPulse *
          escLatFrac;
        yawTorque += escYaw;
      }
      const effRecoverySkill = Math.max(driftSkill, 0.48);
      // Only oppose deepening oversteer during recovery; never damp an active smooth unwind toward 0 deg
      if (recoveryIntent > 0.08 && !isUnwinding) {
        const straightRecScale = car.concept === 'straight' ? 0.72 : 1.0;
        const recScale = clamp((absSlipDeg - 8.5) / 20.0, 0, 1) * recoveryIntent * rt.cgOpt.recoveryRateMult * straightRecScale;
        const recDampBoost = lerp(1.0, 1.25, effRecoverySkill);
        yawTorque +=
          -slipDirSmooth * recScale * effMass * 3.2 -
          this.yawRate * recoveryIntent * rt.cgOpt.recoveryRateMult * 1450 * recDampBoost * straightRecScale;
      }

      const spinCeilingDeg = (isRWD ? 42 : 35) + driftSkill * 4;
      if (absSlipDeg > spinCeilingDeg && speed > 7) {
        const spinExcess = clamp((absSlipDeg - spinCeilingDeg) / 10, 0, 2.0);
        const spinningDeeper = this.yawRate * carSlipRad > 0;
        if (spinningDeeper) {
          // Stop extreme outward spin cleanly without slingshot rebound back to 0 deg
          yawTorque -= this.yawRate * spinExcess * 3000;
        }
        const restoreExcess = clamp((absSlipDeg - spinCeilingDeg) / 14, 0, 1.5);
        yawTorque +=
          -Math.sign(carSlipRad) * restoreExcess * effMass * 2.4 -
          this.yawRate * restoreExcess * 1200;
      }

      // Bounded Shift initiation yaw + full-authority closed-loop active-diff equilibrium PD controller
      if (speed > 5 && this.handbrakeBlend > 0.02) {
        const hbFade = clamp(1 - Math.max(0, absSlipDeg - 14) / 16, 0.15, 1.0);
        const tuckScale =
          (dLogic === 'apex_bite' ? 3.8 : dLogic === 'torque_vector' ? 2.7 : 2.2) * hbFade;
        yawTorque += -rawSteer * this.handbrakeBlend * effMass * tuckScale;
        if (this.handbrakeBlend > 0.15 && Math.abs(this.yawRate) > 1.05 && this.yawRate * carSlipRad > 0) {
          yawTorque -= this.yawRate * 2800;
        }
      }
      const recoveringOut =
        this.handbrakeBlend < 0.1 &&
        (this.postZeroHoldLatch ||
          isCounterSteer > 0.08 ||
          (this.counterSteerLatch && isSteerInto < 0.08) ||
          (Math.abs(rawSteer) < 0.08 && !isInwardPre));

      // Inward throttle-steer yaw differential: correct +Math.sign(carSlipRad) deepens/holds drift smoothly without outward snap
      if (
        inDriftOrSettle &&
        !this.postZeroHoldLatch &&
        isInwardPre > 0.08 &&
        this.throttle > 0.22 &&
        speed > 6 &&
        absSlipDeg > 6.0 &&
        absSlipDeg < 38 &&
        this.handbrakeBlend < 0.25
      ) {
        const inwFade = clamp((absSlipDeg - 6.0) / 8.0, 0, 1) * clamp((38.0 - absSlipDeg) / 8.0, 0, 1);
        const cfgInwardGain = (drCfg.inwardPowerGain !== undefined ? drCfg.inwardPowerGain : 3.9) * 0.62;
        const inwardYawGain = isFF ? 0.35 : isAWD ? (cfgInwardGain * 0.60) : cfgInwardGain * effTorqueOver * (isMR ? 1.08 : 1.0);
        yawTorque += Math.sign(carSlipRad) * isInwardPre * this.throttle * effMass * inwardYawGain * inwFade;
      }

      // Active-diff torque vectoring ONLY holds/shapes active inward drifts; completely yields during recovery
      // so the car straightens cleanly along the driver's line without inward curl
      if (
        dLogic === 'torque_vector' &&
        this.intentionalDriftLock &&
        !recoveringOut &&
        speed > 7 &&
        this.throttle > 0.18 &&
        absSlipDeg >= 3.0 &&
        this.handbrakeBlend < 0.25
      ) {
        const fLatPre = fyF * Math.cos(this.steerAngle) + fyR;
        const cornerRate = fLatPre / (effMass * Math.max(this.vLong, 6.0));
        const driftSign = Math.sign(carSlipRad);
        const maxTargetDeg = isRWD ? 43 : isAWD ? 28 : 22;
        const baseTargetDeg = this.driftTargetInitialized ? this.driftTargetDeg : absSlipDeg;
        const targetRad = (clamp(baseTargetDeg, 0, maxTargetDeg) * Math.PI) / 180;
        const betaErrRad = driftSign * targetRad - carSlipRad;
        const kpBeta = isRWD ? 2.5 : 2.2;
        const desiredYawRate = -cornerRate + clamp(betaErrRad * kpBeta, -1.25, 1.25);
        const yawErr = desiredYawRate - this.yawRate;
        const overSpinFade = clamp(1 - (absSlipDeg - 34) / 14, 0.15, 1.0);
        const tvAuthority =
          clamp((this.throttle - 0.14) / 0.35, 0, 1) *
          clamp((absSlipDeg - 3.0) / 6.0, 0, 1) *
          overSpinFade;
        const tvYawTorque =
          clamp(yawErr * effMass * 7.0, -effMass * 14.0, effMass * 14.0);
        yawTorque = lerp(yawTorque, tvYawTorque, tvAuthority * (drCfg.torqueVectorAuth !== undefined ? drCfg.torqueVectorAuth : 0.76));
      }
      if (slipCatch > 0) {
        yawTorque -= this.yawRate * slipCatch * 1400;
      }

      // Unified C0-continuous recovery & post-zero damper (+24 deg -> 0 deg -> -14 deg):
      // Eliminates the 0-deg switching cliff where yaw damping abruptly dropped out and re-engaged ("탕!" snap)
      const settleFrac = this.driftSettleTimer > 0 ? clamp(this.driftSettleTimer / 0.55, 0, 1) : 1.0;
      const oppDampBoost = lerp(1.0, 1.45, effRecoverySkill);
      let oppCrossFrac = 0;
      // Surgical Fix 2b: Earlier proportional unwind ceiling across 0..34 deg so recovery stays smooth (~1.05 rad/s)
      const cfgUnwindRange = drCfg.unwindRangeDeg !== undefined ? drCfg.unwindRangeDeg : 34.0;
      if (
        (this.driftSettleTimer > 0 || this.intentionalDriftLock || this.postZeroHoldLatch) &&
        this.lastDriftSign !== 0 &&
        this.handbrakeBlend < 0.15 &&
        speed > 6
      ) {
        const signedSlipDeg = (carSlipRad * this.lastDriftSign * 180) / Math.PI;
        const unwindYawMag = Math.max(0, -(this.yawRate * this.lastDriftSign));
        if (unwindYawMag > 0.008 && signedSlipDeg < cfgUnwindRange && signedSlipDeg > -14.0) {
          const prox = clamp(1.0 - signedSlipDeg / Math.max(18.0, cfgUnwindRange), 0, 1);
          const maxSmoothUnwindYaw = lerp(
            0.04,
            drCfg.unwindMaxYaw !== undefined ? drCfg.unwindMaxYaw : 1.05,
            clamp(signedSlipDeg / 26.0, 0, 1)
          );
          const excessUnwind = Math.max(0, unwindYawMag - maxSmoothUnwindYaw);
          oppCrossFrac = clamp(-signedSlipDeg / 2.5, 0, 1);
          const oppScale = (drCfg.oppWhipDamp !== undefined ? drCfg.oppWhipDamp : 5.0) / 5.0;
          const dampGain = lerp(5.5, 9.5, prox) + oppCrossFrac * 2.5 * oppScale;
          yawTorque -=
            Math.sign(this.yawRate) *
            (excessUnwind * effMass * dampGain +
              unwindYawMag * effMass * (1.15 * prox * prox + oppCrossFrac * 2.8 * oppScale) * settleFrac);
        }
      }

      if (bumpActive || curNormalLoad < 0.72) {
        const bumpUnload = Math.max(0, 1 - curNormalLoad);
        const steerKick =
          (Math.sin(this.totalTime * 17 + this.splineIndex * 0.7) * 0.45 + rawSteer * 0.85) *
          (bumpMag + bumpUnload * 0.75);
        yawTorque += steerKick * suspBumpMult * effMass * 1.35;
      }

      // Sim-Feel Split-mu Asymmetric Yaw Torque (Rolling Drag Pull + Split-mu Braking + Split-mu Drive)
      let splitMuYaw = 0;
      const splitSpdGate = clamp((Math.abs(this.vLong) - 2.2) / 5.5, 0, 1);
      const splitLoadScale = this.airborne ? 0 : clamp(curNormalLoad, 0, 1.25);
      if (splitSpdGate > 0 && splitLoadScale > 0) {
        const vSign = this.vLong >= 0 ? 1 : -1;
        const qMass = effMass * 0.25;

        // 1) Asymmetric rolling drag: sand/offtrack side drags backward harder -> pulls nose INTO sand side
        const fRollL =
          -vSign * (this.wheelSurfaceCrr[0] + this.wheelSurfaceCrr[2]) * qMass * g -
          this.vLong * (this.wheelSurfaceDrag[0] + this.wheelSurfaceDrag[2]) * qMass * 0.9;
        const fRollR =
          -vSign * (this.wheelSurfaceCrr[1] + this.wheelSurfaceCrr[3]) * qMass * g -
          this.vLong * (this.wheelSurfaceDrag[1] + this.wheelSurfaceDrag[3]) * qMass * 0.9;
        const tauDrag = (fRollR - fRollL) * wHalfTrack * 2.25;

        // 2) Asymmetric split-mu braking: high-grip asphalt side brakes harder -> pulls nose TOWARD asphalt side
        let tauBrake = 0;
        if (this.brake > 0.05 && Math.abs(this.vLong) > 0.8 && brakeSurfaceGrip > 0.05) {
          const gBrakeL = gFL * brakeFrontFrac + gRL * (1 - brakeFrontFrac);
          const gBrakeR = gFR * brakeFrontFrac + gRR * (1 - brakeFrontFrac);
          const sideDemand = rawBrakeDemand * 0.5;
          const capL = brakeGripCapacity * 0.5 * (gBrakeL / brakeSurfaceGrip);
          const capR = brakeGripCapacity * 0.5 * (gBrakeR / brakeSurfaceGrip);
          const fBrakeL = -vSign * Math.min(sideDemand, capL);
          const fBrakeR = -vSign * Math.min(sideDemand, capR);
          const absMitig = this.absActive ? 0.82 : 1.0;
          tauBrake = (fBrakeR - fBrakeL) * wHalfTrack * 1.85 * absMitig;
        }

        // 3) Asymmetric split-mu drive traction: high-grip driven wheel pushes harder -> twists nose TOWARD low-grip sand side
        let tauDrive = 0;
        if (Math.abs(fDrive) > 20 && driveSurfaceGrip > 0.05 && longTractionCapVal > 10) {
          const gDrvL = isFF ? gFL : isRWD ? gRL : gFL * 0.45 + gRL * 0.55;
          const gDrvR = isFF ? gFR : isRWD ? gRR : gFR * 0.45 + gRR * 0.55;
          const drvSign = fDrive >= 0 ? 1 : -1;
          const absDriveF = Math.abs(fDrive);
          const capDrvL = longTractionCapVal * 0.5 * (gDrvL / driveSurfaceGrip);
          const capDrvR = longTractionCapVal * 0.5 * (gDrvR / driveSurfaceGrip);
          // Symmetric when gDrvL === gDrvR (exact 0); realistic LSD torque bias when asymmetric
          const dMagL = Math.min(absDriveF * 0.58, capDrvL);
          const dMagR = Math.min(absDriveF * 0.58, capDrvR);
          const fDrvL = drvSign * dMagL;
          const fDrvR = drvSign * dMagR;
          const dtDriveGain = isRWD ? 1.45 : isFF ? 1.05 : 0.72;
          const tcsDriveMitig = this.tcsEnabled && !this.intentionalDriftLock ? 0.55 : 1.0;
          tauDrive = (fDrvR - fDrvL) * wHalfTrack * dtDriveGain * tcsDriveMitig;
        }

        const escMitig = this.tcsEnabled && !this.intentionalDriftLock ? 0.78 : 1.0;
        const aiSplitScale = (fastSim || this.isAi) ? 0.42 : 1.0;
        const maxSplitYaw = effMass * 3.4;
        splitMuYaw = clamp(
          (tauDrag + tauBrake + tauDrive) * splitSpdGate * splitLoadScale * escMitig * aiSplitScale,
          -maxSplitYaw,
          maxSplitYaw
        );
        yawTorque += splitMuYaw;
      }
      this.splitMuYawNorm = clamp(splitMuYaw / Math.max(effMass * 2.5, 1), -1, 1);

      // Tactile Sawtooth Kerb Reaction (steering chatter + mild high-kerb deflection + camera rumble)
      const kerbRatioNow = this.kerbWheelRatio || 0;
      const kerbSpdScale = clamp((speedKmh - 20) / 105, 0, 1);
      if (kerbRatioNow > 0 && speed > 5 && !this.airborne) {
        this.kerbPhase = (this.kerbPhase || 0) + dt * (28 + speedKmh * 0.42);
        const kLeft = (this.wheelSurfaces[0] === 'kerb' ? 1 : 0) + (this.wheelSurfaces[2] === 'kerb' ? 1 : 0);
        const kRight = (this.wheelSurfaces[1] === 'kerb' ? 1 : 0) + (this.wheelSurfaces[3] === 'kerb' ? 1 : 0);
        const kSideBias = (kRight - kLeft) * 0.5; // +1 right wheels on kerb, -1 left wheels on kerb
        const kWave = Math.sin(this.kerbPhase) * 0.65 + Math.sin(this.kerbPhase * 2.13) * 0.35;
        const kAiScale = (fastSim || this.isAi) ? 0.35 : 1.0;
        const kSuspScale = clamp(suspBumpMult, 0.55, 1.55);
        const kerbYaw =
          (kWave * (0.48 + 0.52 * Math.abs(kSideBias)) + kSideBias * 0.26) *
          kerbRatioNow *
          kerbSpdScale *
          kSuspScale *
          effMass *
          0.78 *
          kAiScale;
        yawTorque += clamp(kerbYaw, -effMass * 1.4, effMass * 1.4);
        const targetKerbShake = clamp(
          (0.38 + 0.62 * kerbRatioNow) * kerbSpdScale * clamp(suspBumpMult, 0.65, 1.45),
          0,
          1.35
        );
        this.kerbShake = lerp(this.kerbShake || 0, targetKerbShake, clamp(dt * 24, 0, 1));
      } else {
        this.kerbShake = lerp(this.kerbShake || 0, 0, clamp(dt * 14, 0, 1));
        if (this.kerbShake < 0.005) this.kerbShake = 0;
      }

      const yawAccel = yawTorque / Math.max(izz, 200);
      const fLatTotal = fyF * Math.cos(this.steerAngle) + fyR;

      // Progressive angle-dependent tire-scrub drag (balanced so clean racing drifts hold corner exit speed)
      let scrubCoeff = 0.025;
      let frontDragCoeff = 0.035;
      if (absSlipDeg > 7) {
        if (absSlipDeg <= narrowEndDeg) {
          const t = (absSlipDeg - 7) / Math.max(1, narrowEndDeg - 7);
          scrubCoeff = lerp(0.025, 0.048, t);
          frontDragCoeff = lerp(0.035, 0.055, t);
        } else if (absSlipDeg <= medEndDeg) {
          const t = (absSlipDeg - narrowEndDeg) / Math.max(1, medEndDeg - narrowEndDeg);
          scrubCoeff = lerp(0.048, 0.095, t);
          frontDragCoeff = lerp(0.055, 0.095, t);
        } else {
          const t = clamp((absSlipDeg - medEndDeg) / largeSpanDeg, 0, 1);
          scrubCoeff = lerp(0.095, 0.18, t);
          frontDragCoeff = lerp(0.095, 0.15, t);
        }
      }
      if (this.throttle > 0.35 && absSlipDeg > 13) {
        scrubCoeff *= lerp(1.0, 0.62, clamp((this.throttle - 0.35) / 0.65, 0, 1));
      }
      const tireScrubScale = lerp(1.0, tires.driftScrubMult !== undefined ? tires.driftScrubMult : 1.0, tireDriftZone);
      const driftScrubRelief = lerp(1.0, 0.62, driftSkill) * tireScrubScale * (dtCfg.driftScrubScale !== undefined ? dtCfg.driftScrubScale : 1.0);
      scrubCoeff *= driftScrubRelief;
      frontDragCoeff *= driftScrubRelief;
      const fFrontSteerDrag = -Math.abs(fyF * Math.sin(this.steerAngle)) * frontDragCoeff;
      // Gentle mid-to-high drift angle deceleration across ALL cars (low-slip <=18° straight/grip untouched)
      const globalMidHiDrift =
        absSlipDeg > 18.0 && speed > 4
          ? clamp((absSlipDeg - 18.0) / 20, 0, 1)
          : 0;
      const spdDriftDragGate = clamp((speedKmh - 20) / 50, 0.25, 1.0);
      const fGlobalDriftDrag =
        globalMidHiDrift > 0
          ? -Math.sign(this.vLong) * effMass * g * (0.10 * globalMidHiDrift) * spdDriftDragGate
          : 0;
      // Keep Hellcat's extra delta modest (~0.20g total combined with globalMidHiDrift, avoiding 3.8v bog-down)
      const hellcatMidHi =
        car.id === 'hellcat' && absSlipDeg > narrowEndDeg && speed > 4
          ? clamp((absSlipDeg - narrowEndDeg) / 18, 0, 1)
          : 0;
      const fHellcatDriftDrag =
        hellcatMidHi > 0
          ? -Math.sign(this.vLong) * effMass * g * (0.10 * hellcatMidHi) * spdDriftDragGate
          : 0;
      const fScrub =
        (-Math.abs(fLatTotal * Math.sin(carSlipRad)) * scrubCoeff + fFrontSteerDrag) *
          lerp(1.0, 1.15, globalMidHiDrift) *
          lerp(1.0, 1.05, hellcatMidHi) +
        fGlobalDriftDrag +
        fHellcatDriftDrag;

      // Power-proportional forward-drive assist during sustained powered drifts (attenuated to 0 during counter/recovery)
      let fDriftDriveAssist = 0;
      const recoverAssistGate = clamp(
        1 - Math.max(isCounterSteer * 2.6, recoveryIntent * 2.0, isUnwinding ? 0.85 : 0, this.counterSteerLatch && isSteerInto < 0.08 ? 0.9 : 0),
        0,
        1
      );
      if (
        recoverAssistGate > 0.05 &&
        fDrive > 0 &&
        absSlipDeg > 9.5 &&
        this.handbrakeBlend < 0.22 &&
        this.throttle > 0.28
      ) {
        const angleFrac = clamp((absSlipDeg - 9.5) / 15, 0, 1);
        const thrFrac = clamp((this.throttle - 0.28) / 0.65, 0, 1);
        const latBleed = Math.abs(fLatTotal * Math.sin(carSlipRad));
        const yawGeoBleed = Math.max(0, this.vLat * this.yawRate) * effMass;
        const conceptDriftBonus = car.concept === 'drift' ? 1.10 : 1.0;
        const assistScale =
          clamp(0.55 + baseTorqueNorm * 0.18, 0.55, 0.82) *
          lerp(1.0, 1.10, driftSkill) *
          conceptDriftBonus *
          (tires.driftExitAssistMult !== undefined ? tires.driftExitAssistMult : 1.0);
        fDriftDriveAssist = Math.min(
          Math.max(fDrive * 0.55, 1600),
          (yawGeoBleed * 0.82 + latBleed * 0.40) * assistScale * angleFrac * thrFrac * recoverAssistGate
        );
      }

      // V26.7 Pulsed ABS-Style Longitudinal TCS Torque Feathering & Selective Brake Trim ("가가가각")
      let fTcsLong = 0;
      if (this.tcsIntensity > 0.02 && this.vLong > 3.2) {
        // High-frequency ignition-cut / brake-pulse wave: modulates torque cleanly right at peak grip without killing momentum
        const tcsCutPulse = 0.52 + 0.48 * (0.5 + 0.5 * this.tcsPulseWave);
        if (fDrive > 0 && this.throttle > 0.25 && this.launchBoostTimer <= 0) {
          // Gentle traction feathering when accelerating straight (5..16%), full stability trim when cornering (18..46%)!
          const cornerTrimBlend = clamp(
            Math.max(
              escLatDemand * 2.2,
              clamp((Math.abs(this.steerAngle) - 0.04) / 0.14, 0, 1) * 0.85
            ),
            0,
            1
          );
          const straightTrim = clamp(0.05 + this.tcsIntensity * 0.11, 0, 0.16);
          const lowSpdTcsScale = lerp(0.55, 1.0, clamp((speedKmh - 15) / 30, 0, 1));
          const cornerTrim = clamp(0.18 + this.tcsIntensity * 0.30, 0, 0.46) * lowSpdTcsScale;
          const trimFrac = lerp(straightTrim, cornerTrim, cornerTrimBlend) * tcsCutPulse;
          fTcsLong -= fDrive * trimFrac;
        }
        // Subtle outer-wheel ESC brake pulse only when lateral slip is actually present
        if (escLatDemand > 0.08) {
          fTcsLong -= this.tcsIntensity * clamp(escLatDemand, 0, 1) * effMass * 0.62 * tcsCutPulse;
        }
      }

      // AWD 4-wheel vectoring + FF e-LSD (Avante N) active front-axle corner-carving apex pull!
      let fAwdFrontPullLat = 0;
      let fAwdFrontPullLong = 0;
      if (isAWD && fDrive > 0 && this.throttle > 0.2 && absSlipDeg > 5.5 && speed > 6) {
        const awdFrontSplit = lerp(0.42, 0.25, driftNorm);
        const pullAngle = clamp((absSlipDeg - 5.5) / 14.0, 0, 1);
        const frontTraction = fDrive * awdFrontSplit * (dtCfg.awdFrontPullGain !== undefined ? dtCfg.awdFrontPullGain : 0.62) * pullAngle;
        fAwdFrontPullLat = frontTraction * Math.sin(this.steerAngle);
        fAwdFrontPullLong = frontTraction * Math.cos(this.steerAngle) * 0.35;
      } else if (isFF && fDrive > 0 && this.throttle > 0.20 && Math.abs(this.steerAngle) > 0.03 && speed > 5) {
        // Hyundai N Corner Carving e-LSD: transfers drive torque to outer front tire, pulling nose cleanly toward apex!
        const elsdLoad = clamp(this.throttle * (0.45 + 0.55 * clamp(Math.abs(this.steerAngle) / Math.max(maxSteerRad, 0.1), 0, 1)), 0, 1);
        const elsdForce = Math.min(fDrive * 0.28, effMass * 2.2) * elsdLoad;
        fAwdFrontPullLat = elsdForce * Math.sin(this.steerAngle);
      }

      // Integrate body-frame velocities
      const dvLong =
        (fLongTotal + fTcsLong + fScrub + fDriftDriveAssist + fAwdFrontPullLong) / effMass -
        this.vLat * this.yawRate;
      const dvLat = (fLatTotal + fAwdFrontPullLat) / effMass + this.vLong * this.yawRate;

      this.vLong += dvLong * dt;
      this.vLat += dvLat * dt;
      // Smooth tank-slapper vLat protection ramped gently across 0..-2.5 deg (no sudden step at 0 deg)
      if (speed > 6 && oppCrossFrac > 0.01) {
        this.vLat *= Math.exp(-dt * 3.5 * oppCrossFrac * settleFrac * oppDampBoost);
      }

      // Logic-specific lateral washout control (only active on handbrake or extreme washout, never pulling recovery inward)
      if (speed > 6) {
        if (dLogic === 'apex_bite' && (slideFactor > 0.15 || this.handbrakeBlend > 0.1) && !recoveringOut) {
          const biteAmt = Math.max(this.handbrakeBlend, slideFactor);
          this.vLat *= Math.exp(-dt * 0.75 * biteAmt);
          this.vLat += rawSteer * Math.max(this.handbrakeBlend, slideFactor * 0.6) * dt * 2.2;
        } else if (dLogic === 'torque_vector' && absSlipDeg > 7.5) {
          const washThresh = isRWD ? 36 : 27;
          const excessWash = clamp((absSlipDeg - washThresh) / 14, 0, 1);
          if (excessWash > 0) {
            const sustainWashDamp = lerp(0.0, 0.55, excessWash);
            this.vLat *= Math.exp(-dt * sustainWashDamp);
          } else if (this.handbrakeBlend > 0.12) {
            this.vLat *= Math.exp(-dt * 0.45 * this.handbrakeBlend);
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
      const postInfo = this.resolveWallCollision(dt, false, !!fastSim);

      // V28.2 Mass-Coupled Gravity & Real-World Architecture 4-Wheel Suspension Solver
      // Integrates true vehicle mass, front/rear CG weight distribution, hysteretic bump-stops,
      // anti-catapult ground tracking & mid-air gravity nose-pitch arc!
      const wGroundY = this._wGroundY || (this._wGroundY = [0, 0, 0, 0]);
      const hasCornerSampler = !!(this.track && typeof this.track.sampleCornerHeight === 'function');
      const fallbackGY = postInfo.centerPoint.y;
      for (let wi = 0; wi < 4; wi++) {
        if (hasCornerSampler) {
          const wx = this.x + wLocalZ[wi] * sinH + wLocalX[wi] * cosH;
          const wz = this.z + wLocalZ[wi] * cosH - wLocalX[wi] * sinH;
          wGroundY[wi] = this.track.sampleCornerHeight(wx, wz, postInfo);
        } else {
          wGroundY[wi] = fallbackGY;
        }
      }
      if (!this.prevWheelGroundY || this.prevWheelGroundY.length !== 4) {
        this.prevWheelGroundY = [wGroundY[0], wGroundY[1], wGroundY[2], wGroundY[3]];
      }
      if (!this.wheelOffsetY || this.wheelOffsetY.length !== 4) {
        this.wheelOffsetY = [0, 0, 0, 0];
      }
      if (!this.wheelCompression || this.wheelCompression.length !== 4) {
        this.wheelCompression = [0, 0, 0, 0];
      }
      if (!this.wheelCamberDyn || this.wheelCamberDyn.length !== 4) {
        this.wheelCamberDyn = [0, 0, 0, 0];
      }

      const groundY = (wGroundY[0] + wGroundY[1] + wGroundY[2] + wGroundY[3]) * 0.25;
      const postBumpMag = Math.max(bumpMag, postInfo.bump || 0);
      let gAvgVy = 0;
      const wGroundVy = this._wGroundVy || (this._wGroundVy = [0, 0, 0, 0]);
      const invDt = 1 / Math.max(dt, 1e-4);
      for (let wi = 0; wi < 4; wi++) {
        const rawWVy = clamp((wGroundY[wi] - this.prevWheelGroundY[wi]) * invDt, -14, 14);
        wGroundVy[wi] = rawWVy;
        gAvgVy += rawWVy * 0.25;
      }

      // Real vehicle mass ratio (1,020kg MX-5 ~ 0.70 .. 1,690kg Hellfire ~ 1.17 .. heavy tuned ~ 1.35)
      const vertMassRatio = clamp(effMass / 1450, 0.70, 1.35);
      const aeroDownG = downforceN / Math.max(effMass, 100);
      const rawGravMult = suCfg.gravityMult !== undefined ? suCfg.gravityMult : 1.62;
      // Weighty automotive gravity coupled subtly with real vehicle mass + real speed-squared aero downforce
      const gVert = g * clamp(rawGravMult + 0.16 * (vertMassRatio - 0.85), 1.10, 2.15) + aeroDownG * 1.25;

      const rawSpringMult = clamp(suCfg.springMult !== undefined ? suCfg.springMult : 1.0, 0.60, 1.60);
      const bumpSpringScale = clamp(
        0.76 + ((suCfg.bumpLaunchMult !== undefined ? suCfg.bumpLaunchMult : 1.0) - 0.30) * 0.32,
        0.72,
        1.22
      );
      const springUserScale = clamp(rawSpringMult * bumpSpringScale, 0.50, 1.85);
      const dampUserScale = clamp(suCfg.dampMult !== undefined ? suCfg.dampMult : 1.0, 0.60, 1.60);
      const archK = suspArch.kScale || 1.0;
      const archBumpT = suspArch.bumpTravelMult || 1.0;
      const archDroopT = suspArch.droopTravelMult || 1.0;
      // Real mass-scaled natural ride frequency: heavier cars feel deeper & more planted; light cars feel crisper
      const massFreqScale = Math.pow(vertMassRatio, -0.45);
      let kTotal;
      let zetaBump;
      let zetaReb;
      let maxBumpTravel;
      let maxDroopTravel;
      if (rt.suspOpt.id === 'soft') {
        kTotal = 92 * springUserScale * archK * massFreqScale;
        zetaBump = 0.48 * dampUserScale;
        zetaReb = 1.04 * dampUserScale;
        maxBumpTravel = 0.135 * archBumpT;
        maxDroopTravel = 0.092 * archDroopT;
      } else if (rt.suspOpt.id === 'hard') {
        kTotal = 230 * springUserScale * archK * massFreqScale;
        zetaBump = 0.64 * dampUserScale;
        zetaReb = 1.24 * dampUserScale;
        maxBumpTravel = 0.085 * archBumpT;
        maxDroopTravel = 0.060 * archDroopT;
      } else {
        kTotal = 152 * springUserScale * archK * massFreqScale;
        zetaBump = 0.56 * dampUserScale;
        zetaReb = 1.14 * dampUserScale;
        maxBumpTravel = 0.112 * archBumpT;
        maxDroopTravel = 0.076 * archDroopT;
      }
      const kCorner = kTotal * 0.25;
      const cCrit = 2.0 * Math.sqrt(Math.max(kTotal, 10));
      const cBumpCorner = (cCrit * zetaBump) * 0.25;
      const cRebCorner = (cCrit * zetaReb) * 0.25;

      // Exact CG front/rear weight share & equilibrium lever arms (Lf_cg * frontBias === Lr_cg * rearBias!)
      const cgFrontFrac = clamp(staticFrontBias, 0.36, 0.62);
      const cgRearFrac = 1.0 - cgFrontFrac;
      const stWheelShare = [cgFrontFrac * 0.5, cgFrontFrac * 0.5, cgRearFrac * 0.5, cgRearFrac * 0.5];
      const LfCg = wWheelbase * cgRearFrac;
      const LrCg = wWheelbase * cgFrontFrac;
      const invIpitch = 1.0 / (1.45 * Math.pow(vertMassRatio, 0.65));
      const invIroll = 1.0 / (0.58 * Math.pow(vertMassRatio, 0.60));

      const sinCP = Math.sin(this.chassisPitch || 0);
      const sinCR = Math.sin(this.chassisRoll || 0);
      const cornerA = this._cornerA || (this._cornerA = [0, 0, 0, 0]);
      const cornerComp = this._cornerComp || (this._cornerComp = [0, 0, 0, 0]);
      let groundedWheels = 0;
      let maxCornerComp = 0;
      let avgComp = 0;

      for (let wi = 0; wi < 4; wi++) {
        const lx = wLocalX[wi];
        const lz = wLocalZ[wi];
        const cornerY = this.y - lz * sinCP - lx * sinCR;
        const cornerVy = this.vy - lz * (this.chassisPitchVel || 0) - lx * (this.chassisRollVel || 0);
        const comp = wGroundY[wi] - cornerY;

        if (comp > -maxDroopTravel) {
          groundedWheels++;
          const compVel = wGroundVy[wi] - cornerVy;
          // Hysteretic energy-absorbing rubber bump-stop (damps heavy compression without catapulting upward!)
          let stopAccel = 0;
          if (comp > maxBumpTravel * 0.68) {
            const overC = comp - maxBumpTravel * 0.68;
            stopAccel = kCorner * 2.0 * overC + Math.max(0, compVel) * cBumpCorner * 2.5;
          }
          const dampAccel = compVel * (compVel >= 0 ? cBumpCorner : cRebCorner);
          const rawCornerA = Math.max(0, gVert * stWheelShare[wi] + kCorner * comp + stopAccel + dampAccel);
          // Cap per-corner spring force so steep ramp entry compresses realistically instead of pinball-launching
          cornerA[wi] = Math.min(rawCornerA, gVert * stWheelShare[wi] * 4.5);
          const clampedC = clamp(comp, -maxDroopTravel, maxBumpTravel);
          cornerComp[wi] = clampedC;
          this.wheelCompression[wi] = clampedC;
          if (clampedC > maxCornerComp) maxCornerComp = clampedC;
          avgComp += clampedC * 0.25;
        } else {
          cornerA[wi] = 0;
          cornerComp[wi] = -maxDroopTravel;
          this.wheelCompression[wi] = -maxDroopTravel;
          avgComp += -maxDroopTravel * 0.25;
        }
      }

      // 1) Anti-Roll Bar (ARB / Sway Bar) Left-Right Elastic Coupling across Front & Rear Axles
      const arbForceF = (cornerComp[0] - cornerComp[1]) * (suspArch.arbF || 28.0);
      const arbForceR = (cornerComp[2] - cornerComp[3]) * (suspArch.arbR || 26.0);
      if (cornerA[0] > 0) cornerA[0] = Math.max(0, cornerA[0] + arbForceF);
      if (cornerA[1] > 0) cornerA[1] = Math.max(0, cornerA[1] - arbForceF);
      if (cornerA[2] > 0) cornerA[2] = Math.max(0, cornerA[2] + arbForceR);
      if (cornerA[3] > 0) cornerA[3] = Math.max(0, cornerA[3] - arbForceR);

      // 2) Live Solid Rear Axle Mechanical Beam Coupling (BOSS 5.0 V8 S197):
      const solidCpl = suspArch.rearSolidCoupling || 0;
      if (solidCpl > 0.01 && (cornerA[2] > 0 || cornerA[3] > 0)) {
        const avgRearA = (cornerA[2] + cornerA[3]) * 0.5;
        cornerA[2] = lerp(cornerA[2], avgRearA, solidCpl * 0.38);
        cornerA[3] = lerp(cornerA[3], avgRearA, solidCpl * 0.38);
      }

      const prevAirborne = !!this.airborne;
      const aSuspTotal = cornerA[0] + cornerA[1] + cornerA[2] + cornerA[3];
      this.vy += (aSuspTotal - gVert) * dt;

      // Physical anti-catapult constraint: grounded suspension springs cannot launch vy faster than the rising road slope!
      if (groundedWheels >= 2 && gAvgVy >= 0 && this.vy > gAvgVy) {
        this.vy = lerp(this.vy, gAvgVy, clamp(dt * 36, 0, 1));
      }
      this.y += this.vy * dt;

      // Inelastic chassis skidplate bottom-out (heavy cars absorb impact smoothly instead of bouncing!)
      const minChassisY = groundY - maxBumpTravel;
      if (this.y < minChassisY) {
        this.y = minChassisY;
        this.vy = gAvgVy > 0 ? Math.max(Math.min(this.vy, gAvgVy), gAvgVy * 0.86) : Math.max(this.vy, gAvgVy * 0.62);
      }

      const aFront = cornerA[0] + cornerA[1];
      const aRear = cornerA[2] + cornerA[3];
      const aLeft = cornerA[0] + cornerA[2];
      const aRight = cornerA[1] + cornerA[3];

      let pitchAccel;
      let rollAccel;
      if (groundedWheels === 0) {
        // Real mid-air parabolic gravity arc + engine-weight nose bias (front-heavy FR/FF dips nose naturally; 911 RR stays balanced!)
        const trajPitch = clamp(-Math.atan2(this.vy, Math.max(speed, 8.0)) * 0.68, -0.24, 0.28);
        const noseWeightBias = (cgFrontFrac - 0.45) * 0.90;
        const targetAirPitch = clamp(trajPitch + noseWeightBias, -0.22, 0.28);
        pitchAccel = (targetAirPitch - (this.chassisPitch || 0)) * (4.8 / Math.pow(vertMassRatio, 0.42)) - (this.chassisPitchVel || 0) * 3.4;
        rollAccel = -(this.chassisRoll || 0) * 2.6 - (this.chassisRollVel || 0) * 3.8;
      } else {
        // Exact CG-balanced torque: LfCg * aFront_static === LrCg * aRear_static -> ZERO phantom flat-ground tilt!
        pitchAccel = -(aFront * LfCg - aRear * LrCg) * invIpitch - (this.chassisPitchVel || 0) * (2.3 + 0.4 * vertMassRatio);
        rollAccel = -(aLeft - aRight) * (wHalfTrack * invIroll) - (this.chassisRollVel || 0) * (2.7 + 0.4 * vertMassRatio);
      }
      this.chassisPitchVel = clamp((this.chassisPitchVel || 0) + pitchAccel * dt, -3.0, 3.0);
      this.chassisRollVel = clamp((this.chassisRollVel || 0) + rollAccel * dt, -3.0, 3.0);
      this.chassisPitch = clamp((this.chassisPitch || 0) + this.chassisPitchVel * dt, -0.34, 0.34);
      this.chassisRoll = clamp((this.chassisRoll || 0) + this.chassisRollVel * dt, -0.26, 0.26);

      const rawNormalLoad = clamp(aSuspTotal / Math.max(gVert, 1.0), 0.0, 2.2);
      this.airborne =
        groundedWheels === 0 || (rawNormalLoad < 0.04 && this.y - groundY > maxDroopTravel * 0.92);

      if (this.airborne) {
        this.airTime = (this.airTime || 0) + dt;
        const tireClearH = Math.max(0, this.y - maxDroopTravel - groundY);
        this.peakAirHeight = Math.max(this.peakAirHeight || 0, tireClearH);
        this.wasAirborne = true;
      } else {
        const impactVy = Math.max(0, gAvgVy - this.vy);
        const touchedDown = prevAirborne || this.wasAirborne;
        const heavyBottomOut =
          !touchedDown &&
          maxCornerComp >= maxBumpTravel * 0.94 &&
          impactVy > 2.8 &&
          (this.landingUnsettleTimer || 0) <= 0.05;
        if ((touchedDown && (this.airTime || 0) > 0.08 && impactVy > 1.0) || heavyBottomOut) {
          // Absorb landing bounce cleanly so heavy cars settle with authoritative weight instead of hopping twice
          if (touchedDown && this.vy < gAvgVy) {
            this.vy = lerp(this.vy, gAvgVy, 0.45);
          }
          const suspImpactScale =
            (rt.suspOpt.id === 'soft' ? 0.72 : rt.suspOpt.id === 'hard' ? 1.24 : 1.0) *
            lerp(0.84, 1.22, clamp((vertMassRatio - 0.70) / 0.65, 0, 1));
          const impact = clamp(
            ((impactVy - 0.85) / 5.2 + (this.peakAirHeight || 0) * 0.55) * suspImpactScale,
            0.16,
            1.35
          );
          const kickSign =
            Math.abs(rawSteer) > 0.06
              ? Math.sign(rawSteer)
              : Math.abs(this.yawRate) > 0.05
                ? Math.sign(this.yawRate)
                : Math.sin(this.splineIndex * 3.7 + this.x * 0.13) >= 0
                  ? 1
                  : -1;
          const speedFactor = clamp(speed / 28, 0.28, 1.20);
          const steerAmplify = 1.0 + Math.abs(rawSteer) * 1.15 + Math.abs(carSlipRad) * 1.5;
          const yawSuspScale =
            rt.suspOpt.id === 'hard' ? 1.20 : rt.suspOpt.id === 'soft' ? 0.68 : 1.0;
          this.yawRate += kickSign * impact * 0.17 * steerAmplify * speedFactor * yawSuspScale;
          this.vLat += kickSign * impact * (0.26 + Math.abs(rawSteer) * 0.82) * speedFactor;
          // Heavier cars dissipate proportionally more kinetic energy on hard touchdown
          this.vLong *= 1 - clamp(impact * (0.022 + 0.012 * vertMassRatio), 0, 0.055);
          this.landingUnsettleTimer = clamp(0.22 + impact * 0.24, 0.22, 0.50);
          this.landingImpact = impact;
          this.landingKickSign = kickSign;
          this.landingPitchShock = clamp(impact * 0.048 * Math.pow(vertMassRatio, 0.35), 0.012, 0.078);
          this.landingRollShock = kickSign * clamp(impact * 0.036, 0.008, 0.056);
          this.landingCamDip = Math.max(this.landingCamDip || 0, clamp(impact * 0.145 * Math.pow(vertMassRatio, 0.35), 0.02, 0.22));
          this.landingCamShake = Math.max(this.landingCamShake || 0, clamp(impact * 0.88, 0.16, 1.15));
          this.landingCamPhase = 0;
          if (this.landingSoundCooldown <= 0 && this.pendingImpacts.length < 3) {
            const landingSoundAmp = clamp((impact - 0.08) / 1.08, 0.22, 1.0);
            this.pendingImpacts.push({
              intensity: landingSoundAmp,
              type: 'landing',
              susp: rt.suspOpt.id,
              airHeight: this.peakAirHeight || 0,
              impactVy,
              massRatio: vertMassRatio,
              rearType: suspArch.rearType || 'multilink'
            });
            this.landingSoundCooldown = 0.20;
          }
        }
        this.wasAirborne = false;
        this.airTime = 0;
        this.peakAirHeight = 0;
      }

      this.normalLoad = lerp(curNormalLoad, rawNormalLoad, clamp(dt * 30, 0, 1));
      this.suspCompression = avgComp;
      this.prevGroundY = groundY;
      this.groundVySmooth = gAvgVy;
      for (let wi = 0; wi < 4; wi++) {
        this.prevWheelGroundY[wi] = wGroundY[wi];
      }
      this.slopePitch = this.chassisPitch;
      this.slopeRoll = this.chassisRoll;

      // TRUE CHASSIS-BONDED 4-WHEEL VISUAL STROKE (inside bodyTilt!):
      const visTotalPitch = (this.pitch || 0) + (this.slopePitch || 0);
      const visTotalRoll = (this.roll || 0) + (this.slopeRoll || 0);
      const sinVP = Math.sin(visTotalPitch);
      const sinVR = Math.sin(visTotalRoll);
      const maxVisDroop = Math.min(0.088, maxDroopTravel * 0.96);
      const maxVisBump = Math.min(0.115, maxBumpTravel * 0.96);
      for (let wi = 0; wi < 4; wi++) {
        const wheelRestWorldY = this.y - wLocalZ[wi] * sinVP - wLocalX[wi] * sinVR;
        const targetStroke = clamp(wGroundY[wi] - wheelRestWorldY, -maxVisDroop, maxVisBump);
        const strokeRate = targetStroke < this.wheelOffsetY[wi] ? 18 : 40;
        this.wheelOffsetY[wi] = lerp(this.wheelOffsetY[wi], targetStroke, clamp(dt * strokeRate, 0, 1));
      }

      // Dynamic Suspension Camber Gain per wheel (Independent negative camber gain vs Solid Axle rigid beam!)
      const cGainF = suspArch.camberGainF || 0.24;
      const cGainR = suspArch.camberGainR || 0.24;
      this.wheelCamberDyn[0] = clamp(this.wheelOffsetY[0] * cGainF, -0.055, 0.055);
      this.wheelCamberDyn[1] = clamp(this.wheelOffsetY[1] * cGainF, -0.055, 0.055);
      if (solidCpl > 0.01) {
        const axleTilt = clamp(
          Math.atan2(this.wheelOffsetY[2] - this.wheelOffsetY[3], Math.max(1.0, wHalfTrack * 2)),
          -0.12,
          0.12
        );
        this.rearAxleRoll = axleTilt;
        this.wheelCamberDyn[2] = axleTilt;
        this.wheelCamberDyn[3] = -axleTilt;
      } else {
        this.rearAxleRoll = 0;
        this.wheelCamberDyn[2] = clamp(this.wheelOffsetY[2] * cGainR, -0.055, 0.055);
        this.wheelCamberDyn[3] = clamp(this.wheelOffsetY[3] * cGainR, -0.055, 0.055);
      }

      // Telemetry outputs
      const fSpinExtra = (isFF ? 22 : isAWD ? 14 : 0) * this.longWheelspin;
      const rSpinExtra = (isFF ? 0 : isAWD ? 16 : 26) * this.longWheelspin;
      this.wheelSpin += (this.vLong / WHEEL_RADIUS + fSpinExtra) * dt;
      if (this.handbrakeBlend <= 0.5) {
        this.rearWheelSpin += (this.vLong / WHEEL_RADIUS + rSpinExtra) * dt;
      }
      const rawLongG = clamp(
        (fLongTotal + fTcsLong + fScrub + fDriftDriveAssist) / (effMass * g),
        -2.5,
        2.5
      );
      this.longG = lerp(this.longG, rawLongG, clamp(dt * 9.5, 0, 1));
      this.latG = clamp(fLatTotal / (effMass * g), -2.8, 2.8);

      const suspStiff = lerp(1.35, 0.72, suspNorm) * rt.suspOpt.rollScale;
      this.landingPitchShock = lerp(this.landingPitchShock || 0, 0, clamp(dt * 7.5, 0, 1));
      this.landingRollShock = lerp(this.landingRollShock || 0, 0, clamp(dt * 7.5, 0, 1));
      const landOsc = this.landingUnsettleTimer > 0 ? Math.cos(this.landingUnsettleTimer * 18) : 0;
      const vertPitchKick = clamp(
        this.landingPitchShock * (0.65 + 0.35 * landOsc),
        -0.07,
        0.07
      );
      const launchSquatPitch = -this.launchSquat * (isFF ? 0.032 : 0.052) * suspStiff;
      const antiPitchMult = this.longG < 0 ? (1 - (suspArch.antiDive || 0.22) * 0.55) : (1 - (suspArch.antiSquat || 0.24) * 0.55);
      this.pitch = lerp(
        this.pitch,
        -this.longG * 0.032 * suspStiff * antiPitchMult + launchSquatPitch * (1 - (suspArch.antiSquat || 0.24) * 0.35) + vertPitchKick,
        clamp(dt * 12.5, 0, 1)
      );
      this.roll = lerp(
        this.roll,
        this.latG * 0.044 * suspStiff * rt.cgOpt.rollCgMult +
          this.landingRollShock * (0.60 + 0.40 * landOsc),
        clamp(dt * 12, 0, 1)
      );

      const longSpinFront = (isFF ? 1.0 : isAWD ? 0.65 : 0.0) * this.longWheelspin;
      const longSpinRear = (isFF ? 0.0 : isAWD ? 0.85 : 1.05) * this.longWheelspin;
      this.frontSlip = clamp(Math.abs(alphaF) / 0.35 + longSpinFront, 0, 1.5);
      this.rearSlip = clamp(Math.abs(alphaR) / 0.35 + longSpinRear, 0, 1.5);
      this.slipAngleDeg = speed > 4.5 ? (carSlipRad * 180) / Math.PI : 0;
      this.isDrifting = speed > 7 && Math.abs(this.slipAngleDeg) > 9.5;
      this.driftDir = this.isDrifting ? -Math.sign(this.slipAngleDeg) : 0;

      if (this.isDrifting) {
        this.driftDuration += dt;
        const absD = Math.abs(this.slipAngleDeg);
        const gz = this.driftGaugeZones || { shallow: 12, optimal: 28, deep: 38 };
        if (absD < gz.shallow) this.driftZone = 'shallow';
        else if (absD <= gz.optimal) this.driftZone = 'optimal';
        else if (absD <= gz.deep) this.driftZone = 'deep';
        else this.driftZone = 'over';
      } else {
        this.driftDuration = 0;
        this.driftZone = 'none';
      }

      // 4-wheel vertical load & real weight-transfer telemetry (CG-height scaled for accurate HUD readout)
      const dynLoadMult = clamp(this.normalLoad, 0.04, 1.45);
      const teleLongTransfer = clamp(this.longG * 0.22, -0.34, 0.34);
      const teleFrontAxle = clamp(staticFrontBias - teleLongTransfer + aeroLoad * 0.18, 0.14, 0.86);
      const teleRearAxle = clamp(staticRearBias + teleLongTransfer + aeroLoad * 0.24, 0.14, 0.86);
      const latTransfer = clamp(this.latG * 0.30, -0.40, 0.40);
      const flLoad = clamp(teleFrontAxle * (1 + latTransfer) * dynLoadMult, 0.04, 1.0);
      const frLoad = clamp(teleFrontAxle * (1 - latTransfer) * dynLoadMult, 0.04, 1.0);
      const rlLoad = clamp(teleRearAxle * (1 + latTransfer) * dynLoadMult, 0.04, 1.0);
      const rrLoad = clamp(teleRearAxle * (1 - latTransfer) * dynLoadMult, 0.04, 1.0);
      const totalWheelLoad = Math.max(0.08, flLoad + frLoad + rlLoad + rrLoad);
      // Real center-of-load normalized coordinates:
      //  X < 0: Left outer load (FL/RL on right turn), X > 0: Right outer load (FR/RR on left turn)
      //  Y < 0: Front load (FL/FR on braking), Y > 0: Rear load (RL/RR on acceleration)
      this.weightShiftX = clamp(((frLoad + rrLoad) - (flLoad + rlLoad)) / totalWheelLoad, -0.65, 0.65);
      this.weightShiftY = clamp(((rlLoad + rrLoad) - (flLoad + frLoad)) / totalWheelLoad, -0.65, 0.65);

      const fLatDem = Math.abs(alphaF) / Math.max(slipPeakRad, 0.05);
      const rLatDem = Math.abs(alphaR) / Math.max(slipPeakRad, 0.05);
      const absBrakeMod = this.absActive ? 0.86 + 0.10 * Math.sin(this.absPhase) : 1.0;
      const tcsWheelMod = this.tcsActive ? (0.86 + 0.14 * this.tcsPulseWave) : 1.0;
      const fLongDem =
        this.brake * brakeFrontFrac * 1.15 * absBrakeMod +
        (isFF ? this.throttle * 0.52 * tcsWheelMod : car.drivetrain === 'AWD' ? this.throttle * 0.25 * tcsWheelMod : 0);
      const rLongDem =
        this.brake * (1 - brakeFrontFrac) * 0.9 * absBrakeMod +
        (isFF ? 0 : this.throttle * (car.drivetrain === 'AWD' ? 0.35 : 0.55) * tcsWheelMod) +
        this.handbrakeBlend * 0.95;

      const outerBiasL = 1 + Math.max(0, latTransfer) * 0.35;
      const outerBiasR = 1 + Math.max(0, -latTransfer) * 0.35;
      const surfStress = (gVal) => clamp(1 / Math.max(0.75, gVal), 1.0, 1.33);
      this.wheels.fl.load = flLoad;
      this.wheels.fl.grip = clamp(Math.hypot(fLatDem * outerBiasL, fLongDem) * surfStress(gFL), 0, 1.3);
      this.wheels.fl.surface = this.wheelSurfaces[0];
      this.wheels.fl.surfaceGrip = gFL;
      this.wheels.fr.load = frLoad;
      this.wheels.fr.grip = clamp(Math.hypot(fLatDem * outerBiasR, fLongDem) * surfStress(gFR), 0, 1.3);
      this.wheels.fr.surface = this.wheelSurfaces[1];
      this.wheels.fr.surfaceGrip = gFR;
      this.wheels.rl.load = rlLoad;
      this.wheels.rl.grip = clamp(Math.hypot(rLatDem * outerBiasL, rLongDem) * surfStress(gRL), 0, 1.3);
      this.wheels.rl.surface = this.wheelSurfaces[2];
      this.wheels.rl.surfaceGrip = gRL;
      this.wheels.rr.load = rrLoad;
      this.wheels.rr.grip = clamp(Math.hypot(rLatDem * outerBiasR, rLongDem) * surfStress(gRR), 0, 1.3);
      this.wheels.rr.surface = this.wheelSurfaces[3];
      this.wheels.rr.surfaceGrip = gRR;

      // Per-wheel tire friction limit utilization & skid/smoke intensity (FL=0, FR=1, RL=2, RR=3)
      // Strict visual hierarchy:
      //   Drift peak / inertia blowout (0.80..1.00) > Full braking (0.45..0.74) > Grip under/oversteer (0.00..0.40)
      if (this.airborne || (this.normalLoad !== undefined && this.normalLoad < 0.12)) {
        this.wheelFriction[0] = this.wheelFriction[1] = this.wheelFriction[2] = this.wheelFriction[3] = 0;
        this.wheelSkid[0] = this.wheelSkid[1] = this.wheelSkid[2] = this.wheelSkid[3] = 0;
        this.wheels.fl.friction = this.wheels.fr.friction = this.wheels.rl.friction = this.wheels.rr.friction = 0;
        this.wheels.fl.skid = this.wheels.fr.skid = this.wheels.rl.skid = this.wheels.rr.skid = 0;
      } else {
        const fForceUtil = Math.abs(fyF_g) / Math.max(frontPeak, 1.0);
        const rForceUtil = Math.abs(fyR_g) / Math.max(rearPeak, 1.0);
        const fLatStress = Math.max(fLatDem, fForceUtil * 0.88);
        const rLatStress = Math.max(rLatDem, rForceUtil * 0.88);

        const fAvgLoad = Math.max(0.08, (flLoad + frLoad) * 0.5);
        const rAvgLoad = Math.max(0.08, (rlLoad + rrLoad) * 0.5);
        const loadBiasFL = clamp(0.46 + 0.54 * (flLoad / fAvgLoad), 0.48, 1.44);
        const loadBiasFR = clamp(0.46 + 0.54 * (frLoad / fAvgLoad), 0.48, 1.44);
        const loadBiasRL = clamp(0.46 + 0.54 * (rlLoad / rAvgLoad), 0.48, 1.44);
        const loadBiasRR = clamp(0.46 + 0.54 * (rrLoad / rAvgLoad), 0.48, 1.44);

        const surfFricScale = (gVal) => clamp(1 / Math.max(0.70, gVal), 1.0, 1.38);
        const speedFricFade = clamp((speedKmh - 14) / 22, 0, 1);

        // Full braking (tier 2: clearly above grip-limit scrub, below max drift/inertia blowout)
        const fBrkSlip = speedKmh > 12 ? (this.frontBrakeSlip || 0) : 0;
        const rBrkSlip =
          speedKmh > 12
            ? (this.brakeLockSlip || 0) * clamp((1 - brakeFrontFrac) / 0.44, 0.50, 1.05) * 0.58
            : 0;
        const brakeSkidF = fBrkSlip > 0.12 ? clamp(0.24 + fBrkSlip * 0.66, 0, 0.74) : 0;
        const brakeSkidR = rBrkSlip > 0.12 ? clamp(0.14 + rBrkSlip * 0.50, 0, 0.44) : 0;

        // Tier 1: handbrake lock, drift peak friction, driven wheelspin, and inertia blowout past grip limit
        const hbSlip = speedKmh > 12 ? clamp((this.handbrakeBlend - 0.18) / 0.52, 0, 1) : 0;
        const spinFront = isFF ? this.longWheelspin : isAWD ? this.longWheelspin * 0.68 : 0;
        const spinRear = isFF ? 0 : isAWD ? this.longWheelspin * 0.90 : this.longWheelspin * 1.05;
        const inSpinFL = 1 + Math.max(0, (fAvgLoad - flLoad) / fAvgLoad) * 0.24;
        const inSpinFR = 1 + Math.max(0, (fAvgLoad - frLoad) / fAvgLoad) * 0.24;
        const inSpinRL = 1 + Math.max(0, (rAvgLoad - rlLoad) / rAvgLoad) * 0.24;
        const inSpinRR = 1 + Math.max(0, (rAvgLoad - rrLoad) / rAvgLoad) * 0.24;

        const driftRearFloor = this.isDrifting ? clamp(0.56 + (absSlipDeg - 9.5) / 16.0 * 0.44, 0.56, 1.0) : 0;
        const vLatExcess = clamp((Math.abs(this.vLat) - 4.2) / 5.2, 0, 1);
        const alphaBlowout =
          clamp((Math.max(fLatDem, rLatDem) - 1.90) / 1.15, 0, 1) *
          clamp((absSlipDeg - 5.5) / 7.5, 0, 1);
        const inertiaExceed = Math.max(vLatExcess, alphaBlowout) * speedFricFade;

        const fricList = [
          Math.hypot(fLatStress * loadBiasFL, fLongDem * 0.80) * surfFricScale(gFL),
          Math.hypot(fLatStress * loadBiasFR, fLongDem * 0.80) * surfFricScale(gFR),
          Math.hypot(rLatStress * loadBiasRL, rLongDem * 0.80) * surfFricScale(gRL),
          Math.hypot(rLatStress * loadBiasRR, rLongDem * 0.80) * surfFricScale(gRR)
        ];
        const directList = [
          Math.max(brakeSkidF, speedKmh > 2.5 ? clamp((spinFront * inSpinFL - 0.16) / 0.62, 0, 1) : 0),
          Math.max(brakeSkidF, speedKmh > 2.5 ? clamp((spinFront * inSpinFR - 0.16) / 0.62, 0, 1) : 0),
          Math.max(brakeSkidR, hbSlip, driftRearFloor * clamp(0.84 + 0.16 * loadBiasRL, 0.80, 1.0), speedKmh > 2.5 ? clamp((spinRear * inSpinRL - 0.16) / 0.62, 0, 1) : 0),
          Math.max(brakeSkidR, hbSlip, driftRearFloor * clamp(0.84 + 0.16 * loadBiasRR, 0.80, 1.0), speedKmh > 2.5 ? clamp((spinRear * inSpinRR - 0.16) / 0.62, 0, 1) : 0)
        ];
        const wObjs = [this.wheels.fl, this.wheels.fr, this.wheels.rl, this.wheels.rr];
        for (let wi = 0; wi < 4; wi++) {
          const fric = clamp(fricList[wi], 0, 2.6);
          // Natural grip-limit scrub starts only past real peak (fric > 1.12) and stays subtle (<= 0.40)
          // unless inertia blowout / extreme sideways slip unlocks full drift-level smoke (0.40 -> 1.00)
          const rawExcess = clamp((fric - 1.12) / 1.18, 0, 1) * speedFricFade;
          const gripScrub = Math.min(0.40, rawExcess * 0.42);
          const frontDriftCap = wi < 2 && this.isDrifting ? 0.58 : 0.40;
          const blowoutCap = lerp(frontDriftCap, 1.0, inertiaExceed);
          const fricSkid = Math.min(blowoutCap, Math.max(gripScrub, rawExcess * blowoutCap));
          const skid = clamp(Math.max(fricSkid, directList[wi]), 0, 1);
          this.wheelFriction[wi] = fric;
          this.wheelSkid[wi] = skid;
          wObjs[wi].friction = fric;
          wObjs[wi].skid = skid;
        }
      }

      if (!fastSim && !this.launchControlArmed) {
        this.updateOverrunAndInduction(dt, rpmNorm, this.fuelCutActive);
      } else {
        if (this.flameTimer > 0) this.flameTimer = Math.max(0, this.flameTimer - dt);
        this.prevThrottle = this.throttle;
      }

      // Update lap & sector progress when race is active
      let completedLap = null;
      if (isRaceActive && !this.raceFinished) {
        const curSpdKmh = Math.hypot(this.vLong, this.vLat) * 3.6;
        if (curSpdKmh > (this.lapMaxSpeedKmh || 0)) this.lapMaxSpeedKmh = curSpdKmh;
        if (curSpdKmh > (this.sessionMaxSpeedKmh || 0)) this.sessionMaxSpeedKmh = curSpdKmh;

        const dWall = Math.max(0, (this.wallHitCount || 0) - (this._prevWallHitSnap || 0));
        const dCar = Math.max(0, (this.carHitCount || 0) - (this._prevCarHitSnap || 0));
        this._prevWallHitSnap = this.wallHitCount || 0;
        this._prevCarHitSnap = this.carHitCount || 0;
        if (dWall > 0) {
          this.lapWallHits = (this.lapWallHits || 0) + dWall;
          this.sessionWallHits = (this.sessionWallHits || 0) + dWall;
        }
        if (dCar > 0) {
          this.lapCarHits = (this.lapCarHits || 0) + dCar;
          this.sessionCarHits = (this.sessionCarHits || 0) + dCar;
        }
        if (this.isDrifting) {
          if (this.driftZone === 'optimal' || this.driftZone === 'deep') {
            this.lapOptimalDriftSec = (this.lapOptimalDriftSec || 0) + dt;
            this.sessionOptimalDriftSec = (this.sessionOptimalDriftSec || 0) + dt;
          }
          if ((this.driftDuration || 0) > (this.lapMaxDriftSec || 0)) {
            this.lapMaxDriftSec = this.driftDuration;
          }
          if ((this.driftDuration || 0) > (this.sessionMaxDriftSec || 0)) {
            this.sessionMaxDriftSec = this.driftDuration;
          }
        }
        if ((this.launchBoostTimer || 0) > 0.45) {
          this.lapLaunchSuccess = true;
          this.sessionLaunchSuccess = true;
        }

        // Real-world 0-100 km/h & 0-200 km/h acceleration meter (skipped in fastSim AI batches)
        if (!fastSim) {
          const prevSpd = this._perfPrevSpeedKmh || 0;
          if (curSpdKmh < 0.6 && this.throttle < 0.35 && this.vLong >= -0.4) {
            this.perfAccelState = 'armed';
            this.perfAccelTimer = 0;
            this.perfAccelHit100 = false;
          } else if (this.perfAccelState === 'armed') {
            if (this.throttle > 0.45 && this.gear >= 1 && this.vLong > 0.08) {
              this.perfAccelState = 'running';
              this.perfAccelTimer = dt;
            } else if (curSpdKmh >= 6.0) {
              this.perfAccelState = 'idle';
            }
          } else if (this.perfAccelState === 'running') {
            if (dWall > 0 || dCar > 0 || this.brake > 0.25 || this.vLong < 0 || this.perfAccelTimer > 30) {
              this.perfAccelState = 'idle';
            } else {
              const prevT = this.perfAccelTimer;
              this.perfAccelTimer += dt;
              if (!this.perfAccelHit100 && curSpdKmh >= 100) {
                this.perfAccelHit100 = true;
                const frac100 = curSpdKmh > prevSpd ? clamp((100 - prevSpd) / (curSpdKmh - prevSpd), 0, 1) : 1;
                const exact100 = +(prevT + dt * frac100).toFixed(2);
                if (this.pendingPerfEvents) {
                  this.pendingPerfEvents.push({ type: 'zeroTo100', value: exact100 });
                }
              }
              if (curSpdKmh >= 200) {
                const frac200 = curSpdKmh > prevSpd ? clamp((200 - prevSpd) / (curSpdKmh - prevSpd), 0, 1) : 1;
                const exact200 = +(prevT + dt * frac200).toFixed(2);
                if (this.pendingPerfEvents) {
                  this.pendingPerfEvents.push({ type: 'zeroTo200', value: exact200 });
                }
                this.perfAccelState = 'done';
              }
            }
          }

          // Real-world 100-0 km/h braking distance meter
          if (this.perfBrakeState === 'idle') {
            if (prevSpd >= 100 && curSpdKmh < 100 && this.brake > 0.45 && this.vLong > 10 && this.surface !== 'offtrack') {
              this.perfBrakeState = 'active';
              this.perfBrakeDist = 0;
              this.perfBrakeTime = 0;
            }
          } else if (this.perfBrakeState === 'active') {
            if (dWall > 0 || dCar > 0 || this.throttle > 0.25 || this.brake < 0.18 || this.perfBrakeTime > 9) {
              this.perfBrakeState = 'idle';
            } else {
              this.perfBrakeTime += dt;
              this.perfBrakeDist += Math.max(0, this.vLong) * dt;
              if (curSpdKmh <= 1.8 && this.perfBrakeDist > 12 && this.perfBrakeDist < 160) {
                if (this.pendingPerfEvents) {
                  this.pendingPerfEvents.push({ type: 'brake100To0', value: +this.perfBrakeDist.toFixed(1) });
                }
                this.perfBrakeState = 'idle';
              }
            }
          }
          this._perfPrevSpeedKmh = curSpdKmh;
        }

        completedLap = this.updateLapProgress(dt, postInfo.s);
      }
      return completedLap;
    }

    updateLapProgress(dt, s) {
      const prevTime = this.totalTime;
      const prevProg = this.prevTotalProgress !== undefined ? this.prevTotalProgress : (this.totalProgress || 0);
      this.lapTime += dt;
      this.totalTime += dt;

      // Record current bucket time for live delta (interpolate across any skipped buckets)
      const bucket = Math.min(DELTA_BUCKETS - 1, Math.floor(s * DELTA_BUCKETS));
      if (this.currentSplitTable[bucket] === 0 || this.lapTime < this.currentSplitTable[bucket]) {
        this.currentSplitTable[bucket] = this.lapTime;
      }
      if (this.prevSplitBucket >= 0 && bucket > this.prevSplitBucket && bucket - this.prevSplitBucket <= 6) {
        const t0 = this.currentSplitTable[this.prevSplitBucket] || this.lapTime;
        const span = bucket - this.prevSplitBucket;
        for (let b = this.prevSplitBucket + 1; b < bucket; b++) {
          const interp = t0 + ((this.lapTime - t0) * (b - this.prevSplitBucket)) / span;
          if (this.currentSplitTable[b] === 0 || interp < this.currentSplitTable[b]) {
            this.currentSplitTable[b] = interp;
          }
        }
      }
      this.prevSplitBucket = bucket;
      this.currentCheckpoint = (Math.floor((((s % 1) + 1) % 1) * 8) % 8) + 1;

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
      const isOpen = !!this.track.isPointToPoint;
      let ds = s - this.prevS;
      if (!isOpen) {
        if (ds < -0.5) ds += 1;
        if (ds > 0.5) ds -= 1;
      }
      const effectiveS =
        !isOpen && this.lap === 1 && this.checkpointsHit === 0 && s > 0.8 ? s - 1 : s;
      this.totalProgress = (this.lap - 1) + effectiveS;

      // Detect finish line crossing (open point-to-point finish >= 0.985 or closed wrap)
      let completedLap = null;
      const hitFinishLine = isOpen
        ? s >= 0.985 && this.checkpointsHit === 7
        : this.prevS > 0.82 && s < 0.18 && this.checkpointsHit === 7;
      if (hitFinishLine) {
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
          isNewBest,
          sectors: this.sectorTimes.slice(),
          topSpeedKmh: Math.round(this.lapMaxSpeedKmh || 0),
          wallHits: this.lapWallHits || 0,
          carHits: this.lapCarHits || 0,
          offTrackSec: +(this.lapOffTrackSec || 0).toFixed(2),
          recovered: !!this.lapRecovered,
          tuningChanged: !!this.lapTuningChanged,
          optimalDriftSec: +(this.lapOptimalDriftSec || 0).toFixed(2),
          maxDriftSec: +(this.lapMaxDriftSec || 0).toFixed(2),
          launchSuccess: !!this.lapLaunchSuccess,
          splitTable: new Float32Array(this.currentSplitTable)
        };

        this.lap += 1;
        this.lapTime = 0;
        this.sectorIndex = 0;
        this.sectorStartTime = 0;
        this.sectorTimes = [null, null, null];
        this.checkpointsHit = 0;
        this.currentSplitTable.fill(0);
        this.prevSplitBucket = -1;
        this.lapMaxSpeedKmh = 0;
        this.lapWallHits = 0;
        this.lapCarHits = 0;
        this.lapOffTrackSec = 0;
        this.lapRecovered = false;
        this.lapTuningChanged = false;
        this.lapOptimalDriftSec = 0;
        this.lapMaxDriftSec = 0;
        this.lapLaunchSuccess = false;
        this.totalProgress = isOpen ? this.lap - 1 : (this.lap - 1) + s;
      }

      if (this.totalProgress > prevProg) {
        const kStart = Math.floor(prevProg * RACE_CP_PER_LAP) + 1;
        const kEnd = Math.floor(this.totalProgress * RACE_CP_PER_LAP);
        const progSpan = Math.max(this.totalProgress - prevProg, 1e-6);
        for (let k = kStart; k <= kEnd; k++) {
          if (this.cpCrossTimes[k] === undefined) {
            const frac = clamp((k / RACE_CP_PER_LAP - prevProg) / progSpan, 0, 1);
            this.cpCrossTimes[k] = prevTime + dt * frac;
          }
        }
      }
      this.prevTotalProgress = this.totalProgress;

      this.prevS = s;
      return completedLap;
    }

    resetDriftLatchesOnImpact() {
      this.postZeroHoldLatch = false;
      this.postZeroHoldTimer = 0;
      this.postZeroTimer = 0;
      this.postZeroLatchUsed = false;
      this.postZeroReleaseTimer = 0;
      this.counterSteerLatch = false;
      this.driftSettleTimer = 0;
      this.intentionalDriftLock = false;
      this.driftGraceTimer = 0;
      this.driftTargetInitialized = false;
      this.driftTargetDeg = 0;
      this.lastDriftSign = 0;
      this.peakDriftSlipDeg = 0;
      this.postImpactDirectSteerTimer = 0.35;
    }

    resolveWallCollision(dt, silent, fastSim) {
      let postInfo = this.track.query(this.x, this.z, this.splineIndex, this._queryOut);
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

      // Test all 4 exterior car corners against either open-arena square perimeter OR spline guardrails
      let maxPen = 0;
      let hitWallSign = 0;
      let customNx = 0;
      let customNz = 0;
      const corners = [];
      if (this.track && this.track.isOpenArena) {
        const halfA = this.track.arenaHalfSize || 176;
        for (let si = -1; si <= 1; si += 2) {
          for (let sj = -1; sj <= 1; sj += 2) {
            const ox = si * this.halfWid * rx + sj * this.halfLen * fx;
            const oz = si * this.halfWid * rz + sj * this.halfLen * fz;
            const cx = this.x + ox;
            const cz = this.z + oz;
            const checks = [
              { pen: cx - halfA, sign: 1, nx: -1, nz: 0 },
              { pen: -halfA - cx, sign: 2, nx: 1, nz: 0 },
              { pen: cz - halfA, sign: 3, nx: 0, nz: -1 },
              { pen: -halfA - cz, sign: 4, nx: 0, nz: 1 }
            ];
            for (let k = 0; k < checks.length; k++) {
              const ch = checks[k];
              if (ch.pen > 0) {
                corners.push({ ox, oz, pen: ch.pen, sign: ch.sign });
                if (ch.pen > maxPen) {
                  maxPen = ch.pen;
                  hitWallSign = ch.sign;
                  customNx = ch.nx;
                  customNz = ch.nz;
                }
              }
            }
          }
        }
      } else {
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
      }

      if (maxPen > 0 && hitWallSign !== 0) {
        // Outward normal pointing back toward track/arena center
        const nx = this.track && this.track.isOpenArena ? customNx : -hitWallSign * nrX;
        const nz = this.track && this.track.isOpenArena ? customNz : -hitWallSign * nrZ;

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
          const muWall = 0.36;
          const vRelT = vCx * tx + vCz * tz;
          const rCrossT = contactOz * tx - contactOx * tz;
          const invMassEffT = 1 / this.carDef.mass + (rCrossT * rCrossT) / izz;
          const jT = clamp(-vRelT / Math.max(invMassEffT, 1e-6), -muWall * jN, muWall * jN);

          const jx = jN * nx + jT * tx;
          const jz = jN * nz + jT * tz;
          newVx += jx / this.carDef.mass;
          newVz += jz / this.carDef.mass;

          // Conservative speed loss proportional to impact momentum so wall hits cost lap time
          const dvImpact = Math.hypot(jx, jz) / this.carDef.mass;
          if (closing > 0.6) {
            const speedRetain = 1 - clamp(closing * 0.022 + dvImpact * 0.018, 0, 0.42);
            newVx *= speedRetain;
            newVz *= speedRetain;
          }

          // Guarantee crisp bounce-off instead of getting glued to barrier
          const postN = newVx * nx + newVz * nz;
          if (closing > 1.2 && postN < 1.2) {
            const addN = 1.2 - postN;
            newVx += nx * addN;
            newVz += nz * addN;
          }

          const dYaw = ((contactOz * jx - contactOx * jz) / izz) * 0.68;
          this.yawRate = clamp(this.yawRate + dYaw, -4.0, 4.0);
        } else if (maxPen > 0.01) {
          const rubDrag = clamp(1 - dt * 1.8, 0.90, 1.0);
          newVx *= rubDrag;
          newVz *= rubDrag;
        }

        // Anti-stick protection when pushing steadily into wall at low speed
        const postRelN = newVx * nx + newVz * nz;
        if (postRelN <= 0.35 && maxPen > 0.01) {
          newVx += nx * 0.95;
          newVz += nz * 0.95;
          const fwdDotWall = fx * (-nx) + fz * (-nz);
          if (fwdDotWall > 0.15) {
            const turnAway = fz * nx - fx * nz;
            const yawSign = Math.abs(turnAway) > 0.05 ? Math.sign(turnAway) : hitWallSign;
            this.heading += yawSign * clamp(dt * 3.0, 0, 0.065);
          }
        }

        const f2x = Math.sin(this.heading);
        const f2z = Math.cos(this.heading);
        const r2x = -f2z;
        const r2z = f2x;
        this.vLong = newVx * f2x + newVz * f2z;
        this.vLat = newVx * r2x + newVz * r2z;
        if (closing > 0.6 || (postRelN <= 0.35 && maxPen > 0.01)) {
          this.resetDriftLatchesOnImpact();
        }

        if (!silent && closing > 1.5) {
          this.wallHitCount += 1;
          this.lastImpactMag = clamp(closing / 24, 0.15, 1.0);
          if (!fastSim && this.impactSoundCooldown <= 0) {
            if (this.pendingImpacts.length < 3) {
              this.pendingImpacts.push({ intensity: this.lastImpactMag, type: 'wall' });
            }
            this.impactSoundCooldown = 0.14;
            this.impactShake = Math.max(this.impactShake, this.lastImpactMag);
          }
        }

        postInfo = this.track.query(this.x, this.z, this.splineIndex, this._queryOut);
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
        if ((a.collisionGhostTimer || 0) > 0 || (b.collisionGhostTimer || 0) > 0) continue;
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

        const sep = minOverlap * 1.12 + 0.06;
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

        const closing = Math.max(0, -velAlongN);
        let newVxA = vxA;
        let newVzA = vzA;
        let newVxB = vxB;
        let newVzB = vzB;

        // V22: 1.5x car-to-car collision impulse + immediate 2.0s post-collision ghosting!
        const CAR_IMPULSE_MULT = 1.5;
        let maxDv = 0;

        if (velAlongN < 0) {
          const e = 0.54;
          const rACrossN = rAz * nx - rAx * nz;
          const rBCrossN = rBz * nx - rBx * nz;
          const denomN = invMSum + rACrossN * rACrossN * invIA + rBCrossN * rBCrossN * invIB;
          const jN = (-(1 + e) * velAlongN / Math.max(denomN, 1e-6)) * CAR_IMPULSE_MULT;

          const tx = -nz;
          const tz = nx;
          const rvT = rvX * tx + rvZ * tz;
          const rACrossT = rAz * tx - rAx * tz;
          const rBCrossT = rBz * tx - rBx * tz;
          const denomT = invMSum + rACrossT * rACrossT * invIA + rBCrossT * rBCrossT * invIB;
          const muCar = 0.17;
          const jT = clamp(-rvT / Math.max(denomT, 1e-6), -muCar * jN, muCar * jN) * 1.25;

          const jx = jN * nx + jT * tx;
          const jz = jN * nz + jT * tz;
          const jMag = Math.hypot(jx, jz);
          const dvA = Math.min(26, jMag * invMA);
          const dvB = Math.min(26, jMag * invMB);
          maxDv = Math.max(dvA, dvB);
          const scaleA = jMag * invMA > 1e-5 ? dvA / (jMag * invMA) : 1;
          const scaleB = jMag * invMB > 1e-5 ? dvB / (jMag * invMB) : 1;

          newVxA -= jx * invMA * scaleA;
          newVzA -= jz * invMA * scaleA;
          newVxB += jx * invMB * scaleB;
          newVzB += jz * invMB * scaleB;

          if (closing > 1.5) {
            const retainA = 1 - clamp(dvA * 0.018 + closing * 0.010, 0, 0.26);
            const retainB = 1 - clamp(dvB * 0.018 + closing * 0.010, 0, 0.26);
            newVxA *= retainA;
            newVzA *= retainA;
            newVxB *= retainB;
            newVzB *= retainB;
          }

          const dYawA = clamp(-((rAz * jx - rAx * jz) * invIA) * 0.56, -3.2, 3.2);
          const dYawB = clamp(((rBz * jx - rBx * jz) * invIB) * 0.56, -3.2, 3.2);
          a.yawRate = clamp(a.yawRate + dYawA, -4.4, 4.4);
          b.yawRate = clamp(b.yawRate + dYawB, -4.4, 4.4);
        }

        // 1.5x outward separation velocity so contact knocks both cars apart crisply
        const postVelN = (newVxB - newVxA) * nx + (newVzB - newVzA) * nz;
        const minRepel = Math.max(4.8, closing * 0.825);
        if (postVelN < minRepel) {
          const boost = minRepel - postVelN;
          newVxA -= nx * boost * (invMA / invMSum);
          newVzA -= nz * boost * (invMA / invMSum);
          newVxB += nx * boost * (invMB / invMSum);
          newVzB += nz * boost * (invMB / invMSum);
        }

        a.vLong = newVxA * obbA.fx + newVzA * obbA.fz;
        a.vLat = newVxA * obbA.rx + newVzA * obbA.rz;
        b.vLong = newVxB * obbB.fx + newVzB * obbB.fz;
        b.vLat = newVxB * obbB.rx + newVzB * obbB.rz;

        // Scale post-collision ghosting between 2.0s (light brush) and 5.0s (heavy impact) by impulse & closing speed
        const ghostSeverity = clamp(((maxDv - 1.5) / 14.5) * 0.70 + ((closing - 1.0) / 13.0) * 0.30, 0, 1);
        const ghostDur = 2.0 + ghostSeverity * 3.0;
        a.collisionGhostTimer = ghostDur;
        b.collisionGhostTimer = ghostDur;

        if (velAlongN < 0 && closing > 0.5) {
          if (typeof a.resetDriftLatchesOnImpact === 'function') a.resetDriftLatchesOnImpact();
          if (typeof b.resetDriftLatchesOnImpact === 'function') b.resetDriftLatchesOnImpact();
        }

        if (closing > 0.5 || maxDv > 0.8) {
          // Physical impulse-scaled sound/shake intensity (1.5x ceiling: 0.25..1.50)
          const mag = clamp((closing / 12.0) * 1.15 + (maxDv / 14.0) * 0.55, 0.28, 1.50);
          a.carHitCount += 1;
          b.carHitCount += 1;
          a.lastImpactMag = mag;
          b.lastImpactMag = mag;
          if (a.impactSoundCooldown <= 0) {
            if (a.pendingImpacts.length < 3) {
              a.pendingImpacts.push({ intensity: mag, type: 'car', closing, dv: maxDv });
            }
            a.impactSoundCooldown = 0.14;
            a.impactShake = Math.max(a.impactShake, clamp(mag, 0.25, 1.45));
          }
          if (b.impactSoundCooldown <= 0) {
            if (b.pendingImpacts.length < 3) {
              b.pendingImpacts.push({ intensity: mag, type: 'car', closing, dv: maxDv });
            }
            b.impactSoundCooldown = 0.14;
            b.impactShake = Math.max(b.impactShake, clamp(mag, 0.25, 1.45));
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
    DRIFT_LOGICS,
    RACE_CP_PER_LAP
  };
})();
