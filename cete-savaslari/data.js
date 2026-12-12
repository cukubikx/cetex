// ==========================================
// 1. OYUN VERİTABANI (data.js)
// ==========================================
const RANKS = [
  { minLvl: 1, title: "Sokak Serserisi" },
  { minLvl: 3, title: "Tetikçi" },
  { minLvl: 6, title: "Tahsilatçı" },
  { minLvl: 10, title: "Bölge Sorumlusu" },
  { minLvl: 15, title: "Kıdemli Capo" },
  { minLvl: 22, title: "Sağ Kol (Consigliere)" },
  { minLvl: 30, title: "Yeraltı Baronu" },
  { minLvl: 40, title: "Mafya Babası (Don)" }
];

// BÖLGE HAKİMİYETİ & BOSS VERİLERİ
const JOB_TIERS = [
  { id: 1, name: "1. Varoşlar", reqLvl: 1, bossName: "Varoş Kasabı 'Demir'", bossPower: 130, bossRewardCash: 180, bossRewardXp: 90, bonusType: "varos_cash", bonusText: "Tüm soygun nakit kazancı +%8 artar" },
  { id: 2, name: "2. Şehir Merkezi", reqLvl: 3, bossName: "Komiser Vekili Kaan", bossPower: 560, bossRewardCash: 850, bossRewardXp: 260, bonusType: "wanted_decay", bonusText: "Aranma seviyesi %25 daha hızlı düşer" },
  { id: 3, name: "3. Liman & Kaçakçılık", reqLvl: 6, bossName: "Kaptan Barbaros", bossPower: 1850, bossRewardCash: 3400, bossRewardXp: 650, bonusType: "shop_discount", bonusText: "Cephanelik silah/zırh/araç fiyatları %12 ucuzlar" },
  { id: 4, name: "4. Kumar & Eğlence", reqLvl: 10, bossName: "Krupiye Kralı Lorenzo", bossPower: 5800, bossRewardCash: 12500, bossRewardXp: 1450, bonusType: "club_bonus", bonusText: "Gece Kulübü satış gelirleri +%20 artar" },
  { id: 5, name: "5. Finans Kuleleri", reqLvl: 15, bossName: "Banker Baron Rothschild", bossPower: 16500, bossRewardCash: 42000, bossRewardXp: 3200, bonusType: "bank_zero", bonusText: "Banka komisyonu yarıya iner ve bakiyeye dk. %0.15 faiz işler" },
  { id: 6, name: "6. Uluslararası Kartel", reqLvl: 22, bossName: "El Patrón Salazar", bossPower: 48000, bossRewardCash: 150000, bossRewardXp: 7500, bonusType: "global_empire", bonusText: "Tüm pasif gelirler ve savaş güçleri +%15 artar" }
];

const MASTERY_LEVELS = [
  { name: "Bronz Kademe", color: "text-amber-600", bar: "bg-amber-600", mult: 1.0 },
  { name: "Gümüş Kademe", color: "text-zinc-300", bar: "bg-zinc-300", mult: 1.45 },
  { name: "Altın Kademe", color: "text-gold-400", bar: "bg-gold-400", mult: 2.1 },
  { name: "Efsanevi (%100)", color: "text-purple-400", bar: "bg-purple-500", mult: 2.5 }
];

const JOBS_DATA = [
  // Tier 1 ($3 - $65)
  { id: "j1",  tier: 1, reqPower: 18,  name: "Yankesicilik Yap", desc: "Kalabalık meydanda dikkatsiz turistlerin cüzdanlarını yürüt.", energy: 3, cashMin: 3, cashMax: 5, xp: 5, masterySteps: 12, dropItem: null, dropChance: 0 },
  { id: "j2",  tier: 1, reqPower: 24,  name: "Bakkal Kasası Boşalt", desc: "Gece geç saatte tenha mahalle bakkalının kasasını patlat.", energy: 4, cashMin: 5, cashMax: 9, xp: 8, masterySteps: 14, dropItem: null, dropChance: 0 },
  { id: "j3",  tier: 1, reqPower: 32,  name: "Dükkanlardan Haraç Kes", desc: "Mahalle esnafına 'koruma' sağladığını hatırlat.", energy: 5, cashMin: 8, cashMax: 14, xp: 11, masterySteps: 15, dropItem: "w1", dropChance: 0.10 },
  { id: "j4",  tier: 1, reqPower: 42,  name: "Gece Büfesi Soygunu", desc: "24 saat açık büfeye silah çekip günlük hasılatı topla.", energy: 7, cashMin: 12, cashMax: 20, xp: 15, masterySteps: 16, dropItem: null, dropChance: 0 },
  { id: "j5",  tier: 1, reqPower: 55,  name: "Kaçak Sigara Sevkiyatı", desc: "Gümrükten kaçırılan kolileri gece yarısı depoya indir.", energy: 8, cashMin: 17, cashMax: 28, xp: 19, masterySteps: 18, dropItem: "a1", dropChance: 0.09 },
  { id: "j6",  tier: 1, reqPower: 70,  name: "Depo Baskını", desc: "Rakip sokak çetesinin varoşlardaki mal deposunu bas.", energy: 10, cashMin: 24, cashMax: 38, xp: 24, masterySteps: 19, dropItem: "w1", dropChance: 0.11 },
  { id: "j7",  tier: 1, reqPower: 88,  name: "Lüks Araç Çal", desc: "Zengin mahallesinden sipariş üzerine spor araba kaçır.", energy: 12, cashMin: 32, cashMax: 50, xp: 29, masterySteps: 20, dropItem: "v1", dropChance: 0.08 },
  { id: "j8",  tier: 1, reqPower: 110, name: "Varoş Tefecisini Soy", desc: "Mahalle tefecisinin çelik kasasını kırıp nakit destelerine el koy.", energy: 14, cashMin: 42, cashMax: 65, xp: 35, masterySteps: 22, dropItem: "w2", dropChance: 0.07 },
  // Tier 2 ($54 - $345)
  { id: "j9",  tier: 2, reqPower: 135, name: "Yeraltı Bahis Masası Kur", desc: "Yasadışı boks maçları için arka odada bahis topla.", energy: 15, cashMin: 54, cashMax: 82, xp: 40, masterySteps: 22, dropItem: "w2", dropChance: 0.08 },
  { id: "j10", tier: 2, reqPower: 165, name: "Lüks Restoran Kasası", desc: "Şehir merkezindeki ünlü restoranın gece kapanış kasasını soy.", energy: 17, cashMin: 68, cashMax: 102, xp: 47, masterySteps: 23, dropItem: null, dropChance: 0 },
  { id: "j11", tier: 2, reqPower: 200, name: "Gece Kulübü Güvenliğini Devral", desc: "Şehrin en popüler kulübünün kapısını kendi adamlarına ver.", energy: 19, cashMin: 85, cashMax: 125, xp: 54, masterySteps: 24, dropItem: "a2", dropChance: 0.08 },
  { id: "j12", tier: 2, reqPower: 245, name: "Zırhlı ATM Patlatma", desc: "Alışveriş caddesindeki ATM'leri patlayıcıyla söküp kasaları al.", energy: 21, cashMin: 105, cashMax: 155, xp: 63, masterySteps: 25, dropItem: "v1", dropChance: 0.09 },
  { id: "j13", tier: 2, reqPower: 295, name: "Kuyumcu Soygunu", desc: "Alarm sistemini devre dışı bırakıp elmas vitrinlerini boşalt.", energy: 24, cashMin: 130, cashMax: 190, xp: 73, masterySteps: 25, dropItem: "w3", dropChance: 0.07 },
  { id: "j14", tier: 2, reqPower: 350, name: "Sanat Galerisi Vurgunu", desc: "Özel koleksiyon sergisinden paha biçilmez tabloları kaçır.", energy: 27, cashMin: 160, cashMax: 235, xp: 83, masterySteps: 26, dropItem: "a2", dropChance: 0.08 },
  { id: "j15", tier: 2, reqPower: 415, name: "Emniyet Müdürünü Tehdit Et", desc: "Dosyaları sümen altı etmesi için emniyet müdürüne mesaj gönder.", energy: 30, cashMin: 195, cashMax: 285, xp: 94, masterySteps: 28, dropItem: "v2", dropChance: 0.07 },
  { id: "j16", tier: 2, reqPower: 490, name: "Merkez Şube Banka Soygunu", desc: "Şehir merkezindeki ticari bankanın ana veznesini silah zoruyla boşalt.", energy: 33, cashMin: 240, cashMax: 345, xp: 106, masterySteps: 30, dropItem: "w3", dropChance: 0.08 },
  // Tier 3 ($280 - $1,180)
  { id: "j17", tier: 3, reqPower: 580,  name: "Gümrük Memuruna Rüşvet Ver", desc: "Konteyner aramalarını durdurmak için liman şefini satın al.", energy: 35, cashMin: 280, cashMax: 395, xp: 115, masterySteps: 28, dropItem: "a2", dropChance: 0.08 },
  { id: "j18", tier: 3, reqPower: 680,  name: "Kaçak Elektronik Konteyneri", desc: "Liman sahasındaki mühürlü konteynerleri gece vinçle kaçır.", energy: 38, cashMin: 330, cashMax: 465, xp: 128, masterySteps: 29, dropItem: null, dropChance: 0 },
  { id: "j19", tier: 3, reqPower: 790,  name: "Silah Kaçakçılığı", desc: "Kargo gemisinden gelen ağır silah kasalarını şehre sok.", energy: 41, cashMin: 390, cashMax: 545, xp: 142, masterySteps: 30, dropItem: "w4", dropChance: 0.07 },
  { id: "j20", tier: 3, reqPower: 920,  name: "Lüks Yat Soygunu", desc: "Marinada demirli milyarder yatına sızıp kasa ve mücevherleri al.", energy: 44, cashMin: 460, cashMax: 640, xp: 158, masterySteps: 31, dropItem: "v2", dropChance: 0.08 },
  { id: "j21", tier: 3, reqPower: 1070, name: "Zırhlı Para Aracı Soygunu", desc: "Köprü çıkışında banka nakil aracının önünü ağır silahlarla kes.", energy: 47, cashMin: 540, cashMax: 750, xp: 178, masterySteps: 32, dropItem: "v2", dropChance: 0.07 },
  { id: "j22", tier: 3, reqPower: 1240, name: "Gümrük Antreposu Baskını", desc: "El konulmuş kaçak malların tutulduğu devlet antreposunu bas.", energy: 50, cashMin: 630, cashMax: 870, xp: 198, masterySteps: 33, dropItem: "w4", dropChance: 0.07 },
  { id: "j23", tier: 3, reqPower: 1430, name: "Liman Sendikasını Ele Geçir", desc: "Tüm liman işçilerinin kontrolünü ailenin tekeline al.", energy: 54, cashMin: 735, cashMax: 1020, xp: 218, masterySteps: 35, dropItem: "a3", dropChance: 0.07 },
  { id: "j24", tier: 3, reqPower: 1650, name: "Kargo Gemisi Kaçırma", desc: "Açık denizdeki ticari yük gemisine çıkıp değerli yükü boşalt.", energy: 58, cashMin: 860, cashMax: 1180, xp: 242, masterySteps: 36, dropItem: "a3", dropChance: 0.08 },
  // Tier 4 ($970 - $3,550)
  { id: "j25", tier: 4, reqPower: 1900, name: "Hileli Rulet Masaları Kur", desc: "VIP salonlardaki masalara mıknatıslı sistem yerleştir.", energy: 60, cashMin: 970, cashMax: 1330, xp: 255, masterySteps: 34, dropItem: "a3", dropChance: 0.07 },
  { id: "j26", tier: 4, reqPower: 2200, name: "VIP Poker Odası Baskını", desc: "Yüksek bahisli gizli poker turnuvasını basıp masadaki tüm fişleri topla.", energy: 63, cashMin: 1120, cashMax: 1530, xp: 280, masterySteps: 35, dropItem: null, dropChance: 0 },
  { id: "j27", tier: 4, reqPower: 2550, name: "Rakip Kumarhaneyi Bas", desc: "Rakip ailenin kasasını patlatıp gece hasılatına el koy.", energy: 67, cashMin: 1290, cashMax: 1760, xp: 308, masterySteps: 36, dropItem: "w4", dropChance: 0.07 },
  { id: "j28", tier: 4, reqPower: 2950, name: "Yeraltı Dövüş Arenası Kasası", desc: "Kafes dövüşü organizasyonunun bahis havuzunu silahlı ekiple boşalt.", energy: 71, cashMin: 1490, cashMax: 2030, xp: 338, masterySteps: 37, dropItem: "a3", dropChance: 0.08 },
  { id: "j29", tier: 4, reqPower: 3400, name: "Kaçak At Yarışı Şikesi", desc: "Favori jokeyi satın alarak büyük bahisleri vur.", energy: 75, cashMin: 1720, cashMax: 2340, xp: 370, masterySteps: 38, dropItem: "v3", dropChance: 0.06 },
  { id: "j30", tier: 4, reqPower: 3900, name: "Lüks Otel Kasa Dairesi", desc: "Beş yıldızlı otelin müşterilere ait emanet kasalarını tek tek aç.", energy: 80, cashMin: 1980, cashMax: 2680, xp: 405, masterySteps: 39, dropItem: "v3", dropChance: 0.07 },
  { id: "j31", tier: 4, reqPower: 4450, name: "Büyük Casino İmparatorluğu", desc: "Şehrin en büyük kumarhanesinin tapusunu zorla üzerine geçir.", energy: 85, cashMin: 2280, cashMax: 3080, xp: 440, masterySteps: 40, dropItem: "w5", dropChance: 0.06 },
  { id: "j32", tier: 4, reqPower: 5100, name: "Bellagio Tarzı Büyük Kasa Soygunu", desc: "Havalandırma tünellerinden sızıp şehrin en büyük casino mahzenini boşalt.", energy: 90, cashMin: 2620, cashMax: 3550, xp: 480, masterySteps: 42, dropItem: "w5", dropChance: 0.07 },
  // Tier 5 ($2,900 - $9,950)
  { id: "j33", tier: 5, reqPower: 5850,  name: "Paravan Şirketlerle Para Akla", desc: "Kirli nakdi inşaat şirketleri üzerinden sisteme sok.", energy: 92, cashMin: 2900, cashMax: 3900, xp: 500, masterySteps: 38, dropItem: "v3", dropChance: 0.06 },
  { id: "j34", tier: 5, reqPower: 6700,  name: "Özel Yatırım Fonu Şantajı", desc: "Fon yöneticilerinin gizli kayıtlarını ele geçirip sus payı al.", energy: 96, cashMin: 3300, cashMax: 4450, xp: 545, masterySteps: 40, dropItem: null, dropChance: 0 },
  { id: "j35", tier: 5, reqPower: 7650,  name: "Borsa Manipülasyonu", desc: "Şirket yöneticilerine şantaj yaparak hisseleri yönlendir.", energy: 100, cashMin: 3780, cashMax: 5080, xp: 595, masterySteps: 42, dropItem: "a4", dropChance: 0.06 },
  { id: "j36", tier: 5, reqPower: 8750,  name: "Elmas Borsası Baskını", desc: "Finans kulesinin 40. katındaki elmas takas merkezine helikopterle in.", energy: 105, cashMin: 4320, cashMax: 5800, xp: 650, masterySteps: 43, dropItem: "w5", dropChance: 0.06 },
  { id: "j37", tier: 5, reqPower: 10000, name: "İsviçre Hesaplarını Hackle", desc: "Rakip baronların gizli offshore hesaplarını kendi hesabına aktar.", energy: 110, cashMin: 4950, cashMax: 6650, xp: 710, masterySteps: 45, dropItem: "w5", dropChance: 0.06 },
  { id: "j38", tier: 5, reqPower: 11400, name: "Darphane Nakil Konvoyu", desc: "Yeni basılmış banknotları taşıyan ağır zırhlı konvoyu havaya uçur.", energy: 115, cashMin: 5650, cashMax: 7600, xp: 775, masterySteps: 46, dropItem: "a4", dropChance: 0.07 },
  { id: "j39", tier: 5, reqPower: 13000, name: "Merkez Bankası Kasası Patlat", desc: "Yeraltı tüneli kazarak şehrin en büyük altın rezervini boşalt.", energy: 122, cashMin: 6480, cashMax: 8700, xp: 850, masterySteps: 48, dropItem: "v4", dropChance: 0.06 },
  { id: "j40", tier: 5, reqPower: 14800, name: "Ulusal Altın Rezervi Vurgunu", desc: "Yüksek güvenlikli yeraltı altın mahzenine ağır ekipmanla girip külçeleri yükle.", energy: 130, cashMin: 7400, cashMax: 9950, xp: 930, masterySteps: 50, dropItem: "v4", dropChance: 0.07 },
  // Tier 6 ($8,200 - $28,000)
  { id: "j41", tier: 6, reqPower: 16800, name: "Sınır Ötesi Konvoy", desc: "Zırhlı araçlarla sınır kapısından yüksek değerli sevkiyat geçir.", energy: 134, cashMin: 8200, cashMax: 11000, xp: 980, masterySteps: 45, dropItem: "a4", dropChance: 0.06 },
  { id: "j42", tier: 6, reqPower: 19200, name: "Kartel Para Treni Soygunu", desc: "Çöl hattında ilerleyen zırhlı nakit trenini raydan çıkarıp vagonları boşalt.", energy: 140, cashMin: 9350, cashMax: 12500, xp: 1060, masterySteps: 47, dropItem: null, dropChance: 0 },
  { id: "j43", tier: 6, reqPower: 22000, name: "Özel Jet Kaçakçılığı", desc: "Radara yakalanmayan özel jetlerle kıtalar arası operasyon yap.", energy: 146, cashMin: 10600, cashMax: 14200, xp: 1150, masterySteps: 48, dropItem: "v4", dropChance: 0.06 },
  { id: "j44", tier: 6, reqPower: 25200, name: "Ada Malikanesi Baskını", desc: "Rakip kartel baronunun özel adasındaki sığınağa denizden çıkarma yap.", energy: 152, cashMin: 12100, cashMax: 16100, xp: 1240, masterySteps: 50, dropItem: "a4", dropChance: 0.07 },
  { id: "j45", tier: 6, reqPower: 28800, name: "Yabancı Kartel Liderine Suikast", desc: "Rakip kartelin liderini lüks yatında etkisiz hale getir.", energy: 158, cashMin: 13800, cashMax: 18300, xp: 1340, masterySteps: 52, dropItem: "w5", dropChance: 0.06 },
  { id: "j46", tier: 6, reqPower: 33000, name: "Uluslararası Elmas Karteli Kasası", desc: "Antwerp'teki yüksek güvenlikli elmas mahzenini profesyonel ekiple boşalt.", energy: 165, cashMin: 15700, cashMax: 20800, xp: 1450, masterySteps: 54, dropItem: "w5", dropChance: 0.07 },
  { id: "j47", tier: 6, reqPower: 38000, name: "Küresel Yeraltı Konseyi", desc: "Tüm aileleri tek masa etrafında toplayıp mutlak liderliğini ilan et.", energy: 172, cashMin: 17900, cashMax: 23700, xp: 1580, masterySteps: 58, dropItem: "v4", dropChance: 0.07 },
  { id: "j48", tier: 6, reqPower: 44000, name: "Dünya Rezerv Bankası Büyük Soygunu", desc: "Tarihin en büyük soygunu: Kıta kasalarının tamamını boşaltıp mutlak imparator ol!", energy: 180, cashMin: 21000, cashMax: 28000, xp: 1750, masterySteps: 62, dropItem: "v4", dropChance: 0.08 }
];

// AİLE KONSEYİ & TEĞMENLER (CAPO / CONSIGLIERE)
const COUNCIL_DATA = [
  { id: "capo_luca", name: "Tetikçi Luca 'Çelik El'", title: "Savaş Komutanı (Underboss)", reqMafia: 5, hireCost: 600, allowedType: "weapon", icon: "fa-gun", accent: "text-crimson-400", desc: "Çatışmalarda ön saflarda savaşır. Atadığın silahın saldırı gücünü 3x katlayarak çeteye ekler ve savaş yağmasını +%15 artırır.", passiveText: "Atanan Silah Gücü x3 + Savaş Yağması +%15" },
  { id: "capo_tom", name: "Consigliere Tom Hagen", title: "Aile Avukatı & Stratejist", reqMafia: 12, hireCost: 2400, allowedType: "armor", icon: "fa-scale-balanced", accent: "text-sky-400", desc: "Emniyet ve adliyedeki bağlantıları yönetir. Aranma seviyesini otomatik düşürür ve polis rüşvet masraflarını %30 azaltır.", passiveText: "Atanan Zırh Gücü x3 + Rüşvet İndirimi %30 + Otomatik Yıldız Düşüşü" },
  { id: "capo_salvatore", name: "Muhasebeci Salvatore", title: "Finans & Haraç Direktörü", reqMafia: 22, hireCost: 8500, allowedType: "vehicle", icon: "fa-sack-dollar", accent: "text-emerald-400", desc: "Tüm mülk ve tesis tahsilatlarını yönetir. Pasif gelirleri +%18 artırır ve Üsteki Kara Para Aklama hızını +%25 hızlandırır.", passiveText: "Atanan Araç Gücü x3 + Pasif Gelir +%18 + Aklama Hızı +%25" },
  { id: "capo_elena", name: "Gölge Elena", title: "İstihbarat & Soygun Şefi", reqMafia: 35, hireCost: 26000, allowedType: "weapon", icon: "fa-user-secret", accent: "text-purple-400", desc: "Soygun rotalarını planlar. Tüm görevlerde başarı şansını mutlak +%6 artırır ve soygun nakit kazancını +%15 büyütür.", passiveText: "Atanan Silah Gücü x3 + +%6 Soygun Başarı Şansı + +%15 Soygun Nakdi" },
  { id: "capo_marco", name: "Zırhlı Marco", title: "Konvoy & Koruma Şefi", reqMafia: 50, hireCost: 85000, allowedType: "armor", icon: "fa-shield-halved", accent: "text-gold-400", desc: "Don'un kişisel koruma ordusunu yönetir. Çatışmalarda ve başarısız operasyonlarda alınan can (HP) hasarını %35 azaltır.", passiveText: "Atanan Zırh Gücü x3 + Alınan HP Hasarı -%35" }
];

// KİŞİSEL GARAJ & LÜKS YAŞAM
const LUXURY_ITEMS_DATA = [
  { id: "lux_car1", category: "garage", name: "1968 Klasik Mafya Cadillaci", desc: "Siyah parlak boyası ve beyaz yanaklı lastikleriyle sokaklarda saygı uyandırır.", price: 1800, respect: 25, maxEnergyBonus: 5, maxStaminaBonus: 1, passiveCash: 3, icon: "fa-car-side" },
  { id: "lux_car2", category: "garage", name: "Zırhlı İtalyan Süper Spor", desc: "0'dan 100'e 2.8 saniyede çıkan kurşun geçirmez VIP koleksiyon aracı.", price: 9500, respect: 85, maxEnergyBonus: 12, maxStaminaBonus: 3, passiveCash: 14, icon: "fa-gauge-high" },
  { id: "lux_car3", category: "garage", name: "Altın Kaplama Başkanlık Limuzini", desc: "Şehrin en güçlü isminin geldiğini herkesin bilmesini sağlayan zırhlı saray.", price: 42000, respect: 240, maxEnergyBonus: 25, maxStaminaBonus: 6, passiveCash: 55, icon: "fa-car" },
  { id: "lux_est1", category: "estate", name: "Göl Kenarı Taş Villa", desc: "Yüksek duvarlarla çevrili, özel korumalı ilk aile malikanen.", price: 6200, respect: 60, maxEnergyBonus: 10, maxStaminaBonus: 2, passiveCash: 9, icon: "fa-house-chimney" },
  { id: "lux_est2", category: "estate", name: "Tepeüstü İtalyan Malikanesi", desc: "Tüm şehre tepeden bakan, üzüm bağları ve yeraltı sığınağı olan dev malikane.", price: 32000, respect: 190, maxEnergyBonus: 22, maxStaminaBonus: 5, passiveCash: 42, icon: "fa-landmark-dome" },
  { id: "lux_est3", category: "estate", name: "Özel Karayip Adası & Sarayı", desc: "Kendi hava pisti ve marinası olan, devletlerin bile dokunamadığı özel ada.", price: 155000, respect: 650, maxEnergyBonus: 50, maxStaminaBonus: 12, passiveCash: 210, icon: "fa-umbrella-beach" },
  { id: "lux_air1", category: "fleet", name: "VIP Siyah Operasyon Helikopteri", desc: "Trafiğe takılmadan gökdelen çatılarından operasyon yönetmeni sağlar.", price: 21000, respect: 140, maxEnergyBonus: 18, maxStaminaBonus: 4, passiveCash: 28, icon: "fa-helicopter" },
  { id: "lux_air2", category: "fleet", name: "45 Metrelik Süper Yat 'La Famiglia'", desc: "Uluslararası sularda dokunulmaz toplantılar ve VIP partiler için yüzen saray.", price: 75000, respect: 380, maxEnergyBonus: 35, maxStaminaBonus: 8, passiveCash: 100, icon: "fa-sailboat" },
  { id: "lux_air3", category: "fleet", name: "Kıtalararası Özel Jet (Gulfstream)", desc: "Dünya yeraltı konseyinin tartışmasız tek hakimi olduğunu kanıtlar.", price: 245000, respect: 950, maxEnergyBonus: 70, maxStaminaBonus: 16, passiveCash: 340, icon: "fa-plane-up" }
];

// GECE KULÜBÜ TÜKETİM ÜRÜNLERİ (12 ÇEŞİT — HER BİRİ İLGİLİ TESİSTE ÜRETİLİR)
const DRINKS_DATA = [
  { id: "d1",  facilityId: "f1",  name: "Közde Çifte Türk Kahvesi",             desc: "Zihni açar, sokaklara hızlı dönmeni sağlar.",                               energy: 6,   stamina: 0, health: 0,  intox: 10, basePrice: 4,   icon: "fa-mug-hot",            tag: "Hafif" },
  { id: "d2",  facilityId: "f2",  name: "Zencefilli El Yapımı Tonik",           desc: "Ferahlatıcı özel karışım; hafif enerji ve toparlanma verir.",               energy: 10,  stamina: 0, health: 5,  intox: 12, basePrice: 8,   icon: "fa-bottle-water",       tag: "Ferahlatıcı" },
  { id: "d3",  facilityId: "f3",  name: "Gece Yarısı Cold Brew",                desc: "18 saat soğuk demlenmiş yoğun kafeinli gece içeceği.",                       energy: 15,  stamina: 0, health: 0,  intox: 16, basePrice: 14,  icon: "fa-mug-saucer",         tag: "Yüksek Kafein" },
  { id: "d4",  facilityId: "f4",  name: "Karanlık Arpa Fıçı Bira",              desc: "Özel mahzen mayalaması; hem enerji hem savaş cesareti verir.",               energy: 22,  stamina: 1, health: 0,  intox: 20, basePrice: 24,  icon: "fa-beer-mug-empty",     tag: "Mahzen Üretimi" },
  { id: "d5",  facilityId: "f5",  name: "Tekila Shot (Limon & Tuz)",            desc: "Hızlı bir ateşleme ile enerjini anında yükseltir.",                         energy: 32,  stamina: 1, health: 0,  intox: 24, basePrice: 38,  icon: "fa-whiskey-glass",      tag: "Popüler" },
  { id: "d6",  facilityId: "f6",  name: "Karanlık Espresso Martini",            desc: "Gece operasyonları için yüksek kafein ve kokteyl karışımı.",                 energy: 45,  stamina: 2, health: 0,  intox: 28, basePrice: 62,  icon: "fa-martini-glass",      tag: "Enerji + Day." },
  { id: "d7",  facilityId: "f7",  name: "El Sarımı Puro & Konyak",              desc: "Loca klasiği: sakinleştirir, enerji ve dayanıklılık kazandırır.",            energy: 60,  stamina: 2, health: 10, intox: 34, basePrice: 98,  icon: "fa-smoking",            tag: "Loca Klasiği" },
  { id: "d8",  facilityId: "f8",  name: "18 Yıllık İskoç Viskisi",              desc: "Mafya babalarının tercihi. Hem enerji hem savaş ateşi verir.",               energy: 80,  stamina: 3, health: 15, intox: 40, basePrice: 155, icon: "fa-wine-glass",         tag: "Ağır" },
  { id: "d9",  facilityId: "f9",  name: "Kara Trüflü VIP Kokteyl",              desc: "Sadece üst düzey konuklara sunulan nadir imza kokteyl.",                     energy: 105, stamina: 4, health: 22, intox: 46, basePrice: 240, icon: "fa-martini-glass-citrus", tag: "İmza Kokteyl" },
  { id: "d10", facilityId: "f10", name: "VIP Altın Şampanya",                   desc: "Localarda patlatılan şişe tüm çeteye moral ve enerji pompalar.",             energy: 135, stamina: 5, health: 30, intox: 54, basePrice: 375, icon: "fa-champagne-glasses",  tag: "VIP Lüks" },
  { id: "d11", facilityId: "f11", name: "Asırlık Mahzen Rezerv Şarabı",         desc: "İtalyan bağlarından gelen, yorgunluğu silen nadir yıllanmış şarap.",         energy: 170, stamina: 6, health: 40, intox: 60, basePrice: 580, icon: "fa-wine-bottle",        tag: "Koleksiyon" },
  { id: "d12", facilityId: "f12", name: "Yeşil Peri (Efsanevi Absinthe)",       desc: "Efsanevi özel karışım! Enerji ve dayanıklılığı zirveye taşır.",              energy: 220, stamina: 8, health: 55, intox: 68, basePrice: 900, icon: "fa-flask",              tag: "Efsanevi" }
];

// ÜRETİM TESİSLERİ (12 ÇEŞİT — ÜRETİLEN ÜRÜNLER DOĞRUDAN GECE KULÜBÜ ÜRÜNLERİDİR)
const FACILITIES_DATA = [
  { id: "f1",  drinkId: "d1",  name: "Arka Sokak Kahve Kavurma Ocağı",    desc: "Gece kulübü için taze çekilmiş közde Türk kahvesi kavurur.",                      reqLvl: 1,  buildCost: 180,    baseIncome: 2,    baseUnits: 3,  unitName: "Közde Çifte Türk Kahvesi",     unitValue: 4,   icon: "fa-mug-hot",            tag: "Kahve Kavurma" },
  { id: "f2",  drinkId: "d2",  name: "Mahalle Tonik & Gazoz İmalathanesi", desc: "Doğal zencefil ve bitkilerle kulübün özel tonik şişelerini doldurur.",           reqLvl: 2,  buildCost: 420,    baseIncome: 5,    baseUnits: 3,  unitName: "Zencefilli El Yapımı Tonik",   unitValue: 8,   icon: "fa-bottle-water",       tag: "İçecek Dolum" },
  { id: "f3",  drinkId: "d3",  name: "Soğuk Demleme (Cold Brew) Atölyesi", desc: "18 saatlik soğuk ekstraksiyon tanklarıyla yoğun kahve üretir.",                  reqLvl: 3,  buildCost: 950,    baseIncome: 10,   baseUnits: 4,  unitName: "Gece Yarısı Cold Brew",        unitValue: 14,  icon: "fa-mug-saucer",         tag: "Özel Demleme" },
  { id: "f4",  drinkId: "d4",  name: "Bodrum Katı Craft Bira İmalathanesi",desc: "Bakır kazanlarda kulübe özel koyu arpa fıçı birası mayalar.",                    reqLvl: 5,  buildCost: 2100,   baseIncome: 20,   baseUnits: 4,  unitName: "Karanlık Arpa Fıçı Bira",      unitValue: 24,  icon: "fa-beer-mug-empty",     tag: "Craft Mayalama" },
  { id: "f5",  drinkId: "d5",  name: "Eski Liman Agave & Tekila Damıtımevi",desc: "Limandan gizlice gelen agave özlerinden sert tekila damıtır.",                  reqLvl: 7,  buildCost: 4600,   baseIncome: 40,   baseUnits: 5,  unitName: "Tekila Shot (Limon & Tuz)",    unitValue: 38,  icon: "fa-whiskey-glass",      tag: "Kaçak Damıtım" },
  { id: "f6",  drinkId: "d6",  name: "Gizli Miksoloji & Likör Atölyesi",   desc: "Özel kahve likörleri ve hazır espresso martini şişeleri harmanlar.",             reqLvl: 9,  buildCost: 9800,   baseIncome: 75,   baseUnits: 5,  unitName: "Karanlık Espresso Martini",    unitValue: 62,  icon: "fa-martini-glass",      tag: "Miksoloji" },
  { id: "f7",  drinkId: "d7",  name: "Gizli Puro Sarım & Konyak Mahzeni",  desc: "VIP localar için el yapımı puro ve dinlendirilmiş konyak seti hazırlar.",        reqLvl: 11, buildCost: 20500,  baseIncome: 145,  baseUnits: 6,  unitName: "El Sarımı Puro & Konyak",      unitValue: 98,  icon: "fa-smoking",            tag: "Lüks Loca" },
  { id: "f8",  drinkId: "d8",  name: "Meşe Fıçı Viski Dinlendirme Tesisi", desc: "Yeraltı depolarında yıllandırılmış 18 yıllık İskoç viskisi şişeler.",            reqLvl: 14, buildCost: 42000,  baseIncome: 280,  baseUnits: 6,  unitName: "18 Yıllık İskoç Viskisi",      unitValue: 155, icon: "fa-wine-glass",         tag: "Yıllandırma" },
  { id: "f9",  drinkId: "d9",  name: "Artisan VIP Kokteyl & Esans Merkezi",desc: "Nadir aromalar ve kara trüf özüyle lüks imza kokteyller üretir.",                reqLvl: 17, buildCost: 85000,  baseIncome: 540,  baseUnits: 7,  unitName: "Kara Trüflü VIP Kokteyl",      unitValue: 240, icon: "fa-martini-glass-citrus", tag: "VIP Esans" },
  { id: "f10", drinkId: "d10", name: "Yeraltı Şampanya & Köpüklü Mahzeni", desc: "VIP localarda patlatılan altın yapraklı şampanyaları şişeler.",                  reqLvl: 20, buildCost: 170000, baseIncome: 1050, baseUnits: 7,  unitName: "VIP Altın Şampanya",           unitValue: 375, icon: "fa-champagne-glasses",  tag: "Elit Mahzen" },
  { id: "f11", drinkId: "d11", name: "Tarihi İtalyan Şarap Şatosu",        desc: "Özel üzüm bağlarından sınırlı sayıda koleksiyon rezerv şarap çıkarır.",          reqLvl: 24, buildCost: 340000, baseIncome: 2000, baseUnits: 8,  unitName: "Asırlık Mahzen Rezerv Şarabı", unitValue: 580, icon: "fa-wine-bottle",        tag: "Koleksiyon" },
  { id: "f12", drinkId: "d12", name: "Açık Deniz Yüzer Damıtım Gemisi",    desc: "Uluslararası sularda efsanevi yasaklı absinthe karışımını üretir.",              reqLvl: 28, buildCost: 680000, baseIncome: 3900, baseUnits: 8,  unitName: "Yeşil Peri (Efsanevi Absinthe)", unitValue: 900, icon: "fa-flask",            tag: "Dokunulmaz Filo" }
];

const ITEMS_DATA = [
  // Silahlar (15 Adet)
  { id: "w1",  tier: "Kademe I",    name: "Sustalı Bıçak",                 desc: "Yakın mesafe sokak kavgaları için hızlı ve gizli başlangıç silahı.", type: "weapon", attack: 4,    defense: 1,   price: 25,     icon: "fa-khanda" },
  { id: "w2",  tier: "Kademe II",   name: "Çivili Beyzbol Sopası",         desc: "Arka sokak baskınlarında rakibi sindiren ağır yakın dövüş silahı.",  type: "weapon", attack: 8,    defense: 2,   price: 70,     icon: "fa-hammer" },
  { id: "w3",  tier: "Kademe III",  name: "9mm Otomatik Tabanca",          desc: "Sokak çatışmalarında güvenilir ateş gücü sağlayan yarı otomatik tabanca.", type: "weapon", attack: 14,   defense: 3,   price: 185,    icon: "fa-gun" },
  { id: "w4",  tier: "Kademe IV",   name: "Altıpatlar Magnum (.44)",       desc: "Yüksek durdurucu güce sahip klasik yeraltı tabancası.",              type: "weapon", attack: 22,   defense: 5,   price: 450,    icon: "fa-gun" },
  { id: "w5",  tier: "Kademe V",    name: "Kısa Namlu Pompalı Tüfek",      desc: "Baskınlarda düşman hattını dağıtan yüksek tahrip güçlü av tüfeği.",  type: "weapon", attack: 34,   defense: 8,   price: 1050,   icon: "fa-crosshairs" },
  { id: "w6",  tier: "Kademe VI",   name: "Klasik Tommy Gun",              desc: "Mafya tarihinin efsanesi. Seri atış hızıyla rakiplere korku salar.", type: "weapon", attack: 52,   defense: 12,  price: 2350,   icon: "fa-crosshairs" },
  { id: "w7",  tier: "Kademe VII",  name: "Susturuculu Uzi MP",            desc: "Gece operasyonları ve hızlı araç içi saldırılar için ideal makineli.", type: "weapon", attack: 78,   defense: 18,  price: 5100,   icon: "fa-gun" },
  { id: "w8",  tier: "Kademe VIII", name: "AK-47 Taarruz Tüfeği",          desc: "Her koşulda çalışan, sokak savaşlarının vazgeçilmez ağır tüfeği.",   type: "weapon", attack: 115,  defense: 26,  price: 10800,  icon: "fa-person-rifle" },
  { id: "w9",  tier: "Kademe IX",   name: "Taktik M4 Karabin",             desc: "Lazer nişangahlı ve zırh delici mermili özel kuvvet tüfeği.",        type: "weapon", attack: 165,  defense: 38,  price: 22000,  icon: "fa-bullseye" },
  { id: "w10", tier: "Kademe X",    name: "Ağır Roketatar (RPG)",          desc: "Zırhlı konvoyları bile tek atışta yok eden ağır askeri mühimmat.",   type: "weapon", attack: 235,  defense: 55,  price: 44000,  icon: "fa-explosion" },
  { id: "w11", tier: "Kademe XI",   name: "Taktik Keskin Nişancı Sistemi", desc: "Lazer güdümlü, uzun menzilli zırh delici özel kartel cephanesi.",    type: "weapon", attack: 330,  defense: 78,  price: 85000,  icon: "fa-bullseye" },
  { id: "w12", tier: "Kademe XII",  name: "Döner Namlulu Minigun",         desc: "Dakikada binlerce mermi kusan durdurulamaz ağır baskın silahı.",     type: "weapon", attack: 460,  defense: 110, price: 160000, icon: "fa-burst" },
  { id: "w13", tier: "Kademe XIII", name: "Termobarik Bomba Fırlatıcı",    desc: "Düşman karargahlarını saniyeler içinde yerle bir eden ağır sistem.", type: "weapon", attack: 630,  defense: 150, price: 295000, icon: "fa-bomb" },
  { id: "w14", tier: "Kademe XIV",  name: "Askeri Taarruz Drone Filosu",   desc: "Gökyüzünden nokta atışı yapan yüksek teknolojili yeraltı silah ağı.", type: "weapon", attack: 850,  defense: 205, price: 520000, icon: "fa-jet-fighter-up" },
  { id: "w15", tier: "Kademe XV",   name: "Yörünge Güdümlü Kartel Füzesi", desc: "Uluslararası sendikaların en üst düzey yıkıcı gizli silah sistemi.", type: "weapon", attack: 1140, defense: 275, price: 880000, icon: "fa-rocket" },
  // Zırhlar (15 Adet)
  { id: "a1",  tier: "Kademe I",    name: "Kalın Deri Ceket",              desc: "Bıçak darbelerine ve hafif sıyrıklara karşı temel sokak koruması.",  type: "armor",  attack: 1,    defense: 4,    price: 30,     icon: "fa-shirt" },
  { id: "a2",  tier: "Kademe II",   name: "Çelik Takviyeli Trençkot",      desc: "Astarına metal şeritler dikilmiş şık ve dayanıklı mafya paltosu.",   type: "armor",  attack: 2,    defense: 8,    price: 82,     icon: "fa-shirt" },
  { id: "a3",  tier: "Kademe III",  name: "Kevlar Çelik Yelek",            desc: "Ceket altına giyilebilen, tabanca mermilerini durduran balistik yelek.", type: "armor", attack: 3,   defense: 14,   price: 215,    icon: "fa-vest" },
  { id: "a4",  tier: "Kademe IV",   name: "Taktik Polis Yeleği",           desc: "Emniyet deposundan sızdırılmış, omuz ve göğüs korumalı yelek.",      type: "armor",  attack: 5,    defense: 23,   price: 520,    icon: "fa-vest-patches" },
  { id: "a5",  tier: "Kademe V",    name: "Zırhlı İtalyan Takımı",         desc: "Kurşun geçirmez özel dokuma kumaştan dikilmiş ölümcül takım elbise.", type: "armor", attack: 8,    defense: 36,   price: 1200,   icon: "fa-user-tie" },
  { id: "a6",  tier: "Kademe VI",   name: "Seramik Plakalı Balistik Set",  desc: "Yüksek kalibreli tüfek mermilerini emen seramik zırh plakaları.",    type: "armor",  attack: 12,   defense: 55,   price: 2700,   icon: "fa-shield-halved" },
  { id: "a7",  tier: "Kademe VII",  name: "SWAT Baskın Kalkanı & Zırhı",   desc: "Yakın çatışmalarda tüm ekibe siper olan ağır balistik kalkan seti.", type: "armor",  attack: 18,   defense: 82,   price: 5800,   icon: "fa-shield-halved" },
  { id: "a8",  tier: "Kademe VIII", name: "Ağır Operasyon Zırhı",          desc: "Büyük çatışmalar için tam vücut koruması sağlayan ağır taktik zırh.", type: "armor", attack: 26,   defense: 120,  price: 12200,  icon: "fa-user-shield" },
  { id: "a9",  tier: "Kademe IX",   name: "Karbon Fiber Komando Zırhı",    desc: "Hem hafif hem kurşun geçirmez, hareket kabiliyeti yüksek elit zırh.", type: "armor",  attack: 38,   defense: 172,  price: 25000,  icon: "fa-user-shield" },
  { id: "a10", tier: "Kademe X",    name: "Patlayıcı İmha Zırh Takımı",    desc: "Şarapnel ve el bombalarına karşı üst düzey dirençli zırhlı tulum.",  type: "armor",  attack: 54,   defense: 245,  price: 49500,  icon: "fa-helmet-safety" },
  { id: "a11", tier: "Kademe XI",   name: "Titanyum Eksoskeleton Yelek",   desc: "Ağır kalibreli mermileri sektiren karaborsa özel kuvvet zırhı.",     type: "armor",  attack: 76,   defense: 345,  price: 96000,  icon: "fa-shield" },
  { id: "a12", tier: "Kademe XII",  name: "Grafen Nano-Dokuma Zırh",       desc: "Laboratuvarda geliştirilmiş ultra yoğun darbe emici nano zırh.",     type: "armor",  attack: 108,  defense: 480,  price: 180000, icon: "fa-shield-virus" },
  { id: "a13", tier: "Kademe XIII", name: "Juggernaut Ağır Muharebe Seti", desc: "Yürüyen kale etkisi yaratan tam zırhlı ağır saldırı ve savunma seti.", type: "armor", attack: 150,  defense: 660,  price: 330000, icon: "fa-shield" },
  { id: "a14", tier: "Kademe XIV",  name: "Kartel İmparatorluk Zırh Seti", desc: "Tam kapsamlı balistik kalkan ve zırh paketiyle yenilmez savunma.",   type: "armor",  attack: 205,  defense: 890,  price: 585000, icon: "fa-crown" },
  { id: "a15", tier: "Kademe XV",   name: "Aegis Stratejik Savunma Zırhı", desc: "Elektromanyetik destekli, devlet ordularında bile bulunmayan zırh.", type: "armor",  attack: 275,  defense: 1190, price: 960000, icon: "fa-shield-halved" },
  // Araçlar (15 Adet)
  { id: "v1",  tier: "Kademe I",    name: "Modifiyeli Eski Sedan",         desc: "Olay yerinden hızlı uzaklaşmak için güçlendirilmiş kaçış arabası.",  type: "vehicle", attack: 3,    defense: 3,    price: 45,      icon: "fa-car" },
  { id: "v2",  tier: "Kademe II",   name: "Kaçak Yarış Motosikleti",       desc: "Dar ara sokaklarda polis takibinden sıyrılan çevik sokak motoru.",   type: "vehicle", attack: 6,    defense: 7,    price: 120,     icon: "fa-motorcycle" },
  { id: "v3",  tier: "Kademe III",  name: "Siyah Mafya Kamyoneti",         desc: "Tüm ekibi ve ağır silahları taşıyabilen, çarpmalara dayanıklı araç.", type: "vehicle", attack: 11,   defense: 13,   price: 310,     icon: "fa-truck-pickup" },
  { id: "v4",  tier: "Kademe IV",   name: "Klasik Amerikan Muscle Car",    desc: "V8 motoruyla takipçilerini toz içinde bırakan çelik tamponlu araç.", type: "vehicle", attack: 18,   defense: 21,   price: 740,     icon: "fa-car-side" },
  { id: "v5",  tier: "Kademe V",    name: "Zırhlı VIP SUV",                desc: "Kurşun geçirmez camlı, yüksek torklu şehir içi koruma cipi.",        type: "vehicle", attack: 28,   defense: 33,   price: 1750,    icon: "fa-car-side" },
  { id: "v6",  tier: "Kademe VI",   name: "Kurşun Geçirmez Limuzin",       desc: "Çelik plakalarla güçlendirilmiş, ağır ateş altında ilerleyen VIP araç.", type: "vehicle", attack: 43, defense: 50,   price: 3900,    icon: "fa-car-side" },
  { id: "v7",  tier: "Kademe VII",  name: "Çalıntı Banka Zırhlısı",        desc: "Çift katmanlı çelik gövdesiyle barikatları aşan nakil aracı.",       type: "vehicle", attack: 65,   defense: 76,   price: 8400,    icon: "fa-truck-fast" },
  { id: "v8",  tier: "Kademe VIII", name: "Modifiyeli Zırhlı Spor Coupe",  desc: "Hem süper hız hem balistik koruma sunan özel kaçakçı aracı.",        type: "vehicle", attack: 96,   defense: 112,  price: 17800,   icon: "fa-gauge-high" },
  { id: "v9",  tier: "Kademe IX",   name: "Ağır Zırhlı Savaş Konvoyu",     desc: "Makineli taretlere sahip, şehir savaşlarında durdurulamayan filo.",  type: "vehicle", attack: 140,  defense: 162,  price: 36000,   icon: "fa-truck-monster" },
  { id: "v10", tier: "Kademe X",    name: "Taktik Personel Taşıyıcı (APC)", desc: "Mayına ve ağır silahlara dayanıklı askeri sınıf zırhlı araç.",      type: "vehicle", attack: 200,  defense: 232,  price: 72000,   icon: "fa-truck-monster" },
  { id: "v11", tier: "Kademe XI",   name: "Silahlı Hücumbot Filosu",       desc: "Liman ve açık deniz operasyonlarında üstünlük kuran hızlı tekneler.", type: "vehicle", attack: 285,  defense: 330,  price: 138000,  icon: "fa-ship" },
  { id: "v12", tier: "Kademe XII",  name: "Silahlı Operasyon Helikopteri", desc: "Hava desteği ve hızlı intikal sağlayan ağır makineli helikopter.",   type: "vehicle", attack: 400,  defense: 460,  price: 260000,  icon: "fa-helicopter" },
  { id: "v13", tier: "Kademe XIII", name: "Zırhlı Muharebe Tankı",         desc: "Karaborsadan temin edilmiş, rakip kalelerini dümdüz eden dev tank.", type: "vehicle", attack: 550,  defense: 635,  price: 475000,  icon: "fa-shield-halved" },
  { id: "v14", tier: "Kademe XIV",  name: "Zırhlı Komuta & Taarruz Filosu", desc: "Kıta çapında operasyon yöneten tam donanımlı yeraltı ordusu.",      type: "vehicle", attack: 750,  defense: 865,  price: 840000,  icon: "fa-jet-fighter" },
  { id: "v15", tier: "Kademe XV",   name: "Hayalet Kartel Hava Filosu",    desc: "Radara yakalanmayan ağır silahlı jet ve taarruz filosu.",            type: "vehicle", attack: 1010, defense: 1165, price: 1450000, icon: "fa-jet-fighter-up" }
];

const PROPERTIES_DATA = [
  { id: "p1", district: "Eski Rıhtım", category: "Araç & Lojistik", name: "Kaçak Oto Tamirhanesi", desc: "Çalıntı araçların şasi numaralarını siler, sahte plaka basar ve karaborsaya sürer.", basePrice: 140, income: 2, icon: "fa-wrench" },
  { id: "p6", district: "Varoşlar", category: "Yeraltı Bahis", name: "Mahalle İddia & Bahis Bayisi", desc: "Yasadışı sokak boksu ve kaçak spor müsabakalarından günlük bahis komisyonu keser.", basePrice: 340, income: 5, icon: "fa-ticket" },
  { id: "p2", district: "Şehir Merkezi", category: "Kumar & Eğlence", name: "Yeraltı Kumarhanesi", desc: "Arka odadaki yüksek bahisli poker ve barbut masalarından kasa payı toplar.", basePrice: 750, income: 11, icon: "fa-dice" },
  { id: "p7", district: "Doğu Sanayi", category: "Para Aklama", name: "Paravan İnşaat & Hafriyat Şirketi", desc: "Belediye ihalelerine fesat karıştırır, şişirilmiş faturalarla kirli nakdi aklar.", basePrice: 1650, income: 24, icon: "fa-helmet-safety" },
  { id: "p3", district: "Neon Bulvarı", category: "VIP Eğlence", name: "Lüks Gece Kulübü Şubesi", desc: "Şehrin elitlerinin uğrak mekanı; şişe servisi ve VIP localar üzerinden nakit aklar.", basePrice: 3500, income: 52, icon: "fa-martini-glass-citrus" },
  { id: "p8", district: "Ticaret Merkezi", category: "Koruma Ağı", name: "Özel Güvenlik & Tahsilat Ajansı", desc: "Kuyumcu ve iş insanlarına zorunlu koruma sözleşmesi imzalatarak düzenli haraç toplar.", basePrice: 7400, income: 110, icon: "fa-shield-halved" },
  { id: "p4", district: "Kuzey Limanı", category: "Gümrük & İthalat", name: "Özel Liman İskelesi", desc: "Gümrük memurlarının denetlemediği özel rıhtımlardan kaçak konteyner geçiş ücreti alır.", basePrice: 15000, income: 230, icon: "fa-ship" },
  { id: "p9", district: "Finans Kuleleri", category: "Kıymetli Maden", name: "Kuyumcu & Elmas Takas Merkezi", desc: "Çalıntı mücevherleri eritip sertifikalı pırlanta olarak uluslararası pazara sürer.", basePrice: 31000, income: 480, icon: "fa-gem" },
  { id: "p5", district: "Tepeüstü", category: "Prestij & Turizm", name: "Beş Yıldızlı Mafya Oteli", desc: "Yabancı baronların ağırlandığı, dokunulmazlık sağlayan dev otel ve kumar kompleksi.", basePrice: 64000, income: 1020, icon: "fa-hotel" },
  { id: "p10", district: "Küresel Hat", category: "Uluslararası Finans", name: "Offshore Yatırım & Finans Holdingi", desc: "Kıtalararası paravan fonlar ve kredi ağları üzerinden tüm yeraltı ekonomisinden pay alır.", basePrice: 135000, income: 2200, icon: "fa-globe" }
];

// GECE KULÜBÜ KADEMELERİ (salesPerTick = Her 20 saniyede müşterilerin satın aldığı ürün adedi)
const CLUB_TIERS = [
  { level: 1, name: "Arka Sokak Barı (Club Noir)", buyCost: 1200, drinkDiscount: 0.15, priceBonus: 1.00, maxStorage: 250, salesPerTick: 4,  desc: "Mekan senin! İçkilerde %15 indirim açılır, müşteriler her 20 sn'de 4 ürün satın alır." },
  { level: 2, name: "Neon VIP Lounge",              buyCost: 6500, drinkDiscount: 0.25, priceBonus: 1.20, maxStorage: 750, salesPerTick: 10, desc: "Zengin müşteriler akın eder. Fiyatlar +%20 artar, her 20 sn'de 10 ürün satılır." },
  { level: 3, name: "Elit Yeraltı Sarayı",          buyCost: 28000, drinkDiscount: 0.35, priceBonus: 1.45, maxStorage: 2200, salesPerTick: 22, desc: "Şehrin en ünlü isimleri burada! Fiyatlar +%45 artar, her 20 sn'de 22 ürün satılır." },
  { level: 4, name: "İmparatorluk Gökdelen Kulübü", buyCost: 115000, drinkDiscount: 0.45, priceBonus: 1.80, maxStorage: 6500, salesPerTick: 45, desc: "Sınırsız VIP talep! Fiyatlar +%80 artar, her 20 sn'de 45 ürün satılır." }
];

const HQ_BUILDINGS_DATA = [
  { id: "b_command", isTownHall: true, name: "Komuta Merkezi (Ana Üs)", desc: "Üssün kalbi (Belediye Binası). Diğer tüm binaların çıkabileceği maksimum seviyeyi belirler. Her seviye +1 Tesis Slotu, +150 Kulüp Deposu ve +25 Üs Savunması kazandırır.", baseCost: 250, costMult: 2.15, baseTimeSec: 120, timeMult: 1.95, maxLvl: 10, icon: "fa-chess-rook", effectText: "Diğer binaların seviye kilidini açar • +1 Tesis Slotu • +150 Kulüp Deposu" },
  { id: "b_laundry", name: "Kara Para Aklama Merkezi", desc: "Soygun ve haraçtan gelen yağmalanabilir Kirli Parayı zamanla %100 güvenli Temiz Paraya dönüştürür. Seviyesi arttıkça aklama limiti büyür ve komisyon düşer.", baseCost: 180, costMult: 2.05, baseTimeSec: 90, timeMult: 1.90, maxLvl: 10, icon: "fa-money-bill-transfer", effectText: "Her seviye aklama kapasitesini 2.4x büyütür & komisyonu -%0.5 düşürür" },
  { id: "b_vault", name: "Yeraltı Çelik Mahzeni", desc: "Aklanmamış kirli paranı gizli bölmelerde saklar. Baskınlarda düşmanın yağmalayabileceği kirli para oranını kalıcı olarak düşürür.", baseCost: 160, costMult: 2.00, baseTimeSec: 90, timeMult: 1.88, maxLvl: 10, icon: "fa-vault", effectText: "Her seviye yağmalanabilir oranı -%1.5 düşürür & gizli koruma tabanı ekler" },
  { id: "b_defense_wall", name: "Zırhlı Sur & Nöbetçi Kuleleri", desc: "Üssün çevresini zırhlı duvarlar ve silahlı kulelerle güçlendirir. Hem Üs Savunmasını hem çete savunmasını artırır.", baseCost: 200, costMult: 2.05, baseTimeSec: 105, timeMult: 1.92, maxLvl: 10, icon: "fa-tower-observation", effectText: "Her seviye +40 Üs Savunması (+%4 Çarpan) & +8 Çete Savunması" },
  { id: "b_armory", name: "Yeraltı Taktik Cephaneliği", desc: "Karargah savunmasını ve ekibin ateş gücünü yükseltir. Çetene kalıcı Saldırı & Savunma bonusu kazandırır.", baseCost: 220, costMult: 2.00, baseTimeSec: 100, timeMult: 1.90, maxLvl: 10, icon: "fa-shield-virus", effectText: "Her seviye +10 Saldırı/Savunma, +20 Üs Savunması & +50 Kulüp Deposu" },
  { id: "b_heist_room", name: "Soygun Planlama Odası", desc: "Kasa krokileri ve kaçış rotaları burada hazırlanır. İşe aldığın soyguncuların getirdiği ganimet miktarını artırır.", baseCost: 200, costMult: 1.95, baseTimeSec: 90, timeMult: 1.88, maxLvl: 10, icon: "fa-map-location-dot", effectText: "Her seviye otomatik soygun gelirini +%15 & +50 Kulüp Deposu" },
  { id: "b_logistics", name: "Kara Lojistik & Dağıtım Üssü", desc: "Tesislerden kulübe giden sevkiyat ağını büyütür. Gece Kulübü VIP Depo sınırını +250 birim ve tesis üretimini +%12 artırır.", baseCost: 280, costMult: 2.10, baseTimeSec: 120, timeMult: 1.95, maxLvl: 8, icon: "fa-truck-fast", effectText: "Her seviye +250 Kulüp Depo Kapasitesi & +%12 Tesis Üretimi" },
  { id: "b_barracks", name: "Yeraltı Kışlası", desc: "Sefer baskınları için özel silahlı birlikler eğitir. Kışlada hazır bekleyen askerler üssüne ekstra savunma kazandırır; seviyesi arttıkça kapasite büyür ve üst kademe birlikler açılır.", baseCost: 190, costMult: 2.05, baseTimeSec: 95, timeMult: 1.90, maxLvl: 10, icon: "fa-person-military-rifle", effectText: "Her seviye +10 Kışla Kapasitesi & yeni baskın birlikleri açar" }
];

const RAID_TROOPS_DATA = [
  { id: "t_thug",     tier: 1, name: "Sokak Tetikçisi", role: "Hızlı Piyade",     desc: "Ucuz ve hızlı eğitilen hafif silahlı baskın ekibi. İlk seferler için idealdir.",             reqBarracksLvl: 1, housingSpace: 1, cost: 12,  trainSec: 20,  attack: 4,   defense: 2,  icon: "fa-person-rifle" },
  { id: "t_enforcer", tier: 2, name: "Zırhlı Fedai",    role: "Ön Hat & Garnizon", desc: "Ağır yelekli koruma. Kışlada beklerken yüksek üs savunması sağlar, baskında dirençlidir.",    reqBarracksLvl: 2, housingSpace: 2, cost: 35,  trainSec: 40,  attack: 9,   defense: 11, icon: "fa-user-shield" },
  { id: "t_sniper",   tier: 3, name: "Keskin Nişancı",  role: "Yüksek Ateş Gücü",  desc: "Uzak mesafeden düşman kulelerini susturur. Yüksek saldırı gücüyle yıldız skorunu yükseltir.", reqBarracksLvl: 4, housingSpace: 3, cost: 95,  trainSec: 65,  attack: 26,  defense: 9,  icon: "fa-crosshairs" },
  { id: "t_sapper",   tier: 4, name: "Sabotajcı",       role: "Sur Kırıcı",        desc: "Patlayıcı uzmanı. Zırhlı duvarları ve ağır savunma hatlarını delmek için eğitilir.",         reqBarracksLvl: 6, housingSpace: 4, cost: 240, trainSec: 95,  attack: 52,  defense: 22, icon: "fa-bomb" },
  { id: "t_hitman",   tier: 5, name: "Elit İnfazcı",    role: "Özel Harekat",      desc: "Yeraltı dünyasının en ölümcül profesyonel timi. Hem baskında hem savunmada ezici güç sunar.", reqBarracksLvl: 8, housingSpace: 6, cost: 620, trainSec: 140, attack: 125, defense: 65, icon: "fa-skull-crossbones" }
];

const HEIST_CREW_DATA = [
  { id: "hc1", name: "Kasa Hırsızı 'Gölge'", role: "Kuyumcu & Gece Soygunları", desc: "Sessizce kilitleri açar, her 60 saniyede bir nakit ve Kademe I–II ekipman getirir.", reqCommandLvl: 1, hireCost: 950, basePayout: 10, baseXp: 6, intervalSec: 60, lootChance: 0.08, lootPool: ["w1", "w2", "a1", "a2", "v1"], icon: "fa-mask" },
  { id: "hc2", name: "Siber Korsan 'Hayalet'", role: "Banka & ATM Sızmaları", desc: "Dijital hesaplara sızarak düzenli nakit ve Kademe II–III ekipman aktarır.", reqCommandLvl: 2, hireCost: 3800, basePayout: 38, baseXp: 16, intervalSec: 60, lootChance: 0.10, lootPool: ["w2", "w3", "a2", "a3", "v2"], icon: "fa-laptop-code" },
  { id: "hc3", name: "Ağır Silah Uzmanı 'Tank'", role: "Zırhlı Konvoy Baskınları", desc: "Banka nakil araçlarını basar; yüksek nakit yanında Kademe III–IV silah/zırh düşürür.", reqCommandLvl: 3, hireCost: 14500, basePayout: 135, baseXp: 40, intervalSec: 60, lootChance: 0.15, lootPool: ["w3", "w4", "a3", "a4", "v3"], icon: "fa-person-rifle" },
  { id: "hc4", name: "Usta Planlamacı 'Profesör'", role: "Merkez Bankası & Kartel Vurgunları", desc: "Büyük çaplı soygunlar organize eder, yüksek nakit ve Kademe IV–V elit teçhizat getirir.", reqCommandLvl: 4, hireCost: 52000, basePayout: 460, baseXp: 95, intervalSec: 60, lootChance: 0.18, lootPool: ["w4", "w5", "a4", "a5", "v4"], icon: "fa-user-secret" }
];

const ACHIEVEMENTS_DATA = [
  { id: "ach_jobs_10", category: "Soygunlar", name: "Sokak Çaylağı", desc: "Toplam 10 suç operasyonu veya soygun tamamla.", icon: "fa-shoe-prints", target: 10, getVal: s => s.jobsDone, rewardCash: 65, rewardXp: 40, rewardSp: 0 },
  { id: "ach_jobs_50", category: "Soygunlar", name: "Profesyonel Soyguncu", desc: "Toplam 50 suç operasyonu veya soygun tamamla.", icon: "fa-mask", target: 50, getVal: s => s.jobsDone, rewardCash: 550, rewardXp: 180, rewardSp: 1 },
  { id: "ach_jobs_200", category: "Soygunlar", name: "Yeraltı Efsanesi", desc: "Toplam 200 suç operasyonu veya soygun tamamla.", icon: "fa-crown", target: 200, getVal: s => s.jobsDone, rewardCash: 4500, rewardXp: 850, rewardSp: 2 },
  { id: "ach_jobs_600", category: "Soygunlar", name: "Suç İmparatoru", desc: "Toplam 600 suç operasyonu veya soygun tamamla.", icon: "fa-skull", target: 600, getVal: s => s.jobsDone, rewardCash: 28000, rewardXp: 3200, rewardSp: 3 },
  { id: "ach_mastery_1", category: "Ustalık", name: "İlk Ustalık Kademesi", desc: "Herhangi bir görevde en az Gümüş Kademeye ulaş.", icon: "fa-medal", target: 1, getVal: s => Object.values(s.jobMastery || {}).filter(m => m.tier >= 1).length, rewardCash: 220, rewardXp: 120, rewardSp: 1 },
  { id: "ach_mastery_5", category: "Ustalık", name: "Bölge Hakimi", desc: "5 farklı görevde Altın Kademe veya üstüne ulaş.", icon: "fa-award", target: 5, getVal: s => Object.values(s.jobMastery || {}).filter(m => m.tier >= 2).length, rewardCash: 3500, rewardXp: 650, rewardSp: 2 },
  { id: "ach_boss_1", category: "Hakimiyet", name: "İlk Bölge Fatihi", desc: "Herhangi bir bölgenin patronunu yenerek bölgeyi ele geçir.", icon: "fa-flag", target: 1, getVal: s => Object.keys(s.conqueredRegions || {}).length, rewardCash: 1100, rewardXp: 300, rewardSp: 1 },
  { id: "ach_boss_6", category: "Hakimiyet", name: "Şehrin Tek Hakimi", desc: "6 bölgenin tamamını ele geçir.", icon: "fa-earth-americas", target: 6, getVal: s => Object.keys(s.conqueredRegions || {}).length, rewardCash: 85000, rewardXp: 5000, rewardSp: 4 },
  { id: "ach_wins_10", category: "Çatışma", name: "Sokak Kavgacısı", desc: "Rakip çetelere karşı 10 çatışma kazan.", icon: "fa-fist-raised", target: 10, getVal: s => s.wins, rewardCash: 300, rewardXp: 150, rewardSp: 1 },
  { id: "ach_wins_50", category: "Çatışma", name: "Acımasız Tetikçi", desc: "Rakip çetelere karşı 50 çatışma kazan.", icon: "fa-crosshairs", target: 50, getVal: s => s.wins, rewardCash: 3200, rewardXp: 600, rewardSp: 2 },
  { id: "ach_mafia_15", category: "Çete", name: "Büyüyen Aile", desc: "Çete büyüklüğünü 15 üyeye çıkar.", icon: "fa-users", target: 15, getVal: s => s.mafiaSize, rewardCash: 1600, rewardXp: 350, rewardSp: 1 },
  { id: "ach_council_3", category: "Konsey", name: "Aile Konseyi Kuruldu", desc: "Aile Konseyine en az 3 teğmen (Capo) ata.", icon: "fa-chess-king", target: 3, getVal: s => Object.values(s.council || {}).filter(c => c.hired).length, rewardCash: 6500, rewardXp: 800, rewardSp: 2 },
  { id: "ach_cash_100k", category: "Servet", name: "İlk Büyük Vurgun", desc: "Kariyerin boyunca toplam $5,000 nakit kazan.", icon: "fa-sack-dollar", target: 5000, getVal: s => (s.stats && s.stats.totalCashEarned) || s.cash + s.bank, rewardCash: 750, rewardXp: 250, rewardSp: 1 },
  { id: "ach_cash_5m", category: "Servet", name: "Büyük Baron", desc: "Kariyerin boyunca toplam $250,000 nakit kazan.", icon: "fa-vault", target: 250000, getVal: s => (s.stats && s.stats.totalCashEarned) || s.cash + s.bank, rewardCash: 18000, rewardXp: 1800, rewardSp: 2 },
  { id: "ach_luxury_4", category: "Statü", name: "Lüks Koleksiyoncu", desc: "Kişisel Garaj & Lüks Yaşamdan 4 farklı statü varlığı satın al.", icon: "fa-gem", target: 4, getVal: s => Object.keys(s.luxuryOwned || {}).length, rewardCash: 9500, rewardXp: 1100, rewardSp: 2 },
  { id: "ach_passive_25", category: "Doktrin", name: "Yeraltı Stratejisti", desc: "Pasif Yetenek Ağacında toplam 25 seviye aç.", icon: "fa-diagram-project", target: 25, getVal: s => Object.values(s.passiveTree || {}).reduce((a, b) => a + b, 0), rewardCash: 12000, rewardXp: 1500, rewardSp: 2 }
];

const PASSIVE_BRANCHES = [
  {
    id: "heist",
    title: "Soygun & Gölge Sanatı",
    subtitle: "Soygun gelirlerini, XP kazanımını ve ganimet şansını kalıcı artırır.",
    icon: "fa-mask",
    accent: "text-amber-400",
    border: "border-amber-600/40",
    bgBadge: "bg-amber-950/70 text-amber-300 border-amber-700/50",
    nodes: [
      { id: "p_heist_cut", tier: 1, name: "Keskin Pay Hesabı", desc: "Her seviye tüm görev ve soygunlardan kazanılan nakit parayı +%1.5 artırır.", maxLvl: 15, baseCost: 650, costMult: 1.72, reqLvl: 1, reqNode: null, bonusPerLvl: 1.5, formatBonus: l => `+%${(l * 1.5).toFixed(1)} Soygun Nakdi` },
      { id: "p_street_rep", tier: 2, name: "Sokak Saygınlığı", desc: "Her seviye görev ve soygunlardan kazanılan deneyimi (XP) +%1.2 artırır.", maxLvl: 12, baseCost: 2200, costMult: 1.80, reqLvl: 3, reqNode: { id: "p_heist_cut", lvl: 3 }, bonusPerLvl: 1.2, formatBonus: l => `+%${(l * 1.2).toFixed(1)} Görev XP` },
      { id: "p_mastery_eye", tier: 3, name: "Kasa Uzmanlığı", desc: "Her seviye görev ustalık ilerlemesi ve Ustalık Puanı kazanımını +%2 artırır.", maxLvl: 10, baseCost: 7200, costMult: 1.92, reqLvl: 6, reqNode: { id: "p_street_rep", lvl: 3 }, bonusPerLvl: 2.0, formatBonus: l => `+%${(l * 2).toFixed(0)} Ustalık Hızı & UP` },
      { id: "p_loot_sense", tier: 4, name: "Ganimet Kokusu", desc: "Her seviye görevlerden eşya düşürme şansını mutlak +%0.5 artırır.", maxLvl: 10, baseCost: 22000, costMult: 2.05, reqLvl: 10, reqNode: { id: "p_mastery_eye", lvl: 3 }, bonusPerLvl: 0.5, formatBonus: l => `+%${(l * 0.5).toFixed(1)} Ganimet Şansı` },
      { id: "p_shadow_syndicate", tier: 5, name: "Gölge Sendikası Doktrini", desc: "Her seviye tüm soygun nakit gelirlerini +%2.5 daha katlar.", maxLvl: 8, baseCost: 82000, costMult: 2.25, reqLvl: 16, reqNode: { id: "p_loot_sense", lvl: 4 }, bonusPerLvl: 2.5, formatBonus: l => `+%${(l * 2.5).toFixed(1)} Ekstra Soygun Geliri` }
    ]
  },
  {
    id: "vitality",
    title: "Kondisyon & Biyoloji",
    subtitle: "Enerji, dayanıklılık ve can yenilenme sürelerini kalıcı kısaltır.",
    icon: "fa-bolt",
    accent: "text-emerald-400",
    border: "border-emerald-600/40",
    bgBadge: "bg-emerald-950/70 text-emerald-300 border-emerald-700/50",
    nodes: [
      { id: "p_energy_regen", tier: 1, name: "Adrenalin Metabolizması", desc: "Her seviye Enerji yenilenme süresini 2 saniye kısaltır (Temel: 120 sn).", maxLvl: 15, baseCost: 800, costMult: 1.75, reqLvl: 1, reqNode: null, bonusPerLvl: 2, formatBonus: l => `-${l * 2} sn Enerji Süresi` },
      { id: "p_stam_regen", tier: 2, name: "Savaş Kondisyonu", desc: "Her seviye Dayanıklılık yenilenme süresini 2 saniye kısaltır (Temel: 120 sn).", maxLvl: 12, baseCost: 2600, costMult: 1.82, reqLvl: 3, reqNode: { id: "p_energy_regen", lvl: 3 }, bonusPerLvl: 2, formatBonus: l => `-${l * 2} sn Dayanıklılık Süresi` },
      { id: "p_hp_regen", tier: 3, name: "Çelik İrade", desc: "Her seviye doğal Can (HP) yenilenme süresini 1.5 saniye kısaltır (Temel: 90 sn).", maxLvl: 10, baseCost: 8400, costMult: 1.95, reqLvl: 6, reqNode: { id: "p_stam_regen", lvl: 3 }, bonusPerLvl: 1.5, formatBonus: l => `-${(l * 1.5).toFixed(1)} sn Can Süresi` },
      { id: "p_liver_steel", tier: 4, name: "Demir Karaciğer", desc: "Her seviye Gece Kulübü alkol toleransı düşüş süresini 1.5 saniye hızlandırır.", maxLvl: 8, baseCost: 24500, costMult: 2.08, reqLvl: 10, reqNode: { id: "p_hp_regen", lvl: 3 }, bonusPerLvl: 1.5, formatBonus: l => `-${(l * 1.5).toFixed(1)} sn Ayılma Süresi` },
      { id: "p_private_doc", tier: 5, name: "Özel Cerrah Sözleşmesi", desc: "Her seviye Yeraltı Kliniği tedavi masraflarını %3 düşürür.", maxLvl: 8, baseCost: 76000, costMult: 2.20, reqLvl: 15, reqNode: { id: "p_liver_steel", lvl: 3 }, bonusPerLvl: 3, formatBonus: l => `-%${l * 3} Hastane İndirimi` }
    ]
  },
  {
    id: "economy",
    title: "Yeraltı Ekonomisi",
    subtitle: "Pasif gelirleri, banka aklamayı ve ticari marjları büyütür.",
    icon: "fa-sack-dollar",
    accent: "text-sky-400",
    border: "border-sky-600/40",
    bgBadge: "bg-sky-950/70 text-sky-300 border-sky-700/50",
    nodes: [
      { id: "p_prop_income", tier: 1, name: "Sıkı Tahsilat Ağı", desc: "Her seviye Mülk ve Tesislerin dakikalık gelirini +%1.5 artırır.", maxLvl: 15, baseCost: 950, costMult: 1.76, reqLvl: 2, reqNode: null, bonusPerLvl: 1.5, formatBonus: l => `+%${(l * 1.5).toFixed(1)} Pasif Gelir` },
      { id: "p_bank_launder", tier: 2, name: "Offshore Aklama Uzmanı", desc: "Her seviye İsviçre Bankası yatırma komisyonunu %0.4 düşürür (Temel: %10).", maxLvl: 12, baseCost: 3100, costMult: 1.85, reqLvl: 4, reqNode: { id: "p_prop_income", lvl: 3 }, bonusPerLvl: 0.4, formatBonus: l => `-%${(l * 0.4).toFixed(1)} Banka Komisyonu` },
      { id: "p_club_vip", tier: 3, name: "VIP Müşteri Portföyü", desc: "Her seviye Gece Kulübündeki ürün satış gelirlerini +%1.5 artırır.", maxLvl: 10, baseCost: 9800, costMult: 1.98, reqLvl: 7, reqNode: { id: "p_bank_launder", lvl: 3 }, bonusPerLvl: 1.5, formatBonus: l => `+%${(l * 1.5).toFixed(1)} Kulüp Satış Geliri` },
      { id: "p_heist_passive", tier: 4, name: "Karargah Vurgun Payı", desc: "Her seviye Karargah soygun ekibinin dakikalık gelirini +%2 artırır.", maxLvl: 10, baseCost: 29000, costMult: 2.10, reqLvl: 11, reqNode: { id: "p_club_vip", lvl: 3 }, bonusPerLvl: 2.0, formatBonus: l => `+%${(l * 2).toFixed(0)} Ekip Soygun Geliri` },
      { id: "p_cartel_monopoly", tier: 5, name: "Kartel Tekeli Doktrini", desc: "Her seviye tüm mülk, tesis ve soygun ekibi gelirlerini +%2.5 artırır.", maxLvl: 8, baseCost: 110000, costMult: 2.30, reqLvl: 18, reqNode: { id: "p_heist_passive", lvl: 4 }, bonusPerLvl: 2.5, formatBonus: l => `+%${(l * 2.5).toFixed(1)} Küresel Gelir` }
    ]
  },
  {
    id: "warfare",
    title: "Savaş & Hakimiyet",
    subtitle: "Çete gücünü, yağma miktarını ve ekipman verimini artırır.",
    icon: "fa-skull-crossbones",
    accent: "text-crimson-400",
    border: "border-crimson-600/40",
    bgBadge: "bg-crimson-950/70 text-crimson-300 border-crimson-700/50",
    nodes: [
      { id: "p_atk_mult", tier: 1, name: "Agresif Baskın Taktiği", desc: "Her seviye toplam Saldırı Gücünü +%1 artırır.", maxLvl: 12, baseCost: 1100, costMult: 1.78, reqLvl: 2, reqNode: null, bonusPerLvl: 1.0, formatBonus: l => `+%${l} Toplam Saldırı` },
      { id: "p_def_mult", tier: 2, name: "Zırhlı Konvoy Düzeni", desc: "Her seviye toplam Savunma Gücünü +%1 artırır.", maxLvl: 12, baseCost: 3400, costMult: 1.84, reqLvl: 4, reqNode: { id: "p_atk_mult", lvl: 3 }, bonusPerLvl: 1.0, formatBonus: l => `+%${l} Toplam Savunma` },
      { id: "p_war_loot", tier: 3, name: "Acımasız Yağmacı", desc: "Her seviye sokak çatışmalarında rakipten çalınan parayı +%2 artırır.", maxLvl: 10, baseCost: 10800, costMult: 1.98, reqLvl: 8, reqNode: { id: "p_def_mult", lvl: 3 }, bonusPerLvl: 2.0, formatBonus: l => `+%${l * 2} Savaş Yağması` },
      { id: "p_recruit_disc", tier: 4, name: "Yeraltı İtibarı", desc: "Her seviye çeteye yeni adam toplama maliyetini %1.5 düşürür.", maxLvl: 10, baseCost: 31000, costMult: 2.12, reqLvl: 12, reqNode: { id: "p_war_loot", lvl: 3 }, bonusPerLvl: 1.5, formatBonus: l => `-%${(l * 1.5).toFixed(1)} Üye Maliyeti` },
      { id: "p_don_authority", tier: 5, name: "Mutlak Otorite", desc: "Her seviye hem Saldırı hem Savunma gücünü +%1.5 daha artırır.", maxLvl: 8, baseCost: 98000, costMult: 2.28, reqLvl: 17, reqNode: { id: "p_recruit_disc", lvl: 4 }, bonusPerLvl: 1.5, formatBonus: l => `+%${(l * 1.5).toFixed(1)} Saldırı & Savunma` }
    ]
  }
];

// 8 RAKİP MAFYA AİLESİ
const RIVAL_FAMILIES_DATA = [
  { id: "fam_1", rank: 1, name: "Moretti Sokak Kardeşliği", leader: "Lorenzo 'Kısa Namlu' Moretti", turf: "Eski Rıhtım & Arka Sokaklar", desc: "Varoşlardaki kaçak bahis ve mahalle tefeciliğini yöneten yerel sokak ailesi.", reqMafia: 2, defense: 45, winsToSubjugate: 3, avgIncome: 20, baseSharePct: 12, stepSharePct: 4, maxSharePct: 50, staminaCost: 1, winXp: 18, icon: "fa-khanda", accent: "text-zinc-300" },
  { id: "fam_2", rank: 2, name: "Bianchi Lojistik Ailesi", leader: "Marco 'Gümrükçü' Bianchi", turf: "Doğu Sanayi & Depo Bölgesi", desc: "Kamyon filoları ve kaçak sigara-alkol sevkiyatlarıyla tanınan disiplinli aile.", reqMafia: 5, defense: 175, winsToSubjugate: 4, avgIncome: 75, baseSharePct: 15, stepSharePct: 4, maxSharePct: 55, staminaCost: 1, winXp: 42, icon: "fa-truck-ramp-box", accent: "text-amber-400" },
  { id: "fam_3", rank: 3, name: "Conti Liman Sendikası", leader: "Silvio 'Demir Kanca' Conti", turf: "Kuzey Konteyner Limanı", desc: "İthalat-ihracat iskelelerini ve gümrük antrepolarını demir yumrukla tutan denizci aile.", reqMafia: 10, defense: 580, winsToSubjugate: 5, avgIncome: 260, baseSharePct: 15, stepSharePct: 5, maxSharePct: 60, staminaCost: 1, winXp: 95, icon: "fa-anchor", accent: "text-sky-400" },
  { id: "fam_4", rank: 4, name: "Bellini Casino Hanedanı", leader: "Vittorio 'As' Bellini", turf: "Neon Bulvarı & VIP Kumarhaneler", desc: "Şehrin en lüks gece kulüpleri, rulet salonları ve yüksek bahis masalarının sahibi.", reqMafia: 18, defense: 1850, winsToSubjugate: 6, avgIncome: 880, baseSharePct: 18, stepSharePct: 5, maxSharePct: 63, staminaCost: 2, winXp: 210, icon: "fa-dice", accent: "text-purple-400" },
  { id: "fam_5", rank: 5, name: "Visconti Finans & Emlak", leader: "Kont Alessandro Visconti", turf: "Merkez Gökdelenler & Kuyumcular Çarşısı", desc: "Paravan holdingler, elmas borsası ve özel yatırım fonlarıyla kirli servet yöneten aristokrat aile.", reqMafia: 28, defense: 5400, winsToSubjugate: 7, avgIncome: 2700, baseSharePct: 18, stepSharePct: 5, maxSharePct: 65, staminaCost: 2, winXp: 460, icon: "fa-building-columns", accent: "text-emerald-400" },
  { id: "fam_6", rank: 6, name: "Drago Silah & Zırh Karteli", leader: "General Bogdan Drago", turf: "Eski Askeri Tersane & Yeraltı Cephaneliği", desc: "Ağır askeri mühimmat, zırhlı araç ve paralı asker ticareti yapan acımasız savaş lordları.", reqMafia: 42, defense: 14500, winsToSubjugate: 8, avgIncome: 7600, baseSharePct: 20, stepSharePct: 5, maxSharePct: 70, staminaCost: 2, winXp: 980, icon: "fa-shield-halved", accent: "text-crimson-400" },
  { id: "fam_7", rank: 7, name: "Corleone-Valli Konseyi", leader: "Don Cesare Valli", turf: "Tepeüstü Malikaneleri & İsviçre Hattı", desc: "Eski kuşak mafya geleneklerini devlet içi dokunulmazlıkla birleştiren kadim konsey ailesi.", reqMafia: 60, defense: 36000, winsToSubjugate: 9, avgIncome: 19500, baseSharePct: 20, stepSharePct: 5, maxSharePct: 75, staminaCost: 3, winXp: 2100, icon: "fa-chess-king", accent: "text-amber-300" },
  { id: "fam_8", rank: 8, name: "Montenegro Küresel Sendikası", leader: "El Emperador Rafael Montenegro", turf: "Uluslararası Hava Üssü & Açık Deniz Sarayı", desc: "Kıtalararası kaçakçılık ağlarını ve yeraltı bankacılığını tek elde toplayan zirvedeki dev hanedan.", reqMafia: 85, defense: 88000, winsToSubjugate: 10, avgIncome: 48000, baseSharePct: 22, stepSharePct: 6, maxSharePct: 80, staminaCost: 3, winXp: 4500, icon: "fa-crown", accent: "text-gold-400" }
];

const RIVAL_NAMES = [
  "Kızıl Ejder Çetesi", "Solano Ailesi", "Demir Yumruklar", "Gece Kurtları",
  "Gölge Sendikası", "Vito'nun Fedaileri", "Karaborsa Karteli", "Kuzey Yakası Çetesi",
  "Büyük Patron Falcone", "Çelik Dişler", "Rıhtım Korsanları", "Altın Tabanca Ekibi"
];

// RASTGELE YERALTI OLAYLARI & İKİLEMLER (NOIR EVENTS)
const NOIR_EVENTS_DATA = [
  {
    id: "ev_informant",
    title: "Limanda Muhbir Yakalandı!",
    icon: "fa-user-secret",
    desc: "Adamların rıhtımda emniyete bilgi sızdıran eski bir muhbiri kıstırdı. Ne yapılacağına sadece sen karar verebilirsin.",
    choices: [
      {
        label: "Sustur ve İbret Olsun",
        hint: "+Büyük XP • +18% Aranma Isısı",
        run: () => {
          const xp = 25 + gameState.level * 10;
          gainXp(xp);
          addWantedHeat(18);
          SoundFX.playGun();
          return `Muhbir susturuldu. Sokaklar senin acımasızlığını konuşuyor! (+${xp} XP, +18% Aranma)`;
        }
      },
      {
        label: "Çifte Ajan Yap (Rüşvetle Bağla)",
        getCost: () => Math.max(10, Math.floor(gameState.cash * 0.10)),
        hint: (cost) => `${formatMoney(cost)} nakit öde (Üzerindeki nakdin %10'u) • Aranma Isısı -%35 düşer`,
        run: (cost) => {
          gameState.cash -= cost;
          gameState.wantedHeat = Math.max(0, (gameState.wantedHeat || 0) - 35);
          SoundFX.playCash();
          return `Muhbire ${formatMoney(cost)} ödedin; artık emniyete yanlış bilgi sızdırıyor! (-%35 Aranma)`;
        }
      },
      {
        label: "Şehirden Sür",
        hint: "Güvenli seçenek • Küçük XP kazan",
        run: () => {
          const xp = 10 + gameState.level * 3;
          gainXp(xp);
          return `Muhbir ilk yük gemisiyle şehri terk etti. (+${xp} XP)`;
        }
      }
    ]
  },
  {
    id: "ev_weapon_crate",
    title: "Sahipsiz Kaçak Silah Sandığı",
    icon: "fa-boxes-stacked",
    desc: "Liman arkasında gümrükten kaçırılmış, başıboş bir silah sandığı tespit edildi. Rakip çeteler de yolda!",
    choices: [
      {
        label: "Silahlı Baskınla Çök!",
        hint: "%70 şansla rastgele yüksek ekipman • %30 şansla -18 HP & +12% Aranma",
        run: () => {
          if (Math.random() < 0.70) {
            const pool = ITEMS_DATA.filter(i => i.price <= Math.max(850, (gameState.cash + gameState.bank) * 0.5 + 650));
            const pick = pool[Math.floor(Math.random() * pool.length)] || ITEMS_DATA[0];
            gameState.inventory[pick.id] = (gameState.inventory[pick.id] || 0) + 1;
            SoundFX.playCash();
            return `Sandığı kaptın! Cephaneliğine 1x ${pick.name} eklendi!`;
          } else {
            const loss = Math.min(gameState.health - 1, 18);
            gameState.health = Math.max(1, gameState.health - loss);
            addWantedHeat(12);
            SoundFX.playFail();
            return `Rakip pusuya yatmıştı! Çatışmada -${loss} HP hasar alıp geri çekildin.`;
          }
        }
      },
      {
        label: "Konumunu Karaborsaya Sat",
        hint: () => `Garanti +${formatMoney(Math.floor(20 + gameState.level * 28))} Nakit Kazancı • 0 Risk`,
        run: () => {
          const cash = Math.floor(20 + gameState.level * 28);
          gameState.cash += cash;
          recordCashEarned(cash);
          SoundFX.playCash();
          return `Bilgiyi sattın ve elini kirletmeden +${formatMoney(cash)} kazandın!`;
        }
      }
    ]
  },
  {
    id: "ev_dirty_cop",
    title: "Kirli Müfettişten Gece Ziyareti",
    icon: "fa-handcuffs",
    desc: "Emniyetten kıdemli bir müfettiş arka kapıdan geldi. Elinde ekibinle ilgili sıcak bir dosya var.",
    choices: [
      {
        label: "Zarfı Uzat (Sus Payı)",
        getCost: () => Math.max(12, Math.floor(gameState.level * 22)),
        hint: (cost) => `${formatMoney(cost)} nakit öde • Tüm Aranma Seviyesi sıfırlanır +10 Enerji yenilenir`,
        run: (cost) => {
          gameState.cash -= cost;
          gameState.wantedHeat = 0;
          gameState.energy = Math.min(getEffectiveMaxEnergy(), gameState.energy + 10);
          SoundFX.playCash();
          return `${formatMoney(cost)} karşılığında dosya kül oldu! Aranma sıfırlandı, +10 Enerji.`;
        }
      },
      {
        label: "Kendi Kirli Dosyasını Yüzüne Vur",
        hint: "İtibar (40+) veya Seviye (5+) yüksekse bedavaya kurtul • Yoksa +15% Aranma",
        run: () => {
          if (getLuxuryStats().totalRespect >= 40 || gameState.level >= 5) {
            const xp = 35 + gameState.level * 8;
            gainXp(xp);
            SoundFX.playLevelUp();
            return `Müfettiş blöfünü yuttu ve özür dileyip gitti! (+${xp} XP)`;
          } else {
            addWantedHeat(15);
            SoundFX.playSiren();
            return `Müfettiş gülüp çıktı, sokaklara devriye saldı! (+15% Aranma)`;
          }
        }
      }
    ]
  },
  {
    id: "ev_doctor_serum",
    title: "Yeraltı Doktorundan Özel Karışım",
    icon: "fa-syringe",
    desc: "Klinikten tanıdığın doktor, yorgunluğu anında silen deneysel bir adrenalin şişesi getirdi.",
    choices: [
      {
        label: "Satın Al ve Uygula",
        getCost: () => 15 + gameState.level * 14,
        hint: (cost) => `${formatMoney(cost)} nakit öde • Enerji +%50 & Can tamamen dolar`,
        run: (cost) => {
          gameState.cash -= cost;
          const maxE = getEffectiveMaxEnergy();
          gameState.energy = Math.min(maxE, gameState.energy + Math.ceil(maxE * 0.5));
          gameState.health = gameState.maxHealth;
          SoundFX.playCash();
          return `Kendini demir gibi hissediyorsun! (-${formatMoney(cost)}, Enerji ve Can yenilendi)`;
        }
      },
      {
        label: "Geri Çevir",
        hint: "Güvenme, hiçbir şey kaybetme",
        run: () => "Doktoru nazikçe geri çevirdin."
      }
    ]
  },
  {
    id: "ev_rival_truce",
    title: "Rakip Aileden Sürpriz Teklif",
    icon: "fa-handshake",
    desc: "Komşu bölgenin genç lideri ortak bir sevkiyat için masaya oturmak istiyor.",
    choices: [
      {
        label: "Ortak Sevkiyata Gir",
        hint: () => `%75 şansla +${formatMoney(Math.floor(35 + gameState.level * 48))} nakit kâr • %25 şansla pusu (-15 HP)`,
        run: () => {
          if (Math.random() < 0.75) {
            const profit = Math.floor(35 + gameState.level * 48);
            gameState.cash += profit;
            recordCashEarned(profit);
            SoundFX.playCash();
            return `Sevkiyat kusursuz geçti! Payına +${formatMoney(profit)} düştü.`;
          } else {
            const loss = Math.min(gameState.health - 1, 15);
            gameState.health = Math.max(1, gameState.health - loss);
            SoundFX.playGun();
            return `Tuzaktı! Çatışmadan -${loss} HP hasarla sıyrıldın.`;
          }
        }
      },
      {
        label: "Masayı Bas ve Haraca Bağla",
        hint: "Anında +2 Dayanıklılık, +XP ve +12% Aranma",
        run: () => {
          gameState.stamina = Math.min(getEffectiveMaxStamina(), gameState.stamina + 2);
          const xp = 30 + gameState.level * 7;
          gainXp(xp);
          addWantedHeat(12);
          SoundFX.playGun();
          return `Gözdağı verdin! +2 Dayanıklılık ve +${xp} XP kazandın.`;
        }
      }
    ]
  },
  {
    id: "ev_journalist",
    title: "Gazeteci Gizli Fotoğraflar Çekti",
    icon: "fa-camera",
    desc: "Bir muhabir gece kulübü çıkışındaki gizli toplantıyı fotoğraflamış. Yarın manşet olabilir!",
    choices: [
      {
        label: "Fotoğrafları Satın Al",
        getCost: () => 18 + gameState.level * 18,
        hint: (cost) => `${formatMoney(cost)} nakit öde • +XP & Aranma -%20 düşer`,
        run: (cost) => {
          gameState.cash -= cost;
          gameState.wantedHeat = Math.max(0, (gameState.wantedHeat || 0) - 20);
          const xp = 20 + gameState.level * 5;
          gainXp(xp);
          SoundFX.playCash();
          return `Negatifler artık senin elinde (-${formatMoney(cost)}, +${xp} XP).`;
        }
      },
      {
        label: "Umursama, Reklamın İyisi Kötüsü Olmaz",
        hint: "+35 XP & +14% Aranma",
        run: () => {
          const xp = 35 + gameState.level * 9;
          gainXp(xp);
          addWantedHeat(14);
          return `Gazetede adın çıktı! Yeraltında namın büyüdü (+${xp} XP, +14% Aranma).`;
        }
      }
    ]
  }
];

// PLANLI BÜYÜK VURGUNLAR
const PLANNED_HEISTS_DATA = [
  {
    id: "ph1",
    name: "Merkez Kuyumcu Mahzeni",
    desc: "Lazer sensörlü elmas mahzenine 3 aşamalı gece operasyonu.",
    reqLvl: 2,
    reqPower: 65,
    cooldownSec: 600,
    baseCash: 220,
    baseXp: 95,
    lootTier: ["w2", "a2", "v1"],
    stages: [
      { title: "Aşama 1: Çatıdan Sızma & Alarm Kesme", baseChance: 84, mult: 1.0, text: "Güvenlik kameraları kör edildi, havalandırma boşluğundan mahzen koridoruna indin." },
      { title: "Aşama 2: Elmas Vitrinlerini Boşaltma", baseChance: 70, mult: 2.2, text: "İlk kasa açıldı! Şimdi içerideki nadir pırlanta bölmelerine girebilir veya elindekilerle kaçabilirsin." },
      { title: "Aşama 3: Ana Çelik Kasa & Polis Barikatından Kaçış", baseChance: 55, mult: 4.0, text: "Son aşama! Ana kasa büyük servet barındırıyor ama sirenler yaklaşmaya başladı." }
    ]
  },
  {
    id: "ph2",
    name: "Zırhlı Para Treni Vurgunu",
    desc: "Vadi köprüsünde durdurulacak devlet nakil trenine yüksek tempolu baskın.",
    reqLvl: 6,
    reqPower: 420,
    cooldownSec: 900,
    baseCash: 1350,
    baseXp: 340,
    lootTier: ["w3", "a3", "v2"],
    stages: [
      { title: "Aşama 1: Lokomotifi Durdurma", baseChance: 82, mult: 1.0, text: "Sinyalizasyon hacklendi, zırhlı tren köprü girişinde fren yaptı!" },
      { title: "Aşama 2: Zırhlı Vagonu Patlatma", baseChance: 68, mult: 2.2, text: "Vagon kapısı patlatıldı, banknot çuvalları araçlara yükleniyor!" },
      { title: "Aşama 3: Altın Külçe Vagonu & Helikopter Takibi", baseChance: 52, mult: 4.2, text: "Arka vagonda altın sandıkları var ancak özel tim helikopteri ufukta belirdi!" }
    ]
  },
  {
    id: "ph3",
    name: "Grand Casino Ana Kasası",
    desc: "Şehrin en büyük kumarhanesinin yeraltı para sayım odasına profesyonel vurgun.",
    reqLvl: 11,
    reqPower: 2200,
    cooldownSec: 1200,
    baseCash: 6800,
    baseXp: 1100,
    lootTier: ["w4", "a4", "v3"],
    stages: [
      { title: "Aşama 1: VIP Güvenlik Aşımı", baseChance: 80, mult: 1.0, text: "Sahte personel kartlarıyla güvenlik odasını ele geçirdin." },
      { title: "Aşama 2: Biyometrik Kasa Kapısı", baseChance: 66, mult: 2.3, text: "Kasa kapısı açıldı, nakit rafları önünde duruyor!" },
      { title: "Aşama 3: Patronun Gizli Elmas Kasası", baseChance: 50, mult: 4.4, text: "İç kasada gizli belgeler ve elmaslar var. Devam etmek büyük cesaret ister!" }
    ]
  },
  {
    id: "ph4",
    name: "Ulusal Merkez Bankası Altın Rezervi",
    desc: "Efsanevi son vurgun: Kıtanın en sıkı korunan yeraltı altın mahzenini boşalt!",
    reqLvl: 17,
    reqPower: 11500,
    cooldownSec: 1500,
    baseCash: 32000,
    baseXp: 3600,
    lootTier: ["w5", "w6", "a5", "v4", "v5"],
    stages: [
      { title: "Aşama 1: Yeraltı Tünelinden Sızma", baseChance: 78, mult: 1.0, text: "Matkaplar duvarı deldi, lazer kafes devre dışı bırakıldı!" },
      { title: "Aşama 2: Altın Külçe Paletlerini Yükleme", baseChance: 64, mult: 2.4, text: "İlk altın paletleri kamyona yüklendi! Şimdi çıkmak güvenli, devam etmek efsanevi!" },
      { title: "Aşama 3: Tam Rezerv Tahliyesi & Özel Kuvvet Kuşatması", baseChance: 48, mult: 4.8, text: "Tüm şehir alarma geçti! Son kasayı da boşaltıp tarihe geçmeye hazır mısın?" }
    ]
  }
];

const HEIST_APPROACHES = {
  stealth: { name: "Sessiz Sızma", chanceMod: 0, heatPerStage: 4, damageMult: 0.7, feeRate: 0, desc: "Düşük aranma (+4%/aşama), dengeli risk." },
  assault: { name: "Ağır Silahlı Baskın", chanceMod: 10, heatPerStage: 10, damageMult: 1.35, feeRate: 0, desc: "+%10 başarı şansı, yüksek aranma (+10%/aşama) & ağır hasar riski." },
  insider: { name: "İçeriden Köstebek", chanceMod: 16, heatPerStage: 6, damageMult: 0.85, feeRate: 0.15, desc: "Temel ödülün %15'ini öde, tüm aşamalarda +%16 başarı şansı kazan!" }
};

// İŞE GİR (YASAL KILIF & KISA MOLA VARDİYALARI)
const LEGAL_JOBS_DATA = [
  {
    id: "work_rest",
    name: "Gece Kuryeliği & Çay Ocağı",
    tag: "Enerji & Dayanıklılık Odaklı",
    desc: "Sakin bir gece vardiyasında soluklan. Enerji ve Dayanıklılık yenilenme hızın 2x artar.",
    durationSec: 180,
    icon: "fa-mug-hot",
    accent: "text-amber-400",
    mults: { energy: 2.0, stamina: 2.0, health: 1.0, intox: 1.0, wanted: 1.0 },
    salaryBase: 6,
    salaryPerLvl: 3,
    finishText: "Bitiş Bonusu: +%15 Enerji + Yasal Maaş",
    applyFinish: () => {
      const bonusE = Math.max(3, Math.ceil(getEffectiveMaxEnergy() * 0.15));
      gameState.energy = Math.min(getEffectiveMaxEnergy(), gameState.energy + bonusE);
      return `+${bonusE} Enerji`;
    }
  },
  {
    id: "work_alibi",
    name: "Paravan Gece Bekçiliği",
    tag: "Polis & Aranma Odaklı (Alibi)",
    desc: "Emniyet kayıtlarına temiz mesai yazdır. Aranma seviyen 2.5x daha hızlı düşer.",
    durationSec: 180,
    icon: "fa-user-shield",
    accent: "text-sky-400",
    mults: { energy: 1.0, stamina: 1.0, health: 1.0, intox: 1.0, wanted: 2.5 },
    salaryBase: 8,
    salaryPerLvl: 4,
    finishText: "Bitiş Bonusu: -%12 Aranma Isısı + Yasal Maaş",
    applyFinish: () => {
      const before = gameState.wantedHeat || 0;
      gameState.wantedHeat = Math.max(0, before - 12);
      return `-%${before - gameState.wantedHeat} Aranma`;
    }
  },
  {
    id: "work_detox",
    name: "Liman Hamamı & Detoks Vardiyası",
    tag: "Alkol Toleransı & Can Odaklı",
    desc: "Sıcak buhar ve dinlenme ile alkolü hızla at. Ayılma ve Can yenilenmesi 2.5x hızlanır.",
    durationSec: 150,
    icon: "fa-droplet",
    accent: "text-purple-400",
    mults: { energy: 1.0, stamina: 1.0, health: 2.5, intox: 2.5, wanted: 1.0 },
    salaryBase: 5,
    salaryPerLvl: 2,
    finishText: "Bitiş Bonusu: -%10 Tolerans, +%15 Can + Maaş",
    applyFinish: () => {
      const beforeI = gameState.intoxication || 0;
      gameState.intoxication = Math.max(0, beforeI - 10);
      const bonusH = Math.max(10, Math.ceil(gameState.maxHealth * 0.15));
      gameState.health = Math.min(gameState.maxHealth, gameState.health + bonusH);
      return `-%${beforeI - gameState.intoxication} Tolerans, +${bonusH} HP`;
    }
  },
  {
    id: "work_balanced",
    name: "Belediye Park & Temiz Sicil Vardiyası",
    tag: "Dengeli 5 Dakikalık Mola",
    desc: "Gözlerden uzak 5 dakikalık mesai. Enerji, Dayanıklılık, Can, Ayılma ve Aranma 1.6x hızlanır.",
    durationSec: 300,
    icon: "fa-broom",
    accent: "text-emerald-400",
    mults: { energy: 1.6, stamina: 1.6, health: 1.6, intox: 1.6, wanted: 1.6 },
    salaryBase: 12,
    salaryPerLvl: 5,
    finishText: "Bitiş Bonusu: +%10 Enerji, -%8 Tolerans, -%8 Aranma",
    applyFinish: () => {
      const bonusE = Math.max(2, Math.ceil(getEffectiveMaxEnergy() * 0.10));
      gameState.energy = Math.min(getEffectiveMaxEnergy(), gameState.energy + bonusE);
      gameState.intoxication = Math.max(0, (gameState.intoxication || 0) - 8);
      gameState.wantedHeat = Math.max(0, (gameState.wantedHeat || 0) - 8);
      return `+${bonusE} Enerji, -%8 Tolerans, -%8 Aranma`;
    }
  }
];