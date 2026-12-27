// Yer imleri, işaretlenen yerler ve notlar. Yalnızca bu cihazda (localStorage) saklanır.
//
// Yer imi:   { id, type: 'bm', code, page, anchor: { pi, pc, off }, text, ts }
// İşaret:    { id, type: 'hl', code, page, lang, ed, color, note, text, segs, ts }
//   segs: işaretin blok (paragraf) parçaları: { p: sayfa no, b: blok sırası, s, e, t }
//     s/e: bloğun düz metnindeki (text.jsx blockBase) başlangıç ve bitiş; t: o parçanın metni.
//     Sayfanın metni sonradan düzeltilirse işaret t ile yeniden bulunur.
//   ed: çeviri nüshası (birden çok nüshası olan kitaplarda); Türkçe metinde null.
import { useSyncExternalStore } from 'react';

const KEY = 'kitaplik:bellikler';
export const HL_COLORS = ['yellow', 'green', 'blue', 'pink'];

const load = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v.filter((x) => x && x.id && x.code) : [];
  } catch {
    return [];
  }
};
let items = typeof localStorage === 'undefined' ? [] : load();
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
// Başka sekmede yapılan değişiklik
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    items = load();
    emit();
  });
}

function save(next) {
  items = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* depolama kapalı ya da dolu */
  }
  emit();
}

export const useNotes = () => useSyncExternalStore(subscribe, () => items);
export const getNote = (id) => items.find((x) => x.id === id) || null;

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export function addNote(data) {
  const item = { ...data, id: newId(), ts: Date.now() };
  save([...items, item]);
  return item;
}
export const updateNote = (id, patch) => save(items.map((x) => (x.id === id ? { ...x, ...patch } : x)));
export const removeNotes = (ids) => {
  const set = new Set(ids);
  save(items.filter((x) => !set.has(x.id)));
};
// Silmeyi geri alma
export const restoreNote = (item) => save([...items.filter((x) => x.id !== item.id), item].sort((a, b) => a.ts - b.ts));

// Yeni işaretin tamamen örttüğü, notu olmayan eski işaretler (yerine geçilir)
export const coveredBy = (segs, { code, lang, ed }) =>
  items
    .filter(
      (x) =>
        x.type === 'hl' && x.code === code && x.lang === lang && (x.ed ?? null) === (ed ?? null) && !x.note &&
        x.segs.every((o) => segs.some((n) => n.p === o.p && n.b === o.b && n.s <= o.s && n.e >= o.e)),
    )
    .map((x) => x.id);

// Bir işaretin, bloğun bugünkü metnindeki yeri: [s, e] ya da null.
export function placeSeg(seg, base) {
  if (base.slice(seg.s, seg.e) === seg.t) return [seg.s, seg.e];
  const at = seg.t ? base.indexOf(seg.t) : -1;
  return at < 0 ? null : [at, at + seg.t.length];
}

// Bütün notlar düz metin olarak (paylaşmak / yedeklemek için)
export function exportText(list, titleOf, t) {
  const out = [];
  let last = '';
  for (const x of list) {
    const title = titleOf(x.code);
    if (title !== last) out.push(`${out.length ? '\n' : ''}== ${title} ==`);
    last = title;
    out.push(`\n${t('pageN', { n: x.page })}${x.type === 'bm' ? ` · ${t('bookmark')}` : ''}`);
    if (x.text) out.push(x.type === 'hl' ? `“${x.text}”` : `${x.text}…`);
    if (x.note) out.push(`${t('note')}: ${x.note}`);
  }
  return out.join('\n');
}
