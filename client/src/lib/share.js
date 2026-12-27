// Alıntı paylaşma: düz metin ya da resim (kart). Tarayıcının paylaşım menüsü açılır; o yoksa
// kopyalama / indirme kullanılır.
const SITE = window.location.origin;

export const quoteText = ({ text, title, page, code, pageLabel }) =>
  `“${text}”\n\n— ${title}, ${pageLabel}\n${SITE}/oku/${code}/${page}`;

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(el);
    el.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      /* desteklenmiyor */
    }
    el.remove();
    return ok;
  }
}

// -> 'shared' | 'copied' | 'cancelled' | 'failed'
export async function shareText(text) {
  try {
    if (navigator.share) {
      await navigator.share({ text });
      return 'shared';
    }
  } catch (e) {
    if (e?.name === 'AbortError') return 'cancelled';
  }
  return (await copyText(text)) ? 'copied' : 'failed';
}

// -> 'shared' | 'saved' | 'cancelled' | 'failed'
export async function shareImage(canvas, name = 'risale.png') {
  try {
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
      return 'shared';
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    return 'saved';
  } catch (e) {
    return e?.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

// ---- Alıntı kartı --------------------------------------------------------------------------
export const CARD_STYLES = [
  { id: 'cream', bg: '#fbf6ec', ink: '#2b2520', soft: '#8a7a5e', line: '#c9b27c' },
  { id: 'green', bg: '#0f4f45', ink: '#fdf8ea', soft: '#c6dccf', line: '#d9b866' },
  { id: 'dark', bg: '#16181c', ink: '#ece8df', soft: '#a39d91', line: '#5cc2ad' },
];
const W = 1080;
const PAD = 112;
const FAMILY = "'Literata Variable', 'Scheherazade New', Georgia, serif";

function wrap(ctx, text, width) {
  const lines = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
  }
  return lines;
}

// Alıntıyı 1080 px genişliğinde, metne göre uzayan (en çok 1920 px) bir karta çizer.
export async function quoteCard({ text, title, pageLabel, style = 'cream' }) {
  const c = CARD_STYLES.find((x) => x.id === style) || CARD_STYLES[0];
  await Promise.all([
    document.fonts?.load(`500 40px ${FAMILY}`, `${text}${title}${pageLabel}`),
    document.fonts?.load(`400 40px 'Scheherazade New'`, 'بسم'),
  ]).catch(() => {});
  const canvas = document.createElement('canvas');
  let ctx = canvas.getContext('2d');
  const maxText = 1920 - 2 * PAD - 260;
  let size = 58;
  let lines;
  for (; ; size -= 3) {
    ctx.font = `500 ${size}px ${FAMILY}`;
    lines = wrap(ctx, text, W - 2 * PAD);
    if (lines.length * size * 1.55 <= maxText || size <= 28) break;
  }
  const lh = size * 1.55;
  const fit = Math.floor(maxText / lh);
  if (lines.length > fit) {
    lines = lines.slice(0, fit);
    lines[fit - 1] += '…';
  }
  const H = Math.max(1080, Math.round(lines.length * lh + 2 * PAD + 260));
  canvas.width = W;
  canvas.height = H;
  ctx = canvas.getContext('2d');
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(44, 44, W - 88, H - 88);
  ctx.lineWidth = 1;
  ctx.strokeRect(56, 56, W - 112, H - 112);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = c.line;
  ctx.font = `400 46px ${FAMILY}`;
  ctx.fillText('❖', W / 2, 136);
  ctx.fillStyle = c.ink;
  ctx.font = `500 ${size}px ${FAMILY}`;
  const top = 136 + (H - 136 - 210) / 2 - (lines.length * lh) / 2;
  lines.forEach((line, i) => ctx.fillText(line, W / 2, top + lh * (i + 0.5)));
  ctx.fillStyle = c.line;
  ctx.fillRect(W / 2 - 60, H - 206, 120, 2);
  ctx.fillStyle = c.ink;
  ctx.font = `650 34px ${FAMILY}`;
  ctx.fillText(`${title} · ${pageLabel}`, W / 2, H - 160, W - 2 * PAD);
  ctx.fillStyle = c.soft;
  ctx.font = `500 26px ${FAMILY}`;
  ctx.fillText(`Risalah Nur · ${window.location.host}`, W / 2, H - 108);
  return canvas;
}
