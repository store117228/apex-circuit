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

  const TRACK_DEFS = [
    {
      id: 'apex_gp',
      name: 'APEX GP 서킷',
      badge: 'GP CIRCUIT',
      subtitle: '고속 스트레이트 & 테크니컬 헤어핀 GP 레이아웃',
      theme: 'daylight',
      isSkidpad: false,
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
      width: 12.2,
      runoffWidth: 3.4,
      wallOffset: 10.0,
      samples: 560,
      maxCruise: 62,
      brakingZones: [
        { s: 0.10, label: 'T1 업힐 헤어핀' },
        { s: 0.45, label: 'T6 정상 크레스트' },
        { s: 0.72, label: 'T9 다운힐 스위치백' }
      ],
      controlPoints: [
        [0, 0.0, -70],
        [0, 0.0, 0],
        [0, 0.4, 75],
        [38, 3.2, 132],
        [96, 6.4, 118],
        [108, 9.6, 64],
        [158, 13.0, 44],
        [198, 16.5, 92],
        [254, 20.5, 86],
        [272, 24.0, 26],
        [224, 23.2, -16],
        [264, 19.6, -72],
        [232, 15.2, -134],
        [174, 11.4, -104],
        [146, 7.6, -158],
        [92, 4.2, -172],
        [62, 1.8, -120],
        [14, 0.3, -128]
      ]
    },
    {
      id: 'highspeed_ring',
      name: '스피드웨이 GP',
      badge: 'HIGH SPEED',
      subtitle: '초장거리 직선 2개 & 300km/h+ 고속 스위퍼 중심의 초고속 서킷',
      theme: 'daylight',
      isSkidpad: false,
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
      width: 18.5,
      runoffWidth: 6.0,
      wallOffset: 15.2,
      samples: 240,
      brakingZones: [],
      controlPoints: createCirclePoints(-62, 0, 62, 16)
    }
  ];

  function buildTrack(def) {
    const vectors = def.controlPoints.map(
      (p) => new THREE.Vector3(p[0], p[1], p[2])
    );
    const curve = new THREE.CatmullRomCurve3(vectors, true, 'centripetal', 0.5);
    const n = def.samples;

    // Sample uniformly by arc-length using getSpacedPoints
    const rawPts = curve.getSpacedPoints(n);
    // rawPts has n+1 entries where last == first; drop duplicate end
    const points = rawPts.slice(0, n);
    const totalLength = curve.getLength();

    // Compute tangents, right vectors, cumulative arc lengths
    const tangents = new Array(n);
    const rights = new Array(n);
    const cumLengths = new Array(n);
    let accLen = 0;

    for (let i = 0; i < n; i++) {
      const prev = points[(i - 1 + n) % n];
      const next = points[(i + 1) % n];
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
    const ds = totalLength / n;
    for (let i = 0; i < n; i++) {
      const tPrev = tangents[(i - 2 + n) % n];
      const tNext = tangents[(i + 2) % n];
      // Cross product Y gives signed turn rate
      const crossY = tPrev.z * tNext.x - tPrev.x * tNext.z;
      curvatures[i] = crossY / (4 * ds);
    }

    // Smooth curvatures with simple 5-tap box filter
    const smoothCurv = new Array(n);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let k = -2; k <= 2; k++) {
        sum += curvatures[(i + k + n) % n];
      }
      smoothCurv[i] = sum / 5;
    }

    // Compute ideal speed profile (m/s) for racing line & AI pacing
    const idealSpeed = new Array(n);
    const maxCruise = def.maxCruise || 74; // ~266 km/h default, higher on speedway
    const latGrip = 15.8; // m/s^2 reference cornering
    for (let i = 0; i < n; i++) {
      const k = Math.max(Math.abs(smoothCurv[i]), 0.0004);
      idealSpeed[i] = Math.min(maxCruise, Math.sqrt(latGrip / k));
    }
    // Backward pass (braking zones) - run twice around closed loop
    const maxBrakeDecel = 14.5;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = n - 1; i >= 0; i--) {
        const nextIdx = (i + 1) % n;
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
        const prevIdx = (i - 1 + n) % n;
        const vPrev = idealSpeed[prevIdx];
        const vAllowed = Math.sqrt(vPrev * vPrev + 2 * maxAccel * ds);
        if (vAllowed < idealSpeed[i]) {
          idealSpeed[i] = vAllowed;
        }
      }
    }

    // Identify start index closest to (0, 0, 0) so Start/Finish sits cleanly on the main straight
    let startIndex = 0;
    let bestOriginDist = Infinity;
    for (let i = 0; i < n; i++) {
      const p = points[i];
      const d = p.x * p.x + p.z * p.z;
      if (d < bestOriginDist) {
        bestOriginDist = d;
        startIndex = i;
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
          // Turning right -> inner is right, outer exit is left
          kerbRight[i] = true;
          kerbLeft[(i + 6) % n] = true;
        } else {
          // Turning left -> inner is left, outer exit is right
          kerbLeft[i] = true;
          kerbRight[(i + 6) % n] = true;
        }
      }
    }

    // Compute normalized progress s (0 at startIndex, increasing 0..1 along track direction)
    const sValues = new Array(n);
    for (let i = 0; i < n; i++) {
      const shifted = (i - startIndex + n) % n;
      sValues[i] = shifted / n;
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

    const track = {
      id: def.id,
      name: def.name,
      badge: def.badge || 'CIRCUIT',
      subtitle: def.subtitle,
      theme: def.theme,
      isSkidpad: !!def.isSkidpad,
      width: def.width,
      halfWidth,
      kerbWidth,
      runoffWidth: def.runoffWidth,
      wallOffset: def.wallOffset,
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
      brakingZones: def.brakingZones,
      maxElevation: maxY,
      elevationSpan,
      bounds: { minX, maxX, minZ, maxZ },

      getPointAtProgress(s) {
        const wrapped = ((s % 1) + 1) % 1;
        const fIdx = (startIndex + wrapped * n) % n;
        const i0 = Math.floor(fIdx) % n;
        const i1 = (i0 + 1) % n;
        const alpha = fIdx - Math.floor(fIdx);
        const p = new THREE.Vector3().lerpVectors(points[i0], points[i1], alpha);
        const t = new THREE.Vector3().lerpVectors(tangents[i0], tangents[i1], alpha).normalize();
        const r = new THREE.Vector3().crossVectors(t, UP).normalize();
        const spd = idealSpeed[i0] * (1 - alpha) + idealSpeed[i1] * alpha;
        return { point: p, tangent: t, right: r, idealSpeed: spd, index: i0 };
      },

      query(x, z, hintIndex) {
        let bestIdx = 0;
        let bestDistSq = Infinity;

        if (typeof hintIndex === 'number' && hintIndex >= 0 && hintIndex < n) {
          const window = 28;
          for (let offset = -window; offset <= window; offset++) {
            const idx = (hintIndex + offset + n) % n;
            const p = points[idx];
            const dx = x - p.x;
            const dz = z - p.z;
            const dSq = dx * dx + dz * dz;
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestIdx = idx;
            }
          }
          // Global fallback if car jumped far away (e.g. reset)
          if (bestDistSq > 900) {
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

        // Sub-segment interpolation for smooth elevation & lateral offset
        const prevIdx = (bestIdx - 1 + n) % n;
        const nextIdx = (bestIdx + 1) % n;
        const pBest = points[bestIdx];
        const tBest = tangents[bestIdx];
        const dx = x - pBest.x;
        const dz = z - pBest.z;
        const projAlong = dx * tBest.x + dz * tBest.z;

        let pInterp = pBest;
        let tInterp = tBest;
        let rInterp = rights[bestIdx];
        let sInterp = sValues[bestIdx];

        if (projAlong > 0) {
          const frac = Math.min(1, projAlong / ds);
          pInterp = new THREE.Vector3().lerpVectors(pBest, points[nextIdx], frac);
          tInterp = new THREE.Vector3().lerpVectors(tBest, tangents[nextIdx], frac).normalize();
          rInterp = new THREE.Vector3().crossVectors(tInterp, UP).normalize();
          sInterp = (sValues[bestIdx] + frac / n) % 1;
        } else {
          const frac = Math.min(1, -projAlong / ds);
          pInterp = new THREE.Vector3().lerpVectors(pBest, points[prevIdx], frac);
          tInterp = new THREE.Vector3().lerpVectors(tBest, tangents[prevIdx], frac).normalize();
          rInterp = new THREE.Vector3().crossVectors(tInterp, UP).normalize();
          sInterp = (sValues[bestIdx] - frac / n + 1) % 1;
        }

        const rx = x - pInterp.x;
        const rz = z - pInterp.z;
        const signedOffset = rx * rInterp.x + rz * rInterp.z;
        const distFromCenter = Math.abs(signedOffset);

        let surface = 'asphalt';
        if (distFromCenter > halfWidth + kerbWidth) {
          surface = 'offtrack';
        } else if (distFromCenter > halfWidth - 0.15) {
          const onKerb = signedOffset > 0 ? kerbRight[bestIdx] : kerbLeft[bestIdx];
          surface = onKerb ? 'kerb' : (distFromCenter > halfWidth ? 'offtrack' : 'asphalt');
        }

        return {
          index: bestIdx,
          s: sInterp,
          centerPoint: pInterp,
          tangent: tInterp,
          right: rInterp,
          signedOffset,
          distFromCenter,
          surface,
          wallDist: def.wallOffset,
          curvature: smoothCurv[bestIdx],
          idealSpeed: idealSpeed[bestIdx]
        };
      }
    };

    return track;
  }

  const builtTracks = {};
  TRACK_DEFS.forEach((def) => {
    builtTracks[def.id] = buildTrack(def);
  });

  ApexGP.Tracks = {
    list: TRACK_DEFS.map((d) => builtTracks[d.id]),
    get(id) {
      return builtTracks[id] || builtTracks.apex_gp;
    }
  };
})();
