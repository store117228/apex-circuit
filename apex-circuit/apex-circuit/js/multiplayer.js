(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});

  // ---------------------------------------------------------------------------
  // Constants & Configuration
  // ---------------------------------------------------------------------------
  const PEER_PREFIX = 'apex-circuit-mp-';
  const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Excludes O, 0, I, 1
  const ROOM_CODE_LENGTH = 6;
  const MAX_PLAYERS = 4;

  const PEERJS_SOURCES = [
    './vendor/peerjs.min.js',
    'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
    'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'
  ];

  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ];

  const TELEMETRY_INTERVAL_MS = 30; // ~33.3 Hz
  const RELAY_INTERVAL_MS = 30;     // ~33.3 Hz host broadcast tick
  const HEARTBEAT_INTERVAL_MS = 2000;
  const PEER_TIMEOUT_MS = 10000;
  const JOIN_TIMEOUT_MS = 20000;
  const INTERP_DELAY_MS = 55; // base adaptive delay (55..160ms)
  const INTERP_EXPECTED_STEP_MS = 50;
  const MAX_JITTER_MS = 120;
  const MAX_ADAPTIVE_DELAY_MS = 160;
  const STALE_PEER_MS = 500;
  const MAX_EXTRAPOLATION_MS = 250;
  const MAX_COLLISION_LEAD_MS = 140;
  const MAX_BUFFER_SAMPLES = 12;
  const COUNTDOWN_SECONDS = 3;
  const SCENE_READY_TIMEOUT_MS = 4500;

  const QUICK_CHAT_PRESETS = Object.freeze([
    '출발! 🏁',
    '나이스! 🔥',
    '조심! ⚠️',
    'GG! 👏',
    '리매치? 🔄',
    'ㅋㅋ 😂'
  ]);

  const VALID_MODES = new Set(['multi_race', 'multi_freeroam']);
  const VALID_PHASES = new Set(['lobby', 'countdown', 'racing', 'finish']);
  const VALID_CAR_GROUPS = new Set(['all', 'standard', 'performance', 'extreme']);
  const VALID_WEATHER_PRESETS = new Set(['track', 'clear', 'sunset', 'night', 'rain']);
  const CAR_GROUP_LABELS = {
    all: '전체 허용',
    standard: '스탠다드',
    performance: '퍼포먼스',
    extreme: '익스트림'
  };

  // ---------------------------------------------------------------------------
  // Utility Helpers
  // ---------------------------------------------------------------------------
  function nowMono() {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();
  }

  function resolveMonotonicMs(inputMs) {
    if (typeof inputMs !== 'number' || !Number.isFinite(inputMs)) {
      return nowMono();
    }
    // If caller passed Date.now() (epoch ms > 1e12), convert to monotonic clock
    if (inputMs > 1e12) {
      return nowMono() + (inputMs - Date.now());
    }
    return inputMs;
  }

  function randomString(alphabet, len) {
    let out = '';
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(len);
      crypto.getRandomValues(bytes);
      for (let i = 0; i < len; i++) {
        out += alphabet[bytes[i] % alphabet.length];
      }
    } else {
      for (let i = 0; i < len; i++) {
        out += alphabet[Math.floor(Math.random() * alphabet.length)];
      }
    }
    return out;
  }

  function generateRoomCode() {
    return randomString(ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH);
  }

  function generateClientId() {
    return PEER_PREFIX + 'c-' + randomString(ROOM_CODE_ALPHABET.toLowerCase(), 8);
  }

  function normalizeRoomCode(raw) {
    if (!raw || typeof raw !== 'string') return '';
    return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  }

  function sanitizeName(name, fallback) {
    const clean = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ').slice(0, 18) : '';
    return clean || fallback || 'RACER';
  }

  function sanitizeHex(hex, fallback) {
    if (typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex.trim())) {
      return hex.trim();
    }
    return fallback || '#e11d48';
  }

  function num(v, fallback) {
    return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpAngle(a, b, t) {
    let diff = (b - a) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  function clonePlayer(p) {
    return {
      id: p.id,
      name: p.name,
      carId: p.carId,
      paintHex: p.paintHex,
      ready: !!p.ready,
      isHost: !!p.isHost,
      slotIndex: p.slotIndex,
      pingMs: num(p.pingMs, 0),
      finished: !!p.finished,
      finishTime: typeof p.finishTime === 'number' && Number.isFinite(p.finishTime) ? p.finishTime : null,
      bestLap: typeof p.bestLap === 'number' && Number.isFinite(p.bestLap) ? p.bestLap : null,
      lapsCompleted: num(p.lapsCompleted, 0)
    };
  }

  function sanitizeCarGroup(g) {
    return typeof g === 'string' && VALID_CAR_GROUPS.has(g) ? g : 'all';
  }

  function sanitizeWeatherPreset(w) {
    return typeof w === 'string' && VALID_WEATHER_PRESETS.has(w) ? w : 'track';
  }

  function resolveCarForGroup(carId, carGroup) {
    const grp = sanitizeCarGroup(carGroup);
    const carsApi = typeof window !== 'undefined' && window.ApexGP && window.ApexGP.Cars ? window.ApexGP.Cars : null;
    const reqId = typeof carId === 'string' && carId ? carId : 'gtr';
    if (!carsApi || !Array.isArray(carsApi.list) || carsApi.list.length === 0) {
      return { carId: reqId, paintHex: null, changed: false };
    }
    const cur = carsApi.list.find((c) => c.id === reqId) || null;
    if (grp === 'all') {
      if (cur) return { carId: cur.id, paintHex: null, changed: false };
      const first = carsApi.list[0];
      return { carId: first.id, paintHex: first.defaultColor || null, changed: true };
    }
    if (cur && cur.group === grp) {
      return { carId: cur.id, paintHex: null, changed: false };
    }
    const fallback = carsApi.list.find((c) => c.group === grp) || carsApi.list[0];
    return { carId: fallback.id, paintHex: fallback.defaultColor || null, changed: true };
  }

  function cloneState(s) {
    if (!s) return null;
    return {
      roomCode: s.roomCode,
      hostId: s.hostId,
      phase: s.phase,
      mode: s.mode,
      trackId: s.trackId,
      totalLaps: s.totalLaps,
      carGroup: sanitizeCarGroup(s.carGroup),
      weather: sanitizeWeatherPreset(s.weather || (s.settings && s.settings.weather)),
      fillAi: !!s.fillAi,
      collisionEnabled: s.collisionEnabled !== false,
      maxPlayers: s.maxPlayers,
      players: Array.isArray(s.players) ? s.players.map(clonePlayer) : []
    };
  }

  function packTelemetry(id, raw) {
    const src = raw || {};
    return {
      id: id || src.id || '',
      t: num(src.t, Date.now()),
      seq: num(src.seq, 0),
      x: num(src.x, 0),
      y: typeof src.y === 'number' && Number.isFinite(src.y) ? src.y : null,
      z: num(src.z, 0),
      heading: num(src.heading, 0),
      speed: num(src.speed, 0),
      vx: num(src.vx, 0),
      vz: num(src.vz, 0),
      yawRate: num(src.yawRate, 0),
      steer: num(src.steer !== undefined ? src.steer : src.steerAngle, 0),
      wheelSpin: num(src.wheelSpin, 0),
      brake: num(src.brake, 0),
      drift: num(src.drift !== undefined ? src.drift : src.driftBlend, 0),
      rpm: num(src.rpm, 900),
      throttle: num(src.throttle, 0),
      gear: num(src.gear, 1),
      popSeq: num(src.popSeq, 0),
      lap: num(src.lap, 1),
      lapProgress: num(src.lapProgress, 0),
      lapTime: num(src.lapTime, 0),
      bestLap: typeof src.bestLap === 'number' && Number.isFinite(src.bestLap) ? src.bestLap : null,
      totalTime: num(src.totalTime, 0),
      finished: !!src.finished,
      finishTime: typeof src.finishTime === 'number' && Number.isFinite(src.finishTime) ? src.finishTime : null,
      ghostTimer: Math.max(0, num(src.ghostTimer !== undefined ? src.ghostTimer : src.collisionGhostTimer, 0))
    };
  }

  function packAiState(raw, idx) {
    const base = packTelemetry(raw && raw.id ? String(raw.id) : 'ai_' + idx, raw);
    base.name = sanitizeName(raw && raw.name, 'AI ' + (idx + 1));
    base.carId = (raw && raw.carId) || 'gtr';
    base.paintHex = sanitizeHex(raw && raw.paintHex, '#38bdf8');
    base.slotIndex = num(raw && raw.slotIndex, idx);
    base.isAi = true;
    return base;
  }

  function computeStandings(players) {
    return (players || [])
      .map(clonePlayer)
      .sort((a, b) => {
        if (a.finished && b.finished) {
          return (a.finishTime || Infinity) - (b.finishTime || Infinity);
        }
        if (a.finished !== b.finished) return a.finished ? -1 : 1;
        if (a.lapsCompleted !== b.lapsCompleted) return b.lapsCompleted - a.lapsCompleted;
        return a.slotIndex - b.slotIndex;
      });
  }

  // ---------------------------------------------------------------------------
  // PeerJS Dynamic Loader
  // ---------------------------------------------------------------------------
  let peerJsLoadPromise = null;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (typeof document === 'undefined') {
        reject(new Error('DOM unavailable for PeerJS script loading'));
        return;
      }
      const existing = document.querySelector('script[data-apex-peerjs="' + src + '"]');
      if (existing) {
        if (typeof window.Peer === 'function') {
          resolve(window.Peer);
          return;
        }
        existing.addEventListener('load', () => resolve(window.Peer), { once: true });
        existing.addEventListener('error', () => reject(new Error('Failed to load ' + src)), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.setAttribute('data-apex-peerjs', src);
      script.onload = () => {
        if (typeof window.Peer === 'function') {
          resolve(window.Peer);
        } else {
          reject(new Error('Peer global missing after loading ' + src));
        }
      };
      script.onerror = () => {
        script.remove();
        reject(new Error('Failed to load PeerJS from ' + src));
      };
      (document.head || document.documentElement).appendChild(script);
    });
  }

  function ensurePeerJs() {
    if (typeof window !== 'undefined' && typeof window.Peer === 'function') {
      return Promise.resolve(window.Peer);
    }
    if (peerJsLoadPromise) return peerJsLoadPromise;

    peerJsLoadPromise = (async () => {
      let lastErr = null;
      for (let i = 0; i < PEERJS_SOURCES.length; i++) {
        try {
          const PeerCtor = await loadScript(PEERJS_SOURCES[i]);
          if (typeof PeerCtor === 'function') return PeerCtor;
        } catch (err) {
          console.warn('[ApexGP.Multiplayer] PeerJS source failed:', PEERJS_SOURCES[i], err && err.message || err);
          lastErr = err;
        }
      }
      peerJsLoadPromise = null;
      throw lastErr || new Error('PeerJS 라이브러리를 불러오지 못했습니다.');
    })();

    return peerJsLoadPromise;
  }

  // ---------------------------------------------------------------------------
  // URL Helpers
  // ---------------------------------------------------------------------------
  function getRoomCodeFromUrl() {
    try {
      if (typeof window === 'undefined' || !window.location) return null;
      const params = new URLSearchParams(window.location.search || '');
      const raw = params.get('room');
      const code = normalizeRoomCode(raw);
      return code.length >= 4 ? code : null;
    } catch (e) {
      console.warn('[ApexGP.Multiplayer] failed to parse room code from URL:', e && e.message || e);
      return null;
    }
  }

  function buildInviteUrl(roomCode) {
    const code = normalizeRoomCode(roomCode);
    try {
      if (typeof window !== 'undefined' && window.location) {
        const url = new URL(window.location.href);
        if (code) {
          url.searchParams.set('room', code);
        } else {
          url.searchParams.delete('room');
        }
        return url.toString();
      }
    } catch (e) {
      console.warn('[ApexGP.Multiplayer] invite URL fallback:', e && e.message || e);
    }
    return code ? '?room=' + encodeURIComponent(code) : '';
  }

  // ---------------------------------------------------------------------------
  // Event Bus
  // ---------------------------------------------------------------------------
  const EVENT_NAMES = [
    'stateChange',
    'countdown',
    'raceStart',
    'raceFinish',
    'backToLobby',
    'chatOrToast',
    'collision',
    'error',
    'disconnect'
  ];

  const listeners = Object.create(null);
  for (let i = 0; i < EVENT_NAMES.length; i++) {
    listeners[EVENT_NAMES[i]] = new Set();
  }

  function on(eventName, fn) {
    if (!listeners[eventName] || typeof fn !== 'function') {
      return function noop() {};
    }
    listeners[eventName].add(fn);
    return function unsubscribe() {
      listeners[eventName].delete(fn);
    };
  }

  function off(eventName, fn) {
    if (listeners[eventName] && typeof fn === 'function') {
      listeners[eventName].delete(fn);
    }
  }

  function emit(eventName, payload) {
    const set = listeners[eventName];
    if (!set || set.size === 0) return;
    const arr = Array.from(set);
    for (let i = 0; i < arr.length; i++) {
      try {
        arr[i](payload);
      } catch (err) {
        console.error('[ApexGP.Multiplayer] listener error on ' + eventName + ':', err);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Internal Networking State
  // ---------------------------------------------------------------------------
  let peer = null;
  let role = 'none'; // 'none' | 'host' | 'client'
  let localPlayerId = null;
  let lobbyState = null;

  // Host-only maps
  // clientId -> { conn, lastSeenMono, pendingPings: Map<seq, sentAtMs> }
  const hostClients = new Map();
  // id -> latest packed telemetry (includes host + all clients)
  const hostLatestTelemetry = new Map();
  let hostLatestAiStates = [];
  let relayTimer = null;

  // Client-only state
  let hostConn = null;
  let clientLastHostHeardMono = 0;
  let clockOffsetMs = 0; // estimated (hostTime - localTime)

  // Shared timers & throttle state
  let heartbeatTimer = null;
  let pingSeq = 0;
  let lastLocalTelemetrySentMono = 0;
  let lastHostAiSentMono = 0;
  let countdownTimers = [];
  let readyWaitTimer = null;
  const pendingReadyPeers = new Set();
  let currentSessionId = 0;
  let countdownLaunchedSessionId = -1;
  let isClosing = false;
  let signalingReconnectTimer = null;
  let signalingReconnectAttempts = 0;
  let helloRetryTimer = null;

  function clearSignalingReconnect() {
    if (signalingReconnectTimer) {
      clearTimeout(signalingReconnectTimer);
      signalingReconnectTimer = null;
    }
    signalingReconnectAttempts = 0;
  }

  function clearHelloRetry() {
    if (helloRetryTimer) {
      clearInterval(helloRetryTimer);
      helloRetryTimer = null;
    }
  }

  function scheduleSignalingReconnect(targetPeer) {
    if (isClosing || !targetPeer || targetPeer.destroyed) return;
    if (signalingReconnectTimer || signalingReconnectAttempts >= 5) return;
    const delays = [800, 1800, 3500, 6000, 8500];
    const delay = delays[Math.min(signalingReconnectAttempts, delays.length - 1)];
    signalingReconnectAttempts += 1;
    signalingReconnectTimer = setTimeout(() => {
      signalingReconnectTimer = null;
      if (isClosing || !targetPeer || targetPeer.destroyed || !targetPeer.disconnected) return;
      try {
        targetPeer.reconnect();
      } catch (e) {
        console.warn('[ApexGP.Multiplayer] signaling reconnect failed:', e && e.message || e);
      }
      if (targetPeer.disconnected && !targetPeer.destroyed) {
        scheduleSignalingReconnect(targetPeer);
      }
    }, delay);
  }

  // Remote vehicle interpolation buffers (both host & clients)
  // id -> { meta: { id, name, carId, paintHex, isAi, slotIndex, pingMs }, samples: [...], lastSeenPopSeq: number|null, lastSeq: number, pendingPop: boolean, lastRecvMono: number }
  const remoteBuffers = new Map();

  // ---------------------------------------------------------------------------
  // Interpolation Buffer Logic
  // ---------------------------------------------------------------------------
  function clearRemoteBuffers() {
    remoteBuffers.clear();
    hostLatestTelemetry.clear();
    hostLatestAiStates = [];
  }

  function ensureRemoteBuffer(id, meta) {
    let buf = remoteBuffers.get(id);
    if (!buf) {
      buf = {
        meta: {
          id: id,
          name: (meta && meta.name) || 'RACER',
          carId: (meta && meta.carId) || 'gtr',
          paintHex: (meta && meta.paintHex) || '#38bdf8',
          isAi: !!(meta && meta.isAi),
          slotIndex: num(meta && meta.slotIndex, 0),
          pingMs: num(meta && meta.pingMs, 0)
        },
        samples: [],
        lastSeenPopSeq: null,
        lastSeq: -1,
        pendingPop: false,
        lastRecvMono: nowMono(),
        jitterMs: 0
      };
      remoteBuffers.set(id, buf);
    } else if (meta) {
      if (meta.name) buf.meta.name = meta.name;
      if (meta.carId) buf.meta.carId = meta.carId;
      if (meta.paintHex) buf.meta.paintHex = meta.paintHex;
      if (typeof meta.isAi === 'boolean') buf.meta.isAi = meta.isAi;
      if (typeof meta.slotIndex === 'number') buf.meta.slotIndex = meta.slotIndex;
      if (typeof meta.pingMs === 'number') buf.meta.pingMs = meta.pingMs;
    }
    return buf;
  }

  function pushRemoteSample(id, telemetry, meta) {
    if (!id || id === localPlayerId) return;
    const recvMs = nowMono();
    const buf = ensureRemoteBuffer(id, meta);
    const sample = packTelemetry(id, telemetry);
    if (sample.seq > 0 && buf.lastSeq > 0 && sample.seq <= buf.lastSeq && (buf.lastSeq - sample.seq) < 200) {
      return;
    }
    if (sample.seq > 0) {
      buf.lastSeq = sample.seq;
    }
    sample.recvMs = recvMs;

    // Track per-peer arrival jitter EMA (expectedStep ~50ms vs actual inter-arrival delta)
    if (buf.samples.length > 0) {
      const prevRecv = buf.samples[buf.samples.length - 1].recvMs;
      const arrivalDelta = Math.max(0, recvMs - prevRecv);
      const instJitter = clamp(Math.abs(arrivalDelta - INTERP_EXPECTED_STEP_MS), 0, MAX_JITTER_MS);
      buf.jitterMs = (buf.jitterMs || 0) * 0.8 + instJitter * 0.2;
    }

    // Edge-detect exhaust pop sequence increments
    if (buf.lastSeenPopSeq === null) {
      buf.lastSeenPopSeq = sample.popSeq;
    } else if (sample.popSeq > buf.lastSeenPopSeq) {
      buf.pendingPop = true;
      buf.lastSeenPopSeq = sample.popSeq;
    }

    // Ensure strictly non-decreasing recvMs in buffer
    if (buf.samples.length > 0 && sample.recvMs <= buf.samples[buf.samples.length - 1].recvMs) {
      sample.recvMs = buf.samples[buf.samples.length - 1].recvMs + 1;
    }

    buf.samples.push(sample);
    if (buf.samples.length > MAX_BUFFER_SAMPLES) {
      buf.samples.splice(0, buf.samples.length - MAX_BUFFER_SAMPLES);
    }
    buf.lastRecvMono = recvMs;
  }

  function syncBufferMetaFromLobby() {
    if (!lobbyState || !Array.isArray(lobbyState.players)) return;
    const activePlayerIds = new Set();
    for (let i = 0; i < lobbyState.players.length; i++) {
      const p = lobbyState.players[i];
      activePlayerIds.add(p.id);
      if (p.id === localPlayerId) continue;
      const buf = remoteBuffers.get(p.id);
      if (buf) {
        buf.meta.name = p.name;
        buf.meta.carId = p.carId;
        buf.meta.paintHex = p.paintHex;
        buf.meta.isAi = false;
        buf.meta.slotIndex = p.slotIndex;
        buf.meta.pingMs = p.pingMs;
      }
    }
    // Prune non-AI buffers for players who left the room
    for (const [id, buf] of remoteBuffers.entries()) {
      if (!buf.meta.isAi && !activePlayerIds.has(id)) {
        remoteBuffers.delete(id);
      }
    }
  }

  function getAdaptiveInterpDelayMs(buf) {
    return clamp(INTERP_DELAY_MS + ((buf && buf.jitterMs) || 0) * 1.8, INTERP_DELAY_MS, MAX_ADAPTIVE_DELAY_MS);
  }

  function sampleBufferAt(buf, renderMs, nowMs) {
    const samples = buf.samples;
    if (!samples || samples.length === 0) return null;

    const adaptiveDelayMs = getAdaptiveInterpDelayMs(buf);
    const targetRenderMs = (typeof renderMs === 'number' && Number.isFinite(renderMs))
      ? renderMs
      : (nowMs - adaptiveDelayMs);

    let out = null;
    if (samples.length === 1 || targetRenderMs <= samples[0].recvMs) {
      const s = samples[0];
      out = Object.assign({}, s);
    } else if (targetRenderMs >= samples[samples.length - 1].recvMs) {
      // Short dead-reckoning extrapolation with smooth exponential damping
      const last = samples[samples.length - 1];
      const dtMs = clamp(targetRenderMs - last.recvMs, 0, MAX_EXTRAPOLATION_MS);
      const dtSec = dtMs / 1000;
      const damp = Math.exp(-dtSec * 2.5);
      let vx = last.vx;
      let vz = last.vz;
      if (Math.abs(vx) < 0.001 && Math.abs(vz) < 0.001 && Math.abs(last.speed) > 0.05) {
        vx = Math.sin(last.heading) * last.speed;
        vz = Math.cos(last.heading) * last.speed;
      }
      const effVx = vx * damp;
      const effVz = vz * damp;
      const effYawRate = num(last.yawRate, 0) * damp;
      const effSpeed = last.speed * damp;
      out = Object.assign({}, last, {
        x: last.x + effVx * dtSec,
        z: last.z + effVz * dtSec,
        heading: last.heading + clamp(effYawRate * dtSec, -0.45, 0.45),
        vx: effVx,
        vz: effVz,
        yawRate: effYawRate,
        speed: effSpeed,
        wheelSpin: last.wheelSpin + (effSpeed / 0.34) * dtSec
      });
    } else {
      // Interpolate between bracketing samples
      let idx = samples.length - 2;
      for (let i = samples.length - 2; i >= 0; i--) {
        if (samples[i].recvMs <= targetRenderMs) {
          idx = i;
          break;
        }
      }
      const a = samples[idx];
      const b = samples[idx + 1];
      const span = Math.max(1, b.recvMs - a.recvMs);
      const alpha = clamp((targetRenderMs - a.recvMs) / span, 0, 1);

      out = {
        id: b.id,
        t: lerp(a.t, b.t, alpha),
        seq: b.seq,
        x: lerp(a.x, b.x, alpha),
        y: (typeof a.y === 'number' && typeof b.y === 'number')
          ? lerp(a.y, b.y, alpha)
          : (typeof b.y === 'number' ? b.y : (typeof a.y === 'number' ? a.y : null)),
        z: lerp(a.z, b.z, alpha),
        heading: lerpAngle(a.heading, b.heading, alpha),
        speed: lerp(a.speed, b.speed, alpha),
        vx: lerp(a.vx, b.vx, alpha),
        vz: lerp(a.vz, b.vz, alpha),
        yawRate: lerp(a.yawRate || 0, b.yawRate || 0, alpha),
        steer: lerp(a.steer, b.steer, alpha),
        wheelSpin: lerp(a.wheelSpin, b.wheelSpin, alpha),
        brake: lerp(a.brake, b.brake, alpha),
        drift: lerp(a.drift, b.drift, alpha),
        rpm: lerp(a.rpm, b.rpm, alpha),
        throttle: lerp(a.throttle, b.throttle, alpha),
        gear: alpha < 0.5 ? a.gear : b.gear,
        popSeq: b.popSeq,
        lap: b.lap,
        lapProgress: Math.abs(b.lapProgress - a.lapProgress) > 0.5 ? b.lapProgress : lerp(a.lapProgress, b.lapProgress, alpha),
        lapTime: lerp(a.lapTime, b.lapTime, alpha),
        bestLap: b.bestLap,
        totalTime: lerp(a.totalTime, b.totalTime, alpha),
        finished: b.finished,
        finishTime: b.finishTime,
        ghostTimer: Math.max(0, lerp(a.ghostTimer || 0, b.ghostTimer || 0, alpha))
      };
    }

    const popTriggered = !!buf.pendingPop;
    buf.pendingPop = false;

    const gt = Math.max(0, num(out.ghostTimer, 0));

    return {
      id: buf.meta.id,
      name: buf.meta.name,
      carId: buf.meta.carId,
      paintHex: buf.meta.paintHex,
      isAi: !!buf.meta.isAi,
      slotIndex: buf.meta.slotIndex,
      pingMs: buf.meta.pingMs,
      t: out.t,
      x: out.x,
      y: typeof out.y === 'number' && Number.isFinite(out.y) ? out.y : null,
      z: out.z,
      heading: out.heading,
      speed: out.speed,
      vx: out.vx,
      vz: out.vz,
      yawRate: num(out.yawRate, 0),
      steer: out.steer,
      steerAngle: out.steer,
      wheelSpin: out.wheelSpin,
      brake: out.brake,
      drift: out.drift,
      driftBlend: out.drift,
      rpm: out.rpm,
      throttle: out.throttle,
      gear: out.gear,
      popSeq: out.popSeq,
      popTriggered: popTriggered,
      lap: out.lap,
      lapProgress: out.lapProgress,
      lapTime: out.lapTime,
      bestLap: out.bestLap,
      totalTime: out.totalTime,
      finished: out.finished,
      finishTime: out.finishTime,
      ghostTimer: gt,
      collisionGhostTimer: gt,
      staleMs: Math.max(0, Math.round(nowMs - buf.lastRecvMono))
    };
  }

  function getRemoteVehicles(nowMs) {
    const tNow = resolveMonotonicMs(nowMs);
    const result = [];

    for (const [id, buf] of remoteBuffers.entries()) {
      if (id === localPlayerId) continue;
      // Drop stale AI entries if host stopped sending them (e.g. fillAi toggled off)
      if (buf.meta.isAi && tNow - buf.lastRecvMono > 3000) {
        remoteBuffers.delete(id);
        continue;
      }
      const adaptiveDelayMs = getAdaptiveInterpDelayMs(buf);
      const sampled = sampleBufferAt(buf, tNow - adaptiveDelayMs, tNow);
      if (sampled) result.push(sampled);
    }

    result.sort((a, b) => {
      if (a.isAi !== b.isAi) return a.isAi ? 1 : -1;
      return a.slotIndex - b.slotIndex;
    });
    return result;
  }

  function getCollisionRemoteVehicles(nowMs) {
    const tNow = resolveMonotonicMs(nowMs);
    const result = [];

    for (const [id, buf] of remoteBuffers.entries()) {
      if (id === localPlayerId || buf.meta.isAi) continue;
      const samples = buf.samples;
      if (!samples || samples.length === 0) continue;
      const last = samples[samples.length - 1];
      const ageMs = Math.max(0, tNow - last.recvMs);
      const halfRttMs = clamp((buf.meta.pingMs || 0) * 0.5, 0, 90);
      const leadSec = clamp((ageMs + halfRttMs) / 1000, 0, MAX_COLLISION_LEAD_MS / 1000);

      let vx = last.vx;
      let vz = last.vz;
      if (Math.abs(vx) < 0.001 && Math.abs(vz) < 0.001 && Math.abs(last.speed) > 0.05) {
        vx = Math.sin(last.heading) * last.speed;
        vz = Math.cos(last.heading) * last.speed;
      }
      const yawRate = num(last.yawRate, 0);
      const halfTurn = clamp(yawRate * leadSec * 0.5, -0.45, 0.45);
      const cosT = Math.cos(halfTurn);
      const sinT = Math.sin(halfTurn);
      // Coordinate convention: fx = sin(h), fz = cos(h)
      const vxMid = vx * cosT + vz * sinT;
      const vzMid = -vx * sinT + vz * cosT;
      const predX = last.x + vxMid * leadSec;
      const predZ = last.z + vzMid * leadSec;
      const predHeading = last.heading + clamp(yawRate * leadSec, -0.9, 0.9);
      const effGhost = Math.max(0, num(last.ghostTimer, 0) - ageMs / 1000);

      result.push({
        id: buf.meta.id,
        name: buf.meta.name,
        carId: buf.meta.carId,
        paintHex: buf.meta.paintHex,
        isAi: false,
        slotIndex: buf.meta.slotIndex,
        pingMs: buf.meta.pingMs,
        x: predX,
        y: typeof last.y === 'number' && Number.isFinite(last.y) ? last.y : null,
        z: predZ,
        heading: predHeading,
        speed: last.speed,
        vx: vxMid,
        vz: vzMid,
        yawRate: yawRate,
        ghostTimer: effGhost,
        collisionGhostTimer: effGhost,
        staleMs: Math.max(0, Math.round(tNow - buf.lastRecvMono))
      });
    }

    return result;
  }

  // ---------------------------------------------------------------------------
  // Countdown Management
  // ---------------------------------------------------------------------------
  function clearCountdownTimers() {
    for (let i = 0; i < countdownTimers.length; i++) {
      clearTimeout(countdownTimers[i]);
    }
    countdownTimers = [];
  }

  function clearReadyWait() {
    if (readyWaitTimer) {
      clearTimeout(readyWaitTimer);
      readyWaitTimer = null;
    }
    pendingReadyPeers.clear();
  }

  function launchSynchronizedCountdown(sessionId) {
    if (role !== 'host' || !lobbyState || lobbyState.phase !== 'countdown') return;
    if (sessionId !== currentSessionId || countdownLaunchedSessionId === sessionId) return;
    countdownLaunchedSessionId = sessionId;
    clearReadyWait();
    const hostNowMs = Date.now();
    const startAtHostMs = hostNowMs + COUNTDOWN_SECONDS * 1000;
    const snapshot = cloneState(lobbyState);
    broadcastToClients({
      type: 'countdown_start',
      sessionId: sessionId,
      seconds: COUNTDOWN_SECONDS,
      hostNowMs: hostNowMs,
      startAtHostMs: startAtHostMs,
      state: snapshot
    });
    scheduleLocalCountdown(COUNTDOWN_SECONDS, COUNTDOWN_SECONDS * 1000, true);
  }

  function scheduleLocalCountdown(seconds, remainingTotalMs, isHostDriver) {
    clearCountdownTimers();
    const totalSec = Math.max(1, Math.round(seconds || COUNTDOWN_SECONDS));
    const totalMs = clamp(num(remainingTotalMs, totalSec * 1000), 200, totalSec * 1000 + 500);

    // Emit initial tick immediately
    const firstVal = Math.max(1, Math.ceil(totalMs / 1000));
    emit('countdown', {
      value: firstVal,
      label: String(firstVal),
      remainingMs: Math.round(totalMs),
      totalSeconds: totalSec
    });

    if (isHostDriver) {
      broadcastToClients({
        type: 'countdown_tick',
        value: firstVal,
        remainingMs: Math.round(totalMs),
        totalSeconds: totalSec
      });
    }

    for (let v = firstVal - 1; v >= 1; v--) {
      const delay = Math.max(0, totalMs - v * 1000);
      const tickVal = v;
      countdownTimers.push(
        setTimeout(() => {
          if (!lobbyState || lobbyState.phase !== 'countdown') return;
          emit('countdown', {
            value: tickVal,
            label: String(tickVal),
            remainingMs: tickVal * 1000,
            totalSeconds: totalSec
          });
          if (isHostDriver) {
            broadcastToClients({
              type: 'countdown_tick',
              value: tickVal,
              remainingMs: tickVal * 1000,
              totalSeconds: totalSec
            });
          }
        }, delay)
      );
    }

    // Final GO / race start trigger (clients wait for authoritative race_start)
    countdownTimers.push(
      setTimeout(() => {
        if (!lobbyState || lobbyState.phase !== 'countdown') return;
        if (isHostDriver) {
          emit('countdown', {
            value: 0,
            label: 'GO!',
            remainingMs: 0,
            totalSeconds: totalSec
          });
          lobbyState.phase = 'racing';
          const snapshot = cloneState(lobbyState);
          broadcastToClients({
            type: 'race_start',
            hostNowMs: Date.now(),
            state: snapshot
          });
          emit('stateChange', snapshot);
          emit('raceStart', snapshot);
        }
      }, totalMs)
    );
  }

  // ---------------------------------------------------------------------------
  // Transport Helpers
  // ---------------------------------------------------------------------------
  let lastSendWarnMono = 0;

  function safeSend(conn, msg) {
    if (!conn || !conn.open) return false;
    try {
      conn.send(msg);
      return true;
    } catch (err) {
      const t = nowMono();
      if (t - lastSendWarnMono > 3000) {
        lastSendWarnMono = t;
        console.warn('[ApexGP.Multiplayer] conn.send failed:', msg && msg.type, err && err.message || err);
      }
      return false;
    }
  }

  function broadcastToClients(msg, excludePeerId) {
    if (role !== 'host') return;
    for (const [cid, entry] of hostClients.entries()) {
      if (excludePeerId && cid === excludePeerId) continue;
      safeSend(entry.conn, msg);
    }
  }

  function broadcastLobbyState() {
    if (role !== 'host' || !lobbyState) return;
    syncBufferMetaFromLobby();
    const snapshot = cloneState(lobbyState);
    broadcastToClients({ type: 'lobby_state', state: snapshot });
    emit('stateChange', snapshot);
  }

  function findNextFreeSlot() {
    if (!lobbyState) return 0;
    const used = new Set(lobbyState.players.map((p) => p.slotIndex));
    for (let i = 0; i < MAX_PLAYERS; i++) {
      if (!used.has(i)) return i;
    }
    return lobbyState.players.length;
  }

  function getPlayerById(id) {
    if (!lobbyState || !Array.isArray(lobbyState.players)) return null;
    for (let i = 0; i < lobbyState.players.length; i++) {
      if (lobbyState.players[i].id === id) return lobbyState.players[i];
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // Host Loops (Relay & Heartbeat)
  // ---------------------------------------------------------------------------
  function startHostLoops() {
    stopLoops();

    relayTimer = setInterval(() => {
      if (role !== 'host' || !lobbyState || hostClients.size === 0) return;
      if (lobbyState.phase !== 'racing' && lobbyState.phase !== 'countdown' && lobbyState.phase !== 'finish') {
        return;
      }
      const peersPayload = [];
      for (const [, pkt] of hostLatestTelemetry.entries()) {
        peersPayload.push(pkt);
      }
      const aiPayload = lobbyState.fillAi ? hostLatestAiStates : [];
      if (peersPayload.length === 0 && aiPayload.length === 0) return;

      broadcastToClients({
        type: 'snapshot',
        hostT: Date.now(),
        peers: peersPayload,
        ais: aiPayload
      });
    }, RELAY_INTERVAL_MS);

    heartbeatTimer = setInterval(() => {
      if (role !== 'host' || !lobbyState) return;
      const now = nowMono();
      const nowEpoch = Date.now();
      const pings = Object.create(null);
      pings[localPlayerId] = 0;

      for (const [cid, entry] of Array.from(hostClients.entries())) {
        if (now - entry.lastSeenMono > PEER_TIMEOUT_MS) {
          handleHostClientDisconnect(cid, 'timeout');
          continue;
        }
        const p = getPlayerById(cid);
        if (p) pings[cid] = p.pingMs;

        const seq = ++pingSeq;
        entry.pendingPings.set(seq, nowEpoch);
        // Trim stale pending pings
        if (entry.pendingPings.size > 8) {
          const oldestKey = entry.pendingPings.keys().next().value;
          entry.pendingPings.delete(oldestKey);
        }
        safeSend(entry.conn, { type: 'ping', seq: seq, hostNowMs: nowEpoch });
      }

      if (hostClients.size > 0) {
        broadcastToClients({ type: 'pings', pings: pings });
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  function startClientHeartbeatWatch() {
    stopLoops();
    clientLastHostHeardMono = nowMono();

    heartbeatTimer = setInterval(() => {
      if (role !== 'client') return;
      if (!hostConn || !hostConn.open) {
        handleClientHostLost('connection_closed', '호스트와의 연결이 종료되었습니다.');
        return;
      }
      if (nowMono() - clientLastHostHeardMono > PEER_TIMEOUT_MS) {
        handleClientHostLost('host_timeout', '호스트 응답이 없어 연결이 끊어졌습니다.');
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  function stopLoops() {
    if (relayTimer) {
      clearInterval(relayTimer);
      relayTimer = null;
    }
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    clearCountdownTimers();
    clearReadyWait();
  }

  // ---------------------------------------------------------------------------
  // Host Message & Connection Handling
  // ---------------------------------------------------------------------------
  function handleHostIncomingConnection(conn) {
    const remoteId = conn.peer;

    conn.on('open', () => {
      // Wait for client 'hello' message before adding to lobby
    });

    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      const entry = hostClients.get(remoteId);
      if (entry) {
        entry.lastSeenMono = nowMono();
      }
      handleHostMessage(conn, remoteId, msg);
    });

    conn.on('close', () => {
      handleHostClientDisconnect(remoteId, 'closed');
    });

    conn.on('error', (err) => {
      handleHostClientDisconnect(remoteId, 'error');
      emit('error', { code: 'PEER_CONN_ERROR', message: '클라이언트 연결 오류', detail: err });
    });
  }

  function handleHostMessage(conn, remoteId, msg) {
    if (role !== 'host' || !lobbyState) return;

    switch (msg.type) {
      case 'hello': {
        if (hostClients.has(remoteId)) {
          safeSend(conn, { type: 'welcome', playerId: remoteId, state: cloneState(lobbyState) });
          return;
        }
        if (lobbyState.players.length >= MAX_PLAYERS) {
          safeSend(conn, {
            type: 'reject',
            reason: 'ROOM_FULL',
            message: '방이 가득 찼습니다. (최대 ' + MAX_PLAYERS + '명)'
          });
          setTimeout(() => {
            try { conn.close(); } catch (e) { console.warn('[ApexGP.Multiplayer] reject conn.close failed:', e && e.message || e); }
          }, 150);
          return;
        }
        if (lobbyState.phase !== 'lobby' && lobbyState.mode !== 'multi_freeroam') {
          safeSend(conn, {
            type: 'reject',
            reason: 'RACE_IN_PROGRESS',
            message: '이미 레이스가 진행 중입니다.'
          });
          setTimeout(() => {
            try { conn.close(); } catch (e) { console.warn('[ApexGP.Multiplayer] reject conn.close failed:', e && e.message || e); }
          }, 150);
          return;
        }

        const slotIndex = findNextFreeSlot();
        const guestCarRes = resolveCarForGroup(msg.carId || 'gtr', lobbyState.carGroup);
        const guestPaint = guestCarRes.changed && guestCarRes.paintHex
          ? sanitizeHex(guestCarRes.paintHex, '#38bdf8')
          : sanitizeHex(msg.paintHex, '#38bdf8');
        const player = {
          id: remoteId,
          name: sanitizeName(msg.name, 'PLAYER ' + (slotIndex + 1)),
          carId: guestCarRes.carId,
          paintHex: guestPaint,
          ready: false,
          isHost: false,
          slotIndex: slotIndex,
          pingMs: 0,
          finished: false,
          finishTime: null,
          bestLap: null,
          lapsCompleted: 0
        };

        hostClients.set(remoteId, {
          conn: conn,
          lastSeenMono: nowMono(),
          pendingPings: new Map()
        });
        lobbyState.players.push(player);

        const snapshot = cloneState(lobbyState);
        safeSend(conn, {
          type: 'welcome',
          playerId: remoteId,
          hostNowMs: Date.now(),
          state: snapshot
        });

        broadcastLobbyState();
        if (guestCarRes.changed) {
          safeSend(conn, {
            type: 'toast',
            payload: {
              type: 'system',
              senderId: 'system',
              senderName: 'SYSTEM',
              text: '🏷️ 방 차량 등급 제한(' + (CAR_GROUP_LABELS[lobbyState.carGroup] || lobbyState.carGroup) + ')에 맞춰 차량이 자동 변경되었습니다.'
            }
          });
        }
        const joinToast = { type: 'join', senderId: remoteId, senderName: player.name, text: player.name + ' 님이 입장했습니다.' };
        broadcastToClients({ type: 'toast', payload: joinToast }, remoteId);
        emit('chatOrToast', joinToast);
        break;
      }

      case 'player_update': {
        const p = getPlayerById(remoteId);
        if (!p) return;
        if (typeof msg.name === 'string') p.name = sanitizeName(msg.name, p.name);
        if (typeof msg.carId === 'string' && msg.carId) {
          const carRes = resolveCarForGroup(msg.carId, lobbyState.carGroup);
          if (!carRes.changed) {
            p.carId = carRes.carId;
            if (typeof msg.paintHex === 'string') p.paintHex = sanitizeHex(msg.paintHex, p.paintHex);
          } else {
            const curRes = resolveCarForGroup(p.carId, lobbyState.carGroup);
            if (curRes.changed) {
              p.carId = curRes.carId;
              if (curRes.paintHex) p.paintHex = sanitizeHex(curRes.paintHex, p.paintHex);
            }
            safeSend(conn, {
              type: 'toast',
              payload: {
                type: 'system',
                senderId: 'system',
                senderName: 'SYSTEM',
                text: '🔒 현재 방은 [' + (CAR_GROUP_LABELS[lobbyState.carGroup] || lobbyState.carGroup) + '] 등급 차량만 선택할 수 있습니다.'
              }
            });
          }
        } else if (typeof msg.paintHex === 'string') {
          p.paintHex = sanitizeHex(msg.paintHex, p.paintHex);
        }
        if (typeof msg.ready === 'boolean') p.ready = msg.ready;
        broadcastLobbyState();
        break;
      }

      case 'telemetry': {
        const p = getPlayerById(remoteId);
        if (!p || !msg.data) return;
        const pkt = packTelemetry(remoteId, msg.data);
        const prev = hostLatestTelemetry.get(remoteId);
        if (prev && prev.seq > 0 && pkt.seq > 0 && pkt.seq <= prev.seq && (prev.seq - pkt.seq) < 200) {
          return;
        }
        hostLatestTelemetry.set(remoteId, pkt);
        pushRemoteSample(remoteId, pkt, {
          name: p.name,
          carId: p.carId,
          paintHex: p.paintHex,
          isAi: false,
          slotIndex: p.slotIndex,
          pingMs: p.pingMs
        });
        // Keep lightweight race progress synced on player record
        if (pkt.lap > 1 && pkt.lap - 1 > p.lapsCompleted) {
          p.lapsCompleted = pkt.lap - 1;
        }
        if (pkt.bestLap !== null && (p.bestLap === null || pkt.bestLap < p.bestLap)) {
          p.bestLap = pkt.bestLap;
        }
        break;
      }

      case 'scene_ready': {
        if (lobbyState.phase === 'countdown' && (msg.sessionId === currentSessionId || msg.sessionId == null)) {
          pendingReadyPeers.delete(remoteId);
          if (pendingReadyPeers.size === 0) {
            launchSynchronizedCountdown(currentSessionId);
          }
        }
        break;
      }

      case 'race_finish': {
        handlePlayerFinishOnHost(remoteId, {
          finishTime: msg.finishTime,
          bestLap: msg.bestLap,
          lapsCompleted: msg.lapsCompleted
        });
        break;
      }

      case 'pong': {
        const entry = hostClients.get(remoteId);
        if (!entry) return;
        const sentAt = entry.pendingPings.get(msg.seq);
        if (sentAt !== undefined) {
          entry.pendingPings.delete(msg.seq);
          const rtt = Math.max(1, Math.round(Date.now() - sentAt));
          const p = getPlayerById(remoteId);
          if (p) {
            // Smooth RTT slightly with EMA
            p.pingMs = p.pingMs > 0 ? Math.round(p.pingMs * 0.6 + rtt * 0.4) : rtt;
            const buf = remoteBuffers.get(remoteId);
            if (buf) buf.meta.pingMs = p.pingMs;
          }
        }
        break;
      }

      case 'chat': {
        const p = getPlayerById(remoteId);
        if (!p || typeof msg.text !== 'string') return;
        const text = msg.text.trim().slice(0, 140);
        if (!text) return;
        const payload = { type: 'chat', senderId: remoteId, senderName: p.name, text: text };
        broadcastToClients({ type: 'toast', payload: payload });
        emit('chatOrToast', payload);
        break;
      }

      case 'bye': {
        handleHostClientDisconnect(remoteId, 'leave');
        break;
      }
    }
  }

  function handleHostClientDisconnect(remoteId, reason) {
    if (role !== 'host' || !lobbyState) return;
    const entry = hostClients.get(remoteId);
    const player = getPlayerById(remoteId);
    if (!entry && !player) return;

    hostClients.delete(remoteId);
    hostLatestTelemetry.delete(remoteId);
    remoteBuffers.delete(remoteId);
    pendingReadyPeers.delete(remoteId);

    if (entry && entry.conn && entry.conn.open) {
      try { entry.conn.close(); } catch (e) { console.warn('[ApexGP.Multiplayer] client conn.close failed:', e && e.message || e); }
    }

    if (player) {
      lobbyState.players = lobbyState.players.filter((p) => p.id !== remoteId);
      const text = reason === 'leave'
        ? player.name + ' 님이 방을 나갔습니다.'
        : player.name + ' 님의 연결이 끊어졌습니다.';
      const toast = { type: 'leave', senderId: remoteId, senderName: player.name, text: text };
      broadcastLobbyState();
      broadcastToClients({ type: 'toast', payload: toast });
      emit('chatOrToast', toast);

      if (
        lobbyState.phase === 'countdown' &&
        pendingReadyPeers.size === 0 &&
        countdownLaunchedSessionId !== currentSessionId
      ) {
        launchSynchronizedCountdown(currentSessionId);
      }

      // If racing and all remaining human players have finished, wrap up race
      if (lobbyState.phase === 'racing' && lobbyState.mode === 'multi_race') {
        checkAllPlayersFinishedOnHost(null);
      }
    }
  }

  function handlePlayerFinishOnHost(playerId, info) {
    if (role !== 'host' || !lobbyState) return;
    const p = getPlayerById(playerId);
    if (!p || p.finished) return;

    p.finished = true;
    p.finishTime = typeof info.finishTime === 'number' && Number.isFinite(info.finishTime) ? info.finishTime : 0;
    if (typeof info.bestLap === 'number' && Number.isFinite(info.bestLap)) {
      p.bestLap = p.bestLap === null ? info.bestLap : Math.min(p.bestLap, info.bestLap);
    }
    if (typeof info.lapsCompleted === 'number' && Number.isFinite(info.lapsCompleted)) {
      p.lapsCompleted = Math.max(p.lapsCompleted, info.lapsCompleted);
    }

    checkAllPlayersFinishedOnHost(p);
  }

  function checkAllPlayersFinishedOnHost(justFinishedPlayer) {
    if (!lobbyState) return;
    const allFinished =
      lobbyState.mode === 'multi_race' &&
      lobbyState.players.length > 0 &&
      lobbyState.players.every((pl) => pl.finished);

    if (allFinished) {
      lobbyState.phase = 'finish';
    }

    const snapshot = cloneState(lobbyState);
    const finishEvent = {
      player: justFinishedPlayer ? clonePlayer(justFinishedPlayer) : null,
      allFinished: allFinished,
      standings: computeStandings(snapshot.players),
      state: snapshot
    };

    broadcastToClients({ type: 'race_finish_event', payload: finishEvent });
    broadcastLobbyState();
    emit('raceFinish', finishEvent);
  }

  // ---------------------------------------------------------------------------
  // Client Message Handling
  // ---------------------------------------------------------------------------
  function handleClientMessage(msg, pendingJoin) {
    if (!msg || typeof msg !== 'object') return;
    clientLastHostHeardMono = nowMono();

    switch (msg.type) {
      case 'welcome': {
        clearHelloRetry();
        localPlayerId = msg.playerId || localPlayerId;
        lobbyState = cloneState(msg.state);
        if (typeof msg.hostNowMs === 'number') {
          clockOffsetMs = msg.hostNowMs - Date.now();
        }
        syncBufferMetaFromLobby();
        if (pendingJoin && !pendingJoin.settled) {
          pendingJoin.settled = true;
          clearTimeout(pendingJoin.timer);
          pendingJoin.resolve({
            roomCode: lobbyState.roomCode,
            playerId: localPlayerId,
            state: cloneState(lobbyState)
          });
        }
        emit('stateChange', cloneState(lobbyState));
        // Support late join into active freeroam session
        if (lobbyState.phase === 'racing' && lobbyState.mode === 'multi_freeroam') {
          emit('raceStart', cloneState(lobbyState));
        }
        break;
      }

      case 'reject': {
        clearHelloRetry();
        const errObj = {
          code: msg.reason || 'JOIN_REJECTED',
          message: msg.message || '방 입장이 거절되었습니다.'
        };
        if (pendingJoin && !pendingJoin.settled) {
          pendingJoin.settled = true;
          clearTimeout(pendingJoin.timer);
          pendingJoin.reject(new Error(errObj.message));
        }
        emit('error', errObj);
        cleanupSession(false);
        break;
      }

      case 'lobby_state': {
        if (!msg.state) return;
        lobbyState = cloneState(msg.state);
        syncBufferMetaFromLobby();
        emit('stateChange', cloneState(lobbyState));
        break;
      }

      case 'session_prepare': {
        const sid = msg.sessionId != null ? num(msg.sessionId, currentSessionId + 1) : null;
        if (
          (lobbyState && lobbyState.phase === 'racing') ||
          (sid !== null && sid <= countdownLaunchedSessionId)
        ) {
          break;
        }
        clearCountdownTimers();
        clearReadyWait();
        clearRemoteBuffers();
        currentSessionId = sid !== null ? sid : currentSessionId + 1;
        countdownLaunchedSessionId = -1;
        if (msg.state) {
          lobbyState = cloneState(msg.state);
          syncBufferMetaFromLobby();
          emit('stateChange', cloneState(lobbyState));
        } else if (lobbyState) {
          lobbyState.phase = 'countdown';
          emit('stateChange', cloneState(lobbyState));
        }
        break;
      }

      case 'countdown_start': {
        const wasCountdown = !!(lobbyState && lobbyState.phase === 'countdown');
        if (!wasCountdown) {
          clearRemoteBuffers();
        }
        if (msg.sessionId != null) {
          currentSessionId = num(msg.sessionId, currentSessionId);
        }
        countdownLaunchedSessionId = currentSessionId;
        if (msg.state) {
          lobbyState = cloneState(msg.state);
          syncBufferMetaFromLobby();
          emit('stateChange', cloneState(lobbyState));
        } else if (lobbyState) {
          lobbyState.phase = 'countdown';
          emit('stateChange', cloneState(lobbyState));
        }
        const hostNow = num(msg.hostNowMs, Date.now());
        const startAt = num(msg.startAtHostMs, hostNow + COUNTDOWN_SECONDS * 1000);
        const localMe = getPlayerById(localPlayerId);
        const halfRtt = localMe ? (localMe.pingMs || 0) * 0.5 : 0;
        const remainingMs = clamp(startAt - hostNow - halfRtt, 250, (msg.seconds || COUNTDOWN_SECONDS) * 1000);
        scheduleLocalCountdown(msg.seconds || COUNTDOWN_SECONDS, remainingMs, false);
        break;
      }

      case 'countdown_tick': {
        // Authoritative sync tick (local countdown already scheduled; ignore duplicate if already emitted)
        break;
      }

      case 'race_start': {
        clearCountdownTimers();
        clearReadyWait();
        countdownLaunchedSessionId = currentSessionId;
        if (msg.state) {
          lobbyState = cloneState(msg.state);
          syncBufferMetaFromLobby();
        } else if (lobbyState) {
          lobbyState.phase = 'racing';
        }
        const snap = cloneState(lobbyState);
        emit('stateChange', snap);
        emit('raceStart', snap);
        break;
      }

      case 'race_finish_event': {
        if (msg.payload) {
          if (msg.payload.state) {
            lobbyState = cloneState(msg.payload.state);
            syncBufferMetaFromLobby();
          }
          emit('raceFinish', msg.payload);
        }
        break;
      }

      case 'back_to_lobby': {
        clearCountdownTimers();
        clearReadyWait();
        clearRemoteBuffers();
        currentSessionId += 1;
        countdownLaunchedSessionId = -1;
        if (msg.state) {
          lobbyState = cloneState(msg.state);
          syncBufferMetaFromLobby();
        } else if (lobbyState) {
          lobbyState.phase = 'lobby';
        }
        const snap = cloneState(lobbyState);
        emit('stateChange', snap);
        emit('backToLobby', snap);
        break;
      }

      case 'snapshot': {
        if (Array.isArray(msg.peers)) {
          for (let i = 0; i < msg.peers.length; i++) {
            const pkt = msg.peers[i];
            if (!pkt || !pkt.id || pkt.id === localPlayerId) continue;
            const p = getPlayerById(pkt.id);
            pushRemoteSample(pkt.id, pkt, p ? {
              name: p.name,
              carId: p.carId,
              paintHex: p.paintHex,
              isAi: false,
              slotIndex: p.slotIndex,
              pingMs: p.pingMs
            } : { isAi: false });
          }
        }
        if (Array.isArray(msg.ais)) {
          for (let i = 0; i < msg.ais.length; i++) {
            const ai = msg.ais[i];
            if (!ai || !ai.id) continue;
            pushRemoteSample(ai.id, ai, {
              name: ai.name,
              carId: ai.carId,
              paintHex: ai.paintHex,
              isAi: true,
              slotIndex: num(ai.slotIndex, i),
              pingMs: 0
            });
          }
        }
        break;
      }

      case 'ping': {
        if (typeof msg.hostNowMs === 'number') {
          const localMe = getPlayerById(localPlayerId);
          const halfRtt = localMe ? (localMe.pingMs || 0) * 0.5 : 0;
          clockOffsetMs = msg.hostNowMs + halfRtt - Date.now();
        }
        safeSend(hostConn, {
          type: 'pong',
          seq: msg.seq,
          clientNowMs: Date.now()
        });
        break;
      }

      case 'pings': {
        if (lobbyState && msg.pings && typeof msg.pings === 'object') {
          for (let i = 0; i < lobbyState.players.length; i++) {
            const p = lobbyState.players[i];
            if (typeof msg.pings[p.id] === 'number') {
              p.pingMs = msg.pings[p.id];
              const buf = remoteBuffers.get(p.id);
              if (buf) buf.meta.pingMs = p.pingMs;
            }
          }
        }
        break;
      }

      case 'toast': {
        if (msg.payload) {
          emit('chatOrToast', msg.payload);
        }
        break;
      }

      case 'collision_event': {
        if (msg.payload) {
          emit('collision', msg.payload);
        }
        break;
      }

      case 'host_bye': {
        handleClientHostLost('host_left', '호스트가 방을 종료했습니다.');
        break;
      }
    }
  }

  function handleClientHostLost(reason, message) {
    if (isClosing || role !== 'client') return;
    const toast = { type: 'system', senderId: 'system', senderName: 'SYSTEM', text: message };
    cleanupSession(false);
    emit('chatOrToast', toast);
    emit('disconnect', { reason: reason, isHost: false, message: message });
  }

  // ---------------------------------------------------------------------------
  // Session Lifecycle Cleanup
  // ---------------------------------------------------------------------------
  function cleanupSession(sendBye) {
    isClosing = true;
    clearSignalingReconnect();
    clearHelloRetry();
    stopLoops();

    if (sendBye) {
      if (role === 'host') {
        broadcastToClients({ type: 'host_bye' });
      } else if (role === 'client' && hostConn) {
        safeSend(hostConn, { type: 'bye' });
      }
    }

    for (const [, entry] of hostClients.entries()) {
      try { entry.conn.close(); } catch (e) { console.warn('[ApexGP.Multiplayer] cleanup conn.close failed:', e && e.message || e); }
    }
    hostClients.clear();

    if (hostConn) {
      try { hostConn.close(); } catch (e) { console.warn('[ApexGP.Multiplayer] cleanup hostConn.close failed:', e && e.message || e); }
      hostConn = null;
    }

    if (peer) {
      try { peer.destroy(); } catch (e) { console.warn('[ApexGP.Multiplayer] cleanup peer.destroy failed:', e && e.message || e); }
      peer = null;
    }

    clearRemoteBuffers();
    currentSessionId = 0;
    countdownLaunchedSessionId = -1;
    role = 'none';
    localPlayerId = null;
    lobbyState = null;
    clockOffsetMs = 0;
    lastLocalTelemetrySentMono = 0;
    lastHostAiSentMono = 0;
    isClosing = false;
  }

  // Best-effort graceful disconnect on tab close
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('beforeunload', () => {
      if (role !== 'none') {
        cleanupSession(true);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Public API: Room Creation & Joining
  // ---------------------------------------------------------------------------
  async function createRoom(options) {
    const opts = options || {};
    cleanupSession(true);

    const PeerCtor = await ensurePeerJs();
    const maxAttempts = 5;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const roomCode = generateRoomCode();
      const peerId = PEER_PREFIX + roomCode;

      try {
        const openedPeer = await new Promise((resolve, reject) => {
          const p = new PeerCtor(peerId, {
            debug: 1,
            config: { iceServers: ICE_SERVERS }
          });
          let settled = false;
          const timer = setTimeout(() => {
            if (!settled) {
              settled = true;
              try { p.destroy(); } catch (e) { console.warn('[ApexGP.Multiplayer] timeout peer.destroy failed:', e && e.message || e); }
              reject(new Error('시그널링 서버 연결 시간이 초과되었습니다.'));
            }
          }, JOIN_TIMEOUT_MS);

          p.on('open', () => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve(p);
            }
          });
          p.on('error', (err) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              try { p.destroy(); } catch (e) { console.warn('[ApexGP.Multiplayer] error peer.destroy failed:', e && e.message || e); }
              reject(err);
            }
          });
        });

        peer = openedPeer;
        role = 'host';
        localPlayerId = peerId;

        const mode = VALID_MODES.has(opts.mode) ? opts.mode : 'multi_race';
        const totalLaps = clamp(Math.round(num(opts.totalLaps, 3)), 1, 10);
        const trackId = typeof opts.trackId === 'string' && opts.trackId ? opts.trackId : 'apex_gp';
        const carGroup = sanitizeCarGroup(opts.carGroup);
        const weather = sanitizeWeatherPreset(opts.weather || (opts.settings && opts.settings.weather));
        const fillAi = !!opts.fillAi;
        const collisionEnabled = opts.collisionEnabled !== false;
        const hostCarRes = resolveCarForGroup(opts.carId || 'gtr', carGroup);
        const hostPaint = hostCarRes.changed && hostCarRes.paintHex
          ? sanitizeHex(hostCarRes.paintHex, '#e11d48')
          : sanitizeHex(opts.paintHex, '#e11d48');

        lobbyState = {
          roomCode: roomCode,
          hostId: peerId,
          phase: 'lobby',
          mode: mode,
          trackId: trackId,
          totalLaps: totalLaps,
          carGroup: carGroup,
          weather: weather,
          fillAi: fillAi,
          collisionEnabled: collisionEnabled,
          maxPlayers: MAX_PLAYERS,
          players: [
            {
              id: peerId,
              name: sanitizeName(opts.name, 'HOST'),
              carId: hostCarRes.carId,
              paintHex: hostPaint,
              ready: true,
              isHost: true,
              slotIndex: 0,
              pingMs: 0,
              finished: false,
              finishTime: null,
              bestLap: null,
              lapsCompleted: 0
            }
          ]
        };

        peer.on('connection', handleHostIncomingConnection);
        peer.on('error', (err) => {
          if (isClosing) return;
          emit('error', {
            code: (err && err.type) || 'PEER_ERROR',
            message: '호스트 네트워크 오류: ' + ((err && err.message) || String(err)),
            detail: err
          });
        });
        peer.on('open', () => {
          clearSignalingReconnect();
        });
        peer.on('disconnected', () => {
          if (isClosing || !peer || peer.destroyed) return;
          // Attempt automatic signaling server reconnect with backoff without dropping WebRTC data channels
          scheduleSignalingReconnect(peer);
        });

        startHostLoops();

        const snapshot = cloneState(lobbyState);
        emit('stateChange', snapshot);
        return { roomCode: roomCode, playerId: peerId, state: snapshot };
      } catch (err) {
        if (err && err.type === 'unavailable-id' && attempt < maxAttempts - 1) {
          continue;
        }
        cleanupSession(false);
        const message = (err && err.message) || '방 생성에 실패했습니다.';
        emit('error', { code: (err && err.type) || 'CREATE_ROOM_FAILED', message: message, detail: err });
        throw err;
      }
    }

    throw new Error('고유한 방 코드를 생성하지 못했습니다.');
  }

  async function joinRoom(roomCodeInput, options) {
    const code = normalizeRoomCode(roomCodeInput);
    if (!code || code.length < 4) {
      const err = new Error('올바른 6자리 방 코드를 입력해 주세요.');
      emit('error', { code: 'INVALID_ROOM_CODE', message: err.message });
      throw err;
    }

    const opts = options || {};
    cleanupSession(true);

    const PeerCtor = await ensurePeerJs();
    const clientId = generateClientId();
    const hostPeerId = PEER_PREFIX + code;

    return new Promise((resolve, reject) => {
      let peerOpened = false;
      let connOpened = false;
      let lastIceState = '';
      let iceRestarted = false;

      const pendingJoin = {
        settled: false,
        resolve: resolve,
        reject: reject,
        timer: setTimeout(() => {
          if (!pendingJoin.settled) {
            pendingJoin.settled = true;
            clearHelloRetry();
            let errCode = 'JOIN_TIMEOUT';
            let errMsg = '방에 연결할 수 없습니다. 방 코드를 확인해 주세요.';
            if (!peerOpened) {
              errCode = 'SIGNALING_TIMEOUT';
              errMsg = '중계 서버 연결이 지연되고 있습니다. 네트워크 상태를 확인 후 다시 시도해 주세요.';
            } else if (!connOpened && (lastIceState === 'failed' || lastIceState === 'checking' || lastIceState === 'disconnected')) {
              errCode = 'ICE_FAILED';
              errMsg = '모바일 데이터/방화벽(NAT) 제한으로 P2P 연결에 실패했습니다. 같은 Wi-Fi 환경에서 다시 시도해 주세요.';
            } else if (connOpened) {
              errCode = 'HANDSHAKE_TIMEOUT';
              errMsg = '호스트 응답이 지연되고 있습니다. 호스트가 방 화면을 열어둔 상태인지 확인해 주세요.';
            }
            const err = new Error(errMsg);
            emit('error', { code: errCode, message: err.message });
            cleanupSession(false);
            reject(err);
          }
        }, JOIN_TIMEOUT_MS)
      };

      const p = new PeerCtor(clientId, {
        debug: 1,
        config: { iceServers: ICE_SERVERS }
      });
      peer = p;
      role = 'client';
      localPlayerId = clientId;

      p.on('open', () => {
        if (isClosing) return;
        peerOpened = true;
        clearSignalingReconnect();
        const conn = p.connect(hostPeerId, { reliable: false, serialization: 'json' });
        hostConn = conn;

        const sendHello = () => {
          if (pendingJoin.settled || isClosing || !conn.open) return;
          safeSend(conn, {
            type: 'hello',
            name: sanitizeName(opts.name, 'PLAYER'),
            carId: opts.carId || 'gtr',
            paintHex: sanitizeHex(opts.paintHex, '#38bdf8')
          });
        };

        try {
          const pc = conn.peerConnection;
          if (pc && typeof pc.addEventListener === 'function') {
            pc.addEventListener('iceconnectionstatechange', () => {
              lastIceState = pc.iceConnectionState || '';
              if (!pendingJoin.settled && lastIceState === 'failed' && !iceRestarted && typeof pc.restartIce === 'function') {
                iceRestarted = true;
                try { pc.restartIce(); } catch (e) {}
              }
            });
          }
        } catch (e) {}

        conn.on('open', () => {
          connOpened = true;
          startClientHeartbeatWatch();
          sendHello();
          clearHelloRetry();
          let helloTries = 0;
          helloRetryTimer = setInterval(() => {
            helloTries += 1;
            if (pendingJoin.settled || isClosing || !conn.open || helloTries >= 12) {
              clearHelloRetry();
              return;
            }
            sendHello();
          }, 650);
        });

        conn.on('data', (msg) => {
          handleClientMessage(msg, pendingJoin);
        });

        conn.on('close', () => {
          clearHelloRetry();
          if (!pendingJoin.settled) {
            pendingJoin.settled = true;
            clearTimeout(pendingJoin.timer);
            const err = new Error('호스트와의 연결이 닫혔습니다.');
            emit('error', { code: 'HOST_CLOSED', message: err.message });
            cleanupSession(false);
            reject(err);
          } else {
            handleClientHostLost('host_disconnected', '호스트와의 연결이 끊어졌습니다.');
          }
        });

        conn.on('error', (err) => {
          clearHelloRetry();
          if (!pendingJoin.settled) {
            pendingJoin.settled = true;
            clearTimeout(pendingJoin.timer);
            const msg = '방 연결 실패: ' + ((err && err.message) || String(err));
            emit('error', { code: 'CONN_ERROR', message: msg, detail: err });
            cleanupSession(false);
            reject(err);
          } else {
            handleClientHostLost('conn_error', '호스트 연결 오류가 발생했습니다.');
          }
        });
      });

      p.on('error', (err) => {
        if (isClosing) return;
        const isPeerNotFound = err && err.type === 'peer-unavailable';
        const message = isPeerNotFound
          ? '해당 방 코드(' + code + ')를 찾을 수 없습니다. (호스트가 나갔거나 코드가 다릅니다)'
          : '네트워크 오류: ' + ((err && err.message) || String(err));
        emit('error', { code: (err && err.type) || 'PEER_ERROR', message: message, detail: err });

        if (!pendingJoin.settled) {
          clearHelloRetry();
          pendingJoin.settled = true;
          clearTimeout(pendingJoin.timer);
          cleanupSession(false);
          reject(new Error(message));
        }
      });

      p.on('disconnected', () => {
        if (isClosing || !peer || peer.destroyed) return;
        scheduleSignalingReconnect(peer);
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Public API: Host Controls & Player Actions
  // ---------------------------------------------------------------------------
  function updateSettings(partial) {
    if (role !== 'host' || !lobbyState || !partial || typeof partial !== 'object') return false;
    let changed = false;

    if (typeof partial.mode === 'string' && VALID_MODES.has(partial.mode) && lobbyState.mode !== partial.mode) {
      lobbyState.mode = partial.mode;
      changed = true;
    }
    if (typeof partial.trackId === 'string' && partial.trackId && lobbyState.trackId !== partial.trackId) {
      lobbyState.trackId = partial.trackId;
      changed = true;
    }
    if (typeof partial.totalLaps === 'number' && Number.isFinite(partial.totalLaps)) {
      const laps = clamp(Math.round(partial.totalLaps), 1, 10);
      if (lobbyState.totalLaps !== laps) {
        lobbyState.totalLaps = laps;
        changed = true;
      }
    }
    const rawWeather = typeof partial.weather === 'string'
      ? partial.weather
      : (partial.settings && typeof partial.settings.weather === 'string' ? partial.settings.weather : null);
    if (rawWeather !== null) {
      const nextWeather = sanitizeWeatherPreset(rawWeather);
      if (lobbyState.weather !== nextWeather) {
        lobbyState.weather = nextWeather;
        changed = true;
      }
    }
    if (typeof partial.fillAi === 'boolean' && lobbyState.fillAi !== partial.fillAi) {
      lobbyState.fillAi = partial.fillAi;
      changed = true;
    }
    if (typeof partial.collisionEnabled === 'boolean' && lobbyState.collisionEnabled !== partial.collisionEnabled) {
      lobbyState.collisionEnabled = partial.collisionEnabled;
      changed = true;
    }
    let carGroupChanged = false;
    if (typeof partial.carGroup === 'string') {
      const nextGroup = sanitizeCarGroup(partial.carGroup);
      if (lobbyState.carGroup !== nextGroup) {
        lobbyState.carGroup = nextGroup;
        changed = true;
        carGroupChanged = true;
        for (let i = 0; i < lobbyState.players.length; i++) {
          const pl = lobbyState.players[i];
          const res = resolveCarForGroup(pl.carId, nextGroup);
          if (res.changed) {
            pl.carId = res.carId;
            if (res.paintHex) pl.paintHex = sanitizeHex(res.paintHex, pl.paintHex);
            if (!pl.isHost) pl.ready = false;
          }
        }
      }
    }

    if (changed) {
      broadcastLobbyState();
      if (carGroupChanged) {
        const msgText = lobbyState.carGroup === 'all'
          ? '🏷️ 호스트가 차량 등급 제한을 해제했습니다 (전체 허용).'
          : '🏷️ 호스트가 차량 등급을 [' + (CAR_GROUP_LABELS[lobbyState.carGroup] || lobbyState.carGroup) + '] 전용으로 설정했습니다.';
        const toast = { type: 'system', senderId: 'system', senderName: 'SYSTEM', text: msgText };
        broadcastToClients({ type: 'toast', payload: toast });
        emit('chatOrToast', toast);
      }
    }
    return changed;
  }

  function updateLocalPlayer(partial) {
    if (role === 'none' || !lobbyState || !partial || typeof partial !== 'object') return false;

    if (role === 'host') {
      const me = getPlayerById(localPlayerId);
      if (!me) return false;
      if (typeof partial.name === 'string') me.name = sanitizeName(partial.name, me.name);
      if (typeof partial.carId === 'string' && partial.carId) {
        const res = resolveCarForGroup(partial.carId, lobbyState.carGroup);
        me.carId = res.carId;
        if (res.changed && res.paintHex) {
          me.paintHex = sanitizeHex(res.paintHex, me.paintHex);
        } else if (typeof partial.paintHex === 'string') {
          me.paintHex = sanitizeHex(partial.paintHex, me.paintHex);
        }
      } else if (typeof partial.paintHex === 'string') {
        me.paintHex = sanitizeHex(partial.paintHex, me.paintHex);
      }
      if (typeof partial.ready === 'boolean') me.ready = partial.ready;
      broadcastLobbyState();
      return true;
    }

    if (role === 'client' && hostConn && hostConn.open) {
      const payload = { type: 'player_update' };
      if (typeof partial.name === 'string') payload.name = sanitizeName(partial.name);
      if (typeof partial.carId === 'string' && partial.carId) payload.carId = partial.carId;
      if (typeof partial.paintHex === 'string') payload.paintHex = sanitizeHex(partial.paintHex);
      if (typeof partial.ready === 'boolean') payload.ready = partial.ready;
      return safeSend(hostConn, payload);
    }

    return false;
  }

  function startSession() {
    if (role !== 'host' || !lobbyState) return false;

    clearCountdownTimers();
    clearReadyWait();
    clearRemoteBuffers();

    // Reset race result fields on all players and double-check carGroup compliance
    for (let i = 0; i < lobbyState.players.length; i++) {
      const p = lobbyState.players[i];
      const carRes = resolveCarForGroup(p.carId, lobbyState.carGroup);
      if (carRes.changed) {
        p.carId = carRes.carId;
        if (carRes.paintHex) p.paintHex = sanitizeHex(carRes.paintHex, p.paintHex);
      }
      p.finished = false;
      p.finishTime = null;
      p.bestLap = null;
      p.lapsCompleted = 0;
    }

    currentSessionId += 1;
    countdownLaunchedSessionId = -1;
    lobbyState.phase = 'countdown';

    pendingReadyPeers.add(localPlayerId);
    for (const cid of hostClients.keys()) {
      pendingReadyPeers.add(cid);
    }

    const snapshot = cloneState(lobbyState);
    broadcastToClients({
      type: 'session_prepare',
      sessionId: currentSessionId,
      seconds: COUNTDOWN_SECONDS,
      state: snapshot
    });
    emit('stateChange', snapshot);

    const sid = currentSessionId;
    readyWaitTimer = setTimeout(() => {
      launchSynchronizedCountdown(sid);
    }, SCENE_READY_TIMEOUT_MS);
    return true;
  }

  function notifySceneReady() {
    if (role === 'none' || !lobbyState) return false;
    if (role === 'host') {
      if (lobbyState.phase !== 'countdown') return false;
      pendingReadyPeers.delete(localPlayerId);
      if (pendingReadyPeers.size === 0) {
        launchSynchronizedCountdown(currentSessionId);
      }
      return true;
    }
    if (role === 'client' && hostConn && hostConn.open) {
      return safeSend(hostConn, { type: 'scene_ready', sessionId: currentSessionId });
    }
    return false;
  }

  function returnToLobby() {
    if (role !== 'host' || !lobbyState) return false;

    clearCountdownTimers();
    clearReadyWait();
    clearRemoteBuffers();
    currentSessionId += 1;
    countdownLaunchedSessionId = -1;

    lobbyState.phase = 'lobby';
    for (let i = 0; i < lobbyState.players.length; i++) {
      const p = lobbyState.players[i];
      p.finished = false;
      p.finishTime = null;
      p.bestLap = null;
      p.lapsCompleted = 0;
      p.ready = !!p.isHost;
    }

    const snapshot = cloneState(lobbyState);
    broadcastToClients({ type: 'back_to_lobby', state: snapshot });
    emit('stateChange', snapshot);
    emit('backToLobby', snapshot);
    return true;
  }

  function leaveRoom() {
    if (role === 'none') return;
    const wasHost = role === 'host';
    cleanupSession(true);
    emit('disconnect', {
      reason: 'local_leave',
      isHost: wasHost,
      message: '멀티플레이어 방에서 나왔습니다.'
    });
  }

  // ---------------------------------------------------------------------------
  // Public API: High-Frequency Telemetry & Finish Reporting
  // ---------------------------------------------------------------------------
  function sendLocalTelemetry(telemetry) {
    if (role === 'none' || !lobbyState || !localPlayerId || !telemetry) return false;

    const now = nowMono();
    if (now - lastLocalTelemetrySentMono < TELEMETRY_INTERVAL_MS) {
      return false;
    }
    lastLocalTelemetrySentMono = now;

    const pkt = packTelemetry(localPlayerId, telemetry);

    if (role === 'host') {
      hostLatestTelemetry.set(localPlayerId, pkt);
      const me = getPlayerById(localPlayerId);
      if (me) {
        if (pkt.lap > 1 && pkt.lap - 1 > me.lapsCompleted) {
          me.lapsCompleted = pkt.lap - 1;
        }
        if (pkt.bestLap !== null && (me.bestLap === null || pkt.bestLap < me.bestLap)) {
          me.bestLap = pkt.bestLap;
        }
      }
      return true;
    }

    if (role === 'client' && hostConn && hostConn.open) {
      return safeSend(hostConn, { type: 'telemetry', data: pkt });
    }
    return false;
  }

  function sendHostCollisionEvent(targetId, payload) {
    if (role !== 'host' || !targetId || !payload) return false;
    const entry = hostClients.get(String(targetId));
    if (!entry || !entry.conn || !entry.conn.open) return false;
    return safeSend(entry.conn, { type: 'collision_event', payload: payload });
  }

  function sendHostAiStates(aiStates) {
    if (role !== 'host' || !lobbyState) return false;
    const now = nowMono();
    if (now - lastHostAiSentMono < TELEMETRY_INTERVAL_MS) {
      return false;
    }
    lastHostAiSentMono = now;

    if (!Array.isArray(aiStates) || aiStates.length === 0) {
      hostLatestAiStates = [];
      return true;
    }
    const packed = [];
    for (let i = 0; i < aiStates.length; i++) {
      if (aiStates[i]) packed.push(packAiState(aiStates[i], i));
    }
    hostLatestAiStates = packed;
    return true;
  }

  function reportRaceFinish(result) {
    if (role === 'none' || !lobbyState || !localPlayerId) return false;
    const res = result || {};
    const payload = {
      finishTime: typeof res.finishTime === 'number' && Number.isFinite(res.finishTime) ? res.finishTime : 0,
      bestLap: typeof res.bestLap === 'number' && Number.isFinite(res.bestLap) ? res.bestLap : null,
      lapsCompleted: typeof res.lapsCompleted === 'number' && Number.isFinite(res.lapsCompleted) ? res.lapsCompleted : lobbyState.totalLaps
    };

    if (role === 'host') {
      handlePlayerFinishOnHost(localPlayerId, payload);
      return true;
    }

    if (role === 'client' && hostConn && hostConn.open) {
      return safeSend(hostConn, {
        type: 'race_finish',
        finishTime: payload.finishTime,
        bestLap: payload.bestLap,
        lapsCompleted: payload.lapsCompleted
      });
    }
    return false;
  }

  function sendChat(text) {
    if (role === 'none' || !lobbyState || typeof text !== 'string') return false;
    const clean = text.trim().slice(0, 140);
    if (!clean) return false;
    const me = getPlayerById(localPlayerId);
    if (role === 'host') {
      const payload = {
        type: 'chat',
        senderId: localPlayerId,
        senderName: me ? me.name : 'HOST',
        text: clean
      };
      broadcastToClients({ type: 'toast', payload: payload });
      emit('chatOrToast', payload);
      return true;
    }
    if (role === 'client' && hostConn && hostConn.open) {
      return safeSend(hostConn, { type: 'chat', text: clean });
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // Public Getters & Callback Registration
  // ---------------------------------------------------------------------------
  function getState() {
    return cloneState(lobbyState);
  }

  function isHost() {
    return role === 'host';
  }

  function isConnected() {
    if (role === 'host') return !!(peer && !peer.destroyed && lobbyState);
    if (role === 'client') return !!(hostConn && hostConn.open && lobbyState);
    return false;
  }

  function isInRoom() {
    return role !== 'none' && !!lobbyState;
  }

  function getLocalPlayerId() {
    return localPlayerId;
  }

  function getLocalPlayer() {
    const p = getPlayerById(localPlayerId);
    return p ? clonePlayer(p) : null;
  }

  function getRoomCode() {
    return lobbyState ? lobbyState.roomCode : null;
  }

  function getNetworkQuality() {
    if (role === 'none' || !lobbyState) {
      return { rttMs: 0, jitterMs: 0, quality: 'good', staleCount: 0 };
    }
    const tNow = nowMono();
    let rttSum = 0;
    let rttCount = 0;
    if (role === 'client') {
      const me = getPlayerById(localPlayerId);
      if (me && typeof me.pingMs === 'number' && Number.isFinite(me.pingMs)) {
        rttSum = me.pingMs;
        rttCount = 1;
      }
    } else if (role === 'host' && Array.isArray(lobbyState.players)) {
      for (let i = 0; i < lobbyState.players.length; i++) {
        const p = lobbyState.players[i];
        if (!p || p.id === localPlayerId || p.isHost) continue;
        if (typeof p.pingMs === 'number' && Number.isFinite(p.pingMs) && p.pingMs > 0) {
          rttSum += p.pingMs;
          rttCount += 1;
        }
      }
    }

    let jitterSum = 0;
    let jitterCount = 0;
    let staleCount = 0;
    const isRacing = lobbyState.phase === 'racing';
    for (const [id, buf] of remoteBuffers.entries()) {
      if (id === localPlayerId || !buf || buf.meta.isAi) continue;
      if (buf.samples && buf.samples.length > 0) {
        jitterSum += num(buf.jitterMs, 0);
        jitterCount += 1;
        if (isRacing && (tNow - buf.lastRecvMono > STALE_PEER_MS)) {
          staleCount += 1;
        }
      }
    }

    const rttMs = rttCount > 0 ? Math.max(0, Math.round(rttSum / rttCount)) : 0;
    const jitterMs = jitterCount > 0 ? Math.max(0, Math.round(jitterSum / jitterCount)) : 0;

    let quality = 'good';
    if (rttMs > 140 || staleCount > 0) {
      quality = 'poor';
    } else if (rttMs >= 60) {
      quality = 'fair';
    }

    return { rttMs: rttMs, jitterMs: jitterMs, quality: quality, staleCount: staleCount };
  }

  function setCallbacks(map) {
    if (!map || typeof map !== 'object') return function noop() {};
    const unsubs = [];
    const mapping = [
      ['onStateChange', 'stateChange'],
      ['onCountdown', 'countdown'],
      ['onRaceStart', 'raceStart'],
      ['onRaceFinish', 'raceFinish'],
      ['onBackToLobby', 'backToLobby'],
      ['onChatOrToast', 'chatOrToast'],
      ['onCollision', 'collision'],
      ['onError', 'error'],
      ['onDisconnect', 'disconnect']
    ];
    for (let i = 0; i < mapping.length; i++) {
      const prop = mapping[i][0];
      const evt = mapping[i][1];
      if (typeof map[prop] === 'function') {
        unsubs.push(on(evt, map[prop]));
      }
    }
    return function unsubscribeAll() {
      for (let i = 0; i < unsubs.length; i++) unsubs[i]();
    };
  }

  // ---------------------------------------------------------------------------
  // Export window.ApexGP.Multiplayer
  // ---------------------------------------------------------------------------
  ApexGP.Multiplayer = {
    // Constants
    MAX_PLAYERS: MAX_PLAYERS,
    PEER_PREFIX: PEER_PREFIX,
    QUICK_CHAT_PRESETS: QUICK_CHAT_PRESETS,

    // Loader & URL helpers
    ensurePeerJs: ensurePeerJs,
    getRoomCodeFromUrl: getRoomCodeFromUrl,
    buildInviteUrl: buildInviteUrl,
    normalizeRoomCode: normalizeRoomCode,
    sanitizeWeatherPreset: sanitizeWeatherPreset,

    // Room lifecycle
    createRoom: createRoom,
    joinRoom: joinRoom,
    leaveRoom: leaveRoom,

    // Host controls
    updateSettings: updateSettings,
    startSession: startSession,
    returnToLobby: returnToLobby,

    // Player actions & telemetry
    updateLocalPlayer: updateLocalPlayer,
    notifySceneReady: notifySceneReady,
    sendLocalTelemetry: sendLocalTelemetry,
    sendHostAiStates: sendHostAiStates,
    sendHostCollisionEvent: sendHostCollisionEvent,
    reportRaceFinish: reportRaceFinish,
    sendChat: sendChat,
    getRemoteVehicles: getRemoteVehicles,
    getCollisionRemoteVehicles: getCollisionRemoteVehicles,

    // State getters
    getState: getState,
    getRoomCode: getRoomCode,
    getLocalPlayerId: getLocalPlayerId,
    getLocalPlayer: getLocalPlayer,
    getNetworkQuality: getNetworkQuality,
    isHost: isHost,
    isConnected: isConnected,
    isInRoom: isInRoom,

    // Event listeners (all return unsubscribe fn)
    on: on,
    off: off,
    setCallbacks: setCallbacks,
    onStateChange: (fn) => on('stateChange', fn),
    onCountdown: (fn) => on('countdown', fn),
    onRaceStart: (fn) => on('raceStart', fn),
    onRaceFinish: (fn) => on('raceFinish', fn),
    onBackToLobby: (fn) => on('backToLobby', fn),
    onChatOrToast: (fn) => on('chatOrToast', fn),
    onCollision: (fn) => on('collision', fn),
    onError: (fn) => on('error', fn),
    onDisconnect: (fn) => on('disconnect', fn)
  };
})();
