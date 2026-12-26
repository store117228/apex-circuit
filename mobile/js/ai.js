(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const BEST_LAP_KEY = 'apex_circuit_best_laps_v1';
  const BEST_SPLITS_KEY = 'apex_circuit_best_splits_v1';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // V22 Calibrated AI Difficulty Profiles (400+ simulated laps across all 7 tracks & 6 car archetypes)
  const RACE_DIFFICULTIES = {
    beginner: {
      id: 'beginner',
      label: '초급',
      shortLabel: '초급',
      desc: '여유로운 조기 제동과 넓은 벽 마진으로 안정적인 완주 중심 주행',
      paceRange: [0.78, 0.84],
      profile: {
        paceFactor: 0.81,
        useOptimalLine: false,
        apexCut: 0.28,
        entrySwing: 0.10,
        lookBase: 14.2,
        lookSpeedGain: 0.37,
        steerGain: 2.35,
        curvFFGain: 0.10,
        brakeGain: 0.23,
        brakeDecel: 12.0,
        throttleAggro: 0.16,
        wallMargin: 2.4,
        laneRate: 3.8,
        yawDampGain: 0.16,
        trailBrakeEase: 0.22,
        hiSpdSteerDamp: 0.86,
        gripSlipLimit: 7.5,
        gripThrottleCut: 0.62,
        counterGain: 3.0,
        adaptiveHairpinDrift: false
      }
    },
    intermediate: {
      id: 'intermediate',
      label: '중급',
      shortLabel: '중급',
      desc: '정석 아웃-인-아웃 레코드라인과 균형 잡힌 브레이킹·추월 주행',
      paceRange: [0.90, 0.95],
      profile: {
        paceFactor: 0.92,
        useOptimalLine: true,
        lineBlend: 0.68,
        apexCut: 0.64,
        entrySwing: 0.22,
        lookBase: 12.2,
        lookSpeedGain: 0.31,
        steerGain: 2.75,
        curvFFGain: 0.22,
        brakeGain: 0.27,
        brakeDecel: 13.6,
        throttleAggro: 0.22,
        wallMargin: 1.75,
        laneRate: 5.8,
        yawDampGain: 0.14,
        trailBrakeEase: 0.18,
        hiSpdSteerDamp: 0.91,
        gripSlipLimit: 9.4,
        gripThrottleCut: 0.72,
        counterGain: 3.2,
        adaptiveHairpinDrift: false
      }
    },
    pro: {
      id: 'pro',
      label: '고급',
      shortLabel: 'PRO',
      desc: 'F1 최소곡률 레코드라인 · 곡률 피드포워드 · 그립/헤어핀 마이크로 드리프트 최단 랩타임',
      paceRange: [0.985, 1.005],
      profile: {
        paceFactor: 1.00,
        useOptimalLine: true,
        lineBlend: 1.00,
        apexCut: 0.94,
        entrySwing: 0.34,
        lookBase: 9.5,
        lookSpeedGain: 0.25,
        steerGain: 3.25,
        curvFFGain: 0.36,
        brakeGain: 0.34,
        brakeDecel: 14.8,
        throttleAggro: 0.32,
        wallMargin: 1.40,
        laneRate: 8.5,
        yawDampGain: 0.11,
        trailBrakeEase: 0.14,
        hiSpdSteerDamp: 0.95,
        gripSlipLimit: 11.2,
        gripThrottleCut: 0.84,
        counterGain: 3.0,
        adaptiveHairpinDrift: true,
        hairpinCurvThresh: 0.036,
        hairpinPulse: 0.12,
        hairpinCooldown: 1.40,
        hairpinTargetSlipDeg: 14.5
      }
    }
  };

  // Style-specific overlays calibrated for zero-wall cleanliness + maximum pace within each discipline
  const STYLE_PROFILE_OVERLAYS = {
    grip: {
      stylePaceMult: 1.0,
      gripSlipLimit: 11.0,
      gripThrottleCut: 0.82
    },
    drift: {
      stylePaceMult: 0.985,
      apexCut: 0.74,
      entrySwing: 0.26,
      steerGain: 2.90,
      curvFFGain: 0.24,
      brakeDecel: 14.0,
      wallMargin: 1.80,
      laneRate: 6.4,
      yawDampGain: 0.11,
      driftCurvThresh: 0.0110,
      driftMinSpeedKmh: 44,
      driftPulse: 0.20,
      driftCooldown: 1.35,
      driftHoldThrottle: 0.88,
      driftAngleErrThresh: 0.17,
      driftTargetSlipDeg: 17.0
    },
    hybrid: {
      stylePaceMult: 1.0,
      apexCut: 0.88,
      entrySwing: 0.30,
      steerGain: 3.12,
      curvFFGain: 0.32,
      brakeDecel: 14.5,
      wallMargin: 1.50,
      laneRate: 7.4,
      yawDampGain: 0.11,
      gripSlipLimit: 10.8,
      gripThrottleCut: 0.82,
      hybridCurvThresh: 0.020,
      driftMinSpeedKmh: 44,
      driftPulse: 0.16,
      driftCooldown: 1.40,
      driftHoldThrottle: 0.89,
      driftTargetSlipDeg: 15.8
    }
  };

  const _racingLineCache = Object.create(null);
  const _speedProfileCache = Object.create(null);

  // V22: Convex F1 Out-In-Out Minimum-Curvature Racing Line Solver (cached once per track)
  function buildOptimalRacingLine(track, maxOffMargin) {
    if (!track || track.isOpenArena || !Array.isArray(track.points) || track.points.length < 16) {
      return null;
    }
    const margin = maxOffMargin !== undefined ? maxOffMargin : 1.40;
    const key = `${track.id}|${margin.toFixed(2)}`;
    if (_racingLineCache[key]) return _racingLineCache[key];

    const n = track.samples || track.points.length;
    const ds = Math.max(track.ds || 4, 1);
    const isClosed = !track.isPointToPoint;
    const wc = isClosed ? (i) => ((i % n) + n) % n : (i) => Math.max(0, Math.min(n - 1, i));
    const pts = track.points;
    const rights = track.rights;
    const kC = track.curvatures || new Array(n).fill(0);
    const baseMaxOff = Math.max(0.8, (track.halfWidth || 7.0) - margin);

    // Local safe max offset prevents inner-radius pinching on extreme 90-degree city hairpins
    const localMaxOff = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      localMaxOff[i] = Math.min(baseMaxOff, 0.32 / Math.max(Math.abs(kC[i] || 0), 0.015));
    }

    let u = new Float32Array(n);
    const uNext = new Float32Array(n);
    const rArr = new Float32Array(n);

    // Multi-scale projected biharmonic gradient descent on E = sum (kC - u'')^2
    const stages = [
      [24.0, 36],
      [14.0, 40],
      [8.0, 30]
    ];
    for (let s = 0; s < stages.length; s++) {
      const k = Math.max(1, Math.min(18, Math.round(stages[s][0] / ds)));
      const iters = stages[s][1];
      const h = k * ds;
      const h2 = h * h;
      const step = 0.055 * h2 * h2;
      for (let it = 0; it < iters; it++) {
        for (let i = 0; i < n; i++) {
          if (!isClosed && (i < k || i >= n - k)) {
            rArr[i] = 0;
            continue;
          }
          const uDD = (u[wc(i - k)] - 2.0 * u[i] + u[wc(i + k)]) / h2;
          rArr[i] = (kC[i] || 0) - uDD;
        }
        for (let i = 0; i < n; i++) {
          if (!isClosed && (i < k || i >= n - k)) {
            u[i] *= 0.92;
            continue;
          }
          const gradTerm = (rArr[wc(i - k)] - 2.0 * rArr[i] + rArr[wc(i + k)]) / h2;
          const lim = localMaxOff[i];
          u[i] = clamp(u[i] + step * gradTerm - 0.004 * u[i], -lim, lim);
        }
        // Light 3-tap coupling keeps path C2 smooth with zero chatter
        for (let i = 0; i < n; i++) {
          if (!isClosed && (i === 0 || i === n - 1)) {
            uNext[i] = u[i];
          } else {
            uNext[i] = 0.18 * u[wc(i - 1)] + 0.64 * u[i] + 0.18 * u[wc(i + 1)];
          }
        }
        u.set(uNext);
      }
    }

    // Compute true 3D racing-line tangents, segment arc lengths & actual curvature
    const lineX = new Float32Array(n);
    const lineZ = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      lineX[i] = pts[i].x + rights[i].x * u[i];
      lineZ[i] = pts[i].z + rights[i].z * u[i];
    }
    const txArr = new Float32Array(n);
    const tzArr = new Float32Array(n);
    const dsArr = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const iP = wc(i - 1);
      const iN = wc(i + 1);
      const tx = lineX[iN] - lineX[iP];
      const tz = lineZ[iN] - lineZ[iP];
      const L = Math.max(1e-6, Math.hypot(tx, tz));
      txArr[i] = tx / L;
      tzArr[i] = tz / L;
      dsArr[i] = Math.max(0.5, Math.hypot(lineX[iN] - lineX[i], lineZ[iN] - lineZ[i]));
    }
    const curv = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const iM2 = wc(i - 2);
      const iP2 = wc(i + 2);
      const seg4 = Math.max(2.0, dsArr[iM2] + dsArr[wc(i - 1)] + dsArr[i] + dsArr[wc(i + 1)]);
      curv[i] = (tzArr[iM2] * txArr[iP2] - txArr[iM2] * tzArr[iP2]) / seg4;
    }
    const curvSmooth = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      curvSmooth[i] = 0.25 * curv[wc(i - 1)] + 0.5 * curv[i] + 0.25 * curv[wc(i + 1)];
    }

    const res = { u, ds: dsArr, curv, curvSmooth };
    _racingLineCache[key] = res;
    return res;
  }

  function resolveOptimalStyle(carDef, track) {
    if (!carDef) return 'grip';
    let peakCurv = 0;
    if (track && Array.isArray(track.curvatures)) {
      for (let i = 0; i < track.curvatures.length; i += 2) {
        const c = Math.abs(track.curvatures[i] || 0);
        if (c > peakCurv) peakCurv = c;
      }
    }
    const isTightTechnical = peakCurv > 0.036 || (track && (track.halfWidth || 7) < 6.5);
    if (
      isTightTechnical &&
      carDef.concept === 'drift' &&
      (carDef.drivetrain === 'FR' || carDef.drivetrain === 'MR')
    ) {
      return 'hybrid';
    }
    return 'grip';
  }

  function buildCarSpeedProfile(track, carDef, tuning, styleMode, useOptimalLine) {
    if (!track || !Array.isArray(track.points) || track.points.length < 4) {
      return (track && track.idealSpeed) || [];
    }
    if (track.isOpenArena) {
      return track.idealSpeed || new Array(track.samples || 320).fill(48);
    }

    const car = carDef || {
      id: 'default',
      drivetrain: 'FR',
      mass: 1400,
      baseHP: 400,
      baseFrontGrip: 1.05,
      baseRearGrip: 1.02,
      baseAeroDownforce: 50
    };
    const t = tuning || {};
    const tireId = t.tire || 'stock';
    const ecuId = t.ecu || 'stock';
    const effStyle = styleMode === 'optimal' ? resolveOptimalStyle(car, track) : (styleMode || 'grip');
    const useLine = !!useOptimalLine;

    const pCfg = ApexGP.getEffectivePhysicsForCar
      ? ApexGP.getEffectivePhysicsForCar(car.id)
      : (ApexGP.PhysicsConfig || {});
    const gVeh = pCfg.globalVehicle || {};
    const dtCfg = pCfg.drivetrain || {};
    const cacheKey = [
      track.id,
      car.id,
      tireId,
      ecuId,
      effStyle,
      useLine ? 'optL' : 'ctrL',
      Math.round((car.baseHP || 400) * (gVeh.powerMult || 1)),
      Math.round((car.baseFrontGrip || 1) * (gVeh.frontGripMult || 1) * 100),
      Math.round((dtCfg.globalCornerGrip || 14.7) * 10)
    ].join('|');
    if (_speedProfileCache[cacheKey]) return _speedProfileCache[cacheKey];

    const n = track.samples || track.points.length;
    const dsBase = Math.max(track.ds || 4, 1);
    const isClosed = !track.isPointToPoint;
    const wc = isClosed ? (i) => ((i % n) + n) % n : (i) => Math.max(0, Math.min(n - 1, i));
    const tangents = track.tangents;
    const smoothCurv = track.curvatures || new Array(n).fill(0);
    const rl = useLine ? buildOptimalRacingLine(track, 1.40) : null;

    const opts = ApexGP.Cars && ApexGP.Cars.tuningOptions;
    const tireOpt = (opts && opts.tire && opts.tire[tireId]) || { peakGrip: 1.10 };
    const ecuOpt = (opts && opts.ecu && opts.ecu[ecuId]) || { powerMult: 1.0 };

    const fg = (car.baseFrontGrip || 1.05) * (gVeh.frontGripMult || 1.0);
    const rg = (car.baseRearGrip || 1.02) * (gVeh.rearGripMult || 1.0);
    const tirePeak = tireOpt.peakGrip || 1.10;
    const cfgCornerG = dtCfg.globalCornerGrip !== undefined ? dtCfg.globalCornerGrip : 14.7;
    const widthMargin = clamp(((track.halfWidth || 7.0) - 4.5) / 3.5, 0, 1);

    // Account for RR front-axle light static load (0.39) so 911 GT3 RS carries max clean speed with zero wall taps!
    const dtGripFactor = car.drivetrain === 'RR' ? 0.945 : car.drivetrain === 'FF' ? 0.965 : 1.0;
    let effLatG =
      cfgCornerG *
      Math.min(fg, rg * 1.02) *
      (tirePeak / 1.10) *
      dtGripFactor *
      (rl ? 1.08 * lerp(0.95, 1.01, widthMargin) : 1.06 * lerp(0.89, 0.94, widthMargin));
    if (effStyle === 'drift') effLatG *= lerp(0.86, 0.92, widthMargin);
    else if (effStyle === 'hybrid') effLatG *= lerp(0.94, 0.99, widthMargin);

    const brakeMult = gVeh.brakeMult || 1.0;
    const baseBrake = (rl ? 14.6 : 13.4) * clamp((fg + rg) * 0.5, 0.92, 1.15) * Math.pow(brakeMult, 0.65) * (tirePeak / 1.10);

    const effMass = Math.max(650, (car.mass || 1400) * (gVeh.massMult || 1.0));
    const effHP = (car.baseHP || 400) * (ecuOpt.powerMult || 1.0) * (gVeh.powerMult || 1.0);
    const hpPerTon = (effHP / effMass) * 1000;
    const trackMaxV = track.idealSpeed && track.idealSpeed.length ? Math.max.apply(null, track.idealSpeed) : 74;
    const maxV = Math.min(Math.max(trackMaxV * 1.14, 72), 58.0 + hpPerTon * 0.095);
    const maxAcc = clamp(5.0 + hpPerTon * 0.017, 5.8, 13.0);
    const aeroDf = (car.baseAeroDownforce !== undefined ? car.baseAeroDownforce : 50) / 100;

    const spd = new Float32Array(n);
    if (rl) {
      for (let i = 0; i < n; i++) {
        const kLoc = Math.max(
          Math.abs(rl.curvSmooth[i]),
          Math.abs(rl.curv[i]) * 0.90,
          Math.abs(rl.curvSmooth[wc(i - 1)]) * 0.88,
          Math.abs(rl.curvSmooth[wc(i + 1)]) * 0.88
        );
        const effK = Math.max(kLoc, 0.00030);
        const vEst = Math.sqrt(effLatG / effK);
        const aeroBonus = 1.0 + clamp((vEst * vEst) / 4800, 0, 0.24) * (0.65 + aeroDf * 0.60) * (gVeh.aeroMult || 1.0);
        spd[i] = Math.min(maxV, Math.sqrt((effLatG * aeroBonus) / effK));
      }
    } else {
      const rawCurv = new Float32Array(n);
      const sharpCurv = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const tP2 = tangents[wc(i - 2)];
        const tN2 = tangents[wc(i + 2)];
        rawCurv[i] = (tP2.z * tN2.x - tP2.x * tN2.z) / (4 * dsBase);
        const tP1 = tangents[wc(i - 1)];
        const tN1 = tangents[wc(i + 1)];
        sharpCurv[i] = (tP1.z * tN1.x - tP1.x * tN1.z) / (2 * dsBase);
      }
      const cutRelief = lerp(0.96, 0.89, widthMargin);
      for (let i = 0; i < n; i++) {
        const kLoc = Math.max(
          Math.abs(smoothCurv[i] || 0),
          Math.abs(rawCurv[i]) * 0.92,
          Math.abs(sharpCurv[i]) * 0.80,
          Math.abs(rawCurv[wc(i - 1)]) * 0.86,
          Math.abs(rawCurv[wc(i + 1)]) * 0.86
        );
        const effK = Math.max(kLoc * cutRelief, 0.00032);
        const vEst = Math.sqrt(effLatG / effK);
        const aeroBonus = 1.0 + clamp((vEst * vEst) / 5200, 0, 0.20) * (0.62 + aeroDf * 0.55) * (gVeh.aeroMult || 1.0);
        spd[i] = Math.min(maxV, Math.sqrt((effLatG * aeroBonus) / effK));
      }
    }

    // 5 backward grade-aware braking passes along true racing line arc lengths
    for (let pass = 0; pass < 5; pass++) {
      for (let i = n - 1; i >= 0; i--) {
        if (!isClosed && i === n - 1) continue;
        const nxt = wc(i + 1);
        const grade = clamp(tangents[i].y || 0, -0.26, 0.26);
        const effDecel = Math.max(7.5, baseBrake + 9.81 * grade);
        const segLen = rl ? rl.ds[i] : dsBase;
        const vNext = spd[nxt];
        const vAllow = Math.sqrt(vNext * vNext + 2.0 * effDecel * segLen);
        if (vAllow < spd[i]) spd[i] = vAllow;
      }
    }

    // 2 forward grade-aware acceleration passes
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++) {
        if (!isClosed && i === 0) continue;
        const prv = wc(i - 1);
        const grade = clamp(tangents[i].y || 0, -0.26, 0.26);
        const effAcc = Math.max(2.5, maxAcc - 9.81 * grade);
        const segLen = rl ? rl.ds[prv] : dsBase;
        const vPrev = spd[prv];
        const vAllow = Math.sqrt(vPrev * vPrev + 2.0 * effAcc * segLen);
        if (vAllow < spd[i]) spd[i] = vAllow;
      }
    }

    _speedProfileCache[cacheKey] = spd;
    return spd;
  }

  function buildRaceProfile(difficultyId, slotIndex, rivalCount, styleMode) {
    const diff = RACE_DIFFICULTIES[difficultyId] || RACE_DIFFICULTIES.intermediate;
    const total = Math.max(1, rivalCount || 1);
    const t = total > 1 ? clamp(slotIndex / (total - 1), 0, 1) : 0;
    const hi = diff.paceRange[1];
    const lo = diff.paceRange[0];
    const basePace = hi + (lo - hi) * t;
    const spread = ((slotIndex % 3) - 1) * 0.02;
    const base = Object.assign({}, diff.profile, {
      paceFactor: basePace,
      apexCut: clamp(diff.profile.apexCut - t * 0.04 + spread, 0.20, 0.96),
      entrySwing: clamp(diff.profile.entrySwing - t * 0.03, 0.06, 0.36),
      difficultyId: diff.id
    });
    if (styleMode && STYLE_PROFILE_OVERLAYS[styleMode]) {
      const origBrakeDecel = base.brakeDecel || 14.0;
      const origSteerGain = base.steerGain || 2.8;
      const ov = STYLE_PROFILE_OVERLAYS[styleMode];
      const paceMult = ov.stylePaceMult !== undefined ? ov.stylePaceMult : 1.0;
      Object.assign(base, ov);
      base.paceFactor = clamp(basePace * paceMult, 0.72, 1.02);
      if (diff.id === 'beginner') {
        base.apexCut = Math.min(base.apexCut, 0.38);
        base.wallMargin = Math.max(base.wallMargin || 1.8, 2.3);
        base.brakeDecel = Math.min(base.brakeDecel || origBrakeDecel, origBrakeDecel + 0.4);
        base.steerGain = Math.min(base.steerGain || origSteerGain, origSteerGain * 1.08);
        base.useOptimalLine = false;
        base.adaptiveHairpinDrift = false;
      } else if (diff.id === 'intermediate') {
        base.apexCut = Math.min(base.apexCut, 0.70);
        base.wallMargin = Math.max(base.wallMargin || 1.6, 1.75);
        base.brakeDecel = Math.min(base.brakeDecel || origBrakeDecel, origBrakeDecel + 0.4);
        base.steerGain = Math.min(base.steerGain || origSteerGain, origSteerGain * 1.08);
        base.adaptiveHairpinDrift = false;
      }
    }
    return base;
  }

  class AIDriver {
    constructor(name, phys, paceFactor, preferredLane, opts) {
      this.name = name;
      this.phys = phys;
      this.paceFactor = paceFactor || 0.92;
      this.preferredLane = preferredLane || 0;
      this.laneOffset = preferredLane || 0;

      const o = opts || {};
      this.requestedStyle = o.requestedStyle || o.styleMode || (o.useDrift ? 'drift' : 'grip');
      this.styleMode = o.styleMode || (o.useDrift ? 'drift' : 'grip');
      this.useDrift = this.styleMode === 'drift' || !!o.useDrift;
      this.role = o.role || this.styleMode;
      this.difficultyId = o.difficultyId || (o.profile && o.profile.difficultyId) || 'pro';
      this.logicId = o.logicId || phys.driftLogic || 'torque_vector';
      this.color = o.color || '#f59e0b';
      this.label = o.label || name;
      this.carName = o.carName || (phys && phys.carDef ? phys.carDef.name : name);
      this.carDrivetrain = o.carDrivetrain || (phys && phys.carDef ? phys.carDef.drivetrain : '');
      this.profile = o.profile || null;
      this.soloEval = !!o.soloEval;

      const useOptLine = !!(this.profile && this.profile.useOptimalLine);
      this.racingLine =
        phys && phys.track && useOptLine ? buildOptimalRacingLine(phys.track, 1.40) : null;
      this.speedProfile =
        phys && phys.track
          ? buildCarSpeedProfile(phys.track, phys.carDef, phys.tuning, this.styleMode, !!this.racingLine)
          : null;

      this.driftPulseTimer = 0;
      this.driftCooldown = 0;
      this.driftTime = 0;
      this.driftSpeedSum = 0;
      this.driftSpeedSamples = 0;
      this.avgSpeedSum = 0;
      this.speedSamples = 0;
      this.roundDone = false;
      this.maxSlipDeg = 0;
      this.jerkAccum = 0;
      this.prevYawRate = 0;
      this.shiftUses = 0;
      this.prevShift = false;
      this.stuckTimer = 0;
      this.lowSpeedTimer = 0;
      this.recoverCooldown = 0;
      this.lastWallHits = 0;

      const mkSample = () => ({
        point: { x: 0, y: 0, z: 0 },
        tangent: { x: 0, y: 0, z: 1 },
        right: { x: 1, y: 0, z: 0 },
        idealSpeed: 40,
        index: 0
      });
      this._sampleTarget = mkSample();
      this._sampleMid = mkSample();
      this._sampleFar = mkSample();
      this._queryOut = {
        centerPoint: { x: 0, y: 0, z: 0 },
        tangent: { x: 0, y: 0, z: 1 },
        right: { x: 1, y: 0, z: 0 }
      };
    }

    computeInput(allCars, dt) {
      const phys = this.phys;
      const track = phys.track;
      const tInfo = phys.trackInfo || track.query(phys.x, phys.z, phys.splineIndex, this._queryOut);
      const speed = Math.hypot(phys.vLong, phys.vLat);
      const speedKmh = speed * 3.6;

      if (this.driftPulseTimer > 0) this.driftPulseTimer = Math.max(0, this.driftPulseTimer - dt);
      if (this.driftCooldown > 0) this.driftCooldown = Math.max(0, this.driftCooldown - dt);
      if (this.recoverCooldown > 0) this.recoverCooldown = Math.max(0, this.recoverCooldown - dt);

      const prof = this.profile || RACE_DIFFICULTIES.intermediate.profile;
      const n = track.samples || (track.points ? track.points.length : 1);
      const ds = Math.max(track.ds || 4, 1);
      const isClosed = !track.isPointToPoint;
      const wc = isClosed ? (i) => ((i % n) + n) % n : (i) => Math.max(0, Math.min(n - 1, i));
      const rl = this.racingLine && this.racingLine.u.length === n ? this.racingLine : null;
      const spdProf =
        this.speedProfile && this.speedProfile.length === n ? this.speedProfile : track.idealSpeed;

      const curIdx = typeof tInfo.index === 'number' ? tInfo.index : (phys.splineIndex || 0);
      const advS = (distM) => {
        const raw = tInfo.s + distM / Math.max(track.totalLength, 100);
        return track.isPointToPoint ? Math.min(0.998, raw) : ((raw % 1) + 1) % 1;
      };

      const lookMeters = (prof.lookBase || 11.2) + speed * (prof.lookSpeedGain || 0.28);
      const targetSample = track.getPointAtProgress(advS(lookMeters), this._sampleTarget);
      const midSample = track.getPointAtProgress(advS(Math.max(11, lookMeters * 1.42)), this._sampleMid);
      const farSample = track.getPointAtProgress(advS(Math.max(22, lookMeters * 2.20)), this._sampleFar);

      const halfW = track.isOpenArena ? 14 : (track.halfWidth || 7.0);
      const safeMargin = Math.min(prof.wallMargin !== undefined ? prof.wallMargin : 1.55, halfW * 0.36);
      const maxOff = Math.max(0.8, halfW - safeMargin);

      // 1. Optimal F1 Minimum-Curvature Racing Line (for PRO / Intermediate) or Classic Apex Line (Beginner)
      const kNear = rl
        ? rl.curvSmooth[targetSample.index]
        : (track.curvatures && track.curvatures[targetSample.index]) || tInfo.curvature || 0;
      const kMid = rl
        ? rl.curvSmooth[midSample.index]
        : (track.curvatures && track.curvatures[midSample.index]) || 0;
      const kFar = rl
        ? rl.curvSmooth[farSample.index]
        : (track.curvatures && track.curvatures[farSample.index]) || 0;

      let desiredLane;
      if (rl) {
        const lBlend = prof.lineBlend !== undefined ? prof.lineBlend : 1.0;
        desiredLane = rl.u[targetSample.index] * lBlend;
      } else {
        const apexSignal = clamp((kNear * 0.65 + kMid * 0.35) * 62.0, -1, 1);
        desiredLane = -apexSignal * (prof.apexCut || 0.5) * maxOff;
        if (Math.abs(kFar) > Math.abs(kNear) * 1.35 && Math.abs(kFar) > 0.0055) {
          desiredLane += Math.sign(kFar) * (prof.entrySwing || 0.15) * maxOff;
        }
      }

      // Pure Racing-Line Heading (no lateral rival-swerving)
      const sinH = Math.sin(phys.heading);
      const cosH = Math.cos(phys.heading);
      const rightX = -cosH;
      const rightZ = sinH;

      desiredLane = clamp(desiredLane, -maxOff, maxOff);
      this.laneOffset += (desiredLane - this.laneOffset) * Math.min(1, dt * (prof.laneRate || 6.0));

      // 3. Predictive Lateral Wall-Avoidance Corridor (0.44s lookahead)
      const signedOff = tInfo.signedOffset || 0;
      const rVec = tInfo.right || { x: rightX, z: rightZ };
      const vWorldX = phys.vLong * sinH + phys.vLat * rightX;
      const vWorldZ = phys.vLong * cosH + phys.vLat * rightZ;
      const latVelToTrack = vWorldX * rVec.x + vWorldZ * rVec.z;
      const predSignedOff = signedOff + latVelToTrack * 0.44;
      const corridorLimit = halfW - (rl ? 0.85 : safeMargin * 0.55);
      let wallCorridorCorr = 0;
      if (!track.isOpenArena && Math.abs(predSignedOff) > corridorLimit) {
        const excess = Math.abs(predSignedOff) - corridorLimit;
        wallCorridorCorr = -Math.sign(predSignedOff) * clamp(excess / 1.85, 0, 0.95);
      }

      // 4. Target Aiming + Curvature Feedforward + Slip-Angle Stabilization + Yaw Damping
      const tx = targetSample.point.x + targetSample.right.x * this.laneOffset;
      const tz = targetSample.point.z + targetSample.right.z * this.laneOffset;
      const dx = tx - phys.x;
      const dz = tz - phys.z;
      const fwdDot = dx * sinH + dz * cosH;
      const latDot = dx * rightX + dz * rightZ;
      const angleErr = Math.atan2(latDot, Math.max(fwdDot, 1.5));

      const slipRad = speed > 4 && phys.vLong > 1.5 ? Math.atan2(phys.vLat, Math.max(phys.vLong, 2.5)) : 0;
      const absSlipNow = Math.abs((slipRad * 180) / Math.PI);
      const isHybrid = this.styleMode === 'hybrid';
      const isDriftStyle = this.styleMode === 'drift' || this.useDrift;

      const kHere = rl ? Math.abs(rl.curvSmooth[curIdx]) : Math.abs(tInfo.curvature || 0);
      const apexCurv = Math.max(kHere, Math.abs(kNear), Math.abs(kMid));
      const proAdaptiveHairpin =
        !isDriftStyle &&
        !isHybrid &&
        !!prof.adaptiveHairpinDrift &&
        apexCurv >= (prof.hairpinCurvThresh || 0.036);

      // Curvature feedforward pre-turns smoothly along optimal racing line radius
      const maxSteerEst = lerp(
        (16.9 * Math.PI) / 180,
        (3.8 * Math.PI) / 180,
        Math.pow(clamp((speedKmh - 20) / 200, 0, 1), 0.82)
      );
      const ffGain = prof.curvFFGain !== undefined ? prof.curvFFGain : 0.22;
      const curvFF = clamp((-kNear * 2.66) / Math.max(0.06, maxSteerEst) * ffGain, -0.45, 0.45);

      let counterTerm = 0;
      if (isDriftStyle || isHybrid || proAdaptiveHairpin || this.driftPulseTimer > 0) {
        const tgtDeg = proAdaptiveHairpin
          ? (prof.hairpinTargetSlipDeg || 14.5)
          : (prof.driftTargetSlipDeg || 16.5);
        const tgtSlipRad = (tgtDeg * Math.PI) / 180;
        if (Math.abs(slipRad) > tgtSlipRad * 0.65) {
          counterTerm = Math.sign(slipRad) * (Math.abs(slipRad) - tgtSlipRad * 0.65) * 3.1;
        }
      } else {
        const slipErr = Math.max(0, Math.abs(slipRad) - (5.0 * Math.PI) / 180);
        counterTerm = Math.sign(slipRad) * slipErr * (prof.counterGain || 3.0);
      }

      const yawDamp = clamp((phys.yawRate || 0) * (prof.yawDampGain || 0.12), -0.34, 0.34);
      let steer = clamp(
        angleErr * (prof.steerGain || 2.8) + curvFF + yawDamp + counterTerm + wallCorridorCorr * 0.84,
        -1,
        1
      );
      if (!isDriftStyle) {
        const hiSpdFrac = clamp((speedKmh - 135) / 130, 0, 1);
        const hiDamp = prof.hiSpdSteerDamp !== undefined ? prof.hiSpdSteerDamp : 0.92;
        steer *= 1 - (1 - hiDamp) * hiSpdFrac;
      }

      const wallHitsNow = phys.wallHits || 0;
      const hitWallNow = wallHitsNow > this.lastWallHits;
      this.lastWallHits = wallHitsNow;

      const canAutoRecover =
        !track.isOpenArena &&
        !phys.raceFinished &&
        (phys.totalTime || 0) > 2.8 &&
        this.recoverCooldown <= 0;

      const hardWallStall =
        hitWallNow && (phys.impactShake || 0) >= 0.60 && speedKmh < 26;

      if (speedKmh < 12 && !track.isOpenArena && Math.abs(signedOff) > (track.wallOffset || 10) - 4.0) {
        this.stuckTimer += dt;
        steer = -Math.sign(signedOff);
      } else {
        this.stuckTimer = Math.max(0, this.stuckTimer - dt * 2);
      }

      if (
        !track.isOpenArena &&
        (phys.totalTime || 0) > 3.2 &&
        (speedKmh < 15 || (speedKmh < 24 && (phys.vLong || 0) < 2.0))
      ) {
        this.lowSpeedTimer += dt;
      } else {
        this.lowSpeedTimer = Math.max(0, this.lowSpeedTimer - dt * 2.5);
      }

      if (canAutoRecover && (hardWallStall || this.stuckTimer >= 1.8 || this.lowSpeedTimer >= 3.0)) {
        phys.recoverToTrack();
        phys.collisionGhostTimer = 2.0;
        this.stuckTimer = 0;
        this.lowSpeedTimer = 0;
        this.recoverCooldown = 4.0;
        this.driftPulseTimer = 0;
        this.driftCooldown = 1.0;
        return { throttle: 0.7, brake: 0, steer: 0, handbrake: 0 };
      }

      // 5. Continuous Forward Braking Scan along True Racing Line Speed Profile (up to 245m)
      const pace = prof.paceFactor || this.paceFactor;
      const scanMaxM = clamp((speed * speed) / 11.8 + 28, 50, 245);
      const stepM = Math.max(ds * 1.25, 5.0);
      let minCornerSpd = (spdProf[curIdx] || 40) * pace;
      let maxReqDecel = 0;

      for (let distM = stepM; distM <= scanMaxM; distM += stepM) {
        const idxS = wc(curIdx + Math.round(distM / ds));
        const vTgt = (spdProf[idxS] || 40) * pace;
        if (distM <= lookMeters * 1.15 && vTgt < minCornerSpd) {
          minCornerSpd = vTgt;
        }
        if (speed > vTgt) {
          const req = (speed * speed - vTgt * vTgt) / (2 * Math.max(3.5, distM - 2.8));
          if (req > maxReqDecel) maxReqDecel = req;
        }
      }

      if (!track.isOpenArena && (Math.abs(predSignedOff) > halfW - 0.35 || Math.abs(signedOff) > halfW - 0.45)) {
        minCornerSpd *= 0.84;
      }

      const gradeNow = tInfo && tInfo.tangent ? clamp(tInfo.tangent.y || 0, -0.26, 0.26) : 0;
      const brakeCap = Math.max(7.5, (prof.brakeDecel || 14.2) + 9.81 * gradeNow);
      const brakeDemand = maxReqDecel / brakeCap;
      const trailScale = 1.0 - Math.abs(steer) * (prof.trailBrakeEase !== undefined ? prof.trailBrakeEase : 0.16);
      const speedErr = minCornerSpd - speed;

      let throttle = 0;
      let brake = 0;
      if (brakeDemand > 0.77 || speedErr < -1.0) {
        const errBrake = speedErr < -0.6 ? (-speedErr - 0.6) * (prof.brakeGain || 0.30) : 0;
        const decelBrake = brakeDemand > 0.71 ? (brakeDemand - 0.71) * 1.85 : 0;
        brake = clamp(Math.max(errBrake, decelBrake) * trailScale, 0, 1.0);
        throttle = brake > 0.08 ? 0 : clamp(0.46 + speedErr * 0.17, 0, 0.64);
      } else {
        throttle = clamp(0.88 + speedErr * (prof.throttleAggro || 0.28), 0.38, 1.0);
      }

      // 6. Adaptive Strategy: Pure Grip / PRO Hairpin Micro-Drift / Hybrid / Full Drift
      let handbrake = 0;
      const narrowScale = clamp((halfW - 4.8) / 2.6, 0.65, 1.0);
      const hybridCurvThresh = prof.hybridCurvThresh || 0.020;
      const hybridDriftSection = isHybrid && apexCurv >= hybridCurvThresh;
      const nearWall =
        !track.isOpenArena && (Math.abs(predSignedOff) > halfW - 1.38 || Math.abs(signedOff) > halfW - 1.22);

      if (proAdaptiveHairpin || (!isDriftStyle && !isHybrid && prof.adaptiveHairpinDrift && (this.driftPulseTimer > 0 || absSlipNow > 9.5))) {
        // PRO Adaptive Hairpin Micro-Drift: brief 0.12s rotation flick ONLY on tight hairpins when safe from walls
        if (
          proAdaptiveHairpin &&
          !nearWall &&
          speed <= minCornerSpd * 1.06 &&
          brake < 0.12 &&
          speedKmh > 42 &&
          speedKmh < 135 &&
          absSlipNow < 9.5 &&
          this.driftCooldown <= 0 &&
          Math.abs(angleErr) > 0.14
        ) {
          this.driftPulseTimer = (prof.hairpinPulse || 0.12) * narrowScale;
          this.driftCooldown = prof.hairpinCooldown || 1.40;
        }
        if (this.driftPulseTimer > 0 && !nearWall) {
          handbrake = 1;
          brake = 0;
          throttle = Math.max(throttle, 0.90);
        } else if (absSlipNow > 8.5) {
          const isExit = Math.abs(angleErr) < 0.15 && Math.abs(kMid) < 0.022;
          if (isExit || nearWall) {
            this.driftPulseTimer = 0;
            handbrake = 0;
            steer = clamp(steer + Math.sign(slipRad) * clamp((absSlipNow - 5.0) / 14.0, 0, 0.58), -1, 1);
            if (nearWall) throttle *= 0.55;
            else throttle = Math.max(throttle, 0.94);
          } else if (absSlipNow > 15.5) {
            throttle *= 0.74;
          }
        }
      } else if (isDriftStyle || hybridDriftSection || (isHybrid && (this.driftPulseTimer > 0 || absSlipNow > 9.5))) {
        const cThresh = isHybrid ? hybridCurvThresh : (prof.driftCurvThresh || 0.0110);
        const minSpd = prof.driftMinSpeedKmh || 44;
        const pulseDur = (prof.driftPulse || 0.20) * narrowScale;
        const cdDur = prof.driftCooldown || 1.35;
        const holdThr = prof.driftHoldThrottle || 0.88;
        const targetSlipDeg = (prof.driftTargetSlipDeg || 16.5) * lerp(0.84, 1.0, narrowScale);

        const isExitStraight =
          absSlipNow > 6.5 && Math.abs(angleErr) < 0.15 && Math.abs(kMid) < cThresh * 0.62;
        const entryControlled = speed <= minCornerSpd * 1.08;

        if (
          !isExitStraight &&
          !nearWall &&
          entryControlled &&
          apexCurv > cThresh &&
          speedKmh > minSpd &&
          speedKmh < 180 &&
          absSlipNow < 11.5 &&
          this.driftCooldown <= 0
        ) {
          this.driftPulseTimer = pulseDur;
          this.driftCooldown = cdDur;
        }

        if (isExitStraight || nearWall) {
          this.driftPulseTimer = 0;
          handbrake = 0;
          if (absSlipNow > 6.5) {
            steer = clamp(steer + Math.sign(slipRad) * clamp((absSlipNow - 4.5) / 14.0, 0, 0.65), -1, 1);
          }
          if (nearWall) throttle *= 0.48;
          else throttle = Math.max(throttle, 0.92);
        } else if (this.driftPulseTimer > 0) {
          handbrake = 1;
          brake = 0;
          throttle = Math.max(throttle, holdThr);
        } else if (absSlipNow > 7.5) {
          if (absSlipNow > targetSlipDeg + 2.5) {
            throttle = clamp(throttle * 0.68, 0.28, 0.80);
          } else if (Math.abs(angleErr) < 0.55) {
            throttle = Math.max(throttle, holdThr);
          }
        }
      } else {
        const slipLim = prof.gripSlipLimit || 9.8;
        if (absSlipNow > slipLim) {
          const overFrac = clamp((absSlipNow - slipLim) / 5.5, 0, 1);
          const cutFloor = prof.gripThrottleCut || 0.72;
          throttle *= 1 - (1 - cutFloor) * overFrac;
        }
      }

      // Telemetry tracking
      this.avgSpeedSum += speedKmh;
      this.speedSamples += 1;
      if (phys.isDrifting) {
        this.driftTime += dt;
        this.driftSpeedSum += speedKmh;
        this.driftSpeedSamples += 1;
      }
      if (absSlipNow > this.maxSlipDeg) {
        this.maxSlipDeg = absSlipNow;
      }
      this.jerkAccum += Math.abs((phys.yawRate || 0) - this.prevYawRate);
      this.prevYawRate = phys.yawRate || 0;
      const shiftNow = handbrake > 0.5;
      if (shiftNow && !this.prevShift) {
        this.shiftUses += 1;
      }
      this.prevShift = shiftNow;

      return { throttle, brake, steer, handbrake };
    }

    getMetrics() {
      const phys = this.phys;
      const wallHits = phys.wallHitCount || 0;
      const avgDriftSpeed =
        this.driftSpeedSamples > 0 ? this.driftSpeedSum / this.driftSpeedSamples : 0;
      const avgSpeedKmh = this.speedSamples > 0 ? this.avgSpeedSum / this.speedSamples : 0;
      const smoothness = Math.round(clamp(100 - this.jerkAccum * 1.4 - wallHits * 12, 0, 100));
      return {
        avgDriftSpeed,
        avgSpeedKmh,
        driftTime: this.driftTime,
        bestLap: phys.bestLap,
        maxSlipDeg: this.maxSlipDeg,
        wallHits,
        smoothness,
        shiftUses: this.shiftUses
      };
    }
  }

  class StyleBattleOptimizer {
    constructor(track, carDef, tuning, opts) {
      this.track = track;
      this.carDef = carDef;
      this.tuning = tuning;
      const o = opts || {};
      this.totalRounds = o.totalRounds || 40;
      this.round = 0;
      this.phase = 'optimizing';
      this.roundSimTime = 0;
      this.maxRoundSimTime = Math.max(85, Math.min(180, (track.totalLength || 1500) / 14));
      this.history = { grip: [], drift: [] };
      this._seed = 1337;
      this.battleMeta = {
        gripColors: ['#22c55e', '#38bdf8'],
        driftColors: ['#f97316', '#e879f9']
      };
    }

    _rand() {
      this._seed = (this._seed * 1664525 + 1013904223) >>> 0;
      return this._seed / 4294967296;
    }

    _randSigned() {
      return this._rand() * 2 - 1;
    }

    getInitialSeeds() {
      return {
        grip: [
          buildRaceProfile('pro', 0, 2, 'grip'),
          buildRaceProfile('intermediate', 0, 2, 'grip')
        ],
        drift: [
          buildRaceProfile('pro', 0, 2, 'drift'),
          buildRaceProfile('intermediate', 0, 2, 'drift')
        ]
      };
    }

    crossoverProfile(a, b) {
      if (!b) return Object.assign({}, a);
      const out = {};
      const keys = Object.keys(a);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (typeof a[k] === 'number' && typeof b[k] === 'number') {
          const w = this._rand();
          out[k] = a[k] * w + b[k] * (1 - w);
        } else {
          out[k] = a[k];
        }
      }
      return out;
    }

    mutateProfile(base, role, scale) {
      const s = scale || 0.06;
      const jit = (val, lo, hi, absSpan) => {
        const delta = this._randSigned() * (absSpan !== undefined ? absSpan * s * 6 : val * s);
        return clamp(val + delta, lo, hi);
      };
      const out = Object.assign({}, base, {
        paceFactor: jit(base.paceFactor || 0.99, 0.88, 1.05, 0.05),
        apexCut: jit(base.apexCut || 0.85, 0.35, 0.96, 0.14),
        entrySwing: jit(base.entrySwing || 0.28, 0.05, 0.38, 0.10),
        lookBase: jit(base.lookBase || 10.2, 8.5, 16.0, 2.0),
        lookSpeedGain: jit(base.lookSpeedGain || 0.26, 0.20, 0.44, 0.06),
        steerGain: jit(base.steerGain || 3.1, 2.2, 3.6, 0.25),
        brakeGain: jit(base.brakeGain || 0.32, 0.18, 0.40, 0.05),
        brakeDecel: jit(base.brakeDecel || 14.6, 11.0, 17.0, 1.5),
        throttleAggro: jit(base.throttleAggro || 0.30, 0.14, 0.38, 0.05)
      });
      if (role === 'drift') {
        out.driftCurvThresh = jit(base.driftCurvThresh || 0.011, 0.0085, 0.016, 0.002);
        out.driftPulse = jit(base.driftPulse || 0.20, 0.12, 0.28, 0.04);
        out.driftCooldown = jit(base.driftCooldown || 1.35, 0.95, 1.95, 0.25);
        out.driftHoldThrottle = jit(base.driftHoldThrottle || 0.88, 0.70, 0.96, 0.08);
        out.driftTargetSlipDeg = jit(base.driftTargetSlipDeg || 17.0, 13.0, 23.0, 3.0);
      }
      return out;
    }

    _spawnCandidate(slotLabel, role, color, profile, sOffset, laneOffset, soloEval) {
      const phys = new ApexGP.Physics.CarPhysics(this.track, this.carDef, this.tuning);
      phys.tcsEnabled = true;
      phys.driftLogic = 'torque_vector';
      phys.resetToGrid(sOffset, laneOffset);
      const isDrift = role === 'drift';
      const driver = new AIDriver(slotLabel, phys, profile.paceFactor, laneOffset, {
        useDrift: isDrift,
        role,
        styleMode: role,
        difficultyId: 'pro',
        logicId: isDrift ? 'torque_vector' : 'grip_line',
        color,
        label: slotLabel,
        profile,
        soloEval
      });
      return { driver, renderEntry: { carDef: this.carDef, color } };
    }

    startNextRound() {
      this.round += 1;
      this.phase = 'optimizing';
      this.roundSimTime = 0;
      const seeds = this.getInitialSeeds();
      let g1Prof, g2Prof, d1Prof, d2Prof;
      if (this.round === 1 || this.history.grip.length === 0 || this.history.drift.length === 0) {
        g1Prof = seeds.grip[0]; g2Prof = seeds.grip[1]; d1Prof = seeds.drift[0]; d2Prof = seeds.drift[1];
      } else {
        const gBest = this.history.grip[0].profile;
        const gAlt = this.history.grip[1] ? this.history.grip[1].profile : gBest;
        const dBest = this.history.drift[0].profile;
        const dAlt = this.history.drift[1] ? this.history.drift[1].profile : dBest;
        const prog = clamp((this.round - 2) / Math.max(1, this.totalRounds - 2), 0, 1);
        g1Prof = this.mutateProfile(gBest, 'grip', lerp(0.10, 0.025, prog));
        g2Prof = this.mutateProfile(this.crossoverProfile(gBest, gAlt), 'grip', lerp(0.18, 0.05, prog));
        d1Prof = this.mutateProfile(dBest, 'drift', lerp(0.10, 0.025, prog));
        d2Prof = this.mutateProfile(this.crossoverProfile(dBest, dAlt), 'drift', lerp(0.18, 0.05, prog));
      }
      const slots = [
        this._spawnCandidate(`G1 · 그립 R${this.round}`, 'grip', this.battleMeta.gripColors[0], g1Prof, 0.002, 0, true),
        this._spawnCandidate(`G2 · 그립 R${this.round}`, 'grip', this.battleMeta.gripColors[1], g2Prof, 0.002, 0, true),
        this._spawnCandidate(`D1 · 드리프트 R${this.round}`, 'drift', this.battleMeta.driftColors[0], d1Prof, 0.002, 0, true),
        this._spawnCandidate(`D2 · 드리프트 R${this.round}`, 'drift', this.battleMeta.driftColors[1], d2Prof, 0.002, 0, true)
      ];
      return { drivers: slots.map((s) => s.driver), renderEntries: slots.map((s) => s.renderEntry) };
    }

    evaluateRound(drivers) {
      for (let i = 0; i < drivers.length; i++) {
        const d = drivers[i];
        const m = d.getMetrics();
        const prog = clamp(d.phys.totalProgress || 0, 0, 0.99);
        const rawLap = d.phys.bestLap !== null ? d.phys.bestLap : this.maxRoundSimTime + (1 - prog) * 60;
        const score = rawLap + m.wallHits * 3.0 + (d.role === 'drift' && (m.shiftUses < 2 || m.driftTime < 2.0) ? 10.0 : 0);
        if (this.history[d.role]) {
          this.history[d.role].push({
            round: this.round, role: d.role, profile: d.profile, lapTime: d.phys.bestLap,
            rawLap, score, wallHits: m.wallHits, maxSlipDeg: Math.round(m.maxSlipDeg),
            avgSpeedKmh: Number(m.avgSpeedKmh.toFixed(1)), avgDriftSpeed: Number(m.avgDriftSpeed.toFixed(1)),
            shiftUses: m.shiftUses, driftTime: Number(m.driftTime.toFixed(2))
          });
        }
      }
      this.history.grip.sort((a, b) => a.score - b.score);
      this.history.drift.sort((a, b) => a.score - b.score);
    }

    createFinalBattleDrivers() {
      this.phase = 'battle';
      const seeds = this.getInitialSeeds();
      const g1 = this.history.grip[0] ? this.history.grip[0].profile : seeds.grip[0];
      const g2 = this.history.grip[1] ? this.history.grip[1].profile : this.mutateProfile(g1, 'grip', 0.04);
      const d1 = this.history.drift[0] ? this.history.drift[0].profile : seeds.drift[0];
      const d2 = this.history.drift[1] ? this.history.drift[1].profile : this.mutateProfile(d1, 'drift', 0.04);
      const lenM = 1 / Math.max(this.track.totalLength, 100);
      const laneX = Math.min(2.4, Math.max(1.75, this.track.halfWidth - 2.6));
      const slots = [
        this._spawnCandidate('G1 · 그립 에이스', 'grip', this.battleMeta.gripColors[0], g1, 14 * lenM, -laneX, false),
        this._spawnCandidate('G2 · 그립 어택', 'grip', this.battleMeta.gripColors[1], g2, 9 * lenM, laneX, false),
        this._spawnCandidate('D1 · 드리프트 에이스', 'drift', this.battleMeta.driftColors[0], d1, 4 * lenM, -laneX, false),
        this._spawnCandidate('D2 · 드리프트 어택', 'drift', this.battleMeta.driftColors[1], d2, 0, laneX, false)
      ];
      return { drivers: slots.map((s) => s.driver), renderEntries: slots.map((s) => s.renderEntry) };
    }

    getSummary(simSpeed) {
      const gBest = this.history.grip[0] || null;
      const dBest = this.history.drift[0] || null;
      return {
        phase: this.phase, round: this.round, totalRounds: this.totalRounds,
        simSpeed: simSpeed || 1, gripBest: gBest, driftBest: dBest
      };
    }
  }

  class GhostRecorder {
    constructor() {
      this.recording = [];
      this.bestSamples = null;
      this.lastSampleTime = -1;
      this.sampleInterval = 0.05;
      this.externalSamples = null;
      this.externalMeta = null;
      this.ghostSource = 'personal';
      try {
        const saved = typeof localStorage !== 'undefined' && localStorage.getItem('apex_circuit_ghost_source_v1');
        if (saved === 'global') this.ghostSource = 'global';
      } catch (e) {}
    }

    resetCurrentLap() {
      this.recording = [];
      this.lastSampleTime = -1;
    }

    clearAll() {
      this.recording = [];
      this.bestSamples = null;
      this.lastSampleTime = -1;
    }

    clearExternalGhost() {
      this.externalSamples = null;
      this.externalMeta = null;
    }

    setGhostSource(source) {
      const next = source === 'global' ? 'global' : 'personal';
      this.ghostSource = next;
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('apex_circuit_ghost_source_v1', next);
        }
      } catch (e) {}
      return this.ghostSource;
    }

    getGhostSource() {
      return this.ghostSource === 'global' ? 'global' : 'personal';
    }

    hasExternalGhost() {
      return Array.isArray(this.externalSamples) && this.externalSamples.length >= 2;
    }

    getActiveGhostMeta() {
      if (this.ghostSource === 'global' && this.hasExternalGhost() && this.externalMeta) {
        return {
          nickname: this.externalMeta.nickname,
          carId: this.externalMeta.carId,
          lapTime: this.externalMeta.lapTime,
          group: this.externalMeta.group,
          source: 'global_top'
        };
      }
      if (this.bestSamples && this.bestSamples.length >= 2) {
        const last = this.bestSamples[this.bestSamples.length - 1];
        return {
          nickname: '',
          carId: '',
          lapTime: last ? last.t : 0,
          group: 'personal',
          source: 'personal'
        };
      }
      return null;
    }

    exportCompact(maxSamples = 2400) {
      const src = this.recording.length >= 6 ? this.recording : this.bestSamples;
      if (!src || src.length === 0) {
        return { formatVersion: 1, sampleCount: 0, samples: [] };
      }
      const limit = Math.max(2, Math.min(2400, Math.round(Number(maxSamples) || 2400)));

      // Thin ~20Hz recordings down to ~10Hz while preserving t=0 and the finish sample
      let picked = [];
      if (src.length > 12) {
        picked.push(src[0]);
        let lastT = Number(src[0].t) || 0;
        for (let i = 1; i < src.length - 1; i++) {
          const t = Number(src[i].t) || 0;
          if (t - lastT >= 0.095) {
            picked.push(src[i]);
            lastT = t;
          }
        }
        picked.push(src[src.length - 1]);
        if (picked.length < 12) {
          picked = src.slice();
        }
      } else {
        picked = src.slice();
      }

      if (picked.length > limit) {
        const resampled = [];
        const denom = Math.max(1, limit - 1);
        const lastIdx = picked.length - 1;
        for (let i = 0; i < limit; i++) {
          const idx = Math.round((i * lastIdx) / denom);
          resampled.push(picked[idx]);
        }
        picked = resampled;
      }

      const samples = new Array(picked.length * 6);
      let prevTMs = 0;
      for (let i = 0; i < picked.length; i++) {
        const s = picked[i];
        let tMs = i === 0 ? 0 : Math.max(0, Math.round((Number(s.t) || 0) * 1000));
        if (tMs < prevTMs) tMs = prevTMs;
        prevTMs = tMs;
        const base = i * 6;
        samples[base] = tMs;
        samples[base + 1] = Math.round((Number(s.x) || 0) * 100);
        samples[base + 2] = Math.round((Number(s.y) || 0) * 100);
        samples[base + 3] = Math.round((Number(s.z) || 0) * 100);
        samples[base + 4] = Math.round((Number(s.h) || 0) * 1000);
        samples[base + 5] = Math.round((Number(s.st) || 0) * 1000);
      }

      return {
        formatVersion: 1,
        sampleCount: picked.length,
        samples
      };
    }

    loadExternalGhost(compact, meta) {
      if (!compact || typeof compact !== 'object') return false;
      if (compact.formatVersion !== undefined && Number(compact.formatVersion) !== 1) return false;
      const flat = compact.samples;
      if (!Array.isArray(flat) || flat.length < 12 || flat.length % 6 !== 0) return false;

      const count = flat.length / 6;
      const decoded = new Array(count);
      let prevTMs = -1;
      for (let i = 0; i < count; i++) {
        const base = i * 6;
        const tMs = Number(flat[base]);
        const xCm = Number(flat[base + 1]);
        const yCm = Number(flat[base + 2]);
        const zCm = Number(flat[base + 3]);
        const hMrad = Number(flat[base + 4]);
        const stMrad = Number(flat[base + 5]);
        if (
          !Number.isFinite(tMs) ||
          !Number.isFinite(xCm) ||
          !Number.isFinite(yCm) ||
          !Number.isFinite(zCm) ||
          !Number.isFinite(hMrad) ||
          !Number.isFinite(stMrad) ||
          tMs < 0 ||
          tMs < prevTMs
        ) {
          return false;
        }
        prevTMs = tMs;
        decoded[i] = {
          t: tMs / 1000,
          x: xCm / 100,
          y: yCm / 100,
          z: zCm / 100,
          h: hMrad / 1000,
          st: stMrad / 1000
        };
      }

      const m = meta && typeof meta === 'object' ? meta : {};
      const lastT = decoded[decoded.length - 1].t;
      this.externalSamples = decoded;
      this.externalMeta = {
        nickname: typeof m.nickname === 'string' && m.nickname ? m.nickname : 'DRIVER',
        carId: typeof m.carId === 'string' ? m.carId : '',
        lapTime: Number.isFinite(Number(m.lapTime)) && Number(m.lapTime) > 0 ? Number(m.lapTime) : lastT,
        group: typeof m.group === 'string' && m.group ? m.group : 'all',
        source: 'global_top'
      };
      return true;
    }

    record(timeSec, phys) {
      if (!isFinite(timeSec) || timeSec < 0 || !phys) return;
      if (this.recording.length === 0) {
        this.lastSampleTime = timeSec;
        this.recording.push({
          t: 0,
          x: phys.x,
          y: phys.y,
          z: phys.z,
          h: phys.heading,
          st: phys.steerAngle
        });
        return;
      }
      if (timeSec - this.lastSampleTime < this.sampleInterval) return;
      this.lastSampleTime = timeSec;
      if (this.recording.length < 12000) {
        this.recording.push({
          t: timeSec,
          x: phys.x,
          y: phys.y,
          z: phys.z,
          h: phys.heading,
          st: phys.steerAngle
        });
      }
    }

    commitLap(isNewBest) {
      if ((isNewBest || !this.bestSamples) && this.recording.length > 5) {
        this.bestSamples = this.recording.slice();
      }
      this.resetCurrentLap();
    }

    sampleAt(lapTime) {
      const useExternal =
        this.ghostSource === 'global' &&
        this.externalSamples &&
        this.externalSamples.length >= 2;
      const arr = useExternal ? this.externalSamples : this.bestSamples;
      if (!arr || arr.length < 2) return null;
      if (lapTime <= arr[0].t) return arr[0];
      const last = arr[arr.length - 1];
      if (lapTime >= last.t) return last;

      let lo = 0;
      let hi = arr.length - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid].t <= lapTime) lo = mid;
        else hi = mid;
      }
      const a = arr[lo];
      const b = arr[hi];
      const alpha = (lapTime - a.t) / Math.max(b.t - a.t, 1e-4);

      let dh = b.h - a.h;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;

      return {
        x: a.x + (b.x - a.x) * alpha,
        y: a.y + (b.y - a.y) * alpha,
        z: a.z + (b.z - a.z) * alpha,
        h: a.h + dh * alpha,
        st: a.st + (b.st - a.st) * alpha
      };
    }
  }

  function loadBestLapTime(trackId) {
    try {
      const raw = localStorage.getItem(BEST_LAP_KEY);
      const map = raw ? JSON.parse(raw) : {};
      return typeof map[trackId] === 'number' ? map[trackId] : null;
    } catch (e) {
      return null;
    }
  }

  function saveBestLapTime(trackId, timeSec) {
    try {
      const raw = localStorage.getItem(BEST_LAP_KEY);
      const map = raw ? JSON.parse(raw) : {};
      if (typeof map[trackId] !== 'number' || timeSec < map[trackId]) {
        map[trackId] = timeSec;
        localStorage.setItem(BEST_LAP_KEY, JSON.stringify(map));
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  function loadBestSplitTable(trackId) {
    try {
      const raw = localStorage.getItem(BEST_SPLITS_KEY);
      const map = raw ? JSON.parse(raw) : {};
      if (Array.isArray(map[trackId]) && map[trackId].length === 120) {
        return new Float32Array(map[trackId]);
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  function saveBestSplitTable(trackId, splitTable, forceOverwrite) {
    if (!splitTable || splitTable.length !== 120) return false;
    try {
      const raw = localStorage.getItem(BEST_SPLITS_KEY);
      const map = raw ? JSON.parse(raw) : {};
      if (!forceOverwrite && Array.isArray(map[trackId]) && map[trackId].length === 120) {
        return false;
      }
      map[trackId] = Array.from(splitTable, (v) => Math.round((v || 0) * 1000) / 1000);
      localStorage.setItem(BEST_SPLITS_KEY, JSON.stringify(map));
      return true;
    } catch (e) {
      return false;
    }
  }

  function createCustomSimDrivers(track, fallbackCarDef, fallbackTuning, rosterOrCounts) {
    const slotPalette = ['#ef4444', '#38bdf8', '#22c55e', '#f59e0b', '#a855f7', '#ec4899'];
    const styleShortMap = { optimal: '최적', grip: '그립', drift: '드리프트', hybrid: '혼합' };
    let roster = [];

    if (Array.isArray(rosterOrCounts) && rosterOrCounts.length > 0) {
      roster = rosterOrCounts.slice(0, 6);
    } else {
      const c = rosterOrCounts || {};
      const gripN = Math.max(0, Math.min(4, Number(c.grip) || 0));
      const driftN = Math.max(0, Math.min(4, Number(c.drift) || 0));
      const hybridN = Math.max(0, Math.min(4, Number(c.hybrid) || 0));
      const cid = (fallbackCarDef && fallbackCarDef.id) || 'gtr';
      for (let i = 0; i < gripN; i++) roster.push({ carId: cid, styleMode: 'grip', difficulty: 'pro' });
      for (let i = 0; i < driftN; i++) roster.push({ carId: cid, styleMode: 'drift', difficulty: 'pro' });
      for (let i = 0; i < hybridN; i++) roster.push({ carId: cid, styleMode: 'hybrid', difficulty: 'pro' });
      if (roster.length === 0) roster.push({ carId: cid, styleMode: 'optimal', difficulty: 'pro' });
      roster = roster.slice(0, 6);
    }

    const carCounts = Object.create(null);
    roster.forEach((r) => {
      carCounts[r.carId] = (carCounts[r.carId] || 0) + 1;
    });

    const lenM = 1 / Math.max(track.totalLength, 100);
    const laneX = Math.min(2.4, Math.max(1.75, (track.halfWidth || 7) - 2.6));
    const drivers = [];
    const renderEntries = [];

    for (let i = 0; i < roster.length; i++) {
      const entry = roster[i];
      const carDef = (ApexGP.Cars && ApexGP.Cars.get(entry.carId)) || fallbackCarDef;
      const tuning =
        ApexGP.Cars && ApexGP.Cars.getTuning
          ? ApexGP.Cars.getTuning(carDef.id)
          : fallbackTuning || carDef.defaultTuning;
      const reqStyle = ['optimal', 'grip', 'drift', 'hybrid'].includes(entry.styleMode)
        ? entry.styleMode
        : 'optimal';
      const resolvedStyle = reqStyle === 'optimal' ? resolveOptimalStyle(carDef, track) : reqStyle;
      const diffId = RACE_DIFFICULTIES[entry.difficulty] ? entry.difficulty : 'pro';

      const prof = buildRaceProfile(diffId, 0, 1, resolvedStyle);
      const isDupCar = (carCounts[carDef.id] || 0) > 1;
      const color = isDupCar ? slotPalette[i % slotPalette.length] : (carDef.defaultColor || slotPalette[i % slotPalette.length]);

      const lane = roster.length === 1 ? 0 : (i % 2 === 0 ? -laneX : laneX);
      const sOff = track.isPointToPoint
        ? Math.min(0.08, 0.004 + (roster.length - 1 - i) * 6.5 * lenM)
        : ((((roster.length - 1 - i) * 6.5) * lenM) % 1 + 1) % 1;

      const phys = new ApexGP.Physics.CarPhysics(track, carDef, tuning);
      phys.tcsEnabled = resolvedStyle !== 'drift';
      phys.driftLogic = 'torque_vector';
      phys.resetToGrid(sOff, lane);

      const styleTag = styleShortMap[reqStyle] || '최적';
      const label = isDupCar ? `${carDef.name} (${styleTag})` : carDef.name;

      const drv = new AIDriver(label, phys, prof.paceFactor, lane, {
        useDrift: resolvedStyle === 'drift',
        styleMode: resolvedStyle,
        requestedStyle: reqStyle,
        difficultyId: diffId,
        role: resolvedStyle,
        logicId: resolvedStyle === 'grip' ? 'grip_line' : resolvedStyle === 'hybrid' ? 'hybrid_mix' : 'torque_vector',
        color,
        label,
        carName: carDef.name,
        carDrivetrain: carDef.drivetrain,
        profile: prof
      });
      drivers.push(drv);
      renderEntries.push({ carDef, color });
    }

    return { drivers, renderEntries };
  }

  ApexGP.AI = {
    AIDriver,
    StyleBattleOptimizer,
    GhostRecorder,
    RACE_DIFFICULTIES,
    buildRaceProfile,
    buildOptimalRacingLine,
    buildCarSpeedProfile,
    resolveOptimalStyle,
    createCustomSimDrivers,
    loadBestLapTime,
    saveBestLapTime,
    loadBestSplitTable,
    saveBestSplitTable
  };
})();
