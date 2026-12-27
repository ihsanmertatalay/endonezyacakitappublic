// Nusantara motifleri: batik desenleri (kawung, parang, truntum, ceplok, mega mendung), tumpal kenarları ve
// manzara parçaları (yanardağ, pirinç taraçaları, hindistan cevizi, pinisi, katlı çatılı cami…).
// Hepsi SVG metni döndürür; tuval 600 × 900 birimdir.
import { H, W, circle, f, g, glow, id, leaf, lin, path, petal, rect, rosette } from './cizim.mjs';
import { HARITA, HARITA_W } from './harita.mjs';

// ---- Batik desenleri: [kimlik, <pattern>] ------------------------------------------------------
const pat = (w, h, inner, tr = '') => {
  const i = id('b');
  return [i, `<pattern id="${i}" width="${w}" height="${h}" patternUnits="userSpaceOnUse"${tr ? ` patternTransform="${tr}"` : ''}>${inner}</pattern>`];
};
export const BATIK = {
  // Kawung: çaprazda buluşan dörder yaprak
  kawung: (s, c) => {
    const p = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse rx="${f(s * 0.115)}" ry="${f(s * 0.27)}" fill="none" stroke="${c}" stroke-width="${f(s * 0.034)}"/><path d="M0 ${f(-s * 0.13)}V${f(s * 0.13)}" stroke="${c}" stroke-width="${f(s * 0.03)}" stroke-linecap="round"/></g>`;
    const q = s / 4;
    return pat(s, s, p(q, q, -45) + p(3 * q, q, 45) + p(q, 3 * q, 45) + p(3 * q, 3 * q, -45) + circle(s / 2, s / 2, s * 0.035, c) + [[0, 0], [s, 0], [0, s], [s, s]].map(([x, y]) => circle(x, y, s * 0.035, c)).join(''));
  },
  // Parang: çapraz akan dalgalı bıçaklar, aralarında baklavalar
  parang: (s, c) => pat(s * 0.62, s, path(`M${f(s * 0.05)} ${f(s * 0.08)}C${f(s * 0.5)} ${f(s * 0.1)} ${f(s * 0.02)} ${f(s * 0.5)} ${f(s * 0.52)} ${f(s * 0.56)}C${f(s * 0.3)} ${f(s * 0.62)} ${f(s * 0.12)} ${f(s * 0.5)} ${f(s * 0.12)} ${f(s * 0.34)}C${f(s * 0.12)} ${f(s * 0.2)} ${f(s * 0.16)} ${f(s * 0.16)} ${f(s * 0.05)} ${f(s * 0.08)}Z`, c) +
    circle(s * 0.42, s * 0.2, s * 0.055, 'none', `stroke="${c}" stroke-width="${f(s * 0.03)}"`) + path(`M0 ${f(s * 0.7)}H${f(s * 0.62)}M0 ${f(s * 0.94)}H${f(s * 0.62)}`, 'none', `stroke="${c}" stroke-width="${f(s * 0.03)}"`) + path(`M${f(s * 0.31)} ${f(s * 0.74)}L${f(s * 0.41)} ${f(s * 0.82)}L${f(s * 0.31)} ${f(s * 0.9)}L${f(s * 0.21)} ${f(s * 0.82)}Z`, c) + circle(0, s * 0.82, s * 0.03, c) + circle(s * 0.62, s * 0.82, s * 0.03, c), 'rotate(-45)'),
  // Truntum: yıldız gibi açan küçük çiçekler
  truntum: (s, c) => {
    const st = (x, y, r) => Array.from({ length: 8 }, (_, k) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${k * 45})">${path(petal(k % 2 ? r * 0.7 : r, r * 0.17), c)}</g>`).join('');
    return pat(s, s, st(s * 0.25, s * 0.25, s * 0.2) + st(s * 0.75, s * 0.75, s * 0.2) + circle(s * 0.75, s * 0.25, s * 0.035, c) + circle(s * 0.25, s * 0.75, s * 0.035, c) + [[0, 0], [s, 0], [0, s], [s, s], [s / 2, s / 2]].map(([x, y]) => circle(x, y, s * 0.02, c)).join(''));
  },
  // Ceplok: karelere yerleşen sekiz kollu rozetler
  ceplok: (s, c) => pat(s, s, path(rosette(s / 2, s / 2, s * 0.44, 8, { k: 3, layers: 1, inner: 0.24 }), 'none', `stroke="${c}" stroke-width="${f(s * 0.022)}"`) + circle(s / 2, s / 2, s * 0.07, c) +
    [[0, 0], [s, 0], [0, s], [s, s]].map(([x, y]) => path(`M${x} ${f(y - s * 0.14)}L${f(x + s * 0.14)} ${y}L${x} ${f(y + s * 0.14)}L${f(x - s * 0.14)} ${y}Z`, 'none', `stroke="${c}" stroke-width="${f(s * 0.022)}"`) + circle(x, y, s * 0.045, c)).join('')),
  // Mega mendung: iç içe bulutlar
  mega: (s, c) => {
    const one = (x, y) => [1, 0.68, 0.38].map((k) => `<path transform="translate(${f(x)} ${f(y)}) scale(${f(k * s * 0.0032)})" d="${MEGA}" fill="none" stroke="${c}" stroke-width="${f((s * 0.028) / (k * s * 0.0032))}"/>`).join('');
    return pat(s, s * 0.62, one(s * 0.5, s * 0.2) + one(0, s * 0.51) + one(s, s * 0.51) + one(0, -s * 0.11) + one(s, -s * 0.11));
  },
};
const MEGA = 'M-120 0C-134 -28 -106 -48 -84 -36C-84 -70 -44 -80 -26 -58C-12 -96 38 -90 42 -54C64 -70 96 -52 86 -27C114 -34 134 -12 119 2C126 18 104 28 90 15C72 36 40 30 30 15C10 36 -24 32 -34 15C-54 34 -84 28 -88 11C-104 22 -126 16 -120 0Z';

// Mega mendung bulutu; renkler dıştan içe
export const mega = (x, y, s, colors, line = '#fff', flip = 1, a = 1) =>
  g(colors.map((c, i) => path(MEGA, c, `transform="translate(0 ${f(i * 2.4)}) scale(${f(1 - (i * 0.78) / colors.length)})" stroke="${line}" stroke-opacity=".85" stroke-width="${f(2.2 / (1 - (i * 0.78) / colors.length) / s)}"`)).join(''), `transform="translate(${x} ${y}) scale(${f(s * flip)} ${s})" opacity="${a}"`);

// Tumpal (pucuk rebung): songket kenarlarındaki sıra sıra üçgenler. dir: 1 aşağı, -1 yukarı bakar
export function tumpal(x0, x1, y, h, n, dir, c, sw = 2) {
  const w = (x1 - x0) / n;
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + i * w;
    const m = x + w / 2;
    const t = (k, q) => `M${f(x + w * k)} ${y}Q${f(m - w * 0.12 * (1 - k))} ${f(y + dir * h * q * 0.45)} ${f(m)} ${f(y + dir * h * q)}Q${f(m + w * 0.12 * (1 - k))} ${f(y + dir * h * q * 0.45)} ${f(x + w * (1 - k))} ${y}`;
    s += path(t(0, 1) + t(0.17, 0.68), 'none', `stroke="${c}" stroke-width="${sw}" stroke-linejoin="round"`) + path(`${t(0.33, 0.38)}Z`, c) + circle(x, y + dir * h * 0.62, sw * 1.05, c) + circle(m, y + dir * (h + sw * 2.6), sw * 0.95, c);
  }
  return s + circle(x1, y + dir * h * 0.62, sw * 1.05, c);
}

// Takımada haritası; (cx, cy) ortası, w genişliği
export const nusantara = (cx, cy, w, fill, extra = '') => {
  const k = w / HARITA_W;
  return path(HARITA, fill, `transform="translate(${f(cx - w / 2)} ${f(cy - 183 * k)}) scale(${f(k * 1000) / 1000})" ${extra}`);
};

// ---- Manzara parçaları ---------------------------------------------------------------------------
// Yanardağ: içbükey yamaçlı koni; yamaçlarda sırtlar, istenirse tepesinde duman
export function volcano(R, x, base, w, h, c, mist, { smoke = null, light = '#fff' } = {}) {
  const top = base - h;
  const [i, d] = lin([[0, c], [0.55, c, 0.9], [1, mist]], 0, top, 0, base, 'gradientUnits="userSpaceOnUse"');
  const r = w * 0.055;
  let ribs = '';
  for (let k = 0; k < 13; k++) {
    const t = (k - 6) / 6;
    const e = t * w * (0.62 + R() * 0.3);
    ribs += path(`M${f(x + t * r * 0.9)} ${f(top + 6 + R() * 8)}C${f(x + t * w * 0.16)} ${f(top + h * 0.32)} ${f(x + e * 0.5)} ${f(top + h * 0.7)} ${f(x + e)} ${f(base - h * (0.1 + R() * 0.16))}`, 'none', `stroke="${t < 0.2 ? light : '#000'}" stroke-width="${f(1.4 + R() * 2.6)}" stroke-linecap="round" opacity="${f(0.07 + R() * 0.1)}"`);
  }
  let s = '';
  if (smoke) for (let k = 0; k < 9; k++) s += circle(x + k * 9 + (R() - 0.5) * 16, top - 10 - k * 13, 9 + k * 4.4, smoke, `opacity="${f(0.5 - k * 0.045)}" filter="url(#yumusak)"`);
  return s + d + path(`M${f(x - w)} ${base}C${f(x - w * 0.5)} ${f(base - h * 0.12)} ${f(x - w * 0.2)} ${f(base - h * 0.62)} ${f(x - r)} ${f(top)}Q${f(x - r * 0.4)} ${f(top + h * 0.035)} ${f(x)} ${f(top + h * 0.022)}T${f(x + r)} ${f(top + 2)}C${f(x + w * 0.2)} ${f(base - h * 0.62)} ${f(x + w * 0.5)} ${f(base - h * 0.12)} ${f(x + w)} ${base}V${H + 10}H${f(x - w)}Z`, `url(#${i})`) + ribs;
}

// Hindistan cevizi ağacı
export function palm(R, x, y, h, c, lean = 0.15, { nut = null, n = 11 } = {}) {
  const tx = x + lean * h;
  const ty = y - h;
  const w = h * 0.026;
  let s = path(`M${f(x - w * 1.5)} ${y}Q${f(x + lean * h * 0.18 - w)} ${f(y - h * 0.55)} ${f(tx - w * 0.6)} ${f(ty)}H${f(tx + w * 0.6)}Q${f(x + lean * h * 0.18 + w)} ${f(y - h * 0.55)} ${f(x + w * 1.5)} ${y}Z`, c);
  const L = h * 0.44;
  for (let k = 0; k < n; k++) {
    const a = -205 + (k * 230) / (n - 1) + (R() - 0.5) * 12;
    const t = (a * Math.PI) / 180;
    const l = L * (0.86 + R() * 0.26);
    const ex = Math.cos(t) * l;
    const ey = Math.sin(t) * l * 0.8 + l * 0.34;
    const mx = Math.cos(t) * l * 0.56;
    const my = Math.sin(t) * l * 0.82 - l * 0.1;
    let q = '';
    for (let j = 2; j <= 20; j++) {
      const u = j / 20;
      const px = 2 * u * (1 - u) * mx + u * u * ex;
      const py = 2 * u * (1 - u) * my + u * u * ey;
      const b = l * 0.27 * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.12)) ** 0.7;
      const dx = Math.sign(ex || 1) * b * 0.5;
      q += `M${f(px)} ${f(py)}l${f(dx)} ${f(b * 0.8)}M${f(px)} ${f(py)}l${f(dx * 1.15)} ${f(-b * 0.22)}`;
    }
    s += g(path(`M0 0Q${f(mx)} ${f(my)} ${f(ex)} ${f(ey)}`, 'none', `stroke="${c}" stroke-width="${f(h * 0.011)}" stroke-linecap="round"`) + path(q, 'none', `stroke="${c}" stroke-width="${f(h * 0.0125)}" stroke-linecap="round"`), `transform="translate(${f(tx)} ${f(ty)})"`);
  }
  if (nut) s += circle(tx - w * 1.5, ty + w * 1.8, w * 1.5, nut) + circle(tx + w * 1.4, ty + w * 2, w * 1.5, nut) + circle(tx, ty + w * 2.8, w * 1.5, nut);
  return s;
}

// Pirinç taraçaları: arkadan öne kıvrılan basamaklar; bazıları suyla dolu
export function terraces(R, y0, y1, n, back, front, { rim = '#f3f0b8', wet = '#cfe6e6', phase = 0, rice = true } = {}) {
  const mix = (t) => back.map((v, i) => Math.round(v + (front[i] - v) * t));
  let s = '';
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1);
    const y = y0 + (y1 - y0) * t ** 1.35;
    const amp = 10 + 26 * t;
    const per = 120 + 90 * t;
    const Y = (x) => y + Math.sin(x / per + phase + k * 0.75) * amp + Math.sin(x / (per * 0.42) + k * 1.7) * amp * 0.22;
    let d = `M-10 ${H + 10}`;
    let top = '';
    for (let x = -10; x <= W + 10; x += 12) {
      d += `L${x} ${f(Y(x))}`;
      top += `${top ? 'L' : 'M'}${x} ${f(Y(x))}`;
    }
    const c = mix(t);
    const [i, def] = lin([[0, `rgb(${c.map((v) => Math.min(255, v + 34))})`], [0.35, `rgb(${c})`], [1, `rgb(${c.map((v) => Math.round(v * 0.62))})`]], 0, y - amp, 0, y + 50 + 70 * t, 'gradientUnits="userSpaceOnUse"');
    s += def + path(`${d}L${W + 10} ${H + 10}Z`, `url(#${i})`);
    if (wet && k % 3 === 1) s += path(top, 'none', `stroke="${wet}" stroke-width="${f(5 + 12 * t)}" opacity=".85" transform="translate(0 ${f(5 + 7 * t)})"`);
    s += path(top, 'none', `stroke="${rim}" stroke-width="${f(1.6 + 2.4 * t)}" opacity=".9"`);
    if (rice && k % 3 !== 1) {
      let q = '';
      for (let j = 0; j < 90; j++) {
        const x = R() * W;
        const l = (5 + 13 * t) * (0.7 + R() * 0.6);
        const yy = Y(x) + (8 + R() * 16) * (0.6 + t);
        q += `M${f(x)} ${f(yy)}l${f((R() - 0.5) * 6)} ${f(-l)}`;
      }
      s += path(q, 'none', `stroke="${rim}" stroke-width="${f(1 + t)}" stroke-linecap="round" opacity=".38"`);
    }
  }
  return s;
}

// Pinisi: iki direkli Sulawesi yelkenlisi
export function pinisi(x, y, s, hull, sail, line) {
  const v = (d) => path(d, sail, `stroke="${line}" stroke-width="1.6" stroke-linejoin="round"`);
  return g(
    path('M-52 -14V-196M48 -14V-172M-52 -30L-168 -40M118 -34L48 -170', 'none', `stroke="${line}" stroke-width="4" stroke-linecap="round"`) +
      v('M-58 -188Q-92 -110 -60 -36L-104 -44Q-116 -104 -58 -188Z') + v('M-60 -190Q-128 -120 -112 -46L-138 -46Q-140 -120 -60 -190Z') + v('M-64 -192Q-160 -126 -146 -46L-166 -44Q-172 -126 -64 -192Z') +
      v('M-46 -178Q-8 -160 34 -150Q30 -80 36 -34H-46Z') + v('M-46 -200Q-20 -194 20 -158L-46 -182Z') + v('M54 -156Q84 -140 108 -128Q104 -78 110 -40H54Z') + v('M54 -176Q74 -168 98 -136L54 -160Z') +
      path('M-150 -24C-120 -14 60 -12 126 -30L132 -20L110 16Q100 26 80 26H-86Q-122 20 -150 -24Z', hull) + path('M-140 -14C-100 -4 60 -2 122 -18', 'none', `stroke="${sail}" stroke-width="3.4" opacity=".85"`) + rect(66, -40, 44, 16, hull),
    `transform="translate(${x} ${y}) scale(${s})"`,
  );
}

// Üç katlı çatısı (tajug) olan Nusantara camii
export function tajug(x, y, s, c, light, trim) {
  const roof = (yy, w, h) => path(`M${-w} ${yy}L${f(-w * 0.4)} ${yy - h}H${f(w * 0.4)}L${w} ${yy}Z`, c) + path(`M${-w} ${yy}H${w}`, 'none', `stroke="${trim}" stroke-width="3.4"`);
  const win = (yy, w, n) => rect(-w, yy, 2 * w, 16, c) + Array.from({ length: n }, (_, k) => rect(-w + 7 + k * ((2 * w - 14) / n), yy + 4, (2 * w - 14) / n - 5, 9, light)).join('');
  let col = '';
  for (let k = 0; k < 8; k++) col += rect(-150 + k * 41.6, -92, 9, 92, c);
  let door = '';
  for (let k = 0; k < 7; k++) door += path(`M${f(-138 + k * 41.6)} 0V-56A14 16 0 0 1 ${f(-110 + k * 41.6)} -56V0Z`, light, `opacity="${k === 3 ? 1 : 0.85}"`);
  const top = -304;
  return g(rect(-150, -92, 300, 92, c) + door + col + rect(-172, -4, 344, 14, c) + rect(-190, 8, 380, 12, c) + roof(-88, 196, 76) + win(-178, 60, 7) + roof(-174, 128, 62) + win(-250, 38, 5) + path('M-86 -246L0 -336L86 -246Z', c) + path('M-86 -246H86', 'none', `stroke="${trim}" stroke-width="3.4"`) +
    path(`M0 ${top - 20}V${top - 74}`, 'none', `stroke="${trim}" stroke-width="4"`) + circle(0, top - 38, 8, trim) + circle(0, top - 53, 5.4, trim) + path(`M-8 ${top - 84}A11 11 0 1 0 8 ${top - 84}A9 9 0 1 1 -8 ${top - 84}Z`, trim), `transform="translate(${x} ${y}) scale(${s})"`);
}

// Yasemin (melati): katmerli beyaz çiçek
export function melati(x, y, r, c = '#fff', shade = '#e4ead2', core = '#e9d27a', rot = 0) {
  let s = '';
  for (let k = 0; k < 7; k++) s += g(path(petal(r, r * 0.42), shade), `transform="rotate(${f((k * 360) / 7)})"`);
  for (let k = 0; k < 7; k++) s += g(path(petal(r * 0.95, r * 0.37), c, `stroke="${shade}" stroke-width="${f(r * 0.025)}"`), `transform="rotate(${f((k * 360) / 7 + 3)})"`);
  for (let k = 0; k < 5; k++) s += g(path(petal(r * 0.6, r * 0.3), c, `stroke="${shade}" stroke-width="${f(r * 0.03)}"`), `transform="rotate(${k * 72 + 20})"`);
  return g(s + circle(0, 0, r * 0.12, core), `transform="translate(${f(x)} ${f(y)}) rotate(${rot})"`);
}

// Ön plandaki eğrelti / muz yaprağı kümesi
export const fronds = (x, y, l, c, vein, list, w = 0.2) => list.map(([r, k, a = 1]) => g(leaf(l * k, l * k * w, c, vein, 14, 1.8), `transform="translate(${x} ${y}) rotate(${r})" opacity="${a}"`)).join('');

export const haze = (y, h, c, a = 0.8) => {
  const [i, d] = lin([[0, c, 0], [0.5, c, a], [1, c, 0]]);
  return d + rect(0, y - h / 2, W, h, `url(#${i})`);
};
export { glow };
