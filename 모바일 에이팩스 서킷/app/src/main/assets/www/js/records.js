// APEX CIRCUIT · 차량별 기록 · 서킷 순위표 · 실측 퍼포먼스 관리 (js/records.js)
(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const STORAGE_KEY = 'apex_circuit_records_v2';
  const LEGACY_BEST_KEY = 'apex_circuit_best_laps_v1';
  const DATA_VERSION = 2;

  function computeCollisionGrade(hits) {
    const n = Math.max(0, Math.round(Number(hits) || 0));
    if (n === 0) return 'S';
    if (n <= 2) return 'A';
    if (n <= 5) return 'B';
    if (n <= 9) return 'C';
    return 'D';
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function makeEmptyCarCareer() {
    return {
      odometerKm: 0,
      totalLaps: 0,
      topSpeedKmh: 0,
      longestDriftSec: 0,
      maxSlipDeg: 0,
      racesEntered: 0,
      raceWins: 0,
      racePodiums: 0,
      perf: {
        zeroTo100: null,
        zeroTo200: null,
        brake100To0: null
      },
      lastPlayedAt: null
    };
  }

  function makeEmptyStore() {
    return {
      version: DATA_VERSION,
      byTrackCar: {},
      byCar: {},
      lastRun: null
    };
  }

  let store = makeEmptyStore();
  let telemetryDirty = false;

  function ensureCarCareer(carId) {
    let c = store.byCar[carId];
    if (!c || typeof c !== 'object') {
      c = makeEmptyCarCareer();
      store.byCar[carId] = c;
      return c;
    }
    if (!c.perf || typeof c.perf !== 'object') {
      c.perf = { zeroTo100: null, zeroTo200: null, brake100To0: null };
    }
    return c;
  }

  function saveStore() {
    telemetryDirty = false;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {}
  }

  function loadStore() {
    store = makeEmptyStore();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && Number(parsed.version || 0) === DATA_VERSION) {
          store.byTrackCar = parsed.byTrackCar && typeof parsed.byTrackCar === 'object' ? parsed.byTrackCar : {};
          store.byCar = parsed.byCar && typeof parsed.byCar === 'object' ? parsed.byCar : {};
          store.lastRun = parsed.lastRun || null;
        }
      }
    } catch (e) {
      store = makeEmptyStore();
    }
    return store;
  }

  function getTrackOverallBest(trackId, groupFilter) {
    const tMap = store.byTrackCar[trackId];
    const filter =
      groupFilter === 'standard' || groupFilter === 'performance' || groupFilter === 'extreme'
        ? groupFilter
        : 'all';
    let bestTime = null;
    let bestCarId = null;
    if (tMap) {
      Object.keys(tMap).forEach((cid) => {
        const rec = tMap[cid];
        if (rec && typeof rec.bestLap === 'number' && isFinite(rec.bestLap) && rec.bestLap > 0) {
          if (filter !== 'all') {
            const c = ApexGP.Cars ? ApexGP.Cars.get(cid) : null;
            if (!c || c.group !== filter) return;
          }
          if (bestTime === null || rec.bestLap < bestTime) {
            bestTime = rec.bestLap;
            bestCarId = cid;
          }
        }
      });
    }
    if (bestTime === null) return null;
    const car = bestCarId && ApexGP.Cars ? ApexGP.Cars.get(bestCarId) : null;
    return {
      lapTime: bestTime,
      carId: bestCarId,
      carName: car ? car.name : null,
      group: car ? car.group : null
    };
  }

  function getCarTrackRecord(trackId, carId) {
    const tMap = store.byTrackCar[trackId];
    if (!tMap || !tMap[carId]) return null;
    return tMap[carId];
  }

  function getCarSplitTable(trackId, carId) {
    const rec = getCarTrackRecord(trackId, carId);
    if (!rec || !Array.isArray(rec.splitTable) || rec.splitTable.length < 16) return null;
    return new Float32Array(rec.splitTable);
  }

  function getTrackLeaderboard(trackId, groupFilter) {
    const tMap = store.byTrackCar[trackId] || {};
    const filter = groupFilter || 'all';
    const rows = [];
    Object.keys(tMap).forEach((cid) => {
      const rec = tMap[cid];
      if (!rec || typeof rec.bestLap !== 'number' || !isFinite(rec.bestLap) || rec.bestLap <= 0) return;
      const car = ApexGP.Cars ? ApexGP.Cars.get(cid) : null;
      if (!car) return;
      if (filter !== 'all' && car.group !== filter) return;
      rows.push({
        carId: cid,
        car,
        record: rec,
        bestLap: rec.bestLap
      });
    });
    // Strictly sort by total finish time ascending
    rows.sort((a, b) => a.bestLap - b.bestLap);
    const leaderTime = rows.length > 0 ? rows[0].bestLap : null;
    return rows.map((r, idx) => ({
      rank: idx + 1,
      carId: r.carId,
      car: r.car,
      record: r.record,
      bestLap: r.bestLap,
      gapSec: leaderTime !== null ? r.bestLap - leaderTime : 0
    }));
  }

  function getCarTrackRank(trackId, carId, groupFilter) {
    const rows = getTrackLeaderboard(trackId, groupFilter || 'all');
    const idx = rows.findIndex((r) => r.carId === carId);
    return {
      rank: idx >= 0 ? idx + 1 : null,
      total: rows.length
    };
  }

  function computeTheoreticalBest(sectors) {
    if (!Array.isArray(sectors) || sectors.length < 3) return null;
    if (sectors[0] > 0 && sectors[1] > 0 && sectors[2] > 0) {
      return sectors[0] + sectors[1] + sectors[2];
    }
    return null;
  }

  function recordLapCompletion(payload) {
    if (!payload || !payload.trackId || !payload.carId || !isFinite(payload.lapTime) || payload.lapTime <= 0) {
      return null;
    }
    const { trackId, carId, lapTime } = payload;
    const carForGroup = ApexGP.Cars ? ApexGP.Cars.get(carId) : null;
    const carGroup = carForGroup ? carForGroup.group : null;
    const prevTrackBestObj = carGroup ? getTrackOverallBest(trackId, carGroup) : getTrackOverallBest(trackId);
    const prevTrackBest = prevTrackBestObj ? prevTrackBestObj.lapTime : null;

    if (!store.byTrackCar[trackId]) store.byTrackCar[trackId] = {};
    const existing = store.byTrackCar[trackId][carId] || null;
    const prevCarBest = existing ? existing.bestLap : null;
    const modded = !!payload.modded;
    const wallHits = Math.max(0, Math.round(Number(payload.wallHits) || 0));
    const carHits = Math.max(0, Math.round(Number(payload.carHits) || 0));
    const collisionHits = wallHits + carHits;
    const collisionGrade = computeCollisionGrade(collisionHits);
    const targetLaps = Math.max(1, Math.round(Number(payload.targetLaps) || 1));
    const clean = !modded && collisionHits === 0;
    const secArr = Array.isArray(payload.sectors)
      ? payload.sectors.map((v) => (typeof v === 'number' && isFinite(v) && v > 0 ? +v.toFixed(3) : null))
      : [null, null, null];
    const topSpd = Math.round(payload.topSpeedKmh || 0);
    const setupSnap = payload.setup ? deepClone(payload.setup) : null;

    const isNewCarBest = !modded && (prevCarBest === null || lapTime < prevCarBest);
    const isNewTrackBest = !modded && (prevTrackBest === null || lapTime < prevTrackBest);

    const rec = existing || {
      bestLap: lapTime,
      targetLaps,
      wallHits,
      carHits,
      collisionHits,
      collisionGrade,
      bestSectors: secArr.slice(),
      theoreticalSectors: secArr.slice(),
      topSpeedKmh: topSpd,
      clean,
      cleanBestLap: clean ? lapTime : null,
      setup: setupSnap,
      splitTable: null,
      lapsCount: 0,
      updatedAt: Date.now(),
      recent: []
    };

    rec.lapsCount = (rec.lapsCount || 0) + 1;
    rec.updatedAt = Date.now();

    // Update theoretical best sectors independently
    if (!Array.isArray(rec.theoreticalSectors) || rec.theoreticalSectors.length < 3) {
      rec.theoreticalSectors = [null, null, null];
    }
    for (let i = 0; i < 3; i++) {
      if (secArr[i] !== null && (rec.theoreticalSectors[i] === null || secArr[i] < rec.theoreticalSectors[i])) {
        rec.theoreticalSectors[i] = secArr[i];
      }
    }

    if (clean && (rec.cleanBestLap === null || lapTime < rec.cleanBestLap)) {
      rec.cleanBestLap = lapTime;
    }

    if (isNewCarBest) {
      rec.bestLap = lapTime;
      rec.targetLaps = targetLaps;
      rec.wallHits = wallHits;
      rec.carHits = carHits;
      rec.collisionHits = collisionHits;
      rec.collisionGrade = collisionGrade;
      rec.bestSectors = secArr.slice();
      rec.topSpeedKmh = topSpd;
      rec.clean = clean;
      if (setupSnap) rec.setup = setupSnap;
      if (payload.splitTable && payload.splitTable.length >= 16) {
        const arr = [];
        for (let i = 0; i < payload.splitTable.length; i++) {
          arr.push(+(payload.splitTable[i] || 0).toFixed(3));
        }
        rec.splitTable = arr;
      }
    }

    if (!Array.isArray(rec.recent)) rec.recent = [];
    rec.recent.unshift({
      lapTime: +lapTime.toFixed(3),
      targetLaps,
      wallHits,
      carHits,
      collisionHits,
      collisionGrade,
      sectors: secArr.slice(),
      topSpeedKmh: topSpd,
      clean,
      date: Date.now()
    });
    if (rec.recent.length > 5) rec.recent.length = 5;

    store.byTrackCar[trackId][carId] = rec;

    // Update car cumulative career
    const career = ensureCarCareer(carId);
    career.totalLaps += 1;
    if (topSpd > career.topSpeedKmh) career.topSpeedKmh = topSpd;
    career.lastPlayedAt = Date.now();

    // Keep track overall best synced in legacy key too (only for unmodded physics)
    if (!modded && ApexGP.AI && ApexGP.AI.saveBestLapTime) {
      ApexGP.AI.saveBestLapTime(trackId, lapTime);
    }

    // Store latest run for "이번" bar (also works for time attack laps)
    const car = ApexGP.Cars ? ApexGP.Cars.get(carId) : null;
    const grpRank = getCarTrackRank(trackId, carId, car ? car.group : 'all');
    const allRank = getCarTrackRank(trackId, carId, 'all');

    store.lastRun = {
      trackId,
      carId,
      lapTime,
      totalTime: lapTime,
      targetLaps,
      mode: payload.mode || 'time_attack',
      position: grpRank.rank || 1,
      totalCars: grpRank.total || 1,
      isNewCarBest,
      isNewTrackBest,
      clean,
      timestamp: Date.now()
    };

    saveStore();

    const newTrackBest = carGroup ? getTrackOverallBest(trackId, carGroup) : getTrackOverallBest(trackId);
    const overallTrackBest = getTrackOverallBest(trackId);
    return {
      isNewCarBest,
      isNewTrackBest,
      prevCarBest,
      prevTrackBest,
      carBest: rec.bestLap,
      carGroup,
      trackBest: newTrackBest ? newTrackBest.lapTime : lapTime,
      trackBestCarId: newTrackBest ? newTrackBest.carId : carId,
      groupBest: newTrackBest ? newTrackBest.lapTime : lapTime,
      groupBestCarId: newTrackBest ? newTrackBest.carId : carId,
      overallTrackBest: overallTrackBest ? overallTrackBest.lapTime : lapTime,
      overallTrackBestCarId: overallTrackBest ? overallTrackBest.carId : carId,
      groupRank: grpRank.rank,
      groupTotal: grpRank.total,
      overallRank: allRank.rank,
      overallTotal: allRank.total,
      clean,
      theoreticalBest: computeTheoreticalBest(rec.theoreticalSectors)
    };
  }

  function evaluateDriveGradeAndBadges(ctx) {
    const isRace = ctx.mode === 'race';
    const pos = ctx.position || 1;
    const totalCars = Math.max(1, ctx.totalCars || 1);
    const totalHits = (ctx.wallHits || 0) + (ctx.carHits || 0);
    const optDrift = ctx.optimalDriftSec || 0;
    const maxDrift = ctx.maxDriftSec || 0;
    const topSpd = ctx.topSpeedKmh || 0;
    const isNewTrackBest = !!ctx.isNewTrackBest;
    const isNewCarBest = !!ctx.isNewCarBest;
    const launchSuccess = !!ctx.launchSuccess;

    // 1) Score out of 100 for S / A / B / C Laurel Grade
    let score = 62;
    if (isRace) {
      if (pos === 1) score += 28;
      else if (pos === 2) score += 18;
      else if (pos === 3) score += 10;
      else score -= Math.min(20, (pos - 3) * 6);
    } else {
      if (isNewTrackBest) score += 26;
      else if (isNewCarBest) score += 20;
      else score += 12;
    }

    if (totalHits === 0) score += 14;
    else if (totalHits <= 2) score += 5;
    else score -= Math.min(24, (totalHits - 2) * 5);

    if (optDrift >= 2.2) score += 6;
    if (isNewCarBest) score += 8;
    if (isNewTrackBest) score += 8;

    const grade = score >= 90 ? 'S' : score >= 76 ? 'A' : score >= 60 ? 'B' : 'C';

    // 2) Up to 3 authentic motorsport title badges
    const badges = [];
    if (isNewTrackBest) {
      badges.push({ label: '트랙 레코드 브레이커', tier: 'legend' });
    } else if (isNewCarBest) {
      badges.push({ label: '차량 신기록 경신', tier: 'gold' });
    }

    if (optDrift >= 2.4 || maxDrift >= 1.8) {
      badges.push({ label: '드리프트 마스터', tier: 'gold' });
    }

    if (totalHits === 0) {
      badges.push({ label: '부드러운 드라이빙', tier: 'gold' });
    } else if (totalHits <= 1 && isRace && pos === 1) {
      badges.push({ label: '클린 우승', tier: 'gold' });
    }

    if (badges.length < 3 && topSpd >= 235) {
      badges.push({ label: '최고속 질주', tier: 'gold' });
    }
    if (badges.length < 3 && launchSuccess) {
      badges.push({ label: '퍼펙트 런치', tier: 'gold' });
    }
    if (badges.length < 3 && isRace && pos === 1 && totalCars >= 4) {
      badges.push({ label: '서킷 제패', tier: 'gold' });
    }
    if (badges.length === 0) {
      badges.push({ label: isRace && pos <= 3 ? '포디움 피니시' : '완주 성공', tier: 'silver' });
    }

    return { grade, score, badges: badges.slice(0, 3) };
  }

  function recordRaceFinish(payload) {
    if (!payload || !payload.carId || !payload.trackId) return null;
    const { trackId, carId } = payload;
    const career = ensureCarCareer(carId);
    if (payload.mode === 'race') {
      career.racesEntered += 1;
      if (payload.position === 1) career.raceWins += 1;
      if (payload.position <= 3) career.racePodiums += 1;
    }
    if ((payload.topSpeedKmh || 0) > career.topSpeedKmh) {
      career.topSpeedKmh = Math.round(payload.topSpeedKmh);
    }
    if ((payload.maxDriftSec || 0) > career.longestDriftSec) {
      career.longestDriftSec = +payload.maxDriftSec.toFixed(2);
    }
    career.lastPlayedAt = Date.now();

    const evalRes = evaluateDriveGradeAndBadges(payload);
    const carForGroup = ApexGP.Cars ? ApexGP.Cars.get(carId) : null;
    const carGroup = carForGroup ? carForGroup.group : null;
    const trackBestObj = carGroup ? getTrackOverallBest(trackId, carGroup) : getTrackOverallBest(trackId);
    const carRec = getCarTrackRecord(trackId, carId);

    const isTimeAttack = (payload.mode || 'race') === 'time_attack';
    const displayLap = isTimeAttack
      ? (payload.totalTime || payload.lastLap || payload.bestLap)
      : (payload.bestLap || payload.lastLap || payload.totalTime);
    const prevLast = store.lastRun && store.lastRun.trackId === trackId && store.lastRun.carId === carId ? store.lastRun : null;
    const savedTargetLaps = Math.max(1, Math.round(Number(payload.targetLaps) || (prevLast && Number(prevLast.targetLaps)) || 0)) || null;
    store.lastRun = {
      trackId,
      carId,
      lapTime: displayLap,
      totalTime: payload.totalTime || displayLap,
      targetLaps: savedTargetLaps,
      mode: payload.mode || 'race',
      position: payload.position || 1,
      totalCars: payload.totalCars || 1,
      grade: evalRes.grade,
      badges: evalRes.badges,
      isNewCarBest: !!payload.isNewCarBest,
      isNewTrackBest: !!payload.isNewTrackBest,
      clean: ((payload.wallHits || 0) + (payload.carHits || 0)) === 0,
      timestamp: Date.now()
    };
    saveStore();

    return {
      grade: evalRes.grade,
      badges: evalRes.badges,
      carGroup,
      trackBest: trackBestObj ? trackBestObj.lapTime : displayLap,
      trackBestCarId: trackBestObj ? trackBestObj.carId : carId,
      carBest: carRec ? carRec.bestLap : displayLap,
      isNewCarBest: !!payload.isNewCarBest,
      isNewTrackBest: !!payload.isNewTrackBest
    };
  }

  function addLiveTelemetry(carId, dt, phys) {
    if (!carId || !phys) return;
    const career = ensureCarCareer(carId);
    const speedMs = Math.hypot(phys.vLong || 0, phys.vLat || 0);
    const speedKmh = speedMs * 3.6;
    if (speedMs > 0.3 && speedMs < 160) {
      career.odometerKm = +(career.odometerKm + (speedMs * dt) / 1000).toFixed(4);
    }
    if (speedKmh > career.topSpeedKmh && speedKmh < 520) {
      career.topSpeedKmh = Math.round(speedKmh);
    }
    if (phys.isDrifting) {
      if ((phys.driftDuration || 0) > career.longestDriftSec) {
        career.longestDriftSec = +phys.driftDuration.toFixed(2);
      }
      const absSlip = Math.abs(phys.slipAngleDeg || 0);
      if (absSlip > career.maxSlipDeg && absSlip < 85) {
        career.maxSlipDeg = Math.round(absSlip);
      }
    }
    telemetryDirty = true;
  }

  function flushTelemetry() {
    if (!telemetryDirty) return;
    telemetryDirty = false;
    saveStore();
  }

  function recordPerfMetric(carId, type, value) {
    if (!carId || !type || !isFinite(value) || value <= 0) return null;
    const career = ensureCarCareer(carId);
    const prev = career.perf[type];
    const improved = prev === null || value < prev;
    if (improved) {
      career.perf[type] = type === 'brake100To0' ? +value.toFixed(1) : +value.toFixed(2);
      career.lastPlayedAt = Date.now();
      saveStore();
    }
    return {
      type,
      value: type === 'brake100To0' ? +value.toFixed(1) : +value.toFixed(2),
      prev,
      improved
    };
  }

  function getCarProfile(carId) {
    const career = deepClone(ensureCarCareer(carId));
    const tracks = (ApexGP.Tracks && ApexGP.Tracks.getCircuitTracks)
      ? ApexGP.Tracks.getCircuitTracks()
      : ((ApexGP.Tracks && ApexGP.Tracks.list) || []);
    const car = ApexGP.Cars ? ApexGP.Cars.get(carId) : null;
    let trackWins = 0;
    let groupWins = 0;
    let recordedTracks = 0;

    const trackRows = tracks.map((tr) => {
      const rec = getCarTrackRecord(tr.id, carId);
      const overall = getCarTrackRank(tr.id, carId, 'all');
      const grp = getCarTrackRank(tr.id, carId, car ? car.group : 'all');
      if (rec) {
        recordedTracks += 1;
        if (overall.rank === 1) trackWins += 1;
        if (grp.rank === 1) groupWins += 1;
      }
      return {
        track: tr,
        record: rec,
        overallRank: overall.rank,
        overallTotal: overall.total,
        groupRank: grp.rank,
        groupTotal: grp.total
      };
    });

    return {
      carId,
      car,
      career,
      trackWins,
      groupWins,
      recordedTracks,
      totalTracks: tracks.length,
      trackRows
    };
  }

  function getLastRun() {
    return store.lastRun ? deepClone(store.lastRun) : null;
  }

  function deleteCarTrackRecord(trackId, carId) {
    if (store.byTrackCar[trackId] && store.byTrackCar[trackId][carId]) {
      delete store.byTrackCar[trackId][carId];
      if (Object.keys(store.byTrackCar[trackId]).length === 0) {
        delete store.byTrackCar[trackId];
      }
      saveStore();
    }
  }

  function deleteTrackRecords(trackId) {
    if (store.byTrackCar[trackId]) {
      delete store.byTrackCar[trackId];
      saveStore();
    }
  }

  function deleteCarRecords(carId) {
    Object.keys(store.byTrackCar).forEach((tid) => {
      if (store.byTrackCar[tid] && store.byTrackCar[tid][carId]) {
        delete store.byTrackCar[tid][carId];
      }
    });
    delete store.byCar[carId];
    saveStore();
  }

  function resetAllRecords() {
    store = makeEmptyStore();
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_BEST_KEY);
      localStorage.removeItem('apex_circuit_best_splits_v1');
    } catch (e) {}
    saveStore();
  }

  function exportJSON() {
    return JSON.stringify(store, null, 2);
  }

  function importJSON(rawStr) {
    const parsed = JSON.parse(rawStr);
    if (!parsed || typeof parsed !== 'object' || (!parsed.byTrackCar && !parsed.byCar)) {
      throw new Error('유효한 APEX 기록 백업 파일이 아닙니다.');
    }
    store = {
      version: DATA_VERSION,
      byTrackCar: parsed.byTrackCar && typeof parsed.byTrackCar === 'object' ? parsed.byTrackCar : {},
      byCar: parsed.byCar && typeof parsed.byCar === 'object' ? parsed.byCar : {},
      lastRun: parsed.lastRun || null
    };
    saveStore();
    return true;
  }

  loadStore();

  ApexGP.Records = {
    STORAGE_KEY,
    computeCollisionGrade,
    load: loadStore,
    save: saveStore,
    getTrackOverallBest,
    getCarTrackRecord,
    getCarSplitTable,
    getTrackLeaderboard,
    getCarTrackRank,
    recordLapCompletion,
    recordRaceFinish,
    evaluateDriveGradeAndBadges,
    addLiveTelemetry,
    flushTelemetry,
    recordPerfMetric,
    getCarProfile,
    getLastRun,
    deleteCarTrackRecord,
    deleteTrackRecords,
    deleteCarRecords,
    resetAllRecords,
    exportJSON,
    importJSON
  };
})();
