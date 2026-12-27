import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DATA_DIR } from './env.js';
import { norm } from '../shared/normalize.js';
import { coverDto } from './lib/covers.js';

export const db = new DatabaseSync(path.join(DATA_DIR, 'kitaplik.db'));

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS books (
    id             INTEGER PRIMARY KEY,
    code           TEXT NOT NULL UNIQUE,
    title          TEXT NOT NULL,
    title_ind       TEXT NOT NULL DEFAULT '',
    author         TEXT NOT NULL DEFAULT '',
    description    TEXT NOT NULL DEFAULT '',
    description_ind TEXT NOT NULL DEFAULT '',
    color          TEXT NOT NULL DEFAULT '#0f6b5c',
    sort           INTEGER NOT NULL DEFAULT 0,
    published      INTEGER NOT NULL DEFAULT 1,
    created_at     TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS pages (
    id         INTEGER PRIMARY KEY,
    book_id    INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    no         INTEGER NOT NULL,
    section    TEXT NOT NULL DEFAULT '',
    tr         TEXT NOT NULL DEFAULT '',
    ind         TEXT NOT NULL DEFAULT '',
    norm_tr    TEXT NOT NULL DEFAULT '',
    norm_ind    TEXT NOT NULL DEFAULT '',
    tr_len     INTEGER NOT NULL DEFAULT 0,
    ind_len     INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (book_id, no)
  );

  CREATE TABLE IF NOT EXISTS toc (
    id       INTEGER PRIMARY KEY,
    book_id  INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    pos      INTEGER NOT NULL,
    title    TEXT NOT NULL,
    title_ind TEXT NOT NULL DEFAULT '',
    page     INTEGER NOT NULL,
    level    INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS toc_book ON toc (book_id, pos);

  CREATE TABLE IF NOT EXISTS admins (
    id        INTEGER PRIMARY KEY,
    username  TEXT NOT NULL UNIQUE,
    pass_hash TEXT NOT NULL,
    salt      TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    admin_id   INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
`);

// Tek işlemde (transaction) çalıştırır; hata olursa geri alır.
export function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export const cleanText = (s) =>
  String(s ?? '')
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .trim();

// ---- Endonezyaca çeviri nüshaları ----------------------------------------------------
//
// Bir kitabın Endonezyaca çevirisinin birden çok nüshası olabilir (ind_editions). Her sayfanın her
// nüshada en fazla bir metni vardır (ind_texts).
//   * "İlk yüklenen" nüsha kilitlidir (locked = 1): bir sayfaya ilk kez yazılan çeviri buraya da
//     kaydedilir ve bir daha değişmez.
//   * Okuyucuya kitabın varsayılan nüshası (books.ind_edition_id) gösterilir; admin bir sayfa için
//     başka bir nüsha seçebilir (pages.ind_edition_id).
//   * Gösterilen metin pages.ind sütununa kopyalanır; okuyucu ve arama yalnızca onu okur.
//   * "Okuyucu seçebilir" (is_public = 1) işaretli nüshaları okuyucu kitap sayfasından kendisi
//     seçebilir; o zaman sayfalar o nüshadan (orada yoksa gösterilen metinden) okunur.
//   * code: endonezyaca_ceviri/_nushalar/<code>/ klasöründen aktarılan nüshanın klasör adı.

// Sütun yoksa ekler; eklendiyse true döner.
export function addColumn(table, column, def) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (cols.some((c) => c.name === column)) return false;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${def}`);
  return true;
}

db.exec(`
  CREATE TABLE IF NOT EXISTS ind_editions (
    id         INTEGER PRIMARY KEY,
    book_id    INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    locked     INTEGER NOT NULL DEFAULT 0,
    pos        INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS ind_editions_book ON ind_editions (book_id, pos);

  CREATE TABLE IF NOT EXISTS ind_texts (
    edition_id INTEGER NOT NULL REFERENCES ind_editions(id) ON DELETE CASCADE,
    page_id    INTEGER NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
    text       TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (edition_id, page_id)
  );
  CREATE INDEX IF NOT EXISTS ind_texts_page ON ind_texts (page_id);
`);
addColumn('books', 'ind_edition_id', 'INTEGER'); // okuyucuya gösterilen nüsha
addColumn('pages', 'ind_edition_id', 'INTEGER'); // bu sayfaya özel seçim (boşsa kitabınki)
addColumn('ind_editions', 'code', "TEXT NOT NULL DEFAULT ''"); // _nushalar/ altındaki klasör adı
addColumn('ind_editions', 'is_public', 'INTEGER NOT NULL DEFAULT 0'); // okuyucu seçebilir
addColumn('ind_editions', 'label_ind', "TEXT NOT NULL DEFAULT ''"); // okuyucuya görünen ad (Endonezyaca)
addColumn('ind_editions', 'label_tr', "TEXT NOT NULL DEFAULT ''"); // okuyucuya görünen ad (Türkçe)

// ---- Kitap grupları: kitaplık sayfasında "Büyük Kitaplar" / "Küçük Kitaplar" ----
export const BOOK_GROUPS = ['buyuk', 'kucuk'];
export const BIG_BOOK_CODES = [
  'sozler', 'mektubat', 'lemalar', 'sualar', 'mesnevi', 'isarat', 'stgayb', 'tarihce', 'asamusa',
  'imankufur', 'barla', 'kastamonu', 'emirdag1', 'emirdag2', 'muhakemat',
];
if (addColumn('books', 'grp', "TEXT NOT NULL DEFAULT 'kucuk'")) {
  // İlk kez eklendiğinde mevcut büyük kitaplar işaretlenir; sonrası yönetim panelinden değiştirilir.
  const mark = db.prepare("UPDATE books SET grp = 'buyuk' WHERE code = ?");
  for (const code of BIG_BOOK_CODES) mark.run(code);
}

// ---- Kapak resmi: üretilen WebP kopyalarının anahtarı ve genişlikleri (bkz. lib/covers.js) ----
addColumn('books', 'cover', "TEXT NOT NULL DEFAULT ''");
addColumn('books', 'cover_w', "TEXT NOT NULL DEFAULT ''");
// Endonezyaca arayüzde gösterilen kapak (yoksa Türkçe kapak kullanılır)
addColumn('books', 'cover_ind', "TEXT NOT NULL DEFAULT ''");
addColumn('books', 'cover_ind_w', "TEXT NOT NULL DEFAULT ''");

export const ORIGINAL_NAME = 'İlk yüklenen';
export const EDITED_NAME = 'Düzenlenen';

const httpError = (status, message) => Object.assign(new Error(message), { status });

const st = {
  editions: db.prepare('SELECT * FROM ind_editions WHERE book_id = ? ORDER BY pos, id'),
  edition: db.prepare('SELECT * FROM ind_editions WHERE id = ?'),
  original: db.prepare('SELECT id FROM ind_editions WHERE book_id = ? AND locked = 1 ORDER BY pos, id LIMIT 1'),
  bookDefault: db.prepare('SELECT ind_edition_id AS id FROM books WHERE id = ?'),
  insEdition: db.prepare('INSERT INTO ind_editions (book_id, name, locked, pos) VALUES (?, ?, ?, ?)'),
  setDefault: db.prepare('UPDATE books SET ind_edition_id = ? WHERE id = ?'),
  copyActive: db.prepare(
    `INSERT INTO ind_texts (edition_id, page_id, text) SELECT ?, id, ind FROM pages WHERE book_id = ? AND ind_len > 0`,
  ),
  text: db.prepare('SELECT text FROM ind_texts WHERE edition_id = ? AND page_id = ?'),
  upsertText: db.prepare(
    `INSERT INTO ind_texts (edition_id, page_id, text, updated_at) VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT (edition_id, page_id) DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at`,
  ),
  delText: db.prepare('DELETE FROM ind_texts WHERE edition_id = ? AND page_id = ?'),
  pageCtx: db.prepare(
    `SELECT p.id, p.book_id, p.ind_edition_id AS ov, b.ind_edition_id AS def
     FROM pages p JOIN books b ON b.id = p.book_id WHERE p.id = ?`,
  ),
  setActive: db.prepare('UPDATE pages SET ind = ?, norm_ind = ?, ind_len = ? WHERE id = ?'),
  pageIds: db.prepare('SELECT id FROM pages WHERE book_id = ?'),
};

// Kitabın nüshaları yoksa oluşturur: kilitli "İlk yüklenen" ve varsayılan "Düzenlenen".
// Var olan çeviriler ikisine de kopyalanır. (Kendi işlemini açmaz; tx içinden çağrılabilir.)
export function ensureEditions(bookId) {
  const list = st.editions.all(bookId);
  if (!list.length) {
    const orig = Number(st.insEdition.run(bookId, ORIGINAL_NAME, 1, 0).lastInsertRowid);
    const edited = Number(st.insEdition.run(bookId, EDITED_NAME, 0, 1).lastInsertRowid);
    st.copyActive.run(orig, bookId);
    st.copyActive.run(edited, bookId);
    st.setDefault.run(edited, bookId);
    return;
  }
  const def = st.bookDefault.get(bookId)?.id;
  if (!def || !list.some((e) => e.id === def)) {
    st.setDefault.run((list.find((e) => !e.locked) || list[0]).id, bookId);
  }
}

export function defaultEditionId(bookId) {
  ensureEditions(bookId);
  return st.bookDefault.get(bookId).id;
}

export function originalEditionId(bookId) {
  ensureEditions(bookId);
  return st.original.get(bookId)?.id ?? null;
}

export function getEdition(bookId, editionId) {
  const ed = st.edition.get(Number(editionId));
  if (!ed || ed.book_id !== bookId) throw httpError(404, 'Nüsha bulunamadı.');
  return ed;
}

// Sayfanın okuyucuya gösterilecek metnini yeniden hesaplar:
// sayfaya özel nüsha -> kitabın varsayılan nüshası -> ilk yüklenen nüsha (ilk boş olmayan).
export function refreshActive(pageId) {
  const p = st.pageCtx.get(pageId);
  if (!p) return;
  const orig = st.original.get(p.book_id)?.id;
  let text = '';
  for (const ed of [p.ov, p.def, orig]) {
    if (!ed) continue;
    const t = st.text.get(ed, pageId)?.text;
    if (t) {
      text = t;
      break;
    }
  }
  st.setActive.run(text, norm(text), text.length, pageId);
}

export function refreshBook(bookId) {
  for (const { id } of st.pageIds.iterate(bookId)) refreshActive(id);
}

// Bir sayfanın bir nüshadaki çevirisini yazar (boş metin o nüshadaki metni siler).
// Kilitli nüsha yalnızca boşsa doldurulur; sayfaya ilk kez yazılan çeviri kilitli nüshaya da kaydedilir.
// seedOriginal: false -> kilitli nüshaya kopyalanmaz (klasörden aktarılan ikinci nüshalar için).
export function setIndText(bookId, pageId, editionId, text, { seedOriginal = true } = {}) {
  const ed = getEdition(bookId, editionId);
  const t = cleanText(text);
  const cur = st.text.get(ed.id, pageId)?.text;
  if (ed.locked) {
    if (cur === t || (!t && !cur)) return;
    if (cur) throw httpError(400, `"${ed.name}" nüshası değiştirilemez; düzenleme için başka bir nüsha seçin.`);
    st.upsertText.run(ed.id, pageId, t);
  } else if (t) {
    st.upsertText.run(ed.id, pageId, t);
  } else {
    st.delText.run(ed.id, pageId);
  }
  if (t && !ed.locked && seedOriginal) {
    const orig = st.original.get(bookId)?.id;
    if (orig && !st.text.get(orig, pageId)) st.upsertText.run(orig, pageId, t);
  }
  refreshActive(pageId);
}

// BAKIM: "İlk yüklenen" (kilitli) nüshadaki metni yeniden yazar. Panelden ulaşılamaz; yalnızca
// ilk yüklemenin kendisi hatalıysa (ör. yanlış sayfalara dağıtılmışsa) komut satırından kullanılır.
// Metin değiştiyse true döner.
export function forceOriginalText(bookId, pageId, text) {
  const orig = originalEditionId(bookId);
  if (!orig) return false;
  const t = cleanText(text);
  if ((st.text.get(orig, pageId)?.text || '') === t) return false;
  if (t) st.upsertText.run(orig, pageId, t);
  else st.delText.run(orig, pageId);
  refreshActive(pageId);
  return true;
}

// Bir nüshadaki bütün metinler: Map(sayfa no -> metin)
export function editionTexts(bookId, editionId) {
  return new Map(
    db
      .prepare('SELECT p.no, t.text FROM ind_texts t JOIN pages p ON p.id = t.page_id WHERE t.edition_id = ? AND p.book_id = ?')
      .all(editionId, bookId)
      .map((r) => [r.no, r.text]),
  );
}

// Klasörden aktarılan nüsha (endonezyaca_ceviri/_nushalar/<code>/): yoksa oluşturur.
// Ad, okuyucu adları ve "okuyucu seçebilir" işareti yalnızca oluşturulurken yazılır; sonradan
// panelden yapılan değişiklikler korunur. defaultLabel: gösterilen nüshanın okuyucu adı boşsa doldurulur.
export function ensureCodedEdition(bookId, { code, name, labelInd = '', labelTr = '', isPublic = true, defaultLabel = null }) {
  ensureEditions(bookId);
  let ed = db.prepare('SELECT * FROM ind_editions WHERE book_id = ? AND code = ?').get(bookId, code);
  if (!ed) {
    const pos = (db.prepare('SELECT MAX(pos) AS m FROM ind_editions WHERE book_id = ?').get(bookId).m ?? 0) + 1;
    const id = Number(
      db
        .prepare('INSERT INTO ind_editions (book_id, name, locked, pos, code, is_public, label_ind, label_tr) VALUES (?, ?, 0, ?, ?, ?, ?, ?)')
        .run(bookId, name, pos, code, isPublic ? 1 : 0, labelInd, labelTr).lastInsertRowid,
    );
    ed = st.edition.get(id);
    if (defaultLabel) {
      db.prepare("UPDATE ind_editions SET label_ind = ?, label_tr = ? WHERE id = ? AND label_ind = '' AND label_tr = ''").run(
        defaultLabel.ind || '',
        defaultLabel.tr || '',
        st.bookDefault.get(bookId).id,
      );
    }
  }
  return ed;
}

// Okuyucunun seçebileceği nüshalar: gösterilen (varsayılan) nüsha ile "okuyucu seçebilir" işaretli,
// içinde çeviri bulunan nüshalar. Seçenek yoksa (tek nüsha) boş liste döner.
export function readerEditions(bookId) {
  const def = defaultEditionId(bookId);
  const list = db
    .prepare(
      `SELECT e.id, e.name, e.label_ind, e.label_tr, e.is_public,
         (SELECT COUNT(*) FROM ind_texts t WHERE t.edition_id = e.id) AS n
       FROM ind_editions e WHERE e.book_id = ? ORDER BY (e.id = ?) DESC, e.pos, e.id`,
    )
    .all(bookId, def)
    .filter((e) => e.id === def || (e.is_public && e.n > 0));
  if (list.length < 2) return [];
  return list.map((e) => {
    const isDefault = e.id === def;
    // Adı yazılmamış varsayılan nüshaya arayüz genel bir ad verir; ötekilerde nüsha adı kullanılır.
    const fallback = isDefault ? '' : e.name;
    return { id: e.id, labelInd: e.label_ind || e.label_tr || fallback, labelTr: e.label_tr || e.label_ind || fallback, isDefault };
  });
}

// Okuyucunun istediği nüsha geçerliyse (bu kitabın, okuyucuya açık, varsayılan olmayan) kimliği; değilse null.
export function readerEditionId(bookId, raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) return null;
  const ed = st.edition.get(id);
  if (!ed || ed.book_id !== bookId || !ed.is_public) return null;
  return ed.id === st.bookDefault.get(bookId)?.id ? null : ed.id;
}

// Var olan kitaplar için nüshaları oluştur (ilk çalıştırmada var olan çeviriler iki nüshaya da kopyalanır).
{
  const books = db.prepare('SELECT id FROM books').all();
  if (books.length) {
    db.exec('BEGIN IMMEDIATE');
    try {
      for (const b of books) ensureEditions(b.id);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
}

// ---- Sayfa yazma ------------------------------------------------------------------------

const stmtUpsertPage = db.prepare(`
  INSERT INTO pages (book_id, no, section, tr, norm_tr, tr_len, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
  ON CONFLICT (book_id, no) DO UPDATE SET
    section = excluded.section, tr = excluded.tr, norm_tr = excluded.norm_tr,
    tr_len = excluded.tr_len, updated_at = excluded.updated_at
  RETURNING id
`);

// Sayfayı ekler ya da (varsa) bölüm adını ve Türkçe metnini günceller.
// ind verilirse çeviri, indEditionId nüshasına (verilmezse kitabın varsayılan nüshasına) yazılır.
export function savePage(bookId, no, { section = '', tr = '', ind, indEditionId } = {}) {
  const t = cleanText(tr);
  const { id } = stmtUpsertPage.get(bookId, no, String(section ?? '').trim(), t, norm(t), t.length);
  if (ind !== undefined) setIndText(bookId, id, indEditionId ?? defaultEditionId(bookId), ind);
  return id;
}

const stmtTouch = db.prepare(`UPDATE books SET updated_at = datetime('now') WHERE id = ?`);
export const touchBook = (id) => stmtTouch.run(id);

export const BOOK_STATS_SQL = `
  SELECT b.*,
    (SELECT COUNT(*) FROM pages p WHERE p.book_id = b.id) AS page_count,
    (SELECT COUNT(*) FROM pages p WHERE p.book_id = b.id AND p.ind_len > 0) AS ind_count,
    (SELECT MIN(no) FROM pages p WHERE p.book_id = b.id) AS first_page,
    (SELECT MAX(no) FROM pages p WHERE p.book_id = b.id) AS last_page
  FROM books b
`;

export function bookDto(b) {
  return {
    id: b.id,
    code: b.code,
    title: b.title,
    titleInd: b.title_ind,
    author: b.author,
    description: b.description,
    descriptionInd: b.description_ind,
    color: b.color,
    cover: coverDto(b.cover, b.cover_w),
    coverInd: coverDto(b.cover_ind, b.cover_ind_w),
    sort: b.sort,
    published: !!b.published,
    group: b.grp === 'buyuk' ? 'buyuk' : 'kucuk',
    pageCount: b.page_count ?? 0,
    indCount: b.ind_count ?? 0,
    firstPage: b.first_page ?? null,
    lastPage: b.last_page ?? null,
    updatedAt: b.updated_at,
  };
}
