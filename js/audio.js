(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});

  function autoDisconnect(node, chainNodes) {
    if (!node) return;
    node.onended = () => {
      try { node.disconnect(); } catch (e) {}
      if (chainNodes) {
        for (let i = 0; i < chainNodes.length; i++) {
          try { if (chainNodes[i]) chainNodes[i].disconnect(); } catch (e) {}
        }
      }
      node.onended = null;
    };
  }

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

  function createPinkNoiseBuffer(ctx, seconds) {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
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

  function buildPhaseAlignedLoopBuffer(ctx, rawBuf, startSec, endSec, fadeSec, targetPeak) {
    const sr = rawBuf.sampleRate;
    const chCount = Math.min(2, rawBuf.numberOfChannels || 1);
    const totalLen = rawBuf.length;
    const startIdx = Math.max(0, Math.min(totalLen - 256, Math.floor((startSec || 0) * sr)));
    const rawEndIdx = endSec ? Math.min(totalLen, Math.floor(endSec * sr)) : totalLen;
    const baseSpan = Math.max(128, Math.min(totalLen - startIdx, Math.max(Math.floor(sr * 0.25), rawEndIdx - startIdx)));
    const fadeSamples = Math.max(8, Math.min(Math.floor(baseSpan * 0.30), Math.floor((fadeSec || 0.14) * sr)));
    const baseLoopLen = Math.max(64, baseSpan - fadeSamples);

    const ch0 = rawBuf.getChannelData(0);
    const searchRad = Math.floor(sr * 0.05);
    const minCandLen = Math.max(64, Math.floor(baseSpan * 0.5));
    const maxCandLen = Math.min(totalLen - startIdx - fadeSamples - 1, baseLoopLen + searchRad);
    const loCand = Math.max(minCandLen, baseLoopLen - searchRad);
    const corrWin = Math.max(16, Math.min(fadeSamples, Math.floor(sr * 0.12)));

    let bestLen = Math.max(loCand, Math.min(maxCandLen, baseLoopLen));
    let bestCorr = -Infinity;
    const evalCand = (candLen) => {
      let dot = 0;
      let eHead = 0;
      let eTail = 0;
      for (let i = 0; i < corrWin; i++) {
        const h = ch0[startIdx + i];
        const t = ch0[startIdx + candLen + i];
        dot += h * t;
        eHead += h * h;
        eTail += t * t;
      }
      return dot / Math.sqrt(eHead * eTail + 1e-12);
    };

    for (let cand = loCand; cand <= maxCandLen; cand += 2) {
      const r = evalCand(cand);
      if (r > bestCorr) {
        bestCorr = r;
        bestLen = cand;
      }
    }
    const refineLo = Math.max(loCand, bestLen - 2);
    const refineHi = Math.min(maxCandLen, bestLen + 2);
    for (let cand = refineLo; cand <= refineHi; cand++) {
      const r = evalCand(cand);
      if (r > bestCorr) {
        bestCorr = r;
        bestLen = cand;
      }
    }

    const loopLen = bestLen;
    const outBuf = ctx.createBuffer(chCount, loopLen, sr);
    let peak = 0.0001;
    for (let ch = 0; ch < chCount; ch++) {
      const src = rawBuf.getChannelData(Math.min(ch, rawBuf.numberOfChannels - 1));
      const dst = outBuf.getChannelData(ch);
      for (let i = 0; i < loopLen; i++) {
        let sample = src[Math.min(totalLen - 1, startIdx + i)];
        if (i < fadeSamples) {
          const u = 0.5 - 0.5 * Math.cos(Math.PI * (i / fadeSamples));
          const tailIdx = Math.min(totalLen - 1, startIdx + loopLen + i);
          sample = src[tailIdx] * (1 - u) + sample * u;
        }
        dst[i] = sample;
        const a = Math.abs(sample);
        if (a > peak) peak = a;
      }
    }
    const desiredPeak = typeof targetPeak === 'number' ? targetPeak : 0.80;
    const norm = Math.min(3.0, desiredPeak / peak);
    for (let ch = 0; ch < chCount; ch++) {
      const dst = outBuf.getChannelData(ch);
      for (let i = 0; i < loopLen; i++) {
        dst[i] *= norm;
      }
    }
    return outBuf;
  }

  let audioBundlePromise = null;

  function ensureAudioBundleLoaded() {
    if (ApexGP.AudioBundle) return Promise.resolve(ApexGP.AudioBundle);
    if (audioBundlePromise) return audioBundlePromise;
    if (typeof document === 'undefined') {
      return Promise.reject(new Error('Document unavailable for audio bundle'));
    }
    audioBundlePromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = './assets/audio/audio-bundle.js';
      script.async = true;
      script.onload = () => {
        if (ApexGP.AudioBundle) {
          resolve(ApexGP.AudioBundle);
        } else {
          audioBundlePromise = null;
          reject(new Error('Audio bundle loaded without ApexGP.AudioBundle'));
        }
      };
      script.onerror = () => {
        audioBundlePromise = null;
        reject(new Error('Failed to load ./assets/audio/audio-bundle.js'));
      };
      (document.head || document.body || document.documentElement).appendChild(script);
    });
    return audioBundlePromise;
  }

  function decodeBase64ToArrayBuffer(b64) {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  }

  function decodeFromAudioBundle(ctx, url) {
    return ensureAudioBundleLoaded().then((bundle) => {
      const b64 = bundle && bundle[url];
      if (!b64) throw new Error('Missing audio bundle entry: ' + url);
      return ctx.decodeAudioData(decodeBase64ToArrayBuffer(b64));
    });
  }

  if (
    typeof window !== 'undefined' &&
    window.location &&
    window.location.protocol === 'file:' &&
    typeof document !== 'undefined'
  ) {
    ensureAudioBundleLoaded().catch(() => {});
  }

  function fetchDecodeAudio(ctx, url) {
    const isFileProtocol =
      typeof window !== 'undefined' &&
      window.location &&
      window.location.protocol === 'file:';
    if (isFileProtocol || typeof fetch !== 'function') {
      return decodeFromAudioBundle(ctx, url);
    }
    return fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.arrayBuffer();
      })
      .then((ab) => ctx.decodeAudioData(ab))
      .catch(() => decodeFromAudioBundle(ctx, url));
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

  const VOLUME_STORAGE_KEY = 'apex_circuit_volume_v1';
  const MIXER_STORAGE_KEY = 'apex_circuit_volume_mixer_v2';
  const isMobileAudioEnv = () =>
    typeof window !== 'undefined' &&
    !!(
      window.APEX_MOBILE ||
      window.ApexAndroidBridge ||
      /Android|iPhone|iPad|iPod/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '')
    );

  // Sound Engine 2.0 (4.0v): all 15 cars (including EV ioniq6n evMode) supported when ApexCombustionDSP is loaded
  function getDspModule() {
    return (typeof window !== 'undefined' && window.ApexCombustionDSP) ? window.ApexCombustionDSP : null;
  }

  function isDspCarId(carId) {
    if (!carId) return false;
    const dsp = getDspModule();
    if (!dsp || !Array.isArray(dsp.DSP_CAR_IDS) || !dsp.PRESETS) return false;
    return dsp.DSP_CAR_IDS.indexOf(carId) !== -1 && !!dsp.PRESETS[carId];
  }

  function resolveEngineVersion(prof, carId) {
    if (prof && (prof.engineVersion === '1.0' || prof.engineVersion === '2.0')) {
      return prof.engineVersion;
    }
    const live = ApexGP.DualSoundConfig && carId && ApexGP.DualSoundConfig[carId];
    if (live && (live.engineVersion === '1.0' || live.engineVersion === '2.0')) {
      return live.engineVersion;
    }
    return isDspCarId(carId) ? '2.0' : '1.0';
  }

  function resolveDsp2Config(prof, preset) {
    const pd = (preset && preset.defaults) || {};
    const d2 = (prof && prof.dsp2 && typeof prof.dsp2 === 'object') ? prof.dsp2 : {};
    const num = (v, fb, lo, hi) => {
      const n = (typeof v === 'number' && isFinite(v)) ? v : (typeof fb === 'number' && isFinite(fb) ? fb : lo);
      return Math.max(lo, Math.min(hi, n));
    };
    const rawMode = d2.spaceMode || pd.spaceMode || 'open';
    const spaceMode = (rawMode === 'underpass' || rawMode === 'tunnel') ? rawMode : 'open';
    const wallReflectAuto = typeof d2.wallReflectAuto === 'boolean'
      ? d2.wallReflectAuto
      : (typeof pd.wallReflectAuto === 'boolean' ? pd.wallReflectAuto : false);
    const presetStereoW = (preset && typeof preset.stereoWidth === 'number') ? preset.stereoWidth : 0.16;
    const presetExoticS = (preset && typeof preset.exoticScream === 'number') ? preset.exoticScream : 0.2;
    return {
      masterVol: num(d2.masterVol, typeof pd.masterVol === 'number' ? pd.masterVol : 0.95, 0.0, 1.25),
      rasp: num(d2.rasp, typeof pd.rasp === 'number' ? pd.rasp : 0.5, 0.0, 1.0),
      drive: num(d2.drive, typeof pd.drive === 'number' ? pd.drive : 0.5, 0.1, 1.0),
      grit: num(d2.grit, typeof pd.grit === 'number' ? pd.grit : 0.3, 0.0, 1.0),
      pipeRes: num(d2.pipeRes, typeof pd.pipeRes === 'number' ? pd.pipeRes : 0.5, 0.0, 0.95),
      subBody: num(d2.subBody, typeof pd.subBody === 'number' ? pd.subBody : 0.5, 0.0, 1.25),
      airRush: num(d2.airRush, typeof pd.airRush === 'number' ? pd.airRush : 0.3, 0.0, 1.25),
      reverbWet: num(d2.reverbWet, typeof pd.reverbWet === 'number' ? pd.reverbWet : 0.22, 0.0, 1.0),
      popVol: num(d2.popVol, typeof pd.popVol === 'number' ? pd.popVol : 0.9, 0.0, 1.45),
      popFreq: num(d2.popFreq, typeof pd.popFreq === 'number' ? pd.popFreq : 0.9, 0.0, 1.45),
      shiftCut: num(d2.shiftCut, typeof pd.shiftCut === 'number' ? pd.shiftCut : 0.95, 0.0, 1.35),
      idleGain: num(d2.idleGain, typeof pd.idleGain === 'number' ? pd.idleGain : 1.05, 0.0, 1.5),
      pitchSemis: num(d2.pitchSemis, 0.0, -12.0, 12.0),
      idlePitchSemis: num(d2.idlePitchSemis, 0.0, -12.0, 12.0),
      idleRpmOffset: num(d2.idleRpmOffset, 0.0, -250.0, 400.0),
      exoticScream: num(d2.exoticScream, presetExoticS, 0.0, 1.5),
      toneOpen: num(d2.toneOpen, 1.0, 0.5, 1.6),
      formantLow: num(d2.formantLow, 1.0, 0.3, 1.8),
      formantMid: num(d2.formantMid, 1.0, 0.3, 1.8),
      formantHigh: num(d2.formantHigh, 1.0, 0.3, 1.8),
      popPitchSemis: num(d2.popPitchSemis, 0.0, -8.0, 8.0),
      revLpHz: num(d2.revLpHz, 9500.0, 1800.0, 10000.0),
      stereoWidth: num(d2.stereoWidth, presetStereoW, 0.05, 0.45),
      spaceMode,
      wallReflectAuto,
      dspGain: num(d2.dspGain, typeof pd.dspGain === 'number' ? pd.dspGain : 0.40, 0.12, 0.85)
    };
  }

  // 4.5v AAA Transmission Audio Sync: resolve gearbox personality with safe fallback from car def
  const VALID_SHIFT_FEELS = {
    dct_race: true,
    dct_sport: true,
    at_muscle: true,
    mt_sport: true,
    mt_rotary: true,
    mt_muscle: true,
    ev_single: true
  };

  function resolveShiftFeelType(carPhys, def) {
    if (carPhys && typeof carPhys.shiftFeelType === 'string' && VALID_SHIFT_FEELS[carPhys.shiftFeelType]) {
      return carPhys.shiftFeelType;
    }
    const id = (def && def.id) || '';
    const ind = (def && def.induction) || '';
    if (id === 'ioniq6n' || ind === 'electric') return 'ev_single';
    if (id === 'gt3' || id === 'huracan') return 'dct_race';
    if (id === 'gtr' || id === 'avante_n' || id === 'a45' || id === 'm4') return 'dct_sport';
    if (id === 'hellcat') return 'at_muscle';
    if (id === 'rx7') return 'mt_rotary';
    if (id === 'boss_v8') return 'mt_muscle';
    return 'mt_sport';
  }

  const SOUND_TEMPLATES = {
    i4_na: {
      fireOrder: 2.0, idleWarmth: 235, idleLope: 0.0, idleInterval: 320, distortion: 24, intakeFreq: 720, mechRatio: 7.4,
      idleOscs: [{ h: 0.5, type: 'triangle', gain: 0.68 }, { h: 1.0, type: 'triangle', gain: 0.94 }, { h: 2.0, type: 'sawtooth', gain: 0.36 }],
      revOscs:  [{ h: 0.5, type: 'triangle', gain: 0.36, detune: 0 }, { h: 1.0, type: 'sawtooth', gain: 0.72, detune: -3 }, { h: 1.0, type: 'sawtooth', gain: 0.62, detune: 4 }, { h: 2.0, type: 'sawtooth', gain: 0.34, detune: 0 }],
      formants: [{ freq: 105, q: 1.8, gain: 0.96 }, { freq: 410, q: 2.3, gain: 0.74 }, { freq: 1480, q: 2.8, gain: 0.52 }]
    },
    boxer4_na: {
      fireOrder: 2.0, idleWarmth: 215, idleLope: 0.14, idleInterval: 340, distortion: 30, intakeFreq: 560, mechRatio: 6.6,
      idleOscs: [{ h: 0.5, type: 'triangle', gain: 0.86 }, { h: 1.0, type: 'triangle', gain: 0.80 }, { h: 1.5, type: 'sawtooth', gain: 0.44 }],
      revOscs:  [{ h: 0.5, type: 'triangle', gain: 0.72, detune: 0 }, { h: 1.0, type: 'sawtooth', gain: 0.62, detune: -6 }, { h: 1.5, type: 'sawtooth', gain: 0.48, detune: 6 }, { h: 2.0, type: 'triangle', gain: 0.30, detune: 0 }],
      formants: [{ freq: 88, q: 2.2, gain: 1.18 }, { freq: 275, q: 2.2, gain: 0.82 }, { freq: 980, q: 2.2, gain: 0.45 }]
    },
    i4_vtec: {
      fireOrder: 2.0, idleWarmth: 265, idleLope: 0.0, idleInterval: 300, distortion: 28, intakeFreq: 860, mechRatio: 8.2, isVtec: true,
      idleOscs: [{ h: 0.5, type: 'triangle', gain: 0.62 }, { h: 1.0, type: 'triangle', gain: 0.92 }, { h: 2.0, type: 'sawtooth', gain: 0.44 }],
      revOscs:  [{ h: 0.5, type: 'triangle', gain: 0.32, detune: 0 }, { h: 1.0, type: 'sawtooth', gain: 0.72, detune: -4 }, { h: 2.0, type: 'sawtooth', gain: 0.54, detune: 5 }, { h: 3.0, type: 'sawtooth', gain: 0.36, detune: -2 }],
      formants: [{ freq: 118, q: 1.9, gain: 0.92 }, { freq: 520, q: 2.6, gain: 0.84 }, { freq: 1920, q: 3.1, gain: 0.74 }]
    },
    boxer4_t: {
      fireOrder: 2.0, idleWarmth: 210, idleLope: 0.16, idleInterval: 340, distortion: 36, intakeFreq: 540, mechRatio: 6.5,
      idleOscs: [{ h: 0.5, type: 'triangle', gain: 0.90 }, { h: 1.0, type: 'triangle', gain: 0.82 }, { h: 1.5, type: 'sawtooth', gain: 0.48 }],
      revOscs:  [{ h: 0.5, type: 'triangle', gain: 0.78, detune: 0 }, { h: 1.0, type: 'sawtooth', gain: 0.62, detune: -7 }, { h: 1.5, type: 'sawtooth', gain: 0.50, detune: 7 }, { h: 2.0, type: 'triangle', gain: 0.32, detune: 0 }],
      formants: [{ freq: 84, q: 2.3, gain: 1.26 }, { freq: 260, q: 2.2, gain: 0.85 }, { freq: 940, q: 2.2, gain: 0.45 }]
    },
    i4_n: {
      fireOrder: 2.0, idleWarmth: 245, idleLope: 0.06, idleInterval: 320, distortion: 32, intakeFreq: 760, mechRatio: 7.8,
      idleOscs: [{ h: 0.5, type: 'triangle', gain: 0.78 }, { h: 1.0, type: 'triangle', gain: 0.94 }, { h: 2.0, type: 'sawtooth', gain: 0.44 }],
      revOscs:  [{ h: 0.5, type: 'triangle', gain: 0.48, detune: 0 }, { h: 1.0, type: 'sawtooth', gain: 0.72, detune: -5 }, { h: 1.5, type: 'sawtooth', gain: 0.42, detune: 6 }, { h: 2.0, type: 'sawtooth', gain: 0.38, detune: 0 }],
      formants: [{ freq: 96, q: 2.0, gain: 1.14 }, { freq: 385, q: 2.3, gain: 0.80 }, { freq: 1320, q: 2.7, gain: 0.56 }]
    },
    i4_amg: {
      fireOrder: 2.0, idleWarmth: 220, idleLope: 0.10, idleInterval: 340, distortion: 37, intakeFreq: 690, mechRatio: 7.2,
      idleOscs: [{ h: 0.5, type: 'triangle', gain: 0.88 }, { h: 1.0, type: 'triangle', gain: 0.92 }, { h: 1.5, type: 'sawtooth', gain: 0.36 }, { h: 2.0, type: 'sawtooth', gain: 0.38 }],
      revOscs:  [{ h: 0.5, type: 'triangle', gain: 0.64, detune: -3 }, { h: 1.0, type: 'sawtooth', gain: 0.76, detune: -6 }, { h: 1.5, type: 'sawtooth', gain: 0.48, detune: 6 }, { h: 2.0, type: 'sawtooth', gain: 0.36, detune: 0 }],
      formants: [{ freq: 86, q: 2.1, gain: 1.28 }, { freq: 320, q: 2.2, gain: 0.88 }, { freq: 1180, q: 2.5, gain: 0.54 }]
    },
    rotary_t: {
      fireOrder: 3.0, idleWarmth: 315, idleLope: 0.18, idleInterval: 290, distortion: 35, intakeFreq: 1180, mechRatio: 9.2,
      idleOscs: [{ h: 0.5, type: 'triangle', gain: 0.66 }, { h: 1.0, type: 'triangle', gain: 0.92 }, { h: 2.0, type: 'sawtooth', gain: 0.48 }],
      revOscs:  [{ h: 0.5, type: 'triangle', gain: 0.40, detune: 0 }, { h: 1.0, type: 'sawtooth', gain: 0.68, detune: -6 }, { h: 1.0, type: 'square', gain: 0.45, detune: 6 }, { h: 2.0, type: 'sawtooth', gain: 0.52, detune: -3 }, { h: 3.0, type: 'sawtooth', gain: 0.38, detune: 4 }],
      formants: [{ freq: 185, q: 1.9, gain: 0.84 }, { freq: 860, q: 3.3, gain: 1.02 }, { freq: 2320, q: 3.4, gain: 0.90 }]
    },
    v6_sc: {
      fireOrder: 3.0, idleWarmth: 250, idleLope: 0.04, idleInterval: 320, distortion: 30, intakeFreq: 820, mechRatio: 8.4,
      idleOscs: [{ h: 0.5, type: 'triangle', gain: 0.76 }, { h: 1.0, type: 'triangle', gain: 0.90 }, { h: 1.5, type: 'sawtooth', gain: 0.38 }],
      revOscs:  [{ h: 0.5, type: 'triangle', gain: 0.46, detune: 0 }, { h: 1.0, type: 'sawtooth', gain: 0.72, detune: -5 }, { h: 1.5, type: 'sawtooth', gain: 0.48, detune: 5 }, { h: 2.0, type: 'sawtooth', gain: 0.38, detune: 0 }],
      formants: [{ freq: 110, q: 2.0, gain: 1.06 }, { freq: 440, q: 2.4, gain: 0.84 }, { freq: 1580, q: 2.8, gain: 0.62 }]
    },
    v8_na: {
      fireOrder: 4.0, idleWarmth: 205, idleLope: 0.16, idleInterval: 360, distortion: 40, intakeFreq: 440, mechRatio: 5.5,
      idleOscs: [{ h: 0.5, type: 'triangle', gain: 0.98 }, { h: 1.0, type: 'triangle', gain: 0.86 }, { h: 1.5, type: 'sawtooth', gain: 0.46 }],
      revOscs:  [{ h: 0.5, type: 'sawtooth', gain: 0.86, detune: -5 }, { h: 1.0, type: 'sawtooth', gain: 0.72, detune: 6 }, { h: 1.5, type: 'sawtooth', gain: 0.42, detune: -4 }, { h: 2.0, type: 'triangle', gain: 0.34, detune: 4 }],
      formants: [{ freq: 76, q: 2.1, gain: 1.48 }, { freq: 225, q: 2.1, gain: 0.94 }, { freq: 810, q: 2.0, gain: 0.48 }]
    },
    i6_tt: {
      fireOrder: 3.0, idleWarmth: 245, idleLope: 0.0, idleInterval: 320, distortion: 30, intakeFreq: 780, mechRatio: 7.8,
      idleOscs: [{ h: 0.5, type: 'triangle', gain: 0.74 }, { h: 1.0, type: 'triangle', gain: 0.92 }, { h: 2.0, type: 'sawtooth', gain: 0.38 }],
      revOscs:  [{ h: 0.5, type: 'triangle', gain: 0.42, detune: 0 }, { h: 1.0, type: 'sawtooth', gain: 0.74, detune: -4 }, { h: 1.0, type: 'sawtooth', gain: 0.64, detune: 4 }, { h: 2.0, type: 'sawtooth', gain: 0.42, detune: 0 }],
      formants: [{ freq: 102, q: 2.0, gain: 1.12 }, { freq: 410, q: 2.5, gain: 0.84 }, { freq: 1460, q: 2.8, gain: 0.58 }]
    },
    flat6_na: {
      fireOrder: 3.0, idleWarmth: 280, idleLope: 0.04, idleInterval: 300, distortion: 30, intakeFreq: 1080, mechRatio: 9.4,
      idleOscs: [{ h: 0.5, type: 'triangle', gain: 0.70 }, { h: 1.0, type: 'triangle', gain: 0.90 }, { h: 1.5, type: 'sawtooth', gain: 0.46 }],
      revOscs:  [{ h: 0.5, type: 'triangle', gain: 0.40, detune: 0 }, { h: 1.0, type: 'sawtooth', gain: 0.72, detune: -6 }, { h: 1.5, type: 'sawtooth', gain: 0.62, detune: 6 }, { h: 2.0, type: 'sawtooth', gain: 0.48, detune: -3 }],
      formants: [{ freq: 145, q: 2.0, gain: 0.96 }, { freq: 680, q: 2.9, gain: 0.96 }, { freq: 2150, q: 3.1, gain: 0.86 }]
    },
    v6_tt: {
      fireOrder: 3.0, idleWarmth: 230, idleLope: 0.04, idleInterval: 330, distortion: 34, intakeFreq: 720, mechRatio: 7.4,
      idleOscs: [{ h: 0.5, type: 'triangle', gain: 0.82 }, { h: 1.0, type: 'triangle', gain: 0.90 }, { h: 1.5, type: 'sawtooth', gain: 0.42 }],
      revOscs:  [{ h: 0.5, type: 'triangle', gain: 0.54, detune: 0 }, { h: 1.0, type: 'sawtooth', gain: 0.72, detune: -6 }, { h: 1.5, type: 'sawtooth', gain: 0.48, detune: 6 }, { h: 2.0, type: 'sawtooth', gain: 0.36, detune: 0 }],
      formants: [{ freq: 94, q: 2.1, gain: 1.18 }, { freq: 350, q: 2.3, gain: 0.84 }, { freq: 1280, q: 2.6, gain: 0.54 }]
    },
    v10_na: {
      fireOrder: 5.0, idleWarmth: 295, idleLope: 0.0, idleInterval: 290, distortion: 28, intakeFreq: 1320, mechRatio: 10.4,
      idleOscs: [{ h: 0.5, type: 'triangle', gain: 0.68 }, { h: 1.0, type: 'triangle', gain: 0.88 }, { h: 2.0, type: 'sawtooth', gain: 0.46 }],
      revOscs:  [{ h: 0.5, type: 'triangle', gain: 0.38, detune: 0 }, { h: 1.0, type: 'sawtooth', gain: 0.74, detune: -8 }, { h: 1.0, type: 'sawtooth', gain: 0.72, detune: 8 }, { h: 1.5, type: 'triangle', gain: 0.48, detune: 4 }, { h: 2.0, type: 'sawtooth', gain: 0.52, detune: -5 }],
      formants: [{ freq: 195, q: 2.0, gain: 0.88 }, { freq: 1040, q: 3.1, gain: 1.00 }, { freq: 2600, q: 3.0, gain: 1.12 }]
    },
    v8_sc: {
      fireOrder: 4.0, idleWarmth: 195, idleLope: 0.18, idleInterval: 370, distortion: 44, intakeFreq: 420, mechRatio: 5.4,
      idleOscs: [{ h: 0.5, type: 'triangle', gain: 1.00 }, { h: 1.0, type: 'triangle', gain: 0.88 }, { h: 1.5, type: 'sawtooth', gain: 0.50 }],
      revOscs:  [{ h: 0.5, type: 'sawtooth', gain: 0.90, detune: -5 }, { h: 1.0, type: 'sawtooth', gain: 0.74, detune: 6 }, { h: 1.5, type: 'sawtooth', gain: 0.44, detune: -4 }, { h: 2.0, type: 'triangle', gain: 0.34, detune: 4 }],
      formants: [{ freq: 72, q: 2.1, gain: 1.54 }, { freq: 215, q: 2.1, gain: 0.96 }, { freq: 760, q: 2.0, gain: 0.48 }]
    },
    ev_n_active: {
      fireOrder: 2.4, idleWarmth: 440, idleLope: 0.0, idleInterval: 600, distortion: 6, intakeFreq: 1650, mechRatio: 14.0,
      idleOscs: [{ h: 0.5, type: 'triangle', gain: 0.58 }, { h: 1.0, type: 'sine', gain: 0.48 }, { h: 1.5, type: 'sine', gain: 0.28 }],
      revOscs:  [{ h: 0.5, type: 'triangle', gain: 0.96, detune: 0 }, { h: 1.0, type: 'sawtooth', gain: 0.62, detune: -6 }, { h: 1.0, type: 'triangle', gain: 0.80, detune: 7 }, { h: 1.5, type: 'triangle', gain: 0.64, detune: -4 }, { h: 2.0, type: 'sine', gain: 0.46, detune: 5 }],
      formants: [{ freq: 240, q: 1.6, gain: 1.25 }, { freq: 680, q: 2.0, gain: 1.10 }, { freq: 1850, q: 2.4, gain: 0.92 }]
    }
  };

  const POPCORN_SPECS = {
    n_machinegun:   { midHz: 520, midSpan: 500, snapHz: 2100, thumpHz: 170, dur: 0.055, gain: 1.25, doubleP: 0.72, tripleP: 0.46, gapMs: [46, 74] },
    rotary_gunshot: { midHz: 390, midSpan: 440, snapHz: 1850, thumpHz: 145, dur: 0.088, gain: 1.42, doubleP: 0.56, tripleP: 0.30, gapMs: [62, 98] },
    v8_thunder:     { midHz: 250, midSpan: 280, snapHz: 1100, thumpHz: 118, dur: 0.095, gain: 1.38, doubleP: 0.58, tripleP: 0.28, gapMs: [60, 92] },
    rally_antilag:  { midHz: 480, midSpan: 520, snapHz: 1950, thumpHz: 162, dur: 0.062, gain: 1.28, doubleP: 0.76, tripleP: 0.48, gapMs: [48, 76] },
    turbo_crackle:  { midHz: 410, midSpan: 460, snapHz: 1650, thumpHz: 150, dur: 0.072, gain: 1.20, doubleP: 0.58, tripleP: 0.32, gapMs: [56, 86] },
    exotic_bark:    { midHz: 680, midSpan: 640, snapHz: 2450, thumpHz: 200, dur: 0.052, gain: 1.18, doubleP: 0.54, tripleP: 0.26, gapMs: [48, 72] },
    sc_burble:      { midHz: 320, midSpan: 340, snapHz: 1350, thumpHz: 132, dur: 0.086, gain: 1.14, doubleP: 0.48, tripleP: 0.20, gapMs: [64, 94] },
    na_light:       { midHz: 460, midSpan: 420, snapHz: 1800, thumpHz: 165, dur: 0.058, gain: 0.96, doubleP: 0.34, tripleP: 0.12, gapMs: [62, 92] }
  };

  function makeDualTanhCurve(amt) {
    const n = 2048;
    const c = new Float32Array(n);
    const k = 1 + (amt || 0) / 11;
    for (let i = 0; i < n; i++) {
      c[i] = Math.tanh(((i * 2) / n - 1) * k);
    }
    return c;
  }

  const LIVE_SOUND_KEY = 'apex_circuit_live_sound_v1';
  let _liveSoundCache = null;
  const _deepCloneSound = (o) => JSON.parse(JSON.stringify(o || {}));
  const GIT_SOUND_DEFAULTS = _deepCloneSound(ApexGP.DualSoundConfig || {});
  ApexGP.GitSoundDefaults = _deepCloneSound(GIT_SOUND_DEFAULTS);

  function _deepMergeSound(base, patch) {
    const out = _deepCloneSound(base || {});
    if (!patch || typeof patch !== 'object') return out;
    Object.keys(patch).forEach((k) => {
      const pv = patch[k];
      if (pv === null) {
        delete out[k];
      } else if (pv && typeof pv === 'object' && !Array.isArray(pv) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
        out[k] = _deepMergeSound(out[k], pv);
      } else {
        out[k] = pv;
      }
    });
    return out;
  }

  function loadLiveSoundOverrides() {
    try {
      const raw = localStorage.getItem(LIVE_SOUND_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          _liveSoundCache = parsed;
          ApexGP.DualSoundConfig = Object.assign({}, ApexGP.DualSoundConfig || {}, parsed);
          return parsed;
        }
      }
    } catch (e) {}
    _liveSoundCache = null;
    return null;
  }
  loadLiveSoundOverrides();

  ApexGP.applyCloudSoundConfig = function applyCloudSoundConfig(cloudDiff) {
    loadLiveSoundOverrides();
    const merged = cloudDiff && typeof cloudDiff === 'object'
      ? _deepMergeSound(GIT_SOUND_DEFAULTS, cloudDiff)
      : _deepCloneSound(GIT_SOUND_DEFAULTS);
    ApexGP.DualSoundConfig = merged;
    if (_liveSoundCache) {
      ApexGP.DualSoundConfig = _deepMergeSound(merged, _liveSoundCache);
    }
    return ApexGP.DualSoundConfig;
  };

  function resolveDualProfile(carDef) {
    const id = (carDef && carDef.id) || 'mx5';
    const soundType = (carDef && carDef.soundType) || 'i4_na';
    const cfgMap = _liveSoundCache || ApexGP.DualSoundConfig || {};
    const saved = cfgMap[id] || (ApexGP.DualSoundConfig && ApexGP.DualSoundConfig[id]);
    if (saved) return saved;
    const tpl = SOUND_TEMPLATES[soundType] || SOUND_TEMPLATES.i4_na;
    return {
      id,
      name: (carDef && carDef.name) || id,
      soundType,
      idleSoundType: soundType,
      idleDonor: id,
      induction: (carDef && carDef.induction) || 'na',
      redline: (carDef && carDef.redline) || 7800,
      idle: {
        targetRpm: (carDef && carDef.idleRpm) || 800,
        volume: 1.25,
        body: 1.0,
        pitchSemis: 0,
        warmthHz: tpl.idleWarmth,
        lopeDepth: tpl.idleLope,
        lopeIntervalMs: tpl.idleInterval
      },
      rev: {
        volume: 1.15,
        pitchSemis: 0,
        drive: 1.0,
        toneOpen: 1.0,
        tipIn: 1.0,
        inductionGain: 1.0,
        popcornStyle: (carDef && carDef.popcornStyle) || 'turbo_crackle',
        crackleVolume: 1.2,
        crackleFreq: 0.7,
        mix: { core: 0.85, exhaust: 0.90, intake: 0.75, mech: 0.55, space: 0.35 }
      },
      crossfade: {
        spanRpm: 580,
        curveMode: 'early_rev',
        throttleAssist: 0.42
      }
    };
  }

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.volume = 0.72;
      this.exhaustVolume = 0.88;
      this.sfxVolume = 0.78;
      this.exhaustMuted = false;
      this.sfxMuted = false;
      try {
        const mixerRaw = localStorage.getItem(MIXER_STORAGE_KEY);
        if (mixerRaw) {
          const m = JSON.parse(mixerRaw);
          if (typeof m.master === 'number' && isFinite(m.master)) this.volume = Math.max(0, Math.min(1, m.master));
          if (typeof m.exhaust === 'number' && isFinite(m.exhaust)) this.exhaustVolume = Math.max(0, Math.min(1, m.exhaust));
          if (typeof m.sfx === 'number' && isFinite(m.sfx)) this.sfxVolume = Math.max(0, Math.min(1, m.sfx));
          this.muted = !!m.muted;
          this.exhaustMuted = !!m.exhaustMuted;
          this.sfxMuted = !!m.sfxMuted;
        } else {
          const saved = localStorage.getItem(VOLUME_STORAGE_KEY);
          if (saved !== null) {
            const parsed = Number(saved);
            if (isFinite(parsed)) {
              this.volume = Math.max(0, Math.min(1, parsed));
            }
          }
        }
      } catch (e) {}
      this.initialized = false;
      this.masterGain = null;
      this.exhaustGain = null;
      this.sfxGain = null;
      this.engineComp = null;
      this.engineBus = null;
      this.engineTrim = null;
      this.comp = null;
      this.noiseBuf = null;
      this.whiteNoiseBuf = null;
      this.pinkNoiseBuf = null;
      this.decelCrackleCooldown = 0;
      this._lastAudioTime = 0;
      this.whooshDistAccum = 0;
      this.whooshNextDist = 34;
      this.whooshLastTime = 0;
      this.slipstreamStrength = 0;

      // Active car / dual DSP state
      this.activeCarId = 'mx5';
      this.activeCarDef = null;
      this.soundType = 'i4_na';
      this.popcornStyle = 'na_light';
      this.dualProfile = resolveDualProfile({ id: 'mx5', soundType: 'i4_na' });
      this.dualEngineNodes = [];
      this.dualBuiltCarId = null;
      this.dualBoost = 0;
      this.prevAudioThrottle = 0;
      this.bovFlutterCooldown = 0;
      this.tipInCooldown = 0;

      // Sound Engine 2.0 DSP state (player vehicle only; remote multiplayer stays on legacy oscillators)
      this.dspGraphBuilt = false;
      this.dspInitStarted = false;
      this.dspReady = false;
      this.dspMode = 'off'; // 'off' | 'worklet' | 'fallback'
      this.dspPresetId = null;
      this._activeEngineVersion = resolveEngineVersion(this.dualProfile, this.activeCarId);
      this._activeDsp2 = null;
      this._dspWantActive = false;
      this._dspActiveNow = false;
      this.dspWorkletNode = null;
      this.dspFallbackNode = null;
      this.dspFallbackKernel = null;
      this.dspIrBuffers = { open: null, underpass: null, tunnel: null };
      this.dspSpaceMode = 'open';
      this.dspEngineIn = null;
      this.dspDirectTap = null;
      this.dspFormantFilters = [];
      this.dspEngineMix = null;
      this.dspDryBus = null;
      this.dspRevSend = null;
      this.dspConvolver = null;
      this.dspRevHp = null;
      this.dspRevLp = null;
      this.dspFxBus = null;
      this.dspFxRevSend = null;
      this.dspComp = null;
      this.dspOutTrim = null;
      this.dspCutTimer = 0;
      this._dspCutEndTime = 0;
      this.dspCutGate = 1.0;
      this._dspCutTargetVal = 0.06;
      this._dspLastShiftCutDur = 0;
      this._dspLastShiftFeelType = 'mt_sport';
      this._dspLimiterPopCooldown = 0;
      this._dspPrevGear = 0;
      this._dspShiftCutCooldown = 0;
      this._lastFuelCutPulse = false;
      this._dspParams = {
        rpm: 900,
        throttle: 0,
        cutGate: 1.0,
        rasp: 0.5,
        drive: 0.5,
        grit: 0.3,
        pipeRes: 0.5,
        subBody: 0.5,
        airRush: 0.3,
        idleGain: 1.05,
        pitchSemis: 0.0,
        idlePitchSemis: 0.0,
        exoticScream: -1.0,
        stereoWidth: -1.0
      };

      // Non-engine sample flags & telemetry
      this.skidSamplesReady = false;
      this.skidSamplesLoading = false;
      this.skidSustainSrc = null;
      this.skidChirpSrc = null;
      this.prevSlideAmt = 0;
      this.skidBiteEnv = 0;
      this.dirtSampleReady = false;
      this.dirtSampleLoading = false;
      this.dirtSrc = null;

      this.engineTelemetry = {
        soundType: 'i4_na',
        fireHz: 0,
        samplesReady: true,
        realVol: 0,
        realRate: 1.0,
        offLoadReady: true,
        offLoadVol: 0,
        idleVol: 0,
        idleLpHz: 240,
        realLpHz: 1200,
        popSamplesReady: true,
        popStyle: 'na_light',
        popCount: 0,
        lastPopAmp: 0,
        engineVersion: this._activeEngineVersion,
        dspActive: false,
        dspMode: 'off',
        spaceMode: 'open',
        shiftFeelType: 'mt_sport'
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
      // Remote multiplayer / AI vehicle spatial audio state (pooled Sound 2.0 Lite + 1.0 fallback)
      this.lowSpecMode = false;
      this.remoteBus = null;
      this.remoteComp = null;
      this.remoteVoices = new Map();
      this.remoteDspPool = [];
      this.remoteDspPoolBuilt = false;
      this._lastRemoteMobileUpdateTime = 0;
      this._remotePopCooldowns = new Map();
      this._remoteCurveCache = new Map();

      if (ApexGP.Audio) {
        ApexGP.Audio._lastInstance = this;
      }
    }

    suspend() {
      try {
        if (this.ctx && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      } catch (e) {}
    }

    resume() {
      try {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } catch (e) {}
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
        const isMobile = isMobileAudioEnv();
        this.isMobileAudio = isMobile;
        let ctx;
        if (isMobile) {
          try {
            ctx = new AudioCtx({ latencyHint: 'playback' });
          } catch (eOpt) {
            ctx = new AudioCtx();
          }
        } else {
          ctx = new AudioCtx();
        }
        this.ctx = ctx;

        // Master output bus (+ Android speaker protection HPF & safety limiter on mobile)
        this.masterGain = ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
        if (isMobile) {
          this.mobileOutputHp = ctx.createBiquadFilter();
          this.mobileOutputHp.type = 'highpass';
          this.mobileOutputHp.frequency.value = 62;
          this.mobileOutputHp.Q.value = 0.707;

          this.mobileSafetyLimiter = ctx.createDynamicsCompressor();
          this.mobileSafetyLimiter.threshold.value = -3.0;
          this.mobileSafetyLimiter.knee.value = 8.0;
          this.mobileSafetyLimiter.ratio.value = 12.0;
          this.mobileSafetyLimiter.attack.value = 0.004;
          this.mobileSafetyLimiter.release.value = 0.14;

          this.masterGain.connect(this.mobileOutputHp);
          this.mobileOutputHp.connect(this.mobileSafetyLimiter);
          this.mobileSafetyLimiter.connect(ctx.destination);
        } else {
          this.masterGain.connect(ctx.destination);
        }

        // Sub-bus 1: Exhaust / Engine (100% tuner-matched compressor & gain staging)
        this.exhaustGain = ctx.createGain();
        this.exhaustGain.gain.value = this.exhaustMuted ? 0 : this.exhaustVolume;
        this.exhaustGain.connect(this.masterGain);

        this.dualEngMaster = ctx.createGain();
        this.dualEngMaster.gain.value = 0.0001;
        this.dualEngMaster.connect(this.exhaustGain);

        this.engineTrim = ctx.createGain();
        this.engineTrim.gain.value = isMobile ? 0.56 : 0.65;
        this.engineTrim.connect(this.dualEngMaster);

        this.engineComp = ctx.createDynamicsCompressor();
        this.engineComp.threshold.value = isMobile ? -9 : -6;
        this.engineComp.knee.value = isMobile ? 16 : 12;
        this.engineComp.ratio.value = isMobile ? 3.0 : 3.5;
        this.engineComp.attack.value = isMobile ? 0.016 : 0.006;
        this.engineComp.release.value = isMobile ? 0.18 : 0.12;
        this.engineComp.connect(this.engineTrim);

        this.engineBus = ctx.createGain();
        this.engineBus.gain.value = 1.0;
        this.engineBus.connect(this.engineComp);

        // Isolated Remote Multiplayer Vehicle Sub-bus (routed to exhaustGain so master & exhaust mixer controls apply without affecting local engineComp)
        this.remoteComp = ctx.createDynamicsCompressor();
        this.remoteComp.threshold.value = -10;
        this.remoteComp.knee.value = 12;
        this.remoteComp.ratio.value = 3.5;
        this.remoteComp.attack.value = 0.006;
        this.remoteComp.release.value = 0.14;
        this.remoteComp.connect(this.exhaustGain);

        this.remoteBus = ctx.createGain();
        this.remoteBus.gain.value = 0.82;
        this.remoteBus.connect(this.remoteComp);

        // Sub-bus 2: Collisions, Landing, Tire Skid, Surface & Wind SFX
        this.sfxGain = ctx.createGain();
        this.sfxGain.gain.value = this.sfxMuted ? 0 : this.sfxVolume;
        this.sfxGain.connect(this.masterGain);

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -8;
        comp.knee.value = 10;
        comp.ratio.value = 4.0;
        comp.attack.value = 0.005;
        comp.release.value = 0.12;
        this.comp = comp;
        comp.connect(this.sfxGain);

        this.noiseBuf = createNoiseBuffer(ctx, 2.5);
        this.whiteNoiseBuf = createWhiteNoiseBuffer(ctx, 2.5);
        this.pinkNoiseBuf = createPinkNoiseBuffer(ctx, 2.0);

        // Persistent Dual Engine Event/Reverb Buses routed into engineBus (exact tuner topology)
        this.dualBusCrackle = ctx.createGain();
        this.dualBusCrackle.gain.value = 1.2;
        this.dualBusCrackle.connect(this.engineBus);

        this.dualCrackleShaper = ctx.createWaveShaper();
        this.dualCrackleShaper.curve = makeDualTanhCurve(36);
        this.dualCrackleShaper.connect(this.dualBusCrackle);

        this.dualBusSpace = ctx.createGain();
        this.dualBusSpace.gain.value = 0.3;
        this.dualBusSpace.connect(this.engineBus);

        this.dualSpaceDelay = ctx.createDelay();
        this.dualSpaceDelay.delayTime.value = 0.052;
        const spFilter = ctx.createBiquadFilter();
        spFilter.type = 'lowpass';
        spFilter.frequency.value = 1350;
        const spFb = ctx.createGain();
        spFb.gain.value = 0.36;
        this.dualBusCrackle.connect(this.dualSpaceDelay);
        this.dualSpaceDelay.connect(spFilter);
        spFilter.connect(spFb);
        spFb.connect(this.dualSpaceDelay);
        spFilter.connect(this.dualBusSpace);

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

        // Layer A: Low-frequency high-speed cabin wind buffeting (95..215 Hz)
        this.windLowSrc = ctx.createBufferSource();
        this.windLowSrc.buffer = this.pinkNoiseBuf || this.noiseBuf;
        this.windLowSrc.loop = true;
        this.windLowFilter = ctx.createBiquadFilter();
        this.windLowFilter.type = 'lowpass';
        this.windLowFilter.frequency.value = 120;
        this.windLowFilter.Q.value = 1.1;
        this.windLowGain = ctx.createGain();
        this.windLowGain.gain.value = 0.0;
        this.windLowSrc.connect(this.windLowFilter);
        this.windLowFilter.connect(this.windLowGain);
        this.windLowGain.connect(comp);
        this.windLowSrc.start();

        // Layer B: A-pillar / side-mirror high-speed aero rush (480..2200 Hz)
        this.windSrc = ctx.createBufferSource();
        this.windSrc.buffer = this.pinkNoiseBuf || this.noiseBuf;
        this.windSrc.loop = true;
        this.windFilter = ctx.createBiquadFilter();
        this.windFilter.type = 'bandpass';
        this.windFilter.frequency.value = 520;
        this.windFilter.Q.value = 0.95;
        this.windGain = ctx.createGain();
        this.windGain.gain.value = 0.0;
        this.windSrc.connect(this.windFilter);
        this.windFilter.connect(this.windGain);
        this.windGain.connect(comp);
        this.windSrc.start();


        this.initialized = true;
        this._buildDualEngineNodes(this.activeCarDef || { id: this.activeCarId, soundType: this.soundType });
        this._activeEngineVersion = resolveEngineVersion(this.dualProfile, this.activeCarId);
        if (isDspCarId(this.activeCarId) && this._activeEngineVersion !== '1.0') {
          this._dspWantActive = true;
          this._ensureDspGraph();
        }
        this.loadSkidSamples();
        this.loadDirtSample();
      } catch (e) {
        this.initialized = false;
      }
    }

    _teardownDualEngineNodes() {
      if (this.dualEngineNodes && this.dualEngineNodes.length > 0) {
        for (let i = 0; i < this.dualEngineNodes.length; i++) {
          const n = this.dualEngineNodes[i];
          try { if (typeof n.stop === 'function') n.stop(); } catch (e) {}
          try { if (typeof n.disconnect === 'function') n.disconnect(); } catch (e) {}
        }
        this.dualEngineNodes = [];
      }
      this.idleOscs = [];
      this.revOscs = [];
      this.revFormants = [];
      this.turboOsc = null;
      this.scOscA = null;
      this.scOscB = null;
    }

    _buildDualEngineNodes(carDef) {
      if (!this.ctx || !this.dualEngMaster) return;
      this._teardownDualEngineNodes();

      const ctx = this.ctx;
      const def = carDef || { id: 'mx5', soundType: 'i4_na', induction: 'na', idleRpm: 850, redline: 7800 };
      const prof = resolveDualProfile(def);
      this.dualProfile = prof;
      this.dualBuiltCarId = def.id || prof.id;

      const idleSoundType = prof.idleSoundType || def.soundType || 'i4_na';
      const revSoundType = def.soundType || prof.soundType || 'i4_na';
      const idleTpl = SOUND_TEMPLATES[idleSoundType] || SOUND_TEMPLATES.i4_na;
      const revTpl = SOUND_TEMPLATES[revSoundType] || SOUND_TEMPLATES.i4_na;
      this.activeIdleTpl = idleTpl;
      this.activeRevTpl = revTpl;

      const track = (node) => {
        this.dualEngineNodes.push(node);
        return node;
      };

      // ================= [ENGINE A: DEDICATED IDLE DSP] =================
      const isMob = !!this.isMobileAudio;
      this.idleXfadeGain = track(ctx.createGain());
      this.idleXfadeGain.gain.value = 1.0;

      this.idleLimiter = track(ctx.createDynamicsCompressor());
      this.idleLimiter.threshold.value = isMob ? -10 : -8;
      this.idleLimiter.knee.value = isMob ? 14 : 6;
      this.idleLimiter.ratio.value = isMob ? 3.2 : 6.0;
      this.idleLimiter.attack.value = isMob ? 0.018 : 0.004;
      this.idleLimiter.release.value = isMob ? 0.18 : 0.08;

      this.idleMasterGain = track(ctx.createGain());
      this.idleMasterGain.gain.value = (isMob ? 0.78 : 1.15) * (prof.idle.volume || 1.2);

      this.idleShaper = track(ctx.createWaveShaper());
      this.idleShaper.curve = makeDualTanhCurve((isMob ? 10.5 : 18) * (prof.idle.body || 1.0));

      this.idleHighpass = isMob ? track(ctx.createBiquadFilter()) : null;
      if (this.idleHighpass) {
        this.idleHighpass.type = 'highpass';
        this.idleHighpass.frequency.value = 72;
        this.idleHighpass.Q.value = 0.707;
      }

      this.idleLowpass = track(ctx.createBiquadFilter());
      this.idleLowpass.type = 'lowpass';
      this.idleLowpass.frequency.value = prof.idle.warmthHz || idleTpl.idleWarmth;
      this.idleLowpass.Q.value = isMob ? 0.85 : 1.3;

      this.idleSubEq = track(ctx.createBiquadFilter());
      this.idleSubEq.type = 'peaking';
      this.idleSubEq.frequency.value = isMob ? 122 : 88;
      this.idleSubEq.Q.value = isMob ? 1.1 : 1.4;
      this.idleSubEq.gain.value = isMob ? 3.2 : 8.5;

      this.idlePresenceEq = track(ctx.createBiquadFilter());
      this.idlePresenceEq.type = 'peaking';
      this.idlePresenceEq.frequency.value = isMob ? 255 : 230;
      this.idlePresenceEq.Q.value = isMob ? 1.1 : 1.3;
      this.idlePresenceEq.gain.value = (isMob ? 2.6 : 6.0) * (prof.idle.body || 1.0);

      this.idlePulseGain = track(ctx.createGain());
      this.idlePulseGain.gain.value = 1.0;

      this.idleLfo = track(ctx.createOscillator());
      this.idleLfo.type = 'sine';
      this.idleLfo.frequency.value = 1000 / Math.max(180, prof.idle.lopeIntervalMs || 320);
      this.idleLfoDepth = track(ctx.createGain());
      this.idleLfoDepth.gain.value = (prof.idle.lopeDepth || 0) * (isMob ? 0.14 : 0.20);
      this.idleLfo.connect(this.idleLfoDepth);
      this.idleLfoDepth.connect(this.idlePulseGain.gain);
      this.idleLfo.start();

      this.idleOscs = idleTpl.idleOscs.map((cfg) => {
        const osc = track(ctx.createOscillator());
        const g = track(ctx.createGain());
        osc.type = cfg.type;
        osc.detune.value = 0;
        const gainScale = isMob ? (cfg.type === 'sawtooth' ? 0.30 : 0.44) : 0.56;
        g.gain.value = cfg.gain * gainScale;
        osc.connect(g);
        g.connect(this.idleShaper);
        osc.start();
        return { osc, g, cfg };
      });

      if (this.idleHighpass) {
        this.idleShaper.connect(this.idleHighpass);
        this.idleHighpass.connect(this.idleLowpass);
      } else {
        this.idleShaper.connect(this.idleLowpass);
      }
      this.idleLowpass.connect(this.idleSubEq);
      this.idleSubEq.connect(this.idlePresenceEq);
      this.idlePresenceEq.connect(this.idlePulseGain);
      this.idlePulseGain.connect(this.idleMasterGain);
      this.idleMasterGain.connect(this.idleLimiter);
      this.idleLimiter.connect(this.idleXfadeGain);
      this.idleXfadeGain.connect(this.engineBus);

      // ================= [ENGINE B: DEDICATED REV DSP] =================
      this.revXfadeGain = track(ctx.createGain());
      this.revXfadeGain.gain.value = 0.0;

      this.revMasterGain = track(ctx.createGain());
      this.revMasterGain.gain.value = 0.45 * (prof.rev.volume || 1.0);
      this.revMasterGain.connect(this.revXfadeGain);
      this.revXfadeGain.connect(this.engineBus);

      const mix = prof.rev.mix || { core: 0.85, exhaust: 0.9, intake: 0.75, mech: 0.55, space: 0.35 };
      this.revBusCore = track(ctx.createGain()); this.revBusCore.gain.value = mix.core;
      this.revBusExhaust = track(ctx.createGain()); this.revBusExhaust.gain.value = mix.exhaust;
      this.revBusIntake = track(ctx.createGain()); this.revBusIntake.gain.value = mix.intake;
      this.revBusMech = track(ctx.createGain()); this.revBusMech.gain.value = mix.mech;
      this.revBusInduction = track(ctx.createGain()); this.revBusInduction.gain.value = prof.rev.inductionGain ?? 1.0;

      this.revBusCore.connect(this.revMasterGain);
      this.revBusExhaust.connect(this.revMasterGain);
      this.revBusIntake.connect(this.revMasterGain);
      this.revBusMech.connect(this.revMasterGain);
      this.revBusInduction.connect(this.revMasterGain);

      // Send Rev Exhaust into Space Reverb
      this.revBusExhaust.connect(this.dualSpaceDelay);

      // Update Event/Space bus levels for this car
      const now = ctx.currentTime;
      this.dualBusCrackle.gain.setTargetAtTime(prof.rev.crackleVolume ?? 1.2, now, 0.02);
      this.dualBusSpace.gain.setTargetAtTime(mix.space ?? 0.3, now, 0.02);

      this.revShaper = track(ctx.createWaveShaper());
      this.revShaper.curve = makeDualTanhCurve(revTpl.distortion * (prof.rev.drive || 1.0));
      this.revShaper.oversample = isMob ? 'none' : '2x';

      this.revCoreFilter = track(ctx.createBiquadFilter());
      this.revCoreFilter.type = 'lowpass';
      this.revCoreFilter.frequency.value = 800;
      this.revCoreFilter.Q.value = 1.4;

      this.revOscs = revTpl.revOscs.map((cfg) => {
        const osc = track(ctx.createOscillator());
        const g = track(ctx.createGain());
        osc.type = cfg.type;
        osc.detune.value = cfg.detune;
        g.gain.value = cfg.gain * 0.38;
        osc.connect(g);
        g.connect(this.revShaper);
        osc.start();
        return { osc, g, cfg };
      });
      this.revShaper.connect(this.revCoreFilter);
      this.revCoreFilter.connect(this.revBusCore);

      this.revFormants = revTpl.formants.map((f) => {
        const bp = track(ctx.createBiquadFilter());
        const g = track(ctx.createGain());
        bp.type = 'bandpass';
        bp.frequency.value = f.freq;
        bp.Q.value = f.q;
        g.gain.value = f.gain * 0.56;
        this.revShaper.connect(bp);
        bp.connect(g);
        g.connect(this.revBusExhaust);
        return { filter: bp, gain: g, cfg: f };
      });

      // Rev Intake Pink Noise
      this.revIntakeSrc = track(ctx.createBufferSource());
      this.revIntakeSrc.buffer = this.pinkNoiseBuf || this.noiseBuf;
      this.revIntakeSrc.loop = true;
      this.revIntakeFilter = track(ctx.createBiquadFilter());
      this.revIntakeFilter.type = 'bandpass';
      this.revIntakeFilter.frequency.value = revTpl.intakeFreq;
      this.revIntakeFilter.Q.value = 1.3;
      this.revIntakeGain = track(ctx.createGain());
      this.revIntakeGain.gain.value = 0.02;
      this.revIntakeSrc.connect(this.revIntakeFilter);
      this.revIntakeFilter.connect(this.revIntakeGain);
      this.revIntakeGain.connect(this.revBusIntake);
      this.revIntakeSrc.start();

      // Rev Mechanical + Transmission Gear Whine
      this.revMechOsc = track(ctx.createOscillator());
      this.revMechOsc.type = 'triangle';
      this.revMechFilter = track(ctx.createBiquadFilter());
      this.revMechFilter.type = 'bandpass';
      this.revMechFilter.Q.value = 2.8;
      this.revMechGain = track(ctx.createGain());
      this.revMechGain.gain.value = 0.02;
      this.revMechOsc.connect(this.revMechFilter);
      this.revMechFilter.connect(this.revMechGain);
      this.revMechGain.connect(this.revBusMech);
      this.revMechOsc.start();

      this.revGearWhine = track(ctx.createOscillator());
      this.revGearWhine.type = 'sine';
      this.revGearWhineGain = track(ctx.createGain());
      this.revGearWhineGain.gain.value = 0;
      this.revGearWhine.connect(this.revGearWhineGain);
      this.revGearWhineGain.connect(this.revBusMech);
      this.revGearWhine.start();

      // Induction-specific oscillators
      const ind = def.induction || prof.induction || 'na';
      if (ind === 'turbo') {
        this.turboOsc = track(ctx.createOscillator());
        this.turboOsc.type = 'sine';
        this.turboGain = track(ctx.createGain());
        this.turboGain.gain.value = 0;
        this.turboOsc.connect(this.turboGain);
        this.turboGain.connect(this.revBusInduction);
        this.turboOsc.start();
      } else if (ind === 'supercharger') {
        this.scOscA = track(ctx.createOscillator());
        this.scOscA.type = 'sawtooth';
        this.scOscB = track(ctx.createOscillator());
        this.scOscB.type = 'triangle';
        this.scFilter = track(ctx.createBiquadFilter());
        this.scFilter.type = 'bandpass';
        this.scFilter.Q.value = 5.5;
        this.scGain = track(ctx.createGain());
        this.scGain.gain.value = 0;
        const gA = track(ctx.createGain()); gA.gain.value = 0.55;
        const gB = track(ctx.createGain()); gB.gain.value = 0.45;
        this.scOscA.connect(gA); gA.connect(this.scFilter);
        this.scOscB.connect(gB); gB.connect(this.scFilter);
        this.scFilter.connect(this.scGain);
        this.scGain.connect(this.revBusInduction);
        this.scOscA.start();
        this.scOscB.start();
      } else if (ind === 'electric') {
        // Dual-motor high-frequency inverter whine
        this.turboOsc = track(ctx.createOscillator());
        this.turboOsc.type = 'sine';
        this.turboGain = track(ctx.createGain());
        this.turboGain.gain.value = 0;
        this.turboOsc.connect(this.turboGain);
        this.turboGain.connect(this.revBusInduction);
        this.turboOsc.start();
        // Warm futuristic spaceship harmonic drone ("우우웅" N Active Sound+)
        this.scOscA = track(ctx.createOscillator());
        this.scOscA.type = 'triangle';
        this.scOscB = track(ctx.createOscillator());
        this.scOscB.type = 'sawtooth';
        this.scFilter = track(ctx.createBiquadFilter());
        this.scFilter.type = 'bandpass';
        this.scFilter.Q.value = 2.6;
        this.scGain = track(ctx.createGain());
        this.scGain.gain.value = 0;
        const gA = track(ctx.createGain()); gA.gain.value = 0.72;
        const gB = track(ctx.createGain()); gB.gain.value = 0.36;
        this.scOscA.connect(gA); gA.connect(this.scFilter);
        this.scOscB.connect(gB); gB.connect(this.scFilter);
        this.scFilter.connect(this.scGain);
        this.scGain.connect(this.revBusInduction);
        this.scOscA.start();
        this.scOscB.start();
      }
    }

    // ==================== SOUND ENGINE 2.0 HYBRID DSP (4.0v) ====================

    _isDspActiveNow() {
      return !!(
        this.dspReady &&
        this._dspWantActive &&
        this._activeEngineVersion !== '1.0' &&
        isDspCarId(this.activeCarId) &&
        (this.dspMode === 'worklet' || this.dspMode === 'fallback')
      );
    }

    _ensureDspIr(mode) {
      const target = (mode === 'underpass' || mode === 'tunnel') ? mode : 'open';
      if (this.dspIrBuffers[target]) return this.dspIrBuffers[target];
      const dsp = getDspModule();
      if (!this.ctx || !dsp || typeof dsp.buildImpulseResponse !== 'function') return null;
      try {
        this.dspIrBuffers[target] = dsp.buildImpulseResponse(this.ctx, target);
      } catch (e) {
        this.dspIrBuffers[target] = null;
      }
      return this.dspIrBuffers[target];
    }

    _setDspConvolverSpace(mode) {
      const target = (mode === 'underpass' || mode === 'tunnel') ? mode : 'open';
      if (!this.dspConvolver) {
        this.dspSpaceMode = target;
        return;
      }
      const buf = this._ensureDspIr(target) || this.dspIrBuffers.open;
      if (buf && (this.dspSpaceMode !== target || this.dspConvolver.buffer !== buf)) {
        this.dspConvolver.buffer = buf;
        this.dspSpaceMode = target;
      }
    }

    _ensureDspGraph() {
      const dsp = getDspModule();
      if (!dsp || !this.ctx || !this.exhaustGain) return false;
      if (this.dspGraphBuilt) {
        this._initDspSourceOnce();
        return true;
      }
      const ctx = this.ctx;
      const isMob = !!this.isMobileAudio;
      try {
        // Lazy lean IR buffers: build 'open' & 'underpass' on init; 'tunnel' only built lazily if selected
        if (typeof ctx.createConvolver === 'function' && typeof dsp.buildImpulseResponse === 'function') {
          this._ensureDspIr('open');
          this._ensureDspIr('underpass');
        }

        // Practical full-power output trim -> exhaustGain (keeps Android 62Hz HPF & safety limiter active!)
        // preset.defaults.dspGain (0.34-0.44) is pre-calibrated; dsp2.masterVol applies cleanly on top
        this.dspOutTrim = ctx.createGain();
        this.dspOutTrim.gain.value = isMob ? 0.80 : 0.94;
        this.dspOutTrim.connect(this.exhaustGain);

        this.dspComp = ctx.createDynamicsCompressor();
        this.dspComp.threshold.value = isMob ? -10 : -9;
        this.dspComp.knee.value = isMob ? 14 : 12;
        this.dspComp.ratio.value = isMob ? 5.0 : 6.0;
        this.dspComp.attack.value = 0.003;
        this.dspComp.release.value = 0.10;
        this.dspComp.connect(this.dspOutTrim);

        // Dry bus
        this.dspDryBus = ctx.createGain();
        this.dspDryBus.gain.value = 0.92;
        this.dspDryBus.connect(this.dspComp);

        // Pure-code IR Convolver reverb bus (HPF 120Hz / LPF 5200Hz to prevent mud or clipping)
        this.dspRevSend = ctx.createGain();
        this.dspRevSend.gain.value = 0.22;
        this.dspConvolver = null;
        this.dspRevHp = null;
        this.dspRevLp = null;
        if (this.dspIrBuffers.open && typeof ctx.createConvolver === 'function') {
          try {
            this.dspConvolver = ctx.createConvolver();
            this.dspConvolver.buffer = this.dspIrBuffers.open;
            this.dspSpaceMode = 'open';
            this.dspRevHp = ctx.createBiquadFilter();
            this.dspRevHp.type = 'highpass';
            this.dspRevHp.frequency.value = 120;
            this.dspRevHp.Q.value = 0.707;
            this.dspRevLp = ctx.createBiquadFilter();
            this.dspRevLp.type = 'lowpass';
            this.dspRevLp.frequency.value = 5200;
            this.dspRevLp.Q.value = 0.707;
            this.dspRevSend.connect(this.dspConvolver);
            this.dspConvolver.connect(this.dspRevHp);
            this.dspRevHp.connect(this.dspRevLp);
            this.dspRevLp.connect(this.dspComp);
          } catch (convErr) {
            this.dspConvolver = null;
          }
        }

        // Engine input -> direct tap + 3-band dynamic formant bank -> dspEngineMix -> dry + reverb
        this.dspEngineIn = ctx.createGain();
        this.dspEngineIn.gain.value = 1.0;

        this.dspEngineMix = ctx.createGain();
        this.dspEngineMix.gain.value = 0.0; // starts muted until DSP source ready & active car matches
        this.dspToneLp = ctx.createBiquadFilter();
        this.dspToneLp.type = 'lowpass';
        this.dspToneLp.frequency.value = 9500;
        this.dspToneLp.Q.value = 0.707;
        this.dspEngineMix.connect(this.dspToneLp);
        this.dspToneLp.connect(this.dspDryBus);
        if (this.dspConvolver) {
          this.dspToneLp.connect(this.dspRevSend);
        }

        this.dspDirectTap = ctx.createGain();
        this.dspDirectTap.gain.value = 0.38;
        this.dspEngineIn.connect(this.dspDirectTap);
        this.dspDirectTap.connect(this.dspEngineMix);

        this.dspFormantFilters = [];
        const initFreqs = [185, 1080, 2480];
        const initQs = [1.8, 2.8, 2.6];
        const initGains = [1.05, 1.35, 1.25];
        for (let i = 0; i < 3; i++) {
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = initFreqs[i];
          bp.Q.value = initQs[i];
          const g = ctx.createGain();
          g.gain.value = initGains[i];
          this.dspEngineIn.connect(bp);
          bp.connect(g);
          g.connect(this.dspEngineMix);
          this.dspFormantFilters.push({ bp, g });
        }

        // Dedicated FX bus for DCT shift-cut & enhanced overrun pops (extra reflection send)
        this.dspFxBus = ctx.createGain();
        this.dspFxBus.gain.value = 1.0;
        this.dspFxBus.connect(this.dspDryBus);
        this.dspFxRevSend = ctx.createGain();
        this.dspFxRevSend.gain.value = 0.30;
        if (this.dspConvolver) {
          this.dspFxBus.connect(this.dspFxRevSend);
          this.dspFxRevSend.connect(this.dspConvolver);
        }

        this.dspGraphBuilt = true;
      } catch (e) {
        this.dspGraphBuilt = false;
        return false;
      }

      this._initDspSourceOnce();
      return true;
    }

    _initDspSourceOnce() {
      if (this.dspInitStarted || !this.dspGraphBuilt || !this.ctx || !this.dspEngineIn) return;
      this.dspInitStarted = true;
      const ctx = this.ctx;

      if (ctx.audioWorklet && typeof ctx.audioWorklet.addModule === 'function' && typeof AudioWorkletNode !== 'undefined') {
        let p;
        try {
          p = ctx.audioWorklet.addModule('./js/combustion-worklet.js?v=4.9v');
        } catch (syncErr) {
          this._initDspFallback();
          return;
        }
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (!this.ctx || this.ctx !== ctx || !this.dspEngineIn || this.dspReady) return;
            try {
              const node = new AudioWorkletNode(ctx, 'apex-combustion-v10', {
                numberOfInputs: 0,
                numberOfOutputs: 1,
                outputChannelCount: [2]
              });
              node.connect(this.dspEngineIn);
              this.dspWorkletNode = node;
              this.dspMode = 'worklet';
              this.dspReady = true;
              this._initRemoteDspPoolOnce();
              if (this.engineTelemetry) {
                this.engineTelemetry.dspMode = 'worklet';
                this.engineTelemetry.dspActive = this._isDspActiveNow();
              }
              if (isDspCarId(this.activeCarId) && this._activeEngineVersion !== '1.0') {
                this._applyDspPresetConfig(this.activeCarId);
              }
            } catch (nodeErr) {
              this._initDspFallback();
            }
          }).catch(() => {
            this._initDspFallback();
          });
          return;
        }
      }

      this._initDspFallback();
    }

    _initDspFallback() {
      if (this.dspReady || this.dspFallbackNode || !this.ctx || !this.dspEngineIn) return;
      const dsp = getDspModule();
      if (!dsp || typeof dsp.CombustionEngineKernel !== 'function' || typeof this.ctx.createScriptProcessor !== 'function') {
        return;
      }
      try {
        this.dspFallbackKernel = new dsp.CombustionEngineKernel(this.ctx.sampleRate);
        const sp = this.ctx.createScriptProcessor(1024, 0, 2);
        sp.onaudioprocess = (ev) => {
          try {
            const outL = ev.outputBuffer.getChannelData(0);
            const outR = ev.outputBuffer.getChannelData(1);
            if (!this._isDspActiveNow() || this.muted || this.exhaustMuted) {
              outL.fill(0);
              outR.fill(0);
              return;
            }
            this.dspFallbackKernel.processBlock(outL, outR, this._dspParams);
          } catch (procErr) {}
        };
        sp.connect(this.dspEngineIn);
        this.dspFallbackNode = sp;
        this.dspMode = 'fallback';
        this.dspReady = true;
        if (this.engineTelemetry) {
          this.engineTelemetry.dspMode = 'fallback';
          this.engineTelemetry.dspActive = this._isDspActiveNow();
        }
        if (isDspCarId(this.activeCarId) && this._activeEngineVersion !== '1.0') {
          this._applyDspPresetConfig(this.activeCarId);
        }
      } catch (e) {
        this.dspMode = 'off';
        this.dspReady = false;
      }
    }

    _applyDspPresetConfig(carId) {
      const dsp = getDspModule();
      if (!dsp || !dsp.PRESETS || !isDspCarId(carId)) return;
      const p = dsp.PRESETS[carId];
      if (!p) return;
      this.dspPresetId = carId;
      const d2 = resolveDsp2Config(this.dualProfile, p);
      this._activeDsp2 = d2;

      const cfg = {
        cycleDeg: p.cycleDeg,
        redline: p.redline,
        firingAngles: p.firingAngles,
        firingBanks: p.firingBanks,
        bankDelayMs: p.bankDelayMs,
        combMs: p.combMs,
        evMode: !!p.evMode,
        vtecRpm: p.vtecRpm || 0,
        stereoWidth: typeof p.stereoWidth === 'number' ? p.stereoWidth : 0.14,
        exoticScream: typeof p.exoticScream === 'number' ? p.exoticScream : 0,
        exoticV10: !!p.exoticV10
      };
      if (this.dspWorkletNode && this.dspWorkletNode.port && typeof this.dspWorkletNode.port.postMessage === 'function') {
        try { this.dspWorkletNode.port.postMessage({ type: 'config', cfg }); } catch (e) {}
      }
      if (this.dspFallbackKernel && typeof this.dspFallbackKernel.configure === 'function') {
        try { this.dspFallbackKernel.configure(cfg); } catch (e) {}
      }

      this._dspParams.rasp = d2.rasp;
      this._dspParams.drive = d2.drive;
      this._dspParams.grit = d2.grit;
      this._dspParams.pipeRes = d2.pipeRes;
      this._dspParams.subBody = d2.subBody;
      this._dspParams.airRush = d2.airRush;
      this._dspParams.idleGain = d2.idleGain;
      this._dspParams.pitchSemis = d2.pitchSemis;
      this._dspParams.idlePitchSemis = d2.idlePitchSemis;
      this._dspParams.exoticScream = d2.exoticScream;
      this._dspParams.stereoWidth = d2.stereoWidth;

      if (this.ctx && this.dspToneLp && this.dspToneLp.frequency) {
        this.dspToneLp.frequency.setTargetAtTime(d2.revLpHz, this.ctx.currentTime, 0.03);
      }

      // Reverb passband: majestic deep concert-hall body for V10, clean airy sparkle for other exotics
      if (this.ctx && this.dspRevHp && this.dspRevLp) {
        const now = this.ctx.currentTime;
        const isV10 = !!p.exoticV10;
        const isExoticAir = !isV10 && (p.exoticScream || 0) > 0.4;
        this.dspRevHp.frequency.setTargetAtTime(isV10 ? 105 : isExoticAir ? 145 : 120, now, 0.04);
        this.dspRevLp.frequency.setTargetAtTime(isV10 ? 4600 : isExoticAir ? 5400 : 5200, now, 0.04);
      }

      this._setDspConvolverSpace(d2.spaceMode);
      if (this.engineTelemetry) {
        this.engineTelemetry.spaceMode = this.dspSpaceMode;
      }

      if (this.dspFormantFilters.length === 3 && this.ctx && Array.isArray(p.formants)) {
        const now = this.ctx.currentTime;
        const qs = Array.isArray(p.formantQ) ? p.formantQ : [1.8, 2.8, 2.6];
        const gs = Array.isArray(p.formantGain) ? p.formantGain : [1.0, 1.2, 1.1];
        const fMults = [d2.formantLow, d2.formantMid, d2.formantHigh];
        const pitchFmt = Math.pow(Math.pow(2, d2.pitchSemis / 12), 0.55);
        for (let i = 0; i < 3; i++) {
          this.dspFormantFilters[i].bp.frequency.setTargetAtTime((p.formants[i] || 500) * pitchFmt * d2.toneOpen, now, 0.03);
          this.dspFormantFilters[i].bp.Q.setTargetAtTime(qs[i] || 2.0, now, 0.03);
          this.dspFormantFilters[i].g.gain.setTargetAtTime((gs[i] || 1.0) * fMults[i], now, 0.03);
        }
      }
    }

    triggerDspShiftCut(intensity, meta) {
      if (!this._isDspActiveNow() || !this.ctx || !this.dspFxBus || this.muted || this.exhaustMuted) return;
      if (this.ctx.state !== 'running') return;
      const dsp = getDspModule();
      const p = dsp && dsp.PRESETS && dsp.PRESETS[this.activeCarId];
      const d2 = resolveDsp2Config(this.dualProfile, p);
      const isEv = !!(p && p.evMode);
      const m = meta || {};
      const carDef = m.carDef || this.activeCarDef;
      const feelType = (typeof m.feelType === 'string' && VALID_SHIFT_FEELS[m.feelType])
        ? m.feelType
        : resolveShiftFeelType(m.carPhys, carDef);
      const rawThr = typeof m.throttle === 'number' && isFinite(m.throttle)
        ? Math.max(0, Math.min(1, m.throttle))
        : 0.9;
      const isWot = typeof m.isWot === 'boolean' ? m.isWot : (rawThr >= 0.45);
      const shiftDurSec = typeof m.shiftDuration === 'number' && isFinite(m.shiftDuration) && m.shiftDuration > 0.04
        ? Math.max(0.06, Math.min(0.28, m.shiftDuration))
        : 0.14;
      const cutAmt = d2.shiftCut;
      if (cutAmt <= 0.02 && isWot) return;

      const ctx = this.ctx;
      const now = ctx.currentTime;
      if (now < this._dspShiftCutCooldown) return;
      this._dspShiftCutCooldown = now + 0.12;

      const isGentleCruise = !isWot && rawThr < 0.45 && !isEv;
      let cutDur = 0.044;
      let cutVal = 0.06;
      if (isGentleCruise) {
        // Gentle partial-throttle cruise shift: smooth brief torque dip, ZERO loud BRAP explosion
        cutDur = 0.035;
        cutVal = 0.45;
      } else if (isEv || feelType === 'ev_single') {
        cutDur = 0.044;
        cutVal = 0.06;
      } else if (feelType === 'dct_race') {
        cutDur = 0.039; // razor PDK/LDF 36-42ms
        cutVal = 0.06;
      } else if (feelType === 'dct_sport') {
        cutDur = 0.048; // iconic 44-52ms DCT BRAP
        cutVal = 0.06;
      } else if (feelType === 'at_muscle') {
        cutDur = 0.058; // meaty load-transfer torque-converter slam
        cutVal = 0.14;
      } else {
        // mt_sport / mt_rotary / mt_muscle: mechanical clutch-out lift (65-85ms scaled to shiftDuration * 0.48)
        cutDur = Math.max(0.065, Math.min(0.085, shiftDurSec * 0.48));
        cutVal = 0.18;
      }

      this.dspCutTimer = cutDur;
      this._dspCutEndTime = now + cutDur;
      this._dspCutTargetVal = cutVal;
      this._dspLastShiftCutDur = cutDur;
      this._dspLastShiftFeelType = feelType;
      this.dspCutGate = cutVal;
      this._dspParams.cutGate = cutVal;
      if (this.engineTelemetry) {
        this.engineTelemetry.shiftFeelType = feelType;
      }

      if (this.dspWorkletNode && this.dspWorkletNode.parameters && typeof this.dspWorkletNode.parameters.get === 'function') {
        const cutParam = this.dspWorkletNode.parameters.get('cutGate');
        if (cutParam && typeof cutParam.setValueAtTime === 'function') {
          cutParam.setValueAtTime(cutVal, now);
          cutParam.setValueAtTime(1.0, now + cutDur);
        }
      }

      // Skip aggressive bang/bark layers on gentle partial-throttle cruise upshifts
      if (isGentleCruise) {
        return;
      }

      const mobScale = this.isMobileAudio ? 0.58 : 0.76;
      const amp = Math.min(1.25, (intensity || 0.9) * Math.max(0.35, cutAmt)) * mobScale;
      const isTurbo = !!(carDef && carDef.induction === 'turbo');
      const hasBoost = this.dualBoost > 0.28 || ((m.boostPsi || 0) > 0.35);

      try {
        if (isEv || feelType === 'ev_single') {
          // Futuristic IONIQ 6 N virtual e-Shift pulse: tight electric torque thump + crisp inverter snap
          const thump = ctx.createOscillator();
          thump.type = 'sine';
          thump.frequency.setValueAtTime(150 + amp * 30, now);
          thump.frequency.exponentialRampToValueAtTime(42, now + 0.065);
          const tg = ctx.createGain();
          tg.gain.setValueAtTime(0.001, now);
          tg.gain.linearRampToValueAtTime(Math.max(0.002, 0.44 * amp), now + 0.004);
          tg.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
          thump.connect(tg);
          tg.connect(this.dspFxBus);
          autoDisconnect(thump, [tg]);
          thump.start(now);
          thump.stop(now + 0.082);

          const chirp = ctx.createOscillator();
          chirp.type = 'triangle';
          chirp.frequency.setValueAtTime(980, now);
          chirp.frequency.exponentialRampToValueAtTime(340, now + 0.055);
          const cg = ctx.createGain();
          cg.gain.setValueAtTime(0.001, now);
          cg.gain.linearRampToValueAtTime(Math.max(0.002, 0.24 * amp), now + 0.003);
          cg.gain.exponentialRampToValueAtTime(0.001, now + 0.062);
          chirp.connect(cg);
          cg.connect(this.dspFxBus);
          autoDisconnect(chirp, [cg]);
          chirp.start(now);
          chirp.stop(now + 0.07);
          return;
        }

        if (feelType === 'at_muscle') {
          // Meaty 8AT load-transfer slam: deep 95->34Hz chest punch, warmer less brittle bark
          const body = ctx.createOscillator();
          body.type = 'triangle';
          body.frequency.setValueAtTime(95 + amp * 16, now);
          body.frequency.exponentialRampToValueAtTime(34, now + 0.095);
          const bGain = ctx.createGain();
          bGain.gain.setValueAtTime(0.001, now);
          bGain.gain.linearRampToValueAtTime(Math.max(0.002, 0.64 * amp), now + 0.005);
          bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.112);
          body.connect(bGain);
          bGain.connect(this.dspFxBus);
          autoDisconnect(body, [bGain]);
          body.start(now);
          body.stop(now + 0.12);

          const noiseBuf = this.whiteNoiseBuf || this.noiseBuf;
          if (noiseBuf) {
            const src = ctx.createBufferSource();
            src.buffer = noiseBuf;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(760 + (d2.rasp || 0.5) * 420, now);
            bp.frequency.exponentialRampToValueAtTime(260, now + 0.088);
            bp.Q.value = 1.45;
            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(0.001, now);
            nGain.gain.linearRampToValueAtTime(Math.max(0.002, 0.38 * amp), now + 0.005);
            nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
            src.connect(bp);
            bp.connect(nGain);
            nGain.connect(this.dspFxBus);
            autoDisconnect(src, [bp, nGain]);
            src.start(now, Math.random() * 1.4, 0.105);
          }
          return;
        }

        if (feelType === 'mt_sport' || feelType === 'mt_rotary' || feelType === 'mt_muscle') {
          // Authentic mechanical clutch-out/engagement thump (no robotic DCT fart!)
          const bodyHz = feelType === 'mt_muscle' ? 98 : (feelType === 'mt_rotary' ? 128 : 110);
          const body = ctx.createOscillator();
          body.type = 'sine';
          body.frequency.setValueAtTime(bodyHz + amp * 14, now);
          body.frequency.exponentialRampToValueAtTime(38, now + 0.068);
          const bGain = ctx.createGain();
          bGain.gain.setValueAtTime(0.001, now);
          bGain.gain.linearRampToValueAtTime(Math.max(0.002, (feelType === 'mt_muscle' ? 0.34 : 0.24) * amp), now + 0.008);
          bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.078);
          body.connect(bGain);
          bGain.connect(this.dspFxBus);
          autoDisconnect(body, [bGain]);
          body.start(now);
          body.stop(now + 0.088);

          // Turbo MT cars (wrx, rx7): subtle crisp BOV chirp on high-boost WOT upshift
          if (isTurbo && hasBoost && now >= this.bovFlutterCooldown) {
            this._triggerTurboFlutter(0.65);
            this.bovFlutterCooldown = now + 0.36;
          }
          return;
        }

        // dct_race (razor high-pitched titanium snap) / dct_sport (iconic bassy DCT BRAP + turbo flutter undertone)
        const isRace = feelType === 'dct_race';
        const body = ctx.createOscillator();
        body.type = 'triangle';
        body.frequency.setValueAtTime((isRace ? 124 : 116) + amp * (isRace ? 28 : 26), now);
        body.frequency.exponentialRampToValueAtTime(isRace ? 40 : 36, now + (isRace ? 0.062 : 0.078));
        const bGain = ctx.createGain();
        bGain.gain.setValueAtTime(0.001, now);
        bGain.gain.linearRampToValueAtTime(Math.max(0.002, (isRace ? 0.48 : 0.60) * amp), now + 0.0035);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + (isRace ? 0.072 : 0.090));
        body.connect(bGain);
        bGain.connect(this.dspFxBus);
        autoDisconnect(body, [bGain]);
        body.start(now);
        body.stop(now + (isRace ? 0.080 : 0.098));

        const noiseBuf = this.whiteNoiseBuf || this.noiseBuf;
        if (noiseBuf) {
          const src = ctx.createBufferSource();
          src.buffer = noiseBuf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime((isRace ? 1580 : 1320) + (d2.rasp || 0.5) * (isRace ? 1100 : 920), now);
          bp.frequency.exponentialRampToValueAtTime(isRace ? 460 : 410, now + (isRace ? 0.062 : 0.076));
          bp.Q.value = isRace ? 2.1 : 1.85;
          const nGain = ctx.createGain();
          nGain.gain.setValueAtTime(0.001, now);
          nGain.gain.linearRampToValueAtTime(Math.max(0.002, (isRace ? 0.78 : 0.70) * amp), now + 0.0025);
          nGain.gain.exponentialRampToValueAtTime(0.001, now + (isRace ? 0.070 : 0.084));
          src.connect(bp);
          bp.connect(nGain);
          nGain.connect(this.dspFxBus);
          autoDisconnect(src, [bp, nGain]);
          src.start(now, Math.random() * 1.4, isRace ? 0.080 : 0.096);
        }

        // Subtle turbo flutter undertone on dct_sport turbo cars (gtr, a45, avante_n, m4)
        if (!isRace && isTurbo && hasBoost && now >= this.bovFlutterCooldown) {
          this._triggerTurboFlutter(0.42);
          this.bovFlutterCooldown = now + 0.42;
        }
      } catch (e) {}
    }

    _triggerDspPopLayer(amp, isBurble, t0) {
      if (!this.ctx || !this.dspFxBus || this.muted || this.exhaustMuted) return;
      const dsp = getDspModule();
      const p = dsp && dsp.PRESETS && dsp.PRESETS[this.activeCarId];
      const d2 = resolveDsp2Config(this.dualProfile, p);
      if (d2.popVol <= 0.01) return;
      // Never emit ICE exhaust gunshot crackles on EV when popFreq is 0
      if (p && p.evMode && d2.popFreq <= 0.01) return;

      const ctx = this.ctx;
      const isBang = !isBurble;
      const mobScale = this.isMobileAudio ? 0.58 : 0.76;
      const scaledAmp = Math.min(1.45, (amp || 0.85) * d2.popVol) * mobScale;
      const rasp = d2.rasp;
      const popPitchScale = Math.pow(2, (d2.popPitchSemis + d2.pitchSemis * 0.35) / 12);

      // 1. Deeper exhaust pipe backpressure sub thump
      const thump = ctx.createOscillator();
      thump.type = 'sine';
      const fStart = ((isBang ? 155 : 190) + Math.random() * 45) * popPitchScale;
      thump.frequency.setValueAtTime(fStart, t0);
      thump.frequency.exponentialRampToValueAtTime(Math.max(20, (isBang ? 32 : 48) * popPitchScale), t0 + (isBang ? 0.10 : 0.055));
      const tGain = ctx.createGain();
      tGain.gain.setValueAtTime(0.001, t0);
      tGain.gain.linearRampToValueAtTime(Math.max(0.002, scaledAmp * (isBang ? 0.66 : 0.32)), t0 + 0.0025);
      tGain.gain.exponentialRampToValueAtTime(0.001, t0 + (isBang ? 0.115 : 0.062));
      thump.connect(tGain);
      tGain.connect(this.dspFxBus);
      autoDisconnect(thump, [tGain]);
      thump.start(t0);
      thump.stop(t0 + (isBang ? 0.125 : 0.07));

      // 2. Sharp titanium unburned-fuel crackle/bang burst
      const noiseBuf = this.whiteNoiseBuf || this.noiseBuf;
      if (noiseBuf) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        const crackHz = Math.max(260, Math.min(9000, ((isBang ? 1450 : 2100) + Math.random() * 900 + rasp * 600) * Math.pow(popPitchScale, 0.72)));
        bp.frequency.setValueAtTime(crackHz, t0);
        bp.frequency.exponentialRampToValueAtTime(Math.max(120, (isBang ? 380 : 720) * Math.pow(popPitchScale, 0.65)), t0 + (isBang ? 0.085 : 0.038));
        bp.Q.value = isBang ? 1.35 : 2.4;
        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(0.001, t0);
        cGain.gain.linearRampToValueAtTime(Math.max(0.002, scaledAmp * (isBang ? 0.86 : 0.50)), t0 + 0.0018);
        cGain.gain.exponentialRampToValueAtTime(0.001, t0 + (isBang ? 0.095 : 0.044));
        src.connect(bp);
        bp.connect(cGain);
        cGain.connect(this.dspFxBus);
        autoDisconnect(src, [bp, cGain]);
        src.start(t0, Math.random() * 1.4, isBang ? 0.11 : 0.055);
      }
    }

    _updateDsp(carPhys, def, effRpm, rpmRatio, effThrottle, isShifting, now, audioDt) {
      const dsp = getDspModule();
      const p = dsp && dsp.PRESETS && dsp.PRESETS[this.activeCarId];
      if (!p) return;

      if (this.dspPresetId !== this.activeCarId) {
        this._applyDspPresetConfig(this.activeCarId);
      }

      const d2 = resolveDsp2Config(this.dualProfile, p);
      this._activeDsp2 = d2;
      const isEv = !!p.evMode;

      // Forward upshift detection -> gearbox-personality ignition cut / clutch lift (or EV virtual N e-Shift!)
      const curGear = typeof carPhys.gear === 'number' ? carPhys.gear : 0;
      const speedKmhNow = typeof carPhys.getSpeedKmh === 'function' ? carPhys.getSpeedKmh() : 0;
      const rawThrNow = Math.max(0, Math.min(1, Number(carPhys.throttle) || 0));
      const feelTypeNow = resolveShiftFeelType(carPhys, def);
      if (this.engineTelemetry) {
        this.engineTelemetry.shiftFeelType = feelTypeNow;
      }
      if (this._dspPrevGear >= 1 && curGear > this._dspPrevGear && speedKmhNow > 2 && !carPhys.garageRevving && (isEv || rpmRatio > 0.30)) {
        const isWotShift = typeof carPhys.lastShiftWasWot === 'boolean' ? carPhys.lastShiftWasWot : (rawThrNow >= 0.45);
        this.triggerDspShiftCut(0.78 + rpmRatio * 0.35, {
          carPhys,
          carDef: def,
          feelType: feelTypeNow,
          shiftDuration: carPhys.shiftDuration,
          isWot: isWotShift,
          throttle: rawThrNow,
          boostPsi: carPhys.boostPsi
        });
      }
      this._dspPrevGear = curGear;

      // Update ignition-cut gate (personality-calibrated shift-cut via wall clock, plus ICE-only rhythmic 방방방 fuel-cut / launch / TCS bounce)
      if (this.dspCutTimer > 0) {
        this.dspCutTimer = Math.max(0, this.dspCutTimer - audioDt);
      }
      let cutGate = (now < this._dspCutEndTime || this.dspCutTimer > 0) ? this._dspCutTargetVal : 1.0;
      if (!isEv && carPhys.fuelCutActive) {
        this._lastFuelCutPulse = !!carPhys.fuelCutPulse;
        cutGate = Math.min(cutGate, carPhys.fuelCutPulse ? 0.08 : 1.0);
      } else {
        this._lastFuelCutPulse = false;
        if (!isEv && carPhys.launchControlArmed && carPhys.launchPulse) {
          cutGate = Math.min(cutGate, 0.14);
        } else if (!isEv && carPhys.tcsActive && effThrottle > 0.20 && !isShifting) {
          const tcsWave = Math.sin(carPhys.tcsPhase || 0);
          const tcsDrop = 1.0 - Math.min(0.32, (carPhys.tcsIntensity || 0) * 0.30) * (tcsWave > 0.05 ? 1.0 : 0.18);
          cutGate = Math.min(cutGate, tcsDrop);
        }
      }
      this.dspCutGate = cutGate;

      // Map physics RPM into preset's RPM envelope (NO 11000 clamp — supports EV ioniq6n up to 24000!)
      const baseIdleRpm = typeof p.idleRpm === 'number' ? p.idleRpm : (def.idleRpm || 850);
      const redline = typeof p.redline === 'number' ? p.redline : (def.redline || 8000);
      const idleRpm = isEv
        ? Math.max(0, baseIdleRpm + d2.idleRpmOffset)
        : Math.max(450, Math.min(redline * 0.35, baseIdleRpm + d2.idleRpmOffset));
      const rawDspRpm = isEv
        ? Math.max(0, Math.min(24000, Math.max(Number(carPhys.rpm) || 0, idleRpm + rpmRatio * (redline - idleRpm))))
        : Math.max(idleRpm * 0.85, Math.min(Math.min(24000, redline * 1.04), idleRpm + rpmRatio * (redline - idleRpm)));
      const rpmNorm = Math.max(0, Math.min(1, (rawDspRpm - idleRpm) / Math.max(1000, redline - idleRpm)));

      const prm = this._dspParams;
      prm.rpm = rawDspRpm;
      prm.throttle = effThrottle;
      prm.cutGate = cutGate;
      prm.rasp = d2.rasp;
      prm.drive = d2.drive;
      prm.grit = d2.grit;
      prm.pipeRes = d2.pipeRes;
      prm.subBody = d2.subBody;
      prm.airRush = d2.airRush;
      prm.idleGain = d2.idleGain;
      prm.pitchSemis = d2.pitchSemis;
      prm.idlePitchSemis = d2.idlePitchSemis;
      prm.exoticScream = d2.exoticScream;
      prm.stereoWidth = d2.stereoWidth;

      if (this.dspWorkletNode && this.dspWorkletNode.parameters && typeof this.dspWorkletNode.parameters.get === 'function') {
        const pm = this.dspWorkletNode.parameters;
        const setP = (name, val, tc) => {
          const ap = pm.get(name);
          if (!ap) return;
          if (typeof ap.setTargetAtTime === 'function' && tc > 0) {
            ap.setTargetAtTime(val, now, tc);
          } else if (typeof ap.setValueAtTime === 'function') {
            ap.setValueAtTime(val, now);
          }
        };
        setP('rpm', prm.rpm, 0.012);
        setP('throttle', prm.throttle, 0.016);
        setP('cutGate', prm.cutGate, 0);
        setP('rasp', prm.rasp, 0.025);
        setP('drive', prm.drive, 0.025);
        setP('grit', prm.grit, 0.025);
        setP('pipeRes', prm.pipeRes, 0.025);
        setP('subBody', prm.subBody, 0.025);
        setP('airRush', prm.airRush, 0.025);
        setP('idleGain', prm.idleGain, 0.025);
        setP('pitchSemis', prm.pitchSemis, 0.025);
        setP('idlePitchSemis', prm.idlePitchSemis, 0.025);
        setP('exoticScream', prm.exoticScream, 0.025);
        setP('stereoWidth', prm.stereoWidth, 0.025);
      }

      if (this.dspToneLp && this.dspToneLp.frequency) {
        this.dspToneLp.frequency.setTargetAtTime(d2.revLpHz, now, 0.03);
      }

      // Dynamic 3-Band Formant Tracking: opens metallic upper band with RPM, throttle, pitch & toneOpen
      if (this.dspFormantFilters.length === 3 && Array.isArray(p.formants)) {
        const fGain = Array.isArray(p.formantGain) ? p.formantGain : [1.0, 1.2, 1.1];
        const openScale = 0.86 + rpmNorm * 0.34 + effThrottle * 0.14;
        const pitchFmt = Math.pow(Math.pow(2, d2.pitchSemis / 12), 0.55);
        const tOpen = d2.toneOpen;
        this.dspFormantFilters[0].bp.frequency.setTargetAtTime(p.formants[0] * (0.92 + rpmNorm * 0.22) * pitchFmt * tOpen, now, 0.025);
        this.dspFormantFilters[1].bp.frequency.setTargetAtTime(p.formants[1] * openScale * pitchFmt * tOpen, now, 0.025);
        this.dspFormantFilters[2].bp.frequency.setTargetAtTime(p.formants[2] * (0.88 + rpmNorm * 0.36 + prm.rasp * 0.16) * pitchFmt * tOpen, now, 0.025);
        this.dspFormantFilters[0].g.gain.setTargetAtTime((fGain[0] || 1.0) * d2.formantLow, now, 0.03);
        this.dspFormantFilters[1].g.gain.setTargetAtTime((fGain[1] || 1.2) * d2.formantMid, now, 0.03);
        this.dspFormantFilters[2].g.gain.setTargetAtTime(
          (fGain[2] || 1.1) * d2.formantHigh * (0.55 + Math.pow(rpmNorm, 1.3) * 0.85 + prm.rasp * 0.55),
          now,
          0.03
        );
      }

      // Practical full-power DSP mix gain (dspGain * masterVol, safely bounded before Android HPF + limiter)
      const mixGain = Math.max(0.0, Math.min(0.95, d2.dspGain * d2.masterVol));
      if (this.dspEngineMix) {
        this.dspEngineMix.gain.setTargetAtTime(mixGain, now, 0.025);
      }

      // Space Mode & Optional wallReflectAuto (default OFF -> strictly honor chosen spaceMode & reverbWet!)
      const baseWet = d2.reverbWet;
      let targetWet = baseWet;
      let desiredSpace = d2.spaceMode;
      if (d2.wallReflectAuto) {
        const wallDist = carPhys.trackInfo && typeof carPhys.trackInfo.wallDist === 'number' && isFinite(carPhys.trackInfo.wallDist)
          ? carPhys.trackInfo.wallDist
          : 25;
        if (wallDist < 14) {
          const prox = Math.max(0, Math.min(1, (14 - wallDist) / 10));
          const boostPeak = Math.max(baseWet, 0.38);
          targetWet = baseWet + prox * (boostPeak - baseWet);
        }
        if (desiredSpace !== 'tunnel') {
          if (this.dspSpaceMode === 'open' && wallDist < 6.0) {
            desiredSpace = 'underpass';
          } else if (this.dspSpaceMode === 'underpass' && wallDist > 8.5) {
            desiredSpace = 'open';
          } else {
            desiredSpace = this.dspSpaceMode;
          }
        }
      }
      this._setDspConvolverSpace(desiredSpace);

      if (this.dspRevSend) {
        this.dspRevSend.gain.setTargetAtTime(targetWet, now, 0.08);
      }
      if (this.dspFxRevSend) {
        this.dspFxRevSend.gain.setTargetAtTime(Math.min(0.75, targetWet * 1.45), now, 0.08);
      }
    }

    loadSkidSamples() {
      if (this.skidSamplesLoading || this.skidSamplesReady || !this.ctx) return;
      this.skidSamplesLoading = true;
      const ctx = this.ctx;

      Promise.all([
        fetchDecodeAudio(ctx, './assets/audio/skid_sustain.mp3'),
        fetchDecodeAudio(ctx, './assets/audio/skid_chirp.mp3')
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
          this._retireSynthSkidNodes();
        })
        .catch(() => {
          this.skidSamplesLoading = false;
          this.skidSamplesReady = false;
          this.tireTelemetry.samplesReady = false;
        });
    }

    loadDirtSample() {
      if (this.dirtSampleLoading || this.dirtSampleReady || !this.ctx) return;
      this.dirtSampleLoading = true;
      const ctx = this.ctx;
      fetchDecodeAudio(ctx, './assets/audio/offtrack_dirt.mp3')
        .then((rawDirt) => {
          if (!this.ctx || this.ctx !== ctx) return;
          const dirtLoop = buildSeamlessLoopBuffer(ctx, rawDirt, 0.18, 1.65, 0.22, 0.78);
          this.dirtSrc = ctx.createBufferSource();
          this.dirtSrc.buffer = dirtLoop;
          this.dirtSrc.loop = true;
          this.dirtSrc.connect(this.dirtHp);
          this.dirtSrc.start(0);
          this.dirtSampleReady = true;
          this.dirtSampleLoading = false;
          this.tireTelemetry.dirtSampleReady = true;
        })
        .catch(() => {
          this.dirtSampleLoading = false;
          this.dirtSampleReady = false;
          this.tireTelemetry.dirtSampleReady = false;
        });
    }

    _retireSynthSkidNodes() {
      const nodes = [
        'squealSrc',
        'squealResBSrc',
        'tireOscA',
        'tireOscB',
        'tireOscC',
        'tireLfo',
        'tireChatterLfo',
        'tireBreathLfo'
      ];
      for (let i = 0; i < nodes.length; i++) {
        const k = nodes[i];
        const n = this[k];
        if (!n) continue;
        try { if (typeof n.stop === 'function') n.stop(); } catch (e) {}
        try { if (typeof n.disconnect === 'function') n.disconnect(); } catch (e) {}
        this[k] = null;
      }
      const aux = ['squealFilter', 'squealResBFilter', 'squealGain', 'squealResBGain', 'tireToneGain', 'tireToneFilter', 'tireLfoGain', 'tireChatterDepth', 'tireBreathDepth', 'tireChatterVca'];
      for (let i = 0; i < aux.length; i++) {
        const k = aux[i];
        const n = this[k];
        if (!n) continue;
        try { if (typeof n.disconnect === 'function') n.disconnect(); } catch (e) {}
        this[k] = null;
      }
    }

    _triggerTipIn() {
      if (!this.initialized || !this.ctx || !this.pinkNoiseBuf || !this.engineBus) return;
      const scale = (this.dualProfile && this.dualProfile.rev && this.dualProfile.rev.tipIn) ?? 1.0;
      if (scale <= 0.01) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, now);
      bp.frequency.exponentialRampToValueAtTime(1450, now + 0.14);
      bp.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.28 * scale, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.engineBus);
      autoDisconnect(src, [bp, g]);
      src.start(now, Math.random(), 0.2);
    }

    _triggerTurboFlutter(volScale) {
      if (!this.initialized || !this.ctx || !this.whiteNoiseBuf) return;
      const def = this.activeCarDef;
      if (!def || def.induction !== 'turbo') return;
      const indScale = (this.dualProfile && this.dualProfile.rev && this.dualProfile.rev.inductionGain) ?? 1.0;
      const vScale = (typeof volScale === 'number' && isFinite(volScale)) ? Math.max(0.1, Math.min(1.5, volScale)) : 1.0;
      if (indScale * vScale <= 0.02) return;
      const now = this.ctx.currentTime;
      const step = def.id === 'rx7' ? 0.052 : 0.064;
      const bAmt = Math.max(0.45, this.dualBoost);
      for (let i = 0; i < 4; i++) {
        const t = now + i * step;
        const src = this.ctx.createBufferSource();
        src.buffer = this.whiteNoiseBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2950 - i * 350, t);
        bp.Q.value = 4.6;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(Math.max(0.01, bAmt * indScale * vScale * (0.28 - i * 0.054)), t + 0.013);
        g.gain.exponentialRampToValueAtTime(0.001, t + step * 0.9);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.engineBus);
        autoDisconnect(src, [bp, g]);
        src.start(t, Math.random() * 1.5, step);
      }
    }

    reloadLiveConfig() {
      loadLiveSoundOverrides();
      if (this.activeCarDef) {
        this.dualBuiltCarId = null;
        this.setCarProfile(this.activeCarDef);
      }
    }

    _scheduleSyncedFlame(carPhys, intensity, timeOffset) {
      if (!carPhys || typeof carPhys.triggerExhaustFlame !== 'function') return;
      const dur = 0.06 + Math.min(1.4, intensity || 0.85) * 0.06;
      const delayMs = Math.max(0, Math.round((timeOffset || 0) * 1000));
      if (delayMs <= 4) {
        carPhys.triggerExhaustFlame(dur, intensity);
      } else {
        setTimeout(() => {
          if (carPhys && typeof carPhys.triggerExhaustFlame === 'function') {
            carPhys.triggerExhaustFlame(dur, intensity);
          }
        }, delayMs);
      }
    }

    _triggerDualCrackle(intensity, isBurble, timeOffset, carPhys) {
      if (!this.initialized || !this.ctx || !this.whiteNoiseBuf || !this.dualCrackleShaper) return;
      const prof = this.dualProfile;
      // 1:1 exact flame sync on loud pops/bangs (soft low-RPM burbles stay acoustic-only)
      if (!isBurble && carPhys) {
        this._scheduleSyncedFlame(carPhys, intensity, timeOffset);
      }
      const styleName = (prof && prof.rev && prof.rev.popcornStyle) || this.popcornStyle || 'turbo_crackle';
      const style = POPCORN_SPECS[styleName] || POPCORN_SPECS.turbo_crackle;
      const t = this.ctx.currentTime + (timeOffset || 0);
      const revPitchSemis = (prof && prof.rev && prof.rev.pitchSemis) || 0;
      const pScale = Math.pow(Math.pow(2, revPitchSemis / 12), 0.32);
      const punch = 1.42 * style.gain;
      const amp = Math.max(0.25, Math.min(1.45, intensity || 0.9));

      // Hybrid DSP pilot: use lab's deeper backpressure sub thump + titanium crackle on DSP FX/reverb bus
      if (this._isDspActiveNow() && this.dspFxBus) {
        this._triggerDspPopLayer(amp, isBurble, t);
        return;
      }

      // 1. Mid Exhaust Bang
      const src1 = this.ctx.createBufferSource();
      src1.buffer = this.whiteNoiseBuf;
      const f1 = this.ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.value = (isBurble ? style.midHz * 0.6 : (style.midHz + Math.random() * style.midSpan)) * pScale;
      f1.Q.value = isBurble ? 1.4 : 1.9;
      const g1 = this.ctx.createGain();
      const dur1 = isBurble ? style.dur * 1.4 : style.dur;
      g1.gain.setValueAtTime(Math.max(0.001, (isBurble ? 0.34 : 0.56) * amp * punch), t);
      g1.gain.exponentialRampToValueAtTime(0.001, t + dur1);
      src1.connect(f1);
      f1.connect(g1);
      g1.connect(this.dualCrackleShaper);
      autoDisconnect(src1, [f1, g1]);
      src1.start(t, Math.random() * 1.5, dur1 + 0.02);

      // 2. High Crack Snap
      const src2 = this.ctx.createBufferSource();
      src2.buffer = this.whiteNoiseBuf;
      const f2 = this.ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.value = (style.snapHz * (0.85 + Math.random() * 0.35)) * pScale;
      f2.Q.value = 2.4;
      const g2 = this.ctx.createGain();
      g2.gain.setValueAtTime(Math.max(0.001, (isBurble ? 0.12 : 0.42) * amp * punch), t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.042);
      src2.connect(f2);
      f2.connect(g2);
      g2.connect(this.dualBusCrackle);
      autoDisconnect(src2, [f2, g2]);
      src2.start(t, Math.random() * 1.5, 0.05);

      // 3. Low Pipe Thump
      const th = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      th.type = 'triangle';
      th.frequency.setValueAtTime((isBurble ? style.thumpHz * 0.72 : style.thumpHz) * pScale, t);
      th.frequency.exponentialRampToValueAtTime(Math.max(24, 32 * pScale), t + 0.085);
      tg.gain.setValueAtTime(Math.max(0.001, (isBurble ? 0.32 : 0.52) * amp * punch), t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      th.connect(tg);
      tg.connect(this.dualCrackleShaper);
      autoDisconnect(th, [tg]);
      th.start(t);
      th.stop(t + 0.105);
    }

    playPopcornBang(intensity, kind, carPhys) {
      if (!this.initialized || !this.ctx || this.muted || this.ctx.state !== 'running') return;
      const prof = this.dualProfile;
      const dspActive = this._isDspActiveNow();
      const dsp = dspActive ? getDspModule() : null;
      const preset = dsp && dsp.PRESETS && dsp.PRESETS[this.activeCarId];
      const isEv = !!(preset && preset.evMode);
      const d2 = dspActive ? resolveDsp2Config(prof, preset) : null;

      const popVol = dspActive
        ? d2.popVol
        : ((prof && prof.rev && typeof prof.rev.crackleVolume === 'number') ? prof.rev.crackleVolume : 1.0);
      const popFreq = dspActive
        ? d2.popFreq
        : ((prof && prof.rev && typeof prof.rev.crackleFreq === 'number') ? prof.rev.crackleFreq : 0.8);

      const styleName = (prof && prof.rev && prof.rev.popcornStyle) || this.popcornStyle || 'turbo_crackle';
      const style = POPCORN_SPECS[styleName] || POPCORN_SPECS.turbo_crackle;
      const kindMult = kind === 'shift' ? 1.12 : kind === 'limiter' ? 1.05 : 1.0;
      const amp = Math.max(0.28, Math.min(1.42, (intensity || 0.85) * kindMult));
      const now = this.ctx.currentTime;

      // Gearbox-personality shift cut / clutch lift / N e-Shift pulse on Sound Engine 2.0 DSP cars
      if (kind === 'shift' && dspActive) {
        const carDef = (carPhys && carPhys.carDef) || this.activeCarDef;
        const feelType = resolveShiftFeelType(carPhys, carDef);
        const rawThr = carPhys && typeof carPhys.throttle === 'number' ? Math.max(0, Math.min(1, carPhys.throttle)) : 0.9;
        const isWotShift = carPhys && typeof carPhys.lastShiftWasWot === 'boolean' ? carPhys.lastShiftWasWot : (rawThr >= 0.45);
        this.triggerDspShiftCut(amp, {
          carPhys,
          carDef,
          feelType,
          shiftDuration: carPhys && carPhys.shiftDuration,
          isWot: isWotShift,
          throttle: rawThr,
          boostPsi: carPhys && carPhys.boostPsi
        });
        if (isEv && popFreq <= 0.01) {
          this.engineTelemetry.lastPopAmp = amp;
          return;
        }
        // Gentle partial-throttle cruise shift: torque dip only, skip loud BRAP pop explosion
        if (!isWotShift && rawThr < 0.45) {
          return;
        }
        // MT clutch shifts stay mechanical; suppress excessive multi-pop DCT bursts on manual shifts
        if (feelType === 'mt_sport' || feelType === 'mt_rotary' || feelType === 'mt_muscle') {
          if (popVol <= 0.001 || popFreq <= 0.001) return;
          if (feelType === 'mt_sport' && popFreq < 0.75) return;
          this.engineTelemetry.popCount = (this.engineTelemetry.popCount || 0) + 1;
          this.engineTelemetry.lastPopAmp = amp * 0.82;
          this._triggerDualCrackle(amp * 0.82, false, 0, carPhys);
          return;
        }
      }

      if (kind === 'limiter') {
        if (now < this._dspLimiterPopCooldown) return;
        this._dspLimiterPopCooldown = now + 0.065;
      }

      if (popVol <= 0.001 || popFreq <= 0.001) return;
      if (isEv && popFreq <= 0.01) return;

      if (kind !== 'shift' && kind !== 'limiter' && popFreq < 1.0 && Math.random() > popFreq) {
        return;
      }

      this.engineTelemetry.popCount = (this.engineTelemetry.popCount || 0) + 1;
      this.engineTelemetry.lastPopAmp = amp;

      this._triggerDualCrackle(amp, false, 0, carPhys);

      const g1 = (style.gapMs[0] + Math.random() * (style.gapMs[1] - style.gapMs[0])) / 1000;
      if (Math.random() < style.doubleP * Math.min(1.25, popFreq)) {
        this._triggerDualCrackle(amp * (0.74 + Math.random() * 0.24), false, g1, carPhys);
      }
      if (kind !== 'limiter' && popFreq > 0.7 && Math.random() < style.tripleP * Math.min(1.25, popFreq)) {
        this._triggerDualCrackle(amp * (0.62 + Math.random() * 0.22), false, g1 * 2.05, carPhys);
      }
    }

    playCollisionSound(intensity, type, meta) {
      if (!this.initialized || !this.ctx || !this.comp || !this.noiseBuf || this.muted) return;
      if (this.ctx.state !== 'running') return;

      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const amp = Math.max(0.16, Math.min(1.0, intensity || 0.5));
        const whiteBuf = this.whiteNoiseBuf || this.noiseBuf;

        if (type === 'landing') {
          const susp = (meta && meta.susp) || 'stock';
          const massR = Math.max(0.70, Math.min(1.35, (meta && meta.massRatio) || 1.0));
          const isSolidRear = !!(meta && meta.rearType === 'solid_axle');
          const isHard = susp === 'hard';
          const isSoft = susp === 'soft';
          const durScale = (isSoft ? 1.25 : isHard ? 0.82 : 1.0) * (0.85 + 0.22 * massR);
          const massPitch = 1.0 / Math.pow(massR, 0.35);

          // 1. Deep mass-weighted hydraulic suspension compression chest-thump
          const subOsc = ctx.createOscillator();
          subOsc.type = 'sine';
          subOsc.frequency.setValueAtTime(((isHard ? 98 : isSoft ? 74 : 84) + amp * 24) * massPitch, now);
          subOsc.frequency.exponentialRampToValueAtTime(24 * massPitch, now + 0.17 * durScale);
          const subGain = ctx.createGain();
          subGain.gain.setValueAtTime(0.001, now);
          subGain.gain.linearRampToValueAtTime(Math.min(0.92, 0.78 * amp * (0.85 + 0.22 * massR)), now + 0.006);
          subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19 * durScale);
          subOsc.connect(subGain);
          subGain.connect(this.comp);
          autoDisconnect(subOsc, [subGain]);
          subOsc.start(now);
          subOsc.stop(now + 0.20 * durScale);

          // 2. Secondary rear-axle settle thump (+38ms delayed — authentic front-then-rear touchdown cadence!)
          const rearT = now + 0.038;
          const rearOsc = ctx.createOscillator();
          rearOsc.type = 'sine';
          rearOsc.frequency.setValueAtTime(((isSolidRear ? 88 : 72) + amp * 16) * massPitch, rearT);
          rearOsc.frequency.exponentialRampToValueAtTime(28 * massPitch, rearT + 0.13 * durScale);
          const rearGain = ctx.createGain();
          rearGain.gain.setValueAtTime(0.001, rearT);
          rearGain.gain.linearRampToValueAtTime(0.46 * amp * (isSolidRear ? 1.15 : 1.0), rearT + 0.007);
          rearGain.gain.exponentialRampToValueAtTime(0.001, rearT + 0.14 * durScale);
          rearOsc.connect(rearGain);
          rearGain.connect(this.comp);
          autoDisconnect(rearOsc, [rearGain]);
          rearOsc.start(rearT);
          rearOsc.stop(rearT + 0.15 * durScale);

          // 3. Chassis & shock-tower damper resonance (tighter metallic bite on hard/solid-axle setups)
          const springOsc = ctx.createOscillator();
          springOsc.type = 'triangle';
          springOsc.frequency.setValueAtTime((isHard || isSolidRear ? 168 : 132) * massPitch, now);
          springOsc.frequency.exponentialRampToValueAtTime(52 * massPitch, now + 0.105 * durScale);
          const springGain = ctx.createGain();
          springGain.gain.setValueAtTime(0.001, now);
          springGain.gain.linearRampToValueAtTime(0.28 * amp * (isHard || isSolidRear ? 1.18 : 0.92), now + 0.005);
          springGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12 * durScale);
          springOsc.connect(springGain);
          springGain.connect(this.comp);
          autoDisconnect(springOsc, [springGain]);
          springOsc.start(now);
          springOsc.stop(now + 0.13 * durScale);

          // 4. Heavy rubber tire-to-asphalt pneumatic slap
          const slapSrc = ctx.createBufferSource();
          slapSrc.buffer = this.noiseBuf;
          const slapBp = ctx.createBiquadFilter();
          slapBp.type = 'bandpass';
          slapBp.frequency.setValueAtTime((isHard ? 245 : 175) * massPitch, now);
          slapBp.Q.value = 1.45;
          const slapGain = ctx.createGain();
          slapGain.gain.setValueAtTime(0.001, now);
          slapGain.gain.linearRampToValueAtTime(0.52 * amp, now + 0.004);
          slapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14 * durScale);
          slapSrc.connect(slapBp);
          slapBp.connect(slapGain);
          slapGain.connect(this.comp);
          autoDisconnect(slapSrc, [slapBp, slapGain]);
          slapSrc.start(now, Math.random() * 1.4, 0.16 * durScale);

          // 5. Heavy touchdown underbody/splitter metallic scrape
          if (amp > 0.60) {
            const scrapeAmt = (amp - 0.60) / 0.40;
            const scSrc = ctx.createBufferSource();
            scSrc.buffer = whiteBuf;
            const scBp = ctx.createBiquadFilter();
            scBp.type = 'bandpass';
            scBp.frequency.setValueAtTime(1850, now + 0.012);
            scBp.frequency.exponentialRampToValueAtTime(980, now + 0.16);
            scBp.Q.value = 3.0;
            const scGain = ctx.createGain();
            scGain.gain.setValueAtTime(0.001, now + 0.012);
            scGain.gain.linearRampToValueAtTime(0.26 * scrapeAmt, now + 0.024);
            scGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
            scSrc.connect(scBp);
            scBp.connect(scGain);
            scGain.connect(this.comp);
            autoDisconnect(scSrc, [scBp, scGain]);
            scSrc.start(now + 0.012, Math.random() * 1.2, 0.18);
          }
          return;
        }

        if (type === 'wall') {
          const thumpOsc = ctx.createOscillator();
          thumpOsc.type = 'sine';
          thumpOsc.frequency.setValueAtTime(145 + amp * 35, now);
          thumpOsc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
          const thumpGain = ctx.createGain();
          thumpGain.gain.setValueAtTime(0.001, now);
          thumpGain.gain.linearRampToValueAtTime(0.66 * amp, now + 0.004);
          thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
          thumpOsc.connect(thumpGain);
          thumpGain.connect(this.comp);
          autoDisconnect(thumpOsc, [thumpGain]);
          thumpOsc.start(now);
          thumpOsc.stop(now + 0.16);

          const clangSrc = ctx.createBufferSource();
          clangSrc.buffer = whiteBuf;
          const clangBp = ctx.createBiquadFilter();
          clangBp.type = 'bandpass';
          clangBp.frequency.setValueAtTime(1180 + amp * 260, now);
          clangBp.Q.value = 5.5;
          const clangGain = ctx.createGain();
          clangGain.gain.setValueAtTime(0.001, now);
          clangGain.gain.linearRampToValueAtTime(0.42 * amp, now + 0.003);
          clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
          clangSrc.connect(clangBp);
          clangBp.connect(clangGain);
          clangGain.connect(this.comp);
          autoDisconnect(clangSrc, [clangBp, clangGain]);
          clangSrc.start(now, Math.random() * 1.2, 0.23);

          const scrapeSrc = ctx.createBufferSource();
          scrapeSrc.buffer = whiteBuf;
          const scrapeBp = ctx.createBiquadFilter();
          scrapeBp.type = 'bandpass';
          scrapeBp.frequency.setValueAtTime(2650, now);
          scrapeBp.Q.value = 2.0;
          const scrapeGain = ctx.createGain();
          scrapeGain.gain.setValueAtTime(0.001, now);
          scrapeGain.gain.linearRampToValueAtTime(0.28 * amp, now + 0.006);
          scrapeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
          scrapeSrc.connect(scrapeBp);
          scrapeBp.connect(scrapeGain);
          scrapeGain.connect(this.comp);
          autoDisconnect(scrapeSrc, [scrapeBp, scrapeGain]);
          scrapeSrc.start(now, Math.random() * 1.2, 0.19);
          return;
        }

        // Car-to-car collision (V22: physically scaled 1.5x energy, sub-bass punch + metallic crunch + high-impact clang)
        const carAmp = Math.max(0.24, Math.min(1.55, (intensity || 0.5) * 1.12));
        const durMult = 1.0 + Math.max(0, carAmp - 0.6) * 0.42;

        // 1) Heavy chassis sub-bass impact thud
        const subOsc = ctx.createOscillator();
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(74 + carAmp * 22, now);
        subOsc.frequency.exponentialRampToValueAtTime(22, now + 0.15 * durMult);
        const subGain = ctx.createGain();
        subGain.gain.setValueAtTime(0.001, now);
        subGain.gain.linearRampToValueAtTime(0.68 * carAmp, now + 0.003);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17 * durMult);
        subOsc.connect(subGain);
        subGain.connect(this.comp);
        autoDisconnect(subOsc, [subGain]);
        subOsc.start(now);
        subOsc.stop(now + 0.18 * durMult);

        // 2) Structural body-panel slam
        const bodyOsc = ctx.createOscillator();
        bodyOsc.type = 'triangle';
        bodyOsc.frequency.setValueAtTime(126 + carAmp * 28, now);
        bodyOsc.frequency.exponentialRampToValueAtTime(38, now + 0.13 * durMult);
        const bodyGain = ctx.createGain();
        bodyGain.gain.setValueAtTime(0.001, now);
        bodyGain.gain.linearRampToValueAtTime(0.70 * carAmp, now + 0.003);
        bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14 * durMult);
        bodyOsc.connect(bodyGain);
        bodyGain.connect(this.comp);
        autoDisconnect(bodyOsc, [bodyGain]);
        bodyOsc.start(now);
        bodyOsc.stop(now + 0.15 * durMult);

        // 3) Bumper & fender compression crunch
        const crunchSrc = ctx.createBufferSource();
        crunchSrc.buffer = this.noiseBuf;
        const crunchBp = ctx.createBiquadFilter();
        crunchBp.type = 'bandpass';
        crunchBp.frequency.setValueAtTime(520 + carAmp * 140, now);
        crunchBp.Q.value = 1.9;
        const crunchGain = ctx.createGain();
        crunchGain.gain.setValueAtTime(0.001, now);
        crunchGain.gain.linearRampToValueAtTime(0.58 * carAmp, now + 0.003);
        crunchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17 * durMult);
        crunchSrc.connect(crunchBp);
        crunchBp.connect(crunchGain);
        crunchGain.connect(this.comp);
        autoDisconnect(crunchSrc, [crunchBp, crunchGain]);
        crunchSrc.start(now, Math.random() * 1.2, 0.19 * durMult);

        // 4) High-energy metallic snap & hard-impact sheet-metal clang
        const snapSrc = ctx.createBufferSource();
        snapSrc.buffer = whiteBuf;
        const snapBp = ctx.createBiquadFilter();
        snapBp.type = 'bandpass';
        snapBp.frequency.setValueAtTime(1650 + Math.random() * 650, now);
        snapBp.Q.value = 2.6;
        const snapGain = ctx.createGain();
        snapGain.gain.setValueAtTime(0.001, now);
        snapGain.gain.linearRampToValueAtTime(0.42 * carAmp, now + 0.002);
        snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085 * durMult);
        snapSrc.connect(snapBp);
        snapBp.connect(snapGain);
        snapGain.connect(this.comp);
        autoDisconnect(snapSrc, [snapBp, snapGain]);
        snapSrc.start(now, Math.random() * 1.2, 0.10 * durMult);

        if (carAmp > 0.78) {
          const clangAmt = Math.min(1.0, (carAmp - 0.78) / 0.72);
          const clangSrc = ctx.createBufferSource();
          clangSrc.buffer = whiteBuf;
          const clangBp = ctx.createBiquadFilter();
          clangBp.type = 'bandpass';
          clangBp.frequency.setValueAtTime(2850 + Math.random() * 550, now + 0.005);
          clangBp.frequency.exponentialRampToValueAtTime(1400, now + 0.22);
          clangBp.Q.value = 4.2;
          const clangGain = ctx.createGain();
          clangGain.gain.setValueAtTime(0.001, now + 0.005);
          clangGain.gain.linearRampToValueAtTime(0.38 * clangAmt, now + 0.010);
          clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
          clangSrc.connect(clangBp);
          clangBp.connect(clangGain);
          clangGain.connect(this.comp);
          autoDisconnect(clangSrc, [clangBp, clangGain]);
          clangSrc.start(now + 0.005, Math.random() * 1.2, 0.25);
        }
      } catch (e) {
        // Ignore transient Web Audio error
      }
    }

    setCarProfile(carDef) {
      if (!carDef) return;
      const prevCarId = this.activeCarId;
      const prevBuiltCarId = this.dualBuiltCarId;
      this.activeCarDef = carDef;
      this.activeCarId = carDef.id || 'mx5';
      this.soundType = carDef.soundType || 'i4_na';
      this.dualProfile = resolveDualProfile(carDef);
      this.popcornStyle = (this.dualProfile.rev && this.dualProfile.rev.popcornStyle) || carDef.popcornStyle || 'turbo_crackle';

      const engVer = resolveEngineVersion(this.dualProfile, this.activeCarId);
      const wantDsp = isDspCarId(this.activeCarId) && engVer !== '1.0';
      const carChanged = prevCarId !== this.activeCarId;
      const reloaded = prevBuiltCarId !== this.activeCarId;
      if (carChanged || this._activeEngineVersion !== engVer) {
        this._dspPrevGear = 0;
        this.dspCutTimer = 0;
        this._dspCutEndTime = 0;
        this.dspCutGate = 1.0;
        this._dspCutTargetVal = 0.06;
        this._dspShiftCutCooldown = 0;
        this._dspLimiterPopCooldown = 0;
        this._lastFuelCutPulse = false;
        this._lastMobileParamTime = 0;
        this._dspParams.cutGate = 1.0;
      }
      this._activeEngineVersion = engVer;
      this._dspWantActive = wantDsp;

      if (this.initialized && this.dualBuiltCarId !== this.activeCarId) {
        this._buildDualEngineNodes(carDef);
      }

      if (this.initialized && this.ctx) {
        const now = this.ctx.currentTime;
        if (wantDsp) {
          this._ensureDspGraph();
          if (this.dspReady && (carChanged || reloaded || this.dspPresetId !== this.activeCarId)) {
            this._applyDspPresetConfig(this.activeCarId);
          }
        } else {
          // Engine 1.0 or non-DSP car: smoothly mute DSP & restore full legacy mix immediately
          this._activeDsp2 = null;
          if (this.dspEngineMix) {
            this.dspEngineMix.gain.setTargetAtTime(0.0, now, 0.02);
          }
          const mix = (this.dualProfile && this.dualProfile.rev && this.dualProfile.rev.mix) || { core: 0.85, exhaust: 0.9, intake: 0.75 };
          if (this.revBusCore) this.revBusCore.gain.setTargetAtTime(mix.core ?? 0.85, now, 0.02);
          if (this.revBusExhaust) this.revBusExhaust.gain.setTargetAtTime(mix.exhaust ?? 0.9, now, 0.02);
          if (this.revBusIntake) this.revBusIntake.gain.setTargetAtTime(mix.intake ?? 0.75, now, 0.02);
          if (this.revBusInduction) this.revBusInduction.gain.setTargetAtTime(this.dualProfile.rev.inductionGain ?? 1.0, now, 0.02);
        }
      }

      this._dspActiveNow = this._isDspActiveNow();
      if (this.engineTelemetry) {
        this.engineTelemetry.soundType = this.soundType;
        this.engineTelemetry.popStyle = this.popcornStyle;
        this.engineTelemetry.engineVersion = this._activeEngineVersion;
        this.engineTelemetry.dspActive = this._dspActiveNow;
        this.engineTelemetry.dspMode = this.dspMode;
        this.engineTelemetry.spaceMode = this.dspSpaceMode;
      }
    }

    _saveMixerState() {
      try {
        localStorage.setItem(VOLUME_STORAGE_KEY, String(this.volume));
        localStorage.setItem(
          MIXER_STORAGE_KEY,
          JSON.stringify({
            master: this.volume,
            exhaust: this.exhaustVolume,
            sfx: this.sfxVolume,
            muted: this.muted,
            exhaustMuted: this.exhaustMuted,
            sfxMuted: this.sfxMuted
          })
        );
      } catch (e) {}
    }

    _applyChannelGains() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, now, 0.035);
      }
      if (this.exhaustGain) {
        this.exhaustGain.gain.setTargetAtTime(this.exhaustMuted ? 0 : this.exhaustVolume, now, 0.035);
      }
      if (this.sfxGain) {
        this.sfxGain.gain.setTargetAtTime(this.sfxMuted ? 0 : this.sfxVolume, now, 0.035);
      }
    }

    getVolume() {
      return this.volume;
    }

    getVolumes() {
      return {
        master: this.volume,
        exhaust: this.exhaustVolume,
        sfx: this.sfxVolume,
        muted: this.muted,
        exhaustMuted: this.exhaustMuted,
        sfxMuted: this.sfxMuted
      };
    }

    setVolume(vol) {
      this.setChannelVolume('master', vol);
    }

    setChannelVolume(channel, vol) {
      const clamped = Math.max(0, Math.min(1, Number(vol) || 0));
      if (channel === 'exhaust') {
        this.exhaustVolume = clamped;
        if (clamped > 0 && this.exhaustMuted) this.exhaustMuted = false;
      } else if (channel === 'sfx') {
        this.sfxVolume = clamped;
        if (clamped > 0 && this.sfxMuted) this.sfxMuted = false;
      } else {
        this.volume = clamped;
        if (clamped > 0 && this.muted) this.muted = false;
      }
      this._saveMixerState();
      this._applyChannelGains();
    }

    toggleChannelMute(channel) {
      if (channel === 'exhaust') {
        this.exhaustMuted = !this.exhaustMuted;
      } else if (channel === 'sfx') {
        this.sfxMuted = !this.sfxMuted;
      } else {
        this.muted = !this.muted;
      }
      this._saveMixerState();
      this._applyChannelGains();
      return this.getVolumes();
    }

    setMuted(muted) {
      this.muted = !!muted;
      this._saveMixerState();
      this._applyChannelGains();
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    setSlipstream(strength) {
      const s = Math.max(0, Math.min(1, Number(strength) || 0));
      this.slipstreamStrength = s;
    }

    silence() {
      if (!this.initialized || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.prevAudioThrottle = 0;
      this.dualBoost = 0;
      this.dspCutTimer = 0;
      this._dspCutEndTime = 0;
      this.dspCutGate = 1.0;
      this._dspParams.cutGate = 1.0;
      this._dspPrevGear = 0;
      this._dspActiveNow = false;
      if (this.dspEngineMix) this.dspEngineMix.gain.setTargetAtTime(0.0, now, 0.04);
      if (this.dualEngMaster) this.dualEngMaster.gain.setTargetAtTime(0.0001, now, 0.06);
      if (this.idleXfadeGain) this.idleXfadeGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.revXfadeGain) this.revXfadeGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.scrubGain) this.scrubGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.squealGain) this.squealGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.squealResBGain) this.squealResBGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.tireChatterDepth) this.tireChatterDepth.gain.setTargetAtTime(0.0, now, 0.04);
      if (this.tireBreathDepth) this.tireBreathDepth.gain.setTargetAtTime(0.0, now, 0.04);
      if (this.tireToneGain) this.tireToneGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.sizzleGain) this.sizzleGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.gravelGain) this.gravelGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.skidSustainGain) this.skidSustainGain.gain.setTargetAtTime(0.0, now, 0.04);
      if (this.skidChirpGain) this.skidChirpGain.gain.setTargetAtTime(0.0, now, 0.04);
      if (this.dirtSampleGain) this.dirtSampleGain.gain.setTargetAtTime(0.0, now, 0.04);
      if (this.kerbGain) this.kerbGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.windLowGain) this.windLowGain.gain.setTargetAtTime(0.0, now, 0.05);
      if (this.windGain) this.windGain.gain.setTargetAtTime(0.0, now, 0.05);
      this._silenceRemoteVoices(now);
      this.prevSlideAmt = 0;
      this.skidBiteEnv = 0;
      this.engineTelemetry.realVol = 0;
      this.engineTelemetry.offLoadVol = 0;
      this.engineTelemetry.idleVol = 0;
      this.engineTelemetry.dspActive = false;
      this.engineTelemetry.dspMode = this.dspMode;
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
    }

    _triggerPassByWhoosh(intensity, camBoost) {
      if (!this.initialized || !this.ctx || !this.comp || this.muted || this.ctx.state !== 'running') return;
      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const dur = 0.16 + Math.random() * 0.08;
        const src = ctx.createBufferSource();
        src.buffer = this.pinkNoiseBuf || this.noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        const startHz = 1250 + intensity * 850 + Math.random() * 260;
        bp.frequency.setValueAtTime(startHz, now);
        bp.frequency.exponentialRampToValueAtTime(340 + intensity * 160, now + dur);
        bp.Q.value = 1.65;

        const g = ctx.createGain();
        const peak = Math.min(0.24, (0.065 + intensity * 0.105) * (camBoost || 1.0));
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + dur * 0.32);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        src.connect(bp);
        bp.connect(g);
        g.connect(this.comp);
        autoDisconnect(src, [bp, g]);
        src.start(now, Math.random() * 1.2, dur + 0.03);
      } catch (e) {}
    }

    update(carPhys, active, audioOpts) {
      if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
      if (!active || !carPhys || this.muted) {
        if (carPhys && carPhys.pendingPops) carPhys.pendingPops.length = 0;
        if (carPhys && carPhys.pendingImpacts) carPhys.pendingImpacts.length = 0;
        this.silence();
        return;
      }

      const now = this.ctx.currentTime;
      const audioDt = this._lastAudioTime > 0 ? Math.min(0.05, Math.max(0.001, now - this._lastAudioTime)) : 1 / 60;
      this._lastAudioTime = now;
      const def = carPhys.carDef;
      const liveProfEntry = ApexGP.DualSoundConfig && def && ApexGP.DualSoundConfig[def.id];
      const liveVer = resolveEngineVersion(liveProfEntry || this.dualProfile, def && def.id);
      if (def.id !== this.dualBuiltCarId || liveVer !== this._activeEngineVersion) {
        this.setCarProfile(def);
      }

      const prof = this.dualProfile;
      const idleTpl = this.activeIdleTpl || SOUND_TEMPLATES.i4_na;
      const revTpl = this.activeRevTpl || SOUND_TEMPLATES.i4_na;

      // Ensure dual engine gate is fully open at 1.0 (engineTrim 0.65 + engineComp -6dB match tuner 1:1)
      this.dualEngMaster.gain.setTargetAtTime(1.0, now, 0.03);

      carPhys._audioDrivenFlames = true;
      // Trigger queued shift / limiter popcorn bangs (1:1 flame-synced via carPhys)
      if (carPhys.pendingPops && carPhys.pendingPops.length > 0) {
        while (carPhys.pendingPops.length > 0) {
          const pop = carPhys.pendingPops.shift();
          if (pop.kind === 'shift' || pop.kind === 'limiter') {
            this.playPopcornBang(pop.intensity, pop.kind, carPhys);
          }
        }
      }

      // Trigger queued one-shot wall / car-to-car / landing impacts
      if (carPhys.pendingImpacts && carPhys.pendingImpacts.length > 0) {
        while (carPhys.pendingImpacts.length > 0) {
          const imp = carPhys.pendingImpacts.shift();
          this.playCollisionSound(imp.intensity, imp.type, imp);
        }
      }

      // On Android/mobile, throttle continuous AudioParam scheduling to ~30Hz to prevent audio thread xruns/crackles
      if (this.isMobileAudio) {
        if (this._lastMobileParamTime && now - this._lastMobileParamTime < 0.032) {
          // Fast-path ICE fuel-cut rev-limiter edge so 방방방 cuts stay razor sharp even at 30Hz mobile param rate
          if (this._dspActiveNow && carPhys.fuelCutActive) {
            const dspFast = getDspModule();
            const pFast = dspFast && dspFast.PRESETS && dspFast.PRESETS[this.activeCarId];
            if (!(pFast && pFast.evMode)) {
              const pulseNow = !!carPhys.fuelCutPulse;
              if (pulseNow !== this._lastFuelCutPulse) {
                this._lastFuelCutPulse = pulseNow;
                const cutVal = (now < this._dspCutEndTime) ? this._dspCutTargetVal : (pulseNow ? 0.08 : 1.0);
                this.dspCutGate = cutVal;
                this._dspParams.cutGate = cutVal;
                if (this.dspWorkletNode && this.dspWorkletNode.parameters && typeof this.dspWorkletNode.parameters.get === 'function') {
                  const cp = this.dspWorkletNode.parameters.get('cutGate');
                  if (cp && typeof cp.setValueAtTime === 'function') cp.setValueAtTime(cutVal, now);
                }
              }
            }
          }
          return;
        }
        this._lastMobileParamTime = now;
      }

      // Map physics RPM [def.idleRpm .. def.redline] -> tuner RPM [prof.idle.targetRpm .. def.redline]
      // so idle, crossfade, and rev firing frequencies match sound-tuner.html 1:1
      const physIdleRpm = def.idleRpm || 800;
      const physRedline = def.redline || 7800;
      const idleTargetRpm = prof.idle.targetRpm || 750;
      const rpmRatio = Math.max(0, Math.min(1, (carPhys.rpm - physIdleRpm) / Math.max(500, physRedline - physIdleRpm)));
      const effRpm = idleTargetRpm + rpmRatio * Math.max(500, physRedline - idleTargetRpm);
      const rpmAboveIdle = Math.max(0, effRpm - idleTargetRpm);

      const isShifting = carPhys.shiftTimer > 0 && carPhys.shiftDir >= 0;
      const rawThrottle = Math.max(0, Math.min(1, carPhys.throttle || 0));
      const effThrottle = isShifting ? 0 : rawThrottle;
      const prevThr = this.prevAudioThrottle;
      this.prevAudioThrottle = effThrottle;

      // Tip-in air gulp on sudden throttle stab
      if (effThrottle > 0.35 && prevThr <= 0.15 && now >= this.tipInCooldown) {
        this._triggerTipIn();
        this.tipInCooldown = now + 0.35;
      }

      // 1. Crossfade Bridge (Idle Engine A <-> Rev Engine B, identical to sound-tuner.html)
      const xf = prof.crossfade || { spanRpm: 580, curveMode: 'early_rev', throttleAssist: 0.42 };
      const spanRpm = Math.max(80, xf.spanRpm || 580);
      const assist = effThrottle * (spanRpm * (xf.throttleAssist ?? 0.42));
      const rawT = Math.min(1, Math.max(0, (rpmAboveIdle + assist) / spanRpm));
      let xfT = rawT;
      if (xf.curveMode === 'idle_hold' || xf.curveMode === 0) xfT = Math.pow(rawT, 1.55);
      else if (xf.curveMode === 'early_rev' || xf.curveMode === 2) xfT = Math.pow(rawT, 0.62);

      const idleGain = Math.cos(xfT * Math.PI * 0.5);
      const revGain = Math.sin(xfT * Math.PI * 0.5);
      const pTc = this.isMobileAudio ? 0.042 : 0.025;

      // Sound Engine 2.0 DSP routing: mute legacy combustion core only when DSP is actively running
      const dspActive = this._isDspActiveNow();
      this._dspActiveNow = dspActive;
      const dspMod = dspActive ? getDspModule() : null;
      const dspPresetNow = dspMod && dspMod.PRESETS && dspMod.PRESETS[this.activeCarId];
      const isEvDsp = !!(dspActive && dspPresetNow && dspPresetNow.evMode);
      const revMix = (prof && prof.rev && prof.rev.mix) || { core: 0.85, exhaust: 0.9, intake: 0.75 };
      if (dspActive) {
        this.idleXfadeGain.gain.setTargetAtTime(0.0, now, pTc);
        this.revXfadeGain.gain.setTargetAtTime(revGain, now, this.isMobileAudio ? 0.036 : 0.02);
        if (this.revBusCore) this.revBusCore.gain.setTargetAtTime(0.0, now, pTc);
        if (this.revBusExhaust) this.revBusExhaust.gain.setTargetAtTime(0.0, now, pTc);
        if (isEvDsp) {
          // EV 2.0 synthesizes the full spaceship N Active Sound+ core — mute legacy EV oscs to avoid doubling
          if (this.revBusInduction) this.revBusInduction.gain.setTargetAtTime(0.0, now, pTc);
          if (this.revBusIntake) this.revBusIntake.gain.setTargetAtTime(0.0, now, pTc);
        } else {
          if (this.revBusInduction) this.revBusInduction.gain.setTargetAtTime(prof.rev.inductionGain ?? 1.0, now, pTc);
          if (this.revBusIntake) this.revBusIntake.gain.setTargetAtTime(revMix.intake ?? 0.75, now, pTc);
        }
        this._updateDsp(carPhys, def, effRpm, rpmRatio, effThrottle, isShifting, now, audioDt);
      } else {
        this.idleXfadeGain.gain.setTargetAtTime(idleGain, now, this.isMobileAudio ? 0.036 : 0.02);
        this.revXfadeGain.gain.setTargetAtTime(revGain, now, this.isMobileAudio ? 0.036 : 0.02);
        if (this.revBusCore) this.revBusCore.gain.setTargetAtTime(revMix.core ?? 0.85, now, pTc);
        if (this.revBusExhaust) this.revBusExhaust.gain.setTargetAtTime(revMix.exhaust ?? 0.9, now, pTc);
        if (this.revBusIntake) this.revBusIntake.gain.setTargetAtTime(revMix.intake ?? 0.75, now, pTc);
        if (this.revBusInduction) this.revBusInduction.gain.setTargetAtTime(prof.rev.inductionGain ?? 1.0, now, pTc);
        if (this.dspEngineMix) this.dspEngineMix.gain.setTargetAtTime(0.0, now, 0.025);
        this._dspPrevGear = typeof carPhys.gear === 'number' ? carPhys.gear : 0;
      }

      // 2. [ENGINE A: IDLE DEDICATED DSP]
      const idlePitchMult = Math.pow(2, (prof.idle.pitchSemis || 0) / 12);
      const idleFilterScale = Math.pow(idlePitchMult, 0.58);
      const idleFiringHz = ((effRpm / 60) * idleTpl.fireOrder) * idlePitchMult;
      const minIdleOscHz = this.isMobileAudio ? 34 : 18;

      for (let i = 0; i < this.idleOscs.length; i++) {
        const item = this.idleOscs[i];
        const targetHz = Math.max(minIdleOscHz, idleFiringHz * item.cfg.h);
        item.osc.frequency.setTargetAtTime(targetHz, now, pTc);
      }
      const idleBody = prof.idle.body || 1.0;
      const idleWarmthHz = (prof.idle.warmthHz || idleTpl.idleWarmth) * idleBody * idleFilterScale;
      this.idleLowpass.frequency.setTargetAtTime(
        this.isMobileAudio ? Math.min(420, Math.max(190, idleWarmthHz * 1.15)) : idleWarmthHz,
        now,
        pTc
      );
      this.idleSubEq.frequency.setTargetAtTime((this.isMobileAudio ? 122 : 88) * idleFilterScale, now, pTc);
      this.idlePresenceEq.frequency.setTargetAtTime((this.isMobileAudio ? 255 : 230) * idleFilterScale, now, pTc);
      this.idlePresenceEq.gain.setTargetAtTime((this.isMobileAudio ? 2.6 : 6.0) * idleBody, now, pTc);
      this.idleMasterGain.gain.setTargetAtTime((this.isMobileAudio ? 0.78 : 1.15) * (prof.idle.volume || 1.2), now, pTc);
      this.idleLfo.frequency.setTargetAtTime(1000 / Math.max(180, prof.idle.lopeIntervalMs || 320), now, pTc);
      this.idleLfoDepth.gain.setTargetAtTime((prof.idle.lopeDepth || 0) * (this.isMobileAudio ? 0.14 : 0.20), now, pTc);

      // 3. [ENGINE B: REV DEDICATED DSP]
      const revPitchMult = Math.pow(2, (prof.rev.pitchSemis || 0) / 12);
      const revFilterScale = Math.pow(revPitchMult, 0.58) * (prof.rev.toneOpen || 1.0);
      const revFiringHz = ((effRpm / 60) * revTpl.fireOrder) * revPitchMult;
      const vtecBoost = revTpl.isVtec && rpmRatio > 0.58 ? (rpmRatio - 0.58) / 0.42 : 0;

      for (let i = 0; i < this.revOscs.length; i++) {
        const item = this.revOscs[i];
        item.osc.frequency.setTargetAtTime(Math.max(20, revFiringHz * item.cfg.h), now, 0.022);
      }

      const revCutoff = Math.min(7200, (480 + rpmRatio * 2650 + effThrottle * 1850 + vtecBoost * 950) * revFilterScale);
      this.revCoreFilter.frequency.setTargetAtTime(revCutoff, now, 0.03);

      for (let i = 0; i < this.revFormants.length; i++) {
        const fItem = this.revFormants[i];
        fItem.filter.frequency.setTargetAtTime(fItem.cfg.freq * revFilterScale * (1 + rpmRatio * 0.35), now, 0.04);
        fItem.gain.gain.setTargetAtTime(
          fItem.cfg.gain * (0.42 + 0.58 * Math.max(effThrottle, rpmRatio) + vtecBoost * 0.25) * 0.58,
          now,
          0.035
        );
      }

      const indGain = prof.rev.inductionGain ?? 1.0;
      const naIntakeBoost = def.induction === 'na' ? (0.85 + indGain * 0.65 + vtecBoost * 0.55) : 1.0;
      this.revIntakeGain.gain.setTargetAtTime((0.02 + effThrottle * 0.25 * (0.3 + rpmRatio * 0.7)) * naIntakeBoost, now, 0.035);
      this.revIntakeFilter.frequency.setTargetAtTime(revTpl.intakeFreq * Math.pow(revPitchMult, 0.4) * (0.7 + rpmRatio * 1.45), now, 0.04);

      const speedKmhNow = carPhys.getSpeedKmh();
      this.revMechOsc.frequency.setTargetAtTime((effRpm / 60) * revTpl.mechRatio * Math.pow(revPitchMult, 0.7), now, 0.03);
      this.revMechFilter.frequency.setTargetAtTime((900 + rpmRatio * 2800) * revFilterScale, now, 0.03);
      this.revMechGain.gain.setTargetAtTime(0.018 + rpmRatio * 0.055, now, 0.04);
      this.revGearWhine.frequency.setTargetAtTime(180 + speedKmhNow * 11, now, 0.04);
      this.revGearWhineGain.gain.setTargetAtTime(Math.min(0.045, speedKmhNow * 0.00022), now, 0.05);

      // Induction (Turbo / Supercharger)
      if (def.induction === 'turbo' && this.turboOsc) {
        const physBoost = Math.max(0, Math.min(1, (carPhys.boostPsi || 0) / 1.4));
        if (effThrottle > 0.2 && rpmRatio > 0.18) {
          this.dualBoost = Math.max(physBoost, Math.min(1, this.dualBoost + 0.035));
        } else {
          if (((prevThr > 0.2 && effThrottle <= 0.2 && this.dualBoost > 0.36) || (carPhys.bovPulse || 0) > 0.72) && now >= this.bovFlutterCooldown) {
            this._triggerTurboFlutter();
            this.bovFlutterCooldown = now + 0.42;
          }
          this.dualBoost = Math.max(0, this.dualBoost - 0.07);
        }
        this.turboOsc.frequency.setTargetAtTime(1900 + this.dualBoost * 4600, now, 0.05);
        this.turboGain.gain.setTargetAtTime(this.dualBoost * 0.072, now, 0.05);
      } else if (def.induction === 'supercharger' && this.scOscA) {
        this.dualBoost = Math.min(1, rpmRatio * 0.75 + effThrottle * 0.35);
        const isV8Sc = def.soundType === 'v8_sc';
        const scFreq = (isV8Sc ? 780 + rpmRatio * 2200 : 940 + rpmRatio * 3300) * Math.pow(revPitchMult, 0.35);
        const scVol = (isV8Sc ? 0.035 + rpmRatio * 0.085 : 0.045 + rpmRatio * 0.115) * (0.30 + effThrottle * 0.70);
        this.scOscA.frequency.setTargetAtTime(scFreq, now, 0.025);
        this.scOscB.frequency.setTargetAtTime(scFreq * 1.495, now, 0.025);
        this.scFilter.frequency.setTargetAtTime(scFreq * 1.15, now, 0.03);
        this.scGain.gain.setTargetAtTime(scVol, now, 0.03);
      } else if (def.induction === 'electric') {
        this.dualBoost = Math.min(1, effThrottle * 0.65 + rpmRatio * 0.55);
        // Smooth futuristic "우우웅" spaceship fundamental sweep synced with speed & throttle
        const evBaseHz = 78 + speedKmhNow * 1.15 + rpmRatio * 145;
        for (let i = 0; i < this.revOscs.length; i++) {
          const item = this.revOscs[i];
          item.osc.frequency.setTargetAtTime(Math.max(40, evBaseHz * item.cfg.h), now, 0.025);
        }
        const evCutoff = Math.min(6800, 880 + rpmRatio * 2600 + effThrottle * 1800);
        this.revCoreFilter.frequency.setTargetAtTime(evCutoff, now, 0.03);
        if (this.turboOsc && this.turboGain) {
          const invPitch = 460 + speedKmhNow * 17.0 + rpmRatio * 2300;
          const invGain = (0.042 + effThrottle * 0.145) * (0.45 + rpmRatio * 0.55);
          this.turboOsc.frequency.setTargetAtTime(Math.min(5800, invPitch), now, 0.03);
          this.turboGain.gain.setTargetAtTime(invGain, now, 0.035);
        }
        if (this.scOscA && this.scOscB && this.scFilter && this.scGain) {
          const shipFreq = 152 + speedKmhNow * 3.6 + rpmRatio * 285;
          const shipVol = (0.11 + effThrottle * 0.21) * (0.55 + Math.min(1, speedKmhNow / 140 + rpmRatio) * 0.45);
          this.scOscA.frequency.setTargetAtTime(shipFreq, now, 0.03);
          this.scOscB.frequency.setTargetAtTime(shipFreq * 1.498, now, 0.03);
          this.scFilter.frequency.setTargetAtTime(shipFreq * 1.35 + effThrottle * 320, now, 0.035);
          this.scGain.gain.setTargetAtTime(shipVol, now, 0.035);
        }
        if (this.revGearWhine && this.revGearWhineGain) {
          this.revGearWhine.frequency.setTargetAtTime(320 + speedKmhNow * 22.0, now, 0.03);
          this.revGearWhineGain.gain.setTargetAtTime(Math.min(0.14, 0.025 + speedKmhNow * 0.00055 + effThrottle * 0.035), now, 0.04);
        }
      } else {
        this.dualBoost = effThrottle * rpmRatio;
      }

      const shiftDrop = isShifting ? 0.42 : 1.0;
      const fuelCutDrop = carPhys.fuelCutActive && carPhys.fuelCutPulse ? 0.28 : 1.0;
      const launchCutDrop = carPhys.launchControlArmed && carPhys.launchPulse ? 0.36 : 1.0;
      // Realistic subtle 15-20 Hz ignition-retard flutter ("가가가각") when TCS actively feathers power
      const tcsWave = Math.sin(carPhys.tcsPhase || 0);
      const tcsCutDrop =
        carPhys.tcsActive && effThrottle > 0.20 && !isShifting
          ? 1.0 - Math.min(0.32, (carPhys.tcsIntensity || 0) * 0.30) * (tcsWave > 0.05 ? 1.0 : 0.18)
          : 1.0;
      const evPresenceBoost = def.induction === 'electric' ? 1.32 : 1.0;
      const revVol =
        (0.40 + effThrottle * 0.15 + rpmRatio * 0.15) *
        (prof.rev.volume || 1.0) *
        evPresenceBoost *
        shiftDrop *
        fuelCutDrop *
        launchCutDrop *
        tcsCutDrop;
      this.revMasterGain.gain.setTargetAtTime(revVol, now, carPhys.tcsActive ? 0.012 : 0.022);

      // 4. Deceleration Overrun Burble & Crackle Cluster (live dsp2.popFreq/popVol on 2.0, blocked on EV when popFreq === 0)
      const activeDsp2 = dspActive ? (this._activeDsp2 || resolveDsp2Config(prof, dspPresetNow)) : null;
      const popFreqScale = dspActive ? activeDsp2.popFreq : (prof.rev.crackleFreq ?? 0);
      const popVolScale = dspActive ? activeDsp2.popVol : (prof.rev.crackleVolume ?? 0);
      if (
        !isEvDsp &&
        effThrottle < 0.12 &&
        rpmRatio > 0.18 &&
        this.decelCrackleCooldown <= 0 &&
        !isShifting &&
        popFreqScale > 0.001 &&
        popVolScale > 0.001
      ) {
        const styleName = prof.rev.popcornStyle || this.popcornStyle || 'turbo_crackle';
        const style = POPCORN_SPECS[styleName] || POPCORN_SPECS.turbo_crackle;
        const baseProb = 0.28 * (def.popcornIntensity || 0.9);
        if (Math.random() < Math.min(0.94, baseProb * 1.35 * popFreqScale)) {
          const isBurble = rpmRatio < 0.42;
          const baseInt = 0.70 + rpmRatio * 0.76;
          this.engineTelemetry.popCount = (this.engineTelemetry.popCount || 0) + 1;
          this.engineTelemetry.lastPopAmp = baseInt;
          this._triggerDualCrackle(baseInt, isBurble, 0, carPhys);
          const g1 = (style.gapMs[0] + Math.random() * (style.gapMs[1] - style.gapMs[0])) / 1000;
          if (!isBurble && Math.random() < style.doubleP * Math.min(1.3, popFreqScale)) {
            this._triggerDualCrackle(baseInt * (0.75 + Math.random() * 0.28), false, g1, carPhys);
          }
          if (rpmRatio > 0.58 && Math.random() < style.tripleP * Math.min(1.3, popFreqScale)) {
            this._triggerDualCrackle(baseInt * (0.65 + Math.random() * 0.25), false, g1 * 2.1, carPhys);
          }
          const cdScale = Math.max(0.45, 1.25 - popFreqScale * 0.42);
          const ticks = Math.max(3, Math.round(((isBurble ? 7 : 4) + Math.floor(Math.random() * 6)) * cdScale));
          this.decelCrackleCooldown = ticks / 60;
        }
      }
      if (this.decelCrackleCooldown > 0) this.decelCrackleCooldown = Math.max(0, this.decelCrackleCooldown - audioDt);

      // Update HUD telemetry
      this.engineTelemetry.soundType = def.soundType;
      this.engineTelemetry.fireHz = revFiringHz;
      this.engineTelemetry.idleVol = idleGain * (prof.idle.volume || 1.2);
      this.engineTelemetry.idleLpHz = idleWarmthHz;
      this.engineTelemetry.realVol = revGain * revVol;
      this.engineTelemetry.realRate = revPitchMult;
      this.engineTelemetry.realLpHz = revCutoff;
      this.engineTelemetry.popStyle = this.popcornStyle;
      this.engineTelemetry.engineVersion = this._activeEngineVersion;
      this.engineTelemetry.dspActive = dspActive;
      this.engineTelemetry.dspMode = this.dspMode;
      this.engineTelemetry.spaceMode = this.dspSpaceMode;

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
      const longSpin = Math.max(0, Math.min(1.0, carPhys.longWheelspin || 0));
      const longSpinActive = speedKmh > 1.5 ? longSpin : 0;
      const slideAmt = Math.max(angleSlip, tireSlip * 0.90, hbSlip, edgeLoad, longSpinActive * 0.92);
      const launchSpinGate =
        longSpinActive > 0.08
          ? Math.min(1.0, longSpinActive * 1.18)
          : (carPhys.launchBoostTimer || 0) > 0.55 && speedKmh > 1.5
            ? Math.min(1.0, ((carPhys.launchBoostTimer || 0) - 0.55) / 0.80) * 0.55
            : 0;
      const lowSpeedGate = Math.max(launchSpinGate, Math.max(0, Math.min(1, (speedKmh - 6) / 18)));
      // Continuous kinetic speed-energy curve: soft at low speed, full presence at high speed
      const speedEnergy = Math.max(
        launchSpinGate * 0.86,
        0.26 + 0.74 * Math.pow(Math.max(0, Math.min(1, (speedKmh - 12) / 160)), 0.80)
      );
      // Physical tire load multiplier from lateral cornering G + longitudinal braking/accel G
      const loadEnergy = 0.58 + 0.56 * Math.max(0, Math.min(1, (latG + longG * 0.40 - 0.25) / 1.35));
      const dynScale = lowSpeedGate * speedEnergy * loadEnergy;

      // Car Weight & Tire Compound Acoustic Signature
      const weightNorm = Math.max(0, Math.min(1, ((def.mass || 1400) - 1040) / 740));
      const tireChoice = carPhys.tuning && carPhys.tuning.tire ? carPhys.tuning.tire : 'stock';
      const compound = tireChoice === 'drift' ? 0 : tireChoice === 'track' ? 2 : tireChoice === 'offroad' ? 3 : 1;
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
      } else if (compound === 3) {
        // Off-road knobby compound: deeper tread scrub, subdued squeal
        compPitch = 0.84;
        compSquealGain = 0.78;
        compQ = 12.0;
        squealThresh = 0.10;
        compLoadGroan = 1.26;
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

      const isOffCenter = carPhys.surface === 'offtrack' || carPhys.surface === 'sand' || carPhys.surface === 'gravel';
      const offRatio = typeof carPhys.offtrackWheelRatio === 'number'
        ? Math.max(0, Math.min(1, carPhys.offtrackWheelRatio))
        : (isOffCenter ? 1 : 0);
      const kerbRatio = typeof carPhys.kerbWheelRatio === 'number'
        ? Math.max(0, Math.min(1, carPhys.kerbWheelRatio))
        : (carPhys.surface === 'kerb' ? 1 : 0);
      const pavedGain = Math.max(0, 1 - offRatio);
      const offGain = offRatio > 0 ? Math.min(1, 0.22 + offRatio * 0.78) : 0;

      const baseSampleRate = Math.max(
        0.72,
        Math.min(
          1.38,
          massPitch *
            compPitch *
            (0.86 + Math.min(0.24, speedKmh / 620) + Math.min(0.14, slipAngleDeg / 180)) *
            (1.0 + 0.09 * kerbRatio)
        )
      );

      let rumbleVol = 0;
      let rumbleFreq = 160;
      let pavedScrubFreq = (340 + Math.min(280, speedKmh * 1.25)) * massPitch;

      if (pavedGain > 0.01) {
        const isKerb = kerbRatio > 0;
        const kerbOsc = 0.62 + 0.38 * Math.sin(now * 62);
        const kerbCadence = isKerb ? 1.0 + (kerbOsc - 1.0) * (0.45 + 0.55 * kerbRatio) : 1.0;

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
          hardDriftAmt * 0.78 + this.skidBiteEnv * 0.48 + hbAmt * 0.42 + launchSpinGate * 0.92
        );
        chirpVol =
          chirpDrive > 0.05 && (squealNorm > 0.03 || launchSpinGate > 0.06)
            ? Math.min(
                0.48,
                Math.pow(chirpDrive, 1.15) * 0.42 * compSquealGain * dynScale * kerbCadence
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

        if (carPhys.tcsActive && !carPhys.absActive) {
          // Tactile ABS-like pulsed brake-solenoid & micro-scrub cadence ("가가가각") synced to tcsPhase!
          const tcsPulse = 0.58 + 0.42 * Math.max(0, Math.sin(carPhys.tcsPhase || 0));
          const tcsInt = Math.min(1, carPhys.tcsIntensity || 0);
          const tcsScrub = tcsInt * 0.085 * massScrubBoost * lowSpeedGate * speedEnergy * tcsPulse;
          const tcsChirp = tcsInt * 0.18 * compSquealGain * lowSpeedGate * speedEnergy * tcsPulse;
          scrubVol = Math.min(0.14, Math.max(scrubVol, tcsScrub));
          chirpVol = Math.min(0.34, Math.max(chirpVol, tcsChirp));
          chatterDepth = Math.max(chatterDepth, 0.18 * tcsInt);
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

        if (!this.skidSamplesReady && this.squealFilter) {
          this.squealFilter.frequency.setTargetAtTime(primaryHz, now, 0.025);
          this.squealFilter.Q.setTargetAtTime(compQ, now, 0.04);
          if (this.squealResBFilter) {
            this.squealResBFilter.frequency.setTargetAtTime(
              Math.max(820, Math.min(3400, primaryHz * 1.48)),
              now,
              0.025
            );
            this.squealResBFilter.Q.setTargetAtTime(compQ + 2.5, now, 0.04);
          }
          if (this.tireOscA) this.tireOscA.frequency.setTargetAtTime(primaryHz, now, 0.022);
          if (this.tireOscB) this.tireOscB.frequency.setTargetAtTime(primaryHz * 1.495, now, 0.022);
          if (this.tireOscC) this.tireOscC.frequency.setTargetAtTime(primaryHz * 2.02, now, 0.022);
          if (this.tireLfo) this.tireLfo.frequency.setTargetAtTime(18 + slideAmt * 16 + hbAmt * 5, now, 0.04);
          if (this.tireLfoGain) this.tireLfoGain.gain.setTargetAtTime(28 + slideAmt * 48 + hbAmt * 18, now, 0.04);
          if (this.tireToneFilter) {
            this.tireToneFilter.frequency.setTargetAtTime(
              Math.min(3900, primaryHz * 2.15 + slideAmt * 450),
              now,
              0.025
            );
          }
        }
        this.sizzleFilter.frequency.setTargetAtTime(
          2350 + Math.min(1250, speedKmh * 4.5) + hbAmt * 220,
          now,
          0.035
        );

        // Scale paved outputs smoothly by paved wheel ratio (1.0 when all 4 wheels are paved)
        scrubVol *= pavedGain;
        squealVol *= pavedGain;
        resBVol *= pavedGain;
        toneVol *= pavedGain;
        sizzleVol *= pavedGain;
        sustainVol *= pavedGain;
        chirpVol *= pavedGain;
        chatterDepth *= pavedGain;
        breathDepth *= pavedGain;
      }

      let kerbRumble = 0;
      if (kerbRatio > 0 && speedKmh > 14) {
        const kSaw = Math.pow(0.5 + 0.5 * Math.sin(now * (48 + speedKmh * 0.36)), 1.3);
        const kPulse = 0.42 + 0.58 * kSaw;
        kerbRumble = Math.min(0.42, (speedKmh / 115) * 0.36 * massScrubBoost) * kPulse * (0.62 + 0.38 * kerbRatio);
      }

      let offRumble = 0;
      if (offGain > 0.01) {
        // Off-track dirt / grass / gravel trap: blend crunch proportional to offtrack wheel count
        const gravelSpeedGate = Math.max(0, Math.min(1, (speedKmh - 6) / 18));
        const gravelFlutter = 0.72 + 0.28 * Math.sin(now * 34 + speedKmh * 0.1);
        const dirtSpeedEnergy =
          0.34 + 0.66 * Math.pow(Math.max(0, Math.min(1, (speedKmh - 8) / 110)), 0.82);
        dirtVol = Math.min(
          0.56,
          (0.18 + slideAmt * 0.34) * gravelSpeedGate * dirtSpeedEnergy * massScrubBoost
        ) * offGain;
        gravelVol = Math.min(
          0.44,
          (0.14 + slideAmt * 0.28) * gravelSpeedGate * gravelFlutter * massScrubBoost
        ) * offGain;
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
        const offScrub = Math.min(0.20, (0.05 + slideAmt * 0.14) * gravelSpeedGate * dirtSpeedEnergy * massScrubBoost) * offGain;
        scrubVol = Math.max(scrubVol, offScrub);
        offRumble = speedKmh > 10 ? Math.min(0.28, (speedKmh / 100) * 0.26 * massScrubBoost) * offGain : 0;

        this.gravelFilter.frequency.setTargetAtTime(
          1050 + Math.min(800, speedKmh * 10) + slideAmt * 550,
          now,
          0.03
        );
      }

      const scrubFreqTarget = pavedScrubFreq + (290 - pavedScrubFreq) * offRatio;
      this.scrubFilter.frequency.setTargetAtTime(scrubFreqTarget, now, 0.035);

      rumbleVol = Math.max(kerbRumble, offRumble);
      rumbleFreq = offRumble > kerbRumble ? 240 : (165 + Math.min(60, speedKmh * 0.25));

      if (this.tireChatterLfo) this.tireChatterLfo.frequency.setTargetAtTime(chatterHz, now, 0.03);
      if (this.tireChatterDepth) this.tireChatterDepth.gain.setTargetAtTime(chatterDepth, now, 0.03);
      if (this.tireBreathDepth) this.tireBreathDepth.gain.setTargetAtTime(breathDepth, now, 0.04);

      this.scrubGain.gain.setTargetAtTime(scrubVol, now, 0.03);
      if (this.squealGain) this.squealGain.gain.setTargetAtTime(squealVol, now, 0.025);
      if (this.squealResBGain) this.squealResBGain.gain.setTargetAtTime(resBVol, now, 0.025);
      if (this.tireToneGain) this.tireToneGain.gain.setTargetAtTime(toneVol, now, 0.022);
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

      // 3-Layer High-Speed Wind & Roadside Pass-By Aero Sound
      const aOpts = audioOpts || {};
      const fxScale = aOpts.fxScale !== undefined ? aOpts.fxScale : 1.0;
      const isCloseCam = aOpts.cameraMode === 2;
      const camBoost = isCloseCam ? 1.25 : 1.0;
      const slipCrosswind = Math.min(1, Math.abs(carPhys.slipAngleDeg || 0) / 28);

      // Layer A: Low-frequency cabin buffeting (105+ km/h)
      const draftAmt = this.slipstreamStrength || 0;
      const lowFrac = speedKmh > 105 ? Math.max(0, Math.min(1, (speedKmh - 105) / 155)) : 0;
      const lowVol =
        Math.pow(lowFrac, 1.25) *
        0.30 *
        (1 + draftAmt * 0.14) *
        camBoost *
        (fxScale > 0 ? (0.45 + 0.55 * fxScale) : 0.35);
      if (this.windLowFilter && this.windLowGain) {
        this.windLowFilter.frequency.setTargetAtTime(95 + lowFrac * 125 + draftAmt * 18, now, 0.06);
        this.windLowGain.gain.setTargetAtTime(lowVol, now, 0.06);
      }

      // Layer B: A-pillar / mirror aero rush (70+ km/h, sharper & modulated by crosswind slip)
      const windFrac = speedKmh > 70 ? Math.max(0, Math.min(1, (speedKmh - 70) / 185)) : 0;
      const windVol =
        Math.pow(windFrac, 1.2) *
        (0.20 + slipCrosswind * 0.07) *
        (1 - draftAmt * 0.18) *
        camBoost *
        (fxScale > 0 ? (0.5 + 0.5 * fxScale) : 0.45);
      this.windFilter.frequency.setTargetAtTime(460 + windFrac * 1450 + slipCrosswind * 260, now, 0.06);
      this.windFilter.Q.setTargetAtTime(0.88 + windFrac * 0.55, now, 0.06);
      this.windGain.gain.setTargetAtTime(windVol, now, 0.06);

      // Layer C: Roadside object pass-by Doppler "whoosh!" (140+ km/h)
      if (fxScale > 0.05 && speedKmh > 140 && !carPhys.garageRevving) {
        const dtEst = 1 / 60;
        const speedMs = speedKmh / 3.6;
        const wallDist = carPhys.trackInfo && typeof carPhys.trackInfo.wallDist === 'number' ? carPhys.trackInfo.wallDist : 8;
        const edgeFactor = wallDist < 4.5 ? 1.45 : 1.0;
        this.whooshDistAccum += speedMs * dtEst * edgeFactor;
        if (this.whooshDistAccum >= this.whooshNextDist && now - this.whooshLastTime > 0.28) {
          this.whooshDistAccum = 0;
          this.whooshNextDist = 26 + Math.random() * 24;
          this.whooshLastTime = now;
          const wInt = Math.max(0, Math.min(1, (speedKmh - 140) / 115)) * Math.min(1.4, fxScale);
          this._triggerPassByWhoosh(wInt, camBoost);
        }
      } else {
        this.whooshDistAccum = 0;
      }
    }

    playLapChime(isNewBest, isFinish) {
      if (!this.ctx || this.muted || this.volume <= 0.001) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const ctx = this.ctx;
      const dest = this.sfxGain || this.masterGain || ctx.destination;
      const now = ctx.currentTime + 0.01;
      const notes = isFinish
        ? [659.25, 880, 1174.66, 1760]
        : isNewBest
          ? [880, 1174.66, 1760]
          : [880, 1318.5];
      const step = isFinish ? 0.095 : 0.085;
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = isNewBest || isFinish ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * step);
        const startT = now + idx * step;
        const peak = isFinish ? 0.24 : 0.20;
        const dur = idx === notes.length - 1 ? 0.36 : 0.19;
        gain.gain.setValueAtTime(0.0001, startT);
        gain.gain.linearRampToValueAtTime(peak, startT + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.0001, startT + dur);
        osc.connect(gain);
        gain.connect(dest);
        autoDisconnect(osc, [gain]);
        osc.start(startT);
        osc.stop(startT + dur + 0.02);
      });
    }

    // ==================== REMOTE MULTIPLAYER SPATIAL AUDIO ====================

    _getRemoteCarDef(carId) {
      if (carId && ApexGP.Cars && typeof ApexGP.Cars.get === 'function') {
        const found = ApexGP.Cars.get(carId);
        if (found) return found;
      }
      return {
        id: carId || 'mx5',
        soundType: 'i4_na',
        induction: 'na',
        idleRpm: 800,
        redline: 7800,
        popcornStyle: 'turbo_crackle'
      };
    }

    _getRemoteDistortionCurve(driveAmt) {
      const key = Math.round(Math.max(6, Math.min(80, driveAmt || 24)));
      let curve = this._remoteCurveCache.get(key);
      if (!curve) {
        curve = makeDualTanhCurve(key);
        this._remoteCurveCache.set(key, curve);
      }
      return curve;
    }

    _computeRemoteSpatial(listener, rx, rz) {
      const lx = Number(listener && listener.x) || 0;
      const lz = Number(listener && listener.z) || 0;
      const heading = Number(listener && listener.heading) || 0;
      const dx = (Number(rx) || 0) - lx;
      const dz = (Number(rz) || 0) - lz;
      const dist = Math.hypot(dx, dz);
      const maxDist = 52;
      const refDist = 5.5;

      if (!isFinite(dist) || dist >= maxDist) {
        return { dist: maxDist, distGain: 0, pan: 0, airFactor: 0.30, inRange: false };
      }

      // Aggressive distance rolloff: crisp when side-by-side, quiet by ~20m (prevents launch grid clutter), silent at 52m
      const inv = refDist / (refDist + dist * 1.18 + dist * dist * 0.052);
      const edgeFade = Math.max(0, 1 - dist / maxDist);
      const distGain = Math.min(1.0, inv * Math.pow(edgeFade, 1.45));

      // Three.js right-handed heading convention (forward = (sinH, cosH), right = (-cosH, sinH))
      const rightX = -Math.cos(heading);
      const rightZ = Math.sin(heading);
      const rightDot = dx * rightX + dz * rightZ;
      const pan = Math.max(-0.92, Math.min(0.92, rightDot / Math.max(4.5, dist)));

      // Distance air-absorption lowpass factor (1.0 close -> 0.30 at max range)
      const airFactor = 1.0 - 0.70 * Math.min(1, dist / maxDist);

      return { dist, distGain, pan, airFactor, inRange: true };
    }

    _createRemoteVoice(id, carId) {
      const ctx = this.ctx;
      const carDef = this._getRemoteCarDef(carId);
      const prof = resolveDualProfile(carDef);
      const soundType = carDef.soundType || prof.soundType || 'i4_na';
      const tpl = SOUND_TEMPLATES[soundType] || SOUND_TEMPLATES.i4_na;

      // Pick 2 representative harmonics from the car's template for lightweight per-car character
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const gainA = ctx.createGain();
      const gainB = ctx.createGain();

      const primaryHarm = 1.0;
      let secondaryHarm = 0.5;
      let secondaryType = 'triangle';
      if (soundType === 'boxer4_na' || soundType === 'boxer4_t') {
        secondaryHarm = 1.5;
        secondaryType = 'sawtooth';
      } else if (soundType === 'rotary_t' || soundType === 'v10_na' || soundType === 'i4_vtec') {
        secondaryHarm = 2.0;
        secondaryType = 'sawtooth';
      } else if (soundType === 'v8_na' || soundType === 'v8_sc') {
        secondaryHarm = 0.5;
        secondaryType = 'sawtooth';
      }

      oscA.type = 'sawtooth';
      oscB.type = secondaryType;
      oscA.detune.value = -3;
      oscB.detune.value = 4;
      oscA.frequency.value = 80;
      oscB.frequency.value = 80 * secondaryHarm;

      gainA.gain.value = 0.52;
      gainB.gain.value = soundType === 'v8_na' || soundType === 'v8_sc' ? 0.56 : 0.34;

      const shaper = ctx.createWaveShaper();
      const driveAmt = (tpl.distortion || 28) * ((prof.rev && prof.rev.drive) || 1.0) * 0.72;
      shaper.curve = this._getRemoteDistortionCurve(driveAmt);

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 600;
      lowpass.Q.value = 1.15;

      const voiceGain = ctx.createGain();
      voiceGain.gain.value = 0.0;

      const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : ctx.createGain();
      if (panner.pan) panner.pan.value = 0;

      oscA.connect(gainA);
      oscB.connect(gainB);
      gainA.connect(shaper);
      gainB.connect(shaper);
      shaper.connect(lowpass);
      lowpass.connect(voiceGain);
      voiceGain.connect(panner);
      panner.connect(this.remoteBus || this.exhaustGain);

      oscA.start();
      oscB.start();

      return {
        id,
        carId: carDef.id || carId || 'mx5',
        carDef,
        prof,
        tpl,
        primaryHarm,
        secondaryHarm,
        oscA,
        oscB,
        gainA,
        gainB,
        shaper,
        lowpass,
        voiceGain,
        panner,
        prevDist: null,
        prevPopTriggered: false
      };
    }

    _destroyRemoteVoice(voice) {
      if (!voice) return;
      const stoppables = [voice.oscA, voice.oscB];
      for (let i = 0; i < stoppables.length; i++) {
        try { if (stoppables[i]) stoppables[i].stop(); } catch (e) {}
      }
      const nodes = [
        voice.oscA,
        voice.oscB,
        voice.gainA,
        voice.gainB,
        voice.shaper,
        voice.lowpass,
        voice.voiceGain,
        voice.panner
      ];
      for (let i = 0; i < nodes.length; i++) {
        try { if (nodes[i]) nodes[i].disconnect(); } catch (e) {}
      }
    }

    setLowSpecMode(enabled) {
      this.lowSpecMode = !!enabled;
      if (this.lowSpecMode && this.remoteDspPool && this.remoteDspPool.length > 0) {
        const now = this.ctx ? this.ctx.currentTime : 0;
        for (let i = 0; i < this.remoteDspPool.length; i++) {
          const slot = this.remoteDspPool[i];
          if (!slot) continue;
          slot.assignedId = null;
          slot.prevDist = null;
          slot.prevPopTriggered = false;
          slot.silenceTimer = 0;
          if (slot.voiceGain && slot.voiceGain.gain) {
            if (typeof slot.voiceGain.gain.setTargetAtTime === 'function') {
              slot.voiceGain.gain.setTargetAtTime(0.0, now, 0.02);
            } else {
              slot.voiceGain.gain.value = 0.0;
            }
          }
          this._setRemoteDspSlotActive(slot, false, now);
        }
      }
    }

    _getRemoteDsp2MaxSlots() {
      if (this.lowSpecMode || this.dspMode !== 'worklet' || !this.remoteDspPoolBuilt || !this.remoteDspPool || !this.remoteDspPool.length) {
        return 0;
      }
      return Math.min(this.remoteDspPool.length, this.isMobileAudio ? 2 : 3);
    }

    _setRemoteDspParam(slot, name, val, tc, now) {
      const pm = slot && slot.node && slot.node.parameters;
      if (!pm || typeof pm.get !== 'function') return;
      const ap = pm.get(name);
      if (!ap) return;
      const t = typeof now === 'number' ? now : (this.ctx ? this.ctx.currentTime : 0);
      if (tc > 0 && typeof ap.setTargetAtTime === 'function') {
        ap.setTargetAtTime(val, t, tc);
      } else if (typeof ap.setValueAtTime === 'function') {
        ap.setValueAtTime(val, t);
      } else {
        ap.value = val;
      }
    }

    _setRemoteDspSlotActive(slot, active, now) {
      if (!slot) return;
      slot.isActive = !!active;
      this._setRemoteDspParam(slot, 'active', active ? 1.0 : 0.0, 0, now);
    }

    _initRemoteDspPoolOnce() {
      if (this.remoteDspPoolBuilt || !this.ctx || this.dspMode !== 'worklet' || !this.remoteBus) return;
      if (typeof AudioWorkletNode === 'undefined') return;
      const ctx = this.ctx;
      const slotCount = this.isMobileAudio ? 2 : 3;
      const pool = [];
      try {
        for (let i = 0; i < slotCount; i++) {
          const node = new AudioWorkletNode(ctx, 'apex-combustion-v10', {
            numberOfInputs: 0,
            numberOfOutputs: 1,
            outputChannelCount: [1]
          });
          const highpass = ctx.createBiquadFilter();
          highpass.type = 'highpass';
          highpass.frequency.value = 135;
          highpass.Q.value = 0.707;

          const formantMid = ctx.createBiquadFilter();
          formantMid.type = 'peaking';
          formantMid.frequency.value = 1100;
          formantMid.Q.value = 1.6;
          formantMid.gain.value = 3.5;

          const lowpass = ctx.createBiquadFilter();
          lowpass.type = 'lowpass';
          lowpass.frequency.value = 1600;
          lowpass.Q.value = 0.9;

          const voiceGain = ctx.createGain();
          voiceGain.gain.value = 0.0;

          const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : ctx.createGain();
          if (panner.pan) panner.pan.value = 0;

          node.connect(highpass);
          highpass.connect(formantMid);
          formantMid.connect(lowpass);
          lowpass.connect(voiceGain);
          voiceGain.connect(panner);
          panner.connect(this.remoteBus);

          const slot = {
            node,
            highpass,
            formantMid,
            lowpass,
            voiceGain,
            panner,
            assignedId: null,
            carId: null,
            carDef: null,
            prof: null,
            preset: null,
            d2: null,
            prevDist: null,
            prevPopTriggered: false,
            isActive: false,
            silenceTimer: 0
          };
          this._setRemoteDspSlotActive(slot, false, ctx.currentTime);
          pool.push(slot);
        }
        this.remoteDspPool = pool;
        this.remoteDspPoolBuilt = pool.length > 0;
      } catch (e) {
        // Safe cleanup if partial creation failed; fall back cleanly to 1.0 remoteVoices
        for (let i = 0; i < pool.length; i++) {
          const s = pool[i];
          [s.node, s.highpass, s.formantMid, s.lowpass, s.voiceGain, s.panner].forEach((n) => {
            try { if (n) n.disconnect(); } catch (err) {}
          });
        }
        this.remoteDspPool = [];
        this.remoteDspPoolBuilt = false;
      }
    }

    _configureRemoteDspSlot(slot, carId, initRpm) {
      if (!slot) return false;
      const dsp = getDspModule();
      if (!dsp || !dsp.PRESETS || !isDspCarId(carId)) return false;
      const preset = dsp.PRESETS[carId];
      if (!preset) return false;
      const carDef = this._getRemoteCarDef(carId);
      const prof = resolveDualProfile(carDef);
      const d2 = resolveDsp2Config(prof, preset);
      const isEv = !!preset.evMode;
      const safeInitRpm = typeof initRpm === 'number' && isFinite(initRpm)
        ? Math.max(isEv ? 0 : 400, Math.min(24000, initRpm))
        : (isEv ? 0 : (preset.idleRpm || carDef.idleRpm || 850));

      const cfg = {
        cycleDeg: preset.cycleDeg,
        redline: preset.redline,
        firingAngles: preset.firingAngles,
        firingBanks: preset.firingBanks,
        bankDelayMs: preset.bankDelayMs,
        combMs: preset.combMs,
        evMode: isEv,
        vtecRpm: preset.vtecRpm || 0,
        stereoWidth: 0.08,
        exoticScream: typeof preset.exoticScream === 'number' ? preset.exoticScream : 0,
        exoticV10: !!preset.exoticV10,
        remoteLite: true,
        voiceLimit: 8,
        reset: true,
        initRpm: safeInitRpm
      };
      if (slot.node && slot.node.port && typeof slot.node.port.postMessage === 'function') {
        try { slot.node.port.postMessage({ type: 'config', cfg }); } catch (e) {}
      }

      const now = this.ctx ? this.ctx.currentTime : 0;
      this._setRemoteDspParam(slot, 'rpm', safeInitRpm, 0, now);
      this._setRemoteDspParam(slot, 'rasp', d2.rasp, 0, now);
      this._setRemoteDspParam(slot, 'drive', d2.drive, 0, now);
      this._setRemoteDspParam(slot, 'grit', d2.grit, 0, now);
      this._setRemoteDspParam(slot, 'pipeRes', d2.pipeRes, 0, now);
      this._setRemoteDspParam(slot, 'subBody', d2.subBody, 0, now);
      this._setRemoteDspParam(slot, 'airRush', d2.airRush, 0, now);
      this._setRemoteDspParam(slot, 'idleGain', (d2.idleGain || 1.0) * 0.75, 0, now);
      this._setRemoteDspParam(slot, 'pitchSemis', d2.pitchSemis || 0, 0, now);
      this._setRemoteDspParam(slot, 'idlePitchSemis', d2.idlePitchSemis || 0, 0, now);
      this._setRemoteDspParam(slot, 'exoticScream', typeof d2.exoticScream === 'number' ? d2.exoticScream : -1, 0, now);
      this._setRemoteDspParam(slot, 'cutGate', 1.0, 0, now);

      if (slot.highpass && slot.highpass.frequency) {
        const hpHz = isEv ? 90 : 135;
        if (typeof slot.highpass.frequency.setTargetAtTime === 'function') {
          slot.highpass.frequency.setTargetAtTime(hpHz, now, 0.02);
        } else {
          slot.highpass.frequency.value = hpHz;
        }
      }
      if (slot.formantMid && slot.formantMid.frequency) {
        const pitchFmt = Math.pow(Math.pow(2, (d2.pitchSemis || 0) / 12), 0.55);
        const fmtHz = (Array.isArray(preset.formants) && preset.formants[1] ? preset.formants[1] : 1100) * pitchFmt * (d2.toneOpen || 1.0);
        if (typeof slot.formantMid.frequency.setTargetAtTime === 'function') {
          slot.formantMid.frequency.setTargetAtTime(fmtHz, now, 0.02);
        } else {
          slot.formantMid.frequency.value = fmtHz;
        }
      }

      slot.carId = carId;
      slot.carDef = carDef;
      slot.prof = prof;
      slot.preset = preset;
      slot.d2 = d2;
      return true;
    }

    _silenceRemoteVoices(now) {
      const t = typeof now === 'number' ? now : (this.ctx ? this.ctx.currentTime : 0);
      if (this.remoteVoices && this.remoteVoices.size > 0) {
        this.remoteVoices.forEach((voice) => {
          if (voice && voice.voiceGain) {
            voice.voiceGain.gain.setTargetAtTime(0.0, t, 0.035);
          }
          voice.prevDist = null;
        });
      }
      if (this.remoteDspPool && this.remoteDspPool.length > 0) {
        for (let i = 0; i < this.remoteDspPool.length; i++) {
          const slot = this.remoteDspPool[i];
          if (!slot) continue;
          if (slot.voiceGain && slot.voiceGain.gain) {
            slot.voiceGain.gain.setTargetAtTime(0.0, t, 0.03);
          }
          slot.prevDist = null;
        }
      }
    }

    _triggerRemotePopBurst(carDef, prof, distGain, pan, timeOffset, intensity) {
      if (!this.initialized || !this.ctx || !this.whiteNoiseBuf || !this.remoteBus) return;
      if (distGain <= 0.012) return;

      const ctx = this.ctx;
      const t = ctx.currentTime + (timeOffset || 0);
      const styleName = (prof && prof.rev && prof.rev.popcornStyle) || (carDef && carDef.popcornStyle) || 'turbo_crackle';
      const style = POPCORN_SPECS[styleName] || POPCORN_SPECS.turbo_crackle;
      const revPitchSemis = (prof && prof.rev && prof.rev.pitchSemis) || 0;
      const pScale = Math.pow(Math.pow(2, revPitchSemis / 12), 0.32);
      const amp = Math.max(0.25, Math.min(1.25, intensity || 0.9)) * style.gain * distGain * 0.72;

      const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : ctx.createGain();
      if (panner.pan) panner.pan.setValueAtTime(pan, t);
      panner.connect(this.remoteBus);

      // 1. Mid exhaust crackle burst (reuses shared this.whiteNoiseBuf)
      const src = ctx.createBufferSource();
      src.buffer = this.whiteNoiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((style.midHz + Math.random() * style.midSpan) * pScale, t);
      bp.Q.value = 1.85;
      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(Math.max(0.001, 0.62 * amp), t);
      g1.gain.exponentialRampToValueAtTime(0.001, t + style.dur);
      src.connect(bp);
      bp.connect(g1);
      g1.connect(panner);
      autoDisconnect(src, [bp, g1]);
      src.start(t, Math.random() * 1.5, style.dur + 0.02);

      // 2. Low exhaust pipe thump (disconnects shared panner when finished)
      const th = ctx.createOscillator();
      const tg = ctx.createGain();
      th.type = 'triangle';
      th.frequency.setValueAtTime(style.thumpHz * pScale, t);
      th.frequency.exponentialRampToValueAtTime(Math.max(24, 34 * pScale), t + 0.08);
      tg.gain.setValueAtTime(Math.max(0.001, 0.54 * amp), t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      th.connect(tg);
      tg.connect(panner);
      autoDisconnect(th, [tg, panner]);
      th.start(t);
      th.stop(t + Math.max(0.105, style.dur + 0.03));
    }

    triggerRemotePop(listener, remote, intensity) {
      if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
      if (!listener || !listener.active || !remote || this.muted || this.exhaustMuted) return;

      const now = this.ctx.currentTime;
      const key = String(remote.id != null ? remote.id : 'remote');
      const nextAllowed = this._remotePopCooldowns.get(key) || 0;
      if (now < nextAllowed) return;

      const sp = this._computeRemoteSpatial(listener, remote.x, remote.z);
      if (!sp.inRange || sp.distGain <= 0.015) return;

      const carDef = this._getRemoteCarDef(remote.carId);
      const prof = resolveDualProfile(carDef);
      const popVol = (prof && prof.rev && typeof prof.rev.crackleVolume === 'number') ? prof.rev.crackleVolume : 1.0;
      if (popVol <= 0.001) return;

      const styleName = (prof && prof.rev && prof.rev.popcornStyle) || carDef.popcornStyle || 'turbo_crackle';
      const style = POPCORN_SPECS[styleName] || POPCORN_SPECS.turbo_crackle;
      const baseInt = Math.max(0.3, Math.min(1.25, (intensity || remote.popIntensity || 0.9) * Math.min(1.25, popVol)));

      this._remotePopCooldowns.set(key, now + 0.12);
      this._triggerRemotePopBurst(carDef, prof, sp.distGain, sp.pan, 0, baseInt);

      // Subtle double-pop echo when the opponent is relatively close
      if (sp.dist < 65 && Math.random() < style.doubleP * 0.75) {
        const gapSec = (style.gapMs[0] + Math.random() * (style.gapMs[1] - style.gapMs[0])) / 1000;
        this._triggerRemotePopBurst(carDef, prof, sp.distGain, sp.pan, gapSec, baseInt * 0.76);
      }
    }

    updateRemoteVehicles(listener, remotes, dt) {
      if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const safeDt = typeof dt === 'number' && isFinite(dt) && dt > 0.001 ? Math.min(0.1, dt) : 1 / 60;

      if (!listener || !listener.active || this.muted || this.exhaustMuted) {
        this._silenceRemoteVoices(now);
        return;
      }

      if (!Array.isArray(remotes) || remotes.length === 0) {
        if (this.remoteVoices.size > 0 || (this.remoteDspPool && this.remoteDspPool.length > 0)) {
          this.clearRemoteVehicles();
        }
        return;
      }

      // Throttle continuous remote spatial updates to ~28Hz on mobile to protect audio thread
      if (this.isMobileAudio) {
        if (this._lastRemoteMobileUpdateTime && now - this._lastRemoteMobileUpdateTime < 0.035) {
          return;
        }
        this._lastRemoteMobileUpdateTime = now;
      }

      // Select up to 3 closest valid remote vehicles, sorted closest-first for Sound 2.0 Lite slot priority
      const lx = Number(listener.x) || 0;
      const lz = Number(listener.z) || 0;
      const candidates = [];
      for (let i = 0; i < remotes.length; i++) {
        const r = remotes[i];
        if (!r || r.id == null) continue;
        const rx = Number(r.x);
        const rz = Number(r.z);
        if (!isFinite(rx) || !isFinite(rz)) continue;
        const dx = rx - lx;
        const dz = rz - lz;
        candidates.push({ remote: r, distSq: dx * dx + dz * dz });
      }
      candidates.sort((a, b) => a.distSq - b.distSq);
      if (candidates.length > 3) {
        candidates.length = 3;
      }

      // Precompute spatial info for top-3 candidates
      const enriched = candidates.map((item) => {
        const r = item.remote;
        const id = String(r.id);
        const targetCarId = r.carId || 'mx5';
        const sp = this._computeRemoteSpatial(listener, r.x, r.z);
        const carDef = this._getRemoteCarDef(targetCarId);
        const prof = resolveDualProfile(carDef);
        return { remote: r, id, targetCarId, sp, carDef, prof };
      });

      const dspMax = this._getRemoteDsp2MaxSlots();
      const dsp = dspMax > 0 ? getDspModule() : null;
      const dspEligible = [];
      if (dspMax > 0 && dsp && dsp.PRESETS) {
        for (let i = 0; i < enriched.length && dspEligible.length < dspMax; i++) {
          const e = enriched[i];
          if (
            e.sp.inRange &&
            e.sp.distGain > 0.007 &&
            isDspCarId(e.targetCarId) &&
            resolveEngineVersion(e.prof, e.targetCarId) !== '1.0'
          ) {
            dspEligible.push(e);
          }
        }
      }

      const dspEligibleIds = new Set(dspEligible.map((e) => e.id));
      const dspSlotById = new Map();
      const freeSlots = [];

      // Sticky slot pass 1: keep eligible opponents on their existing slot; release others
      if (this.remoteDspPool && this.remoteDspPool.length > 0) {
        for (let i = 0; i < this.remoteDspPool.length; i++) {
          const slot = this.remoteDspPool[i];
          if (!slot) continue;
          if (slot.assignedId && dspEligibleIds.has(slot.assignedId)) {
            dspSlotById.set(slot.assignedId, slot);
          } else {
            slot.assignedId = null;
            slot.prevDist = null;
            slot.prevPopTriggered = false;
            if (slot.voiceGain && slot.voiceGain.gain) {
              slot.voiceGain.gain.setTargetAtTime(0.0, now, 0.03);
            }
            if (slot.isActive) {
              slot.silenceTimer = (slot.silenceTimer || 0) + safeDt;
              if (slot.silenceTimer >= 0.12) {
                this._setRemoteDspSlotActive(slot, false, now);
                slot.silenceTimer = 0;
              }
            }
            freeSlots.push(slot);
          }
        }
      }

      // Sticky slot pass 2: assign newly eligible opponents to free slots
      for (let i = 0; i < dspEligible.length; i++) {
        const e = dspEligible[i];
        let slot = dspSlotById.get(e.id);
        const preset = dsp.PRESETS[e.targetCarId];
        const isEv = !!(preset && preset.evMode);
        const rawRpmIn = Number(e.remote.rpm);
        const hasNumRpm = typeof e.remote.rpm === 'number' && isFinite(rawRpmIn);
        const idleRpm = preset && typeof preset.idleRpm === 'number' ? preset.idleRpm : (e.carDef.idleRpm || 850);
        const redline = preset && typeof preset.redline === 'number' ? preset.redline : (e.carDef.redline || 8000);
        const initRpm = isEv
          ? Math.max(0, Math.min(24000, hasNumRpm ? rawRpmIn : 0))
          : Math.max(idleRpm * 0.85, Math.min(redline * 1.04, hasNumRpm ? rawRpmIn : idleRpm));

        if (!slot) {
          if (freeSlots.length === 0) continue;
          slot = freeSlots.shift();
          const needCfg = !slot.isActive || slot.carId !== e.targetCarId;
          slot.assignedId = e.id;
          slot.prevDist = null;
          slot.prevPopTriggered = false;
          slot.silenceTimer = 0;
          if (needCfg) {
            this._configureRemoteDspSlot(slot, e.targetCarId, initRpm);
          }
          this._setRemoteDspSlotActive(slot, true, now);
          dspSlotById.set(e.id, slot);
        } else {
          slot.silenceTimer = 0;
          if (slot.carId !== e.targetCarId) {
            this._configureRemoteDspSlot(slot, e.targetCarId, initRpm);
          }
          if (!slot.isActive) {
            this._setRemoteDspSlotActive(slot, true, now);
          }
        }
      }

      // Drive assigned Sound 2.0 Lite slots
      for (let i = 0; i < dspEligible.length; i++) {
        const e = dspEligible[i];
        const slot = dspSlotById.get(e.id);
        if (!slot) continue;

        // Destroy any leftover 1.0 voice for this car so it never double-plays
        const oldVoice = this.remoteVoices.get(e.id);
        if (oldVoice) {
          this._destroyRemoteVoice(oldVoice);
          this.remoteVoices.delete(e.id);
        }

        const r = e.remote;
        const sp = e.sp;
        const preset = slot.preset || dsp.PRESETS[e.targetCarId];
        const d2 = slot.d2 || resolveDsp2Config(e.prof, preset);
        const isEv = !!(preset && preset.evMode);
        const idleRpm = preset && typeof preset.idleRpm === 'number' ? preset.idleRpm : (e.carDef.idleRpm || 850);
        const redline = preset && typeof preset.redline === 'number' ? preset.redline : (e.carDef.redline || 8000);
        const rawRpmIn = Number(r.rpm);
        const hasNumRpm = typeof r.rpm === 'number' && isFinite(rawRpmIn);
        const baseRpm = isEv ? (hasNumRpm ? rawRpmIn : 0) : (hasNumRpm ? rawRpmIn : idleRpm);
        const rpmClamped = isEv
          ? Math.max(0, Math.min(24000, baseRpm))
          : Math.max(idleRpm * 0.85, Math.min(redline * 1.04, baseRpm));
        const rpmRatio = isEv
          ? Math.max(0, Math.min(1, rpmClamped / Math.max(1000, redline)))
          : Math.max(0, Math.min(1, (rpmClamped - idleRpm) / Math.max(500, redline - idleRpm)));
        const throttle = Math.max(0, Math.min(1, Number(r.throttle) || 0));

        // Subtle bounded Doppler shift from radial approach/recede speed (clamped to +/-6%)
        let doppler = 1.0;
        if (slot.prevDist !== null) {
          const approachSpeed = (slot.prevDist - sp.dist) / safeDt;
          const clampedApproach = Math.max(-55, Math.min(55, approachSpeed));
          doppler = Math.max(0.94, Math.min(1.06, 1.0 + clampedApproach / 343));
        }
        slot.prevDist = sp.dist;

        const dspRpm = isEv
          ? Math.max(0, Math.min(24000, rpmClamped * doppler))
          : Math.max(idleRpm * 0.85, Math.min(Math.min(24000, redline * 1.06), rpmClamped * doppler));

        this._setRemoteDspParam(slot, 'rpm', dspRpm, 0.025, now);
        this._setRemoteDspParam(slot, 'throttle', throttle, 0.025, now);

        if (slot.panner && slot.panner.pan) {
          slot.panner.pan.setTargetAtTime(sp.pan, now, 0.03);
        }
        if (slot.lowpass && slot.lowpass.frequency) {
          const cutoffHz = Math.max(220, Math.min(5800, (420 + rpmRatio * 2600 + throttle * 1600) * sp.airFactor));
          slot.lowpass.frequency.setTargetAtTime(cutoffHz, now, 0.035);
        }
        if (slot.voiceGain && slot.voiceGain.gain) {
          const energy = 0.38 + throttle * 0.40 + rpmRatio * 0.22;
          const targetGain = Math.min(0.56, energy * (d2.dspGain || 0.40) * (d2.masterVol || 0.95) * 2.05 * sp.distGain);
          slot.voiceGain.gain.setTargetAtTime(targetGain, now, 0.03);
        }

        const popNow = !!r.popTriggered;
        if (popNow && !slot.prevPopTriggered) {
          this.triggerRemotePop(listener, r, r.popIntensity || (0.78 + rpmRatio * 0.32));
        }
        slot.prevPopTriggered = popNow;
      }

      // Legacy lightweight 1.0 fallback for remaining top-3 candidates not on a 2.0 Lite slot
      const legacyIds = new Set();
      for (let i = 0; i < enriched.length; i++) {
        if (!dspSlotById.has(enriched[i].id)) {
          legacyIds.add(enriched[i].id);
        }
      }

      // Tear down legacy voices for remote cars that left, fell out of top-3, or promoted to 2.0 Lite
      this.remoteVoices.forEach((voice, id) => {
        if (!legacyIds.has(id)) {
          this._destroyRemoteVoice(voice);
          this.remoteVoices.delete(id);
          if (!dspSlotById.has(id)) {
            this._remotePopCooldowns.delete(id);
          }
        }
      });

      for (let i = 0; i < enriched.length; i++) {
        const e = enriched[i];
        if (dspSlotById.has(e.id)) continue;
        const r = e.remote;
        const id = e.id;
        const targetCarId = e.targetCarId;

        let voice = this.remoteVoices.get(id);
        if (!voice) {
          voice = this._createRemoteVoice(id, targetCarId);
          this.remoteVoices.set(id, voice);
        } else if (voice.carId !== targetCarId) {
          this._destroyRemoteVoice(voice);
          voice = this._createRemoteVoice(id, targetCarId);
          this.remoteVoices.set(id, voice);
        }

        const sp = e.sp;

        // Update stereo panner
        if (voice.panner && voice.panner.pan) {
          voice.panner.pan.setTargetAtTime(sp.pan, now, 0.03);
        }

        if (!sp.inRange || sp.distGain <= 0.001) {
          voice.voiceGain.gain.setTargetAtTime(0.0, now, 0.04);
          voice.prevDist = sp.dist;
          voice.prevPopTriggered = !!r.popTriggered;
          continue;
        }

        const carDef = voice.carDef;
        const prof = voice.prof;
        const tpl = voice.tpl;

        const idleRpm = carDef.idleRpm || 800;
        const redline = carDef.redline || 7800;
        const rpm = Math.max(idleRpm * 0.85, Math.min(redline * 1.08, Number(r.rpm) || idleRpm));
        const rpmRatio = Math.max(0, Math.min(1, (rpm - idleRpm) / Math.max(500, redline - idleRpm)));
        const throttle = Math.max(0, Math.min(1, Number(r.throttle) || 0));

        // Subtle bounded Doppler shift from radial approach/recede speed (clamped to +/-6%)
        let doppler = 1.0;
        if (voice.prevDist !== null) {
          const approachSpeed = (voice.prevDist - sp.dist) / safeDt; // m/s (+ approaching, - receding)
          const clampedApproach = Math.max(-55, Math.min(55, approachSpeed));
          doppler = Math.max(0.94, Math.min(1.06, 1.0 + clampedApproach / 343));
        }
        voice.prevDist = sp.dist;

        const revPitchMult = Math.pow(2, ((prof.rev && prof.rev.pitchSemis) || 0) / 12);
        const fireHz = Math.max(20, ((rpm / 60) * (tpl.fireOrder || 2.0)) * revPitchMult * doppler);

        voice.oscA.frequency.setTargetAtTime(Math.max(20, fireHz * voice.primaryHarm), now, 0.025);
        voice.oscB.frequency.setTargetAtTime(Math.max(18, fireHz * voice.secondaryHarm), now, 0.025);

        // Lowpass opens with RPM & throttle and rolls off with distance (air absorption)
        const toneOpen = (prof.rev && prof.rev.toneOpen) || 1.0;
        const baseCutoff = (340 + rpmRatio * 2150 + throttle * 1350) * toneOpen * Math.pow(revPitchMult, 0.45);
        const cutoffHz = Math.max(180, Math.min(5200, baseCutoff * sp.airFactor));
        voice.lowpass.frequency.setTargetAtTime(cutoffHz, now, 0.035);

        // Gain scales with throttle, RPM energy, car rev volume, and smooth distance rolloff
        const revVolScale = Math.min(1.25, (prof.rev && prof.rev.volume) || 1.0);
        const energy = 0.28 + throttle * 0.42 + rpmRatio * 0.30;
        const targetGain = Math.min(0.38, energy * revVolScale * sp.distGain * 0.36);
        voice.voiceGain.gain.setTargetAtTime(targetGain, now, 0.035);

        // Remote popcorn / backfire pop trigger (cooldown-throttled per remote car)
        const popNow = !!r.popTriggered;
        if (popNow && !voice.prevPopTriggered) {
          this.triggerRemotePop(listener, r, r.popIntensity || (0.78 + rpmRatio * 0.32));
        }
        voice.prevPopTriggered = popNow;
      }
    }

    clearRemoteVehicles() {
      if (this.remoteVoices) {
        this.remoteVoices.forEach((voice) => {
          this._destroyRemoteVoice(voice);
        });
        this.remoteVoices.clear();
      }
      if (this.remoteDspPool && this.remoteDspPool.length > 0) {
        const now = this.ctx ? this.ctx.currentTime : 0;
        for (let i = 0; i < this.remoteDspPool.length; i++) {
          const slot = this.remoteDspPool[i];
          if (!slot) continue;
          slot.assignedId = null;
          slot.prevDist = null;
          slot.prevPopTriggered = false;
          slot.silenceTimer = 0;
          if (slot.voiceGain && slot.voiceGain.gain) {
            if (typeof slot.voiceGain.gain.setTargetAtTime === 'function') {
              slot.voiceGain.gain.setTargetAtTime(0.0, now, 0.03);
            } else {
              slot.voiceGain.gain.value = 0.0;
            }
          }
          this._setRemoteDspSlotActive(slot, false, now);
        }
      }
      if (this._remotePopCooldowns) {
        this._remotePopCooldowns.clear();
      }
    }
  }

  ApexGP.Audio = {
    SoundEngine,
    _lastInstance: null
  };
})();
