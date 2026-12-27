// Kapak resimlerinin çizim araçları: hepsi SVG metni döndürür. Tuval 600 × 900 birimdir.
export const W = 600;
export const H = 900;

// Tohumlu rastgele sayı: aynı kapak her üretimde aynı çıkar.
export function rng(seed) {
  let a = 0;
  for (const c of String(seed)) a = (a * 31 + c.charCodeAt(0)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (n) => Math.round(n * 100) / 100;
let uid = 0;
export const id = (p = 'g') => `${p}${++uid}`;
export const resetIds = () => { uid = 0; };

export function lin(stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1, extra = '') {
  const i = id();
  return [i, `<linearGradient id="${i}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${extra}>${stopsOf(stops)}</linearGradient>`];
}
export function rad(stops, extra = '') {
  const i = id();
  return [i, `<radialGradient id="${i}" ${extra}>${stopsOf(stops)}</radialGradient>`];
}
const stopsOf = (s) => s.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('');

export const rect = (x, y, w, h, fill, extra = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}" ${extra}/>`;
export const circle = (x, y, r, fill, extra = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" ${extra}/>`;
export const path = (d, fill = 'none', extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
export const g = (inner, extra = '') => `<g ${extra}>${inner}</g>`;

export function sky(...colors) {
  const [i, d] = lin(colors.map((c, k) => (Array.isArray(c) ? c : [k / (colors.length - 1), c])));
  return d + rect(0, 0, W, H, `url(#${i})`);
}
export function glow(x, y, r, color, a = 0.9) {
  const [i, d] = rad([[0, color, a], [0.35, color, a * 0.45], [1, color, 0]]);
  return d + circle(x, y, r, `url(#${i})`);
}
export function sun(x, y, r, c1, c2, halo = c2) {
  const [i, d] = lin([[0, c1], [1, c2]]);
  return glow(x, y, r * 3.4, halo, 0.55) + d + circle(x, y, r, `url(#${i})`);
}
export function crescent(x, y, r, color, tilt = -28, k = 0.78) {
  const m = id('m');
  return `<mask id="${m}"><rect width="${W}" height="${H}" fill="#000"/>${circle(x, y, r, '#fff')}${g(circle(x + r * 0.42, y, r * k, '#000'), `transform="rotate(${tilt} ${x} ${y})"`)}</mask>` +
    glow(x, y, r * 3, color, 0.35) + circle(x, y, r, color, `mask="url(#${m})"`);
}
export function stars(R, n, color = '#fff', y0 = 0, y1 = H * 0.6, big = 0.12) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = R() * W;
    const y = y0 + (y1 - y0) * R() ** 1.25;
    // Yazıların üstüne (başlık bölgesi) büyük yıldız konmaz
    if (y < 60) continue;
    if (R() < big && y > 300) s += spark(x, y, 5 + R() * 9, color, 0.6 + R() * 0.4);
    else s += circle(x, y, 0.6 + R() * 1.5, color, `opacity="${f(0.35 + R() * 0.65)}"`);
  }
  return s;
}
export function spark(x, y, r, color, a = 1) {
  const q = r * 0.09;
  return path(`M${f(x)} ${f(y - r)}Q${f(x + q)} ${f(y - q)} ${f(x + r)} ${f(y)}Q${f(x + q)} ${f(y + q)} ${f(x)} ${f(y + r)}Q${f(x - q)} ${f(y + q)} ${f(x - r)} ${f(y)}Q${f(x - q)} ${f(y - q)} ${f(x)} ${f(y - r)}Z`, color, `opacity="${f(a)}"`);
}

// Dağ sırtı: orta nokta kaydırma ile pürüzlü çizgi
export function ridge(R, base, amp, rough = 0.52, peak = null) {
  let pts = [[-20, base + (R() - 0.5) * amp], [W + 20, base + (R() - 0.5) * amp]];
  if (peak) pts.splice(1, 0, ...peak.map(([x, y]) => [x, y]));
  let a = amp;
  for (let k = 0; k < 7; k++) {
    const nx = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [p, q] = [pts[i], pts[i + 1]];
      nx.push(p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + (R() - 0.5) * a * Math.min(1, (q[0] - p[0]) / 160 + 0.12)]);
    }
    nx.push(pts.at(-1));
    pts = nx;
    a *= rough;
  }
  return pts;
}
const poly = (pts) => 'M' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L');
// Mürekkep resmi gibi: tepesi koyu, eteği sise karışan dağ
export function mountain(pts, color, mist, depth = 220, a = 1) {
  const top = Math.min(...pts.map((p) => p[1]));
  const [i, d] = lin([[0, color, a], [0.55, color, a * 0.82], [1, mist, a * 0.9]], 0, top, 0, top + depth, 'gradientUnits="userSpaceOnUse"');
  return d + path(`${poly(pts)}L${W + 20} ${H + 10}L-20 ${H + 10}Z`, `url(#${i})`);
}
export function hill(y, h, color, color2, phase = 0, extra = '') {
  const [i, d] = lin([[0, color], [1, color2]], 0, y - h, 0, H, 'gradientUnits="userSpaceOnUse"');
  let p = `M-10 ${H + 10}L-10 ${f(y)}`;
  for (let x = -10; x <= W + 10; x += 20) p += `L${x} ${f(y - Math.sin(x / 190 + phase) * h * 0.6 - Math.sin(x / 83 + phase * 2.1) * h * 0.18)}`;
  return d + path(`${p}L${W + 10} ${H + 10}Z`, `url(#${i})`, extra);
}
export const hillY = (x, y, h, phase = 0) => y - Math.sin(x / 190 + phase) * h * 0.6 - Math.sin(x / 83 + phase * 2.1) * h * 0.18;

// Yatay sis / bulut şeritleri
export function mist(R, y, n, color, a = 0.5, spread = 80) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const w = 160 + R() * 380;
    const h = 8 + R() * 20;
    s += rect(R() * (W + 200) - 200, y + (R() - 0.5) * spread, w, h, color, `rx="${f(h / 2)}" opacity="${f(a * (0.35 + R() * 0.65))}" filter="url(#yumusak)"`);
  }
  return s;
}
export function water(R, y, c1, c2, line, n = 60, sunX = null) {
  const [i, d] = lin([[0, c1], [1, c2]], 0, y, 0, H, 'gradientUnits="userSpaceOnUse"');
  let s = d + rect(0, y, W, H - y, `url(#${i})`);
  for (let k = 0; k < n; k++) {
    const t = R();
    const yy = y + 4 + (H - y) * t ** 1.4;
    const w = (18 + R() * 90) * (0.4 + t);
    const near = sunX != null && R() < 0.62;
    const x = near ? sunX + (R() - 0.5) * (40 + 190 * t) : R() * W;
    s += rect(x - w / 2, yy, w, 1 + t * 2.4, line, `rx="1.5" opacity="${f((near ? 0.75 : 0.28) * (0.4 + R() * 0.6))}"`);
  }
  return s;
}

// Dallanan ağaç: [svg, uç noktaları]
export function tree(R, x, y, len, w, color, { depth = 8, spread = 0.5, lean = 0, shrink = 0.77 } = {}) {
  let s = '';
  const tips = [];
  const grow = (x0, y0, a, l, t, k) => {
    const bend = (R() - 0.5) * 0.35;
    const x1 = x0 + Math.sin(a) * l;
    const y1 = y0 - Math.cos(a) * l;
    const mx = (x0 + x1) / 2 + Math.cos(a) * l * bend;
    const my = (y0 + y1) / 2 + Math.sin(a) * l * bend;
    s += path(`M${f(x0)} ${f(y0)}Q${f(mx)} ${f(my)} ${f(x1)} ${f(y1)}`, 'none', `stroke="${color}" stroke-width="${f(Math.max(0.8, t))}" stroke-linecap="round"`);
    if (k <= 3) tips.push([x1, y1, k]);
    if (k <= 0) return;
    const n = R() < 0.22 ? 3 : 2;
    for (let i = 0; i < n; i++) grow(x1, y1, a + (i - (n - 1) / 2) * spread * (1.1 + R() * 0.6) + (R() - 0.5) * 0.3, l * (shrink + (R() - 0.5) * 0.16), t * 0.68, k - 1);
  };
  grow(x, y, lean, len, w, depth);
  return [s, tips];
}
// Beş yapraklı erik / kiraz çiçeği
export function blossom(x, y, r, color, core = '#c0392b', rot = 0, a = 1) {
  let s = '';
  for (let i = 0; i < 5; i++) s += g(`<ellipse cx="0" cy="${f(-r * 0.6)}" rx="${f(r * 0.44)}" ry="${f(r * 0.5)}" fill="${color}"/>`, `transform="rotate(${i * 72})"`);
  for (let i = 0; i < 7; i++) {
    const t = (i / 7) * Math.PI * 2;
    s += path(`M0 0L${f(Math.cos(t) * r * 0.5)} ${f(Math.sin(t) * r * 0.5)}`, 'none', `stroke="${core}" stroke-width="${f(r * 0.05)}"`) + circle(Math.cos(t) * r * 0.5, Math.sin(t) * r * 0.5, r * 0.06, core);
  }
  return g(s + circle(0, 0, r * 0.12, core), `transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)})" opacity="${a}"`);
}
const petal = (l, w) => `M0 0C${f(w)} ${f(-l * 0.3)} ${f(w * 0.8)} ${f(-l * 0.75)} 0 ${f(-l)}C${f(-w * 0.8)} ${f(-l * 0.75)} ${f(-w)} ${f(-l * 0.3)} 0 0Z`;
export function lotus(x, y, s, c1, c2, core = '#f2c14e') {
  const [i, d] = lin([[0, c2], [0.6, c1], [1, '#fff8f4']]);
  let o = d;
  const ring = (n, span, l, w, dy, a) => {
    for (let k = 0; k < n; k++) {
      const j = k % 2 ? n - 1 - (k >> 1) : k >> 1; // dıştan içe
      const t = -span + (2 * span * j) / (n - 1);
      o += g(path(petal(l * (1 - Math.abs(t) / 260), w), `url(#${i})`, `stroke="${c2}" stroke-opacity=".35" stroke-width="1"`), `transform="translate(0 ${dy}) rotate(${f(t)})" opacity="${a}"`);
    }
  };
  ring(9, 92, 118, 26, 0, 0.85);
  ring(7, 62, 124, 28, 2, 0.95);
  o += glow(0, -40, 46, core, 0.8);
  ring(5, 34, 104, 30, 6, 0.97);
  return g(o, `transform="translate(${x} ${y}) scale(${s})"`);
}
export function lily(x, y, rx, color, vein, a = 1) {
  let v = '';
  for (let k = -5; k <= 5; k++) v += path(`M0 0L${f(k * rx * 0.17)} ${f(-rx * 0.2 + Math.abs(k) * rx * 0.018)}M0 0L${f(k * rx * 0.17)} ${f(rx * 0.2 - Math.abs(k) * rx * 0.018)}`, 'none', `stroke="${vein}" stroke-width="1" opacity=".5"`);
  return g(`<ellipse rx="${rx}" ry="${f(rx * 0.24)}" fill="${color}"/>${v}`, `transform="translate(${x} ${y})" opacity="${a}"`);
}
export function leaf(l, w, fill, vein, n = 9, sw = 2) {
  let v = `M0 0L0 ${f(-l)}`;
  for (let k = 1; k <= n; k++) {
    const t = k / (n + 1);
    const ww = w * 0.72 * Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.08)) ** 0.8;
    v += `M0 ${f(-l * t)}Q${f(ww * 0.5)} ${f(-l * t - l * 0.035)} ${f(ww)} ${f(-l * t - l * 0.1)}M0 ${f(-l * t)}Q${f(-ww * 0.5)} ${f(-l * t - l * 0.035)} ${f(-ww)} ${f(-l * t - l * 0.1)}`;
  }
  return path(`M0 0C${f(w * 1.1)} ${f(-l * 0.18)} ${f(w * 1.05)} ${f(-l * 0.68)} 0 ${f(-l)}C${f(-w * 1.05)} ${f(-l * 0.68)} ${f(-w * 1.1)} ${f(-l * 0.18)} 0 0Z`, fill) + path(v, 'none', `stroke="${vein}" stroke-width="${sw}" stroke-linecap="round" opacity=".75"`);
}
export function lantern(x, y0, y, s, c, glowC) {
  const body = path('M0 -46L10 -36H-10ZM-20 -36H20L30 -18V22L18 40H-18L-30 22V-18Z', c) + path('M-13 -28H13L20 -14V18L11 31H-11L-20 18V-14Z', glowC) +
    path('M0 -30V32M-20 2H20M-13 -28L20 18M13 -28L-20 18', 'none', `stroke="${c}" stroke-width="2.6"`) + path('M-9 40H9L0 56Z', c) + path('M0 56V84', 'none', `stroke="${c}" stroke-width="3"`);
  return path(`M${x} ${y0}V${f(y - 46 * s)}`, 'none', `stroke="${c}" stroke-width="2"`) + glow(x, y, 120 * s, glowC, 0.7) + g(body, `transform="translate(${x} ${y}) scale(${s})"`);
}

// n köşeli girih rozeti (çizgilerle)
export function rosette(cx, cy, r, n, { k = 2, layers = 3, inner = 0.42, rot = 0 } = {}) {
  let d = '';
  const P = (a, q) => [cx + Math.sin(a) * q, cy - Math.cos(a) * q];
  const star = (q, step, off = 0) => {
    for (let i = 0; i < n; i++) {
      const [x1, y1] = P(off + (i / n) * 2 * Math.PI, q);
      const [x2, y2] = P(off + ((i + step) / n) * 2 * Math.PI, q);
      d += `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
    }
  };
  const base = (rot * Math.PI) / 180;
  star(r, k, base);
  if (layers > 1) star(r * 0.86, k + 1, base + Math.PI / n);
  if (layers > 2) star(r * 0.62, k, base);
  if (layers > 3) star(r, k + 2, base + Math.PI / n);
  // yapraklar
  for (let i = 0; i < n; i++) {
    const a = base + (i / n) * 2 * Math.PI;
    const w = Math.PI / n;
    const [x0, y0] = P(a, r * inner);
    const [x1, y1] = P(a, r * 0.95);
    const [c1, e1] = P(a - w * 0.85, r * (inner + 0.3));
    const [c2, e2] = P(a + w * 0.85, r * (inner + 0.3));
    d += `M${f(x0)} ${f(y0)}Q${f(c1)} ${f(e1)} ${f(x1)} ${f(y1)}Q${f(c2)} ${f(e2)} ${f(x0)} ${f(y0)}`;
  }
  return d;
}
export const ring = (cx, cy, r) => `M${f(cx - r)} ${cy}A${r} ${r} 0 1 1 ${f(cx + r)} ${cy}A${r} ${r} 0 1 1 ${f(cx - r)} ${cy}Z`;
// Sivri (kaş) kemer
export const arch = (cx, top, w, bottom, sp = 0.62) => {
  const h = w * sp;
  return `M${f(cx - w)} ${bottom}V${f(top + h)}C${f(cx - w)} ${f(top + h * 0.35)} ${f(cx - w * 0.3)} ${f(top + h * 0.28)} ${cx} ${top}C${f(cx + w * 0.3)} ${f(top + h * 0.28)} ${f(cx + w)} ${f(top + h * 0.35)} ${f(cx + w)} ${f(top + h)}V${bottom}`;
};
export { f, petal, poly };
