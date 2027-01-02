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
      pattern: 'ev_sealed',
      bgColor: '#0c1017',
      shadowColor: '#05070b',
      meshColor: '#1a2230',
      hiColor: '#63a3d8',
      accent: 'ioniq6n_ev',
      badgeText: 'N',
      badgeBg: '#e11d48',
      fogKind: 'none'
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

    // Deep recessed dark-graphite cavity behind F90/F-body paired double-slat M kidneys
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.0, '#070a0f');
    bg.addColorStop(0.45, '#151b26');
    bg.addColorStop(1.0, '#080b11');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    bctx.fillStyle = '#000000';
    bctx.fillRect(0, 0, W, H);

    // Subtle dark horizontal backing radiator core
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    for (let y = 26; y < H - 20; y += 15) {
      ctx.fillRect(16, y, W - 32, 3);
    }

    // Authentic BMW F90 / F-body: 6 crisp paired double-bar vertical M slats
    const pairCount = 6;
    const padX = 28;
    const usableW = W - padX * 2;
    const mColors = ['#38bdf8', '#1d4ed8', '#dc2626'];
    const drawKidneyPath = (tCtx, inset) => {
      const x0 = inset;
      const y0 = inset;
      const x1 = W - inset;
      const y1 = H - inset;
      const innerLeft = side > 0;
      tCtx.beginPath();
      if (innerLeft) {
        tCtx.moveTo(x0 + 28, y0);
        tCtx.lineTo(x1 - 24, y0 + 2);
        tCtx.quadraticCurveTo(x1, y0 + 4, x1, y0 + 30);
        tCtx.lineTo(x1 - 4, y1 - 28);
        tCtx.quadraticCurveTo(x1 - 8, y1, x1 - 36, y1);
        tCtx.lineTo(x0 + 22, y1);
        tCtx.quadraticCurveTo(x0, y1, x0, y1 - 24);
        tCtx.lineTo(x0 + 4, y0 + 26);
        tCtx.quadraticCurveTo(x0 + 6, y0, x0 + 28, y0);
      } else {
        tCtx.moveTo(x0 + 24, y0 + 2);
        tCtx.lineTo(x1 - 28, y0);
        tCtx.quadraticCurveTo(x1 - 6, y0, x1 - 4, y0 + 26);
        tCtx.lineTo(x1, y1 - 24);
        tCtx.quadraticCurveTo(x1, y1, x1 - 22, y1);
        tCtx.lineTo(x0 + 36, y1);
        tCtx.quadraticCurveTo(x0 + 8, y1, x0 + 4, y1 - 28);
        tCtx.lineTo(x0, y0 + 30);
        tCtx.quadraticCurveTo(x0, y0 + 4, x0 + 24, y0 + 2);
      }
      tCtx.closePath();
    };

    ctx.save();
    drawKidneyPath(ctx, 10);
    ctx.clip();

    for (let i = 0; i < pairCount; i++) {
      const cx = padX + ((i + 0.5) / pairCount) * usableW;
      const isMSlat = side > 0 && i >= pairCount - 3;
      const mCol = isMSlat ? mColors[i - (pairCount - 3)] : null;

      // Recessed shadow gap between paired double-bars
      ctx.fillStyle = '#030508';
      ctx.fillRect(cx - 10, 8, 20, H - 16);

      [-5.2, 5.2].forEach((off, bi) => {
        const bx = cx + off;
        const sg = ctx.createLinearGradient(bx - 3.2, 0, bx + 3.2, 0);
        if (mCol) {
          sg.addColorStop(0.0, mCol);
          sg.addColorStop(0.55, mCol);
          sg.addColorStop(1.0, '#111827');
        } else {
          sg.addColorStop(0.0, '#94a3b8');
          sg.addColorStop(0.35, bi === 0 ? '#64748b' : '#475569');
          sg.addColorStop(0.8, '#1e293b');
          sg.addColorStop(1.0, '#0f172a');
        }
        ctx.fillStyle = sg;
        ctx.fillRect(bx - 3.1, 8, 6.2, H - 16);

        bctx.fillStyle = '#a8a8a8';
        bctx.fillRect(bx - 3.1, 8, 6.2, H - 16);
      });
    }
    ctx.restore();

    // Bold beveled gloss-black F90 outer kidney surround + crisp satin edge highlight
    ctx.strokeStyle = '#0a0e15';
    ctx.lineWidth = 16;
    drawKidneyPath(ctx, 8);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(203, 213, 225, 0.42)';
    ctx.lineWidth = 2.5;
    drawKidneyPath(ctx, 14);
    ctx.stroke();

    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 3;
    drawKidneyPath(ctx, 4);
    ctx.stroke();

    bctx.strokeStyle = '#c8c8c8';
    bctx.lineWidth = 14;
    drawKidneyPath(bctx, 7);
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

  function drawHyundaiHEmblem(ctx, cx, cy, rx, ry) {
    ctx.save();
    // Dark gloss-black oval recess
    ctx.fillStyle = '#070a0f';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Brushed metallic silver oval ring
    const ringGrad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
    ringGrad.addColorStop(0.0, '#e2e8f0');
    ringGrad.addColorStop(0.45, '#94a3b8');
    ringGrad.addColorStop(1.0, '#cbd5e1');
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = Math.max(2, ry * 0.22);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx - ctx.lineWidth * 0.45, ry - ctx.lineWidth * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Stylized slanted Hyundai 'H'
    const tilt = rx * 0.14;
    const hw = rx * 0.48;
    const hh = ry * 0.56;
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = Math.max(2.2, ry * 0.24);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    // Left vertical slanted leg
    ctx.moveTo(cx - hw + tilt * 0.6, cy - hh);
    ctx.lineTo(cx - hw - tilt * 0.6, cy + hh);
    // Right vertical slanted leg
    ctx.moveTo(cx + hw + tilt * 0.6, cy - hh);
    ctx.lineTo(cx + hw - tilt * 0.6, cy + hh);
    // Curved diagonal crossbar
    ctx.moveTo(cx - hw + tilt * 0.1, cy + hh * 0.08);
    ctx.quadraticCurveTo(cx, cy - hh * 0.16, cx + hw - tilt * 0.1, cy - hh * 0.08);
    ctx.stroke();
    ctx.restore();
  }

  function drawHyundaiNBadge(ctx, cx, cy, size, darkPlate) {
    ctx.save();
    if (darkPlate) {
      const pw = size * 1.95;
      const ph = size * 1.15;
      ctx.fillStyle = 'rgba(7, 10, 15, 0.94)';
      roundedRectPath(ctx, cx - pw * 0.5, cy - ph * 0.5, pw, ph, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.translate(cx, cy);
    // Subtle italic skew mimicking Hyundai N monogram
    ctx.transform(1, 0, -0.24, 1, 0, 0);
    // Tiny N crimson slash accent on leading edge
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(-size * 0.72, -size * 0.36, size * 0.16, size * 0.72);
    // Crisp white stylized N
    ctx.fillStyle = '#f8fafc';
    ctx.font = `900 ${Math.round(size * 0.92)}px "Segoe UI", "Arial Black", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', size * 0.08, size * 0.04);
    ctx.restore();
  }

  function buildIoniq6nHeadlightBackingTexture(tint) {
    const W = 512;
    const H = 256;
    const isSmoke = tint === 'smoke';

    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const e = document.createElement('canvas');
    e.width = W;
    e.height = H;
    const ectx = e.getContext('2d');
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, W, H);

    // Deep gloss-black EV housing backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.0, '#04060a');
    bg.addColorStop(0.45, isSmoke ? '#090d16' : '#0f1522');
    bg.addColorStop(0.65, '#070a10');
    bg.addColorStop(1.0, '#030508');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Razor-thin slanted slit-eye channel across the housing
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(22, H * 0.44);
    ctx.lineTo(W - 22, H * 0.24);
    ctx.lineTo(W - 22, H * 0.62);
    ctx.lineTo(22, H * 0.78);
    ctx.closePath();

    const chGrad = ctx.createLinearGradient(0, H * 0.24, 0, H * 0.78);
    chGrad.addColorStop(0.0, '#141c2b');
    chGrad.addColorStop(0.45, '#0b1019');
    chGrad.addColorStop(1.0, '#05070c');
    ctx.fillStyle = chGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Upper & lower gloss-black aggressive eyelid rim
    ctx.strokeStyle = '#05070b';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(14, H * 0.40);
    ctx.lineTo(W - 14, H * 0.20);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(14, H * 0.82);
    ctx.lineTo(W - 14, H * 0.66);
    ctx.stroke();

    // EXACTLY 4 crisp, brightly glowing, well-separated ice-white LED pixel blocks
    const pixelCount = 4;
    const xStart = 58;
    const xEnd = W - 58;
    const totalSpan = xEnd - xStart;
    const slotW = totalSpan / pixelCount;
    const pxW = slotW * 0.64; // wide dark gap for unmistakable 4-dot separation
    const pxH = 44;

    for (let i = 0; i < pixelCount; i++) {
      const t = (i + 0.5) / pixelCount;
      const cx = xStart + t * totalSpan;
      // Follow the sharp upward outward slant of the slit-eye housing
      const cy = H * (0.61 - 0.18 * t);
      const ang = -0.095;

      // Subtle ice-blue halo on both map and emissiveMap
      [
        { target: ctx, r: pxW * 0.82, col0: 'rgba(186, 230, 253, 0.52)', col1: 'rgba(14, 165, 233, 0.0)' },
        { target: ectx, r: pxW * 0.88, col0: 'rgba(224, 242, 254, 0.85)', col1: 'rgba(56, 189, 248, 0.0)' }
      ].forEach(({ target, r, col0, col1 }) => {
        const halo = target.createRadialGradient(cx, cy, 4, cx, cy, r);
        halo.addColorStop(0.0, col0);
        halo.addColorStop(1.0, col1);
        target.fillStyle = halo;
        target.beginPath();
        target.arc(cx, cy, r, 0, Math.PI * 2);
        target.fill();
      });

      // Individual dark bezel recess around each pixel
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = '#030508';
      roundedRectPath(ctx, -pxW * 0.5 - 6, -pxH * 0.5 - 6, pxW + 12, pxH + 12, 6);
      ctx.fill();

      // Bright crisp ice-white LED pixel core
      const ledGrad = ctx.createLinearGradient(0, -pxH * 0.5, 0, pxH * 0.5);
      ledGrad.addColorStop(0.0, '#ffffff');
      ledGrad.addColorStop(0.55, '#f0f9ff');
      ledGrad.addColorStop(1.0, '#bae6fd');
      ctx.fillStyle = ledGrad;
      roundedRectPath(ctx, -pxW * 0.5, -pxH * 0.5, pxW, pxH, 4);
      ctx.fill();
      ctx.restore();

      // Matching crisp block on emissiveMap
      ectx.save();
      ectx.translate(cx, cy);
      ectx.rotate(ang);
      ectx.fillStyle = '#f0f9ff';
      roundedRectPath(ectx, -pxW * 0.5, -pxH * 0.5, pxW, pxH, 4);
      ectx.fill();
      ectx.restore();
    }
    ctx.restore();

    // Crisp outer perimeter frame
    ctx.strokeStyle = '#06080d';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c)),
      emissiveMap: markSharedTex(new THREE.CanvasTexture(e))
    };
  }

  function buildIoniq6nCenterGrilleTexture() {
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

    // Sealed gloss-black wide EV aero bumper (ZERO honeycomb mesh)
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.0, '#121824');
    bg.addColorStop(0.18, '#0c1018');
    bg.addColorStop(0.52, '#080b11');
    bg.addColorStop(0.88, '#05070c');
    bg.addColorStop(1.0, '#030407');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    bctx.fillStyle = '#202020';
    bctx.fillRect(0, 0, W, H);

    // Subtle upper nose bevel sheen (separates sealed EV upper fascia from lower intake flaps)
    const upperSheen = ctx.createLinearGradient(0, 0, 0, H * 0.36);
    upperSheen.addColorStop(0.0, 'rgba(148, 163, 184, 0.18)');
    upperSheen.addColorStop(0.55, 'rgba(148, 163, 184, 0.04)');
    upperSheen.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = upperSheen;
    ctx.fillRect(10, 6, W - 20, H * 0.34);

    // Horizontal bumper crease bar separating sealed upper nose & active-flap cooling band
    const midBarY = H * 0.36;
    ctx.fillStyle = '#18202f';
    ctx.fillRect(14, midBarY, W - 28, 10);
    ctx.fillStyle = 'rgba(203, 213, 225, 0.28)';
    ctx.fillRect(14, midBarY, W - 28, 2);
    bctx.fillStyle = '#a8a8a8';
    bctx.fillRect(14, midBarY, W - 28, 10);

    // Clean recessed horizontal active-flap EV aero slats (no mesh!)
    const slatCount = 4;
    const slatStartY = H * 0.44;
    const slatEndY = H * 0.80;
    const slatStep = (slatEndY - slatStartY) / slatCount;
    for (let i = 0; i < slatCount; i++) {
      const sy = slatStartY + i * slatStep;
      // Dark recessed channel shadow
      ctx.fillStyle = '#030406';
      ctx.fillRect(26, sy, W - 52, slatStep * 0.46);
      // Raised satin-black flap blade
      const fg = ctx.createLinearGradient(0, sy + slatStep * 0.42, 0, sy + slatStep * 0.88);
      fg.addColorStop(0.0, '#2a3447');
      fg.addColorStop(0.28, '#141a26');
      fg.addColorStop(1.0, '#090c12');
      ctx.fillStyle = fg;
      ctx.fillRect(22, sy + slatStep * 0.44, W - 44, slatStep * 0.44);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.20)';
      ctx.fillRect(22, sy + slatStep * 0.44, W - 44, 1.8);

      bctx.fillStyle = '#000000';
      bctx.fillRect(26, sy, W - 52, slatStep * 0.46);
      bctx.fillStyle = '#9e9e9e';
      bctx.fillRect(22, sy + slatStep * 0.44, W - 44, slatStep * 0.44);
    }

    // Subtle gloss-black center radar sensor square inside active-flap bay
    ctx.fillStyle = '#0a0e16';
    roundedRectPath(ctx, W * 0.5 - 32, H * 0.47, 64, 52, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Note: H emblem & N badge are rendered as flush 3D canvas decals in renderer.js to avoid duplicates.

    // Sharp N crimson red lower splitter stripe spanning full bottom edge
    const redY = H * 0.855;
    const redH = H * 0.088;
    const rg = ctx.createLinearGradient(0, redY, 0, redY + redH);
    rg.addColorStop(0.0, '#f43f5e');
    rg.addColorStop(0.32, '#e11d48');
    rg.addColorStop(1.0, '#9f1239');
    ctx.fillStyle = rg;
    ctx.fillRect(6, redY, W - 12, redH);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(6, redY, W - 12, 2);

    bctx.fillStyle = '#e0e0e0';
    bctx.fillRect(6, redY, W - 12, redH);

    // Slim beveled gloss-black outer frame
    ctx.strokeStyle = '#070a10';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.26)';
    ctx.lineWidth = 2;
    ctx.strokeRect(11, 11, W - 22, H - 22);

    bctx.strokeStyle = '#c0c0c0';
    bctx.lineWidth = 10;
    bctx.strokeRect(5, 5, W - 10, H - 10);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c)),
      bumpMap: markLinearTex(new THREE.CanvasTexture(b))
    };
  }

  function buildIoniq6nSideIntakeTexture() {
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

    // Gloss-black sculpted EV corner air-curtain bezel (NO honeycomb mesh)
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0.0, '#131a27');
    bg.addColorStop(0.45, '#0b0f17');
    bg.addColorStop(1.0, '#05070b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    bctx.fillStyle = '#303030';
    bctx.fillRect(0, 0, W, H);

    // Sculpted diagonal vertical EV air-curtain duct opening
    ctx.fillStyle = '#020305';
    ctx.beginPath();
    ctx.moveTo(W * 0.24, H * 0.14);
    ctx.lineTo(W * 0.54, H * 0.14);
    ctx.lineTo(W * 0.66, H * 0.78);
    ctx.lineTo(W * 0.34, H * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    bctx.fillStyle = '#000000';
    bctx.beginPath();
    bctx.moveTo(W * 0.24, H * 0.14);
    bctx.lineTo(W * 0.54, H * 0.14);
    bctx.lineTo(W * 0.66, H * 0.78);
    bctx.lineTo(W * 0.34, H * 0.78);
    bctx.closePath();
    bctx.fill();

    // Subtle gloss-black aero guide vanes inside corner duct
    [0.38, 0.60].forEach((yf) => {
      ctx.fillStyle = '#182130';
      ctx.fillRect(14, H * yf, W - 28, 10);
      ctx.fillStyle = 'rgba(203, 213, 225, 0.22)';
      ctx.fillRect(14, H * yf, W - 28, 1.8);
      bctx.fillStyle = '#a8a8a8';
      bctx.fillRect(14, H * yf, W - 28, 10);
    });

    // Crisp N crimson red bottom lip accent spanning lower edge
    const lipY = H * 0.83;
    const lipH = H * 0.11;
    const rg = ctx.createLinearGradient(0, lipY, 0, lipY + lipH);
    rg.addColorStop(0.0, '#f43f5e');
    rg.addColorStop(0.35, '#e11d48');
    rg.addColorStop(1.0, '#9f1239');
    ctx.fillStyle = rg;
    ctx.fillRect(6, lipY, W - 12, lipH);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(6, lipY, W - 12, 2);

    bctx.fillStyle = '#e0e0e0';
    bctx.fillRect(6, lipY, W - 12, lipH);

    // Outer gloss-black beveled frame
    ctx.strokeStyle = '#070a10';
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
      emissiveMap: null,
      fogKind: 'none'
    };
  }

  function buildIoniq6nTaillightBackingTexture(tint) {
    const W = 1024;
    const H = 256;
    const isSmoke = tint === 'smoke';

    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const e = document.createElement('canvas');
    e.width = W;
    e.height = H;
    const ectx = e.getContext('2d');
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, W, H);

    // Full-width deep gloss-black smoked light bar panel (real IONIQ 6 N rear fascia)
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.0, '#05070c');
    bg.addColorStop(0.18, '#0c1018');
    bg.addColorStop(0.55, isSmoke ? '#080b12' : '#10141f');
    bg.addColorStop(0.86, '#06080d');
    bg.addColorStop(1.0, '#040508');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle curved horizontal upper sheen reflection across the black panel
    const sheen = ctx.createLinearGradient(0, H * 0.14, 0, H * 0.34);
    sheen.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    sheen.addColorStop(0.5, 'rgba(226, 232, 240, 0.11)');
    sheen.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(14, H * 0.14, W - 28, H * 0.20);

    // Recessed sleek horizontal groove under pixel band
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.fillRect(18, H * 0.67, W - 36, 2);

    // Outer left & right: crisp glowing ruby-red 2-row Parametric Pixel LED matrix (5 cols × 2 rows)
    const drawPixelCluster = (startX, dir) => {
      const cols = 5;
      const pw = 24;
      const ph = 20;
      const gapX = 9;
      const rowY = [H * 0.30, H * 0.44];
      for (let r = 0; r < 2; r++) {
        for (let i = 0; i < cols; i++) {
          const px = startX + dir * i * (pw + gapX);
          const py = rowY[r];
          const cx = px + pw * 0.5;
          const cy = py + ph * 0.5;

          [
            { target: ctx, rad: 24, c0: 'rgba(255, 42, 79, 0.58)', c1: 'rgba(225, 29, 72, 0.0)' },
            { target: ectx, rad: 28, c0: 'rgba(255, 48, 86, 0.92)', c1: 'rgba(225, 29, 72, 0.0)' }
          ].forEach(({ target, rad, c0, c1 }) => {
            const g = target.createRadialGradient(cx, cy, 2, cx, cy, rad);
            g.addColorStop(0.0, c0);
            g.addColorStop(1.0, c1);
            target.fillStyle = g;
            target.beginPath();
            target.arc(cx, cy, rad, 0, Math.PI * 2);
            target.fill();
          });

          const pg = ctx.createLinearGradient(px, py, px, py + ph);
          pg.addColorStop(0.0, '#fecdd3');
          pg.addColorStop(0.28, '#ff2a4f');
          pg.addColorStop(1.0, '#be123c');
          ctx.fillStyle = pg;
          roundedRectPath(ctx, px, py, pw, ph, 3);
          ctx.fill();

          ectx.fillStyle = '#ff2a4f';
          roundedRectPath(ectx, px, py, pw, ph, 3);
          ectx.fill();
        }
      }
    };
    drawPixelCluster(28, 1);
    drawPixelCluster(W - 28 - 24, -1);

    // Center dotted subtle red pixels flanking stealth spaced-out "I O N I Q 6" lettering
    const dotMidY = H * 0.415;
    const leftDots = [226, 256, 286, 316, 346];
    const rightDots = [W - 346, W - 316, W - 286, W - 256, W - 226];
    leftDots.concat(rightDots).forEach((cx) => {
      ctx.fillStyle = 'rgba(225, 29, 72, 0.68)';
      roundedRectPath(ctx, cx - 4, dotMidY - 4, 8, 8, 2);
      ctx.fill();
      ectx.fillStyle = 'rgba(220, 38, 70, 0.55)';
      roundedRectPath(ectx, cx - 4, dotMidY - 4, 8, 8, 2);
      ectx.fill();
    });

    // Stealth dark-silver spaced lettering: I  O  N  I  Q  6
    const letters = ['I', 'O', 'N', 'I', 'Q', '6'];
    ctx.font = '700 26px "Segoe UI", Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lxStart = 398;
    const lxEnd = W - 398;
    letters.forEach((ch, idx) => {
      const lx = lxStart + (idx / (letters.length - 1)) * (lxEnd - lxStart);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillText(ch, lx + 1, dotMidY + 2);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.56)';
      ctx.fillText(ch, lx, dotMidY);
    });

    // Bottom subtle gloss-black bezel lip framing the lower bumper transition
    ctx.fillStyle = '#040508';
    ctx.fillRect(0, H * 0.80, W, H * 0.20);
    ctx.fillStyle = 'rgba(203, 213, 225, 0.14)';
    ctx.fillRect(20, H * 0.80, W - 40, 2);

    ctx.strokeStyle = '#040508';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, W - 8, H - 8);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c)),
      emissiveMap: markSharedTex(new THREE.CanvasTexture(e))
    };
  }

  function buildCarCenterGrilleTexture(carId) {
    if (carId === 'gtr') return buildGtrCenterGrilleTexture();
    if (carId === 'ioniq6n') return buildIoniq6nCenterGrilleTexture();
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
    if (carId === 'ioniq6n') return buildIoniq6nSideIntakeTexture();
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

  function buildStdSharpHeadlightBackingTexture(carId, tint) {
    const isYellow = tint === 'yellow';
    const isSmoke = tint === 'smoke';
    const W = 512;
    const H = 256;

    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const e = document.createElement('canvas');
    e.width = W;
    e.height = H;
    const ectx = e.getContext('2d');
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, W, H);

    // Deep piano-black / dark-graphite optical housing base
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.0, isSmoke ? '#030508' : '#04060a');
    bg.addColorStop(0.45, isSmoke ? '#090e17' : '#0d131f');
    bg.addColorStop(1.0, '#05070c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const drlCol = isYellow ? '#fde047' : '#f0f9ff';
    const drlGlow = isYellow ? 'rgba(250, 204, 21, 0.55)' : 'rgba(186, 230, 253, 0.55)';
    const drlEmissive = isYellow ? 'rgba(250, 204, 21, 0.85)' : 'rgba(224, 242, 254, 0.85)';

    if (carId === 'avante_n') {
      // CN7 FL: deep smoked angular dual-pocket housing + razor-thin glowing ice-white upper brow + slim outer amber tick
      const drawTrap = (x0, x1, yTop, yBot) => {
        ctx.fillStyle = isSmoke ? '#121925' : '#1b2434';
        ctx.beginPath();
        ctx.moveTo(x0, yTop);
        ctx.lineTo(x1, yTop - 6);
        ctx.lineTo(x1 - 12, yBot);
        ctx.lineTo(x0 + 10, yBot + 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = isSmoke ? '#334155' : '#64748b';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      };
      drawTrap(W * 0.24, W * 0.46, H * 0.44, H * 0.74);
      drawTrap(W * 0.50, W * 0.74, H * 0.40, H * 0.72);

      // Subtle dark-chrome separator bar under the razor brow
      ctx.fillStyle = isSmoke ? '#334155' : '#64748b';
      ctx.fillRect(20, H * 0.30, W * 0.74, 4);

      // Razor-thin glowing ice-white upper brow channel along top edge (y ~ H*0.14..H*0.26)
      [
        { target: ctx, lw: 26, col: drlGlow },
        { target: ctx, lw: 12, col: drlCol },
        { target: ectx, lw: 20, col: drlGlow },
        { target: ectx, lw: 10, col: drlEmissive }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.lineCap = 'round';
        target.beginPath();
        target.moveTo(10, H * 0.22);
        target.lineTo(W - 14, H * 0.14);
        target.stroke();
      });

      // Slim outer amber corner tick
      ctx.fillStyle = '#f59e0b';
      roundedRectPath(ctx, W * 0.86, H * 0.24, W * 0.09, H * 0.16, 4);
      ctx.fill();
      ectx.fillStyle = 'rgba(245, 158, 11, 0.35)';
      roundedRectPath(ectx, W * 0.86, H * 0.24, W * 0.09, H * 0.16, 4);
      ectx.fill();
    } else if (carId === 'mx5') {
      // ND Miata: dark smoked squinting predator housing + central dark-chrome projector recess + lower-outer DRL glow + fluted amber corner
      const pg = ctx.createRadialGradient(W * 0.52, H * 0.48, 8, W * 0.52, H * 0.48, 56);
      pg.addColorStop(0.0, '#020408');
      pg.addColorStop(0.55, isSmoke ? '#1e293b' : '#475569');
      pg.addColorStop(0.80, '#0f172a');
      pg.addColorStop(1.0, 'rgba(6, 8, 14, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(W * 0.52, H * 0.48, 56, 0, Math.PI * 2);
      ctx.fill();

      // Sleek curved lower-outer DRL glow channel
      [
        { target: ctx, lw: 20, col: drlGlow },
        { target: ctx, lw: 9, col: drlCol },
        { target: ectx, lw: 16, col: drlGlow },
        { target: ectx, lw: 8, col: drlEmissive }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.lineCap = 'round';
        target.beginPath();
        target.moveTo(W * 0.08, H * 0.68);
        target.quadraticCurveTo(W * 0.42, H * 0.82, W * 0.85, H * 0.52);
        target.stroke();
      });

      // Fluted amber outer corner turn-signal reflector (x = W*0.80..W*0.96, y = H*0.20..H*0.64)
      const ambG = ctx.createLinearGradient(W * 0.80, 0, W * 0.96, 0);
      ambG.addColorStop(0.0, '#b45309');
      ambG.addColorStop(0.55, '#f59e0b');
      ambG.addColorStop(1.0, '#fbbf24');
      ctx.fillStyle = ambG;
      roundedRectPath(ctx, W * 0.80, H * 0.20, W * 0.16, H * 0.44, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 53, 15, 0.35)';
      for (let rx = W * 0.82; rx < W * 0.95; rx += 10) {
        ctx.fillRect(rx, H * 0.22, 3, H * 0.40);
      }
      ectx.fillStyle = 'rgba(245, 158, 11, 0.28)';
      roundedRectPath(ectx, W * 0.80, H * 0.20, W * 0.16, H * 0.44, 6);
      ectx.fill();
    } else if (carId === 'gt86') {
      // ZN6 GT86: bright inner chrome reflector wall vs dark outer bezel + straight diagonal upper-inner DRL blade + outer-lower projector well
      const refG = ctx.createLinearGradient(0, 0, W * 0.58, 0);
      refG.addColorStop(0.0, isYellow ? 'rgba(180, 152, 54, 0.52)' : isSmoke ? 'rgba(100, 116, 139, 0.38)' : 'rgba(203, 213, 225, 0.58)');
      refG.addColorStop(0.65, isYellow ? 'rgba(130, 108, 38, 0.30)' : isSmoke ? 'rgba(51, 65, 85, 0.26)' : 'rgba(148, 163, 184, 0.34)');
      refG.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)');
      ctx.fillStyle = refG;
      ctx.fillRect(10, 10, W * 0.58, H - 20);

      // Outer-lower chrome projector shroud well (cx = W*0.62, cy = H*0.54)
      const pg = ctx.createRadialGradient(W * 0.62, H * 0.54, 8, W * 0.62, H * 0.54, 58);
      pg.addColorStop(0.0, '#020408');
      pg.addColorStop(0.55, isSmoke ? '#334155' : '#cbd5e1');
      pg.addColorStop(0.76, isSmoke ? '#0f172a' : '#475569');
      pg.addColorStop(1.0, 'rgba(8, 12, 20, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(W * 0.62, H * 0.54, 58, 0, Math.PI * 2);
      ctx.fill();

      // Diagonal straight upper-inner ice-white LED DRL strip slicing from (W*0.06, H*0.76) to (W*0.74, H*0.18)
      [
        { target: ctx, lw: 24, col: drlGlow },
        { target: ctx, lw: 12, col: drlCol },
        { target: ectx, lw: 20, col: drlGlow },
        { target: ectx, lw: 10, col: drlEmissive }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.lineCap = 'round';
        target.beginPath();
        target.moveTo(W * 0.06, H * 0.76);
        target.lineTo(W * 0.74, H * 0.18);
        target.stroke();
      });

      // Subtle outer corner amber marker
      ctx.fillStyle = 'rgba(217, 119, 6, 0.85)';
      roundedRectPath(ctx, W * 0.84, H * 0.28, W * 0.10, H * 0.24, 4);
      ctx.fill();
    } else if (carId === 's2k') {
      // AP2 S2000: smoked dark-graphite internal bezel + two stepped metallic circular reflector bowls + fluted amber outer corner lens
      [
        { cx: W * 0.30, cy: H * 0.54, r: 44, hi: isSmoke ? '#475569' : '#94a3b8' },
        { cx: W * 0.58, cy: H * 0.48, r: 58, hi: isSmoke ? '#64748b' : '#cbd5e1' }
      ].forEach((b) => {
        const rg = ctx.createRadialGradient(b.cx, b.cy, 6, b.cx, b.cy, b.r);
        rg.addColorStop(0.0, '#04060b');
        rg.addColorStop(0.42, '#1e293b');
        rg.addColorStop(0.68, b.hi);
        rg.addColorStop(0.86, '#334155');
        rg.addColorStop(1.0, 'rgba(6, 8, 14, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Subtle horizontal internal chrome accent ledge
      ctx.fillStyle = isSmoke ? 'rgba(100, 116, 139, 0.32)' : 'rgba(203, 213, 225, 0.42)';
      ctx.fillRect(W * 0.10, H * 0.74, W * 0.62, 5);

      // Unmistakable fluted amber wrap-around outer corner lens (x = W*0.76..W*0.96)
      const ambG = ctx.createLinearGradient(W * 0.76, 0, W * 0.96, 0);
      ambG.addColorStop(0.0, '#b45309');
      ambG.addColorStop(0.45, '#d97706');
      ambG.addColorStop(1.0, '#f59e0b');
      ctx.fillStyle = ambG;
      ctx.beginPath();
      ctx.moveTo(W * 0.76, H * 0.12);
      ctx.lineTo(W * 0.96, H * 0.16);
      ctx.lineTo(W * 0.96, H * 0.80);
      ctx.lineTo(W * 0.76, H * 0.86);
      ctx.closePath();
      ctx.fill();

      // Subtle vertical optical ribs on amber lens
      ctx.fillStyle = 'rgba(120, 53, 15, 0.38)';
      for (let rx = W * 0.78; rx < W * 0.95; rx += 9) {
        ctx.fillRect(rx, H * 0.14, 3, H * 0.70);
      }
      ctx.fillStyle = 'rgba(254, 243, 199, 0.25)';
      for (let rx = W * 0.78 + 3; rx < W * 0.95; rx += 9) {
        ctx.fillRect(rx, H * 0.14, 2, H * 0.70);
      }

      // Subtle amber glow on emissiveMap at 25% opacity
      ectx.fillStyle = 'rgba(245, 158, 11, 0.25)';
      ectx.beginPath();
      ectx.moveTo(W * 0.76, H * 0.12);
      ectx.lineTo(W * 0.96, H * 0.16);
      ectx.lineTo(W * 0.96, H * 0.80);
      ectx.lineTo(W * 0.76, H * 0.86);
      ectx.closePath();
      ectx.fill();
    } else if (carId === 'wrx') {
      // VA WRX STI: matte-smoked housing + bold C-clamp boomerang white DRL + dark-ring center projector well + amber corner sidemarker
      const pg = ctx.createRadialGradient(W * 0.58, H * 0.48, 8, W * 0.58, H * 0.48, 56);
      pg.addColorStop(0.0, '#020408');
      pg.addColorStop(0.54, '#1e293b');
      pg.addColorStop(0.72, isSmoke ? '#334155' : '#64748b');
      pg.addColorStop(1.0, 'rgba(6, 8, 14, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(W * 0.58, H * 0.48, 56, 0, Math.PI * 2);
      ctx.fill();

      // Bold C-clamp boomerang white DRL channel
      const traceCClamp = (target) => {
        target.beginPath();
        target.moveTo(W * 0.72, H * 0.20);
        target.lineTo(W * 0.34, H * 0.28);
        target.lineTo(W * 0.10, H * 0.66);
        target.lineTo(W * 0.30, H * 0.82);
        target.lineTo(W * 0.72, H * 0.76);
      };
      [
        { target: ctx, lw: 24, col: drlGlow },
        { target: ctx, lw: 12, col: drlCol },
        { target: ectx, lw: 20, col: drlGlow },
        { target: ectx, lw: 10, col: drlEmissive }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.lineCap = 'round';
        target.lineJoin = 'round';
        traceCClamp(target);
        target.stroke();
      });

      // Fluted amber outer corner sidemarker (x = W*0.82..W*0.95)
      const ambG = ctx.createLinearGradient(W * 0.82, 0, W * 0.95, 0);
      ambG.addColorStop(0.0, '#b45309');
      ambG.addColorStop(0.55, '#f59e0b');
      ambG.addColorStop(1.0, '#fbbf24');
      ctx.fillStyle = ambG;
      roundedRectPath(ctx, W * 0.82, H * 0.24, W * 0.13, H * 0.46, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 53, 15, 0.35)';
      for (let rx = W * 0.84; rx < W * 0.94; rx += 9) {
        ctx.fillRect(rx, H * 0.26, 3, H * 0.42);
      }
      ectx.fillStyle = 'rgba(245, 158, 11, 0.28)';
      roundedRectPath(ectx, W * 0.82, H * 0.24, W * 0.13, H * 0.46, 5);
      ectx.fill();
    }

    // Thin crisp outer perimeter stroke (preserves razor-sharp wingtips!)
    ctx.strokeStyle = '#05070b';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, W - 6, H - 6);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c)),
      emissiveMap: markSharedTex(new THREE.CanvasTexture(e))
    };
  }

  function buildPerfSharpHeadlightBackingTexture(carId, tint) {
    const isYellow = tint === 'yellow';
    const isSmoke = tint === 'smoke';
    const W = 512;
    const H = 256;

    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const e = document.createElement('canvas');
    e.width = W;
    e.height = H;
    const ectx = e.getContext('2d');
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, W, H);

    // Deep dark-graphite / piano-black optical housing base
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.0, isSmoke ? '#020408' : '#04060a');
    bg.addColorStop(0.46, isSmoke ? '#080c15' : '#0c121e');
    bg.addColorStop(1.0, '#04060b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const drlCol = isYellow ? '#fde047' : '#f0f9ff';
    const drlGlow = isYellow ? 'rgba(250, 204, 21, 0.58)' : 'rgba(186, 230, 253, 0.58)';
    const drlEmissive = isYellow ? 'rgba(250, 204, 21, 0.90)' : 'rgba(224, 242, 254, 0.88)';

    const drawProjWell = (cx, cy, r, ringHi) => {
      const pg = ctx.createRadialGradient(cx, cy, r * 0.14, cx, cy, r);
      pg.addColorStop(0.0, '#020408');
      pg.addColorStop(0.50, '#1e293b');
      pg.addColorStop(0.74, isSmoke ? '#334155' : (ringHi || '#94a3b8'));
      pg.addColorStop(0.88, '#1e293b');
      pg.addColorStop(1.0, 'rgba(6, 8, 14, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    };

    if (carId === 'rx7') {
      // FD3S RX-7 99-Spec / sleek fixed-kit: twin 90mm recessed round projector buckets + slim upper brow + outer amber tick
      // Subtle woven carbon interior tray
      ctx.fillStyle = 'rgba(30, 41, 59, 0.28)';
      for (let y = 12; y < H - 12; y += 12) {
        for (let x = ((y / 12) % 2) * 10; x < W - 12; x += 20) {
          ctx.fillRect(x, y, 10, 6);
        }
      }
      drawProjWell(W * 0.33, H * 0.52, 54, '#94a3b8');
      drawProjWell(W * 0.67, H * 0.50, 58, '#cbd5e1');

      // Slim upper glowing brow channel
      [
        { target: ctx, lw: 18, col: drlGlow },
        { target: ctx, lw: 8, col: drlCol },
        { target: ectx, lw: 14, col: drlGlow },
        { target: ectx, lw: 7, col: drlEmissive }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.lineCap = 'round';
        target.beginPath();
        target.moveTo(W * 0.08, H * 0.22);
        target.quadraticCurveTo(W * 0.48, H * 0.16, W * 0.88, H * 0.22);
        target.stroke();
      });

      // Outer amber corner strip
      const ambG = ctx.createLinearGradient(W * 0.84, 0, W * 0.95, 0);
      ambG.addColorStop(0.0, '#b45309');
      ambG.addColorStop(0.6, '#f59e0b');
      ambG.addColorStop(1.0, '#fbbf24');
      ctx.fillStyle = ambG;
      roundedRectPath(ctx, W * 0.84, H * 0.32, W * 0.11, H * 0.34, 5);
      ctx.fill();
      ectx.fillStyle = 'rgba(245, 158, 11, 0.28)';
      roundedRectPath(ectx, W * 0.84, H * 0.32, W * 0.11, H * 0.34, 5);
      ectx.fill();
    } else if (carId === 'exige') {
      // Lotus Exige S V6 Series 3: staggered twin projector wells + sweeping lower-to-outer LED DRL blade + outer amber dot
      drawProjWell(W * 0.38, H * 0.58, 48, '#cbd5e1');
      drawProjWell(W * 0.66, H * 0.42, 54, '#cbd5e1');

      // Diagonal brushed internal shroud crease separating staggered optics
      ctx.strokeStyle = isSmoke ? '#334155' : '#64748b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(W * 0.18, H * 0.46);
      ctx.lineTo(W * 0.56, H * 0.22);
      ctx.stroke();

      // Sweeping lower-to-outer LED DRL channel
      const traceS3Drl = (target) => {
        target.beginPath();
        target.moveTo(W * 0.08, H * 0.74);
        target.quadraticCurveTo(W * 0.42, H * 0.80, W * 0.76, H * 0.62);
        target.lineTo(W * 0.92, H * 0.32);
      };
      [
        { target: ctx, lw: 20, col: drlGlow },
        { target: ctx, lw: 9, col: drlCol },
        { target: ectx, lw: 16, col: drlGlow },
        { target: ectx, lw: 8, col: drlEmissive }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.lineCap = 'round';
        target.lineJoin = 'round';
        traceS3Drl(target);
        target.stroke();
      });

      // Subtle outer amber marker dot
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(W * 0.86, H * 0.68, 12, 0, Math.PI * 2);
      ctx.fill();
      ectx.fillStyle = 'rgba(245, 158, 11, 0.35)';
      ectx.beginPath();
      ectx.arc(W * 0.86, H * 0.68, 10, 0, Math.PI * 2);
      ectx.fill();
    } else if (carId === 'boss_v8') {
      // 2013 Ford Mustang Boss 302 (S197 FL): large outer HID projector + 2 bold slanted LED accent bars + inner amber turn reflector
      drawProjWell(W * 0.68, H * 0.50, 68, '#cbd5e1');

      // Deep dark-chrome framing ribs around the inner twin LED accent blades
      ctx.fillStyle = '#141c28';
      roundedRectPath(ctx, W * 0.22, H * 0.16, W * 0.28, H * 0.68, 8);
      ctx.fill();
      ctx.strokeStyle = isSmoke ? '#334155' : '#64748b';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Two bold slanted glowing LED accent bars on inner side
      [W * 0.29, W * 0.41].forEach((bx) => {
        [
          { target: ctx, lw: 24, col: drlGlow },
          { target: ctx, lw: 12, col: drlCol },
          { target: ectx, lw: 20, col: drlGlow },
          { target: ectx, lw: 10, col: drlEmissive }
        ].forEach(({ target, lw, col }) => {
          target.strokeStyle = col;
          target.lineWidth = lw;
          target.lineCap = 'round';
          target.beginPath();
          target.moveTo(bx - 14, H * 0.76);
          target.lineTo(bx + 14, H * 0.22);
          target.stroke();
        });
      });

      // Recessed inner-corner fluted amber turn-signal reflector
      const ambG = ctx.createLinearGradient(W * 0.06, 0, W * 0.20, 0);
      ambG.addColorStop(0.0, '#fbbf24');
      ambG.addColorStop(0.55, '#f59e0b');
      ambG.addColorStop(1.0, '#b45309');
      ctx.fillStyle = ambG;
      roundedRectPath(ctx, W * 0.06, H * 0.26, W * 0.14, H * 0.48, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 53, 15, 0.36)';
      for (let rx = W * 0.08; rx < W * 0.19; rx += 9) {
        ctx.fillRect(rx, H * 0.28, 3, H * 0.44);
      }
      ectx.fillStyle = 'rgba(245, 158, 11, 0.32)';
      roundedRectPath(ectx, W * 0.06, H * 0.26, W * 0.14, H * 0.48, 6);
      ectx.fill();
    } else if (carId === 'm4') {
      // BMW F90 / F-body Adaptive LED: gloss-black housing + twin hexagonal Icon Corona DRLs + BMW Laser blue brow + outer amber tick
      drawProjWell(W * 0.34, H * 0.50, 48, '#94a3b8');
      drawProjWell(W * 0.68, H * 0.48, 52, '#cbd5e1');

      // Angled flat-bottom hexagonal open-top Icon Corona cups (left inner & right outer)
      const traceCorona = (target, pts) => {
        target.beginPath();
        target.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) target.lineTo(pts[k][0], pts[k][1]);
      };
      const innerCup = [
        [W * 0.12, H * 0.44],
        [W * 0.18, H * 0.75],
        [W * 0.46, H * 0.75],
        [W * 0.50, H * 0.46]
      ];
      const outerCup = [
        [W * 0.54, H * 0.46],
        [W * 0.59, H * 0.75],
        [W * 0.85, H * 0.73],
        [W * 0.89, H * 0.40]
      ];
      [innerCup, outerCup].forEach((cup) => {
        [
          { target: ctx, lw: 22, col: drlGlow },
          { target: ctx, lw: 10, col: drlCol },
          { target: ectx, lw: 18, col: drlGlow },
          { target: ectx, lw: 9, col: drlEmissive }
        ].forEach(({ target, lw, col }) => {
          target.strokeStyle = col;
          target.lineWidth = lw;
          target.lineCap = 'round';
          target.lineJoin = 'round';
          traceCorona(target, cup);
          target.stroke();
        });
      });

      // Slim inner kidney-bridge eyebrow linking into F90 twin kidney frame
      [
        { target: ctx, lw: 12, col: drlGlow },
        { target: ctx, lw: 5, col: drlCol },
        { target: ectx, lw: 10, col: drlEmissive }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.lineCap = 'round';
        target.beginPath();
        target.moveTo(W * 0.03, H * 0.34);
        target.lineTo(W * 0.36, H * 0.28);
        target.stroke();
      });

      // BMW Laserlight subtle electric-blue upper accent bar
      ctx.fillStyle = '#0ea5e9';
      roundedRectPath(ctx, W * 0.42, H * 0.19, W * 0.22, H * 0.055, 4);
      ctx.fill();
      ectx.fillStyle = 'rgba(14, 165, 233, 0.82)';
      roundedRectPath(ectx, W * 0.42, H * 0.19, W * 0.22, H * 0.055, 4);
      ectx.fill();

      // Outer amber sidemarker tick
      ctx.fillStyle = '#f59e0b';
      roundedRectPath(ctx, W * 0.88, H * 0.22, W * 0.08, H * 0.18, 4);
      ctx.fill();
      ectx.fillStyle = 'rgba(245, 158, 11, 0.28)';
      roundedRectPath(ectx, W * 0.88, H * 0.22, W * 0.08, H * 0.18, 4);
      ectx.fill();
    } else if (carId === 'a45') {
      // Mercedes-AMG W177 A45 S: piano-black Multibeam housing + twin projectors + inverted-boomerang torch DRL + lower accent + amber tick
      drawProjWell(W * 0.42, H * 0.54, 46, '#94a3b8');
      drawProjWell(W * 0.70, H * 0.48, 50, '#cbd5e1');

      // Iconic W177 inverted-boomerang / torch upper eyebrow DRL
      const traceW177Brow = (target) => {
        target.beginPath();
        target.moveTo(W * 0.08, H * 0.64);
        target.lineTo(W * 0.18, H * 0.26);
        target.quadraticCurveTo(W * 0.44, H * 0.15, W * 0.64, H * 0.18);
        target.lineTo(W * 0.92, H * 0.28);
      };
      [
        { target: ctx, lw: 24, col: drlGlow },
        { target: ctx, lw: 11, col: drlCol },
        { target: ectx, lw: 20, col: drlGlow },
        { target: ectx, lw: 9.5, col: drlEmissive }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.lineCap = 'round';
        target.lineJoin = 'round';
        traceW177Brow(target);
        target.stroke();
      });

      // Slim lower glowing accent line
      [
        { target: ctx, lw: 12, col: drlGlow },
        { target: ctx, lw: 5, col: drlCol },
        { target: ectx, lw: 10, col: drlEmissive }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.lineCap = 'round';
        target.beginPath();
        target.moveTo(W * 0.22, H * 0.76);
        target.lineTo(W * 0.74, H * 0.72);
        target.stroke();
      });

      // Outer amber corner tick
      ctx.fillStyle = '#f59e0b';
      roundedRectPath(ctx, W * 0.86, H * 0.36, W * 0.09, H * 0.22, 4);
      ctx.fill();
      ectx.fillStyle = 'rgba(245, 158, 11, 0.30)';
      roundedRectPath(ectx, W * 0.86, H * 0.36, W * 0.09, H * 0.22, 4);
      ectx.fill();
    }

    // Slim crisp outer perimeter stroke (preserves sharp outer tips!)
    ctx.strokeStyle = '#05070b';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, W - 6, H - 6);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c)),
      emissiveMap: markSharedTex(new THREE.CanvasTexture(e))
    };
  }

  function buildExtSharpHeadlightBackingTexture(carId, tint) {
    const isYellow = tint === 'yellow';
    const isSmoke = tint === 'smoke';
    const W = 512;
    const H = 256;

    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const e = document.createElement('canvas');
    e.width = W;
    e.height = H;
    const ectx = e.getContext('2d');
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, W, H);

    // Deep piano-black / satin-carbon optical housing floor
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.0, isSmoke ? '#020408' : '#04060b');
    bg.addColorStop(0.45, isSmoke ? '#080d16' : '#0f1624');
    bg.addColorStop(1.0, '#04060a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const drlCol = isYellow ? '#fde047' : '#f0f9ff';
    const drlGlow = isYellow ? 'rgba(250, 204, 21, 0.62)' : 'rgba(186, 230, 253, 0.62)';
    const drlEmissive = isYellow ? 'rgba(250, 204, 21, 0.94)' : 'rgba(224, 242, 254, 0.94)';

    const drawProjWell = (cx, cy, r, ringHi) => {
      const pg = ctx.createRadialGradient(cx, cy, r * 0.14, cx, cy, r);
      pg.addColorStop(0.0, '#020408');
      pg.addColorStop(0.50, '#1e293b');
      pg.addColorStop(0.74, isSmoke ? '#3b4a61' : (ringHi || '#94a3b8'));
      pg.addColorStop(0.88, '#1e293b');
      pg.addColorStop(1.0, 'rgba(6, 8, 14, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    };

    if (carId === 'gt3') {
      // Porsche 911 GT3 RS (992) PDLS+ Matrix LED: gloss-black oval bowl + central Bi-LED shroud + 4 floating PDLS+ blades
      ctx.fillStyle = 'rgba(30, 41, 59, 0.25)';
      for (let y = 148; y < H - 14; y += 12) {
        for (let x = ((y / 12) % 2) * 10; x < W - 16; x += 20) {
          ctx.fillRect(x, y, 10, 6);
        }
      }
      drawProjWell(W * 0.50, H * 0.50, 74, '#cbd5e1');
      ctx.strokeStyle = isSmoke ? '#475569' : '#94a3b8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(W * 0.50, H * 0.50, 82, 0, Math.PI * 2);
      ctx.stroke();

      // 4 razor-sharp Porsche 4-point PDLS+ floating DRL blades
      const blades = [
        [0.27, 0.28, 0.42],
        [0.73, 0.28, -0.42],
        [0.27, 0.72, -0.42],
        [0.73, 0.72, 0.42]
      ];
      blades.forEach(([bx, by, rot]) => {
        [
          { target: ctx, w: 68, h: 24, col: drlGlow },
          { target: ctx, w: 54, h: 13, col: drlCol },
          { target: ectx, w: 64, h: 22, col: drlGlow },
          { target: ectx, w: 52, h: 12, col: drlEmissive }
        ].forEach(({ target, w, h, col }) => {
          target.save();
          target.translate(W * bx, H * by);
          target.rotate(rot);
          target.fillStyle = col;
          roundedRectPath(target, -w * 0.5, -h * 0.5, w, h, 4);
          target.fill();
          target.restore();
        });
      });

      // Outer amber sidemarker pip
      ctx.fillStyle = '#f59e0b';
      roundedRectPath(ctx, W * 0.87, H * 0.43, W * 0.08, H * 0.14, 4);
      ctx.fill();
      ectx.fillStyle = 'rgba(245, 158, 11, 0.36)';
      roundedRectPath(ectx, W * 0.87, H * 0.43, W * 0.08, H * 0.14, 4);
      ectx.fill();
    } else if (carId === 'gtr') {
      // Nissan GT-R R35 NISMO: smoked brow + 3 staggered dark-chrome projectors + glowing Z-lightning DRL + amber strip
      const brow = ctx.createLinearGradient(0, 0, 0, H * 0.28);
      brow.addColorStop(0, 'rgba(3, 5, 10, 0.96)');
      brow.addColorStop(1, 'rgba(8, 12, 20, 0)');
      ctx.fillStyle = brow;
      ctx.fillRect(0, 0, W, H * 0.28);

      drawProjWell(W * 0.26, H * 0.46, 42, '#94a3b8');
      drawProjWell(W * 0.50, H * 0.42, 46, '#cbd5e1');
      drawProjWell(W * 0.74, H * 0.38, 48, '#cbd5e1');

      ctx.strokeStyle = isSmoke ? '#334155' : '#64748b';
      ctx.lineWidth = 3.5;
      [W * 0.38, W * 0.62].forEach((fx) => {
        ctx.beginPath();
        ctx.moveTo(fx - 10, H * 0.20);
        ctx.lineTo(fx + 14, H * 0.66);
        ctx.stroke();
      });

      const traceBolt = (target) => {
        target.beginPath();
        target.moveTo(W * 0.10, H * 0.76);
        target.lineTo(W * 0.56, H * 0.76);
        target.lineTo(W * 0.75, H * 0.62);
        target.lineTo(W * 0.89, H * 0.24);
      };
      [
        { target: ctx, lw: 24, col: drlGlow },
        { target: ctx, lw: 11, col: drlCol },
        { target: ectx, lw: 20, col: drlGlow },
        { target: ectx, lw: 10, col: drlEmissive }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.lineCap = 'round';
        target.lineJoin = 'round';
        traceBolt(target);
        target.stroke();
      });

      // Fluted outer amber sidemarker bar
      ctx.fillStyle = '#f59e0b';
      roundedRectPath(ctx, W * 0.86, H * 0.36, W * 0.09, H * 0.34, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 53, 15, 0.38)';
      for (let ry = H * 0.40; ry < H * 0.68; ry += 11) {
        ctx.fillRect(W * 0.86, ry, W * 0.09, 3);
      }
      ectx.fillStyle = 'rgba(245, 158, 11, 0.40)';
      roundedRectPath(ectx, W * 0.86, H * 0.36, W * 0.09, H * 0.34, 4);
      ectx.fill();
    } else if (carId === 'huracan') {
      // Lamborghini Huracan STO / Performante: carbon angular housing + twin dark projectors + vivid Double-Y DRL
      ctx.fillStyle = 'rgba(30, 41, 59, 0.28)';
      for (let y = 12; y < H - 12; y += 12) {
        for (let x = ((y / 12) % 2) * 10; x < W - 12; x += 20) {
          ctx.fillRect(x, y, 10, 6);
        }
      }
      drawProjWell(W * 0.31, H * 0.48, 44, '#64748b');
      drawProjWell(W * 0.67, H * 0.46, 46, '#94a3b8');

      // Vivid Double-Y Lamborghini DRL (bright in both map & emissiveMap to shine through smoked covers!)
      const traceDoubleY = (target) => {
        // Inner Y
        target.beginPath();
        target.moveTo(W * 0.10, H * 0.76);
        target.lineTo(W * 0.33, H * 0.54);
        target.lineTo(W * 0.48, H * 0.22);
        target.moveTo(W * 0.33, H * 0.54);
        target.lineTo(W * 0.47, H * 0.78);
        // Outer Y
        target.moveTo(W * 0.52, H * 0.74);
        target.lineTo(W * 0.74, H * 0.52);
        target.lineTo(W * 0.90, H * 0.20);
        target.moveTo(W * 0.74, H * 0.52);
        target.lineTo(W * 0.87, H * 0.74);
      };
      [
        { target: ctx, lw: 26, col: drlGlow },
        { target: ctx, lw: 12, col: drlCol },
        { target: ectx, lw: 24, col: drlGlow },
        { target: ectx, lw: 12, col: '#ffffff' }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.lineCap = 'round';
        target.lineJoin = 'round';
        traceDoubleY(target);
        target.stroke();
      });

      // Outer amber corner tick
      ctx.fillStyle = '#f59e0b';
      roundedRectPath(ctx, W * 0.88, H * 0.42, W * 0.08, H * 0.16, 4);
      ctx.fill();
      ectx.fillStyle = 'rgba(245, 158, 11, 0.38)';
      roundedRectPath(ectx, W * 0.88, H * 0.42, W * 0.08, H * 0.16, 4);
      ectx.fill();
    } else if (carId === 'hellcat') {
      // Dodge Challenger SRT Hellcat: recessed cowl + inner Air-Catcher hollow intake (crimson halo) + outer HID (white halo)
      ctx.fillStyle = '#070a10';
      roundedRectPath(ctx, 18, 26, W - 36, H - 52, 18);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Inner Air-Catcher hollow intake duct with dark mesh core
      const icx = W * 0.28;
      const icy = H * 0.50;
      const ir = 60;
      ctx.fillStyle = '#020408';
      ctx.beginPath();
      ctx.arc(icx, icy, ir, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 3;
      for (let gx = icx - 42; gx <= icx + 42; gx += 14) {
        ctx.beginPath();
        ctx.moveTo(gx, icy - 44);
        ctx.lineTo(gx, icy + 44);
        ctx.stroke();
      }
      for (let gy = icy - 42; gy <= icy + 42; gy += 14) {
        ctx.beginPath();
        ctx.moveTo(icx - 44, gy);
        ctx.lineTo(icx + 44, gy);
        ctx.stroke();
      }
      const srtRingGlow = isYellow ? 'rgba(250, 204, 21, 0.72)' : 'rgba(239, 68, 68, 0.78)';
      const srtRingCore = isYellow ? '#fde047' : '#ff4d4d';
      [
        { target: ctx, lw: 22, col: srtRingGlow },
        { target: ctx, lw: 11, col: srtRingCore },
        { target: ectx, lw: 22, col: srtRingGlow },
        { target: ectx, lw: 11, col: srtRingCore }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.beginPath();
        target.arc(icx, icy, ir, 0, Math.PI * 2);
        target.stroke();
      });

      // Outer HID projector well + 360-degree crisp white LED halo ring
      const ocx = W * 0.72;
      const ocy = H * 0.50;
      const or = 62;
      drawProjWell(ocx, ocy, 52, '#cbd5e1');
      [
        { target: ctx, lw: 22, col: drlGlow },
        { target: ctx, lw: 11, col: drlCol },
        { target: ectx, lw: 20, col: drlGlow },
        { target: ectx, lw: 10, col: drlEmissive }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.beginPath();
        target.arc(ocx, ocy, or, 0, Math.PI * 2);
        target.stroke();
      });

      // Outer amber muscle sidemarker bar
      ctx.fillStyle = '#f59e0b';
      roundedRectPath(ctx, W * 0.89, H * 0.28, W * 0.06, H * 0.44, 4);
      ctx.fill();
      ectx.fillStyle = 'rgba(245, 158, 11, 0.36)';
      roundedRectPath(ectx, W * 0.89, H * 0.28, W * 0.06, H * 0.44, 4);
      ectx.fill();
    }

    ctx.strokeStyle = '#05070b';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, W - 6, H - 6);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c)),
      emissiveMap: markSharedTex(new THREE.CanvasTexture(e))
    };
  }

  function buildSharpHeadlightCoverFritTexture(tint) {
    const W = 512;
    const H = 256;
    const isYellow = tint === 'yellow';
    const isSmoke = tint === 'smoke';

    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = isYellow
      ? 'rgba(250, 204, 21, 0.22)'
      : isSmoke
        ? 'rgba(12, 18, 30, 0.34)'
        : 'rgba(248, 250, 252, 0.06)';
    ctx.fillRect(0, 0, W, H);

    // Crisp diagonal studio glass reflection streak
    const glint = ctx.createLinearGradient(0, 0, W * 0.82, H);
    glint.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    glint.addColorStop(0.26, 'rgba(255, 255, 255, 0.18)');
    glint.addColorStop(0.32, 'rgba(255, 255, 255, 0.0)');
    glint.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = glint;
    ctx.fillRect(0, 0, W, H);

    // Slim 10px soft black frit border so pointed headlight tips stay razor-sharp
    const fSz = 10;
    const gT = ctx.createLinearGradient(0, 0, 0, fSz);
    gT.addColorStop(0, 'rgba(6, 9, 14, 0.88)');
    gT.addColorStop(1, 'rgba(8, 12, 19, 0)');
    ctx.fillStyle = gT;
    ctx.fillRect(0, 0, W, fSz);

    const gB = ctx.createLinearGradient(0, H, 0, H - fSz);
    gB.addColorStop(0, 'rgba(6, 9, 14, 0.88)');
    gB.addColorStop(1, 'rgba(8, 12, 19, 0)');
    ctx.fillStyle = gB;
    ctx.fillRect(0, H - fSz, W, fSz);

    const gL = ctx.createLinearGradient(0, 0, fSz, 0);
    gL.addColorStop(0, 'rgba(6, 9, 14, 0.88)');
    gL.addColorStop(1, 'rgba(8, 12, 19, 0)');
    ctx.fillStyle = gL;
    ctx.fillRect(0, 0, fSz, H);

    const gR = ctx.createLinearGradient(W, 0, W - fSz, 0);
    gR.addColorStop(0, 'rgba(6, 9, 14, 0.88)');
    gR.addColorStop(1, 'rgba(8, 12, 19, 0)');
    ctx.fillStyle = gR;
    ctx.fillRect(W - fSz, 0, fSz, H);

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c))
    };
  }

  function buildExtTaillightBackingTexture(carId, tint) {
    const isSmoke = tint === 'smoke';
    const isClear = tint === 'clear';
    const W = 512;
    const H = 256;

    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    const e = document.createElement('canvas');
    e.width = W;
    e.height = H;
    const ectx = e.getContext('2d');
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, W, H);

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    if (isSmoke) {
      bg.addColorStop(0, '#07090e');
      bg.addColorStop(0.5, '#131018');
      bg.addColorStop(1, '#05070b');
    } else if (isClear) {
      bg.addColorStop(0, '#121720');
      bg.addColorStop(0.5, '#1c2330');
      bg.addColorStop(1, '#0b0f16');
    } else {
      bg.addColorStop(0, '#160409');
      bg.addColorStop(0.5, '#2b0811');
      bg.addColorStop(1, '#0c0306');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const redGlow = 'rgba(239, 68, 68, 0.72)';
    const redCore = '#ff2a3c';

    if (carId === 'gt3') {
      // Porsche 911 GT3 RS (992) full-width smoked lightbar
      ctx.fillStyle = '#06080d';
      ctx.fillRect(0, 0, W, H);

      // Full-width glowing crimson horizontal LED blade (y = H * 0.48)
      [
        { target: ctx, lw: 34, col: redGlow },
        { target: ctx, lw: 14, col: redCore },
        { target: ectx, lw: 30, col: redGlow },
        { target: ectx, lw: 14, col: '#ff3b4d' }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.lineCap = 'round';
        target.beginPath();
        target.moveTo(W * 0.035, H * 0.48);
        target.lineTo(W * 0.965, H * 0.48);
        target.stroke();
      });

      // Outer lower wing-accent ticks
      [
        [[0.04, 0.72], [0.16, 0.72], [0.23, 0.56]],
        [[0.96, 0.72], [0.84, 0.72], [0.77, 0.56]]
      ].forEach((pts) => {
        [
          { target: ctx, lw: 18, col: redGlow },
          { target: ctx, lw: 8, col: redCore },
          { target: ectx, lw: 16, col: redGlow },
          { target: ectx, lw: 8, col: '#ff3b4d' }
        ].forEach(({ target, lw, col }) => {
          target.strokeStyle = col;
          target.lineWidth = lw;
          target.lineCap = 'round';
          target.lineJoin = 'round';
          target.beginPath();
          target.moveTo(W * pts[0][0], H * pts[0][1]);
          target.lineTo(W * pts[1][0], H * pts[1][1]);
          target.lineTo(W * pts[2][0], H * pts[2][1]);
          target.stroke();
        });
      });

      // Spaced metallic center accent ticks beneath the main blade
      ctx.fillStyle = '#94a3b8';
      for (let i = 0; i < 7; i++) {
        ctx.fillRect(W * (0.36 + i * 0.046), H * 0.68, 12, 10);
      }

      // Thin upper outer white reverse micro-bars
      ctx.fillStyle = '#f8fafc';
      ectx.fillStyle = 'rgba(241, 245, 249, 0.55)';
      [
        [W * 0.08, H * 0.22, W * 0.12, 14],
        [W * 0.80, H * 0.22, W * 0.12, 14]
      ].forEach(([rx, ry, rw, rh]) => {
        roundedRectPath(ctx, rx, ry, rw, rh, 4);
        ctx.fill();
        roundedRectPath(ectx, rx, ry, rw, rh, 4);
        ectx.fill();
      });
    } else if (carId === 'gtr') {
      // Nissan GT-R R35 Quad Afterburner: twin recessed turbine chambers + double-ring crimson halos + white reverse core
      [
        { cx: W * 0.28, cy: H * 0.50, r: H * 0.31, hasRev: true },
        { cx: W * 0.72, cy: H * 0.50, r: H * 0.39, hasRev: false }
      ].forEach((pod) => {
        const wg = ctx.createRadialGradient(pod.cx, pod.cy, pod.r * 0.2, pod.cx, pod.cy, pod.r * 1.18);
        wg.addColorStop(0.0, '#030509');
        wg.addColorStop(0.75, '#0b0e14');
        wg.addColorStop(1.0, 'rgba(8, 10, 15, 0)');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.arc(pod.cx, pod.cy, pod.r * 1.18, 0, Math.PI * 2);
        ctx.fill();

        [
          { target: ctx, lw: 26, r: pod.r * 0.82, col: redGlow },
          { target: ctx, lw: 12, r: pod.r * 0.82, col: redCore },
          { target: ctx, lw: 6, r: pod.r * 0.58, col: 'rgba(239,68,68,0.65)' },
          { target: ectx, lw: 24, r: pod.r * 0.82, col: redGlow },
          { target: ectx, lw: 12, r: pod.r * 0.82, col: '#ff3b4d' },
          { target: ectx, lw: 6, r: pod.r * 0.58, col: 'rgba(239,68,68,0.60)' }
        ].forEach(({ target, lw, r, col }) => {
          target.strokeStyle = col;
          target.lineWidth = lw;
          target.beginPath();
          target.arc(pod.cx, pod.cy, r, 0, Math.PI * 2);
          target.stroke();
        });

        if (pod.hasRev) {
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.arc(pod.cx, pod.cy, pod.r * 0.22, 0, Math.PI * 2);
          ctx.fill();
          ectx.fillStyle = 'rgba(248, 250, 252, 0.72)';
          ectx.beginPath();
          ectx.arc(pod.cx, pod.cy, pod.r * 0.20, 0, Math.PI * 2);
          ectx.fill();
        }
      });
    } else if (carId === 'huracan') {
      // Lamborghini Huracan Horizontal-Y LED signature (shines vividly through smoked lens!)
      ctx.fillStyle = '#07090e';
      ctx.fillRect(0, 0, W, H);

      const traceHorizY = (target) => {
        target.beginPath();
        target.moveTo(W * 0.09, H * 0.50);
        target.lineTo(W * 0.54, H * 0.50);
        target.lineTo(W * 0.89, H * 0.20);
        target.moveTo(W * 0.54, H * 0.50);
        target.lineTo(W * 0.89, H * 0.80);
      };
      [
        { target: ctx, lw: 34, col: redGlow },
        { target: ctx, lw: 14, col: redCore },
        { target: ectx, lw: 32, col: redGlow },
        { target: ectx, lw: 14, col: '#ff3044' }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.lineCap = 'round';
        target.lineJoin = 'round';
        traceHorizY(target);
        target.stroke();
      });

      // Brushed titanium Y-core fin
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(W * 0.64, H * 0.50);
      ctx.lineTo(W * 0.87, H * 0.50);
      ctx.stroke();

      // Lower amber turn strip (canvas y = 0.78)
      ctx.fillStyle = '#f59e0b';
      roundedRectPath(ctx, W * 0.13, H * 0.74, W * 0.33, 18, 5);
      ctx.fill();
      ectx.fillStyle = 'rgba(245, 158, 11, 0.50)';
      roundedRectPath(ectx, W * 0.13, H * 0.74, W * 0.33, 18, 5);
      ectx.fill();

      // Upper white reverse accent (canvas y = 0.26)
      ctx.fillStyle = '#f8fafc';
      roundedRectPath(ctx, W * 0.13, H * 0.20, W * 0.23, 16, 4);
      ctx.fill();
      ectx.fillStyle = 'rgba(248, 250, 252, 0.62)';
      roundedRectPath(ectx, W * 0.13, H * 0.20, W * 0.23, 16, 4);
      ectx.fill();
    } else if (carId === 'hellcat') {
      // Dodge Challenger SRT Hellcat Racetrack full-perimeter crimson LED loop
      ctx.fillStyle = '#06080d';
      ctx.fillRect(0, 0, W, H);

      const traceLoop = (target) => {
        target.beginPath();
        roundedRectPath(target, W * 0.06, H * 0.18, W * 0.88, H * 0.64, 48);
      };
      [
        { target: ctx, lw: 36, col: redGlow },
        { target: ctx, lw: 16, col: redCore },
        { target: ectx, lw: 32, col: redGlow },
        { target: ectx, lw: 15, col: '#ff2f42' }
      ].forEach(({ target, lw, col }) => {
        target.strokeStyle = col;
        target.lineWidth = lw;
        target.lineJoin = 'round';
        traceLoop(target);
        target.stroke();
      });

      // Dark inner recess + inner horizontal white reverse bar
      ctx.fillStyle = '#0c1018';
      roundedRectPath(ctx, W * 0.12, H * 0.28, W * 0.76, H * 0.44, 30);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      roundedRectPath(ctx, W * 0.16, H * 0.46, W * 0.26, 20, 5);
      ctx.fill();
      ectx.fillStyle = 'rgba(248, 250, 252, 0.72)';
      roundedRectPath(ectx, W * 0.16, H * 0.46, W * 0.26, 20, 5);
      ectx.fill();
    }

    ctx.strokeStyle = '#07090e';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, W - 8, H - 8);

    return {
      map: markSharedTex(new THREE.CanvasTexture(c)),
      emissiveMap: markSharedTex(new THREE.CanvasTexture(e))
    };
  }

  function buildCarHeadlightBackingTexture(carId, tint) {
    if (carId === 'ioniq6n') return buildIoniq6nHeadlightBackingTexture(tint);
    if (carId === 'mx5' || carId === 'gt86' || carId === 's2k' || carId === 'wrx' || carId === 'avante_n') {
      return buildStdSharpHeadlightBackingTexture(carId, tint);
    }
    if (carId === 'rx7' || carId === 'exige' || carId === 'boss_v8' || carId === 'm4' || carId === 'a45') {
      return buildPerfSharpHeadlightBackingTexture(carId, tint);
    }
    if (carId === 'gt3' || carId === 'gtr' || carId === 'huracan' || carId === 'hellcat') {
      return buildExtSharpHeadlightBackingTexture(carId, tint);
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
    if (carId === 'ioniq6n') return buildIoniq6nTaillightBackingTexture(tint);
    if (carId === 'gt3' || carId === 'gtr' || carId === 'huracan' || carId === 'hellcat') {
      return buildExtTaillightBackingTexture(carId, tint);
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
      if (
        carId === 'mx5' || carId === 'gt86' || carId === 's2k' || carId === 'wrx' || carId === 'avante_n' ||
        carId === 'rx7' || carId === 'exige' || carId === 'boss_v8' || carId === 'm4' || carId === 'a45' ||
        carId === 'gt3' || carId === 'gtr' || carId === 'huracan' || carId === 'hellcat'
      ) {
        return getCachedAsset(`std_sharp|hl_cover|${t}`, () => buildSharpHeadlightCoverFritTexture(t));
      }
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
