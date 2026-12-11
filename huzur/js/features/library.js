/* ==========================================================================
   TAB 3: KÜTÜPHANE (LIBRARY)
   ========================================================================== */
(function (H) {
  'use strict';

  const CATEGORIES = ['Tümü', 'Namaz Sureleri', 'Kısa Sureler', 'Dualar'];
  let activeCategory = 'Tümü';
  let activeMood = 'Tümü';

  function setFilters(category, mood) {
    activeCategory = category || 'Tümü';
    activeMood = mood || 'Tümü';
  }

  function renderLibrary() {
    const state = H.core.state.get();
    const pillsEl = document.getElementById('categoryPills');
    pillsEl.innerHTML = '';
    CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.className = `pill-btn${activeCategory === cat ? ' active' : ''}`;
      btn.textContent = cat;
      btn.addEventListener('click', () => {
        activeCategory = cat;
        renderLibrary();
      });
      pillsEl.appendChild(btn);
    });

    const moodEl = document.getElementById('moodPills');
    moodEl.innerHTML = '';
    H.data.MOOD_FILTERS.forEach((mood) => {
      const btn = document.createElement('button');
      btn.className = `pill-btn mood-pill${activeMood === mood ? ' active' : ''}`;
      btn.textContent = mood === 'Tümü' ? 'Tüm Durumlar' : mood;
      btn.addEventListener('click', () => {
        activeMood = mood;
        renderLibrary();
      });
      moodEl.appendChild(btn);
    });

    const query = document.getElementById('librarySearch').value.trim().toLocaleLowerCase('tr-TR');
    const filtered = H.data.CONTENTS_DB.filter((item) => {
      const catOk = activeCategory === 'Tümü' || item.category === activeCategory;
      const moodOk = activeMood === 'Tümü' || (item.tags || []).includes(activeMood);
      if (!catOk || !moodOk) return false;
      if (!query) return true;
      const inTitle = item.title.toLocaleLowerCase('tr-TR').includes(query);
      const inCtx = item.context.toLocaleLowerCase('tr-TR').includes(query);
      const inTags = (item.tags || []).some((t) => t.toLocaleLowerCase('tr-TR').includes(query));
      const inVerses = item.verses.some(
        (v) =>
          v.meal.toLocaleLowerCase('tr-TR').includes(query) ||
          v.tr.toLocaleLowerCase('tr-TR').includes(query)
      );
      return inTitle || inCtx || inTags || inVerses;
    });

    const listEl = document.getElementById('libraryList');
    listEl.innerHTML = '';

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="card" style="text-align:center; color:var(--text-secondary); font-size:13.5px;">Seçili filtrelere uygun sure veya dua bulunamadı.</div>`;
      return;
    }

    filtered.forEach((item, idx) => {
      const rc = state.readCounts[item.id]?.count || 0;
      const hasAudio = item.verses.some((v) => !!v.audio);
      const noteCount = item.verses.filter((v) => !!state.notes[`${item.id}:${v.no}`]).length;
      const card = document.createElement('div');
      card.className = 'card card-clickable surah-card';
      const tagsHtml = (item.tags || []).slice(0, 2).map((t) => `<span class="tag-chip-xs">${t}</span>`).join('');
      card.innerHTML = `
        <div class="surah-card-left">
          <div class="surah-num-badge">${idx + 1}</div>
          <div style="min-width:0;">
            <div class="surah-title">${item.title}</div>
            <div class="surah-meta">
              <span>${item.category}</span>
              <span>•</span>
              <span>${item.verses.length} ${item.category === 'Dualar' && item.id !== 'ayetel-kursi' && item.id !== 'amenerrasulu' ? 'Bölüm' : 'Ayet'}</span>
              ${noteCount > 0 ? `<span>• ${noteCount} not</span>` : ''}
            </div>
            ${tagsHtml ? `<div class="surah-tags-mini">${tagsHtml}</div>` : ''}
          </div>
        </div>
        <div class="surah-card-right">
          ${rc > 0 ? `<span class="read-count-pill">${rc} kez</span>` : ''}
          <span class="badge ${hasAudio ? 'badge-gold' : ''}" style="font-size:10.5px;">${hasAudio ? 'Sesli' : 'Çevrimdışı'}</span>
        </div>
      `;
      card.addEventListener('click', () => H.features.reader.open(item.id));
      listEl.appendChild(card);
    });
  }

  function bindEvents() {
    document.getElementById('librarySearch').addEventListener('input', renderLibrary);
  }

  H.features.library = {
    render: renderLibrary,
    setFilters,
    bindEvents
  };
})(window.Huzur);
