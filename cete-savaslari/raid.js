// ==========================================
// 2. AŞAMA: SEFER / ÜS BASKINI & KALKAN MOTORU (raid.js)
// ==========================================

const NPC_BASE_NAMES = [
  "Don Bellucci'nin Sığınağı",
  "Kızıl Rıhtım Karteli",
  "Gölge Baronu Kalesi",
  "Siyah Kuğu Sendikası",
  "Corvino Yeraltı Üssü",
  "Demir Kasa Çetesi",
  "Eski Liman Baronu",
  "Gece Tilkileri Karargahı",
  "Venedik Konseyi Üssü",
  "Karanlık Mahzen Ailesi"
];

let revengeRaidTarget = null;
let raidSelectedArmy = {};
let raidSeenIds = [];
let isRaidBusy = false;

function getActiveRaidTarget() {
  return revengeRaidTarget || (gameState && gameState.activeRaidTarget) || null;
}

function buildDefaultSelectedArmy() {
  const sel = {};
  const ready = (gameState && gameState.raidArmy) || {};
  if (typeof RAID_TROOPS_DATA !== "undefined") {
    RAID_TROOPS_DATA.forEach(t => {
      const cnt = Math.max(0, Math.floor(Number(ready[t.id] || 0)));
      if (cnt > 0) sel[t.id] = cnt;
    });
  }
  return sel;
}

function clampSelectedArmyToReady(sel) {
  const out = {};
  const ready = (gameState && gameState.raidArmy) || {};
  if (typeof RAID_TROOPS_DATA !== "undefined") {
    RAID_TROOPS_DATA.forEach(t => {
      const maxCnt = Math.max(0, Math.floor(Number(ready[t.id] || 0)));
      const cur = Math.max(0, Math.floor(Number((sel && sel[t.id]) || 0)));
      const clamped = Math.min(cur, maxCnt);
      if (clamped > 0) out[t.id] = clamped;
    });
  }
  return out;
}

function adjustRaidTroopSelection(troopId, delta) {
  const ready = (gameState && gameState.raidArmy && gameState.raidArmy[troopId]) || 0;
  const cur = (raidSelectedArmy && raidSelectedArmy[troopId]) || 0;
  const next = Math.max(0, Math.min(ready, cur + delta));
  if (next > 0) {
    raidSelectedArmy[troopId] = next;
  } else {
    delete raidSelectedArmy[troopId];
  }
  SoundFX.playClick();
  renderRaidTargetView();
}

function setAllRaidTroopsSelected(selectAll) {
  raidSelectedArmy = selectAll ? buildDefaultSelectedArmy() : {};
  SoundFX.playClick();
  renderRaidTargetView();
}

function applyRaidCasualties(sentArmy, lossRate) {
  const details = [];
  let totalSent = 0;
  let totalLost = 0;

  if (typeof RAID_TROOPS_DATA !== "undefined") {
    RAID_TROOPS_DATA.forEach(t => {
      const sent = Math.max(0, Math.floor(Number((sentArmy && sentArmy[t.id]) || 0)));
      if (sent <= 0) return;
      const lost = lossRate >= 1 ? sent : Math.min(sent, Math.round(sent * lossRate));
      totalSent += sent;
      totalLost += lost;
      details.push({ troop: t, sent, lost, survived: sent - lost });
    });
  }

  // Kayıp oranı > 0 iken yuvarlama yüzünden 0 kayıp çıkarsa en az 1 asker kaybı uygulanır
  if (lossRate > 0 && totalLost === 0 && totalSent > 0 && details.length > 0) {
    details[0].lost = 1;
    details[0].survived = Math.max(0, details[0].sent - 1);
    totalLost = 1;
  }

  if (!gameState.raidArmy || typeof gameState.raidArmy !== "object") {
    gameState.raidArmy = {};
  }
  details.forEach(d => {
    const cur = Math.max(0, Math.floor(Number(gameState.raidArmy[d.troop.id] || 0)));
    const next = Math.max(0, cur - d.lost);
    if (next > 0) {
      gameState.raidArmy[d.troop.id] = next;
    } else {
      delete gameState.raidArmy[d.troop.id];
    }
  });

  return {
    totalSent,
    totalLost,
    totalSurvived: Math.max(0, totalSent - totalLost),
    lossPct: Math.round(lossRate * 100),
    details
  };
}

function getRaidScoutCost() {
  const cmdLvl = (gameState.hqBuildings && gameState.hqBuildings.b_command) || 1;
  return Math.max(5, Math.floor(5 * Math.pow(1.8, cmdLvl - 1)));
}

function getShieldRemainingSec() {
  const until = gameState.shieldUntil || 0;
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}

function hasActiveShield() {
  return getShieldRemainingSec() > 0;
}

function generateNpcBaseTarget() {
  const cmdLvl = (gameState.hqBuildings && gameState.hqBuildings.b_command) || 1;
  const barracksLvl = typeof getBarracksLevel === "function" ? getBarracksLevel() : 1;
  const readyAtk = typeof getRaidArmyStats === "function" ? getRaidArmyStats(gameState.raidArmy).totalAttack : 0;
  const targetCmd = Math.max(1, Math.min(10, cmdLvl + Math.floor(Math.random() * 3) - 1));
  const variance = 0.72 + Math.random() * 0.48;
  const baselineAtk = Math.max(readyAtk, (10 + barracksLvl * 10) * (3.5 + barracksLvl * 1.4));
  const estDef = Math.max(25, Math.floor((baselineAtk * 0.78 + targetCmd * 18) * variance));

  // Asker eğitim maliyetine paralel dengeli ganimet havuzu (2★-3★ zaferlerde kârlı)
  const armyEconomyFloor = Math.floor(baselineAtk * (1.8 + barracksLvl * 0.35));
  const dirtyBase = Math.floor((45 * Math.pow(2.1, targetCmd - 1) + armyEconomyFloor) * (0.78 + Math.random() * 0.58));
  const vaultBase = Math.floor(dirtyBase * (0.30 + Math.random() * 0.42));
  const name = NPC_BASE_NAMES[Math.floor(Math.random() * NPC_BASE_NAMES.length)];

  return {
    isRealPlayer: false,
    user_id: null,
    username: name,
    level: Math.max(1, gameState.level + Math.floor(Math.random() * 3) - 1),
    base_level: targetCmd,
    base_defense: estDef,
    lootable_dirty: dirtyBase,
    lootable_vault: vaultBase,
    scoutedAt: Date.now()
  };
}

function openRaidExpedition() {
  if (guardNotWorking()) return;
  if (typeof ensureBaseState === "function") ensureBaseState();

  const readyCount = typeof getTotalReadyTroops === "function" ? getTotalReadyTroops() : 0;
  if (readyCount <= 0) {
    showBanner(
      "Baskın Ordun Yok!",
      "Sefere çıkmak için önce <strong>Yeraltı Kışlası</strong>'ndan asker eğitmelisin!",
      "danger"
    );
    switchTab("hq");
    return;
  }

  const modal = document.getElementById("modal-raid");
  if (!modal) return;
  revengeRaidTarget = null;
  raidSelectedArmy = buildDefaultSelectedArmy();
  modal.classList.remove("hidden");

  // Modalı kapatıp açarak bedava hedef değiştirmeyi engelle: mevcut hedef varsa onu göster
  if (gameState.activeRaidTarget) {
    renderRaidTargetView();
  } else {
    raidSeenIds = [];
    searchNextRaidTarget(false);
  }
}

function closeRaidModal() {
  const modal = document.getElementById("modal-raid");
  if (modal) modal.classList.add("hidden");
  revengeRaidTarget = null;
}

async function searchNextRaidTarget(chargeFee = true) {
  if (isRaidBusy) return;
  if (typeof ensureBaseState === "function") ensureBaseState();

  const readyCount = typeof getTotalReadyTroops === "function" ? getTotalReadyTroops() : 0;
  if (readyCount <= 0) {
    showBanner(
      "Baskın Ordun Yok!",
      "Yeni hedef aramak ve saldırmak için kışlada hazır askerin olmalı!",
      "danger"
    );
    closeRaidModal();
    switchTab("hq");
    return;
  }

  const scoutCost = getRaidScoutCost();
  if (chargeFee) {
    if (gameState.cash < scoutCost) {
      showBanner("Yetersiz Kirli Para!", `Yeni üs aramak için <strong>${formatMoney(scoutCost)}</strong> istihbarat ücreti gerekiyor.`, "danger");
      return;
    }
    gameState.cash -= scoutCost;
    saveGame();
    updateUI();
  }

  revengeRaidTarget = null;
  isRaidBusy = true;
  SoundFX.playClick();
  const body = document.getElementById("raid-modal-body");
  if (body) {
    body.innerHTML = `
      <div class="py-12 text-center space-y-3">
        <i class="fa-solid fa-radar fa-spin text-4xl text-gold-400"></i>
        <p class="text-sm font-bold text-zinc-200">Şehirdeki savunmasız üsler taranıyor...</p>
        <p class="text-xs text-zinc-500">Kalkanı olmayan ve kirli para biriktiren hedefler aranıyor.</p>
      </div>
    `;
  }

  const cmdLvl = (gameState.hqBuildings && gameState.hqBuildings.b_command) || 1;
  let foundTarget = null;

  if (supabaseClient && currentAuthUser) {
    try {
      const { data, error } = await supabaseClient.rpc("find_raid_target", {
        p_min_lvl: Math.max(1, cmdLvl - 2),
        p_max_lvl: cmdLvl + 2,
        p_exclude_ids: raidSeenIds
      });
      if (!error && Array.isArray(data) && data.length > 0) {
        const row = data[0];
        foundTarget = {
          isRealPlayer: true,
          user_id: row.user_id,
          username: `Don ${row.username}`,
          level: row.level || 1,
          base_level: row.base_level || 1,
          base_defense: Number(row.base_defense || 35),
          lootable_dirty: Number(row.lootable_dirty || 0),
          lootable_vault: Number(row.lootable_vault || 0),
          scoutedAt: Date.now()
        };
        raidSeenIds.push(row.user_id);
        if (raidSeenIds.length > 12) raidSeenIds.shift();
      }
    } catch (err) {
      console.error("Sefer hedef arama hatası:", err);
    }
  }

  if (!foundTarget) {
    foundTarget = generateNpcBaseTarget();
  }

  gameState.activeRaidTarget = foundTarget;
  saveGame();
  raidSelectedArmy = clampSelectedArmyToReady(raidSelectedArmy);
  if (getRaidArmyStats(raidSelectedArmy).totalCount === 0) {
    raidSelectedArmy = buildDefaultSelectedArmy();
  }
  isRaidBusy = false;
  renderRaidTargetView();
}

function renderRaidTargetView() {
  const body = document.getElementById("raid-modal-body");
  const t = getActiveRaidTarget();
  if (!body || !t) return;

  raidSelectedArmy = clampSelectedArmyToReady(raidSelectedArmy);
  const readyStats = getRaidArmyStats(gameState.raidArmy);
  const selStats = getRaidArmyStats(raidSelectedArmy);

  const ratio = selStats.totalAttack / Math.max(1, t.base_defense);
  let riskText = selStats.totalCount === 0 ? "Asker Seçilmedi" : "Zorlu Hedef";
  let riskClass = "text-crimson-400 bg-crimson-950/80 border-crimson-700/60";
  if (selStats.totalCount > 0 && ratio >= 1.3) {
    riskText = "Yüksek Zafer Şansı (3★ Adayı)";
    riskClass = "text-emerald-400 bg-emerald-950/80 border-emerald-700/60";
  } else if (selStats.totalCount > 0 && ratio >= 0.95) {
    riskText = "Dengeli Çatışma (1–2★)";
    riskClass = "text-amber-300 bg-amber-950/80 border-amber-700/60";
  }

  const totalLoot = t.lootable_dirty + t.lootable_vault;
  const scoutCost = getRaidScoutCost();
  const canAttack = readyStats.totalCount > 0 && selStats.totalCount > 0 && gameState.stamina >= 1 && gameState.health >= 25;
  const shieldWarn = hasActiveShield()
    ? `<div class="bg-amber-950/50 border border-amber-600/50 rounded-xl p-2.5 text-[11px] text-amber-200 flex items-center gap-2"><i class="fa-solid fa-shield-halved text-gold-400"></i><span>Dikkat: Aktif kalkanın (<strong>${formatDuration(getShieldRemainingSec())}</strong>) saldırı yaptığında düşecektir!</span></div>`
    : "";

  const troopRowsHtml = (typeof RAID_TROOPS_DATA !== "undefined" ? RAID_TROOPS_DATA : []).map(tr => {
    const owned = (gameState.raidArmy && gameState.raidArmy[tr.id]) || 0;
    if (owned <= 0) return "";
    const chosen = (raidSelectedArmy && raidSelectedArmy[tr.id]) || 0;
    return `
      <div class="flex items-center justify-between gap-2 bg-noir-900/90 border ${chosen > 0 ? "border-crimson-600/45" : "border-noir-800"} rounded-lg px-2.5 py-2 text-xs">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-7 h-7 rounded-lg bg-noir-950 border border-noir-700 flex items-center justify-center text-crimson-400 text-xs flex-shrink-0">
            <i class="fa-solid ${tr.icon}"></i>
          </span>
          <div class="min-w-0">
            <div class="font-bold text-white truncate">${tr.name}</div>
            <div class="text-[10px] text-zinc-400">Saldırı: <strong class="text-crimson-300">${chosen * tr.attack}</strong> (${tr.attack}/birlik)</div>
          </div>
        </div>
        <div class="flex items-center gap-1 flex-shrink-0">
          <button onclick="adjustRaidTroopSelection('${tr.id}', -5)" ${chosen <= 0 ? "disabled" : ""} class="px-2 py-1.5 min-h-[32px] rounded bg-noir-950 hover:bg-noir-800 border border-noir-700 disabled:opacity-35 text-[11px] font-bold text-zinc-300">-5</button>
          <button onclick="adjustRaidTroopSelection('${tr.id}', -1)" ${chosen <= 0 ? "disabled" : ""} class="w-8 h-8 rounded bg-noir-950 hover:bg-noir-800 border border-noir-700 disabled:opacity-35 text-xs font-black text-zinc-200">-</button>
          <span class="font-mono text-xs font-black text-white w-12 text-center">${chosen}/${owned}</span>
          <button onclick="adjustRaidTroopSelection('${tr.id}', 1)" ${chosen >= owned ? "disabled" : ""} class="w-8 h-8 rounded bg-noir-950 hover:bg-noir-800 border border-noir-700 disabled:opacity-35 text-xs font-black text-zinc-200">+</button>
          <button onclick="adjustRaidTroopSelection('${tr.id}', 5)" ${chosen >= owned ? "disabled" : ""} class="px-2 py-1.5 min-h-[32px] rounded bg-noir-950 hover:bg-noir-800 border border-noir-700 disabled:opacity-35 text-[11px] font-bold text-zinc-300">+5</button>
        </div>
      </div>
    `;
  }).join("");

  let attackBtnText = `Baskın Düzenle (${selStats.totalCount} Asker • 1 Day.)`;
  if (readyStats.totalCount <= 0) attackBtnText = "Kışlada Asker Yok";
  else if (selStats.totalCount <= 0) attackBtnText = "Asker Seçilmedi";
  else if (gameState.health < 25) attackBtnText = "Can Yetersiz (<25 HP)";
  else if (gameState.stamina < 1) attackBtnText = "Dayanıklılık Yok";

  body.innerHTML = `
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2 bg-noir-950/90 border ${t.isRealPlayer ? "border-crimson-600/60" : "border-amber-600/40"} rounded-2xl p-4">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 rounded-xl bg-noir-900 border border-gold-500/50 flex items-center justify-center text-2xl ${t.isRealPlayer ? "text-crimson-400" : "text-amber-400"}">
            <i class="fa-solid ${t.isRealPlayer ? "fa-chess-rook" : "fa-ghost"}"></i>
          </div>
          <div>
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-[10px] font-black uppercase px-2 py-0.5 rounded ${t.isRealPlayer ? "bg-crimson-600 text-white" : "bg-noir-800 text-zinc-300 border border-noir-700"}">
                ${t.isRealPlayer ? "Gerçek Oyuncu Üssü" : "Hayalet Baron Üssü (NPC)"}
              </span>
              <span class="text-[10px] font-bold text-gold-400">Komuta Sv.${t.base_level} • Oyuncu Sv.${t.level}</span>
            </div>
            <h4 class="font-mafia text-lg font-black text-white mt-0.5">${escapeHtml(t.username)}</h4>
          </div>
        </div>
        <span class="text-[11px] font-extrabold px-2.5 py-1 rounded-lg border ${riskClass}">${riskText}</span>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
        <div class="bg-noir-950/90 border border-noir-800 rounded-xl p-3">
          <span class="text-[10px] text-zinc-400 block">Hedef Üs Savunması</span>
          <strong class="text-sky-400 text-base"><i class="fa-solid fa-shield-halved mr-1"></i>${t.base_defense.toLocaleString()}</strong>
          <span class="block text-[10px] text-zinc-500 mt-0.5">Seçili Ordu: <strong class="text-crimson-300">${selStats.totalAttack.toLocaleString()}</strong></span>
        </div>
        <div class="bg-noir-950/90 border border-emerald-800/50 rounded-xl p-3">
          <span class="text-[10px] text-zinc-400 block">Çalınabilir Kirli Para</span>
          <strong class="text-emerald-400 text-base">${formatMoney(t.lootable_dirty)}</strong>
          <span class="block text-[10px] text-zinc-500 mt-0.5">Aklanmamış nakit</span>
        </div>
        <div class="col-span-2 sm:col-span-1 bg-noir-950/90 border border-amber-800/50 rounded-xl p-3">
          <span class="text-[10px] text-zinc-400 block">Toplanmamış Haraç</span>
          <strong class="text-gold-400 text-base">${formatMoney(t.lootable_vault)}</strong>
          <span class="block text-[10px] text-zinc-500 mt-0.5">Toplam Havuz: <strong>${formatMoney(totalLoot)}</strong></span>
        </div>
      </div>

      <div class="bg-noir-950/90 border border-crimson-700/40 rounded-xl p-3 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="text-xs font-extrabold text-white"><i class="fa-solid fa-person-military-rifle text-crimson-400 mr-1.5"></i>Baskın Ordusu Seçimi</span>
            <span class="block text-[10px] text-zinc-400">Seçili: <strong class="text-white">${selStats.totalCount}</strong> asker • Saldırı Gücü: <strong class="text-crimson-400">${selStats.totalAttack.toLocaleString()}</strong></span>
          </div>
          <div class="flex items-center gap-1.5">
            <button onclick="setAllRaidTroopsSelected(true)" class="px-2 py-1 rounded-lg bg-crimson-950/80 hover:bg-crimson-900 border border-crimson-700/50 text-[10px] font-bold text-crimson-200">Tümü</button>
            <button onclick="setAllRaidTroopsSelected(false)" class="px-2 py-1 rounded-lg bg-noir-900 hover:bg-noir-800 border border-noir-700 text-[10px] font-bold text-zinc-300">Sıfırla</button>
          </div>
        </div>
        ${readyStats.totalCount > 0 ? `
          <div class="space-y-1.5 max-h-44 overflow-y-auto pr-1">${troopRowsHtml}</div>
        ` : `
          <div class="text-center py-3 text-xs text-crimson-300">Kışlada hazır askerin kalmadı. Üs ekranından yeni birlik eğitmelisin.</div>
        `}
      </div>

      <div class="bg-noir-950/80 border border-noir-800 rounded-xl p-3 text-[10px] sm:text-[11px] text-zinc-300 grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center">
        <div><strong class="text-gold-400">★★★ 3★</strong><span class="block text-zinc-400">%100 Yağma • %30 Kayıp</span></div>
        <div><strong class="text-gold-400">★★ 2★</strong><span class="block text-zinc-400">%65 Yağma • %55 Kayıp</span></div>
        <div><strong class="text-gold-400">★ 1★</strong><span class="block text-zinc-400">%35 Yağma • %80 Kayıp</span></div>
        <div><strong class="text-crimson-400">0★ Yenilgi</strong><span class="block text-zinc-400">%0 Yağma • %100 Kayıp</span></div>
      </div>

      ${shieldWarn}

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        <button onclick="searchNextRaidTarget(true)" ${gameState.cash < scoutCost ? "disabled" : ""} class="py-3 px-4 rounded-xl bg-noir-850 hover:bg-noir-800 border border-gold-500/40 disabled:opacity-40 text-gold-400 font-extrabold text-xs transition-all flex items-center justify-center gap-2">
          <i class="fa-solid fa-forward"></i> Sonraki Hedef (${formatMoney(scoutCost)})
        </button>
        <button onclick="executeBaseRaid()" ${!canAttack ? "disabled" : ""} class="py-3 px-4 rounded-xl bg-gradient-to-r from-crimson-700 to-red-600 hover:from-crimson-600 hover:to-red-500 disabled:opacity-40 text-white font-extrabold text-xs sm:text-sm shadow-lg transition-all flex items-center justify-center gap-2">
          <i class="fa-solid fa-crosshairs"></i> ${attackBtnText}
        </button>
      </div>
    </div>
  `;
}

async function executeBaseRaid() {
  const t = getActiveRaidTarget();
  if (isRaidBusy || !t) return;
  if (guardNotWorking()) return;
  if (typeof ensureBaseState === "function") ensureBaseState();

  const readyCount = typeof getTotalReadyTroops === "function" ? getTotalReadyTroops() : 0;
  if (readyCount <= 0) {
    showBanner("Baskın Ordun Yok!", "Sefere çıkmak için kışlada hazır askerin olmalı!", "danger");
    return;
  }

  const sentArmy = clampSelectedArmyToReady(raidSelectedArmy);
  const selStats = getRaidArmyStats(sentArmy);
  if (selStats.totalCount <= 0) {
    showBanner("Asker Seçilmedi!", "Baskını başlatmak için en az <strong>1 asker</strong> seçmelisin.", "danger");
    return;
  }

  if (gameState.stamina < 1) {
    showBanner("Yetersiz Dayanıklılık!", "Üs baskını için en az <strong>1 Dayanıklılık</strong> gerekiyor.", "danger");
    return;
  }
  if (gameState.health < 25) {
    showBanner("Ağır Yaralısın!", "Baskına çıkmak için en az <strong>25 HP</strong> canın olmalı.", "danger");
    return;
  }

  isRaidBusy = true;
  const wasRevenge = Boolean(revengeRaidTarget);

  // 30 dakikadan eski gerçek oyuncu hedefinde saldırı öncesi kalkan tazeliği kontrolü
  if (t.isRealPlayer && t.user_id && t.scoutedAt && (Date.now() - t.scoutedAt > 30 * 60 * 1000) && supabaseClient && currentAuthUser) {
    try {
      const { data, error } = await supabaseClient.rpc("get_raid_target_by_id", { p_target_id: t.user_id });
      if (!error && Array.isArray(data) && data.length > 0) {
        const fresh = data[0];
        if (fresh.is_shielded) {
          if (wasRevenge) revengeRaidTarget = null;
          else gameState.activeRaidTarget = null;
          isRaidBusy = false;
          saveGame();
          closeRaidModal();
          showBanner("Hedef Kalkan Aldı!", `<strong>${escapeHtml(t.username)}</strong> bu süre içinde kalkan korumasına geçti. Dayanıklılık ve asker harcanmadı, yeni hedef arayabilirsin.`, "info");
          return;
        }
        t.base_defense = Number(fresh.base_defense || t.base_defense);
        t.lootable_dirty = Number(fresh.lootable_dirty || 0);
        t.lootable_vault = Number(fresh.lootable_vault || 0);
        t.scoutedAt = Date.now();
      }
    } catch (err) {}
  }

  gameState.stamina -= 1;

  // Saldırı yapan oyuncunun kendi kalkanı düşer
  if (hasActiveShield()) {
    gameState.shieldUntil = 0;
  }

  const pb = getPassiveBonuses();
  const cb = getCouncilBonuses();

  // Saldırı gücü oyuncunun seçtiği baskın birliklerinden hesaplanır
  const atkRoll = selStats.totalAttack * (0.88 + Math.random() * 0.24);
  const defRoll = t.base_defense * (0.90 + Math.random() * 0.20);
  const ratio = atkRoll / Math.max(1, defRoll);

  let stars = 0;
  let lootShare = 0;
  let lossRate = 1.0;
  let rawHpLoss = 16;

  if (ratio >= 1.32) {
    stars = 3;
    lootShare = 1.0;
    lossRate = 0.30;
    rawHpLoss = 5;
  } else if (ratio >= 1.05) {
    stars = 2;
    lootShare = 0.65;
    lossRate = 0.55;
    rawHpLoss = 9;
  } else if (ratio >= 0.85) {
    stars = 1;
    lootShare = 0.35;
    lossRate = 0.80;
    rawHpLoss = 13;
  } else {
    stars = 0;
    lootShare = 0;
    lossRate = 1.00;
    rawHpLoss = 20;
  }

  const casualties = applyRaidCasualties(sentArmy, lossRate);
  raidSelectedArmy = buildDefaultSelectedArmy();

  // Saldırı tamamlandığı için hedefi tüket (normal hedefse kalıcı hedefi temizle)
  if (wasRevenge) {
    revengeRaidTarget = null;
  } else {
    gameState.activeRaidTarget = null;
  }

  const hpLoss = Math.min(Math.max(0, gameState.health - 1), Math.max(2, Math.floor(rawHpLoss * (1 - cb.damageReduction))));
  gameState.health = Math.max(1, gameState.health - hpLoss);

  let stolenDirty = 0;
  let stolenVault = 0;
  let xpGain = 0;

  if (stars > 0) {
    stolenDirty = Math.floor(t.lootable_dirty * lootShare);
    stolenVault = Math.floor(t.lootable_vault * lootShare);
    const bonusMult = Math.min(1.5, pb.warLootMult);
    const totalStolen = Math.floor((stolenDirty + stolenVault) * bonusMult);

    gameState.cash += totalStolen;
    recordCashEarned(totalStolen);
    gameState.wins += 1;
    xpGain = Math.floor((14 + t.base_level * 12) * stars);
    gainXp(xpGain);
    trackContractProgress("wins", 1);
    trackContractProgress("cash", totalStolen);
    addWantedHeat(8);
    SoundFX.playGun();
    spawnFloatingText("hud-cash", `+${formatMoney(totalStolen)} Kirli`, "text-emerald-400");

    // Gerçek oyuncuysa Supabase'e baskını işle (kurbana 8 saat kalkan tanımlanır)
    if (t.isRealPlayer && t.user_id && supabaseClient && currentAuthUser) {
      try {
        await supabaseClient.rpc("record_raid_result", {
          p_defender_id: t.user_id,
          p_attacker_name: gameState.name || getDisplayUsername(currentAuthUser),
          p_stars: stars,
          p_loot_dirty: stolenDirty,
          p_loot_vault: stolenVault
        });
      } catch (err) {
        console.error("Baskın kaydı gönderilemedi:", err);
      }
    }

    pushRaidHistory({
      direction: "attack",
      targetId: t.user_id,
      targetName: t.username,
      isRealPlayer: t.isRealPlayer,
      stars,
      totalLoot: totalStolen,
      sentTroops: casualties.totalSent,
      lostTroops: casualties.totalLost,
      time: Date.now()
    });

    addLog(`Üs Baskını (${t.username}): ${stars}★ Zafer! +${formatMoney(totalStolen)} Kirli Para yağmalandı (Kayıp: ${casualties.totalLost}/${casualties.totalSent} asker, -${hpLoss} HP).`, "gold");
    renderRaidResultView(t, stars, totalStolen, xpGain, hpLoss, casualties);
  } else {
    SoundFX.playFail();
    addWantedHeat(6);
    if (t.isRealPlayer && t.user_id && supabaseClient && currentAuthUser) {
      try {
        await supabaseClient.rpc("record_raid_result", {
          p_defender_id: t.user_id,
          p_attacker_name: gameState.name || getDisplayUsername(currentAuthUser),
          p_stars: 0,
          p_loot_dirty: 0,
          p_loot_vault: 0
        });
      } catch (err) {}
    }

    pushRaidHistory({
      direction: "attack",
      targetId: t.user_id,
      targetName: t.username,
      isRealPlayer: t.isRealPlayer,
      stars: 0,
      totalLoot: 0,
      sentTroops: casualties.totalSent,
      lostTroops: casualties.totalLost,
      time: Date.now()
    });

    addLog(`Üs Baskını Başarısız (${t.username}): Savunma hattı aşılamadı (Kayıp: ${casualties.totalLost}/${casualties.totalSent} asker, -${hpLoss} HP).`, "danger");
    renderRaidResultView(t, 0, 0, 0, hpLoss, casualties);
  }

  isRaidBusy = false;
  saveGame(true);
  updateUI();
}

function renderRaidResultView(target, stars, totalStolen, xpGain, hpLoss, casualties) {
  const body = document.getElementById("raid-modal-body");
  if (!body) return;
  const starIcons = [1, 2, 3].map(i =>
    `<i class="fa-solid fa-star text-2xl ${i <= stars ? "text-gold-400 drop-shadow" : "text-zinc-700"}"></i>`
  ).join(" ");

  const win = stars > 0;
  const scoutCost = getRaidScoutCost();
  const remainingArmy = typeof getTotalReadyTroops === "function" ? getTotalReadyTroops() : 0;
  const canSearchNext = remainingArmy > 0 && gameState.cash >= scoutCost;

  const casDetailsHtml = casualties && Array.isArray(casualties.details)
    ? casualties.details.map(d => `
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-noir-900 border border-noir-800 text-[10px]">
          <i class="fa-solid ${d.troop.icon} text-crimson-400"></i>
          <span class="text-zinc-200">${d.troop.name}:</span>
          <strong class="text-crimson-400">-${d.lost}</strong>
          <span class="text-zinc-500">(${d.survived} döndü)</span>
        </span>
      `).join("")
    : "";

  body.innerHTML = `
    <div class="text-center space-y-4">
      <div class="space-y-2">
        <div class="flex items-center justify-center gap-2">${starIcons}</div>
        <h4 class="font-mafia text-2xl font-black ${win ? "text-emerald-400" : "text-crimson-400"}">
          ${win ? `BASKIN BAŞARILI! (${stars}★)` : "BASKIN PÜSKÜRTÜLDÜ!"}
        </h4>
        <p class="text-xs text-zinc-300">${escapeHtml(target.username)} • Komuta Sv.${target.base_level}</p>
      </div>

      <div class="bg-noir-950/95 border ${win ? "border-emerald-700/60" : "border-crimson-700/60"} rounded-xl p-4 space-y-2 text-xs">
        <div class="flex justify-between py-1 border-b border-noir-800">
          <span class="text-zinc-400">Yağmalanan Kirli Para</span>
          <strong class="${win ? "text-emerald-400 text-sm" : "text-zinc-500"}">+${formatMoney(totalStolen)}</strong>
        </div>
        <div class="flex justify-between py-1 border-b border-noir-800">
          <span class="text-zinc-400">Kazanılan XP</span>
          <strong class="text-sky-400">+${xpGain} XP</strong>
        </div>
        <div class="flex justify-between py-1 border-b border-noir-800">
          <span class="text-zinc-400">Asker Kaybı (%${casualties ? casualties.lossPct : 0})</span>
          <strong class="text-crimson-400">-${casualties ? casualties.totalLost : 0} / ${casualties ? casualties.totalSent : 0} Asker (${casualties ? casualties.totalSurvived : 0} döndü)</strong>
        </div>
        <div class="flex justify-between py-1">
          <span class="text-zinc-400">Alınan Hasar</span>
          <strong class="text-crimson-400">-${hpLoss} HP</strong>
        </div>
        ${casDetailsHtml ? `<div class="flex flex-wrap justify-center gap-1.5 pt-2 border-t border-noir-800">${casDetailsHtml}</div>` : ""}
      </div>

      ${win ? `<p class="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-700/40 rounded-lg p-2.5"><i class="fa-solid fa-circle-info mr-1"></i>Yağmalanan <strong>${formatMoney(totalStolen)}</strong> Kirli Parana eklendi. Başkası yağmalamadan Üssünde aklamayı unutma!</p>` : ""}

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        <button onclick="closeRaidModal()" class="py-3 rounded-xl bg-noir-850 hover:bg-noir-800 border border-noir-700 text-zinc-200 font-bold text-xs">
          Üsse Dön
        </button>
        <button onclick="searchNextRaidTarget(true)" ${!canSearchNext ? "disabled" : ""} class="py-3 rounded-xl bg-gradient-to-r from-gold-600 to-amber-500 hover:from-gold-500 hover:to-amber-400 disabled:opacity-40 text-noir-950 font-extrabold text-xs shadow">
          <i class="fa-solid fa-radar mr-1"></i> ${remainingArmy <= 0 ? "Kışlada Asker Kalmadı" : `Yeni Hedef Ara (${formatMoney(scoutCost)})`}
        </button>
      </div>
    </div>
  `;
}

function pushRaidHistory(entry) {
  if (!Array.isArray(gameState.raidHistory)) gameState.raidHistory = [];
  gameState.raidHistory.unshift(entry);
  if (gameState.raidHistory.length > 15) gameState.raidHistory.pop();
}

// ==========================================
// GELEN BASKINLARI KONTROL ET (SAVUNMA RAPORU)
// ==========================================
async function checkIncomingRaids() {
  if (!supabaseClient || !currentAuthUser) return;
  try {
    const { data, error } = await supabaseClient.rpc("claim_incoming_raids");
    if (error || !Array.isArray(data) || data.length === 0) return;

    let totalLostDirty = 0;
    let totalLostVault = 0;
    let latestHitMs = 0;

    for (const r of data) {
      const lostDirty = Math.min(gameState.cash || 0, Number(r.loot_dirty || 0));
      const lostVault = Math.min(gameState.vaultCash || 0, Number(r.loot_vault || 0));
      gameState.cash = Math.max(0, (gameState.cash || 0) - lostDirty);
      gameState.vaultCash = Math.max(0, (gameState.vaultCash || 0) - lostVault);
      totalLostDirty += lostDirty;
      totalLostVault += lostVault;

      const hitMs = r.created_at ? new Date(r.created_at).getTime() : Date.now();
      if (r.stars > 0 && hitMs > latestHitMs) latestHitMs = hitMs;

      pushRaidHistory({
        direction: "defense",
        attackerId: r.attacker_id,
        attackerName: r.attacker_name,
        stars: r.stars,
        lostDirty,
        lostVault,
        totalLoot: lostDirty + lostVault,
        time: hitMs
      });

      addLog(
        r.stars > 0
          ? `ÜSSÜN BASILDI! Don ${r.attacker_name} (${r.stars}★) ${formatMoney(lostDirty + lostVault)} yağmaladı!`
          : `SAVUNMA BAŞARILI! Don ${r.attacker_name} üssünü basmaya çalıştı ama püskürtüldü!`,
        r.stars > 0 ? "danger" : "success"
      );
    }

    if (latestHitMs > 0) {
      const shieldEnd = latestHitMs + 8 * 3600 * 1000;
      if (shieldEnd > (gameState.shieldUntil || 0)) {
        gameState.shieldUntil = shieldEnd;
      }
    }

    const grandLost = totalLostDirty + totalLostVault;
    if (grandLost > 0) {
      showBanner(
        "🚨 Sen Yokken Üssün Basıldı!",
        `<strong>${data.length} baskın</strong> raporun var. Toplam <strong class="text-crimson-400">-${formatMoney(grandLost)}</strong> aklanmamış paran yağmalandı. Üssüne <strong>8 saatlik Kalkan</strong> aktif edildi! <button onclick="openRaidLogModal()" class="underline text-gold-400 font-bold ml-1">Raporu Gör / İntikam Al →</button>`,
        "danger"
      );
    } else {
      showBanner(
        "🛡️ Üs Savunman Geçit Vermedi!",
        `Sen yokken <strong>${data.length} rakip</strong> üssüne saldırdı ancak savunmanı aşamadı!`,
        "success"
      );
    }
  } catch (err) {
    console.error("Gelen baskın kontrol hatası:", err);
  }
}

function openRaidLogModal() {
  const modal = document.getElementById("modal-raid-log");
  const listEl = document.getElementById("raid-log-list");
  if (!modal || !listEl) return;

  const history = Array.isArray(gameState.raidHistory) ? gameState.raidHistory : [];
  if (history.length === 0) {
    listEl.innerHTML = `<div class="text-center py-8 text-xs text-zinc-500">Henüz sefer veya savunma kaydı bulunmuyor. Üssünden ilk seferini başlat!</div>`;
  } else {
    listEl.innerHTML = history.map(h => {
      const isDef = h.direction === "defense";
      const dStr = new Date(h.time || Date.now()).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
      const starsStr = "★".repeat(h.stars || 0) + "☆".repeat(3 - (h.stars || 0));
      const canRevenge = isDef && h.attackerId && currentAuthUser;
      return `
        <div class="bg-noir-950/90 border ${isDef ? (h.stars > 0 ? "border-crimson-700/60" : "border-emerald-700/50") : "border-gold-500/35"} rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div>
            <div class="flex items-center gap-2">
              <span class="text-[10px] font-black uppercase px-1.5 py-0.5 rounded ${isDef ? "bg-crimson-950 text-crimson-300" : "bg-amber-950 text-gold-400"}">
                ${isDef ? "Savunma" : "Sefer"}
              </span>
              <strong class="text-white">${escapeHtml(isDef ? `Don ${h.attackerName}` : h.targetName)}</strong>
              <span class="text-gold-400 font-mono">${starsStr}</span>
            </div>
            <div class="text-[11px] text-zinc-400 mt-1">
              ${isDef
                ? (h.totalLoot > 0 ? `Kaybedilen: <strong class="text-crimson-400">-${formatMoney(h.totalLoot)}</strong>` : `<strong class="text-emerald-400">Saldırı Püskürtüldü ($0 Kayıp)</strong>`)
                : (h.totalLoot > 0 ? `Yağmalanan: <strong class="text-emerald-400">+${formatMoney(h.totalLoot)} Kirli Para</strong>` : `<strong class="text-crimson-400">Başarısız Baskın</strong>`) + (typeof h.lostTroops === "number" ? ` • Kayıp: <strong class="text-crimson-300">${h.lostTroops}/${h.sentTroops || h.lostTroops} Asker</strong>` : "")
              }
              <span class="text-zinc-500 ml-2">• ${dStr}</span>
            </div>
          </div>
          ${canRevenge ? `
            <button onclick="startRevengeRaid('${h.attackerId}')" class="px-3 py-1.5 rounded-lg bg-crimson-700 hover:bg-crimson-600 text-white font-extrabold text-[11px] whitespace-nowrap self-start sm:self-auto">
              <i class="fa-solid fa-fire mr-1"></i> İntikam Al
            </button>
          ` : ""}
        </div>
      `;
    }).join("");
  }

  modal.classList.remove("hidden");
}

async function startRevengeRaid(targetUserId) {
  if (!supabaseClient || !currentAuthUser || guardNotWorking()) return;
  if (typeof ensureBaseState === "function") ensureBaseState();
  const readyCount = typeof getTotalReadyTroops === "function" ? getTotalReadyTroops() : 0;
  if (readyCount <= 0) {
    showBanner("Baskın Ordun Yok!", "İntikam baskınına çıkmak için önce <strong>Yeraltı Kışlası</strong>'ndan asker eğitmelisin!", "danger");
    return;
  }
  closeModal("modal-raid-log");
  try {
    const { data, error } = await supabaseClient.rpc("get_raid_target_by_id", { p_target_id: targetUserId });
    if (error || !Array.isArray(data) || data.length === 0) {
      showBanner("Hedef Bulunamadı", "Bu oyuncunun üssüne şu an ulaşılamıyor.", "danger");
      return;
    }
    const row = data[0];
    if (row.is_shielded) {
      showBanner("Kalkan Aktif!", `<strong>Don ${escapeHtml(row.username)}</strong> şu an kalkan koruması altında. Daha sonra tekrar dene!`, "info");
      return;
    }
    revengeRaidTarget = {
      isRealPlayer: true,
      user_id: row.user_id,
      username: `Don ${row.username} (İNTİKAM)`,
      level: row.level || 1,
      base_level: row.base_level || 1,
      base_defense: Number(row.base_defense || 35),
      lootable_dirty: Number(row.lootable_dirty || 0),
      lootable_vault: Number(row.lootable_vault || 0)
    };
    raidSelectedArmy = buildDefaultSelectedArmy();
    document.getElementById("modal-raid").classList.remove("hidden");
    renderRaidTargetView();
  } catch (err) {
    showBanner("Bağlantı Hatası", "İntikam hedefi yüklenemedi.", "danger");
  }
}