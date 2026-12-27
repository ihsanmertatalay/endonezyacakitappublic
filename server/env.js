// .env dosyasını (varsa) yükler. Diğer modüllerden önce içe aktarılmalıdır.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');

const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  try {
    process.loadEnvFile(envFile);
  } catch (e) {
    console.warn('.env okunamadı:', e.message);
  }
}

export const PORT = Number(process.env.PORT) || 3001;
// Boşsa bütün ağ arayüzleri dinlenir; sunucuda ters vekil (Caddy/Nginx) arkasında 127.0.0.1 verin.
export const HOST = (process.env.HOST || '').trim() || undefined;
export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(ROOT, process.env.DATA_DIR)
  : path.join(__dirname, 'data');
export const KUTUPHANE_DIR = path.resolve(ROOT, process.env.KUTUPHANE_DIR || './risale_kutuphanesi');
export const CEVIRI_DIR = path.resolve(ROOT, process.env.CEVIRI_DIR || './endonezyaca_ceviri');
// İndirme sayfasına ilk açılışta eklenecek PDF'lerin klasörü (liste.json: başlık, dil, bağlı kitap).
export const PDF_DIR = path.resolve(ROOT, process.env.PDF_DIR || './pdf_kitaplar');
// Yönetim panelinden yüklenebilecek en büyük PDF (MB). Nginx'teki client_max_body_size bundan büyük olmalı.
export const PDF_MAX_MB = Math.max(1, Number(process.env.PDF_MAX_MB) || 60);
export const IS_PROD = process.env.NODE_ENV === 'production';

fs.mkdirSync(DATA_DIR, { recursive: true });
