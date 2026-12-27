import path from 'node:path';
import { Router } from 'express';
import { db, BOOK_STATS_SQL, bookDto, readerEditions, readerEditionId } from '../db.js';
import { currentAdmin } from '../auth.js';
import { norm, longEnough } from '../../shared/normalize.js';
import { downloadsForBook, downloadDto } from '../lib/downloads.js';
import { publicDownloads } from './downloads.js';
import { COVER_DIR, COVER_FILE_RE } from '../lib/covers.js';

const router = Router();
router.use(publicDownloads);

// Kapak resimleri. Dosya adı her yüklemede değiştiği için süresiz önbelleğe alınır.
router.get('/kapak/:file', (req, res) => {
  if (!COVER_FILE_RE.test(req.params.file)) return res.status(404).end();
  return res.sendFile(
    path.join(COVER_DIR, req.params.file),
    { dotfiles: 'allow', cacheControl: false, headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } },
    (err) => {
      if (err && !res.headersSent) res.status(404).end();
    },
  );
});

const tocDto = (t) => ({ title: t.title, titleInd: t.title_ind, page: t.page, level: t.level });

// Yayında olmayan kitapları yalnızca yönetici görebilir (ön izleme).
function findBook(req, code) {
  const b = db.prepare(`${BOOK_STATS_SQL} WHERE b.code = ?`).get(code);
  if (!b) return null;
  if (!b.published && !currentAdmin(req)) return null;
  return b;
}

router.get('/books', (req, res) => {
  const rows = db.prepare(`${BOOK_STATS_SQL} WHERE b.published = 1 ORDER BY b.sort, b.id`).all();
  res.json(rows.map(bookDto));
});

router.get('/books/:code', (req, res) => {
  const b = findBook(req, req.params.code);
  if (!b) return res.status(404).json({ error: 'Kitap bulunamadı.' });
  const pages = db.prepare('SELECT no FROM pages WHERE book_id = ? ORDER BY no').all(b.id).map((r) => r.no);
  const toc = db.prepare('SELECT * FROM toc WHERE book_id = ? ORDER BY pos').all(b.id).map(tocDto);
  // Bu kitaba bağlı, indirilebilir PDF'ler
  const downloads = downloadsForBook(b.id).map((d) => downloadDto(d));
  // Okuyucunun seçebileceği çeviri nüshaları (tek nüsha varsa boş)
  res.json({ ...bookDto(b), pages, toc, downloads, editions: readerEditions(b.id) });
});

router.get('/books/:code/pages', (req, res) => {
  const b = findBook(req, req.params.code);
  if (!b) return res.status(404).json({ error: 'Kitap bulunamadı.' });
  const offset = Math.max(0, parseInt(req.query.offset, 10) || 0);
  const limit = Math.min(Math.max(1, parseInt(req.query.limit, 10) || 10), 50);
  // ?nusha=: okuyucunun seçtiği nüsha; o nüshada çevirisi olmayan sayfada gösterilen metin kalır.
  const edition = readerEditionId(b.id, req.query.nusha);
  const rows = edition
    ? db
        .prepare(
          `SELECT p.no, p.section, p.tr, COALESCE(t.text, p.ind) AS ind
           FROM pages p LEFT JOIN ind_texts t ON t.page_id = p.id AND t.edition_id = ?
           WHERE p.book_id = ? ORDER BY p.no LIMIT ? OFFSET ?`,
        )
        .all(edition, b.id, limit, offset)
    : db.prepare('SELECT no, section, tr, ind FROM pages WHERE book_id = ? ORDER BY no LIMIT ? OFFSET ?').all(b.id, limit, offset);
  res.json({ offset, pages: rows });
});

// Sayfanın bölüm yolu ("Birinci Söz > İhtar") fihrist başlıklarından oluşur; Endonezyacası
// fihristteki karşılıklardan kurulur (karşılığı olmayan parça Türkçe kalır).
function sectionTranslator() {
  const cache = new Map(); // kitap kodu -> Map(Türkçe başlık -> Endonezyaca)
  const rows = db.prepare(
    "SELECT t.title, t.title_ind FROM toc t JOIN books b ON b.id = t.book_id WHERE b.code = ? AND t.title_ind <> ''",
  );
  return (code, section) => {
    if (!section) return '';
    if (!cache.has(code)) cache.set(code, new Map(rows.all(code).map((r) => [r.title, r.title_ind])));
    const map = cache.get(code);
    return section
      .split(' > ')
      .map((part) => map.get(part) || part)
      .join(' > ');
  };
}

function snippet(text, at, len) {
  const start = Math.max(0, at - 70);
  const end = Math.min(text.length, at + len + 110);
  const clean = (s) => s.replace(/\s+/g, ' ').replace(/(^|\s)#{1,3} /g, '$1');
  return {
    before: (start > 0 ? '…' : '') + clean(text.slice(start, at)).trimStart(),
    match: text.slice(at, at + len),
    after: clean(text.slice(at + len, end)).trimEnd() + (end < text.length ? '…' : ''),
  };
}

router.get('/search', (req, res) => {
  const q = norm(String(req.query.q || '').trim()).replace(/\s+/g, ' ');
  if (!longEnough(q)) return res.json({ q, total: 0, results: [] });
  const lang = ['tr', 'ind'].includes(req.query.lang) ? req.query.lang : 'all';
  const code = req.query.book ? String(req.query.book) : null;
  const limit = Math.min(Math.max(1, parseInt(req.query.limit, 10) || 60), 200);

  const cond = [];
  if (lang !== 'ind') cond.push('instr(p.norm_tr, $q) > 0');
  if (lang !== 'tr') cond.push('instr(p.norm_ind, $q) > 0');
  const where = `b.published = 1 AND ($code IS NULL OR b.code = $code) AND (${cond.join(' OR ')})`;
  const params = { $q: q, $code: code };

  // Kitap içi aramada okuyucunun seçtiği nüsha (?nusha=) varsa Endonezyaca metin o nüshadan aranır.
  const book = code && req.query.nusha ? db.prepare('SELECT id FROM books WHERE code = ? AND published = 1').get(code) : null;
  const edition = book ? readerEditionId(book.id, req.query.nusha) : null;

  let total;
  let rows;
  if (edition) {
    const all = db
      .prepare(
        `SELECT b.code, b.title, b.title_ind, b.color, p.no, p.section, p.tr, p.norm_tr, COALESCE(t.text, p.ind) AS ind
         FROM pages p JOIN books b ON b.id = p.book_id
         LEFT JOIN ind_texts t ON t.page_id = p.id AND t.edition_id = ?
         WHERE b.id = ? ORDER BY p.no`,
      )
      .all(edition, book.id)
      .filter((r) => (lang !== 'ind' && r.norm_tr.includes(q)) || (lang !== 'tr' && norm(r.ind).includes(q)));
    total = all.length;
    rows = all.slice(0, limit);
  } else {
    total = db
      .prepare(`SELECT COUNT(*) AS n FROM pages p JOIN books b ON b.id = p.book_id WHERE ${where}`)
      .get(params).n;
    rows = db
      .prepare(
        `SELECT b.code, b.title, b.title_ind, b.color, p.no, p.section, p.tr, p.ind
         FROM pages p JOIN books b ON b.id = p.book_id
         WHERE ${where} ORDER BY b.sort, b.id, p.no LIMIT $limit`,
      )
      .all({ ...params, $limit: limit });
  }

  const results = [];
  const sectionInd = sectionTranslator();
  for (const r of rows) {
    for (const l of ['tr', 'ind']) {
      if (lang !== 'all' && lang !== l) continue;
      const text = r[l];
      const at = norm(text).indexOf(q);
      if (at < 0) continue;
      results.push({
        code: r.code,
        title: r.title,
        titleInd: r.title_ind,
        color: r.color,
        page: r.no,
        section: r.section,
        sectionInd: sectionInd(r.code, r.section),
        lang: l,
        ...snippet(text, at, q.length),
      });
    }
  }
  res.json({ q, total, results });
});

export default router;
