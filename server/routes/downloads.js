// İndirilebilir PDF'ler: herkese açık liste / dosya uçları ve yönetim uçları.
import fs from 'node:fs';
import { Router } from 'express';
import { db } from '../db.js';
import { currentAdmin } from '../auth.js';
import { PDF_MAX_MB } from '../env.js';
import {
  DOWNLOAD_LANGS, listDownloads, getDownload, downloadDto, downloadName, contentDisposition, storedPath,
  receivePdf, removeStored, titleFromFilename, nextSort, httpError,
} from '../lib/downloads.js';
import { addCoverRoutes, removeCover } from '../lib/covers.js';

// ---- Herkese açık ----------------------------------------------------------------

export const publicDownloads = Router();

publicDownloads.get('/downloads', (req, res) => {
  res.json(listDownloads({ publishedOnly: true }).map((d) => downloadDto(d)));
});

// Dosyanın kendisi. Adresin sonundaki ad yalnızca tarayıcıda güzel görünsün diyedir.
//   ?goster=1  -> tarayıcıda açılır (indirme sayılmaz)
publicDownloads.get('/downloads/:id/dosya/:name', (req, res, next) => {
  const d = getDownload(req.params.id);
  // Yayında olmayan PDF'i yalnızca yönetici görebilir (ön izleme).
  if (!d || (!d.published && !currentAdmin(req))) return res.status(404).json({ error: 'PDF bulunamadı.' });
  const file = storedPath(d);
  if (!fs.existsSync(file)) return res.status(404).json({ error: 'Dosya sunucuda bulunamadı.' });

  const inline = req.query.goster === '1';
  const range = req.headers.range;
  // Parça parça indirmelerde yalnızca ilk parça sayılır.
  if (req.method === 'GET' && !inline && (!range || /^bytes=0-/.test(range))) {
    db.prepare('UPDATE downloads SET hits = hits + 1 WHERE id = ?').run(d.id);
  }
  res.sendFile(
    file,
    {
      dotfiles: 'allow',
      cacheControl: false,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': contentDisposition(downloadName(d), inline),
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      },
    },
    (err) => {
      if (err && !res.headersSent) next(err);
    },
  );
});

// ---- Yönetim (requireAdmin'den sonra bağlanır) --------------------------------------

export const adminDownloads = Router();

const bad = (msg) => httpError(400, msg);

const mustGet = (id) => {
  const d = getDownload(id);
  if (!d) throw httpError(404, 'PDF bulunamadı.');
  return d;
};

function fields(body, cur) {
  const str = (key, col, max) => (body[key] !== undefined ? String(body[key] ?? '').trim().slice(0, max) : cur[col]);
  const title = str('title', 'title', 200);
  if (!title) throw bad('Başlık boş olamaz.');
  const lang = body.lang !== undefined ? String(body.lang) : cur.lang;
  if (!DOWNLOAD_LANGS[lang]) throw bad('Geçersiz dil.');
  const color = str('color', 'color', 7);
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw bad('Renk #rrggbb biçiminde olmalı.');

  let pages = cur.pages;
  if (body.pages !== undefined) {
    if (body.pages === null || body.pages === '') pages = null;
    else {
      pages = Number(body.pages);
      if (!Number.isInteger(pages) || pages < 1 || pages > 100_000) throw bad('Sayfa sayısı geçersiz.');
    }
  }
  let bookId = cur.book_id;
  if (body.bookId !== undefined) {
    if (body.bookId === null || body.bookId === '') bookId = null;
    else {
      bookId = Number(body.bookId);
      if (!db.prepare('SELECT 1 FROM books WHERE id = ?').get(bookId)) throw bad('Bağlanacak kitap bulunamadı.');
    }
  }
  return {
    title,
    title_ind: str('titleInd', 'title_ind', 200),
    author: str('author', 'author', 200),
    description: str('description', 'description', 4000),
    description_ind: str('descriptionInd', 'description_ind', 4000),
    lang,
    color,
    pages,
    book_id: bookId,
    sort: body.sort !== undefined ? Number(body.sort) || 0 : cur.sort,
    published: body.published !== undefined ? (body.published ? 1 : 0) : cur.published,
  };
}

adminDownloads.get('/', (req, res) => {
  res.json({ maxMb: PDF_MAX_MB, items: listDownloads().map((d) => downloadDto(d, { admin: true })) });
});

// Yeni PDF: gövde dosyanın kendisidir; dosya adı X-File-Name başlığında gelir.
// Kayıt taslak olarak açılır; bilgileri doldurulup kaydedilince yayına alınır.
adminDownloads.post('/', async (req, res) => {
  const stored = await receivePdf(req);
  let name = '';
  try {
    name = decodeURIComponent(String(req.headers['x-file-name'] || ''));
  } catch {
    /* geçersiz kodlama: ad kullanılmaz */
  }
  try {
    const { lastInsertRowid } = db
      .prepare('INSERT INTO downloads (title, file, size, pages, sort, published) VALUES (?, ?, ?, ?, ?, 0)')
      .run(titleFromFilename(name), stored.file, stored.size, stored.pages, nextSort());
    res.status(201).json(downloadDto(getDownload(lastInsertRowid), { admin: true }));
  } catch (e) {
    removeStored(stored.file);
    throw e;
  }
});

adminDownloads.get('/:id', (req, res) => {
  res.json({ ...downloadDto(mustGet(req.params.id), { admin: true }), maxMb: PDF_MAX_MB });
});

adminDownloads.put('/:id', (req, res) => {
  const cur = mustGet(req.params.id);
  const f = fields(req.body || {}, cur);
  db.prepare(
    `UPDATE downloads SET title = ?, title_ind = ?, author = ?, description = ?, description_ind = ?, lang = ?, color = ?, pages = ?,
       book_id = ?, sort = ?, published = ?, updated_at = datetime('now') WHERE id = ?`,
  ).run(f.title, f.title_ind, f.author, f.description, f.description_ind, f.lang, f.color, f.pages, f.book_id, f.sort, f.published, cur.id);
  res.json(downloadDto(getDownload(cur.id), { admin: true }));
});

// Dosyayı değiştirir (ör. düzeltilmiş baskı). Başlık ve diğer bilgiler aynı kalır.
adminDownloads.put('/:id/file', async (req, res) => {
  const cur = mustGet(req.params.id);
  const stored = await receivePdf(req);
  try {
    // seed boşaltılır: dosyası panelden değiştirilen kayıt artık pdf_kitaplar/ klasörünü izlemez.
    db.prepare(
      `UPDATE downloads SET file = ?, size = ?, pages = COALESCE(?, pages), seed = '', updated_at = datetime('now') WHERE id = ?`,
    ).run(stored.file, stored.size, stored.pages, cur.id);
  } catch (e) {
    removeStored(stored.file);
    throw e;
  }
  removeStored(cur.file);
  res.json(downloadDto(getDownload(cur.id), { admin: true }));
});

// Kapak resmi: PUT /:id/cover (gövde resmin kendisi), DELETE /:id/cover
addCoverRoutes(adminDownloads, {
  base: '/:id',
  table: 'downloads',
  find: mustGet,
  reply: (id) => downloadDto(getDownload(id), { admin: true }),
  db,
});

adminDownloads.delete('/:id', (req, res) => {
  const cur = mustGet(req.params.id);
  db.prepare('DELETE FROM downloads WHERE id = ?').run(cur.id);
  removeStored(cur.file);
  removeCover(cur.cover, cur.cover_w);
  res.json({ ok: true });
});
