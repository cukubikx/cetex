/* ==========================================================================
   OFFLINE DATABASE — 20 SURAH & DUA ITEMS, RECITERS, MOODS, TESBİHAT
   ========================================================================== */
(function (H) {
  'use strict';

const RECITERS = {
  'Alafasy_128kbps': 'Mishary Alafasy',
  'Husary_128kbps': 'Mahmoud Al-Husary',
  'Abdurrahmaan_As-Sudais_192kbps': 'Abdurrahman Es-Sudeys'
};

const MOOD_FILTERS = [
  'Tümü',
  'Sıkıntı & Kaygı',
  'Korunma',
  'Uyku Öncesi',
  'Sabah & Akşam',
  'Şükür',
  'Bağışlanma'
];

const HOME_MOODS = [
  { tag: 'Sıkıntı & Kaygı', sub: 'Gönül ferahlığı', color: '#D4AF6A' },
  { tag: 'Korunma', sub: 'Huzur & emniyet', color: '#3D9970' },
  { tag: 'Uyku Öncesi', sub: 'Gece duası', color: '#7D95C9' },
  { tag: 'Şükür', sub: 'Hamd & bereket', color: '#C98F6B' }
];

const TESBIHAT_CHAIN_ID = 'tesbihat_chain';
const TESBIHAT_STEPS = [
  { name: 'Sübhanallah', ar: 'سُبْحَانَ اللَّهِ', tr: 'Allah her türlü eksiklikten uzaktır', target: 33 },
  { name: 'Elhamdülillah', ar: 'الْحَمْدُ لِلَّهِ', tr: 'Hamd yalnız Allah’a mahsustur', target: 33 },
  { name: 'Allahu Ekber', ar: 'اللَّهُ أَكْبَرُ', tr: 'Allah en büyüktür', target: 33 },
  {
    name: 'Tevhid Duası (Son Adım)',
    ar: 'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
    tr: "Lâ ilâhe illallâhü vahdehû lâ şerîke leh, lehül-mülkü ve lehül-hamdü ve hüve alâ külli şey'in kadîr",
    target: 1
  }
];

const DEFAULT_DAILY_TASKS = [
  { id: 'task_fatiha', type: 'read', title: 'Fatiha Suresi Oku', contentId: 'fatiha', target: 1 },
  { id: 'task_ayetel', type: 'read', title: 'Ayetel Kürsi Oku', contentId: 'ayetel-kursi', target: 1 },
  { id: 'task_zikir33', type: 'zikir', title: '33 Kez Zikir Çek', target: 33 }
];

const CONTENTS_DB = [
  {
    id: 'fatiha',
    title: 'Fatiha Suresi',
    category: 'Namaz Sureleri',
    tags: ['Şükür', 'Sabah & Akşam'],
    context: "Kur'an-ı Kerim'in açılış suresidir. Her namazın her rekatında okunur; hamd, şükür ve dosdoğru yola iletilme duasıdır.",
    verses: [
      { no: 1, audio: '001001', ar: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", tr: "Bismillâhirrahmânirrahîm", meal: "Rahmân ve Rahîm olan Allah'ın adıyla." },
      { no: 2, audio: '001002', ar: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ", tr: "Elhamdü lillâhi rabbil'âlemîn", meal: "Hamd, âlemlerin Rabbi Allah'a mahsustur." },
      { no: 3, audio: '001003', ar: "الرَّحْمَٰنِ الرَّحِيمِ", tr: "Errahmânirrahîm", meal: "O, Rahmân'dır ve Rahîm'dir." },
      { no: 4, audio: '001004', ar: "مَالِكِ يَوْمِ الدِّينِ", tr: "Mâliki yevmiddîn", meal: "Din gününün (hesap gününün) sahibidir." },
      { no: 5, audio: '001005', ar: "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ", tr: "İyyâke na'büdü ve iyyâke neste'în", meal: "(Rabbimiz!) Ancak sana kulluk eder ve yalnız senden yardım dileriz." },
      { no: 6, audio: '001006', ar: "اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ", tr: "İhdinas-sırâtal müstakîm", meal: "Bizi dosdoğru yola ilet." },
      { no: 7, audio: '001007', ar: "صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ", tr: "Sırâtallezîne en'amte aleyhim ğayril-mağdûbi aleyhim ve led-dâllîn", meal: "Kendilerine nimet verdiklerinin yoluna; gazaba uğrayanların ve sapkınların yoluna değil." }
    ]
  },
  {
    id: 'fil',
    title: 'Fil Suresi',
    category: 'Namaz Sureleri',
    tags: ['Korunma'],
    context: "Kâbe'yi yıkmaya gelen fil ordusunun Allah'ın kudretiyle bozguna uğratılışını anlatır; mazlumun koruyucusunun Allah olduğunu hatırlatır.",
    verses: [
      { no: 1, audio: '105001', ar: "أَلَمْ تَرَ كَيْفَ فَعَلَ رَبُّكَ بِأَصْحَابِ الْفِيلِ", tr: "Elem tera keyfe fe'ale rabbüke bi-ashâbil-fîl", meal: "Rabbinin fil sahiplerine neler ettiğini görmedin mi?" },
      { no: 2, audio: '105002', ar: "أَلَمْ يَجْعَلْ كَيْدَهُمْ فِي تَضْلِيلٍ", tr: "Elem yec'al keydehüm fî tadlîl", meal: "Onların tuzaklarını boşa çıkarmadı mı?" },
      { no: 3, audio: '105003', ar: "وَأَرْسَلَ عَلَيْهِمْ طَيْرًا أَبَابِيلَ", tr: "Ve ersele aleyhim tayran ebâbîl", meal: "Üzerlerine sürü sürü kuşlar gönderdi." },
      { no: 4, audio: '105004', ar: "تَرْمِيهِمْ بِحِجَارَةٍ مِنْ سِجِّيلٍ", tr: "Termîhim bi-hicâratin min siccîl", meal: "Onlara pişmiş çamurdan taşlar atıyorlardı." },
      { no: 5, audio: '105005', ar: "فَجَعَلَهُمْ كَعَصْفٍ مَأْكُولٍ", tr: "Fe-ce'alehüm ke-'asfin me'kûl", meal: "Derken onları yenilmiş ekin yaprağı gibi yapıverdi." }
    ]
  },
  {
    id: 'kureys',
    title: 'Kureyş Suresi',
    category: 'Namaz Sureleri',
    tags: ['Şükür', 'Korunma'],
    context: "Güvenlik, rızık ve geçim nimetlerine karşı yalnız Allah'a kulluk ve şükür etmeyi öğütler; yolculuk ve bereket niyetiyle de okunur.",
    verses: [
      { no: 1, audio: '106001', ar: "لِإِيلَافِ قُرَيْشٍ", tr: "Li-îlâfi kurayş", meal: "Kureyş'in güven ve esenliği için," },
      { no: 2, audio: '106002', ar: "إِيلَافِهِمْ رِحْلَةَ الشِّتَاءِ وَالصَّيْفِ", tr: "Îlâfihim rıhleteş-şitâi ves-sayf", meal: "Kış ve yaz yolculuklarındaki güvenliği için," },
      { no: 3, audio: '106003', ar: "فَلْيَعْبُدُوا رَبَّ هَٰذَا الْبَيْتِ", tr: "Felya'büdû rabbe hâzel-beyt", meal: "Bu evin (Kâbe'nin) Rabbine kulluk etsinler." },
      { no: 4, audio: '106004', ar: "الَّذِي أَطْعَمَهُمْ مِنْ جُوعٍ وَآمَنَهُمْ مِنْ خَوْفٍ", tr: "Ellezî et'amehüm min cû'in ve âmenehüm min havf", meal: "O ki onları açlıktan kurtarıp doyurdu ve korkudan emin kıldı." }
    ]
  },
  {
    id: 'maun',
    title: 'Maun Suresi',
    category: 'Namaz Sureleri',
    tags: ['Sabah & Akşam'],
    context: "Yetimi gözetmeyi, yoksula yardımı, samimi ibadeti ve gösterişten uzak durmayı hatırlatan namaz suresidir.",
    verses: [
      { no: 1, audio: '107001', ar: "أَرَأَيْتَ الَّذِي يُكَذِّبُ بِالدِّينِ", tr: "Era'eytellezî yükezzibü bid-dîn", meal: "Hesap ve ceza gününü yalanlayanı gördün mü?" },
      { no: 2, audio: '107002', ar: "فَذَٰلِكَ الَّذِي يَدُعُّ الْيَتِيمَ", tr: "Fe-zâlikellezî yedu'ul-yetîm", meal: "İşte o, yetimi itip kakan," },
      { no: 3, audio: '107003', ar: "وَلَا يَحُضُّ عَلَىٰ طَعَامِ الْمِسْكِينِ", tr: "Ve lâ yehuddu alâ ta'âmil-miskîn", meal: "Yoksulu doyurmaya önayak olmayan kimsedir." },
      { no: 4, audio: '107004', ar: "فَوَيْلٌ لِلْمُصَلِّينَ", tr: "Fe-veylül lil-musallîn", meal: "Yazıklar olsun o namaz kılanlara ki," },
      { no: 5, audio: '107005', ar: "الَّذِينَ هُمْ عَنْ صَلَاتِهِمْ سَاهُونَ", tr: "Ellezîne hüm an salâtihim sâhûn", meal: "Onlar namazlarından gafildirler." },
      { no: 6, audio: '107006', ar: "الَّذِينَ هُمْ يُرَاءُونَ", tr: "Ellezîne hüm yürâûn", meal: "Onlar gösteriş yaparlar." },
      { no: 7, audio: '107007', ar: "وَيَمْنَعُونَ الْمَاعُونَ", tr: "Ve yemne'ûnel-mâ'ûn", meal: "En küçük bir yardıma bile engel olurlar." }
    ]
  },
  {
    id: 'kevser',
    title: 'Kevser Suresi',
    category: 'Namaz Sureleri',
    tags: ['Şükür'],
    context: "Kur'an'ın en kısa suresidir. Bol nimet ve şükür bilincini hatırlatır; 1 dakikalık hızlı okuma için idealdir.",
    verses: [
      { no: 1, audio: '108001', ar: "إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ", tr: "İnnâ a'taynâkel-kevser", meal: "Şüphesiz biz sana Kevser'i verdik." },
      { no: 2, audio: '108002', ar: "فَصَلِّ لِرَبِّكَ وَانْحَرْ", tr: "Fe-salli li-rabbike venhar", meal: "O hâlde Rabbin için namaz kıl ve kurban kes." },
      { no: 3, audio: '108003', ar: "إِنَّ شَانِئَكَ هُوَ الْأَبْتَرُ", tr: "İnne şâni'eke hüvel-ebter", meal: "Doğrusu sana buğzeden, soyu kesik olanın ta kendisidir." }
    ]
  },
  {
    id: 'kafirun',
    title: 'Kafirun Suresi',
    category: 'Namaz Sureleri',
    tags: ['Uyku Öncesi', 'Sabah & Akşam'],
    context: "Tevhid inancında kararlılığı ve şirkten uzak durmayı ifade eder. Yatmadan önce ve sabah namazının sünnetinde okunması tavsiye edilir.",
    verses: [
      { no: 1, audio: '109001', ar: "قُلْ يَا أَيُّهَا الْكَافِرُونَ", tr: "Kul yâ eyyühel-kâfirûn", meal: "De ki: Ey inkârcılar!" },
      { no: 2, audio: '109002', ar: "لَا أَعْبُدُ مَا تَعْبُدُونَ", tr: "Lâ a'büdü mâ ta'büdûn", meal: "Ben sizin taptıklarınıza tapmam." },
      { no: 3, audio: '109003', ar: "وَلَا أَنْتُمْ عَابِدُونَ مَا أَعْبُدُ", tr: "Ve lâ entüm âbidûne mâ a'büd", meal: "Siz de benim ibadet ettiğime ibadet edecek değilsiniz." },
      { no: 4, audio: '109004', ar: "وَلَا أَنَا عَابِدٌ مَا عَبَدْتُمْ", tr: "Ve lâ ene âbidün mâ abedtüm", meal: "Ben sizin taptıklarınıza tapacak değilim." },
      { no: 5, audio: '109005', ar: "وَلَا أَنْتُمْ عَابِدُونَ مَا أَعْبُدُ", tr: "Ve lâ entüm âbidûne mâ a'büd", meal: "Siz de benim ibadet ettiğime ibadet edecek değilsiniz." },
      { no: 6, audio: '109006', ar: "لَكُمْ دِينُكُمْ وَلِيَ دِينِ", tr: "Leküm dînüküm veliye dîn", meal: "Sizin dininiz size, benim dinim de banadır." }
    ]
  },
  {
    id: 'nasr',
    title: 'Nasr Suresi',
    category: 'Namaz Sureleri',
    tags: ['Şükür', 'Bağışlanma'],
    context: "Allah'ın yardımı ve başarı geldiğinde hamd etmeyi ve bağışlanma dilemeyi öğreten kısa namaz suresidir.",
    verses: [
      { no: 1, audio: '110001', ar: "إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ", tr: "İzâ câe nasrullâhi vel-feth", meal: "Allah'ın yardımı ve fetih geldiği zaman," },
      { no: 2, audio: '110002', ar: "وَرَأَيْتَ النَّاسَ يَدْخُلُونَ فِي دِينِ اللَّهِ أَفْوَاجًا", tr: "Ve ra'eyten-nâse yedhulûne fî dînillâhi efvâcâ", meal: "İnsanların bölük bölük Allah'ın dinine girdiğini gördüğünde," },
      { no: 3, audio: '110003', ar: "فَسَبِّحْ بِحَمْدِ رَبِّكَ وَاسْتَغْفِرْهُ ۚ إِنَّهُ كَانَ تَوَّابًا", tr: "Fe-sebbih bi-hamdi rabbike vestağfirh, innehû kâne tevvâbâ", meal: "Rabbini hamd ile tesbih et ve O'ndan bağışlanma dile. Şüphesiz O, tövbeleri çokça kabul edendir." }
    ]
  },
  {
    id: 'tebbet',
    title: 'Tebbet Suresi',
    category: 'Namaz Sureleri',
    tags: ['Korunma'],
    context: "Hak ve adalet karşısında kibirlenip düşmanlık edenlerin servet ve güçlerinin fayda vermeyeceğini anlatır.",
    verses: [
      { no: 1, audio: '111001', ar: "تَبَّتْ يَدَا أَبِي لَهَبٍ وَتَبَّ", tr: "Tebbet yedâ ebî lehebin ve tebb", meal: "Ebû Leheb'in elleri kurusun; zaten kurudu." },
      { no: 2, audio: '111002', ar: "مَا أَغْنَىٰ عَنْهُ مَالُهُ وَمَا كَسَبَ", tr: "Mâ ağnâ anhü mâlühû ve mâ keseb", meal: "Ne malı ne de kazandıkları ona fayda verdi." },
      { no: 3, audio: '111003', ar: "سَيَصْلَىٰ نَارًا ذَاتَ لَهَبٍ", tr: "Seyaslâ nâran zâte leheb", meal: "Alevli bir ateşe girecektir." },
      { no: 4, audio: '111004', ar: "وَامْرَأَتُهُ حَمَّالَةَ الْحَطَبِ", tr: "Vemra'etühû hammâletel-hatab", meal: "Odun taşıyıcı olarak karısı da," },
      { no: 5, audio: '111005', ar: "فِي جِيدِهَا حَبْلٌ مِنْ مَسَدٍ", tr: "Fî cîdihâ hablün min mesed", meal: "Boynunda hurma lifinden bükülmüş bir ip olduğu hâlde." }
    ]
  },
  {
    id: 'ihlas',
    title: 'İhlas Suresi',
    category: 'Kısa Sureler',
    tags: ['Korunma', 'Uyku Öncesi', 'Sabah & Akşam'],
    context: "Allah'ın birliğini ve eşsizliğini en öz biçimde anlatır. Sabah-akşam ve yatmadan önce 3 kez okunması tavsiye edilir.",
    verses: [
      { no: 1, audio: '112001', ar: "قُلْ هُوَ اللَّهُ أَحَدٌ", tr: "Kul hüvellâhü ehad", meal: "De ki: O, Allah'tır, bir tektir." },
      { no: 2, audio: '112002', ar: "اللَّهُ الصَّمَدُ", tr: "Allâhüs-samed", meal: "Allah Samed'dir (her şey O'na muhtaçtır, O hiçbir şeye muhtaç değildir)." },
      { no: 3, audio: '112003', ar: "لَمْ يَلِدْ وَلَمْ يُولَدْ", tr: "Lem yelid ve lem yûled", meal: "O doğurmamış ve doğmamıştır." },
      { no: 4, audio: '112004', ar: "وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ", tr: "Ve lem yekün lehû küfüven ehad", meal: "O'nun hiçbir dengi yoktur." }
    ]
  },
  {
    id: 'felak',
    title: 'Felak Suresi',
    category: 'Kısa Sureler',
    tags: ['Korunma', 'Uyku Öncesi', 'Sabah & Akşam'],
    context: "Korunma surelerinden (Muavvizeteyn) ilkidir. Görünür ve görünmez kötülüklere karşı Allah'a sığınmak için özellikle akşam ve gece okunur.",
    verses: [
      { no: 1, audio: '113001', ar: "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ", tr: "Kul e'ûzü bi-rabbil-felak", meal: "De ki: Sabahın Rabbine sığınırım." },
      { no: 2, audio: '113002', ar: "مِنْ شَرِّ مَا خَلَقَ", tr: "Min şerri mâ halak", meal: "Yarattığı şeylerin şerrinden," },
      { no: 3, audio: '113003', ar: "وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ", tr: "Ve min şerri ğâsikın izâ vekab", meal: "Karanlığı çöktüğü zaman gecenin şerrinden," },
      { no: 4, audio: '113004', ar: "وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ", tr: "Ve min şerrin-neffâsâti fil-'ukad", meal: "Düğümlere üfleyenlerin şerrinden," },
      { no: 5, audio: '113005', ar: "وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ", tr: "Ve min şerri hâsidin izâ hased", meal: "Ve haset ettiği zaman hasetçinin şerrinden." }
    ]
  },
  {
    id: 'nas',
    title: 'Nas Suresi',
    category: 'Kısa Sureler',
    tags: ['Korunma', 'Sıkıntı & Kaygı', 'Uyku Öncesi', 'Sabah & Akşam'],
    context: "Kur'an'ın son suresi ve korunma surelerinin ikincisidir. Kalbe gelen vesvese ve kaygılardan Allah'a sığınmak için okunur.",
    verses: [
      { no: 1, audio: '114001', ar: "قُلْ أَعُوذُ بِرَبِّ النَّاسِ", tr: "Kul e'ûzü bi-rabbin-nâs", meal: "De ki: İnsanların Rabbine sığınırım." },
      { no: 2, audio: '114002', ar: "مَلِكِ النَّاسِ", tr: "Melikin-nâs", meal: "İnsanların hükümdarına," },
      { no: 3, audio: '114003', ar: "إِلَٰهِ النَّاسِ", tr: "İlâhin-nâs", meal: "İnsanların ilâhına." },
      { no: 4, audio: '114004', ar: "مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ", tr: "Min şerril-vesvâsil-hannâs", meal: "Sinsi vesvesecinin şerrinden," },
      { no: 5, audio: '114005', ar: "الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ", tr: "Ellezî yüvesvisü fî sudûrin-nâs", meal: "O ki, insanların göğüslerine vesvese verir." },
      { no: 6, audio: '114006', ar: "مِنَ الْجِنَّةِ وَالنَّاسِ", tr: "Minel-cinneti ven-nâs", meal: "Gerek cinlerden, gerek insanlardan." }
    ]
  },
  {
    id: 'asr',
    title: 'Asr Suresi',
    category: 'Kısa Sureler',
    tags: ['Sıkıntı & Kaygı', 'Sabah & Akşam'],
    context: "Zamanın kıymetini, imanı, güzel işleri ve sabrı tavsiye eden özlü suredir. Günün koşturmacasında yönünü hatırlamak için okunur.",
    verses: [
      { no: 1, audio: '103001', ar: "وَالْعَصْرِ", tr: "Vel-'asr", meal: "Asra (zamana) yemin olsun ki," },
      { no: 2, audio: '103002', ar: "إِنَّ الْإِنْسَانَ لَفِي خُسْرٍ", tr: "İnnel-insâne lefî husr", meal: "İnsan gerçekten ziyan içindedir." },
      { no: 3, audio: '103003', ar: "إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ", tr: "İllellezîne âmenû ve amilus-sâlihâti ve tevâsav bil-hakkı ve tevâsav bis-sabr", meal: "Ancak iman edip salih amel işleyenler, birbirlerine hakkı ve sabrı tavsiye edenler müstesna." }
    ]
  },
  {
    id: 'insirah',
    title: 'İnşirah Suresi',
    category: 'Kısa Sureler',
    tags: ['Sıkıntı & Kaygı', 'Şükür'],
    context: "Sıkıntı, daralma ve zorluk anlarında gönlü ferahlatmak ve her zorlukla birlikte bir kolaylık olduğunu hatırlamak için okunur.",
    verses: [
      { no: 1, audio: '094001', ar: "أَلَمْ نَشْرَحْ لَكَ صَدْرَكَ", tr: "Elem neşrah leke sadrak", meal: "Biz senin göğsünü açıp genişletmedik mi?" },
      { no: 2, audio: '094002', ar: "وَوَضَعْنَا عَنْكَ وِزْرَكَ", tr: "Ve vada'nâ 'anke vizrak", meal: "Yükünü senden alıp atmadık mı?" },
      { no: 3, audio: '094003', ar: "الَّذِي أَنْقَضَ ظَهْرَكَ", tr: "Ellezî enkada zahrak", meal: "O senin belini büken yükü." },
      { no: 4, audio: '094004', ar: "وَرَفَعْنَا لَكَ ذِكْرَكَ", tr: "Ve rafa'nâ leke zikrak", meal: "Senin şanını ve ününü yüceltmedik mi?" },
      { no: 5, audio: '094005', ar: "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا", tr: "Fe-inne me'al-'usri yüsrâ", meal: "Şüphesiz güçlükle beraber bir kolaylık vardır." },
      { no: 6, audio: '094006', ar: "إِنَّ مَعَ الْعُسْرِ يُسْرًا", tr: "İnne me'al-'usri yüsrâ", meal: "Gerçekten, güçlükle beraber bir kolaylık vardır." },
      { no: 7, audio: '094007', ar: "فَإِذَا فَرَغْتَ فَانْصَبْ", tr: "Fe-izâ ferağte fensab", meal: "Öyleyse, bir işi bitirince diğerine koyul." },
      { no: 8, audio: '094008', ar: "وَإِلَىٰ رَبِّكَ فَارْغَبْ", tr: "Ve ilâ rabbike ferğab", meal: "Ancak Rabbine yönel ve yalvar." }
    ]
  },
  {
    id: 'ayetel-kursi',
    title: 'Ayetel Kürsi',
    category: 'Dualar',
    tags: ['Korunma', 'Uyku Öncesi', 'Sabah & Akşam'],
    context: "Bakara Suresi'nin 255. ayetidir. Farz namazların ardından, sabah-akşam, evden çıkarken ve yatmadan önce korunma ve huzur niyetiyle okunur.",
    verses: [
      {
        no: 1,
        audio: '002255',
        ar: "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَؤُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ",
        tr: "Allâhü lâ ilâhe illâ hüvel hayyül kayyûm. Lâ te'huzühû sinetün ve lâ nevm. Lehû mâ fis-semâvâti ve mâ fil-ard. Men zellezî yeşfe'u indehû illâ bi-iznih. Ya'lemü mâ beyne eydîhim ve mâ halfehüm. Ve lâ yühîtûne bi-şey'in min ilmihî illâ bi-mâ şâe. Vesi'a kürsiyyühüs-semâvâti vel-ard. Ve lâ yeûdühû hıfzuhümâ ve hüvel aliyyül azîm.",
        meal: "Allah, kendisinden başka hiçbir ilâh olmayandır. Diridir, kayyumdur. O'nu ne bir uyuklama tutabilir, ne de bir uyku. Göklerdeki her şey, yerdeki her şey O'nundur. İzni olmaksızın O'nun katında şefaatte bulunacak kimdir? O, kulların önlerindekileri ve arkalarındakileri bilir. Onlar O'nun ilminden, kendisinin dilediği kadarından başka bir şey kavrayamazlar. O'nun kürsüsü bütün gökleri ve yeri kaplayıp kuşatmıştır. O, gökleri ve yeri koruyup gözetmekten yorulmaz. O, yücedir, büyüktür."
      }
    ]
  },
  {
    id: 'amenerrasulu',
    title: 'Amenerrasulü',
    category: 'Dualar',
    tags: ['Uyku Öncesi', 'Korunma', 'Bağışlanma'],
    context: "Bakara Suresi'nin son iki ayetidir (285–286). Yatsı namazından sonra ve yatmadan önce okunması tavsiye edilen güçlü bir iman ve bağışlanma duasıdır.",
    verses: [
      {
        no: 1,
        audio: '002285',
        ar: "آمَنَ الرَّسُولُ بِمَا أُنْزِلَ إِلَيْهِ مِنْ رَبِّهِ وَالْمُؤْمِنُونَ ۚ كُلٌّ آمَنَ بِاللَّهِ وَمَلَائِكَتِهِ وَكُتُبِهِ وَرُسُلِهِ لَا نُفَرِّقُ بَيْنَ أَحَدٍ مِنْ رُسُلِهِ ۚ وَقَالُوا سَمِعْنَا وَأَطَعْنَا ۖ غُفْرَانَكَ رَبَّنَا وَإِلَيْكَ الْمَصِيرُ",
        tr: "Âmener-rasûlü bi-mâ ünzile ileyhi min rabbihî vel-mü'minûn. Küllün âmene billâhi ve melâiketihî ve kütübihî ve rusülih. Lâ nüferriku beyne ehadin min rusülih. Ve kâlû semi'nâ ve eta'nâ ğufrâneke rabbenâ ve ileykel-masîr.",
        meal: "Peygamber, Rabbinden kendisine indirilene iman etti, müminler de. Her biri Allah'a, meleklerine, kitaplarına ve peygamberlerine iman ettiler ve şöyle dediler: 'Onun peygamberlerinden hiçbirini diğerinden ayırt etmeyiz.' Şöyle de dediler: 'İşittik ve itaat ettik. Ey Rabbimiz! Senden bağışlanma dileriz. Sonunda dönüş yalnız sanadır.'"
      },
      {
        no: 2,
        audio: '002286',
        ar: "لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا ۚ لَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا اكْتَسَبَتْ ۗ رَبَّنَا لَا تُؤَاخِذْنَا إِنْ نَسِينَا أَوْ أَخْطَأْنَا ۚ رَبَّنَا وَلَا تَحْمِلْ عَلَيْنَا إِصْرًا كَمَا حَمَلْتَهُ عَلَى الَّذِينَ مِنْ قَبْلِنَا ۚ رَبَّنَا وَلَا تُحَمِّلْنَا مَا لَا طَاقَةَ لَنَا بِهِ ۖ وَاعْفُ عَنَّا وَاغْفِرْ لَنَا وَارْحَمْنَا ۚ أَنْتَ مَوْلَانَا فَانْصُرْنَا عَلَى الْقَوْمِ الْكَافِرِينَ",
        tr: "Lâ yükellifullâhü nefsen illâ vüs'ahâ. Lehâ mâ kesebet ve aleyhâ mektesebet. Rabbenâ lâ tüâhiznâ in nesînâ ev ahta'nâ. Rabbenâ ve lâ tahmil aleynâ ısran kemâ hameltehû alellezîne min kablinâ. Rabbenâ ve lâ tühammilnâ mâ lâ tâkate lenâ bih. Va'fü annâ vağfir lenâ verhamnâ. Ente mevlânâ fensurnâ alel-kavmil-kâfirîn.",
        meal: "Allah, bir kimseyi ancak gücünün yettiği şeyle yükümlü kılar. Onun kazandığı iyilik kendi yararına, kötülük de kendi zararınadır. 'Rabbimiz! Unutur ya da yanılırsak bizi sorumlu tutma! Rabbimiz! Bize, bizden öncekilere yüklediğin gibi ağır yük yükleme. Rabbimiz! Bize gücümüzün yetmediği şeyleri yükleme! Bizi affet, bizi bağışla, bize acı! Sen bizim Mevlâmızsın. Kâfirler topluluğuna karşı bize yardım et.'"
      }
    ]
  },
  {
    id: 'rabbena',
    title: 'Rabbena Duaları',
    category: 'Namaz Duaları',
    tags: ['Bağışlanma', 'Şükür'],
    context: "Namazların son oturuşunda ve günlük dualarda okunan; dünya-ahiret iyiliği ve bağışlanma dileyen kapsamlı Kur'an dualarıdır.",
    verses: [
      { no: 1, audio: null, ar: "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ", tr: "Rabbenâ âtinâ fid-dünyâ haseneten ve fil-âhireti haseneten ve kınâ azâben-nâr", meal: "Rabbimiz! Bize dünyada da iyilik ver, ahirette de iyilik ver ve bizi ateş azabından koru." },
      { no: 2, audio: '014041', ar: "رَبَّنَا اغْفِرْ لِي وَلِوَالِدَيَّ وَلِلْمُؤْمِنِينَ يَوْمَ يَقُومُ الْحِسَابُ", tr: "Rabbenağfir lî ve li-vâlideyye ve lil-mü'minîne yevme yekûmül-hisâb", meal: "Rabbimiz! Hesap görülecek günde beni, ana-babamı ve bütün müminleri bağışla." }
    ]
  },
  {
    id: 'sikinti-duasi',
    title: 'Sıkıntı & Ferahlık Duaları',
    category: 'Dualar',
    tags: ['Sıkıntı & Kaygı', 'Bağışlanma'],
    context: "Zorluk, bunalım, sınav veya belirsizlik anlarında gönül genişliği ve kolaylık dilemek için okunan peygamber dualarıdır (Hz. Yunus & Hz. Musa).",
    verses: [
      { no: 1, audio: null, ar: "لَا إِلَٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ", tr: "Lâ ilâhe illâ ente sübhâneke innî küntü minez-zâlimîn", meal: "Senden başka hiçbir ilâh yoktur. Seni eksikliklerden tenzih ederim. Gerçekten ben nefsine zulmedenlerden oldum." },
      { no: 2, audio: null, ar: "رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي", tr: "Rabbişrah lî sadrî ve yessir lî emrî", meal: "Rabbim! Göğsüme genişlik ver ve işimi bana kolaylaştır." }
    ]
  },
  {
    id: 'sabah-aksam',
    title: 'Sabah & Akşam Korunma',
    category: 'Dualar',
    tags: ['Sabah & Akşam', 'Korunma', 'Sıkıntı & Kaygı'],
    context: "Güne huzurla başlamak ve akşam emniyette olmak için sabah ve akşam 3'er veya 7'şer kez okunması tavsiye edilen hadis ve Kur'an dualarıdır.",
    verses: [
      { no: 1, audio: null, ar: "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ", tr: "Bismillâhillezî lâ yedurru me'asmihî şey'ün fil-ardı ve lâ fis-semâi ve hüves-semî'ul-alîm", meal: "Adıyla birlikte yerde ve gökte hiçbir şeyin zarar veremeyeceği Allah'ın adıyla. O her şeyi işiten ve bilendir." },
      { no: 2, audio: null, ar: "حَسْبِيَ اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ ۖ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ", tr: "Hasbiyallâhü lâ ilâhe illâ hû, aleyhi tevekkeltü ve hüve rabbül-arşil-azîm", meal: "Allah bana yeter. O'ndan başka ilâh yoktur. Ben yalnız O'na tevekkül ettim. O, yüce Arş'ın Rabbidir." }
    ]
  },
  {
    id: 'uyku-sukur',
    title: 'Uyku Öncesi & Şükür',
    category: 'Dualar',
    tags: ['Uyku Öncesi', 'Şükür'],
    context: "Yatağa uzandığında günün yorgunluğunu bırakıp şükür ve teslimiyetle uykuya geçmek için okunan kısa dualardır.",
    verses: [
      { no: 1, audio: null, ar: "بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا", tr: "Bismikellâhümme emûtü ve ahyâ", meal: "Allah'ım! Senin adınla ölür (uyur) ve senin adınla dirilirim (uyanırım)." },
      { no: 2, audio: null, ar: "الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنَا وَسَقَانَا وَكَفَانَا وَآوَانَا", tr: "Elhamdü lillâhillezî et'amenâ ve sekânâ ve kefânâ ve âvânâ", meal: "Bizi yediren, içiren, ihtiyaçlarımızı karşılayan ve bizi barındıran Allah'a hamd olsun." }
    ]
  },
  {
    id: 'salavat',
    title: 'Salavat-ı Şerife',
    category: 'Dualar',
    tags: ['Şükür', 'Sıkıntı & Kaygı', 'Sabah & Akşam'],
    context: "Peygamber Efendimiz'e (s.a.v.) salat ve selam göndermek; özellikle cuma günleri, dua başlangıçlarında ve kalp ferahlığı için okunur.",
    verses: [
      { no: 1, audio: null, ar: "اللَّهُمَّ صَلِّ عَلَىٰ سَيِّدِنَا مُحَمَّدٍ وَعَلَىٰ آلِ سَيِّدِنَا مُحَمَّدٍ", tr: "Allâhümme salli alâ seyyidinâ Muhammedin ve alâ âli seyyidinâ Muhammed", meal: "Allah'ım! Efendimiz Muhammed'e ve O'nun ailesine salat ve selam eyle." },
      { no: 2, audio: null, ar: "صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ", tr: "Sallallâhü aleyhi ve sellem", meal: "Allah'ın salat ve selamı O'nun üzerine olsun." }
    ]
  }
,
  {
    id: 'subhaneke',
    title: 'Sübhaneke Duası',
    category: 'Namaz Duaları',
    tags: ['Şükür', 'Sabah & Akşam'],
    context: "Her namazın ilk rekatında iftitah tekbirinden sonra ve ikindi/yatsının sünnetinin 3. rekatında okunan övgü ve tesbih duasıdır. ('Ve celle senâük' kısmı yalnız cenaze namazında okunur.)",
    verses: [
      {
        no: 1,
        audio: null,
        ar: "سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ وَتَبَارَكَ اسْمُكَ وَتَعَالَىٰ جَدُّكَ (وَجَلَّ ثَنَاؤُكَ) وَلَا إِلَٰهَ غَيْرُكَ",
        tr: "Sübhânekellâhümme ve bi-hamdik, ve tebârakesmük, ve teâlâ ceddük, (ve celle senâük) ve lâ ilâhe ğayruk.",
        meal: "Allah'ım! Seni eksik sıfatlardan tenzih eder ve sana hamd ederim. Senin adın mübarektir, şanın yücedir. Senden başka hiçbir ilâh yoktur."
      }
    ]
  },
  {
    id: 'ettehiyyatu',
    title: 'Ettehiyyatü (Tahiyyat)',
    category: 'Namaz Duaları',
    tags: ['Şükür', 'Sabah & Akşam'],
    context: "Namazların ilk ve son oturuşlarında (ka'de) okunan; hamd, selam ve şehadet içeren temel namaz duasıdır.",
    verses: [
      {
        no: 1,
        audio: null,
        ar: "التَّحِيَّاتُ لِلَّهِ وَالصَّلَوَاتُ وَالطَّيِّبَاتُ، السَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ، السَّلَامُ عَلَيْنَا وَعَلَىٰ عِبَادِ اللَّهِ الصَّالِحِينَ، أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا اللَّهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ",
        tr: "Ettehiyyâtü lillâhi ves-salavâtü vet-tayyibât. Es-selâmü aleyke eyyühen-nebiyyü ve rahmetullâhi ve berekâtüh. Es-selâmü aleynâ ve alâ ibâdillâhis-sâlihîn. Eşhedü en lâ ilâhe illallâh ve eşhedü enne Muhammeden abdühû ve rasûlüh.",
        meal: "Her türlü dil, beden ve mal ile yapılan ibadetler Allah'a mahsustur. Ey Peygamber! Allah'ın selamı, rahmeti ve bereketi senin üzerine olsun. Selam bize ve Allah'ın salih kullarının üzerine olsun. Şahitlik ederim ki Allah'tan başka ilâh yoktur ve yine şahitlik ederim ki Muhammed O'nun kulu ve elçisidir."
      }
    ]
  },
  {
    id: 'salli-barik',
    title: 'Allahümme Salli & Barik',
    category: 'Namaz Duaları',
    tags: ['Şükür', 'Sabah & Akşam'],
    context: "Namazların son oturuşunda Ettehiyyatü'den sonra okunan salavat ve bereket dualarıdır.",
    verses: [
      {
        no: 1,
        audio: null,
        ar: "اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَعَلَىٰ آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَىٰ إِبْرَاهِيمَ وَعَلَىٰ آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ",
        tr: "Allâhümme salli alâ Muhammedin ve alâ âli Muhammed, kemâ salleyte alâ İbrâhîme ve alâ âli İbrâhîm, inneke hamîdün mecîd.",
        meal: "Allah'ım! İbrahim'e ve İbrahim'in ailesine rahmet ettiğin gibi Muhammed'e ve Muhammed'in ailesine de rahmet eyle. Şüphesiz sen övülmeye layık ve şanı yüce olansın."
      },
      {
        no: 2,
        audio: null,
        ar: "اللَّهُمَّ بَارِكْ عَلَىٰ مُحَمَّدٍ وَعَلَىٰ آلِ مُحَمَّدٍ كَمَا بَارَكْتَ عَلَىٰ إِبْرَاهِيمَ وَعَلَىٰ آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ",
        tr: "Allâhümme bârik alâ Muhammedin ve alâ âli Muhammed, kemâ bârekte alâ İbrâhîme ve alâ âli İbrâhîm, inneke hamîdün mecîd.",
        meal: "Allah'ım! İbrahim'e ve İbrahim'in ailesine bereket verdiğin gibi Muhammed'e ve Muhammed'in ailesine de bereket ver. Şüphesiz sen övülmeye layık ve şanı yüce olansın."
      }
    ]
  },
  {
    id: 'kunut',
    title: 'Kunut Duaları (1 & 2)',
    category: 'Namaz Duaları',
    tags: ['Bağışlanma', 'Korunma', 'Uyku Öncesi'],
    context: "Vitir namazının 3. rekatında tekbir aldıktan sonra okunan yardım, bağışlanma ve teslimiyet dualarıdır.",
    verses: [
      {
        no: 1,
        audio: null,
        ar: "اللَّهُمَّ إِنَّا نَسْتَعِينُكَ وَنَسْتَغْفِرُكَ وَنَسْتَهْدِيكَ وَنُؤْمِنُ بِكَ وَنَتُوبُ إِلَيْكَ وَنَتَوَكَّلُ عَلَيْكَ وَنُثْنِي عَلَيْكَ الْخَيْرَ كُلَّهُ نَشْكُرُكَ وَلَا نَكْفُرُكَ وَنَخْلَعُ وَنَتْرُكُ مَنْ يَفْجُرُكَ",
        tr: "Allâhümme innâ nesteînüke ve nestağfirüke ve nestehdîk. Ve nü'minü bike ve netûbü ileyk. Ve netevekkelü aleyke ve nüsnî aleykel-hayra küllehû neşkürüke ve lâ nekfürük. Ve nahleu ve netrükü men yefcürük.",
        meal: "Allah'ım! Senden yardım isteriz, günahlarımızı bağışlamanı ve bizi doğru yola iletmeni dileriz. Sana inanır, sana tövbe eder ve sana güveniriz. Bütün hayırlarla seni över, sana şükreder ve nimetlerini inkâr etmeyiz. Sana karşı gelenleri terk ederiz."
      },
      {
        no: 2,
        audio: null,
        ar: "اللَّهُمَّ إِيَّاكَ نَعْبُدُ وَلَكَ نُصَلِّي وَنَسْجُدُ وَإِلَيْكَ نَسْعَىٰ وَنَحْفِدُ نَرْجُو رَحْمَتَكَ وَنَخْشَىٰ عَذَابَكَ إِنَّ عَذَابَكَ بِالْكُفَّارِ مُلْحِقٌ",
        tr: "Allâhümme iyyâke na'büdü ve leke nüsallî ve nescüdü ve ileyke nes'â ve nahfid. Nercû rahmeteke ve nahşâ azâbeke inne azâbeke bil-küffâri mülhik.",
        meal: "Allah'ım! Yalnız sana kulluk eder, yalnız senin için namaz kılar ve secde ederiz. Yalnız sana koşar ve sana yaklaşmaya çalışırız. Rahmetini umar, azabından korkarız. Şüphesiz senin azabın inkârcılara ulaşacaktır."
      }
    ]
  },
  {
    id: 'ezan-duasi',
    title: 'Ezan Duası',
    category: 'Namaz Duaları',
    tags: ['Şükür', 'Sabah & Akşam'],
    context: "Ezan okunup bittikten sonra Peygamber Efendimiz'in (s.a.v.) şefaatine nail olmak niyetiyle okunan sünnet duadır.",
    verses: [
      {
        no: 1,
        audio: null,
        ar: "اللَّهُمَّ رَبَّ هَٰذِهِ الدَّعْوَةِ التَّامَّةِ وَالصَّلَاةِ الْقَائِمَةِ آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ",
        tr: "Allâhümme rabbe hâzihid-da'vetit-tâmmeti ves-salâtil-kâimeh, âti Muhammedenil-vesîlete vel-fadîleh, veb'ashü makâmen mahmûdenillezî va'adteh.",
        meal: "Ey bu eksiksiz davetin ve kılınacak namazın Rabbi olan Allah'ım! Muhammed'e vesileyi ve fazileti ver; O'nu kendisine vaat ettiğin Makam-ı Mahmud'a ulaştır."
      }
    ]
  }
];

const DEFAULT_ZIKIRS = [
  { id: 'subhanallah', name: 'Sübhanallah', target: 33 },
  { id: 'elhamdulillah', name: 'Elhamdülillah', target: 33 },
  { id: 'allahuekber', name: 'Allahu Ekber', target: 33 },
  { id: 'salavat', name: 'Salavat-ı Şerife', target: 100 },
  { id: 'ihlas3', name: 'İhlas Suresi', target: 3 }
];

const STORAGE_KEY = 'huzur_app_v1_state';

  const DEFAULT_CUSTOM_REMINDERS = [
    {
      id: 'rem_sabah',
      title: 'Sabah Korunma & Zikir',
      time: '07:30',
      enabled: false,
      target: 'read:sabah-aksam'
    },
    {
      id: 'rem_aksam',
      title: 'Akşam Duaları',
      time: '19:30',
      enabled: false,
      target: 'read:sabah-aksam'
    },
    {
      id: 'rem_uyku',
      title: 'Uyku Öncesi Okuma (Amenerrasulü)',
      time: '22:30',
      enabled: false,
      target: 'read:amenerrasulu'
    }
  ];

  H.data.RECITERS = RECITERS;
  H.data.MOOD_FILTERS = MOOD_FILTERS;
  H.data.HOME_MOODS = HOME_MOODS;
  H.data.TESBIHAT_CHAIN_ID = TESBIHAT_CHAIN_ID;
  H.data.TESBIHAT_STEPS = TESBIHAT_STEPS;
  H.data.DEFAULT_DAILY_TASKS = DEFAULT_DAILY_TASKS;
  H.data.CONTENTS_DB = CONTENTS_DB;
  H.data.DEFAULT_ZIKIRS = DEFAULT_ZIKIRS;
  H.data.STORAGE_KEY = STORAGE_KEY;
  H.data.DEFAULT_CUSTOM_REMINDERS = DEFAULT_CUSTOM_REMINDERS;
})(window.Huzur);
