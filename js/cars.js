(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const STORAGE_KEY = 'apex_circuit_tuning_v1';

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

  const CAR_DEFS = [
    // ================= STANDARD GROUP (< 300 HP) =================
    {
      id: 'mx5',
      group: 'standard',
      name: 'MX-5',
      category: '후륜(FR) · 2.0L 직렬 4기통 NA',
      cylindersLabel: '직렬 4기통 (I4)',
      engineSpec: '2.0L 직렬 4기통 자연흡기 (1,998cc)',
      desc: '[후륜구동 · FR] 1,040kg 초경량 로드스터 차체와 50:50 무게배분으로 코너 진입 감각과 드리프트 입문에 최적인 펀카',
      drivetrain: 'FR',
      induction: 'na',
      inductionLabel: '자연흡기 NA',
      cylinders: 4,
      soundType: 'i4_na',
      popcornStyle: 'na_light',
      popcornIntensity: 0.62,
      mass: 1040,
      baseHP: 185,
      baseTorqueNm: 210,
      redline: 7600,
      idleRpm: 850,
      enginePitchBase: 62,
      baseFrontGrip: 1.06,
      baseRearGrip: 1.02,
      baseTurnIn: 1.16,
      baseAero: 0.82,
      defaultColor: '#d92626',
      style: {
        bodyLen: 3.96,
        bodyWidth: 1.76,
        bodyHeight: 1.14,
        wingStyle: 'lip',
        exhaustLayout: 'twin',
        blowerScoop: false,
        noseSlope: 0.24,
        cabinBack: -0.26
      },
      defaultTuning: {
        enginePower: 48,
        tireCompound: 0,
        driftBias: 54,
        suspension: 56,
        brakeBalance: 53,
        finalDrive: 44,
        aeroDownforce: 30
      }
    },
    {
      id: 'gt86',
      group: 'standard',
      name: 'GT86',
      category: '후륜(FR) · 2.4L 수평대향 4기통 NA',
      cylindersLabel: '수평대향 4기통 (B4)',
      engineSpec: '2.4L 수평대향 4기통 박서 NA (2,387cc)',
      desc: '[후륜구동 · FR] 낮은 무게중심의 박서 4기통과 매끈한 후륜 슬라이드 밸런스로 타쿠미 스타일 와인딩 드리프트에 최적화',
      drivetrain: 'FR',
      induction: 'na',
      inductionLabel: '자연흡기 NA',
      cylinders: 4,
      soundType: 'boxer4_na',
      popcornStyle: 'na_light',
      popcornIntensity: 0.68,
      mass: 1250,
      baseHP: 235,
      baseTorqueNm: 255,
      redline: 7500,
      idleRpm: 820,
      enginePitchBase: 58,
      baseFrontGrip: 1.05,
      baseRearGrip: 0.99,
      baseTurnIn: 1.12,
      baseAero: 0.88,
      defaultColor: '#d8dee9',
      style: {
        bodyLen: 4.26,
        bodyWidth: 1.80,
        bodyHeight: 1.16,
        wingStyle: 'lip',
        exhaustLayout: 'twin',
        blowerScoop: false,
        noseSlope: 0.22,
        cabinBack: -0.24
      },
      defaultTuning: {
        enginePower: 50,
        tireCompound: 0,
        driftBias: 60,
        suspension: 58,
        brakeBalance: 53,
        finalDrive: 45,
        aeroDownforce: 35
      }
    },
    {
      id: 's2k',
      group: 'standard',
      name: 'S2K VTEC',
      category: '후륜(FR) · 2.0L 직렬 4기통 하이캠 NA',
      cylindersLabel: '직렬 4기통 (I4)',
      engineSpec: '2.0L 직렬 4기통 VTEC 자연흡기 (1,997cc)',
      desc: '[후륜구동 · FR] 9,000 RPM까지 뻗는 고회전 VTEC 캠 전환 사운드와 날카로운 프론트 미드십 회두성을 갖춘 경량 퓨어 머신',
      drivetrain: 'FR',
      induction: 'na',
      inductionLabel: '자연흡기 NA',
      cylinders: 4,
      soundType: 'i4_vtec',
      popcornStyle: 'na_light',
      popcornIntensity: 0.74,
      mass: 1230,
      baseHP: 255,
      baseTorqueNm: 225,
      redline: 9000,
      idleRpm: 950,
      enginePitchBase: 72,
      baseFrontGrip: 1.07,
      baseRearGrip: 1.03,
      baseTurnIn: 1.15,
      baseAero: 0.90,
      defaultColor: '#eab308',
      style: {
        bodyLen: 4.14,
        bodyWidth: 1.78,
        bodyHeight: 1.15,
        wingStyle: 'gt',
        exhaustLayout: 'twin',
        blowerScoop: false,
        noseSlope: 0.26,
        cabinBack: -0.28
      },
      defaultTuning: {
        enginePower: 52,
        tireCompound: 1,
        driftBias: 48,
        suspension: 64,
        brakeBalance: 55,
        finalDrive: 42,
        aeroDownforce: 42
      }
    },
    {
      id: 'wrx',
      group: 'standard',
      name: 'WRX STI',
      category: '사륜(AWD) · 2.0L 수평대향 4기통 터보',
      cylindersLabel: '수평대향 4기통 (B4)',
      engineSpec: '2.0L 수평대향 4기통 트윈스크롤 터보 (1,994cc)',
      desc: '[사륜구동 · AWD] 특유의 부등장 배기(박서 럼블)와 사륜구동 트랙션으로 연석·저그립 노면에서도 안정적으로 밀어붙이는 랠리 세단',
      drivetrain: 'AWD',
      induction: 'turbo',
      inductionLabel: '터보 TURBO',
      cylinders: 4,
      soundType: 'boxer4_t',
      popcornStyle: 'rally_antilag',
      popcornIntensity: 0.98,
      mass: 1460,
      baseHP: 295,
      baseTorqueNm: 420,
      redline: 7800,
      idleRpm: 860,
      enginePitchBase: 54,
      baseFrontGrip: 1.05,
      baseRearGrip: 1.06,
      baseTurnIn: 1.04,
      baseAero: 0.96,
      defaultColor: '#1d6feb',
      style: {
        bodyLen: 4.46,
        bodyWidth: 1.82,
        bodyHeight: 1.28,
        wingStyle: 'rally',
        exhaustLayout: 'quad',
        blowerScoop: false,
        hoodScoop: true,
        noseSlope: 0.16,
        cabinBack: -0.18
      },
      defaultTuning: {
        enginePower: 50,
        tireCompound: 1,
        driftBias: 44,
        suspension: 56,
        brakeBalance: 57,
        finalDrive: 46,
        aeroDownforce: 48
      }
    },
    {
      id: 'avante_n',
      group: 'standard',
      name: '아반트N',
      category: '전륜(FF) · 2.0L 직렬 4기통 터보',
      cylindersLabel: '직렬 4기통 (I4)',
      engineSpec: '2.0L 직렬 4기통 T-GDi 터보 (1,998cc)',
      desc: '[전륜구동 · FF] 전자식 차동제한장치(e-LSD)와 우렁찬 N 팝콘 배기음, 가속 시 미약한 언더스티어와 민첩한 코너 탈출감을 갖춘 고성능 전륜 스포츠 세단',
      drivetrain: 'FF',
      induction: 'turbo',
      inductionLabel: '터보 TURBO',
      cylinders: 4,
      soundType: 'i4_na',
      popcornStyle: 'n_machinegun',
      popcornIntensity: 1.20,
      mass: 1450,
      baseHP: 280,
      baseTorqueNm: 392,
      redline: 6800,
      idleRpm: 880,
      enginePitchBase: 60,
      baseFrontGrip: 1.09,
      baseRearGrip: 1.03,
      baseTurnIn: 1.14,
      baseAero: 0.96,
      defaultColor: '#38bdf8',
      style: {
        bodyLen: 4.56,
        bodyWidth: 1.84,
        bodyHeight: 1.24,
        wingStyle: 'gt',
        exhaustLayout: 'twin',
        blowerScoop: false,
        noseSlope: 0.21,
        cabinBack: -0.22
      },
      defaultTuning: {
        enginePower: 52,
        tireCompound: 1,
        driftBias: 38,
        suspension: 64,
        brakeBalance: 60,
        finalDrive: 48,
        aeroDownforce: 46
      }
    },

    // ================= PERFORMANCE GROUP (300 ~ 500 HP) =================
    {
      id: 'rx7',
      group: 'performance',
      name: 'RX-7 FD3S',
      category: '후륜(FR) · 1.3L 2로터 트윈터보 (로터리)',
      cylindersLabel: '2로터 로터리 (13B)',
      engineSpec: '1.3L 13B-REW 2로터 시퀀셜 트윈터보 (1,308cc)',
      desc: '[후륜구동 · FR] 9,200 RPM까지 매끄럽게 치솟는 2로터 방켈 로터리 회전감, 중후반 터보 서지와 시그니처 후적음이 살아있는 와인딩 머신',
      drivetrain: 'FR',
      induction: 'turbo',
      inductionLabel: '로터리 터보',
      cylinders: 2,
      soundType: 'rotary_t',
      popcornStyle: 'rotary_gunshot',
      popcornIntensity: 1.22,
      mass: 1260,
      baseHP: 420,
      baseTorqueNm: 440,
      redline: 9200,
      idleRpm: 1150,
      enginePitchBase: 80,
      baseFrontGrip: 1.07,
      baseRearGrip: 1.01,
      baseTurnIn: 1.15,
      baseAero: 0.96,
      defaultColor: '#d92626',
      style: {
        bodyLen: 4.32,
        bodyWidth: 1.82,
        bodyHeight: 1.16,
        wingStyle: 'gt',
        exhaustLayout: 'twin',
        blowerScoop: false,
        noseSlope: 0.25,
        cabinBack: -0.22
      },
      defaultTuning: {
        enginePower: 52,
        tireCompound: 0,
        driftBias: 68,
        suspension: 62,
        brakeBalance: 53,
        finalDrive: 42,
        aeroDownforce: 45
      }
    },
    {
      id: 'exige',
      group: 'performance',
      name: 'EXIGE V6',
      category: '후륜(MR) · 3.5L V6 슈퍼차저 (6기통)',
      cylindersLabel: 'V6 · 6기통',
      engineSpec: '3.5L V6 24V 슈퍼차저 미드십 (3,456cc)',
      desc: '[후륜구동 · MR] 1,130kg 초경량 미드십 섀시에 6기통 슈퍼차저의 즉각적 토크와 민첩한 코너링 속도를 결합한 트랙 스페셜',
      drivetrain: 'MR',
      induction: 'supercharger',
      inductionLabel: '슈퍼차저 SC',
      cylinders: 6,
      soundType: 'v6_sc',
      popcornStyle: 'sc_burble',
      popcornIntensity: 0.90,
      mass: 1130,
      baseHP: 440,
      baseTorqueNm: 450,
      redline: 7800,
      idleRpm: 950,
      enginePitchBase: 66,
      baseFrontGrip: 1.13,
      baseRearGrip: 1.11,
      baseTurnIn: 1.18,
      baseAero: 1.14,
      defaultColor: '#059669',
      style: {
        bodyLen: 4.18,
        bodyWidth: 1.84,
        bodyHeight: 1.14,
        wingStyle: 'swan',
        exhaustLayout: 'center',
        blowerScoop: false,
        noseSlope: 0.28,
        cabinBack: 0.02
      },
      defaultTuning: {
        enginePower: 52,
        tireCompound: 2,
        driftBias: 35,
        suspension: 74,
        brakeBalance: 55,
        finalDrive: 46,
        aeroDownforce: 68
      }
    },
    {
      id: 'boss_v8',
      group: 'performance',
      name: 'BOSS 5.0 V8',
      category: '후륜(FR) · 5.0L V8 자연흡기 (8기통)',
      cylindersLabel: 'V8 · 8기통',
      engineSpec: '5.0L 크로스플레인 V8 자연흡기 (4,951cc)',
      desc: '[후륜구동 · FR] 낮고 묵직한 아메리칸 8기통 럼블 사운드와 선형적인 대배기량 자연흡기 토크로 파워슬라이드가 쉬운 FR 머슬 쿠페',
      drivetrain: 'FR',
      induction: 'na',
      inductionLabel: 'V8 자연흡기 NA',
      cylinders: 8,
      soundType: 'v8_na',
      popcornStyle: 'v8_thunder',
      popcornIntensity: 1.12,
      mass: 1650,
      baseHP: 470,
      baseTorqueNm: 560,
      redline: 7400,
      idleRpm: 750,
      enginePitchBase: 44,
      baseFrontGrip: 1.03,
      baseRearGrip: 1.01,
      baseTurnIn: 1.00,
      baseAero: 0.90,
      defaultColor: '#eab308',
      style: {
        bodyLen: 4.74,
        bodyWidth: 1.92,
        bodyHeight: 1.24,
        wingStyle: 'lip',
        exhaustLayout: 'quad',
        blowerScoop: false,
        noseSlope: 0.16,
        cabinBack: -0.28
      },
      defaultTuning: {
        enginePower: 52,
        tireCompound: 1,
        driftBias: 58,
        suspension: 56,
        brakeBalance: 55,
        finalDrive: 50,
        aeroDownforce: 40
      }
    },
    {
      id: 'm4',
      group: 'performance',
      name: 'M4 GT',
      category: '후륜(FR) · 3.0L 직렬 6기통 트윈터보',
      cylindersLabel: '직렬 6기통 (I6)',
      engineSpec: '3.0L 직렬 6기통 트윈터보 (2,993cc)',
      desc: '[후륜구동 · FR] 탄탄한 섀시 강성과 직렬 6기통 트윈터보의 풍부한 중속 토크, 예측 가능한 리어 슬라이드가 돋보이는 GT 쿠페',
      drivetrain: 'FR',
      induction: 'turbo',
      inductionLabel: '터보 TURBO',
      cylinders: 6,
      soundType: 'i6_tt',
      popcornStyle: 'turbo_crackle',
      popcornIntensity: 1.04,
      mass: 1520,
      baseHP: 495,
      baseTorqueNm: 650,
      redline: 7600,
      idleRpm: 900,
      enginePitchBase: 64,
      baseFrontGrip: 1.05,
      baseRearGrip: 1.02,
      baseTurnIn: 1.08,
      baseAero: 0.92,
      defaultColor: '#ea580c',
      style: {
        bodyLen: 4.6,
        bodyWidth: 1.88,
        bodyHeight: 1.22,
        wingStyle: 'lip',
        exhaustLayout: 'quad',
        blowerScoop: false,
        noseSlope: 0.18,
        cabinBack: -0.35
      },
      defaultTuning: {
        enginePower: 50,
        tireCompound: 0,
        driftBias: 64,
        suspension: 60,
        brakeBalance: 54,
        finalDrive: 44,
        aeroDownforce: 40
      }
    },

    // ================= EXTREME GROUP (500+ HP) =================
    {
      id: 'gt3',
      group: 'extreme',
      name: '911 GT3 RS',
      category: '후륜(RR) · 4.0L 수평대향 6기통 NA',
      cylindersLabel: '수평대향 6기통 (F6)',
      engineSpec: '4.0L 수평대향 6기통 고회전 자연흡기 (3,996cc)',
      desc: '[후륜구동 · RR] 9,000 RPM 메탈릭 박서 사운드와 막강한 리어 다운포스, 예리한 트레일 브레이킹 밸런스를 갖춘 퓨어 트랙 머신',
      drivetrain: 'RR',
      induction: 'na',
      inductionLabel: '자연흡기 NA',
      cylinders: 6,
      soundType: 'flat6_na',
      popcornStyle: 'exotic_bark',
      popcornIntensity: 0.88,
      mass: 1410,
      baseHP: 540,
      baseTorqueNm: 470,
      redline: 9000,
      idleRpm: 1050,
      enginePitchBase: 76,
      baseFrontGrip: 1.09,
      baseRearGrip: 1.12,
      baseTurnIn: 1.14,
      baseAero: 1.22,
      defaultColor: '#d8dee9',
      style: {
        bodyLen: 4.46,
        bodyWidth: 1.9,
        bodyHeight: 1.18,
        wingStyle: 'swan',
        exhaustLayout: 'center',
        blowerScoop: false,
        noseSlope: 0.28,
        cabinBack: -0.1
      },
      defaultTuning: {
        enginePower: 52,
        tireCompound: 2,
        driftBias: 32,
        suspension: 70,
        brakeBalance: 56,
        finalDrive: 48,
        aeroDownforce: 72
      }
    },
    {
      id: 'gtr',
      group: 'extreme',
      name: 'GT-R R35',
      category: '사륜(AWD) · 3.8L V6 트윈터보 (6기통)',
      cylindersLabel: 'V6 · 6기통',
      engineSpec: '3.8L V6 VR38DETT 트윈터보 (3,799cc)',
      desc: '[사륜구동 · AWD] 전자식 사륜구동의 압도적인 런치 트랙션과 직선 가속, 어떤 코너에서도 묵직하게 밀고 나가는 플래그십 GT-R',
      drivetrain: 'AWD',
      induction: 'turbo',
      inductionLabel: '터보 TURBO',
      cylinders: 6,
      soundType: 'v6_tt',
      popcornStyle: 'turbo_crackle',
      popcornIntensity: 0.96,
      mass: 1620,
      baseHP: 600,
      baseTorqueNm: 652,
      redline: 7400,
      idleRpm: 950,
      enginePitchBase: 58,
      baseFrontGrip: 1.04,
      baseRearGrip: 1.07,
      baseTurnIn: 1.0,
      baseAero: 1.0,
      defaultColor: '#1d6feb',
      style: {
        bodyLen: 4.55,
        bodyWidth: 1.92,
        bodyHeight: 1.24,
        wingStyle: 'gt',
        exhaustLayout: 'quad',
        blowerScoop: false,
        noseSlope: 0.22,
        cabinBack: -0.25
      },
      defaultTuning: {
        enginePower: 55,
        tireCompound: 1,
        driftBias: 42,
        suspension: 55,
        brakeBalance: 58,
        finalDrive: 50,
        aeroDownforce: 50
      }
    },
    {
      id: 'huracan',
      group: 'extreme',
      name: 'V10 CORSA',
      category: '사륜(AWD) · 5.2L V10 자연흡기 (10기통)',
      cylindersLabel: 'V10 · 10기통',
      engineSpec: '5.2L V10 FSI 자연흡기 (5,204cc)',
      desc: '[사륜구동 · AWD] 10기통 특유의 8,700 RPM 하이피치 스크림과 즉각적인 페달 응답성, 강렬한 오버런 팝콘 배기음을 자랑하는 슈퍼카',
      drivetrain: 'AWD',
      induction: 'na',
      inductionLabel: '자연흡기 NA',
      cylinders: 10,
      soundType: 'v10_na',
      popcornStyle: 'exotic_bark',
      popcornIntensity: 1.05,
      mass: 1440,
      baseHP: 640,
      baseTorqueNm: 600,
      redline: 8700,
      idleRpm: 1000,
      enginePitchBase: 86,
      baseFrontGrip: 1.1,
      baseRearGrip: 1.11,
      baseTurnIn: 1.12,
      baseAero: 1.18,
      defaultColor: '#eab308',
      style: {
        bodyLen: 4.48,
        bodyWidth: 1.98,
        bodyHeight: 1.12,
        wingStyle: 'gt',
        exhaustLayout: 'center',
        blowerScoop: false,
        noseSlope: 0.3,
        cabinBack: 0.05
      },
      defaultTuning: {
        enginePower: 55,
        tireCompound: 2,
        driftBias: 36,
        suspension: 68,
        brakeBalance: 57,
        finalDrive: 52,
        aeroDownforce: 68
      }
    },
    {
      id: 'hellcat',
      group: 'extreme',
      name: 'HELLFIRE V8',
      category: '후륜(FR) · 6.2L V8 슈퍼차저 (8기통)',
      cylindersLabel: 'V8 · 8기통',
      engineSpec: '6.2L HEMI V8 슈퍼차저 (6,166cc)',
      desc: '[후륜구동 · FR] 낮고 우렁찬 대배기량 8기통 중저음 베이스 위에 블로워 와인이 얹히는 720마력 88kg·m 토크의 압도적 헤비 머슬카',
      drivetrain: 'FR',
      induction: 'supercharger',
      inductionLabel: '슈퍼차저 SC',
      cylinders: 8,
      soundType: 'v8_sc',
      popcornStyle: 'v8_thunder',
      popcornIntensity: 1.18,
      mass: 1780,
      baseHP: 720,
      baseTorqueNm: 881,
      redline: 6800,
      idleRpm: 780,
      enginePitchBase: 48,
      baseFrontGrip: 1.02,
      baseRearGrip: 1.01,
      baseTurnIn: 0.96,
      baseAero: 0.88,
      defaultColor: '#27272a',
      style: {
        bodyLen: 4.78,
        bodyWidth: 1.98,
        bodyHeight: 1.28,
        wingStyle: 'lip',
        exhaustLayout: 'quad',
        blowerScoop: true,
        noseSlope: 0.14,
        cabinBack: -0.3
      },
      defaultTuning: {
        enginePower: 54,
        tireCompound: 1,
        driftBias: 60,
        suspension: 52,
        brakeBalance: 56,
        finalDrive: 55,
        aeroDownforce: 38
      }
    }
  ];

  const TIRE_COMPOUNDS = [
    { id: 0, name: '드리프트 컴파운드', peakGrip: 1.00, slideRetention: 0.86, slipPeakDeg: 8.0 },
    { id: 1, name: '스포츠 컴파운드', peakGrip: 1.12, slideRetention: 0.80, slipPeakDeg: 6.5 },
    { id: 2, name: '세미슬릭 컴파운드', peakGrip: 1.24, slideRetention: 0.74, slipPeakDeg: 5.5 }
  ];

  const TUNING_PRESETS = {
    stock: {
      label: '순정 밸런스',
      apply(car) {
        return Object.assign({}, car.defaultTuning);
      }
    },
    grip: {
      label: '타임어택 그립',
      apply() {
        return {
          enginePower: 75,
          tireCompound: 2,
          driftBias: 20,
          suspension: 78,
          brakeBalance: 60,
          finalDrive: 46,
          aeroDownforce: 82
        };
      }
    },
    drift: {
      label: '드리프트 스펙',
      apply() {
        return {
          enginePower: 72,
          tireCompound: 0,
          driftBias: 82,
          suspension: 65,
          brakeBalance: 48,
          finalDrive: 34,
          aeroDownforce: 25
        };
      }
    },
    highspeed: {
      label: '최고속 롱기어',
      apply() {
        return {
          enginePower: 92,
          tireCompound: 2,
          driftBias: 32,
          suspension: 68,
          brakeBalance: 62,
          finalDrive: 86,
          aeroDownforce: 22
        };
      }
    }
  };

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
    const saved = all[car.id] || {};
    return Object.assign({}, car.defaultTuning, saved);
  }

  function saveTuning(carId, tuning) {
    const car = getCar(carId);
    const all = loadAllSaved();
    all[car.id] = Object.assign({}, car.defaultTuning, tuning);
    saveAll(all);
  }

  function computeCarStats(carId, tuning) {
    const car = getCar(carId);
    const t = Object.assign({}, car.defaultTuning, tuning || {});
    const tire = TIRE_COMPOUNDS[t.tireCompound] || TIRE_COMPOUNDS[1];

    const powerMult = 0.85 + (t.enginePower / 100) * 0.37; // 0.85 .. 1.22
    const hp = Math.round(car.baseHP * powerMult);
    const baseTq = car.baseTorqueNm || Math.round((car.baseHP * 7127) / (car.redline * 0.82));
    const torqueNm = Math.round(baseTq * powerMult);
    const torqueKgM = +(torqueNm / 9.80665).toFixed(1);
    const pwRatio = +(car.mass / Math.max(1, hp)).toFixed(2);

    // Top speed depends on HP, final drive, and aero drag
    const gearScale = 0.88 + (t.finalDrive / 100) * 0.24; // 0.88 .. 1.12
    const aeroDragPenalty = 1 - (t.aeroDownforce / 100) * 0.085;
    const topSpeedKmh = Math.round(
      246 * Math.pow(hp / 520, 0.31) * gearScale * aeroDragPenalty
    );

    // 0-100 km/h estimate across 185 ~ 720+ HP
    const accelFactor = (hp / car.mass) * (car.drivetrain === 'AWD' ? 1.12 : 1.0);
    const shortGearBonus = 1 + (0.5 - t.finalDrive / 100) * 0.14;
    const zeroToHundred = Math.max(
      2.3,
      Math.min(8.5, +(1.18 / (accelFactor * shortGearBonus)).toFixed(1))
    );

    // Acceleration rating score (0..100)
    const accelScore = Math.round(
      Math.min(
        99,
        Math.max(28, accelFactor * 175 + (50 - t.finalDrive) * 0.16)
      )
    );

    // Cornering grip score (0..100)
    const gripScore = Math.round(
      Math.min(
        99,
        Math.max(
          38,
          tire.peakGrip * 46 +
            t.aeroDownforce * 0.22 +
            t.suspension * 0.12 +
            (100 - t.driftBias) * 0.12 +
            (car.baseFrontGrip - 1.0) * 55
        )
      )
    );

    // Drift control score (0..100)
    const driftScore = Math.round(
      Math.min(
        99,
        Math.max(
          35,
          t.driftBias * 0.44 +
            tire.slideRetention * 34 +
            (car.drivetrain === 'FR' ? 14 : car.drivetrain === 'AWD' ? 8 : 5) +
            (75 - t.brakeBalance) * 0.25
        )
      )
    );

    return {
      hp,
      torqueNm,
      torqueKgM,
      weightKg: car.mass,
      pwRatio,
      redline: car.redline,
      topSpeedKmh,
      zeroToHundred,
      accelScore,
      gripScore,
      driftScore
    };
  }

  ApexGP.Cars = {
    list: CAR_DEFS,
    groups: CAR_GROUPS,
    paints: PAINT_SWATCHES,
    tires: TIRE_COMPOUNDS,
    presets: TUNING_PRESETS,
    get: getCar,
    getTuning,
    saveTuning,
    computeCarStats
  };
})();
