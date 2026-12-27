// Site logosunu, ikonları ve paylaşım görselini (og.jpg) üretir -> client/public/
//   node marka/uret.mjs
// Logo: on altı kollu yıldız rozetinin ortasında açık kitap ve ondan yükselen ışık. Kapaklar değişirse og.jpg için yeniden çalıştırın.
// Logo değişince client/index.html, site.webmanifest ve server/lib/seo.js'teki ?v= sayısını artırın.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { BATIK } from './kapak/batik.mjs';
import { path as P, ring, rosette } from './kapak/cizim.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const OUT = path.join(ROOT, 'client/public');
const COVERS = path.join(ROOT, 'risale_kutuphanesi/kapaklar_ind');
const css = ['@fontsource/yeseva-one/index.css', '@fontsource/philosopher/400.css', '@fontsource/philosopher/700.css']
  .map((c) => `<link rel="stylesheet" href="file://${path.join(ROOT, 'node_modules', c)}">`).join('');
const GOLD = '<linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c99a3d"/><stop offset=".3" stop-color="#fff0bd"/><stop offset=".6" stop-color="#d9ab4c"/><stop offset="1" stop-color="#f7e2a2"/></linearGradient><linearGradient id="z" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#17806c"/><stop offset="1" stop-color="#083f36"/></linearGradient>';

// Açık kitap ve üstünde sekiz ışınlı yıldız; (256, 256) ortalı, yaklaşık 260 birim genişlikte
const mark = (dark) => {
  const rays = [-60, -40, -20, 0, 20, 40, 60].map((a) => `<path transform="rotate(${a} 256 262)" d="M256 ${a % 40 ? 170 : 150}L251 214H261Z" fill="url(#a)"/>`).join('');
  return `${rays}<path d="${spark}" fill="url(#a)"/><path d="M256 296C226 268 176 264 130 280V366C178 352 226 356 256 384C286 356 334 352 382 366V280C336 264 286 268 256 296Z" fill="url(#a)"/><path d="M256 300V378M150 304C184 296 214 300 238 316M150 330C184 322 214 326 238 342M362 304C328 296 298 300 274 316M362 330C328 322 298 326 274 342" fill="none" stroke="${dark}" stroke-width="7" stroke-linecap="round"/>`;
};
const spark = 'M256 204Q260 240 292 244Q260 248 256 284Q252 248 220 244Q252 240 256 204Z';
// bg: round (köşeleri yuvarlak) | full (kenardan kenara) ; ringOn: rozet çizilsin mi
const icon = ({ bg = 'round', scale = 1, ringOn = true }) => {
  const star = ringOn
    ? P(rosette(256, 256, 206, 16, { k: 6, layers: 1, inner: 0.72 }), 'none', 'stroke="url(#a)" stroke-width="4" opacity=".85"') + P(ring(256, 256, 214), 'none', 'stroke="url(#a)" stroke-width="7"') + `<circle cx="256" cy="256" r="150" fill="#0a4a40"/>` + P(ring(256, 256, 150), 'none', 'stroke="url(#a)" stroke-width="5"')
    : '';
  const k = ringOn ? 0.86 : 1.66;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs>${GOLD}</defs><rect width="512" height="512" rx="${bg === 'round' ? 104 : 0}" fill="url(#z)"/><g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${star}<g transform="translate(256 256) scale(${k}) translate(-256 -267)">${mark('#0a4a40')}</g></g></svg>`;
};

const og = () => {
  const pos = [[610, 150, -10, 0.8], [990, 150, 10, 0.8], [690, 112, -5, 0.9], [900, 112, 5, 0.9], [792, 84, 0, 1]];
  const order = ['munacat', 'sunuhat', 'ramazan', 'gencreh', 'sozler'];
  return `<div style="position:relative;width:1200px;height:630px;overflow:hidden;background:radial-gradient(circle at 74% 45%,#1a8571,#0b4f44 55%,#06322b)">
<svg style="position:absolute;inset:0" width="1200" height="630"><defs>${kawung}${serit}</defs><rect width="1200" height="630" fill="url(#${kid})" opacity=".07"/><rect y="566" width="1200" height="64" fill="#052a24"/><rect y="574" width="1200" height="48" fill="url(#${sid})" opacity=".9"/><path d="M0 566H1200M0 627H1200" stroke="#d9ab4c" stroke-width="4"/></svg>
${order.map((c, i) => `<img src="file://${COVERS}/${c}.webp" style="position:absolute;left:${pos[i][0] - 10}px;top:${pos[i][1]}px;width:${270 * pos[i][3]}px;transform:rotate(${pos[i][2]}deg);filter:drop-shadow(0 14px 18px rgb(0 0 0/.45))">`).join('')}
<div style="position:absolute;left:64px;top:108px;color:#fdf3d6;width:540px">
<div style="font:400 84px/1.05 'Yeseva One';color:#f7dc97;white-space:nowrap">Koleksi<br>Risalah Nur</div>
<div style="font:700 34px/1.3 'Philosopher';margin-top:22px">Badiuzzaman Said Nursi</div>
<div style="width:120px;height:3px;background:#d9ab4c;margin:22px 0"></div>
<div style="font:400 27px/1.5 'Philosopher'">Terjemahan Indonesia dan teks asli Turki<br>Baca daring · Pencarian · Unduh PDF</div></div></div>`;
};
const [kid, kawung] = BATIK.kawung(96, '#fff');
const [sid, serit] = BATIK.ceplok(48, '#e8c268');

const browser = await chromium.launch();
const tmp = path.join(HERE, '.gecici.html');
const shoot = async (html, w, h) => {
  const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  fs.writeFileSync(tmp, `<!doctype html><meta charset="utf-8">${css}<style>*{margin:0}body{background:transparent}svg{display:block}</style>${html}`);
  await p.goto(`file://${tmp}`);
  await p.evaluate(() => document.fonts.ready);
  const png = await p.screenshot({ omitBackground: true });
  await p.close();
  return png;
};
const logo = await shoot(icon({}), 512, 512);
const full = await shoot(icon({ bg: 'full' }), 512, 512);
const mask = await shoot(icon({ bg: 'full', scale: 0.8 }), 512, 512);
const tiny = await shoot(icon({ ringOn: false }), 512, 512);
const card = await shoot(og(), 1200, 630);
await browser.close();
fs.rmSync(tmp);

const png = (src, n) => sharp(src).resize(n, n).png({ compressionLevel: 9 }).toBuffer();
const save = async (name, src, n) => fs.writeFileSync(path.join(OUT, name), await png(src, n));
await save('icon-512.png', logo, 512);
await save('icon-192.png', logo, 192);
await save('maskable-512.png', mask, 512);
await save('apple-touch-icon.png', full, 180);
for (const n of [16, 32, 48]) await save(`favicon-${n}x${n}.png`, tiny, n);
await sharp(logo).resize(264, 264).webp({ quality: 92 }).toFile(path.join(OUT, 'logo.webp'));
await sharp(card).resize(1200, 630).jpeg({ quality: 88 }).toFile(path.join(OUT, 'og.jpg'));
fs.writeFileSync(path.join(HERE, 'logo_1024.png'), await png(logo, 1024));

// favicon.ico: içinde PNG olarak 16, 32 ve 48 px
const imgs = await Promise.all([16, 32, 48].map((n) => png(tiny, n)));
const head = Buffer.alloc(6 + 16 * imgs.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(imgs.length, 4);
let off = head.length;
imgs.forEach((b, i) => {
  const o = 6 + i * 16;
  head[o] = head[o + 1] = [16, 32, 48][i];
  head.writeUInt16LE(1, o + 4);
  head.writeUInt16LE(32, o + 6);
  head.writeUInt32LE(b.length, o + 8);
  head.writeUInt32LE(off, o + 12);
  off += b.length;
});
fs.writeFileSync(path.join(OUT, 'favicon.ico'), Buffer.concat([head, ...imgs]));
