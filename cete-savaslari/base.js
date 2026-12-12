// ==========================================
// 1. AŞAMA: SÜRELİ ÜS (BASE) & KARA PARA AKLAMA MOTORU (base.js)
// ==========================================

function formatDuration(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) {
    return `${h}sa ${String(m).padStart(2, "0")}dk ${String(rem).padStart(2, "0")}sn`;
  }
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function ensureBaseState(parsed) {
  // Her oyuncunun başlangıçtan itibaren Lv.1 Ana Üssü ve Aklama Merkezi olur
  gameState.hqBuilt = true;
  if (!gameState.hqBuildings || typeof gameState.hqBuildings !== "object") {
    gameState.hqBuildings = {};
  }
gameState.shieldUntil = (parsed && parsed.shieldUntil) || gameState.shieldUntil || 0;
  gameState.raidHistory = (parsed && Array.isArray(parsed.raidHistory)) ? parsed.raidHistory : (gameState.raidHistory || []);
  gameState.hqBuildings.b_command = Math.max(1, gameState.hqBuildings.b_command || 1);
  gameState.hqBuildings.b_laundry = Math.max(1, gameState.hqBuildings.b_laundry || 1);
  gameState.hqBuildings.b_barracks = Math.max(1, gameState.hqBuildings.b_barracks || 1);
  gameState.hqBuildings.b_vault = gameState.hqBuildings.b_vault || 0;
  gameState.hqBuildings.b_defense_wall = gameState.hqBuildings.b_defense_wall || 0;
  gameState.hqBuildings.b_armory = gameState.hqBuildings.b_armory || 0;
  gameState.hqBuildings.b_heist_room = gameState.hqBuildings.b_heist_room || 0;
  gameState.hqBuildings.b_logistics = gameState.hqBuildings.b_logistics || 0;

  if (parsed && parsed.hqUpgrade && parsed.hqUpgrade.bldId) {
    gameState.hqUpgrade = parsed.hqUpgrade;
  } else if (typeof gameState.hqUpgrade === "undefined") {
    gameState.hqUpgrade = null;
  }
  if (gameState.hqUpgrade && typeof gameState.hqUpgrade === "object") {
    const up = gameState.hqUpgrade;
    const totalSec = Math.max(1, Number(up.totalSec) || 60);
    const startedAt = Number(up.startedAt);
    let endsAt = Number(up.endsAt);
    if (!Number.isFinite(endsAt)) {
      endsAt = Number.isFinite(startedAt) ? startedAt + totalSec * 1000 : Date.now();
    }
    up.totalSec = totalSec;
    up.startedAt = Number.isFinite(startedAt) ? startedAt : Math.max(0, endsAt - totalSec * 1000);
    up.endsAt = endsAt;
  }

  if (parsed && parsed.activeLaunder && Number(parsed.activeLaunder.grossAmount) > 0) {
    gameState.activeLaunder = parsed.activeLaunder;
  } else if (typeof gameState.activeLaunder === "undefined") {
    gameState.activeLaunder = null;
  }
  if (gameState.activeLaunder && typeof gameState.activeLaunder === "object") {
    const ln = gameState.activeLaunder;
    const gross = Math.max(0, Math.floor(Number(ln.grossAmount) || 0));
    const net = Math.max(1, Math.floor(Number(ln.netAmount) || gross));
    const totalSec = Math.max(1, Number(ln.totalSec) || 30);
    const startedAt = Number(ln.startedAt);
    let endsAt = Number(ln.endsAt);
    if (!Number.isFinite(endsAt)) {
      endsAt = Number.isFinite(startedAt) ? startedAt + totalSec * 1000 : Date.now();
    }
    ln.grossAmount = gross;
    ln.netAmount = net;
    ln.feeAmount = Math.max(0, Math.floor(Number(ln.feeAmount) || (gross - net)));
    ln.totalSec = totalSec;
    ln.startedAt = Number.isFinite(startedAt) ? startedAt : Math.max(0, endsAt - totalSec * 1000);
    ln.endsAt = endsAt;
  }

  // Baskın ordusu, eğitim kuyruğu ve kalıcı sefer hedefi (eski kayıt uyumlu)
  const rawArmy = (parsed && parsed.raidArmy && typeof parsed.raidArmy === "object")
    ? parsed.raidArmy
    : (gameState.raidArmy && typeof gameState.raidArmy === "object" ? gameState.raidArmy : {});
  const cleanArmy = {};
  if (typeof RAID_TROOPS_DATA !== "undefined") {
    RAID_TROOPS_DATA.forEach(t => {
      const cnt = Math.max(0, Math.floor(Number(rawArmy[t.id] || 0)));
      if (cnt > 0) cleanArmy[t.id] = cnt;
    });
  }
  gameState.raidArmy = cleanArmy;

  const rawQueue = (parsed && Array.isArray(parsed.armyQueue))
    ? parsed.armyQueue
    : (Array.isArray(gameState.armyQueue) ? gameState.armyQueue : []);
  gameState.armyQueue = rawQueue.filter(q =>
    q && typeof q.troopId === "string" &&
    (typeof RAID_TROOPS_DATA === "undefined" || RAID_TROOPS_DATA.some(t => t.id === q.troopId))
  );
  if (gameState.armyQueue.length > 0) {
    const first = gameState.armyQueue[0];
    const tDef = typeof RAID_TROOPS_DATA !== "undefined" ? RAID_TROOPS_DATA.find(t => t.id === first.troopId) : null;
    const sec = Math.max(1, Math.floor(Number(first.unitSec) || (tDef ? tDef.trainSec : 20)));
    const parsedEnd = Number(first.endsAt);
    first.unitSec = sec;
    if (!Number.isFinite(parsedEnd) || parsedEnd <= 0) {
      const now = Date.now();
      first.startedAt = now;
      first.endsAt = now + sec * 1000;
    } else {
      first.endsAt = parsedEnd;
    }
  }

  if (parsed && parsed.activeRaidTarget && typeof parsed.activeRaidTarget === "object") {
    gameState.activeRaidTarget = parsed.activeRaidTarget;
  } else if (typeof gameState.activeRaidTarget === "undefined") {
    gameState.activeRaidTarget = null;
  }
}

// ==========================================
// ÜS BİNA MALİYET, SÜRE & BELEDİYE KİLİDİ
// ==========================================
function getHqBuildingCost(bld, currentLvl) {
  const startLvl = (bld.isTownHall || bld.id === "b_laundry" || bld.id === "b_barracks") ? 1 : 0;
  const exp = Math.max(0, currentLvl - startLvl);
  return Math.floor(bld.baseCost * Math.pow(bld.costMult, exp));
}

function getHqUpgradeDurationSec(bld, currentLvl) {
  const startLvl = (bld.isTownHall || bld.id === "b_laundry" || bld.id === "b_barracks") ? 1 : 0;
  const exp = Math.max(0, currentLvl - startLvl);
  return Math.floor((bld.baseTimeSec || 90) * Math.pow(bld.timeMult || 1.9, exp));
}

function getHqBuildingMaxAllowedLvl(bld) {
  const cmdLvl = (gameState.hqBuildings && gameState.hqBuildings.b_command) || 1;
  if (bld.isTownHall) return bld.maxLvl;
  return Math.min(bld.maxLvl, cmdLvl);
}

function getTotalSpendableMoney() {
  return (gameState.cash || 0) + (gameState.bank || 0);
}

// Üs inşaatlarında önce Kirli Para, yetmezse Temiz Para (Banka) harcanır
function spendPreferDirty(cost) {
  if (getTotalSpendableMoney() < cost) return false;
  if (gameState.cash >= cost) {
    gameState.cash -= cost;
  } else {
    const rem = cost - gameState.cash;
    gameState.cash = 0;
    gameState.bank = Math.max(0, gameState.bank - rem);
  }
  return true;
}

function getBaseDefenseStats() {
  const b = gameState.hqBuildings || {};
  const cmdLvl = b.b_command || 1;
  const wallLvl = b.b_defense_wall || 0;
  const armoryLvl = b.b_armory || 0;
  const vaultLvl = b.b_vault || 0;

  const stats = calculateTotalStats();
  const wallMult = 1 + wallLvl * 0.04;
  const armyDefense = getRaidArmyStats(gameState.raidArmy).totalDefense;
  const baseDefense = Math.floor((stats.totalDefense * 0.60 + cmdLvl * 25 + wallLvl * 40 + armoryLvl * 20) * wallMult) + armyDefense;

  // Yağmalanabilir oran: Başlangıç %25, her Mahzen seviyesi -%1.5 (en az %10)
  const dirtyLootPct = Math.max(10, Number((25 - vaultLvl * 1.5).toFixed(1)));
  // Mahzen gizli koruma kotası (çalınamayan taban kirli para)
  const protectedFloor = vaultLvl > 0 ? Math.floor(80 * Math.pow(1.85, vaultLvl - 1)) : 0;
  const exposedDirty = Math.max(0, (gameState.cash || 0) - protectedFloor);
  const lootableDirty = Math.floor(exposedDirty * (dirtyLootPct / 100));
  const lootableVault = Math.floor((gameState.vaultCash || 0) * 0.40);

  return {
    baseDefense,
    armyDefense,
    dirtyLootPct,
    protectedFloor,
    lootableDirty,
    lootableVault,
    totalLootRisk: lootableDirty + lootableVault
  };
}

// ==========================================
// YERALTI KIŞLASI & BASKIN ORDUSU EĞİTİM MOTORU
// ==========================================
function getRaidTroopById(troopId) {
  if (typeof RAID_TROOPS_DATA === "undefined") return null;
  return RAID_TROOPS_DATA.find(t => t.id === troopId) || null;
}

function getBarracksLevel() {
  return Math.max(1, (gameState.hqBuildings && gameState.hqBuildings.b_barracks) || 1);
}

function getBarracksCapacity() {
  return 10 + getBarracksLevel() * 10;
}

function getRaidArmyStats(troopMap) {
  const src = troopMap && typeof troopMap === "object" ? troopMap : (gameState.raidArmy || {});
  let totalCount = 0;
  let totalSpace = 0;
  let totalAttack = 0;
  let totalDefense = 0;
  if (typeof RAID_TROOPS_DATA !== "undefined") {
    RAID_TROOPS_DATA.forEach(t => {
      const cnt = Math.max(0, Math.floor(Number(src[t.id] || 0)));
      if (cnt > 0) {
        totalCount += cnt;
        totalSpace += cnt * t.housingSpace;
        totalAttack += cnt * t.attack;
        totalDefense += cnt * t.defense;
      }
    });
  }
  return { totalCount, totalSpace, totalAttack, totalDefense };
}

function getTotalReadyTroops() {
  return getRaidArmyStats(gameState.raidArmy).totalCount;
}

function getArmyQueueStats() {
  const queue = Array.isArray(gameState.armyQueue) ? gameState.armyQueue : [];
  let queuedCount = 0;
  let queuedSpace = 0;
  let totalRemainingSec = 0;
  const now = Date.now();
  queue.forEach((item, idx) => {
    const t = getRaidTroopById(item.troopId);
    if (!t) return;
    queuedCount += 1;
    queuedSpace += t.housingSpace;
    if (idx === 0 && item.endsAt) {
      totalRemainingSec += Math.max(0, Math.ceil((item.endsAt - now) / 1000));
    } else {
      totalRemainingSec += Math.max(1, Math.floor(item.unitSec || t.trainSec));
    }
  });
  return { queuedCount, queuedSpace, totalRemainingSec };
}

function getArmyHousingUsed() {
  return getRaidArmyStats(gameState.raidArmy).totalSpace + getArmyQueueStats().queuedSpace;
}

function trainRaidTroop(troopId, qty = 1) {
  ensureBaseState();
  const troop = getRaidTroopById(troopId);
  if (!troop) return;

  const barracksLvl = getBarracksLevel();
  if (barracksLvl < troop.reqBarracksLvl) {
    showBanner(
      "Kışla Seviyesi Yetersiz!",
      `<strong>${troop.name}</strong> eğitmek için <strong>Yeraltı Kışlası Sv.${troop.reqBarracksLvl}</strong> gerekiyor.`,
      "danger"
    );
    return;
  }

  const freeSpace = Math.max(0, getBarracksCapacity() - getArmyHousingUsed());
  const maxFit = Math.floor(freeSpace / troop.housingSpace);
  if (maxFit <= 0) {
    showBanner(
      "Kışla Kapasitesi Dolu!",
      `<strong>${troop.name}</strong> için <strong>${troop.housingSpace} alan</strong> gerekiyor (Boş alan: ${freeSpace}). Yeraltı Kışlası'nı yükselt veya sefere çık!`,
      "danger"
    );
    return;
  }

  let reqQty = 1;
  if (qty === "max") {
    const maxAffordable = Math.floor(getTotalSpendableMoney() / troop.cost);
    reqQty = Math.min(maxFit, maxAffordable);
    if (reqQty <= 0) {
      showBanner("Yetersiz Bakiye!", `En az 1 adet <strong>${troop.name}</strong> için <strong>${formatMoney(troop.cost)}</strong> gerekiyor (Kirli + Temiz toplam).`, "danger");
      return;
    }
  } else {
    reqQty = Math.min(Math.max(1, Math.floor(Number(qty) || 1)), maxFit);
  }

  const totalCost = reqQty * troop.cost;
  if (getTotalSpendableMoney() < totalCost) {
    showBanner(
      "Yetersiz Bakiye!",
      `<strong>${reqQty}x ${troop.name}</strong> eğitimi için <strong>${formatMoney(totalCost)}</strong> gerekiyor (Kirli + Temiz toplam).`,
      "danger"
    );
    return;
  }

  spendPreferDirty(totalCost);
  const now = Date.now();
  for (let i = 0; i < reqQty; i++) {
    const isHead = gameState.armyQueue.length === 0;
    gameState.armyQueue.push({
      troopId: troop.id,
      unitSec: troop.trainSec,
      startedAt: isHead ? now : null,
      endsAt: isHead ? now + troop.trainSec * 1000 : null,
      costPaid: troop.cost,
      adBoosted: false
    });
  }

  SoundFX.playClick();
  addLog(`Kışla eğitimi başlatıldı: ${reqQty}x ${troop.name} (-${formatMoney(totalCost)}).`, "info");
  saveGame();
  updateUI();
}

function cancelArmyQueueItem(index) {
  ensureBaseState();
  if (!Array.isArray(gameState.armyQueue) || index < 0 || index >= gameState.armyQueue.length) return;
  const [removed] = gameState.armyQueue.splice(index, 1);
  const troop = getRaidTroopById(removed.troopId);
  const refund = Math.floor((removed.costPaid || (troop ? troop.cost : 0)) * 0.50);
  if (refund > 0) gameState.cash += refund;

  if (index === 0 && gameState.armyQueue.length > 0) {
    const next = gameState.armyQueue[0];
    const nextDef = getRaidTroopById(next.troopId);
    const sec = Math.max(1, Math.floor(next.unitSec || (nextDef ? nextDef.trainSec : 20)));
    const now = Date.now();
    next.unitSec = sec;
    next.startedAt = now;
    next.endsAt = now + sec * 1000;
  }

  SoundFX.playClick();
  addLog(`Asker eğitimi iptal edildi (${troop ? troop.name : removed.troopId}): +${formatMoney(refund)} (%50 iade).`, "info");
  showBanner("Eğitim İptal Edildi", `Maliyetin %50'si (<strong>${formatMoney(refund)}</strong>) Kirli Para olarak iade edildi.`, "info");
  saveGame();
  updateUI();
}

function cancelAllArmyQueue() {
  ensureBaseState();
  if (!Array.isArray(gameState.armyQueue) || gameState.armyQueue.length === 0) return;
  let totalPaid = 0;
  const count = gameState.armyQueue.length;
  gameState.armyQueue.forEach(item => {
    const troop = getRaidTroopById(item.troopId);
    totalPaid += item.costPaid || (troop ? troop.cost : 0);
  });
  const refund = Math.floor(totalPaid * 0.50);
  gameState.armyQueue = [];
  if (refund > 0) gameState.cash += refund;

  SoundFX.playClick();
  addLog(`Tüm kışla eğitim kuyruğu iptal edildi (${count} birlik): +${formatMoney(refund)} (%50 iade).`, "info");
  showBanner("Eğitim Kuyruğu Temizlendi", `<strong>${count} birlik</strong> iptal edildi; maliyetin %50'si (<strong>${formatMoney(refund)}</strong>) Kirli Para olarak iade edildi.`, "info");
  saveGame();
  updateUI();
}

function processArmyQueueUntil(now, silent = false) {
  if (!Array.isArray(gameState.armyQueue) || gameState.armyQueue.length === 0) {
    return { totalCompleted: 0, completedMap: {} };
  }
  if (!gameState.raidArmy || typeof gameState.raidArmy !== "object") {
    gameState.raidArmy = {};
  }

  let totalCompleted = 0;
  const completedMap = {};

  while (gameState.armyQueue.length > 0) {
    const head = gameState.armyQueue[0];
    const tDef = getRaidTroopById(head.troopId);
    if (!tDef) {
      gameState.armyQueue.shift();
      continue;
    }
    if (!head.endsAt) {
      const sec = Math.max(1, Math.floor(head.unitSec || tDef.trainSec));
      head.unitSec = sec;
      head.startedAt = now;
      head.endsAt = now + sec * 1000;
      break;
    }
    if (now < head.endsAt) {
      break;
    }

    const finishedAt = head.endsAt;
    gameState.armyQueue.shift();
    gameState.raidArmy[tDef.id] = (gameState.raidArmy[tDef.id] || 0) + 1;
    completedMap[tDef.id] = (completedMap[tDef.id] || 0) + 1;
    totalCompleted += 1;

    if (gameState.armyQueue.length > 0) {
      const next = gameState.armyQueue[0];
      const nextDef = getRaidTroopById(next.troopId);
      const nextSec = Math.max(1, Math.floor(next.unitSec || (nextDef ? nextDef.trainSec : 20)));
      next.unitSec = nextSec;
      next.startedAt = finishedAt;
      next.endsAt = finishedAt + nextSec * 1000;
    }
  }

  if (totalCompleted > 0 && !silent) {
    const summary = Object.keys(completedMap).map(id => {
      const t = getRaidTroopById(id);
      return `${completedMap[id]}x ${t ? t.name : id}`;
    }).join(", ");
    SoundFX.playCraft();
    addLog(`Kışla eğitimi tamamlandı: ${summary} göreve hazır!`, "gold");
    saveGame();
    updateUI();
  }

  return { totalCompleted, completedMap };
}

function upgradeHqBuilding(bldId) {
  ensureBaseState();
  const bld = HQ_BUILDINGS_DATA.find(b => b.id === bldId);
  if (!bld) return;

  if (gameState.hqUpgrade) {
    const activeBld = HQ_BUILDINGS_DATA.find(b => b.id === gameState.hqUpgrade.bldId);
    showBanner("İnşaat Ekibi Meşgul!", `Şu an <strong>${activeBld ? activeBld.name : "bir bina"}</strong> yükseliyor. Önce bitmesini bekle!`, "danger");
    return;
  }

  const currentLvl = (gameState.hqBuildings && gameState.hqBuildings[bldId]) || 0;
  if (currentLvl >= bld.maxLvl) return;

  const maxAllowed = getHqBuildingMaxAllowedLvl(bld);
  if (currentLvl >= maxAllowed) {
    showBanner(
      "Komuta Merkezi Seviyesi Yetersiz!",
      `<strong>${bld.name}</strong> binasını Sv.${currentLvl + 1} yapmak için önce <strong>Komuta Merkezi'ni Sv.${currentLvl + 1}</strong> yapmalısın!`,
      "danger"
    );
    return;
  }

  const cost = getHqBuildingCost(bld, currentLvl);
  if (getTotalSpendableMoney() < cost) {
    showBanner("Yetersiz Bakiye!", `<strong>${bld.name}</strong> (Sv.${currentLvl + 1}) için <strong>${formatMoney(cost)}</strong> gerekiyor (Kirli + Temiz toplam).`, "danger");
    return;
  }

  spendPreferDirty(cost);
  const durSec = getHqUpgradeDurationSec(bld, currentLvl);
  const now = Date.now();
  gameState.hqUpgrade = {
    bldId: bld.id,
    targetLvl: currentLvl + 1,
    costPaid: cost,
    startedAt: now,
    endsAt: now + durSec * 1000,
    totalSec: durSec,
    adBoosted: false
  };

  SoundFX.playCraft();
  addLog(`Üs inşaatı başladı: ${bld.name} → Sv.${currentLvl + 1} (${formatDuration(durSec)}).`, "info");
  showBanner(
    "İnşaat Başlatıldı!",
    `<strong>${bld.name}</strong> için ekipler çalışmaya başladı (<strong>Sv.${currentLvl + 1}</strong> • Süre: <strong>${formatDuration(durSec)}</strong>).`,
    "success"
  );
  saveGame();
  updateUI();
}

function cancelHqUpgrade() {
  if (!gameState.hqUpgrade) return;
  const up = gameState.hqUpgrade;
  const bld = HQ_BUILDINGS_DATA.find(b => b.id === up.bldId);
  const refund = Math.floor((up.costPaid || 0) * 0.50);
  gameState.hqUpgrade = null;
  if (refund > 0) gameState.cash += refund;
  SoundFX.playClick();
  addLog(`Üs inşaatı iptal edildi (${bld ? bld.name : "Bina"}): +${formatMoney(refund)} (%50 iade).`, "info");
  showBanner("İnşaat İptal Edildi", `Maliyetin %50'si (<strong>${formatMoney(refund)}</strong>) Kirli Para olarak iade edildi.`, "info");
  saveGame();
  updateUI();
}

function completeHqUpgrade(silent = false) {
  if (!gameState.hqUpgrade) return null;
  const up = gameState.hqUpgrade;
  const bld = HQ_BUILDINGS_DATA.find(b => b.id === up.bldId);
  gameState.hqBuildings[up.bldId] = up.targetLvl;
  gameState.hqUpgrade = null;

  if (!silent) {
    try { SoundFX.playLevelUp(); } catch (e) {}
    const extraNote = up.bldId === "b_command"
      ? ` Artık diğer binaları <strong>Sv.${up.targetLvl}</strong> yapabilir ve <strong>${getMaxFacilitySlots()} tesis</strong> kurabilirsin!`
      : "";
    addLog(`Üs inşaatı tamamlandı: ${bld ? bld.name : up.bldId} artık Seviye ${up.targetLvl}!`, "gold");
    showBanner(
      "İnşaat Tamamlandı!",
      `<strong>${bld ? bld.name : up.bldId}</strong> artık <strong>Seviye ${up.targetLvl}</strong>!${extraNote}`,
      "success"
    );
    saveGame();
    updateUI();
  }
  return { bld, targetLvl: up.targetLvl };
}

// ==========================================
// KARA PARA AKLAMA SİSTEMİ (KİRLİ → TEMİZ)
// ==========================================
function getLaunderStats() {
  const lvl = Math.max(1, (gameState.hqBuildings && gameState.hqBuildings.b_laundry) || 1);
  const pb = getPassiveBonuses();
  const cb = getCouncilBonuses();
  const lux = typeof getLuxuryStats === "function" ? getLuxuryStats() : { launderSpeedBonus: 0 };
  const respectSpeedBonus = lux.launderSpeedBonus || 0;

  // Tek seferde aklanabilecek tutar (Sv.1: $200 → Sv.10: ~$528K)
  const maxBatch = Math.floor(200 * Math.pow(2.4, lvl - 1));
  // Tam kapasite aklama süresi: Sv.1: 3dk, her seviye +3dk (ama kapasite 2.4x büyüdüğü için hız katlanır!)
  const fullBatchSec = 180 + (lvl - 1) * 180;
  const speedMult = 1 + (cb.launderSpeedBonus || 0) + respectSpeedBonus;
  // Komisyon: Pasif ağaç + Bölge 5 + Aklama Merkezi seviyesi (her seviye -%0.5, min %1)
  const feeRate = Math.max(0.01, Number((pb.bankFeeRate - (lvl - 1) * 0.005).toFixed(4)));
  const ratePerMin = Math.floor((maxBatch / (fullBatchSec / 60)) * speedMult);

  return { lvl, maxBatch, fullBatchSec, speedMult, respectSpeedBonus, feeRate, ratePerMin };
}

function calcLaunderQuote(amount) {
  const st = getLaunderStats();
  const safeAmt = Math.max(0, Math.min(Math.floor(amount || 0), st.maxBatch));
  if (safeAmt <= 0) return { gross: 0, fee: 0, net: 0, durationSec: 0, feeRate: st.feeRate };
  const fee = Math.floor(safeAmt * st.feeRate);
  const net = Math.max(1, safeAmt - fee);
  const rawSec = Math.round((safeAmt / st.maxBatch) * st.fullBatchSec);
  const durationSec = Math.max(30, Math.round(rawSec / st.speedMult));
  return { gross: safeAmt, fee, net, durationSec, feeRate: st.feeRate };
}

function setLaunderPct(pct) {
  const st = getLaunderStats();
  const maxAllowed = Math.min(gameState.cash || 0, st.maxBatch);
  const val = Math.max(0, Math.floor(maxAllowed * pct));
  const inp = document.getElementById("launder-amount-input");
  if (inp) {
    inp.value = val > 0 ? val : "";
    updateLaunderPreview();
  }
  SoundFX.playClick();
}

function updateLaunderPreview() {
  const inp = document.getElementById("launder-amount-input");
  const prev = document.getElementById("launder-quote-preview");
  if (!inp || !prev) return;
  const raw = parseInt(inp.value, 10);
  const st = getLaunderStats();
  if (isNaN(raw) || raw < 10) {
    prev.innerHTML = `<span class="text-zinc-500">Minimum <strong>$10</strong>, tek seferde en fazla <strong>${formatMoney(st.maxBatch)}</strong> aklayabilirsin.</span>`;
    return;
  }
  const capped = Math.min(raw, st.maxBatch);
  const q = calcLaunderQuote(capped);
  const feePct = (q.feeRate * 100).toFixed(1).replace(".0", "");
  prev.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
      <span>Komisyon (%${feePct}): <strong class="text-crimson-400">-${formatMoney(q.fee)}</strong></span>
      <span>Temiz Kasaya: <strong class="text-gold-400">+${formatMoney(q.net)}</strong></span>
      <span>Süre: <strong class="text-sky-400">${formatDuration(q.durationSec)}</strong></span>
    </div>
  `;
}

function startLaunderingFromInput() {
  const inp = document.getElementById("launder-amount-input");
  if (!inp) return;
  const val = parseInt(inp.value, 10);
  startLaundering(val);
}

function startLaundering(amount) {
  ensureBaseState();
  if (gameState.activeLaunder) {
    showBanner("Aklama Devam Ediyor!", "Önce mevcut kara para aklama işleminin bitmesini bekle.", "danger");
    return;
  }
  const st = getLaunderStats();
  if (isNaN(amount) || amount < 10) {
    showBanner("Geçersiz Miktar!", "Kara para aklamak için en az <strong>$10</strong> Kirli Para girmelisin.", "danger");
    return;
  }
  if (amount > gameState.cash) {
    showBanner("Yetersiz Kirli Para!", `Üzerinde yalnızca <strong>${formatMoney(gameState.cash)}</strong> Kirli Para var.`, "danger");
    return;
  }
  if (amount > st.maxBatch) {
    showBanner("Kapasite Sınırı!", `Aklama Merkezi Sv.${st.lvl} tek seferde en fazla <strong>${formatMoney(st.maxBatch)}</strong> aklayabilir. Daha fazlası için binayı yükselt!`, "danger");
    return;
  }

  const q = calcLaunderQuote(amount);
  gameState.cash -= q.gross;
  const now = Date.now();
  gameState.activeLaunder = {
    grossAmount: q.gross,
    netAmount: q.net,
    feeAmount: q.fee,
    startedAt: now,
    endsAt: now + q.durationSec * 1000,
    totalSec: q.durationSec,
    adBoosted: false
  };

  SoundFX.playCash();
  addLog(`Kara para aklama başladı: ${formatMoney(q.gross)} → ${formatMoney(q.net)} Temiz Para (${formatDuration(q.durationSec)}).`, "info");
  showBanner(
    "Kara Para Aklama Başladı!",
    `<strong>${formatMoney(q.gross)}</strong> paravan şirketlere aktarıldı. <strong>${formatDuration(q.durationSec)}</strong> sonra <strong class="text-gold-400">${formatMoney(q.net)}</strong> yağmalanamaz Temiz Kasana geçecek!`,
    "success"
  );
  saveGame();
  updateUI();
}

function cancelLaundering() {
  if (!gameState.activeLaunder) return;
  const gross = gameState.activeLaunder.grossAmount || 0;
  gameState.activeLaunder = null;
  gameState.cash += gross;
  SoundFX.playClick();
  addLog(`Kara para aklama iptal edildi: ${formatMoney(gross)} Kirli Para iade alındı.`, "info");
  showBanner("Aklama İptal Edildi", `<strong>${formatMoney(gross)}</strong> Kirli Para olarak geri çekildi (yağmalanabilir durumda).`, "info");
  saveGame();
  updateUI();
}

function completeLaundering(silent = false) {
  if (!gameState.activeLaunder) return null;
  const ln = gameState.activeLaunder;
  const netAmt = Math.max(0, Math.floor(Number(ln.netAmount) || 0));
  gameState.activeLaunder = null;
  gameState.bank = (gameState.bank || 0) + netAmt;

  if (!silent) {
    try { SoundFX.playCash(); } catch (e) {}
    try { spawnFloatingText("hud-bank", `+${formatMoney(netAmt)}`, "text-gold-400"); } catch (e) {}
    try {
      addLog(`Kara para aklandı! +${formatMoney(netAmt)} güvenli Temiz Kasaya geçti.`, "gold");
      showBanner(
        "Para Aklandı — %100 Güvende!",
        `<strong class="text-gold-400">+${formatMoney(netAmt)}</strong> İsviçre Temiz Kasana aktarıldı. Artık hiçbir baskında yağmalanamaz!`,
        "success"
      );
    } catch (e) {}
    saveGame();
    updateUI();
  }
  return { ...ln, netAmount: netAmt };
}

// İsviçre Bankası anında yatırma yerine Aklama Merkezine yönlendirir
function depositMoney() {
  switchTab("hq");
  showBanner("Kara Para Aklama Gerekli!", "Parayı güvenli Temiz Kasaya almak için <strong>Üs / Karargah → Kara Para Aklama Merkezi</strong> üzerinden zamanla aklamalısın.", "info");
}
function depositAll() {
  depositMoney();
}

// ==========================================
// 1 SANİYELİK ZAMANLAYICI & ÇEVRİMDIŞI MOTORU
// ==========================================
function isBaseTimerExpired(obj, now) {
  if (!obj || typeof obj !== "object") return false;
  const endTs = Number(obj.endsAt);
  return !Number.isFinite(endTs) || now >= endTs;
}

function finalizeExpiredBaseSilent() {
  const now = Date.now();
  let changed = false;
  if (isBaseTimerExpired(gameState.hqUpgrade, now)) {
    const res = completeHqUpgrade(true);
    if (res) {
      try { addLog(`Üs inşaatı tamamlandı: ${res.bld ? res.bld.name : "Bina"} artık Seviye ${res.targetLvl}!`, "gold"); } catch (e) {}
      changed = true;
    }
  }
  if (isBaseTimerExpired(gameState.activeLaunder, now)) {
    const ln = completeLaundering(true);
    if (ln) {
      try { addLog(`Kara para aklandı! +${formatMoney(ln.netAmount)} güvenli Temiz Kasaya geçti.`, "gold"); } catch (e) {}
      changed = true;
    }
  }
  if (Array.isArray(gameState.armyQueue) && gameState.armyQueue.length > 0) {
    const armyRes = processArmyQueueUntil(now, true);
    if (armyRes.totalCompleted > 0) {
      try { addLog(`Kışla eğitimi tamamlandı: +${armyRes.totalCompleted} birlik göreve hazır!`, "gold"); } catch (e) {}
      changed = true;
    }
  }
  if (changed) {
    const hudBank = document.getElementById("hud-bank");
    if (hudBank) hudBank.textContent = formatMoney(gameState.bank);
    const bankBal = document.getElementById("bank-page-balance");
    if (bankBal) bankBal.textContent = formatMoney(gameState.bank);
    saveGame();
  }
  return changed;
}

function tickBaseSystems() {
  const now = Date.now();
  let completedSomething = false;
  if (isBaseTimerExpired(gameState.hqUpgrade, now)) {
    completeHqUpgrade(false);
    completedSomething = true;
  }
  if (isBaseTimerExpired(gameState.activeLaunder, now)) {
    completeLaundering(false);
    completedSomething = true;
  }
  if (Array.isArray(gameState.armyQueue) && gameState.armyQueue.length > 0) {
    const armyRes = processArmyQueueUntil(now, false);
    if (armyRes.totalCompleted > 0) completedSomething = true;
  }
  return completedSomething;
}

function processBaseOffline() {
  ensureBaseState();
  const now = Date.now();
  const rows = [];
  if (isBaseTimerExpired(gameState.hqUpgrade, now)) {
    const res = completeHqUpgrade(true);
    if (res) {
      rows.push(`<div class="flex justify-between"><span><i class="fa-solid fa-hammer text-amber-400 mr-1.5"></i>Üs İnşaatı Bitti (${res.bld ? res.bld.name : res.bldId})</span><strong class="text-gold-400">Sv.${res.targetLvl}</strong></div>`);
    }
  }
  if (isBaseTimerExpired(gameState.activeLaunder, now)) {
    const ln = completeLaundering(true);
    if (ln) {
      rows.push(`<div class="flex justify-between"><span><i class="fa-solid fa-money-bill-transfer text-gold-400 mr-1.5"></i>Kara Para Aklandı</span><strong class="text-gold-400">+${formatMoney(ln.netAmount)} Temiz</strong></div>`);
    }
  }
  if (Array.isArray(gameState.armyQueue) && gameState.armyQueue.length > 0) {
    const armyRes = processArmyQueueUntil(now, true);
    if (armyRes.totalCompleted > 0) {
      rows.push(`<div class="flex justify-between"><span><i class="fa-solid fa-person-military-rifle text-crimson-400 mr-1.5"></i>Kışlada Eğitilen Asker</span><strong class="text-emerald-400">+${armyRes.totalCompleted} Birlik</strong></div>`);
    }
  }
  return rows;
}

function updateBaseTimersUI() {
  const now = Date.now();

  // Kalkan sayacı (inşaat durumundan bağımsız her saniye güncellenir)
  const shieldEl = document.getElementById("hq-shield-timer");
  if (shieldEl && typeof getShieldRemainingSec === "function") {
    const sRem = getShieldRemainingSec();
    shieldEl.textContent = sRem > 0 ? formatDuration(sRem) : "Kalkan Yok";
  }

  // İnşaat sayacı
  let minSecForNav = null;
  if (gameState.hqUpgrade) {
    const endTs = Number(gameState.hqUpgrade.endsAt);
    const remSec = Number.isFinite(endTs) ? Math.max(0, Math.ceil((endTs - now) / 1000)) : 0;
    const tot = Math.max(1, Number(gameState.hqUpgrade.totalSec) || 1);
    const pct = Math.min(100, Math.round(((tot - remSec) / tot) * 100));
    minSecForNav = remSec;

    const tEl = document.getElementById("hq-build-timer");
    const bEl = document.getElementById("hq-build-bar");
    if (tEl) tEl.textContent = formatDuration(remSec);
    if (bEl) bEl.style.width = `${pct}%`;
  }

  // Aklama sayacı
  if (gameState.activeLaunder) {
    const endTs = Number(gameState.activeLaunder.endsAt);
    const remSec = Number.isFinite(endTs) ? Math.max(0, Math.ceil((endTs - now) / 1000)) : 0;
    const tot = Math.max(1, Number(gameState.activeLaunder.totalSec) || 1);
    const pct = Math.min(100, Math.round(((tot - remSec) / tot) * 100));
    if (minSecForNav === null || remSec < minSecForNav) minSecForNav = remSec;

    const tEl = document.getElementById("hq-launder-timer");
    const bEl = document.getElementById("hq-launder-bar");
    const bankTimer = document.getElementById("bank-launder-timer");
    if (tEl) tEl.textContent = formatDuration(remSec);
    if (bEl) bEl.style.width = `${pct}%`;
    if (bankTimer) bankTimer.textContent = formatDuration(remSec);
  }

  // Kışla eğitim sayacı
  if (Array.isArray(gameState.armyQueue) && gameState.armyQueue.length > 0) {
    const head = gameState.armyQueue[0];
    if (head && head.endsAt) {
      const remSec = Math.max(0, Math.ceil((head.endsAt - now) / 1000));
      const tot = Math.max(1, head.unitSec || 1);
      const pct = Math.min(100, Math.round(((tot - remSec) / tot) * 100));
      if (minSecForNav === null || remSec < minSecForNav) minSecForNav = remSec;

      const qStats = getArmyQueueStats();
      const tEl = document.getElementById("hq-army-timer");
      const bEl = document.getElementById("hq-army-bar");
      const totEl = document.getElementById("hq-army-total-timer");
      if (tEl) tEl.textContent = formatDuration(remSec);
      if (bEl) bEl.style.width = `${pct}%`;
      if (totEl) totEl.textContent = formatDuration(qStats.totalRemainingSec);
    }
  }

  // Sol menü rozeti
  const navTimer = document.getElementById("nav-hq-timer");
  if (navTimer) {
    if (minSecForNav !== null) {
      navTimer.classList.remove("hidden");
      navTimer.textContent = formatTime(minSecForNav);
    } else {
      navTimer.classList.add("hidden");
    }
  }
}

// ==========================================
// BANKA SEKMESİNE KARA PARA AKLAMA KÖPRÜSÜ
// ==========================================
function renderBankLaunderBridge() {
  ensureBaseState();
  finalizeExpiredBaseSilent();
  const bridge = document.getElementById("bank-launder-bridge");
  if (!bridge) return;
  const st = getLaunderStats();
  const feePct = (st.feeRate * 100).toFixed(1).replace(".0", "");
  const feeLabel = document.getElementById("bank-fee-label");
  if (feeLabel) feeLabel.textContent = `%${feePct}`;

  if (gameState.activeLaunder) {
    const remSec = Math.max(0, Math.ceil((Number(gameState.activeLaunder.endsAt) - Date.now()) / 1000));
    bridge.innerHTML = `
      <div class="bg-amber-950/35 border border-gold-500/50 rounded-xl p-3 space-y-2 text-xs">
        <div class="flex items-center justify-between">
          <span class="font-extrabold text-gold-400"><i class="fa-solid fa-spinner fa-spin mr-1"></i>Aklama Sürüyor</span>
          <span id="bank-launder-timer" class="font-mono font-black text-white">${formatDuration(remSec)}</span>
        </div>
        <p class="text-[11px] text-zinc-300"><strong>${formatMoney(gameState.activeLaunder.netAmount)}</strong> Temiz Para hesabına geçmek üzere.</p>
        <button onclick="switchTab('hq')" class="w-full py-2 rounded-lg bg-gold-500 hover:bg-gold-400 text-noir-950 font-extrabold text-xs">
          Üs / Aklama Merkezine Git →
        </button>
      </div>
    `;
  } else {
    bridge.innerHTML = `
      <div class="bg-noir-950/90 border border-amber-700/40 rounded-xl p-3 space-y-2 text-xs">
        <div class="flex items-center justify-between">
          <span class="font-bold text-amber-300"><i class="fa-solid fa-money-bill-transfer mr-1"></i>Para Yatırma = Aklama</span>
          <span class="text-[10px] font-bold text-zinc-400">Komisyon: %${feePct}</span>
        </div>
        <p class="text-[11px] text-zinc-400 leading-relaxed">
          Kirli paranı doğrudan bankaya yatıramazsın! <strong>Üs → Kara Para Aklama Merkezi</strong> (Sv.${st.lvl}) üzerinden zamanla aklayarak <strong>%100 yağmalanamaz</strong> hale getir.
        </p>
        <button onclick="switchTab('hq')" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-amber-500 hover:from-gold-500 hover:to-amber-400 text-noir-950 font-extrabold text-xs shadow">
          <i class="fa-solid fa-chess-rook mr-1"></i> Kara Para Aklamaya Git (Limit: ${formatMoney(st.maxBatch)})
        </button>
      </div>
    `;
  }
}

// ==========================================
// ÜS / KARARGAH ARAYÜZ RENDER (OVERRIDE)
// ==========================================
function renderHeadquarters() {
  ensureBaseState();
  finalizeExpiredBaseSilent();
  const headerPanel = document.getElementById("hq-header-panel");
  const mainContent = document.getElementById("hq-main-content");
  if (!headerPanel || !mainContent) return;

  const cmdLvl = (gameState.hqBuildings && gameState.hqBuildings.b_command) || 1;
  const maxSlots = getMaxFacilitySlots();
  const builtFacs = getBuiltFacilitiesCount();
  const heistStats = calculateMinuteHeistStats();
  const vaultCash = gameState.heistVaultCash || 0;
  const vaultXp = gameState.heistVaultXp || 0;
  const hasVaultLoot = vaultCash > 0 || vaultXp > 0;
  const defStats = getBaseDefenseStats();
  const lStats = getLaunderStats();

  // 1) ÜST BANNER: KOMUTA SEVİYESİ, ÜS SAVUNMASI & YAĞMA RİSKİ
  headerPanel.innerHTML = `
    <img src="assets/hq-bunker.jpg" alt="Yeraltı Karargahı" class="noir-banner-bg" onerror="this.style.display='none'" />
    <div class="noir-banner-overlay"></div>
    <div class="relative z-10 space-y-4">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <span class="w-12 h-12 rounded-xl bg-amber-500/20 border border-gold-400/60 flex items-center justify-center text-gold-400 text-2xl shadow-lg flex-shrink-0">
            <i class="fa-solid fa-chess-rook"></i>
          </span>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="font-mafia text-xl font-black text-white drop-shadow">Yeraltı Üssü • Komuta Sv.${cmdLvl}</h2>
              <span class="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-gold-500 text-noir-950">Bina Sınırı: Sv.${cmdLvl}</span>
            </div>
            <p class="text-xs text-zinc-200 mt-0.5 drop-shadow">
              Tesis Limiti: <strong class="text-emerald-400">${builtFacs}/${maxSlots}</strong> •
              Soygun Ekibi: <strong class="text-amber-400">${heistStats.totalCrew} Kişi</strong> •
              Aklama Hızı: <strong class="text-sky-400">${formatMoney(lStats.ratePerMin)}/dk</strong>
            </p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <button onclick="openRaidExpedition()" class="px-4 py-3 rounded-xl bg-gradient-to-r from-crimson-700 to-red-600 hover:from-crimson-600 hover:to-red-500 text-white font-extrabold text-xs sm:text-sm shadow-lg border border-crimson-400/50 transition-all flex items-center gap-2 whitespace-nowrap">
            <i class="fa-solid fa-crosshairs"></i> Sefer Başlat (Üs Baskını)
          </button>
          <button onclick="openRaidLogModal()" class="px-3.5 py-3 rounded-xl bg-noir-950/90 hover:bg-noir-800 border border-noir-700 text-zinc-200 font-bold text-xs transition-all flex items-center gap-1.5 whitespace-nowrap" title="Saldırı & Savunma Geçmişi">
            <i class="fa-solid fa-shield-halved text-sky-400"></i>
            <span id="hq-shield-timer" class="font-mono">${typeof getShieldRemainingSec === "function" && getShieldRemainingSec() > 0 ? formatDuration(getShieldRemainingSec()) : "Kalkan Yok"}</span>
          </button>
          <button onclick="collectHeistLoot()" ${!hasVaultLoot ? "disabled" : ""} class="px-4 py-3 rounded-xl bg-gradient-to-r from-amber-600 to-gold-500 hover:from-amber-500 hover:to-gold-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-xs shadow-lg transition-all flex items-center gap-1.5 whitespace-nowrap">
            <i class="fa-solid fa-sack-dollar"></i> Ganimet (${formatMoney(vaultCash)})
          </button>
        </div>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <div class="bg-noir-950/90 border border-sky-700/40 rounded-xl p-2.5">
          <span class="text-[10px] text-zinc-400 block">Üs Savunma Gücü</span>
          <strong class="text-sky-400 text-sm"><i class="fa-solid fa-shield-halved mr-1"></i>${defStats.baseDefense.toLocaleString()}</strong>
          <span class="block text-[9px] text-zinc-500">Kışla Garnizonu: +${(defStats.armyDefense || 0).toLocaleString()}</span>
        </div>
        <div class="bg-noir-950/90 border border-crimson-700/50 rounded-xl p-2.5">
          <span class="text-[10px] text-zinc-400 block">Yağmalanabilir Risk</span>
          <strong class="text-crimson-400 text-sm"><i class="fa-solid fa-triangle-exclamation mr-1"></i>${formatMoney(defStats.totalLootRisk)}</strong>
          <span class="block text-[9px] text-zinc-500">Kirli %${defStats.dirtyLootPct} + Haraç %40</span>
        </div>
        <div class="bg-noir-950/90 border border-amber-700/40 rounded-xl p-2.5">
          <span class="text-[10px] text-zinc-400 block">Mahzen Koruması</span>
          <strong class="text-amber-400 text-sm">${formatMoney(defStats.protectedFloor)}</strong>
          <span class="block text-[9px] text-zinc-500">Çalınamayan Kirli Taban</span>
        </div>
        <div class="bg-noir-950/90 border border-gold-500/40 rounded-xl p-2.5">
          <span class="text-[10px] text-zinc-400 block">Güvenli Temiz Para</span>
          <strong class="text-gold-400 text-sm"><i class="fa-solid fa-lock mr-1"></i>${formatMoney(gameState.bank)}</strong>
          <span class="block text-[9px] text-zinc-500">%100 Yağmalanamaz</span>
        </div>
      </div>
    </div>
  `;

  // 2) AKTİF İNŞAAT PANELİ (VARSAYILAN)
  let activeBuildHtml = "";
  if (gameState.hqUpgrade) {
    const up = gameState.hqUpgrade;
    const bld = HQ_BUILDINGS_DATA.find(b => b.id === up.bldId);
    const remSec = Math.max(0, Math.ceil((up.endsAt - Date.now()) / 1000));
    const pct = Math.min(100, Math.round(((up.totalSec - remSec) / Math.max(1, up.totalSec)) * 100));
    const buildAdRem = typeof getAdRemaining === "function" ? getAdRemaining("hq_build") : 0;
    activeBuildHtml = `
      <div class="glass-panel rounded-2xl p-4 sm:p-5 border-2 border-amber-500/70 bg-amber-950/15 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 rounded-xl bg-amber-500/20 border border-gold-400 flex items-center justify-center text-gold-400 text-xl animate-pulse-fast">
              <i class="fa-solid fa-hammer"></i>
            </div>
            <div>
              <span class="text-[10px] font-black uppercase tracking-wider bg-gold-500 text-noir-950 px-2 py-0.5 rounded">İnşaat Sürüyor</span>
              <h3 class="font-mafia text-base sm:text-lg font-bold text-white mt-0.5">${bld ? bld.name : up.bldId} → Seviye ${up.targetLvl}</h3>
            </div>
          </div>
          <div class="text-left sm:text-right">
            <span class="text-[10px] text-zinc-400 uppercase block">Kalan Süre</span>
            <span id="hq-build-timer" class="font-mono text-xl font-black text-gold-400">${formatDuration(remSec)}</span>
          </div>
        </div>
        <div class="w-full bg-noir-950 h-2.5 rounded-full overflow-hidden border border-noir-800">
          <div id="hq-build-bar" class="bg-gradient-to-r from-amber-500 to-gold-400 h-full transition-all duration-300" style="width: ${pct}%"></div>
        </div>
        <div class="flex flex-wrap items-center justify-end gap-2">
          ${!up.adBoosted ? `
            <button onclick="watchRewardedAd('hq_build')" ${buildAdRem <= 0 ? "disabled" : ""} class="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-gold-500 hover:from-amber-500 hover:to-gold-400 disabled:opacity-40 text-noir-950 font-extrabold text-xs flex items-center gap-1.5">
              <i class="fa-solid fa-clapperboard"></i> Reklam İzle: Süreyi %50 Kısalt (${buildAdRem}/${typeof AD_LIMITS !== "undefined" ? AD_LIMITS.hq_build : 4})
            </button>
          ` : `<span class="text-[11px] font-bold text-emerald-400 px-3 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-700/50"><i class="fa-solid fa-bolt mr-1"></i>Hızlandırıldı</span>`}
          <button onclick="cancelHqUpgrade()" class="px-3.5 py-2 rounded-xl bg-crimson-900/80 hover:bg-crimson-800 text-white font-bold text-xs">
            İptal Et (%50 İade)
          </button>
        </div>
      </div>
    `;
  }

  // 3) KARA PARA AKLAMA MERKEZİ PANELİ
  const feePctStr = (lStats.feeRate * 100).toFixed(1).replace(".0", "");
  let launderPanelHtml = "";
  if (gameState.activeLaunder) {
    const ln = gameState.activeLaunder;
    const remSec = Math.max(0, Math.ceil((ln.endsAt - Date.now()) / 1000));
    const pct = Math.min(100, Math.round(((ln.totalSec - remSec) / Math.max(1, ln.totalSec)) * 100));
    const lAdRem = typeof getAdRemaining === "function" ? getAdRemaining("launder") : 0;
    launderPanelHtml = `
      <div class="glass-panel rounded-2xl p-5 border-2 border-emerald-500/60 bg-emerald-950/15 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400 flex items-center justify-center text-emerald-400 text-xl">
              <i class="fa-solid fa-money-bill-transfer"></i>
            </div>
            <div>
              <span class="text-[10px] font-black uppercase tracking-wider bg-emerald-500 text-noir-950 px-2 py-0.5 rounded">Aklama İşlemi Aktif (Sv.${lStats.lvl})</span>
              <h3 class="font-mafia text-base sm:text-lg font-bold text-white mt-0.5">
                ${formatMoney(ln.grossAmount)} Kirli → <span class="text-gold-400">${formatMoney(ln.netAmount)} Temiz Para</span>
              </h3>
            </div>
          </div>
          <div class="text-left sm:text-right">
            <span class="text-[10px] text-zinc-400 uppercase block">Kalan Süre</span>
            <span id="hq-launder-timer" class="font-mono text-xl font-black text-emerald-400">${formatDuration(remSec)}</span>
          </div>
        </div>
        <div class="w-full bg-noir-950 h-2.5 rounded-full overflow-hidden border border-noir-800">
          <div id="hq-launder-bar" class="bg-gradient-to-r from-emerald-500 to-gold-400 h-full transition-all duration-300" style="width: ${pct}%"></div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span class="text-zinc-400">Komisyon kesintisi: <strong class="text-crimson-400">-${formatMoney(ln.feeAmount)}</strong> • Tamamlanınca otomatik Temiz Kasaya geçer.</span>
          <div class="flex flex-wrap items-center gap-2">
            ${!ln.adBoosted ? `
              <button onclick="watchRewardedAd('launder')" ${lAdRem <= 0 ? "disabled" : ""} class="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 disabled:opacity-40 text-noir-950 font-extrabold text-xs flex items-center gap-1.5">
                <i class="fa-solid fa-clapperboard"></i> Süreyi %50 Kısalt (${lAdRem}/${typeof AD_LIMITS !== "undefined" ? AD_LIMITS.launder : 4})
              </button>
            ` : `<span class="text-[11px] font-bold text-emerald-400 px-3 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-700/50"><i class="fa-solid fa-bolt mr-1"></i>Hızlandırıldı</span>`}
            <button onclick="cancelLaundering()" class="px-3.5 py-2 rounded-xl bg-noir-850 hover:bg-noir-800 border border-noir-700 text-zinc-300 font-bold text-xs">
              İptal Et
            </button>
          </div>
        </div>
      </div>
    `;
  } else {
    const canLaunderAny = (gameState.cash || 0) >= 10;
    const defaultVal = Math.min(gameState.cash || 0, lStats.maxBatch);
    const defaultQuote = calcLaunderQuote(defaultVal);
    launderPanelHtml = `
      <div class="glass-panel rounded-2xl p-5 border border-emerald-600/45 space-y-4">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-noir-800 pb-3">
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/50 flex items-center justify-center text-emerald-400 text-xl">
              <i class="fa-solid fa-money-bill-transfer"></i>
            </div>
            <div>
              <h3 class="font-mafia text-lg font-bold text-white">Kara Para Aklama Merkezi (Sv.${lStats.lvl})</h3>
              <p class="text-xs text-zinc-400">Kirli paranı zamanla akla, baskınlarda yağmalanamaz <strong>Temiz Paraya</strong> çevir.</p>
            </div>
          </div>
          <div class="flex flex-wrap gap-2 text-xs">
            <span class="bg-noir-950 border border-noir-800 px-2.5 py-1 rounded-lg">Sefer Limiti: <strong class="text-gold-400">${formatMoney(lStats.maxBatch)}</strong></span>
            <span class="bg-noir-950 border border-noir-800 px-2.5 py-1 rounded-lg">Komisyon: <strong class="text-crimson-400">%${feePctStr}</strong></span>
            ${lStats.respectSpeedBonus > 0 ? `<span class="bg-purple-950/70 border border-purple-700/50 px-2.5 py-1 rounded-lg text-purple-300">İtibar Hızı: <strong>+%${Math.round(lStats.respectSpeedBonus * 100)}</strong></span>` : ""}
            <span class="bg-noir-950 border border-noir-800 px-2.5 py-1 rounded-lg">Kirli Paran: <strong class="text-emerald-400">${formatMoney(gameState.cash)}</strong></span>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div class="lg:col-span-5 flex gap-1.5">
            <input type="number" id="launder-amount-input" min="10" max="${lStats.maxBatch}" value="${defaultVal >= 10 ? defaultVal : ""}" oninput="updateLaunderPreview()" placeholder="Aklanacak Kirli Para..." class="w-full bg-noir-950 border border-noir-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500">
          </div>
          <div class="lg:col-span-4 flex flex-wrap gap-1.5">
            <button onclick="setLaunderPct(0.25)" class="flex-1 py-2.5 px-2 rounded-xl bg-noir-900 hover:bg-noir-800 border border-noir-700 text-xs font-bold text-zinc-200">%25</button>
            <button onclick="setLaunderPct(0.50)" class="flex-1 py-2.5 px-2 rounded-xl bg-noir-900 hover:bg-noir-800 border border-noir-700 text-xs font-bold text-zinc-200">%50</button>
            <button onclick="setLaunderPct(1.00)" class="flex-1 py-2.5 px-2 rounded-xl bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-700/60 text-xs font-extrabold text-emerald-300">Maks</button>
          </div>
          <div class="lg:col-span-3">
            <button onclick="startLaunderingFromInput()" ${!canLaunderAny ? "disabled" : ""} class="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-xs sm:text-sm shadow transition-all flex items-center justify-center gap-1.5">
              <i class="fa-solid fa-play"></i> Aklamayı Başlat
            </button>
          </div>
        </div>

        <div id="launder-quote-preview" class="bg-noir-950/90 border border-noir-800 rounded-xl px-3.5 py-2.5 text-xs">
          ${defaultVal >= 10 ? `
            <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span>Komisyon (%${feePctStr}): <strong class="text-crimson-400">-${formatMoney(defaultQuote.fee)}</strong></span>
              <span>Temiz Kasaya: <strong class="text-gold-400">+${formatMoney(defaultQuote.net)}</strong></span>
              <span>Süre: <strong class="text-sky-400">${formatDuration(defaultQuote.durationSec)}</strong></span>
            </div>
          ` : `<span class="text-zinc-500">Aklamak için en az <strong>$10</strong> Kirli Paraya ihtiyacın var.</span>`}
        </div>
      </div>
    `;
  }

  // 3.5) YERALTI KIŞLASI & BASKIN ORDUSU PANELİ
  const barracksLvl = getBarracksLevel();
  const barracksCap = getBarracksCapacity();
  const armyStats = getRaidArmyStats(gameState.raidArmy);
  const queueStats = getArmyQueueStats();
  const usedSpace = armyStats.totalSpace + queueStats.queuedSpace;
  const freeSpace = Math.max(0, barracksCap - usedSpace);
  const readyPct = Math.min(100, Math.round((armyStats.totalSpace / Math.max(1, barracksCap)) * 100));
  const queuedPct = Math.min(100 - readyPct, Math.round((queueStats.queuedSpace / Math.max(1, barracksCap)) * 100));
  const totalSpendableForArmy = getTotalSpendableMoney();

  let armyQueueHtml = "";
  if (Array.isArray(gameState.armyQueue) && gameState.armyQueue.length > 0) {
    const head = gameState.armyQueue[0];
    const headTroop = getRaidTroopById(head.troopId);
    const remSec = head && head.endsAt ? Math.max(0, Math.ceil((head.endsAt - Date.now()) / 1000)) : 0;
    const headTot = Math.max(1, (head && head.unitSec) || (headTroop ? headTroop.trainSec : 20));
    const headPct = Math.min(100, Math.round(((headTot - remSec) / headTot) * 100));
    const hasUnboosted = gameState.armyQueue.some(q => !q.adBoosted);
    const armyAdRem = typeof getAdRemaining === "function" ? getAdRemaining("army_train") : 0;

    const queueChips = gameState.armyQueue.slice(0, 12).map((item, idx) => {
      const t = getRaidTroopById(item.troopId);
      return `
        <button onclick="cancelArmyQueueItem(${idx})" title="İptal Et (%50 İade)" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-noir-950 border ${idx === 0 ? "border-crimson-500/70 text-crimson-300" : "border-noir-700 text-zinc-300"} hover:border-crimson-400 text-[10px] font-bold">
          <i class="fa-solid ${t ? t.icon : "fa-user"}"></i>
          <span>${t ? t.name : item.troopId}</span>
          <i class="fa-solid fa-xmark text-zinc-500 ml-0.5"></i>
        </button>
      `;
    }).join("");
    const extraCount = gameState.armyQueue.length > 12 ? `<span class="text-[10px] text-zinc-400 font-bold px-1.5">+${gameState.armyQueue.length - 12} daha</span>` : "";

    armyQueueHtml = `
      <div class="bg-crimson-950/20 border border-crimson-600/50 rounded-xl p-3.5 space-y-2.5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-lg bg-crimson-600/20 border border-crimson-500/60 flex items-center justify-center text-crimson-400">
              <i class="fa-solid ${headTroop ? headTroop.icon : "fa-person-military-rifle"}"></i>
            </div>
            <div>
              <span class="text-[10px] font-black uppercase tracking-wider text-crimson-300 block">Eğitim Sürüyor (${gameState.armyQueue.length} Birlik Sırada)</span>
              <strong class="text-xs sm:text-sm text-white">${headTroop ? headTroop.name : head.troopId}</strong>
            </div>
          </div>
          <div class="flex items-center gap-3 text-right">
            <div>
              <span class="text-[9px] text-zinc-400 uppercase block">Aktif Birim</span>
              <span id="hq-army-timer" class="font-mono text-sm font-black text-crimson-400">${formatDuration(remSec)}</span>
            </div>
            <div class="border-l border-noir-800 pl-3">
              <span class="text-[9px] text-zinc-400 uppercase block">Toplam Kuyruk</span>
              <span id="hq-army-total-timer" class="font-mono text-sm font-bold text-amber-300">${formatDuration(queueStats.totalRemainingSec)}</span>
            </div>
          </div>
        </div>
        <div class="w-full bg-noir-950 h-2 rounded-full overflow-hidden border border-noir-800">
          <div id="hq-army-bar" class="bg-gradient-to-r from-crimson-600 to-amber-400 h-full transition-all duration-300" style="width: ${headPct}%"></div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">${queueChips}${extraCount}</div>
        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span class="text-[10px] text-zinc-400">Birime tıklayarak iptal edebilirsin (%50 Kirli Para iade).</span>
          <div class="flex flex-wrap items-center gap-2">
            ${hasUnboosted ? `
              <button onclick="watchRewardedAd('army_train')" ${armyAdRem <= 0 ? "disabled" : ""} class="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-600 to-gold-500 hover:from-amber-500 hover:to-gold-400 disabled:opacity-40 text-noir-950 font-extrabold text-[11px] flex items-center gap-1.5">
                <i class="fa-solid fa-clapperboard"></i> Eğitimi %50 Hızlandır (${armyAdRem}/${typeof AD_LIMITS !== "undefined" ? AD_LIMITS.army_train : 4})
              </button>
            ` : `<span class="text-[11px] font-bold text-emerald-400 px-2.5 py-1 rounded-lg bg-emerald-950/70 border border-emerald-700/50"><i class="fa-solid fa-bolt mr-1"></i>Kuyruk Hızlandırıldı</span>`}
            <button onclick="cancelAllArmyQueue()" class="px-3 py-1.5 rounded-lg bg-noir-850 hover:bg-noir-800 border border-crimson-700/50 text-crimson-300 font-bold text-[11px]">
              Tümünü İptal (%50 İade)
            </button>
          </div>
        </div>
      </div>
    `;
  }

  const troopsCardsHtml = (typeof RAID_TROOPS_DATA !== "undefined" ? RAID_TROOPS_DATA : []).map(t => {
    const locked = barracksLvl < t.reqBarracksLvl;
    const owned = (gameState.raidArmy && gameState.raidArmy[t.id]) || 0;
    const queued = (gameState.armyQueue || []).filter(q => q.troopId === t.id).length;
    const maxFit = Math.floor(freeSpace / t.housingSpace);
    const canTrain1 = !locked && maxFit >= 1 && totalSpendableForArmy >= t.cost;
    const canTrain5 = !locked && maxFit >= 5 && totalSpendableForArmy >= t.cost * 5;
    const maxTrainable = !locked ? Math.min(maxFit, Math.floor(totalSpendableForArmy / t.cost)) : 0;

    return `
      <div class="bg-noir-950/85 rounded-xl p-3.5 border ${locked ? "border-noir-800 opacity-70" : owned > 0 ? "border-crimson-700/45" : "border-noir-800"} flex flex-col justify-between gap-2.5">
        <div class="space-y-1.5">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <div class="w-10 h-10 rounded-xl bg-noir-900 border ${locked ? "border-noir-800 text-zinc-600" : "border-crimson-500/50 text-crimson-400"} flex items-center justify-center text-base flex-shrink-0">
                <i class="fa-solid ${locked ? "fa-lock" : t.icon}"></i>
              </div>
              <div>
                <span class="text-[10px] font-black uppercase tracking-wider text-amber-400 block">Kademe ${t.tier} • ${t.role}</span>
                <h4 class="font-bold text-sm text-white">${t.name}</h4>
              </div>
            </div>
            <div class="text-right">
              <span class="text-xs font-extrabold px-2 py-0.5 rounded bg-noir-900 border border-noir-700 text-white">Hazır: ${owned}</span>
              ${queued > 0 ? `<span class="block text-[10px] text-amber-400 font-bold mt-0.5">+${queued} sırada</span>` : ""}
            </div>
          </div>
          <p class="text-[11px] text-zinc-400 leading-relaxed">${t.desc}</p>
          <div class="flex flex-wrap gap-1.5 text-[10px] font-bold">
            <span class="bg-crimson-950/70 text-crimson-300 border border-crimson-800/50 px-1.5 py-0.5 rounded">Saldırı: ${t.attack}</span>
            <span class="bg-sky-950/70 text-sky-300 border border-sky-800/50 px-1.5 py-0.5 rounded">Savunma: ${t.defense}</span>
            <span class="bg-noir-900 text-zinc-300 border border-noir-700 px-1.5 py-0.5 rounded">Alan: ${t.housingSpace}</span>
            <span class="bg-amber-950/60 text-gold-400 border border-amber-800/50 px-1.5 py-0.5 rounded">${formatMoney(t.cost)} • ${formatDuration(t.trainSec)}</span>
          </div>
        </div>
        ${locked ? `
          <div class="w-full py-2 px-3 rounded-lg bg-noir-900 border border-noir-800 text-zinc-500 font-bold text-[11px] text-center">
            <i class="fa-solid fa-lock mr-1"></i> Yeraltı Kışlası Sv.${t.reqBarracksLvl} Gerekli
          </div>
        ` : `
          <div class="grid grid-cols-3 gap-1.5">
            <button onclick="trainRaidTroop('${t.id}', 1)" ${!canTrain1 ? "disabled" : ""} class="py-2 px-2 rounded-lg bg-crimson-700 hover:bg-crimson-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold text-[11px] transition-all">
              +1 Eğit
            </button>
            <button onclick="trainRaidTroop('${t.id}', 5)" ${!canTrain5 ? "disabled" : ""} class="py-2 px-2 rounded-lg bg-noir-850 hover:bg-noir-800 border border-crimson-600/50 disabled:opacity-40 disabled:cursor-not-allowed text-crimson-300 font-extrabold text-[11px] transition-all">
              +5 (${formatMoney(t.cost * 5)})
            </button>
            <button onclick="trainRaidTroop('${t.id}', 'max')" ${maxTrainable <= 0 ? "disabled" : ""} class="py-2 px-2 rounded-lg bg-noir-850 hover:bg-noir-800 border border-gold-500/40 disabled:opacity-40 disabled:cursor-not-allowed text-gold-400 font-extrabold text-[11px] transition-all">
              Maks (${maxTrainable})
            </button>
          </div>
        `}
      </div>
    `;
  }).join("");

  const barracksPanelHtml = `
    <div class="glass-panel rounded-2xl p-5 border border-crimson-600/45 space-y-4">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-noir-800 pb-3">
        <div class="flex items-center gap-3">
          <div class="w-11 h-11 rounded-xl bg-crimson-600/15 border border-crimson-500/50 flex items-center justify-center text-crimson-400 text-xl">
            <i class="fa-solid fa-person-military-rifle"></i>
          </div>
          <div>
            <h3 class="font-mafia text-lg font-bold text-white">Yeraltı Kışlası & Baskın Ordusu (Sv.${barracksLvl})</h3>
            <p class="text-xs text-zinc-400">Sefer için asker eğit. Hazır bekleyen birlikler üssüne <strong class="text-sky-400">+${armyStats.totalDefense.toLocaleString()} Savunma</strong> kazandırır.</p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2 text-xs">
          <span class="bg-noir-950 border border-noir-800 px-2.5 py-1 rounded-lg">Kapasite: <strong class="text-gold-400">${usedSpace} / ${barracksCap}</strong></span>
          <span class="bg-noir-950 border border-noir-800 px-2.5 py-1 rounded-lg">Ordu Saldırı: <strong class="text-crimson-400">${armyStats.totalAttack.toLocaleString()}</strong></span>
          <span class="bg-noir-950 border border-noir-800 px-2.5 py-1 rounded-lg">Hazır Birlik: <strong class="text-emerald-400">${armyStats.totalCount}</strong></span>
        </div>
      </div>

      <div class="space-y-1">
        <div class="w-full bg-noir-950 h-2.5 rounded-full overflow-hidden border border-noir-800 flex">
          <div class="bg-gradient-to-r from-crimson-600 to-red-500 h-full transition-all duration-300" style="width: ${readyPct}%"></div>
          <div class="bg-amber-500/70 h-full transition-all duration-300" style="width: ${queuedPct}%"></div>
        </div>
        <div class="flex justify-between text-[10px] text-zinc-400">
          <span>Hazır: <strong class="text-white">${armyStats.totalSpace}</strong> alan • Eğitimde: <strong class="text-amber-300">${queueStats.queuedSpace}</strong> alan</span>
          <span>Boş Alan: <strong class="text-emerald-400">${freeSpace}</strong></span>
        </div>
      </div>

      ${armyQueueHtml}

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        ${troopsCardsHtml}
      </div>
    </div>
  `;

  // 4) ÜS BİNALARI GRİD'İ (BELEDİYE KİLİDİ + SÜRELİ YÜKSELTME)
  const totalSpendable = getTotalSpendableMoney();
  const busyBuilding = Boolean(gameState.hqUpgrade);

  const buildingsHtml = HQ_BUILDINGS_DATA.map(bld => {
    const lvl = (gameState.hqBuildings && gameState.hqBuildings[bld.id]) || 0;
    const isMax = lvl >= bld.maxLvl;
    const maxAllowed = getHqBuildingMaxAllowedLvl(bld);
    const lockedByTownHall = !isMax && !bld.isTownHall && lvl >= maxAllowed;
    const isThisBuilding = gameState.hqUpgrade && gameState.hqUpgrade.bldId === bld.id;
    const cost = isMax ? 0 : getHqBuildingCost(bld, lvl);
    const durSec = isMax ? 0 : getHqUpgradeDurationSec(bld, lvl);
    const canUp = !isMax && !lockedByTownHall && !busyBuilding && totalSpendable >= cost;

    let btnLabel = "";
    if (isThisBuilding) {
      btnLabel = `<i class="fa-solid fa-hammer fa-bounce"></i> Yükseltiliyor (Sv.${lvl + 1})...`;
    } else if (isMax) {
      btnLabel = `<i class="fa-solid fa-crown"></i> Maksimum Seviye`;
    } else if (lockedByTownHall) {
      btnLabel = `<i class="fa-solid fa-lock"></i> Komuta Merkezi Sv.${lvl + 1} Gerekli`;
    } else if (busyBuilding) {
      btnLabel = `<i class="fa-solid fa-clock"></i> İnşaat Ekibi Meşgul`;
    } else {
      btnLabel = `<i class="fa-solid fa-arrow-up-from-bracket"></i> ${lvl === 0 ? "İnşa Et (Sv.1)" : `Yükselt (Sv.${lvl + 1})`} — ${formatMoney(cost)} • ${formatDuration(durSec)}`;
    }

    return `
      <div class="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3 border ${bld.isTownHall ? "border-gold-400/60 bg-amber-950/15" : isThisBuilding ? "border-amber-400" : lockedByTownHall ? "border-noir-800 opacity-80" : lvl > 0 ? "border-amber-600/35" : "border-noir-800"}">
        <div class="flex items-start gap-3">
          <div class="w-11 h-11 rounded-xl bg-noir-950 border ${bld.isTownHall ? "border-gold-400 text-gold-400" : "border-noir-700 text-amber-400"} flex items-center justify-center text-lg flex-shrink-0">
            <i class="fa-solid ${bld.icon}"></i>
          </div>
          <div class="flex-grow min-w-0">
            <div class="flex flex-wrap items-center justify-between gap-1.5">
              <h4 class="font-bold text-sm text-white">${bld.name}</h4>
              <span class="text-[11px] font-extrabold px-2 py-0.5 rounded bg-noir-950 border ${bld.isTownHall ? "border-gold-400 text-gold-400" : "border-amber-500/40 text-amber-300"}">
                Sv. ${lvl} / ${bld.maxLvl}
              </span>
            </div>
            <p class="text-xs text-zinc-400 mt-1 leading-relaxed">${bld.desc}</p>
            <div class="mt-2 text-[11px] font-bold text-emerald-400">
              <i class="fa-solid fa-circle-info mr-1"></i>${bld.effectText}
            </div>
          </div>
        </div>
        <button onclick="upgradeHqBuilding('${bld.id}')" ${!canUp ? "disabled" : ""} class="w-full py-2.5 px-3 rounded-xl ${bld.isTownHall ? "bg-gradient-to-r from-gold-600 to-amber-500 hover:from-gold-500 hover:to-amber-400 text-noir-950" : "bg-noir-850 hover:bg-noir-800 border border-amber-500/50 text-amber-300"} disabled:opacity-40 disabled:cursor-not-allowed font-extrabold text-xs transition-all flex items-center justify-center gap-1.5">
          ${btnLabel}
        </button>
      </div>
    `;
  }).join("");

  // 5) OTOMATİK SOYGUN EKİBİ (MEVCUT SİSTEM KORUNDU)
  const mult = getHeistPayoutMultiplier();
  const maxPerType = getMaxHeistCrewPerType();
  const crewHtml = HEIST_CREW_DATA.map(member => {
    const owned = (gameState.heistCrew && gameState.heistCrew[member.id]) || 0;
    const locked = cmdLvl < member.reqCommandLvl;
    const isFull = owned >= maxPerType;
    const cost = Math.floor(member.hireCost * Math.pow(1.28, owned));
    const canHire = !locked && !isFull && gameState.cash >= cost;
    const scaledCash = Math.floor(member.basePayout * mult);
    return `
      <div class="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3 border ${locked ? "border-noir-800 opacity-70" : owned > 0 ? "border-emerald-700/40" : "border-noir-800"}">
        <div class="space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <div class="w-10 h-10 rounded-xl bg-noir-950 border border-noir-700 flex items-center justify-center text-lg ${locked ? "text-zinc-600" : "text-gold-400"}">
                <i class="fa-solid ${locked ? "fa-lock" : member.icon}"></i>
              </div>
              <div>
                <span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-400 block">${member.role}</span>
                <h4 class="font-bold text-sm text-white">${member.name}</h4>
              </div>
            </div>
            <span class="text-xs font-extrabold bg-noir-950 border border-noir-700 px-2 py-0.5 rounded text-white">
              ${owned} / ${maxPerType}
            </span>
          </div>
          <p class="text-xs text-zinc-400 leading-relaxed">${member.desc}</p>
          <div class="flex flex-wrap gap-1.5 text-[11px]">
            <span class="bg-emerald-950/70 text-emerald-400 border border-emerald-800/50 px-2 py-0.5 rounded font-bold">+${formatMoney(scaledCash)} / dk</span>
            <span class="bg-sky-950/70 text-sky-400 border border-sky-800/50 px-2 py-0.5 rounded font-bold">+${member.baseXp} XP / dk</span>
            <span class="bg-purple-950/70 text-purple-300 border border-purple-800/50 px-2 py-0.5 rounded font-bold">%${Math.round(member.lootChance * 100)} Eşya</span>
          </div>
        </div>
        <button onclick="hireHeistMember('${member.id}')" ${!canHire ? "disabled" : ""} class="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-xs shadow transition-all flex items-center justify-center gap-1.5">
          <i class="fa-solid fa-user-plus"></i> ${locked ? `Komuta Merkezi Sv.${member.reqCommandLvl} Gerekli` : isFull ? `Kadro Dolu (${owned}/${maxPerType})` : `İşe Al (${formatMoney(cost)})`}
        </button>
      </div>
    `;
  }).join("");

  mainContent.innerHTML = `
    ${activeBuildHtml}
    ${launderPanelHtml}
    ${barracksPanelHtml}
    <div class="space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="font-mafia text-base font-bold text-amber-300 flex items-center gap-2">
          <i class="fa-solid fa-building-shield"></i> Üs Binaları (Belediye Kuralı: Maks. Sv.${cmdLvl})
        </h3>
        <span class="text-[11px] text-zinc-400">İnşaatlar önce Kirli, yetmezse Temiz Paradan ödenir.</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${buildingsHtml}
      </div>
    </div>
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="font-mafia text-base font-bold text-emerald-300 flex items-center gap-2">
          <i class="fa-solid fa-mask"></i> Otomatik Soygun Ekibi (Her 60 sn Vurgun Yapar)
        </h3>
        <span class="text-[11px] text-zinc-400">Komuta Sv.${cmdLvl} ile rol başı maks. ${maxPerType} üye</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${crewHtml}
      </div>
    </div>
  `;
}