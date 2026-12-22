// APEX CIRCUIT · 글로벌 실시간 랭킹 & 드라이버 닉네임 클라이언트 (js/leaderboard-client.js)
(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const DEFAULT_API_BASE = 'https://apex-circuit-leaderboard-967099380629.asia-east1.run.app';
  const NICK_KEY = 'apex_circuit_mp_nickname_v1';
  const PLAYER_ID_KEY = 'apex_circuit_player_id_v1';
  const ONBOARDED_KEY = 'apex_circuit_nick_onboarded_v1';
  const CACHE_TTL_MS = 10 * 1000;

  const _cache = Object.create(null);

  function getApiBase() {
    const raw = (window.APEX_LEADERBOARD_API && String(window.APEX_LEADERBOARD_API).trim()) || DEFAULT_API_BASE;
    return raw.replace(/\/+$/, '');
  }

  function sanitizeNickname(raw) {
    if (typeof raw !== 'string') return '';
    const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').replace(/\s+/g, ' ').trim();
    const chars = Array.from(cleaned);
    return chars.slice(0, 16).join('');
  }

  function getPlayerId() {
    let pid = '';
    try {
      pid = (localStorage.getItem(PLAYER_ID_KEY) || '').trim();
    } catch (e) {}
    if (/^[a-zA-Z0-9_-]{8,64}$/.test(pid)) {
      return pid;
    }
    let rand = '';
    try {
      if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
        const bytes = new Uint8Array(8);
        window.crypto.getRandomValues(bytes);
        rand = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) {}
    if (!rand) {
      rand = Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-8);
    }
    pid = 'p_' + rand;
    try {
      localStorage.setItem(PLAYER_ID_KEY, pid);
    } catch (e) {}
    return pid;
  }

  function getNickname(allowEmpty) {
    let nick = '';
    try {
      nick = sanitizeNickname(localStorage.getItem(NICK_KEY) || '');
    } catch (e) {}
    if (nick) return nick;
    if (allowEmpty) return '';
    nick = 'RACER-' + String(Math.floor(1000 + Math.random() * 9000));
    try {
      localStorage.setItem(NICK_KEY, nick);
    } catch (e) {}
    return nick;
  }

  function isNickOnboarded() {
    try {
      if (localStorage.getItem(ONBOARDED_KEY) === '1') {
        return !!sanitizeNickname(localStorage.getItem(NICK_KEY) || '');
      }
    } catch (e) {}
    return false;
  }

  function syncNickElements(nick) {
    const label = nick || 'DRIVER';
    document.querySelectorAll('[data-driver-nick]').forEach((el) => {
      el.textContent = label;
    });
    const mpInput = document.getElementById('mp-nickname-input');
    if (mpInput && nick && mpInput.value !== nick) {
      mpInput.value = nick;
    }
  }

  function invalidateCache(trackId) {
    if (!trackId) {
      Object.keys(_cache).forEach((k) => delete _cache[k]);
      return;
    }
    const prefix = trackId + '|';
    Object.keys(_cache).forEach((k) => {
      if (k.indexOf(prefix) === 0) delete _cache[k];
    });
  }

  function postJson(path, body, timeoutMs) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs || 6500) : null;
    return fetch(getApiBase() + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl ? ctrl.signal : undefined
    })
      .then((res) => res.json().catch(() => ({ ok: false, error: 'bad_response' })).then((data) => ({ status: res.status, data })))
      .finally(() => {
        if (timer) clearTimeout(timer);
      });
  }

  function setNickname(rawName) {
    const nick = sanitizeNickname(rawName);
    if (!nick) return '';
    try {
      localStorage.setItem(NICK_KEY, nick);
      localStorage.setItem(ONBOARDED_KEY, '1');
    } catch (e) {}
    syncNickElements(nick);
    invalidateCache();

    // Sync driver name on server in background (never blocks UI)
    try {
      postJson('/api/player', {
        playerId: getPlayerId(),
        nickname: nick,
        platform: window.APEX_MOBILE ? 'mobile' : 'pc'
      }).catch(() => {});
    } catch (e) {}
    return nick;
  }

  function fetchTrackLeaderboard(trackId, group, forceRefresh) {
    const grp = group || 'all';
    const key = `${trackId}|${grp}`;
    const now = Date.now();
    if (!forceRefresh && _cache[key] && (now - _cache[key].at) < CACHE_TTL_MS) {
      return Promise.resolve(_cache[key].payload);
    }
    const pid = encodeURIComponent(getPlayerId());
    const qs = `trackId=${encodeURIComponent(trackId)}&group=${encodeURIComponent(grp)}&limit=50&playerId=${pid}`;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 7000) : null;
    return fetch(`${getApiBase()}/api/leaderboard?${qs}`, {
      method: 'GET',
      cache: 'no-store',
      signal: ctrl ? ctrl.signal : undefined
    })
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then((data) => {
        if (!data || !data.ok) throw new Error((data && data.error) || 'api_error');
        const payload = {
          ok: true,
          trackId: data.trackId || trackId,
          group: data.group || grp,
          totalCount: Number(data.totalCount || 0),
          entries: Array.isArray(data.entries) ? data.entries : [],
          myBest: data.myBest || null,
          fetchedAt: Date.now()
        };
        _cache[key] = { at: Date.now(), payload };
        return payload;
      })
      .catch((err) => ({
        ok: false,
        error: (err && err.message) || 'network_error',
        entries: [],
        totalCount: 0,
        myBest: null
      }))
      .finally(() => {
        if (timer) clearTimeout(timer);
      });
  }

  function submitLap(payload) {
    if (!payload || payload.modded) {
      return Promise.resolve({ ok: false, skipped: true, reason: 'modded' });
    }
    const trackId = payload.trackId;
    const carId = payload.carId;
    const lapTime = Number(payload.lapTime);
    if (!trackId || !carId || !isFinite(lapTime) || lapTime <= 0) {
      return Promise.resolve({ ok: false, skipped: true, reason: 'invalid' });
    }
    const reqBody = {
      playerId: getPlayerId(),
      nickname: getNickname(),
      trackId,
      carId,
      lapTime,
      clean: !!payload.clean,
      modded: false,
      sectors: Array.isArray(payload.sectors) ? payload.sectors : [null, null, null],
      topSpeedKmh: Math.round(payload.topSpeedKmh || 0),
      platform: window.APEX_MOBILE ? 'mobile' : 'pc',
      setup: payload.setup || null
    };
    return postJson('/api/records', reqBody, 7000)
      .then(({ data }) => {
        if (data && data.ok) {
          invalidateCache(trackId);
          return data;
        }
        return { ok: false, error: (data && data.error) || 'upload_failed' };
      })
      .catch((err) => ({ ok: false, error: (err && err.message) || 'network_error' }));
  }

  ApexGP.Leaderboard = {
    getApiBase,
    sanitizeNickname,
    getPlayerId,
    getNickname,
    isNickOnboarded,
    setNickname,
    syncNickElements,
    invalidateCache,
    fetchTrackLeaderboard,
    submitLap
  };
})();
