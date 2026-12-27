// risale_kutuphanesi klasöründeki kitapları veritabanına aktarır.
// Yalnızca veritabanında OLMAYAN kitapları ekler; mevcut kitaplara ve çevirilere dokunmaz.
//
// Kitaplar buyuk_kitaplar/ ve kucuk_kitaplar/ klasörlerine ayrılmıştır; kitaplar.json'daki
// "grup" (buyuk | kucuk) kitaplıktaki bölümü, "klasor" kitabın yolunu, "sira" sırasını verir.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KUTUPHANE_DIR } from './env.js';
import { db, tx, savePage, BIG_BOOK_CODES } from './db.js';
import { fillIndonesianTitles, summarizeTitles } from './lib/titles.js';

const COLORS = [
  '#7a1f2b', '#0f5c4e', '#1f3f6e', '#6b3d12', '#4a2a6a', '#14575f', '#7a3a12',
  '#2f4a1e', '#5a1f45', '#253858', '#6e2a1a', '#1c5a3c', '#3d3270', '#73501a',
  '#0f4c5c', '#5c2434', '#2d5a27', '#44355b', '#8a4b16', '#1b4965', '#5f3a2a',
];

const stripEnd = (s) => s.trim().replace(/[\s:.]+$/u, '');

// Kaynak sitede bazı sayfaların sonuna "#sayfa91" işaretiyle bir sonraki sayfanın metni de eklenmiş;
// işaret ve sonrası atılır (o metin zaten sonraki sayfada var).
const NEXT_PAGE_MARK = /\s*#sayfa\d+[\s\S]*$/;
// Kaynak sitede bazı başlıkların sonunda sayfa içi yer işareti vardır ("1.Mertebe@Bu âyet-i"); atılır.
const cleanTitle = (s) => String(s || '').split('@')[0].trim() || String(s || '');
const cleanSection = (s) => String(s || '').split(' > ').map(cleanTitle).join(' > ');
const cleanSource = (s) => String(s || '').replace(NEXT_PAGE_MARK, '').trim();

// Daha önce aktarılmış kitaplardaki aynı kaynak hatasını düzeltir (çevirilere dokunmaz).
export function repairSourceGlitches({ log = console.log } = {}) {
  const rows = db
    .prepare("SELECT p.book_id, p.no, p.section, p.tr, b.title FROM pages p JOIN books b ON b.id = p.book_id WHERE p.tr LIKE '%#sayfa%'")
    .all();
  let fixed = 0;
  for (const r of rows) {
    const clean = cleanSource(r.tr);
    if (clean === r.tr) continue;
    savePage(r.book_id, r.no, { section: r.section, tr: clean });
    log(`  ~ ${r.title}, s. ${r.no}: sonraki sayfadan tekrarlanan metin çıkarıldı`);
    fixed++;
  }
  return fixed;
}

// Sayfada tek başına paragraf olarak duran başlıkları "# Başlık" biçimine çevirir.
function markHeadings(text, starts, levelOf) {
  if (!starts?.length) return text;
  const paras = text.split(/\n[ \t]*\n+/);
  let from = 0;
  for (const title of starts) {
    const want = stripEnd(cleanTitle(title));
    for (let i = from; i < paras.length; i++) {
      const p = paras[i].trim();
      if (p.length <= want.length + 3 && !p.startsWith('#') && stripEnd(p) === want) {
        const lvl = Math.min(levelOf(title), 2) + 1;
        paras[i] = '#'.repeat(lvl) + ' ' + p;
        from = i + 1;
        break;
      }
    }
  }
  return paras.join('\n\n');
}

export function seedLibrary({ log = console.log } = {}) {
  const indexFile = path.join(KUTUPHANE_DIR, 'kitaplar.json');
  if (!fs.existsSync(indexFile)) {
    log(`Kitap klasörü bulunamadı (${KUTUPHANE_DIR}); başlangıç kitapları yüklenmedi.`);
    return 0;
  }
  const books = JSON.parse(fs.readFileSync(indexFile, 'utf8'));
  const exists = db.prepare('SELECT 1 FROM books WHERE code = ?');
  const insBook = db.prepare(
    'INSERT INTO books (code, title, author, color, sort, grp) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const insToc = db.prepare(
    'INSERT INTO toc (book_id, pos, title, page, level) VALUES (?, ?, ?, ?, ?)',
  );
  let added = 0;

  // Eklenecek kitabın sırasını (sira * 10), kütüphanedeki numarası sonradan değişmiş eski bir kitap
  // tutuyorsa o kitap kendi yeni sırasına alınır (ör. 22 -> 41 olan Ramazan kitabı).
  const listedSort = new Map(books.map((b) => [b.kod, b.sira * 10]));
  const atSort = db.prepare('SELECT id, code, title FROM books WHERE sort = ?');
  const setSort = db.prepare('UPDATE books SET sort = ? WHERE id = ?');
  const freeSlot = (sort) => {
    for (const row of atSort.all(sort)) {
      const own = listedSort.get(row.code);
      if (!own || own === sort) continue;
      setSort.run(own, row.id);
      log(`  ~ ${row.title}: sırası kütüphanedeki yerine göre güncellendi`);
    }
  };

  for (const b of books) {
    if (exists.get(b.kod)) continue;
    const dir = path.join(KUTUPHANE_DIR, b.klasor);
    const jsonl = path.join(dir, `${b.kod}.jsonl`);
    if (!fs.existsSync(jsonl)) {
      log(`  ! ${b.ad}: ${jsonl} yok, atlandı`);
      continue;
    }
    const pages = fs
      .readFileSync(jsonl, 'utf8')
      .split('\n')
      .filter((l) => l.trim())
      .map((l) => JSON.parse(l));
    const tocFile = path.join(dir, 'fihrist.json');
    const toc = fs.existsSync(tocFile) ? JSON.parse(fs.readFileSync(tocFile, 'utf8')) : [];
    const levels = new Map(toc.map((t) => [`${t.sayfa}|${t.baslik}`, t.seviye]));

    // Bölüm, kitabın bulunduğu klasörden gelir (eski kitaplar.json'da "grup" yoksa bilinen listeden).
    const group = ['buyuk', 'kucuk'].includes(b.grup) ? b.grup : BIG_BOOK_CODES.includes(b.kod) ? 'buyuk' : 'kucuk';

    tx(() => {
      freeSlot(b.sira * 10);
      const { lastInsertRowid } = insBook.run(
        b.kod,
        b.ad,
        'Bediüzzaman Said Nursî',
        COLORS[(b.sira - 1) % COLORS.length],
        b.sira * 10,
        group,
      );
      const bookId = Number(lastInsertRowid);
      let count = 0;
      pages.forEach((p, i) => {
        const text = cleanSource(p.metin);
        if (!text) return; // baskıdaki boş sayfa
        // Kaynak sitede art arda yinelenen kapak sayfaları: yalnızca sonuncusu alınır.
        if (pages[i + 1] && cleanSource(pages[i + 1].metin) === text) return;
        const marked = markHeadings(text, p.bu_sayfada_baslayan, (t) => levels.get(`${p.sayfa}|${t}`) ?? 0);
        savePage(bookId, p.sayfa, { section: cleanSection(p.bolum), tr: marked });
        count++;
      });
      toc.forEach((t, i) => insToc.run(bookId, i, cleanTitle(t.baslik), t.sayfa, t.seviye || 0));
      log(`  + ${b.ad}: ${count} sayfa, ${toc.length} başlık`);
    });
    added++;
  }
  return added;
}

// Doğrudan çalıştırıldığında: npm run seed
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log('Kitaplar aktarılıyor…');
  const n = seedLibrary();
  console.log(n ? `${n} kitap eklendi.` : 'Eklenecek yeni kitap yok.');
  console.log(`Adlar ve fihrist: ${summarizeTitles(fillIndonesianTitles())}`);
  const fixed = repairSourceGlitches();
  if (fixed) console.log(`${fixed} sayfada kaynak hatası düzeltildi.`);
}
