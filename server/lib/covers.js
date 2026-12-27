// Kapak resimleri: yüklenen resimden sitede kullanılacak küçük WebP kopyalarını üretir.
//
//   * Resim 2:3 oranında (kitap kapağı) ortadan kırpılır ve COVER_WIDTHS genişliklerinde kaydedilir;
//     aslından büyük kopya üretilmez. Tarayıcı, ekrana uygun olanı kendisi seçer (srcset).
//   * Dosyalar server/data/kapak/ klasöründe "<anahtar>-<genişlik>.webp" adıyla durur. Anahtar her
//     yüklemede değiştiği için dosyalar tarayıcıda süresiz önbelleğe alınabilir.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DATA_DIR } from '../env.js';

export const COVER_DIR = path.join(DATA_DIR, 'kapak');
fs.mkdirSync(COVER_DIR, { recursive: true });

export const COVER_WIDTHS = [160, 320, 480, 720];
export const COVER_MAX_MB = 15;
const RATIO = 1.5; // yükseklik / genişlik
const FORMATS = new Set(['jpeg', 'png', 'webp', 'gif', 'tiff', 'heif']);
export const COVER_FILE_RE = /^[a-f0-9]{10}-\d{2,4}\.webp$/;

const httpError = (status, message) => Object.assign(new Error(message), { status });

// Veritabanındaki (anahtar, "160,320,480") çiftinden arayüze giden nesne
export function coverDto(key, widths) {
  if (!key) return null;
  const list = String(widths || '').split(',').map(Number).filter((w) => w > 0);
  return list.length ? { key, widths: list } : null;
}

export function removeCover(key, widths) {
  for (const w of coverDto(key, widths)?.widths || []) {
    fs.rmSync(path.join(COVER_DIR, `${key}-${w}.webp`), { force: true });
  }
}

// İstek gövdesindeki (ham) resmi belleğe okur.
export function receiveImage(req) {
  const max = COVER_MAX_MB * 1024 * 1024;
  const tooBig = () => httpError(413, `Resim çok büyük (en fazla ${COVER_MAX_MB} MB).`);
  return new Promise((resolve, reject) => {
    if (Number(req.headers['content-length']) > max) return reject(tooBig());
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > max) {
        req.destroy();
        return reject(tooBig());
      }
      return chunks.push(chunk);
    });
    req.on('end', () => (size ? resolve(Buffer.concat(chunks)) : reject(httpError(400, 'Resim gönderilmedi.'))));
    req.on('error', () => reject(httpError(400, 'Resim yüklenemedi (bağlantı kesildi).')));
    return undefined;
  });
}

// Resmi işleyip kopyalarını yazar: { key, widths }
export async function saveCover(buffer) {
  let sharp;
  try {
    sharp = (await import('sharp')).default;
  } catch {
    throw httpError(500, 'Resim işleme modülü (sharp) kurulu değil; sunucuda "npm ci" çalıştırın.');
  }

  let meta;
  try {
    meta = await sharp(buffer).metadata();
  } catch {
    meta = null;
  }
  if (!meta?.width || !meta?.height || !FORMATS.has(meta.format)) {
    throw httpError(400, 'Bu dosya desteklenen bir resim değil (JPG, PNG ya da WebP yükleyin).');
  }
  // EXIF yönü 5-8 ise resim yan yatmıştır: en ve boy yer değiştirir.
  const [w, h] = meta.orientation >= 5 ? [meta.height, meta.width] : [meta.width, meta.height];
  const cropped = Math.floor(Math.min(w, h / RATIO)); // 2:3 kırpıldıktan sonraki genişlik
  if (cropped < 60) throw httpError(400, 'Resim çok küçük; en az 160 piksel genişliğinde bir kapak yükleyin.');

  const widths = COVER_WIDTHS.filter((x) => x <= cropped);
  if (cropped < COVER_WIDTHS.at(-1) && !widths.includes(cropped)) widths.push(cropped);

  const key = crypto.randomBytes(5).toString('hex');
  const written = [];
  try {
    for (const width of widths) {
      const file = path.join(COVER_DIR, `${key}-${width}.webp`);
      written.push(file);
      await sharp(buffer)
        .rotate() // EXIF yönünü uygula
        .resize(width, Math.round(width * RATIO), { fit: 'cover', position: 'centre' })
        .webp({ quality: 82, effort: 5 })
        .toFile(file);
    }
  } catch (e) {
    for (const file of written) fs.rmSync(file, { force: true });
    throw httpError(400, 'Resim işlenemedi; dosya bozuk olabilir.');
  }
  return { key, widths };
}

// Kapak yükleme / kaldırma uçlarını bir yönlendiriciye ekler.
//   base:    '/books/:id' gibi yol        table: sütunları (<field>, <field>_w) olan tablo
//   find:    (id) => satır ya da hata     reply: (id) => yanıt gövdesi
//   field:   sütun adı ('cover' ya da Endonezyaca kapak için 'cover_ind')
//   path:    uç adı ('cover' -> PUT/DELETE <base>/cover)
export function addCoverRoutes(router, { base, table, find, reply, db, field = 'cover', path: name = 'cover' }) {
  const set = db.prepare(`UPDATE ${table} SET ${field} = ?, ${field}_w = ?, updated_at = datetime('now') WHERE id = ?`);

  router.put(`${base}/${name}`, async (req, res) => {
    const row = find(req.params.id);
    const saved = await saveCover(await receiveImage(req));
    try {
      set.run(saved.key, saved.widths.join(','), row.id);
    } catch (e) {
      removeCover(saved.key, saved.widths.join(','));
      throw e;
    }
    removeCover(row[field], row[`${field}_w`]);
    res.json(reply(row.id));
  });

  router.delete(`${base}/${name}`, (req, res) => {
    const row = find(req.params.id);
    set.run('', '', row.id);
    removeCover(row[field], row[`${field}_w`]);
    res.json(reply(row.id));
  });
}
