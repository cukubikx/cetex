/* ==========================================================================
   TAB 2: NAMAZ VAKİTLERİ & KIBLE PUSULASI
   ========================================================================== */
(function (H) {
  'use strict';

  let countdownInterval = null;
  let compassActive = false;
  let deviceHeading = 0;
  let wasAligned = false;
  let orientationHandler = null;

  function populateCityDropdown() {
    const sel = document.getElementById('prayerCitySelect');
    if (!sel) return;
    const state = H.core.state.get();
    sel.innerHTML = '';

    if (state.prayer.useGps) {
      const gpsOpt = document.createElement('option');
      gpsOpt.value = '__gps__';
      gpsOpt.textContent = `📍 ${state.prayer.cityName} (GPS)`;
      sel.appendChild(gpsOpt);
    }

    H.data.CITIES.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.country === 'Türkiye' ? c.name : `${c.name} (${c.country})`;
      sel.appendChild(opt);
    });

    sel.value = state.prayer.useGps ? '__gps__' : (state.prayer.cityId || 'istanbul');
  }

  function updateQiblaVisuals() {
    const state = H.core.state.get();
    const lat = state.prayer.lat;
    const lng = state.prayer.lng;
    const qiblaDeg = H.core.prayer.calculateQiblaAngle(lat, lng);
    const distKm = H.core.prayer.calculateDistanceToKaabaKm(lat, lng);
    const dirLabel = H.core.prayer.getCardinalLabelTR(qiblaDeg);

    document.getElementById('qiblaDistanceText').textContent = `Kâbe'ye uzaklık: ${distKm.toLocaleString('tr-TR')} km`;
    document.getElementById('qiblaAngleBadge').textContent = `${qiblaDeg.toFixed(1)}° ${dirLabel}`;
    document.getElementById('compassCenterDeg').textContent = `${Math.round(qiblaDeg)}°`;
    document.getElementById('compassCenterDir').textContent = dirLabel;

    // Position the Qibla needle inside the compass rose at the exact Qibla azimuth
    const needleGroup = document.getElementById('qiblaNeedleGroup');
    if (needleGroup) {
      needleGroup.setAttribute('transform', `rotate(${qiblaDeg.toFixed(1)} 110 110)`);
    }

    // Rotate the entire dial counter-clockwise by deviceHeading so top pointer shows where phone faces
    const dialSvg = document.getElementById('compassDialSvg');
    if (dialSvg) {
      dialSvg.style.transform = `rotate(${(-deviceHeading).toFixed(1)}deg)`;
    }

    document.getElementById('qiblaHeadingVal').textContent = `${Math.round(deviceHeading)}°`;
    const slider = document.getElementById('qiblaManualSlider');
    if (slider && !compassActive) {
      slider.value = String(Math.round(deviceHeading));
    }

    // Shortest angular difference between phone heading and Qibla angle
    let diff = ((qiblaDeg - deviceHeading + 540) % 360) - 180;
    const absDiff = Math.abs(diff);
    const aligned = absDiff <= 5;

    const stage = document.getElementById('compassStage');
    const pill = document.getElementById('qiblaStatusPill');
    stage.classList.toggle('aligned', aligned);
    pill.classList.toggle('aligned', aligned);

    if (aligned) {
      pill.textContent = '✓ Kıble Yönü Hizalandı';
      if (!wasAligned) {
        H.core.utils.vibrate([30, 30, 50]);
        wasAligned = true;
      }
    } else {
      wasAligned = false;
      const turnDir = diff > 0 ? 'sağa' : 'sola';
      pill.textContent = compassActive
        ? `Kıble için ${Math.round(absDiff)}° ${turnDir} dön`
        : `Kıble açısı ${qiblaDeg.toFixed(1)}° (${dirLabel}) • ${Math.round(absDiff)}° ${turnDir}`;
    }
  }

  function renderPrayerView() {
    const state = H.core.state.get();
    const data = H.core.prayer.getCachedOrOfflineTimes(new Date());
    const status = H.core.prayer.getPrayerStatus(data.timings, new Date());

    document.getElementById('prayerHeroCurrentLabel').textContent = `Şu Anki Vakit: ${status.currentLabel}`;
    document.getElementById('prayerSourceBadge').textContent = data.source || 'Çevrimdışı Hesap';
    document.getElementById('prayerHeroNextName').textContent = `${status.nextLabel} (${status.nextTimeStr})`;
    document.getElementById('prayerHeroCountdown').textContent = status.countdownStr;
    document.getElementById('prayerProgressBar').style.width = `${status.progressPct}%`;
    document.getElementById('prayerHijriOrGreg').textContent = data.hijri || H.core.utils.getFormattedDate();
    document.getElementById('prayerCoordsText').textContent = `${state.prayer.lat.toFixed(2)}°K, ${state.prayer.lng.toFixed(2)}°D`;

    const listEl = document.getElementById('prayerTimesList');
    listEl.innerHTML = '';

    status.schedule.forEach((item) => {
      const isCurrent = item.key === status.currentKey;
      const isNext = item.key === status.nextKey;
      const row = document.createElement('div');
      row.className = `prayer-row${isCurrent ? ' is-current' : ''}${isNext ? ' is-next' : ''}`;
      let tagText = '';
      if (isNext) tagText = 'Sıradaki';
      else if (isCurrent) tagText = 'Şu an';

      row.innerHTML = `
        <div class="prayer-row-left">
          <span class="prayer-dot"></span>
          <span class="prayer-row-name">${item.label}</span>
          ${tagText ? `<span class="prayer-row-tag">${tagText}</span>` : ''}
        </div>
        <div class="prayer-row-time">${item.timeStr}</div>
      `;
      listEl.appendChild(row);
    });

    updateQiblaVisuals();
    if (H.ui.currentTab === 'prayer' && H.ui.updateHeader) H.ui.updateHeader();
    if (H.features.reminders && H.features.reminders.updateSummaryUI) {
      H.features.reminders.updateSummaryUI();
    }
  }

  function tickCountdown() {
    const data = H.core.prayer.getCachedOrOfflineTimes(new Date());
    const status = H.core.prayer.getPrayerStatus(data.timings, new Date());

    // Update Home compact widget
    if (H.features.home && H.features.home.renderPrayerWidget) {
      H.features.home.renderPrayerWidget();
    }

    // Update Prayer tab live fields if visible
    const heroCountdown = document.getElementById('prayerHeroCountdown');
    if (heroCountdown) {
      heroCountdown.textContent = status.countdownStr;
      document.getElementById('prayerHeroCurrentLabel').textContent = `Şu Anki Vakit: ${status.currentLabel}`;
      document.getElementById('prayerHeroNextName').textContent = `${status.nextLabel} (${status.nextTimeStr})`;
      document.getElementById('prayerProgressBar').style.width = `${status.progressPct}%`;
    }
  }

  function startTicker() {
    if (countdownInterval) clearInterval(countdownInterval);
    countdownInterval = setInterval(tickCountdown, 1000);
  }

  async function refreshOnlineTimes(showFeedback = false) {
    const badge = document.getElementById('prayerSourceBadge');
    if (badge) badge.textContent = 'Güncelleniyor...';
    const result = await H.core.prayer.syncTimesForCurrentLocation(showFeedback);
    renderPrayerView();
    if (H.features.home) H.features.home.renderPrayerWidget();
    if (showFeedback) {
      H.core.utils.showToast(
        result.source === 'Diyanet API'
          ? 'Diyanet namaz vakitleri güncellendi'
          : 'Çevrimdışı astronomik vakitler hesaplandı'
      );
    }
  }

  function requestGpsLocation() {
    if (!('geolocation' in navigator)) {
      H.core.utils.showToast('Tarayıcın konum (GPS) desteklemiyor');
      return;
    }
    H.core.utils.showToast('Konum alınıyor...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const nearest = H.core.prayer.findNearestCity(lat, lng);
        const state = H.core.state.get();

        state.prayer.lat = lat;
        state.prayer.lng = lng;
        state.prayer.useGps = true;
        state.prayer.cityId = nearest.city.id;
        state.prayer.cityName = nearest.degDist < 1.2 ? nearest.city.name : 'GPS Konumum';
        state.prayer.cache = null;
        H.core.state.save();

        populateCityDropdown();
        renderPrayerView();
        await refreshOnlineTimes(true);
      },
      () => {
        H.core.utils.showToast('Konum izni alınamadı, listeden şehir seçebilirsin');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  /* ----- LIVE QIBLA COMPASS SENSOR ----- */
  function stopCompassSensor() {
    if (orientationHandler) {
      window.removeEventListener('deviceorientationabsolute', orientationHandler, true);
      window.removeEventListener('deviceorientation', orientationHandler, true);
      orientationHandler = null;
    }
    compassActive = false;
    const btn = document.getElementById('qiblaSensorBtn');
    if (btn) btn.textContent = 'Canlı Pusulayı Başlat';
    updateQiblaVisuals();
    if (H.ui.currentTab === 'prayer' && H.ui.updateHeader) H.ui.updateHeader();
  }

  async function toggleCompassSensor() {
    if (compassActive) {
      stopCompassSensor();
      H.core.utils.showToast('Canlı pusula durduruldu');
      return;
    }

    if (typeof window.DeviceOrientationEvent === 'undefined') {
      H.core.utils.showToast('Bu cihazda pusula sensörü yok — Yön Testi kaydırıcısını kullanabilirsin');
      return;
    }

    // iOS 13+ permission request
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') {
          H.core.utils.showToast('Pusula sensörü izni verilmedi');
          return;
        }
      } catch (e) {
        H.core.utils.showToast('Pusula izni için HTTPS bağlantısı gerekir');
        return;
      }
    }

    let gotReading = false;
    orientationHandler = (event) => {
      let heading = null;
      if (typeof event.webkitCompassHeading === 'number' && !isNaN(event.webkitCompassHeading)) {
        heading = event.webkitCompassHeading;
      } else if (typeof event.alpha === 'number' && !isNaN(event.alpha)) {
        heading = (360 - event.alpha) % 360;
      }
      if (heading !== null) {
        gotReading = true;
        deviceHeading = (heading + 360) % 360;
        updateQiblaVisuals();
    if (H.ui.currentTab === 'prayer' && H.ui.updateHeader) H.ui.updateHeader();
      }
    };

    window.addEventListener('deviceorientationabsolute', orientationHandler, true);
    window.addEventListener('deviceorientation', orientationHandler, true);
    compassActive = true;
    document.getElementById('qiblaSensorBtn').textContent = 'Canlı Pusulayı Durdur';
    H.core.utils.showToast('Canlı pusula aktif — telefonu yere paralel tut');

    setTimeout(() => {
      if (compassActive && !gotReading) {
        H.core.utils.showToast('Sensör verisi algılanmadı (Masaüstünde Yön Testi kullanabilirsin)');
      }
    }, 2400);
  }

  function bindEvents() {
    populateCityDropdown();

    document.getElementById('prayerCitySelect').addEventListener('change', async (e) => {
      const val = e.target.value;
      if (val === '__gps__') return;
      const city = H.data.CITIES.find((c) => c.id === val);
      if (!city) return;
      const state = H.core.state.get();
      state.prayer.cityId = city.id;
      state.prayer.cityName = city.name;
      state.prayer.lat = city.lat;
      state.prayer.lng = city.lng;
      state.prayer.useGps = false;
      state.prayer.cache = null;
      H.core.state.save();
      populateCityDropdown();
      renderPrayerView();
      await refreshOnlineTimes(false);
    });

    document.getElementById('prayerGpsBtn').addEventListener('click', requestGpsLocation);
    document.getElementById('prayerSyncBtn').addEventListener('click', () => refreshOnlineTimes(true));
    document.getElementById('qiblaSensorBtn').addEventListener('click', toggleCompassSensor);

    document.getElementById('qiblaManualSlider').addEventListener('input', (e) => {
      if (compassActive) stopCompassSensor();
      deviceHeading = parseFloat(e.target.value) || 0;
      updateQiblaVisuals();
    if (H.ui.currentTab === 'prayer' && H.ui.updateHeader) H.ui.updateHeader();
    });

    document.getElementById('openRemindersFromPrayerBtn').addEventListener('click', () => {
      H.features.reminders.openModal();
    });
    document.getElementById('prayerReminderSummaryCard').addEventListener('click', () => {
      H.features.reminders.openModal();
    });

    startTicker();
    refreshOnlineTimes(false);
  }

  H.features.prayerQibla = {
    render: renderPrayerView,
    populateCityDropdown,
    refreshOnlineTimes,
    stopCompassSensor,
    bindEvents
  };
})(window.Huzur);
