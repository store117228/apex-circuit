(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});

  const CAMERA_MODES = [
    { id: 'chase_far', name: '체이스 (원거리)' },
    { id: 'chase_near', name: '체이스 (근거리)' },
    { id: 'hood', name: '보닛 시점' },
    { id: 'bumper', name: '범퍼 시점' },
    { id: 'side_drift', name: '측면 거동 프리뷰' }
  ];

  function createAsphaltTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#23262b';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle rubberized racing groove down the middle
    const groove = ctx.createLinearGradient(0, 0, 512, 0);
    groove.addColorStop(0.0, 'rgba(20,22,26,0.0)');
    groove.addColorStop(0.28, 'rgba(12,13,16,0.22)');
    groove.addColorStop(0.5, 'rgba(10,11,14,0.32)');
    groove.addColorStop(0.72, 'rgba(12,13,16,0.22)');
    groove.addColorStop(1.0, 'rgba(20,22,26,0.0)');
    ctx.fillStyle = groove;
    ctx.fillRect(0, 0, 512, 512);

    // Aggregate speckle noise
    for (let i = 0; i < 16000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 28 + Math.floor(Math.random() * 34);
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Crisp white track limit lines
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(10, 0, 9, 512);
    ctx.fillRect(493, 0, 9, 512);

    // Subtle center dashed line on non-racing feel? Keep clean motorsport tarmac with subtle seam
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(255, 0, 2, 512);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createKerbTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#d92626';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 128, 128, 128);
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(0, 0, 14, 256);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createCheckerTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const cols = 16;
    const rows = 4;
    const cw = 512 / cols;
    const ch = 128 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#111827';
        ctx.fillRect(c * cw, r * ch, cw, ch);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createGroundTexture(theme) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = theme === 'sunset' ? '#2d3a24' : '#354f2b';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 12000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const g = theme === 'sunset' ? 42 + Math.random() * 28 : 58 + Math.random() * 34;
      ctx.fillStyle = `rgba(${Math.floor(g * 0.72)},${Math.floor(g)},${Math.floor(g * 0.52)},0.45)`;
      ctx.fillRect(x, y, 3, 3);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(90, 90);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createSandTexture(theme) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = theme === 'sunset' ? '#c6aa80' : '#d8c49a';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle gravel-trap rake lines parallel to track flow
    for (let x = 0; x < 512; x += 16) {
      ctx.fillStyle = x % 32 === 0 ? 'rgba(120, 92, 54, 0.09)' : 'rgba(255, 245, 224, 0.07)';
      ctx.fillRect(x, 0, 8, 512);
    }

    // Fine gravel/sand speckle
    for (let i = 0; i < 14000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const bright = Math.random() > 0.45;
      ctx.fillStyle = bright
        ? 'rgba(246, 232, 198, 0.36)'
        : 'rgba(138, 108, 66, 0.32)';
      ctx.fillRect(x, y, 2, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 2);
    tex.anisotropy = 4;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createBrakingBoardTexture(meters) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 118);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(meters), 64, 66);
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createSkyDome(theme) {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    if (theme === 'sunset') {
      grad.addColorStop(0.0, '#131836');
      grad.addColorStop(0.32, '#432854');
      grad.addColorStop(0.56, '#c25148');
      grad.addColorStop(0.75, '#f59e0b');
      grad.addColorStop(1.0, '#fde68a');
    } else {
      grad.addColorStop(0.0, '#1e40af');
      grad.addColorStop(0.45, '#3b82f6');
      grad.addColorStop(0.78, '#93c5fd');
      grad.addColorStop(1.0, '#e0f2fe');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 256);

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    const geo = new THREE.SphereGeometry(1400, 24, 16);
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false });
    return new THREE.Mesh(geo, mat);
  }

  function buildRibbonGeometry(points, rights, halfWidthLeft, halfWidthRight, yOffset, tileLen, vPerMeter) {
    const n = points.length;
    const positions = new Float32Array((n + 1) * 2 * 3);
    const normals = new Float32Array((n + 1) * 2 * 3);
    const uvs = new Float32Array((n + 1) * 2 * 2);
    const indices = [];

    let accV = 0;
    for (let i = 0; i <= n; i++) {
      const idx = i % n;
      const p = points[idx];
      const r = rights[idx];
      if (i > 0) {
        const prev = points[(i - 1) % n];
        accV += p.distanceTo(prev) * (vPerMeter || 1 / tileLen);
      }

      const base = i * 6;
      // Left vertex (-right)
      positions[base] = p.x - r.x * halfWidthLeft;
      positions[base + 1] = p.y + yOffset;
      positions[base + 2] = p.z - r.z * halfWidthLeft;
      normals[base] = 0;
      normals[base + 1] = 1;
      normals[base + 2] = 0;

      // Right vertex (+right)
      positions[base + 3] = p.x + r.x * halfWidthRight;
      positions[base + 4] = p.y + yOffset;
      positions[base + 5] = p.z + r.z * halfWidthRight;
      normals[base + 3] = 0;
      normals[base + 4] = 1;
      normals[base + 5] = 0;

      const uvBase = i * 4;
      uvs[uvBase] = 0;
      uvs[uvBase + 1] = accV;
      uvs[uvBase + 2] = 1;
      uvs[uvBase + 3] = accV;

      if (i < n) {
        const a = i * 2;
        const b = i * 2 + 1;
        const c = (i + 1) * 2;
        const d = (i + 1) * 2 + 1;
        // (b - a) x (c - a) = (+right) x (+tangent) = +Y up
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  function createStudioEnvMap(renderer) {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const envScene = new THREE.Scene();

      // Gradient studio sky dome
      const c = document.createElement('canvas');
      c.width = 16;
      c.height = 128;
      const gCtx = c.getContext('2d');
      const grad = gCtx.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0.0, '#1e3a8a');
      grad.addColorStop(0.38, '#60a5fa');
      grad.addColorStop(0.52, '#f1f5f9');
      grad.addColorStop(0.62, '#334155');
      grad.addColorStop(1.0, '#0f172a');
      gCtx.fillStyle = grad;
      gCtx.fillRect(0, 0, 16, 128);
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(40, 24, 16),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })
      );
      envScene.add(dome);

      // Overhead softbox reflection strips for glossy automotive paint highlights
      const softboxMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
      const strip1 = new THREE.Mesh(new THREE.PlaneGeometry(24, 5), softboxMat);
      strip1.position.set(0, 16, 6);
      strip1.rotation.x = Math.PI * 0.42;
      const strip2 = new THREE.Mesh(new THREE.PlaneGeometry(22, 4), softboxMat);
      strip2.position.set(-10, 14, -8);
      strip2.rotation.set(Math.PI * 0.35, 0.35, 0);
      const rimGlow = new THREE.Mesh(
        new THREE.TorusGeometry(22, 0.7, 8, 40),
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
      );
      rimGlow.rotation.x = Math.PI * 0.5;
      rimGlow.position.y = 3;
      envScene.add(strip1, strip2, rimGlow);

      const rt = pmrem.fromScene(envScene, 0.04);
      pmrem.dispose();
      return rt;
    } catch (e) {
      return null;
    }
  }

  function createBeveledProfileGeo(points, depth, bevelSize, bevelThickness) {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      shape.lineTo(points[i][0], points[i][1]);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevelSize > 0,
      bevelSegments: 3,
      steps: 1,
      bevelSize: bevelSize || 0,
      bevelThickness: bevelThickness || bevelSize || 0
    });
    // Center along extruded X axis and orient shape X -> +Z (front of car)
    geo.translate(0, 0, -depth * 0.5);
    geo.rotateY(-Math.PI * 0.5);
    geo.computeVertexNormals();
    return geo;
  }

  function createCarMesh(carDef, colorHex, isGhost) {
    const root = new THREE.Group();
    const bodyTilt = new THREE.Group();
    root.add(bodyTilt);

    const id = carDef.id || 'gtr';
    const style = carDef.style;
    const len = style.bodyLen;
    const wid = style.bodyWidth;
    const halfL = len * 0.5;
    const paintColor = new THREE.Color(colorHex || carDef.defaultColor);

    const bodyMat = isGhost
      ? new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.36,
          depthWrite: false
        })
      : new THREE.MeshPhysicalMaterial({
          color: paintColor,
          metalness: 0.58,
          roughness: 0.2,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
          envMapIntensity: 1.4
        });

    const carbonMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: 0x161920,
          metalness: 0.38,
          roughness: 0.42,
          envMapIntensity: 1.1
        });

    const rubberMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: 0x111317,
          metalness: 0.08,
          roughness: 0.85
        });

    const glassMat = isGhost
      ? bodyMat
      : new THREE.MeshPhysicalMaterial({
          color: 0x09111e,
          metalness: 0.15,
          roughness: 0.06,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          envMapIntensity: 1.7
        });

    const rimMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: id === 'gt3' || id === 'rx7' || id === 'wrx' ? 0xd4b46a : 0xdbe3ee,
          metalness: 0.92,
          roughness: 0.18,
          envMapIntensity: 1.4
        });

    const rotorMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          metalness: 0.88,
          roughness: 0.32
        });

    const caliperColor =
      id === 'gt3' || id === 'huracan'
        ? 0xeab308
        : id === 'gtr'
          ? 0xf97316
          : 0xef4444;
    const caliperMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: caliperColor,
          metalness: 0.5,
          roughness: 0.25
        });

    const brakeLightMat = new THREE.MeshStandardMaterial({
      color: isGhost ? 0x38bdf8 : 0x991b1b,
      emissive: isGhost ? 0x38bdf8 : 0xef4444,
      emissiveIntensity: isGhost ? 0.5 : 0.48,
      transparent: isGhost,
      opacity: isGhost ? 0.45 : 1.0
    });

    const headLightMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.15,
      transparent: isGhost,
      opacity: isGhost ? 0.4 : 1.0
    });

    // 1. Sculpted Lower Chassis (car-archetype aerodynamic side silhouette + beveled shoulders)
    const isMidWedge = id === 'huracan' || id === 'exige';
    const is911 = id === 'gt3';
    const isMuscle = id === 'hellcat' || id === 'boss_v8';
    const isSedan = id === 'wrx';
    const isRoadster = id === 'mx5' || id === 's2k';

    let lowerProfile;
    let hoodTopY = 0.68;
    let deckTopY = 0.72;
    let glassFrontZ = halfL * 0.28;
    let glassRearZ = -halfL * 0.62;
    let roofPeakY = 1.13;

    if (isMidWedge) {
      hoodTopY = 0.58;
      deckTopY = 0.69;
      glassFrontZ = halfL * 0.34;
      glassRearZ = -halfL * 0.48;
      roofPeakY = 1.04;
      lowerProfile = [
        [-halfL + 0.06, 0.24],
        [halfL - 0.06, 0.23],
        [halfL - 0.03, 0.34],
        [halfL * 0.64, 0.55],
        [halfL * 0.34, hoodTopY],
        [-halfL * 0.22, 0.66],
        [-halfL * 0.72, deckTopY],
        [-halfL + 0.05, 0.67]
      ];
    } else if (is911) {
      hoodTopY = 0.64;
      deckTopY = 0.7;
      glassFrontZ = halfL * 0.25;
      glassRearZ = -halfL * 0.72;
      roofPeakY = 1.13;
      lowerProfile = [
        [-halfL + 0.06, 0.24],
        [halfL - 0.06, 0.24],
        [halfL - 0.02, 0.37],
        [halfL * 0.72, 0.55],
        [halfL * 0.28, hoodTopY],
        [-halfL * 0.25, 0.67],
        [-halfL * 0.78, deckTopY],
        [-halfL + 0.05, 0.64]
      ];
    } else if (isMuscle) {
      hoodTopY = id === 'hellcat' ? 0.75 : 0.72;
      deckTopY = id === 'hellcat' ? 0.77 : 0.74;
      glassFrontZ = halfL * 0.14;
      glassRearZ = -halfL * 0.62;
      roofPeakY = id === 'hellcat' ? 1.22 : 1.19;
      lowerProfile = [
        [-halfL + 0.06, 0.24],
        [halfL - 0.06, 0.24],
        [halfL - 0.02, 0.47],
        [halfL * 0.74, 0.72],
        [halfL * 0.16, hoodTopY],
        [-halfL * 0.3, 0.74],
        [-halfL * 0.84, deckTopY],
        [-halfL + 0.04, 0.7]
      ];
    } else if (isSedan) {
      hoodTopY = 0.69;
      deckTopY = 0.76;
      glassFrontZ = halfL * 0.22;
      glassRearZ = -halfL * 0.62;
      roofPeakY = 1.24;
      lowerProfile = [
        [-halfL + 0.06, 0.24],
        [halfL - 0.06, 0.24],
        [halfL - 0.02, 0.42],
        [halfL * 0.72, 0.65],
        [halfL * 0.24, hoodTopY],
        [-halfL * 0.26, 0.71],
        [-halfL * 0.76, deckTopY],
        [-halfL + 0.05, 0.71]
      ];
    } else if (isRoadster) {
      hoodTopY = 0.61;
      deckTopY = 0.65;
      glassFrontZ = halfL * 0.16;
      glassRearZ = -halfL * 0.56;
      roofPeakY = 1.07;
      lowerProfile = [
        [-halfL + 0.06, 0.24],
        [halfL - 0.06, 0.24],
        [halfL - 0.02, 0.37],
        [halfL * 0.74, 0.55],
        [halfL * 0.18, hoodTopY],
        [-halfL * 0.26, 0.63],
        [-halfL * 0.76, deckTopY],
        [-halfL + 0.05, 0.61]
      ];
    } else {
      // GT-R / M4 / RX-7 / GT86 sculpted coupe
      hoodTopY = id === 'rx7' || id === 'gt86' ? 0.62 : 0.69;
      deckTopY = id === 'rx7' || id === 'gt86' ? 0.68 : 0.75;
      glassFrontZ = halfL * 0.18;
      glassRearZ = -halfL * 0.68;
      roofPeakY = id === 'rx7' || id === 'gt86' ? 1.09 : 1.17;
      lowerProfile = [
        [-halfL + 0.06, 0.24],
        [halfL - 0.06, 0.24],
        [halfL - 0.02, 0.4],
        [halfL * 0.72, id === 'rx7' || id === 'gt86' ? 0.55 : 0.64],
        [halfL * 0.2, hoodTopY],
        [-halfL * 0.28, hoodTopY + 0.02],
        [-halfL * 0.78, deckTopY],
        [-halfL + 0.05, deckTopY - 0.04]
      ];
    }

    const bodyGeo = createBeveledProfileGeo(lowerProfile, wid * 0.78, 0.055, 0.06);
    const lowerMesh = new THREE.Mesh(bodyGeo, bodyMat);
    lowerMesh.castShadow = !isGhost;
    lowerMesh.receiveShadow = !isGhost;
    bodyTilt.add(lowerMesh);

    // 2. Sculpted Inset Greenhouse / Cabin Glass + Painted Roof Canopy
    const cabinBaseY = Math.min(hoodTopY, deckTopY) - 0.06;
    const roofFrontZ = glassFrontZ + (glassRearZ - glassFrontZ) * 0.34;
    const roofRearZ = glassFrontZ + (glassRearZ - glassFrontZ) * 0.68;
    const cabinProfile = [
      [glassRearZ, cabinBaseY],
      [glassFrontZ, cabinBaseY],
      [roofFrontZ, roofPeakY],
      [roofRearZ, roofPeakY - 0.015]
    ];
    const cabinGeo = createBeveledProfileGeo(cabinProfile, wid * 0.62, 0.035, 0.04);
    const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
    cabinMesh.castShadow = !isGhost;
    bodyTilt.add(cabinMesh);

    // Painted roof panel sitting cleanly atop glasshouse
    const roofLen = Math.max(0.55, roofFrontZ - roofRearZ + 0.06);
    const roofMesh = new THREE.Mesh(
      new THREE.BoxGeometry(wid * 0.61, 0.042, roofLen),
      bodyMat
    );
    roofMesh.position.set(0, roofPeakY + 0.024, (roofFrontZ + roofRearZ) * 0.5);
    roofMesh.castShadow = !isGhost;
    bodyTilt.add(roofMesh);

    // 3. Widebody Fender Flares, Side Intakes & Wheel Wells
    const wheelRadius = 0.335;
    const wheelWidth = 0.27;
    const trackHalf = wid * 0.475;
    const frontZ = len * 0.31;
    const rearZ = -len * 0.31;

    const archOuterGeo = new THREE.TorusGeometry(wheelRadius + 0.03, 0.042, 10, 20, Math.PI);
    archOuterGeo.rotateY(Math.PI * 0.5);
    const wellLinerGeo = new THREE.CylinderGeometry(
      wheelRadius + 0.05,
      wheelRadius + 0.05,
      wheelWidth + 0.06,
      16,
      1,
      false,
      0,
      Math.PI
    );
    wellLinerGeo.rotateZ(Math.PI * 0.5);

    [
      { x: wid * 0.435, z: frontZ, archX: wid * 0.445 },
      { x: -wid * 0.435, z: frontZ, archX: -wid * 0.445 },
      { x: wid * 0.445, z: rearZ, archX: wid * 0.455 },
      { x: -wid * 0.445, z: rearZ, archX: -wid * 0.455 }
    ].forEach((wp) => {
      const liner = new THREE.Mesh(wellLinerGeo, rubberMat);
      liner.position.set(wp.x * 0.94, wheelRadius + 0.02, wp.z);
      bodyTilt.add(liner);

      const arch = new THREE.Mesh(archOuterGeo, bodyMat);
      arch.position.set(wp.archX, wheelRadius - 0.045, wp.z);
      arch.scale.set(1.0, 0.88, 1.02);
      bodyTilt.add(arch);
    });

    // Lower carbon side skirts & side blade aero
    const skirtLen = len * 0.44;
    [-1, 1].forEach((side) => {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, skirtLen), carbonMat);
      skirt.position.set(side * (wid * 0.48), 0.19, 0);
      bodyTilt.add(skirt);

      if (isMidWedge) {
        // Side mid-engine cooling intake scoop
        const intake = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.48), carbonMat);
        intake.position.set(side * (wid * 0.43), 0.52, -len * 0.12);
        bodyTilt.add(intake);
      }

      // Sculpted aerodynamic side mirrors
      const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.045), carbonMat);
      stalk.position.set(side * (wid * 0.43), cabinBaseY + 0.08, glassFrontZ - 0.34);
      stalk.rotation.z = side * 0.25;
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.12), bodyMat);
      housing.position.set(side * (wid * 0.49), cabinBaseY + 0.11, glassFrontZ - 0.36);
      housing.rotation.y = side * -0.18;
      bodyTilt.add(stalk, housing);
    });

    // 4. Front Carbon Splitter, Canards, Grille & Signature LED Headlights
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.08, 0.05, 0.36), carbonMat);
    splitter.position.set(0, 0.19, halfL - 0.06);
    bodyTilt.add(splitter);

    [-1, 1].forEach((side) => {
      const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.28), carbonMat);
      winglet.position.set(side * (wid * 0.5 + 0.025), 0.235, halfL - 0.08);
      bodyTilt.add(winglet);
    });

    // Recessed front grille & lower brake ducts
    const mainGrille = new THREE.Mesh(
      new THREE.BoxGeometry(wid * (id === 'm4' ? 0.36 : 0.54), 0.18, 0.08),
      rubberMat
    );
    mainGrille.position.set(0, 0.33, halfL + 0.015);
    bodyTilt.add(mainGrille);

    [-1, 1].forEach((side) => {
      const duct = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.19, 0.14, 0.08), rubberMat);
      duct.position.set(side * (wid * 0.34), 0.31, halfL + 0.005);
      bodyTilt.add(duct);

      // Dark headlight housing + glowing LED DRL blade
      const hlPosZ = halfL - 0.01;
      const hlPosY = isMidWedge ? 0.46 : isMuscle ? 0.58 : 0.51;
      const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.12), carbonMat);
      bucket.position.set(side * (wid * 0.33), hlPosY, hlPosZ);
      bucket.rotation.y = side * -0.18;

      const led = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.045, 0.06), headLightMat);
      led.position.set(side * (wid * 0.33), hlPosY - 0.015, hlPosZ + 0.042);
      led.rotation.y = side * -0.18;
      bodyTilt.add(bucket, led);
    });

    // Hood extractor vents, STI intercooler scoop, Mid-engine louvers, or Muscle blower
    if (style.blowerScoop && !isGhost) {
      const scoopBase = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.72), carbonMat);
      scoopBase.position.set(0, hoodTopY + 0.09, len * 0.2);
      const intakeLip = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.14), rimMat);
      intakeLip.position.set(0, hoodTopY + 0.11, len * 0.52);
      bodyTilt.add(scoopBase, intakeLip);
    } else if (style.hoodScoop) {
      const wrxScoop = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.44), bodyMat);
      wrxScoop.position.set(0, hoodTopY + 0.055, len * 0.24);
      const wrxMouth = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.06), rubberMat);
      wrxMouth.position.set(0, hoodTopY + 0.06, len * 0.46);
      bodyTilt.add(wrxScoop, wrxMouth);
    } else if (isMidWedge) {
      for (let i = 0; i < 4; i++) {
        const louver = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.48, 0.025, 0.1), carbonMat);
        louver.position.set(0, deckTopY + 0.04, -len * 0.18 - i * 0.17);
        louver.rotation.x = 0.24;
        bodyTilt.add(louver);
      }
    } else {
      [-1, 1].forEach((side) => {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.36), carbonMat);
        vent.position.set(side * 0.28, hoodTopY + 0.02, len * 0.22);
        vent.rotation.x = 0.12;
        bodyTilt.add(vent);
      });
    }

    // 5. Rear Carbon Diffuser (with 4 Aero Fins), Signature Taillights & Sculpted Wing
    const diffBase = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.84, 0.13, 0.34), carbonMat);
    diffBase.position.set(0, 0.23, -halfL + 0.04);
    bodyTilt.add(diffBase);
    [-0.3, -0.1, 0.1, 0.3].forEach((frac) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.32), carbonMat);
      fin.position.set(wid * frac, 0.23, -halfL - 0.02);
      bodyTilt.add(fin);
    });

    // Signature Rear Taillights sharing `brakeLightMat`
    const tlY = deckTopY - 0.12;
    const tlZ = -halfL + 0.015;
    if (id === 'gtr') {
      // Iconic GT-R quad round taillights
      const ringGeo = new THREE.TorusGeometry(0.072, 0.022, 8, 18);
      [-0.36, -0.22, 0.22, 0.36].forEach((frac, idx) => {
        const rMesh = new THREE.Mesh(ringGeo, brakeLightMat);
        const s = idx === 0 || idx === 3 ? 1.0 : 0.82;
        rMesh.scale.setScalar(s);
        rMesh.position.set(wid * frac, tlY, tlZ - 0.04);
        bodyTilt.add(rMesh);
      });
    } else if (id === 'gt3' || id === 'rx7') {
      // Sleek full-width LED lightbar + recessed dark housing
      const barBg = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.86, 0.11, 0.07), carbonMat);
      barBg.position.set(0, tlY, tlZ);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.82, 0.048, 0.05), brakeLightMat);
      bar.position.set(0, tlY, tlZ - 0.026);
      bodyTilt.add(barBg, bar);
    } else {
      [-1, 1].forEach((side) => {
        const bg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.07), carbonMat);
        bg.position.set(side * (wid * 0.31), tlY, tlZ);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.055, 0.05), brakeLightMat);
        lamp.position.set(side * (wid * 0.31), tlY, tlZ - 0.026);
        bodyTilt.add(bg, lamp);
      });
    }

    // Rear Wing / Ducktail Spoiler + Endplates
    if (style.wingStyle === 'lip') {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.86, 0.08, 0.24), carbonMat);
      lip.position.set(0, deckTopY + 0.07, -halfL + 0.08);
      lip.rotation.x = -0.32;
      bodyTilt.add(lip);
    } else if (style.wingStyle === 'rally') {
      const wingH = 0.29;
      const pylonGeo = new THREE.BoxGeometry(0.05, wingH, 0.26);
      const pylonL = new THREE.Mesh(pylonGeo, bodyMat);
      pylonL.position.set(wid * 0.36, deckTopY + wingH * 0.5, -halfL + 0.14);
      const pylonR = new THREE.Mesh(pylonGeo, bodyMat);
      pylonR.position.set(-wid * 0.36, deckTopY + wingH * 0.5, -halfL + 0.14);
      const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.92, 0.045, 0.3), bodyMat);
      wingBlade.position.set(0, deckTopY + wingH + 0.01, -halfL + 0.12);
      wingBlade.castShadow = !isGhost;
      const epGeo = new THREE.BoxGeometry(0.045, 0.32, 0.34);
      const epL = new THREE.Mesh(epGeo, bodyMat);
      epL.position.set(wid * 0.47, deckTopY + wingH * 0.52, -halfL + 0.12);
      const epR = new THREE.Mesh(epGeo, bodyMat);
      epR.position.set(-wid * 0.47, deckTopY + wingH * 0.52, -halfL + 0.12);
      bodyTilt.add(pylonL, pylonR, wingBlade, epL, epR);
    } else {
      const wingH = style.wingStyle === 'swan' ? 0.36 : 0.26;
      const pylonZ = -halfL + 0.18;
      const wingTopY = deckTopY + 0.04 + wingH;
      const pylonGeo = new THREE.BoxGeometry(0.048, wingH + 0.04, 0.2);
      const pylonL = new THREE.Mesh(pylonGeo, carbonMat);
      pylonL.position.set(0.42, deckTopY + wingH * 0.5, pylonZ);
      const pylonR = new THREE.Mesh(pylonGeo, carbonMat);
      pylonR.position.set(-0.42, deckTopY + wingH * 0.5, pylonZ);
      if (style.wingStyle === 'swan') {
        pylonL.rotation.x = 0.26;
        pylonR.rotation.x = 0.26;
      }

      const wingW = wid * 0.98;
      const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.042, 0.34), carbonMat);
      wingBlade.position.set(0, wingTopY, -halfL + 0.05);
      wingBlade.rotation.x = -0.11;
      wingBlade.castShadow = !isGhost;

      // Vertical carbon endplates with body-accented trim
      const epGeo = new THREE.BoxGeometry(0.036, 0.18, 0.42);
      const epL = new THREE.Mesh(epGeo, bodyMat);
      epL.position.set(wingW * 0.5, wingTopY - 0.015, -halfL + 0.05);
      const epR = new THREE.Mesh(epGeo, bodyMat);
      epR.position.set(-wingW * 0.5, wingTopY - 0.015, -halfL + 0.05);
      bodyTilt.add(pylonL, pylonR, wingBlade, epL, epR);
    }

    // 6. Exhaust Tailpipes & 3D Backfire Flame Cones
    const exhaustFlames = [];
    if (!isGhost) {
      const layout = style.exhaustLayout || 'quad';
      let pipeOffsets;
      if (layout === 'center') {
        pipeOffsets = [-0.11, 0.11];
      } else if (layout === 'twin') {
        pipeOffsets = [-wid * 0.3, wid * 0.3];
      } else {
        pipeOffsets = [-wid * 0.34, -wid * 0.25, wid * 0.25, wid * 0.34];
      }

      const pipeGeo = new THREE.CylinderGeometry(0.054, 0.054, 0.2, 12);
      pipeGeo.rotateX(Math.PI * 0.5);
      const pipeInnerGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.21, 10);
      pipeInnerGeo.rotateX(Math.PI * 0.5);

      const flameOuterGeo = new THREE.ConeGeometry(0.085, 0.56, 8);
      flameOuterGeo.rotateX(-Math.PI * 0.5);
      const flameInnerGeo = new THREE.ConeGeometry(0.048, 0.36, 8);
      flameInnerGeo.rotateX(-Math.PI * 0.5);

      const flameOuterMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.85,
        depthWrite: false
      });
      const flameInnerMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.95,
        depthWrite: false
      });

      pipeOffsets.forEach((px) => {
        const pipe = new THREE.Mesh(pipeGeo, rimMat);
        pipe.position.set(px, 0.24, -halfL - 0.03);
        const bore = new THREE.Mesh(pipeInnerGeo, rubberMat);
        bore.position.set(px, 0.24, -halfL - 0.035);
        bodyTilt.add(pipe, bore);

        const fGroup = new THREE.Group();
        fGroup.position.set(px, 0.24, -halfL - 0.11);
        const outer = new THREE.Mesh(flameOuterGeo, flameOuterMat);
        outer.position.z = -0.26;
        const inner = new THREE.Mesh(flameInnerGeo, flameInnerMat);
        inner.position.z = -0.17;
        fGroup.add(outer, inner);
        fGroup.visible = false;
        bodyTilt.add(fGroup);
        exhaustFlames.push(fGroup);
      });
    }

    // 7. 4 High-Detail Split-Spoke Alloy Wheels + Stationary Rotors & Calipers
    const tireGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 28);
    tireGeo.rotateZ(Math.PI * 0.5);
    const rimLipGeo = new THREE.CylinderGeometry(
      wheelRadius * 0.68,
      wheelRadius * 0.68,
      wheelWidth + 0.012,
      22
    );
    rimLipGeo.rotateZ(Math.PI * 0.5);
    const barrelGeo = new THREE.CylinderGeometry(
      wheelRadius * 0.61,
      wheelRadius * 0.61,
      wheelWidth + 0.018,
      18
    );
    barrelGeo.rotateZ(Math.PI * 0.5);
    const spokeGeo = new THREE.BoxGeometry(0.035, wheelRadius * 1.24, 0.034);
    const hubCapGeo = new THREE.CylinderGeometry(0.068, 0.068, wheelWidth + 0.03, 12);
    hubCapGeo.rotateZ(Math.PI * 0.5);

    const rotorGeo = new THREE.CylinderGeometry(wheelRadius * 0.52, wheelRadius * 0.52, 0.03, 18);
    rotorGeo.rotateZ(Math.PI * 0.5);
    const caliperGeo = new THREE.BoxGeometry(0.065, 0.14, 0.095);

    const wheelSpecs = [
      { x: trackHalf, z: frontZ, front: true, side: 1 },
      { x: -trackHalf, z: frontZ, front: true, side: -1 },
      { x: trackHalf, z: rearZ, front: false, side: 1 },
      { x: -trackHalf, z: rearZ, front: false, side: -1 }
    ];

    const frontPivots = [];
    const spinGroups = [];

    wheelSpecs.forEach((ws) => {
      const pivot = new THREE.Group();
      pivot.position.set(ws.x, wheelRadius, ws.z);

      // Non-spinning rotor & brake caliper inside wheel barrel
      if (!isGhost) {
        const rotor = new THREE.Mesh(rotorGeo, rotorMat);
        rotor.position.x = -ws.side * 0.03;
        const cal = new THREE.Mesh(caliperGeo, caliperMat);
        cal.position.set(ws.side * 0.02, 0.06, -0.09);
        pivot.add(rotor, cal);
      }

      const spin = new THREE.Group();
      pivot.add(spin);

      const tireMesh = new THREE.Mesh(tireGeo, rubberMat);
      tireMesh.castShadow = !isGhost;
      const barrelMesh = new THREE.Mesh(barrelGeo, carbonMat);
      const lipMesh = new THREE.Mesh(rimLipGeo, rimMat);
      const capMesh = new THREE.Mesh(hubCapGeo, carbonMat);
      spin.add(tireMesh, barrelMesh, lipMesh, capMesh);

      // 5 split-spoke Y-spokes pushed to outer face
      const faceX = ws.side * (wheelWidth * 0.5 + 0.004);
      for (let s = 0; s < 5; s++) {
        const ang = (s / 5) * Math.PI * 2;
        const spokeA = new THREE.Mesh(spokeGeo, rimMat);
        spokeA.position.x = faceX;
        spokeA.rotation.x = ang + 0.1;
        const spokeB = new THREE.Mesh(spokeGeo, rimMat);
        spokeB.position.x = faceX;
        spokeB.rotation.x = ang - 0.1;
        spin.add(spokeA, spokeB);
      }

      root.add(pivot);
      spinGroups.push(spin);
      if (ws.front) frontPivots.push(pivot);
    });

    return {
      root,
      bodyTilt,
      bodyMat,
      brakeLightMat,
      frontPivots,
      spinGroups,
      exhaustFlames,
      rearOffsetX: trackHalf,
      rearOffsetZ: rearZ
    };
  }

  class SkidmarkSystem {
    constructor(scene) {
      this.maxQuads = 1400;
      this.cursor = 0;

      const positions = new Float32Array(this.maxQuads * 4 * 3);
      const colors = new Float32Array(this.maxQuads * 4 * 4);
      const indices = [];

      for (let i = 0; i < this.maxQuads; i++) {
        const b = i * 4;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }

      this.geo = new THREE.BufferGeometry();
      this.geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      this.geo.setAttribute('color', new THREE.BufferAttribute(colors, 4));
      this.geo.setIndex(indices);

      this.mat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3
      });

      this.mesh = new THREE.Mesh(this.geo, this.mat);
      this.mesh.frustumCulled = false;
      scene.add(this.mesh);

      this.lastPoints = new Map();
    }

    clear() {
      this.geo.attributes.position.array.fill(0);
      this.geo.attributes.color.array.fill(0);
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.color.needsUpdate = true;
      this.lastPoints.clear();
      this.cursor = 0;
    }

    emitForCar(id, phys, rearHalfWidth, rearZ) {
      const shouldMark =
        phys.getSpeedKmh() > 18 &&
        (phys.handbrakeBlend > 0.35 || phys.isDrifting || phys.rearSlip > 0.85 || phys.surface === 'offtrack');

      if (!shouldMark) {
        this.lastPoints.delete(id + '_L');
        this.lastPoints.delete(id + '_R');
        return;
      }

      const sinH = Math.sin(phys.heading);
      const cosH = Math.cos(phys.heading);
      const rightX = -cosH;
      const rightZ = sinH;
      const y = phys.y + 0.04;

      const alpha = Math.min(0.62, 0.22 + phys.rearSlip * 0.35);
      const isOff = phys.surface === 'offtrack';
      const cr = isOff ? 0.32 : 0.05;
      const cg = isOff ? 0.25 : 0.05;
      const cb = isOff ? 0.18 : 0.06;

      const sides = [
        { key: id + '_L', side: -1 },
        { key: id + '_R', side: 1 }
      ];

      for (let s = 0; s < sides.length; s++) {
        const entry = sides[s];
        const wx = phys.x + sinH * rearZ + rightX * rearHalfWidth * entry.side;
        const wz = phys.z + cosH * rearZ + rightZ * rearHalfWidth * entry.side;

        const prev = this.lastPoints.get(entry.key);
        if (prev) {
          const dx = wx - prev.x;
          const dz = wz - prev.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.22 && dist < 4.0) {
            this.addQuad(prev.x, prev.y, prev.z, wx, y, wz, rightX, rightZ, 0.16, cr, cg, cb, alpha);
            this.lastPoints.set(entry.key, { x: wx, y, z: wz });
          } else if (dist >= 4.0) {
            this.lastPoints.set(entry.key, { x: wx, y, z: wz });
          }
        } else {
          this.lastPoints.set(entry.key, { x: wx, y, z: wz });
        }
      }
    }

    addQuad(x0, y0, z0, x1, y1, z1, rx, rz, halfW, cr, cg, cb, alpha) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.maxQuads;

      const pos = this.geo.attributes.position.array;
      const col = this.geo.attributes.color.array;

      const pBase = idx * 12;
      pos[pBase] = x0 - rx * halfW;
      pos[pBase + 1] = y0;
      pos[pBase + 2] = z0 - rz * halfW;

      pos[pBase + 3] = x0 + rx * halfW;
      pos[pBase + 4] = y0;
      pos[pBase + 5] = z0 + rz * halfW;

      pos[pBase + 6] = x1 - rx * halfW;
      pos[pBase + 7] = y1;
      pos[pBase + 8] = z1 - rz * halfW;

      pos[pBase + 9] = x1 + rx * halfW;
      pos[pBase + 10] = y1;
      pos[pBase + 11] = z1 + rz * halfW;

      const cBase = idx * 16;
      for (let k = 0; k < 4; k++) {
        col[cBase + k * 4] = cr;
        col[cBase + k * 4 + 1] = cg;
        col[cBase + k * 4 + 2] = cb;
        col[cBase + k * 4 + 3] = alpha;
      }

      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.color.needsUpdate = true;
    }
  }

  class SmokeSystem {
    constructor(scene) {
      this.poolSize = 110;
      this.particles = [];
      this.cursor = 0;

      const geo = new THREE.SphereGeometry(0.32, 6, 5);
      for (let i = 0; i < this.poolSize; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xe2e8f0,
          transparent: true,
          opacity: 0,
          depthWrite: false
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        scene.add(mesh);
        this.particles.push({
          mesh,
          mat,
          vx: 0,
          vy: 0,
          vz: 0,
          life: 0,
          maxLife: 0.6
        });
      }
      this.spawnAccum = 0;
    }

    clear() {
      for (let i = 0; i < this.poolSize; i++) {
        this.particles[i].life = 0;
        this.particles[i].mesh.visible = false;
      }
    }

    emitForCar(dt, phys, rearHalfWidth, rearZ) {
      const speed = phys.getSpeedKmh();
      const emit =
        speed > 22 &&
        (phys.handbrakeBlend > 0.35 || phys.isDrifting || phys.rearSlip > 0.85 || phys.surface === 'offtrack');
      if (!emit) return;

      this.spawnAccum += dt;
      if (this.spawnAccum < 0.032) return;
      this.spawnAccum = 0;

      const sinH = Math.sin(phys.heading);
      const cosH = Math.cos(phys.heading);
      const rightX = -cosH;
      const rightZ = sinH;
      const isOff = phys.surface === 'offtrack';

      for (let side = -1; side <= 1; side += 2) {
        const p = this.particles[this.cursor];
        this.cursor = (this.cursor + 1) % this.poolSize;

        p.mesh.position.set(
          phys.x + sinH * rearZ + rightX * rearHalfWidth * side + (Math.random() - 0.5) * 0.25,
          phys.y + 0.22,
          phys.z + cosH * rearZ + rightZ * rearHalfWidth * side + (Math.random() - 0.5) * 0.25
        );
        p.mesh.scale.setScalar(0.8 + Math.random() * 0.45);
        p.vx = (Math.random() - 0.5) * 1.4;
        p.vy = 1.0 + Math.random() * 1.1;
        p.vz = (Math.random() - 0.5) * 1.4;
        p.maxLife = isOff ? 0.55 : 0.72;
        p.life = p.maxLife;
        p.mat.color.setHex(isOff ? 0xa89275 : 0xe5e7eb);
        p.mat.opacity = isOff ? 0.45 : 0.38;
        p.mesh.visible = true;
      }
    }

    update(dt) {
      for (let i = 0; i < this.poolSize; i++) {
        const p = this.particles[i];
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
          continue;
        }
        const frac = p.life / p.maxLife;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        const s = 1.0 + (1.0 - frac) * 2.6;
        p.mesh.scale.setScalar(s);
        p.mat.opacity = frac * 0.36;
      }
    }
  }

  class WorldRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.06;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      this.scene = new THREE.Scene();
      this.envRT = createStudioEnvMap(this.renderer);
      if (this.envRT) {
        this.scene.environment = this.envRT.texture;
      }
      this.camera = new THREE.PerspectiveCamera(
        60,
        window.innerWidth / window.innerHeight,
        0.2,
        1800
      );

      this.worldGroup = new THREE.Group();
      this.scene.add(this.worldGroup);

      this.textures = {
        asphalt: createAsphaltTexture(),
        kerb: createKerbTexture(),
        checker: createCheckerTexture(),
        board150: createBrakingBoardTexture(150),
        board100: createBrakingBoardTexture(100),
        board50: createBrakingBoardTexture(50)
      };

      this.skidmarks = new SkidmarkSystem(this.scene);
      this.smoke = new SmokeSystem(this.scene);

      this.racingLineMesh = null;
      this.showRacingLine = true;
      this.cameraMode = 0;

      this.camPos = new THREE.Vector3(0, 4, -10);
      this.camLook = new THREE.Vector3(0, 1, 5);
      this.camYaw = 0;
      this.camHeightY = 2.85;
      this.camDistOff = 0;
      this.camInit = false;
      this.camFocusOffset = new THREE.Vector3();
      this.prevFollowPhys = null;
      this.raycaster = new THREE.Raycaster();
      this.garageAngle = 0.65;

      this.playerCar = null;
      this.ghostCar = null;
      this.aiCars = [];

      window.addEventListener('resize', () => this.onResize());
    }

    onResize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    }

    setRacingLineVisible(visible) {
      this.showRacingLine = !!visible;
      if (this.racingLineMesh) {
        this.racingLineMesh.visible = this.showRacingLine;
      }
    }

    cycleCamera() {
      this.cameraMode = (this.cameraMode + 1) % CAMERA_MODES.length;
      return CAMERA_MODES[this.cameraMode];
    }

    getCameraModeInfo() {
      return CAMERA_MODES[this.cameraMode];
    }

    loadTrack(track) {
      this.camInit = false;
      this.camFocusOffset.set(0, 0, 0);
      this.prevFollowPhys = null;
      // Clear previous world objects
      while (this.worldGroup.children.length > 0) {
        this.worldGroup.remove(this.worldGroup.children[0]);
      }
      this.skidmarks.clear();
      this.smoke.clear();

      const isSunset = track.theme === 'sunset';
      this.scene.fog = new THREE.FogExp2(isSunset ? 0xc06c5c : 0xc7def5, isSunset ? 0.0014 : 0.00095);

      // Sky & Lighting
      const sky = createSkyDome(track.theme);
      this.worldGroup.add(sky);

      const hemi = new THREE.HemisphereLight(
        isSunset ? 0xffcba4 : 0xdbeafe,
        isSunset ? 0x3b2f2f : 0x3f4e37,
        isSunset ? 0.85 : 0.95
      );
      this.worldGroup.add(hemi);

      const sun = new THREE.DirectionalLight(isSunset ? 0xffb36b : 0xfff8eb, isSunset ? 1.75 : 1.55);
      this.sunOffset = new THREE.Vector3(isSunset ? -180 : 140, isSunset ? 95 : 190, isSunset ? 130 : 120);
      sun.position.copy(this.sunOffset);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 750;
      sun.shadow.camera.left = -260;
      sun.shadow.camera.right = 260;
      sun.shadow.camera.top = 260;
      sun.shadow.camera.bottom = -260;
      sun.shadow.bias = -0.0004;
      this.sunLight = sun;
      this.worldGroup.add(sun);
      this.worldGroup.add(sun.target);

      // Ground plane (expanded to cover high-speed circuits comfortably)
      const groundTex = createGroundTexture(track.theme);
      const groundMat = new THREE.MeshStandardMaterial({
        map: groundTex,
        roughness: 0.96,
        metalness: 0.0
      });
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(3400, 3400), groundMat);
      ground.rotation.x = -Math.PI * 0.5;
      ground.position.y = -0.35;
      ground.receiveShadow = true;
      this.worldGroup.add(ground);

      // Sloped rocky mountain embankment beneath elevated roads
      if ((track.maxElevation || 0) > 1.2) {
        this.buildTrackEmbankment(track);
      }

      // Warm Sand / Gravel Trap Runoff apron ribbon
      const runoffGeo = buildRibbonGeometry(
        track.points,
        track.rights,
        track.wallOffset + 0.6,
        track.wallOffset + 0.6,
        -0.035,
        10
      );
      const sandTex = createSandTexture(track.theme);
      const runoffMat = new THREE.MeshStandardMaterial({
        map: sandTex,
        color: 0xffffff,
        roughness: 0.96,
        metalness: 0.0
      });
      const runoffMesh = new THREE.Mesh(runoffGeo, runoffMat);
      runoffMesh.receiveShadow = true;
      this.worldGroup.add(runoffMesh);

      // Main Asphalt Track Ribbon
      const asphaltGeo = buildRibbonGeometry(
        track.points,
        track.rights,
        track.halfWidth,
        track.halfWidth,
        0.0,
        12
      );
      const asphaltMat = new THREE.MeshStandardMaterial({
        map: this.textures.asphalt,
        roughness: 0.72,
        metalness: 0.05
      });
      const asphaltMesh = new THREE.Mesh(asphaltGeo, asphaltMat);
      asphaltMesh.receiveShadow = true;
      this.worldGroup.add(asphaltMesh);

      // Start / Finish Checkered Strip
      const sfInfo = track.getPointAtProgress(0);
      const sfGeo = new THREE.PlaneGeometry(track.width - 0.5, 3.6);
      const sfMat = new THREE.MeshStandardMaterial({
        map: this.textures.checker,
        roughness: 0.55,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      const sfMesh = new THREE.Mesh(sfGeo, sfMat);
      sfMesh.rotation.x = -Math.PI * 0.5;
      sfMesh.rotation.z = -Math.atan2(sfInfo.tangent.x, sfInfo.tangent.z);
      sfMesh.position.set(sfInfo.point.x, sfInfo.point.y + 0.015, sfInfo.point.z);
      sfMesh.receiveShadow = true;
      this.worldGroup.add(sfMesh);

      // Raised Corner Kerbs
      this.buildKerbs(track);

      // Guardrail Barriers
      this.buildBarriers(track);

      // Dynamic Racing Line
      this.buildRacingLine(track);

      // Start/Finish Gantry, Pit Building & Grandstands
      this.buildVenueStructures(track, sfInfo);

      // Braking Distance Boards (150m, 100m, 50m)
      this.buildBrakingBoards(track);

      // Perimeter Trees
      this.buildSceneryTrees(track, isSunset);
    }

    buildTrackEmbankment(track) {
      const n = track.samples;
      const embMat = new THREE.MeshStandardMaterial({
        color: 0x5b554c,
        roughness: 0.95,
        metalness: 0.0
      });

      [-1, 1].forEach((sideSign) => {
        const positions = [];
        const indices = [];
        const topOff = (track.wallOffset + 0.55) * sideSign;
        for (let i = 0; i <= n; i++) {
          const idx = i % n;
          const p = track.points[idx];
          const r = track.rights[idx];
          const botOff = (track.wallOffset + 10.0 + Math.max(0, p.y) * 0.95) * sideSign;

          positions.push(p.x + r.x * topOff, p.y - 0.04, p.z + r.z * topOff);
          positions.push(p.x + r.x * botOff, -0.5, p.z + r.z * botOff);

          if (i < n) {
            const a = i * 2;
            const b = i * 2 + 1;
            const c = (i + 1) * 2;
            const d = (i + 1) * 2 + 1;
            if (sideSign > 0) {
              indices.push(a, c, b, b, c, d);
            } else {
              indices.push(a, b, c, b, d, c);
            }
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, embMat);
        mesh.receiveShadow = true;
        this.worldGroup.add(mesh);
      });
    }

    buildKerbs(track) {
      const n = track.samples;
      const kerbMat = new THREE.MeshStandardMaterial({
        map: this.textures.kerb,
        roughness: 0.65
      });

      const buildSideKerbs = (flags, sideSign) => {
        const positions = [];
        const normals = [];
        const uvs = [];
        const indices = [];
        let vCoord = 0;

        for (let i = 0; i < n; i++) {
          if (!flags[i]) continue;
          const next = (i + 1) % n;
          const p0 = track.points[i];
          const p1 = track.points[next];
          const r0 = track.rights[i];
          const r1 = track.rights[next];

          const innerOff = (track.halfWidth - 0.12) * sideSign;
          const outerOff = (track.halfWidth + track.kerbWidth) * sideSign;
          const segLen = p0.distanceTo(p1);
          const vNext = vCoord + segLen * 0.45;

          const base = positions.length / 3;
          // 4 vertices per segment
          positions.push(
            p0.x + r0.x * innerOff, p0.y + 0.024, p0.z + r0.z * innerOff,
            p0.x + r0.x * outerOff, p0.y + 0.008, p0.z + r0.z * outerOff,
            p1.x + r1.x * innerOff, p1.y + 0.024, p1.z + r1.z * innerOff,
            p1.x + r1.x * outerOff, p1.y + 0.008, p1.z + r1.z * outerOff
          );
          for (let k = 0; k < 4; k++) normals.push(0, 1, 0);
          uvs.push(0, vCoord, 1, vCoord, 0, vNext, 1, vNext);
          if (sideSign > 0) {
            indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
          } else {
            indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
          }
          vCoord = vNext;
        }

        if (positions.length === 0) return;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        const mesh = new THREE.Mesh(geo, kerbMat);
        mesh.receiveShadow = true;
        this.worldGroup.add(mesh);
      };

      buildSideKerbs(track.kerbLeft, -1);
      buildSideKerbs(track.kerbRight, 1);
    }

    buildBarriers(track) {
      const n = track.samples;
      const railMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.65,
        roughness: 0.35,
        side: THREE.DoubleSide
      });

      [-1, 1].forEach((sideSign) => {
        const positions = [];
        const indices = [];
        const off = track.wallOffset * sideSign;
        for (let i = 0; i <= n; i++) {
          const idx = i % n;
          const p = track.points[idx];
          const r = track.rights[idx];
          const wx = p.x + r.x * off;
          const wz = p.z + r.z * off;
          positions.push(wx, p.y - 0.05, wz);
          positions.push(wx, p.y + 0.88, wz);
          if (i < n) {
            const a = i * 2;
            const b = i * 2 + 1;
            const c = (i + 1) * 2;
            const d = (i + 1) * 2 + 1;
            if (sideSign > 0) {
              indices.push(a, b, c, b, d, c);
            } else {
              indices.push(a, c, b, b, c, d);
            }
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, railMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.worldGroup.add(mesh);
      });
    }

    buildRacingLine(track) {
      const n = track.samples;
      const geo = buildRibbonGeometry(track.points, track.rights, 0.55, 0.55, 0.032, 1);
      const colors = new Float32Array((n + 1) * 2 * 3);
      const col = new THREE.Color();

      for (let i = 0; i <= n; i++) {
        const idx = i % n;
        const ahead = (idx + 5) % n;
        const dv = track.idealSpeed[ahead] - track.idealSpeed[idx];
        if (dv < -2.2) {
          // Braking zone -> red/orange
          col.setHex(0xef4444);
        } else if (dv < 0.8 && Math.abs(track.curvatures[idx]) > 0.009) {
          // Apex -> amber
          col.setHex(0xf59e0b);
        } else {
          // Acceleration -> emerald green
          col.setHex(0x22c55e);
        }

        const base = i * 6;
        colors[base] = col.r;
        colors[base + 1] = col.g;
        colors[base + 2] = col.b;
        colors[base + 3] = col.r;
        colors[base + 4] = col.g;
        colors[base + 5] = col.b;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      this.racingLineMesh = new THREE.Mesh(geo, mat);
      this.racingLineMesh.visible = this.showRacingLine;
      this.worldGroup.add(this.racingLineMesh);
    }

    buildVenueStructures(track, sfInfo) {
      const gantry = new THREE.Group();
      const span = track.wallOffset * 2 + 2;
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
      const bannerMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 });

      const pillarGeo = new THREE.BoxGeometry(1.1, 7.2, 1.1);
      const pL = new THREE.Mesh(pillarGeo, steelMat);
      pL.position.set(-span * 0.5, 3.6, 0);
      const pR = new THREE.Mesh(pillarGeo, steelMat);
      pR.position.set(span * 0.5, 3.6, 0);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(span + 1.4, 1.4, 1.2), bannerMat);
      beam.position.set(0, 6.7, 0);
      beam.castShadow = true;

      // Racing red/green gantry strip
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(span * 0.65, 0.25, 1.26),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.9 })
      );
      strip.position.set(0, 6.3, 0);
      gantry.add(pL, pR, beam, strip);

      gantry.position.copy(sfInfo.point);
      gantry.rotation.y = Math.atan2(sfInfo.tangent.x, sfInfo.tangent.z);
      this.worldGroup.add(gantry);

      if (track.isSkidpad) {
        // Central observation tower at circle center + drift clipping cones
        const cx = (track.bounds.minX + track.bounds.maxX) * 0.5;
        const cz = (track.bounds.minZ + track.bounds.maxZ) * 0.5;

        const towerBase = new THREE.Mesh(
          new THREE.CylinderGeometry(5.5, 6.2, 2.2, 16),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
        );
        towerBase.position.set(cx, 1.1, cz);
        towerBase.castShadow = true;
        towerBase.receiveShadow = true;

        const towerDeck = new THREE.Mesh(
          new THREE.CylinderGeometry(4.2, 4.2, 6.5, 12),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
        );
        towerDeck.position.set(cx, 5.4, cz);
        towerDeck.castShadow = true;

        const beacon = new THREE.Mesh(
          new THREE.CylinderGeometry(4.6, 4.6, 0.5, 12),
          new THREE.MeshStandardMaterial({
            color: 0xf59e0b,
            emissive: 0xd97706,
            emissiveIntensity: 0.8
          })
        );
        beacon.position.set(cx, 8.9, cz);
        this.worldGroup.add(towerBase, towerDeck, beacon);

        // 16 bright orange & white drift clipping cones around inner kerb line
        const coneBodyGeo = new THREE.ConeGeometry(0.36, 0.92, 10);
        const coneBodyMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
        const coneBaseGeo = new THREE.BoxGeometry(0.68, 0.08, 0.68);
        const coneBaseMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
        const coneCount = 16;
        for (let i = 0; i < coneCount; i++) {
          const info = track.getPointAtProgress((i + 0.5) / coneCount);
          const coneGroup = new THREE.Group();
          const cBase = new THREE.Mesh(coneBaseGeo, coneBaseMat);
          cBase.position.y = 0.04;
          const cBody = new THREE.Mesh(coneBodyGeo, coneBodyMat);
          cBody.position.y = 0.5;
          cBody.castShadow = true;
          coneGroup.add(cBase, cBody);
          const off = track.halfWidth + 0.65; // inner apex line
          coneGroup.position.set(
            info.point.x + info.right.x * off,
            info.point.y,
            info.point.z + info.right.z * off
          );
          this.worldGroup.add(coneGroup);
        }
        return;
      }

      // Pit building & grandstands along main straight
      const pitGeo = new THREE.BoxGeometry(10, 5.5, 72);
      const pitMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
      const pit = new THREE.Mesh(pitGeo, pitMat);
      pit.position.set(
        sfInfo.point.x + sfInfo.right.x * (track.wallOffset + 9),
        sfInfo.point.y + 2.75,
        sfInfo.point.z + sfInfo.right.z * (track.wallOffset + 9)
      );
      pit.rotation.y = Math.atan2(sfInfo.tangent.x, sfInfo.tangent.z);
      pit.castShadow = true;
      pit.receiveShadow = true;
      this.worldGroup.add(pit);

      // Grandstands on opposite side
      const standMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
      for (let tier = 0; tier < 3; tier++) {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.8, 68), standMat);
        const sideOffset = -(track.wallOffset + 7 + tier * 4.2);
        stand.position.set(
          sfInfo.point.x + sfInfo.right.x * sideOffset,
          sfInfo.point.y + 0.9 + tier * 1.6,
          sfInfo.point.z + sfInfo.right.z * sideOffset
        );
        stand.rotation.y = Math.atan2(sfInfo.tangent.x, sfInfo.tangent.z);
        stand.castShadow = true;
        stand.receiveShadow = true;
        this.worldGroup.add(stand);
      }
    }

    buildBrakingBoards(track) {
      const boards = [
        { dist: 150, tex: this.textures.board150 },
        { dist: 100, tex: this.textures.board100 },
        { dist: 50, tex: this.textures.board50 }
      ];
      const boardGeo = new THREE.BoxGeometry(1.4, 1.4, 0.14);
      const postMat = new THREE.MeshStandardMaterial({ color: 0x64748b });

      track.brakingZones.forEach((bz) => {
        boards.forEach((b) => {
          const sPos = (bz.s - b.dist / track.totalLength + 1) % 1;
          const info = track.getPointAtProgress(sPos);
          const group = new THREE.Group();
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 0.14), postMat);
          post.position.y = 0.9;
          const sign = new THREE.Mesh(
            boardGeo,
            new THREE.MeshStandardMaterial({ map: b.tex, roughness: 0.5 })
          );
          sign.position.y = 1.9;
          group.add(post, sign);

          const off = -(track.wallOffset + 1.2);
          group.position.set(
            info.point.x + info.right.x * off,
            info.point.y,
            info.point.z + info.right.z * off
          );
          group.rotation.y = Math.atan2(info.tangent.x, info.tangent.z);
          this.worldGroup.add(group);
        });
      });
    }

    buildSceneryTrees(track, isSunset) {
      const treePositions = [];
      const minClearanceSq = (track.wallOffset + 10) * (track.wallOffset + 10);
      const cx = (track.bounds.minX + track.bounds.maxX) * 0.5;
      const cz = (track.bounds.minZ + track.bounds.maxZ) * 0.5;
      const trackSpan = Math.hypot(
        track.bounds.maxX - track.bounds.minX,
        track.bounds.maxZ - track.bounds.minZ
      );
      const maxTreeRadius = Math.max(460, trackSpan * 0.65 + 240);
      const skidpadOuterR = track.isSkidpad ? 62 + track.wallOffset + 14 : 0;

      for (let i = 0; i < 240; i++) {
        const angle = Math.random() * Math.PI * 2;
        const rad = track.isSkidpad
          ? skidpadOuterR + Math.random() * 280
          : 25 + Math.random() * maxTreeRadius;
        const x = cx + Math.cos(angle) * rad;
        const z = cz + Math.sin(angle) * rad;

        if (track.isSkidpad && Math.hypot(x - cx, z - cz) < skidpadOuterR) {
          continue;
        }

        let tooClose = false;
        for (let k = 0; k < track.samples; k += 4) {
          const p = track.points[k];
          const dx = x - p.x;
          const dz = z - p.z;
          if (dx * dx + dz * dz < minClearanceSq) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) {
          treePositions.push({ x, z, scale: 0.8 + Math.random() * 1.1 });
        }
      }

      if (treePositions.length === 0) return;

      const trunkGeo = new THREE.CylinderGeometry(0.32, 0.45, 3.2, 6);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.9 });
      const crownGeo = new THREE.ConeGeometry(2.6, 8.2, 7);
      const crownMat = new THREE.MeshStandardMaterial({
        color: isSunset ? 0x264027 : 0x1e4d2b,
        roughness: 0.88
      });

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
      const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
      trunks.castShadow = true;
      crowns.castShadow = true;

      const dummy = new THREE.Object3D();
      treePositions.forEach((tp, idx) => {
        dummy.position.set(tp.x, 1.3 * tp.scale, tp.z);
        dummy.scale.setScalar(tp.scale);
        dummy.updateMatrix();
        trunks.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(tp.x, 5.5 * tp.scale, tp.z);
        dummy.scale.setScalar(tp.scale);
        dummy.updateMatrix();
        crowns.setMatrixAt(idx, dummy.matrix);
      });

      this.worldGroup.add(trunks, crowns);
    }

    setPlayerCar(carDef, colorHex) {
      if (this.playerCar) {
        this.scene.remove(this.playerCar.root);
      }
      this.playerCar = createCarMesh(carDef, colorHex, false);
      this.scene.add(this.playerCar.root);

      if (this.ghostCar) {
        this.scene.remove(this.ghostCar.root);
      }
      this.ghostCar = createCarMesh(carDef, '#38bdf8', true);
      this.ghostCar.root.visible = false;
      this.scene.add(this.ghostCar.root);
    }

    setAICars(aiEntries) {
      this.aiCars.forEach((c) => this.scene.remove(c.root));
      this.aiCars = aiEntries.map((entry, idx) => {
        const mesh = createCarMesh(entry.carDef, entry.color, false);
        mesh.root.userData.carIndex = idx;
        this.scene.add(mesh.root);
        return mesh;
      });
    }

    pickCarAtScreenPoint(clientX, clientY) {
      if (!this.aiCars || this.aiCars.length === 0) return -1;
      const dom = this.renderer.domElement;
      const rect = dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return -1;
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      const roots = this.aiCars.map((c) => c.root);
      const hits = this.raycaster.intersectObjects(roots, true);
      if (!hits || hits.length === 0) return -1;
      let cur = hits[0].object;
      while (cur) {
        if (cur.userData && typeof cur.userData.carIndex === 'number') {
          return cur.userData.carIndex;
        }
        cur = cur.parent;
      }
      return -1;
    }

    updateOverviewCamera(dt, carPhysList) {
      if (!carPhysList || carPhysList.length === 0) return;
      let cx = 0;
      let cy = 0;
      let cz = 0;
      let avgSin = 0;
      let avgCos = 0;
      const count = carPhysList.length;
      for (let i = 0; i < count; i++) {
        const p = carPhysList[i];
        cx += p.x;
        cy += p.y;
        cz += p.z;
        avgSin += Math.sin(p.heading);
        avgCos += Math.cos(p.heading);
      }
      cx /= count;
      cy /= count;
      cz /= count;

      let spread = 0;
      for (let i = 0; i < count; i++) {
        const p = carPhysList[i];
        const d = Math.hypot(p.x - cx, p.z - cz);
        if (d > spread) spread = d;
      }

      const targetYaw = Math.atan2(avgSin, avgCos) + 0.38;
      const height = Math.max(18, Math.min(48, 16 + spread * 0.42));
      const backDist = Math.max(24, Math.min(62, 22 + spread * 0.55));

      let yawDelta = targetYaw - this.camYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      this.camYaw += yawDelta * (1 - Math.exp(-dt * 4.5));

      const desiredPos = new THREE.Vector3(
        cx - Math.sin(this.camYaw) * backDist,
        cy + height,
        cz - Math.cos(this.camYaw) * backDist
      );
      const desiredLook = new THREE.Vector3(cx, cy + 1.0, cz);
      const alpha = 1 - Math.exp(-dt * 7.5);
      this.camPos.lerp(desiredPos, alpha);
      this.camLook.lerp(desiredLook, alpha);
      this.prevFollowPhys = null;
      this.camFocusOffset.set(0, 0, 0);

      if (Math.abs(this.camera.fov - 56) > 0.1) {
        this.camera.fov += (56 - this.camera.fov) * Math.min(1, dt * 6);
        this.camera.updateProjectionMatrix();
      }
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);

      if (this.sunLight && this.sunOffset) {
        this.sunLight.target.position.set(cx, cy, cz);
        this.sunLight.position.set(
          cx + this.sunOffset.x,
          cy + this.sunOffset.y,
          cz + this.sunOffset.z
        );
      }
    }

    syncCarMesh(meshObj, phys, dt, emitFx) {
      if (!meshObj || !phys) return;
      meshObj.root.position.set(phys.x, phys.y, phys.z);
      meshObj.root.rotation.y = phys.heading;

      meshObj.bodyTilt.rotation.x = phys.pitch + (phys.slopePitch || 0);
      meshObj.bodyTilt.rotation.z = -phys.roll;

      for (let i = 0; i < meshObj.frontPivots.length; i++) {
        meshObj.frontPivots[i].rotation.y = -phys.steerAngle;
      }
      for (let i = 0; i < meshObj.spinGroups.length; i++) {
        meshObj.spinGroups[i].rotation.x = i < 2 ? phys.wheelSpin : phys.rearWheelSpin;
      }

      if (meshObj.brakeLightMat) {
        const braking = phys.brake > 0.1;
        meshObj.brakeLightMat.emissiveIntensity = braking ? 2.4 : 0.45;
      }

      if (meshObj.exhaustFlames && meshObj.exhaustFlames.length > 0) {
        const showFlame = (phys.flameTimer || 0) > 0;
        for (let i = 0; i < meshObj.exhaustFlames.length; i++) {
          const fg = meshObj.exhaustFlames[i];
          fg.visible = showFlame;
          if (showFlame) {
            const flick = 0.78 + Math.random() * 0.72;
            fg.scale.set(0.85 + Math.random() * 0.35, 0.85 + Math.random() * 0.35, flick);
          }
        }
      }

      if (emitFx) {
        this.skidmarks.emitForCar(
          emitFx.id,
          phys,
          meshObj.rearOffsetX,
          meshObj.rearOffsetZ
        );
        this.smoke.emitForCar(
          dt,
          phys,
          meshObj.rearOffsetX,
          meshObj.rearOffsetZ
        );
      }
    }

    updateGhost(sample) {
      if (!this.ghostCar) return;
      if (!sample) {
        this.ghostCar.root.visible = false;
        return;
      }
      this.ghostCar.root.visible = true;
      this.ghostCar.root.position.set(sample.x, sample.y, sample.z);
      this.ghostCar.root.rotation.y = sample.heading;
      this.ghostCar.bodyTilt.rotation.x = sample.pitch || 0;
      this.ghostCar.bodyTilt.rotation.z = -(sample.roll || 0);
    }

    updateGarageCamera(dt, phys) {
      if (!phys) return;
      this.garageAngle += dt * 0.28;
      const dist = 6.55;
      const cx = phys.x + Math.sin(this.garageAngle) * dist;
      const cz = phys.z + Math.cos(this.garageAngle) * dist;
      this.camera.position.set(cx, phys.y + 1.95, cz);
      this.camera.lookAt(phys.x, phys.y + 0.25, phys.z);
      if (this.camera.fov !== 52) {
        this.camera.fov = 52;
        this.camera.updateProjectionMatrix();
      }
    }

    updateRaceCamera(dt, phys) {
      if (!phys) return;
      const sinH = Math.sin(phys.heading);
      const cosH = Math.cos(phys.heading);
      const speedKmh = phys.getSpeedKmh();

      // Dynamic FOV subtly expands at high speed without arcade distortion
      const targetFov =
        this.cameraMode === 2 || this.cameraMode === 3
          ? 68 + Math.min(8, (speedKmh / 240) * 8)
          : 58 + Math.min(11, (speedKmh / 240) * 11);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
        this.camera.updateProjectionMatrix();
      }

      if (this.cameraMode === 2) {
        this.prevFollowPhys = phys;
        this.camFocusOffset.set(0, 0, 0);
        // Hood / Bonnet Cam
        this.camera.position.set(
          phys.x + sinH * 0.4,
          phys.y + 1.32,
          phys.z + cosH * 0.4
        );
        this.camera.lookAt(
          phys.x + sinH * 18,
          phys.y + 1.05,
          phys.z + cosH * 18
        );
      } else if (this.cameraMode === 3) {
        this.prevFollowPhys = phys;
        this.camFocusOffset.set(0, 0, 0);
        // Bumper Cam
        this.camera.position.set(
          phys.x + sinH * 2.1,
          phys.y + 0.62,
          phys.z + cosH * 2.1
        );
        this.camera.lookAt(
          phys.x + sinH * 22,
          phys.y + 0.62,
          phys.z + cosH * 22
        );
      } else {
        // Chase or 3/4 Side Drift Preview camera
        const vxWorld = phys.vLong * sinH - phys.vLat * cosH;
        const vzWorld = phys.vLong * cosH + phys.vLat * sinH;
        const velAngle =
          speedKmh > 14 && phys.vLong > 2
            ? Math.atan2(vxWorld, vzWorld)
            : phys.heading;

        // Shortest angle blend (velocity vector + car nose during drifts)
        let diff = velAngle - phys.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const isSidePreview = this.cameraMode === 4;
        const targetCamYaw = phys.heading + diff * 0.52 + (isSidePreview ? 0.62 : 0);

        const dist = isSidePreview ? 6.4 : this.cameraMode === 0 ? 7.6 : 5.4;
        const height = isSidePreview ? 2.3 : this.cameraMode === 0 ? 2.85 : 2.15;

        if (!this.camInit || (!this.prevFollowPhys && Math.hypot(this.camPos.x - phys.x, this.camPos.z - phys.z) > 85)) {
          this.camYaw = targetCamYaw;
          this.camHeightY = phys.y + height;
          this.camDistOff = 0;
          this.camFocusOffset.set(0, 0, 0);
          this.camInit = true;
        } else {
          if (this.prevFollowPhys && this.prevFollowPhys !== phys) {
            // Smooth camera glide when clicking to inspect a different AI car
            const oldPosX = this.camPos.x;
            const oldPosY = this.camPos.y;
            const oldPosZ = this.camPos.z;
            this.camYaw = targetCamYaw;
            this.camHeightY = phys.y + height;
            this.camFocusOffset.set(
              oldPosX - (phys.x - Math.sin(this.camYaw) * dist),
              oldPosY - this.camHeightY,
              oldPosZ - (phys.z - Math.cos(this.camYaw) * dist)
            );
          } else {
            let yawDelta = targetCamYaw - this.camYaw;
            while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
            while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
            this.camYaw += yawDelta * (1 - Math.exp(-dt * 8.5));
            this.camHeightY += (phys.y + height - this.camHeightY) * (1 - Math.exp(-dt * 12));
            const longGClamped = Math.max(-0.32, Math.min(0.42, (phys.longG || 0) * 0.24));
            this.camDistOff += (longGClamped - this.camDistOff) * (1 - Math.exp(-dt * 4.5));
            this.camFocusOffset.multiplyScalar(Math.exp(-dt * 8.5));
          }
        }
        this.prevFollowPhys = phys;

        // Car-anchored cylindrical positioning eliminates longitudinal rubber-band shudder
        const effDist = dist + (isSidePreview ? 0 : this.camDistOff);
        this.camPos.set(
          phys.x - Math.sin(this.camYaw) * effDist + this.camFocusOffset.x,
          this.camHeightY + this.camFocusOffset.y,
          phys.z - Math.cos(this.camYaw) * effDist + this.camFocusOffset.z
        );
        if (isSidePreview) {
          this.camLook.set(phys.x + sinH * 1.4, phys.y + 0.85, phys.z + cosH * 1.4);
        } else {
          this.camLook.set(
            phys.x + Math.sin(this.camYaw) * 6.5,
            phys.y + 1.05,
            phys.z + Math.cos(this.camYaw) * 6.5
          );
        }

        this.camera.position.copy(this.camPos);
        this.camera.lookAt(this.camLook);
      }

      // Keep shadow frustum centered near player + subtle impact camera shake
      if ((phys.impactShake || 0) > 0.01) {
        const sk = phys.impactShake * 0.24;
        this.camera.position.x += (Math.random() - 0.5) * sk;
        this.camera.position.y += (Math.random() - 0.5) * sk * 0.7;
        this.camera.position.z += (Math.random() - 0.5) * sk;
      }
      if (this.sunLight && this.sunOffset) {
        this.sunLight.target.position.set(phys.x, phys.y, phys.z);
        this.sunLight.position.set(
          phys.x + this.sunOffset.x,
          phys.y + this.sunOffset.y,
          phys.z + this.sunOffset.z
        );
      }
    }

    render(dt) {
      this.smoke.update(dt);
      this.renderer.render(this.scene, this.camera);
    }
  }

  ApexGP.Renderer = {
    WorldRenderer,
    CAMERA_MODES
  };
})();
