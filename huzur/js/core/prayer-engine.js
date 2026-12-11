/* ==========================================================================
   PRAYER TIMES & QIBLA ENGINE
   - Offline astronomical calculation (Diyanet / Turkey method: Fajr 18°, Isha 17°, temkin)
   - Optional online Diyanet sync via Aladhan API (method=13) cached per date/location
   - Exact great-circle Qibla bearing & Haversine distance to Kaaba
   ========================================================================== */
(function (H) {
  'use strict';

  const KAABA_LAT = 21.422487;
  const KAABA_LNG = 39.826206;

  const PRAYER_KEYS = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const PRAYER_LABELS = {
    Fajr: 'İmsak',
    Sunrise: 'Güneş',
    Dhuhr: 'Öğle',
    Asr: 'İkindi',
    Maghrib: 'Akşam',
    Isha: 'Yatsı'
  };

  function toRad(d) { return (d * Math.PI) / 180; }
  function toDeg(r) { return (r * 180) / Math.PI; }
  function fixAngle(a) { return ((a % 360) + 360) % 360; }
  function fixHour(h) { return ((h % 24) + 24) % 24; }

  function julianDate(year, month, day) {
    if (month <= 2) {
      year -= 1;
      month += 12;
    }
    const A = Math.floor(year / 100);
    const B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
  }

  function sunPosition(jd) {
    const D = jd - 2451545.0;
    const g = fixAngle(357.529 + 0.98560028 * D);
    const q = fixAngle(280.459 + 0.98564736 * D);
    const L = fixAngle(q + 1.915 * Math.sin(toRad(g)) + 0.020 * Math.sin(toRad(2 * g)));
    const e = 23.439 - 0.00000036 * D;
    const RA = toDeg(Math.atan2(Math.cos(toRad(e)) * Math.sin(toRad(L)), Math.cos(toRad(L)))) / 15;
    const decl = toDeg(Math.asin(Math.sin(toRad(e)) * Math.sin(toRad(L))));
    const eqt = q / 15 - fixHour(RA);
    return { decl, eqt };
  }

  function hourAngleForAltitude(lat, decl, altDeg) {
    const cosH =
      (Math.sin(toRad(altDeg)) - Math.sin(toRad(lat)) * Math.sin(toRad(decl))) /
      (Math.cos(toRad(lat)) * Math.cos(toRad(decl)));
    if (cosH > 1) return 0;
    if (cosH < -1) return 12;
    return toDeg(Math.acos(cosH)) / 15;
  }

  function floatHourToHHMM(hours) {
    const h = fixHour(hours);
    let totalMins = Math.round(h * 60);
    totalMins = ((totalMins % 1440) + 1440) % 1440;
    const hh = Math.floor(totalMins / 60);
    const mm = totalMins % 60;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  /**
   * Computes Diyanet-aligned offline prayer times for a given Date & coordinates.
   * Uses local browser timezone offset (e.g. UTC+3 for Turkey).
   */
  function computeOfflineTimes(dateObj, lat, lng) {
    const year = dateObj.getFullYear();
    const month = dateObj.getMonth() + 1;
    const day = dateObj.getDate();
    const tzHours = -dateObj.getTimezoneOffset() / 60;

    const jd = julianDate(year, month, day) - lng / (15 * 24);
    const { decl, eqt } = sunPosition(jd + 0.5);

    const midDay = fixHour(12 - eqt) + tzHours - lng / 15;

    const fajrDelta = hourAngleForAltitude(lat, decl, -18);
    const sunriseDelta = hourAngleForAltitude(lat, decl, -0.833);
    const asrAlt = toDeg(Math.atan(1 / (1 + Math.tan(toRad(Math.abs(lat - decl))))));
    const asrDelta = hourAngleForAltitude(lat, decl, asrAlt);
    const ishaDelta = hourAngleForAltitude(lat, decl, -17);

    // Diyanet temkin offsets (minutes)
    const fajr = midDay - fajrDelta;
    const sunrise = midDay - sunriseDelta - 7 / 60;
    const dhuhr = midDay + 5 / 60;
    const asr = midDay + asrDelta + 4 / 60;
    const maghrib = midDay + sunriseDelta + 7 / 60;
    const isha = midDay + ishaDelta;

    return {
      Fajr: floatHourToHHMM(fajr),
      Sunrise: floatHourToHHMM(sunrise),
      Dhuhr: floatHourToHHMM(dhuhr),
      Asr: floatHourToHHMM(asr),
      Maghrib: floatHourToHHMM(maghrib),
      Isha: floatHourToHHMM(isha)
    };
  }

  function cleanApiTime(str) {
    if (!str) return '00:00';
    const m = String(str).match(/(\d{1,2}):(\d{2})/);
    if (!m) return '00:00';
    return `${String(parseInt(m[1], 10)).padStart(2, '0')}:${m[2]}`;
  }

  async function fetchOnlineDiyanetTimes(dateObj, lat, lng) {
    const dd = String(dateObj.getDate()).padStart(2, '0');
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const yyyy = dateObj.getFullYear();
    const url = `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&method=13`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5500);
    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) throw new Error('API response error');
      const json = await res.json();
      const t = json?.data?.timings;
      if (!t || !t.Fajr) throw new Error('Invalid timings payload');

      const hijriData = json?.data?.date?.hijri;
      const hijriLabel = hijriData
        ? `${hijriData.day} ${hijriData.month?.en || ''} ${hijriData.year} H.`
        : '';

      return {
        timings: {
          Fajr: cleanApiTime(t.Fajr),
          Sunrise: cleanApiTime(t.Sunrise),
          Dhuhr: cleanApiTime(t.Dhuhr),
          Asr: cleanApiTime(t.Asr),
          Maghrib: cleanApiTime(t.Maghrib),
          Isha: cleanApiTime(t.Isha)
        },
        hijri: hijriLabel,
        source: 'Diyanet API'
      };
    } catch (e) {
      clearTimeout(timeout);
      return null;
    }
  }

  function getCityCacheKey(lat, lng) {
    return `${lat.toFixed(2)},${lng.toFixed(2)}`;
  }

  function getCachedOrOfflineTimes(dateObj = new Date()) {
    const state = H.core.state.get();
    const p = state.prayer;
    const dateKey = H.core.state.formatDateKey(dateObj);
    const locKey = getCityCacheKey(p.lat, p.lng);

    if (p.cache && p.cache.dateKey === dateKey && p.cache.locKey === locKey && p.cache.timings) {
      return p.cache;
    }

    return {
      dateKey,
      locKey,
      timings: computeOfflineTimes(dateObj, p.lat, p.lng),
      hijri: '',
      source: 'Çevrimdışı Hesap'
    };
  }

  async function syncTimesForCurrentLocation(force = false) {
    const state = H.core.state.get();
    const p = state.prayer;
    const now = new Date();
    const dateKey = H.core.state.formatDateKey(now);
    const locKey = getCityCacheKey(p.lat, p.lng);

    if (!force && p.cache && p.cache.dateKey === dateKey && p.cache.locKey === locKey && p.cache.source === 'Diyanet API') {
      return p.cache;
    }

    const apiData = await fetchOnlineDiyanetTimes(now, p.lat, p.lng);
    if (apiData) {
      p.cache = {
        dateKey,
        locKey,
        timings: apiData.timings,
        hijri: apiData.hijri,
        source: apiData.source
      };
      H.core.state.save();
      return p.cache;
    }

    // Fallback to offline astronomical calculation
    const offline = {
      dateKey,
      locKey,
      timings: computeOfflineTimes(now, p.lat, p.lng),
      hijri: '',
      source: 'Çevrimdışı Hesap'
    };
    p.cache = offline;
    H.core.state.save();
    return offline;
  }

  function timeStrToDate(hhmm, baseDate) {
    const [hh, mm] = hhmm.split(':').map((n) => parseInt(n, 10) || 0);
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), hh, mm, 0, 0);
    return d;
  }

  function getPrayerStatus(timings, now = new Date()) {
    const schedule = PRAYER_KEYS.map((key) => ({
      key,
      label: PRAYER_LABELS[key],
      timeStr: timings[key],
      date: timeStrToDate(timings[key], now)
    }));

    let nextIdx = schedule.findIndex((s) => s.date.getTime() > now.getTime());
    let currentKey = 'Isha';
    let currentLabel = 'Yatsı';
    let nextItem = null;
    let prevTimeMs = 0;

    if (nextIdx === -1) {
      // After today's Isha -> next prayer is tomorrow's Fajr
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const state = H.core.state.get();
      const tomorrowTimes = computeOfflineTimes(tomorrow, state.prayer.lat, state.prayer.lng);
      const fajrTomorrow = timeStrToDate(tomorrowTimes.Fajr, tomorrow);
      nextItem = {
        key: 'Fajr',
        label: 'İmsak',
        timeStr: tomorrowTimes.Fajr,
        date: fajrTomorrow
      };
      currentKey = 'Isha';
      currentLabel = 'Yatsı';
      prevTimeMs = schedule[schedule.length - 1].date.getTime();
    } else if (nextIdx === 0) {
      // Before today's Fajr -> still in previous night's Isha window
      nextItem = schedule[0];
      currentKey = 'Isha';
      currentLabel = 'Yatsı';
      const yestIsha = new Date(schedule[schedule.length - 1].date.getTime() - 86400000);
      prevTimeMs = yestIsha.getTime();
    } else {
      nextItem = schedule[nextIdx];
      currentKey = schedule[nextIdx - 1].key;
      currentLabel = schedule[nextIdx - 1].label;
      prevTimeMs = schedule[nextIdx - 1].date.getTime();
    }

    const totalSpan = Math.max(1, nextItem.date.getTime() - prevTimeMs);
    const elapsed = Math.max(0, now.getTime() - prevTimeMs);
    const progressPct = Math.min(100, Math.max(0, Math.round((elapsed / totalSpan) * 100)));

    const diffSec = Math.max(0, Math.floor((nextItem.date.getTime() - now.getTime()) / 1000));
    const hrs = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;
    const countdownStr = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    return {
      schedule,
      currentKey,
      currentLabel,
      nextKey: nextItem.key,
      nextLabel: nextItem.label,
      nextTimeStr: nextItem.timeStr,
      countdownStr,
      progressPct
    };
  }

  /* ----- QIBLA BEARING & DISTANCE TO KAABA ----- */
  function calculateQiblaAngle(lat, lng) {
    const phi1 = toRad(lat);
    const phi2 = toRad(KAABA_LAT);
    const dLambda = toRad(KAABA_LNG - lng);
    const y = Math.sin(dLambda);
    const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(dLambda);
    return fixAngle(toDeg(Math.atan2(y, x)));
  }

  function calculateDistanceToKaabaKm(lat, lng) {
    const R = 6371;
    const dLat = toRad(KAABA_LAT - lat);
    const dLng = toRad(KAABA_LNG - lng);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat)) * Math.cos(toRad(KAABA_LAT)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
  }

  function getCardinalLabelTR(deg) {
    const dirs = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
    const idx = Math.round(fixAngle(deg) / 45) % 8;
    return dirs[idx];
  }

  function findNearestCity(lat, lng) {
    let best = H.data.CITIES[0];
    let bestDist = Infinity;
    H.data.CITIES.forEach((city) => {
      const d = Math.hypot(city.lat - lat, city.lng - lng);
      if (d < bestDist) {
        bestDist = d;
        best = city;
      }
    });
    return { city: best, degDist: bestDist };
  }

  H.core.prayer = {
    PRAYER_KEYS,
    PRAYER_LABELS,
    computeOfflineTimes,
    getCachedOrOfflineTimes,
    syncTimesForCurrentLocation,
    getPrayerStatus,
    calculateQiblaAngle,
    calculateDistanceToKaabaKm,
    getCardinalLabelTR,
    findNearestCity
  };
})(window.Huzur);
