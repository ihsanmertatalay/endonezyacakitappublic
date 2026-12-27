import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';
import { api } from '../lib/api.js';
import SiteHeader from '../components/SiteHeader.jsx';
import { Snippet } from '../components/ReaderPanels.jsx';
import { readUrl, titleIn, useT } from '../lib/i18n.js';
import { longEnough } from '../../../shared/normalize.js';

const LANGS = [
  { id: 'all', key: 'all' },
  { id: 'ind', key: 'langInd' },
  { id: 'tr', key: 'langTr' },
];

export default function SearchPage() {
  const t = useT();
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || '';
  const lang = sp.get('dil') || 'all';
  const [state, setState] = useState({ loading: false, data: null, error: '' });

  useEffect(() => {
    if (!longEnough(q)) {
      setState({ loading: false, data: null, error: '' });
      return undefined;
    }
    let dead = false;
    setState({ loading: true, data: null, error: '' });
    api
      .get(`/api/search?limit=200&lang=${lang}&q=${encodeURIComponent(q)}`)
      .then((data) => !dead && setState({ loading: false, data, error: '' }))
      .catch((e) => !dead && setState({ loading: false, data: null, error: e.message }));
    return () => {
      dead = true;
    };
  }, [q, lang]);

  useEffect(() => {
    document.title = `${q ? `“${q}”` : t('searchTitle')} · ${t('brand')}`;
  }, [q, t]);

  const groups = useMemo(() => {
    const map = new Map();
    for (const r of state.data?.results || []) {
      if (!map.has(r.code)) map.set(r.code, { code: r.code, title: r.title, titleInd: r.titleInd, color: r.color, items: [] });
      map.get(r.code).items.push(r);
    }
    return [...map.values()];
  }, [state.data]);

  const { loading, data, error } = state;
  return (
    <div className="site">
      <SiteHeader key={q} query={q} autoFocus={!q} />
      <main className="wrap site-main search-page">
        <div className="search-head">
          <h1>{q ? t('resultsFor', { q }) : t('search')}</h1>
          <div className="seg">
            {LANGS.map((l) => (
              <button
                key={l.id}
                type="button"
                className={lang === l.id ? 'is-on' : ''}
                onClick={() => setSp({ q, ...(l.id !== 'all' ? { dil: l.id } : {}) }, { replace: true })}
              >
                {t(l.key)}
              </button>
            ))}
          </div>
        </div>
        {loading && (
          <div className="center-state">
            <LoaderCircle className="spin" size={28} />
          </div>
        )}
        {error && <p className="notice notice-error">{error}</p>}
        {!loading && !data && !error && <p className="empty-note">{t('searchHint')}</p>}
        {data && (
          <p className="result-count">
            {data.total ? t('foundInPages', { n: data.total }) : t('noResults')}
            {data.total > data.results.length && t('firstNShown', { n: data.results.length })}
          </p>
        )}
        {groups.map((g) => (
          <section key={g.code} className="result-group">
            <h2 style={{ '--c': g.color }}>
              <Link to={readUrl(g.code, t.lang)}>{titleIn(g, t.lang)}</Link> <small>{g.items.length}</small>
            </h2>
            <ul className="result-list">
              {g.items.map((r, i) => (
                <li key={i}>
                  <Link to={`/oku/${r.code}/${r.page}?vurgu=${encodeURIComponent(data.q)}&dil=${r.lang}`}>
                    <span className="result-meta">
                      {t('pageN', { n: r.page })}
                      {r.lang !== t.lang && <em>{t(r.lang === 'ind' ? 'langInd' : 'langTr')}</em>}
                      {r.section && <i>{t.lang === 'ind' ? r.sectionInd || r.section : r.section}</i>}
                    </span>
                    <Snippet r={r} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  );
}
