# Huzur — Dua, Sure, Namaz Vakitleri & Kıble (Faz 4 v2 — Hibrit 114 Sure Yapısı)

Tek dosyadan modüler ve hibrit (çevrimdışı çekirdek + 114 sure kalıcı önbellek) mimariye geçirilen mobil odaklı ibadet ve günlük rutin uygulaması.

## Öne Çıkan Özellikler

- **Hibrit 114 Sure + 12 Dua Kütüphanesi (126 İçerik):**
  - **25 Dahili Çevrimdışı İçerik:** 13 temel sure (Fatiha, Namaz Sureleri, İhlas, Felak, Nas, Asr, İnşirah) + 6 Namaz Duası (Sübhaneke, Ettehiyyatü, Allahümme Salli & Barik, Kunut, Rabbena, Ezan Duası) + 6 Günlük Dua (Ayetel Kürsi, Amenerrasulü, Sıkıntı, Sabah/Akşam, Uyku, Salavat).
  - **101 İndirilebilir Kur'an Suresi:** İlk açılışta veya tek dokunuşla AlQuran.cloud API üzerinden (`quran-uthmani`, `tr.transliteration`, `tr.diyanet`) indirilir ve **IndexedDB** önbelleğine kalıcı olarak kaydedilir; sonraki tüm açılışlarda tamamen çevrimdışı çalışır.
  - **Popüler Sure Paketi:** Yâsîn, Mülk, Nebe, Rahmân, Vâkıa, Kehf, Fetih, Duhâ, Kadir, Zilzâl ve Tîn surelerini tek tuşla toplu indirebilirsin.
  - **Kütüphane İyileştirmeleri:** Genişletilmiş kategoriler (`Namaz Duaları`, `Uzun Sureler`, `Tüm Sureler (114)`, `İndirilenler`), sıralama (`Önerilen`, `Sure Sırası 1–114`, `En Çok Okunan`, `Kısadan Uzuna`), Türkçe karakter duyarsız arama ve uzun surelerde **Ayete Git** hızlı geçiş çubuğu.
- **Namaz Vakitleri & Kıble Pusulası:** 81 il + dünya şehirleri + GPS, Diyanet API (`method=13`) + çevrimdışı astronomik hesaplama, canlı geri sayım ve sensör destekli Kıble pusulası.
- **Hatırlatıcı Bildirimler:** Vakit öncesi (0/5/10/15/30 dk) ve özel saatli günlük hatırlatıcılar (Web Notification + uygulama içi uyarı bandı).

## Çalıştırma

- **Doğrudan açma:** `index.html` dosyasına çift tıklayarak açabilirsiniz.
- **Yerel sunucu (Bildirim, GPS, Pusula ve Service Worker için önerilir):**
  ```bash
  python -m http.server 8000
  ```
