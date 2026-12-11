/* ==========================================================================
   HYBRID CONTENT LOADER & PERSISTENT OFFLINE CACHE (IndexedDB + Fallback)
   - Built-in 25 core items (13 Surahs + 12 Namaz/Daily Duas) always offline
   - Remaining 101 Quran Surahs downloaded once on demand from AlQuran.cloud
     (quran-uthmani + tr.transliteration + tr.diyanet) and cached permanently
   ========================================================================== */
(function (H) {
  'use strict';

  const DB_NAME = 'huzur_hybrid_cache_v1';
  const STORE_NAME = 'surahs';
  const LS_FALLBACK_KEY = 'huzur_surah_cache_ls_v1';

  let db = null;
  let allItems = [];
  let itemMap = new Map();
  let cachedIds = new Set();
  let memoryVerses = new Map();
  let inflightFetches = new Map();
  let readyPromise = null;

  function normalizeSearchText(str) {
    return String(str || '')
      .toLocaleLowerCase('tr-TR')
      .replace(/[âàá]/g, 'a')
      .replace(/[îìíı]/g, 'i')
      .replace(/[ûùúü]/g, 'u')
      .replace(/[öôó]/g, 'o')
      .replace(/ş/g, 's')
      .replace(/ğ/g, 'g')
      .replace(/ç/g, 'c')
      .replace(/[’'`]/g, '');
  }

  function buildUnifiedCatalog() {
    const builtInMap = new Map();
    (H.data.CONTENTS_DB || []).forEach((item, idx) => {
      builtInMap.set(item.id, { ...item, builtInOrder: idx });
    });

    const unified = [];
    const seen = new Set();

    // 1. Add all 114 Surahs (enrich built-in surahs with surahNo, juz, revelation, arTitle)
    (H.data.SURAH_CATALOG || []).forEach((meta) => {
      const builtIn = builtInMap.get(meta.id);
      if (builtIn) {
        unified.push({
          ...meta,
          ...builtIn,
          surahNo: meta.surahNo,
          arTitle: meta.arTitle,
          juz: meta.juz,
          revelation: meta.revelation,
          verseCount: builtIn.verses.length,
          isBuiltIn: true,
          isSurah: true
        });
      } else {
        unified.push({
          ...meta,
          isBuiltIn: false,
          isSurah: true,
          verses: null
        });
      }
      seen.add(meta.id);
    });

    // 2. Add remaining built-in Duas (Namaz Duaları & Dualar)
    (H.data.CONTENTS_DB || []).forEach((item) => {
      if (!seen.has(item.id)) {
        unified.push({
          ...item,
          surahNo: null,
          arTitle: '',
          juz: null,
          revelation: null,
          verseCount: item.verses.length,
          isBuiltIn: true,
          isSurah: false
        });
      }
    });

    allItems = unified;
    itemMap = new Map();
    unified.forEach((it) => itemMap.set(it.id, it));
  }

  /* ----- INDEXEDDB HELPERS WITH LOCALSTORAGE FALLBACK ----- */
  function openIdb() {
    return new Promise((resolve) => {
      if (!('indexedDB' in window)) {
        resolve(null);
        return;
      }
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = (e) => {
          const idb = e.target.result;
          if (!idb.objectStoreNames.contains(STORE_NAME)) {
            idb.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }

  function readLsFallback() {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function writeLsFallback(obj) {
    try {
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(obj));
    } catch (e) {}
  }

  async function loadCachedKeysFromStore() {
    cachedIds = new Set();
    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.getAllKeys();
          req.onsuccess = () => {
            (req.result || []).forEach((k) => cachedIds.add(k));
            resolve();
          };
          req.onerror = () => resolve();
        } catch (e) {
          resolve();
        }
      });
    } else {
      const ls = readLsFallback();
      Object.keys(ls).forEach((k) => cachedIds.add(k));
    }
  }

  async function getCachedVerses(id) {
    if (memoryVerses.has(id)) return memoryVerses.get(id);
    if (db) {
      const record = await new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get(id);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch (e) {
          resolve(null);
        }
      });
      if (record && Array.isArray(record.verses)) {
        memoryVerses.set(id, record.verses);
        cachedIds.add(id);
        return record.verses;
      }
      return null;
    }

    const ls = readLsFallback();
    if (ls[id] && Array.isArray(ls[id].verses)) {
      memoryVerses.set(id, ls[id].verses);
      cachedIds.add(id);
      return ls[id].verses;
    }
    return null;
  }

  async function putCachedVerses(id, surahNo, verses) {
    memoryVerses.set(id, verses);
    cachedIds.add(id);

    const record = {
      id,
      surahNo,
      verses,
      cachedAt: new Date().toISOString()
    };

    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(record);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch (e) {
          resolve();
        }
      });
    } else {
      const ls = readLsFallback();
      ls[id] = record;
      writeLsFallback(ls);
    }
  }

  async function removeCachedSurah(id) {
    memoryVerses.delete(id);
    cachedIds.delete(id);
    const meta = itemMap.get(id);
    if (meta && !meta.isBuiltIn) meta.verses = null;

    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete(id);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch (e) {
          resolve();
        }
      });
    } else {
      const ls = readLsFallback();
      delete ls[id];
      writeLsFallback(ls);
    }
  }

  async function clearAllCache() {
    memoryVerses.clear();
    cachedIds.clear();
    allItems.forEach((it) => {
      if (!it.isBuiltIn) it.verses = null;
    });

    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch (e) {
          resolve();
        }
      });
    } else {
      try { localStorage.removeItem(LS_FALLBACK_KEY); } catch (e) {}
    }
  }

  /* ----- API FETCHER (AlQuran.cloud) ----- */
  async function fetchJsonWithTimeout(url, timeoutMs = 11000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  }

  async function fetchSurahFromApi(surahNo) {
    const base = `https://api.alquran.cloud/v1/surah/${surahNo}/editions`;
    let json = null;
    try {
      json = await fetchJsonWithTimeout(`${base}/quran-uthmani,tr.transliteration,tr.diyanet`, 11000);
    } catch (e) {
      json = await fetchJsonWithTimeout(`${base}/quran-uthmani,tr.diyanet`, 11000);
    }

    const editions = Array.isArray(json?.data) ? json.data : null;
    if (!editions || editions.length < 2) {
      throw new Error('Geçersiz sure verisi');
    }

    const arEd = editions.find((e) => e.edition?.identifier === 'quran-uthmani') || editions[0];
    const trEd = editions.find((e) => e.edition?.identifier === 'tr.transliteration') || null;
    const mealEd = editions.find((e) => e.edition?.identifier === 'tr.diyanet') || editions[editions.length - 1];

    const arAyahs = arEd.ayahs || [];
    const trAyahs = trEd ? (trEd.ayahs || []) : [];
    const mealAyahs = mealEd.ayahs || [];

    const pad3 = (n) => String(n).padStart(3, '0');
    const verses = arAyahs.map((a, idx) => {
      const vNo = a.numberInSurah || (idx + 1);
      const arText = (a.text || '').trim();
      const trText = trAyahs[idx]?.text ? trAyahs[idx].text.trim() : '';
      const mealText = mealAyahs[idx]?.text ? mealAyahs[idx].text.trim() : '';
      return {
        no: vNo,
        audio: `${pad3(surahNo)}${pad3(vNo)}`,
        ar: arText,
        tr: trText,
        meal: mealText
      };
    });

    if (verses.length === 0) throw new Error('Boş ayet listesi');
    return verses;
  }

  async function ensureLoaded(id, { forceRefresh = false } = {}) {
    await init();
    const meta = itemMap.get(id);
    if (!meta) throw new Error('İçerik bulunamadı');

    if (meta.isBuiltIn && Array.isArray(meta.verses)) {
      return { item: meta, fromCache: true };
    }

    if (!forceRefresh) {
      const cached = await getCachedVerses(id);
      if (cached) {
        meta.verses = cached;
        return { item: meta, fromCache: true };
      }
    }

    if (inflightFetches.has(id)) {
      return inflightFetches.get(id);
    }

    const promise = (async () => {
      try {
        const verses = await fetchSurahFromApi(meta.surahNo);
        await putCachedVerses(id, meta.surahNo, verses);
        meta.verses = verses;
        return { item: meta, fromCache: false };
      } finally {
        inflightFetches.delete(id);
      }
    })();

    inflightFetches.set(id, promise);
    return promise;
  }

  async function downloadPopularPack(onProgress = null) {
    await init();
    const ids = H.data.POPULAR_PACK_IDS || [];
    const missing = ids.filter((id) => !isDownloaded(id));
    let done = 0;
    let failed = 0;

    for (const id of missing) {
      try {
        await ensureLoaded(id);
        done += 1;
      } catch (e) {
        failed += 1;
      }
      if (typeof onProgress === 'function') {
        onProgress({ done, failed, total: missing.length, id });
      }
    }
    return { done, failed, total: missing.length };
  }

  function init() {
    if (!readyPromise) {
      buildUnifiedCatalog();
      readyPromise = (async () => {
        db = await openIdb();
        await loadCachedKeysFromStore();
      })();
    }
    return readyPromise;
  }

  function isDownloaded(id) {
    const meta = itemMap.get(id);
    if (!meta) return false;
    return !!meta.isBuiltIn || cachedIds.has(id);
  }

  function getCachedCount() {
    return cachedIds.size;
  }

  function getBuiltInCount() {
    return allItems.filter((i) => i.isBuiltIn).length;
  }

  function getAllItems() {
    if (allItems.length === 0) buildUnifiedCatalog();
    return allItems;
  }

  function getItemMeta(id) {
    if (allItems.length === 0) buildUnifiedCatalog();
    return itemMap.get(id) || null;
  }

  function getPopularPackStatus() {
    const ids = H.data.POPULAR_PACK_IDS || [];
    const downloaded = ids.filter((id) => isDownloaded(id)).length;
    return { downloaded, total: ids.length };
  }

  H.core.hybrid = {
    init,
    normalizeSearchText,
    getAllItems,
    getItemMeta,
    isDownloaded,
    getCachedCount,
    getBuiltInCount,
    getPopularPackStatus,
    ensureLoaded,
    downloadPopularPack,
    removeCachedSurah,
    clearAllCache
  };
})(window.Huzur);
