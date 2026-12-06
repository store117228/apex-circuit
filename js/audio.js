(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});

  function createNoiseBuffer(ctx, seconds) {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.35) * 0.72));
    }
    return buf;
  }

  function createWhiteNoiseBuffer(ctx, seconds) {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  function buildSeamlessLoopBuffer(ctx, rawBuf, startSec, endSec, fadeSec, targetPeak) {
    const sr = rawBuf.sampleRate;
    const chCount = Math.min(2, rawBuf.numberOfChannels || 1);
    const totalLen = rawBuf.length;
    const startIdx = Math.max(0, Math.min(totalLen - 256, Math.floor((startSec || 0) * sr)));
    const rawEndIdx = endSec ? Math.min(totalLen, Math.floor(endSec * sr)) : totalLen;
    const span = Math.max(128, Math.min(totalLen - startIdx, Math.max(Math.floor(sr * 0.25), rawEndIdx - startIdx)));
    const fadeSamples = Math.max(8, Math.min(Math.floor(span * 0.35), Math.floor((fadeSec || 0.22) * sr)));
    const loopLen = Math.max(64, span - fadeSamples);

    const outBuf = ctx.createBuffer(chCount, loopLen, sr);
    let peak = 0.0001;
    for (let ch = 0; ch < chCount; ch++) {
      const src = rawBuf.getChannelData(Math.min(ch, rawBuf.numberOfChannels - 1));
      const dst = outBuf.getChannelData(ch);
      for (let i = 0; i < loopLen; i++) {
        let sample = src[Math.min(totalLen - 1, startIdx + i)];
        if (i < fadeSamples) {
          const t = i / fadeSamples;
          const tailIdx = Math.min(totalLen - 1, startIdx + loopLen + i);
          sample = sample * Math.sin(t * Math.PI * 0.5) + src[tailIdx] * Math.cos(t * Math.PI * 0.5);
        }
        dst[i] = sample;
        const a = Math.abs(sample);
        if (a > peak) peak = a;
      }
    }
    const desiredPeak = typeof targetPeak === 'number' ? targetPeak : 0.78;
    const norm = Math.min(3.0, desiredPeak / peak);
    for (let ch = 0; ch < chCount; ch++) {
      const dst = outBuf.getChannelData(ch);
      for (let i = 0; i < loopLen; i++) {
        dst[i] *= norm;
      }
    }
    return outBuf;
  }

  function fetchDecodeAudio(ctx, url) {
    return fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.arrayBuffer();
      })
      .then((ab) => ctx.decodeAudioData(ab));
  }

  function makeExhaustDistortionCurve(drive) {
    const n = 512;
    const curve = new Float32Array(n);
    const norm = Math.tanh(drive) || 1;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.tanh(x * drive) / norm;
    }
    return curve;
  }

  function makeAsymmetricExhaustCurve(drive, bias) {
    const n = 512;
    const raw = new Float32Array(n);
    const b = bias || 0;
    const offset = Math.tanh(b * drive);
    let maxAbs = 0.0001;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      const val = Math.tanh((x + b) * drive) - offset;
      raw[i] = val;
      const a = Math.abs(val);
      if (a > maxAbs) maxAbs = a;
    }
    for (let i = 0; i < n; i++) {
      raw[i] /= maxAbs;
    }
    return raw;
  }

  const HARMONIC_WEIGHTS = {
    v6_tt: [0, 1.0, 0.85, 0.68, 0.50, 0.34, 0.26, 0.16, 0.11, 0.07],
    i6_tt: [0, 1.0, 0.72, 0.88, 0.44, 0.28, 0.38, 0.18, 0.11, 0.07],
    flat6_na: [0, 0.90, 0.84, 0.96, 0.62, 0.44, 0.52, 0.28, 0.18, 0.11],
    v10_na: [0, 0.84, 1.0, 0.80, 0.68, 0.62, 0.44, 0.32, 0.20, 0.12],
    rotary_t: [0, 1.0, 1.0, 0.92, 0.84, 0.72, 0.58, 0.44, 0.30, 0.20],
    v8_na: [0, 1.0, 0.86, 0.42, 0.24, 0.10, 0.04, 0.0, 0.0, 0.0],
    v8_sc: [0, 1.0, 0.88, 0.40, 0.24, 0.10, 0.04, 0.0, 0.0, 0.0],
    v6_sc: [0, 0.96, 0.80, 0.74, 0.48, 0.32, 0.28, 0.18, 0.12, 0.08],
    i4_na: [0, 1.0, 0.78, 0.52, 0.36, 0.24, 0.16, 0.09, 0.05, 0.03],
    i4_vtec: [0, 0.92, 0.86, 0.74, 0.56, 0.44, 0.34, 0.22, 0.14, 0.09],
    boxer4_na: [0, 1.0, 0.88, 0.58, 0.36, 0.18, 0.10, 0.04, 0.0, 0.0],
    boxer4_t: [0, 1.0, 0.90, 0.60, 0.38, 0.20, 0.11, 0.05, 0.0, 0.0]
  };

  const ENGINE_PROFILES = {
    v10_na: {
      fireMult: 5.0,
      bankBRatio: 1.007,
      bankBGain: 0.42,
      subCleanGain: 0.68,
      subCutoff: 175,
      singRatio: 2.0,
      singStart: 0.30,
      singGain: 0.56,
      singFreqMin: 780,
      singFreqMax: 2550,
      singQ: 2.3,
      driveBase: 0.62,
      driveThr: 0.85,
      driveRpm: 0.28,
      lowFreqBase: 145,
      lowFreqSpan: 115,
      lowGain: 0.78,
      midFreqBase: 360,
      midFreqSpan: 640,
      midQ: 1.55,
      midGain: 0.86,
      highFreqBase: 980,
      highFreqSpan: 1750,
      highQ: 1.25,
      highGainBase: 0.26,
      highGainThr: 0.50,
      highGainRpm: 0.32,
      ffDelayMs: 2.25,
      ffGain: 0.50,
      pipeDelayMs: 3.45,
      pipeDampHz: 3600,
      pipeFb: 0.48,
      pipeWet: 0.48,
      raspFreqBase: 780,
      raspFreqSpan: 1270,
      raspQ: 1.6,
      raspModMult: 1.0,
      raspIdle: 0.05,
      raspThr: 0.24,
      raspBark: 0.32,
      chopHz: 14.5,
      chopDepth: 0.10,
      pitchLope: 1.4,
      popSubStart: 195,
      popSubEnd: 52,
      popCrackMin: 980,
      popCrackSpan: 860,
      popRingHz: 360
    },
    flat6_na: {
      fireMult: 3.0,
      bankBRatio: 1.502,
      bankBGain: 0.42,
      subCleanGain: 0.70,
      subCutoff: 175,
      singRatio: 2.0,
      singStart: 0.34,
      singGain: 0.52,
      singFreqMin: 720,
      singFreqMax: 2350,
      singQ: 2.4,
      driveBase: 0.66,
      driveThr: 0.90,
      driveRpm: 0.30,
      lowFreqBase: 140,
      lowFreqSpan: 110,
      lowGain: 0.82,
      midFreqBase: 340,
      midFreqSpan: 610,
      midQ: 1.5,
      midGain: 0.86,
      highFreqBase: 920,
      highFreqSpan: 1680,
      highQ: 1.25,
      highGainBase: 0.24,
      highGainThr: 0.48,
      highGainRpm: 0.30,
      ffDelayMs: 2.55,
      ffGain: 0.48,
      pipeDelayMs: 3.75,
      pipeDampHz: 3350,
      pipeFb: 0.46,
      pipeWet: 0.46,
      raspFreqBase: 720,
      raspFreqSpan: 1230,
      raspQ: 1.7,
      raspModMult: 1.0,
      raspIdle: 0.055,
      raspThr: 0.26,
      raspBark: 0.34,
      chopHz: 14.0,
      chopDepth: 0.12,
      pitchLope: 1.6,
      popSubStart: 185,
      popSubEnd: 48,
      popCrackMin: 920,
      popCrackSpan: 780,
      popRingHz: 330
    },
    v8_na: {
      fireMult: 2.0,
      bankBRatio: 1.494,
      bankBGain: 0.46,
      subCleanGain: 1.38,
      subCutoff: 215,
      singRatio: 2.0,
      singStart: 0.26,
      singGain: 0.48,
      singFreqMin: 240,
      singFreqMax: 720,
      singQ: 1.35,
      driveBase: 0.96,
      driveThr: 1.12,
      driveRpm: 0.34,
      lowFreqBase: 130,
      lowFreqSpan: 90,
      lowGain: 1.68,
      midFreqBase: 215,
      midFreqSpan: 380,
      midQ: 1.28,
      midGain: 1.24,
      highFreqBase: 460,
      highFreqSpan: 540,
      highQ: 1.0,
      highGainBase: 0.09,
      highGainThr: 0.22,
      highGainRpm: 0.10,
      ffDelayMs: 4.35,
      ffGain: 0.62,
      pipeDelayMs: 5.8,
      pipeDampHz: 1280,
      pipeFb: 0.47,
      pipeWet: 0.60,
      raspFreqBase: 220,
      raspFreqSpan: 420,
      raspQ: 1.25,
      raspModMult: 0.5,
      raspIdle: 0.11,
      raspThr: 0.42,
      raspBark: 0.56,
      chopHz: 10.6,
      chopDepth: 0.38,
      pitchLope: 4.2,
      popSubStart: 150,
      popSubEnd: 32,
      popCrackMin: 460,
      popCrackSpan: 520,
      popRingHz: 185
    },
    v8_sc: {
      fireMult: 2.0,
      bankBRatio: 1.494,
      bankBGain: 0.48,
      subCleanGain: 1.48,
      subCutoff: 215,
      singRatio: 2.0,
      singStart: 0.24,
      singGain: 0.50,
      singFreqMin: 235,
      singFreqMax: 700,
      singQ: 1.35,
      driveBase: 1.02,
      driveThr: 1.18,
      driveRpm: 0.36,
      lowFreqBase: 125,
      lowFreqSpan: 85,
      lowGain: 1.76,
      midFreqBase: 210,
      midFreqSpan: 365,
      midQ: 1.28,
      midGain: 1.28,
      highFreqBase: 460,
      highFreqSpan: 520,
      highQ: 1.0,
      highGainBase: 0.09,
      highGainThr: 0.22,
      highGainRpm: 0.10,
      ffDelayMs: 4.55,
      ffGain: 0.64,
      pipeDelayMs: 6.1,
      pipeDampHz: 1220,
      pipeFb: 0.48,
      pipeWet: 0.62,
      raspFreqBase: 215,
      raspFreqSpan: 400,
      raspQ: 1.2,
      raspModMult: 0.5,
      raspIdle: 0.12,
      raspThr: 0.45,
      raspBark: 0.58,
      chopHz: 10.2,
      chopDepth: 0.38,
      pitchLope: 4.2,
      popSubStart: 145,
      popSubEnd: 31,
      popCrackMin: 440,
      popCrackSpan: 500,
      popRingHz: 175
    },
    rotary_t: {
      fireMult: 2.0,
      bankBRatio: 1.995,
      bankBGain: 0.56,
      subCleanGain: 0.82,
      subCutoff: 185,
      singRatio: 3.0,
      singStart: 0.24,
      singGain: 0.88,
      singFreqMin: 720,
      singFreqMax: 2950,
      singQ: 2.6,
      driveBase: 1.05,
      driveThr: 1.45,
      driveRpm: 0.45,
      lowFreqBase: 150,
      lowFreqSpan: 125,
      lowGain: 1.02,
      midFreqBase: 340,
      midFreqSpan: 680,
      midQ: 1.75,
      midGain: 1.22,
      highFreqBase: 920,
      highFreqSpan: 1950,
      highQ: 1.45,
      highGainBase: 0.30,
      highGainThr: 0.64,
      highGainRpm: 0.44,
      ffDelayMs: 2.75,
      ffGain: 0.66,
      pipeDelayMs: 3.95,
      pipeDampHz: 3550,
      pipeFb: 0.53,
      pipeWet: 0.64,
      raspFreqBase: 640,
      raspFreqSpan: 1450,
      raspQ: 1.95,
      raspModMult: 1.0,
      raspIdle: 0.14,
      raspThr: 0.44,
      raspBark: 0.62,
      chopHz: 11.8,
      chopDepth: 0.47,
      pitchLope: 4.4,
      popSubStart: 185,
      popSubEnd: 42,
      popCrackMin: 920,
      popCrackSpan: 920,
      popRingHz: 310
    },
    i6_tt: {
      fireMult: 3.0,
      bankBRatio: 1.498,
      bankBGain: 0.38,
      subCleanGain: 0.74,
      subCutoff: 185,
      singRatio: 2.0,
      singStart: 0.42,
      singGain: 0.38,
      singFreqMin: 560,
      singFreqMax: 1750,
      singQ: 1.9,
      driveBase: 0.72,
      driveThr: 0.95,
      driveRpm: 0.28,
      lowFreqBase: 138,
      lowFreqSpan: 105,
      lowGain: 0.88,
      midFreqBase: 295,
      midFreqSpan: 540,
      midQ: 1.45,
      midGain: 0.86,
      highFreqBase: 820,
      highFreqSpan: 1400,
      highQ: 1.15,
      highGainBase: 0.18,
      highGainThr: 0.40,
      highGainRpm: 0.24,
      ffDelayMs: 3.25,
      ffGain: 0.44,
      pipeDelayMs: 4.5,
      pipeDampHz: 2450,
      pipeFb: 0.43,
      pipeWet: 0.42,
      raspFreqBase: 520,
      raspFreqSpan: 880,
      raspQ: 1.5,
      raspModMult: 1.0,
      raspIdle: 0.055,
      raspThr: 0.24,
      raspBark: 0.28,
      chopHz: 13.5,
      chopDepth: 0.12,
      pitchLope: 1.7,
      popSubStart: 170,
      popSubEnd: 42,
      popCrackMin: 740,
      popCrackSpan: 680,
      popRingHz: 260
    },
    v6_tt: {
      fireMult: 3.0,
      bankBRatio: 1.504,
      bankBGain: 0.36,
      subCleanGain: 0.76,
      subCutoff: 190,
      singRatio: 2.0,
      singStart: 0.44,
      singGain: 0.34,
      singFreqMin: 520,
      singFreqMax: 1650,
      singQ: 1.8,
      driveBase: 0.74,
      driveThr: 0.95,
      driveRpm: 0.28,
      lowFreqBase: 135,
      lowFreqSpan: 105,
      lowGain: 0.90,
      midFreqBase: 280,
      midFreqSpan: 510,
      midQ: 1.4,
      midGain: 0.84,
      highFreqBase: 760,
      highFreqSpan: 1300,
      highQ: 1.15,
      highGainBase: 0.16,
      highGainThr: 0.38,
      highGainRpm: 0.22,
      ffDelayMs: 3.45,
      ffGain: 0.42,
      pipeDelayMs: 4.8,
      pipeDampHz: 2250,
      pipeFb: 0.42,
      pipeWet: 0.40,
      raspFreqBase: 460,
      raspFreqSpan: 820,
      raspQ: 1.45,
      raspModMult: 1.0,
      raspIdle: 0.055,
      raspThr: 0.22,
      raspBark: 0.26,
      chopHz: 13.5,
      chopDepth: 0.13,
      pitchLope: 1.8,
      popSubStart: 168,
      popSubEnd: 40,
      popCrackMin: 680,
      popCrackSpan: 640,
      popRingHz: 245
    },
    v6_sc: {
      fireMult: 3.0,
      bankBRatio: 1.503,
      bankBGain: 0.38,
      subCleanGain: 0.72,
      subCutoff: 180,
      singRatio: 2.0,
      singStart: 0.40,
      singGain: 0.40,
      singFreqMin: 560,
      singFreqMax: 1850,
      singQ: 2.0,
      driveBase: 0.72,
      driveThr: 0.98,
      driveRpm: 0.30,
      lowFreqBase: 135,
      lowFreqSpan: 105,
      lowGain: 0.86,
      midFreqBase: 300,
      midFreqSpan: 540,
      midQ: 1.45,
      midGain: 0.86,
      highFreqBase: 820,
      highFreqSpan: 1450,
      highQ: 1.2,
      highGainBase: 0.20,
      highGainThr: 0.42,
      highGainRpm: 0.25,
      ffDelayMs: 3.20,
      ffGain: 0.45,
      pipeDelayMs: 4.5,
      pipeDampHz: 2450,
      pipeFb: 0.43,
      pipeWet: 0.43,
      raspFreqBase: 540,
      raspFreqSpan: 920,
      raspQ: 1.55,
      raspModMult: 1.0,
      raspIdle: 0.055,
      raspThr: 0.24,
      raspBark: 0.30,
      chopHz: 14.0,
      chopDepth: 0.12,
      pitchLope: 1.6,
      popSubStart: 170,
      popSubEnd: 42,
      popCrackMin: 740,
      popCrackSpan: 680,
      popRingHz: 265
    },
    boxer4_na: {
      fireMult: 1.5,
      bankBRatio: 1.335,
      bankBGain: 0.42,
      subCleanGain: 0.94,
      subCutoff: 215,
      singRatio: 2.0,
      singStart: 0.46,
      singGain: 0.28,
      singFreqMin: 340,
      singFreqMax: 920,
      singQ: 1.5,
      driveBase: 0.78,
      driveThr: 0.86,
      driveRpm: 0.25,
      lowFreqBase: 140,
      lowFreqSpan: 100,
      lowGain: 1.18,
      midFreqBase: 245,
      midFreqSpan: 420,
      midQ: 1.4,
      midGain: 0.92,
      highFreqBase: 620,
      highFreqSpan: 920,
      highQ: 1.1,
      highGainBase: 0.14,
      highGainThr: 0.30,
      highGainRpm: 0.16,
      ffDelayMs: 3.95,
      ffGain: 0.44,
      pipeDelayMs: 5.3,
      pipeDampHz: 1550,
      pipeFb: 0.41,
      pipeWet: 0.42,
      raspFreqBase: 320,
      raspFreqSpan: 560,
      raspQ: 1.35,
      raspModMult: 0.5,
      raspIdle: 0.065,
      raspThr: 0.24,
      raspBark: 0.28,
      chopHz: 11.2,
      chopDepth: 0.24,
      pitchLope: 2.5,
      popSubStart: 160,
      popSubEnd: 38,
      popCrackMin: 580,
      popCrackSpan: 540,
      popRingHz: 215
    },
    boxer4_t: {
      fireMult: 1.5,
      bankBRatio: 1.335,
      bankBGain: 0.42,
      subCleanGain: 0.98,
      subCutoff: 215,
      singRatio: 2.0,
      singStart: 0.46,
      singGain: 0.26,
      singFreqMin: 330,
      singFreqMax: 880,
      singQ: 1.5,
      driveBase: 0.80,
      driveThr: 0.88,
      driveRpm: 0.25,
      lowFreqBase: 138,
      lowFreqSpan: 98,
      lowGain: 1.22,
      midFreqBase: 240,
      midFreqSpan: 400,
      midQ: 1.4,
      midGain: 0.94,
      highFreqBase: 600,
      highFreqSpan: 860,
      highQ: 1.1,
      highGainBase: 0.13,
      highGainThr: 0.28,
      highGainRpm: 0.15,
      ffDelayMs: 4.0,
      ffGain: 0.45,
      pipeDelayMs: 5.35,
      pipeDampHz: 1500,
      pipeFb: 0.42,
      pipeWet: 0.43,
      raspFreqBase: 310,
      raspFreqSpan: 540,
      raspQ: 1.35,
      raspModMult: 0.5,
      raspIdle: 0.07,
      raspThr: 0.25,
      raspBark: 0.28,
      chopHz: 11.0,
      chopDepth: 0.24,
      pitchLope: 2.5,
      popSubStart: 155,
      popSubEnd: 38,
      popCrackMin: 560,
      popCrackSpan: 520,
      popRingHz: 210
    },
    i4_vtec: {
      fireMult: 2.0,
      bankBRatio: 1.502,
      bankBGain: 0.38,
      subCleanGain: 0.64,
      subCutoff: 170,
      singRatio: 2.5,
      singStart: 0.56,
      singGain: 0.50,
      singFreqMin: 640,
      singFreqMax: 2250,
      singQ: 2.1,
      driveBase: 0.68,
      driveThr: 0.98,
      driveRpm: 0.32,
      lowFreqBase: 138,
      lowFreqSpan: 105,
      lowGain: 0.82,
      midFreqBase: 300,
      midFreqSpan: 560,
      midQ: 1.45,
      midGain: 0.84,
      highFreqBase: 860,
      highFreqSpan: 1580,
      highQ: 1.2,
      highGainBase: 0.20,
      highGainThr: 0.46,
      highGainRpm: 0.28,
      ffDelayMs: 3.15,
      ffGain: 0.44,
      pipeDelayMs: 4.4,
      pipeDampHz: 2500,
      pipeFb: 0.43,
      pipeWet: 0.42,
      raspFreqBase: 560,
      raspFreqSpan: 1020,
      raspQ: 1.6,
      raspModMult: 1.0,
      raspIdle: 0.05,
      raspThr: 0.24,
      raspBark: 0.34,
      chopHz: 14.5,
      chopDepth: 0.11,
      pitchLope: 1.5,
      popSubStart: 175,
      popSubEnd: 46,
      popCrackMin: 820,
      popCrackSpan: 720,
      popRingHz: 280
    },
    i4_na: {
      fireMult: 2.0,
      bankBRatio: 1.502,
      bankBGain: 0.35,
      subCleanGain: 0.68,
      subCutoff: 175,
      singRatio: 2.0,
      singStart: 0.48,
      singGain: 0.30,
      singFreqMin: 520,
      singFreqMax: 1550,
      singQ: 1.8,
      driveBase: 0.68,
      driveThr: 0.92,
      driveRpm: 0.26,
      lowFreqBase: 135,
      lowFreqSpan: 100,
      lowGain: 0.84,
      midFreqBase: 280,
      midFreqSpan: 500,
      midQ: 1.4,
      midGain: 0.82,
      highFreqBase: 760,
      highFreqSpan: 1250,
      highQ: 1.15,
      highGainBase: 0.17,
      highGainThr: 0.36,
      highGainRpm: 0.22,
      ffDelayMs: 3.35,
      ffGain: 0.39,
      pipeDelayMs: 4.6,
      pipeDampHz: 2250,
      pipeFb: 0.40,
      pipeWet: 0.37,
      raspFreqBase: 480,
      raspFreqSpan: 820,
      raspQ: 1.45,
      raspModMult: 1.0,
      raspIdle: 0.05,
      raspThr: 0.22,
      raspBark: 0.26,
      chopHz: 14.0,
      chopDepth: 0.12,
      pitchLope: 1.6,
      popSubStart: 165,
      popSubEnd: 42,
      popCrackMin: 720,
      popCrackSpan: 640,
      popRingHz: 245
    }
  };

  // Multi-band real engine sample blending per vehicle family
  const ENGINE_SAMPLE_PROFILES = {
    v8_sc: { lowW: 0.92, midSportW: 0.22, midMuscleW: 0.78, steadyW: 0.42, choppyIdleW: 0.92, highW: 0.14, pitchBase: 0.56, pitchSpan: 0.62, lpIdle: 780, lpRedline: 2250, realLevel: 0.78, barkGain: 0.28 },
    v8_na: { lowW: 0.88, midSportW: 0.26, midMuscleW: 0.74, steadyW: 0.46, choppyIdleW: 0.88, highW: 0.18, pitchBase: 0.58, pitchSpan: 0.64, lpIdle: 820, lpRedline: 2400, realLevel: 0.76, barkGain: 0.27 },
    v10_na: { lowW: 0.34, midSportW: 0.56, midMuscleW: 0.30, steadyW: 0.62, choppyIdleW: 0.45, highW: 0.96, pitchBase: 0.78, pitchSpan: 0.78, lpIdle: 1300, lpRedline: 4400, realLevel: 0.72, barkGain: 0.22 },
    flat6_na: { lowW: 0.42, midSportW: 0.60, midMuscleW: 0.36, steadyW: 0.64, choppyIdleW: 0.52, highW: 0.88, pitchBase: 0.74, pitchSpan: 0.72, lpIdle: 1180, lpRedline: 3950, realLevel: 0.70, barkGain: 0.20 },
    rotary_t: { lowW: 0.36, midSportW: 0.55, midMuscleW: 0.28, steadyW: 0.54, choppyIdleW: 0.78, highW: 0.94, pitchBase: 0.86, pitchSpan: 0.80, lpIdle: 1350, lpRedline: 4500, realLevel: 0.72, barkGain: 0.24 },
    i6_tt: { lowW: 0.52, midSportW: 0.58, midMuscleW: 0.44, steadyW: 0.68, choppyIdleW: 0.52, highW: 0.64, pitchBase: 0.68, pitchSpan: 0.66, lpIdle: 980, lpRedline: 3350, realLevel: 0.68, barkGain: 0.18 },
    v6_tt: { lowW: 0.58, midSportW: 0.56, midMuscleW: 0.52, steadyW: 0.66, choppyIdleW: 0.58, highW: 0.58, pitchBase: 0.66, pitchSpan: 0.66, lpIdle: 950, lpRedline: 3150, realLevel: 0.68, barkGain: 0.19 },
    v6_sc: { lowW: 0.54, midSportW: 0.58, midMuscleW: 0.48, steadyW: 0.64, choppyIdleW: 0.62, highW: 0.62, pitchBase: 0.68, pitchSpan: 0.68, lpIdle: 980, lpRedline: 3300, realLevel: 0.68, barkGain: 0.19 },
    i4_vtec: { lowW: 0.36, midSportW: 0.60, midMuscleW: 0.24, steadyW: 0.66, choppyIdleW: 0.34, highW: 0.82, pitchBase: 0.72, pitchSpan: 0.76, lpIdle: 1120, lpRedline: 4100, realLevel: 0.66, barkGain: 0.18 },
    i4_na: { lowW: 0.42, midSportW: 0.56, midMuscleW: 0.28, steadyW: 0.70, choppyIdleW: 0.24, highW: 0.54, pitchBase: 0.66, pitchSpan: 0.64, lpIdle: 980, lpRedline: 3200, realLevel: 0.60, barkGain: 0.15 },
    boxer4_t: { lowW: 0.70, midSportW: 0.52, midMuscleW: 0.62, steadyW: 0.58, choppyIdleW: 0.84, highW: 0.36, pitchBase: 0.62, pitchSpan: 0.62, lpIdle: 880, lpRedline: 2800, realLevel: 0.66, barkGain: 0.20 },
    boxer4_na: { lowW: 0.62, midSportW: 0.56, midMuscleW: 0.52, steadyW: 0.62, choppyIdleW: 0.72, highW: 0.42, pitchBase: 0.64, pitchSpan: 0.64, lpIdle: 920, lpRedline: 2950, realLevel: 0.62, barkGain: 0.16 }
  };

  // Distinct real-sample exhaust popcorn / overrun bang flavors per vehicle character ("펑펑펑" vs "퍽퍽퍽")
  const POPCORN_FLAVORS = {
    n_machinegun: { pool: 'peok', layerPool: 'peong', rateMin: 0.96, rateMax: 1.18, hpHz: 85, lowHz: 115, lowDb: 3.0, peakHz: 1350, peakQ: 1.1, peakDb: 3.5, lpHz: 4800, thumpHz: 210, thumpMs: 0.032, thumpW: 0.36, snapHz: 2100, snapW: 0.26, gainMult: 1.30, doubleChance: 0.30, gapMs: [55, 82] },
    rotary_gunshot: { pool: 'peong', layerPool: 'peok', rateMin: 0.84, rateMax: 1.02, hpHz: 55, lowHz: 95, lowDb: 6.5, peakHz: 1050, peakQ: 1.3, peakDb: 4.0, lpHz: 4200, thumpHz: 165, thumpMs: 0.044, thumpW: 0.58, snapHz: 1750, snapW: 0.24, gainMult: 1.44, doubleChance: 0.24, gapMs: [68, 105] },
    v8_thunder: { pool: 'peong', layerPool: null, rateMin: 0.72, rateMax: 0.88, hpHz: 45, lowHz: 92, lowDb: 8.0, peakHz: 540, peakQ: 1.0, peakDb: 3.0, lpHz: 2500, thumpHz: 140, thumpMs: 0.048, thumpW: 0.68, snapHz: 1100, snapW: 0.10, gainMult: 1.40, doubleChance: 0.26, gapMs: [65, 98] },
    rally_antilag: { pool: 'peok', layerPool: 'peong', rateMin: 0.92, rateMax: 1.14, hpHz: 75, lowHz: 105, lowDb: 4.5, peakHz: 1200, peakQ: 1.2, peakDb: 4.0, lpHz: 4100, thumpHz: 190, thumpMs: 0.036, thumpW: 0.46, snapHz: 1850, snapW: 0.28, gainMult: 1.28, doubleChance: 0.32, gapMs: [54, 80] },
    turbo_crackle: { pool: 'peong', layerPool: 'peok', rateMin: 0.88, rateMax: 1.08, hpHz: 65, lowHz: 100, lowDb: 4.5, peakHz: 980, peakQ: 1.1, peakDb: 3.2, lpHz: 3700, thumpHz: 175, thumpMs: 0.038, thumpW: 0.44, snapHz: 1650, snapW: 0.18, gainMult: 1.22, doubleChance: 0.22, gapMs: [62, 92] },
    exotic_bark: { pool: 'peok', layerPool: null, rateMin: 1.12, rateMax: 1.34, hpHz: 110, lowHz: 130, lowDb: 1.5, peakHz: 1850, peakQ: 1.2, peakDb: 4.2, lpHz: 5200, thumpHz: 240, thumpMs: 0.026, thumpW: 0.28, snapHz: 2400, snapW: 0.30, gainMult: 1.20, doubleChance: 0.24, gapMs: [52, 76] },
    sc_burble: { pool: 'peong', layerPool: 'blip', rateMin: 0.82, rateMax: 0.98, hpHz: 55, lowHz: 95, lowDb: 5.5, peakHz: 780, peakQ: 1.1, peakDb: 3.0, lpHz: 3100, thumpHz: 155, thumpMs: 0.042, thumpW: 0.50, snapHz: 1350, snapW: 0.14, gainMult: 1.20, doubleChance: 0.18, gapMs: [68, 98] },
    na_light: { pool: 'blip', layerPool: null, rateMin: 1.00, rateMax: 1.20, hpHz: 95, lowHz: 115, lowDb: 1.5, peakHz: 1250, peakQ: 1.0, peakDb: 2.5, lpHz: 3800, thumpHz: 215, thumpMs: 0.026, thumpW: 0.24, snapHz: 1900, snapW: 0.16, gainMult: 0.98, doubleChance: 0.12, gapMs: [68, 95] }
  };

  function extractPopTransients(ctx, audioBuf, minGapSec, sliceDurSec, maxCount, opts) {
    if (!ctx || !audioBuf || audioBuf.length < 2048) return [];
    const sr = audioBuf.sampleRate;
    const n = audioBuf.length;
    const numCh = audioBuf.numberOfChannels;
    const mono = new Float32Array(n);
    for (let c = 0; c < numCh; c++) {
      const chData = audioBuf.getChannelData(c);
      for (let i = 0; i < n; i++) mono[i] += chData[i] / numCh;
    }

    const strictCrest = !!(opts && opts.strictCrest);
    const expDecay = (opts && typeof opts.expDecay === 'number') ? opts.expDecay : 2.1;
    const hop = Math.max(1, Math.floor(sr * 0.002));
    const attackWin = Math.max(16, Math.floor(sr * 0.005));
    const preWin = Math.max(48, Math.floor(sr * 0.028));
    const postWin = Math.max(64, Math.floor(sr * 0.055));
    const endGuard = Math.max(attackWin + postWin, Math.floor(sr * 0.03));
    const candidates = [];

    for (let idx = preWin; idx + endGuard < n; idx += hop) {
      let aSum = 0;
      for (let j = 0; j < attackWin; j++) {
        const v = mono[idx + j];
        aSum += v * v;
      }
      const attackRms = Math.sqrt(aSum / attackWin);
      if (attackRms < 0.045) continue;

      let pSum = 0;
      for (let j = idx - preWin; j < idx; j++) {
        const v = mono[j];
        pSum += v * v;
      }
      const preRms = Math.sqrt(pSum / preWin);

      let postSum = 0;
      for (let j = idx + attackWin; j < idx + attackWin + postWin; j++) {
        const v = mono[j];
        postSum += v * v;
      }
      const postRms = Math.sqrt(postSum / postWin);

      const crestRatio = attackRms / (preRms + 0.006);
      if (strictCrest) {
        if (crestRatio < 2.0 || postRms > attackRms * 0.78) continue;
        candidates.push({ idx, score: crestRatio * attackRms });
      } else {
        if (crestRatio < 1.25) continue;
        candidates.push({ idx, score: attackRms * Math.min(4.0, crestRatio) });
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    const minGapSamples = Math.floor(sr * (minGapSec || 0.095));
    const chosen = [];
    for (let i = 0; i < candidates.length && chosen.length < (maxCount || 8); i++) {
      const cIdx = candidates[i].idx;
      let tooClose = false;
      for (let k = 0; k < chosen.length; k++) {
        if (Math.abs(cIdx - chosen[k]) < minGapSamples) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) chosen.push(cIdx);
    }

    if (chosen.length === 0 && !strictCrest) {
      let bestIdx = preWin;
      let bestAbs = 0;
      for (let i = preWin; i < n - endGuard; i++) {
        const a = Math.abs(mono[i]);
        if (a > bestAbs) {
          bestAbs = a;
          bestIdx = i;
        }
      }
      chosen.push(bestIdx);
    }

    const sliceSamples = Math.max(256, Math.floor(sr * (sliceDurSec || 0.09)));
    const preSamples = Math.floor(sr * 0.003);
    const fadeIn = Math.max(6, Math.floor(sr * 0.0015));
    const holdEnd = Math.max(fadeIn + 1, Math.floor(sliceSamples * 0.35));
    const decayLen = Math.max(16, sliceSamples - holdEnd);
    const out = [];

    for (let k = 0; k < chosen.length; k++) {
      const start = Math.max(0, Math.min(n - sliceSamples, chosen[k] - preSamples));
      const buf = ctx.createBuffer(1, sliceSamples, sr);
      const dst = buf.getChannelData(0);
      let peak = 0;
      for (let i = 0; i < sliceSamples && start + i < n; i++) {
        const a = Math.abs(mono[start + i]);
        if (a > peak) peak = a;
      }
      const norm = peak > 0.005 ? 0.94 / peak : 1.0;
      for (let i = 0; i < sliceSamples && start + i < n; i++) {
        let env = 1.0;
        if (i < fadeIn) {
          env = i / fadeIn;
        } else if (i > holdEnd) {
          const u = (i - holdEnd) / decayLen;
          env = Math.pow(Math.max(0, 1 - u), expDecay);
        }
        dst[i] = mono[start + i] * norm * env;
      }
      out.push(buf);
    }
    return out;
  }

  function createSingWave(ctx) {
    const imag = new Float32Array([0, 1.0, 0.46, 0.22, 0.10, 0.05]);
    const real = new Float32Array(imag.length);
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  function createCombustionWave(ctx, soundType) {
    const harmonics = 18;
    const real = new Float32Array(harmonics);
    const imag = new Float32Array(harmonics);
    const weights = HARMONIC_WEIGHTS[soundType] || HARMONIC_WEIGHTS.v6_tt;
    const isWarmV8 = soundType === 'v8_na' || soundType === 'v8_sc';
    for (let k = 1; k < harmonics; k++) {
      imag[k] =
        weights[k] !== undefined
          ? weights[k]
          : isWarmV8
            ? 0
            : 0.06 / Math.pow(k - 8, 1.15);
    }
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  const VOLUME_STORAGE_KEY = 'apex_circuit_volume_v1';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.volume = 0.48;
      try {
        const saved = localStorage.getItem(VOLUME_STORAGE_KEY);
        if (saved !== null) {
          const parsed = Number(saved);
          if (isFinite(parsed)) {
            this.volume = Math.max(0, Math.min(1, parsed));
          }
        }
      } catch (e) {}
      this.initialized = false;
      this.masterGain = null;
      this.comp = null;
      this.noiseBuf = null;
      this.whiteNoiseBuf = null;
      this.popCurve = null;
      this.soundType = 'v6_tt';
      this.popcornStyle = 'turbo_crackle';
      this.popPools = { peok: [], peong: [], blip: [] };
      this.popSamplesReady = false;
      this.popLastIdx = { peok: -1, peong: -1, blip: -1 };
      this.waves = {};
      this.singWave = null;
      this.prevAudioThrottle = 0;
      this.barkEnv = 0;
      this.skidSamplesReady = false;
      this.skidSamplesLoading = false;
      this.skidSustainSrc = null;
      this.skidChirpSrc = null;
      this.prevSlideAmt = 0;
      this.skidBiteEnv = 0;
      this.engSamplesReady = false;
      this.engSamplesLoading = false;
      this.dirtSampleReady = false;
      this.engRealSources = null;
      this.engRevBarkBuf = null;
      this.engBlipBuf = null;
      this.revBarkCooldown = 0;
      this.dirtSrc = null;
      this.offLoadSamplesReady = false;
      this.offLoadSources = null;
      this.engLiftWhooshBuf = null;
      this.liftWhooshCooldown = 0;
      this.engineTelemetry = {
        soundType: 'v6_tt',
        fireHz: 0,
        lowGain: 0.85,
        highFreq: 920,
        highGain: 0.24,
        pipeDelayMs: 4.8,
        subCleanGain: 0.76,
        singGain: 0.0,
        raspGain: 0.055,
        chopDepth: 0.13,
        samplesReady: false,
        realVol: 0,
        realRate: 1.0,
        offLoadReady: false,
        offLoadVol: 0,
        realLpHz: 1800,
        popSamplesReady: false,
        popPoolCounts: { peok: 0, peong: 0, blip: 0 },
        popStyle: 'turbo_crackle',
        popCount: 0,
        lastPopAmp: 0
      };
      this.tireTelemetry = {
        slideAmt: 0,
        speedGate: 0,
        scrubVol: 0,
        squealVol: 0,
        toneVol: 0,
        sizzleVol: 0,
        gravelVol: 0,
        toneHz: 0,
        chatterDepth: 0,
        tireBusGain: 1.32,
        samplesReady: false,
        sustainVol: 0,
        chirpVol: 0,
        sampleRate: 1.0,
        dirtSampleReady: false,
        dirtVol: 0,
        surface: 'asphalt',
        weightNorm: 0.5,
        compound: 1
      };
      if (ApexGP.Audio) {
        ApexGP.Audio._lastInstance = this;
      }
    }

    unlock() {
      if (this.initialized) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        const ctx = new AudioCtx();
        this.ctx = ctx;

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -9;
        comp.knee.value = 8;
        comp.ratio.value = 4.5;
        this.comp = comp;

        this.masterGain = ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
        comp.connect(this.masterGain);
        this.masterGain.connect(ctx.destination);

        // Prebuild combustion waveforms for every engine layout
        Object.keys(HARMONIC_WEIGHTS).forEach((key) => {
          this.waves[key] = createCombustionWave(ctx, key);
        });
        this.singWave = createSingWave(ctx);

        this.popCurve = makeExhaustDistortionCurve(4.2);
        this.noiseBuf = createNoiseBuffer(ctx, 2.5);
        this.whiteNoiseBuf = createWhiteNoiseBuffer(ctx, 2.5);

        // Engine sum -> dynamic pre-drive -> asymmetric exhaust shaper -> DC blocker -> resonant formants + waveguide pipe
        const engSum = ctx.createGain();
        engSum.gain.value = 0.72;

        this.driveGain = ctx.createGain();
        this.driveGain.gain.value = 1.0;

        const shaper = ctx.createWaveShaper();
        shaper.curve = makeAsymmetricExhaustCurve(2.35, 0.22);
        shaper.oversample = '2x';

        const dcBlock = ctx.createBiquadFilter();
        dcBlock.type = 'highpass';
        dcBlock.frequency.value = 28;
        dcBlock.Q.value = 0.707;

        engSum.connect(this.driveGain);
        this.driveGain.connect(shaper);
        shaper.connect(dcBlock);

        this.engGain = ctx.createGain();
        this.engGain.gain.value = 0.0001;
        this.engGain.connect(comp);

        // Idle Chop AM Gate (rotary brap-brap & V8 cam lope)
        this.chopVca = ctx.createGain();
        this.chopVca.gain.value = 1.0;
        this.chopVca.connect(this.engGain);

        this.chopLfo = ctx.createOscillator();
        this.chopLfo.type = 'triangle';
        this.chopLfo.frequency.value = 11.0;
        this.chopLfoDepth = ctx.createGain();
        this.chopLfoDepth.gain.value = 0.0;
        this.chopLfo.connect(this.chopLfoDepth);
        this.chopLfoDepth.connect(this.chopVca.gain);

        // Dual-Stage Exhaust Pipe Waveguide Resonator
        this.pipeIn = ctx.createGain();
        this.pipeIn.gain.value = 0.85;

        const shaperPipeSend = ctx.createGain();
        shaperPipeSend.gain.value = 0.55;
        dcBlock.connect(shaperPipeSend);
        shaperPipeSend.connect(this.pipeIn);

        // 1. Sample-accurate feed-forward tube comb
        this.ffPipeDelay = ctx.createDelay(0.05);
        this.ffPipeDelay.delayTime.value = 0.0032;
        this.ffPipeDamp = ctx.createBiquadFilter();
        this.ffPipeDamp.type = 'lowpass';
        this.ffPipeDamp.frequency.value = 2400;
        this.ffPipeGain = ctx.createGain();
        this.ffPipeGain.gain.value = 0.42;
        this.pipeIn.connect(this.ffPipeDelay);
        this.ffPipeDelay.connect(this.ffPipeDamp);
        this.ffPipeDamp.connect(this.ffPipeGain);
        this.ffPipeGain.connect(this.chopVca);

        // 2. Feedback waveguide resonator (delayTime >= 3.4ms for cycle safety)
        this.pipeDelay = ctx.createDelay(0.05);
        this.pipeDelay.delayTime.value = 0.0044;
        this.pipeDamp = ctx.createBiquadFilter();
        this.pipeDamp.type = 'lowpass';
        this.pipeDamp.frequency.value = 2400;
        this.pipeFeedback = ctx.createGain();
        this.pipeFeedback.gain.value = 0.44;
        this.pipeWetGain = ctx.createGain();
        this.pipeWetGain.gain.value = 0.42;
        this.pipeIn.connect(this.pipeDelay);
        this.pipeDelay.connect(this.pipeDamp);
        this.pipeDamp.connect(this.pipeFeedback);
        this.pipeFeedback.connect(this.pipeDelay);
        this.pipeDelay.connect(this.pipeWetGain);
        this.pipeWetGain.connect(this.chopVca);

        // 3. Short tarmac / tailpipe reflection bounce
        this.tailDelay = ctx.createDelay(0.05);
        this.tailDelay.delayTime.value = 0.0092;
        this.tailFilter = ctx.createBiquadFilter();
        this.tailFilter.type = 'lowpass';
        this.tailFilter.frequency.value = 1300;
        this.tailGain = ctx.createGain();
        this.tailGain.gain.value = 0.20;
        this.pipeIn.connect(this.tailDelay);
        this.tailDelay.connect(this.tailFilter);
        this.tailFilter.connect(this.tailGain);
        this.tailGain.connect(this.chopVca);

        // Formant 1: Sub / Exhaust chest boom
        this.lowFormant = ctx.createBiquadFilter();
        this.lowFormant.type = 'lowpass';
        this.lowFormant.frequency.value = 165;
        this.lowFormant.Q.value = 1.3;
        this.lowFormantGain = ctx.createGain();
        this.lowFormantGain.gain.value = 0.85;
        dcBlock.connect(this.lowFormant);
        this.lowFormant.connect(this.lowFormantGain);
        this.lowFormantGain.connect(this.chopVca);

        // Formant 2: Mid exhaust resonance growl
        this.midFormant = ctx.createBiquadFilter();
        this.midFormant.type = 'bandpass';
        this.midFormant.frequency.value = 390;
        this.midFormant.Q.value = 1.45;
        this.midFormantGain = ctx.createGain();
        this.midFormantGain.gain.value = 0.82;
        dcBlock.connect(this.midFormant);
        this.midFormant.connect(this.midFormantGain);
        this.midFormantGain.connect(this.chopVca);

        // Formant 3: Upper metallic exhaust bark
        this.highFormant = ctx.createBiquadFilter();
        this.highFormant.type = 'bandpass';
        this.highFormant.frequency.value = 1200;
        this.highFormant.Q.value = 1.15;
        this.highFormantGain = ctx.createGain();
        this.highFormantGain.gain.value = 0.42;
        dcBlock.connect(this.highFormant);
        this.highFormant.connect(this.highFormantGain);
        this.highFormantGain.connect(this.chopVca);

        // Engine Oscillators
        this.oscSub = ctx.createOscillator();
        this.oscSub.type = 'sine';
        this.oscSub.frequency.value = 34;

        // Clean Sub-Bass Chest Bus (bypasses waveshaper for pure warm punch)
        this.subCleanFilter = ctx.createBiquadFilter();
        this.subCleanFilter.type = 'lowpass';
        this.subCleanFilter.frequency.value = 185;
        this.subCleanFilter.Q.value = 1.25;
        this.subCleanGain = ctx.createGain();
        this.subCleanGain.gain.value = 0.72;
        this.oscSub.connect(this.subCleanFilter);
        this.subCleanFilter.connect(this.subCleanGain);
        this.subCleanGain.connect(this.chopVca);

        this.oscBankA = ctx.createOscillator();
        this.oscBankA.setPeriodicWave(this.waves[this.soundType] || this.waves.v6_tt);
        this.oscBankA.frequency.value = 68;

        this.oscBankB = ctx.createOscillator();
        this.oscBankB.setPeriodicWave(this.waves[this.soundType] || this.waves.v6_tt);
        this.oscBankB.frequency.value = 102;

        // 4th Singing Brass / Trumpet Harmonic Oscillator
        this.oscSing = ctx.createOscillator();
        this.oscSing.setPeriodicWave(this.singWave);
        this.oscSing.frequency.value = 136;
        this.singFilter = ctx.createBiquadFilter();
        this.singFilter.type = 'bandpass';
        this.singFilter.frequency.value = 920;
        this.singFilter.Q.value = 2.0;
        this.singGain = ctx.createGain();
        this.singGain.gain.value = 0.0;
        const singPipeSend = ctx.createGain();
        singPipeSend.gain.value = 0.70;
        const singDirectSend = ctx.createGain();
        singDirectSend.gain.value = 0.85;
        this.oscSing.connect(this.singFilter);
        this.singFilter.connect(this.singGain);
        this.singGain.connect(singPipeSend);
        this.singGain.connect(singDirectSend);
        singPipeSend.connect(this.pipeIn);
        singDirectSend.connect(this.chopVca);

        // Firing-Rate AM Combustion Rasp
        this.raspSrc = ctx.createBufferSource();
        this.raspSrc.buffer = this.whiteNoiseBuf;
        this.raspSrc.loop = true;
        this.raspFilter = ctx.createBiquadFilter();
        this.raspFilter.type = 'bandpass';
        this.raspFilter.frequency.value = 560;
        this.raspFilter.Q.value = 1.5;
        this.raspVca = ctx.createGain();
        this.raspVca.gain.value = 0.52;
        this.raspModOsc = ctx.createOscillator();
        this.raspModOsc.type = 'sawtooth';
        this.raspModOsc.frequency.value = 60;
        this.raspModDepth = ctx.createGain();
        this.raspModDepth.gain.value = 0.42;
        this.raspOutGain = ctx.createGain();
        this.raspOutGain.gain.value = 0.0;
        const raspPipeSend = ctx.createGain();
        raspPipeSend.gain.value = 0.65;
        const raspDirectSend = ctx.createGain();
        raspDirectSend.gain.value = 0.65;

        this.raspSrc.connect(this.raspFilter);
        this.raspFilter.connect(this.raspVca);
        this.raspModOsc.connect(this.raspModDepth);
        this.raspModDepth.connect(this.raspVca.gain);
        this.raspVca.connect(this.raspOutGain);
        this.raspOutGain.connect(raspPipeSend);
        this.raspOutGain.connect(raspDirectSend);
        raspPipeSend.connect(this.pipeIn);
        raspDirectSend.connect(this.chopVca);

        const gSub = ctx.createGain();
        gSub.gain.value = 0.36;
        const gA = ctx.createGain();
        gA.gain.value = 0.64;
        this.gB = ctx.createGain();
        this.gB.gain.value = 0.38;

        this.oscSub.connect(gSub);
        this.oscBankA.connect(gA);
        this.oscBankB.connect(this.gB);
        gSub.connect(engSum);
        gA.connect(engSum);
        this.gB.connect(engSum);

        // Idle & decel burble roughness LFO
        this.idleLfo = ctx.createOscillator();
        this.idleLfo.type = 'sine';
        this.idleLfo.frequency.value = 16;
        this.idleLfoGain = ctx.createGain();
        this.idleLfoGain.gain.value = 1.5;
        this.idleLfo.connect(this.idleLfoGain);
        this.idleLfoGain.connect(this.oscBankA.frequency);

        this.oscSub.start();
        this.oscBankA.start();
        this.oscBankB.start();
        this.oscSing.start();
        this.idleLfo.start();
        this.raspSrc.start();
        this.raspModOsc.start();
        this.chopLfo.start();

        // NA ITB Intake Snarl / Airflow Roar
        this.intakeSrc = ctx.createBufferSource();
        this.intakeSrc.buffer = this.noiseBuf;
        this.intakeSrc.loop = true;
        this.intakeFilter = ctx.createBiquadFilter();
        this.intakeFilter.type = 'bandpass';
        this.intakeFilter.frequency.value = 680;
        this.intakeFilter.Q.value = 1.2;
        this.intakeGain = ctx.createGain();
        this.intakeGain.gain.value = 0.0;
        this.intakeSrc.connect(this.intakeFilter);
        this.intakeFilter.connect(this.intakeGain);
        this.intakeGain.connect(comp);
        this.intakeSrc.start();

        // Supercharger Blower Whine (dual high-Q harmonics)
        this.scOscA = ctx.createOscillator();
        this.scOscA.type = 'sine';
        this.scOscA.frequency.value = 1100;
        this.scOscB = ctx.createOscillator();
        this.scOscB.type = 'triangle';
        this.scOscB.frequency.value = 1650;
        const scMixA = ctx.createGain();
        scMixA.gain.value = 0.72;
        const scMixB = ctx.createGain();
        scMixB.gain.value = 0.28;
        this.scFilter = ctx.createBiquadFilter();
        this.scFilter.type = 'bandpass';
        this.scFilter.frequency.value = 1900;
        this.scFilter.Q.value = 2.4;
        this.scGain = ctx.createGain();
        this.scGain.gain.value = 0.0;
        this.scOscA.connect(scMixA);
        this.scOscB.connect(scMixB);
        scMixA.connect(this.scFilter);
        scMixB.connect(this.scFilter);
        this.scFilter.connect(this.scGain);
        this.scGain.connect(comp);
        this.scOscA.start();
        this.scOscB.start();

        // Turbo Spool Whistle
        this.turboOsc = ctx.createOscillator();
        this.turboOsc.type = 'sine';
        this.turboOsc.frequency.value = 1900;
        this.turboGain = ctx.createGain();
        this.turboGain.gain.value = 0.0;
        this.turboOsc.connect(this.turboGain);
        this.turboGain.connect(comp);
        this.turboOsc.start();

        // Turbo Flutter / BOV ("stututu" chopped burst)
        this.bovSrc = ctx.createBufferSource();
        this.bovSrc.buffer = this.noiseBuf;
        this.bovSrc.loop = true;
        this.bovFilter = ctx.createBiquadFilter();
        this.bovFilter.type = 'bandpass';
        this.bovFilter.frequency.value = 2500;
        this.bovFilter.Q.value = 3.2;
        this.bovGain = ctx.createGain();
        this.bovGain.gain.value = 0.0;
        this.bovSrc.connect(this.bovFilter);
        this.bovFilter.connect(this.bovGain);
        this.bovGain.connect(comp);
        this.bovSrc.start();

        // Studio-Polished Tire & Surface Bus: real skid recordings + contact scrub + de-harsher EQ + soft-knee comp
        this.tireBus = ctx.createGain();
        this.tireBus.gain.value = 1.32;
        this.tireDeEss = ctx.createBiquadFilter();
        this.tireDeEss.type = 'peaking';
        this.tireDeEss.frequency.value = 3100;
        this.tireDeEss.Q.value = 1.2;
        this.tireDeEss.gain.value = -5.5;
        this.tireWarmLp = ctx.createBiquadFilter();
        this.tireWarmLp.type = 'lowpass';
        this.tireWarmLp.frequency.value = 3400;
        this.tireWarmLp.Q.value = 0.65;
        this.tireSoftComp = ctx.createDynamicsCompressor();
        this.tireSoftComp.threshold.value = -11.5;
        this.tireSoftComp.knee.value = 14;
        this.tireSoftComp.ratio.value = 3.5;
        this.tireSoftComp.attack.value = 0.006;
        this.tireSoftComp.release.value = 0.12;
        this.tireBus.connect(this.tireDeEss);
        this.tireDeEss.connect(this.tireWarmLp);
        this.tireWarmLp.connect(this.tireSoftComp);
        this.tireSoftComp.connect(comp);

        // Multi-Band Real Engine Sample Bus (smooth LP + de-harsh EQ + soft comp)
        this.engRealBus = ctx.createGain();
        this.engRealBus.gain.value = 1.0;
        this.engRealLp = ctx.createBiquadFilter();
        this.engRealLp.type = 'lowpass';
        this.engRealLp.frequency.value = 1800;
        this.engRealLp.Q.value = 0.75;
        this.engRealDeHarsh = ctx.createBiquadFilter();
        this.engRealDeHarsh.type = 'peaking';
        this.engRealDeHarsh.frequency.value = 3400;
        this.engRealDeHarsh.Q.value = 1.1;
        this.engRealDeHarsh.gain.value = -3.5;
        this.engRealComp = ctx.createDynamicsCompressor();
        this.engRealComp.threshold.value = -12;
        this.engRealComp.knee.value = 12;
        this.engRealComp.ratio.value = 3.2;
        this.engRealComp.attack.value = 0.008;
        this.engRealComp.release.value = 0.10;
        this.engRealGain = ctx.createGain();
        this.engRealGain.gain.value = 0.0;

        this.engRealBus.connect(this.engRealLp);
        this.engRealLp.connect(this.engRealDeHarsh);
        this.engRealDeHarsh.connect(this.engRealComp);
        this.engRealComp.connect(this.engRealGain);
        this.engRealGain.connect(comp);

        this.engLowGain = ctx.createGain();
        this.engLowGain.gain.value = 0.0;
        this.engMidSportGain = ctx.createGain();
        this.engMidSportGain.gain.value = 0.0;
        this.engMidMuscleGain = ctx.createGain();
        this.engMidMuscleGain.gain.value = 0.0;
        this.engSteadyGain = ctx.createGain();
        this.engSteadyGain.gain.value = 0.0;
        this.engHighGain = ctx.createGain();
        this.engHighGain.gain.value = 0.0;
        this.engLowGain.connect(this.engRealBus);
        this.engMidSportGain.connect(this.engRealBus);
        this.engMidMuscleGain.connect(this.engRealBus);
        this.engSteadyGain.connect(this.engRealBus);
        this.engHighGain.connect(this.engRealBus);

        // Dedicated Idle & High-Speed Off-Load Engine-Brake Coasting Bus (warm & hushed)
        this.engOffLoadBus = ctx.createGain();
        this.engOffLoadBus.gain.value = 1.0;
        this.engOffLoadHp = ctx.createBiquadFilter();
        this.engOffLoadHp.type = 'highpass';
        this.engOffLoadHp.frequency.value = 55;
        this.engOffLoadHp.Q.value = 0.707;
        this.engOffLoadLp = ctx.createBiquadFilter();
        this.engOffLoadLp.type = 'lowpass';
        this.engOffLoadLp.frequency.value = 820;
        this.engOffLoadLp.Q.value = 0.68;
        this.engOffLoadGain = ctx.createGain();
        this.engOffLoadGain.gain.value = 0.0;

        this.engOffLoadBus.connect(this.engOffLoadHp);
        this.engOffLoadHp.connect(this.engOffLoadLp);
        this.engOffLoadLp.connect(this.engOffLoadGain);
        this.engOffLoadGain.connect(comp);

        this.engIdleGain = ctx.createGain();
        this.engIdleGain.gain.value = 0.0;
        this.engIdleChoppyGain = ctx.createGain();
        this.engIdleChoppyGain.gain.value = 0.0;
        this.engDecelSportGain = ctx.createGain();
        this.engDecelSportGain.gain.value = 0.0;
        this.engOverrunGain = ctx.createGain();
        this.engOverrunGain.gain.value = 0.0;
        this.engIdleGain.connect(this.engOffLoadBus);
        this.engIdleChoppyGain.connect(this.engOffLoadBus);
        this.engDecelSportGain.connect(this.engOffLoadBus);
        this.engOverrunGain.connect(this.engOffLoadBus);

        // Dedicated Real-Sample Exhaust Popcorn Bus (clean sub-filtered warm soft-clip punch)
        this.popBus = ctx.createGain();
        this.popBus.gain.value = 1.0;
        this.popHp = ctx.createBiquadFilter();
        this.popHp.type = 'highpass';
        this.popHp.frequency.value = 42;
        this.popHp.Q.value = 0.707;
        this.popSat = ctx.createWaveShaper();
        const popCurveSamples = 512;
        const popCurveArr = new Float32Array(popCurveSamples);
        for (let i = 0; i < popCurveSamples; i++) {
          const x = (i * 2) / popCurveSamples - 1;
          popCurveArr[i] = Math.tanh(x * 1.28) / Math.tanh(1.28);
        }
        this.popSat.curve = popCurveArr;
        this.popMasterGain = ctx.createGain();
        this.popMasterGain.gain.value = 1.55;
        this.popBus.connect(this.popHp);
        this.popHp.connect(this.popSat);
        this.popSat.connect(this.popMasterGain);
        this.popMasterGain.connect(comp);

        // Real Off-Track Dirt / Grass Sample Chain (shares soft-knee tire compressor)
        this.dirtHp = ctx.createBiquadFilter();
        this.dirtHp.type = 'highpass';
        this.dirtHp.frequency.value = 170;
        this.dirtHp.Q.value = 0.707;
        this.dirtLp = ctx.createBiquadFilter();
        this.dirtLp.type = 'lowpass';
        this.dirtLp.frequency.value = 2800;
        this.dirtLp.Q.value = 0.72;
        this.dirtSampleGain = ctx.createGain();
        this.dirtSampleGain.gain.value = 0.0;
        this.dirtHp.connect(this.dirtLp);
        this.dirtLp.connect(this.dirtSampleGain);
        this.dirtSampleGain.connect(this.tireSoftComp);

        // Real Skid Sample Chain 1: Sustained rubber screech (skid_sustain.mp3)
        this.skidSustainHp = ctx.createBiquadFilter();
        this.skidSustainHp.type = 'highpass';
        this.skidSustainHp.frequency.value = 480;
        this.skidSustainHp.Q.value = 0.707;
        this.skidSustainLp = ctx.createBiquadFilter();
        this.skidSustainLp.type = 'lowpass';
        this.skidSustainLp.frequency.value = 2400;
        this.skidSustainLp.Q.value = 0.72;
        this.skidSustainGain = ctx.createGain();
        this.skidSustainGain.gain.value = 0.0;
        this.skidSustainHp.connect(this.skidSustainLp);
        this.skidSustainLp.connect(this.skidSustainGain);
        this.skidSustainGain.connect(this.tireBus);

        // Real Skid Sample Chain 2: Aggressive bite / burnout chirp (skid_chirp.mp3)
        this.skidChirpHp = ctx.createBiquadFilter();
        this.skidChirpHp.type = 'highpass';
        this.skidChirpHp.frequency.value = 680;
        this.skidChirpHp.Q.value = 0.707;
        this.skidChirpLp = ctx.createBiquadFilter();
        this.skidChirpLp.type = 'lowpass';
        this.skidChirpLp.frequency.value = 2600;
        this.skidChirpLp.Q.value = 0.75;
        this.skidChirpGain = ctx.createGain();
        this.skidChirpGain.gain.value = 0.0;
        this.skidChirpHp.connect(this.skidChirpLp);
        this.skidChirpLp.connect(this.skidChirpGain);
        this.skidChirpGain.connect(this.tireBus);

        // Dual Stick-Slip Chatter + Organic Breath AM Gate ("끼-기-기-기-긱!")
        this.tireChatterVca = ctx.createGain();
        this.tireChatterVca.gain.value = 0.64;
        this.tireChatterVca.connect(this.tireBus);

        this.tireChatterLfo = ctx.createOscillator();
        this.tireChatterLfo.type = 'triangle';
        this.tireChatterLfo.frequency.value = 21;
        this.tireChatterDepth = ctx.createGain();
        this.tireChatterDepth.gain.value = 0.0;
        this.tireChatterLfo.connect(this.tireChatterDepth);
        this.tireChatterDepth.connect(this.tireChatterVca.gain);
        this.tireChatterLfo.start();

        this.tireBreathLfo = ctx.createOscillator();
        this.tireBreathLfo.type = 'sine';
        this.tireBreathLfo.frequency.value = 6.5;
        this.tireBreathDepth = ctx.createGain();
        this.tireBreathDepth.gain.value = 0.0;
        this.tireBreathLfo.connect(this.tireBreathDepth);
        this.tireBreathDepth.connect(this.tireChatterVca.gain);
        this.tireBreathLfo.start();

        // Layer 1: Loaded rubber contact-patch groan
        this.scrubSrc = ctx.createBufferSource();
        this.scrubSrc.buffer = this.whiteNoiseBuf;
        this.scrubSrc.loop = true;
        this.scrubFilter = ctx.createBiquadFilter();
        this.scrubFilter.type = 'bandpass';
        this.scrubFilter.frequency.value = 480;
        this.scrubFilter.Q.value = 1.45;
        this.scrubGain = ctx.createGain();
        this.scrubGain.gain.value = 0.0;
        this.scrubSrc.connect(this.scrubFilter);
        this.scrubFilter.connect(this.scrubGain);
        this.scrubGain.connect(this.tireBus);
        this.scrubSrc.start();

        // Layer 2A: Primary high-Q resonant rubber tread squeal
        this.squealSrc = ctx.createBufferSource();
        this.squealSrc.buffer = this.whiteNoiseBuf;
        this.squealSrc.loop = true;
        this.squealFilter = ctx.createBiquadFilter();
        this.squealFilter.type = 'bandpass';
        this.squealFilter.frequency.value = 1040;
        this.squealFilter.Q.value = 16.5;
        this.squealGain = ctx.createGain();
        this.squealGain.gain.value = 0.0;
        this.squealSrc.connect(this.squealFilter);
        this.squealFilter.connect(this.squealGain);
        this.squealGain.connect(this.tireChatterVca);
        this.squealSrc.start();

        // Layer 2B: Secondary harmonic tread resonance
        this.squealResBSrc = ctx.createBufferSource();
        this.squealResBSrc.buffer = this.whiteNoiseBuf;
        this.squealResBSrc.loop = true;
        this.squealResBFilter = ctx.createBiquadFilter();
        this.squealResBFilter.type = 'bandpass';
        this.squealResBFilter.frequency.value = 1520;
        this.squealResBFilter.Q.value = 19.0;
        this.squealResBGain = ctx.createGain();
        this.squealResBGain.gain.value = 0.0;
        this.squealResBSrc.connect(this.squealResBFilter);
        this.squealResBFilter.connect(this.squealResBGain);
        this.squealResBGain.connect(this.tireChatterVca);
        this.squealResBSrc.start();

        // Layer 3: Expressive 3-oscillator singing rubber screech core ("끼기기기긱!")
        this.tireOscA = ctx.createOscillator();
        this.tireOscA.type = 'triangle';
        this.tireOscA.frequency.value = 980;
        this.tireOscB = ctx.createOscillator();
        this.tireOscB.type = 'sawtooth';
        this.tireOscB.frequency.value = 1465;
        this.tireOscC = ctx.createOscillator();
        this.tireOscC.type = 'triangle';
        this.tireOscC.frequency.value = 1980;

        const tireMixA = ctx.createGain();
        tireMixA.gain.value = 0.54;
        const tireMixB = ctx.createGain();
        tireMixB.gain.value = 0.30;
        const tireMixC = ctx.createGain();
        tireMixC.gain.value = 0.16;
        const tireToneSum = ctx.createGain();
        tireToneSum.gain.value = 1.0;

        this.tireOscA.connect(tireMixA);
        this.tireOscB.connect(tireMixB);
        this.tireOscC.connect(tireMixC);
        tireMixA.connect(tireToneSum);
        tireMixB.connect(tireToneSum);
        tireMixC.connect(tireToneSum);

        this.tireLfo = ctx.createOscillator();
        this.tireLfo.type = 'sine';
        this.tireLfo.frequency.value = 23;
        this.tireLfoGain = ctx.createGain();
        this.tireLfoGain.gain.value = 32;
        this.tireLfo.connect(this.tireLfoGain);
        this.tireLfoGain.connect(this.tireOscA.frequency);
        this.tireLfoGain.connect(this.tireOscB.frequency);
        this.tireLfoGain.connect(this.tireOscC.frequency);

        const tireShaper = ctx.createWaveShaper();
        tireShaper.curve = makeExhaustDistortionCurve(1.85);
        const tireToneHp = ctx.createBiquadFilter();
        tireToneHp.type = 'highpass';
        tireToneHp.frequency.value = 620;
        tireToneHp.Q.value = 0.707;
        this.tireToneFilter = ctx.createBiquadFilter();
        this.tireToneFilter.type = 'lowpass';
        this.tireToneFilter.frequency.value = 3400;
        this.tireToneFilter.Q.value = 2.1;
        this.tireToneGain = ctx.createGain();
        this.tireToneGain.gain.value = 0.0;

        tireToneSum.connect(tireShaper);
        tireShaper.connect(tireToneHp);
        tireToneHp.connect(this.tireToneFilter);
        this.tireToneFilter.connect(this.tireToneGain);
        this.tireToneGain.connect(this.tireChatterVca);

        this.tireOscA.start();
        this.tireOscB.start();
        this.tireOscC.start();
        this.tireLfo.start();

        // Layer 4: High-frequency skid sizzle / rubber tearing
        this.sizzleSrc = ctx.createBufferSource();
        this.sizzleSrc.buffer = this.whiteNoiseBuf;
        this.sizzleSrc.loop = true;
        this.sizzleFilter = ctx.createBiquadFilter();
        this.sizzleFilter.type = 'bandpass';
        this.sizzleFilter.frequency.value = 2650;
        this.sizzleFilter.Q.value = 1.8;
        this.sizzleGain = ctx.createGain();
        this.sizzleGain.gain.value = 0.0;
        this.sizzleSrc.connect(this.sizzleFilter);
        this.sizzleFilter.connect(this.sizzleGain);
        this.sizzleGain.connect(this.tireBus);
        this.sizzleSrc.start();

        // Layer 5: Off-Track Sand / Gravel spray
        this.gravelSrc = ctx.createBufferSource();
        this.gravelSrc.buffer = this.whiteNoiseBuf;
        this.gravelSrc.loop = true;
        this.gravelFilter = ctx.createBiquadFilter();
        this.gravelFilter.type = 'bandpass';
        this.gravelFilter.frequency.value = 1350;
        this.gravelFilter.Q.value = 1.1;
        this.gravelGain = ctx.createGain();
        this.gravelGain.gain.value = 0.0;
        this.gravelSrc.connect(this.gravelFilter);
        this.gravelFilter.connect(this.gravelGain);
        this.gravelGain.connect(comp);
        this.gravelSrc.start();

        // Kerb / Offtrack rumble
        this.kerbSrc = ctx.createBufferSource();
        this.kerbSrc.buffer = this.noiseBuf;
        this.kerbSrc.loop = true;
        this.kerbFilter = ctx.createBiquadFilter();
        this.kerbFilter.type = 'lowpass';
        this.kerbFilter.frequency.value = 180;
        this.kerbGain = ctx.createGain();
        this.kerbGain.gain.value = 0.0;
        this.kerbSrc.connect(this.kerbFilter);
        this.kerbFilter.connect(this.kerbGain);
        this.kerbGain.connect(comp);
        this.kerbSrc.start();

        // Wind rush
        this.windSrc = ctx.createBufferSource();
        this.windSrc.buffer = this.noiseBuf;
        this.windSrc.loop = true;
        this.windFilter = ctx.createBiquadFilter();
        this.windFilter.type = 'bandpass';
        this.windFilter.frequency.value = 440;
        this.windFilter.Q.value = 0.8;
        this.windGain = ctx.createGain();
        this.windGain.gain.value = 0.0;
        this.windSrc.connect(this.windFilter);
        this.windFilter.connect(this.windGain);
        this.windGain.connect(comp);
        this.windSrc.start();

        this.initialized = true;
        this.loadSkidSamples();
        this.loadEngineAndDirtSamples();
      } catch (e) {
        this.initialized = false;
      }
    }

    loadSkidSamples() {
      if (this.skidSamplesLoading || this.skidSamplesReady || !this.ctx) return;
      if (typeof fetch !== 'function') return;
      this.skidSamplesLoading = true;
      const ctx = this.ctx;

      Promise.all([
        fetchDecodeAudio(ctx, 'assets/audio/skid_sustain.mp3'),
        fetchDecodeAudio(ctx, 'assets/audio/skid_chirp.mp3')
      ])
        .then(([rawSustain, rawChirp]) => {
          if (!this.ctx || this.ctx !== ctx) return;
          const sustainLoop = buildSeamlessLoopBuffer(ctx, rawSustain, 0.45, 3.95, 0.28);
          const chirpLoop = buildSeamlessLoopBuffer(ctx, rawChirp, 2.75, 5.15, 0.24);

          this.skidSustainSrc = ctx.createBufferSource();
          this.skidSustainSrc.buffer = sustainLoop;
          this.skidSustainSrc.loop = true;
          this.skidSustainSrc.connect(this.skidSustainHp);
          this.skidSustainSrc.start(0);

          this.skidChirpSrc = ctx.createBufferSource();
          this.skidChirpSrc.buffer = chirpLoop;
          this.skidChirpSrc.loop = true;
          this.skidChirpSrc.connect(this.skidChirpHp);
          this.skidChirpSrc.start(0);

          this.skidSamplesReady = true;
          this.skidSamplesLoading = false;
          this.tireTelemetry.samplesReady = true;
        })
        .catch(() => {
          this.skidSamplesLoading = false;
          this.skidSamplesReady = false;
          this.tireTelemetry.samplesReady = false;
        });
    }

    loadEngineAndDirtSamples() {
      if (this.engSamplesLoading || this.engSamplesReady || !this.ctx) return;
      if (typeof fetch !== 'function') return;
      this.engSamplesLoading = true;
      const ctx = this.ctx;

      // Load off-track dirt/grass loop independently
      fetchDecodeAudio(ctx, 'assets/audio/offtrack_dirt.mp3')
        .then((rawDirt) => {
          if (!this.ctx || this.ctx !== ctx) return;
          const dirtLoop = buildSeamlessLoopBuffer(ctx, rawDirt, 0.18, 1.65, 0.22, 0.78);
          this.dirtSrc = ctx.createBufferSource();
          this.dirtSrc.buffer = dirtLoop;
          this.dirtSrc.loop = true;
          this.dirtSrc.connect(this.dirtHp);
          this.dirtSrc.start(0);
          this.dirtSampleReady = true;
          this.tireTelemetry.dirtSampleReady = true;
        })
        .catch(() => {
          this.dirtSampleReady = false;
          this.tireTelemetry.dirtSampleReady = false;
        });

      // Load real engine recordings for multi-band RPM crossfade + steady mechanical load + rev-bark accent
      Promise.all([
        fetchDecodeAudio(ctx, 'assets/audio/eng_rev_bark.mp3'),
        fetchDecodeAudio(ctx, 'assets/audio/eng_high_scream.mp3'),
        fetchDecodeAudio(ctx, 'assets/audio/eng_sport_pull.mp3'),
        fetchDecodeAudio(ctx, 'assets/audio/eng_v8_rumble.mp3'),
        fetchDecodeAudio(ctx, 'assets/audio/eng_steady_load.mp3'),
        fetchDecodeAudio(ctx, 'assets/audio/eng_blip_burble.mp3')
      ])
        .then(([rawBark, rawHigh, rawSport, rawV8, rawSteady, rawBlip]) => {
          if (!this.ctx || this.ctx !== ctx) return;
          const lowLoop = buildSeamlessLoopBuffer(ctx, rawV8, 0.85, 2.25, 0.26, 0.72);
          const midSportLoop = buildSeamlessLoopBuffer(ctx, rawSport, 1.55, 2.85, 0.24, 0.72);
          const midMuscleLoop = buildSeamlessLoopBuffer(ctx, rawV8, 3.20, 4.95, 0.26, 0.72);
          const steadyLoop = buildSeamlessLoopBuffer(ctx, rawSteady, 2.2, 14.8, 0.45, 0.72);
          const highLoop = buildSeamlessLoopBuffer(ctx, rawHigh, 2.35, 7.45, 0.32, 0.72);

          this.engRevBarkBuf = rawBark;
          this.engBlipBuf = rawBlip;

          const startLoop = (buf, dstGain) => {
            const s = ctx.createBufferSource();
            s.buffer = buf;
            s.loop = true;
            s.connect(dstGain);
            s.start(0);
            return s;
          };

          this.engRealSources = {
            low: startLoop(lowLoop, this.engLowGain),
            midSport: startLoop(midSportLoop, this.engMidSportGain),
            midMuscle: startLoop(midMuscleLoop, this.engMidMuscleGain),
            steady: startLoop(steadyLoop, this.engSteadyGain),
            high: startLoop(highLoop, this.engHighGain)
          };

          this.engSamplesReady = true;
          this.engSamplesLoading = false;
          this.engineTelemetry.samplesReady = true;
        })
        .catch(() => {
          this.engSamplesLoading = false;
          this.engSamplesReady = false;
          this.engineTelemetry.samplesReady = false;
        });

      // Load Idle / Choppy Idle / Off-Load / Overrun / Lift-Off / Pure Exhaust Pop Burst samples
      Promise.all([
        fetchDecodeAudio(ctx, 'assets/audio/eng_idle_steady.mp3'),
        fetchDecodeAudio(ctx, 'assets/audio/eng_idle_choppy.mp3'),
        fetchDecodeAudio(ctx, 'assets/audio/eng_decel_sport.mp3'),
        fetchDecodeAudio(ctx, 'assets/audio/eng_lift_whoosh.mp3'),
        fetchDecodeAudio(ctx, 'assets/audio/eng_v8_overrun.mp3'),
        fetchDecodeAudio(ctx, 'assets/audio/eng_pop_crackle.mp3'),
        fetchDecodeAudio(ctx, 'assets/audio/eng_pop_burst.mp3'),
        fetchDecodeAudio(ctx, 'assets/audio/eng_blip_burble.mp3')
      ])
        .then(([rawIdle, rawIdleChoppy, rawDecel, rawWhoosh, rawOverrun, rawCrackle, rawPopBurst, rawBlip]) => {
          if (!this.ctx || this.ctx !== ctx) return;
          const idleLoop = buildSeamlessLoopBuffer(ctx, rawIdle, 0.35, 4.45, 0.34, 0.72);
          const idleChoppyLoop = buildSeamlessLoopBuffer(ctx, rawIdleChoppy, 1.5, 20.5, 0.50, 0.72);
          const decelSportLoop = buildSeamlessLoopBuffer(ctx, rawDecel, 1.15, 2.55, 0.24, 0.72);
          const overrunLoop = buildSeamlessLoopBuffer(ctx, rawOverrun, 4.20, 5.90, 0.24, 0.72);

          this.engLiftWhooshBuf = rawWhoosh;

          // Extract strict crisp percussive "퍽/펑" hits from pure pop burst (+ strict impulse-gated crackle/blip)
          const peokSlices = extractPopTransients(ctx, rawPopBurst, 0.085, 0.082, 10, { strictCrest: false, expDecay: 2.3 });
          const peongBurstSlices = extractPopTransients(ctx, rawPopBurst, 0.11, 0.120, 8, { strictCrest: false, expDecay: 1.85 });
          const peongCrackleSlices = extractPopTransients(ctx, rawCrackle, 0.22, 0.115, 4, { strictCrest: true, expDecay: 2.0 });
          const blipBurstSlices = extractPopTransients(ctx, rawBlip, 0.14, 0.095, 4, { strictCrest: true, expDecay: 2.1 });
          const blipFallbackSlices = extractPopTransients(ctx, rawPopBurst, 0.12, 0.090, 4, { strictCrest: false, expDecay: 2.1 });

          this.popPools = {
            peok: peokSlices,
            peong: peongBurstSlices.concat(peongCrackleSlices),
            blip: blipBurstSlices.concat(blipFallbackSlices)
          };
          this.engineTelemetry.popPoolCounts = {
            peok: this.popPools.peok.length,
            peong: this.popPools.peong.length,
            blip: this.popPools.blip.length
          };
          this.popSamplesReady =
            this.popPools.peok.length > 0 ||
            this.popPools.peong.length > 0 ||
            this.popPools.blip.length > 0;
          this.engineTelemetry.popSamplesReady = this.popSamplesReady;

          const startOffLoop = (buf, dstGain) => {
            const s = ctx.createBufferSource();
            s.buffer = buf;
            s.loop = true;
            s.connect(dstGain);
            s.start(0);
            return s;
          };

          this.offLoadSources = {
            idle: startOffLoop(idleLoop, this.engIdleGain),
            idleChoppy: startOffLoop(idleChoppyLoop, this.engIdleChoppyGain),
            decelSport: startOffLoop(decelSportLoop, this.engDecelSportGain),
            overrun: startOffLoop(overrunLoop, this.engOverrunGain)
          };

          this.offLoadSamplesReady = true;
          this.engineTelemetry.offLoadReady = true;
        })
        .catch(() => {
          this.offLoadSamplesReady = false;
          this.engineTelemetry.offLoadReady = false;
        });
    }

    playLiftOffWhoosh(intensity, pitchRate) {
      if (!this.initialized || !this.ctx || !this.engLiftWhooshBuf || !this.comp || this.muted) return;
      if (this.ctx.state !== 'running') return;
      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const amp = Math.max(0.08, Math.min(0.24, intensity || 0.16));
        const src = ctx.createBufferSource();
        src.buffer = this.engLiftWhooshBuf;
        src.playbackRate.value = Math.max(0.75, Math.min(1.45, pitchRate || 1.0));

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2200;
        lp.Q.value = 0.7;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

        src.connect(lp);
        lp.connect(g);
        g.connect(this.comp);
        src.start(now, 0.85, 1.1);
      } catch (e) {
        // Ignore transient Web Audio error
      }
    }

    playRevBark(intensity, pitchRate) {
      if (!this.initialized || !this.ctx || !this.engRealGain || this.muted) return;
      if (this.ctx.state !== 'running') return;
      const isV8 = this.soundType === 'v8_na' || this.soundType === 'v8_sc';
      const useBlip = !isV8 && !!this.engBlipBuf;
      const buf = useBlip ? this.engBlipBuf : (this.engRevBarkBuf || this.engBlipBuf);
      if (!buf) return;
      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const amp = Math.max(0.1, Math.min(0.45, intensity || 0.22));
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = Math.max(0.62, Math.min(1.55, (pitchRate || 1.0) * 0.96));

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 3200;
        lp.Q.value = 0.7;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, now + (useBlip ? 0.38 : 0.42));

        src.connect(lp);
        lp.connect(g);
        g.connect(this.engRealGain);
        src.start(now, useBlip ? 0.05 : 0.22, useBlip ? 0.48 : 0.92);
      } catch (e) {
        // Ignore transient Web Audio error
      }
    }

    _pickPopSlice(poolName) {
      const list = (this.popPools && this.popPools[poolName]) || [];
      if (list.length === 0) return null;
      if (list.length === 1) return list[0];
      let idx = Math.floor(Math.random() * list.length);
      if (idx === this.popLastIdx[poolName]) {
        idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
      }
      this.popLastIdx[poolName] = idx;
      return list[idx];
    }

    _triggerNoisePressurePop(startT, dest, thumpHz, thumpMs, thumpAmp, snapHz, snapAmp) {
      const ctx = this.ctx;
      const noiseBuf = this.whiteNoiseBuf || this.noiseBuf;
      if (!noiseBuf) return;
      const maxOffset = Math.max(0.05, noiseBuf.duration - 0.14);

      if (thumpAmp > 0.02) {
        const thumpSrc = ctx.createBufferSource();
        thumpSrc.buffer = noiseBuf;
        const thumpLp = ctx.createBiquadFilter();
        thumpLp.type = 'lowpass';
        thumpLp.frequency.setValueAtTime(thumpHz * (0.9 + Math.random() * 0.22), startT);
        thumpLp.Q.value = 1.05;
        const thumpGain = ctx.createGain();
        thumpGain.gain.setValueAtTime(0.001, startT);
        thumpGain.gain.linearRampToValueAtTime(thumpAmp, startT + 0.0015);
        thumpGain.gain.exponentialRampToValueAtTime(0.001, startT + Math.max(0.018, thumpMs));
        thumpSrc.connect(thumpLp);
        thumpLp.connect(thumpGain);
        thumpGain.connect(dest);
        thumpSrc.start(startT, Math.random() * maxOffset, thumpMs + 0.02);
      }

      if (snapAmp > 0.02) {
        const snapSrc = ctx.createBufferSource();
        snapSrc.buffer = noiseBuf;
        const snapBp = ctx.createBiquadFilter();
        snapBp.type = 'bandpass';
        snapBp.frequency.setValueAtTime(snapHz * (0.9 + Math.random() * 0.22), startT);
        snapBp.Q.value = 0.9;
        const snapGain = ctx.createGain();
        snapGain.gain.setValueAtTime(0.001, startT);
        snapGain.gain.linearRampToValueAtTime(snapAmp, startT + 0.001);
        snapGain.gain.exponentialRampToValueAtTime(0.001, startT + 0.022);
        snapSrc.connect(snapBp);
        snapBp.connect(snapGain);
        snapGain.connect(dest);
        snapSrc.start(startT, Math.random() * maxOffset, 0.036);
      }
    }

    playPopcornBang(intensity, kind, _isEcho) {
      if (!this.initialized || !this.ctx || !this.comp || !this.noiseBuf || this.muted) return;
      if (this.ctx.state !== 'running') return;

      try {
        const ctx = this.ctx;
        const startT = _isEcho && typeof _isEcho === 'number' ? Math.max(ctx.currentTime, _isEcho) : ctx.currentTime;
        const p = ENGINE_PROFILES[this.soundType] || ENGINE_PROFILES.v6_tt;
        const fl = POPCORN_FLAVORS[this.popcornStyle] || POPCORN_FLAVORS.turbo_crackle;
        const kindMult = kind === 'shift' ? 1.16 : kind === 'limiter' ? 1.10 : 1.0;
        const amp = Math.max(0.28, Math.min(1.42, (intensity || 0.8) * kindMult));
        const dest = this.popBus || this.comp;

        if (!_isEcho) {
          this.engineTelemetry.popCount += 1;
          this.engineTelemetry.lastPopAmp = Number((amp * fl.gainMult).toFixed(3));
        }

        const primaryBuf =
          this._pickPopSlice(fl.pool) ||
          this._pickPopSlice('peok') ||
          this._pickPopSlice('peong') ||
          this._pickPopSlice('blip');

        if (primaryBuf) {
          // Real crisp isolated exhaust pop slice shaped by flavor EQ + dry acoustic pressure impulse
          const src = ctx.createBufferSource();
          src.buffer = primaryBuf;
          src.playbackRate.value =
            fl.rateMin + Math.random() * Math.max(0.05, fl.rateMax - fl.rateMin);

          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = fl.hpHz || 60;
          hp.Q.value = 0.707;

          const lowShelf = ctx.createBiquadFilter();
          lowShelf.type = 'lowshelf';
          lowShelf.frequency.value = fl.lowHz;
          lowShelf.gain.value = fl.lowDb;

          const peak = ctx.createBiquadFilter();
          peak.type = 'peaking';
          peak.frequency.value = fl.peakHz * (0.94 + Math.random() * 0.12);
          peak.Q.value = fl.peakQ;
          peak.gain.value = fl.peakDb;

          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = fl.lpHz;
          lp.Q.value = 0.72;

          const g = ctx.createGain();
          const finalAmp = amp * fl.gainMult * (_isEcho ? 0.74 : 1.0);
          const sliceDur = primaryBuf.duration / Math.max(0.5, src.playbackRate.value);
          g.gain.setValueAtTime(0.001, startT);
          g.gain.linearRampToValueAtTime(finalAmp, startT + 0.0025);
          g.gain.exponentialRampToValueAtTime(0.001, startT + Math.max(0.065, sliceDur));

          src.connect(hp);
          hp.connect(lowShelf);
          lowShelf.connect(peak);
          peak.connect(lp);
          lp.connect(g);
          g.connect(dest);
          src.start(startT);

          // Subtle secondary punch layer only on high-energy upshift or peak bursts (never muddy)
          if (fl.layerPool && (kind === 'shift' || amp > 0.90)) {
            const layerBuf = this._pickPopSlice(fl.layerPool);
            if (layerBuf) {
              const lSrc = ctx.createBufferSource();
              lSrc.buffer = layerBuf;
              lSrc.playbackRate.value =
                fl.rateMin * 1.04 + Math.random() * Math.max(0.05, fl.rateMax - fl.rateMin);
              const lBp = ctx.createBiquadFilter();
              lBp.type = 'bandpass';
              lBp.frequency.value = fl.peakHz * 1.12;
              lBp.Q.value = 1.0;
              const lGain = ctx.createGain();
              lGain.gain.setValueAtTime(0.001, startT);
              lGain.gain.linearRampToValueAtTime(finalAmp * 0.34, startT + 0.0025);
              lGain.gain.exponentialRampToValueAtTime(0.001, startT + 0.095);
              lSrc.connect(lBp);
              lBp.connect(lGain);
              lGain.connect(dest);
              lSrc.start(startT + 0.003);
            }
          }

          // Dry acoustic exhaust expansion thump + crisp percussive crack (replaces synth triangle subOsc)
          const thumpAmp = finalAmp * (fl.thumpW || 0.42);
          const snapAmp = (fl.snapW || 0) > 0.12 ? finalAmp * fl.snapW : 0;
          this._triggerNoisePressurePop(
            startT,
            dest,
            fl.thumpHz || 180,
            fl.thumpMs || 0.036,
            thumpAmp,
            fl.snapHz || 1800,
            snapAmp
          );

          // Occasional tight double-pop pair ("퍽-퍽!" / "펑-펑!")
          if (!_isEcho && Math.random() < fl.doubleChance) {
            const delaySec =
              (fl.gapMs[0] + Math.random() * (fl.gapMs[1] - fl.gapMs[0])) * 0.001;
            this.playPopcornBang(intensity * 0.80, kind, startT + delaySec);
          }
          return;
        }

        // Fallback dry noise-pressure transient while MP3 samples are decoding (no pitched sine/triangle boing)
        const dur = 0.075 + Math.random() * 0.035;
        const shaper = ctx.createWaveShaper();
        shaper.curve = this.popCurve;
        const crackSrc = ctx.createBufferSource();
        crackSrc.buffer = this.whiteNoiseBuf || this.noiseBuf;
        const crackFilter = ctx.createBiquadFilter();
        crackFilter.type = 'bandpass';
        crackFilter.frequency.setValueAtTime(p.popCrackMin + Math.random() * p.popCrackSpan, startT);
        crackFilter.Q.value = 1.1;
        const crackGain = ctx.createGain();
        crackGain.gain.setValueAtTime(0.001, startT);
        crackGain.gain.linearRampToValueAtTime(0.64 * amp * fl.gainMult, startT + 0.002);
        crackGain.gain.exponentialRampToValueAtTime(0.001, startT + dur);
        crackSrc.connect(shaper);
        shaper.connect(crackFilter);
        crackFilter.connect(crackGain);
        crackGain.connect(dest);
        crackSrc.start(startT, Math.random() * 1.4, dur + 0.02);

        this._triggerNoisePressurePop(
          startT,
          dest,
          fl.thumpHz || 180,
          fl.thumpMs || 0.036,
          amp * fl.gainMult * 0.56,
          fl.snapHz || 1800,
          amp * fl.gainMult * 0.24
        );
      } catch (e) {
        // Ignore transient Web Audio error
      }
    }

    playCollisionSound(intensity, type) {
      if (!this.initialized || !this.ctx || !this.comp || !this.noiseBuf || this.muted) return;
      if (this.ctx.state !== 'running') return;

      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const amp = Math.max(0.18, Math.min(1.0, intensity || 0.5));

        // 1. Low-end chassis thump
        const thumpOsc = ctx.createOscillator();
        thumpOsc.type = 'sine';
        thumpOsc.frequency.setValueAtTime(130 + amp * 40, now);
        thumpOsc.frequency.exponentialRampToValueAtTime(38, now + 0.13);

        const thumpGain = ctx.createGain();
        thumpGain.gain.setValueAtTime(0.001, now);
        thumpGain.gain.linearRampToValueAtTime(0.62 * amp, now + 0.005);
        thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

        thumpOsc.connect(thumpGain);
        thumpGain.connect(this.comp);
        thumpOsc.start(now);
        thumpOsc.stop(now + 0.15);

        // 2. Metallic guardrail clang / panel crunch
        const crunchSrc = ctx.createBufferSource();
        crunchSrc.buffer = this.noiseBuf;
        const crunchFilter = ctx.createBiquadFilter();
        crunchFilter.type = 'bandpass';
        crunchFilter.frequency.setValueAtTime(type === 'wall' ? 920 : 640, now);
        crunchFilter.Q.value = 2.6;

        const crunchGain = ctx.createGain();
        crunchGain.gain.setValueAtTime(0.001, now);
        crunchGain.gain.linearRampToValueAtTime(0.44 * amp, now + 0.004);
        crunchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

        crunchSrc.connect(crunchFilter);
        crunchFilter.connect(crunchGain);
        crunchGain.connect(this.comp);
        crunchSrc.start(now, Math.random() * 1.2, 0.18);
      } catch (e) {
        // Ignore transient Web Audio error
      }
    }

    setCarProfile(carDef) {
      if (!carDef) return;
      this.soundType = carDef.soundType || 'v6_tt';
      this.popcornStyle = carDef.popcornStyle || 'turbo_crackle';
      if (this.engineTelemetry) {
        this.engineTelemetry.popStyle = this.popcornStyle;
      }
      if (this.initialized && this.waves[this.soundType]) {
        this.oscBankA.setPeriodicWave(this.waves[this.soundType]);
        this.oscBankB.setPeriodicWave(this.waves[this.soundType]);
      }
    }

    getVolume() {
      return this.volume;
    }

    setVolume(vol) {
      this.volume = Math.max(0, Math.min(1, vol));
      if (this.volume > 0 && this.muted) {
        this.muted = false;
      }
      try {
        localStorage.setItem(VOLUME_STORAGE_KEY, String(this.volume));
      } catch (e) {}
      if (this.masterGain && this.ctx && !this.muted) {
        this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
      }
    }

    setMuted(muted) {
      this.muted = !!muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(
          this.muted ? 0 : this.volume,
          this.ctx.currentTime,
          0.04
        );
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    silence() {
      if (!this.initialized || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.barkEnv = 0;
      this.prevAudioThrottle = 0;
      this.engGain.gain.setTargetAtTime(0.0001, now, 0.08);
      if (this.subCleanGain) this.subCleanGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.singGain) this.singGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.raspOutGain) this.raspOutGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.ffPipeGain) this.ffPipeGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.pipeWetGain) this.pipeWetGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.chopLfoDepth) this.chopLfoDepth.gain.setTargetAtTime(0.0, now, 0.05);
      this.intakeGain.gain.setTargetAtTime(0.0, now, 0.05);
      this.scGain.gain.setTargetAtTime(0.0, now, 0.05);
      this.turboGain.gain.setTargetAtTime(0.0, now, 0.05);
      this.bovGain.gain.setTargetAtTime(0.0, now, 0.04);
      this.scrubGain.gain.setTargetAtTime(0.0, now, 0.05);
      this.squealGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.squealResBGain) this.squealResBGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.tireChatterDepth) this.tireChatterDepth.gain.setTargetAtTime(0.0, now, 0.04);
      if (this.tireBreathDepth) this.tireBreathDepth.gain.setTargetAtTime(0.0, now, 0.04);
      if (this.tireToneGain) this.tireToneGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.sizzleGain) this.sizzleGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.gravelGain) this.gravelGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.skidSustainGain) this.skidSustainGain.gain.setTargetAtTime(0.0, now, 0.04);
      if (this.skidChirpGain) this.skidChirpGain.gain.setTargetAtTime(0.0, now, 0.04);
      if (this.engRealGain) this.engRealGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.engLowGain) this.engLowGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.engMidSportGain) this.engMidSportGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.engMidMuscleGain) this.engMidMuscleGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.engSteadyGain) this.engSteadyGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.engHighGain) this.engHighGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.engOffLoadGain) this.engOffLoadGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.engIdleGain) this.engIdleGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.engIdleChoppyGain) this.engIdleChoppyGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.engDecelSportGain) this.engDecelSportGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.engOverrunGain) this.engOverrunGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.dirtSampleGain) this.dirtSampleGain.gain.setTargetAtTime(0.0, now, 0.04);
      this.prevSlideAmt = 0;
      this.skidBiteEnv = 0;
      this.engineTelemetry.realVol = 0;
      this.engineTelemetry.offLoadVol = 0;
      this.tireTelemetry.slideAmt = 0;
      this.tireTelemetry.speedGate = 0;
      this.tireTelemetry.scrubVol = 0;
      this.tireTelemetry.squealVol = 0;
      this.tireTelemetry.toneVol = 0;
      this.tireTelemetry.sizzleVol = 0;
      this.tireTelemetry.gravelVol = 0;
      this.tireTelemetry.toneHz = 0;
      this.tireTelemetry.chatterDepth = 0;
      this.tireTelemetry.sustainVol = 0;
      this.tireTelemetry.chirpVol = 0;
      this.tireTelemetry.dirtVol = 0;
      this.tireTelemetry.tireBusGain = this.tireBus ? this.tireBus.gain.value : 1.32;
      this.kerbGain.gain.setTargetAtTime(0.0, now, 0.05);
      this.windGain.gain.setTargetAtTime(0.0, now, 0.05);
    }

    update(carPhys, active) {
      if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
      if (!active || !carPhys || this.muted) {
        if (carPhys && carPhys.pendingPops) carPhys.pendingPops.length = 0;
        if (carPhys && carPhys.pendingImpacts) carPhys.pendingImpacts.length = 0;
        this.silence();
        return;
      }

      const now = this.ctx.currentTime;
      const def = carPhys.carDef;
      if (
        (def.soundType || 'v6_tt') !== this.soundType ||
        (def.popcornStyle || 'turbo_crackle') !== this.popcornStyle
      ) {
        this.setCarProfile(def);
      }
      this.engineTelemetry.popStyle = this.popcornStyle;
      this.engineTelemetry.popSamplesReady = this.popSamplesReady;

      // Trigger queued one-shot popcorn bangs
      if (carPhys.pendingPops && carPhys.pendingPops.length > 0) {
        while (carPhys.pendingPops.length > 0) {
          const pop = carPhys.pendingPops.shift();
          this.playPopcornBang(pop.intensity, pop.kind);
        }
      }

      // Trigger queued one-shot wall / car-to-car collision impacts
      if (carPhys.pendingImpacts && carPhys.pendingImpacts.length > 0) {
        while (carPhys.pendingImpacts.length > 0) {
          const imp = carPhys.pendingImpacts.shift();
          this.playCollisionSound(imp.intensity, imp.type);
        }
      }

      const rpmNorm = Math.max(
        0,
        Math.min(1, (carPhys.rpm - def.idleRpm) / (def.redline - def.idleRpm))
      );

      // Engine firing order & acoustic signature profile
      const sType = def.soundType || 'v6_tt';
      const p = ENGINE_PROFILES[sType] || ENGINE_PROFILES.v6_tt;
      const isV8 = sType === 'v8_na' || sType === 'v8_sc';
      const isRotary = sType === 'rotary_t';
      const revHz = carPhys.rpm / 60;

      const prevThrBeforeUpdate = this.prevAudioThrottle;
      const dThr = Math.max(0, carPhys.throttle - prevThrBeforeUpdate);
      const dThrDrop = Math.max(0, prevThrBeforeUpdate - carPhys.throttle);
      this.barkEnv = Math.min(1.0, Math.max(this.barkEnv * 0.84, dThr * 3.8));
      this.prevAudioThrottle = carPhys.throttle;

      // Throttle Load vs High-Speed Lift-Off Envelopes
      const thrLoad = Math.pow(Math.max(0, Math.min(1, carPhys.throttle)), 0.78);
      const liftOffFactor = 1 - thrLoad;
      const offLoadCoast = liftOffFactor * Math.min(1, rpmNorm / 0.16);
      const idleZone = Math.max(0, 1 - rpmNorm / 0.24) * (1 - thrLoad * 0.85);

      const fireHz = revHz * p.fireMult;
      const subHz = isV8 ? Math.max(24, fireHz * 0.5) : fireHz * 0.5;
      this.oscSub.frequency.setTargetAtTime(subHz, now, 0.018);
      this.oscBankA.frequency.setTargetAtTime(fireHz, now, 0.018);
      this.oscBankB.frequency.setTargetAtTime(fireHz * p.bankBRatio, now, 0.018);
      this.gB.gain.setTargetAtTime(p.bankBGain, now, 0.03);

      // Clean Sub-Bass Chest Layer (bypasses waveshaper)
      this.subCleanFilter.frequency.setTargetAtTime(p.subCutoff + rpmNorm * 35, now, 0.025);
      const subGainVal = p.subCleanGain * (0.28 + 0.72 * thrLoad);
      this.subCleanGain.gain.setTargetAtTime(subGainVal, now, 0.025);

      // 4th Singing Brass / Trumpet Harmonic Layer (quiets cleanly on lift-off)
      const singNorm = Math.max(0, (rpmNorm - p.singStart) / Math.max(0.1, 1 - p.singStart));
      const vtecBoost = sType === 'i4_vtec' && rpmNorm > 0.58 ? (rpmNorm - 0.58) / 0.42 : 0;
      const singFreq = p.singFreqMin + (p.singFreqMax - p.singFreqMin) * rpmNorm;
      const singGainVal =
        (singNorm * p.singGain + vtecBoost * 0.28) * (0.06 + 0.94 * thrLoad);
      this.oscSing.frequency.setTargetAtTime(fireHz * p.singRatio, now, 0.018);
      this.singFilter.frequency.setTargetAtTime(singFreq, now, 0.025);
      this.singFilter.Q.setTargetAtTime(p.singQ, now, 0.03);
      this.singGain.gain.setTargetAtTime(singGainVal, now, 0.025);

      // Idle Chop AM Gate (rotary brap-brap & V8 cam lope)
      const idleChopGate =
        Math.max(0, 1 - rpmNorm / 0.16) * Math.max(0, 1 - carPhys.throttle * 2.5);
      const chopDepthVal = Math.min(0.46, p.chopDepth * idleChopGate);
      this.chopLfo.frequency.setTargetAtTime(p.chopHz, now, 0.04);
      this.chopLfoDepth.gain.setTargetAtTime(chopDepthVal, now, 0.04);

      // Idle lope & off-throttle overrun burble roughness
      const decelBurble = carPhys.overrunTimer > 0 && carPhys.throttle < 0.2 ? 2.4 : 0;
      const idleAmt = Math.max(0, 1 - rpmNorm * 4.0) * p.pitchLope + decelBurble;
      this.idleLfo.frequency.setTargetAtTime(
        decelBurble > 0 ? 22 : p.chopHz,
        now,
        0.05
      );
      this.idleLfoGain.gain.setTargetAtTime(idleAmt, now, 0.04);

      // Dynamic exhaust distortion drive & 3 resonant formants
      const driveLevel = p.driveBase + carPhys.throttle * p.driveThr + rpmNorm * p.driveRpm;
      this.driveGain.gain.setTargetAtTime(driveLevel, now, 0.03);

      const lowFreq = p.lowFreqBase + rpmNorm * p.lowFreqSpan;
      const lowGain = p.lowGain;
      const midFreq = p.midFreqBase + rpmNorm * p.midFreqSpan;
      const midGain = p.midGain;
      const highFreq = p.highFreqBase + rpmNorm * p.highFreqSpan + carPhys.throttle * (isV8 ? 160 : 480);
      const highGain =
        (p.highGainBase +
          carPhys.throttle * p.highGainThr +
          rpmNorm * p.highGainRpm +
          vtecBoost * 0.42) *
        (0.14 + 0.86 * thrLoad);

      this.lowFormant.frequency.setTargetAtTime(lowFreq, now, 0.025);
      this.lowFormantGain.gain.setTargetAtTime(lowGain, now, 0.025);
      this.midFormant.frequency.setTargetAtTime(midFreq, now, 0.025);
      this.midFormant.Q.setTargetAtTime(p.midQ, now, 0.03);
      this.midFormantGain.gain.setTargetAtTime(midGain, now, 0.025);
      this.highFormant.frequency.setTargetAtTime(highFreq, now, 0.025);
      this.highFormant.Q.setTargetAtTime(p.highQ, now, 0.03);
      this.highFormantGain.gain.setTargetAtTime(highGain, now, 0.025);

      // Firing-Rate AM Combustion Rasp (+ signature rotary idle brap-brap pulse)
      const raspModHz = Math.max(12, Math.min(420, fireHz * p.raspModMult));
      const raspFilterHz = p.raspFreqBase + rpmNorm * p.raspFreqSpan + this.barkEnv * 380;
      const rotaryIdlePulse =
        isRotary && idleChopGate > 0.1
          ? idleChopGate * (0.09 + 0.08 * Math.sin(now * p.chopHz * Math.PI * 2))
          : 0;
      const raspGainVal =
        p.raspIdle +
        carPhys.throttle * p.raspThr +
        this.barkEnv * p.raspBark +
        vtecBoost * 0.16 +
        rotaryIdlePulse +
        (decelBurble > 0 ? 0.14 : 0);
      this.raspModOsc.frequency.setTargetAtTime(raspModHz, now, 0.02);
      this.raspFilter.frequency.setTargetAtTime(raspFilterHz, now, 0.025);
      this.raspFilter.Q.setTargetAtTime(p.raspQ, now, 0.03);
      this.raspOutGain.gain.setTargetAtTime(raspGainVal, now, 0.022);

      // Dual-Stage Exhaust Pipe Waveguide Resonator
      const ffDelaySec = Math.max(0.001, Math.min(0.045, p.ffDelayMs / 1000));
      const pipeDelaySec = Math.max(0.0034, Math.min(0.045, p.pipeDelayMs / 1000));
      const pipeDampHz = Math.min(4800, p.pipeDampHz + carPhys.throttle * 380 + vtecBoost * 650);
      const pipeFbVal = Math.min(0.54, p.pipeFb);
      const pipeWetVal = p.pipeWet * (0.72 + 0.28 * carPhys.throttle);
      this.ffPipeDelay.delayTime.setTargetAtTime(ffDelaySec, now, 0.03);
      this.ffPipeDamp.frequency.setTargetAtTime(pipeDampHz, now, 0.03);
      this.ffPipeGain.gain.setTargetAtTime(p.ffGain * (0.75 + 0.25 * carPhys.throttle), now, 0.03);
      this.pipeDelay.delayTime.setTargetAtTime(pipeDelaySec, now, 0.03);
      this.pipeDamp.frequency.setTargetAtTime(pipeDampHz, now, 0.03);
      this.pipeFeedback.gain.setTargetAtTime(pipeFbVal, now, 0.03);
      this.pipeWetGain.gain.setTargetAtTime(pipeWetVal, now, 0.03);

      this.engineTelemetry.soundType = sType;
      this.engineTelemetry.fireHz = fireHz;
      this.engineTelemetry.lowGain = lowGain;
      this.engineTelemetry.highFreq = highFreq;
      this.engineTelemetry.highGain = highGain;
      this.engineTelemetry.pipeDelayMs = p.pipeDelayMs;
      this.engineTelemetry.subCleanGain = subGainVal;
      this.engineTelemetry.singGain = singGainVal;
      this.engineTelemetry.raspGain = raspGainVal;
      this.engineTelemetry.chopDepth = chopDepthVal;

      const shiftDrop = carPhys.shiftTimer > 0 && carPhys.shiftDir >= 0 ? 0.36 : 1.0;
      const fuelCutDrop = carPhys.fuelCutActive && carPhys.fuelCutPulse ? 0.22 : 1.0;
      const launchCutDrop = carPhys.launchControlArmed && carPhys.launchPulse ? 0.36 : 1.0;
      const engVol = isV8
        ? 0.41 + carPhys.throttle * 0.34 + rpmNorm * 0.18
        : isRotary
          ? 0.38 + carPhys.throttle * 0.34 + rpmNorm * 0.22
          : 0.29 + carPhys.throttle * 0.27 + rpmNorm * 0.15;
      const synthEngScale = this.engSamplesReady ? 0.24 : 1.0;
      const synthLoadGate = Math.max(idleZone * 0.65, 0.12 + 0.88 * thrLoad);
      this.engGain.gain.setTargetAtTime(
        engVol * shiftDrop * fuelCutDrop * launchCutDrop * synthEngScale * synthLoadGate,
        now,
        0.024
      );

      const sp = ENGINE_SAMPLE_PROFILES[sType] || ENGINE_SAMPLE_PROFILES.v6_tt;
      const rateBase =
        sp.pitchBase +
        Math.pow(rpmNorm, 0.92) * sp.pitchSpan +
        idleAmt * 0.004 * Math.sin(now * p.chopHz * Math.PI * 2);
      const cl = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
      const idleChopMod = 1 - chopDepthVal * 0.55 * (0.5 + 0.5 * Math.sin(now * p.chopHz * Math.PI * 2));

      // Multi-Band On-Load Real Engine Sample Crossfade (attenuates sharply & muffles on lift-off)
      if (this.engSamplesReady && this.engRealSources) {
        const lowBand = Math.max(0.12, Math.cos(Math.min(1, rpmNorm / 0.62) * Math.PI * 0.5));
        const midBand = Math.sin(Math.max(0, Math.min(1, (rpmNorm - 0.05) / 0.88)) * Math.PI);
        const highBand =
          Math.pow(Math.max(0, Math.min(1, (rpmNorm - 0.28) / 0.72)), 1.15) + vtecBoost * 0.42;

        this.engRealSources.low.playbackRate.setTargetAtTime(cl(rateBase * 0.88, 0.48, 1.85), now, 0.022);
        this.engRealSources.midSport.playbackRate.setTargetAtTime(cl(rateBase * 0.98, 0.55, 2.05), now, 0.022);
        this.engRealSources.midMuscle.playbackRate.setTargetAtTime(cl(rateBase * 0.90, 0.50, 1.90), now, 0.022);
        if (this.engRealSources.steady) {
          this.engRealSources.steady.playbackRate.setTargetAtTime(cl(rateBase * 0.94, 0.56, 1.95), now, 0.022);
        }
        this.engRealSources.high.playbackRate.setTargetAtTime(cl(rateBase * 0.86, 0.52, 2.15), now, 0.022);

        this.engLowGain.gain.setTargetAtTime(lowBand * sp.lowW, now, 0.028);
        this.engMidSportGain.gain.setTargetAtTime(midBand * sp.midSportW, now, 0.028);
        this.engMidMuscleGain.gain.setTargetAtTime(midBand * sp.midMuscleW, now, 0.028);
        if (this.engSteadyGain) {
          this.engSteadyGain.gain.setTargetAtTime(
            (0.55 + 0.45 * midBand + 0.25 * highBand) * (sp.steadyW || 0.58),
            now,
            0.028
          );
        }
        this.engHighGain.gain.setTargetAtTime(highBand * sp.highW, now, 0.028);

        const onLoadEnv =
          idleZone * (this.offLoadSamplesReady ? 0.12 : 0.34) +
          (0.08 + 0.92 * thrLoad) * (0.72 + rpmNorm * 0.32);
        const realEngVol =
          sp.realLevel *
          onLoadEnv *
          shiftDrop *
          fuelCutDrop *
          launchCutDrop *
          idleChopMod;
        this.engRealGain.gain.setTargetAtTime(realEngVol, now, 0.032);

        const openLpHz = sp.lpIdle + (sp.lpRedline - sp.lpIdle) * rpmNorm;
        const closedLpHz = Math.min(620, 360 + rpmNorm * 240);
        const realLpHz = Math.min(
          5400,
          closedLpHz + (openLpHz - closedLpHz) * thrLoad + this.barkEnv * 480 + vtecBoost * 650 * thrLoad
        );
        this.engRealLp.frequency.setTargetAtTime(realLpHz, now, 0.035);

        if (dThr > 0.38 && now >= this.revBarkCooldown) {
          this.playRevBark(sp.barkGain * (0.75 + rpmNorm * 0.45), rateBase);
          this.revBarkCooldown = now + 0.48;
        }

        this.engineTelemetry.samplesReady = true;
        this.engineTelemetry.realVol = realEngVol;
        this.engineTelemetry.realRate = rateBase;
        this.engineTelemetry.realLpHz = realLpHz;
      } else {
        this.engineTelemetry.samplesReady = false;
        this.engineTelemetry.realVol = 0;
        this.engineTelemetry.realLpHz = 0;
      }

      // Dedicated Idle & Hushed Off-Load Engine-Brake Coasting Bus
      if (this.offLoadSamplesReady && this.offLoadSources) {
        const idleRate = cl(0.76 + rpmNorm * 0.68, 0.72, 1.48);
        const choppyRate = cl(0.76 + rpmNorm * 0.64, 0.72, 1.45);
        const decelRate = cl(sp.pitchBase * 0.95 + rpmNorm * sp.pitchSpan * 0.82, 0.58, 1.55);
        const overrunRate = cl(0.74 + rpmNorm * 0.58, 0.68, 1.38);

        this.offLoadSources.idle.playbackRate.setTargetAtTime(idleRate, now, 0.03);
        if (this.offLoadSources.idleChoppy) {
          this.offLoadSources.idleChoppy.playbackRate.setTargetAtTime(choppyRate, now, 0.03);
        }
        this.offLoadSources.decelSport.playbackRate.setTargetAtTime(decelRate, now, 0.03);
        this.offLoadSources.overrun.playbackRate.setTargetAtTime(overrunRate, now, 0.03);

        const choppyW = typeof sp.choppyIdleW === 'number' ? sp.choppyIdleW : 0.50;
        const idleBlendEnv = idleZone * 0.84 + offLoadCoast * 0.40;
        this.engIdleGain.gain.setTargetAtTime((1 - choppyW) * idleBlendEnv, now, 0.035);
        if (this.engIdleChoppyGain) {
          this.engIdleChoppyGain.gain.setTargetAtTime(choppyW * idleBlendEnv, now, 0.035);
        }
        this.engDecelSportGain.gain.setTargetAtTime(offLoadCoast * (isV8 ? 0.24 : 0.52), now, 0.035);
        const richOverrunStyle =
          this.popcornStyle === 'v8_thunder' ||
          this.popcornStyle === 'rotary_gunshot' ||
          this.popcornStyle === 'n_machinegun' ||
          this.popcornStyle === 'rally_antilag';
        const overrunActive =
          carPhys.overrunTimer > 0 ? (richOverrunStyle ? 0.26 : 0.16) : 0.08;
        this.engOverrunGain.gain.setTargetAtTime(offLoadCoast * overrunActive, now, 0.035);

        const offLoadMasterVol =
          (idleZone * 0.34 + offLoadCoast * (0.20 + rpmNorm * 0.10)) *
          shiftDrop *
          fuelCutDrop *
          idleChopMod;
        this.engOffLoadGain.gain.setTargetAtTime(offLoadMasterVol, now, 0.045);
        this.engOffLoadLp.frequency.setTargetAtTime(
          520 + rpmNorm * 680 + (carPhys.overrunTimer > 0 ? 220 : 0),
          now,
          0.045
        );

        if (dThrDrop > 0.35 && rpmNorm > 0.42 && now >= this.liftWhooshCooldown) {
          this.playLiftOffWhoosh(0.15 + rpmNorm * 0.07, rateBase);
          this.liftWhooshCooldown = now + 0.75;
        }

        this.engineTelemetry.offLoadReady = true;
        this.engineTelemetry.offLoadVol = offLoadMasterVol;
      } else {
        this.engineTelemetry.offLoadReady = false;
        this.engineTelemetry.offLoadVol = 0;
      }

      // Intake roar (extra prominent ITB/VTEC snarl on NA cars)
      const naBoost = def.induction === 'na' ? (isV8 ? 0.95 : 1.45 + vtecBoost * 0.85) : 1.0;
      const intakeVol = carPhys.throttle * (0.045 + rpmNorm * 0.17) * naBoost * shiftDrop;
      this.intakeFilter.frequency.setTargetAtTime(
        isV8 ? 380 + rpmNorm * 720 : 520 + rpmNorm * 1650,
        now,
        0.03
      );
      this.intakeGain.gain.setTargetAtTime(intakeVol, now, 0.025);

      // Supercharger Blower Whine (SC cars only; restrained on V8 so deep V8 rumble dominates)
      if (def.induction === 'supercharger') {
        const scFreq = isV8 ? 760 + rpmNorm * 2200 : 920 + rpmNorm * 3400;
        const scVol = isV8
          ? (0.014 + rpmNorm * 0.042) * (0.28 + carPhys.throttle * 0.72)
          : (0.025 + rpmNorm * 0.075) * (0.38 + carPhys.throttle * 0.68);
        this.scOscA.frequency.setTargetAtTime(scFreq, now, 0.025);
        this.scOscB.frequency.setTargetAtTime(scFreq * 1.495, now, 0.025);
        this.scFilter.frequency.setTargetAtTime(scFreq * 1.15, now, 0.03);
        this.scGain.gain.setTargetAtTime(scVol, now, 0.03);
      } else {
        this.scGain.gain.setTargetAtTime(0.0, now, 0.04);
      }

      // Turbo Spool & Rhythmic Flutter ("stututu") (Turbo cars only)
      if (def.induction === 'turbo') {
        const boost = carPhys.boostPsi || 0;
        const turboVol = boost > 0.14 ? Math.min(0.030, boost * 0.020) : 0;
        this.turboOsc.frequency.setTargetAtTime(1650 + boost * 1550 + rpmNorm * 480, now, 0.035);
        this.turboGain.gain.setTargetAtTime(turboVol, now, 0.035);

        const bov = carPhys.bovPulse || 0;
        const flutterRate = def.id === 'rx7' ? 16 : 13;
        const bovScale = def.id === 'rx7' ? 0.34 : 0.24;
        const flutterChop = 0.55 + 0.45 * Math.sin(now * flutterRate * Math.PI * 2);
        this.bovFilter.frequency.setTargetAtTime(2200 + bov * 1100, now, 0.02);
        this.bovGain.gain.setTargetAtTime(bov * bovScale * flutterChop, now, 0.012);
      } else {
        this.turboGain.gain.setTargetAtTime(0.0, now, 0.04);
        this.bovGain.gain.setTargetAtTime(0.0, now, 0.04);
      }

      // Weight-, Compound-, Speed-Energy-, Load- & Surface-Aware Tire Friction Synthesis
      const speedKmh = carPhys.getSpeedKmh();
      const slipAngleDeg = Math.abs(carPhys.slipAngleDeg || 0);
      const latG = Math.abs(carPhys.latG || 0);
      const longG = Math.abs(carPhys.longG || 0);
      const angleSlip = Math.max(0, Math.min(1, (slipAngleDeg - 3.5) / 19.0));
      const tireSlip = Math.max(
        0,
        Math.min(1, (Math.max(carPhys.rearSlip * 1.18, carPhys.frontSlip * 0.95) - 0.24) / 0.62)
      );
      const edgeLoad = Math.max(0, Math.min(1, (latG - 0.72) / 0.80)) * 0.52;
      const hbAmt = carPhys.handbrakeBlend || 0;
      const hbSlip = hbAmt * Math.max(0, Math.min(1, (speedKmh - 8) / 22));
      const slideAmt = Math.max(angleSlip, tireSlip * 0.90, hbSlip, edgeLoad);
      const launchSpinGate =
        (carPhys.launchBoostTimer || 0) > 0.95 && speedKmh > 3
          ? Math.min(1, ((carPhys.launchBoostTimer || 0) - 0.95) / 0.85) * 0.75
          : 0;
      const lowSpeedGate = Math.max(launchSpinGate, Math.max(0, Math.min(1, (speedKmh - 6) / 18)));
      // Continuous kinetic speed-energy curve: soft at low speed, full presence at high speed
      const speedEnergy = Math.max(
        launchSpinGate * 0.72,
        0.26 + 0.74 * Math.pow(Math.max(0, Math.min(1, (speedKmh - 12) / 160)), 0.80)
      );
      // Physical tire load multiplier from lateral cornering G + longitudinal braking/accel G
      const loadEnergy = 0.58 + 0.56 * Math.max(0, Math.min(1, (latG + longG * 0.40 - 0.25) / 1.35));
      const dynScale = lowSpeedGate * speedEnergy * loadEnergy;

      // Car Weight & Tire Compound Acoustic Signature
      const weightNorm = Math.max(0, Math.min(1, ((def.mass || 1400) - 1040) / 740));
      const compound =
        carPhys.tuning && carPhys.tuning.tireCompound !== undefined ? carPhys.tuning.tireCompound : 1;
      const massPitch = 1.13 - weightNorm * 0.25;
      const massScrubBoost = 0.85 + weightNorm * 0.45;

      let compPitch = 1.0;
      let compSquealGain = 1.12;
      let compQ = 16.5;
      let squealThresh = 0.06;
      let compLoadGroan = 1.0;
      if (compound === 0) {
        // Drift compound: joyful singing high screech even on shallow angles
        compPitch = 1.08;
        compSquealGain = 1.30;
        compQ = 18.5;
        squealThresh = 0.04;
        compLoadGroan = 0.90;
      } else if (compound === 2) {
        // Semi-slick compound: meaty, loaded grip howl
        compPitch = 0.90;
        compSquealGain = 0.96;
        compQ = 14.5;
        squealThresh = 0.08;
        compLoadGroan = 1.18;
      }

      const rawPrimaryHz =
        (980 +
          Math.min(390, speedKmh * 1.85) +
          Math.min(230, slipAngleDeg * 5.0) +
          latG * 72 +
          hbAmt * 210) *
        massPitch *
        compPitch;
      const primaryHz = Math.max(
        760,
        Math.min(2250, carPhys.surface === 'kerb' ? rawPrimaryHz * 1.12 : rawPrimaryHz)
      );

      let scrubVol = 0;
      let squealVol = 0;
      let resBVol = 0;
      let toneVol = 0;
      let sizzleVol = 0;
      let gravelVol = 0;
      let dirtVol = 0;
      let sustainVol = 0;
      let chirpVol = 0;
      let chatterDepth = 0;
      let breathDepth = 0;
      const chatterHz = 15 + Math.min(15, speedKmh * 0.075) + slideAmt * 11 + hbAmt * 6;

      const dSlide = Math.max(0, slideAmt - this.prevSlideAmt);
      this.skidBiteEnv = Math.min(1.0, Math.max(this.skidBiteEnv * 0.88, dSlide * 4.5 + hbAmt * 0.65));
      this.prevSlideAmt = slideAmt;

      const baseSampleRate = Math.max(
        0.72,
        Math.min(
          1.38,
          massPitch *
            compPitch *
            (0.86 + Math.min(0.24, speedKmh / 620) + Math.min(0.14, slipAngleDeg / 180)) *
            (carPhys.surface === 'kerb' ? 1.09 : 1.0)
        )
      );

      let rumbleVol = 0;
      let rumbleFreq = 160;

      if (carPhys.surface !== 'offtrack') {
        const isKerb = carPhys.surface === 'kerb';
        const kerbCadence = isKerb ? 0.62 + 0.38 * Math.sin(now * 62) : 1.0;

        scrubVol =
          slideAmt > 0.05
            ? Math.min(0.14 * speedEnergy, slideAmt * 0.12 * massScrubBoost * compLoadGroan * dynScale)
            : 0;
        const squealNorm =
          slideAmt > squealThresh ? (slideAmt - squealThresh) / (1 - squealThresh) : 0;
        squealVol =
          squealNorm > 0
            ? Math.min(
                0.75,
                Math.pow(squealNorm, 0.90) * 0.62 * compSquealGain * dynScale * kerbCadence
              )
            : 0;
        resBVol =
          squealNorm > 0.05
            ? Math.min(
                0.56,
                Math.pow((squealNorm - 0.05) / 0.95, 0.92) *
                  0.45 *
                  compSquealGain *
                  dynScale *
                  kerbCadence
              )
            : 0;
        toneVol =
          squealNorm > 0.02
            ? Math.min(
                0.36,
                (Math.pow(squealNorm, 0.92) * 0.28 + hbAmt * 0.08) *
                  compSquealGain *
                  dynScale *
                  kerbCadence
              )
            : 0;
        sizzleVol =
          slideAmt > 0.34
            ? Math.min(0.05, ((slideAmt - 0.34) / 0.66) * 0.05 * dynScale)
            : 0;
        chatterDepth =
          slideAmt > 0.05 ? Math.min(0.36, 0.18 + slideAmt * 0.16 + hbAmt * 0.05) : 0;
        breathDepth = slideAmt > 0.08 ? Math.min(0.12, 0.05 + slideAmt * 0.07) : 0;

        sustainVol =
          squealNorm > 0.01
            ? Math.min(
                0.50,
                Math.pow(squealNorm, 1.28) * 0.44 * compSquealGain * dynScale * kerbCadence
              )
            : 0;
        const hardDriftAmt = Math.max(0, (slideAmt - 0.32) / 0.68);
        const chirpDrive = Math.min(
          1.0,
          hardDriftAmt * 0.78 + this.skidBiteEnv * 0.45 + hbAmt * 0.42 + launchSpinGate * 0.65
        );
        chirpVol =
          chirpDrive > 0.05 && (squealNorm > 0.03 || launchSpinGate > 0)
            ? Math.min(
                0.38,
                Math.pow(chirpDrive, 1.25) * 0.34 * compSquealGain * dynScale * kerbCadence
              )
            : 0;

        if (carPhys.absActive) {
          const absPulse = 0.72 + 0.28 * Math.sin(carPhys.absPhase || 0);
          const absScrub =
            (carPhys.absIntensity || 0) * 0.12 * massScrubBoost * lowSpeedGate * speedEnergy * absPulse;
          const absSqueal =
            (carPhys.absIntensity || 0) * 0.26 * compSquealGain * lowSpeedGate * speedEnergy * absPulse;
          scrubVol = Math.min(0.14, Math.max(scrubVol, absScrub));
          squealVol = Math.min(0.75, Math.max(squealVol, absSqueal));
          resBVol = Math.min(0.56, Math.max(resBVol, absSqueal * 0.72));
          toneVol = Math.min(0.36, Math.max(toneVol, absSqueal * 0.42));
          sustainVol = Math.min(0.50, Math.max(sustainVol, absSqueal * 0.46));
          chirpVol = Math.min(0.38, Math.max(chirpVol, absSqueal * 0.62));
          chatterDepth = Math.max(chatterDepth, 0.24);
        }

        if (this.skidSamplesReady) {
          // Real skid samples handle all tonal screech without competing synth buzz
          squealVol = 0;
          resBVol = 0;
          toneVol = 0;
          sizzleVol *= 0.22;
          chatterDepth = 0;
          breathDepth = 0;
          if (this.skidSustainSrc) {
            this.skidSustainSrc.playbackRate.setTargetAtTime(baseSampleRate, now, 0.035);
          }
          if (this.skidChirpSrc) {
            const chirpRate = Math.min(1.42, baseSampleRate * (0.94 + hbAmt * 0.12 + slideAmt * 0.08));
            this.skidChirpSrc.playbackRate.setTargetAtTime(chirpRate, now, 0.035);
          }
          if (this.skidSustainLp) {
            this.skidSustainLp.frequency.setTargetAtTime(
              1650 + Math.min(1300, slideAmt * 850 + speedEnergy * 450),
              now,
              0.04
            );
          }
          if (this.skidChirpLp) {
            this.skidChirpLp.frequency.setTargetAtTime(
              1950 + Math.min(1250, slideAmt * 750 + speedEnergy * 420 + hbAmt * 200),
              now,
              0.04
            );
          }
        }

        this.scrubFilter.frequency.setTargetAtTime(
          (340 + Math.min(280, speedKmh * 1.25)) * massPitch,
          now,
          0.035
        );
        this.squealFilter.frequency.setTargetAtTime(primaryHz, now, 0.025);
        this.squealFilter.Q.setTargetAtTime(compQ, now, 0.04);
        this.squealResBFilter.frequency.setTargetAtTime(
          Math.max(820, Math.min(3400, primaryHz * 1.48)),
          now,
          0.025
        );
        this.squealResBFilter.Q.setTargetAtTime(compQ + 2.5, now, 0.04);

        this.tireOscA.frequency.setTargetAtTime(primaryHz, now, 0.022);
        this.tireOscB.frequency.setTargetAtTime(primaryHz * 1.495, now, 0.022);
        this.tireOscC.frequency.setTargetAtTime(primaryHz * 2.02, now, 0.022);
        this.tireLfo.frequency.setTargetAtTime(18 + slideAmt * 16 + hbAmt * 5, now, 0.04);
        this.tireLfoGain.gain.setTargetAtTime(28 + slideAmt * 48 + hbAmt * 18, now, 0.04);
        this.tireToneFilter.frequency.setTargetAtTime(
          Math.min(3900, primaryHz * 2.15 + slideAmt * 450),
          now,
          0.025
        );
        this.sizzleFilter.frequency.setTargetAtTime(
          2350 + Math.min(1250, speedKmh * 4.5) + hbAmt * 220,
          now,
          0.035
        );

        if (isKerb && speedKmh > 18) {
          const kPulse = 0.52 + 0.48 * Math.sin(now * (42 + speedKmh * 0.25));
          rumbleVol = Math.min(0.28, (speedKmh / 135) * 0.24 * massScrubBoost) * kPulse;
          rumbleFreq = 165 + Math.min(60, speedKmh * 0.25);
        }
      } else {
        // Off-track dirt / grass / gravel trap: mute asphalt squeal and play real dirt crunch + subtle low spray
        const gravelSpeedGate = Math.max(0, Math.min(1, (speedKmh - 6) / 18));
        const gravelFlutter = 0.72 + 0.28 * Math.sin(now * 34 + speedKmh * 0.1);
        const dirtSpeedEnergy =
          0.34 + 0.66 * Math.pow(Math.max(0, Math.min(1, (speedKmh - 8) / 110)), 0.82);
        dirtVol = Math.min(
          0.56,
          (0.18 + slideAmt * 0.34) * gravelSpeedGate * dirtSpeedEnergy * massScrubBoost
        );
        gravelVol = Math.min(
          0.44,
          (0.14 + slideAmt * 0.28) * gravelSpeedGate * gravelFlutter * massScrubBoost
        );
        if (this.dirtSampleReady) {
          gravelVol *= 0.16;
          if (this.dirtSrc) {
            const dirtRate = 0.76 + Math.min(0.52, speedKmh / 170) + slideAmt * 0.14;
            this.dirtSrc.playbackRate.setTargetAtTime(dirtRate, now, 0.035);
          }
          if (this.dirtLp) {
            this.dirtLp.frequency.setTargetAtTime(
              2100 + Math.min(2200, speedKmh * 14) + slideAmt * 650,
              now,
              0.035
            );
          }
        }
        scrubVol = Math.min(0.20, (0.05 + slideAmt * 0.14) * gravelSpeedGate * dirtSpeedEnergy * massScrubBoost);
        rumbleVol = speedKmh > 10 ? Math.min(0.28, (speedKmh / 100) * 0.26 * massScrubBoost) : 0;
        rumbleFreq = 240;

        this.scrubFilter.frequency.setTargetAtTime(290, now, 0.035);
        this.gravelFilter.frequency.setTargetAtTime(
          1050 + Math.min(800, speedKmh * 10) + slideAmt * 550,
          now,
          0.03
        );
      }

      this.tireChatterLfo.frequency.setTargetAtTime(chatterHz, now, 0.03);
      this.tireChatterDepth.gain.setTargetAtTime(chatterDepth, now, 0.03);
      this.tireBreathDepth.gain.setTargetAtTime(breathDepth, now, 0.04);

      this.scrubGain.gain.setTargetAtTime(scrubVol, now, 0.03);
      this.squealGain.gain.setTargetAtTime(squealVol, now, 0.025);
      this.squealResBGain.gain.setTargetAtTime(resBVol, now, 0.025);
      this.tireToneGain.gain.setTargetAtTime(toneVol, now, 0.022);
      this.sizzleGain.gain.setTargetAtTime(sizzleVol, now, 0.03);
      this.gravelGain.gain.setTargetAtTime(gravelVol, now, 0.03);
      if (this.skidSustainGain) {
        this.skidSustainGain.gain.setTargetAtTime(this.skidSamplesReady ? sustainVol : 0, now, 0.048);
      }
      if (this.skidChirpGain) {
        this.skidChirpGain.gain.setTargetAtTime(this.skidSamplesReady ? chirpVol : 0, now, 0.038);
      }
      if (this.dirtSampleGain) {
        this.dirtSampleGain.gain.setTargetAtTime(this.dirtSampleReady ? dirtVol : 0, now, 0.04);
      }

      this.tireTelemetry.slideAmt = slideAmt;
      this.tireTelemetry.speedGate = lowSpeedGate;
      this.tireTelemetry.scrubVol = scrubVol;
      this.tireTelemetry.squealVol = squealVol;
      this.tireTelemetry.toneVol = toneVol;
      this.tireTelemetry.sizzleVol = sizzleVol;
      this.tireTelemetry.gravelVol = gravelVol;
      this.tireTelemetry.toneHz = primaryHz;
      this.tireTelemetry.chatterDepth = chatterDepth;
      this.tireTelemetry.tireBusGain = this.tireBus ? this.tireBus.gain.value : 1.32;
      this.tireTelemetry.samplesReady = this.skidSamplesReady;
      this.tireTelemetry.sustainVol = this.skidSamplesReady ? sustainVol : 0;
      this.tireTelemetry.chirpVol = this.skidSamplesReady ? chirpVol : 0;
      this.tireTelemetry.sampleRate = baseSampleRate;
      this.tireTelemetry.dirtSampleReady = this.dirtSampleReady;
      this.tireTelemetry.dirtVol = this.dirtSampleReady ? dirtVol : 0;
      this.tireTelemetry.surface = carPhys.surface || 'asphalt';
      this.tireTelemetry.weightNorm = weightNorm;
      this.tireTelemetry.compound = compound;

      this.kerbFilter.frequency.setTargetAtTime(rumbleFreq, now, 0.04);
      this.kerbGain.gain.setTargetAtTime(rumbleVol, now, 0.04);

      // Smooth high-speed wind & airflow presence (audible on lift-off at speed)
      const windFrac = speedKmh > 65 ? Math.max(0, Math.min(1, (speedKmh - 65) / 185)) : 0;
      const windVol = Math.pow(windFrac, 1.15) * 0.22;
      this.windFilter.frequency.setTargetAtTime(380 + windFrac * 380, now, 0.06);
      this.windGain.gain.setTargetAtTime(windVol, now, 0.06);
    }
  }

  ApexGP.Audio = {
    SoundEngine,
    _lastInstance: null
  };
})();
