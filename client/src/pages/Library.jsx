import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, LoaderCircle, NotebookPen } from 'lucide-react';
import { api } from '../lib/api.js';
import { allProgress } from '../lib/store.js';
import { readUrl, titleIn, useT } from '../lib/i18n.js';
import Cover from '../components/Cover.jsx';
import { useNotes } from '../lib/notes.js';
import SiteHeader from '../components/SiteHeader.jsx';

const GROUPS = [
  { id: 'buyuk', key: 'groupBig' },
  { id: 'kucuk', key: 'groupSmall' },
];

export default function Library() {
  const t = useT();
  const [books, setBooks] = useState(null);
  const [error, setError] = useState('');
  const [pdfCount, setPdfCount] = useState(0);
  const progress = useMemo(() => allProgress(), []);

  useEffect(() => {
    api.get('/api/books').then(setBooks).catch((e) => setError(e.message));
    // İndirilebilir PDF varsa kitaplığın altında bir bağlantı gösterilir.
    api.get('/api/downloads').then((list) => setPdfCount(list.length)).catch(() => {});
  }, []);
  useEffect(() => {
    document.title = t('homeTitle');
  }, [t]);

  // Endonezyaca seçiliyken yalnızca çevirisi tamamlanmış (bütün sayfaları çevrili) kitaplar gösterilir.
  const shown = useMemo(
    () => (books && t.lang === 'ind' ? books.filter((b) => b.pageCount > 0 && b.indCount >= b.pageCount) : books),
    [books, t.lang],
  );

  const notes = useNotes();

  const recent = useMemo(() => {
    if (!shown) return [];
    return shown
      .filter((b) => progress[b.code])
      .sort((a, b) => progress[b.code].ts - progress[a.code].ts)
      .slice(0, 4);
  }, [shown, progress]);

  return (
    <div className="site">
      <SiteHeader />
      <main className="wrap site-main">
        {error && <p className="notice notice-error">{error}</p>}
        {!books && !error && (
          <div className="center-state">
            <LoaderCircle className="spin" size={28} />
          </div>
        )}

        {recent.length > 0 && (
          <section className="shelf">
            <h2 className="shelf-title">{t('continueReading')}</h2>
            <div className="continue-grid">
              {recent.map((b) => {
                const p = progress[b.code];
                return (
                  <Link key={b.code} className="continue-card" to={`/oku/${b.code}`}>
                    <Cover book={b} size="sm" lang={t.lang} />
                    <div className="continue-info">
                      <strong>{titleIn(b, t.lang)}</strong>
                      <span>{t('pageAndPct', { page: p.page, pct: p.pct ?? 0 })}</span>
                      <div className="bar">
                        <i style={{ width: `${p.pct ?? 0}%` }} />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {shown && shown.length === 0 && <p className="empty-note">{t('noBooks')}</p>}
        {shown &&
          GROUPS.map((g) => ({ ...g, list: shown.filter((b) => b.group === g.id) }))
            .filter((g) => g.list.length)
            .map((g) => (
              <section className="shelf" key={g.id}>
                <h2 className="shelf-title">
                  {t(g.key)} <small>{g.list.length}</small>
                </h2>
                <div className="book-grid">
                  {g.list.map((b) => (
                    <Link key={b.code} className="book-card" to={readUrl(b.code, t.lang, b.indCount > 0)}>
                      <Cover book={b} lang={t.lang} />
                      <div className="book-card-info">
                        <strong>{titleIn(b, t.lang)}</strong>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            ))}

        {books && pdfCount > 0 && (
          <Link className="pdf-banner" to="/indir">
            <span className="dl-hero-icon">
              <Download size={24} />
            </span>
            <span className="pdf-banner-text">
              <strong>{t('pdfTitle')}</strong>
              <span>{t('pdfBannerText', { n: pdfCount })}</span>
            </span>
            <ArrowRight size={20} />
          </Link>
        )}
        {books && (
          <Link className="pdf-banner" to="/bellikler">
            <span className="dl-hero-icon">
              <NotebookPen size={24} />
            </span>
            <span className="pdf-banner-text">
              <strong>{t('tabNotes')}</strong>
              <span>{notes.length ? t('notesCount', { n: notes.length }) : t('notesHint')}</span>
            </span>
            <ArrowRight size={20} />
          </Link>
        )}
      </main>
      <footer className="site-footer wrap">
        <span>{t('siteDesc')}</span>
        <span className="footer-links">
          <Link to="/indir">{t('pdfTitle')}</Link>
          <Link to="/gizlilik">{t('privacy')}</Link>
        </span>
      </footer>
    </div>
  );
}
