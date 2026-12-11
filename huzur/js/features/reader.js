/* ==========================================================================
   READING FOCUS MODE, HYBRID ASYNC LOADER, VERSE JUMP, AUDIO SYNC, EZBER,
   PERSONAL NOTES & SHARE CARD GENERATOR
   ========================================================================== */
(function (H) {
  'use strict';

  let activeContent = null;
  let activeLoadToken = 0;
  let readerStartTime = 0;

  // Audio & Follow State
  const verseAudio = new Audio();
  verseAudio.preload = 'auto';
  let isPlaying = false;
  let playIndex = 0;
  let currentRepeatDone = 0;
  let fallbackTimer = null;
  let usingFallbackTimer = false;

  const SPEEDS = [0.75, 1.0, 1.25];
  let speedIdx = 1;
  const REPEATS = [1, 3, 5, 0];
  let repeatIdx = 0;

  // Ezber Mode State
  let ezberMode = false;
  let ezberRevealedSet = new Set();

  // Personal Note Modal Context
  let editingNoteKey = null;

  // Share Card Context
  let shareCardCtx = { content: null, verse: null, theme: 'night', showTr: true };

  function recordReadingSessionTime() {
    if (!readerStartTime) return false;
    const state = H.core.state.get();
    const elapsedSec = Math.floor((Date.now() - readerStartTime) / 1000);
    readerStartTime = 0;
    if (elapsedSec >= 3) {
      const clamped = Math.min(elapsedSec, 7200);
      state.totalReadSeconds = (state.totalReadSeconds || 0) + clamped;
      H.core.state.recordActivityDelta({ seconds: clamped });
      return true;
    }
    return false;
  }

  function formatReaderSub(meta) {
    if (meta.isSurah) {
      return `${meta.surahNo}. Sure • ${meta.verseCount} Ayet • ${meta.juz}. Cüz • ${meta.revelation}`;
    }
    return `${meta.category} • ${meta.verseCount} Bölüm`;
  }

  function updateContextCacheRow(meta) {
    const metaEl = document.getElementById('readerCacheMeta');
    const rmBtn = document.getElementById('readerRemoveCacheBtn');
    if (!metaEl || !rmBtn) return;

    if (meta.isBuiltIn) {
      metaEl.textContent = 'Durum: Dahili (Her zaman çevrimdışı)';
      rmBtn.style.display = 'none';
    } else if (H.core.hybrid.isDownloaded(meta.id)) {
      metaEl.textContent = 'Durum: Cihazda kayıtlı (Çevrimdışı hazır)';
      rmBtn.style.display = 'inline-flex';
    } else {
      metaEl.textContent = 'Durum: Çevrimiçi indirilecek';
      rmBtn.style.display = 'none';
    }
  }

  function updateVerseJumpBar() {
    const bar = document.getElementById('readerJumpBar');
    const sel = document.getElementById('readerJumpSelect');
    const bmBtn = document.getElementById('readerJumpBookmarkBtn');
    if (!bar || !sel || !bmBtn) return;

    if (!activeContent || !Array.isArray(activeContent.verses) || activeContent.verses.length <= 10) {
      bar.classList.remove('open');
      return;
    }

    bar.classList.add('open');
    sel.innerHTML = '';
    activeContent.verses.forEach((v) => {
      const opt = document.createElement('option');
      opt.value = String(v.no);
      opt.textContent = `${v.no}. Ayet`;
      sel.appendChild(opt);
    });

    const state = H.core.state.get();
    if (state.bookmark && state.bookmark.contentId === activeContent.id) {
      bmBtn.style.display = 'inline-flex';
      bmBtn.textContent = `Kayıtlı (${state.bookmark.verseNo}. Ayet)`;
    } else {
      bmBtn.style.display = 'none';
    }
  }

  function scrollToVerseNo(verseNo) {
    const scrollEl = document.getElementById('readerScroll');
    const target = scrollEl.querySelector(`[data-verse="${verseNo}"]`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.classList.add('highlighted');
      setTimeout(() => target.classList.remove('highlighted'), 2000);
    }
  }

  function renderLoadingState(meta) {
    const scrollEl = document.getElementById('readerScroll');
    scrollEl.innerHTML = `
      <div class="reader-state-box">
        <div class="spinner-ring"></div>
        <h3>${H.core.utils.escapeHtml(meta.title)} İndiriliyor...</h3>
        <p>Diyanet meali, Arapça metin ve Türkçe okunuş tek seferlik indiriliyor. Sonrasında internet olmadan açılacak.</p>
      </div>
    `;
  }

  function renderOfflineErrorState(meta, jumpToVerseNo) {
    const scrollEl = document.getElementById('readerScroll');
    scrollEl.innerHTML = `
      <div class="reader-state-box">
        <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="var(--accent-primary)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="1" y1="1" x2="23" y2="23"></line><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"></path><path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"></path><path d="M10.71 5.05A16 16 0 0 1 22.58 9"></path><path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"></path><path d="M8.53 16.11a6 6 0 0 1 6.95 0"></path><line x1="12" y1="20" x2="12.01" y2="20"></line></svg>
        <h3>İnternet Bağlantısı Gerekli</h3>
        <p>${H.core.utils.escapeHtml(meta.title)} henüz cihazına indirilmedi. İlk açılış için kısa bir internet bağlantısı gerekir.</p>
        <button type="button" class="btn-primary" id="retrySurahLoadBtn" style="max-width: 190px; width: 100%;">Tekrar Dene</button>
      </div>
    `;
    const btn = document.getElementById('retrySurahLoadBtn');
    if (btn) {
      btn.addEventListener('click', () => openReader(meta.id, jumpToVerseNo));
    }
  }

  async function openReader(contentId, jumpToVerseNo = null) {
    const meta = H.core.hybrid.getItemMeta(contentId);
    if (!meta) return;

    const state = H.core.state.get();
    const myToken = ++activeLoadToken;

    activeContent = meta;
    readerStartTime = Date.now();
    ezberMode = false;
    ezberRevealedSet.clear();
    stopAudioPlayback();

    document.getElementById('readerTitle').textContent = meta.title;
    document.getElementById('readerSub').textContent = formatReaderSub(meta);
    document.getElementById('contextPanelText').textContent = meta.context;
    document.getElementById('contextPanel').classList.remove('open');
    document.getElementById('typoPanel').classList.remove('open');
    document.getElementById('contextToggleBtn').classList.remove('active');
    document.getElementById('typoToggleBtn').classList.remove('active');
    document.getElementById('readerJumpBar').classList.remove('open');

    syncReaderPrefsUI();
    syncEzberUI();
    updateContextCacheRow(meta);
    H.core.utils.updateWakeLockUI();

    if (state.prefs.keepScreenAwake) {
      H.core.utils.acquireWakeLock(true);
    }

    const overlay = document.getElementById('readerOverlay');
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');

    const scrollEl = document.getElementById('readerScroll');
    scrollEl.scrollTop = 0;

    // Hybrid check: if not built-in and verses not in memory yet, load from IndexedDB or API
    if (!Array.isArray(meta.verses)) {
      if (!H.core.hybrid.isDownloaded(meta.id)) {
        renderLoadingState(meta);
      }
      try {
        const res = await H.core.hybrid.ensureLoaded(meta.id);
        if (myToken !== activeLoadToken) return;
        activeContent = res.item;
        if (!res.fromCache) {
          H.core.utils.showToast(`${activeContent.title} çevrimdışı kaydedildi`);
          if (H.ui.updateHeader) H.ui.updateHeader();
        }
      } catch (err) {
        if (myToken !== activeLoadToken) return;
        renderOfflineErrorState(meta, jumpToVerseNo);
        updatePlayerUI();
        return;
      }
    }

    updateContextCacheRow(activeContent);
    updateVerseJumpBar();
    updatePlayerUI();
    renderReaderVerses();

    if (jumpToVerseNo) {
      setTimeout(() => scrollToVerseNo(jumpToVerseNo), 220);
    } else {
      scrollEl.scrollTop = 0;
    }
  }

  function closeReader() {
    activeLoadToken += 1;
    if (recordReadingSessionTime()) {
      H.core.state.save();
    }
    stopAudioPlayback();
    ezberMode = false;
    ezberRevealedSet.clear();
    const overlay = document.getElementById('readerOverlay');
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    activeContent = null;
    H.features.home.render();
    H.features.library.render();
    H.features.stats.render();
  }

  function syncReaderPrefsUI() {
    const p = H.core.state.get().prefs;
    document.querySelectorAll('.layer-pill[data-layer]').forEach((btn) => {
      const layer = btn.dataset.layer;
      btn.classList.toggle('active', !!p.layers[layer]);
    });
    document.getElementById('arSizeSlider').value = p.arSize;
    document.getElementById('arSizeVal').textContent = p.arSize;
    document.getElementById('trSizeSlider').value = p.trSize;
    document.getElementById('trSizeVal').textContent = p.trSize;
    document.getElementById('reciterSelect').value = p.reciter;
    document.querySelectorAll('[data-lh]').forEach((btn) => {
      btn.classList.toggle('active', parseFloat(btn.dataset.lh) === p.lineHeight);
    });
  }

  function syncEzberUI() {
    const toggleBtn = document.getElementById('ezberToggleBtn');
    const banner = document.getElementById('ezberBanner');
    const scrollEl = document.getElementById('readerScroll');
    const revealAllBtn = document.getElementById('ezberRevealAllBtn');

    toggleBtn.classList.toggle('active', ezberMode);
    banner.classList.toggle('open', ezberMode);
    scrollEl.classList.toggle('ezber-active', ezberMode);

    if (activeContent && Array.isArray(activeContent.verses) && ezberMode) {
      const allOpen = ezberRevealedSet.size >= activeContent.verses.length;
      revealAllBtn.textContent = allOpen ? 'Tümünü Gizle' : 'Tümünü Aç';
    }
  }

  function openNoteModal(content, verse) {
    const state = H.core.state.get();
    editingNoteKey = `${content.id}:${verse.no}`;
    const existing = state.notes[editingNoteKey];
    document.getElementById('noteModalTitle').textContent = `${content.title} • ${verse.no}. Ayet Notu`;
    document.getElementById('noteQuotePreview').textContent = verse.meal || verse.ar;
    document.getElementById('noteTextarea').value = existing ? existing.text : '';
    document.getElementById('deleteNoteModal').style.display = existing ? 'block' : 'none';
    document.getElementById('noteModal').classList.add('open');
    setTimeout(() => document.getElementById('noteTextarea').focus(), 60);
  }

  function renderReaderVerses() {
    if (!activeContent || !Array.isArray(activeContent.verses)) return;
    const state = H.core.state.get();
    const scrollEl = document.getElementById('readerScroll');
    const p = state.prefs;
    const savedBm = state.bookmark && state.bookmark.contentId === activeContent.id ? state.bookmark.verseNo : null;

    scrollEl.innerHTML = '';
    const frag = document.createDocumentFragment();

    activeContent.verses.forEach((v, idx) => {
      const card = document.createElement('div');
      card.className = 'verse-card';
      card.dataset.verse = v.no;
      if (isPlaying && idx === playIndex) card.classList.add('highlighted');
      if (ezberRevealedSet.has(v.no)) card.classList.add('ezber-revealed');

      const isBookmarked = savedBm === v.no;
      const isThisPlaying = isPlaying && idx === playIndex;
      const noteObj = state.notes[`${activeContent.id}:${v.no}`];

      card.innerHTML = `
        <div class="verse-top">
          <span class="verse-num">${v.no}</span>
          <div class="verse-actions">
            <button type="button" class="verse-act-btn${isThisPlaying ? ' playing' : ''}" data-play-idx="${idx}" title="Bu ayetten dinle">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>
              <span>Dinle</span>
            </button>
            <button type="button" class="verse-act-btn${noteObj ? ' has-note' : ''}" data-note-idx="${idx}" title="Tefekkür notu ekle">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
              <span>Not</span>
            </button>
            <button type="button" class="verse-act-btn" data-share-idx="${idx}" title="Kart olarak paylaş">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
              <span>Kart</span>
            </button>
            <button type="button" class="verse-act-btn${isBookmarked ? ' saved' : ''}" data-bm="${v.no}" title="Kaldığın yeri işaretle">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="${isBookmarked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
              <span>${isBookmarked ? 'Kayıtlı' : 'Yer'}</span>
            </button>
          </div>
        </div>
        <div class="verse-body">
          ${p.layers.ar ? `<div class="verse-arabic" style="font-size:${p.arSize}px; line-height:${p.lineHeight};">${v.ar}</div>` : ''}
          ${p.layers.tr && v.tr ? `<div class="verse-tr" style="font-size:${p.trSize}px; line-height:1.55;">${v.tr}</div>` : ''}
          ${p.layers.meal && v.meal ? `<div class="verse-meal" style="font-size:${p.trSize}px; line-height:1.6;">${v.meal}</div>` : ''}
          <span class="ezber-hint-chip">Görmek için dokun</span>
        </div>
        ${noteObj ? `
          <div class="verse-note-box" data-edit-note="${idx}">
            <div class="verse-note-label">Tefekkür Notum</div>
            <div class="verse-note-text">${H.core.utils.escapeHtml(noteObj.text)}</div>
          </div>
        ` : ''}
      `;

      card.querySelector('[data-play-idx]').addEventListener('click', (e) => {
        e.stopPropagation();
        if (isPlaying && playIndex === idx) stopAudioPlayback();
        else startPlaybackAt(idx);
      });

      card.querySelector('[data-note-idx]').addEventListener('click', (e) => {
        e.stopPropagation();
        openNoteModal(activeContent, v);
      });

      const noteBox = card.querySelector('[data-edit-note]');
      if (noteBox) {
        noteBox.addEventListener('click', (e) => {
          e.stopPropagation();
          openNoteModal(activeContent, v);
        });
      }

      card.querySelector('[data-share-idx]').addEventListener('click', (e) => {
        e.stopPropagation();
        openShareCardModal(activeContent, v);
      });

      card.querySelector('[data-bm]').addEventListener('click', (e) => {
        e.stopPropagation();
        if (isBookmarked) {
          state.bookmark = null;
          H.core.state.save();
          updateVerseJumpBar();
          renderReaderVerses();
          H.core.utils.showToast('Kaldığın yer işareti kaldırıldı');
        } else {
          state.bookmark = { contentId: activeContent.id, verseNo: v.no };
          H.core.state.save();
          updateVerseJumpBar();
          renderReaderVerses();
          H.core.utils.showToast(`${activeContent.title} • ${v.no}. ayet işaretlendi`);
        }
      });

      card.querySelector('.verse-body').addEventListener('click', () => {
        if (!ezberMode) return;
        if (ezberRevealedSet.has(v.no)) {
          ezberRevealedSet.delete(v.no);
          card.classList.remove('ezber-revealed');
        } else {
          ezberRevealedSet.add(v.no);
          card.classList.add('ezber-revealed');
        }
        syncEzberUI();
      });

      frag.appendChild(card);
    });

    const completeBtn = document.createElement('button');
    completeBtn.className = 'complete-reading-btn';
    completeBtn.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
      <span>Okumayı Tamamla ve Sayaca Ekle</span>
    `;
    completeBtn.addEventListener('click', completeCurrentReading);
    frag.appendChild(completeBtn);

    scrollEl.appendChild(frag);
  }

  function completeCurrentReading() {
    if (!activeContent) return;
    const state = H.core.state.get();
    const id = activeContent.id;
    const nowISO = new Date().toISOString();
    if (!state.readCounts[id]) {
      state.readCounts[id] = { count: 0, lastReadISO: nowISO };
    }
    state.readCounts[id].count += 1;
    state.readCounts[id].lastReadISO = nowISO;

    state.daily.todayReads = state.daily.todayReads || {};
    state.daily.todayReads[id] = (state.daily.todayReads[id] || 0) + 1;

    if (state.bookmark && state.bookmark.contentId === id) {
      state.bookmark = null;
    }
    if (id === 'kevser') state.daily.quickDone = true;

    recordReadingSessionTime();
    H.core.state.recordActivityDelta({ reads: 1 });
    H.core.state.save();
    H.core.utils.vibrate([40, 35, 60]);
    H.core.utils.showToast(`${activeContent.title} tamamlandı ve kaydedildi`);
    closeReader();
  }

  /* ----- AUDIO SYNC ENGINE ----- */
  function getAudioUrl(audioCode) {
    if (!audioCode) return null;
    const reciter = H.core.state.get().prefs.reciter || 'Alafasy_128kbps';
    return `https://everyayah.com/data/${reciter}/${audioCode}.mp3`;
  }

  function startPlaybackAt(idx) {
    if (!activeContent || !Array.isArray(activeContent.verses)) return;
    clearTimeout(fallbackTimer);
    isPlaying = true;
    playIndex = idx;
    currentRepeatDone = 0;
    usingFallbackTimer = false;
    playCurrentVerse();
  }

  function toggleAudioPlayback() {
    if (!activeContent || !Array.isArray(activeContent.verses)) return;
    if (isPlaying) stopAudioPlayback();
    else startPlaybackAt(0);
  }

  function playCurrentVerse() {
    if (!isPlaying || !activeContent || !Array.isArray(activeContent.verses)) return;
    const verse = activeContent.verses[playIndex];
    if (!verse) {
      stopAudioPlayback();
      return;
    }

    highlightPlayingVerse();
    const url = getAudioUrl(verse.audio);

    if (!url) {
      usingFallbackTimer = true;
      updatePlayerUI('Görsel Takip');
      scheduleFallbackAdvance(verse);
      return;
    }

    usingFallbackTimer = false;
    updatePlayerUI('Yükleniyor...');
    verseAudio.pause();
    verseAudio.src = url;
    verseAudio.playbackRate = SPEEDS[speedIdx];

    const playPromise = verseAudio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise.then(() => {
        if (!isPlaying) {
          verseAudio.pause();
          return;
        }
        verseAudio.playbackRate = SPEEDS[speedIdx];
        updatePlayerUI('Dinleniyor');
      }).catch(() => {
        if (!isPlaying) return;
        usingFallbackTimer = true;
        updatePlayerUI('Çevrimdışı Takip');
        scheduleFallbackAdvance(verse);
      });
    }
  }

  function scheduleFallbackAdvance(verse) {
    clearTimeout(fallbackTimer);
    if (!isPlaying) return;
    const baseMs = Math.max(3200, Math.min(9000, (verse.ar || '').length * 65));
    const delay = Math.round(baseMs / SPEEDS[speedIdx]);
    fallbackTimer = setTimeout(() => {
      if (isPlaying) handleVerseFinished();
    }, delay);
  }

  function handleVerseFinished() {
    if (!isPlaying || !activeContent || !Array.isArray(activeContent.verses)) return;
    const targetRepeat = REPEATS[repeatIdx];
    currentRepeatDone += 1;

    if (targetRepeat === 0 || currentRepeatDone < targetRepeat) {
      playCurrentVerse();
      return;
    }

    currentRepeatDone = 0;
    playIndex += 1;
    if (playIndex >= activeContent.verses.length) {
      stopAudioPlayback();
      H.core.utils.showToast(`${activeContent.title} dinlemesi tamamlandı`);
      return;
    }
    playCurrentVerse();
  }

  verseAudio.addEventListener('ended', () => {
    if (isPlaying && !usingFallbackTimer) handleVerseFinished();
  });

  verseAudio.addEventListener('error', () => {
    if (isPlaying && !usingFallbackTimer && activeContent && Array.isArray(activeContent.verses)) {
      usingFallbackTimer = true;
      updatePlayerUI('Çevrimdışı Takip');
      const verse = activeContent.verses[playIndex];
      if (verse) scheduleFallbackAdvance(verse);
    }
  });

  function highlightPlayingVerse() {
    const scrollEl = document.getElementById('readerScroll');
    if (!scrollEl) return;
    scrollEl.querySelectorAll('.verse-card').forEach((el, idx) => {
      const isCurr = isPlaying && idx === playIndex;
      el.classList.toggle('highlighted', isCurr);
      const btn = el.querySelector('[data-play-idx]');
      if (btn) btn.classList.toggle('playing', isCurr);
      if (isCurr) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  function stopAudioPlayback() {
    isPlaying = false;
    usingFallbackTimer = false;
    currentRepeatDone = 0;
    clearTimeout(fallbackTimer);
    try {
      verseAudio.pause();
      verseAudio.currentTime = 0;
    } catch (e) {}
    updatePlayerUI();
    const scrollEl = document.getElementById('readerScroll');
    if (scrollEl) {
      scrollEl.querySelectorAll('.verse-card.highlighted').forEach((el) => el.classList.remove('highlighted'));
      scrollEl.querySelectorAll('[data-play-idx].playing').forEach((el) => el.classList.remove('playing'));
    }
  }

  function updatePlayerUI(stateLabel = null) {
    const state = H.core.state.get();
    const icon = document.getElementById('followPlayIcon');
    const status = document.getElementById('followStatus');
    const note = document.getElementById('followNote');
    const repeatBtn = document.getElementById('followRepeatBtn');
    const speedBtn = document.getElementById('followSpeedBtn');

    const reciterName = H.data.RECITERS[state.prefs.reciter] || 'Mishary Alafasy';
    const targetRepeat = REPEATS[repeatIdx];
    repeatBtn.textContent = targetRepeat === 0 ? 'Tekrar: ∞' : `Tekrar: ${targetRepeat}x`;
    repeatBtn.classList.toggle('active', targetRepeat !== 1);
    speedBtn.textContent = `${SPEEDS[speedIdx]}x`;

    const hasAudio = activeContent && Array.isArray(activeContent.verses) && activeContent.verses.some((v) => !!v.audio);

    if (isPlaying && activeContent && Array.isArray(activeContent.verses)) {
      icon.innerHTML = `<rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect>`;
      const repInfo = targetRepeat === 0
        ? ' • Döngü'
        : (targetRepeat > 1 ? ` • ${currentRepeatDone + 1}/${targetRepeat}` : '');
      status.textContent = `${stateLabel || 'Dinleniyor'}: ${playIndex + 1}/${activeContent.verses.length}. Ayet${repInfo}`;
      note.textContent = usingFallbackTimer ? 'Çevrimdışı / Görsel takip aktif' : `Hafız: ${reciterName}`;
    } else {
      icon.innerHTML = `<polygon points="6 4 20 12 6 20 6 4"></polygon>`;
      status.textContent = hasAudio ? 'Sesli Takip' : 'Görsel Takip';
      note.textContent = hasAudio ? `Hafız: ${reciterName}` : 'Ayet bazlı zamanlı takip';
    }
  }

  /* ----- SHAREABLE VERSE CARD GENERATOR ----- */
  function openShareCardModal(content, verse) {
    const state = H.core.state.get();
    shareCardCtx = {
      content,
      verse,
      theme: state.theme === 'sepia' ? 'sepia' : 'night',
      showTr: !!verse.tr
    };
    syncShareModalBtns();
    document.getElementById('shareCardModal').classList.add('open');
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(drawShareCanvas);
    } else {
      drawShareCanvas();
    }
  }

  function syncShareModalBtns() {
    document.getElementById('shareThemeNight').classList.toggle('active', shareCardCtx.theme === 'night');
    document.getElementById('shareThemeSepia').classList.toggle('active', shareCardCtx.theme === 'sepia');
    const trBtn = document.getElementById('shareToggleTr');
    trBtn.textContent = shareCardCtx.showTr ? 'Okunuş: Açık' : 'Okunuş: Kapalı';
    trBtn.classList.toggle('active', shareCardCtx.showTr);
  }

  function wrapCanvasText(ctx, text, maxWidth) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function drawShareCanvas() {
    const { content, verse, theme, showTr } = shareCardCtx;
    if (!content || !verse) return;

    const canvas = document.getElementById('shareCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const Hh = canvas.height;

    const palette = theme === 'night'
      ? {
          bgTop: '#101621',
          bgBottom: '#1C2535',
          accent: '#D4AF6A',
          accentSoft: 'rgba(212, 175, 106, 0.25)',
          main: '#F0F2F5',
          tr: '#D4AF6A',
          meal: '#B5C0D0',
          muted: '#7B8798'
        }
      : {
          bgTop: '#F7F2E8',
          bgBottom: '#EAE0CE',
          accent: '#B58938',
          accentSoft: 'rgba(181, 137, 56, 0.28)',
          main: '#2B2520',
          tr: '#9A7028',
          meal: '#574F46',
          muted: '#887D71'
        };

    const grad = ctx.createLinearGradient(0, 0, W, Hh);
    grad.addColorStop(0, palette.bgTop);
    grad.addColorStop(1, palette.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, Hh);

    const rad = ctx.createRadialGradient(W / 2, Hh * 0.42, 40, W / 2, Hh * 0.42, 560);
    rad.addColorStop(0, theme === 'night' ? 'rgba(212,175,106,0.08)' : 'rgba(181,137,56,0.09)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, W, Hh);

    ctx.strokeStyle = palette.accentSoft;
    ctx.lineWidth = 3;
    ctx.strokeRect(48, 48, W - 96, Hh - 96);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(64, 64, W - 128, Hh - 128);

    const corners = [[64, 64], [W - 64, 64], [64, Hh - 64], [W - 64, Hh - 64]];
    ctx.fillStyle = palette.accent;
    corners.forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx + 8, cy);
      ctx.lineTo(cx, cy + 8);
      ctx.lineTo(cx - 8, cy);
      ctx.closePath();
      ctx.fill();
    });

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.accent;
    ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
    const vCount = content.verses ? content.verses.length : content.verseCount || 1;
    const titleLabel = vCount > 1 ? `${content.title}  •  ${verse.no}. Ayet` : content.title;
    ctx.fillText(titleLabel, W / 2, 138);

    ctx.strokeStyle = palette.accentSoft;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 120, 182);
    ctx.lineTo(W / 2 + 120, 182);
    ctx.stroke();

    const effectiveTr = showTr && !!verse.tr;
    const totalChars = (verse.ar || '').length + (verse.meal || '').length + (effectiveTr ? verse.tr.length : 0);
    let arFont = 64, trFont = 30, mealFont = 34;
    if (totalChars > 240) { arFont = 52; trFont = 26; mealFont = 29; }
    if (totalChars > 480) { arFont = 42; trFont = 22; mealFont = 25; }
    if (totalChars > 850) { arFont = 34; trFont = 19; mealFont = 21; }

    const maxTextW = W - 210;

    ctx.font = `400 ${arFont}px "Amiri", "Geeza Pro", serif`;
    ctx.direction = 'rtl';
    const arLines = wrapCanvasText(ctx, verse.ar, maxTextW);
    const arLineH = Math.round(arFont * 1.75);

    ctx.direction = 'ltr';
    let trLines = [];
    const trLineH = Math.round(trFont * 1.48);
    if (effectiveTr) {
      ctx.font = `500 ${trFont}px "Plus Jakarta Sans", sans-serif`;
      trLines = wrapCanvasText(ctx, verse.tr, maxTextW);
    }

    ctx.font = `400 ${mealFont}px "Plus Jakarta Sans", sans-serif`;
    const mealLines = wrapCanvasText(ctx, `“${verse.meal}”`, maxTextW);
    const mealLineH = Math.round(mealFont * 1.52);

    const gap1 = effectiveTr ? 36 : 44;
    const gap2 = effectiveTr ? 30 : 0;
    const blockH = (arLines.length * arLineH) + gap1 + (trLines.length * trLineH) + gap2 + (mealLines.length * mealLineH);

    const contentTop = 220;
    const contentBottom = Hh - 175;
    let y = Math.max(contentTop + 30, contentTop + ((contentBottom - contentTop - blockH) / 2));

    ctx.direction = 'rtl';
    ctx.fillStyle = palette.main;
    ctx.font = `400 ${arFont}px "Amiri", "Geeza Pro", serif`;
    arLines.forEach((line) => {
      ctx.fillText(line, W / 2, y + arLineH / 2);
      y += arLineH;
    });

    ctx.direction = 'ltr';
    y += gap1;

    if (effectiveTr && trLines.length) {
      ctx.fillStyle = palette.tr;
      ctx.font = `500 ${trFont}px "Plus Jakarta Sans", sans-serif`;
      trLines.forEach((line) => {
        ctx.fillText(line, W / 2, y + trLineH / 2);
        y += trLineH;
      });
      y += gap2;
    }

    ctx.fillStyle = palette.meal;
    ctx.font = `400 ${mealFont}px "Plus Jakarta Sans", sans-serif`;
    mealLines.forEach((line) => {
      ctx.fillText(line, W / 2, y + mealLineH / 2);
      y += mealLineH;
    });

    ctx.strokeStyle = palette.accentSoft;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 70, Hh - 140);
    ctx.lineTo(W / 2 + 70, Hh - 140);
    ctx.stroke();

    ctx.fillStyle = palette.muted;
    ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Huzur  —  Dua & Sure', W / 2, Hh - 105);
  }

  function downloadShareCard() {
    const canvas = document.getElementById('shareCanvas');
    const { content, verse } = shareCardCtx;
    const filename = `huzur-${content ? content.id : 'kart'}-${verse ? verse.no : '1'}.png`;
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
    H.core.utils.showToast('Görsel kart indirildi');
  }

  async function nativeShareCard() {
    const canvas = document.getElementById('shareCanvas');
    const { content, verse } = shareCardCtx;
    const textBody = `${content.title} (${verse.no})

${verse.ar}

${verse.meal}
— Huzur Dua & Sure`;

    try {
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      const file = new File([blob], `huzur-${content.id}-${verse.no}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: content.title, text: textBody, files: [file] });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: content.title, text: textBody });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      try { await navigator.clipboard.writeText(textBody); } catch (e) {}
    }
    downloadShareCard();
    H.core.utils.showToast('Kart indirildi ve metin kopyalandı');
  }

  function bindEvents() {
    document.getElementById('readerBackBtn').addEventListener('click', closeReader);

    document.getElementById('readerJumpSelect').addEventListener('change', (e) => {
      const vNo = parseInt(e.target.value, 10);
      if (vNo) scrollToVerseNo(vNo);
    });

    document.getElementById('readerJumpBookmarkBtn').addEventListener('click', () => {
      const state = H.core.state.get();
      if (state.bookmark && activeContent && state.bookmark.contentId === activeContent.id) {
        scrollToVerseNo(state.bookmark.verseNo);
      }
    });

    document.getElementById('readerRemoveCacheBtn').addEventListener('click', async () => {
      if (!activeContent || activeContent.isBuiltIn) return;
      const title = activeContent.title;
      await H.core.hybrid.removeCachedSurah(activeContent.id);
      H.core.utils.showToast(`${title} çevrimdışı önbellekten kaldırıldı`);
      closeReader();
    });

    document.getElementById('contextToggleBtn').addEventListener('click', () => {
      const panel = document.getElementById('contextPanel');
      const typo = document.getElementById('typoPanel');
      typo.classList.remove('open');
      document.getElementById('typoToggleBtn').classList.remove('active');
      const isOpen = panel.classList.toggle('open');
      document.getElementById('contextToggleBtn').classList.toggle('active', isOpen);
    });

    document.getElementById('typoToggleBtn').addEventListener('click', () => {
      const panel = document.getElementById('typoPanel');
      const ctx = document.getElementById('contextPanel');
      ctx.classList.remove('open');
      document.getElementById('contextToggleBtn').classList.remove('active');
      const isOpen = panel.classList.toggle('open');
      document.getElementById('typoToggleBtn').classList.toggle('active', isOpen);
    });

    document.querySelectorAll('.layer-pill[data-layer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const state = H.core.state.get();
        const layer = btn.dataset.layer;
        const layers = state.prefs.layers;
        const activeCount = Object.values(layers).filter(Boolean).length;
        if (layers[layer] && activeCount <= 1) {
          H.core.utils.showToast('En az bir metin katmanı açık olmalıdır');
          return;
        }
        layers[layer] = !layers[layer];
        H.core.state.save();
        syncReaderPrefsUI();
        renderReaderVerses();
      });
    });

    document.getElementById('ezberToggleBtn').addEventListener('click', () => {
      ezberMode = !ezberMode;
      ezberRevealedSet.clear();
      syncEzberUI();
      renderReaderVerses();
      H.core.utils.showToast(ezberMode ? 'Ezber Modu açıldı — dokunarak kontrol et' : 'Ezber Modu kapatıldı');
    });

    document.getElementById('ezberRevealAllBtn').addEventListener('click', () => {
      if (!activeContent || !Array.isArray(activeContent.verses)) return;
      const allOpen = ezberRevealedSet.size >= activeContent.verses.length;
      if (allOpen) ezberRevealedSet.clear();
      else activeContent.verses.forEach((v) => ezberRevealedSet.add(v.no));
      syncEzberUI();
      renderReaderVerses();
    });

    document.getElementById('arSizeSlider').addEventListener('input', (e) => {
      const state = H.core.state.get();
      state.prefs.arSize = parseInt(e.target.value, 10);
      document.getElementById('arSizeVal').textContent = state.prefs.arSize;
      H.core.state.save();
      renderReaderVerses();
    });

    document.getElementById('trSizeSlider').addEventListener('input', (e) => {
      const state = H.core.state.get();
      state.prefs.trSize = parseInt(e.target.value, 10);
      document.getElementById('trSizeVal').textContent = state.prefs.trSize;
      H.core.state.save();
      renderReaderVerses();
    });

    document.querySelectorAll('[data-lh]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const state = H.core.state.get();
        state.prefs.lineHeight = parseFloat(btn.dataset.lh);
        H.core.state.save();
        syncReaderPrefsUI();
        renderReaderVerses();
      });
    });

    document.getElementById('reciterSelect').addEventListener('change', (e) => {
      const state = H.core.state.get();
      state.prefs.reciter = e.target.value;
      H.core.state.save();
      updatePlayerUI();
      H.core.utils.showToast(`Hafız: ${H.data.RECITERS[state.prefs.reciter]}`);
      if (isPlaying && !usingFallbackTimer) playCurrentVerse();
    });

    document.getElementById('followPlayBtn').addEventListener('click', toggleAudioPlayback);

    document.getElementById('followRepeatBtn').addEventListener('click', () => {
      repeatIdx = (repeatIdx + 1) % REPEATS.length;
      currentRepeatDone = 0;
      updatePlayerUI(isPlaying ? (usingFallbackTimer ? 'Takip' : 'Dinleniyor') : null);
      const r = REPEATS[repeatIdx];
      H.core.utils.showToast(r === 0 ? 'Ayet tekrar: Sonsuz döngü' : `Her ayet ${r} kez tekrarlanacak`);
    });

    document.getElementById('followSpeedBtn').addEventListener('click', () => {
      speedIdx = (speedIdx + 1) % SPEEDS.length;
      verseAudio.playbackRate = SPEEDS[speedIdx];
      updatePlayerUI(isPlaying ? (usingFallbackTimer ? 'Takip' : 'Dinleniyor') : null);
    });

    // Note Modal events
    const noteModal = document.getElementById('noteModal');
    document.getElementById('cancelNoteModal').addEventListener('click', () => noteModal.classList.remove('open'));
    noteModal.addEventListener('click', (e) => {
      if (e.target === noteModal) noteModal.classList.remove('open');
    });

    document.getElementById('saveNoteModal').addEventListener('click', () => {
      if (!editingNoteKey) return;
      const state = H.core.state.get();
      const text = document.getElementById('noteTextarea').value.trim();
      if (!text) {
        delete state.notes[editingNoteKey];
        H.core.utils.showToast('Boş not kaldırıldı');
      } else {
        state.notes[editingNoteKey] = { text, updatedAt: new Date().toISOString() };
        H.core.utils.showToast('Tefekkür notun kaydedildi');
      }
      H.core.state.save();
      noteModal.classList.remove('open');
      renderReaderVerses();
      H.features.stats.render();
    });

    document.getElementById('deleteNoteModal').addEventListener('click', () => {
      if (!editingNoteKey) return;
      const state = H.core.state.get();
      delete state.notes[editingNoteKey];
      H.core.state.save();
      noteModal.classList.remove('open');
      renderReaderVerses();
      H.features.stats.render();
      H.core.utils.showToast('Tefekkür notu silindi');
    });

    // Share Card Modal events
    const shareModal = document.getElementById('shareCardModal');
    document.getElementById('closeShareModal').addEventListener('click', () => shareModal.classList.remove('open'));
    shareModal.addEventListener('click', (e) => {
      if (e.target === shareModal) shareModal.classList.remove('open');
    });
    document.getElementById('shareThemeNight').addEventListener('click', () => {
      shareCardCtx.theme = 'night';
      syncShareModalBtns();
      drawShareCanvas();
    });
    document.getElementById('shareThemeSepia').addEventListener('click', () => {
      shareCardCtx.theme = 'sepia';
      syncShareModalBtns();
      drawShareCanvas();
    });
    document.getElementById('shareToggleTr').addEventListener('click', () => {
      shareCardCtx.showTr = !shareCardCtx.showTr;
      syncShareModalBtns();
      drawShareCanvas();
    });
    document.getElementById('downloadShareBtn').addEventListener('click', downloadShareCard);
    document.getElementById('nativeShareBtn').addEventListener('click', nativeShareCard);
  }

  H.features.reader = {
    open: openReader,
    close: closeReader,
    bindEvents
  };
})(window.Huzur);
