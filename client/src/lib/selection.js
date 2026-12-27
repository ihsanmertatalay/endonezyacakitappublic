// Okuyucuda seçilen metni, bloklardaki yerine çevirir (işaretlemek / paylaşmak için).
import { blockBase, parseBlocks } from './text.jsx';

// range: seçim, root: okuyucunun metin kabı, pageOf(no): sayfa verisi { no, tr, ind }
// -> { lang, page, text, segs: [{ p, b, s, e, t }] } ya da null
export function readSelection(range, root, pageOf) {
  if (!range || range.collapsed || !root.contains(range.commonAncestorContainer)) return null;
  const probe = document.createRange();
  const lengthTo = (el, node, offset) => {
    probe.setStart(el, 0);
    probe.setEnd(node, offset);
    return probe.toString().length;
  };
  const segs = [];
  let lang = null;
  for (const pageEl of root.querySelectorAll('.page')) {
    if (!range.intersectsNode(pageEl)) continue;
    const no = Number(pageEl.dataset.page);
    const page = pageOf(no);
    if (!page) continue;
    for (const el of pageEl.querySelectorAll('[data-b]')) {
      if (!range.intersectsNode(el)) continue;
      const [l, idx] = el.dataset.b.split(':');
      if (lang && l !== lang) continue; // yan yana okurken tek dil alınır
      const base = blockBase(parseBlocks(page[l])[Number(idx)] || {});
      let s = Infinity;
      let e = -1;
      for (const span of el.querySelectorAll('[data-o]')) {
        if (!range.intersectsNode(span)) continue;
        const len = span.textContent.length;
        const o = Number(span.dataset.o);
        let a = span.contains(range.startContainer) ? lengthTo(span, range.startContainer, range.startOffset) : 0;
        let z = span.contains(range.endContainer) ? lengthTo(span, range.endContainer, range.endOffset) : len;
        if (a >= z) continue;
        if (span.classList.contains('ar')) [a, z] = [0, len]; // Arapça ibare bölünmez
        s = Math.min(s, o + a);
        e = Math.max(e, o + z);
      }
      if (e < 0) continue;
      while (s < e && /\s/.test(base[s])) s++;
      while (e > s && /\s/.test(base[e - 1])) e--;
      if (e <= s) continue;
      lang = l;
      segs.push({ p: no, b: Number(idx), s, e, t: base.slice(s, e) });
    }
  }
  if (!segs.length) return null;
  return { lang, page: segs[0].p, text: segs.map((x) => x.t.replace(/\s+/g, ' ')).join('\n'), segs };
}
