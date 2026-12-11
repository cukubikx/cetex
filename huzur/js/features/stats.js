/* ==========================================================================
   TAB 5: GELİŞİM (STATS, 30-DAY HEATMAP, STREAKS & TEFEKKÜR NOTES)
   ========================================================================== */
(function (H) {
  'use strict';

  let selectedHeatmapKey = null;

  function getDayActivityScore(entry) {
    if (!entry) return 0;
    return (
      (entry.reads || 0) * 3 +
      Math.floor((entry.zikir || 0) / 11) +
      (entry.tasksDone || 0) * 2 +
      (entry.hatimPages || 0) +
      (entry.kazaDone || 0)
    );
  }

  function getHeatLevel(entry) {
    const score = getDayActivityScore(entry);
    if (score <= 0) return 0;
    if (score <= 3) return 1;
    if (score <= 8) return 2;
    return 3;
  }

  function isDayActiveForStreak(dateKey) {
    const entry = H.core.state.get().activityLog[dateKey];
    if (!entry) return false;
    return (
      (entry.reads || 0) > 0 ||
      (entry.zikir || 0) > 0 ||
      (entry.tasksDone || 0) > 0 ||
      (entry.hatimPages || 0) > 0 ||
      (entry.kazaDone || 0) > 0 ||
      (entry.seconds || 0) >= 15
    );
  }

  function computeStreaks() {
    const state = H.core.state.get();
    const activeKeys = Object.keys(state.activityLog).filter(isDayActiveForStreak).sort();
    if (activeKeys.length === 0) return { current: 0, best: 0 };

    let best = 1;
    let run = 1;
    for (let i = 1; i < activeKeys.length; i++) {
      const prev = new Date(activeKeys[i - 1] + 'T00:00:00');
      const curr = new Date(activeKeys[i] + 'T00:00:00');
      const diffDays = Math.round((curr - prev) / 86400000);
      if (diffDays === 1) {
        run += 1;
        if (run > best) best = run;
      } else if (diffDays > 1) {
        run = 1;
      }
    }

    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    if (!isDayActiveForStreak(H.core.state.formatDateKey(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
    }

    let current = 0;
    while (isDayActiveForStreak(H.core.state.formatDateKey(cursor))) {
      current += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    return { current, best: Math.max(best, current) };
  }

  function renderHeatmap() {
    const state = H.core.state.get();
    const grid = document.getElementById('heatmapGrid');
    grid.innerHTML = '';
    const todayKey = H.core.state.getTodayKey();
    const streaks = computeStreaks();

    document.getElementById('statCurrentStreak').textContent = `Seri: ${streaks.current} gün`;
    document.getElementById('statBestStreak').textContent = `En İyi: ${streaks.best}`;

    const days = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      days.push(H.core.state.formatDateKey(d));
    }

    if (!selectedHeatmapKey || !days.includes(selectedHeatmapKey)) {
      selectedHeatmapKey = todayKey;
    }

    days.forEach((dk) => {
      const entry = state.activityLog[dk];
      const lvl = getHeatLevel(entry);
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `heat-cell lvl-${lvl}${dk === todayKey ? ' is-today' : ''}${dk === selectedHeatmapKey ? ' selected' : ''}`;
      cell.title = H.core.utils.formatShortTurkishDate(dk);
      cell.addEventListener('click', () => {
        selectedHeatmapKey = dk;
        renderHeatmap();
      });
      grid.appendChild(cell);
    });

    const detailEl = document.getElementById('heatmapDayDetail');
    const selEntry = state.activityLog[selectedHeatmapKey];
    const label = selectedHeatmapKey === todayKey ? 'Bugün' : H.core.utils.formatShortTurkishDate(selectedHeatmapKey);
    if (!selEntry || getDayActivityScore(selEntry) === 0) {
      detailEl.textContent = `${label} • Kayıtlı aktivite yok`;
    } else {
      const parts = [];
      if (selEntry.reads) parts.push(`${selEntry.reads} okuma`);
      if (selEntry.zikir) parts.push(`${selEntry.zikir} zikir`);
      if (selEntry.hatimPages) parts.push(`${selEntry.hatimPages} syf hatim`);
      if (selEntry.kazaDone) parts.push(`${selEntry.kazaDone} kaza`);
      detailEl.textContent = `${label} • ${parts.length ? parts.join(', ') : 'Aktif gün'}`;
    }
  }

  function renderStatsNotes() {
    const state = H.core.state.get();
    const wrap = document.getElementById('statsNotesList');
    wrap.innerHTML = '';
    const entries = Object.entries(state.notes || {})
      .filter(([, n]) => n && n.text && n.text.trim())
      .sort((a, b) => new Date(b[1].updatedAt || 0) - new Date(a[1].updatedAt || 0));

    if (entries.length === 0) {
      wrap.innerHTML = `<div class="card" style="text-align:center; color:var(--text-secondary); font-size:13px;">Henüz tefekkür notun yok. Okuma ekranında herhangi bir ayetteki "Not" butonuna dokunarak ekleyebilirsin.</div>`;
      return;
    }

    entries.forEach(([key, noteObj]) => {
      const [contentId, verseNoStr] = key.split(':');
      const verseNo = parseInt(verseNoStr, 10) || 1;
      const item = H.core.hybrid.getItemMeta(contentId);
      if (!item) return;

      const card = document.createElement('div');
      card.className = 'card card-clickable note-history-card';
      card.innerHTML = `
        <div class="note-history-meta">
          <span class="note-history-ref">${item.title} • ${verseNo}. Ayet</span>
          <span class="note-history-date">${H.core.utils.formatRelativeTime(noteObj.updatedAt)}</span>
        </div>
        <p class="note-history-text">${H.core.utils.escapeHtml(noteObj.text)}</p>
      `;
      card.addEventListener('click', () => H.features.reader.open(contentId, verseNo));
      wrap.appendChild(card);
    });
  }


  function renderCacheCard() {
    const titleEl = document.getElementById('statsCacheTitle');
    const subEl = document.getElementById('statsCacheSub');
    const btn = document.getElementById('clearSurahCacheBtn');
    if (!titleEl || !subEl || !btn) return;
    const builtIn = H.core.hybrid.getBuiltInCount();
    const cached = H.core.hybrid.getCachedCount();
    titleEl.textContent = `${builtIn} Dahili + ${cached} İndirilen Sure`;
    subEl.textContent = cached > 0
      ? 'İndirilen sureler internet olmadan açılır. Temizlemek notlarını silmez.'
      : 'Henüz ek sure indirilmedi. Kütüphaneden dilediğini indirebilirsin.';
    btn.style.display = cached > 0 ? 'inline-flex' : 'none';
  }

  function renderStats() {
    const state = H.core.state.get();
    const totalReads = Object.values(state.readCounts).reduce((sum, r) => sum + (r.count || 0), 0);
    const totalTasks = (state.customTasks || []).length;
    const doneToday = H.core.state.getCompletedDailyTasksCount();

    document.getElementById('statTotalReads').textContent = totalReads;
    document.getElementById('statTotalZikir').textContent = state.totalZikir;
    document.getElementById('statTodayTasks').textContent = `${doneToday} / ${totalTasks}`;
    document.getElementById('statActiveDays').textContent = state.activeDays.length;
    document.getElementById('statTotalReadTime').textContent = H.core.utils.formatDuration(state.totalReadSeconds);

    const hatim = state.hatim || {};
    document.getElementById('statHatimSummary').textContent = `${hatim.currentPage || 0} / 604`;
    document.getElementById('statHatimLabel').textContent = `Hatim Sayfası (${hatim.completedHatims || 0} Hatim)`;

    const kazaDone = H.features.kaza ? H.features.kaza.getTotalCompletedPrayers(state.kaza) : 0;
    const fastDone = state.kaza?.completedTotal?.oruc || 0;
    document.getElementById('statKazaDone').textContent = kazaDone.toLocaleString('tr-TR');
    document.getElementById('statKazaLabel').textContent = `Kılınan Kaza (${fastDone} Oruç)`;

    renderHeatmap();
    renderStatsNotes();
    renderCacheCard();

    const listEl = document.getElementById('statsLogList');
    listEl.innerHTML = '';

    const entries = Object.entries(state.readCounts)
      .filter(([, v]) => v.count > 0)
      .sort((a, b) => b[1].count - a[1].count || new Date(b[1].lastReadISO) - new Date(a[1].lastReadISO));

    if (entries.length === 0) {
      listEl.innerHTML = `<div class="card" style="text-align:center; color:var(--text-secondary); font-size:13.5px;">Henüz tamamlanmış okuma kaydın yok. Kütüphaneden bir sure okuyarak başlayabilirsin.</div>`;
      return;
    }

    entries.forEach(([id, info]) => {
      const item = H.core.hybrid.getItemMeta(id);
      if (!item) return;
      const row = document.createElement('div');
      row.className = 'log-item';
      row.innerHTML = `
        <div>
          <div class="log-title">${item.title}</div>
          <div class="log-sub">Son okuma: ${H.core.utils.formatRelativeTime(info.lastReadISO)}</div>
        </div>
        <span class="read-count-pill">${info.count} kez</span>
      `;
      listEl.appendChild(row);
    });
  }

  function bindEvents() {
    const clearCacheBtn = document.getElementById('clearSurahCacheBtn');
    if (clearCacheBtn) {
      clearCacheBtn.addEventListener('click', async () => {
        await H.core.hybrid.clearAllCache();
        renderCacheCard();
        H.features.library.render();
        if (H.ui.updateHeader) H.ui.updateHeader();
        H.core.utils.showToast('İndirilen sure önbelleği temizlendi');
      });
    }

    const resetModal = document.getElementById('resetConfirmModal');
    document.getElementById('resetAllBtn').addEventListener('click', () => resetModal.classList.add('open'));
    document.getElementById('cancelResetModal').addEventListener('click', () => resetModal.classList.remove('open'));
    resetModal.addEventListener('click', (e) => {
      if (e.target === resetModal) resetModal.classList.remove('open');
    });

    document.getElementById('confirmResetModal').addEventListener('click', () => {
      H.core.utils.releaseWakeLock();
      H.core.state.reset();
      resetModal.classList.remove('open');
      H.core.utils.applyTheme();
      H.core.utils.updateWakeLockUI();
      H.features.prayerQibla.populateCityDropdown();
      H.features.home.render();
      H.features.prayerQibla.render();
      H.features.library.render();
      H.features.counter.render();
      H.features.reminders.updateSummaryUI();
      renderStats();
      H.core.utils.showToast('Tüm veriler sıfırlandı');
    });
  }

  H.features.stats = {
    render: renderStats,
    bindEvents
  };
})(window.Huzur);
