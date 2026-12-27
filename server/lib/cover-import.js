// Kapak klasörlerindeki <kitap kodu>.webp|jpg|png dosyalarını kitapların kapak resmi yapar:
//   risale_kutuphanesi/kapaklar/     -> kapak (Türkçe; Endonezyacası olmayan kitaplarda her dilde)
//   risale_kutuphanesi/kapaklar_ind/  -> Endonezyaca kapak (yalnızca Endonezyaca arayüzde gösterilir)
//
// Varsayılan olarak yalnızca o kapağı OLMAYAN kitaplara yazılır; panelden yüklediğiniz kapaklara
// dokunulmaz. overwrite: true ile klasördeki resim, var olan kapağın yerine geçer.
// Resimler lib/covers.js'teki saveCover ile 2:3 oranına getirilir ve 160/320/480/720 genişliklerinde
// kaydedilir (aslından büyük kopya üretilmez).
import fs from 'node:fs';
import path from 'node:path';
import { KUTUPHANE_DIR } from '../env.js';
import { db } from '../db.js';
import { saveCover, removeCover } from './covers.js';

export const COVER_SRC_DIR = path.join(KUTUPHANE_DIR, 'kapaklar');
export const COVER_IND_SRC_DIR = path.join(KUTUPHANE_DIR, 'kapaklar_ind');
const EXT = /\.(webp|jpe?g|png)$/i;

// lang: 'tr' -> cover sütunu, 'ind' -> cover_ind sütunu
export async function importCoverFolder({ overwrite = false, only = null, lang = 'tr', dir } = {}) {
  const field = lang === 'ind' ? 'cover_ind' : 'cover';
  dir ||= lang === 'ind' ? COVER_IND_SRC_DIR : COVER_SRC_DIR;
  const result = { lang, exists: fs.existsSync(dir), dir, added: [], replaced: [], kept: [], unknown: [], failed: [] };
  if (!result.exists) return result;
  const find = db.prepare(`SELECT id, code, ${field} AS cur, ${field}_w AS cur_w FROM books WHERE code = ?`);
  const set = db.prepare(`UPDATE books SET ${field} = ?, ${field}_w = ?, updated_at = datetime('now') WHERE id = ?`);

  for (const file of fs.readdirSync(dir).filter((f) => EXT.test(f)).sort()) {
    const code = file.replace(EXT, '');
    if (only?.length && !only.includes(code)) continue;
    const book = find.get(code);
    if (!book) {
      result.unknown.push(code);
      continue;
    }
    if (book.cur && !overwrite) {
      result.kept.push(code);
      continue;
    }
    let saved;
    try {
      saved = await saveCover(fs.readFileSync(path.join(dir, file)));
    } catch (e) {
      result.failed.push(`${code} (${e.message})`);
      continue;
    }
    set.run(saved.key, saved.widths.join(','), book.id);
    removeCover(book.cur, book.cur_w);
    (book.cur ? result.replaced : result.added).push(code);
  }
  return result;
}

// Türkçe ve Endonezyaca kapak klasörlerinin ikisini de aktarır.
export async function importAllCovers(opts = {}) {
  return [await importCoverFolder({ ...opts, lang: 'tr' }), await importCoverFolder({ ...opts, lang: 'ind' })];
}

export function summarizeCovers(r) {
  if (Array.isArray(r)) return r.flatMap(summarizeCovers);
  const name = r.lang === 'ind' ? 'Endonezyaca kapak' : 'kapak';
  if (!r.exists) return [`  (${path.basename(r.dir)}/ klasörü yok)`];
  const lines = [];
  if (r.added.length) lines.push(`  + ${r.added.length} kitaba ${name} eklendi`);
  if (r.replaced.length) lines.push(`  ~ ${r.replaced.length} kitabın ${name.replace('kapak', 'kapağı')} yenilendi`);
  if (r.kept.length) lines.push(`  = ${r.kept.length} kitabın ${name.replace('kapak', 'kapağı')} zaten var (dokunulmadı)`);
  if (r.unknown.length) lines.push(`  ? ${path.basename(r.dir)}/: veritabanında olmayan kod(lar): ${r.unknown.join(', ')}`);
  if (r.failed.length) lines.push(`  ! ${path.basename(r.dir)}/: işlenemeyen: ${r.failed.join('; ')}`);
  if (!lines.length) lines.push(`  ${path.basename(r.dir)}/ klasöründe resim yok.`);
  return lines;
}
