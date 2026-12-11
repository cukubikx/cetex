/* ==========================================================================
   HATIRLATICI BİLDİRİMLER (VAKİT ÖNCESİ + GÜNLÜK ÖZEL SAATLİ HATIRLATICILAR)
   - Uses ServiceWorkerRegistration.showNotification / Web Notification API
   - Always includes a graceful in-app alert banner + gentle chime + vibration
   ========================================================================== */
(function (H) {
  'use strict';

  const NOTIFY_PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  let schedulerInterval = null;
  let alertHideTimer = null;
  let currentAlertTarget = null;

  function getActiveRemindersCount() {
    const rem = H.core.state.get().reminders;
    let count = 0;
    if (rem.prayerEnabled) {
      count += NOTIFY_PRAYERS.filter((k) => rem.prayers[k]).length;
    }
    count += (rem.custom || []).filter((r) => r.enabled).length;
    return count;
  }

  function updateHeaderAndSummaryUI() {
    const count = getActiveRemindersCount();
    const headerBtn = document.getElementById('remindersHeaderBtn');
    if (headerBtn) {
      headerBtn.classList.toggle('has-active-reminders', count > 0);
      headerBtn.title = count > 0 ? `Hatırlatıcılar (${count} aktif)` : 'Hatırlatıcı Bildirimler';
    }

    const sumText = document.getElementById('prayerReminderSummaryText');
    const sumBadge = document.getElementById('prayerReminderBadge');
    if (sumText && sumBadge) {
      if (count > 0) {
        sumText.textContent = `${count} aktif vakit/dua hatırlatıcısı çalışıyor`;
        sumBadge.className = 'badge badge-emerald';
        sumBadge.textContent = `${count} Aktif`;
      } else {
        sumText.textContent = 'Vakit ve günlük dua hatırlatıcılarını yönet';
        sumBadge.className = 'badge badge-gold';
        sumBadge.textContent = 'Ayarla';
      }
    }
  }

  function updateNotifPermUI() {
    const statusEl = document.getElementById('notifPermStatus');
    const btnEl = document.getElementById('requestNotifPermBtn');
    if (!statusEl || !btnEl) return;

    if (!('Notification' in window)) {
      statusEl.textContent = 'Tarayıcı desteklemiyor (Uygulama içi uyarı aktif)';
      btnEl.style.display = 'none';
      return;
    }

    const perm = Notification.permission;
    if (perm === 'granted') {
      statusEl.textContent = 'İzin verildi • Sistem bildirimleri aktif';
      btnEl.textContent = 'Aktif ✓';
      btnEl.className = 'mini-btn emerald-active';
    } else if (perm === 'denied') {
      statusEl.textContent = 'Engellendi • Uygulama içi uyarı kullanılacak';
      btnEl.textContent = 'Engelli';
      btnEl.className = 'mini-btn';
    } else {
      statusEl.textContent = 'İzin bekleniyor (Açıkken uygulama içi de çalışır)';
      btnEl.textContent = 'İzin Ver';
      btnEl.className = 'mini-btn active';
    }
  }

  async function requestNotificationPermission() {
    if (!('Notification' in window)) {
      H.core.utils.showToast('Tarayıcı bildirim API desteklemiyor; uygulama içi uyarılar çalışır');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      updateNotifPermUI();
      if (result === 'granted') {
        H.core.utils.showToast('Bildirim izni verildi');
      } else {
        H.core.utils.showToast('Bildirim izni reddedildi; uygulama içi uyarılar aktif');
      }
    } catch (e) {
      H.core.utils.showToast('Bildirim izni için HTTPS veya localhost gerekir');
    }
  }

  function renderRemindersModal() {
    const rem = H.core.state.get().reminders;
    updateNotifPermUI();

    const masterBtn = document.getElementById('prayerRemMasterToggle');
    masterBtn.classList.toggle('on', !!rem.prayerEnabled);
    document.getElementById('prayerRemLeadSelect').value = String(rem.leadMinutes ?? 10);

    // Per-prayer toggle chips
    const grid = document.getElementById('prayerRemGrid');
    grid.innerHTML = '';
    NOTIFY_PRAYERS.forEach((key) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `prayer-chip-toggle${rem.prayers[key] ? ' active' : ''}`;
      chip.textContent = H.core.prayer.PRAYER_LABELS[key];
      chip.addEventListener('click', () => {
        rem.prayers[key] = !rem.prayers[key];
        H.core.state.save();
        renderRemindersModal();
        updateHeaderAndSummaryUI();
      });
      grid.appendChild(chip);
    });

    // Custom reminders list
    const list = document.getElementById('customRemindersList');
    list.innerHTML = '';
    if (!rem.custom || rem.custom.length === 0) {
      list.innerHTML = `<div style="font-size:12px; color:var(--text-secondary); text-align:center; padding:8px;">Özel saatli hatırlatıcı yok.</div>`;
    } else {
      rem.custom.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'reminder-row';
        row.innerHTML = `
          <div class="reminder-row-info">
            <div class="reminder-row-title">${H.core.utils.escapeHtml(item.title)}</div>
            <div class="reminder-row-sub">${getTargetLabel(item.target)}</div>
          </div>
          <div class="reminder-row-actions">
            <input type="time" class="reminder-time-input" value="${item.time}" aria-label="Saat" />
            <button type="button" class="switch-btn${item.enabled ? ' on' : ''}" aria-label="Aç/Kapat"></button>
            <button type="button" class="remove-task-btn" title="Sil">×</button>
          </div>
        `;

        row.querySelector('.reminder-time-input').addEventListener('change', (e) => {
          item.time = e.target.value || '21:00';
          H.core.state.save();
        });

        row.querySelector('.switch-btn').addEventListener('click', () => {
          item.enabled = !item.enabled;
          H.core.state.save();
          renderRemindersModal();
          updateHeaderAndSummaryUI();
        });

        row.querySelector('.remove-task-btn').addEventListener('click', () => {
          rem.custom = rem.custom.filter((r) => r.id !== item.id);
          H.core.state.save();
          renderRemindersModal();
          updateHeaderAndSummaryUI();
        });

        list.appendChild(row);
      });
    }

    // Target select dropdown for new reminder
    const targetSel = document.getElementById('newRemTarget');
    if (targetSel.options.length === 0) {
      const defOpts = [
        { val: '', label: 'Sadece Bildirim' },
        { val: 'tab:counter', label: 'Akıllı Sayaç / Tesbihat' },
        { val: 'tab:prayer', label: 'Namaz Vakitleri' }
      ];
      defOpts.forEach((o) => {
        const opt = document.createElement('option');
        opt.value = o.val;
        opt.textContent = o.label;
        targetSel.appendChild(opt);
      });
      const remChoices = H.core.hybrid.getAllItems().filter((c) => c.isBuiltIn || c.popular);
      remChoices.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = `read:${c.id}`;
        opt.textContent = `Oku: ${c.title}`;
        targetSel.appendChild(opt);
      });
    }
  }

  function getTargetLabel(target) {
    if (!target) return 'Günlük hatırlatma';
    if (target === 'tab:counter') return 'Dokununca: Akıllı Sayaç açılır';
    if (target === 'tab:prayer') return 'Dokununca: Namaz Vakitleri açılır';
    if (target.startsWith('read:')) {
      const id = target.slice(5);
      const item = H.core.hybrid.getItemMeta(id);
      return item ? `Dokununca: ${item.title}` : 'Günlük okuma';
    }
    return 'Günlük hatırlatma';
  }

  function openTarget(target) {
    if (!target) return;
    if (target === 'tab:counter') {
      H.ui.switchTab('counter');
    } else if (target === 'tab:prayer') {
      H.ui.switchTab('prayer');
    } else if (target.startsWith('read:')) {
      H.features.reader.open(target.slice(5));
    }
  }

  function showInAppAlert(title, message, target = null) {
    const el = document.getElementById('inAppAlert');
    document.getElementById('inAppAlertTitle').textContent = title;
    document.getElementById('inAppAlertMsg').textContent = message;
    currentAlertTarget = target;
    el.classList.add('show');
    clearTimeout(alertHideTimer);
    alertHideTimer = setTimeout(() => {
      el.classList.remove('show');
    }, 9000);
  }

  async function fireNotification(title, body, target = null) {
    H.core.utils.playGentleChime();
    H.core.utils.vibrate([80, 50, 80]);
    showInAppAlert(title, body, target);

    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg && typeof reg.showNotification === 'function') {
            await reg.showNotification(title, {
              body,
              tag: 'huzur-reminder-' + Date.now(),
              renotify: true
            });
            return;
          }
        }
        const n = new Notification(title, { body });
        n.onclick = () => {
          window.focus();
          openTarget(target);
        };
      } catch (e) {}
    }
  }

  function checkScheduledReminders() {
    const state = H.core.state.get();
    const rem = state.reminders;
    const now = new Date();
    const today = H.core.state.getTodayKey();
    const nowTotalMin = now.getHours() * 60 + now.getMinutes();

    // 1. Check Prayer Time Reminders
    if (rem.prayerEnabled) {
      const data = H.core.prayer.getCachedOrOfflineTimes(now);
      const lead = parseInt(rem.leadMinutes, 10) || 0;

      NOTIFY_PRAYERS.forEach((key) => {
        if (!rem.prayers[key]) return;
        const tStr = data.timings[key];
        if (!tStr) return;
        const [hh, mm] = tStr.split(':').map((n) => parseInt(n, 10) || 0);
        const targetMin = hh * 60 + mm - lead;
        const fireKey = `${today}:prayer:${key}:${lead}`;

        if (nowTotalMin >= targetMin && nowTotalMin <= targetMin + 1 && !rem.firedLog[fireKey]) {
          rem.firedLog[fireKey] = true;
          H.core.state.save();
          const label = H.core.prayer.PRAYER_LABELS[key];
          const msg = lead > 0
            ? `${label} vaktine ${lead} dakika kaldı (${tStr}).`
            : `${label} vakti girdi (${tStr}). Hayırlı ibadetler.`;
          fireNotification(`Namaz Vakti • ${label}`, msg, 'tab:prayer');
        }
      });
    }

    // 2. Check Custom Daily Timed Reminders
    (rem.custom || []).forEach((item) => {
      if (!item.enabled || !item.time) return;
      const [hh, mm] = item.time.split(':').map((n) => parseInt(n, 10) || 0);
      const targetMin = hh * 60 + mm;
      const fireKey = `${today}:custom:${item.id}:${item.time}`;

      if (nowTotalMin >= targetMin && nowTotalMin <= targetMin + 1 && !rem.firedLog[fireKey]) {
        rem.firedLog[fireKey] = true;
        H.core.state.save();
        fireNotification('Huzur Hatırlatıcısı', `${item.title} (${item.time})`, item.target || null);
      }
    });
  }

  function openModal() {
    renderRemindersModal();
    document.getElementById('remindersModal').classList.add('open');
  }

  function startScheduler() {
    if (schedulerInterval) clearInterval(schedulerInterval);
    checkScheduledReminders();
    schedulerInterval = setInterval(checkScheduledReminders, 15000);
  }

  function bindEvents() {
    const modal = document.getElementById('remindersModal');
    document.getElementById('remindersHeaderBtn').addEventListener('click', openModal);
    document.getElementById('closeRemindersModalBtn').addEventListener('click', () => modal.classList.remove('open'));
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('open');
    });

    document.getElementById('requestNotifPermBtn').addEventListener('click', requestNotificationPermission);

    document.getElementById('prayerRemMasterToggle').addEventListener('click', () => {
      const rem = H.core.state.get().reminders;
      rem.prayerEnabled = !rem.prayerEnabled;
      H.core.state.save();
      renderRemindersModal();
      updateHeaderAndSummaryUI();
      if (rem.prayerEnabled && 'Notification' in window && Notification.permission === 'default') {
        requestNotificationPermission();
      }
    });

    document.getElementById('prayerRemLeadSelect').addEventListener('change', (e) => {
      const rem = H.core.state.get().reminders;
      rem.leadMinutes = parseInt(e.target.value, 10) || 0;
      H.core.state.save();
    });

    document.getElementById('addCustomRemBtn').addEventListener('click', () => {
      const rem = H.core.state.get().reminders;
      const title = document.getElementById('newRemTitle').value.trim();
      const time = document.getElementById('newRemTime').value || '21:00';
      const target = document.getElementById('newRemTarget').value || '';
      if (!title) {
        H.core.utils.showToast('Lütfen hatırlatıcı başlığı yaz');
        return;
      }
      rem.custom.push({
        id: 'rem_' + Date.now(),
        title,
        time,
        enabled: true,
        target
      });
      document.getElementById('newRemTitle').value = '';
      H.core.state.save();
      renderRemindersModal();
      updateHeaderAndSummaryUI();
      H.core.utils.showToast(`"${title}" (${time}) eklendi`);
    });

    document.getElementById('testNotifBtn').addEventListener('click', () => {
      fireNotification(
        'Huzur — Test Bildirimi',
        'Hatırlatıcı bildirimlerin sorunsuz çalışıyor. Gönlün ferah olsun.',
        'tab:prayer'
      );
    });

    document.getElementById('inAppAlertClose').addEventListener('click', (e) => {
      e.stopPropagation();
      document.getElementById('inAppAlert').classList.remove('show');
    });

    document.getElementById('inAppAlertBody').addEventListener('click', () => {
      document.getElementById('inAppAlert').classList.remove('show');
      openTarget(currentAlertTarget);
    });

    updateHeaderAndSummaryUI();
    startScheduler();
  }

  H.features.reminders = {
    openModal,
    updateSummaryUI: updateHeaderAndSummaryUI,
    bindEvents
  };
})(window.Huzur);
