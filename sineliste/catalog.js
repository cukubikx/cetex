/* =========================================================
   SineListe — Yerleşik Katalog, Sabitler ve Yardımcılar
   ========================================================= */

(function (global) {
    'use strict';

    const BUILTIN_CATALOG = [
        { id: 'yuzuklerin-efendisi-1-2001', title: 'Yüzüklerin Efendisi: Yüzük Kardeşliği', searchEn: 'The Lord of the Rings The Fellowship of the Ring', type: 'Film', year: 2001, genre: 'Fantastik', durationMin: 178, seedAvg: 9.4, seedVotes: 148, overview: 'Genç hobbit Frodo Baggins, Tek Yüzük’ü Hüküm Dağı’nda yok etmek için destansı bir yolculuğa çıkar.' },
        { id: 'yuzuklerin-efendisi-2-2002', title: 'Yüzüklerin Efendisi: İki Kule', searchEn: 'The Lord of the Rings The Two Towers', type: 'Film', year: 2002, genre: 'Fantastik', durationMin: 179, seedAvg: 9.3, seedVotes: 136, overview: 'Kardeşlik dağılırken Frodo ve Sam Mordor’a yaklaşır, Orta Dünya’nın kaderi Miğfer Dibi’nde şekillenir.' },
        { id: 'yuzuklerin-efendisi-3-2003', title: 'Yüzüklerin Efendisi: Kralın Dönüşü', searchEn: 'The Lord of the Rings The Return of the King', type: 'Film', year: 2003, genre: 'Fantastik', durationMin: 201, seedAvg: 9.6, seedVotes: 164, overview: 'Aragorn Gondor tahtına yürürken Frodo ve Sam Tek Yüzük’ü yok etmek için son sınavlarını verir.' },
        { id: 'yuzuklerin-efendisi-guc-yuzukleri-2022', title: 'Yüzüklerin Efendisi: Güç Yüzükleri', searchEn: 'The Lord of the Rings The Rings of Power', type: 'Dizi', year: 2022, genre: 'Fantastik', durationMin: 65, seedAvg: 7.4, seedVotes: 62, overview: 'Orta Dünya’nın İkinci Çağı’nda Güç Yüzükleri’nin dövülüşünü ve Sauron’un yükselişini konu alır.' },
        { id: 'esref-ruya-2025', title: 'Eşref Rüya', searchEn: 'Esref Ruya', type: 'Dizi', year: 2025, genre: 'Dram', durationMin: 130, seedAvg: 8.4, seedVotes: 54, overview: 'Yeraltı dünyasının güçlü ismi Eşref Tek’in geçmişiyle ve büyük aşkıyla yüzleşme hikayesi.' },
        { id: 'gibi-2021', title: 'Gibi', searchEn: 'Gibi', type: 'Dizi', year: 2021, genre: 'Komedi', durationMin: 35, seedAvg: 9.2, seedVotes: 142, overview: 'Yılmaz, İlkkan ve Ersoy’un sıradan hayatlarını absürt krizlere dönüştüren kült komedi dizisi.' },
        { id: 'prens-2023', title: 'Prens', searchEn: 'Prens', type: 'Dizi', year: 2023, genre: 'Komedi', durationMin: 38, seedAvg: 8.9, seedVotes: 118, overview: 'Hayali Bongomia Krallığı’nda tahta hiç beklenmedik şekilde geçen Prens’in eğlenceli maceraları.' },
        { id: 'sahsiyet-2018', title: 'Şahsiyet', searchEn: 'Sahsiyet', type: 'Dizi', year: 2018, genre: 'Suç', durationMin: 62, seedAvg: 9.3, seedVotes: 131, overview: 'Alzheimer teşhisi konulan emekli adliye memuru Agâh Beyoğlu’nun unutulmuş suçların peşine düşüşü.' },
        { id: 'bir-baskadir-2020', title: 'Bir Başkadır', searchEn: 'Ethos', type: 'Dizi', year: 2020, genre: 'Dram', durationMin: 48, seedAvg: 8.7, seedVotes: 95, overview: 'İstanbul’un farklı sosyokültürel dünyalarından gelen karakterlerin kesişen hayatları.' },
        { id: 'ezel-2009', title: 'Ezel', searchEn: 'Ezel', type: 'Dizi', year: 2009, genre: 'Dram', durationMin: 90, seedAvg: 9.4, seedVotes: 175, overview: 'İhanete uğrayan Ömer’in bambaşka bir kimlikle geri dönerek intikam planını işletmesi.' },
        { id: 'kurtlar-vadisi-2003', title: 'Kurtlar Vadisi', searchEn: 'Kurtlar Vadisi', type: 'Dizi', year: 2003, genre: 'Suç', durationMin: 75, seedAvg: 9.1, seedVotes: 160, overview: 'Devlet adına derin yapılanmaların içine sızan Polat Alemdar’ın nefes kesen operasyonu.' },
        { id: 'leyla-ile-mecnun-2011', title: 'Leyla ile Mecnun', searchEn: 'Leyla ile Mecnun', type: 'Dizi', year: 2011, genre: 'Komedi', durationMin: 80, seedAvg: 9.3, seedVotes: 151, overview: 'Kireçburnu mahallesinde geçen absürt mizah ve derin dostluk hikayesi.' },
        { id: 'behzat-c-2010', title: 'Behzat Ç.: Bir Ankara Polisiyesi', searchEn: 'Behzat C', type: 'Dizi', year: 2010, genre: 'Suç', durationMin: 75, seedAvg: 9.1, seedVotes: 129, overview: 'Ankara Cinayet Büro Başkomiseri Behzat Ç. ve ekibinin karanlık dosyaları çözme mücadelesi.' },
        { id: 'kizilcik-serbeti-2022', title: 'Kızılcık Şerbeti', searchEn: 'Kizilcik Serbeti', type: 'Dizi', year: 2022, genre: 'Dram', durationMin: 135, seedAvg: 8.1, seedVotes: 76, overview: 'Farklı yaşam tarzlarına sahip iki ailenin çocuklarının evliliğiyle başlayan çatışmalar.' },
        { id: 'bahar-2024', title: 'Bahar', searchEn: 'Bahar', type: 'Dizi', year: 2024, genre: 'Dram', durationMin: 130, seedAvg: 8.3, seedVotes: 68, overview: 'Ölümle burun buruna geldikten sonra hayatını yeniden inşa etmeye karar veren Bahar’ın hikayesi.' },
        { id: 'kis-uykusu-2014', title: 'Kış Uykusu', searchEn: 'Winter Sleep', type: 'Film', year: 2014, genre: 'Dram', durationMin: 196, seedAvg: 8.8, seedVotes: 84, overview: 'Kapadokya’da küçük bir otel işleten eski oyuncu Aydın’ın çevresiyle derin hesaplaşması.' },
        { id: 'ahlat-agaci-2018', title: 'Ahlat Ağacı', searchEn: 'The Wild Pear Tree', type: 'Film', year: 2018, genre: 'Dram', durationMin: 188, seedAvg: 8.7, seedVotes: 79, overview: 'Üniversiteden mezun olup memleketine dönen Sinan’ın kitabını bastırma çabası ve baba-oğul ilişkisi.' },
        { id: 'gora-2004', title: 'G.O.R.A.', searchEn: 'G.O.R.A.', type: 'Film', year: 2004, genre: 'Komedi', durationMin: 127, seedAvg: 9.0, seedVotes: 145, overview: 'Uzaylılar tarafından kaçırılan halı satıcısı Arif’in G.O.R.A. gezegeninden kaçış macerası.' },
        { id: 'breaking-bad-2008', title: 'Breaking Bad', searchEn: 'Breaking Bad', type: 'Dizi', year: 2008, genre: 'Suç', durationMin: 47, seedAvg: 9.7, seedVotes: 210, overview: 'Kanser teşhisi alan kimya öğretmeni Walter White’ın yeraltı dünyasının zirvesine yükselişi.' },
        { id: 'better-call-saul-2015', title: 'Better Call Saul', searchEn: 'Better Call Saul', type: 'Dizi', year: 2015, genre: 'Suç', durationMin: 48, seedAvg: 9.4, seedVotes: 158, overview: 'Küçük çaplı avukat Jimmy McGill’in Saul Goodman’a dönüşüm süreci.' },
        { id: 'interstellar-2014', title: 'Interstellar (Yıldızlararası)', searchEn: 'Interstellar', type: 'Film', year: 2014, genre: 'Bilim Kurgu', durationMin: 169, seedAvg: 9.4, seedVotes: 192, overview: 'İnsanlığa yeni bir yuva bulmak için solucan deliğinden geçen astronotların zamanla yarışı.' },
        { id: 'inception-2010', title: 'Inception (Başlangıç)', searchEn: 'Inception', type: 'Film', year: 2010, genre: 'Bilim Kurgu', durationMin: 148, seedAvg: 9.2, seedVotes: 185, overview: 'Rüyaların içine sızarak bilinçaltından fikir çalan ve yerleştiren bir ekibin operasyonu.' },
        { id: 'dark-2017', title: 'Dark', searchEn: 'Dark', type: 'Dizi', year: 2017, genre: 'Bilim Kurgu', durationMin: 53, seedAvg: 9.2, seedVotes: 149, overview: 'Winden kasabasında kaybolan çocukların dört aileyi ve üç farklı zaman dilimini birbirine bağlaması.' },
        { id: 'chernobyl-2019', title: 'Chernobyl', searchEn: 'Chernobyl', type: 'Dizi', year: 2019, genre: 'Dram', durationMin: 60, seedAvg: 9.5, seedVotes: 167, overview: '1986 Çernobil nükleer felaketinin perde arkasını ve kahramanca fedakarlıkları anlatan mini dizi.' },
        { id: 'the-godfather-1972', title: 'Baba (The Godfather)', searchEn: 'The Godfather', type: 'Film', year: 1972, genre: 'Suç', durationMin: 175, seedAvg: 9.6, seedVotes: 198, overview: 'Corleone mafya ailesinin gücünü babadan oğula devredişini anlatan sinema başyapıtı.' },
        { id: 'severance-2022', title: 'Severance', searchEn: 'Severance', type: 'Dizi', year: 2022, genre: 'Gerilim', durationMin: 50, seedAvg: 9.1, seedVotes: 112, overview: 'İş ve özel hayat anıları cerrahi olarak ayrılan çalışanların gizemli şirket sırrını keşfi.' },
        { id: 'dune-part-two-2024', title: 'Dune: Çöl Gezegeni Bölüm İki', searchEn: 'Dune Part Two', type: 'Film', year: 2024, genre: 'Bilim Kurgu', durationMin: 166, seedAvg: 9.0, seedVotes: 124, overview: 'Paul Atreides’in Fremenlerle birleşerek ailesini yok edenlere karşı intikam savaşı başlatması.' },
        { id: 'oppenheimer-2023', title: 'Oppenheimer', searchEn: 'Oppenheimer', type: 'Film', year: 2023, genre: 'Dram', durationMin: 180, seedAvg: 8.9, seedVotes: 134, overview: 'Atom bombasının geliştirilme sürecini ve J. Robert Oppenheimer’ın vicdani hesaplaşmasını anlatır.' },
        { id: 'the-last-of-us-2023', title: 'The Last of Us', searchEn: 'The Last of Us', type: 'Dizi', year: 2023, genre: 'Dram', durationMin: 55, seedAvg: 8.9, seedVotes: 127, overview: 'Salgın sonrası yıkılmış Amerika’da Joel ve Ellie’nin hayatta kalma yolculuğu.' },
        { id: 'arcane-2021', title: 'Arcane', searchEn: 'Arcane', type: 'Dizi', year: 2021, genre: 'Animasyon', durationMin: 42, seedAvg: 9.2, seedVotes: 119, overview: 'Piltover ve Zaun şehirleri arasındaki gerilimde iki kız kardeşin karşı saflara düşmesi.' },
        { id: 'harry-potter-1-2001', title: 'Harry Potter ve Felsefe Taşı', searchEn: 'Harry Potter and the Sorcerer Stone', type: 'Film', year: 2001, genre: 'Fantastik', durationMin: 152, seedAvg: 8.7, seedVotes: 130, overview: '11 yaşına bastığında büyücü olduğunu öğrenen Harry Potter’ın Hogwarts’taki ilk yılı.' },
        { id: 'harry-potter-3-2004', title: 'Harry Potter ve Azkaban Tutsağı', searchEn: 'Harry Potter and the Prisoner of Azkaban', type: 'Film', year: 2004, genre: 'Fantastik', durationMin: 142, seedAvg: 9.0, seedVotes: 138, overview: 'Azkaban’dan kaçan Sirius Black’in gölgesinde Harry’nin geçmişine dair sırlar ortaya çıkar.' },
        { id: 'the-matrix-1999', title: 'The Matrix', searchEn: 'The Matrix', type: 'Film', year: 1999, genre: 'Bilim Kurgu', durationMin: 136, seedAvg: 9.3, seedVotes: 176, overview: 'Yaşadığı dünyanın makineler tarafından yaratılmış bir simülasyon olduğunu keşfeden Neo’nun uyanışı.' },
        { id: 'stranger-things-2016', title: 'Stranger Things', searchEn: 'Stranger Things', type: 'Dizi', year: 2016, genre: 'Bilim Kurgu', durationMin: 52, seedAvg: 8.8, seedVotes: 141, overview: '1980’lerde Hawkins kasabasında kaybolan bir çocuğun ardından açılan paralel boyut kapısı.' }
    ];

    const WATCH_STATUSES = {
        unwatched: { key: 'unwatched', label: 'İzlenecek', badgeClass: 'text-sky-300', icon: 'ph-clock-countdown' },
        watching: { key: 'watching', label: 'İzleniyor', badgeClass: 'text-indigo-300 border-indigo-500/35', icon: 'ph-play-circle' },
        watched: { key: 'watched', label: 'İzlendi', badgeClass: 'text-emerald-300 border-emerald-500/35', icon: 'ph-check-circle' },
        dropped: { key: 'dropped', label: 'Yarım Bırakıldı', badgeClass: 'text-rose-300 border-rose-500/35', icon: 'ph-x-circle' }
    };

    const SCORE_LABELS = {
        1: '1 / 10 • Vakit Kaybı',
        2: '2 / 10 • Çok Zayıf',
        3: '3 / 10 • Zayıf',
        4: '4 / 10 • Ortalamanın Altı',
        5: '5 / 10 • Ortalama',
        6: '6 / 10 • Fena Değil',
        7: '7 / 10 • İyi',
        8: '8 / 10 • Çok İyi',
        9: '9 / 10 • Harika',
        10: '10 / 10 • Başyapıt!'
    };

    const GENRE_OPTIONS = [
        'Bilim Kurgu',
        'Dram',
        'Aksiyon',
        'Gerilim',
        'Suç',
        'Komedi',
        'Fantastik',
        'Animasyon',
        'Belgesel',
        'Korku',
        'Romantik',
        'Belirtilmedi'
    ];

    const DEFAULT_COLLECTIONS = [
        'Hafta Sonu',
        'Başyapıtlar'
    ];

    const MONTH_LABELS_TR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

    const PRIORITY_OPTIONS = [
        { value: 'Normal', label: 'Normal' },
        { value: 'Yüksek', label: 'Yüksek Öncelik' },
        { value: 'Düşük', label: 'Düşük Öncelik' }
    ];

    function getStatusMeta(statusKey) {
        return WATCH_STATUSES[statusKey] || WATCH_STATUSES.unwatched;
    }

    function normalizeTurkishText(str) {
        return String(str || '')
            .toLocaleLowerCase('tr-TR')
            .replace(/ı/g, 'i')
            .replace(/ğ/g, 'g')
            .replace(/ü/g, 'u')
            .replace(/ş/g, 's')
            .replace(/ö/g, 'o')
            .replace(/ç/g, 'c')
            .replace(/[^a-z0-9\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function slugifyMediaId(title, year, type) {
        const base = normalizeTurkishText(title).replace(/\s+/g, '-').slice(0, 48) || 'yapim';
        const y = year ? `-${year}` : '';
        const t = type === 'Dizi' ? '-dizi' : '';
        return `${base}${y}${t}`;
    }

    function escapeHTML(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function matchesPrefixQuery(candidateTitle, rawQuery) {
        const qNorm = normalizeTurkishText(rawQuery);
        if (!qNorm) return false;
        const tNorm = normalizeTurkishText(candidateTitle);
        if (tNorm.includes(qNorm)) return true;

        const qTokens = qNorm.split(' ').filter(Boolean);
        const tTokens = tNorm.split(' ').filter(Boolean);
        if (qTokens.length === 0) return false;

        return qTokens.every((qt, idx) => {
            if (idx < qTokens.length - 1) {
                return tTokens.some(tt => tt === qt || tt.startsWith(qt));
            }
            return tTokens.some(tt => tt.startsWith(qt));
        });
    }

    function mapExternalGenreToTurkish(rawGenre, fallback = 'Belirtilmedi') {
        const g = normalizeTurkishText(rawGenre);
        if (!g) return fallback;
        if (g.includes('sci') || g.includes('bilim')) return 'Bilim Kurgu';
        if (g.includes('fantas')) return 'Fantastik';
        if (g.includes('com') || g.includes('komed')) return 'Komedi';
        if (g.includes('crim') || g.includes('suc') || g.includes('polisiy') || g.includes('mafia')) return 'Suç';
        if (g.includes('thrill') || g.includes('geril') || g.includes('myst') || g.includes('gizem')) return 'Gerilim';
        if (g.includes('act') || g.includes('aksiy') || g.includes('advent') || g.includes('macera')) return 'Aksiyon';
        if (g.includes('anim') || g.includes('anime')) return 'Animasyon';
        if (g.includes('doc') || g.includes('belges')) return 'Belgesel';
        if (g.includes('horr') || g.includes('kork')) return 'Korku';
        if (g.includes('rom') || g.includes('ask')) return 'Romantik';
        if (g.includes('dram') || g.includes('history') || g.includes('tarih') || g.includes('bio')) return 'Dram';
        return fallback;
    }

    function formatDurationLabel(type, durationMin) {
        const mins = Number(durationMin);
        if (!Number.isFinite(mins) || mins <= 0) return '';
        if (type === 'Dizi') {
            return `~${Math.round(mins)} dk/böl`;
        }
        const h = Math.floor(mins / 60);
        const m = Math.round(mins % 60);
        if (h <= 0) return `${m} dk`;
        return m > 0 ? `${h}s ${m}dk` : `${h}s`;
    }

    global.SineListeCatalog = {
        BUILTIN_CATALOG,
        WATCH_STATUSES,
        SCORE_LABELS,
        GENRE_OPTIONS,
        DEFAULT_COLLECTIONS,
        MONTH_LABELS_TR,
        PRIORITY_OPTIONS,
        getStatusMeta,
        normalizeTurkishText,
        slugifyMediaId,
        escapeHTML,
        matchesPrefixQuery,
        mapExternalGenreToTurkish,
        formatDurationLabel
    };
})(window);
