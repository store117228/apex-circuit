// APEX CIRCUIT · 13종 차량 제원 · 실차 5~8단 기어비 · 세분화 외장 디자인 설정 (js/cars-config.js)
// engine-studio.html에서 수정한 출력·기어비·그립 및 외장 디자인(휠·스페이서·루프·틴팅·에어로·라이트·머플러·번호판)이
// localStorage('apex_circuit_live_cars_v1')를 통해 게임에 실시간 상호 반영됩니다.
(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const LIVE_CARS_KEY = 'apex_circuit_live_cars_v1';
  const GEAR_SCHEMA_VER = 2; // v23+: real-world 5~8 speed gearboxes & 5.00..2.50 final drive scale
  const SPEC_SCHEMA_VER = 3; // v26.8: Hellfire V8 Extreme class rebalance
  const DEFAULT_GEAR_RATIOS = [0, 3.35, 2.24, 1.62, 1.24, 0.98, 0.80];

  const FILE_CAR_SPECS = {};

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  const SPEC_NUMERIC_KEYS = [
    'mass', 'baseHP', 'baseTorqueNm', 'redline', 'idleRpm',
    'baseFrontGrip', 'baseRearGrip', 'baseTurnIn', 'baseAero',
    'baseDriftBias', 'baseSuspension', 'baseBrakeBalance',
    'baseFinalDrive', 'baseAeroDownforce'
  ];

  const STYLE_NUM_KEYS = [
    'bodyLen', 'bodyWidth', 'bodyHeight', 'lowerBodyHeight', 'cabinHeight', 'cabinLen', 'cabinRearLen',
    'cabinFrontAngle', 'cabinRearAngle', 'cabinTumble', 'cabinFrontCurve', 'cabinRearCurve', 'cabinRoofSlope', 'noseSlope', 'cabinBack',
    'dashToAxle', 'frontOverhang', 'hoodHeight', 'noseTaper', 'hoodCrown',
    'rearOverhang', 'trunkHeight', 'trunkSlope', 'trunkTaper',
    'fenderFrontWidth', 'fenderRearWidth',
    'wingScale', 'wingPosZ', 'wingPosY', 'wheelScale', 'wheelWidthScale', 'rideHeightDelta', 'camberDeg',
    'trackOffset', 'windowTint', 'splitterScale', 'diffuserScale',
    'diffuserWidth', 'diffuserHeight', 'diffuserDepth', 'exhaustScale',
    'exhaustLength', 'exhaustSpacing', 'exhaustPosY', 'caliperSize'
  ];

  const STYLE_STR_KEYS = [
    'wingStyle', 'exhaustLayout', 'exhaustTipStyle', 'diffuserStyle', 'plateStyle',
    'hoodStyle', 'paintFinish', 'rimColor', 'caliperColor', 'diffuserColor', 'exhaustColor',
    'wheelStyle', 'roofStyle', 'roofColor', 'sunroof', 'headlightTint', 'taillightTint', 'cabinSeats'
  ];

  const INDUCTION_LABELS = { na: '자연흡기 NA', turbo: '터보 TURBO', supercharger: '슈퍼차저 SC' };

  function inferDefaultRimColor(id) {
    if (id === 'gt3' || id === 'rx7' || id === 'wrx') return '#d4a73c';
    if (id === 'm4' || id === 'gtr' || id === 'huracan' || id === 'hellcat' || id === 'avante_n') return '#262d3a';
    return '#dbe3ee';
  }
  function inferDefaultCaliperColor(id) {
    if (id === 'gt3' || id === 'huracan' || id === 'exige') return '#eab308';
    if (id === 'wrx') return '#84cc16';
    if (id === 'gtr') return '#f97316';
    if (id === 'm4') return '#2563eb';
    return '#ef4444';
  }
  function inferDefaultFinish(id) {
    if (id === 'hellcat') return 'matte';
    if (id === 'm4') return 'satin';
    if (id === 'gt3') return 'gloss';
    return 'metallic';
  }
  function inferDefaultWheelStyle(id) {
    if (id === 'gtr' || id === 'rx7') return 'te37_6';
    if (id === 'wrx' || id === 'mx5') return 'mesh_10';
    if (id === 's2k' || id === 'exige') return 'twin_5';
    if (id === 'gt86') return 'multi_10';
    if (id === 'huracan') return 'petal_5';
    if (id === 'hellcat') return 'muscle_5';
    return 'y_split';
  }
  function inferDefaultExhaustTipStyle(id) {
    if (id === 'gtr' || id === 'rx7' || id === 'wrx' || id === 's2k') return 'titanium';
    if (id === 'm4' || id === 'gt3' || id === 'avante_n' || id === 'gt86') return 'carbon';
    if (id === 'huracan' || id === 'exige') return 'oval';
    if (id === 'hellcat' || id === 'boss_v8') return 'black';
    return 'chrome';
  }
  function inferDefaultDiffuserStyle(id) {
    if (id === 'gtr' || id === 'm4' || id === 'avante_n' || id === 'hellcat') return 'mesh_nismo';
    if (id === 'gt3' || id === 'huracan' || id === 'exige' || id === 'rx7' || id === 'wrx') return 'gt_fins';
    return 'street';
  }
  function inferDefaultCabinSeats(id) {
    if (id === 'mx5' || id === 's2k' || id === 'rx7' || id === 'exige' || id === 'gt3' || id === 'huracan') return '2';
    return '4';
  }
  function inferDefaultDiffuserColor() {
    return '#151922';
  }
  function inferDefaultExhaustColor() {
    return '#dbe3ee';
  }

  function ensureStyleDefaults(car) {
    if (!car.style || typeof car.style !== 'object') car.style = {};
    const st = car.style;
    if (st.wingScale === undefined) st.wingScale = 1.0;
    if (st.wheelScale === undefined) st.wheelScale = 1.0;
    if (st.wheelWidthScale === undefined) st.wheelWidthScale = 1.0;
    if (st.rideHeightDelta === undefined) st.rideHeightDelta = 0.0;
    if (st.camberDeg === undefined) st.camberDeg = 0.0;
    if (st.trackOffset === undefined) st.trackOffset = 0.0;
    if (st.windowTint === undefined) st.windowTint = 75;
    if (st.splitterScale === undefined) st.splitterScale = 1.0;
    if (st.diffuserScale === undefined) st.diffuserScale = 1.0;
    if (st.exhaustScale === undefined) st.exhaustScale = 1.0;
    if (st.exhaustLength === undefined) st.exhaustLength = 0.0;
    if (st.exhaustSpacing === undefined) st.exhaustSpacing = 0.0;
    if (st.exhaustPosY === undefined) st.exhaustPosY = 0.0;
    if (st.caliperSize === undefined) st.caliperSize = 1.0;
    if (st.cabinHeight === undefined) st.cabinHeight = 0.0;
    if (st.lowerBodyHeight === undefined) st.lowerBodyHeight = 0.0;
    if (st.cabinLen === undefined) st.cabinLen = 1.0;
    if (st.dashToAxle === undefined) st.dashToAxle = 0.0;
    if (st.frontOverhang === undefined) st.frontOverhang = 0.0;
    if (st.hoodHeight === undefined) st.hoodHeight = 0.0;
    if (st.noseTaper === undefined) st.noseTaper = 1.0;
    if (st.hoodCrown === undefined) st.hoodCrown = 1.0;
    if (st.wingPosZ === undefined) st.wingPosZ = 0.0;
    if (st.wingPosY === undefined) st.wingPosY = 0.0;
    if (st.diffuserWidth === undefined) st.diffuserWidth = 1.0;
    if (st.diffuserHeight === undefined) st.diffuserHeight = 1.0;
    if (st.diffuserDepth === undefined) st.diffuserDepth = 1.0;
    if (st.cabinRearLen === undefined) st.cabinRearLen = 0.0;
    if (st.cabinFrontAngle === undefined) st.cabinFrontAngle = 0.0;
    if (st.cabinRearAngle === undefined) st.cabinRearAngle = 0.0;
    if (st.cabinTumble === undefined) st.cabinTumble = 0.0;
    if (st.cabinFrontCurve === undefined) st.cabinFrontCurve = 0.0;
    if (st.cabinRearCurve === undefined) st.cabinRearCurve = 0.0;
    if (st.cabinRoofSlope === undefined) st.cabinRoofSlope = 0.0;
    if (st.fenderFrontWidth === undefined) st.fenderFrontWidth = 0.0;
    if (st.fenderRearWidth === undefined) st.fenderRearWidth = 0.0;
    if (st.rearOverhang === undefined) st.rearOverhang = 0.0;
    if (st.trunkHeight === undefined) st.trunkHeight = 0.0;
    if (st.trunkSlope === undefined) st.trunkSlope = 0.0;
    if (st.trunkTaper === undefined) st.trunkTaper = 1.0;
    if (!st.diffuserColor) st.diffuserColor = inferDefaultDiffuserColor(car.id);
    if (!st.exhaustColor) st.exhaustColor = inferDefaultExhaustColor(car.id);
    if (!st.hoodStyle) st.hoodStyle = st.blowerScoop ? 'blower' : st.hoodScoop ? 'scoop' : 'clean';
    if (!st.paintFinish) st.paintFinish = inferDefaultFinish(car.id);
    if (!st.rimColor) st.rimColor = inferDefaultRimColor(car.id);
    if (!st.caliperColor) st.caliperColor = inferDefaultCaliperColor(car.id);
    if (!st.wingStyle) st.wingStyle = 'lip';
    if (!st.exhaustLayout) st.exhaustLayout = 'twin';
    if (!st.exhaustTipStyle) st.exhaustTipStyle = inferDefaultExhaustTipStyle(car.id);
    if (!st.diffuserStyle) st.diffuserStyle = inferDefaultDiffuserStyle(car.id);
    if (!st.plateStyle) st.plateStyle = 'model';
    if (!st.wheelStyle) st.wheelStyle = inferDefaultWheelStyle(car.id);
    if (!st.roofStyle) st.roofStyle = 'auto';
    if (!st.roofColor) st.roofColor = '#141820';
    if (!st.sunroof) st.sunroof = 'none';
    if (!st.headlightTint) st.headlightTint = 'clear';
    if (!st.taillightTint) st.taillightTint = (car.id === 'rx7' || car.id === 'hellcat') ? 'smoke' : 'ruby';
    if (!st.cabinSeats) st.cabinSeats = inferDefaultCabinSeats(car.id);
    return st;
  }

  function captureDefaults() {
    if (!ApexGP.Cars || !Array.isArray(ApexGP.Cars.list)) return {};
    if (ApexGP.Cars._factoryDefaults) return ApexGP.Cars._factoryDefaults;
    const map = {};
    ApexGP.Cars.list.forEach((car) => {
      if (!Array.isArray(car.gearRatios) || car.gearRatios.length < 6 || car.gearRatios.length > 9) {
        car.gearRatios = DEFAULT_GEAR_RATIOS.slice();
      }
      car.gearCount = car.gearRatios.length - 1;
      ensureStyleDefaults(car);
      const snap = {};
      SPEC_NUMERIC_KEYS.forEach((k) => { snap[k] = car[k]; });
      snap.drivetrain = car.drivetrain;
      snap.induction = car.induction;
      snap.inductionLabel = car.inductionLabel;
      snap.transmissionLabel = car.transmissionLabel || `${car.gearCount}단`;
      snap.transmissionName = car.transmissionName || `${car.gearCount}단 변속기`;
      snap.gearCount = car.gearCount;
      snap.gearRatios = car.gearRatios.slice();
      snap.gearSchemaVer = GEAR_SCHEMA_VER;
      snap.defaultColor = car.defaultColor;
      snap.colorName = car.colorName;
      snap.style = deepClone(car.style);
      map[car.id] = snap;
    });
    ApexGP.Cars._factoryDefaults = map;
    return map;
  }

  function sanitizeGearRatios(arr, fallback) {
    const base = Array.isArray(fallback) && fallback.length >= 6 && fallback.length <= 9 ? fallback : DEFAULT_GEAR_RATIOS;
    const maxG = base.length - 1;
    if (!Array.isArray(arr) || arr.length !== base.length) return base.slice();
    const out = [0];
    for (let g = 1; g <= maxG; g++) {
      const v = Number(arr[g]);
      out.push(isFinite(v) && v > 0.35 && v < 6.8 ? +v.toFixed(2) : base[g]);
    }
    return out;
  }

  function applySpecMap(overrideMap) {
    const defaults = captureDefaults();
    if (!ApexGP.Cars || !Array.isArray(ApexGP.Cars.list)) return;
    const src = overrideMap && typeof overrideMap === 'object' ? overrideMap : {};
    ApexGP.Cars.list.forEach((car) => {
      const def = defaults[car.id];
      if (!def) return;
      const ov = src[car.id] || {};
      const hasV2Gear = Number(ov.gearSchemaVer) >= GEAR_SCHEMA_VER;
      const migrateHellcatV3 = car.id === 'hellcat' && Number(ov.specSchemaVer || 0) < SPEC_SCHEMA_VER;
      SPEC_NUMERIC_KEYS.forEach((k) => {
        if ((k === 'baseFinalDrive' && !hasV2Gear) || migrateHellcatV3) {
          car[k] = def[k];
          return;
        }
        const v = Number(ov[k]);
        car[k] = isFinite(v) && v > 0 ? v : def[k];
      });
      car.drivetrain = ov.drivetrain && ['FR', 'MR', 'RR', 'AWD', 'FF'].includes(ov.drivetrain) ? ov.drivetrain : def.drivetrain;
      if (ov.induction && ['na', 'turbo', 'supercharger'].includes(ov.induction)) {
        car.induction = ov.induction;
        car.inductionLabel = ov.induction === def.induction ? def.inductionLabel : INDUCTION_LABELS[ov.induction];
      } else {
        car.induction = def.induction;
        car.inductionLabel = def.inductionLabel;
      }
      car.transmissionLabel = def.transmissionLabel;
      car.transmissionName = def.transmissionName;
      car.gearRatios = (hasV2Gear && !migrateHellcatV3) ? sanitizeGearRatios(ov.gearRatios, def.gearRatios) : def.gearRatios.slice();
      car.gearCount = car.gearRatios.length - 1;

      car.defaultColor = typeof ov.defaultColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(ov.defaultColor) ? ov.defaultColor : def.defaultColor;
      car.colorName = typeof ov.colorName === 'string' && ov.colorName.trim() ? ov.colorName : def.colorName;

      const baseSt = deepClone(def.style);
      const ovSt = ov.style && typeof ov.style === 'object' ? ov.style : {};
      STYLE_NUM_KEYS.forEach((k) => { const rawV = ovSt[k]; if (rawV !== null && rawV !== undefined && rawV !== '' && isFinite(Number(rawV))) baseSt[k] = Number(rawV); });
      STYLE_STR_KEYS.forEach((k) => { if (typeof ovSt[k] === 'string' && ovSt[k]) baseSt[k] = ovSt[k]; });
      baseSt.blowerScoop = baseSt.hoodStyle === 'blower';
      baseSt.hoodScoop = baseSt.hoodStyle === 'scoop';
      car.style = baseSt;
    });
  }

  function mergeMaps(baseMap, liveMap) {
    const out = deepClone(baseMap || {});
    if (liveMap && typeof liveMap === 'object') {
      Object.keys(liveMap).forEach((cid) => {
        const prev = out[cid] || {};
        const next = deepClone(liveMap[cid]);
        const mergedStyle = Object.assign({}, prev.style || {}, next.style || {});
        out[cid] = Object.assign({}, prev, next);
        if (Object.keys(mergedStyle).length > 0) out[cid].style = mergedStyle;
      });
    }
    return out;
  }

  function reloadCarSpecs() {
    captureDefaults();
    let liveMap = null;
    try { const raw = localStorage.getItem(LIVE_CARS_KEY); if (raw) liveMap = JSON.parse(raw); } catch (e) {}
    const merged = mergeMaps(FILE_CAR_SPECS, liveMap);
    ApexGP.CarSpecConfig = merged;
    applySpecMap(merged);
    return merged;
  }

  function getCarDefaults(carId) {
    const defs = captureDefaults();
    return defs[carId] ? deepClone(defs[carId]) : null;
  }

  function exportAllCurrentSpecs() {
    captureDefaults();
    const out = {};
    if (!ApexGP.Cars || !Array.isArray(ApexGP.Cars.list)) return out;
    ApexGP.Cars.list.forEach((car) => {
      ensureStyleDefaults(car);
      const entry = {};
      SPEC_NUMERIC_KEYS.forEach((k) => { entry[k] = car[k]; });
      entry.drivetrain = car.drivetrain;
      entry.induction = car.induction;
      entry.gearCount = (car.gearRatios || DEFAULT_GEAR_RATIOS).length - 1;
      entry.gearRatios = (car.gearRatios || DEFAULT_GEAR_RATIOS).slice();
      entry.gearSchemaVer = GEAR_SCHEMA_VER;
      entry.specSchemaVer = SPEC_SCHEMA_VER;
      entry.defaultColor = car.defaultColor;
      entry.colorName = car.colorName;
      entry.style = deepClone(car.style);
      out[car.id] = entry;
    });
    return out;
  }

  ApexGP.LIVE_CARS_KEY = LIVE_CARS_KEY;
  ApexGP.GEAR_SCHEMA_VER = GEAR_SCHEMA_VER;
  ApexGP.DEFAULT_GEAR_RATIOS = DEFAULT_GEAR_RATIOS.slice();
  ApexGP.FileCarSpecs = deepClone(FILE_CAR_SPECS);
  ApexGP.reloadCarSpecs = reloadCarSpecs;
  ApexGP.applyCarSpecs = applySpecMap;
  ApexGP.getCarDefaults = getCarDefaults;
  ApexGP.exportAllCurrentSpecs = exportAllCurrentSpecs;

  if (ApexGP.Cars) {
    ApexGP.Cars.reloadCarSpecs = reloadCarSpecs;
    ApexGP.Cars.getDefaults = getCarDefaults;
  }

  reloadCarSpecs();
})();
