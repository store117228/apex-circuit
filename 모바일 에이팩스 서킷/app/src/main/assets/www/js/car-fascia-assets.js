(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});

  // Step 2: Surface-mounted 3D fascia, embossed dark-gray grilles & real-car fog lights enabled for all 15 cars
  const ASSET_CARS = {
    gtr: true,
    mx5: true,
    gt86: true,
    s2k: true,
    wrx: true,
    avante_n: true,
    rx7: true,
    exige: true,
    boss_v8: true,
    m4: true,
    a45: true,
    gt3: true,
    huracan: true,
    hellcat: true,
    ioniq6n: true
  };

  // Distinct stylized dark-gray / gunmetal / titanium grille palettes & fog-light signatures (never pitch black!)
  const CAR_FASCIA_THEMES = {
    gtr: {
      pattern: 'honeycomb',
      bgColor: '#1b212c',
      shadowColor: '#090c12',
      meshColor: '#3a4659',
      hiColor: '#56657d',
      fogKind: 'horiz_led'
    },
    wrx: {
      pattern: 'honeycomb',
      bgColor: '#1b212b',
      shadowColor: '#090c12',
      meshColor: '#3b475a',
      hiColor: '#586780',
      accent: 'sti_red',
      badgeText: 'STI',
      badgeBg: '#e11d48',
      fogKind: 'round_rally'
    },
    boss_v8: {
      pattern: 'honeycomb',
      bgColor: '#1d222c',
      shadowColor: '#090c12',
      meshColor: '#3f4b5e',
      hiColor: '#5d6c82',
      accent: 'boss_bar',
      badgeText: '5.0',
      badgeBg: '#334155',
      fogKind: 'round_fog'
    },
    gt86: {
      pattern: 'honeycomb',
      bgColor: '#1b212a',
      shadowColor: '#080b10',
      meshColor: '#384457',
      hiColor: '#54637a',
      accent: 'center_bar',
      fogKind: 'round_fin'
    },
    mx5: {
      pattern: 'honeycomb',
      bgColor: '#1e242f',
      shadowColor: '#090c12',
      meshColor: '#3e4a5e',
      hiColor: '#5b6a82',
      accent: 'center_bar',
      fogKind: 'vert_led'
    },
    rx7: {
      pattern: 'honeycomb',
      bgColor: '#1e2531',
      shadowColor: '#090c12',
      meshColor: '#3c485c',
      hiColor: '#596880',
      accent: 'intercooler',
      fogKind: 'round_amber_combo'
    },
    hellcat: {
      pattern: 'honeycomb',
      bgColor: '#1d222b',
      shadowColor: '#080b10',
      meshColor: '#404c60',
      hiColor: '#5e6e85',
      accent: 'hellcat_bar',
      badgeText: 'SRT',
      badgeBg: '#b91c1c',
      fogKind: 'round_fog'
    },
    gt3: {
      pattern: 'slat_mesh',
      bgColor: '#1e2430',
      shadowColor: '#090c12',
      meshColor: '#424e63',
      hiColor: '#606f85',
      accent: 'gt3_cooler',
      fogKind: 'slim_top_led'
    },
    m4: {
      pattern: 'honeycomb',
      bgColor: '#1a202a',
      shadowColor: '#080b10',
      meshColor: '#3a4659',
      hiColor: '#58677e',
      accent: 'center_bar',
      fogKind: 'none'
    },
    a45: {
      pattern: 'honeycomb',
      bgColor: '#171c26',
      shadowColor: '#070a10',
      meshColor: '#364152',
      hiColor: '#56647a',
      accent: 'amg_lower',
      fogKind: 'none'
    },
    avante_n: {
      pattern: 'parametric',
      bgColor: '#1a212c',
      shadowColor: '#080b10',
      meshColor: '#374254',
      hiColor: '#526075',
      accent: 'n_red',
      badgeText: 'N',
      badgeBg: '#dc2626',
      fogKind: 'none'
    },
    ioniq6n: {
      pattern: 'parametric',
      bgColor: '#192230',
      shadowColor: '#070b12',
      meshColor: '#354861',
      hiColor: '#63a3d8',
      accent: 'n_red',
      badgeText: '6N',
      badgeBg: '#e11d48',
      fogKind: 'horiz_led'
    },
    s2k: {
      pattern: 'honeycomb',
      bgColor: '#1c232d',
      shadowColor: '#090c12',
      meshColor: '#3d495d',
      hiColor: '#5a6980',
      accent: 'center_bar',
      fogKind: 'none'
    },
    exige: {
      pattern: 'honeycomb',
      bgColor: '#1d232e',
      shadowColor: '#090c12',
      meshColor: '#414d62',
      hiColor: '#5f6e86',
      accent: 'exige_vane',
      fogKind: 'none'
    },
    huracan: {
      pattern: 'honeycomb',
      bgColor: '#1b212a',
      shadowColor: '#080b10',
      meshColor: '#3c485c',
      hiColor: '#596880',
      accent: 'y_fin',
      fogKind: 'none'
    }
  };

  // Optional drop-in PNG overrides inside assets/fascia/ (set path string when custom PNGs are provided)
  const EXTERNAL_OVERRIDES = {
    gtr: {
      headlight: null,
      headlightEmissive: null,
      taillight: null,
      taillightEmissive: null,
      centerGrille: null,
      sideIntake: null
    }
  };

  const _texCache = Object.create(null);

  function getFasciaMaxAnisotropy() {
    if (
      window.ApexGP &&
      window.ApexGP.Renderer &&
      typeof window.ApexGP.Renderer.getMaxAnisotropy === 'function'
    ) {
      return Math.min(16, Math.max(1, window.ApexGP.Renderer.getMaxAnisotropy()));
    }
    return 16;
  }

  function markSharedTex(tex, flipY) {
    if (!tex) return tex;
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = getFasciaMaxAnisotropy();
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    if (flipY !== undefined) tex.flipY = flipY;
    tex._sharedCache = true;
    return tex;
  }

  function markLinearTex(tex, flipY) {
    if (!tex) return tex;
    tex.anisotropy = getFasciaMaxAnisotropy();
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    if (flipY !== undefined) tex.flipY = flipY;
    tex._sharedCache = true;
    return tex;
  }

  function loadExternalOverride(url, fallbackTex) {
    if (!url || typeof THREE === 'undefined' || !THREE.TextureLoader) return fallbackTex;
    const loader = new THREE.TextureLoader();
    const tex = loader.load(
      url,
      () => { tex.needsUpdate = true; },
      undefined,
      () => {}
    );
    return markSharedTex(tex);
  }

  function roundedRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function drawBlackFritBorder(ctx, W, H) {
    const gT = ctx.createLinearGradient(0, 0, 0, 26);
    gT.addColorStop(0, 'rgba(6, 9, 14, 0.96)');
    gT.addColorStop(0.55, 'rgba(8, 12, 19, 0.55)');
    gT.addColorStop(1, 'rgba(8, 12, 19, 0)');
    ctx.fillStyle = gT;
    ctx.fillRect(0, 0, W, 26);

    const gB = ctx.createLinearGradient(0, H, 0, H - 22);
    gB.addColorStop(0, 'rgba(6, 9, 14, 0.96)');
    gB.addColorStop(0.55, 'rgba(8, 12, 19, 0.55)');
    gB.addColorStop(1, 'rgba(8, 12, 19, 0)');
    ctx.fillStyle = gB;
    ctx.fillRect(0, H - 22, W, 22);

    const gL = ctx.createLinearGradient(0, 0, 24, 0);
    gL.addColorStop(0, 'rgba(6, 9, 14, 0.96)');
    gL.addColorStop(0.55, 'rgba(8, 12, 19, 0.55)');
    gL.addColorStop(1, 'rgba(8, 12, 19, 0)');
    ctx.fillStyle = gL;
    ctx.fillRect(0, 0, 24, H);

    const gR = ctx.createLinearGradient(W, 0, W - 24, 0);
    gR.addColorStop(0, 'rgba(6, 9, 14, 0.96)');
    gR.addColorStop(0.55, 'rgba(8, 12, 19, 0.55)');
    gR.addColorStop(1, 'rgba(8, 12, 19, 0)');
    ctx.fillStyle = gR;
    ctx.fillRect(W - 24, 0, 24, H);

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = 6;
    roundedRectPath(ctx, 4, 4, W - 8, H - 8, 18);
    ctx.stroke();
  }

  function buildGtrHeadlightBackingTexture(tint) {
    const W = 512;
    const H = 256;
    const isYellow = tint === 'yellow';
    const isSmoke = tint === 'smoke';

    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    // Deep glossy piano-black / gunmetal optical floor (3D projectors & Z-DRL sit in front of this!)
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.0, isSmoke ? '#04060a' : '#070b12');
    bg.addColorStop(0.35, isSmoke ? '#0a0f19' : '#111824');
    bg.addColorStop(0.72, isSmoke ? '#080c14' : '#0c121c');
    bg.addColorStop(1.0, '#04060a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Smoked upper eyelid visor
    const brow = ctx.createLinearGradient(0, 0, 0, H * 0.26);
    brow.addColorStop(0, 'rgba(4, 6, 10, 0.98)');
    brow.addColorStop(0.72, 'rgba(9, 13, 21, 0.72)');
    brow.addColorStop(1, 'rgba(9, 13, 21, 0.0)');
    ctx.fillStyle = brow;
    ctx.fillRect(0, 0, W, H * 0.26);

    // Sculpted dark-chrome lower reflector channel behind the 3D Z-DRL path
    const chan = ctx.createLinearGradient(0, H * 0.62, 0, H * 0.94);
    chan.addColorStop(0, isYellow ? 'rgba(82, 70, 32, 0.42)' : 'rgba(42, 52, 68, 0.56)');
    chan.addColorStop(0.5, isYellow ? 'rgba(110, 92, 36, 0.36)' : 'rgba(72, 86, 108, 0.48)');
    chan.addColorStop(1, 'rgba(12, 16, 24, 0.85)');
    ctx.fillStyle = chan;
    ctx.beginPath();
    ctx.moveTo(22, H * 0.66);
    ctx.lineTo(W * 0.58, H * 0.66);
    ctx.lineTo(W * 0.78, H * 0.48);
    ctx.lineTo(W - 22, H * 0.16);
    ctx.lineTo(W - 18, H * 0.34);
    ctx.lineTo(W * 0.79, H * 0.68);
    ctx.lineTo(W * 0.59, H * 0.90);
    ctx.lineTo(22, H * 0.90);
    ctx.closePath();
    ctx.fill();

    // Subtle dark projector bay wells + diagonal dark-chrome optical partitions
    [
      { cx: W * 0.28, cy: H * 0.46, r: 34 },
      { cx: W * 0.52, cy: H * 0.42, r: 36 },
      { cx: W * 0.74, cy: H * 0.38, r: 37 }
    ].forEach((bay) => {
      const wg = ctx.createRadialGradient(bay.cx, bay.cy, 4, bay.cx, bay.cy, bay.r * 1.25);
      wg.addColorStop(0.0, 'rgba(2, 4, 8, 0.95)');
      wg.addColorStop(0.65, isSmoke ? 'rgba(20, 28, 42, 0.65)' : 'rgba(45, 58, 78, 0.55)');
      wg.addColorStop(1.0, 'rgba(8, 12, 19, 0.0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(bay.cx, bay.cy, bay.r * 1.25, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.strokeStyle = isSmoke ? '#283345' : '#475569';
    ctx.lineWidth = 3.5;
    [W * 0.40, W * 0.63].forEach((fx) => {
      ctx.beginPath();
      ctx.moveTo(fx - 10, H * 0.22);
      ctx.lineTo(fx + 14, H * 0.66);
      ctx.stroke();
    });

    // Subtle dark outer perimeter housing frame
    ctx.strokeStyle = '#070a10';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c))
    };
  }

  function buildGtrHeadlightCoverFritTexture(tint) {
    const W = 512;
    const H = 256;
    const isYellow = tint === 'yellow';
    const isSmoke = tint === 'smoke';

    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    // Clear / tinted polycarbonate dome center
    ctx.fillStyle = isYellow
      ? 'rgba(250, 204, 21, 0.24)'
      : isSmoke
        ? 'rgba(12, 18, 30, 0.36)'
        : 'rgba(248, 250, 252, 0.08)';
    ctx.fillRect(0, 0, W, H);

    // Subtle diagonal studio glass reflection streak
    const glint = ctx.createLinearGradient(0, 0, W * 0.85, H);
    glint.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    glint.addColorStop(0.28, 'rgba(255, 255, 255, 0.14)');
    glint.addColorStop(0.35, 'rgba(255, 255, 255, 0.0)');
    glint.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = glint;
    ctx.fillRect(0, 0, W, H);

    // Smooth black-frit outer perimeter gradient sealing onto 3D beveled collar
    drawBlackFritBorder(ctx, W, H);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c))
    };
  }

  function buildGtrTaillightBackingTexture(tint) {
    const W = 512;
    const H = 256;
    const isSmoke = tint === 'smoke';
    const isClear = tint === 'clear';

    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    if (isSmoke) {
      bg.addColorStop(0, '#090c12');
      bg.addColorStop(0.5, '#151218');
      bg.addColorStop(1, '#06080d');
    } else if (isClear) {
      bg.addColorStop(0, '#121720');
      bg.addColorStop(0.5, '#1c2330');
      bg.addColorStop(1, '#0b0f16');
    } else {
      bg.addColorStop(0, '#1a060b');
      bg.addColorStop(0.5, '#380b13');
      bg.addColorStop(1, '#120407');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle dark recessed circular turbine shadow wells behind the 3D afterburner pods
    [
      { cx: W * 0.28, cy: H * 0.50, r: H * 0.34 },
      { cx: W * 0.72, cy: H * 0.50, r: H * 0.42 }
    ].forEach((pod) => {
      const wg = ctx.createRadialGradient(pod.cx, pod.cy, pod.r * 0.25, pod.cx, pod.cy, pod.r * 1.15);
      wg.addColorStop(0.0, 'rgba(4, 6, 10, 0.95)');
      wg.addColorStop(0.75, 'rgba(8, 10, 15, 0.75)');
      wg.addColorStop(1.0, 'rgba(8, 10, 15, 0.0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(pod.cx, pod.cy, pod.r * 1.15, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.strokeStyle = '#07090e';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c))
    };
  }

  function buildGtrTaillightCoverFritTexture(tint) {
    const W = 512;
    const H = 256;
    const isSmoke = tint === 'smoke';
    const isClear = tint === 'clear';

    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = isSmoke
      ? 'rgba(10, 14, 22, 0.34)'
      : isClear
        ? 'rgba(248, 250, 252, 0.08)'
        : 'rgba(165, 22, 34, 0.16)';
    ctx.fillRect(0, 0, W, H);

    const glint = ctx.createLinearGradient(0, 0, W * 0.85, H);
    glint.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    glint.addColorStop(0.30, 'rgba(255, 255, 255, 0.13)');
    glint.addColorStop(0.37, 'rgba(255, 255, 255, 0.0)');
    glint.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = glint;
    ctx.fillRect(0, 0, W, H);

    drawBlackFritBorder(ctx, W, H);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c))
    };
  }

  function drawHoneycombGrid(ctx, bumpCtx, W, H, opts) {
    const o = opts || {};
    const bgColor = o.bgColor || '#1b212c';
    const shadowColor = o.shadowColor || '#090c12';
    const meshColor = o.meshColor || '#3a4659';
    const r = Math.round((o.radius || 11) * 1.72);

    // Smooth clean vertical depth gradient (replaces busy horizontal micro-fin lines for cohesive low-res style!)
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0.0, shadowColor);
    bgGrad.addColorStop(0.28, bgColor);
    bgGrad.addColorStop(0.72, bgColor);
    bgGrad.addColorStop(1.0, shadowColor);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);
    if (bumpCtx) {
      bumpCtx.fillStyle = '#000000';
      bumpCtx.fillRect(0, 0, W, H);
    }

    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    const traceHexPass = (targetCtx, ox, oy, strokeCol, lineW) => {
      targetCtx.strokeStyle = strokeCol;
      targetCtx.lineWidth = lineW;
      targetCtx.beginPath();
      for (let row = -1; row * dy < H + dy; row++) {
        for (let col = -1; col * dx < W + dx; col++) {
          const cx = col * dx + ox;
          const cy = row * dy + (col % 2 ? dy * 0.5 : 0) + oy;
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            const px = cx + r * Math.cos(a);
            const py = cy + r * Math.sin(a);
            if (k === 0) targetCtx.moveTo(px, py);
            else targetCtx.lineTo(px, py);
          }
          targetCtx.closePath();
        }
      }
      targetCtx.stroke();
    };

    // Clean stylized 2-pass hex mesh (bold shadow + muted slate strut, no high-frequency metallic sparkle)
    traceHexPass(ctx, 1.5, 1.5, shadowColor, 4.4);
    traceHexPass(ctx, 0.0, 0.0, meshColor, 3.8);

    if (bumpCtx) {
      traceHexPass(bumpCtx, 0.0, 0.0, '#787878', 4.0);
    }
  }

  function buildGtrCenterGrilleTexture() {
    const W = 512;
    const H = 256;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const b = document.createElement('canvas');
    b.width = W;
    b.height = H;
    const bctx = b.getContext('2d');

    drawHoneycombGrid(ctx, bctx, W, H, {
      bgColor: '#1b212c',
      shadowColor: '#090c12',
      meshColor: '#3a4659',
      radius: 11
    });

    // Gentle inner top/bottom ambient occlusion (keeps embossed honeycomb clearly visible)
    const aoT = ctx.createLinearGradient(0, 0, 0, 28);
    aoT.addColorStop(0, 'rgba(5, 8, 13, 0.52)');
    aoT.addColorStop(1, 'rgba(5, 8, 13, 0.0)');
    ctx.fillStyle = aoT;
    ctx.fillRect(0, 0, W, 28);

    const aoB = ctx.createLinearGradient(0, H, 0, H - 24);
    aoB.addColorStop(0, 'rgba(5, 8, 13, 0.48)');
    aoB.addColorStop(1, 'rgba(5, 8, 13, 0.0)');
    ctx.fillStyle = aoB;
    ctx.fillRect(0, H - 24, W, 24);

    // Authentic R35 horizontal matte-gunmetal bumper split bar between upper & lower mesh
    const barY = H * 0.44;
    const barH = H * 0.16;
    const barGrad = ctx.createLinearGradient(0, barY, 0, barY + barH);
    barGrad.addColorStop(0, '#2a3242');
    barGrad.addColorStop(0.22, '#1b212c');
    barGrad.addColorStop(0.85, '#12161f');
    barGrad.addColorStop(1, '#090c12');
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, barY, W, barH);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, barY + 2);
    ctx.lineTo(W, barY + 2);
    ctx.stroke();

    bctx.fillStyle = '#909090';
    bctx.fillRect(0, barY, W, barH);

    // Crisp angular satin-gunmetal/chrome V-Motion chevron integrated directly into grille + bumpMap (NO separate floating tube!)
    const traceVMotion = (targetCtx) => {
      targetCtx.beginPath();
      targetCtx.moveTo(50, 8);
      targetCtx.lineTo(98, barY + 4);
      targetCtx.lineTo(W - 98, barY + 4);
      targetCtx.lineTo(W - 50, 8);
    };
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    ctx.miterLimit = 6;
    traceVMotion(ctx);
    ctx.strokeStyle = '#0b0f17';
    ctx.lineWidth = 15;
    ctx.stroke();

    const vmGrad = ctx.createLinearGradient(0, 8, 0, barY + 6);
    vmGrad.addColorStop(0.0, '#b8c3d4');
    vmGrad.addColorStop(0.55, '#8695ab');
    vmGrad.addColorStop(1.0, '#5a677c');
    traceVMotion(ctx);
    ctx.strokeStyle = vmGrad;
    ctx.lineWidth = 10;
    ctx.stroke();

    traceVMotion(ctx);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    bctx.save();
    bctx.lineCap = 'butt';
    bctx.lineJoin = 'miter';
    bctx.miterLimit = 6;
    traceVMotion(bctx);
    bctx.strokeStyle = '#c8c8c8';
    bctx.lineWidth = 12;
    bctx.stroke();
    bctx.restore();

    // Crisp red GT-R grille emblem centered on the horizontal split bar
    ctx.fillStyle = '#dc2626';
    roundedRectPath(ctx, W * 0.5 - 18, barY + barH * 0.22, 36, barH * 0.56, 3);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GT-R', W * 0.5, barY + barH * 0.51);

    // Slim beveled outer dark frame
    ctx.strokeStyle = '#10151f';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(11, 11, W - 22, H - 22);

    bctx.strokeStyle = '#909090';
    bctx.lineWidth = 10;
    bctx.strokeRect(5, 5, W - 10, H - 10);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c)),
      bumpMap: markLinearTex(new THREE.CanvasTexture(b))
    };
  }

  function buildGtrSideIntakeTexture() {
    const W = 256;
    const H = 192;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const b = document.createElement('canvas');
    b.width = W;
    b.height = H;
    const bctx = b.getContext('2d');

    const e = document.createElement('canvas');
    e.width = W;
    e.height = H;
    const ectx = e.getContext('2d');
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, W, H);

    drawHoneycombGrid(ctx, bctx, W, H, {
      bgColor: '#1b212c',
      shadowColor: '#090c12',
      meshColor: '#3a4659',
      radius: 9
    });

    // Gentle top/bottom AO
    const ao = ctx.createLinearGradient(0, 0, 0, H);
    ao.addColorStop(0.0, 'rgba(5, 8, 13, 0.50)');
    ao.addColorStop(0.25, 'rgba(5, 8, 13, 0.0)');
    ao.addColorStop(0.75, 'rgba(5, 8, 13, 0.0)');
    ao.addColorStop(1.0, 'rgba(5, 8, 13, 0.50)');
    ctx.fillStyle = ao;
    ctx.fillRect(0, 0, W, H);

    // Real GT-R R35 horizontal LED fog/DRL strip housing in upper-mid intake (y: H*0.27..H*0.45 -> v: 0.55..0.73)
    const fogX = W * 0.14;
    const fogY = H * 0.27;
    const fogW = W * 0.72;
    const fogH = H * 0.18;
    ctx.fillStyle = '#181f2b';
    roundedRectPath(ctx, fogX, fogY, fogW, fogH, 6);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2.5;
    roundedRectPath(ctx, fogX, fogY, fogW, fogH, 6);
    ctx.stroke();

    bctx.fillStyle = '#c8c8c8';
    roundedRectPath(bctx, fogX, fogY, fogW, fogH, 6);
    bctx.fill();

    // 3 crisp crystalline LED optics inside the horizontal fog bar
    const ledPad = 6;
    const cellW = (fogW - ledPad * 4) / 3;
    for (let k = 0; k < 3; k++) {
      const lx = fogX + ledPad + k * (cellW + ledPad);
      const ly = fogY + 5;
      const lh = fogH - 10;
      const lg = ctx.createLinearGradient(lx, ly, lx, ly + lh);
      lg.addColorStop(0.0, '#ffffff');
      lg.addColorStop(0.5, '#e0f2fe');
      lg.addColorStop(1.0, '#7dd3fc');
      ctx.fillStyle = lg;
      roundedRectPath(ctx, lx, ly, cellW, lh, 3);
      ctx.fill();

      ectx.fillStyle = '#bae6fd';
      roundedRectPath(ectx, lx, ly, cellW, lh, 3);
      ectx.fill();

      bctx.fillStyle = '#ffffff';
      roundedRectPath(bctx, lx, ly, cellW, lh, 3);
      bctx.fill();
    }

    // Sleek lower horizontal gunmetal aero vane below fog light
    ctx.fillStyle = '#1e2633';
    ctx.fillRect(10, H * 0.56, W - 20, 13);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.fillRect(10, H * 0.56, W - 20, 2);
    bctx.fillStyle = '#a0a0a0';
    bctx.fillRect(10, H * 0.56, W - 20, 13);

    // Slim crisp outer border
    ctx.strokeStyle = '#10151f';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(11, 11, W - 22, H - 22);

    bctx.strokeStyle = '#c8c8c8';
    bctx.lineWidth = 10;
    bctx.strokeRect(5, 5, W - 10, H - 10);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c)),
      bumpMap: markLinearTex(new THREE.CanvasTexture(b)),
      emissiveMap: markSharedTex(new THREE.CanvasTexture(e)),
      fogKind: 'horiz_led'
    };
  }

  function drawSlattedGrille(ctx, bumpCtx, W, H, opts) {
    drawHoneycombGrid(ctx, bumpCtx, W, H, {
      bgColor: opts.bgColor,
      shadowColor: opts.shadowColor,
      meshColor: opts.meshColor,
      radius: opts.radius || 10
    });
    const rows = opts.slatRows || 4;
    for (let i = 1; i <= rows; i++) {
      const y = (H * i) / (rows + 1);
      const slH = opts.slatThick || 16;
      const g = ctx.createLinearGradient(0, y - slH * 0.5, 0, y + slH * 0.5);
      g.addColorStop(0.0, opts.hiColor || '#58677e');
      g.addColorStop(0.32, opts.meshColor || '#3a4659');
      g.addColorStop(0.86, '#141923');
      g.addColorStop(1.0, '#090c12');
      ctx.fillStyle = g;
      ctx.fillRect(8, y - slH * 0.5, W - 16, slH);
      if (bumpCtx) {
        bumpCtx.fillStyle = '#909090';
        bumpCtx.fillRect(8, y - slH * 0.4, W - 16, slH * 0.8);
      }
    }
  }

  function drawParametricGrille(ctx, bumpCtx, W, H, opts) {
    ctx.fillStyle = opts.bgColor || '#1a212c';
    ctx.fillRect(0, 0, W, H);
    if (bumpCtx) {
      bumpCtx.fillStyle = '#000000';
      bumpCtx.fillRect(0, 0, W, H);
    }
    const cw = 42;
    const ch = 32;
    for (let r = -1; r * ch < H + ch; r++) {
      for (let cIdx = -1; cIdx * cw < W + cw; cIdx++) {
        const cx = cIdx * cw + (r % 2 ? cw * 0.5 : 0);
        const cy = r * ch;
        // Soft stylized faceted diamond wedge
        ctx.fillStyle = opts.hiColor || '#4f5d73';
        ctx.beginPath();
        ctx.moveTo(cx, cy - ch * 0.38);
        ctx.lineTo(cx + cw * 0.38, cy);
        ctx.lineTo(cx, cy - ch * 0.04);
        ctx.lineTo(cx - cw * 0.38, cy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = opts.meshColor || '#2f3848';
        ctx.beginPath();
        ctx.moveTo(cx - cw * 0.38, cy);
        ctx.lineTo(cx + cw * 0.38, cy);
        ctx.lineTo(cx, cy + ch * 0.38);
        ctx.closePath();
        ctx.fill();
        if (bumpCtx) {
          bumpCtx.fillStyle = '#888888';
          bumpCtx.beginPath();
          bumpCtx.moveTo(cx, cy - ch * 0.32);
          bumpCtx.lineTo(cx + cw * 0.32, cy);
          bumpCtx.lineTo(cx, cy + ch * 0.32);
          bumpCtx.lineTo(cx - cw * 0.32, cy);
          bumpCtx.closePath();
          bumpCtx.fill();
        }
      }
    }
  }

  function drawThemeGrillePattern(ctx, bumpCtx, W, H, theme, radiusOverride) {
    const o = Object.assign({}, theme, radiusOverride ? { radius: radiusOverride } : null);
    if (theme.pattern === 'slat') {
      drawSlattedGrille(ctx, bumpCtx, W, H, Object.assign({}, o, { slatRows: 4, slatThick: 17 }));
    } else if (theme.pattern === 'slat_mesh') {
      drawSlattedGrille(ctx, bumpCtx, W, H, Object.assign({}, o, { slatRows: 2, slatThick: 13 }));
    } else if (theme.pattern === 'parametric') {
      drawParametricGrille(ctx, bumpCtx, W, H, o);
    } else {
      drawHoneycombGrid(ctx, bumpCtx, W, H, o);
    }
  }

  function buildM4KidneyGrilleTexture(side) {
    const W = 320;
    const H = 160;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    const b = document.createElement('canvas');
    b.width = W;
    b.height = H;
    const bctx = b.getContext('2d');

    // Deep recessed dark-gray cavity behind vertical F82 double-spoke kidney slats
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.0, '#090c12');
    bg.addColorStop(0.45, '#19202b');
    bg.addColorStop(1.0, '#0b0e15');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    bctx.fillStyle = '#000000';
    bctx.fillRect(0, 0, W, H);

    // Classic BMW F82 M4 vertical double-spoke kidney slats (7 crisp vertical ribs)
    const slatCount = 7;
    const padX = 24;
    const usableW = W - padX * 2;
    const mColors = ['#38bdf8', '#1d4ed8', '#dc2626'];
    for (let i = 0; i < slatCount; i++) {
      const cx = padX + ((i + 0.5) / slatCount) * usableW;
      const isMSlat = side > 0 && i >= slatCount - 3;
      const mCol = isMSlat ? mColors[i - (slatCount - 3)] : null;

      // Drop shadow
      ctx.fillStyle = '#05070b';
      ctx.fillRect(cx - 5, 10, 12, H - 20);

      // Twin-bar vertical rib
      const sg = ctx.createLinearGradient(cx - 5, 0, cx + 5, 0);
      sg.addColorStop(0.0, mCol || '#526075');
      sg.addColorStop(0.45, mCol || '#2b3545');
      sg.addColorStop(1.0, '#121720');
      ctx.fillStyle = sg;
      ctx.fillRect(cx - 4.5, 10, 9, H - 20);

      bctx.fillStyle = '#909090';
      bctx.fillRect(cx - 4.5, 10, 9, H - 20);
    }

    // Beveled gloss-black & satin outer kidney surround ring
    ctx.strokeStyle = '#0d121b';
    ctx.lineWidth = 14;
    roundedRectPath(ctx, 7, 7, W - 14, H - 14, 22);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
    ctx.lineWidth = 2.5;
    roundedRectPath(ctx, 13, 13, W - 26, H - 26, 17);
    ctx.stroke();

    bctx.strokeStyle = '#b0b0b0';
    bctx.lineWidth = 12;
    roundedRectPath(bctx, 6, 6, W - 12, H - 12, 22);
    bctx.stroke();

    return {
      map: markSharedTex(new THREE.CanvasTexture(c)),
      bumpMap: markLinearTex(new THREE.CanvasTexture(b))
    };
  }

  function buildAmgPanamericanaGrilleTexture() {
    const W = 512;
    const H = 220;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    const b = document.createElement('canvas');
    b.width = W;
    b.height = H;
    const bctx = b.getContext('2d');

    // Deep recessed dark-metallic cavity behind vertical Panamericana slats
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.0, '#070a10');
    bg.addColorStop(0.42, '#161c27');
    bg.addColorStop(1.0, '#090c13');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    bctx.fillStyle = '#000000';
    bctx.fillRect(0, 0, W, H);

    // Subtle dark horizontal backing radiator core
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    for (let y = 26; y < H - 18; y += 16) {
      ctx.fillRect(14, y, W - 28, 3);
    }

    const cxStar = W * 0.5;
    const cyStar = H * 0.49;
    const starR = 54;

    // 12 crisp vertical chrome AMG Panamericana slats with specular gradient & shadow
    const slatCount = 12;
    const padX = 28;
    const usableW = W - padX * 2;
    for (let i = 0; i < slatCount; i++) {
      const sx = padX + ((i + 0.5) / slatCount) * usableW;
      const dx = Math.abs(sx - cxStar);
      const yTop = 10;
      const yBot = H - 10;

      const drawSeg = (ya, yb) => {
        if (yb - ya <= 4) return;
        ctx.fillStyle = '#040609';
        ctx.fillRect(sx - 4, ya, 11, yb - ya);
        const sg = ctx.createLinearGradient(sx - 4, 0, sx + 5, 0);
        sg.addColorStop(0.0, '#334155');
        sg.addColorStop(0.28, '#e2e8f0');
        sg.addColorStop(0.55, '#94a3b8');
        sg.addColorStop(0.88, '#475569');
        sg.addColorStop(1.0, '#1e293b');
        ctx.fillStyle = sg;
        ctx.fillRect(sx - 4, ya, 8.5, yb - ya);
        bctx.fillStyle = '#b4b4b4';
        bctx.fillRect(sx - 4, ya, 8.5, yb - ya);
      };

      if (dx < starR + 4) {
        const chord = Math.sqrt(Math.max(0, (starR + 5) * (starR + 5) - dx * dx));
        drawSeg(yTop, cyStar - chord);
        drawSeg(cyStar + chord, yBot);
      } else {
        drawSeg(yTop, yBot);
      }
    }

    // Center gloss-black horizontal twin wing bars anchoring the medallion
    const wingG = ctx.createLinearGradient(0, cyStar - 13, 0, cyStar + 13);
    wingG.addColorStop(0.0, '#475569');
    wingG.addColorStop(0.35, '#111621');
    wingG.addColorStop(1.0, '#07090e');
    ctx.fillStyle = wingG;
    ctx.fillRect(cxStar - 110, cyStar - 11, 220, 22);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.fillRect(cxStar - 108, cyStar - 10, 216, 2.5);
    bctx.fillStyle = '#c0c0c0';
    bctx.fillRect(cxStar - 110, cyStar - 11, 220, 22);

    // Central circular medallion disc + brushed chrome ring + crisp 3-pointed star
    ctx.fillStyle = '#070a10';
    ctx.beginPath();
    ctx.arc(cxStar, cyStar, starR, 0, Math.PI * 2);
    ctx.fill();

    const ringG = ctx.createLinearGradient(cxStar - starR, cyStar - starR, cxStar + starR, cyStar + starR);
    ringG.addColorStop(0.0, '#f8fafc');
    ringG.addColorStop(0.35, '#94a3b8');
    ringG.addColorStop(0.68, '#475569');
    ringG.addColorStop(1.0, '#cbd5e1');
    ctx.strokeStyle = ringG;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.arc(cxStar, cyStar, starR - 4, 0, Math.PI * 2);
    ctx.stroke();

    // Geometric 3-pointed star (120-degree rays)
    const rTip = starR - 11;
    const rHub = 9.5;
    const drawRay = (ang) => {
      const tipX = cxStar + Math.cos(ang) * rTip;
      const tipY = cyStar + Math.sin(ang) * rTip;
      const leftX = cxStar + Math.cos(ang - 0.58) * rHub;
      const leftY = cyStar + Math.sin(ang - 0.58) * rHub;
      const rightX = cxStar + Math.cos(ang + 0.58) * rHub;
      const rightY = cyStar + Math.sin(ang + 0.58) * rHub;

      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(cxStar, cyStar);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(leftX, leftY);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(cxStar, cyStar);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(rightX, rightY);
      ctx.closePath();
      ctx.fill();
    };
    drawRay(-Math.PI * 0.5);
    drawRay(Math.PI / 6);
    drawRay((Math.PI * 5) / 6);

    bctx.fillStyle = '#e0e0e0';
    bctx.beginPath();
    bctx.arc(cxStar, cyStar, starR, 0, Math.PI * 2);
    bctx.fill();

    // Subtle right-side AMG badge plate
    const bx = W * 0.78;
    const by = H * 0.34;
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, bx - 26, by - 10, 52, 20, 3);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(bx - 24, by - 8, 5, 16);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AMG', bx + 3, by + 0.5);

    // Beveled gloss-black & satin outer Panamericana frame
    ctx.strokeStyle = '#0a0e15';
    ctx.lineWidth = 14;
    roundedRectPath(ctx, 7, 7, W - 14, H - 14, 18);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.34)';
    ctx.lineWidth = 2.5;
    roundedRectPath(ctx, 13, 13, W - 26, H - 26, 14);
    ctx.stroke();

    bctx.strokeStyle = '#c8c8c8';
    bctx.lineWidth = 12;
    roundedRectPath(bctx, 6, 6, W - 12, H - 12, 18);
    bctx.stroke();

    return {
      map: markSharedTex(new THREE.CanvasTexture(c)),
      bumpMap: markLinearTex(new THREE.CanvasTexture(b))
    };
  }

  function buildCarCenterGrilleTexture(carId) {
    if (carId === 'gtr') return buildGtrCenterGrilleTexture();
    if (carId === 'ioniq6n') {
      const W = 512;
      const H = 256;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');
      const b = document.createElement('canvas');
      b.width = W;
      b.height = H;
      const bctx = b.getContext('2d');
      const e = document.createElement('canvas');
      e.width = W;
      e.height = H;
      const ectx = e.getContext('2d');

      ectx.fillStyle = '#000000';
      ectx.fillRect(0, 0, W, H);
      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, W, H);

      // Sleek EV sealed aero nose panel (dark gunmetal with subtle Performance Blue metallic crown)
      const panelGrad = ctx.createLinearGradient(0, 0, 0, H);
      panelGrad.addColorStop(0.0, '#1f334a');
      panelGrad.addColorStop(0.24, '#1a2636');
      panelGrad.addColorStop(0.58, '#131b27');
      panelGrad.addColorStop(1.0, '#0b1018');
      ctx.fillStyle = panelGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle sculpted sheen band across the sealed nose face
      const sheen = ctx.createLinearGradient(0, H * 0.14, W, H * 0.62);
      sheen.addColorStop(0.0, 'rgba(99, 163, 216, 0.04)');
      sheen.addColorStop(0.5, 'rgba(125, 195, 245, 0.16)');
      sheen.addColorStop(1.0, 'rgba(99, 163, 216, 0.04)');
      ctx.fillStyle = sheen;
      ctx.fillRect(14, H * 0.14, W - 28, H * 0.42);

      // Clean EV panel seam lines (active aero flap recess — zero open ICE honeycomb)
      ctx.strokeStyle = 'rgba(5, 9, 16, 0.88)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(22, H * 0.34);
      ctx.lineTo(W - 22, H * 0.34);
      ctx.moveTo(48, H * 0.72);
      ctx.lineTo(W - 48, H * 0.72);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(148, 197, 240, 0.24)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(22, H * 0.34 + 2.5);
      ctx.lineTo(W - 22, H * 0.34 + 2.5);
      ctx.moveTo(48, H * 0.72 + 2);
      ctx.lineTo(W - 48, H * 0.72 + 2);
      ctx.stroke();

      // Subtle recessed vertical active air-flap seams in lower sealed apron
      const flapCols = 6;
      const flapTop = H * 0.48;
      const flapH = H * 0.22;
      const flapSpan = W - 120;
      for (let i = 0; i <= flapCols; i++) {
        const fx = 60 + (flapSpan * i) / flapCols;
        ctx.fillStyle = 'rgba(4, 8, 14, 0.72)';
        ctx.fillRect(fx - 1, flapTop, 2, flapH);
        bctx.fillStyle = '#404040';
        bctx.fillRect(fx - 2, flapTop, 4, flapH);
      }
      ctx.fillStyle = 'rgba(7, 12, 20, 0.65)';
      ctx.fillRect(60, flapTop, flapSpan, 3);
      bctx.fillStyle = '#383838';
      bctx.fillRect(60, flapTop, flapSpan, 4);

      // Bump groove for horizontal EV aero seam
      bctx.fillStyle = '#323232';
      bctx.fillRect(22, H * 0.34 - 2, W - 44, 4);
      bctx.fillRect(48, H * 0.72 - 2, W - 96, 4);

      // Subtle upper/lower ambient occlusion
      const aoT = ctx.createLinearGradient(0, 0, 0, 26);
      aoT.addColorStop(0, 'rgba(4, 7, 12, 0.55)');
      aoT.addColorStop(1, 'rgba(4, 7, 12, 0.0)');
      ctx.fillStyle = aoT;
      ctx.fillRect(0, 0, W, 26);
      const aoB = ctx.createLinearGradient(0, H, 0, H - 22);
      aoB.addColorStop(0, 'rgba(4, 7, 12, 0.52)');
      aoB.addColorStop(1, 'rgba(4, 7, 12, 0.0)');
      ctx.fillStyle = aoB;
      ctx.fillRect(0, H - 22, W, 22);

      // Crisp Parametric Pixel Matrix DRL strip across upper EV nose (ice-white / cyan LED blocks)
      const pxCount = 16;
      const pxStartX = 28;
      const pxGap = 6;
      const pxW = (W - pxStartX * 2 - pxGap * (pxCount - 1)) / pxCount;
      const pxH = 14;
      const pxY = H * 0.09;

      // Dark smoked optical channel behind pixel blocks
      ctx.fillStyle = '#070c14';
      roundedRectPath(ctx, pxStartX - 8, pxY - 6, W - (pxStartX - 8) * 2, pxH + 12, 5);
      ctx.fill();
      bctx.fillStyle = '#505050';
      roundedRectPath(bctx, pxStartX - 8, pxY - 6, W - (pxStartX - 8) * 2, pxH + 12, 5);
      bctx.fill();

      for (let i = 0; i < pxCount; i++) {
        // Leave subtle center divider framing the EV nose centerline
        if (i === 7 || i === 8) continue;
        const x = pxStartX + i * (pxW + pxGap);
        // Subtle cyan outer bloom
        const glow = ctx.createRadialGradient(x + pxW * 0.5, pxY + pxH * 0.5, 1, x + pxW * 0.5, pxY + pxH * 0.5, pxW * 0.9);
        glow.addColorStop(0, 'rgba(125, 211, 252, 0.72)');
        glow.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
        ctx.fillStyle = glow;
        ctx.fillRect(x - 6, pxY - 6, pxW + 12, pxH + 12);

        // Ice-white / cyan crisp LED pixel block
        ctx.fillStyle = '#e0f7ff';
        roundedRectPath(ctx, x, pxY, pxW, pxH, 2.5);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Emissive map mirror for true glow with zero extra draw calls
        ectx.fillStyle = '#9ce6ff';
        roundedRectPath(ectx, x - 1, pxY - 1, pxW + 2, pxH + 2, 3);
        ectx.fill();
        ectx.fillStyle = '#f0fcff';
        roundedRectPath(ectx, x + 2, pxY + 2, Math.max(2, pxW - 4), Math.max(2, pxH - 4), 1.5);
        ectx.fill();

        bctx.fillStyle = '#e8e8e8';
        roundedRectPath(bctx, x, pxY, pxW, pxH, 2.5);
        bctx.fill();
      }

      // Red N lower lip accent across bottom splitter
      const lipY = H * 0.83;
      const lipGrad = ctx.createLinearGradient(0, lipY, 0, lipY + 13);
      lipGrad.addColorStop(0, '#fb7185');
      lipGrad.addColorStop(0.22, '#e11d48');
      lipGrad.addColorStop(1, '#9f1239');
      ctx.fillStyle = lipGrad;
      ctx.fillRect(14, lipY, W - 28, 13);
      bctx.fillStyle = '#e0e0e0';
      bctx.fillRect(14, lipY, W - 28, 13);

      // Subtle Performance Blue accent pinstripe directly above the N red lip
      ctx.fillStyle = 'rgba(99, 163, 216, 0.55)';
      ctx.fillRect(18, lipY - 4, W - 36, 2);

      // Crisp 6N badge centered above the lower active-flap seam
      const bx = W * 0.5;
      const by = H * 0.26;
      ctx.fillStyle = '#0f172a';
      roundedRectPath(ctx, bx - 28, by - 16, 56, 32, 5);
      ctx.fill();
      ctx.fillStyle = '#e11d48';
      roundedRectPath(ctx, bx - 24, by - 12, 48, 24, 3.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 14px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('6N', bx, by + 1);

      // Slim beveled outer dark-gunmetal frame
      ctx.strokeStyle = '#0d131d';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, W - 10, H - 10);
      ctx.strokeStyle = 'rgba(125, 195, 245, 0.34)';
      ctx.lineWidth = 2;
      ctx.strokeRect(11, 11, W - 22, H - 22);

      bctx.strokeStyle = '#c8c8c8';
      bctx.lineWidth = 10;
      bctx.strokeRect(5, 5, W - 10, H - 10);

      return {
        map: markSharedTex(new THREE.CanvasTexture(c)),
        bumpMap: markLinearTex(new THREE.CanvasTexture(b)),
        emissiveMap: markSharedTex(new THREE.CanvasTexture(e))
      };
    }
    const theme = CAR_FASCIA_THEMES[carId] || CAR_FASCIA_THEMES.gtr;
    const W = 512;
    const H = 256;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    const b = document.createElement('canvas');
    b.width = W;
    b.height = H;
    const bctx = b.getContext('2d');

    drawThemeGrillePattern(ctx, bctx, W, H, theme, 11);

    // Optional metallic intercooler core silhouette (RX-7 / WRX / GT3)
    if (theme.accent === 'intercooler' || theme.accent === 'gt3_cooler') {
      const icG = ctx.createLinearGradient(W * 0.14, 0, W * 0.86, 0);
      icG.addColorStop(0.0, 'rgba(148, 163, 184, 0.06)');
      icG.addColorStop(0.5, 'rgba(203, 213, 225, 0.24)');
      icG.addColorStop(1.0, 'rgba(148, 163, 184, 0.06)');
      ctx.fillStyle = icG;
      ctx.fillRect(W * 0.14, H * 0.18, W * 0.72, H * 0.64);
    }

    // Gentle top/bottom AO
    const aoT = ctx.createLinearGradient(0, 0, 0, 26);
    aoT.addColorStop(0, 'rgba(5, 8, 13, 0.48)');
    aoT.addColorStop(1, 'rgba(5, 8, 13, 0.0)');
    ctx.fillStyle = aoT;
    ctx.fillRect(0, 0, W, 26);

    const aoB = ctx.createLinearGradient(0, H, 0, H - 22);
    aoB.addColorStop(0, 'rgba(5, 8, 13, 0.45)');
    aoB.addColorStop(1, 'rgba(5, 8, 13, 0.0)');
    ctx.fillStyle = aoB;
    ctx.fillRect(0, H - 22, W, 22);

    // Car-specific horizontal bumper bar, Y-fins, or STI/N crimson trim
    if (theme.accent === 'sti_red') {
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(10, H * 0.18, W - 20, 12);
      bctx.fillStyle = '#e0e0e0';
      bctx.fillRect(10, H * 0.18, W - 20, 12);
    } else if (theme.accent === 'n_red') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(12, H * 0.82, W - 24, 12);
      bctx.fillStyle = '#dcdcdc';
      bctx.fillRect(12, H * 0.82, W - 24, 12);
    } else if (theme.accent === 'y_fin') {
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(28, H * 0.5);
      ctx.lineTo(130, H * 0.5);
      ctx.lineTo(190, H * 0.14);
      ctx.moveTo(130, H * 0.5);
      ctx.lineTo(190, H * 0.86);
      ctx.moveTo(W - 28, H * 0.5);
      ctx.lineTo(W - 130, H * 0.5);
      ctx.lineTo(W - 190, H * 0.14);
      ctx.moveTo(W - 130, H * 0.5);
      ctx.lineTo(W - 190, H * 0.86);
      ctx.stroke();
      bctx.strokeStyle = '#ffffff';
      bctx.lineWidth = 10;
      bctx.stroke();
    } else if (theme.accent === 'center_bar' || theme.accent === 'boss_bar' || theme.accent === 'hellcat_bar' || theme.accent === 'exige_vane') {
      const barY = H * 0.45;
      const barH = H * 0.13;
      const bg = ctx.createLinearGradient(0, barY, 0, barY + barH);
      bg.addColorStop(0, '#333d4f');
      bg.addColorStop(0.4, '#1b222e');
      bg.addColorStop(1, '#0b0e14');
      ctx.fillStyle = bg;
      ctx.fillRect(10, barY, W - 20, barH);
      ctx.fillStyle = 'rgba(203, 213, 225, 0.28)';
      ctx.fillRect(10, barY, W - 20, 2);
      bctx.fillStyle = '#c0c0c0';
      bctx.fillRect(10, barY, W - 20, barH);
    } else if (theme.accent === 'm4_kidney') {
      // M4 Motorsport horizontal twin slats & blue/red subtle trim accent
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(W * 0.14, H * 0.16, 22, 10);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(W * 0.14 + 22, H * 0.16, 22, 10);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(W * 0.14 + 44, H * 0.16, 22, 10);
    } else if (theme.accent === 'amg_lower') {
      // W177 A45 S gloss-black horizontal AMG A-wing crossbar + crisp silver lower highlight
      const aY = H * 0.44;
      const aH = H * 0.16;
      const ag = ctx.createLinearGradient(0, aY, 0, aY + aH);
      ag.addColorStop(0.0, '#2a3342');
      ag.addColorStop(0.32, '#0d1118');
      ag.addColorStop(1.0, '#05070b');
      ctx.fillStyle = ag;
      ctx.fillRect(8, aY, W - 16, aH);
      ctx.fillStyle = 'rgba(203, 213, 225, 0.34)';
      ctx.fillRect(10, aY, W - 20, 2.5);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
      ctx.fillRect(10, H * 0.84, W - 20, 4);
      bctx.fillStyle = '#c8c8c8';
      bctx.fillRect(8, aY, W - 16, aH);
    }

    if (theme.badgeText) {
      const bx = theme.accent === 'm4_kidney' ? W * 0.74 : W * 0.5;
      const by = theme.accent === 'sti_red' ? H * 0.34 : theme.accent === 'n_red' ? H * 0.28 : H * 0.51;
      ctx.fillStyle = theme.badgeBg || '#dc2626';
      roundedRectPath(ctx, bx - 20, by - 14, 40, 28, 4);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 13px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(theme.badgeText, bx, by + 1);
    }

    // Slim beveled outer dark-gray/black frame
    ctx.strokeStyle = '#10151f';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.30)';
    ctx.lineWidth = 2;
    ctx.strokeRect(11, 11, W - 22, H - 22);

    bctx.strokeStyle = '#c8c8c8';
    bctx.lineWidth = 10;
    bctx.strokeRect(5, 5, W - 10, H - 10);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c)),
      bumpMap: markLinearTex(new THREE.CanvasTexture(b))
    };
  }

  function buildCarSideIntakeTexture(carId) {
    if (carId === 'gtr') return buildGtrSideIntakeTexture();
    const theme = CAR_FASCIA_THEMES[carId] || CAR_FASCIA_THEMES.gtr;
    const W = 256;
    const H = 192;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    const b = document.createElement('canvas');
    b.width = W;
    b.height = H;
    const bctx = b.getContext('2d');
    const e = document.createElement('canvas');
    e.width = W;
    e.height = H;
    const ectx = e.getContext('2d');
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, W, H);

    drawThemeGrillePattern(ctx, bctx, W, H, theme, 9);

    const ao = ctx.createLinearGradient(0, 0, 0, H);
    ao.addColorStop(0.0, 'rgba(5, 8, 13, 0.48)');
    ao.addColorStop(0.25, 'rgba(5, 8, 13, 0.0)');
    ao.addColorStop(0.75, 'rgba(5, 8, 13, 0.0)');
    ao.addColorStop(1.0, 'rgba(5, 8, 13, 0.48)');
    ctx.fillStyle = ao;
    ctx.fillRect(0, 0, W, H);

    const fogKind = theme.fogKind || 'none';
    if (fogKind === 'round_rally' || fogKind === 'round_fog' || fogKind === 'round_fin' || fogKind === 'round_amber_combo') {
      // Sculpted dark bezel recess around 3D round fog pod centered at (W*0.5, H*0.5)
      if (fogKind === 'round_fin') {
        ctx.fillStyle = '#252e3d';
        ctx.fillRect(10, H * 0.46, W - 20, 14);
        bctx.fillStyle = '#b4b4b4';
        bctx.fillRect(10, H * 0.46, W - 20, 14);
      }
      const rBezel = fogKind === 'round_rally' ? 46 : 38;
      ctx.fillStyle = '#121721';
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.5, rBezel, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3;
      ctx.stroke();
      bctx.fillStyle = '#d0d0d0';
      bctx.beginPath();
      bctx.arc(W * 0.5, H * 0.5, rBezel, 0, Math.PI * 2);
      bctx.fill();
    } else if (fogKind === 'slim_top_led') {
      // GT3 RS slim upper horizontal LED position/DRL bar backing
      ctx.fillStyle = '#161c28';
      roundedRectPath(ctx, W * 0.12, H * 0.16, W * 0.76, H * 0.14, 4);
      ctx.fill();
      ectx.fillStyle = '#bae6fd';
      roundedRectPath(ectx, W * 0.16, H * 0.19, W * 0.68, H * 0.08, 3);
      ectx.fill();
      // Horizontal cooler vane
      ctx.fillStyle = '#262f3e';
      ctx.fillRect(10, H * 0.52, W - 20, 12);
    } else if (fogKind === 'vert_led') {
      // MX-5 vertical slim LED fog bar recess
      ctx.fillStyle = '#161c28';
      roundedRectPath(ctx, W * 0.40, H * 0.16, W * 0.20, H * 0.68, 5);
      ctx.fill();
      ectx.fillStyle = '#bae6fd';
      roundedRectPath(ectx, W * 0.44, H * 0.20, W * 0.12, H * 0.60, 4);
      ectx.fill();
    } else if (carId === 'a45') {
      // W177 A45 S: twin crisp horizontal gloss-black AMG aero louvre fins across side bumper duct
      [0.34, 0.64].forEach((yf) => {
        const fy = H * yf;
        ctx.fillStyle = '#0d1118';
        ctx.fillRect(8, fy - 9, W - 16, 18);
        ctx.fillStyle = 'rgba(203, 213, 225, 0.36)';
        ctx.fillRect(8, fy - 9, W - 16, 2.5);
        ctx.fillStyle = '#1f2735';
        ctx.fillRect(8, fy + 6, W - 16, 3);
        bctx.fillStyle = '#c8c8c8';
        bctx.fillRect(8, fy - 9, W - 16, 18);
      });
    } else if (carId === 'ioniq6n') {
      // IONIQ 6 N: sealed EV side aero curtain + glowing ice-white/cyan Parametric Pixel DRL matrix
      const scGrad = ctx.createLinearGradient(0, 0, W, H);
      scGrad.addColorStop(0.0, '#182538');
      scGrad.addColorStop(0.55, '#101826');
      scGrad.addColorStop(1.0, '#090e17');
      ctx.fillStyle = scGrad;
      ctx.fillRect(10, 10, W - 20, H - 20);
      bctx.fillStyle = '#787878';
      bctx.fillRect(10, 10, W - 20, H - 20);

      // Subtle vertical air-curtain slot seam
      ctx.fillStyle = 'rgba(4, 8, 14, 0.85)';
      ctx.fillRect(W * 0.14, 24, 6, H - 48);
      ctx.fillStyle = 'rgba(125, 195, 245, 0.25)';
      ctx.fillRect(W * 0.14 + 6, 24, 2, H - 48);
      bctx.fillStyle = '#303030';
      bctx.fillRect(W * 0.14, 24, 6, H - 48);

      // Two staggered rows of Parametric Pixel DRL LED blocks (ice-white / cyan)
      const cols = 6;
      const startX = W * 0.26;
      const gapX = 6;
      const pw = (W * 0.62 - gapX * (cols - 1)) / cols;
      const ph = 18;
      [0.30, 0.50].forEach((rowF, rowIdx) => {
        const py = H * rowF;
        for (let i = 0; i < cols; i++) {
          const px = startX + i * (pw + gapX) + (rowIdx === 1 ? 3 : 0);
          if (px + pw > W - 16) continue;
          const glow = ctx.createRadialGradient(px + pw * 0.5, py + ph * 0.5, 1, px + pw * 0.5, py + ph * 0.5, pw * 0.95);
          glow.addColorStop(0, 'rgba(125, 211, 252, 0.72)');
          glow.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
          ctx.fillStyle = glow;
          ctx.fillRect(px - 5, py - 5, pw + 10, ph + 10);

          ctx.fillStyle = '#e0f7ff';
          roundedRectPath(ctx, px, py, pw, ph, 2.5);
          ctx.fill();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.4;
          ctx.stroke();

          ectx.fillStyle = '#7dd3fc';
          roundedRectPath(ectx, px - 1, py - 1, pw + 2, ph + 2, 3);
          ectx.fill();
          ectx.fillStyle = '#f0fcff';
          roundedRectPath(ectx, px + 2, py + 2, Math.max(2, pw - 4), Math.max(2, ph - 4), 1.5);
          ectx.fill();

          bctx.fillStyle = '#e0e0e0';
          roundedRectPath(bctx, px, py, pw, ph, 2.5);
          bctx.fill();
        }
      });

      // Lower N crimson micro-lip accent
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(14, H * 0.80, W - 28, 9);
      bctx.fillStyle = '#d0d0d0';
      bctx.fillRect(14, H * 0.80, W - 28, 9);
    } else {
      // Sleek horizontal gunmetal aero vane (M4, Avante N, S2K, Exige, Huracan)
      ctx.fillStyle = '#242d3b';
      ctx.fillRect(10, H * 0.47, W - 20, 13);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.34)';
      ctx.fillRect(10, H * 0.47, W - 20, 2);
      bctx.fillStyle = '#a8a8a8';
      bctx.fillRect(10, H * 0.47, W - 20, 13);
    }

    ctx.strokeStyle = '#10151f';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(11, 11, W - 22, H - 22);

    bctx.strokeStyle = '#c8c8c8';
    bctx.lineWidth = 10;
    bctx.strokeRect(5, 5, W - 10, H - 10);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c)),
      bumpMap: markLinearTex(new THREE.CanvasTexture(b)),
      emissiveMap: fogKind !== 'none' ? markSharedTex(new THREE.CanvasTexture(e)) : null,
      fogKind
    };
  }

  function buildCarHeadlightBackingTexture(carId, tint) {
    if (carId === 'gtr') return buildGtrHeadlightBackingTexture(tint);
    if (carId === 'ioniq6n') {
      const isYellow = tint === 'yellow';
      const isSmoke = tint === 'smoke';
      const W = 512;
      const H = 256;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0.0, isSmoke ? '#04070c' : '#08101c');
      bg.addColorStop(0.45, isSmoke ? '#0d1524' : '#122036');
      bg.addColorStop(1.0, '#05080f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle Performance Blue upper visor tint
      const brow = ctx.createLinearGradient(0, 0, 0, H * 0.24);
      brow.addColorStop(0, 'rgba(5, 10, 18, 0.96)');
      brow.addColorStop(1, 'rgba(14, 28, 46, 0.0)');
      ctx.fillStyle = brow;
      ctx.fillRect(0, 0, W, H * 0.24);

      // Recessed pixel-matrix optical shelf
      ctx.fillStyle = 'rgba(15, 23, 38, 0.72)';
      roundedRectPath(ctx, 22, H * 0.26, W - 44, H * 0.48, 8);
      ctx.fill();
      ctx.strokeStyle = isSmoke ? 'rgba(56, 78, 108, 0.45)' : 'rgba(99, 163, 216, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Two staggered rows of sharp Parametric Pixel LED blocks (ice-white / cyan)
      const cols = 10;
      const padX = 40;
      const gapX = 10;
      const pw = (W - padX * 2 - gapX * (cols - 1)) / cols;
      const ph = 32;
      const coreColor = isYellow ? '#fef08a' : isSmoke ? '#bae6fd' : '#e8fbff';
      const rimColor = isYellow ? '#f59e0b' : isSmoke ? '#38bdf8' : '#38bdf8';
      const glowRgb = isYellow ? '250, 204, 21' : '125, 211, 252';
      [0.32, 0.52].forEach((rf, rowIdx) => {
        const py = H * rf;
        for (let i = 0; i < cols; i++) {
          const px = padX + i * (pw + gapX) + (rowIdx === 1 ? 4 : -4);
          const glow = ctx.createRadialGradient(px + pw * 0.5, py + ph * 0.5, 2, px + pw * 0.5, py + ph * 0.5, pw * 0.9);
          glow.addColorStop(0, `rgba(${glowRgb}, ${isSmoke ? 0.42 : 0.76})`);
          glow.addColorStop(1, `rgba(${glowRgb}, 0.0)`);
          ctx.fillStyle = glow;
          ctx.fillRect(px - 8, py - 8, pw + 16, ph + 16);

          ctx.fillStyle = coreColor;
          roundedRectPath(ctx, px, py, pw, ph, 4);
          ctx.fill();
          ctx.strokeStyle = rimColor;
          ctx.lineWidth = 2;
          ctx.stroke();

          // Crisp inner diode highlight
          ctx.fillStyle = '#ffffff';
          roundedRectPath(ctx, px + 5, py + 6, Math.max(4, pw - 10), Math.max(4, ph - 14), 2);
          ctx.fill();
        }
      });

      // Clean brushed lower shelf hairline
      ctx.fillStyle = 'rgba(148, 197, 240, 0.28)';
      ctx.fillRect(32, H * 0.80, W - 64, 3);

      ctx.strokeStyle = '#070a10';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, W - 10, H - 10);

      return {
        map: markSharedTex(new THREE.CanvasTexture(c))
      };
    }
    const isYellow = tint === 'yellow';
    const isSmoke = tint === 'smoke';
    const W = 512;
    const H = 256;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.0, isSmoke ? '#05070b' : '#090d16');
    bg.addColorStop(0.45, isSmoke ? '#0d131f' : '#141c2b');
    bg.addColorStop(1.0, '#06080e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle smoked upper visor
    const brow = ctx.createLinearGradient(0, 0, 0, H * 0.26);
    brow.addColorStop(0, 'rgba(4, 6, 10, 0.96)');
    brow.addColorStop(1, 'rgba(8, 12, 19, 0.0)');
    ctx.fillStyle = brow;
    ctx.fillRect(0, 0, W, H * 0.26);

    // Subtle gunmetal/chrome horizontal optical backing shelf
    const shelf = ctx.createLinearGradient(0, H * 0.34, 0, H * 0.72);
    shelf.addColorStop(0, isYellow ? 'rgba(86, 74, 34, 0.25)' : 'rgba(56, 70, 92, 0.30)');
    shelf.addColorStop(0.5, isYellow ? 'rgba(116, 98, 38, 0.22)' : 'rgba(84, 100, 128, 0.28)');
    shelf.addColorStop(1, 'rgba(10, 14, 22, 0.0)');
    ctx.fillStyle = shelf;
    ctx.fillRect(24, H * 0.34, W - 48, H * 0.38);

    // Diagonal brushed partition accent
    ctx.strokeStyle = isSmoke ? '#2b3648' : '#4a5a73';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W * 0.44, H * 0.20);
    ctx.lineTo(W * 0.56, H * 0.76);
    ctx.stroke();

    ctx.strokeStyle = '#070a10';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c))
    };
  }

  function buildCarTaillightBackingTexture(carId, tint) {
    if (carId === 'gtr') return buildGtrTaillightBackingTexture(tint);
    if (carId === 'ioniq6n') {
      const isSmoke = tint === 'smoke';
      const isClear = tint === 'clear';
      const W = 512;
      const H = 256;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');

      // Deep smoked gloss-black EV rear lightbar panel with clean horizontal framing (zero exhaust cutouts)
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      if (isSmoke) {
        bg.addColorStop(0.0, '#05070b');
        bg.addColorStop(0.5, '#12080e');
        bg.addColorStop(1.0, '#04060a');
      } else if (isClear) {
        bg.addColorStop(0.0, '#0d121c');
        bg.addColorStop(0.5, '#1a121b');
        bg.addColorStop(1.0, '#080c14');
      } else {
        bg.addColorStop(0.0, '#0b0509');
        bg.addColorStop(0.5, '#22060e');
        bg.addColorStop(1.0, '#080407');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle glossy horizontal channel recess framing the full-width pixel bar
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.fillRect(14, H * 0.24, W - 28, H * 0.50);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(14, H * 0.24, W - 28, 2);
      ctx.fillRect(14, H * 0.74, W - 28, 2);

      // Full-width Parametric Pixel ruby-red LED array (2 crisp horizontal rows)
      const cols = 14;
      const padX = 24;
      const gapX = 8;
      const pw = (W - padX * 2 - gapX * (cols - 1)) / cols;
      const ph = 34;
      const coreColor = isSmoke ? '#e11d48' : isClear ? '#fb7185' : '#ff1f44';
      const hotColor = isSmoke ? '#fda4af' : isClear ? '#ffe4e6' : '#ff8ca1';
      const glowRgb = isClear ? '251, 113, 133' : '255, 31, 68';
      [0.31, 0.52].forEach((rf) => {
        const py = H * rf;
        for (let i = 0; i < cols; i++) {
          const px = padX + i * (pw + gapX);
          const glow = ctx.createRadialGradient(px + pw * 0.5, py + ph * 0.5, 2, px + pw * 0.5, py + ph * 0.5, pw * 0.95);
          glow.addColorStop(0, `rgba(${glowRgb}, ${isSmoke ? 0.55 : 0.85})`);
          glow.addColorStop(1, `rgba(${glowRgb}, 0.0)`);
          ctx.fillStyle = glow;
          ctx.fillRect(px - 8, py - 8, pw + 16, ph + 16);

          ctx.fillStyle = coreColor;
          roundedRectPath(ctx, px, py, pw, ph, 3.5);
          ctx.fill();

          // Sharp inner pixel hot-spot
          ctx.fillStyle = hotColor;
          roundedRectPath(ctx, px + 4, py + 6, Math.max(4, pw - 8), Math.max(4, ph - 12), 2);
          ctx.fill();
        }
      });

      // Clean EV lower diffuser aero strake framing (no exhaust cutouts)
      ctx.fillStyle = '#0c111a';
      ctx.fillRect(16, H * 0.82, W - 32, 20);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.20)';
      for (let i = 1; i <= 5; i++) {
        const sx = (W * i) / 6;
        ctx.fillRect(sx - 1.5, H * 0.82, 3, 20);
      }
      // Subtle ruby reflector hairline along lower diffuser rim
      ctx.fillStyle = isSmoke ? 'rgba(225, 29, 72, 0.45)' : 'rgba(255, 31, 68, 0.72)';
      ctx.fillRect(28, H * 0.79, W - 56, 3);

      ctx.strokeStyle = '#07090e';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, W - 10, H - 10);

      return {
        map: markSharedTex(new THREE.CanvasTexture(c))
      };
    }
    const isSmoke = tint === 'smoke';
    const isClear = tint === 'clear';
    const W = 512;
    const H = 256;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    if (isSmoke) {
      bg.addColorStop(0, '#090c12');
      bg.addColorStop(0.5, '#17141b');
      bg.addColorStop(1, '#06080d');
    } else if (isClear) {
      bg.addColorStop(0, '#131822');
      bg.addColorStop(0.5, '#202836');
      bg.addColorStop(1, '#0c1017');
    } else {
      bg.addColorStop(0, '#1c060b');
      bg.addColorStop(0.5, '#3b0c14');
      bg.addColorStop(1, '#120407');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle recessed internal housing ribs for crisp parallax behind 3D LED guides
    ctx.fillStyle = 'rgba(6, 8, 12, 0.55)';
    for (let k = 1; k <= 3; k++) {
      ctx.fillRect(28, (H * k) / 4 - 4, W - 56, 8);
    }

    ctx.strokeStyle = '#07090e';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c))
    };
  }

  function getCachedAsset(key, builder, extUrl) {
    if (_texCache[key]) return _texCache[key];
    const res = builder();
    if (extUrl) {
      if (extUrl.map) res.map = loadExternalOverride(extUrl.map, res.map);
      if (extUrl.emissiveMap) res.emissiveMap = loadExternalOverride(extUrl.emissiveMap, res.emissiveMap);
    }
    _texCache[key] = res;
    return res;
  }

  ApexGP.FasciaAssets = {
    hasAssetMode(carId) {
      return !!ASSET_CARS[carId];
    },
    getHeadlightBacking(carId, tint) {
      const t = tint === 'yellow' ? 'yellow' : tint === 'smoke' ? 'smoke' : 'clear';
      return getCachedAsset(`${carId}|hl_back|${t}`, () => buildCarHeadlightBackingTexture(carId, t));
    },
    getHeadlightCoverFrit(carId, tint) {
      const t = tint === 'yellow' ? 'yellow' : tint === 'smoke' ? 'smoke' : 'clear';
      return getCachedAsset(`shared|hl_cover|${t}`, () => buildGtrHeadlightCoverFritTexture(t));
    },
    getTaillightBacking(carId, tint) {
      const t = tint === 'smoke' ? 'smoke' : tint === 'clear' ? 'clear' : 'ruby';
      return getCachedAsset(`${carId}|tl_back|${t}`, () => buildCarTaillightBackingTexture(carId, t));
    },
    getTaillightCoverFrit(carId, tint) {
      const t = tint === 'smoke' ? 'smoke' : tint === 'clear' ? 'clear' : 'ruby';
      return getCachedAsset(`shared|tl_cover|${t}`, () => buildGtrTaillightCoverFritTexture(t));
    },
    getCenterGrille(carId) {
      const ov = EXTERNAL_OVERRIDES[carId];
      return getCachedAsset(
        `${carId}|cgrille`,
        () => buildCarCenterGrilleTexture(carId),
        ov && ov.centerGrille ? { map: ov.centerGrille } : null
      );
    },
    getSideIntake(carId) {
      const ov = EXTERNAL_OVERRIDES[carId];
      return getCachedAsset(
        `${carId}|sintake`,
        () => buildCarSideIntakeTexture(carId),
        ov && ov.sideIntake ? { map: ov.sideIntake } : null
      );
    },
    getKidneyGrille(carId, side) {
      const tag = side > 0 ? 'R' : 'L';
      return getCachedAsset(`${carId}|kidney|${tag}`, () => buildM4KidneyGrilleTexture(side));
    },
    getPanamericanaGrille(carId) {
      return getCachedAsset(`${carId}|panamericana`, () => buildAmgPanamericanaGrilleTexture());
    }
  };
})();
