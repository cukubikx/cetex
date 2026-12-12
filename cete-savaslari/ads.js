// ==========================================
// ÖDÜLLÜ REKLAM YÖNETİCİSİ (ADMOB + CAPACITOR)
// ==========================================
const AD_CONFIG = {
  // Test için Google resmi Rewarded Test ID'si.
  // Play Store'a yüklemeden önce kendi AdMob Rewarded Ad Unit ID'nle değiştir!
  rewardedAdUnitId: "ca-app-pub-3940256099942544/5224354917",
  isTesting: true,       // Play Store'a yüklerken false yap
  simulateOnWeb: true    // PC/tarayıcıda test etmek için true; yayında false yap
};

const AD_LIMITS = {
  energy: 5,
  stamina: 5,
  wanted: 3,
  intox: 3,
  work: 5,
  heist_cd: 4,
  hq_build: 4,
  launder: 4,
  army_train: 4
};

let adMobReady = false;
let isAdLoading = false;
let simTimerInterval = null;
let pendingSimReward = null;

function getTodayDateKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function ensureAdState() {
  const today = getTodayDateKey();
  if (!gameState.adRewards || typeof gameState.adRewards !== "object") {
    gameState.adRewards = { date: today, counts: {}, heistAdUsed: {} };
  }
  if (!gameState.adRewards.counts) gameState.adRewards.counts = {};
  if (!gameState.adRewards.heistAdUsed) gameState.adRewards.heistAdUsed = {};
  if (gameState.adRewards.date !== today) {
    gameState.adRewards.date = today;
    gameState.adRewards.counts = {};
  }
  return gameState.adRewards;
}

function getAdRemaining(type) {
  const st = ensureAdState();
  const limit = AD_LIMITS[type] || 0;
  const used = st.counts[type] || 0;
  return Math.max(0, limit - used);
}

function consumeAdQuota(type) {
  const st = ensureAdState();
  st.counts[type] = (st.counts[type] || 0) + 1;
}

async function initAdMob() {
  ensureAdState();
  if (!window.Capacitor || !window.Capacitor.Plugins || !window.Capacitor.Plugins.AdMob) {
    return;
  }
  try {
    const { AdMob } = window.Capacitor.Plugins;
    await AdMob.initialize({
      initializeForTesting: AD_CONFIG.isTesting
    });
    adMobReady = true;
  } catch (err) {
    console.error("AdMob başlatılamadı:", err);
  }
}

// Reklam açılmadan önce koşul kontrolü (oyuncu boşa reklam izlemesin)
function validateAdEligibility(rewardType, payload = {}) {
  if (getAdRemaining(rewardType) <= 0) {
    return "Bu bonus için bugünkü reklam hakkın doldu. Yarın tekrar yenilenecek.";
  }
  if (rewardType === "energy" && gameState.energy >= getEffectiveMaxEnergy()) {
    return "Enerjin zaten tamamen dolu!";
  }
  if (rewardType === "stamina" && gameState.stamina >= getEffectiveMaxStamina()) {
    return "Dayanıklılığın zaten tamamen dolu!";
  }
  if (rewardType === "wanted" && (gameState.wantedHeat || 0) <= 0) {
    return "Şu an aranma seviyen zaten sıfır!";
  }
  if (rewardType === "intox" && (gameState.intoxication || 0) <= 0) {
    return "Zaten tamamen ayıksın!";
  }
  if (rewardType === "work") {
    if (!isWorking()) return "Şu an aktif bir vardiyan bulunmuyor.";
    if (gameState.activeWork.adBoosted) return "Bu vardiyanın süresini zaten yarıya indirdin.";
  }
  if (rewardType === "heist_cd") {
    const hid = payload.heistId;
    const cd = (gameState.plannedHeistCooldowns && gameState.plannedHeistCooldowns[hid]) || 0;
    if (!hid || cd <= 0) return "Bu büyük vurgun zaten hazır!";
    const st = ensureAdState();
    if (st.heistAdUsed[hid]) return "Bu bekleme süresini zaten reklamla kısalttın.";
  }
if (rewardType === "hq_build") {
    if (!gameState.hqUpgrade) return "Şu an devam eden bir üs inşaatı yok.";
    if (gameState.hqUpgrade.adBoosted) return "Bu inşaatın süresini zaten reklamla kısalttın.";
  }
  if (rewardType === "launder") {
    if (!gameState.activeLaunder) return "Şu an aktif bir kara para aklama işlemi yok.";
    if (gameState.activeLaunder.adBoosted) return "Bu aklama işlemini zaten reklamla hızlandırdın.";
  }
  if (rewardType === "army_train") {
    if (!Array.isArray(gameState.armyQueue) || gameState.armyQueue.length === 0) return "Şu an kışlada aktif bir asker eğitimi bulunmuyor.";
    if (!gameState.armyQueue.some(q => !q.adBoosted)) return "Mevcut eğitim kuyruğunu zaten reklamla hızlandırdın.";
  }
  return null;
}

async function watchRewardedAd(rewardType, payload = {}) {
  if (isAdLoading) return;

  const errorMsg = validateAdEligibility(rewardType, payload);
  if (errorMsg) {
    showBanner("Reklam Bonusu Kullanılamaz", errorMsg, "info");
    return;
  }

  // 1) Android / Capacitor uygulaması içindeyse gerçek AdMob ödüllü reklamını aç
  if (adMobReady && window.Capacitor?.Plugins?.AdMob) {
    const { AdMob } = window.Capacitor.Plugins;
    isAdLoading = true;
    let rewardEarned = false;
    let rewardListener = null;
    let dismissListener = null;

    const cleanup = () => {
      if (rewardListener) rewardListener.remove();
      if (dismissListener) dismissListener.remove();
      isAdLoading = false;
    };

    try {
      rewardListener = await AdMob.addListener("onRewardedVideoAdReward", () => {
        rewardEarned = true;
      });
      dismissListener = await AdMob.addListener("onRewardedVideoAdDismissed", () => {
        cleanup();
        if (rewardEarned) {
          grantAdBonus(rewardType, payload);
        } else {
          showBanner("Reklam Tamamlanmadı", "Ödülü kazanmak için reklamı sonuna kadar izlemelisin.", "danger");
        }
      });

      await AdMob.prepareRewardVideoAd({
        adId: AD_CONFIG.rewardedAdUnitId,
        isTesting: AD_CONFIG.isTesting
      });
      await AdMob.showRewardVideoAd();
    } catch (err) {
      cleanup();
      console.error("AdMob reklam hatası:", err);
      showBanner("Reklam Yüklenemedi", "Şu an gösterilecek reklam bulunamadı, birkaç saniye sonra tekrar dene.", "danger");
    }
    return;
  }

  // 2) PC / Tarayıcıda test ederken 3 saniyelik simülasyon penceresi göster
  if (AD_CONFIG.simulateOnWeb) {
    openWebAdSimulation(rewardType, payload);
    return;
  }

  showBanner("Mobil Uygulama Gerekli", "Ödüllü reklam bonusları yalnızca Android uygulamasında kullanılabilir.", "info");
}

function openWebAdSimulation(rewardType, payload) {
  const modal = document.getElementById("modal-ad-sim");
  if (!modal) {
    grantAdBonus(rewardType, payload);
    return;
  }
  isAdLoading = true;
  pendingSimReward = { rewardType, payload };
  let secLeft = 3;

  const timerEl = document.getElementById("ad-sim-timer");
  const claimBtn = document.getElementById("ad-sim-claim-btn");
  if (timerEl) timerEl.textContent = secLeft;
  if (claimBtn) {
    claimBtn.disabled = true;
    claimBtn.textContent = `Ödül için bekle (${secLeft} sn)...`;
  }
  modal.classList.remove("hidden");

  if (simTimerInterval) clearInterval(simTimerInterval);
  simTimerInterval = setInterval(() => {
    secLeft -= 1;
    if (timerEl) timerEl.textContent = Math.max(0, secLeft);
    if (secLeft <= 0) {
      clearInterval(simTimerInterval);
      simTimerInterval = null;
      if (claimBtn) {
        claimBtn.disabled = false;
        claimBtn.textContent = "Reklam Bitti — Ödülü Al";
      }
    } else if (claimBtn) {
      claimBtn.textContent = `Ödül için bekle (${secLeft} sn)...`;
    }
  }, 1000);
}

function closeWebAdSimulation(completed) {
  if (simTimerInterval) {
    clearInterval(simTimerInterval);
    simTimerInterval = null;
  }
  const modal = document.getElementById("modal-ad-sim");
  if (modal) modal.classList.add("hidden");
  isAdLoading = false;

  const data = pendingSimReward;
  pendingSimReward = null;

  if (completed && data) {
    grantAdBonus(data.rewardType, data.payload);
  } else {
    showBanner("Reklam Kapatıldı", "Videoyu sonuna kadar izlemediğin için bonus verilmedi.", "danger");
  }
}

function grantAdBonus(rewardType, payload = {}) {
  const err = validateAdEligibility(rewardType, payload);
  if (err) {
    showBanner("Bonus Uygulanamadı", err, "info");
    return;
  }

  consumeAdQuota(rewardType);

  if (rewardType === "energy") {
    const maxE = getEffectiveMaxEnergy();
    const gain = Math.max(1, Math.ceil(maxE * 0.5));
    const before = gameState.energy;
    gameState.energy = Math.min(maxE, gameState.energy + gain);
    const actual = gameState.energy - before;
    spawnFloatingText("hud-energy", `+${actual} Enerji`, "text-amber-400");
    SoundFX.playCash();
    addLog(`Ödüllü reklam izlendi: +${actual} Enerji yenilendi.`, "gold");
    showBanner("Enerji Takviyesi Alındı!", `Reklam ödülü olarak <strong class="text-amber-400">+${actual} Enerji</strong> hesabına eklendi!`, "success");
  } else if (rewardType === "stamina") {
    const maxS = getEffectiveMaxStamina();
    const gain = Math.max(1, Math.ceil(maxS * 0.5));
    const before = gameState.stamina;
    gameState.stamina = Math.min(maxS, gameState.stamina + gain);
    const actual = gameState.stamina - before;
    spawnFloatingText("hud-stamina", `+${actual} Day.`, "text-crimson-400");
    SoundFX.playCash();
    addLog(`Ödüllü reklam izlendi: +${actual} Dayanıklılık yenilendi.`, "gold");
    showBanner("Dayanıklılık Takviyesi Alındı!", `Reklam ödülü olarak <strong class="text-crimson-400">+${actual} Dayanıklılık</strong> yenilendi!`, "success");
  } else if (rewardType === "wanted") {
    const before = gameState.wantedHeat || 0;
    gameState.wantedHeat = Math.max(0, before - 40);
    const drop = before - gameState.wantedHeat;
    SoundFX.playCash();
    addLog(`Ödüllü reklam ile polis baskısı azaltıldı: -%${drop} Aranma Isısı.`, "gold");
    showBanner("Aranma Seviyesi Düştü!", `Dosyaların bir kısmı sümen altı edildi: <strong class="text-sky-400">-%${drop} Aranma Isısı</strong>!`, "success");
  } else if (rewardType === "intox") {
    const before = gameState.intoxication || 0;
    gameState.intoxication = Math.max(0, before - 40);
    const drop = before - gameState.intoxication;
    SoundFX.playCash();
    addLog(`Ödüllü reklam ile hızlı ayılma kullanıldı: -%${drop} Tolerans.`, "gold");
    showBanner("Hızlı Ayılma Tamamlandı!", `Alkol toleransın <strong class="text-purple-300">-%${drop}</strong> düşürüldü!`, "success");
  } else if (rewardType === "work") {
    const before = gameState.activeWork.remainingSec;
    const reduced = Math.max(1, Math.floor(before / 2));
    gameState.activeWork.remainingSec = Math.max(1, before - reduced);
    gameState.activeWork.adBoosted = true;
    SoundFX.playCash();
    addLog(`Ödüllü reklam ile aktif vardiya süresi yarıya indirildi (-${formatTime(reduced)}).`, "gold");
    showBanner("Vardiya Hızlandırıldı!", `Kalan vardiya süren <strong>%50 kısaltıldı</strong> (Yeni kalan: <strong>${formatTime(gameState.activeWork.remainingSec)}</strong>).`, "success");
  } else if (rewardType === "heist_cd") {
    const hid = payload.heistId;
    const cd = (gameState.plannedHeistCooldowns && gameState.plannedHeistCooldowns[hid]) || 0;
    const reduced = Math.max(1, Math.floor(cd / 2));
    gameState.plannedHeistCooldowns[hid] = Math.max(0, cd - reduced);
    ensureAdState().heistAdUsed[hid] = true;
    SoundFX.playCash();
    addLog(`Ödüllü reklam ile Büyük Vurgun bekleme süresi %50 kısaltıldı (-${formatTime(reduced)}).`, "gold");
    showBanner("Ekip Hızlandı!", `Büyük vurgun bekleme süresi <strong>%50 kısaltıldı</strong> (Kalan: <strong>${formatTime(gameState.plannedHeistCooldowns[hid])}</strong>).`, "success");
} else if (rewardType === "hq_build") {
    const up = gameState.hqUpgrade;
    const remMs = Math.max(1000, up.endsAt - Date.now());
    const cutMs = Math.floor(remMs / 2);
    up.endsAt = Date.now() + Math.max(1000, remMs - cutMs);
    up.adBoosted = true;
    const cutTxt = typeof formatDuration === "function" ? formatDuration(Math.floor(cutMs / 1000)) : formatTime(Math.floor(cutMs / 1000));
    SoundFX.playCash();
    addLog(`Ödüllü reklam ile üs inşaat süresi %50 kısaltıldı (-${cutTxt}).`, "gold");
    showBanner("İnşaat Hızlandırıldı!", `Kalan inşaat süren <strong>%50 kısaltıldı</strong> (-${cutTxt})!`, "success");
  } else if (rewardType === "launder") {
    const ln = gameState.activeLaunder;
    const remMs = Math.max(1000, ln.endsAt - Date.now());
    const cutMs = Math.floor(remMs / 2);
    ln.endsAt = Date.now() + Math.max(1000, remMs - cutMs);
    ln.adBoosted = true;
    const cutTxt = typeof formatDuration === "function" ? formatDuration(Math.floor(cutMs / 1000)) : formatTime(Math.floor(cutMs / 1000));
    SoundFX.playCash();
    addLog(`Ödüllü reklam ile kara para aklama süresi %50 kısaltıldı (-${cutTxt}).`, "gold");
    showBanner("Aklama Hızlandırıldı!", `Kara para aklama süren <strong>%50 kısaltıldı</strong> (-${cutTxt})!`, "success");
  } else if (rewardType === "army_train") {
    const now = Date.now();
    let totalCutSec = 0;
    gameState.armyQueue.forEach((item, idx) => {
      if (item.adBoosted) return;
      if (idx === 0 && item.endsAt) {
        const remMs = Math.max(1000, item.endsAt - now);
        const cutMs = Math.floor(remMs / 2);
        item.endsAt = now + Math.max(1000, remMs - cutMs);
        totalCutSec += Math.floor(cutMs / 1000);
      } else {
        const origSec = Math.max(1, Math.floor(item.unitSec || 20));
        const cutSec = Math.floor(origSec / 2);
        item.unitSec = Math.max(1, origSec - cutSec);
        totalCutSec += cutSec;
      }
      item.adBoosted = true;
    });
    const cutTxt = typeof formatDuration === "function" ? formatDuration(Math.max(1, totalCutSec)) : formatTime(Math.max(1, totalCutSec));
    SoundFX.playCash();
    addLog(`Ödüllü reklam ile kışla eğitim kuyruğu %50 hızlandırıldı (-${cutTxt}).`, "gold");
    showBanner("Kışla Hızlandırıldı!", `Asker eğitim kuyruğun <strong>%50 kısaltıldı</strong> (-${cutTxt})!`, "success");
  }

  saveGame();
  updateUI();
}

function updateAdButtonsUI() {
  ensureAdState();
  const effMaxE = getEffectiveMaxEnergy();
  const effMaxS = getEffectiveMaxStamina();

  // 1) HUD Enerji Reklam Butonu
  const adEnergyBtn = document.getElementById("hud-ad-energy-btn");
  if (adEnergyBtn) {
    const remE = getAdRemaining("energy");
    const showE = gameState.energy < effMaxE && remE > 0;
    adEnergyBtn.classList.toggle("hidden", !showE);
    adEnergyBtn.title = `Reklam izleyerek +%50 Enerji kazan (Kalan hak: ${remE}/${AD_LIMITS.energy})`;
  }

  // 2) HUD Dayanıklılık Reklam Butonu
  const adStamBtn = document.getElementById("hud-ad-stamina-btn");
  if (adStamBtn) {
    const remS = getAdRemaining("stamina");
    const showS = gameState.stamina < effMaxS && remS > 0;
    adStamBtn.classList.toggle("hidden", !showS);
    adStamBtn.title = `Reklam izleyerek +%50 Dayanıklılık kazan (Kalan hak: ${remS}/${AD_LIMITS.stamina})`;
  }

  // 3) Gece Kulübü Alkol Toleransı Butonu
  const adIntoxBtn = document.getElementById("btn-ad-intox");
  const adIntoxRem = document.getElementById("ad-intox-rem");
  if (adIntoxBtn) {
    const remI = getAdRemaining("intox");
    adIntoxBtn.disabled = (gameState.intoxication || 0) <= 0 || remI <= 0;
    if (adIntoxRem) adIntoxRem.textContent = `(${remI}/${AD_LIMITS.intox})`;
  }

  // 4) Polis Aranma Seviyesi Düşürme Butonu
  const adWantedBtn = document.getElementById("btn-ad-wanted");
  const adWantedRem = document.getElementById("ad-wanted-rem");
  if (adWantedBtn) {
    const remW = getAdRemaining("wanted");
    adWantedBtn.disabled = (gameState.wantedHeat || 0) <= 0 || remW <= 0;
    if (adWantedRem) adWantedRem.textContent = `(${remW}/${AD_LIMITS.wanted})`;
  }
}