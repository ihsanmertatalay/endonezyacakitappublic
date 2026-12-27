import { Router } from 'express';
import {
  db, tx, savePage, touchBook, BOOK_STATS_SQL, bookDto, ensureEditions, defaultEditionId, getEdition,
  setIndText, refreshActive, refreshBook, editionTexts,
} from '../db.js';
import { requireAdmin, currentAdmin, login, logout, changePassword } from '../auth.js';
import { parseImport, exportMd, exportJsonl } from '../lib/importers.js';
import { completeTranslation, restoreArabic } from '../lib/translation.js';
import { importTranslationFolder } from '../lib/folder-import.js';
import { fillIndonesianTitles } from '../lib/titles.js';
import { slugify } from '../../shared/normalize.js';
import { adminDownloads } from './downloads.js';
import { addCoverRoutes, removeCover } from '../lib/covers.js';

const router = Router();

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const bad = (msg) => new HttpError(400, msg);

// ---- Oturum -----------------------------------------------------------------

router.post('/login', login);
router.post('/logout', logout);
router.get('/me', (req, res) => {
  const a = currentAdmin(req);
  res.json(a ? { username: a.username } : null);
});

router.use(requireAdmin);
router.post('/password', changePassword);

// İndirilebilir PDF'ler
router.use('/downloads', adminDownloads);

// ---- Kitaplar ---------------------------------------------------------------

const getBook = (id) => {
  const b = db.prepare(`${BOOK_STATS_SQL} WHERE b.id = ?`).get(Number(id));
  if (!b) throw new HttpError(404, 'Kitap bulunamadı.');
  return b;
};

function bookFields(body, current = {}) {
  const pick = (k, def = '') => (body[k] !== undefined ? String(body[k]).trim() : (current[k] ?? def));
  const title = body.title !== undefined ? String(body.title).trim() : current.title;
  if (!title) throw bad('Kitap adı boş olamaz.');
  let code = body.code !== undefined ? slugify(body.code) : current.code;
  if (!code) code = slugify(title);
  if (!code) throw bad('Geçerli bir adres kodu girin (harf ve rakam).');
  const color = pick('color', '#0f6b5c');
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw bad('Renk #rrggbb biçiminde olmalı.');
  return {
    code,
    title,
    title_ind: body.titleInd !== undefined ? String(body.titleInd).trim() : (current.title_ind ?? ''),
    author: pick('author'),
    description: pick('description'),
    description_ind:
      body.descriptionInd !== undefined ? String(body.descriptionInd).trim() : (current.description_ind ?? ''),
    color,
    sort: body.sort !== undefined ? Number(body.sort) || 0 : (current.sort ?? 0),
    published: body.published !== undefined ? (body.published ? 1 : 0) : (current.published ?? 1),
    grp: body.group !== undefined ? (body.group === 'buyuk' ? 'buyuk' : 'kucuk') : (current.grp ?? 'kucuk'),
  };
}

router.get('/books', (req, res) => {
  res.json(db.prepare(`${BOOK_STATS_SQL} ORDER BY b.sort, b.id`).all().map(bookDto));
});

router.post('/books', (req, res) => {
  const f = bookFields(req.body || {});
  if (db.prepare('SELECT 1 FROM books WHERE code = ?').get(f.code)) {
    throw bad(`"${f.code}" adres kodu başka bir kitapta kullanılıyor.`);
  }
  if (req.body.sort === undefined) {
    f.sort = (db.prepare('SELECT MAX(sort) AS m FROM books').get().m || 0) + 10;
  }
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO books (code, title, title_ind, author, description, description_ind, color, sort, published, grp)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(f.code, f.title, f.title_ind, f.author, f.description, f.description_ind, f.color, f.sort, f.published, f.grp);
  ensureEditions(Number(lastInsertRowid));
  res.status(201).json(bookDto(getBook(lastInsertRowid)));
});

router.get('/books/:id', (req, res) => {
  res.json(bookDto(getBook(req.params.id)));
});

router.put('/books/:id', (req, res) => {
  const cur = getBook(req.params.id);
  const f = bookFields(req.body || {}, cur);
  if (f.code !== cur.code && db.prepare('SELECT 1 FROM books WHERE code = ? AND id <> ?').get(f.code, cur.id)) {
    throw bad(`"${f.code}" adres kodu başka bir kitapta kullanılıyor.`);
  }
  db.prepare(
    `UPDATE books SET code = ?, title = ?, title_ind = ?, author = ?, description = ?, description_ind = ?,
       color = ?, sort = ?, published = ?, grp = ?, updated_at = datetime('now') WHERE id = ?`,
  ).run(f.code, f.title, f.title_ind, f.author, f.description, f.description_ind, f.color, f.sort, f.published, f.grp, cur.id);
  res.json(bookDto(getBook(cur.id)));
});

router.delete('/books/:id', (req, res) => {
  const b = getBook(req.params.id);
  db.prepare('DELETE FROM books WHERE id = ?').run(b.id);
  removeCover(b.cover, b.cover_w);
  removeCover(b.cover_ind, b.cover_ind_w);
  res.json({ ok: true });
});

// Kapak resmi: PUT /books/:id/cover (gövde resmin kendisi), DELETE /books/:id/cover
addCoverRoutes(router, {
  base: '/books/:id',
  table: 'books',
  find: getBook,
  reply: (id) => bookDto(getBook(id)),
  db,
});
// Endonezyaca kapak: PUT/DELETE /books/:id/cover-ind (Endonezyaca arayüzde gösterilir)
addCoverRoutes(router, {
  base: '/books/:id',
  table: 'books',
  find: getBook,
  reply: (id) => bookDto(getBook(id)),
  db,
  field: 'cover_ind',
  path: 'cover-ind',
});

// ---- Sayfalar ---------------------------------------------------------------

const pageNo = (v) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 1_000_000) throw bad('Geçersiz sayfa numarası.');
  return n;
};

const getPage = (bookId, no) =>
  db.prepare('SELECT no, section, tr, ind, updated_at FROM pages WHERE book_id = ? AND no = ?').get(bookId, no);

router.get('/books/:id/pages', (req, res) => {
  const b = getBook(req.params.id);
  res.json(
    db
      .prepare('SELECT no, section, tr_len AS trLen, ind_len AS indLen FROM pages WHERE book_id = ? ORDER BY no')
      .all(b.id),
  );
});

// Sayfanın Türkçesi, okuyucuya gösterilen çevirisi, her nüshadaki çevirisi ve sayfaya özel nüsha seçimi.
function pageDetail(bookId, no) {
  const p = db
    .prepare('SELECT id, no, section, tr, ind, ind_edition_id AS indOverride, updated_at FROM pages WHERE book_id = ? AND no = ?')
    .get(bookId, no);
  if (!p) return null;
  const versions = {};
  for (const r of db.prepare('SELECT edition_id, text FROM ind_texts WHERE page_id = ?').iterate(p.id)) {
    versions[r.edition_id] = r.text;
  }
  const { id, ...rest } = p;
  return { ...rest, indVersions: versions, defaultEditionId: defaultEditionId(bookId) };
}

router.get('/books/:id/pages/:no', (req, res) => {
  const b = getBook(req.params.id);
  const p = pageDetail(b.id, pageNo(req.params.no));
  if (!p) throw new HttpError(404, 'Sayfa bulunamadı.');
  res.json(p);
});

// Yeni sayfa. shift=true ise aynı ve sonraki numaralar bir kaydırılır (araya ekleme).
router.post('/books/:id/pages', (req, res) => {
  const b = getBook(req.params.id);
  const body = req.body || {};
  let no;
  if (body.no === undefined || body.no === null || body.no === '') {
    no = (b.last_page ?? 0) + 1;
  } else no = pageNo(body.no);

  tx(() => {
    if (getPage(b.id, no)) {
      if (!body.shift) throw bad(`${no}. sayfa zaten var.`);
      // UNIQUE kısıtına takılmamak için iki adımda kaydır.
      db.prepare('UPDATE pages SET no = -(no + 1) WHERE book_id = ? AND no >= ?').run(b.id, no);
      db.prepare('UPDATE pages SET no = -no WHERE book_id = ? AND no < 0').run(b.id);
      db.prepare('UPDATE toc SET page = page + 1 WHERE book_id = ? AND page >= ?').run(b.id, no);
    }
    savePage(b.id, no, { section: body.section, tr: body.tr, ...(body.ind ? { ind: body.ind } : {}) });
    touchBook(b.id);
  });
  res.status(201).json(pageDetail(b.id, no));
});

router.put('/books/:id/pages/:no', (req, res) => {
  const b = getBook(req.params.id);
  const no = pageNo(req.params.no);
  const cur = getPage(b.id, no);
  if (!cur) throw new HttpError(404, 'Sayfa bulunamadı.');
  const body = req.body || {};
  const newNo = body.no !== undefined && body.no !== null && body.no !== '' ? pageNo(body.no) : no;
  tx(() => {
    if (newNo !== no) {
      if (getPage(b.id, newNo)) throw bad(`${newNo}. sayfa zaten var.`);
      db.prepare('UPDATE pages SET no = ? WHERE book_id = ? AND no = ?').run(newNo, b.id, no);
    }
    const tr = body.tr ?? cur.tr;
    const pageId = savePage(b.id, newNo, { section: body.section ?? cur.section, tr });
    if (body.ind !== undefined) {
      // Çeviri, düzenlenen nüshaya yazılır. ⟦A1⟧ etiketleri asıl metindeki Arapça ibarelerle değiştirilir.
      const editionId = body.indEditionId ?? defaultEditionId(b.id);
      setIndText(b.id, pageId, editionId, restoreArabic(String(body.ind), String(tr)).text);
    }
    touchBook(b.id);
  });
  res.json(pageDetail(b.id, newNo));
});

// Bu sayfada okuyucuya hangi nüshanın gösterileceği (editionId: null -> kitabın varsayılanı).
router.put('/books/:id/pages/:no/edition', (req, res) => {
  const b = getBook(req.params.id);
  const no = pageNo(req.params.no);
  const p = db.prepare('SELECT id FROM pages WHERE book_id = ? AND no = ?').get(b.id, no);
  if (!p) throw new HttpError(404, 'Sayfa bulunamadı.');
  const raw = req.body?.editionId;
  let ed = raw === null || raw === undefined || raw === '' ? null : getEdition(b.id, raw).id;
  if (ed === defaultEditionId(b.id)) ed = null; // varsayılanla aynıysa özel seçime gerek yok
  tx(() => {
    db.prepare('UPDATE pages SET ind_edition_id = ? WHERE id = ?').run(ed, p.id);
    refreshActive(p.id);
    touchBook(b.id);
  });
  res.json(pageDetail(b.id, no));
});

// renumber=true ise sonraki sayfalar bir geri çekilir.
router.delete('/books/:id/pages/:no', (req, res) => {
  const b = getBook(req.params.id);
  const no = pageNo(req.params.no);
  tx(() => {
    const { changes } = db.prepare('DELETE FROM pages WHERE book_id = ? AND no = ?').run(b.id, no);
    if (!changes) throw new HttpError(404, 'Sayfa bulunamadı.');
    if (req.query.renumber === '1') {
      db.prepare('UPDATE pages SET no = -(no - 1) WHERE book_id = ? AND no > ?').run(b.id, no);
      db.prepare('UPDATE pages SET no = -no WHERE book_id = ? AND no < 0').run(b.id);
      db.prepare('UPDATE toc SET page = page - 1 WHERE book_id = ? AND page > ?').run(b.id, no);
    }
    touchBook(b.id);
  });
  res.json({ ok: true });
});

// ---- Endonezyaca çeviri nüshaları ------------------------------------------------

function editionList(bookId) {
  ensureEditions(bookId);
  const def = defaultEditionId(bookId);
  return db
    .prepare(
      `SELECT e.id, e.name, e.locked, e.pos, e.is_public AS isPublic, e.label_ind AS labelInd, e.label_tr AS labelTr,
         (SELECT COUNT(*) FROM ind_texts t WHERE t.edition_id = e.id) AS pageCount,
         (SELECT COUNT(*) FROM pages p WHERE p.ind_edition_id = e.id) AS overrideCount
       FROM ind_editions e WHERE e.book_id = ? ORDER BY e.pos, e.id`,
    )
    .all(bookId)
    .map((e) => ({ ...e, locked: !!e.locked, isPublic: !!e.isPublic, isDefault: e.id === def }));
}

const editionName = (v) => {
  const name = String(v ?? '').trim();
  if (!name) throw bad('Nüsha adı boş olamaz.');
  if (name.length > 80) throw bad('Nüsha adı en fazla 80 karakter olabilir.');
  return name;
};

router.get('/books/:id/editions', (req, res) => {
  res.json(editionList(getBook(req.params.id).id));
});

// Yeni nüsha: boş ya da başka bir nüshanın kopyası olarak.
router.post('/books/:id/editions', (req, res) => {
  const b = getBook(req.params.id);
  const name = editionName(req.body?.name);
  const from = req.body?.copyFrom ? getEdition(b.id, req.body.copyFrom).id : null;
  tx(() => {
    ensureEditions(b.id);
    const pos = (db.prepare('SELECT MAX(pos) AS m FROM ind_editions WHERE book_id = ?').get(b.id).m ?? 0) + 1;
    const id = Number(
      db.prepare('INSERT INTO ind_editions (book_id, name, locked, pos) VALUES (?, ?, 0, ?)').run(b.id, name, pos)
        .lastInsertRowid,
    );
    if (from) {
      db.prepare('INSERT INTO ind_texts (edition_id, page_id, text) SELECT ?, page_id, text FROM ind_texts WHERE edition_id = ?').run(id, from);
    }
    touchBook(b.id);
  });
  res.status(201).json(editionList(b.id));
});

router.put('/books/:id/editions/:eid', (req, res) => {
  const b = getBook(req.params.id);
  const ed = getEdition(b.id, req.params.eid);
  // Yalnızca gönderilen alanlar değişir: ad, okuyucu seçebilir mi, okuyucunun gördüğü adlar.
  const body = req.body || {};
  const label = (v) => String(v ?? '').trim().slice(0, 80);
  tx(() => {
    if (body.name !== undefined) db.prepare('UPDATE ind_editions SET name = ? WHERE id = ?').run(editionName(body.name), ed.id);
    if (body.isPublic !== undefined) db.prepare('UPDATE ind_editions SET is_public = ? WHERE id = ?').run(body.isPublic ? 1 : 0, ed.id);
    if (body.labelInd !== undefined) db.prepare('UPDATE ind_editions SET label_ind = ? WHERE id = ?').run(label(body.labelInd), ed.id);
    if (body.labelTr !== undefined) db.prepare('UPDATE ind_editions SET label_tr = ? WHERE id = ?').run(label(body.labelTr), ed.id);
    touchBook(b.id);
  });
  res.json(editionList(b.id));
});

// Okuyucuya gösterilecek nüsha (kitabın tamamı için).
router.put('/books/:id/editions/:eid/default', (req, res) => {
  const b = getBook(req.params.id);
  const ed = getEdition(b.id, req.params.eid);
  tx(() => {
    db.prepare('UPDATE books SET ind_edition_id = ? WHERE id = ?').run(ed.id, b.id);
    // Bu nüshayı sayfaya özel seçmiş sayfalarda özel seçime artık gerek yok.
    db.prepare('UPDATE pages SET ind_edition_id = NULL WHERE book_id = ? AND ind_edition_id = ?').run(b.id, ed.id);
    refreshBook(b.id);
    touchBook(b.id);
  });
  res.json(editionList(b.id));
});

router.delete('/books/:id/editions/:eid', (req, res) => {
  const b = getBook(req.params.id);
  const ed = getEdition(b.id, req.params.eid);
  if (ed.locked) throw bad(`"${ed.name}" nüshası silinemez.`);
  if (ed.id === defaultEditionId(b.id)) {
    throw bad('Okuyucuya gösterilen nüsha silinemez. Önce başka bir nüshayı gösterilen yapın.');
  }
  tx(() => {
    db.prepare('UPDATE pages SET ind_edition_id = NULL WHERE book_id = ? AND ind_edition_id = ?').run(b.id, ed.id);
    db.prepare('DELETE FROM ind_editions WHERE id = ?').run(ed.id);
    refreshBook(b.id);
    touchBook(b.id);
  });
  res.json(editionList(b.id));
});

// ---- İçindekiler ------------------------------------------------------------

const getToc = (bookId) =>
  db
    .prepare('SELECT title, title_ind AS titleInd, page, level FROM toc WHERE book_id = ? ORDER BY pos')
    .all(bookId);

function replaceToc(bookId, items) {
  const ins = db.prepare('INSERT INTO toc (book_id, pos, title, title_ind, page, level) VALUES (?, ?, ?, ?, ?, ?)');
  db.prepare('DELETE FROM toc WHERE book_id = ?').run(bookId);
  let pos = 0;
  for (const it of items) {
    const title = String(it.title ?? '').trim();
    if (!title) continue;
    const page = Number(it.page);
    if (!Number.isInteger(page) || page < 0) throw bad(`"${title}" başlığının sayfa numarası geçersiz.`);
    const level = Math.min(Math.max(parseInt(it.level, 10) || 0, 0), 5);
    ins.run(bookId, pos++, title, String(it.titleInd ?? '').trim(), page, level);
  }
}

router.get('/books/:id/toc', (req, res) => {
  res.json(getToc(getBook(req.params.id).id));
});

router.put('/books/:id/toc', (req, res) => {
  const b = getBook(req.params.id);
  const items = req.body?.items;
  if (!Array.isArray(items)) throw bad('Başlık listesi gerekli.');
  tx(() => {
    replaceToc(b.id, items);
    touchBook(b.id);
  });
  res.json(getToc(b.id));
});

// Metindeki "# Başlık" satırlarından içindekiler önerisi üretir (kaydetmez).
router.get('/books/:id/toc/suggest', (req, res) => {
  const b = getBook(req.params.id);
  const heads = (text) =>
    [...text.matchAll(/^(#{1,3})[ \t]+(.+)$/gm)].map((m) => ({ level: m[1].length - 1, title: m[2].trim() }));
  const items = [];
  for (const p of db.prepare('SELECT no, tr, ind FROM pages WHERE book_id = ? ORDER BY no').iterate(b.id)) {
    const tr = heads(p.tr);
    const ind = heads(p.ind);
    if (tr.length) {
      tr.forEach((h, i) =>
        items.push({ title: h.title, titleInd: ind.length === tr.length ? ind[i].title : '', page: p.no, level: h.level }),
      );
    } else {
      ind.forEach((h) => items.push({ title: h.title, titleInd: h.title, page: p.no, level: h.level }));
    }
  }
  res.json(items);
});

// ---- Toplu içe / dışa aktarma ------------------------------------------------

router.post('/books/:id/import', (req, res) => {
  const b = getBook(req.params.id);
  const { lang, content, format = 'auto', filename = '', mode = 'overwrite', dryRun = false } = req.body || {};
  if (!['tr', 'ind'].includes(lang)) throw bad('Dil "tr" ya da "ind" olmalı.');
  if (typeof content !== 'string') throw bad('Dosya içeriği gerekli.');

  let parsed;
  try {
    parsed = parseImport(content, {
      format,
      filename,
      startNo: req.body.startNo === undefined || req.body.startNo === '' ? undefined : Number(req.body.startNo),
      charsPerPage: req.body.charsPerPage,
    });
  } catch (e) {
    throw bad(e.message);
  }

  const existing = new Map(
    db.prepare('SELECT no, section, tr, ind FROM pages WHERE book_id = ?').all(b.id).map((p) => [p.no, p]),
  );
  // Endonezyaca çeviri seçilen nüshaya yazılır (verilmezse okuyucuya gösterilen nüshaya).
  let target = null;
  let effMode = mode;
  if (lang === 'ind') {
    target = getEdition(b.id, req.body.editionId || defaultEditionId(b.id));
    if (target.locked) effMode = 'fill'; // kilitli nüshada yalnızca boş sayfalar doldurulur
    const texts = editionTexts(b.id, target.id);
    for (const [no, cur] of existing) cur.ind = texts.get(no) || '';
  }
  const stats = { format: parsed.format, total: parsed.pages.length, duplicates: parsed.duplicates,
    created: 0, filled: 0, overwritten: 0, unchanged: 0, skipped: 0, empty: 0 };
  const todo = [];
  for (const p of parsed.pages) {
    // Çeviri yüklenirken ⟦A#⟧ etiketleri ve başlık işaretleri asıl metne göre tamamlanır.
    if (lang === 'ind') p.text = completeTranslation(p.text, existing.get(p.no)?.tr || '').text;
    const text = p.text.trim();
    if (!text) { stats.empty++; continue; }
    const cur = existing.get(p.no);
    if (!cur) { stats.created++; todo.push(p); continue; }
    const old = cur[lang];
    if (old === text) { stats.unchanged++; continue; }
    if (!old) { stats.filled++; todo.push(p); continue; }
    if (effMode === 'fill') { stats.skipped++; continue; }
    stats.overwritten++;
    todo.push(p);
  }
  const sample = parsed.pages.slice(0, 3).map((p) => ({ no: p.no, text: p.text.slice(0, 280) }));

  if (!dryRun && todo.length) {
    tx(() => {
      for (const p of todo) {
        const cur = existing.get(p.no) || { section: '', tr: '', ind: '' };
        savePage(b.id, p.no, {
          section: lang === 'tr' && p.section !== undefined ? p.section : cur.section || p.section || '',
          tr: lang === 'tr' ? p.text : cur.tr,
          ...(lang === 'ind' ? { ind: p.text, indEditionId: target.id } : {}),
        });
      }
      touchBook(b.id);
    });
  }
  res.json({
    ...stats,
    applied: !dryRun,
    changes: todo.length,
    sample,
    book: bookDto(getBook(b.id)),
    edition: target ? { id: target.id, name: target.name, locked: !!target.locked } : null,
  });
});

// endonezyaca_ceviri/ klasöründeki sayfa dosyalarını çeviri olarak aktarır.
router.post('/import-folder', (req, res) => {
  const result = importTranslationFolder({ overwrite: !!req.body?.overwrite });
  // Kitap adlarının ve fihrist başlıklarının Endonezyacası de (boş olanlar) doldurulur.
  res.json({ ...result, titles: fillIndonesianTitles() });
});

router.get('/books/:id/export', (req, res) => {
  const b = getBook(req.params.id);
  const lang = req.query.lang === 'ind' ? 'ind' : 'tr';
  const format = req.query.format === 'jsonl' ? 'jsonl' : 'md';
  const onlyMissing = req.query.missing === '1'; // çevirisi olmayan sayfaların Türkçesi
  let rows;
  let suffix = onlyMissing ? '_cevrilecek' : '';
  if (lang === 'ind' && req.query.edition) {
    // belirli bir nüshanın metni (verilmezse okuyucuya gösterilen metin)
    const ed = getEdition(b.id, req.query.edition);
    rows = db
      .prepare(
        `SELECT p.no, p.section, t.text FROM ind_texts t JOIN pages p ON p.id = t.page_id
         WHERE t.edition_id = ? AND p.book_id = ? ORDER BY p.no`,
      )
      .all(ed.id, b.id);
    suffix = '_nusha' + ed.id;
  } else {
    let sql = `SELECT no, section, ${lang} AS text FROM pages WHERE book_id = ? AND ${lang}_len > 0`;
    if (onlyMissing && lang === 'tr') sql += ' AND ind_len = 0';
    rows = db.prepare(sql + ' ORDER BY no').all(b.id);
  }
  const body = format === 'jsonl' ? exportJsonl(b, rows) : exportMd(b, rows, lang);
  const name = `${b.code}_${lang}${suffix}.${format}`;
  res.setHeader('Content-Type', format === 'jsonl' ? 'application/x-ndjson; charset=utf-8' : 'text/markdown; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  res.send(body);
});

export default router;
