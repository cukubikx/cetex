/* =========================================================
   SineListe — Depolama & Migrasyon Katmanı (LocalStorage)
   İleride Supabase bağlamaya hazır asenkron adapter arayüzü.
   - 4 durumlu izleme takibi & kümülatif bölüm sayacı
   - Kullanıcı tanımlı çoklu özel listeler (collectionTags[])
   - Yıllık izleme hedefi (yearlyGoal) ve görünüm tercihi (viewMode)
   ========================================================= */

(function (global) {
    'use strict';

    const Cat = global.SineListeCatalog;

    const V2_KEYS = {
        profile: 'sineliste_v2_profile',
        watchlist: 'sineliste_v2_watchlist',
        community: 'sineliste_v2_community',
        reviews: 'sineliste_v2_reviews'
    };

    const V3_KEYS = {
        migrated: 'sineliste_v3_migrated',
        profile: 'sineliste_v3_profile',
        watchlist: 'sineliste_v3_watchlist',
        community: 'sineliste_v3_community',
        reviews: 'sineliste_v3_reviews',
        collections: 'sineliste_v3_collections'
    };

    const VALID_STATUSES = ['unwatched', 'watching', 'watched', 'dropped'];
    const LOCAL_UID = 'local-user';

    function safeJsonParse(raw, fallback) {
        if (!raw) return fallback;
        try {
            const parsed = JSON.parse(raw);
            return parsed !== null && parsed !== undefined ? parsed : fallback;
        } catch (err) {
            console.warn('JSON okuma hatası:', err);
            return fallback;
        }
    }

    function safeSetItem(key, value) {
        try {
            localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
        } catch (err) {
            console.warn('LocalStorage yazma hatası:', err);
        }
    }

    function findBuiltinMatch(item) {
        if (!item) return null;
        return Cat.BUILTIN_CATALOG.find(b => b.id === item.id) || null;
    }

    function sanitizeCollectionTags(rawTags, legacyTag) {
        const list = [];
        if (Array.isArray(rawTags)) {
            rawTags.forEach(t => {
                const s = String(t || '').trim();
                if (s && !list.includes(s)) list.push(s);
            });
        }
        if (legacyTag && typeof legacyTag === 'string') {
            const s = legacyTag.trim();
            if (s && !list.includes(s)) list.push(s);
        }
        return list;
    }

    function sanitizeCollectionsList(rawList, watchlist) {
        const result = [];
        const addUnique = (name) => {
            const clean = String(name || '').trim().slice(0, 36);
            if (!clean) return;
            const norm = Cat.normalizeTurkishText(clean);
            if (!result.some(existing => Cat.normalizeTurkishText(existing) === norm)) {
                result.push(clean);
            }
        };

        if (Array.isArray(rawList)) {
            rawList.forEach(addUnique);
        } else {
            (Cat.DEFAULT_COLLECTIONS || ['Hafta Sonu', 'Başyapıtlar']).forEach(addUnique);
        }

        // İzleme listesindeki mevcut etiketleri de koru
        (watchlist || []).forEach(item => {
            (item.collectionTags || []).forEach(addUnique);
        });

        return result;
    }

    function sanitizeSeasonCounts(rawCounts) {
        if (!rawCounts || typeof rawCounts !== 'object' || Array.isArray(rawCounts)) return null;
        const clean = {};
        let hasAny = false;
        Object.entries(rawCounts).forEach(([k, v]) => {
            const s = Number(k);
            const cnt = Number(v);
            if (Number.isFinite(s) && s > 0 && Number.isFinite(cnt) && cnt > 0) {
                clean[s] = Math.round(cnt);
                hasAny = true;
            }
        });
        return hasAny ? clean : null;
    }

    function computeCumulativeFromSeasonCounts(season, episode, seasonEpisodeCounts) {
        if (!seasonEpisodeCounts) return null;
        const s = Math.max(1, Number(season || 1));
        const ep = Math.max(0, Number(episode || 0));
        let prevSum = 0;
        for (let i = 1; i < s; i++) {
            prevSum += Number(seasonEpisodeCounts[i] || 0);
        }
        return prevSum + ep;
    }

    function sanitizeWatchlistItem(raw) {
        if (!raw || !raw.id || !raw.title) return null;
        const builtin = findBuiltinMatch(raw);
        const type = raw.type === 'Dizi' ? 'Dizi' : 'Film';
        const genre = (raw.genre && String(raw.genre).trim()) || builtin?.genre || 'Belirtilmedi';
        const durationMin = Number(raw.durationMin || builtin?.durationMin || 0) || null;
        const yearNum = Number(raw.year || builtin?.year || 0);
        const year = Number.isFinite(yearNum) && yearNum >= 1900 && yearNum <= 2035 ? yearNum : null;

        const season = type === 'Dizi' ? Math.max(1, Number(raw.season || 1)) : null;
        const episode = type === 'Dizi' ? Math.max(0, Number(raw.episode || 0)) : null;
        const seasonEpisodeCounts = type === 'Dizi' ? sanitizeSeasonCounts(raw.seasonEpisodeCounts) : null;
        const totalSeasons = type === 'Dizi' ? (Number(raw.totalSeasons || 0) || (seasonEpisodeCounts ? Object.keys(seasonEpisodeCounts).length : null)) : null;
        const totalEpisodes = type === 'Dizi'
            ? (Number(raw.totalEpisodes || 0) || (seasonEpisodeCounts ? Object.values(seasonEpisodeCounts).reduce((a, b) => a + b, 0) : null))
            : null;
        const tvmazeId = type === 'Dizi' ? (Number(raw.tvmazeId || 0) || null) : null;

        let watchStatus = VALID_STATUSES.includes(raw.watchStatus) ? raw.watchStatus : null;
        if (!watchStatus) {
            if (raw.watched) watchStatus = 'watched';
            else if (type === 'Dizi' && (season > 1 || episode > 0)) watchStatus = 'watching';
            else watchStatus = 'unwatched';
        }
        const watched = watchStatus === 'watched';

        let totalWatchedEpisodes = null;
        if (type === 'Dizi') {
            if (typeof raw.totalWatchedEpisodes === 'number' && Number.isFinite(raw.totalWatchedEpisodes) && raw.totalWatchedEpisodes >= 0) {
                totalWatchedEpisodes = Math.round(raw.totalWatchedEpisodes);
            } else {
                const calc = computeCumulativeFromSeasonCounts(season, episode, seasonEpisodeCounts);
                totalWatchedEpisodes = calc !== null ? calc : episode;
            }
            if (watched && totalEpisodes && totalWatchedEpisodes < totalEpisodes) {
                totalWatchedEpisodes = totalEpisodes;
            }
        }

        const collectionTags = sanitizeCollectionTags(raw.collectionTags, raw.collectionTag);

        return {
            id: String(raw.id),
            title: String(raw.title).trim(),
            type,
            watchStatus,
            watched,
            priority: ['Yüksek', 'Normal', 'Düşük'].includes(raw.priority) ? raw.priority : 'Normal',
            genre,
            collectionTags,
            year,
            durationMin,
            poster: String(raw.poster || builtin?.poster || ''),
            overview: String(raw.overview || builtin?.overview || ''),
            personalNote: String(raw.personalNote || ''),
            season,
            episode,
            totalWatchedEpisodes,
            tvmazeId,
            totalSeasons,
            totalEpisodes,
            seasonEpisodeCounts,
            userRating: typeof raw.userRating === 'number' && raw.userRating >= 1 && raw.userRating <= 10 ? raw.userRating : null,
            userReview: String(raw.userReview || ''),
            userReviewSpoiler: Boolean(raw.userReviewSpoiler),
            watchedAt: raw.watchedAt || null,
            addedAt: Number(raw.addedAt) || Date.now()
        };
    }

    function buildDefaultCommunityMap() {
        const commMap = new Map();
        const cachedApi = global.SineListeAPI && typeof global.SineListeAPI.getCachedMediaMeta === 'function'
            ? global.SineListeAPI.getCachedMediaMeta
            : () => null;

        Cat.BUILTIN_CATALOG.forEach(item => {
            const cached = cachedApi(item.id) || {};
            commMap.set(item.id, {
                id: item.id,
                title: item.title,
                type: item.type,
                year: item.year || null,
                genre: item.genre || 'Belirtilmedi',
                durationMin: cached.durationMin || item.durationMin || null,
                poster: cached.poster || item.poster || '',
                tvmazeId: cached.tvmazeId || null,
                totalSeasons: cached.totalSeasons || null,
                totalEpisodes: cached.totalEpisodes || null,
                seasonEpisodeCounts: sanitizeSeasonCounts(cached.seasonEpisodeCounts),
                overview: item.overview || '',
                ratingSum: Number((item.seedAvg * item.seedVotes).toFixed(1)),
                ratingCount: item.seedVotes,
                averageRating: item.seedAvg,
                updatedAt: Date.now() - 86400000
            });
        });
        return commMap;
    }

    function sanitizeCommunityEntry(raw, fallback) {
        if (!raw || !raw.id || !raw.title) return null;
        const base = fallback || findBuiltinMatch(raw);
        const type = raw.type === 'Dizi' ? 'Dizi' : 'Film';
        const yearNum = Number(raw.year || base?.year || 0);
        const year = Number.isFinite(yearNum) && yearNum >= 1900 && yearNum <= 2035 ? yearNum : null;
        const seasonEpisodeCounts = type === 'Dizi'
            ? sanitizeSeasonCounts(raw.seasonEpisodeCounts || base?.seasonEpisodeCounts)
            : null;

        return {
            id: String(raw.id),
            title: String(raw.title).trim(),
            type,
            year,
            genre: (raw.genre && String(raw.genre).trim()) || base?.genre || 'Belirtilmedi',
            durationMin: Number(raw.durationMin || base?.durationMin || 0) || null,
            poster: String(raw.poster || base?.poster || ''),
            tvmazeId: type === 'Dizi' ? (Number(raw.tvmazeId || base?.tvmazeId || 0) || null) : null,
            totalSeasons: type === 'Dizi' ? (Number(raw.totalSeasons || base?.totalSeasons || 0) || null) : null,
            totalEpisodes: type === 'Dizi' ? (Number(raw.totalEpisodes || base?.totalEpisodes || 0) || null) : null,
            seasonEpisodeCounts,
            overview: String(raw.overview || base?.overview || ''),
            ratingSum: Number(raw.ratingSum || 0),
            ratingCount: Number(raw.ratingCount || 0),
            averageRating: Number(raw.averageRating || 0),
            updatedAt: Number(raw.updatedAt) || Date.now()
        };
    }

    function migrateV2IfNeeded() {
        if (localStorage.getItem(V3_KEYS.migrated) === '1') return false;

        const hasV2 = Boolean(
            localStorage.getItem(V2_KEYS.profile) ||
            localStorage.getItem(V2_KEYS.watchlist) ||
            localStorage.getItem(V2_KEYS.community) ||
            localStorage.getItem(V2_KEYS.reviews)
        );

        if (!hasV2) {
            safeSetItem(V3_KEYS.migrated, '1');
            return false;
        }

        const v2Profile = safeJsonParse(localStorage.getItem(V2_KEYS.profile), { nickname: 'Sinefil' });
        const v2Watchlist = safeJsonParse(localStorage.getItem(V2_KEYS.watchlist), []);
        const v2Community = safeJsonParse(localStorage.getItem(V2_KEYS.community), []);
        const v2Reviews = safeJsonParse(localStorage.getItem(V2_KEYS.reviews), {});

        const cleanWatchlist = Array.isArray(v2Watchlist)
            ? v2Watchlist.map(sanitizeWatchlistItem).filter(Boolean)
            : [];

        const commMap = buildDefaultCommunityMap();
        if (Array.isArray(v2Community)) {
            v2Community.forEach(c => {
                const clean = sanitizeCommunityEntry(c, commMap.get(c?.id));
                if (clean) commMap.set(clean.id, clean);
            });
        }

        const collections = sanitizeCollectionsList(null, cleanWatchlist);

        safeSetItem(V3_KEYS.profile, {
            uid: LOCAL_UID,
            nickname: (v2Profile && v2Profile.nickname) ? String(v2Profile.nickname).trim() : 'Sinefil',
            yearlyGoal: 50,
            viewMode: 'grid'
        });
        safeSetItem(V3_KEYS.watchlist, cleanWatchlist);
        safeSetItem(V3_KEYS.community, Array.from(commMap.values()));
        safeSetItem(V3_KEYS.reviews, (v2Reviews && typeof v2Reviews === 'object') ? v2Reviews : {});
        safeSetItem(V3_KEYS.collections, collections);
        safeSetItem(V3_KEYS.migrated, '1');

        return true;
    }

    let stateCache = {
        profile: { uid: LOCAL_UID, nickname: 'Sinefil', yearlyGoal: 50, viewMode: 'grid' },
        watchlist: [],
        community: [],
        reviews: {},
        collections: [...(Cat.DEFAULT_COLLECTIONS || ['Hafta Sonu', 'Başyapıtlar'])]
    };

    function persistCache() {
        safeSetItem(V3_KEYS.profile, stateCache.profile);
        safeSetItem(V3_KEYS.watchlist, stateCache.watchlist);
        safeSetItem(V3_KEYS.community, stateCache.community);
        safeSetItem(V3_KEYS.reviews, stateCache.reviews);
        safeSetItem(V3_KEYS.collections, stateCache.collections);
    }

    async function loadAll() {
        const migratedFromV2 = migrateV2IfNeeded();

        const savedProfile = safeJsonParse(localStorage.getItem(V3_KEYS.profile), null);
        const goalNum = Number(savedProfile?.yearlyGoal);
        const profile = {
            uid: savedProfile?.uid || LOCAL_UID,
            nickname: (savedProfile?.nickname && String(savedProfile.nickname).trim()) || 'Sinefil',
            yearlyGoal: Number.isFinite(goalNum) && goalNum >= 1 && goalNum <= 999 ? Math.round(goalNum) : 50,
            viewMode: savedProfile?.viewMode === 'list' ? 'list' : 'grid'
        };

        const rawWl = safeJsonParse(localStorage.getItem(V3_KEYS.watchlist), []);
        const watchlist = Array.isArray(rawWl)
            ? rawWl.map(sanitizeWatchlistItem).filter(Boolean)
            : [];

        const rawColRaw = localStorage.getItem(V3_KEYS.collections);
        const rawCollections = rawColRaw ? safeJsonParse(rawColRaw, null) : null;
        const collections = sanitizeCollectionsList(rawCollections, watchlist);

        const commMap = buildDefaultCommunityMap();
        const rawComm = safeJsonParse(localStorage.getItem(V3_KEYS.community), []);
        if (Array.isArray(rawComm)) {
            rawComm.forEach(c => {
                const clean = sanitizeCommunityEntry(c, commMap.get(c?.id));
                if (clean) commMap.set(clean.id, clean);
            });
        }
        const community = Array.from(commMap.values());

        const rawReviews = safeJsonParse(localStorage.getItem(V3_KEYS.reviews), {});
        const reviews = (rawReviews && typeof rawReviews === 'object') ? rawReviews : {};

        stateCache = { profile, watchlist, community, reviews, collections };
        persistCache();

        return {
            migratedFromV2,
            profile: { ...stateCache.profile },
            watchlist: [...stateCache.watchlist],
            community: [...stateCache.community],
            reviews: { ...stateCache.reviews },
            collections: [...stateCache.collections]
        };
    }

    async function saveProfile(nickname) {
        stateCache.profile = {
            ...stateCache.profile,
            nickname: String(nickname || 'Sinefil').trim() || 'Sinefil'
        };
        safeSetItem(V3_KEYS.profile, stateCache.profile);
        return { ...stateCache.profile };
    }

    async function saveYearlyGoal(goal) {
        const num = Math.max(1, Math.min(999, Math.round(Number(goal) || 50)));
        stateCache.profile = { ...stateCache.profile, yearlyGoal: num };
        safeSetItem(V3_KEYS.profile, stateCache.profile);
        return { ...stateCache.profile };
    }

    async function saveViewMode(mode) {
        const cleanMode = mode === 'list' ? 'list' : 'grid';
        stateCache.profile = { ...stateCache.profile, viewMode: cleanMode };
        safeSetItem(V3_KEYS.profile, stateCache.profile);
        return { ...stateCache.profile };
    }

    // Kullanıcı Tanımlı Özel Liste CRUD
    async function createCollection(rawName) {
        const name = String(rawName || '').trim().slice(0, 36);
        if (!name) return { ok: false, error: 'Liste adı boş olamaz.', collections: [...stateCache.collections] };

        const norm = Cat.normalizeTurkishText(name);
        if (stateCache.collections.some(c => Cat.normalizeTurkishText(c) === norm)) {
            return { ok: false, error: 'Bu isimde bir özel liste zaten var.', collections: [...stateCache.collections] };
        }

        stateCache.collections.push(name);
        safeSetItem(V3_KEYS.collections, stateCache.collections);
        return { ok: true, name, collections: [...stateCache.collections] };
    }

    async function renameCollection(oldName, rawNewName) {
        const newName = String(rawNewName || '').trim().slice(0, 36);
        if (!newName) return { ok: false, error: 'Yeni liste adı boş olamaz.' };

        const oldIdx = stateCache.collections.indexOf(oldName);
        if (oldIdx < 0) return { ok: false, error: 'Liste bulunamadı.' };

        const newNorm = Cat.normalizeTurkishText(newName);
        const dupIdx = stateCache.collections.findIndex(c => Cat.normalizeTurkishText(c) === newNorm);
        if (dupIdx >= 0 && dupIdx !== oldIdx) {
            return { ok: false, error: 'Bu isimde başka bir liste zaten var.' };
        }

        stateCache.collections[oldIdx] = newName;
        stateCache.watchlist = stateCache.watchlist.map(item => {
            if (!Array.isArray(item.collectionTags) || !item.collectionTags.includes(oldName)) return item;
            const nextTags = item.collectionTags
                .map(t => (t === oldName ? newName : t))
                .filter((t, i, arr) => arr.indexOf(t) === i);
            return { ...item, collectionTags: nextTags };
        });

        safeSetItem(V3_KEYS.collections, stateCache.collections);
        safeSetItem(V3_KEYS.watchlist, stateCache.watchlist);
        return {
            ok: true,
            collections: [...stateCache.collections],
            watchlist: [...stateCache.watchlist]
        };
    }

    async function deleteCollection(name) {
        stateCache.collections = stateCache.collections.filter(c => c !== name);
        stateCache.watchlist = stateCache.watchlist.map(item => {
            if (!Array.isArray(item.collectionTags) || !item.collectionTags.includes(name)) return item;
            return {
                ...item,
                collectionTags: item.collectionTags.filter(t => t !== name)
            };
        });
        safeSetItem(V3_KEYS.collections, stateCache.collections);
        safeSetItem(V3_KEYS.watchlist, stateCache.watchlist);
        return {
            collections: [...stateCache.collections],
            watchlist: [...stateCache.watchlist]
        };
    }

    async function upsertWatchlistItem(item) {
        const clean = sanitizeWatchlistItem(item);
        if (!clean) return null;
        const idx = stateCache.watchlist.findIndex(w => w.id === clean.id);
        if (idx >= 0) stateCache.watchlist[idx] = clean;
        else stateCache.watchlist.unshift(clean);
        safeSetItem(V3_KEYS.watchlist, stateCache.watchlist);
        return clean;
    }

    async function restoreWatchlistItemAt(item, index) {
        const clean = sanitizeWatchlistItem(item);
        if (!clean) return null;
        stateCache.watchlist = stateCache.watchlist.filter(w => w.id !== clean.id);
        const safeIdx = Math.max(0, Math.min(Number(index) || 0, stateCache.watchlist.length));
        stateCache.watchlist.splice(safeIdx, 0, clean);
        safeSetItem(V3_KEYS.watchlist, stateCache.watchlist);
        return [...stateCache.watchlist];
    }

    async function updateWatchlistItem(mediaId, patch) {
        const idx = stateCache.watchlist.findIndex(w => w.id === mediaId);
        if (idx < 0) return null;
        const updated = sanitizeWatchlistItem({ ...stateCache.watchlist[idx], ...patch, id: mediaId });
        if (!updated) return null;
        stateCache.watchlist[idx] = updated;
        safeSetItem(V3_KEYS.watchlist, stateCache.watchlist);
        return updated;
    }

    async function deleteWatchlistItem(mediaId) {
        stateCache.watchlist = stateCache.watchlist.filter(w => w.id !== mediaId);
        safeSetItem(V3_KEYS.watchlist, stateCache.watchlist);
        return true;
    }

    async function upsertCommunityMedia(entry) {
        const idx = stateCache.community.findIndex(c => c.id === entry.id);
        const clean = sanitizeCommunityEntry(entry, idx >= 0 ? stateCache.community[idx] : null);
        if (!clean) return null;
        if (idx >= 0) stateCache.community[idx] = clean;
        else stateCache.community.push(clean);
        safeSetItem(V3_KEYS.community, stateCache.community);
        return clean;
    }

    async function applyEnrichedMeta(mediaId, meta) {
        if (!mediaId || !meta) return { watchlistItem: null, communityItem: null };
        let wlUpdated = null;
        let commUpdated = null;

        const wIdx = stateCache.watchlist.findIndex(w => w.id === mediaId);
        if (wIdx >= 0) {
            const cur = stateCache.watchlist[wIdx];
            const patch = {};
            if (!cur.poster && meta.poster) patch.poster = meta.poster;
            if (!cur.durationMin && meta.durationMin) patch.durationMin = meta.durationMin;
            if (cur.type === 'Dizi') {
                if (!cur.tvmazeId && meta.tvmazeId) patch.tvmazeId = meta.tvmazeId;
                if (!cur.totalSeasons && meta.totalSeasons) patch.totalSeasons = meta.totalSeasons;
                if (!cur.totalEpisodes && meta.totalEpisodes) patch.totalEpisodes = meta.totalEpisodes;
                if (!cur.seasonEpisodeCounts && meta.seasonEpisodeCounts) {
                    patch.seasonEpisodeCounts = meta.seasonEpisodeCounts;
                    const calc = computeCumulativeFromSeasonCounts(cur.season, cur.episode, meta.seasonEpisodeCounts);
                    if (calc !== null && calc > (cur.totalWatchedEpisodes || 0)) {
                        patch.totalWatchedEpisodes = calc;
                    }
                }
            }
            if (Object.keys(patch).length > 0) {
                wlUpdated = sanitizeWatchlistItem({ ...cur, ...patch });
                stateCache.watchlist[wIdx] = wlUpdated;
                safeSetItem(V3_KEYS.watchlist, stateCache.watchlist);
            }
        }

        const cIdx = stateCache.community.findIndex(c => c.id === mediaId);
        if (cIdx >= 0) {
            const cur = stateCache.community[cIdx];
            const patch = {};
            if (!cur.poster && meta.poster) patch.poster = meta.poster;
            if (!cur.durationMin && meta.durationMin) patch.durationMin = meta.durationMin;
            if (cur.type === 'Dizi') {
                if (!cur.tvmazeId && meta.tvmazeId) patch.tvmazeId = meta.tvmazeId;
                if (!cur.totalSeasons && meta.totalSeasons) patch.totalSeasons = meta.totalSeasons;
                if (!cur.totalEpisodes && meta.totalEpisodes) patch.totalEpisodes = meta.totalEpisodes;
                if (!cur.seasonEpisodeCounts && meta.seasonEpisodeCounts) patch.seasonEpisodeCounts = meta.seasonEpisodeCounts;
            }
            if (Object.keys(patch).length > 0) {
                commUpdated = sanitizeCommunityEntry({ ...cur, ...patch }, cur);
                stateCache.community[cIdx] = commUpdated;
                safeSetItem(V3_KEYS.community, stateCache.community);
            }
        }

        return { watchlistItem: wlUpdated, communityItem: commUpdated };
    }

    async function getReviews(mediaId) {
        const list = stateCache.reviews[mediaId];
        return Array.isArray(list) ? [...list] : [];
    }

    async function saveReview(mediaId, reviewPayload) {
        if (!Array.isArray(stateCache.reviews[mediaId])) {
            stateCache.reviews[mediaId] = [];
        }
        const idx = stateCache.reviews[mediaId].findIndex(r => r.uid === reviewPayload.uid);
        if (idx >= 0) {
            stateCache.reviews[mediaId][idx] = {
                ...stateCache.reviews[mediaId][idx],
                ...reviewPayload
            };
        } else {
            stateCache.reviews[mediaId].unshift(reviewPayload);
        }
        safeSetItem(V3_KEYS.reviews, stateCache.reviews);
        return [...stateCache.reviews[mediaId]];
    }

    async function toggleReviewLike(mediaId, reviewUid, actorUid) {
        const list = stateCache.reviews[mediaId] || [];
        const target = list.find(r => (r.docId || r.uid) === reviewUid);
        if (!target) return list;

        const likedBy = Array.isArray(target.likedBy) ? [...target.likedBy] : [];
        const idx = likedBy.indexOf(actorUid);
        if (idx >= 0) likedBy.splice(idx, 1);
        else likedBy.push(actorUid);

        target.likedBy = likedBy;
        target.likes = likedBy.length;
        safeSetItem(V3_KEYS.reviews, stateCache.reviews);
        return [...list];
    }

    function createExportPayload() {
        return {
            app: 'SineListe',
            version: 3,
            exportedAt: new Date().toISOString(),
            nickname: stateCache.profile.nickname,
            yearlyGoal: stateCache.profile.yearlyGoal,
            collections: stateCache.collections,
            watchlist: stateCache.watchlist
        };
    }

    async function importBackupPayload(parsed) {
        const importedList = Array.isArray(parsed) ? parsed : parsed?.watchlist;
        if (!Array.isArray(importedList)) {
            throw new Error('Geçersiz dosya formatı');
        }

        const existingMap = new Map(stateCache.watchlist.map(w => [w.id, w]));
        let importedCount = 0;

        importedList.forEach(rawItem => {
            const clean = sanitizeWatchlistItem(rawItem);
            if (clean) {
                existingMap.set(clean.id, clean);
                importedCount++;
            }
        });

        stateCache.watchlist = Array.from(existingMap.values());
        const mergedCols = sanitizeCollectionsList(
            [...stateCache.collections, ...(Array.isArray(parsed?.collections) ? parsed.collections : [])],
            stateCache.watchlist
        );
        stateCache.collections = mergedCols;

        safeSetItem(V3_KEYS.watchlist, stateCache.watchlist);
        safeSetItem(V3_KEYS.collections, stateCache.collections);

        return {
            importedCount,
            watchlist: [...stateCache.watchlist],
            collections: [...stateCache.collections]
        };
    }

    global.SineListeStorage = {
        LOCAL_UID,
        loadAll,
        saveProfile,
        saveYearlyGoal,
        saveViewMode,
        createCollection,
        renameCollection,
        deleteCollection,
        upsertWatchlistItem,
        restoreWatchlistItemAt,
        updateWatchlistItem,
        deleteWatchlistItem,
        upsertCommunityMedia,
        applyEnrichedMeta,
        computeCumulativeFromSeasonCounts,
        getReviews,
        saveReview,
        toggleReviewLike,
        createExportPayload,
        importBackupPayload,
        sanitizeWatchlistItem
    };
})(window);
