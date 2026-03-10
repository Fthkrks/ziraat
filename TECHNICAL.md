# Teknik Dokümantasyon — Ziraat Hesap Takip Paneli

## Mimari Genel Bakış

Uygulama tamamen client-side çalışan, tek sayfalık (SPA) bir web uygulamasıdır. Backend veya veritabanı gerektirmez. Excel dosyası tarayıcıda parse edilir ve tüm hesaplamalar JavaScript ile yapılır.

```
┌─────────────────────────────────────────────────┐
│                  index.html                      │
│  ┌───────────┐  ┌───────────┐  ┌──────────────┐ │
│  │ Chart.js  │  │ SheetJS   │  │  style.css   │ │
│  │  (CDN)    │  │  (CDN)    │  │              │ │
│  └─────┬─────┘  └─────┬─────┘  └──────────────┘ │
│        │              │                          │
│  ┌─────▼──────────────▼─────┐                    │
│  │        app.js             │                    │
│  │  ┌─────────────────────┐ │                    │
│  │  │ Excel Parser        │ │                    │
│  │  │ processExcelData()  │ │                    │
│  │  └──────────┬──────────┘ │                    │
│  │             ▼            │                    │
│  │  ┌─────────────────────┐ │                    │
│  │  │ TRANSACTIONS[]      │ │                    │
│  │  │ (global state)      │ │                    │
│  │  └──────────┬──────────┘ │                    │
│  │             ▼            │                    │
│  │  ┌─────────────────────┐ │                    │
│  │  │ Renderer            │ │                    │
│  │  │ render()            │ │                    │
│  │  │ renderGlobalOverview│ │                    │
│  │  │ renderSummary()     │ │                    │
│  │  │ renderCharts()      │ │                    │
│  │  └─────────────────────┘ │                    │
│  └──────────────────────────┘                    │
└─────────────────────────────────────────────────┘
```

## Veri Akışı

```
Excel (.xlsx)
    │
    ├─── [Live Server] fetch() ile otomatik yükleme
    │         │
    ├─── [file://] Upload modal → FileReader
    │         │
    ▼         ▼
 Uint8Array (ham veri)
    │
    ▼
 XLSX.read(data, { type: 'array' })   ← SheetJS kütüphanesi
    │
    ▼
 sheet_to_json(worksheet, { header: 1, raw: true })
    │                                    ▲
    │                          raw: true → sayılar number olarak gelir
    │                          raw: false → Türk formatı string "24.000,00"
    ▼
 Satır satır parse:
    ├── Tarih: string veya Excel serial number → parseExcelDate()
    ├── Açıklama: fixTurkish() ile karakter düzeltme
    ├── Tutar: number ise direkt, string ise parseTurkishNumber()
    ├── Bakiye: aynı mantık
    └── Kategori: categorizeTx() ile otomatik
    │
    ▼
 TRANSACTIONS[] (sıralı, en yeni → en eski)
    │
    ▼
 render() → Tüm UI güncellenir
```

## Modül Yapısı (app.js)

### Global Değişkenler

| Değişken               | Tür       | Açıklama                                    |
|------------------------|-----------|---------------------------------------------|
| `TRANSACTIONS`         | Array     | Tüm işlemler (en yeni → en eski sıralı)     |
| `currentTab`           | String    | Aktif sekme: `genel`, `yatirim`, `doviz`     |
| `currentMonth`         | String    | Seçili ay filtresi: `all` veya `2026-03`     |
| `currentPage`          | Number    | İşlem tablosu sayfa numarası                 |
| `searchQuery`          | String    | Arama sorgusu                                |
| `monthlyChartInstance`  | Chart     | Aylık gelir/gider chart instance             |
| `categoryChartInstance` | Chart     | Kategori dağılımı chart instance             |
| `subChartInstance`      | Chart     | Yatırım/döviz alt chart instance             |

### Sabitler

| Sabit           | Açıklama                                              |
|-----------------|-------------------------------------------------------|
| `MONTHS_TR`     | Türkçe ay isimleri dizisi                              |
| `CAT_LABELS`    | Kategori kodu → Türkçe etiket eşleşmesi               |
| `CAT_COLORS`    | Kategori kodu → renk kodu eşleşmesi                   |
| `EXCLUDED_CATS` | Genel sekmeden hariç tutulan kategoriler (`yatirim`, `doviz`) |
| `PER_PAGE`      | İşlem tablosu sayfa başı kayıt sayısı (25)             |

### Fonksiyonlar

#### Yardımcı (Helpers)

| Fonksiyon              | Parametre     | Dönüş    | Açıklama                                         |
|------------------------|---------------|----------|---------------------------------------------------|
| `parseTurkishNumber()` | `str`         | `string` | `"24.000,00"` → `"24000.00"` dönüşümü             |
| `fmt()`                | `n`           | `string` | Sayıyı Türk formatına çevirir: `24.000,00`        |
| `parseDate()`          | `d`           | `Date`   | `"09.03.2026"` → Date nesnesi                     |
| `getMonthKey()`        | `d`           | `string` | `"09.03.2026"` → `"2026-03"`                      |
| `getMonthLabel()`      | `key`         | `string` | `"2026-03"` → `"Mart 2026"`                       |
| `fixTurkish()`         | `text`        | `string` | Bozuk Türkçe karakterleri düzeltir                 |
| `categorizeTx()`       | `desc, amount`| `string` | Açıklamaya göre kategori kodu döndürür             |
| `parseExcelDate()`     | `excelDate`   | `string` | Excel serial number → `"dd.mm.yyyy"`               |

#### Veri İşleme

| Fonksiyon              | Açıklama                                                  |
|------------------------|-----------------------------------------------------------|
| `processExcelData()`   | Uint8Array → parse edilmiş TRANSACTIONS dizisi döndürür    |
| `loadTransactions()`   | TRANSACTIONS'ı set eder, UI'ı günceller, modalı kapatır   |
| `handleFileUpload()`   | File input/drop event handler, FileReader ile okur         |
| `getGenelData()`       | Yatırım ve döviz hariç işlemleri filtreler                 |
| `getFiltered()`        | Aktif tab + ay + arama filtresine göre veri döndürür       |

#### Render

| Fonksiyon               | Açıklama                                               |
|--------------------------|--------------------------------------------------------|
| `render()`               | Ana render — global overview + aktif tab'ı render eder |
| `renderGlobalOverview()` | Üst bar: toplam gelir/gider/net/bakiye (döviz hariç)  |
| `renderSummary()`        | Tab'a özel özet kartları                               |
| `renderMonthlyChart()`   | Aylık gelir/gider bar grafiği (Chart.js)               |
| `renderCategoryChart()`  | Kategori dağılımı doughnut grafiği (Chart.js)          |
| `renderSubChart()`       | Yatırım/döviz sekmesi bar grafiği                      |
| `renderMonthlyTable()`   | Aylık özet tablosu                                     |
| `renderTransactions()`   | İşlem geçmişi tablosu + sayfalama                      |
| `updateSubtitle()`       | Header'daki tarih aralığını günceller                  |

#### UI Kontrol

| Fonksiyon            | Açıklama                                      |
|----------------------|-----------------------------------------------|
| `switchTab()`        | Tab değiştirme, filtreleri sıfırlar            |
| `buildMonthFilter()` | Ay filtre butonlarını oluşturur                |
| `setMonth()`         | Ay filtresi uygular                            |
| `goPage()`           | Sayfa değiştirme                               |
| `showUploadModal()`  | Upload modalını gösterir                       |
| `hideUploadModal()`  | Veri varsa modalı kapatır, yoksa uyarı verir   |
| `showStatus()`       | Modal içi durum mesajı gösterir                |
| `initApp()`          | Uygulama başlatma: event binding + veri yükleme|

## Veri Modeli

Her bir işlem (transaction) nesnesi:

```javascript
{
  date: "09.03.2026",        // string, dd.mm.yyyy formatı
  fisNo: "F57904",           // string, banka fiş numarası
  description: "SANAL POS ALIŞVERİŞ...", // string, Türkçe düzeltilmiş
  amount: -586.90,           // number, negatif=gider, pozitif=gelir
  balance: 31556.05,         // number, işlem sonrası bakiye
  category: "pos"            // string, otomatik kategori kodu
}
```

## Sayı Parse Mantığı

Ziraat Bankası Excel'leri Türk sayı formatı kullanabilir:

| Excel'deki Değer | Eski Kod (Hatalı)  | Yeni Kod (Doğru)    |
|-------------------|---------------------|----------------------|
| `24000` (number)  | ✅ `24000`          | ✅ `24000`           |
| `"24.000,00"` (string) | ❌ `24`        | ✅ `24000`           |
| `"-586,90"` (string)   | ❌ `-586.9`    | ✅ `-586.9`          |

**Çözüm:** `raw: true` ile XLSX kütüphanesinden sayıları doğrudan number olarak almak. String gelirse `parseTurkishNumber()` ile binlik noktaları kaldırıp, virgülü noktaya çevirmek.

## Global Overview Hesaplama Mantığı

```
Toplam Gelir  = Σ amount (amount > 0, döviz hariç)
Toplam Gider  = Σ amount (amount < 0, döviz hariç)
Net Durum     = Toplam Gelir + Toplam Gider
Güncel Bakiye = TRANSACTIONS[0].balance (tüm işlemlerden en yeni, döviz dahil)
```

> Döviz kategorisindeki işlemler gelir/gider/net hesabına **dahil edilmez** — bunlar ayrı hesap hareketleridir. Güncel bakiye ise banka bakiyesini yansıttığı için tüm işlemlerden alınır.

## Kategorizasyon Öncelik Sırası

```
1. Yatırım    → YATIRIM, PORTFÖY, HALKA ARZ
2. Döviz      → DÖVİZ, USD, DOLAR, EUR
3. ATM        → ATM + PARA ÇEKME
4. Havale/EFT → EFT, FAST, HAVALE, VİRMAN
5. POS        → POS, ALIŞVERİŞ
6. Maaş       → MAAŞ, MAAS, ÜCRET
7. Fatura     → FATURA, AİDAT, BSMV, KOMİSYON, MESAJ
8. Gelir      → amount > 0 (yukarıdakilere uymayan)
9. Diğer      → Kalan tüm giderler
```

Öncelik sırası önemlidir — örneğin "YATIRIM HESABINA EFT" işlemi `yatirim` kategorisine girer, `transfer` değil.

## CSS Yapısı

### Tema Değişkenleri (CSS Custom Properties)

| Değişken           | Değer                        | Kullanım             |
|--------------------|------------------------------|----------------------|
| `--bg-primary`     | `#0f0f1a`                    | Sayfa arkaplanı      |
| `--bg-secondary`   | `#1a1a2e`                    | İkincil arkaplan     |
| `--bg-card`        | `#16213e`                    | Kart arkaplanı       |
| `--accent`         | `#00d4aa`                    | Ana vurgu (yeşil)    |
| `--danger`         | `#ff6b6b`                    | Tehlike/gider (kırmızı) |
| `--warning`        | `#ffd93d`                    | Uyarı (sarı)         |
| `--info`           | `#6c9bff`                    | Bilgi/bakiye (mavi)  |
| `--text-primary`   | `#e8e8f0`                    | Ana metin rengi      |

### Responsive Breakpoints

| Breakpoint   | Değişiklik                                |
|--------------|-------------------------------------------|
| `≤ 900px`    | Grafikler ve global overview 2 sütuna iner|
| `≤ 600px`    | Tek sütun layout, küçük fontlar           |

## Tarayıcı Uyumluluğu

- Chrome 80+
- Firefox 78+
- Safari 14+
- Edge 80+

> `file://` protokolünde `fetch()` çalışmaz — bu durumda upload modal otomatik açılır.

## Bilinen Kısıtlamalar

1. **Tek hesap desteği** — Aynı anda yalnızca bir Excel dosyası yüklenebilir
2. **Sunucu gereksinimi** — Otomatik Excel yükleme için Live Server veya benzeri gerekir
3. **Veri kalıcılığı yok** — Sayfa yenilenince veri sıfırlanır (localStorage kullanılmaz)
4. **Yalnızca Ziraat formatı** — 5 sütunlu Ziraat Bankası Excel formatı beklenir
