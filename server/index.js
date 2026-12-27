import { PORT, HOST, ROOT, DATA_DIR } from './env.js';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import compression from 'compression';
import { db } from './db.js';
import { ensureAdmin } from './auth.js';
import { seedLibrary } from './seed.js';
import { importTranslationFolder, summarize } from './lib/folder-import.js';
import { seedDownloads } from './lib/downloads.js';
import { fillIndonesianTitles, summarizeTitles } from './lib/titles.js';
import { importAllCovers, summarizeCovers } from './lib/cover-import.js';
import { renderIndex, robotsTxt, siteBase, sitemapXml } from './lib/seo.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';

// ---- İlk kurulum --------------------------------------------------------------
if (!db.prepare('SELECT 1 FROM books LIMIT 1').get()) {
  console.log('Veritabanı boş; kitaplar aktarılıyor…');
  const n = seedLibrary();
  console.log(`${n} kitap aktarıldı.`);
  // Hazır çeviri klasörü varsa ilk kurulumda o da aktarılır.
  const ind = importTranslationFolder();
  if (ind.exists && ind.books.length) {
    console.log('Endonezyaca çeviriler aktarıldı:');
    for (const line of summarize(ind)) console.log(line);
  }
  console.log(`Adlar ve fihrist: ${summarizeTitles(fillIndonesianTitles())}`);
  // risale_kutuphanesi/kapaklar/ klasöründeki kapak resimleri
  try {
    console.log(`Kapaklar:\n${summarizeCovers(await importAllCovers()).join('\n')}`);
  } catch (e) {
    console.error('Kapaklar aktarılamadı:', e.message);
  }
}
// pdf_kitaplar/ klasöründeki yeni (ya da değişmiş) PDF'ler indirme sayfasına eklenir.
try {
  const pdf = seedDownloads({ log: console.log });
  if (pdf.added || pdf.updated) console.log(`İndirme sayfası: ${pdf.added} PDF eklendi, ${pdf.updated} PDF yenilendi.`);
} catch (e) {
  console.error('PDF klasörü aktarılamadı:', e.message);
}
const created = ensureAdmin();
if (created) {
  console.log('\n──────── Yönetici hesabı oluşturuldu ────────');
  console.log(`  Kullanıcı adı : ${created.username}`);
  console.log(`  Şifre         : ${created.password}`);
  if (created.generated) console.log(`  (ayrıca ${path.join(DATA_DIR, 'admin-giris.txt')} dosyasına yazıldı)`);
  console.log('─────────────────────────────────────────────\n');
}

// ---- Sunucu -------------------------------------------------------------------
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback');
app.use(compression());
// Büyük gövdeye yalnızca (oturum gerektiren) toplu içe aktarma ucunda izin verilir.
app.use('/api/admin/books/:id/import', express.json({ limit: '60mb' }));
app.use(express.json({ limit: '2mb' }));

app.use('/api/admin', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
}, adminRoutes);
app.use('/api', publicRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Bulunamadı.' }));

// Arama motorları: robots.txt ve site haritası (bkz. server/lib/seo.js)
app.get('/robots.txt', (req, res) => {
  res.type('text/plain; charset=utf-8').setHeader('Cache-Control', 'public, max-age=3600');
  res.send(robotsTxt(siteBase(req)));
});
app.get('/sitemap.xml', (req, res) => {
  res.type('application/xml; charset=utf-8').setHeader('Cache-Control', 'public, max-age=600');
  res.send(sitemapXml(siteBase(req)));
});

// Eski kitap sayfası (/kitap/kod) kaldırıldı: kitaba tıklayınca doğrudan okuyucu açılır.
// Arama motorlarındaki ve paylaşılmış eski bağlantılar kalıcı olarak okuyucuya yönlenir.
app.get('/kitap/:code', (req, res) => {
  const qs = req.originalUrl.indexOf('?');
  res.redirect(301, `/oku/${encodeURIComponent(req.params.code)}${qs >= 0 ? req.originalUrl.slice(qs) : ''}`);
});

// Derlenmiş arayüz (npm run build)
const dist = path.join(ROOT, 'client', 'dist');
if (fs.existsSync(path.join(dist, 'index.html'))) {
  app.use(express.static(dist, { index: false, maxAge: '1h' }));
  app.use('/assets', (req, res) => res.status(404).end());
  // index.html her adres için o sayfanın başlığı, açıklaması ve metniyle gönderilir.
  // Dosya, "npm run build" sonrası sunucu yeniden başlatılmadan da yenilensin diye tarihine bakılır.
  const indexFile = path.join(dist, 'index.html');
  let template = { mtime: 0, html: '' };
  app.get('/{*any}', (req, res) => {
    const mtime = fs.statSync(indexFile).mtimeMs;
    if (mtime !== template.mtime) template = { mtime, html: fs.readFileSync(indexFile, 'utf8') };
    let page;
    try {
      page = renderIndex(template.html, req);
    } catch (e) {
      console.error('SEO bilgisi üretilemedi:', e);
      page = { status: 200, html: template.html };
    }
    res.status(page.status).setHeader('Cache-Control', 'no-cache');
    res.type('html').send(page.html);
  });
} else {
  app.get('/', (req, res) =>
    res
      .type('text/plain; charset=utf-8')
      .send('Arayüz henüz derlenmemiş. Geliştirme için "npm run dev", yayın için "npm run build" ve "npm start" çalıştırın.'),
  );
}

// Hata yakalayıcı
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Dosya çok büyük.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Geçersiz istek gövdesi.' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Sunucu hatası.' : err.message });
});

// Express 5, port açılamazsa hatayı bu geri çağırmaya verir; yakalanmazsa uygulama
// "çalışıyor" yazıp sessizce kapanır.
app.listen(PORT, HOST, (err) => {
  if (err) {
    console.error(
      err.code === 'EADDRINUSE'
        ? `HATA: ${PORT} portu başka bir program tarafından kullanılıyor. .env dosyasında PORT değerini boş bir portla değiştirin.`
        : `HATA: sunucu başlatılamadı: ${err.message}`,
    );
    process.exit(1);
  }
  console.log(`Kitaplık sunucusu çalışıyor:  http://${HOST || 'localhost'}:${PORT}`);
});
