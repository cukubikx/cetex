# Huzur — Dua, Sure, Namaz Vakitleri, Kıble, Hatim & Kaza (Faz 5)

Modüler ve hibrit mimarili, çevrimdışı çalışabilen mobil odaklı ibadet ve günlük rutin uygulaması.

## Faz 5 ile Eklenen Modüller

1. **Hatim & 30 Cüz Takibi (`js/features/hatim.js`, `js/data/juz-catalog.js`):**
   - Standart 604 sayfa / 30 Cüz Mushaf haritası (her cüzün sayfa aralığı, başlangıç/bitiş suresi ve ayet bilgisi).
   - Sayfa bazlı ilerleme (`+1`, `+5`, `+20 sayfa` veya doğrudan sayfa numarası girişi) ve 30 cüzlük etkileşimli kontrol tablosu.
   - Her cüzün içindeki surelere tek dokunuşla okuyucuda geçiş, günlük hedef / bitiş tarihi planlayıcı ve **Hatim Duası**.
2. **Kaza Namazı & Oruç Çetelesi (`js/features/kaza.js`):**
   - 5 vakit farz + Vitir (isteğe bağlı açılıp kapatılabilir) + Ramazan kaza orucu takibi.
   - Tek dokunuşla `−1 Kıldım`, `1 Günlük Tam Vakit (−1 Hepsi)` toplu düşüm ve `Geri Al` koruması.
   - Kılınmayan yıl/ay ve özel gün düşümlü **Akıllı Borç Hesaplayıcı** (namaz ve oruç borcunu ayrı hesaplar) ve günlük hedefe göre tahmini bitiş süresi.

## Çalıştırma

- **Doğrudan açma:** `index.html` dosyasına çift tıklayarak açabilirsiniz.
- **Yerel sunucu (Bildirim, GPS, Pusula ve Service Worker için önerilir):**
  ```bash
  python -m http.server 8000
  ```
