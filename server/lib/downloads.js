// İndirilebilir PDF'ler: veritabanı tablosu, dosya deposu ve pdf_kitaplar/ klasöründen aktarma.
//
//   * Dosyalar server/data/pdf/ klasöründe rastgele bir adla durur; okuyucuya başlıktan üretilen
//     adla ("Sözler - Endonezyaca.pdf") indirilir.
//   * pdf_kitaplar/ klasöründeki PDF'ler sunucu açılırken bir kez eklenir (seedDownloads).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { db, tx, addColumn } from '../db.js';
import { DATA_DIR, PDF_DIR, PDF_MAX_MB } from '../env.js';
import { slugify } from '../../shared/normalize.js';
import { coverDto } from './covers.js';

export const PDF_STORE = path.join(DATA_DIR, 'pdf');
fs.mkdirSync(PDF_STORE, { recursive: true });
// Yarıda kalmış yüklemelerin artıkları
for (const f of fs.readdirSync(PDF_STORE)) {
  if (f.startsWith('.yukleniyor-')) fs.rmSync(path.join(PDF_STORE, f), { force: true });
}

const MAX_BYTES = PDF_MAX_MB * 1024 * 1024;

export const DOWNLOAD_LANGS = { ind: 'Endonezyaca', tr: 'Türkçe', iki: 'Türkçe - Endonezyaca' };
const DEFAULT_COLOR = '#0f5c4e';

db.exec(`
  CREATE TABLE IF NOT EXISTS downloads (
    id          INTEGER PRIMARY KEY,
    title       TEXT NOT NULL,
    title_ind    TEXT NOT NULL DEFAULT '',
    author      TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    lang        TEXT NOT NULL DEFAULT 'ind',
    color       TEXT NOT NULL DEFAULT '${DEFAULT_COLOR}',
    book_id     INTEGER REFERENCES books(id) ON DELETE SET NULL,
    file        TEXT NOT NULL,              -- server/data/pdf içindeki dosya adı
    size        INTEGER NOT NULL DEFAULT 0,
    pages       INTEGER,
    seed        TEXT NOT NULL DEFAULT '',   -- pdf_kitaplar/ klasöründen geldiyse oradaki dosya adı
    hits        INTEGER NOT NULL DEFAULT 0, -- indirilme sayısı
    sort        INTEGER NOT NULL DEFAULT 0,
    published   INTEGER NOT NULL DEFAULT 1,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS downloads_sort ON downloads (sort, id);

  -- pdf_kitaplar/ klasöründen daha önce aktarılmış dosyalar (panelden silinen yeniden eklenmesin)
  CREATE TABLE IF NOT EXISTS download_seeds (
    name TEXT PRIMARY KEY,
    hash TEXT NOT NULL
  );
`);

// Kendi kapak resmi (yoksa bağlı kitabın kapağı kullanılır)
addColumn('downloads', 'cover', "TEXT NOT NULL DEFAULT ''");
addColumn('downloads', 'cover_w', "TEXT NOT NULL DEFAULT ''");
addColumn('downloads', 'description_ind', "TEXT NOT NULL DEFAULT ''");

export const httpError = (status, message) => Object.assign(new Error(message), { status });

// ---- Okuma ---------------------------------------------------------------------

const SELECT = `
  SELECT d.*, b.code AS book_code, b.title AS book_title, b.published AS book_published,
    b.cover AS book_cover, b.cover_w AS book_cover_w, b.cover_ind AS book_cover_ind, b.cover_ind_w AS book_cover_ind_w
  FROM downloads d LEFT JOIN books b ON b.id = d.book_id
`;

export const listDownloads = ({ publishedOnly = false } = {}) =>
  db.prepare(`${SELECT} ${publishedOnly ? 'WHERE d.published = 1' : ''} ORDER BY d.sort, d.id`).all();

export const getDownload = (id) => db.prepare(`${SELECT} WHERE d.id = ?`).get(Number(id) || 0);

export const downloadsForBook = (bookId) =>
  db.prepare(`${SELECT} WHERE d.book_id = ? AND d.published = 1 ORDER BY d.sort, d.id`).all(bookId);

export const storedPath = (d) => path.join(PDF_STORE, path.basename(d.file));

// İndirilen dosyanın adı: "Sözler - Endonezyaca.pdf"
export function downloadName(d) {
  const base = `${d.title} - ${DOWNLOAD_LANGS[d.lang] || DOWNLOAD_LANGS.ind}`
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return `${base}.pdf`;
}

// Content-Disposition başlığı (Türkçe karakterli adlar için filename* ile birlikte).
export function contentDisposition(name, inline) {
  const ascii = `${slugify(name.replace(/\.pdf$/i, '')) || 'kitap'}.pdf`;
  const utf8 = encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}

export function downloadDto(d, { admin = false } = {}) {
  const name = downloadName(d);
  const dto = {
    id: d.id,
    title: d.title,
    titleInd: d.title_ind,
    author: d.author,
    description: d.description,
    descriptionInd: d.description_ind,
    lang: DOWNLOAD_LANGS[d.lang] ? d.lang : 'ind',
    color: d.color,
    cover: coverDto(d.cover, d.cover_w) || coverDto(d.book_cover, d.book_cover_w),
    // PDF'e özel kapak yoksa bağlı kitabın Endonezyaca kapağı (Endonezyaca arayüzde)
    coverInd: coverDto(d.cover, d.cover_w) ? null : coverDto(d.book_cover_ind, d.book_cover_ind_w),
    pages: d.pages ?? null,
    size: d.size,
    name,
    url: `/api/downloads/${d.id}/dosya/${encodeURIComponent(name)}`,
    book: d.book_code && (admin || d.book_published) ? { code: d.book_code, title: d.book_title } : null,
    updatedAt: d.updated_at,
  };
  if (admin) {
    Object.assign(dto, {
      bookId: d.book_id ?? null,
      ownCover: !!coverDto(d.cover, d.cover_w), // false: kapak bağlı kitaptan geliyor (ya da yok)
      published: !!d.published,
      sort: d.sort,
      hits: d.hits,
      fromFolder: d.seed || null,
      missing: !fs.existsSync(storedPath(d)),
    });
  }
  return dto;
}

// ---- PDF sayfa sayısı ------------------------------------------------------------
//
// Sayfa ağacının kökündeki "/Type /Pages … /Count N" değeri okunur. Yeni PDF'lerde bu sözlük
// sıkıştırılmış nesne akışlarının (ObjStm) içindedir; onlar açılıp aynı biçimde taranır.
// Bulunamazsa (ör. şifreli dosya) null döner; sayı panelden elle de girilebilir.

// "at" konumunu içeren sözlüğün ("<< … >>") metni
function dictAround(text, at) {
  let depth = 0;
  let start = -1;
  for (let i = at; i >= 1; i--) {
    if (text[i] === '>' && text[i - 1] === '>') {
      depth++;
      i--;
    } else if (text[i] === '<' && text[i - 1] === '<') {
      if (depth === 0) {
        start = i - 1;
        break;
      }
      depth--;
      i--;
    }
  }
  if (start < 0) return '';
  depth = 0;
  for (let i = start; i < text.length - 1; i++) {
    if (text[i] === '<' && text[i + 1] === '<') {
      depth++;
      i++;
    } else if (text[i] === '>' && text[i + 1] === '>') {
      depth--;
      i++;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return '';
}

function maxPagesCount(text) {
  let max = 0;
  for (const m of text.matchAll(/\/Type\s*\/Pages\b/g)) {
    let inner = dictAround(text, m.index).slice(2, -2);
    // İç sözlükler (ör. /Resources) atılır; yalnızca bu sözlüğün kendi /Count değeri kalsın.
    for (let i = 0; i < 8 && inner.includes('<<'); i++) inner = inner.replace(/<<[^<>]*>>/g, '');
    const count = Number(/\/Count\s+(\d+)/.exec(inner)?.[1]);
    if (count > max) max = count;
  }
  return max;
}

export function pdfPageCount(file) {
  try {
    const buf = fs.readFileSync(file);
    const text = buf.toString('latin1');
    let max = maxPagesCount(text);
    for (const m of text.matchAll(/\/Type\s*\/ObjStm\b/g)) {
      const dict = dictAround(text, m.index);
      if (!dict.includes('/FlateDecode')) continue;
      const open = /stream\r?\n/.exec(text.slice(m.index, m.index + 4000));
      if (!open) continue;
      const from = m.index + open.index + open[0].length;
      const len = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict);
      const to = len ? from + Number(len[1]) : text.indexOf('endstream', from);
      if (to <= from) continue;
      try {
        const out = zlib.inflateSync(buf.subarray(from, to), {
          finishFlush: zlib.constants.Z_SYNC_FLUSH,
          maxOutputLength: 64 * 1024 * 1024,
        });
        max = Math.max(max, maxPagesCount(out.toString('latin1')));
      } catch {
        /* bozuk ya da farklı sıkıştırılmış akış: atla */
      }
    }
    return max > 0 && max < 1_000_000 ? max : null;
  } catch {
    return null;
  }
}

// ---- Dosya deposu ----------------------------------------------------------------

const newStoredName = () => `${Date.now().toString(36)}-${crypto.randomBytes(5).toString('hex')}.pdf`;

export function removeStored(file) {
  if (file) fs.rmSync(path.join(PDF_STORE, path.basename(file)), { force: true });
}

function isPdf(file) {
  // "%PDF-" imzası dosyanın ilk 1024 baytı içinde olmalıdır.
  const fd = fs.openSync(file, 'r');
  try {
    const head = Buffer.alloc(1024);
    const n = fs.readSync(fd, head, 0, head.length, 0);
    return head.subarray(0, n).includes('%PDF-');
  } finally {
    fs.closeSync(fd);
  }
}

// İstek gövdesindeki (ham) PDF'i depoya yazar: { file, size, pages }
export async function receivePdf(req) {
  const tooBig = () => httpError(413, `Dosya çok büyük (en fazla ${PDF_MAX_MB} MB).`);
  if (Number(req.headers['content-length']) > MAX_BYTES) throw tooBig();

  const tmp = path.join(PDF_STORE, `.yukleniyor-${crypto.randomBytes(6).toString('hex')}`);
  let size = 0;
  const limiter = new Transform({
    transform(chunk, enc, done) {
      size += chunk.length;
      done(size > MAX_BYTES ? tooBig() : null, chunk);
    },
  });
  try {
    await pipeline(req, limiter, fs.createWriteStream(tmp));
    if (!size) throw httpError(400, 'Dosya boş ya da gönderilmedi.');
    if (!isPdf(tmp)) throw httpError(400, 'Bu dosya bir PDF değil.');
    const file = newStoredName();
    fs.renameSync(tmp, path.join(PDF_STORE, file));
    return { file, size, pages: pdfPageCount(path.join(PDF_STORE, file)) };
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    throw e.status ? e : httpError(400, 'Dosya yüklenemedi (bağlantı kesildi).');
  }
}

export const titleFromFilename = (name) =>
  String(name || '')
    .replace(/\.pdf$/i, '')
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200) || 'Adsız PDF';

export const nextSort = () => (db.prepare('SELECT MAX(sort) AS m FROM downloads').get().m || 0) + 10;

// ---- pdf_kitaplar/ klasöründen aktarma --------------------------------------------
//
// Klasördeki her PDF bir kez eklenir; bilgileri (başlık, dil, bağlı kitap) liste.json'dan alınır.
// Klasördeki dosya sonradan değişirse (ör. çevirinin yeni baskısı) sitedeki dosya da yenilenir.
// Panelden silinen ya da dosyası panelden değiştirilen kayıtlara bir daha dokunulmaz.
export function seedDownloads({ log = () => {} } = {}) {
  const result = { added: 0, updated: 0 };
  if (!fs.existsSync(PDF_DIR)) return result;

  let meta = [];
  const listFile = path.join(PDF_DIR, 'liste.json');
  if (fs.existsSync(listFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(listFile, 'utf8').replace(/^﻿/, ''));
      if (Array.isArray(parsed)) meta = parsed.filter((m) => m && typeof m.file === 'string');
    } catch (e) {
      console.warn(`pdf_kitaplar/liste.json okunamadı: ${e.message}`);
    }
  }
  const order = new Map(meta.map((m, i) => [m.file.toLowerCase(), i]));
  const rank = (f) => order.get(f.toLowerCase()) ?? Infinity;
  const files = fs
    .readdirSync(PDF_DIR)
    .filter((f) => /\.pdf$/i.test(f))
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, 'tr'));

  const seen = db.prepare('SELECT hash FROM download_seeds WHERE name = ?');
  const mark = db.prepare(
    'INSERT INTO download_seeds (name, hash) VALUES (?, ?) ON CONFLICT (name) DO UPDATE SET hash = excluded.hash',
  );

  for (const name of files) {
    const src = path.join(PDF_DIR, name);
    const hash = crypto.createHash('sha1').update(fs.readFileSync(src)).digest('hex');
    const known = seen.get(name);
    if (known?.hash === hash) continue;

    const row = known ? db.prepare('SELECT id, file FROM downloads WHERE seed = ?').get(name) : null;
    if (known && !row) {
      mark.run(name, hash); // panelden silinmiş ya da dosyası değiştirilmiş: dokunma
      continue;
    }
    if (!isPdf(src)) {
      console.warn(`pdf_kitaplar/${name} bir PDF değil; atlandı.`);
      continue;
    }
    const file = newStoredName();
    const dest = path.join(PDF_STORE, file);
    fs.copyFileSync(src, dest);
    const size = fs.statSync(dest).size;
    const pages = pdfPageCount(dest);
    try {
      tx(() => {
        if (row) {
          db.prepare(
            `UPDATE downloads SET file = ?, size = ?, pages = COALESCE(?, pages), updated_at = datetime('now') WHERE id = ?`,
          ).run(file, size, pages, row.id);
        } else {
          const m = meta[order.get(name.toLowerCase())] || {};
          const book = m.book ? db.prepare('SELECT id, color FROM books WHERE code = ?').get(String(m.book)) : null;
          const color = /^#[0-9a-fA-F]{6}$/.test(m.color || '') ? m.color : book?.color || DEFAULT_COLOR;
          db.prepare(
            `INSERT INTO downloads (title, title_ind, author, description, description_ind, lang, color, book_id, file, size, pages, seed, sort, published)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          ).run(
            String(m.title || '').trim() || titleFromFilename(name),
            String(m.titleInd || '').trim(),
            String(m.author || '').trim(),
            String(m.description || '').trim(),
            String(m.descriptionInd || '').trim(),
            DOWNLOAD_LANGS[m.lang] ? m.lang : 'ind',
            color,
            book?.id ?? null,
            file,
            size,
            Number.isInteger(m.pages) && m.pages > 0 ? m.pages : pages,
            name,
            nextSort(),
            m.published === false ? 0 : 1,
          );
        }
        mark.run(name, hash);
      });
    } catch (e) {
      fs.rmSync(dest, { force: true });
      throw e;
    }
    if (row) {
      removeStored(row.file);
      result.updated++;
      log(`  ~ ${name}: dosya yenilendi`);
    } else {
      result.added++;
      log(`  + ${name}`);
    }
  }
  return result;
}
