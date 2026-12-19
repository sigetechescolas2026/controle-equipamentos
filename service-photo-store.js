// ==========================================================================
// service-photo-store.js — SIGE-Tech v70 (Armazenamento IndexedDB para Fotos)
// Evita QuotaExceededError no localStorage guardando fotos 3x4 no IndexedDB
// ==========================================================================

(function () {
  const DB_NAME = 'sige_tech_photos_v1';
  const DB_VERSION = 1;
  const STORE_NAME = 'student_photos';

  const memoryCache = new Map();
  let dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB indisponível neste navegador.'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (ev) {
        const db = ev.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error || new Error('Falha ao abrir IndexedDB.'));
      };
    });
    return dbPromise;
  }

  function makeKey(schoolKey, studentId, ra) {
    const s = String(schoolKey || 'default').trim();
    const id = String(studentId || '').trim();
    const raClean = String(ra || '').replace(/[^0-9]/g, '').replace(/^0+/, '');
    return `${s}::${id || raClean || 'unknown'}`;
  }

  window.SIGEPhotoStore = {
    makeKey,

    getSync(key) {
      return memoryCache.get(key) || '';
    },

    async get(key) {
      if (!key) return '';
      if (memoryCache.has(key)) return memoryCache.get(key);
      try {
        const db = await openDb();
        return await new Promise((resolve) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.get(key);
          req.onsuccess = function () {
            const val = typeof req.result === 'string' ? req.result : '';
            if (val) memoryCache.set(key, val);
            resolve(val);
          };
          req.onerror = function () {
            resolve('');
          };
        });
      } catch (e) {
        return '';
      }
    },

    async set(key, dataUrl) {
      if (!key || !dataUrl) return false;
      memoryCache.set(key, dataUrl);
      try {
        const db = await openDb();
        return await new Promise((resolve) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          const req = store.put(dataUrl, key);
          req.onsuccess = function () {
            resolve(true);
          };
          req.onerror = function () {
            resolve(false);
          };
        });
      } catch (e) {
        console.warn('[SIGEPhotoStore] Erro ao gravar no IndexedDB:', e);
        return false;
      }
    },

    async remove(key) {
      if (!key) return false;
      memoryCache.delete(key);
      try {
        const db = await openDb();
        return await new Promise((resolve) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          const req = store.delete(key);
          req.onsuccess = function () {
            resolve(true);
          };
          req.onerror = function () {
            resolve(false);
          };
        });
      } catch (e) {
        return false;
      }
    },

    async preloadMany(keys) {
      const list = Array.from(new Set((keys || []).filter(Boolean)));
      const missing = list.filter(k => !memoryCache.has(k));
      if (!missing.length) return;
      try {
        const db = await openDb();
        await new Promise((resolve) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          let remaining = missing.length;
          missing.forEach(k => {
            const req = store.get(k);
            req.onsuccess = function () {
              if (typeof req.result === 'string' && req.result) {
                memoryCache.set(k, req.result);
              }
              remaining--;
              if (remaining === 0) resolve();
            };
            req.onerror = function () {
              remaining--;
              if (remaining === 0) resolve();
            };
          });
        });
      } catch (e) {
        // Silencioso para não travar a renderização
      }
    },

    async migrateLegacyPhotosFromSchool(school) {
      if (!school || !Array.isArray(school.classes)) return false;
      const schoolKey = school.id || school.cie || school.name || 'default';
      let migratedAny = false;
      for (const cls of school.classes) {
        for (const st of (cls.students || [])) {
          if (st.photo && typeof st.photo === 'string' && st.photo.startsWith('data:')) {
            const key = makeKey(schoolKey, st.id, st.ra);
            await this.set(key, st.photo);
            st.photoKey = key;
            delete st.photo;
            migratedAny = true;
          }
        }
      }
      if (migratedAny && typeof saveAppState === 'function') {
        saveAppState();
      }
      return migratedAny;
    }
  };
})();