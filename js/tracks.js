(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const UP = new THREE.Vector3(0, 1, 0);

  function createCirclePoints(cx, cz, radius, count) {
    const pts = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * radius, 0, Math.sin(a) * radius + cz]);
    }
    return pts;
  }

  // ================= PROVING GROUND (OPEN SQUARE TEST ARENA) SURFACE EVALUATOR =================
  const PROVING_GROUND_HALF = 176;
  const PROVING_GROUND_ZONES = [
    { id: 'runway',     label: '고속 직선 · 제동',   x0: -22,  x1: 22,   z0: -158, z1: 158,  color: '#38bdf8' },
    { id: 'speedbump',  label: '과속방지턱 (6연속)',  x0: -82,  x1: -46,  z0: -124, z1: 36,   color: '#facc15' },
    { id: 'washboard',  label: '연속 범프 (14연속)',  x0: -148, x1: -104, z0: -130, z1: 42,   color: '#fb923c' },
    { id: 'hill_mod',   label: '완만 언덕 (10%)',    x0: 46,   x1: 86,   z0: -120, z1: 40,   color: '#4ade80' },
    { id: 'hill_steep', label: '급경사 언덕 (16%)',  x0: 106,  x1: 146,  z0: -110, z1: 30,   color: '#22c55e' },
    { id: 'skidpad',    label: '드리프트 원선회',    cx: -96,  cz: 112,  r: 46,              color: '#a78bfa' },
    { id: 'slalom',     label: '슬라럼 · 회피기동',  x0: 48,   x1: 148,  z0: 64,   z1: 152,  color: '#f472b6' },
    { id: 'offroad',    label: '오프로드 비포장',    x0: 52,   x1: 154,  z0: -162, z1: -124, color: '#d97706' }
  ];
  const PROVING_SPEED_BUMP_ZS = [-110, -84, -58, -32, -6, 20];

  // C2-continuous quintic smoothstep (zero slope AND zero curvature kink at hill base & shoulder!)
  function _pgSmoothBlend(x, lo, hi, margin) {
    if (x <= lo || x >= hi) return { v: 0, dv: 0 };
    if (x < lo + margin) {
      const u = (x - lo) / margin;
      return {
        v: u * u * u * (10 - 15 * u + 6 * u * u),
        dv: (30 * u * u * (1 - u) * (1 - u)) / margin
      };
    }
    if (x > hi - margin) {
      const u = (hi - x) / margin;
      return {
        v: u * u * u * (10 - 15 * u + 6 * u * u),
        dv: -(30 * u * u * (1 - u) * (1 - u)) / margin
      };
    }
    return { v: 1, dv: 0 };
  }

  function _pgHillEval(u, maxH, spanLen, climbFrac) {
    if (u <= 0 || u >= 1) return { h: 0, dhDz: 0 };
    if (u < climbFrac) {
      const t = u / climbFrac;
      const h = maxH * 0.5 * (1 - Math.cos(Math.PI * t));
      const dhDu = maxH * 0.5 * Math.sin(Math.PI * t) * (Math.PI / climbFrac);
      return { h, dhDz: dhDu / spanLen };
    }
    if (u > 1 - climbFrac) {
      const t = (1 - u) / climbFrac;
      const h = maxH * 0.5 * (1 - Math.cos(Math.PI * t));
      const dhDu = -maxH * 0.5 * Math.sin(Math.PI * t) * (Math.PI / climbFrac);
      return { h, dhDz: dhDu / spanLen };
    }
    return { h: maxH, dhDz: 0 };
  }

  function sampleProvingGroundSurface(x, z) {
    let y = 0;
    let slopeX = 0;
    let slopeZ = 0;
    let bump = 0;
    let bumpSlopeX = 0;
    let bumpSlopeZ = 0;
    let surface = 'asphalt';

    // 1) Moderate Test Hill (East-Inner: X in [30, 94], 22m C2 smooth side aprons, Z in [-124, +44], maxY = 3.2m)
    if (x > 30 && x < 94 && z > -124 && z < 44) {
      const bx = _pgSmoothBlend(x, 30, 94, 22.0);
      const u = (z - -124) / 168;
      const hl = _pgHillEval(u, 3.2, 168, 0.42);
      y += bx.v * hl.h;
      slopeX += bx.dv * hl.h;
      slopeZ += bx.v * hl.dhDz;
    }

    // 2) Steep Test Hill (East-Outer: X in [98, 170], 28m C2 smooth side aprons, Z in [-114, +34], maxY = 4.6m)
    if (x > 98 && x < 170 && z > -114 && z < 34) {
      const bx = _pgSmoothBlend(x, 98, 170, 28.0);
      const u = (z - -114) / 148;
      const hl = _pgHillEval(u, 4.6, 148, 0.44);
      y += bx.v * hl.h;
      slopeX += bx.dv * hl.h;
      slopeZ += bx.v * hl.dhDz;
    }

    // 3) Korean Standard Speed-Bump Lane (6 sequential speed bumps: 11cm tall, 3.8m wide, X in [-83, -45])
    if (x > -83 && x < -45 && z > -120 && z < 30) {
      const bx = _pgSmoothBlend(x, -83, -45, 2.2);
      const halfW = 1.9;
      const bumpH = 0.11;
      for (let i = 0; i < PROVING_SPEED_BUMP_ZS.length; i++) {
        const dz = z - PROVING_SPEED_BUMP_ZS[i];
        if (Math.abs(dz) < halfW) {
          const u = (dz + halfW) / (2 * halfW);
          const s = Math.sin(Math.PI * u);
          const hVal = bumpH * s * s;
          const dhDz = bumpH * Math.sin(2 * Math.PI * u) * (Math.PI / (2 * halfW));
          y += bx.v * hVal;
          slopeX += bx.dv * hVal;
          slopeZ += bx.v * dhDz;
          bump = Math.max(bump, bx.v * s * 0.72);
          bumpSlopeZ += bx.v * dhDz;
          surface = 'kerb';
          break;
        }
      }
    }

    // 4) Continuous Washboard Bump Zone (14 rhythmic bumps: 11.6cm peak-to-trough, 11.5m wavelength)
    if (x > -149 && x < -103 && z > -128 && z < 38) {
      const bx = _pgSmoothBlend(x, -149, -103, 3.0);
      const bz = _pgSmoothBlend(z, -128, 38, 6.0);
      const waveLen = 11.5;
      const phase = ((z + 128) / waveLen) * Math.PI * 2;
      const amp = 0.058;
      const wave = amp * (1 - Math.cos(phase));
      const dWaveDz = amp * Math.sin(phase) * ((Math.PI * 2) / waveLen);
      const env = bx.v * bz.v;
      y += env * wave;
      slopeX += bx.dv * bz.v * wave;
      slopeZ += bx.v * (bz.dv * wave + bz.v * dWaveDz);
      bump = Math.max(bump, env * (0.30 + 0.50 * (0.5 - 0.5 * Math.cos(phase))));
      bumpSlopeZ += env * dWaveDz;
    }

    // 5) SE Off-Road Dirt/Gravel Zone (X in [52, 154], Z in [-162, -124])
    if (x >= 52 && x <= 154 && z >= -162 && z <= -124) {
      surface = 'offtrack';
      const gWave = 0.036 * Math.sin(x * 0.22) * Math.cos(z * 0.24);
      y += gWave;
      slopeX += 0.036 * 0.22 * Math.cos(x * 0.22) * Math.cos(z * 0.24);
      slopeZ += -0.036 * 0.24 * Math.sin(x * 0.22) * Math.sin(z * 0.24);
      bump = Math.max(bump, 0.20);
    }

    return { y, slopeX, slopeZ, bump, bumpSlopeX, bumpSlopeZ, surface };
  }

  const TRACK_DEFS = [
    {
      id: 'apex_gp',
      name: 'APEX GP 서킷',
      badge: 'GP CIRCUIT',
      subtitle: '고속 스트레이트 & 테크니컬 헤어핀 GP 레이아웃',
      theme: 'daylight',
      isSkidpad: false,
      raceLaps: 2,
      width: 15.0,
      runoffWidth: 5.5,
      wallOffset: 13.8,
      samples: 520,
      brakingZones: [
        { s: 0.145, label: 'T1 헤어핀' },
        { s: 0.485, label: 'T5 고속 스위퍼' },
        { s: 0.725, label: 'T7 시케인' }
      ],
      controlPoints: [
        [0, 0, -175],
        [0, 0, 0],
        [0, 0, 215],
        [42, 0, 338],
        [138, 0, 348],
        [188, 0, 250],
        [156, 0, 132],
        [228, 0, 36],
        [350, 0, 26],
        [446, 0, -35],
        [462, 0, -165],
        [375, 0, -268],
        [248, 0, -286],
        [192, 0, -206],
        [124, 0, -208],
        [62, 0, -278],
        [-10, 0, -268]
      ]
    },
    {
      id: 'sunset_touge',
      name: '선셋 테크니컬 서킷',
      badge: 'SUNSET TOUGE',
      subtitle: '연속 스위치백 & 드리프트에 최적화된 노을 서킷',
      theme: 'sunset',
      isSkidpad: false,
      raceLaps: 2,
      width: 13.6,
      runoffWidth: 4.8,
      wallOffset: 12.2,
      samples: 460,
      brakingZones: [
        { s: 0.14, label: 'T1 업힐 헤어핀' },
        { s: 0.42, label: 'T3 스위치백' },
        { s: 0.78, label: 'T6 파이널 시케인' }
      ],
      controlPoints: [
        [0, 0.0, -135],
        [0, 0.0, 0],
        [0, 0.5, 155],
        [54, 2.0, 248],
        [142, 3.8, 232],
        [162, 5.2, 138],
        [92, 6.2, 70],
        [114, 6.6, -24],
        [218, 5.6, -54],
        [292, 4.0, -135],
        [252, 2.2, -242],
        [145, 1.3, -246],
        [96, 0.9, -172],
        [36, 0.2, -216],
        [-18, 0.0, -182]
      ]
    },
    {
      id: 'winding_pass',
      name: '아키나 와인딩 패스',
      badge: 'TOUGE WINDING',
      subtitle: '고저차 24m · 연속 헤어핀과 짧은 테크니컬 코너 위주의 마운틴 와인딩',
      theme: 'daylight',
      isSkidpad: false,
      raceLaps: 3,
      width: 11.4,
      runoffWidth: 2.0,
      wallOffset: 8.2,
      samples: 560,
      maxCruise: 62,
      brakingZones: [
        { s: 0.10, label: 'T1 업힐 헤어핀' },
        { s: 0.45, label: 'T6 정상 크레스트' },
        { s: 0.72, label: 'T9 다운힐 스위치백' }
      ],
      controlPoints: [
        [0, 0.0, -90],
        [0, 0.0, 0],
        [0, 0.6, 95],
        [54, 3.8, 174],
        [134, 7.2, 152],
        [146, 10.6, 78],
        [216, 14.2, 52],
        [270, 17.6, 118],
        [346, 21.2, 108],
        [368, 24.0, 26],
        [298, 22.8, -32],
        [356, 19.2, -108],
        [308, 15.0, -184],
        [224, 11.2, -142],
        [184, 7.4, -214],
        [110, 4.0, -228],
        [72, 1.6, -158],
        [16, 0.3, -166]
      ]
    },
    {
      id: 'highspeed_ring',
      name: '스피드웨이 GP',
      badge: 'HIGH SPEED',
      subtitle: '초장거리 직선 2개 & 300km/h+ 고속 스위퍼 중심의 초고속 서킷',
      theme: 'daylight',
      isSkidpad: false,
      raceLaps: 2,
      width: 16.5,
      runoffWidth: 6.0,
      wallOffset: 15.0,
      samples: 640,
      maxCruise: 98,
      brakingZones: [
        { s: 0.19, label: 'T1 고속 시케인' },
        { s: 0.64, label: 'T3 백스트레이트 시케인' },
        { s: 0.82, label: 'T4 파라볼리카' }
      ],
      controlPoints: [
        [0, 0.0, -240],
        [0, 0.0, 0],
        [0, 0.0, 290],
        [0, 0.2, 465],
        [48, 0.4, 520],
        [105, 0.6, 488],
        [165, 1.2, 525],
        [295, 2.2, 495],
        [378, 2.8, 365],
        [395, 2.4, 140],
        [395, 1.5, -120],
        [392, 0.8, -320],
        [340, 0.4, -405],
        [235, 0.2, -395],
        [135, 0.0, -425],
        [32, 0.0, -375]
      ]
    },
    {
      id: 'drift_pad',
      name: '드리프트 연습장 (SKIDPAD)',
      badge: 'DRIFT SKIDPAD',
      subtitle: '연속 원선회 드리프트·카운터 스티어 연습 전용 와이드 원형 코스',
      theme: 'daylight',
      isSkidpad: true,
      raceLaps: 5,
      width: 18.5,
      runoffWidth: 6.0,
      wallOffset: 15.2,
      samples: 240,
      brakingZones: [],
      controlPoints: createCirclePoints(-62, 0, 62, 16)
    },
    {
      id: 'proving_ground',
      name: '에이펙스 드라이빙 센터 (연습장)',
      badge: 'PROVING GROUND',
      subtitle: '360×360m 대형 네모 연습장 · 과속방지턱·연속범프·오르막/내리막 언덕·드리프트·슬라럼·오프로드',
      theme: 'daylight',
      isSkidpad: false,
      isOpenArena: true,
      arenaHalfSize: PROVING_GROUND_HALF,
      arenaZones: PROVING_GROUND_ZONES,
      speedBumpZs: PROVING_SPEED_BUMP_ZS,
      raceLaps: 5,
      width: 24.0,
      runoffWidth: 4.0,
      wallOffset: PROVING_GROUND_HALF,
      samples: 320,
      brakingZones: [],
      controlPoints: [
        [0, 0, -135],
        [0, 0, 0],
        [0, 0, 140],
        [95, 0, 140],
        [152, 0, 95],
        [152, 0, -95],
        [95, 0, -148],
        [-95, 0, -148],
        [-152, 0, -95],
        [-152, 0, 95],
        [-95, 0, 148],
        [-30, 0, 145],
        [-22, 0, -135]
      ]
    },

    {
      id: 'seoul_ring',
      name: '서울 외곽 고속화도로',
      badge: 'SEOUL EXPRESS',
      subtitle: '야간 · 약 6km 편도 포인트-투-포인트 고저차·범프 고속화도로 (기본 1L)',
      theme: 'night',
      isSkidpad: false,
      isPointToPoint: true,
      raceLaps: 1,
      width: 17.5,
      runoffWidth: 2.8,
      wallOffset: 11.2,
      samples: 900,
      maxCruise: 108,
      brakingZones: [
        { s: 0.25, label: '판교 JC 고속 스위퍼' },
        { s: 0.56, label: '한강 교량 S커브' },
        { s: 0.80, label: '일산 대교 진입 곡선' }
      ],
      controlPoints: [
        [0, 0.0, 0],
        [0, 12.0, 540],
        [0, 28.0, 1110],
        [78, 16.0, 1560],
        [305, 34.0, 1925],
        [670, 44.0, 2110],
        [1170, 22.0, 2125],
        [1695, 38.0, 2090],
        [2125, 14.0, 1910],
        [2425, 29.0, 1570],
        [2490, 18.0, 1145],
        [2400, 8.0, 730],
        [2215, 15.0, 350],
        [2065, 0.0, 0]
      ],
      bumps: [
        { s: 0.11, widthM: 22, height: 0.19 },
        { s: 0.22, widthM: 23, height: 0.22 },
        { s: 0.34, widthM: 21, height: 0.20 },
        { s: 0.45, widthM: 25, height: 0.27 },
        { s: 0.58, widthM: 22, height: 0.21 },
        { s: 0.69, widthM: 24, height: 0.24 },
        { s: 0.80, widthM: 21, height: 0.18 },
        { s: 0.91, widthM: 24, height: 0.23 }
      ]
    },
    {
      id: 'seoul_downtown',
      name: '서울 시내',
      badge: 'SEOUL CITY',
      subtitle: '강남·테헤란로 도심 직각 교차로 중심의 1km 콤팩트 시가지 서킷 (기본 3L)',
      theme: 'city_day',
      isSkidpad: false,
      raceLaps: 3,
      width: 12.6,
      runoffWidth: 1.8,
      wallOffset: 8.4,
      noOfftrack: true,
      samples: 400,
      maxCruise: 68,
      brakingZones: [
        { s: 0.16, label: 'T1 강남역 사거리' },
        { s: 0.46, label: 'T4 테헤란로 직각' },
        { s: 0.78, label: 'T7 광화문 교차로' }
      ],
      controlPoints: [
        [0, 0.0, -78],
        [0, 0.0, 0],
        [0, 0.0, 126],
        [12, 0.0, 139],
        [115, 0.0, 139],
        [128, 0.0, 126],
        [128, 0.0, 64],
        [140, 0.0, 52],
        [210, 0.0, 52],
        [223, 0.0, 38],
        [223, 0.0, -87],
        [210, 0.0, -100],
        [104, 0.0, -100],
        [91, 0.0, -112],
        [91, 0.0, -148],
        [78, 0.0, -161],
        [12, 0.0, -161],
        [0, 0.0, -148]
      ]
    },
    (() => {
      const uphillPts = [
        [0, 0.0, 0],
        [0, 14.0, 210],
        [84, 34.0, 348],
        [192, 52.0, 282],
        [138, 72.0, 156],
        [252, 92.0, 90],
        [384, 114.0, 198],
        [480, 134.0, 108],
        [408, 152.0, -24],
        [534, 170.0, -132],
        [684, 184.0, -48],
        [816, 189.0, 96],
        [1008, 196.0, 264],
        [1224, 214.0, 450],
        [1368, 236.0, 516],
        [1458, 260.0, 396],
        [1362, 282.0, 264],
        [1506, 296.0, 174],
        [1650, 290.0, 282],
        [1758, 308.0, 162],
        [1662, 326.0, 18],
        [1818, 342.0, -114],
        [1998, 355.0, -54]
      ];
      const bumps = [
        { s: 0.07, widthM: 18, height: 0.17 },
        { s: 0.13, widthM: 19, height: 0.21 },
        { s: 0.20, widthM: 18, height: 0.18 },
        { s: 0.27, widthM: 20, height: 0.24 },
        { s: 0.34, widthM: 18, height: 0.18 },
        { s: 0.40, widthM: 19, height: 0.20 },
        { s: 0.52, widthM: 20, height: 0.22 },
        { s: 0.59, widthM: 18, height: 0.19 },
        { s: 0.66, widthM: 21, height: 0.25 },
        { s: 0.72, widthM: 18, height: 0.17 },
        { s: 0.79, widthM: 20, height: 0.22 },
        { s: 0.85, widthM: 18, height: 0.19 },
        { s: 0.90, widthM: 19, height: 0.20 },
        { s: 0.95, widthM: 18, height: 0.16 }
      ];
      return {
        id: 'pibanryeong_uphill',
        name: '피반령 고개 (업힐)',
        badge: 'TOUGE UPHILL',
        subtitle: '야간 · 약 4km 급경사 업힐 와인딩 · 교량 직선, 고저차 355m, 다수 노면 범프 (기본 1L)',
        theme: 'night',
        isSkidpad: false,
        isPointToPoint: true,
        raceLaps: 1,
        width: 11.4,
        runoffWidth: 2.2,
        wallOffset: 8.4,
        samples: 1520,
        maxCruise: 66,
        bridgeRange: [0.43, 0.51],
        brakingZones: [
          { s: 0.14, label: 'T2 헤어핀' },
          { s: 0.53, label: '교량 끝 급커브' },
          { s: 0.82, label: '정상 스위치백' }
        ],
        controlPoints: uphillPts,
        bumps
      };
    })(),
    (() => {
      const downhillPts = [
        [0, 0.0, 0],
        [0, 14.0, 210],
        [84, 34.0, 348],
        [192, 52.0, 282],
        [138, 72.0, 156],
        [252, 92.0, 90],
        [384, 114.0, 198],
        [480, 134.0, 108],
        [408, 152.0, -24],
        [534, 170.0, -132],
        [684, 184.0, -48],
        [816, 189.0, 96],
        [1008, 196.0, 264],
        [1224, 214.0, 450],
        [1368, 236.0, 516],
        [1458, 260.0, 396],
        [1362, 282.0, 264],
        [1506, 296.0, 174],
        [1650, 290.0, 282],
        [1758, 308.0, 162],
        [1662, 326.0, 18],
        [1818, 342.0, -114],
        [1998, 355.0, -54]
      ].reverse();
      const bumps = [
        { s: 0.05, widthM: 18, height: 0.16 },
        { s: 0.10, widthM: 19, height: 0.20 },
        { s: 0.15, widthM: 18, height: 0.19 },
        { s: 0.21, widthM: 20, height: 0.22 },
        { s: 0.28, widthM: 18, height: 0.17 },
        { s: 0.34, widthM: 21, height: 0.25 },
        { s: 0.41, widthM: 18, height: 0.19 },
        { s: 0.48, widthM: 20, height: 0.22 },
        { s: 0.60, widthM: 19, height: 0.20 },
        { s: 0.66, widthM: 18, height: 0.18 },
        { s: 0.73, widthM: 20, height: 0.24 },
        { s: 0.80, widthM: 18, height: 0.18 },
        { s: 0.87, widthM: 19, height: 0.21 },
        { s: 0.93, widthM: 18, height: 0.17 }
      ];
      return {
        id: 'pibanryeong_downhill',
        name: '피반령 고개 (다운힐)',
        badge: 'TOUGE DOWNHILL',
        subtitle: '야간 · 약 4km 급경사 다운힐 와인딩 · 고저차 355m 하강, 교량 직선, 범프 (기본 1L)',
        theme: 'night',
        isSkidpad: false,
        isPointToPoint: true,
        raceLaps: 1,
        width: 11.4,
        runoffWidth: 2.2,
        wallOffset: 8.4,
        samples: 1520,
        maxCruise: 68,
        bridgeRange: [0.49, 0.57],
        brakingZones: [
          { s: 0.18, label: '정상 하강 헤어핀' },
          { s: 0.45, label: '교량 진입 브레이킹' },
          { s: 0.84, label: '하단 종착 헤어핀' }
        ],
        controlPoints: downhillPts,
        bumps
      };
    })(),
    {
      id: 'coastal_bay',
      name: '코스트라인 랠리 (해안 · 모래 · 시내)',
      badge: 'COASTAL RALLY',
      subtitle: '가변 노폭(10~24m) · 해안 절벽 · 모래 오프로드 · 해변 시가지 믹스 (약 2.0km · 기본 2L)',
      theme: 'coastal',
      isSkidpad: false,
      raceLaps: 2,
      width: 14.2,
      runoffWidth: 4.8,
      wallOffset: 12.6,
      samples: 520,
      surfaceZones: [
        { from: 0.44, to: 0.52, type: 'sand', density: 0.45 },
        { from: 0.52, to: 0.64, type: 'sand', density: 1.0 },
        { from: 0.64, to: 0.72, type: 'sand', density: 0.50 }
      ],
      widthZones: [
        { s: 0.00, w: 15.5 },
        { s: 0.22, w: 11.0 },
        { s: 0.44, w: 24.0 },
        { s: 0.68, w: 22.0 },
        { s: 0.75, w: 10.2 },
        { s: 0.90, w: 11.4 }
      ],
      bumps: [
        { s: 0.47, widthM: 18, height: 0.34 },
        { s: 0.55, widthM: 22, height: 0.42 },
        { s: 0.63, widthM: 18, height: 0.36 },
        { s: 0.69, widthM: 16, height: 0.30 }
      ],
      brakingZones: [
        { s: 0.19, label: '절벽 진입 클라임' },
        { s: 0.42, label: '광폭 백사장 오프로드' },
        { s: 0.72, label: '협소 해안 시가지' },
        { s: 0.88, label: '시가지 시케인' }
      ],
      controlPoints: [
        [-155, 2.0, -210],
        [-155, 2.0, -10],
        [-145, 7.5, 195],
        [-55, 16.0, 305],
        [95, 17.5, 315],
        [215, 9.0, 260],
        [260, 2.2, 130],
        [235, 1.5, 5],
        [270, 1.7, -140],
        [225, 2.4, -275],
        [90, 6.2, -330],
        [-25, 4.8, -255],
        [-75, 3.0, -345],
        [-165, 2.2, -305]
      ]
    },
    {
      id: 'alpine_rally',
      name: '알파인 마운틴 랠리',
      badge: 'MOUNTAIN RALLY',
      subtitle: '가변 노폭(9.8~17.5m) · 급경사 업/다운힐 · 60% 포장 / 40% 비포장 오프로드 (약 1.5km · 기본 2L)',
      theme: 'alpine_rally',
      isSkidpad: false,
      raceLaps: 2,
      width: 12.8,
      runoffWidth: 4.2,
      wallOffset: 11.4,
      samples: 460,
      maxCruise: 66,
      surfaceZones: [
        { from: 0.35, to: 0.46, type: 'gravel', density: 0.45 },
        { from: 0.46, to: 0.64, type: 'gravel', density: 1.0 },
        { from: 0.64, to: 0.75, type: 'gravel', density: 0.50 }
      ],
      widthZones: [
        { s: 0.00, w: 13.8 },
        { s: 0.28, w: 10.6 },
        { s: 0.38, w: 9.8 },
        { s: 0.54, w: 17.5 },
        { s: 0.70, w: 10.2 },
        { s: 0.86, w: 14.5 }
      ],
      bumps: [
        { s: 0.37, widthM: 14, height: 0.32 },
        { s: 0.48, widthM: 18, height: 0.44 },
        { s: 0.60, widthM: 16, height: 0.38 },
        { s: 0.71, widthM: 15, height: 0.30 }
      ],
      brakingZones: [
        { s: 0.25, label: '급경사 업힐 헤어핀' },
        { s: 0.35, label: '협소 산악 오프로드' },
        { s: 0.54, label: '광폭 그래블 볼' },
        { s: 0.82, label: '계곡 하단 헤어핀' }
      ],
      controlPoints: [
        [-20, 2.0, -125],
        [-20, 2.0, 5],
        [25, 11.0, 125],
        [115, 22.5, 175],
        [185, 33.5, 100],
        [120, 39.0, 15],
        [190, 44.5, -75],
        [140, 38.0, -180],
        [40, 25.5, -210],
        [-50, 16.5, -165],
        [-135, 11.5, -205],
        [-175, 6.5, -110],
        [-135, 3.0, -25]
      ]
    }
  ];

  function buildTrack(def) {
    const isClosed = !def.isPointToPoint;
    const vectors = def.controlPoints.map(
      (p) => new THREE.Vector3(p[0], p[1], p[2])
    );
    const curve = new THREE.CatmullRomCurve3(vectors, isClosed, 'centripetal', 0.5);
    const n = def.samples;

    // Sample uniformly by arc-length using getSpacedPoints
    const rawPts = curve.getSpacedPoints(isClosed ? n : n - 1);
    // Closed: rawPts has n+1 entries where last == first; Open: rawPts has n entries from start to end
    const points = isClosed ? rawPts.slice(0, n) : rawPts.slice(0, n);
    const totalLength = curve.getLength();
    const wrapOrClamp = (idx) => (isClosed ? ((idx % n) + n) % n : Math.max(0, Math.min(n - 1, idx)));
    const ds = totalLength / (isClosed ? n : Math.max(1, n - 1));

    // Bake physical road bumps into points[i].y and normalized bumpProfile[i] before tangent computation
    const bumpProfile = new Float32Array(n);
    const bumpSpecs = Array.isArray(def.bumps)
      ? def.bumps.map((b) => ({
          sM: Math.max(0, Math.min(1, b.s || 0)) * totalLength,
          halfW: (b.widthM || 14) * 0.5,
          h: b.height || 0.5
        }))
      : [];
    if (Array.isArray(def.bumps) && def.bumps.length > 0) {
      def.bumps.forEach((b) => {
        const centerIdx = Math.round(Math.max(0, Math.min(1, b.s || 0)) * (n - 1));
        const halfSamples = Math.max(1, Math.round(((b.widthM || 14) * 0.5) / Math.max(ds, 0.5)));
        const h = b.height || 0.45;
        for (let off = -halfSamples; off <= halfSamples; off++) {
          const idx = wrapOrClamp(centerIdx + off);
          const u = (off + halfSamples) / Math.max(1, halfSamples * 2);
          const shape = Math.sin(Math.PI * u);
          points[idx].y += h * shape * shape;
          if (shape > bumpProfile[idx]) {
            bumpProfile[idx] = Math.min(1.35, shape * (h / 0.5));
          }
        }
      });
    }

    // Compute tangents, right vectors, cumulative arc lengths
    const tangents = new Array(n);
    const rights = new Array(n);
    const cumLengths = new Array(n);
    let accLen = 0;

    for (let i = 0; i < n; i++) {
      const prev = points[wrapOrClamp(i - 1)];
      const next = points[wrapOrClamp(i + 1)];
      const t = new THREE.Vector3().subVectors(next, prev);
      t.normalize();
      tangents[i] = t;

      const r = new THREE.Vector3().crossVectors(t, UP).normalize();
      rights[i] = r;

      if (i > 0) {
        accLen += points[i].distanceTo(points[i - 1]);
      }
      cumLengths[i] = accLen;
    }

    // Compute signed curvature (positive = turning right, negative = turning left)
    const curvatures = new Array(n);
    for (let i = 0; i < n; i++) {
      const tPrev = tangents[wrapOrClamp(i - 2)];
      const tNext = tangents[wrapOrClamp(i + 2)];
      // Cross product Y gives signed turn rate
      const crossY = tPrev.z * tNext.x - tPrev.x * tNext.z;
      curvatures[i] = crossY / (4 * ds);
    }

    // Smooth curvatures with simple 5-tap box filter
    const smoothCurv = new Array(n);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let k = -2; k <= 2; k++) {
        sum += curvatures[wrapOrClamp(i + k)];
      }
      smoothCurv[i] = sum / 5;
    }

    // Compute ideal speed profile (m/s) for racing line & AI pacing
    const idealSpeed = new Array(n);
    const maxCruise = def.maxCruise || 74; // ~266 km/h default, higher on speedway
    const latGrip = 14.4; // m/s^2 reference cornering
    for (let i = 0; i < n; i++) {
      const k = Math.max(Math.abs(smoothCurv[i]), 0.0004);
      idealSpeed[i] = Math.min(maxCruise, Math.sqrt(latGrip / k));
    }
    // Backward pass (braking zones)
    const maxBrakeDecel = 14.5;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = n - 1; i >= 0; i--) {
        if (!isClosed && i === n - 1) continue;
        const nextIdx = wrapOrClamp(i + 1);
        const vNext = idealSpeed[nextIdx];
        const vAllowed = Math.sqrt(vNext * vNext + 2 * maxBrakeDecel * ds);
        if (vAllowed < idealSpeed[i]) {
          idealSpeed[i] = vAllowed;
        }
      }
    }
    // Forward pass (acceleration out of corners)
    const maxAccel = 8.8;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++) {
        if (!isClosed && i === 0) continue;
        const prevIdx = wrapOrClamp(i - 1);
        const vPrev = idealSpeed[prevIdx];
        const vAllowed = Math.sqrt(vPrev * vPrev + 2 * maxAccel * ds);
        if (vAllowed < idealSpeed[i]) {
          idealSpeed[i] = vAllowed;
        }
      }
    }

    // Identify start index (0 for open point-to-point tracks; closest to origin for closed circuits)
    let startIndex = 0;
    if (isClosed) {
      let bestOriginDist = Infinity;
      for (let i = 0; i < n; i++) {
        const p = points[i];
        const d = p.x * p.x + p.z * p.z;
        if (d < bestOriginDist) {
          bestOriginDist = d;
          startIndex = i;
        }
      }
    }

    // Precompute kerb flags: inner kerb on tight/medium corners, outer exit kerb slightly downstream
    const kerbLeft = new Array(n).fill(false);
    const kerbRight = new Array(n).fill(false);
    const kerbThresh = 0.0095;
    for (let i = 0; i < n; i++) {
      const c = smoothCurv[i];
      if (Math.abs(c) > kerbThresh) {
        if (c > 0) {
          kerbRight[i] = true;
          kerbLeft[wrapOrClamp(i + 6)] = true;
        } else {
          kerbLeft[i] = true;
          kerbRight[wrapOrClamp(i + 6)] = true;
        }
      }
    }

    // Compute normalized progress s (0 at startIndex, increasing 0..1 along track direction)
    const sValues = new Array(n);
    for (let i = 0; i < n; i++) {
      if (isClosed) {
        const shifted = (i - startIndex + n) % n;
        sValues[i] = shifted / n;
      } else {
        sValues[i] = i / Math.max(1, n - 1);
      }
    }

    // Minimap & elevation bounds
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < n; i++) {
      const p = points[i];
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const elevationSpan = Math.round(maxY - minY);

    const halfWidth = def.width * 0.5;
    const kerbWidth = 1.15;
    const halfWidths = new Float32Array(n);
    const wallOffsets = new Float32Array(n);
    const baseWallMargin = Math.max(2.6, (def.wallOffset || halfWidth + 3.5) - halfWidth);
    const wZones = Array.isArray(def.widthZones) && def.widthZones.length >= 2
      ? def.widthZones.slice().sort((a, b) => a.s - b.s)
      : null;
    const evalHalfWidthAt = (sVal) => {
      if (!wZones) return halfWidth;
      const s = ((sVal % 1) + 1) % 1;
      const m = wZones.length;
      let k0 = m - 1;
      for (let k = 0; k < m; k++) {
        if (wZones[k].s <= s) k0 = k;
      }
      const k1 = (k0 + 1) % m;
      const s0 = wZones[k0].s;
      let s1 = wZones[k1].s;
      let sCur = s;
      if (k1 === 0) {
        s1 += 1.0;
        if (sCur < s0) sCur += 1.0;
      }
      const span = Math.max(1e-4, s1 - s0);
      const u = Math.max(0, Math.min(1, (sCur - s0) / span));
      const mu = 0.5 - 0.5 * Math.cos(u * Math.PI);
      return (wZones[k0].w + (wZones[k1].w - wZones[k0].w) * mu) * 0.5;
    };
    for (let i = 0; i < n; i++) {
      const hw = evalHalfWidthAt(sValues[i]);
      halfWidths[i] = hw;
      wallOffsets[i] = hw + baseWallMargin;
    }

    // Lazy-built spatial hash grid for O(1) track spline nearest-sample fallback
    const CELL_SIZE = 24;
    const INV_CELL = 1 / CELL_SIZE;
    let gridMap = null;
    const ensureGridMap = () => {
      if (def.isOpenArena) return null;
      if (gridMap) return gridMap;
      gridMap = new Map();
      for (let i = 0; i < n; i++) {
        const p = points[i];
        const cx = Math.floor(p.x * INV_CELL);
        const cz = Math.floor(p.z * INV_CELL);
        const key = ((cx & 0xffff) << 16) | (cz & 0xffff);
        let bucket = gridMap.get(key);
        if (!bucket) {
          bucket = [];
          gridMap.set(key, bucket);
        }
        bucket.push(i);
      }
      return gridMap;
    };
    const queryGridNearest = (qx, qz) => {
      const gm = ensureGridMap();
      if (!gm) return -1;
      const gcx = Math.floor(qx * INV_CELL);
      const gcz = Math.floor(qz * INV_CELL);
      let gBestIdx = -1;
      let gBestDSq = Infinity;
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const bucket = gm.get((((gcx + ox) & 0xffff) << 16) | ((gcz + oz) & 0xffff));
          if (!bucket) continue;
          for (let b = 0; b < bucket.length; b++) {
            const idx = bucket[b];
            const p = points[idx];
            const dx = qx - p.x;
            const dz = qz - p.z;
            const dSq = dx * dx + dz * dz;
            if (dSq < gBestDSq) {
              gBestDSq = dSq;
              gBestIdx = idx;
            }
          }
        }
      }
      if (gBestIdx >= 0) return gBestIdx;
      for (let ox = -2; ox <= 2; ox++) {
        for (let oz = -2; oz <= 2; oz++) {
          if (Math.abs(ox) <= 1 && Math.abs(oz) <= 1) continue;
          const bucket = gm.get((((gcx + ox) & 0xffff) << 16) | ((gcz + oz) & 0xffff));
          if (!bucket) continue;
          for (let b = 0; b < bucket.length; b++) {
            const idx = bucket[b];
            const p = points[idx];
            const dx = qx - p.x;
            const dz = qz - p.z;
            const dSq = dx * dx + dz * dz;
            if (dSq < gBestDSq) {
              gBestDSq = dSq;
              gBestIdx = idx;
            }
          }
        }
      }
      return gBestIdx;
    };

    const track = {
      id: def.id,
      name: def.name,
      badge: def.badge || 'CIRCUIT',
      subtitle: def.subtitle,
      theme: def.theme,
      isSkidpad: !!def.isSkidpad,
      isOpenArena: !!def.isOpenArena,
      arenaHalfSize: def.arenaHalfSize || 0,
      arenaZones: def.arenaZones || null,
      speedBumpZs: def.speedBumpZs || null,
      sampleArenaSurface: def.isOpenArena ? sampleProvingGroundSurface : null,
      sampleHeight: def.isOpenArena ? (x, z) => sampleProvingGroundSurface(x, z).y : null,
      isPointToPoint: !!def.isPointToPoint,
      raceLaps: def.raceLaps || 3,
      width: def.width,
      halfWidth,
      halfWidths,
      wallOffsets,
      kerbWidth,
      runoffWidth: def.runoffWidth,
      wallOffset: def.wallOffset,
      noOfftrack: !!def.noOfftrack,
      samples: n,
      totalLength,
      ds,
      startIndex,
      points,
      tangents,
      rights,
      curvatures: smoothCurv,
      idealSpeed,
      kerbLeft,
      kerbRight,
      sValues,
      bumps: def.bumps || [],
      bumpProfile,
      bridgeRange: def.bridgeRange || null,
      surfaceZones: Array.isArray(def.surfaceZones) ? def.surfaceZones : null,
      getSurfaceTypeAt(sVal) {
        const zones = def.surfaceZones;
        if (!zones || zones.length === 0) return 'asphalt';
        const s = ((sVal % 1) + 1) % 1;
        for (let i = 0; i < zones.length; i++) {
          const z = zones[i];
          if (z.from <= z.to) {
            if (s >= z.from && s <= z.to) return z.type || 'asphalt';
          } else {
            if (s >= z.from || s <= z.to) return z.type || 'asphalt';
          }
        }
        return 'asphalt';
      },
      getSurfaceDensityAt(sVal) {
        const zones = def.surfaceZones;
        if (!zones || zones.length === 0) return 0;
        const s = ((sVal % 1) + 1) % 1;
        for (let i = 0; i < zones.length; i++) {
          const z = zones[i];
          if (z.from <= z.to) {
            if (s >= z.from && s <= z.to) return z.density !== undefined ? z.density : 0.7;
          } else {
            if (s >= z.from || s <= z.to) return z.density !== undefined ? z.density : 0.7;
          }
        }
        return 0;
      },
      netElevationDelta: Math.round(points[n - 1].y - points[0].y),
      brakingZones: def.brakingZones,
      maxElevation: maxY,
      elevationSpan,
      bounds: def.isOpenArena
        ? { minX: -def.arenaHalfSize, maxX: def.arenaHalfSize, minZ: -def.arenaHalfSize, maxZ: def.arenaHalfSize }
        : { minX, maxX, minZ, maxZ },

      sampleCornerHeight(wx, wz, baseInfo) {
        if (def.isOpenArena) {
          return sampleProvingGroundSurface(wx, wz).y;
        }
        if (!baseInfo || !baseInfo.centerPoint || !baseInfo.tangent) {
          return 0;
        }
        const dx = wx - baseInfo.centerPoint.x;
        const dz = wz - baseInfo.centerPoint.z;
        const dAlong = dx * baseInfo.tangent.x + dz * baseInfo.tangent.z;
        const sRaw = (baseInfo.s || 0) + dAlong / Math.max(totalLength, 1);
        const sNorm = isClosed ? ((sRaw % 1) + 1) % 1 : Math.max(0, Math.min(1, sRaw));
        const fIdx = isClosed ? (startIndex + sNorm * n) % n : sNorm * (n - 1);
        const i1 = isClosed ? Math.floor(fIdx) % n : Math.min(n - 1, Math.floor(fIdx));
        const i2 = wrapOrClamp(i1 + 1);
        const i0 = wrapOrClamp(i1 - 1);
        const i3 = wrapOrClamp(i2 + 1);
        const t = fIdx - Math.floor(fIdx);
        const t2 = t * t;
        const t3 = t2 * t;
        const y0 = points[i0].y;
        const y1 = points[i1].y;
        const y2 = points[i2].y;
        const y3 = points[i3].y;
        let ySurf =
          0.5 *
          (2 * y1 +
            (-y0 + y2) * t +
            (2 * y0 - 5 * y1 + 4 * y2 - y3) * t2 +
            (-y0 + 3 * y1 - 3 * y2 + y3) * t3);
        // Raised 3D FIA sawtooth circuit kerb (6.8cm base + 2.4cm sawtooth ribs = up to 9.2cm peak)
        if (baseInfo.right) {
          const p1k = points[i1];
          const p2k = points[i2];
          const cxk = p1k.x + (p2k.x - p1k.x) * t;
          const czk = p1k.z + (p2k.z - p1k.z) * t;
          const r1k = rights[i1];
          const r2k = rights[i2];
          let rxk = r1k.x + (r2k.x - r1k.x) * t;
          let rzk = r1k.z + (r2k.z - r1k.z) * t;
          const rLenK = Math.hypot(rxk, rzk) || 1;
          rxk /= rLenK;
          rzk /= rLenK;
          const dLat = (wx - cxk) * rxk + (wz - czk) * rzk;
          const absLat = Math.abs(dLat);
          const localHalfW = halfWidths[i1] + (halfWidths[i2] - halfWidths[i1]) * t;
          if (absLat > localHalfW - 0.14 && absLat < localHalfW + kerbWidth) {
            const nearestKIdx = t > 0.5 ? i2 : i1;
            const onKerb = dLat > 0 ? kerbRight[nearestKIdx] : kerbLeft[nearestKIdx];
            if (onKerb) {
              const uK = (absLat - (localHalfW - 0.14)) / Math.max(0.2, kerbWidth + 0.14);
              // Smooth beveled trapezoid: ramps up to 6.8cm nose, crowns gently to 5.2cm, drops at outer edge
              let kerbBaseH;
              if (uK < 0.16) {
                kerbBaseH = 0.068 * (uK / 0.16);
              } else if (uK < 0.86) {
                kerbBaseH = 0.068 - 0.016 * ((uK - 0.16) / 0.70);
              } else {
                kerbBaseH = 0.052 * Math.max(0, (1.0 - uK) / 0.14);
              }
              const ribEnv = Math.min(1, uK / 0.16) * Math.min(1, (1.0 - uK) / 0.14);
              const kPhase = Math.sin(sNorm * totalLength * 5.65);
              ySurf += kerbBaseH + 0.024 * Math.max(0, kPhase) * ribEnv;
            }
          }
        }
        return ySurf;
      },

      sampleCornerSurface(wx, wz, baseInfo, out) {
        const res = out || { surface: 'asphalt', density: 0, offDepth: 0 };
        if (def.isOpenArena) {
          const pg = sampleProvingGroundSurface(wx, wz);
          res.surface = pg.surface || 'asphalt';
          res.density = res.surface === 'offtrack' ? 0.75 : 0;
          res.offDepth = res.surface === 'offtrack' ? 1.0 : 0;
          return res;
        }
        if (!baseInfo || !baseInfo.centerPoint || !baseInfo.tangent) {
          res.surface = 'asphalt';
          res.density = 0;
          res.offDepth = 0;
          return res;
        }
        const dx = wx - baseInfo.centerPoint.x;
        const dz = wz - baseInfo.centerPoint.z;
        const dAlong = dx * baseInfo.tangent.x + dz * baseInfo.tangent.z;
        const sRaw = (baseInfo.s || 0) + dAlong / Math.max(totalLength, 1);
        const sNorm = isClosed ? ((sRaw % 1) + 1) % 1 : Math.max(0, Math.min(1, sRaw));
        const fIdx = isClosed ? (((startIndex + sNorm * n) % n) + n) % n : sNorm * (n - 1);
        const i1 = isClosed ? Math.floor(fIdx) % n : Math.min(n - 1, Math.floor(fIdx));
        const i2 = wrapOrClamp(i1 + 1);
        const t = fIdx - Math.floor(fIdx);
        const p1 = points[i1];
        const p2 = points[i2];
        const cx = p1.x + (p2.x - p1.x) * t;
        const cz = p1.z + (p2.z - p1.z) * t;
        const r1 = rights[i1];
        const r2 = rights[i2];
        let rx = r1.x + (r2.x - r1.x) * t;
        let rz = r1.z + (r2.z - r1.z) * t;
        const rLen = Math.hypot(rx, rz) || 1;
        rx /= rLen;
        rz /= rLen;
        const dLat = (wx - cx) * rx + (wz - cz) * rz;
        const absLat = Math.abs(dLat);
        const localHalfW = halfWidths[i1] + (halfWidths[i2] - halfWidths[i1]) * t;
        const nearestIdx = t > 0.5 ? i2 : i1;
        const onKerb = dLat > 0 ? kerbRight[nearestIdx] : kerbLeft[nearestIdx];

        let surface = track.getSurfaceTypeAt(sNorm);
        let offDepth = 0;
        if (absLat > localHalfW + kerbWidth) {
          if (!def.noOfftrack) {
            surface = 'offtrack';
            const penM = onKerb ? (absLat - (localHalfW + kerbWidth)) : (absLat - localHalfW);
            offDepth = Math.max(0.35, Math.min(1.0, 0.35 + (penM / 0.55) * 0.65));
          }
        } else if (absLat > localHalfW - 0.15) {
          if (onKerb) {
            surface = 'kerb';
          } else if (absLat > localHalfW && !def.noOfftrack) {
            surface = 'offtrack';
            const penM = absLat - localHalfW;
            offDepth = Math.max(0.35, Math.min(1.0, 0.35 + (penM / 0.55) * 0.65));
          }
        }
        if (surface === 'sand' || surface === 'gravel') {
          offDepth = 1.0;
        }
        const density = (surface === 'sand' || surface === 'gravel')
          ? track.getSurfaceDensityAt(sNorm)
          : surface === 'offtrack' ? 0.75 : 0;
        res.surface = surface;
        res.density = density;
        res.offDepth = offDepth;
        return res;
      },

      getPointAtProgress(s, out) {
        let i0, i1, alpha;
        if (!isClosed) {
          const clamped = Math.max(0, Math.min(1, s || 0));
          const fIdx = clamped * (n - 1);
          i0 = Math.min(n - 1, Math.floor(fIdx));
          i1 = Math.min(n - 1, i0 + 1);
          alpha = fIdx - Math.floor(fIdx);
        } else {
          const wrapped = ((s % 1) + 1) % 1;
          const fIdx = (startIndex + wrapped * n) % n;
          i0 = Math.floor(fIdx) % n;
          i1 = (i0 + 1) % n;
          alpha = fIdx - Math.floor(fIdx);
        }
        const p0 = points[i0];
        const p1 = points[i1];
        const t0 = tangents[i0];
        const t1 = tangents[i1];
        const px = p0.x + (p1.x - p0.x) * alpha;
        const py = p0.y + (p1.y - p0.y) * alpha;
        const pz = p0.z + (p1.z - p0.z) * alpha;
        let tx = t0.x + (t1.x - t0.x) * alpha;
        let ty = t0.y + (t1.y - t0.y) * alpha;
        let tz = t0.z + (t1.z - t0.z) * alpha;
        const tLen = Math.hypot(tx, ty, tz) || 1;
        tx /= tLen;
        ty /= tLen;
        tz /= tLen;
        // right = normalize(tangent x UP) = normalize(-tz, 0, tx)
        const rLen = Math.hypot(tz, tx) || 1;
        const rx = -tz / rLen;
        const rz = tx / rLen;
        const spd = idealSpeed[i0] * (1 - alpha) + idealSpeed[i1] * alpha;

        if (out) {
          out.point.x = px;
          out.point.y = py;
          out.point.z = pz;
          out.tangent.x = tx;
          out.tangent.y = ty;
          out.tangent.z = tz;
          out.right.x = rx;
          out.right.y = 0;
          out.right.z = rz;
          out.idealSpeed = spd;
          out.index = i0;
          return out;
        }
        const p = new THREE.Vector3(px, py, pz);
        const t = new THREE.Vector3(tx, ty, tz);
        const r = new THREE.Vector3(rx, 0, rz);
        return { point: p, tangent: t, right: r, idealSpeed: spd, index: i0 };
      },

      query(x, z, hintIndex, out) {
        if (def.isOpenArena) {
          const halfA = def.arenaHalfSize || PROVING_GROUND_HALF;
          const surf = sampleProvingGroundSurface(x, z);
          const wallEdgeDist = Math.max(0, Math.min(halfA - Math.abs(x), halfA - Math.abs(z)));
          let bestIdxA = 0;
          let bestDSqA = Infinity;
          if (typeof hintIndex === 'number' && hintIndex >= 0 && hintIndex < n) {
            const winA = 20;
            for (let off = -winA; off <= winA; off += 2) {
              const idx = ((hintIndex + off) % n + n) % n;
              const p = points[idx];
              const dx = x - p.x;
              const dz = z - p.z;
              const dSq = dx * dx + dz * dz;
              if (dSq < bestDSqA) {
                bestDSqA = dSq;
                bestIdxA = idx;
              }
            }
          }
          if (bestDSqA > 900) {
            for (let i = 0; i < n; i += 2) {
              const p = points[i];
              const dx = x - p.x;
              const dz = z - p.z;
              const dSq = dx * dx + dz * dz;
              if (dSq < bestDSqA) {
                bestDSqA = dSq;
                bestIdxA = i;
              }
            }
          }
          const tBest = tangents[bestIdxA];
          const rBest = rights[bestIdxA];
          if (out) {
            out.index = bestIdxA;
            out.s = sValues[bestIdxA] || 0;
            out.centerPoint.x = x;
            out.centerPoint.y = surf.y;
            out.centerPoint.z = z;
            out.tangent.x = tBest.x;
            out.tangent.y = tBest.y;
            out.tangent.z = tBest.z;
            out.right.x = rBest.x;
            out.right.y = 0;
            out.right.z = rBest.z;
            out.signedOffset = 0;
            out.distFromCenter = 0;
            out.surface = surf.surface;
            out.bump = surf.bump;
            out.bumpSlope = surf.bumpSlopeZ;
            out.bumpSlopeX = surf.bumpSlopeX;
            out.bumpSlopeZ = surf.bumpSlopeZ;
            out.slopeX = surf.slopeX;
            out.slopeZ = surf.slopeZ;
            out.isOpenArena = true;
            out.arenaHalfSize = halfA;
            out.wallDist = wallEdgeDist;
            out.curvature = 0;
            out.idealSpeed = 55;
            return out;
          }
          return {
            index: bestIdxA,
            s: sValues[bestIdxA] || 0,
            centerPoint: { x, y: surf.y, z },
            tangent: tBest,
            right: rBest,
            signedOffset: 0,
            distFromCenter: 0,
            surface: surf.surface,
            bump: surf.bump,
            bumpSlope: surf.bumpSlopeZ,
            bumpSlopeX: surf.bumpSlopeX,
            bumpSlopeZ: surf.bumpSlopeZ,
            slopeX: surf.slopeX,
            slopeZ: surf.slopeZ,
            isOpenArena: true,
            arenaHalfSize: halfA,
            wallDist: wallEdgeDist,
            curvature: 0,
            idealSpeed: 55
          };
        }
        let bestIdx = 0;
        let bestDistSq = Infinity;

        if (typeof hintIndex === 'number' && hintIndex >= 0 && hintIndex < n) {
          const window = 28;
          for (let offset = -window; offset <= window; offset++) {
            const rawIdx = hintIndex + offset;
            if (!isClosed && (rawIdx < 0 || rawIdx >= n)) continue;
            const idx = isClosed ? (rawIdx + n) % n : rawIdx;
            const p = points[idx];
            const dx = x - p.x;
            const dz = z - p.z;
            const dSq = dx * dx + dz * dz;
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestIdx = idx;
            }
          }
          if (bestDistSq > 900) {
            const gIdx = queryGridNearest(x, z);
            if (gIdx >= 0) {
              bestIdx = gIdx;
            } else {
              for (let idx = 0; idx < n; idx++) {
                const p = points[idx];
                const dx = x - p.x;
                const dz = z - p.z;
                const dSq = dx * dx + dz * dz;
                if (dSq < bestDistSq) {
                  bestDistSq = dSq;
                  bestIdx = idx;
                }
              }
            }
          }
        } else {
          const gIdx = queryGridNearest(x, z);
          if (gIdx >= 0) {
            bestIdx = gIdx;
          } else {
            for (let idx = 0; idx < n; idx++) {
              const p = points[idx];
              const dx = x - p.x;
              const dz = z - p.z;
              const dSq = dx * dx + dz * dz;
              if (dSq < bestDistSq) {
                bestDistSq = dSq;
                bestIdx = idx;
              }
            }
          }
        }

        // Inline zero-closure segment projection across incident segments (prevIdx->bestIdx, bestIdx->nextIdx)
        const prevIdx = wrapOrClamp(bestIdx - 1);
        const nextIdx = wrapOrClamp(bestIdx + 1);
        let segIA = bestIdx;
        let segIB = nextIdx;
        let segT = 0;
        let bestSegDSq = Infinity;

        if (prevIdx !== bestIdx) {
          const pA = points[prevIdx];
          const pB = points[bestIdx];
          const sdx = pB.x - pA.x;
          const sdz = pB.z - pA.z;
          const segSq = sdx * sdx + sdz * sdz;
          const t0 = segSq > 1e-6 ? Math.max(0, Math.min(1, ((x - pA.x) * sdx + (z - pA.z) * sdz) / segSq)) : 0;
          const ex = x - (pA.x + sdx * t0);
          const ez = z - (pA.z + sdz * t0);
          bestSegDSq = ex * ex + ez * ez;
          segIA = prevIdx;
          segIB = bestIdx;
          segT = t0;
        }
        if (nextIdx !== bestIdx) {
          const pA = points[bestIdx];
          const pB = points[nextIdx];
          const sdx = pB.x - pA.x;
          const sdz = pB.z - pA.z;
          const segSq = sdx * sdx + sdz * sdz;
          const t1 = segSq > 1e-6 ? Math.max(0, Math.min(1, ((x - pA.x) * sdx + (z - pA.z) * sdz) / segSq)) : 0;
          const ex = x - (pA.x + sdx * t1);
          const ez = z - (pA.z + sdz * t1);
          const dSq1 = ex * ex + ez * ez;
          if (dSq1 < bestSegDSq) {
            segIA = bestIdx;
            segIB = nextIdx;
            segT = t1;
          }
        }

        const pA0 = points[segIA];
        const pB0 = points[segIB];
        const pxInterp = pA0.x + (pB0.x - pA0.x) * segT;
        const pzInterp = pA0.z + (pB0.z - pA0.z) * segT;

        // C1-smooth Catmull-Rom elevation interpolation
        const i0 = wrapOrClamp(segIA - 1);
        const i3 = wrapOrClamp(segIB + 1);
        const y0 = points[i0].y;
        const y1 = pA0.y;
        const y2 = pB0.y;
        const y3 = points[i3].y;
        const t2 = segT * segT;
        const t3 = t2 * segT;
        const pyInterp =
          0.5 *
          (2 * y1 +
            (-y0 + y2) * segT +
            (2 * y0 - 5 * y1 + 4 * y2 - y3) * t2 +
            (-y0 + 3 * y1 - 3 * y2 + y3) * t3);

        // Zero-Vector3 tangent & right interpolation
        const tA = tangents[segIA];
        const tB = tangents[segIB];
        let tx = tA.x + (tB.x - tA.x) * segT;
        let ty = tA.y + (tB.y - tA.y) * segT;
        let tz = tA.z + (tB.z - tA.z) * segT;
        const tLen = Math.hypot(tx, ty, tz) || 1;
        tx /= tLen;
        ty /= tLen;
        tz /= tLen;

        // right = normalize(tangent x UP) = normalize(-tz, 0, tx)
        const rLen = Math.hypot(tz, tx) || 1;
        const rix = -tz / rLen;
        const riz = tx / rLen;

        const sEnd = isClosed && sValues[segIB] < sValues[segIA] ? 1.0 : sValues[segIB];
        const sRaw = sValues[segIA] + (sEnd - sValues[segIA]) * segT;
        const sInterp = isClosed ? ((sRaw % 1) + 1) % 1 : Math.max(0, Math.min(1, sRaw));

        let bumpVal =
          (bumpProfile[segIA] || 0) +
          ((bumpProfile[segIB] || 0) - (bumpProfile[segIA] || 0)) * segT;
        let bumpSlope = 0;
        if (bumpSpecs.length > 0) {
          const curS = sInterp * totalLength;
          for (let bi = 0; bi < bumpSpecs.length; bi++) {
            const b = bumpSpecs[bi];
            let delta = curS - b.sM;
            if (isClosed) {
              if (delta > totalLength * 0.5) delta -= totalLength;
              else if (delta < -totalLength * 0.5) delta += totalLength;
            }
            if (Math.abs(delta) < b.halfW) {
              const u = (delta + b.halfW) / (2 * b.halfW);
              const shape = Math.sin(Math.PI * u);
              bumpSlope += ((Math.PI * b.h) / (2 * b.halfW)) * Math.sin(2 * Math.PI * u);
              bumpVal = Math.max(bumpVal, shape * Math.min(1.35, b.h / 0.5));
            }
          }
        }

        const rx = x - pxInterp;
        const rz = z - pzInterp;
        const signedOffset = rx * rix + rz * riz;
        const distFromCenter = Math.abs(signedOffset);

        const localHalfW = halfWidths[bestIdx];
        const localWallOff = wallOffsets[bestIdx];
        let surface = track.getSurfaceTypeAt(sInterp);
        if (distFromCenter > localHalfW + kerbWidth) {
          if (!def.noOfftrack) surface = 'offtrack';
        } else if (distFromCenter > localHalfW - 0.15) {
          const onKerb = signedOffset > 0 ? kerbRight[bestIdx] : kerbLeft[bestIdx];
          surface = onKerb ? 'kerb' : (!def.noOfftrack && distFromCenter > localHalfW ? 'offtrack' : surface);
        }
        const surfaceDensity = (surface === 'sand' || surface === 'gravel')
          ? track.getSurfaceDensityAt(sInterp)
          : surface === 'offtrack' ? 0.75 : 0;

        if (out) {
          out.index = bestIdx;
          out.s = sInterp;
          out.centerPoint.x = pxInterp;
          out.centerPoint.y = pyInterp;
          out.centerPoint.z = pzInterp;
          out.tangent.x = tx;
          out.tangent.y = ty;
          out.tangent.z = tz;
          out.right.x = rix;
          out.right.y = 0;
          out.right.z = riz;
          out.signedOffset = signedOffset;
          out.distFromCenter = distFromCenter;
          out.surface = surface;
          out.surfaceDensity = surfaceDensity;
          out.bump = bumpVal;
          out.bumpSlope = bumpSlope;
          out.bumpSlopeX = 0;
          out.bumpSlopeZ = 0;
          out.slopeX = 0;
          out.slopeZ = 0;
          out.isOpenArena = false;
          out.arenaHalfSize = 0;
          out.wallDist = localWallOff;
          out.curvature = smoothCurv[bestIdx];
          out.idealSpeed = idealSpeed[bestIdx];
          return out;
        }
        return {
          index: bestIdx,
          s: sInterp,
          centerPoint: { x: pxInterp, y: pyInterp, z: pzInterp },
          tangent: { x: tx, y: ty, z: tz },
          right: { x: rix, y: 0, z: riz },
          signedOffset,
          distFromCenter,
          surface,
          surfaceDensity,
          bump: bumpVal,
          bumpSlope,
          wallDist: localWallOff,
          curvature: smoothCurv[bestIdx],
          idealSpeed: idealSpeed[bestIdx]
        };
      }
    };

    return track;
  }

  const PRACTICE_IDS = new Set(['drift_pad', 'proving_ground']);
  const builtTracks = {};
  TRACK_DEFS.forEach((def) => {
    const t = buildTrack(def);
    t.category = PRACTICE_IDS.has(def.id) ? 'practice' : 'circuit';
    builtTracks[def.id] = t;
  });

  const allTrackList = TRACK_DEFS.map((d) => builtTracks[d.id]);
  function isPracticeTrack(trackOrId) {
    const id = typeof trackOrId === 'string' ? trackOrId : (trackOrId && trackOrId.id);
    return PRACTICE_IDS.has(id);
  }

  ApexGP.Tracks = {
    list: allTrackList,
    get(id) {
      return builtTracks[id] || builtTracks.apex_gp;
    },
    isPracticeTrack,
    getCircuitTracks() {
      return allTrackList.filter((t) => !PRACTICE_IDS.has(t.id));
    },
    getPracticeTracks() {
      return allTrackList.filter((t) => PRACTICE_IDS.has(t.id));
    }
  };
})();
