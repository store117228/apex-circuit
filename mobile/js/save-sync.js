(function () {
  'use strict';

  const ApexGP = (window.ApexGP = window.ApexGP || {});
  const isManagedKey = (k) => typeof k === 'string' && k.indexOf('apex_circuit_') === 0;
  const isHttpOrigin = location.protocol === 'http:' || location.protocol === 'https:';
  const isLocalServeApi =
    !window.APEX_MOBILE &&
    (location.hostname === '127.0.0.1' || location.hostname === 'localhost') &&
    location.port === '8765';
  const WEB_SEEDED_FLAG = 'apex_circuit_web_seeded_v1';

  const origSetItem = Storage.prototype.setItem;
  const origRemoveItem = Storage.prototype.removeItem;

  let serverOnline = false;
  let linkedFileHandle = null;
  let flushTimer = null;
  let pendingSet = Object.create(null);
  let pendingRemove = new Set();

  function collectAllManagedKeys() {
    const out = {};
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (isManagedKey(k)) {
          out[k] = window.localStorage.getItem(k);
        }
      }
    } catch (e) {}
    return out;
  }

  function exportSaveObject() {
    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      keys: collectAllManagedKeys()
    };
  }

  // Boot hydration:
  // 1) Local serve.ps1 (127.0.0.1:8765 / localhost:8765): sync via /api/save
  // 2) Static web hosts (Cloudflare Pages, etc.): skip /api/save (0 404s) and seed once from ./assets/apex_save.json
  if (isHttpOrigin && isLocalServeApi) {
    try {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', '/api/save', false);
      xhr.send(null);
      if (xhr.status >= 200 && xhr.status < 300) {
        serverOnline = true;
        const parsed = JSON.parse(xhr.responseText || '{}');
        const fileKeys = parsed && parsed.keys && typeof parsed.keys === 'object' ? parsed.keys : {};
        const fileNames = Object.keys(fileKeys).filter(isManagedKey);

        if (fileNames.length > 0) {
          for (let i = 0; i < fileNames.length; i++) {
            const k = fileNames[i];
            if (fileKeys[k] !== null && fileKeys[k] !== undefined) {
              origSetItem.call(window.localStorage, k, String(fileKeys[k]));
            }
          }
        } else {
          // First-time automatic migration: push existing browser localStorage keys to save/apex_save.json
          const existing = collectAllManagedKeys();
          if (Object.keys(existing).length > 0) {
            try {
              const postXhr = new XMLHttpRequest();
              postXhr.open('POST', '/api/save', false);
              postXhr.setRequestHeader('Content-Type', 'application/json');
              postXhr.send(JSON.stringify({ op: 'replace', keys: existing }));
            } catch (e2) {}
          }
        }
      }
    } catch (e) {
      serverOnline = false;
    }
  } else if (isHttpOrigin) {
    try {
      const hasRecords = !!window.localStorage.getItem('apex_circuit_records_v1');
      const alreadySeeded = !!window.localStorage.getItem(WEB_SEEDED_FLAG);
      if (!hasRecords && !alreadySeeded) {
        fetch('./assets/apex_save.json', { cache: 'no-cache' })
          .then((res) => (res && res.ok ? res.json() : null))
          .then((parsed) => {
            if (!parsed || typeof parsed !== 'object') return;
            const srcKeys = parsed.keys && typeof parsed.keys === 'object' ? parsed.keys : parsed;
            let seededCount = 0;
            const STUDIO_LIVE_KEYS = new Set([
              'apex_circuit_live_cars_v1',
              'apex_circuit_live_physics_v5',
              'apex_circuit_live_sound_v1'
            ]);
            Object.keys(srcKeys).forEach((k) => {
              if (isManagedKey(k) && !STUDIO_LIVE_KEYS.has(k) && srcKeys[k] !== null && srcKeys[k] !== undefined) {
                if (window.localStorage.getItem(k) === null) {
                  const strVal = typeof srcKeys[k] === 'string' ? srcKeys[k] : JSON.stringify(srcKeys[k]);
                  origSetItem.call(window.localStorage, k, strVal);
                  seededCount += 1;
                }
              }
            });
            origSetItem.call(window.localStorage, WEB_SEEDED_FLAG, '1');
            if (seededCount > 0) {
              if (ApexGP.Records && typeof ApexGP.Records.load === 'function') {
                ApexGP.Records.load();
              }
              if (typeof ApexGP.reloadCarSpecs === 'function') {
                ApexGP.reloadCarSpecs();
              }
              window.dispatchEvent(new CustomEvent('apex-save-seeded', { detail: { count: seededCount } }));
            }
          })
          .catch(() => {});
      }
    } catch (e) {}
  }

  async function writeLinkedFileSnapshot() {
    if (!linkedFileHandle) return;
    try {
      const writable = await linkedFileHandle.createWritable();
      await writable.write(JSON.stringify(exportSaveObject(), null, 2));
      await writable.close();
    } catch (e) {}
  }

  function flushPending(useBeacon) {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    const setKeys = Object.keys(pendingSet);
    const remKeys = Array.from(pendingRemove);
    if (setKeys.length === 0 && remKeys.length === 0) return;

    const payload = {
      op: 'patch',
      set: pendingSet,
      remove: remKeys
    };
    pendingSet = Object.create(null);
    pendingRemove = new Set();

    if (serverOnline) {
      const json = JSON.stringify(payload);
      if (useBeacon && navigator.sendBeacon) {
        try {
          navigator.sendBeacon('/api/save', new Blob([json], { type: 'application/json' }));
          return;
        } catch (e) {}
      }
      fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: json,
        keepalive: !!useBeacon
      }).catch(() => {});
    } else if (linkedFileHandle) {
      writeLinkedFileSnapshot();
    }
  }

  function scheduleFlush() {
    if (!serverOnline && !linkedFileHandle) return;
    if (flushTimer) clearTimeout(flushTimer);
    flushTimer = setTimeout(() => flushPending(false), 250);
  }

  // Intercept localStorage writes transparently
  Storage.prototype.setItem = function (key, value) {
    origSetItem.call(this, key, value);
    if (this === window.localStorage && isManagedKey(key)) {
      pendingRemove.delete(key);
      pendingSet[key] = String(value);
      scheduleFlush();
    }
  };

  Storage.prototype.removeItem = function (key) {
    origRemoveItem.call(this, key);
    if (this === window.localStorage && isManagedKey(key)) {
      delete pendingSet[key];
      pendingRemove.add(key);
      scheduleFlush();
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushPending(true);
  });
  window.addEventListener('pagehide', () => flushPending(true));
  window.addEventListener('beforeunload', () => flushPending(true));

  if (serverOnline) {
    setInterval(() => {
      fetch('/api/ping', { cache: 'no-store' }).catch(() => {});
    }, 15000);
  }

  function applyImportedSaveData(rawObj) {
    const srcKeys = rawObj && rawObj.keys && typeof rawObj.keys === 'object' ? rawObj.keys : rawObj;
    if (!srcKeys || typeof srcKeys !== 'object') return 0;

    const clean = {};
    const names = Object.keys(srcKeys);
    for (let i = 0; i < names.length; i++) {
      const k = names[i];
      if (isManagedKey(k) && srcKeys[k] !== null && srcKeys[k] !== undefined) {
        const strVal = typeof srcKeys[k] === 'string' ? srcKeys[k] : JSON.stringify(srcKeys[k]);
        clean[k] = strVal;
        origSetItem.call(window.localStorage, k, strVal);
      }
    }
    const count = Object.keys(clean).length;
    if (count === 0) return 0;

    if (serverOnline) {
      return fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'replace', keys: clean })
      }).then(() => count).catch(() => count);
    }
    if (linkedFileHandle) {
      return writeLinkedFileSnapshot().then(() => count);
    }
    return Promise.resolve(count);
  }

  function updateStatusUI(statusEl, linkBtn) {
    if (statusEl) {
      if (serverOnline) {
        statusEl.textContent = '💾 파일 자동 저장 연결됨 (save/apex_save.json · 크롬/엣지 공용)';
        statusEl.style.color = '#86efac';
      } else if (linkedFileHandle) {
        statusEl.textContent = `💾 로컬 파일 연결됨 (${linkedFileHandle.name || 'apex_save.json'})`;
        statusEl.style.color = '#86efac';
      } else if (isHttpOrigin) {
        statusEl.textContent = '☁️ 브라우저 자동 저장 활성 · 내보내기/불러오기 지원';
        statusEl.style.color = '#93c5fd';
      } else {
        statusEl.textContent = '⚠️ 로컬 모드 (index.html 직접 열기) · APEX_CIRCUIT_실행.bat 또는 내보내기 사용';
        statusEl.style.color = '#fcd34d';
      }
    }
    if (linkBtn) {
      linkBtn.hidden = serverOnline || typeof window.showSaveFilePicker !== 'function';
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    const statusEl = document.getElementById('save-sync-status');
    const exportBtn = document.getElementById('save-export-btn');
    const importBtn = document.getElementById('save-import-btn');
    const importInput = document.getElementById('save-import-input');
    const linkBtn = document.getElementById('save-link-file-btn');

    updateStatusUI(statusEl, linkBtn);

    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        flushPending(false);
        const blob = new Blob([JSON.stringify(exportSaveObject(), null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'apex_save.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      });
    }

    if (importBtn && importInput) {
      importBtn.addEventListener('click', () => {
        importInput.value = '';
        importInput.click();
      });
      importInput.addEventListener('change', () => {
        const file = importInput.files && importInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || '{}'));
            Promise.resolve(applyImportedSaveData(parsed)).then((count) => {
              if (count > 0) {
                location.reload();
              } else if (statusEl) {
                statusEl.textContent = '❌ 유효한 APEX CIRCUIT 세이브 키가 없는 파일입니다.';
                statusEl.style.color = '#fca5a5';
              }
            });
          } catch (e) {
            if (statusEl) {
              statusEl.textContent = '❌ JSON 세이브 파일 파싱에 실패했습니다.';
              statusEl.style.color = '#fca5a5';
            }
          }
        };
        reader.readAsText(file, 'utf-8');
      });
    }

    if (linkBtn) {
      linkBtn.addEventListener('click', async () => {
        if (typeof window.showSaveFilePicker !== 'function') return;
        try {
          linkedFileHandle = await window.showSaveFilePicker({
            suggestedName: 'apex_save.json',
            types: [{ description: 'JSON Save File', accept: { 'application/json': ['.json'] } }]
          });
          await writeLinkedFileSnapshot();
          updateStatusUI(statusEl, linkBtn);
        } catch (e) {}
      });
    }
  });

  ApexGP.SaveSync = {
    isServerOnline: () => serverOnline,
    exportSaveObject,
    flushNow: () => flushPending(false)
  };
})();
