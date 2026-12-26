#!/usr/bin/env node
/**
 * APEX CIRCUIT Phase 4 — Blueprint Schema & Domain Balance Validator
 * Zero external npm dependencies (pure Node ESM).
 *
 * CLI:
 *   node scripts/validate-blueprint.mjs --car <file> [--car <file2> ...]
 *   node scripts/validate-blueprint.mjs --track <file> [--track <file2> ...]
 *   node scripts/validate-blueprint.mjs --self-test
 *   Optional: --json (emit machine-readable JSON result)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

// Mirror of leaderboard-server/server.js REGISTRY_ID_RE
export const REGISTRY_ID_RE = /^[a-zA-Z0-9_-]{2,48}$/;
export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

// Banned arcade keys — APEX CIRCUIT enforces pure realistic physics
const BANNED_ARCADE_KEYS = [
  'nitro',
  'nitrous',
  'boostPad',
  'boostPads',
  'driftBoost',
  'arcadeBoost',
  'tireTempMinigame',
  'speedBoost',
  'slipstreamBoost',
];

// Group envelopes matching blueprint spec + realistic physics bounds
export const CAR_GROUP_ENVELOPES = Object.freeze({
  standard: {
    hpMin: 80,
    hpMax: 299.999,
    hpLabel: '< 300 HP',
    pwMin: 3.2,
    pwMax: 12.0,
    topSpeedMin: 165,
    topSpeedMax: 265,
    redlineMin: 5000,
    redlineMax: 9600,
  },
  performance: {
    hpMin: 300,
    hpMax: 500,
    hpLabel: '300-500 HP',
    pwMin: 2.0,
    pwMax: 6.5,
    topSpeedMin: 220,
    topSpeedMax: 325,
    redlineMin: 5500,
    redlineMax: 10000,
  },
  extreme: {
    hpMin: 500.001,
    hpMax: 1500,
    hpLabel: '500+ HP',
    pwMin: 1.0,
    pwMax: 4.5,
    topSpeedMin: 265,
    topSpeedMax: 440,
    redlineMin: 5500,
    redlineMax: 22000,
  },
});

const CAR_SCHEMA_PATH = path.join(REPO_ROOT, 'content/schema/car-blueprint.schema.json');
const TRACK_SCHEMA_PATH = path.join(REPO_ROOT, 'content/schema/track-blueprint.schema.json');
const SAMPLE_CAR_PATH = path.join(REPO_ROOT, 'content/examples/sample-car.blueprint.json');
const SAMPLE_TRACK_PATH = path.join(REPO_ROOT, 'content/examples/sample-track.blueprint.json');

function loadJson(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw);
}

function resolveRef(ref, rootSchema) {
  if (!ref || !ref.startsWith('#/')) return null;
  const parts = ref.slice(2).split('/');
  let cur = rootSchema;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in cur) cur = cur[part];
    else return null;
  }
  return cur;
}

function checkType(val, expectedType) {
  switch (expectedType) {
    case 'object':
      return val !== null && typeof val === 'object' && !Array.isArray(val);
    case 'array':
      return Array.isArray(val);
    case 'string':
      return typeof val === 'string';
    case 'boolean':
      return typeof val === 'boolean';
    case 'number':
      return typeof val === 'number' && Number.isFinite(val);
    case 'integer':
      return typeof val === 'number' && Number.isInteger(val);
    case 'null':
      return val === null;
    default:
      return true;
  }
}

/**
 * Compact JSON Schema Draft 2020-12 validator covering the keywords used in our schemas.
 */
function validateAgainstSchema(value, schema, rootSchema = schema, p = '$', errors = []) {
  if (!schema || typeof schema !== 'object') return errors;
  if (schema.$ref) {
    const resolved = resolveRef(schema.$ref, rootSchema);
    if (!resolved) {
      errors.push(`${p}: unresolved schema $ref "${schema.$ref}"`);
      return errors;
    }
    return validateAgainstSchema(value, resolved, rootSchema, p, errors);
  }

  if (schema.const !== undefined && value !== schema.const) {
    errors.push(`${p}: must equal ${JSON.stringify(schema.const)}, got ${JSON.stringify(value)}`);
    return errors;
  }

  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) {
    errors.push(`${p}: must be one of [${schema.enum.join(', ')}], got ${JSON.stringify(value)}`);
    return errors;
  }

  if (schema.type) {
    if (!checkType(value, schema.type)) {
      errors.push(`${p}: expected ${schema.type}, got ${value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value}`);
      return errors;
    }
  }

  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      errors.push(`${p}: length ${value.length} < minLength ${schema.minLength}`);
    }
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      errors.push(`${p}: length ${value.length} > maxLength ${schema.maxLength}`);
    }
    if (schema.pattern) {
      const re = new RegExp(schema.pattern);
      if (!re.test(value)) {
        errors.push(`${p}: value ${JSON.stringify(value)} does not match pattern ${schema.pattern}`);
      }
    }
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    if (schema.minimum !== undefined && value < schema.minimum) {
      errors.push(`${p}: value ${value} < minimum ${schema.minimum}`);
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      errors.push(`${p}: value ${value} > maximum ${schema.maximum}`);
    }
    if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) {
      errors.push(`${p}: value ${value} <= exclusiveMinimum ${schema.exclusiveMinimum}`);
    }
    if (schema.exclusiveMaximum !== undefined && value >= schema.exclusiveMaximum) {
      errors.push(`${p}: value ${value} >= exclusiveMaximum ${schema.exclusiveMaximum}`);
    }
  }

  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push(`${p}: array length ${value.length} < minItems ${schema.minItems}`);
    }
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      errors.push(`${p}: array length ${value.length} > maxItems ${schema.maxItems}`);
    }
    let prefixLen = 0;
    if (Array.isArray(schema.prefixItems)) {
      prefixLen = schema.prefixItems.length;
      for (let i = 0; i < Math.min(prefixLen, value.length); i++) {
        validateAgainstSchema(value[i], schema.prefixItems[i], rootSchema, `${p}[${i}]`, errors);
      }
    }
    if (schema.items === false && value.length > prefixLen) {
      errors.push(`${p}: unexpected extra tuple item(s) beyond length ${prefixLen}`);
    } else if (schema.items && typeof schema.items === 'object') {
      for (let i = prefixLen; i < value.length; i++) {
        validateAgainstSchema(value[i], schema.items, rootSchema, `${p}[${i}]`, errors);
      }
    }
  }

  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    if (Array.isArray(schema.required)) {
      for (const req of schema.required) {
        if (!Object.prototype.hasOwnProperty.call(value, req)) {
          errors.push(`${p}: missing required property "${req}"`);
        }
      }
    }
    const props = schema.properties || {};
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!Object.prototype.hasOwnProperty.call(props, key)) {
          errors.push(`${p}: unknown/disallowed property "${key}"`);
        }
      }
    }
    for (const [key, subSchema] of Object.entries(props)) {
      if (Object.prototype.hasOwnProperty.call(value, key)) {
        validateAgainstSchema(value[key], subSchema, rootSchema, `${p}.${key}`, errors);
      }
    }
  }

  if (Array.isArray(schema.allOf)) {
    for (const sub of schema.allOf) {
      validateAgainstSchema(value, sub, rootSchema, p, errors);
    }
  }

  if (schema.if) {
    const condErrors = [];
    validateAgainstSchema(value, schema.if, rootSchema, p, condErrors);
    if (condErrors.length === 0 && schema.then) {
      validateAgainstSchema(value, schema.then, rootSchema, p, errors);
    } else if (condErrors.length > 0 && schema.else) {
      validateAgainstSchema(value, schema.else, rootSchema, p, errors);
    }
  }

  return errors;
}

function scanBannedKeys(obj, p = '$', errors = []) {
  if (!obj || typeof obj !== 'object') return errors;
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => scanBannedKeys(v, `${p}[${i}]`, errors));
    return errors;
  }
  for (const [k, v] of Object.entries(obj)) {
    if (BANNED_ARCADE_KEYS.includes(k)) {
      errors.push(`${p}.${k}: arcade mechanic key "${k}" is forbidden (realistic physics only)`);
    }
    if (v && typeof v === 'object') scanBannedKeys(v, `${p}.${k}`, errors);
  }
  return errors;
}

// 1:1 Straight-line simulator matching js/cars.js computeCarStats()
function simulateStraightLine(car) {
  const dt = 1 / 60;
  const wheelR = 0.335;
  const gAcc = 9.81;
  const gr = car.gearRatios;
  const maxGear = gr.length - 1;
  const effMassKg = Math.max(650, car.mass);
  const effFD = Math.max(4, Math.min(98, Number(car.baseFinalDrive ?? 50)));
  const fdRatio = 5.0 + (2.5 - 5.0) * (effFD / 100);
  const aeroNorm = Math.max(0.1, Math.min(0.95, (car.baseAeroDownforce ?? 50) / 100));
  const isAWD = car.drivetrain === 'AWD';
  const isFF = car.drivetrain === 'FF';
  const isMR = car.drivetrain === 'MR';
  const isRR = car.drivetrain === 'RR';
  const isRWD = !isAWD && !isFF;
  const baseTractionG = isAWD ? 1.24 : isRR ? 1.07 : isMR ? 0.99 : isRWD ? (car.concept === 'straight' ? 1.03 : 0.91) : 0.88;
  const drivenGrip = isAWD
    ? (car.baseFrontGrip + car.baseRearGrip) * 0.5
    : isFF
      ? car.baseFrontGrip
      : car.baseRearGrip;
  const aeroAreaDrag = 0.31 + aeroNorm * 0.085;
  const hpDerTq = (car.baseHP * 7127) / (car.redline * 0.82);
  const specTq = car.baseTorqueNm || hpDerTq;
  const thrRate = car.induction === 'electric' ? 40 : car.induction === 'na' ? 22 : car.induction === 'supercharger' ? 20 : 14;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, f) => a + (b - a) * f;
  const wheelRpm = (gIdx, v) => Math.abs(((v / wheelR) * gr[gIdx] * fdRatio * 60) / (2 * Math.PI));
  const minEngRpm = (gIdx) => (gIdx <= 1 ? 0 : Math.max(car.idleRpm * 1.35, 1350 + (gIdx - 2) * 140));

  let vLong = 0;
  let gear = 1;
  let pendingGear = 1;
  let shiftTimer = 0;
  let shiftSwapped = true;
  let autoCd = 0;
  let throttle = 0;
  let rpm = car.idleRpm;
  let boostPsi = 0;
  let clutch = 0;
  let tElapsed = 0;
  let t100 = null;
  let maxKmh = 0;
  let prevKmh = 0;

  for (let step = 0; step < 2100; step++) {
    const prevT = tElapsed;
    tElapsed += dt;
    if (autoCd > 0) autoCd = Math.max(0, autoCd - dt);
    throttle = lerp(throttle, 1.0, clamp(dt * thrRate, 0, 1));

    if (shiftTimer > 0) {
      shiftTimer = Math.max(0, shiftTimer - dt);
      const prog = 1 - shiftTimer / 0.11;
      if (prog >= 0.45 && !shiftSwapped) {
        gear = pendingGear;
        shiftSwapped = true;
      }
      const tgtR = wheelRpm(pendingGear, vLong);
      if (prog < 0.45) {
        clutch = lerp(clutch, 0.06, clamp(dt * 38, 0, 1));
        rpm = lerp(rpm, clamp(tgtR, car.idleRpm, car.redline), clamp(dt * 14, 0, 1));
      } else {
        clutch = lerp(clutch, clamp((prog - 0.45) / 0.55, 0.08, 1), clamp(dt * 34, 0, 1));
        rpm = lerp(rpm, clamp(tgtR, car.idleRpm, car.redline), clamp(dt * 24, 0, 1));
      }
    } else {
      const wRpm = wheelRpm(gear, vLong);
      const cTgt = car.induction === 'electric' ? 1.0 : (gear === 1 && vLong < 4.5 ? clamp(0.68 + (vLong / 4.5) * 0.32, 0.68, 1) : 1.0);
      clutch = lerp(clutch, cTgt, clamp(dt * 18, 0, 1));
      const freeR = car.idleRpm + throttle * (car.redline - car.idleRpm) * 0.85;
      rpm = lerp(rpm, clamp(lerp(freeR, Math.max(car.idleRpm, wRpm), clutch), car.idleRpm, car.redline * 1.01), clamp(dt * 24, 0, 1));
    }

    const rpmNorm = clamp((rpm - car.idleRpm) / Math.max(car.redline - car.idleRpm, 1), 0, 1);
    if (car.induction === 'turbo') {
      const tB = throttle * clamp((rpmNorm - 0.16) / 0.62, 0, 1) * 1.38;
      boostPsi = lerp(boostPsi, tB, clamp(dt * (tB > boostPsi ? 4.0 : 7.5), 0, 1));
    } else if (car.induction === 'supercharger') {
      boostPsi = lerp(boostPsi, throttle * (0.35 + 0.65 * rpmNorm) * 1.05, clamp(dt * 14.0, 0, 1));
    }

    const isTallOD = gear < maxGear && gr[gear + 1] < 0.76;
    const upThresh = car.redline * (isTallOD ? 0.965 : 0.93);
    if (shiftTimer <= 0 && autoCd <= 0 && gear < maxGear && rpm >= upThresh) {
      if (wheelRpm(gear + 1, vLong) >= minEngRpm(gear + 1) * 1.15) {
        pendingGear = gear + 1;
        shiftTimer = 0.11;
        shiftSwapped = false;
        autoCd = 0.28;
      }
    }

    let tShape;
    if (car.induction === 'electric') {
      // Instant peak torque 0-150 km/h, steep back-EMF power fade 150-max
      tShape = rpmNorm < 0.56
        ? 1.0
        : rpmNorm < 0.75
          ? lerp(1.0, 0.36, (rpmNorm - 0.56) / 0.19)
          : lerp(0.36, 0.24, clamp((rpmNorm - 0.75) / 0.25, 0, 1));
    } else if (car.induction === 'na') tShape = 0.78 + 0.24 * Math.pow(rpmNorm, 0.68);
    else if (car.induction === 'supercharger') tShape = 0.9 + 0.16 * Math.sin(clamp(rpmNorm * 1.05, 0, 1) * Math.PI * 0.78);
    else tShape = (0.74 + 0.24 * Math.sin(clamp(rpmNorm * 1.12, 0, 1) * Math.PI * 0.85)) * (0.94 + boostPsi * 0.11);

    const peakTq = car.induction === 'electric'
      ? specTq
      : lerp(specTq, hpDerTq, clamp((rpmNorm - 0.35) / 0.55, 0, 1));
    const isDiseng = shiftTimer > 0 && !shiftSwapped;
    const driveTq = isDiseng ? 0 : throttle * peakTq * tShape * gr[gear] * fdRatio * 0.92 * (0.18 + 0.82 * clutch);

    const curWRpm = wheelRpm(gear, vLong);
    const isOverRed = shiftTimer <= 0 && (curWRpm >= car.redline * 0.985 || rpm >= car.redline * 0.988);
    let fDrive = isOverRed ? 0 : driveTq / wheelR;
    const downN = 0.5 * 1.225 * (0.45 + aeroNorm * 1.35) * (car.baseAero || 1.0) * vLong * vLong;
    const preAero = (downN / (effMassKg * gAcc)) * 0.45;
    if (fDrive > 0) {
      const cap = effMassKg * gAcc * baseTractionG * drivenGrip * (1 + preAero * 0.45);
      if (fDrive > cap * 0.86) {
        const ex = (fDrive - cap * 0.86) / Math.max(cap * 0.14, 1);
        fDrive = cap * (0.86 + 0.14 * (1 - Math.exp(-ex)));
      }
    }
    const fAero = -0.5 * 1.225 * aeroAreaDrag * 2.15 * vLong * Math.abs(vLong);
    const fRoll = vLong > 0.15 ? -(0.024 * effMassKg * gAcc + vLong * 0.014 * effMassKg * 0.9) : 0;
    vLong = Math.max(0, vLong + ((fDrive + fAero + fRoll) / effMassKg) * dt);
    const kmh = vLong * 3.6;
    if (kmh > maxKmh) maxKmh = kmh;
    if (t100 === null && kmh >= 100) {
      const f = kmh > prevKmh ? clamp((100 - prevKmh) / (kmh - prevKmh), 0, 1) : 1;
      t100 = +(prevT + dt * f).toFixed(2);
    }
    prevKmh = kmh;
  }

  return {
    topSpeedKmh: Math.round(maxKmh),
    zeroToHundred: t100 !== null ? t100 : null,
    pwRatio: +(effMassKg / Math.max(1, car.baseHP)).toFixed(2),
    finalDriveRatio: +fdRatio.toFixed(2),
  };
}

export function validateCarBlueprint(car, schema = loadJson(CAR_SCHEMA_PATH)) {
  const errors = [];
  const warnings = [];

  scanBannedKeys(car, '$', errors);
  validateAgainstSchema(car, schema, schema, '$', errors);

  if (!car || typeof car !== 'object') {
    return { ok: false, errors, warnings, metrics: null };
  }

  // Explicitly verify REGISTRY_ID_RE compatibility
  if (typeof car.id === 'string' && !REGISTRY_ID_RE.test(car.id)) {
    errors.push(`$.id: "${car.id}" violates server.js REGISTRY_ID_RE (${REGISTRY_ID_RE})`);
  }

  // Gearbox consistency
  if (Array.isArray(car.gearRatios)) {
    if (car.gearCount !== undefined && car.gearRatios.length !== car.gearCount + 1) {
      errors.push(`$.gearRatios: expected length gearCount + 1 (${car.gearCount + 1}), got ${car.gearRatios.length}`);
    }
    for (let g = 2; g < car.gearRatios.length; g++) {
      if (typeof car.gearRatios[g] === 'number' && typeof car.gearRatios[g - 1] === 'number') {
        if (car.gearRatios[g] >= car.gearRatios[g - 1]) {
          errors.push(`$.gearRatios[${g}]: gear ratios must be strictly descending (${car.gearRatios[g]} >= ${car.gearRatios[g - 1]})`);
        }
      }
    }
  }

  // Idle vs redline
  if (typeof car.idleRpm === 'number' && typeof car.redline === 'number') {
    if (car.idleRpm >= car.redline * 0.45) {
      errors.push(`$.idleRpm: ${car.idleRpm} RPM is unrealistically close to redline ${car.redline} RPM`);
    }
  }

  // Domain balance envelopes per group
  let metrics = null;
  const env = CAR_GROUP_ENVELOPES[car.group];
  if (env && typeof car.baseHP === 'number' && typeof car.mass === 'number' && car.baseHP > 0) {
    if (car.baseHP < env.hpMin || car.baseHP > env.hpMax) {
      errors.push(`$.baseHP: ${car.baseHP} HP outside "${car.group}" envelope (${env.hpLabel})`);
    }
    if (typeof car.redline === 'number' && (car.redline < env.redlineMin || car.redline > env.redlineMax)) {
      errors.push(`$.redline: ${car.redline} RPM outside "${car.group}" envelope (${env.redlineMin}-${env.redlineMax})`);
    }
    const pw = car.mass / car.baseHP;
    if (pw < env.pwMin || pw > env.pwMax) {
      errors.push(`$.mass/baseHP: power-to-weight ${pw.toFixed(2)} kg/HP outside "${car.group}" envelope (${env.pwMin}-${env.pwMax})`);
    }
    // Check implied HP vs torque sanity: HP <= torque * redline / 7127 * 1.45
    if (typeof car.baseTorqueNm === 'number' && typeof car.redline === 'number') {
      const maxFeasibleHP = (car.baseTorqueNm * car.redline) / 7127 * 1.35;
      if (car.baseHP > maxFeasibleHP) {
        warnings.push(`$.baseHP/baseTorqueNm: ${car.baseHP} HP is unusually high for ${car.baseTorqueNm} Nm @ ${car.redline} RPM`);
      }
      if (car.baseTorqueNm > car.baseHP * 2.4) {
        errors.push(`$.baseTorqueNm: ${car.baseTorqueNm} Nm is unrealistically high relative to ${car.baseHP} HP`);
      }
    }

    const canSim =
      Array.isArray(car.gearRatios) &&
      car.gearRatios.length >= 2 &&
      car.gearRatios.slice(1).every((g) => typeof g === 'number' && g > 0) &&
      ['FF', 'FR', 'MR', 'RR', 'AWD'].includes(car.drivetrain) &&
      ['na', 'turbo', 'supercharger', 'electric'].includes(car.induction) &&
      typeof car.redline === 'number' &&
      typeof car.idleRpm === 'number' &&
      typeof car.baseFrontGrip === 'number' &&
      typeof car.baseRearGrip === 'number';

    if (canSim) {
      metrics = simulateStraightLine(car);
      const effTopSpeedMin = car.induction === 'electric' && car.group === 'extreme'
        ? Math.min(env.topSpeedMin, 245)
        : env.topSpeedMin;
      if (metrics.topSpeedKmh < effTopSpeedMin || metrics.topSpeedKmh > env.topSpeedMax) {
        errors.push(
          `$.topSpeedKmh(sim): simulated ${metrics.topSpeedKmh} km/h outside "${car.group}" envelope (${effTopSpeedMin}-${env.topSpeedMax} km/h)`
        );
      }
      if (metrics.zeroToHundred === null || metrics.zeroToHundred > 14.0) {
        errors.push(`$.zeroToHundred(sim): simulated 0-100 km/h (${metrics.zeroToHundred}) is unrealistically slow`);
      }
    }
  }

  // Audio sanity
  if (car.audio && car.style && car.style.hoodStyle === 'blower' && car.induction === 'na') {
    warnings.push('$.style.hoodStyle: "blower" hood set on naturally aspirated ("na") car');
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    metrics,
  };
}

// --- Centripetal Catmull-Rom spline sampling (matching THREE.CatmullRomCurve3(..., 'centripetal', 0.5)) ---
function sampleCatmullRomSegment(p0, p1, p2, p3, numSteps) {
  const distPow = (a, b) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    return Math.pow(Math.max(d, 1e-4), 0.5);
  };
  const t0 = 0;
  const t1 = t0 + distPow(p0, p1);
  const t2 = t1 + distPow(p1, p2);
  const t3 = t2 + distPow(p2, p3);
  const lerpPt = (a, b, ta, tb, t) => {
    const w = (t - ta) / Math.max(tb - ta, 1e-6);
    return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
  };
  const pts = [];
  for (let i = 0; i < numSteps; i++) {
    const t = t1 + ((t2 - t1) * i) / numSteps;
    const A1 = lerpPt(p0, p1, t0, t1, t);
    const A2 = lerpPt(p1, p2, t1, t2, t);
    const A3 = lerpPt(p2, p3, t2, t3, t);
    const B1 = lerpPt(A1, A2, t0, t2, t);
    const B2 = lerpPt(A2, A3, t1, t3, t);
    pts.push(lerpPt(B1, B2, t1, t2, t));
  }
  return pts;
}

export function sampleTrackSpline(controlPoints, isClosed, targetSamples = 320) {
  const m = controlPoints.length;
  const segCount = isClosed ? m : m - 1;
  const stepsPerSeg = Math.max(4, Math.ceil(targetSamples / Math.max(1, segCount)));
  const getPt = (idx) => {
    if (isClosed) return controlPoints[((idx % m) + m) % m];
    return controlPoints[Math.max(0, Math.min(m - 1, idx))];
  };
  const pts = [];
  for (let i = 0; i < segCount; i++) {
    const seg = sampleCatmullRomSegment(getPt(i - 1), getPt(i), getPt(i + 1), getPt(i + 2), stepsPerSeg);
    pts.push(...seg);
  }
  if (!isClosed) pts.push([...controlPoints[m - 1]]);

  // Compute total length and cumulative lengths
  let totalLength = 0;
  for (let i = 1; i < pts.length; i++) {
    totalLength += Math.hypot(
      pts[i][0] - pts[i - 1][0],
      pts[i][1] - pts[i - 1][1],
      pts[i][2] - pts[i - 1][2]
    );
  }
  if (isClosed && pts.length > 2) {
    totalLength += Math.hypot(
      pts[0][0] - pts[pts.length - 1][0],
      pts[0][1] - pts[pts.length - 1][1],
      pts[0][2] - pts[pts.length - 1][2]
    );
  }
  return { pts, totalLength };
}

function segmentsIntersect2D(a1, a2, b1, b2) {
  const cross = (o, p, q) => (p[0] - o[0]) * (q[2] - o[2]) - (p[2] - o[2]) * (q[0] - o[0]);
  const onSeg = (p, q, r) =>
    r[0] >= Math.min(p[0], q[0]) - 1e-6 &&
    r[0] <= Math.max(p[0], q[0]) + 1e-6 &&
    r[2] >= Math.min(p[2], q[2]) - 1e-6 &&
    r[2] <= Math.max(p[2], q[2]) + 1e-6;
  const d1 = cross(a1, a2, b1);
  const d2 = cross(a1, a2, b2);
  const d3 = cross(b1, b2, a1);
  const d4 = cross(b1, b2, a2);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }
  if (Math.abs(d1) < 1e-6 && onSeg(a1, a2, b1)) return true;
  if (Math.abs(d2) < 1e-6 && onSeg(a1, a2, b2)) return true;
  if (Math.abs(d3) < 1e-6 && onSeg(b1, b2, a1)) return true;
  if (Math.abs(d4) < 1e-6 && onSeg(b1, b2, a2)) return true;
  return false;
}

export function validateTrackBlueprint(track, schema = loadJson(TRACK_SCHEMA_PATH)) {
  const errors = [];
  const warnings = [];

  scanBannedKeys(track, '$', errors);
  validateAgainstSchema(track, schema, schema, '$', errors);

  if (!track || typeof track !== 'object') {
    return { ok: false, errors, warnings, metrics: null };
  }

  if (typeof track.id === 'string' && !REGISTRY_ID_RE.test(track.id)) {
    errors.push(`$.id: "${track.id}" violates server.js REGISTRY_ID_RE (${REGISTRY_ID_RE})`);
  }

  // Wall offset vs road width
  if (typeof track.width === 'number' && typeof track.wallOffset === 'number' && !track.isOpenArena) {
    if (track.wallOffset <= track.width * 0.5 + 0.5) {
      errors.push(`$.wallOffset: ${track.wallOffset}m must exceed half road width + 0.5m (${(track.width * 0.5 + 0.5).toFixed(2)}m)`);
    }
  }

  // Bridge range ordering
  if (Array.isArray(track.bridgeRange) && track.bridgeRange.length === 2) {
    if (track.bridgeRange[0] >= track.bridgeRange[1]) {
      errors.push(`$.bridgeRange: start (${track.bridgeRange[0]}) must be < end (${track.bridgeRange[1]})`);
    }
  }

  // Spline geometry checks
  let metrics = null;
  if (Array.isArray(track.controlPoints) && track.controlPoints.length >= 3) {
    const cps = track.controlPoints;
    const isClosed = track.isClosed !== false;
    let finiteOk = true;
    for (let i = 0; i < cps.length; i++) {
      const p = cps[i];
      if (!Array.isArray(p) || p.length !== 3 || !p.every((v) => typeof v === 'number' && Number.isFinite(v))) {
        errors.push(`$.controlPoints[${i}]: must be finite [x, y, z] tuple`);
        finiteOk = false;
      }
    }

    if (finiteOk) {
      // Minimum segment spacing between consecutive control points
      const segCount = isClosed ? cps.length : cps.length - 1;
      let minSegLen = Infinity;
      let maxGradePct = 0;
      for (let i = 0; i < segCount; i++) {
        const a = cps[i];
        const b = cps[(i + 1) % cps.length];
        const horiz = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const segLen = Math.hypot(horiz, b[1] - a[1]);
        if (segLen < minSegLen) minSegLen = segLen;
        if (segLen < 8.0) {
          errors.push(`$.controlPoints[${i}->${(i + 1) % cps.length}]: segment spacing ${segLen.toFixed(2)}m < minimum 8.0m`);
        }
        if (horiz > 1.0) {
          const grade = (Math.abs(b[1] - a[1]) / horiz) * 100;
          if (grade > maxGradePct) maxGradePct = grade;
        }
      }
      if (maxGradePct > 28) {
        errors.push(`$.controlPoints: steep grade ${maxGradePct.toFixed(1)}% exceeds realistic 28% limit`);
      } else if (maxGradePct > 18) {
        warnings.push(`$.controlPoints: steep touge grade ${maxGradePct.toFixed(1)}%`);
      }

      // Control polygon self-intersection check (XZ plane)
      for (let i = 0; i < segCount; i++) {
        const a1 = cps[i];
        const a2 = cps[(i + 1) % cps.length];
        for (let j = i + 2; j < segCount; j++) {
          if (isClosed && i === 0 && j === segCount - 1) continue;
          const b1 = cps[j];
          const b2 = cps[(j + 1) % cps.length];
          if (segmentsIntersect2D(a1, a2, b1, b2)) {
            errors.push(`$.controlPoints: self-intersection detected between segment ${i}->${(i + 1) % cps.length} and ${j}->${(j + 1) % cps.length}`);
          }
        }
      }

      // Sampled spline checks (length, self-intersection, curvature vs road width)
      const { pts, totalLength } = sampleTrackSpline(cps, isClosed, Math.min(480, Math.max(180, cps.length * 24)));
      const sSegCount = isClosed ? pts.length : pts.length - 1;
      const skipAdj = Math.max(4, Math.floor(sSegCount * 0.04));
      let splineCrossed = false;
      for (let i = 0; i < sSegCount && !splineCrossed; i++) {
        const a1 = pts[i];
        const a2 = pts[(i + 1) % pts.length];
        for (let j = i + skipAdj; j < sSegCount; j++) {
          if (isClosed && j >= i + sSegCount - skipAdj) continue;
          const b1 = pts[j];
          const b2 = pts[(j + 1) % pts.length];
          // Allow vertical bridge overpass (>6m vertical clearance)
          const avgYA = (a1[1] + a2[1]) * 0.5;
          const avgYB = (b1[1] + b2[1]) * 0.5;
          if (Math.abs(avgYA - avgYB) > 6.0) continue;
          if (segmentsIntersect2D(a1, a2, b1, b2)) {
            errors.push(`$.controlPoints(spline): sampled spline self-intersects at fraction ${(i / sSegCount).toFixed(2)} and ${(j / sSegCount).toFixed(2)} (with <6m vertical clearance)`);
            splineCrossed = true;
            break;
          }
        }
      }

      // Minimum radius of curvature vs width sanity
      let minRadiusM = Infinity;
      for (let i = 1; i < pts.length - 1; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const c = pts[i + 1];
        const abx = b[0] - a[0];
        const abz = b[2] - a[2];
        const bcx = c[0] - b[0];
        const bcz = c[2] - b[2];
        const len1 = Math.hypot(abx, abz);
        const len2 = Math.hypot(bcx, bcz);
        if (len1 < 0.5 || len2 < 0.5) continue;
        const cross = Math.abs(abx * bcz - abz * bcx);
        const denom = len1 * len2 * Math.hypot(c[0] - a[0], c[2] - a[2]);
        if (denom > 1e-3 && cross > 1e-4) {
          const r = denom / (2 * cross);
          if (r < minRadiusM) minRadiusM = r;
        }
      }

      if (typeof track.width === 'number' && minRadiusM < track.width * 0.55) {
        errors.push(`$.controlPoints(curvature): min turn radius ${minRadiusM.toFixed(1)}m < 0.55 * road width (${(track.width * 0.55).toFixed(1)}m) — causes pinching geometry`);
      } else if (typeof track.width === 'number' && minRadiusM < track.width * 0.9) {
        warnings.push(`$.controlPoints(curvature): tight turn radius ${minRadiusM.toFixed(1)}m relative to width ${track.width}m`);
      }

      const minY = Math.min(...pts.map((p) => p[1]));
      const maxY = Math.max(...pts.map((p) => p[1]));
      const elevSpan = maxY - minY;
      const laps = typeof track.defaultLaps === 'number' ? track.defaultLaps : 1;
      const totalRaceDistM = totalLength * laps;
      const recommendedMinSec = Math.max(5, Math.min(3600, Math.round(totalRaceDistM / 95)));

      // Anti-cheat minSec sanity check for competitive tracks
      if (track.category !== 'practice' && typeof track.minSec === 'number') {
        const impliedAvgMs = totalRaceDistM / Math.max(track.minSec, 0.1);
        if (impliedAvgMs > 110) {
          errors.push(
            `$.minSec: ${track.minSec}s implies ${impliedAvgMs.toFixed(1)} m/s (${(impliedAvgMs * 3.6).toFixed(0)} km/h) average speed over ${Math.round(totalRaceDistM)}m — unsafe anti-cheat floor (recommended >= ${recommendedMinSec}s)`
          );
        } else if (track.maxCruise && impliedAvgMs > track.maxCruise * 1.05) {
          warnings.push(
            `$.minSec: ${track.minSec}s implies ${(impliedAvgMs * 3.6).toFixed(0)} km/h average, close to maxCruise ${(track.maxCruise * 3.6).toFixed(0)} km/h`
          );
        }
        if (track.minSec > totalRaceDistM / 12 && totalRaceDistM > 500) {
          warnings.push(`$.minSec: ${track.minSec}s is unusually strict (<43 km/h avg over ${Math.round(totalRaceDistM)}m)`);
        }
      }

      metrics = {
        lapLengthM: Math.round(totalLength),
        totalRaceDistM: Math.round(totalRaceDistM),
        elevationSpanM: Math.round(elevSpan * 10) / 10,
        maxGradePct: Math.round(maxGradePct * 10) / 10,
        minSegLenM: Math.round(minSegLen * 10) / 10,
        minTurnRadiusM: Number.isFinite(minRadiusM) ? Math.round(minRadiusM * 10) / 10 : null,
        recommendedMinSec,
      };
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    metrics,
  };
}

function runSelfTest() {
  const carSchema = loadJson(CAR_SCHEMA_PATH);
  const trackSchema = loadJson(TRACK_SCHEMA_PATH);
  const sampleCar = loadJson(SAMPLE_CAR_PATH);
  const sampleTrack = loadJson(SAMPLE_TRACK_PATH);

  const cases = [];

  // Positive cases
  const goodCar = validateCarBlueprint(sampleCar, carSchema);
  cases.push({ name: 'sample-car.blueprint.json (expected PASS)', expectOk: true, res: goodCar });

  const goodTrack = validateTrackBlueprint(sampleTrack, trackSchema);
  cases.push({ name: 'sample-track.blueprint.json (expected PASS)', expectOk: true, res: goodTrack });

  // Negative car cases
  const badCarGroupHP = structuredClone(sampleCar);
  badCarGroupHP.group = 'standard';
  badCarGroupHP.baseHP = 420;
  cases.push({
    name: 'broken-car: standard group with 420 HP (expected FAIL)',
    expectOk: false,
    expectSub: 'baseHP',
    res: validateCarBlueprint(badCarGroupHP, carSchema),
  });

  const badCarId = structuredClone(sampleCar);
  badCarId.id = 'bad id with spaces!';
  cases.push({
    name: 'broken-car: invalid REGISTRY_ID_RE id (expected FAIL)',
    expectOk: false,
    expectSub: 'REGISTRY_ID_RE',
    res: validateCarBlueprint(badCarId, carSchema),
  });

  const badCarArcade = structuredClone(sampleCar);
  badCarArcade.nitro = true;
  cases.push({
    name: 'broken-car: banned arcade boost key "nitro" (expected FAIL)',
    expectOk: false,
    expectSub: 'arcade mechanic',
    res: validateCarBlueprint(badCarArcade, carSchema),
  });

  const badCarGears = structuredClone(sampleCar);
  badCarGears.gearRatios = [0, 3.5, 2.2, 2.6, 1.2, 0.9, 0.72];
  cases.push({
    name: 'broken-car: non-descending gearRatios (expected FAIL)',
    expectOk: false,
    expectSub: 'strictly descending',
    res: validateCarBlueprint(badCarGears, carSchema),
  });

  // Negative track cases
  const badTrackCross = structuredClone(sampleTrack);
  badTrackCross.controlPoints = [
    [0, 0, 0],
    [200, 0, 0],
    [200, 0, 200],
    [0, 0, 200],
    [150, 0, -50],
    [150, 0, 250],
    [-100, 0, 250],
    [-100, 0, 50],
  ];
  cases.push({
    name: 'broken-track: self-intersecting controlPoints (expected FAIL)',
    expectOk: false,
    expectSub: 'self-intersection',
    res: validateTrackBlueprint(badTrackCross, trackSchema),
  });

  const badTrackMinSec = structuredClone(sampleTrack);
  badTrackMinSec.minSec = 10;
  cases.push({
    name: 'broken-track: unsafe anti-cheat minSec (expected FAIL)',
    expectOk: false,
    expectSub: 'minSec',
    res: validateTrackBlueprint(badTrackMinSec, trackSchema),
  });

  const badTrackWeather = structuredClone(sampleTrack);
  badTrackWeather.weatherPreset = 'blizzard';
  cases.push({
    name: 'broken-track: invalid weatherPreset (expected FAIL)',
    expectOk: false,
    expectSub: 'weatherPreset',
    res: validateTrackBlueprint(badTrackWeather, trackSchema),
  });

  const badTrackSpacing = structuredClone(sampleTrack);
  badTrackSpacing.controlPoints[1] = [0, 0, -518]; // 2m from [0,0,-520]
  cases.push({
    name: 'broken-track: segment spacing < 8m (expected FAIL)',
    expectOk: false,
    expectSub: 'segment spacing',
    res: validateTrackBlueprint(badTrackSpacing, trackSchema),
  });

  let passed = 0;
  let failed = 0;
  for (const c of cases) {
    const subOk = !c.expectSub || c.res.errors.some((e) => e.toLowerCase().includes(c.expectSub.toLowerCase()));
    const ok = c.res.ok === c.expectOk && subOk;
    if (ok) {
      passed++;
      const detail = c.expectOk
        ? JSON.stringify(c.res.metrics)
        : c.res.errors[0];
      console.log(`PASS | ${c.name}\n       -> ${detail}`);
    } else {
      failed++;
      console.error(`FAIL | ${c.name}`);
      console.error(`       expected ok=${c.expectOk}${c.expectSub ? ` containing "${c.expectSub}"` : ''}, got ok=${c.res.ok}`);
      console.error(`       errors: ${JSON.stringify(c.res.errors)}`);
    }
  }
  console.log(`\nSelf-test summary: ${passed}/${cases.length} passed, ${failed} failed.`);
  return failed === 0 ? 0 : 1;
}

function printUsage() {
  console.log(`Usage:
  node scripts/validate-blueprint.mjs --car <file.json> [--car <file2.json> ...]
  node scripts/validate-blueprint.mjs --track <file.json> [--track <file2.json> ...]
  node scripts/validate-blueprint.mjs --self-test
  Optional flag: --json`);
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    printUsage();
    process.exit(args.length === 0 ? 1 : 0);
  }

  const jsonOut = args.includes('--json');
  if (args.includes('--self-test')) {
    process.exit(runSelfTest());
  }

  const carFiles = [];
  const trackFiles = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--car' && args[i + 1]) {
      carFiles.push(args[++i]);
    } else if (a === '--track' && args[i + 1]) {
      trackFiles.push(args[++i]);
    } else if (a === '--json') {
      continue;
    } else {
      console.error(`Unknown or incomplete flag: ${a}`);
      printUsage();
      process.exit(1);
    }
  }

  if (carFiles.length === 0 && trackFiles.length === 0) {
    printUsage();
    process.exit(1);
  }

  const carSchema = loadJson(CAR_SCHEMA_PATH);
  const trackSchema = loadJson(TRACK_SCHEMA_PATH);
  const results = [];
  let allOk = true;

  for (const file of carFiles) {
    const abs = path.resolve(file);
    const data = loadJson(abs);
    const res = validateCarBlueprint(data, carSchema);
    if (!res.ok) allOk = false;
    results.push({ type: 'car', file, id: data.id, ...res });
  }

  for (const file of trackFiles) {
    const abs = path.resolve(file);
    const data = loadJson(abs);
    const res = validateTrackBlueprint(data, trackSchema);
    if (!res.ok) allOk = false;
    results.push({ type: 'track', file, id: data.id, ...res });
  }

  if (jsonOut) {
    console.log(JSON.stringify({ ok: allOk, results }, null, 2));
  } else {
    for (const r of results) {
      console.log(`${r.ok ? 'PASS' : 'FAIL'} [${r.type}] ${r.file} (id=${r.id})`);
      if (r.metrics) console.log(`  metrics: ${JSON.stringify(r.metrics)}`);
      for (const w of r.warnings) console.log(`  WARN: ${w}`);
      for (const e of r.errors) console.error(`  ERROR: ${e}`);
    }
  }

  process.exit(allOk ? 0 : 1);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) main();
