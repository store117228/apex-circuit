// APEX CIRCUIT · 글로벌 실시간 랭킹 & 드라이버 닉네임 · 관리자 · 클라우드 스튜디오 클라이언트 (js/leaderboard-client.js)
(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const DEFAULT_API_BASE = 'https://apex-circuit-leaderboard-967099380629.asia-east1.run.app';
  const NICK_KEY = 'apex_circuit_mp_nickname_v1';
  const PLAYER_ID_KEY = 'apex_circuit_player_id_v1';
  const ONBOARDED_KEY = 'apex_circuit_nick_onboarded_v1';
  const CACHE_TTL_MS = 10 * 1000;
  const GHOST_CACHE_TTL_MS = 30 * 1000;

  const _cache = Object.create(null);
  const _ghostCache = Object.create(null);

  function getApiBase() {
    const raw = (window.APEX_LEADERBOARD_API && String(window.APEX_LEADERBOARD_API).trim()) || DEFAULT_API_BASE;
    return raw.replace(/\/+$/, '');
  }

  function computeCollisionGrade(hits) {
    const n = Math.max(0, Math.round(Number(hits) || 0));
    if (n === 0) return 'S';
    if (n <= 2) return 'A';
    if (n <= 5) return 'B';
    if (n <= 9) return 'C';
    return 'D';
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

  function invalidateGhostCache(trackId) {
    if (!trackId) {
      Object.keys(_ghostCache).forEach((k) => delete _ghostCache[k]);
      return;
    }
    const prefix = trackId + '|';
    Object.keys(_ghostCache).forEach((k) => {
      if (k.indexOf(prefix) === 0) delete _ghostCache[k];
    });
  }

  function invalidateCache(trackId) {
    if (!trackId) {
      Object.keys(_cache).forEach((k) => delete _cache[k]);
      invalidateGhostCache();
      return;
    }
    const prefix = trackId + '|';
    Object.keys(_cache).forEach((k) => {
      if (k.indexOf(prefix) === 0) delete _cache[k];
    });
    invalidateGhostCache(trackId);
  }

  function postJson(path, body, timeoutMs) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs || 7000) : null;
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

  function getJson(path, timeoutMs) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs || 7000) : null;
    return fetch(getApiBase() + path, {
      method: 'GET',
      cache: 'no-store',
      signal: ctrl ? ctrl.signal : undefined
    })
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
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
    if (ApexGP.Tracks && ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(trackId)) {
      return Promise.resolve({ ok: true, trackId, group: group || 'all', totalCount: 0, entries: [], myBest: null, officialLaps: 0 });
    }
    const grp = group || 'all';
    const key = `${trackId}|${grp}`;
    const now = Date.now();
    if (!forceRefresh && _cache[key] && (now - _cache[key].at) < CACHE_TTL_MS) {
      return Promise.resolve(_cache[key].payload);
    }
    const pid = encodeURIComponent(getPlayerId());
    const qs = `trackId=${encodeURIComponent(trackId)}&group=${encodeURIComponent(grp)}&limit=50&playerId=${pid}`;
    return getJson(`/api/leaderboard?${qs}`, 7000)
      .then((data) => {
        if (!data || !data.ok) throw new Error((data && data.error) || 'api_error');
        const payload = {
          ok: true,
          trackId: data.trackId || trackId,
          officialLaps: Number(data.officialLaps || 0),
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
      }));
  }

  function submitLap(payload) {
    if (!payload || payload.modded) {
      return Promise.resolve({ ok: false, skipped: true, reason: 'modded' });
    }
    const trackId = payload.trackId;
    if (ApexGP.Tracks && ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(trackId)) {
      return Promise.resolve({ ok: false, skipped: true, reason: 'practice_track' });
    }
    const carId = payload.carId;
    const lapTime = Number(payload.lapTime);
    if (!trackId || !carId || !isFinite(lapTime) || lapTime <= 0) {
      return Promise.resolve({ ok: false, skipped: true, reason: 'invalid' });
    }
    const wallHits = Math.max(0, Math.round(Number(payload.wallHits) || 0));
    const carHits = Math.max(0, Math.round(Number(payload.carHits) || 0));
    const reqBody = {
      playerId: getPlayerId(),
      nickname: getNickname(),
      trackId,
      carId,
      lapTime,
      targetLaps: payload.targetLaps ? Math.round(Number(payload.targetLaps)) : undefined,
      wallHits,
      carHits,
      clean: (wallHits + carHits) === 0,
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

  function verifyAdminPasscode(passcode) {
    return postJson('/api/admin/verify', { passcode: String(passcode || '') }, 6000)
      .then(({ data }) => data || { ok: false, error: 'bad_response' })
      .catch((err) => ({ ok: false, error: (err && err.message) || 'network_error' }));
  }

  function adminDeleteRecord(passcode, trackId, carId, playerTag) {
    return postJson('/api/admin/delete', {
      passcode: String(passcode || ''),
      trackId,
      carId,
      playerTag
    }, 8000)
      .then(({ data }) => {
        if (data && data.ok) invalidateCache(trackId);
        return data || { ok: false, error: 'bad_response' };
      })
      .catch((err) => ({ ok: false, error: (err && err.message) || 'network_error' }));
  }

  function adminClearTrack(passcode, trackId) {
    return postJson('/api/admin/clear-track', {
      passcode: String(passcode || ''),
      trackId
    }, 10000)
      .then(({ data }) => {
        if (data && data.ok) invalidateCache(trackId);
        return data || { ok: false, error: 'bad_response' };
      })
      .catch((err) => ({ ok: false, error: (err && err.message) || 'network_error' }));
  }

  function fetchStudioConfig() {
    return getJson('/api/studio-config?t=' + Date.now(), 7000)
      .then((data) => (data && data.ok ? data : { ok: false, version: 0 }))
      .catch((err) => ({ ok: false, version: 0, error: (err && err.message) || 'network_error' }));
  }

  function publishStudioConfig(passcode, payload) {
    const p = payload || {};
    return postJson('/api/studio-config', {
      passcode: String(passcode || ''),
      cars: p.cars || null,
      physics: p.physics || null,
      sound: p.sound || null
    }, 15000)
      .then(({ data }) => data || { ok: false, error: 'bad_response' })
      .catch((err) => ({ ok: false, error: (err && err.message) || 'network_error' }));
  }

  function resetStudioConfig(passcode) {
    return postJson('/api/studio-config/reset', {
      passcode: String(passcode || '')
    }, 8000)
      .then(({ data }) => data || { ok: false, error: 'bad_response' })
      .catch((err) => ({ ok: false, error: (err && err.message) || 'network_error' }));
  }

  function applyCloudStudioConfig(cfg) {
    if (!cfg || !cfg.ok) return false;
    const srvVer = Number(cfg.version || 0);
    if (srvVer > 0) {
      try {
        if (window.APEX_MOBILE) {
          // Mobile game client always prioritizes the PC Studio cloud-pushed config
          // over any leftover localStorage studio draft (even at the same version).
          localStorage.removeItem('apex_circuit_live_cars_v1');
          localStorage.removeItem('apex_circuit_live_physics_v5');
          localStorage.removeItem('apex_circuit_live_sound_v1');
          localStorage.setItem('apex_circuit_mobile_cloud_pri_v1', String(srvVer));
          localStorage.setItem('apex_circuit_studio_base_ver_v1', String(srvVer));
        } else {
          // On PC, preserve same-version local Studio live previews, but purge
          // stale/untagged snapshots forked from an older cloud version.
          const savedBaseVer = Number(localStorage.getItem('apex_circuit_studio_base_ver_v1') || 0);
          if (savedBaseVer < srvVer) {
            localStorage.removeItem('apex_circuit_live_cars_v1');
            localStorage.removeItem('apex_circuit_live_physics_v5');
            localStorage.removeItem('apex_circuit_live_sound_v1');
            localStorage.setItem('apex_circuit_studio_base_ver_v1', String(srvVer));
          }
        }
      } catch (e) {}
    }
    let applied = false;
    if (ApexGP.applyCloudCarSpecs) {
      ApexGP.applyCloudCarSpecs(cfg.cars || null);
      applied = true;
    }
    if (ApexGP.applyCloudPhysicsConfig) {
      ApexGP.applyCloudPhysicsConfig(cfg.physics || null);
      applied = true;
    }
    if (ApexGP.applyCloudSoundConfig) {
      ApexGP.applyCloudSoundConfig(cfg.sound || null);
      applied = true;
    }
    ApexGP.CloudStudioConfigVersion = srvVer;
    return applied;
  }

  function fetchTopGhost(trackId, group = 'all') {
    if (!trackId) {
      return Promise.resolve({ ok: false, ghost: null, unavailable: true });
    }
    if (ApexGP.Tracks && ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(trackId)) {
      return Promise.resolve({ ok: true, ghost: null, unavailable: false });
    }
    const grp = group === 'standard' || group === 'performance' || group === 'extreme' ? group : 'all';
    const key = `${trackId}|${grp}`;
    const now = Date.now();
    if (_ghostCache[key] && (now - _ghostCache[key].at) < GHOST_CACHE_TTL_MS) {
      return Promise.resolve(_ghostCache[key].payload);
    }
    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 7000) : null;
      const qs = `trackId=${encodeURIComponent(trackId)}&group=${encodeURIComponent(grp)}`;
      return fetch(getApiBase() + `/api/ghost?${qs}`, {
        method: 'GET',
        cache: 'no-store',
        signal: ctrl ? ctrl.signal : undefined
      })
        .then((res) => {
          if (!res || !res.ok) {
            return { ok: false, ghost: null, unavailable: true };
          }
          return res.json()
            .then((data) => {
              if (!data || !data.ok) {
                return { ok: false, ghost: null, unavailable: true };
              }
              const payload = {
                ok: true,
                ghost: data.ghost || null,
                unavailable: false
              };
              _ghostCache[key] = { at: Date.now(), payload };
              return payload;
            })
            .catch(() => ({ ok: false, ghost: null, unavailable: true }));
        })
        .catch(() => ({ ok: false, ghost: null, unavailable: true }))
        .finally(() => {
          if (timer) clearTimeout(timer);
        });
    } catch (e) {
      return Promise.resolve({ ok: false, ghost: null, unavailable: true });
    }
  }

  function uploadTopGhost(payload) {
    if (!payload || payload.modded) {
      return Promise.resolve({ ok: false, updatedAll: false, updatedGroup: false, unavailable: false });
    }
    const trackId = payload.trackId;
    if (!trackId || (ApexGP.Tracks && ApexGP.Tracks.isPracticeTrack && ApexGP.Tracks.isPracticeTrack(trackId))) {
      return Promise.resolve({ ok: false, updatedAll: false, updatedGroup: false, unavailable: false });
    }
    const carId = payload.carId;
    const lapTime = Number(payload.lapTime);
    const formatVersion = payload.formatVersion !== undefined ? Number(payload.formatVersion) : 1;
    const samples = payload.samples;
    if (
      !carId ||
      !isFinite(lapTime) ||
      lapTime <= 0 ||
      formatVersion !== 1 ||
      !Array.isArray(samples) ||
      samples.length < 12 * 6 ||
      samples.length > 2400 * 6 ||
      samples.length % 6 !== 0
    ) {
      return Promise.resolve({ ok: false, updatedAll: false, updatedGroup: false, unavailable: false });
    }
    try {
      const reqBody = {
        playerId: payload.playerId || getPlayerId(),
        nickname: sanitizeNickname(payload.nickname) || getNickname(),
        trackId,
        carId,
        lapTime,
        formatVersion: 1,
        samples
      };
      return postJson('/api/ghost', reqBody, 10000)
        .then(({ status, data }) => {
          if (status === 404 || status === 0 || status >= 500 || !data) {
            return { ok: false, updatedAll: false, updatedGroup: false, unavailable: true };
          }
          if (data.ok) {
            const updatedAll = Boolean(data.updatedAll);
            const updatedGroup = Boolean(data.updatedGroup);
            if (updatedAll || updatedGroup) {
              invalidateGhostCache(trackId);
            }
            return { ok: true, updatedAll, updatedGroup, unavailable: false };
          }
          return { ok: false, updatedAll: false, updatedGroup: false, unavailable: false };
        })
        .catch(() => ({ ok: false, updatedAll: false, updatedGroup: false, unavailable: true }));
    } catch (e) {
      return Promise.resolve({ ok: false, updatedAll: false, updatedGroup: false, unavailable: true });
    }
  }

  ApexGP.Leaderboard = {
    getApiBase,
    computeCollisionGrade,
    sanitizeNickname,
    getPlayerId,
    getNickname,
    isNickOnboarded,
    setNickname,
    syncNickElements,
    invalidateCache,
    fetchTrackLeaderboard,
    submitLap,
    fetchTopGhost,
    uploadTopGhost,
    verifyAdminPasscode,
    adminDeleteRecord,
    adminClearTrack,
    fetchStudioConfig,
    publishStudioConfig,
    resetStudioConfig,
    applyCloudStudioConfig
  };
})();
