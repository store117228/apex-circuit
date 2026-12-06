(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const BEST_LAP_KEY = 'apex_circuit_best_laps_v1';

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  class AIDriver {
    constructor(name, phys, paceFactor, preferredLane, opts) {
      this.name = name;
      this.phys = phys;
      this.paceFactor = paceFactor || 0.92;
      this.preferredLane = preferredLane || 0;
      this.laneOffset = preferredLane || 0;

      const o = opts || {};
      this.useDrift = !!o.useDrift;
      this.role = o.role || (this.useDrift ? 'drift' : 'grip');
      this.logicId = o.logicId || phys.driftLogic || 'torque_vector';
      this.color = o.color || '#f59e0b';
      this.label = o.label || name;
      this.profile = o.profile || null;
      this.soloEval = !!o.soloEval;

      this.driftPulseTimer = 0;
      this.driftCooldown = 0;
      this.driftTime = 0;
      this.driftSpeedSum = 0;
      this.driftSpeedSamples = 0;
      this.avgSpeedSum = 0;
      this.speedSamples = 0;
      this.roundDone = false;
      this.maxSlipDeg = 0;
      this.jerkAccum = 0;
      this.prevYawRate = 0;
      this.shiftUses = 0;
      this.prevShift = false;
    }

    computeInput(allCars, dt) {
      const phys = this.phys;
      const track = phys.track;
      const tInfo = phys.trackInfo || track.query(phys.x, phys.z, phys.splineIndex);
      const speed = Math.hypot(phys.vLong, phys.vLat);
      const speedKmh = speed * 3.6;

      if (this.driftPulseTimer > 0) this.driftPulseTimer = Math.max(0, this.driftPulseTimer - dt);
      if (this.driftCooldown > 0) this.driftCooldown = Math.max(0, this.driftCooldown - dt);

      const prof = this.profile;

      // Lookahead scales with speed
      const lookMeters = prof
        ? prof.lookBase + speed * prof.lookSpeedGain
        : 16 + speed * 0.45;
      const lookS = (tInfo.s + lookMeters / track.totalLength) % 1;
      const targetSample = track.getPointAtProgress(lookS);
      const brakeLookS = prof
        ? (tInfo.s + (prof.brakeLookBase + speed * prof.brakeLookGain) / track.totalLength) % 1
        : (tInfo.s + (12 + speed * 0.72) / track.totalLength) % 1;
      const brakeSample = track.getPointAtProgress(brakeLookS);

      // Dynamic apex/entry racing line for optimized AI, plus rival avoidance
      let desiredLane = this.preferredLane;
      if (prof) {
        const kNear =
          (track.curvatures && track.curvatures[targetSample.index]) || tInfo.curvature || 0;
        const kFar = (track.curvatures && track.curvatures[brakeSample.index]) || 0;
        const maxOff = Math.max(1.2, track.halfWidth - 2.3);
        let lineOff = -clamp(kNear * 65, -1, 1) * (prof.apexCut || 0) * maxOff;
        if (Math.abs(kFar) > Math.abs(kNear) * 1.35 && Math.abs(kFar) > 0.006) {
          lineOff +=
            Math.sign(kFar) * (prof.entrySwing || 0) * Math.max(1.0, track.halfWidth - 2.7);
        }
        desiredLane = lineOff;
      }

      if (!this.soloEval && allCars.length > 1) {
        for (let i = 0; i < allCars.length; i++) {
          const other = allCars[i];
          if (other === phys) continue;
          const dx = other.x - phys.x;
          const dz = other.z - phys.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < 18 * 18) {
            const sinH = Math.sin(phys.heading);
            const cosH = Math.cos(phys.heading);
            const fwd = dx * sinH + dz * cosH;
            if (fwd > -1.5 && fwd < 16) {
              const rightX = -cosH;
              const rightZ = sinH;
              const side = dx * rightX + dz * rightZ;
              if (Math.abs(side) < 3.4) {
                desiredLane = side >= 0 ? -3.2 : 3.2;
              }
            }
          }
        }
      }
      desiredLane = clamp(desiredLane, -track.halfWidth + 2.2, track.halfWidth - 2.2);
      this.laneOffset +=
        (desiredLane - this.laneOffset) * Math.min(1, dt * (prof ? 4.2 : 2.5));

      const tx = targetSample.point.x + targetSample.right.x * this.laneOffset;
      const tz = targetSample.point.z + targetSample.right.z * this.laneOffset;

      const dx = tx - phys.x;
      const dz = tz - phys.z;
      const sinH = Math.sin(phys.heading);
      const cosH = Math.cos(phys.heading);
      const rightX = -cosH;
      const rightZ = sinH;

      const fwdDot = dx * sinH + dz * cosH;
      const latDot = dx * rightX + dz * rightZ;
      const angleErr = Math.atan2(latDot, Math.max(fwdDot, 1.5));

      const steer = clamp(angleErr * (prof ? prof.steerGain : 2.15), -1, 1);

      // Target speed from downstream lookahead
      const targetSpeed =
        Math.min(targetSample.idealSpeed, brakeSample.idealSpeed) *
        (prof ? prof.paceFactor : this.paceFactor);

      let throttle = 0;
      let brake = 0;
      const speedErr = targetSpeed - speed;

      if (speedErr > 1.8) {
        throttle = clamp(0.45 + speedErr * (prof ? prof.throttleAggro : 0.14), 0.25, 1.0);
      } else if (speedErr < -2.0) {
        brake = clamp((-speedErr - 1.5) * (prof ? prof.brakeGain : 0.16), 0.1, 0.98);
      } else {
        throttle = 0.28;
      }

      // Drift vs Grip cornering strategy
      let handbrake = 0;
      if (this.useDrift) {
        const curvThresh = prof ? prof.driftCurvThresh : 0.010;
        const angThresh = prof ? prof.driftAngleErrThresh : 0.16;
        const minSpd = prof ? prof.driftMinSpeedKmh : 48;
        const pulseDur = prof ? prof.driftPulse : 0.30;
        const cdDur = prof ? prof.driftCooldown : 1.8;
        const holdThr = prof ? prof.driftHoldThrottle : 0.55;

        const apexCurv = Math.max(
          Math.abs(tInfo.curvature || 0),
          Math.abs((track.curvatures && track.curvatures[targetSample.index]) || 0),
          Math.abs((track.curvatures && track.curvatures[brakeSample.index]) || 0)
        );
        const sharpTurn = apexCurv > curvThresh || brake > 0.18 || Math.abs(angleErr) > angThresh;
        if (
          sharpTurn &&
          speedKmh > minSpd &&
          Math.abs(phys.slipAngleDeg || 0) < 19 &&
          this.driftCooldown <= 0
        ) {
          this.driftPulseTimer = pulseDur;
          this.driftCooldown = cdDur;
        }
        if (this.driftPulseTimer > 0) {
          handbrake = 1;
          brake = 0;
          throttle = Math.max(throttle, holdThr);
        } else if (Math.abs(phys.slipAngleDeg || 0) > 10 && Math.abs(angleErr) < 0.55) {
          throttle = clamp(Math.max(throttle, holdThr), 0.55, 1.0);
        }
      } else if (Math.abs(phys.slipAngleDeg) > (prof ? prof.gripSlipLimit : 18)) {
        // Grip discipline: ease throttle slightly to preserve front bite
        throttle *= prof ? prof.gripThrottleCut : 0.65;
      }

      // Comparison telemetry tracking
      this.avgSpeedSum += speedKmh;
      this.speedSamples += 1;
      const absSlip = Math.abs(phys.slipAngleDeg || 0);
      if (phys.isDrifting) {
        this.driftTime += dt;
        this.driftSpeedSum += speedKmh;
        this.driftSpeedSamples += 1;
      }
      if (absSlip > this.maxSlipDeg) {
        this.maxSlipDeg = absSlip;
      }
      this.jerkAccum += Math.abs((phys.yawRate || 0) - this.prevYawRate);
      this.prevYawRate = phys.yawRate || 0;
      const shiftNow = handbrake > 0.5;
      if (shiftNow && !this.prevShift) {
        this.shiftUses += 1;
      }
      this.prevShift = shiftNow;

      return { throttle, brake, steer, handbrake };
    }

    getMetrics() {
      const phys = this.phys;
      const wallHits = phys.wallHitCount || 0;
      const avgDriftSpeed =
        this.driftSpeedSamples > 0 ? this.driftSpeedSum / this.driftSpeedSamples : 0;
      const avgSpeedKmh = this.speedSamples > 0 ? this.avgSpeedSum / this.speedSamples : 0;
      const smoothness = Math.round(clamp(100 - this.jerkAccum * 1.4 - wallHits * 12, 0, 100));
      return {
        avgDriftSpeed,
        avgSpeedKmh,
        driftTime: this.driftTime,
        bestLap: phys.bestLap,
        maxSlipDeg: this.maxSlipDeg,
        wallHits,
        smoothness,
        shiftUses: this.shiftUses
      };
    }
  }

  class StyleBattleOptimizer {
    constructor(track, carDef, tuning, opts) {
      this.track = track;
      this.carDef = carDef;
      this.tuning = tuning;
      const o = opts || {};
      this.totalRounds = o.totalRounds || 5;
      this.round = 0;
      this.phase = 'optimizing';
      this.roundSimTime = 0;
      this.maxRoundSimTime = Math.max(85, Math.min(180, (track.totalLength || 1500) / 14));
      this.history = { grip: [], drift: [] };
      this._seed = 1337;
      this.battleMeta = {
        gripColors: ['#22c55e', '#38bdf8'],
        driftColors: ['#f97316', '#e879f9']
      };
    }

    _rand() {
      this._seed = (this._seed * 1664525 + 1013904223) >>> 0;
      return this._seed / 4294967296;
    }

    _randSigned() {
      return this._rand() * 2 - 1;
    }

    getInitialSeeds() {
      return {
        grip: [
          {
            paceFactor: 1.04,
            apexCut: 0.58,
            entrySwing: 0.22,
            lookBase: 14.0,
            lookSpeedGain: 0.38,
            steerGain: 2.30,
            brakeLookBase: 11.0,
            brakeLookGain: 0.64,
            brakeGain: 0.22,
            throttleAggro: 0.19,
            gripSlipLimit: 13.5,
            gripThrottleCut: 0.72
          },
          {
            paceFactor: 1.13,
            apexCut: 0.72,
            entrySwing: 0.30,
            lookBase: 12.5,
            lookSpeedGain: 0.34,
            steerGain: 2.55,
            brakeLookBase: 9.5,
            brakeLookGain: 0.54,
            brakeGain: 0.27,
            throttleAggro: 0.24,
            gripSlipLimit: 16.0,
            gripThrottleCut: 0.80
          }
        ],
        drift: [
          {
            paceFactor: 1.07,
            apexCut: 0.52,
            entrySwing: 0.20,
            lookBase: 13.5,
            lookSpeedGain: 0.36,
            steerGain: 2.25,
            brakeLookBase: 10.5,
            brakeLookGain: 0.58,
            brakeGain: 0.20,
            throttleAggro: 0.22,
            driftCurvThresh: 0.0115,
            driftMinSpeedKmh: 54,
            driftPulse: 0.24,
            driftCooldown: 1.50,
            driftHoldThrottle: 0.78,
            driftAngleErrThresh: 0.18
          },
          {
            paceFactor: 1.15,
            apexCut: 0.68,
            entrySwing: 0.26,
            lookBase: 12.0,
            lookSpeedGain: 0.32,
            steerGain: 2.45,
            brakeLookBase: 9.0,
            brakeLookGain: 0.48,
            brakeGain: 0.24,
            throttleAggro: 0.26,
            driftCurvThresh: 0.0090,
            driftMinSpeedKmh: 46,
            driftPulse: 0.32,
            driftCooldown: 1.15,
            driftHoldThrottle: 0.90,
            driftAngleErrThresh: 0.14
          }
        ]
      };
    }

    mutateProfile(base, role, scale) {
      const s = scale || 0.08;
      const jit = (val, lo, hi, absSpan) => {
        const delta = this._randSigned() * (absSpan !== undefined ? absSpan * s * 8 : val * s);
        return clamp(val + delta, lo, hi);
      };
      const out = {
        paceFactor: jit(base.paceFactor, 0.94, 1.24, 0.08),
        apexCut: jit(base.apexCut, 0.20, 0.92, 0.18),
        entrySwing: jit(base.entrySwing, 0.0, 0.45, 0.12),
        lookBase: jit(base.lookBase, 10.0, 18.0, 2.5),
        lookSpeedGain: jit(base.lookSpeedGain, 0.26, 0.52, 0.08),
        steerGain: jit(base.steerGain, 1.85, 2.95, 0.30),
        brakeLookBase: jit(base.brakeLookBase, 7.5, 15.0, 2.5),
        brakeLookGain: jit(base.brakeLookGain, 0.42, 0.78, 0.12),
        brakeGain: jit(base.brakeGain, 0.15, 0.36, 0.06),
        throttleAggro: jit(base.throttleAggro, 0.14, 0.34, 0.06)
      };
      if (role === 'grip') {
        out.gripSlipLimit = jit(base.gripSlipLimit, 11.0, 18.5, 2.0);
        out.gripThrottleCut = jit(base.gripThrottleCut, 0.55, 0.90, 0.12);
      } else {
        out.driftCurvThresh = jit(base.driftCurvThresh, 0.0078, 0.0130, 0.0020);
        out.driftMinSpeedKmh = jit(base.driftMinSpeedKmh, 42, 66, 8);
        out.driftPulse = jit(base.driftPulse, 0.17, 0.36, 0.06);
        out.driftCooldown = jit(base.driftCooldown, 0.95, 1.95, 0.25);
        out.driftHoldThrottle = jit(base.driftHoldThrottle, 0.62, 0.96, 0.12);
        out.driftAngleErrThresh = jit(base.driftAngleErrThresh, 0.12, 0.24, 0.04);
      }
      return out;
    }

    _spawnCandidate(slotLabel, role, color, profile, sOffset, laneOffset, soloEval) {
      const phys = new ApexGP.Physics.CarPhysics(this.track, this.carDef, this.tuning);
      phys.tcsEnabled = true;
      phys.driftLogic = 'torque_vector';
      phys.resetToGrid(sOffset, laneOffset);
      const isDrift = role === 'drift';
      const driver = new AIDriver(slotLabel, phys, profile.paceFactor, laneOffset, {
        useDrift: isDrift,
        role,
        logicId: isDrift ? 'torque_vector' : 'grip_line',
        color,
        label: slotLabel,
        profile,
        soloEval
      });
      return { driver, renderEntry: { carDef: this.carDef, color } };
    }

    startNextRound() {
      this.round += 1;
      this.phase = 'optimizing';
      this.roundSimTime = 0;

      const seeds = this.getInitialSeeds();
      let g1Prof;
      let g2Prof;
      let d1Prof;
      let d2Prof;

      if (this.round === 1 || this.history.grip.length === 0 || this.history.drift.length === 0) {
        g1Prof = seeds.grip[0];
        g2Prof = seeds.grip[1];
        d1Prof = seeds.drift[0];
        d2Prof = seeds.drift[1];
      } else {
        const gBest = this.history.grip[0].profile;
        const gAlt = this.history.grip[1] ? this.history.grip[1].profile : gBest;
        const dBest = this.history.drift[0].profile;
        const dAlt = this.history.drift[1] ? this.history.drift[1].profile : dBest;
        g1Prof = this.mutateProfile(gBest, 'grip', 0.07);
        g2Prof = this.mutateProfile(gAlt, 'grip', 0.15);
        d1Prof = this.mutateProfile(dBest, 'drift', 0.07);
        d2Prof = this.mutateProfile(dAlt, 'drift', 0.15);
      }

      const slots = [
        this._spawnCandidate(`G1 · 그립 R${this.round}`, 'grip', this.battleMeta.gripColors[0], g1Prof, 0.002, 0, true),
        this._spawnCandidate(`G2 · 그립 R${this.round}`, 'grip', this.battleMeta.gripColors[1], g2Prof, 0.002, 0, true),
        this._spawnCandidate(`D1 · 드리프트 R${this.round}`, 'drift', this.battleMeta.driftColors[0], d1Prof, 0.002, 0, true),
        this._spawnCandidate(`D2 · 드리프트 R${this.round}`, 'drift', this.battleMeta.driftColors[1], d2Prof, 0.002, 0, true)
      ];

      return {
        drivers: slots.map((s) => s.driver),
        renderEntries: slots.map((s) => s.renderEntry)
      };
    }

    evaluateRound(drivers) {
      for (let i = 0; i < drivers.length; i++) {
        const d = drivers[i];
        const m = d.getMetrics();
        const prog = clamp(d.phys.totalProgress || 0, 0, 0.99);
        const rawLap =
          d.phys.bestLap !== null ? d.phys.bestLap : this.maxRoundSimTime + (1 - prog) * 60;
        const wallPenalty = m.wallHits * 2.4;
        const rolePenalty =
          d.role === 'drift' ? (m.shiftUses < 1 ? 12.0 : m.shiftUses < 2 ? 4.0 : 0) : 0;
        const score = rawLap + wallPenalty + rolePenalty;
        const rec = {
          round: this.round,
          role: d.role,
          profile: d.profile,
          lapTime: d.phys.bestLap,
          rawLap,
          score,
          wallHits: m.wallHits,
          maxSlipDeg: Math.round(m.maxSlipDeg),
          avgSpeedKmh: Number(m.avgSpeedKmh.toFixed(1)),
          avgDriftSpeed: Number(m.avgDriftSpeed.toFixed(1)),
          shiftUses: m.shiftUses,
          driftTime: Number(m.driftTime.toFixed(2))
        };
        if (this.history[d.role]) {
          this.history[d.role].push(rec);
        }
      }
      this.history.grip.sort((a, b) => a.score - b.score);
      this.history.drift.sort((a, b) => a.score - b.score);
    }

    createFinalBattleDrivers() {
      this.phase = 'battle';
      const seeds = this.getInitialSeeds();
      const g1 = this.history.grip[0] ? this.history.grip[0].profile : seeds.grip[0];
      const g2 = this.history.grip[1]
        ? this.history.grip[1].profile
        : this.mutateProfile(g1, 'grip', 0.05);
      const d1 = this.history.drift[0] ? this.history.drift[0].profile : seeds.drift[0];
      const d2 = this.history.drift[1]
        ? this.history.drift[1].profile
        : this.mutateProfile(d1, 'drift', 0.05);

      const lenM = 1 / Math.max(this.track.totalLength, 100);
      const laneX = Math.min(2.4, Math.max(1.75, this.track.halfWidth - 2.6));
      const slots = [
        this._spawnCandidate('G1 · 그립 에이스', 'grip', this.battleMeta.gripColors[0], g1, 14 * lenM, -laneX, false),
        this._spawnCandidate('G2 · 그립 어택', 'grip', this.battleMeta.gripColors[1], g2, 9 * lenM, laneX, false),
        this._spawnCandidate('D1 · 드리프트 에이스', 'drift', this.battleMeta.driftColors[0], d1, 4 * lenM, -laneX, false),
        this._spawnCandidate('D2 · 드리프트 어택', 'drift', this.battleMeta.driftColors[1], d2, 0, laneX, false)
      ];
      return {
        drivers: slots.map((s) => s.driver),
        renderEntries: slots.map((s) => s.renderEntry)
      };
    }

    getSummary(simSpeed) {
      const gBest = this.history.grip[0] || null;
      const dBest = this.history.drift[0] || null;
      const pack = (rec) =>
        rec
          ? {
              round: rec.round,
              lapTime: rec.lapTime !== null ? Number(rec.lapTime.toFixed(3)) : null,
              score: Number(rec.score.toFixed(3)),
              wallHits: rec.wallHits,
              maxSlipDeg: rec.maxSlipDeg,
              avgSpeedKmh: rec.avgSpeedKmh,
              avgDriftSpeed: rec.avgDriftSpeed,
              shiftUses: rec.shiftUses,
              paceFactor: Number(rec.profile.paceFactor.toFixed(3)),
              apexCut: Number(rec.profile.apexCut.toFixed(2))
            }
          : null;
      const gP = pack(gBest);
      const dP = pack(dBest);
      let winner = null;
      let deltaSec = null;
      if (gP && dP && gP.lapTime !== null && dP.lapTime !== null) {
        deltaSec = Number((gP.lapTime - dP.lapTime).toFixed(3));
        winner = gP.lapTime <= dP.lapTime ? 'grip' : 'drift';
      }
      return {
        phase: this.phase,
        round: this.round,
        totalRounds: this.totalRounds,
        simSpeed: simSpeed || 1,
        gripBest: gP,
        driftBest: dP,
        winner,
        deltaSec,
        evaluations: {
          grip: this.history.grip.length,
          drift: this.history.drift.length
        }
      };
    }
  }

  class GhostRecorder {
    constructor() {
      this.recording = [];
      this.bestSamples = null;
      this.lastSampleTime = -1;
    }

    resetCurrentLap() {
      this.recording = [];
      this.lastSampleTime = -1;
    }

    clearAll() {
      this.recording = [];
      this.bestSamples = null;
      this.lastSampleTime = -1;
    }

    record(lapTime, phys) {
      if (this.lastSampleTime >= 0 && lapTime - this.lastSampleTime < 0.05) {
        return;
      }
      this.lastSampleTime = lapTime;
      this.recording.push({
        t: lapTime,
        x: phys.x,
        y: phys.y,
        z: phys.z,
        heading: phys.heading,
        pitch: (phys.pitch || 0) + (phys.slopePitch || 0),
        roll: phys.roll
      });
    }

    commitLap(isNewBest) {
      if (isNewBest && this.recording.length > 5) {
        this.bestSamples = this.recording.slice();
      }
      this.resetCurrentLap();
    }

    sampleAt(lapTime) {
      const arr = this.bestSamples;
      if (!arr || arr.length < 2) return null;
      if (lapTime <= arr[0].t) return arr[0];
      if (lapTime >= arr[arr.length - 1].t) return arr[arr.length - 1];

      // Binary search
      let lo = 0;
      let hi = arr.length - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid].t <= lapTime) lo = mid;
        else hi = mid;
      }

      const a = arr[lo];
      const b = arr[hi];
      const span = Math.max(1e-4, b.t - a.t);
      const u = (lapTime - a.t) / span;

      let dh = b.heading - a.heading;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;

      return {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
        z: a.z + (b.z - a.z) * u,
        heading: a.heading + dh * u,
        pitch: a.pitch + (b.pitch - a.pitch) * u,
        roll: a.roll + (b.roll - a.roll) * u
      };
    }
  }

  function loadBestLapTime(trackId) {
    try {
      const raw = localStorage.getItem(BEST_LAP_KEY);
      const map = raw ? JSON.parse(raw) : {};
      return typeof map[trackId] === 'number' ? map[trackId] : null;
    } catch (e) {
      return null;
    }
  }

  function saveBestLapTime(trackId, timeSec) {
    try {
      const raw = localStorage.getItem(BEST_LAP_KEY);
      const map = raw ? JSON.parse(raw) : {};
      if (typeof map[trackId] !== 'number' || timeSec < map[trackId]) {
        map[trackId] = timeSec;
        localStorage.setItem(BEST_LAP_KEY, JSON.stringify(map));
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  ApexGP.AI = {
    AIDriver,
    StyleBattleOptimizer,
    GhostRecorder,
    loadBestLapTime,
    saveBestLapTime
  };
})();
