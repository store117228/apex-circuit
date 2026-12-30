(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const STORAGE_KEY = 'apex_circuit_tuning_v2';

  const PAINT_SWATCHES = [
    { name: '베이퍼 실버', hex: '#d8dee9', accent: '#ef4444' },
    { name: '베이 사이드 블루', hex: '#1d6feb', accent: '#f59e0b' },
    { name: '모데나 옐로우', hex: '#eab308', accent: '#18181b' },
    { name: '레이싱 레드', hex: '#d92626', accent: '#f8fafc' },
    { name: '선셋 오렌지', hex: '#ea580c', accent: '#18181b' },
    { name: '에메랄드 그린', hex: '#059669', accent: '#eab308' },
    { name: '매트 차콜', hex: '#27272a', accent: '#38bdf8' },
    { name: '퍼포먼스 블루', hex: '#38bdf8', accent: '#ef4444' }
  ];

  const CAR_GROUPS = {
    standard: {
      id: 'standard',
      label: '스탠다드',
      shortLabel: 'STD',
      range: '300HP 미만'
    },
    performance: {
      id: 'performance',
      label: '퍼포먼스',
      shortLabel: 'PERF',
      range: '300~500HP'
    },
    extreme: {
      id: 'extreme',
      label: '익스트림',
      shortLabel: 'EXT',
      range: '500HP+'
    }
  };

  const CAR_CONCEPTS = {
    straight: {
      id: 'straight',
      label: '직진가속',
      shortLabel: '직진가속'
    },
    corner: {
      id: 'corner',
      label: '코너링(그립)',
      shortLabel: '코너링'
    },
    drift: {
      id: 'drift',
      label: '드리프트',
      shortLabel: '드리프트'
    },
    balance: {
      id: 'balance',
      label: '밸런스',
      shortLabel: '밸런스'
    }
  };

  const TUNING_OPTIONS = {
    ecu: {
      stock: {
        id: 'stock',
        label: '기본 ECU',
        desc: '차량 고유의 순정 출력과 기어비 밸런스 유지',
        powerMult: 1.0,
        lowTorqueMult: 1.0,
        finalDriveDelta: 0,
        aeroDragMult: 1.0
      },
      topspeed: {
        id: 'topspeed',
        label: '탑스피드 ECU',
        desc: '초반 가속은 다소 완만해지지만 롱기어·저항 최적화로 최고속도 상승',
        powerMult: 1.04,
        lowTorqueMult: 0.88,
        finalDriveDelta: 22,
        aeroDragMult: 0.78
      },
      spurt: {
        id: 'spurt',
        label: '스퍼트 ECU',
        desc: '최고속도는 낮아지지만 초반 가속도와 펀치력이 대폭 향상',
        powerMult: 0.99,
        lowTorqueMult: 1.24,
        finalDriveDelta: -18,
        aeroDragMult: 1.18
      }
    },
    tire: {
      stock: {
        id: 'stock',
        label: '기본 타이어',
        desc: '일상 주행과 서킷 대응이 고르게 잡힌 균형형 컴파운드',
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
      },
      track: {
        id: 'track',
        label: '트랙 (세미슬릭)',
        desc: '아스팔트 핸들링·코너링 그립 극대화 (오프트랙 시 그립 저하)',
        peakGrip: 1.22,
        slideRetention: 0.75,
        slipPeakDeg: 5.5,
        gripTurnInMult: 1.06,
        driftGripBoost: 0.96,
        driftScrubMult: 1.06,
        driftExitAssistMult: 0.95,
        offtrackGrip: 0.66,
        offtrackDrag: 0.044,
        offtrackCrr: 0.072
      },
      drift: {
        id: 'drift',
        label: '드리프트 타이어',
        desc: '그립 주행은 둔감하지만 드리프트 시 안정적 횡접지력과 매끄러운 탈출 제어에 특화된 전용 컴파운드',
        peakGrip: 0.99,
        slideRetention: 0.92,
        slipPeakDeg: 8.6,
        gripTurnInMult: 0.86,
        driftGripBoost: 1.07,
        driftScrubMult: 0.86,
        driftExitAssistMult: 1.03,
        offtrackGrip: 0.68,
        offtrackDrag: 0.040,
        offtrackCrr: 0.068
      },
      offroad: {
        id: 'offroad',
        label: '오프로드',
        desc: '자갈·잔디·모래밭 이탈 구간에서도 높은 트랙션과 속도 유지',
        peakGrip: 1.02,
        slideRetention: 0.86,
        slipPeakDeg: 7.6,
        gripTurnInMult: 0.95,
        driftGripBoost: 1.02,
        driftScrubMult: 0.96,
        driftExitAssistMult: 1.0,
        offtrackGrip: 0.94,
        offtrackDrag: 0.020,
        offtrackCrr: 0.036
      }
    },
    suspension: {
      stock: {
        id: 'stock',
        label: '기본',
        desc: '연석 통과와 차체 지지력을 고르게 맞춘 순정 서스펜션',
        suspDelta: 0,
        kerbGripMult: 1.0,
        rollScale: 1.0
      },
      hard: {
        id: 'hard',
        label: '하드',
        desc: '롤·피치를 억제해 기민한 회두성과 빠른 하중 이동 제공',
        suspDelta: 24,
        kerbGripMult: 0.96,
        rollScale: 0.72
      },
      soft: {
        id: 'soft',
        label: '소프트',
        desc: '노면·연석 충격을 부드럽게 흡수해 안정적인 선회 유지',
        suspDelta: -22,
        kerbGripMult: 1.06,
        rollScale: 1.32
      }
    },
    cg: {
      stock: {
        id: 'stock',
        label: '기본',
        desc: '제조사 순정 무게중심 세팅',
        turnInMult: 1.0,
        recoveryRateMult: 1.0,
        deepDriftStab: 1.0,
        rollCgMult: 1.0
      },
      high: {
        id: 'high',
        label: '높은 중심',
        desc: '코너 진입과 큰 각 드리프트 유지에 유리하나 자세 회복이 느림',
        turnInMult: 1.06,
        recoveryRateMult: 0.76,
        deepDriftStab: 1.14,
        rollCgMult: 1.25
      },
      low: {
        id: 'low',
        label: '낮은 중심',
        desc: '자세 회복이 빠르고 직관적이지만 한계 부근 움직임이 민감함',
        turnInMult: 1.00,
        recoveryRateMult: 1.30,
        deepDriftStab: 0.88,
        rollCgMult: 0.76
      }
    }
  };

  const DEFAULT_TUNING = {
    ecu: 'stock',
    tire: 'stock',
    suspension: 'stock',
    cg: 'stock'
  };

  // Authentic Real-World Suspension Architectures (Front / Rear Kinematics, ARB, Camber Gain, Solid Axle vs Multi-Link)
  const SUSPENSION_ARCHITECTURES = {
    macpherson_solid_axle: {
      id: 'macpherson_solid_axle',
      label: '전륜 맥퍼슨 / 후륜 일체형 솔리드 액슬',
      frontType: 'macpherson',
      rearType: 'solid_axle',
      kScale: 0.96,
      arbF: 24.0,
      arbR: 18.0,
      rearSolidCoupling: 0.68,
      bumpTravelMult: 1.05,
      droopTravelMult: 0.92,
      camberGainF: 0.14,
      camberGainR: 0.0,
      bumpGripRet: 0.89,
      antiDive: 0.14,
      antiSquat: 0.12
    },
    macpherson_multilink: {
      id: 'macpherson_multilink',
      label: '전륜 맥퍼슨 / 후륜 5-링크 멀티링크',
      frontType: 'macpherson',
      rearType: 'multilink',
      kScale: 1.02,
      arbF: 28.0,
      arbR: 26.0,
      rearSolidCoupling: 0.0,
      bumpTravelMult: 1.00,
      droopTravelMult: 0.96,
      camberGainF: 0.16,
      camberGainR: 0.34,
      bumpGripRet: 0.95,
      antiDive: 0.22,
      antiSquat: 0.28
    },
    macpherson_wishbone: {
      id: 'macpherson_wishbone',
      label: '전륜 맥퍼슨 / 후륜 더블 위시본',
      frontType: 'macpherson',
      rearType: 'wishbone',
      kScale: 1.00,
      arbF: 26.0,
      arbR: 25.0,
      rearSolidCoupling: 0.0,
      bumpTravelMult: 1.00,
      droopTravelMult: 0.96,
      camberGainF: 0.16,
      camberGainR: 0.36,
      bumpGripRet: 0.95,
      antiDive: 0.20,
      antiSquat: 0.24
    },
    rally_macpherson_dw: {
      id: 'rally_macpherson_dw',
      label: '랠리 도립 맥퍼슨 / 후륜 더블 위시본',
      frontType: 'macpherson',
      rearType: 'wishbone',
      kScale: 0.86,
      arbF: 20.0,
      arbR: 20.0,
      rearSolidCoupling: 0.0,
      bumpTravelMult: 1.24,
      droopTravelMult: 1.16,
      camberGainF: 0.18,
      camberGainR: 0.32,
      bumpGripRet: 0.98,
      antiDive: 0.16,
      antiSquat: 0.20
    },
    double_wishbone: {
      id: 'double_wishbone',
      label: '전·후륜 더블 위시본',
      frontType: 'wishbone',
      rearType: 'wishbone',
      kScale: 1.05,
      arbF: 30.0,
      arbR: 28.0,
      rearSolidCoupling: 0.0,
      bumpTravelMult: 0.96,
      droopTravelMult: 0.92,
      camberGainF: 0.38,
      camberGainR: 0.38,
      bumpGripRet: 0.96,
      antiDive: 0.28,
      antiSquat: 0.28
    },
    double_wishbone_multilink: {
      id: 'double_wishbone_multilink',
      label: '전륜 더블 위시본 / 후륜 멀티링크',
      frontType: 'wishbone',
      rearType: 'multilink',
      kScale: 1.04,
      arbF: 30.0,
      arbR: 28.0,
      rearSolidCoupling: 0.0,
      bumpTravelMult: 0.98,
      droopTravelMult: 0.94,
      camberGainF: 0.36,
      camberGainR: 0.34,
      bumpGripRet: 0.96,
      antiDive: 0.26,
      antiSquat: 0.30
    },
    gt_wishbone_multilink: {
      id: 'gt_wishbone_multilink',
      label: '모터스포츠 더블 위시본 / 후륜 5-링크',
      frontType: 'wishbone',
      rearType: 'multilink',
      kScale: 1.18,
      arbF: 40.0,
      arbR: 38.0,
      rearSolidCoupling: 0.0,
      bumpTravelMult: 0.86,
      droopTravelMult: 0.82,
      camberGainF: 0.42,
      camberGainR: 0.40,
      bumpGripRet: 0.97,
      antiDive: 0.40,
      antiSquat: 0.36
    },
    track_double_wishbone: {
      id: 'track_double_wishbone',
      label: '트랙 빌스타인 전·후륜 더블 위시본',
      frontType: 'wishbone',
      rearType: 'wishbone',
      kScale: 1.16,
      arbF: 38.0,
      arbR: 36.0,
      rearSolidCoupling: 0.0,
      bumpTravelMult: 0.86,
      droopTravelMult: 0.82,
      camberGainF: 0.42,
      camberGainR: 0.42,
      bumpGripRet: 0.96,
      antiDive: 0.38,
      antiSquat: 0.35
    },
    supercar_wishbone: {
      id: 'supercar_wishbone',
      label: '슈퍼카 마그네라이드 더블 위시본',
      frontType: 'wishbone',
      rearType: 'wishbone',
      kScale: 1.22,
      arbF: 42.0,
      arbR: 40.0,
      rearSolidCoupling: 0.0,
      bumpTravelMult: 0.84,
      droopTravelMult: 0.80,
      camberGainF: 0.44,
      camberGainR: 0.42,
      bumpGripRet: 0.97,
      antiDive: 0.42,
      antiSquat: 0.38
    }
  };

  const CAR_DEFS = [
    // ================= STANDARD GROUP (< 300 HP) =================
    {
      id: 'mx5',
      group: 'standard',
      concept: 'corner',
      name: 'MX-5',
      category: '후륜(FR) · 2.0L 직렬 4기통 NA',
      cylindersLabel: '직렬 4기통 (I4)',
      engineSpec: '2.0L 직렬 4기통 고회전 NA (1,998cc)',
      desc: '[코너링 · FR] 1,020kg 초경량 차체와 날카로운 회두성, 높은 코너 그립으로 테크니컬 서킷을 파고드는 경량 코너링 스페셜',
      drivetrain: 'FR',
      induction: 'na',
      inductionLabel: '자연흡기 NA',
      cylinders: 4,
      soundType: 'i4_na',
      popcornStyle: 'na_light',
      popcornIntensity: 0.62,
      mass: 1020,
      baseHP: 195,
      baseTorqueNm: 210,
      redline: 7800,
      idleRpm: 850,
      enginePitchBase: 62,
      baseFrontGrip: 1.04,
      baseRearGrip: 1.02,
      baseTurnIn: 1.12,
      baseAero: 0.94,
      baseDriftBias: 42,
      baseSuspension: 64,
      suspensionType: 'double_wishbone_multilink',
      suspensionLabel: '전륜 더블 위시본 / 후륜 멀티링크',
      baseBrakeBalance: 55,
      baseFinalDrive: 66,
      transmissionLabel: '6MT',
      transmissionName: '6MT SKYACTIV',
      gearCount: 6,
      gearRatios: [0, 5.09, 2.99, 2.04, 1.59, 1.29, 1.05],
      baseAeroDownforce: 46,
      defaultColor: '#c81e2b',
      colorName: '소울 레드 크리스탈',
      style: {
        bodyLen: 3.96,
        bodyWidth: 1.76,
        bodyHeight: 1.16,
        wingStyle: 'lip',
        exhaustLayout: 'twin',
        blowerScoop: false,
        noseSlope: 0.24,
        cabinBack: -0.26,
        wheelStyle: 'mesh_10',
        cabinSeats: '2',
        cabinLen: 1.43
      },
      defaultTuning: Object.assign({}, DEFAULT_TUNING)
    },
    {
      id: 'gt86',
      group: 'standard',
      concept: 'drift',
      name: 'GT86',
      category: '후륜(FR) · 2.4L 수평대향 4기통 NA',
      cylindersLabel: '수평대향 4기통 (B4)',
      engineSpec: '2.4L 수평대향 4기통 박서 NA (2,387cc)',
      desc: '[드리프트 · FR] 낮은 박서 엔진 무게중심과 매끄럽게 흘러가는 리어 세팅으로 스탠다드 클래스 최고의 드리프트 컨트롤 제공',
      drivetrain: 'FR',
      induction: 'na',
      inductionLabel: '자연흡기 NA',
      cylinders: 4,
      soundType: 'boxer4_na',
      popcornStyle: 'na_light',
      popcornIntensity: 0.72,
      mass: 1230,
      baseHP: 255,
      baseTorqueNm: 275,
      redline: 7600,
      idleRpm: 820,
      enginePitchBase: 58,
      baseFrontGrip: 1.06,
      baseRearGrip: 0.99,
      baseTurnIn: 1.14,
      baseAero: 0.88,
      baseDriftBias: 68,
      baseSuspension: 58,
      suspensionType: 'macpherson_wishbone',
      suspensionLabel: '전륜 맥퍼슨 / 후륜 더블 위시본',
      baseBrakeBalance: 52,
      baseFinalDrive: 28,
      transmissionLabel: '6MT',
      transmissionName: '6MT Aisin AZ6',
      gearCount: 6,
      gearRatios: [0, 3.63, 2.19, 1.54, 1.21, 1.00, 0.83],
      baseAeroDownforce: 34,
      defaultColor: '#edf2f7',
      colorName: '할로 펄 화이트',
      style: {
        bodyLen: 4.26,
        bodyWidth: 1.80,
        bodyHeight: 1.20,
        wingStyle: 'ducktail',
        exhaustLayout: 'dual',
        blowerScoop: false,
        noseSlope: 0.22,
        cabinBack: -0.24,
        wheelStyle: 'multi_10',
        cabinSeats: '4',
        cabinLen: 1.00
      },
      defaultTuning: Object.assign({}, DEFAULT_TUNING)
    },
    {
      id: 's2k',
      group: 'standard',
      concept: 'balance',
      name: 'S2K VTEC',
      category: '후륜(FR) · 2.0L 직렬 4기통 하이캠 NA',
      cylindersLabel: '직렬 4기통 (I4)',
      engineSpec: '2.0L 직렬 4기통 VTEC 자연흡기 (1,997cc)',
      desc: '[밸런스 · FR] 9,000 RPM VTEC 고회전 펀치와 그립·슬라이드 어느 쪽으로든 대응하는 표준형 올라운드 밸런스 머신',
      drivetrain: 'FR',
      induction: 'na',
      inductionLabel: '자연흡기 NA',
      cylinders: 4,
      soundType: 'i4_vtec',
      popcornStyle: 'na_light',
      popcornIntensity: 0.74,
      mass: 1230,
      baseHP: 265,
      baseTorqueNm: 245,
      redline: 9000,
      idleRpm: 950,
      enginePitchBase: 72,
      baseFrontGrip: 1.08,
      baseRearGrip: 1.06,
      baseTurnIn: 1.14,
      baseAero: 0.94,
      baseDriftBias: 46,
      baseSuspension: 62,
      suspensionType: 'double_wishbone',
      suspensionLabel: '전·후륜 인보드 더블 위시본',
      baseBrakeBalance: 55,
      baseFinalDrive: 26,
      transmissionLabel: '6MT',
      transmissionName: '6MT Close-Ratio',
      gearCount: 6,
      gearRatios: [0, 3.63, 2.37, 1.72, 1.35, 1.13, 0.94],
      baseAeroDownforce: 44,
      defaultColor: '#eab308',
      colorName: '인디 옐로우 펄',
      style: {
        bodyLen: 4.14,
        bodyWidth: 1.78,
        bodyHeight: 1.17,
        wingStyle: 'gt',
        exhaustLayout: 'dual',
        blowerScoop: false,
        noseSlope: 0.29,
        cabinBack: -0.28,
        wheelStyle: 'twin_5',
        cabinSeats: '2',
        cabinLen: 1.39,
        dashToAxle: -0.19,
        frontOverhang: 0.1,
        hoodHeight: 0.02,
        noseTaper: 1.7,
        hoodCrown: 0.55,
        cabinRearAngle: 0.08,
        cabinTumble: 0.01,
        rearOverhang: -0.1,
        trunkSlope: 0.1
      },
      defaultTuning: Object.assign({}, DEFAULT_TUNING)
    },
    {
      id: 'wrx',
      group: 'standard',
      concept: 'straight',
      name: 'WRX STI',
      category: '사륜(AWD) · 2.0L 수평대향 4기통 터보',
      cylindersLabel: '수평대향 4기통 (B4)',
      engineSpec: '2.0L 수평대향 4기통 트윈스크롤 터보 (1,994cc)',
      desc: '[직진가속 · AWD] 450Nm 두터운 터보 토크와 사륜 트랙션, 롱 기어 세팅으로 직선 구간 최고속과 탈출 가속이 강한 랠리 세단',
      drivetrain: 'AWD',
      induction: 'turbo',
      inductionLabel: '터보 TURBO',
      cylinders: 4,
      soundType: 'boxer4_t',
      popcornStyle: 'rally_antilag',
      popcornIntensity: 0.98,
      mass: 1520,
      baseHP: 298,
      baseTorqueNm: 450,
      redline: 7800,
      idleRpm: 860,
      enginePitchBase: 54,
      baseFrontGrip: 1.02,
      baseRearGrip: 1.04,
      baseTurnIn: 1.01,
      baseAero: 0.92,
      baseDriftBias: 44,
      baseSuspension: 54,
      suspensionType: 'rally_macpherson_dw',
      suspensionLabel: '랠리 도립 맥퍼슨 / 후륜 더블 위시본',
      baseBrakeBalance: 58,
      baseFinalDrive: 38,
      transmissionLabel: '6MT',
      transmissionName: '6MT TY856 STI',
      gearCount: 6,
      gearRatios: [0, 3.64, 2.38, 1.76, 1.35, 1.06, 0.84],
      baseAeroDownforce: 42,
      defaultColor: '#1d4ed8',
      colorName: '월드 랠리 블루',
      style: {
        bodyLen: 4.50,
        bodyWidth: 1.82,
        bodyHeight: 1.32,
        wingStyle: 'rally',
        exhaustLayout: 'quad',
        blowerScoop: false,
        hoodScoop: true,
        noseSlope: 0.16,
        cabinBack: -0.12,
        wheelStyle: 'mesh_10',
        cabinSeats: '4',
        cabinLen: 1.13,
        cabinHeight: -0.095,
        cabinRearLen: 0.13,
        cabinFrontAngle: -0.07,
        cabinRearAngle: 0.15,
        cabinTumble: -0.05
      },
      defaultTuning: Object.assign({}, DEFAULT_TUNING)
    },
    {
      id: 'avante_n',
      group: 'standard',
      concept: 'balance',
      name: '아반트N',
      category: '전륜(FF) · 2.0L 직렬 4기통 터보',
      cylindersLabel: '직렬 4기통 (I4)',
      engineSpec: '2.0L 직렬 4기통 T-GDi 터보 (1,998cc)',
      desc: '[밸런스 · FF] e-LSD 전륜 트랙션과 안정적인 코너 탈출, 경쾌한 N 팝콘 배기음이 조화된 실전형 스포츠 세단',
      drivetrain: 'FF',
      induction: 'turbo',
      inductionLabel: '터보 TURBO',
      cylinders: 4,
      soundType: 'i4_n',
      popcornStyle: 'n_machinegun',
      popcornIntensity: 1.20,
      mass: 1430,
      baseHP: 280,
      baseTorqueNm: 392,
      redline: 6800,
      idleRpm: 880,
      enginePitchBase: 60,
      baseFrontGrip: 1.09,
      baseRearGrip: 1.04,
      baseTurnIn: 1.13,
      baseAero: 0.95,
      baseDriftBias: 38,
      baseSuspension: 64,
      suspensionType: 'macpherson_multilink',
      suspensionLabel: '전륜 맥퍼슨 / 후륜 ECS 멀티링크',
      baseBrakeBalance: 60,
      baseFinalDrive: 34,
      transmissionLabel: '8DCT',
      transmissionName: '8DCT N Wet',
      gearCount: 8,
      gearRatios: [0, 3.71, 2.48, 1.82, 1.42, 1.14, 0.94, 0.78, 0.65],
      baseAeroDownforce: 46,
      defaultColor: '#38bdf8',
      colorName: '퍼포먼스 블루',
      style: {
        bodyLen: 4.68,
        bodyWidth: 1.84,
        bodyHeight: 1.26,
        wingStyle: 'gt',
        exhaustLayout: 'dual',
        blowerScoop: false,
        noseSlope: 0.18,
        cabinBack: -0.15,
        wheelStyle: 'y_split',
        cabinSeats: '4',
        cabinLen: 1.05,
        wingScale: 0.66,
        wheelScale: 0.99,
        wheelWidthScale: 0.9,
        trackOffset: -0.02,
        windowTint: 85,
        splitterScale: 1.1,
        exhaustScale: 1.2,
        exhaustLength: -0.015,
        cabinHeight: -0.065,
        frontOverhang: -0.07,
        noseTaper: 1.15,
        wingPosZ: -0.04,
        wingPosY: -0.04,
        diffuserWidth: 0.95,
        diffuserHeight: 1.2,
        diffuserDepth: 0.95,
        cabinRearLen: 0.07,
        cabinFrontAngle: 0.03,
        cabinRearAngle: 0.11,
        rearOverhang: -0.05,
        diffuserColor: '#0b0e14'
      },
      defaultTuning: Object.assign({}, DEFAULT_TUNING)
    },

    // ================= PERFORMANCE GROUP (300 ~ 500 HP) =================
    {
      id: 'rx7',
      group: 'performance',
      concept: 'drift',
      name: 'RX-7 FD3S',
      category: '후륜(FR) · 1.3L 2로터 트윈터보 (로터리)',
      cylindersLabel: '2로터 로터리 (13B)',
      engineSpec: '1.3L 13B-REW 2로터 시퀀셜 트윈터보 (1,308cc)',
      desc: '[드리프트 · FR] 9,200 RPM 로터리 고회전과 가벼운 차체, 적극적인 리어 슬라이드 세팅으로 연속 와인딩 드리프트에 최적화된 머신',
      drivetrain: 'FR',
      induction: 'turbo',
      inductionLabel: '로터리 터보',
      cylinders: 2,
      soundType: 'rotary_t',
      popcornStyle: 'rotary_gunshot',
      popcornIntensity: 1.22,
      mass: 1250,
      baseHP: 445,
      baseTorqueNm: 465,
      redline: 9200,
      idleRpm: 1150,
      enginePitchBase: 80,
      baseFrontGrip: 1.08,
      baseRearGrip: 1.01,
      baseTurnIn: 1.15,
      baseAero: 0.96,
      baseDriftBias: 72,
      baseSuspension: 62,
      suspensionType: 'double_wishbone',
      suspensionLabel: '전·후륜 알루미늄 더블 위시본',
      baseBrakeBalance: 52,
      baseFinalDrive: 28,
      transmissionLabel: '5MT',
      transmissionName: '5MT Type R152',
      gearCount: 5,
      gearRatios: [0, 3.48, 2.02, 1.39, 1.00, 0.76],
      baseAeroDownforce: 44,
      defaultColor: '#ea580c',
      colorName: '블레이즈 드리프트 오렌지',
      style: {
        bodyLen: 4.32,
        bodyWidth: 1.84,
        bodyHeight: 1.15,
        wingStyle: 'gt',
        exhaustLayout: 'dual',
        blowerScoop: false,
        noseSlope: 0.25,
        cabinBack: -0.22,
        wheelStyle: 'te37_6',
        cabinSeats: '2',
        cabinLen: 0.96
      },
      defaultTuning: Object.assign({}, DEFAULT_TUNING)
    },
    {
      id: 'exige',
      group: 'performance',
      concept: 'corner',
      name: 'EXIGE V6',
      category: '후륜(MR) · 3.5L V6 슈퍼차저 (6기통)',
      cylindersLabel: 'V6 · 6기통',
      engineSpec: '3.5L V6 24V 슈퍼차저 미드십 (3,456cc)',
      desc: '[코너링 · MR] 1,140kg 초경량 미드십 섀시와 날카로운 그립·에어로 다운포스로 코너 구간에서 압도적인 선회 속도를 내는 트랙 스페셜',
      drivetrain: 'MR',
      induction: 'supercharger',
      inductionLabel: '슈퍼차저 SC',
      cylinders: 6,
      soundType: 'v6_sc',
      popcornStyle: 'sc_burble',
      popcornIntensity: 0.90,
      mass: 1140,
      baseHP: 360,
      baseTorqueNm: 395,
      redline: 7800,
      idleRpm: 950,
      enginePitchBase: 66,
      baseFrontGrip: 1.08,
      baseRearGrip: 1.06,
      baseTurnIn: 1.15,
      baseAero: 1.06,
      baseDriftBias: 32,
      baseSuspension: 72,
      suspensionType: 'track_double_wishbone',
      suspensionLabel: '트랙 빌스타인 전·후륜 더블 위시본',
      baseBrakeBalance: 56,
      baseFinalDrive: 44,
      transmissionLabel: '6MT',
      transmissionName: '6MT EA60 V6',
      gearCount: 6,
      gearRatios: [0, 3.53, 2.12, 1.48, 1.12, 0.88, 0.72],
      baseAeroDownforce: 60,
      defaultColor: '#047857',
      colorName: '브리티시 레이싱 그린',
      style: {
        bodyLen: 4.20,
        bodyWidth: 1.86,
        bodyHeight: 1.13,
        wingStyle: 'swan',
        exhaustLayout: 'center',
        blowerScoop: false,
        noseSlope: 0.28,
        cabinBack: 0.02,
        wheelStyle: 'twin_5',
        cabinSeats: '2',
        cabinLen: 0.90
      },
      defaultTuning: Object.assign({}, DEFAULT_TUNING)
    },
    {
      id: 'boss_v8',
      group: 'performance',
      concept: 'straight',
      name: 'BOSS 5.0 V8',
      category: '후륜(FR) · 5.0L V8 자연흡기 (8기통)',
      cylindersLabel: 'V8 · 8기통',
      engineSpec: '5.0L 크로스플레인 V8 자연흡기 (4,951cc)',
      desc: '[직진가속 · FR] 580마력 대배기량 8기통 펀치와 저저항 에어로·롱 기어 조합으로 고속 직선에서 압도적으로 밀고 나가는 아메리칸 GT',
      drivetrain: 'FR',
      induction: 'na',
      inductionLabel: 'V8 자연흡기 NA',
      cylinders: 8,
      soundType: 'v8_na',
      popcornStyle: 'v8_thunder',
      popcornIntensity: 1.12,
      mass: 1530,
      baseHP: 580,
      baseTorqueNm: 710,
      redline: 7500,
      idleRpm: 750,
      enginePitchBase: 44,
      baseFrontGrip: 1.05,
      baseRearGrip: 1.07,
      baseTurnIn: 1.03,
      baseAero: 0.94,
      baseDriftBias: 54,
      baseSuspension: 54,
      suspensionType: 'macpherson_solid_axle',
      suspensionLabel: '전륜 맥퍼슨 / 후륜 일체형 솔리드 액슬',
      baseBrakeBalance: 57,
      baseFinalDrive: 48,
      transmissionLabel: '6MT',
      transmissionName: '6MT Getrag MT82',
      gearCount: 6,
      gearRatios: [0, 3.62, 2.40, 1.68, 1.28, 1.00, 0.76],
      baseAeroDownforce: 28,
      defaultColor: '#d97706',
      colorName: '보스 앰버 골드',
      style: {
        bodyLen: 4.74,
        bodyWidth: 1.92,
        bodyHeight: 1.24,
        wingStyle: 'm_lip',
        exhaustLayout: 'quad',
        blowerScoop: false,
        noseSlope: 0.16,
        cabinBack: -0.28,
        wheelStyle: 'y_split',
        cabinSeats: '4',
        cabinLen: 1.02,
        wingScale: 0.66,
        wingPosZ: -0.09,
        wingPosY: -0.01,
        diffuserWidth: 0.95,
        diffuserColor: '#0b0e14'
      },
      defaultTuning: Object.assign({}, DEFAULT_TUNING)
    },
    {
      id: 'm4',
      group: 'performance',
      concept: 'balance',
      name: 'M4 GT',
      category: '후륜(FR) · 3.0L 직렬 6기통 트윈터보',
      cylindersLabel: '직렬 6기통 (I6)',
      engineSpec: '3.0L 직렬 6기통 트윈터보 (2,993cc)',
      desc: '[밸런스 · FR] 485마력 트윈터보 직선 가속과 탄탄한 섀시 그립, 예측 가능한 리어 제어가 고르게 결합된 올라운드 GT 쿠페',
      drivetrain: 'FR',
      induction: 'turbo',
      inductionLabel: '터보 TURBO',
      cylinders: 6,
      soundType: 'i6_tt',
      popcornStyle: 'turbo_crackle',
      popcornIntensity: 1.04,
      mass: 1510,
      baseHP: 485,
      baseTorqueNm: 625,
      redline: 7600,
      idleRpm: 900,
      enginePitchBase: 64,
      baseFrontGrip: 1.08,
      baseRearGrip: 1.06,
      baseTurnIn: 1.09,
      baseAero: 0.98,
      baseDriftBias: 48,
      baseSuspension: 62,
      suspensionType: 'macpherson_multilink',
      suspensionLabel: '전륜 더블조인트 맥퍼슨 / 후륜 5-링크 멀티링크',
      baseBrakeBalance: 56,
      baseFinalDrive: 66,
      transmissionLabel: '8AT',
      transmissionName: '8AT M Steptronic',
      gearCount: 8,
      gearRatios: [0, 4.85, 3.14, 2.14, 1.68, 1.31, 1.04, 0.85, 0.70],
      baseAeroDownforce: 48,
      defaultColor: '#94a3b8',
      colorName: '프로즌 모터스포츠 실버',
      style: {
        bodyLen: 4.74,
        bodyWidth: 1.88,
        bodyHeight: 1.20,
        wingStyle: 'gt',
        exhaustLayout: 'quad',
        blowerScoop: false,
        noseSlope: 0.20,
        cabinBack: -0.32,
        wheelStyle: 'y_split',
        cabinSeats: '4',
        cabinLen: 1.06,
        wingScale: 0.72,
        trackOffset: -0.01,
        exhaustScale: 0.95,
        wingPosY: 0.015,
        diffuserWidth: 0.9,
        diffuserHeight: 1.15
      },
      defaultTuning: Object.assign({}, DEFAULT_TUNING)
    },
    {
      id: 'a45',
      group: 'performance',
      concept: 'balance',
      name: 'A45 AMG',
      category: '사륜(AWD) · 2.0L 직렬 4기통 트윈스크롤 터보',
      cylindersLabel: '직렬 4기통 (I4)',
      engineSpec: '2.0L M139 직렬 4기통 트윈스크롤 터보 (1,991cc)',
      desc: '[밸런스 · AWD] 421마력 2.0L 터보와 4MATIC+ 가변 사륜 트랙션, 짧은 휠베이스 핫해치 섀시로 직선·코너를 고르게 압도하는 올라운드 밸런스 머신',
      drivetrain: 'AWD',
      induction: 'turbo',
      inductionLabel: '터보 TURBO',
      cylinders: 4,
      soundType: 'i4_amg',
      popcornStyle: 'turbo_crackle',
      popcornIntensity: 1.08,
      mass: 1530,
      baseHP: 421,
      baseTorqueNm: 500,
      redline: 7200,
      idleRpm: 860,
      enginePitchBase: 56,
      baseFrontGrip: 1.10,
      baseRearGrip: 1.08,
      baseTurnIn: 1.13,
      baseAero: 0.99,
      baseDriftBias: 45,
      baseSuspension: 66,
      suspensionType: 'macpherson_multilink',
      suspensionLabel: 'AMG RIDE CONTROL 맥퍼슨 / 후륜 4-링크 멀티링크',
      baseBrakeBalance: 57,
      baseFinalDrive: 54,
      transmissionLabel: '8DCT',
      transmissionName: '8DCT AMG SPEEDSHIFT',
      gearCount: 8,
      gearRatios: [0, 3.85, 2.52, 1.84, 1.42, 1.14, 0.93, 0.77, 0.64],
      baseAeroDownforce: 52,
      defaultColor: '#3a4454',
      colorName: '마운틴 그레이 마그노',
      style: {
        bodyLen: 4.44,
        bodyWidth: 1.85,
        bodyHeight: 1.29,
        wingStyle: 'roof_wing',
        exhaustLayout: 'quad',
        blowerScoop: false,
        hoodScoop: false,
        noseSlope: 0.21,
        cabinBack: -0.10,
        wheelStyle: 'multi_10',
        cabinSeats: '4',
        cabinLen: 1.08,
        cabinHeight: -0.09,
        cabinRearLen: 0.14,
        cabinFrontAngle: 0.04,
        cabinRearAngle: 0.04,
        cabinTumble: -0.04,
        cabinFrontCurve: 0.09,
        cabinRearCurve: 0.08,
        cabinRoofSlope: 0.03,
        wingScale: 1.0,
        wingPosZ: 0.0,
        wingPosY: 0.0,
        wheelScale: 1.0,
        wheelWidthScale: 0.96,
        rideHeightDelta: 0.0,
        camberDeg: 0.0,
        trackOffset: 0.01,
        windowTint: 90,
        splitterScale: 1.08,
        diffuserScale: 1.0,
        diffuserWidth: 1.0,
        diffuserHeight: 1.15,
        diffuserDepth: 1.0,
        exhaustScale: 1.05,
        exhaustLength: -0.03,
        exhaustSpacing: 0.02,
        exhaustPosY: -0.02,
        caliperSize: 1.05,
        lowerBodyHeight: 0.0,
        dashToAxle: -0.06,
        frontOverhang: -0.05,
        hoodHeight: 0.0,
        noseTaper: 1.05,
        hoodCrown: 1.05,
        fenderFrontWidth: 0.02,
        fenderRearWidth: 0.035,
        rearOverhang: -0.08,
        trunkHeight: 0.02,
        trunkSlope: -0.02,
        trunkTaper: 0.92,
        diffuserColor: '#090b10',
        exhaustColor: '#2a303b',
        hoodStyle: 'clean',
        paintFinish: 'matte',
        rimColor: '#232833',
        caliperColor: '#dc2626',
        exhaustTipStyle: 'chrome',
        diffuserStyle: 'gt_fins',
        plateStyle: 'model',
        roofStyle: 'carbon',
        roofColor: '#10131a',
        sunroof: 'panoramic',
        headlightTint: 'clear',
        taillightTint: 'ruby'
      },
      defaultTuning: Object.assign({}, DEFAULT_TUNING)
    },

    // ================= EXTREME GROUP (500+ HP) =================
    {
      id: 'gt3',
      group: 'extreme',
      concept: 'corner',
      name: '911 GT3 RS',
      category: '후륜(RR) · 4.0L 수평대향 6기통 NA',
      cylindersLabel: '수평대향 6기통 (F6)',
      engineSpec: '4.0L 수평대향 6기통 고회전 자연흡기 (3,996cc)',
      desc: '[코너링 · RR] 스완넥 리어윙의 압도적 다운포스와 1,380kg 경량 섀시로 하이퍼 트랙 코너링 끝판왕에 선 퓨어 레이스 머신',
      drivetrain: 'RR',
      induction: 'na',
      inductionLabel: '자연흡기 NA',
      cylinders: 6,
      soundType: 'flat6_na',
      popcornStyle: 'exotic_bark',
      popcornIntensity: 0.88,
      mass: 1380,
      baseHP: 550,
      baseTorqueNm: 490,
      redline: 9000,
      idleRpm: 1050,
      enginePitchBase: 76,
      baseFrontGrip: 1.19,
      baseRearGrip: 1.18,
      baseTurnIn: 1.20,
      baseAero: 1.24,
      baseDriftBias: 30,
      baseSuspension: 74,
      suspensionType: 'gt_wishbone_multilink',
      suspensionLabel: '전륜 모터스포츠 위시본 / 후륜 5-링크 멀티링크',
      baseBrakeBalance: 57,
      baseFinalDrive: 32,
      transmissionLabel: '7PDK',
      transmissionName: '7PDK GT Sport',
      gearCount: 7,
      gearRatios: [0, 3.75, 2.38, 1.70, 1.34, 1.11, 0.96, 0.84],
      baseAeroDownforce: 76,
      defaultColor: '#dedbd2',
      colorName: '바이작 초크 그레이',
      style: {
        bodyLen: 4.48,
        bodyWidth: 1.94,
        bodyHeight: 1.14,
        wingStyle: 'swan',
        exhaustLayout: 'center',
        blowerScoop: false,
        noseSlope: 0.30,
        cabinBack: -0.10,
        wheelStyle: 'y_split',
        cabinSeats: '2',
        cabinLen: 0.98
      },
      defaultTuning: Object.assign({}, DEFAULT_TUNING)
    },
    {
      id: 'gtr',
      group: 'extreme',
      concept: 'drift',
      name: 'GT-R R35',
      category: '사륜(AWD) · 3.8L V6 트윈터보 (6기통)',
      cylindersLabel: 'V6 · 6기통',
      engineSpec: '3.8L V6 VR38DETT 트윈터보 (3,799cc)',
      desc: '[드리프트 · AWD] 리어 중심 AWD 토크 배분과 650마력 트윈터보 가속으로 고속 코너에서도 호쾌한 4륜 드리프트를 구사하는 머신',
      drivetrain: 'AWD',
      induction: 'turbo',
      inductionLabel: '터보 TURBO',
      cylinders: 6,
      soundType: 'v6_tt',
      popcornStyle: 'turbo_crackle',
      popcornIntensity: 0.96,
      mass: 1580,
      baseHP: 650,
      baseTorqueNm: 710,
      redline: 7400,
      idleRpm: 950,
      enginePitchBase: 58,
      baseFrontGrip: 1.08,
      baseRearGrip: 1.06,
      baseTurnIn: 1.06,
      baseAero: 1.00,
      baseDriftBias: 68,
      baseSuspension: 58,
      suspensionType: 'double_wishbone_multilink',
      suspensionLabel: '전륜 더블 위시본 / 후륜 알루미늄 멀티링크',
      baseBrakeBalance: 54,
      baseFinalDrive: 52,
      transmissionLabel: '6DCT',
      transmissionName: '6DCT GR6',
      gearCount: 6,
      gearRatios: [0, 4.06, 2.30, 1.60, 1.25, 1.00, 0.80],
      baseAeroDownforce: 48,
      defaultColor: '#1e40af',
      colorName: '베이사이드 블루',
      style: {
        bodyLen: 4.68,
        bodyWidth: 1.96,
        bodyHeight: 1.18,
        wingStyle: 'gt',
        exhaustLayout: 'quad',
        blowerScoop: false,
        noseSlope: 0.26,
        cabinBack: -0.22,
        wheelStyle: 'te37_6',
        cabinSeats: '4',
        cabinLen: 1.06
      },
      defaultTuning: Object.assign({}, DEFAULT_TUNING)
    },
    {
      id: 'huracan',
      group: 'extreme',
      concept: 'balance',
      name: 'V10 CORSA',
      category: '사륜(AWD) · 5.2L V10 자연흡기 (10기통)',
      cylindersLabel: 'V10 · 10기통',
      engineSpec: '5.2L V10 FSI 자연흡기 (5,204cc)',
      desc: '[밸런스 · AWD] 8,700 RPM 10기통 포효, 날카로운 미드십 균형감과 AWD 트랙션이 결합된 하이퍼카 클래스 올라운드 기준점',
      drivetrain: 'AWD',
      induction: 'na',
      inductionLabel: '자연흡기 NA',
      cylinders: 10,
      soundType: 'v10_na',
      popcornStyle: 'exotic_bark',
      popcornIntensity: 1.05,
      mass: 1450,
      baseHP: 645,
      baseTorqueNm: 615,
      redline: 8700,
      idleRpm: 1000,
      enginePitchBase: 86,
      baseFrontGrip: 1.10,
      baseRearGrip: 1.11,
      baseTurnIn: 1.11,
      baseAero: 1.14,
      baseDriftBias: 38,
      baseSuspension: 66,
      suspensionType: 'supercar_wishbone',
      suspensionLabel: '전·후륜 마그네라이드 더블 위시본',
      baseBrakeBalance: 57,
      baseFinalDrive: 47,
      transmissionLabel: '7DCT',
      transmissionName: '7DCT LDF',
      gearCount: 7,
      gearRatios: [0, 4.01, 2.67, 2.02, 1.59, 1.25, 1.01, 0.87],
      baseAeroDownforce: 64,
      defaultColor: '#84cc16',
      colorName: '베르데 만티스 라임',
      style: {
        bodyLen: 4.64,
        bodyWidth: 2.02,
        bodyHeight: 1.16,
        wingStyle: 'rally',
        exhaustLayout: 'center',
        blowerScoop: false,
        noseSlope: 0.5,
        cabinBack: 0.08,
        wheelStyle: 'petal_5',
        cabinSeats: '2',
        cabinLen: 1.07,
        wingScale: 0.98,
        trackOffset: -0.005,
        splitterScale: 1.45,
        cabinHeight: -0.045,
        dashToAxle: 0.14,
        frontOverhang: -0.01,
        hoodHeight: 0.11,
        noseTaper: 1.75,
        hoodCrown: 2.15,
        wingPosZ: -0.1,
        wingPosY: -0.035,
        diffuserWidth: 0.95,
        cabinRearLen: -0.07,
        cabinFrontAngle: 0.07,
        cabinRearAngle: -0.26,
        fenderFrontWidth: -0.03,
        fenderRearWidth: -0.035,
        rearOverhang: -0.14,
        trunkHeight: 0.055,
        trunkSlope: 0.115,
        trunkTaper: 1.05,
        diffuserColor: '#0b0e14',
        headlightTint: 'smoke',
        taillightTint: 'smoke'
      },
      defaultTuning: Object.assign({}, DEFAULT_TUNING)
    },
    {
      id: 'hellcat',
      group: 'extreme',
      concept: 'straight',
      name: 'HELLFIRE V8',
      category: '후륜(FR) · 6.2L V8 슈퍼차저 (8기통)',
      cylindersLabel: 'V8 · 8기통',
      engineSpec: '6.2L HEMI V8 슈퍼차저 (6,166cc)',
      desc: '[직진가속 · FR] 875마력·103kg·m 슈퍼차저 V8과 광폭 드래그 리어 그립·강화 직진 안정 서스펜션으로 중·고속 직선에서 압도적인 가속감을 뽑아내며 코너링은 묵직하게 세팅된 하이퍼 머슬 GT',
      drivetrain: 'FR',
      induction: 'supercharger',
      inductionLabel: '슈퍼차저 SC',
      cylinders: 8,
      soundType: 'v8_sc',
      popcornStyle: 'v8_thunder',
      popcornIntensity: 1.18,
      mass: 1690,
      baseHP: 875,
      baseTorqueNm: 1010,
      redline: 6800,
      idleRpm: 780,
      enginePitchBase: 48,
      baseFrontGrip: 1.02,
      baseRearGrip: 1.15,
      baseTurnIn: 0.96,
      baseAero: 0.96,
      baseDriftBias: 40,
      baseSuspension: 70,
      suspensionType: 'double_wishbone_multilink',
      suspensionLabel: '전륜 SLA 더블 위시본 / 후륜 5-링크 멀티링크',
      baseBrakeBalance: 60,
      baseFinalDrive: 76,
      transmissionLabel: '8AT',
      transmissionName: '8AT ZF 8HP90',
      gearCount: 8,
      gearRatios: [0, 4.71, 3.14, 2.10, 1.67, 1.29, 1.00, 0.84, 0.72],
      baseAeroDownforce: 46,
      defaultColor: '#111318',
      colorName: '제트 블랙',
      style: {
        bodyLen: 4.90,
        bodyWidth: 2.00,
        bodyHeight: 1.24,
        wingStyle: 'wicker',
        exhaustLayout: 'quad',
        blowerScoop: true,
        noseSlope: 0.16,
        cabinBack: -0.28,
        wheelStyle: 'muscle_5',
        cabinSeats: '4',
        cabinLen: 1.08
      },
      defaultTuning: Object.assign({}, DEFAULT_TUNING)
    },
    {
      id: 'ioniq6n',
      group: 'extreme',
      concept: 'balance',
      name: 'IONIQ 6 N',
      category: '사륜(AWD) · 듀얼 모터 전기 (84kWh)',
      cylindersLabel: '듀얼 모터 (EV)',
      engineSpec: '84kWh E-GMP 듀얼 모터 AWD (478kW · 650PS · 21,000RPM)',
      desc: '[밸런스 · AWD EV] 641마력/770Nm 듀얼 모터 즉각 토크와 1단 직결 가속, 2,200kg 무거운 차체에도 전자제어 서스펜션과 낮은 무게중심으로 정교한 코너링을 발휘하는 고성능 전기 스트림라이너 (최고속 257km/h)',
      drivetrain: 'AWD',
      induction: 'electric',
      inductionLabel: '전기 EV',
      cylinders: 0,
      soundType: 'ev_n_active',
      popcornStyle: 'none',
      popcornIntensity: 0,
      mass: 2200,
      baseHP: 641,
      baseTorqueNm: 770,
      redline: 21000,
      idleRpm: 0,
      enginePitchBase: 64,
      baseFrontGrip: 1.10,
      baseRearGrip: 1.09,
      baseTurnIn: 1.10,
      baseAero: 1.04,
      baseDriftBias: 44,
      baseSuspension: 74,
      suspensionType: 'macpherson_multilink',
      suspensionLabel: 'N 전자제어 스트로크 감응형 서스펜션 / 후륜 5-링크 멀티링크',
      baseBrakeBalance: 56,
      baseFinalDrive: 40,
      transmissionLabel: '1EV',
      transmissionName: 'EV 1단 직결 감속기 (Direct Drive)',
      gearCount: 1,
      gearRatios: [0, 2.53],
      baseAeroDownforce: 58,
      defaultColor: '#63a3d8',
      colorName: '퍼포먼스 블루 펄',
      style: {
        bodyLen: 4.94,
        bodyWidth: 1.94,
        bodyHeight: 1.38,
        lowerBodyHeight: -0.02,
        cabinHeight: -0.06,
        cabinLen: 1.24,
        cabinRearLen: 0.24,
        cabinFrontAngle: 0.08,
        cabinRearAngle: 0.14,
        cabinTumble: -0.05,
        cabinFrontCurve: 0.12,
        cabinRearCurve: 0.16,
        cabinRoofSlope: 0.06,
        noseSlope: 0.24,
        cabinBack: -0.10,
        dashToAxle: -0.04,
        frontOverhang: -0.02,
        hoodHeight: -0.02,
        noseTaper: 1.12,
        hoodCrown: 1.08,
        rearOverhang: 0.04,
        trunkHeight: -0.02,
        trunkSlope: 0.08,
        trunkTaper: 1.02,
        fenderFrontWidth: 0.03,
        fenderRearWidth: 0.045,
        wingStyle: 'ioniq_swan',
        wingScale: 1.04,
        wingPosZ: 0.04,
        wingPosY: 0.02,
        wheelStyle: 'multi_10',
        wheelScale: 1.02,
        wheelWidthScale: 1.0,
        rideHeightDelta: -0.015,
        camberDeg: -1.2,
        trackOffset: 0.02,
        windowTint: 88,
        splitterScale: 1.12,
        diffuserScale: 1.06,
        diffuserWidth: 1.04,
        diffuserHeight: 1.12,
        diffuserDepth: 1.05,
        exhaustLayout: 'none',
        exhaustScale: 0.5,
        exhaustLength: 0,
        exhaustSpacing: 0,
        exhaustPosY: 0,
        blowerScoop: false,
        hoodScoop: false,
        hoodStyle: 'clean',
        paintFinish: 'metallic',
        rimColor: '#1d222b',
        caliperColor: '#e11d48',
        diffuserColor: '#0a0d13',
        exhaustColor: '#0a0d13',
        diffuserStyle: 'gt_fins',
        cabinSeats: '4'
      },
      defaultTuning: Object.assign({}, DEFAULT_TUNING, { cg: 'low' })
    }
  ];

  // Backward-compatible reference list
  const TIRE_COMPOUNDS = [
    TUNING_OPTIONS.tire.offroad,
    TUNING_OPTIONS.tire.drift,
    TUNING_OPTIONS.tire.stock,
    TUNING_OPTIONS.tire.track
  ];

  const TUNING_PRESETS = {
    stock: {
      label: '순정 밸런스',
      apply() {
        return Object.assign({}, DEFAULT_TUNING);
      }
    },
    grip: {
      label: '트랙 그립',
      apply() {
        return {
          ecu: 'spurt',
          tire: 'track',
          suspension: 'hard',
          cg: 'low'
        };
      }
    },
    drift: {
      label: '드리프트',
      apply() {
        return {
          ecu: 'spurt',
          tire: 'drift',
          suspension: 'soft',
          cg: 'high'
        };
      }
    },
    highspeed: {
      label: '탑스피드',
      apply() {
        return {
          ecu: 'topspeed',
          tire: 'track',
          suspension: 'hard',
          cg: 'low'
        };
      }
    }
  };

  function sanitizeTuning(raw) {
    const t = raw || {};
    return {
      ecu: TUNING_OPTIONS.ecu[t.ecu] ? t.ecu : DEFAULT_TUNING.ecu,
      tire: TUNING_OPTIONS.tire[t.tire] ? t.tire : DEFAULT_TUNING.tire,
      suspension: TUNING_OPTIONS.suspension[t.suspension] ? t.suspension : DEFAULT_TUNING.suspension,
      cg: TUNING_OPTIONS.cg[t.cg] ? t.cg : DEFAULT_TUNING.cg
    };
  }

  function loadAllSaved() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveAll(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      // Ignore storage quota / private mode errors
    }
  }

  function getCar(id) {
    return CAR_DEFS.find((c) => c.id === id) || CAR_DEFS[0];
  }

  function getTuning(carId) {
    const car = getCar(carId);
    const all = loadAllSaved();
    return sanitizeTuning(all[car.id]);
  }

  function saveTuning(carId, tuning) {
    const car = getCar(carId);
    const all = loadAllSaved();
    all[car.id] = sanitizeTuning(tuning);
    saveAll(all);
  }

  const DEFAULT_GEAR_RATIOS = [0, 3.35, 2.24, 1.62, 1.24, 0.98, 0.80];

  function getGearRatios(car) {
    if (car && Array.isArray(car.gearRatios) && car.gearRatios.length >= 2 && car.gearRatios.length <= 9) {
      return car.gearRatios;
    }
    return DEFAULT_GEAR_RATIOS;
  }

  function getMaxGear(car) {
    return Math.max(1, Math.min(8, getGearRatios(car).length - 1));
  }

  function computeFinalDriveRatio(finalDriveVal) {
    const v = Math.max(4, Math.min(98, Number(finalDriveVal ?? 50)));
    return 5.00 + (2.50 - 5.00) * (v / 100);
  }

  function computeCarStats(carId, tuning) {
    const car = getCar(carId);
    const t = sanitizeTuning(tuning);
    const ecu = TUNING_OPTIONS.ecu[t.ecu];
    const tire = TUNING_OPTIONS.tire[t.tire];
    const susp = TUNING_OPTIONS.suspension[t.suspension];
    const cg = TUNING_OPTIONS.cg[t.cg];

    const effP = ApexGP.getEffectivePhysicsForCar ? ApexGP.getEffectivePhysicsForCar(car.id) : null;
    const gVeh = (effP && effP.globalVehicle) || (ApexGP.PhysicsConfig && ApexGP.PhysicsConfig.globalVehicle) || {};
    const gPow = gVeh.powerMult || 1.0;
    const gTq = gVeh.torqueMult || 1.0;
    const gMass = gVeh.massMult || 1.0;
    const gFrontGrip = gVeh.frontGripMult || 1.0;
    const effMassKg = Math.round(Math.max(650, car.mass * gMass));
    const hp = Math.round(car.baseHP * ecu.powerMult * gPow);
    const baseTq = car.baseTorqueNm || Math.round((car.baseHP * 7127) / (car.redline * 0.82));
    const torqueNm = Math.round(baseTq * ecu.powerMult * gPow * gTq);
    const torqueKgM = +(torqueNm / 9.80665).toFixed(1);
    const pwRatio = +(effMassKg / Math.max(1, hp)).toFixed(2);

    const effFinalDrive = Math.max(4, Math.min(98, (car.baseFinalDrive ?? 50) + ecu.finalDriveDelta));
    const effAero = Math.max(10, Math.min(98, Math.round((car.baseAeroDownforce ?? 50) * (gVeh.aeroMult || 1.0))));
    const effSusp = Math.max(15, Math.min(98, (car.baseSuspension ?? 58) + susp.suspDelta));
    const effDriftBias = Math.max(10, Math.min(95, (car.baseDriftBias ?? 45) + (gVeh.driftBiasDelta || 0)));
    const effBrakeBal = car.baseBrakeBalance ?? 56;

    // 1:1 Physics-Matched Straight-Line Simulator (exact js/physics.js equations, memoized!)
    const gr = getGearRatios(car);
    const maxGear = getMaxGear(car);
    const gRearGrip = gVeh.rearGripMult || 1.0;
    const gAero = gVeh.aeroMult || 1.0;
    const simKey = [
      car.id, car.drivetrain, car.induction, effMassKg, hp, torqueNm,
      car.redline, car.idleRpm, effFinalDrive, effAero, car.baseAero || 1,
      gAero.toFixed(2), (car.baseFrontGrip * gFrontGrip).toFixed(3), (car.baseRearGrip * gRearGrip).toFixed(3),
      (tire.peakGrip || 1.1).toFixed(3), ecu.id, (ecu.lowTorqueMult || 1).toFixed(2), (ecu.aeroDragMult || 1).toFixed(2),
      gr.slice(1, maxGear + 1).map((v) => Number(v).toFixed(2)).join(',')
    ].join('|');

    if (!computeCarStats._cache) computeCarStats._cache = Object.create(null);
    let simRes = computeCarStats._cache[simKey];
    if (!simRes) {
      const dt = 1 / 60;
      const wheelR = 0.335;
      const gAcc = 9.81;
      const fdRatio = computeFinalDriveRatio(effFinalDrive);
      const aeroNorm = Math.max(0.1, Math.min(0.95, (car.baseAeroDownforce ?? 50) / 100));
      const pMult = ecu.powerMult * gPow;
      const isAWD = car.drivetrain === 'AWD';
      const isFF = car.drivetrain === 'FF';
      const isMR = car.drivetrain === 'MR';
      const isRR = car.drivetrain === 'RR';
      const isRWD = !isAWD && !isFF;
      const baseTractionG = isAWD ? 1.24 : isRR ? 1.07 : isMR ? 0.99 : isRWD ? (car.concept === 'straight' ? 1.03 : 0.91) : 0.88;
      const drivenGrip = isAWD
        ? (car.baseFrontGrip * gFrontGrip + car.baseRearGrip * gRearGrip) * 0.5
        : isFF
          ? car.baseFrontGrip * gFrontGrip
          : car.baseRearGrip * gRearGrip;
      const tirePeak = tire.peakGrip || 1.10;
      const aeroAreaDrag = (0.31 + aeroNorm * 0.085) * (ecu.aeroDragMult || 1.0) * (0.7 + 0.3 * gAero);
      const hpDerTq = (car.baseHP * pMult * 7127) / (car.redline * 0.82);
      const specTq = (car.baseTorqueNm ? car.baseTorqueNm * pMult : hpDerTq) * gTq;
      const thrRate = car.induction === 'electric' ? 40 : car.induction === 'na' ? 22 : car.induction === 'supercharger' ? 20 : 14;
      const cClamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
      const cLerp = (a, b, f) => a + (b - a) * f;
      const wheelRpm = (gIdx, v) => Math.abs(((v / wheelR) * gr[gIdx] * fdRatio * 60) / (2 * Math.PI));
      const minEngRpm = (gIdx) => (gIdx <= 1 ? 0 : Math.max(car.idleRpm * 1.35, 1350 + (gIdx - 2) * 140));

      let vLong = 0, gear = 1, pendingGear = 1, shiftTimer = 0, shiftSwapped = true, autoCd = 0;
      let throttle = 0, rpm = car.idleRpm, boostPsi = 0, clutch = 0;
      let tElapsed = 0, t100 = null, t200 = null, maxKmh = 0, prevKmh = 0;

      for (let step = 0; step < 2100; step++) {
        const prevT = tElapsed;
        tElapsed += dt;
        if (autoCd > 0) autoCd = Math.max(0, autoCd - dt);
        throttle = cLerp(throttle, 1.0, cClamp(dt * thrRate, 0, 1));

        if (shiftTimer > 0) {
          shiftTimer = Math.max(0, shiftTimer - dt);
          const prog = 1 - shiftTimer / 0.11;
          if (prog >= 0.45 && !shiftSwapped) { gear = pendingGear; shiftSwapped = true; }
          const tgtR = wheelRpm(pendingGear, vLong);
          if (prog < 0.45) {
            clutch = cLerp(clutch, 0.06, cClamp(dt * 38, 0, 1));
            rpm = cLerp(rpm, cClamp(tgtR, car.idleRpm, car.redline), cClamp(dt * 14, 0, 1));
          } else {
            clutch = cLerp(clutch, cClamp((prog - 0.45) / 0.55, 0.08, 1), cClamp(dt * 34, 0, 1));
            rpm = cLerp(rpm, cClamp(tgtR, car.idleRpm, car.redline), cClamp(dt * 24, 0, 1));
          }
        } else {
          const wRpm = wheelRpm(gear, vLong);
          const cTgt = car.induction === 'electric' ? 1.0 : (gear === 1 && vLong < 4.5 ? cClamp(0.68 + (vLong / 4.5) * 0.32, 0.68, 1) : 1.0);
          clutch = cLerp(clutch, cTgt, cClamp(dt * 18, 0, 1));
          const freeR = car.idleRpm + throttle * (car.redline - car.idleRpm) * 0.85;
          rpm = cLerp(rpm, cClamp(cLerp(freeR, Math.max(car.idleRpm, wRpm), clutch), car.idleRpm, car.redline * 1.01), cClamp(dt * 24, 0, 1));
        }

        const rpmNorm = cClamp((rpm - car.idleRpm) / Math.max(car.redline - car.idleRpm, 1), 0, 1);
        if (car.induction === 'turbo') {
          const maxB = car.id === 'rx7' ? 1.65 : 1.38;
          const tB = throttle * cClamp((rpmNorm - 0.16) / 0.62, 0, 1) * maxB;
          boostPsi = cLerp(boostPsi, tB, cClamp(dt * (tB > boostPsi ? 4.0 : 7.5), 0, 1));
        } else if (car.induction === 'supercharger') {
          const maxB = car.id === 'hellcat' ? 1.3 : 1.05;
          boostPsi = cLerp(boostPsi, throttle * (0.35 + 0.65 * rpmNorm) * maxB, cClamp(dt * 14.0, 0, 1));
        }

        const isTallOD = gear < maxGear && gr[gear + 1] < 0.76;
        const upThresh = car.redline * (isTallOD ? 0.965 : 0.93);
        if (shiftTimer <= 0 && autoCd <= 0 && gear < maxGear && rpm >= upThresh) {
          if (wheelRpm(gear + 1, vLong) >= minEngRpm(gear + 1) * 1.15) {
            pendingGear = gear + 1; shiftTimer = 0.11; shiftSwapped = false; autoCd = 0.28;
          }
        }

        let tShape;
        if (car.induction === 'electric') {
          tShape = rpmNorm < 0.56
            ? 1.0
            : rpmNorm < 0.75
              ? cLerp(1.0, 0.36, (rpmNorm - 0.56) / 0.19)
              : cLerp(0.36, 0.24, cClamp((rpmNorm - 0.75) / 0.25, 0, 1));
        } else if (car.induction === 'na') tShape = 0.78 + 0.24 * Math.pow(rpmNorm, 0.68);
        else if (car.induction === 'supercharger') tShape = 0.90 + 0.16 * Math.sin(cClamp(rpmNorm * 1.05, 0, 1) * Math.PI * 0.78);
        else tShape = (0.74 + 0.24 * Math.sin(cClamp(rpmNorm * 1.12, 0, 1) * Math.PI * 0.85)) * (0.94 + boostPsi * 0.11);

        const ecuLowB = cLerp(ecu.lowTorqueMult || 1.0, 1.0, cClamp((rpmNorm - 0.35) / 0.50, 0, 1));
        const peakTq = car.induction === 'electric'
          ? specTq
          : cLerp(specTq, hpDerTq, cClamp((rpmNorm - 0.35) / 0.55, 0, 1));
        const isDiseng = shiftTimer > 0 && !shiftSwapped;
        const driveTq = isDiseng ? 0 : throttle * peakTq * tShape * ecuLowB * gr[gear] * fdRatio * 0.92 * (0.18 + 0.82 * clutch);

        const curWRpm = wheelRpm(gear, vLong);
        const isOverRed = shiftTimer <= 0 && (curWRpm >= car.redline * 0.985 || rpm >= car.redline * 0.988);
        let fDrive = isOverRed ? 0 : driveTq / wheelR;
        const downN = 0.5 * 1.225 * (0.45 + aeroNorm * 1.35) * (car.baseAero || 1.0) * gAero * vLong * vLong;
        const preAero = (downN / (effMassKg * gAcc)) * 0.45;
        if (fDrive > 0) {
          const cap = effMassKg * gAcc * baseTractionG * (tirePeak / 1.10) * drivenGrip * (1 + preAero * 0.45);
          if (fDrive > cap * 0.86) {
            const ex = (fDrive - cap * 0.86) / Math.max(cap * 0.14, 1);
            fDrive = cap * (0.86 + 0.14 * (1 - Math.exp(-ex)));
          }
        }
        const fAero = -0.5 * 1.225 * aeroAreaDrag * 2.15 * vLong * Math.abs(vLong);
        const fRoll = vLong > 0.15 ? -(0.024 * effMassKg * gAcc + vLong * 0.014 * effMassKg * 0.9) : 0;
        vLong = Math.max(0, vLong + ((fDrive + fAero + fRoll) / effMassKg) * dt);
        const kmh = vLong * 3.6;
        if (kmh > maxKmh) maxKmh = kmh;
        if (t100 === null && kmh >= 100) {
          const f = kmh > prevKmh ? cClamp((100 - prevKmh) / (kmh - prevKmh), 0, 1) : 1;
          t100 = +(prevT + dt * f).toFixed(2);
        }
        if (t200 === null && kmh >= 200) {
          const f = kmh > prevKmh ? cClamp((200 - prevKmh) / (kmh - prevKmh), 0, 1) : 1;
          t200 = +(prevT + dt * f).toFixed(2);
        }
        prevKmh = kmh;
      }

      simRes = {
        zeroToHundred: t100 !== null ? t100.toFixed(2) : '9.90',
        zeroToTwoHundred: t200 !== null ? t200.toFixed(2) : null,
        topSpeedKmh: Math.round(maxKmh)
      };
      if (Object.keys(computeCarStats._cache).length > 160) {
        computeCarStats._cache = Object.create(null);
      }
      computeCarStats._cache[simKey] = simRes;
    }

    const zeroToHundred = simRes.zeroToHundred;
    const zeroToTwoHundred = simRes.zeroToTwoHundred;
    const topSpeedKmh = simRes.topSpeedKmh;
    const zNum = parseFloat(zeroToHundred) || 5.0;
    const accelScore = Math.round(
      Math.min(99, Math.max(28, 128 - zNum * 15.5 + (topSpeedKmh - 220) * 0.12))
    );

    const gripScore = Math.round(
      Math.min(
        99,
        Math.max(
          35,
          tire.peakGrip * 46 +
            ((tire.gripTurnInMult || 1.0) - 1.0) * 42 +
            effAero * 0.22 +
            effSusp * 0.12 +
            (100 - effDriftBias) * 0.12 +
            (car.baseFrontGrip * gFrontGrip - 1.0) * 55 +
            (cg.turnInMult - 1.0) * 60
        )
      )
    );

    const driftScore = Math.round(
      Math.min(
        99,
        Math.max(
          35,
          effDriftBias * 0.44 +
            tire.slideRetention * 34 +
            ((tire.driftGripBoost || 1.0) - 1.0) * 58 +
            (car.drivetrain === 'FR' ? 14 : car.drivetrain === 'AWD' ? 8 : 5) +
            (75 - effBrakeBal) * 0.25 +
            (cg.deepDriftStab - 1.0) * 45
        )
      )
    );

    return {
      hp,
      torqueNm,
      torqueKgM,
      weightKg: effMassKg,
      pwRatio,
      redline: car.redline,
      gearCount: maxGear,
      transmissionLabel: car.transmissionLabel || `${maxGear}단`,
      transmissionName: car.transmissionName || `${maxGear}단 변속기`,
      topSpeedKmh,
      zeroToHundred,
      zeroToTwoHundred,
      accelScore,
      gripScore,
      driftScore
    };
  }

  ApexGP.Cars = {
    list: CAR_DEFS,
    groups: CAR_GROUPS,
    concepts: CAR_CONCEPTS,
    tuningOptions: TUNING_OPTIONS,
    suspensionArchitectures: SUSPENSION_ARCHITECTURES,
    defaultTuning: DEFAULT_TUNING,
    paints: PAINT_SWATCHES,
    tires: TIRE_COMPOUNDS,
    presets: TUNING_PRESETS,
    get: getCar,
    getTuning,
    saveTuning,
    sanitizeTuning,
    getGearRatios,
    getMaxGear,
    computeFinalDriveRatio,
    computeCarStats
  };
})();
