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
  activeHqSubTab = "launder";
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
      <div class="bg-noir-950 border border-white/[0.08] border-l-[3px] !border-l-emerald-500 rounded-lg p-2.5 space-y-2 text-xs">
        <div class="flex items-center justify-between">
          <span class="font-bold text-emerald-400"><i class="fa-solid fa-spinner fa-spin mr-1"></i>Aklama Sürüyor</span>
          <span id="bank-launder-timer" class="font-mono font-bold text-white">${formatDuration(remSec)}</span>
        </div>
        <p class="text-[11px] text-zinc-300"><strong>${formatMoney(gameState.activeLaunder.netAmount)}</strong> Temiz Para hesabına geçmek üzere.</p>
        <button onclick="activeHqSubTab='launder'; switchTab('hq')" class="ui-btn-primary ui-btn-gold w-full">
          Üs / Aklama Merkezine Git →
        </button>
      </div>
    `;
  } else {
    bridge.innerHTML = `
      <div class="bg-noir-950 border border-white/[0.08] rounded-lg p-2.5 space-y-2 text-xs">
        <div class="flex items-center justify-between">
          <span class="font-bold text-zinc-200"><i class="fa-solid fa-money-bill-transfer text-gold-400 mr-1"></i>Kara Para Aklama</span>
          <span class="ui-pill !text-[10px]">Komisyon: %${feePct}</span>
        </div>
        <p class="text-[11px] text-zinc-400 leading-snug">
          Kirli paranı <strong>Üs → Aklama Merkezi</strong> (Sv.${st.lvl}) üzerinden zamanla aklayarak %100 yağmalanamaz hale getir.
        </p>
        <button onclick="activeHqSubTab='launder'; switchTab('hq')" class="ui-btn-primary ui-btn-gold w-full">
          <i class="fa-solid fa-chess-rook"></i> Aklama Merkezine Git (Limit: ${formatMoney(st.maxBatch)})
        </button>
      </div>
    `;
  }
}

// ==========================================
// ÜS / KARARGAH ARAYÜZ RENDER (OVERRIDE)
// ==========================================
let activeHqSubTab = "launder";

function switchHqSubTab(sub) {
  if (sub !== "launder" && sub !== "buildings" && sub !== "crew") return;
  activeHqSubTab = sub;
  if (typeof SoundFX !== "undefined" && SoundFX.playClick) SoundFX.playClick();
  renderHeadquarters();
}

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
  const shieldSec = typeof getShieldRemainingSec === "function" ? getShieldRemainingSec() : 0;

  // 1) İNCE ÜST ÖZET ŞERİDİ: KOMUTA SV, SAVUNMA, RİSK, TEMİZ PARA + SEFER & KALKAN & GANİMET
  headerPanel.innerHTML = `
    <div class="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
      <div class="flex flex-wrap items-center gap-2 min-w-0">
        <div class="flex items-center gap-2 mr-1">
          <span class="w-8 h-8 rounded-lg bg-noir-950 border border-white/[0.08] flex items-center justify-center text-gold-400 text-sm flex-shrink-0">
            <i class="fa-solid fa-chess-rook"></i>
          </span>
          <div class="leading-tight">
            <h2 class="font-mafia text-sm font-bold text-white whitespace-nowrap">Yeraltı Üssü</h2>
            <span class="text-[10px] font-bold text-gold-400">Komuta Sv.${cmdLvl}</span>
          </div>
        </div>
        <span class="ui-pill" title="Kışla Garnizonu: +${(defStats.armyDefense || 0).toLocaleString()} Savunma">
          <i class="fa-solid fa-shield-halved text-sky-400 text-[10px]"></i>
          <span class="text-zinc-400">Savunma</span>
          <strong class="text-white">${defStats.baseDefense.toLocaleString()}</strong>
        </span>
        <span class="ui-pill" title="Kirli %${defStats.dirtyLootPct} + Haraç %40 • Mahzen Koruması: ${formatMoney(defStats.protectedFloor)}">
          <i class="fa-solid fa-triangle-exclamation text-crimson-400 text-[10px]"></i>
          <span class="text-zinc-400">Risk</span>
          <strong class="text-crimson-300">${formatMoney(defStats.totalLootRisk)}</strong>
        </span>
        <span class="ui-pill" title="%100 Yağmalanamaz Temiz Kasa">
          <i class="fa-solid fa-lock text-gold-400 text-[10px]"></i>
          <span class="text-zinc-400">Temiz</span>
          <strong class="text-gold-400">${formatMoney(gameState.bank)}</strong>
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 flex-shrink-0">
        <button onclick="openRaidExpedition()" class="ui-btn-primary whitespace-nowrap">
          <i class="fa-solid fa-crosshairs"></i> Sefer Başlat
        </button>
        <button onclick="openRaidLogModal()" class="ui-btn-secondary whitespace-nowrap" title="Kalkan Durumu & Saldırı/Savunma Geçmişi">
          <i class="fa-solid fa-shield-halved text-sky-400"></i>
          <span id="hq-shield-timer" class="font-mono">${shieldSec > 0 ? formatDuration(shieldSec) : "Kalkan Yok"}</span>
        </button>
        <button onclick="collectHeistLoot()" ${!hasVaultLoot ? "disabled" : ""} class="${hasVaultLoot ? "ui-btn-primary ui-btn-gold" : "ui-btn-secondary"} whitespace-nowrap" title="Soygun Ekibi Ganimetini Topla">
          <i class="fa-solid fa-sack-dollar"></i> Ganimet (${formatMoney(vaultCash)})
        </button>
      </div>
    </div>
  `;

  // 2) CANLI DURUM ŞERİTLERİ (TÜM ALT SEKMELERDE ÜSTTE GÖRÜNÜR)
  const liveStrips = [];

  if (gameState.hqUpgrade) {
    const up = gameState.hqUpgrade;
    const bld = HQ_BUILDINGS_DATA.find(b => b.id === up.bldId);
    const remSec = Math.max(0, Math.ceil((up.endsAt - Date.now()) / 1000));
    const pct = Math.min(100, Math.round(((up.totalSec - remSec) / Math.max(1, up.totalSec)) * 100));
    const buildAdRem = typeof getAdRemaining === "function" ? getAdRemaining("hq_build") : 0;
    liveStrips.push(`
      <div class="ui-card border-l-[3px] !border-l-amber-500 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <i class="fa-solid fa-hammer text-amber-400 text-xs flex-shrink-0"></i>
            <span class="text-xs font-bold text-white truncate">İnşaat: ${bld ? bld.name : up.bldId} → Sv.${up.targetLvl}</span>
            <span id="hq-build-timer" class="font-mono text-xs font-bold text-gold-400 bg-noir-950 border border-white/[0.08] px-2 py-0.5 rounded">${formatDuration(remSec)}</span>
          </div>
          <div class="flex items-center gap-1.5">
            ${!up.adBoosted ? `
              <button onclick="watchRewardedAd('hq_build')" ${buildAdRem <= 0 ? "disabled" : ""} class="ui-btn-primary ui-btn-gold !py-1 !px-2.5 !text-[11px]">
                <i class="fa-solid fa-clapperboard"></i> -%50 (${buildAdRem}/${typeof AD_LIMITS !== "undefined" ? AD_LIMITS.hq_build : 4})
              </button>
            ` : `<span class="ui-pill text-emerald-400"><i class="fa-solid fa-bolt"></i>Hızlandırıldı</span>`}
            <button onclick="cancelHqUpgrade()" class="ui-btn-secondary !py-1 !px-2.5 !text-[11px] text-crimson-300" title="İptal Et (%50 İade)">
              İptal
            </button>
          </div>
        </div>
        <div class="w-full bg-noir-950 h-1.5 rounded-full overflow-hidden">
          <div id="hq-build-bar" class="bg-amber-500 h-full transition-all duration-300" style="width: ${pct}%"></div>
        </div>
      </div>
    `);
  }

  if (gameState.activeLaunder) {
    const ln = gameState.activeLaunder;
    const remSec = Math.max(0, Math.ceil((ln.endsAt - Date.now()) / 1000));
    const pct = Math.min(100, Math.round(((ln.totalSec - remSec) / Math.max(1, ln.totalSec)) * 100));
    const lAdRem = typeof getAdRemaining === "function" ? getAdRemaining("launder") : 0;
    liveStrips.push(`
      <div class="ui-card border-l-[3px] !border-l-emerald-500 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <i class="fa-solid fa-money-bill-transfer text-emerald-400 text-xs flex-shrink-0"></i>
            <span class="text-xs font-bold text-white truncate">Aklama: ${formatMoney(ln.grossAmount)} → <span class="text-gold-400">${formatMoney(ln.netAmount)} Temiz</span></span>
            <span id="hq-launder-timer" class="font-mono text-xs font-bold text-emerald-400 bg-noir-950 border border-white/[0.08] px-2 py-0.5 rounded">${formatDuration(remSec)}</span>
          </div>
          <div class="flex items-center gap-1.5">
            ${!ln.adBoosted ? `
              <button onclick="watchRewardedAd('launder')" ${lAdRem <= 0 ? "disabled" : ""} class="ui-btn-primary ui-btn-gold !py-1 !px-2.5 !text-[11px]">
                <i class="fa-solid fa-clapperboard"></i> -%50 (${lAdRem}/${typeof AD_LIMITS !== "undefined" ? AD_LIMITS.launder : 4})
              </button>
            ` : `<span class="ui-pill text-emerald-400"><i class="fa-solid fa-bolt"></i>Hızlandırıldı</span>`}
            <button onclick="cancelLaundering()" class="ui-btn-secondary !py-1 !px-2.5 !text-[11px]">
              İptal
            </button>
          </div>
        </div>
        <div class="w-full bg-noir-950 h-1.5 rounded-full overflow-hidden">
          <div id="hq-launder-bar" class="bg-emerald-500 h-full transition-all duration-300" style="width: ${pct}%"></div>
        </div>
      </div>
    `);
  }

  const queueStats = getArmyQueueStats();
  if (Array.isArray(gameState.armyQueue) && gameState.armyQueue.length > 0) {
    const head = gameState.armyQueue[0];
    const headTroop = getRaidTroopById(head.troopId);
    const remSec = head && head.endsAt ? Math.max(0, Math.ceil((head.endsAt - Date.now()) / 1000)) : 0;
    const headTot = Math.max(1, (head && head.unitSec) || (headTroop ? headTroop.trainSec : 20));
    const headPct = Math.min(100, Math.round(((headTot - remSec) / headTot) * 100));
    const hasUnboosted = gameState.armyQueue.some(q => !q.adBoosted);
    const armyAdRem = typeof getAdRemaining === "function" ? getAdRemaining("army_train") : 0;
    const queueChips = gameState.armyQueue.slice(0, 10).map((item, idx) => {
      const t = getRaidTroopById(item.troopId);
      return `
        <button onclick="cancelArmyQueueItem(${idx})" title="İptal Et (%50 İade)" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-noir-950 border ${idx === 0 ? "border-crimson-500/60 text-crimson-300" : "border-white/[0.08] text-zinc-300"} hover:border-crimson-400 text-[10px] font-semibold">
          <i class="fa-solid ${t ? t.icon : "fa-user"} text-[9px]"></i>
          <span>${t ? t.name : item.troopId}</span>
          <i class="fa-solid fa-xmark text-zinc-500"></i>
        </button>
      `;
    }).join("");
    const extraCount = gameState.armyQueue.length > 10 ? `<span class="text-[10px] text-zinc-400 px-1">+${gameState.armyQueue.length - 10}</span>` : "";

    liveStrips.push(`
      <div class="ui-card border-l-[3px] !border-l-crimson-500 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2 min-w-0">
            <i class="fa-solid ${headTroop ? headTroop.icon : "fa-person-military-rifle"} text-crimson-400 text-xs flex-shrink-0"></i>
            <span class="text-xs font-bold text-white truncate">Eğitim (${gameState.armyQueue.length}): ${headTroop ? headTroop.name : head.troopId}</span>
            <span id="hq-army-timer" class="font-mono text-xs font-bold text-crimson-300 bg-noir-950 border border-white/[0.08] px-2 py-0.5 rounded">${formatDuration(remSec)}</span>
            <span class="text-[10px] text-zinc-400">Toplam: <strong id="hq-army-total-timer" class="font-mono text-zinc-200">${formatDuration(queueStats.totalRemainingSec)}</strong></span>
          </div>
          <div class="flex items-center gap-1.5">
            ${hasUnboosted ? `
              <button onclick="watchRewardedAd('army_train')" ${armyAdRem <= 0 ? "disabled" : ""} class="ui-btn-primary ui-btn-gold !py-1 !px-2.5 !text-[11px]">
                <i class="fa-solid fa-clapperboard"></i> -%50 (${armyAdRem}/${typeof AD_LIMITS !== "undefined" ? AD_LIMITS.army_train : 4})
              </button>
            ` : `<span class="ui-pill text-emerald-400"><i class="fa-solid fa-bolt"></i>Hızlandırıldı</span>`}
            <button onclick="cancelAllArmyQueue()" class="ui-btn-secondary !py-1 !px-2.5 !text-[11px] text-crimson-300" title="Tümünü İptal (%50 İade)">
              Tümünü İptal
            </button>
          </div>
        </div>
        <div class="w-full bg-noir-950 h-1.5 rounded-full overflow-hidden">
          <div id="hq-army-bar" class="bg-crimson-500 h-full transition-all duration-300" style="width: ${headPct}%"></div>
        </div>
        <div class="flex flex-wrap items-center gap-1">${queueChips}${extraCount}</div>
      </div>
    `);
  }

  // 3) ÜS İÇİ 3 KOMPAKT ALT SEKME ŞERİDİ
  const tabBtnClass = (key) => activeHqSubTab === key
    ? "px-3 py-1.5 rounded-lg text-xs font-bold transition-colors bg-noir-800 text-white border border-white/[0.12] flex items-center gap-1.5"
    : "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors text-zinc-400 hover:text-white border border-transparent flex items-center gap-1.5";

  const subTabsHtml = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-1 bg-noir-950 p-1 rounded-xl border border-white/[0.08] w-fit">
        <button onclick="switchHqSubTab('launder')" class="${tabBtnClass("launder")}">
          <i class="fa-solid fa-money-bill-transfer text-emerald-400 text-[11px]"></i> Aklama & Durum
        </button>
        <button onclick="switchHqSubTab('buildings')" class="${tabBtnClass("buildings")}">
          <i class="fa-solid fa-building-shield text-gold-400 text-[11px]"></i> Üs Binaları
          <span class="text-[10px] font-mono text-zinc-400">Sv.${cmdLvl}</span>
        </button>
        <button onclick="switchHqSubTab('crew')" class="${tabBtnClass("crew")}">
          <i class="fa-solid fa-mask text-zinc-300 text-[11px]"></i> Soygun Ekibi
          <span class="text-[10px] font-mono text-zinc-400">${heistStats.totalCrew}</span>
        </button>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
        <span class="ui-pill">Tesis: <strong class="text-white">${builtFacs}/${maxSlots}</strong></span>
        <span class="ui-pill">Mahzen: <strong class="text-amber-300">${formatMoney(defStats.protectedFloor)}</strong></span>
        <span class="ui-pill">Aklama: <strong class="text-sky-400">${formatMoney(lStats.ratePerMin)}/dk</strong></span>
      </div>
    </div>
  `;

  // 4) SEÇİLİ ALT SEKME İÇERİĞİ
  let tabBodyHtml = "";

  if (activeHqSubTab === "launder") {
    const feePctStr = (lStats.feeRate * 100).toFixed(1).replace(".0", "");
    let launderSectionHtml = "";
    if (gameState.activeLaunder) {
      const ln = gameState.activeLaunder;
      launderSectionHtml = `
        <div class="ui-card flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-8 h-8 rounded-lg bg-noir-950 border border-white/[0.08] flex items-center justify-center text-emerald-400 text-sm flex-shrink-0">
              <i class="fa-solid fa-money-bill-transfer"></i>
            </span>
            <div class="min-w-0">
              <h3 class="text-xs font-bold text-white">Kara Para Aklama Merkezi (Sv.${lStats.lvl})</h3>
              <p class="text-[11px] text-zinc-400">Aktif işlem yukarıdaki canlı şeritten takip ediliyor. Komisyon: <strong class="text-crimson-300">-${formatMoney(ln.feeAmount)}</strong></p>
            </div>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <span class="ui-pill">Limit: <strong class="text-gold-400">${formatMoney(lStats.maxBatch)}</strong></span>
            <span class="ui-pill">Komisyon: <strong class="text-crimson-300">%${feePctStr}</strong></span>
            ${lStats.respectSpeedBonus > 0 ? `<span class="ui-pill text-purple-300">İtibar: <strong>+%${Math.round(lStats.respectSpeedBonus * 100)}</strong></span>` : ""}
          </div>
        </div>
      `;
    } else {
      const canLaunderAny = (gameState.cash || 0) >= 10;
      const defaultVal = Math.min(gameState.cash || 0, lStats.maxBatch);
      const defaultQuote = calcLaunderQuote(defaultVal);
      launderSectionHtml = `
        <div class="ui-card space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
            <div class="flex items-center gap-2">
              <span class="w-8 h-8 rounded-lg bg-noir-950 border border-white/[0.08] flex items-center justify-center text-emerald-400 text-sm flex-shrink-0">
                <i class="fa-solid fa-money-bill-transfer"></i>
              </span>
              <div>
                <h3 class="text-xs font-bold text-white">Kara Para Aklama Merkezi (Sv.${lStats.lvl})</h3>
                <p class="text-[11px] text-zinc-400">Kirli paranı zamanla yağmalanamaz Temiz Paraya çevir.</p>
              </div>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <span class="ui-pill">Limit: <strong class="text-gold-400">${formatMoney(lStats.maxBatch)}</strong></span>
              <span class="ui-pill">Komisyon: <strong class="text-crimson-300">%${feePctStr}</strong></span>
              ${lStats.respectSpeedBonus > 0 ? `<span class="ui-pill text-purple-300">İtibar: <strong>+%${Math.round(lStats.respectSpeedBonus * 100)}</strong></span>` : ""}
              <span class="ui-pill">Kirli: <strong class="text-emerald-400">${formatMoney(gameState.cash)}</strong></span>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-2 items-center">
            <div class="lg:col-span-5">
              <input type="number" id="launder-amount-input" min="10" max="${lStats.maxBatch}" value="${defaultVal >= 10 ? defaultVal : ""}" oninput="updateLaunderPreview()" placeholder="Aklanacak Kirli Para..." class="w-full bg-noir-950 border border-white/[0.1] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500">
            </div>
            <div class="lg:col-span-4 flex gap-1.5">
              <button onclick="setLaunderPct(0.25)" class="ui-btn-secondary flex-1 !py-2">%25</button>
              <button onclick="setLaunderPct(0.50)" class="ui-btn-secondary flex-1 !py-2">%50</button>
              <button onclick="setLaunderPct(1.00)" class="ui-btn-secondary flex-1 !py-2 text-emerald-300">Maks</button>
            </div>
            <div class="lg:col-span-3">
              <button onclick="startLaunderingFromInput()" ${!canLaunderAny ? "disabled" : ""} class="ui-btn-primary ui-btn-gold w-full !py-2">
                <i class="fa-solid fa-play"></i> Aklamayı Başlat
              </button>
            </div>
          </div>

          <div id="launder-quote-preview" class="bg-noir-950 border border-white/[0.06] rounded-lg px-3 py-2 text-[11px]">
            ${defaultVal >= 10 ? `
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-zinc-400">Komisyon (%${feePctStr}): <strong class="text-crimson-300">-${formatMoney(defaultQuote.fee)}</strong></span>
                <span class="text-zinc-400">Temiz Kasaya: <strong class="text-gold-400">+${formatMoney(defaultQuote.net)}</strong></span>
                <span class="text-zinc-400">Süre: <strong class="text-sky-400">${formatDuration(defaultQuote.durationSec)}</strong></span>
              </div>
            ` : `<span class="text-zinc-500">Aklamak için en az <strong>$10</strong> Kirli Paraya ihtiyacın var.</span>`}
          </div>
        </div>
      `;
    }

    // Yeraltı Kışlası & Baskın Ordusu (kompakt p-3)
    const barracksLvl = getBarracksLevel();
    const barracksCap = getBarracksCapacity();
    const armyStats = getRaidArmyStats(gameState.raidArmy);
    const usedSpace = armyStats.totalSpace + queueStats.queuedSpace;
    const freeSpace = Math.max(0, barracksCap - usedSpace);
    const readyPct = Math.min(100, Math.round((armyStats.totalSpace / Math.max(1, barracksCap)) * 100));
    const queuedPct = Math.min(100 - readyPct, Math.round((queueStats.queuedSpace / Math.max(1, barracksCap)) * 100));
    const totalSpendableForArmy = getTotalSpendableMoney();

    const troopsCardsHtml = (typeof RAID_TROOPS_DATA !== "undefined" ? RAID_TROOPS_DATA : []).map(t => {
      const locked = barracksLvl < t.reqBarracksLvl;
      const owned = (gameState.raidArmy && gameState.raidArmy[t.id]) || 0;
      const queued = (gameState.armyQueue || []).filter(q => q.troopId === t.id).length;
      const maxFit = Math.floor(freeSpace / t.housingSpace);
      const canTrain1 = !locked && maxFit >= 1 && totalSpendableForArmy >= t.cost;
      const canTrain5 = !locked && maxFit >= 5 && totalSpendableForArmy >= t.cost * 5;
      const maxTrainable = !locked ? Math.min(maxFit, Math.floor(totalSpendableForArmy / t.cost)) : 0;

      return `
        <div class="bg-noir-950 rounded-xl p-3 border border-white/[0.08] ${locked ? "opacity-65" : ""} flex flex-col justify-between gap-2">
          <div class="space-y-1.5">
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <div class="w-8 h-8 rounded-lg bg-noir-850 border border-white/[0.08] ${locked ? "text-zinc-500" : "text-crimson-400"} flex items-center justify-center text-sm flex-shrink-0">
                  <i class="fa-solid ${locked ? "fa-lock" : t.icon}"></i>
                </div>
                <div class="min-w-0">
                  <span class="text-[10px] font-semibold text-zinc-400 block truncate">Kademe ${t.tier} • ${t.role}</span>
                  <h4 class="font-bold text-xs text-white truncate">${t.name}</h4>
                </div>
              </div>
              <div class="text-right flex-shrink-0">
                <span class="ui-pill !text-[10px] text-white">Hazır: ${owned}</span>
                ${queued > 0 ? `<span class="block text-[10px] text-amber-400 font-semibold mt-0.5">+${queued} sırada</span>` : ""}
              </div>
            </div>
            <div class="flex flex-wrap gap-1 text-[10px]">
              <span class="ui-pill !text-[10px] text-crimson-300">Saldırı ${t.attack}</span>
              <span class="ui-pill !text-[10px] text-sky-300">Savunma ${t.defense}</span>
              <span class="ui-pill !text-[10px]">Alan ${t.housingSpace}</span>
              <span class="ui-pill !text-[10px] text-gold-400">${formatMoney(t.cost)} • ${formatDuration(t.trainSec)}</span>
            </div>
          </div>
          ${locked ? `
            <div class="w-full py-1.5 px-2.5 rounded-lg bg-noir-850 border border-white/[0.06] text-zinc-500 font-semibold text-[11px] text-center">
              <i class="fa-solid fa-lock mr-1"></i> Kışla Sv.${t.reqBarracksLvl} Gerekli
            </div>
          ` : `
            <div class="grid grid-cols-3 gap-1.5">
              <button onclick="trainRaidTroop('${t.id}', 1)" ${!canTrain1 ? "disabled" : ""} class="ui-btn-primary !py-1.5 !px-2 !text-[11px]">
                +1 Eğit
              </button>
              <button onclick="trainRaidTroop('${t.id}', 5)" ${!canTrain5 ? "disabled" : ""} class="ui-btn-secondary !py-1.5 !px-2 !text-[11px]">
                +5
              </button>
              <button onclick="trainRaidTroop('${t.id}', 'max')" ${maxTrainable <= 0 ? "disabled" : ""} class="ui-btn-secondary !py-1.5 !px-2 !text-[11px] text-gold-400">
                Maks (${maxTrainable})
              </button>
            </div>
          `}
        </div>
      `;
    }).join("");

    const barracksSectionHtml = `
      <div class="ui-card space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
          <div class="flex items-center gap-2">
            <span class="w-8 h-8 rounded-lg bg-noir-950 border border-white/[0.08] flex items-center justify-center text-crimson-400 text-sm flex-shrink-0">
              <i class="fa-solid fa-person-military-rifle"></i>
            </span>
            <div>
              <h3 class="text-xs font-bold text-white">Yeraltı Kışlası & Baskın Ordusu (Sv.${barracksLvl})</h3>
              <p class="text-[11px] text-zinc-400">Hazır birlikler üssüne <strong class="text-sky-400">+${armyStats.totalDefense.toLocaleString()} Savunma</strong> verir.</p>
            </div>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <span class="ui-pill">Kapasite: <strong class="text-gold-400">${usedSpace}/${barracksCap}</strong></span>
            <span class="ui-pill">Saldırı: <strong class="text-crimson-300">${armyStats.totalAttack.toLocaleString()}</strong></span>
            <span class="ui-pill">Hazır: <strong class="text-emerald-400">${armyStats.totalCount}</strong></span>
          </div>
        </div>
        <div class="space-y-1">
          <div class="w-full bg-noir-950 h-1.5 rounded-full overflow-hidden flex">
            <div class="bg-crimson-600 h-full transition-all duration-300" style="width: ${readyPct}%"></div>
            <div class="bg-amber-500/70 h-full transition-all duration-300" style="width: ${queuedPct}%"></div>
          </div>
          <div class="flex justify-between text-[10px] text-zinc-500">
            <span>Hazır: <strong class="text-zinc-300">${armyStats.totalSpace}</strong> • Eğitimde: <strong class="text-amber-300">${queueStats.queuedSpace}</strong></span>
            <span>Boş Alan: <strong class="text-emerald-400">${freeSpace}</strong></span>
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          ${troopsCardsHtml}
        </div>
      </div>
    `;

    tabBodyHtml = launderSectionHtml + barracksSectionHtml;
  } else if (activeHqSubTab === "buildings") {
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
        btnLabel = `<i class="fa-solid fa-hammer"></i> Yükseltiliyor (Sv.${lvl + 1})...`;
      } else if (isMax) {
        btnLabel = `<i class="fa-solid fa-crown"></i> Maksimum Seviye`;
      } else if (lockedByTownHall) {
        btnLabel = `<i class="fa-solid fa-lock"></i> Komuta Sv.${lvl + 1} Gerekli`;
      } else if (busyBuilding) {
        btnLabel = `<i class="fa-solid fa-clock"></i> İnşaat Ekibi Meşgul`;
      } else {
        btnLabel = `<i class="fa-solid fa-arrow-up-from-bracket"></i> ${lvl === 0 ? "İnşa Et (Sv.1)" : `Yükselt (Sv.${lvl + 1})`} — ${formatMoney(cost)} • ${formatDuration(durSec)}`;
      }

      const accentClass = isThisBuilding
        ? "border-l-[3px] !border-l-amber-500"
        : bld.isTownHall
          ? "border-l-[3px] !border-l-gold-500"
          : lockedByTownHall
            ? "opacity-75"
            : "";

      return `
        <div class="ui-card ${accentClass} flex flex-col justify-between gap-2.5">
          <div class="flex items-start gap-2.5">
            <div class="w-9 h-9 rounded-lg bg-noir-950 border border-white/[0.08] ${bld.isTownHall ? "text-gold-400" : "text-zinc-300"} flex items-center justify-center text-sm flex-shrink-0">
              <i class="fa-solid ${bld.icon}"></i>
            </div>
            <div class="flex-grow min-w-0">
              <div class="flex items-center justify-between gap-1.5">
                <h4 class="font-bold text-xs sm:text-sm text-white truncate">${bld.name}</h4>
                <span class="ui-pill !text-[10px] ${bld.isTownHall ? "text-gold-400" : "text-zinc-300"} flex-shrink-0">Sv. ${lvl}/${bld.maxLvl}</span>
              </div>
              <p class="text-[11px] text-zinc-400 mt-0.5 leading-snug">${bld.desc}</p>
              <div class="mt-1.5 text-[11px] font-semibold text-emerald-400">
                <i class="fa-solid fa-circle-info mr-1 text-[10px]"></i>${bld.effectText}
              </div>
            </div>
          </div>
          <button onclick="upgradeHqBuilding('${bld.id}')" ${!canUp ? "disabled" : ""} class="${bld.isTownHall ? "ui-btn-primary ui-btn-gold" : "ui-btn-secondary"} w-full !py-2">
            ${btnLabel}
          </button>
        </div>
      `;
    }).join("");

    tabBodyHtml = `
      <div class="space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <h3 class="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
            <i class="fa-solid fa-building-shield text-gold-400"></i> Üs Binaları (Belediye Sınırı: Sv.${cmdLvl})
          </h3>
          <span class="text-[11px] text-zinc-500">Önce Kirli, yetmezse Temiz Paradan ödenir</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          ${buildingsHtml}
        </div>
      </div>
    `;
  } else {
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
        <div class="ui-card ${locked ? "opacity-70" : owned > 0 ? "border-l-[3px] !border-l-emerald-500" : ""} flex flex-col justify-between gap-2.5">
          <div class="space-y-1.5">
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-9 h-9 rounded-lg bg-noir-950 border border-white/[0.08] flex items-center justify-center text-sm ${locked ? "text-zinc-500" : "text-gold-400"} flex-shrink-0">
                  <i class="fa-solid ${locked ? "fa-lock" : member.icon}"></i>
                </div>
                <div class="min-w-0">
                  <span class="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block truncate">${member.role}</span>
                  <h4 class="font-bold text-xs sm:text-sm text-white truncate">${member.name}</h4>
                </div>
              </div>
              <span class="ui-pill !text-[10px] text-white flex-shrink-0">${owned}/${maxPerType}</span>
            </div>
            <p class="text-[11px] text-zinc-400 leading-snug">${member.desc}</p>
            <div class="flex flex-wrap gap-1">
              <span class="ui-pill !text-[10px] text-emerald-400">+${formatMoney(scaledCash)}/dk</span>
              <span class="ui-pill !text-[10px] text-sky-400">+${member.baseXp} XP/dk</span>
              <span class="ui-pill !text-[10px] text-zinc-300">%${Math.round(member.lootChance * 100)} Eşya</span>
            </div>
          </div>
          <button onclick="hireHeistMember('${member.id}')" ${!canHire ? "disabled" : ""} class="${canHire ? "ui-btn-primary" : "ui-btn-secondary"} w-full !py-2">
            <i class="fa-solid fa-user-plus"></i> ${locked ? `Komuta Sv.${member.reqCommandLvl} Gerekli` : isFull ? `Kadro Dolu (${owned}/${maxPerType})` : `İşe Al (${formatMoney(cost)})`}
          </button>
        </div>
      `;
    }).join("");

    tabBodyHtml = `
      <div class="space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <h3 class="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
            <i class="fa-solid fa-mask text-zinc-400"></i> Otomatik Soygun Ekibi (Her 60 sn Vurgun)
          </h3>
          <span class="text-[11px] text-zinc-500">Komuta Sv.${cmdLvl} ile rol başı maks. ${maxPerType} üye</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          ${crewHtml}
        </div>
      </div>
    `;
  }

  mainContent.innerHTML = `
    ${liveStrips.length > 0 ? `<div class="space-y-2">${liveStrips.join("")}</div>` : ""}
    ${subTabsHtml}
    ${tabBodyHtml}
  `;
}