/* =========================================================
   SineListe — Ana Uygulama ve Arayüz Etkileşimleri
   - Hibrit Arama + TVmaze Sezon/Bölüm Zenginleştirme + Lazy Afiş
   - 4 Durumlu İzleme Takibi & Kümülatif Bölüm Sayacı
   - Kullanıcı Tanımlı Çoklu Özel Listeler (collectionTags[])
   - Kart / Kompakt Liste Görünümü & Sonuç Sayacı & Filtre Sıfırlama
   - Gelişmiş Sinefil Karnesi (Toplam Süre, Yıllık Hedef, Aylık Dağılım)
   - HTML5 Canvas PNG Top Listem Kartı & Modern Pano Kopyalama
   ========================================================= */

(function (global) {
    'use strict';

    const Cat = global.SineListeCatalog;
    const API = global.SineListeAPI;
    const Store = global.SineListeStorage;

    // ==========================================
    // 1. UYGULAMA DURUMU
    // ==========================================
    let currentUser = { uid: Store.LOCAL_UID, nickname: 'Sinefil', yearlyGoal: 50, viewMode: 'grid' };
    let userWatchlist = [];
    let communityMedia = [];
    let userCollections = [...(Cat.DEFAULT_COLLECTIONS || ['Hafta Sonu', 'Başyapıtlar'])];

    let activeMainTab = 'watchlist';
    let wlStatusFilter = 'all';
    let wlFormatFilter = 'all';
    let watchlistViewMode = 'grid'; // 'grid' | 'list'
    let lbTab = 'all';
    let personalizedShelfCollapsed = false;
    let currentShareSummaryText = '';

    let selectedSuggestion = null;
    let isManualMode = false;
    let currentSuggestions = [];
    let activeSuggestionIndex = -1;
    let searchDebounceTimer = null;
    let latestSearchSeq = 0;
    let selectedRateScore = 8;

    // Çoklu özel liste seçimleri
    let addSelectedCollections = new Set();
    let editSelectedCollections = new Set();
    let renamingCollectionName = null;

    // 5 saniyelik Geri Al (Undo) silme kuyruğu
    const pendingUndoDeletes = new Map();
    let undoTokenCounter = 0;

    // ==========================================
    // 2. BAŞLATMA & LAZY AFİŞ / BÖLÜM ZENGİNLEŞTİRME
    // ==========================================
    async function bootstrapApp() {
        const loaded = await Store.loadAll();
        currentUser = loaded.profile;
        userWatchlist = loaded.watchlist;
        communityMedia = loaded.community;
        userCollections = loaded.collections;
        watchlistViewMode = currentUser.viewMode === 'list' ? 'list' : 'grid';

        updateHeaderProfileUI();
        updateViewModeButtonsUI();
        syncCollectionUI();
        refreshAllViews();

        if (loaded.migratedFromV2 && userWatchlist.length > 0) {
            showToast(`Eski kayıtların (${userWatchlist.length} yapım) yeni sürüme aktarıldı.`, 'info');
        }

        setTimeout(() => {
            startLazyHydration();
        }, 400);
    }

    function startLazyHydration() {
        const mergedMap = new Map();
        userWatchlist.forEach(w => mergedMap.set(w.id, w));
        communityMedia.forEach(c => {
            if (!mergedMap.has(c.id)) mergedMap.set(c.id, c);
        });

        let refreshTimer = null;
        const scheduleQuietRefresh = () => {
            clearTimeout(refreshTimer);
            refreshTimer = setTimeout(() => {
                renderWatchlistGrid();
                renderPersonalizedRecommendations();
                if (activeMainTab === 'leaderboard') renderLeaderboard();
            }, 250);
        };

        API.hydrateMissingPostersLazy(Array.from(mergedMap.values()), async (mediaId, meta) => {
            const res = await Store.applyEnrichedMeta(mediaId, meta);
            if (res.watchlistItem) {
                const wIdx = userWatchlist.findIndex(w => w.id === mediaId);
                if (wIdx >= 0) userWatchlist[wIdx] = res.watchlistItem;
            }
            if (res.communityItem) {
                const cIdx = communityMedia.findIndex(c => c.id === mediaId);
                if (cIdx >= 0) communityMedia[cIdx] = res.communityItem;
            }
            if (res.watchlistItem || res.communityItem) {
                scheduleQuietRefresh();
            }
        });
    }

    function refreshAllViews() {
        updateWatchlistStats();
        renderWatchlistGrid();
        renderPersonalizedRecommendations();
        if (activeMainTab === 'leaderboard') {
            renderLeaderboard();
        }
    }

    function updateHeaderProfileUI() {
        const name = currentUser.nickname || 'Sinefil';
        const nameEl = document.getElementById('headerUserName');
        const badgeEl = document.getElementById('headerUserBadge');
        const avatarEl = document.getElementById('headerUserAvatar');
        const nickInput = document.getElementById('profileNicknameInput');

        if (nameEl) nameEl.textContent = name;
        if (nickInput) nickInput.value = name;
        if (badgeEl) badgeEl.textContent = 'Yerel Kayıt';
        if (avatarEl) avatarEl.textContent = name.trim().slice(0, 2).toUpperCase();
    }

    // ==========================================
    // 3. ORTAK GÖRSEL YARDIMCILAR & TOAST (UNDO DESTEKLİ)
    // ==========================================
    global.handlePosterError = function (imgEl) {
        if (!imgEl) return;
        imgEl.style.display = 'none';
        const fallback = imgEl.nextElementSibling;
        if (fallback) fallback.classList.remove('hidden');
    };

    function getPosterMarkup(posterUrl, title, type) {
        const icon = type === 'Dizi' ? 'ph-television' : 'ph-film-slate';
        const tone = type === 'Dizi'
            ? 'bg-indigo-950/60 text-indigo-300'
            : 'bg-amber-950/40 text-amber-300';

        if (posterUrl) {
            return `
                <img src="${Cat.escapeHTML(posterUrl)}" alt="${Cat.escapeHTML(title)}" loading="lazy"
                    onerror="handlePosterError(this)"
                    class="w-full h-full object-cover">
                <div class="hidden w-full h-full ${tone} flex flex-col items-center justify-center p-2 text-center">
                    <i class="ph-duotone ${icon} text-xl"></i>
                </div>
            `;
        }
        return `
            <div class="w-full h-full ${tone} flex flex-col items-center justify-center p-2 text-center">
                <i class="ph-duotone ${icon} text-xl"></i>
            </div>
        `;
    }

    function showToast(message, variant = 'success', options = {}) {
        const container = document.getElementById('toastContainer');
        if (!container) return null;

        const styles = {
            success: 'bg-slateui-800 border-emerald-500/40 text-emerald-200',
            amber: 'bg-slateui-800 border-amber-500/40 text-amber-200',
            info: 'bg-slateui-800 border-indigo-500/40 text-indigo-200',
            error: 'bg-slateui-800 border-rose-500/40 text-rose-200'
        };
        const icons = {
            success: 'ph-check-circle text-emerald-400',
            amber: 'ph-star text-amber-400',
            info: 'ph-info text-indigo-400',
            error: 'ph-warning-circle text-rose-400'
        };

        const duration = Number(options.durationMs) || 3000;
        const actionBtnHTML = options.actionLabel && options.actionOnClick
            ? `<button type="button" onclick="${options.actionOnClick}" class="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slateui-950 font-bold text-[11px] shrink-0 transition-colors">${Cat.escapeHTML(options.actionLabel)}</button>`
            : '';

        const toast = document.createElement('div');
        toast.className = `pointer-events-auto flex items-center gap-2 px-3.5 py-2.5 rounded-xl border shadow-xl text-xs font-medium transition-all duration-300 ${styles[variant] || styles.success}`;
        toast.innerHTML = `
            <i class="ph-fill ${icons[variant] || icons.success} text-base shrink-0"></i>
            <span class="flex-1">${Cat.escapeHTML(message)}</span>
            ${actionBtnHTML}
        `;
        container.appendChild(toast);

        const timerId = setTimeout(() => {
            dismissToastEl(toast);
            if (typeof options.onExpire === 'function') options.onExpire();
        }, duration);

        return { toastEl: toast, timerId };
    }

    function dismissToastEl(toast) {
        if (!toast || !toast.parentNode) return;
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(6px)';
        setTimeout(() => toast.remove(), 220);
    }

    global.closeModal = function (modalId) {
        const el = document.getElementById(modalId);
        if (!el) return;
        el.classList.add('hidden');
        el.classList.remove('flex');
        if (modalId === 'collectionsModal') {
            renamingCollectionName = null;
        }
    };

    // ==========================================
    // 4. KULLANICI TANIMLI ÖZEL LİSTELER (ÇOKLU ETİKET)
    // ==========================================
    function syncCollectionUI() {
        // 1) Filtre dropdown'ını güncelle (mevcut seçimi koru)
        const filterSel = document.getElementById('wlFilterCollection');
        if (filterSel) {
            const prevVal = filterSel.value || 'all';
            filterSel.innerHTML = `<option value="all">Tüm Özel Listeler</option>` +
                userCollections.map(name => `<option value="${Cat.escapeHTML(name)}">${Cat.escapeHTML(name)}</option>`).join('');
            filterSel.value = (prevVal === 'all' || userCollections.includes(prevVal)) ? prevVal : 'all';
        }

        // 2) Hızlı ekleme çekmecesindeki çoklu liste rozetleri
        renderCollectionPills('addCollectionPills', addSelectedCollections, 'toggleAddCollectionTag');

        // 3) Düzenleme modalındaki çoklu liste rozetleri
        renderCollectionPills('editCollectionPills', editSelectedCollections, 'toggleEditCollectionTag');

        // 4) Özel liste yönetimi modalı açıksa tazele
        const colModal = document.getElementById('collectionsModal');
        if (colModal && !colModal.classList.contains('hidden')) {
            renderCollectionsManagerList();
        }
    }

    function renderCollectionPills(containerId, selectedSet, toggleFnName) {
        const el = document.getElementById(containerId);
        if (!el) return;

        if (userCollections.length === 0) {
            el.innerHTML = `<span class="text-[11px] text-slate-500 italic">Henüz özel liste yok</span>`;
            return;
        }

        el.innerHTML = userCollections.map((name, idx) => {
            const active = selectedSet.has(name);
            return `
                <button type="button" onclick="${toggleFnName}(${idx})"
                    class="sl-pill cursor-pointer transition-colors ${active
                        ? '!bg-indigo-600/30 !border-indigo-400/60 !text-indigo-100'
                        : 'text-slate-400 hover:text-white'}">
                    <i class="ph-fill ${active ? 'ph-check-circle text-indigo-300' : 'ph-folder-simple text-slate-500'} text-[10px]"></i>
                    <span>${Cat.escapeHTML(name)}</span>
                </button>
            `;
        }).join('');
    }

    global.toggleAddCollectionTag = function (idx) {
        const name = userCollections[idx];
        if (!name) return;
        if (addSelectedCollections.has(name)) addSelectedCollections.delete(name);
        else addSelectedCollections.add(name);
        renderCollectionPills('addCollectionPills', addSelectedCollections, 'toggleAddCollectionTag');
    };

    global.toggleEditCollectionTag = function (idx) {
        const name = userCollections[idx];
        if (!name) return;
        if (editSelectedCollections.has(name)) editSelectedCollections.delete(name);
        else editSelectedCollections.add(name);
        renderCollectionPills('editCollectionPills', editSelectedCollections, 'toggleEditCollectionTag');
    };

    global.openCollectionsModal = function () {
        renamingCollectionName = null;
        renderCollectionsManagerList();
        const modal = document.getElementById('collectionsModal');
        if (modal) {
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }
    };

    function renderCollectionsManagerList() {
        const listEl = document.getElementById('collectionsManagerList');
        if (!listEl) return;

        if (userCollections.length === 0) {
            listEl.innerHTML = `
                <div class="sl-inner border-dashed p-5 text-center text-xs text-slate-400">
                    Henüz özel listen yok. Yukarıdan yeni bir liste oluşturabilirsin.
                </div>
            `;
            return;
        }

        listEl.innerHTML = userCollections.map((name, idx) => {
            const count = userWatchlist.filter(w => Array.isArray(w.collectionTags) && w.collectionTags.includes(name)).length;
            const isRenaming = renamingCollectionName === name;

            if (isRenaming) {
                return `
                    <div class="sl-inner p-2.5 flex items-center gap-1.5 border-indigo-500/40">
                        <input type="text" id="renameColInput-${idx}" value="${Cat.escapeHTML(name)}" maxlength="36"
                            onkeydown="if(event.key==='Enter'){event.preventDefault(); confirmRenameCollection(${idx});} else if(event.key==='Escape'){event.preventDefault(); event.stopPropagation(); cancelRenameCollection();}"
                            class="sl-input flex-1 min-w-0 px-2.5 py-1.5 text-xs">
                        <button type="button" onclick="confirmRenameCollection(${idx})" class="sl-btn-primary px-2.5 py-1.5 text-[11px] shrink-0">
                            Kaydet
                        </button>
                        <button type="button" onclick="cancelRenameCollection()" class="sl-btn-secondary px-2 py-1.5 text-[11px] shrink-0">
                            İptal
                        </button>
                    </div>
                `;
            }

            return `
                <div class="sl-inner px-3 py-2 flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                        <i class="ph-fill ph-folder-star text-indigo-400 text-sm shrink-0"></i>
                        <span class="text-xs font-semibold text-white truncate">${Cat.escapeHTML(name)}</span>
                        <span class="sl-pill text-slate-400 shrink-0">${count} yapım</span>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="startRenameCollection(${idx})" title="Yeniden Adlandır" class="sl-btn-secondary p-1.5 text-slate-300">
                            <i class="ph-bold ph-pencil-simple text-xs"></i>
                        </button>
                        <button type="button" onclick="handleDeleteCollection(${idx})" title="Listeyi Sil" class="sl-btn-secondary p-1.5 text-slate-400 hover:text-rose-400">
                            <i class="ph-bold ph-trash text-xs"></i>
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }

    global.handleCreateCollectionSubmit = async function (e) {
        e.preventDefault();
        const input = document.getElementById('newCollectionInput');
        const rawName = (input?.value || '').trim();
        if (!rawName) return;

        const res = await Store.createCollection(rawName);
        if (!res.ok) {
            showToast(res.error || 'Liste oluşturulamadı.', 'error');
            return;
        }

        userCollections = res.collections;
        input.value = '';
        syncCollectionUI();
        showToast(`"${res.name}" özel listesi oluşturuldu.`, 'success');
    };

    global.startRenameCollection = function (idx) {
        const name = userCollections[idx];
        if (!name) return;
        renamingCollectionName = name;
        renderCollectionsManagerList();
        const inp = document.getElementById(`renameColInput-${idx}`);
        if (inp) {
            inp.focus();
            inp.select();
        }
    };

    global.cancelRenameCollection = function () {
        renamingCollectionName = null;
        renderCollectionsManagerList();
    };

    global.confirmRenameCollection = async function (idx) {
        const oldName = userCollections[idx];
        const inp = document.getElementById(`renameColInput-${idx}`);
        const newName = (inp?.value || '').trim();
        if (!oldName || !newName) return;

        if (oldName === newName) {
            renamingCollectionName = null;
            renderCollectionsManagerList();
            return;
        }

        const res = await Store.renameCollection(oldName, newName);
        if (!res.ok) {
            showToast(res.error || 'Liste yeniden adlandırılamadı.', 'error');
            return;
        }

        if (addSelectedCollections.has(oldName)) {
            addSelectedCollections.delete(oldName);
            addSelectedCollections.add(newName);
        }
        if (editSelectedCollections.has(oldName)) {
            editSelectedCollections.delete(oldName);
            editSelectedCollections.add(newName);
        }

        const filterSel = document.getElementById('wlFilterCollection');
        const wasFilteringRenamed = filterSel && filterSel.value === oldName;

        userCollections = res.collections;
        userWatchlist = res.watchlist;
        renamingCollectionName = null;
        syncCollectionUI();
        if (wasFilteringRenamed && filterSel && userCollections.includes(newName)) {
            filterSel.value = newName;
        }
        renderWatchlistGrid();
        showToast(`"${oldName}" → "${newName}" olarak güncellendi.`, 'success');
    };

    global.handleDeleteCollection = async function (idx) {
        const name = userCollections[idx];
        if (!name) return;

        const res = await Store.deleteCollection(name);
        addSelectedCollections.delete(name);
        editSelectedCollections.delete(name);
        userCollections = res.collections;
        userWatchlist = res.watchlist;
        renamingCollectionName = null;
        syncCollectionUI();
        renderWatchlistGrid();
        showToast(`"${name}" listesi silindi.`, 'info');
    };

    // ==========================================
    // 5. HIZLI ARAMA & AÇILIR EKLEME ÇEKMECESİ
    // ==========================================
    global.handleSearchInput = function (value) {
        const query = value.trim();
        const dropdown = document.getElementById('autocompleteDropdown');
        if (!dropdown) return;

        if (selectedSuggestion && query !== selectedSuggestion.title) {
            selectedSuggestion = null;
            hideQuickAddDrawer();
        } else if (isManualMode) {
            const titleEl = document.getElementById('manualEntryTitlePreview');
            if (titleEl) titleEl.textContent = query || '...';
            if (!query) {
                isManualMode = false;
                hideQuickAddDrawer();
            }
        }

        if (query.length < 2) {
            dropdown.classList.add('hidden');
            currentSuggestions = [];
            activeSuggestionIndex = -1;
            return;
        }

        currentSuggestions = API.getInstantCatalogMatches(query, communityMedia);
        activeSuggestionIndex = -1;
        renderAutocompleteDropdown(query);

        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => {
            performLiveMediaSearch(query);
        }, 260);
    };

    async function performLiveMediaSearch(query) {
        const seq = ++latestSearchSeq;
        const spinner = document.getElementById('searchSpinner');
        if (spinner) spinner.classList.remove('hidden');

        try {
            const results = await API.searchAllMediaSources(query, communityMedia);
            if (seq !== latestSearchSeq) return;

            currentSuggestions = results;
            activeSuggestionIndex = -1;
            renderAutocompleteDropdown(query);
        } catch (err) {
            console.warn('Canlı arama hatası:', err);
        } finally {
            if (seq === latestSearchSeq && spinner) {
                spinner.classList.add('hidden');
            }
        }
    }

    function renderAutocompleteDropdown(query) {
        const dropdown = document.getElementById('autocompleteDropdown');
        if (!dropdown) return;

        const itemsHTML = currentSuggestions.map((item, idx) => {
            const durText = Cat.formatDurationLabel(item.type, item.durationMin);
            const metaParts = [
                item.year || null,
                item.genre || 'Belirtilmedi',
                durText || null
            ].filter(Boolean).join(' • ');

            return `
                <button type="button" data-idx="${idx}" onclick="selectAutocompleteItem(${idx})"
                    class="ac-option w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-slateui-750 transition-colors ${idx === activeSuggestionIndex ? 'bg-slateui-750' : ''}">
                    <div class="w-9 h-12 rounded-md overflow-hidden bg-slateui-950 border subtle-border shrink-0">
                        ${getPosterMarkup(item.poster, item.title, item.type)}
                    </div>
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5">
                            <span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${item.type === 'Film' ? 'bg-amber-500/15 text-amber-300' : 'bg-indigo-500/20 text-indigo-300'}">
                                ${Cat.escapeHTML(item.type)}
                            </span>
                            ${item.rating ? `<span class="text-[10px] font-bold text-amber-400">★ ${Number(item.rating).toFixed(1)}</span>` : ''}
                            <span class="text-[10px] text-slate-500 ml-auto">${Cat.escapeHTML(item.source || '')}</span>
                        </div>
                        <p class="font-display font-bold text-xs text-white truncate mt-0.5">${Cat.escapeHTML(item.title)}</p>
                        <p class="text-[10px] text-slate-400 truncate">${Cat.escapeHTML(metaParts)}</p>
                    </div>
                </button>
            `;
        }).join('');

        const manualOptionHTML = `
            <button type="button" onclick="selectManualEntry()"
                class="w-full px-3 py-2.5 flex items-center gap-2 text-left text-xs text-indigo-300 hover:bg-slateui-750 transition-colors">
                <i class="ph-bold ph-plus-circle text-sm shrink-0"></i>
                <span class="truncate">"<strong>${Cat.escapeHTML(query)}</strong>" adıyla manuel ekle (Tür: Belirtilmedi)</span>
            </button>
        `;

        dropdown.innerHTML = itemsHTML + manualOptionHTML;
        dropdown.classList.remove('hidden');
    }

    global.handleAutocompleteKeydown = function (e) {
        const dropdown = document.getElementById('autocompleteDropdown');
        if (!dropdown || dropdown.classList.contains('hidden')) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (currentSuggestions.length > 0) {
                activeSuggestionIndex = (activeSuggestionIndex + 1) % currentSuggestions.length;
                highlightDropdownOption();
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (currentSuggestions.length > 0) {
                activeSuggestionIndex = (activeSuggestionIndex - 1 + currentSuggestions.length) % currentSuggestions.length;
                highlightDropdownOption();
            }
        } else if (e.key === 'Enter' && activeSuggestionIndex >= 0 && currentSuggestions[activeSuggestionIndex]) {
            e.preventDefault();
            global.selectAutocompleteItem(activeSuggestionIndex);
        } else if (e.key === 'Escape') {
            dropdown.classList.add('hidden');
        }
    };

    function highlightDropdownOption() {
        document.querySelectorAll('#autocompleteDropdown .ac-option').forEach((btn, idx) => {
            btn.classList.toggle('bg-slateui-750', idx === activeSuggestionIndex);
        });
    }

    function hideQuickAddDrawer() {
        const drawer = document.getElementById('quickAddDrawer');
        const preview = document.getElementById('selectedPreviewBanner');
        const manual = document.getElementById('manualEntryBanner');
        if (drawer) drawer.classList.add('hidden');
        if (preview) {
            preview.classList.add('hidden');
            preview.classList.remove('flex');
        }
        if (manual) {
            manual.classList.add('hidden');
            manual.classList.remove('flex');
        }
    }

    function renderSelectedPreviewBadges(item) {
        const badgesEl = document.getElementById('selectedPreviewBadges');
        if (!badgesEl || !item) return;

        const durText = Cat.formatDurationLabel(item.type, item.durationMin);
        const epText = item.type === 'Dizi' && item.totalEpisodes
            ? `${item.totalSeasons ? item.totalSeasons + ' Sez • ' : ''}${item.totalEpisodes} Böl`
            : '';

        badgesEl.innerHTML = [
            `<span class="sl-pill ${item.type === 'Film' ? 'text-amber-300' : 'text-indigo-300'}">${Cat.escapeHTML(item.type)}</span>`,
            item.year ? `<span class="sl-pill text-slate-200">${Cat.escapeHTML(String(item.year))}</span>` : '',
            `<span class="sl-pill text-slate-300">${Cat.escapeHTML(item.genre || 'Belirtilmedi')}</span>`,
            durText ? `<span class="sl-pill text-sky-300"><i class="ph ph-clock text-[10px]"></i>${Cat.escapeHTML(durText)}</span>` : '',
            epText ? `<span class="sl-pill text-indigo-300"><i class="ph ph-list-numbers text-[10px]"></i>${Cat.escapeHTML(epText)}</span>` : '',
            item.source ? `<span class="sl-pill text-slate-400">${Cat.escapeHTML(item.source)}</span>` : ''
        ].filter(Boolean).join('');
    }

    global.selectAutocompleteItem = function (idx) {
        const item = currentSuggestions[idx];
        if (!item) return;

        selectedSuggestion = { ...item };
        isManualMode = false;

        const input = document.getElementById('mediaSearchInput');
        if (input) input.value = item.title;

        const drawer = document.getElementById('quickAddDrawer');
        const banner = document.getElementById('selectedPreviewBanner');
        const manualBanner = document.getElementById('manualEntryBanner');
        const img = document.getElementById('selectedPreviewImg');
        const fallback = document.getElementById('selectedPreviewFallback');

        if (manualBanner) {
            manualBanner.classList.add('hidden');
            manualBanner.classList.remove('flex');
        }
        if (drawer) drawer.classList.remove('hidden');

        if (banner) {
            banner.classList.remove('hidden');
            banner.classList.add('flex');

            document.getElementById('selectedPreviewTitle').textContent = item.title;
            document.getElementById('selectedPreviewOverview').textContent = item.overview || '';
            renderSelectedPreviewBadges(selectedSuggestion);

            if (item.poster) {
                img.src = item.poster;
                img.classList.remove('hidden');
                fallback.classList.add('hidden');
            } else {
                img.classList.add('hidden');
                fallback.classList.remove('hidden');
            }
        }

        renderCollectionPills('addCollectionPills', addSelectedCollections, 'toggleAddCollectionTag');

        const dropdown = document.getElementById('autocompleteDropdown');
        if (dropdown) dropdown.classList.add('hidden');

        if (selectedSuggestion.type === 'Dizi' && selectedSuggestion.tvmazeId && !selectedSuggestion.totalEpisodes) {
            const targetId = selectedSuggestion.id;
            API.fetchTvMazeShowEpisodes(selectedSuggestion.tvmazeId).then(epInfo => {
                if (!epInfo) return;
                API.setCachedMediaMeta(targetId, {
                    tvmazeId: epInfo.tvmazeId,
                    totalSeasons: epInfo.totalSeasons,
                    totalEpisodes: epInfo.totalEpisodes,
                    seasonEpisodeCounts: epInfo.seasonEpisodeCounts,
                    durationMin: selectedSuggestion?.durationMin || epInfo.avgRuntime || null
                });
                if (selectedSuggestion && selectedSuggestion.id === targetId) {
                    selectedSuggestion.totalSeasons = epInfo.totalSeasons;
                    selectedSuggestion.totalEpisodes = epInfo.totalEpisodes;
                    selectedSuggestion.seasonEpisodeCounts = epInfo.seasonEpisodeCounts;
                    if (!selectedSuggestion.durationMin && epInfo.avgRuntime) {
                        selectedSuggestion.durationMin = epInfo.avgRuntime;
                    }
                    renderSelectedPreviewBadges(selectedSuggestion);
                }
            });
        }
    };

    global.selectManualEntry = function () {
        const input = document.getElementById('mediaSearchInput');
        const title = (input?.value || '').trim();
        if (!title) return;

        selectedSuggestion = null;
        isManualMode = true;

        const drawer = document.getElementById('quickAddDrawer');
        const preview = document.getElementById('selectedPreviewBanner');
        const manualBanner = document.getElementById('manualEntryBanner');

        if (preview) {
            preview.classList.add('hidden');
            preview.classList.remove('flex');
        }
        if (drawer) drawer.classList.remove('hidden');
        if (manualBanner) {
            manualBanner.classList.remove('hidden');
            manualBanner.classList.add('flex');
            const titleEl = document.getElementById('manualEntryTitlePreview');
            if (titleEl) titleEl.textContent = title;
        }

        renderCollectionPills('addCollectionPills', addSelectedCollections, 'toggleAddCollectionTag');

        const dropdown = document.getElementById('autocompleteDropdown');
        if (dropdown) dropdown.classList.add('hidden');
    };

    global.clearSelectedSuggestion = function (clearInput = false) {
        selectedSuggestion = null;
        isManualMode = false;
        addSelectedCollections.clear();
        renderCollectionPills('addCollectionPills', addSelectedCollections, 'toggleAddCollectionTag');
        hideQuickAddDrawer();
        if (clearInput) {
            const input = document.getElementById('mediaSearchInput');
            if (input) input.value = '';
        }
    };

    document.addEventListener('click', (e) => {
        const wrapper = document.getElementById('autocompleteWrapper');
        const dropdown = document.getElementById('autocompleteDropdown');
        if (wrapper && dropdown && !wrapper.contains(e.target)) {
            dropdown.classList.add('hidden');
        }
    });

    // ==========================================
    // 6. İZLEME LİSTESİ EKLEME & GÜVENLİ SİLME (UNDO)
    // ==========================================
    async function ensureTvMazeEpisodesSaved(mediaItem) {
        if (!mediaItem || mediaItem.type !== 'Dizi' || !mediaItem.tvmazeId || mediaItem.totalEpisodes) return;
        const epInfo = await API.fetchTvMazeShowEpisodes(mediaItem.tvmazeId);
        if (!epInfo) return;
        const meta = {
            tvmazeId: epInfo.tvmazeId,
            totalSeasons: epInfo.totalSeasons,
            totalEpisodes: epInfo.totalEpisodes,
            seasonEpisodeCounts: epInfo.seasonEpisodeCounts,
            durationMin: mediaItem.durationMin || epInfo.avgRuntime || null
        };
        API.setCachedMediaMeta(mediaItem.id, meta);
        const res = await Store.applyEnrichedMeta(mediaItem.id, meta);
        if (res.watchlistItem) {
            const idx = userWatchlist.findIndex(w => w.id === mediaItem.id);
            if (idx >= 0) userWatchlist[idx] = res.watchlistItem;
        }
        if (res.communityItem) {
            const idx = communityMedia.findIndex(c => c.id === mediaItem.id);
            if (idx >= 0) communityMedia[idx] = res.communityItem;
        }
        renderWatchlistGrid();
    }

    global.handleQuickAddSubmit = async function (e) {
        e.preventDefault();
        const titleInput = document.getElementById('mediaSearchInput');
        const rawTitle = (titleInput?.value || '').trim();
        if (!rawTitle) return;

        if (!selectedSuggestion && !isManualMode) {
            const exactIdx = currentSuggestions.findIndex(
                s => Cat.normalizeTurkishText(s.title) === Cat.normalizeTurkishText(rawTitle)
            );
            if (exactIdx >= 0) {
                global.selectAutocompleteItem(exactIdx);
            } else {
                global.selectManualEntry();
            }
            return;
        }

        const isFromCatalog = Boolean(selectedSuggestion);
        const title = isFromCatalog ? selectedSuggestion.title : rawTitle;
        const type = isFromCatalog
            ? (selectedSuggestion.type === 'Dizi' ? 'Dizi' : 'Film')
            : (document.querySelector('input[name="manualFormat"]:checked')?.value || 'Film');
        const year = isFromCatalog ? (selectedSuggestion.year || null) : null;
        const genre = isFromCatalog ? (selectedSuggestion.genre || 'Belirtilmedi') : 'Belirtilmedi';
        const durationMin = isFromCatalog ? (selectedSuggestion.durationMin || null) : null;
        const poster = isFromCatalog ? (selectedSuggestion.poster || '') : '';
        const overview = isFromCatalog ? (selectedSuggestion.overview || '') : '';
        const tvmazeId = isFromCatalog && type === 'Dizi' ? (selectedSuggestion.tvmazeId || null) : null;
        const totalSeasons = isFromCatalog && type === 'Dizi' ? (selectedSuggestion.totalSeasons || null) : null;
        const totalEpisodes = isFromCatalog && type === 'Dizi' ? (selectedSuggestion.totalEpisodes || null) : null;
        const seasonEpisodeCounts = isFromCatalog && type === 'Dizi' ? (selectedSuggestion.seasonEpisodeCounts || null) : null;

        const priority = document.getElementById('addPriority')?.value || 'Normal';
        const collectionTags = Array.from(addSelectedCollections);
        const personalNote = (document.getElementById('addPersonalNote')?.value || '').trim();

        const mediaId = selectedSuggestion?.id || Cat.slugifyMediaId(title, year, type);
        const existingItem = userWatchlist.find(w => w.id === mediaId);

        const mergedTags = existingItem
            ? Array.from(new Set([...(existingItem.collectionTags || []), ...collectionTags]))
            : collectionTags;

        const itemPayload = {
            id: mediaId,
            title,
            type,
            watchStatus: existingItem?.watchStatus || 'unwatched',
            priority,
            genre,
            collectionTags: mergedTags,
            year,
            durationMin,
            poster,
            overview,
            personalNote: personalNote || existingItem?.personalNote || '',
            season: type === 'Dizi' ? (existingItem?.season || 1) : null,
            episode: type === 'Dizi' ? (existingItem?.episode || 0) : null,
            totalWatchedEpisodes: type === 'Dizi' ? (existingItem?.totalWatchedEpisodes || 0) : null,
            tvmazeId: tvmazeId || existingItem?.tvmazeId || null,
            totalSeasons: totalSeasons || existingItem?.totalSeasons || null,
            totalEpisodes: totalEpisodes || existingItem?.totalEpisodes || null,
            seasonEpisodeCounts: seasonEpisodeCounts || existingItem?.seasonEpisodeCounts || null,
            userRating: existingItem?.userRating || null,
            userReview: existingItem?.userReview || '',
            userReviewSpoiler: existingItem?.userReviewSpoiler || false,
            watchedAt: existingItem?.watchedAt || null,
            addedAt: existingItem?.addedAt || Date.now()
        };

        try {
            const saved = await Store.upsertWatchlistItem(itemPayload);
            if (saved) {
                const idx = userWatchlist.findIndex(w => w.id === saved.id);
                if (idx >= 0) userWatchlist[idx] = saved;
                else userWatchlist.unshift(saved);
            }

            if (!communityMedia.some(c => c.id === mediaId)) {
                const commEntry = await Store.upsertCommunityMedia({
                    id: mediaId,
                    title,
                    type,
                    year,
                    genre,
                    durationMin,
                    poster,
                    tvmazeId,
                    totalSeasons,
                    totalEpisodes,
                    seasonEpisodeCounts,
                    overview,
                    ratingSum: 0,
                    ratingCount: 0,
                    averageRating: 0,
                    updatedAt: Date.now()
                });
                if (commEntry) communityMedia.push(commEntry);
            }

            refreshAllViews();

            titleInput.value = '';
            const noteEl = document.getElementById('addPersonalNote');
            const prioEl = document.getElementById('addPriority');
            if (noteEl) noteEl.value = '';
            if (prioEl) prioEl.value = 'Normal';
            global.clearSelectedSuggestion(false);

            showToast(
                existingItem ? `"${title}" listenizde güncellendi.` : `"${title}" izleme listenize eklendi!`,
                'success'
            );

            if (saved && saved.type === 'Dizi' && saved.tvmazeId && !saved.totalEpisodes) {
                ensureTvMazeEpisodesSaved(saved);
            }
        } catch (err) {
            console.error('Ekleme hatası:', err);
            showToast('Yapım kaydedilirken bir hata oluştu.', 'error');
        }
    };

    global.addCommunityItemToWatchlist = async function (mediaId) {
        const item = communityMedia.find(c => c.id === mediaId) || Cat.BUILTIN_CATALOG.find(b => b.id === mediaId);
        if (!item) return;

        if (userWatchlist.some(w => w.id === mediaId)) {
            showToast(`"${item.title}" zaten izleme listenizde bulunuyor.`, 'info');
            return;
        }

        const itemType = item.type === 'Dizi' ? 'Dizi' : 'Film';
        const cached = API.getCachedMediaMeta(item.id) || {};
        const saved = await Store.upsertWatchlistItem({
            id: item.id,
            title: item.title,
            type: itemType,
            watchStatus: 'unwatched',
            priority: 'Normal',
            genre: item.genre || 'Belirtilmedi',
            collectionTags: [],
            year: item.year || null,
            durationMin: item.durationMin || cached.durationMin || null,
            poster: item.poster || cached.poster || '',
            tvmazeId: item.tvmazeId || cached.tvmazeId || null,
            totalSeasons: item.totalSeasons || cached.totalSeasons || null,
            totalEpisodes: item.totalEpisodes || cached.totalEpisodes || null,
            seasonEpisodeCounts: item.seasonEpisodeCounts || cached.seasonEpisodeCounts || null,
            overview: item.overview || '',
            personalNote: '',
            season: itemType === 'Dizi' ? 1 : null,
            episode: itemType === 'Dizi' ? 0 : null,
            totalWatchedEpisodes: itemType === 'Dizi' ? 0 : null,
            userRating: null,
            userReview: '',
            userReviewSpoiler: false,
            addedAt: Date.now()
        });

        if (saved) userWatchlist.unshift(saved);
        refreshAllViews();
        showToast(`"${item.title}" izleme listene eklendi!`, 'success');

        if (saved && saved.type === 'Dizi' && saved.tvmazeId && !saved.totalEpisodes) {
            ensureTvMazeEpisodesSaved(saved);
        }
    };

    global.removeFromWatchlist = async function (mediaId) {
        const index = userWatchlist.findIndex(w => w.id === mediaId);
        if (index < 0) return;

        const removedItem = { ...userWatchlist[index] };
        await Store.deleteWatchlistItem(mediaId);
        userWatchlist = userWatchlist.filter(w => w.id !== mediaId);
        refreshAllViews();

        const token = `undo_${++undoTokenCounter}`;
        const toastHandle = showToast(`"${removedItem.title}" silindi.`, 'info', {
            durationMs: 5000,
            actionLabel: 'Geri Al',
            actionOnClick: `undoDeleteWatchlistItem('${token}')`,
            onExpire: () => {
                pendingUndoDeletes.delete(token);
            }
        });

        pendingUndoDeletes.set(token, {
            item: removedItem,
            index,
            toastEl: toastHandle?.toastEl || null,
            timerId: toastHandle?.timerId || null
        });
    };

    global.undoDeleteWatchlistItem = async function (token) {
        const entry = pendingUndoDeletes.get(token);
        if (!entry) return;

        if (entry.timerId) clearTimeout(entry.timerId);
        if (entry.toastEl) dismissToastEl(entry.toastEl);
        pendingUndoDeletes.delete(token);

        const restoredList = await Store.restoreWatchlistItemAt(entry.item, entry.index);
        if (restoredList) userWatchlist = restoredList;
        refreshAllViews();
        showToast(`"${entry.item.title}" geri yüklendi.`, 'success');
    };

    // ==========================================
    // 7. KÜMÜLATİF DİZİ SEZON / BÖLÜM TAKİBİ & FRAGMAN
    // ==========================================
    global.incrementEpisode = async function (mediaId, delta) {
        const item = userWatchlist.find(w => w.id === mediaId);
        if (!item || item.type !== 'Dizi') return;

        const counts = item.seasonEpisodeCounts || null;
        let season = Math.max(1, Number(item.season || 1));
        let episode = Math.max(0, Number(item.episode || 0));
        let totalWatched = Math.max(0, Number(item.totalWatchedEpisodes ?? episode));

        if (delta > 0) {
            const seasonCap = counts ? Number(counts[season] || 0) : 0;
            const maxSeason = item.totalSeasons || (counts ? Math.max(...Object.keys(counts).map(Number)) : 0);

            if (seasonCap > 0 && episode >= seasonCap) {
                if (maxSeason > 0 && season < maxSeason) {
                    season += 1;
                    episode = 1;
                } else {
                    showToast(`${item.title} son bölümüne ulaşıldı. İzlendi olarak işaretleyebilirsin!`, 'amber');
                    return;
                }
            } else {
                episode += 1;
            }

            if (counts) {
                const calc = Store.computeCumulativeFromSeasonCounts(season, episode, counts);
                totalWatched = calc !== null ? calc : (totalWatched + 1);
            } else {
                totalWatched = Math.max(totalWatched + 1, episode);
            }
        } else if (delta < 0) {
            if (episode > 0) {
                episode -= 1;
                if (counts) {
                    const calc = Store.computeCumulativeFromSeasonCounts(season, episode, counts);
                    totalWatched = calc !== null ? calc : Math.max(0, totalWatched - 1);
                } else {
                    totalWatched = Math.max(0, totalWatched - 1);
                }
            } else if (season > 1 && counts && counts[season - 1]) {
                season -= 1;
                episode = Math.max(0, Number(counts[season]) - 1);
                const calc = Store.computeCumulativeFromSeasonCounts(season, episode, counts);
                totalWatched = calc !== null ? calc : Math.max(0, totalWatched - 1);
            } else {
                return;
            }
        }

        let nextStatus = item.watchStatus || 'unwatched';
        if (delta > 0 && nextStatus === 'unwatched') {
            nextStatus = 'watching';
        }

        const updated = await Store.updateWatchlistItem(mediaId, {
            season,
            episode,
            totalWatchedEpisodes: totalWatched,
            watchStatus: nextStatus
        });
        if (updated) {
            const idx = userWatchlist.findIndex(w => w.id === mediaId);
            if (idx >= 0) userWatchlist[idx] = updated;
        }
        updateWatchlistStats();
        renderWatchlistGrid();

        if (delta > 0) {
            const suffix = item.totalEpisodes ? ` (${totalWatched}/${item.totalEpisodes})` : ` (Toplam ${totalWatched} böl)`;
            showToast(`${item.title} — S${season} B${episode}${suffix}`, 'success');
        }
    };

    global.advanceSeason = async function (mediaId) {
        const item = userWatchlist.find(w => w.id === mediaId);
        if (!item || item.type !== 'Dizi') return;

        const prevSeason = Math.max(1, Number(item.season || 1));
        const prevEpisode = Math.max(0, Number(item.episode || 0));
        const prevTotal = Math.max(prevEpisode, Number(item.totalWatchedEpisodes ?? prevEpisode));
        const counts = item.seasonEpisodeCounts || null;
        const maxSeason = item.totalSeasons || (counts ? Math.max(...Object.keys(counts).map(Number)) : 0);

        if (maxSeason > 0 && prevSeason >= maxSeason) {
            showToast(`${item.title} zaten son sezonda (${maxSeason}. Sezon).`, 'info');
            return;
        }

        const nextSeason = prevSeason + 1;
        const nextEpisode = 1;
        let nextTotal = prevTotal + 1;

        if (counts) {
            const calc = Store.computeCumulativeFromSeasonCounts(nextSeason, nextEpisode, counts);
            if (calc !== null) nextTotal = Math.max(prevTotal + 1, calc);
        }

        const nextStatus = item.watchStatus === 'unwatched' ? 'watching' : item.watchStatus;

        const updated = await Store.updateWatchlistItem(mediaId, {
            season: nextSeason,
            episode: nextEpisode,
            totalWatchedEpisodes: nextTotal,
            watchStatus: nextStatus
        });
        if (updated) {
            const idx = userWatchlist.findIndex(w => w.id === mediaId);
            if (idx >= 0) userWatchlist[idx] = updated;
        }
        updateWatchlistStats();
        renderWatchlistGrid();
        showToast(`${item.title} — ${nextSeason}. Sezon 1. Bölüme geçildi (Toplam ${nextTotal} bölüm).`, 'info');
    };

    global.openYouTubeTrailer = function (title, year) {
        const query = `${title || ''} ${year || ''} resmi fragman`.trim();
        const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
    };

    // ==========================================
    // 8. KİŞİSEL ALANLARI DÜZENLEME MODALI
    // ==========================================
    global.openEditModal = function (mediaId) {
        const item = userWatchlist.find(w => w.id === mediaId);
        if (!item) return;

        document.getElementById('editMediaId').value = item.id;
        document.getElementById('editModalTitle').textContent = item.title;
        document.getElementById('editModalPosterWrap').innerHTML = getPosterMarkup(item.poster, item.title, item.type);

        const durText = Cat.formatDurationLabel(item.type, item.durationMin);
        const badgesEl = document.getElementById('editModalReadonlyBadges');
        if (badgesEl) {
            badgesEl.innerHTML = [
                `<span class="sl-pill ${item.type === 'Film' ? 'text-amber-300' : 'text-indigo-300'}">${Cat.escapeHTML(item.type)}</span>`,
                item.year ? `<span class="sl-pill text-slate-200">${item.year}</span>` : '',
                `<span class="sl-pill text-slate-300">${Cat.escapeHTML(item.genre || 'Belirtilmedi')}</span>`,
                durText ? `<span class="sl-pill text-sky-300">${Cat.escapeHTML(durText)}</span>` : ''
            ].filter(Boolean).join('');
        }

        document.getElementById('editWatchStatus').value = item.watchStatus || 'unwatched';
        document.getElementById('editPriority').value = item.priority || 'Normal';
        document.getElementById('editPersonalNote').value = item.personalNote || '';

        editSelectedCollections = new Set(Array.isArray(item.collectionTags) ? item.collectionTags : []);
        renderCollectionPills('editCollectionPills', editSelectedCollections, 'toggleEditCollectionTag');

        const seriesSec = document.getElementById('editSeriesSection');
        if (item.type === 'Dizi' && seriesSec) {
            seriesSec.classList.remove('hidden');
            const sInp = document.getElementById('editSeason');
            const eInp = document.getElementById('editEpisode');
            const tInp = document.getElementById('editTotalWatchedEpisodes');
            const hintEl = document.getElementById('editSeasonHint');

            sInp.value = item.season || 1;
            eInp.value = item.episode || 0;
            tInp.value = item.totalWatchedEpisodes ?? (item.episode || 0);
            if (hintEl) {
                hintEl.textContent = item.totalEpisodes
                    ? `${item.totalSeasons || '?'} Sezon • ${item.totalEpisodes} Bölüm`
                    : 'Kümülatif takip aktif';
            }

            const syncTotal = () => {
                if (!item.seasonEpisodeCounts) return;
                const calc = Store.computeCumulativeFromSeasonCounts(sInp.value, eInp.value, item.seasonEpisodeCounts);
                if (calc !== null) tInp.value = calc;
            };
            sInp.oninput = syncTotal;
            eInp.oninput = syncTotal;
        } else if (seriesSec) {
            seriesSec.classList.add('hidden');
        }

        const modal = document.getElementById('editModal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    };

    global.submitEditForm = async function (e) {
        e.preventDefault();
        const mediaId = document.getElementById('editMediaId').value;
        const item = userWatchlist.find(w => w.id === mediaId);
        if (!item) return;

        const watchStatus = document.getElementById('editWatchStatus').value || 'unwatched';
        const priority = document.getElementById('editPriority').value || 'Normal';
        const collectionTags = Array.from(editSelectedCollections);
        const personalNote = document.getElementById('editPersonalNote').value.trim();

        const patch = {
            watchStatus,
            priority,
            collectionTags,
            personalNote,
            watchedAt: watchStatus === 'watched' ? (item.watchedAt || Date.now()) : item.watchedAt
        };

        if (item.type === 'Dizi') {
            const season = Math.max(1, parseInt(document.getElementById('editSeason').value, 10) || 1);
            const episode = Math.max(0, parseInt(document.getElementById('editEpisode').value, 10) || 0);
            let totalWatchedEpisodes = Math.max(0, parseInt(document.getElementById('editTotalWatchedEpisodes').value, 10) || 0);
            if (totalWatchedEpisodes < episode && season === 1) {
                totalWatchedEpisodes = episode;
            }
            patch.season = season;
            patch.episode = episode;
            patch.totalWatchedEpisodes = totalWatchedEpisodes;
        }

        const updated = await Store.updateWatchlistItem(mediaId, patch);
        if (updated) {
            const idx = userWatchlist.findIndex(w => w.id === mediaId);
            if (idx >= 0) userWatchlist[idx] = updated;
        }

        refreshAllViews();
        global.closeModal('editModal');
        showToast(`"${item.title}" bilgileri güncellendi.`, 'success');
    };

    // ==========================================
    // 9. İZLEME LİSTESİ (KART / LİSTE GÖRÜNÜMÜ & FİLTRELER)
    // ==========================================
    function updateWatchlistStats() {
        const total = userWatchlist.length;
        const unwatchedCount = userWatchlist.filter(w => (w.watchStatus || 'unwatched') === 'unwatched').length;
        const watchingCount = userWatchlist.filter(w => w.watchStatus === 'watching').length;
        const watchedCount = userWatchlist.filter(w => w.watchStatus === 'watched').length;
        const ratedList = userWatchlist.filter(w => typeof w.userRating === 'number' && w.userRating > 0);
        const avg = ratedList.length > 0
            ? (ratedList.reduce((s, i) => s + i.userRating, 0) / ratedList.length).toFixed(1)
            : '-';

        const setTxt = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        };
        setTxt('statTotal', total);
        setTxt('statUnwatched', unwatchedCount);
        setTxt('statWatching', watchingCount);
        setTxt('statWatched', watchedCount);
        setTxt('statAvgRating', avg);
        setTxt('navWatchlistCount', total);
    }

    function updateViewModeButtonsUI() {
        const gridBtn = document.getElementById('viewModeGridBtn');
        const listBtn = document.getElementById('viewModeListBtn');
        const activeCls = 'px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-colors bg-slateui-700 text-white';
        const idleCls = 'px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-colors text-slate-400 hover:text-white';
        if (gridBtn) gridBtn.className = watchlistViewMode === 'grid' ? activeCls : idleCls;
        if (listBtn) listBtn.className = watchlistViewMode === 'list' ? activeCls : idleCls;
    }

    global.setWatchlistViewMode = async function (mode) {
        watchlistViewMode = mode === 'list' ? 'list' : 'grid';
        currentUser = await Store.saveViewMode(watchlistViewMode);
        updateViewModeButtonsUI();
        renderWatchlistGrid();
    };

    global.setWlStatusFilter = function (status) {
        wlStatusFilter = status;
        document.querySelectorAll('.wl-status-btn').forEach(btn => {
            const active = btn.id === `wl-status-${status}`;
            btn.className = `wl-status-btn px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${active ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`;
        });
        renderWatchlistGrid();
    };

    global.setWlFormatFilter = function (fmt) {
        wlFormatFilter = fmt;
        document.querySelectorAll('.wl-fmt-btn').forEach(btn => {
            const active = btn.id === `wl-fmt-${fmt}`;
            btn.className = `wl-fmt-btn px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${active ? 'bg-slateui-700 text-white' : 'text-slate-400 hover:text-white'}`;
        });
        renderWatchlistGrid();
    };

    global.filterByCollectionTag = function (idxOrName) {
        const name = typeof idxOrName === 'number' ? userCollections[idxOrName] : String(idxOrName || '');
        const colEl = document.getElementById('wlFilterCollection');
        if (!colEl || !name) return;
        colEl.value = colEl.value === name ? 'all' : name;
        renderWatchlistGrid();
    };

    global.clearWatchlistFilters = function () {
        wlStatusFilter = 'all';
        wlFormatFilter = 'all';

        const searchEl = document.getElementById('wlFilterSearch');
        const genreEl = document.getElementById('wlFilterGenre');
        const colEl = document.getElementById('wlFilterCollection');
        const sortEl = document.getElementById('wlSortOrder');

        if (searchEl) searchEl.value = '';
        if (genreEl) genreEl.value = 'all';
        if (colEl) colEl.value = 'all';
        if (sortEl) sortEl.value = 'added_desc';

        document.querySelectorAll('.wl-status-btn').forEach(btn => {
            const active = btn.id === 'wl-status-all';
            btn.className = `wl-status-btn px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${active ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`;
        });
        document.querySelectorAll('.wl-fmt-btn').forEach(btn => {
            const active = btn.id === 'wl-fmt-all';
            btn.className = `wl-fmt-btn px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${active ? 'bg-slateui-700 text-white' : 'text-slate-400 hover:text-white'}`;
        });

        renderWatchlistGrid();
        showToast('Tüm filtreler temizlendi.', 'info');
    };

    global.renderWatchlistGrid = function () {
        const grid = document.getElementById('watchlistGrid');
        const emptyState = document.getElementById('watchlistEmpty');
        const resultCountEl = document.getElementById('wlResultCount');
        const clearBtn = document.getElementById('btnClearFilters');
        if (!grid) return;

        const searchRaw = (document.getElementById('wlFilterSearch')?.value || '').trim();
        const searchQ = Cat.normalizeTurkishText(searchRaw);
        const genreFilter = document.getElementById('wlFilterGenre')?.value || 'all';
        const collectionFilter = document.getElementById('wlFilterCollection')?.value || 'all';
        const sortOrder = document.getElementById('wlSortOrder')?.value || 'added_desc';

        const hasActiveFilters = Boolean(
            wlStatusFilter !== 'all' ||
            wlFormatFilter !== 'all' ||
            searchRaw.length > 0 ||
            genreFilter !== 'all' ||
            collectionFilter !== 'all' ||
            sortOrder !== 'added_desc'
        );

        const filtered = userWatchlist.filter(item => {
            const st = item.watchStatus || (item.watched ? 'watched' : 'unwatched');
            if (wlStatusFilter !== 'all' && st !== wlStatusFilter) return false;
            if (wlFormatFilter !== 'all' && item.type !== wlFormatFilter) return false;
            if (genreFilter !== 'all' && (item.genre || 'Belirtilmedi') !== genreFilter) return false;
            if (collectionFilter !== 'all') {
                const tags = Array.isArray(item.collectionTags) ? item.collectionTags : [];
                if (!tags.includes(collectionFilter)) return false;
            }
            if (searchQ) {
                const tagsStr = Array.isArray(item.collectionTags) ? item.collectionTags.join(' ') : '';
                const hay = Cat.normalizeTurkishText(`${item.title} ${item.genre || ''} ${tagsStr} ${item.personalNote || ''}`);
                if (!hay.includes(searchQ)) return false;
            }
            return true;
        });

        filtered.sort((a, b) => {
            if (sortOrder === 'rating_desc') return (b.userRating || 0) - (a.userRating || 0);
            if (sortOrder === 'year_desc') return (b.year || 0) - (a.year || 0);
            if (sortOrder === 'title_asc') return (a.title || '').localeCompare(b.title || '', 'tr');
            return (b.addedAt || 0) - (a.addedAt || 0);
        });

        // Aktif sonuç sayacı & Filtreleri Temizle butonu
        if (resultCountEl) {
            resultCountEl.textContent = hasActiveFilters && filtered.length !== userWatchlist.length
                ? `${filtered.length} / ${userWatchlist.length} yapım gösteriliyor`
                : `${filtered.length} yapım gösteriliyor`;
        }
        if (clearBtn) {
            clearBtn.classList.toggle('hidden', !hasActiveFilters);
        }

        if (filtered.length === 0) {
            grid.innerHTML = '';
            if (emptyState) {
                emptyState.classList.remove('hidden');
                const titleEl = document.getElementById('watchlistEmptyTitle');
                const descEl = document.getElementById('watchlistEmptyDesc');
                const actionEl = document.getElementById('watchlistEmptyAction');
                const isFilteredEmpty = userWatchlist.length > 0 && hasActiveFilters;
                if (titleEl) {
                    titleEl.textContent = isFilteredEmpty
                        ? 'Seçili filtrelere uygun yapım bulunamadı'
                        : 'İzleme listen henüz boş';
                }
                if (descEl) {
                    descEl.textContent = isFilteredEmpty
                        ? 'Arama veya filtre kriterlerini değiştirerek ya da tüm filtreleri sıfırlayarak listeni görebilirsin.'
                        : 'Yukarıdaki hızlı arama çubuğuna bir dizi veya film adı yazıp seçerek listenize ekleyebilirsiniz.';
                }
                if (actionEl) actionEl.classList.toggle('hidden', !isFilteredEmpty);
            }
            return;
        }

        if (emptyState) emptyState.classList.add('hidden');

        // Görünüm moduna göre kapsayıcı sınıfı
        if (watchlistViewMode === 'list') {
            grid.className = 'flex flex-col gap-1.5';
            grid.innerHTML = filtered.map(renderWatchlistCompactRow).join('');
        } else {
            grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3';
            grid.innerHTML = filtered.map(renderWatchlistCard).join('');
        }
    };

    function renderWatchlistCard(item) {
        const safeTitle = Cat.escapeHTML(item.title);
        const safeId = Cat.escapeHTML(item.id);
        const statusMeta = Cat.getStatusMeta(item.watchStatus);
        const isWatched = item.watchStatus === 'watched';
        const durText = Cat.formatDurationLabel(item.type, item.durationMin);
        const metaLine = [
            item.year || null,
            item.genre || 'Belirtilmedi',
            durText || null
        ].filter(Boolean).join(' • ');

        const priorityBadge = item.priority === 'Yüksek'
            ? '<span class="sl-pill text-rose-300 border-rose-500/30">🔥 Yüksek</span>'
            : '';

        const tags = Array.isArray(item.collectionTags) ? item.collectionTags : [];
        const tagsHTML = tags.length > 0
            ? `<div class="flex flex-wrap gap-1">${tags.map(t => {
                const safeTagAttr = Cat.escapeHTML(t).replace(/'/g, "\\'");
                return `<button type="button" onclick="filterByCollectionTag('${safeTagAttr}')" title="Bu özel listeye göre filtrele" class="sl-pill text-indigo-300 hover:text-white hover:border-indigo-400/50 cursor-pointer transition-colors"><i class="ph-fill ph-folder-star text-[9px]"></i>${Cat.escapeHTML(t)}</button>`;
            }).join('')}</div>`
            : '';

        let seriesProgressHTML = '';
        if (item.type === 'Dizi') {
            const totalWatched = Math.max(0, Number(item.totalWatchedEpisodes ?? item.episode ?? 0));
            const totalEps = Number(item.totalEpisodes || 0);
            const pct = totalEps > 0 ? Math.min(100, Math.round((totalWatched / totalEps) * 100)) : 0;
            const progressLabel = totalEps > 0
                ? `${totalWatched}/${totalEps} böl • %${pct}`
                : (totalWatched > 0 ? `Toplam ${totalWatched} böl` : '');

            seriesProgressHTML = `
                <div class="sl-inner px-2.5 py-2 space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-1.5 text-xs font-semibold text-indigo-200 min-w-0">
                            <i class="ph-duotone ph-television-simple text-indigo-400 text-sm shrink-0"></i>
                            <span class="whitespace-nowrap shrink-0">S${String(item.season || 1).padStart(2, '0')} • B${String(item.episode || 0).padStart(2, '0')}</span>
                            ${progressLabel ? `<span class="text-[10px] text-slate-400 font-normal truncate">(${Cat.escapeHTML(progressLabel)})</span>` : ''}
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                            <button type="button" onclick="incrementEpisode('${safeId}', -1)" title="1 Bölüm Geri"
                                class="sl-btn-secondary w-6 h-6 text-xs">-</button>
                            <button type="button" onclick="incrementEpisode('${safeId}', 1)" title="Sonraki Bölüm (+1)"
                                class="sl-btn-primary px-2 h-6 text-[11px]">+1 Böl</button>
                            <button type="button" onclick="advanceSeason('${safeId}')" title="Yeni Sezona Geç"
                                class="sl-btn-secondary px-1.5 h-6 text-[10px] text-indigo-300">S+</button>
                        </div>
                    </div>
                    ${totalEps > 0
                        ? `<div class="w-full h-1.5 rounded-full bg-slateui-950 overflow-hidden">
                                <div class="h-full rounded-full ${pct >= 100 ? 'bg-emerald-500' : 'bg-indigo-500'} transition-all duration-300" style="width: ${pct}%"></div>
                           </div>`
                        : ''}
                </div>
            `;
        }

        return `
            <article class="sl-card p-3 flex flex-col justify-between gap-2.5 hover:border-slate-500/40 transition-colors">
                <div class="space-y-2.5">
                    <div class="flex items-start gap-3">
                        <div class="w-14 h-20 rounded-lg overflow-hidden bg-slateui-950 border subtle-border shrink-0 cursor-pointer" onclick="openMediaDetailModal('${safeId}')">
                            ${getPosterMarkup(item.poster, item.title, item.type)}
                        </div>
                        <div class="min-w-0 flex-1">
                            <div class="flex flex-wrap items-center gap-1">
                                <span class="sl-pill ${item.type === 'Film' ? 'text-amber-300' : 'text-indigo-300'}">${Cat.escapeHTML(item.type)}</span>
                                <span class="sl-pill ${statusMeta.badgeClass}">
                                    <i class="ph-fill ${statusMeta.icon} text-[10px]"></i> ${Cat.escapeHTML(statusMeta.label)}
                                </span>
                                ${priorityBadge}
                            </div>

                            <h3 class="font-display font-bold text-sm text-white mt-1 line-clamp-2 cursor-pointer hover:text-amber-300 transition-colors" onclick="openMediaDetailModal('${safeId}')">
                                ${safeTitle}
                            </h3>

                            <p class="text-[11px] text-slate-400 mt-0.5 truncate">${Cat.escapeHTML(metaLine)}</p>
                        </div>
                    </div>

                    ${tagsHTML}
                    ${seriesProgressHTML}

                    ${item.userRating
                        ? `<div class="sl-inner px-2.5 py-1.5 flex items-center justify-between border-amber-500/25">
                                <span class="text-[11px] text-slate-300">Senin Puanın</span>
                                <span class="text-xs font-display font-bold text-amber-400 flex items-center gap-1">
                                    <i class="ph-fill ph-star"></i> ${item.userRating} / 10
                                </span>
                           </div>`
                        : ''}

                    ${item.userReview
                        ? `<p class="text-[11px] text-slate-300 italic line-clamp-2 sl-inner px-2.5 py-1.5">"${Cat.escapeHTML(item.userReview)}"</p>`
                        : (item.personalNote
                            ? `<p class="text-[11px] text-slate-400 line-clamp-2"><i class="ph ph-note-pencil text-indigo-400 mr-1"></i>${Cat.escapeHTML(item.personalNote)}</p>`
                            : '')}
                </div>

                <div class="flex items-center gap-1.5 pt-2 border-t subtle-border">
                    <button type="button" onclick="openRateModal('${safeId}')"
                        class="${isWatched ? 'sl-btn-secondary text-amber-300' : 'sl-btn-primary !bg-emerald-600 hover:!bg-emerald-500'} flex-1 py-1.5 px-2.5 text-xs">
                        <i class="ph-fill ${isWatched ? 'ph-star' : 'ph-check-circle'}"></i>
                        <span>${isWatched ? 'Puanla' : 'İzlendi'}</span>
                    </button>

                    <button type="button" onclick="openEditModal('${safeId}')" title="Kişisel Bilgileri Düzenle"
                        class="sl-btn-secondary px-2 py-1.5 text-xs text-slate-200">
                        <i class="ph-bold ph-pencil-simple text-sm"></i>
                        <span class="hidden sm:inline text-[11px]">Düzenle</span>
                    </button>

                    <button type="button" onclick="openYouTubeTrailer('${safeTitle.replace(/'/g, "\\'")}', ${item.year || 'null'})" title="YouTube Fragmanı"
                        class="sl-btn-secondary p-1.5 text-rose-400">
                        <i class="ph-fill ph-youtube-logo text-sm"></i>
                    </button>

                    <button type="button" onclick="removeFromWatchlist('${safeId}')" title="Listeden Sil"
                        class="sl-btn-secondary p-1.5 text-slate-400 hover:text-rose-400">
                        <i class="ph-bold ph-trash text-sm"></i>
                    </button>
                </div>
            </article>
        `;
    }

    function renderWatchlistCompactRow(item) {
        const safeTitle = Cat.escapeHTML(item.title);
        const safeId = Cat.escapeHTML(item.id);
        const statusMeta = Cat.getStatusMeta(item.watchStatus);
        const isWatched = item.watchStatus === 'watched';
        const durText = Cat.formatDurationLabel(item.type, item.durationMin);
        const metaParts = [item.year || null, item.genre || 'Belirtilmedi', durText || null].filter(Boolean).join(' • ');
        const tags = Array.isArray(item.collectionTags) ? item.collectionTags : [];

        let seriesChip = '';
        if (item.type === 'Dizi') {
            const totalWatched = Math.max(0, Number(item.totalWatchedEpisodes ?? item.episode ?? 0));
            const totalEps = Number(item.totalEpisodes || 0);
            const epSuffix = totalEps > 0 ? ` (${totalWatched}/${totalEps})` : '';
            seriesChip = `
                <div class="flex items-center gap-1 shrink-0">
                    <span class="sl-pill text-indigo-200">S${String(item.season || 1).padStart(2, '0')}•B${String(item.episode || 0).padStart(2, '0')}${epSuffix}</span>
                    <button type="button" onclick="incrementEpisode('${safeId}', 1)" title="+1 Bölüm" class="sl-btn-primary px-1.5 py-0.5 text-[10px]">+1</button>
                </div>
            `;
        }

        return `
            <article class="sl-card px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:border-slate-500/40 transition-colors">
                <div class="flex items-center gap-2.5 min-w-0 flex-1">
                    <div class="w-8 h-11 rounded-md overflow-hidden bg-slateui-950 border subtle-border shrink-0 cursor-pointer" onclick="openMediaDetailModal('${safeId}')">
                        ${getPosterMarkup(item.poster, item.title, item.type)}
                    </div>
                    <div class="min-w-0 flex-1">
                        <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                            <h3 class="font-display font-bold text-xs sm:text-sm text-white truncate max-w-full cursor-pointer hover:text-amber-300" onclick="openMediaDetailModal('${safeId}')">
                                ${safeTitle}
                            </h3>
                            <span class="sl-pill !text-[10px] ${item.type === 'Film' ? 'text-amber-300' : 'text-indigo-300'}">${Cat.escapeHTML(item.type)}</span>
                            <span class="sl-pill !text-[10px] ${statusMeta.badgeClass}">${Cat.escapeHTML(statusMeta.label)}</span>
                            ${item.priority === 'Yüksek' ? '<span class="sl-pill !text-[10px] text-rose-300">🔥</span>' : ''}
                            ${tags.slice(0, 2).map(t => {
                                const safeTagAttr = Cat.escapeHTML(t).replace(/'/g, "\\'");
                                return `<button type="button" onclick="filterByCollectionTag('${safeTagAttr}')" title="Bu özel listeye göre filtrele" class="sl-pill !text-[10px] text-indigo-300 hover:text-white cursor-pointer hidden md:inline-flex">${Cat.escapeHTML(t)}</button>`;
                            }).join('')}
                        </div>
                        <p class="text-[11px] text-slate-400 truncate mt-0.5">${Cat.escapeHTML(metaParts)}${item.personalNote ? ` • ${Cat.escapeHTML(item.personalNote)}` : ''}</p>
                    </div>
                </div>

                <div class="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                    ${seriesChip}
                    ${item.userRating ? `<span class="sl-pill text-amber-400 font-bold">★ ${item.userRating}</span>` : ''}
                    <button type="button" onclick="openRateModal('${safeId}')" title="${isWatched ? 'Puanla' : 'İzlendi'}"
                        class="${isWatched ? 'sl-btn-secondary text-amber-300' : 'sl-btn-primary !bg-emerald-600 hover:!bg-emerald-500'} px-2.5 py-1 text-[11px]">
                        <i class="ph-fill ${isWatched ? 'ph-star' : 'ph-check-circle'}"></i>
                        <span>${isWatched ? 'Puanla' : 'İzlendi'}</span>
                    </button>
                    <button type="button" onclick="openEditModal('${safeId}')" title="Düzenle" class="sl-btn-secondary p-1.5 text-slate-200">
                        <i class="ph-bold ph-pencil-simple text-xs"></i>
                    </button>
                    <button type="button" onclick="removeFromWatchlist('${safeId}')" title="Sil" class="sl-btn-secondary p-1.5 text-slate-400 hover:text-rose-400">
                        <i class="ph-bold ph-trash text-xs"></i>
                    </button>
                </div>
            </article>
        `;
    }

    global.togglePersonalizedShelf = function () {
        personalizedShelfCollapsed = !personalizedShelfCollapsed;
        const grid = document.getElementById('personalizedGrid');
        const btn = document.getElementById('togglePersonalizedBtn');
        if (grid && btn) {
            grid.classList.toggle('hidden', personalizedShelfCollapsed);
            btn.textContent = personalizedShelfCollapsed ? 'Göster' : 'Gizle';
        }
    };

    function renderPersonalizedRecommendations() {
        const sec = document.getElementById('personalizedSection');
        const grid = document.getElementById('personalizedGrid');
        const reasonBadge = document.getElementById('personalizedReasonBadge');
        if (!sec || !grid) return;

        const ownedIds = new Set(userWatchlist.map(w => w.id));
        const ownedTitles = new Set(userWatchlist.map(w => Cat.normalizeTurkishText(w.title)));

        const genreWeights = {};
        userWatchlist.forEach(item => {
            const g = item.genre || 'Belirtilmedi';
            if (g === 'Belirtilmedi') return;
            const weight = (item.userRating && item.userRating >= 8) ? 4 : (item.userRating ? 2 : 1);
            genreWeights[g] = (genreWeights[g] || 0) + weight;
        });

        const topGenres = Object.entries(genreWeights)
            .sort((a, b) => b[1] - a[1])
            .map(([g]) => g);

        const candidates = communityMedia.filter(item => {
            if (ownedIds.has(item.id)) return false;
            if (ownedTitles.has(Cat.normalizeTurkishText(item.title))) return false;
            return true;
        });

        if (candidates.length === 0) {
            sec.classList.add('hidden');
            return;
        }

        candidates.sort((a, b) => {
            const aScore = (a.averageRating || 8.0) + (genreWeights[a.genre] ? genreWeights[a.genre] * 1.5 : 0);
            const bScore = (b.averageRating || 8.0) + (genreWeights[b.genre] ? genreWeights[b.genre] * 1.5 : 0);
            return bScore - aScore;
        });

        const topPicks = candidates.slice(0, 4);
        sec.classList.remove('hidden');

        if (reasonBadge) {
            reasonBadge.textContent = topGenres.length > 0
                ? `${topGenres.slice(0, 2).join(' & ')}`
                : 'Topluluk Favorileri';
        }

        grid.innerHTML = topPicks.map(item => `
            <div class="sl-inner p-2.5 flex items-center gap-2.5 hover:border-slate-500/40 transition-colors">
                <div class="w-10 h-14 rounded-md overflow-hidden bg-slateui-950 border subtle-border shrink-0 cursor-pointer" onclick="openMediaDetailModal('${Cat.escapeHTML(item.id)}')">
                    ${getPosterMarkup(item.poster, item.title, item.type)}
                </div>
                <div class="min-w-0 flex-1">
                    <p class="font-display font-bold text-xs text-white truncate cursor-pointer hover:text-amber-300" onclick="openMediaDetailModal('${Cat.escapeHTML(item.id)}')">
                        ${Cat.escapeHTML(item.title)}
                    </p>
                    <p class="text-[10px] text-slate-400 mt-0.5 truncate">
                        ${Cat.escapeHTML(item.type)} • ${Cat.escapeHTML(item.genre || 'Belirtilmedi')}
                    </p>
                    <div class="mt-1.5 flex items-center justify-between gap-1">
                        <span class="text-[11px] font-bold text-amber-400 flex items-center gap-0.5">
                            <i class="ph-fill ph-star"></i> ${Number(item.averageRating || 8.5).toFixed(1)}
                        </span>
                        <button type="button" onclick="addCommunityItemToWatchlist('${Cat.escapeHTML(item.id)}')"
                            class="sl-btn-secondary px-2 py-0.5 text-[10px] text-indigo-300">
                            + Ekle
                        </button>
                    </div>
                </div>
            </div>
        `).join('');
    }

    // ==========================================
    // 10. PUANLAMA & İZLENDİ İŞARETLEME MODALI
    // ==========================================
    function renderRateScoreButtons() {
        const container = document.getElementById('rateScoreButtons');
        const labelEl = document.getElementById('rateScoreLabelText');
        if (!container) return;

        if (labelEl) {
            labelEl.textContent = Cat.SCORE_LABELS[selectedRateScore] || `${selectedRateScore} / 10`;
        }

        container.innerHTML = Array.from({ length: 10 }, (_, i) => i + 1).map(score => {
            const isSelected = score === selectedRateScore;
            return `
                <button type="button" onclick="selectRateScore(${score})"
                    class="py-2 rounded-lg font-display font-bold text-xs border transition-colors ${isSelected
                        ? 'bg-amber-500 text-slateui-950 border-amber-400'
                        : 'bg-slateui-900 text-slate-300 border-slate-700/60 hover:bg-slateui-750'}">
                    ${score}
                </button>
            `;
        }).join('');
    }

    global.selectRateScore = function (score) {
        selectedRateScore = score;
        renderRateScoreButtons();
    };

    global.openRateModal = function (mediaId) {
        const wlItem = userWatchlist.find(w => w.id === mediaId);
        const commItem = communityMedia.find(c => c.id === mediaId) || Cat.BUILTIN_CATALOG.find(b => b.id === mediaId);
        const target = wlItem || commItem;
        if (!target) return;

        const durText = Cat.formatDurationLabel(target.type || 'Film', target.durationMin);
        const subText = [target.year || null, target.genre || 'Belirtilmedi', durText || null].filter(Boolean).join(' • ');

        document.getElementById('rateMediaId').value = mediaId;
        document.getElementById('rateModalTitle').textContent = target.title;
        document.getElementById('rateModalTypeBadge').textContent = target.type || 'Film';
        document.getElementById('rateModalSub').textContent = subText;
        document.getElementById('rateModalPosterWrap').innerHTML = getPosterMarkup(target.poster, target.title, target.type || 'Film');
        document.getElementById('rateReviewText').value = wlItem?.userReview || '';
        document.getElementById('rateIsSpoiler').checked = Boolean(wlItem?.userReviewSpoiler);
        document.getElementById('ratePublishPublic').checked = true;

        selectedRateScore = wlItem?.userRating || 8;
        renderRateScoreButtons();

        const modal = document.getElementById('rateModal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    };

    global.submitRatingForm = async function (e) {
        e.preventDefault();
        if (!selectedRateScore || selectedRateScore < 1 || selectedRateScore > 10) {
            showToast('Lütfen 1 ile 10 arasında bir puan seçin.', 'error');
            return;
        }

        const mediaId = document.getElementById('rateMediaId').value;
        const reviewText = document.getElementById('rateReviewText').value.trim();
        const isSpoiler = Boolean(document.getElementById('rateIsSpoiler')?.checked);
        const publishPublic = Boolean(document.getElementById('ratePublishPublic')?.checked);

        const wlItem = userWatchlist.find(w => w.id === mediaId);
        const commItem = communityMedia.find(c => c.id === mediaId) || Cat.BUILTIN_CATALOG.find(b => b.id === mediaId);
        const baseItem = wlItem || commItem;
        if (!baseItem) return;

        const itemType = baseItem.type === 'Dizi' ? 'Dizi' : 'Film';
        const prevUserRating = wlItem?.userRating || null;
        const totalEps = wlItem?.totalEpisodes || commItem?.totalEpisodes || null;
        const totalSeasons = wlItem?.totalSeasons || commItem?.totalSeasons || null;
        const counts = wlItem?.seasonEpisodeCounts || commItem?.seasonEpisodeCounts || null;

        let finalSeason = itemType === 'Dizi' ? (wlItem?.season || 1) : null;
        let finalEpisode = itemType === 'Dizi' ? Math.max(1, Number(wlItem?.episode || 1)) : null;
        let finalTotalWatched = itemType === 'Dizi' ? Math.max(finalEpisode, Number(wlItem?.totalWatchedEpisodes || 0)) : null;

        if (itemType === 'Dizi' && totalEps && finalTotalWatched < totalEps) {
            finalTotalWatched = totalEps;
            if (totalSeasons) finalSeason = totalSeasons;
            if (counts && finalSeason && counts[finalSeason]) finalEpisode = counts[finalSeason];
        }

        const updatedWl = await Store.upsertWatchlistItem({
            id: mediaId,
            title: baseItem.title,
            type: itemType,
            watchStatus: 'watched',
            priority: wlItem?.priority || 'Normal',
            genre: baseItem.genre || 'Belirtilmedi',
            collectionTags: Array.isArray(wlItem?.collectionTags) ? wlItem.collectionTags : [],
            year: baseItem.year || null,
            durationMin: baseItem.durationMin || null,
            poster: baseItem.poster || '',
            tvmazeId: wlItem?.tvmazeId || commItem?.tvmazeId || null,
            totalSeasons,
            totalEpisodes: totalEps,
            seasonEpisodeCounts: counts,
            overview: baseItem.overview || '',
            personalNote: wlItem?.personalNote || '',
            season: finalSeason,
            episode: finalEpisode,
            totalWatchedEpisodes: finalTotalWatched,
            userRating: selectedRateScore,
            userReview: reviewText,
            userReviewSpoiler: isSpoiler,
            watchedAt: Date.now(),
            addedAt: wlItem?.addedAt || Date.now()
        });

        if (updatedWl) {
            const wlIdx = userWatchlist.findIndex(w => w.id === mediaId);
            if (wlIdx >= 0) userWatchlist[wlIdx] = updatedWl;
            else userWatchlist.unshift(updatedWl);
        }

        if (publishPublic) {
            const commIdx = communityMedia.findIndex(c => c.id === mediaId);
            const commObj = commIdx >= 0 ? { ...communityMedia[commIdx] } : {
                id: mediaId,
                title: baseItem.title,
                type: itemType,
                year: baseItem.year || null,
                genre: baseItem.genre || 'Belirtilmedi',
                durationMin: baseItem.durationMin || null,
                poster: baseItem.poster || '',
                tvmazeId: wlItem?.tvmazeId || null,
                totalSeasons,
                totalEpisodes: totalEps,
                seasonEpisodeCounts: counts,
                overview: baseItem.overview || '',
                ratingSum: 0,
                ratingCount: 0,
                averageRating: 0,
                updatedAt: Date.now()
            };

            let newSum = Number(commObj.ratingSum || 0);
            let newCount = Number(commObj.ratingCount || 0);

            if (prevUserRating) {
                newSum = Math.max(0, newSum - prevUserRating + selectedRateScore);
            } else {
                newSum += selectedRateScore;
                newCount += 1;
            }

            commObj.ratingSum = Number(newSum.toFixed(1));
            commObj.ratingCount = newCount;
            commObj.averageRating = newCount > 0 ? Number((newSum / newCount).toFixed(2)) : selectedRateScore;
            commObj.updatedAt = Date.now();

            const savedComm = await Store.upsertCommunityMedia(commObj);
            if (savedComm) {
                if (commIdx >= 0) communityMedia[commIdx] = savedComm;
                else communityMedia.push(savedComm);
            }

            await Store.saveReview(mediaId, {
                docId: currentUser.uid,
                uid: currentUser.uid,
                nickname: currentUser.nickname || 'Sinefil',
                rating: selectedRateScore,
                review: reviewText,
                isSpoiler,
                updatedAt: Date.now()
            });
        }

        refreshAllViews();
        global.closeModal('rateModal');
        showToast(`"${baseItem.title}" için ${selectedRateScore}/10 puanın kaydedildi!`, 'amber');
    };

    // ==========================================
    // 11. YAPIM DETAYI & SPOILER KORUMALI YORUMLAR
    // ==========================================
    global.openMediaDetailModal = async function (mediaId) {
        const modal = document.getElementById('detailModal');
        const body = document.getElementById('detailModalBody');
        if (!modal || !body) return;

        const comm = communityMedia.find(c => c.id === mediaId);
        const wl = userWatchlist.find(w => w.id === mediaId);
        const builtIn = Cat.BUILTIN_CATALOG.find(b => b.id === mediaId);
        const item = wl || comm || builtIn;
        if (!item) return;

        const inWl = Boolean(wl);
        const durText = Cat.formatDurationLabel(item.type, item.durationMin);
        const epText = item.type === 'Dizi' && item.totalEpisodes
            ? `${item.totalSeasons ? item.totalSeasons + ' Sezon • ' : ''}${item.totalEpisodes} Bölüm`
            : '';
        const avgDisplay = comm && comm.ratingCount > 0
            ? `${Number(comm.averageRating).toFixed(1)} / 10 (${comm.ratingCount} oy)`
            : 'Henüz oylanmadı';

        body.innerHTML = `
            <div class="flex flex-col sm:flex-row gap-4">
                <div class="w-24 h-36 rounded-xl overflow-hidden bg-slateui-950 border subtle-border shrink-0 mx-auto sm:mx-0">
                    ${getPosterMarkup(item.poster, item.title, item.type)}
                </div>
                <div class="flex-1 space-y-2 text-center sm:text-left min-w-0">
                    <div class="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                        <span class="sl-pill ${item.type === 'Film' ? 'text-amber-300' : 'text-indigo-300'}">${Cat.escapeHTML(item.type)}</span>
                        ${item.year ? `<span class="sl-pill text-slate-200">${item.year}</span>` : ''}
                        <span class="sl-pill text-slate-300">${Cat.escapeHTML(item.genre || 'Belirtilmedi')}</span>
                        ${durText ? `<span class="sl-pill text-sky-300"><i class="ph ph-clock text-[10px]"></i>${Cat.escapeHTML(durText)}</span>` : ''}
                        ${epText ? `<span class="sl-pill text-indigo-300">${Cat.escapeHTML(epText)}</span>` : ''}
                        <span class="sl-pill text-amber-300">★ ${Cat.escapeHTML(avgDisplay)}</span>
                    </div>

                    <h3 class="font-display font-bold text-lg text-white">${Cat.escapeHTML(item.title)}</h3>
                    <p class="text-xs text-slate-300 leading-relaxed">
                        ${Cat.escapeHTML(item.overview || 'Bu yapım hakkında özet bilgisi bulunmuyor.')}
                    </p>

                    <div class="pt-1.5 flex flex-wrap justify-center sm:justify-start gap-2">
                        <button type="button" onclick="closeModal('detailModal'); openRateModal('${Cat.escapeHTML(item.id)}')"
                            class="sl-btn-amber px-3.5 py-2 text-xs">
                            <i class="ph-fill ph-star"></i> İzlendi & Puanla
                        </button>
                        ${inWl ? `
                            <button type="button" onclick="closeModal('detailModal'); openEditModal('${Cat.escapeHTML(item.id)}')"
                                class="sl-btn-secondary px-3.5 py-2 text-xs">
                                <i class="ph-bold ph-pencil-simple"></i> Düzenle
                            </button>
                        ` : `
                            <button type="button" onclick="addCommunityItemToWatchlist('${Cat.escapeHTML(item.id)}'); closeModal('detailModal')"
                                class="sl-btn-primary px-3.5 py-2 text-xs">
                                <i class="ph-bold ph-plus"></i> Listeme Ekle
                            </button>
                        `}
                        <button type="button" onclick="openYouTubeTrailer('${Cat.escapeHTML(item.title).replace(/'/g, "\\'")}', ${item.year || 'null'})"
                            class="sl-btn-secondary px-3.5 py-2 text-xs text-rose-300">
                            <i class="ph-fill ph-youtube-logo text-sm text-rose-400"></i> Fragman
                        </button>
                    </div>
                </div>
            </div>

            <div class="pt-3.5 border-t subtle-border space-y-2.5">
                <h4 class="font-display font-bold text-xs uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <i class="ph-duotone ph-chats-circle text-indigo-400 text-base"></i>
                    <span>Topluluk Yorumları</span>
                </h4>
                <div id="detailReviewsList" class="space-y-2 text-xs text-slate-400">
                    Yorumlar yükleniyor...
                </div>
            </div>
        `;

        modal.classList.remove('hidden');
        modal.classList.add('flex');

        await refreshDetailReviews(mediaId);
    };

    async function refreshDetailReviews(mediaId) {
        const revListEl = document.getElementById('detailReviewsList');
        if (!revListEl) return;

        const reviews = await Store.getReviews(mediaId);
        reviews.sort((a, b) => (b.likes || 0) - (a.likes || 0) || (b.updatedAt || 0) - (a.updatedAt || 0));

        if (reviews.length === 0) {
            revListEl.innerHTML = '<p class="text-xs text-slate-400 sl-inner p-3">Henüz yazılı yorum yapılmamış. İlk yorumu sen bırak!</p>';
            return;
        }

        revListEl.innerHTML = reviews.map((r, i) => {
            const likedBy = Array.isArray(r.likedBy) ? r.likedBy : [];
            const hasLiked = likedBy.includes(currentUser.uid);
            const likeCount = r.likes || likedBy.length || 0;
            const spoilerId = `spoiler-text-${i}`;

            const reviewBodyHTML = r.review
                ? (r.isSpoiler
                    ? `<div class="mt-1">
                            <p id="${spoilerId}" class="text-xs text-slate-300 blur-sm select-none transition-all duration-200">${Cat.escapeHTML(r.review)}</p>
                            <button type="button" onclick="revealSpoilerReview('${spoilerId}', this)"
                                class="mt-1.5 sl-btn-secondary px-2.5 py-1 text-[11px] text-rose-300 border-rose-500/30">
                                <i class="ph-bold ph-eye"></i> Spoiler İçerir — Göster
                            </button>
                       </div>`
                    : `<p class="text-xs text-slate-300">${Cat.escapeHTML(r.review)}</p>`)
                : '';

            return `
                <div class="sl-inner p-3 space-y-1.5">
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-1.5">
                            <span class="font-semibold text-white text-xs">${Cat.escapeHTML(r.nickname || 'Sinefil')}</span>
                            ${r.isSpoiler ? '<span class="sl-pill text-rose-300 border-rose-500/30">Spoiler</span>' : ''}
                        </div>
                        <div class="flex items-center gap-1.5">
                            <button type="button" onclick="toggleReviewLike('${Cat.escapeHTML(mediaId)}', '${Cat.escapeHTML(r.docId || r.uid)}')"
                                class="sl-pill cursor-pointer ${hasLiked ? 'text-indigo-300 border-indigo-500/40' : 'text-slate-400 hover:text-white'}">
                                <i class="ph-fill ph-thumbs-up"></i>
                                <span>${likeCount}</span>
                            </button>
                            <span class="sl-pill text-amber-300">★ ${Cat.escapeHTML(String(r.rating))}/10</span>
                        </div>
                    </div>
                    ${reviewBodyHTML}
                </div>
            `;
        }).join('');
    }

    global.revealSpoilerReview = function (textElId, btnEl) {
        const el = document.getElementById(textElId);
        if (el) el.classList.remove('blur-sm', 'select-none');
        if (btnEl) btnEl.remove();
    };

    global.toggleReviewLike = async function (mediaId, reviewUid) {
        await Store.toggleReviewLike(mediaId, reviewUid, currentUser.uid);
        await refreshDetailReviews(mediaId);
    };

    // ==========================================
    // 12. EN YÜKSEK PUANLILAR (LİDERLİK TABLOSU)
    // ==========================================
    global.switchMainTab = function (tabName) {
        activeMainTab = tabName;
        const wlView = document.getElementById('view-watchlist');
        const lbView = document.getElementById('view-leaderboard');

        if (wlView) wlView.classList.toggle('hidden', tabName !== 'watchlist');
        if (lbView) lbView.classList.toggle('hidden', tabName !== 'leaderboard');

        const dWl = document.getElementById('nav-desktop-watchlist');
        const dLb = document.getElementById('nav-desktop-leaderboard');
        if (dWl && dLb) {
            dWl.className = `main-nav-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${tabName === 'watchlist' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`;
            dLb.className = `main-nav-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${tabName === 'leaderboard' ? 'bg-amber-500 text-slateui-950' : 'text-slate-400 hover:text-white'}`;
        }

        const mWl = document.getElementById('nav-mobile-watchlist');
        const mLb = document.getElementById('nav-mobile-leaderboard');
        if (mWl && mLb) {
            mWl.className = `main-nav-btn-mobile py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors ${tabName === 'watchlist' ? 'bg-indigo-600 text-white' : 'bg-slateui-800 text-slate-300'}`;
            mLb.className = `main-nav-btn-mobile py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors ${tabName === 'leaderboard' ? 'bg-amber-500 text-slateui-950' : 'bg-slateui-800 text-slate-300'}`;
        }

        if (tabName === 'leaderboard') {
            renderLeaderboard();
        }
    };

    global.setLbTab = function (tab) {
        lbTab = tab;
        document.querySelectorAll('.lb-tab-btn').forEach(btn => {
            const active = btn.id === `lb-tab-${tab}`;
            btn.className = `lb-tab-btn px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${active ? 'bg-amber-500 text-slateui-950' : 'text-slate-400 hover:text-white'}`;
        });
        renderLeaderboard();
    };

    global.renderLeaderboard = function () {
        const podiumEl = document.getElementById('leaderboardPodium');
        const listEl = document.getElementById('leaderboardList');
        if (!podiumEl || !listEl) return;

        const searchQ = Cat.normalizeTurkishText(document.getElementById('lbSearchInput')?.value || '');
        const genreFilter = document.getElementById('lbGenreFilter')?.value || 'all';

        const items = communityMedia.filter(item => {
            if ((item.ratingCount || 0) <= 0) return false;
            if (lbTab === 'Film' && item.type !== 'Film') return false;
            if (lbTab === 'Dizi' && item.type !== 'Dizi') return false;
            if (genreFilter !== 'all' && (item.genre || 'Belirtilmedi') !== genreFilter) return false;
            if (searchQ && !Cat.normalizeTurkishText(`${item.title} ${item.genre || ''}`).includes(searchQ)) return false;
            return true;
        });

        items.sort((a, b) => {
            if (lbTab === 'most_voted') {
                return (b.ratingCount || 0) - (a.ratingCount || 0) || (b.averageRating || 0) - (a.averageRating || 0);
            }
            return (b.averageRating || 0) - (a.averageRating || 0) || (b.ratingCount || 0) - (a.ratingCount || 0);
        });

        if (items.length === 0) {
            podiumEl.innerHTML = '';
            listEl.innerHTML = `
                <div class="sl-card border-dashed p-6 text-center text-xs text-slate-400">
                    Bu filtrede puanlanmış yapım bulunamadı.
                </div>
            `;
            return;
        }

        const top3 = items.slice(0, 3);
        const rest = items.slice(3);

        const medals = [
            { badge: '🥇 1. SIRA', accent: 'border-l-[3px] !border-l-amber-400', scoreColor: 'text-amber-400' },
            { badge: '🥈 2. SIRA', accent: 'border-l-[3px] !border-l-slate-300', scoreColor: 'text-slate-200' },
            { badge: '🥉 3. SIRA', accent: 'border-l-[3px] !border-l-orange-400', scoreColor: 'text-orange-300' }
        ];

        podiumEl.innerHTML = top3.map((item, idx) => {
            const m = medals[idx];
            const inWl = userWatchlist.some(w => w.id === item.id);
            return `
                <div class="sl-card ${m.accent} p-3.5 flex flex-col justify-between gap-3">
                    <div class="flex items-start gap-3">
                        <div class="w-14 h-20 rounded-lg overflow-hidden bg-slateui-950 border subtle-border shrink-0 cursor-pointer" onclick="openMediaDetailModal('${Cat.escapeHTML(item.id)}')">
                            ${getPosterMarkup(item.poster, item.title, item.type)}
                        </div>
                        <div class="min-w-0 flex-1">
                            <span class="text-[10px] font-bold tracking-wider text-amber-300">${m.badge}</span>
                            <h3 class="font-display font-bold text-sm text-white line-clamp-2 mt-0.5 cursor-pointer hover:text-amber-300" onclick="openMediaDetailModal('${Cat.escapeHTML(item.id)}')">
                                ${Cat.escapeHTML(item.title)}
                            </h3>
                            <p class="text-[11px] text-slate-400 mt-0.5 truncate">${Cat.escapeHTML(item.type)}${item.year ? ` • ${item.year}` : ''} • ${Cat.escapeHTML(item.genre || 'Belirtilmedi')}</p>
                        </div>
                    </div>

                    <div class="pt-2.5 border-t subtle-border flex items-center justify-between gap-2">
                        <div>
                            <span class="text-base font-display font-bold ${m.scoreColor}">★ ${Number(item.averageRating).toFixed(1)}</span>
                            <span class="text-[11px] text-slate-400 ml-1">(${item.ratingCount} oy)</span>
                        </div>
                        <div class="flex items-center gap-1.5">
                            <button type="button" onclick="openRateModal('${Cat.escapeHTML(item.id)}')" class="sl-btn-secondary px-2.5 py-1 text-[11px] text-amber-300">
                                Puanla
                            </button>
                            ${!inWl ? `
                                <button type="button" onclick="addCommunityItemToWatchlist('${Cat.escapeHTML(item.id)}')" class="sl-btn-primary px-2.5 py-1 text-[11px]">
                                    + Listem
                                </button>
                            ` : ''}
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        listEl.innerHTML = rest.map((item, idx) => {
            const rank = idx + 4;
            const inWl = userWatchlist.some(w => w.id === item.id);
            return `
                <div class="sl-card px-2.5 sm:px-3 py-2.5 flex items-center justify-between gap-2 sm:gap-3 hover:border-slate-500/40 transition-colors">
                    <div class="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                        <span class="w-6 sm:w-7 text-center font-display font-bold text-xs text-slate-400 shrink-0">#${rank}</span>
                        <div class="w-9 h-12 rounded-md overflow-hidden bg-slateui-950 border subtle-border shrink-0 cursor-pointer" onclick="openMediaDetailModal('${Cat.escapeHTML(item.id)}')">
                            ${getPosterMarkup(item.poster, item.title, item.type)}
                        </div>
                        <div class="min-w-0 flex-1">
                            <h4 class="font-display font-bold text-xs sm:text-sm text-white truncate cursor-pointer hover:text-amber-300" onclick="openMediaDetailModal('${Cat.escapeHTML(item.id)}')">
                                ${Cat.escapeHTML(item.title)}
                            </h4>
                            <p class="text-[11px] text-slate-400 truncate">
                                ${Cat.escapeHTML(item.type)}${item.year ? ` • ${item.year}` : ''} • ${Cat.escapeHTML(item.genre || 'Belirtilmedi')}
                            </p>
                        </div>
                    </div>

                    <div class="flex items-center gap-2 shrink-0">
                        <div class="text-right">
                            <p class="font-display font-bold text-xs sm:text-sm text-amber-400">★ ${Number(item.averageRating).toFixed(1)}</p>
                            <p class="text-[10px] text-slate-400">${item.ratingCount} oy</p>
                        </div>
                        <button type="button" onclick="openRateModal('${Cat.escapeHTML(item.id)}')" class="sl-btn-secondary px-2.5 py-1.5 text-xs text-amber-300">
                            Puanla
                        </button>
                        ${!inWl ? `
                            <button type="button" onclick="addCommunityItemToWatchlist('${Cat.escapeHTML(item.id)}')" class="hidden sm:inline-flex sl-btn-primary px-2.5 py-1.5 text-xs">
                                + Listem
                            </button>
                        ` : ''}
                    </div>
                </div>
            `;
        }).join('');
    };

    // ==========================================
    // 13. FİLTRELİ "NE İZLESEM?" SEÇİCİ
    // ==========================================
    global.openRandomPicker = function () {
        const candidates = userWatchlist.filter(w => w.watchStatus === 'unwatched' || w.watchStatus === 'watching');
        if (candidates.length === 0) {
            showToast('İzlenecek veya devam eden yapım bulunamadı. Önce listene ekle!', 'info');
            return;
        }
        const modal = document.getElementById('randomModal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        global.pickRandomUnwatched();
    };

    global.pickRandomUnwatched = function () {
        const fmtFilter = document.getElementById('randomFilterFormat')?.value || 'all';
        const genreFilter = document.getElementById('randomFilterGenre')?.value || 'all';
        const prioFilter = document.getElementById('randomFilterPriority')?.value || 'all';

        const candidates = userWatchlist.filter(w => {
            if (w.watchStatus !== 'unwatched' && w.watchStatus !== 'watching') return false;
            if (fmtFilter !== 'all' && w.type !== fmtFilter) return false;
            if (genreFilter !== 'all' && (w.genre || 'Belirtilmedi') !== genreFilter) return false;
            if (prioFilter !== 'all' && w.priority !== prioFilter) return false;
            return true;
        });

        const contentEl = document.getElementById('randomModalContent');
        const actionBtn = document.getElementById('randomActionBtn');

        if (candidates.length === 0) {
            contentEl.innerHTML = `
                <div class="sl-inner border-dashed p-5 text-center space-y-1.5">
                    <i class="ph-duotone ph-funnel-x text-2xl text-amber-400"></i>
                    <p class="text-xs font-semibold text-white">Seçtiğin filtrelere uygun aday yapım yok.</p>
                    <p class="text-[11px] text-slate-400">Yukarıdaki filtreleri genişleterek tekrar deneyebilirsin.</p>
                </div>
            `;
            actionBtn.disabled = true;
            return;
        }

        actionBtn.disabled = false;
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        const durText = Cat.formatDurationLabel(pick.type, pick.durationMin);
        const meta = [pick.year || null, pick.genre || 'Belirtilmedi', durText || null].filter(Boolean).join(' • ');

        contentEl.innerHTML = `
            <div class="sl-inner p-3.5 flex items-center gap-3.5">
                <div class="w-16 h-24 rounded-lg overflow-hidden bg-slateui-950 border subtle-border shrink-0">
                    ${getPosterMarkup(pick.poster, pick.title, pick.type)}
                </div>
                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5">
                        <span class="sl-pill ${pick.type === 'Film' ? 'text-amber-300' : 'text-indigo-300'}">${Cat.escapeHTML(pick.type)}</span>
                        <span class="text-[10px] text-slate-400">${candidates.length} aday arasından</span>
                    </div>
                    <h4 class="font-display font-bold text-base text-white mt-1 line-clamp-2">${Cat.escapeHTML(pick.title)}</h4>
                    <p class="text-[11px] text-slate-400 mt-0.5 truncate">${Cat.escapeHTML(meta)}</p>
                </div>
            </div>
        `;

        actionBtn.onclick = () => {
            global.closeModal('randomModal');
            global.openRateModal(pick.id);
        };
    };

    // ==========================================
    // 14. GELİŞMİŞ SİNEFİL KARNESİ (SÜRE, YILLIK HEDEF, AYLIK DAĞILIM, TÜRLER)
    // ==========================================
    function formatTotalWatchTime(totalMinutes) {
        const mins = Math.max(0, Math.round(Number(totalMinutes) || 0));
        if (mins === 0) return '0 saat';
        const days = Math.floor(mins / 1440);
        const hours = Math.floor((mins % 1440) / 60);
        const remMins = mins % 60;
        if (days > 0) return `${days} gün ${hours} saat`;
        if (hours > 0) return remMins > 0 ? `${hours} saat ${remMins} dk` : `${hours} saat`;
        return `${remMins} dk`;
    }

    global.saveYearlyGoalFromStats = async function (e) {
        e.preventDefault();
        const inp = document.getElementById('statsYearlyGoalInput');
        const val = parseInt(inp?.value || '50', 10);
        if (!Number.isFinite(val) || val < 1 || val > 999) {
            showToast('Hedef 1 ile 999 arasında olmalıdır.', 'error');
            return;
        }
        currentUser = await Store.saveYearlyGoal(val);
        global.openStatsModal();
        showToast(`${new Date().getFullYear()} izleme hedefin ${val} yapım olarak güncellendi!`, 'success');
    };

    global.openStatsModal = function () {
        const modal = document.getElementById('statsModal');
        const body = document.getElementById('statsModalBody');
        if (!modal || !body) return;

        const now = new Date();
        const currentYear = now.getFullYear();
        const currentMonthIdx = now.getMonth();

        const watched = userWatchlist.filter(w => w.watchStatus === 'watched');
        const watching = userWatchlist.filter(w => w.watchStatus === 'watching');
        const dropped = userWatchlist.filter(w => w.watchStatus === 'dropped');
        const rated = userWatchlist.filter(w => typeof w.userRating === 'number' && w.userRating > 0);

        // 1) Toplam İzleme Süresi (İzlenen filmler + izlenen tüm dizi bölümleri * bölüm süresi)
        let filmMinutes = 0;
        let seriesMinutes = 0;
        let totalEpisodes = 0;

        userWatchlist.forEach(item => {
            if (item.type === 'Film') {
                if (item.watchStatus === 'watched') {
                    filmMinutes += Number(item.durationMin || 110);
                }
            } else {
                let eps = Math.max(0, Number(item.totalWatchedEpisodes ?? item.episode ?? 0));
                if (item.watchStatus === 'watched' && eps === 0) {
                    eps = Math.max(1, Number(item.totalEpisodes || 1));
                }
                totalEpisodes += eps;
                seriesMinutes += eps * Number(item.durationMin || 45);
            }
        });
        const totalWatchMinutes = filmMinutes + seriesMinutes;
        const filmHours = Math.round(filmMinutes / 60);
        const seriesHours = Math.round(seriesMinutes / 60);

        // 2) Yıllık İzleme Hedefi & Aylık İzleme Dağılımı
        const yearlyGoal = currentUser.yearlyGoal || 50;
        const monthlyCounts = Array(12).fill(0);
        let watchedThisYear = 0;

        watched.forEach(item => {
            const ts = item.watchedAt || item.addedAt;
            if (!ts) return;
            const d = new Date(ts);
            if (Number.isNaN(d.getTime())) return;
            if (d.getFullYear() === currentYear) {
                watchedThisYear++;
                monthlyCounts[d.getMonth()]++;
            }
        });

        const goalPct = Math.min(100, Math.round((watchedThisYear / Math.max(1, yearlyGoal)) * 100));
        const maxMonthCount = Math.max(1, ...monthlyCounts);
        const monthLabels = Cat.MONTH_LABELS_TR || ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

        // 3) Puan Ortalaması & Karakter
        const personalAvg = rated.length > 0
            ? (rated.reduce((s, i) => s + i.userRating, 0) / rated.length)
            : 0;

        let diffSum = 0;
        let comparedCount = 0;
        rated.forEach(r => {
            const comm = communityMedia.find(c => c.id === r.id);
            if (comm && comm.ratingCount > 0) {
                diffSum += (r.userRating - comm.averageRating);
                comparedCount++;
            }
        });

        let personaTitle = 'Henüz Yeterli Veri Yok';
        if (comparedCount > 0) {
            const avgDiff = diffSum / comparedCount;
            if (avgDiff >= 0.4) personaTitle = `Cömert İzleyici (+${avgDiff.toFixed(1)})`;
            else if (avgDiff <= -0.4) personaTitle = `Seçici Eleştirmen (${avgDiff.toFixed(1)})`;
            else personaTitle = 'Dengeli Sinefil';
        }

        // 4) Favori Türler Grafiği
        const genreCounts = {};
        userWatchlist.forEach(item => {
            const g = item.genre || 'Belirtilmedi';
            genreCounts[g] = (genreCounts[g] || 0) + 1;
        });
        const sortedGenres = Object.entries(genreCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);
        const maxGenre = sortedGenres[0]?.[1] || 1;

        body.innerHTML = `
            <!-- Üst 4 Özet Kartı -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div class="sl-inner p-3">
                    <p class="text-[11px] text-slate-400">Toplam İzleme Süresi</p>
                    <p class="text-base sm:text-lg font-display font-bold text-sky-400 mt-0.5 leading-tight">${Cat.escapeHTML(formatTotalWatchTime(totalWatchMinutes))}</p>
                    <p class="text-[10px] text-slate-500 mt-0.5">${filmHours}s film • ${seriesHours}s dizi</p>
                </div>
                <div class="sl-inner p-3">
                    <p class="text-[11px] text-slate-400">İzlenen Yapım</p>
                    <p class="text-lg font-display font-bold text-emerald-400 mt-0.5">${watched.length}</p>
                    <p class="text-[10px] text-slate-500 mt-0.5">${watching.length} devam • ${dropped.length} yarım</p>
                </div>
                <div class="sl-inner p-3">
                    <p class="text-[11px] text-slate-400">Toplam Bölüm</p>
                    <p class="text-lg font-display font-bold text-indigo-400 mt-0.5">${totalEpisodes}</p>
                    <p class="text-[10px] text-slate-500 mt-0.5">Kümülatif izlenen</p>
                </div>
                <div class="sl-inner p-3">
                    <p class="text-[11px] text-slate-400">Puan Ortalamam</p>
                    <p class="text-lg font-display font-bold text-amber-400 mt-0.5">${rated.length > 0 ? personalAvg.toFixed(1) : '-'}</p>
                    <p class="text-[10px] text-slate-400 mt-0.5 truncate">${Cat.escapeHTML(personaTitle)}</p>
                </div>
            </div>

            <!-- Yıllık İzleme Hedefi -->
            <div class="sl-inner p-3.5 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h4 class="font-display font-bold text-xs uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                            <i class="ph-fill ph-target text-sm"></i>
                            <span>${currentYear} Hedefi: ${watchedThisYear} / ${yearlyGoal} Yapım (%${goalPct})</span>
                        </h4>
                        <p class="text-[11px] text-slate-400 mt-0.5">
                            ${watchedThisYear >= yearlyGoal ? 'Tebrikler! Yıllık izleme hedefine ulaştın.' : `Hedefe ulaşmak için ${yearlyGoal - watchedThisYear} yapım kaldı.`}
                        </p>
                    </div>
                    <form onsubmit="saveYearlyGoalFromStats(event)" class="flex items-center gap-1.5">
                        <input type="number" id="statsYearlyGoalInput" min="1" max="999" value="${yearlyGoal}" aria-label="Yıllık hedef"
                            class="sl-input w-16 px-2 py-1 text-xs text-center font-semibold">
                        <button type="submit" class="sl-btn-secondary px-2.5 py-1 text-[11px] text-amber-300">Hedefi Kaydet</button>
                    </form>
                </div>
                <div class="w-full h-2 rounded-full bg-slateui-950 overflow-hidden">
                    <div class="h-full rounded-full ${goalPct >= 100 ? 'bg-emerald-500' : 'bg-amber-500'} transition-all duration-300" style="width: ${goalPct}%"></div>
                </div>
            </div>

            <!-- Aylık İzleme Dağılımı & Favori Türler -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div class="sl-inner p-3.5 space-y-3">
                    <div class="flex items-center justify-between">
                        <h4 class="font-display font-bold text-xs uppercase tracking-wider text-sky-300">Aylık İzleme (${currentYear})</h4>
                        <span class="text-[10px] text-slate-400">${watchedThisYear} yapım</span>
                    </div>
                    <div class="grid grid-cols-12 gap-0.5 sm:gap-1 items-end h-28 pt-2">
                        ${monthlyCounts.map((cnt, mIdx) => {
                            const hPct = cnt > 0 ? Math.max(14, Math.round((cnt / maxMonthCount) * 100)) : 6;
                            const isCurrent = mIdx === currentMonthIdx;
                            return `
                                <div class="flex flex-col items-center justify-end h-full gap-1 min-w-0" title="${monthLabels[mIdx]}: ${cnt} yapım">
                                    <span class="text-[8px] sm:text-[9px] font-mono ${cnt > 0 ? 'text-slate-200 font-bold' : 'text-slate-600'}">${cnt > 0 ? cnt : ''}</span>
                                    <div class="w-full bg-slateui-950 rounded-t flex items-end h-16 overflow-hidden">
                                        <div class="w-full rounded-t ${cnt > 0 ? (isCurrent ? 'bg-amber-400' : 'bg-indigo-500') : 'bg-slateui-750/60'}" style="height: ${hPct}%"></div>
                                    </div>
                                    <span class="text-[8px] sm:text-[9px] tracking-tighter ${isCurrent ? 'text-amber-300 font-bold' : 'text-slate-500'}">${monthLabels[mIdx]}</span>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>

                <div class="sl-inner p-3.5 space-y-2.5">
                    <h4 class="font-display font-bold text-xs uppercase tracking-wider text-indigo-300">Favori Tür Dağılımın</h4>
                    ${sortedGenres.length === 0
                        ? '<p class="text-xs text-slate-400">Henüz liste verisi yok.</p>'
                        : sortedGenres.map(([g, count]) => `
                            <div class="space-y-1">
                                <div class="flex justify-between text-xs">
                                    <span class="text-slate-200 font-medium">${Cat.escapeHTML(g)}</span>
                                    <span class="text-slate-400">${count} yapım</span>
                                </div>
                                <div class="w-full h-1.5 rounded-full bg-slateui-950 overflow-hidden">
                                    <div class="h-full rounded-full bg-indigo-500" style="width: ${Math.round((count / maxGenre) * 100)}%"></div>
                                </div>
                            </div>
                        `).join('')}
                </div>
            </div>
        `;

        modal.classList.remove('hidden');
        modal.classList.add('flex');
    };

    // ==========================================
    // 15. PAYLAŞILABİLİR TOP LİSTEM (METİN + HTML5 CANVAS PNG KARTI)
    // ==========================================
    function getTopRatedForShare() {
        return userWatchlist
            .filter(w => typeof w.userRating === 'number' && w.userRating > 0)
            .sort((a, b) => (b.userRating || 0) - (a.userRating || 0) || (b.watchedAt || 0) - (a.watchedAt || 0))
            .slice(0, 7);
    }

    global.openShareTopModal = function () {
        const modal = document.getElementById('shareTopModal');
        const body = document.getElementById('shareTopModalBody');
        if (!modal || !body) return;

        const topRated = getTopRatedForShare();
        const displayName = currentUser.nickname || 'Sinefil';

        if (topRated.length === 0) {
            currentShareSummaryText = `🎬 ${displayName} — SineListe İzleme Listem (${userWatchlist.length} yapım)`;
            body.innerHTML = `
                <div class="sl-inner border-dashed p-6 text-center space-y-2">
                    <i class="ph-duotone ph-star text-2xl text-amber-400"></i>
                    <h4 class="font-display font-bold text-sm text-white">Henüz Puanladığın Yapım Yok</h4>
                    <p class="text-xs text-slate-400">İzlediğin dizi ve filmlere 1–10 arası puan verdiğinde paylaşılabilir Top Listem kartın ve PNG çıktın burada oluşur.</p>
                </div>
            `;
        } else {
            const lines = topRated.map((item, idx) => `${idx + 1}. ${item.title} (${item.type}) — ★ ${item.userRating}/10`);
            currentShareSummaryText = `🎬 ${displayName} — SineListe En İyilerim:\n\n${lines.join('\n')}`;

            body.innerHTML = `
                <div class="sl-inner p-4 border-amber-500/30 space-y-3">
                    <div class="flex items-center justify-between border-b subtle-border pb-2.5">
                        <div>
                            <p class="text-[10px] font-bold uppercase tracking-widest text-amber-400">SineListe • Kişisel Seçki</p>
                            <h4 class="font-display font-bold text-base text-white">${Cat.escapeHTML(displayName)} — Top ${topRated.length}</h4>
                        </div>
                        <div class="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                            <i class="ph-fill ph-crown text-base"></i>
                        </div>
                    </div>

                    <div class="space-y-1.5">
                        ${topRated.map((item, idx) => `
                            <div class="flex items-center justify-between gap-2 bg-slateui-800 px-3 py-1.5 rounded-lg border subtle-border">
                                <div class="flex items-center gap-2 min-w-0">
                                    <span class="w-5 text-xs font-display font-bold ${idx === 0 ? 'text-amber-400' : 'text-slate-400'}">#${idx + 1}</span>
                                    <span class="text-xs font-semibold text-white truncate">${Cat.escapeHTML(item.title)}</span>
                                    <span class="text-[10px] text-slate-400 shrink-0">${Cat.escapeHTML(item.type)}</span>
                                </div>
                                <span class="text-xs font-display font-bold text-amber-400 shrink-0">★ ${item.userRating}/10</span>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button type="button" onclick="copyTopListText()" class="sl-btn-secondary py-2.5 px-3 text-xs">
                        <i class="ph-bold ph-copy text-sm"></i>
                        <span>Metin Olarak Kopyala</span>
                    </button>
                    <button type="button" id="btnDownloadTopPng" onclick="downloadTopListPNG()" class="sl-btn-amber py-2.5 px-3 text-xs">
                        <i class="ph-bold ph-image text-sm"></i>
                        <span>PNG Kartı İndir</span>
                    </button>
                </div>
            `;
        }

        modal.classList.remove('hidden');
        modal.classList.add('flex');
    };

    function copyTextViaExecCommand(text) {
        const tempArea = document.createElement('textarea');
        tempArea.value = text;
        tempArea.setAttribute('readonly', '');
        tempArea.style.position = 'fixed';
        tempArea.style.top = '0';
        tempArea.style.left = '-9999px';
        tempArea.style.opacity = '0';
        document.body.appendChild(tempArea);
        tempArea.focus();
        tempArea.select();
        let ok = false;
        try {
            ok = document.execCommand('copy');
        } catch (err) {
            ok = false;
        }
        tempArea.remove();
        return ok;
    }

    global.copyTopListText = async function () {
        if (!currentShareSummaryText) return;

        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            try {
                await navigator.clipboard.writeText(currentShareSummaryText);
                showToast('Top listen panoya kopyalandı!', 'success');
                return;
            } catch (err) {
                // file:// veya kısıtlı WebView ortamında fallback'e düş
            }
        }

        if (copyTextViaExecCommand(currentShareSummaryText)) {
            showToast('Top listen panoya kopyalandı!', 'success');
        } else {
            showToast('Kopyalama desteklenmedi. Metni manuel seçip kopyalayabilirsin.', 'error');
        }
    };

    function drawRoundedRect(ctx, x, y, w, h, r) {
        const radius = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + w, y, x + w, y + h, radius);
        ctx.arcTo(x + w, y + h, x, y + h, radius);
        ctx.arcTo(x, y + h, x, y, radius);
        ctx.arcTo(x, y, x + w, y, radius);
        ctx.closePath();
    }

    function truncateCanvasText(ctx, text, maxWidth) {
        const str = String(text || '');
        if (ctx.measureText(str).width <= maxWidth) return str;
        let out = str;
        while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
            out = out.slice(0, -1);
        }
        return `${out}…`;
    }

    function loadCorsSafeCanvasImage(url, timeoutMs = 1400) {
        if (!url) return Promise.resolve(null);
        return new Promise((resolve) => {
            let settled = false;
            const done = (val) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                resolve(val);
            };
            const timer = setTimeout(() => done(null), timeoutMs);
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                if (!img.naturalWidth || !img.naturalHeight) {
                    done(null);
                    return;
                }
                // Taint (CORS) kontrolü: 1x1 test tuvalinde toDataURL dene
                try {
                    const testCanvas = document.createElement('canvas');
                    testCanvas.width = 1;
                    testCanvas.height = 1;
                    const tCtx = testCanvas.getContext('2d');
                    tCtx.drawImage(img, 0, 0, 1, 1);
                    testCanvas.toDataURL('image/png');
                    done(img);
                } catch (corsErr) {
                    done(null);
                }
            };
            img.onerror = () => done(null);
            img.src = url;
        });
    }

    function drawTopListCanvasScene(canvas, topRated, displayName, loadedPosters) {
        const W = canvas.width;
        const H = canvas.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D bağlamı oluşturulamadı');

        // 1) Koyu arduvaz/füme arka plan gradyanı
        const bgGrad = ctx.createLinearGradient(0, 0, W, H);
        bgGrad.addColorStop(0, '#111622');
        bgGrad.addColorStop(0.55, '#161e30');
        bgGrad.addColorStop(1, '#0e1320');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        // Yumuşak üst dekoratif ışıltı
        const glow = ctx.createRadialGradient(W * 0.85, 110, 20, W * 0.85, 110, 420);
        glow.addColorStop(0, 'rgba(217, 155, 30, 0.14)');
        glow.addColorStop(1, 'rgba(217, 155, 30, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, 560);

        // Dış çerçeve
        drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 36);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Üst vurgu şeridi
        const accentGrad = ctx.createLinearGradient(88, 0, W - 88, 0);
        accentGrad.addColorStop(0, '#6366f1');
        accentGrad.addColorStop(0.55, '#d99b1e');
        accentGrad.addColorStop(1, '#f59e0b');
        drawRoundedRect(ctx, 88, 86, 160, 8, 4);
        ctx.fillStyle = accentGrad;
        ctx.fill();

        // Üst etiket
        ctx.fillStyle = '#fbbf24';
        ctx.font = '700 22px Inter, Arial, sans-serif';
        ctx.fillText('SİNELİSTE  •  KİŞİSEL TOP LİSTEM', 88, 138);

        // Ana başlık
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 54px "Plus Jakarta Sans", Inter, Arial, sans-serif';
        const titleText = truncateCanvasText(ctx, `${displayName} — Top ${topRated.length}`, W - 176);
        ctx.fillText(titleText, 88, 208);

        // Özet alt bilgi
        const avgScore = (topRated.reduce((s, i) => s + i.userRating, 0) / topRated.length).toFixed(1);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '500 24px Inter, Arial, sans-serif';
        ctx.fillText(`Seçki Ortalaması: ★ ${avgScore} / 10   •   Toplam ${userWatchlist.length} Yapımlık Arşiv`, 88, 254);

        // Ayırıcı çizgi
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(88, 288);
        ctx.lineTo(W - 88, 288);
        ctx.stroke();

        // 2) Top 5–7 Yapım Satırları (CORS izinli afiş varsa çizilir, yoksa şık tipografik rozet)
        const startY = 324;
        const rowGap = 18;
        const availableH = 850;
        const rowH = Math.min(114, Math.floor((availableH - rowGap * (topRated.length - 1)) / topRated.length));
        const rankColors = ['#fbbf24', '#cbd5e1', '#fb923c'];

        topRated.forEach((item, idx) => {
            const y = startY + idx * (rowH + rowGap);

            // Kart gövdesi
            drawRoundedRect(ctx, 88, y, W - 176, rowH, 20);
            ctx.fillStyle = idx === 0 ? 'rgba(217, 155, 30, 0.11)' : '#1a2235';
            ctx.fill();
            ctx.strokeStyle = idx === 0 ? 'rgba(251, 191, 36, 0.35)' : 'rgba(148, 163, 184, 0.14)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Sol sıra madalya kutusu
            const badgeSize = 58;
            const badgeX = 114;
            const badgeY = y + Math.round((rowH - badgeSize) / 2);
            drawRoundedRect(ctx, badgeX, badgeY, badgeSize, badgeSize, 14);
            ctx.fillStyle = '#111622';
            ctx.fill();
            ctx.strokeStyle = idx < 3 ? rankColors[idx] : 'rgba(148, 163, 184, 0.2)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.fillStyle = idx < 3 ? rankColors[idx] : '#94a3b8';
            ctx.font = '800 26px "Plus Jakarta Sans", Inter, Arial, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`#${idx + 1}`, badgeX + badgeSize / 2, badgeY + badgeSize / 2 + 1);

            // İsteğe bağlı CORS-güvenli mini afiş
            let textX = badgeX + badgeSize + 24;
            const posterImg = Array.isArray(loadedPosters) ? loadedPosters[idx] : null;
            if (posterImg) {
                const pH = Math.min(rowH - 22, 84);
                const pW = Math.round(pH * 0.68);
                const pX = badgeX + badgeSize + 18;
                const pY = y + Math.round((rowH - pH) / 2);
                ctx.save();
                drawRoundedRect(ctx, pX, pY, pW, pH, 10);
                ctx.clip();
                ctx.drawImage(posterImg, pX, pY, pW, pH);
                ctx.restore();
                drawRoundedRect(ctx, pX, pY, pW, pH, 10);
                ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
                ctx.lineWidth = 1;
                ctx.stroke();
                textX = pX + pW + 20;
            }

            // Yapım başlığı & meta
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
            const scoreBoxW = 148;
            const maxTitleW = (W - 88 - 24 - scoreBoxW - 20) - textX;

            ctx.fillStyle = '#f8fafc';
            ctx.font = '700 30px "Plus Jakarta Sans", Inter, Arial, sans-serif';
            const safeCanvasTitle = truncateCanvasText(ctx, item.title, maxTitleW);
            ctx.fillText(safeCanvasTitle, textX, y + Math.round(rowH * 0.48));

            const metaLine = [item.type, item.year || null, item.genre || 'Belirtilmedi'].filter(Boolean).join(' • ');
            ctx.fillStyle = '#94a3b8';
            ctx.font = '500 21px Inter, Arial, sans-serif';
            ctx.fillText(truncateCanvasText(ctx, metaLine, maxTitleW), textX, y + Math.round(rowH * 0.78));

            // Sağ yıldız puan kutusu
            const scoreBoxX = W - 88 - 24 - scoreBoxW;
            const scoreBoxH = 54;
            const scoreBoxY = y + Math.round((rowH - scoreBoxH) / 2);
            drawRoundedRect(ctx, scoreBoxX, scoreBoxY, scoreBoxW, scoreBoxH, 14);
            ctx.fillStyle = 'rgba(217, 155, 30, 0.16)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 28px "Plus Jakarta Sans", Inter, Arial, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`★ ${item.userRating}/10`, scoreBoxX + scoreBoxW / 2, scoreBoxY + scoreBoxH / 2 + 1);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'alphabetic';
        });

        // 3) Alt İmza
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(88, H - 142);
        ctx.lineTo(W - 88, H - 142);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 28px "Plus Jakarta Sans", Inter, Arial, sans-serif';
        ctx.fillText('Sine', 88, H - 94);
        const sineW = ctx.measureText('Sine').width;
        ctx.fillStyle = '#fbbf24';
        ctx.fillText('Liste', 88 + sineW, H - 94);

        const dateStr = new Date().toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric' });
        ctx.fillStyle = '#64748b';
        ctx.font = '500 21px Inter, Arial, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(`Kişisel İzleme & Puan Seçkisi  •  ${dateStr}`, W - 88, H - 94);
    }

    // HTML5 Canvas ile CORS-güvenli PNG Top Listem Kartı (afiş çizilemezse tipografik fallback)
    global.downloadTopListPNG = async function () {
        const topRated = getTopRatedForShare();
        if (topRated.length === 0) {
            showToast('PNG kartı için en az 1 yapımı puanlamalısın.', 'info');
            return;
        }

        const btn = document.getElementById('btnDownloadTopPng');
        const originalHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="ph-bold ph-spinner-gap animate-spin text-sm"></i><span>Hazırlanıyor...</span>';
        }

        try {
            if (document.fonts && document.fonts.ready) {
                await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 500))]);
            }

            const displayName = currentUser.nickname || 'Sinefil';
            const loadedPosters = await Promise.all(
                topRated.map(item => loadCorsSafeCanvasImage(item.poster, 1200))
            );

            const canvas = document.createElement('canvas');
            canvas.width = 1080;
            canvas.height = 1350;

            drawTopListCanvasScene(canvas, topRated, displayName, loadedPosters);

            let dataUrl = '';
            try {
                dataUrl = canvas.toDataURL('image/png');
            } catch (taintErr) {
                // Herhangi bir CORS taint durumunda harici görseller olmadan tipografik kartı yeniden çiz
                const fallbackCanvas = document.createElement('canvas');
                fallbackCanvas.width = 1080;
                fallbackCanvas.height = 1350;
                drawTopListCanvasScene(fallbackCanvas, topRated, displayName, null);
                dataUrl = fallbackCanvas.toDataURL('image/png');
            }

            const safeSlug = Cat.normalizeTurkishText(displayName).replace(/\s+/g, '-') || 'sinefil';
            const fileName = `sineliste-top-${safeSlug}-${new Date().toISOString().slice(0, 10)}.png`;
            const link = document.createElement('a');
            link.href = dataUrl;
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            link.remove();

            showToast('Top Listem PNG kartı indirildi!', 'amber');
        } catch (err) {
            console.error('PNG oluşturma hatası:', err);
            showToast('PNG kartı oluşturulurken bir hata oluştu.', 'error');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = originalHtml;
            }
        }
    };

    // ==========================================
    // 16. PROFİL & JSON YEDEKLEME
    // ==========================================
    global.openProfileModal = function () {
        const modal = document.getElementById('profileModal');
        const input = document.getElementById('profileNicknameInput');
        if (input) input.value = currentUser.nickname || 'Sinefil';
        if (modal) {
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }
    };

    global.saveUserProfile = async function (e) {
        e.preventDefault();
        const val = (document.getElementById('profileNicknameInput')?.value || '').trim();
        if (!val) return;
        currentUser = await Store.saveProfile(val);
        updateHeaderProfileUI();
        global.closeModal('profileModal');
        showToast('Profil adın güncellendi!', 'success');
    };

    global.handlePrivacyPolicyClick = function (e) {
        const href = e?.currentTarget?.getAttribute('href') || '';
        if (!href || href.includes('example.com') || href.startsWith('#')) {
            if (e) e.preventDefault();
            showToast('SineListe verilerini yalnızca cihazında saklar. Yayın öncesi Play Console gizlilik URL’si eklenecektir.', 'info', { durationMs: 4500 });
        }
    };

    global.exportWatchlistJSON = function () {
        const payload = Store.createExportPayload();
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `sineliste-yedek-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('İzleme listeniz JSON dosyası olarak indirildi.', 'success');
    };

    global.importWatchlistJSON = function (e) {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (ev) => {
            try {
                const parsed = JSON.parse(ev.target.result);
                const result = await Store.importBackupPayload(parsed);
                userWatchlist = result.watchlist;
                if (Array.isArray(result.collections)) userCollections = result.collections;
                syncCollectionUI();
                refreshAllViews();
                global.closeModal('profileModal');
                showToast(`${result.importedCount} yapım başarıyla içe aktarıldı!`, 'success');
                startLazyHydration();
            } catch (err) {
                showToast('JSON dosyası okunamadı. Geçerli bir yedek dosyası seçin.', 'error');
            }
        };
        reader.readAsText(file);
        e.target.value = '';
    };

    // Escape & backdrop tıklamasıyla açık modalları kapat
    const ALL_MODAL_IDS = [
        'rateModal',
        'detailModal',
        'randomModal',
        'profileModal',
        'statsModal',
        'shareTopModal',
        'editModal',
        'collectionsModal'
    ];

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            for (let i = ALL_MODAL_IDS.length - 1; i >= 0; i--) {
                const el = document.getElementById(ALL_MODAL_IDS[i]);
                if (el && !el.classList.contains('hidden')) {
                    global.closeModal(ALL_MODAL_IDS[i]);
                    break;
                }
            }
        }
    });

    ALL_MODAL_IDS.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('click', (ev) => {
                if (ev.target === el) global.closeModal(id);
            });
        }
    });

    bootstrapApp();
})(window);
