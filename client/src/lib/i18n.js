// Arayüz dili. Sitenin aslı Endonezyacadır ("ind"); Türkçe ("tr") üst çubuktan seçilebilir.
// Yönetim paneli bu dosyayı kullanmaz, her zaman Türkçedir.
import { useMemo } from 'react';
import { getSettings, useSettings } from './store.js';

export const UI_LANGS = [
  { id: 'ind', label: 'Bahasa Indonesia', short: 'ID' },
  { id: 'tr', label: 'Türkçe', short: 'TR' },
];

const STR = {
  // ---- Genel ----------------------------------------------------------------
  brand: { ind: 'Koleksi Risalah Nur', tr: 'Risale-i Nur Külliyatı' },
  // Sekme başlığı (ana sayfa); sunucudaki karşılığı server/lib/seo.js
  homeTitle: {
    ind: 'Koleksi Risalah Nur — terjemahan Indonesia dan teks asli Turki',
    tr: 'Risale-i Nur Külliyatı — Endonezyaca çevirisi ve Türkçe aslı',
  },
  siteDesc: { ind: 'Terjemahan bahasa Indonesia beserta teks asli bahasa Turki', tr: 'Endonezyaca çevirisi ve Türkçe aslıyla okuma' },
  langInd: { ind: 'Indonesia', tr: 'Endonezyaca' },
  langTr: { ind: 'Turki', tr: 'Türkçe' },
  langBoth: { ind: 'Indonesia · Turki', tr: 'Türkçe · Endonezyaca' },
  uiLang: { ind: 'Bahasa situs', tr: 'Site dili' },
  searchAll: { ind: 'Cari di semua buku…', tr: 'Bütün kitaplarda ara…' },
  // Arama kutusu dar olunca (telefon) sığan kısa biçimler
  searchBooks: { ind: 'Cari di buku…', tr: 'Kitaplarda ara…' },
  searchShort: { ind: 'Cari…', tr: 'Ara…' },
  themeLight: { ind: 'Tema terang', tr: 'Açık tema' },
  themeDark: { ind: 'Tema gelap', tr: 'Koyu tema' },
  backToLibrary: { ind: 'Kembali ke perpustakaan', tr: 'Kitaplığa dön' },
  pageNotFound: { ind: 'Halaman tidak ditemukan', tr: 'Sayfa bulunamadı' },
  privacy: { ind: 'Kebijakan privasi', tr: 'Gizlilik' },
  bookNotFound: { ind: 'Buku tidak ditemukan.', tr: 'Kitap bulunamadı.' },
  netError: {
    ind: 'Tidak dapat terhubung ke server. Periksa koneksi Anda.',
    tr: 'Sunucuya ulaşılamadı. Bağlantınızı kontrol edin.',
  },
  requestFailed: { ind: 'Permintaan gagal ({status}).', tr: 'İstek başarısız ({status}).' },
  pageN: { ind: 'Halaman {n}', tr: 'Sayfa {n}' },
  nPages: { ind: '{n} halaman', tr: '{n} sayfa' },
  all: { ind: 'Semua', tr: 'Tümü' },
  close: { ind: 'Tutup', tr: 'Kapat' },
  toc: { ind: 'Daftar isi', tr: 'İçindekiler' },

  // ---- Kitaplık -----------------------------------------------------------------
  continueReading: { ind: 'Lanjutkan membaca', tr: 'Okumaya devam et' },
  pageAndPct: { ind: 'Halaman {page} · {pct}%', tr: 'Sayfa {page} · %{pct}' },
  noBooks: { ind: 'Belum ada buku yang diterbitkan.', tr: 'Henüz yayınlanmış kitap yok.' },
  groupBig: { ind: 'Buku Besar', tr: 'Büyük Kitaplar' },
  groupSmall: { ind: 'Buku Kecil', tr: 'Küçük Kitaplar' },
  // Kitap kartındaki rozet: öteki dildeki metnin ne kadarının bulunduğu
  indDone: { ind: 'Indonesia ✓', tr: 'Endonezyaca ✓' },
  indPct: { ind: 'Indonesia {pct}%', tr: 'Endonezyaca %{pct}' },
  pdfBooks: { ind: 'Buku PDF', tr: 'PDF Kitaplar' },
  pdfBannerText: {
    ind: '{n} buku dalam format PDF: unduh dan baca tanpa internet.',
    tr: 'PDF olarak {n} kitap: indirin, internet olmadan okuyun.',
  },
  pdfDownload: { ind: 'Unduh PDF', tr: 'PDF indir' },

  // ---- Kitap sayfası ---------------------------------------------------------------
  bookStats: { ind: '{n} halaman', tr: '{n} sayfa' },
  bookStatsInd: { ind: ' · Terjemahan Indonesia: {n} halaman', tr: ' · Endonezyaca çeviri: {n} sayfa' },
  whereYouLeft: { ind: 'Terakhir dibaca: halaman {page}', tr: 'Kaldığınız yer: {page}. sayfa' },
  readInd: { ind: 'Baca bahasa Indonesia', tr: 'Endonezyaca oku' },
  continueInd: { ind: 'Lanjutkan bahasa Indonesia', tr: 'Endonezyaca devam et' },
  readTr: { ind: 'Baca bahasa Turki', tr: 'Türkçe oku' },
  continueTr: { ind: 'Lanjutkan bahasa Turki', tr: 'Türkçe devam et' },
  readDual: { ind: 'Baca berdampingan dengan bahasa Turki', tr: 'Endonezyaca ile yan yana oku' },
  startOver: { ind: 'Mulai dari awal', tr: 'Baştan başla' },
  edition: { ind: 'Edisi terjemahan', tr: 'Çeviri nüshası' },
  editionMain: { ind: 'Terjemahan utama', tr: 'Asıl çeviri' },

  // ---- İçindekiler ----------------------------------------------------------------
  tocEmpty: { ind: 'Daftar isi untuk buku ini belum ditambahkan.', tr: 'Bu kitap için içindekiler eklenmemiş.' },
  tocFilter: { ind: 'Cari di judul…', tr: 'Başlıklarda ara…' },
  tocNoMatch: { ind: 'Tidak ada judul yang cocok.', tr: 'Eşleşen başlık yok.' },

  // ---- PDF sayfası -----------------------------------------------------------------
  pdfTitle: { ind: 'Unduh PDF', tr: 'PDF İndir' },
  pdfLead: {
    ind: 'Unduh buku dalam format PDF ke perangkat Anda dan baca tanpa internet.',
    tr: 'Kitapları PDF olarak cihazınıza indirin; internet olmadan okuyun.',
  },
  pdfEmpty: { ind: 'Belum ada PDF yang dapat diunduh.', tr: 'Henüz indirilebilir PDF yok.' },
  download: { ind: 'Unduh', tr: 'İndir' },
  view: { ind: 'Lihat', tr: 'Görüntüle' },
  readOnSite: { ind: 'Baca di situs', tr: 'Sitede oku' },
  openInBrowser: { ind: 'Buka di peramban', tr: 'Tarayıcıda aç' },

  // ---- Arama ----------------------------------------------------------------------
  search: { ind: 'Pencarian', tr: 'Arama' },
  searchTitle: { ind: 'Cari', tr: 'Ara' },
  resultsFor: { ind: 'Hasil untuk “{q}”', tr: '“{q}” için sonuçlar' },
  searchHint: { ind: 'Ketik sedikitnya dua huruf di atas untuk mencari.', tr: 'Aramak için yukarıya en az iki harf yazın.' },
  foundInPages: { ind: 'Ditemukan di {n} halaman', tr: '{n} sayfada bulundu' },
  noResults: { ind: 'Tidak ada hasil.', tr: 'Sonuç bulunamadı.' },
  firstNShown: { ind: ' · {n} hasil pertama ditampilkan', tr: ' · ilk {n} sonuç gösteriliyor' },
  searchInBook: { ind: 'Cari di buku ini…', tr: 'Bu kitapta ara…' },
  searchInBookLabel: { ind: 'Cari di buku', tr: 'Kitapta ara' },
  searching: { ind: 'Mencari…', tr: 'Aranıyor…' },
  searchPanelHint: {
    ind: 'Ketik sedikitnya dua huruf. Huruf besar dan kecil serta tanda diakritik tidak dibedakan.',
    tr: 'En az iki harf yazın. Arama büyük/küçük harfe ve şapkalı harflere duyarsızdır.',
  },

  // ---- Okuyucu --------------------------------------------------------------------
  readingLang: { ind: 'Bahasa bacaan', tr: 'Okuma dili' },
  modeDual: { ind: 'Berdampingan', tr: 'Yan yana' },
  modeDualTitle: { ind: 'Indonesia dan Turki berdampingan (3)', tr: 'Endonezyaca ve Türkçe yan yana (3)' },
  noIndYet: { ind: 'Terjemahan Indonesia buku ini belum ditambahkan.', tr: 'Bu kitabın Endonezyaca çevirisi henüz eklenmemiş.' },
  endOfBook: { ind: 'Akhir buku', tr: 'Kitabın sonu' },
  backToStart: { ind: 'Kembali ke awal', tr: 'Başa dön' },
  noPagesYet: { ind: 'Halaman untuk buku ini belum ditambahkan.', tr: 'Bu kitaba henüz sayfa eklenmemiş.' },
  back: { ind: 'Kembali', tr: 'Geri' },
  searchInBookKey: { ind: 'Cari di buku (/)', tr: 'Kitapta ara (/)' },
  tocKey: { ind: 'Daftar isi (i)', tr: 'İçindekiler (i)' },
  viewSettings: { ind: 'Pengaturan tampilan', tr: 'Görünüm ayarları' },
  fullscreenKey: { ind: 'Layar penuh (f)', tr: 'Tam ekran (f)' },
  fullscreen: { ind: 'Layar penuh', tr: 'Tam ekran' },
  page: { ind: 'Halaman', tr: 'Sayfa' },
  pct: { ind: '{pct}%', tr: '%{pct}' },
  removeHighlight: { ind: 'Hapus sorotan', tr: 'Vurguyu kaldır' },
  noTrText: { ind: 'Halaman ini tidak memiliki teks Turki.', tr: 'Bu sayfanın Türkçe metni yok.' },
  noIndText: { ind: 'Terjemahan Indonesia halaman ini belum ditambahkan.', tr: 'Bu sayfanın Endonezyaca çevirisi henüz eklenmedi.' },
  fallbackTr: { ind: 'terjemahan belum ditambahkan · Turki', tr: 'çevirisi eklenmedi · Türkçe' },
  fallbackInd: { ind: 'tanpa teks Turki · Indonesia', tr: 'Türkçesi yok · Endonezyaca' },
  mealClick: { ind: 'Klik untuk melihat artinya', tr: 'Meali için tıklayın' },

  // ---- Görünüm ayarları ------------------------------------------------------------
  appearance: { ind: 'Tampilan', tr: 'Görünüm' },
  themeNameLight: { ind: 'Terang', tr: 'Açık' },
  themeNameSepia: { ind: 'Sepia', tr: 'Sepya' },
  themeNameDark: { ind: 'Gelap', tr: 'Koyu' },
  themeNameBlack: { ind: 'Hitam', tr: 'Siyah' },
  fontSize: { ind: 'Ukuran huruf', tr: 'Yazı boyutu' },
  smaller: { ind: 'Perkecil', tr: 'Küçült' },
  larger: { ind: 'Perbesar', tr: 'Büyüt' },
  lineHeight: { ind: 'Jarak baris', tr: 'Satır aralığı' },
  font: { ind: 'Jenis huruf', tr: 'Yazı tipi' },
  fontSerif: { ind: 'Buku', tr: 'Kitap' },
  fontSans: { ind: 'Polos', tr: 'Düz' },
  textWidth: { ind: 'Lebar teks', tr: 'Metin genişliği' },
  sidePad: { ind: 'Jarak tepi', tr: 'Kenar boşluğu' },
  widthEdge: { ind: 'Penuh', tr: 'Tam' },
  widthFull: { ind: 'Lebar', tr: 'Geniş' },
  widthWide: { ind: 'Sedang', tr: 'Orta' },
  widthMedium: { ind: 'Sempit', tr: 'Dar' },
  align: { ind: 'Perataan', tr: 'Hizalama' },
  alignJustify: { ind: 'Rata kiri-kanan', tr: 'Yasla' },
  alignLeft: { ind: 'Rata kiri', tr: 'Sola' },
  mealInline: {
    ind: 'Tampilkan arti teks Arab secara langsung (jika dimatikan, arti muncul saat teks Arab diklik)',
    tr: 'Mealleri açık yaz (kapalıyken Arapça ibareye tıklayınca görünür)',
  },
  showPageNo: { ind: 'Tampilkan nomor halaman', tr: 'Sayfa numaralarını göster' },
  pageTurn: {
    ind: 'Balik halaman (dengan menyentuh sisi kanan atau kiri layar)',
    tr: 'Sayfa çevirme (ekranın sağına ya da soluna dokununca)',
  },
  turnHint: {
    ind: 'Sentuh sisi kanan layar untuk halaman berikutnya, sisi kiri untuk kembali',
    tr: 'Sayfayı çevirmek için ekranın sağına, geri dönmek için soluna dokunun',
  },
  // Gelişmiş görünüm ayarları
  advanced: { ind: 'Pengaturan lanjutan', tr: 'Gelişmiş ayarlar' },
  colorsForTheme: {
    ind: 'Warna disimpan untuk tema “{theme}”.',
    tr: 'Renkler «{theme}» teması için kaydedilir.',
  },
  secPage: { ind: 'Halaman', tr: 'Sayfa' },
  secText: { ind: 'Warna teks', tr: 'Metin renkleri' },
  secLatin: { ind: 'Huruf Latin', tr: 'Latin yazı' },
  secArabic: { ind: 'Huruf Arab', tr: 'Arapça hat' },
  colorBg: { ind: 'Warna latar', tr: 'Zemin rengi' },
  colorText: { ind: 'Warna teks', tr: 'Yazı rengi' },
  colorHead: { ind: 'Warna judul', tr: 'Başlık rengi' },
  colorAr: { ind: 'Warna teks Arab', tr: 'Hat rengi' },
  arSize: { ind: 'Ukuran teks Arab', tr: 'Hat boyutu' },
  paletteNeutral: { ind: 'Netral', tr: 'Nötr' },
  paletteWarm: { ind: 'Hangat', tr: 'Sıcak' },
  paletteGreen: { ind: 'Hijau', tr: 'Yeşil' },
  paletteBlue: { ind: 'Biru', tr: 'Mavi' },
  fontSystem: { ind: 'Sistem', tr: 'Sistem' },
  previewHead: { ind: 'Kalimat Pertama', tr: 'Birinci Söz' },
  customColor: { ind: 'Warna lain', tr: 'Başka renk' },
  themeDefault: { ind: 'Bawaan tema', tr: 'Temanınki' },
  resetAdvanced: { ind: 'Kembalikan ke bawaan', tr: 'Varsayılana döndür' },
  previewText: {
    ind: 'Beginilah tampilan teks dengan jenis huruf dan warna pilihan Anda.',
    tr: 'Bu yazı, seçtiğiniz yazı tipi ve renklerle böyle görünür.',
  },

  // ---- Yer imleri ve notlar ------------------------------------------------
  tabSearch: { ind: 'Cari', tr: 'Ara' },
  tabNotes: { ind: 'Catatan saya', tr: 'Notlarım' },
  notesCount: { ind: '{n} catatan dan penanda', tr: '{n} not ve yer imi' },
  notesHint: { ind: 'Penanda, sorotan, dan catatan Anda', tr: 'Yer imleriniz, işaretledikleriniz ve notlarınız' },
  bookmark: { ind: 'Penanda', tr: 'Yer imi' },
  bookmarks: { ind: 'Penanda', tr: 'Yer imleri' },
  bookmarkAdd: { ind: 'Pasang penanda di sini', tr: 'Buraya yer imi koy' },
  bookmarkRemove: { ind: 'Hapus penanda', tr: 'Yer imini kaldır' },
  bookmarkAdded: { ind: 'Penanda dipasang', tr: 'Yer imi kondu' },
  bookmarkRemoved: { ind: 'Penanda dihapus', tr: 'Yer imi kaldırıldı' },
  highlights: { ind: 'Sorotan', tr: 'İşaretlenenler' },
  note: { ind: 'Catatan', tr: 'Not' },
  addNote: { ind: 'Tulis catatan', tr: 'Not yaz' },
  editNote: { ind: 'Ubah catatan', tr: 'Notu düzenle' },
  notePlaceholder: { ind: 'Catatan Anda tentang bagian ini…', tr: 'Bu yer hakkındaki notunuz…' },
  done: { ind: 'Selesai', tr: 'Tamam' },
  remove: { ind: 'Hapus', tr: 'Sil' },
  removed: { ind: 'Dihapus', tr: 'Silindi' },
  undo: { ind: 'Urungkan', tr: 'Geri al' },
  copy: { ind: 'Salin', tr: 'Kopyala' },
  copied: { ind: 'Disalin', tr: 'Kopyalandı' },
  share: { ind: 'Bagikan', tr: 'Paylaş' },
  shareAsText: { ind: 'Sebagai teks', tr: 'Yazı olarak' },
  shareAsImage: { ind: 'Sebagai gambar', tr: 'Resim olarak' },
  shareAll: { ind: 'Bagikan semua', tr: 'Tümünü paylaş' },
  shareFailed: { ind: 'Gagal membagikan.', tr: 'Paylaşılamadı.' },
  imageSaved: { ind: 'Gambar diunduh', tr: 'Resim indirildi' },
  cardStyle: { ind: 'Gaya kartu', tr: 'Kart biçimi' },
  hlYellow: { ind: 'Kuning', tr: 'Sarı' },
  hlGreen: { ind: 'Hijau', tr: 'Yeşil' },
  hlBlue: { ind: 'Biru', tr: 'Mavi' },
  hlPink: { ind: 'Merah muda', tr: 'Pembe' },
  notesEmptyTitle: { ind: 'Belum ada catatan', tr: 'Henüz not yok' },
  notesEmpty: {
    ind: 'Tekan lama sebuah kata saat membaca: Anda dapat menyorotnya dengan warna, menulis catatan, atau membagikannya. Pasang penanda dengan tombol pita di atas.',
    tr: 'Okurken bir kelimeye basılı tutun: yeri renkle işaretleyebilir, not yazabilir ya da paylaşabilirsiniz. Yer imini üstteki şerit düğmesiyle koyun.',
  },
  bookmarksEmpty: {
    ind: 'Belum ada penanda di buku ini. Pasang dengan tombol pita di atas.',
    tr: 'Bu kitapta yer imi yok. Üstteki şerit düğmesiyle koyabilirsiniz.',
  },
  highlightsEmpty: {
    ind: 'Belum ada sorotan di buku ini. Tekan lama sebuah kata untuk menyorotnya.',
    tr: 'Bu kitapta not yok. Bir kelimeye basılı tutup yeri işaretleyin.',
  },
  notesPrivate: {
    ind: 'Catatan Anda hanya disimpan di perangkat ini. Untuk mencadangkannya, kirimkan kepada diri sendiri lewat “Bagikan semua”.',
    tr: 'Notlarınız yalnızca bu cihazda saklanır. Yedeklemek için «Tümünü paylaş» ile kendinize gönderin.',
  },
};

export function translate(lang, key, vars) {
  const entry = STR[key];
  let text = entry ? entry[lang] ?? entry.ind : key;
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, v);
  return text;
}

const uiOf = (settings) => (settings.ui === 'tr' ? 'tr' : 'ind');

// Bileşen dışında (ör. api.js) o anki arayüz dili
export const currentLang = () => uiOf(getSettings());
export const tNow = (key, vars) => translate(currentLang(), key, vars);

// const t = useT();  t('toc')  ·  t.lang -> 'ind' | 'tr'
export function useT() {
  const [settings] = useSettings();
  const lang = uiOf(settings);
  return useMemo(() => Object.assign((key, vars) => translate(lang, key, vars), { lang }), [lang]);
}

// Kitabın / başlığın / PDF'in o dildeki adı (Endonezyacası yoksa Türkçesi)
// Kitaba tıklayınca doğrudan okuyucu açılır (ara kitap sayfası yok): sitenin dili Endonezyaca ise
// Endonezyaca, Türkçe ise Türkçe okunur. Endonezyacası hiç olmayan kitap Türkçe açılır.
export const readUrl = (code, lang, hasInd = true) => `/oku/${code}?dil=${lang === 'ind' && hasInd ? 'ind' : 'tr'}`;

// Yazarın Endonezyaca adı (veritabanında Türkçesi durur)
const AUTHOR_IND = 'Badiuzzaman Said Nursi';
export const authorIn = (item, lang) =>
  lang === 'ind' && /said\s+nurs/i.test(item.author || '') ? AUTHOR_IND : item.author;

export const titleIn = (item, lang) => (lang === 'ind' && item.titleInd ? item.titleInd : item.title);
// Öteki dildeki adı; aynıysa boş (ikinci satırda gösterilir)
export function otherTitle(item, lang) {
  const main = titleIn(item, lang);
  const other = lang === 'ind' ? item.title : item.titleInd;
  return other && other !== main ? other : '';
}
export const descriptionIn = (item, lang) =>
  lang === 'ind' ? item.descriptionInd || item.description : item.description || item.descriptionInd;

// Çeviri nüshasının okuyucuya görünen adı
export const editionLabel = (e, lang) =>
  (lang === 'ind' ? e.labelInd : e.labelTr) || translate(lang, 'editionMain');

// PDF'in dili
export const pdfLangLabel = (lang, id) => translate(lang, id === 'tr' ? 'langTr' : id === 'iki' ? 'langBoth' : 'langInd');
