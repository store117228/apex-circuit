(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});

  const CAMERA_MODES = [
    { id: 'chase_far', name: '체이스 (원거리)' },
    { id: 'chase_near', name: '체이스 (근거리)' },
    { id: 'hood', name: '보닛 시점' },
    { id: 'free_cam', name: '자유 시점' }
  ];

  let _maxAnisotropy = 16;

  function applyCrispTexture(tex, maxLevel) {
    if (!tex) return tex;
    const cap = Math.min(_maxAnisotropy || 16, maxLevel || 16);
    tex.anisotropy = Math.max(tex.anisotropy || 1, cap);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    return tex;
  }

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
    tex.encoding = THREE.sRGBEncoding;
    return applyCrispTexture(tex);
  }

  function createMultiSurfaceRoadTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#c8cbd2';
    ctx.fillRect(0, 0, 512, 512);
    const groove = ctx.createLinearGradient(0, 0, 512, 0);
    groove.addColorStop(0.0, 'rgba(60,64,72,0.0)');
    groove.addColorStop(0.28, 'rgba(40,44,52,0.12)');
    groove.addColorStop(0.5, 'rgba(30,34,40,0.16)');
    groove.addColorStop(0.72, 'rgba(40,44,52,0.12)');
    groove.addColorStop(1.0, 'rgba(60,64,72,0.0)');
    ctx.fillStyle = groove;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const bright = Math.random() > 0.45;
      ctx.fillStyle = bright ? 'rgba(255,255,255,0.16)' : 'rgba(40,42,46,0.18)';
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.fillStyle = 'rgba(248, 250, 252, 0.42)';
    ctx.fillRect(10, 0, 7, 512);
    ctx.fillRect(495, 0, 7, 512);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return applyCrispTexture(tex);
  }

  function createKerbTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 128, 128, 128);

    // Sawtooth step crease shadows & leading highlights so raised 8.5cm kerbs pop crisply
    ctx.fillStyle = 'rgba(15,23,42,0.34)';
    ctx.fillRect(0, 0, 128, 8);
    ctx.fillRect(0, 128, 128, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(0, 118, 128, 10);
    ctx.fillRect(0, 246, 128, 10);

    // Inner bevel nose shading (x = 0..26 maps to the steep 8.5cm ramp facing the road!)
    ctx.fillStyle = 'rgba(15,23,42,0.28)';
    ctx.fillRect(0, 0, 12, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.30)';
    ctx.fillRect(12, 0, 14, 256);

    // Subtle outer runoff drop edge shadow
    ctx.fillStyle = 'rgba(15,23,42,0.24)';
    ctx.fillRect(114, 0, 14, 256);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return applyCrispTexture(tex);
  }

  function createBarrierTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Full-height pastel sakura pink / pearl white guardrail panels (no dark bottom plinth)
    ctx.fillStyle = '#f48fb1';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(256, 0, 256, 256);

    // Clean top rail cap edge (y = 0..22)
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 512, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 4, 512, 6);
    ctx.fillStyle = 'rgba(15,23,42,0.18)';
    ctx.fillRect(0, 18, 512, 4);

    // Soft corrugated W-beam horizontal ribs distributed evenly across full height (y = 24..256)
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 44, 512, 18);
    ctx.fillStyle = 'rgba(15,23,42,0.18)';
    ctx.fillRect(0, 86, 512, 18);
    ctx.fillStyle = 'rgba(15,23,42,0.18)';
    ctx.fillRect(0, 158, 512, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.fillRect(0, 200, 512, 18);

    // Center high-visibility retro-reflective crest stripe (y = 120..138)
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.fillRect(0, 120, 256, 18);
    ctx.fillStyle = 'rgba(244,143,177,0.72)';
    ctx.fillRect(256, 120, 256, 18);

    // Subtle mid-panel vertical ribs
    ctx.fillStyle = 'rgba(15,23,42,0.18)';
    ctx.fillRect(125, 22, 6, 234);
    ctx.fillRect(381, 22, 6, 234);

    // Clean full-height vertical steel seam posts
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 20, 10, 236);
    ctx.fillRect(251, 20, 10, 236);
    ctx.fillRect(502, 20, 10, 236);

    // Subtle steel bolt rivets
    ctx.fillStyle = '#e2e8f0';
    [5, 256, 507, 128, 384].forEach((bx) => {
      [58, 129, 208].forEach((by) => {
        ctx.fillRect(bx - 1.5, by - 1.5, 3, 3);
      });
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.encoding = THREE.sRGBEncoding;
    tex._sharedCache = true;
    return applyCrispTexture(tex);
  }

  function createBarrierTopTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f48fb1';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(256, 0, 256, 64);

    // Dark slate steel inner/outer border rails
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 512, 7);
    ctx.fillRect(0, 57, 512, 7);

    // Center metallic specular streak
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 26, 512, 12);

    // Panel seam bars
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 8, 64);
    ctx.fillRect(252, 0, 8, 64);
    ctx.fillRect(504, 0, 8, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.encoding = THREE.sRGBEncoding;
    tex._sharedCache = true;
    return applyCrispTexture(tex);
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
    return applyCrispTexture(tex);
  }

  function createGroundTexture(theme) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (theme === 'night') {
      ctx.fillStyle = '#0d1320';
    } else if (theme === 'city_day') {
      ctx.fillStyle = '#3f4957';
    } else if (theme === 'coastal') {
      ctx.fillStyle = '#d4b886';
    } else if (theme === 'alpine_rally') {
      ctx.fillStyle = '#3f5234';
    } else if (theme === 'sunset') {
      ctx.fillStyle = '#2d3a24';
    } else {
      ctx.fillStyle = '#354f2b';
    }
    ctx.fillRect(0, 0, 512, 512);

    if (theme === 'night' || theme === 'city_day') {
      // Subtle urban block grid
      ctx.strokeStyle = theme === 'night' ? 'rgba(56, 189, 248, 0.06)' : 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 2;
      for (let g = 0; g < 512; g += 64) {
        ctx.beginPath();
        ctx.moveTo(g, 0);
        ctx.lineTo(g, 512);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, g);
        ctx.lineTo(512, g);
        ctx.stroke();
      }
    } else if (theme === 'coastal') {
      for (let i = 0; i < 12000; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const bright = Math.random() > 0.45;
        ctx.fillStyle = bright ? 'rgba(248, 232, 194, 0.36)' : 'rgba(160, 128, 78, 0.28)';
        ctx.fillRect(x, y, 3, 3);
      }
    } else {
      for (let i = 0; i < 12000; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const g = theme === 'sunset' ? 42 + Math.random() * 28 : 58 + Math.random() * 34;
        ctx.fillStyle = `rgba(${Math.floor(g * 0.72)},${Math.floor(g)},${Math.floor(g * 0.52)},0.45)`;
        ctx.fillRect(x, y, 3, 3);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(90, 90);
    tex.encoding = THREE.sRGBEncoding;
    return applyCrispTexture(tex);
  }

  function createSandTexture(theme) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (theme === 'night') {
      ctx.fillStyle = '#252c3a';
    } else if (theme === 'city_day') {
      ctx.fillStyle = '#9aa5b4';
    } else if (theme === 'coastal') {
      ctx.fillStyle = '#dfc89b';
    } else if (theme === 'alpine_rally') {
      ctx.fillStyle = '#967e5e';
    } else {
      ctx.fillStyle = theme === 'sunset' ? '#c6aa80' : '#d8c49a';
    }
    ctx.fillRect(0, 0, 512, 512);

    if (theme === 'night' || theme === 'city_day') {
      // Sidewalk / expressway concrete shoulder slabs
      ctx.strokeStyle = theme === 'night' ? 'rgba(148, 163, 184, 0.14)' : 'rgba(51, 65, 85, 0.18)';
      ctx.lineWidth = 3;
      for (let p = 0; p < 512; p += 64) {
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(512, p);
        ctx.stroke();
      }
    } else {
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
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 2);
    tex.encoding = THREE.sRGBEncoding;
    return applyCrispTexture(tex);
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
    return applyCrispTexture(tex);
  }

  function createSkyCanvasTexture(theme) {
    const canvas = document.createElement('canvas');
    canvas.width = theme === 'night' || theme === 'rain' ? 512 : 16;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    if (theme === 'night') {
      grad.addColorStop(0.0, '#02050d');
      grad.addColorStop(0.38, '#081024');
      grad.addColorStop(0.56, '#13223e');
      grad.addColorStop(0.70, '#1e2f52');
      grad.addColorStop(1.0, '#0d1526');
    } else if (theme === 'sunset') {
      grad.addColorStop(0.0, '#131836');
      grad.addColorStop(0.32, '#432854');
      grad.addColorStop(0.56, '#c25148');
      grad.addColorStop(0.75, '#f59e0b');
      grad.addColorStop(1.0, '#fde68a');
    } else if (theme === 'rain') {
      grad.addColorStop(0.0, '#1e293b');
      grad.addColorStop(0.34, '#334155');
      grad.addColorStop(0.62, '#53657a');
      grad.addColorStop(0.84, '#6e8094');
      grad.addColorStop(1.0, '#5a6c80');
    } else if (theme === 'clear') {
      grad.addColorStop(0.0, '#0b4bb8');
      grad.addColorStop(0.40, '#2563eb');
      grad.addColorStop(0.72, '#7cc0fb');
      grad.addColorStop(1.0, '#e0f2fe');
    } else if (theme === 'coastal') {
      grad.addColorStop(0.0, '#0284c7');
      grad.addColorStop(0.45, '#38bdf8');
      grad.addColorStop(0.78, '#bae6fd');
      grad.addColorStop(1.0, '#f0f9ff');
    } else if (theme === 'city_day') {
      grad.addColorStop(0.0, '#1d4ed8');
      grad.addColorStop(0.45, '#60a5fa');
      grad.addColorStop(0.80, '#bfdbfe');
      grad.addColorStop(1.0, '#eff6ff');
    } else {
      grad.addColorStop(0.0, '#1e40af');
      grad.addColorStop(0.45, '#3b82f6');
      grad.addColorStop(0.78, '#93c5fd');
      grad.addColorStop(1.0, '#e0f2fe');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, 256);

    if (theme === 'night') {
      for (let i = 0; i < 150; i++) {
        const sx = Math.random() * canvas.width;
        const sy = Math.random() * 115;
        const alpha = 0.25 + Math.random() * 0.65;
        ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
        ctx.fillRect(sx, sy, Math.random() > 0.8 ? 2 : 1, 1);
      }
    } else if (theme === 'rain') {
      for (let i = 0; i < 48; i++) {
        const bx = ((i * 73) % 512);
        const by = 22 + ((i * 41) % 130);
        const rx = 44 + (i % 5) * 20;
        const ry = 12 + (i % 3) * 8;
        const cg = ctx.createRadialGradient(bx, by, 4, bx, by, rx);
        const shade = i % 2 === 0 ? '30, 41, 59' : '148, 163, 184';
        cg.addColorStop(0.0, `rgba(${shade}, ${i % 2 === 0 ? '0.26' : '0.14'})`);
        cg.addColorStop(1.0, `rgba(${shade}, 0.0)`);
        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createSkyDome(theme, radius) {
    const tex = createSkyCanvasTexture(theme);
    const geo = new THREE.SphereGeometry(radius || 1400, 24, 16);
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false });
    return new THREE.Mesh(geo, mat);
  }

  function createNightSkylinePanoramaTexture() {
    const w = 2048;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    // Distant warm/cool urban light haze band along horizon
    const glow = ctx.createLinearGradient(0, h * 0.45, 0, h);
    glow.addColorStop(0.0, 'rgba(15, 23, 42, 0)');
    glow.addColorStop(0.55, 'rgba(30, 58, 138, 0.28)');
    glow.addColorStop(0.85, 'rgba(245, 158, 11, 0.24)');
    glow.addColorStop(1.0, 'rgba(15, 23, 42, 0.92)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Layer 1: far misty silhouette towers
    let x = 0;
    while (x < w) {
      const bw = 22 + Math.floor(Math.random() * 44);
      const bh = 70 + Math.floor(Math.random() * 170);
      const y = h - bh;
      ctx.fillStyle = '#0b1324';
      ctx.fillRect(x, y, bw + 1, bh);
      x += bw - 2;
    }

    // Layer 2: mid-ground photo-style lit Seoul skyscrapers
    x = 0;
    while (x < w) {
      const bw = 26 + Math.floor(Math.random() * 52);
      const bh = 60 + Math.floor(Math.random() * 210);
      const y = h - bh;
      ctx.fillStyle = '#111a2e';
      ctx.fillRect(x, y, bw, bh);

      // Lit window grid
      const cols = Math.max(2, Math.floor((bw - 6) / 6));
      const rows = Math.max(4, Math.floor((bh - 14) / 8));
      for (let r = 0; r < rows; r++) {
        const litRow = Math.random() > 0.22;
        for (let c = 0; c < cols; c++) {
          if (litRow && Math.random() > 0.48) {
            ctx.fillStyle =
              Math.random() > 0.25 ? 'rgba(253, 224, 71, 0.72)' : 'rgba(125, 211, 252, 0.72)';
            ctx.fillRect(x + 4 + c * 6, y + 6 + r * 8, 3, 4);
          }
        }
      }
      // Roof warning beacon
      if (bh > 180) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(x + bw * 0.5 - 1, y - 4, 3, 3);
      }
      x += bw + 4 + Math.floor(Math.random() * 14);
    }

    // Seoul Landmarks: Lotte World Tower silhouette + Namsan Seoul Tower silhouette
    const lwtX = 480;
    ctx.fillStyle = '#132038';
    ctx.beginPath();
    ctx.moveTo(lwtX - 24, h);
    ctx.lineTo(lwtX - 6, h - 375);
    ctx.lineTo(lwtX + 6, h - 375);
    ctx.lineTo(lwtX + 24, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.75)';
    ctx.fillRect(lwtX - 2, h - 365, 4, 340);

    const nstX = 1480;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(nstX - 4, h - 250, 8, 250);
    ctx.fillRect(nstX - 18, h - 242, 36, 20);
    ctx.fillRect(nstX - 2, h - 320, 4, 70);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(nstX - 16, h - 236, 32, 6);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(nstX - 2, h - 324, 4, 4);

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createBuildingFacadeTexture(isNight) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = isNight ? '#111827' : '#334155';
    ctx.fillRect(0, 0, 256, 512);

    const cols = 8;
    const rows = 20;
    const padX = 6;
    const padY = 6;
    const cellW = (256 - padX * (cols + 1)) / cols;
    const cellH = (512 - padY * (rows + 1)) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = padX + c * (cellW + padX);
        const wy = padY + r * (cellH + padY);
        if (isNight) {
          const on = Math.random() > 0.56;
          ctx.fillStyle = on
            ? Math.random() > 0.25
              ? '#fde047'
              : '#7dd3fc'
            : '#1e293b';
        } else {
          ctx.fillStyle = Math.random() > 0.3 ? '#60a5fa' : '#93c5fd';
        }
        ctx.fillRect(wx, wy, cellW, cellH);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createRoadSignTexture(title, sub, bgHex, fgHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bgHex || '#065f46';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = fgHex || '#ffffff';
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, sub ? 62 : 80);
    if (sub) {
      ctx.font = 'bold 28px sans-serif';
      ctx.fillStyle = '#fde047';
      ctx.fillText(sub, 256, 114);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createChevronSignTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(32, 20);
    ctx.lineTo(74, 20);
    ctx.lineTo(108, 64);
    ctx.lineTo(74, 108);
    ctx.lineTo(32, 108);
    ctx.lineTo(66, 64);
    ctx.closePath();
    ctx.fill();
    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function placeRoadDecal(geo, mat, info, yOff, receiveShadow) {
    const grp = new THREE.Group();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI * 0.5;
    if (receiveShadow) mesh.receiveShadow = true;
    grp.add(mesh);
    grp.position.set(info.point.x, info.point.y + (yOff || 0.015), info.point.z);
    grp.rotation.order = 'YXZ';
    grp.rotation.y = Math.atan2(info.tangent.x, info.tangent.z);
    const ty = Math.max(-0.45, Math.min(0.45, info.tangent.y || 0));
    grp.rotation.x = -Math.asin(ty);
    return grp;
  }

  function buildRibbonGeometry(points, rights, halfWidthLeft, halfWidthRight, yOffset, tileLen, vPerMeter, closed) {
    const isClosed = closed !== false;
    const n = points.length;
    const vertRows = isClosed ? n : n - 1;
    const positions = new Float32Array((vertRows + 1) * 2 * 3);
    const normals = new Float32Array((vertRows + 1) * 2 * 3);
    const uvs = new Float32Array((vertRows + 1) * 2 * 2);
    const indices = [];

    let accV = 0;
    for (let i = 0; i <= vertRows; i++) {
      const idx = isClosed ? i % n : Math.min(n - 1, i);
      const p = points[idx];
      const r = rights[idx];
      if (i > 0) {
        const prev = points[isClosed ? (i - 1) % n : Math.max(0, i - 1)];
        accV += p.distanceTo(prev) * (vPerMeter || 1 / tileLen);
      }

      const base = i * 6;
      const hwL = typeof halfWidthLeft === 'number' ? halfWidthLeft : halfWidthLeft[idx];
      const hwR = typeof halfWidthRight === 'number' ? halfWidthRight : halfWidthRight[idx];
      // Left vertex (-right)
      positions[base] = p.x - r.x * hwL;
      positions[base + 1] = p.y + yOffset;
      positions[base + 2] = p.z - r.z * hwL;
      normals[base] = 0;
      normals[base + 1] = 1;
      normals[base + 2] = 0;

      // Right vertex (+right)
      positions[base + 3] = p.x + r.x * hwR;
      positions[base + 4] = p.y + yOffset;
      positions[base + 5] = p.z + r.z * hwR;
      normals[base + 3] = 0;
      normals[base + 4] = 1;
      normals[base + 5] = 0;

      const uvBase = i * 4;
      uvs[uvBase] = 0;
      uvs[uvBase + 1] = accV;
      uvs[uvBase + 2] = 1;
      uvs[uvBase + 3] = accV;

      if (i < vertRows) {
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

      // High-contrast automotive studio gradient dome (deep navy zenith -> crisp horizon band -> obsidian floor)
      const c = document.createElement('canvas');
      c.width = 32;
      c.height = 256;
      const gCtx = c.getContext('2d');
      const grad = gCtx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0.00, '#0a1428');
      grad.addColorStop(0.24, '#182b4d');
      grad.addColorStop(0.42, '#476b9e');
      grad.addColorStop(0.485, '#e2eefc');
      grad.addColorStop(0.515, '#ffffff');
      grad.addColorStop(0.545, '#52647d');
      grad.addColorStop(0.64, '#1a2333');
      grad.addColorStop(1.00, '#070a10');
      gCtx.fillStyle = grad;
      gCtx.fillRect(0, 0, 32, 256);
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(42, 32, 20),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })
      );
      envScene.add(dome);

      // Softbox reflection panels with feathered edges for realistic automotive clearcoat & glass highlights
      const makeSoftboxTex = (tintHex) => {
        const sc = document.createElement('canvas');
        sc.width = 128;
        sc.height = 64;
        const sctx = sc.getContext('2d');
        const sg = sctx.createRadialGradient(64, 32, 6, 64, 32, 62);
        sg.addColorStop(0.0, tintHex);
        sg.addColorStop(0.65, tintHex);
        sg.addColorStop(1.0, 'rgba(255,255,255,0)');
        sctx.fillStyle = sg;
        sctx.fillRect(0, 0, 128, 64);
        const st = new THREE.CanvasTexture(sc);
        st.encoding = THREE.sRGBEncoding;
        return st;
      };
      const softWhiteMat = new THREE.MeshBasicMaterial({
        map: makeSoftboxTex('rgba(255,255,255,1)'),
        transparent: true,
        side: THREE.DoubleSide
      });
      const softCoolMat = new THREE.MeshBasicMaterial({
        map: makeSoftboxTex('rgba(210,235,255,1)'),
        transparent: true,
        side: THREE.DoubleSide
      });
      const softWarmMat = new THREE.MeshBasicMaterial({
        map: makeSoftboxTex('rgba(255,244,226,1)'),
        transparent: true,
        side: THREE.DoubleSide
      });

      // 1) Twin parallel overhead roof softbox strips (cast crisp longitudinal highlights along cabin & hood)
      const roofBarL = new THREE.Mesh(new THREE.PlaneGeometry(30, 3.6), softWhiteMat);
      roofBarL.position.set(-5.8, 17.5, 0);
      roofBarL.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.5);
      const roofBarR = new THREE.Mesh(new THREE.PlaneGeometry(30, 3.6), softWhiteMat);
      roofBarR.position.set(5.8, 17.5, 0);
      roofBarR.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.5);

      // 2) Angled lateral side-fill softboxes (define curved tumblehome glass & door shoulder creases)
      const sideBarL = new THREE.Mesh(new THREE.PlaneGeometry(26, 3.0), softCoolMat);
      sideBarL.position.set(-18.5, 7.5, 0);
      sideBarL.rotation.set(0, Math.PI * 0.5, 0);
      sideBarL.lookAt(0, 1.0, 0);

      const sideBarR = new THREE.Mesh(new THREE.PlaneGeometry(26, 3.0), softWarmMat);
      sideBarR.position.set(18.5, 7.5, 0);
      sideBarR.rotation.set(0, -Math.PI * 0.5, 0);
      sideBarR.lookAt(0, 1.0, 0);

      // 3) Front & rear key lightbars (make 3D projector lenses, curved windshield & rear glass sparkle)
      const frontKey = new THREE.Mesh(new THREE.PlaneGeometry(18, 3.8), softWhiteMat);
      frontKey.position.set(0, 10.5, 18.5);
      frontKey.lookAt(0, 0.8, 0);

      const rearKey = new THREE.Mesh(new THREE.PlaneGeometry(16, 3.2), softCoolMat);
      rearKey.position.set(0, 11.5, -18.5);
      rearKey.lookAt(0, 0.8, 0);

      // 4) Low studio horizon accent ring for lower fender & wheel-lip reflections
      const rimGlow = new THREE.Mesh(
        new THREE.TorusGeometry(24, 0.55, 8, 48),
        new THREE.MeshBasicMaterial({ color: 0xdbeafe })
      );
      rimGlow.rotation.x = Math.PI * 0.5;
      rimGlow.position.y = 2.6;

      envScene.add(roofBarL, roofBarR, sideBarL, sideBarR, frontKey, rearKey, rimGlow);

      const rt = pmrem.fromScene(envScene, 0.032);
      pmrem.dispose();
      disposeObject3D(envScene);
      return rt;
    } catch (e) {
      return null;
    }
  }

  function createBeveledProfileGeo(points, depth, bevelSize, bevelThickness, splineFromIdx, opts) {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    const o = opts || {};
    const subClose = o.subdivideClose || 0;
    const subBottom = o.subdivideBottom || (subClose > 1 ? Math.max(12, subClose) : 0);
    const traceBottomWithArches = (p0, p1) => {
      const arches = Array.isArray(o.wheelArches) && o.wheelArches.length > 0
        ? o.wheelArches.slice().sort((a, b) => a.z - b.z)
        : null;
      if (!arches || p1[0] <= p0[0] + 0.1) {
        if (subBottom > 1) {
          for (let k = 1; k < subBottom; k++) {
            const t = k / subBottom;
            shape.lineTo(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t);
          }
        }
        shape.lineTo(p1[0], p1[1]);
        return;
      }
      let lastZ = p0[0];
      const dzTotal = Math.max(1e-4, p1[0] - p0[0]);
      const sampleBotY = (zVal) => p0[1] + (p1[1] - p0[1]) * Math.max(0, Math.min(1, (zVal - p0[0]) / dzTotal));
      for (let ai = 0; ai < arches.length; ai++) {
        const arch = arches[ai];
        const botY = sampleBotY(arch.z);
        const dyBot = Math.max(0.01, arch.y - botY);
        if (arch.r <= dyBot + 0.02) continue;
        const zLeft = Math.max(lastZ + 0.01, arch.z - arch.r);
        const zRight = Math.min(p1[0] - 0.01, arch.z + arch.r);
        if (zRight <= zLeft + 0.04) continue;
        if (zLeft > lastZ + 0.04) {
          const midSub = 4;
          for (let k = 1; k < midSub; k++) {
            const mz = lastZ + (zLeft - lastZ) * (k / midSub);
            shape.lineTo(mz, sampleBotY(mz));
          }
        }
        shape.lineTo(zLeft, sampleBotY(zLeft));
        const archSegs = o.archSegs || 16;
        let prevArchZ = zLeft - 1;
        for (let s = 0; s <= archSegs; s++) {
          const ang = Math.PI * (1 - s / archSegs);
          const az = Math.max(zLeft, Math.min(zRight, arch.z + Math.cos(ang) * arch.r));
          if (s > 0 && s < archSegs && az <= prevArchZ + 1e-4) continue;
          const ay = Math.max(sampleBotY(az) + 0.002, Math.min(arch.maxY, arch.y + Math.sin(ang) * arch.r));
          shape.lineTo(az, ay);
          prevArchZ = az;
        }
        shape.lineTo(zRight, sampleBotY(zRight));
        lastZ = zRight;
      }
      if (p1[0] - lastZ > 0.04) {
        const tailSub = 4;
        for (let k = 1; k < tailSub; k++) {
          const tz = lastZ + (p1[0] - lastZ) * (k / tailSub);
          shape.lineTo(tz, sampleBotY(tz));
        }
      }
      shape.lineTo(p1[0], p1[1]);
    };
    const lineToEdge = (pA, pB, isBottom) => {
      if (isBottom) {
        traceBottomWithArches(pA, pB);
        return;
      }
      shape.lineTo(pB[0], pB[1]);
    };
    if (typeof splineFromIdx === 'number' && splineFromIdx < points.length - 1) {
      for (let i = 1; i <= splineFromIdx; i++) {
        lineToEdge(points[i - 1], points[i], i === 1);
      }
      const sEnd = typeof o.splineEndIdx === 'number'
        ? Math.max(splineFromIdx + 1, Math.min(points.length - 1, o.splineEndIdx))
        : points.length - 1;
      const splinePts = [];
      for (let i = splineFromIdx + 1; i <= sEnd; i++) {
        splinePts.push(new THREE.Vector2(points[i][0], points[i][1]));
      }
      shape.splineThru(splinePts);
      const linSub = Math.max(1, o.linearSubdiv || 1);
      for (let i = sEnd + 1; i < points.length; i++) {
        const pPrev = points[i - 1];
        const pCur = points[i];
        for (let k = 1; k <= linSub; k++) {
          const t = k / linSub;
          shape.lineTo(pPrev[0] + (pCur[0] - pPrev[0]) * t, pPrev[1] + (pCur[1] - pPrev[1]) * t);
        }
      }
    } else {
      for (let i = 1; i < points.length; i++) {
        lineToEdge(points[i - 1], points[i], i === 1);
      }
    }
    if (subClose > 1 && points.length >= 2) {
      const pEnd = points[points.length - 1];
      const pStart = points[0];
      for (let k = 1; k < subClose; k++) {
        const t = k / subClose;
        shape.lineTo(pEnd[0] + (pStart[0] - pEnd[0]) * t, pEnd[1] + (pStart[1] - pEnd[1]) * t);
      }
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      curveSegments: o.curveSegments || 10,
      bevelEnabled: bevelSize > 0,
      bevelSegments: o.bevelSegments || 2,
      steps: o.steps || 1,
      bevelSize: bevelSize || 0,
      bevelThickness: bevelThickness || bevelSize || 0
    });
    // Center along extruded X axis and orient shape X -> +Z (front of car)
    geo.translate(0, 0, -depth * 0.5);
    geo.rotateY(-Math.PI * 0.5);
    geo.computeVertexNormals();
    return geo;
  }

  function mergeNonIndexedGeometries(geos) {
    if (!geos || geos.length === 0) return new THREE.BufferGeometry();
    const list = [];
    let totalVerts = 0;
    for (let i = 0; i < geos.length; i++) {
      const raw = geos[i];
      if (!raw) continue;
      const g = raw.index ? raw.toNonIndexed() : raw;
      if (g !== raw && typeof raw.dispose === 'function') raw.dispose();
      const pos = g.attributes && g.attributes.position;
      if (!pos || pos.count === 0) {
        if (typeof g.dispose === 'function') g.dispose();
        continue;
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      totalVerts += pos.count;
      list.push(g);
    }
    const mergedPos = new Float32Array(totalVerts * 3);
    const mergedNorm = new Float32Array(totalVerts * 3);
    const mergedUv = new Float32Array(totalVerts * 2);
    let vOff = 0;
    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      const pos = g.attributes.position;
      const norm = g.attributes.normal;
      const uv = g.attributes.uv;
      const count = pos.count;
      mergedPos.set(pos.array, vOff * 3);
      if (norm && norm.array.length >= count * 3) {
        mergedNorm.set(norm.array.subarray(0, count * 3), vOff * 3);
      }
      if (uv && uv.array.length >= count * 2) {
        mergedUv.set(uv.array.subarray(0, count * 2), vOff * 2);
      }
      vOff += count;
      if (typeof g.dispose === 'function') g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(mergedNorm, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2));
    return out;
  }

  let _carbonWeaveTex = null;
  function getCarbonWeaveTexture() {
    if (_carbonWeaveTex) return _carbonWeaveTex;
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#282e38';
      ctx.fillRect(0, 0, size, size);
      const cell = 8;
      for (let py = 0; py < size; py += cell) {
        const row = (py / cell) | 0;
        for (let px = 0; px < size; px += cell) {
          const col = (px / cell) | 0;
          const phase = ((col + row) % 4 + 4) % 4;
          const isWarp = phase < 2;
          if (isWarp) {
            ctx.fillStyle = '#687385';
            ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
            ctx.fillStyle = '#9aa6ba';
            ctx.fillRect(px + 2, py + 1, cell - 4, 2);
            ctx.fillStyle = '#1d222b';
            ctx.fillRect(px, py + cell - 1, cell, 1);
          } else {
            ctx.fillStyle = '#4e5766';
            ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
            ctx.fillStyle = '#7d889c';
            ctx.fillRect(px + 1, py + 2, 2, cell - 4);
            ctx.fillStyle = '#1d222b';
            ctx.fillRect(px + cell - 1, py, 1, cell);
          }
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (tex.repeat && tex.repeat.set) tex.repeat.set(16, 16);
    if ('encoding' in tex && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    applyCrispTexture(tex);
    tex.needsUpdate = true;
    _carbonWeaveTex = tex;
    return tex;
  }

  let _sharedCarMats = null;
  function getSharedCarMats() {
    if (_sharedCarMats) return _sharedCarMats;
    const markShared = (m) => {
      m._sharedMat = true;
      return m;
    };
    const carbonTex = getCarbonWeaveTexture();
    _sharedCarMats = {
      carbonMat: markShared(new THREE.MeshStandardMaterial({
        color: 0x3a404c,
        map: carbonTex,
        metalness: 0.34,
        roughness: 0.36,
        envMapIntensity: 1.15
      })),
      carbonRoofMat: markShared(new THREE.MeshPhysicalMaterial({
        color: 0x444c5a,
        map: carbonTex,
        metalness: 0.28,
        roughness: 0.20,
        clearcoat: 0.92,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.45
      })),
      carbonRoofAIMat: markShared(new THREE.MeshStandardMaterial({
        color: 0x3e4654,
        map: carbonTex,
        metalness: 0.30,
        roughness: 0.26,
        envMapIntensity: 1.25
      })),
      rubberMat: markShared(new THREE.MeshStandardMaterial({
        color: 0x111317,
        metalness: 0.08,
        roughness: 0.85
      })),
      glossBlackMat: markShared(new THREE.MeshPhysicalMaterial({
        color: 0x0c0f15,
        metalness: 0.25,
        roughness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.55
      })),
      glossBlackAIMat: markShared(new THREE.MeshStandardMaterial({
        color: 0x0c0f15,
        metalness: 0.25,
        roughness: 0.14,
        envMapIntensity: 1.35
      })),
      glassAIMat: markShared(new THREE.MeshStandardMaterial({
        color: 0x0b1220,
        metalness: 0.35,
        roughness: 0.08,
        transparent: true,
        opacity: 0.88,
        side: THREE.FrontSide,
        envMapIntensity: 1.8
      })),
      glassOpaqueAIMat: markShared(new THREE.MeshStandardMaterial({
        color: 0x090f1c,
        metalness: 0.42,
        roughness: 0.08,
        transparent: false,
        opacity: 1.0,
        depthWrite: true,
        side: THREE.FrontSide,
        envMapIntensity: 1.85
      })),
      innerBarrelMat: markShared(new THREE.MeshStandardMaterial({
        color: 0x0b0e14,
        metalness: 0.35,
        roughness: 0.65,
        side: THREE.DoubleSide
      })),
      brightRotorMat: markShared(new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.92,
        roughness: 0.26,
        envMapIntensity: 1.5,
        side: THREE.DoubleSide
      })),
      rotorFaceMat: markShared(new THREE.MeshStandardMaterial({
        map: getDrilledRotorTexture(),
        color: 0xffffff,
        metalness: 0.90,
        roughness: 0.24,
        envMapIntensity: 1.55,
        side: THREE.DoubleSide
      })),
      suspMetalMat: markShared(new THREE.MeshStandardMaterial({
        color: 0x262d3a,
        metalness: 0.72,
        roughness: 0.36
      }))
    };
    return _sharedCarMats;
  }

  let _smokePuffTex = null;
  function getSmokePuffTexture() {
    if (_smokePuffTex) return _smokePuffTex;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 31);
    g.addColorStop(0.0, 'rgba(255,255,255,0.96)');
    g.addColorStop(0.36, 'rgba(255,255,255,0.78)');
    g.addColorStop(0.68, 'rgba(255,255,255,0.36)');
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    _smokePuffTex = new THREE.CanvasTexture(c);
    _smokePuffTex._sharedCache = true;
    return _smokePuffTex;
  }

  let _iosSmokePuffTex = null;
  function isIOSWebKitBrowser() {
    if (typeof navigator === 'undefined') return false;
    if (typeof window !== 'undefined' && window.ApexAndroidBridge) return false;
    const ua = navigator.userAgent || '';
    return /iPhone|iPad|iPod/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/i.test(ua));
  }

  function getIOSSmokePuffTexture() {
    if (_iosSmokePuffTex) return _iosSmokePuffTex;
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);
    // Soft multi-lobe billowing cloud puff (no sharp single circle edge)
    const lobes = [
      { x: 64, y: 64, r: 52, a: 0.42 },
      { x: 46, y: 58, r: 36, a: 0.36 },
      { x: 82, y: 56, r: 35, a: 0.34 },
      { x: 58, y: 46, r: 34, a: 0.32 },
      { x: 72, y: 78, r: 34, a: 0.32 },
      { x: 48, y: 76, r: 28, a: 0.26 },
      { x: 80, y: 74, r: 26, a: 0.24 }
    ];
    for (let i = 0; i < lobes.length; i++) {
      const l = lobes[i];
      const g = ctx.createRadialGradient(l.x, l.y, l.r * 0.08, l.x, l.y, l.r);
      g.addColorStop(0.0, `rgba(255,255,255,${l.a})`);
      g.addColorStop(0.45, `rgba(250,252,255,${(l.a * 0.62).toFixed(3)})`);
      g.addColorStop(0.78, `rgba(244,247,252,${(l.a * 0.20).toFixed(3)})`);
      g.addColorStop(1.0, 'rgba(244,247,252,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    _iosSmokePuffTex = new THREE.CanvasTexture(c);
    _iosSmokePuffTex._sharedCache = true;
    return _iosSmokePuffTex;
  }

  let _contactShadowTex = null;
  function getContactShadowTexture() {
    if (_contactShadowTex) return _contactShadowTex;
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const drawSoftEllipse = (cx, cy, rx, ry, innerA, midA) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(rx, ry);
      const grad = ctx.createRadialGradient(0, 0, 0.08, 0, 0, 1.0);
      grad.addColorStop(0.0, `rgba(0, 0, 0, ${innerA})`);
      grad.addColorStop(0.55, `rgba(0, 0, 0, ${midA})`);
      grad.addColorStop(0.84, `rgba(0, 0, 0, ${(midA * 0.26).toFixed(3)})`);
      grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 1.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // Wide ambient chassis penumbra
    drawSoftEllipse(128, 128, 114, 120, 0.34, 0.20);
    // Tighter dense underbody AO core
    drawSoftEllipse(128, 128, 86, 98, 0.44, 0.26);
    // Four crisp soft wheel contact patches (FL, FR, RL, RR)
    const wheelSpots = [
      [62, 68],
      [194, 68],
      [62, 188],
      [194, 188]
    ];
    for (let i = 0; i < wheelSpots.length; i++) {
      drawSoftEllipse(wheelSpots[i][0], wheelSpots[i][1], 24, 34, 0.56, 0.24);
    }

    _contactShadowTex = new THREE.CanvasTexture(c);
    _contactShadowTex._sharedCache = true;
    return _contactShadowTex;
  }

  let _headlightBeamTex = null;
  function getHeadlightBeamTexture() {
    if (_headlightBeamTex) return _headlightBeamTex;
    const w = 256;
    const h = 256;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    // Note: in canvas, y=h is near car bumper, y=0 is far forward down the road
    const drawBeam = (baseX, spreadX) => {
      const grad = ctx.createLinearGradient(baseX, h, baseX + spreadX * 0.15, 0);
      grad.addColorStop(0.0, 'rgba(235, 248, 255, 0.88)');
      grad.addColorStop(0.22, 'rgba(220, 240, 255, 0.48)');
      grad.addColorStop(0.62, 'rgba(200, 228, 255, 0.16)');
      grad.addColorStop(1.0, 'rgba(180, 215, 255, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(baseX - 18, h);
      ctx.lineTo(baseX + 18, h);
      ctx.lineTo(baseX + spreadX + 54, 0);
      ctx.lineTo(baseX + spreadX - 54, 0);
      ctx.closePath();
      ctx.fill();
    };
    ctx.filter = 'blur(8px)';
    drawBeam(84, -22);
    drawBeam(172, 22);
    ctx.filter = 'none';

    _headlightBeamTex = new THREE.CanvasTexture(c);
    _headlightBeamTex._sharedCache = true;
    return _headlightBeamTex;
  }

  const _licensePlateTexCache = Object.create(null);
  function getLicensePlateTexture(carDef, plateStyle) {
    const id = (carDef && carDef.id) || 'gtr';
    const mode = plateStyle || 'model';
    const key = `${id}|${mode}`;
    if (_licensePlateTexCache[key]) return _licensePlateTexCache[key];

    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 200;
    const ctx = c.getContext('2d');

    const PLATE_MODELS = {
      gtr: 'NISSAN GT-R', m4: 'BMW M4 GT', a45: 'AMG A45 S', gt3: '911 GT3 RS', huracan: 'V10 CORSA',
      hellcat: 'HELLFIRE V8', boss_v8: 'BOSS 5.0 V8', rx7: 'MAZDA RX-7', exige: 'LOTUS EXIGE',
      avante_n: 'AVANTE N', wrx: 'WRX STI', s2k: 'HONDA S2000', gt86: 'TOYOTA GT86', mx5: 'MAZDA MX-5',
      ioniq6n: 'IONIQ 6 N'
    };
    const KR_PLATES = {
      gtr: '35우 0350', m4: '82무 4000', a45: '45어 0421', gt3: '91포 0911', huracan: '10라 6450',
      hellcat: '88하 0750', boss_v8: '50머 0302', rx7: '07로 1300', exige: '35로 0390',
      avante_n: '28아 0280', wrx: '55스 0298', s2k: '20혼 9000', gt86: '86도 0086', mx5: '05마 0225',
      ioniq6n: '06이 0650'
    };
    const EU_PLATES = {
      gtr: ['JP', 'R35 · NSM'], m4: ['D', 'M · GT 826'], a45: ['D', 'LB · A45S'], gt3: ['D', 'S · GT 911'], huracan: ['I', 'BO · V10'],
      hellcat: ['US', 'SRT · 750'], boss_v8: ['US', 'BOS · 302'], rx7: ['JP', 'FD3 · 13B'], exige: ['GB', 'LT · V6S'],
      avante_n: ['KR', 'N · 280T'], wrx: ['JP', 'STI · 555'], s2k: ['JP', 'AP1 · 9K'], gt86: ['JP', 'ZN6 · 86'], mx5: ['JP', 'ND2 · MX5'],
      ioniq6n: ['KR', 'N · 6EV']
    };

    // Brushed metallic aluminum plate base + crisp outer border
    const bg = ctx.createLinearGradient(0, 0, 0, 200);
    bg.addColorStop(0, '#f8fafc');
    bg.addColorStop(1, '#dce3ec');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 200);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 184);

    if (mode === 'model' && id === 'ioniq6n') {
      // Real IONIQ 6 N matte black showroom plate with crisp white text
      ctx.fillStyle = '#0a0d13';
      ctx.fillRect(0, 0, 512, 200);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, 500, 188);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 66px "Segoe UI", Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('IONIQ 6 N', 256, 102);
    } else if (mode === 'korea') {
      // Korean modern blue KOR left strip
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(13, 13, 62, 174);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 26px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('KOR', 44, 150);
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(44, 66, 16, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = '900 72px "Malgun Gothic", "Segoe UI", sans-serif';
      ctx.fillText(KR_PLATES[id] || '01가 2026', 290, 108);
    } else if (mode === 'euro') {
      const [cc, code] = EU_PLATES[id] || ['EU', 'APX · 01'];
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(13, 13, 66, 174);
      ctx.fillStyle = '#fde047';
      ctx.font = '700 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ ★', 46, 56);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 34px "Segoe UI", sans-serif';
      ctx.fillText(cc, 46, 148);

      ctx.fillStyle = '#0f172a';
      ctx.font = '900 66px "JetBrains Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(code, 294, 106);
    } else {
      // Crisp motorsport showroom model plate (matches GT-R reference photo!)
      const title = PLATE_MODELS[id] || ((carDef && carDef.name) || 'APEX GT').toUpperCase();
      ctx.fillStyle = '#0f172a';
      ctx.font = title.length > 10 ? '900 60px "Segoe UI", Inter, sans-serif' : '900 68px "Segoe UI", Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, 256, 104);
      // Subtle motorsport red/blue underline accent
      const accent = ctx.createLinearGradient(86, 0, 426, 0);
      accent.addColorStop(0, '#dc2626');
      accent.addColorStop(0.5, '#f97316');
      accent.addColorStop(1, '#0ea5e9');
      ctx.fillStyle = accent;
      ctx.fillRect(86, 152, 340, 8);
    }

    // Corner mounting screw dots
    ctx.fillStyle = '#64748b';
    [[34, 34], [478, 34], [34, 166], [478, 166]].forEach(([sx, sy]) => {
      if (mode !== 'model' && sx < 90) return;
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    applyCrispTexture(tex);
    _licensePlateTexCache[key] = tex;
    return tex;
  }

  let _hyundaiHTex = null;
  function getHyundaiHEmblemTexture() {
    if (_hyundaiHTex) return _hyundaiHTex;
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 80;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 160, 80);

    // Subtle dark drop shadow behind chrome oval for crisp readability against Performance Blue Pearl
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;

    const grad = ctx.createLinearGradient(0, 8, 0, 72);
    grad.addColorStop(0, '#f8fafc');
    grad.addColorStop(0.45, '#cbd5e1');
    grad.addColorStop(0.55, '#e2e8f0');
    grad.addColorStop(1, '#64748b');

    ctx.strokeStyle = grad;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(80, 40, 68, 30, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Stylized slanted Hyundai 'H'
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(56, 17);
    ctx.lineTo(44, 63);
    ctx.moveTo(116, 17);
    ctx.lineTo(104, 63);
    ctx.moveTo(50, 42);
    ctx.lineTo(110, 38);
    ctx.stroke();
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    applyCrispTexture(tex);
    tex._sharedCache = true;
    _hyundaiHTex = tex;
    return tex;
  }

  let _nBadgeTex = null;
  function getNBadgeTexture() {
    if (_nBadgeTex) return _nBadgeTex;
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 80;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 160, 80);

    // Subtle dark backing outline for crisp legibility
    ctx.save();
    ctx.transform(1, 0, -0.22, 1, 14, 0);

    // Bold motorsport N red slash accent (left/bottom-left dynamic stroke)
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.moveTo(26, 66);
    ctx.lineTo(46, 16);
    ctx.lineTo(64, 16);
    ctx.lineTo(44, 66);
    ctx.closePath();
    ctx.fill();

    // White stylized 'N' body
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(52, 66);
    ctx.lineTo(68, 16);
    ctx.lineTo(88, 16);
    ctx.lineTo(102, 46);
    ctx.lineTo(114, 16);
    ctx.lineTo(132, 16);
    ctx.lineTo(116, 66);
    ctx.lineTo(96, 66);
    ctx.lineTo(82, 36);
    ctx.lineTo(70, 66);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    applyCrispTexture(tex);
    tex._sharedCache = true;
    _nBadgeTex = tex;
    return tex;
  }

  let _honeycombTex = null;
  function getHoneycombMeshTexture() {
    if (_honeycombTex) return _honeycombTex;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#06080c';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#2b3342';
    ctx.lineWidth = 2.4;
    const r = 10;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    for (let row = -1; row < 10; row++) {
      for (let col = -1; col < 10; col++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 ? dy * 0.5 : 0);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const px = cx + r * Math.cos(a);
          const py = cy + r * Math.sin(a);
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 2.2);
    tex.encoding = THREE.sRGBEncoding;
    applyCrispTexture(tex);
    _honeycombTex = tex;
    return tex;
  }

  let _burntTiTex = null;
  function getBurntTitaniumTexture() {
    if (_burntTiTex) return _burntTiTex;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const ctx = c.getContext('2d');
    // Realistic muted satin raw titanium with delicate smoked heat-blued rim on very last 20% edge
    // LatheGeometry v=0 (rear rim) -> v=1 (pipe root)
    const g = ctx.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0.00, '#3a4b68');
    g.addColorStop(0.10, '#4f5a75');
    g.addColorStop(0.19, '#7c6a58');
    g.addColorStop(0.32, '#b0b8c4');
    g.addColorStop(0.68, '#9fa8b5');
    g.addColorStop(1.00, '#7e8896');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    _burntTiTex = tex;
    return tex;
  }

  let _tireTreadTex = null;
  function getArcadeTireTreadTexture() {
    if (_tireTreadTex) return _tireTreadTex;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');

    // Satin charcoal sports rubber base (avoids flat dead-black cylinder look)
    ctx.fillStyle = '#1c2028';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle rubber shoulder shading along V (top/bottom edges)
    const sh = ctx.createLinearGradient(0, 0, 0, 256);
    sh.addColorStop(0.00, 'rgba(8,10,14,0.45)');
    sh.addColorStop(0.16, 'rgba(38,44,54,0.16)');
    sh.addColorStop(0.50, 'rgba(30,35,44,0.06)');
    sh.addColorStop(0.84, 'rgba(38,44,54,0.16)');
    sh.addColorStop(1.00, 'rgba(8,10,14,0.45)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, 256, 256);

    // 3 crisp circumferential drainage grooves (horizontal along U = circumference)
    ctx.fillStyle = '#090b0f';
    [76, 128, 180].forEach((gy) => {
      ctx.fillRect(0, gy - 5, 256, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(0, gy - 6, 256, 1.5);
      ctx.fillRect(0, gy + 5, 256, 1.5);
      ctx.fillStyle = '#090b0f';
    });

    // Clean arcade directional V-shoulder blocks (repeats cleanly along X = 0..256)
    ctx.strokeStyle = '#0a0c10';
    ctx.lineCap = 'round';
    const step = 32;
    for (let x = -32; x <= 288; x += step) {
      // Outer shoulder sipes
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(x, 12);
      ctx.lineTo(x + 18, 66);
      ctx.moveTo(x, 244);
      ctx.lineTo(x + 18, 190);
      ctx.stroke();

      // Subtle inner rib diagonal notches
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x + 8, 86);
      ctx.lineTo(x + 20, 118);
      ctx.moveTo(x + 8, 170);
      ctx.lineTo(x + 20, 138);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(6, 1);
    tex.encoding = THREE.sRGBEncoding;
    applyCrispTexture(tex);
    _tireTreadTex = tex;
    return tex;
  }

  let _tireSidewallTex = null;
  function getArcadeTireSidewallTexture() {
    if (_tireSidewallTex) return _tireSidewallTex;
    const S = 512;
    const cx = S * 0.5;
    const cy = S * 0.5;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d');

    // Satin dark-charcoal rubber sidewall with smooth molded radial depth
    const bg = ctx.createRadialGradient(cx, cy, 170, cx, cy, 256);
    bg.addColorStop(0.00, '#12151b');
    bg.addColorStop(0.22, '#1d222b');
    bg.addColorStop(0.55, '#252b36');
    bg.addColorStop(0.84, '#1b2029');
    bg.addColorStop(1.00, '#11141a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S, S);

    // Subtle molded concentric rim-guard rib & outer shoulder ring
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, 198, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.42)';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, cy, 202, 0, Math.PI * 2); ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.arc(cx, cy, 241, 0, Math.PI * 2); ctx.stroke();

    // Subtle arcade checkered shoulder ticks around sidewall
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.14)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 244, cy + Math.sin(a) * 244);
      ctx.lineTo(cx + Math.cos(a) * 250, cy + Math.sin(a) * 250);
      ctx.stroke();
    }

    // Crisp restrained arcade sidewall lettering along curved arcs (APEX SPORT / R-SPEC)
    const drawArcText = (text, radius, centerAngle, stepRad, color) => {
      ctx.save();
      ctx.font = 'italic 900 17px "Segoe UI", Inter, sans-serif';
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const total = (text.length - 1) * stepRad;
      for (let i = 0; i < text.length; i++) {
        const ang = centerAngle - total * 0.5 + i * stepRad;
        ctx.save();
        ctx.translate(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius);
        ctx.rotate(ang + Math.PI * 0.5);
        ctx.fillText(text[i], 0, 0);
        ctx.restore();
      }
      ctx.restore();
    };
    drawArcText('APEX SPORT', 221, -Math.PI * 0.5, 0.068, 'rgba(226, 232, 240, 0.78)');
    drawArcText('PILOT PRO', 221, Math.PI * 0.5, 0.068, 'rgba(226, 232, 240, 0.78)');

    // Clean thin accent arc lines flanking the lettering
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(cx, cy, 221, -0.42, 0.42); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 221, Math.PI - 0.42, Math.PI + 0.42); ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    applyCrispTexture(tex);
    _tireSidewallTex = tex;
    return tex;
  }

  let _rotorDiscTex = null;
  function getDrilledRotorTexture() {
    if (_rotorDiscTex) return _rotorDiscTex;
    const S = 256;
    const cx = S * 0.5;
    const cy = S * 0.5;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d');

    // Brushed metallic steel rotor surface
    const g = ctx.createRadialGradient(cx, cy, 42, cx, cy, 126);
    g.addColorStop(0.00, '#334155');
    g.addColorStop(0.36, '#475569');
    g.addColorStop(0.42, '#cbd5e1');
    g.addColorStop(0.74, '#b8c4d4');
    g.addColorStop(0.96, '#94a3b8');
    g.addColorStop(1.00, '#64748b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // Subtle concentric brake-pad wear rings
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.22)';
    ctx.lineWidth = 1.4;
    [66, 82, 98, 114].forEach((r) => {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    });

    // Cross-drilled performance rotor cooling holes (10 angled triads)
    ctx.fillStyle = '#1e293b';
    for (let i = 0; i < 10; i++) {
      const baseA = (i / 10) * Math.PI * 2;
      [
        [72, 0.00],
        [90, 0.09],
        [108, 0.18]
      ].forEach(([rad, da]) => {
        ctx.beginPath();
        ctx.arc(cx + Math.cos(baseA + da) * rad, cy + Math.sin(baseA + da) * rad, 3.0, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    applyCrispTexture(tex);
    _rotorDiscTex = tex;
    return tex;
  }

  function disposeObject3D(root) {
    if (!root) return;
    const sharedTexSet = new Set();
    if (_smokePuffTex) sharedTexSet.add(_smokePuffTex);
    if (_iosSmokePuffTex) sharedTexSet.add(_iosSmokePuffTex);
    if (_headlightBeamTex) sharedTexSet.add(_headlightBeamTex);
    if (_contactShadowTex) sharedTexSet.add(_contactShadowTex);
    if (_honeycombTex) sharedTexSet.add(_honeycombTex);
    if (_burntTiTex) sharedTexSet.add(_burntTiTex);
    if (_tireTreadTex) sharedTexSet.add(_tireTreadTex);
    if (_tireSidewallTex) sharedTexSet.add(_tireSidewallTex);
    if (_rotorDiscTex) sharedTexSet.add(_rotorDiscTex);
    Object.keys(_licensePlateTexCache).forEach((k) => {
      if (_licensePlateTexCache[k]) sharedTexSet.add(_licensePlateTexCache[k]);
    });
    const texSlots = ['map', 'emissiveMap', 'alphaMap', 'roughnessMap', 'metalnessMap', 'normalMap', 'bumpMap', 'aoMap'];
    root.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (let i = 0; i < mats.length; i++) {
          const m = mats[i];
          if (!m) continue;
          for (let s = 0; s < texSlots.length; s++) {
            const tex = m[texSlots[s]];
            if (tex && !sharedTexSet.has(tex) && typeof tex.dispose === 'function' && !tex._sharedCache) {
              tex.dispose();
            }
          }
          if (typeof m.dispose === 'function' && !m._sharedMat) m.dispose();
        }
      }
    });
  }

  function mergeIndexedBufferGeometries(geos) {
    let totalVerts = 0;
    let totalIndices = 0;
    for (let g = 0; g < geos.length; g++) {
      const geo = geos[g];
      const posAttr = geo.getAttribute('position');
      totalVerts += posAttr.count;
      totalIndices += geo.index ? geo.index.count : posAttr.count;
    }
    const posArr = new Float32Array(totalVerts * 3);
    const normArr = new Float32Array(totalVerts * 3);
    const uvArr = new Float32Array(totalVerts * 2);
    const idxArr = totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

    let vOff = 0;
    let iOff = 0;
    for (let g = 0; g < geos.length; g++) {
      const geo = geos[g];
      const posAttr = geo.getAttribute('position');
      const normAttr = geo.getAttribute('normal');
      const uvAttr = geo.getAttribute('uv');
      const vCount = posAttr.count;
      posArr.set(posAttr.array, vOff * 3);
      if (normAttr) normArr.set(normAttr.array, vOff * 3);
      if (uvAttr) uvArr.set(uvAttr.array, vOff * 2);
      if (geo.index) {
        const srcIdx = geo.index.array;
        for (let k = 0; k < srcIdx.length; k++) {
          idxArr[iOff + k] = srcIdx[k] + vOff;
        }
        iOff += srcIdx.length;
      } else {
        for (let k = 0; k < vCount; k++) {
          idxArr[iOff + k] = vOff + k;
        }
        iOff += vCount;
      }
      vOff += vCount;
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    merged.setIndex(new THREE.BufferAttribute(idxArr, 1));
    return merged;
  }

  function _readNormFactor(attr) {
    if (!attr || !attr.normalized || !attr.array) return 1.0;
    if (attr.array instanceof Uint8Array || attr.array instanceof Uint8ClampedArray) return 1.0 / 255.0;
    if (attr.array instanceof Uint16Array) return 1.0 / 65535.0;
    if (attr.array instanceof Int8Array) return 1.0 / 127.0;
    if (attr.array instanceof Int16Array) return 1.0 / 32767.0;
    return 1.0;
  }

  function mergeStaticChildrenByMaterial(container, skipObjectsSet, removedGeosOut) {
    const stats = { beforeCount: 0, afterCount: 0, mergedGroups: 0, removedMeshes: 0 };
    if (!container) return stats;
    const skipSet = skipObjectsSet instanceof Set ? skipObjectsSet : new Set(skipObjectsSet || []);
    const removedGeos = removedGeosOut || new Set();

    container.updateMatrixWorld(true);
    const invContainerMat = new THREE.Matrix4().copy(container.matrixWorld).invert();
    const relMatrix = new THREE.Matrix4();
    const normalMat = new THREE.Matrix3();
    const tmpV = new THREE.Vector3();
    const tmpN = new THREE.Vector3();

    const groups = new Map();

    const collect = (node) => {
      if (!node) return;
      if (node !== container) {
        if (skipSet.has(node)) return;
        if (node.userData && node.userData.noMerge === true) return;
        if (node.visible === false) return;
      }
      if (node !== container && node.isMesh) {
        stats.beforeCount++;
        const canMerge =
          !node.isInstancedMesh &&
          !node.isSkinnedMesh &&
          !node.isLine &&
          !node.isPoints &&
          !node.isSprite &&
          node.material &&
          !Array.isArray(node.material) &&
          !!node.material.uuid &&
          node.geometry &&
          node.geometry.attributes &&
          node.geometry.attributes.position &&
          node.geometry.attributes.position.count > 0;
        if (canMerge) {
          const g = node.geometry;
          const hasUV = !!g.attributes.uv;
          const colorAttr = g.attributes.color;
          const hasColor = !!colorAttr;
          const colorSize = hasColor ? (colorAttr.itemSize === 4 ? 4 : 3) : 0;
          const ro = node.renderOrder || 0;
          const key = `${node.material.uuid}|${hasUV ? 1 : 0}|${hasColor ? colorSize : 0}|${ro}`;
          let entry = groups.get(key);
          if (!entry) {
            entry = {
              material: node.material,
              hasUV,
              hasColor,
              colorSize,
              renderOrder: ro,
              castShadow: false,
              receiveShadow: false,
              meshes: []
            };
            groups.set(key, entry);
          }
          entry.meshes.push(node);
          if (node.castShadow) entry.castShadow = true;
          if (node.receiveShadow) entry.receiveShadow = true;
        }
      }
      const ch = node.children;
      if (ch && ch.length > 0) {
        for (let i = 0; i < ch.length; i++) {
          collect(ch[i]);
        }
      }
    };

    collect(container);

    groups.forEach((entry) => {
      if (entry.meshes.length < 2) return;

      let totalVerts = 0;
      for (let i = 0; i < entry.meshes.length; i++) {
        const geo = entry.meshes[i].geometry;
        totalVerts += geo.index ? geo.index.count : geo.attributes.position.count;
      }
      if (totalVerts <= 0) return;

      const posArr = new Float32Array(totalVerts * 3);
      const normArr = new Float32Array(totalVerts * 3);
      const uvArr = entry.hasUV ? new Float32Array(totalVerts * 2) : null;
      const colArr = entry.hasColor ? new Float32Array(totalVerts * entry.colorSize) : null;

      let vCursor = 0;
      const triOrderNorm = [0, 1, 2];
      const triOrderFlip = [0, 2, 1];

      for (let m = 0; m < entry.meshes.length; m++) {
        const mesh = entry.meshes[m];
        relMatrix.multiplyMatrices(invContainerMat, mesh.matrixWorld);
        normalMat.getNormalMatrix(relMatrix);
        const flipWinding = relMatrix.determinant() < 0;

        let geo = mesh.geometry;
        let tempGeo = null;
        if (geo.index) {
          tempGeo = geo.toNonIndexed();
          geo = tempGeo;
        }
        if (!geo.attributes.normal) {
          if (!tempGeo) {
            tempGeo = geo.clone();
            geo = tempGeo;
          }
          geo.computeVertexNormals();
        }

        const posAttr = geo.attributes.position;
        const normAttr = geo.attributes.normal;
        const uvAttr = entry.hasUV ? geo.attributes.uv : null;
        const colAttr = entry.hasColor ? geo.attributes.color : null;
        const uvScale = _readNormFactor(uvAttr);
        const colScale = _readNormFactor(colAttr);
        const vCount = posAttr.count;
        const order = flipWinding ? triOrderFlip : triOrderNorm;

        for (let i = 0; i < vCount; i += 3) {
          const isFullTri = i + 2 < vCount;
          const countInStep = isFullTri ? 3 : vCount - i;
          for (let k = 0; k < countInStep; k++) {
            const srcIdx = isFullTri ? i + order[k] : i + k;
            tmpV.fromBufferAttribute(posAttr, srcIdx).applyMatrix4(relMatrix);
            const pOff = vCursor * 3;
            posArr[pOff] = tmpV.x;
            posArr[pOff + 1] = tmpV.y;
            posArr[pOff + 2] = tmpV.z;

            if (normAttr) {
              tmpN.fromBufferAttribute(normAttr, srcIdx).applyMatrix3(normalMat);
              const lSq = tmpN.lengthSq();
              if (lSq > 1e-10) {
                tmpN.multiplyScalar(1.0 / Math.sqrt(lSq));
              } else {
                tmpN.set(0, 1, 0);
              }
            } else {
              tmpN.set(0, 1, 0);
            }
            normArr[pOff] = tmpN.x;
            normArr[pOff + 1] = tmpN.y;
            normArr[pOff + 2] = tmpN.z;

            if (uvArr && uvAttr) {
              const uOff = vCursor * 2;
              uvArr[uOff] = uvAttr.getX(srcIdx) * uvScale;
              uvArr[uOff + 1] = uvAttr.getY(srcIdx) * uvScale;
            }
            if (colArr && colAttr) {
              const cOff = vCursor * entry.colorSize;
              colArr[cOff] = colAttr.getX(srcIdx) * colScale;
              colArr[cOff + 1] = colAttr.getY(srcIdx) * colScale;
              colArr[cOff + 2] = colAttr.getZ(srcIdx) * colScale;
              if (entry.colorSize === 4) {
                colArr[cOff + 3] = (colAttr.itemSize >= 4 ? colAttr.getW(srcIdx) : 1.0) * colScale;
              }
            }
            vCursor++;
          }
        }

        if (tempGeo) tempGeo.dispose();
        if (mesh.geometry) removedGeos.add(mesh.geometry);
        if (mesh.parent) mesh.parent.remove(mesh);
        stats.removedMeshes++;
      }

      const mergedGeo = new THREE.BufferGeometry();
      mergedGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      mergedGeo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
      if (uvArr) mergedGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
      if (colArr) mergedGeo.setAttribute('color', new THREE.BufferAttribute(colArr, entry.colorSize));
      mergedGeo.computeBoundingBox();
      mergedGeo.computeBoundingSphere();

      const mergedMesh = new THREE.Mesh(mergedGeo, entry.material);
      mergedMesh.castShadow = entry.castShadow;
      mergedMesh.receiveShadow = entry.receiveShadow;
      mergedMesh.renderOrder = entry.renderOrder;
      mergedMesh.name = 'merged_static';
      container.add(mergedMesh);
      stats.mergedGroups++;
    });

    // Prune now-empty static groups (bottom-up) without touching skipped/animated nodes
    const pruneEmpty = (node) => {
      if (!node || !node.children) return;
      for (let i = node.children.length - 1; i >= 0; i--) {
        const ch = node.children[i];
        pruneEmpty(ch);
        if (
          ch !== container &&
          !skipSet.has(ch) &&
          !(ch.userData && ch.userData.noMerge === true) &&
          !ch.isMesh &&
          !ch.isLight &&
          !ch.isCamera &&
          !ch.isSprite &&
          !ch.isPoints &&
          !ch.isLine &&
          ch.children.length === 0
        ) {
          node.remove(ch);
        }
      }
    };
    pruneEmpty(container);

    // Count remaining static candidate meshes
    const countAfter = (node) => {
      if (!node) return;
      if (node !== container) {
        if (skipSet.has(node)) return;
        if (node.userData && node.userData.noMerge === true) return;
        if (node.visible === false) return;
        if (node.isMesh) stats.afterCount++;
      }
      const ch = node.children;
      if (ch) {
        for (let i = 0; i < ch.length; i++) countAfter(ch[i]);
      }
    };
    countAfter(container);

    if (!removedGeosOut && removedGeos.size > 0) {
      const surviving = new Set();
      container.traverse((o) => {
        if (o.geometry) surviving.add(o.geometry);
      });
      removedGeos.forEach((g) => {
        if (g && !surviving.has(g) && !g._sharedGeo && typeof g.dispose === 'function') {
          g.dispose();
        }
      });
    }

    return stats;
  }

  function createCarMesh(carDef, colorHex, isGhost, isAI, lowSpecMode, allowCustomPaint) {
    const lowSpec = !!lowSpecMode;
    const aiLowSpec = !isGhost && !!isAI && lowSpec;
    const opaqueLowSpec = !isGhost && lowSpec;
    const lightGreenhouse = opaqueLowSpec || isGhost;
    const root = new THREE.Group();
    const bodyTilt = new THREE.Group();
    root.add(bodyTilt);

    const id = carDef.id || 'gtr';
    const hasFascia = !isGhost && !!(ApexGP.FasciaAssets && ApexGP.FasciaAssets.hasAssetMode(id));
    const group = carDef.group || 'extreme';
    const isStandard = group === 'standard';
    const isExtreme = group === 'extreme';
    const style = carDef.style;
    const len = style.bodyLen;
    const wid = style.bodyWidth;
    const halfL = len * 0.5;
    const validCustomHex =
      allowCustomPaint && typeof colorHex === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(colorHex.trim())
        ? colorHex.trim()
        : null;
    const paintColor = new THREE.Color(
      isGhost ? (colorHex || '#38bdf8') : (validCustomHex || carDef.defaultColor || colorHex || '#38bdf8')
    );

    let contactShadow = null;
    const contactShadowBaseY = 0.032;
    if (!isGhost) {
      const shadowQuad = new THREE.Mesh(
        new THREE.PlaneGeometry(wid * 1.18, len * 1.12),
        new THREE.MeshBasicMaterial({
          map: getContactShadowTexture(),
          transparent: true,
          opacity: 0.94,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1
        })
      );
      shadowQuad.rotation.x = -Math.PI * 0.5;
      shadowQuad.position.set(0, contactShadowBaseY, 0);
      shadowQuad.userData.noMerge = true;
      shadowQuad.renderOrder = 1;
      root.add(shadowQuad);
      contactShadow = shadowQuad;
    }

    const sharedMats = getSharedCarMats();
    const bodyMat = isGhost
      ? new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.36,
          depthWrite: false
        })
      : (() => {
          const fin = style.paintFinish || (id === 'hellcat' ? 'matte' : id === 'm4' ? 'satin' : id === 'gt3' ? 'gloss' : 'metallic');
          const pSpec =
            fin === 'matte'
              ? { metalness: 0.22, roughness: 0.68, clearcoat: 0.05, clearcoatRoughness: 0.60, envMapIntensity: 0.72 }
              : fin === 'satin'
                ? { metalness: 0.62, roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.28, envMapIntensity: 1.18 }
                : fin === 'gloss'
                  ? { metalness: 0.16, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.45 }
                  : { metalness: 0.62, roughness: 0.19, clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.48 };
          if (isAI) {
            return new THREE.MeshStandardMaterial({
              color: paintColor,
              metalness: pSpec.metalness,
              roughness: pSpec.roughness,
              envMapIntensity: pSpec.envMapIntensity
            });
          }
          return new THREE.MeshPhysicalMaterial(Object.assign({ color: paintColor }, pSpec));
        })();

    const carbonMat = isGhost ? bodyMat : sharedMats.carbonMat;
    const rubberMat = isGhost ? bodyMat : sharedMats.rubberMat;

    const tintPct = Math.max(0, Math.min(100, style.windowTint !== undefined ? Number(style.windowTint) : 75));
    const tintFrac = tintPct / 100;
    const glassCol = new THREE.Color().setRGB(
      0.28 * (1 - tintFrac * 0.85),
      0.38 * (1 - tintFrac * 0.82),
      0.50 * (1 - tintFrac * 0.76)
    );
    // Physical automotive clearcoat glass: reflects studio softboxes while revealing 3D cockpit interior
    const glassMat = isGhost
      ? bodyMat
      : opaqueLowSpec
        ? sharedMats.glassOpaqueAIMat
        : (isAI && id !== 'mx5' && id !== 's2k')
          ? sharedMats.glassAIMat
          : new THREE.MeshPhysicalMaterial({
              color: glassCol,
              metalness: 0.14 + tintFrac * 0.18,
              roughness: 0.04,
              clearcoat: 1.0,
              clearcoatRoughness: 0.02,
              transparent: true,
              opacity: 0.24 + tintFrac * 0.56,
              depthWrite: false,
              side: THREE.DoubleSide,
              envMapIntensity: 2.05 + tintFrac * 0.40
            });

    const glossBlackMat = isGhost ? bodyMat : (isAI ? sharedMats.glossBlackAIMat : sharedMats.glossBlackMat);

    const rimColor = style.rimColor
      ? new THREE.Color(style.rimColor)
      : id === 'gt3' || id === 'rx7' || id === 'wrx'
        ? 0xd4a73c
        : id === 'm4' || id === 'a45' || id === 'gtr' || id === 'huracan' || id === 'hellcat' || id === 'avante_n'
          ? 0x262d3a
          : 0xdbe3ee;
    const rimMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: rimColor,
          metalness: 0.90,
          roughness: 0.20,
          envMapIntensity: 1.4
        });

    const caliperColor = style.caliperColor
      ? new THREE.Color(style.caliperColor)
      : id === 'gt3' || id === 'huracan' || id === 'exige'
        ? 0xeab308
        : id === 'wrx'
          ? 0x84cc16
          : id === 'gtr'
            ? 0xf97316
            : id === 'm4'
              ? 0x2563eb
              : 0xef4444;
    const caliperMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: caliperColor,
          metalness: 0.5,
          roughness: 0.25
        });

    const brakeLightMat = new THREE.MeshStandardMaterial({
      color: isGhost ? 0x38bdf8 : 0x240204,
      emissive: isGhost ? 0x38bdf8 : 0x660003,
      emissiveIntensity: isGhost ? 0.5 : 0.12,
      roughness: 0.28,
      metalness: 0.08,
      toneMapped: isGhost ? true : false,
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

    // 1. Sculpted Lower Chassis (group-tiered proportions: Standard street / Performance GT / Extreme hyper)
    const isMidWedge = id === 'huracan' || id === 'exige';
    const is911 = id === 'gt3';
    const isMuscle = id === 'hellcat' || id === 'boss_v8';
    const isSedan = id === 'wrx' || id === 'avante_n';
    const isHatch = id === 'a45';
    const isRoadster = id === 'mx5' || id === 's2k';

    let lowerProfile;
    let hoodTopY = 0.68;
    let deckTopY = 0.72;
    let glassFrontZ = halfL * 0.28;
    let glassRearZ = -halfL * 0.62;
    let roofPeakY = 1.13;

    if (isMidWedge) {
      const hyperDrop = isExtreme ? 0.04 : 0;
      hoodTopY = 0.58 - hyperDrop;
      deckTopY = 0.69 - hyperDrop * 0.5;
      glassFrontZ = halfL * (isExtreme ? 0.36 : 0.32);
      glassRearZ = -halfL * 0.48;
      roofPeakY = isExtreme ? 1.00 : 1.07;
      lowerProfile = [
        [-halfL + 0.06, isExtreme ? 0.21 : 0.24],
        [halfL - 0.06, isExtreme ? 0.20 : 0.23],
        [halfL - 0.01, isExtreme ? 0.34 : 0.37],
        [halfL - 0.16, isExtreme ? 0.47 : 0.52],
        [halfL * 0.62, hoodTopY - 0.02],
        [halfL * 0.34, hoodTopY],
        [-halfL * 0.22, hoodTopY + 0.08],
        [-halfL * 0.72, deckTopY],
        [-halfL + 0.05, deckTopY - 0.02]
      ];
    } else if (is911) {
      hoodTopY = 0.61;
      deckTopY = 0.68;
      glassFrontZ = halfL * 0.27;
      glassRearZ = -halfL * 0.74;
      roofPeakY = 1.09;
      lowerProfile = [
        [-halfL + 0.06, 0.21],
        [halfL - 0.06, 0.21],
        [halfL - 0.01, 0.37],
        [halfL - 0.16, 0.53],
        [halfL * 0.66, 0.57],
        [halfL * 0.28, hoodTopY],
        [-halfL * 0.25, 0.65],
        [-halfL * 0.78, deckTopY],
        [-halfL + 0.05, 0.62]
      ];
    } else if (isMuscle) {
      hoodTopY = id === 'hellcat' ? 0.71 : 0.72;
      deckTopY = id === 'hellcat' ? 0.74 : 0.74;
      glassFrontZ = halfL * 0.14;
      glassRearZ = -halfL * 0.62;
      roofPeakY = id === 'hellcat' ? 1.19 : 1.18;
      lowerProfile = [
        [-halfL + 0.06, isExtreme ? 0.22 : 0.24],
        [halfL - 0.06, isExtreme ? 0.22 : 0.24],
        [halfL - 0.01, 0.47],
        [halfL - 0.10, 0.64],
        [halfL * 0.68, 0.70],
        [halfL * 0.16, hoodTopY],
        [-halfL * 0.3, 0.72],
        [-halfL * 0.84, deckTopY],
        [-halfL + 0.04, 0.68]
      ];
    } else if (isSedan) {
      const isAvante = id === 'avante_n';
      hoodTopY = isAvante ? 0.69 : 0.71;
      deckTopY = isAvante ? 0.76 : 0.78;
      glassFrontZ = halfL * 0.25;
      glassRearZ = -halfL * (isAvante ? 0.65 : 0.60);
      roofPeakY = isAvante ? 1.24 : 1.29;
      lowerProfile = [
        [-halfL + 0.06, 0.26],
        [halfL - 0.06, 0.26],
        [halfL - 0.01, isAvante ? 0.43 : 0.45],
        [halfL - 0.13, isAvante ? 0.59 : 0.61],
        [halfL * 0.68, isAvante ? 0.66 : 0.68],
        [halfL * 0.26, hoodTopY],
        [-halfL * 0.24, isAvante ? 0.71 : 0.73],
        [-halfL * 0.74, deckTopY],
        [-halfL + 0.05, isAvante ? 0.70 : 0.72]
      ];
    } else if (isHatch) {
      // W177 A45 S: taut Predator front nose, rising beltline, sleek sloping 5-door hot hatchback
      hoodTopY = 0.67;
      deckTopY = 0.77;
      glassFrontZ = halfL * 0.34;
      glassRearZ = -halfL * 0.82;
      roofPeakY = 1.29;
      lowerProfile = [
        [-halfL + 0.04, 0.24],
        [halfL - 0.05, 0.24],
        [halfL - 0.01, 0.42],
        [halfL - 0.13, 0.58],
        [halfL * 0.68, 0.65],
        [halfL * 0.28, hoodTopY],
        [-halfL * 0.22, 0.72],
        [-halfL * 0.84, deckTopY],
        [-halfL + 0.03, 0.73]
      ];
    } else if (isRoadster) {
      hoodTopY = 0.63;
      deckTopY = 0.67;
      glassFrontZ = halfL * (id === 's2k' ? 0.15 : 0.16);
      glassRearZ = -halfL * 0.55;
      roofPeakY = id === 's2k' ? 1.08 : 1.07;
      lowerProfile = [
        [-halfL + 0.06, 0.26],
        [halfL - 0.06, 0.26],
        [halfL - 0.01, 0.39],
        [halfL - 0.14, 0.54],
        [halfL * 0.66, 0.59],
        [halfL * 0.18, hoodTopY],
        [-halfL * 0.26, 0.65],
        [-halfL * 0.76, deckTopY],
        [-halfL + 0.05, 0.63]
      ];
    } else {
      // GT-R (extreme) / M4 (performance) / RX-7 (performance) / GT86 (standard)
      const isGtr = id === 'gtr';
      hoodTopY = id === 'rx7' ? 0.62 : id === 'gt86' ? 0.63 : isGtr ? 0.65 : 0.68;
      deckTopY = id === 'rx7' ? 0.68 : id === 'gt86' ? 0.69 : isGtr ? 0.72 : 0.74;
      glassFrontZ = halfL * (isGtr ? 0.23 : id === 'm4' ? 0.20 : id === 'gt86' ? 0.19 : 0.17);
      glassRearZ = -halfL * (id === 'gt86' ? 0.64 : isGtr ? 0.67 : id === 'rx7' ? 0.66 : 0.68);
      roofPeakY = isGtr ? 1.14 : id === 'rx7' ? 1.07 : id === 'gt86' ? 1.13 : 1.16;
      lowerProfile = [
        [-halfL + 0.06, isGtr ? 0.21 : isStandard ? 0.26 : 0.24],
        [halfL - 0.06, isGtr ? 0.21 : isStandard ? 0.26 : 0.24],
        [halfL - 0.01, isGtr ? 0.39 : 0.42],
        [halfL - 0.14, id === 'rx7' || id === 'gt86' ? 0.54 : isGtr ? 0.57 : 0.60],
        [halfL * 0.66, id === 'rx7' || id === 'gt86' ? 0.59 : isGtr ? 0.61 : 0.65],
        [halfL * 0.2, hoodTopY],
        [-halfL * 0.28, hoodTopY + 0.02],
        [-halfL * 0.78, deckTopY],
        [-halfL + 0.05, deckTopY - 0.04]
      ];
    }

    // Apply studio design proportion overrides (bodyHeight, noseSlope, cabinBack) relative to each car's factory baseline
    const FACTORY_PROP_REF = {
      mx5:      { bodyHeight: 1.16, noseSlope: 0.24, cabinBack: -0.26 },
      gt86:     { bodyHeight: 1.20, noseSlope: 0.22, cabinBack: -0.24 },
      s2k:      { bodyHeight: 1.17, noseSlope: 0.26, cabinBack: -0.28 },
      wrx:      { bodyHeight: 1.32, noseSlope: 0.16, cabinBack: -0.18 },
      avante_n: { bodyHeight: 1.26, noseSlope: 0.18, cabinBack: -0.20 },
      rx7:      { bodyHeight: 1.15, noseSlope: 0.25, cabinBack: -0.22 },
      exige:    { bodyHeight: 1.13, noseSlope: 0.28, cabinBack:  0.02 },
      boss_v8:  { bodyHeight: 1.24, noseSlope: 0.16, cabinBack: -0.28 },
      m4:       { bodyHeight: 1.20, noseSlope: 0.20, cabinBack: -0.32 },
      a45:      { bodyHeight: 1.29, noseSlope: 0.21, cabinBack: -0.10 },
      gt3:      { bodyHeight: 1.14, noseSlope: 0.30, cabinBack: -0.10 },
      gtr:      { bodyHeight: 1.18, noseSlope: 0.26, cabinBack: -0.22 },
      huracan:  { bodyHeight: 1.08, noseSlope: 0.34, cabinBack:  0.06 },
      hellcat:  { bodyHeight: 1.24, noseSlope: 0.16, cabinBack: -0.28 }
    };
    const factoryDef = ApexGP.getCarDefaults && ApexGP.getCarDefaults(id);
    const refProp = (factoryDef && factoryDef.style) || FACTORY_PROP_REF[id] || { bodyHeight: 1.18, noseSlope: 0.22, cabinBack: -0.22 };

    const curBodyHeight = typeof style.bodyHeight === 'number' && isFinite(style.bodyHeight) ? style.bodyHeight : refProp.bodyHeight;
    const curNoseSlope = typeof style.noseSlope === 'number' && isFinite(style.noseSlope) ? style.noseSlope : refProp.noseSlope;
    const curCabinBack = typeof style.cabinBack === 'number' && isFinite(style.cabinBack) ? style.cabinBack : refProp.cabinBack;

    const heightDelta = Math.max(-0.26, Math.min(0.32, curBodyHeight - (refProp.bodyHeight || 1.18)));
    const slopeDelta = Math.max(-0.26, Math.min(0.28, curNoseSlope - (refProp.noseSlope || 0.22)));
    const cabinDelta = Math.max(-0.55, Math.min(0.55, curCabinBack - (refProp.cabinBack !== undefined ? refProp.cabinBack : -0.22)));

    // 1) bodyHeight: adjusts greenhouse peak, beltline, hood/deck & lower chassis upper vertices
    if (Math.abs(heightDelta) > 0.001) {
      hoodTopY = Math.max(0.46, hoodTopY + heightDelta * 0.34);
      deckTopY = Math.max(0.50, deckTopY + heightDelta * 0.38);
      roofPeakY = Math.max(0.86, roofPeakY + heightDelta * 0.94);
      lowerProfile = lowerProfile.map((pt) => {
        const y = pt[1];
        if (y <= 0.27) return [pt[0], y];
        const liftWeight = Math.max(0, Math.min(1, (y - 0.25) / 0.44));
        return [pt[0], Math.max(0.28, y + heightDelta * 0.38 * liftWeight)];
      });
    }

    // 1B) lowerBodyHeight: adjusts lower body (hood, beltline, doors & rear deck) while keeping cabin roof height fixed
    const lowerBodyHeightDelta = Math.max(-0.14, Math.min(0.24, typeof style.lowerBodyHeight === 'number' && isFinite(style.lowerBodyHeight) ? style.lowerBodyHeight : 0.0));
    if (Math.abs(lowerBodyHeightDelta) > 0.001) {
      hoodTopY = Math.max(0.44, hoodTopY + lowerBodyHeightDelta);
      deckTopY = Math.max(0.48, deckTopY + lowerBodyHeightDelta);
      lowerProfile = lowerProfile.map((pt) => {
        const y = pt[1];
        if (y <= 0.27) return [pt[0], y];
        const liftWeight = Math.max(0, Math.min(1, (y - 0.25) / 0.44));
        return [pt[0], Math.max(0.28, y + lowerBodyHeightDelta * liftWeight)];
      });
    }

    // 2) V27.1 Detailed Front-End / Bonnet / Dash-to-Axle Sculpting Controls
    const dashToAxleDelta = Math.max(-0.28, Math.min(0.36, typeof style.dashToAxle === 'number' && isFinite(style.dashToAxle) ? style.dashToAxle : 0.0));
    const frontOverhangDelta = Math.max(-0.24, Math.min(0.32, typeof style.frontOverhang === 'number' && isFinite(style.frontOverhang) ? style.frontOverhang : 0.0));
    const hoodHeightDelta = Math.max(-0.12, Math.min(0.14, typeof style.hoodHeight === 'number' && isFinite(style.hoodHeight) ? style.hoodHeight : 0.0));
    const noseTaperMult = Math.max(0.25, Math.min(3.50, typeof style.noseTaper === 'number' && isFinite(style.noseTaper) ? style.noseTaper : 1.0));
    const hoodCrownMult = Math.max(0.0, Math.min(2.20, typeof style.hoodCrown === 'number' && isFinite(style.hoodCrown) ? style.hoodCrown : 1.0));

    // Total forward nose extension combining dash-to-axle stretch + front overhang
    const frontExtZ = dashToAxleDelta * 0.52 + frontOverhangDelta;
    const frontNoseZ = halfL + frontExtZ;
    const rearOverhangDelta = Math.max(-0.24, Math.min(0.32, typeof style.rearOverhang === 'number' && isFinite(style.rearOverhang) ? style.rearOverhang : 0.0));
    const trunkHeightDelta = Math.max(-0.12, Math.min(0.14, typeof style.trunkHeight === 'number' && isFinite(style.trunkHeight) ? style.trunkHeight : 0.0));
    const trunkSlopeDelta = Math.max(-0.14, Math.min(0.16, typeof style.trunkSlope === 'number' && isFinite(style.trunkSlope) ? style.trunkSlope : 0.0));
    const trunkTaperMult = Math.max(0.25, Math.min(3.50, typeof style.trunkTaper === 'number' && isFinite(style.trunkTaper) ? style.trunkTaper : 1.0));
    const rearTailZ = -halfL - rearOverhangDelta;

    // 2A) hoodHeight: raises or lowers entire front bonnet & brow independently of cabin roof & rear deck
    if (Math.abs(hoodHeightDelta) > 0.001) {
      hoodTopY = Math.max(0.42, Math.min(0.92, hoodTopY + hoodHeightDelta));
      lowerProfile = lowerProfile.map((pt, idx) => {
        if (idx === 2) return [pt[0], Math.max(0.25, pt[1] + hoodHeightDelta * 0.55)];
        if (idx === 3) return [pt[0], Math.max(0.30, pt[1] + hoodHeightDelta * 0.85)];
        if (idx === 4) return [pt[0], Math.max(0.36, pt[1] + hoodHeightDelta * 0.96)];
        if (idx === 5) return [pt[0], Math.max(0.40, pt[1] + hoodHeightDelta * 1.00)];
        return pt;
      });
    }

    // 2A-2) noseSlope: smooth 4-point continuous hood angle shaping from cowl to nose tip
    const noseTipShiftY = -slopeDelta * 0.72;
    const midHoodShiftY = -slopeDelta * 0.44;
    if (Math.abs(slopeDelta) > 0.001) {
      lowerProfile = lowerProfile.map((pt, idx) => {
        if (idx === 2) return [pt[0], Math.max(0.24, Math.min(hoodTopY - 0.03, pt[1] + noseTipShiftY))];
        if (idx === 3) return [pt[0], Math.max(0.30, Math.min(hoodTopY + 0.02, pt[1] + noseTipShiftY * 0.84))];
        if (idx === 4) return [pt[0], Math.max(0.36, Math.min(hoodTopY + 0.05, pt[1] + midHoodShiftY))];
        if (idx === 5) return [pt[0], Math.max(0.40, Math.min(hoodTopY + 0.07, pt[1] + midHoodShiftY * 0.22))];
        return pt;
      });
    }

    // 2A-3) dashToAxle + frontOverhang: extends/shortens front nose & bonnet vertices cleanly along +Z
    if (Math.abs(frontExtZ) > 0.001 || Math.abs(dashToAxleDelta) > 0.001) {
      lowerProfile = lowerProfile.map((pt, idx) => {
        if (idx === 1 || idx === 2 || idx === 3) {
          return [Math.max(glassFrontZ + 0.42, pt[0] + frontExtZ), pt[1]];
        }
        if (idx === 4) {
          // Mid-hood control point scales proportionally between cowl and nose tip
          return [Math.max(glassFrontZ + 0.24, pt[0] + dashToAxleDelta * 0.48 + frontOverhangDelta * 0.58), pt[1]];
        }
        if (idx === 5) {
          // Cowl base shifts subtly back when dash-to-axle increases for authentic long-hood proportion
          return [pt[0] - dashToAxleDelta * 0.20, pt[1]];
        }
        return pt;
      });
      if (Math.abs(dashToAxleDelta) > 0.001) {
        // Subtle rearward windshield base shift accentuates true dash-to-axle length without hurting cabin length
        const dtaCabShift = -dashToAxleDelta * 0.22;
        const minR = rearTailZ + 0.14;
        const maxF = frontNoseZ - 0.38;
        const cabL0 = Math.max(0.45, glassFrontZ - glassRearZ);
        const clampedDta = Math.max(minR - glassRearZ, Math.min(maxF - glassFrontZ, dtaCabShift));
        glassFrontZ += clampedDta;
        glassRearZ = glassFrontZ - cabL0;
      }
    }

    // 2A-4) Apply V29.0 Trunk / Rear Deck Sculpting to lowerProfile
    if (Math.abs(trunkHeightDelta) > 0.001 || Math.abs(trunkSlopeDelta) > 0.001 || Math.abs(rearOverhangDelta) > 0.001) {
      deckTopY = Math.max(0.46, Math.min(0.96, deckTopY + trunkHeightDelta - trunkSlopeDelta * 0.25));
      lowerProfile = lowerProfile.map((pt, idx) => {
        if (idx === 0) {
          return [Math.min(-len * 0.31 - 0.34, pt[0] - rearOverhangDelta), pt[1]];
        }
        if (idx === 6) {
          return [pt[0], Math.max(0.42, pt[1] + trunkHeightDelta * 0.45)];
        }
        if (idx === 7) {
          return [
            Math.min(-len * 0.31 - 0.06, pt[0] - rearOverhangDelta * 0.65),
            Math.max(0.46, pt[1] + trunkHeightDelta + trunkSlopeDelta * 0.16)
          ];
        }
        if (idx === 8) {
          return [
            Math.min(-len * 0.31 - 0.32, pt[0] - rearOverhangDelta),
            Math.max(0.42, pt[1] + trunkHeightDelta - trunkSlopeDelta * 0.68)
          ];
        }
        return pt;
      });
    }

    // 2A-5) Straighten middle beltline (idx 6) onto exact straight line between hood cowl (idx 5) and trunk deck (idx 7)
    if (lowerProfile.length >= 9) {
      const p5 = lowerProfile[5];
      const p7 = lowerProfile[7];
      const dz57 = p5[0] - p7[0];
      if (dz57 > 0.12) {
        const midZ = Math.max(p7[0] + 0.06, Math.min(p5[0] - 0.06, lowerProfile[6][0]));
        const tMid = (p5[0] - midZ) / dz57;
        lowerProfile[6] = [midZ, p5[1] + (p7[1] - p5[1]) * tMid];
      }
    }

    // 2B) cabinHeight: wide-range greenhouse / cabin roof height (-0.35m ultra-low chop-top .. +0.35m high roof)
    const cabinHeightDelta = Math.max(-0.35, Math.min(0.35, typeof style.cabinHeight === 'number' && isFinite(style.cabinHeight) ? style.cabinHeight : 0.0));
    if (Math.abs(cabinHeightDelta) > 0.001) {
      const minSafeRoofY = Math.max(hoodTopY, deckTopY) + 0.09;
      roofPeakY = Math.max(minSafeRoofY, Math.min(1.85, roofPeakY + cabinHeightDelta));
    }

    const baseCabLen0 = Math.max(0.55, glassFrontZ - glassRearZ);

    // 2C) cabinLen: wide-range cabin / greenhouse longitudinal length (40% .. 185% around midpoint)
    const cabinLenScale = Math.max(0.40, Math.min(1.85, typeof style.cabinLen === 'number' && isFinite(style.cabinLen) ? style.cabinLen : 1.0));
    if (Math.abs(cabinLenScale - 1.0) > 0.001) {
      const origCabLen = Math.max(0.55, glassFrontZ - glassRearZ);
      const cabMidZ0 = (glassFrontZ + glassRearZ) * 0.5;
      const minRearBound = rearTailZ + 0.12;
      const maxFrontBound = frontNoseZ - 0.24;
      const targetCabLen = Math.max(0.45, Math.min(maxFrontBound - minRearBound, origCabLen * cabinLenScale));
      glassFrontZ = Math.min(maxFrontBound, cabMidZ0 + targetCabLen * 0.5);
      glassRearZ = Math.max(minRearBound, cabMidZ0 - targetCabLen * 0.5);
    }

    // 2D) cabinRearLen: independently stretches or shortens ONLY the rear half of the cabin (glassRearZ)!
    const cabinRearLenDelta = Math.max(-0.50, Math.min(0.65, typeof style.cabinRearLen === 'number' && isFinite(style.cabinRearLen) ? style.cabinRearLen : 0.0));
    if (Math.abs(cabinRearLenDelta) > 0.001) {
      const minRearEnd = rearTailZ + 0.09;
      const maxRearEnd = glassFrontZ - 0.42;
      glassRearZ = Math.max(minRearEnd, Math.min(maxRearEnd, glassRearZ - cabinRearLenDelta));
    }

    // 3) cabinBack: shifts entire greenhouse along Z
    if (Math.abs(cabinDelta) > 0.001) {
      const cabLen = Math.max(0.45, glassFrontZ - glassRearZ);
      const minRearZ = rearTailZ + 0.14;
      const maxFrontZ = frontNoseZ - 0.26;
      const rawShiftZ = cabinDelta * halfL * 1.15;
      const clampedShiftZ = Math.max(minRearZ - glassRearZ, Math.min(maxFrontZ - glassFrontZ, rawShiftZ));
      glassFrontZ += clampedShiftZ;
      glassRearZ = glassFrontZ - cabLen;
    }

    // 3B) cabinSeats ('2' vs '4'): authentic 2-seater track/roadster vs 4-seater (2+2 / sedan) cabin & interior!
    const rawSeatOpt = style.cabinSeats;
    const default4Seat = !(id === 'mx5' || id === 's2k' || id === 'rx7' || id === 'exige' || id === 'gt3' || id === 'huracan');
    const is4Seat =
      rawSeatOpt === '4' || rawSeatOpt === 4
        ? true
        : rawSeatOpt === '2' || rawSeatOpt === 2
          ? false
          : default4Seat;

    // Shared Headlight Geometry Specs (used BOTH for physically carving pockets in bodyGeo AND building 3D optics!)
    const hlSpecMap = {
      gt3:      { shape: 'gt3_oval',     xIn: 0.215, xOut: 0.405, yBot: 0.415, yTop: 0.548, riseOut: 0.036 },
      exige:    { shape: 'exige_s3',     xIn: 0.205, xOut: 0.408, yBot: 0.398, yTop: 0.512, riseOut: 0.056 },
      huracan:  { shape: 'huracan_y',    xIn: 0.165, xOut: 0.408, yBot: 0.358, yTop: 0.456, riseOut: 0.038 },
      hellcat:  { shape: 'hellcat_cowl', xIn: 0.138, xOut: 0.414, yBot: 0.462, yTop: 0.576, riseOut: 0.004 },
      boss_v8:  { shape: 'boss_s197',    xIn: 0.155, xOut: 0.408, yBot: 0.466, yTop: 0.588, riseOut: 0.014 },
      m4:       { shape: 'bmw_f90',      xIn: 0.162, xOut: 0.414, yBot: 0.432, yTop: 0.530, riseOut: 0.032 },
      a45:      { shape: 'w177_shark',   xIn: 0.180, xOut: 0.418, yBot: 0.440, yTop: 0.534, riseOut: 0.044 },
      wrx:      { shape: 'va_hawk',      xIn: 0.160, xOut: 0.415, yBot: 0.440, yTop: 0.544, riseOut: 0.048 },
      gtr:      { shape: 'gtr_bolt',     xIn: 0.172, xOut: 0.410, yBot: 0.422, yTop: 0.542, riseOut: 0.044 },
      rx7:      { shape: 'fd3s_sleek',   xIn: 0.168, xOut: 0.412, yBot: 0.412, yTop: 0.494, riseOut: 0.036 },
      avante_n: { shape: 'cn7_razor',    xIn: 0.135, xOut: 0.422, yBot: 0.456, yTop: 0.530, riseOut: 0.052 },
      mx5:      { shape: 'nd_dagger',    xIn: 0.160, xOut: 0.415, yBot: 0.416, yTop: 0.502, riseOut: 0.044 },
      gt86:     { shape: 'zn6_hawk',     xIn: 0.158, xOut: 0.415, yBot: 0.412, yTop: 0.514, riseOut: 0.054 },
      s2k:      { shape: 's2k_spear',    xIn: 0.160, xOut: 0.416, yBot: 0.416, yTop: 0.506, riseOut: 0.048 },
      ioniq6n:  { shape: 'slit',         xIn: 0.145, xOut: 0.410, yBot: 0.468, yTop: 0.520, riseOut: 0.020 }
    };
    const hs = hlSpecMap[id] || hlSpecMap.gtr;
    const isStdSharpHl = id === 'mx5' || id === 'gt86' || id === 's2k' || id === 'wrx' || id === 'avante_n';
    const isPerfSharpHl = id === 'rx7' || id === 'exige' || id === 'boss_v8' || id === 'm4' || id === 'a45';
    const isExtSharpHl = id === 'gt3' || id === 'gtr' || id === 'huracan' || id === 'hellcat';
    const isSharpHl = isStdSharpHl || isPerfSharpHl || isExtSharpHl;
    const hlWidthMult = Math.max(0.45, Math.min(1.65, typeof style.hlWidth === 'number' && isFinite(style.hlWidth) ? style.hlWidth : 1.0));
    const hlHeightMult = Math.max(0.35, Math.min(1.85, typeof style.hlHeight === 'number' && isFinite(style.hlHeight) ? style.hlHeight : 1.0));
    const hlThickMult = Math.max(0.30, Math.min(1.65, typeof style.hlThickness === 'number' && isFinite(style.hlThickness) ? style.hlThickness : 1.0));
    const hlPosXDelta = Math.max(-0.14, Math.min(0.14, typeof style.hlPosX === 'number' && isFinite(style.hlPosX) ? style.hlPosX : 0.0));
    const hlPosYDelta = Math.max(-0.12, Math.min(0.12, typeof style.hlPosY === 'number' && isFinite(style.hlPosY) ? style.hlPosY : 0.0));

    const hlBaseMidX = (hs.xIn + hs.xOut) * 0.5;
    const hlBaseHalfW = (hs.xOut - hs.xIn) * 0.5;
    const isHlDefaultX = Math.abs(hlWidthMult - 1.0) < 0.001 && Math.abs(hlPosXDelta) < 0.001;
    const hlEffHalfW = isHlDefaultX ? hlBaseHalfW : Math.max(0.050, hlBaseHalfW * hlWidthMult);
    const hlEffMidX = isHlDefaultX ? hlBaseMidX : Math.max(0.04 + hlEffHalfW, Math.min(0.448 - hlEffHalfW, hlBaseMidX + hlPosXDelta));
    const hlXIn = isHlDefaultX ? hs.xIn : Math.max(0.03, hlEffMidX - hlEffHalfW);
    const hlXOut = isHlDefaultX ? hs.xOut : Math.min(0.448, hlEffMidX + hlEffHalfW);
    const hlRiseOut = hs.riseOut * hlHeightMult;

    const hlYOff = noseTipShiftY * 0.55 + heightDelta * 0.26 + hoodHeightDelta * 0.78 + hlPosYDelta;
    const isHlDefaultY = Math.abs(hlHeightMult - 1.0) < 0.001 && Math.abs(hlPosYDelta) < 0.001;
    const hlBaseCenterY = (hs.yBot + hs.yTop) * 0.5 + hlYOff;
    const hlBaseHalfH = (hs.yTop - hs.yBot) * 0.5;
    const minHlH = id === 'ioniq6n'
      ? 0.052
      : (id === 'avante_n' || id === 'rx7' || id === 'huracan')
        ? 0.068
        : (id === 'exige' || id === 'a45')
          ? 0.072
          : id === 'm4'
            ? 0.074
            : (id === 'mx5' || id === 's2k')
              ? 0.078
              : id === 'gtr'
                ? 0.080
                : id === 'hellcat'
                  ? 0.082
                  : (id === 'gt3' || isStdSharpHl)
                    ? 0.086
                    : id === 'boss_v8'
                      ? 0.088
                      : 0.092;
    const yBotAdj = isHlDefaultY
      ? Math.max(0.29, Math.min(hoodTopY - 0.12, hs.yBot + hlYOff))
      : Math.max(0.24, Math.min(hoodTopY - 0.05, hlBaseCenterY - Math.max(0.018, hlBaseHalfH * hlHeightMult)));
    const yTopAdj = isHlDefaultY
      ? Math.max(yBotAdj + minHlH, Math.min(hoodTopY - 0.02, hs.yTop + hlYOff))
      : Math.max(yBotAdj + 0.028, Math.min(hoodTopY - 0.012, hlBaseCenterY + Math.max(0.018, hlBaseHalfH * hlHeightMult)));

    const applyVThickness = (bounds, thick) => {
      if (Math.abs(thick - 1.0) < 0.001) return bounds;
      const mid = (bounds[0] + bounds[1]) * 0.5;
      const half = Math.max(0.03, (bounds[1] - bounds[0]) * 0.5 * thick);
      return [Math.max(0.0, mid - half), Math.min(1.0, mid + half)];
    };

    const evalHlVBoundsRaw = (u) => {
      if (hs.shape === 'slit') {
        // Razor-thin aggressive EV slit-eye sweeping subtly upward toward the fender corner
        const tilt = 0.06 * u;
        const taper = 0.10 * Math.pow(Math.abs(u - 0.5) * 2, 3);
        return [0.16 + taper + tilt * 0.4, 0.84 - taper + tilt * 0.4];
      }
      if (hs.shape === 'nd_dagger') {
        const vLo = 0.24 * Math.pow(1 - u, 1.8) + 0.06 * Math.sin(u * Math.PI) + 0.56 * Math.pow(u, 2.4);
        const vHi = 0.36 + 0.58 * Math.pow(Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5), 0.72) - 0.10 * Math.pow(Math.max(0, u - 0.65) / 0.35, 1.8);
        return [Math.min(vLo, vHi - 0.12), vHi];
      }
      if (hs.shape === 'zn6_hawk') {
        const vLo = 0.12 * Math.pow(1 - u, 1.6) + 0.05 * (1 - Math.sin(u * Math.PI)) + 0.40 * Math.pow(u, 2.5);
        const vHi = u < 0.72
          ? 0.26 + (0.98 - 0.26) * Math.pow(u / 0.72, 0.88)
          : 0.98 - 0.12 * Math.pow((u - 0.72) / 0.28, 1.4);
        return [Math.min(vLo, vHi - 0.14), vHi];
      }
      if (hs.shape === 's2k_spear') {
        const vLo = 0.18 * Math.pow(1 - u, 1.7) + 0.06 + 0.34 * Math.pow(u, 2.3) - 0.06 * Math.sin(u * Math.PI);
        const vHi = 0.32 + 0.64 * Math.pow(Math.sin(u * Math.PI * 0.78), 0.68);
        return [Math.max(0.05, Math.min(vLo, vHi - 0.14)), Math.min(0.98, vHi)];
      }
      if (hs.shape === 'va_hawk') {
        const vLo = 0.12 * Math.pow(1 - u, 1.5) + 0.06 * Math.sin(u * Math.PI) + 0.42 * Math.pow(u, 2.2);
        const vHi = u < 0.70
          ? 0.40 + 0.56 * Math.pow(u / 0.70, 0.82)
          : 0.96 - 0.08 * Math.pow((u - 0.70) / 0.30, 1.3);
        return [Math.min(vLo, vHi - 0.18), vHi];
      }
      if (hs.shape === 'cn7_razor') {
        const pocketDrop = 0.26 * Math.sin(Math.max(0, Math.min(1, (u - 0.10) / 0.68)) * Math.PI);
        const vLo = 0.34 + 0.30 * Math.pow(u, 1.65) - pocketDrop;
        const vHi = 0.78 + 0.18 * Math.pow(u, 0.85);
        return [Math.max(0.08, Math.min(vLo, vHi - 0.16)), Math.min(0.98, vHi)];
      }
      if (hs.shape === 'fd3s_sleek') {
        // Low, razor-sleek FD3S fixed-kit wedge tapering crisply at inner & outer tips
        const vLo = 0.22 * Math.pow(1 - u, 1.7) + 0.08 + 0.26 * Math.pow(u, 2.2);
        const vHi = 0.76 + 0.20 * Math.sin(Math.min(1, u * 1.12) * Math.PI * 0.78);
        return [Math.max(0.06, Math.min(vLo, vHi - 0.22)), Math.min(0.98, vHi)];
      }
      if (hs.shape === 'exige_s3') {
        // Swept Series 3 Lotus almond-blade climbing aggressively toward front fender crest
        const vLo = 0.20 * Math.pow(1 - u, 1.8) + 0.06 + 0.44 * Math.pow(u, 2.1);
        const vHi = u < 0.76
          ? 0.36 + 0.62 * Math.pow(u / 0.76, 0.76)
          : 0.98 - 0.14 * Math.pow((u - 0.76) / 0.24, 1.4);
        return [Math.max(0.05, Math.min(vLo, vHi - 0.18)), Math.min(0.98, vHi)];
      }
      if (hs.shape === 'boss_s197') {
        // Deep-set rectangular 2013 Mustang fascia opening with subtle outer upper brow taper
        const innerCut = 0.08 * Math.pow(Math.max(0, 0.22 - u) / 0.22, 1.6);
        const outerCut = 0.10 * Math.pow(Math.max(0, u - 0.78) / 0.22, 1.6);
        return [0.06 + innerCut * 0.5 + outerCut * 0.4, 0.94 - outerCut];
      }
      if (hs.shape === 'bmw_f90') {
        // BMW F90/F-body: inner kidney-meeting bridge corner widening into sleek angular outer housing
        const vLo = 0.18 * Math.pow(1 - u, 1.8) + 0.08 + 0.16 * Math.pow(u, 2.4);
        const vHi = u < 0.22
          ? 0.74 + (0.88 - 0.74) * (u / 0.22)
          : 0.88 + 0.10 * Math.sin(((u - 0.22) / 0.78) * Math.PI * 0.72);
        return [Math.max(0.06, Math.min(vLo, vHi - 0.24)), Math.min(0.98, vHi)];
      }
      if (hs.shape === 'w177_shark') {
        // Mercedes-AMG W177 shark-nose downward-angled inner beak sweeping into wide sharp outer corner
        const vLo = 0.30 * Math.pow(1 - u, 1.45) + 0.06 + 0.24 * Math.pow(u, 2.5);
        const vHi = u < 0.68
          ? 0.46 + 0.50 * Math.pow(u / 0.68, 0.72)
          : 0.96 - 0.12 * Math.pow((u - 0.68) / 0.32, 1.3);
        return [Math.max(0.05, Math.min(vLo, vHi - 0.18)), Math.min(0.98, vHi)];
      }
      if (hs.shape === 'gt3_oval') {
        // Porsche 992 GT3 RS teardrop oval: sleek narrower inner tip widening into sculpted circular-oval outer bowl
        const du = (u - 0.54) * 2;
        const span = Math.sqrt(Math.max(0.10, 1 - du * du * 0.82));
        const innerPinch = 0.10 * Math.pow(Math.max(0, 0.40 - u) / 0.40, 1.5);
        return [Math.max(0.05, 0.50 - 0.48 * span + innerPinch * 0.4), Math.min(0.97, 0.50 + 0.48 * span - innerPinch * 0.5)];
      }
      if (hs.shape === 'gtr_bolt') {
        // Nissan GT-R R35 inward-tapered spear sweeping smoothly upward toward outer fender crest
        const vLo = 0.16 * Math.pow(1 - u, 1.6) + 0.06 + 0.24 * Math.pow(u, 2.2);
        const vHi = u < 0.78
          ? 0.56 + 0.40 * Math.pow(u / 0.78, 0.80)
          : 0.96 - 0.10 * Math.pow((u - 0.78) / 0.22, 1.4);
        return [Math.max(0.05, Math.min(vLo, vHi - 0.20)), Math.min(0.98, vHi)];
      }
      if (hs.shape === 'huracan_y') {
        // Lamborghini Huracan STO ultra-low angular wedge with flat razor brow & sharp inner dagger beak
        const vLo = 0.22 * Math.pow(1 - u, 1.7) + 0.06 + 0.30 * Math.pow(u, 2.3);
        const vHi = u < 0.24
          ? 0.50 + 0.38 * (u / 0.24)
          : 0.88 + 0.10 * Math.sin(((u - 0.24) / 0.76) * Math.PI * 0.80);
        return [Math.max(0.05, Math.min(vLo, vHi - 0.18)), Math.min(0.98, vHi)];
      }
      if (hs.shape === 'hellcat_cowl') {
        // Challenger SRT Hellcat menacing rectangular scowl cowl with slight inner upper frown drop
        const frown = 0.11 * Math.pow(Math.max(0, 0.42 - u) / 0.42, 1.4);
        const outerR = 0.08 * Math.pow(Math.max(0, u - 0.82) / 0.18, 1.6);
        return [0.08 + outerR * 0.6, 0.94 - frown - outerR * 0.7];
      }
      if (hs.shape === 'oval') {
        const du = (u - 0.5) * 2;
        const span = Math.sqrt(Math.max(0.08, 1 - du * du * 0.84));
        return [0.5 - 0.5 * span, 0.5 + 0.5 * span];
      }
      if (hs.shape === 'wedge') {
        return [0.08 * (1 - u) + 0.16 * u * u, 0.80 + 0.20 * Math.sin(u * Math.PI * 0.72)];
      }
      if (hs.shape === 'cat') {
        return [0.15 * Math.pow(1 - u, 1.5) + 0.10 * u * u, 0.84 + 0.16 * Math.sin(u * Math.PI * 0.85)];
      }
      const edgeR = Math.pow(Math.abs(u - 0.5) * 2, 4) * 0.08;
      return [edgeR, 1 - edgeR];
    };
    const evalHlVBounds = (u) => applyVThickness(evalHlVBoundsRaw(u), hlThickMult);

    // Shared Rear Taillight Geometry Specs (used BOTH for carving -8.2cm rear pockets in bodyGeo AND building 3D optics!)
    const tlSpecMap = {
      gtr:      { full: false, shape: 'oval',   xIn: 0.130, xOut: 0.422, halfH: 0.080, yOff: -0.108 },
      gt3:      { full: true,  shape: 'bar',    xIn: 0.000, xOut: 0.428, halfH: 0.052, yOff: -0.096 },
      huracan:  { full: false, shape: 'blade',  xIn: 0.135, xOut: 0.424, halfH: 0.062, yOff: -0.100 },
      hellcat:  { full: false, shape: 'muscle', xIn: 0.105, xOut: 0.428, halfH: 0.070, yOff: -0.106 },
      boss_v8:  { full: false, shape: 'muscle', xIn: 0.140, xOut: 0.420, halfH: 0.080, yOff: -0.108 },
      m4:       { full: false, shape: 'blade',  xIn: 0.145, xOut: 0.420, halfH: 0.072, yOff: -0.108 },
      a45:      { full: false, shape: 'blade',  xIn: 0.145, xOut: 0.425, halfH: 0.068, yOff: -0.105 },
      rx7:      { full: true,  shape: 'bar',    xIn: 0.000, xOut: 0.420, halfH: 0.066, yOff: -0.106 },
      exige:    { full: false, shape: 'oval',   xIn: 0.155, xOut: 0.415, halfH: 0.068, yOff: -0.098 },
      avante_n: { full: true,  shape: 'hbar',   xIn: 0.000, xOut: 0.425, halfH: 0.072, yOff: -0.108 },
      ioniq6n:  { full: true,  shape: 'bar',    xIn: 0.000, xOut: 0.425, halfH: 0.064, yOff: -0.095 },
      wrx:      { full: false, shape: 'cat',    xIn: 0.155, xOut: 0.415, halfH: 0.072, yOff: -0.108 },
      s2k:      { full: false, shape: 'cat',    xIn: 0.155, xOut: 0.415, halfH: 0.064, yOff: -0.102 },
      gt86:     { full: false, shape: 'blade',  xIn: 0.155, xOut: 0.415, halfH: 0.068, yOff: -0.102 },
      mx5:      { full: false, shape: 'cat',    xIn: 0.155, xOut: 0.412, halfH: 0.066, yOff: -0.102 }
    };
    const ts = tlSpecMap[id] || tlSpecMap.m4;
    const tlWidthMult = Math.max(0.45, Math.min(1.65, typeof style.tlWidth === 'number' && isFinite(style.tlWidth) ? style.tlWidth : 1.0));
    const tlHeightMult = Math.max(0.35, Math.min(1.85, typeof style.tlHeight === 'number' && isFinite(style.tlHeight) ? style.tlHeight : 1.0));
    const tlThickMult = Math.max(0.30, Math.min(1.65, typeof style.tlThickness === 'number' && isFinite(style.tlThickness) ? style.tlThickness : 1.0));
    const tlPosXDelta = Math.max(-0.14, Math.min(0.14, typeof style.tlPosX === 'number' && isFinite(style.tlPosX) ? style.tlPosX : 0.0));
    const tlPosYDelta = Math.max(-0.14, Math.min(0.12, typeof style.tlPosY === 'number' && isFinite(style.tlPosY) ? style.tlPosY : 0.0));

    const isTlDefaultY = Math.abs(tlHeightMult - 1.0) < 0.001 && Math.abs(tlPosYDelta) < 0.001;
    const tlEffHalfH = Math.max(0.018, ts.halfH * tlHeightMult);
    const tlCenterY = isTlDefaultY
      ? Math.max(0.40, Math.min(deckTopY - 0.085, deckTopY + ts.yOff - trunkSlopeDelta * 0.35))
      : Math.max(0.32, Math.min(deckTopY - 0.045, deckTopY + ts.yOff - trunkSlopeDelta * 0.35 + tlPosYDelta));
    const tlYBot = isTlDefaultY
      ? Math.max(0.35, tlCenterY - ts.halfH)
      : Math.max(0.28, tlCenterY - tlEffHalfH);
    const tlYTop = isTlDefaultY
      ? Math.min(deckTopY - 0.025, tlCenterY + ts.halfH)
      : Math.max(tlYBot + 0.028, Math.min(deckTopY - 0.015, tlCenterY + tlEffHalfH));

    let tlXInEff = ts.xIn;
    let tlXOutEff = ts.xOut;
    if (ts.full) {
      if (Math.abs(tlWidthMult - 1.0) >= 0.001) {
        tlXOutEff = Math.max(0.18, Math.min(0.455, ts.xOut * tlWidthMult));
      }
    } else if (Math.abs(tlWidthMult - 1.0) >= 0.001 || Math.abs(tlPosXDelta) >= 0.001) {
      const tlBaseMidX = (ts.xIn + ts.xOut) * 0.5;
      const tlBaseHalfW = (ts.xOut - ts.xIn) * 0.5;
      const tlEffHalfW = Math.max(0.050, tlBaseHalfW * tlWidthMult);
      const tlEffMidX = Math.max(0.03 + tlEffHalfW, Math.min(0.448 - tlEffHalfW, tlBaseMidX + tlPosXDelta));
      tlXInEff = Math.max(0.02, tlEffMidX - tlEffHalfW);
      tlXOutEff = Math.min(0.448, tlEffMidX + tlEffHalfW);
    }

    const evalTlVBoundsRaw = (u) => {
      if (ts.shape === 'oval') {
        const du = (u - 0.5) * 2;
        const span = Math.sqrt(Math.max(0.14, 1 - du * du * 0.72));
        return [0.5 - 0.5 * span, 0.5 + 0.5 * span];
      }
      if (ts.shape === 'bar') {
        const du = Math.abs(u - 0.5) * 2;
        const edge = Math.pow(du, 4) * 0.14;
        return [edge, 1 - edge];
      }
      if (ts.shape === 'hbar') {
        // Slim center bridge flaring taller at outer left/right vertical fangs!
        const du = Math.abs(u - 0.5) * 2; // 0 center .. 1 outer edges
        const flare = Math.max(0, Math.min(1, (du - 0.66) / 0.24));
        const smoothF = flare * flare * (3 - 2 * flare);
        const halfSpan = 0.24 + 0.26 * smoothF;
        return [0.5 - halfSpan, 0.5 + halfSpan];
      }
      if (ts.shape === 'blade') {
        // Tapered inner tip -> wider aggressive outer fender edge
        const vLo = 0.22 * Math.pow(1 - u, 1.4) + 0.06 * u * u;
        const vHi = 0.80 + 0.20 * Math.sin(u * Math.PI * 0.68);
        return [vLo, vHi];
      }
      if (ts.shape === 'cat') {
        const vLo = 0.18 * Math.pow(1 - u, 1.5) + 0.08 * u * u;
        const vHi = 0.84 + 0.16 * Math.sin(u * Math.PI * 0.82);
        return [vLo, vHi];
      }
      const edgeR = Math.pow(Math.abs(u - 0.5) * 2, 4) * 0.08;
      return [edgeR, 1 - edgeR];
    };
    const evalTlVBounds = (u) => applyVThickness(evalTlVBoundsRaw(u), tlThickMult);

    const isWidebodyCar = id === 'gt3' || id === 'exige' || id === 'huracan' || id === 'gtr' || id === 'hellcat';
    const isSportFlareCar = id === 'm4' || id === 'wrx' || id === 'a45';

    // Precompute Front/Rear Axle Z, Wheel Track & Independent Front/Rear Fender Volume Deltas (used by native 2D wheel-arch cutouts + PASS 1 + Section 3 fenders!)
    const frontZ = Math.max(glassFrontZ + 0.32, Math.min(frontNoseZ - 0.54, len * 0.31 + dashToAxleDelta * 0.62));
    const rearZ = -len * 0.31;
    const fenderFrontDelta = Math.max(-0.08, Math.min(0.18, typeof style.fenderFrontWidth === 'number' && isFinite(style.fenderFrontWidth) ? style.fenderFrontWidth : 0.0));
    const fenderRearDelta = Math.max(-0.08, Math.min(0.20, typeof style.fenderRearWidth === 'number' && isFinite(style.fenderRearWidth) ? style.fenderRearWidth : 0.0));
    const wheelRadius = 0.335 * Math.max(0.84, Math.min(1.18, style.wheelScale || 1.0));
    const wheelWidth = 0.27 * Math.max(0.78, Math.min(1.36, style.wheelWidthScale || 1.0));
    const rideHeightDelta = Math.max(-0.09, Math.min(0.12, style.rideHeightDelta || 0.0));
    bodyTilt.position.y = rideHeightDelta;
    const trackOffset = Math.max(-0.08, Math.min(0.18, Number(style.trackOffset) || 0));
    const trackHalf = wid * 0.440 + trackOffset;
    const wheelBaseYRef = wheelRadius - rideHeightDelta;
    const cutCenterY = Math.max(0.28, Math.min(0.42, wheelBaseYRef - 0.006));
    const bodyBevelSize = isExtreme ? 0.052 : 0.044;
    const bodyBevelThick = isExtreme ? 0.064 : 0.052;
    const bodyWheelArches = !isGhost
      ? [
          { z: rearZ, y: cutCenterY, r: wheelRadius + 0.024 + bodyBevelSize * 0.90, maxY: deckTopY - 0.065 },
          { z: frontZ, y: cutCenterY, r: wheelRadius + 0.024 + bodyBevelSize * 0.90, maxY: hoodTopY - 0.065 }
        ]
      : null;

    // High-density extruded body mesh with native 2D wheel-arch cutouts (coplanar crease-free side panels!)
    const bodyGeo = createBeveledProfileGeo(
      lowerProfile,
      wid * (isWidebodyCar ? 0.78 : 0.81),
      bodyBevelSize,
      bodyBevelThick,
      1,
      lowSpec
        ? (isAI
            ? { steps: 12, curveSegments: 18, bevelSegments: 1, subdivideClose: 6, archSegs: 10, splineEndIdx: 5, linearSubdiv: 6, wheelArches: bodyWheelArches }
            : { steps: 20, curveSegments: 30, bevelSegments: 2, subdivideClose: 10, archSegs: 12, splineEndIdx: 5, linearSubdiv: 8, wheelArches: bodyWheelArches })
        : (isAI
            ? { steps: 20, curveSegments: 28, bevelSegments: 2, subdivideClose: 10, splineEndIdx: 5, linearSubdiv: 8, wheelArches: bodyWheelArches }
            : { steps: 36, curveSegments: 54, bevelSegments: 4, subdivideClose: 18, splineEndIdx: 5, linearSubdiv: 10, wheelArches: bodyWheelArches })
    );

    // PASS 1: Sculpted Automotive Plan-View Nose/Tail Taper + Hood Crown + Tiered Flank Volume & Shoulder Lift!
    const noseSweep = (isMuscle ? 0.068 : isMidWedge ? 0.124 : is911 ? 0.116 : 0.100) * noseTaperMult;
    const tailSweep = (isMuscle ? 0.025 : 0.048) * trunkTaperMult;
    const tailWedgeExtra = trunkTaperMult > 1.75
      ? (isMuscle ? 0.068 : isMidWedge ? 0.120 : 0.095) * (trunkTaperMult - 1.75)
      : 0.0;
    const evalTailSweepZ = (xN) => {
      const a = Math.min(1.0, Math.abs(xN));
      return tailSweep * a * a * a + tailWedgeExtra * a * a;
    };
    const rawRearNarrow = trunkTaperMult <= 1.75
      ? (trunkTaperMult - 1.0) * 0.072
      : 0.054 + (trunkTaperMult - 1.75) * 0.105;
    const rearNarrowFrac = Math.max(-0.06, Math.min(0.28, rawRearNarrow));
    const hoodCrown = (isMuscle ? 0.024 : 0.032) * hoodCrownMult;
    const rawNoseNarrow = noseTaperMult <= 1.75
      ? (noseTaperMult - 1.0) * 0.075
      : 0.05625 + (noseTaperMult - 1.75) * 0.105;
    const noseNarrowFrac = Math.max(-0.06, Math.min(0.28, rawNoseNarrow));
    const frontStartZ = Math.min(glassFrontZ, frontNoseZ * 0.22);
    const frontSpanZ = Math.max(0.45, frontNoseZ - frontStartZ);
    const baseBodyFlareF = isWidebodyCar ? 0.018 : isSportFlareCar ? 0.010 : 0.005;
    const baseBodyFlareR = isWidebodyCar ? 0.030 : isSportFlareCar ? 0.016 : 0.008;
    const effBodyFlareF = Math.max(-0.040, baseBodyFlareF + fenderFrontDelta * 0.48);
    const effBodyFlareR = Math.max(-0.040, baseBodyFlareR + fenderRearDelta * 0.54);
    const wheelArchTopRef = cutCenterY + wheelRadius + 0.024;
    const frontShoulderGap = Math.max(0, Math.min(0.095, wheelArchTopRef - hoodTopY));
    const rearShoulderGap = Math.max(0, Math.min(0.065, wheelArchTopRef - deckTopY));
    (() => {
      const pos = bodyGeo.attributes.position;
      const maxXRef = wid * 0.455;
      const smooth01 = (v, e0, e1) => {
        const t = Math.max(0, Math.min(1, (v - e0) / Math.max(1e-5, e1 - e0)));
        return t * t * (3 - 2 * t);
      };
      for (let i = 0; i < pos.count; i++) {
        let vx = pos.getX(i);
        let vy = pos.getY(i);
        let vz = pos.getZ(i);
        const ax = Math.abs(vx);
        const xNorm = Math.min(1.0, ax / maxXRef);
        const x2 = xNorm * xNorm;
        if (vz > frontStartZ) {
          const fFrac = Math.min(1.0, (vz - frontStartZ) / frontSpanZ);
          vz -= noseSweep * Math.pow(fFrac, 1.45) * x2;
          if (Math.abs(noseNarrowFrac) > 0.001) {
            vx *= 1.0 - noseNarrowFrac * Math.pow(fFrac, 1.8);
          }
          if (vy > 0.34) {
            const topW = Math.min(1.0, (vy - 0.34) / 0.20);
            vy += hoodCrown * Math.sin(fFrac * Math.PI) * (1 - x2) * topW;
          }
        } else if (vz < rearTailZ * 0.38) {
          const rStart = -rearTailZ * 0.38;
          const rSpan = Math.max(0.45, -rearTailZ - rStart);
          const rFrac = Math.min(1.0, (-vz - rStart) / rSpan);
          vz += tailSweep * Math.pow(rFrac, 1.60) * x2 * xNorm
              + tailWedgeExtra * Math.pow(rFrac, 1.48) * x2;
          if (Math.abs(rearNarrowFrac) > 0.001) {
            vx *= 1.0 - rearNarrowFrac * Math.pow(rFrac, 1.75);
          }
        }
        // Integrated organic flank/hip swell & gentle wheel-shoulder lift
        if (xNorm > 0.46) {
          const sideW = smooth01(xNorm, 0.46, 1.0);
          const yLoW = smooth01(vy, 0.16, 0.30);
          const yHiW = 1.0 - 0.35 * smooth01(vy, 0.56, 0.80);
          const yW = yLoW * yHiW;
          const sgnX = vx >= 0 ? 1 : -1;
          const df = (vz - frontZ) / 0.56;
          const fBell = Math.exp(-df * df * 1.15) * smooth01(frontNoseZ - vz, 0.02, 0.24);
          vx += sgnX * effBodyFlareF * fBell * sideW * yW;
          const dr = (vz - rearZ) / 0.62;
          const rBell = Math.exp(-dr * dr * 1.10) * smooth01(vz - rearTailZ, 0.02, 0.24);
          vx += sgnX * effBodyFlareR * rBell * sideW * yW;
          if (vy > 0.40) {
            const shTopW = smooth01(vy, 0.40, 0.58) * smooth01(xNorm, 0.50, 0.96);
            if (frontShoulderGap > 0.004) {
              const fLiftBell = Math.exp(-df * df * 1.35) * smooth01(frontNoseZ - vz, 0.08, 0.30);
              vy += frontShoulderGap * 0.50 * fLiftBell * shTopW;
            }
            if (rearShoulderGap > 0.004) {
              const rLiftBell = Math.exp(-dr * dr * 1.35) * smooth01(vz - rearTailZ, 0.08, 0.30);
              vy += rearShoulderGap * 0.32 * rLiftBell * shTopW;
            }
          }
        }
        pos.setXYZ(i, vx, vy, vz);
      }
      pos.needsUpdate = true;
      bodyGeo.computeVertexNormals();
    })();

    // Snapshot UN-RECESSED sculpted front & rear triangles BEFORE carving headlight/taillight pockets
    // -> guarantees flush clear glass lenses, black frit borders & grilles sit 100% seamlessly on the outer body!
    const frontTris = [];
    const rearTris = [];
    const hoodTris = [];
    let rearFasciaMaxX = wid * 0.405;
    (() => {
      const pos = bodyGeo && bodyGeo.attributes && bodyGeo.attributes.position;
      if (!pos) return;
      const idxAttr = bodyGeo.index;
      const triCount = idxAttr ? idxAttr.count / 3 : pos.count / 3;
      const fCutZ = Math.max(glassFrontZ + 0.06, frontNoseZ * (noseTaperMult > 1.75 ? 0.32 : 0.38));
      const rCutZ = rearTailZ * (trunkTaperMult > 1.75 ? 0.58 : 0.72);
      const hCutZ = glassFrontZ - 0.14;
      let maxRearX = 0;
      for (let t = 0; t < triCount; t++) {
        const i0 = idxAttr ? idxAttr.getX(t * 3) : t * 3;
        const i1 = idxAttr ? idxAttr.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = idxAttr ? idxAttr.getX(t * 3 + 2) : t * 3 + 2;
        const x0 = pos.getX(i0), y0 = pos.getY(i0), z0 = pos.getZ(i0);
        const x1 = pos.getX(i1), y1 = pos.getY(i1), z1 = pos.getZ(i1);
        const x2 = pos.getX(i2), y2 = pos.getY(i2), z2 = pos.getZ(i2);
        // Compute triangle face normal so ONLY true forward/rearward fascia triangles enter frontTris/rearTris!
        // (Strictly rejects long side-flank & fender triangles that previously caused stray tubes shooting forward!)
        const e1x = x1 - x0, e1y = y1 - y0, e1z = z1 - z0;
        const e2x = x2 - x0, e2y = y2 - y0, e2z = z2 - z0;
        const nx = e1y * e2z - e1z * e2y;
        const ny = e1z * e2x - e1x * e2z;
        const nz = e1x * e2y - e1y * e2x;
        const nLen = Math.hypot(nx, ny, nz);
        const absNzNorm = nLen > 1e-8 ? Math.abs(nz) / nLen : 0;

        if (z0 >= fCutZ && z1 >= fCutZ && z2 >= fCutZ && absNzNorm > 0.22) {
          frontTris.push(x0, y0, z0, x1, y1, z1, x2, y2, z2);
        }
        if ((z0 >= hCutZ || z1 >= hCutZ || z2 >= hCutZ) && (y0 > 0.32 || y1 > 0.32 || y2 > 0.32)) {
          hoodTris.push(x0, y0, z0, x1, y1, z1, x2, y2, z2);
        }
        if (z0 <= rCutZ && z1 <= rCutZ && z2 <= rCutZ && absNzNorm > 0.28) {
          rearTris.push(x0, y0, z0, x1, y1, z1, x2, y2, z2);
          if (y0 >= tlYBot - 0.02 && y0 <= tlYTop + 0.02) maxRearX = Math.max(maxRearX, Math.abs(x0));
          if (y1 >= tlYBot - 0.02 && y1 <= tlYTop + 0.02) maxRearX = Math.max(maxRearX, Math.abs(x1));
          if (y2 >= tlYBot - 0.02 && y2 <= tlYTop + 0.02) maxRearX = Math.max(maxRearX, Math.abs(x2));
        }
      }
      if (maxRearX > wid * 0.24) {
        rearFasciaMaxX = Math.max(wid * 0.26, maxRearX - 0.024);
      }
    })();
    const tlXOutSafe = Math.min(wid * tlXOutEff, rearFasciaMaxX);

    // Snapshot uncarved outer body flank before wheel-well & cockpit carving so fenders & trim query true flank width
    const uncarvedBodyPos = new Float32Array(bodyGeo.attributes.position.array);
    const sampleUncarvedHalfW = (zCenter, yMin, yMax, zTol = 0.26) => {
      let maxX = 0;
      for (let i = 0; i < uncarvedBodyPos.length; i += 3) {
        const y = uncarvedBodyPos[i + 1];
        const z = uncarvedBodyPos[i + 2];
        if (Math.abs(z - zCenter) <= zTol && y >= yMin && y <= yMax) {
          const ax = Math.abs(uncarvedBodyPos[i]);
          if (ax > maxX) maxX = ax;
        }
      }
      return maxX > 0.12 ? maxX : wid * 0.40;
    };

    // Wheelhouse inner wall reference X (keeps fenders & inner wheelhouse backing disc aligned; 2D cutout above replaces PASS 2 X-push carving)
    const wheelWellWallX = Math.max(0.26, trackHalf - wheelWidth * 0.56 - 0.048);

    // PASS 3: Physically Carve Deep Hollow Cockpit Tub into bodyGeo (skipped for ghost & opaqueLowSpec canopy!)
    if (!isGhost && !opaqueLowSpec && (!isAI || isRoadster)) {
      const pos = bodyGeo.attributes.position;
      const smooth01 = (val, edge0, edge1) => {
        const t = Math.max(0, Math.min(1, (val - edge0) / Math.max(1e-5, edge1 - edge0)));
        return t * t * (3 - 2 * t);
      };
      const preRoofRearZ =
        glassFrontZ +
        (glassRearZ - glassFrontZ) * (is911 ? 0.62 : isSedan ? 0.74 : isMidWedge ? 0.68 : 0.67);
      const carveFrontZ = glassFrontZ - 0.04;
      const carveRearZ = isRoadster ? (is4Seat ? glassRearZ + 0.04 : preRoofRearZ - 0.06) : glassRearZ + 0.06;
      const carveHalfW = wid * (isRoadster ? 0.335 : 0.355);
      const carveFloorY = Math.max(0.28, Math.min(hoodTopY, deckTopY) - 0.34);
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        if (vy <= carveFloorY + 0.06) continue;
        if (vz < carveRearZ - 0.02 || vz > carveFrontZ + 0.02) continue;
        const ax = Math.abs(vx);
        if (ax > carveHalfW + 0.02) continue;
        const mZ =
          smooth01(vz - carveRearZ, 0.0, 0.09) *
          smooth01(carveFrontZ - vz, 0.0, 0.09);
        const mX = smooth01(carveHalfW - ax, 0.0, 0.075);
        const cMask = mZ * mX;
        if (cMask > 0.001) {
          pos.setY(i, vy * (1 - cMask) + carveFloorY * cMask);
        }
      }
      pos.needsUpdate = true;
      bodyGeo.computeVertexNormals();
    }

    const lowerMesh = new THREE.Mesh(bodyGeo, bodyMat);
    lowerMesh.castShadow = !isGhost;
    lowerMesh.receiveShadow = !isGhost;
    bodyTilt.add(lowerMesh);

    // Surface-fitting helpers: query actual extruded mesh coordinates so zero exterior parts float
    const sampleGeoTopY = (geo, zCenter, zTol) => {
      const pos = geo && geo.attributes && geo.attributes.position;
      if (!pos) return hoodTopY;
      let maxY = -Infinity;
      const tol = zTol || 0.16;
      for (let i = 0; i < pos.count; i++) {
        if (Math.abs(pos.getZ(i) - zCenter) <= tol) {
          const y = pos.getY(i);
          if (y > maxY) maxY = y;
        }
      }
      return maxY > -Infinity ? maxY : hoodTopY;
    };
    const sampleGeoHalfW = (geo, zCenter, yMin, yMax) => {
      const pos = geo && geo.attributes && geo.attributes.position;
      if (!pos) return wid * 0.39;
      let maxX = 0;
      for (let i = 0; i < pos.count; i++) {
        const z = pos.getZ(i);
        const y = pos.getY(i);
        if (Math.abs(z - zCenter) <= 0.26 && y >= yMin && y <= yMax) {
          const ax = Math.abs(pos.getX(i));
          if (ax > maxX) maxX = ax;
        }
      }
      return maxX > 0.12 ? maxX : wid * 0.39;
    };

    // Exact downward Y-ray triangle intersection onto UN-RECESSED sculpted hood (`hoodTris`)
    // -> guarantees hood stripes & carbon bonnets hug curved hood crown seamlessly with ZERO "기왓장" clipping!
    const raycastHoodTopY = (px, pz) => {
      let bestY = -Infinity;
      for (let k = 0; k < hoodTris.length; k += 9) {
        const ax = hoodTris[k], ay = hoodTris[k + 1], az = hoodTris[k + 2];
        const bx = hoodTris[k + 3], by = hoodTris[k + 4], bz = hoodTris[k + 5];
        const cx = hoodTris[k + 6], cy = hoodTris[k + 7], cz = hoodTris[k + 8];
        const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        if (Math.abs(det) < 1e-7) continue;
        const w0 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / det;
        if (w0 < -0.005 || w0 > 1.005) continue;
        const w1 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / det;
        if (w1 < -0.005 || w1 > 1.005) continue;
        const w2 = 1 - w0 - w1;
        if (w2 < -0.005 || w2 > 1.005) continue;
        const yHit = w0 * ay + w1 * by + w2 * cy;
        if (yHit > bestY) bestY = yHit;
      }
      return bestY;
    };
    const sampleGeoFrontZ = (geo, yCenter, yTol) => {
      const pos = geo && geo.attributes && geo.attributes.position;
      if (!pos) return halfL - 0.04;
      let maxZ = -Infinity;
      const tol = yTol || 0.09;
      for (let i = 0; i < pos.count; i++) {
        if (Math.abs(pos.getY(i) - yCenter) <= tol) {
          const z = pos.getZ(i);
          if (z > maxZ) maxZ = z;
        }
      }
      return maxZ > -Infinity ? maxZ : halfL - 0.04;
    };
    const sampleGeoRearZ = (geo, yCenter, yTol) => {
      const pos = geo && geo.attributes && geo.attributes.position;
      if (!pos) return rearTailZ + 0.04;
      let minZ = Infinity;
      const tol = yTol || 0.10;
      for (let i = 0; i < pos.count; i++) {
        if (Math.abs(pos.getY(i) - yCenter) <= tol) {
          const z = pos.getZ(i);
          if (z < minZ) minZ = z;
        }
      }
      return minZ < Infinity ? minZ : rearTailZ + 0.04;
    };
    // Exact Z-ray triangle intersection onto UN-RECESSED front surface (frontTris snapshotted before pocket carving)
    const raycastBodyFrontZ = (px, py) => {
      let bestZ = -Infinity;
      for (let k = 0; k < frontTris.length; k += 9) {
        const ax = frontTris[k], ay = frontTris[k + 1], az = frontTris[k + 2];
        const bx = frontTris[k + 3], by = frontTris[k + 4], bz = frontTris[k + 5];
        const cx = frontTris[k + 6], cy = frontTris[k + 7], cz = frontTris[k + 8];
        const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
        if (Math.abs(det) < 1e-7) continue;
        const w0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / det;
        if (w0 < -0.005 || w0 > 1.005) continue;
        const w1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / det;
        if (w1 < -0.005 || w1 > 1.005) continue;
        const w2 = 1 - w0 - w1;
        if (w2 < -0.005 || w2 > 1.005) continue;
        const zHit = w0 * az + w1 * bz + w2 * cz;
        if (zHit > bestZ) bestZ = zHit;
      }
      return bestZ;
    };
    const projectPointOntoFront = (targetX, targetY) => {
      let px = targetX;
      let py = targetY;
      const minValidFrontZ = Math.max(glassFrontZ + 0.06, frontNoseZ * (noseTaperMult > 1.75 ? 0.34 : 0.42));
      for (let attempt = 0; attempt < 14; attempt++) {
        const zh = raycastBodyFrontZ(px, py);
        if (zh > minValidFrontZ) return { x: px, y: py, z: zh };
        px *= 0.955;
        py -= 0.010;
      }
      const fallbackZ = sampleGeoFrontZ(bodyGeo, py, 0.04);
      const maxX = sampleGeoHalfW(bodyGeo, fallbackZ, py - 0.05, py + 0.05);
      return { x: Math.sign(targetX || 1) * Math.min(Math.abs(px), maxX - 0.01), y: py, z: fallbackZ };
    };
    const raycastBodyRearZ = (px, py) => {
      let bestZ = Infinity;
      for (let k = 0; k < rearTris.length; k += 9) {
        const ax = rearTris[k], ay = rearTris[k + 1], az = rearTris[k + 2];
        const bx = rearTris[k + 3], by = rearTris[k + 4], bz = rearTris[k + 5];
        const cx = rearTris[k + 6], cy = rearTris[k + 7], cz = rearTris[k + 8];
        const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
        if (Math.abs(det) < 1e-7) continue;
        const w0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / det;
        if (w0 < -0.005 || w0 > 1.005) continue;
        const w1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / det;
        if (w1 < -0.005 || w1 > 1.005) continue;
        const w2 = 1 - w0 - w1;
        if (w2 < -0.005 || w2 > 1.005) continue;
        const zHit = w0 * az + w1 * bz + w2 * cz;
        if (zHit < bestZ) bestZ = zHit;
      }
      return bestZ;
    };
    const projectPointOntoRear = (targetX, targetY) => {
      let px = targetX;
      let py = targetY;
      const maxValidRearZ = rearTailZ * (trunkTaperMult > 1.75 ? 0.62 : 0.78);
      for (let attempt = 0; attempt < 14; attempt++) {
        const zh = raycastBodyRearZ(px, py);
        if (zh < maxValidRearZ) return { x: px, y: py, z: zh };
        px *= 0.955;
        py = py + (tlCenterY - py) * 0.14;
      }
      const fallbackZ = Math.min(maxValidRearZ, sampleGeoRearZ(bodyGeo, py, 0.05));
      return { x: Math.sign(targetX || 1) * Math.min(Math.abs(px), rearFasciaMaxX), y: py, z: fallbackZ };
    };
    const addStrutBetween = (pA, pB, thickX, thickY, mat) => {
      const dir = new THREE.Vector3().subVectors(pB, pA);
      const dist = dir.length();
      if (dist < 0.01) return null;
      const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickX, thickY, dist), mat);
      mesh.position.copy(mid);
      mesh.lookAt(pB);
      bodyTilt.add(mesh);
      return mesh;
    };
    const amberLightMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.9
        });
    let roofGeoRef = null;
    let cabinGeoRef = null;
    let evalFrontWS = null;
    let evalRearGlass = null;
    let evalSideGlass = null;

    // 2. V25 3D Parametric Lofted Compound-Curve Greenhouse + Detailed 3D Cockpit Interior
    const cabinBaseY = Math.min(hoodTopY, deckTopY) - 0.06;
    const cabinFrontAngleDelta = Math.max(-0.24, Math.min(0.30, typeof style.cabinFrontAngle === 'number' && isFinite(style.cabinFrontAngle) ? style.cabinFrontAngle : 0.0));
    const cabinRearAngleDelta = Math.max(-0.28, Math.min(0.28, typeof style.cabinRearAngle === 'number' && isFinite(style.cabinRearAngle) ? style.cabinRearAngle : 0.0));
    const cabinTumbleDelta = Math.max(-0.18, Math.min(0.18, typeof style.cabinTumble === 'number' && isFinite(style.cabinTumble) ? style.cabinTumble : 0.0));
    const cabinFrontCurveDelta = Math.max(0.0, Math.min(0.16, typeof style.cabinFrontCurve === 'number' && isFinite(style.cabinFrontCurve) ? style.cabinFrontCurve : 0.0));
    const cabinRearCurveDelta = Math.max(0.0, Math.min(0.16, typeof style.cabinRearCurve === 'number' && isFinite(style.cabinRearCurve) ? style.cabinRearCurve : 0.0));
    const cabinRoofSlopeDelta = Math.max(-0.16, Math.min(0.16, typeof style.cabinRoofSlope === 'number' && isFinite(style.cabinRoofSlope) ? style.cabinRoofSlope : 0.0));
    const cPillarLegacyScale = typeof style.cabinCPillar === 'number' && isFinite(style.cabinCPillar) ? style.cabinCPillar : 1.0;
    const cPillarSideScale = Math.max(
      0.25,
      Math.min(2.20, typeof style.cabinCPillarSide === 'number' && isFinite(style.cabinCPillarSide) ? style.cabinCPillarSide : cPillarLegacyScale)
    );
    const cPillarRearScale = Math.max(
      0.25,
      Math.min(2.20, typeof style.cabinCPillarRear === 'number' && isFinite(style.cabinCPillarRear) ? style.cabinCPillarRear : cPillarLegacyScale)
    );
    const cPillarShape = style.cabinCPillarShape === 'straight' ? 'straight' : 'curved';
    const cPillarGloss = style.cabinCPillarGloss === 'on' ? 'on' : 'off';
    const archThickScale = Math.max(
      0.35,
      Math.min(3.0, typeof style.cabinArchThick === 'number' && isFinite(style.cabinArchThick) ? style.cabinArchThick : 1.0)
    );

    const baseRoofFrontFrac = isMidWedge ? 0.36 : is911 ? 0.31 : isSedan ? 0.31 : isHatch ? 0.30 : 0.34;
    const baseRoofRearFrac = is911 ? 0.62 : isHatch ? 0.80 : isSedan ? 0.74 : isMidWedge ? 0.68 : 0.67;
    const rawFrontFrac = (is4Seat ? Math.max(0.26, baseRoofFrontFrac - 0.03) : baseRoofFrontFrac) + cabinFrontAngleDelta * 0.62;
    const rawRearFrac = (isHatch ? Math.min(0.84, baseRoofRearFrac) : is4Seat ? Math.min(0.80, baseRoofRearFrac + 0.05) : Math.max(0.58, baseRoofRearFrac - 0.02)) - cabinRearAngleDelta * 0.62;
    let effRoofFrontFrac = Math.max(0.08, Math.min(0.62, rawFrontFrac));
    let effRoofRearFrac = Math.max(0.38, Math.min(0.94, rawRearFrac));
    if (effRoofRearFrac - effRoofFrontFrac < 0.14) {
      const midF = (effRoofFrontFrac + effRoofRearFrac) * 0.5;
      effRoofFrontFrac = Math.max(0.08, midF - 0.07);
      effRoofRearFrac = Math.min(0.94, effRoofFrontFrac + 0.14);
    }
    const roofFrontZ = glassFrontZ + (glassRearZ - glassFrontZ) * effRoofFrontFrac;
    const roofRearZ = glassFrontZ + (glassRearZ - glassFrontZ) * effRoofRearFrac;
    const roofMidZ = (roofFrontZ + roofRearZ) * 0.5;
    const baseRoofRearY = is911
      ? (is4Seat ? roofPeakY - 0.032 : roofPeakY - 0.052)
      : isMidWedge
        ? roofPeakY - 0.022
        : roofPeakY - 0.013;

    // Parametric surface builder (smooth compound curves with exact averaged normals)
    const buildParametricSurface = (segU, segV, evalFn, flipWinding) => {
      const cols = segU + 1;
      const rows = segV + 1;
      const pos = new Float32Array(cols * rows * 3);
      const uvs = new Float32Array(cols * rows * 2);
      const indices = [];
      let p = 0;
      let q = 0;
      for (let iv = 0; iv <= segV; iv++) {
        const v = iv / segV;
        for (let iu = 0; iu <= segU; iu++) {
          const u = iu / segU;
          const pt = evalFn(u, v);
          pos[p++] = pt.x;
          pos[p++] = pt.y;
          pos[p++] = pt.z;
          uvs[q++] = u;
          uvs[q++] = v;
        }
      }
      for (let iv = 0; iv < segV; iv++) {
        for (let iu = 0; iu < segU; iu++) {
          const a = iv * cols + iu;
          const b = a + 1;
          const c = a + cols;
          const d = c + 1;
          if (flipWinding) {
            indices.push(a, c, b, b, c, d);
          } else {
            indices.push(a, b, c, b, d, c);
          }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const addCurvedTube = (pts, radius, segs, radialSegs, mat, scaleX) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const tGeo = new THREE.TubeGeometry(curve, segs || 16, radius, radialSegs || 8, false);
      const mesh = new THREE.Mesh(tGeo, mat);
      if (scaleX && scaleX !== 1) mesh.scale.x = scaleX;
      mesh.castShadow = !isGhost;
      bodyTilt.add(mesh);
      return mesh;
    };

    // Twist-free centripetal swept automotive molding/pillar trim (flat stamped trim profile + watertight endcaps)
    const buildSweptTrimGeo = (pts, rx, ry, segs, radialSegs, axisMode) => {
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.35);
      const sCount = Math.max(4, segs || 20);
      const rCount = Math.max(5, radialSegs || 8);
      const refHint = axisMode === 'up' ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const altHint = new THREE.Vector3(0, 0, 1);

      const verts = [];
      const uvs = [];
      const indices = [];
      const ringVertCount = rCount + 1;

      for (let i = 0; i <= sCount; i++) {
        const u = i / sCount;
        const center = curve.getPointAt(u);
        const tangent = curve.getTangentAt(u).normalize();
        let ref = Math.abs(tangent.dot(refHint)) > 0.92 ? altHint : refHint;
        const sideDir = ref.clone().addScaledVector(tangent, -tangent.dot(ref)).normalize();
        const outDir = new THREE.Vector3().crossVectors(tangent, sideDir).normalize();

        for (let k = 0; k <= rCount; k++) {
          const v = k / rCount;
          const ang = v * Math.PI * 2;
          const ca = Math.cos(ang) * rx;
          const sa = Math.sin(ang) * ry;
          verts.push(
            center.x + sideDir.x * ca + outDir.x * sa,
            center.y + sideDir.y * ca + outDir.y * sa,
            center.z + sideDir.z * ca + outDir.z * sa
          );
          uvs.push(u, v);
        }
      }

      for (let i = 0; i < sCount; i++) {
        for (let k = 0; k < rCount; k++) {
          const a = i * ringVertCount + k;
          const b = a + 1;
          const c = a + ringVertCount;
          const d = c + 1;
          indices.push(a, b, c, b, d, c);
        }
      }

      // Watertight start & end caps
      const startCenterIdx = verts.length / 3;
      const pStart = curve.getPointAt(0);
      verts.push(pStart.x, pStart.y, pStart.z);
      uvs.push(0, 0.5);
      for (let k = 0; k < rCount; k++) {
        indices.push(startCenterIdx, k + 1, k);
      }

      const endCenterIdx = verts.length / 3;
      const pEnd = curve.getPointAt(1);
      const endRingBase = sCount * ringVertCount;
      verts.push(pEnd.x, pEnd.y, pEnd.z);
      uvs.push(1, 0.5);
      for (let k = 0; k < rCount; k++) {
        indices.push(endCenterIdx, endRingBase + k, endRingBase + k + 1);
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const addSweptTrim = (pts, rx, ry, segs, radialSegs, mat, axisMode) => {
      const geo = buildSweptTrimGeo(pts, rx, ry, segs, radialSegs, axisMode);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = !isGhost;
      bodyTilt.add(mesh);
      return mesh;
    };

    // Precompute shared greenhouse geometry bounds BEFORE placing interior so ZERO interior parts can EVER poke out!
    const roofStyleOpt = style.roofStyle || 'auto';
    const defaultCarbonRoof =
      id === 'gt3' || id === 'm4' || id === 'gt86' || id === 'avante_n' || id === 'rx7';
    const defaultBlackRoof = id === 'ioniq6n';
    const useCarbonRoof =
      roofStyleOpt === 'carbon' || (roofStyleOpt === 'auto' && defaultCarbonRoof);
    const roofColorHex =
      typeof style.roofColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(style.roofColor)
        ? style.roofColor
        : '#141820';
    const isDefaultDarkRoof = roofColorHex.toLowerCase() === '#141820';
    let roofFinalMat;
    if (useCarbonRoof) {
      if (isGhost) {
        roofFinalMat = bodyMat;
      } else if (isDefaultDarkRoof) {
        roofFinalMat = isAI || lowSpecMode ? sharedMats.carbonRoofAIMat : sharedMats.carbonRoofMat;
      } else {
        const carbonTex = sharedMats.carbonRoofMat.map;
        roofFinalMat = (isAI || lowSpecMode)
          ? new THREE.MeshStandardMaterial({
              color: roofColorHex,
              map: carbonTex,
              metalness: 0.28,
              roughness: 0.24,
              envMapIntensity: 1.25
            })
          : new THREE.MeshPhysicalMaterial({
              color: roofColorHex,
              map: carbonTex,
              metalness: 0.26,
              roughness: 0.20,
              clearcoat: 0.92,
              clearcoatRoughness: 0.06,
              envMapIntensity: 1.45
            });
      }
    } else if (roofStyleOpt === 'black' || roofStyleOpt === 'custom' || (roofStyleOpt === 'auto' && defaultBlackRoof)) {
      if (isGhost) {
        roofFinalMat = bodyMat;
      } else if (isDefaultDarkRoof) {
        roofFinalMat = glossBlackMat;
      } else {
        roofFinalMat = (isAI || lowSpecMode)
          ? new THREE.MeshStandardMaterial({
              color: roofColorHex,
              metalness: 0.25,
              roughness: 0.14,
              envMapIntensity: 1.35
            })
          : new THREE.MeshPhysicalMaterial({
              color: roofColorHex,
              metalness: 0.25,
              roughness: 0.12,
              clearcoat: 1.0,
              clearcoatRoughness: 0.04,
              envMapIntensity: 1.55
            });
      }
    } else {
      roofFinalMat = bodyMat;
    }

    const botHalfMid = Math.min(wid * 0.40, sampleGeoHalfW(bodyGeo, roofMidZ, cabinBaseY - 0.02, cabinBaseY + 0.16) - 0.015);
    const botHalfFront = botHalfMid * (isMidWedge ? 0.94 : 0.96);
    const botHalfRear = botHalfMid * (is911 ? 0.94 : isMidWedge ? 0.93 : 0.965);
    const tumbleRatio = Math.max(0.56, Math.min(0.95, (isMidWedge ? 0.74 : is911 ? 0.76 : isHatch ? 0.84 : isSedan ? 0.83 : 0.78) + cabinTumbleDelta));
    const topHalfFront = botHalfFront * tumbleRatio;
    const topHalfMid = botHalfMid * (tumbleRatio + 0.008);
    const topHalfRear = botHalfRear * (is911 ? tumbleRatio - 0.015 : tumbleRatio - 0.004);

    const cowlBow = isMidWedge ? 0.075 : is911 ? 0.068 : 0.058;
    const frontHeaderBow = isMidWedge ? 0.050 : 0.040;
    const rearHeaderBow = is911 ? 0.048 : 0.036;
    const rearDeckBow = is911 ? 0.058 : 0.042;
    const roofCrown = is911 ? 0.036 : isHatch ? 0.026 : isSedan ? 0.028 : 0.032;
    const hasDoubleBubble = id === 'm4' || id === 'gt3' || id === 'rx7' || id === 'exige' || id === 'huracan';
    const tumbleBulge = isSedan || isHatch ? 0.010 : 0.014;

    const aBaseY = sampleGeoTopY(bodyGeo, glassFrontZ, 0.18) - 0.028;
    const midBeltY = sampleGeoTopY(bodyGeo, roofMidZ, 0.22) - 0.022;
    const cBaseY = sampleGeoTopY(bodyGeo, glassRearZ, 0.20) - 0.028;
    const roofFrontY = Math.max(
      aBaseY + 0.11,
      roofPeakY - 0.008 + (cabinRoofSlopeDelta > 0 ? cabinRoofSlopeDelta * 0.28 : cabinRoofSlopeDelta * 0.72)
    );
    const roofRearY = Math.max(
      cBaseY + 0.09,
      baseRoofRearY - (cabinRoofSlopeDelta > 0 ? cabinRoofSlopeDelta * 0.72 : cabinRoofSlopeDelta * 0.28)
    );
    const roofMidY = Math.max(Math.max(roofFrontY, roofRearY) + 0.012, roofPeakY + 0.022);
    const qBez = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;

    // C1 tangent-continuous quadratic Bezier corner fillets at A-pillar<->Roof and C-pillar<->Roof intersections
    const kF = Math.max(0, Math.min(1, cabinFrontCurveDelta / 0.14));
    const kR = Math.max(0, Math.min(1, cabinRearCurveDelta / 0.14));
    const filletF = 0.56 * kF;
    const filletR = 0.56 * kR;
    const roofMidRailY = 0.25 * roofRearY + 0.50 * (roofMidY + 0.010) + 0.25 * roofFrontY;
    const qAZ = roofFrontZ + (glassFrontZ - roofFrontZ) * filletF;
    const qAY = roofFrontY + (aBaseY - roofFrontY) * filletF;
    const qRfZ = roofFrontZ + (roofMidZ - roofFrontZ) * filletF;
    const qRfY = roofFrontY + (roofMidRailY - roofFrontY) * filletF;
    const qCZ = roofRearZ + (glassRearZ - roofRearZ) * filletR;
    const qCY = roofRearY + (cBaseY - roofRearY) * filletR;
    const qRrZ = roofRearZ + (roofMidZ - roofRearZ) * filletR;
    const qRrY = roofRearY + (roofMidRailY - roofRearY) * filletR;

    const evalRoofProfileZY = (v) => {
      if (v >= 0.5) {
        const t = (v - 0.5) * 2;
        if (filletF <= 1e-4) {
          return {
            z: roofRearZ + (roofFrontZ - roofRearZ) * v,
            y: qBez(roofRearY, roofMidY + 0.010, roofFrontY, v)
          };
        }
        if (t <= 1 - filletF) {
          const s = t / (1 - filletF);
          return {
            z: roofMidZ + (qRfZ - roofMidZ) * s,
            y: roofMidRailY + (qRfY - roofMidRailY) * s
          };
        }
        const s = 1 - 0.5 * (t - (1 - filletF)) / filletF;
        return {
          z: qBez(qAZ, roofFrontZ, qRfZ, s),
          y: qBez(qAY, roofFrontY, qRfY, s)
        };
      }
      const t = 1 - v * 2;
      if (filletR <= 1e-4) {
        return {
          z: roofRearZ + (roofFrontZ - roofRearZ) * v,
          y: qBez(roofRearY, roofMidY + 0.010, roofFrontY, v)
        };
      }
      if (t <= 1 - filletR) {
        const s = t / (1 - filletR);
        return {
          z: roofMidZ + (qRrZ - roofMidZ) * s,
          y: roofMidRailY + (qRrY - roofMidRailY) * s
        };
      }
      const s = 1 - 0.5 * (t - (1 - filletR)) / filletR;
      return {
        z: qBez(qCZ, roofRearZ, qRrZ, s),
        y: qBez(qCY, roofRearY, qRrY, s)
      };
    };

    const evalFrontProfileZY = (v) => {
      if (filletF <= 1e-4) {
        return {
          z: glassFrontZ + (roofFrontZ - glassFrontZ) * v,
          y: aBaseY + (roofFrontY - aBaseY) * v
        };
      }
      if (v <= 1 - filletF) {
        const s = v / (1 - filletF);
        return {
          z: glassFrontZ + (qAZ - glassFrontZ) * s,
          y: aBaseY + (qAY - aBaseY) * s
        };
      }
      const s = 0.5 * (v - (1 - filletF)) / filletF;
      return {
        z: qBez(qAZ, roofFrontZ, qRfZ, s),
        y: qBez(qAY, roofFrontY, qRfY, s)
      };
    };

    const evalRearProfileZY = (v) => {
      if (filletR <= 1e-4) {
        return {
          z: glassRearZ + (roofRearZ - glassRearZ) * v,
          y: cBaseY + (roofRearY - cBaseY) * v
        };
      }
      if (v <= 1 - filletR) {
        const s = v / (1 - filletR);
        return {
          z: glassRearZ + (qCZ - glassRearZ) * s,
          y: cBaseY + (qCY - cBaseY) * s
        };
      }
      const s = 0.5 * (v - (1 - filletR)) / filletR;
      return {
        z: qBez(qCZ, roofRearZ, qRrZ, s),
        y: qBez(qCY, roofRearY, qRrY, s)
      };
    };

    const evalRoofRail = (v, side) => {
      const wTop = qBez(topHalfRear, topHalfMid, topHalfFront, v);
      const rp = evalRoofProfileZY(v);
      return new THREE.Vector3(side * wTop, rp.y, rp.z);
    };
    const evalRoofSurface = (u, v, yOffset) => {
      const s = u * 2 - 1;
      const s2 = s * s;
      const wTop = qBez(topHalfRear, topHalfMid, topHalfFront, v);
      const rp = evalRoofProfileZY(v);
      const bowZ = (1 - s2) * (frontHeaderBow * v - rearHeaderBow * (1 - v));
      const z = rp.z + bowZ;
      const yEdge = rp.y;
      const archFactor = 0.72 + 0.28 * Math.sin(v * Math.PI);
      const bubbleDip = hasDoubleBubble ? -0.010 * Math.exp(-s2 * 12) * Math.sin(v * Math.PI) : 0;
      const y = yEdge + (roofCrown * (1 - s2) * archFactor) + bubbleDip + (yOffset || 0);
      return new THREE.Vector3(s * wTop, y, z);
    };
    const evalBeltline = (s, side) => {
      const wBot = qBez(botHalfRear, botHalfMid * 1.006, botHalfFront, s);
      const z = glassRearZ + (glassFrontZ - glassRearZ) * s;
      const y = qBez(cBaseY, midBeltY, aBaseY, s);
      return new THREE.Vector3(side * wBot, y, z);
    };

    // Detailed Low-Slung 3D Interior Cockpit (Lined Hollow Tub + Curved Dash + Sculpted Bucket Seats — ZERO protrusion!)
    const roadsterHoopBaseY = Math.max(cabinBaseY + 0.04, Math.min(cabinBaseY + 0.21, roofPeakY - 0.16));
    const roadsterHoopR = Math.max(0.065, Math.min(0.125, Math.max(0.08, roofPeakY - roadsterHoopBaseY) * 0.52));
    const roadsterHoopTopY = roadsterHoopBaseY + roadsterHoopR;

    if (!isGhost && !opaqueLowSpec && (!isAI || isRoadster)) {
      const intDarkMat = new THREE.MeshStandardMaterial({ color: 0x0d1017, roughness: 0.88, metalness: 0.08 });
      const intLeatherMat = new THREE.MeshStandardMaterial({ color: 0x171b24, roughness: 0.62, metalness: 0.18 });
      const intTrimMat = new THREE.MeshStandardMaterial({ color: 0x222938, roughness: 0.48, metalness: 0.36 });
      const seatAccentCol =
        id === 'm4' ? 0x2563eb :
        id === 'gt3' || id === 'huracan' || id === 'exige' ? 0xeab308 :
        id === 'wrx' ? 0x84cc16 :
        0xdc2626;
      const seatAccentMat = new THREE.MeshStandardMaterial({ color: seatAccentCol, roughness: 0.42, metalness: 0.28 });
      const gaugeScreenMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: id === 'm4' || id === 'avante_n' ? 0x38bdf8 : 0xf97316,
        emissiveIntensity: 0.95,
        roughness: 0.18
      });
      const dialRingMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 });

      // Deep hollow cockpit tub lining (completely masks the carved pocket walls with dark interior trim!)
      const tubFrontZ = glassFrontZ - 0.04;
      const tubRearZ = isRoadster ? (is4Seat ? glassRearZ + 0.04 : roofRearZ - 0.06) : glassRearZ + 0.07;
      const tubHalfW = wid * (isRoadster ? 0.325 : 0.345);
      const floorY = Math.max(0.30, Math.min(hoodTopY, deckTopY) - 0.31);
      const wallTopY = Math.min(aBaseY, cBaseY) + 0.015;
      const wallH = Math.max(0.18, wallTopY - floorY);
      const tubLen = Math.max(0.70, tubFrontZ - tubRearZ);
      const tubMidZ = (tubFrontZ + tubRearZ) * 0.5;

      // 1) Dark Carpet Floor + Center Transmission Tunnel + Front/Rear Bulkhead Liners
      const floorCarpet = new THREE.Mesh(new THREE.BoxGeometry(tubHalfW * 2.02, 0.04, tubLen + 0.06), intDarkMat);
      floorCarpet.position.set(0, floorY, tubMidZ);
      const centerTunnel = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.17, tubLen * 0.92), intLeatherMat);
      centerTunnel.position.set(0, floorY + 0.095, tubMidZ + 0.02);
      const tunnelTopTrim = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.024, tubLen * 0.86), intTrimMat);
      tunnelTopTrim.position.set(0, floorY + 0.185, tubMidZ + 0.02);
      const frontBulkhead = new THREE.Mesh(new THREE.BoxGeometry(tubHalfW * 2.02, wallH, 0.05), intDarkMat);
      frontBulkhead.position.set(0, floorY + wallH * 0.5, tubFrontZ + 0.01);
      const rearBulkhead = new THREE.Mesh(new THREE.BoxGeometry(tubHalfW * 2.02, wallH, 0.05), intDarkMat);
      rearBulkhead.position.set(0, floorY + wallH * 0.5, tubRearZ - 0.01);
      bodyTilt.add(floorCarpet, centerTunnel, tunnelTopTrim, frontBulkhead, rearBulkhead);

      const dashZ = tubFrontZ - 0.16;
      // 2) Left & Right Sculpted Interior Door Cards + Dashboard + Steering Wheel (skipped on AI cars)
      if (!isAI) {
      [-1, 1].forEach((side) => {
        const doorCard = new THREE.Mesh(new THREE.BoxGeometry(0.05, wallH, tubLen + 0.04), intDarkMat);
        doorCard.position.set(side * (tubHalfW - 0.01), floorY + wallH * 0.5, tubMidZ);
        const upperSill = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.05, tubLen), intLeatherMat);
        upperSill.position.set(side * (tubHalfW - 0.015), wallTopY - 0.02, tubMidZ);
        const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.042, tubLen * 0.58), intTrimMat);
        armrest.position.set(side * (tubHalfW - 0.038), floorY + wallH * 0.55, tubMidZ + 0.02);
        const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.11), dialRingMat);
        doorHandle.position.set(side * (tubHalfW - 0.042), floorY + wallH * 0.72, tubMidZ + 0.14);
        bodyTilt.add(doorCard, upperSill, armrest, doorHandle);
      });

      // 3) Contoured Curved Dashboard + Rounded Gauge Binnacle + Dual Illuminated Dials + Center Stack + Shifter & Handbrake
      const dashY = Math.min(wallTopY - 0.05, floorY + wallH * 0.80);
      const dashW = tubHalfW * 1.92;
      const driverX = Math.min(0.22, tubHalfW * 0.52);

      // Curved dashboard upper cowl pad following windshield bow
      const dashGeo = buildParametricSurface(
        14,
        4,
        (u, v) => {
          const s = u * 2 - 1;
          const x = s * (dashW * 0.5);
          const zBow = 0.055 * (1 - s * s);
          const z = (dashZ - 0.11) + v * 0.25 + zBow;
          const yCrown = 0.018 * Math.sin(v * Math.PI) * (1 - 0.35 * s * s);
          const y = dashY + 0.045 + yCrown - (1 - v) * 0.022;
          return new THREE.Vector3(x, y, z);
        },
        true
      );
      bodyTilt.add(new THREE.Mesh(dashGeo, intLeatherMat));

      const dashCore = new THREE.Mesh(new THREE.BoxGeometry(dashW * 0.98, 0.14, 0.22), intDarkMat);
      dashCore.position.set(0, dashY - 0.02, dashZ);

      // Rounded instrument binnacle hood + dual circular analog/digital gauge rings
      const binGeo = new THREE.CylinderGeometry(0.115, 0.125, 0.19, 14, 1, false, 0, Math.PI);
      binGeo.rotateZ(Math.PI * 0.5);
      binGeo.rotateY(Math.PI * 0.5);
      const binnacle = new THREE.Mesh(binGeo, intLeatherMat);
      binnacle.scale.set(1.22, 0.62, 1.0);
      binnacle.position.set(driverX, dashY + 0.048, dashZ - 0.01);

      const dialFace = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.068, 0.016), intDarkMat);
      dialFace.position.set(driverX, dashY + 0.068, dashZ - 0.102);
      [-0.055, 0.055].forEach((dx) => {
        const dRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.004, 6, 16), dialRingMat);
        dRing.position.set(driverX + dx, dashY + 0.068, dashZ - 0.111);
        const dGlow = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), gaugeScreenMat);
        dGlow.rotation.y = Math.PI;
        dGlow.position.set(driverX + dx, dashY + 0.068, dashZ - 0.112);
        bodyTilt.add(dRing, dGlow);
      });

      // Angled Center Stack + Infotainment Display + Shifter Boot/Knob + Handbrake
      const cStack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.14), intTrimMat);
      cStack.position.set(0, dashY - 0.01, dashZ - 0.06);
      cStack.rotation.x = 0.28;
      const centerDisp = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.078, 0.016), gaugeScreenMat);
      centerDisp.position.set(0, dashY + 0.055, dashZ - 0.108);
      centerDisp.rotation.x = 0.20;
      const shiftBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.044, 0.055, 10), intDarkMat);
      shiftBoot.position.set(0, floorY + 0.21, dashZ - 0.22);
      const shiftStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.010, 0.08, 8), dialRingMat);
      shiftStalk.position.set(0, floorY + 0.26, dashZ - 0.22);
      const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.020, 10, 8), intTrimMat);
      shiftKnob.position.set(0, floorY + 0.30, dashZ - 0.22);
      const hbLever = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.15, 8), intLeatherMat);
      hbLever.rotation.x = 1.25;
      hbLever.position.set(-0.055, floorY + 0.22, dashZ - 0.36);
      bodyTilt.add(dashCore, binnacle, dialFace, cStack, centerDisp, shiftBoot, shiftStalk, shiftKnob, hbLever);

      // 4) Sport 3-Spoke Steering Wheel (cleanly positioned in front of driver gauge binnacle)
      const swGroup = new THREE.Group();
      swGroup.position.set(driverX, dashY + 0.055, dashZ - 0.21);
      swGroup.rotation.x = 0.34;
      const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.015, 10, 24), intLeatherMat);
      const swMark = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.022, 0.032), seatAccentMat);
      swMark.position.set(0, 0.105, 0);
      const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.032, 0.032, 12), intTrimMat);
      swHub.rotation.x = Math.PI * 0.5;
      const swSpokeH = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.020, 0.014), dialRingMat);
      const swSpokeV = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.092, 0.014), dialRingMat);
      swSpokeV.position.set(0, -0.050, 0);
      const swCol = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.16, 8), intDarkMat);
      swCol.rotation.x = Math.PI * 0.5;
      swCol.position.set(0, 0, 0.08);
      swGroup.add(swRim, swMark, swHub, swSpokeH, swSpokeV, swCol);
      bodyTilt.add(swGroup);

      }

      // 5) V26.9 Authentic 2-Seater / 4-Seater Sculpted Interior Seating (ZERO roof/glass protrusion!)
      let frontSeatZ;
      let rearSeatZ = null;
      if (is4Seat) {
        // 4-Seater (2+2 / Sedan): Front seats positioned cleanly behind steering wheel, 2nd-row rear sport seats behind!
        frontSeatZ = Math.min(dashZ - 0.30, roofRearZ + (roofFrontZ - roofRearZ) * 0.72);
        rearSeatZ = Math.max(tubRearZ + 0.21, roofRearZ + (roofFrontZ - roofRearZ) * 0.12);
        if (frontSeatZ - rearSeatZ < 0.42) {
          const midS = (frontSeatZ + rearSeatZ) * 0.5;
          frontSeatZ = Math.min(dashZ - 0.27, midS + 0.21);
          rearSeatZ = Math.max(tubRearZ + 0.18, frontSeatZ - 0.42);
        }
      } else {
        frontSeatZ = isRoadster ? roofRearZ + 0.19 : roofRearZ + (roofFrontZ - roofRearZ) * 0.44;
      }

      const vAtFront = Math.max(0.08, Math.min(0.92, (frontSeatZ - roofRearZ) / Math.max(0.08, roofFrontZ - roofRearZ)));
      const wTopAtFront = qBez(topHalfRear, topHalfMid * 1.03, topHalfFront, vAtFront);
      const seatX = isRoadster ? Math.min(0.215, tubHalfW * 0.58) : Math.min(0.215, wTopAtFront * 0.40);

      let maxFrontSeatTopY;
      if (isRoadster && !opaqueLowSpec) {
        maxFrontSeatTopY = roadsterHoopTopY - 0.050;
      } else {
        const uSeat = 0.5 + Math.min(0.42, seatX / Math.max(0.25, wTopAtFront * 2));
        const roofInnerAtSeat = evalRoofSurface(uSeat, vAtFront, -0.020).y;
        maxFrontSeatTopY = roofInnerAtSeat - 0.085;
      }

      const rawSeatRoom = maxFrontSeatTopY - (floorY + 0.04);
      const seatBaseY = rawSeatRoom < 0.30 ? Math.max(0.24, maxFrontSeatTopY - 0.30) : (floorY + 0.04);
      const totalSeatH = Math.max(0.18, Math.min(0.56, maxFrontSeatTopY - seatBaseY));
      const seatProfile = [
        [0.24, 0.01],
        [0.26, 0.09],
        [0.08, 0.08],
        [-0.02, 0.12],
        [-0.08, totalSeatH * 0.58],
        [-0.12, totalSeatH * 0.94],
        [-0.15, totalSeatH],
        [-0.19, totalSeatH * 0.92],
        [-0.15, totalSeatH * 0.46],
        [-0.08, 0.04],
        [0.04, 0.00]
      ];
      const seatShellGeo = createBeveledProfileGeo(seatProfile, 0.25, 0.022, 0.026, 1, { curveSegments: 10, bevelSegments: 2 });
      const bolsterCylGeo = new THREE.CylinderGeometry(0.032, 0.038, totalSeatH * 0.72, 10);
      const thighCylGeo = new THREE.CylinderGeometry(0.030, 0.032, 0.27, 10);
      thighCylGeo.rotateX(Math.PI * 0.5);

      [-seatX, seatX].forEach((sx) => {
        const seatGrp = new THREE.Group();
        seatGrp.position.set(sx, seatBaseY, frontSeatZ);

        const shell = new THREE.Mesh(seatShellGeo, intLeatherMat);
        seatGrp.add(shell);

        [-0.132, 0.132].forEach((bx) => {
          const sideBol = new THREE.Mesh(bolsterCylGeo, intTrimMat);
          sideBol.position.set(bx, totalSeatH * 0.44, -0.055);
          sideBol.rotation.x = -0.22;
          const thighBol = new THREE.Mesh(thighCylGeo, intTrimMat);
          thighBol.position.set(bx, 0.075, 0.11);
          thighBol.rotation.x = -0.10;
          seatGrp.add(sideBol, thighBol);
        });

        const harnessSlot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.075), seatAccentMat);
        harnessSlot.position.set(0, totalSeatH * 0.78, -0.118);
        const cushionPad = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.032, 0.24), intDarkMat);
        cushionPad.position.set(0, 0.095, 0.11);
        seatGrp.add(harnessSlot, cushionPad);

        bodyTilt.add(seatGrp);
      });

      let rearShelfYRef = seatBaseY + totalSeatH * 0.52;
      let rearShelfFrontZ = frontSeatZ - 0.22;

      if (is4Seat && rearSeatZ !== null) {
        // 2nd-Row Sculpted Rear Sport Seats (2+2 / Sedan Bench + Dual Bolstered Backrests + Headrests, roof-clamped!)
        const vAtRear = Math.max(0.02, Math.min(0.85, (rearSeatZ - roofRearZ) / Math.max(0.08, roofFrontZ - roofRearZ)));
        const wTopAtRear = qBez(topHalfRear, topHalfMid * 1.03, topHalfFront, vAtRear);
        const rearSeatX = isRoadster ? Math.min(0.205, tubHalfW * 0.56) : Math.min(0.205, wTopAtRear * 0.39);

        let rearCeilY;
        if (isRoadster && !opaqueLowSpec) {
          rearCeilY = roadsterHoopTopY - 0.010;
        } else {
          const uRear = 0.5 + Math.min(0.40, rearSeatX / Math.max(0.25, wTopAtRear * 2));
          if (rearSeatZ < roofRearZ) {
            const fracG = Math.max(0, Math.min(1, (rearSeatZ - glassRearZ) / Math.max(0.08, roofRearZ - glassRearZ)));
            const roofRearEdgeY = evalRoofSurface(uRear, 0.0, -0.020).y;
            rearCeilY = cBaseY + (roofRearEdgeY - cBaseY) * fracG;
          } else {
            rearCeilY = evalRoofSurface(uRear, vAtRear, -0.020).y;
          }
        }
        const maxRearTopY = rearCeilY - 0.085;
        const rawRearRoom = maxRearTopY - (floorY + 0.04);
        const rearBaseY = rawRearRoom < 0.26 ? Math.max(0.24, maxRearTopY - 0.26) : (floorY + 0.04);
        const rearSeatH = Math.max(0.16, Math.min(0.48, maxRearTopY - rearBaseY));
        rearShelfYRef = rearBaseY + rearSeatH * 0.64;
        rearShelfFrontZ = rearSeatZ - 0.14;

        const benchW = Math.min(tubHalfW * 1.88, rearSeatX * 2 + 0.29);
        const rearBenchBase = new THREE.Mesh(new THREE.BoxGeometry(benchW, 0.095, 0.30), intLeatherMat);
        rearBenchBase.position.set(0, rearBaseY + 0.048, rearSeatZ + 0.04);
        const rearCenterPad = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.22), intTrimMat);
        rearCenterPad.position.set(0, rearBaseY + 0.13, rearSeatZ - 0.03);
        bodyTilt.add(rearBenchBase, rearCenterPad);

        const rearProfile = [
          [0.18, 0.01],
          [0.20, 0.08],
          [0.05, 0.08],
          [-0.02, 0.12],
          [-0.07, rearSeatH * 0.62],
          [-0.10, rearSeatH * 0.94],
          [-0.13, rearSeatH],
          [-0.16, rearSeatH * 0.90],
          [-0.13, rearSeatH * 0.44],
          [-0.07, 0.04],
          [0.03, 0.00]
        ];
        const rearShellGeo = createBeveledProfileGeo(rearProfile, 0.24, 0.020, 0.024, 1, { curveSegments: 8, bevelSegments: 2 });
        const rearBolGeo = new THREE.CylinderGeometry(0.028, 0.034, rearSeatH * 0.68, 8);

        [-rearSeatX, rearSeatX].forEach((rx) => {
          const rGrp = new THREE.Group();
          rGrp.position.set(rx, rearBaseY, rearSeatZ);
          rGrp.add(new THREE.Mesh(rearShellGeo, intLeatherMat));
          [-0.125, 0.125].forEach((bx) => {
            const rb = new THREE.Mesh(rearBolGeo, intTrimMat);
            rb.position.set(bx, rearSeatH * 0.42, -0.048);
            rb.rotation.x = -0.20;
            rGrp.add(rb);
          });
          const rStripe = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.024, 0.066), seatAccentMat);
          rStripe.position.set(0, rearSeatH * 0.78, -0.098);
          const rCush = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.028, 0.20), intDarkMat);
          rCush.position.set(0, 0.090, 0.06);
          rGrp.add(rStripe, rCush);
          bodyTilt.add(rGrp);
        });
      } else if (!isRoadster) {
        // 6) 2-Seater Track Clubsport Half-Rollcage (shown automatically on all closed 2-seater builds!)
        const cageMat = new THREE.MeshStandardMaterial({ color: seatAccentCol, metalness: 0.62, roughness: 0.28 });
        const vCage = 0.14;
        const pLTop = evalRoofSurface(0.12, vCage, -0.055);
        const pMidC = evalRoofSurface(0.50, vCage, -0.055);
        const pRTop = evalRoofSurface(0.88, vCage, -0.055);
        const pLBot = new THREE.Vector3(pLTop.x * 1.02, floorY + 0.04, pLTop.z);
        const pRBot = new THREE.Vector3(pRTop.x * 1.02, floorY + 0.04, pRTop.z);
        addCurvedTube([pLBot, pLTop, pMidC, pRTop, pRBot], 0.017, 18, 6, cageMat);

        const cageBackZ = Math.max(tubRearZ + 0.12, pLTop.z - 0.34);
        const backHalfW = Math.abs(pLTop.x) * 0.84;
        addCurvedTube(
          [
            new THREE.Vector3(pLTop.x * 0.90, pLTop.y - 0.02, pLTop.z),
            new THREE.Vector3(backHalfW, floorY + 0.06, cageBackZ)
          ],
          0.014,
          6,
          6,
          cageMat
        );
        addCurvedTube(
          [
            new THREE.Vector3(pRTop.x * 0.90, pRTop.y - 0.02, pRTop.z),
            new THREE.Vector3(-backHalfW, floorY + 0.06, cageBackZ)
          ],
          0.014,
          6,
          6,
          cageMat
        );
      }

      if (!isRoadster && !isAI) {
        const shelfRearZ = Math.min(rearShelfFrontZ, glassRearZ + 0.03);
        const shelfLen = rearShelfFrontZ - shelfRearZ;
        if (shelfLen > 0.12) {
          const shelfTopY = Math.min(cBaseY - 0.025, Math.max(floorY + 0.24, rearShelfYRef));
          const shelfW = tubHalfW * 1.94;
          const parcelDeck = new THREE.Mesh(
            new THREE.BoxGeometry(shelfW, 0.045, shelfLen + 0.04),
            intDarkMat
          );
          parcelDeck.position.set(0, shelfTopY - 0.022, (rearShelfFrontZ + shelfRearZ) * 0.5);
          const shelfWallH = Math.max(0.10, shelfTopY - floorY);
          const parcelSkirt = new THREE.Mesh(
            new THREE.BoxGeometry(shelfW, shelfWallH, 0.04),
            intDarkMat
          );
          parcelSkirt.position.set(0, floorY + shelfWallH * 0.5, rearShelfFrontZ);
          bodyTilt.add(parcelDeck, parcelSkirt);
        }
      }
    }

    if (isRoadster && !opaqueLowSpec) {
      // V25.2 Seamless Continuous U-Shaped Roadster Windshield Surround + Sculpted Coaming + Low Roll Hoops
      const wsBaseY = sampleGeoTopY(bodyGeo, glassFrontZ, 0.16) - 0.03;
      const wsTopY = Math.max(
        wsBaseY + 0.14,
        roofPeakY - 0.015 + (cabinRoofSlopeDelta > 0 ? cabinRoofSlopeDelta * 0.28 : cabinRoofSlopeDelta * 0.72)
      );
      const wsTopZ = roofFrontZ + 0.04;
      const wsFrameMat = id === 'mx5' ? bodyMat : carbonMat;
      const wsBotHalfW = wid * 0.352;
      const wsTopHalfW = wid * Math.max(0.24, Math.min(0.36, 0.312 + cabinTumbleDelta * 0.28));
      const rdCowlBow = 0.058;
      const rdHeaderBow = 0.042;

      const evalRoadsterWS = (u, v) => {
        const s = u * 2 - 1;
        const s2 = s * s;
        const hw = wsBotHalfW + (wsTopHalfW - wsBotHalfW) * v + 0.005 * Math.sin(v * Math.PI);
        const zBot = glassFrontZ + rdCowlBow * (1 - s2);
        const zTop = wsTopZ + headerBowSafe(rdHeaderBow) * (1 - s2);
        const yBot = wsBaseY + 0.008 * (1 - s2);
        const yTop = wsTopY + 0.015 * (1 - s2);
        const bulge = 0.016 * Math.sin(v * Math.PI) * (1 - 0.35 * s2);
        return new THREE.Vector3(
          s * hw,
          yBot + (yTop - yBot) * v + bulge * 0.45,
          zBot + (zTop - zBot) * v + bulge
        );
      };
      function headerBowSafe(val) { return val; }

      const wsGeo = buildParametricSurface(isGhost ? 12 : 20, isGhost ? 8 : 12, evalRoadsterWS, false);
      const wsMesh = new THREE.Mesh(wsGeo, glassMat);
      wsMesh.renderOrder = 4;
      bodyTilt.add(wsMesh);

      if (!isGhost) {
        // ONE SINGLE CONTINUOUS U-SHAPED WINDSHIELD ARCH (buried into cowl at both ends -> ZERO gaps or S-kinks!)
        const uArchPts = [];
        const rdP0 = evalRoadsterWS(0.0, 0.0);
        const rdP1 = evalRoadsterWS(0.0, 0.16);
        uArchPts.push(rdP0.clone().addScaledVector(rdP1.clone().sub(rdP0), -0.35));
        for (let i = 0; i <= 5; i++) uArchPts.push(evalRoadsterWS(0.0, (i / 5) * 0.94));
        uArchPts.push(evalRoadsterWS(0.025, 0.992));
        for (let i = 1; i <= 9; i++) uArchPts.push(evalRoadsterWS(0.06 + (i / 10) * 0.88, 1.0));
        uArchPts.push(evalRoadsterWS(0.975, 0.992));
        for (let i = 5; i >= 0; i--) uArchPts.push(evalRoadsterWS(1.0, (i / 5) * 0.94));
        const rdR0 = evalRoadsterWS(1.0, 0.0);
        const rdR1 = evalRoadsterWS(1.0, 0.16);
        uArchPts.push(rdR0.clone().addScaledVector(rdR1.clone().sub(rdR0), -0.35));
        addSweptTrim(uArchPts, 0.024, 0.018, 44, 8, wsFrameMat, 'lateral');

        const mirPt = evalRoadsterWS(0.5, 0.90);
        const mirHdr = evalRoadsterWS(0.5, 1.0);
        const rMir = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.036, 0.024), carbonMat);
        rMir.position.set(0, mirPt.y - 0.03, mirPt.z - 0.04);
        bodyTilt.add(rMir);
        addSweptTrim(
          [
            new THREE.Vector3(0, mirPt.y - 0.016, mirPt.z - 0.035),
            new THREE.Vector3(0, mirHdr.y + 0.002, mirHdr.z - 0.01)
          ],
          0.008,
          0.008,
          4,
          6,
          carbonMat,
          'up'
        );

        // Smooth contoured leather coaming rim framing the carved open cockpit opening (connects into buried A-pillars!)
        const rdBackZ = is4Seat ? glassRearZ + 0.06 : roofRearZ;
        const coamY = sampleGeoTopY(bodyGeo, rdBackZ, 0.22) + 0.006;
        const cW = wid * 0.348;
        const coamPts = [
          new THREE.Vector3(-cW, wsBaseY + 0.006, glassFrontZ + 0.02),
          new THREE.Vector3(-cW * 1.005, coamY, (glassFrontZ + rdBackZ) * 0.55),
          new THREE.Vector3(-cW * 0.98, coamY, rdBackZ + 0.08),
          new THREE.Vector3(-cW * 0.84, coamY + 0.006, rdBackZ - 0.04),
          new THREE.Vector3(-cW * 0.45, coamY + 0.012, rdBackZ - 0.08),
          new THREE.Vector3(0, coamY + 0.014, rdBackZ - 0.09),
          new THREE.Vector3(cW * 0.45, coamY + 0.012, rdBackZ - 0.08),
          new THREE.Vector3(cW * 0.84, coamY + 0.006, rdBackZ - 0.04),
          new THREE.Vector3(cW * 0.98, coamY, rdBackZ + 0.08),
          new THREE.Vector3(cW * 1.005, coamY, (glassFrontZ + rdBackZ) * 0.55),
          new THREE.Vector3(cW, wsBaseY + 0.006, glassFrontZ + 0.02)
        ];
        addSweptTrim(coamPts, 0.018, 0.016, 36, 8, glossBlackMat, 'up');

        const hoopMat = id === 'mx5' ? rimMat : carbonMat;
        const hoopTubeR = 0.020;
        const rSeatX = Math.min(0.215, wid * 0.325 * 0.58);
        const hoopZ = is4Seat ? (glassRearZ + 0.08) : (roofRearZ + 0.01);
        const hoopDeckRefY = sampleGeoTopY(bodyGeo, hoopZ - 0.10, 0.22);
        const hoopDeckTopY = isFinite(hoopDeckRefY) ? hoopDeckRefY : deckTopY;
        const hoopAnchorY = Math.min(
          hoopDeckTopY - 0.08,
          Math.max(0.28, Math.min(hoodTopY, deckTopY) - 0.30)
        );
        const legH = Math.max(0.06, roadsterHoopBaseY - hoopAnchorY);
        const legMidY = hoopAnchorY + legH * 0.5;
        const collarY = Math.max(hoopAnchorY + 0.03, Math.min(roadsterHoopBaseY - 0.018, hoopDeckTopY - 0.008));
        const hoopLegGeo = new THREE.CylinderGeometry(hoopTubeR, hoopTubeR, legH, 10);
        const hoopCollarGeo = new THREE.CylinderGeometry(hoopTubeR * 1.55, hoopTubeR * 1.85, 0.042, 12);
        const hoopBulkheadW = Math.min(wid * 0.63, (rSeatX + roadsterHoopR) * 2 + 0.08);
        const hoopBulkheadDepth = 0.12;
        const hoopBulkhead = new THREE.Mesh(
          new THREE.BoxGeometry(hoopBulkheadW, 0.048, hoopBulkheadDepth),
          glossBlackMat
        );
        hoopBulkhead.position.set(0, collarY - 0.020, hoopZ - 0.018);
        bodyTilt.add(hoopBulkhead);

        [-rSeatX, rSeatX].forEach((sx) => {
          const hoop = new THREE.Mesh(new THREE.TorusGeometry(roadsterHoopR, hoopTubeR, 10, 22, Math.PI), hoopMat);
          hoop.position.set(sx, roadsterHoopBaseY, hoopZ);
          bodyTilt.add(hoop);
          [-roadsterHoopR, roadsterHoopR].forEach((lx) => {
            const leg = new THREE.Mesh(hoopLegGeo, hoopMat);
            leg.position.set(sx + lx, legMidY, hoopZ);
            bodyTilt.add(leg);
            const collar = new THREE.Mesh(hoopCollarGeo, glossBlackMat);
            collar.position.set(sx + lx, collarY, hoopZ);
            bodyTilt.add(collar);
          });
          if (id === 's2k' && !is4Seat) {
            const fZ = roofRearZ - 0.18;
            const fBaseY = sampleGeoTopY(bodyGeo, fZ, 0.18);
            const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.13, 0.40), bodyMat);
            fairing.position.set(sx, fBaseY + 0.015, fZ);
            fairing.rotation.x = 0.16;
            bodyTilt.add(fairing);
          }
        });
      }
    } else {
      // V25.2 Seamless Compound-Curve Greenhouse (Single Continuous A -> Roof -> C Arch Tubes, ZERO exposed tube ends!)
      const roofGeo = buildParametricSurface(lightGreenhouse ? 10 : 20, lightGreenhouse ? 8 : 18, (u, v) => evalRoofSurface(u, v, 0.008), true);
      roofGeoRef = roofGeo;
      const roofMesh = new THREE.Mesh(roofGeo, roofFinalMat);
      roofMesh.castShadow = !isGhost;
      roofMesh.receiveShadow = !isGhost;
      bodyTilt.add(roofMesh);

      if (!isGhost && !opaqueLowSpec && (!isAI || isRoadster)) {
        const linerGeo = buildParametricSurface(12, 10, (u, v) => evalRoofSurface(u, v, -0.014), false);
        const linerMat = new THREE.MeshStandardMaterial({ color: 0x0d1017, roughness: 0.9, side: THREE.DoubleSide });
        bodyTilt.add(new THREE.Mesh(linerGeo, linerMat));
      }

      if (!isGhost && (style.sunroof === 'standard' || style.sunroof === 'panoramic')) {
        const isPano = style.sunroof === 'panoramic';
        const srU0 = isPano ? 0.12 : 0.18;
        const srU1 = isPano ? 0.88 : 0.82;
        const srV0 = isPano ? 0.14 : 0.42;
        const srV1 = isPano ? 0.88 : 0.86;
        const srSegU = lightGreenhouse ? 6 : 12;
        const srSegV = lightGreenhouse ? 6 : 10;
        const srSealGeo = buildParametricSurface(
          srSegU,
          srSegV,
          (lu, lv) => evalRoofSurface(
            (srU0 - 0.028) + lu * ((srU1 - srU0) + 0.056),
            (srV0 - 0.025) + lv * ((srV1 - srV0) + 0.050),
            0.0115
          ),
          true
        );
        bodyTilt.add(new THREE.Mesh(srSealGeo, glossBlackMat));

        const srGlassGeo = buildParametricSurface(
          srSegU,
          srSegV,
          (lu, lv) => evalRoofSurface(
            srU0 + lu * (srU1 - srU0),
            srV0 + lv * (srV1 - srV0),
            0.0145
          ),
          true
        );
        const srGlassMat = (isAI || lowSpecMode)
          ? sharedMats.glossBlackAIMat
          : new THREE.MeshPhysicalMaterial({
              color: 0x060b14,
              metalness: 0.25,
              roughness: 0.04,
              clearcoat: 1.0,
              clearcoatRoughness: 0.02,
              envMapIntensity: 2.2
            });
        bodyTilt.add(new THREE.Mesh(srGlassGeo, srGlassMat));
      }

      evalFrontWS = (u, v) => {
        const s = u * 2 - 1;
        const s2 = s * s;
        const pTop = evalRoofSurface(u, 1.0, 0.002);
        const pBot = new THREE.Vector3(
          s * botHalfFront,
          aBaseY + 0.008 * (1 - s2),
          glassFrontZ + cowlBow * (1 - s2)
        );
        const baseFrontBulge = 0.018 * Math.sin(v * Math.PI) * (1 - 0.30 * s2);
        const profF = evalFrontProfileZY(v);
        const profFTop = evalFrontProfileZY(1.0);
        const straightFY = aBaseY + (profFTop.y - aBaseY) * v;
        const straightFZ = glassFrontZ + (profFTop.z - glassFrontZ) * v;
        const filletFDy = profF.y - straightFY;
        const filletFDz = profF.z - straightFZ;
        const x = pBot.x + (pTop.x - pBot.x) * Math.pow(v, 1.03) + Math.sign(s || 0) * Math.abs(s) * tumbleBulge * 0.25 * Math.sin(v * Math.PI);
        const y = pBot.y + (pTop.y - pBot.y) * v + baseFrontBulge * 0.55 + filletFDy;
        const z = pBot.z + (pTop.z - pBot.z) * v + baseFrontBulge + filletFDz;
        return new THREE.Vector3(x, y, z);
      };

      const rearBulgeMag = is911 ? 0.034 : isSedan ? 0.014 : isMidWedge ? 0.012 : 0.022;
      evalRearGlass = (u, v) => {
        const s = u * 2 - 1;
        const s2 = s * s;
        const pTop = evalRoofSurface(u, 0.0, 0.002);
        const pBot = new THREE.Vector3(
          s * botHalfRear,
          cBaseY + 0.006 * (1 - s2),
          glassRearZ - rearDeckBow * (1 - s2)
        );
        const baseRearBulge = rearBulgeMag * Math.sin(v * Math.PI) * (1 - 0.32 * s2);
        const profR = evalRearProfileZY(v);
        const profRTop = evalRearProfileZY(1.0);
        const straightRY = cBaseY + (profRTop.y - cBaseY) * v;
        const straightRZ = glassRearZ + (profRTop.z - glassRearZ) * v;
        const filletRDy = profR.y - straightRY;
        const filletRDz = profR.z - straightRZ;
        const x = pBot.x + (pTop.x - pBot.x) * Math.pow(v, 1.03) + Math.sign(s || 0) * Math.abs(s) * tumbleBulge * 0.22 * Math.sin(v * Math.PI);
        const y = pBot.y + (pTop.y - pBot.y) * v + baseRearBulge * 0.72 + filletRDy;
        const z = pBot.z + (pTop.z - pBot.z) * v - baseRearBulge * 0.58 + filletRDz;
        return new THREE.Vector3(x, y, z);
      };

      evalSideGlass = (u, v, side) => {
        const pBot = evalBeltline(u, side);
        const pTop = evalRoofRail(u, side);
        const uEdge = side > 0 ? 1.0 : 0.0;
        const pRearEdge = evalRearGlass(uEdge, v);
        const pFrontEdge = evalFrontWS(uEdge, v);
        const tCurve = Math.pow(v, 1.04);
        const xBase = pBot.x + (pTop.x - pBot.x) * tCurve + side * tumbleBulge * Math.sin(v * Math.PI);
        const yBase = pBot.y + (pTop.y - pBot.y) * v + 0.008 * Math.sin(v * Math.PI);
        const zBase = pBot.z + (pTop.z - pBot.z) * v;
        const wRear = Math.pow(1 - u, 3);
        const wFront = Math.pow(u, 3);
        const wMid = Math.max(0, 1 - wRear - wFront);
        return new THREE.Vector3(
          wMid * xBase + wRear * pRearEdge.x + wFront * pFrontEdge.x,
          wMid * yBase + wRear * pRearEdge.y + wFront * pFrontEdge.y,
          wMid * zBase + wRear * pRearEdge.z + wFront * pFrontEdge.z
        );
      };

      if (lightGreenhouse) {
        const wsGeo = buildParametricSurface(10, 6, evalFrontWS, false);
        const rearGlassGeo = buildParametricSurface(10, 6, evalRearGlass, true);
        const sgGeoL = buildParametricSurface(12, 6, (u, v) => evalSideGlass(u, v, -1), false);
        const sgGeoR = buildParametricSurface(12, 6, (u, v) => evalSideGlass(u, v, 1), true);
        const unifiedGlassGeo = mergeIndexedBufferGeometries([wsGeo, rearGlassGeo, sgGeoL, sgGeoR]);
        wsGeo.dispose();
        rearGlassGeo.dispose();
        sgGeoL.dispose();
        sgGeoR.dispose();
        cabinGeoRef = unifiedGlassGeo;
        const unifiedGlassMesh = new THREE.Mesh(unifiedGlassGeo, glassMat);
        if (isGhost) unifiedGlassMesh.renderOrder = 4;
        bodyTilt.add(unifiedGlassMesh);
      } else {
        const wsGeo = buildParametricSurface(20, 12, evalFrontWS, false);
        const wsMesh = new THREE.Mesh(wsGeo, glassMat);
        wsMesh.renderOrder = 4;
        bodyTilt.add(wsMesh);

        const rearGlassGeo = buildParametricSurface(20, 12, evalRearGlass, true);
        const rearGlassMesh = new THREE.Mesh(rearGlassGeo, glassMat);
        rearGlassMesh.renderOrder = 4;
        bodyTilt.add(rearGlassMesh);

        [-1, 1].forEach((side) => {
          const sgGeo = buildParametricSurface(22, 12, (u, v) => evalSideGlass(u, v, side), side > 0);
          if (side > 0) cabinGeoRef = sgGeo;
          const sgMesh = new THREE.Mesh(sgGeo, glassMat);
          sgMesh.renderOrder = 4;
          bodyTilt.add(sgMesh);
        });
      }

      if (!isGhost) {
        const archMat = bodyMat;
        const cPillarMat = bodyMat;
        const cPillarInnerMat = !opaqueLowSpec && !isAI
          ? new THREE.MeshStandardMaterial({ color: 0x0d1017, roughness: 0.90, metalness: 0.06 })
          : null;

        const curCabLen = Math.max(0.45, glassFrontZ - glassRearZ);
        const rearStretchM =
          Math.max(0, cabinRearLenDelta) +
          Math.max(0, (cabinLenScale - 1.0) * baseCabLen0 * 0.55);
        const rearSlopeRatio = Math.max(0, (roofRearZ - glassRearZ) / curCabLen);

        // Keep B-pillar anchored proportionally to the front cabin when stretching the rear fastback
        const baseFrontDoorFrac = is4Seat ? (isSedan ? 0.48 : 0.52) : 0.62;
        const stockFrontDoorM = baseFrontDoorFrac * baseCabLen0;
        const targetFrontDoorM =
          stockFrontDoorM + Math.max(0, curCabLen - baseCabLen0) * (is4Seat ? 0.30 : 0.34);
        const bU = curCabLen > baseCabLen0 + 0.01
          ? Math.max(0.30, Math.min(0.68, 1.0 - targetFrontDoorM / curCabLen))
          : (1.0 - baseFrontDoorFrac);

        // Automatic real-car C-pillar sail scaling when stretching cabinLen / cabinRearLen / fastback slope
        const baseCWidthU = isMidWedge
          ? 0.15
          : is911
            ? 0.21
            : isMuscle
              ? 0.25
              : isHatch
                ? 0.19
                : isSedan
                  ? 0.20
                  : id === 'ioniq6n'
                    ? 0.22
                    : 0.22;
        const stockPillarM = baseCWidthU * baseCabLen0;
        const targetPillarM =
          stockPillarM +
          rearStretchM * (isMidWedge ? 0.42 : 0.62) +
          Math.max(0, rearSlopeRatio - 0.24) * curCabLen * (isMidWedge ? 0.18 : 0.32);
        const autoSideU = targetPillarM / curCabLen;
        const minQuarterGap = is4Seat
          ? Math.max(0.04, 0.16 - Math.max(0, cPillarSideScale - 1.0) * 0.12)
          : Math.max(0.02, 0.09 - Math.max(0, cPillarSideScale - 1.0) * 0.07);
        const cSideBaseU = Math.max(0.03, Math.min(Math.max(0.10, bU - minQuarterGap), autoSideU * cPillarSideScale));
        const topTaperBase = is911 ? 0.50 : isMuscle ? 0.62 : isHatch ? 0.66 : isSedan ? 0.58 : 0.56;
        const topTaperFactor = Math.min(0.78, topTaperBase + Math.min(0.10, rearStretchM * 0.14));

        // Rear-face C-pillar shoulder width (fraction of rear glass width u ∈ [0,1] per side)
        const baseCRearFrac = isMidWedge
          ? 0.10
          : is911
            ? 0.13
            : isMuscle
              ? 0.17
              : isHatch
                ? 0.14
                : isSedan
                  ? 0.125
                  : id === 'ioniq6n'
                    ? 0.145
                    : 0.15;
        const autoRearFrac =
          baseCRearFrac +
          Math.min(0.075, rearStretchM * 0.085 + Math.max(0, rearSlopeRatio - 0.24) * 0.14);
        const cRearBaseFrac = Math.max(0.025, Math.min(0.36, autoRearFrac * cPillarRearScale));

        // Outward YZ normal of the rear backlight slope (uniform thickness for vertical hatches and flat fastbacks)
        const rearSlopeBot = evalRearGlass(0.5, 0.0);
        const rearSlopeTop = evalRearGlass(0.5, 1.0);
        const rDz = Math.max(0.02, rearSlopeTop.z - rearSlopeBot.z);
        const rDy = Math.max(0.02, rearSlopeTop.y - rearSlopeBot.y);
        const rSlopeLen = Math.hypot(rDz, rDy);
        const rearOutY = rDz / rSlopeLen;
        const rearOutZ = -rDy / rSlopeLen;

        const evalSideLeadU = (vClamped, side) => {
          if (cPillarShape !== 'straight') {
            return cSideBaseU * (1.0 - (1.0 - topTaperFactor) * Math.pow(vClamped, 0.72));
          }
          const uBot = cSideBaseU;
          const uTop = cSideBaseU * topTaperFactor;
          const pBot = evalSideGlass(uBot, 0.0, side);
          const pTop = evalSideGlass(uTop, 1.0, side);
          const yTarget = pBot.y + (pTop.y - pBot.y) * vClamped;
          const dySpan = pTop.y - pBot.y;
          const tLine = Math.abs(dySpan) > 1e-4 ? Math.max(0, Math.min(1, (yTarget - pBot.y) / dySpan)) : vClamped;
          const zTarget = pBot.z + (pTop.z - pBot.z) * tLine;
          let uEst = Math.max(0.01, Math.min(0.92, uBot + (uTop - uBot) * vClamped));
          for (let it = 0; it < 3; it++) {
            const pCur = evalSideGlass(uEst, vClamped, side);
            const pStep = evalSideGlass(Math.min(0.95, uEst + 0.02), vClamped, side);
            const dzDu = (pStep.z - pCur.z) / 0.02;
            if (Math.abs(dzDu) < 1e-4) break;
            uEst = Math.max(0.008, Math.min(0.92, uEst + (zTarget - pCur.z) / dzDu));
          }
          return uEst;
        };

        const evalWrapCPillar = (lu, lv, side, radialShift) => {
          const uEdge = side > 0 ? 1.0 : 0.0;
          const vPos = -0.04 + lv * 1.075;
          const vClamped = Math.max(0, Math.min(1, vPos));
          const topFlush = 1.0 - 0.35 * Math.pow(vClamped, 4);
          const sideUAtV = evalSideLeadU(vClamped, side);
          const rearFracAtV = Math.min(0.37, cRearBaseFrac * (1.06 - 0.22 * vClamped));

          const evalRearPt = (tR) => {
            const uRear = side > 0 ? (1.0 - tR * rearFracAtV) : (tR * rearFracAtV);
            const p = evalRearGlass(uRear, vClamped);
            const bulge = (0.0055 + 0.0075 * Math.sin((1.0 - tR * 0.85) * Math.PI * 0.65)) * topFlush + radialShift;
            p.y += rearOutY * bulge;
            p.z += rearOutZ * bulge;
            return p;
          };
          const evalSidePt = (tS) => {
            const p = evalSideGlass(tS * sideUAtV, vClamped, side);
            const bulge = (0.0055 + 0.0075 * Math.sin((1.0 - tS * 0.85) * Math.PI * 0.65)) * topFlush + radialShift;
            p.x += side * bulge * 0.94;
            p.y += bulge * 0.34;
            return p;
          };

          let pt;
          if (lu <= 0.38) {
            const tR = 1.0 - (lu / 0.38) * 0.84;
            pt = evalRearPt(tR);
          } else if (lu >= 0.62) {
            const tS = 0.16 + ((lu - 0.62) / 0.38) * 0.84;
            pt = evalSidePt(tS);
          } else {
            const tau = (lu - 0.38) / 0.24;
            const pR = evalRearPt(0.16);
            const pS = evalSidePt(0.16);
            const pc = evalRearGlass(uEdge, vClamped);
            const cOff = 0.0155 * topFlush + radialShift;
            pc.x += side * cOff * 0.88;
            pc.y += cOff * (0.28 + rearOutY * 0.62);
            pc.z += cOff * rearOutZ * 0.82;
            pt = new THREE.Vector3(
              qBez(pR.x, pc.x, pS.x, tau),
              qBez(pR.y, pc.y, pS.y, tau),
              qBez(pR.z, pc.z, pS.z, tau)
            );
          }

          if (vPos < 0) pt.y += vPos * 0.28;
          else if (vPos > 1) {
            pt.z += (vPos - 1) * 0.32;
            pt.y -= (vPos - 1) * 0.05;
          }
          return pt;
        };

        [-1, 1].forEach((side) => {
          const uEdge = side > 0 ? 1.0 : 0.0;

          // True arc-length constant-width flat stamped sheet-metal greenhouse arch (Rear C-arch -> Roof -> A-pillar)
          const archWidthM = Math.max(0.016, Math.min(0.115, 0.036 * archThickScale));
          const aWsWrap = Math.max(0.018, Math.min(0.055, 0.024 + (archThickScale - 1.0) * 0.012));

          const outerPts = [];
          for (let i = 0; i <= 10; i++) {
            const v = -0.04 + (i / 10) * 1.02;
            const vC = Math.max(0, Math.min(1, v));
            const p = evalRearGlass(uEdge, vC);
            if (v < 0) p.y += v * 0.28;
            p.y += 0.006 * vC;
            p.x += side * 0.0052;
            outerPts.push(p);
          }
          for (let i = 0; i <= 14; i++) {
            const p = evalRoofSurface(uEdge, i / 14, 0.008);
            p.x += side * 0.0052;
            outerPts.push(p);
          }
          for (let i = 1; i <= 11; i++) {
            const v = 0.94 - ((i - 1) / 10) * 0.98;
            const vC = Math.max(0, Math.min(1, v));
            const p = evalFrontWS(uEdge, vC);
            if (v < 0) p.y += v * 0.28;
            p.y += 0.006 * vC;
            p.x += side * 0.0052;
            outerPts.push(p);
          }
          const outerCurve = new THREE.CatmullRomCurve3(outerPts, false, 'centripetal', 0.35);

          const projectSideGlassZY = (targetZ, targetY) => {
            const spanZ = Math.max(0.2, glassFrontZ - glassRearZ);
            let u = Math.max(0.01, Math.min(0.99, (targetZ - glassRearZ) / spanZ));
            const bPt0 = evalBeltline(u, side);
            const rPt0 = evalRoofRail(u, side);
            let v = Math.max(0.0, Math.min(1.0, (targetY - bPt0.y) / Math.max(0.08, rPt0.y - bPt0.y)));
            for (let it = 0; it < 4; it++) {
              const p0 = evalSideGlass(u, v, side);
              const du = u < 0.98 ? 0.01 : -0.01;
              const dv = v < 0.98 ? 0.01 : -0.01;
              const pu = evalSideGlass(u + du, v, side);
              const pv = evalSideGlass(u, v + dv, side);
              const dzdu = (pu.z - p0.z) / du;
              const dydu = (pu.y - p0.y) / du;
              const dzdv = (pv.z - p0.z) / dv;
              const dydv = (pv.y - p0.y) / dv;
              const det = dzdu * dydv - dzdv * dydu;
              if (Math.abs(det) <= 1e-6) break;
              const ez = targetZ - p0.z;
              const ey = targetY - p0.y;
              u = Math.max(0.0, Math.min(1.0, u + (ez * dydv - ey * dzdv) / det));
              v = Math.max(0.0, Math.min(1.0, v + (dzdu * ey - dydu * ez) / det));
            }
            const res = evalSideGlass(u, v, side);
            const bPt = evalBeltline(u, side);
            if (targetY < bPt.y) {
              res.x = bPt.x;
              res.y = targetY;
              res.z = targetZ;
            }
            return res;
          };

          const archSteps = 38;
          const archSamples = new Array(archSteps + 1);
          for (let i = 0; i <= archSteps; i++) {
            const s = i / archSteps;
            const pOut = outerCurve.getPointAt(s);
            const pPrev = outerCurve.getPointAt(Math.max(0, s - 0.03));
            const pNext = outerCurve.getPointAt(Math.min(1, s + 0.03));
            const tz = pNext.z - pPrev.z;
            const ty = pNext.y - pPrev.y;
            const tLen = Math.max(1e-5, Math.hypot(tz, ty));
            archSamples[i] = {
              pOut,
              ny: -tz / tLen,
              nz: ty / tLen
            };
          }

          const evalFlatArch = (lu, lv, radialShift) => {
            const idxF = Math.max(0, Math.min(archSteps, lu * archSteps));
            const i0 = Math.floor(idxF);
            const i1 = Math.min(archSteps, i0 + 1);
            const frac = idxF - i0;
            const s0 = archSamples[i0];
            const s1 = archSamples[i1];
            const pOut = new THREE.Vector3(
              s0.pOut.x + (s1.pOut.x - s0.pOut.x) * frac,
              s0.pOut.y + (s1.pOut.y - s0.pOut.y) * frac,
              s0.pOut.z + (s1.pOut.z - s0.pOut.z) * frac
            );
            const nYRaw = s0.ny + (s1.ny - s0.ny) * frac;
            const nZRaw = s0.nz + (s1.nz - s0.nz) * frac;
            const nLen = Math.max(1e-5, Math.hypot(nYRaw, nZRaw));
            const ny = nYRaw / nLen;
            const nz = nZRaw / nLen;

            const pTopOut = new THREE.Vector3(
              pOut.x + side * (radialShift * 0.95),
              pOut.y + radialShift * 0.32,
              pOut.z
            );
            if (lv >= 0.999) return pTopOut;

            const w = archWidthM * (1.0 - lv);
            const tZ = pOut.z + nz * w;
            const tY = pOut.y + ny * w;
            const uBelt = Math.max(0, Math.min(1, (tZ - glassRearZ) / Math.max(0.2, glassFrontZ - glassRearZ)));
            const beltYAtZ = evalBeltline(uBelt, side).y;
            const clampedY = Math.max(beltYAtZ - 0.025, tY);

            const pProj = projectSideGlassZY(tZ, clampedY);
            const skinOff = 0.0052 + radialShift;
            pProj.x += side * (skinOff * 0.95);
            pProj.y += skinOff * 0.32;

            if (lv > 0.90) {
              const blend = (lv - 0.90) / 0.10;
              pProj.lerp(pTopOut, blend);
            }
            return pProj;
          };

          const archRibbonGeo = buildParametricSurface(
            opaqueLowSpec ? 22 : 40,
            opaqueLowSpec ? 3 : 6,
            (lu, lv) => evalFlatArch(lu, lv, 0.0),
            side > 0
          );
          const archRibbonMesh = new THREE.Mesh(archRibbonGeo, archMat);
          archRibbonMesh.castShadow = true;
          archRibbonMesh.receiveShadow = !isGhost;
          bodyTilt.add(archRibbonMesh);

          if (cPillarInnerMat) {
            const archInnerGeo = buildParametricSurface(
              22,
              3,
              (lu, lv) => evalFlatArch(lu, lv, -0.0068),
              !(side > 0)
            );
            bodyTilt.add(new THREE.Mesh(archInnerGeo, cPillarInnerMat));
          }

          // Watertight front-facing A-pillar return strip along the windshield outer corner
          const fSlopeBot = evalFrontWS(0.5, 0.0);
          const fSlopeTop = evalFrontWS(0.5, 1.0);
          const fDz = fSlopeTop.z - fSlopeBot.z;
          const fDy = fSlopeTop.y - fSlopeBot.y;
          const fSlopeLen = Math.max(1e-5, Math.hypot(fDz, fDy));
          const frontOutY = -fDz / fSlopeLen;
          const frontOutZ = fDy / fSlopeLen;
          const evalFrontAWrap = (lu, lv, radialShift) => {
            const vRaw = -0.04 + lv * 1.04;
            const vC = Math.max(0, Math.min(1, vRaw));
            const uWs = side > 0 ? (1.0 - lu * aWsWrap) : (lu * aWsWrap);
            const pt = evalFrontWS(uWs, vC);
            if (vRaw < 0) pt.y += vRaw * 0.28;
            const roofJoin = 0.006 * vC * (1.0 - lu);
            pt.y += roofJoin;
            const off = 0.0055 + radialShift;
            if (lu < 0.001) {
              pt.x += side * (0.0052 + radialShift * 0.95);
            } else {
              pt.x += side * (0.0052 * (1.0 - lu));
              pt.y += frontOutY * off * Math.min(1, lu * 2.2);
              pt.z += frontOutZ * off * Math.min(1, lu * 2.2);
            }
            return pt;
          };
          const aFrontWrapGeo = buildParametricSurface(
            opaqueLowSpec ? 2 : 4,
            opaqueLowSpec ? 8 : 12,
            (lu, lv) => evalFrontAWrap(lu, lv, 0.0),
            side > 0
          );
          const aFrontWrapMesh = new THREE.Mesh(aFrontWrapGeo, archMat);
          aFrontWrapMesh.castShadow = true;
          aFrontWrapMesh.receiveShadow = !isGhost;
          bodyTilt.add(aFrontWrapMesh);

          // Exact 90° vertical slice helpers on evalSideGlass(u, v, side)
          const solveSideGlassUAtZ = (targetZ, vVal) => {
            let uLo = 0.0;
            let uHi = 1.0;
            const zLo = evalSideGlass(0.0, vVal, side).z;
            const zHi = evalSideGlass(1.0, vVal, side).z;
            if (targetZ <= zLo) return 0.0;
            if (targetZ >= zHi) return 1.0;
            let u = Math.max(0.0, Math.min(1.0, (targetZ - zLo) / Math.max(1e-4, zHi - zLo)));
            for (let it = 0; it < 6; it++) {
              const zCur = evalSideGlass(u, vVal, side).z;
              const err = targetZ - zCur;
              if (Math.abs(err) < 1e-4) break;
              if (err > 0) uLo = u;
              else uHi = u;
              const du = u < 0.98 ? 0.01 : -0.01;
              const dzdu = (evalSideGlass(u + du, vVal, side).z - zCur) / du;
              let uNext = Math.abs(dzdu) > 1e-4 ? (u + err / dzdu) : 0.5 * (uLo + uHi);
              if (uNext <= uLo || uNext >= uHi) uNext = 0.5 * (uLo + uHi);
              u = uNext;
            }
            return u;
          };

          const solveSideGlassVTopAtZ = (targetZ) => {
            let vTop = 1.0;
            if (targetZ < evalSideGlass(0.0, 1.0, side).z) {
              if (targetZ <= evalSideGlass(0.0, 0.0, side).z) return 0.0;
              let lo = 0.0;
              let hi = 1.0;
              for (let it = 0; it < 10; it++) {
                const mid = 0.5 * (lo + hi);
                if (evalSideGlass(0.0, mid, side).z < targetZ) lo = mid;
                else hi = mid;
              }
              vTop = Math.min(vTop, 0.5 * (lo + hi));
            }
            if (targetZ > evalSideGlass(1.0, 1.0, side).z) {
              if (targetZ >= evalSideGlass(1.0, 0.0, side).z) return 0.0;
              let lo = 0.0;
              let hi = 1.0;
              for (let it = 0; it < 10; it++) {
                const mid = 0.5 * (lo + hi);
                if (evalSideGlass(1.0, mid, side).z > targetZ) lo = mid;
                else hi = mid;
              }
              vTop = Math.min(vTop, 0.5 * (lo + hi));
            }
            return vTop;
          };

          const buildVerticalPillarStripGeo = (zCenter, halfZ) => {
            const zCols = [zCenter - halfZ, zCenter, zCenter + halfZ];
            const vTopCols = zCols.map((zc) => solveSideGlassVTopAtZ(zc));
            return buildParametricSurface(
              2,
              16,
              (lu, lv) => {
                const colIdx = lu <= 0.25 ? 0 : lu >= 0.75 ? 2 : 1;
                const zTarget = zCols[colIdx];
                const vTopRaw = vTopCols[colIdx];
                const hitsRoofRail = vTopRaw >= 0.998;
                const vCap = hitsRoofRail ? 1.0 : Math.max(0.05, vTopRaw * 0.992);

                if (lv > 0.9375) {
                  const tTip = Math.min(1, (lv - 0.9375) / 0.0625);
                  const uTop = solveSideGlassUAtZ(zTarget, vCap);
                  const pt = evalSideGlass(uTop, vCap, side);
                  if (hitsRoofRail) {
                    // Tucked strictly behind archRibbonMesh (+5.2mm) & below roofMesh (+8mm)
                    pt.x += side * (0.0012 - tTip * 0.0010);
                    pt.y += tTip * 0.0025;
                  } else {
                    // Sloped A/C-arch intersection: stay strictly inside outerCurve & behind archRibbonMesh/cWrapMesh
                    pt.x += side * (0.0012 - tTip * 0.0006);
                  }
                  pt.z = zTarget;
                  return pt;
                }

                const tMain = lv / 0.9375;
                const vPos = -0.03 + tMain * (vCap + 0.03);
                const vC = Math.max(0, Math.min(vCap, vPos));
                const uPos = solveSideGlassUAtZ(zTarget, vC);
                const pt = evalSideGlass(uPos, vC, side);
                const vNorm = vCap > 0.05 ? (vC / vCap) : 1.0;
                let bOffX = vNorm > 0.85 ? (0.0020 - ((vNorm - 0.85) / 0.15) * 0.0008) : 0.0020;
                if (vPos < 0) {
                  pt.y += vPos * 0.32;
                  bOffX -= (-vPos) * 0.10;
                }
                pt.x += side * bOffX;
                pt.z = zTarget;
                return pt;
              },
              side > 0
            );
          };

          const bHalfZ = isSedan ? 0.044 : 0.038;
          const pGlassRearBot = evalSideGlass(0.0, 0.0, side);
          const pGlassFrontTop = evalSideGlass(1.0, 1.0, side);
          const bCenterRawZ = evalSideGlass(bU, 0.60, side).z;
          const bCenterZ = Math.max(
            pGlassRearBot.z + bHalfZ + 0.12,
            Math.min(pGlassFrontTop.z - bHalfZ - 0.04, bCenterRawZ)
          );

          if (!opaqueLowSpec) {
            // Strictly 90° vertical flush stamped B-pillar strip hugging side glass
            const bGeo = buildVerticalPillarStripGeo(bCenterZ, bHalfZ);
            const bMesh = new THREE.Mesh(bGeo, glossBlackMat);
            bodyTilt.add(bMesh);
          }

          // Seamless 3D wrap-around C-pillar (rear backlight frame -> rounded corner fillet -> side quarter sail)
          const cWrapGeo = buildParametricSurface(
            opaqueLowSpec ? 8 : 14,
            opaqueLowSpec ? 6 : 12,
            (lu, lv) => evalWrapCPillar(lu, lv, side, 0.0),
            side > 0
          );
          const cWrapMesh = new THREE.Mesh(cWrapGeo, cPillarMat);
          cWrapMesh.castShadow = true;
          cWrapMesh.receiveShadow = !isGhost;
          bodyTilt.add(cWrapMesh);

          if (cPillarInnerMat) {
            const cInnerGeo = buildParametricSurface(
              8,
              8,
              (lu, lv) => evalWrapCPillar(lu, lv, side, -0.0085),
              !(side > 0)
            );
            bodyTilt.add(new THREE.Mesh(cInnerGeo, cPillarInnerMat));
          }

          if (!opaqueLowSpec) {
            if (cPillarGloss === 'on') {
              // Optional thin 90° vertical gloss-black C-pillar flat panel anchored at the upper roof canopy rear edge
              const cGlossHalfZ = 0.014;
              const pRoofRearCorner = evalSideGlass(0.0, 1.0, side);
              const pCLeadBot = evalSideGlass(evalSideLeadU(0.0, side), 0.0, side);
              const rawCGlossZ = pRoofRearCorner.z + cGlossHalfZ;
              const minCGlossZ = pCLeadBot.z + cGlossHalfZ + 0.015;
              const maxCGlossZ = bCenterZ - bHalfZ - cGlossHalfZ - 0.050;
              if (maxCGlossZ > minCGlossZ) {
                const cGlossZ = Math.max(minCGlossZ, Math.min(maxCGlossZ, rawCGlossZ));
                if (solveSideGlassVTopAtZ(cGlossZ) > 0.14) {
                  const glossGeo = buildVerticalPillarStripGeo(cGlossZ, cGlossHalfZ);
                  bodyTilt.add(new THREE.Mesh(glossGeo, glossBlackMat));
                }
              }
            }
          }

          if (isMidWedge) {
            // Huracan / Exige: sculpted watertight solid flying buttress flowing cleanly from roof corner to rear deck
            const segB = 10;
            const bStart = evalRoofSurface(uEdge, 0.06, 0.004);
            const bEndZ = rearTailZ * 0.70;
            const bEndDeckY = sampleGeoTopY(bodyGeo, bEndZ, 0.18);
            const bEndXOut = Math.min(wid * 0.43, sampleGeoHalfW(bodyGeo, bEndZ, bEndDeckY - 0.12, bEndDeckY + 0.02) - 0.015);
            const bRings = [];
            for (let ib = 0; ib <= segB; ib++) {
              const t = ib / segB;
              const z = bStart.z + (bEndZ - bStart.z) * t;
              const xOutAbs = Math.abs(bStart.x) + (bEndXOut - Math.abs(bStart.x)) * (0.35 * t + 0.65 * t * t);
              const finThick = 0.068 * (1 - 0.14 * t);
              const xInAbs = Math.max(0.08, xOutAbs - finThick);
              const yTop = bStart.y + (bEndDeckY + 0.012 - bStart.y) * Math.pow(t, 0.90);
              const yShoulder = sampleGeoTopY(bodyGeo, z, 0.18);
              const yBot = Math.min(yTop - 0.04, yShoulder - 0.055);
              const xOut = side * xOutAbs;
              const xIn = side * xInAbs;
              const xLo = Math.min(xOut, xIn);
              const xHi = Math.max(xOut, xIn);
              bRings.push([
                [xLo, yTop, z],
                [xHi, yTop, z],
                [xHi + 0.012, yBot, z],
                [xLo - 0.012, yBot, z]
              ]);
            }
            const bPos = [];
            const bTri = (a, b, c) => bPos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
            for (let ib = 0; ib < segB; ib++) {
              for (let k = 0; k < 4; k++) {
                const kn = (k + 1) % 4;
                bTri(bRings[ib][k], bRings[ib][kn], bRings[ib + 1][k]);
                bTri(bRings[ib + 1][k], bRings[ib][kn], bRings[ib + 1][kn]);
              }
            }
            for (let k = 1; k < 3; k++) {
              bTri(bRings[0][0], bRings[0][k + 1], bRings[0][k]);
              bTri(bRings[segB][0], bRings[segB][k], bRings[segB][k + 1]);
            }
            const buttGeo = new THREE.BufferGeometry();
            buttGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
            buttGeo.computeVertexNormals();
            const buttMesh = new THREE.Mesh(buttGeo, cPillarMat);
            buttMesh.castShadow = true;
            buttMesh.receiveShadow = true;
            bodyTilt.add(buttMesh);
          }

          if (!opaqueLowSpec) {
            // Smooth flush lower window beltline molding anchored at both ends into A/C pillar bases
            const beltPts = [];
            for (let i = 0; i <= 14; i++) {
              const s = -0.015 + (i / 14) * 1.03;
              const pt = evalBeltline(Math.max(0, Math.min(1, s)), side);
              if (s < 0) pt.z -= 0.025;
              else if (s > 1) pt.z += 0.025;
              pt.x += side * 0.003;
              pt.y += 0.001;
              beltPts.push(pt);
            }
            addSweptTrim(beltPts, 0.009, 0.010, 16, 6, glossBlackMat, 'lateral');
          }
        });
      }

      if (!isGhost && !opaqueLowSpec && (!isAI || isRoadster)) {
        const mirPt = evalFrontWS(0.5, 0.86);
        const mirHdr = evalFrontWS(0.5, 1.0);
        const rMir = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.036, 0.026), carbonMat);
        rMir.position.set(0, mirPt.y - 0.025, mirPt.z - 0.055);
        bodyTilt.add(rMir);
        addSweptTrim(
          [
            new THREE.Vector3(0, mirPt.y - 0.012, mirPt.z - 0.048),
            new THREE.Vector3(0, mirHdr.y + 0.002, mirHdr.z - 0.015)
          ],
          0.008,
          0.008,
          4,
          6,
          carbonMat,
          'up'
        );

        [
          [0.14, 0.52],
          [0.54, 0.88]
        ].forEach(([u0, u1]) => {
          const wPts = [];
          for (let k = 0; k <= 5; k++) {
            const pt = evalFrontWS(u0 + (u1 - u0) * (k / 5), 0.035 + (k / 5) * 0.040);
            pt.y += 0.003;
            pt.z += 0.003;
            wPts.push(pt);
          }
          addSweptTrim(wPts, 0.0055, 0.0045, 8, 5, rubberMat, 'up');
        });
      }
    }

    // Helpers for curved roof stripes & sleek teardrop aerodynamic roof scoops (used by Exige, Huracan, Boss V8!)
    const addCurvedHoodPanel = (xCenter, halfW, zBack, zFront, mat, yLift, segU, segV) => {
      const z0 = Math.min(zBack, zFront);
      const z1 = Math.max(zBack, zFront);
      if (z1 - z0 < 0.08) return null;
      const su = segU || 6;
      const sv = segV || 14;
      const lift = yLift !== undefined ? yLift : 0.0055;
      const geo = buildParametricSurface(
        su,
        sv,
        (u, v) => {
          const px = xCenter + (u * 2 - 1) * halfW;
          const pz = z0 + (z1 - z0) * v;
          let py = raycastHoodTopY(px, pz);
          if (py <= -Infinity) py = sampleGeoTopY(bodyGeo, pz, 0.14);
          return new THREE.Vector3(px, py + lift, pz);
        },
        true
      );
      const pMat = mat && mat.clone ? mat.clone() : mat;
      if (pMat) {
        pMat.polygonOffset = true;
        pMat.polygonOffsetFactor = -2;
        pMat.polygonOffsetUnits = -2;
      }
      const mesh = new THREE.Mesh(geo, pMat);
      mesh.receiveShadow = !isGhost;
      bodyTilt.add(mesh);
      return mesh;
    };

    const addCurvedRoofStripe = (uCenter, uHalfW, vStart, vEnd, mat) => {
      if (isRoadster) return;
      const stripeGeo = buildParametricSurface(
        6,
        14,
        (lu, lv) => {
          const u = Math.max(0.04, Math.min(0.96, uCenter + (lu * 2 - 1) * uHalfW));
          const v = vStart + (vEnd - vStart) * lv;
          return evalRoofSurface(u, v, 0.0115);
        },
        true
      );
      bodyTilt.add(new THREE.Mesh(stripeGeo, mat));
    };

    const addAerodynamicRoofScoop = (vFront, vRear, maxHalfW, maxH, mat) => {
      if (isRoadster) return;
      const scoopGeo = buildParametricSurface(
        12,
        14,
        (lu, lv) => {
          // lv=0 rear tip -> lv=1 front intake mouth
          const v = vRear + (vFront - vRear) * lv;
          const taperW = 0.22 + 0.78 * Math.pow(lv, 0.65);
          const halfU = (maxHalfW * taperW) / Math.max(0.45, topHalfMid * 2);
          const u = 0.5 + (lu * 2 - 1) * halfU;
          const basePt = evalRoofSurface(u, v, 0.005);
          const archX = Math.pow(Math.sin(lu * Math.PI), 0.68);
          const hLong = Math.sin(lv * Math.PI * 0.78) * (0.28 + 0.72 * Math.pow(lv, 0.55));
          return new THREE.Vector3(basePt.x, basePt.y + maxH * archX * hLong, basePt.z);
        },
        true
      );
      const scMesh = new THREE.Mesh(scoopGeo, mat);
      scMesh.castShadow = !isGhost;
      bodyTilt.add(scMesh);

      // Dark recessed front intake mesh strictly recessed inside the sculpted scoop opening
      const mouthGeo = buildParametricSurface(
        8,
        4,
        (lu, lv) => {
          const halfU = (maxHalfW * 0.86) / Math.max(0.45, topHalfMid * 2);
          const u = 0.5 + (lu * 2 - 1) * halfU;
          const basePt = evalRoofSurface(u, vFront - 0.015, 0.005);
          const archX = Math.pow(Math.sin(lu * Math.PI), 0.68);
          return new THREE.Vector3(basePt.x, basePt.y + maxH * 0.72 * archX * lv, basePt.z - 0.006);
        },
        false
      );
      bodyTilt.add(new THREE.Mesh(mouthGeo, rubberMat));
    };

    // 3. Closed-Dome Curved-Frame Sculpted Fenders + Deep Inner Wheelhouse Liners (Real-Car Tiered Width!)
    if (!isGhost) {
      const segA = lowSpec ? (isAI ? 12 : 18) : (isAI ? 20 : 32);
      const stride = segA + 1;
      const clearR = wheelRadius + 0.024;
      const yBot = 0.205;
      const smooth01 = (v, e0, e1) => {
        const t = Math.max(0, Math.min(1, (v - e0) / Math.max(1e-5, e1 - e0)));
        return t * t * (3 - 2 * t);
      };
      const smoothArray3pt = (arr) => {
        for (let pass = 0; pass < 3; pass++) {
          const prev = arr.slice();
          for (let i = 1; i < arr.length - 1; i++) {
            arr[i] = prev[i - 1] * 0.25 + prev[i] * 0.5 + prev[i + 1] * 0.25;
          }
        }
      };

      const buildCurvedFrameFender = (side, axleZ, delta, isRear) => {
        const fwdSpanMax = !isRear
          ? Math.max(clearR + 0.055, (frontNoseZ - axleZ) - 0.055)
          : Math.min(clearR + 0.28, (frontZ - axleZ) * 0.46);
        const backSpanMax = isRear
          ? Math.max(clearR + 0.055, (axleZ - rearTailZ) - 0.055)
          : Math.min(clearR + 0.26, (axleZ - rearZ) * 0.46);
        const fwdExtra = Math.min(fwdSpanMax - clearR, (isRear ? 0.24 : 0.16) + Math.max(0, delta) * 0.22);
        const backExtra = Math.min(backSpanMax - clearR, (isRear ? 0.17 : 0.23) + Math.max(0, delta) * 0.22);
        const topExtra = (isWidebodyCar ? (isRear ? 0.145 : 0.125) : isSportFlareCar ? 0.120 : 0.105) + Math.max(0, delta) * 0.16;

        const dyBot = Math.max(0.02, cutCenterY - yBot);
        const legAng = Math.asin(Math.min(0.75, dyBot / clearR));
        const thetaStart = -legAng;
        const thetaEnd = Math.PI + legAng;

        const bodyXArr = new Array(stride);
        const bodyXOuterArr = new Array(stride);
        const rBodyArr = new Array(stride);
        const topYArr = new Array(stride);
        const hoodAnchorYArr = new Array(stride);
        const thetaArr = new Array(stride);
        const dzArr = new Array(stride);
        const dyArr = new Array(stride);
        const fallbackX = wid * 0.40;
        const fallbackTopY = isRear ? deckTopY : hoodTopY;

        for (let ia = 0; ia <= segA; ia++) {
          const th = thetaStart + (ia / segA) * (thetaEnd - thetaStart);
          const dz = -Math.cos(th);
          const dy = Math.sin(th);
          const tClamp = Math.max(0, Math.min(Math.PI, th));
          const sinT = Math.sin(tClamp);
          const fwdBlend = smooth01(dz, -0.35, 0.35);
          const legSpanScale = 0.55 + 0.45 * Math.pow(sinT, 0.5);
          const horizExtra = (backExtra * (1 - fwdBlend) + fwdExtra * fwdBlend) * legSpanScale;
          const rExtra = horizExtra * (1 - sinT * sinT) + topExtra * (sinT * sinT);
          const rBody = clearR + Math.max(0.055, rExtra);

          const zRef = axleZ + dz * (clearR + 0.06);
          const zOuter = axleZ + dz * rBody;
          thetaArr[ia] = th;
          dzArr[ia] = dz;
          dyArr[ia] = dy;
          rBodyArr[ia] = rBody;
          const bx = sampleUncarvedHalfW(zRef, 0.22, 0.56, 0.18);
          const bxOuter = sampleUncarvedHalfW(zOuter, 0.22, 0.56, 0.16);
          const ty = sampleGeoTopY(bodyGeo, zRef, 0.22);
          bodyXArr[ia] = isFinite(bx) && bx > 0.20 ? bx : fallbackX;
          bodyXOuterArr[ia] = isFinite(bxOuter) && bxOuter > 0.20 ? bxOuter : bodyXArr[ia];
          topYArr[ia] = isFinite(ty) && ty > 0.30 ? ty : fallbackTopY;
          const hRay = !isRear ? raycastHoodTopY(side * Math.max(0.24, bodyXArr[ia] - 0.055), zRef) : -Infinity;
          hoodAnchorYArr[ia] = isFinite(hRay) && hRay > 0.28 ? hRay : topYArr[ia] - 0.020;
        }
        smoothArray3pt(bodyXArr);
        smoothArray3pt(bodyXOuterArr);
        smoothArray3pt(topYArr);
        smoothArray3pt(hoodAnchorYArr);

        const axleBodyX = sampleUncarvedHalfW(axleZ, 0.22, 0.56);
        const tireOuterX = trackHalf + wheelWidth * 0.50;
        const tierMinOut = isWidebodyCar
          ? (isRear ? 0.048 : 0.034)
          : isSportFlareCar
            ? (isRear ? 0.032 : 0.022)
            : (isRear ? 0.020 : 0.014);
        const tierMaxOut = isWidebodyCar
          ? (isRear ? 0.105 : 0.090)
          : isSportFlareCar
            ? (isRear ? 0.088 : 0.075)
            : (isRear ? 0.078 : 0.068);
        const tireCoverPad = isWidebodyCar ? 0.016 : isSportFlareCar ? 0.012 : 0.008;
        const baseTargetOuterX = Math.max(axleBodyX + tierMinOut, Math.min(tireOuterX + tireCoverPad, axleBodyX + tierMaxOut));
        const targetOuterX = Math.max(axleBodyX + 0.012, baseTargetOuterX + delta * 0.85);

        // 1) Closed-dome 11-station curved fender shell (buried inboard root -> convex bent arch -> rolled wheel lip)
        const fPos = [];
        const fIdx = [];
        const nStations = 11;
        for (let ir = 0; ir < nStations; ir++) {
          for (let ia = 0; ia <= segA; ia++) {
            const th = thetaArr[ia];
            const dz = dzArr[ia];
            const dy = dyArr[ia];
            const bx = bodyXArr[ia];
            const bxOuter = bodyXOuterArr[ia];
            const rBody = rBodyArr[ia];
            const topY = topYArr[ia];
            const hoodY = hoodAnchorYArr[ia];
            const tClamp = Math.max(0, Math.min(Math.PI, th));
            const sinT = Math.sin(tClamp);

            const legEase = isWidebodyCar
              ? (0.28 + 0.72 * Math.pow(sinT, 0.55))
              : (0.18 + 0.82 * Math.pow(sinT, 0.58));
            const xLip = Math.max(bx + 0.008, bx + (targetOuterX - bx) * legEase);

            const yIr2 = Math.max(
              yBot,
              Math.max(cutCenterY + dy * (clearR + 0.022), Math.min(topY - 0.012, cutCenterY + dy * rBody))
            );
            const yBuried = Math.max(yBot, Math.min(hoodY - 0.055, yIr2 - 0.050));
            const rBuried = Math.max(clearR + 0.032, rBody * 0.94);

            let xAbs, vy, vz;
            if (ir === 0) {
              xAbs = Math.max(0.24, Math.min(bxOuter - 0.085, wheelWellWallX - 0.025));
              vy = yBuried;
              vz = axleZ + dz * rBuried;
            } else if (ir === 1) {
              xAbs = Math.max(0.26, bxOuter - 0.045);
              vy = yBuried * 0.35 + yIr2 * 0.65;
              vz = axleZ + dz * (rBuried * 0.45 + rBody * 0.55);
            } else if (ir <= 7) {
              const u = (ir - 2) / 5;
              const bxHere = bxOuter * (1 - u) + bx * u;
              const xShoulder = bxOuter - 0.020;
              const xLipHere = Math.max(bxHere + 0.008, bxHere + (targetOuterX - bxHere) * legEase);
              const xCurve = 0.52 * Math.sin(u * Math.PI * 0.5) + 0.48 * (u * u * (3 - 2 * u));
              xAbs = xShoulder + (xLipHere - xShoulder) * xCurve;
              const rCurve = 1.0 - Math.pow(u, 1.32);
              const r = (clearR + 0.016) + (rBody - (clearR + 0.016)) * rCurve;
              const crownLift = (isWidebodyCar ? 0.012 : 0.008) * Math.sin(u * Math.PI) * sinT;
              const yTarget = Math.max(yBot, cutCenterY + dy * (clearR + 0.016));
              const uBlend = Math.pow(u, 1.25);
              vy = Math.max(yBot, yIr2 * (1 - uBlend) + yTarget * uBlend + crownLift);
              vz = axleZ + dz * r;
              if (ir >= 5 && vy > yBot + 0.005) {
                const dzLocal = vz - axleZ;
                const dyLocal = vy - cutCenterY;
                const rNow = Math.hypot(dzLocal, dyLocal);
                if (rNow > 1e-4 && rNow < clearR + 0.008) {
                  const sc = (clearR + 0.008) / rNow;
                  vz = axleZ + dzLocal * sc;
                  vy = Math.max(yBot, cutCenterY + dyLocal * sc);
                }
              }
            } else if (ir === 8) {
              const r = clearR + 0.005;
              xAbs = xLip - 0.008;
              vy = Math.max(yBot, cutCenterY + dy * r);
              vz = axleZ + dz * r;
            } else if (ir === 9) {
              const r = clearR;
              xAbs = xLip - 0.028;
              vy = Math.max(yBot, cutCenterY + dy * r);
              vz = axleZ + dz * r;
            } else {
              const r = clearR - 0.008;
              xAbs = Math.max(0.26, Math.min(bx - 0.095, wheelWellWallX - 0.015));
              vy = Math.max(yBot, cutCenterY + dy * r);
              vz = axleZ + dz * r;
            }
            fPos.push(side * xAbs, vy, vz);
          }
        }
        for (let ir = 0; ir < nStations - 1; ir++) {
          for (let ia = 0; ia < segA; ia++) {
            const a0 = ir * stride + ia;
            const a1 = a0 + 1;
            const b0 = (ir + 1) * stride + ia;
            const b1 = b0 + 1;
            if (side > 0) {
              fIdx.push(a0, a1, b0, a1, b1, b0);
            } else {
              fIdx.push(a0, b0, a1, a1, b0, b1);
            }
          }
        }
        const flareGeo = new THREE.BufferGeometry();
        flareGeo.setAttribute('position', new THREE.Float32BufferAttribute(fPos, 3));
        flareGeo.setIndex(fIdx);
        flareGeo.computeVertexNormals();
        const flareMesh = new THREE.Mesh(flareGeo, bodyMat);
        flareMesh.castShadow = true;
        bodyTilt.add(flareMesh);

        // 2) Deep recessed dark inner wheelhouse arch liner sealing into carved wheel well (skipped on AI low-spec)
        if (!aiLowSpec) {
          const lPos = [];
          const lIdx = [];
          for (let ir = 0; ir < 2; ir++) {
            for (let ia = 0; ia <= segA; ia++) {
              const th = thetaArr[ia];
              const dz = dzArr[ia];
              const dy = dyArr[ia];
              const bx = bodyXArr[ia];
              const tClamp = Math.max(0, Math.min(Math.PI, th));
              const sinT = Math.sin(tClamp);
              const legEase = isWidebodyCar
                ? (0.56 + 0.44 * Math.pow(sinT, 0.62))
                : (0.48 + 0.52 * Math.pow(sinT, 0.65));
              const xLip = Math.max(bx + 0.010, bx + (targetOuterX - bx) * legEase);
              const r = ir === 0 ? clearR - 0.002 : clearR - 0.020;
              const xAbs = ir === 0 ? xLip - 0.026 : Math.max(0.24, wheelWellWallX - 0.010);
              const vy = Math.max(yBot - 0.01, cutCenterY + dy * r);
              const vz = axleZ + dz * r;
              lPos.push(side * xAbs, vy, vz);
            }
          }
          for (let ia = 0; ia < segA; ia++) {
            const a0 = ia;
            const a1 = ia + 1;
            const b0 = stride + ia;
            const b1 = stride + ia + 1;
            if (side > 0) {
              lIdx.push(a0, a1, b0, a1, b1, b0);
            } else {
              lIdx.push(a0, b0, a1, a1, b0, b1);
            }
          }
          const linerGeo = new THREE.BufferGeometry();
          linerGeo.setAttribute('position', new THREE.Float32BufferAttribute(lPos, 3));
          linerGeo.setIndex(lIdx);
          linerGeo.computeVertexNormals();
          bodyTilt.add(new THREE.Mesh(linerGeo, rubberMat));

          const backingGeo = new THREE.CircleGeometry(clearR + 0.008, lowSpec ? 10 : 16, 0, Math.PI);
          const backingMesh = new THREE.Mesh(backingGeo, rubberMat);
          backingMesh.position.set(side * Math.max(0.24, wheelWellWallX), Math.max(yBot + 0.02, cutCenterY - 0.04), axleZ);
          backingMesh.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
          bodyTilt.add(backingMesh);
        }
      };

      [
        { side: 1,  z: frontZ, delta: fenderFrontDelta, isRear: false },
        { side: -1, z: frontZ, delta: fenderFrontDelta, isRear: false },
        { side: 1,  z: rearZ,  delta: fenderRearDelta,  isRear: true },
        { side: -1, z: rearZ,  delta: fenderRearDelta,  isRear: true }
      ].forEach((wp) => {
        buildCurvedFrameFender(wp.side, wp.z, wp.delta, wp.isRear);
      });
    }

    // Lower side skirts (dynamically bounded between front & rear wheel wells!), mid-engine side intakes & mirrors
    const skirtBackZ = rearZ + wheelRadius + 0.05;
    const skirtFrontZ = frontZ - wheelRadius - 0.05;
    const skirtLen = Math.max(0.85, skirtFrontZ - skirtBackZ);
    const skirtMidZ = (skirtBackZ + skirtFrontZ) * 0.5;
    const skirtMat = isStandard ? bodyMat : id === 'ioniq6n' ? glossBlackMat : carbonMat;
    const skirtY = isStandard ? 0.23 : 0.19;
    const bodySideX = sampleGeoHalfW(bodyGeo, skirtMidZ, 0.16, 0.46);
    const skirtW = isExtreme ? 0.17 : 0.145;
    const skirtCenterX = bodySideX + skirtW * 0.5 - 0.068;
    const mirrorZ = glassFrontZ - 0.32;
    const mirrorDoorTopY = sampleGeoTopY(bodyGeo, mirrorZ, 0.18);
    const mirrorDoorX = sampleGeoHalfW(bodyGeo, mirrorZ, mirrorDoorTopY - 0.075, mirrorDoorTopY + 0.01);
    const mirrorBaseY = mirrorDoorTopY + 0.012;
    const mirrorHousingX = mirrorDoorX + 0.088;
    const intakeZ = Math.max(rearZ + 0.48, Math.min(0, -len * 0.12));
    const intakeSideX = sampleGeoHalfW(bodyGeo, intakeZ, 0.35, 0.65);

    if (!isGhost) {
      [-1, 1].forEach((side) => {
        const skirtH = id === 'ioniq6n' ? 0.098 : (isStandard ? 0.082 : 0.068);
        const skirt = new THREE.Mesh(
          new THREE.BoxGeometry(skirtW, skirtH, skirtLen),
          skirtMat
        );
        skirt.position.set(side * skirtCenterX, skirtY, skirtMidZ);
        bodyTilt.add(skirt);

        // Authentic mid-engine side air intakes ONLY on true mid-engine cars (Huracan & Exige)
        if (isMidWedge) {
          const iH = isExtreme ? 0.22 : 0.19;
          const iLen = 0.46;
          const intakeFrame = new THREE.Mesh(new THREE.BoxGeometry(0.048, iH, iLen), carbonMat);
          intakeFrame.position.set(side * (intakeSideX - 0.018), 0.47, intakeZ);
          const intakeMouth = new THREE.Mesh(new THREE.BoxGeometry(0.018, iH * 0.72, iLen * 0.78), rubberMat);
          intakeMouth.position.set(side * (intakeSideX + 0.004), 0.47, intakeZ);
          bodyTilt.add(intakeFrame, intakeMouth);
        }

        // V25.2 Sculpted Aerodynamic Teardrop Side Mirrors (deep door-shoulder root + mounting plinth + curved shell)
        const mirGrp = new THREE.Group();
        mirGrp.position.set(side * mirrorHousingX, mirrorBaseY + 0.032, mirrorZ - 0.012);
        mirGrp.rotation.y = side * -0.18;

        const mirPedPts = [
          new THREE.Vector3(-side * 0.145, -0.052, 0.022),
          new THREE.Vector3(-side * 0.068, -0.026, 0.008),
          new THREE.Vector3(-side * 0.010, -0.004, 0.0)
        ];
        const pedCurve = new THREE.CatmullRomCurve3(mirPedPts);
        const pedMesh = new THREE.Mesh(new THREE.TubeGeometry(pedCurve, 8, 0.016, 7, false), carbonMat);
        mirGrp.add(pedMesh);

        const mirMountBase = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.024, 0.056), glossBlackMat);
        mirMountBase.position.set(-side * 0.088, -0.036, 0.015);
        mirGrp.add(mirMountBase);

        // V25.3 Aerodynamic Front-Facing Half-Dome Mirror Shell (ZERO rear dome poke-through!)
        const shellGeo = new THREE.SphereGeometry(0.066, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54);
        shellGeo.rotateX(Math.PI * 0.5); // Dome faces +Z (front); open rim terminates cleanly at z = -0.0087m
        shellGeo.scale(1.26, 0.64, 1.05);
        const mirShellMat = id === 'gtr'
          ? new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.35, roughness: 0.24 })
          : id === 'ioniq6n'
            ? glossBlackMat
            : bodyMat;
        const shellMesh = new THREE.Mesh(shellGeo, mirShellMat);
        shellMesh.castShadow = true;
        mirGrp.add(shellMesh);

        // Flush gloss-black rear bezel housing cap (seals open back of half-dome cleanly)
        const trimRim = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.066, 0.012, 20), glossBlackMat);
        trimRim.rotation.x = Math.PI * 0.5;
        trimRim.scale.set(1.25, 0.635, 1.0);
        trimRim.position.set(0, 0, -0.009);
        // Flat crisp silver-blue reflective mirror glass (seated cleanly behind bezel at z = -0.016m -> ZERO protrusion!)
        const mirGlassMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.96, roughness: 0.04, envMapIntensity: 2.2 });
        const mirGlass = new THREE.Mesh(new THREE.CircleGeometry(0.056, 20), mirGlassMat);
        mirGlass.rotation.y = Math.PI;
        mirGlass.scale.set(1.23, 0.61, 1.0);
        mirGlass.position.set(0, 0, -0.016);
        // Subtle front-embedded amber LED turn indicator curving across mirror nose
        const ledCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-side * 0.032, -0.002, 0.062),
          new THREE.Vector3(side * 0.008, -0.002, 0.069),
          new THREE.Vector3(side * 0.048, -0.001, 0.057)
        ]);
        const turnLed = new THREE.Mesh(new THREE.TubeGeometry(ledCurve, 8, 0.0042, 6, false), amberLightMat);
        mirGrp.add(trimRim, mirGlass, turnLed);

        if (id === 'm4') {
          // Iconic sculpted BMW M winglet horn seamlessly integrated on inner top edge
          const hornCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-side * 0.025, 0.032, 0.005),
            new THREE.Vector3(-side * 0.068, 0.056, 0.002),
            new THREE.Vector3(-side * 0.085, 0.034, 0.008)
          ]);
          mirGrp.add(new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 8, 0.012, 6, false), carbonMat));
        }
        bodyTilt.add(mirGrp);
      });
    }

    // 4. V26.4 Sleek Compact Bumper-Hugging Front Splitter, Subtle Winglets, Curved Grille & 3D Headlights
    const splitterScale = Math.max(0, Math.min(1.5, style.splitterScale !== undefined ? Number(style.splitterScale) : 1.0));
    const frontBumperBotY = (lowerProfile && lowerProfile[1] && lowerProfile[1][1]) ? lowerProfile[1][1] : 0.22;
    const splitterY = Math.max(0.202, frontBumperBotY - 0.008);
    const frontValenceZ = sampleGeoFrontZ(bodyGeo, Math.max(0.24, frontBumperBotY + 0.02), 0.08);
    const frontBumperHalfW = sampleGeoHalfW(bodyGeo, frontValenceZ - 0.16, Math.max(0.19, frontBumperBotY - 0.02), frontBumperBotY + 0.14);
    const hasFrontSplitter = splitterScale > 0.05 && (!isStandard || splitterScale > 1.05);
    // Hugs actual front bumper contour with only a sleek +1.0..2.2cm carbon lip reveal (no oversized snowplow shelf!)
    const spWedgeScale = noseTaperMult > 1.75
      ? Math.max(0.58, 1.0 - (noseTaperMult - 1.75) * 0.19)
      : 1.0;
    const fLipSweep = noseSweep * (noseTaperMult > 1.75 ? 1.06 : 0.90);
    const spHalfW = (frontBumperHalfW + (isExtreme ? 0.020 : 0.010) * splitterScale) * spWedgeScale;
    const spFrontLead = (isExtreme ? 0.032 : 0.022) * Math.max(0.50, splitterScale);
    if (hasFrontSplitter) {
      const spShape = new THREE.Shape();
      const segSp = 18;
      const spBackZ = frontValenceZ - (isExtreme ? 0.24 : 0.19);
      spShape.moveTo(-spHalfW, spBackZ);
      for (let i = 0; i <= segSp; i++) {
        const s = (i / segSp) * 2 - 1;
        const x = s * spHalfW;
        const xN = Math.min(1.0, Math.abs(x) / Math.max(0.4, wid * 0.455));
        const cornerTuck = 0.014 * Math.pow(Math.abs(s), 4);
        const zEdge = frontValenceZ + spFrontLead - fLipSweep * xN * xN - cornerTuck;
        spShape.lineTo(x, zEdge);
      }
      spShape.lineTo(spHalfW, spBackZ);
      spShape.closePath();
      const spGeo = new THREE.ExtrudeGeometry(spShape, {
        depth: 0.013,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.003,
        bevelThickness: 0.003
      });
      spGeo.rotateX(Math.PI * 0.5);
      const splitter = new THREE.Mesh(spGeo, carbonMat);
      splitter.position.set(0, splitterY, 0);
      bodyTilt.add(splitter);
    }

    if (!isGhost && hasFrontSplitter && splitterScale > 0.30 && (isExtreme || id === 'exige' || splitterScale >= 1.25)) {
      const wScale = Math.min(1.18, splitterScale);
      const wH = 0.056 * wScale;
      const wLen = 0.135 * wScale;
      const wProf = [
        [-wLen * 0.52, 0.0],
        [wLen * 0.48, 0.0],
        [wLen * 0.24, wH * 0.35],
        [-wLen * 0.46, wH],
        [-wLen * 0.52, wH * 0.85]
      ];
      const wGeo = createBeveledProfileGeo(wProf, 0.012, 0.002, 0.003, 1);
      const wingletZ = frontValenceZ - noseSweep * 0.88 - 0.075;
      [-1, 1].forEach((side) => {
        const winglet = new THREE.Mesh(wGeo, carbonMat);
        winglet.position.set(side * (spHalfW - 0.006), splitterY - 0.008, wingletZ);
        bodyTilt.add(winglet);
      });
    }

    const buildPerimeterSkirt = (evalFn, segU, segV, zBack, zFront, radialFlare) => {
      const uvs = [];
      for (let i = 0; i < segU; i++) uvs.push([i / segU, 0]);
      for (let j = 0; j < segV; j++) uvs.push([1, j / segV]);
      for (let i = segU; i > 0; i--) uvs.push([i / segU, 1]);
      for (let j = segV; j > 0; j--) uvs.push([0, j / segV]);
      const n = uvs.length;
      const backPts = new Array(n);
      const frontPts = new Array(n);
      let cx = 0;
      let cy = 0;
      for (let k = 0; k < n; k++) {
        const pB = evalFn(uvs[k][0], uvs[k][1], zBack);
        const pF = evalFn(uvs[k][0], uvs[k][1], zFront);
        backPts[k] = pB;
        frontPts[k] = pF;
        cx += pB.x;
        cy += pB.y;
      }
      cx /= n;
      cy /= n;
      const flare = radialFlare !== undefined ? radialFlare : 0.0045;
      const pos = new Float32Array(n * 2 * 3);
      const indices = [];
      for (let k = 0; k < n; k++) {
        const b = backPts[k];
        const f = frontPts[k];
        const dx = b.x - cx;
        const dy = b.y - cy;
        const d = Math.hypot(dx, dy) || 1;
        const bi = k * 2;
        const fi = k * 2 + 1;
        pos[bi * 3] = b.x + (dx / d) * flare;
        pos[bi * 3 + 1] = b.y + (dy / d) * flare;
        pos[bi * 3 + 2] = b.z;
        pos[fi * 3] = f.x;
        pos[fi * 3 + 1] = f.y;
        pos[fi * 3 + 2] = f.z;
      }
      for (let k = 0; k < n; k++) {
        const kn = (k + 1) % n;
        const b0 = k * 2;
        const f0 = k * 2 + 1;
        const b1 = kn * 2;
        const f1 = kn * 2 + 1;
        indices.push(b0, f0, f1, b0, f1, b1);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const grilleBezelMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: 0x151a24,
          metalness: 0.38,
          roughness: 0.28,
          side: THREE.DoubleSide
        });

    const buildCurvedFrontIntake = (xMin, xMax, yLo, yHi, topTaperFrac, addSlat, kind) => {
      if (!hasFascia || isGhost) return;
      const segU = 12;
      const segV = 4;
      const midX = (xMin + xMax) * 0.5;
      const halfSpanX = (xMax - xMin) * 0.5;
      const evalPt = (u, v, zLift) => {
        const s = u * 2 - 1;
        const taper = 1 - (topTaperFrac || 0) * v;
        const px = midX + s * halfSpanX * taper;
        const py = yLo + (yHi - yLo) * v;
        const hit = projectPointOntoFront(px, py);
        return new THREE.Vector3(hit.x, hit.y, hit.z + (zLift || 0));
      };

      const gKind = kind || (addSlat ? 'center' : 'side');
      const gAsset =
        gKind === 'panamericana'
          ? ApexGP.FasciaAssets.getPanamericanaGrille(id)
          : gKind === 'kidney_l' || gKind === 'kidney_r'
            ? ApexGP.FasciaAssets.getKidneyGrille(id, gKind === 'kidney_r' ? 1 : -1)
            : gKind === 'center'
              ? ApexGP.FasciaAssets.getCenterGrille(id)
              : ApexGP.FasciaAssets.getSideIntake(id);
      const gMat = new THREE.MeshStandardMaterial({
        map: gAsset.map,
        bumpMap: gAsset.bumpMap || null,
        bumpScale: 0.0045,
        emissive: gAsset.emissiveMap ? 0xffffff : 0x000000,
        emissiveMap: gAsset.emissiveMap || null,
        emissiveIntensity: gAsset.emissiveMap ? 1.25 : 0,
        transparent: true,
        alphaTest: 0.05,
        metalness: 0.24,
        roughness: 0.50,
        envMapIntensity: 1.05,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      const gTaperLift = noseTaperMult > 1.75 ? Math.min(0.014, (noseTaperMult - 1.75) * 0.008) : 0.0;
      const meshGeo = buildParametricSurface(segU, segV, (u, v) => evalPt(u, v, 0.0042 + gTaperLift), false);
      bodyTilt.add(new THREE.Mesh(meshGeo, gMat));
      if (!isGhost) {
        // Slim 5.5mm beveled perimeter rim creating crisp 1.3mm recessed frame (ZERO bulky plastic box)
        const rimGeo = buildPerimeterSkirt(evalPt, segU, segV, -0.004, 0.0055 + gTaperLift, 0.003);
        bodyTilt.add(new THREE.Mesh(rimGeo, grilleBezelMat));
        if (gKind === 'side') {
          const fKind = gAsset.fogKind || 'none';
          if (fKind === 'horiz_led') {
            // GT-R R35: surface-conforming 3D horizontal LED fog/DRL bar inside upper-mid side intake
            const fogHousingGeo = buildParametricSurface(
              6,
              2,
              (lu, lv) => evalPt(0.14 + lu * 0.72, 0.55 + lv * 0.18, 0.0054),
              false
            );
            bodyTilt.add(new THREE.Mesh(fogHousingGeo, grilleBezelMat));
            const sideFogLedMat = new THREE.MeshStandardMaterial({
              color: 0xffffff,
              emissive: 0xe0f2fe,
              emissiveIntensity: 2.2,
              roughness: 0.08
            });
            const fogLedGeo = buildParametricSurface(
              6,
              2,
              (lu, lv) => evalPt(0.17 + lu * 0.66, 0.58 + lv * 0.11, 0.0068),
              false
            );
            bodyTilt.add(new THREE.Mesh(fogLedGeo, sideFogLedMat));
          } else if (fKind === 'slim_top_led') {
            // 911 GT3 RS: slim upper horizontal LED position/DRL strip
            const fogLedMat = new THREE.MeshStandardMaterial({
              color: 0xffffff,
              emissive: 0xe0f2fe,
              emissiveIntensity: 2.0,
              roughness: 0.08
            });
            const fogLedGeo = buildParametricSurface(
              6,
              2,
              (lu, lv) => evalPt(0.16 + lu * 0.68, 0.73 + lv * 0.08, 0.0066),
              false
            );
            bodyTilt.add(new THREE.Mesh(fogLedGeo, fogLedMat));
          } else if (fKind === 'vert_led') {
            // MX-5: slim vertical LED fog/DRL bar inside side intake
            const fogLedMat = new THREE.MeshStandardMaterial({
              color: 0xffffff,
              emissive: 0xe0f2fe,
              emissiveIntensity: 2.0,
              roughness: 0.08
            });
            const fogLedGeo = buildParametricSurface(
              2,
              6,
              (lu, lv) => evalPt(0.44 + lu * 0.12, 0.20 + lv * 0.60, 0.0066),
              false
            );
            bodyTilt.add(new THREE.Mesh(fogLedGeo, fogLedMat));
          } else if (
            fKind === 'round_rally' ||
            fKind === 'round_fog' ||
            fKind === 'round_fin' ||
            fKind === 'round_amber_combo'
          ) {
            // Real-car 3D compact round fog pod (WRX golden rally / Boss 5.0 / Hellcat / GT86 / RX-7)
            const fp = evalPt(0.50, 0.50, 0.0062);
            const fogR = fKind === 'round_rally' ? 0.031 : 0.025;
            const isRallyYellow = fKind === 'round_rally';
            const fogPod = new THREE.Group();
            fogPod.position.copy(fp);
            fogPod.rotation.y = (midX > 0 ? 1 : -1) * 0.10;
            const bezel = new THREE.Mesh(new THREE.TorusGeometry(fogR, 0.0044, 8, 18), rimMat);
            bezel.position.z = 0.001;
            const fogLensMat = new THREE.MeshStandardMaterial({
              color: isRallyYellow ? 0xfef08a : 0xffffff,
              emissive: isRallyYellow ? 0xfacc15 : 0xfef9c3,
              emissiveIntensity: 1.9,
              roughness: 0.08
            });
            const lensGeo = new THREE.SphereGeometry(fogR * 0.86, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
            lensGeo.rotateX(Math.PI * 0.5);
            const lens = new THREE.Mesh(lensGeo, fogLensMat);
            lens.scale.set(1, 1, 0.34);
            fogPod.add(bezel, lens);
            if (fKind === 'round_amber_combo') {
              const ambPt = evalPt(midX > 0 ? 0.82 : 0.18, 0.50, 0.0066);
              const ambStrip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.028, 0.006), amberLightMat);
              ambStrip.position.copy(ambPt);
              ambStrip.rotation.y = (midX > 0 ? 1 : -1) * 0.12;
              bodyTilt.add(ambStrip);
            }
            bodyTilt.add(fogPod);
          }
        }
      }
    };

    // Main center sport radiator intake (F82 M4 also uses lower central honeycomb air dam below twin kidneys!)
    {
      const grHalfW = wid * (isMidWedge ? 0.22 : isMuscle ? 0.24 : 0.225);
      const grYLo = isMidWedge ? 0.225 : 0.245;
      const grYHi = Math.min(yBotAdj - (id === 'm4' || id === 'a45' ? 0.032 : 0.022), isMuscle ? 0.42 : isMidWedge ? 0.345 : 0.385);
      if (grYHi - grYLo > 0.065) {
        buildCurvedFrontIntake(-grHalfW, grHalfW, grYLo, grYHi, isMuscle ? 0.06 : 0.14, true);
      }
    }

    const hlTint = style.headlightTint || 'clear';
    const isYellowHl = hlTint === 'yellow';
    const isSmokeHl = hlTint === 'smoke';

    // V25.1 Deep-Pocket Forward-Aimed 3D Optical Headlamp Materials (ZERO flat stickers, ZERO upward-pointing cones!)
    const hlCavityMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: 0x070a10,
          metalness: 0.38,
          roughness: 0.52,
          side: THREE.DoubleSide
        });
    const hlBarrelMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: 0x1e2532,
          metalness: 0.82,
          roughness: 0.24,
          envMapIntensity: 1.5,
          side: THREE.DoubleSide
        });
    const hlChromeMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: isSmokeHl ? 0x64748b : 0xf1f5f9,
          metalness: 0.96,
          roughness: 0.08,
          envMapIntensity: 2.1
        });
    const hlProjGlassMat = isGhost
      ? bodyMat
      : new THREE.MeshPhysicalMaterial({
          color: isYellowHl ? 0xfef08a : 0xe0f2fe,
          emissive: isYellowHl ? 0xfacc15 : 0xbae6fd,
          emissiveIntensity: isSmokeHl ? 0.65 : 1.05,
          metalness: 0.06,
          roughness: 0.03,
          clearcoat: 1.0,
          clearcoatRoughness: 0.02,
          envMapIntensity: 2.4
        });
    const hlCoreLedMat = isGhost
      ? headLightMat
      : new THREE.MeshStandardMaterial({
          color: isYellowHl ? 0xfef9c3 : 0xffffff,
          emissive: isYellowHl ? 0xfacc15 : 0xf0f9ff,
          emissiveIntensity: isSmokeHl ? 2.0 : 2.9,
          roughness: 0.08
        });
    const hlDrlMat = isGhost
      ? headLightMat
      : new THREE.MeshStandardMaterial({
          color: isYellowHl ? 0xfef08a : 0xffffff,
          emissive: isYellowHl ? 0xfacc15 : isSmokeHl ? 0xbae6fd : 0xf0f9ff,
          emissiveIntensity: isSmokeHl ? 1.85 : isYellowHl ? 2.55 : 2.50,
          roughness: 0.10
        });
    const hlLaserBlueMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 2.3,
          roughness: 0.14
        });
    const hlFritMat = isGhost
      ? bodyMat
      : new THREE.MeshPhysicalMaterial({
          color: 0x090c12,
          metalness: 0.20,
          roughness: 0.18,
          clearcoat: 0.9
        });
    // Shared Forward-Aimed Precision Cylindrical Projector Lens + Core Disc (surface-mounted 3D fascia)
    const projBackGeo = new THREE.CircleGeometry(0.028, 16);
    const projLensGeo = new THREE.SphereGeometry(0.024, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    projLensGeo.rotateX(Math.PI * 0.5);

    let hlBackMat = null;
    let hlHousingMat = null;
    let hlCoverFritMat = null;
    let surfProjBarrelGeo = null;
    let surfProjShroudGeo = null;
    if (hasFascia && !isGhost) {
      const hlBackAsset = ApexGP.FasciaAssets.getHeadlightBacking(id, hlTint);
      const hlCoverAsset = ApexGP.FasciaAssets.getHeadlightCoverFrit(id, hlTint);
      hlBackMat = new THREE.MeshStandardMaterial(
        isSharpHl && hlBackAsset.emissiveMap
          ? {
              map: hlBackAsset.map,
              emissive: 0xffffff,
              emissiveMap: hlBackAsset.emissiveMap,
              emissiveIntensity: isSmokeHl ? 0.85 : 0.96,
              metalness: 0.35,
              roughness: 0.24,
              polygonOffset: true,
              polygonOffsetFactor: -2,
              polygonOffsetUnits: -2
            }
          : {
              map: hlBackAsset.map,
              metalness: 0.35,
              roughness: 0.28,
              polygonOffset: true,
              polygonOffsetFactor: -2,
              polygonOffsetUnits: -2
            }
      );
      hlHousingMat = new THREE.MeshPhysicalMaterial({
        color: 0x090c12,
        metalness: 0.22,
        roughness: 0.16,
        clearcoat: 0.9,
        side: THREE.DoubleSide
      });
      hlCoverFritMat = new THREE.MeshPhysicalMaterial({
        map: hlCoverAsset.map,
        metalness: 0.06,
        roughness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        envMapIntensity: 2.6
      });
      surfProjBarrelGeo = new THREE.CylinderGeometry(0.031, 0.028, 0.015, 16, 1, true);
      surfProjBarrelGeo.rotateX(Math.PI * 0.5);
      surfProjShroudGeo = new THREE.TorusGeometry(0.030, 0.0045, 8, 18);
    }

    [-1, 1].forEach((side) => {
      // Sleek curved surface-conforming side brake cooling intake (replaces protruding black brick!)
      const dXIn = side > 0 ? wid * 0.265 : -wid * 0.395;
      const dXOut = side > 0 ? wid * 0.395 : -wid * 0.265;
      const dYLo = isMidWedge ? 0.23 : 0.25;
      const dYHi = Math.min(yBotAdj - 0.026, isMidWedge ? 0.335 : 0.365);
      if (dYHi - dYLo > 0.055) {
        buildCurvedFrontIntake(dXIn, dXOut, dYLo, dYHi, 0.16, false, 'side');
      }

      // Evaluates exact flush un-recessed outer nose point for normalized headlight coords (u, v in [0, 1])
      const hlTaperLift = noseTaperMult > 1.75 ? Math.min(0.015, (noseTaperMult - 1.75) * 0.009) : 0.0;
      const evalHlOuter = (u, v, zOffset) => {
        const uC = Math.max(0, Math.min(1, u));
        const [vMin, vMax] = evalHlVBounds(uC);
        const vShaped = vMin + (vMax - vMin) * v;
        const targetX = side * wid * (hlXIn + (hlXOut - hlXIn) * u);
        const targetY = Math.min(
          hoodTopY - 0.010,
          yBotAdj + (yTopAdj - yBotAdj) * vShaped + hlRiseOut * uC * uC
        );
        const hit = projectPointOntoFront(targetX, targetY);
        const lift = (zOffset || 0) >= 0 ? hlTaperLift : 0;
        return new THREE.Vector3(hit.x, hit.y, hit.z + (zOffset || 0) + lift);
      };

      const segU = isSharpHl ? 18 : 14;
      const segV = 8;
      if (hasFascia && hlBackMat) {
        // Surface-mounted 3D dual-layer parallax headlight pod for ALL 13 cars (ZERO body carving, sealed outer skirt, real 3D optics!)
        // Layer 1: Optical backing plate hugging smooth body surface (+2mm)
        const hlBackGeo = buildParametricSurface(segU, segV, (u, v) => evalHlOuter(u, v, 0.002), side < 0);
        bodyTilt.add(new THREE.Mesh(hlBackGeo, hlBackMat));

        if (!isGhost) {
          // Layer 2: Watertight beveled gloss-black housing collar (-6mm buried in fender paint -> +16mm lens lip, slimmer flush for sharp cars)
          const hlSkirtGeo = buildPerimeterSkirt(
            evalHlOuter,
            segU,
            segV,
            isSharpHl ? -0.005 : -0.006,
            isSharpHl ? 0.011 : 0.016,
            isSharpHl ? 0.0028 : 0.0045
          );
          bodyTilt.add(new THREE.Mesh(hlSkirtGeo, hlHousingMat));

          const addSurfProjector = (u, v, scale, hollowIntake) => {
            const sc = scale || 1.0;
            const pOuter = evalHlOuter(u, v, 0);
            const pod = new THREE.Group();
            pod.position.set(pOuter.x, pOuter.y, pOuter.z + (isSharpHl ? 0.0065 : 0.009));
            pod.rotation.y = side * (0.08 + u * 0.10);

            const barrel = new THREE.Mesh(surfProjBarrelGeo, hollowIntake ? hlCavityMat : hlBarrelMat);
            barrel.scale.set(sc, sc, 1);
            const shroud = new THREE.Mesh(surfProjShroudGeo, hlChromeMat);
            shroud.scale.setScalar(sc);
            shroud.position.z = 0.007;
            pod.add(barrel, shroud);

            if (!hollowIntake) {
              const backLed = new THREE.Mesh(projBackGeo, hlCoreLedMat);
              backLed.scale.setScalar(sc * 0.65);
              backLed.position.z = -0.003;
              const lens = new THREE.Mesh(projLensGeo, hlProjGlassMat);
              lens.scale.set(sc, sc, sc * 0.34);
              lens.position.z = 0.002;
              pod.add(backLed, lens);
            } else {
              const throat = new THREE.Mesh(projBackGeo, hlCavityMat);
              throat.scale.setScalar(sc * 0.88);
              throat.position.z = -0.004;
              pod.add(throat);
            }
            bodyTilt.add(pod);
          };

          const addSurfDrl = (uvPts, rx, ry, mat, zLift) => {
            const zOff = zLift !== undefined ? zLift : 0.011;
            const pts = uvPts.map(([u, v]) => evalHlOuter(u, v, zOff));
            addSweptTrim(
              pts,
              rx || 0.0046,
              ry || 0.0042,
              Math.max(10, uvPts.length * 6),
              6,
              mat || hlDrlMat,
              'up'
            );
          };

          const addSurfHaloRing = (u, v, ringR, tubeR, mat, scaleX, scaleY) => {
            const pOuter = evalHlOuter(u, v, 0.012);
            const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR || 0.032, tubeR || 0.0044, 8, 22), mat || hlDrlMat);
            ring.position.copy(pOuter);
            ring.rotation.y = side * (0.08 + u * 0.10);
            ring.scale.set(scaleX || 1, scaleY || 1, 0.45);
            bodyTilt.add(ring);
          };

          // Layer 3: All 15 Real-Car 3D Headlight Optical Signatures (inside +3..+15.5mm behind domed cover!)
          if (id === 'gtr') {
            addSurfProjector(0.26, 0.54, 0.62, false);
            addSurfProjector(0.50, 0.58, 0.68, false);
            addSurfProjector(0.74, 0.62, 0.70, false);
            const zUv = [[0.10, 0.24], [0.56, 0.24], [0.75, 0.38], [0.89, 0.76]];
            addSurfDrl(zUv, 0.0060, 0.0036, hlChromeMat, 0.007);
            addSurfDrl(zUv, 0.0050, 0.0046, hlDrlMat, 0.011);
            addSurfDrl([[0.88, 0.44], [0.94, 0.68]], 0.0034, 0.0028, amberLightMat, 0.0085);
          } else if (id === 'm4') {
            // BMW F90 / F-body Adaptive LED: dual projectors + centered flat-bottomed hexagonal Icon Corona DRLs + Laser blue accent + amber tick
            addSurfProjector(0.34, 0.50, 0.60, false);
            addSurfProjector(0.68, 0.50, 0.64, false);
            addSurfDrl([[0.12, 0.56], [0.18, 0.25], [0.46, 0.25], [0.50, 0.54]], 0.0044, 0.0036, hlDrlMat, 0.0086);
            addSurfDrl([[0.54, 0.54], [0.59, 0.25], [0.85, 0.27], [0.89, 0.60]], 0.0044, 0.0036, hlDrlMat, 0.0086);
            addSurfDrl([[0.05, 0.68], [0.35, 0.72]], 0.0024, 0.0020, hlDrlMat, 0.0080);
            addSurfDrl([[0.43, 0.77], [0.62, 0.79]], 0.0038, 0.0032, hlLaserBlueMat, 0.0086);
            addSurfDrl([[0.89, 0.68], [0.95, 0.74]], 0.0034, 0.0028, amberLightMat, 0.0082);
          } else if (id === 'a45') {
            // W177 A45 S: dual compact Multibeam projectors + sharp inverted-boomerang torch brow DRL + slim lower blade + amber tick
            addSurfProjector(0.42, 0.46, 0.58, false);
            addSurfProjector(0.70, 0.50, 0.62, false);
            addSurfDrl([[0.08, 0.36], [0.18, 0.74], [0.64, 0.82], [0.92, 0.72]], 0.0048, 0.0038, hlDrlMat, 0.0088);
            addSurfDrl([[0.22, 0.24], [0.74, 0.28]], 0.0030, 0.0026, hlDrlMat, 0.0082);
            addSurfDrl([[0.86, 0.46], [0.94, 0.62]], 0.0034, 0.0028, amberLightMat, 0.0082);
          } else if (id === 'gt3') {
            // Porsche 911 GT3 RS (992): deep central Bi-LED + satin-titanium ring + 4 angled PDLS+ DRL blades + outer amber pip
            addSurfProjector(0.50, 0.50, 0.88, false);
            addSurfHaloRing(0.50, 0.50, 0.044, 0.0038, hlChromeMat, 1.15, 0.88);
            [
              [0.27, 0.72, -0.42],
              [0.73, 0.72, 0.42],
              [0.27, 0.28, 0.42],
              [0.73, 0.28, -0.42]
            ].forEach(([pu, pv, rz]) => {
              const p = evalHlOuter(pu, pv, 0.011);
              const blade = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.010, 0.008), hlDrlMat);
              blade.position.copy(p);
              blade.rotation.y = side * 0.14;
              blade.rotation.z = side * rz;
              bodyTilt.add(blade);
            });
            addSurfDrl([[0.88, 0.46], [0.94, 0.54]], 0.0032, 0.0026, amberLightMat, 0.0085);
          } else if (id === 'huracan') {
            // Lamborghini Huracan STO: twin dark compact projectors + crisp 3D Double-Y DRL tubes + outer amber tick
            addSurfProjector(0.31, 0.52, 0.58, false);
            addSurfProjector(0.67, 0.54, 0.60, false);
            addSurfDrl([[0.10, 0.24], [0.33, 0.46], [0.48, 0.78]], 0.0052, 0.0044, hlDrlMat, 0.011);
            addSurfDrl([[0.33, 0.46], [0.47, 0.22]], 0.0046, 0.0040, hlDrlMat, 0.011);
            addSurfDrl([[0.52, 0.26], [0.74, 0.48], [0.90, 0.80]], 0.0052, 0.0044, hlDrlMat, 0.011);
            addSurfDrl([[0.74, 0.48], [0.87, 0.26]], 0.0046, 0.0040, hlDrlMat, 0.011);
            addSurfDrl([[0.88, 0.46], [0.94, 0.54]], 0.0030, 0.0026, amberLightMat, 0.0085);
          } else if (id === 'hellcat') {
            // Challenger SRT Hellcat: outer HID (white halo) + inner hollow Air-Catcher (crimson SRT halo) + slim chrome brow + amber bar
            addSurfProjector(0.72, 0.50, 0.80, false);
            addSurfProjector(0.28, 0.50, 0.76, true);
            const ringMatInner = isYellowHl
              ? hlDrlMat
              : new THREE.MeshStandardMaterial({
                  color: 0x7f1d1d,
                  emissive: 0xef4444,
                  emissiveIntensity: 1.65,
                  toneMapped: false
                });
            addSurfHaloRing(0.28, 0.50, 0.033, 0.0046, ringMatInner, 1.0, 0.92);
            addSurfHaloRing(0.72, 0.50, 0.035, 0.0046, hlDrlMat, 1.0, 0.92);
            addSurfDrl([[0.08, 0.86], [0.86, 0.86]], 0.0024, 0.0020, hlChromeMat, 0.0082);
            addSurfDrl([[0.90, 0.34], [0.94, 0.66]], 0.0034, 0.0028, amberLightMat, 0.0082);
          } else if (id === 'boss_v8') {
            // 2013 Mustang Boss 302 (S197 FL): large outer HID projector + 2 slanted LED accent bars (inner fluted amber reflector kept clean on backing texture)
            addSurfProjector(0.68, 0.50, 0.80, false);
            [0.27, 0.40].forEach((gu) => {
              addSurfDrl([[gu, 0.24], [gu + 0.05, 0.76]], 0.0052, 0.0042, hlDrlMat, 0.0088);
            });
          } else if (id === 'avante_n') {
            // CN7 FL: compact smoked dual-LED projectors + razor-thin upper DRL brow + dark-chrome separator + outer amber tick
            addSurfProjector(0.36, 0.42, 0.50, false);
            addSurfProjector(0.62, 0.46, 0.52, false);
            addSurfDrl([[0.02, 0.74], [0.36, 0.80], [0.72, 0.86], [0.96, 0.86]], 0.0044, 0.0034, hlDrlMat, 0.0085);
            addSurfDrl([[0.08, 0.62], [0.74, 0.68]], 0.0020, 0.0018, hlChromeMat, 0.0075);
            addSurfDrl([[0.85, 0.70], [0.95, 0.76]], 0.0032, 0.0028, amberLightMat, 0.008);
          } else if (id === 'ioniq6n') {
            // Hyundai IONIQ 6 N: sharp slit-eye housing with EXACTLY 4 distinct, bright, well-separated ice-white LED blocks per side
            const ledBlockW = 0.062;
            const ledBlockH = 0.017;
            const ledBlockD = 0.008;
            [0.18, 0.39, 0.61, 0.82].forEach((pu) => {
              const pv = 0.50 + (pu - 0.5) * 0.06;
              const pBack = evalHlOuter(pu, pv, 0.008);
              const pLed = evalHlOuter(pu, pv, 0.012);
              const bezel = new THREE.Mesh(
                new THREE.BoxGeometry(ledBlockW + 0.012, ledBlockH + 0.008, 0.006),
                glossBlackMat
              );
              bezel.position.copy(pBack);
              bezel.rotation.y = side * (0.10 + pu * 0.12);
              const ledBlock = new THREE.Mesh(
                new THREE.BoxGeometry(ledBlockW, ledBlockH, ledBlockD),
                hlCoreLedMat
              );
              ledBlock.position.copy(pLed);
              ledBlock.rotation.y = side * (0.10 + pu * 0.12);
              bodyTilt.add(bezel, ledBlock);
            });
            // Subtle thin chrome lower slit edge framing the 4 pixel LEDs
            addSurfDrl([[0.09, 0.22], [0.91, 0.28]], 0.0020, 0.0018, hlChromeMat, 0.007);
          } else if (id === 'wrx') {
            // VA WRX STI: focused central projector + bold razor-sharp C-clamp boomerang DRL + outer corner amber sidemarker
            addSurfProjector(0.58, 0.50, 0.72, false);
            addSurfDrl(
              [[0.72, 0.80], [0.34, 0.72], [0.11, 0.36], [0.30, 0.20], [0.72, 0.24]],
              0.0048,
              0.0040,
              hlDrlMat,
              0.0085
            );
            addSurfDrl([[0.84, 0.44], [0.92, 0.68]], 0.0040, 0.0034, amberLightMat, 0.008);
          } else if (id === 'rx7') {
            // FD3S 99-Spec / sleek fixed-kit: twin recessed projectors + slim upper brow + outer amber tick
            addSurfProjector(0.33, 0.48, 0.60, false);
            addSurfProjector(0.67, 0.50, 0.64, false);
            addSurfDrl([[0.10, 0.76], [0.50, 0.80], [0.88, 0.76]], 0.0040, 0.0032, hlDrlMat, 0.0085);
            addSurfDrl([[0.85, 0.44], [0.93, 0.62]], 0.0034, 0.0028, amberLightMat, 0.0082);
          } else if (id === 'exige') {
            // Lotus Exige S V6 Series 3: staggered twin projectors + swept S3 DRL strip + chrome diagonal crease
            addSurfProjector(0.38, 0.42, 0.56, false);
            addSurfProjector(0.66, 0.58, 0.60, false);
            addSurfDrl([[0.08, 0.26], [0.42, 0.22], [0.76, 0.38], [0.92, 0.68]], 0.0044, 0.0036, hlDrlMat, 0.0088);
            addSurfDrl([[0.18, 0.54], [0.54, 0.78]], 0.0022, 0.0018, hlChromeMat, 0.0072);
          } else if (id === 'mx5') {
            // ND Miata: single sharp Bi-LED central projector + sleek curved lower-outer DRL fang swoosh + outer amber turn jewel
            addSurfProjector(0.52, 0.50, 0.66, false);
            addSurfDrl([[0.08, 0.32], [0.34, 0.22], [0.68, 0.28], [0.85, 0.48]], 0.0036, 0.0032, hlDrlMat, 0.0085);
            addSurfDrl([[0.82, 0.58], [0.92, 0.72]], 0.0042, 0.0036, amberLightMat, 0.008);
          } else if (id === 'gt86') {
            // ZN6 GT86: outer-lower Bi-Xenon projector + iconic diagonal straight upper-inner LED DRL blade + subtle outer amber bar
            addSurfProjector(0.62, 0.46, 0.72, false);
            addSurfDrl([[0.07, 0.22], [0.32, 0.48], [0.58, 0.74], [0.76, 0.82]], 0.0052, 0.0028, hlChromeMat, 0.0068);
            addSurfDrl([[0.07, 0.22], [0.32, 0.48], [0.58, 0.74], [0.76, 0.82]], 0.0048, 0.0040, hlDrlMat, 0.0085);
            addSurfDrl([[0.85, 0.52], [0.93, 0.68]], 0.0034, 0.0030, amberLightMat, 0.008);
          } else {
            // S2K VTEC (AP2): inner high-beam lens + prominent center HID projector + authentic OUTER amber wrap-around corner + chrome bezel trim
            addSurfProjector(0.30, 0.46, 0.54, false);
            addSurfProjector(0.58, 0.52, 0.72, false);
            addSurfDrl([[0.78, 0.38], [0.92, 0.50]], 0.0046, 0.0040, amberLightMat, 0.008);
            addSurfDrl([[0.80, 0.58], [0.93, 0.70]], 0.0046, 0.0040, amberLightMat, 0.008);
            addSurfDrl([[0.12, 0.24], [0.74, 0.24]], 0.0024, 0.0022, hlChromeMat, 0.0075);
          }
        }

        // Layer 4: Outer curved clearcoat polycarbonate lens cover (flush sleek dome for sharp headlights)
        if (!lowSpec) {
          const hlCoverGeo = buildParametricSurface(
            segU,
            segV,
            (u, v) => {
              const dome = (isSharpHl ? 0.0065 : 0.011) * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
              return evalHlOuter(u, v, (isSharpHl ? 0.011 : 0.016) + dome);
            },
            side < 0
          );
          const hlCoverMesh = new THREE.Mesh(hlCoverGeo, hlCoverFritMat);
          hlCoverMesh.renderOrder = 5;
          bodyTilt.add(hlCoverMesh);
        }
      }
    });

    // V27.1 Sleek Compact Supercharger Bug-Catcher, Sloped STI Intercooler Scoop, or Mid-Engine V10 Glass Bay
    const hoodSpanStart = glassFrontZ + 0.16;
    const hoodSpanEnd = frontNoseZ - 0.26;
    const hoodMidZ = (hoodSpanStart + hoodSpanEnd) * 0.50;
    const blowerZ = Math.max(hoodSpanStart + 0.14, Math.min(hoodSpanEnd - 0.20, hoodMidZ - 0.06));
    const yBlBack = raycastHoodTopY(0, blowerZ - 0.20) > -Infinity ? raycastHoodTopY(0, blowerZ - 0.20) : sampleGeoTopY(bodyGeo, blowerZ - 0.20, 0.14);
    const yBlFront = raycastHoodTopY(0, blowerZ + 0.20) > -Infinity ? raycastHoodTopY(0, blowerZ + 0.20) : sampleGeoTopY(bodyGeo, blowerZ + 0.20, 0.14);
    const blowerY = (yBlBack + yBlFront) * 0.5;
    const blowerPitch = Math.atan2(yBlBack - yBlFront, 0.40);

    if (style.blowerScoop && !isGhost) {
      // Compact, realistic muscle-car supercharger bug-catcher (total height ~10.5cm, width 26cm, length 44cm!)
      const blowerGrp = new THREE.Group();
      blowerGrp.position.set(0, blowerY - 0.008, blowerZ);
      blowerGrp.rotation.x = blowerPitch;

      const castAlumMat = new THREE.MeshStandardMaterial({
        color: 0x2a303c,
        metalness: 0.78,
        roughness: 0.34,
        envMapIntensity: 1.4
      });
      const polishedChromeMat = new THREE.MeshStandardMaterial({
        color: 0xe6edf5,
        metalness: 0.96,
        roughness: 0.10,
        envMapIntensity: 2.1
      });
      const butterflyRedMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        metalness: 0.48,
        roughness: 0.24
      });

      // 1) Low-profile cast-aluminum blower manifold case + side cooling fins
      const baseCase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.052, 0.36), castAlumMat);
      baseCase.position.set(0, 0.022, -0.01);
      blowerGrp.add(baseCase);
      [-1, 1].forEach((side) => {
        for (let f = 0; f < 4; f++) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.007, 0.32), polishedChromeMat);
          rib.position.set(side * 0.122, 0.014 + f * 0.010, -0.01);
          blowerGrp.add(rib);
        }
      });

      // 2) Sculpted tapered low-profile bug-catcher scoop hat (aerodynamic beveled profile!)
      const hatProf = [
        [-0.22, 0.044],
        [0.20, 0.044],
        [0.21, 0.108],
        [0.09, 0.114],
        [-0.14, 0.094],
        [-0.22, 0.064]
      ];
      const hatGeo = createBeveledProfileGeo(hatProf, 0.25, 0.012, 0.014, 1, { curveSegments: 10, bevelSegments: 2 });
      const hatMesh = new THREE.Mesh(hatGeo, carbonMat);
      hatMesh.castShadow = true;
      blowerGrp.add(hatMesh);

      // 3) Polished chrome intake surround bezel + recessed dark plenum + 3 classic round red butterfly valves!
      const bezelFrame = new THREE.Mesh(new THREE.BoxGeometry(0.265, 0.070, 0.024), polishedChromeMat);
      bezelFrame.position.set(0, 0.078, 0.208);
      const throatRecess = new THREE.Mesh(new THREE.BoxGeometry(0.232, 0.050, 0.028), rubberMat);
      throatRecess.position.set(0, 0.078, 0.210);
      blowerGrp.add(bezelFrame, throatRecess);

      const valveGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.008, 14);
      valveGeo.rotateX(Math.PI * 0.5);
      [-0.068, 0, 0.068].forEach((vx) => {
        const disc = new THREE.Mesh(valveGeo, butterflyRedMat);
        disc.position.set(vx, 0.078, 0.217);
        disc.rotation.x = 0.22; // slightly cracked open racing throttle blades
        blowerGrp.add(disc);
      });

      // 4) Subtle front supercharger drive snout & serpentine pulley tucked cleanly under intake lip
      const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.09, 12), castAlumMat);
      snout.rotation.x = Math.PI * 0.5;
      snout.position.set(0, 0.026, 0.20);
      const pulley = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.018, 16), polishedChromeMat);
      pulley.rotation.x = Math.PI * 0.5;
      pulley.position.set(0, 0.026, 0.246);
      blowerGrp.add(snout, pulley);

      bodyTilt.add(blowerGrp);
    } else if (style.hoodScoop && !isGhost) {
      const scZBack = Math.max(hoodSpanStart + 0.04, hoodMidZ - 0.18);
      const scZFront = Math.min(hoodSpanEnd - 0.06, scZBack + 0.40);
      const scZMid = (scZBack + scZFront) * 0.5;
      const yScBack = raycastHoodTopY(0, scZBack) > -Infinity ? raycastHoodTopY(0, scZBack) : sampleGeoTopY(bodyGeo, scZBack, 0.14);
      const yScFront = raycastHoodTopY(0, scZFront) > -Infinity ? raycastHoodTopY(0, scZFront) : sampleGeoTopY(bodyGeo, scZFront, 0.14);
      const scPitch = Math.atan2(yScBack - yScFront, scZFront - scZBack);
      const scProf = [
        [-0.22, -0.02],
        [0.20, -0.02],
        [0.19, 0.062],
        [0.08, 0.072],
        [-0.21, 0.008]
      ];
      const scGeo = createBeveledProfileGeo(scProf, 0.48, 0.016, 0.022, 1);
      const wrxScoop = new THREE.Mesh(scGeo, bodyMat);
      wrxScoop.position.set(0, (yScBack + yScFront) * 0.5 - 0.005, scZMid);
      wrxScoop.rotation.x = scPitch;
      const wrxMouth = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.046, 0.04), rubberMat);
      wrxMouth.position.set(0, yScFront + 0.024, scZFront - 0.018);
      wrxMouth.rotation.x = scPitch;
      bodyTilt.add(wrxScoop, wrxMouth);
    } else if (isMidWedge && !isGhost) {
      const bayFrontZ = glassRearZ - 0.08;
      const bayBackZ = Math.min(bayFrontZ - 0.28, rearTailZ + 0.22);
      const bayLen = Math.max(0.28, Math.min(0.66, bayFrontZ - bayBackZ));
      const bayZ = (bayFrontZ + (bayFrontZ - bayLen)) * 0.5;
      const yBayF = sampleGeoTopY(bodyGeo, bayFrontZ, 0.14);
      const yBayB = sampleGeoTopY(bodyGeo, bayFrontZ - bayLen, 0.14);
      const bayY = (yBayF + yBayB) * 0.5;
      const bayPitch = Math.atan2(yBayB - yBayF, bayLen);
      const bayGlass = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.44, 0.022, bayLen), glassMat);
      bayGlass.position.set(0, bayY + 0.004, bayZ);
      bayGlass.rotation.x = bayPitch;
      const plenumL = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, bayLen * 0.72, 10), caliperMat);
      plenumL.rotation.x = Math.PI * 0.5 + bayPitch;
      plenumL.position.set(-0.13, bayY - 0.022, bayZ);
      const plenumR = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, bayLen * 0.72, 10), caliperMat);
      plenumR.rotation.x = Math.PI * 0.5 + bayPitch;
      plenumR.position.set(0.13, bayY - 0.022, bayZ);
      bodyTilt.add(bayGlass, plenumL, plenumR);
      const nLouv = bayLen > 0.45 ? 4 : 3;
      for (let i = 0; i < nLouv; i++) {
        const frac = (i + 0.5) / nLouv;
        const lz = bayFrontZ - frac * bayLen;
        const ly = yBayF + (yBayB - yBayF) * frac;
        const louver = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.42, 0.016, 0.068), carbonMat);
        louver.position.set(0, ly + 0.011, lz);
        louver.rotation.x = bayPitch + 0.14;
        bodyTilt.add(louver);
      }
    }

    // 5. V27.1 Customizable Classic Rear Diffuser Assembly (Adjustable Width / Height / Depth + Plate Clearance)
    const rearValenceZ = sampleGeoRearZ(bodyGeo, 0.25, 0.10);
    const diffScaleLegacy = style.diffuserScale !== undefined ? Number(style.diffuserScale) : 1.0;
    const diffWScale = Math.max(0.0, Math.min(1.25, style.diffuserWidth !== undefined ? Number(style.diffuserWidth) : 1.0));
    const diffHScale = Math.max(0.45, Math.min(1.65, style.diffuserHeight !== undefined ? Number(style.diffuserHeight) : diffScaleLegacy));
    const diffDScale = Math.max(0.50, Math.min(1.55, style.diffuserDepth !== undefined ? Number(style.diffuserDepth) : diffScaleLegacy));
    const showDiffuser = diffWScale > 0.05;
    const isI6nDiff = id === 'ioniq6n';
    const isStdCustomDiff = id === 'mx5' || id === 'gt86' || id === 's2k' || id === 'wrx' || id === 'avante_n';
    const isPerfCustomDiff = id === 'rx7' || id === 'exige' || id === 'boss_v8' || id === 'm4' || id === 'a45';
    const isExtCustomDiff = id === 'gt3' || id === 'gtr' || id === 'huracan' || id === 'hellcat';
    const isCustomDiff = isStdCustomDiff || isPerfCustomDiff || isExtCustomDiff;
    const i6RearHalfW = isI6nDiff
      ? Math.min(wid * 0.43, sampleGeoHalfW(bodyGeo, rearValenceZ + 0.18, 0.18, 0.36) + 0.008)
      : 0;
    const stdDiffWMult = id === 'mx5' ? 0.72 : id === 's2k' ? 0.78 : id === 'gt86' ? 0.81 : id === 'wrx' ? 0.81 : id === 'avante_n' ? 0.83 : 0.78;
    const stdDiffHMult = id === 'mx5' ? 0.105 : id === 's2k' ? 0.118 : id === 'gt86' ? 0.125 : id === 'wrx' ? 0.140 : id === 'avante_n' ? 0.138 : 0.12;
    const stdDiffDMult = id === 'mx5' ? 0.19 : id === 's2k' ? 0.22 : id === 'gt86' ? 0.25 : id === 'wrx' ? 0.31 : id === 'avante_n' ? 0.28 : 0.24;
    const perfDiffWMult = id === 'rx7' ? 0.84 : id === 'exige' ? 0.87 : id === 'boss_v8' ? 0.89 : id === 'm4' ? 0.87 : id === 'a45' ? 0.88 : 0.86;
    const perfDiffHMult = id === 'rx7' ? 0.125 : id === 'exige' ? 0.160 : id === 'boss_v8' ? 0.145 : id === 'm4' ? 0.145 : id === 'a45' ? 0.145 : 0.145;
    const perfDiffDMult = id === 'rx7' ? 0.30 : id === 'exige' ? 0.36 : id === 'boss_v8' ? 0.28 : id === 'm4' ? 0.30 : id === 'a45' ? 0.29 : 0.30;
    const extDiffWMult = id === 'gt3' ? 0.90 : id === 'gtr' ? 0.90 : id === 'huracan' ? 0.91 : id === 'hellcat' ? 0.89 : 0.90;
    const extDiffHMult = id === 'gt3' ? 0.175 : id === 'gtr' ? 0.165 : id === 'huracan' ? 0.180 : id === 'hellcat' ? 0.150 : 0.170;
    const extDiffDMult = id === 'gt3' ? 0.38 : id === 'gtr' ? 0.35 : id === 'huracan' ? 0.40 : id === 'hellcat' ? 0.30 : 0.38;
    const diffWRaw = isI6nDiff
      ? i6RearHalfW * 1.88 * Math.max(0.35, diffWScale)
      : wid * (isStandard ? stdDiffWMult : isPerfCustomDiff ? perfDiffWMult : isExtCustomDiff ? extDiffWMult : isExtreme ? 0.90 : 0.86) * Math.max(0.35, diffWScale);
    const diffW = trunkTaperMult > 1.75
      ? Math.min(diffWRaw, Math.max(wid * 0.34, rearFasciaMaxX * 1.84))
      : diffWRaw;
    const diffH = isI6nDiff
      ? 0.115 * diffHScale
      : (isStandard ? stdDiffHMult : isPerfCustomDiff ? perfDiffHMult : isExtCustomDiff ? extDiffHMult : isExtreme ? 0.17 : 0.145) * diffHScale;
    const diffD = isI6nDiff
      ? 0.16 * diffDScale
      : (isExtCustomDiff ? extDiffDMult : isExtreme ? 0.38 : isStandard ? stdDiffDMult : isPerfCustomDiff ? perfDiffDMult : 0.30) * diffDScale;
    const diffCenterY = isI6nDiff
      ? 0.215 + Math.min(0.05, (diffH - 0.115) * 0.28)
      : 0.20 + Math.min(0.06, (diffH - 0.12) * 0.28);

    const diffColOpt = style.diffuserColor || '#151922';
    const diffMetal = (id === 'avante_n' || id === 'a45' || id === 'gtr') ? 0.22 : (id === 'm4' || id === 'gt3') ? 0.24 : (id === 'exige' || id === 'huracan') ? 0.28 : (id === 'wrx' || id === 'boss_v8' || id === 'hellcat') ? 0.14 : 0.26;
    const diffRough = id === 'a45' ? 0.26 : id === 'avante_n' ? 0.18 : (id === 'm4' || id === 'gt3') ? 0.32 : (id === 'rx7' || id === 'huracan') ? 0.36 : id === 'gtr' ? 0.34 : id === 'exige' ? 0.40 : id === 'wrx' ? 0.56 : (id === 'boss_v8' || id === 'hellcat') ? 0.62 : 0.36;
    const diffEnv = id === 'avante_n' ? 1.55 : isExtCustomDiff ? 1.05 : isPerfCustomDiff ? 0.92 : 1.25;
    const diffuserMat = isGhost
      ? bodyMat
      : diffColOpt === 'body'
        ? bodyMat
        : new THREE.MeshStandardMaterial({
            color: diffColOpt,
            metalness: diffMetal,
            roughness: diffRough,
            envMapIntensity: diffEnv
          });

    let diffAeroHalfW = Math.min(wid * 0.40, Math.max(0.32, diffW * 0.46));
    let diffAeroY = Math.max(0.14, diffCenterY - diffH * 0.16);
    let diffAeroZ = rearValenceZ - 0.03;
    const hasDiffAero = !!showDiffuser;

    if (!isGhost && showDiffuser) {
      const diffRearZBase = rearValenceZ - (isI6nDiff ? 0.0 : 0.028 * Math.min(1.2, diffDScale));
      const diffGunmetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.36, envMapIntensity: 1.0 });
      const diffNRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.28, roughness: 0.26, emissive: 0x7f1d1d, emissiveIntensity: 0.14 });
      const diffRevMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe2e8f0, emissiveIntensity: 0.55, roughness: 0.16 });

      // 1) Recessed diffuser tunnel tray anchored into rear lower bumper (custom diffuserColor!)
      const diffTray = new THREE.Mesh(new THREE.BoxGeometry(diffW, diffH, diffD), diffuserMat);
      diffTray.position.set(0, diffCenterY, isI6nDiff ? rearValenceZ + diffD * 0.56 : rearValenceZ + diffD * 0.38);
      diffTray.rotation.x = isI6nDiff ? 0.06 : id === 'mx5' ? 0.08 : id === 'wrx' ? 0.16 : id === 'exige' ? 0.18 : id === 'boss_v8' ? 0.10 : 0.12;
      bodyTilt.add(diffTray);

      // 2) Upper sculpted surround trim bar framing the diffuser opening & exhaust ports
      const diffArch = new THREE.Mesh(
        new THREE.BoxGeometry(
          isI6nDiff ? diffW + 0.012 : diffW + (isCustomDiff ? 0.018 : 0.055) * Math.min(1.1, diffWScale),
          isI6nDiff ? 0.026 * Math.min(1.25, diffHScale) : (id === 'mx5' ? 0.022 : id === 's2k' ? 0.028 : id === 'exige' ? 0.032 : 0.036) * Math.min(1.25, diffHScale),
          isI6nDiff ? 0.045 * Math.min(1.2, diffDScale) : (id === 'mx5' ? 0.08 : 0.12) * Math.min(1.2, diffDScale)
        ),
        diffuserMat
      );
      diffArch.position.set(0, diffCenterY + diffH * 0.54, isI6nDiff ? rearValenceZ + 0.026 : rearValenceZ + 0.015);
      bodyTilt.add(diffArch);

      // 3) Sloped aerodynamic vertical strake fins scaled cleanly with diffuserWidth / diffuserHeight / diffuserDepth
      const finFracs = isI6nDiff
        ? [-0.30, -0.18, -0.06, 0.06, 0.18, 0.30]
        : id === 'gt3'
          ? [-0.36, -0.22, 0.22, 0.36]
          : id === 'gtr'
            ? [-0.20, -0.07, 0.07, 0.20]
            : id === 'huracan'
              ? [-0.38, -0.25, -0.12, 0.12, 0.25, 0.38]
              : id === 'hellcat'
                ? [-0.18, -0.06, 0.06, 0.18]
                : isExtreme
                  ? [-0.36, -0.22, -0.08, 0.08, 0.22, 0.36]
                  : id === 'mx5'
                    ? [-0.14, 0.14]
                    : id === 's2k'
                      ? [-0.21, 0.21]
                      : id === 'gt86'
                        ? [-0.28, -0.10, 0.10, 0.28]
                        : id === 'wrx'
                          ? [-0.25, -0.085, 0.085, 0.25]
                          : id === 'avante_n'
                            ? [-0.26, -0.095, 0.095, 0.26]
                            : id === 'rx7'
                              ? [-0.21, -0.075, 0.075, 0.21]
                              : id === 'exige'
                                ? [-0.35, -0.22, -0.115, 0.115, 0.22, 0.35]
                                : id === 'boss_v8'
                                  ? [-0.18, -0.06, 0.06, 0.18]
                                  : id === 'm4'
                                    ? [-0.19, -0.07, 0.07, 0.19]
                                    : id === 'a45'
                                      ? [-0.185, -0.062, 0.062, 0.185]
                                      : isStandard
                                        ? [-0.18, 0.18]
                                        : [-0.32, -0.12, 0.12, 0.32];
      const finW = isI6nDiff
        ? 0.018
        : id === 'mx5'
          ? 0.016
          : (id === 'exige' || id === 'huracan')
            ? 0.018
            : (id === 'rx7' || id === 'gt3')
              ? 0.020
              : (id === 'avante_n' || id === 'm4' || id === 'gtr')
                ? 0.022
                : (id === 'wrx' || id === 'a45')
                  ? 0.024
                  : (id === 'boss_v8' || id === 'hellcat')
                    ? 0.028
                    : 0.026;
      const finH = isI6nDiff
        ? 0.098 * diffHScale
        : (id === 'huracan' ? 0.172 : id === 'gt3' ? 0.168 : id === 'gtr' ? 0.155 : id === 'hellcat' ? 0.132 : isExtreme ? 0.17 : id === 'mx5' ? 0.072 : id === 's2k' ? 0.088 : id === 'gt86' ? 0.108 : id === 'rx7' ? 0.118 : id === 'boss_v8' ? 0.125 : id === 'avante_n' ? 0.132 : id === 'm4' ? 0.135 : id === 'a45' ? 0.140 : id === 'wrx' ? 0.142 : id === 'exige' ? 0.155 : isStandard ? 0.105 : 0.14) * diffHScale;
      const finD = isI6nDiff
        ? 0.115 * diffDScale
        : (id === 'huracan' ? 0.38 : id === 'gt3' ? 0.36 : id === 'gtr' ? 0.33 : id === 'hellcat' ? 0.26 : isExtreme ? 0.36 : id === 'mx5' ? 0.14 : id === 's2k' ? 0.18 : id === 'gt86' ? 0.23 : id === 'boss_v8' ? 0.24 : (id === 'avante_n' || id === 'a45') ? 0.27 : id === 'm4' ? 0.28 : id === 'rx7' ? 0.29 : id === 'wrx' ? 0.30 : id === 'exige' ? 0.34 : isStandard ? 0.22 : 0.30) * diffDScale;
      const finRotX = isI6nDiff ? 0.10 : (id === 'exige' || id === 'huracan') ? 0.28 : (id === 'wrx' || id === 'gt3') ? 0.26 : (id === 'avante_n' || id === 'm4' || id === 'a45' || id === 'gtr') ? 0.22 : (id === 'boss_v8' || id === 'hellcat') ? 0.16 : 0.20;
      let outerFinX = 0;
      let outerFinRearZ = isI6nDiff ? rearValenceZ + diffD * 0.06 : rearValenceZ - diffD * 0.12;
      const diffTrayRearZ = outerFinRearZ;
      finFracs.forEach((frac) => {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(finW, finH, finD), diffuserMat);
        const finTaperRatio = diffWRaw > 0.01 ? diffW / diffWRaw : 1.0;
        const finX = isI6nDiff ? diffW * 1.15 * frac : wid * frac * Math.max(0.35, diffWScale) * finTaperRatio;
        const finXNorm = Math.min(1.0, Math.abs(finX) / Math.max(0.4, wid * 0.455));
        const finSweepOff = trunkTaperMult > 1.75 ? evalTailSweepZ(finXNorm) * 0.72 : 0.0;
        const finZ = (isI6nDiff ? rearValenceZ + finD * 0.50 - 0.015 * diffDScale : rearValenceZ + finD * 0.28 - 0.03 * diffDScale) + finSweepOff;
        fin.position.set(finX, diffCenterY - (isI6nDiff ? 0.008 : (id === 'wrx' || id === 'exige') ? 0.002 : 0.005), finZ);
        fin.rotation.x = finRotX;
        bodyTilt.add(fin);
        if (Math.abs(finX) >= outerFinX) {
          outerFinX = Math.abs(finX);
          outerFinRearZ = trunkTaperMult > 1.75 ? finZ - finD * 0.5 : Math.min(diffTrayRearZ, finZ - finD * 0.5);
        }
      });
      diffAeroHalfW = Math.min(wid * 0.46, Math.max(diffW * 0.42, outerFinX + 0.035));
      diffAeroY = Math.max(0.14, diffCenterY - diffH * 0.14);
      diffAeroZ = outerFinRearZ - 0.02;

      // 4) Per-Car Standard Class Signature Rear Diffuser Details
      if (isStdCustomDiff) {
        const faceZ = Math.min(rearValenceZ - 0.014, diffRearZBase);
        if (id === 'mx5') {
          // MX-5 ND: subtle slim lower lip molding + clean compact dark valence frame around right-side twin cutout
          const mxLip = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.96, 0.016 * Math.min(1.25, diffHScale), 0.032 * Math.min(1.2, diffDScale)), diffuserMat);
          mxLip.position.set(0, diffCenterY - diffH * 0.44, faceZ + 0.014);
          const mxTrim = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.68, 0.008, 0.014), diffGunmetalMat);
          mxTrim.position.set(0, diffCenterY + diffH * 0.52, faceZ - 0.002);
          bodyTilt.add(mxLip, mxTrim);
        } else if (id === 'gt86') {
          // GT86 / BRZ ZN6: wide trapezoidal lower splitter bar + iconic center triangular F1 fog/reverse pod
          const gLip = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.94, 0.020 * Math.min(1.25, diffHScale), 0.050 * Math.min(1.2, diffDScale)), diffuserMat);
          gLip.position.set(0, diffCenterY - diffH * 0.42, faceZ + 0.012);
          const gBezel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.068 * Math.min(1.2, diffHScale), 0.036), diffuserMat);
          gBezel.position.set(0, diffCenterY + 0.004, faceZ + 0.004);
          const gTri = new THREE.Mesh(new THREE.ConeGeometry(0.032 * Math.min(1.15, diffHScale), 0.048 * Math.min(1.15, diffHScale), 3), brakeLightMat);
          gTri.rotation.x = Math.PI;
          gTri.rotation.y = Math.PI;
          gTri.position.set(0, diffCenterY + 0.004, faceZ - 0.018);
          [-0.062, 0.062].forEach((rx) => {
            const revBar = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.016 * Math.min(1.15, diffHScale), 0.014), diffRevMat);
            revBar.position.set(rx, diffCenterY + 0.004, faceZ - 0.016);
            bodyTilt.add(revBar);
          });
          bodyTilt.add(gLip, gBezel, gTri);
        } else if (id === 's2k') {
          // Honda S2000 AP1/AP2: pure classic twin horizontal lower aero bars + brushed gunmetal surround molding
          [-0.026, 0.026].forEach((yo) => {
            const sBar = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.72, 0.013, 0.032 * Math.min(1.2, diffDScale)), diffuserMat);
            sBar.position.set(0, diffCenterY + yo * Math.min(1.25, diffHScale), faceZ + 0.008);
            bodyTilt.add(sBar);
          });
          const sSurround = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.92, 0.012, 0.018), diffGunmetalMat);
          sSurround.position.set(0, diffCenterY + diffH * 0.56, faceZ - 0.001);
          [-1, 1].forEach((side) => {
            const sWing = new THREE.Mesh(new THREE.BoxGeometry(0.016, diffH * 0.78, 0.022), diffGunmetalMat);
            sWing.position.set(side * (diffW * 0.44), diffCenterY + 0.002, faceZ + 0.002);
            bodyTilt.add(sWing);
          });
          bodyTilt.add(sSurround);
        } else if (id === 'wrx') {
          // Subaru WRX STI: aggressive matte-black rally apron + bold central rectangular F1 rain light + deep rear lip
          const wLip = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.98, 0.022 * Math.min(1.25, diffHScale), 0.068 * Math.min(1.2, diffDScale)), diffuserMat);
          wLip.position.set(0, diffCenterY - diffH * 0.44, faceZ + 0.012);
          const wRainBox = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.072 * Math.min(1.25, diffHScale), 0.044), diffuserMat);
          wRainBox.position.set(0, diffCenterY + 0.008, faceZ + 0.002);
          const wRainLed = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.044 * Math.min(1.25, diffHScale), 0.020), brakeLightMat);
          wRainLed.position.set(0, diffCenterY + 0.008, faceZ - 0.020);
          bodyTilt.add(wLip, wRainBox, wRainLed);
        } else if (id === 'avante_n') {
          // Hyundai Avante N: gloss-black full-width diffuser + continuous signature N crimson-red rear lip + triangle F1 brake light
          const nRedLip = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.98, 0.020 * Math.min(1.25, diffHScale), 0.052 * Math.min(1.2, diffDScale)), diffNRedMat);
          nRedLip.position.set(0, diffCenterY - diffH * 0.36, faceZ - 0.004);
          const nUpperBezel = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.96, 0.014, 0.024), diffGunmetalMat);
          nUpperBezel.position.set(0, diffCenterY + diffH * 0.50, faceZ + 0.004);
          const nTriBox = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.072 * Math.min(1.2, diffHScale), 0.042), diffuserMat);
          nTriBox.position.set(0, diffCenterY + 0.014, faceZ + 0.002);
          const nTriLed = new THREE.Mesh(new THREE.ConeGeometry(0.032 * Math.min(1.15, diffHScale), 0.048 * Math.min(1.15, diffHScale), 3), brakeLightMat);
          nTriLed.rotation.x = Math.PI;
          nTriLed.rotation.y = Math.PI;
          nTriLed.position.set(0, diffCenterY + 0.014, faceZ - 0.020);
          bodyTilt.add(nRedLip, nUpperBezel, nTriBox, nTriLed);
        }
      }

      // 4B) Per-Car Performance Class Signature Rear Diffuser Details
      if (isPerfCustomDiff) {
        const faceZ = Math.min(rearValenceZ - 0.014, diffRearZBase);
        const reflMat = new THREE.MeshStandardMaterial({
          color: 0xdc2626,
          emissive: 0x991b1b,
          emissiveIntensity: 0.42,
          roughness: 0.22,
          metalness: 0.15
        });
        if (id === 'rx7') {
          // FD3S RX-7 RE-Spec: central carbon undertray splitter blade + angled vortex endplates + compact low JDM rain light
          const rxBlade = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.66, 0.016 * Math.min(1.25, diffHScale), 0.064 * Math.min(1.2, diffDScale)), diffuserMat);
          rxBlade.position.set(0, diffCenterY - diffH * 0.42, faceZ - 0.004);
          bodyTilt.add(rxBlade);
          [-1, 1].forEach((side) => {
            const vGen = new THREE.Mesh(new THREE.BoxGeometry(0.022, diffH * 0.86, 0.072 * Math.min(1.2, diffDScale)), diffuserMat);
            vGen.position.set(side * (diffW * 0.44), diffCenterY - 0.004, faceZ + 0.010);
            vGen.rotation.y = side * -0.18;
            bodyTilt.add(vGen);
          });
          const rxRainBox = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.036 * Math.min(1.2, diffHScale), 0.034), diffuserMat);
          rxRainBox.position.set(0, diffCenterY - diffH * 0.12, faceZ - 0.002);
          const rxRainLed = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.018 * Math.min(1.2, diffHScale), 0.018), brakeLightMat);
          rxRainLed.position.set(0, diffCenterY - diffH * 0.12, faceZ - 0.016);
          bodyTilt.add(rxRainBox, rxRainLed);
        } else if (id === 'exige') {
          // Lotus Exige S V6: full-width lower aero floor splitter + brushed aluminum center exhaust tunnel walls + heatshield brow
          const exFloor = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.96, 0.018 * Math.min(1.25, diffHScale), 0.078 * Math.min(1.2, diffDScale)), diffuserMat);
          exFloor.position.set(0, diffCenterY - diffH * 0.46, faceZ - 0.006);
          const exVentTrim = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.92, 0.014, 0.026), diffGunmetalMat);
          exVentTrim.position.set(0, diffCenterY + diffH * 0.56, faceZ + 0.004);
          const exBrow = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.016, 0.056 * Math.min(1.2, diffDScale)), diffGunmetalMat);
          exBrow.position.set(0, diffCenterY + diffH * 0.34, faceZ + 0.002);
          [-0.185, 0.185].forEach((tx) => {
            const tWall = new THREE.Mesh(new THREE.BoxGeometry(0.016, diffH * 0.78, 0.095 * Math.min(1.2, diffDScale)), diffGunmetalMat);
            tWall.position.set(tx, diffCenterY - 0.004, faceZ + 0.014);
            bodyTilt.add(tWall);
          });
          bodyTilt.add(exFloor, exVentTrim, exBrow);
        } else if (id === 'boss_v8') {
          // 2013 Mustang Boss 302: wide muscular matte-black valance lip + recessed center apron + outboard exhaust arch walls
          const bLip = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.96, 0.024 * Math.min(1.25, diffHScale), 0.062 * Math.min(1.2, diffDScale)), diffuserMat);
          bLip.position.set(0, diffCenterY - diffH * 0.42, faceZ + 0.008);
          const bApron = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.46, diffH * 0.62, 0.030), diffuserMat);
          bApron.position.set(0, diffCenterY + 0.006, faceZ + 0.018);
          [-1, 1].forEach((side) => {
            const bWall = new THREE.Mesh(new THREE.BoxGeometry(0.028, diffH * 0.88, 0.068 * Math.min(1.2, diffDScale)), diffuserMat);
            bWall.position.set(side * (diffW * 0.46), diffCenterY + 0.002, faceZ + 0.010);
            bodyTilt.add(bWall);
          });
          bodyTilt.add(bLip, bApron);
        } else if (id === 'm4') {
          // BMW F90 / F-body M4: stepped trapezoidal central carbon bridge + quad-bay arch frames + flush red bumper reflectors
          const mBridge = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.56, 0.020 * Math.min(1.25, diffHScale), 0.056 * Math.min(1.2, diffDScale)), diffuserMat);
          mBridge.position.set(0, diffCenterY - diffH * 0.42, faceZ - 0.005);
          const mUpperBar = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.58, 0.014, 0.026), diffGunmetalMat);
          mUpperBar.position.set(0, diffCenterY + diffH * 0.52, faceZ + 0.002);
          const reflY = diffCenterY + diffH * 0.66 + 0.042;
          [-1, 1].forEach((side) => {
            const bayArch = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.25, 0.020, 0.044 * Math.min(1.2, diffDScale)), diffuserMat);
            bayArch.position.set(side * (diffW * 0.34), diffCenterY + diffH * 0.42, faceZ + 0.006);
            const rPt = projectPointOntoRear(side * (diffW * 0.40), reflY);
            const refl = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.015, 0.010), reflMat);
            refl.position.set(rPt.x, reflY, rPt.z - 0.006);
            bodyTilt.add(bayArch, refl);
          });
          bodyTilt.add(mBridge, mUpperBar);
        } else if (id === 'a45') {
          // Mercedes-AMG W177 A45 S: gloss-black center spoiler blade + dark-titanium upper trim bar + outboard aero-gill flics
          const aBlade = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.56, 0.020 * Math.min(1.25, diffHScale), 0.058 * Math.min(1.2, diffDScale)), diffuserMat);
          aBlade.position.set(0, diffCenterY - diffH * 0.44, faceZ - 0.006);
          const aTrim = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.94, 0.013, 0.024), diffGunmetalMat);
          aTrim.position.set(0, diffCenterY + diffH * 0.52, faceZ + 0.002);
          [-1, 1].forEach((side) => {
            const gill = new THREE.Mesh(new THREE.BoxGeometry(0.020, diffH * 0.92, 0.048 * Math.min(1.2, diffDScale)), diffuserMat);
            gill.position.set(side * (diffW * 0.48), diffCenterY + 0.018, faceZ + 0.008);
            const gillSub = new THREE.Mesh(new THREE.BoxGeometry(0.012, diffH * 0.64, 0.036 * Math.min(1.2, diffDScale)), diffuserMat);
            gillSub.position.set(side * (diffW * 0.455), diffCenterY + 0.028, faceZ + 0.010);
            bodyTilt.add(gill, gillSub);
          });
          bodyTilt.add(aBlade, aTrim);
        }
      }

      // 4C) Per-Car Extreme Class Signature Rear Diffuser Details
      if (isExtCustomDiff) {
        const faceZ = Math.min(rearValenceZ - 0.014, diffRearZBase);
        const reflMat = new THREE.MeshStandardMaterial({
          color: 0xdc2626,
          emissive: 0x991b1b,
          emissiveIntensity: 0.44,
          roughness: 0.22,
          metalness: 0.15
        });
        if (id === 'gt3') {
          // Porsche 911 GT3 RS (992): lower carbon splitter blade + center twin-exhaust tunnel walls + titanium heatshield brow + upper vent trim
          const gtBlade = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.96, 0.020 * Math.min(1.25, diffHScale), 0.072 * Math.min(1.2, diffDScale)), diffuserMat);
          gtBlade.position.set(0, diffCenterY - diffH * 0.46, faceZ - 0.008);
          const gtVentTrim = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.92, 0.015, 0.026), diffGunmetalMat);
          gtVentTrim.position.set(0, diffCenterY + diffH * 0.56, faceZ + 0.004);
          const gtBrow = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.018, 0.060 * Math.min(1.2, diffDScale)), diffGunmetalMat);
          gtBrow.position.set(0, diffCenterY + diffH * 0.34, faceZ + 0.002);
          [-0.175, 0.175].forEach((tx) => {
            const tWall = new THREE.Mesh(new THREE.BoxGeometry(0.018, diffH * 0.80, 0.095 * Math.min(1.2, diffDScale)), diffGunmetalMat);
            tWall.position.set(tx, diffCenterY - 0.004, faceZ + 0.014);
            bodyTilt.add(tWall);
          });
          bodyTilt.add(gtBlade, gtVentTrim, gtBrow);
        } else if (id === 'gtr') {
          // Nissan GT-R R35 NISMO: crimson lower pinstripe lip + outboard quad-exhaust arch shrouds + flush red corner reflectors
          const nismoLip = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.96, 0.016 * Math.min(1.25, diffHScale), 0.048 * Math.min(1.2, diffDScale)), diffNRedMat);
          nismoLip.position.set(0, diffCenterY - diffH * 0.42, faceZ - 0.006);
          const gtUpperTrim = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.90, 0.013, 0.024), diffGunmetalMat);
          gtUpperTrim.position.set(0, diffCenterY + diffH * 0.52, faceZ + 0.002);
          const reflY = diffCenterY + diffH * 0.64 + 0.036;
          [-1, 1].forEach((side) => {
            const arch = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.24, 0.022, 0.048 * Math.min(1.2, diffDScale)), diffuserMat);
            arch.position.set(side * (diffW * 0.34), diffCenterY + diffH * 0.42, faceZ + 0.008);
            const rPt = projectPointOntoRear(side * (diffW * 0.39), reflY);
            const refl = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.016, 0.010), reflMat);
            refl.position.set(rPt.x, reflY, rPt.z - 0.006);
            bodyTilt.add(arch, refl);
          });
          bodyTilt.add(nismoLip, gtUpperTrim);
        } else if (id === 'huracan') {
          // Lamborghini Huracan: extended carbon splitter floor + upper honeycomb vent bezel + outboard angled vortex endplates
          const hFloor = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.98, 0.020 * Math.min(1.25, diffHScale), 0.084 * Math.min(1.2, diffDScale)), diffuserMat);
          hFloor.position.set(0, diffCenterY - diffH * 0.46, faceZ - 0.010);
          const hBezel = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.94, 0.016, 0.028), diffGunmetalMat);
          hBezel.position.set(0, diffCenterY + diffH * 0.56, faceZ + 0.004);
          [-1, 1].forEach((side) => {
            const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.022, diffH * 0.92, 0.082 * Math.min(1.2, diffDScale)), diffuserMat);
            endplate.position.set(side * (diffW * 0.46), diffCenterY - 0.004, faceZ + 0.010);
            endplate.rotation.y = side * -0.16;
            bodyTilt.add(endplate);
          });
          bodyTilt.add(hFloor, hBezel);
        } else if (id === 'hellcat') {
          // Dodge Challenger SRT Hellcat: matte-graphite muscle valance lip + outboard trapezoidal exhaust arches + flush horizontal crimson reflectors
          const hcLip = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.96, 0.024 * Math.min(1.25, diffHScale), 0.056 * Math.min(1.2, diffDScale)), diffuserMat);
          hcLip.position.set(0, diffCenterY - diffH * 0.42, faceZ + 0.008);
          const hcUpper = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.92, 0.014, 0.024), diffGunmetalMat);
          hcUpper.position.set(0, diffCenterY + diffH * 0.50, faceZ + 0.004);
          const reflY = diffCenterY + diffH * 0.62 + 0.032;
          [-1, 1].forEach((side) => {
            const exArch = new THREE.Mesh(new THREE.BoxGeometry(diffW * 0.24, 0.022, 0.044 * Math.min(1.2, diffDScale)), diffuserMat);
            exArch.position.set(side * (diffW * 0.33), diffCenterY + diffH * 0.40, faceZ + 0.008);
            const rPt = projectPointOntoRear(side * (diffW * 0.37), reflY);
            const refl = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.015, 0.010), reflMat);
            refl.position.set(rPt.x, reflY, rPt.z - 0.006);
            bodyTilt.add(exArch, refl);
          });
          bodyTilt.add(hcLip, hcUpper);
        }
      }

      // 5) Left & right rear bumper corner aero spats (tucked flush inside bumper edge on Standard, Performance & Extreme cars!)
      const spatW = isI6nDiff
        ? 0.048 * Math.min(1.2, Math.max(0.65, diffWScale))
        : (isCustomDiff ? 0.068 : 0.11) * Math.min(1.15, Math.max(0.65, diffWScale));
      [-1, 1].forEach((side) => {
        const spat = new THREE.Mesh(
          new THREE.BoxGeometry(
            spatW,
            isI6nDiff ? 0.095 * Math.min(1.35, diffHScale) : (isExtreme ? 0.13 : (id === 'wrx' || id === 'avante_n' || id === 'm4' || id === 'a45') ? 0.12 : id === 'mx5' ? 0.078 : 0.095) * Math.min(1.35, diffHScale),
            isI6nDiff ? 0.085 * Math.min(1.25, diffDScale) : (id === 'mx5' ? 0.14 : (id === 'wrx' || id === 'exige' || id === 'huracan') ? 0.24 : 0.20) * Math.min(1.25, diffDScale)
          ),
          diffColOpt === 'body' ? bodyMat : (id === 'avante_n' || id === 'wrx' || id === 'gt86' || isPerfCustomDiff || isExtCustomDiff ? diffuserMat : isStandard && !style.diffuserColor ? bodyMat : diffuserMat)
        );
        spat.position.set(
          side * (isI6nDiff || isCustomDiff ? diffW * 0.5 - spatW * 0.42 : diffW * 0.5 + spatW * 0.36),
          diffCenterY,
          isI6nDiff ? rearValenceZ + 0.052 * Math.min(1.2, diffDScale) : rearValenceZ + 0.08
        );
        bodyTilt.add(spat);
      });

      // 6) Motorsport F1-style center rear rain / fog light (quad-exhaust gtr only; center-exhaust gt3/huracan stay unobstructed!)
      if (!isGhost && id === 'gtr') {
        const diffTrayRearZ = rearValenceZ - diffD * 0.12;
        const diffArchRearZ = rearValenceZ + 0.015 - 0.06 * Math.min(1.2, diffDScale);
        const diffRearFaceZ = Math.min(diffTrayRearZ, diffArchRearZ);
        const rainH = 0.072 * Math.min(1.25, diffHScale);
        const rainDepth = Math.max(0.055, (rearValenceZ - diffRearFaceZ) + 0.045);
        const rainBezel = new THREE.Mesh(new THREE.BoxGeometry(0.095, rainH, rainDepth), diffuserMat);
        rainBezel.position.set(0, diffCenterY + 0.015, diffRearFaceZ - 0.014 + rainDepth * 0.5);
        const rainLed = new THREE.Mesh(new THREE.BoxGeometry(0.060, 0.044 * Math.min(1.25, diffHScale), 0.024), brakeLightMat);
        rainLed.position.set(0, diffCenterY + 0.015, diffRearFaceZ - 0.022);
        bodyTilt.add(rainBezel, rainLed);
      }
    }

    // Rear License Plate (cleanly clear above diffuser arch), Circular Brand Emblem, Side Markers & Roof Sharkfin
    if (!isGhost) {
      const pStyle = style.plateStyle || 'model';
      const plateZoneLo = showDiffuser ? Math.max(0.34, diffCenterY + diffH * 0.54 + 0.024) : 0.33;
      const plateZoneHi = Math.min(tlYBot - 0.016, plateZoneLo + 0.165);
      const plateMidY = (plateZoneLo + plateZoneHi) * 0.5;
      const plateHAvail = plateZoneHi - plateZoneLo;

      if (pStyle !== 'none' && plateHAvail > 0.065) {
        const rearCenterPt = projectPointOntoRear(0, plateMidY);
        const plateW = pStyle === 'euro' ? 0.35 : 0.30;
        const plateH = Math.min(0.122, plateHAvail * 0.78);
        const plateZ = rearCenterPt.z - (id === 'ioniq6n' ? 0.011 : 0.005);

        const recessSurround = new THREE.Mesh(
          new THREE.BoxGeometry(plateW + 0.032, plateH + 0.024, id === 'ioniq6n' ? 0.016 : 0.012),
          glossBlackMat
        );
        recessSurround.position.set(0, plateMidY, plateZ + (id === 'ioniq6n' ? 0.005 : 0.003));

        const plateTex = getLicensePlateTexture(carDef, pStyle);
        const plateFaceMat = new THREE.MeshStandardMaterial({
          map: plateTex,
          roughness: 0.24,
          metalness: 0.18,
          emissive: 0xffffff,
          emissiveMap: plateTex,
          emissiveIntensity: 0.15
        });
        const plateFace = new THREE.Mesh(new THREE.PlaneGeometry(plateW, plateH), plateFaceMat);
        plateFace.rotation.y = Math.PI;
        plateFace.position.set(0, plateMidY, plateZ - 0.007);

        const tagLed = new THREE.Mesh(
          new THREE.BoxGeometry(0.10, 0.009, 0.012),
          new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 1.5 })
        );
        tagLed.position.set(0, plateMidY + plateH * 0.5 + 0.008, plateZ - 0.002);
        bodyTilt.add(recessSurround, plateFace, tagLed);
      }

      // Clean circular flush brand emblem medallion
      let embY = null;
      let embR = 0.028;
      if (!ts.full) {
        embY = Math.min(deckTopY - 0.036, tlYTop - 0.014);
      } else if (deckTopY - tlYTop >= 0.048) {
        embY = tlYTop + (deckTopY - tlYTop) * 0.52;
        embR = 0.021;
      } else if (tlYBot - plateZoneHi >= 0.036) {
        embY = (tlYBot + plateZoneHi) * 0.5;
        embR = 0.021;
      }
      if (embY !== null && id !== 'ioniq6n') {
        const embPt = projectPointOntoRear(0, embY);
        const emblemRing = new THREE.Mesh(new THREE.CylinderGeometry(embR, embR * 1.05, 0.010, 20), rimMat);
        emblemRing.rotation.x = Math.PI * 0.5;
        emblemRing.position.set(0, embY, embPt.z - 0.0025);
        const emblemCore = new THREE.Mesh(new THREE.CylinderGeometry(embR * 0.74, embR * 0.74, 0.011, 18), glossBlackMat);
        emblemCore.rotation.x = Math.PI * 0.5;
        emblemCore.position.set(0, embY, embPt.z - 0.0035);
        bodyTilt.add(emblemRing, emblemCore);
      }

      // Aerodynamic Roof Sharkfin Antenna on modern coupes, sedans & hatchbacks
      if (!isRoadster && (id === 'gtr' || id === 'm4' || id === 'a45' || id === 'avante_n' || id === 'ioniq6n' || id === 'wrx' || id === 'gt86' || id === 'hellcat')) {
        const antV = id === 'a45' ? 0.24 : 0.14;
        const antPt = evalRoofSurface(0.5, antV, 0.006);
        const antProf = [
          [-0.085, 0.0],
          [0.075, 0.0],
          [-0.045, 0.056],
          [-0.080, 0.046]
        ];
        const antGeo = createBeveledProfileGeo(antProf, 0.018, 0.004, 0.005, 1);
        const antMesh = new THREE.Mesh(antGeo, roofFinalMat);
        antMesh.position.set(0, antPt.y - 0.004, antPt.z);
        bodyTilt.add(antMesh);
      }
    }

    // V25.5 Hybrid Bold-Silhouette + Deep-Carved 3D Optical Taillight Assemblies (All 13 Real Cars!)
    // Combines v25.3's unmistakable bold real-car silhouettes with real -9.0cm carved 3D optical chambers,
    // stepped chrome reflectors, multi-depth LED light-guides, and crystal-clear flush outer lens covers!
    const tlTint = style.taillightTint || (id === 'rx7' || id === 'hellcat' || id === 'ioniq6n' ? 'smoke' : 'ruby');
    const isSmokeTl = tlTint === 'smoke';
    const isClearTl = tlTint === 'clear';

    const tlCavityMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: 0x07090d,
          metalness: 0.45,
          roughness: 0.44,
          side: THREE.DoubleSide
        });
    const tlInnerTrimMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: isSmokeTl ? 0x171b24 : 0x261216,
          metalness: 0.72,
          roughness: 0.28,
          envMapIntensity: 1.5,
          side: THREE.DoubleSide
        });
    const tlChromeMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: isSmokeTl ? 0x7b889c : 0xeef2f7,
          metalness: 0.96,
          roughness: 0.08,
          envMapIntensity: 2.2
        });
    const tlReverseMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          emissive: 0xe2e8f0,
          emissiveIntensity: 0.85,
          metalness: 0.28,
          roughness: 0.14
        });
    const tlFritMat = isGhost
      ? bodyMat
      : new THREE.MeshPhysicalMaterial({
          color: 0x080b11,
          metalness: 0.24,
          roughness: 0.14,
          clearcoat: 1.0
        });

    let tlBackMat = null;
    let tlHousingMat = null;
    let tlCoverFritMat = null;
    if (hasFascia && !isGhost) {
      const tlBackAsset = ApexGP.FasciaAssets.getTaillightBacking(id, tlTint);
      const tlCoverAsset = ApexGP.FasciaAssets.getTaillightCoverFrit(id, tlTint);
      const isSmokeTl = tlTint === 'smoke';
      const hasEmissiveTl =
        (id === 'ioniq6n' || id === 'gt3' || id === 'gtr' || id === 'huracan' || id === 'hellcat') &&
        !!tlBackAsset.emissiveMap;
      tlBackMat = new THREE.MeshStandardMaterial(
        hasEmissiveTl
          ? {
              map: tlBackAsset.map,
              emissive: 0xffffff,
              emissiveMap: tlBackAsset.emissiveMap,
              emissiveIntensity: id === 'ioniq6n' ? 0.85 : isSmokeTl ? 0.92 : 0.82,
              metalness: 0.42,
              roughness: 0.16,
              polygonOffset: true,
              polygonOffsetFactor: -2,
              polygonOffsetUnits: -2
            }
          : {
              map: tlBackAsset.map,
              metalness: 0.38,
              roughness: 0.26,
              polygonOffset: true,
              polygonOffsetFactor: -2,
              polygonOffsetUnits: -2
            }
      );
      tlHousingMat = new THREE.MeshPhysicalMaterial({
        color: 0x080b11,
        metalness: 0.24,
        roughness: 0.14,
        clearcoat: 1.0,
        side: THREE.DoubleSide
      });
      tlCoverFritMat = new THREE.MeshPhysicalMaterial({
        map: tlCoverAsset.map,
        metalness: 0.06,
        roughness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        envMapIntensity: 2.6
      });
      // Keep brakeLightMat as activeBrakeLightMat so GT-R's glowing 3D twin torus rings brighten on braking!
    }

    const buildRearCluster = (clusterSide) => {
      const isFull = clusterSide === 0;
      const segU = isFull ? 24 : 12;
      const segV = 6;
      const xOutM = tlXOutSafe;
      const xInM = isFull ? 0 : Math.min(wid * tlXInEff, Math.max(0.02, xOutM - wid * 0.08));

      const evalTlOuter = (u, v, zInward) => {
        // zInward > 0 pushes FORWARD (+Z, into carved rear pocket); zInward < 0 sits proud (-Z)
        const uC = Math.max(0, Math.min(1, u));
        const [vMin, vMax] = evalTlVBounds(uC);
        const vShaped = vMin + (vMax - vMin) * v;
        const targetX = isFull
          ? (-xOutM + uC * (xOutM * 2))
          : (clusterSide * (xInM + (xOutM - xInM) * uC));
        const targetY = tlYBot + (tlYTop - tlYBot) * vShaped;
        const hit = projectPointOntoRear(targetX, targetY);
        return new THREE.Vector3(hit.x, hit.y, hit.z + (zInward || 0));
      };

      const flipRear = isFull ? true : clusterSide > 0;

      if (hasFascia && tlBackMat) {
        // Surface-mounted 3D dual-layer parallax taillight pod for ALL 13 cars (ZERO body carving, sealed outer collar, real 3D optics!)
        // Layer 1: Optical backing plate hugging smooth rear fascia (-2mm)
        const tlBackGeo = buildParametricSurface(segU, segV, (u, v) => evalTlOuter(u, v, -0.002), flipRear);
        if (id === 'ioniq6n') {
          const uvAttr = tlBackGeo.attributes.uv;
          for (let i = 0; i < uvAttr.count; i++) uvAttr.setX(i, 1 - uvAttr.getX(i));
          uvAttr.needsUpdate = true;
        }
        bodyTilt.add(new THREE.Mesh(tlBackGeo, tlBackMat));

        if (!isGhost) {
          // Layer 2: Watertight beveled gloss-black housing collar (+6mm buried in rear paint -> -18mm lens lip)
          const tlSkirtGeo = buildPerimeterSkirt(evalTlOuter, segU, segV, 0.006, -0.018, 0.0045);
          bodyTilt.add(new THREE.Mesh(tlSkirtGeo, tlHousingMat));
        }

        const addSurfRearRingPod = (u, v, outerR, ringThick, mode) => {
          const R = outerR || 0.048;
          const tR = ringThick || Math.max(0.0085, R * 0.22);
          const pOut = evalTlOuter(u, v, 0);
          const pod = new THREE.Group();
          pod.position.set(pOut.x, pOut.y, pOut.z - 0.009);
          const xNorm = pOut.x / Math.max(0.4, wid * 0.45);
          pod.rotation.y = -xNorm * 0.09;

          if (!isGhost) {
            const barrelLen = 0.013;
            const bGeo = new THREE.CylinderGeometry(R * 1.08, R * 0.96, barrelLen, 22, 1, true);
            bGeo.rotateX(Math.PI * 0.5);
            const barrel = new THREE.Mesh(bGeo, tlInnerTrimMat);
            const backGeo = new THREE.CircleGeometry(R * 0.96, 18);
            backGeo.rotateY(Math.PI);
            const back = new THREE.Mesh(backGeo, tlCavityMat);
            back.position.z = barrelLen * 0.46;
            const chromeRim = new THREE.Mesh(new THREE.TorusGeometry(R * 1.04, 0.0040, 8, 22), tlChromeMat);
            chromeRim.position.z = -0.0065;
            const innerBezel = new THREE.Mesh(new THREE.TorusGeometry(R * 0.58, 0.0032, 8, 18), tlChromeMat);
            innerBezel.position.z = -0.001;
            pod.add(barrel, back, chromeRim, innerBezel);

            if (mode === 'reverse_core') {
              const rev = new THREE.Mesh(new THREE.CircleGeometry(R * 0.42, 16), tlReverseMat);
              rev.rotation.y = Math.PI;
              rev.position.z = -0.003;
              pod.add(rev);
            } else if (mode === 'amber_core') {
              const amb = new THREE.Mesh(new THREE.CircleGeometry(R * 0.42, 16), amberLightMat);
              amb.rotation.y = Math.PI;
              amb.position.z = -0.003;
              pod.add(amb);
            }
          }

          const ledRing = new THREE.Mesh(new THREE.TorusGeometry(R * 0.80, tR, 10, 24), brakeLightMat);
          ledRing.scale.set(1, 1, 0.58);
          ledRing.position.z = -0.003;
          pod.add(ledRing);
          if (mode === 'dot') {
            const core = new THREE.Mesh(
              new THREE.SphereGeometry(R * 0.48, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
              brakeLightMat
            );
            core.rotation.x = -Math.PI * 0.5;
            core.scale.set(1, 1, 0.52);
            core.position.z = -0.002;
            pod.add(core);
          }
          bodyTilt.add(pod);
        };

        const addSurfRearTube = (uvPts, radius, mat, zOut, closedLoop) => {
          const depth = zOut !== undefined ? zOut : -0.011;
          const r = radius || 0.0062;
          const pts3d = uvPts.map(([u, v]) => evalTlOuter(u, v, depth));
          if (closedLoop) {
            const curve = new THREE.CatmullRomCurve3(pts3d, true);
            const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, r * 0.85, 7, true), mat || brakeLightMat);
            bodyTilt.add(mesh);
          } else {
            addSweptTrim(pts3d, r, r * 0.68, Math.max(12, uvPts.length * 7), 7, mat || brakeLightMat, 'up');
          }
        };

        const addSurfRearBlade = (u, v, bw, bh, rotZ, mat, zOut, chromeFrame) => {
          const depth = zOut !== undefined ? zOut : -0.011;
          const p = evalTlOuter(u, v, depth);
          const blade = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.009), mat || brakeLightMat);
          blade.position.copy(p);
          if (rotZ) blade.rotation.z = rotZ;
          bodyTilt.add(blade);
          if (chromeFrame && !isGhost) {
            const pf = evalTlOuter(u, v, depth + 0.005);
            const frame = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.012, bh + 0.012, 0.006), tlChromeMat);
            frame.position.copy(pf);
            if (rotZ) frame.rotation.z = rotZ;
            bodyTilt.add(frame);
          }
        };

        // Layer 3: All 13 Real-Car 3D Taillight Optical Signatures (wired to brakeLightMat!)
        if (id === 'gtr') {
          addSurfRearRingPod(0.72, 0.51, 0.055, 0.011, 'dark');
          addSurfRearRingPod(0.28, 0.50, 0.043, 0.009, 'reverse_core');
        } else if (id === 'gt3') {
          addSurfRearTube([[0.035, 0.52], [0.22, 0.52], [0.50, 0.52], [0.78, 0.52], [0.965, 0.52]], 0.0076, brakeLightMat, -0.011, false);
          addSurfRearTube([[0.04, 0.28], [0.16, 0.28], [0.23, 0.44]], 0.0052, brakeLightMat, -0.010, false);
          addSurfRearTube([[0.96, 0.28], [0.84, 0.28], [0.77, 0.44]], 0.0052, brakeLightMat, -0.010, false);
          if (!isGhost) {
            addSurfRearTube([[0.36, 0.30], [0.64, 0.30]], 0.0036, tlChromeMat, -0.007, false);
            addSurfRearTube([[0.08, 0.74], [0.20, 0.74]], 0.0042, tlReverseMat, -0.010, false);
            addSurfRearTube([[0.92, 0.74], [0.80, 0.74]], 0.0042, tlReverseMat, -0.010, false);
            const thirdZ = rearTailZ + 0.24;
            const thirdY = sampleGeoTopY(bodyGeo, thirdZ, 0.16) + 0.006;
            const thirdBezel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.028, 0.048), tlFritMat);
            thirdBezel.position.set(0, thirdY, thirdZ);
            const thirdLed = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.016, 0.034), brakeLightMat);
            thirdLed.position.set(0, thirdY + 0.004, thirdZ - 0.012);
            bodyTilt.add(thirdBezel, thirdLed);
          }
        } else if (id === 'huracan') {
          addSurfRearTube([[0.09, 0.50], [0.54, 0.50], [0.89, 0.80]], 0.0074, brakeLightMat, -0.011, false);
          addSurfRearTube([[0.54, 0.50], [0.89, 0.20]], 0.0074, brakeLightMat, -0.011, false);
          if (!isGhost) {
            addSurfRearTube([[0.64, 0.50], [0.87, 0.50]], 0.0040, tlChromeMat, -0.007, false);
            addSurfRearTube([[0.13, 0.22], [0.46, 0.22]], 0.0046, amberLightMat, -0.010, false);
            addSurfRearTube([[0.13, 0.74], [0.36, 0.74]], 0.0042, tlReverseMat, -0.010, false);
          }
        } else if (id === 'hellcat') {
          addSurfRearTube(
            [
              [0.08, 0.22], [0.50, 0.20], [0.92, 0.22],
              [0.94, 0.50], [0.92, 0.78], [0.50, 0.80],
              [0.08, 0.78], [0.06, 0.50]
            ],
            0.0072,
            brakeLightMat,
            -0.011,
            true
          );
          if (!isGhost) {
            addSurfRearTube([[0.22, 0.50], [0.78, 0.50]], 0.0042, tlChromeMat, -0.007, false);
            addSurfRearTube([[0.16, 0.50], [0.40, 0.50]], 0.0048, tlReverseMat, -0.010, false);
          }
        } else if (id === 'boss_v8') {
          [0.21, 0.50, 0.79].forEach((bu) => {
            addSurfRearBlade(bu, 0.52, 0.050, 0.110, clusterSide * -0.14, brakeLightMat, -0.011, true);
          });
          if (!isGhost) {
            addSurfRearBlade(0.21, 0.16, 0.048, 0.020, 0, tlReverseMat, -0.010, false);
          }
        } else if (id === 'm4') {
          // BMW F82 M4: Iconic twin horizontal L-shaped LED lightbars + crisp inner white reverse bar
          addSurfRearTube([[0.10, 0.24], [0.72, 0.24], [0.90, 0.38], [0.91, 0.78]], 0.0074, brakeLightMat, -0.011, false);
          addSurfRearTube([[0.14, 0.62], [0.68, 0.64], [0.85, 0.74]], 0.0064, brakeLightMat, -0.010, false);
          if (!isGhost) {
            addSurfRearTube([[0.12, 0.43], [0.46, 0.43]], 0.0048, tlReverseMat, -0.010, false);
          }
        } else if (id === 'a45') {
          // W177 A45 S: twin sharp triangular/boomerang LED signature loops + crisp horizontal reverse strip
          addSurfRearTube([[0.12, 0.28], [0.54, 0.22], [0.90, 0.48], [0.86, 0.78], [0.36, 0.74]], 0.0068, brakeLightMat, -0.011, true);
          addSurfRearTube([[0.22, 0.50], [0.52, 0.34], [0.78, 0.54], [0.50, 0.66]], 0.0056, brakeLightMat, -0.010, true);
          if (!isGhost) {
            addSurfRearTube([[0.14, 0.46], [0.38, 0.46]], 0.0046, tlReverseMat, -0.010, false);
          }
        } else if (id === 'rx7') {
          [0.095, 0.185, 0.275, 0.725, 0.815, 0.905].forEach((pu, idx) => {
            const isInner = idx === 2 || idx === 3;
            addSurfRearRingPod(pu, 0.50, isInner ? 0.034 : 0.040, isInner ? 0.0075 : 0.009, 'dot');
          });
          if (!isGhost) {
            addSurfRearTube([[0.36, 0.50], [0.44, 0.50]], 0.0052, tlReverseMat, -0.010, false);
            addSurfRearTube([[0.56, 0.50], [0.64, 0.50]], 0.0052, tlReverseMat, -0.010, false);
          }
        } else if (id === 'exige') {
          addSurfRearRingPod(0.74, 0.52, 0.048, 0.010, 'dark');
          addSurfRearRingPod(0.28, 0.50, 0.042, 0.009, 'amber_core');
        } else if (id === 'avante_n') {
          addSurfRearTube([[0.055, 0.52], [0.24, 0.52], [0.50, 0.52], [0.76, 0.52], [0.945, 0.52]], 0.0072, brakeLightMat, -0.011, false);
          addSurfRearTube([[0.055, 0.16], [0.055, 0.84]], 0.0076, brakeLightMat, -0.011, false);
          addSurfRearTube([[0.945, 0.16], [0.945, 0.84]], 0.0076, brakeLightMat, -0.011, false);
          [0.115, 0.180, 0.820, 0.885].forEach((pu) => {
            addSurfRearBlade(pu, 0.30, 0.040, 0.022, 0, brakeLightMat, -0.010, false);
          });
          if (!isGhost) {
            addSurfRearTube([[0.11, 0.72], [0.20, 0.72]], 0.0044, tlReverseMat, -0.010, false);
            addSurfRearTube([[0.80, 0.72], [0.89, 0.72]], 0.0044, tlReverseMat, -0.010, false);
          }
        } else if (id === 'ioniq6n') {
          // Hyundai IONIQ 6 N: 5x2 glowing ruby-red outer Parametric Pixel clusters + subtle center dots flanking stealth "I O N I Q 6"
          const outerU = [0.039, 0.071, 0.104, 0.136, 0.168, 0.832, 0.864, 0.896, 0.929, 0.961];
          const outerV = [0.52, 0.66];
          outerV.forEach((pv) => {
            outerU.forEach((pu) => {
              addSurfRearBlade(pu, pv, 0.026, 0.014, 0, brakeLightMat, -0.010, false);
            });
          });
          const dotU = [0.221, 0.250, 0.279, 0.309, 0.338, 0.662, 0.691, 0.721, 0.750, 0.779];
          dotU.forEach((pu) => {
            addSurfRearBlade(pu, 0.585, 0.009, 0.008, 0, brakeLightMat, -0.008, false);
          });
        } else if (id === 'wrx') {
          addSurfRearTube([[0.16, 0.78], [0.76, 0.78], [0.88, 0.52], [0.76, 0.24], [0.16, 0.24]], 0.0074, brakeLightMat, -0.011, false);
          addSurfRearBlade(0.56, 0.52, 0.105, 0.042, 0, brakeLightMat, -0.010, true);
          if (!isGhost) {
            addSurfRearTube([[0.13, 0.50], [0.34, 0.50]], 0.0050, tlReverseMat, -0.010, false);
            addSurfRearTube([[0.74, 0.16], [0.88, 0.18]], 0.0046, amberLightMat, -0.010, false);
          }
        } else if (id === 's2k') {
          addSurfRearRingPod(0.75, 0.52, 0.044, 0.0095, 'dot');
          addSurfRearRingPod(0.42, 0.52, 0.038, 0.0085, 'dot');
          if (!isGhost) {
            addSurfRearBlade(0.16, 0.52, 0.052, 0.072, 0, amberLightMat, -0.010, true);
            addSurfRearTube([[0.28, 0.22], [0.58, 0.22]], 0.0044, tlReverseMat, -0.010, false);
          }
        } else if (id === 'gt86') {
          addSurfRearTube([[0.13, 0.68], [0.58, 0.78], [0.88, 0.62], [0.86, 0.24], [0.42, 0.24]], 0.0074, brakeLightMat, -0.011, false);
          addSurfRearBlade(0.56, 0.50, 0.098, 0.038, 0, brakeLightMat, -0.010, true);
          if (!isGhost) {
            addSurfRearTube([[0.11, 0.28], [0.36, 0.26]], 0.0048, tlReverseMat, -0.010, false);
            addSurfRearTube([[0.13, 0.48], [0.32, 0.48]], 0.0044, amberLightMat, -0.009, false);
          }
        } else {
          // MX-5 ND: Bold outer circular 3D halo ring + razor inner wing blade + reverse accent
          addSurfRearRingPod(0.74, 0.52, 0.048, 0.010, 'dark');
          addSurfRearTube([[0.09, 0.52], [0.54, 0.52]], 0.0070, brakeLightMat, -0.011, false);
          if (!isGhost) {
            addSurfRearTube([[0.13, 0.28], [0.36, 0.28]], 0.0046, tlReverseMat, -0.010, false);
          }
        }

        // Layer 4: Outer curved clearcoat lens cover with black-frit border (-18mm rim -> -28mm center dome)
        if (!lowSpec) {
          const tlCoverGeo = buildParametricSurface(
            segU,
            segV,
            (u, v) => {
              const envU = isFull ? Math.min(1, Math.sin(u * Math.PI) * 2.6) : Math.sin(u * Math.PI);
              const dome = 0.010 * Math.max(0, envU * Math.sin(v * Math.PI));
              return evalTlOuter(u, v, -0.018 - dome);
            },
            flipRear
          );
          const tlCoverMesh = new THREE.Mesh(tlCoverGeo, tlCoverFritMat);
          tlCoverMesh.renderOrder = 5;
          bodyTilt.add(tlCoverMesh);
        }
        return;
      }
    };

    if (isGhost) {
      const ghostTailBar = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.68, 0.036, 0.018), brakeLightMat);
      ghostTailBar.position.set(0, (tlYBot + tlYTop) * 0.5, rearTailZ - 0.004);
      bodyTilt.add(ghostTailBar);
    } else if (hasFascia && tlBackMat) {
      if (ts.full) {
        buildRearCluster(0);
      } else {
        buildRearCluster(-1);
        buildRearCluster(1);
      }
    }

    // Rear Wing / Ducktail Spoiler + Endplates (surface-locked with user-adjustable wingPosZ & wingPosY!)
    const wingPosZ = Math.max(-0.24, Math.min(0.36, typeof style.wingPosZ === 'number' && isFinite(style.wingPosZ) ? style.wingPosZ : 0.0));
    const wingPosY = Math.max(-0.08, Math.min(0.20, typeof style.wingPosY === 'number' && isFinite(style.wingPosY) ? style.wingPosY : 0.0));
    const rearLipZ = Math.max(rearTailZ - 0.14, Math.min(glassRearZ + 0.18, rearTailZ + 0.12 + wingPosZ));
    const rearLipY = sampleGeoTopY(bodyGeo, Math.max(rearTailZ + 0.04, rearLipZ), 0.16) + wingPosY * 0.55;
    const pylonZ = Math.max(rearTailZ - 0.10, Math.min(glassRearZ + 0.20, rearTailZ + 0.22 + wingPosZ));
    const pylonDeckY = sampleGeoTopY(bodyGeo, Math.max(rearTailZ + 0.04, pylonZ), 0.18);

    const wingScale = Math.max(0.28, Math.min(1.55, style.wingScale !== undefined ? Number(style.wingScale) : 1.0));
    const glossCarbonMat = isGhost
      ? bodyMat
      : new THREE.MeshPhysicalMaterial({
          color: 0x151922,
          metalness: 0.36,
          roughness: 0.18,
          clearcoat: 0.95,
          clearcoatRoughness: 0.07,
          envMapIntensity: 1.65
        });

    // Watertight closed 3D aerodynamic lip/ducktail builder (follows rear trunk plan-view curve & seals endcaps!)
    const buildSculptedLipSolid = (spanHalfW, segS, evalSliceFn, mat) => {
      const nProf = 6;
      const ringVerts = [];
      for (let is = 0; is <= segS; is++) {
        const s = (is / segS) * 2 - 1; // -1..+1 left to right
        const x = s * spanHalfW;
        const xNorm = Math.min(1.0, Math.abs(x) / Math.max(0.4, wid * 0.455));
        const zCurveOff = evalTailSweepZ(xNorm);
        const zAnchor = rearLipZ + zCurveOff;
        const yAnchor = rearLipY - 0.004 - 0.008 * xNorm * xNorm;
        const sl = evalSliceFn(s, x, zAnchor, yAnchor);
        const h = Math.max(0.006, sl.height);
        const d = Math.max(0.022, sl.depth);
        const zOff = sl.zShift || 0;
        const lipT = Math.min(h * 0.38, sl.lipThick || 0.010);
        // 6-point closed aerodynamic cross-section loop (outward normals verified):
        ringVerts.push([
          [x, yAnchor - 0.008, zAnchor + d * 0.44 + zOff],                 // 0: front bonded leading edge
          [x, yAnchor + h * 0.28, zAnchor + d * 0.04 + zOff],              // 1: upper concave aero mid-ramp
          [x, yAnchor + h, zAnchor - d * 0.56 + zOff],                     // 2: crisp upper trailing edge
          [x, yAnchor + h - lipT, zAnchor - d * 0.58 + zOff],              // 3: trailing bevel edge
          [x, yAnchor + h * 0.18 - 0.008, zAnchor - d * 0.16 + zOff],      // 4: underside return
          [x, yAnchor - 0.014, zAnchor + d * 0.14 + zOff]                  // 5: underside base anchor
        ]);
      }

      const positions = [];
      const pushTri = (a, b, c) => {
        positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      };
      for (let is = 0; is < segS; is++) {
        const r0 = ringVerts[is];
        const r1 = ringVerts[is + 1];
        for (let k = 0; k < nProf; k++) {
          const kn = (k + 1) % nProf;
          pushTri(r0[k], r1[k], r0[kn]);
          pushTri(r1[k], r1[kn], r0[kn]);
        }
      }
      // Seal left (is=0) and right (is=segS) endcaps
      const capL = ringVerts[0];
      const capR = ringVerts[segS];
      for (let k = 1; k < nProf - 1; k++) {
        pushTri(capL[0], capL[k], capL[k + 1]);
        pushTri(capR[0], capR[k + 1], capR[k]);
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = !isGhost;
      mesh.receiveShadow = !isGhost;
      bodyTilt.add(mesh);
      return mesh;
    };

    const wStyle = style.wingStyle || 'lip';
    const lipHalfW = wid * 0.435 * Math.min(1.12, 0.46 + 0.54 * wingScale);
    const lipSmooth = (val, e0, e1) => {
      const t = Math.max(0, Math.min(1, (val - e0) / Math.max(1e-5, e1 - e0)));
      return t * t * (3 - 2 * t);
    };
    let aeroWingKind = 'lip';
    let aeroWingHalfW = lipHalfW * 0.96;
    let aeroWingY = rearLipY + 0.04;
    let aeroWingZ = rearLipZ - 0.08;
    let aeroWingStrength = 0.55;

    if (wStyle === 'none') {
      // Clean wingless rear deck
      aeroWingKind = 'body';
      aeroWingHalfW = wid * 0.41;
      aeroWingY = rearLipY + 0.025;
      aeroWingZ = rearLipZ - 0.04;
      aeroWingStrength = 0.46;
    } else if (wStyle === 'lip') {
      aeroWingKind = 'lip';
      aeroWingHalfW = lipHalfW * 0.95;
      aeroWingY = rearLipY + 0.040 * wingScale;
      aeroWingZ = rearLipZ - 0.09 * wingScale;
      aeroWingStrength = 0.58;
      // 1) Classic Slim Carbon OEM+ Lip Spoiler (sleek curved low-profile aero edge)
      buildSculptedLipSolid(
        lipHalfW,
        28,
        (s) => {
          const as = Math.abs(s);
          const endTaper = 1 - 0.58 * lipSmooth(as, 0.80, 1.0);
          return {
            height: 0.044 * wingScale * endTaper,
            depth: 0.125 * wingScale * (0.65 + 0.35 * endTaper),
            lipThick: 0.009
          };
        },
        glossCarbonMat
      );
    } else if (wStyle === 'm_lip') {
      aeroWingKind = 'spoiler';
      aeroWingHalfW = lipHalfW * 1.00;
      aeroWingY = rearLipY + 0.068 * wingScale;
      aeroWingZ = rearLipZ - 0.11 * wingScale;
      aeroWingStrength = 0.72;
      // 2) BMW M4 / PSM-Style Center-Notched Ducktail Lip (directly inspired by real M-Performance notched lip!)
      buildSculptedLipSolid(
        lipHalfW * 1.03,
        42,
        (s) => {
          const as = Math.abs(s);
          // Crisp flat-bottomed center cutout notch (|s| < 0.24) stepping sharply up to aggressive outer kick-up wings!
          const notchRise = lipSmooth(as, 0.22, 0.36);
          const outerEdge = 1 - 0.36 * lipSmooth(as, 0.90, 1.0);
          const wingPeak = (0.42 + 0.58 * notchRise) * outerEdge;
          return {
            height: 0.084 * wingScale * wingPeak,
            depth: (0.125 + 0.070 * notchRise) * wingScale * (0.78 + 0.22 * outerEdge),
            zShift: 0.020 * (1 - notchRise) * wingScale,
            lipThick: 0.011
          };
        },
        glossCarbonMat
      );
    } else if (wStyle === 'ducktail') {
      aeroWingKind = 'spoiler';
      aeroWingHalfW = lipHalfW * 1.01;
      aeroWingY = rearLipY + 0.082 * wingScale;
      aeroWingZ = rearLipZ - 0.14 * wingScale;
      aeroWingStrength = 0.84;
      // 3) High-Kick Swept Ducktail (Porsche Sport Classic / GR86 / Rocket Bunny integrated body-color ducktail + carbon gurney edge)
      buildSculptedLipSolid(
        lipHalfW * 1.04,
        36,
        (s) => {
          const as = Math.abs(s);
          const arch = 1 - 0.42 * Math.pow(as, 2.2);
          const tipDrop = 1 - 0.35 * lipSmooth(as, 0.88, 1.0);
          const k = arch * tipDrop;
          return {
            height: 0.096 * wingScale * k,
            depth: 0.205 * wingScale * (0.62 + 0.38 * k),
            zShift: -0.010 * wingScale * arch,
            lipThick: 0.014
          };
        },
        bodyMat
      );
      // Slim dark carbon trailing gurney strip along upper edge of ducktail
      if (!isGhost) {
        const gPts = [];
        for (let i = 0; i <= 20; i++) {
          const s = (i / 20) * 2 - 1;
          const as = Math.abs(s);
          const x = s * lipHalfW * 0.96;
          const xNorm = Math.min(1.0, Math.abs(x) / Math.max(0.4, wid * 0.455));
          const arch = 1 - 0.42 * Math.pow(as, 2.2);
          const tipDrop = 1 - 0.35 * lipSmooth(as, 0.88, 1.0);
          const k = arch * tipDrop;
          const h = 0.096 * wingScale * k;
          const d = 0.205 * wingScale * (0.62 + 0.38 * k);
          gPts.push(new THREE.Vector3(
            x,
            rearLipY - 0.004 - 0.008 * xNorm * xNorm + h + 0.003,
            rearLipZ + evalTailSweepZ(xNorm) - d * 0.56 - 0.010 * wingScale * arch
          ));
        }
        addCurvedTube(gPts, 0.0065, 24, 6, glossCarbonMat);
      }
    } else if (wStyle === 'wicker') {
      aeroWingKind = 'spoiler';
      aeroWingHalfW = lipHalfW * 1.01;
      aeroWingY = rearLipY + 0.11 * wingScale;
      aeroWingZ = rearLipZ - 0.14 * wingScale;
      aeroWingStrength = 0.96;
      // 4) Track / Muscle 2-Piece Wickerbill Spoiler (notched base + smoked translucent gurney flap + 6 machined mounting bolts)
      buildSculptedLipSolid(
        lipHalfW * 1.04,
        36,
        (s) => {
          const as = Math.abs(s);
          const notch = 0.72 + 0.28 * lipSmooth(as, 0.16, 0.30);
          const edge = 1 - 0.28 * lipSmooth(as, 0.90, 1.0);
          return {
            height: 0.068 * wingScale * notch * edge,
            depth: 0.165 * wingScale * (0.80 + 0.20 * edge),
            lipThick: 0.012
          };
        },
        glossCarbonMat
      );
      if (!isGhost) {
        // Second-tier translucent smoked polycarbonate wickerbill gurney blade bolted behind base spoiler
        const wickerMat = new THREE.MeshPhysicalMaterial({
          color: 0x0b1019,
          metalness: 0.15,
          roughness: 0.08,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.62,
          side: THREE.DoubleSide
        });
        const wickGeo = buildParametricSurface(
          26,
          4,
          (u, v) => {
            const s = u * 2 - 1;
            const as = Math.abs(s);
            const x = s * lipHalfW * 0.94;
            const xNorm = Math.min(1.0, Math.abs(x) / Math.max(0.4, wid * 0.455));
            const baseZ = rearLipZ + evalTailSweepZ(xNorm) - 0.165 * wingScale * 0.54;
            const baseY = rearLipY - 0.004 - 0.008 * xNorm * xNorm + 0.020 * wingScale;
            const centerDip = 0.64 + 0.36 * lipSmooth(as, 0.16, 0.30);
            const edgeCut = 1 - 0.24 * lipSmooth(as, 0.90, 1.0);
            const wH = 0.095 * wingScale * centerDip * edgeCut;
            return new THREE.Vector3(x, baseY + v * wH, baseZ - 0.010 - v * 0.026 * wingScale);
          },
          true
        );
        const wickMesh = new THREE.Mesh(wickGeo, wickerMat);
        wickMesh.renderOrder = 5;
        bodyTilt.add(wickMesh);

        // 6 machined silver-chrome hex mounting bolts across the wickerbill face
        const boltGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.012, 6);
        boltGeo.rotateX(Math.PI * 0.5);
        [-0.78, -0.46, -0.18, 0.18, 0.46, 0.78].forEach((bs) => {
          const bx = bs * lipHalfW * 0.94;
          const xNorm = Math.min(1.0, Math.abs(bx) / Math.max(0.4, wid * 0.455));
          const bz = rearLipZ + evalTailSweepZ(xNorm) - 0.165 * wingScale * 0.54 - 0.024;
          const by = rearLipY - 0.008 * xNorm * xNorm + 0.044 * wingScale;
          const bolt = new THREE.Mesh(boltGeo, rimMat);
          bolt.position.set(bx, by, bz);
          bodyTilt.add(bolt);
        });
      }
    } else if (wStyle === 'split_lip') {
      aeroWingKind = 'spoiler';
      aeroWingHalfW = lipHalfW * 0.98;
      aeroWingY = rearLipY + 0.092 * wingScale;
      aeroWingZ = rearLipZ - 0.12 * wingScale;
      aeroWingStrength = 0.92;
      // 5) Twin-Blade Split Aero Ducktail (aggressive left & right rising corner blades + open center aero channel)
      [-1, 1].forEach((side) => {
        const halfSpan = lipHalfW * 0.38;
        const centerX = side * lipHalfW * 0.60;
        const nProf = 6;
        const segS = 14;
        const ringVerts = [];
        for (let is = 0; is <= segS; is++) {
          const u = is / segS; // 0 = inner edge, 1 = outer edge
          const x = side > 0 ? (centerX - halfSpan + u * halfSpan * 2) : (centerX - halfSpan + u * halfSpan * 2);
          const uFromInner = side > 0 ? u : (1 - u);
          const xNorm = Math.min(1.0, Math.abs(x) / Math.max(0.4, wid * 0.455));
          const zAnchor = rearLipZ + evalTailSweepZ(xNorm);
          const yAnchor = rearLipY - 0.004 - 0.008 * xNorm * xNorm;
          const innerRamp = lipSmooth(uFromInner, 0.0, 0.30);
          const outerTaper = 1 - 0.25 * lipSmooth(uFromInner, 0.85, 1.0);
          const h = (0.026 + 0.072 * innerRamp) * wingScale * outerTaper;
          const d = (0.11 + 0.08 * innerRamp) * wingScale;
          const lipT = 0.010;
          ringVerts.push([
            [x, yAnchor - 0.008, zAnchor + d * 0.42],
            [x, yAnchor + h * 0.30, zAnchor + d * 0.02],
            [x, yAnchor + h, zAnchor - d * 0.58],
            [x, yAnchor + h - lipT, zAnchor - d * 0.60],
            [x, yAnchor + h * 0.18 - 0.008, zAnchor - d * 0.16],
            [x, yAnchor - 0.014, zAnchor + d * 0.12]
          ]);
        }
        const pos = [];
        const pTri = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
        for (let is = 0; is < segS; is++) {
          for (let k = 0; k < nProf; k++) {
            const kn = (k + 1) % nProf;
            pTri(ringVerts[is][k], ringVerts[is + 1][k], ringVerts[is][kn]);
            pTri(ringVerts[is + 1][k], ringVerts[is + 1][kn], ringVerts[is][kn]);
          }
        }
        for (let k = 1; k < nProf - 1; k++) {
          pTri(ringVerts[0][0], ringVerts[0][k], ringVerts[0][k + 1]);
          pTri(ringVerts[segS][0], ringVerts[segS][k + 1], ringVerts[segS][k]);
        }
        const spGeo = new THREE.BufferGeometry();
        spGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        spGeo.computeVertexNormals();
        const spMesh = new THREE.Mesh(spGeo, glossCarbonMat);
        spMesh.castShadow = !isGhost;
        bodyTilt.add(spMesh);
      });
      // Low center carbon accent trim connecting the twin blades cleanly across trunk edge
      buildSculptedLipSolid(
        lipHalfW * 0.30,
        10,
        () => ({ height: 0.020 * wingScale, depth: 0.085 * wingScale, zShift: 0.022 * wingScale, lipThick: 0.008 }),
        carbonMat
      );
    } else if (wStyle === 'roof_wing' && !isRoadster) {
      // W177 A45 S AMG Aero Package Roof-Edge Hatchback Wing (Twin Stanchions + Airfoil Blade + Vertical Endplates)
      const rwBackC = evalRoofSurface(0.5, 0.015, 0);
      const rwHalfW = Math.min(wid * 0.44, topHalfRear * 1.04) * Math.min(1.16, 0.55 + 0.45 * wingScale);
      const rwChord = 0.215 * Math.min(1.25, 0.52 + 0.48 * wingScale);
      const rwLift = Math.max(0.028, 0.048 * wingScale + wingPosY * 0.7);
      const rwTopY = rwBackC.y + rwLift;
      const rwBladeZ = rwBackC.z - 0.075 * wingScale + wingPosZ * 0.5;
      aeroWingKind = 'wing';
      aeroWingHalfW = rwHalfW;
      aeroWingY = rwTopY + 0.018;
      aeroWingZ = rwBladeZ - rwChord * 0.48;
      aeroWingStrength = 1.08;

      // 1) Twin sculpted gloss-black stanchion pedestals rooted cleanly onto rear roof panel
      [-1, 1].forEach((side) => {
        const uMount = side > 0 ? 0.76 : 0.24;
        const pRear = evalRoofSurface(uMount, 0.02, -0.010);
        const pFront = evalRoofSurface(uMount, 0.14, -0.010);
        const mountX = (pRear.x + pFront.x) * 0.5;
        const mountY = Math.min(pRear.y, pFront.y);
        const mountZ = (pRear.z + pFront.z) * 0.5;
        const stProf = [
          [-0.145, Math.max(0.01, rwTopY - mountY + 0.008)],
          [0.055,  Math.max(0.01, rwTopY - mountY + 0.006)],
          [0.145,  0.0],
          [-0.035, 0.0]
        ];
        const stGeo = createBeveledProfileGeo(stProf, 0.042, 0.005, 0.007, 1, { curveSegments: 8, bevelSegments: 2 });
        const stMesh = new THREE.Mesh(stGeo, glossBlackMat);
        stMesh.position.set(mountX, mountY, rwBladeZ + 0.075 + Math.max(-0.04, Math.min(0.06, mountZ - rwBladeZ - 0.08)));
        stMesh.castShadow = !isGhost;
        bodyTilt.add(stMesh);
      });

      // 2) Watertight cambered airfoil roof wing blade (angled slightly upward for authentic hot-hatch stance)
      const rwSegS = 20;
      const rwRings = [];
      for (let is = 0; is <= rwSegS; is++) {
        const s = (is / rwSegS) * 2 - 1;
        const x = s * rwHalfW;
        const archY = 0.012 * (1 - s * s);
        const zSweep = -0.020 * (1 - s * s);
        const yC = rwTopY + archY;
        const zC = rwBladeZ + zSweep;
        const thick = 0.026 * (0.85 + 0.15 * (1 - s * s));
        const pitchLift = 0.024 * wingScale;
        rwRings.push([
          [x, yC - thick * 0.15 - pitchLift * 0.35, zC + rwChord * 0.50],
          [x, yC + thick * 0.50, zC + rwChord * 0.14],
          [x, yC + thick * 0.45 + pitchLift, zC - rwChord * 0.48],
          [x, yC + thick * 0.12 + pitchLift, zC - rwChord * 0.50],
          [x, yC - thick * 0.42, zC - rwChord * 0.04],
          [x, yC - thick * 0.40 - pitchLift * 0.30, zC + rwChord * 0.34]
        ]);
      }
      const rwPos = [];
      const rwPushTri = (a, b, c) => rwPos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      for (let is = 0; is < rwSegS; is++) {
        for (let k = 0; k < 6; k++) {
          const kn = (k + 1) % 6;
          rwPushTri(rwRings[is][k], rwRings[is + 1][k], rwRings[is][kn]);
          rwPushTri(rwRings[is + 1][k], rwRings[is + 1][kn], rwRings[is][kn]);
        }
      }
      for (let k = 1; k < 5; k++) {
        rwPushTri(rwRings[0][0], rwRings[0][k], rwRings[0][k + 1]);
        rwPushTri(rwRings[rwSegS][0], rwRings[rwSegS][k + 1], rwRings[rwSegS][k]);
      }
      const rwBladeGeo = new THREE.BufferGeometry();
      rwBladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(rwPos, 3));
      rwBladeGeo.computeVertexNormals();
      const rwBladeMesh = new THREE.Mesh(rwBladeGeo, glossBlackMat);
      rwBladeMesh.castShadow = !isGhost;
      bodyTilt.add(rwBladeMesh);

      // Subtle gloss-carbon trailing gurney flip edge
      if (!isGhost) {
        const gPts = [];
        for (let i = 0; i <= 14; i++) {
          const s = (i / 14) * 2 - 1;
          const x = s * (rwHalfW - 0.014);
          const archY = 0.012 * (1 - s * s);
          const zSweep = -0.020 * (1 - s * s);
          gPts.push(new THREE.Vector3(x, rwTopY + archY + 0.016 + 0.024 * wingScale, rwBladeZ + zSweep - rwChord * 0.49));
        }
        addCurvedTube(gPts, 0.0052, 16, 6, glossCarbonMat);
      }

      // 3) Twin sculpted vertical AMG aero endplates curving neatly toward the upper hatch shoulder
      const epProf = [
        [-rwChord * 0.56, 0.056 * wingScale],
        [rwChord * 0.38,  0.026 * wingScale],
        [rwChord * 0.58, -0.048 * wingScale],
        [-rwChord * 0.36, -0.068 * wingScale]
      ];
      const epGeo = createBeveledProfileGeo(epProf, 0.018, 0.004, 0.005, 1, { curveSegments: 6, bevelSegments: 1 });
      [-1, 1].forEach((side) => {
        const ep = new THREE.Mesh(epGeo, glossBlackMat);
        ep.position.set(side * (rwHalfW + 0.004), rwTopY + 0.006, rwBladeZ);
        ep.rotation.z = side * -0.06;
        ep.castShadow = !isGhost;
        bodyTilt.add(ep);
      });
    } else if (wStyle === 'ioniq_swan') {
      // Dedicated selectable N swan-neck wing (responsive width + deck-to-blade locked pylons + zero floating gaps; usable on ANY car!)
      const wingWScale = Math.min(1.24, 0.38 + 0.62 * wingScale);
      const wingH = Math.max(0.06, 0.140 * wingScale + wingPosY);
      const wingW = wid * 0.88 * wingWScale;
      const wingChord = 0.23 * Math.max(0.45, Math.min(1.25, wingScale));
      const bladeThick = 0.024 * Math.max(0.7, Math.min(1.15, wingScale));
      const wingBladeZ = pylonZ - 0.065;
      const pylonX = Math.min(wingW * 0.34, Math.max(0.14, wingW * 0.29));
      const baseSampleZ = Math.max(rearTailZ + 0.06, Math.min(glassRearZ + 0.16, pylonZ));
      const deckYAtSide = sampleGeoTopY(bodyGeo, baseSampleZ, Math.max(0.10, pylonX));
      const wingTopY = Math.max(pylonDeckY, deckYAtSide) + wingH;

      // Vector-locked slender swan-neck pylons spanning continuously from inside the rear deck up into the wing blade underside (zero air gap at any scale/pos!)
      const pTopZ = wingBladeZ + Math.min(0.02, wingChord * 0.08);
      const pTopY = wingTopY - bladeThick * 0.05;
      const pBotZ = baseSampleZ;
      const pBotY = deckYAtSide - 0.036;
      const pDx = pTopZ - pBotZ;
      const pDy = pTopY - pBotY;
      const pLen = Math.max(0.08, Math.hypot(pDx, pDy) + 0.014);
      const pTiltX = Math.atan2(pDx, pDy);
      const pGeo = new THREE.BoxGeometry(0.024 * Math.max(0.75, Math.min(1.15, wingScale)), pLen, 0.062 * Math.max(0.75, Math.min(1.2, wingScale)));
      [-1, 1].forEach((side) => {
        const pylon = new THREE.Mesh(pGeo, glossBlackMat);
        pylon.position.set(side * pylonX, (pBotY + pTopY) * 0.5, (pBotZ + pTopZ) * 0.5);
        pylon.rotation.x = pTiltX;
        bodyTilt.add(pylon);
      });

      // Sleek two-tone airfoil blade: gloss-black underside + body-colored upper skin
      const wingUnder = new THREE.Mesh(new THREE.BoxGeometry(wingW, bladeThick * 0.65, wingChord), glossBlackMat);
      wingUnder.position.set(0, wingTopY - bladeThick * 0.22, wingBladeZ);
      wingUnder.rotation.x = -0.09;
      wingUnder.castShadow = !isGhost;

      const wingTop = new THREE.Mesh(new THREE.BoxGeometry(wingW * 0.996, bladeThick * 0.48, wingChord * 0.97), bodyMat);
      wingTop.position.set(0, wingTopY + bladeThick * 0.22, wingBladeZ + 0.002);
      wingTop.rotation.x = -0.09;
      wingTop.castShadow = !isGhost;

      // Edge-pivoted downturned outer airfoil tip extensions (zero seam gap at ANY wingScale/wingPosZ/wingPosY!)
      const tipLen = 0.088 * Math.max(0.45, Math.min(1.24, 0.40 + 0.60 * wingScale));
      const tipGeo = new THREE.BoxGeometry(tipLen, bladeThick * 0.62, wingChord * 0.88);
      const tipTopGeo = new THREE.BoxGeometry(tipLen * 0.98, bladeThick * 0.46, wingChord * 0.85);
      [-1, 1].forEach((side) => {
        const tipPivot = new THREE.Group();
        tipPivot.position.set(side * (wingW * 0.5 - 0.004), wingTopY, wingBladeZ);
        tipPivot.rotation.x = -0.09;
        tipPivot.rotation.z = -side * 0.52;
        const tipUnder = new THREE.Mesh(tipGeo, glossBlackMat);
        tipUnder.position.set(side * (tipLen * 0.5 - 0.004), -bladeThick * 0.22, 0);
        const tipTop = new THREE.Mesh(tipTopGeo, bodyMat);
        tipTop.position.set(side * (tipLen * 0.5 - 0.004), bladeThick * 0.20, 0.002);
        tipPivot.add(tipUnder, tipTop);
        bodyTilt.add(tipPivot);
      });

      bodyTilt.add(wingUnder, wingTop);
      aeroWingKind = 'wing';
      aeroWingHalfW = wingW * 0.505;
      aeroWingY = wingTopY + 0.028;
      aeroWingZ = wingBladeZ - wingChord * 0.48;
      aeroWingStrength = 1.38;
    } else if (wStyle === 'rally') {
      // V26.2 Sculpted Subaru WRX STI / Evo Motorsport Rally Wing (Swept Curved Side Stanchions + Airfoil Blade + Twin Vortex Stabilizers!)
      const rWingH = Math.max(0.06, 0.235 * wingScale + wingPosY);
      const rHalfW = wid * 0.435 * Math.min(1.12, 0.46 + 0.54 * wingScale);
      const rChord = 0.245 * Math.min(1.24, 0.44 + 0.56 * wingScale);
      const rBaseZ = rearLipZ + 0.08;
      const rDeckY = sampleGeoTopY(bodyGeo, Math.max(rearTailZ + 0.05, rBaseZ), 0.16);
      const rTopY = rDeckY + rWingH;
      const rBladeZ = rBaseZ - 0.085;
      aeroWingKind = 'wing';
      aeroWingHalfW = rHalfW - 0.015;
      aeroWingY = rTopY + 0.012;
      aeroWingZ = rBladeZ - rChord * 0.48;
      aeroWingStrength = 1.15;

      // 1) Sculpted Swept-Back Curved Outer Side Stanchions (flow organically from trunk deck up into wing tips!)
      const stProfile = [
        [-0.02, -0.018],                         // rear trunk base anchor (tucked inside deck)
        [0.19, -0.018],                          // front trunk base anchor
        [0.14, rWingH * 0.38],                   // swept leading edge lower curve
        [0.04, rWingH * 0.94],                   // swept leading edge upper shoulder
        [0.01, rWingH + 0.022],                  // rounded upper front lip
        [-0.20, rWingH + 0.028],                 // upper trailing tip
        [-0.22, rWingH - 0.008],                 // rear trailing taper
        [-0.10, rWingH * 0.44]                   // concave inner trailing edge sweeping smoothly to trunk
      ];
      const stanchGeo = createBeveledProfileGeo(stProfile, 0.030, 0.008, 0.010, 1, { curveSegments: 12, bevelSegments: 2 });
      [-1, 1].forEach((side) => {
        const sx = side * (rHalfW - 0.022);
        const stMesh = new THREE.Mesh(stanchGeo, bodyMat);
        stMesh.position.set(sx, rDeckY, rBaseZ);
        stMesh.rotation.z = side * 0.095; // subtle sporty inward cant toward roof!
        stMesh.castShadow = !isGhost;
        bodyTilt.add(stMesh);

        // Flush dark mounting plinth at stanchion base
        if (!isGhost) {
          const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.016, 0.22), glossBlackMat);
          plinth.position.set(sx + side * 0.004, rDeckY - 0.002, rBaseZ + 0.08);
          bodyTilt.add(plinth);
        }
      });

      // 2) Watertight Cambered NACA Airfoil Upper Wing Blade (slight sporty center arch + crisp trailing gurney!)
      const rSegS = 22;
      const rRings = [];
      for (let is = 0; is <= rSegS; is++) {
        const s = (is / rSegS) * 2 - 1;
        const x = s * (rHalfW - 0.015);
        const archY = 0.014 * (1 - s * s);
        const zSweep = -0.014 * (1 - s * s);
        const yC = rTopY + archY;
        const zC = rBladeZ + zSweep;
        const thick = 0.032 * (0.86 + 0.14 * (1 - s * s));
        rRings.push([
          [x, yC - thick * 0.10, zC + rChord * 0.50],          // 0: rounded leading nose
          [x, yC + thick * 0.52, zC + rChord * 0.16],          // 1: upper front camber peak
          [x, yC + thick * 0.42, zC - rChord * 0.48],          // 2: upper trailing edge
          [x, yC + thick * 0.14, zC - rChord * 0.50],          // 3: crisp trailing bevel
          [x, yC - thick * 0.44, zC - rChord * 0.04],          // 4: concave lower airfoil surface
          [x, yC - thick * 0.42, zC + rChord * 0.34]           // 5: lower leading transition
        ]);
      }
      const rPos = [];
      const rPushTri = (a, b, c) => rPos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      for (let is = 0; is < rSegS; is++) {
        for (let k = 0; k < 6; k++) {
          const kn = (k + 1) % 6;
          rPushTri(rRings[is][k], rRings[is + 1][k], rRings[is][kn]);
          rPushTri(rRings[is + 1][k], rRings[is + 1][kn], rRings[is][kn]);
        }
      }
      for (let k = 1; k < 5; k++) {
        rPushTri(rRings[0][0], rRings[0][k], rRings[0][k + 1]);
        rPushTri(rRings[rSegS][0], rRings[rSegS][k + 1], rRings[rSegS][k]);
      }
      const rBladeGeo = new THREE.BufferGeometry();
      rBladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
      rBladeGeo.computeVertexNormals();
      const rBladeMesh = new THREE.Mesh(rBladeGeo, bodyMat);
      rBladeMesh.castShadow = !isGhost;
      bodyTilt.add(rBladeMesh);

      // Subtle gloss-carbon trailing gurney strip along upper edge
      if (!isGhost) {
        const rGurnPts = [];
        for (let i = 0; i <= 14; i++) {
          const s = (i / 14) * 2 - 1;
          const x = s * (rHalfW - 0.032);
          const archY = 0.014 * (1 - s * s);
          const zSweep = -0.014 * (1 - s * s);
          rGurnPts.push(new THREE.Vector3(x, rTopY + archY + 0.017, rBladeZ + zSweep - rChord * 0.49));
        }
        addCurvedTube(rGurnPts, 0.0052, 16, 6, glossCarbonMat);
      }

      // 3) Twin Slim STI-Style Inner Vortex Stabilizer Fins (sleek beveled carbon fins between trunk & airfoil!)
      const stabProf = [
        [-0.01, -0.012],
        [0.14, -0.012],
        [0.06, rWingH + 0.005],
        [-0.14, rWingH + 0.005],
        [-0.11, rWingH * 0.42]
      ];
      const stabGeo = createBeveledProfileGeo(stabProf, 0.014, 0.003, 0.004, 1);
      [-0.28, 0.28].forEach((fFrac) => {
        const stab = new THREE.Mesh(stabGeo, glossCarbonMat);
        stab.position.set(rHalfW * fFrac, rDeckY, rBaseZ - 0.01);
        bodyTilt.add(stab);
      });
    } else {
      const wingH = Math.max(0.06, (wStyle === 'swan' ? 0.32 : 0.24) * wingScale + wingPosY);
      const wingTopY = pylonDeckY + wingH;
      const wingBladeZ = pylonZ - 0.08;
      const wingW = wid * 0.94 * Math.min(1.24, 0.38 + 0.62 * wingScale);
      const pylonX = Math.min(0.38, wingW * 0.28);
      const pylonDepth = 0.19 * Math.max(0.55, Math.min(1.20, 0.45 + 0.55 * wingScale));
      const pylonGeo = new THREE.BoxGeometry(0.044 * Math.max(0.65, Math.min(1.15, wingScale)), wingH + 0.09, pylonDepth);
      const pylonL = new THREE.Mesh(pylonGeo, carbonMat);
      pylonL.position.set(pylonX, pylonDeckY + wingH * 0.5 - 0.03, pylonZ);
      const pylonR = new THREE.Mesh(pylonGeo, carbonMat);
      pylonR.position.set(-pylonX, pylonDeckY + wingH * 0.5 - 0.03, pylonZ);
      if (wStyle === 'swan') {
        pylonL.rotation.x = 0.22;
        pylonR.rotation.x = 0.22;
        pylonL.position.z = pylonZ - 0.03;
        pylonR.position.z = pylonZ - 0.03;
      }

      const wingBladeChord = 0.34 * Math.max(0.42, Math.min(1.30, wingScale));
      const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.040 * Math.max(0.65, Math.min(1.18, wingScale)), wingBladeChord), carbonMat);
      wingBlade.position.set(0, wingTopY, wingBladeZ);
      wingBlade.rotation.x = -0.10;
      wingBlade.castShadow = !isGhost;

      const epW = 0.032;
      const epH = Math.max(0.055, 0.17 * wingScale);
      const epD = 0.40 * Math.max(0.50, Math.min(1.26, 0.38 + 0.62 * wingScale));
      const epGeo = new THREE.BoxGeometry(epW, epH, epD);
      const epL = new THREE.Mesh(epGeo, bodyMat);
      epL.position.set(wingW * 0.5, wingTopY - 0.008, wingBladeZ);
      const epR = new THREE.Mesh(epGeo, bodyMat);
      epR.position.set(-wingW * 0.5, wingTopY - 0.008, wingBladeZ);
      bodyTilt.add(pylonL, pylonR, wingBlade, epL, epR);
      aeroWingKind = 'wing';
      aeroWingHalfW = wingW * 0.505;
      aeroWingY = wingTopY + 0.035;
      aeroWingZ = wingBladeZ - wingBladeChord * 0.48;
      aeroWingStrength = wStyle === 'swan' ? 1.38 : 1.22;
    }

    // 5B. Iconic Real-World Model-Specific Exterior Details (Surface-Locked, Zero Floating)
    if (!isGhost) {
      const redTrimMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        metalness: 0.35,
        roughness: 0.25,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.22
      });
      const yellowStripeMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        metalness: 0.25,
        roughness: 0.22
      });
      const matteStripeMat = new THREE.MeshStandardMaterial({
        color: 0x111318,
        metalness: 0.15,
        roughness: 0.72
      });
      const roofSurfaceY = roofGeoRef ? sampleGeoTopY(roofGeoRef, roofMidZ, 0.24) : roofPeakY + 0.04;

      if (id === 'wrx') {
        // Subaru WRX STI: 4-wheel red rally mudflaps (grille STI accent now integrated in FasciaAssets)
        const mudflapMat = new THREE.MeshStandardMaterial({
          color: 0x8f141b,
          metalness: 0.04,
          roughness: 0.72
        });
        const flapW = 0.155;
        const flapH = 0.145;
        const flapT = 0.010;
        const mzFront = frontZ - wheelRadius - 0.045;
        const mzRear = Math.max(rearValenceZ + 0.04, rearZ - wheelRadius - 0.040);
        [mzFront, mzRear].forEach((mz) => {
          const frameHalfW = sampleUncarvedHalfW(mz, 0.16, 0.34);
          const fxAbs = Math.max(0.45, frameHalfW - flapW * 0.38);
          const fy = Math.min(skirtY, 0.21) - 0.035;
          [-1, 1].forEach((side) => {
            const flap = new THREE.Mesh(new THREE.BoxGeometry(flapW, flapH, flapT), mudflapMat);
            flap.position.set(side * fxAbs, fy, mz);
            flap.rotation.x = 0.08;
            bodyTilt.add(flap);
          });
        });
      } else if (id === 'avante_n') {
        // Hyundai Avante N: flush red N-Line lower bumper lip anchored directly onto front bumper bottom (ZERO floating gap!)
        const fRedPts = [];
        const avLipY = hasFrontSplitter ? splitterY - 0.005 : frontBumperBotY + 0.009;
        for (let i = 0; i <= 12; i++) {
          const s = (i / 12) * 2 - 1;
          const fx = s * wid * 0.42 * spWedgeScale;
          if (hasFrontSplitter) {
            const xN = Math.min(1.0, Math.abs(fx) / Math.max(0.4, wid * 0.455));
            const avTuck = 0.014 * Math.pow(Math.abs(s), 4);
            fRedPts.push(new THREE.Vector3(fx, avLipY, frontValenceZ + spFrontLead + 0.006 - fLipSweep * xN * xN - avTuck));
          } else {
            const hit = projectPointOntoFront(fx, avLipY);
            fRedPts.push(new THREE.Vector3(hit.x, hit.y, hit.z + 0.006));
          }
        }
        addCurvedTube(fRedPts, 0.009, 16, 6, redTrimMat);
        if (!showDiffuser) {
          const rRedW = trunkTaperMult > 1.75 ? Math.min(wid * 0.76, rearFasciaMaxX * 1.75) : wid * 0.76;
          const rRed = new THREE.Mesh(new THREE.BoxGeometry(rRedW, 0.022, 0.048), redTrimMat);
          rRed.position.set(0, diffCenterY - 0.01, rearValenceZ - 0.010);
          bodyTilt.add(rRed);
        }
        if (style.wingStyle === 'gt' || style.wingStyle === 'swan') {
          const midH = Math.max(0.14, (wStyle === 'swan' ? 0.32 : 0.24) * wingScale + wingPosY + 0.06);
          const midPylon = new THREE.Mesh(new THREE.BoxGeometry(0.05, midH, 0.18), carbonMat);
          midPylon.position.set(0, pylonDeckY + midH * 0.42, pylonZ);
          bodyTilt.add(midPylon);
        }
        [-1, 1].forEach((side) => {
          const sRed = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.032, skirtLen), redTrimMat);
          sRed.position.set(side * (skirtCenterX + skirtW * 0.5), skirtY, skirtMidZ);
          bodyTilt.add(sRed);
        });

        // CN7 FL seamless horizontal gloss-black upper visor + continuous ice-white DRL bridge joining both sharp headlights
        const avSpanHalfW = wid * 0.145;
        const avVisorY = yBotAdj + (yTopAdj - yBotAdj) * 0.49;
        const avDrlBridgeY = yBotAdj + (yTopAdj - yBotAdj) * 0.666;
        const avVisorPts = [];
        const avDrlPts = [];
        for (let i = 0; i <= 12; i++) {
          const tx = -avSpanHalfW + (i / 12) * (avSpanHalfW * 2);
          const vHit = projectPointOntoFront(tx, avVisorY);
          const dHit = projectPointOntoFront(tx, avDrlBridgeY);
          avVisorPts.push(new THREE.Vector3(vHit.x, vHit.y, vHit.z + 0.003));
          avDrlPts.push(new THREE.Vector3(dHit.x, dHit.y, dHit.z + 0.011));
        }
        addSweptTrim(avVisorPts, 0.010, 0.006, 14, 6, glossBlackMat, 'up');
        addSweptTrim(avDrlPts, 0.0040, 0.0036, 16, 6, hlDrlMat, 'up');

        // Flush Hyundai oval 'H' emblem centered on the nose above the LED bridge
        const avHTex = getHyundaiHEmblemTexture();
        if (avHTex) {
          const avHMat = new THREE.MeshStandardMaterial({
            map: avHTex,
            transparent: true,
            alphaTest: 0.1,
            roughness: 0.18,
            metalness: 0.72,
            polygonOffset: true,
            polygonOffsetFactor: -3,
            polygonOffsetUnits: -3
          });
          const avEmbY = Math.min(hoodTopY - 0.022, yTopAdj + 0.036);
          const avEmbPt = projectPointOntoFront(0, avEmbY);
          const avEmb = new THREE.Mesh(new THREE.PlaneGeometry(0.112, 0.056), avHMat);
          avEmb.position.set(0, avEmbY, avEmbPt.z + 0.011);
          avEmb.rotation.x = -0.28;
          bodyTilt.add(avEmb);
        }
      } else if (id === 'ioniq6n') {
        // Hyundai IONIQ 6 N: 3-side gloss-black lower cladding + N red pinstripe + flush Hyundai H & N badges
        // 1) Front carbon/gloss-black splitter edge + crisp thin N red line across the lower front lip
        const i6LipY = hasFrontSplitter ? splitterY - 0.004 : frontBumperBotY + 0.010;
        const fRedPts = [];
        for (let i = 0; i <= 14; i++) {
          const s = (i / 14) * 2 - 1;
          const fx = s * wid * 0.435;
          if (hasFrontSplitter) {
            const xN = Math.min(1.0, Math.abs(fx) / Math.max(0.4, wid * 0.455));
            const cTuck = 0.014 * Math.pow(Math.abs(s), 4);
            fRedPts.push(new THREE.Vector3(fx, i6LipY, frontValenceZ + spFrontLead + 0.007 - fLipSweep * xN * xN - cTuck));
          } else {
            const hit = projectPointOntoFront(fx, i6LipY);
            fRedPts.push(new THREE.Vector3(hit.x, hit.y, hit.z + 0.007));
          }
        }
        addCurvedTube(fRedPts, 0.0072, 18, 6, redTrimMat);

        // Crisp gloss-black EV lower bumper band across the front nose
        const i6BandPts = [];
        for (let i = 0; i <= 12; i++) {
          const s = (i / 12) * 2 - 1;
          const bx = s * wid * 0.415;
          const hit = projectPointOntoFront(bx, frontBumperBotY + 0.068);
          i6BandPts.push(new THREE.Vector3(hit.x, hit.y, hit.z + 0.005));
        }
        addCurvedTube(i6BandPts, 0.013, 16, 6, glossBlackMat);

        // 2) Side thick gloss-black rocker skirt cladding + continuous N red horizontal stripe between wheel arches
        [-1, 1].forEach((side) => {
          const sClad = new THREE.Mesh(new THREE.BoxGeometry(skirtW + 0.012, 0.052, skirtLen + 0.02), glossBlackMat);
          sClad.position.set(side * (skirtCenterX + 0.004), skirtY + 0.042, skirtMidZ);
          const sRed = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.015, skirtLen + 0.015), redTrimMat);
          sRed.position.set(side * (skirtCenterX + skirtW * 0.5 + 0.009), skirtY - 0.004, skirtMidZ);
          bodyTilt.add(sClad, sRed);
        });

        // 3) Real-car full-width gloss-black rear bumper cladding, gunmetal diagonal trims, corner slits, parking sensors, dual-tone pixel reflectors & corner N red stripes (ZERO exhaust pipes)
        {
          const rearCladTopY = tlYBot + 0.012;
          const rearCladBotY = Math.max(0.19, diffCenterY - diffH * 0.42);
          const rearCladHalfW = Math.min(wid * 0.455, (i6RearHalfW > 0 ? i6RearHalfW : wid * 0.42) * 1.02);
          const rearCladMat = new THREE.MeshPhysicalMaterial({
            color: 0x05070b,
            metalness: 0.24,
            roughness: 0.16,
            clearcoat: 1.0,
            clearcoatRoughness: 0.12,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1
          });
          const gunmetalTrimMat = new THREE.MeshStandardMaterial({
            color: 0x262f3d,
            metalness: 0.48,
            roughness: 0.36,
            envMapIntensity: 1.15
          });
          const revPixelMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0xf1f5f9,
            emissiveIntensity: 0.72,
            roughness: 0.14,
            metalness: 0.15
          });
          const redPixelReflMat = new THREE.MeshStandardMaterial({
            color: 0xb91c1c,
            emissive: 0x991b1b,
            emissiveIntensity: 0.34,
            roughness: 0.22,
            metalness: 0.22
          });

          const evalRearCladPt = (u, v, zOut) => {
            const tx = -rearCladHalfW + u * (rearCladHalfW * 2);
            const ty = rearCladBotY + v * (rearCladTopY - rearCladBotY);
            const hit = projectPointOntoRear(tx, ty);
            return new THREE.Vector3(hit.x, hit.y, hit.z - (zOut !== undefined ? zOut : 0.004));
          };
          const cladGeo = buildParametricSurface(20, 8, (u, v) => evalRearCladPt(u, v, 0.004), true);
          bodyTilt.add(new THREE.Mesh(cladGeo, rearCladMat));

          // Sleek dark gloss-black upper bumper molding crease directly beneath the taillight apron
          const seamY = rearCladTopY - 0.054;
          const seamPts = [];
          for (let i = 0; i <= 14; i++) {
            const tx = -rearCladHalfW * 0.96 + (i / 14) * (rearCladHalfW * 1.92);
            const hit = projectPointOntoRear(tx, seamY);
            seamPts.push(new THREE.Vector3(hit.x, hit.y, hit.z - 0.008));
          }
          addCurvedTube(seamPts, 0.0075, 16, 6, rearCladMat);

          // Angled / \ dark satin gunmetal diagonal trim bars framing central trapezoidal pocket + vertical corner air-curtain slits + outer lower corner N red stripes
          const diagTopY = seamY - 0.008;
          const diagBotY = rearCladBotY + 0.095;
          [-1, 1].forEach((side) => {
            const pTop = projectPointOntoRear(side * rearCladHalfW * 0.54, diagTopY);
            const pBot = projectPointOntoRear(side * rearCladHalfW * 0.78, diagBotY);
            const dPts = [
              new THREE.Vector3(pTop.x, pTop.y, pTop.z - 0.011),
              new THREE.Vector3((pTop.x + pBot.x) * 0.5, (pTop.y + pBot.y) * 0.5, Math.min(pTop.z, pBot.z) - 0.012),
              new THREE.Vector3(pBot.x, pBot.y, pBot.z - 0.011)
            ];
            addSweptTrim(dPts, 0.022, 0.008, 10, 6, gunmetalTrimMat, 'up');

            // Subtle inner dark vertical pocket divider framing the central plate zone
            const divX = side * 0.215;
            const divT = projectPointOntoRear(divX, diagTopY - 0.004);
            const divB = projectPointOntoRear(divX, rearCladBotY + 0.072);
            addSweptTrim(
              [
                new THREE.Vector3(divT.x, divT.y, divT.z - 0.008),
                new THREE.Vector3(divB.x, divB.y, divB.z - 0.008)
              ],
              0.005,
              0.004,
              4,
              5,
              gunmetalTrimMat,
              'up'
            );

            // Outer vertical corner air-curtain slit (bezel + recessed dark vertical vane)
            const slitTop = projectPointOntoRear(side * rearCladHalfW * 0.905, seamY - 0.030);
            const slitBot = projectPointOntoRear(side * rearCladHalfW * 0.915, rearCladBotY + 0.105);
            const slitH = Math.max(0.06, slitTop.y - slitBot.y);
            const slitMid = new THREE.Vector3(
              (slitTop.x + slitBot.x) * 0.5,
              (slitTop.y + slitBot.y) * 0.5,
              (slitTop.z + slitBot.z) * 0.5 - 0.009
            );
            const slitFrame = new THREE.Mesh(new THREE.BoxGeometry(0.022, slitH, 0.012), gunmetalTrimMat);
            slitFrame.position.copy(slitMid);
            slitFrame.rotation.y = side * -0.18;
            const slitSlot = new THREE.Mesh(new THREE.BoxGeometry(0.012, slitH * 0.84, 0.015), rearCladMat);
            slitSlot.position.set(slitMid.x, slitMid.y, slitMid.z - 0.002);
            slitSlot.rotation.y = side * -0.18;
            bodyTilt.add(slitFrame, slitSlot);

            // Lower dual-tone pixel reflector clear ABOVE diffArch: outer 3x2 white reverse pixels + inner horizontal red pixel bar
            const reflY = Math.max(rearCladBotY + 0.118, diffCenterY + diffH * 0.54 + 0.036);
            // Outer white reverse pixel matrix (3 cols × 2 rows, clearly spaced outside the red strip)
            for (let rc = 0; rc < 3; rc++) {
              for (let rr = 0; rr < 2; rr++) {
                const wx = side * (rearCladHalfW * 0.725 - rc * 0.018);
                const wy = reflY + (rr === 0 ? -0.007 : 0.007);
                const wp = projectPointOntoRear(wx, wy);
                const wPix = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.010, 0.009), revPixelMat);
                wPix.position.set(wp.x, wp.y, wp.z - 0.014);
                bodyTilt.add(wPix);
              }
            }
            // Inner horizontal red pixel reflector strip toward center plate (clean gap from white pixels)
            const redStartX = rearCladHalfW * 0.585;
            const redEndX = 0.255;
            for (let ri = 0; ri < 7; ri++) {
              const rx = side * (redStartX + (ri / 6) * (redEndX - redStartX));
              const rp = projectPointOntoRear(rx, reflY);
              const rPix = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.009), redPixelReflMat);
              rPix.position.set(rp.x, rp.y, rp.z - 0.014);
              bodyTilt.add(rPix);
            }

            // Outermost lower corner N crimson red lip stripes (flush inside the black bumper corner)
            const cRedY = Math.max(rearCladBotY + 0.088, diffCenterY + diffH * 0.54 + 0.008);
            const cRedIn = projectPointOntoRear(side * rearCladHalfW * 0.78, cRedY);
            const cRedOut = projectPointOntoRear(side * rearCladHalfW * 0.945, cRedY + 0.004);
            addSweptTrim(
              [
                new THREE.Vector3(cRedIn.x, cRedIn.y, cRedIn.z - 0.012),
                new THREE.Vector3(cRedOut.x, cRedOut.y, cRedOut.z - 0.012)
              ],
              0.009,
              0.007,
              5,
              5,
              redTrimMat,
              'up'
            );
          });

          // 2 tiny dark parking sensor rings positioned cleanly above the black IONIQ 6 N plate
          const sensY = seamY - 0.024;
          [-0.145, 0.145].forEach((sx) => {
            const sp = projectPointOntoRear(sx, sensY);
            const sRing = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0022, 6, 12), gunmetalTrimMat);
            sRing.position.set(sp.x, sp.y, sp.z - 0.011);
            bodyTilt.add(sRing);
          });

          // Subtle lower gloss-black diffuser upper molding bar (keeps diffuser integrated seamlessly)
          if (showDiffuser) {
            const rValBar = new THREE.Mesh(new THREE.BoxGeometry(diffW + 0.016, 0.020, 0.024), glossBlackMat);
            rValBar.position.set(0, diffCenterY + diffH * 0.44, rearValenceZ + 0.004);
            bodyTilt.add(rValBar);
          }
        }

        // 4) Flush Hyundai oval 'H' emblem & 'N' badge decals (lightweight cached canvas textures)
        const hTex = getHyundaiHEmblemTexture();
        const nTex = getNBadgeTexture();
        if (hTex && nTex) {
          const hMat = new THREE.MeshStandardMaterial({
            map: hTex,
            transparent: true,
            alphaTest: 0.1,
            roughness: 0.18,
            metalness: 0.72,
            polygonOffset: true,
            polygonOffsetFactor: -3,
            polygonOffsetUnits: -3
          });
          const nMat = new THREE.MeshStandardMaterial({
            map: nTex,
            transparent: true,
            alphaTest: 0.1,
            roughness: 0.24,
            metalness: 0.35,
            polygonOffset: true,
            polygonOffsetFactor: -3,
            polygonOffsetUnits: -3
          });
          // Front nose center Hyundai 'H' emblem (above the slit headlights / black bumper band)
          const fEmbY = Math.min(hoodTopY - 0.024, yTopAdj + 0.044);
          const fEmbPt = projectPointOntoFront(0, fEmbY);
          const fEmb = new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.059), hMat);
          fEmb.position.set(0, fEmbY, fEmbPt.z + 0.012);
          fEmb.rotation.x = -0.30;
          bodyTilt.add(fEmb);

          // Front bumper upper-left 'N' badge (facing +Z, viewer's left = +X)
          const fNbPt = projectPointOntoFront(wid * 0.20, yBotAdj - 0.040);
          const fNb = new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.044), nMat);
          fNb.position.set(fNbPt.x, fNbPt.y, fNbPt.z + 0.012);
          fNb.rotation.y = 0.08;
          bodyTilt.add(fNb);

          // Rear deck center Hyundai 'H' emblem (above full-width pixel taillight bar)
          const rEmbY = Math.min(deckTopY - 0.022, tlYTop + 0.042);
          const rEmbPt = projectPointOntoRear(0, rEmbY);
          const rEmb = new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.059), hMat);
          rEmb.position.set(0, rEmbY, rEmbPt.z - 0.012);
          rEmb.rotation.y = Math.PI;
          bodyTilt.add(rEmb);

          // Rear 'N' badge seated cleanly BELOW the right ruby-red pixel cluster inside the gloss-black panel (zero pixel overlap!)
          const rNbPt = projectPointOntoRear(-wid * 0.285, tlYBot + 0.026);
          const rNb = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.034), nMat);
          rNb.position.set(rNbPt.x, rNbPt.y, rNbPt.z - 0.022);
          rNb.rotation.y = Math.PI;
          bodyTilt.add(rNb);
        }
      } else if (id === 'exige') {
        // Lotus Exige V6: sleek aerodynamic teardrop roof snorkel + smooth surface-conforming yellow hood & roof stripe
        addCurvedHoodPanel(0, 0.10, Math.max(glassFrontZ + 0.08, frontNoseZ * 0.34), frontNoseZ - 0.16, yellowStripeMat, 0.0055, 6, 12);
        addCurvedRoofStripe(0.5, 0.11, 0.04, 0.96, yellowStripeMat);
        addAerodynamicRoofScoop(0.62, 0.02, 0.125, 0.068, carbonMat);
      } else if (id === 'boss_v8') {
        // Mustang Boss 5.0: smooth curved twin matte-black hood & roof stripes (round fog pods now mounted cleanly in side intakes!)
        const bHoodStart = Math.max(glassFrontZ + 0.06, frontNoseZ * 0.18);
        const bHoodEnd = frontNoseZ - 0.16;
        [-0.21, 0.21].forEach((sx) => {
          addCurvedHoodPanel(sx, 0.072, bHoodStart, bHoodEnd, matteStripeMat, 0.0055, 5, 14);
          addCurvedRoofStripe(0.5 + (sx > 0 ? 0.17 : -0.17), 0.07, 0.04, 0.96, matteStripeMat);
        });
      } else if (id === 'm4') {
        // BMW F90 / F-body M4: Wide horizontal double-slat kidney grilles meeting headlights flush + hood powerdome + M lip badge
        const kYLo = Math.max(0.420, yBotAdj + 0.002);
        const kYHi = Math.min(yTopAdj - 0.004, 0.532);
        [-1, 1].forEach((side) => {
          const xA = side > 0 ? 0.016 : -wid * 0.160;
          const xB = side > 0 ? wid * 0.160 : -0.016;
          buildCurvedFrontIntake(xA, xB, kYLo, kYHi, 0.06, false, side > 0 ? 'kidney_r' : 'kidney_l');
        });

        addCurvedHoodPanel(0, 0.24, Math.max(glassFrontZ + 0.08, frontNoseZ * 0.20), frontNoseZ - 0.24, bodyMat, 0.016, 8, 12);

        // V27.1 Zero Z-Fighting BMW M Tri-Color Front Lip Stripes (anchored cleanly to splitter or bumper bottom)
        const mCols = [0x38bdf8, 0x1d4ed8, 0xdc2626];
        mCols.forEach((hex, idx) => {
          const x0 = -0.21 + idx * 0.142;
          const x1 = x0 + 0.136;
          const mMat = new THREE.MeshStandardMaterial({
            color: hex,
            roughness: 0.22,
            metalness: 0.18,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2
          });
          const mPts = [];
          for (let k = 0; k <= 4; k++) {
            const px = x0 + (k / 4) * (x1 - x0);
            if (hasFrontSplitter) {
              const xN = Math.min(1.0, Math.abs(px) / Math.max(0.4, wid * 0.455));
              const sNorm = Math.min(1.0, Math.abs(px) / Math.max(0.2, spHalfW));
              const cTuck = 0.014 * Math.pow(sNorm, 4);
              const zEdge = frontValenceZ + spFrontLead - fLipSweep * xN * xN - cTuck;
              mPts.push(new THREE.Vector3(px, splitterY - 0.0065, zEdge + 0.0075));
            } else {
              const hit = projectPointOntoFront(px, frontBumperBotY + 0.008);
              mPts.push(new THREE.Vector3(hit.x, hit.y, hit.z + 0.0075));
            }
          }
          addCurvedTube(mPts, 0.0052, 8, 6, mMat);
        });
      } else if (id === 'a45') {
        // Mercedes-AMG W177 A45 S: inverted-trapezoid Panamericana vertical-slat grille + twin hood powerdomes + aero flics + night-pack sill trim
        const pYLo = Math.max(0.400, yBotAdj - 0.015);
        const pYHi = Math.min(yTopAdj + 0.008, 0.562);
        buildCurvedFrontIntake(-wid * 0.178, wid * 0.178, pYLo, pYHi, 0.16, false, 'panamericana');

        // Twin subtle W177 A45 S bonnet powerdomes
        const hStart = Math.max(glassFrontZ + 0.08, frontNoseZ * 0.22);
        const hEnd = frontNoseZ - 0.26;
        [-0.17, 0.17].forEach((px) => {
          addCurvedHoodPanel(px, 0.082, hStart, hEnd, bodyMat, 0.011, 5, 12);
        });

        // AMG Aero Package gloss-black front bumper corner flics (canards) surface-locked onto cheeks
        [-1, 1].forEach((side) => {
          [0.305, 0.365].forEach((fy, fi) => {
            const fPts = [];
            for (let k = 0; k <= 4; k++) {
              const t = k / 4;
              const fx = side * (wid * (0.385 + t * 0.055));
              const pt = projectPointOntoFront(fx, fy + t * 0.016);
              fPts.push(new THREE.Vector3(pt.x + side * (0.004 + fi * 0.001), pt.y, pt.z + 0.010));
            }
            addCurvedTube(fPts, 0.0075 - fi * 0.001, 8, 6, glossBlackMat);
          });
          // AMG Night Package gloss-black side sill aero blade
          const sTrim = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.030, skirtLen), glossBlackMat);
          sTrim.position.set(side * (skirtCenterX + skirtW * 0.48), skirtY, skirtMidZ);
          bodyTilt.add(sTrim);
        });
      } else if (id === 'gt3') {
        // Porsche 911 GT3 RS Weissach: smooth curved carbon hood + dual NACA cooling ducts + front fender louver gills + rear quarter intake scoops
        addCurvedHoodPanel(0, wid * 0.25, Math.max(glassFrontZ + 0.08, frontNoseZ * 0.30), frontNoseZ - 0.18, carbonMat, 0.005, 10, 14);
        [-0.20, 0.20].forEach((nx) => {
          addCurvedHoodPanel(nx, 0.058, Math.max(glassFrontZ + 0.16, frontNoseZ * 0.44), frontNoseZ - 0.34, rubberMat, 0.009, 4, 8);
        });
        const qSideX = sampleGeoHalfW(bodyGeo, rearZ + 0.55, 0.40, 0.62);
        [-1, 1].forEach((side) => {
          for (let g = 0; g < 3; g++) {
            const gz = frontZ + 0.08 - g * 0.095;
            const gy = sampleGeoTopY(bodyGeo, gz, 0.10);
            const gHalfW = sampleGeoHalfW(bodyGeo, gz, gy - 0.12, gy + 0.02);
            const gill = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.016, 0.048), carbonMat);
            gill.position.set(side * Math.min(wid * 0.365, gHalfW - 0.065), gy - 0.002, gz);
            bodyTilt.add(gill);
          }
          const qIntake = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.30), rubberMat);
          qIntake.position.set(side * (qSideX + 0.004), 0.50 + heightDelta * 0.24, rearZ + 0.55);
          bodyTilt.add(qIntake);
        });
      } else if (id === 'gtr') {
        // Nissan GT-R R35 NISMO: dual curved NACA hood ducts + red NISMO front/side trim (V-Motion integrated inside center grille asset!)
        const gtrRedPts = [];
        for (let i = 0; i <= 14; i++) {
          const s = (i / 14) * 2 - 1;
          const gx = s * (hasFrontSplitter ? spHalfW - 0.015 : wid * 0.43);
          const xN = Math.min(1.0, Math.abs(gx) / Math.max(0.4, wid * 0.455));
          const cTuck = hasFrontSplitter ? 0.014 * Math.pow(Math.abs(s), 4) : 0;
          gtrRedPts.push(new THREE.Vector3(gx, 0.1955, frontValenceZ + (hasFrontSplitter ? spFrontLead + 0.006 : 0.007) - fLipSweep * xN * xN - cTuck));
        }
        addCurvedTube(gtrRedPts, 0.0065, 18, 6, redTrimMat);
        [-0.24, 0.24].forEach((nx) => {
          addCurvedHoodPanel(nx, 0.062, Math.max(glassFrontZ + 0.14, frontNoseZ * 0.34), frontNoseZ - 0.44, rubberMat, 0.006, 4, 8);
        });
        [-1, 1].forEach((side) => {
          const sNismo = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.028, skirtLen), redTrimMat);
          sNismo.position.set(side * (skirtCenterX + skirtW * 0.5), skirtY, skirtMidZ);
          bodyTilt.add(sNismo);
        });
      } else if (id === 'huracan') {
        // Lamborghini V10 Corsa STO: sleek sculpted aerodynamic roof snorkel + tapered dorsal sharkfin
        addAerodynamicRoofScoop(0.68, 0.02, 0.115, 0.062, carbonMat);
        const finZ = -len * 0.26;
        const finBaseY = sampleGeoTopY(bodyGeo, finZ, 0.26);
        const finProf = [
          [-0.42, 0.0],
          [0.36, 0.0],
          [0.32, 0.16],
          [-0.12, 0.12],
          [-0.40, 0.04]
        ];
        const finGeo = createBeveledProfileGeo(finProf, 0.024, 0.005, 0.006, 1);
        const sharkFin = new THREE.Mesh(finGeo, carbonMat);
        sharkFin.position.set(0, finBaseY - 0.015, finZ);
        bodyTilt.add(sharkFin);
      } else if (id === 'rx7') {
        // Mazda RX-7 FD3S: smooth curved carbon hood + side fender vents (fog/amber combo pods now inside side intakes!)
        addCurvedHoodPanel(0, wid * 0.25, Math.max(glassFrontZ + 0.08, frontNoseZ * 0.22), frontNoseZ - 0.18, carbonMat, 0.005, 10, 14);
        const rxSideX = sampleGeoHalfW(bodyGeo, frontZ - 0.52, 0.36, 0.56);
        [-1, 1].forEach((side) => {
          const fVent = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.24), rubberMat);
          fVent.position.set(side * (rxSideX + 0.005), 0.45, frontZ - 0.52);
          bodyTilt.add(fVent);
        });
      } else if (id === 'hellcat') {
        // Hellfire V8: smooth curved dark crimson twin hood stripes (3 red butterflies now built seamlessly inside compact blower!)
        const hcStart = Math.max(glassFrontZ + 0.06, frontNoseZ * 0.18);
        const hcEnd = frontNoseZ - 0.16;
        [-0.24, 0.24].forEach((sx) => {
          addCurvedHoodPanel(sx, 0.068, hcStart, hcEnd, redTrimMat, 0.0055, 5, 14);
        });
      } else if (id === 'gt86') {
        // GT86: flush black fender garnish vents
        const gSideX = sampleGeoHalfW(bodyGeo, frontZ - 0.46, 0.42, 0.62);
        [-1, 1].forEach((side) => {
          const garnish = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.10, 0.22), carbonMat);
          garnish.position.set(side * (gSideX - 0.004), 0.51, frontZ - 0.46);
          bodyTilt.add(garnish);
        });
      }
    }

    // 6. Exhaust Tailpipes & 3D Backfire Flame Cones (Exact Classic Layout from Reference)
    const exhaustFlames = [];
    let flameOuterMat = null;
    let flameInnerMat = null;
    if (!isGhost && style.exhaustLayout !== 'none') {
      const layout = style.exhaustLayout || 'quad';
      const exhScale = Math.max(0.70, Math.min(1.50, style.exhaustScale !== undefined ? Number(style.exhaustScale) : 1.0));
      const exhLenOff = Math.max(-0.24, Math.min(0.12, style.exhaustLength !== undefined ? Number(style.exhaustLength) : 0.0));
      const exhSpacing = Math.max(-0.14, Math.min(0.18, style.exhaustSpacing !== undefined && isFinite(Number(style.exhaustSpacing)) ? Number(style.exhaustSpacing) : 0.0));
      const exhPosY = Math.max(-0.12, Math.min(0.32, style.exhaustPosY !== undefined && isFinite(Number(style.exhaustPosY)) ? Number(style.exhaustPosY) : 0.0));
      const maxExhX = Math.max(0.24, wid * 0.425);
      const minPipeHalf = 0.058 * exhScale;
      let pipeOffsets;
      if (layout === 'center') {
        const cHalf = Math.max(minPipeHalf, Math.min(maxExhX, 0.11 + exhSpacing * 0.75));
        pipeOffsets = [-cHalf, cHalf];
      } else if (layout === 'twin') {
        const tCenter = -wid * 0.265;
        const tHalf = Math.max(minPipeHalf, Math.min(0.16, wid * 0.055 + exhSpacing * 0.45));
        pipeOffsets = [Math.max(-maxExhX, tCenter - tHalf), Math.min(-0.04, tCenter + tHalf)];
      } else if (layout === 'dual') {
        const dHalf = Math.max(minPipeHalf, Math.min(maxExhX, wid * 0.30 + exhSpacing));
        pipeOffsets = [-dHalf, dHalf];
      } else {
        const qCenter = Math.max(minPipeHalf * 2.2, Math.min(maxExhX - minPipeHalf, wid * 0.295 + exhSpacing * 0.65));
        const qHalf = Math.max(minPipeHalf, Math.min(0.14, wid * 0.045 + exhSpacing * 0.28));
        pipeOffsets = [
          Math.max(-maxExhX, -qCenter - qHalf),
          -qCenter + qHalf,
          qCenter - qHalf,
          Math.min(maxExhX, qCenter + qHalf)
        ];
      }

      const rOut = 0.054 * exhScale;
      const rIn = 0.043 * exhScale;
      let pipeGeo, boreLinerGeo, pipeInnerGeo, sootBoreMat;
      if (lowSpec) {
        pipeGeo = new THREE.CylinderGeometry(rOut, rOut, 0.20, 8);
        pipeGeo.rotateX(Math.PI * 0.5);
      } else {
        const pipeProfile = [
          new THREE.Vector2(rIn, -0.072),
          new THREE.Vector2(rIn, -0.098),
          new THREE.Vector2(rOut * 0.94, -0.102),
          new THREE.Vector2(rOut, -0.096),
          new THREE.Vector2(rOut, 0.100)
        ];
        pipeGeo = new THREE.LatheGeometry(pipeProfile, 16);
        pipeGeo.rotateX(Math.PI * 0.5);
        pipeGeo.computeVertexNormals();
        boreLinerGeo = new THREE.CylinderGeometry(rIn * 0.988, rIn * 0.988, 0.026, 14, 1, true);
        boreLinerGeo.rotateX(Math.PI * 0.5);
        pipeInnerGeo = new THREE.CircleGeometry(rIn * 0.99, 14);
        pipeInnerGeo.rotateY(Math.PI);
        sootBoreMat = new THREE.MeshStandardMaterial({
          color: 0x0b0d12,
          metalness: 0.05,
          roughness: 0.92,
          side: THREE.BackSide
        });
      }

      const flameOuterGeo = new THREE.ConeGeometry(0.096, 0.66, 8);
      flameOuterGeo.rotateX(-Math.PI * 0.5);
      const flameInnerGeo = new THREE.ConeGeometry(0.052, 0.42, 8);
      flameInnerGeo.rotateX(-Math.PI * 0.5);

      flameOuterMat = new THREE.MeshBasicMaterial({
        color: 0xff6b1a,
        transparent: true,
        opacity: 0.90,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      flameInnerMat = new THREE.MeshBasicMaterial({
        color: 0xdff8ff,
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const exhColHex = style.exhaustColor || '#dbe3ee';
      const exhaustMat = new THREE.MeshStandardMaterial({
        color: exhColHex,
        metalness: 0.90,
        roughness: 0.18,
        envMapIntensity: 1.85
      });
      const exhBaseZ = rearValenceZ - 0.028 - exhLenOff;
      const exhY = Math.max(0.10, 0.24 + exhPosY);
      pipeOffsets.forEach((rawPx) => {
        const px = trunkTaperMult > 1.75
          ? Math.sign(rawPx || 1) * Math.min(Math.abs(rawPx), Math.max(0.06, rearFasciaMaxX * 0.86))
          : rawPx;
        const xNormEx = Math.min(1.0, Math.abs(px) / Math.max(0.4, wid * 0.455));
        const localExZ = exhBaseZ + evalTailSweepZ(xNormEx) * (trunkTaperMult > 1.75 ? 0.85 : 0.55);
        const tipGrp = new THREE.Group();
        tipGrp.position.set(px, exhY, localExZ);

        const pipe = new THREE.Mesh(pipeGeo, exhaustMat);
        if (lowSpec) {
          tipGrp.add(pipe);
        } else {
          const boreLiner = new THREE.Mesh(boreLinerGeo, sootBoreMat);
          boreLiner.position.set(0, 0, -0.085);
          const bore = new THREE.Mesh(pipeInnerGeo, rubberMat);
          bore.position.set(0, 0, -0.074);
          tipGrp.add(pipe, boreLiner, bore);
        }

        const fGroup = new THREE.Group();
        fGroup.position.set(0, 0, -0.08);
        fGroup.userData.noMerge = true;
        const outer = new THREE.Mesh(flameOuterGeo, flameOuterMat);
        outer.position.z = -0.31;
        outer.renderOrder = 6;
        const inner = new THREE.Mesh(flameInnerGeo, flameInnerMat);
        inner.position.z = -0.19;
        inner.renderOrder = 7;
        fGroup.add(outer, inner);
        fGroup.visible = false;
        tipGrp.add(fGroup);
        bodyTilt.add(tipGrp);
        exhaustFlames.push(fGroup);
      });
    }

    // 7. 4 True-Hollow 3D Real-Car Wheels (7 Researched Slim-Spoke Styles + Open Barrel + Visible Rotors & Calipers)
    const rimOuterR = wheelRadius * 0.70;
    const rimInnerR = wheelRadius * 0.635;
    const calScale = Math.max(0.75, Math.min(1.35, style.caliperSize !== undefined ? Number(style.caliperSize) : 1.0));
    const wheelStyle =
      style.wheelStyle ||
      (id === 'gtr' || id === 'rx7'
        ? 'te37_6'
        : id === 'wrx' || id === 'mx5'
          ? 'mesh_10'
          : id === 's2k' || id === 'exige'
            ? 'twin_5'
            : id === 'gt86'
              ? 'multi_10'
              : id === 'huracan'
                ? 'petal_5'
                : id === 'hellcat'
                  ? 'muscle_5'
                  : 'y_split');
    const isCenterLock = id === 'gt3' || id === 'huracan';

    const ghostWheelGeo = isGhost ? new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 14) : null;
    if (ghostWheelGeo) ghostWheelGeo.rotateZ(Math.PI * 0.5);

    let tireTreadGeo, tireTreadMat, tireSideMat, sidewallPosGeo, sidewallNegGeo;
    let outerBarrelGeo, innerBarrelGeo, lipTorusGeo, innerBackPlateGeo, hollowRimMat, innerBarrelMat;
    let hubR, hubCapGeo, centerLockGeo, centerLockMat;
    let rotorR, rotorGeo, rotorHatGeo, brightRotorMat, rotorFaceGeo, rotorFaceMat;
    let calMainH, calMainD, collectWheelSpoke;

    if (!isGhost) {
      // V26.6 Rounded Arcade Sports Tire Profile (Crowned Lathe Tread + 3D Bulged Sidewalls + Clean Tread/Sidewall Textures)
      const halfWW = wheelWidth * 0.5;
      const shoulderR = wheelRadius * 0.948;
      const treadProfilePts = [
        new THREE.Vector2(shoulderR, -halfWW * 0.97),
        new THREE.Vector2(wheelRadius * 0.982, -halfWW * 0.88),
        new THREE.Vector2(wheelRadius * 0.997, -halfWW * 0.62),
        new THREE.Vector2(wheelRadius * 1.002, 0.0),
        new THREE.Vector2(wheelRadius * 0.997, halfWW * 0.62),
        new THREE.Vector2(wheelRadius * 0.982, halfWW * 0.88),
        new THREE.Vector2(shoulderR, halfWW * 0.97)
      ];
      tireTreadGeo = new THREE.LatheGeometry(treadProfilePts, aiLowSpec ? 14 : lowSpec ? 20 : 32);
      tireTreadGeo.rotateZ(Math.PI * 0.5);

      tireTreadMat = new THREE.MeshStandardMaterial({
        map: getArcadeTireTreadTexture(),
        color: 0xffffff,
        metalness: 0.06,
        roughness: 0.78
      });

      tireSideMat = new THREE.MeshStandardMaterial({
        map: getArcadeTireSidewallTexture(),
        color: 0xffffff,
        metalness: 0.08,
        roughness: 0.72
      });

      // Builds a smoothly bulged 3D tire sidewall connecting rim bead cleanly to the rounded tread shoulder
      const buildRoundedSidewallGeo = (sideSign) => {
        const segA = aiLowSpec ? 14 : lowSpec ? 20 : 32;
        const rings = [
          [rimOuterR - 0.004, halfWW * 0.92],
          [rimOuterR + (shoulderR - rimOuterR) * 0.24, halfWW * 0.995],
          [rimOuterR + (shoulderR - rimOuterR) * 0.62, halfWW * 1.018],
          [shoulderR + 0.001, halfWW * 0.97]
        ];
        const nR = rings.length;
        const pos = [];
        const uvs = [];
        const idx = [];
        for (let ir = 0; ir < nR; ir++) {
          const [r, xAbs] = rings[ir];
          const x = sideSign * xAbs;
          const uvRad = (r / shoulderR) * 0.495;
          for (let ia = 0; ia <= segA; ia++) {
            const a = (ia / segA) * Math.PI * 2;
            const ca = Math.cos(a);
            const sa = Math.sin(a);
            pos.push(x, r * sa, r * ca);
            uvs.push(0.5 + ca * uvRad, 0.5 + sa * uvRad);
          }
        }
        const stride = segA + 1;
        for (let ir = 0; ir < nR - 1; ir++) {
          for (let ia = 0; ia < segA; ia++) {
            const a0 = ir * stride + ia;
            const a1 = a0 + 1;
            const b0 = (ir + 1) * stride + ia;
            const b1 = b0 + 1;
            if (sideSign > 0) {
              idx.push(a0, a1, b0, a1, b1, b0);
            } else {
              idx.push(a0, b0, a1, a1, b0, b1);
            }
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        return geo;
      };
      sidewallPosGeo = buildRoundedSidewallGeo(1);
      sidewallNegGeo = buildRoundedSidewallGeo(-1);

      // Hollow outer metallic barrel + dark inner shadow barrel + machined lip torus + deep inner backing disc
      outerBarrelGeo = new THREE.CylinderGeometry(rimOuterR, rimOuterR, wheelWidth + 0.006, 26, 1, true);
      outerBarrelGeo.rotateZ(Math.PI * 0.5);
      innerBarrelGeo = new THREE.CylinderGeometry(rimInnerR, rimInnerR, wheelWidth * 0.94, 24, 1, true);
      innerBarrelGeo.rotateZ(Math.PI * 0.5);
      lipTorusGeo = new THREE.TorusGeometry(rimOuterR - 0.016, 0.017, aiLowSpec ? 5 : 8, aiLowSpec ? 14 : lowSpec ? 18 : 28);
      lipTorusGeo.rotateY(Math.PI * 0.5);
      innerBackPlateGeo = new THREE.CircleGeometry(rimInnerR + 0.004, aiLowSpec ? 12 : lowSpec ? 16 : 20);
      innerBackPlateGeo.rotateY(Math.PI * 0.5);

      hollowRimMat = new THREE.MeshStandardMaterial({
        color: rimColor,
        metalness: 0.90,
        roughness: 0.20,
        envMapIntensity: 1.45,
        side: THREE.DoubleSide
      });
      innerBarrelMat = sharedMats.innerBarrelMat;

      // Center hub + center-lock nut (GT3 RS / Huracan) or 5-lug hub cap
      hubR = isCenterLock ? 0.056 : 0.062;
      hubCapGeo = new THREE.CylinderGeometry(hubR, hubR * 1.12, 0.052, 16);
      hubCapGeo.rotateZ(Math.PI * 0.5);
      centerLockGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.064, 6);
      centerLockGeo.rotateZ(Math.PI * 0.5);
      centerLockMat = new THREE.MeshStandardMaterial({
        color: id === 'gt3' ? 0xdc2626 : 0xeab308,
        metalness: 0.75,
        roughness: 0.22
      });

      // High-visibility metallic Brake Rotor + Center Hat + Sculpted 3-Piece Multi-Piston Caliper!
      rotorR = Math.min(rimInnerR - 0.016, wheelRadius * 0.55 * (0.68 + 0.32 * calScale));
      rotorGeo = new THREE.CylinderGeometry(rotorR, rotorR, 0.022, 26);
      rotorGeo.rotateZ(Math.PI * 0.5);
      rotorHatGeo = new THREE.CylinderGeometry(rotorR * 0.44, rotorR * 0.48, 0.034, 18);
      rotorHatGeo.rotateZ(Math.PI * 0.5);
      brightRotorMat = sharedMats.brightRotorMat;
      rotorFaceGeo = new THREE.CircleGeometry(rotorR * 0.985, 26);
      rotorFaceGeo.rotateY(Math.PI * 0.5);
      rotorFaceMat = sharedMats.rotorFaceMat;

      calMainH = wheelRadius * 0.36 * calScale;
      calMainD = wheelRadius * 0.20 * calScale;

      // Helper: collects a slim 3D concave spoke geometry for single-mesh wheel merging
      collectWheelSpoke = (spokeGeos, ang, rStart, rEnd, widthT, thickX, zOff, faceX, hubX) => {
        const lenS = Math.max(0.03, rEnd - rStart);
        const rMid = (rStart + rEnd) * 0.5;
        const xStart = hubX;
        const xEnd = faceX;
        const xMid = (xStart + xEnd) * 0.5;
        const concaveAngle = Math.atan2(xEnd - xStart, lenS);
        const geo = new THREE.BoxGeometry(thickX, lenS, widthT);
        geo.rotateZ(-concaveAngle);
        geo.translate(xMid, rMid, zOff || 0);
        geo.rotateX(ang);
        spokeGeos.push(geo);
      };
    }

    const wheelSpecs = [
      { x: trackHalf, z: frontZ, front: true, side: 1 },
      { x: -trackHalf, z: frontZ, front: true, side: -1 },
      { x: trackHalf, z: rearZ, front: false, side: 1 },
      { x: -trackHalf, z: rearZ, front: false, side: -1 }
    ];

    const wheelPivots = [];
    const camberGroups = [];
    const frontPivots = [];
    const spinGroups = [];
    const suspLinks = [];
    const wheelBaseY = wheelRadius - rideHeightDelta;
    const baseCamberRad = (Math.max(0, Math.min(10, style.camberDeg || 0)) * Math.PI) / 180;
    const archMap = ApexGP.Cars && ApexGP.Cars.suspensionArchitectures;
    const suspArchDef = (archMap && archMap[carDef.suspensionType]) || { frontType: 'wishbone', rearType: 'multilink' };
    const suspMetalMat = isGhost ? bodyMat : sharedMats.suspMetalMat;
    const coilSpringMat = isGhost
      ? bodyMat
      : new THREE.MeshStandardMaterial({
          color: id === 'gt3' || id === 'exige' || id === 'huracan' ? 0xeab308 : id === 'm4' || id === 'avante_n' ? 0x2563eb : 0xdc2626,
          metalness: 0.45,
          roughness: 0.32
        });

    wheelSpecs.forEach((ws, wIdx) => {
      const pivot = new THREE.Group();
      // Parented directly to bodyTilt at (wheelRadius - rideHeightDelta) so wheels NEVER detach from fenders!
      pivot.position.set(ws.x, wheelBaseY, ws.z);

      const camberGrp = new THREE.Group();
      camberGrp.rotation.z = ws.side * baseCamberRad;
      pivot.add(camberGrp);
      camberGroups.push({ grp: camberGrp, side: ws.side });

      // Stationary Brake Rotor & Merged 3-Piece Multi-Piston Caliper clearly visible through slim spokes (skipped on AI low-spec!)
      if (!isGhost && !aiLowSpec) {
        const rotorX = ws.side * (wheelWidth * 0.16);
        const rotor = new THREE.Mesh(rotorGeo, brightRotorMat);
        rotor.position.x = rotorX;
        const rotorFace = new THREE.Mesh(rotorFaceGeo, rotorFaceMat);
        rotorFace.position.x = rotorX + ws.side * 0.0145;
        const rotorHat = new THREE.Mesh(rotorHatGeo, carbonMat);
        rotorHat.position.x = rotorX + ws.side * 0.008;
        camberGrp.add(rotor, rotorFace, rotorHat);

        const calDirZ = ws.front ? -1 : 1;
        const calOrbitR = rotorR * 0.80;
        const calX = ws.side * (wheelWidth * 0.25);
        const calMainGeo = new THREE.BoxGeometry(0.056, calMainH, calMainD);
        const calTopGeo = new THREE.BoxGeometry(0.050, calMainH * 0.42, calMainD * 0.78);
        calTopGeo.rotateX(-calDirZ * 0.36);
        calTopGeo.translate(0, calMainH * 0.44, -calDirZ * 0.015);
        const calBotGeo = new THREE.BoxGeometry(0.050, calMainH * 0.42, calMainD * 0.78);
        calBotGeo.rotateX(calDirZ * 0.36);
        calBotGeo.translate(0, -calMainH * 0.44, -calDirZ * 0.015);
        const calMergedGeo = mergeNonIndexedGeometries([calMainGeo, calTopGeo, calBotGeo]);
        const calMesh = new THREE.Mesh(calMergedGeo, caliperMat);
        calMesh.position.set(calX, calOrbitR * 0.34, calDirZ * calOrbitR * 0.90);
        calMesh.rotation.x = calDirZ * 0.32;
        camberGrp.add(calMesh);
      }

      const spin = new THREE.Group();
      camberGrp.add(spin);

      if (isGhost) {
        spin.add(new THREE.Mesh(ghostWheelGeo, rimMat));
      } else {
        // Rounded Arcade Sports Tire + Bulged Sidewalls + Open Barrel + Lip Torus
        const treadMesh = new THREE.Mesh(tireTreadGeo, tireTreadMat);
        treadMesh.castShadow = !lowSpec;
        const swOut = new THREE.Mesh(ws.side > 0 ? sidewallPosGeo : sidewallNegGeo, tireSideMat);
        const outerBarrel = new THREE.Mesh(outerBarrelGeo, hollowRimMat);
        const lipTorus = new THREE.Mesh(lipTorusGeo, rimMat);
        lipTorus.position.x = ws.side * (wheelWidth * 0.5 - 0.006);
        const backPlate = new THREE.Mesh(innerBackPlateGeo, innerBarrelMat);
        backPlate.position.x = -ws.side * (wheelWidth * 0.42);

        const faceX = ws.side * (wheelWidth * 0.45);
        const hubX = ws.side * (wheelWidth * 0.31);
        const capMesh = new THREE.Mesh(hubCapGeo, carbonMat);
        capMesh.position.x = hubX + ws.side * 0.012;
        spin.add(treadMesh, swOut, outerBarrel, lipTorus, backPlate, capMesh);

        if (!aiLowSpec) {
          const swIn = new THREE.Mesh(ws.side > 0 ? sidewallNegGeo : sidewallPosGeo, rubberMat);
          const innerBarrel = new THREE.Mesh(innerBarrelGeo, innerBarrelMat);
          spin.add(swIn, innerBarrel);
        }

        if (isCenterLock && !aiLowSpec) {
          const clNut = new THREE.Mesh(centerLockGeo, centerLockMat);
          clNut.position.x = hubX + ws.side * 0.024;
          spin.add(clNut);
        }

        // Build Authentic Slim-Spoke Wheel Design (merged into 1 Mesh per wheel)
        const rHub = hubR * 0.85;
        const rRim = rimInnerR + 0.012;
        const spokeGeos = [];
        if (wheelStyle === 'te37_6') {
          for (let s = 0; s < 6; s++) {
            const ang = (s / 6) * Math.PI * 2;
            collectWheelSpoke(spokeGeos, ang, rHub, rRim, 0.022, 0.018, 0, faceX, hubX - ws.side * 0.018);
          }
        } else if (wheelStyle === 'mesh_10') {
          for (let s = 0; s < 5; s++) {
            const baseA = (s / 5) * Math.PI * 2;
            collectWheelSpoke(spokeGeos, baseA, rHub, rHub + (rRim - rHub) * 0.28, 0.018, 0.015, 0, hubX + ws.side * 0.04, hubX);
            collectWheelSpoke(spokeGeos, baseA + 0.16, rHub + (rRim - rHub) * 0.18, rRim, 0.012, 0.015, -0.008, faceX, hubX + ws.side * 0.03);
            collectWheelSpoke(spokeGeos, baseA - 0.16, rHub + (rRim - rHub) * 0.18, rRim, 0.012, 0.015, 0.008, faceX, hubX + ws.side * 0.03);
          }
        } else if (wheelStyle === 'twin_5') {
          for (let s = 0; s < 5; s++) {
            const baseA = (s / 5) * Math.PI * 2;
            collectWheelSpoke(spokeGeos, baseA, rHub, rRim, 0.014, 0.016, 0.018, faceX, hubX);
            collectWheelSpoke(spokeGeos, baseA, rHub, rRim, 0.014, 0.016, -0.018, faceX, hubX);
          }
        } else if (wheelStyle === 'multi_10') {
          for (let s = 0; s < 10; s++) {
            const ang = (s / 10) * Math.PI * 2;
            collectWheelSpoke(spokeGeos, ang, rHub, rRim, 0.013, 0.015, 0, faceX, hubX);
          }
        } else if (wheelStyle === 'petal_5') {
          for (let s = 0; s < 5; s++) {
            const baseA = (s / 5) * Math.PI * 2;
            collectWheelSpoke(spokeGeos, baseA + 0.12, rHub, rRim, 0.016, 0.017, 0.012, faceX, hubX - ws.side * 0.01);
            collectWheelSpoke(spokeGeos, baseA - 0.12, rHub, rRim, 0.016, 0.017, -0.012, faceX, hubX - ws.side * 0.01);
          }
        } else if (wheelStyle === 'muscle_5') {
          const deepFaceX = ws.side * (wheelWidth * 0.40);
          for (let s = 0; s < 5; s++) {
            const baseA = (s / 5) * Math.PI * 2;
            collectWheelSpoke(spokeGeos, baseA + 0.09, rHub, rRim, 0.017, 0.019, 0.014, deepFaceX, hubX - ws.side * 0.016);
            collectWheelSpoke(spokeGeos, baseA - 0.09, rHub, rRim, 0.017, 0.019, -0.014, deepFaceX, hubX - ws.side * 0.016);
          }
        } else {
          for (let s = 0; s < 5; s++) {
            const baseA = (s / 5) * Math.PI * 2;
            collectWheelSpoke(spokeGeos, baseA + 0.18, rHub, rRim, 0.0135, 0.016, -0.012, faceX, hubX - ws.side * 0.012);
            collectWheelSpoke(spokeGeos, baseA - 0.18, rHub, rRim, 0.0135, 0.016, 0.012, faceX, hubX - ws.side * 0.012);
          }
        }
        if (spokeGeos.length > 0) {
          const mergedSpokesGeo = mergeNonIndexedGeometries(spokeGeos);
          spin.add(new THREE.Mesh(mergedSpokesGeo, rimMat));
        }
      }

      bodyTilt.add(pivot);
      wheelPivots.push(pivot);
      spinGroups.push(spin);
      if (ws.front) frontPivots.push(pivot);

      // 3D Articulated Suspension Arms & Coilover Strut (skipped on AI & low-spec mode for draw-call savings!)
      if (!isGhost && !isAI && !lowSpec) {
        const axleType = ws.front ? (suspArchDef.frontType || 'wishbone') : (suspArchDef.rearType || 'multilink');
        const innerX = ws.side * Math.max(0.24, trackHalf - 0.38);
        const outerX = ws.side * Math.max(0.32, trackHalf - 0.09);
        const armSpan = Math.abs(outerX - innerX);

        // Lower Control Arm / Wishbone (all architectures)
        const lowerPivot = new THREE.Group();
        lowerPivot.position.set(innerX, wheelBaseY - 0.02, ws.z);
        const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(armSpan, 0.024, 0.075), suspMetalMat);
        lowerArm.position.x = ws.side * armSpan * 0.5;
        lowerPivot.add(lowerArm);
        bodyTilt.add(lowerPivot);

        // Upper Control Arm (Double Wishbone / Multi-Link)
        let upperPivot = null;
        if (axleType === 'wishbone' || axleType === 'multilink') {
          upperPivot = new THREE.Group();
          upperPivot.position.set(innerX + ws.side * 0.05, wheelBaseY + 0.13, ws.z - (axleType === 'multilink' ? 0.04 : 0));
          const upSpan = Math.max(0.12, armSpan - 0.05);
          const upperArm = new THREE.Mesh(new THREE.BoxGeometry(upSpan, 0.020, axleType === 'multilink' ? 0.048 : 0.064), suspMetalMat);
          upperArm.position.x = ws.side * upSpan * 0.5;
          upperPivot.add(upperArm);
          bodyTilt.add(upperPivot);
        }

        // Coilover Spring + Damper Strut extending down from shock tower to hub upright
        const towerX = ws.side * Math.max(0.32, trackHalf - 0.17);
        const towerY = wheelBaseY + 0.27;
        const strutGrp = new THREE.Group();
        strutGrp.position.set(towerX, towerY, ws.z);
        const damperRod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 8), rimMat);
        damperRod.position.y = -0.14;
        const springCoil = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 10), coilSpringMat);
        springCoil.position.y = -0.11;
        strutGrp.add(damperRod, springCoil);
        bodyTilt.add(strutGrp);

        suspLinks.push({
          wIdx,
          side: ws.side,
          armSpan,
          lowerPivot,
          upperPivot,
          strutGrp,
          towerY,
          baseHubY: wheelBaseY
        });
      }
    });

    // Rigid Live Solid Rear Axle Beam + Central Differential Housing (BOSS 5.0 V8 S197!)
    let rearSolidAxleGrp = null;
    if (!isGhost && !lowSpec && suspArchDef.rearType === 'solid_axle') {
      rearSolidAxleGrp = new THREE.Group();
      rearSolidAxleGrp.position.set(0, wheelBaseY, rearZ);
      const axleTube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.034, 0.034, Math.max(0.8, trackHalf * 2 - 0.18), 12),
        suspMetalMat
      );
      axleTube.rotation.z = Math.PI * 0.5;
      const diffPumpkin = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), suspMetalMat);
      diffPumpkin.scale.set(1.05, 0.95, 1.15);
      rearSolidAxleGrp.add(axleTube, diffPumpkin);
      bodyTilt.add(rearSolidAxleGrp);
    }

    let headlightBeam = null;
    if (!isGhost) {
      const beamLen = 12.0;
      const beamW = Math.max(3.6, wid * 2.35);
      const beamGeo = new THREE.PlaneGeometry(beamW, beamLen);
      beamGeo.rotateX(-Math.PI * 0.5);
      beamGeo.rotateY(Math.PI);
      const beamMat = new THREE.MeshBasicMaterial({
        map: getHeadlightBeamTexture(),
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      });
      headlightBeam = new THREE.Mesh(beamGeo, beamMat);
      headlightBeam.position.set(0, 0.052, halfL + beamLen * 0.5 - 0.25);
      headlightBeam.visible = false;
      headlightBeam.userData.noMerge = true;
      headlightBeam.renderOrder = 2;
      root.add(headlightBeam);
    }

    const headLightMats = [];
    if (!isGhost) {
      const seenHl = new Set();
      [headLightMat, hlProjGlassMat, hlCoreLedMat, hlDrlMat].forEach((m) => {
        if (m && m.uuid && !seenHl.has(m.uuid) && typeof m.emissiveIntensity === 'number') {
          seenHl.add(m.uuid);
          headLightMats.push({ mat: m, baseIntensity: m.emissiveIntensity });
        }
      });
    }

    // Phase 1 Draw-Call Optimization: merge static meshes by material inside wheel spinGroups and bodyTilt
    let mergeStats = { wheelBefore: 0, wheelAfter: 0, bodyBefore: 0, bodyAfter: 0 };
    if (!isGhost) {
      const removedCarGeos = new Set();
      for (let wi = 0; wi < spinGroups.length; wi++) {
        const wsStat = mergeStaticChildrenByMaterial(spinGroups[wi], null, removedCarGeos);
        mergeStats.wheelBefore += wsStat.beforeCount;
        mergeStats.wheelAfter += wsStat.afterCount;
      }

      const bodySkipSet = new Set();
      for (let i = 0; i < wheelPivots.length; i++) bodySkipSet.add(wheelPivots[i]);
      for (let i = 0; i < camberGroups.length; i++) {
        if (camberGroups[i] && camberGroups[i].grp) bodySkipSet.add(camberGroups[i].grp);
      }
      for (let i = 0; i < frontPivots.length; i++) bodySkipSet.add(frontPivots[i]);
      for (let i = 0; i < spinGroups.length; i++) bodySkipSet.add(spinGroups[i]);
      for (let i = 0; i < suspLinks.length; i++) {
        const sl = suspLinks[i];
        if (sl.lowerPivot) bodySkipSet.add(sl.lowerPivot);
        if (sl.upperPivot) bodySkipSet.add(sl.upperPivot);
        if (sl.strutGrp) bodySkipSet.add(sl.strutGrp);
      }
      if (rearSolidAxleGrp) bodySkipSet.add(rearSolidAxleGrp);
      for (let i = 0; i < exhaustFlames.length; i++) bodySkipSet.add(exhaustFlames[i]);
      if (contactShadow) bodySkipSet.add(contactShadow);
      if (headlightBeam) bodySkipSet.add(headlightBeam);

      const bodyStat = mergeStaticChildrenByMaterial(bodyTilt, bodySkipSet, removedCarGeos);
      mergeStats.bodyBefore = bodyStat.beforeCount;
      mergeStats.bodyAfter = bodyStat.afterCount;

      if (removedCarGeos.size > 0) {
        const survivingGeos = new Set();
        root.traverse((obj) => {
          if (obj.geometry) survivingGeos.add(obj.geometry);
        });
        removedCarGeos.forEach((g) => {
          if (g && !survivingGeos.has(g) && !g._sharedGeo && typeof g.dispose === 'function') {
            g.dispose();
          }
        });
      }
      root.userData._mergeStats = mergeStats;
    }

    const aeroAnchors = {
      wingStyle: wStyle,
      wingKind: aeroWingKind,
      wingHalfW: aeroWingHalfW,
      wingY: aeroWingY,
      wingZ: aeroWingZ,
      wingStrength: aeroWingStrength,
      bodyHalfW: diffAeroHalfW,
      bodyY: diffAeroY,
      bodyZ: diffAeroZ,
      diffHalfW: diffAeroHalfW,
      diffY: diffAeroY,
      diffZ: diffAeroZ,
      hasDiffuser: hasDiffAero,
      hasSplitter: !!hasFrontSplitter,
      roofY: (roofPeakY || hgt) + 0.02,
      roofRearZ: glassRearZ
    };

    return {
      root,
      bodyTilt,
      bodyMat,
      brakeLightMat,
      headLightMats,
      headlightBeam,
      contactShadow,
      contactShadowBaseY,
      flameOuterMat,
      flameInnerMat,
      wheelPivots,
      camberGroups,
      baseCamberRad,
      suspLinks,
      rearSolidAxleGrp,
      wheelBaseY,
      frontPivots,
      spinGroups,
      exhaustFlames,
      isAI: !!isAI,
      aeroAnchors,
      frontOffsetZ: frontZ,
      rearOffsetX: trackHalf,
      rearOffsetZ: rearZ,
      mergeStats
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
      this.activeQuads = 0;
      this.lowSpecMode = false;
      this.minDist = 0.22;
      this.effectiveMaxQuads = this.maxQuads;
      this._dirty = false;
      this.geo.setDrawRange(0, 0);
    }

    setLowSpecMode(enabled) {
      this.lowSpecMode = !!enabled;
      this.minDist = this.lowSpecMode ? 0.65 : 0.22;
      this.effectiveMaxQuads = this.lowSpecMode ? 480 : this.maxQuads;
      if (this.lowSpecMode && this.activeQuads > this.effectiveMaxQuads) {
        this.clear();
      }
    }

    clear() {
      this.geo.attributes.position.array.fill(0);
      this.geo.attributes.color.array.fill(0);
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.color.needsUpdate = true;
      this.lastPoints.clear();
      this.cursor = 0;
      this.activeQuads = 0;
      this._dirty = false;
      this.geo.setDrawRange(0, 0);
    }

    emitForCar(id, phys, rearHalfWidth, rearZ, frontZ) {
      if (phys.airborne || (phys.normalLoad !== undefined && phys.normalLoad < 0.12)) {
        this.lastPoints.delete(id + '_L');
        this.lastPoints.delete(id + '_R');
        this.lastPoints.delete(id + '_L_R');
        this.lastPoints.delete(id + '_R_R');
        this.lastPoints.delete(id + '_L_F');
        this.lastPoints.delete(id + '_R_F');
        return;
      }
      const spdKmh = phys.getSpeedKmh();
      const longSpinMark = spdKmh > 2.5 && (phys.longWheelspin || 0) > 0.22;
      const ws = phys.wheelSkid;
      let anyWheelSkid = false;
      if (ws) {
        anyWheelSkid =
          (spdKmh > 12 || longSpinMark) &&
          (ws[0] > 0.12 || ws[1] > 0.12 || ws[2] > 0.12 || ws[3] > 0.12);
      } else {
        const fb = spdKmh > 12 ? (phys.frontBrakeSlip || 0) : 0;
        const baseFallback =
          longSpinMark ||
          (spdKmh > 18 && (phys.handbrakeBlend > 0.35 || phys.isDrifting || phys.rearSlip > 0.85));
        anyWheelSkid = baseFallback || fb > 0.18;
      }
      const anyWheelOff =
        (phys.offtrackWheelRatio || 0) > 0 ||
        phys.surface === 'offtrack' ||
        phys.surface === 'sand' ||
        phys.surface === 'gravel';

      if (!anyWheelSkid && !(spdKmh > 18 && anyWheelOff)) {
        this.lastPoints.delete(id + '_L');
        this.lastPoints.delete(id + '_R');
        this.lastPoints.delete(id + '_L_R');
        this.lastPoints.delete(id + '_R_R');
        this.lastPoints.delete(id + '_L_F');
        this.lastPoints.delete(id + '_R_F');
        return;
      }

      const sinH = Math.sin(phys.heading);
      const cosH = Math.cos(phys.heading);
      const rightX = -cosH;
      const rightZ = sinH;
      const y = phys.y + 0.04;
      const frontAxleZ = (typeof frontZ === 'number' && isFinite(frontZ)) ? frontZ : -rearZ * 0.95;
      const isFFBurnoutFallback =
        !ws &&
        longSpinMark &&
        !phys.isDrifting &&
        phys.handbrakeBlend < 0.35 &&
        phys.carDef &&
        phys.carDef.drivetrain === 'FF';
      const wheelTags = ['_L_F', '_R_F', '_L_R', '_R_R'];

      for (let wIdx = 0; wIdx < 4; wIdx++) {
        // rightX/rightZ points to driver's right: side = -1 is LEFT (FL=0, RL=2), side = +1 is RIGHT (FR=1, RR=3)
        const isFront = wIdx < 2;
        const side = (wIdx & 1) === 0 ? -1 : 1;
        const key = id + wheelTags[wIdx];
        const wSurf = (phys.wheelSurfaces && phys.wheelSurfaces[wIdx]) || phys.surface || 'asphalt';
        const wIsOff = wSurf === 'offtrack' || wSurf === 'sand' || wSurf === 'gravel';
        let wSkid = 0;
        if (ws) {
          wSkid = ws[wIdx] || 0;
        } else {
          const frontBrakeSlip = spdKmh > 12 ? (phys.frontBrakeSlip || 0) : 0;
          const rearBase =
            longSpinMark ||
            (spdKmh > 18 && (phys.handbrakeBlend > 0.35 || phys.isDrifting || phys.rearSlip > 0.85));
          if (isFront) {
            wSkid = isFFBurnoutFallback ? Math.max(0.45, Math.min(1, (phys.longWheelspin || 0))) : (frontBrakeSlip > 0.18 ? frontBrakeSlip : 0);
          } else {
            wSkid = rearBase && !isFFBurnoutFallback ? Math.min(1, Math.max(0.35, (phys.rearSlip || 0) * 0.72)) : 0;
          }
        }
        const shouldTireMark = wSkid > 0.12 && (spdKmh > 12 || (spdKmh > 2.5 && longSpinMark));
        const shouldOffMark = spdKmh > 18 && wIsOff;
        if (!shouldTireMark && !shouldOffMark) {
          this.lastPoints.delete(key);
          continue;
        }
        const cr = wSurf === 'sand' ? 0.48 : wIsOff ? 0.32 : 0.05;
        const cg = wSurf === 'sand' ? 0.38 : wIsOff ? 0.25 : 0.05;
        const cb = wSurf === 'sand' ? 0.24 : wIsOff ? 0.18 : 0.06;
        const alphaVal = wIsOff
          ? Math.min(0.76, (0.28 + wSkid * 0.30) * 1.20)
          : Math.min(0.88, (0.12 + Math.pow(wSkid, 0.82) * 0.58) * 1.30);
        const halfW = wIsOff ? 0.16 : 0.115 + Math.min(1, wSkid) * 0.055;
        const zOff = isFront ? frontAxleZ : rearZ;
        const wx = phys.x + sinH * zOff + rightX * rearHalfWidth * side;
        const wz = phys.z + cosH * zOff + rightZ * rearHalfWidth * side;

        const prev = this.lastPoints.get(key);
        if (prev) {
          const dx = wx - prev.x;
          const dz = wz - prev.z;
          const dist = Math.hypot(dx, dz);
          if (dist > this.minDist && dist < 4.0) {
            this.addQuad(prev.x, prev.y, prev.z, wx, y, wz, rightX, rightZ, halfW, cr, cg, cb, alphaVal);
            prev.x = wx;
            prev.y = y;
            prev.z = wz;
          } else if (dist >= 4.0) {
            prev.x = wx;
            prev.y = y;
            prev.z = wz;
          }
        } else {
          this.lastPoints.set(key, { x: wx, y, z: wz });
        }
      }
    }

    addQuad(x0, y0, z0, x1, y1, z1, rx, rz, halfW, cr, cg, cb, alpha) {
      const cap = this.effectiveMaxQuads || this.maxQuads;
      const idx = this.cursor % cap;
      this.cursor = (idx + 1) % cap;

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

      if (this.activeQuads < cap) {
        this.activeQuads++;
        this.geo.setDrawRange(0, this.activeQuads * 6);
      }
      this._dirty = true;
    }

    flush() {
      if (!this._dirty) return;
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.color.needsUpdate = true;
      this._dirty = false;
    }
  }

  class SmokeSystem {
    constructor(scene) {
      this.isIOSBillboard = isIOSWebKitBrowser();
      this.poolSize = this.isIOSBillboard ? 220 : 140;
      this.particles = [];
      this.cursor = 0;
      this.spawnAccumMap = new Map();
      this.lastPosMap = new Map();
      this.lowSpecMode = false;
      this.isRain = false;
      this.spawnInterval = this.isIOSBillboard ? 0.018 : 0.032;
      this.activePoolCap = this.poolSize;

      const positions = new Float32Array(this.poolSize * 3);
      const colors = new Float32Array(this.poolSize * 3);
      const alphas = new Float32Array(this.poolSize);
      const sizes = new Float32Array(this.poolSize);
      const rots = this.isIOSBillboard ? new Float32Array(this.poolSize) : null;

      for (let i = 0; i < this.poolSize; i++) {
        this.particles.push({
          x: 0,
          y: 0,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          life: 0,
          maxLife: 0.6,
          r: 0.9,
          g: 0.91,
          b: 0.92,
          baseAlpha: 0.38,
          baseSize: 0.9,
          rot: 0,
          rotVel: 0
        });
      }

      this.posArr = positions;
      this.colArr = colors;
      this.alphaArr = alphas;
      this.sizeArr = sizes;
      this.rotArr = rots;

      if (this.isIOSBillboard) {
        const baseQuad = new THREE.PlaneGeometry(1, 1);
        const ig = new THREE.InstancedBufferGeometry();
        ig.index = baseQuad.index;
        ig.setAttribute('position', baseQuad.attributes.position);
        ig.setAttribute('uv', baseQuad.attributes.uv);
        ig.setAttribute('aOffset', new THREE.InstancedBufferAttribute(positions, 3));
        ig.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
        ig.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(alphas, 1));
        ig.setAttribute('aSize', new THREE.InstancedBufferAttribute(sizes, 1));
        ig.setAttribute('aRot', new THREE.InstancedBufferAttribute(rots, 1));
        ig.instanceCount = this.poolSize;
        this.geo = ig;

        this.mat = new THREE.ShaderMaterial({
          uniforms: {
            uMap: { value: getIOSSmokePuffTexture() }
          },
          vertexShader: [
            'attribute vec3 aOffset;',
            'attribute vec3 aColor;',
            'attribute float aAlpha;',
            'attribute float aSize;',
            'attribute float aRot;',
            'varying vec2 vUv;',
            'varying vec3 vColor;',
            'varying float vAlpha;',
            'void main() {',
            '  vUv = uv;',
            '  vColor = aColor;',
            '  vAlpha = aAlpha;',
            '  if (aAlpha <= 0.004 || aSize <= 0.001) {',
            '    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);',
            '    return;',
            '  }',
            '  vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);',
            '  vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);',
            '  float c = cos(aRot);',
            '  float s = sin(aRot);',
            '  vec2 p = position.xy * aSize;',
            '  vec2 pRot = vec2(p.x * c - p.y * s, p.x * s + p.y * c);',
            '  vec3 worldPos = aOffset + camRight * pRot.x + camUp * pRot.y;',
            '  gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);',
            '}'
          ].join('\n'),
          fragmentShader: [
            'uniform sampler2D uMap;',
            'varying vec2 vUv;',
            'varying vec3 vColor;',
            'varying float vAlpha;',
            'void main() {',
            '  vec4 tex = texture2D(uMap, vUv);',
            '  float a = tex.a * vAlpha;',
            '  vec3 col = vColor * tex.rgb;',
            '  gl_FragColor = vec4(col, a);',
            '}'
          ].join('\n'),
          transparent: true,
          depthWrite: false,
          depthTest: true,
          side: THREE.DoubleSide
        });

        this.points = new THREE.Mesh(this.geo, this.mat);
        this.points.frustumCulled = false;
        this.points.renderOrder = 4;
        this.points.visible = false;
        scene.add(this.points);
      } else {
        this.geo = new THREE.BufferGeometry();
        this.geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
        this.geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
        this.geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

        this.mat = new THREE.ShaderMaterial({
          uniforms: {
            uMap: { value: getSmokePuffTexture() },
            uScale: { value: 420.0 }
          },
          vertexShader: [
            'attribute vec3 aColor;',
            'attribute float aAlpha;',
            'attribute float aSize;',
            'varying vec3 vColor;',
            'varying float vAlpha;',
            'uniform float uScale;',
            'void main() {',
            '  vColor = aColor;',
            '  vAlpha = aAlpha;',
            '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
            '  gl_PointSize = aAlpha > 0.005 ? clamp(aSize * (uScale / max(1.0, -mv.z)), 6.0, 260.0) : 0.0;',
            '  gl_Position = projectionMatrix * mv;',
            '}'
          ].join('\n'),
          fragmentShader: [
            'uniform sampler2D uMap;',
            'varying vec3 vColor;',
            'varying float vAlpha;',
            'void main() {',
            '  vec4 tex = texture2D(uMap, gl_PointCoord);',
            '  float a = tex.a * vAlpha;',
            '  if (a < 0.01) discard;',
            '  gl_FragColor = vec4(vColor * tex.rgb, a);',
            '}'
          ].join('\n'),
          transparent: true,
          depthWrite: false
        });

        this.points = new THREE.Points(this.geo, this.mat);
        this.points.frustumCulled = false;
        this.points.visible = false;
        scene.add(this.points);
      }
    }

    setWeatherPreset(preset) {
      this.isRain = preset === 'rain';
    }

    setLowSpecMode(enabled) {
      this.lowSpecMode = !!enabled;
      if (this.isIOSBillboard) {
        this.spawnInterval = this.lowSpecMode ? 0.040 : 0.018;
        this.activePoolCap = this.lowSpecMode ? 96 : this.poolSize;
      } else {
        this.spawnInterval = this.lowSpecMode ? 0.068 : 0.032;
        this.activePoolCap = this.lowSpecMode ? 52 : this.poolSize;
      }
      if (this.cursor >= this.activePoolCap) {
        this.cursor = this.cursor % this.activePoolCap;
      }
      if (this.lowSpecMode) {
        Array.from(this.spawnAccumMap.keys()).forEach((k) => {
          if (typeof k === 'string' && k.indexOf('ai_') === 0) {
            this.spawnAccumMap.delete(k);
            this.lastPosMap.delete(k);
          }
        });
        let clearedAny = false;
        for (let i = this.activePoolCap; i < this.poolSize; i++) {
          if (this.particles[i].life > 0 || this.alphaArr[i] > 0) {
            this.particles[i].life = 0;
            this.alphaArr[i] = 0;
            clearedAny = true;
          }
        }
        if (clearedAny) {
          this.geo.attributes.aAlpha.needsUpdate = true;
        }
      }
    }

    clear() {
      for (let i = 0; i < this.poolSize; i++) {
        this.particles[i].life = 0;
        this.alphaArr[i] = 0;
      }
      this.geo.attributes.aAlpha.needsUpdate = true;
      this.points.visible = false;
      this.spawnAccumMap.clear();
      this.lastPosMap.clear();
    }

    emitForCar(dt, phys, rearHalfWidth, rearZ, carId, frontZ, isAiFlag) {
      const key = carId || 'default';
      const isAiCar = !!(isAiFlag || (typeof carId === 'string' && /^(ai_|host_ai_|solo_ai_)/.test(carId)));
      const clearIOSWheelHistory = () => {
        if (!this.isIOSBillboard) return;
        this.lastPosMap.delete(key);
        this.lastPosMap.delete(key + '_0');
        this.lastPosMap.delete(key + '_1');
        this.lastPosMap.delete(key + '_2');
        this.lastPosMap.delete(key + '_3');
      };
      if (this.lowSpecMode && isAiCar) return;
      if (phys.airborne || (phys.normalLoad !== undefined && phys.normalLoad < 0.12)) {
        clearIOSWheelHistory();
        return;
      }
      const speed = phys.getSpeedKmh();
      const longSpinSmoke = !isAiCar && speed > 2.5 && (phys.longWheelspin || 0) > 0.24;
      const ws = phys.wheelSkid;
      const wSkids = [0, 0, 0, 0];
      if (isAiCar) {
        // Minimize AI smoke across all conditions: show only subtle rear wisps when truly drifting
        if (phys.isDrifting && speed > 24) {
          const dVal = Math.min(0.46, Math.max(0.24, (Math.abs(phys.slipAngleDeg || 0) - 9.0) / 26.0 * 0.46 + 0.18));
          wSkids[2] = dVal;
          wSkids[3] = dVal;
        }
      } else if (ws) {
        if (speed > 12 || longSpinSmoke) {
          wSkids[0] = ws[0] || 0;
          wSkids[1] = ws[1] || 0;
          wSkids[2] = ws[2] || 0;
          wSkids[3] = ws[3] || 0;
        }
      } else {
        const fb = speed > 14 ? (phys.frontBrakeSlip || 0) : 0;
        const isFFFallback = !!(longSpinSmoke && !phys.isDrifting && phys.carDef && phys.carDef.drivetrain === 'FF');
        const rearFallback =
          longSpinSmoke ||
          (speed > 22 && (phys.handbrakeBlend > 0.35 || phys.isDrifting || phys.rearSlip > 0.85));
        const rVal = rearFallback && !isFFFallback ? Math.min(1, Math.max(0.45, (phys.rearSlip || 0) * 0.72)) : 0;
        const fVal = isFFFallback ? Math.min(1, Math.max(0.5, (phys.longWheelspin || 0))) : (fb > 0.22 ? fb : 0);
        wSkids[0] = fVal;
        wSkids[1] = fVal;
        wSkids[2] = rVal;
        wSkids[3] = rVal;
      }
      const anyTireSmoke = wSkids[0] > 0.16 || wSkids[1] > 0.16 || wSkids[2] > 0.16 || wSkids[3] > 0.16;
      const anyLoose =
        !isAiCar && (
          (phys.looseWheelRatio || 0) > 0 ||
          phys.surface === 'sand' ||
          phys.surface === 'gravel'
        );
      const anyOff =
        !isAiCar && (
          (phys.offtrackWheelRatio || 0) > 0 ||
          phys.surface === 'offtrack' ||
          anyLoose
        );
      const rainSprayAny = !isAiCar && this.isRain && speed > 35 && !anyLoose;
      const emit = this.isIOSBillboard
        ? anyTireSmoke || rainSprayAny || (!isAiCar && speed > 26 && anyLoose) || (!isAiCar && speed > 32 && anyOff && phys.rearSlip > 0.45)
        : anyTireSmoke || rainSprayAny || (!isAiCar && speed > 22 && anyOff);
      if (!emit) {
        clearIOSWheelHistory();
        return;
      }

      const accum = (this.spawnAccumMap.get(key) || 0) + dt;
      if (accum < this.spawnInterval) {
        this.spawnAccumMap.set(key, accum);
        return;
      }
      this.spawnAccumMap.set(key, 0);

      const sinH = Math.sin(phys.heading);
      const cosH = Math.cos(phys.heading);
      const rightX = -cosH;
      const rightZ = sinH;
      const frontAxleZ = (typeof frontZ === 'number' && isFinite(frontZ)) ? frontZ : -rearZ * 0.95;
      const cap = this.activePoolCap || this.poolSize;
      const rainSpeedNorm = Math.max(0, Math.min(1, (speed - 35) / 160));
      const isPlayerCar = !carId || carId === 'player';
      const getWheelSurf = (wIdx) =>
        (phys.wheelSurfaces && phys.wheelSurfaces[wIdx]) || phys.surface || 'asphalt';
      const checkDensityEmit = (wIdx, wSkid, wTireSmoke) => {
        if (!wTireSmoke) return true;
        const baseDensity = Math.min(1.0, 0.16 + Math.pow(wSkid, 1.35) * 0.92);
        const density = isAiCar ? baseDensity * 0.55 : baseDensity;
        const dKey = key + '_d' + wIdx;
        const prevAcc = this.spawnAccumMap.has(dKey) ? this.spawnAccumMap.get(dKey) : 1.0;
        const nextAcc = prevAcc + density;
        if (nextAcc < 1.0) {
          this.spawnAccumMap.set(dKey, nextAcc);
          return false;
        }
        this.spawnAccumMap.set(dKey, nextAcc - 1.0);
        return true;
      };

      if (this.isIOSBillboard) {
        // Pure white smoke on asphalt/kerb; soft light tan only on real sand/gravel rally sections; cool mist in rain
        const carryVx = (phys.vLong || 0) * sinH - (phys.vLat || 0) * cosH;
        const carryVz = (phys.vLong || 0) * cosH + (phys.vLat || 0) * sinH;

        for (let wIdx = 0; wIdx < 4; wIdx++) {
          const isFront = wIdx < 2;
          const side = (wIdx & 1) === 0 ? -1 : 1;
          const wSkid = wSkids[wIdx];
          const wTireSmoke = wSkid > 0.16;
          const wSurf = getWheelSurf(wIdx);
          const wIsLoose = wSurf === 'sand' || wSurf === 'gravel';
          const wRain = !isAiCar && !isFront && this.isRain && speed > 35 && !wIsLoose;
          const wOffEmit = !isAiCar && ((speed > 26 && wIsLoose) || (speed > 32 && wSurf === 'offtrack' && (phys.rearSlip > 0.45 || wSkid > 0.12)));
          const wEmit = wTireSmoke || wRain || wOffEmit;
          const histKey = key + '_' + wIdx;
          if (!wEmit) {
            this.lastPosMap.delete(histKey);
            continue;
          }
          const wUseRain = wRain && !wTireSmoke;
          const wUseDust = wIsLoose && !wTireSmoke;
          const wUseSoftOff = wSurf === 'offtrack' && !wTireSmoke && !wUseRain;
          const zOff = isFront ? frontAxleZ : rearZ;
          const baseX = phys.x + sinH * zOff + rightX * rearHalfWidth * side;
          const baseY = phys.y + (wUseRain ? 0.24 : 0.34);
          const baseZ = phys.z + cosH * zOff + rightZ * rearHalfWidth * side;
          const prev = this.lastPosMap.get(histKey);
          let steps = 1;
          let dx = 0;
          let dy = 0;
          let dz = 0;
          if (prev) {
            dx = baseX - prev.x;
            dy = baseY - prev.y;
            dz = baseZ - prev.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 0.05 && dist < 8.0) {
              steps = isAiCar ? 1 : Math.min(wUseRain ? 2 : (wSkid > 0.72 ? 3 : wSkid > 0.45 ? 2 : 1), Math.max(1, Math.ceil(dist / 0.85)));
            }
          }
          this.lastPosMap.set(histKey, { x: baseX, y: baseY, z: baseZ });

          if (wTireSmoke && !wOffEmit && !checkDensityEmit(wIdx, wSkid, true)) continue;
          const smokeInt = wTireSmoke ? Math.max(0.08, Math.min(1.0, (wSkid - 0.12) / 0.88)) : 1.0;
          const aiAlphaDim = isAiCar ? 0.62 : 1.0;
          const aiSizeDim = isAiCar ? 0.82 : 1.0;
          const alphaScale = (wTireSmoke ? (0.18 + 0.82 * Math.pow(smokeInt, 1.15)) : 1.0) * aiAlphaDim;
          const sizeScale = (wTireSmoke ? (0.52 + 0.54 * Math.pow(smokeInt, 0.95)) : 1.0) * aiSizeDim;
          const lifeScale = wTireSmoke ? (0.55 + 0.48 * smokeInt) : 1.0;
          const rCol = wUseRain ? 0.804 : wUseDust ? (wSurf === 'sand' ? 0.90 : 0.84) : (wUseSoftOff ? 0.88 : 0.96);
          const gCol = wUseRain ? 0.871 : wUseDust ? (wSurf === 'sand' ? 0.84 : 0.80) : (wUseSoftOff ? 0.87 : 0.97);
          const bCol = wUseRain ? 0.933 : wUseDust ? (wSurf === 'sand' ? 0.72 : 0.74) : (wUseSoftOff ? 0.84 : 0.99);

          for (let st = 1; st <= steps; st++) {
            const t = st / steps;
            const sx = prev && steps > 1 ? prev.x + dx * t : baseX;
            const sy = prev && steps > 1 ? prev.y + dy * t : baseY;
            const sz = prev && steps > 1 ? prev.z + dz * t : baseZ;
            const p = this.particles[this.cursor % cap];
            this.cursor = (this.cursor + 1) % cap;
            p.x = sx + (Math.random() - 0.5) * 0.24;
            p.y = sy + Math.random() * 0.14;
            p.z = sz + (Math.random() - 0.5) * 0.24;
            p.vx = carryVx * (wUseRain ? 0.08 : 0.22) + (Math.random() - 0.5) * 1.1;
            p.vy = wUseRain ? (0.55 + rainSpeedNorm * 0.85 + Math.random() * 0.4) : ((0.55 + Math.random() * 0.75) * (0.76 + 0.24 * smokeInt));
            p.vz = carryVz * (wUseRain ? 0.08 : 0.22) + (Math.random() - 0.5) * 1.1;
            p.maxLife = (wUseRain ? (0.48 + rainSpeedNorm * 0.22) : (wUseDust ? 0.85 : 1.05)) * lifeScale;
            p.life = p.maxLife;
            p.r = rCol;
            p.g = gCol;
            p.b = bCol;
            p.baseAlpha = (wUseRain ? (0.28 + rainSpeedNorm * 0.20) : (wUseDust ? 0.52 : 0.62)) * alphaScale;
            p.baseSize = (wUseRain ? (0.78 + rainSpeedNorm * 0.55 + Math.random() * 0.25) : (1.05 + Math.random() * 0.45)) * sizeScale;
            p.rot = Math.random() * Math.PI * 2;
            p.rotVel = (Math.random() - 0.5) * 1.2;
          }
        }
        return;
      }

      for (let wIdx = 0; wIdx < 4; wIdx++) {
        // rightX/rightZ points to driver's right: side = -1 is LEFT (FL=0, RL=2), side = +1 is RIGHT (FR=1, RR=3)
        const isFront = wIdx < 2;
        const side = (wIdx & 1) === 0 ? -1 : 1;
        const wSkid = wSkids[wIdx];
        const wTireSmoke = wSkid > 0.16;
        const wSurf = getWheelSurf(wIdx);
        const wIsLoose = wSurf === 'sand' || wSurf === 'gravel';
        const wIsOff = wSurf === 'offtrack' || wIsLoose;
        const wRainAllowed = !isFront || (isPlayerCar && !this.lowSpecMode && speed > 78);
        const wRain = !isAiCar && this.isRain && speed > 35 && !wIsLoose && wRainAllowed;
        const wOffEmit = !isAiCar && wIsOff && (isFront ? (!this.lowSpecMode && speed > 26) : speed > 22);
        const wEmit = wTireSmoke || wRain || wOffEmit;
        if (!wEmit) continue;
        if (wTireSmoke && !wOffEmit && !checkDensityEmit(wIdx, wSkid, true)) continue;

        const wUseRain = wRain && !wTireSmoke && !wOffEmit;
        const smokeInt = wTireSmoke ? Math.max(0.08, Math.min(1.0, (wSkid - 0.12) / 0.88)) : 1.0;
        const aiAlphaDim = isAiCar ? 0.62 : 1.0;
        const aiSizeDim = isAiCar ? 0.82 : 1.0;
        const alphaMult = (wTireSmoke
          ? (0.18 + 0.82 * Math.pow(smokeInt, 1.15))
          : (isFront ? 0.58 : 1.0)) * aiAlphaDim;
        const sizeMult = (wTireSmoke
          ? (0.52 + 0.54 * Math.pow(smokeInt, 0.95))
          : (isFront ? 0.76 : 1.0)) * aiSizeDim;
        const lifeMult = wTireSmoke ? (0.55 + 0.48 * smokeInt) : 1.0;

        const rCol = wUseRain ? 0.804 : (wSurf === 'sand' ? 0.82 : wIsOff ? 0.68 : (isFront ? 0.95 : 0.93));
        const gCol = wUseRain ? 0.871 : (wSurf === 'sand' ? 0.72 : wIsOff ? 0.58 : (isFront ? 0.96 : 0.94));
        const bCol = wUseRain ? 0.933 : (wSurf === 'sand' ? 0.52 : wIsOff ? 0.46 : (isFront ? 0.98 : 0.96));
        const zOff = isFront ? frontAxleZ : rearZ;

        const p = this.particles[this.cursor % cap];
        this.cursor = (this.cursor + 1) % cap;

        p.x = phys.x + sinH * zOff + rightX * rearHalfWidth * side + (Math.random() - 0.5) * 0.28;
        p.y = phys.y + (wUseRain ? 0.20 : 0.26);
        p.z = phys.z + cosH * zOff + rightZ * rearHalfWidth * side + (Math.random() - 0.5) * 0.28;
        p.vx = (Math.random() - 0.5) * 1.4 - (wUseRain ? sinH * (1.2 + rainSpeedNorm * 1.8) : 0);
        p.vy = wUseRain ? (0.65 + rainSpeedNorm * 0.75 + Math.random() * 0.55) : ((0.75 + Math.random() * 0.95) * (0.78 + 0.22 * smokeInt));
        p.vz = (Math.random() - 0.5) * 1.4 - (wUseRain ? cosH * (1.2 + rainSpeedNorm * 1.8) : 0);
        p.maxLife = (wUseRain ? (0.48 + rainSpeedNorm * 0.22) : (wIsOff ? 0.65 : 0.88)) * lifeMult;
        p.life = p.maxLife;
        p.r = rCol;
        p.g = gCol;
        p.b = bCol;
        p.baseAlpha = (wUseRain ? (0.28 + rainSpeedNorm * 0.22) : (wIsOff ? 0.68 : 0.62)) * alphaMult;
        p.baseSize = (wUseRain ? (0.82 + rainSpeedNorm * 0.60 + Math.random() * 0.30) : (1.15 + Math.random() * 0.55)) * sizeMult;
      }
    }

    update(dt) {
      let activeCount = 0;
      const drag = this.isIOSBillboard ? Math.exp(-dt * 2.1) : 1.0;
      for (let i = 0; i < this.poolSize; i++) {
        const p = this.particles[i];
        if (p.life <= 0) {
          this.alphaArr[i] = 0;
          continue;
        }
        p.life -= dt;
        if (p.life <= 0) {
          p.life = 0;
          this.alphaArr[i] = 0;
          continue;
        }
        activeCount++;
        const frac = p.life / p.maxLife;
        const pIdx = i * 3;
        if (this.isIOSBillboard) {
          const age = 1.0 - frac;
          p.vx *= drag;
          p.vz *= drag;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.rot += p.rotVel * dt;
          this.posArr[pIdx] = p.x;
          this.posArr[pIdx + 1] = p.y;
          this.posArr[pIdx + 2] = p.z;
          this.colArr[pIdx] = p.r;
          this.colArr[pIdx + 1] = p.g;
          this.colArr[pIdx + 2] = p.b;
          this.sizeArr[i] = p.baseSize * (1.0 + age * 2.2);
          const fadeIn = Math.min(1.0, age / 0.12);
          const fadeOut = Math.pow(frac, 1.25);
          this.alphaArr[i] = fadeIn * fadeOut * p.baseAlpha;
          this.rotArr[i] = p.rot;
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          this.posArr[pIdx] = p.x;
          this.posArr[pIdx + 1] = p.y;
          this.posArr[pIdx + 2] = p.z;
          this.colArr[pIdx] = p.r;
          this.colArr[pIdx + 1] = p.g;
          this.colArr[pIdx + 2] = p.b;
          this.sizeArr[i] = p.baseSize * (1.0 + (1.0 - frac) * 2.6);
          this.alphaArr[i] = frac * p.baseAlpha;
        }
      }
      if (activeCount > 0 || this.points.visible) {
        if (this.isIOSBillboard) {
          this.geo.attributes.aOffset.needsUpdate = true;
          this.geo.attributes.aRot.needsUpdate = true;
        } else {
          this.geo.attributes.position.needsUpdate = true;
        }
        this.geo.attributes.aColor.needsUpdate = true;
        this.geo.attributes.aSize.needsUpdate = true;
        this.geo.attributes.aAlpha.needsUpdate = true;
        this.points.visible = activeCount > 0;
      }
    }
  }

  class SparkSystem {
    constructor(scene) {
      this.poolSize = 160;
      this.activePoolCap = 160;
      this.lowSpecMode = false;
      this.cursor = 0;
      this.particles = [];

      const positions = new Float32Array(this.poolSize * 2 * 3);
      const colors = new Float32Array(this.poolSize * 2 * 3);
      for (let i = 0; i < this.poolSize; i++) {
        this.particles.push({
          x: 0,
          y: -9999,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          life: 0,
          maxLife: 0.35,
          floorY: 0,
          streak: 0.055
        });
        const b = i * 6;
        positions[b + 1] = -9999;
        positions[b + 4] = -9999;
      }

      this.posArr = positions;
      this.colArr = colors;
      this.geo = new THREE.BufferGeometry();
      this.geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      this.geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      this.mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      this.mesh = new THREE.LineSegments(this.geo, this.mat);
      this.mesh.frustumCulled = false;
      this.mesh.renderOrder = 6;
      this.mesh.visible = false;
      scene.add(this.mesh);
    }

    setLowSpecMode(enabled) {
      this.lowSpecMode = !!enabled;
      this.activePoolCap = this.lowSpecMode ? 64 : this.poolSize;
      if (this.cursor >= this.activePoolCap) this.cursor = this.cursor % this.activePoolCap;
      if (this.lowSpecMode) {
        let dirty = false;
        for (let i = this.activePoolCap; i < this.poolSize; i++) {
          if (this.particles[i].life > 0) {
            this.particles[i].life = 0;
            const b = i * 6;
            this.posArr[b + 1] = -9999;
            this.posArr[b + 4] = -9999;
            this.colArr[b] = this.colArr[b + 1] = this.colArr[b + 2] = 0;
            this.colArr[b + 3] = this.colArr[b + 4] = this.colArr[b + 5] = 0;
            dirty = true;
          }
        }
        if (dirty) {
          this.geo.attributes.position.needsUpdate = true;
          this.geo.attributes.color.needsUpdate = true;
        }
      }
    }

    clear() {
      for (let i = 0; i < this.poolSize; i++) {
        this.particles[i].life = 0;
        const b = i * 6;
        this.posArr[b + 1] = -9999;
        this.posArr[b + 4] = -9999;
        this.colArr[b] = this.colArr[b + 1] = this.colArr[b + 2] = 0;
        this.colArr[b + 3] = this.colArr[b + 4] = this.colArr[b + 5] = 0;
      }
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.color.needsUpdate = true;
      this.mesh.visible = false;
    }

    emit(x, y, z, vx, vy, vz, intensity, floorY) {
      const inten = Math.max(0.15, Math.min(2.5, Number(intensity) || 0.8));
      const count = Math.min(this.lowSpecMode ? 8 : 22, Math.max(4, Math.round(5 + inten * 8)));
      const cap = this.activePoolCap || this.poolSize;
      const baseFloor = typeof floorY === 'number' && isFinite(floorY) ? floorY : (y - 0.5);
      const bvx = Number(vx) || 0;
      const bvy = Number(vy) || 0;
      const bvz = Number(vz) || 0;

      for (let i = 0; i < count; i++) {
        const p = this.particles[this.cursor % cap];
        this.cursor = (this.cursor + 1) % cap;
        const ang = Math.random() * Math.PI * 2;
        const spread = (2.8 + Math.random() * 6.5) * (0.65 + inten * 0.45);
        p.x = x + (Math.random() - 0.5) * 0.18;
        p.y = y + (Math.random() - 0.5) * 0.12;
        p.z = z + (Math.random() - 0.5) * 0.18;
        p.vx = bvx * 0.55 + Math.cos(ang) * spread;
        p.vy = Math.max(1.2, bvy * 0.35 + 2.4 + Math.random() * (4.2 * (0.7 + inten * 0.3)));
        p.vz = bvz * 0.55 + Math.sin(ang) * spread;
        p.maxLife = 0.18 + Math.random() * 0.30;
        p.life = p.maxLife;
        p.floorY = baseFloor;
        p.streak = 0.040 + Math.random() * 0.032;
      }
      this.mesh.visible = true;
    }

    update(dt) {
      if (!this.mesh.visible) return;
      const safeDt = Math.max(0, Math.min(0.05, Number(dt) || 0));
      const drag = Math.exp(-safeDt * 1.8);
      let activeCount = 0;

      for (let i = 0; i < this.poolSize; i++) {
        const p = this.particles[i];
        const b = i * 6;
        if (p.life <= 0) {
          this.posArr[b + 1] = -9999;
          this.posArr[b + 4] = -9999;
          this.colArr[b] = this.colArr[b + 1] = this.colArr[b + 2] = 0;
          this.colArr[b + 3] = this.colArr[b + 4] = this.colArr[b + 5] = 0;
          continue;
        }
        p.life -= safeDt;
        if (p.life <= 0) {
          p.life = 0;
          this.posArr[b + 1] = -9999;
          this.posArr[b + 4] = -9999;
          this.colArr[b] = this.colArr[b + 1] = this.colArr[b + 2] = 0;
          this.colArr[b + 3] = this.colArr[b + 4] = this.colArr[b + 5] = 0;
          continue;
        }
        activeCount++;

        p.vy -= 18.5 * safeDt;
        p.vx *= drag;
        p.vz *= drag;
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;

        if (p.y < p.floorY && p.vy < 0) {
          p.y = p.floorY;
          p.vy = -p.vy * 0.42;
          p.vx *= 0.72;
          p.vz *= 0.72;
        }

        const frac = p.life / p.maxLife;
        // Head (hot yellow-white -> amber), Tail (bright orange -> faded dark ember)
        const sLen = p.streak;
        this.posArr[b] = p.x;
        this.posArr[b + 1] = p.y;
        this.posArr[b + 2] = p.z;
        this.posArr[b + 3] = p.x - p.vx * sLen;
        this.posArr[b + 4] = p.y - p.vy * sLen;
        this.posArr[b + 5] = p.z - p.vz * sLen;

        this.colArr[b] = frac * 1.0;
        this.colArr[b + 1] = frac * (0.58 + 0.40 * frac);
        this.colArr[b + 2] = frac * (0.08 + 0.72 * frac * frac);

        const tf = frac * 0.52;
        this.colArr[b + 3] = tf * 1.0;
        this.colArr[b + 4] = tf * 0.38;
        this.colArr[b + 5] = tf * 0.04;
      }

      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.color.needsUpdate = true;
      this.mesh.visible = activeCount > 0;
    }
  }

  class RainSystem {
    constructor(scene) {
      this.maxCount = 600;
      this.lowSpecCount = 240;
      this.lowSpecMode = false;
      this.boxW = 56;
      this.boxH = 26;
      this.boxD = 56;

      this.dropsX = new Float32Array(this.maxCount);
      this.dropsY = new Float32Array(this.maxCount);
      this.dropsZ = new Float32Array(this.maxCount);
      this.dropSpeed = new Float32Array(this.maxCount);

      const positions = new Float32Array(this.maxCount * 2 * 3);
      const colors = new Float32Array(this.maxCount * 2 * 3);

      for (let i = 0; i < this.maxCount; i++) {
        this.dropsX[i] = (Math.random() - 0.5) * this.boxW;
        this.dropsY[i] = Math.random() * this.boxH;
        this.dropsZ[i] = (Math.random() - 0.5) * this.boxD;
        this.dropSpeed[i] = 28.0 + Math.random() * 14.0;

        const cBase = i * 6;
        // Top of streak (dim cool blue-slate)
        colors[cBase] = 0.42;
        colors[cBase + 1] = 0.52;
        colors[cBase + 2] = 0.64;
        // Bottom of streak (bright cool raindrop tip)
        colors[cBase + 3] = 0.78;
        colors[cBase + 4] = 0.88;
        colors[cBase + 5] = 0.98;
      }

      this.posArr = positions;
      this.geo = new THREE.BufferGeometry();
      this.geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      this.geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      this.geo.setDrawRange(0, this.maxCount * 2);

      this.mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      this.mesh = new THREE.LineSegments(this.geo, this.mat);
      this.mesh.frustumCulled = false;
      this.mesh.renderOrder = 7;
      this.mesh.visible = false;
      scene.add(this.mesh);
    }

    setLowSpecMode(enabled) {
      this.lowSpecMode = !!enabled;
      this.geo.setDrawRange(0, (this.lowSpecMode ? this.lowSpecCount : this.maxCount) * 2);
    }

    update(dt, camera, active) {
      if (!active || !camera) {
        if (this.mesh.visible) this.mesh.visible = false;
        return;
      }
      this.mesh.visible = true;
      const safeDt = Math.max(0, Math.min(0.05, Number(dt) || 0));
      const count = this.lowSpecMode ? this.lowSpecCount : this.maxCount;
      const camX = camera.position.x;
      const camY = camera.position.y;
      const camZ = camera.position.z;
      const halfW = this.boxW * 0.5;
      const halfD = this.boxD * 0.5;
      const minY = camY - 6.0;
      const spanY = this.boxH;
      const windX = -3.8;
      const windZ = -1.6;
      const streakTime = 0.045;

      for (let i = 0; i < count; i++) {
        const sp = this.dropSpeed[i];
        let lx = this.dropsX[i] + windX * safeDt;
        let ly = this.dropsY[i] - sp * safeDt;
        let lz = this.dropsZ[i] + windZ * safeDt;

        // World wrap smoothly around active camera position
        let wx = lx;
        let wy = ly;
        let wz = lz;
        if (wx < camX - halfW) wx += Math.ceil((camX - halfW - wx) / this.boxW) * this.boxW;
        else if (wx > camX + halfW) wx -= Math.ceil((wx - (camX + halfW)) / this.boxW) * this.boxW;
        if (wz < camZ - halfD) wz += Math.ceil((camZ - halfD - wz) / this.boxD) * this.boxD;
        else if (wz > camZ + halfD) wz -= Math.ceil((wz - (camZ + halfD)) / this.boxD) * this.boxD;
        if (wy < minY) wy += Math.ceil((minY - wy) / spanY) * spanY;
        else if (wy > minY + spanY) wy -= Math.ceil((wy - (minY + spanY)) / spanY) * spanY;

        this.dropsX[i] = wx;
        this.dropsY[i] = wy;
        this.dropsZ[i] = wz;

        const b = i * 6;
        this.posArr[b] = wx;
        this.posArr[b + 1] = wy;
        this.posArr[b + 2] = wz;
        this.posArr[b + 3] = wx + windX * streakTime;
        this.posArr[b + 4] = wy - sp * streakTime;
        this.posArr[b + 5] = wz + windZ * streakTime;
      }

      this.geo.attributes.position.needsUpdate = true;
    }
  }

  function createGarageFloorTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 512;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#151c29';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle brushed epoxy tile gradient variation
    const tileN = 4;
    const ts = 512 / tileN;
    for (let ty = 0; ty < tileN; ty++) {
      for (let tx = 0; tx < tileN; tx++) {
        const shade = (tx + ty) % 2 === 0 ? '#182030' : '#141b28';
        ctx.fillStyle = shade;
        ctx.fillRect(tx * ts + 2, ty * ts + 2, ts - 4, ts - 4);
      }
    }
    // Fine epoxy speckle for glossy concrete depth
    for (let i = 0; i < 4500; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 32 + Math.floor(Math.random() * 34);
      ctx.fillStyle = `rgba(${v + 12}, ${v + 20}, ${v + 34}, 0.22)`;
      ctx.fillRect(x, y, 2, 2);
    }
    // Crisp dark tile expansion seams
    ctx.strokeStyle = 'rgba(5, 8, 15, 0.72)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= tileN; i++) {
      const p = i * ts;
      ctx.beginPath();
      ctx.moveTo(p, 0); ctx.lineTo(p, 512);
      ctx.moveTo(0, p); ctx.lineTo(512, p);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 7);
    tex.encoding = THREE.sRGBEncoding;
    return applyCrispTexture(tex);
  }

  function createGarageLogoBannerTexture() {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 384;
    const ctx = cv.getContext('2d');

    // Deep dark smoked glass panel
    const bg = ctx.createLinearGradient(0, 0, 1024, 384);
    bg.addColorStop(0, '#0a101d');
    bg.addColorStop(0.5, '#111b30');
    bg.addColorStop(1, '#090e1a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 384);

    // Subtle technical grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 1024; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 384); ctx.stroke();
    }
    for (let y = 0; y < 384; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
    }

    // Glowing diagonal racing slashes
    ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.beginPath();
    ctx.moveTo(74, 0); ctx.lineTo(118, 0); ctx.lineTo(56, 384); ctx.lineTo(12, 384);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
    ctx.beginPath();
    ctx.moveTo(132, 0); ctx.lineTo(150, 0); ctx.lineTo(88, 384); ctx.lineTo(70, 384);
    ctx.closePath(); ctx.fill();

    // Main illuminated APEX CIRCUIT title
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(56, 189, 248, 0.55)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'italic 900 94px "Segoe UI", Inter, sans-serif';
    ctx.fillText('APEX CIRCUIT', 540, 162);
    ctx.shadowBlur = 0;

    // Accent divider bar
    const bar = ctx.createLinearGradient(250, 0, 830, 0);
    bar.addColorStop(0, '#ef4444');
    bar.addColorStop(0.5, '#f97316');
    bar.addColorStop(1, '#38bdf8');
    ctx.fillStyle = bar;
    ctx.fillRect(260, 224, 560, 5);

    ctx.fillStyle = '#93c5fd';
    ctx.font = '800 28px "JetBrains Mono", Consolas, monospace';
    ctx.fillText('MOTORSPORT GARAGE · SHOWROOM 5.5v', 540, 278);

    // Outer metallic frame
    ctx.strokeStyle = 'rgba(148, 197, 255, 0.45)';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 1008, 368);

    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    return applyCrispTexture(tex);
  }

  function createGarageWallMonitorTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 320;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#070d19';
    ctx.fillRect(0, 0, 512, 320);

    // Header
    ctx.fillStyle = '#0f1b33';
    ctx.fillRect(0, 0, 512, 44);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 18px "JetBrains Mono", monospace';
    ctx.fillText('DYNO & TELEMETRY LIVE · 5.5v', 22, 28);

    // Dyno grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 32; x <= 480; x += 56) {
      ctx.beginPath(); ctx.moveTo(x, 68); ctx.lineTo(x, 268); ctx.stroke();
    }
    for (let y = 68; y <= 268; y += 40) {
      ctx.beginPath(); ctx.moveTo(32, y); ctx.lineTo(480, y); ctx.stroke();
    }

    // Torque curve (amber)
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(32, 224);
    ctx.bezierCurveTo(140, 128, 280, 114, 480, 152);
    ctx.stroke();

    // Power curve (cyan)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(32, 258);
    ctx.bezierCurveTo(190, 220, 340, 126, 480, 82);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.fillText('HP CURVE (CYAN)   ·   TORQUE NM (ORANGE)', 32, 298);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 312);

    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    return applyCrispTexture(tex);
  }

  class AirflowEffectSystem {
    constructor(scene) {
      this.scene = scene;
      this.pts = 20;
      this.wingLeftHist = [];
      this.wingRightHist = [];
      this.bodyLeftHist = [];
      this.bodyRightHist = [];
      this._lastCarX = 0;
      this._lastCarZ = 0;
      this._hasPrevPos = false;
      this._vortexPhase = 0;
      this.disabled = false;

      const makeRibbon = (baseR, baseG, baseB) => {
        const vertCount = this.pts * 2;
        const posArr = new Float32Array(vertCount * 3);
        const colArr = new Float32Array(vertCount * 3);
        const indices = [];
        for (let i = 0; i < this.pts - 1; i++) {
          const a = i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          indices.push(a, b, c, b, d, c);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
        geo.setIndex(indices);
        const mat = new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.0,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.frustumCulled = false;
        mesh.visible = false;
        scene.add(mesh);
        return { mesh, geo, mat, baseR, baseG, baseB };
      };

      // 4 dynamic shape-matched aerodynamic pressure ribbons (zero floating wind sticks!)
      this.wingL = makeRibbon(0.84, 0.94, 1.00);
      this.wingR = makeRibbon(0.84, 0.94, 1.00);
      this.bodyL = makeRibbon(0.68, 0.86, 1.00);
      this.bodyR = makeRibbon(0.68, 0.86, 1.00);
    }

    _clearHist() {
      this.wingLeftHist.length = 0;
      this.wingRightHist.length = 0;
      this.bodyLeftHist.length = 0;
      this.bodyRightHist.length = 0;
      this._hasPrevPos = false;
    }

    clear() {
      this.wingL.mesh.visible = false;
      this.wingR.mesh.visible = false;
      this.bodyL.mesh.visible = false;
      this.bodyR.mesh.visible = false;
      this._clearHist();
    }

    setLowSpecMode(enabled) {
      this.disabled = !!enabled;
      if (this.disabled) {
        this.clear();
      }
    }

    _updateRibbon(rObj, hist, baseWidth, opacity, swirlDir, tailRise) {
      if (hist.length < 6 || opacity <= 0.01) {
        rObj.mesh.visible = false;
        return;
      }
      const posArr = rObj.geo.attributes.position.array;
      const colArr = rObj.geo.attributes.color.array;
      const count = hist.length / 3;
      const nPts = this.pts;

      for (let i = 0; i < nPts; i++) {
        const t = i / Math.max(1, nPts - 1);
        const srcIdx = Math.min(i, count - 1) * 3;
        const cx = hist[srcIdx];
        const cy = hist[srcIdx + 1];
        const cz = hist[srcIdx + 2];

        const prevIdx = Math.max(0, Math.min(i - 1, count - 1)) * 3;
        const nextIdx = Math.min(count - 1, i + 1) * 3;
        let tx = hist[nextIdx] - hist[prevIdx];
        let tz = hist[nextIdx + 2] - hist[prevIdx + 2];
        const tLen = Math.hypot(tx, tz);
        if (tLen > 1e-4) {
          tx /= tLen;
          tz /= tLen;
        } else {
          tx = 0;
          tz = 1;
        }
        // Horizontal perpendicular normal in XZ plane
        const nx = -tz;
        const nz = tx;

        // Taper smoothly from crisp core at wingtip/splitter to wispy fade at tail (calm aerodynamic bank, no spinning twist)
        const widthEnv = (1 - t * 0.90) * (0.45 + 0.55 * Math.sin(Math.min(1, t * 4.5) * Math.PI * 0.5));
        const hw = baseWidth * widthEnv;
        const bank = swirlDir * (0.22 + t * 0.24);
        const hProj = Math.cos(bank) * hw;
        const vProj = Math.sin(bank) * hw * 0.42;
        const lift = t * tailRise;
        const shimmer = Math.sin(t * 5.0 - this._vortexPhase) * 0.008 * t;

        const v0 = i * 6;
        posArr[v0] = cx + nx * (shimmer - hProj);
        posArr[v0 + 1] = cy + lift - vProj;
        posArr[v0 + 2] = cz + nz * (shimmer - hProj);

        posArr[v0 + 3] = cx + nx * (shimmer + hProj);
        posArr[v0 + 4] = cy + lift + vProj;
        posArr[v0 + 5] = cz + nz * (shimmer + hProj);

        const fade = Math.pow(1 - t, 1.55) * (t < 0.08 ? t / 0.08 : 1.0);
        colArr[v0] = rObj.baseR * fade;
        colArr[v0 + 1] = rObj.baseG * fade;
        colArr[v0 + 2] = rObj.baseB * fade;
        colArr[v0 + 3] = rObj.baseR * fade;
        colArr[v0 + 4] = rObj.baseG * fade;
        colArr[v0 + 5] = rObj.baseB * fade;
      }
      rObj.geo.attributes.position.needsUpdate = true;
      rObj.geo.attributes.color.needsUpdate = true;
      rObj.mat.opacity = Math.min(0.54, opacity);
      rObj.mesh.visible = true;
    }

    update(dt, phys, active, fxScale) {
      if (this.disabled) {
        if (this.wingL.mesh.visible || this.bodyL.mesh.visible) this.clear();
        return;
      }
      if (!active || !phys || fxScale <= 0.01) {
        this.clear();
        return;
      }
      const speedKmh = phys.getSpeedKmh ? phys.getSpeedKmh() : 0;
      if (speedKmh < 90) {
        this.clear();
        return;
      }

      if (this._hasPrevPos) {
        const jumpSq = (phys.x - this._lastCarX) ** 2 + (phys.z - this._lastCarZ) ** 2;
        if (jumpSq > 64) {
          this._clearHist();
        }
      }
      this._lastCarX = phys.x;
      this._lastCarZ = phys.z;
      this._hasPrevPos = true;

      // Dynamic pressure scaling proportional to v^2 drag (starts ~95 km/h on wings, ~115 km/h on body)
      const qWing = Math.max(0, Math.min(1, (speedKmh * speedKmh - 95 * 95) / (265 * 265 - 95 * 95)));
      const qBody = Math.max(0, Math.min(1, (speedKmh * speedKmh - 115 * 115) / (265 * 265 - 115 * 115)));
      if (qWing <= 0.01) {
        this.clear();
        return;
      }

      this._vortexPhase = (this._vortexPhase + dt * (6.5 + qWing * 11.0)) % (Math.PI * 2);

      const sinH = Math.sin(phys.heading);
      const cosH = Math.cos(phys.heading);
      const totPitch = (phys.pitch || 0) + (phys.slopePitch || 0);
      const totRoll = (phys.roll || 0) + (phys.slopeRoll || 0);

      const st = (phys.carDef && phys.carDef.style) || {};
      const anc = phys._aeroAnchors || {
        wingKind: st.wingStyle === 'swan' || st.wingStyle === 'ioniq_swan' || st.wingStyle === 'gt' || st.wingStyle === 'rally' || st.wingStyle === 'roof_wing' ? 'wing' : 'lip',
        wingHalfW: (st.bodyWidth || 1.9) * 0.44,
        wingY: st.wingStyle === 'swan' || st.wingStyle === 'ioniq_swan' || st.wingStyle === 'gt' || st.wingStyle === 'roof_wing' ? 1.18 : 0.90,
        wingZ: -(st.bodyLen || 4.4) * 0.46,
        wingStrength: st.wingStyle === 'swan' || st.wingStyle === 'ioniq_swan' ? 1.35 : st.wingStyle === 'gt' ? 1.20 : 0.60,
        diffHalfW: (st.bodyWidth || 1.9) * 0.37,
        diffY: 0.20,
        diffZ: -(st.bodyLen || 4.4) * 0.49,
        bodyHalfW: (st.bodyWidth || 1.9) * 0.37,
        bodyY: 0.20,
        bodyZ: -(st.bodyLen || 4.4) * 0.49,
        hasDiffuser: true,
        hasSplitter: false
      };

      const baseAero = phys.carDef && phys.carDef.baseAero ? phys.carDef.baseAero : 1.0;
      const latG = phys.latG || 0;
      const absLat = Math.min(1.6, Math.abs(latG));
      const cornerLoad = absLat * 0.24;
      const maxFloats = this.pts * 3;

      // Exact Three.js root.rotation.y = phys.heading + bodyTilt pitch/roll world transform
      const pushLocalPoint = (hist, lx, ly, lz) => {
        const wx = phys.x + lx * cosH + lz * sinH;
        const wz = phys.z - lx * sinH + lz * cosH;
        const wy = phys.y + ly - lz * totPitch - lx * totRoll;
        hist.unshift(wx, wy, wz);
        if (hist.length > maxFloats) hist.length = maxFloats;
      };

      // 1. Wingtip / Spoiler Corner Aerodynamic Vortex Trails
      const wHalfW = anc.wingHalfW;
      const wY = anc.wingY;
      const wZ = anc.wingZ;
      pushLocalPoint(this.wingLeftHist, -wHalfW, wY, wZ);
      pushLocalPoint(this.wingRightHist, wHalfW, wY, wZ);

      const wingOpBase = Math.pow(qWing, 0.85) * (0.30 + cornerLoad * 0.24) * anc.wingStrength * baseAero * fxScale;
      const outerBoostL = 1 + Math.max(0, -latG) * 0.25;
      const outerBoostR = 1 + Math.max(0, latG) * 0.25;
      const wingRibbonW =
        anc.wingKind === 'wing'
          ? 0.032 + qWing * 0.036
          : anc.wingKind === 'spoiler'
            ? 0.038 + qWing * 0.040
            : 0.024 + qWing * 0.025;
      const wingRise = anc.wingKind === 'wing' ? 0.12 : anc.wingKind === 'spoiler' ? 0.18 : 0.08;
      const wingSwirl = anc.wingKind === 'wing' ? 1.0 : 0.40;

      this._updateRibbon(this.wingL, this.wingLeftHist, wingRibbonW, wingOpBase * outerBoostL, -wingSwirl, wingRise);
      this._updateRibbon(this.wingR, this.wingRightHist, wingRibbonW, wingOpBase * outerBoostR, wingSwirl, wingRise);

      // 2. Rear Diffuser Exit Upwash Vortex Pair (>115 km/h)
      if (qBody > 0.02) {
        const dHalfW = anc.diffHalfW !== undefined ? anc.diffHalfW : anc.bodyHalfW;
        const dY = anc.diffY !== undefined ? anc.diffY : anc.bodyY;
        const dZ = anc.diffZ !== undefined ? anc.diffZ : anc.bodyZ;
        const hasDiff = anc.hasDiffuser !== undefined ? anc.hasDiffuser : true;
        pushLocalPoint(this.bodyLeftHist, -dHalfW, dY, dZ);
        pushLocalPoint(this.bodyRightHist, dHalfW, dY, dZ);

        const bodyOpBase =
          Math.pow(qBody, 0.92) *
          (hasDiff ? 0.28 : 0.16) *
          (0.88 + cornerLoad * 0.35) *
          baseAero *
          fxScale;
        const bodyRibbonW = (hasDiff ? 0.028 : 0.020) + qBody * 0.024;
        this._updateRibbon(this.bodyL, this.bodyLeftHist, bodyRibbonW, bodyOpBase * outerBoostL, 0.65, 0.14);
        this._updateRibbon(this.bodyR, this.bodyRightHist, bodyRibbonW, bodyOpBase * outerBoostR, -0.65, 0.14);
      } else {
        this.bodyL.mesh.visible = false;
        this.bodyR.mesh.visible = false;
        this.bodyLeftHist.length = 0;
        this.bodyRightHist.length = 0;
      }
    }
  }

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function createNameTagSprite(nameTag, opts) {
    const raw = String(nameTag === undefined || nameTag === null ? '' : nameTag).trim();
    if (!raw) return null;
    const o = opts || {};
    const displayText = raw.length > 16 ? raw.slice(0, 15) + '…' : raw;
    const badgeText = o.badge
      ? String(o.badge).trim().toUpperCase().slice(0, 6)
      : (o.isHost ? 'HOST' : (o.isAi ? 'AI' : ''));
    const accentHex =
      o.tagColor ||
      o.color ||
      (o.isHost ? '#f59e0b' : (o.isAi ? '#94a3b8' : '#38bdf8'));

    const cw = 512;
    const ch = 128;
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, cw, ch);

    const fontMain = '700 36px "Inter", "Pretendard", "Segoe UI", system-ui, -apple-system, sans-serif';
    const fontBadge = '800 22px "Inter", "Pretendard", "Segoe UI", system-ui, -apple-system, sans-serif';

    ctx.font = fontMain;
    const textW = Math.min(340, ctx.measureText(displayText).width);

    let badgeW = 0;
    const badgeGap = badgeText ? 14 : 0;
    if (badgeText) {
      ctx.font = fontBadge;
      badgeW = Math.max(46, Math.min(96, ctx.measureText(badgeText).width + 20));
    }

    const dotArea = badgeText ? 0 : 22;
    const padX = 28;
    const pillW = Math.max(190, Math.min(484, Math.ceil(padX * 2 + dotArea + badgeW + badgeGap + textW)));
    const pillH = 74;
    const pillX = Math.round((cw - pillW) * 0.5);
    const pillY = 16;
    const pillR = 37;

    // Soft neon outer glow + dark translucent pill body
    ctx.save();
    ctx.shadowColor = accentHex;
    ctx.shadowBlur = 14;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, pillR);
    const bgGrad = ctx.createLinearGradient(0, pillY, 0, pillY + pillH);
    bgGrad.addColorStop(0.0, 'rgba(11, 18, 34, 0.88)');
    bgGrad.addColorStop(1.0, 'rgba(15, 23, 42, 0.82)');
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.restore();

    // Subtle top sheen inside pill
    ctx.save();
    drawRoundedRectPath(ctx, pillX + 2, pillY + 2, pillW - 4, pillH * 0.48, pillR - 2);
    const sheen = ctx.createLinearGradient(0, pillY, 0, pillY + pillH * 0.5);
    sheen.addColorStop(0.0, 'rgba(255, 255, 255, 0.14)');
    sheen.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = sheen;
    ctx.fill();
    ctx.restore();

    // Crisp neon pill outline
    ctx.save();
    drawRoundedRectPath(ctx, pillX + 1.5, pillY + 1.5, pillW - 3, pillH - 3, pillR - 1.5);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.restore();

    // Downward pointer chevron centered beneath pill
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cw * 0.5 - 11, pillY + pillH + 2);
    ctx.lineTo(cw * 0.5 + 11, pillY + pillH + 2);
    ctx.lineTo(cw * 0.5, pillY + pillH + 16);
    ctx.closePath();
    ctx.fillStyle = accentHex;
    ctx.fill();
    ctx.restore();

    // Content layout (badge or status dot + nickname text)
    const contentW = dotArea + badgeW + badgeGap + textW;
    let curX = Math.round((cw - contentW) * 0.5);
    const midY = pillY + pillH * 0.5;

    if (badgeText) {
      const bH = 34;
      const bY = Math.round(midY - bH * 0.5);
      ctx.save();
      drawRoundedRectPath(ctx, curX, bY, badgeW, bH, 10);
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.24;
      ctx.fill();
      ctx.globalAlpha = 1.0;
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = fontBadge;
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, curX + badgeW * 0.5, midY + 1, badgeW - 8);
      ctx.restore();
      curX += badgeW + badgeGap;
    } else {
      ctx.save();
      ctx.beginPath();
      ctx.arc(curX + 6, midY, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = accentHex;
      ctx.shadowColor = accentHex;
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.restore();
      curX += dotArea;
    }

    // Crisp white nickname text with subtle drop shadow
    ctx.save();
    ctx.font = fontMain;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(displayText, curX, midY + 1, 340);
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;

    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      fog: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 25;
    sprite.userData._isNameTag = true;
    return {
      sprite,
      baseW: 2.65,
      baseH: 2.65 * (ch / cw)
    };
  }

  function attachNameTag(meshObj, nameTag, opts) {
    if (!meshObj || !meshObj.root) return null;
    if (meshObj.nameTagSprite) {
      meshObj.root.remove(meshObj.nameTagSprite);
      disposeObject3D(meshObj.nameTagSprite);
      meshObj.nameTagSprite = null;
      meshObj._nameTagMeta = null;
    }
    const raw = String(nameTag === undefined || nameTag === null ? '' : nameTag).trim();
    if (!raw) return null;
    const built = createNameTagSprite(raw, opts);
    if (!built) return null;
    const roofY = meshObj.aeroAnchors && isFinite(meshObj.aeroAnchors.roofY)
      ? meshObj.aeroAnchors.roofY
      : 1.38;
    const baseY = roofY + 0.92;
    built.sprite.position.set(0, baseY, 0);
    built.sprite.scale.set(built.baseW, built.baseH, 1);
    meshObj.root.add(built.sprite);
    meshObj.nameTagSprite = built.sprite;
    const o = opts || {};
    meshObj._nameTagMeta = {
      baseW: built.baseW,
      baseH: built.baseH,
      baseY,
      text: raw,
      tagColor: o.tagColor || o.color || '',
      badge: o.badge || '',
      isHost: !!o.isHost,
      isAi: !!o.isAi
    };
    return built.sprite;
  }

  function resolveRemoteCarDef(entry) {
    if (entry && entry.carDef && typeof entry.carDef === 'object') return entry.carDef;
    if (entry && entry.carId && ApexGP.Cars && typeof ApexGP.Cars.get === 'function') {
      const found = ApexGP.Cars.get(entry.carId);
      if (found) return found;
    }
    if (ApexGP.Cars && Array.isArray(ApexGP.Cars.list) && ApexGP.Cars.list.length > 0) {
      return ApexGP.Cars.list[0];
    }
    return null;
  }

  class WorldRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: 'high-performance'
      });
      const capAniso =
        this.renderer.capabilities && typeof this.renderer.capabilities.getMaxAnisotropy === 'function'
          ? this.renderer.capabilities.getMaxAnisotropy()
          : 8;
      _maxAnisotropy = Math.max(1, Math.min(16, capAniso || 8));
      this.lowSpecMode = false;
      this.resolutionScale = 1.0;
      this._applyRendererSize(window.innerWidth, window.innerHeight);
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.06;
      this.renderer.shadowMap.enabled = false;

      this.scene = new THREE.Scene();
      this.envRT = createStudioEnvMap(this.renderer);
      if (this.envRT) {
        this.scene.environment = this.envRT.texture;
      }
      this.camera = new THREE.PerspectiveCamera(
        60,
        window.innerWidth / window.innerHeight,
        0.45,
        4200
      );

      this.worldGroup = new THREE.Group();
      this.scene.add(this.worldGroup);

      this.textures = {
        asphalt: createAsphaltTexture(),
        kerb: createKerbTexture(),
        barrier: createBarrierTexture(),
        barrierTop: createBarrierTopTexture(),
        checker: createCheckerTexture(),
        board150: createBrakingBoardTexture(150),
        board100: createBrakingBoardTexture(100),
        board50: createBrakingBoardTexture(50)
      };

      this.skidmarks = new SkidmarkSystem(this.scene);
      this.smoke = new SmokeSystem(this.scene);
      this.sparks = new SparkSystem(this.scene);
      this.rain = new RainSystem(this.scene);
      this.airflow = new AirflowEffectSystem(this.scene);
      this.weatherPreset = 'track';
      this.effectiveWeather = 'track';
      this._trackBaseEnv = null;
      this._weatherSkyCache = Object.create(null);
      this._camRecoil = new THREE.Vector3();
      this._camLatGSmooth = 0;
      this._lastImpactShake = 0;
      this.speedFxLevel = 'subtle'; // 'off' | 'subtle' | 'strong'
      this._lastPlayerCarSpec = null;
      this._lastAiEntries = null;
      this.camSlopeGrade = 0;
      this.camRoll = 0;
      this.camShiftKick = 0;
      this.lastCamGear = 1;
      this.aeroShakeTime = 0;

      this.racingLineMesh = null;
      this.showRacingLine = true;
      this.cameraMode = 1; // Default: Chase Near (체이스 근거리)

      this.camPos = new THREE.Vector3(0, 4, -10);
      this.camLook = new THREE.Vector3(0, 1, 5);
      this.camYaw = 0;
      this.camHeightY = 2.85;
      this.camDistOff = 0;
      this.camInit = false;
      this.camFocusOffset = new THREE.Vector3();
      this.prevFollowPhys = null;
      this.raycaster = new THREE.Raycaster();
      this.garageYaw = 0.62;
      this.garagePitch = 0.25;
      this.garageDist = 6.35;
      this.garageTargetYaw = 0.62;
      this.garageTargetPitch = 0.25;
      this.garageTargetDist = 6.35;
      this.garageDragging = false;
      this.garageAutoPauseTimer = 0;
      this.overviewZoom = 1.0;
      this.overviewTargetZoom = 1.0;
      this.overviewYawOffset = 0.38;
      this.overviewTargetYawOffset = 0.38;
      this.overviewPitch = 0.62;
      this.overviewTargetPitch = 0.62;
      this.freeCamYawOffset = 0.52;
      this.freeCamPitch = 0.28;
      this.freeCamDist = 6.2;
      this.freeCamTargetYawOffset = 0.52;
      this.freeCamTargetPitch = 0.28;
      this.freeCamTargetDist = 6.2;

      this.garageMode = false;
      this.garageGroup = null;
      this.garageTurntableRing = null;
      this.trackFog = null;

      this.playerCar = null;
      this.ghostCar = null;
      this._ghostStyle = null;
      this.aiCars = [];
      this.remoteCars = new Map();
      this._lastRemoteEntries = [];
      this.currentTrack = null;
      this._tmpTagWorldPos = new THREE.Vector3();
      this._tmpRemoteQueryOut = null;
      this.treeInstMeshes = [];

      window.addEventListener('resize', () => this.onResize());
    }

    computeEffectivePixelRatio() {
      const maxDpr = window.APEX_MOBILE ? 1.85 : 4.0;
      const rawDpr = Math.min(Math.max(Number(window.devicePixelRatio) || 1, 0.5), maxDpr);
      const scale = Math.max(
        0.5,
        Math.min(
          1.0,
          typeof this.resolutionScale === 'number' && isFinite(this.resolutionScale)
            ? this.resolutionScale
            : 1.0
        )
      );
      let effective = Math.round(rawDpr * scale * 100) / 100;
      if (this.lowSpecMode) {
        effective = Math.min(0.95, effective);
      }
      return Math.max(0.5, effective);
    }

    setResolutionScale(scale) {
      const clamped = Math.max(0.5, Math.min(1.0, Number(scale) || 1.0));
      this.resolutionScale = clamped;
      this.onResize();
    }

    getRenderStats() {
      return {
        width: this.canvas ? this.canvas.width : 0,
        height: this.canvas ? this.canvas.height : 0,
        cssWidth: window.innerWidth || 0,
        cssHeight: window.innerHeight || 0,
        pixelRatio: this.renderer && typeof this.renderer.getPixelRatio === 'function' ? this.renderer.getPixelRatio() : 1,
        devicePixelRatio: window.devicePixelRatio || 1,
        resolutionScale: this.resolutionScale,
        lowSpecMode: !!this.lowSpecMode,
        maxAnisotropy: _maxAnisotropy
      };
    }

    getRenderInfo() {
      const r = this.renderer;
      const info = (r && r.info) || {};
      const ren = info.render || {};
      const mem = info.memory || {};
      return {
        calls: ren.calls || 0,
        triangles: ren.triangles || 0,
        geometries: mem.geometries || 0,
        textures: mem.textures || 0,
        programs: info.programs ? info.programs.length : 0,
        pixelRatio: r && typeof r.getPixelRatio === 'function' ? r.getPixelRatio() : 1,
        weatherPreset: this.weatherPreset || 'track'
      };
    }

    _applyRendererSize(cssW, cssH) {
      const w = Math.max(1, Number(cssW) || 1);
      const h = Math.max(1, Number(cssH) || 1);
      const effective = this.computeEffectivePixelRatio();
      const targetW = Math.max(1, Math.round(w * effective));
      const targetH = Math.max(1, Math.round(h * effective));
      this.renderer.setPixelRatio(effective);
      // Compensate for Three.js setSize/setViewport Math.floor(dim * pixelRatio) IEEE-754 underflow (e.g. 720 * 0.7 = 503.99999999999994 -> 503)
      this.renderer.setSize((targetW + 1e-4) / effective, (targetH + 1e-4) / effective, false);
    }

    onResize() {
      const w = Math.max(1, window.innerWidth || 1);
      const h = Math.max(1, window.innerHeight || 1);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this._applyRendererSize(w, h);
    }

    setLowSpecMode(enabled) {
      const next = !!enabled;
      const changed = next !== this.lowSpecMode;
      this.lowSpecMode = next;
      if (this.camera && this.camera.far !== 4200) {
        this.camera.far = 4200;
        this.camera.updateProjectionMatrix();
      }
      if (Array.isArray(this.treeInstMeshes)) {
        for (let i = 0; i < this.treeInstMeshes.length; i++) {
          const item = this.treeInstMeshes[i];
          if (item && item.mesh) {
            item.mesh.count = next ? Math.max(0, Math.floor(item.fullCount * 0.30)) : item.fullCount;
          }
        }
      }
      this.onResize();
      if (this.smoke && this.smoke.setLowSpecMode) this.smoke.setLowSpecMode(next);
      if (this.sparks && this.sparks.setLowSpecMode) this.sparks.setLowSpecMode(next);
      if (this.rain && this.rain.setLowSpecMode) this.rain.setLowSpecMode(next);
      if (this.skidmarks && this.skidmarks.setLowSpecMode) this.skidmarks.setLowSpecMode(next);
      if (this.airflow && this.airflow.setLowSpecMode) this.airflow.setLowSpecMode(next);
      if (changed) {
        if (this._lastPlayerCarSpec) {
          const prevVisible = this.playerCar && this.playerCar.root ? this.playerCar.root.visible : true;
          const prevGhostStyle = this._ghostStyle ? Object.assign({}, this._ghostStyle) : null;
          const prevGhostVis = this.ghostCar && this.ghostCar.root ? this.ghostCar.root.visible : false;
          this.setPlayerCar(
            this._lastPlayerCarSpec.carDef,
            this._lastPlayerCarSpec.colorHex,
            this._lastPlayerCarSpec.allowCustomPaint
          );
          if (this.playerCar && this.playerCar.root) {
            this.playerCar.root.visible = prevVisible;
          }
          if (prevGhostStyle) {
            this.setGhostStyle(prevGhostStyle.carDef, prevGhostStyle.colorHex, prevGhostStyle.labelText);
            if (this.ghostCar && this.ghostCar.root) {
              this.ghostCar.root.visible = prevGhostVis;
              if (this.ghostCar.nameTagSprite) {
                this.ghostCar.nameTagSprite.visible = prevGhostVis && !this.garageMode;
              }
            }
          }
        }
        if (this._lastAiEntries && this._lastAiEntries.length > 0) {
          this.setAICars(this._lastAiEntries);
        }
        if (this.remoteCars && this.remoteCars.size > 0) {
          this._rebuildRemoteCarMeshes();
        }
      }
    }

    setRacingLineVisible(visible) {
      this.showRacingLine = !!visible;
      if (this.racingLineMesh) {
        this.racingLineMesh.visible = this.showRacingLine;
      }
    }

    setCameraMode(idx) {
      const n = Number(idx);
      if (isFinite(n) && n >= 0) {
        this.cameraMode = Math.min(CAMERA_MODES.length - 1, Math.floor(n));
      }
      return CAMERA_MODES[this.cameraMode];
    }

    isFreeCameraMode() {
      return !!(CAMERA_MODES[this.cameraMode] && CAMERA_MODES[this.cameraMode].id === 'free_cam');
    }

    cycleCamera() {
      this.cameraMode = (this.cameraMode + 1) % CAMERA_MODES.length;
      return CAMERA_MODES[this.cameraMode];
    }

    getCameraModeInfo() {
      return CAMERA_MODES[this.cameraMode];
    }

    buildGarageShowroom() {
      if (this.garageGroup) return this.garageGroup;
      const g = new THREE.Group();
      g.visible = false;

      // 1. Polished Dark-Slate Epoxy Floor (22m x 26m)
      const floorTex = createGarageFloorTexture();
      const floorMat = new THREE.MeshStandardMaterial({
        map: floorTex,
        metalness: 0.34,
        roughness: 0.24
      });
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 28), floorMat);
      floor.rotation.x = -Math.PI * 0.5;
      floor.position.y = -0.025;
      g.add(floor);

      // Subtle painted bay guide lines on epoxy floor
      const lineMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28 });
      [-4.6, 4.6].forEach((lx) => {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 12.5), lineMat);
        strip.rotation.x = -Math.PI * 0.5;
        strip.position.set(lx, -0.018, 0);
        g.add(strip);
      });

      // 2. Center Illuminated Showroom Turntable (top surface flush at y = -0.002 so tires sit cleanly!)
      const podiumMat = new THREE.MeshStandardMaterial({
        color: 0x182234,
        metalness: 0.58,
        roughness: 0.22
      });
      const podium = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.68, 0.046, 64), podiumMat);
      podium.position.y = -0.026;
      g.add(podium);

      const trimMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        metalness: 0.78,
        roughness: 0.25
      });
      const outerRim = new THREE.Mesh(new THREE.TorusGeometry(3.46, 0.032, 12, 72), trimMat);
      outerRim.rotation.x = Math.PI * 0.5;
      outerRim.position.y = -0.004;
      g.add(outerRim);

      // Glowing cyan halo LED ring + subtle inner ring
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85
      });
      const haloRing = new THREE.Mesh(new THREE.RingGeometry(3.32, 3.41, 72), haloMat);
      haloRing.rotation.x = -Math.PI * 0.5;
      haloRing.position.y = -0.001;
      g.add(haloRing);
      this.garageTurntableRing = haloRing;

      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(2.58, 2.61, 64),
        new THREE.MeshBasicMaterial({ color: 0x94a3b8, side: THREE.DoubleSide, transparent: true, opacity: 0.24 })
      );
      innerRing.rotation.x = -Math.PI * 0.5;
      innerRing.position.y = -0.001;
      g.add(innerRing);

      // 3. Architectural Dark Walls & Structural Steel Columns (enclosed 20m x 22m x 6.6m showroom)
      const wallMat = new THREE.MeshStandardMaterial({
        color: 0x111723,
        metalness: 0.25,
        roughness: 0.72
      });
      const ribMat = new THREE.MeshStandardMaterial({
        color: 0x1a2335,
        metalness: 0.48,
        roughness: 0.45
      });
      const beamMat = new THREE.MeshStandardMaterial({
        color: 0x0b101a,
        metalness: 0.62,
        roughness: 0.36
      });

      const backWall = new THREE.Mesh(new THREE.PlaneGeometry(22, 7.2), wallMat);
      backWall.position.set(0, 3.55, -10.2);
      g.add(backWall);

      const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(22, 7.2), wallMat);
      frontWall.rotation.y = Math.PI;
      frontWall.position.set(0, 3.55, 11.4);
      g.add(frontWall);

      const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(22, 7.2), wallMat);
      leftWall.rotation.y = Math.PI * 0.5;
      leftWall.position.set(-9.8, 3.55, 0.6);
      g.add(leftWall);

      const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(22, 7.2), wallMat);
      rightWall.rotation.y = -Math.PI * 0.5;
      rightWall.position.set(9.8, 3.55, 0.6);
      g.add(rightWall);

      const ceiling = new THREE.Mesh(
        new THREE.PlaneGeometry(22, 22),
        new THREE.MeshStandardMaterial({ color: 0x090d16, metalness: 0.3, roughness: 0.85 })
      );
      ceiling.rotation.x = Math.PI * 0.5;
      ceiling.position.set(0, 6.7, 0.6);
      g.add(ceiling);

      // Steel pillars & glowing vertical accent LED strips along side walls
      const ledCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const ledRedMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
      const ledWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

      [-6.5, -1.8, 3.0, 7.6].forEach((zPos, idx) => {
        [-9.55, 9.55].forEach((xPos) => {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.8, 0.42), beamMat);
          col.position.set(xPos, 3.35, zPos);
          g.add(col);
          // Slim vertical LED sconce on inner pillar face
          const led = new THREE.Mesh(
            new THREE.BoxGeometry(0.05, 4.2, 0.08),
            idx % 2 === 0 ? ledCyanMat : ledRedMat
          );
          led.position.set(xPos + (xPos < 0 ? 0.23 : -0.23), 2.7, zPos);
          g.add(led);
        });
      });

      // Back Feature Wall: Backlit APEX CIRCUIT Garage Banner + Decorative Slats
      const bannerTex = createGarageLogoBannerTexture();
      const bannerMat = new THREE.MeshBasicMaterial({ map: bannerTex });
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 2.85), bannerMat);
      banner.position.set(0, 3.15, -10.02);
      g.add(banner);

      // Acoustic vertical rib slats flanking the back banner
      for (let sx = -8.6; sx <= 8.6; sx += 0.62) {
        if (Math.abs(sx) < 4.15) continue;
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.2, 0.16), ribMat);
        slat.position.set(sx, 3.1, -10.06);
        g.add(slat);
      }

      // Horizontal glowing baseboard accent strip along back wall
      const baseStrip = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.06, 0.06), ledCyanMat);
      baseStrip.position.set(0, 0.18, -10.05);
      g.add(baseStrip);

      // 4. Left Pit-Bay Props: Motorsport Red Rolling Tool Chest + Steel Spare Tire Rack
      const redCabinetMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.42, roughness: 0.32 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 });
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.25, 2.5), redCabinetMat);
      cabinet.position.set(-8.65, 0.62, -2.6);
      g.add(cabinet);
      const cabTop = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.08, 2.56), beamMat);
      cabTop.position.set(-8.65, 1.28, -2.6);
      g.add(cabTop);
      for (let d = 0; d < 4; d++) {
        const pull = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 2.1), chromeMat);
        pull.position.set(-8.21, 0.28 + d * 0.25, -2.6);
        g.add(pull);
      }

      // Spare Racing Slick Tire Rack on left wall
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x111318, metalness: 0.08, roughness: 0.85 });
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.25 });
      const rackFrame = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.1, 2.8), beamMat);
      rackFrame.position.set(-9.1, 1.05, 2.2);
      g.add(rackFrame);
      for (let ti = 0; ti < 4; ti++) {
        const tMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.28, 20), tireMat);
        tMesh.rotation.x = Math.PI * 0.5;
        tMesh.position.set(-8.75, 1.55, 1.25 + ti * 0.62);
        g.add(tMesh);
        const rMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.29, 16), wheelMat);
        rMesh.rotation.x = Math.PI * 0.5;
        rMesh.position.set(-8.75, 1.55, 1.25 + ti * 0.62);
        g.add(rMesh);
      }

      // 5. Right Bay Props: Roll-Up Industrial Garage Door + Illuminated Dyno Telemetry Monitor
      const shutterMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.38 });
      for (let ry = 0; ry < 9; ry++) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 6.2), shutterMat);
        panel.position.set(9.62, 0.28 + ry * 0.46, 3.2);
        g.add(panel);
      }
      // Clerestory twilight glass glow above shutter
      const skylight = new THREE.Mesh(
        new THREE.PlaneGeometry(6.2, 0.9),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28 })
      );
      skylight.rotation.y = -Math.PI * 0.5;
      skylight.position.set(9.65, 5.1, 3.2);
      g.add(skylight);

      // Wall-mounted Dyno Telemetry Display
      const monTex = createGarageWallMonitorTexture();
      const monFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.95, 3.1), beamMat);
      monFrame.position.set(9.58, 2.45, -4.2);
      g.add(monFrame);
      const monScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.94, 1.82), new THREE.MeshBasicMaterial({ map: monTex }));
      monScreen.rotation.y = -Math.PI * 0.5;
      monScreen.position.set(9.51, 2.45, -4.2);
      g.add(monScreen);

      // 6. Signature Overhead LED Hexagonal + Linear Detailing Softbox Ceiling Rig
      const rigY = 5.45;
      // Overhead steel truss crossbars
      [-4.2, 0, 4.2].forEach((tz) => {
        const truss = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.14, 0.14), beamMat);
        truss.position.set(0, rigY + 0.35, tz);
        g.add(truss);
      });
      // Center illuminated hexagon LED detailing frame right above car
      const hexR = 2.65;
      for (let i = 0; i < 6; i++) {
        const a1 = (i / 6) * Math.PI * 2;
        const a2 = ((i + 1) / 6) * Math.PI * 2;
        const x1 = Math.cos(a1) * hexR, z1 = Math.sin(a1) * hexR;
        const x2 = Math.cos(a2) * hexR, z2 = Math.sin(a2) * hexR;
        const len = Math.hypot(x2 - x1, z2 - z1);
        const seg = new THREE.Mesh(new THREE.BoxGeometry(len + 0.12, 0.08, 0.16), ledWhiteMat);
        seg.position.set((x1 + x2) * 0.5, rigY, (z1 + z2) * 0.5);
        seg.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
        g.add(seg);
      }
      // Dual parallel side softbox light rails
      [-4.4, 4.4].forEach((lx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 8.8), ledWhiteMat);
        rail.position.set(lx, rigY - 0.12, 0);
        g.add(rail);
      });

      // 7. Dedicated 3-Point Showroom Lighting (scoped inside garageGroup)
      const gHemi = new THREE.HemisphereLight(0xe6f2ff, 0x162033, 1.05);
      g.add(gHemi);

      const gKey = new THREE.DirectionalLight(0xfffaf2, 1.55);
      gKey.position.set(5.5, 8.5, 6.5);
      g.add(gKey);

      const gRim = new THREE.DirectionalLight(0x60c5ff, 0.95);
      gRim.position.set(-7.0, 5.2, -6.5);
      g.add(gRim);

      const gOverhead = new THREE.PointLight(0xffffff, 0.72, 18);
      gOverhead.position.set(0, 4.8, 0);
      g.add(gOverhead);

      const gBackGlow = new THREE.PointLight(0xf97316, 0.55, 16);
      gBackGlow.position.set(0, 2.8, -8.2);
      g.add(gBackGlow);

      this.garageGroup = g;
      this.scene.add(g);
      return g;
    }

    setGarageMode(enabled, anchorPhys) {
      this.garageMode = !!enabled;
      const g = this.buildGarageShowroom();
      if (this.garageMode) {
        if (this.airflow) this.airflow.clear();
        if (this.skidmarks) {
          this.skidmarks.clear();
          this.skidmarks.mesh.visible = false;
        }
        if (this.smoke) this.smoke.clear();
        if (this.playerCar && this.playerCar.bodyMat) {
          this.playerCar._colGhostVisual = false;
          this.playerCar.bodyMat.transparent = false;
          this.playerCar.bodyMat.opacity = 1.0;
          this.playerCar.bodyMat.needsUpdate = true;
        }
        this.worldGroup.visible = false;
        g.visible = true;
        if (anchorPhys) {
          g.position.set(anchorPhys.x || 0, anchorPhys.y || 0, anchorPhys.z || 0);
          g.rotation.y = anchorPhys.heading || 0;
        }
        if (!this._garageBgColor) this._garageBgColor = new THREE.Color(0x090d16);
        if (!this._garageFog) this._garageFog = new THREE.FogExp2(0x090d16, 0.022);
        this.scene.background = this._garageBgColor;
        this.scene.fog = this._garageFog;
        this.renderer.toneMappingExposure = 1.15;
        if (this.rain && this.rain.mesh) this.rain.mesh.visible = false;
        if (this.playerCar) this._applyWeatherToCar(this.playerCar, true);
      } else {
        g.visible = false;
        this.worldGroup.visible = true;
        if (this.skidmarks) this.skidmarks.mesh.visible = true;
        this.scene.background = null;
        if (this.trackFog) {
          this.scene.fog = this.trackFog;
        }
        this.renderer.toneMappingExposure = 1.06;
        if (this._trackBaseEnv) {
          this._applyWeatherVisuals();
        } else {
          this._applyWeatherToAllCars();
        }
      }
    }

    _createZoneSignTexture(title, sub, accentHex) {
      const cv = document.createElement('canvas');
      cv.width = 512;
      cv.height = 192;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 512, 192);
      ctx.fillStyle = accentHex || '#38bdf8';
      ctx.fillRect(0, 0, 512, 18);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, 500, 180);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 44px "Segoe UI", sans-serif';
      ctx.fillText(title, 256, 86);
      ctx.fillStyle = accentHex || '#93c5fd';
      ctx.font = '700 24px "JetBrains Mono", monospace';
      ctx.fillText(sub, 256, 142);
      const tex = new THREE.CanvasTexture(cv);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }

    buildProvingGroundWorld(track) {
      const halfA = track.arenaHalfSize || 176;
      const size = halfA * 2;
      const sampleSurf = track.sampleArenaSurface;
      const segs = 210; // ~1.68m vertex resolution -> silky-smooth hills, speed bumps & washboard ripples!

      // 1. Sculpted 360x360m Proving Ground Surface Mesh (1:1 analytical match with physics)
      const planeGeo = new THREE.PlaneGeometry(size, size, segs, segs);
      planeGeo.rotateX(-Math.PI * 0.5);
      const posAttr = planeGeo.attributes.position;
      const colArr = new Float32Array(posAttr.count * 3);
      const bumpZs = track.speedBumpZs || [-110, -84, -58, -32, -6, 20];

      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        const surf = sampleSurf ? sampleSurf(vx, vz) : { y: 0, surface: 'asphalt', bump: 0 };
        posAttr.setY(i, surf.y);

        // Clean zone color-coding over asphalt texture
        let r = 0.66, g = 0.69, b = 0.74; // clean proving-ground concrete/asphalt pad
        if (vx >= -22 && vx <= 22 && vz >= -158 && vz <= 158) {
          // Central high-speed runway (darker fresh tarmac)
          r = 0.44; g = 0.48; b = 0.54;
        } else if (vx >= 52 && vx <= 154 && vz >= -162 && vz <= -124) {
          // SE Off-road dirt/gravel pit
          r = 0.86; g = 0.64; b = 0.40;
        } else if (vx >= 32 && vx <= 92 && vz >= -124 && vz <= 44) {
          // Moderate hill (subtle emerald-tinted test tarmac matching C2 flanks)
          r = 0.46; g = 0.58; b = 0.54;
        } else if (vx >= 100 && vx <= 168 && vz >= -114 && vz <= 34) {
          // Steep hill (deeper slate-teal test tarmac matching C2 flanks)
          r = 0.40; g = 0.54; b = 0.56;
        } else if (vx >= -148 && vx <= -104 && vz >= -128 && vz <= 38) {
          // Washboard continuous bump lane (warm amber highlight on crests)
          const wCrest = Math.min(1, surf.y / 0.12);
          r = 0.56 + wCrest * 0.34;
          g = 0.50 + wCrest * 0.12;
          b = 0.46 - wCrest * 0.14;
        } else if (vx >= -82 && vx <= -46 && vz >= -124 && vz <= 36) {
          // Speed-bump lane (dark lane + bright yellow/black stripes on bump crests!)
          r = 0.46; g = 0.49; b = 0.54;
          for (let bi = 0; bi < bumpZs.length; bi++) {
            if (Math.abs(vz - bumpZs[bi]) < 2.0) {
              const stripe = Math.floor((vx + 200) / 3.2) % 2 === 0;
              r = stripe ? 0.98 : 0.14;
              g = stripe ? 0.82 : 0.14;
              b = stripe ? 0.12 : 0.16;
              break;
            }
          }
        } else if (Math.hypot(vx - -96, vz - 112) <= 47) {
          // NW Drift Skidpad circular concrete zone
          r = 0.54; g = 0.53; b = 0.64;
        } else if (vx >= 48 && vx <= 148 && vz >= 64 && vz <= 152) {
          // NE Slalom & Moose Test pad
          r = 0.52; g = 0.55; b = 0.62;
        }

        colArr[i * 3] = r;
        colArr[i * 3 + 1] = g;
        colArr[i * 3 + 2] = b;
      }
      planeGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
      planeGeo.computeVertexNormals();

      const pgAsphalt = this.textures.asphalt.clone();
      pgAsphalt.needsUpdate = true;
      pgAsphalt.repeat.set(36, 36);
      const pgMat = new THREE.MeshStandardMaterial({
        map: pgAsphalt,
        vertexColors: true,
        roughness: 0.88,
        metalness: 0.04
      });
      if (this._trackBaseEnv && Array.isArray(this._trackBaseEnv.roadMaterials)) {
        this._trackBaseEnv.roadMaterials.push({
          mat: pgMat,
          baseColor: pgMat.color.clone(),
          baseRoughness: pgMat.roughness,
          baseMetalness: pgMat.metalness,
          baseEnvMapIntensity: pgMat.envMapIntensity !== undefined ? pgMat.envMapIntensity : 1.0
        });
      }
      const arenaMesh = new THREE.Mesh(planeGeo, pgMat);
      this.worldGroup.add(arenaMesh);

      // 2. Crisp Painted Surface Markings (Runway lines, Skidpad rings, Braking markers)
      const whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.84 });
      const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.90 });
      const addFlatLine = (x, z, w, l, mat, yOff) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat);
        m.rotation.x = -Math.PI * 0.5;
        m.position.set(x, (yOff || 0.03), z);
        this.worldGroup.add(m);
      };

      // Central Runway lane borders & dashed centerline (instanced dashes)
      addFlatLine(-21.5, 0, 0.45, 316, whiteLineMat);
      addFlatLine(21.5, 0, 0.45, 316, whiteLineMat);
      const dashZs = [];
      for (let dz = -150; dz <= 150; dz += 14) dashZs.push(dz);
      if (dashZs.length > 0) {
        const dashGeo = new THREE.PlaneGeometry(0.35, 6.5);
        dashGeo.rotateX(-Math.PI * 0.5);
        const dashInst = new THREE.InstancedMesh(dashGeo, yellowLineMat, dashZs.length);
        const dObj = new THREE.Object3D();
        dashZs.forEach((dz, i) => {
          dObj.position.set(0, 0.03, dz);
          dObj.updateMatrix();
          dashInst.setMatrixAt(i, dObj.matrix);
        });
        this.worldGroup.add(dashInst);
      }
      // Start / Launch line on runway
      addFlatLine(0, -124, 42, 1.4, whiteLineMat, 0.035);
      // 100m & 200m distance stripes on runway
      addFlatLine(0, -24, 42, 0.7, yellowLineMat, 0.035);
      addFlatLine(0, 76, 42, 0.7, yellowLineMat, 0.035);

      // Drift Skidpad concentric painted rings (R = 24m & R = 44m)
      [22, 44].forEach((rad) => {
        const ring = new THREE.Mesh(new THREE.RingGeometry(rad - 0.35, rad + 0.35, 64), whiteLineMat);
        ring.rotation.x = -Math.PI * 0.5;
        ring.position.set(-96, 0.035, 112);
        this.worldGroup.add(ring);
      });
      // Center donut pylon on Skidpad
      const donutPylon = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.3, 0.7, 20),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 })
      );
      donutPylon.position.set(-96, 0.35, 112);
      this.worldGroup.add(donutPylon);

      // 3. Bright Orange Traffic Cones for Slalom & Moose-Test Zone (instanced)
      const coneGeo = new THREE.ConeGeometry(0.32, 0.85, 10);
      const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
      const baseGeo = new THREE.BoxGeometry(0.68, 0.08, 0.68);
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
      const conePts = [];
      const addCone = (cx, cz) => {
        const sy = sampleSurf ? sampleSurf(cx, cz).y : 0;
        conePts.push({ x: cx, y: sy, z: cz });
      };
      // Straight slalom row (X = 76, every 15m)
      for (let sz = 74; sz <= 144; sz += 14) addCone(76, sz);
      // Offset double-lane-change (Moose Test) gate cones (X = 114..130)
      for (let sz = 74; sz <= 144; sz += 12) {
        const laneShift = (sz >= 96 && sz <= 122) ? 10 : 0;
        addCone(110 + laneShift, sz);
        addCone(118 + laneShift, sz);
      }
      // Speed bump roadside warning bollards
      for (let i = 0; i < bumpZs.length; i++) {
        addCone(-82.5, bumpZs[i]);
        addCone(-45.5, bumpZs[i]);
      }
      if (conePts.length > 0) {
        const conesInst = new THREE.InstancedMesh(coneGeo, coneMat, conePts.length);
        const basesInst = new THREE.InstancedMesh(baseGeo, baseMat, conePts.length);
        const cObj = new THREE.Object3D();
        conePts.forEach((cp, i) => {
          cObj.position.set(cp.x, cp.y + 0.46, cp.z);
          cObj.updateMatrix();
          conesInst.setMatrixAt(i, cObj.matrix);
          cObj.position.set(cp.x, cp.y + 0.04, cp.z);
          cObj.updateMatrix();
          basesInst.setMatrixAt(i, cObj.matrix);
        });
        this.worldGroup.add(conesInst, basesInst);
      }

      // 4. Elevated Zone Signboards so player sees every facility from across the arena
      const postMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.35 });
      const addSign = (sx, sz, title, sub, hex, rotY) => {
        const sy = sampleSurf ? sampleSurf(sx, sz).y : 0;
        const grp = new THREE.Group();
        grp.position.set(sx, sy, sz);
        grp.rotation.y = rotY || 0;
        const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.4, 8), postMat);
        pL.position.set(-2.6, 2.2, 0);
        const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.4, 8), postMat);
        pR.position.set(2.6, 2.2, 0);
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(6.4, 2.3, 0.18),
          new THREE.MeshBasicMaterial({ map: this._createZoneSignTexture(title, sub, hex) })
        );
        board.position.set(0, 4.0, 0);
        grp.add(pL, pR, board);
        this.worldGroup.add(grp);
      };
      addSign(-64, -128, '과속방지턱 6연속', 'SPEED BUMP ZONE', '#facc15', Math.PI);
      addSign(-126, -134, '연속 범프 14연속', 'WASHBOARD SUSPENSION', '#fb923c', Math.PI);
      addSign(66, -124, '완만 언덕 (10%)', 'UPHILL & DOWNHILL 7.6m', '#4ade80', Math.PI);
      addSign(126, -116, '급경사 언덕 (16%)', 'STEEP GRADE 11.8m', '#22c55e', Math.PI);
      addSign(-96, 60, '드리프트 원선회', 'SKIDPAD R=44m', '#a78bfa', Math.PI);
      addSign(98, 60, '슬라럼 · 회피기동', 'SLALOM & MOOSE TEST', '#f472b6', Math.PI);
      addSign(103, -122, '오프로드 비포장', 'GRAVEL / LOW GRIP', '#f59e0b', Math.PI);

      // 5. 360-Degree Square Perimeter Safety Walls (matching +/- halfA physics walls)
      const wallH = 1.20;
      const wallThick = 1.2;
      const wallSpan = size + wallThick * 2;
      const wallTiles = Math.max(1, Math.round(wallSpan / 7));
      const isNightArena = this.effectiveWeather === 'night' || track.theme === 'night';
      const baseFaceEm = isNightArena ? 0.34 : 0.10;
      const baseTopEm = isNightArena ? 0.38 : 0.12;

      const pgWallTex = this.textures.barrier.clone();
      pgWallTex.needsUpdate = true;
      pgWallTex.repeat.set(wallTiles, 1);
      pgWallTex._sharedCache = false;
      const pgTopTex = this.textures.barrierTop.clone();
      pgTopTex.needsUpdate = true;
      pgTopTex.repeat.set(wallTiles, 1);
      pgTopTex._sharedCache = false;
      const pgTopTexZ = this.textures.barrierTop.clone();
      pgTopTexZ.needsUpdate = true;
      pgTopTexZ.repeat.set(1, wallTiles);
      pgTopTexZ.rotation = Math.PI * 0.5;
      pgTopTexZ.center.set(0.5, 0.5);
      pgTopTexZ._sharedCache = false;

      const pgEndMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.25 });
      const pgFaceMat = new THREE.MeshStandardMaterial({
        map: pgWallTex,
        emissiveMap: pgWallTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: baseFaceEm,
        roughness: 0.44,
        metalness: 0.18
      });
      const pgTopMatX = new THREE.MeshStandardMaterial({
        map: pgTopTex,
        emissiveMap: pgTopTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: baseTopEm,
        roughness: 0.38,
        metalness: 0.22
      });
      const pgTopMatZ = new THREE.MeshStandardMaterial({
        map: pgTopTexZ,
        emissiveMap: pgTopTexZ,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: baseTopEm,
        roughness: 0.38,
        metalness: 0.22
      });
      if (this._trackBaseEnv && Array.isArray(this._trackBaseEnv.barrierMaterials)) {
        this._trackBaseEnv.barrierMaterials.push(
          { mat: pgFaceMat, baseEmissiveIntensity: baseFaceEm, nightEmissiveIntensity: 0.34 },
          { mat: pgTopMatX, baseEmissiveIntensity: baseTopEm, nightEmissiveIntensity: 0.38 },
          { mat: pgTopMatZ, baseEmissiveIntensity: baseTopEm, nightEmissiveIntensity: 0.38 }
        );
      }

      [
        { x: 0, z: halfA + wallThick * 0.5, w: wallSpan, d: wallThick, alongX: true },
        { x: 0, z: -halfA - wallThick * 0.5, w: wallSpan, d: wallThick, alongX: true },
        { x: halfA + wallThick * 0.5, z: 0, w: wallThick, d: wallSpan, alongX: false },
        { x: -halfA - wallThick * 0.5, z: 0, w: wallThick, d: wallSpan, alongX: false }
      ].forEach((ws) => {
        // BoxGeometry face order: [+X, -X, +Y, -Y, +Z, -Z]
        const mats = ws.alongX
          ? [pgEndMat, pgEndMat, pgTopMatX, pgEndMat, pgFaceMat, pgFaceMat]
          : [pgFaceMat, pgFaceMat, pgTopMatZ, pgEndMat, pgEndMat, pgEndMat];
        const m = new THREE.Mesh(new THREE.BoxGeometry(ws.w, wallH, ws.d), mats);
        m.position.set(ws.x, wallH * 0.5, ws.z);
        this.worldGroup.add(m);
      });

      // Decorative perimeter light towers at corners
      [[-halfA + 4, -halfA + 4], [halfA - 4, -halfA + 4], [-halfA + 4, halfA - 4], [halfA - 4, halfA - 4]].forEach(([tx, tz]) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 22, 10), postMat);
        pole.position.set(tx, 11, tz);
        const head = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.2, 1.4), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
        head.position.set(tx, 22.2, tz);
        this.worldGroup.add(pole, head);
      });

      this.racingLineMesh = null;
    }

    _normalizeWeatherPreset(preset) {
      if (
        preset === 'track' ||
        preset === 'clear' ||
        preset === 'sunset' ||
        preset === 'night' ||
        preset === 'rain'
      ) {
        return preset;
      }
      return 'track';
    }

    _getWeatherSkyTexture(skyKey) {
      if (!this._weatherSkyCache) this._weatherSkyCache = Object.create(null);
      if (this._weatherSkyCache[skyKey]) return this._weatherSkyCache[skyKey];
      const tex = createSkyCanvasTexture(skyKey);
      tex._sharedCache = true;
      this._weatherSkyCache[skyKey] = tex;
      return tex;
    }

    _applyWeatherToCar(meshObj, forceBase) {
      if (!meshObj) return;
      const eff = forceBase ? 'track' : (this.effectiveWeather || this.weatherPreset || 'track');
      const isNight = eff === 'night';
      const isRain = eff === 'rain';
      const hlMult = isNight ? 2.15 : isRain ? 1.55 : 1.0;

      if (Array.isArray(meshObj.headLightMats)) {
        for (let i = 0; i < meshObj.headLightMats.length; i++) {
          const entry = meshObj.headLightMats[i];
          if (entry && entry.mat) {
            entry.mat.emissiveIntensity = entry.baseIntensity * hlMult;
          }
        }
      }
      if (meshObj.headlightBeam) {
        const showBeam = !forceBase && (isNight || isRain);
        meshObj.headlightBeam.visible = showBeam;
        if (meshObj.headlightBeam.material) {
          meshObj.headlightBeam.material.opacity = isNight ? 0.24 : isRain ? 0.14 : 0.0;
        }
      }
    }

    _applyWeatherToAllCars() {
      const inGar = !!this.garageMode;
      if (this.playerCar) this._applyWeatherToCar(this.playerCar, inGar);
      if (this.aiCars) {
        for (let i = 0; i < this.aiCars.length; i++) {
          this._applyWeatherToCar(this.aiCars[i], inGar);
        }
      }
      if (this.remoteCars && this.remoteCars.size > 0) {
        this.remoteCars.forEach((rec) => {
          if (rec && rec.mesh) this._applyWeatherToCar(rec.mesh, inGar);
        });
      }
    }

    _applyWeatherVisuals() {
      const preset = this._normalizeWeatherPreset(this.weatherPreset);
      this.weatherPreset = preset;
      this.effectiveWeather = preset;

      if (this.smoke && typeof this.smoke.setWeatherPreset === 'function') {
        this.smoke.setWeatherPreset(preset);
      }

      const env = this._trackBaseEnv;
      if (env) {
        const isTrack = preset === 'track';
        const isClear = preset === 'clear';
        const isSunset = preset === 'sunset';
        const isNight = preset === 'night';
        const isRain = preset === 'rain';

        if (env.sky && env.sky.material) {
          const targetMap = isTrack ? env.baseSkyTex : this._getWeatherSkyTexture(preset);
          if (env.sky.material.map !== targetMap) {
            env.sky.material.map = targetMap;
            env.sky.material.needsUpdate = true;
          }
        }

        if (env.hemi) {
          if (isTrack) {
            env.hemi.color.copy(env.baseHemiSky);
            env.hemi.groundColor.copy(env.baseHemiGround);
            env.hemi.intensity = env.baseHemiIntensity;
          } else if (isClear) {
            env.hemi.color.setHex(0xe0f2fe);
            env.hemi.groundColor.setHex(0x4b5c42);
            env.hemi.intensity = 1.05;
          } else if (isSunset) {
            env.hemi.color.setHex(0xffc8a2);
            env.hemi.groundColor.setHex(0x3b2a30);
            env.hemi.intensity = 0.90;
          } else if (isNight) {
            env.hemi.color.setHex(0x5b7bb5);
            env.hemi.groundColor.setHex(0x162033);
            env.hemi.intensity = 0.86;
          } else if (isRain) {
            env.hemi.color.setHex(0x7c93ab);
            env.hemi.groundColor.setHex(0x232d38);
            env.hemi.intensity = 0.80;
          }
        }

        if (env.sun) {
          if (isTrack) {
            env.sun.color.copy(env.baseSunColor);
            env.sun.intensity = env.baseSunIntensity;
            this.sunOffset.copy(env.baseSunOffset);
          } else if (isClear) {
            env.sun.color.setHex(0xfffaf0);
            env.sun.intensity = 1.85;
            this.sunOffset.set(160, 210, 110);
          } else if (isSunset) {
            env.sun.color.setHex(0xff9d5c);
            env.sun.intensity = 1.95;
            this.sunOffset.set(-210, 72, 130);
          } else if (isNight) {
            env.sun.color.setHex(0x9ec5ff);
            env.sun.intensity = 1.15;
            this.sunOffset.set(120, 165, 110);
          } else if (isRain) {
            env.sun.color.setHex(0xa8bdd2);
            env.sun.intensity = 0.74;
            this.sunOffset.set(80, 180, 90);
          }
          env.sun.position.copy(this.sunOffset);
        }

        if (this.trackFog) {
          if (isTrack) {
            this.trackFog.color.copy(env.baseFogColor);
            this.trackFog.density = env.baseFogDensity;
          } else if (isClear) {
            this.trackFog.color.setHex(0xd4e8fc);
            this.trackFog.density = 0.00048;
          } else if (isSunset) {
            this.trackFog.color.setHex(0xc46b5c);
            this.trackFog.density = 0.00125;
          } else if (isNight) {
            this.trackFog.color.setHex(0x080f1e);
            this.trackFog.density = 0.00058;
          } else if (isRain) {
            this.trackFog.color.setHex(0x4c5d70);
            this.trackFog.density = 0.00165;
          }
        }

        if (!this.garageMode) {
          if (this.trackFog) this.scene.fog = this.trackFog;
          this.scene.background = null;
          this.renderer.toneMappingExposure = isClear
            ? 1.10
            : isSunset
              ? 1.08
              : isNight
                ? 1.14
                : isRain
                  ? 0.96
                  : env.baseExposure;
        }

        if (Array.isArray(env.roadMaterials)) {
          for (let i = 0; i < env.roadMaterials.length; i++) {
            const rm = env.roadMaterials[i];
            if (!rm || !rm.mat) continue;
            if (isRain) {
              rm.mat.color.copy(rm.baseColor).multiplyScalar(0.56);
              rm.mat.roughness = Math.min(rm.baseRoughness, 0.58);
              rm.mat.metalness = Math.min(Math.max(rm.baseMetalness, 0.06), 0.08);
              rm.mat.envMapIntensity = 0.60;
            } else {
              rm.mat.color.copy(rm.baseColor);
              rm.mat.roughness = rm.baseRoughness;
              rm.mat.metalness = rm.baseMetalness;
              rm.mat.envMapIntensity = rm.baseEnvMapIntensity;
            }
          }
        }

        if (Array.isArray(env.barrierMaterials)) {
          for (let i = 0; i < env.barrierMaterials.length; i++) {
            const bm = env.barrierMaterials[i];
            if (!bm || !bm.mat) continue;
            bm.mat.emissiveIntensity = isTrack
              ? bm.baseEmissiveIntensity
              : isNight
                ? bm.nightEmissiveIntensity
                : isRain
                  ? 0.18
                  : isSunset
                    ? 0.15
                    : 0.10;
          }
        }
      }

      if (this.rain && this.rain.mesh && (this.garageMode || preset !== 'rain')) {
        this.rain.mesh.visible = false;
      }

      this._applyWeatherToAllCars();
    }

    setWeatherPreset(preset) {
      this.weatherPreset = this._normalizeWeatherPreset(preset);
      this.effectiveWeather = this.weatherPreset;
      if (this.currentTrack || this._trackBaseEnv) {
        this._applyWeatherVisuals();
      } else {
        if (this.smoke && typeof this.smoke.setWeatherPreset === 'function') {
          this.smoke.setWeatherPreset(this.weatherPreset);
        }
        this._applyWeatherToAllCars();
      }
      return this.weatherPreset;
    }

    emitSparks(x, y, z, vx, vy, vz, intensity) {
      if (!this.sparks || this.garageMode) return;
      let floorY = y - 0.45;
      const tr = this.currentTrack;
      if (tr && tr.isOpenArena && typeof tr.sampleHeight === 'function') {
        const sy = tr.sampleHeight(x, z);
        if (typeof sy === 'number' && isFinite(sy)) floorY = sy + 0.04;
      }
      this.sparks.emit(x, y, z, vx, vy, vz, intensity, floorY);
    }

    loadTrack(track, weatherPreset) {
      this.currentTrack = track || null;
      if (weatherPreset !== undefined) {
        this.weatherPreset = this._normalizeWeatherPreset(weatherPreset);
      } else {
        this.weatherPreset = this._normalizeWeatherPreset(this.weatherPreset || 'track');
      }
      this.effectiveWeather = this.weatherPreset;
      if (this.remoteCars && this.remoteCars.size > 0) {
        this.remoteCars.forEach((rec) => {
          rec.hintIndex = undefined;
        });
      }
      this.camInit = false;
      this.camFocusOffset.set(0, 0, 0);
      this._camRecoil.set(0, 0, 0);
      this._camLatGSmooth = 0;
      this._lastImpactShake = 0;
      this.prevFollowPhys = null;
      this.overviewZoom = 1.0;
      this.overviewTargetZoom = 1.0;
      this.overviewYawOffset = 0.38;
      this.overviewTargetYawOffset = 0.38;
      this.overviewPitch = 0.62;
      this.overviewTargetPitch = 0.62;

      // Restore base sky texture before disposing old track so shared cached weather skies stay alive
      if (this._trackBaseEnv && this._trackBaseEnv.sky && this._trackBaseEnv.sky.material && this._trackBaseEnv.baseSkyTex) {
        this._trackBaseEnv.sky.material.map = this._trackBaseEnv.baseSkyTex;
      }
      this._trackBaseEnv = null;

      // Clear previous world objects
      while (this.worldGroup.children.length > 0) {
        const child = this.worldGroup.children[0];
        this.worldGroup.remove(child);
        disposeObject3D(child);
      }
      this.treeInstMeshes = [];
      this.skidmarks.clear();
      this.smoke.clear();
      if (this.sparks) this.sparks.clear();
      if (this.airflow) this.airflow.clear();

      const isSunset = track.theme === 'sunset';
      const isNight = track.theme === 'night';
      const isCity = track.theme === 'city_day';
      const isCoastal = track.theme === 'coastal';
      const isAlpine = track.theme === 'alpine_rally';
      const cx = (track.bounds.minX + track.bounds.maxX) * 0.5;
      const cz = (track.bounds.minZ + track.bounds.maxZ) * 0.5;
      const trackSpan = Math.max(
        track.bounds.maxX - track.bounds.minX,
        track.bounds.maxZ - track.bounds.minZ
      );

      this.trackFog = new THREE.FogExp2(
        isNight ? 0x080f1e : isSunset ? 0xc06c5c : isCoastal ? 0xd8f0fc : (isCity || isAlpine) ? 0xdbeafe : 0xc7def5,
        isNight ? 0.00042 : isSunset ? 0.0014 : isCoastal ? 0.00058 : isAlpine ? 0.00072 : isCity ? 0.00065 : 0.00095
      );
      this.scene.fog = this.garageMode ? new THREE.FogExp2(0x090d16, 0.022) : this.trackFog;
      if (this.garageMode) {
        this.worldGroup.visible = false;
      }

      // Sky & Lighting
      const skyRadius = Math.max(1400, trackSpan * 1.15);
      const sky = createSkyDome(track.theme, skyRadius);
      sky.position.set(cx, 0, cz);
      this.worldGroup.add(sky);

      const hemi = new THREE.HemisphereLight(
        isNight ? 0x4c6b9e : isSunset ? 0xffcba4 : 0xdbeafe,
        isNight ? 0x0f172a : isSunset ? 0x3b2f2f : 0x3f4e37,
        isNight ? 0.72 : isSunset ? 0.85 : 0.95
      );
      this.worldGroup.add(hemi);

      const sun = new THREE.DirectionalLight(
        isNight ? 0x9ec5ff : isSunset ? 0xffb36b : 0xfff8eb,
        isNight ? 0.98 : isSunset ? 1.75 : 1.55
      );
      Object.keys(this.textures || {}).forEach((tk) => { if (this.textures[tk]) this.textures[tk]._sharedCache = true; });
      this.sunOffset = new THREE.Vector3(
        isSunset ? -180 : 140,
        isNight ? 160 : isSunset ? 95 : 190,
        isSunset ? 130 : 120
      );
      sun.position.copy(this.sunOffset);
      sun.castShadow = false;
      this.sunLight = sun;
      this.worldGroup.add(sun);
      this.worldGroup.add(sun.target);

      this._trackBaseEnv = {
        sky,
        baseSkyTex: sky.material ? sky.material.map : null,
        hemi,
        baseHemiSky: hemi.color.clone(),
        baseHemiGround: hemi.groundColor.clone(),
        baseHemiIntensity: hemi.intensity,
        sun,
        baseSunColor: sun.color.clone(),
        baseSunIntensity: sun.intensity,
        baseSunOffset: this.sunOffset.clone(),
        baseFogColor: this.trackFog.color.clone(),
        baseFogDensity: this.trackFog.density,
        baseExposure: 1.06,
        roadMaterials: [],
        barrierMaterials: []
      };

      // Ground plane (dynamically sized to comfortably surround long circuits)
      const groundSize = Math.max(3400, trackSpan * 2.2);
      const groundTex = createGroundTexture(track.theme);
      groundTex.repeat.set(Math.round(groundSize / 38), Math.round(groundSize / 38));
      const groundMat = new THREE.MeshStandardMaterial({
        map: groundTex,
        roughness: 0.96,
        metalness: 0.0
      });
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(groundSize, groundSize), groundMat);
      ground.rotation.x = -Math.PI * 0.5;
      ground.position.set(cx, -0.35, cz);
      ground.receiveShadow = true;
      this.worldGroup.add(ground);

      if (track.isOpenArena) {
        this.buildProvingGroundWorld(track);
        this._applyWeatherVisuals();
        return;
      }

      // Sloped rocky mountain embankment beneath elevated roads
      if ((track.maxElevation || 0) > 1.2) {
        this.buildTrackEmbankment(track);
      }

      // Split Left & Right Runoff Shoulders (no overlapping geometry underneath asphalt -> eliminates Z-fighting on Pibanryeong)
      const isClosedTrack = !track.isPointToPoint;
      const sandTex = createSandTexture(track.theme);
      const runoffMat = new THREE.MeshStandardMaterial({
        map: sandTex,
        color: 0xffffff,
        roughness: 0.96,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1
      });
      const hasVarWidth = !!(track.halfWidths && track.wallOffsets);
      const runoffInner = hasVarWidth ? track.halfWidths.map((hw) => -Math.max(0.5, hw - 0.04)) : -Math.max(0.5, track.halfWidth - 0.04);
      const runoffOuter = hasVarWidth ? track.wallOffsets.map((wo, idx) => Math.max(track.halfWidths[idx] + 0.4, wo + 0.65)) : Math.max(Math.max(0.5, track.halfWidth - 0.04) + 0.4, track.wallOffset + 0.65);
      const runoffLeftGeo = buildRibbonGeometry(
        track.points,
        track.rights,
        runoffOuter,
        runoffInner,
        -0.04,
        10,
        undefined,
        isClosedTrack
      );
      const runoffRightGeo = buildRibbonGeometry(
        track.points,
        track.rights,
        runoffInner,
        runoffOuter,
        -0.04,
        10,
        undefined,
        isClosedTrack
      );
      const runoffLeftMesh = new THREE.Mesh(runoffLeftGeo, runoffMat);
      const runoffRightMesh = new THREE.Mesh(runoffRightGeo, runoffMat);
      runoffLeftMesh.receiveShadow = true;
      runoffRightMesh.receiveShadow = true;
      this.worldGroup.add(runoffLeftMesh, runoffRightMesh);

      // Main Track Ribbon (supports seamless per-vertex surface colors when sand/gravel zones exist!)
      const asphaltGeo = buildRibbonGeometry(
        track.points,
        track.rights,
        track.halfWidths || track.halfWidth,
        track.halfWidths || track.halfWidth,
        0.0,
        12,
        undefined,
        isClosedTrack
      );
      const hasSurfaceZones = Array.isArray(track.surfaceZones) && track.surfaceZones.length > 0 && typeof track.getSurfaceTypeAt === 'function';
      if (hasSurfaceZones) {
        const vertCount = asphaltGeo.attributes.position.count;
        const rows = vertCount / 2;
        const cols = new Float32Array(vertCount * 3);
        const getDens = typeof track.getSurfaceDensityAt === 'function' ? (sv) => track.getSurfaceDensityAt(sv) : () => 0.7;
        const surfRgb = (tp, dens) => {
          const d = Math.max(0, Math.min(1, dens || 0));
          if (tp === 'sand') {
            return [
              0.98 - d * 0.32,
              0.86 - d * 0.36,
              0.62 - d * 0.34
            ];
          }
          if (tp === 'gravel') {
            return [
              0.80 - d * 0.30,
              0.67 - d * 0.29,
              0.52 - d * 0.26
            ];
          }
          return [0.24, 0.26, 0.30];
        };
        const sampleMixedColor = (sVal) => {
          const base = surfRgb(track.getSurfaceTypeAt(sVal), getDens(sVal));
          const span = 0.014;
          const prev = surfRgb(track.getSurfaceTypeAt(sVal - span), getDens(sVal - span));
          const next = surfRgb(track.getSurfaceTypeAt(sVal + span), getDens(sVal + span));
          return [
            prev[0] * 0.25 + base[0] * 0.50 + next[0] * 0.25,
            prev[1] * 0.25 + base[1] * 0.50 + next[1] * 0.25,
            prev[2] * 0.25 + base[2] * 0.50 + next[2] * 0.25
          ];
        };
        for (let i = 0; i < rows; i++) {
          const pIdx = isClosedTrack ? i % track.samples : Math.min(track.samples - 1, i);
          const sVal = track.sValues[pIdx] || 0;
          const [cr, cg, cb] = sampleMixedColor(sVal);
          const base6 = i * 6;
          cols[base6] = cr;
          cols[base6 + 1] = cg;
          cols[base6 + 2] = cb;
          cols[base6 + 3] = cr;
          cols[base6 + 4] = cg;
          cols[base6 + 5] = cb;
        }
        asphaltGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      }
      const roadTex = hasSurfaceZones
        ? (this.textures.multiSurface || (this.textures.multiSurface = createMultiSurfaceRoadTexture()))
        : this.textures.asphalt;
      const asphaltMat = new THREE.MeshStandardMaterial({
        map: roadTex,
        vertexColors: hasSurfaceZones,
        roughness: hasSurfaceZones ? 0.82 : 0.72,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });
      if (this._trackBaseEnv && Array.isArray(this._trackBaseEnv.roadMaterials)) {
        this._trackBaseEnv.roadMaterials.push({
          mat: asphaltMat,
          baseColor: asphaltMat.color.clone(),
          baseRoughness: asphaltMat.roughness,
          baseMetalness: asphaltMat.metalness,
          baseEnvMapIntensity: asphaltMat.envMapIntensity !== undefined ? asphaltMat.envMapIntensity : 1.0
        });
      }
      const asphaltMesh = new THREE.Mesh(asphaltGeo, asphaltMat);
      asphaltMesh.receiveShadow = true;
      this.worldGroup.add(asphaltMesh);

      // Start / Finish Checkered Strip (plus Finish Strip at end for open point-to-point tracks)
      const sfInfo = track.getPointAtProgress(0);
      const sfRoadW = track.halfWidths ? track.halfWidths[track.startIndex || 0] * 2 : track.width;
      const sfGeo = new THREE.PlaneGeometry(sfRoadW - 0.5, 3.6);
      const sfMat = new THREE.MeshStandardMaterial({
        map: this.textures.checker,
        roughness: 0.55,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      if (this._trackBaseEnv && Array.isArray(this._trackBaseEnv.roadMaterials)) {
        this._trackBaseEnv.roadMaterials.push({
          mat: sfMat,
          baseColor: sfMat.color.clone(),
          baseRoughness: sfMat.roughness,
          baseMetalness: sfMat.metalness,
          baseEnvMapIntensity: sfMat.envMapIntensity !== undefined ? sfMat.envMapIntensity : 1.0
        });
      }
      this.worldGroup.add(placeRoadDecal(sfGeo, sfMat, sfInfo, 0.015, true));

      if (track.isPointToPoint) {
        const finInfo = track.getPointAtProgress(0.985);
        this.worldGroup.add(placeRoadDecal(sfGeo, sfMat, finInfo, 0.015, false));
      }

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

      // Perimeter Trees (skipped on city / expressway / Pibanryeong touge for FPS optimization)
      if (
        track.id !== 'seoul_ring' &&
        track.id !== 'seoul_downtown' &&
        track.id !== 'pibanryeong_uphill' &&
        track.id !== 'pibanryeong_downhill'
      ) {
        this.buildSceneryTrees(track, isSunset);
      }

      // Map-specific lightweight architectural & atmospheric details
      this.buildTrackConceptDetails(track, sfInfo);

      // Apply active weather / time-of-day preset on top of track defaults
      this._applyWeatherVisuals();
    }

    buildTrackEmbankment(track) {
      const isClosed = !track.isPointToPoint;
      const n = track.samples;
      const vertRows = isClosed ? n : n - 1;
      const embMat = new THREE.MeshStandardMaterial({
        color: track.theme === 'night' ? 0x1e2532 : 0x5b554c,
        roughness: 0.95,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: 2,
        polygonOffsetUnits: 2
      });
      const sepMin = 20;

      [-1, 1].forEach((sideSign) => {
        const positions = [];
        const indices = [];
        for (let i = 0; i <= vertRows; i++) {
          const idx = isClosed ? i % n : Math.min(n - 1, i);
          const p = track.points[idx];
          const r = track.rights[idx];
          const localWall = track.wallOffsets ? track.wallOffsets[idx] : track.wallOffset;
          const topOff = (localWall + 0.65) * sideSign;
          let extraOut = Math.min(22.0, 9.0 + Math.max(0, p.y) * 0.30);

          // Prevent inner-hairpin skirt from folding across center of curvature
          const curv = (track.curvatures && track.curvatures[idx]) || 0;
          if (curv * sideSign > 0.002) {
            const rad = 1 / Math.abs(curv);
            extraOut = Math.min(extraOut, Math.max(0.65, rad * 0.72 - localWall));
          }

          // Shrink skirt to a tight retaining wall wherever another switchback passes nearby
          for (let attempt = 0; attempt < 3; attempt++) {
            const testOff = (localWall + extraOut) * sideSign;
            const bx = p.x + r.x * testOff;
            const bz = p.z + r.z * testOff;
            let hitRoad = false;
            const clearDistSq = (localWall + 2.5) * (localWall + 2.5);
            for (let j = 0; j < n; j += 2) {
              let diff = Math.abs(j - idx);
              if (isClosed) diff = Math.min(diff, n - diff);
              if (diff <= sepMin) continue;
              const q = track.points[j];
              const dx = bx - q.x;
              const dz = bz - q.z;
              if (dx * dx + dz * dz < clearDistSq) {
                hitRoad = true;
                break;
              }
            }
            if (!hitRoad || extraOut <= 0.7) break;
            extraOut = Math.max(0.65, extraOut * 0.42);
          }

          const botOff = (localWall + extraOut) * sideSign;
          // Continuous height skirt (fixes 42m discontinuity tear on Pibanryeong)
          const botY = Math.max(-0.8, p.y - 44);

          positions.push(p.x + r.x * topOff, p.y - 0.045, p.z + r.z * topOff);
          positions.push(p.x + r.x * botOff, botY, p.z + r.z * botOff);

          if (i < vertRows) {
            const sSeg = (idx + 0.5) / Math.max(1, vertRows);
            const inBridge =
              Array.isArray(track.bridgeRange) &&
              sSeg > track.bridgeRange[0] + 0.004 &&
              sSeg < track.bridgeRange[1] - 0.004;
            if (!inBridge) {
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
        roughness: 0.56,
        metalness: 0.04
      });

      const buildSideKerbs = (flags, sideSign) => {
        const positions = [];
        const uvs = [];
        const indices = [];
        let vCoord = 0;
        const kw = track.kerbWidth;
        const prof = [
          { off: -0.14, y: 0.006, u: 0.0 },
          { off: 0.06, y: 0.085, u: 0.16 },
          { off: Math.max(0.18, kw - 0.12), y: 0.058, u: 0.88 },
          { off: kw, y: -0.018, u: 1.0 }
        ];

        const segEnd = track.isPointToPoint ? n - 1 : n;
        for (let i = 0; i < segEnd; i++) {
          if (!flags[i]) continue;
          const next = track.isPointToPoint ? i + 1 : (i + 1) % n;
          const p0 = track.points[i];
          const p1 = track.points[next];
          const r0 = track.rights[i];
          const r1 = track.rights[next];

          const hw0 = track.halfWidths ? track.halfWidths[i] : track.halfWidth;
          const hw1 = track.halfWidths ? track.halfWidths[next] : track.halfWidth;
          const segLen = p0.distanceTo(p1);
          const vNext = vCoord + segLen * 0.45;

          // Emit 3 unshared-normal quads per segment (inner nose bevel, top ramp, outer drop skirt)
          for (let q = 0; q < 3; q++) {
            const pa = prof[q];
            const pb = prof[q + 1];
            const offA0 = (hw0 + pa.off) * sideSign;
            const offB0 = (hw0 + pb.off) * sideSign;
            const offA1 = (hw1 + pa.off) * sideSign;
            const offB1 = (hw1 + pb.off) * sideSign;

            const base = positions.length / 3;
            positions.push(
              p0.x + r0.x * offA0, p0.y + pa.y, p0.z + r0.z * offA0,
              p0.x + r0.x * offB0, p0.y + pb.y, p0.z + r0.z * offB0,
              p1.x + r1.x * offA1, p1.y + pa.y, p1.z + r1.z * offA1,
              p1.x + r1.x * offB1, p1.y + pb.y, p1.z + r1.z * offB1
            );
            uvs.push(pa.u, vCoord, pb.u, vCoord, pa.u, vNext, pb.u, vNext);
            if (sideSign > 0) {
              indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
            } else {
              indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
            }
          }
          vCoord = vNext;
        }

        if (positions.length === 0) return;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, kerbMat);
        mesh.receiveShadow = true;
        this.worldGroup.add(mesh);
      };

      buildSideKerbs(track.kerbLeft, -1);
      buildSideKerbs(track.kerbRight, 1);
    }

    buildBarriers(track) {
      const isClosed = !track.isPointToPoint;
      const n = track.samples;
      const vertRows = isClosed ? n : n - 1;
      const wallBotY = -0.06;
      const wallTopY = 1.00;
      const wallThick = 0.44;
      const tileMeters = 7.0;
      const isNight = this.effectiveWeather === 'night' || track.theme === 'night';
      const baseFaceEm = isNight ? 0.34 : 0.10;
      const baseTopEm = isNight ? 0.38 : 0.12;

      const sidePos = [];
      const sideNorm = [];
      const sideUv = [];
      const sideIdx = [];

      const topPos = [];
      const topNorm = [];
      const topUv = [];
      const topIdx = [];

      [-1, 1].forEach((sideSign) => {
        const innerBase = sidePos.length / 3;
        const innerNxBase = -sideSign;
        let uCoord = 0;
        let prevX = 0;
        let prevY = 0;
        let prevZ = 0;

        // Track arc length along each side independently so red/yellow panels stay uniform in hairpins
        const uVals = new Float32Array(vertRows + 1);
        for (let i = 0; i <= vertRows; i++) {
          const idx = isClosed ? i % n : Math.min(n - 1, i);
          const p = track.points[idx];
          const r = track.rights[idx];
          const innerOff = (track.wallOffsets ? track.wallOffsets[idx] : track.wallOffset) * sideSign;
          const ix = p.x + r.x * innerOff;
          const iz = p.z + r.z * innerOff;
          if (i > 0) {
            uCoord += Math.hypot(ix - prevX, p.y - prevY, iz - prevZ) / tileMeters;
          }
          uVals[i] = uCoord;
          prevX = ix;
          prevY = p.y;
          prevZ = iz;

          // Inner vertical face (strictly flush with physics wallOffset)
          const nLen = Math.hypot(r.x, r.z) || 1;
          const inx = (r.x / nLen) * innerNxBase;
          const inz = (r.z / nLen) * innerNxBase;
          sidePos.push(ix, p.y + wallBotY, iz);
          sidePos.push(ix, p.y + wallTopY, iz);
          sideNorm.push(inx, 0, inz, inx, 0, inz);
          sideUv.push(uCoord, 0, uCoord, 1);

          if (i < vertRows) {
            const a = innerBase + i * 2;
            const b = a + 1;
            const c = a + 2;
            const d = a + 3;
            if (sideSign > 0) {
              sideIdx.push(a, b, c, b, d, c);
            } else {
              sideIdx.push(a, c, b, b, c, d);
            }
          }
        }

        const outerBase = sidePos.length / 3;
        const topBase = topPos.length / 3;
        for (let i = 0; i <= vertRows; i++) {
          const idx = isClosed ? i % n : Math.min(n - 1, i);
          const p = track.points[idx];
          const r = track.rights[idx];
          const localWall = track.wallOffsets ? track.wallOffsets[idx] : track.wallOffset;
          const innerOff = localWall * sideSign;
          const outerOff = (localWall + wallThick) * sideSign;
          const ix = p.x + r.x * innerOff;
          const iz = p.z + r.z * innerOff;
          const ox = p.x + r.x * outerOff;
          const oz = p.z + r.z * outerOff;
          const uC = uVals[i];

          // Outer vertical face
          const nLen = Math.hypot(r.x, r.z) || 1;
          const onx = (r.x / nLen) * sideSign;
          const onz = (r.z / nLen) * sideSign;
          sidePos.push(ox, p.y + wallBotY, oz);
          sidePos.push(ox, p.y + wallTopY, oz);
          sideNorm.push(onx, 0, onz, onx, 0, onz);
          sideUv.push(uC, 0, uC, 1);

          if (i < vertRows) {
            const a = outerBase + i * 2;
            const b = a + 1;
            const c = a + 2;
            const d = a + 3;
            if (sideSign > 0) {
              sideIdx.push(a, c, b, b, c, d);
            } else {
              sideIdx.push(a, b, c, b, d, c);
            }
          }

          // Top cap face
          topPos.push(ix, p.y + wallTopY, iz);
          topPos.push(ox, p.y + wallTopY, oz);
          topNorm.push(0, 1, 0, 0, 1, 0);
          topUv.push(uC, 0, uC, 1);

          if (i < vertRows) {
            const a = topBase + i * 2;
            const b = a + 1;
            const c = a + 2;
            const d = a + 3;
            if (sideSign > 0) {
              topIdx.push(a, b, c, b, d, c);
            } else {
              topIdx.push(a, c, b, b, c, d);
            }
          }
        }
      });

      const sideGeo = new THREE.BufferGeometry();
      sideGeo.setAttribute('position', new THREE.Float32BufferAttribute(sidePos, 3));
      sideGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sideNorm, 3));
      sideGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sideUv, 2));
      sideGeo.setIndex(sideIdx);

      const wallFaceMat = new THREE.MeshStandardMaterial({
        map: this.textures.barrier,
        emissiveMap: this.textures.barrier,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: baseFaceEm,
        roughness: 0.44,
        metalness: 0.18,
        side: THREE.DoubleSide
      });
      const sideMesh = new THREE.Mesh(sideGeo, wallFaceMat);
      sideMesh.castShadow = !this.lowSpecMode;
      sideMesh.receiveShadow = true;

      const topGeo = new THREE.BufferGeometry();
      topGeo.setAttribute('position', new THREE.Float32BufferAttribute(topPos, 3));
      topGeo.setAttribute('normal', new THREE.Float32BufferAttribute(topNorm, 3));
      topGeo.setAttribute('uv', new THREE.Float32BufferAttribute(topUv, 2));
      topGeo.setIndex(topIdx);

      const wallTopMat = new THREE.MeshStandardMaterial({
        map: this.textures.barrierTop,
        emissiveMap: this.textures.barrierTop,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: baseTopEm,
        roughness: 0.38,
        metalness: 0.22,
        side: THREE.DoubleSide
      });
      const topMesh = new THREE.Mesh(topGeo, wallTopMat);
      topMesh.receiveShadow = true;

      if (this._trackBaseEnv && Array.isArray(this._trackBaseEnv.barrierMaterials)) {
        this._trackBaseEnv.barrierMaterials.push(
          { mat: wallFaceMat, baseEmissiveIntensity: baseFaceEm, nightEmissiveIntensity: 0.34 },
          { mat: wallTopMat, baseEmissiveIntensity: baseTopEm, nightEmissiveIntensity: 0.38 }
        );
      }

      this.worldGroup.add(sideMesh, topMesh);
    }

    buildRacingLine(track) {
      const isClosed = !track.isPointToPoint;
      const n = track.samples;
      const vertRows = isClosed ? n : n - 1;
      const geo = buildRibbonGeometry(track.points, track.rights, 0.55, 0.55, 0.032, 1, undefined, isClosed);
      const colors = new Float32Array((vertRows + 1) * 2 * 3);
      const col = new THREE.Color();

      for (let i = 0; i <= vertRows; i++) {
        const idx = isClosed ? i % n : Math.min(n - 1, i);
        const ahead = isClosed ? (idx + 5) % n : Math.min(n - 1, idx + 5);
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
      const startWall = track.wallOffsets ? track.wallOffsets[track.startIndex || 0] : track.wallOffset;
      const span = startWall * 2 + 2;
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

      if (track.isPointToPoint) {
        const finInfo = track.getPointAtProgress(0.985);
        const finGantry = gantry.clone();
        finGantry.position.copy(finInfo.point);
        finGantry.rotation.y = Math.atan2(finInfo.tangent.x, finInfo.tangent.z);
        this.worldGroup.add(finGantry);
      }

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

      if (
        track.id === 'winding_pass' ||
        track.id === 'pibanryeong_uphill' ||
        track.id === 'pibanryeong_downhill' ||
        track.id === 'seoul_ring' ||
        track.id === 'seoul_downtown'
      ) {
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
        { dist: 150, mat: new THREE.MeshStandardMaterial({ map: this.textures.board150, roughness: 0.5 }) },
        { dist: 100, mat: new THREE.MeshStandardMaterial({ map: this.textures.board100, roughness: 0.5 }) },
        { dist: 50, mat: new THREE.MeshStandardMaterial({ map: this.textures.board50, roughness: 0.5 }) }
      ];
      const boardGeo = new THREE.BoxGeometry(1.4, 1.4, 0.14);
      const postGeo = new THREE.BoxGeometry(0.12, 1.42, 0.12);
      const postMat = new THREE.MeshStandardMaterial({ color: 0x64748b });

      track.brakingZones.forEach((bz) => {
        boards.forEach((b) => {
          const sPos = (bz.s - b.dist / track.totalLength + 1) % 1;
          const info = track.getPointAtProgress(sPos);
          const group = new THREE.Group();
          const post = new THREE.Mesh(postGeo, postMat);
          post.position.y = 0.71;
          const sign = new THREE.Mesh(boardGeo, b.mat);
          sign.position.y = 2.02;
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
      const minClearanceSq = (track.wallOffset + 14) * (track.wallOffset + 14);
      const cx = (track.bounds.minX + track.bounds.maxX) * 0.5;
      const cz = (track.bounds.minZ + track.bounds.maxZ) * 0.5;
      const trackSpan = Math.hypot(
        track.bounds.maxX - track.bounds.minX,
        track.bounds.maxZ - track.bounds.minZ
      );
      const maxTreeRadius = Math.max(460, trackSpan * 0.65 + 240);
      const skidpadOuterR = track.isSkidpad ? 62 + track.wallOffset + 14 : 0;

      for (let i = 0; i < 130; i++) {
        const angle = Math.random() * Math.PI * 2;
        const rad = track.isSkidpad
          ? skidpadOuterR + Math.random() * 280
          : 25 + Math.random() * maxTreeRadius;
        const x = cx + Math.cos(angle) * rad;
        const z = cz + Math.sin(angle) * rad;

        if (track.isSkidpad && Math.hypot(x - cx, z - cz) < skidpadOuterR) {
          continue;
        }
        if (track.id === 'coastal_bay' && x > 275) {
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
      trunks.castShadow = false;
      crowns.castShadow = false;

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

      this.treeInstMeshes.push(
        { mesh: trunks, fullCount: treePositions.length },
        { mesh: crowns, fullCount: treePositions.length }
      );
      if (this.lowSpecMode) {
        const culled = Math.max(0, Math.floor(treePositions.length * 0.30));
        trunks.count = culled;
        crowns.count = culled;
      }
      this.worldGroup.add(trunks, crowns);
    }

    buildTrackConceptDetails(track, sfInfo) {
      const cx = (track.bounds.minX + track.bounds.maxX) * 0.5;
      const cz = (track.bounds.minZ + track.bounds.maxZ) * 0.5;
      const trackSpan = Math.max(
        track.bounds.maxX - track.bounds.minX,
        track.bounds.maxZ - track.bounds.minZ
      );
      const dummy = new THREE.Object3D();

      const addStreetlights = (stepMeters, poleH, lampColorHex) => {
        const count = Math.max(10, Math.floor(track.totalLength / stepMeters));
        const poleGeo = new THREE.CylinderGeometry(0.11, 0.14, poleH, 6);
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.65, roughness: 0.4 });
        const headGeo = new THREE.BoxGeometry(1.5, 0.18, 0.45);
        const headMat = new THREE.MeshBasicMaterial({ color: lampColorHex });
        const poles = new THREE.InstancedMesh(poleGeo, poleMat, count * 2);
        const heads = new THREE.InstancedMesh(headGeo, headMat, count * 2);
        let idx = 0;
        for (let i = 0; i < count; i++) {
          const sPos = (i + 0.25) / count;
          if (
            Array.isArray(track.bridgeRange) &&
            sPos > track.bridgeRange[0] - 0.005 &&
            sPos < track.bridgeRange[1] + 0.005
          ) {
            continue;
          }
          const info = track.getPointAtProgress(sPos);
          const yaw = Math.atan2(info.tangent.x, info.tangent.z);
          for (const side of [-1, 1]) {
            const off = (track.wallOffset + 0.9) * side;
            const px = info.point.x + info.right.x * off;
            const py = info.point.y;
            const pz = info.point.z + info.right.z * off;
            dummy.position.set(px, py + poleH * 0.5, pz);
            dummy.rotation.set(0, yaw, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            poles.setMatrixAt(idx, dummy.matrix);

            dummy.position.set(px - info.right.x * side * 0.7, py + poleH - 0.1, pz - info.right.z * side * 0.7);
            dummy.rotation.set(0, yaw, 0);
            dummy.updateMatrix();
            heads.setMatrixAt(idx, dummy.matrix);
            idx++;
          }
        }
        poles.count = idx;
        heads.count = idx;
        this.worldGroup.add(poles, heads);
      };

      const addOverheadGantries = (entries, bgHex, fgHex) => {
        const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
        const span = track.wallOffset * 2 + 2.2;
        entries.forEach((ent) => {
          const info = track.getPointAtProgress(ent.s);
          const grp = new THREE.Group();
          const pGeo = new THREE.BoxGeometry(0.65, 7.6, 0.65);
          const pL = new THREE.Mesh(pGeo, steelMat);
          pL.position.set(-span * 0.5, 3.8, 0);
          const pR = new THREE.Mesh(pGeo, steelMat);
          pR.position.set(span * 0.5, 3.8, 0);
          const truss = new THREE.Mesh(new THREE.BoxGeometry(span + 1.0, 0.55, 0.55), steelMat);
          truss.position.set(0, 7.1, 0);
          const signTex = createRoadSignTexture(ent.title, ent.sub, bgHex, fgHex);
          const signBoard = new THREE.Mesh(
            new THREE.BoxGeometry(9.6, 2.8, 0.25),
            new THREE.MeshBasicMaterial({ map: signTex })
          );
          signBoard.position.set(0, 6.9, 0);
          grp.add(pL, pR, truss, signBoard);
          grp.position.copy(info.point);
          grp.rotation.y = Math.atan2(info.tangent.x, info.tangent.z);
          this.worldGroup.add(grp);
        });
      };

      const addMountainRidgeRing = (colorHex, distExtra, count) => {
        const coneBaseR = 65;
        const coneH = 95;
        const peakGeo = new THREE.ConeGeometry(coneBaseR, coneH, 5);
        const peakMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.96, flatShading: true });
        const placed = [];
        const baseR = trackSpan * 0.78 + distExtra + 125;
        for (let i = 0; i < count; i++) {
          const sx = 0.85 + Math.random() * 0.45;
          const sy = 0.75 + Math.random() * 0.65;
          const coneR = coneBaseR * sx;
          const minClear = track.wallOffset + coneR + 45;
          let accepted = null;
          for (let attempt = 0; attempt < 5; attempt++) {
            const a = ((i + attempt * 0.17) / count) * Math.PI * 2 + Math.random() * 0.14;
            const r = baseR + attempt * 40 + Math.random() * 85;
            const px = cx + Math.cos(a) * r;
            const pz = cz + Math.sin(a) * r;
            let clear = true;
            for (let k = 0; k < track.samples; k += 4) {
              const p = track.points[k];
              if (Math.hypot(px - p.x, pz - p.z) < minClear) {
                clear = false;
                break;
              }
            }
            if (clear) {
              accepted = { px, pz, sx, sy };
              break;
            }
          }
          if (accepted) placed.push(accepted);
        }
        if (placed.length === 0) return;
        const peaks = new THREE.InstancedMesh(peakGeo, peakMat, placed.length);
        peaks.castShadow = false;
        peaks.receiveShadow = false;
        placed.forEach((pk, idx) => {
          dummy.position.set(pk.px, (coneH * 0.42) * pk.sy - 6, pk.pz);
          dummy.rotation.set(0, Math.random() * Math.PI, 0);
          dummy.scale.set(pk.sx, pk.sy, pk.sx);
          dummy.updateMatrix();
          peaks.setMatrixAt(idx, dummy.matrix);
        });
        this.worldGroup.add(peaks);
      };

      const addCornerChevrons = (curvThresh) => {
        const spots = [];
        for (let i = 0; i < track.samples; i += 8) {
          const c = track.curvatures[i];
          if (Math.abs(c) > curvThresh) {
            spots.push({ i, side: c > 0 ? -1 : 1 });
          }
        }
        if (spots.length === 0) return;
        const chevTex = createChevronSignTexture();
        const postGeo = new THREE.BoxGeometry(0.12, 1.70, 0.12);
        const postMat = new THREE.MeshStandardMaterial({ color: 0x64748b });
        const signGeo = new THREE.BoxGeometry(1.15, 1.15, 0.12);
        const signMat = new THREE.MeshBasicMaterial({ map: chevTex });
        const posts = new THREE.InstancedMesh(postGeo, postMat, spots.length);
        const signs = new THREE.InstancedMesh(signGeo, signMat, spots.length);
        spots.forEach((sp, idx) => {
          const p = track.points[sp.i];
          const r = track.rights[sp.i];
          const t = track.tangents[sp.i];
          const localWOff = track.wallOffsets ? track.wallOffsets[sp.i] : track.wallOffset;
          const off = (localWOff + 0.95) * sp.side;
          const yaw = Math.atan2(t.x, t.z);
          dummy.position.set(p.x + r.x * off, p.y + 0.85, p.z + r.z * off);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          posts.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(p.x + r.x * off, p.y + 1.95, p.z + r.z * off);
          dummy.rotation.set(0, yaw, sp.side > 0 ? Math.PI : 0);
          dummy.updateMatrix();
          signs.setMatrixAt(idx, dummy.matrix);
        });
        this.worldGroup.add(posts, signs);
      };

      if (track.id === 'seoul_ring') {
        // 1. Single-mesh 360 photo-style distant Seoul night skyline panorama
        const panoR = Math.max(1550, trackSpan * 0.66);
        const panoH = 540;
        const panoTex = createNightSkylinePanoramaTexture();
        const panoGeo = new THREE.CylinderGeometry(panoR, panoR, panoH, 48, 1, true);
        const panoMat = new THREE.MeshBasicMaterial({
          map: panoTex,
          side: THREE.BackSide,
          transparent: true,
          depthWrite: false,
          fog: false
        });
        const panoMesh = new THREE.Mesh(panoGeo, panoMat);
        panoMesh.position.set(cx, panoH * 0.44 - 20, cz);
        this.worldGroup.add(panoMesh);

        // 2. Highway streetlights (InstancedMesh) & Korean expressway gantries
        addStreetlights(58, 7.6, 0xfef08a);
        addOverheadGantries(
          [
            { s: 0.14, title: '서울외곽순환', sub: '판교 JC · 성남' },
            { s: 0.38, title: '한강 교량구간', sub: '구리 · 강일 IC' },
            { s: 0.64, title: '북부 외곽도로', sub: '의정부 · 고양' },
            { s: 0.88, title: '일산 대교 방면', sub: '자유로 · 인천공항' }
          ],
          '#065f46',
          '#ffffff'
        );

        // 3. Mid-distance lit apartment & office blocks outside the expressway
        const bPositions = [];
        const minClearSq = (track.wallOffset + 24) * (track.wallOffset + 24);
        for (let i = 0; i < 140; i++) {
          const a = Math.random() * Math.PI * 2;
          const r = 180 + Math.random() * (trackSpan * 0.56);
          const bx = cx + Math.cos(a) * r;
          const bz = cz + Math.sin(a) * r;
          let tooClose = false;
          for (let k = 0; k < track.samples; k += 6) {
            const p = track.points[k];
            const dx = bx - p.x;
            const dz = bz - p.z;
            if (dx * dx + dz * dz < minClearSq) {
              tooClose = true;
              break;
            }
          }
          if (!tooClose) {
            bPositions.push({
              x: bx,
              z: bz,
              w: 18 + Math.random() * 26,
              d: 18 + Math.random() * 26,
              h: 34 + Math.random() * 95
            });
          }
        }
        if (bPositions.length > 0) {
          const facadeTex = createBuildingFacadeTexture(true);
          const bGeo = new THREE.BoxGeometry(1, 1, 1);
          const bMat = new THREE.MeshBasicMaterial({ map: facadeTex });
          const bMesh = new THREE.InstancedMesh(bGeo, bMat, bPositions.length);
          bPositions.forEach((bp, i) => {
            dummy.position.set(bp.x, bp.h * 0.5 - 0.3, bp.z);
            dummy.rotation.set(0, Math.random() * 0.4, 0);
            dummy.scale.set(bp.w, bp.h, bp.d);
            dummy.updateMatrix();
            bMesh.setMatrixAt(i, dummy.matrix);
          });
          this.worldGroup.add(bMesh);
        }
        return;
      }

      if (track.id === 'seoul_downtown') {
        // 1. Dense urban towers & commercial mid-rises lining the city blocks
        const bPositions = [];
        const minClearSq = (track.wallOffset + 12) * (track.wallOffset + 12);
        const candidates = [];
        // Roadside avenue buildings every ~32m on left/right
        const avenueSteps = Math.floor(track.totalLength / 32);
        for (let i = 0; i < avenueSteps; i++) {
          const info = track.getPointAtProgress((i + 0.5) / avenueSteps);
          for (const side of [-1, 1]) {
            const w = 14 + Math.random() * 14;
            const d = 14 + Math.random() * 12;
            const off = (track.wallOffset + 4 + w * 0.5 + Math.random() * 6) * side;
            candidates.push({
              x: info.point.x + info.right.x * off,
              z: info.point.z + info.right.z * off,
              w,
              d,
              h: 22 + Math.random() * 62,
              yaw: Math.atan2(info.tangent.x, info.tangent.z)
            });
          }
        }
        // Inner/outer city block filler towers
        for (let i = 0; i < 60; i++) {
          candidates.push({
            x: cx + (Math.random() - 0.5) * (trackSpan * 1.15),
            z: cz + (Math.random() - 0.5) * (trackSpan * 1.15),
            w: 18 + Math.random() * 20,
            d: 18 + Math.random() * 20,
            h: 32 + Math.random() * 82,
            yaw: 0
          });
        }

        candidates.forEach((cand) => {
          const halfPad = Math.max(cand.w, cand.d) * 0.52;
          const clearSq = (track.wallOffset + 3 + halfPad) * (track.wallOffset + 3 + halfPad);
          let blocked = false;
          for (let k = 0; k < track.samples; k += 4) {
            const p = track.points[k];
            const dx = cand.x - p.x;
            const dz = cand.z - p.z;
            if (dx * dx + dz * dz < clearSq) {
              blocked = true;
              break;
            }
          }
          if (!blocked) bPositions.push(cand);
        });

        if (bPositions.length > 0) {
          const facadeTex = createBuildingFacadeTexture(false);
          const bGeo = new THREE.BoxGeometry(1, 1, 1);
          const bMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.45, metalness: 0.25 });
          const roofGeo = new THREE.BoxGeometry(0.65, 0.08, 0.65);
          const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
          const bMesh = new THREE.InstancedMesh(bGeo, bMat, bPositions.length);
          const rMesh = new THREE.InstancedMesh(roofGeo, roofMat, bPositions.length);
          bMesh.castShadow = false;
          bMesh.receiveShadow = false;
          bPositions.forEach((bp, i) => {
            dummy.position.set(bp.x, bp.h * 0.5 - 0.3, bp.z);
            dummy.rotation.set(0, bp.yaw, 0);
            dummy.scale.set(bp.w, bp.h, bp.d);
            dummy.updateMatrix();
            bMesh.setMatrixAt(i, dummy.matrix);

            dummy.position.set(bp.x, bp.h + 0.9, bp.z);
            dummy.scale.set(bp.w, 30, bp.d);
            dummy.updateMatrix();
            rMesh.setMatrixAt(i, dummy.matrix);
          });
          this.worldGroup.add(bMesh, rMesh);
        }

        // 2. Central Seoul Landmark Needle Tower visible above inner blocks
        const towerGrp = new THREE.Group();
        const tBase = new THREE.Mesh(
          new THREE.CylinderGeometry(8, 11, 22, 12),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
        );
        tBase.position.y = 11;
        const tShaft = new THREE.Mesh(
          new THREE.CylinderGeometry(3.2, 4.2, 85, 12),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.3 })
        );
        tShaft.position.y = 64;
        const tPod = new THREE.Mesh(
          new THREE.CylinderGeometry(9.5, 7.5, 11, 16),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x0284c7, emissiveIntensity: 0.4 })
        );
        tPod.position.y = 108;
        const tSpire = new THREE.Mesh(
          new THREE.ConeGeometry(1.4, 34, 8),
          new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.6 })
        );
        tSpire.position.y = 130;
        towerGrp.add(tBase, tShaft, tPod, tSpire);
        towerGrp.position.set(110, 0, -35);
        this.worldGroup.add(towerGrp);

        // 3. Urban streetlights, Korean avenue gantries & zebra crosswalk strips
        addStreetlights(34, 6.2, 0xe0f2fe);
        addOverheadGantries(
          [
            { s: 0.08, title: '강남대로', sub: 'GANGNAM STATION · T1' },
            { s: 0.42, title: '테헤란로', sub: 'TEHERAN-RO · 90°' },
            { s: 0.74, title: '광화문 대로', sub: 'SEOUL CITY GP' }
          ],
          '#1e3a8a',
          '#ffffff'
        );

        // Crosswalk zebra markings on straight approaches
        const cwGeo = new THREE.PlaneGeometry(track.width - 1.2, 3.2);
        const cwCanvas = document.createElement('canvas');
        cwCanvas.width = 256;
        cwCanvas.height = 64;
        const cwCtx = cwCanvas.getContext('2d');
        cwCtx.clearRect(0, 0, 256, 64);
        cwCtx.fillStyle = '#f8fafc';
        for (let sx = 8; sx < 248; sx += 28) {
          cwCtx.fillRect(sx, 6, 16, 52);
        }
        const cwTex = new THREE.CanvasTexture(cwCanvas);
        cwTex.encoding = THREE.sRGBEncoding;
        applyCrispTexture(cwTex);
        const cwMat = new THREE.MeshBasicMaterial({
          map: cwTex,
          transparent: true,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2
        });
        [0.12, 0.34, 0.56, 0.82].forEach((s) => {
          const info = track.getPointAtProgress(s);
          this.worldGroup.add(placeRoadDecal(cwGeo, cwMat, info, 0.02, false));
        });

        // Urban platanus street trees along sidewalks
        const treeN = 44;
        const trGeo = new THREE.CylinderGeometry(0.18, 0.24, 2.8, 6);
        const trMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
        const crGeo = new THREE.DodecahedronGeometry(1.9, 1);
        const crMat = new THREE.MeshStandardMaterial({ color: 0x2f6b3c, roughness: 0.82 });
        const trInst = new THREE.InstancedMesh(trGeo, trMat, treeN);
        const crInst = new THREE.InstancedMesh(crGeo, crMat, treeN);
        const orderedTreeIdx = [];
        for (let i = 0; i < treeN; i += 3) orderedTreeIdx.push(i);
        for (let i = 0; i < treeN; i++) {
          if (i % 3 !== 0) orderedTreeIdx.push(i);
        }
        orderedTreeIdx.forEach((origI, slot) => {
          const info = track.getPointAtProgress((origI + 0.3) / treeN);
          const side = origI % 2 === 0 ? 1 : -1;
          const off = (track.wallOffset + 1.6) * side;
          const tx = info.point.x + info.right.x * off;
          const tz = info.point.z + info.right.z * off;
          dummy.position.set(tx, 1.4, tz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          trInst.setMatrixAt(slot, dummy.matrix);

          dummy.position.set(tx, 3.6, tz);
          dummy.updateMatrix();
          crInst.setMatrixAt(slot, dummy.matrix);
        });
        this.treeInstMeshes.push(
          { mesh: trInst, fullCount: treeN },
          { mesh: crInst, fullCount: treeN }
        );
        if (this.lowSpecMode) {
          const culledN = Math.max(0, Math.floor(treeN * 0.30));
          trInst.count = culledN;
          crInst.count = culledN;
        }
        this.worldGroup.add(trInst, crInst);
        return;
      }

      if (track.id === 'apex_gp') {
        // Race Control Tower next to pit building + hairpin tire stacks
        const towerGrp = new THREE.Group();
        const tBody = new THREE.Mesh(
          new THREE.BoxGeometry(6.5, 16, 6.5),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
        );
        tBody.position.y = 8;
        const tGlass = new THREE.Mesh(
          new THREE.BoxGeometry(7.2, 3.2, 7.2),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.5, roughness: 0.2 })
        );
        tGlass.position.y = 14.5;
        const tRoof = new THREE.Mesh(
          new THREE.BoxGeometry(7.8, 0.7, 7.8),
          new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
        );
        tRoof.position.y = 16.4;
        towerGrp.add(tBody, tGlass, tRoof);
        const off = track.wallOffset + 10;
        towerGrp.position.set(
          sfInfo.point.x + sfInfo.right.x * off - sfInfo.tangent.x * 46,
          sfInfo.point.y,
          sfInfo.point.z + sfInfo.right.z * off - sfInfo.tangent.z * 46
        );
        towerGrp.rotation.y = Math.atan2(sfInfo.tangent.x, sfInfo.tangent.z);
        this.worldGroup.add(towerGrp);
        addCornerChevrons(0.013);
        return;
      }

      if (track.id === 'sunset_touge') {
        addMountainRidgeRing(0x3a2538, 120, 12);
        addCornerChevrons(0.011);
        return;
      }

      if (track.id === 'winding_pass') {
        addMountainRidgeRing(0x283c34, 95, 12);
        addCornerChevrons(0.011);
        return;
      }

      if (track.id === 'highspeed_ring') {
        addOverheadGantries(
          [
            { s: 0.28, title: 'APEX SPEEDWAY', sub: 'SECTOR 1 · 300 KM/H ZONE' },
            { s: 0.62, title: 'TURBO STRAIGHT', sub: 'BACKSTRETCH CHICANE' },
            { s: 0.84, title: 'PARABOLICA', sub: 'FINAL SWEEPER' }
          ],
          '#0f172a',
          '#38bdf8'
        );
        addStreetlights(85, 9.5, 0xf8fafc);
        return;
      }

      if (track.id === 'pibanryeong_uphill' || track.id === 'pibanryeong_downhill') {
        // Dark night mountain silhouette peaks tall enough to frame the 355m summit
        addMountainRidgeRing(0x0d1724, 150, 10);
        addCornerChevrons(0.013);
        addStreetlights(95, 6.8, 0xfbbf24);

        // Reflective roadside delineator posts (InstancedMesh) for crisp night touge flow
        const delinCount = Math.floor(track.totalLength / 28);
        const dPostGeo = new THREE.CylinderGeometry(0.05, 0.06, 1.02, 6);
        const dPostMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
        const dRefGeo = new THREE.BoxGeometry(0.11, 0.16, 0.11);
        const dRefMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
        const dPosts = new THREE.InstancedMesh(dPostGeo, dPostMat, delinCount * 2);
        const dRefs = new THREE.InstancedMesh(dRefGeo, dRefMat, delinCount * 2);
        let dIdx = 0;
        for (let i = 0; i < delinCount; i++) {
          const info = track.getPointAtProgress((i + 0.5) / delinCount);
          const yaw = Math.atan2(info.tangent.x, info.tangent.z);
          for (const side of [-1, 1]) {
            const off = (track.wallOffset - 0.18) * side;
            const px = info.point.x + info.right.x * off;
            const pz = info.point.z + info.right.z * off;
            dummy.position.set(px, info.point.y + 0.51, pz);
            dummy.rotation.set(0, yaw, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            dPosts.setMatrixAt(dIdx, dummy.matrix);

            dummy.position.set(px, info.point.y + 1.08, pz);
            dummy.updateMatrix();
            dRefs.setMatrixAt(dIdx, dummy.matrix);
            dIdx++;
          }
        }
        this.worldGroup.add(dPosts, dRefs);

        if (Array.isArray(track.bridgeRange)) {
          const [sA, sB] = track.bridgeRange;
          const deckMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.45 });
          const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.75 });
          const segs = 18;
          const nodeInfos = [];
          const deckItems = [];
          const steelItems = [];
          for (let i = 0; i <= segs; i++) {
            const sCur = sA + ((sB - sA) * i) / segs;
            const info = track.getPointAtProgress(sCur);
            nodeInfos.push(info);
            const yaw = Math.atan2(info.tangent.x, info.tangent.z);
            if (i % 4 === 0) {
              const pierH = Math.min(62, Math.max(12, info.point.y + 4));
              deckItems.push({
                x: info.point.x,
                y: info.point.y - 0.85 - pierH * 0.5,
                z: info.point.z,
                sx: 2.6,
                sy: pierH,
                sz: 3.0,
                rx: 0,
                ry: yaw
              });
            }
            for (const side of [-1, 1]) {
              const off = (track.wallOffset + 0.16) * side;
              steelItems.push({
                x: info.point.x + info.right.x * off,
                y: info.point.y + 1.02,
                z: info.point.z + info.right.z * off,
                sx: 0.28,
                sy: 2.05,
                sz: 0.28,
                rx: 0,
                ry: yaw
              });
            }
          }
          const deckW = track.wallOffset * 2 + 0.8;
          for (let i = 0; i < segs; i++) {
            const a = nodeInfos[i];
            const b = nodeInfos[i + 1];
            const dx = b.point.x - a.point.x;
            const dy = b.point.y - a.point.y;
            const dz = b.point.z - a.point.z;
            const segLen = Math.hypot(dx, dy, dz);
            if (segLen < 0.1) continue;
            const segYaw = Math.atan2(dx, dz);
            const segPitch = -Math.asin(Math.max(-0.5, Math.min(0.5, dy / segLen)));
            const midX = (a.point.x + b.point.x) * 0.5;
            const midY = (a.point.y + b.point.y) * 0.5;
            const midZ = (a.point.z + b.point.z) * 0.5;
            const midRx = (a.right.x + b.right.x) * 0.5;
            const midRz = (a.right.z + b.right.z) * 0.5;
            const midRLen = Math.hypot(midRx, midRz) || 1;
            const rx = midRx / midRLen;
            const rz = midRz / midRLen;

            deckItems.push({
              x: midX,
              y: midY - 0.72,
              z: midZ,
              sx: deckW,
              sy: 0.84,
              sz: segLen + 0.14,
              rx: segPitch,
              ry: segYaw
            });

            for (const side of [-1, 1]) {
              const off = (track.wallOffset + 0.16) * side;
              for (const railH of [1.22, 1.92]) {
                steelItems.push({
                  x: midX + rx * off,
                  y: midY + railH,
                  z: midZ + rz * off,
                  sx: 0.22,
                  sy: 0.28,
                  sz: segLen + 0.16,
                  rx: segPitch,
                  ry: segYaw
                });
              }
            }
          }
          const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
          const buildInst = (items, mat) => {
            if (items.length === 0) return;
            const inst = new THREE.InstancedMesh(unitBoxGeo, mat, items.length);
            dummy.rotation.order = 'YXZ';
            for (let i = 0; i < items.length; i++) {
              const it = items[i];
              dummy.position.set(it.x, it.y, it.z);
              dummy.rotation.set(it.rx, it.ry, 0);
              dummy.scale.set(it.sx, it.sy, it.sz);
              dummy.updateMatrix();
              inst.setMatrixAt(i, dummy.matrix);
            }
            dummy.rotation.order = 'XYZ';
            this.worldGroup.add(inst);
          };
          buildInst(deckItems, deckMat);
          buildInst(steelItems, steelMat);
        }
        return;
      }

      if (track.id === 'coastal_bay') {
        // Low-poly turquoise ocean along the eastern sandy shoreline + seaside town buildings
        const oceanMat = new THREE.MeshStandardMaterial({
          color: 0x0c7490,
          roughness: 0.16,
          metalness: 0.26,
          envMapIntensity: 1.4
        });
        const oceanPlane = new THREE.Mesh(new THREE.PlaneGeometry(2400, 3400), oceanMat);
        oceanPlane.rotation.x = -Math.PI * 0.5;
        oceanPlane.position.set(288 + 1200, -0.22, cz);
        this.worldGroup.add(oceanPlane);

        // Seaside downtown buildings along s = 0.72..0.92 (single instanced batch = 2 draw calls)
        const townFacadeTex = createBuildingFacadeTexture(false);
        const townMat = new THREE.MeshStandardMaterial({ map: townFacadeTex, roughness: 0.55, metalness: 0.12 });
        const townRoofMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 });
        const townGeo = new THREE.BoxGeometry(1, 1, 1);
        const townList = [];
        for (let i = 0; i < 24; i++) {
          const sPos = 0.725 + (i / 24) * 0.195;
          const info = track.getPointAtProgress(sPos);
          const side = i % 2 === 0 ? 1 : -1;
          const bW = 10 + (i % 4) * 2.5;
          const bD = 12 + (i % 3) * 3.5;
          const bH = 8 + (i % 5) * 4.2;
          const localWOff = track.wallOffsets ? track.wallOffsets[Math.min(track.samples - 1, Math.floor(((track.startIndex + sPos * track.samples) % track.samples)))] : track.wallOffset;
          const off = (localWOff + 8.5 + bW * 0.5 + (i % 3) * 2.5) * side;
          townList.push({
            x: info.point.x + info.right.x * off,
            z: info.point.z + info.right.z * off,
            baseY: Math.max(0, info.point.y - 2.0),
            w: bW,
            h: bH,
            d: bD,
            yaw: Math.atan2(info.tangent.x, info.tangent.z)
          });
        }
        const tInst = new THREE.InstancedMesh(townGeo, townMat, townList.length);
        const trInst = new THREE.InstancedMesh(townGeo, townRoofMat, townList.length);
        townList.forEach((b, idx) => {
          dummy.position.set(b.x, b.baseY + b.h * 0.5, b.z);
          dummy.rotation.set(0, b.yaw, 0);
          dummy.scale.set(b.w, b.h, b.d);
          dummy.updateMatrix();
          tInst.setMatrixAt(idx, dummy.matrix);
          dummy.position.set(b.x, b.baseY + b.h + 0.35, b.z);
          dummy.scale.set(b.w + 0.6, 0.7, b.d + 0.6);
          dummy.updateMatrix();
          trInst.setMatrixAt(idx, dummy.matrix);
        });
        this.worldGroup.add(tInst, trInst);
        addCornerChevrons(0.012);
        return;
      }

      if (track.id === 'alpine_rally') {
        addMountainRidgeRing(0x2c3e32, 130, 14);
        addCornerChevrons(0.012);
        return;
      }

      if (track.id === 'drift_pad') {
        // Outer perimeter tire barrier bundles + 4 corner stadium light masts
        const tireGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.9, 12);
        const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
        const tireN = 32;
        const tires = new THREE.InstancedMesh(tireGeo, tireMat, tireN);
        for (let i = 0; i < tireN; i++) {
          const info = track.getPointAtProgress(i / tireN);
          const off = -(track.wallOffset - 1.1);
          dummy.position.set(
            info.point.x + info.right.x * off,
            0.45,
            info.point.z + info.right.z * off
          );
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          tires.setMatrixAt(i, dummy.matrix);
        }
        this.worldGroup.add(tires);
        addStreetlights(45, 8.0, 0xfef08a);
      }
    }

    setPlayerCar(carDef, colorHex, allowCustomPaint) {
      const useCustomPaint = !!allowCustomPaint;
      this._lastPlayerCarSpec = carDef ? { carDef, colorHex, allowCustomPaint: useCustomPaint } : null;
      if (this.playerCar) {
        this.scene.remove(this.playerCar.root);
        disposeObject3D(this.playerCar.root);
      }
      this.playerCar = createCarMesh(carDef, colorHex, false, false, this.lowSpecMode, useCustomPaint);
      this._applyWeatherToCar(this.playerCar, !!this.garageMode);
      this.scene.add(this.playerCar.root);

      if (this.ghostCar) {
        this.scene.remove(this.ghostCar.root);
        disposeObject3D(this.ghostCar.root);
      }
      this.ghostCar = createCarMesh(carDef, '#38bdf8', true, true, this.lowSpecMode);
      this.ghostCar.root.visible = false;
      this.scene.add(this.ghostCar.root);
      this._ghostStyle = {
        carDef: carDef || null,
        carId: carDef && carDef.id ? String(carDef.id) : '',
        colorHex: '#38bdf8',
        labelText: '',
        lowSpecMode: !!this.lowSpecMode
      };
    }

    setGhostStyle(carDef, colorHex, labelText) {
      const resolvedCarDef =
        carDef && typeof carDef === 'object'
          ? carDef
          : (typeof carDef === 'string' && carDef.trim()
              ? resolveRemoteCarDef({ carId: carDef.trim() })
              : ((this._ghostStyle && this._ghostStyle.carDef) ||
                 (this._lastPlayerCarSpec && this._lastPlayerCarSpec.carDef) ||
                 resolveRemoteCarDef(null)));
      if (!resolvedCarDef) return;

      const nextCarId = String(resolvedCarDef.id || '');
      const rawColor = typeof colorHex === 'string' && colorHex.trim() ? colorHex.trim() : '#38bdf8';
      const nextColor = /^#[0-9a-fA-F]{3,8}$/.test(rawColor) ? rawColor.toLowerCase() : '#38bdf8';
      const nextLabel = labelText === undefined || labelText === null ? '' : String(labelText).trim();

      const curStyle = this._ghostStyle;
      const sameMesh =
        !!this.ghostCar &&
        !!curStyle &&
        curStyle.carId === nextCarId &&
        curStyle.colorHex === nextColor &&
        curStyle.lowSpecMode === !!this.lowSpecMode;

      if (!sameMesh) {
        let prevVis = false;
        let prevPos = null;
        let prevRotY = 0;
        let prevBodyPitch = 0;
        let prevBodyRoll = 0;
        if (this.ghostCar && this.ghostCar.root) {
          prevVis = !!this.ghostCar.root.visible;
          prevPos = this.ghostCar.root.position.clone();
          prevRotY = this.ghostCar.root.rotation.y;
          if (this.ghostCar.bodyTilt) {
            prevBodyPitch = this.ghostCar.bodyTilt.rotation.x;
            prevBodyRoll = this.ghostCar.bodyTilt.rotation.z;
          }
          this.scene.remove(this.ghostCar.root);
          disposeObject3D(this.ghostCar.root);
        }
        this.ghostCar = createCarMesh(resolvedCarDef, nextColor, true, true, this.lowSpecMode);
        if (prevPos) {
          this.ghostCar.root.position.copy(prevPos);
          this.ghostCar.root.rotation.y = prevRotY;
          if (this.ghostCar.bodyTilt) {
            this.ghostCar.bodyTilt.rotation.x = prevBodyPitch;
            this.ghostCar.bodyTilt.rotation.z = prevBodyRoll;
          }
        }
        this.ghostCar.root.visible = prevVis;
        this.scene.add(this.ghostCar.root);
      }

      const labelChanged = !sameMesh || !curStyle || curStyle.labelText !== nextLabel;
      if (labelChanged) {
        // attachNameTag disposes any previous sprite via disposeObject3D and clears when label is empty
        attachNameTag(this.ghostCar, nextLabel, {
          tagColor: nextColor,
          badge: '',
          isHost: false,
          isAi: false
        });
      }
      if (this.ghostCar && this.ghostCar.nameTagSprite) {
        this.ghostCar.nameTagSprite.visible = !!this.ghostCar.root.visible && !this.garageMode;
      }

      this._ghostStyle = {
        carDef: resolvedCarDef,
        carId: nextCarId,
        colorHex: nextColor,
        labelText: nextLabel,
        lowSpecMode: !!this.lowSpecMode
      };
    }

    setAICars(aiEntries) {
      this._lastAiEntries = Array.isArray(aiEntries) ? aiEntries.slice() : [];
      this.aiCars.forEach((c) => {
        this.scene.remove(c.root);
        disposeObject3D(c.root);
      });
      this.aiCars = this._lastAiEntries.map((entry, idx) => {
        const carDef = resolveRemoteCarDef(entry);
        const paint = entry.color || entry.paintHex;
        const mesh = createCarMesh(carDef, paint, false, true, this.lowSpecMode);
        this._applyWeatherToCar(mesh, !!this.garageMode);
        mesh.root.userData.carIndex = idx;
        const tagText = entry.nameTag !== undefined ? entry.nameTag : entry.label;
        if (tagText) {
          attachNameTag(mesh, tagText, {
            tagColor: entry.tagColor || paint || '#38bdf8',
            badge: entry.badge,
            isHost: !!entry.isHost,
            isAi: entry.isAi !== undefined ? !!entry.isAi : true
          });
        }
        this.scene.add(mesh.root);
        return mesh;
      });
    }

    _cleanupRemoteFxKeys(id) {
      const fxId = 'remote_' + id;
      if (this.skidmarks && this.skidmarks.lastPoints) {
        this.skidmarks.lastPoints.delete(fxId + '_L');
        this.skidmarks.lastPoints.delete(fxId + '_R');
        this.skidmarks.lastPoints.delete(fxId + '_L_R');
        this.skidmarks.lastPoints.delete(fxId + '_R_R');
        this.skidmarks.lastPoints.delete(fxId + '_L_F');
        this.skidmarks.lastPoints.delete(fxId + '_R_F');
      }
      if (this.smoke && this.smoke.spawnAccumMap) {
        this.smoke.spawnAccumMap.delete(fxId);
      }
      if (this.smoke && this.smoke.lastPosMap) {
        this.smoke.lastPosMap.delete(fxId);
      }
    }

    _createRemotePhysProxy(carDef) {
      return {
        carDef: carDef || null,
        x: 0,
        y: 0,
        z: 0,
        heading: 0,
        vLong: 0,
        vLat: 0,
        longG: 0,
        pitch: 0,
        roll: 0,
        slopePitch: 0,
        slopeRoll: 0,
        steerAngle: 0,
        wheelSpin: 0,
        rearWheelSpin: 0,
        brake: 0,
        handbrake: 0,
        handbrakeBlend: 0,
        isDrifting: false,
        rearSlip: 0,
        longWheelspin: 0,
        flameTimer: 0,
        collisionGhostTimer: 0,
        surface: 'asphalt',
        airborne: false,
        normalLoad: 1.0,
        track: this.currentTrack || null,
        splineIndex: 0,
        trackInfo: {
          index: 0,
          s: 0,
          centerPoint: { x: 0, y: 0, z: 0 },
          tangent: { x: 0, y: 0, z: 1 }
        },
        _speedKmh: 0,
        getSpeedKmh() {
          return isFinite(this._speedKmh) ? this._speedKmh : 0;
        }
      };
    }

    _extractRemoteMeta(entry, fallbackRec) {
      const carDef = resolveRemoteCarDef(entry) || (fallbackRec ? fallbackRec.carDef : null);
      const carId = (carDef && carDef.id) || (entry && entry.carId) || (fallbackRec ? fallbackRec.carId : '');
      const paintHex =
        (entry && (entry.paintHex || entry.color)) ||
        (fallbackRec && fallbackRec.paintHex) ||
        (carDef && carDef.defaultColor) ||
        '#38bdf8';
      const hasNameProp = entry && (entry.nameTag !== undefined || entry.label !== undefined || entry.name !== undefined);
      const nameTag = hasNameProp
        ? String(
            entry.nameTag !== undefined
              ? entry.nameTag
              : (entry.label !== undefined ? entry.label : entry.name)
          ).trim()
        : (fallbackRec ? fallbackRec.nameTag : '');
      const isHost = entry && entry.isHost !== undefined ? !!entry.isHost : (fallbackRec ? fallbackRec.isHost : false);
      const isAi = entry && entry.isAi !== undefined ? !!entry.isAi : (fallbackRec ? fallbackRec.isAi : false);
      const badge = entry && entry.badge !== undefined
        ? String(entry.badge || '').trim()
        : (fallbackRec ? fallbackRec.badge : '');
      const tagColor =
        (entry && entry.tagColor) ||
        (fallbackRec && fallbackRec.tagColor && !(entry && (entry.paintHex || entry.color))) ||
        (isHost ? '#f59e0b' : (isAi ? '#94a3b8' : paintHex));
      return { carDef, carId, paintHex, nameTag, tagColor, badge, isHost, isAi };
    }

    _ensureRemoteCar(id, entry) {
      const key = String(id);
      const existing = this.remoteCars.get(key);
      const meta = this._extractRemoteMeta(entry, existing);
      if (!meta.carDef) return null;

      if (!existing) {
        const mesh = createCarMesh(meta.carDef, meta.paintHex, false, true, this.lowSpecMode, !meta.isAi);
        this._applyWeatherToCar(mesh, !!this.garageMode);
        mesh.root.userData.remoteId = key;
        if (meta.nameTag) {
          attachNameTag(mesh, meta.nameTag, {
            tagColor: meta.tagColor,
            badge: meta.badge,
            isHost: meta.isHost,
            isAi: meta.isAi
          });
        }
        this.scene.add(mesh.root);
        const rec = {
          id: key,
          carDef: meta.carDef,
          carId: meta.carId,
          paintHex: meta.paintHex,
          nameTag: meta.nameTag,
          tagColor: meta.tagColor,
          badge: meta.badge,
          isHost: meta.isHost,
          isAi: meta.isAi,
          mesh,
          physProxy: this._createRemotePhysProxy(meta.carDef),
          flameTimer: 0,
          hintIndex: undefined,
          hasPrev: false,
          prevX: 0,
          prevZ: 0,
          wheelSpinAccum: 0
        };
        this.remoteCars.set(key, rec);
        return rec;
      }

      const meshChanged = existing.carId !== meta.carId || existing.paintHex !== meta.paintHex;
      const tagChanged =
        existing.nameTag !== meta.nameTag ||
        existing.tagColor !== meta.tagColor ||
        existing.badge !== meta.badge ||
        existing.isHost !== meta.isHost ||
        existing.isAi !== meta.isAi;

      if (meshChanged) {
        const prevPos = existing.mesh.root.position.clone();
        const prevRotY = existing.mesh.root.rotation.y;
        const prevVis = existing.mesh.root.visible;
        this.scene.remove(existing.mesh.root);
        disposeObject3D(existing.mesh.root);

        const nextMesh = createCarMesh(meta.carDef, meta.paintHex, false, true, this.lowSpecMode, !meta.isAi);
        this._applyWeatherToCar(nextMesh, !!this.garageMode);
        nextMesh.root.userData.remoteId = key;
        nextMesh.root.position.copy(prevPos);
        nextMesh.root.rotation.y = prevRotY;
        nextMesh.root.visible = prevVis;
        if (meta.nameTag) {
          attachNameTag(nextMesh, meta.nameTag, {
            tagColor: meta.tagColor,
            badge: meta.badge,
            isHost: meta.isHost,
            isAi: meta.isAi
          });
        }
        this.scene.add(nextMesh.root);
        existing.mesh = nextMesh;
        existing.carDef = meta.carDef;
        existing.carId = meta.carId;
        existing.paintHex = meta.paintHex;
        existing.physProxy.carDef = meta.carDef;
      } else if (tagChanged) {
        attachNameTag(existing.mesh, meta.nameTag, {
          tagColor: meta.tagColor,
          badge: meta.badge,
          isHost: meta.isHost,
          isAi: meta.isAi
        });
      }

      existing.nameTag = meta.nameTag;
      existing.tagColor = meta.tagColor;
      existing.badge = meta.badge;
      existing.isHost = meta.isHost;
      existing.isAi = meta.isAi;
      return existing;
    }

    _rebuildRemoteCarMeshes() {
      if (!this.remoteCars || this.remoteCars.size === 0) return;
      this.remoteCars.forEach((rec, key) => {
        if (!rec || !rec.carDef || !rec.mesh) return;
        const prevPos = rec.mesh.root.position.clone();
        const prevRotY = rec.mesh.root.rotation.y;
        const prevVis = rec.mesh.root.visible;
        this.scene.remove(rec.mesh.root);
        disposeObject3D(rec.mesh.root);

        const nextMesh = createCarMesh(rec.carDef, rec.paintHex, false, true, this.lowSpecMode, !rec.isAi);
        this._applyWeatherToCar(nextMesh, !!this.garageMode);
        nextMesh.root.userData.remoteId = key;
        nextMesh.root.position.copy(prevPos);
        nextMesh.root.rotation.y = prevRotY;
        nextMesh.root.visible = prevVis;
        if (rec.nameTag) {
          attachNameTag(nextMesh, rec.nameTag, {
            tagColor: rec.tagColor,
            badge: rec.badge,
            isHost: rec.isHost,
            isAi: rec.isAi
          });
        }
        this.scene.add(nextMesh.root);
        rec.mesh = nextMesh;
      });
    }

    setRemoteCars(entries) {
      const list = Array.isArray(entries) ? entries : [];
      this._lastRemoteEntries = list.slice();
      const keepIds = new Set();
      for (let i = 0; i < list.length; i++) {
        const entry = list[i];
        if (!entry || entry.id === undefined || entry.id === null) continue;
        const key = String(entry.id);
        keepIds.add(key);
        this._ensureRemoteCar(key, entry);
      }
      Array.from(this.remoteCars.keys()).forEach((key) => {
        if (!keepIds.has(key)) {
          const rec = this.remoteCars.get(key);
          if (rec && rec.mesh && rec.mesh.root) {
            this.scene.remove(rec.mesh.root);
            disposeObject3D(rec.mesh.root);
          }
          this.remoteCars.delete(key);
          this._cleanupRemoteFxKeys(key);
        }
      });
    }

    clearRemoteCars() {
      if (this.remoteCars && this.remoteCars.size > 0) {
        this.remoteCars.forEach((rec, key) => {
          if (rec && rec.mesh && rec.mesh.root) {
            this.scene.remove(rec.mesh.root);
            disposeObject3D(rec.mesh.root);
          }
          this._cleanupRemoteFxKeys(key);
        });
        this.remoteCars.clear();
      }
      this._lastRemoteEntries = [];
    }

    updateRemoteCars(states, dt, opts) {
      const safeDt = Math.max(0.001, Math.min(0.1, Number(dt) || 0.016));
      const o = opts || {};
      const emitFx = o.emitFx !== undefined ? !!o.emitFx : !this.garageMode;
      const list = Array.isArray(states) ? states : [];
      const seenIds = o.pruneMissing ? new Set() : null;

      for (let i = 0; i < list.length; i++) {
        const st = list[i];
        if (!st || st.id === undefined || st.id === null) continue;
        const key = String(st.id);
        if (seenIds) seenIds.add(key);

        const rec = this._ensureRemoteCar(key, st);
        if (!rec || !rec.mesh) continue;

        const isVisible = st.visible !== false;
        rec.mesh.root.visible = isVisible;

        const x = Number(st.x) || 0;
        const z = Number(st.z) || 0;
        const heading = Number(st.heading) || 0;

        let y = 0;
        let surface = st.surface || 'asphalt';
        let slopePitch = 0;
        let trackQuery = null;
        if (typeof st.y === 'number' && isFinite(st.y)) {
          y = st.y;
        } else if (this.currentTrack && typeof this.currentTrack.query === 'function') {
          const q = this._tmpRemoteQueryOut
            ? this.currentTrack.query(x, z, rec.hintIndex, this._tmpRemoteQueryOut)
            : this.currentTrack.query(x, z, rec.hintIndex);
          if (q) {
            trackQuery = q;
            if (!this._tmpRemoteQueryOut && q.centerPoint && q.tangent && q.right) {
              this._tmpRemoteQueryOut = {
                index: q.index,
                s: q.s,
                centerPoint: { x: q.centerPoint.x, y: q.centerPoint.y, z: q.centerPoint.z },
                tangent: { x: q.tangent.x, y: q.tangent.y, z: q.tangent.z },
                right: { x: q.right.x, y: q.right.y || 0, z: q.right.z }
              };
            }
            rec.hintIndex = q.index;
            if (q.centerPoint && isFinite(q.centerPoint.y)) y = q.centerPoint.y;
            if (!st.surface && q.surface) surface = q.surface;
            if (q.tangent && isFinite(q.tangent.y)) {
              const fwdDot = Math.sin(heading) * (q.tangent.x || 0) + Math.cos(heading) * (q.tangent.z || 0);
              const ty = Math.max(-0.35, Math.min(0.35, q.tangent.y * fwdDot));
              slopePitch = -Math.asin(ty);
            }
          }
        }

        const dispMps = rec.hasPrev ? Math.hypot(x - rec.prevX, z - rec.prevZ) / safeDt : 0;
        const hasVel = typeof st.vx === 'number' && isFinite(st.vx) && typeof st.vz === 'number' && isFinite(st.vz);
        const velMps = hasVel ? Math.hypot(st.vx, st.vz) : dispMps;
        let speedKmh;
        if (typeof st.speedKmh === 'number' && isFinite(st.speedKmh)) {
          speedKmh = Math.abs(st.speedKmh);
        } else if (velMps > 0.15) {
          speedKmh = velMps * 3.6;
        } else if (typeof st.speed === 'number' && isFinite(st.speed)) {
          speedKmh = Math.abs(st.speed);
        } else {
          speedKmh = 0;
        }

        rec.prevX = x;
        rec.prevZ = z;
        rec.hasPrev = true;

        const steerAngle =
          typeof st.steerAngle === 'number' && isFinite(st.steerAngle)
            ? st.steerAngle
            : (typeof st.steer === 'number' && isFinite(st.steer) ? st.steer : 0);

        let wheelSpin;
        if (typeof st.wheelSpin === 'number' && isFinite(st.wheelSpin)) {
          wheelSpin = st.wheelSpin;
          rec.wheelSpinAccum = wheelSpin;
        } else {
          rec.wheelSpinAccum += ((speedKmh / 3.6) / 0.34) * safeDt;
          wheelSpin = rec.wheelSpinAccum;
        }
        const rearWheelSpin =
          typeof st.rearWheelSpin === 'number' && isFinite(st.rearWheelSpin)
            ? st.rearWheelSpin
            : wheelSpin;

        const brake = typeof st.brake === 'boolean' ? (st.brake ? 1 : 0) : (Number(st.brake) || 0);
        const handbrake = typeof st.handbrake === 'boolean' ? (st.handbrake ? 1 : 0) : (Number(st.handbrake) || 0);
        const driftNum = typeof st.drift === 'boolean' ? (st.drift ? 1 : 0) : (Number(st.drift) || 0);
        const isDrifting = !!(st.isDrifting || driftNum > 0.25);

        rec.flameTimer = Math.max(0, rec.flameTimer - safeDt);
        if (st.exhaustPop || st.popTriggered) {
          rec.flameTimer = Math.max(rec.flameTimer, 0.14);
        }
        if (typeof st.flameTimer === 'number' && isFinite(st.flameTimer) && st.flameTimer > rec.flameTimer) {
          rec.flameTimer = st.flameTimer;
        }

        const safeX = isFinite(x) ? x : 0;
        const safeY = isFinite(y) ? y : 0;
        const safeZ = isFinite(z) ? z : 0;
        const safeHeading = isFinite(heading) ? heading : 0;
        const safeSpeedKmh = isFinite(speedKmh) ? speedKmh : 0;
        const sinH = Math.sin(safeHeading);
        const cosH = Math.cos(safeHeading);
        const vLongRaw = hasVel ? (st.vx * sinH + st.vz * cosH) : (safeSpeedKmh / 3.6);
        const vLatRaw = hasVel ? (-st.vx * cosH + st.vz * sinH) : 0;

        const p = rec.physProxy;
        p.x = safeX;
        p.y = safeY;
        p.z = safeZ;
        p.heading = safeHeading;
        p.vLong = isFinite(vLongRaw) ? vLongRaw : 0;
        p.vLat = isFinite(vLatRaw) ? vLatRaw : 0;
        p.longG = 0;
        p.pitch = typeof st.pitch === 'number' && isFinite(st.pitch) ? st.pitch : (brake > 0.15 && safeSpeedKmh > 15 ? 0.024 * Math.min(1, brake) : 0);
        p.roll = typeof st.roll === 'number' && isFinite(st.roll) ? st.roll : Math.max(-0.045, Math.min(0.045, steerAngle * Math.min(1, safeSpeedKmh / 110) * 0.11));
        p.slopePitch = isFinite(slopePitch) ? slopePitch : 0;
        p.slopeRoll = 0;
        p.steerAngle = steerAngle;
        p.wheelSpin = wheelSpin;
        p.rearWheelSpin = rearWheelSpin;
        p.brake = brake;
        p.handbrake = handbrake;
        p.handbrakeBlend = typeof st.handbrakeBlend === 'number' ? st.handbrakeBlend : handbrake;
        p.isDrifting = isDrifting;
        p.rearSlip = isDrifting ? Math.max(1.0, driftNum * 1.4) : 0;
        p.longWheelspin = Number(st.longWheelspin) || 0;
        p.flameTimer = rec.flameTimer;
        p.collisionGhostTimer = Number(st.collisionGhostTimer) || 0;
        p.surface = surface;
        p._speedKmh = safeSpeedKmh;
        p.track = this.currentTrack || null;
        if (!p.trackInfo || !p.trackInfo.centerPoint || !p.trackInfo.tangent) {
          p.trackInfo = {
            index: 0,
            s: 0,
            centerPoint: { x: safeX, y: safeY, z: safeZ },
            tangent: { x: sinH, y: 0, z: cosH }
          };
        }
        if (trackQuery && trackQuery.centerPoint) {
          const qIdx = isFinite(trackQuery.index) ? trackQuery.index : 0;
          p.splineIndex = qIdx;
          p.trackInfo.index = qIdx;
          p.trackInfo.s = isFinite(trackQuery.s) ? trackQuery.s : 0;
          p.trackInfo.centerPoint.x = isFinite(trackQuery.centerPoint.x) ? trackQuery.centerPoint.x : safeX;
          p.trackInfo.centerPoint.y = isFinite(trackQuery.centerPoint.y) ? trackQuery.centerPoint.y : safeY;
          p.trackInfo.centerPoint.z = isFinite(trackQuery.centerPoint.z) ? trackQuery.centerPoint.z : safeZ;
          if (trackQuery.tangent) {
            p.trackInfo.tangent.x = isFinite(trackQuery.tangent.x) ? trackQuery.tangent.x : sinH;
            p.trackInfo.tangent.y = isFinite(trackQuery.tangent.y) ? trackQuery.tangent.y : 0;
            p.trackInfo.tangent.z = isFinite(trackQuery.tangent.z) ? trackQuery.tangent.z : cosH;
          }
          rec._trackInfoFresh = true;
        } else {
          p.splineIndex = typeof rec.hintIndex === 'number' && isFinite(rec.hintIndex) ? rec.hintIndex : 0;
          p.trackInfo.index = p.splineIndex;
          p.trackInfo.centerPoint.x = safeX;
          p.trackInfo.centerPoint.y = safeY;
          p.trackInfo.centerPoint.z = safeZ;
          p.trackInfo.tangent.x = sinH;
          p.trackInfo.tangent.y = 0;
          p.trackInfo.tangent.z = cosH;
          rec._trackInfoFresh = false;
        }

        this.syncCarMesh(
          rec.mesh,
          p,
          safeDt,
          emitFx && isVisible ? { id: 'remote_' + key } : null
        );
      }

      if (seenIds) {
        Array.from(this.remoteCars.keys()).forEach((key) => {
          if (!seenIds.has(key)) {
            const rec = this.remoteCars.get(key);
            if (rec && rec.mesh && rec.mesh.root) {
              this.scene.remove(rec.mesh.root);
              disposeObject3D(rec.mesh.root);
            }
            this.remoteCars.delete(key);
            this._cleanupRemoteFxKeys(key);
          }
        });
      }
    }

    getRemoteCarProxy(peerId) {
      if (!this.remoteCars || peerId === undefined || peerId === null) return null;
      const rec = this.remoteCars.get(String(peerId));
      if (!rec || !rec.physProxy) return null;
      const p = rec.physProxy;
      p.x = isFinite(p.x) ? p.x : 0;
      p.y = isFinite(p.y) ? p.y : 0;
      p.z = isFinite(p.z) ? p.z : 0;
      p.heading = isFinite(p.heading) ? p.heading : 0;
      p.vLong = isFinite(p.vLong) ? p.vLong : 0;
      p.vLat = isFinite(p.vLat) ? p.vLat : 0;
      p.longG = isFinite(p.longG) ? p.longG : 0;
      p.pitch = isFinite(p.pitch) ? p.pitch : 0;
      p.roll = isFinite(p.roll) ? p.roll : 0;
      p.slopePitch = isFinite(p.slopePitch) ? p.slopePitch : 0;
      p._speedKmh = isFinite(p._speedKmh) ? p._speedKmh : 0;
      p.track = this.currentTrack || null;
      if (!p.trackInfo || !p.trackInfo.centerPoint || !p.trackInfo.tangent) {
        p.trackInfo = {
          index: typeof rec.hintIndex === 'number' && isFinite(rec.hintIndex) ? rec.hintIndex : 0,
          s: 0,
          centerPoint: { x: p.x, y: p.y, z: p.z },
          tangent: { x: Math.sin(p.heading), y: 0, z: Math.cos(p.heading) }
        };
      }
      if (!rec._trackInfoFresh && this.currentTrack && typeof this.currentTrack.query === 'function') {
        const q = this._tmpRemoteQueryOut
          ? this.currentTrack.query(p.x, p.z, rec.hintIndex, this._tmpRemoteQueryOut)
          : this.currentTrack.query(p.x, p.z, rec.hintIndex);
        if (q && q.centerPoint) {
          if (!this._tmpRemoteQueryOut && q.tangent && q.right) {
            this._tmpRemoteQueryOut = {
              index: q.index,
              s: q.s,
              centerPoint: { x: q.centerPoint.x, y: q.centerPoint.y, z: q.centerPoint.z },
              tangent: { x: q.tangent.x, y: q.tangent.y, z: q.tangent.z },
              right: { x: q.right.x, y: q.right.y || 0, z: q.right.z }
            };
          }
          const qIdx = isFinite(q.index) ? q.index : 0;
          rec.hintIndex = qIdx;
          p.splineIndex = qIdx;
          p.trackInfo.index = qIdx;
          p.trackInfo.s = isFinite(q.s) ? q.s : 0;
          p.trackInfo.centerPoint.x = isFinite(q.centerPoint.x) ? q.centerPoint.x : p.x;
          p.trackInfo.centerPoint.y = isFinite(q.centerPoint.y) ? q.centerPoint.y : p.y;
          p.trackInfo.centerPoint.z = isFinite(q.centerPoint.z) ? q.centerPoint.z : p.z;
          if (q.tangent) {
            p.trackInfo.tangent.x = isFinite(q.tangent.x) ? q.tangent.x : Math.sin(p.heading);
            p.trackInfo.tangent.y = isFinite(q.tangent.y) ? q.tangent.y : 0;
            p.trackInfo.tangent.z = isFinite(q.tangent.z) ? q.tangent.z : Math.cos(p.heading);
          }
          rec._trackInfoFresh = true;
        }
      }
      if (!isFinite(p.trackInfo.centerPoint.y)) p.trackInfo.centerPoint.y = p.y;
      return p;
    }

    _updateOneNameTag(meshObj) {
      if (!meshObj || !meshObj.nameTagSprite || !meshObj._nameTagMeta) return;
      const sprite = meshObj.nameTagSprite;
      if (this.garageMode || !meshObj.root || !meshObj.root.visible) {
        sprite.visible = false;
        return;
      }
      const meta = meshObj._nameTagMeta;
      this._tmpTagWorldPos.set(
        meshObj.root.position.x,
        meshObj.root.position.y + meta.baseY,
        meshObj.root.position.z
      );
      const dist = this.camera.position.distanceTo(this._tmpTagWorldPos);
      if (dist > 310 || dist < 1.2) {
        sprite.visible = false;
        return;
      }
      sprite.visible = true;
      const distScale = Math.max(0.85, Math.min(2.8, 0.68 + dist * 0.016));
      sprite.scale.set(meta.baseW * distScale, meta.baseH * distScale, 1);
      sprite.position.y = meta.baseY + Math.min(2.6, Math.max(0, (dist - 16) * 0.014));
      if (sprite.material) {
        let opacity = 1.0;
        if (dist > 220) {
          opacity = Math.max(0, 1 - (dist - 220) / 90);
        } else if (dist < 3.5) {
          opacity = Math.max(0.25, (dist - 1.2) / 2.3);
        }
        sprite.material.opacity = opacity;
      }
    }

    _updateNameTagSprites() {
      if (this.ghostCar && this.ghostCar.nameTagSprite) {
        this._updateOneNameTag(this.ghostCar);
      }
      if (this.remoteCars && this.remoteCars.size > 0) {
        this.remoteCars.forEach((rec) => {
          if (rec && rec.mesh) this._updateOneNameTag(rec.mesh);
        });
      }
      if (this.aiCars && this.aiCars.length > 0) {
        for (let i = 0; i < this.aiCars.length; i++) {
          if (this.aiCars[i] && this.aiCars[i].nameTagSprite) {
            this._updateOneNameTag(this.aiCars[i]);
          }
        }
      }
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

    orbitOverviewCamera(dx, dy) {
      if (this.overviewTargetYawOffset === undefined) this.overviewTargetYawOffset = 0.38;
      if (this.overviewTargetPitch === undefined) this.overviewTargetPitch = 0.62;
      this.overviewTargetYawOffset -= (Number(dx) || 0) * 0.0072;
      this.overviewTargetPitch = Math.max(
        0.18,
        Math.min(1.42, this.overviewTargetPitch + (Number(dy) || 0) * 0.0056)
      );
    }

    zoomOverviewCamera(deltaY) {
      const norm = Math.max(-1.6, Math.min(1.6, (Number(deltaY) || 0) / 120));
      const factor = Math.pow(1.13, norm);
      this.overviewTargetZoom = Math.max(0.28, Math.min(3.5, (this.overviewTargetZoom || 1.0) * factor));
      return this.getOverviewZoomScale();
    }

    resetOverviewCamera() {
      this.overviewTargetZoom = 1.0;
      this.overviewTargetYawOffset = 0.38;
      this.overviewTargetPitch = 0.62;
      return 1.0;
    }

    getOverviewZoomScale() {
      return Number((1 / Math.max(0.2, this.overviewTargetZoom || 1.0)).toFixed(2));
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

      if (this.overviewZoom === undefined) this.overviewZoom = 1.0;
      if (this.overviewTargetZoom === undefined) this.overviewTargetZoom = 1.0;
      if (this.overviewYawOffset === undefined) this.overviewYawOffset = 0.38;
      if (this.overviewTargetYawOffset === undefined) this.overviewTargetYawOffset = 0.38;
      if (this.overviewPitch === undefined) this.overviewPitch = 0.62;
      if (this.overviewTargetPitch === undefined) this.overviewTargetPitch = 0.62;

      const smoothK = 1 - Math.exp(-dt * 11);
      this.overviewZoom += (this.overviewTargetZoom - this.overviewZoom) * smoothK;
      this.overviewYawOffset += (this.overviewTargetYawOffset - this.overviewYawOffset) * smoothK;
      this.overviewPitch += (this.overviewTargetPitch - this.overviewPitch) * smoothK;

      const zScale = this.overviewZoom;
      const baseHeight = Math.max(18, Math.min(48, 16 + spread * 0.42));
      const baseBackDist = Math.max(24, Math.min(62, 22 + spread * 0.55));
      const baseRadius = Math.hypot(baseHeight, baseBackDist);
      const radius = Math.max(9.5, Math.min(265, baseRadius * zScale));
      const height = Math.max(3.2, Math.sin(this.overviewPitch) * radius);
      const backDist = Math.max(3.0, Math.cos(this.overviewPitch) * radius);

      const targetYaw = Math.atan2(avgSin, avgCos) + this.overviewYawOffset;
      let yawDelta = targetYaw - this.camYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      this.camYaw += yawDelta * (1 - Math.exp(-dt * 6.5));

      const desiredPos = (this._tmpOvPos || (this._tmpOvPos = new THREE.Vector3())).set(
        cx - Math.sin(this.camYaw) * backDist,
        cy + height,
        cz - Math.cos(this.camYaw) * backDist
      );
      const desiredLook = (this._tmpOvLook || (this._tmpOvLook = new THREE.Vector3())).set(cx, cy + 1.0, cz);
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
      if (meshObj.aeroAnchors) {
        phys._aeroAnchors = meshObj.aeroAnchors;
      }
      meshObj.root.position.set(phys.x, phys.y, phys.z);
      meshObj.root.rotation.y = phys.heading;

      const isGar = this.garageMode && meshObj === this.playerCar;
      if (isGar) {
        meshObj.bodyTilt.rotation.x = phys.pitch || 0;
        meshObj.bodyTilt.rotation.z = -(phys.roll || 0);
        if (this.garageGroup) {
          this.garageGroup.position.set(phys.x, phys.y, phys.z);
          this.garageGroup.rotation.y = phys.heading;
        }
      } else {
        meshObj.bodyTilt.rotation.x = phys.pitch + (phys.slopePitch || 0);
        meshObj.bodyTilt.rotation.z = -(phys.roll + (phys.slopeRoll || 0));
      }

      const wBaseY = meshObj.wheelBaseY !== undefined ? meshObj.wheelBaseY : 0.335;
      const offs = isGar ? null : phys.wheelOffsetY;
      const dynC = isGar ? null : phys.wheelCamberDyn;
      if (meshObj.wheelPivots) {
        for (let i = 0; i < meshObj.wheelPivots.length; i++) {
          const stY = offs && offs[i] !== undefined ? offs[i] : 0;
          meshObj.wheelPivots[i].position.y = wBaseY + stY;
        }
      }
      if (meshObj.camberGroups) {
        const bCam = meshObj.baseCamberRad || 0;
        for (let i = 0; i < meshObj.camberGroups.length; i++) {
          const cg = meshObj.camberGroups[i];
          const extraC = dynC && dynC[i] !== undefined ? dynC[i] : 0;
          cg.grp.rotation.z = cg.side * (bCam + extraC);
        }
      }
      if (meshObj.suspLinks && meshObj.suspLinks.length > 0) {
        for (let i = 0; i < meshObj.suspLinks.length; i++) {
          const sl = meshObj.suspLinks[i];
          const stY = offs && offs[sl.wIdx] !== undefined ? offs[sl.wIdx] : 0;
          const armAngle = Math.atan2(stY, Math.max(0.18, sl.armSpan));
          sl.lowerPivot.rotation.z = sl.side * armAngle;
          if (sl.upperPivot) sl.upperPivot.rotation.z = sl.side * armAngle * 1.12;
          const strutSpan = Math.max(0.12, (sl.towerY - (sl.baseHubY + stY)));
          sl.strutGrp.scale.y = strutSpan / 0.27;
        }
      }
      if (meshObj.rearSolidAxleGrp) {
        const oL = offs && offs[2] !== undefined ? offs[2] : 0;
        const oR = offs && offs[3] !== undefined ? offs[3] : 0;
        meshObj.rearSolidAxleGrp.position.y = wBaseY + (oL + oR) * 0.5;
        meshObj.rearSolidAxleGrp.rotation.z = isGar ? 0 : (phys.rearAxleRoll || 0);
      }

      for (let i = 0; i < meshObj.frontPivots.length; i++) {
        meshObj.frontPivots[i].rotation.y = -phys.steerAngle;
      }
      for (let i = 0; i < meshObj.spinGroups.length; i++) {
        meshObj.spinGroups[i].rotation.x = i < 2 ? phys.wheelSpin : phys.rearWheelSpin;
      }

      const effW = this.effectiveWeather || this.weatherPreset || 'track';
      const isNightOrRain = !isGar && (effW === 'night' || effW === 'rain');

      if (meshObj.contactShadow) {
        let airH = 0;
        if (!isGar) {
          if (typeof phys.heightOffset === 'number' && isFinite(phys.heightOffset)) {
            airH = Math.max(0, Math.min(3.0, phys.heightOffset));
          } else if (phys.airborne && phys.track) {
            const trY =
              phys.track.isOpenArena && phys.track.sampleHeight
                ? phys.track.sampleHeight(phys.x, phys.z)
                : (phys.trackInfo && phys.trackInfo.centerPoint ? phys.trackInfo.centerPoint.y : phys.y);
            airH = Math.max(0, Math.min(3.0, phys.y - trY));
          }
        }
        const avgSusp = offs
          ? ((offs[0] || 0) + (offs[1] || 0) + (offs[2] || 0) + (offs[3] || 0)) * 0.25
          : 0;
        const liftNorm = Math.max(0, Math.min(1, airH / 1.4));
        const compNorm = Math.max(-0.5, Math.min(1, avgSusp / 0.09));
        const sW = 1.0 + liftNorm * 0.24 - compNorm * 0.04;
        const sL = 1.0 + liftNorm * 0.18 - compNorm * 0.03;
        meshObj.contactShadow.scale.set(sW, sL, 1);
        meshObj.contactShadow.position.y = (meshObj.contactShadowBaseY || 0.032) - airH;
        if (meshObj.contactShadow.material) {
          const baseOp = isGar ? 0.96 : 0.94;
          meshObj.contactShadow.material.opacity = Math.max(
            0.22,
            Math.min(1.0, baseOp - liftNorm * 0.58 + compNorm * 0.08)
          );
        }
      }

      if (meshObj.headlightBeam) {
        const wantBeam = isNightOrRain && !this.garageMode;
        if (meshObj.headlightBeam.visible !== wantBeam) {
          meshObj.headlightBeam.visible = wantBeam;
        }
      }

      if (meshObj.brakeLightMat && !meshObj.brakeLightMat.transparent) {
        const braking = !isGar && (phys.brake > 0.1 || (phys.handbrake || 0) > 0.1 || (phys.handbrakeBlend || 0) > 0.15);
        const idleGlow = effW === 'night' ? 0.62 : effW === 'rain' ? 0.45 : 0.12;
        const brakeGlow = effW === 'night' ? 1.95 : effW === 'rain' ? 1.70 : 1.35;
        meshObj.brakeLightMat.emissiveIntensity = braking ? brakeGlow : idleGlow;
        if (meshObj.brakeLightMat.emissive && meshObj.brakeLightMat.emissive.setHex) {
          meshObj.brakeLightMat.emissive.setHex(
            braking ? 0xff050a : isNightOrRain ? 0xb91c1c : 0x660003
          );
        }
        if (meshObj.brakeLightMat.color && meshObj.brakeLightMat.color.setHex) {
          meshObj.brakeLightMat.color.setHex(
            braking ? 0x85030a : isNightOrRain ? 0x450a0a : 0x240204
          );
        }
      }

      // Visual semi-transparent pulse during 2.0s post-collision ghosting (always restored cleanly in garage!)
      if (meshObj.bodyMat) {
        const isColGhosted = !this.garageMode && (phys.collisionGhostTimer || 0) > 0;
        if (isColGhosted) {
          if (!meshObj._colGhostVisual) {
            meshObj._colGhostVisual = true;
            meshObj.bodyMat.transparent = true;
            meshObj.bodyMat.needsUpdate = true;
          }
          const pulse = 0.46 + 0.16 * Math.sin(performance.now() * 0.022);
          meshObj.bodyMat.opacity = pulse;
        } else if (meshObj._colGhostVisual || meshObj.bodyMat.opacity < 0.999) {
          meshObj._colGhostVisual = false;
          meshObj.bodyMat.transparent = false;
          meshObj.bodyMat.opacity = 1.0;
          meshObj.bodyMat.needsUpdate = true;
        }
      }

      if (meshObj.exhaustFlames && meshObj.exhaustFlames.length > 0) {
        const ft = phys.flameTimer || 0;
        const showFlame = ft > 0;
        if (showFlame) {
          const env = Math.max(0.35, Math.min(1.0, ft / 0.14));
          const nightBoost = isNightOrRain ? 1.15 : 1.0;
          if (meshObj.flameOuterMat) {
            meshObj.flameOuterMat.opacity = Math.min(1.0, (0.62 + 0.34 * env) * nightBoost);
          }
          if (meshObj.flameInnerMat) {
            meshObj.flameInnerMat.opacity = Math.min(1.0, (0.72 + 0.28 * env) * nightBoost);
          }
          for (let i = 0; i < meshObj.exhaustFlames.length; i++) {
            const fg = meshObj.exhaustFlames[i];
            fg.visible = true;
            const flick = (0.76 + Math.random() * 0.82) * (0.65 + 0.50 * env);
            const xy = (0.82 + Math.random() * 0.38) * (0.75 + 0.32 * env);
            fg.scale.set(xy, xy, flick);
          }
        } else {
          for (let i = 0; i < meshObj.exhaustFlames.length; i++) {
            if (meshObj.exhaustFlames[i].visible) meshObj.exhaustFlames[i].visible = false;
          }
        }
      }

      if (emitFx) {
        this.skidmarks.emitForCar(
          emitFx.id,
          phys,
          meshObj.rearOffsetX,
          meshObj.rearOffsetZ,
          meshObj.frontOffsetZ
        );
        const isAiCar = !!(meshObj.isAI || (typeof emitFx.id === 'string' && emitFx.id.indexOf('ai_') === 0));
        if (!(this.lowSpecMode && isAiCar)) {
          this.smoke.emitForCar(
            dt,
            phys,
            meshObj.rearOffsetX,
            meshObj.rearOffsetZ,
            emitFx.id,
            meshObj.frontOffsetZ,
            isAiCar
          );
        }
      }
    }

    updateGhost(sample) {
      if (!this.ghostCar) return;
      if (!sample) {
        this.ghostCar.root.visible = false;
        if (this.ghostCar.nameTagSprite) {
          this.ghostCar.nameTagSprite.visible = false;
        }
        return;
      }
      this.ghostCar.root.visible = true;
      if (this.ghostCar.nameTagSprite && !this.garageMode) {
        this.ghostCar.nameTagSprite.visible = true;
      }
      this.ghostCar.root.position.set(sample.x || 0, sample.y || 0, sample.z || 0);
      const heading = typeof sample.heading === 'number' ? sample.heading : (sample.h || 0);
      this.ghostCar.root.rotation.y = heading;
      this.ghostCar.bodyTilt.rotation.x = sample.pitch || 0;
      this.ghostCar.bodyTilt.rotation.z = -(sample.roll || 0);
      if (this.ghostCar.frontPivots && typeof sample.st === 'number') {
        for (let i = 0; i < this.ghostCar.frontPivots.length; i++) {
          this.ghostCar.frontPivots[i].rotation.y = sample.st;
        }
      }
    }

    setGarageDragging(isDragging) {
      this.garageDragging = !!isDragging;
      if (isDragging) {
        this.garageAutoPauseTimer = 2.6;
      } else {
        this.garageAutoPauseTimer = Math.max(this.garageAutoPauseTimer, 2.2);
      }
    }

    orbitGarageCamera(dx, dy) {
      this.garageAutoPauseTimer = 2.6;
      this.garageTargetYaw -= dx * 0.0068;
      this.garageTargetPitch = Math.max(0.06, Math.min(0.80, this.garageTargetPitch + dy * 0.0052));
    }

    zoomGarageCamera(delta) {
      this.garageAutoPauseTimer = 2.0;
      this.garageTargetDist = Math.max(3.6, Math.min(8.4, this.garageTargetDist + delta * 0.0038));
    }

    resetGarageCamera() {
      this.garageAutoPauseTimer = 2.0;
      this.garageTargetYaw = 0.62;
      this.garageTargetPitch = 0.25;
      this.garageTargetDist = 6.35;
    }

    orbitFreeCamera(dx, dy) {
      this.freeCamTargetYawOffset -= dx * 0.0072;
      this.freeCamTargetPitch = Math.max(0.05, Math.min(1.28, this.freeCamTargetPitch + dy * 0.0056));
    }

    zoomFreeCamera(deltaY) {
      const norm = Math.max(-1.6, Math.min(1.6, (Number(deltaY) || 0) / 120));
      const factor = Math.pow(1.12, norm);
      this.freeCamTargetDist = Math.max(2.6, Math.min(26.0, (this.freeCamTargetDist || 6.2) * factor));
      return this.freeCamTargetDist;
    }

    resetFreeCamera() {
      this.freeCamTargetYawOffset = 0.52;
      this.freeCamTargetPitch = 0.28;
      this.freeCamTargetDist = 6.2;
    }

    updateGarageCamera(dt, phys) {
      if (!phys) return;
      if (this.garageAutoPauseTimer > 0 && !this.garageDragging) {
        this.garageAutoPauseTimer = Math.max(0, this.garageAutoPauseTimer - dt);
      }
      if (!this.garageDragging && this.garageAutoPauseTimer <= 0) {
        // Ultra-slow showroom turntable rotation (~96 sec per full 360 deg revolution)
        this.garageTargetYaw += dt * 0.065;
      }
      const k = Math.min(1, dt * 12);
      this.garageYaw += (this.garageTargetYaw - this.garageYaw) * k;
      this.garagePitch += (this.garageTargetPitch - this.garagePitch) * k;
      this.garageDist += (this.garageTargetDist - this.garageDist) * k;

      const cosP = Math.cos(this.garagePitch);
      const horiz = this.garageDist * cosP;
      const cx = phys.x + Math.sin(this.garageYaw) * horiz;
      const cz = phys.z + Math.cos(this.garageYaw) * horiz;
      const cy = phys.y + 0.45 + Math.sin(this.garagePitch) * this.garageDist;
      this.camera.position.set(cx, Math.max(phys.y + 0.42, cy), cz);
      this.camera.lookAt(phys.x, phys.y + 0.48, phys.z);
      if (this.camera.fov !== 50) {
        this.camera.fov = 50;
        this.camera.updateProjectionMatrix();
      }
    }

    setSpeedFxLevel(level) {
      if (level === 'off' || level === 'subtle' || level === 'strong') {
        this.speedFxLevel = level;
      }
    }

    getSpeedFxScale() {
      return this.speedFxLevel === 'off' ? 0 : this.speedFxLevel === 'strong' ? 1.6 : 1.0;
    }

    _sampleTrackLookAheadY(phys, lookAheadMeters) {
      const tr = phys && phys.track;
      if (!tr) return null;
      if (tr.isOpenArena && tr.sampleHeight) {
        const wx = phys.x + Math.sin(phys.heading) * lookAheadMeters;
        const wz = phys.z + Math.cos(phys.heading) * lookAheadMeters;
        return tr.sampleHeight(wx, wz);
      }
      if (!tr.points || !tr.samples) return null;
      const idx = typeof phys.splineIndex === 'number' ? phys.splineIndex : 0;
      const n = tr.samples;
      const ds = Math.max(tr.ds || 4, 1);
      const tCur = tr.tangents && tr.tangents[idx];
      const sinH = Math.sin(phys.heading);
      const cosH = Math.cos(phys.heading);
      const forwardSign = tCur && (tCur.x * sinH + tCur.z * cosH) < 0 ? -1 : 1;
      const steps = Math.round((lookAheadMeters / ds) * forwardSign);
      const rawIdx = idx + steps;
      const targetIdx = tr.isPointToPoint
        ? Math.max(0, Math.min(n - 1, rawIdx))
        : ((rawIdx % n) + n) % n;
      return tr.points[targetIdx] ? tr.points[targetIdx].y : null;
    }

    updateRaceCamera(dt, phys, lookBack) {
      if (!phys) return;
      const sinH = Math.sin(phys.heading);
      const cosH = Math.cos(phys.heading);
      const speedKmh = phys.getSpeedKmh();
      const fxScale = this.getSpeedFxScale();

      // ================= LONG-BASELINE SLOPE TRACKING (ZERO VERTICAL HILL LAG) =================
      // Measures road grade over 24m / 48m look-ahead so short bumps don't bob the pitch,
      // while filtering only relative height offset (never absolute Y) so uphill/downhill never lags!
      const lookSign = lookBack ? -1 : 1;
      const tr = phys.track;
      const yRoadHere =
        tr && tr.isOpenArena && tr.sampleHeight
          ? tr.sampleHeight(phys.x, phys.z)
          : (phys.trackInfo && phys.trackInfo.centerPoint ? phys.trackInfo.centerPoint.y : phys.y);
      const yMid = this._sampleTrackLookAheadY(phys, 24 * lookSign);
      const yFar = this._sampleTrackLookAheadY(phys, 48 * lookSign);
      let rawSlopeGrade = 0;
      if (yMid !== null && yFar !== null) {
        const gMid = (yMid - yRoadHere) / 24;
        const gFar = (yFar - yRoadHere) / 48;
        rawSlopeGrade = gMid * 0.58 + gFar * 0.42;
      } else if (yMid !== null) {
        rawSlopeGrade = (yMid - yRoadHere) / 24;
      } else {
        rawSlopeGrade = -Math.sin(phys.slopePitch || 0) * lookSign;
      }
      if (Math.abs(rawSlopeGrade) < 0.022) rawSlopeGrade = 0;
      rawSlopeGrade = Math.max(-0.28, Math.min(0.28, rawSlopeGrade));

      const rawHopY = Math.max(-0.18, Math.min(0.55, (phys.y - yRoadHere) * 0.45));
      const rawLongG = phys.longG || 0;
      const rawAgitation = Math.max(
        0,
        Math.min(
          1,
          (phys.kerbShake || 0) * 0.85 +
            Math.max(0, Math.abs(phys.yawRate || 0) - 0.50) * 0.42 +
            Math.min(1, (phys.impactShake || 0) * 0.45)
        )
      );
      if (!this.camInit || this.prevFollowPhys !== phys) {
        this.camSlopeGrade = rawSlopeGrade;
        this.camHopY = rawHopY;
        this.camLongGSmooth = 0;
        this._camAgitation = 0;
        this._camKerbOffY = 0;
        this._camKerbOffLat = 0;
        this._lastIdealCamX = undefined;
        this._lastIdealCamZ = undefined;
        if (this._camLagVec) this._camLagVec.set(0, 0, 0);
      } else {
        this.camSlopeGrade += (rawSlopeGrade - this.camSlopeGrade) * (1 - Math.exp(-dt * 4.2));
        this.camHopY += (rawHopY - this.camHopY) * (1 - Math.exp(-dt * 5.6));
        const gRate = rawLongG >= (this.camLongGSmooth || 0) ? 4.4 : 3.2;
        this.camLongGSmooth =
          (this.camLongGSmooth || 0) + (rawLongG - (this.camLongGSmooth || 0)) * (1 - Math.exp(-dt * gRate));
        const agRate = rawAgitation >= (this._camAgitation || 0) ? 7.5 : 2.6;
        this._camAgitation =
          (this._camAgitation || 0) + (rawAgitation - (this._camAgitation || 0)) * (1 - Math.exp(-dt * agRate));
      }
      const ag = this._camAgitation || 0;
      // Zero-lag road elevation + smoothed airborne/suspension hop
      const baseRefY = yRoadHere + (this.camHopY || 0);

      // ================= CONVEX WIDE-ANGLE SPEED WARP (DAMPED ANTI-NAUSEA G) =================
      const spdNorm = Math.max(0, Math.min(1, (speedKmh - 40) / 220));
      const isChaseNear = this.cameraMode === 1;
      const isHoodCam = this.cameraMode === 2;
      const isFreeCam = this.cameraMode === 3;
      const baseFov = isHoodCam ? 68 : isFreeCam ? 56 : isChaseNear ? 60 : 58;
      const qLens =
        !isFreeCam && fxScale > 0.01 && speedKmh > 80
          ? Math.max(0, Math.min(1, (speedKmh * speedKmh - 80 * 80) / (260 * 260 - 80 * 80)))
          : 0;
      const longGVal = this.camLongGSmooth || 0;
      const accelFovPunch =
        !isFreeCam && fxScale > 0.01
          ? (longGVal >= 0 ? Math.min(3.5, longGVal * 3.1) : Math.max(-1.45, longGVal * 1.15)) * fxScale
          : 0;
      const targetFov = Math.min(
        92,
        baseFov + qLens * 18.0 * fxScale + accelFovPunch + spdNorm * (isFreeCam ? 4.5 : 3.0)
      );
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 4.6);
        this.camera.updateProjectionMatrix();
      }

      if (isHoodCam) {
        // Hood (2) camera: level horizon, clean uphill/downhill pitch
        this.prevFollowPhys = phys;
        this.camFocusOffset.set(0, 0, 0);
        const bodyPitch = (phys.slopePitch || 0) + (phys.pitch || 0) * 0.35;
        const pitchGrade = -Math.sin(bodyPitch);
        const effGrade = Math.max(-0.30, Math.min(0.30, pitchGrade * 0.55 + this.camSlopeGrade * lookSign * 0.45));

        if (lookBack) {
          const backOff = 1.4;
          this.camera.position.set(
            phys.x - sinH * backOff,
            phys.y + 1.38 - effGrade * backOff,
            phys.z - cosH * backOff
          );
          this.camera.lookAt(
            phys.x - sinH * 22,
            phys.y + 1.0 - effGrade * 22,
            phys.z - cosH * 22
          );
        } else {
          const targetHoodSurge =
            longGVal >= 0 ? -Math.min(0.072, longGVal * 0.058) : Math.min(0.046, -longGVal * 0.038);
          this.camHoodLongOff =
            (this.camHoodLongOff || 0) +
            (targetHoodSurge - (this.camHoodLongOff || 0)) * (1 - Math.exp(-dt * 5.0));
          const fwdOff = 0.4 + this.camHoodLongOff;
          const lookDist = 20;
          this.camera.position.set(
            phys.x + sinH * fwdOff,
            phys.y + 1.32 + effGrade * fwdOff,
            phys.z + cosH * fwdOff
          );
          this.camera.lookAt(
            phys.x + sinH * lookDist,
            phys.y + 1.08 + effGrade * lookDist,
            phys.z + cosH * lookDist
          );
        }
      } else if (isFreeCam) {
        // Free Camera (3): 360-deg mouse-drag orbit + mouse-wheel zoom around the live driving car!
        const vxWorld = phys.vLong * sinH - phys.vLat * cosH;
        const vzWorld = phys.vLong * cosH + phys.vLat * sinH;
        const velAngle =
          speedKmh > 16 && phys.vLong > 2.5 ? Math.atan2(vxWorld, vzWorld) : phys.heading;
        let diff = velAngle - phys.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const targetBaseYaw = phys.heading + diff * 0.25;

        const orbLerp = 1 - Math.exp(-dt * 14.0);
        this.freeCamYawOffset += (this.freeCamTargetYawOffset - this.freeCamYawOffset) * orbLerp;
        this.freeCamPitch += (this.freeCamTargetPitch - this.freeCamPitch) * orbLerp;
        this.freeCamDist += (this.freeCamTargetDist - this.freeCamDist) * orbLerp;

        if (!this.camInit || this.prevFollowPhys !== phys) {
          this.camYaw = targetBaseYaw;
          this.camFocusOffset.set(0, 0, 0);
          this.camInit = true;
        } else {
          let yawDelta = targetBaseYaw - this.camYaw;
          while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
          while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
          this.camYaw += yawDelta * (1 - Math.exp(-dt * 8.5));
          this.camFocusOffset.multiplyScalar(Math.exp(-dt * 8.5));
        }
        this.prevFollowPhys = phys;

        const orbYaw = this.camYaw + this.freeCamYawOffset + (lookBack ? Math.PI : 0);
        const cosP = Math.cos(this.freeCamPitch);
        const horiz = this.freeCamDist * cosP;
        const camX = phys.x - Math.sin(orbYaw) * horiz;
        const camZ = phys.z - Math.cos(orbYaw) * horiz;
        let desiredY = baseRefY + 0.72 + Math.sin(this.freeCamPitch) * this.freeCamDist;
        let groundFloorY = Math.min(phys.y, baseRefY) + 0.36;
        if (tr && tr.isOpenArena && tr.sampleHeight) {
          groundFloorY = Math.max(groundFloorY, tr.sampleHeight(camX, camZ) + 0.36);
        }
        desiredY = Math.max(desiredY, groundFloorY);

        this.camPos.set(camX + this.camFocusOffset.x, desiredY + this.camFocusOffset.y, camZ + this.camFocusOffset.z);
        this.camLook.set(phys.x, baseRefY + 0.75, phys.z);
        this.camera.position.copy(this.camPos);
        this.camera.lookAt(this.camLook);
      } else {
        // Chase Near (1 - Default) or Chase Far (0)
        // Anti-motion-sickness (zero horizon roll, zero aero shake, zero shift kick)
        // + Intuitive 36% velocity-angle blend so slip angle & corner exit read naturally!
        const vxWorld = phys.vLong * sinH - phys.vLat * cosH;
        const vzWorld = phys.vLong * cosH + phys.vLat * sinH;
        const velAngle =
          speedKmh > 16 && phys.vLong > 2.5
            ? Math.atan2(vxWorld, vzWorld)
            : phys.heading;

        let diff = velAngle - phys.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const targetCamYaw = phys.heading + diff * 0.36;

        // Chase Near pulled slightly closer & lower (4.95m / 1.98m) for crisp, sporty intuitiveness
        const dist = this.cameraMode === 0 ? 7.6 : 4.95;
        const baseHeight = this.cameraMode === 0 ? 2.85 : 1.98;

        // Smooth relative vertical height offset for uphill/downhill (zero absolute Y lag!)
        const slopeHeightOffset =
          this.camSlopeGrade >= 0
            ? -this.camSlopeGrade * dist * 0.36
            : -this.camSlopeGrade * dist * 0.52;
        const targetHeightRel = Math.max(1.32, baseHeight + slopeHeightOffset);

        if (!this.camInit || (!this.prevFollowPhys && Math.hypot(this.camPos.x - phys.x, this.camPos.z - phys.z) > 85)) {
          this.camYaw = targetCamYaw;
          this.camHeightRel = targetHeightRel;
          this.camLongHeightOff = 0;
          this.camHeightY = baseRefY + targetHeightRel;
          this.camDistOff = 0;
          this.camFocusOffset.set(0, 0, 0);
          this.camInit = true;
        } else {
          if (this.prevFollowPhys && this.prevFollowPhys !== phys) {
            const oldPosX = this.camPos.x;
            const oldPosY = this.camPos.y;
            const oldPosZ = this.camPos.z;
            this.camYaw = targetCamYaw;
            this.camHeightRel = targetHeightRel;
            this.camHeightY = baseRefY + this.camHeightRel;
            this.camFocusOffset.set(
              oldPosX - (phys.x - Math.sin(this.camYaw) * dist),
              oldPosY - this.camHeightY,
              oldPosZ - (phys.z - Math.cos(this.camYaw) * dist)
            );
          } else {
            let yawDelta = targetCamYaw - this.camYaw;
            while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
            while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
            const yawTrackRate = 9.4 - ag * 4.2;
            this.camYaw += yawDelta * (1 - Math.exp(-dt * yawTrackRate));
            if (this.camHeightRel === undefined) this.camHeightRel = targetHeightRel;
            const heightTrackRate = 7.2 - ag * 2.5;
            this.camHeightRel += (targetHeightRel - this.camHeightRel) * (1 - Math.exp(-dt * heightTrackRate));
            const distScale = dist / 5.0;
            const targetDistOff =
              (longGVal >= 0 ? Math.min(0.60, longGVal * 0.48) : Math.max(-0.29, longGVal * 0.22)) *
              distScale;
            const distRate = targetDistOff >= this.camDistOff ? 4.9 : 3.5;
            this.camDistOff += (targetDistOff - this.camDistOff) * (1 - Math.exp(-dt * distRate));
            const targetLongHOff =
              longGVal >= 0 ? -Math.min(0.064, longGVal * 0.050) : Math.min(0.056, -longGVal * 0.044);
            this.camLongHeightOff =
              (this.camLongHeightOff || 0) +
              (targetLongHOff - (this.camLongHeightOff || 0)) * (1 - Math.exp(-dt * 4.4));
            this.camHeightY = baseRefY + this.camHeightRel + this.camLongHeightOff;
            this.camFocusOffset.multiplyScalar(Math.exp(-dt * 8.5));
          }
        }
        this.prevFollowPhys = phys;

        const effDist = dist + this.camDistOff;
        const sinCam = Math.sin(this.camYaw);
        const cosCam = Math.cos(this.camYaw);
        if (lookBack) {
          this.camera.position.set(
            phys.x + sinCam * effDist,
            this.camHeightY,
            phys.z + cosCam * effDist
          );
          this.camera.lookAt(
            phys.x - sinCam * 14,
            baseRefY + 1.0 + this.camSlopeGrade * 14 * 0.85,
            phys.z - cosCam * 14
          );
        } else {
          const yBehind = this._sampleTrackLookAheadY(phys, -effDist);
          const safeCamY =
            yBehind !== null ? Math.max(this.camHeightY, yBehind + 1.24) : this.camHeightY;

          // Subtle G-force lateral chase offset (horizon roll stays strictly 0; 0 when speedFxLevel === 'off')
          const rawLatG = Math.max(-2.5, Math.min(2.5, phys.latG || 0));
          const latGRate = ag > 0.25 ? 3.1 : 4.5;
          this._camLatGSmooth =
            (this._camLatGSmooth || 0) + (rawLatG - (this._camLatGSmooth || 0)) * (1 - Math.exp(-dt * latGRate));
          const latShift = Math.max(-0.34, Math.min(0.34, this._camLatGSmooth * 0.18)) * fxScale;
          const camRightX = -cosCam;
          const camRightZ = sinCam;

          const idealCamX = phys.x - sinCam * effDist + camRightX * latShift;
          const idealCamZ = phys.z - cosCam * effDist + camRightZ * latShift;

          // Gentle elastic trailing lag during kerb chatter / violent yaw snaps (clamped so car stays framed)
          if (!this._camLagVec) this._camLagVec = new THREE.Vector3();
          if (this._lastIdealCamX === undefined || Math.hypot(idealCamX - this._lastIdealCamX, idealCamZ - this._lastIdealCamZ) > 12) {
            this._camLagVec.set(0, 0, 0);
          } else if (ag > 0.05) {
            const dxStep = idealCamX - this._lastIdealCamX;
            const dzStep = idealCamZ - this._lastIdealCamZ;
            // Absorb a small fraction of lateral jolts relative to camera forward direction
            const latStep = dxStep * camRightX + dzStep * camRightZ;
            const absorb = Math.min(0.45, ag * 0.42);
            this._camLagVec.x -= camRightX * latStep * absorb;
            this._camLagVec.z -= camRightZ * latStep * absorb;
            const lagLen = Math.hypot(this._camLagVec.x, this._camLagVec.z);
            const maxLag = 0.34;
            if (lagLen > maxLag) {
              const s = maxLag / lagLen;
              this._camLagVec.x *= s;
              this._camLagVec.z *= s;
            }
          }
          this._lastIdealCamX = idealCamX;
          this._lastIdealCamZ = idealCamZ;
          const lagDecay = Math.exp(-dt * (10.8 - ag * 4.8));
          this._camLagVec.x *= lagDecay;
          this._camLagVec.z *= lagDecay;

          this.camPos.set(
            idealCamX + this._camLagVec.x + this.camFocusOffset.x,
            safeCamY + this.camFocusOffset.y,
            idealCamZ + this._camLagVec.z + this.camFocusOffset.z
          );
          // Mode-specific look distance: Near=6.6m (-4.9° downward), Far=9.2m (-6.1° downward)
          const lookFwdDist = isChaseNear ? 6.6 : 9.2;
          const lookYBase = isChaseNear ? 0.98 : 1.05;
          const lookYSlope = this.camSlopeGrade * lookFwdDist * 0.88;
          const lookYLongOff =
            longGVal >= 0 ? Math.min(0.095, longGVal * 0.078) : Math.max(-0.075, longGVal * 0.062);
          this.camLook.set(
            phys.x + sinCam * lookFwdDist + camRightX * (latShift * 0.25) + this._camLagVec.x * 0.28,
            baseRefY + lookYBase + lookYSlope + lookYLongOff,
            phys.z + cosCam * lookFwdDist + camRightZ * (latShift * 0.25) + this._camLagVec.z * 0.28
          );

          this.camera.position.copy(this.camPos);
          this.camera.lookAt(this.camLook);
        }
      }

      // 3D Airflow Streak & Wingtip Vortex FX (visual speed sense without camera dizziness)
      if (this.airflow && !this.lowSpecMode) {
        this.airflow.update(dt, phys, !this.garageMode && !lookBack, fxScale);
      }

      // Weighty vertical touchdown recoil & damped chassis rumble on jump landings
      if ((phys.landingCamDip || 0) > 0.001 || (phys.landingCamShake || 0) > 0.005) {
        const dip = phys.landingCamDip || 0;
        const lSk = phys.landingCamShake || 0;
        const lWave = Math.cos(phys.landingCamPhase || 0);
        this.camera.position.y -= dip * 0.56 + lSk * 0.028 * lWave;
        this.camera.position.x += (Math.random() - 0.5) * lSk * 0.018;
      }

      // Damped, smoothed sawtooth kerb rumble along camera local up/right (tactile, never harsh)
      let targetKerbY = 0;
      let targetKerbLat = 0;
      if ((phys.kerbShake || 0) > 0.005 && !this.garageMode) {
        const kSk = phys.kerbShake;
        const kPhase = phys.kerbPhase || 0;
        const kCamScale = fxScale > 0.01 ? Math.max(0.40, Math.min(0.95, fxScale)) : 0.22;
        targetKerbY = Math.sin(kPhase) * kSk * 0.0105 * kCamScale;
        targetKerbLat = Math.cos(kPhase * 1.37) * kSk * 0.0045 * kCamScale;
      }
      const kSmooth = 1 - Math.exp(-dt * 15.0);
      this._camKerbOffY = (this._camKerbOffY || 0) + (targetKerbY - (this._camKerbOffY || 0)) * kSmooth;
      this._camKerbOffLat = (this._camKerbOffLat || 0) + (targetKerbLat - (this._camKerbOffLat || 0)) * kSmooth;
      if (Math.abs(this._camKerbOffY) > 1e-4 || Math.abs(this._camKerbOffLat) > 1e-4) {
        const kRightX = -Math.cos(this.camYaw || phys.heading || 0);
        const kRightZ = Math.sin(this.camYaw || phys.heading || 0);
        this.camera.position.y += this._camKerbOffY;
        this.camera.position.x += kRightX * this._camKerbOffLat;
        this.camera.position.z += kRightZ * this._camKerbOffLat;
      }

      // Gentle damped collision feedback + micro impact recoil (scales with speedFxScale; 0 when 'off')
      const curImp = phys.impactShake || 0;
      if (!this._camRecoil) this._camRecoil = new THREE.Vector3();
      if (curImp > (this._lastImpactShake || 0) + 0.06 && fxScale > 0.01) {
        const impKick = Math.min(0.28, (curImp - (this._lastImpactShake || 0)) * 0.16) * fxScale;
        this._camRecoil.x += (Math.random() - 0.5) * impKick * 1.4;
        this._camRecoil.y += Math.min(0.08, impKick * 0.35);
        this._camRecoil.z += (Math.random() - 0.5) * impKick * 1.4;
      }
      this._lastImpactShake = curImp;
      if (fxScale > 0.01 && this._camRecoil.lengthSq() > 1e-6) {
        this.camera.position.add(this._camRecoil);
      }
      this._camRecoil.multiplyScalar(Math.exp(-dt * 12.0));

      if (curImp > 0.01 && fxScale > 0.01) {
        const sk = curImp * 0.10 * Math.min(1.2, fxScale);
        this.camera.position.x += (Math.random() - 0.5) * sk;
        this.camera.position.y += (Math.random() - 0.5) * sk * 0.5;
        this.camera.position.z += (Math.random() - 0.5) * sk;
      }
      // Guarantee horizon roll remains strictly 0 for anti-motion-sickness comfort
      this.camera.up.set(0, 1, 0);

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
      if (this.skidmarks) this.skidmarks.flush();
      this.smoke.update(dt);
      if (this.sparks) this.sparks.update(dt);
      if (this.rain) {
        const rainActive = !this.garageMode && (this.effectiveWeather || this.weatherPreset) === 'rain';
        this.rain.update(dt, this.camera, rainActive);
      }
      this._updateNameTagSprites();
      this.renderer.render(this.scene, this.camera);
    }
  }

  ApexGP.Renderer = {
    WorldRenderer,
    CAMERA_MODES,
    createCarMesh,
    createNameTagSprite,
    attachNameTag,
    createStudioEnvMap,
    getMaxAnisotropy: () => _maxAnisotropy
  };
})();
