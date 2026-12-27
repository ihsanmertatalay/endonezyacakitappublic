// Veritabanının tutarlı bir yedeğini alır (sunucu çalışırken de güvenlidir).
//
//   npm run yedek            -> server/data/yedek/kitaplik-YYYYAAGG-SSDD.db  (son 14 yedek saklanır)
//   npm run yedek -- 30      -> son 30 yedek saklanır
import fs from 'node:fs';
import path from 'node:path';
import { backup } from 'node:sqlite';
import { DATA_DIR } from './env.js';
import { db } from './db.js';

const keep = Math.max(1, parseInt(process.argv[2], 10) || 14);
const dir = path.join(DATA_DIR, 'yedek');
fs.mkdirSync(dir, { recursive: true });

const d = new Date();
const p = (n) => String(n).padStart(2, '0');
const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
const file = path.join(dir, `kitaplik-${stamp}.db`);

await backup(db, file);
db.close();
console.log(`Yedek alındı: ${file} (${(fs.statSync(file).size / 1048576).toFixed(1)} MB)`);

// Eski yedekleri sil.
const old = fs.readdirSync(dir).filter((f) => /^kitaplik-d{8}-d{4}.db$/.test(f)).sort();
for (const f of old.slice(0, Math.max(0, old.length - keep))) {
  fs.rmSync(path.join(dir, f));
  console.log(`Eski yedek silindi: ${f}`);
}
