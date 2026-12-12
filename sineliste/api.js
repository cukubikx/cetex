/* =========================================================
   SineListe — Ticari Kullanıma Uygun Hibrit Arama Motoru
   YALNIZCA:
     1) iTunes Search API (country=tr, media=movie)
     2) TVmaze API (search/shows + shows/{id}/episodes)
     3) Wikidata API (CC0: labels tr/en, P31, P577/P580, P136, P2047)
   Ayrıca BUILTIN_CATALOG afişlerini tembel (lazy) yükleyip önbellekler.
   ========================================================= */

(function (global) {
    'use strict';

    const Cat = global.SineListeCatalog;

    const POSTER_CACHE_KEY = 'sineliste_v3_media_cache';
    const CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 gün

    const WIKIDATA_FILM_TYPES = new Set([
        'Q11424',     // film
        'Q24869',     // feature film
        'Q202866',    // animated film
        'Q506240',    // television film
        'Q24862',     // short film
        'Q93204'      // documentary film
    ]);

    const WIKIDATA_SERIES_TYPES = new Set([
        'Q5398426',   // television series
        'Q581714',    // animated television series
        'Q526877',    // television miniseries
        'Q1259759',   // miniseries
        'Q63952888',  // anime television series
        'Q15416'      // television program
    ]);

    const WIKIDATA_GENRE_MAP = {
        'Q130232': 'Dram',
        'Q157443': 'Komedi',
        'Q188473': 'Aksiyon',
        'Q471839': 'Bilim Kurgu',
        'Q24925': 'Bilim Kurgu',
        'Q157394': 'Fantastik',
        'Q2484376': 'Gerilim',
        'Q1341051': 'Gerilim',
        'Q959790': 'Suç',
        'Q459290': 'Suç',
        'Q200092': 'Korku',
        'Q1054574': 'Romantik',
        'Q860626': 'Romantik',
        'Q93204': 'Belgesel',
        'Q202866': 'Animasyon',
        'Q581714': 'Animasyon',
        'Q1107': 'Animasyon'
    };

    // ==========================================
    // YEREL AFİŞ & BÖLÜM ÖNBELLEĞİ
    // ==========================================
    function loadMediaCache() {
        try {
            const parsed = JSON.parse(localStorage.getItem(POSTER_CACHE_KEY) || '{}');
            return parsed && typeof parsed === 'object' ? parsed : {};
        } catch (err) {
            return {};
        }
    }

    function saveMediaCache(cacheObj) {
        try {
            localStorage.setItem(POSTER_CACHE_KEY, JSON.stringify(cacheObj));
        } catch (err) {
            console.warn('Önbellek yazma hatası:', err);
        }
    }

    function getCachedMediaMeta(mediaId) {
        if (!mediaId) return null;
        const cache = loadMediaCache();
        return cache[mediaId] || null;
    }

    function setCachedMediaMeta(mediaId, meta) {
        if (!mediaId || !meta) return;
        const cache = loadMediaCache();
        cache[mediaId] = {
            ...(cache[mediaId] || {}),
            ...meta,
            checkedAt: Date.now()
        };
        saveMediaCache(cache);
    }

    // ==========================================
    // ANLIK YEREL + TOPLULUK EŞLEŞMELERİ
    // ==========================================
    function getInstantCatalogMatches(query, communityMedia) {
        const cache = loadMediaCache();
        const pool = new Map();

        Cat.BUILTIN_CATALOG.forEach(item => {
            const cached = cache[item.id] || {};
            pool.set(item.id, {
                id: item.id,
                title: item.title,
                enTitle: item.searchEn || '',
                type: item.type,
                year: item.year || null,
                genre: item.genre || 'Belirtilmedi',
                durationMin: cached.durationMin || item.durationMin || null,
                poster: cached.poster || item.poster || '',
                tvmazeId: cached.tvmazeId || null,
                totalSeasons: cached.totalSeasons || null,
                totalEpisodes: cached.totalEpisodes || null,
                seasonEpisodeCounts: cached.seasonEpisodeCounts || null,
                overview: item.overview || '',
                rating: item.seedAvg || null,
                source: 'Popüler Katalog'
            });
        });

        (communityMedia || []).forEach(c => {
            if (!c || !c.id) return;
            const existing = pool.get(c.id);
            const cached = cache[c.id] || {};
            pool.set(c.id, {
                id: c.id,
                title: c.title,
                enTitle: existing?.enTitle || '',
                type: c.type || existing?.type || 'Film',
                year: c.year || existing?.year || null,
                genre: c.genre || existing?.genre || 'Belirtilmedi',
                durationMin: c.durationMin || cached.durationMin || existing?.durationMin || null,
                poster: c.poster || cached.poster || existing?.poster || '',
                tvmazeId: c.tvmazeId || cached.tvmazeId || existing?.tvmazeId || null,
                totalSeasons: c.totalSeasons || cached.totalSeasons || existing?.totalSeasons || null,
                totalEpisodes: c.totalEpisodes || cached.totalEpisodes || existing?.totalEpisodes || null,
                seasonEpisodeCounts: c.seasonEpisodeCounts || cached.seasonEpisodeCounts || existing?.seasonEpisodeCounts || null,
                overview: c.overview || existing?.overview || '',
                rating: c.ratingCount > 0 ? c.averageRating : (existing?.rating || null),
                source: c.ratingCount > 0 ? 'Topluluk' : 'Popüler Katalog'
            });
        });

        return Array.from(pool.values())
            .filter(item =>
                Cat.matchesPrefixQuery(item.title, query) ||
                (item.enTitle && Cat.matchesPrefixQuery(item.enTitle, query))
            )
            .slice(0, 6);
    }

    // ==========================================
    // 1. iTunes Search API (country=tr, media=movie)
    // ==========================================
    async function fetchItunesMovies(query, limit = 6) {
        const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&country=tr&media=movie&limit=${limit}`;
        const res = await fetch(url);
        if (!res.ok) return [];
        const data = await res.json();

        return (data.results || []).map(m => {
            const year = m.releaseDate ? parseInt(m.releaseDate.slice(0, 4), 10) : null;
            const poster = m.artworkUrl100 ? m.artworkUrl100.replace('100x100bb', '300x450bb') : '';
            const durationMin = m.trackTimeMillis ? Math.round(Number(m.trackTimeMillis) / 60000) : null;

            return {
                id: Cat.slugifyMediaId(m.trackName, year, 'Film'),
                title: m.trackName || '',
                type: 'Film',
                year: Number.isFinite(year) ? year : null,
                genre: Cat.mapExternalGenreToTurkish(m.primaryGenreName || '', 'Dram'),
                durationMin: durationMin && durationMin > 0 ? durationMin : null,
                poster,
                overview: (m.shortDescription || m.longDescription || '').slice(0, 175),
                rating: null,
                source: 'iTunes TR'
            };
        }).filter(item => Boolean(item.title));
    }

    // ==========================================
    // 2. TVmaze API (search/shows & shows/{id}/episodes)
    // ==========================================
    async function fetchTvMazeShows(query, limit = 6) {
        const res = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`);
        if (!res.ok) return [];
        const list = await res.json();

        return (list || []).slice(0, limit).map(entry => {
            const s = entry.show || {};
            const year = s.premiered ? parseInt(s.premiered.slice(0, 4), 10) : null;
            const cleanOverview = (s.summary || '').replace(/<[^>]+>/g, '').trim();
            const durationMin = Number(s.averageRuntime || s.runtime || 0) || null;
            const rawGenres = Array.isArray(s.genres) ? s.genres.join(' ') : '';

            return {
                id: Cat.slugifyMediaId(s.name, year, 'Dizi'),
                title: s.name || '',
                type: 'Dizi',
                year: Number.isFinite(year) ? year : null,
                genre: Cat.mapExternalGenreToTurkish(rawGenres, 'Dram'),
                durationMin,
                poster: s.image?.medium || s.image?.original || '',
                tvmazeId: s.id || null,
                overview: cleanOverview.slice(0, 175),
                rating: s.rating?.average || null,
                source: 'TVmaze'
            };
        }).filter(item => Boolean(item.title));
    }

    async function fetchTvMazeShowEpisodes(tvmazeId) {
        const idNum = Number(tvmazeId);
        if (!Number.isFinite(idNum) || idNum <= 0) return null;

        try {
            const res = await fetch(`https://api.tvmaze.com/shows/${idNum}/episodes`);
            if (!res.ok) return null;
            const episodes = await res.json();
            if (!Array.isArray(episodes) || episodes.length === 0) return null;

            const seasonEpisodeCounts = {};
            let totalEpisodes = 0;
            let runtimeSum = 0;
            let runtimeCount = 0;

            episodes.forEach(ep => {
                const sNum = Number(ep?.season);
                if (!Number.isFinite(sNum) || sNum <= 0) return;
                seasonEpisodeCounts[sNum] = (seasonEpisodeCounts[sNum] || 0) + 1;
                totalEpisodes++;
                const rt = Number(ep?.runtime);
                if (Number.isFinite(rt) && rt > 0) {
                    runtimeSum += rt;
                    runtimeCount++;
                }
            });

            const seasonNums = Object.keys(seasonEpisodeCounts).map(Number);
            const totalSeasons = seasonNums.length > 0 ? Math.max(...seasonNums) : 0;
            const avgRuntime = runtimeCount > 0 ? Math.round(runtimeSum / runtimeCount) : null;

            return {
                tvmazeId: idNum,
                totalSeasons,
                totalEpisodes,
                seasonEpisodeCounts,
                avgRuntime
            };
        } catch (err) {
            console.warn('TVmaze bölüm bilgisi alınamadı:', err);
            return null;
        }
    }

    // ==========================================
    // 3. Wikidata API (CC0) + TVmaze/iTunes Zenginleştirme
    // ==========================================
    async function fetchWikidataMedia(query) {
        const searchUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(query)}&language=tr&uselang=tr&type=item&limit=8&format=json&origin=*`;
        const searchRes = await fetch(searchUrl);
        if (!searchRes.ok) return [];
        const searchData = await searchRes.json();
        const hits = searchData?.search || [];
        if (hits.length === 0) return [];

        const ids = hits.map(h => h.id).filter(Boolean).slice(0, 8);
        if (ids.length === 0) return [];

        const entUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(ids.join('|'))}&props=labels|descriptions|claims&languages=tr|en&format=json&origin=*`;
        const entRes = await fetch(entUrl);
        if (!entRes.ok) return [];
        const entData = await entRes.json();
        const entities = entData?.entities || {};

        const results = [];
        for (const id of ids) {
            const ent = entities[id];
            if (!ent) continue;

            const trTitle = ent.labels?.tr?.value || '';
            const enTitle = ent.labels?.en?.value || '';
            const title = trTitle || enTitle;
            if (!title) continue;

            const descTr = ent.descriptions?.tr?.value || '';
            const descEn = ent.descriptions?.en?.value || '';
            const descNorm = Cat.normalizeTurkishText(`${descTr} ${descEn}`);

            const p31Claims = ent.claims?.P31 || [];
            const instanceIds = p31Claims
                .map(c => c?.mainsnak?.datavalue?.value?.id)
                .filter(Boolean);

            const isSeriesByClaim = instanceIds.some(qid => WIKIDATA_SERIES_TYPES.has(qid));
            const isFilmByClaim = instanceIds.some(qid => WIKIDATA_FILM_TYPES.has(qid));
            const isSeriesByDesc = descNorm.includes('dizi') || descNorm.includes('television series') || descNorm.includes('tv series');
            const isFilmByDesc = descNorm.includes('film') || descNorm.includes('movie');

            if (!isSeriesByClaim && !isFilmByClaim && !isSeriesByDesc && !isFilmByDesc) continue;
            if (descNorm.includes('oyuncu') || descNorm.includes('yonetmen') || descNorm.includes('karakter')) continue;

            const type = (isSeriesByClaim || (isSeriesByDesc && !isFilmByClaim)) ? 'Dizi' : 'Film';

            // Yıl (P577 veya P580)
            let year = null;
            const dateClaim = ent.claims?.P577?.[0] || ent.claims?.P580?.[0];
            const rawTime = dateClaim?.mainsnak?.datavalue?.value?.time || '';
            const yMatch = rawTime.match(/[+-]?(\d{4})-/);
            if (yMatch) {
                const parsedY = parseInt(yMatch[1], 10);
                if (parsedY >= 1900 && parsedY <= 2035) year = parsedY;
            }
            if (!year) {
                const descYear = `${descTr} ${descEn}`.match(/\b(19[5-9]\d|20[0-3]\d)\b/);
                if (descYear) year = parseInt(descYear[1], 10);
            }

            // Süre (P2047)
            let durationMin = null;
            const durClaim = ent.claims?.P2047?.[0]?.mainsnak?.datavalue?.value;
            if (durClaim && durClaim.amount) {
                const rawDur = Math.round(Math.abs(parseFloat(durClaim.amount)));
                if (Number.isFinite(rawDur) && rawDur > 0 && rawDur < 600) {
                    durationMin = rawDur;
                }
            }

            // Tür (P136)
            let genre = 'Belirtilmedi';
            const genreClaims = ent.claims?.P136 || [];
            for (const gc of genreClaims) {
                const gId = gc?.mainsnak?.datavalue?.value?.id;
                if (gId && WIKIDATA_GENRE_MAP[gId]) {
                    genre = WIKIDATA_GENRE_MAP[gId];
                    break;
                }
            }
            if (genre === 'Belirtilmedi' && (descTr || descEn)) {
                genre = Cat.mapExternalGenreToTurkish(`${descTr} ${descEn}`, 'Belirtilmedi');
            }

            results.push({
                id: Cat.slugifyMediaId(title, year, type),
                title,
                enTitle,
                type,
                year,
                genre,
                durationMin,
                poster: '',
                tvmazeId: null,
                overview: descTr || descEn || '',
                rating: null,
                source: 'Wikidata'
            });
        }

        return results.slice(0, 5);
    }

    function pickBestExternalMatch(target, candidates) {
        if (!Array.isArray(candidates) || candidates.length === 0) return null;
        const targetNames = [target.enTitle, target.title]
            .filter(Boolean)
            .map(n => Cat.normalizeTurkishText(n));

        let best = null;
        let bestScore = -1;

        for (const cand of candidates) {
            const cNorm = Cat.normalizeTurkishText(cand.title);
            let score = 0;

            for (const tn of targetNames) {
                if (cNorm === tn) score = Math.max(score, 100);
                else if (cNorm.includes(tn) || tn.includes(cNorm)) score = Math.max(score, 65);
            }
            if (target.year && cand.year) {
                const diff = Math.abs(target.year - cand.year);
                if (diff === 0) score += 30;
                else if (diff <= 1) score += 15;
                else if (diff > 4) score -= 25;
            }
            if (cand.poster) score += 10;

            if (score > bestScore) {
                bestScore = score;
                best = cand;
            }
        }

        return bestScore >= 55 ? best : null;
    }

    // Wikidata İngilizce karşılığı ile iTunes/TVmaze'den güvenli afiş, süre ve tvmazeId zenginleştirme
    async function enrichSingleItemFromAPIs(item) {
        const searchTerm = (item.enTitle && item.enTitle.trim()) || item.title;
        if (!searchTerm) return item;

        try {
            if (item.type === 'Dizi') {
                const tvMatches = await fetchTvMazeShows(searchTerm, 5);
                const best = pickBestExternalMatch(item, tvMatches);
                if (best) {
                    return {
                        ...item,
                        poster: item.poster || best.poster || '',
                        durationMin: item.durationMin || best.durationMin || null,
                        tvmazeId: item.tvmazeId || best.tvmazeId || null,
                        genre: (item.genre && item.genre !== 'Belirtilmedi') ? item.genre : (best.genre || 'Belirtilmedi'),
                        overview: item.overview || best.overview || '',
                        rating: item.rating || best.rating || null
                    };
                }
            } else {
                const itMatches = await fetchItunesMovies(searchTerm, 5);
                const best = pickBestExternalMatch(item, itMatches);
                if (best) {
                    return {
                        ...item,
                        poster: item.poster || best.poster || '',
                        durationMin: item.durationMin || best.durationMin || null,
                        genre: (item.genre && item.genre !== 'Belirtilmedi') ? item.genre : (best.genre || 'Belirtilmedi'),
                        overview: item.overview || best.overview || ''
                    };
                }
            }
        } catch (err) {
            console.warn('Zenginleştirme hatası:', err);
        }
        return item;
    }

    // ==========================================
    // PARALEL HİBRİT ARAMA & AKILLI BİRLEŞTİRME
    // ==========================================
    async function searchAllMediaSources(query, communityMedia) {
        const trimmed = String(query || '').trim();
        if (trimmed.length < 2) return [];

        const words = trimmed.split(/\s+/);
        const rootQuery = words.length > 1 && words[words.length - 1].length <= 2
            ? words.slice(0, -1).join(' ')
            : trimmed;

        const [itunesRes, tvmazeRes, wikidataRes] = await Promise.allSettled([
            fetchItunesMovies(rootQuery, 6),
            fetchTvMazeShows(rootQuery, 6),
            fetchWikidataMedia(rootQuery)
        ]);

        const itunesList = itunesRes.status === 'fulfilled' ? itunesRes.value : [];
        const tvmazeList = tvmazeRes.status === 'fulfilled' ? tvmazeRes.value : [];
        let wikidataList = wikidataRes.status === 'fulfilled' ? wikidataRes.value : [];

        // Wikidata sonuçlarını önce mevcut itunes/tvmaze havuzuyla eşleştir, afişsiz kalan ilk 2'sini enTitle ile zenginleştir
        const toEnrichPromises = [];
        wikidataList = wikidataList.map(wd => {
            const localPool = wd.type === 'Dizi' ? tvmazeList : itunesList;
            const quickMatch = pickBestExternalMatch(wd, localPool);
            if (quickMatch) {
                return {
                    ...wd,
                    poster: wd.poster || quickMatch.poster || '',
                    durationMin: wd.durationMin || quickMatch.durationMin || null,
                    tvmazeId: wd.tvmazeId || quickMatch.tvmazeId || null,
                    genre: (wd.genre && wd.genre !== 'Belirtilmedi') ? wd.genre : (quickMatch.genre || 'Belirtilmedi')
                };
            }
            return wd;
        });

        const needsEnrich = wikidataList
            .filter(wd => !wd.poster && wd.enTitle && Cat.normalizeTurkishText(wd.enTitle) !== Cat.normalizeTurkishText(rootQuery))
            .slice(0, 2);

        if (needsEnrich.length > 0) {
            needsEnrich.forEach(wd => toEnrichPromises.push(enrichSingleItemFromAPIs(wd)));
            const enrichedResults = await Promise.allSettled(toEnrichPromises);
            const enrichedMap = new Map();
            enrichedResults.forEach(r => {
                if (r.status === 'fulfilled' && r.value) {
                    enrichedMap.set(r.value.id, r.value);
                }
            });
            wikidataList = wikidataList.map(wd => enrichedMap.get(wd.id) || wd);
        }

        const combined = [
            ...getInstantCatalogMatches(trimmed, communityMedia),
            ...itunesList,
            ...tvmazeList,
            ...wikidataList
        ];

        // Akıllı tekilleştirme (aynı başlık+format veya enTitle eşleşmesi)
        const deduped = new Map();
        for (const item of combined) {
            if (!item || !item.title) continue;
            const primaryKey = `${Cat.normalizeTurkishText(item.title)}-${item.type}`;
            const altKey = item.enTitle ? `${Cat.normalizeTurkishText(item.enTitle)}-${item.type}` : null;
            const matchKey = deduped.has(primaryKey)
                ? primaryKey
                : (altKey && deduped.has(altKey) ? altKey : primaryKey);

            if (!deduped.has(matchKey)) {
                deduped.set(matchKey, item);
            } else {
                const prev = deduped.get(matchKey);
                deduped.set(matchKey, {
                    ...prev,
                    poster: prev.poster || item.poster || '',
                    year: prev.year || item.year || null,
                    durationMin: prev.durationMin || item.durationMin || null,
                    tvmazeId: prev.tvmazeId || item.tvmazeId || null,
                    totalSeasons: prev.totalSeasons || item.totalSeasons || null,
                    totalEpisodes: prev.totalEpisodes || item.totalEpisodes || null,
                    seasonEpisodeCounts: prev.seasonEpisodeCounts || item.seasonEpisodeCounts || null,
                    genre: (prev.genre && prev.genre !== 'Belirtilmedi') ? prev.genre : (item.genre || 'Belirtilmedi'),
                    overview: prev.overview || item.overview || '',
                    rating: prev.rating || item.rating || null
                });
            }
        }

        return Array.from(deduped.values()).slice(0, 9);
    }

    // ==========================================
    // 4. BUILTIN_CATALOG TEMBEL (LAZY) AFİŞ & BÖLÜM ÖNBELLEKLEYİCİ
    // ==========================================
    let lazyHydrationRunning = false;

    async function hydrateMissingPostersLazy(items, onItemEnriched) {
        if (lazyHydrationRunning || !Array.isArray(items) || items.length === 0) return;
        lazyHydrationRunning = true;

        try {
            const cache = loadMediaCache();
            const now = Date.now();
            const builtinById = new Map(Cat.BUILTIN_CATALOG.map(b => [b.id, b]));

            const queue = items.filter(item => {
                if (!item || !item.id || !item.title) return false;
                const needsPoster = !item.poster;
                const needsEpInfo = item.type === 'Dizi' && !item.totalEpisodes;
                if (!needsPoster && !needsEpInfo) return false;

                const cached = cache[item.id];
                if (cached && cached.checkedAt && (now - cached.checkedAt) < CACHE_TTL_MS) {
                    // Önbellekte zaten afiş/bölüm varsa direkt uygula, yoksa tekrar sorgulama
                    if (cached.poster || cached.totalEpisodes) {
                        if (typeof onItemEnriched === 'function') {
                            onItemEnriched(item.id, cached);
                        }
                    }
                    return false;
                }
                return true;
            });

            // 2'şerli nazik paketler halinde arka planda sorgula
            for (let i = 0; i < queue.length; i += 2) {
                const batch = queue.slice(i, i + 2);
                await Promise.allSettled(batch.map(async (item) => {
                    const builtin = builtinById.get(item.id);
                    const enriched = await enrichSingleItemFromAPIs({
                        ...item,
                        enTitle: item.enTitle || builtin?.searchEn || ''
                    });

                    let epInfo = null;
                    if (enriched.type === 'Dizi' && enriched.tvmazeId) {
                        epInfo = await fetchTvMazeShowEpisodes(enriched.tvmazeId);
                    }

                    const meta = {
                        poster: enriched.poster || '',
                        durationMin: epInfo?.avgRuntime || enriched.durationMin || item.durationMin || null,
                        tvmazeId: enriched.tvmazeId || null,
                        totalSeasons: epInfo?.totalSeasons || null,
                        totalEpisodes: epInfo?.totalEpisodes || null,
                        seasonEpisodeCounts: epInfo?.seasonEpisodeCounts || null
                    };

                    setCachedMediaMeta(item.id, meta);

                    if ((meta.poster || meta.totalEpisodes) && typeof onItemEnriched === 'function') {
                        onItemEnriched(item.id, meta);
                    }
                }));

                if (i + 2 < queue.length) {
                    await new Promise(resolve => setTimeout(resolve, 320));
                }
            }
        } catch (err) {
            console.warn('Tembel afiş yükleme hatası:', err);
        } finally {
            lazyHydrationRunning = false;
        }
    }

    global.SineListeAPI = {
        getInstantCatalogMatches,
        fetchItunesMovies,
        fetchTvMazeShows,
        fetchTvMazeShowEpisodes,
        fetchWikidataMedia,
        enrichSingleItemFromAPIs,
        searchAllMediaSources,
        hydrateMissingPostersLazy,
        getCachedMediaMeta,
        setCachedMediaMeta
    };
})(window);
