// Kitap adlarının ve fihrist (içindekiler) başlıklarının Endonezyacası.
//
// Çeviriler endonezyaca_ceviri/_fihrist/ klasöründedir:
//   kitaplar.json   { "<kitap kodu>": "Endonezyaca ad" }
//   basliklar.json  { "<kitap kodu>": [ [sayfa, "Türkçe başlık", "Endonezyaca başlık"], … ] }   (kitaptaki sırayla)
// Yalnızca Endonezyacası BOŞ olan adlar ve başlıklar doldurulur; panelden yazılanlara dokunulmaz
// (overwrite: true verilirse dosyadaki karşılık yazılır).
import fs from 'node:fs';
import path from 'node:path';
import { CEVIRI_DIR } from '../env.js';
import { db, tx } from '../db.js';

const DIR = path.join(CEVIRI_DIR, '_fihrist');
// Başlıklar kaynakta ’ ya da ' ile yazılmış olabilir; eşleştirirken ikisi aynı sayılır.
const key = (s) => String(s || '').replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim();

function readJson(name) {
  const file = path.join(DIR, name);
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  } catch (e) {
    console.warn(`${name} okunamadı: ${e.message}`);
    return null;
  }
}

export function fillIndonesianTitles({ overwrite = false } = {}) {
  const result = { exists: fs.existsSync(DIR), books: 0, toc: 0, tocMissing: 0 };
  if (!result.exists) return result;
  const bookNames = readJson('kitaplar.json') || {};
  const listed = readJson('basliklar.json') || {};

  tx(() => {
    const setBook = db.prepare("UPDATE books SET title_ind = ?, updated_at = datetime('now') WHERE id = ?");
    for (const b of db.prepare('SELECT id, code, title_ind FROM books').all()) {
      const ind = String(bookNames[b.code] || '').trim();
      if (!ind || ind === b.title_ind || (b.title_ind && !overwrite)) continue;
      setBook.run(ind, b.id);
      result.books++;
    }
    const setToc = db.prepare('UPDATE toc SET title_ind = ? WHERE id = ?');
    const touched = new Set();
    // Aynı sayfada aynı başlık birden çok kez geçebilir ("Sual", "Sual"): karşılıklar sırayla verilir.
    const queues = new Map(); // "kod|sayfa|başlık" -> [Endonezyaca başlıklar]
    for (const [code, rows] of Object.entries(listed)) {
      for (const [page, title, ind] of rows) {
        const k = `${code}|${page}|${key(title)}`;
        if (!queues.has(k)) queues.set(k, []);
        queues.get(k).push(String(ind || '').trim());
      }
    }
    const toc = db
      .prepare('SELECT t.id, t.book_id, t.title, t.title_ind, t.page, b.code FROM toc t JOIN books b ON b.id = t.book_id ORDER BY t.book_id, t.pos')
      .all();
    for (const t of toc) {
      const queue = queues.get(`${t.code}|${t.page}|${key(t.title)}`);
      const ind = queue && (queue.length > 1 ? queue.shift() : queue[0]);
      if (t.title_ind && !overwrite) continue;
      if (!ind) {
        if (!t.title_ind) result.tocMissing++;
        continue;
      }
      if (ind === t.title_ind) continue;
      setToc.run(ind, t.id);
      touched.add(t.book_id);
      result.toc++;
    }
    const touch = db.prepare("UPDATE books SET updated_at = datetime('now') WHERE id = ?");
    for (const id of touched) touch.run(id);
  });
  return result;
}

export function summarizeTitles(r) {
  if (!r.exists) return 'Endonezyaca ad / fihrist klasörü (_fihrist) bulunamadı.';
  const parts = [`${r.books} kitap adı`, `${r.toc} fihrist başlığı Endonezyacaya çevrildi`];
  if (r.tocMissing) parts.push(`${r.tocMissing} başlığın sözlükte karşılığı yok`);
  return parts.join(', ');
}
