// Küçük kitapların kapak resimleri: her kitabın konusuna göre bir manzara.
// Her sahne { art(R) -> SVG, ink: başlık rengi, dark: zemin koyu mu } döndürür.
import {
  W, H, arch, blossom, circle, crescent, f, g, glow, hill, lantern, leaf, lily, lin, lotus, mist, mountain, path, petal, rad, rect, ridge, ring, rosette, sky, spark, stars, sun, tree, water, id,
} from './cizim.mjs';
import { fronds, haze, mega, melati, palm, pinisi, tajug, terraces, volcano } from './batik.mjs';

// Işık demetleri
const rays = (x, y, n, r, color, a, from = 0, to = 360, w = 2.4) => {
  let s = '';
  for (let i = 0; i < n; i++) {
    const t = ((from + ((to - from) * i) / (to - from === 360 ? n : n - 1)) * Math.PI) / 180;
    const q = (w * Math.PI) / 180;
    s += path(`M${x} ${y}L${f(x + Math.sin(t - q) * r)} ${f(y - Math.cos(t - q) * r)}L${f(x + Math.sin(t + q) * r)} ${f(y - Math.cos(t + q) * r)}Z`, color);
  }
  const [i, d] = rad([[0, '#fff', 1], [1, '#fff', 0]], `gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${r}"`);
  const m = id('m');
  return `${d}<mask id="${m}"><rect width="${W}" height="${H}" fill="url(#${i})"/></mask>` + g(s, `opacity="${a}" mask="url(#${m})"`);
};
const book = (x, y, s, page, edge, line) => {
  let l = '';
  for (let k = 0; k < 6; k++) l += `M-${20 + k} ${-6 + k * 13}Q-80 ${-34 + k * 13} -142 ${-14 + k * 13}M${20 + k} ${-6 + k * 13}Q80 ${-34 + k * 13} 142 ${-14 + k * 13}`;
  return g(
    path('M0 92Q-90 52 -176 84V-22Q-90 -54 0 -14Q90 -54 176 -22V84Q90 52 0 92Z', edge) +
      path('M0 80Q-86 42 -164 70V-34Q-84 -64 0 -24Z', page) + path('M0 80Q86 42 164 70V-34Q84 -64 0 -24Z', page) +
      path(l, 'none', `stroke="${line}" stroke-width="2" opacity=".35"`) + path('M0 -24V80', 'none', `stroke="${line}" stroke-width="2" opacity=".5"`),
    `transform="translate(${x} ${y}) scale(${s})"`,
  );
};
const drop = (x, y, s, fill, shine = '#fff') =>
  g(path('M0 -100C26 -48 56 -18 56 22A56 56 0 0 1 -56 22C-56 -18 -26 -48 0 -100Z', fill) + path('M-34 20A36 36 0 0 0 -8 56', 'none', `stroke="${shine}" stroke-width="7" stroke-linecap="round" opacity=".8"`), `transform="translate(${x} ${y}) scale(${s})"`);
const grass = (R, y, n, color, h = 40) => {
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = R() * W;
    const yy = y + R() * (H - y);
    const l = h * (0.5 + R());
    s += path(`M${f(x)} ${f(yy)}q${f((R() - 0.5) * 14)} ${f(-l * 0.6)} ${f((R() - 0.5) * 30)} ${f(-l)}`, 'none', `stroke="${color}" stroke-width="${f(1 + R() * 1.6)}" stroke-linecap="round" opacity="${f(0.4 + R() * 0.6)}"`);
  }
  return s;
};
const daisy = (x, y, r, c, core) => {
  let s = '';
  for (let k = 0; k < 11; k++) s += g(path(petal(r, r * 0.2), c), `transform="rotate(${f((k * 360) / 11)})"`);
  return g(s + circle(0, 0, r * 0.28, core), `transform="translate(${f(x)} ${f(y)})"`);
};
const layers = (R, list) => list.map(([base, amp, c, m, depth, peak]) => mountain(ridge(R, base, amp, 0.52, peak), c, m, depth)).join('');

export const SAHNE = {
  // Kâinattan Hâlıkını soran seyyah: gökler, yörüngeler, yanardağlar, denizde bir pinisi
  ayetkubra: { dark: true, art: (R) => {
    let orb = '';
    [120, 172, 232, 300, 380].forEach((r, i) => {
      orb += path(ring(300, 500, r), 'none', `stroke="#f3d58a" stroke-width="1.3" opacity="${0.6 - i * 0.09}"`);
      const t = [0.4, 2.3, 5.4, 0.35, 5.75][i];
      orb += circle(300 + Math.cos(t) * r, 500 - Math.abs(Math.sin(t)) * r, [6, 9, 13, 8, 15][i], ['#ffe7b0', '#e8a35c', '#9ec9e8', '#f0c9a0', '#d9b26a'][i]);
    });
    return sky('#0a1230', '#1b2a5e', '#5a4a86', ['0.62', '#e8a06a']) + stars(R, 150, '#fff', 0, 520) + orb + sun(300, 500, 66, '#fff4d0', '#f7b955', '#ffcf7a') +
      volcano(R, 130, 690, 250, 190, '#3f3a72', '#a5708a') + volcano(R, 500, 690, 230, 150, '#35336a', '#8a6590') + water(R, 688, '#4a4884', '#0d1536', '#ffd796', 110, 300) + pinisi(398, 752, 0.5, '#1a1436', '#fbe6bd', '#1a1436');
  } },
  // Bediüzzaman cevap veriyor: kandil
  bcevab: { dark: true, art: (R) => {
    const [i, d] = lin([[0, '#f6d68a'], [0.5, '#c98d34'], [1, '#7a4a17']], 0, 0, 1, 0);
    return sky('#1f1410', '#4a2415', '#8a451f', '#3a1c12') + rays(300, 520, 24, 620, '#ffcf7a', 0.32) + glow(300, 520, 330, '#ffb84d', 0.75) + d +
      path('M300 420C330 470 338 500 322 526C314 540 286 540 278 526C262 500 270 470 300 420Z', '#fff0b8') + path('M300 462C314 490 318 508 310 522C305 530 295 530 290 522C282 508 286 490 300 462Z', '#ff9d2e') +
      path('M170 584C200 552 400 552 452 566C500 560 530 536 548 540C530 590 470 640 400 652H250C190 646 150 616 170 584Z', `url(#${i})`) + path('M290 532H310V566H290Z', '#5a3212') + path('M170 588C130 570 104 600 128 628C142 644 170 640 190 630', 'none', 'stroke="#c98d34" stroke-width="12"') +
      path('M266 652H384L404 690H246Z', '#a06a26') + rect(226, 690, 198, 16, '#c98d34', 'rx="8"') + path(rosette(325, 606, 32, 8), 'none', 'stroke="#5a3212" stroke-width="1.6"') + rect(0, 706, W, 200, '#1a0f0b', 'opacity=".75"');
  } },
  // Divan-ı Harb-i Örfî: terazi ve sütunlar
  dvan: { dark: true, art: (R) => {
    let col = '';
    for (const x of [-6, 96, 420, 522]) col += rect(x, 330, 84, 500, '#5e1f1c') + [0, 1, 2, 3].map((k) => rect(x + 10 + k * 18, 330, 7, 500, '#7d302a')).join('') + rect(x - 10, 306, 104, 26, '#7d302a') + rect(x - 10, 826, 104, 90, '#471614');
    const c = '#f0cd86';
    const pan = (x, y) => path(`M${x} 430L${x - 62} ${y}M${x} 430L${x + 62} ${y}`, 'none', `stroke="${c}" stroke-width="2.5"`) + path(`M${x - 74} ${y}H${x + 74}Q${x + 52} ${y + 44} ${x} ${y + 44}Q${x - 52} ${y + 44} ${x - 74} ${y}Z`, c);
    return sky('#3b1113', '#8b2f24', '#d9743c', '#5a1d18') + sun(300, 560, 120, '#ffe3a0', '#f0913f', '#ffb35c') + col + rect(-10, 286, 620, 22, '#471614') +
      path('M300 392V792', 'none', `stroke="${c}" stroke-width="13"`) + path('M170 436Q300 392 430 424', 'none', `stroke="${c}" stroke-width="9" stroke-linecap="round"`) + circle(300, 392, 15, c) + pan(170, 624).replaceAll('430L', '436L') + pan(430, 604).replaceAll('430L', '424L') + path('M232 806Q300 760 368 806Z', c) + rect(212, 804, 176, 16, c, 'rx="4"');
  } },
  // Elhüccetüzzehra: parlayan delil
  elhuccet: { dark: true, art: (R) => {
    return sky('#0c2b3a', '#12606a', '#e2b45a') + rays(300, 600, 40, 900, '#fff0c0', 0.5, -92, 92, 1.1) + glow(300, 600, 420, '#ffe39a', 0.85) +
      path(rosette(300, 600, 210, 16, { layers: 4 }), 'none', 'stroke="#fff6da" stroke-width="2.4" opacity=".95"') + circle(300, 600, 74, '#fffbe8') + path(ring(300, 600, 214) + ring(300, 600, 226), 'none', 'stroke="#fff0c0" stroke-width="1.6"') +
      volcano(R, 80, 850, 260, 170, '#135260', '#0c2b3a') + volcano(R, 540, 850, 250, 150, '#0f4654', '#0a2733') + stars(R, 60, '#fff', 0, 260);
  } },
  // Ene ve Zerre: güneşi yansıtan damla, dönen zerreler
  e_nezerre: { dark: true, art: (R) => {
    let o = '';
    for (const a of [0, 60, 120]) o += g(`<ellipse cx="300" cy="560" rx="236" ry="86" fill="none" stroke="#8fd0ff" stroke-width="2" opacity=".7"/>` + circle(536, 560, 11, '#ffe39a') + circle(120, 508, 7, '#fff'), `transform="rotate(${a} 300 560)"`);
    const [i, d] = rad([[0, '#fffbe0'], [0.18, '#ffd873'], [0.5, '#3f8fd8'], [1, '#0e2c66']], 'cx=".4" cy=".42"');
    let dust = '';
    for (let k = 0; k < 170; k++) { const t = R() * 6.28; const q = 90 + R() * 330; dust += circle(300 + Math.cos(t) * q, 560 + Math.sin(t) * q, R() * 2.4 + 0.5, '#bfe3ff', `opacity="${f(R() * 0.8)}"`); }
    return sky('#070b24', '#132a63', '#0b1a44') + stars(R, 90) + glow(300, 560, 330, '#3f8fd8', 0.6) + dust + o + d + drop(300, 566, 1.22, `url(#${i})`);
  } },
  // Gençlik Rehberi: tan vakti taraçaların üstünde fidan
  gencreh: { art: (R) => {
    const L = (x, y, r, l, c) => g(leaf(l, l * 0.3, c, '#e9f6c8', 6, 1.6), `transform="translate(${x} ${y}) rotate(${r})"`);
    return sky('#cfe9d6', '#f5efc4', '#ffd89a') + sun(300, 600, 150, '#fff7d8', '#ffc46b', '#ffd98c') + volcano(R, 120, 690, 300, 210, '#8fbfa2', '#f3e8b4') + haze(660, 120, '#fff3c8') + terraces(R, 670, 860, 6, [120, 176, 110], [50, 118, 72]) +
      path('M300 736C296 670 310 600 302 500', 'none', 'stroke="#2e6b3f" stroke-width="9" stroke-linecap="round"') + L(302, 660, -62, 130, '#4c9a4f') + L(304, 630, 58, 142, '#5fb05a') + L(304, 570, -44, 116, '#6cbd5e') + L(304, 546, 42, 112, '#7fcb68') + L(302, 505, -8, 96, '#a2dc78');
  } },
  // Hakikat Nurları: adanın burnunda deniz feneri
  haknurlari: { dark: true, art: (R) => sky('#081a2b', '#0f3d55', '#2f7a80', '#d8b36a') + stars(R, 110, '#fff', 0, 430) + rays(300, 470, 14, 760, '#ffe9ac', 0.42, -80, 80, 2.2) + volcano(R, 90, 700, 260, 180, '#1b5566', '#5f9a90') + water(R, 690, '#2b6f7c', '#062230', '#ffe9ac', 110, 300) + path('M150 910C160 800 230 744 300 742C380 744 470 800 500 910Z', '#0a2a36') +
      path('M262 760L276 520H324L338 760Z', '#f2e6c8') + path('M272 600H328L330 640H270ZM266 690H334L336 730H264Z', '#b8543a') + rect(264, 506, 72, 14, '#b8543a', 'rx="3"') + rect(278, 448, 44, 58, '#fff3c0') + path('M268 448H332L300 414Z', '#b8543a') + path('M300 448V506M278 476H322', 'none', 'stroke="#b8543a" stroke-width="3"') + glow(300, 476, 170, '#ffe28a', 0.9) + palm(R, 176, 850, 230, '#061c26', -0.12) + palm(R, 440, 850, 270, '#061c26', 0.12) + palm(R, 486, 870, 190, '#061c26', 0.2) },
  // Hanımlar Rehberi: yasemin dalı (melati, Endonezya'nın millî çiçeği)
  hanimreh: { art: (R) => {
    const L = (x, y, r, l) => g(leaf(l, l * 0.3, ['#3f7d5a', '#4f9068', '#2f6b4c'][(R() * 3) | 0], '#cfe8cf', 7, 1.6), `transform="translate(${x} ${y}) rotate(${r})"`);
    const bud = (x, y, r) => g(path(petal(40, 11), '#fff', 'stroke="#e6c9cc" stroke-width="1"') + path('M-6 0Q0 -16 6 0Q0 8 -6 0Z', '#5b9a6c'), `transform="translate(${x} ${y}) rotate(${r})"`);
    return sky('#fbe6e4', '#f6cfd0', '#e6a3ae') + glow(300, 540, 380, '#fff8f2', 0.95) + path(rosette(300, 560, 330, 16, { layers: 4 }), 'none', 'stroke="#fff" stroke-width="1.6" opacity=".5"') +
      path('M-20 850C120 800 210 720 280 610C330 530 420 460 620 420M190 742C250 740 330 760 400 740M330 548C300 500 296 450 310 400', 'none', 'stroke="#4b6b47" stroke-width="9" stroke-linecap="round"') +
      [[60, 818, -20], [90, 806, 130], [150, 772, -30], [170, 760, 140], [236, 690, -50], [250, 670, 120], [300, 590, 100], [420, 480, -10], [440, 474, 170], [520, 446, -20], [540, 440, 160], [310, 740, 10], [360, 748, 170], [400, 740, 80], [304, 470, -60], [306, 440, 60], [310, 400, 0]].map(([x, y, r]) => L(x, y, r + R() * 16, 92 + R() * 34)).join('') +
      bud(470, 462, 20) + bud(566, 430, 30) + bud(352, 740, 160) + bud(120, 790, -40) + bud(330, 420, 34) + melati(262, 628, 104, '#fff', '#f0dcd8', '#eacb6a', 8) + melati(420, 520, 78, '#fff', '#f0dcd8', '#eacb6a', 30) + melati(410, 706, 66, '#fff', '#f0dcd8', '#eacb6a', 0) + melati(130, 738, 72, '#fff', '#f0dcd8', '#eacb6a', 20) + melati(302, 420, 50, '#fff', '#f0dcd8', '#eacb6a', 12);
  } },
  // Haşir: kuru dalların yeniden çiçek açması (flamboyan) ve gündoğumu
  hasir: { art: (R) => {
    const [t, tips] = tree(R, 40, 950, 156, 28, '#3b2a2c', { depth: 7, spread: 0.52, lean: 0.42, shrink: 0.79 });
    return sky('#cfe3e6', '#fbecd0', '#fbc79a') + sun(430, 430, 80, '#fff8e6', '#f7a35c', '#ffd2a0') + volcano(R, 330, 700, 330, 220, '#8fb3b4', '#fbe2c4', { smoke: '#fff' }) + haze(690, 140, '#fff3dc') + hill(770, 36, '#c9a06a', '#7d9a55', 0.4) + grass(R, 770, 130, '#5f8f4a', 26) + t +
      tips.filter((_, i) => i % 2 === 0).slice(0, 250).map(([x, y]) => blossom(x + (R() - 0.5) * 16, y + (R() - 0.5) * 16, 11 + R() * 9, R() < 0.3 ? '#ffb347' : R() < 0.6 ? '#f2673a' : '#dd3b2a', '#ffe08a', R() * 72)).join('') + Array.from({ length: 26 }, () => circle(R() * W, 480 + R() * 400, 2 + R() * 3.4, '#f2673a', 'opacity=".8"')).join('');
  } },
  // Hastalar: sakin gölde açan nilüfer (teratai), sabah ışığı
  hastalar: { art: (R) => sky('#d6eee9', '#eef6e4', '#fdeccb') + sun(300, 500, 96, '#fffdf0', '#ffdf9c', '#ffe9b8') + volcano(R, 110, 620, 260, 170, '#a5cfc7', '#eaf4e4') + volcano(R, 510, 620, 230, 130, '#8fc2b8', '#e2f1e4') + water(R, 610, '#a9d5cb', '#3f7f83', '#ffffff', 90, 300) + [90, 140, 200].map((r) => `<ellipse cx="300" cy="770" rx="${r}" ry="${f(r * 0.2)}" fill="none" stroke="#fff" stroke-width="2" opacity="${f(0.75 - r / 330)}"/>`).join('') + lily(300, 772, 118, '#4f9480', '#c2e4cf') + lotus(300, 760, 1.12, '#ffffff', '#8fc7bd') + mist(R, 600, 6, '#fff', 0.6, 40) },
  // Hizmet Rehberi: kandillerle aydınlanan yol
  hizmetreh: { dark: true, art: (R) => {
    let l = '';
    [[250, 640, 0.34], [356, 660, 0.42], [196, 700, 0.6], [432, 736, 0.76], [92, 800, 1.05]].forEach(([x, y, s]) => { l += path(`M${x} ${f(y + 60 * s)}V${f(y + 170 * s)}`, 'none', `stroke="#20170f" stroke-width="${f(8 * s)}"`) + glow(x, y, 150 * s, '#ffc35c', 0.85) + g(path('M-26 -34H26L34 34H-34Z', '#ffe9a8') + path('M-34 -36H34L0 -66ZM-38 34H38V44H-38Z', '#3a2413') + path('M0 -34V34M-26 -34L-34 34M26 -34L34 34M-30 0H30', 'none', 'stroke="#3a2413" stroke-width="4"'), `transform="translate(${x} ${y}) scale(${s})"`); });
    const [i, d] = lin([[0, '#ffe2a0'], [1, '#a8743c']]);
    return sky('#141b3c', '#3b3563', '#a5617a', '#f0a874') + stars(R, 90, '#fff', 0, 380) + volcano(R, 300, 690, 340, 230, '#54446f', '#d58a7c') + hill(690, 34, '#2b2a4a', '#14142c', 2) + palm(R, 40, 760, 330, '#17152f', 0.12) + palm(R, 566, 770, 360, '#17152f', -0.1) + palm(R, 520, 720, 220, '#1f1c3d', 0.06) + d + path('M300 664C330 690 250 720 270 760C296 812 420 830 400 910H120C150 830 180 800 214 760C244 722 292 694 296 664Z', `url(#${i})`, 'opacity=".85"') + l;
  } },
  // Hutbe-i Şamiye: Şam Emeviye Camii
  hutbe: { dark: true, art: (R) => {
    const c = '#4a2430';
    const min = (x, h, w) => rect(x - w / 2, 760 - h, w, h, c) + rect(x - w * 0.75, 760 - h * 0.66, w * 1.5, 9, c) + rect(x - w * 0.7, 760 - h, w * 1.4, 8, c) + rect(x - w * 0.32, 760 - h - 34, w * 0.64, 34, c) + path(`M${x - w * 0.42} ${760 - h - 34}Q${x} ${760 - h - 92} ${x + w * 0.42} ${760 - h - 34}Z`, c) + path(`M${x} ${760 - h - 62}V${760 - h - 92}`, 'none', `stroke="${c}" stroke-width="3"`);
    let win = '';
    for (let k = 0; k < 9; k++) win += path(arch(66 + k * 58.5, 664, 17, 760, 0.9) + 'Z', '#ffcf7e', 'opacity=".85"');
    for (let k = 0; k < 7; k++) win += path(arch(228 + k * 24, 560, 7, 588, 0.9) + 'Z', '#ffcf7e', 'opacity=".9"');
    return sky('#5b2a55', '#c4576a', '#f6a562', '#ffd997') + sun(300, 470, 104, '#fff2c6', '#ffb45e', '#ffd28c') + layers(R, [[600, 60, '#a8536a', '#f2a574', 170]]) + min(120, 330, 32) + min(486, 370, 34) + min(556, 260, 26) + path('M204 556Q206 452 300 420Q394 452 396 556Z', c) + path('M300 422V376', 'none', `stroke="${c}" stroke-width="4"`) + crescent(300, 366, 13, c, -90) + rect(196, 552, 208, 48, c) + path('M180 640L300 580L420 640Z', c) + rect(20, 636, 560, 130, c) + win + rect(0, 760, W, 150, '#2f1622') + palm(R, 60, 790, 190, '#2f1622', 0.05) + palm(R, 420, 800, 150, '#2f1622', -0.06);
  } },
  // İçtihad: karlı fırtınada kapı
  ictihad: { art: (R) => {
    const wall = '#7f95a6';
    let br = '';
    for (let r = 0; r < 11; r++) for (let k = -1; k < 9; k++) br += rect(k * 74 + (r % 2) * 37 + 2, 470 + r * 32, 70, 28, '#8fa4b3', `opacity="${f(0.25 + R() * 0.5)}"`);
    let kr = '';
    for (let k = 0; k < 8; k++) kr += rect(k * 80 - 4, 432, 50, 40, wall) + rect(k * 80 - 6, 424, 54, 14, '#fff', 'rx="7"');
    const [i, d] = lin([[0, '#fff3c4'], [1, '#f0b65a']]);
    let snow = '';
    for (let k = 0; k < 150; k++) snow += circle(R() * W, R() * H, 1 + R() * 3.6, '#fff', `opacity="${f(0.4 + R() * 0.6)}"`);
    return sky('#8fa8ba', '#c3d2db', '#e8eef1') + layers(R, [[400, 130, '#a6bac8', '#dfe8ec', 200]]) + rect(0, 468, W, 440, wall) + br + kr + path(arch(300, 476, 128, 830) + 'Z', '#5b6f80') + d + path(arch(300, 506, 104, 830) + 'Z', `url(#${i})`) + glow(300, 690, 240, '#ffe09a', 0.7) + path(`${arch(300, 506, 104, 830)}M300 506V830`, 'none', 'stroke="#4a3426" stroke-width="7"') + path('M196 566L250 540V830H196Z M404 566L350 540V830H404Z', '#6b4a33') + path('M210 600H238M210 700H238M362 600H390M362 700H390', 'none', 'stroke="#d8b26a" stroke-width="5"') + hill(842, 26, '#fff', '#d6e2ea', 1.7) + snow;
  } },
  // İhlas: durgun suya düşen tek damla
  ihlas: { art: (R) => {
    const [i, d] = lin([[0, '#eaf7fb'], [0.5, '#8cc5dc'], [1, '#2f7fa3']]);
    let r = '';
    [44, 92, 150, 218, 300, 400].forEach((q, k) => { r += `<ellipse cx="300" cy="720" rx="${q}" ry="${f(q * 0.24)}" fill="none" stroke="#fff" stroke-width="${f(4.4 - k * 0.55)}" opacity="${f(0.95 - k * 0.13)}"/>`; });
    return sky('#f4f9fa', '#d9ecf2', '#a9d3e1') + glow(300, 470, 330, '#fff', 0.95) + water(R, 610, '#b4dae6', '#3b87a6', '#fff', 40) + r + d + drop(300, 480, 1.05, `url(#${i})`) + path('M300 640V700', 'none', 'stroke="#fff" stroke-width="3" opacity=".7" stroke-dasharray="3 9"') + circle(300, 716, 9, '#fff') + mist(R, 610, 6, '#fff', 0.65, 30);
  } },
  // İman Hakikatleri: kökleri derin ağaç
  imanhak: { art: (R) => {
    const [t, tips] = tree(R, 300, 690, 118, 30, '#5a3a22', { depth: 7, spread: 0.5, shrink: 0.79 });
    const [r] = tree(R, 300, 690, 62, 24, '#e9cf9a', { depth: 6, spread: 0.62, shrink: 0.8 });
    const leaves = tips.map(([x, y]) => circle(x + (R() - 0.5) * 26, y + (R() - 0.5) * 26, 6 + R() * 11, ['#4f8a4a', '#6aa552', '#87bd5c', '#3d7544', '#e0b84c'][(R() * 5) | 0], `opacity="${f(0.65 + R() * 0.35)}"`)).join('');
    return sky('#f8efcf', '#f3dfa6', '#e9c67e') + glow(300, 440, 380, '#fffbe2', 0.95) + layers(R, [[640, 50, '#c9b277', '#eed79c', 130]]) + rect(0, 690, W, 220, '#5b3b22') + rect(0, 690, W, 8, '#7da053') + g(r, 'transform="matrix(1 0 0 -1 0 1380)" opacity=".85"') + g(t + leaves, 'transform="translate(60 138) scale(.8)"');
  } },
  // Konferans: ışık saçan kitap
  konferans: { dark: true, art: (R) => sky('#101a3f', '#2a3a7c', '#5a62a8') + rays(300, 660, 15, 760, '#ffe6a6', 0.45, -62, 62, 2) + glow(300, 640, 380, '#ffe29a', 0.8) + stars(R, 130, '#fff3cf', 60, 660, 0.3) + book(300, 700, 1.32, '#fffaf0', '#8f2f2a', '#8a6a3a') + layers(R, [[850, 40, '#0c1430', '#070c20', 80]]) },
  // Küçük Sözler: ikiye ayrılan yol; biri bahçeye, biri çorak yere
  ksozler: { art: (R) => {
    const [i, d] = lin([[0, '#fff3cf'], [1, '#e2bf83']]);
    let fl = '';
    for (let k = 0; k < 34; k++) { const x = 14 + R() * 200; fl += daisy(x, 700 + R() * 190, 7 + R() * 8, ['#fff', '#f7c0c8', '#ffe08a'][(R() * 3) | 0], '#e59a2f'); }
    let th = '';
    for (let k = 0; k < 13; k++) { const x = 440 + R() * 160; const y = 690 + R() * 190; th += path(`M${f(x)} ${f(y)}l-8 -26l8 10l3 -26l5 26l9 -12z`, '#8d6236', 'opacity=".85"'); }
    return sky('#bfe0ea', '#eaf1dc', '#ffe6b4') + sun(150, 400, 60, '#fff8df', '#ffcf7a', '#ffe2a0') + volcano(R, 400, 680, 300, 200, '#93bcae', '#eaf0cf', { smoke: '#fff' }) + hill(640, 40, '#dcb77a', '#b07f42', 3.4) + `<clipPath id="sol"><path d="M0 0H330C300 620 300 700 300 900H0Z"/></clipPath>` + g(hill(640, 40, '#7db26a', '#3f7d48', 3.4), 'clip-path="url(#sol)"') + palm(R, 50, 676, 170, '#2f6b48', 0.1) + palm(R, 124, 668, 210, '#285f40', -0.05) + palm(R, 186, 672, 130, '#3a7a53', 0.12) + d + path('M250 910C262 820 280 780 240 730C214 696 150 690 132 646L142 644C170 680 236 684 272 722C290 740 296 756 302 772C310 748 322 728 346 712C400 680 440 676 470 640L484 642C466 690 400 700 368 740C336 786 350 830 372 910Z', `url(#${i})`) + fl + th;
  } },
  // Latif Nükteler: denizin dibinde açılan inci kabuğu
  latifnukte: { dark: true, art: (R) => {
    const [i, d] = rad([[0, '#ffffff'], [0.5, '#f6ead9'], [1, '#c9a98f']], 'cx=".36" cy=".32"');
    const [j, d2] = lin([[0, '#fbe3d0'], [0.5, '#f2b9a2'], [1, '#c9776a']]);
    const [k, d3] = lin([[0, '#c9776a'], [1, '#f7d3bd']]);
    let rib = '';
    for (let q = -7; q <= 7; q++) rib += path(`M0 0Q${f(q * 16)} -90 ${f(q * 27)} ${f(-196 + q * q * 2.3)}`, 'none', 'stroke="#fff6ea" stroke-width="3" opacity=".6"');
    const lobe = Array.from({ length: 15 }, (_, q) => { const t = q - 7; return `${f(t * 27.5)} ${f(-196 + t * t * 2.3)}`; });
    let edge = `M0 0L${lobe[0]}`;
    for (let q = 1; q < 15; q++) edge += `A15 15 0 0 1 ${lobe[q]}`;
    let bub = '';
    for (let q = 0; q < 46; q++) { const r = 2 + R() * 9; bub += circle(R() * W, 300 + R() * 480, r, 'none', `stroke="#dff6ff" stroke-width="1.4" opacity="${f(0.2 + R() * 0.5)}"`); }
    const weed = (x, h, c, s) => path(`M${x} 900C${x - 40 * s} ${900 - h * 0.35} ${x + 44 * s} ${900 - h * 0.6} ${x} ${900 - h}C${x + 70 * s} ${900 - h * 0.6} ${x - 6 * s} ${900 - h * 0.3} ${x + 24} 900Z`, c);
    return sky('#7fd0d6', '#2489a0', '#0c4a6a', '#062a44') + rays(300, 120, 13, 900, '#e9fffb', 0.3, 148, 212, 2) + glow(300, 600, 340, '#bff4f2', 0.55) + bub + weed(60, 330, '#0f6a5c', 1) + weed(110, 230, '#1a8570', -1) + weed(520, 360, '#0f6a5c', -1) + weed(474, 210, '#1a8570', 1) + path('M-10 910V800Q120 760 300 784T610 790V910Z', '#e7cf9f') + path('M-10 910V836Q160 800 320 826T610 822V910Z', '#d3b27a') +
      d2 + d3 + g(path(`${edge}Z`, `url(#${j})`, 'stroke="#8f4a44" stroke-width="3"') + rib, 'transform="translate(300 716)"') + path('M100 700C130 640 470 640 500 700C480 780 380 800 300 800S120 780 100 700Z', `url(#${k})`, 'stroke="#8f4a44" stroke-width="3"') + `<ellipse cx="300" cy="700" rx="178" ry="40" fill="#fff1e6"/><ellipse cx="300" cy="708" rx="150" ry="30" fill="#f3cdbb"/>` + glow(300, 660, 170, '#fffbe8', 0.95) + d + circle(300, 660, 47, `url(#${i})`) + circle(284, 642, 11, '#fff', 'opacity=".9"') + circle(222, 696, 17, `url(#${i})`) + circle(384, 698, 14, `url(#${i})`) + spark(300, 610, 46, '#fff', 0.9);
  } },
  // Meyve Risalesi: mangostan dalı
  meyve: { art: (R) => {
    const [i, d] = rad([[0, '#a8557e'], [0.45, '#6a2350'], [1, '#33102b']], 'cx=".36" cy=".32"');
    const cal = (r) => [-62, -22, 22, 62].map((a) => g(path(petal(r, r * 0.52), '#7fae4c', 'stroke="#41692c" stroke-width="2"'), `transform="rotate(${a})"`)).join('');
    const fruit = (x, y, s, r) => g(circle(0, 0, 66, `url(#${i})`) + `<ellipse cx="-22" cy="-20" rx="16" ry="24" fill="#fff" opacity=".16" transform="rotate(30)"/>` + g(cal(44), 'transform="translate(0 -46) scale(1 .62)"') + path('M0 -58V-92', 'none', 'stroke="#5f7f35" stroke-width="10" stroke-linecap="round"'), `transform="translate(${x} ${y}) rotate(${r}) scale(${s})"`);
    let seg = '';
    for (let k = 0; k < 6; k++) seg += g(path('M0 -5C22 -14 27 -42 0 -56C-27 -42 -22 -14 0 -5Z', k % 2 ? '#fffdf6' : '#f7f1e6', 'stroke="#d9c7c9" stroke-width="1.6"') + path('M-6 -20Q-10 -34 -2 -46', 'none', 'stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".9"'), `transform="rotate(${k * 60 + 12})"`);
    const open = g(circle(0, 0, 90, '#4a1738') + circle(0, 0, 80, '#a63d63') + circle(0, 0, 65, '#c96484') + seg, 'transform="translate(392 668) rotate(10) scale(1.12 1.06)"');
    const L = (x, y, r, l) => g(leaf(l, l * 0.26, ['#3f7b46', '#5a9a50', '#2f6a3f'][(R() * 3) | 0], '#cfe5a5', 9, 1.6), `transform="translate(${x} ${y}) rotate(${r})"`);
    return sky('#fdf3dc', '#f8e0b4', '#efc588') + glow(300, 560, 400, '#fffdf0', 0.95) + d + '<g transform="translate(0 34)">' + path('M-20 392C120 372 220 420 330 410C430 404 500 360 620 372M210 412C216 450 204 480 190 520M330 410C360 440 376 470 384 520M476 382C500 410 508 430 510 456', 'none', 'stroke="#5f3f25" stroke-width="13" stroke-linecap="round"') +
      [[40, 392, -30], [70, 386, 170], [130, 392, 20], [160, 398, 150], [250, 416, -20], [270, 414, 178], [330, 410, 20], [400, 402, 150], [430, 394, -20], [540, 372, 160], [570, 370, 20], [208, 440, 110], [348, 430, 70], [370, 460, -110], [496, 404, 110]].map(([x, y, r]) => L(x, y, r + R() * 20, 118 + R() * 44)).join('') + fruit(184, 616, 1.3, -6) + fruit(512, 520, 0.9, 8) + fruit(214, 756, 0.82, 18) + open + '</g>';
  } },
  // Miftah-ul İman: anahtar
  miftah: { dark: true, art: (R) => {
    const [i, d] = lin([[0, '#fff1bd'], [0.35, '#dba43f'], [0.6, '#fff0b8'], [1, '#a86d1d']], 0, 0, 1, 1);
    const u = `url(#${i})`;
    return sky('#0c3b36', '#14685a', '#0a332f') + path(rosette(300, 560, 380, 12, { layers: 4 }), 'none', 'stroke="#7fd0b5" stroke-width="1.6" opacity=".28"') + glow(300, 470, 330, '#ffe29a', 0.55) + d + path(rosette(300, 446, 88, 8, { inner: 0.3 }), 'none', `stroke="${u}" stroke-width="5"`) + path(ring(300, 446, 94), 'none', `stroke="#e2b04c" stroke-width="13"`) + circle(300, 446, 19, u) + rect(289, 540, 22, 270, '#dba43f', 'rx="6"') + rect(289, 540, 8, 270, '#fff0b8', 'rx="4" opacity=".7"') + rect(276, 552, 48, 13, '#e2b04c', 'rx="6"') + rect(280, 574, 40, 9, '#e2b04c', 'rx="4"') + path('M311 706H362V732H342V748H362V790H336V774H311Z', '#dba43f') + stars(R, 46, '#ffeebc', 300, 820, 0.7);
  } },
  // Mirac ve Şakk-ı Kamer: yarılan ay, göğe yükselen ışık
  mirackamer: { dark: true, art: (R) => {
    const m = id('m');
    const half = (dx, dy, rot, clip) => g(`<clipPath id="${m}${clip}"><path d="${clip === 'a' ? 'M0 0H300L286 420L312 470L296 500L306 900H0Z' : 'M600 0H300L286 420L312 470L296 500L306 900H600Z'}"/></clipPath>` + g(circle(300, 470, 104, '#fdf4d6') + [[260, 440, 18], [330, 500, 22], [286, 520, 11], [344, 430, 12]].map(([x, y, r]) => circle(x, y, r, '#e9d9ab', 'opacity=".7"')).join(''), `clip-path="url(#${m}${clip})"`), `transform="translate(${dx} ${dy}) rotate(${rot} 300 470)"`);
    let way = '';
    for (let k = 0; k < 420; k++) { const t = R(); const s = (R() + R() + R() - 1.5) * 110; way += circle(80 + t * 470 + s * 0.8, 820 - t * 760 + s * 0.5, 0.5 + R() * 1.9, '#dbe6ff', `opacity="${f(0.2 + R() * 0.7)}"`); }
    const [i, d] = lin([[0, '#fff6d2', 0.75], [1, '#fff6d2', 0]]);
    return sky('#060a22', '#141f55', '#33357c', '#7a5a94') + way + stars(R, 90) + d + path('M300 470L230 860H370Z', `url(#${i})`, 'opacity=".55"') + glow(300, 470, 300, '#fff2c0', 0.55) + half(-30, 6, -7, 'a') + half(30, -6, 7, 'b') + volcano(R, 130, 830, 300, 210, '#2b2a64', '#4d437c') + volcano(R, 480, 830, 280, 160, '#1d1c4c', '#373266') + palm(R, 50, 880, 250, '#0c0b28', 0.1) + palm(R, 560, 890, 290, '#0c0b28', -0.1);
  } },
  // Mirkat-üs Sünnet: ışığa çıkan basamaklar
  mirkatsunne: { art: (R) => {
    let st = '';
    for (let k = 0; k < 13; k++) { const y = 880 - k * 25; const w = 250 - k * 13; st += rect(300 - w, y - 22, w * 2, 25, k % 2 ? '#e7d6ae' : '#f3e6c6') + rect(300 - w, y - 24, w * 2, 5, '#fffaf0'); }
    return sky('#dff0ea', '#bfe0d6', '#7db8ae') + volcano(R, 80, 700, 280, 240, '#8cc0b6', '#d9eee6') + volcano(R, 540, 700, 260, 200, '#7db4a9', '#cfe8de') + glow(300, 440, 380, '#fff8dc', 1) + path(arch(300, 366, 118, 590) + 'Z', '#2f7468') + path(arch(300, 392, 94, 590) + 'Z', '#fffbe6') + glow(300, 500, 170, '#ffe7a0', 0.9) + path(arch(300, 378, 106, 590), 'none', 'stroke="#e2c072" stroke-width="3"') + st + palm(R, 66, 830, 330, '#28675c', 0.06) + palm(R, 540, 830, 350, '#28675c', -0.06) + fronds(-6, 880, 190, '#1f5449', '#7dbba9', [[-10, 0.9], [22, 1], [52, 0.9], [80, 0.7]]) + fronds(606, 880, 190, '#1f5449', '#7dbba9', [[10, 0.9], [-22, 1], [-52, 0.9], [-80, 0.7]]);
  } },
  // Münâcât: gece denizinde yalnız bir pinisi, hilal ve gökler
  munacat: { dark: true, art: (R) => {
    return sky('#050b26', '#10235a', '#2c5a94', '#7fb0cf') + stars(R, 200, '#fff', 0, 600, 0.16) + crescent(176, 412, 66, '#fff3cc', -32) + volcano(R, 500, 650, 230, 120, '#27528c', '#6f9fc4') + volcano(R, 60, 650, 190, 80, '#2f5f98', '#7fb0cf') + water(R, 640, '#4f86b4', '#07122e', '#fff3cc', 160, 250) + glow(320, 640, 240, '#fff3cc', 0.35) + g(pinisi(320, 700, 1.12, '#1c1a30', '#fff', '#1c1a30'), 'transform="matrix(1 0 0 -.42 0 1022)" opacity=".28"') + pinisi(320, 700, 1.12, '#1c1a30', '#fbf1d8', '#2b2440') + water(R, 738, '#1a3a68', '#07122e', '#a9cdea', 60).replace(/<rect x="0"[^>]*>/, '');
  } },
  // Münâzarât: doğunun dağları, obalar ve ateş
  munazarat: { dark: true, art: (R) => {
    const tent = (x, y, s) => g(path('M0 -70L86 0H-86Z', '#2d1a1c') + path('M0 -70L22 0H-22Z', '#ffb74d') + path('M0 -70L-8 -88M0 -70L8 -88', 'none', 'stroke="#2d1a1c" stroke-width="4"'), `transform="translate(${x} ${y}) scale(${s})"`);
    return sky('#23315f', '#76548a', '#e58868', '#ffcf8f') + stars(R, 60, '#fff', 0, 300) + layers(R, [[500, 150, '#7a5c90', '#efa27c', 220, [[210, 400], [420, 440]]], [590, 110, '#543e70', '#b8707a', 220], [670, 80, '#38294f', '#6d4860', 180]]) + hill(748, 34, '#3a2436', '#160d18', 0.8) + tent(150, 772, 1) + tent(452, 764, 0.85) + tent(540, 786, 1.1) + glow(300, 790, 190, '#ff9d3c', 0.95) + path('M300 734C330 776 326 800 312 812H288C272 798 276 770 300 734Z', '#ffd978') + path('M262 820L340 806M262 806L340 820', 'none', 'stroke="#1c0f10" stroke-width="9" stroke-linecap="round"');
  } },
  // Nur Çeşmesi: ışıklı pınar / şelale
  nurcesme: { art: (R) => {
    const [i, d] = lin([[0, '#ffffff'], [0.6, '#cfeef5'], [1, '#8fd0e0']]);
    let l = '';
    for (let k = 0; k < 30; k++) { const x = 252 + R() * 96; l += path(`M${f(x)} ${f(440 + R() * 60)}V${f(620 + R() * 120)}`, 'none', `stroke="#fff" stroke-width="${f(1 + R() * 3)}" opacity="${f(0.4 + R() * 0.5)}"`); }
    return sky('#e6f4ee', '#cfe9e4', '#a6d3cf') + sun(300, 392, 62, '#fffdf0', '#ffe19a', '#fff0c0') + d + path('M246 430H354L372 770H228Z', `url(#${i})`) + l + mountain(ridge(R, 560, 60, 0.5, [[60, 420], [200, 430], [262, 436], [240, 760]]).filter(([x]) => x < 262), '#3f7d74', '#6da79a', 300).replace(`L${W + 20} ${H + 10}`, 'L236 910') + g(mountain(ridge(R, 560, 60, 0.5, [[60, 410], [200, 424], [262, 436], [240, 760]]).filter(([x]) => x < 262), '#35706a', '#64a093', 300).replace(`L${W + 20} ${H + 10}`, 'L236 910'), `transform="matrix(-1 0 0 1 600 0)"`) + water(R, 770, '#a9dbe2', '#3f8c98', '#fff', 60, 300) + mist(R, 768, 8, '#fff', 0.85, 44) + palm(R, 70, 540, 190, '#215048', 0.08) + palm(R, 136, 520, 130, '#2a5f57', 0.16) + palm(R, 540, 540, 200, '#215048', -0.08) + palm(R, 470, 520, 120, '#2a5f57', -0.14) + fronds(-4, 870, 210, '#1f5a46', '#8fd0a8', [[-4, 0.9], [26, 1], [54, 0.95], [82, 0.8]]) + fronds(604, 870, 210, '#1f5a46', '#8fd0a8', [[4, 0.9], [-26, 1], [-54, 0.95], [-82, 0.8]]);
  } },
  // Nur Âleminin Bir Anahtarı: anahtar deliğinden görünen âlem
  nuralemi: { dark: true, art: (R) => {
    const m = id('m');
    const key = 'M300 392A104 104 0 0 1 354 585L388 810H212L246 585A104 104 0 0 1 300 392Z';
    return sky('#2a1540', '#43235f', '#25123a') + path(rosette(300, 560, 400, 16, { layers: 4 }), 'none', 'stroke="#c99be0" stroke-width="1.4" opacity=".28"') + glow(300, 580, 380, '#ffd98a', 0.65) + `<clipPath id="${m}"><path d="${key}"/></clipPath>` + g(sky('#17386f', '#5d8fc4', '#ffd99a', '#fff2c6') + sun(300, 560, 46, '#fffbe6', '#ffc968', '#fff0b8') + volcano(R, 330, 700, 150, 110, '#5b86a6', '#f4dca6') + terraces(R, 690, 800, 5, [130, 180, 110], [40, 104, 66]) + stars(R, 60, '#fff', 380, 500), `clip-path="url(#${m})"`) + path(key, 'none', 'stroke="#f2cf86" stroke-width="7"') + path('M300 372A124 124 0 0 1 378 596L412 832H188L222 596A124 124 0 0 1 300 372Z', 'none', 'stroke="#f2cf86" stroke-width="1.8" opacity=".8"');
  } },
  // Nur'un İlk Kapısı: aralanan kapı
  nurilkka: { art: (R) => {
    const [i, d] = lin([[0, '#fffdf0'], [1, '#ffe2a0']]);
    const [j, d2] = lin([[0, '#fff2c0', 0.9], [1, '#fff2c0', 0]]);
    const wing = (s) => g(path('M0 0L-92 46V356L0 330Z', '#9c4a2c') + path('M-12 30L-80 62V180L-12 170ZM-12 194L-80 206V330L-12 308Z', 'none', 'stroke="#f0c277" stroke-width="4"') + circle(-14, 184, 7, '#f0c277'), `transform="translate(${300 + s * 128} 476) scale(${-s} 1)"`);
    return sky('#e9b27c', '#d98a58', '#b75f3c') + path(rosette(300, 520, 420, 12, { layers: 4 }), 'none', 'stroke="#fff0cf" stroke-width="1.5" opacity=".3"') + path(arch(300, 330, 190, 812) + 'Z', '#7d3a24') + path(arch(300, 350, 172, 812), 'none', 'stroke="#f3cd8c" stroke-width="4"') + path(arch(300, 390, 138, 812) + 'Z', '#5a2a1c') + d + path(arch(300, 402, 128, 812) + 'Z', `url(#${i})`) + glow(300, 600, 230, '#fff6cc', 1) + d2 + path('M172 812H428L590 910H10Z', `url(#${j})`) + wing(-1) + wing(1) + rect(96, 806, 408, 12, '#f3cd8c');
  } },
  // Otuzüç Pencere: 33 pencere
  otuzuc: { dark: true, art: (R) => {
    let s = '';
    const cols = [['#0f1d4a', '#3b5aa0'], ['#224a86', '#86b8dc'], ['#5a3f86', '#e59a8a'], ['#c85f58', '#ffd08a'], ['#1d6a6a', '#a8dcc0'], ['#2f7a4a', '#d8e49a'], ['#d98a3c', '#fff0b4']];
    for (let r = 0; r < 11; r++) for (let c = 0; c < 3; c++) {
      const w = 124; const h = 38; const x = 96 + c * 142; const y = 344 + r * 44;
      const [a, b] = cols[(r * 3 + c * 2 + ((R() * 3) | 0)) % cols.length];
      const [i, d] = lin([[0, a], [1, b]]);
      const k = id('p');
      const yy = y + h * 0.75;
      s += `${d}<clipPath id="${k}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/></clipPath>` + g(rect(x, y, w, h, `url(#${i})`) + (R() < 0.6 ? circle(x + 20 + R() * 84, y + 15 + R() * 8, 5 + R() * 6, '#fff6d6') : [0, 1, 2, 3, 4, 5].map(() => circle(x + R() * w, y + R() * 28, 1.4, '#fff')).join('')) + path(`M${x} ${f(yy)}q${f(20 + R() * 20)} ${f(-14 - R() * 14)} ${f(50)} -4t${f(80)} ${f(-4 + R() * 10)}V${y + h}H${x}Z`, '#0b1428', 'opacity=".55"'), `clip-path="url(#${k})"`) + rect(x, y, w, h, 'none', 'rx="5" stroke="#e8c98a" stroke-width="2.4"');
    }
    return sky('#3a2418', '#59371f', '#2c1a11') + glow(300, 580, 460, '#ffd38a', 0.35) + s + rect(82, 330, 436, 506, 'none', 'rx="8" stroke="#e8c98a" stroke-width="3"');
  } },
  // Rahmet ve Şefkat İlaçları: pirinç taraçalarına inen rahmet yağmuru
  rahmetsefkat: { art: (R) => {
    let y = '';
    for (let k = 0; k < 130; k++) { const x = R() * W; const t = 540 + R() * 300; y += path(`M${f(x)} ${f(t)}l-5 ${f(16 + R() * 20)}`, 'none', `stroke="#5f9fc4" stroke-width="2" stroke-linecap="round" opacity="${f(0.35 + R() * 0.5)}"`); }
    const c = (x, y, s, col) => g([[0, 0, 60], [-62, 14, 44], [60, 14, 48], [-110, 30, 28], [112, 30, 30]].map(([a, b, r]) => circle(a, b, r, col)).join('') + rect(-136, 26, 276, 34, col, 'rx="17"'), `transform="translate(${x} ${y}) scale(${s})"`);
    return sky('#a9d3e6', '#d9eef0', '#d8ecc0') + sun(440, 420, 70, '#fffbe4', '#ffd070', '#ffe8a8') + volcano(R, 480, 700, 280, 170, '#8fc1b2', '#dcefd0') + c(250, 470, 1.25, '#ffffff') + c(470, 520, 0.8, '#eef7fa') + y + terraces(R, 680, 850, 7, [150, 200, 120], [60, 136, 76], { phase: 1.2 }) + y.replaceAll('#5f9fc4', '#e9f8ff');
  } },
  // Ramazan: hilal, kandiller ve üç katlı çatılı Nusantara camii
  ramazan: { dark: true, art: (R) => sky('#0e1b45', '#2a2f74', '#7a4a8c', '#e59a7a') + stars(R, 130, '#fff6d8', 240, 640, 0.2) + crescent(318, 440, 104, '#ffe6a6', -28) + lantern(76, 0, 440, 0.95, '#b9812f', '#ffe9a8') + lantern(544, 0, 500, 1.05, '#b9812f', '#ffdf90') + lantern(500, 0, 372, 0.6, '#b9812f', '#ffe9a8') + volcano(R, 480, 800, 260, 150, '#3f2f68', '#8a5a80') + glow(300, 760, 260, '#ffb870', 0.5) + palm(R, 70, 850, 260, '#1b1538', 0.1) + palm(R, 556, 850, 220, '#1b1538', -0.08) + rect(0, 836, W, 80, '#1b1538') + tajug(300, 836, 0.94, '#1b1538', '#ffcf7e', '#e0aa58') },
  // Sünuhat, Tüluhat, İşârat: mega mendung bulutlarının üstünde gündoğumu
  sunuhat: { art: (R) => {
    const A = ['#1d3f7a', '#2f5fa3', '#5487c4', '#8db4de', '#c5daf0', '#f4f8fc'];
    const B = ['#7a2436', '#a83a48', '#d06a62', '#eba08a', '#f8d0b8', '#fff4ea'];
    return sky('#f9dcc0', '#fcebcb', '#f8bd8e') + sun(300, 500, 104, '#fff6dc', '#f5834e', '#ffbd8a') + rays(300, 500, 30, 640, '#fff', 0.38, -88, 88, 1.3) + volcano(R, 300, 720, 250, 150, '#b9737c', '#f6cdb4') +
      mega(120, 640, 0.9, A, '#fff', 1, 0.95) + mega(494, 628, 0.82, A, '#fff', -1, 0.95) + mega(300, 706, 1.18, B, '#fff') + mega(60, 740, 1.15, A, '#fff', -1) + mega(536, 734, 1.2, A) + mega(180, 806, 1.2, B, '#fff', -1) + mega(420, 812, 1.3, A, '#fff', 1) + mega(20, 868, 1.2, A) + mega(590, 868, 1.15, B, '#fff', -1);
  } },
  // Tabiat: tek bir yaprakta sanat
  tabiat: { art: (R) => {
    const [i, d] = lin([[0, '#b8d86a'], [0.5, '#5da24c'], [1, '#1f6a40']], 0, 1, 0, 0);
    let dew = '';
    for (const [x, y, r] of [[-50, -240, 12], [44, -330, 9], [62, -190, 15], [-26, -400, 8], [-72, -330, 7]]) dew += circle(x, y, r, '#e9fbe6', 'opacity=".75"') + circle(x - r * 0.3, y - r * 0.35, r * 0.28, '#fff');
    return sky('#f2f6dc', '#dcebc0', '#b9d79a') + glow(300, 560, 400, '#fffef0', 0.95) + fronds(20, 900, 470, '#a9cf8a', '#dcebc0', [[-18, 0.9, 0.55], [8, 1, 0.6]], 0.16) + fronds(580, 900, 470, '#a9cf8a', '#dcebc0', [[18, 0.9, 0.55], [-8, 1, 0.6]], 0.16) + g(leaf(330, 130, '#9cc77f', '#d5e8b8', 9, 2), 'transform="translate(90 930) rotate(-24)" opacity=".5"') + g(leaf(320, 120, '#8fbf78', '#d5e8b8', 9, 2), 'transform="translate(540 930) rotate(22)" opacity=".5"') + d + g(leaf(520, 190, `url(#${i})`, '#eef8cf', 13, 3) + path('M0 0C4 40 -6 70 -20 100', 'none', 'stroke="#3f7f45" stroke-width="10" stroke-linecap="round"') + dew, 'transform="translate(286 830) rotate(7)"');
  } },
  // Uhuvvet: iki yakayı birleştiren asma köprü
  uhuvvet: { art: (R) => {
    const c = '#4a3324';
    const top = (x) => 566 + ((x - 300) / 176) ** 2 * -46 + 40;
    const deck = (x) => 668 + ((x - 300) / 176) ** 2 * -34 + 24;
    let r = '';
    for (let x = 128; x <= 472; x += 14) r += path(`M${x} ${f(top(x))}V${f(deck(x))}`, 'none', `stroke="${c}" stroke-width="2.6"`) + rect(x - 5.4, deck(x) - 3, 10.8, 8, '#8a5f3a', 'rx="1.5"');
    const line = (fn, w) => path(Array.from({ length: 45 }, (_, k) => { const x = 124 + k * 8; return `${k ? 'L' : 'M'}${x} ${f(fn(x))}`; }).join(''), 'none', `stroke="${c}" stroke-width="${w}"`);
    const cliff = (s) => g(path('M-10 640C30 626 90 636 128 648C140 690 118 740 128 800C136 850 120 890 116 920H-10Z', '#3d6f55') + path('M40 660C60 720 50 800 62 900M94 660C104 720 92 790 100 880', 'none', 'stroke="#2a5540" stroke-width="6" opacity=".7"') + path('M-10 640C30 622 90 632 130 648C120 662 60 650 -10 664Z', '#7fb56a') + rect(116, 520, 13, 140, c, 'rx="3"') + rect(112, 512, 21, 12, '#8a5f3a', 'rx="3"') + palm(R, 34, 650, 250, '#27523f', 0.1) + palm(R, 84, 648, 170, '#2f6049', 0.02) + fronds(0, 660, 110, '#4f8f60', '#b9deb0', [[20, 1], [54, 0.9], [84, 0.8]]), s < 0 ? 'transform="matrix(-1 0 0 1 600 0)"' : '');
    return sky('#dbe8ee', '#f8ead4', '#fbc99e') + sun(300, 430, 78, '#fff8ea', '#f59a74', '#ffc9a6') + volcano(R, 160, 720, 280, 190, '#a3bccb', '#f3e2d2') + volcano(R, 450, 720, 260, 160, '#93b0c0', '#eedccb') + haze(690, 130, '#fff4e2') + water(R, 730, '#bcd6d8', '#4f8794', '#fff', 90, 300) + mist(R, 740, 7, '#fff', 0.6, 50) + cliff(1) + cliff(-1) + line(top, 5) + line((x) => deck(x) + 5, 4) + r;
  } },
  // Yirmi Üçüncü Söz: suda akseden dolunay
  yirmiuc: { dark: true, art: (R) => {
    let sz = '';
    for (let k = 0; k < 26; k++) { const x = R() < 0.5 ? R() * 150 : 450 + R() * 150; const h = 120 + R() * 190; sz += path(`M${f(x)} ${H}q${f((R() - 0.5) * 30)} ${f(-h * 0.6)} ${f((R() - 0.5) * 60)} ${f(-h)}`, 'none', 'stroke="#0a2430" stroke-width="4"') + g(`<ellipse rx="6" ry="22" fill="#143a48"/>`, `transform="translate(${f(x + (R() - 0.5) * 40)} ${f(H - h + 10)}) rotate(${f((R() - 0.5) * 20)})"`); }
    return sky('#0a2438', '#1a5468', '#58a09c') + stars(R, 80, '#fff', 0, 480) + glow(300, 430, 330, '#fff6d0', 0.7) + circle(300, 430, 98, '#fff8dd') + volcano(R, 120, 640, 260, 150, '#2d6a78', '#82b8ac') + volcano(R, 500, 640, 240, 120, '#235a69', '#6aa8a4') + water(R, 630, '#3a808a', '#0c2c3c', '#fff3c4', 120, 300) + glow(300, 740, 170, '#fff3c4', 0.5) + `<ellipse cx="300" cy="744" rx="92" ry="60" fill="#fff6d6" opacity=".55" filter="url(#yumusak)"/>` + sz;
  } },
  // Zühret-ün Nur: ışıktan çiçek
  zuhretunnur: { dark: true, art: (R) => {
    let fl = '';
    [[16, 300, 46, '#7a2f7e', 0.75], [16, 244, 42, '#b0408a', 0.85], [12, 190, 42, '#e0668f', 0.9], [12, 138, 34, '#f7a07a', 0.95], [8, 92, 28, '#ffd98a', 1]].forEach(([n, l, w, c, a], q) => { for (let k = 0; k < n; k++) fl += g(path(petal(l, w), c, 'stroke="#ffe6b8" stroke-width="1.6" stroke-opacity=".7"'), `transform="translate(300 580) rotate(${f((k * 360) / n + (q % 2 ? 180 / n : 0))})" opacity="${a}"`); });
    return sky('#1c0f3a', '#3f1d5e', '#1a0d33') + stars(R, 90) + rays(300, 580, 32, 620, '#ffd9a0', 0.3, 0, 360, 1.4) + glow(300, 580, 400, '#ff9ac0', 0.55) + fl + glow(300, 580, 110, '#fff6cc', 1) + circle(300, 580, 26, '#fff9df');
  } },
};
