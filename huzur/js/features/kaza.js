/* ==========================================================================
   KAZA NAMAZI & ORUÇ ÇETELESİ MODÜLÜ
   - 5 Vakits + Vitir + Kaza Orucu
   - Akıllı Yıl / Tarih Aralığı & Özel Gün Düşümlü Borç Hesaplayıcı
   - Tek dokunuşla "−1 Kıldım" ve "1 Günlük Tam Vakit (−1 Hepsi)" + Geri Al
   ========================================================================== */
(function (H) {
  'use strict';

  const PRAYER_ITEMS = [
    { key: 'sabah', label: 'Sabah', meta: '2 rekât farz' },
    { key: 'ogle', label: 'Öğle', meta: '4 rekât farz' },
    { key: 'ikindi', label: 'İkindi', meta: '4 rekât farz' },
    { key: 'aksam', label: 'Akşam', meta: '3 rekât farz' },
    { key: 'yatsi', label: 'Yatsı', meta: '4 rekât farz' },
    { key: 'vitir', label: 'Vitir', meta: '3 rekât vacip' }
  ];

  let lastUndoAction = null; // { keys: ['sabah', ...], prevRemaining: {}, prevCompleted: {} }
  let editingKazaKey = null;

  function getActivePrayerKeys(kaza) {
    return kaza.includeVitir
      ? ['sabah', 'ogle', 'ikindi', 'aksam', 'yatsi', 'vitir']
      : ['sabah', 'ogle', 'ikindi', 'aksam', 'yatsi'];
  }

  function getTotalRemainingPrayers(kaza) {
    return getActivePrayerKeys(kaza).reduce((sum, k) => sum + (Number(kaza.remaining[k]) || 0), 0);
  }

  function getTotalCompletedPrayers(kaza) {
    return getActivePrayerKeys(kaza).reduce((sum, k) => sum + (Number(kaza.completedTotal[k]) || 0), 0);
  }

  function decrementKaza(keys, labelForToast = null) {
    const state = H.core.state.get();
    const kaza = state.kaza;
    const validKeys = keys.filter((k) => (Number(kaza.remaining[k]) || 0) > 0);
    if (validKeys.length === 0) {
      H.core.utils.showToast('Bu kalemde kalan kaza borcu görünmüyor');
      return;
    }

    // Save snapshot for single-step Undo
    const prevRemaining = {};
    const prevCompleted = {};
    validKeys.forEach((k) => {
      prevRemaining[k] = Number(kaza.remaining[k]) || 0;
      prevCompleted[k] = Number(kaza.completedTotal[k]) || 0;
    });
    lastUndoAction = { keys: validKeys, prevRemaining, prevCompleted };

    let prayerDelta = 0;
    let fastDelta = 0;
    validKeys.forEach((k) => {
      kaza.remaining[k] = Math.max(0, (Number(kaza.remaining[k]) || 0) - 1);
      kaza.completedTotal[k] = (Number(kaza.completedTotal[k]) || 0) + 1;
      if (k === 'oruc') fastDelta += 1;
      else prayerDelta += 1;
    });

    state.daily.todayKazaPrayers = (state.daily.todayKazaPrayers || 0) + prayerDelta;
    state.daily.todayKazaFasts = (state.daily.todayKazaFasts || 0) + fastDelta;
    H.core.state.recordActivityDelta({ kazaDone: prayerDelta + fastDelta });

    H.core.state.save();
    H.core.utils.vibrate(25);
    renderHomeCard();
    renderKazaOverlay();
    if (H.features.stats) H.features.stats.render();

    if (labelForToast) {
      H.core.utils.showToast(labelForToast);
    }
  }

  function incrementKaza(key) {
    const state = H.core.state.get();
    const kaza = state.kaza;
    kaza.remaining[key] = (Number(kaza.remaining[key]) || 0) + 1;
    H.core.state.save();
    renderHomeCard();
    renderKazaOverlay();
  }

  function undoLastKaza() {
    if (!lastUndoAction) return;
    const state = H.core.state.get();
    const kaza = state.kaza;

    let prayerRevert = 0;
    let fastRevert = 0;
    lastUndoAction.keys.forEach((k) => {
      kaza.remaining[k] = lastUndoAction.prevRemaining[k];
      kaza.completedTotal[k] = lastUndoAction.prevCompleted[k];
      if (k === 'oruc') fastRevert += 1;
      else prayerRevert += 1;
    });

    state.daily.todayKazaPrayers = Math.max(0, (state.daily.todayKazaPrayers || 0) - prayerRevert);
    state.daily.todayKazaFasts = Math.max(0, (state.daily.todayKazaFasts || 0) - fastRevert);
    H.core.state.recordActivityDelta({ kazaDone: -(prayerRevert + fastRevert) });

    lastUndoAction = null;
    H.core.state.save();
    renderHomeCard();
    renderKazaOverlay();
    if (H.features.stats) H.features.stats.render();
    H.core.utils.showToast('Son kaza kaydı geri alındı');
  }

  function openEditKazaModal(key) {
    const state = H.core.state.get();
    const kaza = state.kaza;
    editingKazaKey = key;
    const item = key === 'oruc'
      ? { label: 'Kaza Orucu (Gün)' }
      : PRAYER_ITEMS.find((p) => p.key === key);

    document.getElementById('kazaEditModalTitle').textContent = `${item ? item.label : key} Borcu Düzenle`;
    document.getElementById('kazaEditInput').value = String(Number(kaza.remaining[key]) || 0);
    document.getElementById('kazaEditModal').classList.add('open');
    setTimeout(() => document.getElementById('kazaEditInput').focus(), 60);
  }

  function computeCalculatorEstimate() {
    const years = Math.max(0, parseInt(document.getElementById('kazaCalcYears').value, 10) || 0);
    const months = Math.max(0, parseInt(document.getElementById('kazaCalcMonths').value, 10) || 0);
    const specialDaysPerMonth = Math.max(0, Math.min(15, parseInt(document.getElementById('kazaCalcSpecialDays').value, 10) || 0));
    const missedRamadans = Math.max(0, parseInt(document.getElementById('kazaCalcRamadans').value, 10) || 0);

    const totalMonths = years * 12 + months;
    const rawDays = Math.round(years * 365.25 + months * 30.4375);
    const deductedDays = Math.round(totalMonths * specialDaysPerMonth);
    const netPrayerDays = Math.max(0, rawDays - deductedDays);
    const fastDays = missedRamadans * 30;

    return { netPrayerDays, fastDays, deductedDays };
  }

  function updateCalculatorPreview() {
    const { netPrayerDays, fastDays, deductedDays } = computeCalculatorEstimate();
    const box = document.getElementById('kazaCalcPreview');
    if (!box) return;
    const deductNote = deductedDays > 0 ? ` (${deductedDays} özel gün düşüldü)` : '';
    box.innerHTML = `
      Hesaplanan Namaz Borcu: <strong>Her vakitten ${netPrayerDays.toLocaleString('tr-TR')} adet</strong>${deductNote}<br/>
      Hesaplanan Kaza Orucu: <strong>${fastDays.toLocaleString('tr-TR')} gün</strong>
    `;
  }

  function applyCalculatorValues(mode) {
    const state = H.core.state.get();
    const kaza = state.kaza;
    const { netPrayerDays, fastDays } = computeCalculatorEstimate();

    const keys = ['sabah', 'ogle', 'ikindi', 'aksam', 'yatsi', 'vitir'];
    keys.forEach((k) => {
      if (mode === 'replace') {
        kaza.remaining[k] = netPrayerDays;
      } else {
        kaza.remaining[k] = (Number(kaza.remaining[k]) || 0) + netPrayerDays;
      }
    });

    if (mode === 'replace') {
      kaza.remaining.oruc = fastDays;
    } else {
      kaza.remaining.oruc = (Number(kaza.remaining.oruc) || 0) + fastDays;
    }

    H.core.state.save();
    renderHomeCard();
    renderKazaOverlay();
    if (H.features.stats) H.features.stats.render();
    H.core.utils.showToast(
      mode === 'replace'
        ? 'Kaza borçları hesaplanan değerlerle güncellendi'
        : 'Hesaplanan borçlar mevcut çeteleye eklendi'
    );
  }

  function renderHomeCard() {
    const state = H.core.state.get();
    const kaza = state.kaza;
    const mainEl = document.getElementById('homeKazaMain');
    const subEl = document.getElementById('homeKazaSub');
    const badgeEl = document.getElementById('homeKazaBadge');
    if (!mainEl || !subEl || !badgeEl) return;

    const remPrayers = getTotalRemainingPrayers(kaza);
    const remFast = Number(kaza.remaining.oruc) || 0;
    const todayDone = state.daily.todayKazaPrayers || 0;

    mainEl.textContent = `${remPrayers.toLocaleString('tr-TR')} Vakit`;
    badgeEl.textContent = `${remFast} Oruç`;
    subEl.textContent = remPrayers === 0 && remFast === 0
      ? 'Kayıtlı borç yok • Hesaplamak için dokun'
      : `Bugün ${todayDone} vakit kaza kılındı`;
  }

  function renderKazaOverlay() {
    const state = H.core.state.get();
    const kaza = state.kaza;
    const remPrayers = getTotalRemainingPrayers(kaza);
    const donePrayers = getTotalCompletedPrayers(kaza);
    const remFast = Number(kaza.remaining.oruc) || 0;
    const doneFast = Number(kaza.completedTotal.oruc) || 0;
    const dailyGoal = Math.max(1, parseInt(kaza.dailyGoal, 10) || 5);

    document.getElementById('kazaRemPrayersVal').textContent = remPrayers.toLocaleString('tr-TR');
    document.getElementById('kazaDonePrayersVal').textContent = donePrayers.toLocaleString('tr-TR');
    document.getElementById('kazaRemFastVal').textContent = `${remFast} gün`;

    const totalAll = remPrayers + donePrayers;
    const pct = totalAll > 0 ? Math.round((donePrayers / totalAll) * 100) : 0;
    document.getElementById('kazaProgressBar').style.width = `${pct}%`;

    const estDays = remPrayers > 0 ? Math.ceil(remPrayers / dailyGoal) : 0;
    const estMonths = (estDays / 30).toFixed(1);
    document.getElementById('kazaEtaText').textContent =
      remPrayers === 0
        ? 'Tüm kayıtlı namaz borçları tamamlandı'
        : `Günde ${dailyGoal} vakit ile tahmini süre: ~${estDays} gün (${estMonths} ay)`;

    document.getElementById('kazaTodayBadge').textContent = `Bugün: ${state.daily.todayKazaPrayers || 0} vakit`;
    document.getElementById('kazaDailyGoalInput').value = String(dailyGoal);
    document.getElementById('kazaVitirToggle').classList.toggle('on', !!kaza.includeVitir);

    const undoBtn = document.getElementById('kazaUndoBtn');
    if (undoBtn) undoBtn.disabled = !lastUndoAction;

    // Render Prayer Rows
    const listEl = document.getElementById('kazaPrayersList');
    listEl.innerHTML = '';

    const visibleItems = kaza.includeVitir
      ? PRAYER_ITEMS
      : PRAYER_ITEMS.filter((p) => p.key !== 'vitir');

    visibleItems.forEach((item) => {
      const rem = Number(kaza.remaining[item.key]) || 0;
      const done = Number(kaza.completedTotal[item.key]) || 0;
      const row = document.createElement('div');
      row.className = `kaza-item-row${rem === 0 && done > 0 ? ' cleared' : ''}`;
      row.innerHTML = `
        <div class="kaza-item-left">
          <div class="kaza-item-name">${item.label}</div>
          <div class="kaza-item-sub">${item.meta} • Kılınan: ${done.toLocaleString('tr-TR')}</div>
        </div>
        <div class="kaza-item-controls">
          <button type="button" class="kaza-count-pill" data-edit="${item.key}" title="Sayıyı düzenle">${rem.toLocaleString('tr-TR')}</button>
          <button type="button" class="kaza-inc-btn" data-inc="${item.key}" title="+1 Borç Ekle">+</button>
          <button type="button" class="kaza-dec-btn" data-dec="${item.key}" ${rem <= 0 ? 'disabled' : ''}>−1 Kıldım</button>
        </div>
      `;

      row.querySelector('[data-edit]').addEventListener('click', () => openEditKazaModal(item.key));
      row.querySelector('[data-inc]').addEventListener('click', () => incrementKaza(item.key));
      row.querySelector('[data-dec]').addEventListener('click', () => {
        decrementKaza([item.key], `${item.label} kazası kaydedildi (Kalan: ${Math.max(0, rem - 1)})`);
      });

      listEl.appendChild(row);
    });

    // Render Kaza Orucu Card
    const fastWrap = document.getElementById('kazaFastRowWrap');
    fastWrap.innerHTML = `
      <div class="kaza-item-row${remFast === 0 && doneFast > 0 ? ' cleared' : ''}">
        <div class="kaza-item-left">
          <div class="kaza-item-name">Kaza Orucu</div>
          <div class="kaza-item-sub">Ramazan kaza günü • Tutulan: ${doneFast.toLocaleString('tr-TR')} gün</div>
        </div>
        <div class="kaza-item-controls">
          <button type="button" class="kaza-count-pill" id="kazaFastEditBtn" title="Gün sayısını düzenle">${remFast.toLocaleString('tr-TR')}</button>
          <button type="button" class="kaza-inc-btn" id="kazaFastIncBtn" title="+1 Gün Ekle">+</button>
          <button type="button" class="kaza-dec-btn" id="kazaFastDecBtn" ${remFast <= 0 ? 'disabled' : ''}>−1 Tuttum</button>
        </div>
      </div>
    `;
    document.getElementById('kazaFastEditBtn').addEventListener('click', () => openEditKazaModal('oruc'));
    document.getElementById('kazaFastIncBtn').addEventListener('click', () => incrementKaza('oruc'));
    document.getElementById('kazaFastDecBtn').addEventListener('click', () => {
      decrementKaza(['oruc'], `1 gün kaza orucu kaydedildi (Kalan: ${Math.max(0, remFast - 1)} gün)`);
    });

    updateCalculatorPreview();
  }

  function openOverlay() {
    renderKazaOverlay();
    const el = document.getElementById('kazaOverlay');
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
    document.getElementById('kazaScroll').scrollTop = 0;
  }

  function closeOverlay() {
    const el = document.getElementById('kazaOverlay');
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
    renderHomeCard();
  }

  function bindEvents() {
    document.getElementById('homeKazaCard').addEventListener('click', openOverlay);
    document.getElementById('homeKazaOpenBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      openOverlay();
    });

    const prayerKazaCard = document.getElementById('prayerKazaSummaryCard');
    if (prayerKazaCard) {
      prayerKazaCard.addEventListener('click', openOverlay);
    }

    document.getElementById('kazaBackBtn').addEventListener('click', closeOverlay);

    document.getElementById('kazaFullDayBtn').addEventListener('click', () => {
      const kaza = H.core.state.get().kaza;
      const keys = getActivePrayerKeys(kaza);
      decrementKaza(keys, '1 günlük tam vakit kaza namazı düşüldü');
    });

    document.getElementById('kazaUndoBtn').addEventListener('click', undoLastKaza);

    document.getElementById('kazaVitirToggle').addEventListener('click', () => {
      const kaza = H.core.state.get().kaza;
      kaza.includeVitir = !kaza.includeVitir;
      H.core.state.save();
      renderHomeCard();
      renderKazaOverlay();
    });

    document.getElementById('kazaSaveGoalBtn').addEventListener('click', () => {
      const kaza = H.core.state.get().kaza;
      const g = Math.max(1, Math.min(100, parseInt(document.getElementById('kazaDailyGoalInput').value, 10) || 5));
      kaza.dailyGoal = g;
      H.core.state.save();
      renderKazaOverlay();
      H.core.utils.showToast(`Günlük kaza hedefi ${g} vakit olarak kaydedildi`);
    });

    // Calculator inputs
    ['kazaCalcYears', 'kazaCalcMonths', 'kazaCalcSpecialDays', 'kazaCalcRamadans'].forEach((id) => {
      const inp = document.getElementById(id);
      if (inp) inp.addEventListener('input', updateCalculatorPreview);
    });

    document.getElementById('kazaCalcAddBtn').addEventListener('click', () => applyCalculatorValues('add'));
    document.getElementById('kazaCalcReplaceBtn').addEventListener('click', () => applyCalculatorValues('replace'));

    // Edit single Kaza count modal
    const editModal = document.getElementById('kazaEditModal');
    document.getElementById('cancelKazaEditBtn').addEventListener('click', () => editModal.classList.remove('open'));
    editModal.addEventListener('click', (e) => {
      if (e.target === editModal) editModal.classList.remove('open');
    });
    document.getElementById('saveKazaEditBtn').addEventListener('click', () => {
      if (!editingKazaKey) return;
      const kaza = H.core.state.get().kaza;
      const val = Math.max(0, Math.min(99999, parseInt(document.getElementById('kazaEditInput').value, 10) || 0));
      kaza.remaining[editingKazaKey] = val;
      H.core.state.save();
      editModal.classList.remove('open');
      renderHomeCard();
      renderKazaOverlay();
      if (H.features.stats) H.features.stats.render();
      H.core.utils.showToast('Kaza sayısı güncellendi');
    });
  }

  H.features.kaza = {
    open: openOverlay,
    close: closeOverlay,
    renderHomeCard,
    render: renderKazaOverlay,
    getTotalRemainingPrayers,
    getTotalCompletedPrayers,
    bindEvents
  };
})(window.Huzur);
