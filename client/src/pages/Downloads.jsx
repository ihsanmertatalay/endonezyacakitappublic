import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Download, Eye, FileText, HardDrive, Languages, LoaderCircle } from 'lucide-react';
import { api } from '../lib/api.js';
import { fileSize, viewUrl } from '../lib/pdf.js';
import { authorIn, descriptionIn, otherTitle, pdfLangLabel, readUrl, titleIn, useT } from '../lib/i18n.js';
import Cover from '../components/Cover.jsx';
import SiteHeader from '../components/SiteHeader.jsx';

const LANG_ORDER = ['ind', 'tr', 'iki'];

function DownloadCard({ d }) {
  const t = useT();
  const other = otherTitle(d, t.lang);
  const description = descriptionIn(d, t.lang);
  return (
    <article className="dl-card">
      <a className="dl-cover" href={viewUrl(d)} target="_blank" rel="noopener" tabIndex={-1} title={t('openInBrowser')}>
        <Cover book={d} lang={t.lang} sizes="116px" />
        <span className="dl-ribbon">PDF</span>
      </a>
      <div className="dl-body">
        <h2>{titleIn(d, t.lang)}</h2>
        {other && (
          <p className="dl-ind" lang={t.lang === 'ind' ? 'tr' : 'id'}>
            {other}
          </p>
        )}
        {d.author && <p className="dl-author">{authorIn(d, t.lang)}</p>}
        <ul className="dl-meta">
          <li className="is-lang">
            <Languages size={14} /> {pdfLangLabel(t.lang, d.lang)}
          </li>
          {d.pages > 0 && (
            <li>
              <FileText size={14} /> {t('nPages', { n: d.pages })}
            </li>
          )}
          <li>
            <HardDrive size={14} /> {fileSize(d.size, t.lang)}
          </li>
        </ul>
        {description && <p className="dl-desc">{description}</p>}
        <div className="dl-actions">
          <a className="btn btn-primary" href={d.url} download={d.name}>
            <Download size={17} /> {t('download')}
          </a>
          <a className="btn" href={viewUrl(d)} target="_blank" rel="noopener">
            <Eye size={17} /> {t('view')}
          </a>
          {d.book && (
            <Link className="btn btn-ghost" to={readUrl(d.book.code, t.lang)}>
              <BookOpen size={17} /> {t('readOnSite')}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

export default function Downloads() {
  const t = useT();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [lang, setLang] = useState('all');

  useEffect(() => {
    api.get('/api/downloads').then(setItems).catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    document.title = `${t('pdfTitle')} · ${t('brand')}`;
  }, [t]);

  // Dil süzgeci yalnızca birden çok dilde PDF varsa gösterilir.
  const langs = LANG_ORDER.filter((id) => items?.some((d) => d.lang === id));
  const shown = items?.filter((d) => lang === 'all' || d.lang === lang);

  return (
    <div className="site">
      <SiteHeader />
      <main className="wrap site-main">
        <header className="dl-hero">
          <span className="dl-hero-icon">
            <Download size={26} />
          </span>
          <div className="dl-hero-text">
            <h1>{t('pdfTitle')}</h1>
            <p>{t('pdfLead')}</p>
          </div>
        </header>

        <header className="dl-section-head">
          <h2 className="dl-section-title">{t('pdfBooks')}</h2>
          {langs.length > 1 && (
            <div className="seg" role="group" aria-label={t('readingLang')}>
              <button type="button" className={lang === 'all' ? 'is-on' : ''} onClick={() => setLang('all')}>
                {t('all')}
              </button>
              {langs.map((id) => (
                <button key={id} type="button" className={lang === id ? 'is-on' : ''} onClick={() => setLang(id)}>
                  {pdfLangLabel(t.lang, id)}
                </button>
              ))}
            </div>
          )}
        </header>

        {error && <p className="notice notice-error">{error}</p>}
        {!items && !error && (
          <div className="center-state">
            <LoaderCircle className="spin" size={28} />
          </div>
        )}
        {items && items.length === 0 && <p className="empty-note">{t('pdfEmpty')}</p>}
        {shown && shown.length > 0 && (
          <div className="dl-grid">
            {shown.map((d) => (
              <DownloadCard key={d.id} d={d} />
            ))}
          </div>
        )}
      </main>
      <footer className="site-footer wrap">
        <Link to="/">← {t('backToLibrary')}</Link>
        <Link to="/gizlilik">{t('privacy')}</Link>
      </footer>
    </div>
  );
}
