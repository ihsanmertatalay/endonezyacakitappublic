// endonezyaca_ceviri/ klasöründeki çevirileri aktarır. Bir kitabın çevirisi iki biçimde durabilir:
//   NN_kod/<kod>_ind.jsonl       -> her satır bir sayfa: {"sayfa": 5, "metin": "…"}
//   NN_kod/sayfalar/0005.txt    -> her dosya bir sayfa (aynı sayfa ikisinde de varsa bu geçerlidir)
import fs from 'node:fs';
import path from 'node:path';
import { CEVIRI_DIR, KUTUPHANE_DIR } from '../env.js';
import {
  db, tx, savePage, touchBook, cleanText, defaultEditionId, getEdition, editionTexts, originalEditionId, forceOriginalText,
  setIndText, ensureCodedEdition,
} from '../db.js';
import { completeTranslation } from './translation.js';

const HEADER_RULE = '-'.repeat(40);

// Klasör adı -> kitap kodu ("01_sozler" -> "sozler"); kitaplar.json varsa oradan.
// (kitaplar.json'da klasör "buyuk_kitaplar/01_sozler" biçimindedir; çeviri klasöründe yalnızca son parça kullanılır.)
function folderCodes() {
  const map = new Map();
  try {
    for (const k of JSON.parse(fs.readFileSync(path.join(KUTUPHANE_DIR, 'kitaplar.json'), 'utf8'))) {
      map.set(path.basename(String(k.klasor)), k.kod);
    }
  } catch {
    /* kitaplar.json yoksa klasör adından çıkarılır */
  }
  return map;
}

// Kitap klasörleri çeviri klasörünün buyuk_kitaplar/ ve kucuk_kitaplar/ alt klasörlerindedir
// (eski düzendeki gibi doğrudan çeviri klasöründe duran NN_kod klasörleri de okunur).
const GROUP_DIRS = ['buyuk_kitaplar', 'kucuk_kitaplar'];

function bookFolders(dir) {
  const list = [];
  for (const base of [dir, ...GROUP_DIRS.map((g) => path.join(dir, g))]) {
    if (!fs.existsSync(base)) continue;
    for (const name of fs.readdirSync(base)) {
      if (!/^\d+_/.test(name)) continue;
      const folder = path.join(base, name);
      if (jsonlFiles(folder).length || fs.existsSync(path.join(folder, 'sayfalar'))) list.push({ name, folder });
    }
  }
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

const jsonlFiles = (folder) => fs.readdirSync(folder).filter((f) => /_ind\.jsonl$/i.test(f)).sort();

// Klasördeki çeviriler: [[sayfa no, metin], …], sayfa sırasıyla
function readPages(folder) {
  const pages = new Map();
  for (const f of jsonlFiles(folder)) {
    fs.readFileSync(path.join(folder, f), 'utf8').split(/\r?\n/).forEach((line, i) => {
      if (!line.trim()) return;
      let r;
      try {
        r = JSON.parse(line);
      } catch {
        throw new Error(`${f}: ${i + 1}. satır geçerli bir JSON değil.`);
      }
      const no = Number(r.sayfa);
      if (Number.isInteger(no) && no > 0) pages.set(no, String(r.metin ?? ''));
    });
  }
  const pagesDir = path.join(folder, 'sayfalar');
  if (fs.existsSync(pagesDir)) {
    for (const f of fs.readdirSync(pagesDir).filter((x) => /^\d+\.txt$/.test(x))) {
      pages.set(parseInt(f, 10), fs.readFileSync(path.join(pagesDir, f), 'utf8'));
    }
  }
  return [...pages].sort((a, b) => a[0] - b[0]);
}

// İkinci nüshalar: <çeviri klasörü>/_nushalar/<kod>/ altında, ana klasörle aynı düzende durur
// (kucuk_kitaplar/45_ramazan/sayfalar/0005.txt). Yanındaki nusha.json nüshayı tanımlar:
//   { "ad": "Sade Endonezyaca",                       -> panelde görünen ad
//     "okuyucuAdi": { "ind": "…", "tr": "…" },       -> okuyucunun gördüğü ad
//     "okuyucuSecebilir": true,                      -> kitap sayfasında seçenek olarak çıkar
//     "varsayilanNushaAdi": { "ind": "…", "tr": "…" } -> gösterilen (asıl) nüshanın okuyucu adı (boşsa doldurulur) }
const EDITIONS_DIR = '_nushalar';

function editionFolders(dir) {
  const base = path.join(dir, EDITIONS_DIR);
  if (!fs.existsSync(base)) return [];
  const list = [];
  for (const code of fs.readdirSync(base).sort()) {
    const sub = path.join(base, code);
    if (!/^[a-z0-9][a-z0-9_-]*$/i.test(code) || !fs.statSync(sub).isDirectory()) continue;
    let info = {};
    try {
      info = JSON.parse(fs.readFileSync(path.join(sub, 'nusha.json'), 'utf8'));
    } catch {
      /* nusha.json yoksa klasör adı kullanılır */
    }
    list.push({
      dir: sub,
      spec: {
        code,
        name: String(info.ad || code).trim().slice(0, 80),
        labelInd: String(info.okuyucuAdi?.ind || '').trim().slice(0, 80),
        labelTr: String(info.okuyucuAdi?.tr || '').trim().slice(0, 80),
        isPublic: info.okuyucuSecebilir !== false,
        defaultLabel: info.varsayilanNushaAdi || null,
      },
    });
  }
  return list;
}

// resetOriginal: dosyadaki metni kilitli "İlk yüklenen" nüshaya da yazar (yalnızca komut satırından).
// Ana klasörden sonra _nushalar/ altındaki ikinci nüshalar da aktarılır.
export function importTranslationFolder({ overwrite = false, only = null, dir = CEVIRI_DIR, resetOriginal = false } = {}) {
  if (!fs.existsSync(dir)) return { exists: false, dir, books: [] };
  const books = importPages({ overwrite, only, dir, resetOriginal });
  for (const ed of editionFolders(dir)) books.push(...importPages({ overwrite, only, dir: ed.dir, spec: ed.spec }));
  return { exists: true, dir, books };
}

// spec verilirse çeviriler o (klasörden gelen) nüshaya, verilmezse okuyucuya gösterilen nüshaya yazılır.
function importPages({ overwrite, only, dir, resetOriginal = false, spec = null }) {
  const codes = folderCodes();
  const books = [];

  for (const { name, folder } of bookFolders(dir)) {
    const m = name.match(/^\d+_(.+)$/);
    if (!m) continue;
    const code = codes.get(name) || m[1];
    if (only?.length && !only.includes(code) && !only.includes(name)) continue;
    const pages = readPages(folder);
    if (!pages.length) continue;

    const book = db.prepare('SELECT id, title FROM books WHERE code = ?').get(code);
    const stat = {
      code, folder: name, title: book?.title || null, files: pages.length, edition: spec?.name || null,
      filled: 0, updated: 0, unchanged: 0, differs: 0, empty: 0, noPage: 0, missingTags: 0, unaligned: 0, originalReset: 0,
    };
    books.push(stat);
    if (!book) continue;

    // Çeviriler okuyucuya gösterilen nüshaya (ya da klasörün nüshasına) yazılır; karşılaştırma da
    // o nüshadaki metinle yapılır.
    const edition = spec ? ensureCodedEdition(book.id, spec) : getEdition(book.id, defaultEditionId(book.id));
    const texts = editionTexts(book.id, edition.id);
    const canOverwrite = overwrite && !edition.locked; // kilitli nüshada yalnızca boş sayfalar dolar
    const existing = new Map(
      db
        .prepare('SELECT id, no, section, tr FROM pages WHERE book_id = ?')
        .all(book.id)
        .map((p) => [p.no, { ...p, ind: texts.get(p.no) || '' }]),
    );
    const origTexts = resetOriginal ? editionTexts(book.id, originalEditionId(book.id)) : null;
    const origTodo = [];
    const todo = [];
    for (const [no, content] of pages) {
      let raw = content;
      // Kaynak dosyadaki bilgi başlığı çeviriye kopyalanmışsa at.
      if (raw.includes(HEADER_RULE)) raw = raw.slice(raw.indexOf(HEADER_RULE)).replace(/^-+/, '');
      const text = cleanText(raw);
      if (!text) { stat.empty++; continue; }
      const cur = existing.get(no);
      if (!cur) { stat.noPage++; continue; }
      const done = completeTranslation(text, cur.tr);
      const final = cleanText(done.text);
      if (origTexts && (origTexts.get(no) || '') !== final) origTodo.push({ id: cur.id, ind: final });
      if (final === cur.ind) { stat.unchanged++; continue; }
      if (cur.ind && !canOverwrite) { stat.differs++; continue; }
      if (done.missingTags) stat.missingTags++;
      if (!done.aligned) stat.unaligned++;
      if (cur.ind) stat.updated++;
      else stat.filled++;
      todo.push({ no, cur, ind: final });
    }
    if (todo.length || origTodo.length) {
      tx(() => {
        for (const t of todo) {
          if (spec) setIndText(book.id, t.cur.id, edition.id, t.ind, { seedOriginal: false });
          else savePage(book.id, t.no, { section: t.cur.section, tr: t.cur.tr, ind: t.ind, indEditionId: edition.id });
        }
        for (const t of origTodo) if (forceOriginalText(book.id, t.id, t.ind)) stat.originalReset++;
        touchBook(book.id);
      });
    }
  }
  return books;
}

export function summarize(result) {
  if (!result.exists) return [`Çeviri klasörü bulunamadı: ${result.dir}`];
  const lines = [];
  for (const b of result.books) {
    if (!b.title) {
      lines.push(`  ? ${b.folder}${b.edition ? ` [${b.edition} nüshası]` : ''}: "${b.code}" kodlu kitap yok, ${b.files} sayfa atlandı`);
      continue;
    }
    const parts = [];
    if (b.filled) parts.push(`${b.filled} sayfa eklendi`);
    if (b.updated) parts.push(`${b.updated} sayfa güncellendi`);
    if (b.originalReset) parts.push(`"İlk yüklenen" nüshada ${b.originalReset} sayfa yenilendi`);
    if (b.unchanged) parts.push(`${b.unchanged} aynı`);
    if (b.differs) parts.push(`${b.differs} sayfa veritabanındakinden farklı (dokunulmadı)`);
    if (b.noPage) parts.push(`${b.noPage} çevirinin kitapta sayfası yok`);
    if (b.empty) parts.push(`${b.empty} boş sayfa`);
    if (b.missingTags) parts.push(`${b.missingTags} sayfada karşılığı olmayan ⟦A#⟧ etiketi`);
    if (b.unaligned) parts.push(`${b.unaligned} sayfada paragraf sayısı farklı`);
    lines.push(`  + ${b.title}${b.edition ? ` [${b.edition} nüshası]` : ''}: ${parts.join(', ') || 'değişiklik yok'}`);
  }
  if (!lines.length) lines.push('  Klasörde aktarılacak çeviri dosyası bulunamadı.');
  return lines;
}
