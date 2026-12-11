/* ==========================================================================
   30 CÜZ (JUZ) & 604-PAGE STANDARD MUSHAF CATALOG
   ========================================================================== */
(function (H) {
  'use strict';

  const TOTAL_MUSHAF_PAGES = 604;

  const JUZ_CATALOG = [
  {
    "juz": 1,
    "name": "Elif Lâm Mîm",
    "startPage": 1,
    "endPage": 21,
    "pageCount": 21,
    "startSurahId": "fatiha",
    "startSurahName": "Fatiha",
    "startVerse": 1,
    "endSurahId": "bakara",
    "endSurahName": "Bakara",
    "endVerse": 141,
    "surahIds": [
      "fatiha",
      "bakara"
    ]
  },
  {
    "juz": 2,
    "name": "Seyekûlü",
    "startPage": 22,
    "endPage": 41,
    "pageCount": 20,
    "startSurahId": "bakara",
    "startSurahName": "Bakara",
    "startVerse": 142,
    "endSurahId": "bakara",
    "endSurahName": "Bakara",
    "endVerse": 252,
    "surahIds": [
      "bakara"
    ]
  },
  {
    "juz": 3,
    "name": "Tilker-Rusül",
    "startPage": 42,
    "endPage": 61,
    "pageCount": 20,
    "startSurahId": "bakara",
    "startSurahName": "Bakara",
    "startVerse": 253,
    "endSurahId": "ali-imran",
    "endSurahName": "Âl-i İmrân",
    "endVerse": 92,
    "surahIds": [
      "bakara",
      "ali-imran"
    ]
  },
  {
    "juz": 4,
    "name": "Len Tenâlû",
    "startPage": 62,
    "endPage": 81,
    "pageCount": 20,
    "startSurahId": "ali-imran",
    "startSurahName": "Âl-i İmrân",
    "startVerse": 93,
    "endSurahId": "nisa",
    "endSurahName": "Nisâ",
    "endVerse": 23,
    "surahIds": [
      "ali-imran",
      "nisa"
    ]
  },
  {
    "juz": 5,
    "name": "Vel-Muhsanât",
    "startPage": 82,
    "endPage": 101,
    "pageCount": 20,
    "startSurahId": "nisa",
    "startSurahName": "Nisâ",
    "startVerse": 24,
    "endSurahId": "nisa",
    "endSurahName": "Nisâ",
    "endVerse": 147,
    "surahIds": [
      "nisa"
    ]
  },
  {
    "juz": 6,
    "name": "Lâ Yuhibbullâh",
    "startPage": 102,
    "endPage": 121,
    "pageCount": 20,
    "startSurahId": "nisa",
    "startSurahName": "Nisâ",
    "startVerse": 148,
    "endSurahId": "maide",
    "endSurahName": "Mâide",
    "endVerse": 81,
    "surahIds": [
      "nisa",
      "maide"
    ]
  },
  {
    "juz": 7,
    "name": "Ve İzâ Semiû",
    "startPage": 122,
    "endPage": 141,
    "pageCount": 20,
    "startSurahId": "maide",
    "startSurahName": "Mâide",
    "startVerse": 82,
    "endSurahId": "enam",
    "endSurahName": "En’âm",
    "endVerse": 110,
    "surahIds": [
      "maide",
      "enam"
    ]
  },
  {
    "juz": 8,
    "name": "Ve Lev Ennenâ",
    "startPage": 142,
    "endPage": 161,
    "pageCount": 20,
    "startSurahId": "enam",
    "startSurahName": "En’âm",
    "startVerse": 111,
    "endSurahId": "araf",
    "endSurahName": "A’râf",
    "endVerse": 87,
    "surahIds": [
      "enam",
      "araf"
    ]
  },
  {
    "juz": 9,
    "name": "Kâlel-Meleü",
    "startPage": 162,
    "endPage": 181,
    "pageCount": 20,
    "startSurahId": "araf",
    "startSurahName": "A’râf",
    "startVerse": 88,
    "endSurahId": "enfal",
    "endSurahName": "Enfâl",
    "endVerse": 40,
    "surahIds": [
      "araf",
      "enfal"
    ]
  },
  {
    "juz": 10,
    "name": "Va’lemû",
    "startPage": 182,
    "endPage": 201,
    "pageCount": 20,
    "startSurahId": "enfal",
    "startSurahName": "Enfâl",
    "startVerse": 41,
    "endSurahId": "tevbe",
    "endSurahName": "Tevbe",
    "endVerse": 92,
    "surahIds": [
      "enfal",
      "tevbe"
    ]
  },
  {
    "juz": 11,
    "name": "Ya’tezirûne",
    "startPage": 202,
    "endPage": 221,
    "pageCount": 20,
    "startSurahId": "tevbe",
    "startSurahName": "Tevbe",
    "startVerse": 93,
    "endSurahId": "hud",
    "endSurahName": "Hûd",
    "endVerse": 5,
    "surahIds": [
      "tevbe",
      "yunus",
      "hud"
    ]
  },
  {
    "juz": 12,
    "name": "Ve Mâ Min Dâbbetin",
    "startPage": 222,
    "endPage": 241,
    "pageCount": 20,
    "startSurahId": "hud",
    "startSurahName": "Hûd",
    "startVerse": 6,
    "endSurahId": "yusuf",
    "endSurahName": "Yûsuf",
    "endVerse": 52,
    "surahIds": [
      "hud",
      "yusuf"
    ]
  },
  {
    "juz": 13,
    "name": "Ve Mâ Überriü",
    "startPage": 242,
    "endPage": 261,
    "pageCount": 20,
    "startSurahId": "yusuf",
    "startSurahName": "Yûsuf",
    "startVerse": 53,
    "endSurahId": "ibrahim",
    "endSurahName": "İbrâhîm",
    "endVerse": 52,
    "surahIds": [
      "yusuf",
      "rad",
      "ibrahim"
    ]
  },
  {
    "juz": 14,
    "name": "Rubemâ",
    "startPage": 262,
    "endPage": 281,
    "pageCount": 20,
    "startSurahId": "hicr",
    "startSurahName": "Hicr",
    "startVerse": 1,
    "endSurahId": "nahl",
    "endSurahName": "Nahl",
    "endVerse": 128,
    "surahIds": [
      "hicr",
      "nahl"
    ]
  },
  {
    "juz": 15,
    "name": "Sübhânellezî",
    "startPage": 282,
    "endPage": 301,
    "pageCount": 20,
    "startSurahId": "isra",
    "startSurahName": "İsrâ",
    "startVerse": 1,
    "endSurahId": "kehf",
    "endSurahName": "Kehf",
    "endVerse": 74,
    "surahIds": [
      "isra",
      "kehf"
    ]
  },
  {
    "juz": 16,
    "name": "Kâle Elem",
    "startPage": 302,
    "endPage": 321,
    "pageCount": 20,
    "startSurahId": "kehf",
    "startSurahName": "Kehf",
    "startVerse": 75,
    "endSurahId": "taha",
    "endSurahName": "Tâhâ",
    "endVerse": 135,
    "surahIds": [
      "kehf",
      "meryem",
      "taha"
    ]
  },
  {
    "juz": 17,
    "name": "İkterabe",
    "startPage": 322,
    "endPage": 341,
    "pageCount": 20,
    "startSurahId": "enbiya",
    "startSurahName": "Enbiyâ",
    "startVerse": 1,
    "endSurahId": "hac",
    "endSurahName": "Hac",
    "endVerse": 78,
    "surahIds": [
      "enbiya",
      "hac"
    ]
  },
  {
    "juz": 18,
    "name": "Kad Efleha",
    "startPage": 342,
    "endPage": 361,
    "pageCount": 20,
    "startSurahId": "muminun",
    "startSurahName": "Mü’minûn",
    "startVerse": 1,
    "endSurahId": "furkan",
    "endSurahName": "Furkân",
    "endVerse": 20,
    "surahIds": [
      "muminun",
      "nur",
      "furkan"
    ]
  },
  {
    "juz": 19,
    "name": "Ve Kâlellezîne",
    "startPage": 362,
    "endPage": 381,
    "pageCount": 20,
    "startSurahId": "furkan",
    "startSurahName": "Furkân",
    "startVerse": 21,
    "endSurahId": "neml",
    "endSurahName": "Neml",
    "endVerse": 55,
    "surahIds": [
      "furkan",
      "suara",
      "neml"
    ]
  },
  {
    "juz": 20,
    "name": "Emmen Halaka",
    "startPage": 382,
    "endPage": 401,
    "pageCount": 20,
    "startSurahId": "neml",
    "startSurahName": "Neml",
    "startVerse": 56,
    "endSurahId": "ankebut",
    "endSurahName": "Ankebût",
    "endVerse": 45,
    "surahIds": [
      "neml",
      "kasas",
      "ankebut"
    ]
  },
  {
    "juz": 21,
    "name": "Ütlü Mâ Ûhiye",
    "startPage": 402,
    "endPage": 421,
    "pageCount": 20,
    "startSurahId": "ankebut",
    "startSurahName": "Ankebût",
    "startVerse": 46,
    "endSurahId": "ahzab",
    "endSurahName": "Ahzâb",
    "endVerse": 30,
    "surahIds": [
      "ankebut",
      "rum",
      "lokman",
      "secde",
      "ahzab"
    ]
  },
  {
    "juz": 22,
    "name": "Ve Men Yaknut",
    "startPage": 422,
    "endPage": 441,
    "pageCount": 20,
    "startSurahId": "ahzab",
    "startSurahName": "Ahzâb",
    "startVerse": 31,
    "endSurahId": "yasin",
    "endSurahName": "Yâsîn",
    "endVerse": 27,
    "surahIds": [
      "ahzab",
      "sebe",
      "fatir",
      "yasin"
    ]
  },
  {
    "juz": 23,
    "name": "Ve Mâ Liye",
    "startPage": 442,
    "endPage": 461,
    "pageCount": 20,
    "startSurahId": "yasin",
    "startSurahName": "Yâsîn",
    "startVerse": 28,
    "endSurahId": "zumer",
    "endSurahName": "Zümer",
    "endVerse": 31,
    "surahIds": [
      "yasin",
      "saffat",
      "sad",
      "zumer"
    ]
  },
  {
    "juz": 24,
    "name": "Fe Men Azlemü",
    "startPage": 462,
    "endPage": 481,
    "pageCount": 20,
    "startSurahId": "zumer",
    "startSurahName": "Zümer",
    "startVerse": 32,
    "endSurahId": "fussilet",
    "endSurahName": "Fussilet",
    "endVerse": 46,
    "surahIds": [
      "zumer",
      "mumin",
      "fussilet"
    ]
  },
  {
    "juz": 25,
    "name": "İleyhi Yüraddü",
    "startPage": 482,
    "endPage": 501,
    "pageCount": 20,
    "startSurahId": "fussilet",
    "startSurahName": "Fussilet",
    "startVerse": 47,
    "endSurahId": "casiye",
    "endSurahName": "Câsiye",
    "endVerse": 37,
    "surahIds": [
      "fussilet",
      "sura",
      "zuhruf",
      "duhan",
      "casiye"
    ]
  },
  {
    "juz": 26,
    "name": "Hâ Mîm",
    "startPage": 502,
    "endPage": 521,
    "pageCount": 20,
    "startSurahId": "ahkaf",
    "startSurahName": "Ahkâf",
    "startVerse": 1,
    "endSurahId": "zariyat",
    "endSurahName": "Zâriyât",
    "endVerse": 30,
    "surahIds": [
      "ahkaf",
      "muhammed",
      "fetih",
      "hucurat",
      "kaf",
      "zariyat"
    ]
  },
  {
    "juz": 27,
    "name": "Kâle Fe Mâ Hatbüküm",
    "startPage": 522,
    "endPage": 541,
    "pageCount": 20,
    "startSurahId": "zariyat",
    "startSurahName": "Zâriyât",
    "startVerse": 31,
    "endSurahId": "hadid",
    "endSurahName": "Hadîd",
    "endVerse": 29,
    "surahIds": [
      "zariyat",
      "tur",
      "necm",
      "kamer",
      "rahman",
      "vakia",
      "hadid"
    ]
  },
  {
    "juz": 28,
    "name": "Kad Semiallâhü",
    "startPage": 542,
    "endPage": 561,
    "pageCount": 20,
    "startSurahId": "mucadele",
    "startSurahName": "Mücâdele",
    "startVerse": 1,
    "endSurahId": "tahrim",
    "endSurahName": "Tahrîm",
    "endVerse": 12,
    "surahIds": [
      "mucadele",
      "hasr",
      "mumtehine",
      "saf",
      "cuma",
      "munafikun",
      "tegabun",
      "talak",
      "tahrim"
    ]
  },
  {
    "juz": 29,
    "name": "Tebârekellezî",
    "startPage": 562,
    "endPage": 581,
    "pageCount": 20,
    "startSurahId": "mulk",
    "startSurahName": "Mülk",
    "startVerse": 1,
    "endSurahId": "murselat",
    "endSurahName": "Mürselât",
    "endVerse": 50,
    "surahIds": [
      "mulk",
      "kalem",
      "hakka",
      "mearic",
      "nuh",
      "cin",
      "muzzemmil",
      "muddessir",
      "kiyame",
      "insan",
      "murselat"
    ]
  },
  {
    "juz": 30,
    "name": "Amme Yetesâelûn",
    "startPage": 582,
    "endPage": 604,
    "pageCount": 23,
    "startSurahId": "nebe",
    "startSurahName": "Nebe",
    "startVerse": 1,
    "endSurahId": "nas",
    "endSurahName": "Nâs",
    "endVerse": 6,
    "surahIds": [
      "nebe",
      "naziat",
      "abese",
      "tekvir",
      "infitar",
      "mutaffifin",
      "insikak",
      "buruc",
      "tarik",
      "ala",
      "gasiye",
      "fecr",
      "beled",
      "sems",
      "leyl",
      "duha",
      "insirah",
      "tin",
      "alak",
      "kadir",
      "beyyine",
      "zilzal",
      "adiyat",
      "karia",
      "tekasur",
      "asr",
      "humeze",
      "fil",
      "kureys",
      "maun",
      "kevser",
      "kafirun",
      "nasr",
      "tebbet",
      "ihlas",
      "felak",
      "nas"
    ]
  }
];

  const HATIM_DUA = {
    title: 'Hatim Duası (Kısa & Öz)',
    ar: 'رَبَّنَا تَقَبَّلْ مِنَّا إِنَّكَ أَنْتَ السَّمِيعُ الْعَلِيمُ، وَتُبْ عَلَيْنَا إِنَّكَ أَنْتَ التَّوَّابُ الرَّحِيمُ، وَاهْدِنَا وَوَفِّقْنَا إِلَى الْحَقِّ وَإِلَى طَرِيقٍ مُسْتَقِيمٍ بِبَرَكَةِ الْقُرْآنِ الْعَظِيمِ',
    tr: 'Rabbenâ tekabbel minnâ inneke entes-semîul-alîm. Ve tüb aleynâ inneke entet-tevvâbür-rahîm. Vehdinâ ve veffiknâ ilel-hakkı ve ilâ tarîkın müstakîm bi-bereketil-Kur’ânil-Azîm.',
    meal: 'Ey Rabbimiz! Bizden (bu okumamızı) kabul buyur; şüphesiz sen hakkıyla işiten ve bilensin. Tövbelerimizi kabul eyle; şüphesiz sen tövbeleri çokça kabul eden ve çok merhamet edensin. Yüce Kur’an’ın bereketiyle bizi hakka ve dosdoğru yola iletip muvaffak kıl.'
  };

  H.data.TOTAL_MUSHAF_PAGES = TOTAL_MUSHAF_PAGES;
  H.data.JUZ_CATALOG = JUZ_CATALOG;
  H.data.HATIM_DUA = HATIM_DUA;
})(window.Huzur);
