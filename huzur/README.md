# Huzur — Dua, Sure, Namaz Vakitleri & Kıble (Faz 4 — Modüler Yapı)

Tek dosyadan modüler mimariye geçirilen, çevrimdışı çalışabilen mobil odaklı ibadet ve günlük rutin uygulaması.

## Klasör Yapısı

```text
huzur_dua_sure_faz_4/
├── index.html                 # Ana HTML iskeleti
├── manifest.json              # PWA yapılandırması
├── sw.js                      # Service Worker (çevrimdışı önbellek & bildirim)
├── css/
│   ├── tokens.css             # Renk değişkenleri (Gece & Sepya), fontlar, reset
│   ├── layout.css             # Mobil uygulama kabuğu, üst bar, 5'li alt menü
│   ├── components.css         # Bugün, Kütüphane, Sayaç, Gelişim, Okuyucu & Modallar
│   └── prayer-qibla.css       # Namaz Vakitleri, geri sayım, Kıble pusulası & Hatırlatıcı
└── js/
    ├── app-namespace.js       # Global Huzur modül konteyneri
    ├── data/
    │   ├── contents.js        # 20 sure & dua veritabanı, hafızlar, tesbihat
    │   └── cities.js          # Türkiye 81 il + seçili dünya şehirleri
    ├── core/
    │   ├── state.js           # localStorage kalıcılık, Faz 3->4 migrasyon
    │   ├── utils.js           # Tema, Wake Lock, titreşim, ses, toast
    │   └── prayer-engine.js   # Diyanet API (method=13) + çevrimdışı astronomik hesaplama + Kıble açısı
    ├── features/
    │   ├── home.js            # Bugün sekmesi, sonraki vakit özeti, günlük görevler
    │   ├── library.js         # Sure/dua arama, kategori & durum filtreleri
    │   ├── reader.js          # Odak okuyucu, sesli takip, ezber modu, notlar, paylaşım kartı
    │   ├── counter.js         # Akıllı sayaç, 99+1 tesbihat zinciri, gece modu
    │   ├── prayer-qibla.js    # Namaz vakitleri, canlı sayaç, GPS & Kıble pusulası
    │   ├── reminders.js       # Vakit & özel saat hatırlatıcıları (Web Notification + uygulama içi alarm)
    │   └── stats.js           # 30 günlük ısı haritası, seri, okuma geçmişi & tefekkür notları
    └── main.js                # Sekme yönlendirme ve başlatıcı
```

## Nasıl Çalıştırılır?

- **Doğrudan açma:** `index.html` dosyasına çift tıklayarak tarayıcıda hemen açabilirsiniz (CORS hatası vermeyen modüler yapı kullanılmıştır).
- **Yerel sunucu (Bildirim, Service Worker ve GPS/Pusula için önerilir):**
  ```bash
  python -m http.server 8000
  ```
  Ardından tarayıcıda `http://localhost:8000` adresini açın.
- **GitHub Pages:** Klasör içeriğini doğrudan bir GitHub deposuna yükleyip Pages'i etkinleştirdiğinizde HTTPS üzerinden GPS, canlı Kıble pusulası ve tarayıcı bildirimleri tam olarak çalışır.
