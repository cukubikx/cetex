/* ==========================================================================
   MAIN BOOTSTRAP, TAB ROUTER & SERVICE WORKER REGISTRATION
   ========================================================================== */
(function (H) {
  'use strict';

  function updateHeader() {
    const sub = document.getElementById('headerSubtitle');
    const title = document.getElementById('headerTitle');
    const tab = H.ui.currentTab;
    const state = H.core.state.get();

    if (tab === 'home') {
      sub.textContent = H.core.utils.getFormattedDate();
      title.textContent = H.core.utils.getTurkishGreeting();
    } else if (tab === 'prayer') {
      sub.textContent = `${state.prayer.cityName} • Diyanet Uyumlu Vakitler & Kıble`;
      title.textContent = 'Vakitler & Kıble';
    } else if (tab === 'library') {
      sub.textContent = `114 Sure & 12 Dua • ${H.core.hybrid.getBuiltInCount() + H.core.hybrid.getCachedCount()} Çevrimdışı Hazır`;
      title.textContent = 'Kütüphane';
    } else if (tab === 'counter') {
      sub.textContent = 'Dokunsal Zikir & Tesbihat Zinciri';
      title.textContent = 'Akıllı Sayaç';
    } else {
      sub.textContent = 'Kişisel İlerleme & Tefekkür';
      title.textContent = 'Gelişim';
    }
  }

  function switchTab(tabName) {
    H.ui.currentTab = tabName;
    document.querySelectorAll('.tab-view').forEach((el) => el.classList.remove('active'));
    const targetView = document.getElementById(`view-${tabName}`);
    if (targetView) targetView.classList.add('active');

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    const scrollEl = document.getElementById('mainScroll');
    scrollEl.style.padding = tabName === 'counter' ? '0' : '18px 20px 28px';
    scrollEl.scrollTop = 0;

    updateHeader();
    if (tabName === 'home') H.features.home.render();
    if (tabName === 'prayer') H.features.prayerQibla.render();
    if (tabName === 'library') H.features.library.render();
    if (tabName === 'counter') H.features.counter.render();
    if (tabName === 'stats') H.features.stats.render();
  }

  H.ui.switchTab = switchTab;
  H.ui.updateHeader = updateHeader;

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function bindGlobalControls() {
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('wakeLockHeaderBtn').addEventListener('click', H.core.utils.toggleWakeLockPref);
    document.getElementById('wakeLockCounterBtn').addEventListener('click', H.core.utils.toggleWakeLockPref);
    document.getElementById('wakeLockReaderBtn').addEventListener('click', H.core.utils.toggleWakeLockPref);

    document.getElementById('themeToggleBtn').addEventListener('click', () => {
      const state = H.core.state.get();
      state.theme = state.theme === 'night' ? 'sepia' : 'night';
      H.core.state.save();
      H.core.utils.applyTheme();
      H.core.utils.showToast(state.theme === 'night' ? 'Gece Teması aktif' : 'Sıcak Kâğıt (Sepya) Teması aktif');
    });
  }

  window.addEventListener('DOMContentLoaded', async () => {
    await H.core.hybrid.init();
    H.core.utils.applyTheme();
    H.core.utils.updateWakeLockUI();
    if (H.core.state.get().prefs.keepScreenAwake) {
      H.core.utils.acquireWakeLock(true);
    }

    bindGlobalControls();
    H.features.home.bindEvents();
    H.features.prayerQibla.bindEvents();
    H.features.library.bindEvents();
    H.features.reader.bindEvents();
    H.features.counter.bindEvents();
    H.features.reminders.bindEvents();
    H.features.hatim.bindEvents();
    H.features.kaza.bindEvents();
    H.features.stats.bindEvents();

    switchTab('home');
    registerServiceWorker();
  });
})(window.Huzur);
