/* ==========================================================================
   CORE UTILITIES: WAKE LOCK, AUDIO FEEDBACK, HAPTICS, TOAST, THEME & DATES
   ========================================================================== */
(function (H) {
  'use strict';

  let wakeLockSentinel = null;
  let audioCtx = null;
  let toastTimer = null;

  function getAudioContext() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      try { audioCtx.resume(); } catch (e) {}
    }
    return audioCtx;
  }

  function playSoftClick(isMilestone = false) {
    const state = H.core.state.get();
    if (!state.prefs.soundEnabled) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isMilestone ? 520 : 340, ctx.currentTime);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (isMilestone ? 0.12 : 0.05));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (isMilestone ? 0.12 : 0.05));
    } catch (e) {}
  }

  function playGentleChime() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 soft chord
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.001, now + idx * 0.14);
        gain.gain.linearRampToValueAtTime(0.08, now + idx * 0.14 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.58);
      });
    } catch (e) {}
  }

  function vibrate(pattern) {
    if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (e) {}
    }
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ----- WAKE LOCK ----- */
  async function acquireWakeLock(silent = true) {
    const state = H.core.state.get();
    if (!state.prefs.keepScreenAwake) return;
    if (!('wakeLock' in navigator)) {
      if (!silent) showToast('Tarayıcın Ekranı Açık Tut özelliğini desteklemiyor');
      return;
    }
    if (document.visibilityState !== 'visible') return;
    try {
      if (wakeLockSentinel) return;
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', () => {
        wakeLockSentinel = null;
        updateWakeLockUI();
      });
      updateWakeLockUI();
    } catch (e) {
      wakeLockSentinel = null;
      updateWakeLockUI();
    }
  }

  async function releaseWakeLock() {
    if (wakeLockSentinel) {
      try { await wakeLockSentinel.release(); } catch (e) {}
      wakeLockSentinel = null;
    }
    updateWakeLockUI();
  }

  function toggleWakeLockPref() {
    const state = H.core.state.get();
    if (!('wakeLock' in navigator)) {
      showToast('Bu tarayıcı Ekranı Açık Tut API’sini desteklemiyor');
      return;
    }
    state.prefs.keepScreenAwake = !state.prefs.keepScreenAwake;
    H.core.state.save();
    if (state.prefs.keepScreenAwake) {
      acquireWakeLock(false);
      showToast('Ekranı Açık Tut aktif edildi');
    } else {
      releaseWakeLock();
      showToast('Ekranı Açık Tut kapatıldı');
    }
    updateWakeLockUI();
  }

  function updateWakeLockUI() {
    const state = H.core.state.get();
    const enabled = !!state.prefs.keepScreenAwake;
    const headerBtn = document.getElementById('wakeLockHeaderBtn');
    const counterBtn = document.getElementById('wakeLockCounterBtn');
    const readerBtn = document.getElementById('wakeLockReaderBtn');

    if (headerBtn) {
      headerBtn.classList.toggle('active', enabled);
      headerBtn.title = enabled ? 'Ekranı Açık Tut: Açık' : 'Ekranı Açık Tut: Kapalı';
    }
    if (counterBtn) {
      counterBtn.textContent = enabled ? 'Ekran: Açık' : 'Ekran: Normal';
      counterBtn.classList.toggle('emerald-active', enabled);
    }
    if (readerBtn) {
      readerBtn.textContent = enabled ? 'Açık' : 'Kapalı';
      readerBtn.classList.toggle('emerald-active', enabled);
    }
  }

  document.addEventListener('visibilitychange', () => {
    const state = H.core.state.get();
    if (document.visibilityState === 'visible' && state.prefs.keepScreenAwake) {
      acquireWakeLock(true);
    }
  });

  /* ----- THEME & DATE HELPERS ----- */
  function applyTheme() {
    const state = H.core.state.get();
    document.documentElement.setAttribute('data-theme', state.theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', state.theme === 'night' ? '#131922' : '#F6F1E7');
    }
    const btn = document.getElementById('themeToggleBtn');
    if (!btn) return;
    if (state.theme === 'night') {
      btn.innerHTML = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>`;
    } else {
      btn.innerHTML = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;
    }
  }

  function getTurkishGreeting() {
    const h = new Date().getHours();
    if (h >= 5 && h < 12) return 'Hayırlı Sabahlar';
    if (h >= 12 && h < 17) return 'Hayırlı Günler';
    if (h >= 17 && h < 21) return 'Hayırlı Akşamlar';
    return 'Hayırlı Geceler';
  }

  function getFormattedDate(dateObj = new Date()) {
    try {
      return new Intl.DateTimeFormat('tr-TR', {
        day: 'numeric',
        month: 'long',
        weekday: 'long'
      }).format(dateObj);
    } catch (e) {
      return H.core.state.formatDateKey(dateObj);
    }
  }

  function formatShortTurkishDate(dateKey) {
    try {
      const d = new Date(dateKey + 'T00:00:00');
      return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' }).format(d);
    } catch (e) {
      return dateKey;
    }
  }

  function formatRelativeTime(iso) {
    if (!iso) return 'Henüz okunmadı';
    const d = new Date(iso);
    const today = H.core.state.getTodayKey();
    const dKey = H.core.state.formatDateKey(d);
    const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    if (dKey === today) return `Bugün ${timeStr}`;
    return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()} ${timeStr}`;
  }

  function formatDuration(totalSec) {
    const s = Math.max(0, Math.floor(totalSec || 0));
    if (s === 0) return '0 dk';
    if (s < 60) return `${s} sn`;
    const mins = Math.floor(s / 60);
    if (mins < 60) return `${mins} dk`;
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `${hrs} sa ${remMins} dk` : `${hrs} sa`;
  }

  H.core.utils = {
    playSoftClick,
    playGentleChime,
    vibrate,
    showToast,
    escapeHtml,
    acquireWakeLock,
    releaseWakeLock,
    toggleWakeLockPref,
    updateWakeLockUI,
    applyTheme,
    getTurkishGreeting,
    getFormattedDate,
    formatShortTurkishDate,
    formatRelativeTime,
    formatDuration
  };
})(window.Huzur);
