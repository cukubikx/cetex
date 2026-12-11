/* ==========================================================================
   TAB 4: AKILLI SAYAÇ & OTOMATİK TESBİHAT ZİNCİRİ
   ========================================================================== */
(function (H) {
  'use strict';

  let editingZikirId = null;

  function getAllZikirs() {
    const state = H.core.state.get();
    return [...H.data.DEFAULT_ZIKIRS, ...(state.counter.customPresets || [])];
  }

  function isTesbihatMode() {
    return H.core.state.get().counter.activeId === H.data.TESBIHAT_CHAIN_ID;
  }

  function getActiveZikir() {
    const state = H.core.state.get();
    const all = getAllZikirs();
    return all.find((z) => z.id === state.counter.activeId) || all[0];
  }

  function openCustomZikirModal(presetToEdit = null) {
    const titleEl = document.getElementById('customZikirModalTitle');
    const descEl = document.getElementById('customZikirModalDesc');
    const nameInput = document.getElementById('customZikirName');
    const targetInput = document.getElementById('customZikirTarget');
    const saveBtn = document.getElementById('saveZikirModal');
    const deleteBtn = document.getElementById('deleteZikirModal');

    if (presetToEdit) {
      editingZikirId = presetToEdit.id;
      titleEl.textContent = 'Özel Hedefi Düzenle';
      descEl.textContent = 'Hedef adını veya sayısını güncelleyebilir ya da silebilirsin.';
      nameInput.value = presetToEdit.name;
      targetInput.value = String(presetToEdit.target);
      saveBtn.textContent = 'Kaydet';
      deleteBtn.style.display = 'block';
    } else {
      editingZikirId = null;
      titleEl.textContent = 'Özel Zikir / Hedef Ekle';
      descEl.textContent = 'Kendi günlük tekrar veya zikir hedefini oluştur.';
      nameInput.value = '';
      targetInput.value = '33';
      saveBtn.textContent = 'Ekle';
      deleteBtn.style.display = 'none';
    }

    document.getElementById('customZikirModal').classList.add('open');
    setTimeout(() => nameInput.focus(), 60);
  }

  function renderCounter() {
    const state = H.core.state.get();
    const all = getAllZikirs();
    const chainActive = isTesbihatMode();

    const row = document.getElementById('zikirPresetsRow');
    row.innerHTML = '';

    const chainBtn = document.createElement('button');
    chainBtn.className = `pill-btn chain-pill${chainActive ? ' active' : ''}`;
    chainBtn.textContent = '✦ Tesbihat Zinciri (99+1)';
    chainBtn.addEventListener('click', () => {
      state.counter.activeId = H.data.TESBIHAT_CHAIN_ID;
      H.core.state.save();
      renderCounter();
    });
    row.appendChild(chainBtn);

    all.forEach((z) => {
      const btn = document.createElement('button');
      btn.className = `pill-btn${!chainActive && z.id === state.counter.activeId ? ' active' : ''}`;
      btn.textContent = `${z.name} (${z.target})`;
      btn.addEventListener('click', () => {
        state.counter.activeId = z.id;
        H.core.state.save();
        renderCounter();
      });
      row.appendChild(btn);
    });

    const addBtn = document.createElement('button');
    addBtn.className = 'pill-btn';
    addBtn.textContent = '+ Özel Hedef';
    addBtn.addEventListener('click', () => openCustomZikirModal(null));
    row.appendChild(addBtn);

    const stepper = document.getElementById('chainStepper');
    const arEl = document.getElementById('counterArabicSub');
    const duaTrEl = document.getElementById('counterDuaTr');
    const hintEl = document.getElementById('counterTapHint');
    const ring = document.getElementById('counterRing');
    const circumference = 2 * Math.PI * 94;

    if (chainActive) {
      document.getElementById('counterEditBtn').style.display = 'none';
      stepper.classList.add('open');

      const steps = H.data.TESBIHAT_STEPS;
      const tb = state.counter.tesbihat || { stepIdx: 0, stepCount: 0, completedSets: 0 };
      const step = steps[tb.stepIdx] || steps[0];
      const isLastDone = tb.stepIdx === steps.length - 1 && tb.stepCount >= step.target;

      stepper.querySelectorAll('.chain-step-pill').forEach((el, idx) => {
        el.classList.toggle('done', idx < tb.stepIdx || isLastDone);
        el.classList.toggle('current', idx === tb.stepIdx && !isLastDone);
      });

      document.getElementById('counterNumber').textContent = tb.stepCount;
      document.getElementById('counterTarget').textContent = `/ ${step.target}`;
      document.getElementById('counterZikirName').textContent = isLastDone
        ? 'Tesbihat Tamamlandı'
        : `${tb.stepIdx + 1}/4 • ${step.name}`;

      arEl.style.display = 'block';
      arEl.style.fontSize = tb.stepIdx === 3 ? '17px' : '22px';
      arEl.textContent = step.ar;

      duaTrEl.style.display = 'block';
      duaTrEl.textContent = step.tr;

      hintEl.textContent = isLastDone
        ? 'Yeni tesbihat turu başlatmak için dokun'
        : (tb.stepIdx === 3 ? 'Duayı okuyup tamamlamak için dokun' : 'Otomatik geçişli tesbihat için dokun');

      const ratio = Math.min(tb.stepCount / step.target, 1);
      ring.style.strokeDashoffset = circumference * (1 - ratio);
      ring.classList.toggle('complete', isLastDone || tb.stepCount >= step.target);

      document.getElementById('dimCount').textContent = tb.stepCount;
      document.getElementById('dimSub').textContent = `Tesbihat (${tb.stepIdx + 1}/4) • ${step.name} • ${tb.stepCount} / ${step.target}`;
    } else {
      stepper.classList.remove('open');
      arEl.style.display = 'none';
      duaTrEl.style.display = 'none';
      hintEl.textContent = 'Saymak için bu alana dokunun';

      const active = getActiveZikir();
      const count = state.counter.counts[active.id] || 0;
      const isCustom = active.id.startsWith('custom_');
      document.getElementById('counterEditBtn').style.display = isCustom ? 'inline-flex' : 'none';

      document.getElementById('counterNumber').textContent = count;
      document.getElementById('counterTarget').textContent = `/ ${active.target}`;
      document.getElementById('counterZikirName').textContent = active.name;

      const ratio = Math.min(count / active.target, 1);
      ring.style.strokeDashoffset = circumference * (1 - ratio);
      ring.classList.toggle('complete', count >= active.target);

      document.getElementById('dimCount').textContent = count;
      document.getElementById('dimSub').textContent = `${active.name} • ${count} / ${active.target}`;
    }

    const sBtn = document.getElementById('soundToggleBtn');
    sBtn.textContent = state.prefs.soundEnabled ? 'Ses: Açık' : 'Ses: Kapalı';
    sBtn.classList.toggle('active', state.prefs.soundEnabled);
    H.core.utils.updateWakeLockUI();
  }

  function spawnCounterRipple(e) {
    if (!e) return;
    const area = document.getElementById('counterTapArea');
    const rect = area.getBoundingClientRect();
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    const size = 90;
    const x = (e.clientX || rect.left + rect.width / 2) - rect.left - size / 2;
    const y = (e.clientY || rect.top + rect.height / 2) - rect.top - size / 2;
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    area.appendChild(ripple);
    setTimeout(() => ripple.remove(), 560);
  }

  function incrementCounter(e, fromDim = false) {
    const state = H.core.state.get();
    if (!fromDim) spawnCounterRipple(e);

    if (isTesbihatMode()) {
      const steps = H.data.TESBIHAT_STEPS;
      const tb = state.counter.tesbihat;
      const step = steps[tb.stepIdx];

      if (tb.stepIdx === steps.length - 1 && tb.stepCount >= step.target) {
        tb.stepIdx = 0;
        tb.stepCount = 0;
        H.core.state.save();
        renderCounter();
        H.core.utils.showToast('Yeni tesbihat turu başladı');
        return;
      }

      tb.stepCount += 1;
      state.totalZikir += 1;
      state.daily.todayZikirCount += 1;
      H.core.state.recordActivityDelta({ zikir: 1 });

      if (tb.stepCount >= step.target) {
        if (tb.stepIdx < steps.length - 1) {
          const finishedName = step.name;
          tb.stepIdx += 1;
          tb.stepCount = 0;
          H.core.utils.vibrate([70, 45, 95]);
          H.core.utils.playSoftClick(true);
          H.core.utils.showToast(`${finishedName} (33) bitti → ${steps[tb.stepIdx].name}`);
        } else {
          tb.completedSets = (tb.completedSets || 0) + 1;
          H.core.utils.vibrate([80, 45, 80, 45, 130]);
          H.core.utils.playSoftClick(true);
          H.core.utils.showToast('Namaz tesbihatı tamamlandı! Allah kabul etsin.');
        }
      } else {
        H.core.utils.vibrate(15);
        H.core.utils.playSoftClick(false);
      }

      H.core.state.save();
      renderCounter();
      return;
    }

    const active = getActiveZikir();
    const prev = state.counter.counts[active.id] || 0;
    const next = prev + 1;
    state.counter.counts[active.id] = next;
    state.totalZikir += 1;
    state.daily.todayZikirCount += 1;
    H.core.state.recordActivityDelta({ zikir: 1 });

    if (next === active.target) {
      H.core.utils.vibrate([60, 40, 90]);
      H.core.utils.playSoftClick(true);
      H.core.utils.showToast(`${active.name} (${active.target}) tamamlandı!`);
    } else if (next % 33 === 0) {
      H.core.utils.vibrate(45);
      H.core.utils.playSoftClick(true);
    } else {
      H.core.utils.vibrate(15);
      H.core.utils.playSoftClick(false);
    }

    H.core.state.save();
    renderCounter();
  }

  function undoCounter() {
    const state = H.core.state.get();
    if (isTesbihatMode()) {
      const tb = state.counter.tesbihat;
      if (tb.stepCount > 0) {
        tb.stepCount -= 1;
      } else if (tb.stepIdx > 0) {
        tb.stepIdx -= 1;
        tb.stepCount = H.data.TESBIHAT_STEPS[tb.stepIdx].target - 1;
      } else {
        return;
      }
      if (state.totalZikir > 0) state.totalZikir -= 1;
      if (state.daily.todayZikirCount > 0) state.daily.todayZikirCount -= 1;
      H.core.state.recordActivityDelta({ zikir: -1 });
      H.core.state.save();
      renderCounter();
      return;
    }

    const active = getActiveZikir();
    const curr = state.counter.counts[active.id] || 0;
    if (curr > 0) {
      state.counter.counts[active.id] = curr - 1;
      if (state.totalZikir > 0) state.totalZikir -= 1;
      if (state.daily.todayZikirCount > 0) state.daily.todayZikirCount -= 1;
      H.core.state.recordActivityDelta({ zikir: -1 });
      H.core.state.save();
      renderCounter();
    }
  }

  function bindEvents() {
    document.getElementById('counterTapArea').addEventListener('click', (e) => incrementCounter(e, false));
    document.getElementById('counterUndoBtn').addEventListener('click', undoCounter);

    document.getElementById('counterResetBtn').addEventListener('click', () => {
      const state = H.core.state.get();
      if (isTesbihatMode()) {
        state.counter.tesbihat.stepIdx = 0;
        state.counter.tesbihat.stepCount = 0;
        H.core.state.save();
        renderCounter();
        H.core.utils.showToast('Tesbihat zinciri başa alındı');
        return;
      }
      const active = getActiveZikir();
      state.counter.counts[active.id] = 0;
      H.core.state.save();
      renderCounter();
      H.core.utils.showToast('Sayaç sıfırlandı');
    });

    document.getElementById('counterEditBtn').addEventListener('click', () => {
      if (isTesbihatMode()) return;
      const active = getActiveZikir();
      if (active && active.id.startsWith('custom_')) openCustomZikirModal(active);
    });

    document.getElementById('soundToggleBtn').addEventListener('click', () => {
      const state = H.core.state.get();
      state.prefs.soundEnabled = !state.prefs.soundEnabled;
      H.core.state.save();
      renderCounter();
    });

    document.getElementById('dimModeBtn').addEventListener('click', () => {
      document.getElementById('dimOverlay').classList.add('active');
      if (H.core.state.get().prefs.keepScreenAwake) H.core.utils.acquireWakeLock(true);
    });

    document.getElementById('dimExitBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('dimOverlay').classList.remove('active');
    });

    document.getElementById('dimOverlay').addEventListener('click', (e) => incrementCounter(e, true));

    // Custom Zikir Modal
    const zikirModal = document.getElementById('customZikirModal');
    document.getElementById('cancelZikirModal').addEventListener('click', () => zikirModal.classList.remove('open'));
    zikirModal.addEventListener('click', (e) => {
      if (e.target === zikirModal) zikirModal.classList.remove('open');
    });

    document.getElementById('saveZikirModal').addEventListener('click', () => {
      const state = H.core.state.get();
      const name = document.getElementById('customZikirName').value.trim();
      const target = parseInt(document.getElementById('customZikirTarget').value, 10);
      if (!name || isNaN(target) || target < 1) {
        H.core.utils.showToast('Lütfen geçerli bir ad ve hedef sayı gir');
        return;
      }

      if (editingZikirId) {
        const item = (state.counter.customPresets || []).find((z) => z.id === editingZikirId);
        if (item) {
          item.name = name;
          item.target = target;
          H.core.utils.showToast(`"${name}" güncellendi`);
        }
      } else {
        const id = 'custom_' + Date.now();
        state.counter.customPresets.push({ id, name, target });
        state.counter.activeId = id;
        H.core.utils.showToast(`"${name}" eklendi`);
      }

      H.core.state.save();
      zikirModal.classList.remove('open');
      renderCounter();
    });

    document.getElementById('deleteZikirModal').addEventListener('click', () => {
      if (!editingZikirId) return;
      const state = H.core.state.get();
      const deleted = (state.counter.customPresets || []).find((z) => z.id === editingZikirId);
      state.counter.customPresets = (state.counter.customPresets || []).filter((z) => z.id !== editingZikirId);
      delete state.counter.counts[editingZikirId];
      state.counter.activeId = H.data.DEFAULT_ZIKIRS[0].id;
      editingZikirId = null;
      H.core.state.save();
      zikirModal.classList.remove('open');
      renderCounter();
      H.core.utils.showToast(deleted ? `"${deleted.name}" silindi` : 'Özel hedef silindi');
    });
  }

  H.features.counter = {
    render: renderCounter,
    bindEvents
  };
})(window.Huzur);
