// Kitap kapaklarını üretir (Endonezyaca ve Türkçe): risale_kutuphanesi/kapaklar_ind/ ve kapaklar/
//
//   node marka/kapak/uret.mjs                 -> hepsi
//   node marka/kapak/uret.mjs sozler ramazan  -> yalnızca seçilenler
//   node marka/kapak/uret.mjs --onizleme      -> yalnızca önizleme resimleri (var olan kapaklardan)
//
// Büyük kitaplar: altın yaldızlı, kumaş ciltli bir takım; zemininde batik, kenarlarında tumpal, altında
// takımada haritası vardır. Her kitabın rengi, batik deseni ve rozeti ayrıdır.
// Küçük kitaplar: konusuna göre çizilmiş bir Nusantara manzarası (sahneler.mjs) ve altında batik şerit.
// Bütün çizimler bu klasördeki kodla üretilir; dışarıdan resim kullanılmaz (yalnız haritanın ana hattı
// kamu malı Natural Earth verisindendir: harita.mjs).
// Gerekenler: Playwright (Chromium) ve npm install ile gelen yazı tipleri.
// Sonra siteye almak için:  npm run kapak-aktar -- --ustune-yaz
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { H, W, circle, f, glow, lin, path as P, rect, resetIds, ring, rng, rosette, spark } from './cizim.mjs';
import { BATIK, nusantara, tumpal } from './batik.mjs';
import { SAHNE } from './sahneler.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '../..');
const LIB = path.join(ROOT, 'risale_kutuphanesi');
const TMP = path.join(HERE, '.gecici.html');

const books = JSON.parse(fs.readFileSync(path.join(LIB, 'kitaplar.json'), 'utf8'));
const indNames = JSON.parse(fs.readFileSync(path.join(ROOT, 'endonezyaca_ceviri/_fihrist/kitaplar.json'), 'utf8'));

// Büyük kitaplar: [koyu zemin, açık zemin], rozetin kol sayısı ve biçimi
const BIG = {
  sozler: { c: ['#5a0f1c', '#8f1f2f'], n: 12, k: 5, l: 4, in: 0.36 },
  mektubat: { c: ['#0a3a33', '#13695a'], n: 10, k: 4, l: 3, in: 0.4 },
  lemalar: { c: ['#10244f', '#24478c'], n: 16, k: 7, l: 4, in: 0.42 },
  sualar: { c: ['#5a3508', '#96611a'], n: 24, k: 10, l: 2, in: 0.5 },
  mesnevi: { c: ['#33184f', '#5e3489'], n: 8, k: 3, l: 4, in: 0.32 },
  isarat: { c: ['#083c47', '#14707c'], n: 14, k: 5, l: 3, in: 0.44 },
  stgayb: { c: ['#5e280b', '#a04c1a'], n: 9, k: 4, l: 3, in: 0.38 },
  tarihce: { c: ['#26370f', '#4d6a24'], n: 12, k: 4, l: 3, in: 0.46 },
  asamusa: { c: ['#4a1238', '#7f2b62'], n: 10, k: 3, l: 4, in: 0.36 },
  imankufur: { c: ['#16233c', '#364d74'], n: 8, k: 2, l: 4, in: 0.4 },
  barla: { c: ['#53190f', '#8c3626'], n: 18, k: 7, l: 3, in: 0.44 },
  kastamonu: { c: ['#0c4026', '#1f7448'], n: 20, k: 8, l: 3, in: 0.48 },
  emirdag1: { c: ['#262158', '#4a4394'], n: 12, k: 3, l: 4, in: 0.3 },
  emirdag2: { c: ['#4c370c', '#87672a'], n: 12, k: 3, l: 4, in: 0.3 },
  muhakemat: { c: ['#17343b', '#336670'], n: 7, k: 3, l: 3, in: 0.36 },
};
// Başlığın satırları (yazılmayanlar tek satır)
const LINES_IND = {
  mesnevi: ['Al-Matsnawi', 'an-Nuri'], isarat: ['Isyarat', 'al-I’jaz'], stgayb: ['Stempel', 'Pengesahan Gaib'], tarihce: ['Riwayat', 'Hidup'], asamusa: ['Tongkat', 'Musa'],
  imankufur: ['Perbandingan', 'Iman dan Kekufuran'], barla: ['Lampiran', 'Barla'], kastamonu: ['Lampiran', 'Kastamonu'], emirdag1: ['Lampiran', 'Emirdağ', '1'], emirdag2: ['Lampiran', 'Emirdağ', '2'],
  ayetkubra: ['Al-Ayat', 'al-Kubra'], bcevab: ['Badiuzzaman', 'Menjawab'], dvan: ['Mahkamah', 'Militer'], elhuccet: ['Al-Hujjah', 'az-Zahra'], e_nezerre: ['Ana dan', 'Zarah'], gencreh: ['Panduan', 'Pemuda'],
  haknurlari: ['Cahaya-Cahaya', 'Hakikat'], hanimreh: ['Panduan', 'Kaum Wanita'], hasir: ['Risalah', 'Kebangkitan'], hastalar: ['Risalah', 'Orang Sakit'], hizmetreh: ['Panduan', 'Khidmah'], hutbe: ['Khotbah', 'Syam'],
  ictihad: ['Risalah', 'Ijtihad'], ihlas: ['Risalah', 'Ikhlas'], imanhak: ['Hakikat-Hakikat', 'Iman'], ksozler: ['Kalimat-Kalimat', 'Kecil'], latifnukte: ['Nuktah-Nuktah', 'Indah'], meyve: ['Risalah', 'Buah'], miftah: ['Miftahul', 'Iman'],
  mirackamer: ['Mikraj dan', 'Terbelahnya Bulan'], mirkatsunne: ['Tangga', 'Sunnah'], nurcesme: ['Mata Air', 'Nur'], nuralemi: ['Sebuah Kunci', 'Alam Nur'], nurilkka: ['Gerbang', 'Pertama Nur'], otuzuc: ['Tiga Puluh', 'Tiga Jendela'],
  rahmetsefkat: ['Obat-Obat Rahmat', 'dan Kasih Sayang'], ramazan: ['Ramadan', 'Hemat · Syukur'], sunuhat: ['Sunuhat', 'Thulu’at · Isyarat'], tabiat: ['Risalah', 'Tabiat'], uhuvvet: ['Risalah', 'Ukhuwah'], yirmiuc: ['Kalimat Kedua', 'Puluh Tiga'], zuhretunnur: ['Zuhratun', 'Nur'],
};
const LINES_TR = {
  tarihce: ['Tarihçe-i', 'Hayat'], mesnevi: ['Mesnevî-i', 'Nuriye'], isarat: ['İşârâtü’l-', 'İ’caz'], stgayb: ['Sikke-i', 'Tasdik-i', 'Gaybî'], asamusa: ['Asâ-yı', 'Mûsa'],
  imankufur: ['İman ve Küfür', 'Muvazeneleri'], barla: ['Barla', 'Lâhikası'], kastamonu: ['Kastamonu', 'Lâhikası'], emirdag1: ['Emirdağ', 'Lâhikası', '1'], emirdag2: ['Emirdağ', 'Lâhikası', '2'],
  bcevab: ['Bediüzzaman', 'Cevap Veriyor'], dvan: ['Divan-ı', 'Harb-i Örfî'], gencreh: ['Gençlik', 'Rehberi'], haknurlari: ['Hakikat', 'Nurları'], hanimreh: ['Hanımlar', 'Rehberi'], hasir: ['Haşir', 'Risalesi'],
  hastalar: ['Hastalar', 'Risalesi'], hizmetreh: ['Hizmet', 'Rehberi'], hutbe: ['Hutbe-i', 'Şamiye'], ictihad: ['İçtihad', 'Risalesi'], ihlas: ['İhlas', 'Risalesi'], imanhak: ['İman', 'Hakikatleri'],
  ksozler: ['Küçük', 'Sözler'], latifnukte: ['Latif', 'Nükteler'], meyve: ['Meyve', 'Risalesi'], miftah: ['Miftah-ul', 'İman'], mirackamer: ['Mirac ve', 'Şakk-ı Kamer'], mirkatsunne: ['Mirkat-üs', 'Sünnet'],
  nurcesme: ['Nur', 'Çeşmesi'], nuralemi: ['Nur Aleminin', 'Bir Anahtarı'], nurilkka: ['Nur’un', 'İlk Kapısı'], otuzuc: ['Otuzüç', 'Pencere'], rahmetsefkat: ['Rahmet ve', 'Şefkat İlaçları'],
  ramazan: ['Ramazan', 'İktisad · Şükür'], sunuhat: ['Sünuhat', 'Tüluhat · İşârat'], tabiat: ['Tabiat', 'Risalesi'], uhuvvet: ['Uhuvvet', 'Risalesi'], yirmiuc: ['Yirmi', 'Üçüncü Söz'],
  zuhretunnur: ['Zühret-ün', 'Nur'], ayetkubra: ['Âyet-ül', 'Kübra'], e_nezerre: ['Ene', 've Zerre'],
};

const GOLD = [[0, '#8f6420'], [0.12, '#f7e2a2'], [0.27, '#c99a3d'], [0.44, '#fff0bd'], [0.6, '#b98529'], [0.78, '#f3d88f'], [1, '#93661f']];
const DISPLAY = "'Yeseva One'"; // başlıklar
const BODY = "'Philosopher'"; // yazar ve seri adı
// max: en çok genişlik; taşan yazı tarayıcıda ölçülüp küçültülür (bkz. fit)
const text = (x, y, size, str, fill, { font = BODY, weight = 400, ls = 0, max = 0, extra = '' } = {}) =>
  `<text x="${f(x + ls / 2)}" y="${f(y)}" font-family="${font}" font-size="${f(size)}" font-weight="${weight}" letter-spacing="${ls}" text-anchor="middle" fill="${fill}"${max ? ` data-max="${max}"` : ''} ${extra}>${str}</text>`;
const SERI = { ind: 'KOLEKSI RISALAH NUR', tr: 'RİSALE-İ NUR KÜLLİYATI' };
const YAZAR = { ind: 'Badiuzzaman Said Nursi', tr: 'Bediüzzaman Said Nursî' };
const lines = (b, lang) => (lang === 'ind' ? LINES_IND[b.kod] || [indNames[b.kod]] : LINES_TR[b.kod] || [b.ad]);

const DEFS = `<filter id="yumusak" x="-30%" y="-200%" width="160%" height="500%"><feGaussianBlur stdDeviation="9"/></filter>
<filter id="kagit" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  .9 .9 .9 0 -1.05"/></filter>
<filter id="kabartma" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.1" flood-color="#000" flood-opacity=".55"/></filter>
<filter id="golge" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="7" flood-color="#000" flood-opacity=".45"/></filter>
<filter id="isik" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="0" stdDeviation="9" flood-color="#fff" flood-opacity=".75"/></filter>
<pattern id="kumas" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 1H4M0 3H4" stroke="#fff" stroke-opacity=".07" stroke-width="1"/><path d="M1 0V4M3 0V4" stroke="#000" stroke-opacity=".13" stroke-width="1"/></pattern>`;

// Kitap hissi: sırt çukuru, kenar parlaması, köşeler
function binding(cloth) {
  const [i, d] = lin([[0, '#000', 0.42], [0.012, '#fff', 0.16], [0.04, '#000', 0.05], [0.055, '#000', 0.34], [0.068, '#fff', 0.2], [0.085, '#fff', 0.03], [0.5, '#fff', 0], [0.985, '#000', 0], [1, '#000', 0.28]], 0, 0, 1, 0);
  const [j, d2] = lin([[0, '#fff', 0.14], [0.02, '#fff', 0], [0.97, '#000', 0], [1, '#000', 0.25]]);
  return d + d2 + rect(0, 0, W, H, `url(#${i})`) + rect(0, 0, W, H, `url(#${j})`) + (cloth ? '' : rect(0, 0, W, H, '#fff', 'filter="url(#kagit)" opacity=".16" style="mix-blend-mode:soft-light"'));
}

// Büyük kitaplarda batik deseni: [ad, boyu]
const BATIK_BIG = { sozler: ['kawung', 66], mektubat: ['ceplok', 74], lemalar: ['truntum', 60], sualar: ['parang', 62], mesnevi: ['kawung', 66], isarat: ['mega', 108], stgayb: ['ceplok', 74], tarihce: ['truntum', 60], asamusa: ['parang', 62], imankufur: ['kawung', 66], barla: ['mega', 108], kastamonu: ['ceplok', 74], emirdag1: ['truntum', 60], emirdag2: ['truntum', 60], muhakemat: ['parang', 62] };

function big(b, lang) {
  const s = BIG[b.kod];
  const [gi, gd] = lin(GOLD, 0, 0, W, H, 'gradientUnits="userSpaceOnUse"');
  const gold = `url(#${gi})`;
  const st = (w, extra = '') => `stroke="${gold}" stroke-width="${w}" stroke-linejoin="round" ${extra}`;
  const [bi, bd] = lin([[0, s.c[1]], [0.55, s.c[0]], [1, s.c[0]]], 0, 0, 0.35, 1);
  const cx = 316; // sırt payı yüzünden orta biraz sağda
  const [L, R0, T, B] = [66, 566, 38, 862];
  const [bat, size] = BATIK_BIG[b.kod];
  const [pi, pd] = BATIK[bat](size, '#fff');
  const [gp, gpd] = BATIK[bat](size * 0.62, '#f3d88f');
  // Çerçeve: dışta çift çizgi, arasında altın batik şerit; içte üst ve altta tumpal
  const box = (d, r = 0) => `M${L + d + r} ${T + d}H${R0 - d - r}${r ? `A${r} ${r} 0 0 0 ${R0 - d} ${T + d + r}` : ''}V${B - d - r}${r ? `A${r} ${r} 0 0 0 ${R0 - d - r} ${B - d}` : ''}H${L + d + r}${r ? `A${r} ${r} 0 0 0 ${L + d} ${B - d - r}` : ''}V${T + d + r}${r ? `A${r} ${r} 0 0 0 ${L + d + r} ${T + d}` : ''}Z`;
  const strip = P(box(5) + box(31), `url(#${gp})`, 'fill-rule="evenodd" opacity=".95"');
  const frame = strip + P(box(0), 'none', st(4)) + P(box(5), 'none', st(1.3)) + P(box(31), 'none', st(1.3)) + P(box(36), 'none', st(3.4)) + P(box(46, 20), 'none', st(1.5));
  const inner = P(box(36), s.c[0], 'opacity=".78"');
  const rows = tumpal(L + 68, R0 - 68, T + 52, 40, 11, 1, gold, 1.7) + tumpal(L + 68, R0 - 68, B - 52, 40, 11, -1, gold, 1.7);
  const seri = text(cx, 172, 21, SERI[lang], gold, { weight: 700, ls: 4.6, max: 372 }) + P(`M${cx - 150} 188H${cx - 16}M${cx + 16} 188H${cx + 150}`, 'none', st(1.4)) + spark(cx, 188, 10, gold);
  const my = 290; const mr = 74;
  const medal = glow(cx, my, 230, s.c[1], 0.95) + P(rosette(cx, my, mr, s.n, { k: s.k, layers: s.l, inner: s.in }), 'none', st(1.8)) + P(ring(cx, my, mr + 5), 'none', st(2.8)) + P(ring(cx, my, mr + 11), 'none', st(1.1)) +
    Array.from({ length: s.n }, (_, k) => { const t = (k / s.n) * Math.PI * 2; return circle(cx + Math.sin(t) * (mr + 19), my - Math.cos(t) * (mr + 19), 2.4, gold); }).join('') + circle(cx, my, mr * 0.13, gold);
  const ls = lines(b, lang);
  const num = /^\d$/.test(ls.at(-1)) ? ls.at(-1) : '';
  const tl = num ? ls.slice(0, -1) : ls;
  const fs0 = tl.length > 2 ? 60 : tl.length > 1 ? 70 : 92;
  const lh = fs0 * 1.08;
  const ty = 486 - ((tl.length - 1) * lh) / 2 - (num ? 22 : 0);
  let title = tl.map((t, k) => text(cx, ty + k * lh + fs0 * 0.3, fs0, t, gold, { font: DISPLAY, max: 384 })).join('');
  if (num) { const y = ty + (tl.length - 1) * lh + 62; title += P(ring(cx, y, 22), 'none', st(2.4)) + text(cx, y + 10, 29, num, gold, { font: DISPLAY }); }
  const map = nusantara(cx, 648, 356, gold, `stroke="${s.c[0]}" stroke-width="1.2"`);
  const foot = text(cx, 752, 25, YAZAR[lang], gold, { weight: 700, ls: 0.8, max: 340 });
  return gd + bd + pd + gpd + rect(0, 0, W, H, `url(#${bi})`) + rect(0, 0, W, H, `url(#${pi})`, 'opacity=".12"') + inner + rect(L + 36, T + 36, R0 - L - 72, B - T - 72, `url(#${pi})`, 'opacity=".045"') + rect(0, 0, W, H, 'url(#kumas)') + `<g filter="url(#kabartma)">${frame}${rows}${seri}${medal}${title}${foot}${map}</g>` + binding(true);
}

// Küçük kitaplarda alt şerit: [zemin, batik]
const BAND = {
  ayetkubra: ['#141a44', 'truntum'], bcevab: ['#3a1a10', 'kawung'], dvan: ['#471614', 'parang'], elhuccet: ['#0a2e3b', 'ceplok'], e_nezerre: ['#0b1a44', 'mega'], gencreh: ['#1d4f37', 'kawung'], haknurlari: ['#062a38', 'mega'],
  hanimreh: ['#7a2f4a', 'truntum'], hasir: ['#7d2a1c', 'ceplok'], hastalar: ['#235a5c', 'kawung'], hizmetreh: ['#1c1b3c', 'parang'], hutbe: ['#3a1a28', 'ceplok'], ictihad: ['#3f5262', 'kawung'], ihlas: ['#1f5c78', 'mega'],
  imanhak: ['#4a2e1a', 'parang'], konferans: ['#141d47', 'truntum'], ksozler: ['#2f5f3c', 'ceplok'], latifnukte: ['#0a3552', 'mega'], meyve: ['#4a1738', 'kawung'], miftah: ['#0a332f', 'ceplok'], mirackamer: ['#17173f', 'truntum'],
  mirkatsunne: ['#1f5449', 'parang'], munacat: ['#0a1a3e', 'mega'], munazarat: ['#33203a', 'parang'], nurcesme: ['#1f5a5c', 'kawung'], nuralemi: ['#2a1540', 'truntum'], nurilkka: ['#5a2a1c', 'ceplok'], otuzuc: ['#2c1a11', 'kawung'],
  rahmetsefkat: ['#2c6a48', 'mega'], ramazan: ['#1f1a48', 'truntum'], sunuhat: ['#1d3f7a', 'mega'], tabiat: ['#1f5a38', 'parang'], uhuvvet: ['#3a4a3c', 'ceplok'], yirmiuc: ['#0c2c3c', 'kawung'], zuhretunnur: ['#2a1450', 'truntum'],
};

function small(b, lang) {
  const sc = SAHNE[b.kod];
  if (!sc) throw new Error(`${b.kod} için sahne yok`);
  const ink = sc.ink || (sc.dark ? '#fff6e0' : '#1c2f33');
  const fx = sc.dark ? 'filter="url(#golge)"' : 'filter="url(#isik)"';
  const cx = 312;
  const [ti, td] = lin([[0, sc.dark ? '#000' : '#fff', sc.dark ? 0.34 : 0.5], [1, sc.dark ? '#000' : '#fff', 0]]);
  const [gi, gd] = lin(GOLD, 0, 0, W, 0, 'gradientUnits="userSpaceOnUse"');
  const gold = `url(#${gi})`;
  const [band, bat] = BAND[b.kod];
  const [pi, pd] = BATIK[bat](bat === 'mega' ? 62 : 42, '#f0d48c');
  const ls = lines(b, lang);
  const s1 = ls.length > 2 ? 62 : ls.length > 1 ? 74 : 90;
  let y = ls.length > 1 ? 156 : 186;
  let t = '';
  ls.forEach((l, k) => {
    // İkinci satır yan başlıksa ("Hemat · Syukur") daha küçük yazılır
    const s2 = l.includes(' · ') ? 46 : s1;
    if (k) y += s2 * 1.04 + (s2 < s1 ? 8 : 0);
    t += text(cx, y, s2, l, ink, { font: DISPLAY, max: 500, extra: fx });
  });
  const head = text(cx, 66, 19, SERI[lang], ink, { weight: 700, ls: 5 });
  const half = lang === 'ind' ? 168 : 186;
  const rules = P(`M${cx - half - 52} 59H${cx - half}M${cx + half} 59H${cx + half + 52}`, 'none', `stroke="${ink}" stroke-width="1.8" opacity=".8"`);
  const y0 = 788;
  const strip = rect(0, y0, W, H - y0, band) + rect(0, y0 + 5, W, 37, `url(#${pi})`) + P(`M0 ${y0}H${W}M0 ${y0 + 47}H${W}`, 'none', `stroke="${gold}" stroke-width="3.4"`) + P(`M0 ${y0 + 5}H${W}M0 ${y0 + 42}H${W}`, 'none', `stroke="${gold}" stroke-width="1.2"`);
  const foot = text(cx, 877, 27, YAZAR[lang], '#fbecc4', { weight: 700, ls: 0.8 });
  // Manzara, alt şeridin üstünde kalsın diye biraz yukarı kaydırılır
  return td + gd + pd + `<g transform="translate(0 -46)">${sc.art(rng(b.kod))}</g>` + rect(0, 0, W, 340, `url(#${ti})`) + `<g filter="url(#golge)">${strip}</g><g>${head}${rules}</g>` + t + foot + binding(false);
}

const css = ['@fontsource/yeseva-one/index.css', '@fontsource/philosopher/400.css', '@fontsource/philosopher/700.css'];
const page = (svg) => `<!doctype html><meta charset="utf-8">${css.map((c) => `<link rel="stylesheet" href="file://${path.join(ROOT, 'node_modules', c)}">`).join('')}
<style>*{margin:0}body{background:transparent}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${DEFS}<clipPath id="cilt"><path d="M4 0H586Q600 0 600 14V886Q600 900 586 900H4Q0 900 0 896V4Q0 0 4 0Z"/></clipPath></defs><g clip-path="url(#cilt)">${svg}</g></svg>`;

// Genişliği aşan yazıları küçültür (tarayıcıda çalışır)
const fit = async () => {
  await document.fonts.ready;
  const all = [...document.querySelectorAll('text[data-max]')];
  const k = all.map((e) => Math.min(1, Number(e.dataset.max) / e.getComputedTextLength()));
  all.forEach((e, i) => k[i] < 1 && e.setAttribute('font-size', Number(e.getAttribute('font-size')) * k[i]));
};

async function previews() {
  for (const [dir, name] of [['kapaklar_ind', 'onizleme.jpg'], ['kapaklar', 'onizleme_tr.jpg']]) {
    const cw = 220; const chh = 330; const gap = 22; const per = 10;
    const rows = Math.ceil(books.length / per);
    const items = await Promise.all(books.map(async (b, i) => ({ input: await sharp(path.join(LIB, dir, `${b.kod}.webp`)).resize(cw, chh).png().toBuffer(), left: gap + (i % per) * (cw + gap), top: gap + Math.floor(i / per) * (chh + gap) })));
    await sharp({ create: { width: gap + per * (cw + gap), height: gap + rows * (chh + gap), channels: 3, background: '#f3efe6' } }).composite(items).jpeg({ quality: 86 }).toFile(path.join(HERE, name));
  }
}

const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--'));
if (!args.includes('--onizleme')) {
  const jobs = books.filter((b) => !only.length || only.includes(b.kod)).flatMap((b) => ['ind', 'tr'].map((lang) => ({ b, lang })));
  const browser = await chromium.launch();
  const worker = async (n) => {
    const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
    const tmp = TMP.replace('.html', `${n}.html`);
    for (let job; (job = jobs.shift()); ) {
      resetIds();
      const svg = job.b.grup === 'buyuk' ? big(job.b, job.lang) : small(job.b, job.lang);
      fs.writeFileSync(tmp, page(svg));
      await p.goto(`file://${tmp}`);
      await p.evaluate(fit);
      const png = await p.screenshot({ omitBackground: true });
      const dir = path.join(LIB, job.lang === 'ind' ? 'kapaklar_ind' : 'kapaklar');
      fs.mkdirSync(dir, { recursive: true });
      await sharp(png).resize(1000, 1500).webp({ quality: 88, alphaQuality: 100, effort: 5 }).toFile(path.join(dir, `${job.b.kod}.webp`));
    }
    fs.rmSync(tmp, { force: true });
  };
  await Promise.all([1, 2, 3, 4].map(worker));
  await browser.close();
}
if (!only.length) await previews();
