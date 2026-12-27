// Toplu içe / dışa aktarma biçimleri.
//
//  md    : "## Sayfa 12" (ya da "## Halaman 12") başlıklarıyla ayrılmış tek dosya
//  jsonl : her satır {"sayfa": 12, "metin": "..."}
//  json  : aynı kayıtların dizisi
//  txt   : düz metin; sayfalar form-feed (\f) ile ayrılmışsa ona göre,
//          değilse paragraflar bozulmadan yaklaşık N karakterlik sayfalara bölünür

const PAGE_MARK = /^##[ \t]*(?:Sayfa|Halaman|Page)[ \t]*(\d+)[ \t]*$/im;
const PAGE_MARK_G = /^##[ \t]*(?:Sayfa|Halaman|Page)[ \t]*(\d+)[ \t]*$/gim;

const tidy = (s) =>
  String(s ?? '')
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n');

export function detectFormat(content, filename = '') {
  const ext = filename.toLowerCase().split('.').pop();
  if (ext === 'jsonl' || ext === 'ndjson') return 'jsonl';
  if (ext === 'json') return 'json';
  const head = content.trimStart().slice(0, 200);
  if (head.startsWith('[')) return 'json';
  if (head.startsWith('{')) return 'jsonl';
  if (PAGE_MARK.test(content)) return 'md';
  return 'txt';
}

function fromRecord(r, i) {
  const no = Number(r.sayfa ?? r.page ?? r.no);
  if (!Number.isInteger(no) || no < 0) throw new Error(`${i + 1}. kayıtta geçerli bir "sayfa" numarası yok.`);
  const text = r.metin ?? r.text ?? r.ind ?? r.tr ?? '';
  const section = r.bolum ?? r.section;
  return { no, text: String(text), section: section == null ? undefined : String(section) };
}

function parseJsonl(content) {
  const out = [];
  content.split('\n').forEach((line, i) => {
    if (!line.trim()) return;
    let rec;
    try {
      rec = JSON.parse(line);
    } catch {
      throw new Error(`${i + 1}. satır geçerli JSON değil.`);
    }
    out.push(fromRecord(rec, i));
  });
  return out;
}

function parseJson(content) {
  let data;
  try {
    data = JSON.parse(content);
  } catch (e) {
    throw new Error('Dosya geçerli JSON değil: ' + e.message);
  }
  if (!Array.isArray(data)) data = data.sayfalar || data.pages;
  if (!Array.isArray(data)) throw new Error('JSON dosyası bir sayfa dizisi içermeli.');
  return data.map(fromRecord);
}

function parseMd(content) {
  const marks = [...content.matchAll(PAGE_MARK_G)];
  if (!marks.length) throw new Error('Dosyada "## Sayfa N" başlığı bulunamadı.');
  return marks.map((m, i) => {
    const start = m.index + m[0].length;
    const end = i + 1 < marks.length ? marks[i + 1].index : content.length;
    let body = content.slice(start, end).replace(/^\n/, '');
    let section;
    // İsteğe bağlı bölüm satırı: başlığın hemen altında *Bölüm adı*
    const sec = body.match(/^\*([^*\n]+)\*[ \t]*(?:\n|$)/);
    if (sec) {
      section = sec[1].trim();
      body = body.slice(sec[0].length);
    }
    return { no: Number(m[1]), text: body.trim(), section };
  });
}

function parseTxt(content, { startNo = 1, charsPerPage = 1800 } = {}) {
  let chunks;
  if (content.includes('\f')) {
    chunks = content.split('\f');
  } else {
    const paras = content.split(/\n[ \t]*\n+/).map((p) => p.trim()).filter(Boolean);
    chunks = [];
    let cur = [];
    let len = 0;
    for (const p of paras) {
      const isHeading = /^#{1,3} /.test(p);
      // Sayfa dolduysa ya da yeni ana başlık geliyorsa yeni sayfaya geç.
      if (cur.length && (len + p.length > charsPerPage || (isHeading && p.startsWith('# ') && len > charsPerPage / 3))) {
        chunks.push(cur.join('\n\n'));
        cur = [];
        len = 0;
      }
      cur.push(p);
      len += p.length;
    }
    if (cur.length) chunks.push(cur.join('\n\n'));
  }
  return chunks
    .map((c) => c.trim())
    .filter(Boolean)
    .map((text, i) => ({ no: startNo + i, text }));
}

export function parseImport(raw, { format = 'auto', filename = '', startNo, charsPerPage } = {}) {
  const content = tidy(raw);
  if (!content.trim()) throw new Error('Dosya boş.');
  const fmt = format === 'auto' ? detectFormat(content, filename) : format;
  let pages;
  if (fmt === 'jsonl') pages = parseJsonl(content);
  else if (fmt === 'json') pages = parseJson(content);
  else if (fmt === 'md') pages = parseMd(content);
  else if (fmt === 'txt') {
    pages = parseTxt(content, {
      startNo: Number.isInteger(startNo) && startNo >= 0 ? startNo : 1,
      charsPerPage: Math.min(Math.max(Number(charsPerPage) || 1800, 300), 20000),
    });
  } else throw new Error('Bilinmeyen dosya biçimi: ' + fmt);

  // Aynı sayfa numarası birden çok kez geçiyorsa sonuncusu geçerlidir.
  const byNo = new Map();
  let duplicates = 0;
  for (const p of pages) {
    if (byNo.has(p.no)) duplicates++;
    byNo.set(p.no, p);
  }
  return { format: fmt, pages: [...byNo.values()].sort((a, b) => a.no - b.no), duplicates };
}

export function exportMd(book, rows, lang) {
  const title = lang === 'ind' && book.title_ind ? book.title_ind : book.title;
  const parts = [`# ${title}\n`];
  for (const r of rows) {
    parts.push(`## Sayfa ${r.no}\n${r.section ? `*${r.section}*\n` : ''}\n${r.text}\n`);
  }
  return parts.join('\n');
}

export function exportJsonl(book, rows) {
  return rows
    .map((r) => JSON.stringify({ kitap_kodu: book.code, sayfa: r.no, bolum: r.section, metin: r.text }))
    .join('\n') + '\n';
}
