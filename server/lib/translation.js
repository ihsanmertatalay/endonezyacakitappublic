// Çeviri metnini asıl (Türkçe) metne göre tamamlayan yardımcılar.
//
// Çeviri dosyalarında Arapça ibareler yazılmayabilir; yerlerine ⟦A1⟧, ⟦A2⟧… etiketleri konur.
// n numaralı etiket, asıl sayfadaki n. Arapça ibareye karşılık gelir.

const AR = '\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFF';
const AR_RUN = new RegExp(`[${AR}]+(?:[ \\u00A0\\u200C\\u200D\\u200E\\u200F]+[${AR}]+)*`, 'g');
const TAG = /⟦A(\d+)(?::[^⟧]*)?⟧/g;
const HEAD = /^(#{1,3}) /;

const paragraphs = (s) => s.split(/\n[ \t]*\n+/).map((p) => p.trim()).filter(Boolean);

// ⟦A3⟧ etiketlerini asıl metindeki Arapça ibarelerle değiştirir.
export function restoreArabic(ind, tr) {
  if (!ind.includes('⟦A')) return { text: ind, missing: 0 };
  const runs = tr.match(AR_RUN) || [];
  let missing = 0;
  const text = ind.replace(TAG, (m, n) => {
    const run = runs[Number(n) - 1];
    if (run === undefined) {
      missing++;
      return m;
    }
    return run;
  });
  return { text, missing };
}

// Paragraf sayıları eşitse, asıl metindeki başlık işaretlerini (# / ## / ###)
// çevirinin aynı sıradaki paragrafına taşır. -> { text, aligned }
export function transferHeadings(ind, tr) {
  const a = paragraphs(tr);
  const b = paragraphs(ind);
  if (!b.length || a.length !== b.length) return { text: ind, aligned: false };
  let changed = false;
  for (let i = 0; i < a.length; i++) {
    const m = a[i].match(HEAD);
    if (m && !HEAD.test(b[i]) && !b[i].includes('\n') && b[i].length <= 200) {
      b[i] = `${m[1]} ${b[i]}`;
      changed = true;
    }
  }
  return { text: changed ? b.join('\n\n') : ind, aligned: true };
}

// İkisini birlikte uygular.
export function completeTranslation(ind, tr) {
  const r = restoreArabic(ind, tr || '');
  const h = transferHeadings(r.text, tr || '');
  return { text: h.text, missingTags: r.missing, aligned: h.aligned };
}
