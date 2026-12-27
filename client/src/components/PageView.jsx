import { memo } from 'react';
import { Block, blockBase, parseBlocks } from '../lib/text.jsx';
import { placeSeg } from '../lib/notes.js';
import { translate } from '../lib/i18n.js';

// Sayfadaki işaretleri bloklara dağıtır: 'ind:3' -> [{ id, s, e, color, note, last }]
function byBlock(marks, lang, blocks) {
  const out = {};
  for (const m of marks || []) {
    if (m.lang !== lang) continue;
    m.segs.forEach((seg) => {
      // Önce kaydedildiği blokta, metin düzeltilip blok sırası değiştiyse sayfanın öteki bloklarında aranır.
      let b = seg.b;
      let at = blocks[b] && placeSeg(seg, blockBase(blocks[b]));
      for (let i = 0; !at && i < blocks.length; i++) {
        at = placeSeg(seg, blockBase(blocks[i]));
        b = i;
      }
      if (at) (out[b] ||= []).push({ id: m.id, s: at[0], e: at[1], color: m.color, note: !!m.note, last: seg.last });
    });
  }
  return out;
}

// Kitabın tek bir sayfası. Kipler: ind (çeviri), tr (asıl metin), dual (yan yana). ui: arayüz dili.
const PageView = memo(function PageView({ page, idx, mode, ui = 'ind', mealInline, showPageNo, q, marks, setRef }) {
  const t = (key, vars) => translate(ui, key, vars);
  const tr = parseBlocks(page.tr);
  const ind = parseBlocks(page.ind);
  const hTr = byBlock(marks, 'tr', tr);
  const hInd = byBlock(marks, 'ind', ind);
  let body;
  let note = '';

  if (mode === 'dual') {
    if (tr.length && tr.length === ind.length) {
      // Paragraf sayıları eşit: paragraflar karşılıklı hizalanır.
      body = (
        <div className="dual dual-rows">
          {tr.map((b, i) => (
            <div className="dual-row" key={i} data-pi={i}>
              <div className="col col-tr" lang="tr">
                <Block b={b} id={`tr:${i}`} hls={hTr[i]} mealInline={mealInline} q={q} />
              </div>
              <div className="col col-ind" lang="id">
                <Block b={ind[i]} id={`ind:${i}`} hls={hInd[i]} mealInline={mealInline} q={q} />
              </div>
            </div>
          ))}
        </div>
      );
    } else {
      body = (
        <div className="dual dual-cols">
          <div className="col col-tr" lang="tr">
            {tr.length ? (
              tr.map((b, i) => <Block key={i} b={b} pi={i} id={`tr:${i}`} hls={hTr[i]} mealInline={mealInline} q={q} />)
            ) : (
              <p className="missing">{t('noTrText')}</p>
            )}
          </div>
          <div className="col col-ind" lang="id">
            {ind.length ? (
              ind.map((b, i) => <Block key={i} b={b} pi={tr.length ? undefined : i} id={`ind:${i}`} hls={hInd[i]} mealInline={mealInline} q={q} />)
            ) : (
              <p className="missing">{t('noIndText')}</p>
            )}
          </div>
        </div>
      );
    }
  } else {
    let blocks = mode === 'ind' ? ind : tr;
    let lang = mode;
    if (!blocks.length) {
      // İstenen dilde metin yoksa diğer dil gösterilir ve sayfa başında belirtilir.
      blocks = mode === 'ind' ? tr : ind;
      lang = mode === 'ind' ? 'tr' : 'ind';
      if (blocks.length) note = mode === 'ind' ? t('fallbackTr') : t('fallbackInd');
    }
    body = (
      <div className={`single${note ? ' is-fallback' : ''}`} lang={lang === 'ind' ? 'id' : lang}>
        {blocks.map((b, i) => (
          <Block key={i} b={b} pi={i} id={`${lang}:${i}`} hls={(lang === 'ind' ? hInd : hTr)[i]} mealInline={mealInline} q={q} />
        ))}
      </div>
    );
  }

  return (
    <section className="page" data-page={page.no} ref={(el) => setRef(idx, el)}>
      {(showPageNo || note) && (
        <div className="page-mark" aria-label={t('pageN', { n: page.no })}>
          <span>
            {showPageNo && page.no}
            {showPageNo && note && ' · '}
            {note}
          </span>
        </div>
      )}
      {body}
    </section>
  );
});

export default PageView;
