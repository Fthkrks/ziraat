# 💰 Ziraat Bankası Hesap Takip Paneli

Ziraat Bankası'ndan indirilen Excel (.xlsx) hesap hareketlerini analiz eden, gelir-gider takibi yapan kişisel finans paneli.

## 🚀 Özellikler

- **Excel'den Otomatik Veri Yükleme** — Kök dizine bırakılan `.xlsx` dosyası otomatik okunur
- **Manuel Upload** — Drag & drop veya dosya seçerek yükleme
- **Global Özet Barı** — Tüm hesapları kapsayan toplam gelir, gider, net durum ve güncel bakiye (döviz hariç)
- **3 Ayrı Sekme:**
  - 🏠 **Genel Harcamalar** — Günlük harcamalar (yatırım ve döviz hariç)
  - 📈 **Yatırım Hesabı** — Yatırım hesabına giden/gelen para
  - 💱 **Döviz Hesabı** — Döviz alım/satım işlemleri
- **Aylık Filtre** — Ay bazında filtreleme
- **Grafikler** — Aylık gelir/gider bar grafiği ve kategori dağılımı (doughnut)
- **İşlem Arama** — Açıklama, tarih veya tutar ile arama
- **Otomatik Kategorizasyon** — İşlemler açıklamaya göre kategorize edilir
- **Responsive Tasarım** — Mobil ve masaüstü uyumlu

## 📦 Kurulum

Herhangi bir kurulum veya bağımlılık yüklemeye **gerek yoktur**. Tüm kütüphaneler CDN üzerinden yüklenir.

### Yöntem 1: Live Server ile (Önerilen)

1. Projeyi bir klasöre koyun
2. VS Code'da **Live Server** eklentisini kurun
3. `index.html` üzerinde sağ tık → **Open with Live Server**
4. Excel dosyasını kök dizine bırakın, otomatik yüklenir

### Yöntem 2: Doğrudan Tarayıcıda

1. `index.html`'i tarayıcıda açın
2. Upload modalı açılacaktır
3. Excel dosyanızı seçin veya sürükleyip bırakın

## 📁 Dosya Yapısı

```
ziraat/
├── index.html          # Ana HTML sayfası
├── app.js              # Uygulama mantığı (parse, render, grafikler)
├── style.css           # Stiller (dark theme)
├── data.js             # convert_data.py ile üretilen statik veri (opsiyonel)
├── convert_data.py     # Excel → data.js dönüştürücü (opsiyonel)
└── *.xlsx              # Ziraat Bankası hesap hareketleri Excel dosyası
```

## 📊 Excel Formatı

Ziraat Bankası'ndan indirilen standart hesap hareketleri Excel formatı beklenir:

| Sütun | İçerik     | Örnek                          |
|-------|------------|--------------------------------|
| A     | Tarih      | `09.03.2026`                   |
| B     | Fiş No     | `F57904`                       |
| C     | Açıklama   | `SANAL POS ALIŞVERİŞ...`      |
| D     | Tutar      | `-586.90` veya `24000`         |
| E     | Bakiye     | `31556.05`                     |

## 🏷️ Kategoriler

İşlemler açıklama metnine göre otomatik kategorize edilir:

| Kategori         | Eşleşme Kuralı                                          |
|------------------|----------------------------------------------------------|
| POS/Alışveriş    | `POS`, `ALIŞVERİŞ`                                      |
| ATM              | `ATM` + `PARA ÇEKME`                                    |
| Havale/EFT       | `EFT`, `FAST`, `HAVALE`, `VİRMAN`                       |
| Yatırım          | `YATIRIM`, `PORTFÖY`, `HALKA ARZ`                       |
| Döviz            | `DÖVİZ`, `USD`, `DOLAR`, `EUR`                          |
| Fatura/Komisyon  | `FATURA`, `AİDAT`, `BSMV`, `KOMİSYON`, `MESAJ`         |
| Maaş             | `MAAŞ`, `MAAS`, `ÜCRET`                                 |
| Gelir            | Tutar > 0 (yukarıdaki kategorilere uymayan)              |
| Diğer            | Yukarıdakilerin hiçbirine uymayan giderler               |

## 🔧 convert_data.py (Opsiyonel)

Excel dosyasını statik `data.js` dosyasına dönüştürür. Sunucu olmadan çalışırken kullanılabilir:

```bash
python convert_data.py
```

> **Not:** Uygulama artık Excel'i doğrudan tarayıcıda parse ettiği için bu script zorunlu değildir.

## 🛠️ Kullanılan Teknolojiler

- **HTML/CSS/JavaScript** — Saf frontend, backend yok
- **[Chart.js 4.4.4](https://www.chartjs.org/)** — Grafikler (CDN)
- **[SheetJS (xlsx) 0.18.5](https://sheetjs.com/)** — Excel okuma (CDN)
- **Inter Font** — Google Fonts (CDN)

## 📝 Lisans

Kişisel kullanım için geliştirilmiştir.
