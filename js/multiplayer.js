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

  const DEFAULT_MP_API_BASE = 'https://apex-circuit-leaderboard-967099380629.asia-east1.run.app';
  const WS_KEEPALIVE_INTERVAL_MS = 2500;
  const WS_PROBE_TIMEOUT_MS = 3500;
  const WS_RECONNECT_DELAYS_MS = [400, 1000, 2000, 3500, 5000, 7000, 10000];
  const WS_MAX_RECONNECT_ATTEMPTS = 8;

  const TELEMETRY_INTERVAL_MS = 25; // 40 Hz compact telemetry
  const RELAY_INTERVAL_MS = 25;     // 40 Hz host broadcast fallback (legacy servers)
  const HEARTBEAT_INTERVAL_MS = 2000;
  const PEER_TIMEOUT_MS = 20000;
  const CLIENT_RACE_TIMEOUT_MS = 22000;
  const JOIN_TIMEOUT_MS = 25000;
  const HELLO_RETRY_INTERVAL_MS = 1200;
  const HELLO_MAX_RETRIES = 16;
  const INTERP_DELAY_MS = 36; // base adaptive delay (36..130ms, ~1.44x 25ms step)
  const INTERP_EXPECTED_STEP_MS = 25;
  const MAX_JITTER_MS = 120;
  const MAX_ADAPTIVE_DELAY_MS = 130;
  const STALE_PEER_MS = 500;
  const MAX_EXTRAPOLATION_MS = 250;
  const MAX_COLLISION_LEAD_MS = 120;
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

  function r2(v) {
    return Math.round(v * 100) / 100;
  }

  function r3(v) {
    return Math.round(v * 1000) / 1000;
  }

  function r4(v) {
    return Math.round(v * 10000) / 10000;
  }

  function encodeCompactTelemetry(pkt) {
    return [
      pkt.seq | 0,
      r2(pkt.x),
      pkt.y === null ? null : r2(pkt.y),
      r2(pkt.z),
      r3(pkt.heading),
      r2(pkt.speed),
      r2(pkt.vx),
      r2(pkt.vz),
      r3(pkt.yawRate),
      r3(pkt.steer),
      r2(pkt.wheelSpin),
      r2(pkt.brake),
      r2(pkt.drift),
      Math.round(pkt.rpm),
      r2(pkt.throttle),
      pkt.gear | 0,
      pkt.popSeq | 0,
      pkt.lap | 0,
      r4(pkt.lapProgress),
      r2(pkt.ghostTimer),
      r3(pkt.lapTime),
      pkt.bestLap === null ? null : r3(pkt.bestLap),
      r3(pkt.totalTime),
      pkt.finished ? 1 : 0,
      pkt.finishTime === null ? null : r3(pkt.finishTime)
    ];
  }

  function unpackTelemetry(id, raw) {
    if (!Array.isArray(raw)) {
      return packTelemetry(id, raw);
    }
    return {
      id: id || '',
      t: Date.now(),
      seq: num(raw[0], 0),
      x: num(raw[1], 0),
      y: typeof raw[2] === 'number' && Number.isFinite(raw[2]) ? raw[2] : null,
      z: num(raw[3], 0),
      heading: num(raw[4], 0),
      speed: num(raw[5], 0),
      vx: num(raw[6], 0),
      vz: num(raw[7], 0),
      yawRate: num(raw[8], 0),
      steer: num(raw[9], 0),
      wheelSpin: num(raw[10], 0),
      brake: num(raw[11], 0),
      drift: num(raw[12], 0),
      rpm: num(raw[13], 900),
      throttle: num(raw[14], 0),
      gear: num(raw[15], 1),
      popSeq: num(raw[16], 0),
      lap: num(raw[17], 1),
      lapProgress: num(raw[18], 0),
      ghostTimer: Math.max(0, num(raw[19], 0)),
      lapTime: num(raw[20], 0),
      bestLap: typeof raw[21] === 'number' && Number.isFinite(raw[21]) ? raw[21] : null,
      totalTime: num(raw[22], 0),
      finished: !!raw[23],
      finishTime: typeof raw[24] === 'number' && Number.isFinite(raw[24]) ? raw[24] : null
    };
  }

  function encodeCompactAiState(ai) {
    return [ai.id, ai.name, ai.carId, ai.paintHex, ai.slotIndex | 0].concat(encodeCompactTelemetry(ai));
  }

  function unpackAiState(raw, idx) {
    if (!Array.isArray(raw)) {
      return packAiState(raw, idx);
    }
    const id = raw[0] ? String(raw[0]) : 'ai_' + idx;
    const base = unpackTelemetry(id, raw.slice(5));
    base.name = sanitizeName(raw[1], 'AI ' + (idx + 1));
    base.carId = raw[2] || 'gtr';
    base.paintHex = sanitizeHex(raw[3], '#38bdf8');
    base.slotIndex = num(raw[4], idx);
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
  // Cloud Run WebSocket Relay URL Resolver
  // ---------------------------------------------------------------------------
  function getMpWsUrl() {
    if (typeof window !== 'undefined' && window.APEX_MP_WS_URL) {
      const explicit = String(window.APEX_MP_WS_URL).trim();
      if (/^wss?:\/\//i.test(explicit)) return explicit;
    }
    const rawBase =
      (typeof window !== 'undefined' && window.APEX_LEADERBOARD_API && String(window.APEX_LEADERBOARD_API).trim()) ||
      DEFAULT_MP_API_BASE;
    const cleaned = rawBase.replace(/\/+$/, '');
    if (/^https:\/\//i.test(cleaned)) {
      return cleaned.replace(/^https:\/\//i, 'wss://') + '/ws/mp';
    }
    if (/^http:\/\//i.test(cleaned)) {
      return cleaned.replace(/^http:\/\//i, 'ws://') + '/ws/mp';
    }
    return 'wss://apex-circuit-leaderboard-967099380629.asia-east1.run.app/ws/mp';
  }

  function ensurePeerJs() {
    // Compatibility stub kept after migrating from PeerJS WebRTC to Cloud Run WebSocket relay
    return Promise.resolve(null);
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
  let ws = null;
  let wsSession = null; // { roomCode, peerId, token, role, hostPeerId }
  let activePendingJoin = null;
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
  let wsReconnectTimer = null;
  let wsReconnectAttempts = 0;
  let wsKeepaliveTimer = null;
  let wsProbeTimer = null;
  let wsLastPongMono = 0;
  let helloRetryTimer = null;
  let activeJoinHelloPayload = null;
  let serverDirectRelay = false;
  let localServerRttMs = 0;
  let hasServerRttSync = false;

  function clearWsReconnect() {
    if (wsReconnectTimer) {
      clearTimeout(wsReconnectTimer);
      wsReconnectTimer = null;
    }
    wsReconnectAttempts = 0;
  }

  function clearWsKeepalive() {
    if (wsKeepaliveTimer) {
      clearInterval(wsKeepaliveTimer);
      wsKeepaliveTimer = null;
    }
    if (wsProbeTimer) {
      clearTimeout(wsProbeTimer);
      wsProbeTimer = null;
    }
  }

  function clearHelloRetry() {
    if (helloRetryTimer) {
      clearInterval(helloRetryTimer);
      helloRetryTimer = null;
    }
  }

  function wsSend(obj) {
    if (!ws || ws.readyState !== 1) return false;
    try {
      ws.send(JSON.stringify(obj));
      return true;
    } catch (e) {
      return false;
    }
  }

  function createVirtualConn(remotePeerId) {
    return {
      peer: remotePeerId,
      open: true,
      send(msg) {
        if (!this.open) return false;
        return wsSend({ op: 'send', to: remotePeerId, data: msg });
      },
      close() {
        this.open = false;
      }
    };
  }

  function sendWsPingNow() {
    return wsSend({
      op: 'ws_ping',
      t: Date.now(),
      m: Math.round(nowMono() * 10) / 10,
      rtt: localServerRttMs || 0
    });
  }

  function startWsKeepalive() {
    clearWsKeepalive();
    wsLastPongMono = nowMono();
    sendWsPingNow();
    wsKeepaliveTimer = setInterval(() => {
      if (isClosing || !ws || ws.readyState !== 1) return;
      sendWsPingNow();
    }, WS_KEEPALIVE_INTERVAL_MS);
  }

  function startHelloRetryLoop(sendFn) {
    clearHelloRetry();
    let tries = 0;
    helloRetryTimer = setInterval(() => {
      tries += 1;
      if (!activePendingJoin || activePendingJoin.settled || isClosing || tries >= HELLO_MAX_RETRIES) {
        clearHelloRetry();
        return;
      }
      sendFn();
    }, HELLO_RETRY_INTERVAL_MS);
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
      const peerHalf = clamp((buf.meta.pingMs || 0) * 0.5, 0, 70);
      const localHalf = hasServerRttSync ? clamp((localServerRttMs || 0) * 0.5, 0, 70) : 0;
      const oneWayMs = clamp(peerHalf + localHalf, 0, 100);
      const leadSec = clamp((ageMs + oneWayMs) / 1000, 0, MAX_COLLISION_LEAD_MS / 1000);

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
    wsSend({
      op: 'broadcast',
      exclude: excludePeerId || null,
      data: msg
    });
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
      if (serverDirectRelay) return;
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
      const isRacing = lobbyState.phase === 'racing';
      const pings = Object.create(null);
      pings[localPlayerId] = 0;

      for (const [cid, entry] of Array.from(hostClients.entries())) {
        // In lobby, rely on server peer_close (with 25s mobile grace period) rather than timing out app-switchers
        if (isRacing && now - entry.lastSeenMono > PEER_TIMEOUT_MS) {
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
      if (!lobbyState || lobbyState.phase !== 'racing') return;
      // Only enforce silence timeout during active racing; in lobby rely on server host_closed / ROOM_EXPIRED
      if (ws && ws.readyState === 1 && nowMono() - clientLastHostHeardMono > CLIENT_RACE_TIMEOUT_MS) {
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
          if (p && !hasServerRttSync) {
            // Smooth RTT slightly with EMA (legacy fallback when server RTT is unavailable)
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
          if (activePendingJoin === pendingJoin) activePendingJoin = null;
          activeJoinHelloPayload = null;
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
        let oneWayMs = localMe ? (localMe.pingMs || 0) * 0.5 : 0;
        if (hasServerRttSync) {
          const hostP = getPlayerById(lobbyState && lobbyState.hostId);
          const hostHalf = hostP && hostP.pingMs ? hostP.pingMs * 0.5 : 0;
          const localHalf = (localServerRttMs || (localMe && localMe.pingMs) || 0) * 0.5;
          oneWayMs = hostHalf + localHalf;
        }
        const remainingMs = clamp(startAt - hostNow - oneWayMs, 250, (msg.seconds || COUNTDOWN_SECONDS) * 1000);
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
          let oneWayMs = localMe ? (localMe.pingMs || 0) * 0.5 : 0;
          if (hasServerRttSync) {
            const hostP = getPlayerById(lobbyState && lobbyState.hostId);
            const hostHalf = hostP && hostP.pingMs ? hostP.pingMs * 0.5 : 0;
            const localHalf = (localServerRttMs || (localMe && localMe.pingMs) || 0) * 0.5;
            oneWayMs = hostHalf + localHalf;
          }
          clockOffsetMs = msg.hostNowMs + oneWayMs - Date.now();
        }
        safeSend(hostConn, {
          type: 'pong',
          seq: msg.seq,
          clientNowMs: Date.now()
        });
        break;
      }

      case 'pings': {
        if (!hasServerRttSync && lobbyState && msg.pings && typeof msg.pings === 'object') {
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
    clearWsReconnect();
    clearWsKeepalive();
    clearHelloRetry();
    stopLoops();

    if (activePendingJoin && !activePendingJoin.settled) {
      activePendingJoin.settled = true;
      clearTimeout(activePendingJoin.timer);
      activePendingJoin = null;
    } else {
      activePendingJoin = null;
    }
    activeJoinHelloPayload = null;

    if (sendBye) {
      if (role === 'host') {
        broadcastToClients({ type: 'host_bye' });
      } else if (role === 'client' && hostConn) {
        safeSend(hostConn, { type: 'bye' });
      }
      wsSend({ op: 'leave' });
    }

    for (const [, entry] of hostClients.entries()) {
      try { entry.conn.close(); } catch (e) {}
    }
    hostClients.clear();

    if (hostConn) {
      try { hostConn.close(); } catch (e) {}
      hostConn = null;
    }

    if (ws) {
      const oldWs = ws;
      ws = null;
      try {
        oldWs.onopen = null;
        oldWs.onmessage = null;
        oldWs.onerror = null;
        oldWs.onclose = null;
        if (oldWs.readyState === 0 || oldWs.readyState === 1) {
          oldWs.close();
        }
      } catch (e) {}
    }

    wsSession = null;
    clearRemoteBuffers();
    currentSessionId = 0;
    countdownLaunchedSessionId = -1;
    role = 'none';
    localPlayerId = null;
    lobbyState = null;
    clockOffsetMs = 0;
    lastLocalTelemetrySentMono = 0;
    lastHostAiSentMono = 0;
    serverDirectRelay = false;
    localServerRttMs = 0;
    hasServerRttSync = false;
    isClosing = false;
  }

  function handleWsEnvelope(env) {
    if (!env || typeof env !== 'object' || isClosing) return;
    const op = env.op;

    if (op === 'ws_pong') {
      if (wsProbeTimer) {
        clearTimeout(wsProbeTimer);
        wsProbeTimer = null;
      }
      wsLastPongMono = nowMono();
      if (typeof env.m === 'number' && Number.isFinite(env.m)) {
        const sampleRtt = clamp(Math.round(wsLastPongMono - env.m), 1, 9999);
        localServerRttMs = localServerRttMs > 0
          ? Math.round(localServerRttMs * 0.6 + sampleRtt * 0.4)
          : sampleRtt;
      }
      if (env.pings && typeof env.pings === 'object') {
        hasServerRttSync = true;
        if (lobbyState && Array.isArray(lobbyState.players)) {
          for (let i = 0; i < lobbyState.players.length; i++) {
            const p = lobbyState.players[i];
            if (!p) continue;
            if (p.id === localPlayerId && localServerRttMs > 0) {
              p.pingMs = localServerRttMs;
            } else if (typeof env.pings[p.id] === 'number' && env.pings[p.id] > 0) {
              p.pingMs = env.pings[p.id];
            }
            const buf = remoteBuffers.get(p.id);
            if (buf) buf.meta.pingMs = p.pingMs;
          }
        }
      }
      return;
    }

    if (op === 't') {
      const remoteId = env.from;
      if (!remoteId || remoteId === localPlayerId || env.p === undefined || env.p === null) return;
      if (role === 'host') {
        const entry = hostClients.get(remoteId);
        if (entry) entry.lastSeenMono = nowMono();
      } else if (role === 'client' && lobbyState && remoteId === lobbyState.hostId) {
        clientLastHostHeardMono = nowMono();
      }
      const pkt = unpackTelemetry(remoteId, env.p);
      const p = getPlayerById(remoteId);
      if (role === 'host') {
        const prev = hostLatestTelemetry.get(remoteId);
        if (prev && prev.seq > 0 && pkt.seq > 0 && pkt.seq <= prev.seq && (prev.seq - pkt.seq) < 200) {
          return;
        }
        hostLatestTelemetry.set(remoteId, pkt);
        if (p) {
          if (pkt.lap > 1 && pkt.lap - 1 > p.lapsCompleted) {
            p.lapsCompleted = pkt.lap - 1;
          }
          if (pkt.bestLap !== null && (p.bestLap === null || pkt.bestLap < p.bestLap)) {
            p.bestLap = pkt.bestLap;
          }
        }
      }
      pushRemoteSample(remoteId, pkt, p ? {
        name: p.name,
        carId: p.carId,
        paintHex: p.paintHex,
        isAi: false,
        slotIndex: p.slotIndex,
        pingMs: p.pingMs
      } : { isAi: false });
      return;
    }

    if (op === 'at') {
      if (role !== 'client' || !Array.isArray(env.a)) return;
      clientLastHostHeardMono = nowMono();
      for (let i = 0; i < env.a.length; i++) {
        const ai = unpackAiState(env.a[i], i);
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
      return;
    }

    if (op === 'peer_open') {
      // Wait for client 'hello' message before registering in hostClients/lobbyState
      return;
    }

    if (op === 'peer_close') {
      if (role === 'host' && env.peerId) {
        handleHostClientDisconnect(env.peerId, env.reason || 'closed');
      }
      return;
    }

    if (op === 'host_closed') {
      clearHelloRetry();
      const msg = env.reason === 'host_left'
        ? '호스트가 방을 나갔습니다.'
        : '호스트와의 연결이 종료되었습니다.';
      if (activePendingJoin && !activePendingJoin.settled) {
        const pj = activePendingJoin;
        activePendingJoin = null;
        pj.settled = true;
        clearTimeout(pj.timer);
        const err = new Error(msg);
        emit('error', { code: 'HOST_CLOSED', message: msg });
        cleanupSession(false);
        pj.reject(err);
      } else if (role === 'client') {
        handleClientHostLost(env.reason || 'host_disconnected', msg);
      }
      return;
    }

    if (op === 'msg') {
      const data = env.data;
      if (!data || typeof data !== 'object') return;
      if (role === 'host') {
        const remoteId = env.from;
        if (!remoteId) return;
        const entry = hostClients.get(remoteId);
        if (entry) {
          entry.lastSeenMono = nowMono();
        }
        const conn = entry ? entry.conn : createVirtualConn(remoteId);
        handleHostMessage(conn, remoteId, data);
      } else if (role === 'client') {
        handleClientMessage(data, activePendingJoin);
      }
      return;
    }

    if (op === 'reclaimed') {
      clearWsReconnect();
      serverDirectRelay = !!env.directRelay;
      if (typeof env.serverNowMs === 'number') {
        wsLastPongMono = nowMono();
      }
      if (role === 'host') {
        const wakeNow = nowMono();
        for (const entry of hostClients.values()) {
          entry.lastSeenMono = wakeNow;
        }
        if (lobbyState && lobbyState.phase === 'lobby') {
          broadcastLobbyState();
        }
      } else if (role === 'client') {
        clientLastHostHeardMono = nowMono();
        if (hostConn) hostConn.open = true;
        if (activePendingJoin && !activePendingJoin.settled && activeJoinHelloPayload && hostConn) {
          safeSend(hostConn, activeJoinHelloPayload);
        }
      }
      return;
    }

    if (op === 'error') {
      const errCode = env.code || 'SERVER_ERROR';
      const errMsg = env.message || '서버 연결 오류가 발생했습니다.';
      if (activePendingJoin && !activePendingJoin.settled) {
        const pj = activePendingJoin;
        activePendingJoin = null;
        clearHelloRetry();
        pj.settled = true;
        clearTimeout(pj.timer);
        emit('error', { code: errCode, message: errMsg });
        cleanupSession(false);
        pj.reject(new Error(errMsg));
        return;
      }
      if (errCode === 'ROOM_EXPIRED') {
        if (role === 'client') {
          handleClientHostLost('room_expired', errMsg);
        } else if (role === 'host') {
          const toast = { type: 'system', senderId: 'system', senderName: 'SYSTEM', text: errMsg };
          cleanupSession(false);
          emit('chatOrToast', toast);
          emit('disconnect', { reason: 'room_expired', isHost: true, message: errMsg });
        }
        return;
      }
      emit('error', { code: errCode, message: errMsg });
    }
  }

  function reconnectWsNow() {
    if (isClosing || role === 'none' || !wsSession) return;
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
    if (wsReconnectTimer) {
      clearTimeout(wsReconnectTimer);
      wsReconnectTimer = null;
    }

    let sock;
    try {
      sock = new WebSocket(getMpWsUrl());
    } catch (e) {
      scheduleWsReconnect();
      return;
    }
    ws = sock;

    sock.onopen = () => {
      if (isClosing || ws !== sock || !wsSession) {
        try { sock.close(); } catch (e) {}
        return;
      }
      startWsKeepalive();
      wsSend({
        op: 'reclaim',
        roomCode: wsSession.roomCode,
        peerId: wsSession.peerId,
        token: wsSession.token,
        role: wsSession.role
      });
    };

    sock.onmessage = (ev) => {
      if (isClosing || ws !== sock) return;
      let env = null;
      try { env = JSON.parse(ev.data); } catch (e) { return; }
      handleWsEnvelope(env);
    };

    sock.onerror = () => {
      // onclose handles retry scheduling
    };

    sock.onclose = () => {
      if (isClosing || ws !== sock) return;
      ws = null;
      clearWsKeepalive();
      if (role !== 'none' && wsSession) {
        scheduleWsReconnect();
      }
    };
  }

  function scheduleWsReconnect() {
    if (isClosing || role === 'none' || !wsSession) return;
    if (wsReconnectTimer) return;
    if (wsReconnectAttempts >= WS_RECONNECT_DELAYS_MS.length && wsReconnectAttempts >= WS_MAX_RECONNECT_ATTEMPTS) {
      if (role === 'client') {
        handleClientHostLost('reconnect_failed', '서버 연결이 끊어졌습니다. 네트워크를 확인해 주세요.');
      } else if (role === 'host') {
        const msg = '서버와의 연결이 끊어졌습니다.';
        const toast = { type: 'system', senderId: 'system', senderName: 'SYSTEM', text: msg };
        cleanupSession(false);
        emit('chatOrToast', toast);
        emit('disconnect', { reason: 'reconnect_failed', isHost: true, message: msg });
      }
      return;
    }
    const delay = WS_RECONNECT_DELAYS_MS[Math.min(wsReconnectAttempts, WS_RECONNECT_DELAYS_MS.length - 1)];
    wsReconnectAttempts += 1;
    wsReconnectTimer = setTimeout(() => {
      wsReconnectTimer = null;
      reconnectWsNow();
    }, delay);
  }

  function probeOrReconnectWs() {
    if (isClosing || role === 'none' || !wsSession) return;
    if (!ws || ws.readyState === 2 || ws.readyState === 3) {
      clearWsReconnect();
      reconnectWsNow();
      return;
    }
    if (ws.readyState === 1) {
      if (wsProbeTimer) clearTimeout(wsProbeTimer);
      const sentOk = sendWsPingNow();
      if (!sentOk) {
        clearWsReconnect();
        reconnectWsNow();
        return;
      }
      const probeSock = ws;
      wsProbeTimer = setTimeout(() => {
        wsProbeTimer = null;
        if (isClosing || role === 'none' || !wsSession || ws !== probeSock) return;
        // Classic iOS Safari frozen socket: force close and immediately reclaim
        try {
          probeSock.onclose = null;
          probeSock.onerror = null;
          probeSock.onmessage = null;
          probeSock.close();
        } catch (e) {}
        ws = null;
        clearWsKeepalive();
        clearWsReconnect();
        reconnectWsNow();
      }, WS_PROBE_TIMEOUT_MS);
    }
  }

  // Mobile lifecycle recovery: immediately reclaim WebSocket after returning from KakaoTalk / background
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('beforeunload', () => {
      if (role !== 'none') {
        cleanupSession(true);
      }
    });
    window.addEventListener('online', () => {
      if (role !== 'none' && wsSession) probeOrReconnectWs();
    });
    window.addEventListener('pageshow', (e) => {
      if (e && e.persisted && role !== 'none' && wsSession) probeOrReconnectWs();
    });
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && role !== 'none' && wsSession) {
        probeOrReconnectWs();
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Public API: Room Creation & Joining (Cloud Run WebSocket Relay)
  // ---------------------------------------------------------------------------
  async function createRoom(options) {
    const opts = options || {};
    cleanupSession(true);

    if (typeof WebSocket !== 'function') {
      const err = new Error('이 브라우저는 실시간 멀티플레이(WebSocket)를 지원하지 않습니다.');
      emit('error', { code: 'WS_UNSUPPORTED', message: err.message });
      throw err;
    }

    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          const err = new Error('멀티플레이 서버 연결 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.');
          emit('error', { code: 'CREATE_TIMEOUT', message: err.message });
          cleanupSession(false);
          reject(err);
        }
      }, JOIN_TIMEOUT_MS);

      let sock;
      try {
        sock = new WebSocket(getMpWsUrl());
      } catch (e) {
        settled = true;
        clearTimeout(timer);
        const err = new Error('멀티플레이 서버에 연결할 수 없습니다.');
        emit('error', { code: 'CREATE_ROOM_FAILED', message: err.message, detail: e });
        reject(err);
        return;
      }
      ws = sock;

      sock.onopen = () => {
        if (settled || isClosing || ws !== sock) return;
        wsSend({ op: 'create' });
      };

      sock.onmessage = (ev) => {
        if (isClosing || ws !== sock) return;
        let env = null;
        try { env = JSON.parse(ev.data); } catch (e) { return; }

        if (!settled) {
          if (env.op === 'created') {
            settled = true;
            clearTimeout(timer);
            const roomCode = env.roomCode;
            const peerId = env.peerId;
            role = 'host';
            localPlayerId = peerId;
            serverDirectRelay = !!env.directRelay;
            wsSession = {
              roomCode: roomCode,
              peerId: peerId,
              token: env.token,
              role: 'host',
              hostPeerId: peerId
            };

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

            startWsKeepalive();
            startHostLoops();

            const snapshot = cloneState(lobbyState);
            emit('stateChange', snapshot);
            resolve({ roomCode: roomCode, playerId: peerId, state: snapshot });
            return;
          }
          if (env.op === 'error') {
            settled = true;
            clearTimeout(timer);
            const msg = env.message || '방 생성에 실패했습니다.';
            emit('error', { code: env.code || 'CREATE_ROOM_FAILED', message: msg });
            cleanupSession(false);
            reject(new Error(msg));
            return;
          }
        }

        handleWsEnvelope(env);
      };

      sock.onerror = () => {
        if (!settled && !isClosing && ws === sock) {
          settled = true;
          clearTimeout(timer);
          const err = new Error('멀티플레이 서버에 연결할 수 없습니다. 네트워크 상태를 확인해 주세요.');
          emit('error', { code: 'CREATE_ROOM_FAILED', message: err.message });
          cleanupSession(false);
          reject(err);
        }
      };

      sock.onclose = () => {
        if (isClosing || ws !== sock) return;
        ws = null;
        clearWsKeepalive();
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          const err = new Error('멀티플레이 서버와의 연결이 닫혔습니다.');
          emit('error', { code: 'CREATE_ROOM_FAILED', message: err.message });
          cleanupSession(false);
          reject(err);
          return;
        }
        if (role === 'host' && wsSession) {
          scheduleWsReconnect();
        }
      };
    });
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

    if (typeof WebSocket !== 'function') {
      const err = new Error('이 브라우저는 실시간 멀티플레이(WebSocket)를 지원하지 않습니다.');
      emit('error', { code: 'WS_UNSUPPORTED', message: err.message });
      throw err;
    }

    const clientId = generateClientId();

    return new Promise((resolve, reject) => {
      let wsOpened = false;
      let joinedRoom = false;

      const pendingJoin = {
        settled: false,
        resolve: resolve,
        reject: reject,
        timer: setTimeout(() => {
          if (!pendingJoin.settled) {
            pendingJoin.settled = true;
            activePendingJoin = null;
            clearHelloRetry();
            let errCode = 'JOIN_TIMEOUT';
            let errMsg = '방에 연결할 수 없습니다. 방 코드를 확인해 주세요.';
            if (!wsOpened) {
              errCode = 'SIGNALING_TIMEOUT';
              errMsg = '멀티플레이 서버 연결이 지연되고 있습니다. 네트워크 상태를 확인 후 다시 시도해 주세요.';
            } else if (joinedRoom) {
              errCode = 'HANDSHAKE_TIMEOUT';
              errMsg = '호스트 응답이 지연되고 있습니다. 호스트가 방 화면으로 돌아왔는지 확인해 주세요.';
            }
            const err = new Error(errMsg);
            emit('error', { code: errCode, message: err.message });
            cleanupSession(false);
            reject(err);
          }
        }, JOIN_TIMEOUT_MS)
      };
      activePendingJoin = pendingJoin;

      activeJoinHelloPayload = {
        type: 'hello',
        name: sanitizeName(opts.name, 'PLAYER'),
        carId: opts.carId || 'gtr',
        paintHex: sanitizeHex(opts.paintHex, '#38bdf8')
      };

      const sendHello = () => {
        if (pendingJoin.settled || isClosing || !hostConn || !hostConn.open) return;
        safeSend(hostConn, activeJoinHelloPayload);
      };

      let sock;
      try {
        sock = new WebSocket(getMpWsUrl());
      } catch (e) {
        pendingJoin.settled = true;
        activePendingJoin = null;
        clearTimeout(pendingJoin.timer);
        const err = new Error('멀티플레이 서버에 연결할 수 없습니다.');
        emit('error', { code: 'WS_CONNECT_FAILED', message: err.message, detail: e });
        cleanupSession(false);
        reject(err);
        return;
      }
      ws = sock;
      role = 'client';
      localPlayerId = clientId;

      sock.onopen = () => {
        if (isClosing || ws !== sock || pendingJoin.settled) return;
        wsOpened = true;
        wsSend({ op: 'join', roomCode: code, peerId: clientId });
      };

      sock.onmessage = (ev) => {
        if (isClosing || ws !== sock) return;
        let env = null;
        try { env = JSON.parse(ev.data); } catch (e) { return; }

        if (env.op === 'joined' && !joinedRoom) {
          joinedRoom = true;
          role = 'client';
          localPlayerId = env.peerId || clientId;
          serverDirectRelay = !!env.directRelay;
          wsSession = {
            roomCode: env.roomCode || code,
            peerId: localPlayerId,
            token: env.token,
            role: 'client',
            hostPeerId: env.hostId || (PEER_PREFIX + code)
          };
          hostConn = createVirtualConn(wsSession.hostPeerId);
          startWsKeepalive();
          startClientHeartbeatWatch();
          sendHello();
          startHelloRetryLoop(sendHello);
          return;
        }

        handleWsEnvelope(env);
      };

      sock.onerror = () => {
        if (!pendingJoin.settled && !joinedRoom && !isClosing && ws === sock) {
          clearHelloRetry();
          pendingJoin.settled = true;
          activePendingJoin = null;
          clearTimeout(pendingJoin.timer);
          const err = new Error('멀티플레이 서버에 연결할 수 없습니다. 네트워크 상태를 확인해 주세요.');
          emit('error', { code: 'WS_CONNECT_FAILED', message: err.message });
          cleanupSession(false);
          reject(err);
        }
      };

      sock.onclose = () => {
        if (isClosing || ws !== sock) return;
        ws = null;
        clearWsKeepalive();
        if (!joinedRoom && !pendingJoin.settled) {
          clearHelloRetry();
          pendingJoin.settled = true;
          activePendingJoin = null;
          clearTimeout(pendingJoin.timer);
          const err = new Error('멀티플레이 서버와의 연결이 닫혔습니다.');
          emit('error', { code: 'HOST_CLOSED', message: err.message });
          cleanupSession(false);
          reject(err);
          return;
        }
        if (role === 'client' && wsSession) {
          scheduleWsReconnect();
        }
      };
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
      if (serverDirectRelay && hostClients.size > 0) {
        return wsSend({ op: 'telem', p: encodeCompactTelemetry(pkt) });
      }
      return true;
    }

    if (role === 'client') {
      if (serverDirectRelay && ws && ws.readyState === 1) {
        return wsSend({ op: 'telem', p: encodeCompactTelemetry(pkt) });
      }
      if (hostConn && hostConn.open) {
        return safeSend(hostConn, { type: 'telemetry', data: pkt });
      }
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
    if (serverDirectRelay && hostClients.size > 0 && lobbyState.fillAi) {
      wsSend({ op: 'ai_telem', a: packed.map(encodeCompactAiState) });
    }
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
    if (role === 'host') return !!(ws && ws.readyState === 1 && lobbyState);
    if (role === 'client') return !!(ws && ws.readyState === 1 && hostConn && hostConn.open && lobbyState);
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
    if (hasServerRttSync && localServerRttMs > 0) {
      rttSum = localServerRttMs;
      rttCount = 1;
    } else if (role === 'client') {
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
