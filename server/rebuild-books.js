// Kitapları veritabanından silip risale_kutuphanesi/ klasöründen yeniden ekler ve çevirilerini
// endonezyaca_ceviri/ klasöründen aktarır. Kitapların baskısı ya da sayfa düzeni değiştiğinde kullanılır.
//
//   npm run kitap-yenile -- --kucuk          -> bütün küçük kitaplar (listeden çıkanlar da silinir)
//   npm run kitap-yenile -- ramazan hasir    -> yalnızca seçilen kitaplar
//
// DİKKAT: silinen kitapların panelden yapılan düzeltmeleri, çeviri nüshaları, kapak resmi ve
// İçindekiler düzenlemeleri de silinir; bağlı PDF'ler kitapsız kalır. Önce kendiliğinden yedek alınır.
import fs from 'node:fs';
import path from 'node:path';
import { backup } from 'node:sqlite';
import { DATA_DIR, KUTUPHANE_DIR } from './env.js';
import { db } from './db.js';
import { seedLibrary } from './seed.js';
import { importTranslationFolder, summarize } from './lib/folder-import.js';
import { fillIndonesianTitles, summarizeTitles } from './lib/titles.js';
import { removeCover } from './lib/covers.js';
import { importAllCovers, summarizeCovers } from './lib/cover-import.js';

const args = process.argv.slice(2);
const allSmall = args.includes('--kucuk');
const codes = args.filter((a) => !a.startsWith('--'));
if (!allSmall && !codes.length) {
  console.log('Kullanım:  npm run kitap-yenile -- --kucuk   ya da   npm run kitap-yenile -- kod1 kod2');
  process.exit(1);
}

const targets = db
  .prepare('SELECT id, code, title, cover, cover_w, cover_ind, cover_ind_w, grp FROM books ORDER BY sort, id')
  .all()
  .filter((b) => (allSmall && b.grp === 'kucuk') || codes.includes(b.code));
const unknown = codes.filter((c) => !targets.some((b) => b.code === c));
if (unknown.length) console.log(`Veritabanında olmayan kod(lar): ${unknown.join(', ')} (yalnızca eklenecek)`);

// Yedek
const d = new Date();
const p = (n) => String(n).padStart(2, '0');
const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
const dir = path.join(DATA_DIR, 'yedek');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `kitap-yenile-${stamp}.db`);
await backup(db, file);
console.log(`Yedek alındı: ${file}`);

// Silme
const del = db.prepare('DELETE FROM books WHERE id = ?');
for (const b of targets) {
  del.run(b.id);
  removeCover(b.cover, b.cover_w);
  removeCover(b.cover_ind, b.cover_ind_w);
}
console.log(`${targets.length} kitap silindi${targets.length ? `: ${targets.map((b) => b.code).join(', ')}` : ''}.`);

// Yeniden ekleme (yalnızca veritabanında olmayan kitaplar eklenir)
const listed = JSON.parse(fs.readFileSync(path.join(KUTUPHANE_DIR, 'kitaplar.json'), 'utf8'));
const exists = db.prepare('SELECT 1 FROM books WHERE code = ?');
const fresh = listed.map((b) => b.kod).filter((c) => !exists.get(c));
console.log('Kitaplar ekleniyor…');
const added = seedLibrary();
console.log(`${added} kitap eklendi.`);

// Çeviriler ve Endonezyaca adlar
if (fresh.length) {
  console.log('Çeviriler aktarılıyor…');
  console.log(summarize(importTranslationFolder({ only: fresh })).join('\n'));
}
console.log(`Adlar ve fihrist: ${summarizeTitles(fillIndonesianTitles())}`);
// Yeniden eklenen kitapların kapakları (risale_kutuphanesi/kapaklar/ klasöründen)
if (fresh.length) console.log(`Kapaklar:\n${summarizeCovers(await importAllCovers({ only: fresh })).join('\n')}`);
