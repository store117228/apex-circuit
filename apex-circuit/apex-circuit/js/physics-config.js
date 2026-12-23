// APEX CIRCUIT · V19 드리프트 · 전체/개별 차량 물리 통합 설정 (js/physics-config.js)
// engine-studio.html에서 '모든 차량 적용(공통)' 또는 '개별 차량 적용(carOverrides)'으로 수정한 값이
// localStorage('apex_circuit_live_physics_v5')를 통해 게임에 실시간 상호 반영됩니다.
(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const LIVE_PHYSICS_KEY = 'apex_circuit_live_physics_v5';
  const SECTIONS = ['globalVehicle', 'steering', 'drift', 'drivetrain', 'suspension'];

  const DEFAULT_PHYSICS_CONFIG = {
    "globalVehicle":  {
                          "powerMult":  1,
                          "torqueMult":  1,
                          "massMult":  1,
                          "frontGripMult":  1,
                          "rearGripMult":  1,
                          "turnInMult":  1,
                          "brakeMult":  1,
                          "aeroMult":  1,
                          "driftBiasDelta":  0
                      },
    "steering":  {
                     "uniformRateLow":  8.6,
                     "uniformRateHigh":  6,
                     "unwindReturnRate":  18,
                     "maxSteerLowDeg":  16.9,
                     "maxSteerHighDeg":  3.8,
                     "driftMaxLockDeg":  29.8
                 },
    "drift":  {
                  "neutralAlignRatio":  0.84,
                  "counterExtraDeg":  4.2,
                  "counterLeadYaw":  1.15,
                  "unwindMaxYaw":  1.05,
                  "unwindRangeDeg":  34,
                  "inwardPowerGain":  3.9,
                  "neutralUnwindRate":  14,
                  "torqueVectorAuth":  0.76,
                  "oppWhipDamp":  5
              },
    "drivetrain":  {
                       "globalCornerGrip":  14.7,
                       "rwdOversteerMult":  1.04,
                       "awdFrontPullGain":  0.62,
                       "awdOversteerMult":  0.52,
                       "mrInertiaMult":  0.85,
                       "rrRearBias":  0.61,
                       "yawDampBase":  2150,
                       "driftScrubScale":  1
                   },
    "suspension":  {
                       "gravityMult":  1.62,
                       "springMult":  1,
                       "bumpLaunchMult":  1,
                       "dampMult":  1
                   },
    "tires":  {
                  "stock":  {
                                "peakGrip":  1.1,
                                "slideRetention":  0.82,
                                "slipPeakDeg":  6.6,
                                "gripTurnInMult":  1,
                                "driftGripBoost":  1,
                                "driftScrubMult":  1,
                                "driftExitAssistMult":  1
                            },
                  "track":  {
                                "peakGrip":  1.22,
                                "slideRetention":  0.75,
                                "slipPeakDeg":  5.5,
                                "gripTurnInMult":  1.06,
                                "driftGripBoost":  0.96,
                                "driftScrubMult":  1.06,
                                "driftExitAssistMult":  0.95
                            },
                  "drift":  {
                                "peakGrip":  0.99,
                                "slideRetention":  0.92,
                                "slipPeakDeg":  8.6,
                                "gripTurnInMult":  0.86,
                                "driftGripBoost":  1.07,
                                "driftScrubMult":  0.86,
                                "driftExitAssistMult":  1.03
                            },
                  "offroad":  {
                                  "peakGrip":  1.02,
                                  "slideRetention":  0.86,
                                  "slipPeakDeg":  7.6,
                                  "gripTurnInMult":  0.95,
                                  "driftGripBoost":  1.02,
                                  "driftScrubMult":  0.96,
                                  "driftExitAssistMult":  1
                              }
              },
    "carOverrides":  {

                     }
};

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  const CFG_KEY_BOUNDS = {
    powerMult: [0.2, 4.0],
    torqueMult: [0.2, 4.0],
    massMult: [0.3, 3.0],
    frontGripMult: [0.2, 3.5],
    rearGripMult: [0.2, 3.5],
    turnInMult: [0.2, 3.0],
    brakeMult: [0.2, 3.5],
    aeroMult: [0.1, 4.0],
    driftBiasDelta: [-50, 50],
    mrInertiaMult: [0.3, 2.5],
    globalCornerGrip: [0.3, 40.0],
    gravityMult: [0.3, 4.0],
    springMult: [0.2, 4.0],
    dampMult: [0.2, 4.0],
    peakGrip: [0.3, 3.0],
    slipPeakDeg: [2.0, 25.0]
  };

  function clampCfgVal(k, v) {
    const b = CFG_KEY_BOUNDS[k];
    if (!b) return v;
    return v < b[0] ? b[0] : v > b[1] ? b[1] : v;
  }

  function sanitizeCarOverride(rawOv, base) {
    if (!rawOv || typeof rawOv !== 'object') return null;
    const clean = {};
    let hasAny = false;
    SECTIONS.forEach((sec) => {
      if (rawOv[sec] && typeof rawOv[sec] === 'object') {
        const sub = {};
        Object.keys(base[sec]).forEach((k) => {
          const v = Number(rawOv[sec][k]);
          if (isFinite(v)) {
            sub[k] = clampCfgVal(k, v);
            hasAny = true;
          }
        });
        if (Object.keys(sub).length > 0) clean[sec] = sub;
      }
    });
    // Legacy flat keys compatibility (powerMult, frontGripMult, etc.)
    Object.keys(base.globalVehicle).forEach((k) => {
      if (typeof rawOv[k] === 'number' && isFinite(rawOv[k])) {
        if (!clean.globalVehicle) clean.globalVehicle = {};
        if (clean.globalVehicle[k] === undefined) {
          clean.globalVehicle[k] = clampCfgVal(k, rawOv[k]);
          hasAny = true;
        }
      }
    });
    return hasAny ? clean : null;
  }

  function mergePhysicsConfig(base, raw) {
    const out = deepClone(base);
    if (!raw || typeof raw !== 'object') return out;
    SECTIONS.forEach((sec) => {
      if (raw[sec] && typeof raw[sec] === 'object') {
        Object.keys(out[sec]).forEach((k) => {
          if (typeof raw[sec][k] === 'number' && isFinite(raw[sec][k])) {
            out[sec][k] = clampCfgVal(k, raw[sec][k]);
          }
        });
      }
    });
    if (raw.tires && typeof raw.tires === 'object') {
      Object.keys(out.tires).forEach((tid) => {
        if (raw.tires[tid] && typeof raw.tires[tid] === 'object') {
          Object.keys(out.tires[tid]).forEach((k) => {
            if (typeof raw.tires[tid][k] === 'number' && isFinite(raw.tires[tid][k])) {
              out.tires[tid][k] = clampCfgVal(k, raw.tires[tid][k]);
            }
          });
        }
      });
    }
    if (raw.carOverrides && typeof raw.carOverrides === 'object') {
      const ovMap = {};
      Object.keys(raw.carOverrides).forEach((cid) => {
        const c = sanitizeCarOverride(raw.carOverrides[cid], out);
        if (c) ovMap[cid] = c;
      });
      out.carOverrides = ovMap;
    }
    return out;
  }

  function applyTiresToCars(cfg) {
    const tireOpts = ApexGP.Cars && ApexGP.Cars.tuningOptions && ApexGP.Cars.tuningOptions.tire;
    if (!tireOpts || !cfg || !cfg.tires) return;
    Object.keys(cfg.tires).forEach((tid) => {
      if (tireOpts[tid]) {
        Object.assign(tireOpts[tid], cfg.tires[tid]);
      }
    });
  }

  let _effCache = Object.create(null);
  let _effCacheCfgRef = null;

  function invalidatePhysicsCache() {
    _effCache = Object.create(null);
    _effCacheCfgRef = null;
  }

  function getEffectivePhysicsForCar(carId, cfgOverride) {
    const cfg = cfgOverride || ApexGP.PhysicsConfig || DEFAULT_PHYSICS_CONFIG;
    const useCache = !cfgOverride && !!carId;
    if (useCache) {
      if (_effCacheCfgRef !== cfg) {
        _effCache = Object.create(null);
        _effCacheCfgRef = cfg;
      }
      if (_effCache[carId]) return _effCache[carId];
    }
    const rawOv = (carId && cfg.carOverrides && cfg.carOverrides[carId]) || null;
    const eff = {
      globalVehicle: Object.assign({}, DEFAULT_PHYSICS_CONFIG.globalVehicle, cfg.globalVehicle || {}),
      steering: Object.assign({}, DEFAULT_PHYSICS_CONFIG.steering, cfg.steering || {}),
      drift: Object.assign({}, DEFAULT_PHYSICS_CONFIG.drift, cfg.drift || {}),
      drivetrain: Object.assign({}, DEFAULT_PHYSICS_CONFIG.drivetrain, cfg.drivetrain || {}),
      suspension: Object.assign({}, DEFAULT_PHYSICS_CONFIG.suspension, cfg.suspension || {}),
      tires: cfg.tires || DEFAULT_PHYSICS_CONFIG.tires
    };
    if (rawOv) {
      SECTIONS.forEach((sec) => {
        if (rawOv[sec] && typeof rawOv[sec] === 'object') {
          Object.assign(eff[sec], rawOv[sec]);
        }
      });
      // Legacy flat key fallback
      Object.keys(DEFAULT_PHYSICS_CONFIG.globalVehicle).forEach((k) => {
        if (typeof rawOv[k] === 'number' && isFinite(rawOv[k]) && (!rawOv.globalVehicle || rawOv.globalVehicle[k] === undefined)) {
          eff.globalVehicle[k] = rawOv[k];
        }
      });
    }
    if (useCache) _effCache[carId] = eff;
    return eff;
  }

  let cloudBasePhysics = deepClone(DEFAULT_PHYSICS_CONFIG);

  function loadEffectivePhysicsConfig() {
    let merged = deepClone(cloudBasePhysics);
    try {
      const raw = localStorage.getItem(LIVE_PHYSICS_KEY);
      if (raw) {
        merged = mergePhysicsConfig(cloudBasePhysics, JSON.parse(raw));
      }
    } catch (e) {}
    ApexGP.PhysicsConfig = merged;
    invalidatePhysicsCache();
    applyTiresToCars(merged);
    return merged;
  }

  function applyCloudPhysicsConfig(cloudDiff) {
    cloudBasePhysics = cloudDiff && typeof cloudDiff === 'object'
      ? mergePhysicsConfig(DEFAULT_PHYSICS_CONFIG, cloudDiff)
      : deepClone(DEFAULT_PHYSICS_CONFIG);
    ApexGP.DefaultPhysicsConfig = deepClone(cloudBasePhysics);
    return loadEffectivePhysicsConfig();
  }

  function isPhysicsModded(carId) {
    const cfg = ApexGP.PhysicsConfig;
    const baseCfg = cloudBasePhysics || DEFAULT_PHYSICS_CONFIG;
    if (!cfg) return false;
    for (let s = 0; s < SECTIONS.length; s++) {
      const secName = SECTIONS[s];
      const curSec = cfg[secName];
      const defSec = baseCfg[secName];
      if (!curSec || !defSec) continue;
      const keys = Object.keys(defSec);
      for (let k = 0; k < keys.length; k++) {
        const key = keys[k];
        if (typeof curSec[key] === 'number' && Math.abs(curSec[key] - defSec[key]) > 1e-4) {
          return true;
        }
      }
    }
    if (cfg.tires && baseCfg.tires) {
      const tIds = Object.keys(baseCfg.tires);
      for (let ti = 0; ti < tIds.length; ti++) {
        const tid = tIds[ti];
        const curT = cfg.tires[tid];
        const defT = baseCfg.tires[tid];
        if (!curT || !defT) continue;
        const tKeys = Object.keys(defT);
        for (let k = 0; k < tKeys.length; k++) {
          const key = tKeys[k];
          if (typeof curT[key] === 'number' && Math.abs(curT[key] - defT[key]) > 1e-4) {
            return true;
          }
        }
      }
    }
    if (cfg.carOverrides && typeof cfg.carOverrides === 'object') {
      const baseOvs = baseCfg.carOverrides || {};
      const ovIds = carId ? [carId] : Object.keys(cfg.carOverrides);
      for (let i = 0; i < ovIds.length; i++) {
        const cid = ovIds[i];
        const ov = cfg.carOverrides[cid];
        const baseOv = baseOvs[cid] || {};
        if (!ov) continue;
        for (let s = 0; s < SECTIONS.length; s++) {
          const secName = SECTIONS[s];
          if (!ov[secName]) continue;
          const bSec = baseOv[secName] || {};
          const keys = Object.keys(ov[secName]);
          for (let k = 0; k < keys.length; k++) {
            const key = keys[k];
            if (typeof bSec[key] !== 'number' || Math.abs(ov[secName][key] - bSec[key]) > 1e-4) {
              return true;
            }
          }
        }
      }
    }
    return false;
  }

  ApexGP.GitPhysicsDefaults = deepClone(DEFAULT_PHYSICS_CONFIG);
  ApexGP.DefaultPhysicsConfig = deepClone(DEFAULT_PHYSICS_CONFIG);
  ApexGP.LIVE_PHYSICS_KEY = LIVE_PHYSICS_KEY;
  ApexGP.PHYSICS_SECTIONS = SECTIONS.slice();
  ApexGP.mergePhysicsConfig = mergePhysicsConfig;
  ApexGP.getEffectivePhysicsForCar = getEffectivePhysicsForCar;
  ApexGP.invalidatePhysicsCache = invalidatePhysicsCache;
  ApexGP.reloadPhysicsConfig = loadEffectivePhysicsConfig;
  ApexGP.applyCloudPhysicsConfig = applyCloudPhysicsConfig;
  ApexGP.isPhysicsModded = isPhysicsModded;

  loadEffectivePhysicsConfig();
})();
