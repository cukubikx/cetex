/* ==========================================================================
   TAB 1: BUGÜN (HOME) & CUSTOMIZABLE DAILY TASKS
   ========================================================================== */
(function (H) {
  'use strict';

  function getDailyTaskMeta(task) {
    const state = H.core.state.get();
    if (task.type === 'read') {
      const item = H.core.hybrid.getItemMeta(task.contentId);
      const done = state.daily.todayReads?.[task.contentId] || 0;
      const target = task.target || 1;
      if (target > 1) return `${item ? item.title : 'Okuma'} • Bugün ${done} / ${target}`;
      return item ? `${item.verseCount} Ayet • ${item.category}` : 'Sure / Dua Okuma';
    }
    if (task.type === 'zikir') {
      return `Bugün: ${state.daily.todayZikirCount || 0} / ${task.target || 33}`;
    }
    return H.core.state.isDailyTaskCompleted(task)
      ? 'Tamamlandı • Geri almak için dokun'
      : 'Elle işaretlemek için dokun';
  }

  function renderHomePrayerWidget() {
    const state = H.core.state.get();
    const data = H.core.prayer.getCachedOrOfflineTimes(new Date());
    const status = H.core.prayer.getPrayerStatus(data.timings, new Date());

    const cityEl = document.getElementById('homePrayerCity');
    const currEl = document.getElementById('homePrayerCurrent');
    const nextEl = document.getElementById('homePrayerNextTitle');
    const timerEl = document.getElementById('homePrayerTimer');
    const atEl = document.getElementById('homePrayerTimeAt');

    if (cityEl) cityEl.textContent = state.prayer.cityName || 'İstanbul';
    if (currEl) currEl.textContent = `Şu an: ${status.currentLabel}`;
    if (nextEl) nextEl.textContent = `Sıradaki Vakit: ${status.nextLabel}`;
    if (timerEl) timerEl.textContent = status.countdownStr;
    if (atEl) atEl.textContent = `Saat ${status.nextTimeStr}`;
  }

  function renderHome() {
    const state = H.core.state.get();
    const tasks = state.customTasks || [];
    const totalTasks = tasks.length;
    const doneCount = H.core.state.getCompletedDailyTasksCount();
    const pct = totalTasks > 0 ? Math.round((doneCount / totalTasks) * 100) : 0;

    document.getElementById('dailyProgressBar').style.width = `${pct}%`;
    document.getElementById('motifDesc').textContent =
      totalTasks === 0
        ? 'Bugün için henüz görev eklemedin. "Düzenle" ile rutinini oluşturabilirsin.'
        : (doneCount === totalTasks
            ? 'Bugünün tüm görevleri tamamlandı. Gönlün ferah olsun.'
            : `Bugün ${doneCount}/${totalTasks} görev tamamlandı. Her küçük adım kalıcı bir alışkanlıktır.`);

    document.getElementById('leaf-1').classList.toggle('filled', pct >= 25);
    document.getElementById('leaf-2').classList.toggle('filled', pct >= 55);
    document.getElementById('leaf-3').classList.toggle('filled', pct >= 90);
    document.getElementById('leaf-4').classList.toggle(
      'gold-filled',
      (totalTasks > 0 && doneCount === totalTasks) || state.daily.quickDone
    );

    renderHomePrayerWidget();
    if (H.features.hatim) H.features.hatim.renderHomeCard();
    if (H.features.kaza) H.features.kaza.renderHomeCard();

    // Quick Entry Card
    const qCard = document.getElementById('quickEntryCard');
    const qBadge = document.getElementById('quickEntryBadge');
    const qSub = document.getElementById('quickEntrySub');
    const qIcon = document.getElementById('quickEntryIcon');
    if (state.daily.quickDone) {
      qCard.classList.add('done');
      qBadge.className = 'badge badge-emerald';
      qBadge.textContent = 'Tamamlandı';
      qSub.textContent = 'Bugünkü 1 dakikalık hızlı okumanı tamamladın.';
      qIcon.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    } else {
      qCard.classList.remove('done');
      qBadge.className = 'badge badge-gold';
      qBadge.textContent = '1 Dakika';
      qSub.textContent = 'Yoğun günlerde bile 1 dakikanı ayırarak düzenini koru.';
      qIcon.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`;
    }

    // Resume Bookmark Card
    const resumeSec = document.getElementById('resumeSection');
    if (state.bookmark) {
      const item = H.core.hybrid.getItemMeta(state.bookmark.contentId);
      if (item) {
        resumeSec.style.display = 'block';
        document.getElementById('resumeTitle').textContent = item.title;
        document.getElementById('resumeMeta').textContent = `${state.bookmark.verseNo}. Ayette kaldın • Devam etmek için dokun`;
      } else {
        resumeSec.style.display = 'none';
      }
    } else {
      resumeSec.style.display = 'none';
    }

    // Home Mood Quick Access Grid
    const moodGrid = document.getElementById('homeMoodGrid');
    moodGrid.innerHTML = '';
    H.data.HOME_MOODS.forEach((m) => {
      const btn = document.createElement('button');
      btn.className = 'mood-chip';
      btn.innerHTML = `
        <span class="mood-chip-dot" style="background-color:${m.color};"></span>
        <div>
          <div class="mood-chip-title">${m.tag}</div>
          <div class="mood-chip-sub">${m.sub}</div>
        </div>
      `;
      btn.addEventListener('click', () => {
        H.features.library.setFilters('Tümü', m.tag);
        document.getElementById('librarySearch').value = '';
        H.ui.switchTab('library');
      });
      moodGrid.appendChild(btn);
    });

    // Customizable Daily Tasks List
    const listEl = document.getElementById('dailyTasksList');
    listEl.innerHTML = '';
    if (tasks.length === 0) {
      listEl.innerHTML = `<div class="card" style="text-align:center; color:var(--text-secondary); font-size:13px;">Henüz görev yok. Sağ üstten "Düzenle" diyerek kendi rutinini ekle.</div>`;
      return;
    }

    tasks.forEach((task) => {
      const completed = H.core.state.isDailyTaskCompleted(task);
      const div = document.createElement('div');
      div.className = `task-item${completed ? ' completed' : ''}`;
      div.innerHTML = `
        <div class="task-left">
          <div class="task-check">
            ${completed ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ''}
          </div>
          <div style="min-width:0;">
            <div class="task-title">${H.core.utils.escapeHtml(task.title)}</div>
            <div class="task-meta">${H.core.utils.escapeHtml(getDailyTaskMeta(task))}</div>
          </div>
        </div>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
      `;
      div.addEventListener('click', () => {
        if (task.type === 'read' && task.contentId) {
          H.features.reader.open(task.contentId);
        } else if (task.type === 'zikir') {
          H.ui.switchTab('counter');
        } else {
          state.daily.manualDone = state.daily.manualDone || {};
          state.daily.manualDone[task.id] = !state.daily.manualDone[task.id];
          H.core.state.syncTodayTasksActivity();
          H.core.state.save();
          H.core.utils.vibrate(25);
          renderHome();
          H.core.utils.showToast(
            state.daily.manualDone[task.id] ? `"${task.title}" tamamlandı` : 'Görev işareti kaldırıldı'
          );
        }
      });
      listEl.appendChild(div);
    });
  }

  /* ----- DAILY TASKS MANAGER MODAL ----- */
  function openTasksManagerModal() {
    const sel = document.getElementById('newTaskContentId');
    sel.innerHTML = '';
    const allItems = [...H.core.hybrid.getAllItems()].sort((a, b) => (a.isBuiltIn ? 0 : (a.popular ? 1 : 2)) - (b.isBuiltIn ? 0 : (b.popular ? 1 : 2)) || (a.surahNo || 999) - (b.surahNo || 999));
    allItems.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.surahNo ? `${c.surahNo}. ${c.title} (${c.verseCount} ayet)` : `${c.title} (${c.category})`;
      sel.appendChild(opt);
    });
    document.getElementById('newTaskType').value = 'read';
    document.getElementById('newTaskTitle').value = '';
    document.getElementById('newTaskTarget').value = '1';
    syncNewTaskFormFields();
    renderManageTasksList();
    document.getElementById('tasksManagerModal').classList.add('open');
  }

  function syncNewTaskFormFields() {
    const type = document.getElementById('newTaskType').value;
    const surahField = document.getElementById('newTaskSurahField');
    const targetField = document.getElementById('newTaskTargetField');
    const targetLabel = document.getElementById('newTaskTargetLabel');
    const targetInput = document.getElementById('newTaskTarget');

    if (type === 'read') {
      surahField.style.display = 'block';
      targetField.style.display = 'block';
      targetLabel.textContent = 'Günlük Okuma Sayısı';
      if (parseInt(targetInput.value, 10) > 10 || !targetInput.value) targetInput.value = '1';
    } else if (type === 'zikir') {
      surahField.style.display = 'none';
      targetField.style.display = 'block';
      targetLabel.textContent = 'Günlük Toplam Zikir Hedefi';
      if (parseInt(targetInput.value, 10) < 10) targetInput.value = '99';
    } else {
      surahField.style.display = 'none';
      targetField.style.display = 'none';
    }
  }

  function renderManageTasksList() {
    const state = H.core.state.get();
    const wrap = document.getElementById('manageTasksList');
    wrap.innerHTML = '';
    if (!state.customTasks.length) {
      wrap.innerHTML = `<div style="font-size:12.5px; color:var(--text-secondary); text-align:center; padding:8px;">Aktif görev bulunmuyor.</div>`;
      return;
    }
    state.customTasks.forEach((task) => {
      const row = document.createElement('div');
      row.className = 'manage-task-row';
      const subText = task.type === 'read'
        ? `Okuma • Hedef: ${task.target || 1} kez`
        : (task.type === 'zikir' ? `Zikir • Hedef: ${task.target || 33}` : 'Elle işaretlenen alışkanlık');
      row.innerHTML = `
        <div class="manage-task-info">
          <div class="manage-task-title">${H.core.utils.escapeHtml(task.title)}</div>
          <div class="manage-task-sub">${subText}</div>
        </div>
        <button type="button" class="remove-task-btn" title="Görevi Sil">×</button>
      `;
      row.querySelector('.remove-task-btn').addEventListener('click', () => {
        state.customTasks = state.customTasks.filter((t) => t.id !== task.id);
        H.core.state.syncTodayTasksActivity();
        H.core.state.save();
        renderManageTasksList();
        renderHome();
      });
      wrap.appendChild(row);
    });
  }

  function bindEvents() {
    document.getElementById('homePrayerCard').addEventListener('click', () => H.ui.switchTab('prayer'));
    document.getElementById('quickEntryCard').addEventListener('click', () => H.features.reader.open('kevser'));
    document.getElementById('resumeCard').addEventListener('click', () => {
      const state = H.core.state.get();
      if (state.bookmark) H.features.reader.open(state.bookmark.contentId, state.bookmark.verseNo);
    });

    const tasksModal = document.getElementById('tasksManagerModal');
    document.getElementById('openTasksManagerBtn').addEventListener('click', openTasksManagerModal);
    document.getElementById('closeTasksManagerBtn').addEventListener('click', () => tasksModal.classList.remove('open'));
    tasksModal.addEventListener('click', (e) => {
      if (e.target === tasksModal) tasksModal.classList.remove('open');
    });
    document.getElementById('newTaskType').addEventListener('change', syncNewTaskFormFields);

    document.getElementById('addTaskBtn').addEventListener('click', () => {
      const state = H.core.state.get();
      const type = document.getElementById('newTaskType').value;
      const contentId = document.getElementById('newTaskContentId').value;
      const target = Math.max(1, parseInt(document.getElementById('newTaskTarget').value, 10) || 1);
      let title = document.getElementById('newTaskTitle').value.trim();

      if (type === 'read') {
        const item = H.core.hybrid.getItemMeta(contentId);
        if (!title) title = target > 1 ? `${target} Kez ${item.title} Oku` : `${item.title} Oku`;
        state.customTasks.push({ id: 'task_' + Date.now(), type: 'read', title, contentId, target });
      } else if (type === 'zikir') {
        if (!title) title = `${target} Kez Zikir Çek`;
        state.customTasks.push({ id: 'task_' + Date.now(), type: 'zikir', title, target });
      } else {
        if (!title) {
          H.core.utils.showToast('Lütfen alışkanlık için bir başlık yaz');
          return;
        }
        state.customTasks.push({ id: 'task_' + Date.now(), type: 'manual', title, target: 1 });
      }

      document.getElementById('newTaskTitle').value = '';
      H.core.state.syncTodayTasksActivity();
      H.core.state.save();
      renderManageTasksList();
      renderHome();
      H.core.utils.showToast('Yeni görev eklendi');
    });

    document.getElementById('restoreDefaultTasksBtn').addEventListener('click', () => {
      const state = H.core.state.get();
      state.customTasks = H.core.state.cloneDefaultTasks();
      H.core.state.syncTodayTasksActivity();
      H.core.state.save();
      renderManageTasksList();
      renderHome();
      H.core.utils.showToast('Varsayılan görevler geri yüklendi');
    });
  }

  H.features.home = {
    render: renderHome,
    renderPrayerWidget: renderHomePrayerWidget,
    bindEvents
  };
})(window.Huzur);
