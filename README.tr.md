<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/brand/logo-dark.png">
    <img src="public/brand/logo.png" width="248" height="100" alt="TEPSY">
  </picture>
</h1>

[English](README.md) · **Türkçe**

Yerel ağda çalışan restoran yönetimi: **masalar → siparişler → mutfak → ödeme**.

TEPSY iki soruyla başladı: Hesabı bölüştürmek neden bazen bu kadar uzun sürüyor? Verilen bir sipariş neden unutuluyor? TEPSY salonu, mutfağı ve kasayı tek bir akışta toplar; herkes aynı masayı görür.

| Personel kat planı ve masa hesabı                                                 | Müşteri QR menüsü                                     |
| --------------------------------------------------------------------------------- | ----------------------------------------------------- |
| ![Masa durumları ve sipariş ile kat planı](docs/assets/screenshots/workspace.png) | ![Mobil QR menü](docs/assets/screenshots/qr-menu.png) |

## Bir sipariş nasıl ilerler

```mermaid
flowchart TB
  qr([QR siparişi]) --> onay[Garson onaylar]
  onay --> mutfak[Mutfak]
  personel([Garson siparişi]) --> mutfak
  mutfak --> servis[Servis]
  servis --> odeme[Ödeme]
  odeme -.-> iade[İade kaydı]
```

## Üç karar

1. **QR siparişi garsonu bekler.** Müşterinin telefonundan gelen sipariş, garson onaylamadan mutfağa düşmez. Böylece yanlışlıkla gönderilen sipariş pişirilmez.
2. **Hesap değiştiyse kasa durur.** Kasiyer hesabın tamamını alırken garson yeni sipariş eklerse TEPSY ödemeyi kaydetmez, tutarı yeniler ve nedenini söyler.
3. **İade, ödemeyi silmez.** Gerekçesiyle birlikte ayrı bir kayıt olarak tutulur ve yalnızca yönetici girebilir.

## Sınırlar

- Henüz çalışan bir restoranda denenmedi.
- Kart ödemeleri ve iadeler yalnızca kaydedilir. TEPSY banka işlemi başlatmaz veya onaylamaz.
- Hesabı [TokenX](docs/TOKENX-INTEGRATION.md) ile kart cihazına gönderme özelliği, fiziksel cihazda ve canlı sağlayıcı hesabında denenmedi.
- Çıktılar mali fiş değildir ve yazar kasanın yerine geçmez.

## Nasıl geliştirildi

İhtiyaçları ve uygulamanın nasıl çalışacağını ben belirledim. TEPSY'yi başta Codex olmak üzere yapay zekâ destekli kodlama araçlarıyla geliştirdim, çıkan sonuçları değerlendirip eksik kalan yerleri yeniden yaptırdım.

Tek bir Node.js sunucusu ve tek bir SQLite veritabanı. Personel aynı ağdaki tarayıcılardan çalışır, müşteriler masadaki QR kodu okutarak sipariş verir. Bulut hizmeti, abonelik ya da internet bağlantısı gerekmez. Arayüz Türkçe ve İngilizce, açık ve koyu temalıdır.

## Hızlı başlangıç

[Node.js 24+](https://nodejs.org/) ve [Python 3.8+](https://www.python.org/) gerekir. Desteklenen tarayıcılar: Chrome 111+, Firefox 128+ ve Safari 16.4+.

Windows'ta [START.bat](START.bat) dosyasına çift tıkla. Gerekirse kurulumu yapar, TEPSY'yi başlatır, tarayıcıyı açar ve aynı Wi-Fi'deki diğer cihazlar için adresleri gösterir. Kullanım sırasında sunucu bilgisayarı açık kalmalı. Proje dosyaları değiştiğinde `START.bat`'ı yeniden çalıştırman yeterli; restoran verileri ve ayarlar korunur.

```sh
npm run demo          # Demoyu dene
npm run setup         # Kendi restoranını kur
npm run start:local   # Sunucuyu başlat
npm run stop:local    # Sunucuyu durdur
```

Demo girişi: kod `DEMO01`, sahip şifresi `TepsyDemo123!`, personel PIN'i `1234`.

Giriş ekranında **Şifremi unuttum** ve **Yeni restoran oluştur** seçenekleri vardır. Ayrıntılar: [hesap kurtarma ve bağımsız restoranlar](docs/OPERATIONS.md#account-recovery-and-independent-restaurants).

## Özellikler

| Alan    | Ayrıntı                                                           |
| ------- | ----------------------------------------------------------------- |
| Salon   | Bölümler, düzenlenebilir kat planı, canlı masa durumu             |
| Sipariş | Personel ve QR siparişi, garson onayı, mutfak akışı               |
| Ödeme   | Nakit/kart, bölünmüş ödeme, fiş, indirim, kayıtlı iade            |
| İşletme | Kasa vardiyaları, raporlar, işlem geçmişi, tam kurtarma yedekleri |
| Menü    | Ürün fotoğrafları, işletme logosu, para birimi ayarı              |
| Erişim  | Sahip/personel rolleri, hatırlanan cihazlar, oturum yönetimi      |

## Teknoloji

**Next.js 16 · React 19 · Tailwind CSS · Socket.IO · Prisma 7 · SQLite**

## Belgeler

Belgeler İngilizcedir: [mimari](docs/ARCHITECTURE.md) · [işletim](docs/OPERATIONS.md) · [testler](tests/README.md) · [güvenlik](SECURITY.md) · [katkı](CONTRIBUTING.md) · [davranış kuralları](CODE_OF_CONDUCT.md)

## Lisans

Telif hakkı (c) 2026 Arda Çankaya ve TEPSY katkıda bulunanları. [MIT](LICENSE) lisansı ile lisanslanmıştır. Yazılımın kopyalarını veya önemli bölümlerini dağıtırken [LICENSE](LICENSE) dosyasındaki telif ve izin bildirimini koru. Ticari kullanım MIT lisansı kapsamında serbesttir.
