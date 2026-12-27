// Kitap metnini (düz yazı) bloklara ayırır ve ekrana basar.
//
// Metin sözdizimi:
//   boş satır            -> yeni paragraf
//   # / ## / ###         -> başlık
//   [Meali: ...]         -> Arapça ibarenin meali (Endonezyaca metinde [Artinya: ...])
//   {(Haşiye): ...}      -> dipnot (Endonezyaca metinde {(Catatan): ...}; {1: ...} ve {*: ...} de olur)
//   * * *                -> ayraç
//
// Mealler kitabın aslında yoktur; bu yüzden açıktan yazılmaz. Arapça ibareye
// tıklanınca altında bir kutuda görünür, kutunun dışına tıklanınca kapanır.
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { norm } from '../../../shared/normalize.js';
import { tNow } from './i18n.js';

const AR = '\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFF';
const AR_RUN = new RegExp(`[${AR}](?:[${AR}\\s\\u200c\\u200d.,:;!?()«»"'\\-*0-9]*[${AR}])?`, 'g');
const HAS_AR = new RegExp(`[${AR}]`);
const HAS_LETTER = /[A-Za-zÀ-ɏ]/;
// Türkçe metinde "[Meali: …]", Endonezyaca metinde "[Artinya: …]". Mealin içinde bir düzey […] olabilir.
const MEAL = /\[(?:Meali|Artinya):\s*((?:[^[\]]|\[[^[\]]*\])*)(?:\]|$)/g;
// Dipnotun başı: "{(Catatan-1): …", "{(*): …", "{1: …", "{*: …"
const FN = /^\{(?:\(([^)]*)\)|([\w*-]{1,14}|\*+)(?=:))[ \t]*:?\s*([\s\S]*?)\}?$/;
const FN_START = /^\{(?:\(|[\w*-]{1,14}:)/;

// Kaynak metinlerde "çeken esre" (harfin altındaki dik çizgi) U+06EA ile yazılmıştır. Bu karakter
// Unicode'da başka bir işarettir ve yazı tiplerinde içi boş baklava olarak çizilir; doğru karşılığı
// U+0656'dır (alt elif). Ekrana basarken çevrilir; veritabanındaki metin değişmez.
// (Tek karakter tek karaktere çevrildiği için arama vurgusunun konumları kaymaz.)
const showArabic = (s) => s.replace(/\u06EA/g, '\u0656');

function pushText(out, s) {
  let last = 0;
  for (const m of s.matchAll(AR_RUN)) {
    if (m.index > last) out.push({ t: 'text', v: s.slice(last, m.index) });
    out.push({ t: 'ar', v: showArabic(m[0]) });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ t: 'text', v: s.slice(last) });
}

// Meali, hemen önündeki Arapça ibareye (araya ★ gibi işaretler girmiş olsa da
// ibarenin tamamına) bağlar: [ar, " ★ ", ar, " ", meal] -> [{ar, meal}, " "]
function attachMeal(out, meal) {
  let i = out.length - 1;
  let first = -1;
  let lastAr = -1;
  while (i >= 0) {
    const tok = out[i];
    if (tok.t === 'ar' && !tok.meal) {
      if (lastAr < 0) lastAr = i;
      first = i;
    } else if (tok.t !== 'text' || HAS_LETTER.test(tok.v)) break;
    i--;
  }
  if (first < 0) {
    out.push({ t: 'meal', v: meal }); // önünde Arapça yok: olduğu gibi gösterilir
    return;
  }
  const merged = { t: 'ar', v: out.slice(first, lastAr + 1).map((x) => x.v).join(''), meal };
  out.splice(first, lastAr + 1 - first, merged);
}

function tokenize(text) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(MEAL)) {
    if (m.index > last) pushText(out, text.slice(last, m.index));
    const meal = m[1].trim();
    if (meal) attachMeal(out, meal);
    last = m.index + m[0].length;
  }
  if (last < text.length) pushText(out, text.slice(last));
  return out;
}

function classify(s) {
  const h = s.match(/^(#{1,3})[ \t]+([^\n]+)$/);
  if (h) return { type: 'h', level: h[1].length, text: h[2].trim(), tokens: tokenize(h[2].trim()) };
  if (/^(?:\*[ \t]*){3,}$|^[-–—_]{3,}$/.test(s)) return { type: 'sep' };
  const fn = s.match(FN);
  if (fn) return { type: 'fn', label: (fn[1] ?? fn[2]).trim(), tokens: tokenize(fn[3].trim()) };
  const bare = s.replace(MEAL, '');
  if (HAS_AR.test(bare) && !HAS_LETTER.test(bare)) return { type: 'ar', tokens: tokenize(s) };
  return { type: 'p', tokens: tokenize(s) };
}

const cache = new Map();

export function parseBlocks(text) {
  if (!text) return [];
  const hit = cache.get(text);
  if (hit) return hit;
  const raw = text
    .split(/\n[ \t]*\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const blocks = [];
  for (let i = 0; i < raw.length; i++) {
    let s = raw[i];
    // Birden çok paragrafa yayılan dipnot: kapanış ayracına kadar birleştir.
    const isFn = (x) => FN_START.test(x);
    const closed = (x) => x.endsWith('}');
    if (isFn(s) && !closed(s)) {
      let j = i + 1;
      while (j < raw.length && j - i <= 8 && !closed(raw[j]) && !isFn(raw[j])) j++;
      if (j < raw.length && closed(raw[j]) && !isFn(raw[j])) {
        s = raw.slice(i, j + 1).join('\n\n');
        i = j;
      }
    }
    blocks.push(classify(s));
  }
  if (cache.size > 600) cache.clear();
  cache.set(text, blocks);
  return blocks;
}

// Aranan ifadeyi <mark> ile işaretler (büyük/küçük harf ve şapka duyarsız).
function highlight(str, q, key) {
  if (!q) return str;
  const n = norm(str);
  let at = n.indexOf(q);
  if (at < 0) return str;
  const parts = [];
  let last = 0;
  while (at >= 0) {
    if (at > last) parts.push(str.slice(last, at));
    parts.push(<mark key={`${key}-${at}`}>{str.slice(at, at + q.length)}</mark>);
    last = at + q.length;
    at = n.indexOf(q, last);
  }
  if (last < str.length) parts.push(str.slice(last));
  return parts;
}

// ---- Okuyucunun işaretleri -------------------------------------------------------------
// İşaretlerin yeri, bloğun "düz metni" üzerinden tutulur: Arapça ibareler dahil, mealler hariç.
export const blockBase = (b) => (b.tokens || []).map((tok) => (tok.t === 'meal' ? '' : tok.v)).join('');

const lastOf = (list, fn) => list.filter(fn).pop(); // üst üste gelen işaretlerde en sonuncusu görünür
const hlClass = (h, end) => `uhl uhl-${h.color}${h.note && h.last && end >= h.e ? ' has-note' : ''}`;

// Düz metnin [o, o + str.length) aralığındaki parçası; hls: bloktaki işaretler [{ id, s, e, color, note, last }]
function piece(str, o, q, key, hls) {
  const on = hls?.filter((h) => h.s < o + str.length && h.e > o);
  if (!on?.length) return highlight(str, q, key);
  const cuts = new Set([0, str.length]);
  for (const h of on) {
    cuts.add(Math.max(0, h.s - o));
    cuts.add(Math.min(str.length, h.e - o));
  }
  const at = [...cuts].sort((a, b) => a - b);
  return at.slice(0, -1).map((s, i) => {
    const e = at[i + 1];
    const h = lastOf(on, (x) => x.s <= o + s && x.e >= o + e);
    const inner = highlight(str.slice(s, e), q, `${key}-${s}`);
    return h ? (
      <span key={`${key}-${s}`} className={hlClass(h, o + e)} data-hl={h.id}>
        {inner}
      </span>
    ) : (
      <span key={`${key}-${s}`}>{inner}</span>
    );
  });
}

// data-o: parçanın düz metindeki başlangıcı (seçimin yerini bulmak için; bkz. lib/selection.js)
function renderText(v, q, key, o, hls) {
  if (!v.includes('\n')) {
    return (
      <span key={key} data-o={o}>
        {piece(v, o, q, key, hls)}
      </span>
    );
  }
  const lines = v.split('\n');
  let at = o;
  return (
    <span key={key}>
      {lines.map((line, i) => {
        const start = at;
        at += line.length + 1;
        return (
          <span key={i}>
            <span data-o={start}>{piece(line, start, q, `${key}-l${i}`, hls)}</span>
            {i < lines.length - 1 && <br />}
          </span>
        );
      })}
    </span>
  );
}

// Meal metni (içinde Arapça geçebilir).
function MealText({ v, q }) {
  const parts = [];
  pushText(parts, v);
  return parts.map((p, i) =>
    p.t === 'ar' ? (
      <span key={i} className="ar" lang="ar" dir="rtl">
        {p.v}
      </span>
    ) : (
      <span key={i}>{highlight(p.v, q, i)}</span>
    ),
  );
}

// ---- Tıklanınca meali kutuda gösteren Arapça ibare -------------------------------------
let dismissEvent = null;
// Bu tıklama açık bir meal kutusunu kapattıysa true döner (okuyucu, çubukları oynatmasın diye).
export const closedMealBox = (nativeEvent) => nativeEvent === dismissEvent;

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

function ArMeal({ text, meal, q, o, hl }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const ref = useRef(null);
  const boxRef = useRef(null);

  // Arama sonucu mealin içindeyse kutu kendiliğinden açılır.
  useEffect(() => {
    if (q && norm(meal).includes(q)) setOpen(true);
  }, [q, meal]);

  // Kutuyu ibarenin hemen altına, bloğun dışına taşmayacak biçimde yerleştir.
  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return undefined;
    }
    const el = ref.current;
    const box = boxRef.current;
    const block = el.closest('.bk') || el.offsetParent;
    if (!block || !box) return undefined;
    const place = () => {
      const b = block.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const inner = block.clientWidth;
      const w = Math.min(box.offsetWidth, inner);
      const center = r.left + r.width / 2 - b.left - block.clientLeft;
      const left = clamp(center - w / 2, 0, Math.max(0, inner - w));
      setPos({
        top: r.bottom - b.top - block.clientTop + 8,
        left,
        arrow: clamp(center - left, 18, Math.max(18, w - 18)),
      });
    };
    place();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    ro?.observe(block);
    return () => ro?.disconnect();
  }, [open]);

  // Kutunun dışına tıklanınca (ya da Esc) kapan.
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => {
      if (boxRef.current?.contains(e.target) || ref.current?.contains(e.target)) return;
      dismissEvent = e;
      setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <span
        ref={ref}
        className={`ar has-meal${hl ? ` ${hl.cls}` : ''}`}
        data-o={o}
        data-hl={hl?.id}
        lang="ar"
        dir="rtl"
        role="button"
        tabIndex={0}
        aria-expanded={open}
        title={open ? undefined : tNow('mealClick')}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            setOpen((o) => !o);
          }
        }}
      >
        {text}
      </span>
      {open && (
        <span
          ref={boxRef}
          className="meal-pop"
          role="note"
          style={
            pos
              ? { top: pos.top, left: pos.left, '--arrow': `${pos.arrow}px` }
              : { top: 0, left: 0, visibility: 'hidden' }
          }
        >
          <MealText v={meal} q={q} />
        </span>
      )}
    </>
  );
}

// mealInline: mealler tıklamaya gerek kalmadan, ibarenin yanında/altında açık yazılır.
function Inline({ tokens, mealInline, q, hls }) {
  let next = 0;
  return tokens.map((tok, i) => {
    const o = next;
    if (tok.t !== 'meal') next += tok.v.length;
    if (tok.t === 'ar') {
      // Arapça ibare bölünmez: işaret bir parçasına değse de tamamı boyanır.
      const h = hls && lastOf(hls, (x) => x.s < next && x.e > o);
      const hl = h && { id: h.id, cls: hlClass(h, next) };
      if (tok.meal && !mealInline) return <ArMeal key={i} text={tok.v} meal={tok.meal} q={q} o={o} hl={hl} />;
      return (
        <span key={i}>
          <span className={`ar${hl ? ` ${hl.cls}` : ''}`} lang="ar" dir="rtl" data-o={o} data-hl={hl?.id}>
            {tok.v}
          </span>
          {tok.meal && (
            <>
              {' '}
              <span className="meal">
                <MealText v={tok.meal} q={q} />
              </span>
            </>
          )}
        </span>
      );
    }
    if (tok.t === 'meal') {
      return (
        <span key={i} className="meal">
          <MealText v={tok.v} q={q} />
        </span>
      );
    }
    return renderText(tok.v, q, i, o, hls);
  });
}

// id: bloğun kimliği ("ind:3"; dil ve sayfadaki sırası), hls: bloktaki işaretler
export const Block = memo(function Block({ b, pi, id, hls, mealInline = false, q = '' }) {
  const anchor = { 'data-pi': pi, 'data-b': id };
  switch (b.type) {
    case 'h': {
      const Tag = `h${b.level + 1}`;
      return (
        <Tag className={`bk bk-h bk-h${b.level}`} data-h="" {...anchor}>
          <Inline tokens={b.tokens} mealInline={mealInline} q={q} hls={hls} />
        </Tag>
      );
    }
    case 'sep':
      return (
        <div className="bk bk-sep" role="separator" {...anchor}>
          <span>✦</span>
        </div>
      );
    case 'fn':
      return (
        <aside className="bk bk-fn" {...anchor}>
          {b.label && <span className="fn-label">{b.label}</span>}
          <Inline tokens={b.tokens} mealInline={mealInline} q={q} hls={hls} />
        </aside>
      );
    case 'ar':
      return (
        <p className="bk bk-ar" {...anchor}>
          <Inline tokens={b.tokens} mealInline={mealInline} q={q} hls={hls} />
        </p>
      );
    default:
      return (
        <p className="bk bk-p" {...anchor}>
          <Inline tokens={b.tokens} mealInline={mealInline} q={q} hls={hls} />
        </p>
      );
  }
});

export const Blocks = memo(function Blocks({ text, mealInline, q, anchors = false }) {
  return parseBlocks(text).map((b, i) => (
    <Block key={i} b={b} pi={anchors ? i : undefined} mealInline={mealInline} q={q} />
  ));
});

export const normQuery = (s) => norm(String(s || '').trim()).replace(/\s+/g, ' ');
