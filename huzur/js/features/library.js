/* ==========================================================================
   TAB 3: KÜTÜPHANE (HYBRID 114 SURAH + 12 DUA LIBRARY WITH SORT & OFFLINE PACK)
   ========================================================================== */
(function (H) {
  'use strict';

  const CATEGORIES = [
    'Tümü',
    'Namaz Sureleri',
    'Namaz Duaları',
    'Kısa Sureler',
    'Uzun Sureler',
    'Tüm Sureler (114)',
    'Dualar',
    'İndirilenler'
  ];

  let activeCategory = 'Tümü';
  let activeMood = 'Tümü';
  let activeSort = 'recommended';
  let packDownloading = false;

  function setFilters(category, mood) {
    activeCategory = category || 'Tümü';
    activeMood = mood || 'Tümü';
  }

  function getItemPriority(item) {
    if (item.isBuiltIn && item.category === 'Namaz Sureleri') return 1;
    if (item.isBuiltIn && item.category === 'Namaz Duaları') return 2;
    if (item.isBuiltIn) return 3;
    if (item.popular) return 4;
    if (H.core.hybrid.isDownloaded(item.id)) return 5;
    return 6;
  }

  function renderPopularPackBanner() {
    const wrap = document.getElementById('popularPackBanner');
    if (!wrap) return;
    const status = H.core.hybrid.getPopularPackStatus();

    // Hide banner when all popular surahs are already cached offline or user is filtering specific non-surah categories
    if (status.downloaded >= status.total || activeCategory === 'Namaz Duaları' || activeCategory === 'Dualar') {
      wrap.innerHTML = '';
      return;
    }

    const remaining = status.total - status.downloaded;
    wrap.innerHTML = `
      <div class="pack-banner">
        <div class="pack-banner-info">
          <div class="pack-banner-title">Popüler Sure Paketi (${status.downloaded}/${status.total})</div>
          <div class="pack-banner-sub">Yâsîn, Mülk, Nebe, Rahmân, Vâkıa, Kehf, Fetih, Duhâ, Kadir... (${remaining} sure indirilebilir)</div>
        </div>
        <button type="button" class="pack-dl-btn" id="downloadPopularPackBtn" ${packDownloading ? 'disabled' : ''}>
          ${packDownloading ? 'İndiriliyor...' : 'Paketi İndir'}
        </button>
      </div>
    `;

    const btn = document.getElementById('downloadPopularPackBtn');
    if (btn) {
      btn.addEventListener('click', async () => {
        if (packDownloading) return;
        packDownloading = true;
        btn.disabled = true;
        btn.textContent = 'İndiriliyor...';
        H.core.utils.showToast('Popüler sureler çevrimdışı için indiriliyor...');

        const res = await H.core.hybrid.downloadPopularPack(({ done, total }) => {
          const liveBtn = document.getElementById('downloadPopularPackBtn');
          if (liveBtn) liveBtn.textContent = `${done}/${total}`;
        });

        packDownloading = false;
        renderLibrary();
        if (H.ui.updateHeader) H.ui.updateHeader();
        if (res.failed === 0) {
          H.core.utils.showToast(`${res.done} popüler sure çevrimdışı kaydedildi`);
        } else if (res.done > 0) {
          H.core.utils.showToast(`${res.done} sure indirildi, ${res.failed} sure için internet gerekli`);
        } else {
          H.core.utils.showToast('İndirme başarısız — internet bağlantını kontrol et');
        }
      });
    }
  }

  function renderLibrary() {
    const state = H.core.state.get();
    const hybrid = H.core.hybrid;
    const allItems = hybrid.getAllItems();

    // 1. Category Pills
    const pillsEl = document.getElementById('categoryPills');
    pillsEl.innerHTML = '';
    CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.className = `pill-btn${activeCategory === cat ? ' active' : ''}`;
      if (cat === 'İndirilenler') {
        btn.textContent = `İndirilenler (${hybrid.getCachedCount()})`;
      } else {
        btn.textContent = cat;
      }
      btn.addEventListener('click', () => {
        activeCategory = cat;
        renderLibrary();
      });
      pillsEl.appendChild(btn);
    });

    // 2. Mood Pills
    const moodEl = document.getElementById('moodPills');
    moodEl.innerHTML = '';
    H.data.MOOD_FILTERS.forEach((mood) => {
      const btn = document.createElement('button');
      btn.className = `pill-btn mood-pill${activeMood === mood ? ' active' : ''}`;
      btn.textContent = mood === 'Tümü' ? 'Tüm Durumlar' : mood;
      btn.addEventListener('click', () => {
        activeMood = mood;
        renderLibrary();
      });
      moodEl.appendChild(btn);
    });

    // 3. Popular Pack Banner
    renderPopularPackBanner();

    // 4. Filter Items
    const rawQuery = document.getElementById('librarySearch').value.trim();
    const normQuery = hybrid.normalizeSearchText(rawQuery);
    const numQuery = /^\d+$/.test(rawQuery) ? parseInt(rawQuery, 10) : null;

    const filtered = allItems.filter((item) => {
      // Category filter
      let catOk = true;
      if (activeCategory === 'Tümü') {
        catOk = true;
      } else if (activeCategory === 'Tüm Sureler (114)') {
        catOk = !!item.isSurah;
      } else if (activeCategory === 'İndirilenler') {
        catOk = !item.isBuiltIn && hybrid.isDownloaded(item.id);
      } else {
        catOk = item.category === activeCategory;
      }
      if (!catOk) return false;

      // Mood filter
      const moodOk = activeMood === 'Tümü' || (item.tags || []).includes(activeMood);
      if (!moodOk) return false;

      // Search filter (surah number, normalized title, Arabic title, tags, context, verses if loaded)
      if (!normQuery) return true;
      if (numQuery !== null && item.surahNo === numQuery) return true;
      if (hybrid.normalizeSearchText(item.title).includes(normQuery)) return true;
      if (item.arTitle && item.arTitle.includes(rawQuery)) return true;
      if (hybrid.normalizeSearchText(item.category).includes(normQuery)) return true;
      if (hybrid.normalizeSearchText(item.context).includes(normQuery)) return true;
      if ((item.tags || []).some((t) => hybrid.normalizeSearchText(t).includes(normQuery))) return true;
      if (Array.isArray(item.verses)) {
        const inVerses = item.verses.some(
          (v) =>
            hybrid.normalizeSearchText(v.meal).includes(normQuery) ||
            hybrid.normalizeSearchText(v.tr).includes(normQuery)
        );
        if (inVerses) return true;
      }
      return false;
    });

    // 5. Sort Items
    filtered.sort((a, b) => {
      if (activeSort === 'mushaf') {
        const aNum = a.surahNo || 999;
        const bNum = b.surahNo || 999;
        if (aNum !== bNum) return aNum - bNum;
        return a.title.localeCompare(b.title, 'tr');
      }
      if (activeSort === 'most_read') {
        const rcA = state.readCounts[a.id]?.count || 0;
        const rcB = state.readCounts[b.id]?.count || 0;
        if (rcA !== rcB) return rcB - rcA;
        return (a.surahNo || 999) - (b.surahNo || 999);
      }
      if (activeSort === 'shortest') {
        const vA = a.verseCount || 999;
        const vB = b.verseCount || 999;
        if (vA !== vB) return vA - vB;
        return (a.surahNo || 999) - (b.surahNo || 999);
      }
      // 'recommended'
      const pA = getItemPriority(a);
      const pB = getItemPriority(b);
      if (pA !== pB) return pA - pB;
      if (a.isBuiltIn && b.isBuiltIn && a.builtInOrder !== undefined && b.builtInOrder !== undefined) {
        return a.builtInOrder - b.builtInOrder;
      }
      return (a.surahNo || 999) - (b.surahNo || 999);
    });

    // Update meta counter
    const countEl = document.getElementById('libraryMetaCount');
    if (countEl) {
      countEl.textContent = `${filtered.length} içerik • ${hybrid.getBuiltInCount() + hybrid.getCachedCount()} çevrimdışı`;
    }

    // 6. Render Cards with DocumentFragment for smooth 126-item rendering
    const listEl = document.getElementById('libraryList');
    listEl.innerHTML = '';

    if (filtered.length === 0) {
      const emptyMsg = activeCategory === 'İndirilenler'
        ? 'Henüz sonradan indirdiğin sure yok. Herhangi bir sureyi açtığında veya indirme butonuna bastığında otomatik çevrimdışı kaydedilir.'
        : 'Seçili filtrelere uygun sure veya dua bulunamadı.';
      listEl.innerHTML = `<div class="card" style="text-align:center; color:var(--text-secondary); font-size:13.5px; line-height:1.5;">${emptyMsg}</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    filtered.forEach((item, idx) => {
      const rc = state.readCounts[item.id]?.count || 0;
      const isBuiltIn = !!item.isBuiltIn;
      const isDownloaded = hybrid.isDownloaded(item.id);
      const noteCount = Object.keys(state.notes || {}).filter((k) => k.startsWith(item.id + ':')).length;

      const badgeNum = item.surahNo ? `${item.surahNo}` : 'Dua';
      const metaParts = [];
      if (item.isSurah) {
        metaParts.push(`${item.verseCount} Ayet`);
        if (item.juz) metaParts.push(`${item.juz}. Cüz`);
        if (item.revelation) metaParts.push(item.revelation);
      } else {
        metaParts.push(item.category);
        metaParts.push(`${item.verseCount} Bölüm`);
      }
      if (noteCount > 0) metaParts.push(`${noteCount} not`);

      let statusHtml = '';
      if (isBuiltIn) {
        statusHtml = `<span class="badge badge-emerald" style="font-size:10.5px;">Dahili</span>`;
      } else if (isDownloaded) {
        statusHtml = `<span class="badge badge-emerald" style="font-size:10.5px;">İndirildi ✓</span>`;
      } else {
        statusHtml = `
          <div class="surah-status-row">
            <span class="badge badge-gold" style="font-size:10.5px;">Çevrimiçi</span>
            <button type="button" class="quick-dl-btn" data-dl-id="${item.id}" title="Çevrimdışı İndir" aria-label="${item.title} İndir">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
            </button>
          </div>
        `;
      }

      const tagsHtml = (item.tags || []).slice(0, 2).map((t) => `<span class="tag-chip-xs">${t}</span>`).join('');

      const card = document.createElement('div');
      card.className = 'card card-clickable surah-card';
      card.innerHTML = `
        <div class="surah-card-left">
          <div class="surah-num-badge">${badgeNum}</div>
          <div style="min-width:0;">
            <div class="surah-title">
              ${H.core.utils.escapeHtml(item.title)}
              ${item.arTitle ? `<span class="surah-ar-inline">${item.arTitle}</span>` : ''}
            </div>
            <div class="surah-meta">${metaParts.join(' • ')}</div>
            ${tagsHtml ? `<div class="surah-tags-mini">${tagsHtml}</div>` : ''}
          </div>
        </div>
        <div class="surah-card-right">
          ${rc > 0 ? `<span class="read-count-pill">${rc} kez</span>` : ''}
          ${statusHtml}
        </div>
      `;

      const dlBtn = card.querySelector('[data-dl-id]');
      if (dlBtn) {
        dlBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          dlBtn.classList.add('loading');
          H.core.utils.showToast(`${item.title} indiriliyor...`);
          try {
            await hybrid.ensureLoaded(item.id);
            H.core.utils.showToast(`${item.title} çevrimdışı kaydedildi`);
            renderLibrary();
            if (H.ui.updateHeader) H.ui.updateHeader();
          } catch (err) {
            dlBtn.classList.remove('loading');
            H.core.utils.showToast('İndirilemedi — internet bağlantını kontrol et');
          }
        });
      }

      card.addEventListener('click', () => H.features.reader.open(item.id));
      frag.appendChild(card);
    });

    listEl.appendChild(frag);
  }

  function bindEvents() {
    document.getElementById('librarySearch').addEventListener('input', renderLibrary);
    document.getElementById('librarySortSelect').addEventListener('change', (e) => {
      activeSort = e.target.value || 'recommended';
      renderLibrary();
    });
  }

  H.features.library = {
    render: renderLibrary,
    setFilters,
    bindEvents
  };
})(window.Huzur);
