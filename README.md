# Koleksi Risalah Nur — Risale-i Nur Külliyatı, Endonezyaca / Türkçe okuma sitesi

Türkmence ve Çince okuma sitelerinin Endonezyaca karşılığıdır; mobil uygulama yoktur, yalnızca web sitesidir.
Sitenin aslı **Endonezyacadır**: arayüz, kitap adları ve fihrist Endonezyaca açılır, okuma dili de Endonezyaca başlar.
Türkçe, üst çubuktaki **Bahasa Indonesia · Türkçe** seçiminden açılır (seçim tarayıcıda saklanır).
Yönetim paneli her zaman Türkçedir.

50 kitabın tamamının çevirisi, kapağı ve PDF'i depodadır. Çeviri
[ihsanmertatalay/endonezyaca](https://github.com/ihsanmertatalay/endonezyaca) deposundan alınmıştır; bir insan tarafından
baştan sona gözden geçirilmemiştir.

React (Vite) arayüzü + Node.js (Express) sunucusu + SQLite veritabanı.

## Çalıştırma

Gereken: **Node.js 22.13 veya üzeri**.

```
npm install        # ilk kurulumda bir kez
npm run build      # arayüzü derler (client/dist)
npm start          # http://localhost:3001
```

Windows'ta `baslat.bat` dosyasına çift tıklamak da aynı işi yapar.

Geliştirme için (dosya değişince kendiliğinden yenilenir): `npm run dev` → http://localhost:5173

İlk açılışta `risale_kutuphanesi/` klasöründeki kitaplar veritabanına (`server/data/kitaplik.db`)
aktarılır ve bir yönetici hesabı oluşturulur. Giriş bilgileri `server/data/admin-giris.txt`
dosyasına yazılır; şifreyi panelden değiştirdiğinizde bu dosya silinir.

| Komut | İşlev |
|---|---|
| `npm run seed` | `risale_kutuphanesi/` içinde olup veritabanında olmayan kitapları ekler (mevcutlara dokunmaz) |
| `npm run ceviri-aktar` | `endonezyaca_ceviri/` klasöründeki yeni sayfa çevirilerini ekler (dolu sayfalara dokunmaz; `-- --ustune-yaz` ile dosyadaki metni yazar); kitap adlarının ve fihristin boş kalan Endonezyacalarını doldurur |
| `npm run kapak-aktar` | `risale_kutuphanesi/kapaklar/` (Türkçe) ve `kapaklar_ind/` (Endonezyaca) klasörlerindeki resimleri kapağı olmayan kitapların kapağı yapar (`-- --ustune-yaz` ile var olanların yerine de koyar) |
| `npm run kitap-yenile -- --kucuk` | Küçük kitapları veritabanından silip `risale_kutuphanesi/` klasöründen yeniden ekler, çevirilerini aktarır (baskı / sayfa düzeni değişince; `-- kod1 kod2` ile yalnızca seçilen kitaplar). Panelden yapılan düzeltmeler de silinir; önce kendiliğinden yedek alınır |
| `npm run yedek` | Veritabanının yedeğini `server/data/yedek/` klasörüne alır (son 14 yedek saklanır) |
| `npm run admin-sifre -- yeniSifre` | Yönetici şifresini sıfırlar |

Sunucuda yayınlama (GitHub + Hetzner) adımları: [YAYINLAMA.md](YAYINLAMA.md)

### Kitap klasörü (`risale_kutuphanesi/`)

Kitaplar iki klasöre ayrılmıştır: `buyuk_kitaplar/` ve `kucuk_kitaplar/`. Kitaplıktaki bölüm
(**Büyük Kitaplar** / **Küçük Kitaplar**) kitabın bulunduğu klasörden, sırası klasör numarasından gelir;
ikisi de `kitaplar.json` dosyasında yazılıdır (`grup`, `klasor`, `sira`). Klasöre yeni kitap eklenince
`npm run seed` çalıştırılır: yalnızca veritabanında olmayan kitaplar eklenir, mevcut kitapların metnine,
çevirisine ve panelden değiştirilen bölümüne dokunulmaz. Var olan kitapların baskısı değiştiyse
`npm run kitap-yenile` kullanılır.

Küçük kitaplar Envar Neşriyat baskısındadır (16-50).

### Çeviri klasörü (`endonezyaca_ceviri/`)

Her kitabın çevirisi `NN_kod/<kod>_ind.jsonl` dosyasındadır; her satır bir sayfadır
(`{"kitap_kodu": "sozler", "sayfa": 5, "metin": "…"}`). Tek tek sayfa dosyası da eklenebilir:
`NN_kod/sayfalar/0005.txt` (aynı sayfa ikisinde de varsa bu geçerlidir).
Aktarırken `[Artinya: …]` meal olarak, `{(Catatan): …}` dipnot olarak gösterilir ve paragraf sayısı eşitse
Türkçe metindeki başlık işaretleri çeviriye de taşınır (eşit olmayan sayfalarda işaret dosyada `# ` ile verilmiştir).
Yeni çevrilen sayfaları eklemek için komutu yeniden çalıştırın ya da yönetim panelinde
**Kitaplar → Çeviri klasöründen aktar** düğmesine basın.

#### İkinci nüshalar (`endonezyaca_ceviri/_nushalar/`)

Bir kitabın ikinci bir Endonezyaca çevirisi `_nushalar/<kod>/` altında, ana klasörle aynı düzende durur
(ör. `_nushalar/sade/45_ramazan/sayfalar/0005.txt`). Yanındaki `nusha.json` nüshayı tanımlar:
panelde görünen ad (`ad`), okuyucunun gördüğü ad (`okuyucuAdi`), okuyucunun seçip seçemeyeceği
(`okuyucuSecebilir`) ve asıl nüshanın okuyucuya görünen adı (`varsayilanNushaAdi`).
`npm run ceviri-aktar` bu nüshaları da aktarır. Okuyucu, birden çok nüshası olan kitabın sayfasında
(ve okurken görünüm ayarlarında) nüshayı kendisi seçer; seçim tarayıcısında saklanır.
Adlar ve "okuyucu seçebilir" işareti panelde **kitap → Çeviri nüshaları** sekmesinden değiştirilebilir.

### Kapak resimleri (`risale_kutuphanesi/kapaklar/`)

`<kitap kodu>.webp` (ya da `.jpg`/`.png`) adındaki her resim o kitabın kapağıdır. `npm run kapak-aktar`
yalnızca kapağı **olmayan** kitaplara yazar (panelden yüklediğiniz kapaklara dokunmaz);
`-- --ustune-yaz` ile var olan kapakların yerine de klasördekini koyar. Resimler 2:3 oranına getirilip
160/320/480/720 px genişliklerinde WebP olarak kaydedilir (aslından büyük kopya üretilmez).
Veritabanı ilk kurulurken ve `npm run kitap-yenile` ile yeniden eklenen kitaplarda kendiliğinden aktarılır.

**Endonezyaca kapaklar** `risale_kutuphanesi/kapaklar_ind/<kitap kodu>.webp` klasöründedir ve sitenin dili Endonezyaca iken
gösterilir; Türkçe arayüzde aynı tasarımın Türkçe adlısı (`kapaklar/`) kullanılır. `npm run kapak-aktar` iki klasörü
de aktarır (`-- --ind` yalnızca Endonezyaca, `-- --tr` yalnızca Türkçe).

Kapakların hepsi bu site için kodla çizilmiştir; dışarıdan resim kullanılmamıştır (yalnızca takımada haritasının
ana hattı kamu malı Natural Earth verisindendir):

- **Büyük kitaplar (15):** kumaş ciltli, altın yaldızlı bir takım: zemin ve çerçevede batik (kawung, parang, truntum,
  ceplok, mega mendung), üstte ve altta tumpal sırası, ortada yıldız rozeti, altında Endonezya haritası. Her kitabın rengi,
  deseni ve rozeti ayrıdır.
- **Küçük kitaplar (35):** her kitabın konusuna göre bir Nusantara manzarası (yanardağ, pirinç taraçaları, pinisi yelkenlisi,
  katlı çatılı cami, mangostan, yasemin…) ve altında batik şerit (çizimler: `marka/kapak/sahneler.mjs`, `batik.mjs`).

Yeniden üretmek için `node marka/kapak/uret.mjs` (ya da `… uret.mjs sozler ramazan`), ardından
`npm run kapak-aktar -- --ustune-yaz`. Hepsinin önizlemesi: `marka/kapak/onizleme.jpg` ve `onizleme_tr.jpg`.
Betikler Playwright (Chromium) ister: `npm install -g playwright && npx playwright install chromium`.

### Logo (`marka/`)

Logo, yıldız rozetinin ortasında açık bir kitap ve ondan yükselen ışıktır. Üst çubuk logosu, favicon'lar, ikonlar ve paylaşım
görseli (`og.jpg`) `node marka/uret.mjs` ile `client/public/` içine üretilir.

### PDF klasörü (`pdf_kitaplar/`)

Bu klasördeki her PDF, sunucu açılırken sitedeki **PDF indir** sayfasına (`/indir`) bir kez eklenir.
Başlık, dil, açıklama ve bağlı kitap `liste.json` dosyasından alınır (listede olmayan PDF'in başlığı
dosya adından üretilir). Klasördeki dosyayı aynı adla yenilerseniz sitedeki dosya da yenilenir;
panelden sildiğiniz ya da dosyasını panelden değiştirdiğiniz PDF'e bir daha dokunulmaz.
PDF'ler panelden de yüklenebilir (**PDF'ler → PDF yükle**); bu klasör zorunlu değildir.

PDF'ler `python3 pdf_kitaplar/_arac/pdf_uret.py sozler` (ya da `--hepsi`) ile üretilir: betik sitenin kullandığı
çeviriyi A5 boyutunda XeLaTeX ile dizer, ilk sayfaya Endonezyaca kapağı koyar ve `liste.json`'u yazar. Arapça ibarelerin
mealleri PDF'e yazılmaz; istenirse `--meal` ile eklenir. Gereken paketler betiğin başında yazılıdır.

### Endonezyaca kitap adları ve fihrist (`endonezyaca_ceviri/_fihrist/`)

- `kitaplar.json`: kitap kodu → Endonezyaca ad (`"tarihce": "Riwayat Hidup"`).
- `basliklar.json`: kitap kodu → `[sayfa, "Türkçe başlık", "Endonezyaca başlık"]` listesi. Başlıklar çeviri metnindekiyle aynıdır.

`npm run ceviri-aktar` (ve paneldeki **Çeviri klasöründen aktar**) yalnızca Endonezyacası **boş** olan
adları ve başlıkları doldurur; panelden (**Kitap bilgileri**, **İçindekiler**) yazdıklarınıza dokunmaz.
Endonezyacası olmayan bir ad ya da başlık sitede Türkçesiyle gösterilir. Yeni bir kitap eklerseniz adını
ve başlıklarını bu iki dosyaya ya da panelden ekleyin.

Ayarlar için `.env.example` dosyasını `.env` adıyla kopyalayın (port, ilk yönetici şifresi, kitap klasörü).

## Okuyucu

- Metin ekranın tamamını kaplar; sayfalar kaydırdıkça yüklenir. Tıklayınca / yukarı kaydırınca çubuklar görünür.
- Üstteki **Endonezyaca · Türkçe · Yan yana** düğmeleriyle (ya da `1` `2` `3` tuşlarıyla) okunan yer
  kaybolmadan dil değiştirilir. Çevirisi henüz olmayan sayfada Türkçe metin gösterilir ve sayfa başında belirtilir.
- Yan yana kipte, bir sayfanın iki dildeki paragraf sayısı eşitse paragraflar karşılıklı hizalanır.
- Arapça ibarelerin mealleri (kitabın aslında olmadığı için) açıktan yazılmaz: ibareye tıklayınca altında bir
  kutuda görünür, kutunun dışına tıklayınca kapanır. Görünüm ayarlarından "Mealleri açık yaz" seçilebilir.
- `F` tam ekran, `İ` içindekiler, `/` kitapta arama, `+` `-` yazı boyutu.
- Tema, yazı tipi/boyutu, satır aralığı, metin genişliği ve kalınan yer tarayıcıda saklanır.

## Yönetim paneli (`/admin`)

- **Kitaplar**: yeni kitap ekleme, sıralama, yayına alma / taslak yapma, silme.
- **Kapak resmi**: **Kitap bilgileri** sekmesinden (PDF'lerde düzenleme ekranından) JPG, PNG ya da WebP
  yüklenir. Sunucu resmi kitap kapağı oranında (2:3) ortadan kırpar ve 160, 320, 480, 720 piksel
  genişliklerinde WebP kopyalarını üretir (aslından büyük kopya üretilmez); tarayıcı ekrana uygun olanı
  indirir ve dosyalar süresiz önbelleğe alınır. Resim yoksa renkten üretilen kapak gösterilir. Kendi resmi
  olmayan PDF, bağlı olduğu kitabın kapağını kullanır.
- **Sayfalar ve çeviri**: her sayfanın Türkçe aslı ve Endonezyaca çevirisi yan yana düzenlenir
  (`Ctrl+S` kaydet, `Ctrl+Enter` kaydet ve sonraki).
- **Toplu içe / dışa aktar**: bütün kitabın çevirisini tek dosyayla yükleme. En kolay yol:
  Türkçe metni `.md` olarak indirip `## Sayfa N` satırlarına dokunmadan çevirmek ve
  "Endonezyaca çeviri" olarak geri yüklemek.
- **İçindekiler**: başlıkları (iki dilde) düzenleme ya da metindeki `# Başlık` satırlarından üretme.
- **PDF'ler**: indirme sayfasındaki dosyalar. **PDF yükle** ile dosya seçilir, ardından başlık, dil,
  açıklama, kapak rengi ve (isteğe bağlı) sitedeki kitap girilip kaydedilir. Sıralama, yayına alma /
  taslak yapma, dosyayı değiştirme, silme ve indirilme sayısı aynı ekrandadır. Sayfa sayısı dosyadan
  kendiliğinden okunur. Bir kitaba bağlanan PDF, o kitabın sayfasında **PDF indir** düğmesi olarak da çıkar.
- **Çeviri nüshaları**: Endonezyaca çevirinin birden çok nüshası olabilir; okuyucu yalnızca adminin seçtiği
  nüshayı görür.
  - **İlk yüklenen** (kilitli): her sayfaya ilk yüklenen çeviri burada saklanır ve değiştirilemez.
  - **Düzenlenen**: panelden yapılan düzeltmeler buraya yazılır; varsayılan olarak okuyucuya bu gösterilir.
  - Yeni nüsha boş ya da başka bir nüshanın kopyası olarak açılabilir (ör. ikinci bir çevirmen için).
  - Okuyucuya gösterilen nüsha kitabın tamamı için **Çeviri nüshaları** sekmesinden, tek bir sayfa için
    **Sayfalar ve çeviri** sekmesinde Endonezyaca metnin üstündeki seçimden değiştirilir.
  - Gösterilen nüshada bir sayfanın çevirisi yoksa o sayfada ilk yüklenen hâl gösterilir.

### Metin sözdizimi

```
# Başlık          ## Alt başlık          ### Küçük başlık
[Meali: …]        Arapça ibarenin meali (Endonezyacada [Artinya: …])
{(Haşiye): …}     dipnot (Endonezyacada {(Catatan): …}; {1: …} ve {*: …} de olur)
* * *             ayraç
(boş satır)       yeni paragraf
```

## Klasörler

```
server/            Express sunucusu, veritabanı şeması, içe aktarma
server/data/       veritabanı, yüklenen PDF'ler (pdf/) ve kapak resimleri (kapak/) — yedeklemeniz gereken tek klasör
client/src/        React arayüzü (pages: okuyucu ve kitaplık, admin: yönetim paneli)
shared/            sunucu ve arayüzün ortak kullandığı arama sadeleştirmesi
risale_kutuphanesi/ kitapların kaynak dosyaları (buyuk_kitaplar/, kucuk_kitaplar/, kitaplar.json)
endonezyaca_ceviri/       Endonezyaca çeviriler, kitap adları ve fihrist
marka/             kapak ve logo çizim betikleri
pdf_kitaplar/      indirme sayfasına kendiliğinden eklenen PDF'ler ve liste.json
```
