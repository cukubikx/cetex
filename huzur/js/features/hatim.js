/* ==========================================================================
   HATİM & 30 CÜZ TAKİP MODÜLÜ (604 SAYFA + 30 CÜZ KONTROL LİSTESİ)
   ========================================================================== */
(function (H) {
  'use strict';

  function getCompletedJuzCount(hatim) {
    return Object.values(hatim.completedJuz || {}).filter(Boolean).length;
  }

  function findJuzForPage(page) {
    const p = Math.max(1, Math.min(H.data.TOTAL_MUSHAF_PAGES, page || 1));
    return (
      H.data.JUZ_CATALOG.find((j) => p >= j.startPage && p <= j.endPage) ||
      H.data.JUZ_CATALOG[0]
    );
  }

  function getSuggestedDailyPages(hatim) {
    const remainingPages = Math.max(0, H.data.TOTAL_MUSHAF_PAGES - (hatim.currentPage || 0));
    if (remainingPages === 0) return 0;

    if (hatim.targetDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const target = new Date(hatim.targetDate + 'T00:00:00');
      const diffDays = Math.ceil((target.getTime() - today.getTime()) / 86400000);
      if (diffDays >= 1) {
        return Math.max(1, Math.ceil(remainingPages / diffDays));
      }
    }
    return Math.max(1, parseInt(hatim.dailyPageGoal, 10) || 20);
  }

  function getEstimatedDaysLeft(hatim) {
    const remainingPages = Math.max(0, H.data.TOTAL_MUSHAF_PAGES - (hatim.currentPage || 0));
    if (remainingPages === 0) return 0;
    const perDay = getSuggestedDailyPages(hatim);
    return Math.ceil(remainingPages / Math.max(1, perDay));
  }

  function syncJuzCompletionFromPage(hatim, prevPage, nextPage) {
    hatim.completedJuz = hatim.completedJuz || {};
    if (nextPage > prevPage) {
      H.data.JUZ_CATALOG.forEach((j) => {
        if (nextPage >= j.endPage) {
          hatim.completedJuz[j.juz] = true;
        }
      });
    }
  }

  function advanceHatimPages(deltaPages, showFeedback = true) {
    const state = H.core.state.get();
    const hatim = state.hatim;
    const prevPage = hatim.currentPage || 0;
    const nextPage = Math.max(0, Math.min(H.data.TOTAL_MUSHAF_PAGES, prevPage + deltaPages));
    const actualDelta = nextPage - prevPage;

    hatim.currentPage = nextPage;
    syncJuzCompletionFromPage(hatim, prevPage, nextPage);

    const activeJuzObj = findJuzForPage(Math.max(1, nextPage));
    hatim.selectedJuz = activeJuzObj.juz;

    if (actualDelta > 0) {
      state.daily.todayHatimPages = (state.daily.todayHatimPages || 0) + actualDelta;
      H.core.state.recordActivityDelta({ hatimPages: actualDelta });
    }

    H.core.state.save();
    H.core.utils.vibrate(20);
    renderHomeCard();
    renderHatimOverlay();
    if (H.features.stats) H.features.stats.render();

    if (showFeedback) {
      if (nextPage >= H.data.TOTAL_MUSHAF_PAGES) {
        H.core.utils.showToast('Maşallah! 604. sayfaya ulaştın — Hatmi tamamlayabilirsin.');
      } else if (actualDelta > 0) {
        H.core.utils.showToast(`+${actualDelta} sayfa kaydedildi (${nextPage}/604 • ${activeJuzObj.juz}. Cüz)`);
      }
    }
  }

  function setExactHatimPage(targetPage) {
    const state = H.core.state.get();
    const hatim = state.hatim;
    const clamped = Math.max(0, Math.min(H.data.TOTAL_MUSHAF_PAGES, parseInt(targetPage, 10) || 0));
    const prevPage = hatim.currentPage || 0;
    const delta = clamped - prevPage;

    hatim.currentPage = clamped;
    syncJuzCompletionFromPage(hatim, prevPage, clamped);
    const activeJuzObj = findJuzForPage(Math.max(1, clamped));
    hatim.selectedJuz = activeJuzObj.juz;

    if (delta > 0) {
      state.daily.todayHatimPages = (state.daily.todayHatimPages || 0) + delta;
      H.core.state.recordActivityDelta({ hatimPages: delta });
    }

    H.core.state.save();
    renderHomeCard();
    renderHatimOverlay();
    if (H.features.stats) H.features.stats.render();
    H.core.utils.showToast(`Hatim konumu: ${clamped}. sayfa (${activeJuzObj.juz}. Cüz)`);
  }

  function toggleJuzCompleted(juzNum) {
    const state = H.core.state.get();
    const hatim = state.hatim;
    const juzObj = H.data.JUZ_CATALOG.find((j) => j.juz === juzNum);
    if (!juzObj) return;

    hatim.completedJuz = hatim.completedJuz || {};
    const nextVal = !hatim.completedJuz[juzNum];
    if (nextVal) {
      hatim.completedJuz[juzNum] = true;
      // If sequential from currentPage, advance currentPage smoothly
      if ((hatim.currentPage || 0) < juzObj.endPage && (hatim.currentPage || 0) >= juzObj.startPage - 1) {
        const diff = juzObj.endPage - (hatim.currentPage || 0);
        hatim.currentPage = juzObj.endPage;
        state.daily.todayHatimPages = (state.daily.todayHatimPages || 0) + diff;
        H.core.state.recordActivityDelta({ hatimPages: diff });
      }
      H.core.utils.vibrate(25);
      H.core.utils.showToast(`${juzNum}. Cüz (${juzObj.name}) tamamlandı`);
    } else {
      delete hatim.completedJuz[juzNum];
      H.core.utils.showToast(`${juzNum}. Cüz işareti kaldırıldı`);
    }

    H.core.state.save();
    renderHomeCard();
    renderHatimOverlay();
    if (H.features.stats) H.features.stats.render();
  }

  function completeFullHatim() {
    const state = H.core.state.get();
    const hatim = state.hatim;
    hatim.completedHatims = (hatim.completedHatims || 0) + 1;
    hatim.history = hatim.history || [];
    hatim.history.unshift({
      hatimNo: hatim.completedHatims,
      completedAt: new Date().toISOString()
    });
    hatim.currentPage = 0;
    hatim.completedJuz = {};
    hatim.selectedJuz = 1;

    H.core.state.save();
    H.core.utils.vibrate([60, 40, 80]);
    H.core.utils.playGentleChime();
    renderHomeCard();
    renderHatimOverlay();
    if (H.features.stats) H.features.stats.render();
    H.core.utils.showToast(`${hatim.completedHatims}. Hatim kaydedildi! Yeni hatim başlatıldı.`);
  }

  function renderHomeCard() {
    const state = H.core.state.get();
    const hatim = state.hatim;
    const mainEl = document.getElementById('homeHatimMain');
    const subEl = document.getElementById('homeHatimSub');
    const badgeEl = document.getElementById('homeHatimBadge');
    if (!mainEl || !subEl || !badgeEl) return;

    const page = hatim.currentPage || 0;
    const juzCount = getCompletedJuzCount(hatim);
    const activeJuz = findJuzForPage(Math.max(1, page));
    const goal = getSuggestedDailyPages(hatim);
    const todayPages = state.daily.todayHatimPages || 0;

    mainEl.textContent = `${page} / 604`;
    badgeEl.textContent = `${juzCount}/30 Cüz`;
    subEl.textContent = `${activeJuz.juz}. Cüz • Bugün ${todayPages}/${goal} syf`;
  }

  function renderHatimOverlay() {
    const state = H.core.state.get();
    const hatim = state.hatim;
    const page = hatim.currentPage || 0;
    const pct = Math.min(100, Math.round((page / H.data.TOTAL_MUSHAF_PAGES) * 100));
    const doneJuzCount = getCompletedJuzCount(hatim);
    const suggestedDaily = getSuggestedDailyPages(hatim);
    const estDays = getEstimatedDaysLeft(hatim);
    const todayPages = state.daily.todayHatimPages || 0;

    document.getElementById('hatimBigPage').innerHTML = `${page} <span>/ 604 sayfa (%${pct})</span>`;
    document.getElementById('hatimCuzRatio').textContent = `${doneJuzCount} / 30 Cüz`;
    document.getElementById('hatimProgressBar').style.width = `${pct}%`;
    document.getElementById('hatimCompletedBadge').textContent = `${hatim.completedHatims || 0} Hatim Tamamlandı`;

    document.getElementById('hatimTodayProgress').textContent = `Bugün: ${todayPages} / ${suggestedDaily} sayfa`;
    document.getElementById('hatimEtaText').textContent =
      page >= 604
        ? 'Hatim tamamlanmaya hazır!'
        : `Kalan ${604 - page} syf • ~${estDays} gün`;

    document.getElementById('hatimPageInput').value = String(page);
    document.getElementById('hatimDailyGoalInput').value = String(hatim.dailyPageGoal || 20);
    document.getElementById('hatimTargetDateInput').value = hatim.targetDate || '';

    // Show Finish Hatim card when >= 604 pages or 30/30 Juz
    const finishCard = document.getElementById('hatimFinishCard');
    if (finishCard) {
      finishCard.style.display = (page >= 604 || doneJuzCount >= 30) ? 'block' : 'none';
    }

    // Render 30-Cüz Grid
    const grid = document.getElementById('hatimJuzGrid');
    grid.innerHTML = '';
    const selectedJuzNum = hatim.selectedJuz || 1;

    H.data.JUZ_CATALOG.forEach((j) => {
      const isDone = !!hatim.completedJuz?.[j.juz];
      const isSel = j.juz === selectedJuzNum;
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `juz-cell${isDone ? ' done' : ''}${isSel ? ' selected' : ''}`;
      cell.innerHTML = `
        <span>${j.juz}</span>
        <span class="juz-cell-sub">${isDone ? '✓' : `${j.startPage}s`}</span>
      `;
      cell.addEventListener('click', () => {
        hatim.selectedJuz = j.juz;
        H.core.state.save();
        renderHatimOverlay();
      });
      grid.appendChild(cell);
    });

    // Render Selected Juz Detail Card
    const selObj = H.data.JUZ_CATALOG.find((j) => j.juz === selectedJuzNum) || H.data.JUZ_CATALOG[0];
    const selDone = !!hatim.completedJuz?.[selObj.juz];

    document.getElementById('juzDetailTitle').textContent = `${selObj.juz}. Cüz — ${selObj.name}`;
    document.getElementById('juzDetailRange').textContent =
      `Sayfa ${selObj.startPage}–${selObj.endPage} (${selObj.pageCount} syf) • ${selObj.startSurahName} ${selObj.startVerse}. ayet → ${selObj.endSurahName} ${selObj.endVerse}. ayet`;

    const toggleJuzBtn = document.getElementById('juzToggleDoneBtn');
    toggleJuzBtn.textContent = selDone ? 'Tamamlandı ✓' : 'Cüzü Tamamla';
    toggleJuzBtn.className = selDone ? 'mini-btn emerald-active' : 'mini-btn active';

    // Render Surah chips inside this Juz
    const chipsWrap = document.getElementById('juzSurahChips');
    chipsWrap.innerHTML = '';
    selObj.surahIds.forEach((sid, idx) => {
      const meta = H.core.hybrid.getItemMeta(sid);
      if (!meta) return;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `juz-surah-chip${idx === 0 ? ' start-chip' : ''}`;
      chip.textContent = idx === 0
        ? `▶ ${meta.title} (${selObj.startVerse}. ayet)`
        : meta.title;
      chip.addEventListener('click', () => {
        const jumpVerse = idx === 0 ? selObj.startVerse : null;
        H.features.reader.open(sid, jumpVerse);
      });
      chipsWrap.appendChild(chip);
    });

    // Hatim Dua content
    const dua = H.data.HATIM_DUA;
    document.getElementById('hatimDuaAr').textContent = dua.ar;
    document.getElementById('hatimDuaTr').textContent = dua.tr;
    document.getElementById('hatimDuaMeal').textContent = dua.meal;
  }

  function openOverlay() {
    renderHatimOverlay();
    const el = document.getElementById('hatimOverlay');
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
    document.getElementById('hatimScroll').scrollTop = 0;
  }

  function closeOverlay() {
    const el = document.getElementById('hatimOverlay');
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
    renderHomeCard();
  }

  function bindEvents() {
    // Home summary card + quick +1 page button
    document.getElementById('homeHatimCard').addEventListener('click', openOverlay);
    document.getElementById('homeHatimPlusBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      advanceHatimPages(1, true);
    });

    // Library quick trigger button
    const libHatimBtn = document.getElementById('openHatimFromLibBtn');
    if (libHatimBtn) {
      libHatimBtn.addEventListener('click', openOverlay);
    }

    document.getElementById('hatimBackBtn').addEventListener('click', closeOverlay);

    document.getElementById('hatimPlus1Btn').addEventListener('click', () => advanceHatimPages(1, true));
    document.getElementById('hatimPlus5Btn').addEventListener('click', () => advanceHatimPages(5, true));
    document.getElementById('hatimPlus20Btn').addEventListener('click', () => advanceHatimPages(20, true));

    document.getElementById('hatimSavePageBtn').addEventListener('click', () => {
      const val = document.getElementById('hatimPageInput').value;
      setExactHatimPage(val);
    });

    document.getElementById('juzToggleDoneBtn').addEventListener('click', () => {
      const sel = H.core.state.get().hatim.selectedJuz || 1;
      toggleJuzCompleted(sel);
    });

    document.getElementById('hatimSaveGoalBtn').addEventListener('click', () => {
      const state = H.core.state.get();
      const goal = Math.max(1, Math.min(604, parseInt(document.getElementById('hatimDailyGoalInput').value, 10) || 20));
      const targetDate = document.getElementById('hatimTargetDateInput').value || '';
      state.hatim.dailyPageGoal = goal;
      state.hatim.targetDate = targetDate;
      H.core.state.save();
      renderHomeCard();
      renderHatimOverlay();
      H.core.utils.showToast('Hatim hedefi güncellendi');
    });

    document.getElementById('hatimCompleteBtn').addEventListener('click', completeFullHatim);

    document.getElementById('hatimDuaToggleBtn').addEventListener('click', () => {
      const box = document.getElementById('hatimDuaBox');
      const isHidden = box.style.display === 'none';
      box.style.display = isHidden ? 'block' : 'none';
      document.getElementById('hatimDuaToggleBtn').textContent = isHidden ? 'Hatim Duasını Gizle' : 'Hatim Duasını Oku';
    });
  }

  H.features.hatim = {
    open: openOverlay,
    close: closeOverlay,
    renderHomeCard,
    render: renderHatimOverlay,
    bindEvents
  };
})(window.Huzur);
