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

  // V5.6v Calibrated AI Difficulty Profiles (smooth steering, low-wobble racecraft, ACE 3-stage 2.41G high-angle drift + grip fallback)
  const RACE_DIFFICULTIES = {
    beginner: {
      id: 'beginner',
      label: '초급',
      shortLabel: '초급',
      desc: '여유로운 속도와 조기 제동, 넓은 벽 마진으로 안정적인 완주 중심 주행',
      paceRange: [0.69, 0.74],
      profile: {
        paceFactor: 0.72,
        useOptimalLine: false,
        lineMargin: 1.65,
        apexCut: 0.24,
        entrySwing: 0.08,
        lookBase: 14.5,
        lookSpeedGain: 0.36,
        steerGain: 2.24,
        curvFFGain: 0.45,
        brakeGain: 0.28,
        brakeDecel: 12.2,
        throttleAggro: 0.14,
        maxThrottle: 0.78,
        wallMargin: 2.55,
        edgeMargin: 0.95,
        edgeBrakeGain: 0.85,
        laneRate: 3.0,
        trafficLaneRate: 2.2,
        yawDampGain: 0.28,
        trailBrakeEase: 0.20,
        hiSpdSteerDamp: 0.92,
        steerSmoothRate: 20.0,
        gripSlipLimit: 7.0,
        gripThrottleCut: 0.60,
        counterGain: 3.0,
        adaptiveHairpinDrift: false,
        mistakeMinSec: 4.5,
        mistakeMaxSec: 8.2,
        mistakeDurMin: 0.50,
        mistakeDurMax: 0.95,
        mistakeMag: 0.75,
        overtakeClearance: 3.05,
        defendStrength: 0.0,
        draftHunt: 0.30
      }
    },
    intermediate: {
      id: 'intermediate',
      label: '중급',
      shortLabel: '중급',
      desc: '속도를 적극적으로 활용하는 아웃-인-아웃 레코드라인 (개성 있는 주행과 추월 배틀)',
      paceRange: [0.88, 0.92],
      profile: {
        paceFactor: 0.90,
        useOptimalLine: true,
        lineMargin: 1.05,
        lineBlend: 0.88,
        apexCut: 0.82,
        entrySwing: 0.28,
        lookBase: 11.6,
        lookSpeedGain: 0.29,
        steerGain: 2.52,
        curvFFGain: 0.70,
        brakeGain: 0.37,
        brakeDecel: 16.2,
        throttleAggro: 0.32,
        maxThrottle: 0.93,
        wallMargin: 0.94,
        edgeMargin: -0.55,
        edgeBrakeGain: 0.20,
        laneRate: 4.6,
        trafficLaneRate: 2.9,
        yawDampGain: 0.25,
        trailBrakeEase: 0.14,
        hiSpdSteerDamp: 0.955,
        steerSmoothRate: 23.0,
        gripSlipLimit: 11.0,
        gripThrottleCut: 0.83,
        counterGain: 3.1,
        adaptiveHairpinDrift: false,
        mistakeMinSec: 7.5,
        mistakeMaxSec: 13.5,
        mistakeDurMin: 0.36,
        mistakeDurMax: 0.68,
        mistakeMag: 0.42,
        overtakeClearance: 2.75,
        defendStrength: 0.18,
        draftHunt: 0.65
      }
    },
    pro: {
      id: 'pro',
      label: '고급',
      shortLabel: 'PRO',
      desc: '매끄러운 풀트랙 레코드라인 · 검증된 최적 드리프트/혼합 · 안정적 스마트 추월 및 빗길 대응',
      paceRange: [0.972, 0.992],
      profile: {
        paceFactor: 0.982,
        useOptimalLine: true,
        lineMargin: 0.78,
        lineBlend: 1.00,
        apexCut: 0.96,
        entrySwing: 0.36,
        lookBase: 10.4,
        lookSpeedGain: 0.25,
        steerGain: 2.78,
        curvFFGain: 0.76,
        brakeGain: 0.48,
        brakeDecel: 18.6,
        throttleAggro: 0.46,
        maxThrottle: 1.00,
        wallMargin: 1.02,
        edgeMargin: 0.34,
        edgeBrakeGain: 0.90,
        laneRate: 6.6,
        trafficLaneRate: 3.4,
        yawDampGain: 0.25,
        trailBrakeEase: 0.08,
        hiSpdSteerDamp: 0.978,
        steerSmoothRate: 30.0,
        gripSlipLimit: 12.6,
        gripThrottleCut: 0.90,
        counterGain: 3.15,
        adaptiveHairpinDrift: false,
        hairpinCurvThresh: 0.024,
        hairpinPulse: 0.14,
        hairpinCooldown: 1.25,
        hairpinTargetSlipDeg: 15.0,
        mistakeMinSec: 14.0,
        mistakeMaxSec: 24.0,
        mistakeDurMin: 0.24,
        mistakeDurMax: 0.44,
        mistakeMag: 0.20,
        overtakeClearance: 2.55,
        defendStrength: 0.32,
        draftHunt: 0.95
      }
    },
    ace: {
      id: 'ace',
      label: '에이스',
      shortLabel: 'ACE',
      desc: '코너별 실시간 하이브리드(그립/2.41G 고각 드리프트) · 무실수 한계 제동 · 상황 연동 마진',
      paceRange: [0.990, 0.996],
      profile: {
        paceFactor: 0.993,
        useOptimalLine: true,
        lineMargin: 0.78,
        lineBlend: 1.00,
        apexCut: 0.98,
        entrySwing: 0.37,
        lookBase: 10.5,
        lookSpeedGain: 0.26,
        steerGain: 2.78,
        curvFFGain: 0.76,
        brakeGain: 0.49,
        brakeDecel: 18.6,
        throttleAggro: 0.58,
        maxThrottle: 1.00,
        wallMargin: 1.02,
        edgeMargin: 0.34,
        edgeBrakeGain: 0.92,
        laneRate: 7.2,
        trafficLaneRate: 3.6,
        yawDampGain: 0.25,
        trailBrakeEase: 0.07,
        hiSpdSteerDamp: 0.974,
        steerSmoothRate: 30.0,
        gripSlipLimit: 13.0,
        gripThrottleCut: 0.93,
        counterGain: 3.18,
        adaptiveHairpinDrift: false,
        hairpinCurvThresh: 0.024,
        hairpinPulse: 0.14,
        hairpinCooldown: 1.25,
        hairpinTargetSlipDeg: 15.0,
        mistakeMinSec: 999.0,
        mistakeMaxSec: 999.0,
        mistakeDurMin: 0.0,
        mistakeDurMax: 0.0,
        mistakeMag: 0.0,
        overtakeClearance: 2.52,
        defendStrength: 0.24,
        draftHunt: 1.00
      }
    }
  };

  // Internal driver archetypes (nameplates remain clean; varies braking, apex timing, kerb attack & exit style)
  const AI_ARCHETYPES = [
    {
      id: 'late_braker',
      brakeDecelMult: 1.06,
      brakeGainMult: 1.08,
      trailBrakeMult: 0.85,
      apexShiftIdx: 1,
      lineMarginDelta: 0.04,
      paceDelta: 0.002,
      mistakeMagMult: 1.12,
      laneBiasScale: 1.0
    },
    {
      id: 'smooth_apex',
      brakeDecelMult: 0.98,
      throttleAggroMult: 0.96,
      steerSmoothMult: 1.08,
      apexShiftIdx: 0,
      lineMarginDelta: 0.12,
      paceDelta: 0.007,
      mistakeMagMult: 0.72,
      laneBiasScale: 0.55
    },
    {
      id: 'early_exit',
      throttleAggroMult: 1.12,
      entrySwingDelta: 0.06,
      lookBaseMult: 1.05,
      apexShiftIdx: 1,
      lineMarginDelta: 0.02,
      paceDelta: 0.004,
      mistakeMagMult: 0.95,
      laneBiasScale: 1.0
    },
    {
      id: 'kerb_hunter',
      lineMarginDelta: -0.14,
      edgeMarginDelta: -0.12,
      edgeBrakeMult: 0.82,
      apexShiftIdx: 0,
      paceDelta: 0.006,
      mistakeMagMult: 1.08,
      laneBiasScale: 0.75
    },
    {
      id: 'aggressive_entry',
      steerGainMult: 1.06,
      gripSlipDelta: 1.2,
      gripThrCutDelta: 0.03,
      trailBrakeMult: 1.18,
      apexShiftIdx: -1,
      lineMarginDelta: -0.05,
      paceDelta: 0.003,
      mistakeMagMult: 1.16,
      laneBiasScale: 1.2
    },
    {
      id: 'balanced_pro',
      paceDelta: 0.005,
      apexShiftIdx: 0,
      lineMarginDelta: 0.0,
      mistakeMagMult: 0.68,
      laneBiasScale: 0.85
    }
  ];

  function createSeededRand(seed) {
    let st = (Number(seed) >>> 0) || 2463534242;
    return () => {
      st = (st + 0x6d2b79f5) >>> 0;
      let t = Math.imul(st ^ (st >>> 15), 1 | st);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Style-specific overlays calibrated for zero-wall cleanliness + maximum pace within each discipline
  const STYLE_PROFILE_OVERLAYS = {
    grip: {
      stylePaceMult: 1.0,
      gripSlipLimit: 11.8,
      gripThrottleCut: 0.86
    },
    drift: {
      stylePaceMult: 0.98,
      apexCut: 0.74,
      entrySwing: 0.26,
      steerGain: 3.05,
      curvFFGain: 0.82,
      brakeDecel: 12.8,
      wallMargin: 1.70,
      laneRate: 6.6,
      yawDampGain: 0.10,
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
      steerGain: 3.16,
      curvFFGain: 0.90,
      brakeDecel: 13.4,
      wallMargin: 1.38,
      laneRate: 6.8,
      trafficLaneRate: 3.5,
      yawDampGain: 0.12,
      gripSlipLimit: 11.2,
      gripThrottleCut: 0.84,
      hybridCurvThresh: 0.020,
      driftMinSpeedKmh: 44,
      driftPulse: 0.16,
      driftCooldown: 1.40,
      driftHoldThrottle: 0.89,
      driftTargetSlipDeg: 15.8
    }
  };

  // Hardware braking baseline mirror matching physics.js CAR_BRAKE_PROFILES for accurate per-car braking zones
  const AI_BRAKE_BASE_G = {
    mx5: 1.25,
    gt86: 1.21,
    s2k: 1.23,
    wrx: 1.19,
    avante_n: 1.28,
    rx7: 1.29,
    exige: 1.42,
    boss_v8: 1.28,
    m4: 1.36,
    a45: 1.34,
    gt3: 1.56,
    gtr: 1.46,
    huracan: 1.52,
    hellcat: 1.43,
    ioniq6n: 1.42
  };

  function estimateCarBrakeBaseG(car) {
    if (car && AI_BRAKE_BASE_G[car.id] !== undefined) return AI_BRAKE_BASE_G[car.id];
    const m = (car && car.mass) || 1450;
    const massNorm = clamp((m - 1020) / 1180, 0, 1);
    const grp = car && car.group;
    const grpBonus = grp === 'extreme' ? 0.22 : grp === 'performance' ? 0.10 : 0.0;
    const cpt = car && car.concept;
    const cptBonus = cpt === 'corner' ? 0.07 : cpt === 'straight' ? -0.02 : 0.0;
    return clamp(1.25 - massNorm * 0.07 + grpBonus + cptBonus, 1.18, 1.56);
  }

  function estimateCarMaxBrakeDecel(car, tuning, pCfg) {
    const opts = ApexGP.Cars && ApexGP.Cars.tuningOptions;
    const tireId = (tuning && tuning.tire) || 'stock';
    const tireOpt = (opts && opts.tire && opts.tire[tireId]) || { peakGrip: 1.10 };
    const tirePeak = tireOpt.peakGrip || 1.10;
    const gVeh = (pCfg && pCfg.globalVehicle) || {};
    const brakeMult = gVeh.brakeMult || 1.0;
    const baseG = estimateCarBrakeBaseG(car);
    // Calibrated via multi-track sweep to leverage 3.2v fullBrakeHoldBoost (+26% deep brake force) for late braking
    return baseG * 9.81 * 1.26 * (tirePeak / 1.10) * Math.pow(brakeMult, 0.65);
  }

  // Exact physics.js 3.6v steering envelope estimator (for ramp-compensated feedforward)
  function estimateSteerAngleEnvelope(speedKmh, carDef, holdTime, absSteerCmd, handbrakeBlend) {
    const pCfg = ApexGP.getEffectivePhysicsForCar
      ? ApexGP.getEffectivePhysicsForCar(carDef && carDef.id)
      : (ApexGP.PhysicsConfig || {});
    const stCfg = pCfg.steering || {};
    const concept = carDef && carDef.concept;
    const conceptMaxSteerMult =
      concept === 'corner' ? 1.16 : concept === 'drift' ? 1.08 : concept === 'straight' ? 0.98 : 1.0;
    const cfgLowRad = ((stCfg.maxSteerLowDeg !== undefined ? stCfg.maxSteerLowDeg : 16.9) * Math.PI) / 180;
    const cfgHighRad = ((stCfg.maxSteerHighDeg !== undefined ? stCfg.maxSteerHighDeg : 3.8) * Math.PI) / 180;
    const baseMaxSteerRad =
      lerp(cfgLowRad, cfgHighRad, Math.pow(clamp((speedKmh - 20) / 200, 0, 1), 0.82)) * conceptMaxSteerMult;

    const holdRamp = clamp((holdTime || 0) / 1.40, 0, 1);
    const holdInputScale = lerp(0.45, 1.0, clamp(((absSteerCmd || 0.5) - 0.25) / 0.55, 0, 1));
    const tapGate = clamp((speedKmh - 55) / 75, 0, 1) * (1 - clamp(handbrakeBlend || 0, 0, 1));
    const hiSpdHoldGate = clamp((speedKmh - 55) / 95, 0, 1);
    const fullHoldMult = concept === 'corner' ? 2.80 : 2.45;
    const cornerHardCapRad = (18.0 * Math.PI) / 180;
    const conceptCapRad =
      concept === 'corner'
        ? Math.min(cornerHardCapRad, cfgLowRad * conceptMaxSteerMult * 1.04)
        : cfgLowRad * conceptMaxSteerMult * 0.92;
    const endTargetRad = Math.min(
      conceptCapRad,
      lerp(
        baseMaxSteerRad,
        Math.min(conceptCapRad, baseMaxSteerRad * fullHoldMult),
        hiSpdHoldGate * holdInputScale
      )
    );
    const tapStartFrac = lerp(1.0, 0.32, tapGate);
    const startTargetRad = Math.min(endTargetRad, baseMaxSteerRad * tapStartFrac);
    return Math.min(conceptCapRad, lerp(startTargetRad, endTargetRad, holdRamp));
  }

  function sampleTrackSurfaceGripMult(track, sVal, tireOffGrip) {
    if (!track || typeof track.getSurfaceTypeAt !== 'function') return 1.0;
    const surf = track.getSurfaceTypeAt(sVal);
    if (surf !== 'sand' && surf !== 'gravel') return 1.0;
    const dens = clamp(
      typeof track.getSurfaceDensityAt === 'function' ? track.getSurfaceDensityAt(sVal) : 0.7,
      0.2,
      1.0
    );
    const baseOff = tireOffGrip !== undefined ? tireOffGrip : 0.72;
    const surfMult = surf === 'sand' ? lerp(0.96, 0.74, dens) : lerp(1.0, 0.80, dens);
    const blend = surf === 'sand' ? 0.92 : 0.48;
    return clamp(lerp(1.0, baseOff * surfMult, blend), 0.50, 1.0);
  }

  const _racingLineCache = Object.create(null);
  const _speedProfileCache = Object.create(null);

  // V3.6v: Asymmetric Menger Minimum-Curvature Racing Line Solver (strictly non-folding, lowers peak curvature)
  function buildOptimalRacingLine(track, maxOffMargin, aceLineMode) {
    if (!track || track.isOpenArena || !Array.isArray(track.points) || track.points.length < 16) {
      return null;
    }
    const margin = maxOffMargin !== undefined ? maxOffMargin : 1.40;
    const key = `${track.id}|${margin.toFixed(2)}|m${aceLineMode || 0}`;
    if (_racingLineCache[key]) return _racingLineCache[key];

    const n = track.samples || track.points.length;
    const ds = Math.max(track.ds || 4, 1);
    const isClosed = !track.isPointToPoint;
    const wc = isClosed ? (i) => ((i % n) + n) % n : (i) => Math.max(0, Math.min(n - 1, i));
    const pts = track.points;
    const rights = track.rights;
    const kC = track.curvatures || new Array(n).fill(0);
    const hw = track.halfWidth || 7.0;
    const isDriftLine = aceLineMode === 2 && hw >= 6.0 && hw < 7.0;
    const isMildAsym = aceLineMode === 1 && hw >= 7.0;
    const effOutMargin = isDriftLine ? Math.min(margin, 0.48) : margin;
    const effInMargin = isDriftLine
      ? 0.08
      : isMildAsym
        ? Math.max(0.34, margin - 0.24)
        : margin;
    const maxOff = Math.max(0.8, hw - effOutMargin);
    const inMaxOff = Math.max(0.8, hw - effInMargin);
    const inKNum = isDriftLine ? 0.40 : 0.36;

    // Asymmetric bounds: kC > 0 bends toward -right, so inside is -u (clamped against inner self-intersection) and outside is +u
    const loU = new Float32Array(n);
    const hiU = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const absK = Math.abs(kC[i] || 0);
      const inLim = absK > 0.025 ? Math.min(inMaxOff, Math.max(0.15, inKNum / absK)) : inMaxOff;
      if ((kC[i] || 0) >= 0) {
        loU[i] = -inLim;
        hiU[i] = maxOff;
      } else {
        loU[i] = -maxOff;
        hiU[i] = inLim;
      }
    }

    const u = new Float32Array(n);
    const uNext = new Float32Array(n);
    const X = new Float64Array(n);
    const Z = new Float64Array(n);
    const grad = new Float64Array(n);

    const evalCurvStats = (uArr) => {
      for (let i = 0; i < n; i++) {
        X[i] = pts[i].x + rights[i].x * uArr[i];
        Z[i] = pts[i].z + rights[i].z * uArr[i];
      }
      let sumK2 = 0;
      let maxK = 0;
      let cnt = 0;
      for (let i = 0; i < n; i++) {
        if (!isClosed && (i < 2 || i >= n - 2)) continue;
        const p = wc(i - 2);
        const nx = wc(i + 2);
        const ax = X[i] - X[p];
        const az = Z[i] - Z[p];
        const bx = X[nx] - X[i];
        const bz = Z[nx] - Z[i];
        const la = Math.hypot(ax, az);
        const lb = Math.hypot(bx, bz);
        if (la < 0.2 || lb < 0.2) continue;
        const kk = Math.abs((ax * bz - az * bx) / (la * lb * (la + lb) * 0.5));
        sumK2 += kk * kk;
        if (kk > maxK) maxK = kk;
        cnt++;
      }
      return { rms: Math.sqrt(sumK2 / Math.max(1, cnt)), max: maxK };
    };

    const ctrStats = evalCurvStats(u);

    // Multi-span projected gradient descent on peak-weighted Menger curvature sum(k^2 * (1 + 2800*k^2))
    const stages = [
      { span: Math.max(2, Math.min(8, Math.round(16 / ds))), iters: 90, alpha: 0.45 },
      { span: Math.max(1, Math.min(5, Math.round(10 / ds))), iters: 100, alpha: 0.32 },
      { span: Math.max(1, Math.min(3, Math.round(6 / ds))), iters: 80, alpha: 0.22 }
    ];
    for (let s = 0; s < stages.length; s++) {
      const sp = stages[s].span;
      const iters = stages[s].iters;
      const alpha = stages[s].alpha;
      for (let it = 0; it < iters; it++) {
        for (let i = 0; i < n; i++) {
          X[i] = pts[i].x + rights[i].x * u[i];
          Z[i] = pts[i].z + rights[i].z * u[i];
        }
        grad.fill(0);
        for (let i = 0; i < n; i++) {
          if (!isClosed && (i < sp || i >= n - sp)) continue;
          const p = wc(i - sp);
          const nx = wc(i + sp);
          const ax = X[i] - X[p];
          const az = Z[i] - Z[p];
          const bx = X[nx] - X[i];
          const bz = Z[nx] - Z[i];
          const cx = X[nx] - X[p];
          const cz = Z[nx] - Z[p];
          const la = Math.max(0.5, Math.hypot(ax, az));
          const lb = Math.max(0.5, Math.hypot(bx, bz));
          const lc = Math.max(0.5, Math.hypot(cx, cz));
          const kap = (2.0 * (ax * bz - az * bx)) / (la * lb * lc);
          const wK = kap * (1.0 + Math.min(12.0, kap * kap * 2800.0));
          const inv = 1.0 / Math.max(1.0, lc);
          grad[i] += wK * (rights[i].x * cz - rights[i].z * cx) * inv;
          grad[p] += wK * (-rights[p].x * bz + rights[p].z * bx) * inv;
          grad[nx] += wK * (ax * rights[nx].z - az * rights[nx].x) * inv;
        }
        let maxG = 1e-6;
        for (let i = 0; i < n; i++) {
          const ag = Math.abs(grad[i]);
          if (ag > maxG) maxG = ag;
        }
        const step = ((alpha * maxOff) / Math.max(maxG, 0.05)) * (1.0 - 0.5 * (it / iters));
        for (let i = 0; i < n; i++) {
          if (!isClosed && (i < sp || i >= n - sp)) {
            u[i] *= 0.90;
            continue;
          }
          u[i] = clamp(u[i] - step * grad[i] - ((aceLineMode || 0) > 0 ? 0.0005 : 0.002) * u[i], loU[i], hiU[i]);
        }
        if (it % 4 === 3) {
          for (let i = 0; i < n; i++) {
            if (!isClosed && (i === 0 || i === n - 1)) uNext[i] = u[i];
            else uNext[i] = 0.2 * u[wc(i - 1)] + 0.6 * u[i] + 0.2 * u[wc(i + 1)];
          }
          u.set(uNext);
        }
      }
    }

    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < n; i++) {
        if (!isClosed && (i === 0 || i === n - 1)) uNext[i] = u[i];
        else uNext[i] = 0.2 * u[wc(i - 1)] + 0.6 * u[i] + 0.2 * u[wc(i + 1)];
      }
      u.set(uNext);
    }

    // General non-folding safety damping: if extreme track kinks cause higher peak/RMS curvature than centerline,
    // damp offset locally/globally so every track strictly remains smooth (e.g. tight rally hairpins).
    let solStats = evalCurvStats(u);
    if (solStats.max > ctrStats.max * 1.03 || solStats.rms > ctrStats.rms * 1.01) {
      for (let i = 0; i < n; i++) {
        const ak = Math.max(
          Math.abs(kC[wc(i - 2)] || 0),
          Math.abs(kC[wc(i - 1)] || 0),
          Math.abs(kC[i] || 0),
          Math.abs(kC[wc(i + 1)] || 0),
          Math.abs(kC[wc(i + 2)] || 0)
        );
        if (ak > 0.055) {
          u[i] *= clamp(1.0 - (ak - 0.055) / 0.035, 0, 1);
        }
      }
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < n; i++) {
          if (!isClosed && (i === 0 || i === n - 1)) uNext[i] = u[i];
          else uNext[i] = 0.22 * u[wc(i - 1)] + 0.56 * u[i] + 0.22 * u[wc(i + 1)];
        }
        u.set(uNext);
      }
      solStats = evalCurvStats(u);
      if (solStats.max > ctrStats.max * 1.05 || solStats.rms > ctrStats.rms * 1.02) {
        u.fill(0);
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

  // V5.5v Real-physics 9-track × 15-car sweep winners (405 runs at 120Hz; >= 0.15s faster than grip & <= +1 wall hit)
  const OPTIMAL_STYLE_MAP = {
    apex_gp: {
      exige: 'hybrid',
      ioniq6n: 'hybrid',
      gt3: 'hybrid',
      hellcat: 'adaptive'
    },
    seoul_downtown: {
      gt3: 'hybrid',
      exige: 'hybrid',
      ioniq6n: 'hybrid',
      gtr: 'adaptive'
    },
    coastal_bay: {
      exige: 'hybrid',
      gt3: 'hybrid',
      boss_v8: 'adaptive',
      gtr: 'adaptive',
      hellcat: 'adaptive',
      huracan: 'adaptive'
    },
    alpine_rally: {
      gtr: 'hybrid',
      exige: 'hybrid',
      mx5: 'hybrid',
      ioniq6n: 'adaptive',
      m4: 'hybrid'
    },
    sunset_touge: {
      exige: 'adaptive',
      gt3: 'adaptive',
      hellcat: 'adaptive',
      boss_v8: 'adaptive'
    },
    pibanryeong_downhill: {
      ioniq6n: 'adaptive',
      gtr: 'adaptive',
      a45: 'adaptive'
    }
    // pibanryeong_uphill, seoul_ring, winding_pass: pure 'grip' beat drift/hybrid for every car
  };

  function resolveOptimalMode(carDef, track) {
    if (!carDef || !track) return 'grip';
    const byTrack = OPTIMAL_STYLE_MAP[track.id];
    if (byTrack && byTrack[carDef.id]) return byTrack[carDef.id];
    return 'grip';
  }

  function resolveOptimalStyle(carDef, track) {
    return resolveOptimalMode(carDef, track) === 'hybrid' ? 'hybrid' : 'grip';
  }

  function resolveOptimalAdaptive(carDef, track) {
    return resolveOptimalMode(carDef, track) === 'adaptive';
  }

  // V5.9v Phase A: Universal Smooth High-G Drift-Carve Controller (60FPS/120Hz framerate-independent)
  const ACE_HIGH_ANGLE_DRIFT_CFG = {
    curvTrig: 0.031,
    trigAheadM: 9.8,
    trigAheadSpd: 0.102,
    kickSlipDeg: 43.0,
    maxHbDur: 0.41,
    catchSlipDeg: 52.5,
    catchBand: 7.5,
    hbCooldown: 0.43,
    holdSteerBias: -0.08,
    arcAngleGain: 3.22,
    exitAng: 0.152,
    exitCurv: 0.012,
    effLatG: 24.4,
    brakeDecel: 17.85,
    wallMargin: 0.94,
    lookBase: 13.9,
    lookSpd: 0.175,
    hbThr: 0.98,
    edgeBrkGain: 0.25,
    maxEntryBrake: 1.03,
    maxDriftEntryKmh: 156,
    acePace: 1.022,
    sm1: 36.0,
    sm2: 28.0,
    smCatch: 34.0,
    corrPad: 0.50
  };

  function resolveAceHighAngleDrift(carDef, track) {
    if (!carDef || !track || track.isOpenArena) return false;
    // High-power AWD cars (>=250 HP/t) gain massive net cornering G on tight flat tarmac circuits
    if (carDef.drivetrain !== 'AWD') return false;
    const mass = carDef.mass || 1500;
    const hpPerTon = ((carDef.baseHP || 400) / Math.max(800, mass)) * 1000;
    if (hpPerTon < 285) return false;
    // Pure tarmac flat tight circuits only (exclude mixed-surface rally dirt/sand and steep hillclimbs)
    if (Array.isArray(track.surfaceZones) && track.surfaceZones.length > 0) return false;
    const hw = track.halfWidth || 7.0;
    if (hw < 6.0 || hw >= 7.0) return false;
    const tangents = track.tangents || [];
    for (let i = 0; i < tangents.length; i++) {
      if (Math.abs((tangents[i] && tangents[i].y) || 0) > 0.015) return false;
    }
    const curvs = track.curvatures || [];
    let maxK = 0;
    for (let i = 0; i < curvs.length; i++) {
      const ak = Math.abs(curvs[i] || 0);
      if (ak > maxK) maxK = ak;
    }
    return maxK >= 0.038;
  }

  function getAceDriftConfig(carDef, track) {
    const dt = (carDef && carDef.drivetrain) || 'AWD';
    const mass = (carDef && carDef.mass) || 1500;
    const base = Object.assign({}, ACE_HIGH_ANGLE_DRIFT_CFG);
    if (dt === 'AWD' && mass > 1800) {
      // Heavy EV AWD (IONIQ 6 N 2200kg): massive instant torque -> clean early catch & zero-wall exit drive
      base.curvTrig = 0.032;
      base.trigAheadM = 10.1;
      base.kickSlipDeg = 42.5;
      base.catchSlipDeg = 51.5;
      base.maxHbDur = 0.40;
      base.hbCooldown = 0.48;
      base.holdSteerBias = -0.12;
      base.exitAng = 0.165;
      base.effLatG = 24.4;
      base.brakeDecel = 18.0;
      base.wallMargin = 0.98;
      base.lookBase = 13.4;
      base.edgeBrkGain = 0.28;
      base.acePace = 1.018;
      base.corrPad = 0.52;
    } else if (dt === 'AWD' && mass < 1500) {
      // Agile mid-engine AWD (V10 CORSA 1450kg): crisp turn-in + high apex speed + 190+ km/h exit
      base.curvTrig = 0.032;
      base.kickSlipDeg = 43.0;
      base.catchSlipDeg = 51.6;
      base.maxHbDur = 0.43;
      base.hbCooldown = 0.44;
      base.arcAngleGain = 3.26;
      base.effLatG = 24.5;
      base.brakeDecel = 17.85;
      base.wallMargin = 0.94;
      base.lookBase = 14.1;
      base.acePace = 1.028;
      base.corrPad = 0.53;
    } else {
      // Front-heavy AWD (GT-R R35 1580kg, A45 1530kg): smooth continuous catch on symmetric 0.62 line (wall=0)
      base.curvTrig = 0.031;
      base.trigAheadM = 9.8;
      base.trigAheadSpd = 0.1035;
      base.kickSlipDeg = 44.2;
      base.catchSlipDeg = 53.0;
      base.catchBand = 6.5;
      base.maxHbDur = 0.44;
      base.hbCooldown = 0.50;
      base.holdSteerBias = -0.09;
      base.arcAngleGain = 3.15;
      base.exitAng = 0.148;
      base.exitCurv = 0.0113;
      base.effLatG = 22.9;
      base.brakeDecel = 17.0;
      base.wallMargin = 1.023;
      base.lookBase = 14.0;
      base.lookSpd = 0.1808;
      base.hbThr = 0.977;
      base.edgeBrkGain = 0.244;
      base.acePace = 1.012;
      base.sm1 = 40.0;
      base.sm2 = 30.0;
      base.smCatch = 38.0;
      base.corrPad = 0.76;
    }
    return base;
  }


  // V6.0v Phase B: Warm-Started Online Micro-MPC for Tight-Circuit Extreme AWD ACE
  // Compact quantized 200-bin reference tubes (7 ints/bin: u*100, h*1000, v*10, st*100, thr*100, brk*100, hb*100)
  const ACE_MPC_REFS = {
    'seoul_downtown|huracan': {
      l1: [0,4,50,0,100,0,0,-6,18,127,0,100,0,0,-19,29,168,0,100,0,0,-36,37,197,0,100,0,0,-56,42,218,0,100,0,0,-78,47,242,0,100,0,0,-102,49,265,0,100,0,0,-128,51,286,0,100,0,0,-153,52,300,-9,98,0,0,-181,58,311,0,100,0,0,-210,62,324,-1,99,0,0,-240,61,336,10,96,0,0,-268,56,345,16,57,0,0,-293,44,347,4,75,0,0,-315,30,351,9,78,0,67,-328,10,352,29,31,0,0,-329,-24,351,10,71,0,89,-317,-70,348,-25,82,0,100,-294,-95,344,-52,88,0,100,-269,-57,342,-87,93,0,100,-259,86,339,-83,67,0,100,-277,322,331,-41,41,0,67,-319,585,323,-15,74,0,0,-381,770,316,-26,88,0,0,-456,850,304,-34,97,0,0,-535,823,297,-35,100,0,0,-602,736,294,-28,100,0,0,-623,492,294,13,75,0,0,-556,246,290,19,68,0,0,-430,93,291,-26,97,0,0,-269,-5,300,-60,100,0,0,-104,-28,312,-13,100,0,0,37,-17,317,-22,100,0,0,142,20,322,-23,100,0,0,211,86,330,-27,100,0,0,244,173,338,-35,100,0,0,240,262,345,-2,96,0,0,203,342,351,49,97,0,0,143,359,358,67,100,0,0,64,274,367,53,100,0,0,-29,176,378,47,89,0,0,-107,116,383,53,58,0,0,-159,59,385,0,15,13,0,-189,25,383,-54,18,12,14,-207,21,378,-71,0,68,100,-228,84,368,-56,0,34,100,-268,236,355,19,0,58,100,-324,435,339,-18,7,4,50,-392,645,324,-10,32,0,0,-465,783,308,-42,91,0,0,-514,787,296,-27,97,0,0,-537,675,290,-22,100,0,0,-508,454,285,-30,85,0,0,-424,308,281,-37,57,0,0,-291,153,280,-36,92,0,0,-105,64,289,-18,97,0,0,88,72,304,-64,94,0,0,248,125,318,-22,100,0,0,360,193,323,44,100,0,67,443,256,322,79,57,0,10,511,234,318,87,33,0,56,564,118,310,42,7,17,20,594,-27,301,-7,12,11,100,613,-144,293,28,25,2,100,640,-292,282,-5,27,2,100,664,-420,270,28,60,0,63,645,-427,258,49,14,3,0,571,-429,240,57,72,1,0,445,-305,227,69,77,0,0,263,-191,218,48,92,0,0,56,-87,224,49,100,0,0,-152,-69,242,46,100,0,0,-310,-142,261,38,92,0,0,-413,-244,277,28,90,0,0,-460,-352,289,-28,73,0,0,-464,-401,292,-93,62,0,80,-448,-321,288,-95,88,0,91,-416,-142,291,-78,48,0,0,-393,13,293,-54,44,0,0,-406,76,295,-17,43,7,70,-438,126,288,-14,0,63,100,-483,215,273,-48,0,9,64,-544,353,261,-34,4,45,0,-591,390,249,-30,45,0,0,-594,325,252,-44,86,0,0,-564,238,263,-45,97,0,0,-471,64,276,-62,96,0,0,-306,-6,291,-57,100,0,0,-126,-19,306,-52,100,0,0,73,1,321,-43,100,0,0,260,57,329,-35,100,0,0,413,131,334,-27,100,0,0,535,208,343,-18,100,0,0,619,275,350,-45,99,0,0,676,287,351,-23,92,0,0,705,260,352,7,87,0,0,708,227,354,8,78,0,0,685,190,357,-2,62,0,0,635,151,362,-34,78,0,0,571,131,364,8,63,0,0,507,119,368,37,84,0,0,450,97,375,-1,91,0,0,404,77,381,-1,63,0,75,364,64,378,-44,0,72,0,328,75,370,-12,0,49,0,293,87,365,-28,2,0,0,253,97,362,-27,6,14,67,208,129,355,-65,0,70,0,146,189,345,-89,1,43,0,57,273,338,-76,12,0,0,-68,353,334,-51,2,30,0,-216,415,325,15,0,41,67,-363,472,314,-18,43,0,0,-491,493,311,-37,44,0,0,-583,454,310,-25,64,0,0,-614,254,312,-20,82,0,0,-557,104,316,-22,92,0,0,-443,24,323,-29,97,0,0,-276,-31,331,-50,97,0,0,-73,-12,341,-42,100,0,0,120,43,351,-19,100,0,0,281,108,361,-38,99,0,0,408,175,369,-58,100,0,0,501,242,377,-25,94,0,0,567,311,381,16,77,0,0,605,374,379,76,85,0,0,620,392,375,91,100,0,0,609,372,374,69,51,0,0,567,351,369,79,3,10,0,498,314,359,93,6,38,0,416,213,353,82,3,59,0,344,99,346,82,9,40,33,300,-21,340,66,51,0,33,289,-169,336,28,0,10,0,309,-309,328,-23,46,2,67,353,-456,318,56,66,0,100,417,-645,304,43,49,0,33,483,-798,288,21,70,0,0,533,-795,275,56,69,0,0,553,-705,257,66,19,0,0,536,-527,232,58,7,4,0,455,-305,208,65,35,0,50,319,-136,190,53,78,0,0,137,-59,203,41,100,0,0,-26,-98,218,-73,80,0,7,-158,54,229,-88,89,0,36,-278,262,237,-94,37,13,0,-424,338,243,-73,25,16,0,-573,321,240,-70,65,5,70,-660,186,240,-82,92,0,63,-675,140,244,-84,93,0,0,-645,66,255,-66,100,0,0,-562,-13,267,-25,100,0,0,-430,-53,279,-71,100,0,0,-255,-42,294,-55,74,0,0,-67,28,296,-57,43,0,0,85,118,294,-66,64,0,0,196,207,304,-36,87,0,0,270,290,309,10,64,0,0,309,347,315,-31,80,0,40,308,419,313,-30,73,2,20,270,530,303,-46,0,20,0,206,649,291,-76,83,0,0,100,750,295,-34,63,0,0,-47,818,297,-28,87,0,0,-221,843,308,-38,97,0,0,-401,793,321,-41,97,0,0,-529,664,330,-45,99,0,0,-579,458,337,-59,100,0,0,-548,271,336,-52,100,0,0,-464,182,339,-50,100,0,0,-329,101,345,-47,100,0,0,-153,87,352,-59,100,0,0,11,113,360,-55,100,0,0,159,157,367,-57,100,0,0,286,212,374,-46,100,0,0,380,271,380,-25,100,0,0,445,332,387,-5,100,0,0,480,393,393,9,100,0,0,485,431,396,61,100,0,0,472,403,401,65,98,0,0,444,297,406,73,98,0,0,398,170,410,79,92,0,0,344,83,415,61,90,0,0,299,46,420,36,92,0,0,269,20,426,22,97,0,0,254,-2,432,13,91,0,0,250,-17,438,-1,92,0,0,253,-23,444,-10,95,0,0,260,-22,451,-9,97,0,0,268,-18,457,-5,98,0,0,276,-14,463,-1,99,0,0,284,-11,469,-4,99,0,0,290,-9,475,-65,98,0,0,294,-2,480,-14,89,0,0,295,9,482,8,97,0,0,293,16,485,5,94,0,0,289,17,489,3,90,0,0,284,16,492,4,87,0,0,277,15,496,6,85,0,0],
      l2: [270,19,499,-7,89,0,0,257,31,502,-62,100,0,0,236,46,506,-1,100,0,0,210,61,510,3,96,0,0,182,70,513,14,77,0,20,151,75,514,38,45,0,83,116,67,512,39,90,0,0,84,48,513,64,45,0,0,59,24,513,18,51,0,0,42,7,512,-27,19,0,0,31,2,511,-3,100,0,0,25,0,512,4,50,0,0,21,-2,513,-17,48,0,0,21,-3,512,-41,100,0,0,22,-1,514,-66,56,0,0,21,13,513,-64,0,26,100,14,58,507,-58,0,81,100,-5,153,497,-51,0,49,100,-38,295,485,-15,0,70,100,-85,467,469,6,0,86,0,-144,655,450,4,0,27,0,-211,840,426,10,30,0,0,-292,982,400,-16,100,0,0,-382,1039,376,-66,77,0,0,-472,1009,353,-47,88,0,0,-555,885,336,-68,99,0,0,-611,718,324,-87,99,0,0,-615,424,320,-75,71,0,0,-528,161,317,-58,82,0,0,-363,3,320,-53,79,0,0,-164,-65,324,-49,80,0,0,43,-58,326,-46,98,0,0,239,-3,332,-76,75,0,0,405,78,334,-64,78,0,0,530,165,341,-55,93,0,0,616,243,348,-24,100,0,0,675,270,347,37,79,0,67,705,294,342,57,94,0,0,708,330,343,3,86,0,0,685,371,349,-28,100,0,0,632,414,356,-1,59,3,0,549,457,351,62,0,20,0,445,483,341,48,35,4,0,329,418,338,66,18,0,0,201,300,336,-3,38,0,0,60,248,339,-33,55,0,0,-72,236,340,-62,3,28,0,-193,256,336,-76,0,39,0,-318,300,327,-62,0,64,0,-447,322,310,-36,0,66,0,-542,297,295,-31,0,16,0,-590,204,286,-48,8,34,0,-578,-1,278,-46,29,0,0,-501,-146,276,-23,50,0,0,-373,-319,276,-66,19,11,0,-174,-401,272,-89,33,19,0,40,-332,278,-87,84,0,0,218,-254,288,-59,61,0,0,346,-172,293,-54,44,0,0,427,-79,297,7,69,0,0,470,-11,303,37,35,0,0,488,-1,304,33,5,22,0,498,-24,298,57,0,76,0,518,-81,283,90,0,71,0,559,-163,269,57,0,46,0,604,-177,254,88,0,66,44,612,-100,230,84,3,31,80,573,-122,215,79,50,0,0,488,-64,221,67,81,0,0,348,-34,230,44,73,0,0,162,1,241,61,86,0,0,-67,-8,258,37,96,0,0,-271,-82,277,64,70,0,0,-422,-177,281,50,78,0,0,-520,-280,292,21,70,0,0,-565,-382,293,-25,24,19,0,-574,-459,282,-71,53,0,0,-557,-415,285,-70,67,0,0,-512,-250,289,-75,37,0,82,-461,0,285,-66,55,2,90,-443,301,277,-65,20,9,0,-456,566,272,-66,83,0,0,-499,702,275,-81,89,0,0,-542,667,274,-71,96,0,0,-546,541,273,-60,90,0,0,-520,406,274,-57,100,0,0,-432,196,279,-37,100,0,0,-276,85,290,-57,100,0,0,-96,48,305,-74,100,0,0,91,53,320,-66,100,0,0,264,100,331,-40,100,0,0,404,168,333,-25,100,0,0,507,240,341,-16,100,0,0,579,313,349,-6,100,0,0,619,370,354,5,100,0,0,630,369,355,18,100,0,0,614,333,357,41,100,0,0,567,281,361,38,85,0,0,491,223,367,17,92,0,0,403,183,372,-5,61,0,0,316,165,376,31,86,0,0,236,146,381,64,40,0,0,168,111,382,31,62,0,0,117,67,383,-27,2,0,0,81,37,381,-65,19,0,0,54,38,380,-30,4,1,0,30,57,378,-20,25,1,63,4,94,374,-51,18,5,100,-38,198,366,-48,0,43,63,-104,371,354,-15,0,52,67,-195,578,338,-13,34,0,0,-301,754,330,-18,69,0,0,-409,838,323,-21,82,0,0,-508,824,313,-26,96,0,0,-579,729,306,-22,100,0,0,-589,491,307,-23,100,0,0,-524,313,308,-31,100,0,0,-416,194,312,-43,100,0,0,-266,105,322,-52,100,0,0,-87,92,333,-46,87,0,0,80,126,335,-43,85,0,0,220,185,336,-41,87,0,0,329,256,342,-9,98,0,0,393,321,348,17,86,0,0,430,352,348,64,66,0,0,453,285,350,40,66,0,0,460,139,353,-1,22,0,0,446,34,352,0,41,0,0,431,11,353,-10,10,2,0,421,13,350,-11,11,21,0,410,24,348,0,38,0,63,397,32,346,45,77,0,33,387,1,344,44,11,7,100,392,-93,336,3,0,66,11,414,-188,324,-30,0,39,0,460,-279,310,-26,0,63,80,529,-419,284,12,17,37,40,597,-537,268,64,16,30,0,637,-543,256,26,16,67,0,630,-509,232,77,0,45,0,577,-408,208,65,80,6,0,483,-274,208,68,84,0,0,357,-136,213,57,89,0,0,177,-30,226,45,68,0,0,-24,-58,226,-69,76,0,0,-198,79,237,-67,60,0,0,-329,264,246,-23,94,0,100,-465,397,247,-33,92,0,50,-599,463,253,-38,64,0,0,-671,323,258,-33,66,0,0,-675,205,263,-34,70,0,0,-632,73,269,-35,75,0,0,-528,-50,276,-43,81,0,0,-363,-118,284,-62,65,0,0,-155,-117,290,-72,72,0,0,56,-49,297,-62,45,0,0,238,46,294,-26,51,0,0,381,151,292,-44,59,0,0,478,253,291,-65,24,0,0,534,355,285,-61,76,0,0,547,447,297,-65,93,0,0,513,532,299,-31,28,12,0,446,619,296,-37,69,0,0,337,694,302,-59,74,0,0,186,753,309,-64,68,0,0,14,780,314,-57,69,0,0,-163,742,320,-47,75,0,0,-291,627,327,-39,81,0,0,-341,438,332,-34,86,0,0,-307,270,336,-33,90,0,0,-218,188,336,-33,94,0,0,-84,120,341,-35,97,0,0,80,111,348,-35,99,0,0,240,138,356,-20,100,0,0,383,183,363,-31,100,0,0,501,239,371,-54,100,0,0,585,299,378,-62,100,0,0,635,342,382,-58,100,0,0,662,346,383,-43,100,0,0,666,327,384,-23,100,0,0,640,296,387,0,100,0,0,586,254,392,15,100,0,0,501,221,395,31,100,0,0,392,207,401,37,91,0,0,284,198,408,34,84,0,0,186,172,413,26,83,0,0,94,138,419,18,86,0,0,16,106,425,13,92,0,0,-45,82,430,11,96,0,0,-93,62,437,11,100,0,0,-129,45,443,11,100,0,0,-156,29,449,10,100,0,0,-176,13,456,9,100,0,0,-187,-4,462,7,100,0,0,-190,-20,468,5,100,0,0,-185,-32,474,4,100,0,0,-175,-39,481,2,100,0,0,-161,-40,487,1,100,0,0,-145,-40,492,0,100,0,0,-127,-39,496,-1,100,0,0]
    },
    'seoul_downtown|ioniq6n': {
      l1: [3,-9,50,13,99,0,11,4,18,122,-15,96,0,0,-25,69,157,7,97,0,0,-56,59,183,12,97,0,0,-78,32,206,-12,99,0,0,-98,45,226,-7,87,0,0,-126,69,243,20,97,0,0,-156,54,261,-12,93,0,0,-184,53,277,-10,97,0,0,-214,65,292,22,100,0,0,-243,56,307,46,99,0,0,-263,19,320,12,73,0,0,-268,-19,328,13,28,0,0,-260,-47,331,12,23,28,0,-237,-72,328,-7,0,29,0,-202,-92,320,-5,0,67,0,-158,-102,309,-9,0,76,0,-110,-105,297,-29,17,10,60,-62,-69,292,-43,34,0,55,-37,25,293,-55,63,0,0,-50,122,298,-62,39,0,0,-104,208,300,-69,31,0,0,-194,279,301,-75,38,0,0,-314,323,303,-76,30,0,0,-443,326,303,-75,20,0,0,-551,280,303,-86,19,0,0,-631,210,302,-95,13,9,0,-656,-15,299,-90,16,24,0,-583,-224,298,-40,61,0,0,-443,-310,302,-34,84,0,0,-269,-341,311,-64,89,0,0,-82,-328,322,-67,96,0,0,103,-284,335,-64,88,0,0,262,-226,346,-63,90,0,0,389,-170,356,-53,84,0,0,488,-117,365,-49,94,0,0,559,-70,374,-68,100,0,0,610,-30,382,-72,100,0,0,642,10,387,-35,63,0,100,655,93,384,-27,100,0,50,646,214,385,47,64,0,0,617,324,386,58,36,0,0,567,423,383,25,40,0,0,495,526,378,-40,22,0,0,397,633,374,-94,90,0,0,275,715,376,-62,75,0,0,138,767,378,-4,91,0,13,-27,814,375,45,64,0,100,-196,897,361,25,76,0,25,-356,955,349,-12,100,0,0,-488,925,340,-26,98,0,0,-566,807,333,-25,98,0,0,-581,578,327,-27,89,0,0,-537,430,322,-26,97,0,0,-442,261,320,-31,96,0,0,-277,141,321,-39,93,0,0,-94,123,324,-32,74,0,0,79,150,323,-6,32,0,0,221,204,317,22,44,0,0,329,235,310,76,59,0,0,412,159,313,64,100,0,0,471,1,323,53,60,35,0,513,-103,324,63,0,33,11,564,-162,316,48,0,41,100,622,-260,302,17,0,88,25,670,-338,284,62,0,22,67,669,-318,270,13,17,1,0,612,-317,260,28,43,0,0,487,-232,247,-9,94,0,0,285,-181,234,5,98,0,0,41,-95,228,37,100,0,0,-220,-35,234,76,100,0,0,-427,-67,246,42,96,0,0,-566,-150,258,84,98,0,0,-642,-216,263,-40,94,0,0,-665,-194,265,-45,84,0,42,-640,-154,265,-30,61,0,64,-597,-100,265,-23,44,0,55,-561,-15,263,14,13,40,50,-544,42,251,1,19,20,75,-550,89,245,-21,77,0,100,-579,179,241,-33,41,0,33,-631,282,241,-23,78,0,0,-678,265,247,-4,91,0,0,-676,165,254,-11,92,0,0,-642,67,260,-18,90,0,0,-547,-109,267,-23,87,0,0,-362,-167,274,-24,85,0,0,-143,-150,282,-58,96,0,0,78,-91,294,-49,100,0,0,280,1,306,-30,98,0,0,442,102,318,-33,88,0,0,556,194,327,-43,98,0,0,636,272,334,-25,93,0,0,687,288,336,2,97,0,0,707,263,338,-7,93,0,0,698,231,343,-18,87,0,0,662,192,348,-20,81,0,0,601,154,356,7,93,0,0,532,128,365,20,34,0,0,469,107,369,5,78,0,0,414,90,377,-32,59,0,0,368,82,384,-23,48,7,0,328,83,387,-30,0,16,0,288,93,386,-28,83,2,0,242,109,394,-7,80,0,38,194,123,397,-34,74,0,100,140,165,396,-34,99,0,100,68,265,394,-23,88,0,100,-23,425,389,-8,40,0,50,-133,619,382,35,18,0,0,-251,792,374,-2,80,0,0,-370,899,362,-48,56,0,0,-464,903,346,-4,74,0,0,-528,825,330,-12,95,0,0,-534,585,320,-4,93,0,0,-456,381,310,41,100,0,0,-325,208,301,62,100,0,0,-150,35,301,-11,72,0,0,53,-85,299,-76,49,0,0,232,-118,301,-49,100,0,0,376,-83,311,-12,100,0,0,477,-35,321,-24,100,0,0,533,-6,331,-37,96,0,0,559,8,343,-24,90,0,0,565,22,352,-42,73,0,0,556,49,359,8,21,3,0,537,74,359,-1,0,34,0,505,95,352,-18,0,91,0,460,121,337,4,0,90,0,404,142,320,54,0,92,78,345,118,295,16,0,81,100,294,61,272,30,1,25,0,266,13,265,47,30,6,33,265,-48,263,11,81,0,100,284,-146,259,11,19,6,75,329,-287,251,-32,4,29,0,393,-386,240,3,12,3,0,450,-399,233,7,45,0,0,482,-375,233,44,70,0,0,484,-275,236,71,87,0,0,431,-140,243,74,86,0,0,325,-4,251,24,60,0,0,126,100,249,20,25,0,0,-113,34,236,-18,17,3,0,-314,-44,225,-50,45,0,0,-463,22,227,-76,71,0,0,-557,158,236,-65,21,0,27,-627,173,235,-42,44,0,40,-646,52,234,3,74,0,63,-603,9,233,-9,17,26,0,-512,-26,227,-24,58,0,0,-359,-44,232,-72,99,0,0,-175,-36,245,-53,100,0,0,18,9,259,-64,93,0,0,192,94,271,-64,90,0,0,322,191,282,-60,94,0,0,404,288,292,-48,94,0,0,440,380,302,-28,93,0,0,432,465,309,-4,71,0,0,383,545,314,-37,81,0,0,300,616,318,-65,65,0,0,183,683,322,-44,89,0,0,25,744,325,15,32,0,0,-154,786,317,-25,64,0,0,-336,787,317,-80,60,0,0,-495,723,317,-88,73,0,0,-604,588,319,-88,98,0,0,-646,371,325,-94,80,0,0,-605,171,330,-80,100,0,0,-503,72,337,-87,85,0,0,-352,-8,341,-51,78,0,0,-168,-19,347,-8,99,0,0,25,10,357,-29,100,0,0,203,57,366,-45,100,0,0,352,113,376,-46,100,0,0,468,174,385,-34,100,0,0,557,239,394,-14,100,0,0,619,300,400,6,100,0,0,652,326,401,10,84,0,0,660,321,400,-32,30,0,0,642,313,396,2,62,0,0,593,306,396,39,79,0,0,510,300,400,52,90,0,0,401,288,408,54,98,0,0,269,255,417,65,84,0,0,142,213,425,78,69,0,0,39,167,431,67,79,0,0,-46,118,437,34,95,0,0,-112,64,444,14,73,0,0,-155,13,449,-9,100,0,0,-180,-25,455,-21,100,0,0,-190,-46,460,-24,100,0,0,-187,-52,466,-16,100,0,0,-175,-46,472,-8,100,0,0,-160,-37,478,-3,100,0,0,-143,-28,484,0,100,0,0,-127,-22,489,7,100,0,0,-113,-21,494,13,100,0,0,-100,-22,498,1,100,0,0],
      l2: [-90,-18,502,-5,100,0,0,-84,-6,506,-5,100,0,0,-84,5,510,-4,100,0,0,-89,14,513,3,100,0,0,-98,21,517,26,100,0,0,-109,24,520,-23,100,0,0,-122,26,523,-28,100,0,0,-136,29,526,-6,100,0,0,-151,34,529,17,100,0,0,-167,36,531,54,94,0,0,-182,32,534,-23,71,0,0,-196,25,533,6,0,74,0,-209,17,528,-7,0,66,0,-218,9,522,-23,0,73,0,-224,2,514,-26,0,95,0,-228,-1,503,-41,0,100,83,-230,7,488,-38,0,95,100,-235,42,469,-19,0,99,100,-247,108,451,-21,0,100,100,-269,216,433,-34,0,75,86,-309,381,413,-4,0,80,0,-361,573,395,10,28,14,0,-426,770,381,27,85,0,0,-496,907,365,35,88,0,0,-570,952,345,67,94,0,0,-627,863,322,6,70,0,0,-644,694,285,-33,95,0,0,-603,364,270,4,85,0,0,-460,-17,262,-77,45,0,55,-240,-251,250,-44,50,25,0,-16,-329,254,-55,100,0,0,187,-331,269,-67,77,0,0,364,-271,283,-87,99,0,0,497,-176,297,-55,100,0,0,586,-96,310,-46,94,0,0,645,-34,320,-66,83,0,0,673,19,326,-42,37,0,0,671,80,330,-8,83,0,0,641,129,337,-33,55,0,0,591,156,343,-46,53,0,0,526,181,347,13,52,0,38,451,193,348,33,28,0,33,370,174,344,9,24,47,100,295,144,338,-9,83,0,100,225,130,336,-48,49,0,100,147,185,334,-49,60,0,30,50,283,337,-39,49,0,0,-69,366,338,-3,55,1,78,-205,468,333,-12,36,4,56,-344,572,330,-25,90,0,0,-450,593,335,-82,59,0,0,-505,516,336,-80,95,0,43,-481,344,332,-66,56,0,43,-383,289,321,-78,56,0,0,-221,219,310,-95,97,0,0,23,182,301,-73,100,0,0,257,205,296,-5,93,0,0,436,238,292,2,92,0,0,566,268,288,-3,23,0,0,652,291,276,86,54,0,0,691,273,272,84,86,0,0,677,241,274,88,20,0,27,631,143,270,95,0,2,100,599,-89,262,86,52,8,45,591,-345,263,41,100,0,40,590,-483,260,35,78,0,20,553,-466,252,28,82,0,0,476,-417,244,28,99,0,0,347,-263,236,31,94,0,0,170,-155,232,49,88,0,0,-46,-64,234,57,93,0,0,-294,-47,242,45,73,0,0,-493,-125,248,19,100,0,0,-618,-229,259,25,96,0,0,-689,-298,265,18,88,0,0,-710,-291,266,-10,83,0,0,-682,-266,271,-21,85,0,0,-604,-227,279,-52,64,0,45,-515,-128,277,-74,6,40,64,-465,71,268,-71,24,7,0,-465,273,265,-48,29,0,0,-503,436,258,-42,26,0,0,-564,541,250,-58,47,0,0,-615,515,249,-64,82,0,0,-619,411,253,-85,87,0,0,-592,300,259,-63,96,0,0,-503,112,265,-54,92,0,0,-336,34,273,-59,92,0,0,-150,22,281,-51,89,0,0,35,49,290,-43,99,0,0,208,114,301,-49,100,0,0,340,196,312,-28,100,0,0,424,274,322,-6,100,0,0,470,351,332,4,90,0,0,479,409,339,18,94,0,0,464,403,345,68,100,0,0,436,297,354,25,98,0,0,394,157,363,6,94,0,0,337,82,374,23,71,0,0,296,54,383,34,95,0,0,270,32,393,-11,100,0,0,252,18,404,-63,98,0,0,240,22,414,-57,77,0,0,227,42,421,-34,67,0,0,209,72,426,-14,78,0,100,183,118,425,-26,80,0,71,144,194,424,-28,40,0,0,83,286,422,-17,4,35,0,3,384,414,-38,0,21,0,-85,481,404,-32,6,53,14,-189,597,391,25,26,33,63,-306,736,374,-23,1,33,0,-417,853,354,-62,47,0,0,-504,890,336,-80,95,0,0,-560,839,322,-70,94,0,0,-559,617,311,-49,100,0,0,-476,435,299,-68,100,0,0,-362,307,293,-79,100,0,0,-213,210,292,-65,100,0,0,-53,190,297,-41,100,0,0,76,218,305,-18,98,0,0,171,271,315,-2,93,0,0,226,323,318,53,71,0,0,258,308,321,62,87,0,0,274,179,329,56,97,0,0,270,30,341,21,78,0,0,268,-31,349,-6,30,0,0,278,-43,350,-6,2,23,0,297,-44,346,-8,0,13,56,316,-37,341,2,5,1,11,333,-30,338,13,0,11,0,347,-27,333,-6,0,32,78,357,-16,323,14,0,69,56,364,-17,310,60,44,17,80,383,-93,306,48,88,0,100,426,-267,302,34,29,0,100,491,-501,292,70,36,0,22,559,-697,284,60,48,0,0,601,-744,272,31,76,0,0,611,-711,259,58,100,0,0,593,-570,249,30,100,0,0,523,-367,238,-72,90,0,0,395,-97,231,-54,95,0,0,178,197,234,39,68,0,0,-69,278,237,31,49,0,0,-265,220,242,-21,59,0,0,-403,208,246,-68,0,12,46,-526,284,240,-53,0,21,0,-638,279,235,-63,86,0,60,-698,120,238,-95,55,0,0,-693,-27,242,-81,76,0,0,-645,-215,248,-72,17,0,0,-528,-365,249,-91,24,0,0,-352,-442,252,-75,36,3,0,-130,-411,254,-49,37,4,0,81,-314,259,-46,73,0,0,245,-230,266,-73,31,10,0,364,-139,269,-72,79,0,0,433,-53,279,-63,72,0,0,457,28,287,-65,88,0,60,442,169,289,-13,97,0,55,384,372,291,0,54,0,0,288,534,295,-19,82,0,0,150,657,303,-52,92,0,0,-27,745,313,-48,90,0,0,-226,784,323,-50,91,0,0,-406,743,331,-53,93,0,0,-526,623,337,-50,99,0,0,-572,419,343,-67,96,0,0,-532,233,347,-72,38,0,0,-438,140,347,-68,100,0,0,-299,64,353,-76,100,0,0,-117,48,361,-65,100,0,0,76,72,369,-41,100,0,0,245,114,378,-42,97,0,0,386,162,385,-49,96,0,0,504,217,392,-23,100,0,0,596,276,399,-38,100,0,0,658,315,402,-51,100,0,0,697,318,403,-8,97,0,0,712,312,404,35,70,0,0,699,310,404,72,56,0,0,657,315,404,61,82,0,0,588,318,406,65,77,0,0,487,307,411,84,93,0,0,363,247,420,78,95,0,0,248,175,429,64,92,0,0,159,122,436,39,96,0,0,90,84,444,21,95,0,0,41,57,450,10,93,0,0,4,33,456,2,89,0,0,-23,15,462,-5,88,0,0,-42,7,467,-7,88,0,0,-54,7,472,-6,89,0,0,-63,10,477,-1,92,0,0,-70,13,482,-5,98,0,0,-78,16,487,-10,100,0,0,-86,19,492,2,99,0,0,-95,21,497,-3,93,0,0,-104,23,501,-3,95,0,0]
    }
  };
  ACE_MPC_REFS['seoul_downtown|gtr'] = ACE_MPC_REFS['seoul_downtown|huracan'];

  const ACE_MPC_CANDS = [
    [0.00, 0.00, 0.0, 0],
    [-0.22, 0.00, 0.0, 0],
    [0.22, 0.00, 0.0, 0],
    [-0.50, 0.00, 0.0, 0],
    [0.50, 0.00, 0.0, 0],
    [-0.80, 0.00, 0.0, 1],
    [0.80, 0.00, 0.0, 1],
    [0.00, 0.00, -0.55, 1],
    [0.00, 0.00, 0.35, 1]
  ];

  function resolveAceMpcRef(carDef, track) {
    if (!carDef || !track) return null;
    return ACE_MPC_REFS[track.id + '|' + carDef.id] || null;
  }

  function sampleAceMpcRef(arr, s, out) {
    const B = (arr.length / 7) | 0;
    let ss = s % 1;
    if (ss < 0) ss += 1;
    const f = ss * B;
    const i0 = (Math.floor(f) % B) * 7;
    const i1 = ((Math.floor(f) + 1) % B) * 7;
    const t = f - Math.floor(f);
    out[0] = (arr[i0 + 0] + (arr[i1 + 0] - arr[i0 + 0]) * t) * 0.01;
    out[1] = (arr[i0 + 1] + (arr[i1 + 1] - arr[i0 + 1]) * t) * 0.001;
    out[2] = (arr[i0 + 2] + (arr[i1 + 2] - arr[i0 + 2]) * t) * 0.1;
    out[3] = (arr[i0 + 3] + (arr[i1 + 3] - arr[i0 + 3]) * t) * 0.01;
    out[4] = (arr[i0 + 4] + (arr[i1 + 4] - arr[i0 + 4]) * t) * 0.01;
    out[5] = (arr[i0 + 5] + (arr[i1 + 5] - arr[i0 + 5]) * t) * 0.01;
    out[6] = (arr[i0 + 6] + (arr[i1 + 6] - arr[i0 + 6]) * t) * 0.01;
    return out;
  }

  function aceMpcHeadingErr(p, ti) {
    const fx = Math.sin(p.heading);
    const fz = Math.cos(p.heading);
    return Math.atan2((-fz) * ti.tangent.x + fx * ti.tangent.z, fx * ti.tangent.x + fz * ti.tangent.z);
  }

  function ensureAceMpcScratch(drv, phys) {
    if (drv._aceMpcScratch) return drv._aceMpcScratch;
    if (!ApexGP.Physics || !ApexGP.Physics.CarPhysics) return null;
    const scratch = new ApexGP.Physics.CarPhysics(phys.track, phys.carDef, phys.tuning);
    scratch.isAi = true;
    const primKeys = [];
    for (const k of Object.keys(phys)) {
      const v = phys[k];
      if (v === null || typeof v !== 'object') primKeys.push(k);
    }
    drv._aceMpcScratch = scratch;
    drv._aceMpcPrimKeys = primKeys;
    drv._aceMpcRefOut = new Float64Array(7);
    drv._aceMpcActiveCmd = ACE_MPC_CANDS[0];
    drv._aceMpcTimer = 0;
    return scratch;
  }

  function copyAceMpcState(src, dst, primKeys) {
    for (let i = 0; i < primKeys.length; i++) {
      const k = primKeys[i];
      dst[k] = src[k];
    }
    dst.trackInfo = src.trackInfo;
    if (src.wheels && dst.wheels) {
      Object.assign(dst.wheels.fl, src.wheels.fl);
      Object.assign(dst.wheels.fr, src.wheels.fr);
      Object.assign(dst.wheels.rl, src.wheels.rl);
      Object.assign(dst.wheels.rr, src.wheels.rr);
    }
  }

  function computeAceMpcCtrl(tr, refData, refOut, p, curSt, dt, dSt, dPed, hbMode) {
    const ti = p.trackInfo || tr.query(p.x, p.z, p.splineIndex);
    const sNow = ti.s;
    const arr = (p.lap === 1 && sNow < 0.96) ? refData.l1 : refData.l2;
    sampleAceMpcRef(arr, sNow, refOut);
    const uRef = refOut[0], hRef = refOut[1], vRef = refOut[2], stFf = refOut[3], thrFf = refOut[4], brkFf = refOut[5], hbFf = refOut[6];
    const uNow = ti.signedOffset || 0;
    const hNow = aceMpcHeadingErr(p, ti);
    const spd = Math.hypot(p.vLong, p.vLat);

    const fbSt = stFf + 0.08 * (uRef - uNow) + 0.50 * (hNow - hRef) + dSt;
    const tgtSt = clamp(fbSt, -1, 1);
    const steer = curSt + (tgtSt - curSt) * (1 - Math.exp(-dt * 28.0));

    const vErr = spd - vRef;
    let thr = clamp(thrFf + 0.10, 0, 1);
    let brk = brkFf;
    if (vErr > 0.6) {
      brk = clamp(Math.max(brk, (vErr - 0.6) * 0.10), 0, 1);
      thr = brk > 0.28 ? 0 : Math.max(0, thr - brk * 1.5);
    } else if (vErr < -0.5) {
      thr = clamp(Math.max(thr, 0.99), 0, 1);
      brk = Math.max(0, brk - (-vErr) * 0.20);
    }
    if (dPed > 0) { thr = clamp(thr + dPed, 0, 1); brk = Math.max(0, brk - dPed); }
    else if (dPed < 0) { brk = clamp(brk - dPed, 0, 1); thr = Math.max(0, thr + dPed * 1.5); }

    let hb = (hbFf > 0.42 && Math.abs(hNow) < Math.abs(hRef) + 0.14) ? 1 : 0;
    if (hbMode === 1) hb = 0;
    if (hb) { brk = 0; thr = Math.max(thr, 0.85); }

    return { throttle: thr, brake: brk, steer, handbrake: hb };
  }

  function stepAceMicroMpc(drv, phys, dt, tInfo, refData) {
    const tr = phys.track;
    const scratch = ensureAceMpcScratch(drv, phys);
    if (!scratch) return null;

    const refOut = drv._aceMpcRefOut;
    const sNow = tInfo.s;
    const arr = (phys.lap === 1 && sNow < 0.96) ? refData.l1 : refData.l2;
    sampleAceMpcRef(arr, sNow, refOut);
    const uNow = tInfo.signedOffset || 0;
    const hNow = aceMpcHeadingErr(phys, tInfo);
    const spd = Math.hypot(phys.vLong, phys.vLat);

    // Off-corridor guard: hand back to 5.9v AIDriver if pushed far off-line by traffic/incident
    if (Math.abs(uNow - refOut[0]) > 6.5 || Math.abs(hNow - refOut[1]) > 1.85 || (phys.lap >= 1 && sNow > 0.04 && spd < 3.0)) {
      drv._aceMpcTimer = 0;
      return null;
    }

    const hw = tr.halfWidth || 6.3;
    const wallOff = tr.wallOffset || (hw + 2.1);
    const safeKerb = wallOff - 1.40;
    const dtEval = 1 / 25;
    const H_STEPS = 30;
    const primKeys = drv._aceMpcPrimKeys;

    if (drv._aceMpcTimer <= 0) {
      let bestSc = -1e18;
      let bestC = ACE_MPC_CANDS[0];
      const evalRefOut = new Float64Array(7);
      for (let ci = 0; ci < ACE_MPC_CANDS.length; ci++) {
        const cand = ACE_MPC_CANDS[ci];
        copyAceMpcState(phys, scratch, primKeys);
        const p0 = scratch.totalProgress;
        const w0 = scratch.wallHitCount;
        let curSt = drv.prevSteerCmd || 0;
        let offPen = 0, trackPen = 0, jPen = 0;
        const dSt0 = cand[0], dSt1 = cand[1], dPed = cand[2], hbMode = cand[3];
        for (let k = 0; k < H_STEPS; k++) {
          const isHead = k < 3;
          const ctrl = computeAceMpcCtrl(tr, refData, evalRefOut, scratch, curSt, dtEval, isHead ? dSt0 : dSt1, isHead ? dPed : 0, isHead ? hbMode : 0);
          jPen += Math.abs(ctrl.steer - curSt);
          curSt = ctrl.steer;
          scratch.step(dtEval, ctrl, true);
          const ti2 = scratch.trackInfo;
          const u2 = ti2 ? ti2.signedOffset : 0;
          const absU2 = Math.abs(u2);
          if (absU2 > safeKerb) {
            const exc = absU2 - safeKerb;
            offPen += exc * exc * 65.0;
          }
          const du = u2 - evalRefOut[0];
          const dh = aceMpcHeadingErr(scratch, ti2) - evalRefOut[1];
          trackPen += (du * du * 0.25 + dh * dh * 2.5) * 0.80;
        }
        const dProg = scratch.totalProgress - p0;
        const dWall = scratch.wallHitCount - w0;
        const endSpd = Math.hypot(scratch.vLong, scratch.vLat);
        const sc = dProg * 2250 + endSpd * 0.35 - dWall * 30000 - offPen * 15 - trackPen - jPen * 0.75;
        if (sc > bestSc) { bestSc = sc; bestC = cand; }
      }
      drv._aceMpcActiveCmd = bestC;
      drv._aceMpcTimer = 0.08;
    }
    drv._aceMpcTimer -= dt;

    const ac = drv._aceMpcActiveCmd;
    return computeAceMpcCtrl(tr, refData, refOut, phys, drv.prevSteerCmd || 0, dt, ac[0], ac[2], ac[3]);
  }

  function buildAceHighAngleSpeedProfile(track, carDef, tuning, rl, cfg, allowHighAngleDrift) {
    if (!track || !Array.isArray(track.points) || track.points.length < 4) {
      return (track && track.idealSpeed) || [];
    }
    const car = carDef || { id: 'default', drivetrain: 'AWD', concept: 'balance', mass: 1400, baseHP: 400, baseFrontGrip: 1.05, baseRearGrip: 1.02, baseAeroDownforce: 50 };
    const t = tuning || {};
    const tireId = t.tire || 'stock';
    const ecuId = t.ecu || 'stock';
    const pCfg = ApexGP.getEffectivePhysicsForCar ? ApexGP.getEffectivePhysicsForCar(car.id) : (ApexGP.PhysicsConfig || {});
    const gVeh = pCfg.globalVehicle || {};
    const dtCfg = pCfg.drivetrain || {};
    const cacheKey = [
      'v59ace',
      track.id,
      car.id,
      tireId,
      ecuId,
      allowHighAngleDrift ? 'hyb' : 'grp',
      rl ? 'optL' : 'ctrL',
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
    const hw = track.halfWidth || 7.0;
    const isNarrow = hw < 6.0;

    const opts = ApexGP.Cars && ApexGP.Cars.tuningOptions;
    const tireOpt = (opts && opts.tire && opts.tire[tireId]) || { peakGrip: 1.10, offtrackGrip: 0.72 };
    const ecuOpt = (opts && opts.ecu && opts.ecu[ecuId]) || { powerMult: 1.0 };

    const fg = (car.baseFrontGrip || 1.05) * (gVeh.frontGripMult || 1.0);
    const rg = (car.baseRearGrip || 1.02) * (gVeh.rearGripMult || 1.0);
    const tirePeak = tireOpt.peakGrip || 1.10;
    const tireOffGrip = tireOpt.offtrackGrip !== undefined ? tireOpt.offtrackGrip : 0.72;
    const cfgCornerG = dtCfg.globalCornerGrip !== undefined ? dtCfg.globalCornerGrip : 14.7;
    const widthMargin = clamp((hw - 4.8) / 3.4, 0, 1);
    const dtGripFactor =
      car.drivetrain === 'RR' ? 0.915 : car.drivetrain === 'FF' ? 0.955 : car.drivetrain === 'MR' ? 0.98 : car.drivetrain === 'AWD' ? 0.99 : 0.975;
    const conceptGripFactor =
      car.concept === 'corner' ? 1.015 : car.concept === 'straight' ? 0.895 : car.concept === 'drift' ? 0.96 : 0.995;
    const massGripPenalty = lerp(1.02, 0.95, clamp(((car.mass || 1400) - 1020) / 1180, 0, 1));
    const limitingGrip = Math.min(fg * 0.985, rg * 1.04);

    // Base grip lateral G calibrated to tarmac ceiling; slightly more conservative on narrow touge walls
    const narrowGripScale = isNarrow ? 0.965 : 1.005;
    const gripLatG =
      cfgCornerG * limitingGrip * (tirePeak / 1.10) * dtGripFactor * conceptGripFactor * massGripPenalty * narrowGripScale *
      (rl ? lerp(1.015, 0.985, widthMargin) : lerp(0.92, 0.95, widthMargin));
    const driftLatG = cfg.effLatG * clamp((limitingGrip / 1.06) * (tirePeak / 1.10), 0.84, 1.24);

    const effMass = Math.max(650, (car.mass || 1400) * (gVeh.massMult || 1.0));
    const effHP = (car.baseHP || 400) * (ecuOpt.powerMult || 1.0) * (gVeh.powerMult || 1.0);
    const hpPerTon = (effHP / effMass) * 1000;
    const trackMaxV = track.idealSpeed && track.idealSpeed.length ? Math.max.apply(null, track.idealSpeed) : 74;
    const maxV = Math.min(Math.max(trackMaxV * 1.22, 80), 66.0 + hpPerTon * 0.105);
    const maxAcc = clamp(5.0 + hpPerTon * 0.017, 5.8, 13.0);
    const aeroDf = (car.baseAeroDownforce !== undefined ? car.baseAeroDownforce : 50) / 100;
    const hasSurfaceZones = Array.isArray(track.surfaceZones) && track.surfaceZones.length > 0;
    const sVals = track.sValues;

    const spd = new Float32Array(n);
    const surfMultArr = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const sHere = sVals ? sVals[i] : i / Math.max(1, n - 1);
      surfMultArr[i] = hasSurfaceZones ? sampleTrackSurfaceGripMult(track, sHere, tireOffGrip) : 1.0;
    }

    for (let i = 0; i < n; i++) {
      const gHere = tangents && tangents[i] ? clamp(tangents[i].y || 0, -0.26, 0.26) : 0;
      const ctrFloor = gHere < -0.02 ? 0.90 : 0.72;
      const kRawAbs = Math.abs(smoothCurv[i] || 0);
      const kLoc = rl
        ? Math.max(
            Math.abs(rl.curvSmooth[i]),
            Math.abs(rl.curv[i]) * 0.92,
            Math.abs(rl.curvSmooth[wc(i - 1)]) * 0.86,
            Math.abs(rl.curvSmooth[wc(i + 1)]) * 0.86,
            kRawAbs * ctrFloor
          )
        : Math.max(kRawAbs, 0.0003);
      const effK = Math.max(kLoc, 0.00030);
      // Only blend high-angle 2.41G drift ceiling on dry, flat-grade tight hairpins for non-FF cars
      const flatGradeOk = gHere <= 0.042 && gHere >= -0.045;
      const tarmacOk = surfMultArr[i] >= 0.95;
      const driftBlend =
        allowHighAngleDrift && flatGradeOk && tarmacOk
          ? clamp((Math.max(kRawAbs, kLoc) - cfg.curvTrig * 0.65) / (cfg.curvTrig * 0.55), 0, 1)
          : 0;
      let locLatG = lerp(gripLatG, Math.max(gripLatG, driftLatG), driftBlend) * surfMultArr[i];
      let vEst = Math.sqrt(locLatG / effK);
      // High-speed cornering stability taper: prevent runoff/understeer above 130 km/h on fast sweepers
      if (driftBlend < 0.05 && vEst > 35.0) {
        const hiFrac = clamp((vEst - 35.0) / 28.0, 0, 1);
        locLatG *= lerp(1.0, 0.945, hiFrac);
        vEst = Math.sqrt(locLatG / effK);
      }
      // Steep downhill safety taper on narrow mountain roads
      if (gHere < -0.035 && isNarrow) {
        locLatG *= clamp(1.0 + gHere * 1.4, 0.86, 1.0);
      }
      const aeroBonus = 1.0 + clamp((vEst * vEst) / 4200, 0, 0.30) * (0.28 + aeroDf * 0.92) * (gVeh.aeroMult || 1.0);
      spd[i] = Math.min(maxV, Math.sqrt((locLatG * aeroBonus) / effK));
    }

    const baseBrake = Math.min(estimateCarMaxBrakeDecel(car, t, pCfg) * 1.02, 18.6);
    for (let pass = 0; pass < 6; pass++) {
      for (let i = n - 1; i >= 0; i--) {
        if (!isClosed && i === n - 1) continue;
        const nxt = wc(i + 1);
        const grade = clamp((tangents[i] && tangents[i].y) || 0, -0.26, 0.26);
        const downhillSafety = grade < -0.04 ? 1.0 + grade * 2.2 : 1.0;
        const surfBrk = lerp(1.0, surfMultArr[i], 0.90);
        const effDecel = Math.max(5.8, baseBrake * surfBrk * Math.max(0.70, downhillSafety) + 9.81 * grade);
        const segLen = rl ? rl.ds[i] : dsBase;
        const vAllow = Math.sqrt(spd[nxt] * spd[nxt] + 2.0 * effDecel * segLen);
        if (vAllow < spd[i]) spd[i] = vAllow;
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++) {
        if (!isClosed && i === 0) continue;
        const prv = wc(i - 1);
        const grade = clamp((tangents[i] && tangents[i].y) || 0, -0.26, 0.26);
        const effAcc = Math.max(2.5, maxAcc - 9.81 * grade);
        const segLen = rl ? rl.ds[prv] : dsBase;
        const vAllow = Math.sqrt(spd[prv] * spd[prv] + 2.0 * effAcc * segLen);
        if (vAllow < spd[i]) spd[i] = vAllow;
      }
    }

    _speedProfileCache[cacheKey] = spd;
    return spd;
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
      concept: 'balance',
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
      'v36',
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
    const tireOpt = (opts && opts.tire && opts.tire[tireId]) || { peakGrip: 1.10, offtrackGrip: 0.72 };
    const ecuOpt = (opts && opts.ecu && opts.ecu[ecuId]) || { powerMult: 1.0 };

    const fg = (car.baseFrontGrip || 1.05) * (gVeh.frontGripMult || 1.0);
    const rg = (car.baseRearGrip || 1.02) * (gVeh.rearGripMult || 1.0);
    const tirePeak = tireOpt.peakGrip || 1.10;
    const tireOffGrip = tireOpt.offtrackGrip !== undefined ? tireOpt.offtrackGrip : 0.72;
    const cfgCornerG = dtCfg.globalCornerGrip !== undefined ? dtCfg.globalCornerGrip : 14.7;
    const widthMargin = clamp(((track.halfWidth || 7.0) - 4.8) / 3.4, 0, 1);

    // Calibrated via multi-track 3.6v sweep: clean apex entry + late full-brake hold beats greedy corner-G push
    const dtGripFactor =
      car.drivetrain === 'RR' ? 0.915 : car.drivetrain === 'FF' ? 0.955 : car.drivetrain === 'MR' ? 0.98 : car.drivetrain === 'AWD' ? 0.99 : 0.975;
    const conceptGripFactor =
      car.concept === 'corner' ? 1.015 : car.concept === 'straight' ? 0.895 : car.concept === 'drift' ? 0.96 : 0.995;
    const massGripPenalty = lerp(1.02, 0.95, clamp(((car.mass || 1400) - 1020) / 1180, 0, 1));
    // Front grip dominates turn-in ceiling before plow/understeer
    const limitingGrip = Math.min(fg * 0.985, rg * 1.04);
    let effLatG =
      cfgCornerG *
      limitingGrip *
      (tirePeak / 1.10) *
      dtGripFactor *
      conceptGripFactor *
      massGripPenalty *
      (rl ? lerp(1.015, 0.985, widthMargin) : lerp(0.92, 0.95, widthMargin));
    if (effStyle === 'drift') effLatG *= lerp(0.86, 0.92, widthMargin);
    else if (effStyle === 'hybrid') effLatG *= lerp(0.93, 0.98, widthMargin);

    // Car-hardware & fullBrakeHoldBoost-matched deceleration
    const baseBrake = estimateCarMaxBrakeDecel(car, t, pCfg);

    const effMass = Math.max(650, (car.mass || 1400) * (gVeh.massMult || 1.0));
    const effHP = (car.baseHP || 400) * (ecuOpt.powerMult || 1.0) * (gVeh.powerMult || 1.0);
    const hpPerTon = (effHP / effMass) * 1000;
    const trackMaxV = track.idealSpeed && track.idealSpeed.length ? Math.max.apply(null, track.idealSpeed) : 74;
    const maxV = Math.min(Math.max(trackMaxV * 1.22, 80), 66.0 + hpPerTon * 0.105);
    const maxAcc = clamp(5.0 + hpPerTon * 0.017, 5.8, 13.0);
    const aeroDf = (car.baseAeroDownforce !== undefined ? car.baseAeroDownforce : 50) / 100;
    const hasSurfaceZones = Array.isArray(track.surfaceZones) && track.surfaceZones.length > 0;
    const sVals = track.sValues;

    const spd = new Float32Array(n);
    const surfMultArr = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const sHere = sVals ? sVals[i] : i / Math.max(1, n - 1);
      surfMultArr[i] = hasSurfaceZones ? sampleTrackSurfaceGripMult(track, sHere, tireOffGrip) : 1.0;
    }

    if (rl) {
      for (let i = 0; i < n; i++) {
        const gHere = tangents && tangents[i] ? clamp(tangents[i].y || 0, -0.26, 0.26) : 0;
        const ctrFloor = gHere < -0.02 ? 0.90 : 0.72;
        const kLoc = Math.max(
          Math.abs(rl.curvSmooth[i]),
          Math.abs(rl.curv[i]) * 0.92,
          Math.abs(rl.curvSmooth[wc(i - 1)]) * 0.86,
          Math.abs(rl.curvSmooth[wc(i + 1)]) * 0.86,
          Math.abs(smoothCurv[i] || 0) * ctrFloor
        );
        const effK = Math.max(kLoc, 0.00030);
        const locLatG = effLatG * surfMultArr[i];
        const vEst = Math.sqrt(locLatG / effK);
        // Scale high-speed aero bonus tightly with real car downforce so high-wing cars carry speed without over-pushing low-DF cars
        const aeroBonus = 1.0 + clamp((vEst * vEst) / 4200, 0, 0.30) * (0.28 + aeroDf * 0.92) * (gVeh.aeroMult || 1.0);
        spd[i] = Math.min(maxV, Math.sqrt((locLatG * aeroBonus) / effK));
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
        const locLatG = effLatG * surfMultArr[i];
        const vEst = Math.sqrt(locLatG / effK);
        const aeroBonus = 1.0 + clamp((vEst * vEst) / 5200, 0, 0.22) * (0.28 + aeroDf * 0.82) * (gVeh.aeroMult || 1.0);
        spd[i] = Math.min(maxV, Math.sqrt((locLatG * aeroBonus) / effK));
      }
    }

    // 6 backward grade- & surface-aware braking passes along true racing line arc lengths
    for (let pass = 0; pass < 6; pass++) {
      for (let i = n - 1; i >= 0; i--) {
        if (!isClosed && i === n - 1) continue;
        const nxt = wc(i + 1);
        const grade = clamp(tangents[i].y || 0, -0.26, 0.26);
        const downhillSafety = grade < -0.04 ? 1.0 + grade * 2.0 : 1.0;
        const surfBrk = lerp(1.0, surfMultArr[i], 0.90);
        const effDecel = Math.max(5.8, baseBrake * surfBrk * Math.max(0.72, downhillSafety) + 9.81 * grade);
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

  function buildRaceProfile(difficultyId, slotIndex, rivalCount, styleMode, raceSeed) {
    const diff = RACE_DIFFICULTIES[difficultyId] || RACE_DIFFICULTIES.intermediate;
    const total = Math.max(1, rivalCount || 1);
    const idx = Math.max(0, Number(slotIndex) || 0);
    const t = total > 1 ? clamp(idx / (total - 1), 0, 1) : 0;
    const hi = diff.paceRange[1];
    const lo = diff.paceRange[0];
    const basePace = hi + (lo - hi) * t;
    const hasSeed = raceSeed !== undefined && raceSeed !== null;
    const rngRace = hasSeed ? createSeededRand((Number(raceSeed) >>> 0) ^ 0x9e3779b9) : null;
    const driverSeed = hasSeed
      ? (((Number(raceSeed) >>> 0) * 1664525 + (idx + 1) * 1013904223) >>> 0)
      : ((idx + 1) * 2654435761) >>> 0;
    const rng = hasSeed ? createSeededRand(driverSeed) : null;

    // Shuffle archetypes per race seed so every grid feels fresh and varied
    let archIdx = idx % AI_ARCHETYPES.length;
    if (rngRace) {
      const order = [0, 1, 2, 3, 4, 5];
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rngRace() * (i + 1));
        const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
      }
      archIdx = order[idx % order.length];
    }
    const arch = AI_ARCHETYPES[archIdx];
    const jitter = (amp) => (rng ? (rng() * 2 - 1) * amp : (((idx % 3) - 1) * 0.5) * amp);

    const spread = ((idx % 3) - 1) * 0.02;
    const paceJitAmp =
      diff.id === 'ace' ? 0.006 : diff.id === 'pro' ? 0.012 : diff.id === 'intermediate' ? 0.018 : 0.024;
    const baseLineMargin = diff.profile.lineMargin !== undefined ? diff.profile.lineMargin : 1.05;
    const laneBiasBase = diff.id === 'ace' ? 0.06 : 0.18;
    const base = Object.assign({}, diff.profile, {
      archetypeId: arch.id,
      driverSeed,
      paceFactor: clamp(basePace + (arch.paceDelta || 0) + jitter(paceJitAmp), 0.64, 1.06),
      lineMargin: clamp(
        baseLineMargin +
          (diff.id === 'ace' ? (arch.lineMarginDelta || 0) * 0.4 : (arch.lineMarginDelta || 0)) +
          jitter(diff.id === 'ace' ? 0.03 : diff.id === 'pro' ? 0.06 : 0.12),
        0.56,
        2.00
      ),
      laneBias: jitter(laneBiasBase * (arch.laneBiasScale || 1.0)),
      apexShiftIdx: diff.id === 'ace' ? 0 : (arch.apexShiftIdx || 0),
      apexCut: clamp(diff.profile.apexCut - t * 0.04 + spread + jitter(0.025), 0.20, 0.99),
      entrySwing: clamp(diff.profile.entrySwing - t * 0.03 + (arch.entrySwingDelta || 0) + jitter(0.025), 0.06, 0.42),
      lookBase: (diff.profile.lookBase || 11.2) * (arch.lookBaseMult || 1.0) * (1 + jitter(0.03)),
      steerGain: (diff.profile.steerGain || 2.65) * (arch.steerGainMult || 1.0) * (1 + jitter(0.025)),
      steerSmoothRate: (diff.profile.steerSmoothRate || 25.0) * (arch.steerSmoothMult || 1.0),
      brakeDecel: (diff.profile.brakeDecel || 16.0) * (arch.brakeDecelMult || 1.0) * (1 + jitter(0.03)),
      brakeGain: (diff.profile.brakeGain || 0.36) * (arch.brakeGainMult || 1.0),
      throttleAggro: (diff.profile.throttleAggro || 0.32) * (arch.throttleAggroMult || 1.0) * (1 + jitter(0.04)),
      trailBrakeEase: clamp((diff.profile.trailBrakeEase || 0.12) * (arch.trailBrakeMult || 1.0), 0.04, 0.28),
      edgeMargin: (diff.profile.edgeMargin !== undefined ? diff.profile.edgeMargin : 0.2) + (arch.edgeMarginDelta || 0),
      edgeBrakeGain: (diff.profile.edgeBrakeGain !== undefined ? diff.profile.edgeBrakeGain : 0.5) * (arch.edgeBrakeMult || 1.0),
      gripSlipLimit: (diff.profile.gripSlipLimit || 11.0) + (arch.gripSlipDelta || 0),
      gripThrottleCut: clamp((diff.profile.gripThrottleCut || 0.85) + (arch.gripThrCutDelta || 0), 0.55, 0.96),
      mistakeMag: (diff.profile.mistakeMag !== undefined ? diff.profile.mistakeMag : 0.4) * (arch.mistakeMagMult || 1.0),
      difficultyId: diff.id
    });
    if (styleMode && STYLE_PROFILE_OVERLAYS[styleMode]) {
      const origBrakeDecel = base.brakeDecel || 13.0;
      const origSteerGain = base.steerGain || 2.7;
      const origWallMargin = base.wallMargin;
      const origEdgeMargin = base.edgeMargin;
      const origEdgeBrakeGain = base.edgeBrakeGain;
      const origCurvFF = base.curvFFGain;
      const origPace = base.paceFactor;
      const ov = STYLE_PROFILE_OVERLAYS[styleMode];
      const paceMult = ov.stylePaceMult !== undefined ? ov.stylePaceMult : 1.0;
      Object.assign(base, ov);
      base.paceFactor = clamp(origPace * paceMult, 0.64, 1.08);
      if (diff.id === 'beginner') {
        base.apexCut = Math.min(base.apexCut, 0.34);
        base.wallMargin = Math.max(origWallMargin || 2.55, 2.45);
        base.edgeMargin = Math.max(origEdgeMargin || 0.95, 0.85);
        base.edgeBrakeGain = origEdgeBrakeGain || 0.85;
        base.brakeDecel = Math.min(base.brakeDecel || origBrakeDecel, origBrakeDecel + 0.4);
        base.steerGain = Math.min(base.steerGain || origSteerGain, origSteerGain * 1.08);
        base.curvFFGain = Math.min(origCurvFF || 0.55, 0.72);
        base.useOptimalLine = false;
        base.adaptiveHairpinDrift = false;
      } else if (diff.id === 'intermediate') {
        base.apexCut = Math.min(base.apexCut, 0.84);
        base.wallMargin = origWallMargin !== undefined ? origWallMargin : 0.94;
        base.edgeMargin = origEdgeMargin !== undefined ? origEdgeMargin : -0.55;
        base.edgeBrakeGain = origEdgeBrakeGain !== undefined ? origEdgeBrakeGain : 0.22;
        base.brakeDecel = Math.min(base.brakeDecel || origBrakeDecel, origBrakeDecel + 0.4);
        base.steerGain = Math.min(base.steerGain || origSteerGain, origSteerGain * 1.08);
        base.curvFFGain = origCurvFF !== undefined ? origCurvFF : 0.80;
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
      this.profile = o.profile ? Object.assign({}, o.profile) : null;
      this.soloEval = !!o.soloEval;
      this.archetypeId = (this.profile && this.profile.archetypeId) || 'balanced_pro';

      // Auto-enable sweep-verified adaptive hairpin drift on PRO/ACE when car×track won via 'adaptive'
      if (
        this.profile &&
        (this.difficultyId === 'pro' || this.difficultyId === 'ace') &&
        this.requestedStyle !== 'grip' &&
        this.styleMode === 'grip' &&
        phys &&
        phys.carDef &&
        phys.track &&
        resolveOptimalAdaptive(phys.carDef, phys.track)
      ) {
        this.profile.adaptiveHairpinDrift = true;
        this.profile.hairpinCurvThresh = 0.024;
        this.profile.hairpinPulse = 0.14;
        this.profile.hairpinCooldown = 1.25;
        this.profile.hairpinTargetSlipDeg = 15.0;
      }

      const useOptLine = !!(this.profile && this.profile.useOptimalLine);
      const isAceDiffInit = this.difficultyId === 'ace';
      const trackHalfWInit = (phys && phys.track && phys.track.halfWidth) || 7.0;
      let rawMargin = this.profile && this.profile.lineMargin !== undefined ? this.profile.lineMargin : 0.78;
      // On narrow touge (<6.0m), keep ACE on the safer 0.78m line so wall hits stay 0
      if (isAceDiffInit && trackHalfWInit < 6.0 && rawMargin < 0.78) rawMargin = 0.78;
      // Snap to 3 cached margins (0.62, 0.78, 1.00) so track builds stay instant & zero-lag
      const lineMargin = rawMargin < 0.70 ? 0.62 : rawMargin < 0.92 ? 0.78 : 1.00;
      this.aceHighAngleDrift =
        isAceDiffInit &&
        this.requestedStyle !== 'grip' &&
        !!(phys && phys.carDef && phys.track && resolveAceHighAngleDrift(phys.carDef, phys.track));
      this._aceMpcRef = this.aceHighAngleDrift ? resolveAceMpcRef(phys.carDef, phys.track) : null;
      const carMassInit = (phys && phys.carDef && phys.carDef.mass) || 1500;
      const useTightDriftLine = this.aceHighAngleDrift && (carMassInit < 1500 || carMassInit > 1800);
      const isFlatPureTarmac = !!(phys && phys.track && !(Array.isArray(phys.track.surfaceZones) && phys.track.surfaceZones.length > 0) && (phys.track.tangents || []).every(t => Math.abs((t && t.y) || 0) <= 0.015));
      const aceLineMode = isAceDiffInit ? (useTightDriftLine ? 2 : (isFlatPureTarmac && trackHalfWInit >= 7.0 && trackHalfWInit <= 8.0 ? 1 : 0)) : 0;
      this.racingLine =
        phys && phys.track && useOptLine ? buildOptimalRacingLine(phys.track, lineMargin, aceLineMode) : null;
      this._aceCfg = isAceDiffInit ? getAceDriftConfig(phys && phys.carDef, phys && phys.track) : null;
      this._aceDriftMode = 0;
      this._aceHbTimer = 0;
      this._aceHbCooldown = 0;
      this._aceDriftDir = 0;
      this._aceLastDriftDir = 0;

      if (isAceDiffInit && this.aceHighAngleDrift && phys && phys.track) {
        const cfg = this._aceCfg || ACE_HIGH_ANGLE_DRIFT_CFG;
        this.speedProfile = buildAceHighAngleSpeedProfile(
          phys.track,
          phys.carDef,
          phys.tuning,
          this.racingLine,
          cfg,
          true
        );
        if (this.profile) {
          this.profile.adaptiveHairpinDrift = false;
          this.profile.edgeBrakeGain = cfg.edgeBrkGain;
          this.profile.wallMargin = cfg.wallMargin;
          this.profile.brakeDecel = cfg.brakeDecel;
          this.profile.gripSlipLimit = 22.0;
          this.profile.gripThrottleCut = 0.96;
        }
      } else {
        this.speedProfile =
          phys && phys.track
            ? buildCarSpeedProfile(phys.track, phys.carDef, phys.tuning, this.styleMode, !!this.racingLine)
            : null;
      }

      // Per-driver PRNG & state for smart racecraft + subtle human-like micro-mistakes
      this._rand = createSeededRand((this.profile && this.profile.driverSeed) || 133791);
      this._passSide = 0;
      this._passLockTimer = 0;
      this._defendSide = 0;
      this._wallCorrSmooth = 0;
      this._mistakeType = -1;
      this._mistakeSide = 1;
      this._mistakeTimer = 0;
      this._mistakeDur = 0.4;
      const mMin = (this.profile && this.profile.mistakeMinSec) || 11.5;
      const mMax = (this.profile && this.profile.mistakeMaxSec) || 20.0;
      this._mistakeCooldown = mMin + this._rand() * Math.max(1.0, mMax - mMin);
      this.overtakeCount = 0;
      this._wasBehindId = null;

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
      this.prevSteerCmd = 0;
      this.prevBrakeCmd = 0;
      this.prevThrottleCmd = 0;
      this.carMaxBrake =
        phys && phys.carDef
          ? estimateCarMaxBrakeDecel(
              phys.carDef,
              phys.tuning,
              ApexGP.getEffectivePhysicsForCar
                ? ApexGP.getEffectivePhysicsForCar(phys.carDef.id)
                : (ApexGP.PhysicsConfig || {})
            )
          : 12.5;
      this.tireOffGrip = (() => {
        const opts = ApexGP.Cars && ApexGP.Cars.tuningOptions;
        const tid = (phys && phys.tuning && phys.tuning.tire) || 'stock';
        const to = opts && opts.tire && opts.tire[tid];
        return to && to.offtrackGrip !== undefined ? to.offtrackGrip : 0.72;
      })();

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
      this._aceSampleAhead = mkSample();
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
      const wet = clamp(phys.wetness || 0, 0, 1);
      const hydro = clamp(phys.hydroplane || 0, 0, 1);
      const isProDiff = this.difficultyId === 'pro' || this.difficultyId === 'ace';
      const n = track.samples || (track.points ? track.points.length : 1);
      const ds = Math.max(track.ds || 4, 1);
      const isClosed = !track.isPointToPoint;
      const totalLen = Math.max(track.totalLength || 100, 100);
      const wc = isClosed ? (i) => ((i % n) + n) % n : (i) => Math.max(0, Math.min(n - 1, i));
      const rl = this.racingLine && this.racingLine.u.length === n ? this.racingLine : null;
      const spdProf =
        this.speedProfile && this.speedProfile.length === n ? this.speedProfile : track.idealSpeed;

      const curIdx = typeof tInfo.index === 'number' ? tInfo.index : (phys.splineIndex || 0);
      const advS = (distM) => {
        const raw = tInfo.s + distM / totalLen;
        return track.isPointToPoint ? Math.min(0.998, raw) : ((raw % 1) + 1) % 1;
      };

      const lookMeters = (prof.lookBase || 11.2) + speed * (prof.lookSpeedGain || 0.28);
      const targetSample = track.getPointAtProgress(advS(lookMeters), this._sampleTarget);
      const midSample = track.getPointAtProgress(advS(Math.max(11, lookMeters * 1.42)), this._sampleMid);
      const farSample = track.getPointAtProgress(advS(Math.max(22, lookMeters * 2.20)), this._sampleFar);

      const halfW = track.isOpenArena ? 14 : (track.halfWidth || 7.0);
      const safeMargin = Math.min(prof.wallMargin !== undefined ? prof.wallMargin : 1.45, halfW * 0.42);
      const maxOff = Math.max(0.8, halfW - safeMargin);
      const signedOff = tInfo.signedOffset || 0;

      // 1. Optimal F1 Minimum-Curvature Racing Line (full-track + selective kerb attack)
      const kHereSigned = rl
        ? rl.curvSmooth[curIdx]
        : (track.curvatures && track.curvatures[curIdx]) || tInfo.curvature || 0;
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
        const wetLineScale = 1.0 - wet * 0.14 - hydro * 0.10;
        const lBlend = (prof.lineBlend !== undefined ? prof.lineBlend : 1.0) * wetLineScale;
        const apexShift = prof.apexShiftIdx || 0;
        const uIdx = wc(targetSample.index + apexShift);
        desiredLane = rl.u[uIdx] * lBlend;
      } else {
        const apexSignal = clamp((kNear * 0.65 + kMid * 0.35) * 62.0, -1, 1);
        desiredLane = -apexSignal * (prof.apexCut || 0.5) * maxOff;
        if (Math.abs(kFar) > Math.abs(kNear) * 1.35 && Math.abs(kFar) > 0.0055) {
          desiredLane += Math.sign(kFar) * (prof.entrySwing || 0.15) * maxOff;
        }
      }

      // Personal subtle lane bias on straights & gentle sweepers so cars don't run like identical clones
      const straightFrac = clamp(1.0 - Math.abs(kNear) / 0.018, 0, 1);
      if (prof.laneBias) {
        desiredLane += prof.laneBias * (0.28 + 0.72 * straightFrac);
      }

      // 2. Smart Racecraft: Slipstream hunting, clean side-out overtaking, side-by-side clearance & light inside defense
      if (this._passLockTimer > 0) this._passLockTimer = Math.max(0, this._passLockTimer - dt);
      let trafficThrottleCap = 1.0;
      let trafficBrakeMin = 0.0;
      let inSideBySide = false;
      let racecraftActive = false;

      // v6.2: Disable passive traffic slowdown/detour so trailing AI cars drive flat-out on optimal line
      if (false && !track.isOpenArena && Array.isArray(allCars) && allCars.length > 1) {
        const myS = tInfo.s;
        const passClear = prof.overtakeClearance || 2.65;
        const draftHunt = prof.draftHunt !== undefined ? prof.draftHunt : 0.75;
        const defendStr = prof.defendStrength || 0;
        const myLaneMax = Math.max(0.8, halfW - Math.max(0.75, safeMargin * 0.85));

        let closestAhead = null;
        let closestAheadD = 999;
        let closestAheadOff = 0;
        let closestAheadSpd = 0;
        let closestThreatBehind = null;
        let closestBehindD = 999;
        let sideNudge = 0;

        for (let i = 0; i < allCars.length; i++) {
          const o = allCars[i];
          if (!o || o === phys || !o.trackInfo) continue;
          let dS = o.trackInfo.s - myS;
          if (isClosed) {
            if (dS > 0.5) dS -= 1.0;
            else if (dS < -0.5) dS += 1.0;
          }
          const dLong = dS * totalLen;
          if (dLong > 48 || dLong < -20) continue;

          const oOff = o.trackInfo.signedOffset || 0;
          const dLat = oOff - signedOff;
          const oSpd = Math.hypot(o.vLong || 0, o.vLat || 0);

          if (dLong > -4.4 && dLong < 4.4 && Math.abs(dLat) < 3.4) {
            inSideBySide = true;
            const sep = Math.max(0, 2.55 - Math.abs(dLat));
            if (sep > 0) {
              const pushDir = dLat >= 0 ? -1 : 1;
              sideNudge += pushDir * sep * 0.40;
              racecraftActive = true;
            }
          } else if (dLong >= 4.4 && dLong < closestAheadD) {
            if (Math.abs(dLat) < 4.8 || Math.abs(oOff - desiredLane) < passClear + 0.8) {
              closestAhead = o;
              closestAheadD = dLong;
              closestAheadOff = oOff;
              closestAheadSpd = oSpd;
            }
          } else if (dLong <= -4.4 && dLong > -18.0 && (-dLong) < closestBehindD) {
            if (oSpd > speed + 1.0 && Math.abs(dLat) < 4.2) {
              closestThreatBehind = o;
              closestBehindD = -dLong;
            }
          }
        }

        if (closestAhead) {
          const relClose = speed - closestAheadSpd;
          const wantOvertake =
            closestAheadD < 26.0 &&
            (relClose > -1.2 || closestAheadD < 13.5) &&
            speedKmh > 38;
          const onDraftStraight =
            draftHunt > 0.1 &&
            Math.abs(kHereSigned) < 0.012 &&
            Math.abs(kNear) < 0.014 &&
            speedKmh > 72 &&
            closestAheadD >= 12.0 &&
            closestAheadD <= 45.0;

          if (wantOvertake) {
            const leftRoom = (halfW - 0.85) + closestAheadOff; // space toward -right
            const rightRoom = (halfW - 0.85) - closestAheadOff; // space toward +right
            let side = this._passSide;
            if (this._passLockTimer <= 0 || side === 0) {
              // Prefer inside on upcoming turn if room allows, otherwise whichever side has more space
              const turnInSide = Math.abs(kNear) > 0.008 ? -Math.sign(kNear) : 0;
              if (turnInSide < 0 && leftRoom >= passClear + 0.25) side = -1;
              else if (turnInSide > 0 && rightRoom >= passClear + 0.25) side = 1;
              else side = leftRoom >= rightRoom ? -1 : 1;
              this._passSide = side;
              this._passLockTimer = 1.45;
            } else if ((side < 0 && leftRoom < passClear * 0.62) || (side > 0 && rightRoom < passClear * 0.62)) {
              side = -side;
              this._passSide = side;
              this._passLockTimer = 1.25;
            }
            const passUrg = clamp((26.0 - closestAheadD) / 18.0, 0.18, 0.90);
            const targetPassLane = clamp(closestAheadOff + side * passClear, -myLaneMax, myLaneMax);
            desiredLane = lerp(desiredLane, targetPassLane, passUrg);
            racecraftActive = true;

            // Gentle lift/brake if directly nose-to-tail closing fast (avoids intentional ramming)
            const latClear = Math.abs(closestAheadOff - signedOff);
            if (closestAheadD < 8.6 && latClear < 1.95 && relClose > 1.2) {
              trafficThrottleCap = Math.min(trafficThrottleCap, clamp(0.45 - (8.6 - closestAheadD) * 0.08, 0.0, 0.45));
              if (relClose > 3.5 && closestAheadD < 7.2) {
                trafficBrakeMin = Math.max(trafficBrakeMin, clamp((relClose - 3.5) * 0.08, 0.0, 0.42));
              }
            }
          } else if (onDraftStraight && Math.abs(closestAheadOff) < myLaneMax - 0.35) {
            // Hunt slipstream directly behind the car ahead before pulling out to overtake!
            const draftBlend = clamp((45.0 - closestAheadD) / 26.0, 0.14, 0.62) * draftHunt;
            desiredLane = lerp(desiredLane, closestAheadOff, draftBlend);
            racecraftActive = true;
          }
        } else if (this._passLockTimer <= 0) {
          this._passSide = 0;
        }

        if (closestThreatBehind && !closestAhead && !inSideBySide && defendStr > 0.05) {
          // Light single-move inside defense before corner entry (never weaves, respects corridor)
          if (Math.abs(kNear) > 0.005 || Math.abs(kMid) > 0.008) {
            const insideDir = -Math.sign(Math.abs(kNear) > 0.005 ? kNear : kMid);
            const defendTarget = clamp(desiredLane + insideDir * defendStr * 0.90, -myLaneMax, myLaneMax);
            desiredLane = lerp(desiredLane, defendTarget, 0.28);
            racecraftActive = true;
          }
        }

        if (sideNudge !== 0) {
          desiredLane = clamp(desiredLane + sideNudge, -myLaneMax, myLaneMax);
        }
      }

      // 3. Human-like subtle micro-mistakes (rare & light on PRO, more visible on Intermediate/Beginner)
      let mistakeLaneOff = 0;
      let mistakeBrakeMult = 1.0;
      let mistakeThrMult = 1.0;
      let mistakeSteerOff = 0;
      const safeForMistake =
        !track.isOpenArena &&
        !this.soloEval &&
        wet < 0.70 &&
        speedKmh > 65 &&
        !inSideBySide &&
        !racecraftActive &&
        Math.abs(signedOff) < halfW - 1.95;

      if (this._mistakeTimer > 0) {
        this._mistakeTimer = Math.max(0, this._mistakeTimer - dt);
        const prog = 1.0 - this._mistakeTimer / Math.max(0.15, this._mistakeDur);
        const env = Math.sin(clamp(prog, 0, 1) * Math.PI);
        const mag = prof.mistakeMag !== undefined ? prof.mistakeMag : 0.42;
        if (this._mistakeType === 0) {
          // Slight apex miss / mild wide run
          mistakeLaneOff = this._mistakeSide * env * 0.95 * mag;
        } else if (this._mistakeType === 1) {
          // Late-brake micro-lockup
          mistakeBrakeMult = 1.0 - env * 0.18 * mag;
          mistakeLaneOff = this._mistakeSide * env * 0.55 * mag;
        } else {
          // Brief exit throttle dip & tiny steering correction
          mistakeThrMult = 1.0 - env * 0.16 * mag;
          mistakeSteerOff = this._mistakeSide * env * 0.045 * mag;
        }
        if (Math.abs(signedOff) > halfW - 1.45) {
          this._mistakeTimer = 0;
          mistakeLaneOff = 0;
        }
      } else {
        this._mistakeCooldown -= dt;
        if (this._mistakeCooldown <= 0) {
          const mMin = prof.mistakeMinSec || 11.5;
          const mMax = prof.mistakeMaxSec || 20.0;
          this._mistakeCooldown = mMin + this._rand() * Math.max(1.0, mMax - mMin);
          if (safeForMistake && Math.abs(kNear) > 0.008) {
            this._mistakeType = Math.floor(this._rand() * 3);
            this._mistakeSide = Math.sign(kNear) || (this._rand() < 0.5 ? -1 : 1);
            const dMin = prof.mistakeDurMin || 0.26;
            const dMax = prof.mistakeDurMax || 0.48;
            this._mistakeDur = dMin + this._rand() * Math.max(0.08, dMax - dMin);
            this._mistakeTimer = this._mistakeDur;
          }
        }
      }

      const sinH = Math.sin(phys.heading);
      const cosH = Math.cos(phys.heading);
      const rightX = -cosH;
      const rightZ = sinH;

      desiredLane = clamp(desiredLane + mistakeLaneOff, -maxOff, maxOff);
      const effLaneRate =
        (racecraftActive || inSideBySide) && prof.trafficLaneRate
          ? prof.trafficLaneRate
          : (prof.laneRate || 5.2);
      this.laneOffset += (desiredLane - this.laneOffset) * Math.min(1, dt * effLaneRate);

      // 4. Predictive Lateral Corridor & Outer-Edge Guard (0.46s lookahead, widened slightly in rain)
      const rVec = tInfo.right || { x: rightX, z: rightZ };
      const vWorldX = phys.vLong * sinH + phys.vLat * rightX;
      const vWorldZ = phys.vLong * cosH + phys.vLat * rightZ;
      const latVelToTrack = vWorldX * rVec.x + vWorldZ * rVec.z;
      const predSignedOff = signedOff + latVelToTrack * 0.46;
      const isAceDiffNow = this.difficultyId === 'ace';
      const aceTrafficPad = isAceDiffNow && (inSideBySide || racecraftActive) ? 0.42 : 0;
      const aceNarrowPad = isAceDiffNow && halfW < 6.0 ? 0.18 : 0;
      const wetCorridorPad = wet * (isAceDiffNow ? 0.48 : 0.35) + hydro * 0.35;
      const baseCorridorPad = isAceDiffNow ? (rl ? (this.aceHighAngleDrift && this._aceCfg && this._aceCfg.corrPad !== undefined ? this._aceCfg.corrPad : 0.76) : safeMargin * 0.55) : (rl ? 0.80 : safeMargin * 0.55);
      const corridorLimit = halfW - (baseCorridorPad + aceTrafficPad + aceNarrowPad + wetCorridorPad);
      let rawWallCorr = 0;
      if (!track.isOpenArena && Math.abs(predSignedOff) > corridorLimit) {
        const excess = Math.abs(predSignedOff) - corridorLimit;
        rawWallCorr = -Math.sign(predSignedOff) * clamp(excess / 1.75, 0, 1.0);
      }
      const wcRate = Math.abs(rawWallCorr) > Math.abs(this._wallCorrSmooth || 0) ? 14.0 : 8.5;
      this._wallCorrSmooth = (this._wallCorrSmooth || 0) + (rawWallCorr - (this._wallCorrSmooth || 0)) * Math.min(1, dt * wcRate);
      const wallCorridorCorr = this._wallCorrSmooth;

      // Compute outer-edge excursion excess so cars lift/brake BEFORE running wide onto low-grip grass
      const aceEdgeBase = isAceDiffNow
        ? (halfW < 6.0 ? 0.48 : 0.34) + (inSideBySide || racecraftActive ? 0.38 : 0)
        : (prof.edgeMargin !== undefined ? prof.edgeMargin : 0.35);
      const edgeMargin = aceEdgeBase + wet * (isAceDiffNow ? 0.55 : 0.48) + hydro * 0.50;
      const edgeLimit = halfW - edgeMargin;
      const predEdgeExcess = !track.isOpenArena ? Math.max(0, Math.abs(predSignedOff) - edgeLimit) : 0;
      const curEdgeExcess = !track.isOpenArena ? Math.max(0, Math.abs(signedOff) - edgeLimit) : 0;
      const headingOutward = Math.sign(signedOff || predSignedOff) * latVelToTrack > 0.25;
      const edgeDanger = !track.isOpenArena && (headingOutward || curEdgeExcess > 0.2)
        ? Math.max(predEdgeExcess, curEdgeExcess * 0.85)
        : 0;

      // 4. Target Aiming + 3.6v Ramp-Compensated Curvature Feedforward + Slip Stabilization + Yaw Damping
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

      const kHere = Math.abs(kHereSigned);
      const apexCurv = Math.max(kHere, Math.abs(kNear), Math.abs(kMid));
      const proAdaptiveHairpin =
        !isDriftStyle &&
        !isHybrid &&
        !!prof.adaptiveHairpinDrift &&
        apexCurv >= (prof.hairpinCurvThresh || 0.042);

      // Smooth 3.6v steering-hold-ramp feedforward using measured L_eff = 2.66 + usGrad*v^2.
      // Floors holdTime (0.42s) and uses fixed 0.60 ref input so zero-crossings NEVER trigger a 1-frame curvFF spike!
      const kBlendFF = kHereSigned * 0.55 + kNear * 0.45;
      const dtName = phys.carDef && phys.carDef.drivetrain;
      const concept = phys.carDef && phys.carDef.concept;
      const usGrad =
        dtName === 'RR' || concept === 'straight'
          ? 0.00090
          : dtName === 'AWD'
            ? 0.00038
            : 0.00052;
      const reqWheelRad = kBlendFF * (2.66 + Math.min(4.8, usGrad * speed * speed));
      const envRad = estimateSteerAngleEnvelope(
        speedKmh,
        phys.carDef,
        Math.max(0.42, phys.steerHoldTime || 0),
        0.60,
        phys.handbrakeBlend || 0
      );
      const ffGain = prof.curvFFGain !== undefined ? prof.curvFFGain : 0.65;
      const curvFF = clamp((-reqWheelRad / Math.max(0.055, envRad)) * ffGain, -0.72, 0.72);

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

      const yawDamp = clamp((phys.yawRate || 0) * (prof.yawDampGain || 0.24), -0.42, 0.42);
      const hiSpdGainScale = speedKmh > 135 ? lerp(1.0, 0.88, clamp((speedKmh - 135) / 110, 0, 1)) : 1.0;
      let rawSteer = clamp(
        angleErr * (prof.steerGain || 2.65) * hiSpdGainScale + curvFF + yawDamp + counterTerm + wallCorridorCorr * 0.90 + mistakeSteerOff,
        -1,
        1
      );
      if (!isDriftStyle) {
        const hiSpdFrac = clamp((speedKmh - 150) / 120, 0, 1);
        const hiDamp = prof.hiSpdSteerDamp !== undefined ? prof.hiSpdSteerDamp : 0.97;
        rawSteer *= 1 - (1 - hiDamp) * hiSpdFrac;
      }

      // Continuous low-lag steering filter (no step jump) prevents 60Hz/120Hz micro-reversals across all drivetrains
      const urgentBlend = Math.max(
        clamp((Math.abs(wallCorridorCorr) - 0.15) / 0.45, 0, 1),
        clamp((absSlipNow - 7.5) / 4.5, 0, 1)
      );
      const smRate = lerp(prof.steerSmoothRate || 24.0, 42.0, urgentBlend);
      let steer = this.prevSteerCmd + (rawSteer - this.prevSteerCmd) * Math.min(1, dt * smRate);

      // Anti-reset deadband latch on steady gentle curves (keeps 3.6v holdRamp engaged without snapping)
      if (
        !isDriftStyle &&
        speedKmh > 100 &&
        Math.abs(curvFF) > 0.06 &&
        Math.sign(steer) === Math.sign(curvFF) &&
        Math.abs(steer) < 0.055 &&
        Math.abs(wallCorridorCorr) < 0.05
      ) {
        steer = Math.sign(curvFF) * 0.055;
      }
      steer = clamp(steer, -1, 1);

      const wallHitsNow = phys.wallHitCount || 0;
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
        this._aceDriftMode = 0;
        this._aceHbTimer = 0;
        this._aceHbCooldown = 0.8;
        this.prevSteerCmd = 0;
        this.prevBrakeCmd = 0;
        this.prevThrottleCmd = 0.7;
        return { throttle: 0.7, brake: 0, steer: 0, handbrake: 0 };
      }

      // 5. Continuous Forward Braking Scan along True Racing Line Speed Profile (up to 265m, curvature-aware rain scaling)
      const basePace = prof.paceFactor || this.paceFactor;
      const wetDrop = wet * (isProDiff ? 0.115 : 0.135);
      const scanMaxM = clamp((speed * speed) / (9.5 - wet * 2.0) + 36, 58, 265);
      const stepM = Math.max(ds * 1.25, 4.5);
      const wetHere = wet > 0.01 ? clamp(Math.abs(kHereSigned) / 0.009, 0.08, 1.0) : 0;
      const curWetMult = Math.max(0.78, 1.0 - wetDrop * wetHere - hydro * 0.10);
      const rawCurSpd = spdProf[curIdx] || 40;
      // ACE speed-adaptive pace: push +1.6% in low/med corners (<115 km/h), taper to 0.996 in fast sweepers (>155 km/h) so tires stay 100% on tarmac
      const surfGripCur = Array.isArray(track.surfaceZones) && track.surfaceZones.length > 0
        ? sampleTrackSurfaceGripMult(track, tInfo.s, this.tireOffGrip)
        : 1.0;
      const aceSpdPace = (rawV) => {
        if (!isAceDiffNow) return basePace;
        if (this.aceHighAngleDrift) return wet > 0.20 ? 0.82 : ((this._aceCfg && this._aceCfg.acePace) || 1.018);
        if (surfGripCur < 0.94) return basePace * 0.996;
        const hiT = clamp((rawV - 24.0) / 14.0, 0, 1);
        const isHybOrDrift = isHybrid || isDriftStyle;
        const lowBoost = isHybOrDrift ? 1.000 : (halfW < 6.0 ? 1.013 : 1.007);
        const hiCap = isHybOrDrift ? 0.995 : (halfW < 6.0 ? 1.001 : 0.995);
        return basePace * lerp(lowBoost, hiCap, hiT);
      };
      let minCornerSpd = rawCurSpd * aceSpdPace(rawCurSpd) * curWetMult;
      let maxReqDecel = 0;

      for (let distM = stepM; distM <= scanMaxM; distM += stepM) {
        const idxS = wc(curIdx + Math.round(distM / ds));
        let wMultS = 1.0;
        if (wet > 0.01) {
          const kS = rl
            ? Math.abs(rl.curvSmooth[idxS] || 0)
            : Math.abs((track.curvatures && track.curvatures[idxS]) || 0);
          wMultS = Math.max(0.78, 1.0 - wetDrop * clamp(kS / 0.009, 0.08, 1.0) - hydro * 0.10);
        }
        const rawVTgt = spdProf[idxS] || 40;
        const vTgt = rawVTgt * aceSpdPace(rawVTgt) * wMultS;
        if (distM <= lookMeters * 1.15 && vTgt < minCornerSpd) {
          minCornerSpd = vTgt;
        }
        if (speed > vTgt) {
          const req = (speed * speed - vTgt * vTgt) / (2 * Math.max(3.5, distM - 2.4));
          if (req > maxReqDecel) maxReqDecel = req;
        }
      }

      const surfBrkMult = Array.isArray(track.surfaceZones) && track.surfaceZones.length > 0
        ? lerp(1.0, sampleTrackSurfaceGripMult(track, tInfo.s, this.tireOffGrip), 0.80)
        : 1.0;
      const wetBrakeMult = Math.max(0.56, 1.0 - wet * 0.24 - hydro * 0.18);
      const gradeNow = tInfo && tInfo.tangent ? clamp(tInfo.tangent.y || 0, -0.26, 0.26) : 0;
      const profBrkScale = clamp((prof.brakeDecel || 16.0) / 18.2, 0.62, 1.08);
      const brakeCap = Math.max(5.5, this.carMaxBrake * profBrkScale * surfBrkMult * wetBrakeMult + 9.81 * gradeNow);
      const brakeDemand = maxReqDecel / brakeCap;
      const trailScale = 1.0 - Math.abs(steer) * (prof.trailBrakeEase !== undefined ? prof.trailBrakeEase : 0.10);
      const speedErr = minCornerSpd - speed;

      // Smooth continuous throttle/brake transition (ACE brakes later & sharper with zero pumping)
      let rawBrake = 0;
      const errBrake = speedErr < -0.5 ? (-speedErr - 0.5) * (prof.brakeGain || 0.36) : 0;
      const brkTrig = 0.74;
      const brkSlope = isAceDiffNow ? 2.75 : 2.55;
      const decelBrake = brakeDemand > brkTrig ? (brakeDemand - brkTrig) * brkSlope : 0;
      rawBrake = clamp(Math.max(errBrake, decelBrake) * trailScale * mistakeBrakeMult, 0, 1.0);
      if (trafficBrakeMin > rawBrake) rawBrake = trafficBrakeMin;

      // Predictive outer-edge rescue: lift/brake smoothly before leaving asphalt & hitting outer barrier
      // while allowing brief kerb kisses without killing exit drive!
      const edgeBrkGain = (prof.edgeBrakeGain !== undefined ? prof.edgeBrakeGain : 0.65) + wet * 0.35;
      let edgeThrScale = 1.0;
      if (edgeDanger > 0.12 && headingOutward && speedKmh > 45) {
        const dFrac = clamp((edgeDanger - 0.12) / 2.4, 0, 1);
        edgeThrScale = lerp(1.0, 0.20, dFrac);
        if (edgeDanger > 0.48 && edgeBrkGain > 0) {
          rawBrake = Math.max(rawBrake, clamp(((edgeDanger - 0.48) / 1.85) * edgeBrkGain, 0, 0.92));
        }
      }

      // Hold strong brakes cleanly in heavy braking zones so physics.js unlocks +26% fullBrakeHoldBoost
      if (this.prevBrakeCmd > 0.65 && brakeDemand > 0.64) {
        rawBrake = Math.max(rawBrake, 0.76);
      }

      // Smooth fade from full throttle -> lift -> brake (ACE gets higher apex drive & faster exit pickup)
      let rawThrottle;
      if (rawBrake > 0.02) {
        rawThrottle = clamp((0.28 - rawBrake) / 0.26, 0, 0.55) * clamp(0.85 + speedErr * 0.16, 0, 1);
      } else {
        const aceGripDrive = isAceDiffNow && !isHybrid && !isDriftStyle && surfGripCur >= 0.94 && absSlipNow < 8.0 && Math.abs(steer) < 0.72;
        const baseThr = aceGripDrive ? 0.96 : 0.92;
        rawThrottle = clamp(baseThr + speedErr * (prof.throttleAggro || 0.28), aceGripDrive ? 0.28 : 0.22, 1.0);
      }
      rawThrottle *= edgeThrScale * mistakeThrMult * (1.0 - hydro * 0.14);
      if (rawThrottle > trafficThrottleCap) rawThrottle = trafficThrottleCap;

      // Also lift slightly on heavy steering lock when pushing wide near the outside edge (skip on steep uphills)
      if (!track.isOpenArena && !isDriftStyle && gradeNow <= 0.04 && Math.abs(steer) > 0.85 && Math.abs(signedOff) > halfW - 2.0 && headingOutward) {
        rawThrottle *= 0.78;
      }

      const thrUpRate = (isAceDiffNow && !isHybrid && !isDriftStyle && surfGripCur >= 0.94 && absSlipNow < 8.0) ? 15.5 : 10.0;
      let brake = this.prevBrakeCmd + (rawBrake - this.prevBrakeCmd) * Math.min(1, dt * (rawBrake > this.prevBrakeCmd ? 18.0 : 12.0));
      let throttle = this.prevThrottleCmd + (rawThrottle - this.prevThrottleCmd) * Math.min(1, dt * (rawThrottle < this.prevThrottleCmd ? 18.0 : thrUpRate));
      if (brake < 0.02) brake = 0;
      if (brake > 0.22) throttle = 0;

      // 6. Adaptive Strategy: Pure Grip / PRO Hairpin Micro-Drift / Hybrid / Full Drift
      let handbrake = 0;
      const narrowScale = clamp((halfW - 4.8) / 2.6, 0.65, 1.0);
      const hybridCurvThresh = prof.hybridCurvThresh || 0.020;
      const hybridDriftSection = isHybrid && apexCurv >= hybridCurvThresh;
      const nearWall =
        !track.isOpenArena && (Math.abs(predSignedOff) > halfW - 1.38 || Math.abs(signedOff) > halfW - 1.22);

      if (this.aceHighAngleDrift) {
        if (this._aceHbCooldown > 0) this._aceHbCooldown = Math.max(0, this._aceHbCooldown - dt);
        const aceCfg = this._aceCfg || ACE_HIGH_ANGLE_DRIFT_CFG;
        const surfGripNow = Array.isArray(track.surfaceZones) && track.surfaceZones.length > 0
          ? sampleTrackSurfaceGripMult(track, tInfo.s, this.tireOffGrip)
          : 1.0;
        // Auto-fallback to clean grip on wet track, loose dirt/sand, or steep uphill/downhill
        let aceMpcDone = false;
        if (wet > 0.20 || surfGripNow < 0.95 || gradeNow > 0.042 || gradeNow < -0.045) {
          this._aceDriftMode = 0;
          this._aceMpcTimer = 0;
        } else if (this._aceMpcRef && wet <= 0.15 && (phys.weatherGripMul === undefined || phys.weatherGripMul >= 0.94) && !inSideBySide && !racecraftActive && trafficThrottleCap >= 0.92) {
          const mpcOut = stepAceMicroMpc(this, phys, dt, tInfo, this._aceMpcRef);
          if (mpcOut) {
            throttle = mpcOut.throttle;
            brake = mpcOut.brake;
            steer = mpcOut.steer;
            handbrake = mpcOut.handbrake;
            this._aceDriftMode = 0;
            aceMpcDone = true;
          }
        }
        if (!aceMpcDone && !(wet > 0.20 || surfGripNow < 0.95 || gradeNow > 0.042 || gradeNow < -0.045)) {
          const shortPredOff = signedOff + latVelToTrack * 0.24;
          const aceLookM = aceCfg.lookBase + speed * aceCfg.lookSpd;
          const aceTgtSmp = track.getPointAtProgress(advS(aceLookM), this._aceSampleAhead);
          const aceTgtLane = rl ? rl.u[aceTgtSmp.index] : 0;
          const aTx = aceTgtSmp.point.x + aceTgtSmp.right.x * aceTgtLane;
          const aTz = aceTgtSmp.point.z + aceTgtSmp.right.z * aceTgtLane;
          const aDx = aTx - phys.x;
          const aDz = aTz - phys.z;
          const aceAngleErr = Math.atan2(aDx * rightX + aDz * rightZ, Math.max(aDx * sinH + aDz * cosH, 1.5));
          const aceKNear = rl ? rl.curvSmooth[aceTgtSmp.index] : ((track.curvatures && track.curvatures[aceTgtSmp.index]) || 0);

          // Stage 1 trigger: forward peak curvature window [0.40 ~ 1.15 * aheadM]
          const aheadM = aceCfg.trigAheadM + speed * aceCfg.trigAheadSpd;
          const d0 = aheadM * 0.40;
          const d1 = aheadM * 1.15;
          let peakK = 0;
          for (let dm = d0; dm <= d1; dm += Math.max(ds, 2.5)) {
            const smp = track.getPointAtProgress(advS(dm), this._aceSampleAhead);
            const kRaw = (track.curvatures && track.curvatures[smp.index]) || 0;
            const kLine = rl ? rl.curvSmooth[smp.index] : kRaw;
            const kUse = Math.abs(kRaw) > Math.abs(kLine) ? kRaw : kLine;
            if (Math.abs(kUse) > Math.abs(peakK)) peakK = kUse;
          }
          const absPeakK = Math.abs(peakK);
          const peakDir = peakK !== 0 ? -Math.sign(peakK) : 0;
          const aceNearWall =
            Math.abs(shortPredOff) > halfW - aceCfg.wallMargin * 0.90 ||
            Math.abs(signedOff) > halfW - aceCfg.wallMargin * 0.82;
          const isSReversal =
            this._aceLastDriftDir !== 0 && peakDir !== 0 && peakDir !== this._aceLastDriftDir;
          const effCooldown = isSReversal
            ? Math.max(0, this._aceHbCooldown - aceCfg.hbCooldown * 0.65)
            : this._aceHbCooldown;
          const brakeOk = brake < aceCfg.maxEntryBrake || kHere >= aceCfg.curvTrig * 0.48;

          if (this._aceDriftMode === 0) {
            const maxEntrySpdKmh = aceCfg.maxDriftEntryKmh || 152;
            if (
              absPeakK >= aceCfg.curvTrig &&
              speedKmh > 46 &&
              speedKmh < maxEntrySpdKmh &&
              effCooldown <= 0 &&
              !aceNearWall &&
              !inSideBySide &&
              !racecraftActive &&
              trafficThrottleCap >= 0.92 &&
              brakeOk &&
              absSlipNow < aceCfg.kickSlipDeg * 0.72
            ) {
              this._aceDriftMode = 1;
              this._aceHbTimer = 0;
              this._aceDriftDir = peakDir;
              this._aceLastDriftDir = peakDir;
            }
          } else if (this._aceDriftMode === 1) {
            this._aceHbTimer += dt;
            if ((aceNearWall && headingOutward) || inSideBySide) {
              this._aceDriftMode = 0;
              this._aceHbCooldown = aceCfg.hbCooldown * 0.45;
            } else if (absSlipNow >= aceCfg.kickSlipDeg || this._aceHbTimer >= aceCfg.maxHbDur) {
              this._aceDriftMode = 2;
              this._aceHbCooldown = aceCfg.hbCooldown;
            }
          } else if (this._aceDriftMode === 2) {
            const exitReady =
              (Math.abs(aceAngleErr) < aceCfg.exitAng && Math.abs(aceKNear) < aceCfg.exitCurv) ||
              (absSlipNow < 8.5 && kHere < aceCfg.exitCurv * 1.4);
            const sSwitchReady =
              isSReversal &&
              peakDir !== this._aceDriftDir &&
              absPeakK >= aceCfg.curvTrig &&
              effCooldown <= 0 &&
              !aceNearWall &&
              !inSideBySide &&
              absSlipNow < 30.0 &&
              kHere < aceCfg.curvTrig * 0.72;
            if (aceNearWall && headingOutward) {
              this._aceDriftMode = 0;
            } else if (sSwitchReady && speedKmh > 46) {
              this._aceDriftMode = 1;
              this._aceHbTimer = 0;
              this._aceDriftDir = peakDir;
              this._aceLastDriftDir = peakDir;
            } else if (exitReady) {
              this._aceDriftMode = 0;
            }
          }

          if (this._aceDriftMode === 1) {
            // Framerate-independent smooth pre-rotation ramp (eliminates 1-frame ±1.0 "팍!" snap)
            handbrake = 1;
            brake = trafficBrakeMin;
            throttle = Math.min(aceCfg.hbThr, trafficThrottleCap);
            const kickTarget = clamp(this._aceDriftDir + wallCorridorCorr * 0.55, -1, 1);
            const alpha1 = 1 - Math.exp(-dt * (aceCfg.sm1 || 36.0));
            steer = this.prevSteerCmd + (kickTarget - this.prevSteerCmd) * alpha1;
          } else if (this._aceDriftMode === 2) {
            handbrake = 0;
            brake = trafficBrakeMin;
            throttle = Math.min(1.0, trafficThrottleCap);
            // Early exit unwind: taper holdSteerBias toward 0 as exit straight opens for maximum exit speed
            const exitTaper = clamp(
              Math.max(
                Math.abs(aceAngleErr) / Math.max(aceCfg.exitAng * 1.4, 0.12),
                Math.abs(aceKNear) / Math.max(aceCfg.exitCurv * 1.6, 0.012)
              ),
              0,
              1
            );
            const arcSteer = clamp(
              aceAngleErr * aceCfg.arcAngleGain +
                this._aceDriftDir * aceCfg.holdSteerBias * exitTaper +
                wallCorridorCorr * 0.85,
              -1,
              1
            );
            // Continuous smoothstep over-slip catch (replaces binary catchSlipDeg cliff)
            const catchBand = aceCfg.catchBand || 7.5;
            const catchStart = aceCfg.catchSlipDeg - catchBand;
            const rawOver = clamp((absSlipNow - catchStart) / (catchBand + 2.0), 0, 1);
            const catchBlend = rawOver * rawOver * (3 - 2 * rawOver);
            const catchSteer = clamp(Math.sign(slipRad) * 0.96 + wallCorridorCorr * 0.50, -1, 1);
            const rawDriftSteer = lerp(arcSteer, catchSteer, catchBlend);
            const smRate2 = catchBlend > 0.35 ? (aceCfg.smCatch || 34.0) : (aceCfg.sm2 || 28.0);
            const alpha2 = 1 - Math.exp(-dt * smRate2);
            steer = this.prevSteerCmd + (rawDriftSteer - this.prevSteerCmd) * alpha2;

            const edgeExc = Math.max(0, Math.abs(shortPredOff) - (halfW - aceCfg.wallMargin * 0.95));
            if (edgeExc > 0.15 && headingOutward) {
              throttle = Math.min(throttle, lerp(1.0, 0.45, clamp(edgeExc / 1.35, 0, 1)));
              if (edgeExc > 0.45) {
                brake = Math.max(brake, clamp((edgeExc - 0.45) * aceCfg.edgeBrkGain, 0, 0.60));
              }
            }
          }
        }
      } else if (proAdaptiveHairpin || (!isDriftStyle && !isHybrid && prof.adaptiveHairpinDrift && (this.driftPulseTimer > 0 || absSlipNow > 9.5))) {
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

      if (prof.maxThrottle !== undefined) {
        throttle = Math.min(throttle, prof.maxThrottle);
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

      this.prevSteerCmd = steer;
      this.prevBrakeCmd = brake;
      this.prevThrottleCmd = throttle;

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
      this.tuning = { ecu: 'stock', tire: 'stock', suspension: 'stock', cg: 'stock' };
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

  function createCustomSimDrivers(track, fallbackCarDef, fallbackTuning, rosterOrCounts) {
    const slotPalette = ['#ef4444', '#38bdf8', '#22c55e', '#f59e0b', '#a855f7', '#ec4899'];
    const diffShortMap = { ace: 'ACE', pro: 'PRO', intermediate: '중급', beginner: '초급' };
    let roster = [];

    if (Array.isArray(rosterOrCounts) && rosterOrCounts.length > 0) {
      roster = rosterOrCounts.slice(0, 6);
    } else {
      const cid = (fallbackCarDef && fallbackCarDef.id) || 'gtr';
      roster = [
        { carId: cid, styleMode: 'optimal', difficulty: 'ace' },
        { carId: cid, styleMode: 'optimal', difficulty: 'pro' },
        { carId: cid, styleMode: 'optimal', difficulty: 'intermediate' }
      ];
    }

    const carCounts = Object.create(null);
    const carDiffCounts = Object.create(null);
    roster.forEach((r) => {
      const d = RACE_DIFFICULTIES[r.difficulty] ? r.difficulty : 'pro';
      carCounts[r.carId] = (carCounts[r.carId] || 0) + 1;
      const k = `${r.carId}::${d}`;
      carDiffCounts[k] = (carDiffCounts[k] || 0) + 1;
    });
    const carDiffSeen = Object.create(null);
    const simCarDefs = roster.map((entry) => (ApexGP.Cars && ApexGP.Cars.get(entry.carId)) || fallbackCarDef);
    const assignedPaints = assignUniqueAiPaints(simCarDefs, []);

    const lenM = 1 / Math.max(track.totalLength, 100);
    const laneX = Math.min(2.4, Math.max(1.75, (track.halfWidth || 7) - 2.6));
    const drivers = [];
    const renderEntries = [];

    for (let i = 0; i < roster.length; i++) {
      const entry = roster[i];
      const carDef = simCarDefs[i];
      // All AI simulations run strictly on pure stock spec
      const tuning = { ecu: 'stock', tire: 'stock', suspension: 'stock', cg: 'stock' };
      // Driving method is always resolved automatically via optimal AI driving (incl. ACE high-angle drift where faster)
      const reqStyle = 'optimal';
      const resolvedStyle = resolveOptimalStyle(carDef, track);
      const diffId = RACE_DIFFICULTIES[entry.difficulty] ? entry.difficulty : 'pro';

      const prof = buildRaceProfile(diffId, 0, 1, resolvedStyle);
      const isDupCar = (carCounts[carDef.id] || 0) > 1;
      const color = assignedPaints[i] || carDef.defaultColor || slotPalette[i % slotPalette.length];

      const lane = roster.length === 1 ? 0 : (i % 2 === 0 ? -laneX : laneX);
      const sOff = track.isPointToPoint
        ? Math.min(0.08, 0.004 + (roster.length - 1 - i) * 6.5 * lenM)
        : ((((roster.length - 1 - i) * 6.5) * lenM) % 1 + 1) % 1;

      const phys = new ApexGP.Physics.CarPhysics(track, carDef, tuning);
      phys.isAi = true;
      phys.tcsEnabled = resolvedStyle !== 'drift';
      phys.driftLogic = 'torque_vector';
      phys.resetToGrid(sOff, lane);

      const diffTag = diffShortMap[diffId] || 'PRO';
      const dk = `${carDef.id}::${diffId}`;
      carDiffSeen[dk] = (carDiffSeen[dk] || 0) + 1;
      const dupSeq = (carDiffCounts[dk] || 0) > 1 ? ` #${carDiffSeen[dk]}` : '';
      const label = isDupCar ? `${carDef.name} (${diffTag}${dupSeq})` : carDef.name;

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
    OPTIMAL_STYLE_MAP,
    AI_DUPLICATE_PAINT_PALETTE,
    assignUniqueAiPaints,
    buildRaceProfile,
    buildOptimalRacingLine,
    buildCarSpeedProfile,
    resolveOptimalStyle,
    resolveOptimalAdaptive,
    createCustomSimDrivers,
    loadBestLapTime,
    saveBestLapTime,
    loadBestSplitTable,
    saveBestSplitTable
  };
})();
