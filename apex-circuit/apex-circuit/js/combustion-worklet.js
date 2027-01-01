// APEX CIRCUIT · Sound Engine 2.0 Physical Combustion + EV DSP Kernel (4.1v)
// Dual-environment module (ZERO Blob URLs):
//   1) AudioWorkletGlobalScope -> registers 'apex-combustion-v10' AudioWorkletProcessor
//   2) Browser main thread     -> exports window.ApexCombustionDSP
// Scope: ALL 15 cars (refined glossy saturation, audible idleGain, bespoke tearing V10 Huracán,
//        real S2K VTEC crossover, 360° RX-7 rotary, IONIQ 6 N EV N Active Sound+ ready hum & e-Shift).
(function () {
  'use strict';

  const DSP_CAR_IDS = [
    'mx5', 'gt86', 's2k', 'wrx', 'avante_n', 'rx7', 'exige',
    'boss_v8', 'm4', 'a45', 'gt3', 'gtr', 'huracan', 'hellcat', 'ioniq6n'
  ];

  // Refined 4.1v open-road baselines: cleaner glossy drive, audible idleGain, authentic motorsport voicing
  const PRESETS = {
    mx5: {
      name: 'I4 2.0 NA (MX-5)',
      spec: '2.0L Inline-4 NA · 7,800 RPM',
      cycleDeg: 720,
      idleRpm: 770,
      redline: 7800,
      stereoWidth: 0.14,
      exoticScream: 0.12,
      firingAngles: [0, 180, 360, 540],
      firingBanks:  [0,   1,   0,   1],
      bankDelayMs:  [0.92, 1.10],
      combMs:       [1.14, 2.24],
      formants:     [165, 880, 2320],
      formantQ:     [1.9, 2.6, 2.5],
      formantGain:  [1.04, 1.24, 1.22],
      gears:        [0, 3.18, 2.24, 1.64, 1.28, 1.00, 0.82],
      revSpeedUp:   6200,
      revSpeedDown: 3800,
      defaults: {
        masterVol: 0.96, rasp: 0.72, drive: 0.64, grit: 0.44,
        pipeRes: 0.62, subBody: 0.62, airRush: 0.74, reverbWet: 0.24,
        idleGain: 1.18, popVol: 0.78, popFreq: 0.62, shiftCut: 0.80,
        spaceMode: 'open', wallReflectAuto: false, dspGain: 0.40
      }
    },
    gt86: {
      name: 'Boxer-4 2.0 UEL (GT86)',
      spec: '2.0L Flat-4 UEL Header · 7,600 RPM',
      cycleDeg: 720,
      idleRpm: 740,
      redline: 7600,
      stereoWidth: 0.16,
      exoticScream: 0.14,
      firingAngles: [0, 180, 360, 540],
      firingBanks:  [0,   1,   0,   1],
      // Unequal-length header creates signature Boxer rumble
      bankDelayMs:  [1.15, 2.05],
      combMs:       [1.34, 2.74],
      formants:     [135, 650, 2040],
      formantQ:     [2.0, 2.5, 2.4],
      formantGain:  [1.22, 1.20, 1.12],
      gears:        [0, 3.22, 2.28, 1.68, 1.30, 1.02, 0.84],
      revSpeedUp:   6100,
      revSpeedDown: 3700,
      defaults: {
        masterVol: 0.96, rasp: 0.74, drive: 0.68, grit: 0.58,
        pipeRes: 0.68, subBody: 0.86, airRush: 0.72, reverbWet: 0.24,
        idleGain: 1.10, popVol: 0.92, popFreq: 0.78, shiftCut: 0.88,
        spaceMode: 'open', wallReflectAuto: false, dspGain: 0.39
      }
    },
    s2k: {
      name: 'I4 2.0 F20C VTEC (S2K)',
      spec: '2.0L High-Rev VTEC 6,000 RPM · 9,000 RPM',
      cycleDeg: 720,
      idleRpm: 720,
      redline: 9000,
      vtecRpm: 6000,
      stereoWidth: 0.18,
      exoticScream: 0.45,
      firingAngles: [0, 180, 360, 540],
      firingBanks:  [0,   1,   0,   1],
      bankDelayMs:  [0.86, 1.04],
      combMs:       [0.98, 1.98],
      formants:     [180, 1080, 2820],
      formantQ:     [1.9, 3.0, 2.9],
      formantGain:  [0.96, 1.32, 1.44],
      gears:        [0, 3.13, 2.32, 1.78, 1.42, 1.16, 0.94],
      revSpeedUp:   7900,
      revSpeedDown: 4800,
      defaults: {
        masterVol: 0.98, rasp: 0.88, drive: 0.68, grit: 0.42,
        pipeRes: 0.78, subBody: 0.54, airRush: 0.92, reverbWet: 0.26,
        idleGain: 1.25, popVol: 0.86, popFreq: 0.68, shiftCut: 0.95,
        spaceMode: 'open', wallReflectAuto: false, dspGain: 0.40
      }
    },
    wrx: {
      name: 'Boxer-4 2.5T UEL (WRX STI)',
      spec: '2.5L Turbo Boxer UEL · 7,800 RPM',
      cycleDeg: 720,
      idleRpm: 750,
      redline: 7800,
      stereoWidth: 0.16,
      exoticScream: 0.08,
      firingAngles: [0, 180, 360, 540],
      firingBanks:  [0,   1,   0,   1],
      // Deep EJ25 unequal-length boxer header rumble
      bankDelayMs:  [1.25, 2.45],
      combMs:       [1.52, 3.14],
      formants:     [120, 570, 1820],
      formantQ:     [2.1, 2.4, 2.3],
      formantGain:  [1.32, 1.18, 1.04],
      gears:        [0, 3.32, 2.38, 1.78, 1.38, 1.10, 0.88],
      revSpeedUp:   6500,
      revSpeedDown: 3900,
      defaults: {
        masterVol: 0.98, rasp: 0.68, drive: 0.78, grit: 0.74,
        pipeRes: 0.64, subBody: 1.00, airRush: 0.86, reverbWet: 0.25,
        idleGain: 1.18, popVol: 1.18, popFreq: 1.12, shiftCut: 1.08,
        spaceMode: 'open', wallReflectAuto: false, dspGain: 0.38
      }
    },
    avante_n: {
      name: 'I4 2.0T N (아반트N)',
      spec: '2.0L Turbo N Crackle · 6,800 RPM',
      cycleDeg: 720,
      idleRpm: 790,
      redline: 6800,
      stereoWidth: 0.16,
      exoticScream: 0.18,
      firingAngles: [0, 180, 360, 540],
      firingBanks:  [0,   1,   0,   1],
      bankDelayMs:  [1.05, 1.42],
      combMs:       [1.24, 2.48],
      formants:     [152, 790, 2240],
      formantQ:     [2.0, 2.7, 2.6],
      formantGain:  [1.16, 1.28, 1.26],
      gears:        [0, 3.24, 2.34, 1.76, 1.38, 1.12, 0.90],
      revSpeedUp:   6300,
      revSpeedDown: 3800,
      defaults: {
        masterVol: 0.98, rasp: 0.84, drive: 0.74, grit: 0.60,
        pipeRes: 0.74, subBody: 0.78, airRush: 0.86, reverbWet: 0.26,
        idleGain: 1.10, popVol: 1.25, popFreq: 1.30, shiftCut: 1.20,
        spaceMode: 'open', wallReflectAuto: false, dspGain: 0.39
      }
    },
    rx7: {
      name: 'Rotary 13B-REW (RX-7 FD3S)',
      spec: '1.3L Twin-Rotor 180° · 9,200 RPM',
      cycleDeg: 360,
      idleRpm: 910,
      redline: 9200,
      stereoWidth: 0.20,
      exoticScream: 0.55,
      firingAngles: [0, 180],
      firingBanks:  [0,   1],
      bankDelayMs:  [0.85, 1.12],
      combMs:       [0.92, 1.88],
      formants:     [210, 1220, 3020],
      formantQ:     [2.1, 3.1, 2.9],
      formantGain:  [0.92, 1.40, 1.44],
      gears:        [0, 3.18, 2.38, 1.82, 1.42, 1.14, 0.92],
      revSpeedUp:   8200,
      revSpeedDown: 4300,
      defaults: {
        masterVol: 1.00, rasp: 0.92, drive: 0.74, grit: 0.60,
        pipeRes: 0.84, subBody: 0.56, airRush: 0.92, reverbWet: 0.28,
        idleGain: 1.12, popVol: 1.25, popFreq: 1.18, shiftCut: 1.12,
        spaceMode: 'open', wallReflectAuto: false, dspGain: 0.40
      }
    },
    exige: {
      name: 'V6 3.5 SC (EXIGE V6)',
      spec: '3.5L Supercharged V6 · 7,800 RPM',
      cycleDeg: 720,
      idleRpm: 820,
      redline: 7800,
      stereoWidth: 0.18,
      exoticScream: 0.34,
      firingAngles: [0, 120, 240, 360, 480, 600],
      firingBanks:  [0,   1,   0,   1,   0,   1],
      bankDelayMs:  [1.02, 1.34],
      combMs:       [1.10, 2.22],
      formants:     [172, 1000, 2600],
      formantQ:     [1.9, 2.9, 2.8],
      formantGain:  [1.04, 1.34, 1.34],
      gears:        [0, 3.28, 2.40, 1.84, 1.44, 1.16, 0.94],
      revSpeedUp:   7100,
      revSpeedDown: 4400,
      defaults: {
        masterVol: 0.98, rasp: 0.86, drive: 0.70, grit: 0.46,
        pipeRes: 0.76, subBody: 0.66, airRush: 0.88, reverbWet: 0.26,
        idleGain: 1.08, popVol: 0.98, popFreq: 0.84, shiftCut: 1.02,
        spaceMode: 'open', wallReflectAuto: false, dspGain: 0.38
      }
    },
    boss_v8: {
      name: 'V8 5.0 NA (BOSS 5.0 V8)',
      spec: '5.0L Crossplane Coyote V8 · 7,500 RPM',
      cycleDeg: 720,
      idleRpm: 670,
      redline: 7500,
      stereoWidth: 0.18,
      exoticScream: 0.10,
      // Authentic crossplane V8 uneven bank spacing
      firingAngles: [0, 90, 180, 270, 360, 450, 540, 630],
      firingBanks:  [0,  0,   1,   0,   1,   1,   0,   1],
      bankDelayMs:  [1.48, 2.32],
      combMs:       [1.70, 3.36],
      formants:     [120, 530, 1740],
      formantQ:     [2.0, 2.3, 2.3],
      formantGain:  [1.38, 1.14, 0.98],
      gears:        [0, 3.36, 2.42, 1.84, 1.42, 1.14, 0.90],
      revSpeedUp:   6200,
      revSpeedDown: 3600,
      defaults: {
        masterVol: 1.02, rasp: 0.64, drive: 0.80, grit: 0.76,
        pipeRes: 0.62, subBody: 1.08, airRush: 0.70, reverbWet: 0.26,
        idleGain: 1.12, popVol: 1.16, popFreq: 0.92, shiftCut: 1.06,
        spaceMode: 'open', wallReflectAuto: false, dspGain: 0.37
      }
    },
    m4: {
      name: 'I6 3.0 TT S58 (M4 GT)',
      spec: '3.0L Inline-6 Twin-Turbo · 7,600 RPM',
      cycleDeg: 720,
      idleRpm: 780,
      redline: 7600,
      stereoWidth: 0.18,
      exoticScream: 0.28,
      // Split-bank S58 inline-6 firing signature
      firingAngles: [0, 120, 240, 360, 480, 600],
      firingBanks:  [0,   0,   0,   1,   1,   1],
      bankDelayMs:  [1.30, 1.82],
      combMs:       [1.38, 2.78],
      formants:     [145, 780, 2220],
      formantQ:     [2.0, 2.7, 2.6],
      formantGain:  [1.14, 1.28, 1.22],
      gears:        [0, 3.30, 2.50, 1.92, 1.50, 1.20, 0.98, 0.80],
      revSpeedUp:   6700,
      revSpeedDown: 3800,
      defaults: {
        masterVol: 1.00, rasp: 0.86, drive: 0.76, grit: 0.50,
        pipeRes: 0.78, subBody: 0.82, airRush: 0.82, reverbWet: 0.27,
        idleGain: 1.10, popVol: 1.22, popFreq: 1.25, shiftCut: 1.15,
        spaceMode: 'open', wallReflectAuto: false, dspGain: 0.39
      }
    },
    a45: {
      name: 'I4 2.0T M139 (A45 AMG)',
      spec: '2.0L High-Boost AMG Turbo · 7,200 RPM',
      cycleDeg: 720,
      idleRpm: 800,
      redline: 7200,
      stereoWidth: 0.16,
      exoticScream: 0.20,
      firingAngles: [0, 180, 360, 540],
      firingBanks:  [0,   1,   0,   1],
      bankDelayMs:  [0.98, 1.30],
      combMs:       [1.14, 2.32],
      formants:     [158, 860, 2380],
      formantQ:     [2.0, 2.8, 2.6],
      formantGain:  [1.16, 1.30, 1.30],
      gears:        [0, 3.34, 2.52, 1.94, 1.52, 1.22, 0.98, 0.80],
      revSpeedUp:   6900,
      revSpeedDown: 4100,
      defaults: {
        masterVol: 1.00, rasp: 0.88, drive: 0.78, grit: 0.62,
        pipeRes: 0.76, subBody: 0.78, airRush: 0.90, reverbWet: 0.26,
        idleGain: 1.08, popVol: 1.20, popFreq: 1.22, shiftCut: 1.26,
        spaceMode: 'open', wallReflectAuto: false, dspGain: 0.39
      }
    },
    gt3: {
      name: 'Flat-6 4.0 (911 GT3 RS)',
      spec: '4.0L Boxer-6 120° · 9,000 RPM',
      cycleDeg: 720,
      idleRpm: 880,
      redline: 9000,
      stereoWidth: 0.22,
      exoticScream: 0.65,
      firingAngles: [0, 120, 240, 360, 480, 600],
      firingBanks:  [0,   1,   0,   1,   0,   1],
      bankDelayMs:  [0.95, 1.24],
      combMs:       [1.00, 2.02],
      formants:     [170, 1020, 2860],
      formantQ:     [1.9, 3.0, 2.9],
      formantGain:  [0.92, 1.30, 1.48],
      gears:        [0, 3.25, 2.52, 1.96, 1.55, 1.25, 1.02, 0.84],
      revSpeedUp:   8200,
      revSpeedDown: 4900,
      defaults: {
        masterVol: 1.02, rasp: 0.94, drive: 0.70, grit: 0.44,
        pipeRes: 0.86, subBody: 0.62, airRush: 0.94, reverbWet: 0.29,
        idleGain: 1.10, popVol: 0.94, popFreq: 0.82, shiftCut: 1.08,
        spaceMode: 'open', wallReflectAuto: false, dspGain: 0.40
      }
    },
    gtr: {
      name: 'V6 3.8 TT VR38 (GT-R R35)',
      spec: '3.8L Twin-Turbo V6 60° · 7,400 RPM',
      cycleDeg: 720,
      idleRpm: 760,
      redline: 7400,
      stereoWidth: 0.18,
      exoticScream: 0.24,
      // VR38DETT 60° even-fire V6 alternating banks with deeper twin-turbo header delay
      firingAngles: [0, 120, 240, 360, 480, 600],
      firingBanks:  [0,   1,   0,   1,   0,   1],
      bankDelayMs:  [1.35, 1.88],
      combMs:       [1.44, 2.88],
      formants:     [140, 740, 2140],
      formantQ:     [2.0, 2.6, 2.5],
      formantGain:  [1.18, 1.26, 1.20],
      gears:        [0, 3.32, 2.48, 1.92, 1.50, 1.20, 0.96],
      revSpeedUp:   6600,
      revSpeedDown: 3900,
      defaults: {
        masterVol: 1.02, rasp: 0.82, drive: 0.78, grit: 0.56,
        pipeRes: 0.78, subBody: 0.90, airRush: 0.90, reverbWet: 0.27,
        idleGain: 1.14, popVol: 1.16, popFreq: 1.08, shiftCut: 1.12,
        spaceMode: 'open', wallReflectAuto: false, dspGain: 0.37
      }
    },
    huracan: {
      name: 'V10 5.2 (Huracán / V10 CORSA)',
      spec: '5.2L Odd-Fire 54°/90° Titanium · 8,700 RPM',
      cycleDeg: 720,
      idleRpm: 920,
      redline: 8700,
      exoticV10: true,
      exoticScream: 0.28,
      stereoWidth: 0.20,
      // Authentic 5.2 FSI odd-fire 54° / 90° alternating bank firing
      firingAngles: [0, 54, 144, 198, 288, 342, 432, 486, 576, 630],
      firingBanks:  [0,  1,   0,   1,   0,   1,   0,   1,   0,   1],
      bankDelayMs:  [1.22, 1.84],
      // Deep, silky brassy pipe resonance (smooth broad Q, zero hollow phaser/mosquito ring)
      combMs:       [1.42, 2.74],
      formants:     [165, 720, 1880],
      formantQ:     [1.4, 1.8, 1.7],
      formantGain:  [1.26, 1.44, 0.96],
      gears:        [0, 3.13, 2.48, 1.92, 1.52, 1.23, 0.99, 0.81],
      revSpeedUp:   7400,
      revSpeedDown: 4300,
      defaults: {
        masterVol: 1.04, rasp: 0.68, drive: 0.72, grit: 0.34,
        pipeRes: 0.64, subBody: 0.92, airRush: 0.48, reverbWet: 0.34,
        idleGain: 1.15, popVol: 1.16, popFreq: 0.94, shiftCut: 1.18,
        spaceMode: 'open', wallReflectAuto: false, dspGain: 0.40
      }
    },
    hellcat: {
      name: 'V8 6.2 SC (HELLFIRE V8)',
      spec: '6.2L Crossplane V8 SC · 6,800 RPM',
      cycleDeg: 720,
      idleRpm: 660,
      redline: 6800,
      stereoWidth: 0.18,
      exoticScream: 0.08,
      // Authentic crossplane V8 (uneven 90°/180°/270° bank spacing creates signature V8 burble!)
      firingAngles: [0, 90, 180, 270, 360, 450, 540, 630],
      firingBanks:  [0,  0,   1,   0,   1,   1,   0,   1],
      bankDelayMs:  [1.55, 2.45],
      combMs:       [1.80, 3.56],
      formants:     [115, 490, 1580],
      formantQ:     [2.0, 2.2, 2.2],
      formantGain:  [1.42, 1.08, 0.88],
      gears:        [0, 3.40, 2.45, 1.85, 1.44, 1.15, 0.92, 0.74],
      revSpeedUp:   5600,
      revSpeedDown: 3200,
      defaults: {
        masterVol: 1.04, rasp: 0.58, drive: 0.82, grit: 0.80,
        pipeRes: 0.64, subBody: 1.10, airRush: 0.68, reverbWet: 0.25,
        idleGain: 1.10, popVol: 1.24, popFreq: 0.98, shiftCut: 1.18,
        spaceMode: 'open', wallReflectAuto: false, dspGain: 0.36
      }
    },
    ioniq6n: {
      name: 'N Active Sound+ EV (IONIQ 6 N)',
      spec: 'Dual-Motor EV · N e-Shift · 21,000 RPM',
      cycleDeg: 360,
      idleRpm: 0,
      redline: 21000,
      evMode: true,
      stereoWidth: 0.22,
      exoticScream: 0.35,
      firingAngles: [0],
      firingBanks:  [0],
      bankDelayMs:  [0.85, 1.25],
      combMs:       [1.06, 2.12],
      formants:     [190, 960, 2950],
      formantQ:     [2.2, 3.2, 3.0],
      formantGain:  [1.14, 1.38, 1.36],
      gears:        [0, 3.10, 2.35, 1.78, 1.38, 1.08, 0.86, 0.70, 0.58],
      revSpeedUp:   16000,
      revSpeedDown: 9500,
      defaults: {
        masterVol: 1.00, rasp: 0.82, drive: 0.66, grit: 0.38,
        pipeRes: 0.80, subBody: 0.92, airRush: 1.05, reverbWet: 0.26,
        idleGain: 0.95, popVol: 0.45, popFreq: 0.0, shiftCut: 0.95,
        spaceMode: 'open', wallReflectAuto: false, dspGain: 0.40
      }
    }
  };

  function finiteOr(val, fallback) {
    return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  }

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  // Smooth Nyquist roll-off multiplier for upper harmonics (1.0 below 28% SR, 0.0 above 36% SR)
  function nyquistGain(freq, sr) {
    const lo = sr * 0.28;
    const hi = sr * 0.36;
    if (freq <= lo) return 1.0;
    if (freq >= hi) return 0.0;
    return (hi - freq) / (hi - lo);
  }

  // Fast rational tanh approximation for half-rate remoteLite opponents
  function fastTanh(x) {
    if (x > 3.0) return 1.0;
    if (x < -3.0) return -1.0;
    const x2 = x * x;
    return (x * (27.0 + x2)) / (27.0 + 9.0 * x2);
  }

  // ============================================================================
  // SHARED PHYSICAL COMBUSTION + EV DSP KERNEL (Sound Engine 2.0 · 4.1v)
  // Identical sample-by-sample math used inside AudioWorklet & ScriptProcessor
  // ============================================================================
  class CombustionEngineKernel {
    constructor(sampleRate) {
      const sr = finiteOr(sampleRate, 48000);
      this.sr = clamp(sr > 0 ? sr : 48000, 8000, 192000);
      this.crankDeg = 0;
      this.cycleDeg = 720;
      this.evMode = false;
      this.vtecRpm = 0;
      this.vtecEnv = 0;
      this.exoticV10 = false;
      this.exoticScream = 0;
      this.stereoWidth = 0.14;
      this.firingAngles = [0, 54, 144, 198, 288, 342, 432, 486, 576, 630];
      this.firingBanks  = [0,  1,   0,   1,   0,   1,   0,   1,   0,   1];
      this.cylGains     = [1.04, 0.95, 1.06, 0.94, 1.01, 0.97, 1.05, 0.93, 1.02, 0.96];
      this.cylJitterDeg = [0.2, -0.4, 0.5, -0.2, 0.3, -0.5, 0.4, -0.3, 0.1, -0.4];
      this.cylCount = 10;

      // Active per-bank combustion envelopes (24 voices prevents dropping pulses on V10 at 8,700+ RPM)
      this.voices = [];
      for (let i = 0; i < 24; i++) {
        this.voices.push({ active: false, t: 0, dur: 0.006, amp: 0, bank: 0, sharp: 1, ringHz: 420 });
      }
      this.vCursor = 0;

      // Dual-bank exhaust header delay buffers (up to 16ms)
      this.maxDel = Math.max(32, Math.ceil(this.sr * 0.016));
      this.bankBufA = new Float32Array(this.maxDel);
      this.bankBufB = new Float32Array(this.maxDel);
      this.bankIdx = 0;
      this.bankDelaySampA = Math.max(4, Math.min(this.maxDel - 2, Math.round(this.sr * 0.00115)));
      this.bankDelaySampB = Math.max(4, Math.min(this.maxDel - 2, Math.round(this.sr * 0.00172)));

      // Dual titanium pipe standing-wave comb filters
      this.combBuf1 = new Float32Array(this.maxDel);
      this.combBuf2 = new Float32Array(this.maxDel);
      this.combIdx = 0;
      this.combSamp1 = Math.max(8, Math.min(this.maxDel - 2, Math.round(this.sr * 0.00122)));
      this.combSamp2 = Math.max(8, Math.min(this.maxDel - 2, Math.round(this.sr * 0.00238)));
      this.combLp1 = 0;
      this.combLp2 = 0;

      // Harmonic phase accumulators (up to 5x V10 titanium scream) & noise filter state
      this.subPhase = 0;
      this.halfPhase = 0;
      this.harm15Phase = 0;
      this.midHarmPhase = 0;
      this.triHarmPhase = 0;
      this.quadHarmPhase = 0;
      this.quintHarmPhase = 0;
      this.noiseLp = 0;
      this.noiseHp = 0;
      this.tearLp = 0;
      this.tearHp = 0;
      this.prevNoise = 0;
      this.dcX = 0;
      this.dcY = 0;
      this.pulseEnv = 0;
      this.seed = 2463534242;

      // EV N Active Sound+ dual-inverter oscillator & virtual e-Shift state
      this.evPhaseA = 0;
      this.evPhaseB = 0;
      this.evPhaseC = 0;
      this.evPhaseSub = 0;
      this.evPhaseDet = 0;
      this.evShiftEnv = 0;
      this.evShiftPhase = 0;
      this.prevCutGate = 1.0;

      // Smoothed control params
      this.rpm = 920;
      this.throttle = 0.05;
      this.cutGate = 1.0;
      this.rasp = 0.74;
      this.drive = 0.68;
      this.grit = 0.58;
      this.pipeRes = 0.64;
      this.subBody = 0.66;
      this.airRush = 0.62;
      this.idleGain = 1.05;
      this.redline = 8700;
      // Remote pooled Sound 2.0 Lite flags (player stays false / 24 voices unchanged)
      this.remoteLite = false;
      this.voiceLimit = this.voices.length;
      this._wasInactive = false;
      this.prevLiteY = 0;
      this.liteNextCyl = 0;
      this._sortedCyls = [];
      // Live 2.0 Studio fine-tuning controls (0st = exact preset pitch, unchanged)
      this.pitchSemis = 0;
      this.idlePitchSemis = 0;
      this._pitchMult = 1.0;
      this._idlePitchMult = 1.0;
      this._rebuildSortedCyls();
    }

    _rebuildSortedCyls() {
      const cycleDeg = this.cycleDeg > 0 ? this.cycleDeg : 720;
      const list = [];
      for (let i = 0; i < this.firingAngles.length; i++) {
        const ang = ((this.firingAngles[i] % cycleDeg) + cycleDeg) % cycleDeg;
        list.push({ ang, origIdx: i });
      }
      list.sort((a, b) => a.ang - b.ang);
      this._sortedCyls = list;
      let idx = 0;
      while (idx < list.length && list[idx].ang < this.crankDeg) idx++;
      this.liteNextCyl = idx < list.length ? idx : 0;
    }

    rand() {
      let x = this.seed | 0;
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      this.seed = x;
      return ((x >>> 0) / 4294967296) * 2 - 1;
    }

    configure(cfg) {
      if (!cfg || typeof cfg !== 'object') return;
      let cylChanged = false;
      if (typeof cfg.evMode === 'boolean') {
        this.evMode = cfg.evMode;
      }
      if (typeof cfg.exoticV10 === 'boolean') {
        this.exoticV10 = cfg.exoticV10;
      }
      if (Number.isFinite(cfg.exoticScream)) {
        this.exoticScream = clamp(cfg.exoticScream, 0, 1.5);
      }
      if (Number.isFinite(cfg.stereoWidth)) {
        this.stereoWidth = clamp(cfg.stereoWidth, 0.05, 0.5);
      }
      if (Number.isFinite(cfg.vtecRpm)) {
        this.vtecRpm = Math.max(0, cfg.vtecRpm);
        if (this.vtecRpm <= 0) this.vtecEnv = 0;
      }
      if (Number.isFinite(cfg.cycleDeg) && cfg.cycleDeg > 0) {
        this.cycleDeg = Math.max(180, cfg.cycleDeg);
        cylChanged = true;
        if (!Number.isFinite(this.crankDeg) || this.crankDeg < 0 || this.crankDeg >= this.cycleDeg) {
          this.crankDeg = 0;
        }
      }
      if (Number.isFinite(cfg.redline) && cfg.redline > 0) {
        this.redline = clamp(cfg.redline, 1200, 24000);
      }
      if (Array.isArray(cfg.firingAngles) && cfg.firingAngles.length > 0) {
        const sanitizedAngles = [];
        const sanitizedBanks = [];
        for (let i = 0; i < cfg.firingAngles.length; i++) {
          const ang = cfg.firingAngles[i];
          if (!Number.isFinite(ang)) continue;
          sanitizedAngles.push(ang);
          const rawBank = Array.isArray(cfg.firingBanks) ? cfg.firingBanks[i] : 0;
          sanitizedBanks.push(rawBank ? 1 : 0);
        }
        if (sanitizedAngles.length > 0) {
          this.firingAngles = sanitizedAngles;
          this.firingBanks = sanitizedBanks;
          this.cylCount = sanitizedAngles.length;
          cylChanged = true;
          this.cylGains = [];
          this.cylJitterDeg = [];
          for (let i = 0; i < this.cylCount; i++) {
            this.cylGains.push(0.93 + ((i * 37) % 15) * 0.01);
            this.cylJitterDeg.push((((i * 53) % 11) - 5) * 0.14);
          }
        }
      }
      if (cylChanged) {
        this._rebuildSortedCyls();
      }
      if (Array.isArray(cfg.bankDelayMs) && cfg.bankDelayMs.length >= 2) {
        const dA = finiteOr(cfg.bankDelayMs[0], 1.15);
        const dB = finiteOr(cfg.bankDelayMs[1], 1.72);
        this.bankDelaySampA = clamp(Math.round(this.sr * dA * 0.001), 4, this.maxDel - 2);
        this.bankDelaySampB = clamp(Math.round(this.sr * dB * 0.001), 4, this.maxDel - 2);
      }
      if (Array.isArray(cfg.combMs) && cfg.combMs.length >= 2) {
        const c1 = finiteOr(cfg.combMs[0], 1.22);
        const c2 = finiteOr(cfg.combMs[1], 2.38);
        this.combSamp1 = clamp(Math.round(this.sr * c1 * 0.001), 8, this.maxDel - 2);
        this.combSamp2 = clamp(Math.round(this.sr * c2 * 0.001), 8, this.maxDel - 2);
      }
      if (typeof cfg.remoteLite === 'boolean') {
        this.remoteLite = cfg.remoteLite;
      }
      if (Number.isFinite(cfg.voiceLimit)) {
        this.voiceLimit = clamp(Math.round(cfg.voiceLimit), 4, this.voices.length);
      }
      if (cfg.reset) {
        this.resetState();
      }
      if (Number.isFinite(cfg.initRpm)) {
        this.rpm = clamp(cfg.initRpm, this.evMode ? 0 : 400, 24000);
      }
    }

    resetState() {
      this.bankBufA.fill(0);
      this.bankBufB.fill(0);
      this.combBuf1.fill(0);
      this.combBuf2.fill(0);
      this.combLp1 = 0;
      this.combLp2 = 0;
      this.noiseLp = 0;
      this.noiseHp = 0;
      this.tearLp = 0;
      this.tearHp = 0;
      this.prevNoise = 0;
      this.dcX = 0;
      this.dcY = 0;
      this.pulseEnv = 0;
      this.subPhase = 0;
      this.halfPhase = 0;
      this.harm15Phase = 0;
      this.midHarmPhase = 0;
      this.triHarmPhase = 0;
      this.quadHarmPhase = 0;
      this.quintHarmPhase = 0;
      this.vtecEnv = 0;
      this.crankDeg = 0;
      this.evPhaseA = 0;
      this.evPhaseB = 0;
      this.evPhaseC = 0;
      this.evPhaseSub = 0;
      this.evPhaseDet = 0;
      this.evShiftEnv = 0;
      this.evShiftPhase = 0;
      this.prevCutGate = 1.0;
      this.vCursor = 0;
      this.prevLiteY = 0;
      this.liteNextCyl = 0;
      for (let i = 0; i < this.voices.length; i++) {
        this.voices[i].active = false;
      }
    }

    readDelayFrac(buf, writeIdx, delaySamp, maxDel) {
      let r = writeIdx - delaySamp;
      while (r < 0) r += maxDel;
      const i0 = Math.floor(r);
      const frac = r - i0;
      const i1 = i0 + 1 >= maxDel ? 0 : i0 + 1;
      const s0 = buf[i0];
      return s0 + (buf[i1] - s0) * frac;
    }

    triggerCylinder(cylIdx, rpmNorm, thr, idleBoost, pitchMult) {
      const vLimit = this.voiceLimit || this.voices.length;
      this.vCursor = this.vCursor % vLimit;
      const v = this.voices[this.vCursor];
      this.vCursor = (this.vCursor + 1) % vLimit;
      const pMult = pitchMult > 0 ? pitchMult : 1.0;
      const gVar = this.exoticV10 ? (0.98 + ((this.cylGains[cylIdx] || 1.0) - 1.0) * 0.25) : (this.cylGains[cylIdx] || 1.0);
      const randAmt = this.exoticV10 ? (0.012 + this.grit * 0.025) : (0.035 + this.grit * 0.12);
      const randCycle = 1.0 + this.rand() * randAmt;
      // Base pulse duration compresses naturally as RPM rises (0.55ms floor keeps 54° odd-fire V10 crisp at 8,700+ RPM!)
      const fireHz = Math.max(15, ((this.rpm * pMult) / 60) * (this.cylCount / (this.cycleDeg / 360)));
      const period = 1.0 / fireHz;
      const vtecBoost = this.vtecEnv;
      const idleLift = 1.0 + (idleBoost || 0) * 0.72;
      const ringScale = Math.abs(pMult - 1.0) > 0.002 ? Math.pow(pMult, 0.55) : 1.0;
      v.active = true;
      v.t = 0;
      v.dur = clamp(period * (1.28 - thr * 0.34), 0.00045, 0.022);
      v.amp = (0.34 + thr * 0.72 + rpmNorm * 0.24 + vtecBoost * 0.16) * idleLift * gVar * randCycle;
      v.bank = this.firingBanks[cylIdx] || 0;
      v.sharp = 1.0 + thr * 1.55 + rpmNorm * 1.45 + this.rasp * 1.05 + vtecBoost * 1.40;
      // Smooth deterministic port resonance (minimal random beat on V10 so tone stays silky & pure)
      const ringRand = this.exoticV10 ? this.rand() * 8 : this.rand() * 42;
      v.ringHz = (280 + rpmNorm * 980 + thr * 320 + vtecBoost * 260 + ringRand) * ringScale;
    }

    processEvBlock(outL, destR, monoSameBuf, targetRpm, targetThr, targetCut, rpmArr, thrArr) {
      const n = outL.length;
      const sr = this.sr;
      const invSr = 1.0 / sr;
      const maxDel = this.maxDel;
      const twoPi = 6.283185307179586;
      const nyqCap = sr * 0.36;
      const redline = Math.max(4000, this.redline);
      const idleGain = this.idleGain;
      const pMult = this._pitchMult > 0 ? this._pitchMult : 1.0;
      const ipMult = this._idlePitchMult > 0 ? this._idlePitchMult : 1.0;
      const combScale = Math.abs(pMult - 1.0) > 0.002 ? Math.pow(pMult, -0.45) : 1.0;
      const rpmAlpha = rpmArr ? 0.22 : 0.0028;
      const thrAlpha = thrArr ? 0.22 : 0.004;

      for (let i = 0; i < n; i++) {
        const sRpm = rpmArr ? clamp(finiteOr(rpmArr[i], targetRpm), 0, 24000) : targetRpm;
        const sThr = thrArr ? clamp(finiteOr(thrArr[i], targetThr), 0, 1) : targetThr;
        this.rpm += (sRpm - this.rpm) * rpmAlpha;
        this.throttle += (sThr - this.throttle) * thrAlpha;
        this.cutGate += (targetCut - this.cutGate) * 0.05;

        const rpm = clamp(this.rpm, 0, 24000);
        const thr = this.throttle;
        const cut = this.cutGate;
        const rpmNorm = clamp(rpm / redline, 0, 1);

        // Detect virtual N e-Shift ignition-cut pulse drop -> excite crisp futuristic kick transient
        if (cut < 0.9 && this.prevCutGate - cut > 0.002) {
          this.evShiftEnv = Math.min(1.0, this.evShiftEnv + (this.prevCutGate - cut) * 2.2);
        }
        this.prevCutGate = cut;
        this.evShiftEnv *= 0.9962;

        // Sleek standstill sci-fi readiness aura scaled by idleGain (audible ~0.08-0.12 RMS, never dead silent!)
        const motionAmt = clamp(rpm / 1200, 0, 1);
        const effPitch = pMult + (ipMult - pMult) * (1.0 - motionAmt);
        const readyAura = (1.0 - motionAmt) * 0.14 * idleGain;
        const driveEnv = readyAura + (0.04 + motionAmt * 0.96) * (0.28 + thr * 0.72);
        const load = 0.22 + thr * 0.78;

        // Layered dual-inverter harmonic chord + sub-bass electric torque hum
        const baseHz = Math.min(nyqCap * 0.4, (58 + rpm * 0.031) * effPitch);
        const subHz = Math.max(24, baseHz * 0.5);
        const chord5Hz = Math.min(nyqCap * 0.65, baseHz * 1.498);
        const detHz = Math.min(nyqCap * 0.75, baseHz * 2.008);
        const carrierHz = Math.min(nyqCap, (360 + Math.pow(rpmNorm, 1.12) * 3200) * effPitch);

        this.evPhaseSub = (this.evPhaseSub + subHz * invSr) % 1.0;
        this.evPhaseA = (this.evPhaseA + baseHz * invSr) % 1.0;
        this.evPhaseB = (this.evPhaseB + chord5Hz * invSr) % 1.0;
        this.evPhaseDet = (this.evPhaseDet + detHz * invSr) % 1.0;
        this.evPhaseC = (this.evPhaseC + carrierHz * invSr) % 1.0;

        // Gentle FM bite without harsh aliasing
        const fmMod = Math.sin(this.evPhaseA * twoPi) * (this.grit * 0.22 + thr * 0.18) * motionAmt;
        const wSub = Math.sin(this.evPhaseSub * twoPi) * (0.44 + this.subBody * 0.44);
        const wFund = Math.sin(this.evPhaseA * twoPi + fmMod * 0.40) * 0.56;
        const wFifth = Math.sin(this.evPhaseB * twoPi + fmMod * 0.30) * (0.28 + this.rasp * 0.26) * (0.35 + load * 0.65);
        const wDet = Math.sin(this.evPhaseDet * twoPi) * (0.20 + this.rasp * 0.22) * (0.25 + motionAmt * 0.75);
        const wCarrier = Math.sin(this.evPhaseC * twoPi) * (0.10 + this.rasp * 0.20) * (0.20 + Math.pow(rpmNorm, 0.85) * 0.80) * load;

        const chordSig = (wSub + wFund + wFifth + wDet + wCarrier) * driveEnv * cut;

        // Pulse-modulated plasma / electric air-jet whoosh
        const rawN = this.rand();
        this.noiseLp += (rawN - this.noiseLp) * (0.16 + rpmNorm * 0.44);
        const bpN = this.noiseLp - this.noiseHp;
        this.noiseHp += (this.noiseLp - this.noiseHp) * (0.04 + rpmNorm * 0.06);
        const jetMod = 0.72 + 0.28 * Math.sin(this.evPhaseB * twoPi);
        const jetGain = this.airRush * (0.02 + Math.pow(rpmNorm, 1.05) * 0.34 + thr * 0.16) * (0.18 + motionAmt * 0.82);
        const plasmaWhoosh = bpN * jetGain * jetMod;

        // Virtual N e-Shift metallic torque thump transient
        let shiftPulse = 0;
        if (this.evShiftEnv > 0.002) {
          this.evShiftPhase = (this.evShiftPhase + (85 + this.evShiftEnv * 190) * invSr) % 1.0;
          shiftPulse = Math.sin(this.evShiftPhase * twoPi) * this.evShiftEnv * (0.48 + this.subBody * 0.28);
        }

        const drySig = chordSig * 0.68 + plasmaWhoosh + shiftPulse;

        // Resonant metallic sci-fi comb shimmer (fractional delay — zero integer stair-steps!)
        const cS1 = clamp(this.combSamp1 * combScale - rpmNorm * 8.0, 8, maxDel - 2);
        const cS2 = clamp(this.combSamp2 * combScale - rpmNorm * 10.0, 10, maxDel - 2);
        const cb1 = this.readDelayFrac(this.combBuf1, this.combIdx, cS1, maxDel);
        const cb2 = this.readDelayFrac(this.combBuf2, this.combIdx, cS2, maxDel);

        const fb = Math.min(0.74, this.pipeRes * (0.42 + rpmNorm * 0.22));
        this.combLp1 += (cb1 - this.combLp1) * (0.52 + this.rasp * 0.32);
        this.combLp2 += (cb2 - this.combLp2) * (0.44 + this.rasp * 0.28);
        const cOut1 = drySig + this.combLp1 * fb;
        const cOut2 = drySig - this.combLp2 * (fb * 0.82);
        this.combBuf1[this.combIdx] = Math.tanh(cOut1 * 0.88);
        this.combBuf2[this.combIdx] = Math.tanh(cOut2 * 0.88);
        this.combIdx = (this.combIdx + 1) % maxDel;

        const mixed = drySig * (0.68 - this.pipeRes * 0.14) + (cOut1 * 0.54 + cOut2 * 0.46) * (0.32 + this.pipeRes * 0.34);

        // Cleaner, glossy electric drive saturation
        const satAmt = 1.0 + this.drive * (0.68 + thr * 0.72 + rpmNorm * 0.42);
        const shaped = Math.tanh(mixed * satAmt);

        // DC blocker
        const y = shaped - this.dcX + 0.996 * this.dcY;
        this.dcX = shaped;
        this.dcY = y;

        if (monoSameBuf) {
          if (Number.isFinite(y)) {
            outL[i] = clamp(y, -1.8, 1.8);
          } else {
            this.resetState();
            outL[i] = 0;
          }
        } else {
          // Subtle dual-motor stereo image from detuned harmonic pair
          const stereoW = (wDet - wFifth * 0.5) * (0.12 + this.stereoWidth * 0.25) * driveEnv * cut;
          const rawL = y + stereoW;
          const rawR = y - stereoW;
          if (Number.isFinite(rawL) && Number.isFinite(rawR)) {
            outL[i] = clamp(rawL, -1.8, 1.8);
            destR[i] = clamp(rawR, -1.8, 1.8);
          } else {
            this.resetState();
            outL[i] = 0;
            destR[i] = 0;
          }
        }
      }
    }

    // Dedicated half-rate (24kHz -> 2x linear upsample) EV path for pooled remote opponents
    processRemoteLiteEvBlock(outL, destR, monoSameBuf, targetRpm, targetThr, targetCut) {
      const n = outL.length;
      const effSr = this.sr * 0.5;
      const invEffSr = 1.0 / effSr;
      const maxDel = this.maxDel;
      const twoPi = 6.283185307179586;
      const nyqCap = effSr * 0.38;
      const redline = Math.max(4000, this.redline);
      const combBuf1 = this.combBuf1;

      const rpm0 = clamp(this.rpm, 0, 24000);
      const thr0 = this.throttle;
      const rpmNorm0 = clamp(rpm0 / redline, 0, 1);
      const motion0 = clamp(rpm0 / 1200, 0, 1);
      const pMult = this._pitchMult > 0 ? this._pitchMult : 1.0;
      const ipMult = this._idlePitchMult > 0 ? this._idlePitchMult : 1.0;
      const effPitch = pMult + (ipMult - pMult) * (1.0 - motion0);
      const combScale = Math.abs(pMult - 1.0) > 0.002 ? Math.pow(pMult, -0.45) : 1.0;
      const readyAura0 = (1.0 - motion0) * 0.14 * this.idleGain;
      const driveEnv0 = readyAura0 + (0.04 + motion0 * 0.96) * (0.28 + thr0 * 0.72);
      const load0 = 0.22 + thr0 * 0.78;
      const baseHz = Math.min(nyqCap * 0.4, (58 + rpm0 * 0.031) * effPitch);
      const subStep = Math.max(24, baseHz * 0.5) * invEffSr;
      const baseStep = baseHz * invEffSr;
      const chord5Step = Math.min(nyqCap * 0.65, baseHz * 1.498) * invEffSr;
      const detStep = Math.min(nyqCap * 0.75, baseHz * 2.008) * invEffSr;
      const carStep = Math.min(nyqCap, (360 + Math.pow(rpmNorm0, 1.12) * 3200) * effPitch) * invEffSr;
      const fmAmt = (this.grit * 0.22 + thr0 * 0.18) * motion0;
      const wSubG = 0.44 + this.subBody * 0.44;
      const wFifthG = (0.28 + this.rasp * 0.26) * (0.35 + load0 * 0.65);
      const wDetG = (0.20 + this.rasp * 0.22) * (0.25 + motion0 * 0.75);
      const wCarG = (0.10 + this.rasp * 0.20) * (0.20 + Math.pow(rpmNorm0, 0.85) * 0.80) * load0;
      const jetGain = this.airRush * (0.02 + Math.pow(rpmNorm0, 1.05) * 0.34 + thr0 * 0.16) * (0.18 + motion0 * 0.82);
      const noiseLpC = 0.28 + rpmNorm0 * 0.42;
      const noiseHpC = 0.08 + rpmNorm0 * 0.09;
      const combSampHalf = Math.max(4, Math.min(maxDel - 2, this.combSamp1 * 0.5 * combScale - rpmNorm0 * 4.0));
      const fb = Math.min(0.74, this.pipeRes * (0.42 + rpmNorm0 * 0.22));
      const combLpC = Math.min(0.95, 0.52 + this.rasp * 0.32);
      const dryMix = 0.68 - this.pipeRes * 0.14;
      const combMix = 0.32 + this.pipeRes * 0.34;
      const satAmt = 1.0 + this.drive * (0.68 + thr0 * 0.72 + rpmNorm0 * 0.42);
      const shiftSubG = 0.48 + this.subBody * 0.28;

      let prevY = this.prevLiteY;
      let combIdx = this.combIdx;

      for (let i = 0; i < n; i += 2) {
        this.rpm += (targetRpm - this.rpm) * 0.0056;
        this.throttle += (targetThr - this.throttle) * 0.008;
        this.cutGate += (targetCut - this.cutGate) * 0.10;
        const cut = this.cutGate;

        if (cut < 0.9 && this.prevCutGate - cut > 0.002) {
          this.evShiftEnv = Math.min(1.0, this.evShiftEnv + (this.prevCutGate - cut) * 2.2);
        }
        this.prevCutGate = cut;
        this.evShiftEnv *= 0.9924;

        this.evPhaseSub += subStep;
        if (this.evPhaseSub >= 1.0) this.evPhaseSub -= 1.0;
        this.evPhaseA += baseStep;
        if (this.evPhaseA >= 1.0) this.evPhaseA -= 1.0;
        this.evPhaseB += chord5Step;
        if (this.evPhaseB >= 1.0) this.evPhaseB -= 1.0;
        this.evPhaseDet += detStep;
        if (this.evPhaseDet >= 1.0) this.evPhaseDet -= 1.0;
        this.evPhaseC += carStep;
        if (this.evPhaseC >= 1.0) this.evPhaseC -= 1.0;

        const sinA = Math.sin(this.evPhaseA * twoPi);
        const fmMod = sinA * fmAmt;
        const wSub = Math.sin(this.evPhaseSub * twoPi) * wSubG;
        const wFund = (sinA + fmMod * 0.22) * 0.56;
        const wFifth = Math.sin(this.evPhaseB * twoPi + fmMod * 0.30) * wFifthG;
        const wDet = Math.sin(this.evPhaseDet * twoPi) * wDetG;
        const wCar = Math.sin(this.evPhaseC * twoPi) * wCarG;
        const chordSig = (wSub + wFund + wFifth + wDet + wCar) * driveEnv0 * cut;

        const rawN = this.rand();
        this.noiseLp += (rawN - this.noiseLp) * noiseLpC;
        const bpN = this.noiseLp - this.noiseHp;
        this.noiseHp += (this.noiseLp - this.noiseHp) * noiseHpC;
        const plasmaWhoosh = bpN * jetGain;

        let shiftPulse = 0;
        if (this.evShiftEnv > 0.002) {
          this.evShiftPhase += (85 + this.evShiftEnv * 190) * invEffSr;
          if (this.evShiftPhase >= 1.0) this.evShiftPhase -= 1.0;
          shiftPulse = Math.sin(this.evShiftPhase * twoPi) * this.evShiftEnv * shiftSubG;
        }

        const drySig = chordSig * 0.68 + plasmaWhoosh + shiftPulse;

        let r = combIdx - combSampHalf;
        if (r < 0) r += maxDel;
        const i0 = r | 0;
        const frac = r - i0;
        const i1 = i0 + 1 >= maxDel ? 0 : i0 + 1;
        const cb1 = combBuf1[i0] + (combBuf1[i1] - combBuf1[i0]) * frac;
        this.combLp1 += (cb1 - this.combLp1) * combLpC;
        const cOut1 = drySig + this.combLp1 * fb;
        combBuf1[combIdx] = fastTanh(cOut1 * 0.88);
        combIdx++;
        if (combIdx >= maxDel) combIdx = 0;

        const mixed = drySig * dryMix + cOut1 * combMix;
        const shaped = fastTanh(mixed * satAmt);
        const y = shaped - this.dcX + 0.992 * this.dcY;
        this.dcX = shaped;
        this.dcY = y;

        let cy;
        if (Number.isFinite(y)) {
          cy = y < -1.8 ? -1.8 : y > 1.8 ? 1.8 : y;
        } else {
          this.resetState();
          prevY = 0;
          combIdx = 0;
          cy = 0;
        }
        const mid = 0.5 * (prevY + cy);
        prevY = cy;
        outL[i] = mid;
        if (i + 1 < n) outL[i + 1] = cy;
        if (!monoSameBuf) {
          destR[i] = mid;
          if (i + 1 < n) destR[i + 1] = cy;
        }
      }

      this.combIdx = combIdx;
      this.prevLiteY = prevY;
    }

    // Dedicated half-rate (24kHz -> 2x linear upsample) ICE path for pooled remote opponents
    processRemoteLiteBlock(outL, destR, monoSameBuf, targetRpm, targetThr, targetCut) {
      const n = outL.length;
      const effSr = this.sr * 0.5;
      const invEffSr = 1.0 / effSr;
      const maxDel = this.maxDel;
      const twoPi = 6.283185307179586;
      const cylCount = this.cylCount;
      const cycleDeg = this.cycleDeg > 0 ? this.cycleDeg : 720;
      const redlineSpan = Math.max(1000, this.redline - 800);
      const exoticV10 = this.exoticV10;
      const exoticScream = this._exoticScreamEff >= 0 ? this._exoticScreamEff : this.exoticScream;
      const vtecRpm = this.vtecRpm;
      const voices = this.voices;
      const voiceLen = Math.min(this.voiceLimit || 8, voices.length);
      const bankBufA = this.bankBufA;
      const bankBufB = this.bankBufB;
      const combBuf1 = this.combBuf1;
      const sorted = this._sortedCyls;
      const sLen = sorted.length;

      // Hoist slow-varying parameters once per 128-sample block (zero Math.pow inside sample loop!)
      const rpm0 = this.rpm;
      const thr0 = this.throttle;
      const cut0 = this.cutGate;
      const rpmNorm = clamp((rpm0 - 800) / redlineSpan, 0, 1);
      const idleZone = clamp(1.0 - rpmNorm / 0.24, 0, 1) * clamp(1.0 - thr0 / 0.35, 0, 1);
      const idleBoost = idleZone * this.idleGain;
      const pMult = this._pitchMult > 0 ? this._pitchMult : 1.0;
      const ipMult = this._idlePitchMult > 0 ? this._idlePitchMult : 1.0;
      const effPitch = pMult + (ipMult - pMult) * idleZone;
      const combScale = Math.abs(pMult - 1.0) > 0.002 ? Math.pow(pMult, -0.45) : 1.0;

      if (vtecRpm > 0) {
        const vtecTarget = clamp((rpm0 - (vtecRpm - 180)) / 420, 0, 1);
        this.vtecEnv += (vtecTarget - this.vtecEnv) * 0.18;
      } else {
        this.vtecEnv = 0;
      }
      const vtec = this.vtecEnv;
      const effRasp = Math.min(1.0, this.rasp + vtec * 0.14);

      const fireFreq = ((rpm0 * effPitch) / 60) * (cylCount / (cycleDeg / 360));
      const subStep = fireFreq * invEffSr;
      const halfStep = subStep * 0.5;
      const h15Step = subStep * 1.5;
      const h20Step = subStep * 2.0;
      const h30Step = subStep * 3.0;
      const g15 = nyquistGain(fireFreq * 1.5, effSr);
      const g20 = nyquistGain(fireFreq * 2.0, effSr);
      const g30 = nyquistGain(fireFreq * 3.0, effSr);

      const hiBloom = exoticV10
        ? 0
        : Math.pow(rpmNorm, 1.45) * (0.28 + thr0 * 0.82) * (0.24 + effRasp * 0.42) * (1.0 + vtec * 0.90) * g20;
      const useExotic = !exoticV10 && exoticScream > 0.001;
      const exBloom = useExotic
        ? Math.pow(rpmNorm, 1.35) * (0.24 + thr0 * 0.76) * exoticScream * (0.50 + effRasp * 0.50)
        : 0;
      const vtecGain = vtec > 0.001
        ? vtec * (0.18 + thr0 * 0.42) * (0.45 + effRasp * 0.55) * g30
        : 0;
      const v10Soar = exoticV10
        ? (0.18 + Math.pow(rpmNorm, 1.05) * 0.82) * (0.42 + thr0 * 0.58) * (0.72 + effRasp * 0.24)
        : 0;
      const v10t15G = (0.16 + rpmNorm * 0.18) * g15;
      const v10t20G = (0.08 + rpmNorm * 0.14) * g20;
      const v10t30G = (0.02 + rpmNorm * 0.05) * g30;

      const subGain = this.subBody * (0.24 + thr0 * 0.34);
      const turbGain = this.airRush * (0.06 + thr0 * 0.22 + Math.pow(rpmNorm, 1.38) * 0.34) * (1.0 + vtec * 0.40);
      const noiseLpC = Math.min(0.95, 0.26 + rpmNorm * 0.45 + vtec * 0.14);
      const collScale = exoticV10 ? 0.48 : 0.84;

      const bankDelA = Math.max(2, Math.min(maxDel - 2, Math.round(this.bankDelaySampA * 0.5)));
      const bankDelB = Math.max(2, Math.min(maxDel - 2, Math.round(this.bankDelaySampB * 0.5)));
      const combSampHalf = Math.max(4, Math.min(maxDel - 2, this.combSamp1 * 0.5 * combScale - rpmNorm * 2.5));
      const fbCap = exoticV10 ? 0.62 : 0.84;
      const fb = Math.min(fbCap, this.pipeRes * (0.52 + rpmNorm * 0.24 + thr0 * 0.08 + vtec * 0.04));
      const lpShift = exoticV10 ? 0.34 : 0.45;
      const combLpC = Math.min(0.95, lpShift + effRasp * (exoticV10 ? 0.18 : 0.34));
      const dryMix = 0.68 - this.pipeRes * 0.14;
      const combMix = 0.32 + this.pipeRes * 0.34;
      const satAmt = 1.0 + this.drive * (0.90 + thr0 * 1.10 + rpmNorm * 0.80) + vtec * 0.35;
      const bias = 0.095 * effRasp * thr0;
      const tanhBias = fastTanh(bias);
      const needIdle = idleBoost > 0.001;
      const idleChestG = 0.28 + this.subBody * 0.16;
      const blowArgAdd = thr0 * 1.1;
      const ringBaseG = 0.24 + effRasp * 0.40;
      const degStep = ((rpm0 * effPitch) * 6.0) * invEffSr;

      let bankIdx = this.bankIdx;
      let combIdx = this.combIdx;
      let nextIdx = this.liteNextCyl;
      if (nextIdx >= sLen) nextIdx = 0;
      let prevY = this.prevLiteY;
      let subP = this.subPhase;
      let halfP = this.halfPhase;
      let h15P = this.harm15Phase;
      let h20P = this.midHarmPhase;
      let h30P = this.triHarmPhase;
      let curRpm = rpm0;
      let curThr = thr0;
      let curCut = cut0;

      for (let i = 0; i < n; i += 2) {
        curRpm += (targetRpm - curRpm) * 0.0044;
        curThr += (targetThr - curThr) * 0.008;
        curCut += (targetCut - curCut) * 0.07;

        // O(1) amortized sorted cylinder firing check
        const prevDeg = this.crankDeg;
        let nextDeg = prevDeg + degStep;
        let wrapped = false;
        if (nextDeg >= cycleDeg) {
          nextDeg %= cycleDeg;
          wrapped = true;
        }
        this.crankDeg = nextDeg;
        const doFire = curCut > 0.15;
        if (sLen > 0) {
          if (wrapped) {
            while (nextIdx < sLen) {
              if (doFire && sorted[nextIdx].ang >= prevDeg) {
                this.rpm = curRpm;
                this.triggerCylinder(sorted[nextIdx].origIdx, rpmNorm, curThr, idleBoost, effPitch);
              }
              nextIdx++;
            }
            nextIdx = 0;
          }
          while (nextIdx < sLen && sorted[nextIdx].ang < nextDeg) {
            if (doFire) {
              this.rpm = curRpm;
              this.triggerCylinder(sorted[nextIdx].origIdx, rpmNorm, curThr, idleBoost, effPitch);
            }
            nextIdx++;
          }
        }

        // 8-voice fast pulse envelope (zero Math.exp)
        let bankA = 0;
        let bankB = 0;
        let envEnergy = 0;
        for (let vi = 0; vi < voiceLen; vi++) {
          const v = voices[vi];
          if (!v.active) continue;
          const u = v.t / v.dur;
          if (!(u < 1.0)) {
            v.active = false;
            continue;
          }
          const invU = 1.0 - u;
          const attack = u * (4.5 * v.sharp);
          const atkC = attack < 1.0 ? attack : 1.0;
          const decay = invU * invU;
          const blowdown = Math.sin(u * 4.2 + blowArgAdd);
          const portRing = Math.sin(v.t * v.ringHz * twoPi) * ringBaseG * decay * invU;
          const sample = (blowdown * atkC * decay + portRing) * v.amp;
          if (v.bank === 0) bankA += sample;
          else bankB += sample;
          envEnergy += sample < 0 ? -sample : sample;
          v.t += invEffSr;
        }

        bankA *= curCut;
        bankB *= curCut;

        bankBufA[bankIdx] = bankA;
        bankBufB[bankIdx] = bankB;
        let rA = bankIdx - bankDelA;
        if (rA < 0) rA += maxDel;
        let rB = bankIdx - bankDelB;
        if (rB < 0) rB += maxDel;
        const collector = (bankBufA[rA] + bankBufB[rB]) * 0.72 + (bankA + bankB) * 0.28;
        bankIdx++;
        if (bankIdx >= maxDel) bankIdx = 0;

        // Advance only needed harmonic phase accumulators
        subP += subStep; if (subP >= 1.0) subP -= 1.0;
        halfP += halfStep; if (halfP >= 1.0) halfP -= 1.0;
        h20P += h20Step; if (h20P >= 1.0) h20P -= 1.0;

        const wSub = Math.sin(subP * twoPi);
        const wHalf = Math.sin(halfP * twoPi);

        let idleBody = 0;
        if (needIdle) {
          const camLope = 0.80 + 0.20 * wHalf;
          const chest = (wSub * 0.54 + wHalf * 0.46) * idleChestG * camLope;
          idleBody = (chest + collector * 0.36) * idleBoost * curCut;
        }

        const subSig = (wSub * 0.58 + wHalf * 0.42) * subGain * curCut;
        let harmSig = 0;
        if (exoticV10) {
          h15P += h15Step; if (h15P >= 1.0) h15P -= 1.0;
          h30P += h30Step; if (h30P >= 1.0) h30P -= 1.0;
          harmSig = (
            wHalf * 0.22 +
            wSub * 0.42 +
            Math.sin(h15P * twoPi) * v10t15G +
            Math.sin(h20P * twoPi) * v10t20G +
            Math.sin(h30P * twoPi) * v10t30G
          ) * v10Soar * curCut;
        } else {
          harmSig = Math.sin(h20P * twoPi) * hiBloom * curCut;
          if (useExotic) {
            h15P += h15Step; if (h15P >= 1.0) h15P -= 1.0;
            h30P += h30Step; if (h30P >= 1.0) h30P -= 1.0;
            harmSig += (Math.sin(h15P * twoPi) * 0.16 * g15 + Math.sin(h30P * twoPi) * 0.20 * g30) * exBloom * curCut;
          } else if (vtecGain > 0) {
            h30P += h30Step; if (h30P >= 1.0) h30P -= 1.0;
            harmSig += Math.sin(h30P * twoPi) * vtecGain * curCut;
          }
        }

        // Pulse-modulated exhaust turbulence
        const rawN = this.rand();
        this.noiseLp += (rawN - this.noiseLp) * noiseLpC;
        const bpN = this.noiseLp - this.noiseHp;
        this.noiseHp += (this.noiseLp - this.noiseHp) * 0.088;
        this.pulseEnv += ((envEnergy < 2.5 ? envEnergy : 2.5) - this.pulseEnv) * 0.08;
        const turbulence = bpN * turbGain * (0.35 + this.pulseEnv * 0.85);

        const drySig = collector * collScale + idleBody + subSig + harmSig + turbulence;

        // Single fractional comb resonator with fastTanh
        let r = combIdx - combSampHalf;
        if (r < 0) r += maxDel;
        const i0 = r | 0;
        const frac = r - i0;
        const i1 = i0 + 1 >= maxDel ? 0 : i0 + 1;
        const cb1 = combBuf1[i0] + (combBuf1[i1] - combBuf1[i0]) * frac;
        this.combLp1 += (cb1 - this.combLp1) * combLpC;
        const cOut1 = drySig + this.combLp1 * fb;
        combBuf1[combIdx] = fastTanh(cOut1 * 0.90);
        combIdx++;
        if (combIdx >= maxDel) combIdx = 0;

        const mixed = drySig * dryMix + cOut1 * combMix;
        const shaped = fastTanh(mixed * satAmt + bias) - tanhBias;
        const y = shaped - this.dcX + 0.992 * this.dcY;
        this.dcX = shaped;
        this.dcY = y;

        let cy;
        if (Number.isFinite(y)) {
          cy = y < -1.8 ? -1.8 : y > 1.8 ? 1.8 : y;
        } else {
          this.resetState();
          prevY = 0;
          bankIdx = 0;
          combIdx = 0;
          nextIdx = 0;
          subP = halfP = h15P = h20P = h30P = 0;
          cy = 0;
        }

        // 2x linear upsample (half-rate -> full SR)
        const mid = 0.5 * (prevY + cy);
        prevY = cy;
        outL[i] = mid;
        if (i + 1 < n) outL[i + 1] = cy;
        if (!monoSameBuf) {
          destR[i] = mid;
          if (i + 1 < n) destR[i + 1] = cy;
        }
      }

      this.rpm = curRpm;
      this.throttle = curThr;
      this.cutGate = curCut;
      this.bankIdx = bankIdx;
      this.combIdx = combIdx;
      this.liteNextCyl = nextIdx;
      this.prevLiteY = prevY;
      this.subPhase = subP;
      this.halfPhase = halfP;
      this.harm15Phase = h15P;
      this.midHarmPhase = h20P;
      this.triHarmPhase = h30P;
    }

    processBlock(outL, outR, params) {
      if (!outL || !outL.length) return;
      const destR = outR && outR.length >= outL.length ? outR : outL;
      const monoSameBuf = destR === outL;
      const n = outL.length;
      const sr = this.sr;
      const invSr = 1.0 / sr;
      const p = params && typeof params === 'object' ? params : {};

      // Zero-CPU sleep when pooled remote slot is idle
      const activeVal = p.active === undefined ? 1.0 : clamp(finiteOr(p.active, 1.0), 0, 1);
      if (activeVal < 0.01) {
        outL.fill(0);
        if (!monoSameBuf) destR.fill(0);
        this._wasInactive = true;
        return;
      }
      if (this._wasInactive) {
        this._wasInactive = false;
        this.resetState();
        const wakeMin = this.evMode ? 0 : 400;
        if (Number.isFinite(p.rpm)) this.rpm = clamp(p.rpm, wakeMin, 24000);
        if (Number.isFinite(p.throttle)) this.throttle = clamp(p.throttle, 0, 1);
      }

      const minRpm = this.evMode ? 0 : 400;
      const targetRpm = clamp(finiteOr(p.rpm, this.rpm), minRpm, 24000);
      const targetThr = clamp(finiteOr(p.throttle, this.throttle), 0, 1);
      const targetCut = clamp(finiteOr(p.cutGate, 1.0), 0, 1);

      this.rasp = clamp(finiteOr(p.rasp, this.rasp), 0, 1);
      this.drive = clamp(finiteOr(p.drive, this.drive), 0, 1);
      this.grit = clamp(finiteOr(p.grit, this.grit), 0, 1);
      this.pipeRes = clamp(finiteOr(p.pipeRes, this.pipeRes), 0, 0.95);
      this.subBody = clamp(finiteOr(p.subBody, this.subBody), 0, 1.5);
      this.airRush = clamp(finiteOr(p.airRush, this.airRush), 0, 1.5);
      this.idleGain = clamp(finiteOr(p.idleGain, this.idleGain), 0, 1.5);
      const tPitch = clamp(finiteOr(p.pitchSemis, this.pitchSemis), -12, 12);
      const tIdlePitch = clamp(finiteOr(p.idlePitchSemis, this.idlePitchSemis), -12, 12);
      this.pitchSemis += (tPitch - this.pitchSemis) * 0.25;
      this.idlePitchSemis += (tIdlePitch - this.idlePitchSemis) * 0.25;
      if (Math.abs(tPitch - this.pitchSemis) < 0.005) this.pitchSemis = tPitch;
      if (Math.abs(tIdlePitch - this.idlePitchSemis) < 0.005) this.idlePitchSemis = tIdlePitch;
      this._pitchMult = Math.abs(this.pitchSemis) > 0.002 ? Math.pow(2.0, this.pitchSemis / 12.0) : 1.0;
      this._idlePitchMult = Math.abs(this.idlePitchSemis) > 0.002 ? Math.pow(2.0, this.idlePitchSemis / 12.0) : 1.0;
      const pExoRaw = finiteOr(p.exoticScream, -1);
      this._exoticScreamEff = pExoRaw >= 0 ? clamp(pExoRaw, 0, 1.5) : -1;
      const pWidthRaw = finiteOr(p.stereoWidth, -1);
      const stereoWidthEff = pWidthRaw >= 0 ? clamp(pWidthRaw, 0.05, 0.5) : this.stereoWidth;

      // Guard smoothed state against external corruption
      if (!Number.isFinite(this.rpm)) this.rpm = targetRpm;
      if (!Number.isFinite(this.throttle)) this.throttle = targetThr;
      if (!Number.isFinite(this.cutGate)) this.cutGate = targetCut;
      if (!Number.isFinite(this.crankDeg)) this.crankDeg = 0;
      if (!Number.isFinite(this.vtecEnv)) this.vtecEnv = 0;

      if (this.remoteLite) {
        if (this.evMode) {
          this.processRemoteLiteEvBlock(outL, destR, monoSameBuf, targetRpm, targetThr, targetCut);
        } else {
          this.processRemoteLiteBlock(outL, destR, monoSameBuf, targetRpm, targetThr, targetCut);
        }
        return;
      }

      if (this.evMode) {
        const rpmArr = p.rpmArr && p.rpmArr.length > 1 ? p.rpmArr : null;
        const thrArr = p.thrArr && p.thrArr.length > 1 ? p.thrArr : null;
        this.processEvBlock(outL, destR, monoSameBuf, targetRpm, targetThr, targetCut, rpmArr, thrArr);
        return;
      }

      const cylCount = this.cylCount;
      const cycleDeg = this.cycleDeg > 0 ? this.cycleDeg : 720;
      const maxDel = this.maxDel;
      const angles = this.firingAngles;
      const jitters = this.cylJitterDeg;
      const redlineSpan = Math.max(1000, this.redline - 800);
      const twoPi = 6.283185307179586;
      const vtecRpm = this.vtecRpm;
      const exoticV10 = this.exoticV10;
      const exoticScream = this._exoticScreamEff >= 0 ? this._exoticScreamEff : this.exoticScream;
      const stereoWidth = stereoWidthEff;
      const idleGain = this.idleGain;
      const pMult = this._pitchMult;
      const ipMult = this._idlePitchMult;
      const combScale = Math.abs(pMult - 1.0) > 0.002 ? Math.pow(pMult, -0.45) : 1.0;

      // High-band air-tearing turbulence coefficients (~2.2–5.5 kHz bandpass at 48 kHz)
      const tearLpCoef = clamp((5500 * twoPi) * invSr, 0.08, 0.72);
      const tearHpCoef = clamp((2200 * twoPi) * invSr, 0.03, 0.45);
      const rpmArr = p.rpmArr && p.rpmArr.length > 1 ? p.rpmArr : null;
      const thrArr = p.thrArr && p.thrArr.length > 1 ? p.thrArr : null;
      const rpmAlpha = rpmArr ? 0.20 : 0.0022;
      const thrAlpha = thrArr ? 0.20 : 0.004;
      const voiceLen = this.voices.length;
      const jitterScale = exoticV10 ? 0.22 : 1.0;

      for (let i = 0; i < n; i++) {
        const sTargetRpm = rpmArr ? clamp(finiteOr(rpmArr[i], targetRpm), minRpm, 24000) : targetRpm;
        const sTargetThr = thrArr ? clamp(finiteOr(thrArr[i], targetThr), 0, 1) : targetThr;
        // Continuous silky RPM & throttle tracking (zero stair-steps on both Worklet a-rate and ScriptProcessor!)
        this.rpm += (sTargetRpm - this.rpm) * rpmAlpha;
        this.throttle += (sTargetThr - this.throttle) * thrAlpha;
        this.cutGate += (targetCut - this.cutGate) * 0.035;

        const rpm = this.rpm;
        const thr = this.throttle;
        const rpmNorm = clamp((rpm - 800) / redlineSpan, 0, 1);

        // Audible organic idle zone (smoothly fades to 0 past rpmNorm 0.24 / thr 0.35)
        const idleZone = clamp(1.0 - rpmNorm / 0.24, 0, 1) * clamp(1.0 - thr / 0.35, 0, 1);
        const idleBoost = idleZone * idleGain;
        const effPitch = pMult + (ipMult - pMult) * idleZone;

        // Real VTEC high-cam crossover (e.g. S2000 F20C at 6,000 RPM)
        if (vtecRpm > 0) {
          const vtecTarget = clamp((rpm - (vtecRpm - 180)) / 420, 0, 1);
          this.vtecEnv += (vtecTarget - this.vtecEnv) * 0.003;
        } else {
          this.vtecEnv = 0;
        }
        const vtec = this.vtecEnv;
        const effRasp = Math.min(1.0, this.rasp + vtec * 0.14);

        // Advance crankshaft angle
        const prevDeg = this.crankDeg;
        const degStep = ((rpm * effPitch) * 6.0) * invSr; // rpm/60 * 360 * pitchMult
        let nextDeg = prevDeg + degStep;
        let wrapped = false;
        while (nextDeg >= cycleDeg) {
          nextDeg -= cycleDeg;
          wrapped = true;
        }
        this.crankDeg = nextDeg;

        // Check cylinder firing events in this sample step
        if (this.cutGate > 0.15 && cylCount > 0) {
          for (let c = 0; c < cylCount; c++) {
            let fireA = angles[c] + (jitters[c] || 0) * (0.4 + this.grit * 1.25) * jitterScale;
            while (fireA < 0) fireA += cycleDeg;
            while (fireA >= cycleDeg) fireA -= cycleDeg;
            const crossed = wrapped
              ? (fireA >= prevDeg || fireA < nextDeg)
              : (fireA >= prevDeg && fireA < nextDeg);
            if (crossed) {
              this.triggerCylinder(c, rpmNorm, thr, idleBoost, effPitch);
            }
          }
        }

        // Sum active cylinder pressure pulses per exhaust bank
        let bankA = 0;
        let bankB = 0;
        let envEnergy = 0;
        for (let vi = 0; vi < voiceLen; vi++) {
          const v = this.voices[vi];
          if (!v.active) continue;
          const u = v.t / v.dur;
          if (!(u < 1.0)) {
            v.active = false;
            continue;
          }
          // Physical asymmetric exhaust blowdown pulse:
          // Fast initial shock rise -> resonant port oscillation -> negative scavenging trough
          const attack = 1.0 - Math.exp(-u * (11.0 * v.sharp));
          const decay = Math.exp(-u * (3.6 + (1.0 - thr) * 1.7));
          const blowdown = Math.sin(u * Math.PI * (1.25 + thr * 0.42));
          const portRing = Math.sin(v.t * v.ringHz * twoPi) * (0.28 + effRasp * 0.48) * Math.exp(-u * 5.0);
          const scavenge = -0.22 * Math.sin(u * Math.PI * 2.1) * decay;
          const sample = (blowdown * attack * decay + portRing + scavenge) * v.amp;
          if (v.bank === 0) bankA += sample;
          else bankB += sample;
          envEnergy += Math.abs(sample);
          v.t += invSr;
        }

        // Apply ignition-cut gate smoothly
        bankA *= this.cutGate;
        bankB *= this.cutGate;

        // Dual-bank unequal header delay merge (creates iconic odd-fire hollow scream & boxer rumble!)
        this.bankBufA[this.bankIdx] = bankA;
        this.bankBufB[this.bankIdx] = bankB;
        let rA = this.bankIdx - this.bankDelaySampA;
        if (rA < 0) rA += maxDel;
        let rB = this.bankIdx - this.bankDelaySampB;
        if (rB < 0) rB += maxDel;
        const delA = this.bankBufA[rA];
        const delB = this.bankBufB[rB];
        this.bankIdx = (this.bankIdx + 1) % maxDel;

        // Collector sum + subtle X-pipe cross-coupling
        const collector = (delA + delB) * 0.72 + (bankA + bankB) * 0.28;

        // Fundamental firing order + half-order crank body + coupled exotic high-order scream (Nyquist guarded)
        const fireFreq = ((rpm * effPitch) / 60) * (cylCount / (cycleDeg / 360));
        this.subPhase = (this.subPhase + fireFreq * invSr) % 1.0;
        this.halfPhase = (this.halfPhase + (fireFreq * 0.5) * invSr) % 1.0;
        this.harm15Phase = (this.harm15Phase + (fireFreq * 1.5) * invSr) % 1.0;
        this.midHarmPhase = (this.midHarmPhase + (fireFreq * 2.0) * invSr) % 1.0;
        this.triHarmPhase = (this.triHarmPhase + (fireFreq * 3.0) * invSr) % 1.0;
        this.quadHarmPhase = (this.quadHarmPhase + (fireFreq * 4.0) * invSr) % 1.0;
        this.quintHarmPhase = (this.quintHarmPhase + (fireFreq * 5.0) * invSr) % 1.0;

        const wSub = Math.sin(this.subPhase * twoPi);
        const wHalf = Math.sin(this.halfPhase * twoPi);
        const g15 = nyquistGain(fireFreq * 1.5, sr);
        const g20 = nyquistGain(fireFreq * 2.0, sr);
        const g30 = nyquistGain(fireFreq * 3.0, sr);

        // Organic chesty idle body (55–180 Hz cam chop + subtle 180–420 Hz valve-train warmth)
        let idleBody = 0;
        if (idleBoost > 0.001) {
          const camLope = 0.80 + 0.20 * Math.sin(this.halfPhase * twoPi);
          const chest = (wSub * 0.54 + wHalf * 0.46) * (0.28 + this.subBody * 0.16) * camLope;
          const warmth = (Math.sin(this.midHarmPhase * twoPi) * 0.09 + Math.sin(this.triHarmPhase * twoPi) * 0.05 * g30);
          idleBody = (chest + warmth + collector * 0.36) * idleBoost * this.cutGate;
        }

        // Standard sub body + screaming 2x harmonic
        const subSig = (wSub * 0.58 + wHalf * 0.42) * this.subBody * (0.24 + thr * 0.34) * this.cutGate;
        const hiBloom = Math.pow(rpmNorm, 1.45) * (0.28 + thr * 0.82) * this.cutGate;
        const wScream = exoticV10
          ? 0
          : Math.sin(this.midHarmPhase * twoPi) * hiBloom * (0.24 + effRasp * 0.42) * (1.0 + vtec * 0.90) * g20;

        // Smooth exotic upper harmonics (1.5x + 3.0x) scaled by exoticScream
        let wExotic = 0;
        if (exoticScream > 0.001 && !exoticV10) {
          const exBloom = Math.pow(rpmNorm, 1.35) * (0.24 + thr * 0.76) * this.cutGate * exoticScream;
          const h15 = Math.sin(this.harm15Phase * twoPi) * 0.16 * g15;
          const h30 = Math.sin(this.triHarmPhase * twoPi) * 0.20 * g30;
          wExotic = (h15 + h30) * exBloom * (0.50 + effRasp * 0.50);
        }

        // VTEC 3x cam-lift bark (S2000 F20C above 6,000 RPM)
        const wVtec = vtec > 0.001
          ? Math.sin(this.triHarmPhase * twoPi) * vtec * (0.18 + thr * 0.42) * (0.45 + effRasp * 0.55) * this.cutGate * g30
          : 0;

        // Cohesive, continuous 5.2L V10 symphony (always smoothly blended from idle -> 8,700 RPM, zero abrupt entry threshold!)
        let wV10Tear = 0;
        let v10Soar = 0;
        if (exoticV10) {
          v10Soar = (0.18 + Math.pow(rpmNorm, 1.05) * 0.82) * (0.42 + thr * 0.58) * this.cutGate;
          const t05 = wHalf * 0.22;
          const t10 = wSub * 0.42;
          const t15 = Math.sin(this.harm15Phase * twoPi) * (0.16 + rpmNorm * 0.18) * g15;
          const t20 = Math.sin(this.midHarmPhase * twoPi) * (0.08 + rpmNorm * 0.14) * g20;
          const t30 = Math.sin(this.triHarmPhase * twoPi) * (0.02 + rpmNorm * 0.05) * g30;
          wV10Tear = (t05 + t10 + t15 + t20 + t30) * v10Soar * (0.72 + effRasp * 0.24);
        }

        // Pulse-modulated exhaust gas turbulence & high-RPM air tearing
        const rawN = this.rand();
        this.noiseLp += (rawN - this.noiseLp) * (0.14 + rpmNorm * 0.32 + vtec * 0.10);
        const bpN = this.noiseLp - this.noiseHp;
        this.noiseHp += (this.noiseLp - this.noiseHp) * 0.045;
        this.pulseEnv += (Math.min(2.5, envEnergy) - this.pulseEnv) * 0.04;
        const turbGain = this.airRush * (0.06 + thr * 0.22 + Math.pow(rpmNorm, 1.38) * 0.34) * (1.0 + vtec * 0.40);
        const turbulence = bpN * turbGain * (0.35 + this.pulseEnv * 0.85);

        // Subtle velvet exhaust rush for V10 / high-scream exotics
        let tearNoise = 0;
        if (exoticV10 || exoticScream > 0.35) {
          this.tearLp += (rawN - this.tearLp) * tearLpCoef;
          const tBp = this.tearLp - this.tearHp;
          this.tearHp += (this.tearLp - this.tearHp) * tearHpCoef;
          const tearAmt = exoticV10
            ? (0.015 + rpmNorm * 0.09) * this.airRush * (0.35 + thr * 0.65) * this.cutGate
            : Math.pow(rpmNorm, 1.45) * exoticScream * 0.16 * this.airRush * this.cutGate;
          tearNoise = tBp * tearAmt * (0.40 + this.pulseEnv * 0.60);
        }

        // Combine core + organic idle body + harmonic scream + turbulence
        const collScale = exoticV10 ? 0.48 : 0.84;
        const drySig = collector * collScale + idleBody + subSig + wScream + wExotic + wVtec + wV10Tear + turbulence + tearNoise;

        // Titanium thin-wall pipe standing-wave comb resonator (FRACTIONAL delay — 100% butter-smooth pitch glide!)
        const heatShift = rpmNorm * 5.0;
        const cS1 = clamp(this.combSamp1 * combScale - heatShift, 8, maxDel - 2);
        const cS2 = clamp(this.combSamp2 * combScale - heatShift, 10, maxDel - 2);
        const cb1 = this.readDelayFrac(this.combBuf1, this.combIdx, cS1, maxDel);
        const cb2 = this.readDelayFrac(this.combBuf2, this.combIdx, cS2, maxDel);

        const fbCap = exoticV10 ? 0.62 : 0.84;
        const fb = Math.min(fbCap, this.pipeRes * (0.52 + rpmNorm * 0.24 + thr * 0.08 + vtec * 0.04));
        const lpShift = exoticV10 ? 0.34 : 0.45;
        this.combLp1 += (cb1 - this.combLp1) * (lpShift + effRasp * (exoticV10 ? 0.18 : 0.34));
        this.combLp2 += (cb2 - this.combLp2) * ((lpShift - 0.06) + effRasp * (exoticV10 ? 0.16 : 0.30));

        const cOut1 = drySig + this.combLp1 * fb;
        const cOut2 = drySig - this.combLp2 * (fb * 0.86);
        this.combBuf1[this.combIdx] = Math.tanh(cOut1 * 0.90);
        this.combBuf2[this.combIdx] = Math.tanh(cOut2 * 0.90);
        this.combIdx = (this.combIdx + 1) % maxDel;

        // Blend dry + dual titanium pipe resonances
        const mixed = drySig * (0.66 - this.pipeRes * 0.14) + (cOut1 * 0.56 + cOut2 * 0.44) * (0.34 + this.pipeRes * 0.36);

        // Cleaner, glossy asymmetric metallic saturation
        const satAmt = 1.0 + this.drive * (0.90 + thr * 1.10 + rpmNorm * 0.80) + vtec * 0.35;
        const bias = 0.095 * effRasp * thr;
        const shaped = Math.tanh(mixed * satAmt + bias) - Math.tanh(bias);

        // DC blocker
        const y = shaped - this.dcX + 0.996 * this.dcY;
        this.dcX = shaped;
        this.dcY = y;

        // Dual-bank stereo image (grand warm bank separation on Huracán V10, minimal HF hiss fizz) + hard safety clamp
        if (monoSameBuf) {
          if (Number.isFinite(y)) {
            outL[i] = clamp(y, -1.8, 1.8);
          } else {
            this.resetState();
            outL[i] = 0;
          }
        } else {
          const tearStereo = exoticV10 ? (wV10Tear * 0.06 + tearNoise * 0.05) * v10Soar : tearNoise * 0.08;
          const stereoDiff = (delA - delB) * stereoWidth + tearStereo;
          const rawL = y + stereoDiff;
          const rawR = y - stereoDiff;
          if (Number.isFinite(rawL) && Number.isFinite(rawR)) {
            outL[i] = clamp(rawL, -1.8, 1.8);
            destR[i] = clamp(rawR, -1.8, 1.8);
          } else {
            this.resetState();
            outL[i] = 0;
            destR[i] = 0;
          }
        }
      }
    }
  }

  // Pure-code stereo Impulse Response synthesizer for Open Road / Concrete Underpass / Long Tunnel
  // Tail lengths trimmed slightly for mobile CPU friendliness (0.22s / 1.05s / 1.65s).
  function buildImpulseResponse(ctx, mode) {
    if (!ctx || typeof ctx.createBuffer !== 'function') return null;
    const m = mode === 'tunnel' ? 'tunnel' : mode === 'underpass' ? 'underpass' : 'open';
    const sr = finiteOr(ctx.sampleRate, 48000);
    const dur = m === 'tunnel' ? 1.65 : m === 'underpass' ? 1.05 : 0.22;
    const len = Math.max(1, Math.floor(sr * dur));
    const buf = ctx.createBuffer(2, len, sr);
    const L = buf.getChannelData(0);
    const R = buf.getChannelData(1);

    // Early discrete concrete pillar / ceiling reflections
    const taps = m === 'tunnel'
      ? [[0.011, 0.65], [0.023, 0.58], [0.039, 0.50], [0.058, 0.44], [0.082, 0.38], [0.115, 0.31]]
      : m === 'underpass'
        ? [[0.009, 0.72], [0.019, 0.60], [0.033, 0.48], [0.051, 0.36], [0.074, 0.26]]
        : [[0.007, 0.32], [0.016, 0.18]];

    for (let t = 0; t < taps.length; t++) {
      const idxL = Math.min(len - 1, Math.floor(taps[t][0] * sr));
      const idxR = Math.min(len - 1, Math.floor((taps[t][0] + 0.0028) * sr));
      const g = taps[t][1];
      L[idxL] += g * (t % 2 === 0 ? 1 : -0.9);
      R[idxR] += g * (t % 2 === 0 ? -0.9 : 1);
    }

    // Diffuse concrete tail with metallic mid-band emphasis
    const decayRate = m === 'tunnel' ? 2.4 : m === 'underpass' ? 3.8 : 14.0;
    let lpL = 0;
    let lpR = 0;
    let hpL = 0;
    let hpR = 0;
    const lpCoef = m === 'open' ? 0.25 : 0.48;
    const tailScale = m === 'tunnel' ? 0.46 : m === 'underpass' ? 0.38 : 0.16;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env = Math.exp(-t * decayRate) * Math.min(1, t / 0.018);
      const nL = Math.random() * 2 - 1;
      const nR = Math.random() * 2 - 1;
      lpL += (nL - lpL) * lpCoef;
      lpR += (nR - lpR) * lpCoef;
      hpL += (lpL - hpL) * 0.035;
      hpR += (lpR - hpR) * 0.035;
      L[i] += (lpL - hpL) * env * tailScale;
      R[i] += (lpR - hpR) * env * tailScale;
    }
    return buf;
  }

  // 1) AudioWorklet environment registration
  if (typeof AudioWorkletProcessor !== 'undefined' && typeof registerProcessor === 'function') {
    class ApexCombustionWorklet extends AudioWorkletProcessor {
      static get parameterDescriptors() {
        return [
          { name: 'rpm', defaultValue: 920, minValue: 0, maxValue: 24000, automationRate: 'a-rate' },
          { name: 'throttle', defaultValue: 0.05, minValue: 0, maxValue: 1, automationRate: 'a-rate' },
          { name: 'cutGate', defaultValue: 1.0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
          { name: 'rasp', defaultValue: 0.74, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
          { name: 'drive', defaultValue: 0.68, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
          { name: 'grit', defaultValue: 0.58, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
          { name: 'pipeRes', defaultValue: 0.64, minValue: 0, maxValue: 0.95, automationRate: 'k-rate' },
          { name: 'subBody', defaultValue: 0.66, minValue: 0, maxValue: 1.5, automationRate: 'k-rate' },
          { name: 'airRush', defaultValue: 0.62, minValue: 0, maxValue: 1.5, automationRate: 'k-rate' },
          { name: 'idleGain', defaultValue: 1.0, minValue: 0, maxValue: 1.5, automationRate: 'k-rate' },
          { name: 'active', defaultValue: 1.0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
          { name: 'pitchSemis', defaultValue: 0.0, minValue: -12, maxValue: 12, automationRate: 'k-rate' },
          { name: 'idlePitchSemis', defaultValue: 0.0, minValue: -12, maxValue: 12, automationRate: 'k-rate' },
          { name: 'exoticScream', defaultValue: -1.0, minValue: -1, maxValue: 1.5, automationRate: 'k-rate' },
          { name: 'stereoWidth', defaultValue: -1.0, minValue: -1, maxValue: 0.5, automationRate: 'k-rate' }
        ];
      }

      constructor() {
        super();
        const sr = typeof sampleRate !== 'undefined' ? sampleRate : 48000;
        this.kernel = new CombustionEngineKernel(sr);
        this.port.onmessage = (e) => {
          if (e && e.data && e.data.type === 'config' && e.data.cfg) {
            this.kernel.configure(e.data.cfg);
          }
        };
      }

      process(inputs, outputs, parameters) {
        const out = outputs && outputs[0];
        if (!out || out.length < 1) return true;
        const outL = out[0];
        const outR = out[1] || out[0];
        const pr = parameters || {};
        this.kernel.processBlock(outL, outR, {
          rpm: pr.rpm && pr.rpm[0],
          rpmArr: pr.rpm && pr.rpm.length > 1 ? pr.rpm : null,
          throttle: pr.throttle && pr.throttle[0],
          thrArr: pr.throttle && pr.throttle.length > 1 ? pr.throttle : null,
          cutGate: pr.cutGate && pr.cutGate[0],
          rasp: pr.rasp && pr.rasp[0],
          drive: pr.drive && pr.drive[0],
          grit: pr.grit && pr.grit[0],
          pipeRes: pr.pipeRes && pr.pipeRes[0],
          subBody: pr.subBody && pr.subBody[0],
          airRush: pr.airRush && pr.airRush[0],
          idleGain: pr.idleGain && pr.idleGain[0],
          active: pr.active && pr.active[0],
          pitchSemis: pr.pitchSemis && pr.pitchSemis[0],
          idlePitchSemis: pr.idlePitchSemis && pr.idlePitchSemis[0],
          exoticScream: pr.exoticScream && pr.exoticScream[0],
          stereoWidth: pr.stereoWidth && pr.stereoWidth[0]
        });
        return true;
      }
    }
    registerProcessor('apex-combustion-v10', ApexCombustionWorklet);
  }

  // 2) Main-thread browser export
  if (typeof window !== 'undefined') {
    window.ApexCombustionDSP = {
      DSP_CAR_IDS,
      PRESETS,
      CombustionEngineKernel,
      buildImpulseResponse
    };
  }
})();
