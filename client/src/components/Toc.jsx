import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { norm } from '../../../shared/normalize.js';
import { useT } from '../lib/i18n.js';

// İçindekiler listesi. currentPage verilirse o sayfadaki (ya da hemen önceki) başlık vurgulanır.
export default function Toc({ toc, currentPage, lang = 'tr', onSelect, autoFocus = false, scrollToActive = false }) {
  const t = useT();
  const [filter, setFilter] = useState('');
  const activeRef = useRef(null);

  const active = useMemo(() => {
    if (currentPage == null) return -1;
    let a = -1;
    for (let i = 0; i < toc.length; i++) {
      if (toc[i].page <= currentPage) a = i;
      else break;
    }
    return a;
  }, [toc, currentPage]);

  const items = useMemo(() => {
    const q = norm(filter.trim());
    const list = toc.map((h, i) => ({ ...h, i, label: lang === 'ind' && h.titleInd ? h.titleInd : h.title }));
    if (!q) return list;
    return list.filter((h) => norm(h.title).includes(q) || norm(h.titleInd || '').includes(q));
  }, [toc, filter, lang]);

  // Yalnızca okuyucunun içindekiler panelinde: okunan bölüm listede görünür olsun.
  // (Kitap sayfasında bunu yapmak bütün sayfayı aşağı kaydırıyordu.)
  useEffect(() => {
    if (scrollToActive) activeRef.current?.scrollIntoView({ block: 'center' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!toc.length) return <p className="empty-note">{t('tocEmpty')}</p>;

  return (
    <div className="toc">
      {toc.length > 12 && (
        <label className="toc-filter">
          <Search size={16} />
          <input
            type="search"
            placeholder={t('tocFilter')}
            value={filter}
            autoFocus={autoFocus}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
      )}
      <ul className="toc-list">
        {items.map((h) => (
          <li key={h.i}>
            <button
              type="button"
              ref={h.i === active ? activeRef : null}
              className={`toc-item lvl-${Math.min(h.level, 4)}${h.i === active ? ' is-active' : ''}`}
              onClick={() => onSelect(toc[h.i], h.i)}
            >
              <span className="toc-title">{h.label}</span>
              <span className="toc-page">{h.page}</span>
            </button>
          </li>
        ))}
        {!items.length && <li className="empty-note">{t('tocNoMatch')}</li>}
      </ul>
    </div>
  );
}
