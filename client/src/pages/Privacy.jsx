// Gizlilik politikası (/gizlilik). Metin shared/gizlilik.js'te.
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useT } from '../lib/i18n.js';
import { PRIVACY } from '../../../shared/gizlilik.js';
import SiteHeader from '../components/SiteHeader.jsx';

export default function Privacy() {
  const t = useT();
  const p = PRIVACY[t.lang] || PRIVACY.ind;
  useEffect(() => {
    document.title = `${p.title} · ${t('brand')}`;
  }, [p, t]);

  return (
    <div className="site">
      <SiteHeader />
      <main className="wrap site-main">
        <article className="privacy">
          <header className="dl-hero">
            <span className="dl-hero-icon">
              <ShieldCheck size={26} />
            </span>
            <div className="dl-hero-text">
              <h1>{p.title}</h1>
              <p>{p.updated}</p>
            </div>
          </header>
          <p className="privacy-intro">{p.intro}</p>
          {p.sections.map((s) => (
            <section key={s.h}>
              <h2>{s.h}</h2>
              <p>{s.p}</p>
            </section>
          ))}
        </article>
      </main>
      <footer className="site-footer wrap">
        <Link to="/">← {t('backToLibrary')}</Link>
      </footer>
    </div>
  );
}
