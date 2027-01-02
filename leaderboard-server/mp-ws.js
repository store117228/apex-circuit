'use strict';

const crypto = require('crypto');

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const WS_PATH = '/ws/mp';
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'apex-circuit-mp-';
const MAX_FRAME_BYTES = 65536;
const MAX_RECV_BUF_BYTES = 131072;
const MAX_BACKPRESSURE_BYTES = 65536;
const MAX_ROOMS = 200;
const MAX_CLIENTS_PER_ROOM = 8;
const HOST_GRACE_MS = 60 * 1000;
const CLIENT_GRACE_MS = 25 * 1000;
const ROOM_IDLE_MS = 30 * 60 * 1000;
const KEEPALIVE_INTERVAL_MS = 20 * 1000;
const SOCKET_STALE_MS = 50 * 1000;
const REAPER_INTERVAL_MS = 60 * 1000;
const CONTROL_QUEUE_MAX = 32;

const CONTROL_TYPES = new Set([
  'hello',
  'welcome',
  'reject',
  'lobby_state',
  'player_update',
  'session_prepare',
  'scene_ready',
  'countdown_start',
  'race_start',
  'race_finish',
  'race_finish_event',
  'back_to_lobby',
  'collision_event',
  'chat',
  'toast',
  'bye',
  'host_bye',
]);

function randomChars(alphabet, len) {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

function normalizeRoomCode(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

function sanitizeClientPeerId(raw) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim();
  if (/^[a-zA-Z0-9_-]{4,64}$/.test(cleaned)) return cleaned;
  return '';
}

function encodeFrame(opcode, payloadBuf) {
  const payload = Buffer.isBuffer(payloadBuf) ? payloadBuf : Buffer.alloc(0);
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len <= 65535) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeUInt32BE(0, 2);
    header.writeUInt32BE(len, 6);
  }
  return len > 0 ? Buffer.concat([header, payload]) : header;
}

function encodeTextFrame(text) {
  return encodeFrame(0x1, Buffer.from(String(text), 'utf8'));
}

function encodeCloseFrame(code) {
  if (!code) return encodeFrame(0x8, Buffer.alloc(0));
  const payload = Buffer.allocUnsafe(2);
  payload.writeUInt16BE(code, 0);
  return encodeFrame(0x8, payload);
}

function pushQueued(queue, envelope) {
  if (!Array.isArray(queue)) return;
  if (queue.length >= CONTROL_QUEUE_MAX) {
    queue.shift();
  }
  queue.push(envelope);
}

function createWsConnection(socket, head, handlers) {
  const ws = {
    socket,
    isOpen: true,
    lastActivityAt: Date.now(),
    meta: null,
    sendFrame(frameBuf, droppable) {
      if (!ws.isOpen || socket.destroyed || !socket.writable) return false;
      if (droppable && socket.writableLength > MAX_BACKPRESSURE_BYTES) return false;
      try {
        socket.write(frameBuf);
        return true;
      } catch (_) {
        return false;
      }
    },
    sendJson(obj, droppable) {
      if (!ws.isOpen || socket.destroyed || !socket.writable) return false;
      if (droppable && socket.writableLength > MAX_BACKPRESSURE_BYTES) return false;
      let raw;
      try {
        raw = JSON.stringify(obj);
      } catch (_) {
        return false;
      }
      return ws.sendFrame(encodeTextFrame(raw), droppable);
    },
    sendPing() {
      return ws.sendFrame(encodeFrame(0x9, Buffer.alloc(0)), false);
    },
    close(code) {
      if (!ws.isOpen) return;
      ws.isOpen = false;
      try {
        if (!socket.destroyed && socket.writable) {
          socket.end(encodeCloseFrame(code));
        }
      } catch (_) {
        try { socket.destroy(); } catch (__) {}
      }
    },
    destroy() {
      ws.isOpen = false;
      try { socket.destroy(); } catch (_) {}
    },
  };

  let recvBuf = Buffer.alloc(0);
  let fragOpcode = 0;
  let fragChunks = [];
  let fragBytes = 0;
  let closedNotified = false;

  const notifyClose = () => {
    if (closedNotified) return;
    closedNotified = true;
    ws.isOpen = false;
    if (handlers.onClose) handlers.onClose(ws);
  };

  const failProtocol = (code) => {
    if (ws.isOpen && !socket.destroyed && socket.writable) {
      try { socket.end(encodeCloseFrame(code)); } catch (_) {}
    }
    ws.destroy();
    notifyClose();
  };

  const parseBuffer = () => {
    while (recvBuf.length >= 2) {
      const b0 = recvBuf[0];
      const b1 = recvBuf[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (recvBuf.length < 4) return;
        payloadLen = recvBuf.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (recvBuf.length < 10) return;
        const hi = recvBuf.readUInt32BE(2);
        const lo = recvBuf.readUInt32BE(6);
        if (hi !== 0 || lo > MAX_FRAME_BYTES) {
          failProtocol(1009);
          return;
        }
        payloadLen = lo;
        offset = 10;
      }

      if (payloadLen > MAX_FRAME_BYTES) {
        failProtocol(1009);
        return;
      }

      const maskLen = masked ? 4 : 0;
      const frameEnd = offset + maskLen + payloadLen;
      if (recvBuf.length < frameEnd) return;

      let payload;
      if (masked) {
        const maskKey = recvBuf.subarray(offset, offset + 4);
        const raw = recvBuf.subarray(offset + 4, frameEnd);
        payload = Buffer.allocUnsafe(payloadLen);
        for (let i = 0; i < payloadLen; i++) {
          payload[i] = raw[i] ^ maskKey[i & 3];
        }
      } else {
        payload = Buffer.from(recvBuf.subarray(offset, frameEnd));
      }

      recvBuf = recvBuf.subarray(frameEnd);
      ws.lastActivityAt = Date.now();

      // Control frames may be interleaved between fragmented data frames
      if (opcode === 0x8) {
        ws.close(1000);
        notifyClose();
        return;
      }
      if (opcode === 0x9) {
        const pongPayload = payload.length > 125 ? payload.subarray(0, 125) : payload;
        ws.sendFrame(encodeFrame(0xA, pongPayload), false);
        continue;
      }
      if (opcode === 0xA) {
        continue;
      }

      if (opcode === 0x1 || opcode === 0x0) {
        if (opcode === 0x1) {
          fragOpcode = 0x1;
          fragChunks = [];
          fragBytes = 0;
        } else if (fragOpcode !== 0x1) {
          // Unexpected continuation frame
          continue;
        }
        fragBytes += payload.length;
        if (fragBytes > MAX_FRAME_BYTES) {
          failProtocol(1009);
          return;
        }
        if (payload.length > 0) fragChunks.push(payload);
        if (fin) {
          const full = fragChunks.length === 1 ? fragChunks[0] : Buffer.concat(fragChunks);
          fragOpcode = 0;
          fragChunks = [];
          fragBytes = 0;
          let obj = null;
          try {
            obj = JSON.parse(full.toString('utf8'));
          } catch (_) {
            obj = null;
          }
          if (obj && typeof obj === 'object' && handlers.onJson) {
            handlers.onJson(ws, obj);
          }
        }
      }
    }
  };

  socket.on('data', (chunk) => {
    if (!ws.isOpen) return;
    recvBuf = recvBuf.length > 0 ? Buffer.concat([recvBuf, chunk]) : chunk;
    if (recvBuf.length > MAX_RECV_BUF_BYTES) {
      failProtocol(1009);
      return;
    }
    parseBuffer();
  });

  socket.on('close', notifyClose);
  socket.on('end', notifyClose);
  socket.on('error', () => {
    ws.destroy();
    notifyClose();
  });

  if (head && head.length > 0) {
    recvBuf = Buffer.from(head);
    if (recvBuf.length > MAX_RECV_BUF_BYTES) {
      failProtocol(1009);
    } else {
      parseBuffer();
    }
  }

  return ws;
}

function attachMpWebSocket(httpServer) {
  const rooms = new Map();
  const activeSockets = new Set();

  const clearRoomTimers = (room) => {
    if (room.hostGraceTimer) {
      clearTimeout(room.hostGraceTimer);
      room.hostGraceTimer = null;
    }
    for (const c of room.clients.values()) {
      if (c.graceTimer) {
        clearTimeout(c.graceTimer);
        c.graceTimer = null;
      }
    }
  };

  const closeAndDeleteRoom = (room, reason) => {
    clearRoomTimers(room);
    const notice = encodeTextFrame(JSON.stringify({
      op: 'host_closed',
      reason: reason || 'host_left',
    }));
    for (const c of room.clients.values()) {
      if (c.ws && c.ws.isOpen) {
        c.ws.sendFrame(notice, false);
        c.ws.meta = null;
      }
    }
    room.clients.clear();
    if (room.hostWs) {
      room.hostWs.meta = null;
      room.hostWs = null;
    }
    rooms.delete(room.code);
  };

  const deliverToHost = (room, env, isControl, droppable) => {
    if (room.hostWs && room.hostWs.isOpen) {
      return room.hostWs.sendJson(env, droppable);
    }
    if (isControl) {
      pushQueued(room.pendingToHost, env);
    }
    return false;
  };

  const deliverToClient = (client, env, isControl, droppable) => {
    if (client.ws && client.ws.isOpen) {
      return client.ws.sendJson(env, droppable);
    }
    if (isControl) {
      pushQueued(client.pendingToClient, env);
    }
    return false;
  };

  const detachSocket = (ws, intentional) => {
    const meta = ws.meta;
    if (!meta || meta.replaced) return;
    ws.meta = null;

    const room = rooms.get(meta.roomCode);
    if (!room) return;
    room.lastActivityAt = Date.now();

    if (meta.role === 'host') {
      if (room.hostWs !== ws) return;
      if (intentional) {
        closeAndDeleteRoom(room, 'host_left');
      } else {
        room.hostWs = null;
        if (room.hostGraceTimer) clearTimeout(room.hostGraceTimer);
        room.hostGraceTimer = setTimeout(() => {
          room.hostGraceTimer = null;
          if (!room.hostWs && rooms.get(room.code) === room) {
            closeAndDeleteRoom(room, 'host_timeout');
          }
        }, HOST_GRACE_MS);
        if (typeof room.hostGraceTimer.unref === 'function') room.hostGraceTimer.unref();
      }
      return;
    }

    const client = room.clients.get(meta.peerId);
    if (!client || client.ws !== ws) return;

    if (intentional) {
      if (client.graceTimer) {
        clearTimeout(client.graceTimer);
        client.graceTimer = null;
      }
      room.clients.delete(meta.peerId);
      deliverToHost(room, { op: 'peer_close', peerId: meta.peerId, reason: 'leave' }, true, false);
    } else {
      client.ws = null;
      if (client.graceTimer) clearTimeout(client.graceTimer);
      client.graceTimer = setTimeout(() => {
        client.graceTimer = null;
        const cur = room.clients.get(meta.peerId);
        if (cur === client && !cur.ws && rooms.get(room.code) === room) {
          room.clients.delete(meta.peerId);
          deliverToHost(room, { op: 'peer_close', peerId: meta.peerId, reason: 'timeout' }, true, false);
        }
      }, CLIENT_GRACE_MS);
      if (typeof client.graceTimer.unref === 'function') client.graceTimer.unref();
    }
  };

  const reapIdleRooms = () => {
    const now = Date.now();
    for (const room of Array.from(rooms.values())) {
      if (now - room.lastActivityAt > ROOM_IDLE_MS) {
        closeAndDeleteRoom(room, 'idle_timeout');
      }
    }
  };

  const allocateRoomCode = (preferred) => {
    const clean = normalizeRoomCode(preferred);
    if (clean.length === 6 && !rooms.has(clean)) return clean;
    for (let i = 0; i < 40; i++) {
      const code = randomChars(ROOM_CODE_ALPHABET, 6);
      if (!rooms.has(code)) return code;
    }
    return null;
  };

  const handleJson = (ws, msg) => {
    const op = msg.op;
    if (op === 'ws_ping') {
      const resp = { op: 'ws_pong', t: msg.t || Date.now(), serverNowMs: Date.now() };
      if (typeof msg.m === 'number' && Number.isFinite(msg.m)) {
        resp.m = msg.m;
      }
      if (ws.meta) {
        const room = rooms.get(ws.meta.roomCode);
        if (room) {
          room.lastActivityAt = Date.now();
          if (typeof msg.rtt === 'number' && Number.isFinite(msg.rtt) && msg.rtt > 0) {
            const clampedRtt = Math.max(1, Math.min(9999, Math.round(msg.rtt)));
            if (ws.meta.role === 'host') {
              room.hostRttMs = clampedRtt;
            } else {
              const c = room.clients.get(ws.meta.peerId);
              if (c) c.rttMs = clampedRtt;
            }
          }
          const pings = Object.create(null);
          pings[room.hostId] = room.hostRttMs || 0;
          for (const [cid, c] of room.clients.entries()) {
            pings[cid] = c.rttMs || 0;
          }
          resp.pings = pings;
        }
      }
      ws.sendJson(resp, false);
      return;
    }

    if (op === 'create') {
      if (rooms.size >= MAX_ROOMS) reapIdleRooms();
      if (rooms.size >= MAX_ROOMS) {
        ws.sendJson({
          op: 'error',
          code: 'SERVER_FULL',
          message: '현재 서버 방이 가득 찼습니다. 잠시 후 다시 시도해 주세요.',
        }, false);
        return;
      }
      detachSocket(ws, true);
      const roomCode = allocateRoomCode(msg.roomCode);
      if (!roomCode) {
        ws.sendJson({
          op: 'error',
          code: 'SERVER_FULL',
          message: '고유한 방 코드를 생성하지 못했습니다. 잠시 후 다시 시도해 주세요.',
        }, false);
        return;
      }
      const hostId = PEER_PREFIX + roomCode;
      const hostToken = crypto.randomBytes(16).toString('hex');
      const now = Date.now();
      const room = {
        code: roomCode,
        hostId,
        hostToken,
        hostWs: ws,
        hostRttMs: 0,
        hostGraceTimer: null,
        pendingToHost: [],
        clients: new Map(),
        createdAt: now,
        lastActivityAt: now,
      };
      rooms.set(roomCode, room);
      ws.meta = { roomCode, peerId: hostId, role: 'host', replaced: false };
      ws.sendJson({
        op: 'created',
        roomCode,
        peerId: hostId,
        token: hostToken,
        directRelay: true,
        serverNowMs: now,
      }, false);
      return;
    }

    if (op === 'join') {
      const code = normalizeRoomCode(msg.roomCode);
      const room = rooms.get(code);
      if (!room) {
        ws.sendJson({
          op: 'error',
          code: 'ROOM_NOT_FOUND',
          message: '해당 방 코드(' + code + ')를 찾을 수 없습니다.',
        }, false);
        return;
      }
      if (room.clients.size >= MAX_CLIENTS_PER_ROOM) {
        ws.sendJson({
          op: 'error',
          code: 'ROOM_FULL',
          message: '방이 가득 찼습니다.',
        }, false);
        return;
      }
      detachSocket(ws, true);

      let clientId = sanitizeClientPeerId(msg.peerId);
      if (!clientId || clientId === room.hostId || room.clients.has(clientId)) {
        clientId = PEER_PREFIX + 'c-' + randomChars(ROOM_CODE_ALPHABET.toLowerCase(), 8);
      }
      const token = crypto.randomBytes(16).toString('hex');
      const now = Date.now();
      room.lastActivityAt = now;

      const client = {
        peerId: clientId,
        token,
        ws,
        rttMs: 0,
        graceTimer: null,
        pendingToClient: [],
      };
      room.clients.set(clientId, client);
      ws.meta = { roomCode: code, peerId: clientId, role: 'client', replaced: false };

      ws.sendJson({
        op: 'joined',
        roomCode: code,
        hostId: room.hostId,
        peerId: clientId,
        token,
        hostOnline: !!(room.hostWs && room.hostWs.isOpen),
        directRelay: true,
        serverNowMs: now,
      }, false);

      deliverToHost(room, { op: 'peer_open', peerId: clientId }, true, false);
      return;
    }

    if (op === 'reclaim') {
      const code = normalizeRoomCode(msg.roomCode);
      const room = rooms.get(code);
      if (!room) {
        ws.sendJson({
          op: 'error',
          code: 'ROOM_EXPIRED',
          message: '방이 이미 종료되었습니다.',
        }, false);
        return;
      }
      const now = Date.now();
      if (msg.role === 'host') {
        if (msg.token !== room.hostToken || msg.peerId !== room.hostId) {
          ws.sendJson({
            op: 'error',
            code: 'ROOM_EXPIRED',
            message: '호스트 인증이 만료되었습니다.',
          }, false);
          return;
        }
        if (room.hostGraceTimer) {
          clearTimeout(room.hostGraceTimer);
          room.hostGraceTimer = null;
        }
        if (room.hostWs && room.hostWs !== ws) {
          const oldWs = room.hostWs;
          if (oldWs.meta) oldWs.meta.replaced = true;
          oldWs.close(1000);
        }
        room.hostWs = ws;
        room.lastActivityAt = now;
        ws.meta = { roomCode: code, peerId: room.hostId, role: 'host', replaced: false };
        ws.sendJson({
          op: 'reclaimed',
          roomCode: code,
          peerId: room.hostId,
          role: 'host',
          activeClients: Array.from(room.clients.keys()),
          directRelay: true,
          serverNowMs: now,
        }, false);
        if (room.pendingToHost.length > 0) {
          const queued = room.pendingToHost.splice(0, room.pendingToHost.length);
          for (let i = 0; i < queued.length; i++) {
            ws.sendJson(queued[i], false);
          }
        }
        return;
      }

      const client = room.clients.get(msg.peerId);
      if (!client || msg.token !== client.token) {
        ws.sendJson({
          op: 'error',
          code: 'ROOM_EXPIRED',
          message: '세션이 만료되었습니다. 방에 다시 참가해 주세요.',
        }, false);
        return;
      }
      if (client.graceTimer) {
        clearTimeout(client.graceTimer);
        client.graceTimer = null;
      }
      if (client.ws && client.ws !== ws) {
        const oldWs = client.ws;
        if (oldWs.meta) oldWs.meta.replaced = true;
        oldWs.close(1000);
      }
      client.ws = ws;
      room.lastActivityAt = now;
      ws.meta = { roomCode: code, peerId: client.peerId, role: 'client', replaced: false };
      ws.sendJson({
        op: 'reclaimed',
        roomCode: code,
        peerId: client.peerId,
        role: 'client',
        hostId: room.hostId,
        hostOnline: !!(room.hostWs && room.hostWs.isOpen),
        directRelay: true,
        serverNowMs: now,
      }, false);
      if (client.pendingToClient.length > 0) {
        const queued = client.pendingToClient.splice(0, client.pendingToClient.length);
        for (let i = 0; i < queued.length; i++) {
          ws.sendJson(queued[i], false);
        }
      }
      return;
    }

    if (op === 'send') {
      const meta = ws.meta;
      if (!meta || !msg.data || typeof msg.data !== 'object') return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      room.lastActivityAt = Date.now();

      const isControl = CONTROL_TYPES.has(msg.data.type);
      const droppable = !isControl;

      if (meta.role === 'host') {
        const target = room.clients.get(msg.to);
        if (!target) return;
        deliverToClient(target, { op: 'msg', from: room.hostId, data: msg.data }, isControl, droppable);
      } else {
        deliverToHost(room, { op: 'msg', from: meta.peerId, data: msg.data }, isControl, droppable);
      }
      return;
    }

    if (op === 'broadcast') {
      const meta = ws.meta;
      if (!meta || meta.role !== 'host' || !msg.data || typeof msg.data !== 'object') return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      room.lastActivityAt = Date.now();

      const isControl = CONTROL_TYPES.has(msg.data.type);
      const droppable = !isControl;
      const env = { op: 'msg', from: room.hostId, data: msg.data };
      let frame = null;
      try {
        frame = encodeTextFrame(JSON.stringify(env));
      } catch (_) {
        return;
      }

      const exclude = typeof msg.exclude === 'string' && msg.exclude ? msg.exclude : null;
      for (const [cid, client] of room.clients.entries()) {
        if (exclude && cid === exclude) continue;
        if (client.ws && client.ws.isOpen) {
          client.ws.sendFrame(frame, droppable);
        } else if (isControl) {
          pushQueued(client.pendingToClient, env);
        }
      }
      return;
    }

    if (op === 'telem') {
      const meta = ws.meta;
      if (!meta || msg.p === undefined || msg.p === null) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      room.lastActivityAt = Date.now();

      let frame = null;
      try {
        frame = encodeTextFrame(JSON.stringify({ op: 't', from: meta.peerId, p: msg.p }));
      } catch (_) {
        return;
      }

      if (meta.role !== 'host' && room.hostWs && room.hostWs.isOpen) {
        room.hostWs.sendFrame(frame, true);
      }
      for (const [cid, client] of room.clients.entries()) {
        if (cid === meta.peerId) continue;
        if (client.ws && client.ws.isOpen) {
          client.ws.sendFrame(frame, true);
        }
      }
      return;
    }

    if (op === 'ai_telem') {
      const meta = ws.meta;
      if (!meta || meta.role !== 'host' || !Array.isArray(msg.a)) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      room.lastActivityAt = Date.now();

      let frame = null;
      try {
        frame = encodeTextFrame(JSON.stringify({ op: 'at', a: msg.a }));
      } catch (_) {
        return;
      }

      for (const [, client] of room.clients.entries()) {
        if (client.ws && client.ws.isOpen) {
          client.ws.sendFrame(frame, true);
        }
      }
      return;
    }

    if (op === 'leave') {
      detachSocket(ws, true);
    }
  };

  httpServer.on('upgrade', (req, socket, head) => {
    let pathname = '';
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      pathname = url.pathname;
    } catch (_) {
      pathname = '';
    }

    if (pathname !== WS_PATH) {
      socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const upgradeHdr = String(req.headers.upgrade || '').toLowerCase();
    const wsKey = req.headers['sec-websocket-key'];
    if (upgradeHdr !== 'websocket' || typeof wsKey !== 'string' || !wsKey.trim()) {
      socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const acceptKey = crypto
      .createHash('sha1')
      .update(wsKey.trim() + WS_GUID)
      .digest('base64');

    // Do NOT echo Sec-WebSocket-Extensions so browsers send uncompressed RFC 6455 frames
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${acceptKey}\r\n` +
      '\r\n'
    );
    socket.setNoDelay(true);
    if (typeof socket.setKeepAlive === 'function') {
      socket.setKeepAlive(true, 15000);
    }

    const ws = createWsConnection(socket, head, {
      onJson: handleJson,
      onClose: (closedWs) => {
        activeSockets.delete(closedWs);
        detachSocket(closedWs, false);
      },
    });
    activeSockets.add(ws);
  });

  const keepaliveTimer = setInterval(() => {
    const now = Date.now();
    for (const ws of Array.from(activeSockets)) {
      if (!ws.isOpen) {
        activeSockets.delete(ws);
        continue;
      }
      if (now - ws.lastActivityAt > SOCKET_STALE_MS) {
        activeSockets.delete(ws);
        ws.destroy();
        detachSocket(ws, false);
        continue;
      }
      ws.sendPing();
    }
  }, KEEPALIVE_INTERVAL_MS);
  if (typeof keepaliveTimer.unref === 'function') keepaliveTimer.unref();

  const reaperTimer = setInterval(reapIdleRooms, REAPER_INTERVAL_MS);
  if (typeof reaperTimer.unref === 'function') reaperTimer.unref();

  httpServer.on('close', () => {
    clearInterval(keepaliveTimer);
    clearInterval(reaperTimer);
    for (const room of Array.from(rooms.values())) {
      clearRoomTimers(room);
    }
    rooms.clear();
    for (const ws of Array.from(activeSockets)) {
      ws.destroy();
    }
    activeSockets.clear();
  });

  return {
    getStats() {
      return {
        rooms: rooms.size,
        sockets: activeSockets.size,
      };
    },
  };
}

module.exports = { attachMpWebSocket };
