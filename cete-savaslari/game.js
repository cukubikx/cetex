// ==========================================
// 2. OYUN DURUMU (STATE) & KAYIT SİSTEMİ
// ==========================================
const DEFAULT_STATE = {
name: "Vito",
level: 1,
xp: 0,
cash: 15,
bank: 0,
energy: 25,
maxEnergy: 25,
stamina: 10,
maxStamina: 10,
health: 100,
maxHealth: 100,
baseAttack: 10,
baseDefense: 10,
skillPoints: 0,
mafiaSize: 1,
wins: 0,
jobsDone: 0,
inventory: { w1: 1 },
jobMastery: {},
conqueredRegions: {},
rivalFamilies: {},
council: {},
luxuryOwned: {},
wantedHeat: 0,
policeConnLevel: 0,
properties: {},
propertyUpgrades: {},
facilities: {},
facilityStock: {},
clubStock: {},
clubOnSale: {},
clubSalesVault: 0,
clubSalesXp: 0,
clubOwnedLevel: 0,
clubMarketDemand: 1.15,
clubMarketTrend: "up",
soundEnabled: true,
lastTickTime: Date.now(),
eventCounter: 0,
eventThreshold: 7,
plannedHeistCooldowns: {},
contracts: [],
contractsCompleted: 0,
barbutStreak: 0,
hqBuilt: true,
hqBuildings: { b_command: 1, b_laundry: 1, b_barracks: 1, b_vault: 0, b_defense_wall: 0, b_heist_room: 0, b_armory: 0, b_logistics: 0 },
hqUpgrade: null,
activeLaunder: null,
raidArmy: {},
armyQueue: [],
activeRaidTarget: null,
heistCrew: {},
heistVaultCash: 0,
heistVaultXp: 0,
heistLootLog: [],
vaultCash: 0,
intoxication: 0,
activeWork: null,
workCompleted: 0,
adRewards: { date: "", counts: {}, heistAdUsed: {} },
passiveTree: {},
achievementsClaimed: {},
stats: {
totalCashEarned: 15,
totalEnergySpent: 0,
lootDrops: 0
},
timers: {
energy: 120,
clubSales: 20,
stamina: 120,
health: 90,
income: 60,
intox: 45,
heist: 60,
wanted: 40,
market: 240,
contracts: 1200
},
logs: [
{ time: "Başlangıç", text: "Şehre yeni indin. Cebinde $15 ve belinde sustalı bıçak var. Küçük işlerle başla, tesislerini kur ve kendi gece kulübünde satış yap!", type: "info" }
]
};
let gameState = JSON.parse(JSON.stringify(DEFAULT_STATE));
let activeTab = "jobs";
let activeProfileSubTab = "overview";
let activePropSubTab = "buildings";
let activeJobTier = 1;
let activeShopFilter = "all";
let currentRivals = [];
function getActiveStorageKey() {
return currentAuthUser ? `cete_savaslari_save_v1_user_${currentAuthUser.id}` : "cete_savaslari_save_v1";
}
function hydrateGameState(parsed, runOffline = true) {
gameState = JSON.parse(JSON.stringify(DEFAULT_STATE));
let hadSave = false;
if (parsed && typeof parsed === "object") {
hadSave = true;
gameState = { ...JSON.parse(JSON.stringify(DEFAULT_STATE)), ...parsed };
gameState.timers = { ...DEFAULT_STATE.timers, ...(parsed.timers || {}) };
gameState.stats = { ...DEFAULT_STATE.stats, ...(parsed.stats || {}) };
gameState.passiveTree = parsed.passiveTree || {};
gameState.achievementsClaimed = parsed.achievementsClaimed || {};
gameState.conqueredRegions = parsed.conqueredRegions || {};
gameState.rivalFamilies = parsed.rivalFamilies || {};
gameState.council = parsed.council || {};
gameState.luxuryOwned = parsed.luxuryOwned || {};
gameState.plannedHeistCooldowns = parsed.plannedHeistCooldowns || {};
gameState.wantedHeat = parsed.wantedHeat || 0;
gameState.policeConnLevel = parsed.policeConnLevel || 0;
gameState.activeWork = parsed.activeWork || null;
gameState.workCompleted = parsed.workCompleted || 0;
gameState.adRewards = parsed.adRewards || { date: "", counts: {}, heistAdUsed: {} };
if (!gameState.adRewards.counts) gameState.adRewards.counts = {};
if (!gameState.adRewards.heistAdUsed) gameState.adRewards.heistAdUsed = {};
if (typeof parsed.soundEnabled === "boolean") gameState.soundEnabled = parsed.soundEnabled;
if (gameState.jobMastery) {
for (const k in gameState.jobMastery) {
if (typeof gameState.jobMastery[k] === "number") {
gameState.jobMastery[k] = { tier: 0, count: gameState.jobMastery[k], xp: gameState.jobMastery[k] };
} else if (typeof gameState.jobMastery[k].xp !== "number") {
const m = gameState.jobMastery[k];
const jObj = JOBS_DATA.find(x => x.id === k);
const stepVal = jObj ? jObj.masterySteps : 15;
m.xp = (m.tier || 0) * stepVal + (m.count || 0);
}
}
}
gameState.hqBuildings = { ...DEFAULT_STATE.hqBuildings, ...(parsed.hqBuildings || {}) };
if (typeof ensureBaseState === "function") ensureBaseState(parsed);
gameState.heistCrew = parsed.heistCrew || {};
gameState.propertyUpgrades = parsed.propertyUpgrades || {};
gameState.clubStock = parsed.clubStock || {};
gameState.clubOnSale = parsed.clubOnSale || {};
gameState.clubSalesVault = parsed.clubSalesVault || 0;
gameState.clubSalesXp = parsed.clubSalesXp || 0;
if (!parsed.clubStock && parsed.facilityStock) {
const cap = getClubStorageCap();
let used = 0;
for (const fid in parsed.facilityStock) {
const amt = parsed.facilityStock[fid] || 0;
const move = Math.min(amt, Math.max(0, cap - used));
if (move > 0) {
gameState.clubStock[fid] = move;
gameState.facilityStock[fid] = amt - move;
used += move;
}
}
}
}
if (!Array.isArray(gameState.contracts) || gameState.contracts.length === 0) {
generateContracts(false);
}
if (runOffline && hadSave && gameState.lastTickTime) {
processOfflineProgress();
}
gameState.lastTickTime = Date.now();
generateRivals();
}
function loadGame() {
const saved = localStorage.getItem(getActiveStorageKey());
let parsed = null;
if (saved) {
try {
parsed = JSON.parse(saved);
} catch (e) {
console.error("Kayıt yüklenirken hata:", e);
}
}
hydrateGameState(parsed, true);
saveGame(false);
updateUI();
}
function saveGame(forceCloud = false) {
gameState.lastTickTime = Date.now();
localStorage.setItem(getActiveStorageKey(), JSON.stringify(gameState));
if (currentAuthUser) {
scheduleCloudSave(forceCloud);
}
}
// ==========================================
// 2.2 YENİ MEKANİK YARDIMCILARI (LÜKS, KONSEY, POLİS, BÖLGELER)
// ==========================================
function getLuxuryStats() {
let totalRespect = 0;
let bonusEnergy = 0;
let bonusStamina = 0;
let passiveCash = 0;
let count = 0;
for (const item of LUXURY_ITEMS_DATA) {
if (gameState.luxuryOwned && gameState.luxuryOwned[item.id]) {
totalRespect += item.respect;
bonusEnergy += item.maxEnergyBonus;
bonusStamina += item.maxStaminaBonus;
passiveCash += item.passiveCash;
count++;
}
}
let statusTitle = "Varoş Sakini";
let cardBorder = "border-gold-500/25";
let avatarIcon = "fa-hat-cowboy";
if (totalRespect >= 1800) { statusTitle = "Küresel Yeraltı İmparatoru"; cardBorder = "border-purple-400/80 shadow-2xl"; avatarIcon = "fa-crown"; }
else if (totalRespect >= 900) { statusTitle = "Dokunulmaz Kartel Baronu"; cardBorder = "border-gold-400/80 shadow-xl"; avatarIcon = "fa-gem"; }
else if (totalRespect >= 400) { statusTitle = "Şehir Eliti & Milyoner"; cardBorder = "border-amber-400/60"; avatarIcon = "fa-champagne-glasses"; }
else if (totalRespect >= 120) { statusTitle = "Yükselen Mafya Patronu"; cardBorder = "border-emerald-500/40"; avatarIcon = "fa-user-tie"; }
else if (totalRespect >= 25) { statusTitle = "Tanınan İsim"; }
return { totalRespect, bonusEnergy, bonusStamina, passiveCash, count, statusTitle, cardBorder, avatarIcon };
}
function getEffectiveMaxEnergy() {
return gameState.maxEnergy + getLuxuryStats().bonusEnergy;
}
function getEffectiveMaxStamina() {
return gameState.maxStamina + getLuxuryStats().bonusStamina;
}
function isCouncilActive(capoId) {
return Boolean(gameState.council && gameState.council[capoId] && gameState.council[capoId].hired);
}
function getCouncilBonuses() {
let extraAtk = 0;
let extraDef = 0;
for (const capo of COUNCIL_DATA) {
const cState = gameState.council && gameState.council[capo.id];
if (cState && cState.hired && cState.equippedItem) {
const it = ITEMS_DATA.find(i => i.id === cState.equippedItem);
if (it) {
extraAtk += it.attack * 3;
extraDef += it.defense * 3;
}
}
}
return {
extraAtk,
extraDef,
warLootBonus: isCouncilActive("capo_luca") ? 0.15 : 0,
bribeDiscount: isCouncilActive("capo_tom") ? 0.30 : 0,
autoWantedDecay: isCouncilActive("capo_tom"),
propIncomeBonus: isCouncilActive("capo_salvatore") ? 0.18 : 0,
autoBankFraction: 0,
launderSpeedBonus: isCouncilActive("capo_salvatore") ? 0.25 : 0,
jobChanceAdd: isCouncilActive("capo_elena") ? 6 : 0,
jobCashBonus: isCouncilActive("capo_elena") ? 0.15 : 0,
damageReduction: isCouncilActive("capo_marco") ? 0.35 : 0
};
}
function getRegionBonuses() {
const cr = gameState.conqueredRegions || {};
return {
varosCashBonus: cr[1] ? 0.08 : 0,
wantedDecayBonus: cr[2] ? 0.25 : 0,
shopDiscount: cr[3] ? 0.12 : 0,
clubSaleBonus: cr[4] ? 0.20 : 0,
bankHalfFee: Boolean(cr[5]),
bankInterestRate: cr[5] ? 0.0015 : 0,
globalEmpireBonus: cr[6] ? 0.15 : 0
};
}
function getWantedStars() {
return Math.min(5, Math.floor((gameState.wantedHeat || 0) / 20));
}
function getWantedDecayInterval() {
const rb = getRegionBonuses();
const connLevel = gameState.policeConnLevel || 0;
let baseSec = 40 - (connLevel * 4);
if (isCouncilActive("capo_tom")) baseSec -= 6;
if (rb.wantedDecayBonus > 0) baseSec = Math.floor(baseSec * (1 - rb.wantedDecayBonus));
return Math.max(8, baseSec);
}
function getBribeCost() {
  const heat = gameState.wantedHeat || 0;
  if (heat <= 0) return 0;
  const cb = getCouncilBonuses();
  const baseRaw = heat * (1.2 + gameState.level * 1.1);
  const wealthScale = (heat / 100) * (gameState.cash * 0.035 + calculateMinuteIncome() * 0.6);
  return Math.max(5, Math.floor((baseRaw + wealthScale) * (1 - cb.bribeDiscount)));
}
function addWantedHeat(amount, silent = false) {
const oldStars = getWantedStars();
gameState.wantedHeat = Math.min(100, (gameState.wantedHeat || 0) + amount);
const newStars = getWantedStars();
// 4 veya 5 yıldızda polis baskını riski (%18 ihtimalle üstündeki nakde el koyma)
if (newStars >= 4 && gameState.cash > 20 && Math.random() < 0.18) {
const fineRate = Math.max(0.06, 0.22 - (gameState.policeConnLevel || 0) * 0.015);
const fine = Math.floor(gameState.cash * fineRate);
if (fine > 0) {
gameState.cash = Math.max(0, gameState.cash - fine);
gameState.wantedHeat = Math.max(20, gameState.wantedHeat - 25);
if (!silent) {
SoundFX.playSiren();
addLog(`POLİS BASKINI! Aranma seviyen ${newStars} yıldıza çıkınca polis üstündeki ${formatMoney(fine)} nakde el koydu!`, "danger");
showBanner(
"🚨 POLİS BASKINI!",
`Aranma seviyen <strong>${newStars} Yıldıza</strong> ulaştı ve ekipler baskın düzenledi! Üzerindeki nakitten <strong class="text-crimson-400">-${formatMoney(fine)}</strong> el konuldu. Paranı İsviçre Bankasında sakla veya rüşvet ver!`,
"danger"
);
}
return fine;
}
} else if (!silent && newStars > oldStars && newStars >= 3) {
addLog(`Aranma seviyen ${newStars} yıldıza yükseldi! Dikkatli ol.`, "danger");
}
return 0;
}
function bribePolice() {
const heat = gameState.wantedHeat || 0;
if (heat <= 0) return;
const cost = getBribeCost();
if (gameState.cash < cost) {
showBanner("Yetersiz Nakit!", `Emniyetteki dosyaları yaktırmak için <strong>${formatMoney(cost)}</strong> nakit rüşvet gerekiyor.`, "danger");
return;
}
gameState.cash -= cost;
gameState.wantedHeat = 0;
addLog(`Emniyete ${formatMoney(cost)} rüşvet verildi. Aranma seviyesi sıfırlandı!`, "success");
showBanner("Dosyalar Yakıldı!", `Savcı ve emniyet müdürü payını aldı. Aranma seviyen tamamen sıfırlandı!`, "success");
saveGame();
updateUI();
}
function getPoliceConnCost() {
  const lvl = gameState.policeConnLevel || 0;
  return Math.floor(220 * Math.pow(1.62, lvl));
}
function upgradePoliceConnection() {
const lvl = gameState.policeConnLevel || 0;
if (lvl >= 10) return;
const cost = getPoliceConnCost();
if (gameState.cash < cost) {
showBanner("Yetersiz Nakit!", `Yeni emniyet bağlantısı kurmak için <strong>${formatMoney(cost)}</strong> gerekiyor.`, "danger");
return;
}
gameState.cash -= cost;
gameState.policeConnLevel = lvl + 1;
addLog(`Emniyet bağlantısı güçlendirildi: Seviye ${lvl + 1}/10.`, "gold");
showBanner("Yeni Polis Bağlantısı!", `Artık emniyette daha yüksek rütbeli adamların var! Aranma seviyen daha hızlı düşecek.`, "success");
saveGame();
updateUI();
}
function openPoliceModal() {
switchTab("bank");
}
// ==========================================
// 2.5 PASİF YETENEK AĞACI HESAPLAMA MOTORU
// ==========================================
function getPassiveLvl(nodeId) {
return (gameState.passiveTree && gameState.passiveTree[nodeId]) || 0;
}
function getPassiveNodeCost(node, currentLvl) {
return Math.floor(node.baseCost * Math.pow(node.costMult, currentLvl));
}
function getPassiveBonuses() {
const rb = getRegionBonuses();
const cb = getCouncilBonuses();
const heistCashMult = 1 + (getPassiveLvl("p_heist_cut") * 0.015) + (getPassiveLvl("p_shadow_syndicate") * 0.025) + rb.varosCashBonus + cb.jobCashBonus;
const heistXpMult = 1 + (getPassiveLvl("p_street_rep") * 0.012);
const masterySpeedBonus = getPassiveLvl("p_mastery_eye") * 0.02;
const dropChanceAdd = getPassiveLvl("p_loot_sense") * 0.005;
const energyInterval = Math.max(30, Math.round(120 - getPassiveLvl("p_energy_regen") * 2));
const staminaInterval = Math.max(30, Math.round(120 - getPassiveLvl("p_stam_regen") * 2));
const healthInterval = Math.max(25, Math.round(90 - getPassiveLvl("p_hp_regen") * 1.5));
const intoxInterval = Math.max(15, Math.round(45 - getPassiveLvl("p_liver_steel") * 1.5));
const healDiscount = Math.min(0.50, getPassiveLvl("p_private_doc") * 0.03);
const propIncomeMult = 1 + (getPassiveLvl("p_prop_income") * 0.015) + (getPassiveLvl("p_cartel_monopoly") * 0.025) + cb.propIncomeBonus + rb.globalEmpireBonus;
const rawBankFee = Math.max(0.004, 0.10 - getPassiveLvl("p_bank_launder") * 0.004);
const bankFeeRate = rb.bankHalfFee ? (rawBankFee * 0.5) : rawBankFee;
const clubSaleMult = 1 + (getPassiveLvl("p_club_vip") * 0.015) + rb.clubSaleBonus;
const heistCrewMult = 1 + (getPassiveLvl("p_heist_passive") * 0.02) + (getPassiveLvl("p_cartel_monopoly") * 0.025) + rb.globalEmpireBonus;
const atkMult = 1 + (getPassiveLvl("p_atk_mult") * 0.01) + (getPassiveLvl("p_don_authority") * 0.015) + rb.globalEmpireBonus;
const defMult = 1 + (getPassiveLvl("p_def_mult") * 0.01) + (getPassiveLvl("p_don_authority") * 0.015) + rb.globalEmpireBonus;
const warLootMult = 1 + (getPassiveLvl("p_war_loot") * 0.02) + cb.warLootBonus;
const recruitDiscount = Math.min(0.45, getPassiveLvl("p_recruit_disc") * 0.015);
return {
heistCashMult,
heistXpMult,
masterySpeedBonus,
dropChanceAdd,
energyInterval,
staminaInterval,
healthInterval,
intoxInterval,
healDiscount,
propIncomeMult,
bankFeeRate,
clubSaleMult,
heistCrewMult,
atkMult,
defMult,
warLootMult,
recruitDiscount
};
}
function upgradePassiveNode(nodeId) {
let targetNode = null;
for (const branch of PASSIVE_BRANCHES) {
const found = branch.nodes.find(n => n.id === nodeId);
if (found) { targetNode = found; break; }
}
if (!targetNode) return;
const currentLvl = getPassiveLvl(nodeId);
if (currentLvl >= targetNode.maxLvl) return;
if (gameState.level < targetNode.reqLvl) {
showBanner("Seviye Yetersiz!", `Bu doktrin için <strong>Seviye ${targetNode.reqLvl}</strong> olmalısın.`, "danger");
return;
}
if (targetNode.reqNode) {
const prevLvl = getPassiveLvl(targetNode.reqNode.id);
if (prevLvl < targetNode.reqNode.lvl) {
showBanner("Ön Koşul Eksik!", `Önce bir önceki doktrini <strong>Seviye ${targetNode.reqNode.lvl}</strong> yapmalısın.`, "danger");
return;
}
}
const cost = getPassiveNodeCost(targetNode, currentLvl);
if (gameState.cash < cost) {
showBanner("Yetersiz Nakit!", `<strong>${targetNode.name}</strong> (Sv.${currentLvl + 1}) için <strong>${formatMoney(cost)}</strong> nakit gerekiyor.`, "danger");
return;
}
gameState.cash -= cost;
if (!gameState.passiveTree) gameState.passiveTree = {};
gameState.passiveTree[nodeId] = currentLvl + 1;
const pb = getPassiveBonuses();
gameState.timers.energy = Math.min(gameState.timers.energy, pb.energyInterval);
gameState.timers.stamina = Math.min(gameState.timers.stamina, pb.staminaInterval);
gameState.timers.health = Math.min(gameState.timers.health, pb.healthInterval);
gameState.timers.intox = Math.min(gameState.timers.intox, pb.intoxInterval);
addLog(`Pasif Ağacı geliştirildi: ${targetNode.name} (Seviye ${currentLvl + 1}/${targetNode.maxLvl}).`, "gold");
showBanner(
"Pasif Doktrin Geliştirildi!",
`<strong>${targetNode.name}</strong> artık <strong>Seviye ${currentLvl + 1}</strong>!<br>Aktif Bonus: <strong class="text-emerald-400">${targetNode.formatBonus(currentLvl + 1)}</strong>`,
"success"
);
saveGame();
updateUI();
}
// ==========================================
// 2.6 BAŞARILAR (ACHIEVEMENTS) SİSTEMİ
// ==========================================
function getReadyAchievementsCount() {
let count = 0;
for (const ach of ACHIEVEMENTS_DATA) {
if (gameState.achievementsClaimed && gameState.achievementsClaimed[ach.id]) continue;
if (ach.getVal(gameState) >= ach.target) count++;
}
return count;
}
function claimAchievement(achId) {
const ach = ACHIEVEMENTS_DATA.find(a => a.id === achId);
if (!ach) return;
if (gameState.achievementsClaimed && gameState.achievementsClaimed[ach.id]) return;
const current = ach.getVal(gameState);
if (current < ach.target) return;
if (!gameState.achievementsClaimed) gameState.achievementsClaimed = {};
gameState.achievementsClaimed[ach.id] = true;
recordCashEarned(ach.rewardCash);
gameState.cash += ach.rewardCash;
if (ach.rewardSp > 0) gameState.skillPoints += ach.rewardSp;
if (ach.rewardXp > 0) gainXp(ach.rewardXp);
let rewardParts = [`<strong class="text-emerald-400">+${formatMoney(ach.rewardCash)}</strong>`, `<strong class="text-sky-400">+${ach.rewardXp} XP</strong>`];
if (ach.rewardSp > 0) rewardParts.push(`<strong class="text-gold-400">+${ach.rewardSp} Yetenek Puanı</strong>`);
addLog(`Başarı ödülü alındı: "${ach.name}" (+${formatMoney(ach.rewardCash)}, +${ach.rewardXp} XP).`, "gold");
showBanner(`Başarı Tamamlandı: ${ach.name}`, `Tebrikler! Ödüllerin teslim edildi: ${rewardParts.join(" | ")}`, "success");
saveGame();
updateUI();
}
function recordCashEarned(amount) {
if (!gameState.stats) gameState.stats = { totalCashEarned: 0, totalEnergySpent: 0, lootDrops: 0 };
gameState.stats.totalCashEarned = (gameState.stats.totalCashEarned || 0) + Math.max(0, amount);
}
// ==========================================
// 3. HESAPLAMA MOTORLARI (XP, GÜÇ, EN İYİ EKİPMAN)
// ==========================================
function getMaxXp(level) {
return Math.floor(135 * Math.pow(level, 1.55));
}
function getRankTitle(level) {
let title = RANKS[0].title;
for (const r of RANKS) {
if (level >= r.minLvl) title = r.title;
}
return title;
}
function calculateTotalStats() {
let equipAtk = 0;
let equipDef = 0;
const equippedDetails = {};
const donEquippedDetails = {};
const crewEquippedDetails = {};
const donLoadout = { weapon: null, armor: null, vehicle: null };
const crewLoadout = { weapon: [], armor: [], vehicle: [] };
["weapon", "armor", "vehicle"].forEach(cat => {
const catItems = ITEMS_DATA.filter(i => i.type === cat).sort((a, b) => {
const scoreA = cat === "armor" ? (a.defense * 2 + a.attack) : (a.attack * 2 + a.defense);
const scoreB = cat === "armor" ? (b.defense * 2 + b.attack) : (b.attack * 2 + b.defense);
return scoreB - scoreA;
});
let donNeedsSlot = true;
let crewSlotsLeft = Math.max(0, gameState.mafiaSize - 1);
for (const item of catItems) {
let avail = gameState.inventory[item.id] || 0;
if (avail <= 0) continue;
let usedTotal = 0;
if (donNeedsSlot && avail > 0) {
donLoadout[cat] = item;
donEquippedDetails[item.id] = 1;
donNeedsSlot = false;
avail -= 1;
usedTotal += 1;
}
if (crewSlotsLeft > 0 && avail > 0) {
const usedByCrew = Math.min(avail, crewSlotsLeft);
crewLoadout[cat].push({ item, count: usedByCrew });
crewEquippedDetails[item.id] = usedByCrew;
crewSlotsLeft -= usedByCrew;
usedTotal += usedByCrew;
}
if (usedTotal > 0) {
equipAtk += usedTotal * item.attack;
equipDef += usedTotal * item.defense;
equippedDetails[item.id] = usedTotal;
}
}
});
const armoryLvl = gameState.hqBuilt ? ((gameState.hqBuildings && gameState.hqBuildings.b_armory) || 0) : 0;
const wallLvl = gameState.hqBuilt ? ((gameState.hqBuildings && gameState.hqBuildings.b_defense_wall) || 0) : 0;
const hqBonus = armoryLvl * 10;
const cb = getCouncilBonuses();
const pb = getPassiveBonuses();
const rawAttack = gameState.baseAttack + equipAtk + hqBonus + cb.extraAtk;
const rawDefense = gameState.baseDefense + equipDef + hqBonus + (wallLvl * 8) + cb.extraDef;
return {
totalAttack: Math.floor(rawAttack * pb.atkMult),
totalDefense: Math.floor(rawDefense * pb.defMult),
equippedDetails,
donEquippedDetails,
crewEquippedDetails,
donLoadout,
crewLoadout
};
}
function getJobMasterySuccessBonus(jobId) {
const mObj = getJobMasteryObj(jobId);
const masteryXp = mObj.xp || 0;
const bonusPct = Math.min(25, Number((masteryXp * 0.5).toFixed(1)));
return { masteryXp, bonusPct };
}
function calculateJobSuccessChance(job, masteryTier = 0) {
const stats = calculateTotalStats();
const cb = getCouncilBonuses();
const opPower = Math.floor(stats.totalAttack * 1.15 + stats.totalDefense * 0.85);
const masteryPowerMult = masteryTier === 0 ? 1.0 : masteryTier === 1 ? 1.35 : masteryTier === 2 ? 1.75 : 2.10;
const effectiveReq = Math.max(10, Math.floor((job.reqPower || 20) * masteryPowerMult));
const ratio = opPower / effectiveReq;
let baseChance;
if (ratio >= 1) {
baseChance = 75 + (ratio - 1) * 50;
} else {
baseChance = 12 + Math.pow(ratio, 1.35) * 63;
}
const basePct = Math.max(10, Math.min(100, Math.round(baseChance)));
const masteryInfo = getJobMasterySuccessBonus(job.id);
const wantedPenalty = getWantedStars() * 3; // Her aranma yıldızı başarı şansını %3 düşürür
const pct = Math.max(10, Math.min(100, Math.round(basePct + masteryInfo.bonusPct + cb.jobChanceAdd - wantedPenalty)));
return {
pct,
basePct,
masteryBonusPct: masteryInfo.bonusPct,
masteryXp: masteryInfo.masteryXp,
wantedPenalty,
opPower,
effectiveReq
};
}
// ==========================================
// 3.2 BÖLGE HAKİMİYETİ & BOSS SAVAŞI FONKSİYONLARI
// ==========================================
function getRegionProgress(tierId) {
const regionJobs = JOBS_DATA.filter(j => j.tier === tierId);
let silverOrHigher = 0;
for (const j of regionJobs) {
const m = getJobMasteryObj(j.id);
if (m.tier >= 1) silverOrHigher++;
}
const isConquered = Boolean(gameState.conqueredRegions && gameState.conqueredRegions[tierId]);
return {
total: regionJobs.length,
completed: silverOrHigher,
readyForBoss: silverOrHigher >= regionJobs.length && !isConquered,
isConquered
};
}
function fightRegionBoss(tierId) {
if (guardNotWorking()) return;
const tierObj = JOB_TIERS.find(t => t.id === tierId);
if (!tierObj) return;
const prog = getRegionProgress(tierId);
if (prog.isConquered || !prog.readyForBoss) return;
if (gameState.stamina < 2) {
showBanner("Yetersiz Dayanıklılık!", "Bölge Patronuna meydan okumak için en az <strong>2 Dayanıklılık</strong> gerekiyor.", "danger");
return;
}
gameState.stamina -= 2;
const stats = calculateTotalStats();
const opPower = Math.floor(stats.totalAttack * 1.15 + stats.totalDefense * 0.85);
const myRoll = opPower * (0.90 + Math.random() * 0.22);
const bossRoll = tierObj.bossPower * (0.90 + Math.random() * 0.20);
if (myRoll >= bossRoll) {
if (!gameState.conqueredRegions) gameState.conqueredRegions = {};
gameState.conqueredRegions[tierId] = true;
gameState.cash += tierObj.bossRewardCash;
recordCashEarned(tierObj.bossRewardCash);
gameState.skillPoints += 2;
gainXp(tierObj.bossRewardXp);
addLog(`BÖLGE ELE GEÇİRİLDİ! ${tierObj.name} patronu "${tierObj.bossName}" yenildi! Kalıcı Bonus: ${tierObj.bonusText}`, "gold");
showBanner(
`👑 ${tierObj.name.toUpperCase()} ELE GEÇİRİLDİ!`,
`<strong>${tierObj.bossName}</strong> diz çöktü! Bölge artık senin kontrolünde.<br>Ödül: <strong class="text-emerald-400">+${formatMoney(tierObj.bossRewardCash)}</strong>, <strong class="text-sky-400">+${tierObj.bossRewardXp} XP</strong>, <strong class="text-gold-400">+2 Yetenek Puanı</strong><br>Kalıcı Bölge Bonusu: <strong class="text-amber-300">${tierObj.bonusText}</strong>`,
"success"
);
} else {
const hpLoss = Math.min(Math.max(0, gameState.health - 1), 25);
gameState.health = Math.max(1, gameState.health - hpLoss);
addLog(`${tierObj.bossName} ile yapılan bölge savaşını kaybettin (-${hpLoss} HP).`, "danger");
showBanner(
`Patron Püskürttü: ${tierObj.bossName}`,
`Bölge patronunun korumaları çok güçlüydü (Gereken Güç: ~${tierObj.bossPower.toLocaleString()}, Senin Gücün: ${opPower.toLocaleString()}). Ekipmanlarını güçlendirip tekrar saldır!`,
"danger"
);
}
saveGame();
updateUI();
}
// ==========================================
// 3.3 AİLE KONSEYİ (CAPO) FONKSİYONLARI
// ==========================================
function hireCouncilMember(capoId) {
const capo = COUNCIL_DATA.find(c => c.id === capoId);
if (!capo) return;
if (isCouncilActive(capoId)) return;
if (gameState.mafiaSize < capo.reqMafia) {
showBanner("Çete Yetersiz!", `Bu teğmeni konseye almak için çetende en az <strong>${capo.reqMafia} üye</strong> olmalı.`, "danger");
return;
}
if (gameState.cash < capo.hireCost) {
showBanner("Yetersiz Nakit!", `<strong>${capo.name}</strong> ataması için <strong>${formatMoney(capo.hireCost)}</strong> gerekiyor.`, "danger");
return;
}
gameState.cash -= capo.hireCost;
if (!gameState.council) gameState.council = {};
gameState.council[capoId] = { hired: true, equippedItem: null };
addLog(`Aile Konseyine yeni teğmen atandı: ${capo.name} (${capo.title})!`, "gold");
showBanner("Aile Konseyi Genişledi!", `<strong>${capo.name}</strong> artık masanda oturuyor! Pasif yeteneği aktif oldu ve ona özel ekipman atayabilirsin.`, "success");
saveGame();
updateUI();
}
function equipCouncilItem(capoId, itemId) {
if (!isCouncilActive(capoId)) return;
const capo = COUNCIL_DATA.find(c => c.id === capoId);
if (!capo) return;
const currentEq = gameState.council[capoId].equippedItem;
if (currentEq) {
gameState.inventory[currentEq] = (gameState.inventory[currentEq] || 0) + 1;
gameState.council[capoId].equippedItem = null;
}
if (itemId && itemId !== "none") {
const owned = gameState.inventory[itemId] || 0;
if (owned <= 0) {
showBanner("Envanterde Yok!", "Önce dükkandan bu ekipmanı satın almalısın.", "danger");
saveGame();
updateUI();
return;
}
gameState.inventory[itemId] = owned - 1;
gameState.council[capoId].equippedItem = itemId;
const itObj = ITEMS_DATA.find(i => i.id === itemId);
addLog(`${capo.name} teğmenine "${itObj.name}" özel ekipman olarak verildi (3x Güç).`, "info");
}
saveGame();
updateUI();
}
// ==========================================
// 3.4 LÜKS YAŞAM & GARAJ FONKSİYONLARI
// ==========================================
function buyLuxuryItem(luxId) {
const item = LUXURY_ITEMS_DATA.find(l => l.id === luxId);
if (!item) return;
if (gameState.luxuryOwned && gameState.luxuryOwned[luxId]) return;
if (gameState.cash < item.price) {
showBanner("Yetersiz Nakit!", `<strong>${item.name}</strong> satın almak için <strong>${formatMoney(item.price)}</strong> nakit gerekiyor.`, "danger");
return;
}
gameState.cash -= item.price;
if (!gameState.luxuryOwned) gameState.luxuryOwned = {};
gameState.luxuryOwned[luxId] = true;
gameState.energy = Math.min(getEffectiveMaxEnergy(), gameState.energy + item.maxEnergyBonus);
gameState.stamina = Math.min(getEffectiveMaxStamina(), gameState.stamina + item.maxStaminaBonus);
addLog(`Statü sembolü satın alındı: ${item.name} (+${item.respect} İtibar)!`, "gold");
showBanner(
"Lüks Statü Varlığı Alındı!",
`<strong>${item.name}</strong> artık senin! <strong class="text-purple-300">+${item.respect} İtibar</strong>, <strong class="text-amber-400">+${item.maxEnergyBonus} Maks. Enerji</strong> ve <strong class="text-emerald-400">+${formatMoney(item.passiveCash)}/dk</strong> kazandın!`,
"success"
);
saveGame();
updateUI();
}
function getMaxFacilitySlots() {
if (!gameState.hqBuilt) return 2;
const cmdLvl = (gameState.hqBuildings && gameState.hqBuildings.b_command) || 1;
return Math.min(FACILITIES_DATA.length, 2 + cmdLvl);
}
function getBuiltFacilitiesCount() {
if (!gameState.facilities) return 0;
return FACILITIES_DATA.filter(f => gameState.facilities[f.id]?.built).length;
}
function getLogisticsMultiplier() {
if (!gameState.hqBuilt) return 1;
const logLvl = (gameState.hqBuildings && gameState.hqBuildings.b_logistics) || 0;
return 1 + logLvl * 0.12;
}
function getFamilyState(fam) {
const raw = (gameState.rivalFamilies && gameState.rivalFamilies[fam.id]) || { wins: 0 };
const wins = raw.wins || 0;
const subjugated = wins >= fam.winsToSubjugate;
let sharePct = 0;
let minuteTribute = 0;
if (subjugated) {
const extraWins = wins - fam.winsToSubjugate;
sharePct = Math.min(fam.maxSharePct, fam.baseSharePct + extraWins * fam.stepSharePct);
minuteTribute = Math.floor(fam.avgIncome * (sharePct / 100));
}
return { wins, subjugated, sharePct, minuteTribute };
}
function calculateFamiliesMinuteTribute() {
let total = 0;
for (const fam of RIVAL_FAMILIES_DATA) {
total += getFamilyState(fam).minuteTribute;
}
return total;
}
const MAX_PROPERTY_UPGRADE_LVL = 15;
function getPropertyUpgradeLevel(propId) {
return (gameState.propertyUpgrades && gameState.propertyUpgrades[propId]) || 1;
}
function getPropertyUnitIncome(prop) {
const upgLvl = getPropertyUpgradeLevel(prop.id);
return Math.floor(prop.income * (1 + (upgLvl - 1) * 0.25));
}
function getPropertyUpgradeCost(prop) {
const owned = Math.max(1, gameState.properties[prop.id] || 1);
const upgLvl = getPropertyUpgradeLevel(prop.id);
return Math.floor(prop.basePrice * 0.85 * Math.pow(1.42, upgLvl - 1) * (1 + (owned - 1) * 0.35));
}
function upgradeProperty(propId) {
const prop = PROPERTIES_DATA.find(p => p.id === propId);
if (!prop) return;
const owned = gameState.properties[prop.id] || 0;
if (owned <= 0) {
showBanner("Mülk Sahibi Değilsin!", `Önce en az 1 adet <strong>${prop.name}</strong> satın almalısın.`, "danger");
return;
}
const upgLvl = getPropertyUpgradeLevel(prop.id);
if (upgLvl >= MAX_PROPERTY_UPGRADE_LVL) return;
const cost = getPropertyUpgradeCost(prop);
if (gameState.cash < cost) {
showBanner("Yetersiz Nakit!", `<strong>${prop.name}</strong> mekanını Sv.${upgLvl + 1} yapmak için <strong>${formatMoney(cost)}</strong> gerekiyor.`, "danger");
return;
}
gameState.cash -= cost;
if (!gameState.propertyUpgrades) gameState.propertyUpgrades = {};
gameState.propertyUpgrades[prop.id] = upgLvl + 1;
const newUnitInc = getPropertyUnitIncome(prop);
addLog(`Mülk geliştirildi: ${prop.name} (Mekan Sv.${upgLvl + 1} — Birim gelir: ${formatMoney(newUnitInc)}/dk).`, "gold");
showBanner(
"Şehir Mülkü Geliştirildi!",
`<strong>${prop.name}</strong> artık <strong>Mekan Seviyesi ${upgLvl + 1}</strong>! Sahip olduğun tüm şubelerin birim geliri <strong class="text-emerald-400">${formatMoney(newUnitInc)}/dk</strong> oldu.`,
"success"
);
saveGame();
updateUI();
}
function calculateMinuteIncome() {
const pb = getPassiveBonuses();
const lux = getLuxuryStats();
let total = lux.passiveCash + calculateFamiliesMinuteTribute();
for (const prop of PROPERTIES_DATA) {
const count = gameState.properties[prop.id] || 0;
if (count > 0) {
total += count * getPropertyUnitIncome(prop);
}
}
if (gameState.facilities) {
for (const fac of FACILITIES_DATA) {
const state = gameState.facilities[fac.id];
if (state && state.built) {
total += getFacilityIncome(fac, state);
}
}
}
return Math.floor(total * pb.propIncomeMult);
}
function getFacilityIncome(fac, state) {
if (!state || !state.built) return 0;
const capMult = state.level * (1 + (state.level - 1) * 0.05);
const qualMult = 1 + (state.quality - 1) * 0.32;
return Math.floor(fac.baseIncome * capMult * qualMult * getLogisticsMultiplier());
}
function getFacilityMinuteUnits(fac, state) {
if (!state || !state.built) return 0;
return Math.floor(fac.baseUnits * (1 + (state.level - 1) * 0.35) * getLogisticsMultiplier());
}
// Tesislerde biriken (henüz kulübe aktarılmamış) sınırsız üretim stoğu
function getTotalFacilityStock() {
if (!gameState.facilityStock) return 0;
return Object.values(gameState.facilityStock).reduce((a, b) => a + (b || 0), 0);
}
// Gece Kulübü VIP Deposunda bulunan ürün miktarı
function getTotalClubStock() {
if (!gameState.clubStock) return 0;
return Object.values(gameState.clubStock).reduce((a, b) => a + (b || 0), 0);
}
// Gece Kulübü VIP Depo sınırı: Başlangıçta 100 birim, Üs/Karargah yükseltmeleriyle artar
function getClubStorageCap() {
  const clubTier = CLUB_TIERS.find(t => t.level === (gameState.clubOwnedLevel || 0));
  let cap = clubTier ? clubTier.maxStorage : 100;
  if (gameState.hqBuilt && gameState.hqBuildings) {
    const cmdLvl = gameState.hqBuildings.b_command || 1;
    const logLvl = gameState.hqBuildings.b_logistics || 0;
    const roomLvl = gameState.hqBuildings.b_heist_room || 0;
    const armLvl = gameState.hqBuildings.b_armory || 0;
    cap += Math.max(0, cmdLvl - 1) * 150 + logLvl * 250 + roomLvl * 50 + armLvl * 50;
  }
  return cap;
}// Tesislerde sınırsız biriken ürünleri Gece Kulübü VIP Deposuna aktar
function transferFacilitiesToClub(facId = "all") {
if (!gameState.facilityStock) gameState.facilityStock = {};
if (!gameState.clubStock) gameState.clubStock = {};
const maxCap = getClubStorageCap();
let currentClubTotal = getTotalClubStock();
const spaceAvailable = Math.max(0, maxCap - currentClubTotal);
if (getTotalFacilityStock() <= 0) {
showBanner("Tesislerde Ürün Yok!", "Tesislerde henüz toplanacak birikmiş üretim bulunmuyor.", "info");
return;
}
if (spaceAvailable <= 0) {
showBanner(
"Gece Kulübü Deposu Dolu!",
`Kulüp VIP deposu tamamen dolu (<strong>${currentClubTotal}/${maxCap}</strong>). Önce eldeki malları sat veya <strong>Üs / Karargah</strong> binalarını yükselterek depo sınırını artır!`,
"danger"
);
return;
}
let movedTotal = 0;
const targetFacs = facId === "all" ? FACILITIES_DATA : FACILITIES_DATA.filter(f => f.id === facId);
for (const fac of targetFacs) {
const avail = gameState.facilityStock[fac.id] || 0;
const free = Math.max(0, maxCap - currentClubTotal);
if (avail > 0 && free > 0) {
const toMove = Math.min(avail, free);
gameState.facilityStock[fac.id] = avail - toMove;
gameState.clubStock[fac.id] = (gameState.clubStock[fac.id] || 0) + toMove;
currentClubTotal += toMove;
movedTotal += toMove;
}
}
if (movedTotal > 0) {
const remainingFac = getTotalFacilityStock();
SoundFX.playCash();
addLog(`Tesislerden Gece Kulübü VIP deposuna ${movedTotal} birim mal aktarıldı (${currentClubTotal}/${maxCap}).`, "info");
showBanner(
"Sevkiyat Tamamlandı!",
`Tesislerden <strong>${movedTotal} birim</strong> ürün Gece Kulübü VIP deposuna taşındı (Kulüp Deposu: <strong>${currentClubTotal}/${maxCap}</strong>).${remainingFac > 0 ? `<br><span class="text-zinc-300">Tesislerde <strong>${remainingFac} birim</strong> daha birikmeye devam ediyor.</span>` : ""}`,
"success"
);
saveGame();
updateUI();
}
}
function getFacilityUpgradeCosts(fac, state) {
const capCost = Math.floor(fac.buildCost * 0.65 * Math.pow(1.38, state.level - 1));
const qualCost = Math.floor(fac.buildCost * 0.90 * Math.pow(1.55, state.quality - 1));
return { capCost, qualCost };
}
function buyOrUpgradeClub() {
const nextLvl = (gameState.clubOwnedLevel || 0) + 1;
const nextTier = CLUB_TIERS.find(t => t.level === nextLvl);
if (!nextTier) return;
if (gameState.cash < nextTier.buyCost) {
showBanner("Yetersiz Nakit!", `<strong>${nextTier.name}</strong> tapusu için <strong>${formatMoney(nextTier.buyCost)}</strong> nakit gerekiyor.`, "danger");
return;
}
gameState.cash -= nextTier.buyCost;
gameState.clubOwnedLevel = nextLvl;
addLog(`Gece Kulübü satın alındı/yükseltildi: "${nextTier.name}" (Seviye ${nextLvl})!`, "gold");
showBanner(
nextLvl === 1 ? "Gece Kulübü Artık Senin!" : "Gece Kulübü Genişletildi!",
`<strong>${nextTier.name}</strong> artık senin kontrolünde! İçkilerde <strong>%${Math.round(nextTier.drinkDiscount * 100)} indirim</strong> kazandın.`,
"success"
);
saveGame();
updateUI();
}
function getTotalClubOnSale() {
  if (!gameState.clubOnSale) return 0;
  return Object.values(gameState.clubOnSale).reduce((a, b) => a + (b || 0), 0);
}

function getClubSalesPerTick() {
  const clubTier = CLUB_TIERS.find(t => t.level === (gameState.clubOwnedLevel || 0));
  return clubTier ? clubTier.salesPerTick : 2;
}

function getClubRetailUnitPrice(fac, isRetailShelf = true) {
  const pb = getPassiveBonuses();
  const clubTier = CLUB_TIERS.find(t => t.level === gameState.clubOwnedLevel);
  const clubPriceBonus = (clubTier ? clubTier.priceBonus : 0.75) * pb.clubSaleMult;
  const demandMult = gameState.clubMarketDemand || 1.0;
  const state = (gameState.facilities && gameState.facilities[fac.id]) || { quality: 1 };
  const qualityBonus = 1 + ((state.quality || 1) - 1) * 0.25;
  // Rafa koyup müşterilere zamanla satmak, toptan hızlı satışa göre +%25 daha kârlıdır
  const retailMult = isRetailShelf ? 1.25 : 1.0;
  return Math.max(1, Math.floor(fac.unitValue * qualityBonus * clubPriceBonus * demandMult * retailMult));
}

function getClubSaleSummary() {
  const pb = getPassiveBonuses();
  const clubTier = CLUB_TIERS.find(t => t.level === gameState.clubOwnedLevel);
  const clubPriceBonus = (clubTier ? clubTier.priceBonus : 0.75) * pb.clubSaleMult;
  const demandMult = gameState.clubMarketDemand || 1.0;
  let totalUnits = 0;
  let totalRevenue = 0;
  const breakdown = [];
  for (const fac of FACILITIES_DATA) {
    const units = (gameState.clubStock && gameState.clubStock[fac.id]) || 0;
    if (units > 0) {
      const unitPrice = getClubRetailUnitPrice(fac, false);
      const retailPrice = getClubRetailUnitPrice(fac, true);
      const subTotal = units * unitPrice;
      totalUnits += units;
      totalRevenue += subTotal;
      breakdown.push({ fac, units, unitPrice, retailPrice, subTotal });
    }
  }
  return { totalUnits, totalRevenue, breakdown, clubPriceBonus, demandMult };
}

// Kulüp deposundaki ürünleri kulüp barına/rafına satışa koy (zamanla satılır)
function putOnClubSale(facId = "all") {
  if (!gameState.clubStock) gameState.clubStock = {};
  if (!gameState.clubOnSale) gameState.clubOnSale = {};
  const targets = facId === "all" ? FACILITIES_DATA : FACILITIES_DATA.filter(f => f.id === facId);
  let moved = 0;
  for (const fac of targets) {
    const qty = gameState.clubStock[fac.id] || 0;
    if (qty > 0) {
      gameState.clubOnSale[fac.id] = (gameState.clubOnSale[fac.id] || 0) + qty;
      gameState.clubStock[fac.id] = 0;
      moved += qty;
    }
  }
  if (moved <= 0) {
    showBanner("Depoda Ürün Yok!", "Önce tesislerde biriken ürünleri kulüp deposuna aktar.", "info");
    return;
  }
  SoundFX.playClick();
  addLog(`Gece Kulübünde ${moved} birim kendi üretimin satışa çıkarıldı (Her 20 sn'de ${getClubSalesPerTick()} adet satılır).`, "info");
  showBanner(
    "Ürünler Kulüpte Satışa Konuldu!",
    `<strong>${moved} birim</strong> ürün bar menüsüne eklendi. Müşteriler her <strong>20 saniyede ${getClubSalesPerTick()} adet</strong> hızla satın alıp kasanı dolduracak (+%25 perakende kârı)!`,
    "success"
  );
  saveGame();
  updateUI();
}

// Satıştaki ürünü geri depoya çek (kendin tüketmek istersen)
function removeFromClubSale(facId) {
  if (!gameState.clubOnSale || !gameState.clubOnSale[facId]) return;
  const qty = gameState.clubOnSale[facId];
  gameState.clubOnSale[facId] = 0;
  gameState.clubStock[facId] = (gameState.clubStock[facId] || 0) + qty;
  SoundFX.playClick();
  saveGame();
  updateUI();
}

// Her 20 saniyede (ve çevrimdışıyken) müşterilerin satışa konulan ürünleri satın alması
function processClubTimedSales(ticks = 1) {
  if (!gameState.clubOnSale || ticks <= 0) return { soldUnits: 0, earnedCash: 0 };
  let capacity = getClubSalesPerTick() * ticks;
  let soldUnits = 0;
  let earnedCash = 0;

  // Satışta olan ürünler arasında dengeli dağıtım
  const activeFacs = FACILITIES_DATA.filter(f => (gameState.clubOnSale[f.id] || 0) > 0);
  if (activeFacs.length === 0) return { soldUnits: 0, earnedCash: 0 };

  let safety = 0;
  while (capacity > 0 && safety < 200) {
    safety++;
    let anySoldThisRound = false;
    const perItem = Math.max(1, Math.floor(capacity / activeFacs.length));
    for (const fac of activeFacs) {
      if (capacity <= 0) break;
      const avail = gameState.clubOnSale[fac.id] || 0;
      if (avail <= 0) continue;
      const take = Math.min(avail, perItem, capacity);
      if (take > 0) {
        gameState.clubOnSale[fac.id] = avail - take;
        const unitPrice = getClubRetailUnitPrice(fac, true);
        soldUnits += take;
        earnedCash += take * unitPrice;
        capacity -= take;
        anySoldThisRound = true;
      }
    }
    if (!anySoldThisRound) break;
  }

  if (soldUnits > 0) {
    gameState.clubSalesVault = (gameState.clubSalesVault || 0) + earnedCash;
    gameState.clubSalesXp = (gameState.clubSalesXp || 0) + Math.max(1, Math.floor(soldUnits * 0.5));
    trackContractProgress("club_units", soldUnits);
  }
  return { soldUnits, earnedCash };
}

function collectClubSalesVault() {
  const cash = gameState.clubSalesVault || 0;
  const xp = gameState.clubSalesXp || 0;
  if (cash <= 0 && xp <= 0) return;
  gameState.cash += cash;
  spawnFloatingText("hud-cash", `+${formatMoney(cash)}`, "text-emerald-400");
  recordCashEarned(cash);
  trackContractProgress("cash", cash);
  gameState.clubSalesVault = 0;
  gameState.clubSalesXp = 0;
  SoundFX.playCash();
  if (xp > 0) gainXp(xp);
  addLog(`Gece Kulübü satış kasası toplandı: +${formatMoney(cash)} ve +${xp} XP.`, "success");
  showBanner("Kulüp Hasılatı Toplandı!", `Müşterilerin aldığı ürünlerden biriken <strong class="text-emerald-400">+${formatMoney(cash)}</strong> ve <strong class="text-sky-400">+${xp} XP</strong> hesabına aktarıldı!`, "success");
  saveGame();
  updateUI();
}

function sellClubGoods(facId = "all") {
  const summary = getClubSaleSummary();
  if (summary.totalUnits <= 0) {
    showBanner("Kulüp Deposunda Mal Yok!", "Önce tesislerde biriken ürünleri Gece Kulübü deposuna aktar.", "info");
    return;
  }
  let soldUnits = 0;
  let earnedCash = 0;
  let soldLabel = "";
  if (facId === "all") {
    soldUnits = summary.totalUnits;
    earnedCash = summary.totalRevenue;
    gameState.clubStock = {};
    soldLabel = "Tüm Depo Ürünleri (Toptan)";
  } else {
    const entry = summary.breakdown.find(b => b.fac.id === facId);
    if (!entry) return;
    soldUnits = entry.units;
    earnedCash = entry.subTotal;
    gameState.clubStock[facId] = 0;
    soldLabel = `${entry.units}x ${entry.fac.unitName}`;
  }
  gameState.cash += earnedCash;
  spawnFloatingText("hud-cash", `+${formatMoney(earnedCash)}`, "text-emerald-400");
  recordCashEarned(earnedCash);
  trackContractProgress("club_units", soldUnits);
  trackContractProgress("cash", earnedCash);
  SoundFX.playCash();
  const xpGain = Math.max(2, Math.floor(soldUnits * 0.4));
  gainXp(xpGain);
  addLog(`Gece Kulübünde toptan ${soldUnits} birim satıldı (${soldLabel}): +${formatMoney(earnedCash)}.`, "success");
  showBanner("Toptan Satış Tamamlandı!", `<strong>${soldLabel}</strong> hızlıca elden çıkarıldı: <strong class="text-emerald-400">+${formatMoney(earnedCash)}</strong>`, "success");
  saveGame();
  updateUI();
}

function getDrinkPrice(drink) {
  const levelScale = 1 + (gameState.level - 1) * 0.06;
  const intoxScale = 1 + (gameState.intoxication / 100) * 0.85;
  const clubTier = CLUB_TIERS.find(t => t.level === gameState.clubOwnedLevel);
  const discountMult = clubTier ? (1 - clubTier.drinkDiscount) : 1;
  const incomeSurcharge = calculateMinuteIncome() * (drink.energy / 220) * 0.12;
  return Math.max(3, Math.floor((drink.basePrice * levelScale + incomeSurcharge) * intoxScale * discountMult));
}

function buyDrink(drinkId) {
  if (guardNotWorking()) return;
  const drink = DRINKS_DATA.find(d => d.id === drinkId);
  if (!drink) return;
  if (gameState.intoxication + drink.intox > 100) {
    showBanner("Alkol Toleransı Sınırı!", `Bu ürün toleransını <strong>%${gameState.intoxication + drink.intox}</strong> seviyesine çıkarır (Maks. <strong>%100</strong>).`, "danger");
    return;
  }
  const effMaxE = getEffectiveMaxEnergy();
  const effMaxS = getEffectiveMaxStamina();
  if (gameState.energy >= effMaxE && (drink.stamina === 0 || gameState.stamina >= effMaxS)) {
    showBanner("Zaten Zindesin!", "Enerjin ve dayanıklılığın zaten tamamen dolu!", "info");
    return;
  }

  // Kendi kulüp stoğunda bu üründen varsa ÜCRETSİZ tüket
  const ownStock = drink.facilityId ? ((gameState.clubStock && gameState.clubStock[drink.facilityId]) || 0) : 0;
  let usedOwnStock = false;
  let price = 0;

  if (ownStock > 0) {
    gameState.clubStock[drink.facilityId] = ownStock - 1;
    usedOwnStock = true;
  } else {
    price = getDrinkPrice(drink);
    if (gameState.cash < price) {
      showBanner("Yetersiz Nakit!", `Barmen bu ürün için <strong>${formatMoney(price)}</strong> nakit istiyor.`, "danger");
      return;
    }
    gameState.cash -= price;
  }

  const oldEnergy = gameState.energy;
  const oldStamina = gameState.stamina;
  gameState.energy = Math.min(effMaxE, gameState.energy + drink.energy);
  if (drink.stamina > 0) gameState.stamina = Math.min(effMaxS, gameState.stamina + drink.stamina);
  if (drink.health > 0) gameState.health = Math.min(gameState.maxHealth, gameState.health + drink.health);
  gameState.intoxication = Math.min(100, gameState.intoxication + drink.intox);

  const gainedEnergy = gameState.energy - oldEnergy;
  const gainedStamina = gameState.stamina - oldStamina;
  let effectText = `<strong class="text-amber-400">+${gainedEnergy} Enerji</strong>`;
  if (gainedStamina > 0) effectText += `, <strong class="text-crimson-400">+${gainedStamina} Dayanıklılık</strong>`;
  if (drink.health > 0) effectText += `, <strong class="text-emerald-400">+${drink.health} Can</strong>`;

  const costNote = usedOwnStock ? "Kendi Üretimin — Ücretsiz" : `-${formatMoney(price)}`;
  addLog(`Gece Kulübünde "${drink.name}" tüketildi (${costNote}): +${gainedEnergy} Enerji.`, "info");
  showBanner(`Şerefe! ${drink.name}`, `${effectText} yenilendi! (${costNote} • Tolerans: %${gameState.intoxication})`, "success");
  saveGame();
  updateUI();
}
function gainXp(amount) {
gameState.xp += amount;
spawnFloatingText("hud-xp", `+${amount} XP`, "text-sky-400");
let leveledUp = false;
while (gameState.xp >= getMaxXp(gameState.level)) {
gameState.xp -= getMaxXp(gameState.level);
gameState.level += 1;
gameState.skillPoints += 3;
gameState.energy = getEffectiveMaxEnergy();
gameState.stamina = getEffectiveMaxStamina();
gameState.health = gameState.maxHealth;
leveledUp = true;
addLog(`TEBRİKLER! Seviye ${gameState.level} oldun! (+3 Yetenek Puanı)`, "gold");
}
if (leveledUp) {
if (!isJobAnimating) SoundFX.playLevelUp();
document.getElementById("levelup-new-lvl").textContent = gameState.level;
document.getElementById("modal-levelup").classList.remove("hidden");
}
}
function getRecruitCost() {
  const pb = getPassiveBonuses();
  const n = Math.max(0, gameState.mafiaSize - 1);
  const raw = 120 * Math.pow(1.085, n) + n * 85;
  return Math.floor(raw * (1 - pb.recruitDiscount));
}
function recruitMember() {
if (gameState.mafiaSize >= 150) return;
const cost = getRecruitCost();
if (gameState.cash < cost) {
showBanner("Yetersiz Nakit!", `Yeni bir çete üyesi kiralamak için <strong>${formatMoney(cost)}</strong> nakit gerekiyor.`, "danger");
return;
}
gameState.cash -= cost;
gameState.mafiaSize += 1;
addLog(`Çeteye yeni bir tetikçi katıldı! Toplam çete büyüklüğü: ${gameState.mafiaSize}.`, "gold");
showBanner("Çete Büyüdü!", `Çeten artık <strong>${gameState.mafiaSize} kişilik</strong> bir aile! Savaşlarda ekstra ekipman kuşanabilirsin.`, "success");
saveGame();
updateUI();
}
function upgradeStat(stat) {
if (gameState.skillPoints <= 0) return;
gameState.skillPoints -= 1;
if (stat === "attack") gameState.baseAttack += 2;
else if (stat === "defense") gameState.baseDefense += 2;
else if (stat === "energy") { gameState.maxEnergy += 5; gameState.energy += 5; }
else if (stat === "stamina") { gameState.maxStamina += 2; gameState.stamina += 2; }
else if (stat === "health") { gameState.maxHealth += 15; gameState.health += 15; }
saveGame();
updateUI();
}
// ==========================================
// 4. YARDIMCI FONKSİYONLAR & BİLDİRİMLER
// ==========================================
function formatMoney(num) {
return "$" + Math.floor(num || 0).toLocaleString("en-US");
}
function formatTime(sec) {
const s = Math.max(0, Math.floor(sec));
const m = Math.floor(s / 60).toString().padStart(2, "0");
const rem = (s % 60).toString().padStart(2, "0");
return `${m}:${rem}`;
}
function addLog(text, type = "info") {
const now = new Date();
const timeStr = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
gameState.logs.unshift({ time: timeStr, text, type });
if (gameState.logs.length > 40) gameState.logs.pop();
}
function showBanner(title, desc, type = "info") {
const banner = document.getElementById("action-banner");
const iconEl = document.getElementById("banner-icon");
const titleEl = document.getElementById("banner-title");
const descEl = document.getElementById("banner-desc");
banner.className = "rounded-xl p-3.5 border shadow-lg transition-all duration-300 flex items-start justify-between gap-3 ";
if (type === "success") {
banner.className += "bg-emerald-950/90 border-emerald-700/70 text-emerald-100";
iconEl.innerHTML = `<i class="fa-solid fa-circle-check text-emerald-400"></i>`;
} else if (type === "danger") {
banner.className += "bg-crimson-950/90 border-crimson-700/70 text-crimson-100";
iconEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation text-crimson-400"></i>`;
} else {
banner.className += "bg-noir-850/95 border-gold-500/40 text-zinc-100";
iconEl.innerHTML = `<i class="fa-solid fa-circle-info text-gold-400"></i>`;
}
titleEl.textContent = title;
descEl.innerHTML = desc;
banner.classList.remove("hidden");
}
function closeBanner() {
document.getElementById("action-banner").classList.add("hidden");
}

function spawnFloatingText(targetId, text, colorClass = "text-emerald-400") {
  const target = document.getElementById(targetId);
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = `floating-stat-pop ${colorClass}`;
  el.textContent = text;
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top + window.scrollY}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

// ==========================================
// 5. GÖREVLER (1.5 SN ANİMASYON), SAVAŞ, DÜKKAN & MÜLK AKSİYONLARI
// ==========================================
function getJobMasteryObj(jobId) {
if (!gameState.jobMastery) gameState.jobMastery = {};
if (!gameState.jobMastery[jobId]) {
gameState.jobMastery[jobId] = { tier: 0, count: 0, xp: 0 };
} else if (typeof gameState.jobMastery[jobId].xp !== "number") {
const m = gameState.jobMastery[jobId];
const jObj = JOBS_DATA.find(x => x.id === jobId);
const stepVal = jObj ? jObj.masterySteps : 15;
m.xp = (m.tier || 0) * stepVal + (m.count || 0);
}
return gameState.jobMastery[jobId];
}
const JOB_ANIMATIONS = {
j1: {
status: "Kalabalığın arasına karışıp hedefin cebinden cüzdanı yürütüyorsun...",
cardClass: "border-amber-500/60",
stageHtml: `
<div class="relative flex items-center justify-center w-full h-full">
<i class="fa-solid fa-person-walking text-5xl text-zinc-600 mr-8"></i>
<div class="anim-pickpocket flex items-center gap-1 text-gold-400 text-3xl">
<i class="fa-solid fa-hand-holding"></i>
<i class="fa-solid fa-wallet text-emerald-400 text-2xl"></i>
</div>
</div>`
},
j2: {
status: "Gece yarısı kepengi aralayıp bakkal kasasının kilidini zorluyorsun...",
cardClass: "border-amber-600/60",
stageHtml: `
<div class="flex items-center gap-6">
<i class="fa-solid fa-cash-register text-4xl text-zinc-300 anim-heist"></i>
<i class="fa-solid fa-money-bill-wave text-4xl text-emerald-400 anim-money"></i>
</div>`
},
j3: {
status: "Dükkana girip tezgaha yumruğunu vuruyorsun: 'Koruma vakti geldi!'",
cardClass: "border-emerald-500/60",
stageHtml: `
<div class="flex items-center gap-6">
<i class="fa-solid fa-store text-4xl text-zinc-400"></i>
<i class="fa-solid fa-arrow-right text-zinc-600"></i>
<i class="fa-solid fa-sack-dollar text-5xl text-emerald-400 anim-money"></i>
</div>`
},
j4: {
status: "Kar maskeni takıp gece büfesindeki günlük hasılata el koyuyorsun...",
cardClass: "border-crimson-600/60",
stageHtml: `
<div class="flex items-center gap-6">
<i class="fa-solid fa-mask text-5xl text-crimson-500 animate-pulse"></i>
<i class="fa-solid fa-sack-dollar text-4xl text-emerald-400 anim-money"></i>
</div>`
},
j5: {
status: "Gece karanlığında kaçak sigara kolileri kamyonete yükleniyor...",
cardClass: "border-zinc-500/60",
stageHtml: `
<div class="flex items-center gap-5">
<i class="fa-solid fa-boxes-stacked text-4xl text-amber-500 animate-bounce"></i>
<i class="fa-solid fa-truck-fast text-5xl text-zinc-200 anim-car"></i>
</div>`
},
j6: {
status: "Rakip çetenin varoş deposuna baskın düzenleniyor...",
cardClass: "anim-siren-box",
stageHtml: `
<div class="flex items-center gap-6">
<i class="fa-solid fa-crosshairs text-5xl text-crimson-500 anim-heist"></i>
<i class="fa-solid fa-boxes-stacked text-4xl text-amber-400"></i>
</div>`
},
j7: {
status: "Düz kontak yapıldı! Polis sirenleri duyulmadan ara sokaktan kaçıyorsun...",
cardClass: "anim-siren-box",
stageHtml: `
<div class="relative flex items-center justify-center w-full">
<i class="fa-solid fa-car-side text-5xl text-crimson-500 anim-car"></i>
<span class="absolute bottom-2 text-[10px] font-mono text-zinc-500 tracking-widest">VROOOOM!</span>
</div>`
},
j8: {
status: "Tefecinin çelik kasası patlatılıyor, nakit desteleri çantaya doluyor...",
cardClass: "border-gold-500/70",
stageHtml: `
<div class="flex items-center gap-6">
<i class="fa-solid fa-vault text-5xl text-gold-400 anim-heist"></i>
<i class="fa-solid fa-sack-dollar text-4xl text-emerald-400 anim-money"></i>
</div>`
}
};
function getJobAnimConfig(job) {
if (JOB_ANIMATIONS[job.id]) return JOB_ANIMATIONS[job.id];
if ((job.reqPower || 0) >= 350) {
return {
status: `"${job.name}" operasyonu için ağır silahlı ekip baskına başladı...`,
cardClass: "anim-siren-box",
stageHtml: `
<div class="flex items-center gap-6">
<i class="fa-solid fa-crosshairs text-5xl text-crimson-500 anim-heist"></i>
<i class="fa-solid fa-vault text-4xl text-gold-400"></i>
</div>`
};
}
return {
status: `"${job.name}" operasyonu gizlice yürütülüyor...`,
cardClass: "border-gold-500/60",
stageHtml: `
<div class="flex items-center gap-6">
<i class="fa-solid fa-user-secret text-5xl text-gold-400 animate-pulse"></i>
<i class="fa-solid fa-money-bill-wave text-4xl text-emerald-400 anim-money"></i>
</div>`
};
}
let isJobAnimating = false;
let pendingLevelUpModal = false;
let pendingNoirEvent = false;
function closeJobAnimModal() {
document.getElementById("modal-job-anim").classList.add("hidden");
isJobAnimating = false;
if (pendingLevelUpModal) {
pendingLevelUpModal = false;
SoundFX.playLevelUp();
document.getElementById("modal-levelup").classList.remove("hidden");
} else if (pendingNoirEvent) {
pendingNoirEvent = false;
openRandomNoirEvent();
}
}
function doJob(jobId) {
if (guardNotWorking()) return;
if (isJobAnimating) return;
const job = JOBS_DATA.find(j => j.id === jobId);
if (!job) return;
const mObj = getJobMasteryObj(job.id);
const mMeta = MASTERY_LEVELS[Math.min(3, mObj.tier)];
const reqEnergy = Math.max(1, Math.round(job.energy * (mObj.tier === 0 ? 1 : mObj.tier === 1 ? 1.25 : 1.5)));
if (gameState.energy < reqEnergy) {
showBanner("Yetersiz Enerji!", `Bu operasyon için <strong>${reqEnergy} Enerji</strong> gerekiyor. Gece Kulübünden içki içebilir veya yenilenmesini bekleyebilirsin.`, "danger");
return;
}
isJobAnimating = true;
gameState.energy -= reqEnergy;
if (!gameState.stats) gameState.stats = { totalCashEarned: 0, totalEnergySpent: 0, lootDrops: 0 };
gameState.stats.totalEnergySpent = (gameState.stats.totalEnergySpent || 0) + reqEnergy;
updateUI();
const animCfg = getJobAnimConfig(job);
const modal = document.getElementById("modal-job-anim");
const card = document.getElementById("job-anim-card");
const bar = document.getElementById("job-anim-bar");
const barWrap = document.getElementById("job-anim-bar-wrap");
const rewardsBox = document.getElementById("job-anim-rewards");
const tagEl = document.getElementById("job-anim-tag");
rewardsBox.classList.add("hidden");
barWrap.classList.remove("hidden");
tagEl.className = "text-gold-400";
tagEl.innerHTML = `<i class="fa-solid fa-clapperboard mr-1"></i> Operasyon Sürüyor`;
document.getElementById("job-anim-title").textContent = job.name;
document.getElementById("job-anim-energy").textContent = `-${reqEnergy} Enerji`;
document.getElementById("job-anim-status").textContent = animCfg.status;
document.getElementById("job-anim-stage").innerHTML = animCfg.stageHtml;
card.className = `glass-panel rounded-2xl max-w-md w-full p-6 text-center space-y-4 border-2 shadow-2xl relative overflow-hidden ${animCfg.cardClass}`;
bar.classList.remove("animate-mission-bar");
void bar.offsetWidth;
bar.classList.add("animate-mission-bar");
modal.classList.remove("hidden");
// 1.5 SANİYE (1500 ms) ANİMASYON SÜRESİ
setTimeout(() => {
const pb = getPassiveBonuses();
const cb = getCouncilBonuses();
const chanceInfo = calculateJobSuccessChance(job, mObj.tier);
const isSuccess = (Math.random() * 100) < chanceInfo.pct;
const rewardsListEl = document.getElementById("job-anim-rewards-list");
// Her soygun aranma seviyesini artırır
const heatGain = Math.max(4, Math.floor(4 + job.tier * 2));
if (!isSuccess) {
const rawHpLoss = Math.max(3, Math.floor(5 + job.tier * 2 + Math.random() * 6));
const hpLoss = Math.min(Math.max(0, gameState.health - 1), Math.max(2, Math.floor(rawHpLoss * (1 - cb.damageReduction))));
const failXp = Math.max(1, Math.floor(job.xp * 0.15));
if (hpLoss > 0) gameState.health = Math.max(1, gameState.health - hpLoss);
const prevLevel = gameState.level;
gainXp(failXp);
if (gameState.level > prevLevel) {
document.getElementById("modal-levelup").classList.add("hidden");
pendingLevelUpModal = true;
}
SoundFX.playFail();
addWantedHeat(Math.floor(heatGain * 1.4));
rewardsListEl.className = "bg-noir-950/95 border border-crimson-700/60 rounded-xl p-3.5 space-y-2 text-xs";
rewardsListEl.innerHTML = `
<div class="flex items-center justify-between py-1 border-b border-noir-800/80">
<span class="text-zinc-400">Başarı Şansın</span>
<span class="font-extrabold text-crimson-400">%${chanceInfo.pct}</span>
</div>
<div class="flex items-center justify-between py-1 border-b border-noir-800/80">
<span class="text-zinc-400">Alınan Hasar</span>
<span class="font-extrabold text-crimson-400">-${hpLoss} HP</span>
</div>
<div class="flex items-center justify-between py-1">
<span class="text-zinc-400">Aranma Seviyesi</span>
<span class="font-extrabold text-amber-400">+${Math.floor(heatGain * 1.4)}% Isı (${getWantedStars()}★)</span>
</div>
`;
addLog(`Operasyon başarısız oldu: "${job.name}" (Şans: %${chanceInfo.pct}, -${hpLoss} HP).`, "danger");
showBanner(
`Operasyon Başarısız: ${job.name}`,
`Güvenlik güçleri baskını püskürttü! (Başarı Şansı: <strong>%${chanceInfo.pct}</strong>) | Alınan Hasar: <strong class="text-crimson-400">-${hpLoss} HP</strong>.`,
"danger"
);
tagEl.className = "text-crimson-400";
tagEl.innerHTML = `<i class="fa-solid fa-circle-xmark mr-1"></i> Operasyon Başarısız`;
document.getElementById("job-anim-status").textContent = "Alarm çaldı! Polis sirenleri yaklaşırken eli boş kaçmak zorunda kaldın.";
document.getElementById("job-anim-stage").innerHTML = `
<div class="flex flex-col items-center justify-center gap-2">
<div class="w-14 h-14 rounded-full bg-crimson-500/20 border border-crimson-500/60 flex items-center justify-center text-2xl text-crimson-400 shadow-lg">
<i class="fa-solid fa-triangle-exclamation"></i>
</div>
<span class="text-xs font-bold text-crimson-300 tracking-wide uppercase">Baskın Püskürtüldü! (%${chanceInfo.pct} Şans)</span>
</div>
`;
card.className = "glass-panel rounded-2xl max-w-md w-full p-6 text-center space-y-4 border-2 border-crimson-600/70 shadow-2xl relative overflow-hidden";
barWrap.classList.add("hidden");
rewardsBox.classList.remove("hidden");
saveGame();
updateUI();
return;
}
gameState.jobsDone += 1;
const scaledMin = Math.floor(job.cashMin * mMeta.mult * pb.heistCashMult);
const scaledMax = Math.floor(job.cashMax * mMeta.mult * pb.heistCashMult);
const cashEarned = Math.floor(scaledMin + Math.random() * (scaledMax - scaledMin + 1));
const xpEarned = Math.floor(job.xp * mMeta.mult * pb.heistXpMult);
gameState.cash += cashEarned;
spawnFloatingText("hud-cash", `+${formatMoney(cashEarned)}`, "text-emerald-400");
recordCashEarned(cashEarned);
const extraStep = Math.random() < pb.masterySpeedBonus ? 1 : 0;
const gainedMasteryXp = 1 + extraStep;
mObj.xp = (mObj.xp || 0) + gainedMasteryXp;
const updatedMasteryInfo = getJobMasterySuccessBonus(job.id);
rewardsListEl.className = "bg-noir-950/95 border border-emerald-700/50 rounded-xl p-3.5 space-y-2 text-xs";
let rewardRows = `
<div class="flex items-center justify-between py-1 border-b border-noir-800/80">
<span class="text-zinc-400 flex items-center gap-1.5"><i class="fa-solid fa-sack-dollar text-emerald-400"></i> Kazanılan Nakit</span>
<span class="font-extrabold text-emerald-400 text-sm">+${formatMoney(cashEarned)}</span>
</div>
<div class="flex items-center justify-between py-1 border-b border-noir-800/80">
<span class="text-zinc-400 flex items-center gap-1.5"><i class="fa-solid fa-star text-sky-400"></i> Saygınlık (XP)</span>
<span class="font-extrabold text-sky-400 text-sm">+${xpEarned} XP</span>
</div>
<div class="flex items-center justify-between py-1 border-b border-noir-800/80">
<span class="text-zinc-400 flex items-center gap-1.5"><i class="fa-solid fa-bullseye text-purple-400"></i> Soygun Ustalık Puanı</span>
<span class="font-extrabold text-purple-300 text-xs">+${gainedMasteryXp} UP (Toplam: ${updatedMasteryInfo.masteryXp} UP)</span>
</div>
<div class="flex items-center justify-between py-1">
<span class="text-zinc-400 flex items-center gap-1.5"><i class="fa-solid fa-handcuffs text-sky-400"></i> Polis Aranma Isısı</span>
<span class="font-extrabold text-amber-400 text-xs">+${heatGain}% (${getWantedStars()}★)</span>
</div>
`;
let lootMsg = "";
const effectiveDropChance = job.dropItem ? (job.dropChance + pb.dropChanceAdd) : 0;
if (job.dropItem && Math.random() < effectiveDropChance) {
const item = ITEMS_DATA.find(i => i.id === job.dropItem);
if (item) {
gameState.inventory[item.id] = (gameState.inventory[item.id] || 0) + 1;
gameState.stats.lootDrops = (gameState.stats.lootDrops || 0) + 1;
lootMsg = `<br><span class="text-purple-300 font-bold"><i class="fa-solid fa-gift mr-1"></i>Ganimet Bulundu: 1x ${item.name}!</span>`;
rewardRows += `
<div class="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-purple-950/50 border border-purple-700/50 mt-1">
<span class="text-purple-200 font-bold flex items-center gap-1.5"><i class="fa-solid fa-gift text-purple-400"></i> Ganimet Eşya</span>
<span class="font-extrabold text-purple-300">1x ${item.name}</span>
</div>
`;
addLog(`"${job.name}" görevinde ganimet düştü: ${item.name}!`, "gold");
}
}
let masteryMsg = ` | <span class="text-purple-300 font-bold">+${gainedMasteryXp} UP</span>`;
if (mObj.tier < 3) {
mObj.count += gainedMasteryXp;
if (mObj.count >= job.masterySteps) {
mObj.tier += 1;
mObj.count = 0;
const bonusCash = scaledMax * 3;
gameState.cash += bonusCash;
recordCashEarned(bonusCash);
gameState.skillPoints += 1;
const newTierName = MASTERY_LEVELS[Math.min(3, mObj.tier)].name;
masteryMsg += `<br><span class="text-gold-400 font-extrabold"><i class="fa-solid fa-medal mr-1"></i>Ustalık Kademesi Atlandı (${newTierName})! Bonus: +${formatMoney(bonusCash)} ve +1 Yetenek Puanı!</span>`;
rewardRows += `
<div class="p-2 rounded-lg bg-amber-950/50 border border-gold-500/50 text-gold-300 font-bold text-center mt-1">
<i class="fa-solid fa-medal text-gold-400 mr-1"></i> ${newTierName} Tamamlandı! (+${formatMoney(bonusCash)} & +1 YP)
</div>
`;
addLog(`"${job.name}" görevinde ${newTierName} tamamlandı! (+${formatMoney(bonusCash)}, +1 YP)`, "gold");
}
}
const prevLevel = gameState.level;
gainXp(xpEarned);
if (gameState.level > prevLevel) {
document.getElementById("modal-levelup").classList.add("hidden");
pendingLevelUpModal = true;
rewardRows += `
<div class="p-2 rounded-lg bg-gold-500/20 border border-gold-400/60 text-gold-300 font-extrabold text-center mt-1">
<i class="fa-solid fa-crown text-gold-400 mr-1"></i> SEVİYE ATLADIN! (Sv.${gameState.level})
</div>
`;
}
addLog(`Görev tamamlandı: "${job.name}" (+${formatMoney(cashEarned)}, +${xpEarned} XP).`, "success");
showBanner(
`Operasyon Başarılı: ${job.name}`,
`Kazanç: <strong class="text-emerald-400">+${formatMoney(cashEarned)}</strong> | Saygınlık: <strong class="text-sky-400">+${xpEarned} XP</strong>${lootMsg}${masteryMsg}`,
"success"
);
tagEl.className = "text-emerald-400";
tagEl.innerHTML = `<i class="fa-solid fa-circle-check mr-1"></i> Operasyon Tamamlandı`;
document.getElementById("job-anim-status").textContent = "Operasyon başarıyla tamamlandı! İşte ganimetlerin:";
document.getElementById("job-anim-stage").innerHTML = `
<div class="flex flex-col items-center justify-center gap-2">
<div class="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-400/60 flex items-center justify-center text-2xl text-emerald-400 shadow-lg">
<i class="fa-solid fa-sack-dollar"></i>
</div>
<span class="text-xs font-bold text-emerald-300 tracking-wide uppercase">Vurgun Başarılı!</span>
</div>
`;
card.className = "glass-panel rounded-2xl max-w-md w-full p-6 text-center space-y-4 border-2 border-emerald-500/70 shadow-2xl relative overflow-hidden";
barWrap.classList.add("hidden");
rewardsListEl.innerHTML = rewardRows;
rewardsBox.classList.remove("hidden");
SoundFX.playCash();
trackContractProgress("jobs", 1);
trackContractProgress("cash", cashEarned);
if (incrementEventCounter()) {
pendingNoirEvent = true;
}
addWantedHeat(heatGain);
saveGame();
updateUI();
}, 1500);
}
function doJobBulk(jobId) {
if (guardNotWorking()) return;
if (isJobAnimating) return;
const job = JOBS_DATA.find(j => j.id === jobId);
if (!job) return;
const mObj = getJobMasteryObj(job.id);
const isMasteryMode = mObj.tier < 3;
const targetTier = mObj.tier + 1;
const calcReqEnergy = (tier) => Math.max(1, Math.round(job.energy * (tier === 0 ? 1 : tier === 1 ? 1.25 : 1.5)));
const firstReqEnergy = calcReqEnergy(mObj.tier);
if (gameState.energy < firstReqEnergy) {
showBanner("Yetersiz Enerji!", `Bu operasyon için en az <strong>${firstReqEnergy} Enerji</strong> gerekiyor.`, "danger");
return;
}
isJobAnimating = true;
const startLevel = gameState.level;
const startTier = mObj.tier;
let attempts = 0;
let successCount = 0;
let failCount = 0;
let totalEnergySpent = 0;
let totalCash = 0;
let totalXp = 0;
let totalHpLoss = 0;
let totalMasteryXp = 0;
let masteryBonusCash = 0;
let masterySpGained = 0;
let completedTierName = "";
let raidCount = 0;
let totalRaidFine = 0;
let triggeredNoirEvent = false;
const droppedItems = {};
const MAX_BATCH = 500;
while (attempts < MAX_BATCH) {
if (isMasteryMode && mObj.tier >= targetTier) break;
const reqEnergy = calcReqEnergy(mObj.tier);
if (gameState.energy < reqEnergy) break;
attempts++;
gameState.energy -= reqEnergy;
totalEnergySpent += reqEnergy;
if (!gameState.stats) gameState.stats = { totalCashEarned: 0, totalEnergySpent: 0, lootDrops: 0 };
gameState.stats.totalEnergySpent = (gameState.stats.totalEnergySpent || 0) + reqEnergy;
const pb = getPassiveBonuses();
const cb = getCouncilBonuses();
const mMeta = MASTERY_LEVELS[Math.min(3, mObj.tier)];
const chanceInfo = calculateJobSuccessChance(job, mObj.tier);
const isSuccess = (Math.random() * 100) < chanceInfo.pct;
const heatGain = Math.max(4, Math.floor(4 + job.tier * 2));
if (!isSuccess) {
failCount++;
const rawHpLoss = Math.max(3, Math.floor(5 + job.tier * 2 + Math.random() * 6));
const hpLoss = Math.min(Math.max(0, gameState.health - 1), Math.max(2, Math.floor(rawHpLoss * (1 - cb.damageReduction))));
const failXp = Math.max(1, Math.floor(job.xp * 0.15));
if (hpLoss > 0) {
gameState.health = Math.max(1, gameState.health - hpLoss);
totalHpLoss += hpLoss;
}
gainXp(failXp);
totalXp += failXp;
const fine = addWantedHeat(Math.floor(heatGain * 1.4), true);
if (fine > 0) { raidCount++; totalRaidFine += fine; }
} else {
successCount++;
gameState.jobsDone += 1;
const scaledMin = Math.floor(job.cashMin * mMeta.mult * pb.heistCashMult);
const scaledMax = Math.floor(job.cashMax * mMeta.mult * pb.heistCashMult);
const cashEarned = Math.floor(scaledMin + Math.random() * (scaledMax - scaledMin + 1));
const xpEarned = Math.floor(job.xp * mMeta.mult * pb.heistXpMult);
gameState.cash += cashEarned;
recordCashEarned(cashEarned);
totalCash += cashEarned;
const extraStep = Math.random() < pb.masterySpeedBonus ? 1 : 0;
const gainedMasteryXp = 1 + extraStep;
mObj.xp = (mObj.xp || 0) + gainedMasteryXp;
totalMasteryXp += gainedMasteryXp;
const effectiveDropChance = job.dropItem ? (job.dropChance + pb.dropChanceAdd) : 0;
if (job.dropItem && Math.random() < effectiveDropChance) {
const item = ITEMS_DATA.find(i => i.id === job.dropItem);
if (item) {
gameState.inventory[item.id] = (gameState.inventory[item.id] || 0) + 1;
gameState.stats.lootDrops = (gameState.stats.lootDrops || 0) + 1;
droppedItems[item.name] = (droppedItems[item.name] || 0) + 1;
}
}
if (mObj.tier < 3) {
mObj.count += gainedMasteryXp;
if (mObj.count >= job.masterySteps) {
mObj.tier += 1;
mObj.count = 0;
const bonusCash = scaledMax * 3;
gameState.cash += bonusCash;
recordCashEarned(bonusCash);
gameState.skillPoints += 1;
masteryBonusCash += bonusCash;
masterySpGained += 1;
completedTierName = MASTERY_LEVELS[Math.min(3, mObj.tier)].name;
}
}
gainXp(xpEarned);
totalXp += xpEarned;
trackContractProgress("jobs", 1);
trackContractProgress("cash", cashEarned);
if (incrementEventCounter()) triggeredNoirEvent = true;
const fine = addWantedHeat(heatGain, true);
if (fine > 0) { raidCount++; totalRaidFine += fine; }
}
}
if (gameState.level > startLevel) {
document.getElementById("modal-levelup").classList.add("hidden");
pendingLevelUpModal = true;
}
if (triggeredNoirEvent) pendingNoirEvent = true;
const modal = document.getElementById("modal-job-anim");
const card = document.getElementById("job-anim-card");
const barWrap = document.getElementById("job-anim-bar-wrap");
const rewardsBox = document.getElementById("job-anim-rewards");
const rewardsListEl = document.getElementById("job-anim-rewards-list");
const tagEl = document.getElementById("job-anim-tag");
const tierCompleted = isMasteryMode && mObj.tier > startTier;
const modeLabel = isMasteryMode ? "Kademe Operasyonu" : "Tam Enerji Operasyonu";
const lootEntries = Object.entries(droppedItems);
let rewardRows = `
<div class="flex items-center justify-between py-1 border-b border-noir-800/80">
<span class="text-zinc-400">Toplam Deneme</span>
<span class="font-extrabold text-white">${attempts} Kez (<span class="text-emerald-400">${successCount} Başarılı</span> / <span class="text-crimson-400">${failCount} Başarısız</span>)</span>
</div>
<div class="flex items-center justify-between py-1 border-b border-noir-800/80">
<span class="text-zinc-400">Toplam Kazanılan Nakit</span>
<span class="font-extrabold text-emerald-400 text-sm">+${formatMoney(totalCash + masteryBonusCash)}</span>
</div>
<div class="flex items-center justify-between py-1 border-b border-noir-800/80">
<span class="text-zinc-400">Toplam Saygınlık (XP)</span>
<span class="font-extrabold text-sky-400 text-sm">+${totalXp.toLocaleString()} XP</span>
</div>
<div class="flex items-center justify-between py-1 border-b border-noir-800/80">
<span class="text-zinc-400">Harcanan Enerji / Kazanılan UP</span>
<span class="font-extrabold text-amber-400">-${totalEnergySpent} Enerji • <span class="text-purple-300">+${totalMasteryXp} UP</span></span>
</div>
`;
if (totalHpLoss > 0) {
rewardRows += `
<div class="flex items-center justify-between py-1 border-b border-noir-800/80">
<span class="text-zinc-400">Alınan Toplam Hasar</span>
<span class="font-extrabold text-crimson-400">-${totalHpLoss} HP</span>
</div>
`;
}
if (raidCount > 0) {
rewardRows += `
<div class="flex items-center justify-between py-1 border-b border-noir-800/80 text-crimson-300">
<span><i class="fa-solid fa-handcuffs mr-1"></i>Polis Baskını (${raidCount}x)</span>
<span class="font-extrabold">-${formatMoney(totalRaidFine)} Ceza</span>
</div>
`;
}
if (lootEntries.length > 0) {
const lootStr = lootEntries.map(([name, cnt]) => `${cnt}x ${name}`).join(", ");
rewardRows += `
<div class="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-purple-950/50 border border-purple-700/50 mt-1">
<span class="text-purple-200 font-bold"><i class="fa-solid fa-gift text-purple-400 mr-1"></i>Ganimetler</span>
<span class="font-extrabold text-purple-300 text-right">${lootStr}</span>
</div>
`;
}
if (tierCompleted) {
rewardRows += `
<div class="p-2 rounded-lg bg-amber-950/50 border border-gold-500/50 text-gold-300 font-bold text-center mt-1">
<i class="fa-solid fa-medal text-gold-400 mr-1"></i> ${completedTierName} Tamamlandı! (+${formatMoney(masteryBonusCash)} & +${masterySpGained} YP)
</div>
`;
}
if (gameState.level > startLevel) {
rewardRows += `
<div class="p-2 rounded-lg bg-gold-500/20 border border-gold-400/60 text-gold-300 font-extrabold text-center mt-1">
<i class="fa-solid fa-crown text-gold-400 mr-1"></i> SEVİYE ATLADIN! (Sv.${startLevel} → Sv.${gameState.level})
</div>
`;
}
tagEl.className = successCount > 0 ? "text-emerald-400" : "text-crimson-400";
tagEl.innerHTML = `<i class="fa-solid fa-forward-fast mr-1"></i> ${modeLabel} Özeti`;
document.getElementById("job-anim-title").textContent = job.name;
document.getElementById("job-anim-energy").textContent = `-${totalEnergySpent} Enerji`;
document.getElementById("job-anim-status").textContent = tierCompleted
? `Tebrikler! ${completedTierName} seviyesine ulaşıldı.`
: (isMasteryMode
? `Enerjin tükendi (Mevcut Kademe: ${mObj.count} / ${job.masterySteps}).`
: "Mevcut enerjin bitene kadar tüm operasyonlar tamamlandı.");
document.getElementById("job-anim-stage").innerHTML = `
<div class="flex flex-col items-center justify-center gap-2">
<div class="w-14 h-14 rounded-full ${successCount > 0 ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-400' : 'bg-crimson-500/20 border-crimson-500/60 text-crimson-400'} border flex items-center justify-center text-2xl shadow-lg">
<i class="fa-solid ${tierCompleted ? 'fa-medal text-gold-400' : successCount > 0 ? 'fa-sack-dollar' : 'fa-triangle-exclamation'}"></i>
</div>
<span class="text-xs font-bold ${successCount > 0 ? 'text-emerald-300' : 'text-crimson-300'} uppercase tracking-wide">
${attempts} Operasyon Tamamlandı
</span>
</div>
`;
card.className = `glass-panel rounded-2xl max-w-md w-full p-6 text-center space-y-4 border-2 ${tierCompleted ? 'border-gold-400/80' : successCount > 0 ? 'border-emerald-500/70' : 'border-crimson-600/70'} shadow-2xl relative overflow-hidden`;
rewardsListEl.className = `bg-noir-950/95 border ${successCount > 0 ? 'border-emerald-700/50' : 'border-crimson-700/60'} rounded-xl p-3.5 space-y-2 text-xs`;
rewardsListEl.innerHTML = rewardRows;
barWrap.classList.add("hidden");
rewardsBox.classList.remove("hidden");
modal.classList.remove("hidden");
if (raidCount > 0) SoundFX.playSiren();
else if (successCount > 0) SoundFX.playCash();
else SoundFX.playFail();
addLog(`Toplu operasyon (${job.name}): ${successCount}/${attempts} başarılı, +${formatMoney(totalCash + masteryBonusCash)}, +${totalXp} XP.`, successCount > 0 ? "success" : "danger");
showBanner(
`${modeLabel}: ${job.name}`,
`<strong>${successCount}/${attempts}</strong> başarılı | Kazanç: <strong class="text-emerald-400">+${formatMoney(totalCash + masteryBonusCash)}</strong> | <strong class="text-sky-400">+${totalXp} XP</strong>${tierCompleted ? ` | <strong class="text-gold-400">${completedTierName} Açıldı!</strong>` : ""}`,
successCount > 0 ? "success" : "danger"
);
saveGame();
updateUI();
}
function generateRivals() {
const myStats = calculateTotalStats();
const avgPower = Math.floor((myStats.totalAttack + myStats.totalDefense) / 2);
const lvlFloor = Math.floor(10 + gameState.level * 12);
const baseRef = Math.max(avgPower, lvlFloor);
const shuffled = [...RIVAL_NAMES].sort(() => Math.random() - 0.5);
currentRivals = shuffled.slice(0, 6).map((name, idx) => {
const scale = 0.65 + (idx * 0.16) + (Math.random() * 0.12);
const rLevel = Math.max(1, Math.round(gameState.level * scale));
const rMafia = Math.max(1, Math.round(gameState.mafiaSize * scale));
const rDefense = Math.max(8, Math.round(baseRef * scale));
const rCash = Math.floor((14 + Math.pow(rLevel, 1.42) * 16 + rDefense * 0.15) * (0.75 + Math.random() * 0.55));
return { id: idx + 1, name, level: rLevel, mafia: rMafia, defense: rDefense, cash: rCash };
});
}
function refreshRivals() {
generateRivals();
renderRivals();
showBanner("Yeni Rakipler Bulundu", "Şehirdeki güncel rakip çete listesi yenilendi.", "info");
}
// Lüks İtibar ile Zayıf Rakipleri Savaşmadan Haraca Bağlama
function intimidateRival(rivalId) {
if (guardNotWorking()) return;
const rival = currentRivals.find(r => r.id === rivalId);
if (!rival) return;
const lux = getLuxuryStats();
const reqRespect = rival.level * 12;
if (lux.totalRespect < reqRespect) return;
if (gameState.stamina < 1) {
showBanner("Yetersiz Dayanıklılık!", "Gözdağı verip haraç almak için en az <strong>1 Dayanıklılık</strong> gerekiyor.", "danger");
return;
}
gameState.stamina -= 1;
const tribute = Math.max(5, Math.floor(rival.cash * 0.28));
const xpGain = Math.max(6, Math.floor(5 + rival.level * 3));
gameState.cash += tribute;
recordCashEarned(tribute);
gameState.wins += 1;
rival.cash = Math.max(15, rival.cash - tribute);
SoundFX.playCash();
trackContractProgress("wins", 1);
trackContractProgress("cash", tribute);
gainXp(xpGain);
addLog(`Yüksek İtibarın (${lux.totalRespect}) sayesinde ${rival.name} savaşmadan diz çöktü: +${formatMoney(tribute)} haraç!`, "gold");
showBanner(
`👑 İtibarın Konuştu: ${rival.name} Diz Çöktü!`,
`Adını ve lüks imparatorluğunu duyan rakip tek kurşun sıkmadan haraç ödedi: <strong class="text-emerald-400">+${formatMoney(tribute)}</strong> ve <strong class="text-sky-400">+${xpGain} XP</strong> (0 Hasar)!`,
"success"
);
saveGame();
updateUI();
}
function fightRival(rivalId) {
if (guardNotWorking()) return;
const rival = currentRivals.find(r => r.id === rivalId);
if (!rival) return;
if (gameState.stamina < 1) {
showBanner("Yetersiz Dayanıklılık!", "Saldırı yapmak için en az <strong>1 Dayanıklılık</strong> gerekiyor.", "danger");
return;
}
if (gameState.health < 25) {
showBanner("Ağır Yaralısın!", "Savaşabilmek için en az <strong>25 HP</strong> canın olmalı. Hastaneye uğra!", "danger");
return;
}
gameState.stamina -= 1;
const pb = getPassiveBonuses();
const cb = getCouncilBonuses();
const myStats = calculateTotalStats();
const myRoll = myStats.totalAttack * (0.88 + Math.random() * 0.24);
const rivalRoll = rival.defense * (0.88 + Math.random() * 0.24);
if (myRoll >= rivalRoll) {
const stolenCash = Math.max(3, Math.floor(rival.cash * (0.20 + Math.random() * 0.18) * pb.warLootMult));
const rawHpLost = Math.max(3, Math.floor(6 + (rival.defense / Math.max(1, myStats.totalAttack)) * 10));
const hpLost = Math.max(1, Math.floor(rawHpLost * (1 - cb.damageReduction)));
const xpGain = Math.max(8, Math.floor(8 + rival.level * 4));
gameState.cash += stolenCash;
spawnFloatingText("hud-cash", `+${formatMoney(stolenCash)}`, "text-emerald-400");
spawnFloatingText("hud-health", `-${hpLost} HP`, "text-crimson-400");
recordCashEarned(stolenCash);
gameState.health = Math.max(1, gameState.health - hpLost);
gameState.wins += 1;
rival.cash = Math.max(15, rival.cash - stolenCash);
SoundFX.playGun();
trackContractProgress("wins", 1);
trackContractProgress("cash", stolenCash);
gainXp(xpGain);
addWantedHeat(8);
if (incrementEventCounter()) {
setTimeout(() => openRandomNoirEvent(), 250);
}
addLog(`${rival.name} bozguna uğratıldı! +${formatMoney(stolenCash)} yağmalandı (-${hpLost} HP).`, "success");
showBanner(
`Zafer! ${rival.name} Ezildi`,
`Çeten düşmanı dağıttı! Yağmalanan Nakit: <strong class="text-emerald-400">+${formatMoney(stolenCash)}</strong> | <strong class="text-sky-400">+${xpGain} XP</strong> | Alınan Hasar: <strong class="text-crimson-400">-${hpLost} HP</strong>`,
"success"
);
} else {
const rawHpLost = Math.max(10, Math.floor(14 + Math.random() * 12));
const hpLost = Math.max(4, Math.floor(rawHpLost * (1 - cb.damageReduction)));
const maxPenalty = Math.max(150, Math.floor(rival.cash * 1.5));
const cashLost = Math.min(maxPenalty, Math.floor(gameState.cash * 0.08));
gameState.health = Math.max(1, gameState.health - hpLost);
gameState.cash = Math.max(0, gameState.cash - cashLost);
SoundFX.playFail();
addLog(`${rival.name} saldırısında yenildin! -${hpLost} HP ve -${formatMoney(cashLost)} kayıp.`, "danger");
showBanner(
`Yenilgi! ${rival.name} Püskürttü`,
`Düşman savunmasını aşamadın! Kaybedilen Can: <strong class="text-crimson-400">-${hpLost} HP</strong>${cashLost > 0 ? ` | Düşürülen Nakit: <strong class="text-amber-400">-${formatMoney(cashLost)}</strong>` : ""}`,
"danger"
);
}
saveGame();
updateUI();
}
function getItemBuyPrice(item) {
  const rb = getRegionBonuses();
  return Math.max(5, Math.floor(item.price * (1 - rb.shopDiscount)));
}
function buyItem(itemId, qty = 1) {
const item = ITEMS_DATA.find(i => i.id === itemId);
if (!item) return;
const unitPrice = getItemBuyPrice(item);
const totalCost = unitPrice * qty;
if (gameState.cash < totalCost) {
showBanner("Yetersiz Nakit!", `${qty}x <strong>${item.name}</strong> satın almak için <strong>${formatMoney(totalCost)}</strong> gerekiyor.`, "danger");
return;
}
gameState.cash -= totalCost;
gameState.inventory[item.id] = (gameState.inventory[item.id] || 0) + qty;
SoundFX.playCash();
trackContractProgress("items", qty);
addLog(`Cephaneliğe ${qty}x ${item.name} eklendi (-${formatMoney(totalCost)}).`, "info");
showBanner("Ekipman Satın Alındı", `Envanterine <strong>${qty}x ${item.name}</strong> eklendi. Çeten otomatik olarak en güçlü ekipmanları kuşandı!`, "success");
saveGame();
updateUI();
}
function buyProperty(propId) {
const prop = PROPERTIES_DATA.find(p => p.id === propId);
if (!prop) return;
const owned = gameState.properties[prop.id] || 0;
const cost = Math.floor(prop.basePrice * Math.pow(1.24, owned));
if (gameState.cash < cost) {
showBanner("Yetersiz Nakit!", `<strong>${prop.name}</strong> satın almak için <strong>${formatMoney(cost)}</strong> nakit gerekiyor.`, "danger");
return;
}
gameState.cash -= cost;
gameState.properties[prop.id] = owned + 1;
addLog(`Yeni mülk satın alındı: ${prop.name} (Toplam: ${owned + 1}).`, "gold");
showBanner("Mülk Satın Alındı!", `<strong>${prop.name}</strong> artık senin! Dakikalık pasif gelirin <strong>+${formatMoney(prop.income)}/dk</strong> arttı.`, "success");
saveGame();
updateUI();
}
function buildFacility(facId) {
const fac = FACILITIES_DATA.find(f => f.id === facId);
if (!fac || gameState.level < fac.reqLvl) return;
if (!gameState.facilities) gameState.facilities = {};
if (gameState.facilities[fac.id]?.built) return;
const builtCount = getBuiltFacilitiesCount();
const maxSlots = getMaxFacilitySlots();
if (builtCount >= maxSlots) {
showBanner(
"Tesis Kapasitesi Dolu!",
`Şu an en fazla <strong>${maxSlots} üretim tesisi</strong> kurabilirsin. Fazladan tesis kurmak için <strong>Üs / Karargah</strong> sekmesinden üssünü kur ve <strong>Komuta Merkezi</strong>ni geliştir!`,
"danger"
);
return;
}
if (gameState.cash < fac.buildCost) {
showBanner("Yetersiz Nakit!", `<strong>${fac.name}</strong> kurmak için <strong>${formatMoney(fac.buildCost)}</strong> nakit gerekiyor.`, "danger");
return;
}
gameState.cash -= fac.buildCost;
gameState.facilities[fac.id] = { built: true, level: 1, quality: 1 };
addLog(`Yeni üretim tesisi kuruldu: ${fac.name}!`, "gold");
showBanner("Tesis Kuruldu!", `<strong>${fac.name}</strong> üretime başladı! Hem dakikada nakit haraç hem de Gece Kulübünde satabileceğin <strong>${fac.unitName}</strong> üretecek.`, "success");
saveGame();
updateUI();
}
function upgradeFacility(facId, type) {
const fac = FACILITIES_DATA.find(f => f.id === facId);
const state = gameState.facilities && gameState.facilities[facId];
if (!fac || !state || !state.built) return;
const { capCost, qualCost } = getFacilityUpgradeCosts(fac, state);
const cost = type === "capacity" ? capCost : qualCost;
if (gameState.cash < cost) {
showBanner("Yetersiz Nakit!", `Bu geliştirme için <strong>${formatMoney(cost)}</strong> nakit gerekiyor.`, "danger");
return;
}
gameState.cash -= cost;
if (type === "capacity") state.level += 1;
else state.quality += 1;
const label = type === "capacity" ? `Alan Kapasitesi Sv.${state.level}` : `Ekipman & Saflık Sv.${state.quality}`;
addLog(`${fac.name} geliştirildi: ${label} (-${formatMoney(cost)}).`, "info");
showBanner("Tesis Genişletildi!", `<strong>${fac.name}</strong> tesisinde <strong>${label}</strong> aktif edildi!`, "success");
saveGame();
updateUI();
}
function collectIncome() {
if (gameState.vaultCash <= 0) return;
const amount = gameState.vaultCash;
gameState.cash += amount;
spawnFloatingText("hud-cash", `+${formatMoney(amount)}`, "text-emerald-400");
recordCashEarned(amount);
trackContractProgress("cash", amount);
SoundFX.playCash();
gameState.vaultCash = 0;
addLog(`Mülk ve tesislerden biriken ${formatMoney(amount)} haraç toplandı.`, "gold");
showBanner("Haraç Toplandı!", `Kasada biriken <strong class="text-emerald-400">${formatMoney(amount)}</strong> nakit olarak cebine aktarıldı.`, "success");
saveGame();
updateUI();
}
// ==========================================
// 5.5 ÜS / KARARGAH & SOYGUN EKİBİ
// ==========================================
const HQ_FOUND_COST = 1500;
function foundHeadquarters() {
if (gameState.hqBuilt) return;
if (gameState.cash < HQ_FOUND_COST) {
showBanner("Yetersiz Nakit!", `Gizli Yeraltı Karargahını kurmak için <strong>${formatMoney(HQ_FOUND_COST)}</strong> nakit gerekiyor.`, "danger");
return;
}
gameState.cash -= HQ_FOUND_COST;
gameState.hqBuilt = true;
gameState.hqBuildings = { b_command: 1, b_heist_room: 1, b_armory: 0, b_logistics: 0 };
addLog(`Gizli Yeraltı Karargahı kuruldu! (+1 Tesis Slotu ve Soygun Ekibi açıldı)`, "gold");
showBanner(
"Yeraltı Karargahın Kuruldu!",
`Artık kendi üssün var! Binalarını geliştirerek <strong>fazladan üretim tesisi slotları</strong> açabilir ve senin adına otomatik soygun yapacak adamlar işe alabilirsin.`,
"success"
);
saveGame();
updateUI();
}
function getHqBuildingCost(bld, lvl) {
return Math.floor(bld.baseCost * Math.pow(bld.costMult, lvl));
}
function upgradeHqBuilding(bldId) {
if (!gameState.hqBuilt) return;
const bld = HQ_BUILDINGS_DATA.find(b => b.id === bldId);
if (!bld) return;
const currentLvl = (gameState.hqBuildings && gameState.hqBuildings[bldId]) || 0;
if (currentLvl >= bld.maxLvl) return;
const cost = getHqBuildingCost(bld, currentLvl);
if (gameState.cash < cost) {
showBanner("Yetersiz Nakit!", `<strong>${bld.name}</strong> yükseltmesi için <strong>${formatMoney(cost)}</strong> nakit gerekiyor.`, "danger");
return;
}
gameState.cash -= cost;
gameState.hqBuildings[bldId] = currentLvl + 1;
let extraNote = "";
if (bldId === "b_command") {
extraNote = ` Maksimum Tesis Kapasiten <strong>${getMaxFacilitySlots()}</strong> oldu!`;
}
addLog(`Karargah binası geliştirildi: ${bld.name} (Seviye ${currentLvl + 1}).`, "gold");
showBanner("Karargah Geliştirildi!", `<strong>${bld.name}</strong> artık <strong>Seviye ${currentLvl + 1}</strong>!${extraNote}`, "success");
saveGame();
updateUI();
}
function getMaxHeistCrewPerType() {
if (!gameState.hqBuilt) return 0;
const cmdLvl = (gameState.hqBuildings && gameState.hqBuildings.b_command) || 1;
return cmdLvl * 2;
}
function getHeistPayoutMultiplier() {
if (!gameState.hqBuilt) return 1;
const pb = getPassiveBonuses();
const roomLvl = (gameState.hqBuildings && gameState.hqBuildings.b_heist_room) || 0;
return (1 + roomLvl * 0.15) * pb.heistCrewMult;
}
function calculateMinuteHeistStats() {
if (!gameState.hqBuilt || !gameState.heistCrew) return { cash: 0, xp: 0, totalCrew: 0 };
const mult = getHeistPayoutMultiplier();
let cash = 0;
let xp = 0;
let totalCrew = 0;
for (const member of HEIST_CREW_DATA) {
const count = gameState.heistCrew[member.id] || 0;
if (count > 0) {
totalCrew += count;
cash += Math.floor(member.basePayout * count * mult);
xp += Math.floor(member.baseXp * count);
}
}
return { cash, xp, totalCrew };
}
function hireHeistMember(memberId) {
if (!gameState.hqBuilt) return;
const member = HEIST_CREW_DATA.find(m => m.id === memberId);
if (!member) return;
const cmdLvl = (gameState.hqBuildings && gameState.hqBuildings.b_command) || 1;
if (cmdLvl < member.reqCommandLvl) {
showBanner("Komuta Merkezi Yetersiz!", `Bu soyguncuyu işe almak için <strong>Komuta Merkezi Sv.${member.reqCommandLvl}</strong> gerekiyor.`, "danger");
return;
}
const owned = (gameState.heistCrew && gameState.heistCrew[member.id]) || 0;
const maxPerType = getMaxHeistCrewPerType();
if (owned >= maxPerType) {
showBanner("Kadro Dolu!", `Mevcut Komuta Merkezi seviyesiyle bu rolden en fazla <strong>${maxPerType} kişi</strong> çalıştırabilirsin.`, "danger");
return;
}
const cost = Math.floor(member.hireCost * Math.pow(1.28, owned));
if (gameState.cash < cost) {
showBanner("Yetersiz Nakit!", `<strong>${member.name}</strong> işe almak için <strong>${formatMoney(cost)}</strong> nakit gerekiyor.`, "danger");
return;
}
gameState.cash -= cost;
if (!gameState.heistCrew) gameState.heistCrew = {};
gameState.heistCrew[member.id] = owned + 1;
addLog(`Soygun ekibine yeni üye katıldı: ${member.name} (Toplam: ${owned + 1}).`, "gold");
showBanner("Yeni Soyguncu İşe Alındı!", `<strong>${member.name}</strong> artık senin adına otomatik soygunlar düzenleyip ganimet getirecek!`, "success");
saveGame();
updateUI();
}
function collectHeistLoot() {
if ((gameState.heistVaultCash || 0) <= 0 && (gameState.heistVaultXp || 0) <= 0) return;
const cash = gameState.heistVaultCash || 0;
const xp = gameState.heistVaultXp || 0;
const lootCount = (gameState.heistLootLog || []).length;
gameState.cash += cash;
recordCashEarned(cash);
trackContractProgress("cash", cash);
SoundFX.playCash();
gameState.heistVaultCash = 0;
gameState.heistVaultXp = 0;
gameState.heistLootLog = [];
if (xp > 0) gainXp(xp);
addLog(`Soygun ekibinin vurgunları toplandı: +${formatMoney(cash)} ve +${xp} XP.`, "gold");
showBanner(
"Soygun Ganimeti Toplandı!",
`Ekibinin yaptığı soygunlardan <strong class="text-emerald-400">+${formatMoney(cash)}</strong> nakit ve <strong class="text-sky-400">+${xp} XP</strong> teslim aldın!${lootCount > 0 ? `<br><span class="text-purple-300 font-bold">Ayrıca ${lootCount} adet çalıntı ekipman cephaneliğine aktarıldı!</span>` : ''}`,
"success"
);
saveGame();
updateUI();
}
// ==========================================
// 5.8 İŞE GİR (YASAL KILIF & KISA MOLA VARDİYALARI)
// ==========================================
function isWorking() {
  return Boolean(gameState.activeWork && gameState.activeWork.remainingSec > 0);
}

function getActiveLegalJob() {
  if (!isWorking()) return null;
  return LEGAL_JOBS_DATA.find(j => j.id === gameState.activeWork.jobId) || null;
}

function getWorkMultipliers() {
  const job = getActiveLegalJob();
  if (!job) return { energy: 1, stamina: 1, health: 1, intox: 1, wanted: 1 };
  return job.mults;
}

function getLegalJobSalary(job) {
  return Math.floor(job.salaryBase + (gameState.level - 1) * job.salaryPerLvl);
}

function guardNotWorking() {
  if (!isWorking()) return false;
  const job = getActiveLegalJob();
  const rem = formatTime(gameState.activeWork.remainingSec);
  showBanner(
    "Şu An Vardiyadasın!",
    `<strong>${job ? job.name : "Yasal iş"}</strong> vardiyası devam ediyor (Kalan: <strong>${rem}</strong>). Vardiya bitmeden suç, savaş, içki veya kumar işlemi yapamazsın. <button onclick="switchTab('work')" class="underline text-gold-400 font-bold ml-1">Vardiyaya Git →</button>`,
    "danger"
  );
  return true;
}

function startWorkShift(jobId) {
  if (isWorking() || isJobAnimating) return;
  const job = LEGAL_JOBS_DATA.find(j => j.id === jobId);
  if (!job) return;
  gameState.activeWork = {
  jobId: job.id,
  remainingSec: job.durationSec,
  totalSec: job.durationSec,
  startedAt: Date.now(),
  adBoosted: false
};
  SoundFX.playClick();
  addLog(`Yasal kılıf vardiyasına girildi: ${job.name} (${formatTime(job.durationSec)}).`, "info");
  showBanner(
    `Vardiya Başladı: ${job.name}`,
    `<strong>${formatTime(job.durationSec)}</strong> boyunca toparlanma bonusların aktif! Bitene kadar suç ve çatışma işlemleri kilitlendi.`,
    "success"
  );
  saveGame();
  updateUI();
}

function cancelWorkShift() {
  if (!isWorking()) return;
  const job = getActiveLegalJob();
  gameState.activeWork = null;
  SoundFX.playClick();
  addLog(`Vardiya erken bırakıldı (${job ? job.name : "İş"}). Bitiş bonusu alınmadı.`, "info");
  showBanner("Vardiyadan Çıkıldı", "İşi erken bıraktın. O ana kadar kazandığın toparlanma sende kaldı, tekrar sokaklara dönebilirsin.", "info");
  saveGame();
  updateUI();
}

function completeWorkShift(silent = false) {
  const job = gameState.activeWork
    ? LEGAL_JOBS_DATA.find(j => j.id === gameState.activeWork.jobId)
    : null;
  gameState.activeWork = null;
  if (!job) return null;
  const salary = getLegalJobSalary(job);
  gameState.cash += salary;
  recordCashEarned(salary);
  gameState.workCompleted = (gameState.workCompleted || 0) + 1;
  const bonusSummary = job.applyFinish();
  if (!silent) {
    SoundFX.playCash();
    addLog(`Vardiya tamamlandı: ${job.name} (+${formatMoney(salary)}, ${bonusSummary}).`, "success");
    showBanner(
      `Vardiya Tamamlandı: ${job.name}`,
      `Yasal Maaş: <strong class="text-emerald-400">+${formatMoney(salary)}</strong> | Ekstra Bonus: <strong class="text-gold-400">${bonusSummary}</strong>`,
      "success"
    );
  }
  return { job, salary, bonusSummary };
}

function tickActiveWork() {
  if (!isWorking()) return false;
  gameState.activeWork.remainingSec -= 1;
  if (gameState.activeWork.remainingSec <= 0) {
    completeWorkShift(false);
    return true;
  }
  return false;
}

function updateWorkTickDisplay() {
  const strip = document.getElementById("work-active-strip");
  const navBadge = document.getElementById("nav-work-badge");
  if (!isWorking()) {
    if (strip) strip.classList.add("hidden");
    if (navBadge) navBadge.classList.add("hidden");
    return;
  }
  const job = getActiveLegalJob();
  const rem = gameState.activeWork.remainingSec;
  const tot = gameState.activeWork.totalSec || 1;
  const pct = Math.min(100, Math.round(((tot - rem) / tot) * 100));
  const timeStr = formatTime(rem);

  if (strip && job) {
    strip.classList.remove("hidden");
    document.getElementById("work-strip-icon").className = `fa-solid ${job.icon}`;
    document.getElementById("work-strip-name").textContent = job.name;
    document.getElementById("work-strip-timer").textContent = timeStr;
    document.getElementById("work-strip-bar").style.width = `${pct}%`;
  }
  if (navBadge) {
    navBadge.classList.remove("hidden");
    navBadge.textContent = timeStr;
  }
  const cardTimer = document.getElementById("work-active-card-timer");
  const cardBar = document.getElementById("work-active-card-bar");
  if (cardTimer) cardTimer.textContent = timeStr;
  if (cardBar) cardBar.style.width = `${pct}%`;
}

function renderWorkTab() {
  const compEl = document.getElementById("work-completed-count");
  if (compEl) compEl.textContent = `${gameState.workCompleted || 0} Vardiya`;

  const activePanel = document.getElementById("work-active-panel");
  const activeJob = getActiveLegalJob();
  if (activeJob && activePanel) {
    const rem = gameState.activeWork.remainingSec;
    const tot = gameState.activeWork.totalSec || 1;
    const pct = Math.min(100, Math.round(((tot - rem) / tot) * 100));
    activePanel.classList.remove("hidden");
    activePanel.innerHTML = `
      <div class="glass-panel rounded-2xl p-5 border-2 border-emerald-500/70 bg-emerald-950/20 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400 flex items-center justify-center text-2xl ${activeJob.accent}">
              <i class="fa-solid ${activeJob.icon}"></i>
            </div>
            <div>
              <span class="text-[10px] font-black uppercase tracking-wider bg-emerald-500 text-noir-950 px-2 py-0.5 rounded">Aktif Vardiya</span>
              <h3 class="font-mafia text-lg font-bold text-white mt-0.5">${activeJob.name}</h3>
            </div>
          </div>
          <div class="text-left sm:text-right">
            <span class="text-[10px] text-zinc-400 uppercase block">Kalan Süre</span>
            <span id="work-active-card-timer" class="font-mono text-2xl font-black text-emerald-400">${formatTime(rem)}</span>
          </div>
        </div>
        <div class="w-full bg-noir-950 h-2.5 rounded-full overflow-hidden border border-noir-800">
          <div id="work-active-card-bar" class="bg-gradient-to-r from-emerald-500 to-gold-400 h-full transition-all duration-300" style="width: ${pct}%"></div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
          <span class="text-emerald-300 font-semibold"><i class="fa-solid fa-gift mr-1"></i>${activeJob.finishText} (+${formatMoney(getLegalJobSalary(activeJob))})</span>
          <div class="flex flex-wrap items-center gap-2">
  ${!gameState.activeWork.adBoosted ? `
    <button onclick="watchRewardedAd('work')" ${typeof getAdRemaining === "function" && getAdRemaining('work') <= 0 ? 'disabled' : ''} class="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-gold-500 hover:from-amber-500 hover:to-gold-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-xs flex items-center gap-1.5">
      <i class="fa-solid fa-clapperboard"></i> Süreyi %50 Kısalt (${typeof getAdRemaining === "function" ? getAdRemaining('work') : 0}/${typeof AD_LIMITS !== "undefined" ? AD_LIMITS.work : 5})
    </button>
  ` : `
    <span class="px-3 py-1.5 rounded-xl bg-emerald-950/80 border border-emerald-700/50 text-emerald-300 font-bold text-[11px]">
      <i class="fa-solid fa-bolt mr-1"></i>Süre Kısaltıldı
    </span>
  `}
  <button onclick="cancelWorkShift()" class="px-4 py-2 rounded-xl bg-crimson-800 hover:bg-crimson-700 text-white font-extrabold text-xs">
    <i class="fa-solid fa-circle-stop mr-1"></i> Vardiyayı Erken Bırak (Bitiş Bonusu Yanar)
  </button>
        </div>
      </div>
    </div>
    `;
  } else if (activePanel) {
    activePanel.classList.add("hidden");
  }

  const grid = document.getElementById("work-jobs-grid");
  if (!grid) return;
  const workingNow = isWorking();
  grid.innerHTML = LEGAL_JOBS_DATA.map(job => {
    const isThis = activeJob && activeJob.id === job.id;
    const salary = getLegalJobSalary(job);
    const buffBadges = [];
    if (job.mults.energy > 1) buffBadges.push(`<span class="bg-amber-950/80 text-amber-400 border border-amber-800/60 px-2 py-0.5 rounded font-bold">Enerji ${job.mults.energy}x</span>`);
    if (job.mults.stamina > 1) buffBadges.push(`<span class="bg-crimson-950/80 text-crimson-400 border border-crimson-800/60 px-2 py-0.5 rounded font-bold">Dayanıklılık ${job.mults.stamina}x</span>`);
    if (job.mults.wanted > 1) buffBadges.push(`<span class="bg-sky-950/80 text-sky-400 border border-sky-800/60 px-2 py-0.5 rounded font-bold">Aranma Düşüşü ${job.mults.wanted}x</span>`);
    if (job.mults.intox > 1) buffBadges.push(`<span class="bg-purple-950/80 text-purple-300 border border-purple-800/60 px-2 py-0.5 rounded font-bold">Ayılma ${job.mults.intox}x</span>`);
    if (job.mults.health > 1) buffBadges.push(`<span class="bg-emerald-950/80 text-emerald-400 border border-emerald-800/60 px-2 py-0.5 rounded font-bold">Can Yenileme ${job.mults.health}x</span>`);

    return `
      <div class="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4 border ${isThis ? "border-emerald-400 bg-emerald-950/15" : "border-noir-800 hover:border-noir-600"}">
        <div class="space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-xl bg-noir-950 border border-noir-700 flex items-center justify-center text-lg ${job.accent}">
                <i class="fa-solid ${job.icon}"></i>
              </div>
              <div>
                <span class="text-[10px] font-extrabold uppercase tracking-wider ${job.accent} block">${job.tag}</span>
                <h3 class="font-bold text-base text-white">${job.name}</h3>
              </div>
            </div>
            <span class="text-xs font-mono font-extrabold bg-noir-950 border border-noir-700 text-zinc-200 px-2.5 py-1 rounded-lg whitespace-nowrap">
              ${formatTime(job.durationSec)}
            </span>
          </div>
          <p class="text-xs text-zinc-400 leading-relaxed">${job.desc}</p>
          <div class="flex flex-wrap gap-1.5 text-[11px]">
            ${buffBadges.join("")}
          </div>
          <div class="bg-noir-950/90 border border-noir-800 rounded-xl p-2.5 text-[11px] flex items-center justify-between gap-2">
            <span class="text-zinc-300">${job.finishText}</span>
            <span class="font-extrabold text-emerald-400 whitespace-nowrap">+${formatMoney(salary)}</span>
          </div>
        </div>
        <button onclick="startWorkShift('${job.id}')" ${workingNow ? "disabled" : ""} class="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-xs sm:text-sm shadow transition-all flex items-center justify-center gap-2">
          <i class="fa-solid ${isThis ? "fa-spinner fa-spin" : "fa-play"}"></i> ${isThis ? "Şu An Çalışıyorsun..." : workingNow ? "Başka Vardiyadasın" : `Vardiyaya Başla (${formatTime(job.durationSec)})`}
        </button>
      </div>
    `;
  }).join("");
}

// Banka & Hastane
function depositMoney() {
const val = parseInt(document.getElementById("input-deposit").value);
if (isNaN(val) || val <= 0 || val > gameState.cash) {
showBanner("Geçersiz Miktar", "Yatırmak istediğin miktar üzerindeki nakitten fazla olamaz.", "danger");
return;
}
const pb = getPassiveBonuses();
const fee = Math.floor(val * pb.bankFeeRate);
const net = val - fee;
gameState.cash -= val;
gameState.bank += net;
document.getElementById("input-deposit").value = "";
const pctStr = (pb.bankFeeRate * 100).toFixed(1).replace(".0", "");
addLog(`Bankaya ${formatMoney(net)} yatırıldı (${formatMoney(fee)} komisyon).`, "info");
showBanner("Para Yatırıldı", `Banka hesabına <strong class="text-gold-400">${formatMoney(net)}</strong> aktarıldı. (%${pctStr} komisyon: ${formatMoney(fee)})`, "success");
saveGame();
updateUI();
}
function depositAll() {
if (gameState.cash <= 0) return;
document.getElementById("input-deposit").value = gameState.cash;
depositMoney();
}
function withdrawMoney() {
const val = parseInt(document.getElementById("input-withdraw").value);
if (isNaN(val) || val <= 0 || val > gameState.bank) {
showBanner("Geçersiz Miktar", "Çekmek istediğin miktar banka bakiyenden fazla olamaz.", "danger");
return;
}
gameState.bank -= val;
gameState.cash += val;
document.getElementById("input-withdraw").value = "";
addLog(`Bankadan ${formatMoney(val)} nakit çekildi.`, "info");
showBanner("Para Çekildi", `Bankadan <strong class="text-emerald-400">${formatMoney(val)}</strong> nakit çektin.`, "success");
saveGame();
updateUI();
}
function withdrawAll() {
if (gameState.bank <= 0) return;
document.getElementById("input-withdraw").value = gameState.bank;
withdrawMoney();
}
function getHealCost() {
  const pb = getPassiveBonuses();
  const missingHp = gameState.maxHealth - gameState.health;
  const raw = missingHp * (0.8 + gameState.level * 0.6);
  const incomeScale = (missingHp / Math.max(1, gameState.maxHealth)) * calculateMinuteIncome() * 0.45;
  return Math.max(3, Math.floor((raw + incomeScale) * (1 - pb.healDiscount)));
}
function healPlayer() {
const missingHp = gameState.maxHealth - gameState.health;
if (missingHp <= 0) return;
const cost = getHealCost();
if (gameState.cash < cost) {
showBanner("Yetersiz Nakit!", `Tedavi masrafı olan <strong>${formatMoney(cost)}</strong> nakit paraya ihtiyacın var.`, "danger");
return;
}
gameState.cash -= cost;
gameState.health = gameState.maxHealth;
addLog(`Yeraltı kliniğinde yaralar sarıldı (-${formatMoney(cost)}).`, "success");
showBanner("Tam İyileşme Sağlandı!", `Doktorlarımız kurşunları çıkardı. Canın tekrar <strong>${gameState.maxHealth} HP</strong>!`, "success");
saveGame();
updateUI();
}
// ==========================================
// 6. ZAMANLAYICI DÖNGÜSÜ (YENİLENME, PASİF GELİR & POLİS)
// ==========================================
setInterval(() => {
let changed = false;
const pb = getPassiveBonuses();
const cb = getCouncilBonuses();
const wMult = getWorkMultipliers();
const effMaxE = getEffectiveMaxEnergy();
const effMaxS = getEffectiveMaxStamina();
if (gameState.energy < effMaxE) {
gameState.timers.energy -= wMult.energy;
if (gameState.timers.energy <= 0) {
gameState.energy = Math.min(effMaxE, gameState.energy + 2);
gameState.timers.energy = pb.energyInterval;
changed = true;
}
} else {
gameState.timers.energy = pb.energyInterval;
}
if (gameState.stamina < effMaxS) {
gameState.timers.stamina -= wMult.stamina;
if (gameState.timers.stamina <= 0) {
gameState.stamina = Math.min(effMaxS, gameState.stamina + 1);
gameState.timers.stamina = pb.staminaInterval;
changed = true;
}
} else {
gameState.timers.stamina = pb.staminaInterval;
}
if (gameState.health < gameState.maxHealth) {
gameState.timers.health -= wMult.health;
if (gameState.timers.health <= 0) {
gameState.health = Math.min(gameState.maxHealth, gameState.health + 5);
gameState.timers.health = pb.healthInterval;
changed = true;
}
} else {
gameState.timers.health = pb.healthInterval;
}
// Aranma Seviyesi Otomatik Düşüşü
const wantedInt = getWantedDecayInterval();
if ((gameState.wantedHeat || 0) > 0) {
gameState.timers.wanted = (gameState.timers.wanted || wantedInt) - wMult.wanted;
if (gameState.timers.wanted <= 0) {
const dropAmt = cb.autoWantedDecay ? 8 : 5;
gameState.wantedHeat = Math.max(0, gameState.wantedHeat - dropAmt);
gameState.timers.wanted = wantedInt;
changed = true;
}
} else {
gameState.timers.wanted = wantedInt;
}
const minIncome = calculateMinuteIncome();
const rbTick = getRegionBonuses();
const bankInterest = (rbTick.bankInterestRate > 0 && gameState.bank > 0)
? Math.min(25000, Math.floor(gameState.bank * rbTick.bankInterestRate))
: 0;
const hasBuiltFacilities = gameState.facilities && FACILITIES_DATA.some(f => gameState.facilities[f.id]?.built);
if (minIncome > 0 || hasBuiltFacilities || bankInterest > 0) {
gameState.timers.income -= 1;
if (gameState.timers.income <= 0) {
if (bankInterest > 0) {
gameState.bank += bankInterest;
recordCashEarned(bankInterest);
}
if (cb.autoBankFraction > 0 && minIncome > 0) {
const directBank = Math.floor(minIncome * cb.autoBankFraction);
const toVault = minIncome - directBank;
gameState.bank += directBank;
gameState.vaultCash += toVault;
recordCashEarned(directBank);
} else {
gameState.vaultCash += minIncome;
}
if (gameState.facilities) {
if (!gameState.facilityStock) gameState.facilityStock = {};
for (const fac of FACILITIES_DATA) {
const fState = gameState.facilities[fac.id];
if (fState && fState.built) {
const produced = getFacilityMinuteUnits(fac, fState);
if (produced > 0) {
gameState.facilityStock[fac.id] = (gameState.facilityStock[fac.id] || 0) + produced;
}
}
}
}
gameState.timers.income = 60;
changed = true;
}
}
const heistStats = calculateMinuteHeistStats();
if (gameState.hqBuilt && heistStats.totalCrew > 0) {
gameState.timers.heist = (gameState.timers.heist || 60) - 1;
if (gameState.timers.heist <= 0) {
gameState.heistVaultCash = (gameState.heistVaultCash || 0) + heistStats.cash;
gameState.heistVaultXp = (gameState.heistVaultXp || 0) + heistStats.xp;
for (const member of HEIST_CREW_DATA) {
const count = gameState.heistCrew[member.id] || 0;
if (count > 0 && Math.random() < Math.min(0.55, member.lootChance * count + pb.dropChanceAdd)) {
const poolIds = member.lootPool || ["w1", "a1", "v1"];
const pickId = poolIds[Math.floor(Math.random() * poolIds.length)];
const randomItem = ITEMS_DATA.find(it => it.id === pickId) || ITEMS_DATA[0];
gameState.inventory[randomItem.id] = (gameState.inventory[randomItem.id] || 0) + 1;
if (!gameState.stats) gameState.stats = { totalCashEarned: 0, totalEnergySpent: 0, lootDrops: 0 };
gameState.stats.lootDrops = (gameState.stats.lootDrops || 0) + 1;
if (!gameState.heistLootLog) gameState.heistLootLog = [];
gameState.heistLootLog.unshift(randomItem.name);
if (gameState.heistLootLog.length > 6) gameState.heistLootLog.pop();
}
}
gameState.timers.heist = 60;
changed = true;
}
}
if (gameState.intoxication > 0) {
gameState.timers.intox -= wMult.intox;
if (gameState.timers.intox <= 0) {
gameState.intoxication = Math.max(0, gameState.intoxication - 5);
gameState.timers.intox = pb.intoxInterval;
changed = true;
}
} else {
gameState.timers.intox = pb.intoxInterval;
}
// Gece Kulübü Rafa Konulan Ürünlerin Zamanla Satılması (20 saniyede bir)
if (getTotalClubOnSale() > 0) {
  gameState.timers.clubSales = (typeof gameState.timers.clubSales === "number" ? gameState.timers.clubSales : 20) - 1;
  if (gameState.timers.clubSales <= 0) {
    const res = processClubTimedSales(1);
    gameState.timers.clubSales = 20;
    if (res.soldUnits > 0) changed = true;
  }
} else {
  gameState.timers.clubSales = 20;
}
// Gece Kulübü Piyasa Talebi Zamanlayıcısı (4 Dakikada Bir Değişir - Reroll İstismarını Önler)
gameState.timers.market = (typeof gameState.timers.market === "number" ? gameState.timers.market : 240) - 1;
if (gameState.timers.market <= 0) {
const oldDemand = gameState.clubMarketDemand || 1.15;
const newDemand = Number((0.85 + Math.random() * 0.60).toFixed(2));
gameState.clubMarketTrend = newDemand >= oldDemand ? "up" : "down";
gameState.clubMarketDemand = newDemand;
gameState.timers.market = 240;
changed = true;
}
// Süreli Suç Kontratları Zamanlayıcısı
gameState.timers.contracts = (typeof gameState.timers.contracts === "number" ? gameState.timers.contracts : 1200) - 1;
if (gameState.timers.contracts <= 0) {
generateContracts(true);
gameState.timers.contracts = 1200;
changed = true;
}
// Planlı Büyük Vurgun Bekleme Süreleri
if (gameState.plannedHeistCooldowns) {
  let heistCdChanged = false;
  for (const hid in gameState.plannedHeistCooldowns) {
    if (gameState.plannedHeistCooldowns[hid] > 0) {
      gameState.plannedHeistCooldowns[hid] -= 1;
      if (gameState.plannedHeistCooldowns[hid] === 0) {
        heistCdChanged = true;
        if (gameState.adRewards && gameState.adRewards.heistAdUsed) {
          delete gameState.adRewards.heistAdUsed[hid];
        }
      }
    }
  }
  if (heistCdChanged) changed = true;
}
gameState.lastTickTime = Date.now();
const marketTimerEl = document.getElementById("club-market-timer");
if (marketTimerEl) marketTimerEl.textContent = formatTime(gameState.timers.market);
const clubSalesTimerEl = document.getElementById("club-sales-timer");
if (clubSalesTimerEl) clubSalesTimerEl.textContent = formatTime(gameState.timers.clubSales || 20);
const contractsTimerEl = document.getElementById("contracts-timer-display");
if (contractsTimerEl) contractsTimerEl.textContent = formatTime(gameState.timers.contracts);
if (activeTab === "heists") updateHeistCooldownTexts();
document.getElementById("timer-energy").textContent = gameState.energy < effMaxE ? `(${formatTime(gameState.timers.energy)})` : "(Dolu)";
document.getElementById("timer-stamina").textContent = gameState.stamina < effMaxS ? `(${formatTime(gameState.timers.stamina)})` : "(Dolu)";
document.getElementById("timer-health").textContent = gameState.health < gameState.maxHealth ? `(${formatTime(gameState.timers.health)})` : "(Dolu)";
const wantedTimerEl = document.getElementById("timer-wanted");
if (wantedTimerEl) {
wantedTimerEl.textContent = (gameState.wantedHeat || 0) > 0 ? `(${formatTime(gameState.timers.wanted)})` : "";
}
const clubTimerEl = document.getElementById("club-timer");
if (clubTimerEl) {
clubTimerEl.textContent = gameState.intoxication > 0 ? `(-%5 için ${formatTime(gameState.timers.intox)})` : "(Ayık)";
}
if (tickActiveWork()) changed = true;
if (typeof tickBaseSystems === "function" && tickBaseSystems()) changed = true;
if (typeof updateBaseTimersUI === "function") updateBaseTimersUI();
updateWorkTickDisplay();
if (changed) {
  saveGame();
  updateBackgroundCountersOnly();
}

function updateBackgroundCountersOnly() {
const screenGlow = document.getElementById("wanted-screen-glow");
if (screenGlow) screenGlow.classList.toggle("wanted-glow-active", getWantedStars() >= 4);
  const effMaxE = getEffectiveMaxEnergy();
  const effMaxS = getEffectiveMaxStamina();
  document.getElementById("hud-energy").textContent = gameState.energy;
  document.getElementById("bar-energy").style.width = `${Math.min(100, (gameState.energy / effMaxE) * 100)}%`;
  document.getElementById("hud-stamina").textContent = gameState.stamina;
  document.getElementById("bar-stamina").style.width = `${Math.min(100, (gameState.stamina / effMaxS) * 100)}%`;
  document.getElementById("hud-health").textContent = gameState.health;
  document.getElementById("bar-health").style.width = `${Math.min(100, (gameState.health / gameState.maxHealth) * 100)}%`;
  document.getElementById("hud-cash").textContent = formatMoney(gameState.cash);
  document.getElementById("hud-bank").textContent = formatMoney(gameState.bank);

  const vaultEl = document.getElementById("prop-vault-amount");
  if (vaultEl) vaultEl.textContent = formatMoney(gameState.vaultCash);
  const collectValEl = document.getElementById("btn-collect-val");
  if (collectValEl) collectValEl.textContent = formatMoney(gameState.vaultCash);
  const collectBtn = document.getElementById("btn-collect-income");
  if (collectBtn) collectBtn.disabled = gameState.vaultCash <= 0;
  const intoxEl = document.getElementById("club-intox");
  if (intoxEl) intoxEl.textContent = gameState.intoxication;
const clubVaultEl = document.getElementById("club-sales-vault-val");
  if (clubVaultEl) clubVaultEl.textContent = formatMoney(gameState.clubSalesVault || 0);
  if (activeTab === "club") renderClub();
  if (typeof updateAdButtonsUI === "function") updateAdButtonsUI(); // <--- BURAYA EKLE
}

}, 1000);

// ==========================================
// 7. ARAYÜZ (UI) RENDER İŞLEMLERİ
// ==========================================
function openBankDirect() {
SoundFX.playClick();
switchTab("bank");
const depInput = document.getElementById("input-deposit");
if (depInput) setTimeout(() => depInput.focus(), 60);
}
function switchTab(tabName) {
activeTab = tabName;
document.querySelectorAll(".tab-content").forEach(el => el.classList.add("hidden"));
document.getElementById(`tab-${tabName}`).classList.remove("hidden");
document.querySelectorAll(".nav-btn").forEach(btn => {
btn.className = "nav-btn flex-shrink-0 lg:w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-start gap-2.5 text-left transition-all bg-noir-850 text-zinc-300 hover:bg-noir-800 hover:text-white border border-noir-700/60 relative";
});
const activeBtn = document.getElementById(`nav-${tabName}`);
if (activeBtn) {
  activeBtn.className = "nav-btn nav-btn-active flex-shrink-0 lg:w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-start gap-2.5 text-left transition-all text-white shadow-lg border relative";
}
const hudProfBtn = document.getElementById("hud-profile-btn");
if (hudProfBtn) {
if (tabName === "home") {
hudProfBtn.className = "bg-crimson-800/80 border border-gold-400 px-2.5 py-1.5 rounded-lg flex items-center gap-2 transition-all relative shadow-lg";
} else {
hudProfBtn.className = "bg-noir-950/90 hover:bg-noir-800 border border-gold-500/40 px-2.5 py-1.5 rounded-lg flex items-center gap-2 transition-all relative shadow";
}
}
updateUI();
}
function switchProfileSubTab(subTab) {
activeProfileSubTab = subTab;
const views = ["overview", "council", "achievements", "passivetree"];
views.forEach(v => {
const viewEl = document.getElementById(`profile-view-${v}`);
const btnEl = document.getElementById(`prof-sub-${v}`);
if (v === subTab) {
viewEl.classList.remove("hidden");
btnEl.className = "px-3 py-2 rounded-lg text-xs font-extrabold transition-all bg-crimson-700 text-white shadow flex items-center gap-1.5 relative";
} else {
viewEl.classList.add("hidden");
btnEl.className = "px-3 py-2 rounded-lg text-xs font-extrabold transition-all text-zinc-300 hover:text-white flex items-center gap-1.5 relative";
}
});
updateUI();
}
function updateUI() {
const stats = calculateTotalStats();
const maxXp = getMaxXp(gameState.level);
const rankTitle = getRankTitle(gameState.level);
const treeTotals = getTreeLevelTotals();
const lux = getLuxuryStats();
const effMaxE = getEffectiveMaxEnergy();
const effMaxS = getEffectiveMaxStamina();
document.getElementById("hud-rank").textContent = rankTitle;
document.getElementById("hud-respect").textContent = lux.totalRespect.toLocaleString();
document.getElementById("hud-cash").textContent = formatMoney(gameState.cash);
document.getElementById("hud-bank").textContent = formatMoney(gameState.bank);
document.getElementById("hud-attack").textContent = stats.totalAttack.toLocaleString();
document.getElementById("hud-defense").textContent = stats.totalDefense.toLocaleString();
document.getElementById("hud-mafia-size").textContent = gameState.mafiaSize;
// Aranma Yıldızları HUD
const stars = getWantedStars();
const screenGlow = document.getElementById("wanted-screen-glow");
if (screenGlow) {
  screenGlow.classList.toggle("wanted-glow-active", stars >= 4);
}
const starsEl = document.getElementById("hud-wanted-stars");
const wantedBtn = document.getElementById("hud-wanted-btn");
const sirenIcon = document.getElementById("hud-siren-icon");
if (starsEl) {
let starHtml = "";
for (let i = 1; i <= 5; i++) {
starHtml += i <= stars ? `<span class="text-amber-400">★</span>` : `<span class="text-zinc-600">☆</span>`;
}
starsEl.innerHTML = starHtml;
if (stars >= 4) {
wantedBtn.className = "bg-crimson-950/90 hover:bg-crimson-900 border border-crimson-500 px-2.5 py-1.5 rounded-lg flex items-center gap-2 transition-all shadow animate-pulse-fast";
sirenIcon.className = "fa-solid fa-triangle-exclamation text-crimson-400";
} else if (stars >= 1) {
wantedBtn.className = "bg-noir-950/90 hover:bg-noir-800 border border-amber-600/50 px-2.5 py-1.5 rounded-lg flex items-center gap-2 transition-all shadow";
sirenIcon.className = "fa-solid fa-handcuffs text-amber-400";
} else {
wantedBtn.className = "bg-noir-950/90 hover:bg-noir-800 border border-noir-700 px-2.5 py-1.5 rounded-lg flex items-center gap-2 transition-all shadow";
sirenIcon.className = "fa-solid fa-handcuffs text-sky-400";
}
}
const treeSummaryEl = document.getElementById("hud-tree-summary");
if (treeSummaryEl) treeSummaryEl.textContent = `${treeTotals.current}/${treeTotals.max}`;
const readyAchCount = getReadyAchievementsCount();
const hudAchDot = document.getElementById("hud-ach-dot");
if (hudAchDot) {
if (readyAchCount > 0) hudAchDot.classList.remove("hidden");
else hudAchDot.classList.add("hidden");
}
document.getElementById("hud-energy").textContent = gameState.energy;
document.getElementById("hud-max-energy").textContent = effMaxE;
document.getElementById("bar-energy").style.width = `${Math.min(100, (gameState.energy / effMaxE) * 100)}%`;
document.getElementById("hud-stamina").textContent = gameState.stamina;
document.getElementById("hud-max-stamina").textContent = effMaxS;
document.getElementById("bar-stamina").style.width = `${Math.min(100, (gameState.stamina / effMaxS) * 100)}%`;
document.getElementById("hud-health").textContent = gameState.health;
document.getElementById("hud-max-health").textContent = gameState.maxHealth;
document.getElementById("bar-health").style.width = `${Math.min(100, (gameState.health / gameState.maxHealth) * 100)}%`;

const hpBox = document.getElementById("hud-health-box");
const qHealBtn = document.getElementById("hud-quick-heal-btn");
const qHealCostEl = document.getElementById("hud-quick-heal-cost");
if (hpBox && qHealBtn && qHealCostEl) {
  const isLowHp = gameState.health < 25;
  hpBox.classList.toggle("low-health-pulse", isLowHp);
  qHealBtn.classList.toggle("hidden", !isLowHp);
  if (isLowHp) qHealCostEl.textContent = formatMoney(getHealCost());
}

document.getElementById("hud-level").textContent = gameState.level;
document.getElementById("hud-xp").textContent = gameState.xp.toLocaleString();
document.getElementById("hud-max-xp").textContent = maxXp.toLocaleString();
document.getElementById("bar-xp").style.width = `${Math.min(100, (gameState.xp / maxXp) * 100)}%`;
const spBadge = document.getElementById("hud-sp-badge");
if (gameState.skillPoints > 0) {
spBadge.classList.remove("hidden");
document.getElementById("hud-sp-count").textContent = gameState.skillPoints;
} else {
spBadge.classList.add("hidden");
}
const incDot = document.getElementById("nav-income-dot");
if (gameState.vaultCash > 0) incDot.classList.remove("hidden");
else incDot.classList.add("hidden");
const heistDot = document.getElementById("nav-heist-dot");
if (heistDot) {
if ((gameState.heistVaultCash || 0) > 0) heistDot.classList.remove("hidden");
else heistDot.classList.add("hidden");
}
// Kulüp & Tesis Stok Rozeti
const clubBadge = document.getElementById("nav-club-badge");
if (clubBadge) {
const tStock = getTotalClubStock() + getTotalFacilityStock();
if (tStock > 0) {
clubBadge.classList.remove("hidden");
clubBadge.textContent = tStock;
} else {
clubBadge.classList.add("hidden");
}
}
// Büyük Vurgun & Kontrat Rozeti
const readyContracts = getReadyContractsCount();
const readyHeists = getReadyPlannedHeistsCount();
const navHeistsBadge = document.getElementById("nav-heists-badge");
if (navHeistsBadge) {
const badgeTotal = readyContracts + (readyHeists > 0 ? 1 : 0);
if (readyContracts > 0) {
navHeistsBadge.classList.remove("hidden");
navHeistsBadge.textContent = readyContracts;
navHeistsBadge.className = "text-[10px] font-black bg-emerald-400 text-noir-950 px-1.5 py-0.2 rounded-full lg:ml-auto animate-pulse-fast";
} else if (readyHeists > 0) {
navHeistsBadge.classList.remove("hidden");
navHeistsBadge.textContent = "Hazır";
navHeistsBadge.className = "text-[10px] font-black bg-gold-500 text-noir-950 px-1.5 py-0.2 rounded-full lg:ml-auto";
} else {
navHeistsBadge.classList.add("hidden");
}
}
// Tek Tıkla Tümünü Topla HUD Butonu
const collectSources = (gameState.vaultCash > 0 ? 1 : 0)
+ (((gameState.heistVaultCash || 0) > 0 || (gameState.heistVaultXp || 0) > 0) ? 1 : 0)
+ readyAchCount
+ ((gameState.clubSalesVault || 0) > 0 ? 1 : 0)
+ readyContracts;
const collectBtn = document.getElementById("hud-collect-all-btn");
const collectCountEl = document.getElementById("hud-collect-count");
if (collectBtn && collectCountEl) {
if (collectSources > 0) {
collectBtn.classList.remove("hidden");
collectCountEl.textContent = collectSources;
} else {
collectBtn.classList.add("hidden");
}
}
// Ses İkonu Güncelleme
const soundIcon = document.getElementById("hud-sound-icon");
if (soundIcon) {
soundIcon.className = gameState.soundEnabled ? "fa-solid fa-volume-high text-xs text-emerald-400" : "fa-solid fa-volume-xmark text-xs text-zinc-500";
}
updateWorkTickDisplay();
if (activeTab === "home") renderHome(stats, rankTitle);
else if (activeTab === "jobs") renderJobs();
else if (activeTab === "heists") renderHeistsTab();
else if (activeTab === "fight") renderRivals();
else if (activeTab === "shop") renderShop(stats);
else if (activeTab === "garage") renderGarage();
else if (activeTab === "properties") renderProperties();
else if (activeTab === "hq") renderHeadquarters();
else if (activeTab === "club") renderClub();
  else if (activeTab === "work") renderWorkTab();
  else if (activeTab === "bank") renderBankAndHospital();
  else if (activeTab === "leaderboard") renderLeaderboardTab();
  if (typeof updateAdButtonsUI === "function") updateAdButtonsUI(); // <--- BURAYA EKLE
}
function getTreeLevelTotals() {
let current = 0;
let max = 0;
for (const b of PASSIVE_BRANCHES) {
for (const n of b.nodes) {
current += getPassiveLvl(n.id);
max += n.maxLvl;
}
}
return { current, max };
}
function renderHome(stats, rankTitle) {
const lux = getLuxuryStats();
const conqueredCount = Object.keys(gameState.conqueredRegions || {}).length;
const heroCard = document.getElementById("profile-hero-card");
if (heroCard) {
heroCard.className = `glass-panel rounded-2xl p-5 border space-y-4 transition-all ${lux.cardBorder}`;
}
const avatarIcon = document.getElementById("profile-avatar-icon");
const avatarImg = document.querySelector("#profile-avatar-box img");
const hasPortrait = avatarImg && avatarImg.style.display !== "none";
if (avatarIcon) avatarIcon.className = `${hasPortrait ? "hidden " : ""}fa-solid ${lux.avatarIcon} text-3xl sm:text-4xl text-gold-400`;
const luxTitleEl = document.getElementById("profile-luxury-title");
if (luxTitleEl) {
if (lux.totalRespect > 0) {
luxTitleEl.classList.remove("hidden");
luxTitleEl.innerHTML = `<i class="fa-solid fa-crown mr-1"></i>${lux.statusTitle}`;
} else {
luxTitleEl.classList.add("hidden");
}
}
document.getElementById("profile-name").textContent = gameState.name;
document.getElementById("profile-lvl-badge").textContent = gameState.level;
document.getElementById("profile-rank-title").textContent = rankTitle;
document.getElementById("profile-mafia-size").textContent = gameState.mafiaSize;
document.getElementById("profile-conquered-count").textContent = `${conqueredCount} / 6`;
document.getElementById("profile-respect-val").textContent = lux.totalRespect.toLocaleString();
const claimedCount = Object.keys(gameState.achievementsClaimed || {}).length;
const totalEarned = (gameState.stats && gameState.stats.totalCashEarned) || (gameState.cash + gameState.bank);
document.getElementById("stat-total-earned").textContent = formatMoney(totalEarned);
document.getElementById("profile-jobs-done").textContent = gameState.jobsDone.toLocaleString();
document.getElementById("profile-wins").textContent = gameState.wins.toLocaleString();
document.getElementById("stat-bosses-defeated").textContent = `${conqueredCount} / 6`;
document.getElementById("stat-ach-count").textContent = `${claimedCount} / ${ACHIEVEMENTS_DATA.length}`;
document.getElementById("stat-combined-power").textContent = (stats.totalAttack + stats.totalDefense).toLocaleString();
const readyAch = getReadyAchievementsCount();
const profAchBadge = document.getElementById("prof-ach-badge");
if (profAchBadge) {
if (readyAch > 0) {
profAchBadge.classList.remove("hidden");
profAchBadge.textContent = readyAch;
} else {
profAchBadge.classList.add("hidden");
}
}
if (activeProfileSubTab === "overview") {
document.getElementById("profile-attack").textContent = stats.totalAttack.toLocaleString();
document.getElementById("profile-defense").textContent = stats.totalDefense.toLocaleString();
const recCost = getRecruitCost();
const btnRecruit = document.getElementById("btn-recruit");
if (gameState.mafiaSize >= 150) {
btnRecruit.disabled = true;
btnRecruit.innerHTML = "Maksimum Çete Büyüklüğüne Ulaşıldı (150)";
} else {
btnRecruit.disabled = gameState.cash < recCost;
btnRecruit.innerHTML = `<i class="fa-solid fa-handshake"></i> Yeni Üye Al (${formatMoney(recCost)})`;
}
const pb = getPassiveBonuses();
const activeTraits = [];
if (pb.heistCashMult > 1) activeTraits.push(`Soygun Nakdi <strong class="text-emerald-400">+%${((pb.heistCashMult - 1) * 100).toFixed(1)}</strong>`);
if (pb.heistXpMult > 1) activeTraits.push(`Görev XP <strong class="text-sky-400">+%${((pb.heistXpMult - 1) * 100).toFixed(1)}</strong>`);
if (pb.energyInterval < 120) activeTraits.push(`Enerji Hızı <strong class="text-amber-400">${pb.energyInterval}sn</strong>`);
if (pb.propIncomeMult > 1) activeTraits.push(`Pasif Gelir <strong class="text-emerald-400">+%${((pb.propIncomeMult - 1) * 100).toFixed(1)}</strong>`);
if (pb.atkMult > 1 || pb.defMult > 1) activeTraits.push(`Savaş Çarpanı <strong class="text-crimson-400">+%${((pb.atkMult - 1) * 100).toFixed(1)}</strong>`);
document.getElementById("overview-passive-summary").innerHTML = activeTraits.length > 0
? activeTraits.join(" • ")
: "Henüz pasif doktrin açılmadı. Pasif Ağacı sekmesinden kalıcı güçlendirmeler alabilirsin.";
const fmtCrewCat = (arr) => arr.length > 0
? arr.map(e => `${e.count}x ${e.item.name}`).join(", ")
: `<span class="text-zinc-500">Ekipman Yok</span>`;
const ovEquipEl = document.getElementById("overview-equipment-summary");
if (ovEquipEl) {
const crewSlotsTotal = Math.max(0, gameState.mafiaSize - 1);
ovEquipEl.innerHTML = `
<div class="flex items-center justify-between border-b border-noir-800 pb-1.5">
<span class="font-bold text-gold-400"><i class="fa-solid fa-user-tie mr-1"></i>Kuşanılan Ekipmanlar</span>
<button onclick="switchTab('shop')" class="text-[11px] text-crimson-400 hover:underline font-bold">Cephanelik →</button>
</div>
<div class="space-y-1 text-[11px]">
<div class="text-zinc-300">
<span class="font-extrabold text-white">Don (Sen):</span>
${stats.donLoadout.weapon ? `<span class="text-crimson-300">${stats.donLoadout.weapon.name}</span>` : `<span class="text-zinc-500">Silahsız</span>`} •
${stats.donLoadout.armor ? `<span class="text-sky-300">${stats.donLoadout.armor.name}</span>` : `<span class="text-zinc-500">Zırhsız</span>`} •
${stats.donLoadout.vehicle ? `<span class="text-amber-300">${stats.donLoadout.vehicle.name}</span>` : `<span class="text-zinc-500">Araçsız</span>`}
</div>
<div class="text-zinc-300">
<span class="font-extrabold text-purple-300">Çete Üyeleri (${crewSlotsTotal}):</span>
${crewSlotsTotal === 0
? `<span class="text-zinc-500">Henüz çete üyen yok.</span>`
: `Silah: ${fmtCrewCat(stats.crewLoadout.weapon)} | Zırh: ${fmtCrewCat(stats.crewLoadout.armor)} | Araç: ${fmtCrewCat(stats.crewLoadout.vehicle)}`
}
</div>
</div>
`;
}
document.getElementById("sp-available").textContent = gameState.skillPoints;
document.getElementById("stat-base-attack").textContent = gameState.baseAttack;
document.getElementById("stat-base-defense").textContent = gameState.baseDefense;
document.getElementById("stat-max-energy").textContent = getEffectiveMaxEnergy();
document.getElementById("stat-max-stamina").textContent = getEffectiveMaxStamina();
document.getElementById("stat-max-health").textContent = gameState.maxHealth;
document.querySelectorAll(".sp-btn").forEach(btn => {
btn.disabled = gameState.skillPoints <= 0;
});
const logContainer = document.getElementById("activity-log");
logContainer.innerHTML = gameState.logs.map(l => {
let borderCol = "border-noir-700 text-zinc-300";
if (l.type === "success") borderCol = "border-emerald-700/60 bg-emerald-950/20 text-emerald-200";
else if (l.type === "danger") borderCol = "border-crimson-700/60 bg-crimson-950/20 text-crimson-200";
else if (l.type === "gold") borderCol = "border-gold-500/50 bg-amber-950/20 text-amber-200";
return `
<div class="p-2.5 rounded-lg border-l-2 bg-noir-950/70 ${borderCol}">
<span class="text-[10px] font-mono text-zinc-500 block mb-0.5">${l.time}</span>
<p class="leading-snug">${l.text}</p>
</div>
`;
}).join("");
} else if (activeProfileSubTab === "council") {
renderCouncilView();
} else if (activeProfileSubTab === "achievements") {
renderAchievementsView();
} else if (activeProfileSubTab === "passivetree") {
renderPassiveTreeView();
}
}
// ==========================================
// AİLE KONSEYİ (CAPO) RENDER
// ==========================================
function renderCouncilView() {
const activeCount = COUNCIL_DATA.filter(c => isCouncilActive(c.id)).length;
document.getElementById("council-active-count").textContent = `${activeCount} / ${COUNCIL_DATA.length}`;
const grid = document.getElementById("council-grid");
grid.innerHTML = COUNCIL_DATA.map(capo => {
const cState = (gameState.council && gameState.council[capo.id]) || { hired: false, equippedItem: null };
const unlocked = gameState.mafiaSize >= capo.reqMafia;
const canAfford = gameState.cash >= capo.hireCost;
const catLabel = capo.allowedType === "weapon" ? "Özel Silah" : capo.allowedType === "armor" ? "Özel Zırh" : "Özel Araç";
const eligibleItems = ITEMS_DATA.filter(i => i.type === capo.allowedType);
let equipSection = "";
if (cState.hired) {
const equippedObj = cState.equippedItem ? ITEMS_DATA.find(i => i.id === cState.equippedItem) : null;
let optionsHtml = `<option value="none">-- Ekipman Seçilmedi --</option>`;
for (const it of eligibleItems) {
const owned = gameState.inventory[it.id] || 0;
const isCurrent = cState.equippedItem === it.id;
if (owned > 0 || isCurrent) {
optionsHtml += `<option value="${it.id}" ${isCurrent ? "selected" : ""}>${it.name} (+${it.attack * 3} Sld / +${it.defense * 3} Svn) ${isCurrent ? "[Kuşanılı]" : `(Stok: ${owned})`}</option>`;
}
}
equipSection = `
<div class="pt-3 border-t border-noir-800 space-y-2">
<div class="flex items-center justify-between text-[11px]">
<span class="text-zinc-400 font-bold"><i class="fa-solid fa-suitcase-medical mr-1 text-gold-400"></i>${catLabel} Slotu (3x Güç):</span>
${equippedObj ? `<span class="text-emerald-400 font-extrabold">+${equippedObj.attack * 3} Sld / +${equippedObj.defense * 3} Svn</span>` : `<span class="text-zinc-500">Boş</span>`}
</div>
<select onchange="equipCouncilItem('${capo.id}', this.value)" class="w-full bg-noir-950 border border-noir-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-gold-500">
${optionsHtml}
</select>
</div>
`;
}
return `
<div class="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-3 border ${cState.hired ? "border-gold-500/50 bg-amber-950/10" : !unlocked ? "border-noir-800 opacity-70" : "border-noir-700"}">
<div class="space-y-2.5">
<div class="flex items-start justify-between gap-2">
<div class="flex items-center gap-3">
<div class="w-12 h-12 rounded-xl bg-noir-950 border border-noir-700 flex items-center justify-center text-xl ${capo.accent}">
<i class="fa-solid ${capo.icon}"></i>
</div>
<div>
<span class="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400 block">${capo.title}</span>
<h4 class="font-bold text-sm text-white">${capo.name}</h4>
</div>
</div>
${cState.hired ? `<span class="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-700/60">Konseyde</span>` : `<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-noir-950 text-zinc-400 border border-noir-800">Gereken: ${capo.reqMafia} Üye</span>`}
</div>
<p class="text-xs text-zinc-300 leading-relaxed">${capo.desc}</p>
<div class="bg-noir-950/90 border border-noir-800 rounded-lg p-2 text-[11px] font-bold text-gold-400">
<i class="fa-solid fa-star mr-1"></i>${capo.passiveText}
</div>
</div>
${cState.hired ? equipSection : `
<div class="pt-3 border-t border-noir-800">
${!unlocked ? `
<button disabled class="w-full py-2.5 rounded-xl bg-noir-900 text-zinc-500 border border-noir-800 font-bold text-xs cursor-not-allowed">
<i class="fa-solid fa-lock mr-1"></i> Çeteni ${capo.reqMafia} Üyeye Çıkar (${gameState.mafiaSize}/${capo.reqMafia})
</button>
` : `
<button onclick="hireCouncilMember('${capo.id}')" ${!canAfford ? "disabled" : ""} class="w-full py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-amber-500 hover:from-gold-500 hover:to-amber-400 disabled:opacity-40 text-noir-950 font-extrabold text-xs shadow transition-all">
<i class="fa-solid fa-handshake mr-1"></i> Konseye Ata (${formatMoney(capo.hireCost)})
</button>
`}
</div>
`}
</div>
`;
}).join("");
}
function renderAchievementsView() {
const claimedCount = Object.keys(gameState.achievementsClaimed || {}).length;
document.getElementById("ach-header-progress").textContent = `${claimedCount} / ${ACHIEVEMENTS_DATA.length}`;
const grid = document.getElementById("achievements-grid");
grid.innerHTML = ACHIEVEMENTS_DATA.map(ach => {
const isClaimed = Boolean(gameState.achievementsClaimed && gameState.achievementsClaimed[ach.id]);
const currentVal = ach.getVal(gameState);
const isComplete = currentVal >= ach.target;
const pct = Math.min(100, Math.round((currentVal / ach.target) * 100));
let cardBorder = "border-noir-800";
if (isClaimed) cardBorder = "border-emerald-700/50 bg-emerald-950/10";
else if (isComplete) cardBorder = "border-gold-400/80 bg-amber-950/20 shadow-lg";
let actionArea = "";
if (isClaimed) {
actionArea = `
<div class="w-full py-2 px-3 rounded-xl bg-emerald-950/70 border border-emerald-700/50 text-emerald-400 font-extrabold text-xs text-center">
<i class="fa-solid fa-circle-check mr-1"></i> Ödül Alındı
</div>
`;
} else if (isComplete) {
actionArea = `
<button onclick="claimAchievement('${ach.id}')" class="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-gold-600 to-amber-500 hover:from-gold-500 hover:to-amber-400 text-noir-950 font-extrabold text-xs shadow-lg animate-pulse-fast flex items-center justify-center gap-1.5">
<i class="fa-solid fa-gift"></i> Ödülü Topla!
</button>
`;
} else {
actionArea = `
<div class="w-full py-2 px-3 rounded-xl bg-noir-950 border border-noir-800 text-zinc-500 font-bold text-xs text-center">
Devam Ediyor (%${pct})
</div>
`;
}
return `
<div class="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3 border ${cardBorder}">
<div class="space-y-2.5">
<div class="flex items-start justify-between gap-2">
<div class="flex items-center gap-2.5">
<div class="w-10 h-10 rounded-xl ${isClaimed ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40" : isComplete ? "bg-gold-500/20 text-gold-400 border-gold-400/50" : "bg-noir-950 text-zinc-400 border-noir-800"} border flex items-center justify-center text-lg flex-shrink-0">
<i class="fa-solid ${ach.icon}"></i>
</div>
<div>
<span class="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400 block">${ach.category}</span>
<h4 class="font-bold text-sm text-white">${ach.name}</h4>
</div>
</div>
</div>
<p class="text-xs text-zinc-300 leading-relaxed">${ach.desc}</p>
<div class="space-y-1">
<div class="flex justify-between text-[11px] font-mono">
<span class="text-zinc-400">İlerleme</span>
<span class="font-bold ${isComplete ? "text-gold-400" : "text-zinc-200"}">${Math.min(currentVal, ach.target).toLocaleString()} / ${ach.target.toLocaleString()}</span>
</div>
<div class="w-full bg-noir-950 h-2 rounded-full overflow-hidden border border-noir-800">
<div class="${isClaimed ? "bg-emerald-500" : isComplete ? "bg-gold-400" : "bg-crimson-600"} h-full transition-all" style="width: ${pct}%"></div>
</div>
</div>
</div>
<div class="space-y-2 pt-2 border-t border-noir-800/80">
<div class="flex flex-wrap items-center gap-2 text-[11px] bg-noir-950/90 px-2.5 py-1.5 rounded-lg border border-noir-800">
<span class="text-zinc-500">Ödül:</span>
<span class="font-bold text-emerald-400">+${formatMoney(ach.rewardCash)}</span>
<span class="font-bold text-sky-400">+${ach.rewardXp} XP</span>
${ach.rewardSp > 0 ? `<span class="font-bold text-gold-400">+${ach.rewardSp} YP</span>` : ""}
</div>
${actionArea}
</div>
</div>
`;
}).join("");
}
function renderPassiveTreeView() {
const totals = getTreeLevelTotals();
const pb = getPassiveBonuses();
document.getElementById("tree-total-levels").textContent = `${totals.current} / ${totals.max}`;
const summaryEl = document.getElementById("passive-active-bonuses");
summaryEl.innerHTML = `
<div class="bg-noir-950/90 p-2.5 rounded-xl border border-noir-800">
<span class="text-zinc-500 block text-[10px]">Soygun Nakdi</span>
<span class="font-extrabold text-emerald-400">+%${((pb.heistCashMult - 1) * 100).toFixed(1)}</span>
</div>
<div class="bg-noir-950/90 p-2.5 rounded-xl border border-noir-800">
<span class="text-zinc-500 block text-[10px]">Görev XP</span>
<span class="font-extrabold text-sky-400">+%${((pb.heistXpMult - 1) * 100).toFixed(1)}</span>
</div>
<div class="bg-noir-950/90 p-2.5 rounded-xl border border-noir-800">
<span class="text-zinc-500 block text-[10px]">Enerji / Day. Süresi</span>
<span class="font-extrabold text-amber-400">${pb.energyInterval}sn / ${pb.staminaInterval}sn</span>
</div>
<div class="bg-noir-950/90 p-2.5 rounded-xl border border-noir-800">
<span class="text-zinc-500 block text-[10px]">Pasif Mülk Geliri</span>
<span class="font-extrabold text-emerald-400">+%${((pb.propIncomeMult - 1) * 100).toFixed(1)}</span>
</div>
<div class="bg-noir-950/90 p-2.5 rounded-xl border border-noir-800">
<span class="text-zinc-500 block text-[10px]">Banka Komisyonu</span>
<span class="font-extrabold text-gold-400">%${(pb.bankFeeRate * 100).toFixed(1).replace(".0", "")}</span>
</div>
<div class="bg-noir-950/90 p-2.5 rounded-xl border border-noir-800">
<span class="text-zinc-500 block text-[10px]">Savaş Güç Çarpanı</span>
<span class="font-extrabold text-crimson-400">+%${((pb.atkMult - 1) * 100).toFixed(1)} Sld / +%${((pb.defMult - 1) * 100).toFixed(1)} Svn</span>
</div>
`;
const branchesContainer = document.getElementById("passive-tree-branches");
branchesContainer.innerHTML = PASSIVE_BRANCHES.map(branch => {
const branchLvl = branch.nodes.reduce((sum, n) => sum + getPassiveLvl(n.id), 0);
const branchMax = branch.nodes.reduce((sum, n) => sum + n.maxLvl, 0);
const nodesHtml = branch.nodes.map(node => {
const lvl = getPassiveLvl(node.id);
const isMax = lvl >= node.maxLvl;
const cost = isMax ? 0 : getPassiveNodeCost(node, lvl);
const lvlOk = gameState.level >= node.reqLvl;
let prereqOk = true;
let prereqText = "";
if (node.reqNode) {
const prevNode = branch.nodes.find(x => x.id === node.reqNode.id);
const prevLvl = getPassiveLvl(node.reqNode.id);
prereqOk = prevLvl >= node.reqNode.lvl;
if (!prereqOk && prevNode) {
prereqText = `Önce "${prevNode.name}" Sv.${node.reqNode.lvl} yap`;
}
}
const isUnlocked = lvlOk && prereqOk;
const canAfford = gameState.cash >= cost;
let cardStyle = "bg-noir-950/90 border-noir-800";
if (isMax) cardStyle = "bg-emerald-950/25 border-emerald-500/60";
else if (lvl > 0) cardStyle = "bg-noir-950 border-gold-500/45";
else if (!isUnlocked) cardStyle = "bg-noir-950/50 border-noir-800/70 opacity-75";
let btnHtml = "";
if (isMax) {
btnHtml = `
<div class="w-full py-2 rounded-lg bg-emerald-950/80 border border-emerald-700/50 text-emerald-400 font-extrabold text-[11px] text-center">
<i class="fa-solid fa-crown mr-1"></i> MAKSİMUM USTALIK
</div>
`;
} else if (!isUnlocked) {
const lockReason = !lvlOk ? `Seviye ${node.reqLvl} Gerekli` : prereqText;
btnHtml = `
<button disabled class="w-full py-2 px-2 rounded-lg bg-noir-900 border border-noir-800 text-zinc-500 font-bold text-[11px] cursor-not-allowed">
<i class="fa-solid fa-lock mr-1"></i> ${lockReason}
</button>
`;
} else {
btnHtml = `
<button onclick="upgradePassiveNode('${node.id}')" ${!canAfford ? "disabled" : ""} class="w-full py-2 px-2.5 rounded-lg bg-gradient-to-r from-gold-600 to-amber-500 hover:from-gold-500 hover:to-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-[11px] shadow transition-all flex items-center justify-between">
<span><i class="fa-solid fa-arrow-up mr-1"></i>Geliştir (Sv.${lvl + 1})</span>
<span>${formatMoney(cost)}</span>
</button>
`;
}
return `
<div class="tree-connector z-10 rounded-xl p-3.5 border ${cardStyle} space-y-2 transition-all">
<div class="flex items-start justify-between gap-2">
<div>
<span class="text-[10px] font-extrabold uppercase tracking-wider ${branch.accent}">Kademe ${node.tier}</span>
<h4 class="font-bold text-xs sm:text-sm text-white leading-tight">${node.name}</h4>
</div>
<span class="text-[11px] font-mono font-extrabold px-2 py-0.5 rounded ${lvl > 0 ? "bg-gold-500/20 text-gold-400 border border-gold-500/40" : "bg-noir-900 text-zinc-400 border border-noir-800"}">
${lvl} / ${node.maxLvl}
</span>
</div>
<p class="text-[11px] text-zinc-400 leading-relaxed">${node.desc}</p>
<div class="flex items-center justify-between text-[11px] bg-noir-900/90 px-2.5 py-1.5 rounded-lg border border-noir-800/80">
<span class="text-zinc-500">Mevcut Etki:</span>
<span class="font-bold ${lvl > 0 ? "text-emerald-400" : "text-zinc-500"}">${lvl > 0 ? node.formatBonus(lvl) : "Pasif (Sv.0)"}</span>
</div>
${btnHtml}
</div>
`;
}).join("");
return `
<div class="glass-panel rounded-2xl p-4 border ${branch.border} flex flex-col gap-4">
<div class="flex items-start justify-between gap-2 border-b border-noir-800 pb-3">
<div class="flex items-center gap-2.5">
<div class="w-10 h-10 rounded-xl bg-noir-950 border border-noir-700 flex items-center justify-center text-lg ${branch.accent} flex-shrink-0">
<i class="fa-solid ${branch.icon}"></i>
</div>
<div>
<h3 class="font-mafia text-sm font-black text-white">${branch.title}</h3>
<p class="text-[11px] text-zinc-400 leading-snug mt-0.5">${branch.subtitle}</p>
</div>
</div>
<span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${branch.bgBadge} flex-shrink-0">
${branchLvl}/${branchMax}
</span>
</div>
<div class="space-y-4">
${nodesHtml}
</div>
</div>
`;
}).join("");
}
// ==========================================
// GÖREVLER & BÖLGE HAKİMİYETİ RENDER
// ==========================================
function selectJobTier(tierId) {
const tier = JOB_TIERS.find(t => t.id === tierId);
if (!tier || gameState.level < tier.reqLvl) return;
activeJobTier = tierId;
renderJobs();
}
function renderJobs() {
const stats = calculateTotalStats();
const opPower = Math.floor(stats.totalAttack * 1.15 + stats.totalDefense * 0.85);
const conqueredCount = Object.keys(gameState.conqueredRegions || {}).length;
const headerPowerEl = document.getElementById("jobs-header-power");
if (headerPowerEl) headerPowerEl.textContent = opPower.toLocaleString();
const conqBadgeEl = document.getElementById("jobs-conquered-badge");
if (conqBadgeEl) conqBadgeEl.textContent = `${conqueredCount}/6 Bölge`;
renderCitySvgMap();
const tierBtns = document.getElementById("job-tier-buttons");
tierBtns.innerHTML = JOB_TIERS.map(t => {
const locked = gameState.level < t.reqLvl;
const isActive = activeJobTier === t.id;
const prog = getRegionProgress(t.id);
let btnStyle = "";
if (locked) {
btnStyle = "bg-noir-950/60 text-zinc-600 border-noir-800 cursor-not-allowed";
} else if (isActive) {
btnStyle = prog.isConquered
? "bg-gradient-to-r from-amber-600 to-gold-500 text-noir-950 border-gold-300 shadow-lg"
: "bg-crimson-700 text-white border-crimson-500 shadow-lg";
} else if (prog.isConquered) {
btnStyle = "bg-amber-950/35 text-gold-400 border-gold-500/50 hover:bg-amber-950/60";
} else {
btnStyle = "bg-noir-950 text-zinc-300 border-noir-700 hover:bg-noir-800";
}
return `
<button onclick="selectJobTier(${t.id})" ${locked ? 'disabled' : ''} class="px-2.5 py-2 rounded-xl text-left border transition-all flex flex-col justify-between gap-1 ${btnStyle}">
<div class="flex items-center justify-between gap-1 w-full">
<span class="text-[11px] font-extrabold truncate">${locked ? `<i class="fa-solid fa-lock mr-1"></i>` : prog.isConquered ? `<i class="fa-solid fa-crown mr-1"></i>` : ""}${t.name}</span>
${locked ? `<span class="text-[9px] font-bold">Sv.${t.reqLvl}</span>` : `<span class="text-[9px] font-mono font-bold">${prog.completed}/${prog.total}</span>`}
</div>
<div class="w-full bg-black/40 h-1 rounded-full overflow-hidden">
<div class="${prog.isConquered ? "bg-gold-300" : "bg-emerald-400"} h-full" style="width: ${Math.round((prog.completed / prog.total) * 100)}%"></div>
</div>
</button>
`;
}).join("");
// Seçili Bölge Hakimiyet & Boss Kartı
const currentTierObj = JOB_TIERS.find(t => t.id === activeJobTier) || JOB_TIERS[0];
const regProg = getRegionProgress(currentTierObj.id);
const conqPanel = document.getElementById("region-conquest-panel");
if (regProg.isConquered) {
conqPanel.innerHTML = `
<div class="glass-panel rounded-2xl p-4 border-2 border-gold-500/60 bg-gradient-to-r from-amber-950/30 via-noir-900 to-noir-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
<div class="flex items-center gap-3">
<div class="w-11 h-11 rounded-xl bg-gold-500/20 border border-gold-400 flex items-center justify-center text-gold-400 text-xl flex-shrink-0">
<i class="fa-solid fa-crown"></i>
</div>
<div>
<div class="flex items-center gap-2">
<span class="text-[10px] font-black uppercase tracking-wider bg-gold-500 text-noir-950 px-2 py-0.5 rounded">Bölge Ele Geçirildi</span>
<h3 class="font-mafia text-base font-bold text-white">${currentTierObj.name}</h3>
</div>
<p class="text-xs text-amber-200 mt-1">
<i class="fa-solid fa-star text-gold-400 mr-1"></i>Kalıcı Hakimiyet Bonusu Aktif: <strong>${currentTierObj.bonusText}</strong>
</p>
</div>
</div>
<span class="text-xs font-bold text-emerald-400 bg-emerald-950/70 border border-emerald-700/50 px-3 py-1.5 rounded-xl self-start sm:self-auto">
<i class="fa-solid fa-check mr-1"></i>Patron İndirildi (${currentTierObj.bossName})
</span>
</div>
`;
} else if (regProg.readyForBoss) {
const canChallenge = gameState.stamina >= 2;
conqPanel.innerHTML = `
<div class="glass-panel rounded-2xl p-4 border-2 border-crimson-500 bg-gradient-to-r from-crimson-950/50 via-noir-900 to-noir-950 flex flex-col md:flex-row md:items-center justify-between gap-4">
<div class="flex items-start gap-3">
<div class="w-12 h-12 rounded-xl bg-crimson-600/25 border border-crimson-500 flex items-center justify-center text-crimson-400 text-2xl flex-shrink-0 animate-pulse-fast">
<i class="fa-solid fa-skull"></i>
</div>
<div>
<span class="text-[10px] font-black uppercase tracking-wider bg-crimson-600 text-white px-2 py-0.5 rounded">Bölge Patronu Ortaya Çıktı!</span>
<h3 class="font-mafia text-lg font-black text-white mt-1">${currentTierObj.bossName}</h3>
<p class="text-xs text-zinc-300 mt-0.5">
Patron Gücü: <strong class="text-crimson-400">${currentTierObj.bossPower.toLocaleString()}</strong> (Senin Gücün: <strong class="text-emerald-400">${opPower.toLocaleString()}</strong>) •
Kalıcı Ödül: <strong class="text-gold-400">${currentTierObj.bonusText}</strong>
</p>
</div>
</div>
<button onclick="fightRegionBoss(${currentTierObj.id})" ${!canChallenge ? "disabled" : ""} class="px-5 py-3 rounded-xl bg-gradient-to-r from-crimson-700 to-red-600 hover:from-crimson-600 hover:to-red-500 disabled:opacity-40 text-white font-extrabold text-xs sm:text-sm shadow-lg transition-all flex items-center justify-center gap-2 whitespace-nowrap">
<i class="fa-solid fa-fire"></i> Bölge Patronuna Saldır (2 Day.)
</button>
</div>
`;
} else {
conqPanel.innerHTML = `
<div class="glass-panel rounded-2xl p-3.5 border border-noir-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
<div class="flex items-center gap-2.5">
<i class="fa-solid fa-flag text-zinc-500 text-base"></i>
<span class="text-zinc-300">
<strong>${currentTierObj.name} Hakimiyeti:</strong> Bölge patronu <strong>${currentTierObj.bossName}</strong> ile yüzleşmek için 8 görevin tamamını <strong>Gümüş Kademe</strong> yap (<strong class="text-gold-400">${regProg.completed}/${regProg.total}</strong>).
</span>
</div>
<span class="text-[11px] text-amber-400 font-semibold whitespace-nowrap">
Bonus: ${currentTierObj.bonusText}
</span>
</div>
`;
}
const container = document.getElementById("jobs-container");
const tierJobs = JOBS_DATA.filter(j => j.tier === activeJobTier);
container.innerHTML = tierJobs.map(job => {
const mObj = getJobMasteryObj(job.id);
const mTierIdx = Math.min(3, mObj.tier);
const mMeta = MASTERY_LEVELS[mTierIdx];
const reqEnergy = Math.max(1, Math.round(job.energy * (mObj.tier === 0 ? 1 : mObj.tier === 1 ? 1.25 : 1.5)));
const canDo = gameState.energy >= reqEnergy;
const chanceInfo = calculateJobSuccessChance(job, mObj.tier);
let chanceColor = "text-emerald-400 border-emerald-700/60 bg-emerald-950/60";
if (chanceInfo.pct < 45) chanceColor = "text-crimson-400 border-crimson-700/60 bg-crimson-950/60";
else if (chanceInfo.pct < 75) chanceColor = "text-amber-400 border-amber-700/60 bg-amber-950/60";
const pb = getPassiveBonuses();
const scaledMin = Math.floor(job.cashMin * mMeta.mult * pb.heistCashMult);
const scaledMax = Math.floor(job.cashMax * mMeta.mult * pb.heistCashMult);
const scaledXp = Math.floor(job.xp * mMeta.mult * pb.heistXpMult);
const progressPct = mObj.tier >= 3 ? 100 : Math.min(100, Math.round((mObj.count / job.masterySteps) * 100));
let lootBadge = "";
if (job.dropItem) {
const dropObj = ITEMS_DATA.find(i => i.id === job.dropItem);
const totalDropPct = Math.round((job.dropChance + pb.dropChanceAdd) * 100);
if (dropObj) {
lootBadge = `<span class="text-[11px] bg-purple-950/80 text-purple-300 border border-purple-700/50 px-2 py-0.5 rounded font-semibold"><i class="fa-solid fa-gift mr-1"></i>Ganimet: ${dropObj.name} (%${totalDropPct})</span>`;
}
}
return `
<div class="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-3.5 hover:border-noir-600 transition-all">
<div>
<div class="flex flex-wrap items-start justify-between gap-2 mb-1.5">
<div>
<div class="flex flex-wrap items-center gap-2">
<span class="text-[10px] font-extrabold uppercase tracking-wider ${mMeta.color}">${mMeta.name}</span>
<span class="text-[10px] font-bold px-2 py-0.5 rounded border ${chanceColor}" title="Base Şans: %${chanceInfo.basePct} | Ustalık: +%${chanceInfo.masteryBonusPct} | Aranma Cezası: -%${chanceInfo.wantedPenalty}">
<i class="fa-solid fa-dice mr-1"></i>Şans: %${chanceInfo.pct}
</span>
<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-950/70 text-purple-300 border border-purple-700/50">
${chanceInfo.masteryXp} UP (+%${chanceInfo.masteryBonusPct})
</span>
</div>
<h3 class="font-bold text-base text-white mt-0.5">${job.name}</h3>
</div>
<span class="bg-amber-500/15 border border-amber-500/40 text-amber-400 text-xs font-extrabold px-2.5 py-1 rounded-lg whitespace-nowrap">
-${reqEnergy} Enerji
</span>
</div>
<p class="text-xs text-zinc-400 leading-relaxed mb-2.5">${job.desc}</p>
<div class="flex items-center justify-between text-[10px] text-zinc-400 mb-1">
<span>Önerilen Operasyon Gücü: <strong class="text-zinc-200">${chanceInfo.effectiveReq.toLocaleString()}</strong></span>
<span>Senin Gücün: <strong class="${chanceInfo.opPower >= chanceInfo.effectiveReq ? 'text-emerald-400' : 'text-amber-400'}">${chanceInfo.opPower.toLocaleString()}</strong></span>
</div>
<div class="mb-2.5">
<div class="flex justify-between text-[10px] text-zinc-400 mb-1">
<span>Kademe İlerlemesi</span>
<span class="font-mono">${mObj.tier >= 3 ? "MAKSİMUM" : `${mObj.count} / ${job.masterySteps}`}</span>
</div>
<div class="w-full bg-noir-950 h-1.5 rounded-full overflow-hidden">
<div class="${mMeta.bar} h-full transition-all duration-300" style="width: ${progressPct}%"></div>
</div>
</div>
<div class="flex flex-wrap items-center gap-2 text-xs">
<span class="bg-emerald-950/80 text-emerald-400 border border-emerald-800/60 px-2.5 py-1 rounded-md font-bold">
<i class="fa-solid fa-dollar-sign"></i> ${scaledMin.toLocaleString()} - ${scaledMax.toLocaleString()}
</span>
<span class="bg-sky-950/80 text-sky-400 border border-sky-800/60 px-2.5 py-1 rounded-md font-bold">
+${scaledXp} XP
</span>
${lootBadge}
</div>
</div>
<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
<button onclick="doJob('${job.id}')" ${!canDo ? 'disabled' : ''} class="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-crimson-700 to-crimson-600 hover:from-crimson-600 hover:to-crimson-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs shadow transition-all flex items-center justify-center gap-1.5">
<i class="fa-solid fa-play"></i> İşi Yap (%${chanceInfo.pct} Şans)
</button>
<button onclick="doJobBulk('${job.id}')" ${!canDo ? 'disabled' : ''} class="w-full py-2.5 px-3 rounded-xl ${mObj.tier >= 3 ? 'bg-gradient-to-r from-purple-700 to-fuchsia-600 hover:from-purple-600 hover:to-fuchsia-500 text-white' : 'bg-gradient-to-r from-amber-600 to-gold-500 hover:from-amber-500 hover:to-gold-400 text-noir-950'} disabled:opacity-40 disabled:cursor-not-allowed font-extrabold text-xs shadow transition-all flex items-center justify-center gap-1.5" title="${mObj.tier >= 3 ? 'Mevcut enerjin bitene kadar bu işi otomatik tekrarlar' : 'Mevcut ustalık kademesi tamamlanana veya enerjin bitene kadar otomatik tekrarlar'}">
<i class="fa-solid ${mObj.tier >= 3 ? 'fa-bolt' : 'fa-forward-fast'}"></i> ${mObj.tier >= 3 ? 'Enerjin Bitene Kadar Yap' : 'Kademe Tamamlanana Kadar Yap'}
</button>
</div>
</div>
`;
}).join("");
}
function attackRivalFamily(famId) {
if (guardNotWorking()) return;
const fam = RIVAL_FAMILIES_DATA.find(f => f.id === famId);
if (!fam) return;
if (gameState.mafiaSize < fam.reqMafia) {
showBanner("Çete Büyüklüğü Yetersiz!", `<strong>${fam.name}</strong> bölgesine girmek için en az <strong>${fam.reqMafia} çete üyesi</strong> gerekiyor (Senin çeten: ${gameState.mafiaSize}).`, "danger");
return;
}
if (gameState.stamina < fam.staminaCost) {
showBanner("Yetersiz Dayanıklılık!", `Bu aileye saldırmak için <strong>${fam.staminaCost} Dayanıklılık</strong> gerekiyor.`, "danger");
return;
}
if (gameState.health < 25) {
showBanner("Ağır Yaralısın!", "Savaşabilmek için en az <strong>25 HP</strong> canın olmalı. Hastaneye uğra!", "danger");
return;
}
gameState.stamina -= fam.staminaCost;
const pb = getPassiveBonuses();
const cb = getCouncilBonuses();
const myStats = calculateTotalStats();
const myRoll = myStats.totalAttack * (0.90 + Math.random() * 0.22);
const famRoll = fam.defense * (0.90 + Math.random() * 0.20);
if (myRoll >= famRoll) {
if (!gameState.rivalFamilies) gameState.rivalFamilies = {};
const prev = getFamilyState(fam);
const newWins = prev.wins + 1;
gameState.rivalFamilies[fam.id] = { wins: newWins };
const curr = getFamilyState(fam);
// Savaş ganimeti: ailenin dakikalık gelirinin %35-%55'i kadar anlık yağma
const lootCash = Math.max(8, Math.floor(fam.avgIncome * (0.35 + Math.random() * 0.20) * pb.warLootMult));
const rawHpLost = Math.max(4, Math.floor(7 + (fam.defense / Math.max(1, myStats.totalAttack)) * 11));
const hpLost = Math.max(1, Math.floor(rawHpLost * (1 - cb.damageReduction)));
gameState.cash += lootCash;
recordCashEarned(lootCash);
gameState.health = Math.max(1, gameState.health - hpLost);
gameState.wins += 1;
SoundFX.playGun();
trackContractProgress("wins", 1);
trackContractProgress("cash", lootCash);
gainXp(fam.winXp);
addWantedHeat(6 + fam.rank);
if (!prev.subjugated && curr.subjugated) {
addLog(`AİLE HARACA BAĞLANDI! ${fam.name} diz çöktü! Başlangıç haraç payı: %${curr.sharePct} (+${formatMoney(curr.minuteTribute)}/dk).`, "gold");
showBanner(
`👑 ${fam.name.toUpperCase()} HARACA BAĞLANDI!`,
`<strong>${fam.leader}</strong> teslim oldu! Artık ailenin <strong>${formatMoney(fam.avgIncome)}/dk</strong> gelirinden <strong>%${curr.sharePct}</strong> (<strong class="text-emerald-400">+${formatMoney(curr.minuteTribute)}/dk</strong>) pasif haraç alıyorsun! Saldırmaya devam ederek payını <strong>%${fam.maxSharePct}</strong> seviyesine kadar çıkarabilirsin.`,
"success"
);
} else if (prev.subjugated && curr.sharePct > prev.sharePct) {
addLog(`${fam.name} baskını kazanıldı! Haraç payı %${prev.sharePct} → %${curr.sharePct} (+${formatMoney(curr.minuteTribute)}/dk) yükseldi.`, "gold");
showBanner(
`Haraç Payı Yükseldi: ${fam.name}`,
`Aileye gözdağı verildi! Haraç payın <strong>%${prev.sharePct} → %${curr.sharePct}</strong> oldu (<strong class="text-emerald-400">+${formatMoney(curr.minuteTribute)}/dk</strong>). Anlık Yağma: <strong class="text-emerald-400">+${formatMoney(lootCash)}</strong> | -${hpLost} HP`,
"success"
);
} else if (prev.subjugated) {
addLog(`${fam.name} bölgesi yağmalandı (+${formatMoney(lootCash)}, Maksimum %${curr.sharePct} haraç payı aktif).`, "success");
showBanner(
`Zafer! ${fam.name} Yağmalandı`,
`Maksimum <strong>%${curr.sharePct}</strong> haraç payına ulaşıldı! Anlık Yağma: <strong class="text-emerald-400">+${formatMoney(lootCash)}</strong> | <strong class="text-sky-400">+${fam.winXp} XP</strong> | -${hpLost} HP`,
"success"
);
} else {
const rem = fam.winsToSubjugate - newWins;
addLog(`${fam.name} çatışması kazanıldı (${newWins}/${fam.winsToSubjugate} Zafer, +${formatMoney(lootCash)}).`, "success");
showBanner(
`Zafer! ${fam.name} (${newWins}/${fam.winsToSubjugate})`,
`Haraca bağlamak için <strong>${rem} zafer</strong> daha kaldı! Yağma: <strong class="text-emerald-400">+${formatMoney(lootCash)}</strong> | <strong class="text-sky-400">+${fam.winXp} XP</strong> | -${hpLost} HP`,
"success"
);
}
} else {
const rawHpLost = Math.max(12, Math.floor(15 + fam.rank * 2 + Math.random() * 10));
const hpLost = Math.max(4, Math.floor(rawHpLost * (1 - cb.damageReduction)));
const maxPenalty = Math.max(120, Math.floor(fam.avgIncome * 2));
const cashLost = Math.min(maxPenalty, Math.floor(gameState.cash * 0.06));
gameState.health = Math.max(1, gameState.health - hpLost);
gameState.cash = Math.max(0, gameState.cash - cashLost);
SoundFX.playFail();
addLog(`${fam.name} saldırısı püskürtüldü! -${hpLost} HP${cashLost > 0 ? ` ve -${formatMoney(cashLost)}` : ""}.`, "danger");
showBanner(
`Yenilgi! ${fam.name} Savunmayı Tuttu`,
`Düşman ailesinin savunması (<strong>${fam.defense.toLocaleString()}</strong>) çok güçlüydü! Kaybedilen Can: <strong class="text-crimson-400">-${hpLost} HP</strong>${cashLost > 0 ? ` | Kayıp Nakit: <strong class="text-amber-400">-${formatMoney(cashLost)}</strong>` : ""}`,
"danger"
);
}
saveGame();
updateUI();
}
function renderRivalFamilies() {
const container = document.getElementById("families-container");
if (!container) return;
const myStats = calculateTotalStats();
const totalTribute = calculateFamiliesMinuteTribute();
let subjugatedCount = 0;
for (const f of RIVAL_FAMILIES_DATA) {
if (getFamilyState(f).subjugated) subjugatedCount++;
}
const tributeBadge = document.getElementById("families-tribute-badge");
if (tributeBadge) tributeBadge.textContent = `Aile Haracı: +${formatMoney(totalTribute)} / dk`;
const powerSummary = document.getElementById("families-power-summary");
if (powerSummary) powerSummary.textContent = `${gameState.mafiaSize} Üye • ${myStats.totalAttack.toLocaleString()} Sld`;
const subCountEl = document.getElementById("families-subjugated-count");
if (subCountEl) subCountEl.textContent = `${subjugatedCount} / ${RIVAL_FAMILIES_DATA.length} Aile`;
container.innerHTML = RIVAL_FAMILIES_DATA.map(fam => {
const st = getFamilyState(fam);
const hasMafia = gameState.mafiaSize >= fam.reqMafia;
const canAttack = hasMafia && gameState.stamina >= fam.staminaCost && gameState.health >= 25;
// Tahmini zafer şansı göstergesi
const ratio = myStats.totalAttack / Math.max(1, fam.defense);
const estChance = Math.max(5, Math.min(99, Math.round(50 + (ratio - 1) * 140)));
const chanceClass = estChance >= 70 ? "text-emerald-400" : estChance >= 40 ? "text-amber-400" : "text-crimson-400";
const progressPct = st.subjugated
? Math.round(((st.sharePct - fam.baseSharePct) / Math.max(1, fam.maxSharePct - fam.baseSharePct)) * 100)
: Math.min(100, Math.round((st.wins / fam.winsToSubjugate) * 100));
const cardBorder = st.subjugated
? "border-gold-500/55 bg-gradient-to-r from-amber-950/20 via-noir-900/90 to-noir-950/90"
: !hasMafia
? "border-noir-800/80 opacity-80"
: "border-noir-700/80 hover:border-crimson-700/60";
let btnText = `Saldır (${fam.staminaCost} Day.)`;
if (!hasMafia) {
btnText = `Çete Yetersiz (${gameState.mafiaSize}/${fam.reqMafia})`;
} else if (st.subjugated) {
btnText = st.sharePct >= fam.maxSharePct
? `Yağmala • Maks. Pay (%${st.sharePct})`
: `Payı Artır (+%${fam.stepSharePct} • ${fam.staminaCost} Day.)`;
} else {
btnText = `Saldır (${st.wins}/${fam.winsToSubjugate} Zafer • ${fam.staminaCost} Day.)`;
}
return `
<div class="glass-panel rounded-2xl p-4 sm:p-5 border ${cardBorder} transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4">
<!-- Sol: Sıra, Aile Kimliği & Bölge -->
<div class="flex items-start gap-3.5 lg:w-[34%]">
<div class="w-12 h-12 rounded-xl bg-noir-950 border ${st.subjugated ? 'border-gold-400 text-gold-400' : 'border-noir-700 ' + fam.accent} flex flex-col items-center justify-center flex-shrink-0 shadow-inner">
<span class="text-[9px] font-black uppercase text-zinc-500 leading-none mb-0.5">#${fam.rank}</span>
<i class="fa-solid ${fam.icon} text-lg"></i>
</div>
<div class="min-w-0">
<div class="flex flex-wrap items-center gap-1.5">
<h3 class="font-mafia text-base sm:text-lg font-bold text-white leading-tight">${fam.name}</h3>
${st.subjugated
? `<span class="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-gold-500 text-noir-950"><i class="fa-solid fa-crown mr-1"></i>Haraca Bağlı</span>`
: `<span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-crimson-950/90 text-crimson-300 border border-crimson-800/60">Zorluk ${fam.rank}/8</span>`
}
</div>
<div class="text-[11px] text-zinc-400 mt-0.5">
Lider: <strong class="text-zinc-200">${fam.leader}</strong> • <span class="text-zinc-500">${fam.turf}</span>
</div>
<p class="text-xs text-zinc-400 mt-1 line-clamp-2">${fam.desc}</p>
</div>
</div>
<!-- Orta: Gereksinimler, Aile Geliri & Haraç Payı Barı -->
<div class="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-noir-950/85 p-3 rounded-xl border border-noir-800/90 text-xs">
<div>
<span class="text-[10px] text-zinc-500 block">Çete Gereksinimi</span>
<span class="font-extrabold ${hasMafia ? 'text-emerald-400' : 'text-crimson-400'}">
<i class="fa-solid fa-users mr-1"></i>${fam.reqMafia} Üye ${hasMafia ? '✓' : `(${gameState.mafiaSize})`}
</span>
</div>
<div>
<span class="text-[10px] text-zinc-500 block">Aile Savunması</span>
<span class="font-extrabold text-sky-400">
${fam.defense.toLocaleString()} <span class="text-[10px] ${chanceClass}">(%${estChance})</span>
</span>
</div>
<div>
<span class="text-[10px] text-zinc-500 block">Aile Ort. Geliri</span>
<span class="font-extrabold text-zinc-200">${formatMoney(fam.avgIncome)} / dk</span>
</div>
<div>
<span class="text-[10px] text-zinc-500 block">Senin Haraç Payın</span>
${st.subjugated
? `<span class="font-extrabold text-emerald-400">%${st.sharePct} (+${formatMoney(st.minuteTribute)}/dk)</span>`
: `<span class="font-bold text-amber-400">%${fam.baseSharePct} (Hedef: ${fam.winsToSubjugate} Zafer)</span>`
}
</div>
<!-- İlerleme Çubuğu -->
<div class="col-span-2 sm:col-span-4 pt-1 border-t border-noir-800/80">
<div class="flex justify-between items-center text-[10px] mb-1">
<span class="text-zinc-400">
${st.subjugated
? `Haraç Payı Hakimiyeti (Başlangıç %${fam.baseSharePct} → Maks. %${fam.maxSharePct})`
: `Haraca Bağlama İlerlemesi (${st.wins} / ${fam.winsToSubjugate} Zafer)`
}
</span>
<span class="font-mono font-bold ${st.subjugated ? 'text-gold-400' : 'text-crimson-400'}">
${st.subjugated ? `%${st.sharePct} / %${fam.maxSharePct}` : `${progressPct}%`}
</span>
</div>
<div class="w-full bg-noir-900 h-1.5 rounded-full overflow-hidden">
<div class="${st.subjugated ? 'bg-gradient-to-r from-amber-500 to-gold-400' : 'bg-gradient-to-r from-crimson-700 to-crimson-500'} h-full transition-all duration-300" style="width: ${progressPct}%"></div>
</div>
</div>
</div>
<!-- Sağ: Saldırı / Pay Artırma Butonu -->
<div class="lg:w-[210px] flex-shrink-0 flex flex-col gap-1.5">
<button onclick="attackRivalFamily('${fam.id}')" ${!canAttack ? 'disabled' : ''} class="w-full py-3 px-3.5 rounded-xl ${st.subjugated ? 'bg-gradient-to-r from-gold-600 to-amber-500 hover:from-gold-500 hover:to-amber-400 text-noir-950' : 'bg-gradient-to-r from-crimson-700 to-red-600 hover:from-crimson-600 hover:to-red-500 text-white'} disabled:opacity-40 disabled:cursor-not-allowed font-extrabold text-xs shadow-lg transition-all flex items-center justify-center gap-1.5 text-center">
<i class="fa-solid ${!hasMafia ? 'fa-lock' : st.subjugated ? 'fa-sack-dollar' : 'fa-gun'}"></i>
<span>${btnText}</span>
</button>
<div class="text-[10px] text-center text-zinc-400">
Zafer Ödülü: <span class="text-emerald-400 font-bold">~${formatMoney(Math.floor(fam.avgIncome * 0.45))}</span> • <span class="text-sky-400 font-bold">+${fam.winXp} XP</span>
</div>
</div>
</div>
`;
}).join("");
}
function renderRivals() {
renderRivalFamilies();
const container = document.getElementById("rivals-container");
const lux = getLuxuryStats();
container.innerHTML = currentRivals.map(r => {
const reqRespect = r.level * 12;
const canIntimidate = lux.totalRespect >= reqRespect;
return `
<div class="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-crimson-800/60 transition-all">
<div>
<div class="flex items-center justify-between mb-2">
<span class="text-xs font-extrabold uppercase tracking-wider text-crimson-400 bg-crimson-950/80 px-2.5 py-0.5 rounded border border-crimson-800/50">
Seviye ${r.level}
</span>
<span class="text-xs text-zinc-400"><i class="fa-solid fa-users text-zinc-500 mr-1"></i>${r.mafia} Üye</span>
</div>
<h3 class="font-mafia text-lg font-bold text-white mb-3">${r.name}</h3>
<div class="space-y-1.5 text-xs bg-noir-950/80 p-3 rounded-xl border border-noir-800">
<div class="flex justify-between">
<span class="text-zinc-400">Tahmini Savunma:</span>
<span class="font-bold text-sky-400">${r.defense.toLocaleString()}</span>
</div>
<div class="flex justify-between">
<span class="text-zinc-400">Kasadaki Nakit:</span>
<span class="font-bold text-emerald-400">${formatMoney(r.cash)}</span>
</div>
<div class="flex justify-between">
<span class="text-zinc-400">Gözdağı İtibar Eşiği:</span>
<span class="font-bold ${canIntimidate ? "text-purple-300" : "text-zinc-500"}">${reqRespect} İtibar</span>
</div>
</div>
</div>
<div class="space-y-2">
<button onclick="fightRival(${r.id})" ${gameState.stamina < 1 || gameState.health < 25 ? 'disabled' : ''} class="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-crimson-700 to-red-600 hover:from-crimson-600 hover:to-red-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold text-xs sm:text-sm shadow-lg transition-all flex items-center justify-center gap-2">
<i class="fa-solid fa-gun"></i> Saldır (1 Dayanıklılık)
</button>
${canIntimidate ? `
<button onclick="intimidateRival(${r.id})" ${gameState.stamina < 1 ? 'disabled' : ''} class="w-full py-2 px-3 rounded-xl bg-purple-900/70 hover:bg-purple-800 border border-purple-500/50 disabled:opacity-40 text-purple-200 font-bold text-xs transition-all flex items-center justify-center gap-1.5">
<i class="fa-solid fa-crown text-gold-400"></i> Gözdağı Ver & Savaşmadan Haraç Al (1 Day.)
</button>
` : ""}
</div>
</div>
`;
}).join("");
}
function filterShop(cat) {
activeShopFilter = cat;
document.querySelectorAll(".shop-filter-btn").forEach(btn => {
if (btn.dataset.cat === cat) {
btn.className = "shop-filter-btn px-3 py-1.5 rounded-lg text-xs font-bold bg-crimson-700 text-white shadow";
} else {
btn.className = "shop-filter-btn px-3 py-1.5 rounded-lg text-xs font-bold text-zinc-400 hover:text-white";
}
});
updateUI();
}
function renderShop(stats) {
document.getElementById("shop-mafia-count").textContent = gameState.mafiaSize;
const rb = getRegionBonuses();
const discBadge = document.getElementById("shop-liman-discount-badge");
if (discBadge) {
if (rb.shopDiscount > 0) discBadge.classList.remove("hidden");
else discBadge.classList.add("hidden");
}
let equippedWeapons = 0, equippedArmors = 0, equippedVehicles = 0;
ITEMS_DATA.forEach(i => {
const used = stats.equippedDetails[i.id] || 0;
if (i.type === "weapon") equippedWeapons += used;
else if (i.type === "armor") equippedArmors += used;
else if (i.type === "vehicle") equippedVehicles += used;
});
const crewSlotsTotal = Math.max(0, gameState.mafiaSize - 1);
const renderCrewChips = (list, emptyLabel) => {
if (crewSlotsTotal === 0) return `<span class="text-zinc-500 italic">Henüz çete üyen yok</span>`;
if (!list || list.length === 0) return `<span class="text-zinc-500">${emptyLabel}</span>`;
return list.map(e => `<span class="inline-block bg-noir-900 border border-noir-700 px-2 py-0.5 rounded text-zinc-200 font-semibold mr-1 mb-1">${e.count}x ${e.item.name}</span>`).join("");
};
const summaryEl = document.getElementById("shop-loadout-summary");
summaryEl.className = "relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-3 pt-3 border-t border-noir-800/80";
summaryEl.innerHTML = `
<!-- Don (Senin Kişisel Ekipmanın) -->
<div class="bg-noir-950/95 border border-gold-500/45 rounded-xl p-3.5 space-y-2">
<div class="flex items-center justify-between border-b border-noir-800 pb-1.5">
<span class="text-xs font-extrabold text-gold-400 flex items-center gap-1.5">
<i class="fa-solid fa-crown"></i> Don ${gameState.name} (Senin Kuşandıkların)
</span>
<span class="text-[10px] font-bold text-zinc-400">En Güçlü 1. Slot</span>
</div>
<div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
<div class="bg-noir-900/90 p-2 rounded-lg border border-noir-800">
<span class="text-zinc-500 block text-[10px]"><i class="fa-solid fa-gun text-crimson-400 mr-1"></i>Silahın</span>
<strong class="${stats.donLoadout.weapon ? 'text-white' : 'text-zinc-500'}">${stats.donLoadout.weapon ? stats.donLoadout.weapon.name : 'Silah Yok'}</strong>
${stats.donLoadout.weapon ? `<span class="block text-[10px] text-crimson-400">+${stats.donLoadout.weapon.attack} Sld / +${stats.donLoadout.weapon.defense} Svn</span>` : ''}
</div>
<div class="bg-noir-900/90 p-2 rounded-lg border border-noir-800">
<span class="text-zinc-500 block text-[10px]"><i class="fa-solid fa-shield-halved text-sky-400 mr-1"></i>Zırhın</span>
<strong class="${stats.donLoadout.armor ? 'text-white' : 'text-zinc-500'}">${stats.donLoadout.armor ? stats.donLoadout.armor.name : 'Zırh Yok'}</strong>
${stats.donLoadout.armor ? `<span class="block text-[10px] text-sky-400">+${stats.donLoadout.armor.attack} Sld / +${stats.donLoadout.armor.defense} Svn</span>` : ''}
</div>
<div class="bg-noir-900/90 p-2 rounded-lg border border-noir-800">
<span class="text-zinc-500 block text-[10px]"><i class="fa-solid fa-car-side text-amber-400 mr-1"></i>Aracın</span>
<strong class="${stats.donLoadout.vehicle ? 'text-white' : 'text-zinc-500'}">${stats.donLoadout.vehicle ? stats.donLoadout.vehicle.name : 'Araç Yok'}</strong>
${stats.donLoadout.vehicle ? `<span class="block text-[10px] text-amber-400">+${stats.donLoadout.vehicle.attack} Sld / +${stats.donLoadout.vehicle.defense} Svn</span>` : ''}
</div>
</div>
</div>
<!-- Çete Üyelerinin Kullandığı Ekipmanlar -->
<div class="bg-noir-950/95 border border-purple-500/35 rounded-xl p-3.5 space-y-2">
<div class="flex items-center justify-between border-b border-noir-800 pb-1.5">
<span class="text-xs font-extrabold text-purple-300 flex items-center gap-1.5">
<i class="fa-solid fa-users"></i> Çete Üyelerinin Ekipmanları (${crewSlotsTotal} Tetikçi)
</span>
<span class="text-[11px] font-extrabold text-gold-400">${stats.totalAttack} Sld / ${stats.totalDefense} Svn</span>
</div>
<div class="space-y-1.5 text-[11px]">
<div class="flex flex-wrap items-center gap-1">
<span class="text-zinc-400 font-bold w-14"><i class="fa-solid fa-gun text-crimson-400 mr-1"></i>Silah:</span>
<div class="flex-1">${renderCrewChips(stats.crewLoadout.weapon, "Silah atanmadı")}</div>
</div>
<div class="flex flex-wrap items-center gap-1">
<span class="text-zinc-400 font-bold w-14"><i class="fa-solid fa-shield-halved text-sky-400 mr-1"></i>Zırh:</span>
<div class="flex-1">${renderCrewChips(stats.crewLoadout.armor, "Zırh atanmadı")}</div>
</div>
<div class="flex flex-wrap items-center gap-1">
<span class="text-zinc-400 font-bold w-14"><i class="fa-solid fa-car-side text-amber-400 mr-1"></i>Araç:</span>
<div class="flex-1">${renderCrewChips(stats.crewLoadout.vehicle, "Araç atanmadı")}</div>
</div>
</div>
</div>
`;
const categoriesMeta = [
{ key: "weapon", title: "Ateşli & Yakın Mesafe Silahları", subtitle: "Çetenin saldırı gücünü yükselten ölümcül mühimmatlar", icon: "fa-gun", accent: "text-crimson-500" },
{ key: "armor", title: "Kişisel Zırh & Korumalar", subtitle: "Çatışmalarda hasarı azaltan ve savunma gücü katan ekipmanlar", icon: "fa-shield-halved", accent: "text-sky-400" },
{ key: "vehicle", title: "Operasyon & Kaçış Araçları", subtitle: "Hem saldırı hem savunma bonusu veren zırhlı mafya filosu", icon: "fa-car-side", accent: "text-amber-400" }
];
const activeCategories = activeShopFilter === "all"
? categoriesMeta
: categoriesMeta.filter(c => c.key === activeShopFilter);
const container = document.getElementById("shop-container");
container.innerHTML = activeCategories.map(cat => {
const catItems = ITEMS_DATA.filter(i => i.type === cat.key);
const cardsHtml = catItems.map(item => {
const owned = gameState.inventory[item.id] || 0;
const equipped = stats.equippedDetails[item.id] || 0;
const unitPrice = getItemBuyPrice(item);
const canBuy1 = gameState.cash >= unitPrice;
const canBuy5 = gameState.cash >= unitPrice * 5;
const isEquippedActive = equipped > 0;
return `
<div class="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all ${isEquippedActive ? 'border-gold-500/50 bg-noir-850/95' : 'hover:border-noir-600'}">
<div class="space-y-3">
<div class="flex items-start justify-between gap-2">
<div class="flex items-center gap-3">
<div class="w-12 h-12 rounded-xl bg-noir-950 border ${isEquippedActive ? 'border-gold-500/60 text-gold-400' : 'border-noir-700 ' + cat.accent} flex items-center justify-center text-xl shadow-inner flex-shrink-0">
<i class="fa-solid ${item.icon}"></i>
</div>
<div>
<span class="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400 block">${item.tier}</span>
<h4 class="font-bold text-base text-white leading-tight">${item.name}</h4>
</div>
</div>
<div class="text-right flex-shrink-0">
<span class="block text-[10px] text-zinc-400">Envanter</span>
<span class="text-xs font-extrabold px-2 py-0.5 rounded bg-noir-950 border border-noir-700 text-white">${owned} Adet</span>
</div>
</div>
<p class="text-xs text-zinc-400 leading-relaxed min-h-[34px]">${item.desc}</p>
<div class="grid grid-cols-2 gap-2 bg-noir-950/90 p-2.5 rounded-xl border border-noir-800/90 text-xs">
<div class="flex items-center gap-1.5">
<i class="fa-solid fa-gun text-crimson-500 text-[11px]"></i>
<span class="text-zinc-400">Saldırı:</span>
<span class="font-extrabold text-crimson-400">+${item.attack}</span>
</div>
<div class="flex items-center gap-1.5">
<i class="fa-solid fa-shield-halved text-sky-400 text-[11px]"></i>
<span class="text-zinc-400">Savunma:</span>
<span class="font-extrabold text-sky-400">+${item.defense}</span>
</div>
</div>
<div class="flex items-center justify-between text-[11px] px-1">
<span class="text-zinc-400">Kuşananlar:</span>
${(() => {
const donHas = (stats.donEquippedDetails && stats.donEquippedDetails[item.id]) || 0;
const crewHas = (stats.crewEquippedDetails && stats.crewEquippedDetails[item.id]) || 0;
if (isEquippedActive) {
const who = donHas && crewHas
? `Don (Sen) + ${crewHas} Üye`
: donHas
? `Don (Sen)`
: `${crewHas} Çete Üyesi`;
return `<span class="text-gold-400 font-bold"><i class="fa-solid fa-circle-check mr-1"></i>${who} (+${equipped * item.attack} Sld / +${equipped * item.defense} Svn)</span>`;
}
return owned > 0
? `<span class="text-zinc-400">Yedekte Bekliyor (Daha güçlüsü takılı)</span>`
: `<span class="text-zinc-500">Henüz Satın Alınmadı</span>`;
})()}
</div>
</div>
<div class="pt-3 border-t border-noir-800/80 space-y-2">
<div class="flex items-center justify-between text-xs px-1">
<span class="text-zinc-400">Birim Fiyatı:</span>
<span class="font-extrabold text-emerald-400 text-sm">${formatMoney(unitPrice)}</span>
</div>
<div class="grid grid-cols-5 gap-2">
<button onclick="buyItem('${item.id}', 1)" ${!canBuy1 ? 'disabled' : ''} class="col-span-3 py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-xs shadow transition-all flex items-center justify-center gap-1.5">
<i class="fa-solid fa-cart-plus"></i> 1 Adet Al
</button>
<button onclick="buyItem('${item.id}', 5)" ${!canBuy5 ? 'disabled' : ''} class="col-span-2 py-2.5 px-2 rounded-xl bg-noir-800 hover:bg-noir-700 border border-noir-600 disabled:opacity-40 disabled:cursor-not-allowed text-gold-400 font-bold text-xs transition-all flex items-center justify-center gap-1" title="5 Adet Birden Al (${formatMoney(unitPrice * 5)})">
+5 Al
</button>
</div>
${(() => {
const nextTierItem = getNextTierItem(item.id);
const sellVal = getItemSellPrice(item);
const unusedCount = Math.max(0, owned - equipped);
let extraBtns = "";
if (owned > 0) {
extraBtns += `
<div class="grid ${unusedCount > 0 ? 'grid-cols-2' : 'grid-cols-1'} gap-1.5 pt-1">
<button onclick="sellItem('${item.id}', 1)" class="py-1.5 px-2 rounded-lg bg-noir-950 hover:bg-crimson-950/70 border border-crimson-800/50 text-crimson-300 font-bold text-[11px] transition-all flex items-center justify-center gap-1">
<i class="fa-solid fa-hand-holding-dollar"></i> 1 Sat (+${formatMoney(sellVal)})
</button>
${unusedCount > 0 ? `
<button onclick="sellUnusedItem('${item.id}')" class="py-1.5 px-2 rounded-lg bg-noir-950 hover:bg-amber-950/70 border border-amber-700/50 text-amber-300 font-bold text-[11px] transition-all flex items-center justify-center gap-1" title="Kuşanılmayan ${unusedCount} yedeği sat">
<i class="fa-solid fa-broom"></i> ${unusedCount} Yedeği Sat
</button>
` : ""}
</div>
`;
}
if (nextTierItem && owned > 0) {
const craftFee = getItemCraftFee(nextTierItem);
const canCraft = owned >= 5 && gameState.cash >= craftFee;
extraBtns += `
<button onclick="craftNextTierItem('${item.id}')" ${!canCraft ? 'disabled' : ''} class="w-full py-1.5 px-2.5 rounded-lg bg-purple-950/70 hover:bg-purple-900/80 border border-purple-600/50 disabled:opacity-40 disabled:cursor-not-allowed text-purple-200 font-bold text-[11px] transition-all flex items-center justify-center gap-1.5" title="5 adet ${item.name} + ${formatMoney(craftFee)} atölye ücretiyle 1 adet ${nextTierItem.name} üret">
<i class="fa-solid fa-hammer text-gold-400"></i> 5x + ${formatMoney(craftFee)} → 1x ${nextTierItem.name} (${Math.min(owned, 5)}/5)
</button>
`;
}
return extraBtns;
})()}
</div>
</div>
`;
}).join("");
return `
<div class="space-y-3">
<div class="flex items-center justify-between border-b border-noir-800 pb-2">
<div class="flex items-center gap-2.5">
<i class="fa-solid ${cat.icon} ${cat.accent} text-lg"></i>
<div>
<h3 class="font-mafia text-base sm:text-lg font-bold text-white leading-none">${cat.title}</h3>
<p class="text-[11px] text-zinc-400 mt-1">${cat.subtitle}</p>
</div>
</div>
<span class="text-xs text-zinc-500 font-semibold">${catItems.length} Çeşit</span>
</div>
<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
${cardsHtml}
</div>
</div>
`;
}).join("");
}
// ==========================================
// 4. MEKANİK: KİŞİSEL GARAJ & LÜKS YAŞAM RENDER
// ==========================================
function renderGarage() {
const lux = getLuxuryStats();
document.getElementById("garage-total-respect").textContent = lux.totalRespect.toLocaleString();
document.getElementById("garage-status-title").textContent = lux.statusTitle;
const bonusEl = document.getElementById("garage-bonus-summary");
bonusEl.innerHTML = `
<div class="bg-noir-950/90 p-2.5 rounded-xl border border-noir-800">
<span class="text-zinc-500 block text-[10px]">Sahip Olunan Lüks Varlık</span>
<span class="font-extrabold text-white">${lux.count} / ${LUXURY_ITEMS_DATA.length}</span>
</div>
<div class="bg-noir-950/90 p-2.5 rounded-xl border border-noir-800">
<span class="text-zinc-500 block text-[10px]">Kalıcı Maks. Enerji</span>
<span class="font-extrabold text-amber-400">+${lux.bonusEnergy} Enerji</span>
</div>
<div class="bg-noir-950/90 p-2.5 rounded-xl border border-noir-800">
<span class="text-zinc-500 block text-[10px]">Kalıcı Maks. Dayanıklılık</span>
<span class="font-extrabold text-crimson-400">+${lux.bonusStamina} Dayanıklılık</span>
</div>
<div class="bg-noir-950/90 p-2.5 rounded-xl border border-noir-800">
<span class="text-zinc-500 block text-[10px]">Lüks Kira & Yatırım Geliri</span>
<span class="font-extrabold text-emerald-400">+${formatMoney(lux.passiveCash)} / dk</span>
</div>
`;
const cats = [
{ key: "garage", title: "Kişisel Koleksiyon Garajı", subtitle: "Zırhlı limuzinler ve klasik mafya otomobilleri", icon: "fa-car-side", accent: "text-amber-400" },
{ key: "estate", title: "Malikaneler & Özel Adalar", subtitle: "Ailenin gücünü simgeleyen görkemli mülkler", icon: "fa-landmark-dome", accent: "text-purple-400" },
{ key: "fleet", title: "Özel Hava & Deniz Filosu", subtitle: "Helikopterler, süper yatlar ve kıtalararası özel jetler", icon: "fa-plane-up", accent: "text-sky-400" }
];
const container = document.getElementById("luxury-container");
container.innerHTML = cats.map(cat => {
const items = LUXURY_ITEMS_DATA.filter(i => i.category === cat.key);
const cardsHtml = items.map(item => {
const owned = Boolean(gameState.luxuryOwned && gameState.luxuryOwned[item.id]);
const canAfford = gameState.cash >= item.price;
return `
<div class="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4 border ${owned ? "border-gold-400/70 bg-amber-950/15" : "border-noir-800 hover:border-noir-600"}">
<div class="space-y-3">
<div class="flex items-start justify-between gap-2">
<div class="flex items-center gap-3">
<div class="w-12 h-12 rounded-xl bg-noir-950 border ${owned ? "border-gold-400 text-gold-400" : "border-noir-700 " + cat.accent} flex items-center justify-center text-xl">
<i class="fa-solid ${item.icon}"></i>
</div>
<div>
<span class="text-[10px] font-extrabold uppercase tracking-wider text-purple-300 block">+${item.respect} İtibar Puanı</span>
<h4 class="font-bold text-base text-white leading-tight">${item.name}</h4>
</div>
</div>
${owned ? `<span class="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-gold-500 text-noir-950">Koleksiyonda</span>` : ""}
</div>
<p class="text-xs text-zinc-300 leading-relaxed">${item.desc}</p>
<div class="grid grid-cols-3 gap-1.5 bg-noir-950/90 p-2.5 rounded-xl border border-noir-800 text-[11px] text-center">
<div>
<span class="text-zinc-500 block text-[9px]">Maks. Enerji</span>
<strong class="text-amber-400">+${item.maxEnergyBonus}</strong>
</div>
<div>
<span class="text-zinc-500 block text-[9px]">Maks. Day.</span>
<strong class="text-crimson-400">+${item.maxStaminaBonus}</strong>
</div>
<div>
<span class="text-zinc-500 block text-[9px]">Pasif Gelir</span>
<strong class="text-emerald-400">+${formatMoney(item.passiveCash)}/dk</strong>
</div>
</div>
</div>
${owned ? `
<div class="w-full py-2.5 rounded-xl bg-emerald-950/70 border border-emerald-700/50 text-emerald-400 font-extrabold text-xs text-center">
<i class="fa-solid fa-crown mr-1"></i> Koleksiyonuna Eklendi
</div>
` : `
<button onclick="buyLuxuryItem('${item.id}')" ${!canAfford ? "disabled" : ""} class="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-gold-600 to-amber-500 hover:from-gold-500 hover:to-amber-400 disabled:opacity-40 text-noir-950 font-extrabold text-xs sm:text-sm shadow transition-all flex items-center justify-center gap-2">
<i class="fa-solid fa-gem"></i> Satın Al (${formatMoney(item.price)})
</button>
`}
</div>
`;
}).join("");
return `
<div class="space-y-3">
<div class="flex items-center gap-2.5 border-b border-noir-800 pb-2">
<i class="fa-solid ${cat.icon} ${cat.accent} text-lg"></i>
<div>
<h3 class="font-mafia text-base sm:text-lg font-bold text-white leading-none">${cat.title}</h3>
<p class="text-[11px] text-zinc-400 mt-1">${cat.subtitle}</p>
</div>
</div>
<div class="grid grid-cols-1 md:grid-cols-3 gap-4">
${cardsHtml}
</div>
</div>
`;
}).join("");
}
function switchPropertySubTab(subTab) {
activePropSubTab = subTab;
const bBtn = document.getElementById("subtab-buildings");
const fBtn = document.getElementById("subtab-facilities");
const pCont = document.getElementById("properties-container");
const fCont = document.getElementById("facilities-container");
if (subTab === "buildings") {
bBtn.className = "px-3.5 py-1.5 rounded-lg text-xs font-bold bg-gold-500 text-noir-950 shadow transition-all flex items-center gap-1.5";
fBtn.className = "px-3.5 py-1.5 rounded-lg text-xs font-bold bg-noir-850 text-zinc-300 hover:bg-noir-800 hover:text-white border border-noir-700 transition-all flex items-center gap-1.5";
pCont.classList.remove("hidden");
fCont.classList.add("hidden");
} else {
fBtn.className = "px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-500 text-noir-950 shadow transition-all flex items-center gap-1.5";
bBtn.className = "px-3.5 py-1.5 rounded-lg text-xs font-bold bg-noir-850 text-zinc-300 hover:bg-noir-800 hover:text-white border border-noir-700 transition-all flex items-center gap-1.5";
fCont.classList.remove("hidden");
pCont.classList.add("hidden");
}
updateUI();
}
function renderProperties() {
const minIncome = calculateMinuteIncome();
const pb = getPassiveBonuses();
let propOnly = 0;
for (const p of PROPERTIES_DATA) propOnly += (gameState.properties[p.id] || 0) * getPropertyUnitIncome(p);
let facOnly = 0;
if (gameState.facilities) {
  for (const f of FACILITIES_DATA) {
    if (gameState.facilities[f.id]?.built) facOnly += getFacilityIncome(f, gameState.facilities[f.id]);
  }
}
const famOnly = calculateFamiliesMinuteTribute();
const luxOnly = getLuxuryStats().passiveCash;

propOnly = Math.floor(propOnly * pb.propIncomeMult);
facOnly = Math.floor(facOnly * pb.propIncomeMult);
const famScaled = Math.floor(famOnly * pb.propIncomeMult);
const luxScaled = Math.floor(luxOnly * pb.propIncomeMult);
const sumTotal = Math.max(1, propOnly + facOnly + famScaled + luxScaled);

const pPct = Math.round((propOnly / sumTotal) * 100);
const fPct = Math.round((facOnly / sumTotal) * 100);
const rPct = Math.round((famScaled / sumTotal) * 100);
const lPct = Math.max(0, 100 - pPct - fPct - rPct);

const breakdownBox = document.getElementById("income-breakdown-box");
if (breakdownBox) {
  breakdownBox.innerHTML = `
    <div class="flex items-center justify-between text-xs">
      <span class="font-bold text-zinc-200"><i class="fa-solid fa-chart-pie text-gold-400 mr-1.5"></i>Dakikalık Gelir Dağılımı</span>
      <span class="font-extrabold text-emerald-400">${formatMoney(minIncome)} / dk</span>
    </div>
    <div class="w-full h-2.5 rounded-full bg-noir-950 overflow-hidden flex">
      <div style="width:${pPct}%" class="bg-gold-400" title="Şehir Mülkleri"></div>
      <div style="width:${fPct}%" class="bg-emerald-500" title="Üretim Tesisleri"></div>
      <div style="width:${rPct}%" class="bg-crimson-500" title="Aile Haraçları"></div>
      <div style="width:${lPct}%" class="bg-purple-500" title="Lüks Garaj"></div>
    </div>
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-1">
      <div><span class="text-gold-400 font-bold">● Mülkler:</span> ${formatMoney(propOnly)}/dk</div>
      <div><span class="text-emerald-400 font-bold">● Tesisler:</span> ${formatMoney(facOnly)}/dk</div>
      <div><span class="text-crimson-400 font-bold">● Aile Haracı:</span> ${formatMoney(famScaled)}/dk</div>
      <div><span class="text-purple-400 font-bold">● Lüks Yaşam:</span> ${formatMoney(luxScaled)}/dk</div>
    </div>
  `;
}
document.getElementById("prop-income-rate").textContent = `${formatMoney(minIncome)} / dk`;
document.getElementById("prop-vault-amount").textContent = formatMoney(gameState.vaultCash);
document.getElementById("btn-collect-val").textContent = formatMoney(gameState.vaultCash);
document.getElementById("btn-collect-income").disabled = gameState.vaultCash <= 0;
const builtCount = getBuiltFacilitiesCount();
const maxSlots = getMaxFacilitySlots();
const slotBadge = document.getElementById("facility-slot-badge");
if (slotBadge) {
slotBadge.textContent = `Tesis Limiti: ${builtCount} / ${maxSlots}`;
slotBadge.className = builtCount >= maxSlots
? "text-[11px] font-bold bg-crimson-950/80 border border-crimson-700/60 text-crimson-300 px-2.5 py-1 rounded-lg"
: "text-[11px] font-bold bg-noir-950 border border-amber-700/50 text-amber-400 px-2.5 py-1 rounded-lg";
}
const container = document.getElementById("properties-container");
container.innerHTML = PROPERTIES_DATA.map(prop => {
const owned = gameState.properties[prop.id] || 0;
const upgLvl = getPropertyUpgradeLevel(prop.id);
const unitInc = getPropertyUnitIncome(prop);
const nextUnitInc = Math.floor(prop.income * (1 + upgLvl * 0.25));
const totalPropInc = owned * unitInc;
const buyCost = Math.floor(prop.basePrice * Math.pow(1.24, owned));
const upgCost = getPropertyUpgradeCost(prop);
const isMaxUpg = upgLvl >= MAX_PROPERTY_UPGRADE_LVL;
const canBuy = gameState.cash >= buyCost;
const canUpg = owned > 0 && !isMaxUpg && gameState.cash >= upgCost;
return `
<div class="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4 border ${owned > 0 ? 'border-gold-500/35' : 'border-noir-800'}">
<div class="space-y-3">
<div class="flex items-start gap-3.5">
<div class="w-12 h-12 rounded-xl bg-noir-950 border ${owned > 0 ? 'border-gold-500/50 text-gold-400' : 'border-noir-700 text-zinc-400'} flex items-center justify-center text-xl flex-shrink-0">
<i class="fa-solid ${prop.icon}"></i>
</div>
<div class="flex-grow min-w-0">
<div class="flex flex-wrap items-center justify-between gap-1.5">
<span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">${prop.district} • ${prop.category}</span>
<div class="flex items-center gap-1.5">
<span class="text-[11px] font-bold bg-noir-950 border border-noir-700 text-zinc-200 px-2 py-0.5 rounded-full">Şube: ${owned}</span>
<span class="text-[11px] font-extrabold bg-amber-950/80 border border-gold-500/40 text-gold-400 px-2 py-0.5 rounded-full">Mekan Sv.${upgLvl}/${MAX_PROPERTY_UPGRADE_LVL}</span>
</div>
</div>
<h3 class="font-bold text-base text-white mt-0.5">${prop.name}</h3>
<p class="text-xs text-zinc-400 mt-1 leading-relaxed">${prop.desc}</p>
</div>
</div>
<div class="grid grid-cols-3 gap-2 bg-noir-950/90 p-2.5 rounded-xl border border-noir-800 text-xs">
<div>
<span class="text-zinc-500 block text-[10px]">Şube Başı Gelir</span>
<span class="font-extrabold text-emerald-400">+${formatMoney(unitInc)}/dk</span>
</div>
<div>
<span class="text-zinc-500 block text-[10px]">Toplam Katkı</span>
<span class="font-extrabold text-gold-400">+${formatMoney(totalPropInc)}/dk</span>
</div>
<div>
<span class="text-zinc-500 block text-[10px]">Sonraki Seviye</span>
<span class="font-bold text-sky-300">${isMaxUpg ? 'MAKS.' : `+${formatMoney(nextUnitInc)}/dk`}</span>
</div>
</div>
</div>
<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
<button onclick="buyProperty('${prop.id}')" ${!canBuy ? 'disabled' : ''} class="py-2.5 px-3 rounded-xl bg-gradient-to-r from-gold-600 to-amber-500 hover:from-gold-500 hover:to-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-xs shadow transition-all flex items-center justify-center gap-1.5">
<i class="fa-solid fa-building-circle-check"></i> Şube Al (${formatMoney(buyCost)})
</button>
<button onclick="upgradeProperty('${prop.id}')" ${!canUpg ? 'disabled' : ''} class="py-2.5 px-3 rounded-xl bg-noir-850 hover:bg-noir-800 border border-emerald-600/50 disabled:opacity-40 disabled:cursor-not-allowed text-emerald-300 font-extrabold text-xs transition-all flex items-center justify-center gap-1.5" title="${owned <= 0 ? 'Önce en az 1 şube satın al' : 'Tüm şubelerin gelirini +%25 artırır'}">
<i class="fa-solid fa-arrow-up-right-dots"></i> ${owned <= 0 ? 'Önce Şube Al' : isMaxUpg ? 'Maks. Seviye' : `Geliştir Sv.${upgLvl + 1} (${formatMoney(upgCost)})`}
</button>
</div>
</div>
`;
}).join("");
const facContainer = document.getElementById("facilities-container");
facContainer.innerHTML = FACILITIES_DATA.map(fac => {
const state = gameState.facilities && gameState.facilities[fac.id];
const isBuilt = state && state.built;
const isLocked = gameState.level < fac.reqLvl;
if (!isBuilt) {
const slotFull = builtCount >= maxSlots;
const canBuild = !isLocked && !slotFull && gameState.cash >= fac.buildCost;
return `
<div class="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4 border ${isLocked ? 'border-noir-800 opacity-70' : slotFull ? 'border-amber-800/40' : 'border-emerald-900/40'}">
<div class="flex items-start gap-3.5">
<div class="w-12 h-12 rounded-xl bg-noir-950 border border-noir-700 flex items-center justify-center text-xl ${isLocked ? 'text-zinc-600' : 'text-emerald-400'} flex-shrink-0">
<i class="fa-solid ${isLocked ? 'fa-lock' : fac.icon}"></i>
</div>
<div class="flex-grow">
<div class="flex items-center justify-between gap-2">
<span class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">${fac.tag}</span>
<span class="text-[11px] font-bold px-2 py-0.5 rounded bg-noir-950 border border-noir-800 ${isLocked ? 'text-crimson-400' : 'text-zinc-400'}">
${isLocked ? `Seviye ${fac.reqLvl} Gerekli` : 'Kuruluma Hazır'}
</span>
</div>
<h3 class="font-bold text-base text-white mt-0.5">${fac.name}</h3>
<p class="text-xs text-zinc-400 mt-1">${fac.desc}</p>
<div class="mt-2.5 flex flex-wrap gap-2 text-xs">
<span class="text-emerald-400 font-bold bg-emerald-950/60 border border-emerald-800/50 px-2 py-0.5 rounded">
+${formatMoney(fac.baseIncome)} / dk
</span>
<span class="text-purple-300 font-bold bg-purple-950/60 border border-purple-800/50 px-2 py-0.5 rounded">
+${fac.baseUnits} ${fac.unitName} / dk (Birim: $${fac.unitValue})
</span>
</div>
</div>
</div>
<button onclick="buildFacility('${fac.id}')" ${!canBuild ? 'disabled' : ''} class="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-xs sm:text-sm shadow transition-all flex items-center justify-center gap-2">
<i class="fa-solid fa-hammer"></i> ${isLocked ? `Seviye ${fac.reqLvl} Gerekli` : slotFull ? `Tesis Limiti Dolu (${builtCount}/${maxSlots}) - Karargahı Geliştir` : `Tesisi Kur (${formatMoney(fac.buildCost)})`}
</button>
</div>
`;
}
const currentIncome = getFacilityIncome(fac, state);
const currentUnits = getFacilityMinuteUnits(fac, state);
const stockUnits = (gameState.facilityStock && gameState.facilityStock[fac.id]) || 0;
const { capCost, qualCost } = getFacilityUpgradeCosts(fac, state);
const canCap = gameState.cash >= capCost;
const canQual = gameState.cash >= qualCost;
return `
<div class="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4 border border-emerald-500/40 bg-emerald-950/10">
<div class="space-y-3">
<div class="flex items-start gap-3.5">
<div class="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-400/50 flex items-center justify-center text-xl text-emerald-400 flex-shrink-0">
<i class="fa-solid ${fac.icon}"></i>
</div>
<div class="flex-grow">
<div class="flex items-center justify-between gap-2">
<span class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">${fac.tag} • AKTİF</span>
<span class="text-xs font-extrabold text-gold-400 bg-noir-950 border border-gold-500/40 px-2.5 py-0.5 rounded-full">
+${formatMoney(currentIncome)} / dk
</span>
</div>
<h3 class="font-bold text-base text-white mt-0.5">${fac.name}</h3>
<p class="text-xs text-zinc-400 mt-1">${fac.desc}</p>
</div>
</div>
<div class="grid grid-cols-3 gap-2 bg-noir-950/90 p-2.5 rounded-xl border border-noir-800 text-xs">
<div>
<span class="text-zinc-400 block text-[10px]">Alan Kapasitesi</span>
<span class="font-extrabold text-white">Seviye ${state.level}</span>
</div>
<div>
<span class="text-zinc-400 block text-[10px]">Ekipman & Saflık</span>
<span class="font-extrabold text-purple-400">Kalite Sv.${state.quality}</span>
</div>
<div>
<span class="text-zinc-400 block text-[10px]">Tesiste Biriken (Sınırsız)</span>
<span class="font-extrabold text-amber-400">${stockUnits.toLocaleString()} ${fac.unitName}</span>
</div>
</div>
<div class="text-[11px] text-purple-300 bg-purple-950/30 border border-purple-800/40 px-3 py-1.5 rounded-lg flex flex-wrap items-center justify-between gap-2">
<span><i class="fa-solid fa-boxes-stacked mr-1"></i>Üretim: <strong>+${currentUnits} ${fac.unitName} / dk</strong> (Sınırsız Birikir)</span>
<div class="flex items-center gap-2">
${stockUnits > 0 ? `<button onclick="transferFacilitiesToClub('${fac.id}')" class="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-noir-950 font-extrabold text-[10px]">Kulübe Aktar</button>` : ''}
<button onclick="switchTab('club')" class="underline font-bold text-purple-200 hover:text-white">Kulübe Git →</button>
</div>
</div>
</div>
<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-noir-800/80">
<button onclick="upgradeFacility('${fac.id}', 'capacity')" ${!canCap ? 'disabled' : ''} class="py-2.5 px-3 rounded-xl bg-noir-850 hover:bg-noir-800 border border-emerald-600/50 disabled:opacity-40 disabled:cursor-not-allowed text-emerald-300 font-bold text-xs transition-all flex flex-col items-center justify-center">
<span><i class="fa-solid fa-up-right-and-down-left-from-center mr-1"></i>Alanı Büyüt (Sv.${state.level + 1})</span>
<span class="text-white font-extrabold mt-0.5">${formatMoney(capCost)}</span>
</button>
<button onclick="upgradeFacility('${fac.id}', 'quality')" ${!canQual ? 'disabled' : ''} class="py-2.5 px-3 rounded-xl bg-noir-850 hover:bg-noir-800 border border-purple-600/50 disabled:opacity-40 disabled:cursor-not-allowed text-purple-300 font-bold text-xs transition-all flex flex-col items-center justify-center">
<span><i class="fa-solid fa-flask-vial mr-1"></i>Kaliteyi Artır (Sv.${state.quality + 1})</span>
<span class="text-white font-extrabold mt-0.5">${formatMoney(qualCost)}</span>
</button>
</div>
</div>
`;
}).join("");
}
// ==========================================
// ÜS / KARARGAH RENDER
// ==========================================
function renderHeadquarters() {
  const headerPanel = document.getElementById("hq-header-panel");
  const mainContent = document.getElementById("hq-main-content");
  if (!gameState.hqBuilt) {
    const canFound = gameState.cash >= HQ_FOUND_COST;
    headerPanel.innerHTML = `
      <img src="assets/hq-bunker.jpg" alt="Yeraltı Karargahı" class="noir-banner-bg" onerror="this.style.display='none'" />
      <div class="noir-banner-overlay"></div>
      <div class="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div class="flex items-start gap-3.5">
          <div class="w-12 h-12 rounded-xl bg-amber-500/20 border border-gold-400/50 flex items-center justify-center text-gold-400 text-2xl flex-shrink-0 shadow-lg">
            <i class="fa-solid fa-chess-rook"></i>
          </div>
          <div>
            <h2 class="font-mafia text-xl font-bold text-white drop-shadow">Gizli Yeraltı Karargahı</h2>
            <p class="text-xs text-zinc-200 mt-1 leading-relaxed drop-shadow">
              Kendi yeraltı üssünü kurarak çeteni gerçek bir suç sendikasına dönüştür!
            </p>
          </div>
        </div>
        <button onclick="foundHeadquarters()" ${!canFound ? 'disabled' : ''} class="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-600 to-gold-500 hover:from-amber-500 hover:to-gold-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-sm shadow-lg transition-all flex items-center gap-2 whitespace-nowrap">
          <i class="fa-solid fa-hammer"></i> Karargahı Kur (${formatMoney(HQ_FOUND_COST)})
        </button>
      </div>
    `;
    mainContent.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="glass-panel rounded-2xl p-5 border border-noir-800 space-y-2">
          <div class="w-10 h-10 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center text-lg">
            <i class="fa-solid fa-flask-vial"></i>
          </div>
          <h3 class="font-bold text-sm text-white">Ekstra Tesis Kapasitesi</h3>
          <p class="text-xs text-zinc-400 leading-relaxed">Normalde en fazla 2 üretim tesisi kurabilirsin. Karargahındaki <strong>Komuta Merkezi</strong>ni geliştirerek 12 tesisin tamamını aynı anda çalıştır!</p>
        </div>
        <div class="glass-panel rounded-2xl p-5 border border-noir-800 space-y-2">
          <div class="w-10 h-10 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center text-lg">
            <i class="fa-solid fa-mask"></i>
          </div>
          <h3 class="font-bold text-sm text-white">Otomatik Soygun Ekibi</h3>
          <p class="text-xs text-zinc-400 leading-relaxed">Kasa hırsızları, hackerlar ve konvoy soyguncuları işe al. Sen başka işlerle uğraşırken her dakika senin adına soygun yapıp ganimet getirsinler.</p>
        </div>
        <div class="glass-panel rounded-2xl p-5 border border-noir-800 space-y-2">
          <div class="w-10 h-10 rounded-lg bg-crimson-500/15 text-crimson-400 flex items-center justify-center text-lg">
            <i class="fa-solid fa-shield-virus"></i>
          </div>
          <h3 class="font-bold text-sm text-white">Karargah Binaları & Güç</h3>
          <p class="text-xs text-zinc-400 leading-relaxed">Taktik Cephanelik ve Kara Lojistik üssü gibi özel binaları yükselterek kalıcı Saldırı/Savunma ve üretim hızı kazan.</p>
        </div>
      </div>
    `;
    return;
  }

  const cmdLvl = (gameState.hqBuildings && gameState.hqBuildings.b_command) || 1;
  const maxSlots = getMaxFacilitySlots();
  const builtFacs = getBuiltFacilitiesCount();
  const heistStats = calculateMinuteHeistStats();
  const vaultCash = gameState.heistVaultCash || 0;
  const vaultXp = gameState.heistVaultXp || 0;
  const hasVaultLoot = vaultCash > 0 || vaultXp > 0;

  headerPanel.innerHTML = `
    <img src="assets/hq-bunker.jpg" alt="Yeraltı Karargahı" class="noir-banner-bg" onerror="this.style.display='none'" />
    <div class="noir-banner-overlay"></div>
    <div class="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div class="space-y-1.5">
        <div class="flex items-center gap-2.5">
          <span class="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/60 flex items-center justify-center text-amber-400 text-xl shadow-lg">
            <i class="fa-solid fa-chess-rook"></i>
          </span>
          <div>
            <h2 class="font-mafia text-xl font-bold text-white drop-shadow">Yeraltı Karargahı (Komuta Sv.${cmdLvl})</h2>
            <p class="text-xs text-zinc-200 drop-shadow">Üretim Tesisi Limiti: <strong class="text-emerald-400">${builtFacs} / ${maxSlots}</strong> | Aktif Soyguncu: <strong class="text-amber-400">${heistStats.totalCrew} Kişi</strong></p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-3 pt-1 text-xs">
          <span class="bg-noir-950/95 border border-noir-800 px-2.5 py-1 rounded-lg text-zinc-300">
            Ekip Hızı: <strong class="text-emerald-400">+${formatMoney(heistStats.cash)} / dk</strong> & <strong class="text-sky-400">+${heistStats.xp} XP / dk</strong>
          </span>
          <span class="bg-noir-950/95 border border-amber-700/50 px-2.5 py-1 rounded-lg text-zinc-300">
            Soygun Kasası: <strong class="text-gold-400">${formatMoney(vaultCash)}</strong> (+${vaultXp} XP)
          </span>
        </div>
      </div>
      <button onclick="collectHeistLoot()" ${!hasVaultLoot ? 'disabled' : ''} class="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-600 to-gold-500 hover:from-amber-500 hover:to-gold-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-sm shadow-lg transition-all flex items-center gap-2 whitespace-nowrap">
        <i class="fa-solid fa-sack-dollar"></i> Soygun Ganimetini Topla (${formatMoney(vaultCash)})
      </button>
    </div>
  `;

  const buildingsHtml = HQ_BUILDINGS_DATA.map(bld => {
    const lvl = (gameState.hqBuildings && gameState.hqBuildings[bld.id]) || 0;
    const isMax = lvl >= bld.maxLvl;
    const cost = isMax ? 0 : getHqBuildingCost(bld, lvl);
    const canUp = !isMax && gameState.cash >= cost;
    return `
      <div class="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3 border ${lvl > 0 ? 'border-amber-600/40' : 'border-noir-800'}">
        <div class="flex items-start gap-3">
          <div class="w-11 h-11 rounded-xl bg-noir-950 border border-noir-700 flex items-center justify-center text-lg text-amber-400 flex-shrink-0">
            <i class="fa-solid ${bld.icon}"></i>
          </div>
          <div class="flex-grow">
            <div class="flex items-center justify-between gap-2">
              <h4 class="font-bold text-sm text-white">${bld.name}</h4>
              <span class="text-[11px] font-extrabold px-2 py-0.5 rounded bg-noir-950 border border-amber-500/40 text-amber-300">
                Sv. ${lvl} / ${bld.maxLvl}
              </span>
            </div>
            <p class="text-xs text-zinc-400 mt-1 leading-relaxed">${bld.desc}</p>
            <div class="mt-2 text-[11px] font-bold text-emerald-400">
              <i class="fa-solid fa-circle-info mr-1"></i>${bld.effectText}
            </div>
          </div>
        </div>
        <button onclick="upgradeHqBuilding('${bld.id}')" ${!canUp ? 'disabled' : ''} class="w-full py-2.5 px-3 rounded-xl bg-noir-850 hover:bg-noir-800 border border-amber-500/50 disabled:opacity-40 disabled:cursor-not-allowed text-amber-300 font-extrabold text-xs transition-all flex items-center justify-center gap-2">
          <i class="fa-solid fa-arrow-up-from-bracket"></i> ${isMax ? 'Maksimum Seviye' : `Geliştir (Sv.${lvl + 1}) — ${formatMoney(cost)}`}
        </button>
      </div>
    `;
  }).join("");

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
      <div class="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3 border ${locked ? 'border-noir-800 opacity-70' : owned > 0 ? 'border-emerald-700/40' : 'border-noir-800'}">
        <div class="space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <div class="w-10 h-10 rounded-xl bg-noir-950 border border-noir-700 flex items-center justify-center text-lg ${locked ? 'text-zinc-600' : 'text-gold-400'}">
                <i class="fa-solid ${locked ? 'fa-lock' : member.icon}"></i>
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
            <span class="bg-emerald-950/70 text-emerald-400 border border-emerald-800/50 px-2 py-0.5 rounded font-bold">
              +${formatMoney(scaledCash)} / dk (kişi başı)
            </span>
            <span class="bg-sky-950/70 text-sky-400 border border-sky-800/50 px-2 py-0.5 rounded font-bold">
              +${member.baseXp} XP / dk
            </span>
            <span class="bg-purple-950/70 text-purple-300 border border-purple-800/50 px-2 py-0.5 rounded font-bold">
              %${Math.round(member.lootChance * 100)} Eşya Şansı
            </span>
          </div>
        </div>
        <button onclick="hireHeistMember('${member.id}')" ${!canHire ? 'disabled' : ''} class="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-xs shadow transition-all flex items-center justify-center gap-1.5">
          <i class="fa-solid fa-user-plus"></i> ${locked ? `Komuta Merkezi Sv.${member.reqCommandLvl} Gerekli` : isFull ? `Kadro Dolu (${owned}/${maxPerType})` : `İşe Al (${formatMoney(cost)})`}
        </button>
      </div>
    `;
  }).join("");

  mainContent.innerHTML = `
    <div class="space-y-3">
      <h3 class="font-mafia text-base font-bold text-amber-300 flex items-center gap-2">
        <i class="fa-solid fa-building-shield"></i> Karargah Binaları & Altyapı
      </h3>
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
function renderClub() {
  document.getElementById("club-intox").textContent = gameState.intoxication;
  document.getElementById("bar-intox").style.width = `${gameState.intoxication}%`;
  const ownedLvl = gameState.clubOwnedLevel || 0;
  const currentTier = CLUB_TIERS.find(t => t.level === ownedLvl);
  const nextTier = CLUB_TIERS.find(t => t.level === ownedLvl + 1);
  const discBadge = document.getElementById("club-discount-badge");
  if (currentTier) {
    discBadge.classList.remove("hidden");
    discBadge.innerHTML = `<i class="fa-solid fa-tag mr-1"></i>${currentTier.name} (%${Math.round(currentTier.drinkDiscount * 100)} İndirim)`;
  } else {
    discBadge.classList.add("hidden");
  }

  const mgmtPanel = document.getElementById("club-management-panel");
  const saleSummary = getClubSaleSummary();
  const totalClubStock = getTotalClubStock();
  const totalFacStock = getTotalFacilityStock();
  const totalOnSale = getTotalClubOnSale();
  const storageCap = getClubStorageCap();
  const salesPerTick = getClubSalesPerTick();
  const salesVault = gameState.clubSalesVault || 0;

  let ownershipCard = "";
  if (!currentTier) {
    const canBuy = gameState.cash >= nextTier.buyCost;
    ownershipCard = `
      <div class="glass-panel rounded-2xl p-5 border border-gold-500/40 flex flex-col justify-between gap-4">
        <div class="space-y-2">
          <span class="text-[10px] font-extrabold uppercase tracking-wider text-gold-400">Mekan Mülkiyeti</span>
          <h3 class="font-mafia text-lg font-bold text-white">Club Noir'ı Satın Al</h3>
          <p class="text-xs text-zinc-300 leading-relaxed">${nextTier.desc}</p>
          <div class="text-xs text-amber-400 bg-amber-950/40 border border-amber-800/50 p-2.5 rounded-xl">
            <i class="fa-solid fa-circle-info mr-1"></i>Mekanı satın almadan da tesis ürünlerini satışa koyabilirsin ancak <strong>her 20 sn'de 2 adet</strong> ve <strong>%25 düşük</strong> fiyata satılır!
          </div>
        </div>
        <button onclick="buyOrUpgradeClub()" ${!canBuy ? 'disabled' : ''} class="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-gold-600 to-amber-500 hover:from-gold-500 hover:to-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-xs sm:text-sm shadow-lg transition-all flex items-center justify-center gap-2">
          <i class="fa-solid fa-key"></i> Mekanı Satın Al (${formatMoney(nextTier.buyCost)})
        </button>
      </div>
    `;
  } else {
    const canUpgrade = nextTier && gameState.cash >= nextTier.buyCost;
    ownershipCard = `
      <div class="glass-panel rounded-2xl p-5 border border-gold-500/50 bg-amber-950/10 flex flex-col justify-between gap-4">
        <div class="space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-extrabold uppercase tracking-wider text-gold-400">Senin Mekanın • Seviye ${currentTier.level}/4</span>
            <span class="text-xs font-bold text-emerald-400 bg-emerald-950/70 px-2 py-0.5 rounded border border-emerald-700/50">Satış Hızı: ${salesPerTick} adet / 20sn</span>
          </div>
          <h3 class="font-mafia text-lg font-bold text-white">${currentTier.name}</h3>
          <p class="text-xs text-zinc-300 leading-relaxed">${currentTier.desc}</p>
          <div class="grid grid-cols-2 gap-2 bg-noir-950/90 p-2.5 rounded-xl border border-noir-800 text-xs">
            <div>
              <span class="text-zinc-400 block text-[10px]">İçki İndirimi / Fiyat Bonusu</span>
              <span class="font-extrabold text-emerald-400">%${Math.round(currentTier.drinkDiscount * 100)} / x${currentTier.priceBonus.toFixed(2)}</span>
            </div>
            <div>
              <span class="text-zinc-400 block text-[10px]">VIP Depo Kapasitesi</span>
              <span class="font-extrabold text-purple-300">${totalClubStock} / ${storageCap} Birim</span>
            </div>
          </div>
        </div>
        ${nextTier ? `
          <button onclick="buyOrUpgradeClub()" ${!canUpgrade ? 'disabled' : ''} class="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-gold-600 to-amber-500 hover:from-gold-500 hover:to-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-xs shadow transition-all flex items-center justify-center gap-2">
            <i class="fa-solid fa-crown"></i> Yükselt: ${nextTier.name} (${formatMoney(nextTier.buyCost)})
          </button>
        ` : `
          <div class="w-full py-2.5 px-4 rounded-xl bg-gold-500/20 border border-gold-400/50 text-gold-300 font-extrabold text-xs text-center">
            <i class="fa-solid fa-crown mr-1"></i> Maksimum Kulüp Prestijine Ulaşıldı
          </div>
        `}
      </div>
    `;
  }

  // Kulüp Deposundaki Ürünler (Satışa koyulmaya veya içilmeye hazır)
  let stockRowsHtml = "";
  if (saleSummary.breakdown.length > 0) {
    stockRowsHtml = saleSummary.breakdown.map(b => `
      <div class="flex items-center justify-between gap-2 bg-noir-950/90 px-3 py-2 rounded-xl border border-noir-800 text-xs">
        <div class="min-w-0">
          <span class="font-bold text-white block truncate">${b.units}x ${b.fac.unitName}</span>
          <span class="text-[10px] text-zinc-400">Kulüp Satışı: <strong class="text-emerald-400">${formatMoney(b.retailPrice)}/ad</strong> • Toptan: ${formatMoney(b.unitPrice)}</span>
        </div>
        <div class="flex items-center gap-1.5 flex-shrink-0">
          <button onclick="putOnClubSale('${b.fac.id}')" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-noir-950 font-extrabold text-[11px] transition-all">
            Satışa Koy
          </button>
          <button onclick="sellClubGoods('${b.fac.id}')" class="px-2 py-1.5 rounded-lg bg-noir-800 hover:bg-noir-700 text-zinc-300 font-bold text-[10px]" title="Anında toptan sat">
            Toptan
          </button>
        </div>
      </div>
    `).join("");
  } else {
    stockRowsHtml = `
      <div class="bg-noir-950/70 border border-noir-800 rounded-xl p-3 text-center text-xs text-zinc-400">
        Depoda bekleyen ürün yok. <button onclick="switchTab('properties'); switchPropertySubTab('facilities');" class="text-emerald-400 underline font-bold">Mülkler → Tesisler</button> sekmesinden üretip buraya aktarabilirsin.
      </div>
    `;
  }

  // Şu An Kulüpte Satışta Olan (Zamanla Satılan) Ürünler
  const activeSaleEntries = FACILITIES_DATA
    .map(fac => ({ fac, qty: (gameState.clubOnSale && gameState.clubOnSale[fac.id]) || 0 }))
    .filter(x => x.qty > 0);

  const onSaleHtml = activeSaleEntries.length > 0
    ? activeSaleEntries.map(e => `
        <div class="flex items-center justify-between bg-emerald-950/25 px-3 py-1.5 rounded-lg border border-emerald-800/40 text-xs">
          <div>
            <span class="font-bold text-emerald-300">${e.qty}x ${e.fac.unitName}</span>
            <span class="text-[10px] text-zinc-400 ml-1.5">(${formatMoney(getClubRetailUnitPrice(e.fac, true))}/ad)</span>
          </div>
          <button onclick="removeFromClubSale('${e.fac.id}')" class="text-[10px] text-zinc-400 hover:text-white underline">Depoya Çek</button>
        </div>
      `).join("")
    : `<div class="text-[11px] text-zinc-500 text-center py-2">Şu an barda satışta ürün yok. Depodan "Satışa Koy" diyerek müşterilere satmaya başla!</div>`;

  const marketCard = `
    <div class="glass-panel rounded-2xl p-5 border border-purple-500/40 flex flex-col justify-between gap-3.5">
      <div class="space-y-2.5">
        <div class="flex items-center justify-between">
          <span class="text-[10px] font-extrabold uppercase tracking-wider text-purple-400">Kendi Kulübünde Perakende Satış (+%25 Kâr)</span>
          <span class="text-xs font-bold px-2 py-0.5 rounded bg-noir-950 border border-purple-700/50 ${saleSummary.demandMult >= 1.15 ? 'text-emerald-400' : 'text-amber-300'} flex items-center gap-1.5">
            <span>Talep: x${saleSummary.demandMult.toFixed(2)} ${gameState.clubMarketTrend === 'up' ? '<span class="text-emerald-400">▲</span>' : '<span class="text-crimson-400">▼</span>'}</span>
            <span class="text-[10px] text-zinc-400 font-mono">(<span id="club-market-timer">${formatTime(gameState.timers.market || 240)}</span>)</span>
          </span>
        </div>

        <!-- Depo Aktarımı -->
        <div class="flex items-center justify-between bg-noir-950/90 border border-amber-700/40 px-3 py-2 rounded-xl text-xs">
          <div>
            <span class="text-zinc-400 block text-[10px]">Tesislerde Üretilen (Sınırsız)</span>
            <strong class="text-amber-400">${totalFacStock.toLocaleString()} Ürün Bekliyor</strong>
          </div>
          <button onclick="transferFacilitiesToClub('all')" ${totalFacStock <= 0 || totalClubStock >= storageCap ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-xs transition-all">
            <i class="fa-solid fa-truck-ramp-box mr-1"></i> Depoya Aktar (${totalClubStock}/${storageCap})
          </button>
        </div>

        <!-- Depodaki Ürünler -->
        <div class="space-y-1.5 max-h-[125px] overflow-y-auto pr-1">
          ${stockRowsHtml}
        </div>

        <!-- Zamanla Satış Rafı -->
        <div class="bg-noir-950/90 border border-emerald-700/40 rounded-xl p-3 space-y-2">
          <div class="flex items-center justify-between text-[11px]">
            <span class="font-extrabold text-emerald-400"><i class="fa-solid fa-store mr-1"></i>Barda Satışta (${totalOnSale} Adet)</span>
            <span class="text-zinc-400 font-mono">Sonraki Satış: <strong id="club-sales-timer" class="text-white">${formatTime(gameState.timers.clubSales || 20)}</strong> (${salesPerTick}/tur)</span>
          </div>
          <div class="space-y-1 max-h-[90px] overflow-y-auto pr-1">
            ${onSaleHtml}
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button onclick="putOnClubSale('all')" ${saleSummary.totalUnits <= 0 ? 'disabled' : ''} class="py-2.5 px-3 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-500 hover:from-purple-500 hover:to-fuchsia-400 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold text-xs shadow transition-all flex items-center justify-center gap-1.5">
          <i class="fa-solid fa-tags"></i> Tümünü Satışa Koy (${saleSummary.totalUnits})
        </button>
        <button onclick="collectClubSalesVault()" ${salesVault <= 0 ? 'disabled' : ''} class="py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 disabled:opacity-40 disabled:cursor-not-allowed text-noir-950 font-extrabold text-xs shadow transition-all flex items-center justify-center gap-1.5">
          <i class="fa-solid fa-cash-register"></i> Hasılatı Topla (<span id="club-sales-vault-val">${formatMoney(salesVault)}</span>)
        </button>
      </div>
    </div>
  `;

  mgmtPanel.innerHTML = ownershipCard + marketCard;

  // Bar Menüsü (12 Ürün — Kendi stoğunda varsa ÜCRETSİZ iç!)
  const container = document.getElementById("drinks-container");
  container.innerHTML = DRINKS_DATA.map(drink => {
    const ownStock = drink.facilityId ? ((gameState.clubStock && gameState.clubStock[drink.facilityId]) || 0) : 0;
    const price = getDrinkPrice(drink);
    const overIntox = (gameState.intoxication + drink.intox) > 100;
    const canBuy = (ownStock > 0 || gameState.cash >= price) && !overIntox;
    return `
      <div class="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4 ${ownStock > 0 ? 'border-emerald-500/50 bg-emerald-950/10' : 'hover:border-purple-600/60'} transition-all">
        <div class="space-y-2.5">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-xl bg-purple-950/70 border border-purple-700/50 flex items-center justify-center text-lg text-purple-300">
                <i class="fa-solid ${drink.icon}"></i>
              </div>
              <div>
                <span class="text-[10px] font-extrabold uppercase tracking-wider text-purple-400 block">${drink.tag}</span>
                <h3 class="font-bold text-sm sm:text-base text-white">${drink.name}</h3>
              </div>
            </div>
            ${ownStock > 0 ? `<span class="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 whitespace-nowrap">Stok: ${ownStock}</span>` : ''}
          </div>
          <p class="text-xs text-zinc-400 leading-relaxed">${drink.desc}</p>
          <div class="flex flex-wrap gap-1.5 text-[11px] pt-1">
            <span class="bg-amber-950/80 text-amber-400 border border-amber-800/60 px-2 py-0.5 rounded font-bold">+${drink.energy} Enerji</span>
            ${drink.stamina > 0 ? `<span class="bg-crimson-950/80 text-crimson-400 border border-crimson-800/60 px-2 py-0.5 rounded font-bold">+${drink.stamina} Dayanıklılık</span>` : ''}
            ${drink.health > 0 ? `<span class="bg-emerald-950/80 text-emerald-400 border border-emerald-800/60 px-2 py-0.5 rounded font-bold">+${drink.health} Can</span>` : ''}
            <span class="bg-purple-950/80 text-purple-300 border border-purple-800/60 px-2 py-0.5 rounded font-semibold">+%${drink.intox} Tolerans</span>
          </div>
        </div>
        <button onclick="buyDrink('${drink.id}')" ${!canBuy ? 'disabled' : ''} class="w-full py-2.5 px-4 rounded-xl ${ownStock > 0 ? 'bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 text-noir-950' : 'bg-gradient-to-r from-purple-700 to-pink-600 hover:from-purple-600 hover:to-pink-500 text-white'} disabled:opacity-40 disabled:cursor-not-allowed font-extrabold text-xs sm:text-sm shadow transition-all flex items-center justify-center gap-2">
          <i class="fa-solid fa-wine-glass"></i> ${overIntox ? `Tolerans Sınırı (%${gameState.intoxication + drink.intox})` : ownStock > 0 ? `Kendi Stoğundan İç (Ücretsiz)` : `Sipariş Ver (${formatMoney(price)})`}
        </button>
      </div>
    `;
  }).join("");
} 
function renderBankAndHospital() {
const pb = getPassiveBonuses();
const feePct = (pb.bankFeeRate * 100).toFixed(1).replace(".0", "");
document.getElementById("bank-fee-label").textContent = `%${feePct}`;
document.getElementById("bank-deposit-label").textContent = `Para Yatır (%${feePct} Komisyon)`;
document.getElementById("bank-page-cash").textContent = formatMoney(gameState.cash);
document.getElementById("bank-page-balance").textContent = formatMoney(gameState.bank);
document.getElementById("hosp-health").textContent = gameState.health;
document.getElementById("hosp-max-health").textContent = gameState.maxHealth;
document.getElementById("hosp-health-bar").style.width = `${(gameState.health / gameState.maxHealth) * 100}%`;
const missingHp = gameState.maxHealth - gameState.health;
const cost = getHealCost();
document.getElementById("heal-cost").textContent = missingHp > 0 ? formatMoney(cost) : "Sağlıklısın ($0)";
document.getElementById("btn-heal").disabled = missingHp <= 0 || gameState.cash < cost;
// Polis & Rüşvet Bölümü
const heat = gameState.wantedHeat || 0;
const stars = getWantedStars();
const bribeCost = getBribeCost();
const connLvl = gameState.policeConnLevel || 0;
const connCost = getPoliceConnCost();
document.getElementById("police-stars-display").textContent = `${stars} / 5 Yıldız (%${heat} Isı)`;
document.getElementById("police-heat-bar").style.width = `${heat}%`;
const penaltyDesc = document.getElementById("police-penalty-desc");
if (stars === 0) {
penaltyDesc.textContent = "Şu an temizsin. Suç işledikçe aranma seviyen artar; yüksek yıldızlarda başarı şansı düşer ve polis baskını riski oluşur.";
} else {
penaltyDesc.innerHTML = `Aktif Ceza: Tüm görevlerde <strong class="text-crimson-400">-%${stars * 3} Başarı Şansı</strong>${stars >= 4 ? ` ve <strong class="text-crimson-400">Yüksek Polis Baskını Riski!</strong>` : "."}`;
}
document.getElementById("police-conn-lvl").textContent = connLvl;
const btnConn = document.getElementById("btn-police-conn");
if (connLvl >= 10) {
btnConn.disabled = true;
btnConn.textContent = "Emniyet Tamamen Kontrolünde (Maks. Sv.10)";
} else {
btnConn.disabled = gameState.cash < connCost;
btnConn.innerHTML = `Bağlantı Satın Al (${formatMoney(connCost)})`;
}
document.getElementById("bribe-cost").textContent = heat > 0 ? formatMoney(bribeCost) : "$0";
document.getElementById("btn-bribe-police").disabled = heat <= 0 || gameState.cash < bribeCost;
if (typeof renderBankLaunderBridge === "function") renderBankLaunderBridge();
}
// ==========================================
// 8. MODAL VE SIFIRLAMA İŞLEMLERİ
// ==========================================
function openNameModal() {
document.getElementById("input-player-name").value = gameState.name;
document.getElementById("modal-name").classList.remove("hidden");
}
function savePlayerName() {
const val = document.getElementById("input-player-name").value.trim();
if (val.length >= 2) {
gameState.name = val;
saveGame(true);
updateUI();
}
closeModal("modal-name");
}
function openResetModal() {
document.getElementById("modal-reset").classList.remove("hidden");
}
function confirmResetGame() {
localStorage.removeItem(getActiveStorageKey());
gameState = JSON.parse(JSON.stringify(DEFAULT_STATE));
if (currentAuthUser && currentAuthUser.user_metadata && currentAuthUser.user_metadata.username) {
gameState.name = currentAuthUser.user_metadata.username;
}
gameState.lastTickTime = Date.now();
activeJobTier = 1;
activeHeistRun = null;
bjState = { active: false, bet: 0, deck: [], player: [], dealer: [] };
generateContracts(false);
generateRivals();
closeModal("modal-reset");
showBanner("Oyun Sıfırlandı", "Sokaklara en baştan, sıfır sabıkayla giriş yaptın.", "info");
saveGame(true);
updateUI();
}
function closeModal(id) {
document.getElementById(id).classList.add("hidden");
}
// ==========================================
// 9. WEB AUDIO API SES EFEKTLERİ MOTORU (DOSYASIZ)
// ==========================================
const SoundFX = (() => {
let ctx = null;
function getCtx() {
if (!gameState.soundEnabled) return null;
try {
if (!ctx) {
const AudioCtx = window.AudioContext || window.webkitAudioContext;
if (AudioCtx) ctx = new AudioCtx();
}
if (ctx && ctx.state === "suspended") ctx.resume();
return ctx;
} catch (e) { return null; }
}
function tone(freq, type, duration, vol = 0.08, delay = 0) {
const c = getCtx();
if (!c) return;
const now = c.currentTime + delay;
const osc = c.createOscillator();
const gain = c.createGain();
osc.type = type;
osc.frequency.setValueAtTime(freq, now);
gain.gain.setValueAtTime(vol, now);
gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
osc.connect(gain);
gain.connect(c.destination);
osc.start(now);
osc.stop(now + duration);
}
return {
playClick() { tone(520, "triangle", 0.04, 0.04); },
playCash() {
tone(987.77, "sine", 0.11, 0.08, 0);
tone(1318.51, "sine", 0.18, 0.09, 0.07);
},
playFail() {
tone(175, "sawtooth", 0.18, 0.07, 0);
tone(125, "sawtooth", 0.24, 0.07, 0.12);
},
playGun() {
const c = getCtx();
if (!c) return;
const bufferSize = Math.floor(c.sampleRate * 0.12);
const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
const data = buffer.getChannelData(0);
for (let i = 0; i < bufferSize; i++) {
data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
}
const noise = c.createBufferSource();
noise.buffer = buffer;
const filter = c.createBiquadFilter();
filter.type = "lowpass";
filter.frequency.value = 1100;
const gain = c.createGain();
gain.gain.setValueAtTime(0.18, c.currentTime);
gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.12);
noise.connect(filter);
filter.connect(gain);
gain.connect(c.destination);
noise.start();
},
playSiren() {
tone(660, "triangle", 0.16, 0.07, 0);
tone(880, "triangle", 0.16, 0.07, 0.16);
tone(660, "triangle", 0.16, 0.07, 0.32);
},
playLevelUp() {
tone(523.25, "triangle", 0.14, 0.09, 0);
tone(659.25, "triangle", 0.14, 0.09, 0.10);
tone(783.99, "triangle", 0.16, 0.09, 0.20);
tone(1046.5, "sine", 0.32, 0.11, 0.32);
},
playCard() { tone(740, "sine", 0.05, 0.05); },
playDice() {
tone(320, "square", 0.04, 0.04, 0);
tone(460, "square", 0.04, 0.04, 0.06);
tone(600, "square", 0.05, 0.05, 0.12);
},
playCraft() {
tone(440, "triangle", 0.09, 0.08, 0);
tone(660, "triangle", 0.12, 0.08, 0.09);
tone(880, "sine", 0.20, 0.09, 0.18);
},
playEvent() {
tone(293.66, "sine", 0.18, 0.08, 0);
tone(349.23, "sine", 0.22, 0.08, 0.14);
}
};
})();
function toggleSound() {
gameState.soundEnabled = !gameState.soundEnabled;
if (gameState.soundEnabled) SoundFX.playClick();
saveGame();
updateUI();
}
// ==========================================
// 10. ÇEVRİMDIŞI İLERLEME (OFFLINE PROGRESS)
// ==========================================
function processOfflineProgress() {
const now = Date.now();
const rawSec = Math.floor((now - (gameState.lastTickTime || now)) / 1000);
if (rawSec < 60) return;
const elapsed = Math.min(rawSec, 43200); // Maksimum 12 saat hesaplanır
const pb = getPassiveBonuses();
const cb = getCouncilBonuses();
const effMaxE = getEffectiveMaxEnergy();
const effMaxS = getEffectiveMaxStamina();
let offlineWorkDone = null;
let extraE = 0, extraS = 0, extraH = 0, extraI = 0, extraW = 0;
if (isWorking()) {
const wJob = getActiveLegalJob();
const workSec = Math.min(elapsed, gameState.activeWork.remainingSec);
if (wJob) {
extraE = workSec * (wJob.mults.energy - 1);
extraS = workSec * (wJob.mults.stamina - 1);
extraH = workSec * (wJob.mults.health - 1);
extraI = workSec * (wJob.mults.intox - 1);
extraW = workSec * (wJob.mults.wanted - 1);
}
gameState.activeWork.remainingSec -= elapsed;
if (gameState.activeWork.remainingSec <= 0) {
offlineWorkDone = completeWorkShift(true);
}
}
const eTicks = Math.floor((elapsed + extraE) / pb.energyInterval);
const sTicks = Math.floor((elapsed + extraS) / pb.staminaInterval);
const hTicks = Math.floor((elapsed + extraH) / pb.healthInterval);
const iTicks = Math.floor((elapsed + extraI) / pb.intoxInterval);
const wTicks = Math.floor((elapsed + extraW) / getWantedDecayInterval());
const fullMins = Math.floor(elapsed / 60);
const oldE = gameState.energy;
const oldS = gameState.stamina;
const oldH = gameState.health;
gameState.energy = Math.min(effMaxE, gameState.energy + eTicks * 2);
gameState.stamina = Math.min(effMaxS, gameState.stamina + sTicks * 1);
gameState.health = Math.min(gameState.maxHealth, gameState.health + hTicks * 5);
gameState.intoxication = Math.max(0, gameState.intoxication - iTicks * 5);
if ((gameState.wantedHeat || 0) > 0) {
const dropAmt = cb.autoWantedDecay ? 8 : 5;
gameState.wantedHeat = Math.max(0, gameState.wantedHeat - wTicks * dropAmt);
}
// Planlı vurgun bekleme sürelerini düşür
if (gameState.plannedHeistCooldowns) {
for (const hid in gameState.plannedHeistCooldowns) {
gameState.plannedHeistCooldowns[hid] = Math.max(0, gameState.plannedHeistCooldowns[hid] - elapsed);
}
}
let offlineVaultCash = 0;
let offlineBankCash = 0;
let offlineStockAdded = 0;
let offlineHeistCash = 0;
let offlineHeistXp = 0;
const rbOff = getRegionBonuses();
const minIncome = calculateMinuteIncome();
if (fullMins > 0 && (minIncome > 0 || (rbOff.bankInterestRate > 0 && gameState.bank > 0))) {
if (rbOff.bankInterestRate > 0 && gameState.bank > 0) {
const perMinInterest = Math.min(25000, Math.floor(gameState.bank * rbOff.bankInterestRate));
const totalInterest = perMinInterest * fullMins;
gameState.bank += totalInterest;
offlineBankCash += totalInterest;
recordCashEarned(totalInterest);
}
if (minIncome > 0) {
const totalEarned = minIncome * fullMins;
if (cb.autoBankFraction > 0) {
const capBank = Math.floor(totalEarned * cb.autoBankFraction);
offlineBankCash += capBank;
offlineVaultCash += totalEarned - capBank;
gameState.bank += capBank;
gameState.vaultCash += (totalEarned - capBank);
recordCashEarned(capBank);
} else {
offlineVaultCash += totalEarned;
gameState.vaultCash += totalEarned;
}
}
}
if (fullMins > 0 && gameState.facilities) {
if (!gameState.facilityStock) gameState.facilityStock = {};
for (const fac of FACILITIES_DATA) {
const fState = gameState.facilities[fac.id];
if (fState && fState.built) {
const produced = getFacilityMinuteUnits(fac, fState) * fullMins;
if (produced > 0) {
gameState.facilityStock[fac.id] = (gameState.facilityStock[fac.id] || 0) + produced;
offlineStockAdded += produced;
}
}
}
}
let offlineClubSalesCash = 0; // <-- EKLENDİ
if (elapsed >= 20 && getTotalClubOnSale() > 0) {
  const saleTicks = Math.floor(elapsed / 20);
  const res = processClubTimedSales(saleTicks);
  offlineClubSalesCash = res.earnedCash;
}

const heistStats = calculateMinuteHeistStats();
if (fullMins > 0 && gameState.hqBuilt && heistStats.totalCrew > 0) {
  offlineHeistCash = heistStats.cash * fullMins;
  offlineHeistXp = heistStats.xp * fullMins;
  gameState.heistVaultCash = (gameState.heistVaultCash || 0) + offlineHeistCash;
  gameState.heistVaultXp = (gameState.heistVaultXp || 0) + offlineHeistXp;
}

const gainedE = gameState.energy - oldE;
const gainedS = gameState.stamina - oldS;
const gainedH = gameState.health - oldH;
const offlineBaseRows = typeof processBaseOffline === "function" ? processBaseOffline() : [];

// 👇 BURAYA "|| offlineClubSalesCash > 0" EKLENDİ
if (gainedE > 0 || gainedS > 0 || gainedH > 0 || offlineVaultCash > 0 || offlineBankCash > 0 || offlineStockAdded > 0 || offlineHeistCash > 0 || offlineBaseRows.length > 0 || offlineWorkDone || offlineClubSalesCash > 0) {
  const hrs = Math.floor(elapsed / 3600);
  const mins = Math.floor((elapsed % 3600) / 60);
  const durText = hrs > 0 ? `${hrs} saat ${mins} dakika` : `${mins} dakika`;
  document.getElementById("offline-duration-label").textContent = `Şehirde ${durText} boyunca imparatorluğun çalıştı!`;
  const rows = [];
  if (offlineWorkDone) rows.push(`<div class="flex justify-between"><span><i class="fa-solid fa-clock text-emerald-400 mr-1.5"></i>Vardiya Tamamlandı (${offlineWorkDone.job.name})</span><strong class="text-emerald-400">+${formatMoney(offlineWorkDone.salary)} (${offlineWorkDone.bonusSummary})</strong></div>`);
  if (gainedE > 0) rows.push(`<div class="flex justify-between"><span><i class="fa-solid fa-bolt text-amber-400 mr-1.5"></i>Enerji Yenilendi</span><strong class="text-amber-400">+${gainedE}</strong></div>`);
  if (gainedS > 0) rows.push(`<div class="flex justify-between"><span><i class="fa-solid fa-fire text-crimson-400 mr-1.5"></i>Dayanıklılık Yenilendi</span><strong class="text-crimson-400">+${gainedS}</strong></div>`);
  if (gainedH > 0) rows.push(`<div class="flex justify-between"><span><i class="fa-solid fa-heart text-emerald-400 mr-1.5"></i>Can İyileşti</span><strong class="text-emerald-400">+${gainedH} HP</strong></div>`);
  if (offlineVaultCash > 0) rows.push(`<div class="flex justify-between"><span><i class="fa-solid fa-building text-gold-400 mr-1.5"></i>Mülk & Tesis Kasası</span><strong class="text-emerald-400">+${formatMoney(offlineVaultCash)}</strong></div>`);
  if (offlineBankCash > 0) rows.push(`<div class="flex justify-between"><span><i class="fa-solid fa-vault text-gold-400 mr-1.5"></i>Bankaya Aklanan Gelir</span><strong class="text-gold-400">+${formatMoney(offlineBankCash)}</strong></div>`);
  if (offlineStockAdded > 0) rows.push(`<div class="flex justify-between"><span><i class="fa-solid fa-boxes-stacked text-purple-400 mr-1.5"></i>Kulüp Deposuna Üretilen Mal</span><strong class="text-purple-300">+${offlineStockAdded} Birim</strong></div>`);
  if (offlineHeistCash > 0) rows.push(`<div class="flex justify-between"><span><i class="fa-solid fa-mask text-amber-400 mr-1.5"></i>Karargah Soygun Kasası</span><strong class="text-gold-400">+${formatMoney(offlineHeistCash)} & +${offlineHeistXp} XP</strong></div>`);
  // 👇 BURAYA KULÜP SATIŞ SATIRI EKLENDİ
  if (offlineClubSalesCash > 0) rows.push(`<div class="flex justify-between"><span><i class="fa-solid fa-champagne-glasses text-purple-400 mr-1.5"></i>Gece Kulübü Satış Hasılatı</span><strong class="text-emerald-400">+${formatMoney(offlineClubSalesCash)}</strong></div>`);
rows.push(...offlineBaseRows);

  document.getElementById("offline-summary-list").innerHTML = rows.join("");
  document.getElementById("modal-offline").classList.remove("hidden");
  addLog(`Çevrimdışı kalındı (${durText}): İmparatorluk arka planda gelir ve kaynak üretti.`, "gold");
}
}
// ==========================================
// 11. TEK TIKLA TÜMÜNÜ TOPLA
// ==========================================
function collectAllRewards() {
let totalCash = 0;
let totalXp = 0;
let totalSp = 0;
let parts = [];
if (gameState.vaultCash > 0) {
const vCash = gameState.vaultCash;
gameState.cash += vCash;
recordCashEarned(vCash);
trackContractProgress("cash", vCash);
gameState.vaultCash = 0;
totalCash += vCash;
parts.push(`Mülk Haracı: ${formatMoney(vCash)}`);
}
if ((gameState.clubSalesVault || 0) > 0 || (gameState.clubSalesXp || 0) > 0) {
  const cCash = gameState.clubSalesVault || 0;
  const cXp = gameState.clubSalesXp || 0;
  gameState.cash += cCash;
  recordCashEarned(cCash);
  trackContractProgress("cash", cCash);
  gameState.clubSalesVault = 0;
  gameState.clubSalesXp = 0;
  totalCash += cCash;
  totalXp += cXp;
  parts.push(`Kulüp Satışı: ${formatMoney(cCash)}`);
}
if ((gameState.heistVaultCash || 0) > 0 || (gameState.heistVaultXp || 0) > 0) {
const hCash = gameState.heistVaultCash || 0;
const hXp = gameState.heistVaultXp || 0;
gameState.cash += hCash;
recordCashEarned(hCash);
trackContractProgress("cash", hCash);
gameState.heistVaultCash = 0;
gameState.heistVaultXp = 0;
gameState.heistLootLog = [];
totalCash += hCash;
totalXp += hXp;
parts.push(`Karargah Vurgunu: ${formatMoney(hCash)}`);
}
let achClaimed = 0;
for (const ach of ACHIEVEMENTS_DATA) {
if (gameState.achievementsClaimed && gameState.achievementsClaimed[ach.id]) continue;
if (ach.getVal(gameState) >= ach.target) {
if (!gameState.achievementsClaimed) gameState.achievementsClaimed = {};
gameState.achievementsClaimed[ach.id] = true;
gameState.cash += ach.rewardCash;
recordCashEarned(ach.rewardCash);
totalCash += ach.rewardCash;
totalXp += ach.rewardXp;
if (ach.rewardSp > 0) {
gameState.skillPoints += ach.rewardSp;
totalSp += ach.rewardSp;
}
achClaimed++;
}
}
if (achClaimed > 0) parts.push(`${achClaimed} Başarı Ödülü`);
let conClaimed = 0;
if (Array.isArray(gameState.contracts)) {
for (const c of gameState.contracts) {
if (!c.claimed && c.progress >= c.target) {
c.claimed = true;
gameState.contractsCompleted = (gameState.contractsCompleted || 0) + 1;
gameState.cash += c.rewardCash;
recordCashEarned(c.rewardCash);
totalCash += c.rewardCash;
totalXp += c.rewardXp;
if (c.rewardSp > 0) {
gameState.skillPoints += c.rewardSp;
totalSp += c.rewardSp;
}
conClaimed++;
}
}
}
if (conClaimed > 0) parts.push(`${conClaimed} Kontrat Ödülü`);
if (totalXp > 0) gainXp(totalXp);
if (parts.length > 0) {
SoundFX.playCash();
let summary = `Toplananlar: <strong>${parts.join(" • ")}</strong><br>Toplam: <strong class="text-emerald-400">+${formatMoney(totalCash)}</strong>`;
if (totalXp > 0) summary += ` | <strong class="text-sky-400">+${totalXp} XP</strong>`;
if (totalSp > 0) summary += ` | <strong class="text-gold-400">+${totalSp} Yetenek Puanı</strong>`;
addLog(`Tek tıkla tüm kasalar toplandı (+${formatMoney(totalCash)}).`, "gold");
showBanner("Tüm Kasalar & Ödüller Toplandı!", summary, "success");
saveGame();
updateUI();
}
}
// ==========================================
// 12. CEPHANELİK EKONOMİSİ (SATMA & 5x BİRLEŞTİRME)
// ==========================================
function getItemSellPrice(item) {
  return Math.max(2, Math.floor(item.price * 0.50));
}
function getNextTierItem(itemId) {
const item = ITEMS_DATA.find(i => i.id === itemId);
if (!item) return null;
const sameCat = ITEMS_DATA.filter(i => i.type === item.type);
const idx = sameCat.findIndex(i => i.id === itemId);
if (idx === -1 || idx >= sameCat.length - 1) return null;
return sameCat[idx + 1];
}
function sellItem(itemId, qty = 1) {
const item = ITEMS_DATA.find(i => i.id === itemId);
if (!item) return;
const owned = gameState.inventory[itemId] || 0;
if (owned < qty) return;
const gain = getItemSellPrice(item) * qty;
gameState.inventory[itemId] = owned - qty;
gameState.cash += gain;
SoundFX.playCash();
addLog(`Karaborsada ${qty}x ${item.name} satıldı (+${formatMoney(gain)}).`, "info");
showBanner("Ekipman Satıldı", `<strong>${qty}x ${item.name}</strong> elden çıkarıldı: <strong class="text-emerald-400">+${formatMoney(gain)}</strong>`, "success");
saveGame();
updateUI();
}
function sellUnusedItem(itemId) {
const item = ITEMS_DATA.find(i => i.id === itemId);
if (!item) return;
const stats = calculateTotalStats();
const owned = gameState.inventory[itemId] || 0;
const equipped = stats.equippedDetails[itemId] || 0;
const unused = Math.max(0, owned - equipped);
if (unused <= 0) return;
sellItem(itemId, unused);
}
function getItemCraftFee(nextItem) {
  return Math.max(8, Math.floor(nextItem.price * 0.20));
}
function craftNextTierItem(itemId) {
const item = ITEMS_DATA.find(i => i.id === itemId);
const nextItem = getNextTierItem(itemId);
if (!item || !nextItem) return;
const owned = gameState.inventory[itemId] || 0;
if (owned < 5) {
showBanner("Yetersiz Malzeme!", `<strong>1x ${nextItem.name}</strong> üretmek için envanterinde <strong>5 adet ${item.name}</strong> olmalı.`, "danger");
return;
}
const craftFee = getItemCraftFee(nextItem);
if (gameState.cash < craftFee) {
showBanner("Yetersiz Nakit!", `Atölye birleştirme işçiliği için <strong>${formatMoney(craftFee)}</strong> nakit gerekiyor.`, "danger");
return;
}
gameState.cash -= craftFee;
gameState.inventory[itemId] = owned - 5;
gameState.inventory[nextItem.id] = (gameState.inventory[nextItem.id] || 0) + 1;
SoundFX.playCraft();
trackContractProgress("items", 1);
addLog(`Karaborsa tezgahında 5x ${item.name} + ${formatMoney(craftFee)} birleştirilerek 1x ${nextItem.name} üretildi!`, "gold");
showBanner("Üst Kademe Ekipman Üretildi!", `5 adet <strong>${item.name}</strong> (${formatMoney(craftFee)} işçilik) modifiye edildi ve <strong class="text-gold-400">1x ${nextItem.name}</strong> elde edildi!`, "success");
saveGame();
updateUI();
}
// ==========================================
// 13. İNTERAKTİF NOIR SVG ŞEHİR HARİTASI
// ==========================================
function renderCitySvgMap() {
  const wrap = document.getElementById("city-svg-map-wrap");
  if (!wrap) return;
  const regions = [
    { id: 1, x: 25,  y: 45,  w: 210, h: 92, label: "1. VAROŞLAR", sub: "Sanayi & Arka Sokaklar" },
    { id: 2, x: 285, y: 30,  w: 225, h: 92, label: "2. ŞEHİR MERKEZİ", sub: "Ticaret & Emniyet" },
    { id: 3, x: 35,  y: 230, w: 230, h: 92, label: "3. LİMAN & RIHTIM", sub: "Kaçakçılık İskelesi" },
    { id: 4, x: 345, y: 175, w: 235, h: 96, label: "4. KUMAR & EĞLENCE", sub: "Neon Casinolar" },
    { id: 5, x: 635, y: 35,  w: 235, h: 92, label: "5. FİNANS KULELERİ", sub: "Gökdelen & Bankalar" },
    { id: 6, x: 645, y: 225, w: 230, h: 96, label: "6. ULUSLARARASI KARTEL", sub: "Özel Ada & Saray" }
  ];
  const rectsHtml = regions.map(r => {
    const t = JOB_TIERS.find(x => x.id === r.id);
    const locked = gameState.level < t.reqLvl;
    const prog = getRegionProgress(r.id);
    const isSelected = activeJobTier === r.id;
    let fill = "rgba(12, 12, 16, 0.82)";
    let stroke = "rgba(161, 161, 170, 0.5)";
    let strokeWidth = 1.8;
    let titleColor = "#f4f4f5";
    if (locked) {
      fill = "rgba(9, 9, 11, 0.88)";
      stroke = "rgba(63, 63, 70, 0.65)";
      titleColor = "#71717a";
    } else if (prog.isConquered) {
      fill = isSelected ? "rgba(69, 26, 3, 0.90)" : "rgba(41, 21, 5, 0.84)";
      stroke = "#facc15";
      strokeWidth = isSelected ? 3.2 : 2.2;
      titleColor = "#fde047";
    } else if (isSelected) {
      fill = "rgba(69, 10, 10, 0.90)";
      stroke = "#ef4444";
      strokeWidth = 3.2;
      titleColor = "#ffffff";
    } else if (prog.readyForBoss) {
      fill = "rgba(45, 11, 14, 0.88)";
      stroke = "#dc2626";
      strokeWidth = 2.4;
      titleColor = "#fca5a5";
    }
    const statusLabel = locked
      ? `KİLİTLİ (Sv.${t.reqLvl})`
      : prog.isConquered
      ? `★ ELE GEÇİRİLDİ`
      : prog.readyForBoss
      ? `☠ PATRON HAZIR!`
      : `${prog.completed}/${prog.total} Gümüş`;
    const statusFill = locked ? "#71717a" : prog.isConquered ? "#facc15" : prog.readyForBoss ? "#f87171" : "#34d399";
    return `
      <g class="${locked ? 'city-region-locked' : 'city-region'}" ${locked ? '' : `onclick="selectJobTier(${r.id})"`}>
        <rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" />
        <text x="${r.x + 14}" y="${r.y + 24}" fill="${titleColor}" font-size="12" font-weight="800" font-family="Inter, sans-serif">${r.label}</text>
        <text x="${r.x + 14}" y="${r.y + 42}" fill="#d4d4d8" font-size="10" font-family="Inter, sans-serif">${r.sub}</text>
        <text x="${r.x + 14}" y="${r.y + r.h - 14}" fill="${statusFill}" font-size="11" font-weight="800" font-family="Inter, sans-serif">${statusLabel}</text>
        ${isSelected ? `<circle cx="${r.x + r.w - 16}" cy="${r.y + 18}" r="5.5" fill="${prog.isConquered ? '#facc15' : '#ef4444'}" />` : ''}
      </g>
    `;
  }).join("");

  const routesHtml = `
    <g stroke="rgba(250, 204, 21, 0.35)" stroke-width="2" fill="none">
      <line x1="235" y1="90" x2="285" y2="75" class="smuggling-route" />
      <line x1="145" y1="137" x2="145" y2="230" class="smuggling-route" />
      <line x1="395" y1="122" x2="435" y2="175" class="smuggling-route" />
      <line x1="510" y1="75" x2="635" y2="75" class="smuggling-route" />
      <line x1="580" y1="225" x2="645" y2="265" class="smuggling-route" />
    </g>
  `;
  const radarHtml = getWantedStars() >= 4 ? `
    <g pointer-events="none">
      <circle cx="400" cy="80" r="26" fill="none" stroke="#ef4444" stroke-width="2" class="police-radar-ring" />
      <circle cx="460" cy="220" r="26" fill="none" stroke="#3b82f6" stroke-width="2" class="police-radar-ring" />
    </g>
  ` : "";

  wrap.innerHTML = `
    <div class="w-full rounded-xl bg-noir-950/95 border border-gold-500/35 p-1.5 overflow-x-auto shadow-inner">
      <svg viewBox="0 0 900 350" class="w-full min-w-[640px] h-auto select-none rounded-lg">
        <rect x="0" y="0" width="900" height="350" fill="#0b0b0e" />
        <image href="assets/city-map.jpg" x="0" y="0" width="900" height="350" preserveAspectRatio="xMidYMid slice" />
        <rect x="0" y="0" width="900" height="350" fill="rgba(7, 7, 10, 0.22)" />
        ${routesHtml}
        ${rectsHtml}
        ${radarHtml}
      </svg>
    </div>
  `;
}
// ==========================================
// 14. RASTGELE YERALTI OLAYLARI & İKİLEMLER (NOIR EVENTS)
// ==========================================
// NOIR_EVENTS_DATA data.js dosyasından yüklenir
let activeNoirEvent = null;
function incrementEventCounter() {
gameState.eventCounter = (gameState.eventCounter || 0) + 1;
const threshold = gameState.eventThreshold || 7;
if (gameState.eventCounter >= threshold) {
gameState.eventCounter = 0;
gameState.eventThreshold = 7 + Math.floor(Math.random() * 5);
return true;
}
return false;
}
function openRandomNoirEvent() {
if (activeNoirEvent) return;
const ev = NOIR_EVENTS_DATA[Math.floor(Math.random() * NOIR_EVENTS_DATA.length)];
const evaluatedChoices = ev.choices.map(ch => {
const cost = typeof ch.getCost === "function" ? ch.getCost() : 0;
const hintText = typeof ch.hint === "function" ? ch.hint(cost) : ch.hint;
return { ...ch, evaluatedCost: cost, evaluatedHint: hintText };
});
activeNoirEvent = { ...ev, evaluatedChoices };
document.getElementById("noir-event-icon").className = `fa-solid ${ev.icon}`;
document.getElementById("noir-event-title").textContent = ev.title;
document.getElementById("noir-event-desc").textContent = ev.desc;
const choicesEl = document.getElementById("noir-event-choices");
choicesEl.innerHTML = evaluatedChoices.map((ch, idx) => {
const hasCost = ch.evaluatedCost > 0;
const canAfford = !hasCost || gameState.cash >= ch.evaluatedCost;
const costBadge = hasCost
? `<span class="text-xs font-extrabold px-2 py-0.5 rounded ${canAfford ? 'bg-amber-950/90 text-amber-300 border border-amber-700/60' : 'bg-crimson-950/90 text-crimson-300 border border-crimson-700/60'}">-${formatMoney(ch.evaluatedCost)} Nakit</span>`
: "";
return `
<button onclick="resolveNoirEvent(${idx})" ${!canAfford ? 'disabled' : ''} class="w-full text-left p-3.5 rounded-xl bg-noir-950/90 hover:bg-noir-800 disabled:opacity-45 disabled:cursor-not-allowed border border-noir-700 hover:border-gold-500/60 transition-all group">
<div class="font-bold text-sm text-white group-hover:text-gold-400 flex items-center justify-between gap-2">
<span>${ch.label}</span>
<div class="flex items-center gap-2 flex-shrink-0">
${costBadge}
<i class="fa-solid fa-chevron-right text-xs text-zinc-500 group-hover:text-gold-400"></i>
</div>
</div>
<div class="text-[11px] text-zinc-400 mt-0.5">${!canAfford ? `Yetersiz Nakit (${formatMoney(ch.evaluatedCost)} gerekiyor)` : ch.evaluatedHint}</div>
</button>
`;
}).join("");
SoundFX.playEvent();
document.getElementById("modal-noir-event").classList.remove("hidden");
}
function resolveNoirEvent(choiceIdx) {
if (!activeNoirEvent) return;
const choice = activeNoirEvent.evaluatedChoices[choiceIdx];
const evTitle = activeNoirEvent.title;
if (choice && choice.evaluatedCost > 0 && gameState.cash < choice.evaluatedCost) return;
activeNoirEvent = null;
document.getElementById("modal-noir-event").classList.add("hidden");
if (choice) {
const msg = choice.run(choice.evaluatedCost);
addLog(`Yeraltı Olayı (${evTitle}): ${msg}`, "gold");
showBanner(`Karar Verildi: ${evTitle}`, msg, "info");
saveGame();
updateUI();
}
}
// ==========================================
// 15. ÇOK AŞAMALI BÜYÜK VURGUNLAR & SÜRELİ SUÇ KONTRATLARI
// ==========================================
let activeHeistSubTab = "planned";
let selectedHeistApproach = "stealth";
let selectedHeistCapo = "none";
// PLANNED_HEISTS_DATA ve HEIST_APPROACHES data.js dosyasından yüklenir
let activeHeistRun = null;
function switchHeistSubTab(sub) {
activeHeistSubTab = sub;
const pView = document.getElementById("heist-view-planned");
const cView = document.getElementById("heist-view-contracts");
const pBtn = document.getElementById("heist-sub-planned");
const cBtn = document.getElementById("heist-sub-contracts");
if (sub === "planned") {
pView.classList.remove("hidden");
cView.classList.add("hidden");
pBtn.className = "px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all bg-crimson-700 text-white shadow flex items-center gap-1.5";
cBtn.className = "px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all text-zinc-300 hover:text-white flex items-center gap-1.5";
} else {
cView.classList.remove("hidden");
pView.classList.add("hidden");
cBtn.className = "px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all bg-crimson-700 text-white shadow flex items-center gap-1.5";
pBtn.className = "px-3.5 py-2 rounded-lg text-xs font-extrabold transition-all text-zinc-300 hover:text-white flex items-center gap-1.5";
}
renderHeistsTab();
}
function selectHeistApproach(app) {
selectedHeistApproach = app;
renderHeistsTab();
}
function selectHeistCapo(capoId) {
selectedHeistCapo = capoId;
renderHeistsTab();
}
function getReadyPlannedHeistsCount() {
let count = 0;
for (const h of PLANNED_HEISTS_DATA) {
const cd = (gameState.plannedHeistCooldowns && gameState.plannedHeistCooldowns[h.id]) || 0;
if (gameState.level >= h.reqLvl && cd <= 0) count++;
}
return count;
}
function updateHeistCooldownTexts() {
for (const h of PLANNED_HEISTS_DATA) {
const el = document.getElementById(`heist-cd-${h.id}`);
if (el) {
const cd = (gameState.plannedHeistCooldowns && gameState.plannedHeistCooldowns[h.id]) || 0;
el.textContent = cd > 0 ? `Bekleme: ${formatTime(cd)}` : "Hazır";
}
}
}
function startPlannedHeist(heistId) {
if (guardNotWorking()) return;
const heist = PLANNED_HEISTS_DATA.find(h => h.id === heistId);
if (!heist) return;
if (gameState.level < heist.reqLvl) return;
const cd = (gameState.plannedHeistCooldowns && gameState.plannedHeistCooldowns[heist.id]) || 0;
if (cd > 0) {
showBanner("Ekip Dinleniyor!", `Bu büyük vurgun için <strong>${formatTime(cd)}</strong> daha beklemelisin.`, "danger");
return;
}
if (gameState.stamina < 2) {
showBanner("Yetersiz Dayanıklılık!", "Büyük vurgun başlatmak için en az <strong>2 Dayanıklılık</strong> gerekiyor.", "danger");
return;
}
const app = HEIST_APPROACHES[selectedHeistApproach] || HEIST_APPROACHES.stealth;
const insiderFee = Math.floor(heist.baseCash * app.feeRate);
if (insiderFee > 0 && gameState.cash < insiderFee) {
showBanner("Köstebek Ücreti Yetersiz!", `İçeriden köstebek tutmak için <strong>${formatMoney(insiderFee)}</strong> nakit gerekiyor.`, "danger");
return;
}
if (insiderFee > 0) gameState.cash -= insiderFee;
gameState.stamina -= 2;
if (!gameState.plannedHeistCooldowns) gameState.plannedHeistCooldowns = {};
gameState.plannedHeistCooldowns[heist.id] = heist.cooldownSec;
if (gameState.adRewards && gameState.adRewards.heistAdUsed) {
  delete gameState.adRewards.heistAdUsed[heist.id];
}
activeHeistRun = {
heist,
approachKey: selectedHeistApproach,
capoId: selectedHeistCapo,
stageIdx: 0,
securedCash: 0,
securedXp: 0,
securedLoot: [],
completedStages: 0
};
saveGame();
updateUI();
executeHeistStage();
}
function getHeistStageChance(heist, stageIdx, approachKey, capoId) {
const stats = calculateTotalStats();
const opPower = Math.floor(stats.totalAttack * 1.15 + stats.totalDefense * 0.85);
const app = HEIST_APPROACHES[approachKey] || HEIST_APPROACHES.stealth;
const stage = heist.stages[stageIdx];
const ratio = opPower / Math.max(1, heist.reqPower);
const powerBonus = ratio >= 1 ? Math.min(18, Math.floor((ratio - 1) * 14)) : Math.max(-28, Math.floor((ratio - 1) * 35));
const capoChance = capoId === "capo_luca" ? 8 : capoId === "capo_elena" ? 6 : 0;
return Math.max(15, Math.min(96, Math.round(stage.baseChance + app.chanceMod + powerBonus + capoChance)));
}
function executeHeistStage() {
if (!activeHeistRun) return;
const run = activeHeistRun;
const stage = run.heist.stages[run.stageIdx];
const app = HEIST_APPROACHES[run.approachKey];
const chance = getHeistStageChance(run.heist, run.stageIdx, run.approachKey, run.capoId);
const success = (Math.random() * 100) < chance;
const heatMult = run.capoId === "capo_tom" ? 0.5 : 1.0;
const heatAdded = Math.max(2, Math.floor(app.heatPerStage * heatMult));
addWantedHeat(heatAdded);
const modal = document.getElementById("modal-heist");
const card = document.getElementById("heist-modal-card");
document.getElementById("heist-modal-stage-tag").innerHTML = `<i class="fa-solid fa-vault mr-1"></i> Aşama ${run.stageIdx + 1} / 3 (Şans: %${chance})`;
document.getElementById("heist-modal-approach-tag").textContent = app.name;
document.getElementById("heist-modal-title").textContent = `${run.heist.name}`;
if (!success) {
SoundFX.playFail();
const dmgMult = (run.capoId === "capo_marco" ? 0.5 : 1.0) * app.damageMult;
const hpLoss = Math.min(Math.max(0, gameState.health - 1), Math.max(6, Math.floor((14 + run.stageIdx * 8) * dmgMult)));
gameState.health = Math.max(1, gameState.health - hpLoss);
card.className = "glass-panel rounded-2xl max-w-lg w-full p-6 space-y-4 border-2 border-crimson-600 shadow-2xl";
document.getElementById("heist-modal-visual").innerHTML = `
<div class="text-center py-2 space-y-2">
<i class="fa-solid fa-skull-crossbones text-4xl text-crimson-500"></i>
<div class="font-bold text-sm text-crimson-400">OPERASYON ÇÖKTÜ — ${stage.title}</div>
</div>
`;
document.getElementById("heist-modal-narrative").textContent = `Güvenlik güçleri baskını bastırdı! Biriktirdiğin vurgunu bırakıp canını kurtarmak için kaçmak zorunda kaldın (-${hpLoss} HP, +${heatAdded}% Aranma).`;
document.getElementById("heist-modal-loot").innerHTML = `<span class="text-crimson-300 font-bold">Kaybedilen Birikmiş Ganimet: ${formatMoney(run.securedCash)}</span>`;
document.getElementById("heist-modal-actions").innerHTML = `
<button onclick="closeHeistModal()" class="sm:col-span-2 py-3 rounded-xl bg-crimson-700 hover:bg-crimson-600 text-white font-extrabold text-sm">
Olay Yerinden Uzaklaş
</button>
`;
addLog(`Büyük Vurgun başarısız: ${run.heist.name} (Aşama ${run.stageIdx + 1}, -${hpLoss} HP).`, "danger");
activeHeistRun = null;
saveGame();
updateUI();
modal.classList.remove("hidden");
return;
}
SoundFX.playCash();
const pb = getPassiveBonuses();
const capoCashMult = run.capoId === "capo_elena" ? 1.25 : run.capoId === "capo_salvatore" ? 1.20 : 1.0;
run.completedStages = run.stageIdx + 1;
run.securedCash = Math.floor(run.heist.baseCash * stage.mult * pb.heistCashMult * capoCashMult);
run.securedXp = Math.floor(run.heist.baseXp * stage.mult * pb.heistXpMult);
if (run.stageIdx >= 1) {
const lootId = run.heist.lootTier[Math.floor(Math.random() * run.heist.lootTier.length)];
if (lootId) run.securedLoot.push(lootId);
}
const isFinal = run.stageIdx >= 2;
const nextChance = !isFinal ? getHeistStageChance(run.heist, run.stageIdx + 1, run.approachKey, run.capoId) : 0;
const nextMult = !isFinal ? run.heist.stages[run.stageIdx + 1].mult : stage.mult;
card.className = "glass-panel rounded-2xl max-w-lg w-full p-6 space-y-4 border-2 border-emerald-500/80 shadow-2xl";
document.getElementById("heist-modal-visual").innerHTML = `
<div class="flex items-center justify-between text-xs">
${[0, 1, 2].map(i => `
<div class="flex-1 text-center px-1">
<div class="h-2 rounded-full ${i < run.completedStages ? 'bg-emerald-400' : 'bg-noir-800'}"></div>
<span class="text-[10px] mt-1 block ${i < run.completedStages ? 'text-emerald-400 font-bold' : 'text-zinc-500'}">Aşama ${i + 1}</span>
</div>
`).join("")}
</div>
<div class="text-center font-bold text-sm text-emerald-300 pt-1">
<i class="fa-solid fa-circle-check mr-1"></i> ${stage.title} Başarılı!
</div>
`;
document.getElementById("heist-modal-narrative").textContent = stage.text;
const lootNames = run.securedLoot.map(id => ITEMS_DATA.find(x => x.id === id)?.name || id);
document.getElementById("heist-modal-loot").innerHTML = `
<div>
<span class="text-zinc-400 block text-[10px]">Çantadaki Garanti Ganimet</span>
<strong class="text-emerald-400 text-base">${formatMoney(run.securedCash)}</strong>
<span class="text-sky-400 font-bold ml-2">+${run.securedXp} XP</span>
</div>
${lootNames.length > 0 ? `<div class="text-purple-300 font-bold text-[11px]"><i class="fa-solid fa-gift mr-1"></i>${lootNames.join(", ")}</div>` : ''}
`;
if (isFinal) {
document.getElementById("heist-modal-actions").innerHTML = `
<button onclick="cashOutHeist(true)" class="sm:col-span-2 py-3 rounded-xl bg-gradient-to-r from-gold-600 to-amber-500 hover:from-gold-500 hover:to-amber-400 text-noir-950 font-extrabold text-sm shadow-lg">
<i class="fa-solid fa-crown mr-1"></i> Efsanevi Vurgunu Tamamla & Ganimeti Al (+1 YP)!
</button>
`;
} else {
document.getElementById("heist-modal-actions").innerHTML = `
<button onclick="cashOutHeist(false)" class="py-3 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-noir-950 font-extrabold text-xs shadow">
<i class="fa-solid fa-person-running mr-1"></i> Ganimeti Al & Kaç (${formatMoney(run.securedCash)})
</button>
<button onclick="advanceHeistStage()" class="py-3 px-3 rounded-xl bg-gradient-to-r from-crimson-700 to-amber-600 hover:from-crimson-600 hover:to-amber-500 text-white font-extrabold text-xs shadow">
<i class="fa-solid fa-fire mr-1"></i> Devam Et (%${nextChance} Şans • ${nextMult}x Ödül)
</button>
`;
}
modal.classList.remove("hidden");
}
function advanceHeistStage() {
if (!activeHeistRun) return;
activeHeistRun.stageIdx += 1;
executeHeistStage();
}
function cashOutHeist(isFullClear) {
if (!activeHeistRun) return;
const run = activeHeistRun;
activeHeistRun = null;
gameState.cash += run.securedCash;
recordCashEarned(run.securedCash);
trackContractProgress("cash", run.securedCash);
trackContractProgress("jobs", run.completedStages);
for (const lid of run.securedLoot) {
gameState.inventory[lid] = (gameState.inventory[lid] || 0) + 1;
}
if (isFullClear) {
gameState.skillPoints += 1;
SoundFX.playLevelUp();
} else {
SoundFX.playCash();
}
gainXp(run.securedXp);
document.getElementById("modal-heist").classList.add("hidden");
addLog(`Büyük Vurgun tamamlandı (${run.heist.name} - ${run.completedStages}/3 Aşama): +${formatMoney(run.securedCash)}, +${run.securedXp} XP.`, "gold");
showBanner(
`Büyük Vurgun Başarılı: ${run.heist.name}!`,
`<strong>${run.completedStages}/3 Aşama</strong> geçildi!<br>Ganimet: <strong class="text-emerald-400">+${formatMoney(run.securedCash)}</strong> | <strong class="text-sky-400">+${run.securedXp} XP</strong>${isFullClear ? ' | <strong class="text-gold-400">+1 Yetenek Puanı</strong>' : ''}`,
"success"
);
saveGame();
updateUI();
}
function closeHeistModal() {
activeHeistRun = null;
document.getElementById("modal-heist").classList.add("hidden");
}
// ---- SÜRELİ SUÇ KONTRATLARI ----
function generateContracts(notify = false) {
const lvl = gameState.level || 1;
const templates = [
{ type: "jobs", title: "Sokak Operasyonları", target: 4 + Math.min(8, Math.floor(lvl / 2)), desc: t => `Toplam ${t} adet suç operasyonu veya soygun tamamla.`, icon: "fa-briefcase" },
{ type: "wins", title: "Bölge Gözdağı", target: 2 + Math.min(5, Math.floor(lvl / 3)), desc: t => `Rakip çetelere karşı ${t} çatışma kazan veya gözdağı ver.`, icon: "fa-skull-crossbones" },
{ type: "cash", title: "Hızlı Nakit Akışı", target: Math.floor(45 * Math.pow(1.30, Math.min(20, lvl - 1))), desc: t => `Herhangi bir kaynaktan toplam ${formatMoney(t)} nakit kazan.`, icon: "fa-sack-dollar" },
{ type: "items", title: "Cephanelik Takviyesi", target: 2 + Math.min(4, Math.floor(lvl / 4)), desc: t => `Dükkandan ${t} ekipman satın al veya tezgahında birleştir.`, icon: "fa-gun" },
{ type: "club_units", title: "Gece Kulübü Dağıtımı", target: 15 + lvl * 5, desc: t => `Gece Kulübünde VIP müşterilere toplam ${t} birim mal sat.`, icon: "fa-martini-glass-citrus" }
];
const shuffled = [...templates].sort(() => Math.random() - 0.5);
// Tesis yoksa club_units kontratını sona at
const hasFac = getBuiltFacilitiesCount() > 0;
const filtered = hasFac ? shuffled : shuffled.filter(x => x.type !== "club_units");
const chosen = filtered.slice(0, 3);
gameState.contracts = chosen.map((tpl, idx) => {
const rewardCash = Math.floor((55 + lvl * 65) * (1 + idx * 0.25));
const rewardXp = Math.floor((45 + lvl * 28) * (1 + idx * 0.2));
const rewardSp = idx === 2 ? 1 : 0;
return {
id: `c_${Date.now()}_${idx}`,
type: tpl.type,
title: tpl.title,
desc: tpl.desc(tpl.target),
icon: tpl.icon,
target: tpl.target,
progress: 0,
rewardCash,
rewardXp,
rewardSp,
claimed: false
};
});
if (notify) {
addLog("Yeni süreli suç kontratları yeraltı ağına düştü!", "info");
}
}
function trackContractProgress(type, amount) {
if (!Array.isArray(gameState.contracts) || amount <= 0) return;
for (const c of gameState.contracts) {
if (!c.claimed && c.type === type && c.progress < c.target) {
c.progress = Math.min(c.target, c.progress + amount);
}
}
}
function getReadyContractsCount() {
if (!Array.isArray(gameState.contracts)) return 0;
return gameState.contracts.filter(c => !c.claimed && c.progress >= c.target).length;
}
function claimContract(contractId) {
const c = (gameState.contracts || []).find(x => x.id === contractId);
if (!c || c.claimed || c.progress < c.target) return;
c.claimed = true;
gameState.contractsCompleted = (gameState.contractsCompleted || 0) + 1;
gameState.cash += c.rewardCash;
recordCashEarned(c.rewardCash);
if (c.rewardSp > 0) gameState.skillPoints += c.rewardSp;
gainXp(c.rewardXp);
SoundFX.playCash();
addLog(`Suç kontratı tamamlandı: "${c.title}" (+${formatMoney(c.rewardCash)}, +${c.rewardXp} XP).`, "gold");
showBanner("Kontrat Ödülü Alındı!", `<strong>${c.title}</strong> teslim edildi: <strong class="text-emerald-400">+${formatMoney(c.rewardCash)}</strong>, <strong class="text-sky-400">+${c.rewardXp} XP</strong>${c.rewardSp > 0 ? ', <strong class="text-gold-400">+1 YP</strong>' : ''}`, "success");
saveGame();
updateUI();
}
function refreshContractsManual() {
const fee = Math.floor(20 + gameState.level * 18);
if (gameState.cash < fee) {
showBanner("Yetersiz Nakit!", `Kontrat listesini yenilemek için <strong>${formatMoney(fee)}</strong> nakit gerekiyor.`, "danger");
return;
}
gameState.cash -= fee;
generateContracts(false);
gameState.timers.contracts = 1200;
SoundFX.playClick();
showBanner("Kontratlar Yenilendi!", "Yeraltı ağından 3 yeni süreli kontrat alındı.", "info");
saveGame();
updateUI();
}
function renderHeistsTab() {
const readyCon = getReadyContractsCount();
const subBadge = document.getElementById("contracts-sub-badge");
if (subBadge) {
if (readyCon > 0) {
subBadge.classList.remove("hidden");
subBadge.textContent = readyCon;
} else {
subBadge.classList.add("hidden");
}
}
if (activeHeistSubTab === "planned") {
const hiredCapos = COUNCIL_DATA.filter(c => isCouncilActive(c.id));
const setupEl = document.getElementById("planned-heist-setup");
setupEl.innerHTML = `
<div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
<div class="space-y-2">
<span class="text-xs font-extrabold uppercase tracking-wider text-gold-400 block">1. Operasyon Yaklaşımını Seç</span>
<div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
${Object.entries(HEIST_APPROACHES).map(([k, app]) => `
<button onclick="selectHeistApproach('${k}')" class="p-2.5 rounded-xl border text-left transition-all ${selectedHeistApproach === k ? 'bg-crimson-950/70 border-gold-400 text-white shadow' : 'bg-noir-950/80 border-noir-800 text-zinc-400 hover:border-noir-600'}">
<div class="font-extrabold text-xs ${selectedHeistApproach === k ? 'text-gold-400' : 'text-white'}">${app.name}</div>
<div class="text-[10px] mt-1 leading-snug">${app.desc}</div>
</button>
`).join("")}
</div>
</div>
<div class="space-y-2">
<span class="text-xs font-extrabold uppercase tracking-wider text-amber-400 block">2. Operasyon Lideri (Aile Konseyi Teğmeni)</span>
<select onchange="selectHeistCapo(this.value)" class="w-full bg-noir-950 border border-noir-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-gold-500">
<option value="none" ${selectedHeistCapo === 'none' ? 'selected' : ''}>-- Lider Seçilmedi (Standart Ekip) --</option>
${hiredCapos.map(c => {
const bDesc = c.id === 'capo_luca' ? '+%8 Başarı Şansı' : c.id === 'capo_tom' ? '-%50 Aranma Isısı' : c.id === 'capo_elena' ? '+%25 Ganimet & +%6 Şans' : c.id === 'capo_salvatore' ? '+%20 Nakit Ganimet' : '-%50 Alınan Hasar';
return `<option value="${c.id}" ${selectedHeistCapo === c.id ? 'selected' : ''}>${c.name} (${bDesc})</option>`;
}).join("")}
</select>
<p class="text-[11px] text-zinc-400">
${hiredCapos.length === 0 ? 'İpucu: Profil → Aile Konseyi sekmesinden Capo atayarak büyük vurgunlara güçlü bonuslar ekle!' : 'Seçtiğin teğmen operasyon boyunca 3 aşamada da bonusunu uygular.'}
</p>
</div>
</div>
`;
const grid = document.getElementById("planned-heists-grid");
const app = HEIST_APPROACHES[selectedHeistApproach];
grid.innerHTML = PLANNED_HEISTS_DATA.map(h => {
const locked = gameState.level < h.reqLvl;
const cd = (gameState.plannedHeistCooldowns && gameState.plannedHeistCooldowns[h.id]) || 0;
const c1 = getHeistStageChance(h, 0, selectedHeistApproach, selectedHeistCapo);
const c3 = getHeistStageChance(h, 2, selectedHeistApproach, selectedHeistCapo);
const fee = Math.floor(h.baseCash * app.feeRate);
const canStart = !locked && cd <= 0 && gameState.stamina >= 2 && gameState.cash >= fee;
const adUsedForHeist = Boolean(gameState.adRewards && gameState.adRewards.heistAdUsed && gameState.adRewards.heistAdUsed[h.id]);
const heistAdRem = typeof getAdRemaining === "function" ? getAdRemaining("heist_cd") : 0;
return `
<div class="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4 border ${locked ? 'border-noir-800 opacity-65' : cd > 0 ? 'border-noir-700' : 'border-gold-500/45'}">
<div class="space-y-2.5">
<div class="flex items-start justify-between gap-2">
<div>
<span class="text-[10px] font-extrabold uppercase tracking-wider ${locked ? 'text-zinc-500' : 'text-gold-400'}">3 Aşamalı Büyük Vurgun • Sv.${h.reqLvl}+</span>
<h3 class="font-mafia text-lg font-bold text-white">${h.name}</h3>
</div>
<span id="heist-cd-${h.id}" class="text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg ${cd > 0 ? 'bg-noir-950 text-amber-400 border border-amber-700/50' : 'bg-emerald-950/70 text-emerald-400 border border-emerald-700/50'}">
${cd > 0 ? `Bekleme: ${formatTime(cd)}` : 'Hazır'}
</span>
</div>
<p class="text-xs text-zinc-300 leading-relaxed">${h.desc}</p>
<div class="grid grid-cols-3 gap-2 bg-noir-950/90 p-2.5 rounded-xl border border-noir-800 text-[11px]">
<div>
<span class="text-zinc-500 block text-[9px]">Aşama 1–3 Şans</span>
<strong class="text-emerald-400">%${c1} → %${c3}</strong>
</div>
<div>
<span class="text-zinc-500 block text-[9px]">Maks. Ganimet</span>
<strong class="text-gold-400">~${formatMoney(h.baseCash * h.stages[2].mult)}</strong>
</div>
<div>
<span class="text-zinc-500 block text-[9px]">Önerilen Güç</span>
<strong class="text-sky-400">${h.reqPower.toLocaleString()}</strong>
</div>
</div>
</div>
<div class="space-y-2">
  <button onclick="startPlannedHeist('${h.id}')" ${!canStart ? 'disabled' : ''} class="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-crimson-700 to-amber-600 hover:from-crimson-600 hover:to-amber-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold text-xs sm:text-sm shadow transition-all flex items-center justify-center gap-2">
    <i class="fa-solid fa-masks-theater"></i> ${locked ? `Seviye ${h.reqLvl} Gerekli` : cd > 0 ? 'Ekip Hazırlanıyor...' : `Vurgunu Başlat (2 Day.${fee > 0 ? ` + ${formatMoney(fee)}` : ''})`}
  </button>
  ${!locked && cd > 0 ? `
    <button onclick="watchRewardedAd('heist_cd', { heistId: '${h.id}' })" ${adUsedForHeist || heistAdRem <= 0 ? 'disabled' : ''} class="w-full py-2 px-3 rounded-xl bg-amber-600/20 hover:bg-amber-600/35 border border-gold-500/50 disabled:opacity-40 disabled:cursor-not-allowed text-gold-300 font-extrabold text-xs transition-all flex items-center justify-center gap-1.5">
      <i class="fa-solid fa-clapperboard"></i> ${adUsedForHeist ? 'Bu Bekleme Süresi Kısaltıldı' : `Reklam İzle: Beklemeyi %50 Kısalt (${heistAdRem}/${typeof AD_LIMITS !== "undefined" ? AD_LIMITS.heist_cd : 4})`}
    </button>
  ` : ''}
</div>
</div>
`;
}).join("");
} else {
const fee = Math.floor(20 + gameState.level * 18);
document.getElementById("contracts-header-bar").innerHTML = `
<div class="text-xs space-y-0.5">
<div class="font-bold text-gold-400 flex items-center gap-2">
<i class="fa-solid fa-clock"></i> Yeni Kontratlara Kalan Süre: <span id="contracts-timer-display" class="font-mono text-white text-sm">${formatTime(gameState.timers.contracts || 1200)}</span>
</div>
<p class="text-zinc-400">Tamamlanan Toplam Kontrat: <strong class="text-emerald-400">${gameState.contractsCompleted || 0}</strong></p>
</div>
<button onclick="refreshContractsManual()" ${gameState.cash < fee ? 'disabled' : ''} class="px-4 py-2 rounded-xl bg-noir-800 hover:bg-noir-700 border border-gold-500/40 disabled:opacity-40 text-gold-400 font-bold text-xs flex items-center gap-1.5 self-start sm:self-auto">
<i class="fa-solid fa-rotate"></i> Yeni Kontrat Ara (${formatMoney(fee)})
</button>
`;
document.getElementById("contracts-grid").innerHTML = (gameState.contracts || []).map(c => {
const pct = Math.min(100, Math.round((c.progress / c.target) * 100));
const isDone = c.progress >= c.target;
return `
<div class="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4 border ${c.claimed ? 'border-emerald-700/40 opacity-75' : isDone ? 'border-gold-400 bg-amber-950/15' : 'border-noir-800'}">
<div class="space-y-3">
<div class="flex items-center gap-3">
<div class="w-11 h-11 rounded-xl bg-noir-950 border border-noir-700 flex items-center justify-center text-lg text-gold-400">
<i class="fa-solid ${c.icon}"></i>
</div>
<div>
<span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-400 block">Süreli Kontrat</span>
<h4 class="font-bold text-sm text-white">${c.title}</h4>
</div>
</div>
<p class="text-xs text-zinc-300 leading-relaxed">${c.desc}</p>
<div class="space-y-1">
<div class="flex justify-between text-[11px] font-mono">
<span class="text-zinc-400">İlerleme</span>
<span class="font-bold text-white">${c.progress.toLocaleString()} / ${c.target.toLocaleString()}</span>
</div>
<div class="w-full bg-noir-950 h-2 rounded-full overflow-hidden border border-noir-800">
<div class="${c.claimed || isDone ? 'bg-emerald-400' : 'bg-gold-500'} h-full transition-all" style="width: ${pct}%"></div>
</div>
</div>
<div class="flex flex-wrap gap-2 text-[11px] bg-noir-950/90 px-2.5 py-1.5 rounded-lg border border-noir-800">
<span class="text-emerald-400 font-bold">+${formatMoney(c.rewardCash)}</span>
<span class="text-sky-400 font-bold">+${c.rewardXp} XP</span>
${c.rewardSp > 0 ? `<span class="text-gold-400 font-bold">+${c.rewardSp} YP</span>` : ''}
</div>
</div>
${c.claimed ? `
<div class="w-full py-2.5 rounded-xl bg-emerald-950/70 border border-emerald-700/50 text-emerald-400 font-extrabold text-xs text-center">
<i class="fa-solid fa-check mr-1"></i> Ödül Toplandı
</div>
` : isDone ? `
<button onclick="claimContract('${c.id}')" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-amber-500 hover:from-gold-500 hover:to-amber-400 text-noir-950 font-extrabold text-xs shadow-lg animate-pulse-fast">
<i class="fa-solid fa-gift mr-1"></i> Kontrat Ödülünü Topla
</button>
` : `
<div class="w-full py-2.5 rounded-xl bg-noir-950 border border-noir-800 text-zinc-500 font-bold text-xs text-center">
Devam Ediyor (%${pct})
</div>
`}
</div>
`;
}).join("");
}
}
// ==========================================
// 16. GECE KULÜBÜ — YERALTI KUMAR MASASI (BLACKJACK & BARBUT)
// ==========================================
let activeClubSubTab = "bar";
let bjState = { active: false, bet: 0, deck: [], player: [], dealer: [] };
function switchClubSubTab(sub) {
activeClubSubTab = sub;
const barView = document.getElementById("club-view-bar");
const casView = document.getElementById("club-view-casino");
const barBtn = document.getElementById("club-sub-bar");
const casBtn = document.getElementById("club-sub-casino");
if (sub === "bar") {
barView.classList.remove("hidden");
casView.classList.add("hidden");
barBtn.className = "px-4 py-2 rounded-lg text-xs font-extrabold transition-all bg-purple-700 text-white shadow flex items-center gap-1.5";
casBtn.className = "px-4 py-2 rounded-lg text-xs font-extrabold transition-all text-zinc-300 hover:text-white flex items-center gap-1.5";
} else {
casView.classList.remove("hidden");
barView.classList.add("hidden");
casBtn.className = "px-4 py-2 rounded-lg text-xs font-extrabold transition-all bg-gold-500 text-noir-950 shadow flex items-center gap-1.5";
barBtn.className = "px-4 py-2 rounded-lg text-xs font-extrabold transition-all text-zinc-300 hover:text-white flex items-center gap-1.5";
document.getElementById("barbut-streak").textContent = `Seri: ${gameState.barbutStreak || 0}`;
}
}
function setCasinoBet(game, amt) {
const input = document.getElementById(game === "bj" ? "bj-bet-input" : "barbut-bet-input");
if (input) input.value = amt;
SoundFX.playClick();
}
function setCasinoBetPct(game, pct) {
const amt = Math.max(5, Math.floor(gameState.cash * pct));
setCasinoBet(game, amt);
}
function createBjDeck() {
const suits = ["♠", "♥", "♦", "♣"];
const ranks = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const deck = [];
for (const s of suits) {
for (const r of ranks) deck.push({ s, r });
}
return deck.sort(() => Math.random() - 0.5);
}
function handScore(hand) {
let total = 0;
let aces = 0;
for (const c of hand) {
if (c.r === "A") { total += 11; aces++; }
else if (["K", "Q", "J"].includes(c.r)) total += 10;
else total += parseInt(c.r);
}
while (total > 21 && aces > 0) {
total -= 10;
aces--;
}
return total;
}
function renderCardHtml(card, hidden = false) {
if (hidden) {
return `<div class="playing-card playing-card-back"><i class="fa-solid fa-crown text-lg"></i></div>`;
}
const isRed = card.s === "♥" || card.s === "♦";
const col = isRed ? "text-crimson-600" : "text-noir-950";
return `
<div class="playing-card ${col}">
<div class="text-xs leading-none">${card.r}</div>
<div class="text-xl text-center leading-none">${card.s}</div>
<div class="text-xs leading-none text-right">${card.r}</div>
</div>
`;
}
function renderBjTable(revealDealer = false, msg = null) {
document.getElementById("bj-bet-badge").textContent = `Bahis: ${formatMoney(bjState.bet)}`;
document.getElementById("bj-player-cards").innerHTML = bjState.player.map(c => renderCardHtml(c, false)).join("");
document.getElementById("bj-dealer-cards").innerHTML = bjState.dealer.map((c, idx) => renderCardHtml(c, !revealDealer && idx === 1)).join("");
const pScore = handScore(bjState.player);
document.getElementById("bj-player-score").textContent = pScore;
document.getElementById("bj-dealer-score").textContent = revealDealer ? handScore(bjState.dealer) : handScore([bjState.dealer[0]]) + " + ?";
if (msg !== null) {
document.getElementById("bj-status-msg").innerHTML = msg;
}
const betCtrl = document.getElementById("bj-bet-controls");
const playCtrl = document.getElementById("bj-play-controls");
const dblBtn = document.getElementById("bj-double-btn");
if (bjState.active) {
betCtrl.classList.add("hidden");
playCtrl.classList.remove("hidden");
if (dblBtn) dblBtn.disabled = bjState.player.length !== 2 || gameState.cash < bjState.bet;
} else {
betCtrl.classList.remove("hidden");
playCtrl.classList.add("hidden");
}
}
function bjDeal() {
if (guardNotWorking()) return;
const bet = parseInt(document.getElementById("bj-bet-input").value);
if (isNaN(bet) || bet < 5) {
showBanner("Geçersiz Bahis", "Minimum masa bahsi <strong>$5</strong> olmalıdır.", "danger");
return;
}
if (gameState.cash < bet) {
showBanner("Yetersiz Nakit", `Bu masada oynamak için <strong>${formatMoney(bet)}</strong> nakit gerekiyor.`, "danger");
return;
}
gameState.cash -= bet;
const deck = createBjDeck();
bjState = {
active: true,
bet,
deck,
player: [deck.pop(), deck.pop()],
dealer: [deck.pop(), deck.pop()]
};
SoundFX.playCard();
const pScore = handScore(bjState.player);
if (pScore === 21) {
const win = Math.floor(bet * 2.5);
gameState.cash += win;
recordCashEarned(win - bet);
bjState.active = false;
SoundFX.playLevelUp();
renderBjTable(true, `<span class="text-gold-400">BLACKJACK! 2.5x Kazandın: +${formatMoney(win)}!</span>`);
addLog(`Yeraltı Blackjack'te DOĞAL 21! +${formatMoney(win - bet)} net kâr.`, "gold");
} else {
renderBjTable(false, "Kart çekebilir, kalabilir veya 2x katlayabilirsin.");
}
saveGame();
updateUI();
}
function bjHit() {
if (!bjState.active) return;
bjState.player.push(bjState.deck.pop());
SoundFX.playCard();
const pScore = handScore(bjState.player);
if (pScore > 21) {
bjState.active = false;
SoundFX.playFail();
renderBjTable(true, `<span class="text-crimson-400">Patladın (${pScore})! Krupiye ${formatMoney(bjState.bet)} bahsi aldı.</span>`);
saveGame();
updateUI();
} else if (pScore === 21) {
bjStand();
} else {
renderBjTable(false, `Elin ${pScore}. Devam mı, tamam mı?`);
}
}
function bjDouble() {
if (!bjState.active || bjState.player.length !== 2 || gameState.cash < bjState.bet) return;
gameState.cash -= bjState.bet;
bjState.bet *= 2;
bjState.player.push(bjState.deck.pop());
SoundFX.playCard();
const pScore = handScore(bjState.player);
if (pScore > 21) {
bjState.active = false;
SoundFX.playFail();
renderBjTable(true, `<span class="text-crimson-400">2x Katladın ama patladın (${pScore})!</span>`);
saveGame();
updateUI();
} else {
bjStand();
}
}
function bjStand() {
if (!bjState.active) return;
bjState.active = false;
while (handScore(bjState.dealer) < 17) {
bjState.dealer.push(bjState.deck.pop());
}
const pScore = handScore(bjState.player);
const dScore = handScore(bjState.dealer);
if (dScore > 21 || pScore > dScore) {
const win = bjState.bet * 2;
gameState.cash += win;
recordCashEarned(bjState.bet);
SoundFX.playCash();
renderBjTable(true, `<span class="text-emerald-400">KAZANDIN! (${pScore} vs ${dScore}) → +${formatMoney(win)}</span>`);
} else if (pScore === dScore) {
gameState.cash += bjState.bet;
SoundFX.playClick();
renderBjTable(true, `<span class="text-amber-300">Berabere (${pScore})! Bahsin iade edildi.</span>`);
} else {
SoundFX.playFail();
renderBjTable(true, `<span class="text-crimson-400">Kaybettin (${pScore} vs ${dScore}). Krupiye masayı topladı.</span>`);
}
saveGame();
updateUI();
}
const DICE_ICONS = ["", "fa-dice-one", "fa-dice-two", "fa-dice-three", "fa-dice-four", "fa-dice-five", "fa-dice-six"];
function playBarbut(choice) {
if (guardNotWorking()) return;
const bet = parseInt(document.getElementById("barbut-bet-input").value);
if (isNaN(bet) || bet < 5) {
showBanner("Geçersiz Bahis", "Barbut masasında minimum bahis <strong>$5</strong>'dir.", "danger");
return;
}
if (gameState.cash < bet) {
showBanner("Yetersiz Nakit", `Zar atmak için <strong>${formatMoney(bet)}</strong> nakit gerekiyor.`, "danger");
return;
}
gameState.cash -= bet;
const d1 = 1 + Math.floor(Math.random() * 6);
const d2 = 1 + Math.floor(Math.random() * 6);
const sum = d1 + d2;
const el1 = document.getElementById("barbut-die-1");
const el2 = document.getElementById("barbut-die-2");
el1.innerHTML = `<i class="fa-solid ${DICE_ICONS[d1]}"></i>`;
el2.innerHTML = `<i class="fa-solid ${DICE_ICONS[d2]}"></i>`;
el1.classList.remove("anim-dice");
el2.classList.remove("anim-dice");
void el1.offsetWidth;
el1.classList.add("anim-dice");
el2.classList.add("anim-dice");
document.getElementById("barbut-total").textContent = sum;
let mult = 0;
if (choice === "low" && sum <= 6) mult = 2;
else if (choice === "high" && sum >= 8) mult = 2;
else if (choice === "seven" && sum === 7) mult = 5;
const msgEl = document.getElementById("barbut-status-msg");
if (mult > 0) {
const win = bet * mult;
gameState.cash += win;
recordCashEarned(win - bet);
gameState.barbutStreak = (gameState.barbutStreak || 0) + 1;
if (mult === 5) SoundFX.playLevelUp();
else SoundFX.playCash();
msgEl.innerHTML = `<span class="text-emerald-400">ZAR TUTTU (${d1}+${d2}=${sum})! ${mult}x Kazanç: +${formatMoney(win)}!</span>`;
} else {
gameState.barbutStreak = 0;
SoundFX.playDice();
msgEl.innerHTML = `<span class="text-crimson-400">Gelmedi (${d1}+${d2}=${sum}). Masa ${formatMoney(bet)} aldı.</span>`;
}
document.getElementById("barbut-streak").textContent = `Seri: ${gameState.barbutStreak}`;
saveGame();
updateUI();
}
// ==========================================
// 17. KAYIT DIŞA / İÇE AKTARMA (SAVE EXPORT / IMPORT)
// ==========================================
function openSaveModal() {
saveGame();
const jsonStr = JSON.stringify(gameState);
const b64 = btoa(unescape(encodeURIComponent(jsonStr)));
document.getElementById("save-export-box").value = b64;
document.getElementById("save-import-box").value = "";
document.getElementById("modal-save-io").classList.remove("hidden");
}
function copyExportSave() {
const box = document.getElementById("save-export-box");
box.select();
try {
navigator.clipboard.writeText(box.value);
SoundFX.playClick();
showBanner("Kayıt Kodu Kopyalandı!", "Yedek kodun panoya kopyalandı. İstediğin yere güvenle saklayabilirsin.", "success");
} catch (e) {
document.execCommand("copy");
showBanner("Kayıt Kodu Kopyalandı!", "Yedek kodun seçildi ve kopyalandı.", "success");
}
}
function importSaveCode() {
const raw = document.getElementById("save-import-box").value.trim();
if (!raw) {
showBanner("Kod Boş!", "Lütfen geçerli bir kayıt kodu yapıştır.", "danger");
return;
}
try {
const jsonStr = decodeURIComponent(escape(atob(raw)));
const parsed = JSON.parse(jsonStr);
if (!parsed || typeof parsed.level !== "number" || typeof parsed.cash !== "number") {
throw new Error("Geçersiz kayıt formatı");
}
localStorage.setItem(getActiveStorageKey(), JSON.stringify(parsed));
closeModal("modal-save-io");
loadGame();
if (currentAuthUser) saveGame(true);
SoundFX.playLevelUp();
showBanner("Kayıt Başarıyla Yüklendi!", `Hoş geldin <strong>Don ${gameState.name}</strong> (Sv.${gameState.level})! İlerlemen geri yüklendi.`, "success");
} catch (e) {
SoundFX.playFail();
showBanner("Geçersiz Kayıt Kodu!", "Yapıştırdığın kod bozuk veya eksik görünüyor. Lütfen tam kodu kopyaladığından emin ol.", "danger");
}
}
// ==========================================
// 18. SUPABASE ÜYELİK (KULLANICI ADI + ŞİFRE), BULUT KAYIT & LİDERLİK TABLOSU
// ==========================================
const SUPABASE_URL = "https://moudbhnmomyjzpigjcqy.supabase.co";
const SUPABASE_KEY = "sb_publishable_OgQyhbriww8mVOzceAPCkQ_tIYwwE8O";
const SYNTHETIC_EMAIL_DOMAIN = "cetesavaslari.com";

let supabaseClient = null;
let currentAuthUser = null;
let authModalMode = "login";
let cloudSaveTimer = null;
let isCloudSaving = false;
let lastCloudSyncTime = null;
let cloudSyncState = "idle"; // idle | pending | saving | synced | error
let leaderboardCache = null;
let leaderboardLastFetch = 0;

function initSupabaseClient() {
try {
if (window.supabase && typeof window.supabase.createClient === "function") {
supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
auth: {
persistSession: true,
autoRefreshToken: true,
detectSessionInUrl: false
}
});
}
} catch (e) {
console.error("Supabase istemcisi başlatılamadı:", e);
}
}

function sanitizeUsernameToEmail(rawUsername) {
const trMap = {
"ç": "c", "Ç": "c",
"ğ": "g", "Ğ": "g",
"ı": "i", "İ": "i", "I": "i",
"ö": "o", "Ö": "o",
"ş": "s", "Ş": "s",
"ü": "u", "Ü": "u"
};
let ascii = rawUsername.trim().replace(/[çÇğĞıİIöÖşŞüÜ]/g, ch => trMap[ch] || ch).toLowerCase();
ascii = ascii.replace(/[^a-z0-9._-]/g, "");
return `${ascii}@${SYNTHETIC_EMAIL_DOMAIN}`;
}

function validateUsername(rawUsername) {
const clean = rawUsername.trim();
if (clean.length < 3 || clean.length > 20) {
return "Kullanıcı adı 3 ile 20 karakter arasında olmalıdır.";
}
if (!/^[a-zA-Z0-9çÇğĞıİöÖşŞüÜ_-]+$/.test(clean)) {
return "Kullanıcı adında yalnızca harf, rakam, alt çizgi (_) ve tire (-) kullanabilirsin.";
}
const emailLocal = sanitizeUsernameToEmail(clean).split("@")[0];
if (emailLocal.length < 3) {
return "Kullanıcı adı en az 3 geçerli karakter içermelidir.";
}
return null;
}

function getDisplayUsername(user) {
if (!user) return "Misafir";
if (user.user_metadata && user.user_metadata.username) return user.user_metadata.username;
if (user.email) return user.email.split("@")[0];
return "Don";
}

function updateAuthHUD() {
const iconEl = document.getElementById("hud-auth-icon");
const statusEl = document.getElementById("hud-auth-status-label");
const userEl = document.getElementById("hud-auth-user");
const dotEl = document.getElementById("hud-cloud-dot");
const btnEl = document.getElementById("hud-auth-btn");
if (!btnEl) return;

if (currentAuthUser) {
const uname = getDisplayUsername(currentAuthUser);
iconEl.className = "fa-solid fa-cloud text-emerald-400";
userEl.textContent = uname;
userEl.className = "font-bold text-white text-xs max-w-[95px] truncate";
dotEl.classList.remove("hidden");
if (cloudSyncState === "saving" || cloudSyncState === "pending") {
statusEl.textContent = "Kaydediliyor...";
dotEl.className = "w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse-fast";
btnEl.className = "bg-noir-950/90 hover:bg-noir-800 border border-amber-500/50 px-2.5 py-1.5 rounded-lg flex items-center gap-2 transition-all shadow";
} else if (cloudSyncState === "error") {
statusEl.textContent = "Kayıt Hatası";
dotEl.className = "w-1.5 h-1.5 rounded-full bg-crimson-500";
btnEl.className = "bg-crimson-950/80 hover:bg-crimson-900 border border-crimson-500/60 px-2.5 py-1.5 rounded-lg flex items-center gap-2 transition-all shadow";
} else {
statusEl.textContent = "Bulut Aktif";
dotEl.className = "w-1.5 h-1.5 rounded-full bg-emerald-400";
btnEl.className = "bg-noir-950/90 hover:bg-noir-800 border border-emerald-600/50 px-2.5 py-1.5 rounded-lg flex items-center gap-2 transition-all shadow";
}
} else {
iconEl.className = "fa-solid fa-right-to-bracket text-gold-400";
statusEl.textContent = "Misafir";
userEl.textContent = "Giriş / Kayıt";
userEl.className = "font-bold text-gold-400 text-xs max-w-[95px] truncate";
dotEl.classList.add("hidden");
btnEl.className = "bg-noir-950/90 hover:bg-noir-800 border border-gold-500/50 px-2.5 py-1.5 rounded-lg flex items-center gap-2 transition-all shadow";
}
}

function setAuthFeedback(message, type = "error") {
const box = document.getElementById("auth-feedback");
if (!box) return;
if (!message) {
box.classList.add("hidden");
box.textContent = "";
return;
}
box.classList.remove("hidden");
if (type === "success") {
box.className = "rounded-xl p-3 text-xs font-semibold border bg-emerald-950/80 border-emerald-600/60 text-emerald-200";
} else if (type === "info") {
box.className = "rounded-xl p-3 text-xs font-semibold border bg-noir-950 border-gold-500/50 text-amber-200";
} else {
box.className = "rounded-xl p-3 text-xs font-semibold border bg-crimson-950/80 border-crimson-600/60 text-crimson-200";
}
box.innerHTML = message;
}

function switchAuthMode(mode) {
authModalMode = mode;
const loginBtn = document.getElementById("auth-tab-login");
const regBtn = document.getElementById("auth-tab-register");
const submitText = document.getElementById("auth-submit-text");
const transferWrap = document.getElementById("auth-transfer-wrap");
const passInput = document.getElementById("auth-password");
setAuthFeedback(null);

if (mode === "login") {
loginBtn.className = "py-2 rounded-lg text-xs font-extrabold transition-all bg-crimson-700 text-white shadow";
regBtn.className = "py-2 rounded-lg text-xs font-extrabold transition-all text-zinc-400 hover:text-white";
submitText.textContent = "Giriş Yap";
transferWrap.classList.add("hidden");
passInput.setAttribute("autocomplete", "current-password");
} else {
regBtn.className = "py-2 rounded-lg text-xs font-extrabold transition-all bg-crimson-700 text-white shadow";
loginBtn.className = "py-2 rounded-lg text-xs font-extrabold transition-all text-zinc-400 hover:text-white";
submitText.textContent = "Hesap Oluştur ve Başla";
passInput.setAttribute("autocomplete", "new-password");
const hasGuestProgress = !currentAuthUser && (gameState.level > 1 || gameState.jobsDone > 0 || gameState.cash !== 15 || gameState.bank > 0);
if (hasGuestProgress) {
document.getElementById("auth-guest-lvl").textContent = gameState.level;
transferWrap.classList.remove("hidden");
} else {
transferWrap.classList.add("hidden");
}
}
}

function openAuthModal(mode = "login") {
switchAuthMode(mode);
document.getElementById("modal-auth").classList.remove("hidden");
setTimeout(() => {
const uInput = document.getElementById("auth-username");
if (uInput) uInput.focus();
}, 60);
}

function openAuthOrAccountModal() {
if (currentAuthUser) {
openAccountModal();
} else {
openAuthModal("login");
}
}

function openAccountModal() {
if (!currentAuthUser) return;
const stats = calculateTotalStats();
document.getElementById("acc-modal-username").textContent = `Don ${gameState.name} (@${getDisplayUsername(currentAuthUser)})`;
document.getElementById("acc-stats-summary").textContent = `Sv.${gameState.level} • ${(stats.totalAttack + stats.totalDefense).toLocaleString()} Güç`;
const statusEl = document.getElementById("acc-sync-status");
if (cloudSyncState === "saving" || cloudSyncState === "pending") {
statusEl.textContent = "Senkronize ediliyor...";
statusEl.className = "font-bold text-amber-400";
} else if (cloudSyncState === "error") {
statusEl.textContent = "Hata (Tekrar dene)";
statusEl.className = "font-bold text-crimson-400";
} else {
statusEl.textContent = "Bulut ile Güncel";
statusEl.className = "font-bold text-emerald-400";
}
document.getElementById("acc-last-sync").textContent = lastCloudSyncTime
? lastCloudSyncTime.toLocaleTimeString("tr-TR")
: "Henüz yapılmadı";
document.getElementById("modal-account").classList.remove("hidden");
}

function continueAsGuest() {
sessionStorage.setItem("cete_guest_dismissed", "1");
closeModal("modal-auth");
}

function translateAuthError(err) {
const msg = (err && err.message ? err.message : "").toLowerCase();
if (msg.includes("invalid login credentials")) return "Kullanıcı adı veya şifre hatalı.";
if (msg.includes("user already registered") || msg.includes("already been registered")) return "Bu kullanıcı adı zaten alınmış. Farklı bir isim seç veya Giriş Yap sekmesini kullan.";
if (msg.includes("email not confirmed")) return "Supabase panelinden Authentication → Providers → Email → 'Confirm email' ayarını kapatmalısın.";
if (msg.includes("password should be at least")) return "Şifre en az 6 karakter olmalıdır.";
if (msg.includes("rate limit") || msg.includes("too many requests")) return "Çok fazla deneme yapıldı. Lütfen biraz bekleyip tekrar dene.";
if (msg.includes("network") || msg.includes("fetch")) return "Sunucuya bağlanılamadı. İnternet bağlantını kontrol et.";
return `İşlem başarısız: ${err && err.message ? err.message : "Bilinmeyen hata"}`;
}

async function submitAuthForm(ev) {
ev.preventDefault();
if (!supabaseClient) {
setAuthFeedback("Supabase bağlantısı yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.", "error");
return;
}
const rawUser = document.getElementById("auth-username").value.trim();
const password = document.getElementById("auth-password").value;
const userErr = validateUsername(rawUser);
if (userErr) {
setAuthFeedback(userErr, "error");
return;
}
if (password.length < 6) {
setAuthFeedback("Şifre en az 6 karakter olmalıdır.", "error");
return;
}

const submitBtn = document.getElementById("auth-submit-btn");
const submitText = document.getElementById("auth-submit-text");
const prevLabel = submitText.textContent;
submitBtn.disabled = true;
submitText.textContent = authModalMode === "register" ? "Hesap oluşturuluyor..." : "Giriş yapılıyor...";
setAuthFeedback(null);

const syntheticEmail = sanitizeUsernameToEmail(rawUser);

try {
if (authModalMode === "register") {
const transferEl = document.getElementById("auth-transfer-guest");
const transferWrap = document.getElementById("auth-transfer-wrap");
const shouldTransfer = transferEl && !transferWrap.classList.contains("hidden") && transferEl.checked;
const guestSnapshot = shouldTransfer ? JSON.parse(JSON.stringify(gameState)) : null;

const { data, error } = await supabaseClient.auth.signUp({
email: syntheticEmail,
password,
options: {
data: { username: rawUser }
}
});
if (error) throw error;
if (!data.session) {
setAuthFeedback("Hesap oluşturuldu ancak e-posta onayı açık! Supabase panelinde <strong>Authentication → Providers → Email → Confirm email</strong> seçeneğini kapatıp tekrar giriş yap.", "info");
return;
}

currentAuthUser = data.user;
if (guestSnapshot) {
guestSnapshot.name = rawUser;
hydrateGameState(guestSnapshot, false);
} else {
const fresh = JSON.parse(JSON.stringify(DEFAULT_STATE));
fresh.name = rawUser;
hydrateGameState(fresh, false);
}
localStorage.setItem(getActiveStorageKey(), JSON.stringify(gameState));
await pushSaveToCloud();
closeModal("modal-auth");
document.getElementById("auth-password").value = "";
updateAuthHUD();
updateUI();
SoundFX.playLevelUp();
showBanner("Aileye Hoş Geldin!", `Hesabın oluşturuldu: <strong>Don ${gameState.name}</strong>. İlerlemen artık otomatik olarak buluta kaydediliyor!`, "success");
} else {
const { data, error } = await supabaseClient.auth.signInWithPassword({
email: syntheticEmail,
password
});
if (error) throw error;
currentAuthUser = data.user;
await loadCloudSaveForUser(currentAuthUser, true);
closeModal("modal-auth");
document.getElementById("auth-password").value = "";
updateAuthHUD();
updateUI();
SoundFX.playLevelUp();
showBanner("Giriş Başarılı!", `Tekrar hoş geldin <strong>Don ${gameState.name}</strong> (Sv.${gameState.level})! Bulut kaydın yüklendi.`, "success");
}
} catch (err) {
setAuthFeedback(translateAuthError(err), "error");
} finally {
submitBtn.disabled = false;
submitText.textContent = prevLabel;
}
}

async function loadCloudSaveForUser(user, showOfflineModal = true) {
if (!supabaseClient || !user) return;
const localKey = `cete_savaslari_save_v1_user_${user.id}`;
let localParsed = null;
try {
const rawLocal = localStorage.getItem(localKey);
if (rawLocal) localParsed = JSON.parse(rawLocal);
} catch (e) {}

let cloudParsed = null;
try {
const { data, error } = await supabaseClient
.from("player_saves")
.select("save_data, updated_at, username")
.eq("user_id", user.id)
.maybeSingle();

if (error) {
console.error("Bulut kaydı okunurken hata:", error);
cloudSyncState = "error";
} else if (data && data.save_data) {
cloudParsed = data.save_data;
lastCloudSyncTime = data.updated_at ? new Date(data.updated_at) : new Date();
cloudSyncState = "synced";
}
} catch (e) {
console.error("Bulut bağlantı hatası:", e);
cloudSyncState = "error";
}

let chosenSave = null;
if (cloudParsed && localParsed) {
const cloudTs = Number(cloudParsed.lastTickTime || 0);
const localTs = Number(localParsed.lastTickTime || 0);
chosenSave = localTs > cloudTs ? localParsed : cloudParsed;
} else {
chosenSave = cloudParsed || localParsed;
}

if (!chosenSave) {
chosenSave = JSON.parse(JSON.stringify(DEFAULT_STATE));
chosenSave.name = getDisplayUsername(user);
}

hydrateGameState(chosenSave, showOfflineModal);
if (typeof checkIncomingRaids === "function") {
  await checkIncomingRaids();
}
localStorage.setItem(localKey, JSON.stringify(gameState));
await pushSaveToCloud();
updateAuthHUD();
}

function scheduleCloudSave(forceNow = false) {
if (!supabaseClient || !currentAuthUser) return;
if (forceNow) {
if (cloudSaveTimer) {
clearTimeout(cloudSaveTimer);
cloudSaveTimer = null;
}
pushSaveToCloud();
return;
}
cloudSyncState = "pending";
updateAuthHUD();
if (!cloudSaveTimer) {
cloudSaveTimer = setTimeout(() => {
cloudSaveTimer = null;
pushSaveToCloud();
}, 12000);
}
}

async function pushSaveToCloud() {
if (!supabaseClient || !currentAuthUser || isCloudSaving) return false;
isCloudSaving = true;
cloudSyncState = "saving";
updateAuthHUD();
try {
const stats = calculateTotalStats();
const lux = getLuxuryStats();
const baseDef = typeof getBaseDefenseStats === "function"
  ? getBaseDefenseStats()
  : { baseDefense: 35, lootableDirty: 0, lootableVault: 0 };
const payload = {
  user_id: currentAuthUser.id,
  username: (gameState.name || getDisplayUsername(currentAuthUser)).trim().slice(0, 24),
  level: gameState.level,
  power: stats.totalAttack + stats.totalDefense,
  respect: lux.totalRespect,
  base_level: (gameState.hqBuildings && gameState.hqBuildings.b_command) || 1,
  base_defense: baseDef.baseDefense,
  lootable_dirty: baseDef.lootableDirty,
  lootable_vault: baseDef.lootableVault,
  shield_until: gameState.shieldUntil && gameState.shieldUntil > Date.now()
    ? new Date(gameState.shieldUntil).toISOString()
    : null,
  save_data: gameState,
  updated_at: new Date().toISOString()
};
const { error } = await supabaseClient
.from("player_saves")
.upsert(payload, { onConflict: "user_id" });
if (error) throw error;
lastCloudSyncTime = new Date();
cloudSyncState = "synced";
updateAuthHUD();
return true;
} catch (e) {
console.error("Bulut kayıt hatası:", e);
cloudSyncState = "error";
updateAuthHUD();
return false;
} finally {
isCloudSaving = false;
}
}

async function manualCloudSave() {
const btn = document.getElementById("btn-manual-cloud-save");
if (btn) btn.disabled = true;
const ok = await pushSaveToCloud();
if (btn) btn.disabled = false;
openAccountModal();
if (ok) {
SoundFX.playCash();
showBanner("Buluta Kaydedildi!", "Mevcut ilerlemen ve sıralama puanın Supabase veritabanına başarıyla kaydedildi.", "success");
} else {
showBanner("Bulut Kayıt Hatası", "Veritabanına ulaşılamadı. SQL tablosunun (player_saves) oluşturulduğundan emin ol.", "danger");
}
}

async function manualCloudReload() {
if (!currentAuthUser) return;
closeModal("modal-account");
await loadCloudSaveForUser(currentAuthUser, false);
updateUI();
showBanner("Buluttan Yüklendi", "En güncel bulut kaydın hesabına yüklendi.", "info");
}

async function logoutAccount() {
if (!supabaseClient) return;
if (currentAuthUser) {
await pushSaveToCloud();
}
if (cloudSaveTimer) {
clearTimeout(cloudSaveTimer);
cloudSaveTimer = null;
}
try {
await supabaseClient.auth.signOut();
} catch (e) {}
currentAuthUser = null;
lastCloudSyncTime = null;
cloudSyncState = "idle";
closeModal("modal-account");
loadGame();
updateAuthHUD();
showBanner("Çıkış Yapıldı", "Hesabından güvenle çıkış yaptın. Şu an Misafir modundasın.", "info");
}

// ---- LİDERLİK TABLOSU ----
function formatRelativeTime(isoStr) {
if (!isoStr) return "-";
const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoStr).getTime()) / 1000));
if (diffSec < 60) return "Az önce";
if (diffSec < 3600) return `${Math.floor(diffSec / 60)} dk önce`;
if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} sa önce`;
return `${Math.floor(diffSec / 86400)} gün önce`;
}

function escapeHtml(str) {
return String(str || "")
.replace(/&/g, "&amp;")
.replace(/</g, "&lt;")
.replace(/>/g, "&gt;")
.replace(/"/g, "&quot;");
}

function renderLeaderboardTab() {
const guestNotice = document.getElementById("leaderboard-guest-notice");
if (guestNotice) {
if (currentAuthUser) guestNotice.classList.add("hidden");
else guestNotice.classList.remove("hidden");
}
const now = Date.now();
if (!leaderboardCache || (now - leaderboardLastFetch > 30000)) {
loadLeaderboard(false);
} else {
renderLeaderboardRows(leaderboardCache);
}
}

async function syncAndRefreshLeaderboard() {
if (currentAuthUser) {
await pushSaveToCloud();
}
await loadLeaderboard(true);
}

async function loadLeaderboard(forceToast = false) {
const tbody = document.getElementById("leaderboard-tbody");
if (!tbody) return;
if (!supabaseClient) {
tbody.innerHTML = `<tr><td colspan="6" class="px-4 py-8 text-center text-crimson-400">Supabase bağlantısı kurulamadı.</td></tr>`;
return;
}
tbody.innerHTML = `<tr><td colspan="6" class="px-4 py-8 text-center text-zinc-400"><i class="fa-solid fa-spinner fa-spin mr-2 text-gold-400"></i>Liderlik tablosu yükleniyor...</td></tr>`;
try {
const { data, error } = await supabaseClient.rpc("get_leaderboard");
if (error) throw error;
leaderboardCache = data || [];
leaderboardLastFetch = Date.now();
renderLeaderboardRows(leaderboardCache);
if (forceToast) {
SoundFX.playClick();
showBanner("Sıralama Güncellendi", `Yeraltı Liderlik Tablosunda <strong>${leaderboardCache.length}</strong> kayıtlı Don listelendi.`, "info");
}
} catch (err) {
console.error("Liderlik tablosu hatası:", err);
tbody.innerHTML = `<tr><td colspan="6" class="px-4 py-8 text-center text-crimson-400">Liderlik tablosu yüklenemedi. Supabase SQL Editor'da tablo ve <code>get_leaderboard()</code> fonksiyonunun çalıştırıldığından emin ol.</td></tr>`;
}
}

function renderLeaderboardRows(rows) {
const tbody = document.getElementById("leaderboard-tbody");
if (!tbody) return;
if (!rows || rows.length === 0) {
tbody.innerHTML = `<tr><td colspan="6" class="px-4 py-8 text-center text-zinc-400">Henüz kayıtlı bir Don yok. İlk sırada yer almak için kayıt ol!</td></tr>`;
return;
}
const myName = currentAuthUser ? (gameState.name || "").trim().toLowerCase() : "";
tbody.innerHTML = rows.map((row, idx) => {
const rank = idx + 1;
const isMe = currentAuthUser && myName && String(row.username || "").trim().toLowerCase() === myName;
let rankBadge = `<span class="font-mono font-bold text-zinc-400">#${rank}</span>`;
if (rank === 1) rankBadge = `<span class="inline-flex items-center justify-center w-7 h-7 rounded-full bg-gold-500/20 border border-gold-400 text-gold-400 font-black"><i class="fa-solid fa-crown"></i></span>`;
else if (rank === 2) rankBadge = `<span class="inline-flex items-center justify-center w-7 h-7 rounded-full bg-zinc-300/15 border border-zinc-300 text-zinc-200 font-black">2</span>`;
else if (rank === 3) rankBadge = `<span class="inline-flex items-center justify-center w-7 h-7 rounded-full bg-amber-700/25 border border-amber-600 text-amber-500 font-black">3</span>`;
return `
<tr class="${isMe ? 'bg-gold-500/10 border-l-2 border-gold-400' : 'hover:bg-noir-900/60'} transition-colors">
<td class="px-4 py-3 text-center">${rankBadge}</td>
<td class="px-4 py-3">
<div class="font-bold text-white flex items-center gap-1.5">
<span>Don ${escapeHtml(row.username)}</span>
${isMe ? `<span class="text-[10px] font-black uppercase bg-gold-500 text-noir-950 px-1.5 py-0.2 rounded">Sen</span>` : ''}
</div>
<div class="text-[10px] text-zinc-400">${getRankTitle(row.level || 1)}</div>
</td>
<td class="px-4 py-3 text-center font-mono font-bold text-sky-400">Sv.${row.level || 1}</td>
<td class="px-4 py-3 text-right font-mono font-extrabold text-crimson-400">${Number(row.power || 0).toLocaleString("en-US")}</td>
<td class="px-4 py-3 text-right font-mono font-bold text-purple-300">${Number(row.respect || 0).toLocaleString("en-US")}</td>
<td class="px-4 py-3 text-right text-[11px] text-zinc-500 hidden sm:table-cell">${formatRelativeTime(row.updated_at)}</td>
</tr>
`;
}).join("");
}

// Sekme gizlenirken bekleyen bulut kaydını gönder
document.addEventListener("visibilitychange", () => {
if (document.visibilityState === "hidden" && currentAuthUser) {
pushSaveToCloud();
}
});

// Oyunu ve Supabase Oturumunu Başlat
async function bootstrapApp() {
  initSupabaseClient();
  if (typeof initAdMob === "function") initAdMob(); // <--- BURAYA EKLE
  if (supabaseClient) {
try {
const { data } = await supabaseClient.auth.getSession();
if (data && data.session && data.session.user) {
currentAuthUser = data.session.user;
await loadCloudSaveForUser(currentAuthUser, true);
switchTab("jobs");
updateAuthHUD();
return;
}
} catch (e) {
console.error("Oturum kontrol hatası:", e);
}
}
loadGame();
switchTab("jobs");
updateAuthHUD();
if (!sessionStorage.getItem("cete_guest_dismissed")) {
openAuthModal("login");
}
}
document.addEventListener("keydown", (e) => {
  const tag = (e.target && e.target.tagName) || "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

  if (e.key === "Escape") {
    ["modal-name", "modal-reset", "modal-save-io", "modal-auth", "modal-account", "modal-offline", "modal-levelup"].forEach(id => {
      const m = document.getElementById(id);
      if (m && !m.classList.contains("hidden")) m.classList.add("hidden");
    });
    return;
  }

  if (e.key === "Enter" || e.key === " ") {
    const rewardsBox = document.getElementById("job-anim-rewards");
    const animModal = document.getElementById("modal-job-anim");
    if (animModal && !animModal.classList.contains("hidden") && rewardsBox && !rewardsBox.classList.contains("hidden")) {
      e.preventDefault();
      closeJobAnimModal();
      return;
    }
  }

  const tabMap = {
    "1": "jobs", "2": "heists", "3": "fight", "4": "shop", "5": "garage",
    "6": "properties", "7": "hq", "8": "club", "9": "work", "0": "bank"
  };
  if (tabMap[e.key]) {
    switchTab(tabMap[e.key]);
  }
});

window.addEventListener("DOMContentLoaded", () => {
bootstrapApp();
});
