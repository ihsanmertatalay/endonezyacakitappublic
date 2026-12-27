// Arama motorları için sunucu tarafı sayfa bilgileri.
//
// Site tek sayfalık bir React uygulamasıdır: tarayıcıya giden index.html her adreste aynıdır ve
// içerik JavaScript ile yüklenir. JavaScript çalıştırmayan ya da az çalıştıran tarayıcı botları
// (Yandex, Bing, sosyal ağ önizlemeleri) bu yüzden boş bir sayfa görür. Bu dosya her adres için:
//
//   * <title>, açıklama, canonical, Open Graph / Twitter etiketleri ve JSON-LD yapısal veriyi,
//   * #root içine, botların okuyacağı düz HTML'i (kitap listesi, fihrist, sayfa metni) yazar.
//     React açılınca bu içeriği kendi çizdiğiyle değiştirir; JavaScript açık olan ziyaretçi onu
//     hiç görmez (index.html'deki "js" sınıfı onu gizler).
//   * Olmayan kitap / sayfa / adres için 404 durum kodu döndürür.
//   * Ayrı kitap sayfası yoktur: kitabın adresi ilk sayfasıdır (/oku/kod/ilk-sayfa).
//
// robots.txt ve sitemap.xml de buradan üretilir.
//
// Site adresi: .env'deki SITE_URL (ör. https://alanadi.com); boşsa istekteki adres kullanılır.
// Yayında doldurulması önerilir: site başka bir adresten açılsa da canonical bağlantılar, site
// haritası ve paylaşım önizlemeleri asıl adresi gösterir.
import { PRIVACY } from '../../shared/gizlilik.js';
import { db } from '../db.js';

export const SITE_URL = String(process.env.SITE_URL || '').trim().replace(/\/+$/, '');
const VERIFY = {
  google: String(process.env.GOOGLE_SITE_VERIFICATION || '').trim(),
  yandex: String(process.env.YANDEX_VERIFICATION || '').trim(),
  bing: String(process.env.BING_VERIFICATION || '').trim(),
};

const SITE_NAME = 'Koleksi Risalah Nur';
const SITE_NAME_TR = 'Risale-i Nur Külliyatı';
const AUTHOR = 'Badiuzzaman Said Nursi';
const AUTHOR_TR = 'Bediüzzaman Said Nursî';
const HOME_TITLE = `${SITE_NAME} — terjemahan Indonesia dan teks asli Turki`;
const HOME_DESC =
  'Baca Koleksi Risalah Nur (Risale-i Nur) karya Badiuzzaman Said Nursi: terjemahan Indonesia, teks asli Turki, pencarian, dan unduhan PDF gratis.';
const DESC_MAX = 160;
// Logo / paylaşım görseli değişince artırılır: Google, sosyal ağlar ve tarayıcılar resimleri adresine
// göre önbellekte tutar; adres değişmezse eski logo aylarca görünebilir (bkz. client/index.html).
const IMG_V = '?v=1';

// ---- Yardımcılar ------------------------------------------------------------------------------

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
// JSON-LD bir <script> içinde durur: "</script>" ve benzerleri kaçırılır.
const jsonLd = (obj) =>
  `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

const AR = '\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFF';
const AR_RUN = new RegExp(`[${AR}][${AR}\\s\\u200c\\u200d.,:;!?()«»"'\\-*0-9]*`, 'g');
const HAS_AR = new RegExp(`[${AR}]`);

// Sayfa metninden düz yazı bir açıklama: Arapça ibareler, mealler, dipnot işaretleri ve başlık
// işaretleri atılır, ilk ~160 harf kelime sınırında kesilir.
export function plainSnippet(text, max = DESC_MAX) {
  const s = String(text || '')
    .replace(/\[(?:Meali|Artinya):(?:[^[\]]|\[[^[\]]*\])*\]/g, ' ')
    .replace(/\{(?:\([^)]*\):?|[\w*-]{1,14}:)/g, ' ')
    .replace(/[{}]/g, ' ')
    .replace(AR_RUN, ' ')
    .replace(/(^|\n)#{1,3} /g, '$1')
    .replace(/\* \* \*/g, ' ')
    .replace(/\s+/g, ' ')
    // Aradaki Arapça ibare / meal atılınca noktalamadan önce kalan boşluk
    .replace(/ ([.,;:!?])/g, '$1')
    .trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.–—-]+$/u, '')}…`;
}

// Kitap metni (boş satır = paragraf, # = başlık, * * * = ayraç) -> sade HTML
export function textToHtml(text) {
  const out = [];
  for (const block of String(text || '').split(/\n\s*\n/)) {
    const b = block.trim();
    if (!b) continue;
    const h = /^(#{1,3}) +(.*)$/s.exec(b);
    if (h) out.push(`<h${h[1].length + 2}>${esc(h[2].replace(/\s+/g, ' '))}</h${h[1].length + 2}>`);
    else if (b === '* * *') out.push('<hr>');
    else {
      const lang = HAS_AR.test(b) && !/[A-Za-zÀ-ɏ]/.test(b) ? ' lang="ar" dir="rtl"' : '';
      out.push(`<p${lang}>${esc(b).replace(/\n/g, '<br>')}</p>`);
    }
  }
  return out.join('\n');
}

const iso = (sqlDate) => (sqlDate ? `${String(sqlDate).replace(' ', 'T').slice(0, 19)}Z` : undefined);

// Kapak resminin en büyük kopyası (Endonezyaca kapak varsa o)
function coverUrl(base, b) {
  const pick = (key, widths) => {
    const list = String(widths || '').split(',').map(Number).filter((w) => w > 0);
    return key && list.length ? `${base}/api/kapak/${key}-${Math.max(...list)}.webp` : null;
  };
  return pick(b.cover_ind, b.cover_ind_w) || pick(b.cover, b.cover_w);
}

const bookName = (b) => b.title_ind || b.title;
// Kitabın adresi: ilk sayfası. Ayrı bir kitap sayfası yok; eski /kitap/kod adresleri sunucuda
// 301 ile /oku/kod'a yönlenir (bkz. server/index.js).
const bookPath = (b) => (b.first_page != null ? `/oku/${b.code}/${b.first_page}` : `/oku/${b.code}`);

// ---- Veritabanı sorguları ---------------------------------------------------------------------

let st;
function q() {
  if (st) return st;
  st = {
    books: db.prepare(
      `SELECT b.*, (SELECT COUNT(*) FROM pages p WHERE p.book_id = b.id) AS page_count,
         (SELECT COUNT(*) FROM pages p WHERE p.book_id = b.id AND p.ind_len > 0) AS ind_count,
         (SELECT MIN(no) FROM pages p WHERE p.book_id = b.id) AS first_page
       FROM books b WHERE b.published = 1 ORDER BY b.sort, b.id`,
    ),
    book: db.prepare(
      `SELECT b.*, (SELECT COUNT(*) FROM pages p WHERE p.book_id = b.id) AS page_count,
         (SELECT COUNT(*) FROM pages p WHERE p.book_id = b.id AND p.ind_len > 0) AS ind_count,
         (SELECT MIN(no) FROM pages p WHERE p.book_id = b.id) AS first_page,
         (SELECT MAX(p.updated_at) FROM pages p WHERE p.book_id = b.id) AS pages_updated
       FROM books b WHERE b.code = ? AND b.published = 1`,
    ),
    toc: db.prepare('SELECT title, title_ind, page, level FROM toc WHERE book_id = ? ORDER BY pos'),
    page: db.prepare('SELECT no, section, tr, ind FROM pages WHERE book_id = ? AND no = ?'),
    prev: db.prepare('SELECT no FROM pages WHERE book_id = ? AND no < ? ORDER BY no DESC LIMIT 1'),
    next: db.prepare('SELECT no FROM pages WHERE book_id = ? AND no > ? ORDER BY no LIMIT 1'),
    sitemapBooks: db.prepare(
      `SELECT b.code, b.title, b.title_ind, b.cover, b.cover_w, b.cover_ind, b.cover_ind_w,
         (SELECT MIN(no) FROM pages p WHERE p.book_id = b.id) AS first_page,
         MAX(b.updated_at, COALESCE((SELECT MAX(p.updated_at) FROM pages p WHERE p.book_id = b.id), '')) AS mod
       FROM books b WHERE b.published = 1
         AND EXISTS (SELECT 1 FROM pages p WHERE p.book_id = b.id AND p.ind_len > 0)
       ORDER BY b.sort, b.id`,
    ),
    // Yalnızca Endonezyaca çevirisi olan sayfalar: Türkçe asıl metin başka sitelerde de var.
    sitemapPages: db.prepare(
      `SELECT b.code, p.no, p.updated_at FROM pages p JOIN books b ON b.id = p.book_id
       WHERE b.published = 1 AND p.ind_len > 0 ORDER BY b.sort, b.id, p.no`,
    ),
  };
  return st;
}

// Fihristteki Türkçe başlık -> Endonezyacası ("Birinci Söz > İhtar" gibi bölüm yolları için)
function sectionInd(bookId, section) {
  if (!section) return '';
  const map = new Map(q().toc.all(bookId).filter((t) => t.title_ind).map((t) => [t.title, t.title_ind]));
  return section
    .split(' > ')
    .map((part) => map.get(part) || part)
    .join(' > ');
}

// ---- Sayfa bilgileri --------------------------------------------------------------------------

const crumbs = (base, items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name,
    item: `${base}${path}`,
  })),
});

const crumbHtml = (items) =>
  `<nav aria-label="breadcrumb"><ol>${items
    .map(([name, path], i) => (i === items.length - 1 ? `<li>${esc(name)}</li>` : `<li><a href="${esc(path)}">${esc(name)}</a></li>`))
    .join('')}</ol></nav>`;

function homePage(base) {
  // Kitaplık sayfası gibi: Endonezyaca görünümde yalnızca çevirisi tamamlanmış kitaplar listelenir.
  const books = q().books.all().filter((b) => b.page_count > 0 && b.ind_count >= b.page_count);
  const group = (g) =>
    books
      .filter((b) => (g === 'buyuk' ? b.grp === 'buyuk' : b.grp !== 'buyuk'))
      .map((b) => {
        const other = b.title_ind && b.title_ind !== b.title ? ` <span lang="tr">(${esc(b.title)})</span>` : '';
        return `<li><a href="${esc(bookPath(b))}">${esc(bookName(b))}</a>${other}</li>`;
      })
      .join('\n');
  return {
    title: HOME_TITLE,
    description: HOME_DESC,
    path: '/',
    type: 'website',
    ld: [
      {
        // Arama sonuçlarında görünen site logosu (bkz. marka/)
        '@context': 'https://schema.org',
        '@type': 'Organization',
        '@id': `${base}/#organization`,
        name: SITE_NAME,
        alternateName: SITE_NAME_TR,
        url: `${base}/`,
        logo: { '@type': 'ImageObject', url: `${base}/icon-512.png${IMG_V}`, width: 512, height: 512 },
        image: `${base}/og.jpg${IMG_V}`,
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: SITE_NAME,
        alternateName: SITE_NAME_TR,
        url: `${base}/`,
        inLanguage: ['id', 'tr'],
        publisher: { '@id': `${base}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: { '@type': 'EntryPoint', urlTemplate: `${base}/ara?q={search_term_string}` },
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: SITE_NAME,
        itemListElement: books.map((b, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${base}${bookPath(b)}`,
          name: bookName(b),
        })),
      },
    ],
    body: `<h1>${esc(SITE_NAME)}</h1>
<p>${esc(HOME_DESC)}</p>
${[
  ['buyuk', 'Buku Besar'],
  ['kucuk', 'Buku Kecil'],
]
  .map(([g, label]) => (group(g) ? `<h2>${label}</h2>\n<ul>\n${group(g)}\n</ul>` : ''))
  .join('\n')}
<p><a href="/indir">Unduh PDF</a></p>`,
  };
}

// Kitabın fihristi (botlar için kitabın bütün bölümlerine bağlantı); ilk sayfanın altında durur.
function tocHtml(b) {
  const toc = q().toc.all(b.id);
  if (!toc.length) return '';
  const li = toc.map(
    (t) => `<li${t.level ? ` data-level="${t.level}"` : ''}><a href="/oku/${esc(b.code)}/${t.page}">${esc(t.title_ind || t.title)}</a></li>`,
  );
  return `<h2>Daftar isi</h2>\n<ul>\n${li.join('\n')}\n</ul>\n`;
}

function readerPage(base, code, rawPage) {
  const b = q().book.get(code);
  if (!b) return null;
  const name = bookName(b);
  const no = rawPage == null ? b.first_page : /^\d+$/.test(rawPage) ? Number(rawPage) : NaN;
  const p = Number.isInteger(no) ? q().page.get(b.id, no) : null;
  if (!p) return null;
  const path = `/oku/${b.code}/${p.no}`;
  const hasInd = Boolean(p.ind.trim());
  const section = sectionInd(b.id, p.section);
  const lastSection = section.split(' > ').pop();
  const prev = q().prev.get(b.id, p.no)?.no;
  const next = q().next.get(b.id, p.no)?.no;
  const snippet = plainSnippet(hasInd ? p.ind : p.tr, DESC_MAX - 40);
  const isFirst = p.no === b.first_page;
  const description = plainSnippet(
    isFirst && b.description_ind
      ? b.description_ind
      : `${name}${lastSection && lastSection !== name ? `, ${lastSection}` : ''}, halaman ${p.no}. ${snippet}`,
  );
  const image = coverUrl(base, b);
  const items = [[SITE_NAME, '/'], [name, bookPath(b)], ...(isFirst ? [] : [[`Halaman ${p.no}`, path]])];
  // Kitabın ilk sayfası kitabın kendisini de temsil eder (eskiden ayrı bir kitap sayfası vardı).
  const bookLd = {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name,
    ...(b.title_ind && b.title_ind !== b.title ? { alternateName: b.title } : {}),
    author: { '@type': 'Person', name: AUTHOR, alternateName: b.author || AUTHOR_TR },
    inLanguage: 'id',
    url: `${base}${path}`,
    ...(image ? { image } : {}),
    ...(b.page_count ? { numberOfPages: b.page_count } : {}),
    ...(b.pages_updated ? { dateModified: iso(b.pages_updated) } : {}),
    isPartOf: { '@type': 'CreativeWorkSeries', name: SITE_NAME, url: `${base}/` },
    translationOfWork: { '@type': 'Book', name: b.title, inLanguage: 'tr', author: { '@type': 'Person', name: AUTHOR_TR } },
  };
  return {
    title: isFirst ? `${name} · ${SITE_NAME}` : `${name} · Halaman ${p.no} · ${SITE_NAME}`,
    description,
    path,
    type: 'article',
    image,
    // Endonezyacası olmayan sayfa Türkçe asıl metni gösterir; o metin başka sitelerde zaten var.
    noindex: !hasInd,
    prev: prev != null ? `/oku/${b.code}/${prev}` : null,
    next: next != null ? `/oku/${b.code}/${next}` : null,
    ld: isFirst ? [bookLd, crumbs(base, items)] : [crumbs(base, items)],
    body: `${crumbHtml(items)}
<h1>${esc(name)}${isFirst ? '' : ` · Halaman ${p.no}`}</h1>
${section ? `<h2>${esc(section)}</h2>` : ''}
<article${hasInd ? '' : ' lang="tr"'}>
${textToHtml(hasInd ? p.ind : p.tr)}
</article>
${isFirst ? tocHtml(b) : ''}<nav>${[
      prev != null ? `<a href="/oku/${esc(b.code)}/${prev}" rel="prev">Halaman sebelumnya</a>` : '',
      next != null ? `<a href="/oku/${esc(b.code)}/${next}" rel="next">Halaman berikutnya</a>` : '',
    ].filter(Boolean).join(' ')}</nav>`,
  };
}

const simplePage = (title, description, path, body, extra = {}) => ({
  title,
  description,
  path,
  type: 'website',
  body: `<h1>${esc(title.split(' · ')[0])}</h1>\n<p>${esc(description)}</p>\n${body || ''}<p><a href="/">${esc(SITE_NAME)}</a></p>`,
  ...extra,
});

const NOT_FOUND = { status: 404, title: `Halaman tidak ditemukan · ${SITE_NAME}`, description: HOME_DESC, noindex: true, body: '<h1>Halaman tidak ditemukan</h1><p><a href="/">Beranda</a></p>' };

// Adres -> sayfa bilgisi
export function routeMeta(pathname, base) {
  const parts = pathname.split('/').filter(Boolean).map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });
  const [a, b, c] = parts;
  let meta = null;
  if (parts.length === 0) meta = homePage(base);
  else if (a === 'oku' && (parts.length === 2 || parts.length === 3)) {
    // /oku/kod (sayfasız) adresi kitabın ilk sayfasıyla aynı içeriği gösterir; canonical oraya işaret eder.
    meta = readerPage(base, b, c);
  } else if (a === 'indir' && parts.length === 1)
    meta = simplePage(
      `Unduh PDF · ${SITE_NAME}`,
      'Unduh gratis seluruh buku Risalah Nur berbahasa Indonesia dalam format PDF; baca tanpa internet, cetak, dan bagikan.',
      '/indir',
    );
  else if (a === 'gizlilik' && parts.length === 1) {
    const g = PRIVACY.ind;
    meta = simplePage(`${g.title} · ${SITE_NAME}`, g.intro, '/gizlilik',
      `<p>${esc(g.updated)}</p>\n` + g.sections.map((x) => `<h2>${esc(x.h)}</h2>\n<p>${esc(x.p)}</p>`).join('\n') + '\n');
  } else if (a === 'ara' && parts.length === 1)
    meta = simplePage(`Pencarian · ${SITE_NAME}`, HOME_DESC, '/ara', '', { noindex: true });
  // Okuyucunun yalnızca kendi cihazındaki bilgiler: arama motoruna gerek yok
  else if (a === 'bellikler' && parts.length === 1)
    meta = simplePage(`Catatan saya · ${SITE_NAME}`, HOME_DESC, '/bellikler', '', { noindex: true });
  else if (a === 'admin') meta = { title: `Pengelolaan · ${SITE_NAME}`, description: '', noindex: true, body: '' };
  return meta ? { status: 200, ...meta } : NOT_FOUND;
}

// ---- index.html'e yazma -----------------------------------------------------------------------

export function siteBase(req) {
  return SITE_URL || `${req.protocol}://${req.get('host')}`;
}

function headTags(meta, base) {
  const url = meta.path ? `${base}${meta.path}` : null;
  const image = meta.image || `${base}/og.jpg${IMG_V}`;
  const tags = [];
  if (meta.description) tags.push(`<meta name="description" content="${esc(meta.description)}" />`);
  if (meta.noindex) tags.push('<meta name="robots" content="noindex, follow" />');
  else if (url) tags.push(`<link rel="canonical" href="${esc(url)}" />`);
  if (meta.prev) tags.push(`<link rel="prev" href="${esc(base + meta.prev)}" />`);
  if (meta.next) tags.push(`<link rel="next" href="${esc(base + meta.next)}" />`);
  if (VERIFY.google) tags.push(`<meta name="google-site-verification" content="${esc(VERIFY.google)}" />`);
  if (VERIFY.yandex) tags.push(`<meta name="yandex-verification" content="${esc(VERIFY.yandex)}" />`);
  if (VERIFY.bing) tags.push(`<meta name="msvalidate.01" content="${esc(VERIFY.bing)}" />`);
  if (meta.status === 200 && !meta.noindex) {
    tags.push(
      `<meta property="og:site_name" content="${esc(SITE_NAME)}" />`,
      `<meta property="og:type" content="${esc(meta.type || 'website')}" />`,
      `<meta property="og:title" content="${esc(meta.title)}" />`,
      `<meta property="og:description" content="${esc(meta.description)}" />`,
      `<meta property="og:url" content="${esc(url)}" />`,
      `<meta property="og:image" content="${esc(image)}" />`,
      ...(meta.image ? [] : ['<meta property="og:image:width" content="1200" />', '<meta property="og:image:height" content="630" />']),
      '<meta property="og:locale" content="id_ID" />',
      '<meta property="og:locale:alternate" content="tr_TR" />',
      `<meta name="twitter:card" content="${meta.image ? 'summary' : 'summary_large_image'}" />`,
    );
    for (const ld of meta.ld || []) tags.push(jsonLd(ld));
  }
  return tags.map((t) => `    ${t}`).join('\n');
}

export function renderIndex(template, req) {
  const base = siteBase(req);
  const meta = routeMeta(req.path, base);
  let html = template
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(meta.title)}</title>`)
    .replace(/\s*<meta name="description"[^>]*>/, '')
    .replace(/\s*<\/head>/, `\n${headTags(meta, base)}\n  </head>`);
  if (meta.body) html = html.replace('<div id="root"></div>', `<div id="root"><div class="ssr">\n${meta.body}\n</div></div>`);
  return { status: meta.status, html };
}

// ---- robots.txt ve sitemap.xml ----------------------------------------------------------------

export function robotsTxt(base) {
  return [
    'User-agent: *',
    'Disallow: /admin',
    'Disallow: /api/admin/',
    'Disallow: /ara',
    '',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}

let sitemapCache = { at: 0, base: '', xml: '' };
const SITEMAP_TTL = 10 * 60 * 1000;

export function sitemapXml(base) {
  if (sitemapCache.base === base && Date.now() - sitemapCache.at < SITEMAP_TTL) return sitemapCache.xml;
  const books = q().sitemapBooks.all();
  const pages = q().sitemapPages.all();
  // Kapak resmi kitabın ilk sayfasına bağlanır (ayrı kitap sayfası yok).
  const firstImg = new Map(books.map((b) => [`${b.code}/${b.first_page}`, coverUrl(base, b)]));
  const newest = books.reduce((m, b) => (b.mod > m ? b.mod : m), '');
  const url = (loc, lastmod, extra = '') =>
    `<url><loc>${esc(loc)}</loc>${lastmod ? `<lastmod>${iso(lastmod)}</lastmod>` : ''}${extra}</url>`;
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    url(`${base}/`, newest),
    url(`${base}/indir`),
    ...pages.map((p) => {
      const img = firstImg.get(`${p.code}/${p.no}`);
      return url(`${base}/oku/${p.code}/${p.no}`, p.updated_at, img ? `<image:image><image:loc>${esc(img)}</image:loc></image:image>` : '');
    }),
    '</urlset>',
    '',
  ];
  sitemapCache = { at: Date.now(), base, xml: lines.join('\n') };
  return sitemapCache.xml;
}
