# AbonelikTakip

Kişisel dijital aboneliklerini (Spotify, Netflix, ChatGPT, BluTV, iCloud+...) tek yerden yöneten Türkçe bir mobil uygulama. Tutar, faturalandırma günü, hangi karttan ödendiği, kaç aydır aktif olduğu, bıraktığın dönemler, deneme süreleri ve bugüne kadar toplam ne ödediğin gibi bilgileri saklar; ödeme öncesi sana hatırlatır.

React Native + Expo ile yazılmıştır, veriler tamamen cihazda kalır (yerel SQLite), istersen JSON olarak yedek alıp geri yükleyebilirsin.

## Özellikler

### Abonelik yönetimi
- Önceden tanımlı **78 popüler servis katalogu** (BluTV, Exxen, Tabii, Gain, TOD, Disney+, Spotify, ChatGPT, Claude, GitHub Copilot, PlayStation Plus, Adobe Creative Cloud, NordVPN ve dahası) — 13 kategoride aranabilir grid
- Listede yoksa **özel ekleme**, kendi adı/tutarı/logosu
- Logolar [Simple Icons](https://simpleicons.org/) CDN'inden, telifsiz olanlar için renkli baş harf rozetine otomatik düşer
- **Aylık / yıllık / haftalık** faturalandırma döngüleri
- **Çoklu para birimi** (TRY / USD / EUR) — TRY karşılığı tek noktadan hesaplanır

### Hatırlatıcılar
- **Çoklu hatırlatma** offsetleri: 5 / 3 / 1 gün önce + özel gün ekle
- Yerel push bildirimleri (`expo-notifications`), tutar bildirim metnine dahil
- **Deneme süresi** takibi: deneme bitmeden 1 gün önce ayrı bildirim

### Para tarafı
- **Aylık toplamlar** iki ayrı görünüm: yıllıklar dahil ve hariç
- **Aylık bütçe limiti** ve aşım uyarısı (Özet ekranında)
- **Fiyat değişim geçmişi**: tutar her güncellendiğinde otomatik kaydedilir, "geçen ay 119₺ → bu ay 139₺ (+%16,8)" gibi gösterilir; kümülatif toplam her segment için kendi fiyatıyla hesaplanır
- **Otomatik kur güncelleme** — [Frankfurter](https://www.frankfurter.dev/) üzerinden ECB resmi kuru tek tıkla çekilir
- Bu yıl ödenen, yıllık tahmini toplam, kümülatif ömür toplamı, kategori bazlı dağılım

### Yaşam döngüsü
- **Durakla / devam ettir** — duraklatma dönemleri kaç ay aktif olduğun ve toplam ödediğin hesaplarına dahil edilmez
- **İptal et / tekrar aktifleştir**
- **Kalıcı sil** (onay diyaloğuyla)

### Ana ekran
- **Hero kart** — bu ay toplamı, aktif sayısı, yıllık tahmini
- **Önümüzdeki 7 gün** banner — yaklaşan ödemeler ve toplamı
- Filtre çipleri (Tümü / Aktif / Duraklatılmış / İptal) ve sıralama (sonraki ödeme / ad / tutar / aylık eşdeğer / **kategori**)
- Kategoriye göre sıralandığında açılır-kapanır kategori başlıkları
- Pull-to-refresh, kartı uzun basınca hızlı aksiyon menüsü

### Kişiselleştirme
- **Tema seçici**: Sistem / Açık / Koyu
- Sıcak-minimalist palet (krem zemin + orman yeşili + koral aksent)
- **Biyometrik kilit** (parmak izi / yüz tanıma) — varsayılan kapalı, ayarlardan açılır

### Yedekleme
- Tüm veriyi **JSON olarak dışa aktar** (paylaş)
- **JSON'dan içe aktar** ile geri yükle (cihaz değiştirirken pratik)

## Teknoloji

- **React Native 0.81** + **Expo SDK 54** (managed workflow)
- **TypeScript**, strict mode
- **Expo Router** — file-based navigation
- **expo-sqlite** — yerel veritabanı, versiyonlu migrasyonlar
- **react-native-paper** — Material 3 bileşenleri
- **Zustand** — küçük ve hafif state yönetimi
- **date-fns** + Türkçe locale
- **expo-notifications** — yerel push hatırlatıcılar
- **expo-local-authentication** — biyometrik kilit
- **expo-file-system / expo-sharing / expo-document-picker** — JSON yedek

## Geliştirme

### Gereksinimler
- Node.js 20.x veya üstü (proje 21.x ile geliştirildi)
- npm 10+
- Telefonda [Expo Go](https://expo.dev/go) (hızlı geliştirme için) veya bir Android/iOS development build

### Çalıştırma

```bash
git clone https://github.com/<kullanıcı>/AbonelikTakip.git
cd AbonelikTakip
npm install
npx expo start
```

Çıkan QR kodu Expo Go (Android) ya da Camera (iOS) ile okutursun.

> **Not:** Expo Go SDK 53'ten itibaren Android'de uzaktan push token kaydını desteklemez. Bizim bildirimlerimiz tamamen yerel (`scheduleNotificationAsync`), Expo Go'da çalışır ama açılışta uyarı logu görebilirsin. Tamamen temiz log için development build gerekir.

### Tip kontrolü ve bundle doğrulama

```bash
# TypeScript hata kontrolü
npx tsc --noEmit

# Compatibility kontrolleri
npx expo-doctor

# Android için tam bundle (cihaz/emülatör gerekmez)
npx expo export --platform android --output-dir dist
```

### Build alma

#### EAS Build (önerilen)

```bash
npm install -g eas-cli
eas login
eas build:configure
```

**Geliştirme build'i** (Expo Go'da çalışmayan paketler için, debug menü açık):

```bash
eas build --profile development --platform android
# veya iOS için (mac gerekmez ama Apple Developer hesabı şart):
eas build --profile development --platform ios
```

**Yayın (production) build'i**:

```bash
eas build --profile production --platform android   # → AAB
eas build --profile production --platform ios       # → IPA
```

#### Yerel Android build (Android Studio + JDK gerekir)

```bash
npx expo run:android
```

İlk çalıştırmada `android/` klasörü oluşturulur ve doğrudan bağlı cihaza/emülatöre yüklenir.

#### Yerel iOS build (yalnızca macOS, Xcode gerekir)

```bash
npx expo run:ios
```

## Proje yapısı

```
app/                          # Expo Router ekranları
  _layout.tsx                 # PaperProvider, DB init, tema, kilit
  (tabs)/                     # Bottom tab'lar
    index.tsx                 # Ana ekran — abonelik listesi + hero
    summary.tsx               # Özet / istatistikler
    settings.tsx              # Ayarlar
  subscription/
    catalog.tsx               # Abonelik seçim ekranı
    new.tsx                   # Yeni abonelik formu
    [id].tsx                  # Detay + düzenle + aksiyonlar

src/
  db/
    index.ts                  # SQLite bağlantısı + versiyonlu migrasyonlar
    repository.ts             # CRUD + fiyat geçmişi + ayarlar
    types.ts                  # Domain tipleri
  store/
    subscriptions.ts          # Zustand store — abonelikler
    settings.ts               # Zustand store — ayarlar
  lib/
    stats.ts                  # monthsActive, totalPaid, summarize, upcoming
    notifications.ts          # Yerel bildirim zamanlama
    backup.ts                 # JSON yedek al/yükle
    exchangeRates.ts          # Frankfurter API
    biometric.ts              # expo-local-authentication sarmalayıcı
    catalog.ts                # Katalog arama + Türkçe lower-case
  components/
    SubscriptionCard.tsx      # Liste satırı
    SubscriptionForm.tsx      # Yeni/düzenle formu (paylaşımlı)
    Logo.tsx                  # SimpleIcons + harf rozet fallback
    LockScreen.tsx            # Biyometrik kilit ekranı
    AmountText.tsx            # Türkçe para formatı (Intl.NumberFormat)
  theme.ts                    # Açık/koyu Material 3 paleti

assets/
  data/catalog.json           # 78 servis × 13 kategori
  images/                     # Uygulama ikonu, splash
  logos/                      # Telifli yerel logolar (yer tutucu)
```

## Bilinen kısıtlamalar

- **Otomatik abonelik tespiti yok**: SMS/e-posta okuma izinleri kötüye kullanım potansiyeli yüksek; bankaların açık API'leri Türkiye'de bireysel uygulamalara açık değil. Tüm girişler manuel.
- **Web platformu desteklenmez**: `expo-sqlite` ve `expo-notifications` web'de çalışmıyor; yalnızca iOS ve Android.
- **Bulut senkronu yok**: Veri yalnızca cihazda. Cihaz değiştirirken JSON yedek/geri yükleme yolu.

## Lisans

Kişisel kullanım. Logolar Simple Icons ve ilgili marka sahiplerine aittir.
