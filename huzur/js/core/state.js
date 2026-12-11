/* ==========================================================================
   STATE MANAGEMENT, BACKWARD-COMPATIBLE MIGRATION & ACTIVITY LOGGING
   Includes: Hatim & 30-Cüz Tracker + Kaza Namazı & Oruç Çetelesi
   ========================================================================== */
(function (H) {
  'use strict';

  function formatDateKey(dateObj) {
    return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
  }

  function getTodayKey() {
    return formatDateKey(new Date());
  }

  function cloneDefaultTasks() {
    return H.data.DEFAULT_DAILY_TASKS.map((t) => ({ ...t }));
  }

  function cloneDefaultReminders() {
    return H.data.DEFAULT_CUSTOM_REMINDERS.map((r) => ({ ...r }));
  }

  function createDefaultHatimState() {
    return {
      active: true,
      currentPage: 0,           // 0..604
      completedJuz: {},         // { "1": true, "2": true, ... }
      selectedJuz: 1,
      dailyPageGoal: 20,        // Default 1 Cüz / day
      targetDate: '',           // Optional YYYY-MM-DD
      completedHatims: 0,
      history: []               // [{ completedAt, note }]
    };
  }

  function createDefaultKazaState() {
    return {
      includeVitir: true,
      dailyGoal: 5,             // Target kaza prayers per day
      remaining: {
        sabah: 0,
        ogle: 0,
        ikindi: 0,
        aksam: 0,
        yatsi: 0,
        vitir: 0,
        oruc: 0
      },
      completedTotal: {
        sabah: 0,
        ogle: 0,
        ikindi: 0,
        aksam: 0,
        yatsi: 0,
        vitir: 0,
        oruc: 0
      }
    };
  }

  function createDefaultState() {
    return {
      theme: 'night',
      prefs: {
        layers: { ar: true, tr: true, meal: true },
        arSize: 28,
        trSize: 15,
        lineHeight: 1.95,
        soundEnabled: false,
        reciter: 'Alafasy_128kbps',
        keepScreenAwake: false
      },
      prayer: {
        cityId: 'istanbul',
        cityName: 'İstanbul',
        lat: 41.0082,
        lng: 28.9784,
        useGps: false,
        cache: null
      },
      reminders: {
        prayerEnabled: false,
        leadMinutes: 10,
        prayers: {
          Fajr: true,
          Dhuhr: true,
          Asr: true,
          Maghrib: true,
          Isha: true
        },
        custom: cloneDefaultReminders(),
        firedLog: {}
      },
      hatim: createDefaultHatimState(),
      kaza: createDefaultKazaState(),
      bookmark: null,
      readCounts: {},
      notes: {},
      totalReadSeconds: 0,
      totalZikir: 0,
      activeDays: [getTodayKey()],
      activityLog: {},
      customTasks: cloneDefaultTasks(),
      daily: {
        date: getTodayKey(),
        quickDone: false,
        todayReads: {},
        manualDone: {},
        todayZikirCount: 0,
        todayHatimPages: 0,
        todayKazaPrayers: 0,
        todayKazaFasts: 0
      },
      counter: {
        activeId: H.data.TESBIHAT_CHAIN_ID,
        counts: {},
        customPresets: [],
        tesbihat: { stepIdx: 0, stepCount: 0, completedSets: 0 }
      }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(H.data.STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const def = createDefaultState();

      const merged = {
        ...def,
        ...parsed,
        totalReadSeconds: Number(parsed.totalReadSeconds) || 0,
        notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
        activityLog: parsed.activityLog && typeof parsed.activityLog === 'object' ? parsed.activityLog : {},
        customTasks: Array.isArray(parsed.customTasks) && parsed.customTasks.length > 0
          ? parsed.customTasks
          : cloneDefaultTasks(),
        prefs: {
          ...def.prefs,
          ...(parsed.prefs || {}),
          layers: { ...def.prefs.layers, ...(parsed.prefs?.layers || {}) }
        },
        prayer: {
          ...def.prayer,
          ...(parsed.prayer || {})
        },
        reminders: {
          ...def.reminders,
          ...(parsed.reminders || {}),
          prayers: { ...def.reminders.prayers, ...(parsed.reminders?.prayers || {}) },
          custom: Array.isArray(parsed.reminders?.custom)
            ? parsed.reminders.custom
            : cloneDefaultReminders(),
          firedLog: parsed.reminders?.firedLog && typeof parsed.reminders.firedLog === 'object'
            ? parsed.reminders.firedLog
            : {}
        },
        hatim: {
          ...def.hatim,
          ...(parsed.hatim || {}),
          completedJuz: parsed.hatim?.completedJuz && typeof parsed.hatim.completedJuz === 'object'
            ? parsed.hatim.completedJuz
            : {},
          history: Array.isArray(parsed.hatim?.history) ? parsed.hatim.history : []
        },
        kaza: {
          ...def.kaza,
          ...(parsed.kaza || {}),
          remaining: { ...def.kaza.remaining, ...(parsed.kaza?.remaining || {}) },
          completedTotal: { ...def.kaza.completedTotal, ...(parsed.kaza?.completedTotal || {}) }
        },
        counter: {
          ...def.counter,
          ...(parsed.counter || {}),
          tesbihat: { ...def.counter.tesbihat, ...(parsed.counter?.tesbihat || {}) }
        }
      };

      if (!H.data.RECITERS[merged.prefs.reciter]) {
        merged.prefs.reciter = 'Alafasy_128kbps';
      }

      const today = getTodayKey();
      if (!merged.daily || merged.daily.date !== today) {
        merged.daily = {
          date: today,
          quickDone: false,
          todayReads: {},
          manualDone: {},
          todayZikirCount: 0,
          todayHatimPages: 0,
          todayKazaPrayers: 0,
          todayKazaFasts: 0
        };
      } else {
        merged.daily.todayReads = merged.daily.todayReads || {};
        merged.daily.manualDone = merged.daily.manualDone || {};
        merged.daily.todayHatimPages = Number(merged.daily.todayHatimPages) || 0;
        merged.daily.todayKazaPrayers = Number(merged.daily.todayKazaPrayers) || 0;
        merged.daily.todayKazaFasts = Number(merged.daily.todayKazaFasts) || 0;
        if (merged.daily.tasks) {
          if (merged.daily.tasks.fatiha && !merged.daily.todayReads.fatiha) {
            merged.daily.todayReads.fatiha = 1;
          }
          if (merged.daily.tasks.ayetelKursi && !merged.daily.todayReads['ayetel-kursi']) {
            merged.daily.todayReads['ayetel-kursi'] = 1;
          }
        }
      }

      Object.keys(merged.reminders.firedLog).forEach((k) => {
        if (!k.startsWith(today + ':')) delete merged.reminders.firedLog[k];
      });

      if (!merged.activeDays.includes(today)) {
        merged.activeDays.push(today);
      }

      merged.activeDays.forEach((dk) => {
        if (dk !== today && !merged.activityLog[dk]) {
          merged.activityLog[dk] = { reads: 1, zikir: 0, tasksDone: 1, seconds: 0, hatimPages: 0, kazaDone: 0 };
        }
      });

      return merged;
    } catch (e) {
      return createDefaultState();
    }
  }

  let state = loadState();

  function getState() {
    return state;
  }

  function resetState() {
    localStorage.removeItem(H.data.STORAGE_KEY);
    state = createDefaultState();
    saveState();
    return state;
  }

  function saveState() {
    try {
      localStorage.setItem(H.data.STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function isDailyTaskCompleted(task) {
    if (task.type === 'read') {
      const countToday = state.daily.todayReads?.[task.contentId] || 0;
      return countToday >= (task.target || 1);
    }
    if (task.type === 'zikir') {
      return (state.daily.todayZikirCount || 0) >= (task.target || 33);
    }
    return !!state.daily.manualDone?.[task.id];
  }

  function getCompletedDailyTasksCount() {
    return (state.customTasks || []).filter(isDailyTaskCompleted).length;
  }

  function ensureTodayActivity() {
    const today = getTodayKey();
    if (!state.activityLog[today]) {
      state.activityLog[today] = { reads: 0, zikir: 0, tasksDone: 0, seconds: 0, hatimPages: 0, kazaDone: 0 };
    }
    if (!state.activeDays.includes(today)) {
      state.activeDays.push(today);
    }
    return state.activityLog[today];
  }

  function syncTodayTasksActivity() {
    const entry = ensureTodayActivity();
    entry.tasksDone = getCompletedDailyTasksCount();
  }

  function recordActivityDelta({ reads = 0, zikir = 0, seconds = 0, hatimPages = 0, kazaDone = 0 }) {
    const entry = ensureTodayActivity();
    entry.reads = Math.max(0, (entry.reads || 0) + reads);
    entry.zikir = Math.max(0, (entry.zikir || 0) + zikir);
    entry.seconds = Math.max(0, (entry.seconds || 0) + seconds);
    entry.hatimPages = Math.max(0, (entry.hatimPages || 0) + hatimPages);
    entry.kazaDone = Math.max(0, (entry.kazaDone || 0) + kazaDone);
    entry.tasksDone = getCompletedDailyTasksCount();
  }

  H.core.state = {
    formatDateKey,
    getTodayKey,
    cloneDefaultTasks,
    cloneDefaultReminders,
    createDefaultHatimState,
    createDefaultKazaState,
    createDefaultState,
    get: getState,
    save: saveState,
    reset: resetState,
    isDailyTaskCompleted,
    getCompletedDailyTasksCount,
    ensureTodayActivity,
    syncTodayTasksActivity,
    recordActivityDelta
  };
})(window.Huzur);
