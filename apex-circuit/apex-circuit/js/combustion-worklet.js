// APEX CIRCUIT · Extreme ICE Physical Combustion + Exhaust Pipe DSP Kernel (3.11v Pilot)
// Dual-environment module (ZERO Blob URLs):
//   1) AudioWorkletGlobalScope -> registers 'apex-combustion-v10' AudioWorkletProcessor
//   2) Browser main thread     -> exports window.ApexCombustionDSP
// Pilot scope: gt3, gtr, huracan, hellcat (EV ioniq6n intentionally excluded).
(function () {
  'use strict';

  const DSP_CAR_IDS = ['gt3', 'gtr', 'huracan', 'hellcat'];

  const PRESETS = {
    huracan: {
      name: 'V10 5.2 (Huracán / V10 CORSA)',
      cycleDeg: 720,
      idleRpm: 920,
      redline: 8700,
      // Authentic 5.2 FSI odd-fire 54° / 90° alternating bank firing
      firingAngles: [0, 54, 144, 198, 288, 342, 432, 486, 576, 630],
      firingBanks:  [0,  1,   0,   1,   0,   1,   0,   1,   0,   1],
      bankDelayMs:  [1.15, 1.72],
      combMs:       [1.22, 2.38],
      formants:     [185, 1080, 2480],
      formantQ:     [1.8, 2.8, 2.6],
      formantGain:  [1.05, 1.35, 1.25],
      defaults: {
        rasp: 0.74,
        drive: 0.68,
        grit: 0.58,
        pipeRes: 0.64,
        subBody: 0.66,
        airRush: 0.62,
        reverbWet: 0.24,
        popVol: 0.95,
        shiftCut: 0.95,
        dspGain: 0.42
      }
    },
    gt3: {
      name: 'Flat-6 4.0 (911 GT3 RS)',
      cycleDeg: 720,
      idleRpm: 950,
      redline: 9000,
      firingAngles: [0, 120, 240, 360, 480, 600],
      firingBanks:  [0,   1,   0,   1,   0,   1],
      bankDelayMs:  [0.95, 1.24],
      combMs:       [1.08, 2.15],
      formants:     [170, 960, 2650],
      formantQ:     [1.9, 3.0, 2.8],
      formantGain:  [1.00, 1.28, 1.38],
      defaults: {
        rasp: 0.82,
        drive: 0.64,
        grit: 0.44,
        pipeRes: 0.72,
        subBody: 0.58,
        airRush: 0.68,
        reverbWet: 0.22,
        popVol: 0.78,
        shiftCut: 0.90,
        dspGain: 0.42
      }
    },
    hellcat: {
      name: 'V8 6.2 SC (HELLFIRE V8)',
      cycleDeg: 720,
      idleRpm: 720,
      redline: 6800,
      // Authentic crossplane V8 (uneven 90°/180°/270° bank spacing creates signature V8 burble!)
      firingAngles: [0, 90, 180, 270, 360, 450, 540, 630],
      firingBanks:  [0,  0,   1,   0,   1,   1,   0,   1],
      bankDelayMs:  [1.55, 2.45],
      combMs:       [1.85, 3.65],
      formants:     [115, 480, 1520],
      formantQ:     [2.0, 2.2, 2.2],
      formantGain:  [1.48, 1.05, 0.82],
      defaults: {
        rasp: 0.42,
        drive: 0.76,
        grit: 0.78,
        pipeRes: 0.52,
        subBody: 1.05,
        airRush: 0.45,
        reverbWet: 0.20,
        popVol: 1.10,
        shiftCut: 1.05,
        // Balanced lower so supercharger whine layers cleanly without clipping
        dspGain: 0.36
      }
    },
    gtr: {
      name: 'V6 3.8 TT (GT-R R35)',
      cycleDeg: 720,
      idleRpm: 800,
      redline: 7100,
      // VR38DETT 60° even-fire V6 alternating banks with deeper twin-turbo header delay
      firingAngles: [0, 120, 240, 360, 480, 600],
      firingBanks:  [0,   1,   0,   1,   0,   1],
      bankDelayMs:  [1.35, 1.88],
      combMs:       [1.48, 2.95],
      formants:     [140, 720, 2050],
      formantQ:     [2.0, 2.6, 2.5],
      formantGain:  [1.24, 1.26, 1.14],
      defaults: {
        rasp: 0.68,
        drive: 0.72,
        grit: 0.56,
        pipeRes: 0.66,
        subBody: 0.84,
        airRush: 0.66,
        reverbWet: 0.22,
        popVol: 1.08,
        shiftCut: 1.00,
        // Balanced lower so turbo spool whine & BOV flutter layer cleanly
        dspGain: 0.38
      }
    }
  };

  function finiteOr(val, fallback) {
    return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  }

  function clamp(val, min, max) {
    return val < min ? min : val > max ? max : val;
  }

  // ============================================================================
  // SHARED PHYSICAL COMBUSTION + EXHAUST PIPE DSP KERNEL
  // Identical sample-by-sample math used inside AudioWorklet & ScriptProcessor
  // ============================================================================
  class CombustionEngineKernel {
    constructor(sampleRate) {
      const sr = finiteOr(sampleRate, 48000);
      this.sr = clamp(sr > 0 ? sr : 48000, 8000, 192000);
      this.crankDeg = 0;
      this.cycleDeg = 720;
      this.firingAngles = [0, 54, 144, 198, 288, 342, 432, 486, 576, 630];
      this.firingBanks  = [0,  1,   0,   1,   0,   1,   0,   1,   0,   1];
      this.cylGains     = [1.04, 0.95, 1.06, 0.94, 1.01, 0.97, 1.05, 0.93, 1.02, 0.96];
      this.cylJitterDeg = [0.2, -0.4, 0.5, -0.2, 0.3, -0.5, 0.4, -0.3, 0.1, -0.4];
      this.cylCount = 10;

      // Active per-bank combustion envelopes (supports overlapping pulses at 9,000 RPM)
      this.voices = [];
      for (let i = 0; i < 12; i++) {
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

      // Sub-harmonic crank/firing phase & noise filter state
      this.subPhase = 0;
      this.halfPhase = 0;
      this.midHarmPhase = 0;
      this.noiseLp = 0;
      this.noiseHp = 0;
      this.prevNoise = 0;
      this.dcX = 0;
      this.dcY = 0;
      this.pulseEnv = 0;
      this.seed = 2463534242;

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
      this.redline = 8700;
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
      if (Number.isFinite(cfg.cycleDeg) && cfg.cycleDeg > 0) {
        this.cycleDeg = Math.max(180, cfg.cycleDeg);
        if (!Number.isFinite(this.crankDeg) || this.crankDeg < 0 || this.crankDeg >= this.cycleDeg) {
          this.crankDeg = 0;
        }
      }
      if (Number.isFinite(cfg.redline) && cfg.redline > 0) {
        this.redline = clamp(cfg.redline, 1200, 14000);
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
          this.cylGains = [];
          this.cylJitterDeg = [];
          for (let i = 0; i < this.cylCount; i++) {
            this.cylGains.push(0.93 + ((i * 37) % 15) * 0.01);
            this.cylJitterDeg.push((((i * 53) % 11) - 5) * 0.14);
          }
        }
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
      this.prevNoise = 0;
      this.dcX = 0;
      this.dcY = 0;
      this.pulseEnv = 0;
      this.subPhase = 0;
      this.halfPhase = 0;
      this.midHarmPhase = 0;
      this.crankDeg = 0;
      for (let i = 0; i < this.voices.length; i++) {
        this.voices[i].active = false;
      }
    }

    triggerCylinder(cylIdx, rpmNorm, thr) {
      const v = this.voices[this.vCursor];
      this.vCursor = (this.vCursor + 1) % this.voices.length;
      const gVar = this.cylGains[cylIdx] || 1.0;
      const randCycle = 1.0 + this.rand() * (0.04 + this.grit * 0.14);
      // Base pulse duration compresses naturally as RPM rises
      const fireHz = Math.max(15, (this.rpm / 60) * (this.cylCount / (this.cycleDeg / 360)));
      const period = 1.0 / fireHz;
      v.active = true;
      v.t = 0;
      v.dur = clamp(period * (1.28 - thr * 0.34), 0.0014, 0.016);
      v.amp = (0.34 + thr * 0.72 + rpmNorm * 0.24) * gVar * randCycle;
      v.bank = this.firingBanks[cylIdx] || 0;
      v.sharp = 1.0 + thr * 1.65 + rpmNorm * 1.55 + this.rasp * 1.1;
      // Exhaust valve port ring frequency rises with load & RPM
      v.ringHz = 280 + rpmNorm * 980 + thr * 340 + this.rand() * 45;
    }

    processBlock(outL, outR, params) {
      if (!outL || !outL.length) return;
      const destR = outR && outR.length >= outL.length ? outR : outL;
      const monoSameBuf = destR === outL;
      const n = outL.length;
      const sr = this.sr;
      const invSr = 1.0 / sr;
      const p = params && typeof params === 'object' ? params : {};

      const targetRpm = clamp(finiteOr(p.rpm, this.rpm), 400, 14000);
      const targetThr = clamp(finiteOr(p.throttle, this.throttle), 0, 1);
      const targetCut = clamp(finiteOr(p.cutGate, 1.0), 0, 1);

      this.rasp = clamp(finiteOr(p.rasp, this.rasp), 0, 1);
      this.drive = clamp(finiteOr(p.drive, this.drive), 0, 1);
      this.grit = clamp(finiteOr(p.grit, this.grit), 0, 1);
      this.pipeRes = clamp(finiteOr(p.pipeRes, this.pipeRes), 0, 0.95);
      this.subBody = clamp(finiteOr(p.subBody, this.subBody), 0, 1.5);
      this.airRush = clamp(finiteOr(p.airRush, this.airRush), 0, 1.5);

      // Guard smoothed state against external corruption
      if (!Number.isFinite(this.rpm)) this.rpm = targetRpm;
      if (!Number.isFinite(this.throttle)) this.throttle = targetThr;
      if (!Number.isFinite(this.cutGate)) this.cutGate = targetCut;
      if (!Number.isFinite(this.crankDeg)) this.crankDeg = 0;

      const cylCount = this.cylCount;
      const cycleDeg = this.cycleDeg > 0 ? this.cycleDeg : 720;
      const maxDel = this.maxDel;
      const angles = this.firingAngles;
      const jitters = this.cylJitterDeg;
      const redlineSpan = Math.max(1000, this.redline - 800);
      const twoPi = 6.283185307179586;

      for (let i = 0; i < n; i++) {
        // Smooth per-sample RPM & throttle to prevent zipper noise
        this.rpm += (targetRpm - this.rpm) * 0.004;
        this.throttle += (targetThr - this.throttle) * 0.005;
        this.cutGate += (targetCut - this.cutGate) * 0.035;

        const rpm = this.rpm;
        const thr = this.throttle;
        const rpmNorm = clamp((rpm - 800) / redlineSpan, 0, 1);

        // Advance crankshaft angle
        const prevDeg = this.crankDeg;
        const degStep = (rpm * 6.0) * invSr; // rpm/60 * 360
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
            let fireA = angles[c] + (jitters[c] || 0) * (0.4 + this.grit * 1.4);
            while (fireA < 0) fireA += cycleDeg;
            while (fireA >= cycleDeg) fireA -= cycleDeg;
            const crossed = wrapped
              ? (fireA >= prevDeg || fireA < nextDeg)
              : (fireA >= prevDeg && fireA < nextDeg);
            if (crossed) {
              this.triggerCylinder(c, rpmNorm, thr);
            }
          }
        }

        // Sum active cylinder pressure pulses per exhaust bank
        let bankA = 0;
        let bankB = 0;
        let envEnergy = 0;
        for (let vi = 0; vi < 12; vi++) {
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
          const decay = Math.exp(-u * (3.6 + (1.0 - thr) * 1.8));
          const blowdown = Math.sin(u * Math.PI * (1.25 + thr * 0.45));
          const portRing = Math.sin(v.t * v.ringHz * twoPi) * (0.28 + this.rasp * 0.46) * Math.exp(-u * 5.2);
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

        // Dual-bank unequal header delay merge (creates iconic odd-fire hollow scream!)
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

        // Fundamental firing order + half-order crank body + 2x upper F1 wail harmonic
        const fireFreq = (rpm / 60) * (cylCount / (cycleDeg / 360));
        this.subPhase = (this.subPhase + fireFreq * invSr) % 1.0;
        this.halfPhase = (this.halfPhase + (fireFreq * 0.5) * invSr) % 1.0;
        this.midHarmPhase = (this.midHarmPhase + (fireFreq * 2.0) * invSr) % 1.0;

        const wSub = Math.sin(this.subPhase * twoPi);
        const wHalf = Math.sin(this.halfPhase * twoPi);
        // Screaming upper harmonic blooms sharply above 5,000 RPM under load
        const hiBloom = Math.pow(rpmNorm, 1.55) * (0.28 + thr * 0.82) * this.cutGate;
        const wScream = Math.sin(this.midHarmPhase * twoPi) * hiBloom * (0.24 + this.rasp * 0.42);
        const subSig = (wSub * 0.55 + wHalf * 0.45) * this.subBody * (0.22 + thr * 0.34) * this.cutGate;

        // Pulse-modulated exhaust gas turbulence & high-RPM air tearing (raspy texture!)
        const rawN = this.rand();
        this.noiseLp += (rawN - this.noiseLp) * (0.14 + rpmNorm * 0.36);
        const bpN = this.noiseLp - this.noiseHp;
        this.noiseHp += (this.noiseLp - this.noiseHp) * 0.045;
        this.pulseEnv += (Math.min(2.5, envEnergy) - this.pulseEnv) * 0.04;
        const turbGain = this.airRush * (0.06 + thr * 0.24 + Math.pow(rpmNorm, 1.4) * 0.42);
        const turbulence = bpN * turbGain * (0.35 + this.pulseEnv * 0.85);

        // Combine core + harmonic scream + turbulence
        const drySig = collector * 0.82 + subSig + wScream + turbulence;

        // Titanium thin-wall pipe standing-wave comb resonator (modulated slightly by RPM heat/pressure!)
        const heatShift = Math.round(rpmNorm * 5);
        const cS1 = Math.max(8, this.combSamp1 - heatShift);
        const cS2 = Math.max(10, this.combSamp2 - heatShift);
        let cR1 = this.combIdx - cS1;
        if (cR1 < 0) cR1 += maxDel;
        let cR2 = this.combIdx - cS2;
        if (cR2 < 0) cR2 += maxDel;

        const fb = Math.min(0.84, this.pipeRes * (0.58 + rpmNorm * 0.28 + thr * 0.08));
        // Warm lowpass inside comb feedback removes digital harshness while keeping metallic titanium shimmer
        this.combLp1 += (this.combBuf1[cR1] - this.combLp1) * (0.45 + this.rasp * 0.38);
        this.combLp2 += (this.combBuf2[cR2] - this.combLp2) * (0.38 + this.rasp * 0.32);

        const cOut1 = drySig + this.combLp1 * fb;
        const cOut2 = drySig - this.combLp2 * (fb * 0.86);
        this.combBuf1[this.combIdx] = Math.tanh(cOut1 * 0.92);
        this.combBuf2[this.combIdx] = Math.tanh(cOut2 * 0.92);
        this.combIdx = (this.combIdx + 1) % maxDel;

        // Blend dry + dual titanium pipe resonances
        const mixed = drySig * (0.62 - this.pipeRes * 0.16) + (cOut1 * 0.56 + cOut2 * 0.44) * (0.38 + this.pipeRes * 0.38);

        // Asymmetric metallic exhaust saturation (even + odd harmonics for real rasp!)
        const satAmt = 1.0 + this.drive * (1.5 + thr * 1.9 + rpmNorm * 1.3);
        const bias = 0.12 * this.rasp * thr;
        const shaped = Math.tanh(mixed * satAmt + bias) - Math.tanh(bias);

        // DC blocker
        const y = shaped - this.dcX + 0.996 * this.dcY;
        this.dcX = shaped;
        this.dcY = y;

        // Subtle dual-exhaust stereo width from left/right banks + hard safety clamp
        if (monoSameBuf) {
          if (Number.isFinite(y)) {
            outL[i] = clamp(y, -1.8, 1.8);
          } else {
            this.resetState();
            outL[i] = 0;
          }
        } else {
          const stereoDiff = (delA - delB) * 0.14;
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
          { name: 'rpm', defaultValue: 920, minValue: 300, maxValue: 11000, automationRate: 'k-rate' },
          { name: 'throttle', defaultValue: 0.05, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
          { name: 'cutGate', defaultValue: 1.0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
          { name: 'rasp', defaultValue: 0.74, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
          { name: 'drive', defaultValue: 0.68, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
          { name: 'grit', defaultValue: 0.58, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
          { name: 'pipeRes', defaultValue: 0.64, minValue: 0, maxValue: 0.95, automationRate: 'k-rate' },
          { name: 'subBody', defaultValue: 0.66, minValue: 0, maxValue: 1.5, automationRate: 'k-rate' },
          { name: 'airRush', defaultValue: 0.62, minValue: 0, maxValue: 1.5, automationRate: 'k-rate' }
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
          throttle: pr.throttle && pr.throttle[0],
          cutGate: pr.cutGate && pr.cutGate[0],
          rasp: pr.rasp && pr.rasp[0],
          drive: pr.drive && pr.drive[0],
          grit: pr.grit && pr.grit[0],
          pipeRes: pr.pipeRes && pr.pipeRes[0],
          subBody: pr.subBody && pr.subBody[0],
          airRush: pr.airRush && pr.airRush[0]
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
