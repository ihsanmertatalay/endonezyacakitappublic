import { useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Moon, Search, Sun } from 'lucide-react';
import { useSettings } from '../lib/store.js';
import { UI_LANGS, useT } from '../lib/i18n.js';
import { longEnough } from '../../../shared/normalize.js';
import Logo from './Logo.jsx';

// Arama kutusunun yazısı: kutuya sığan en uzun metin (telefonda kısası, geniş ekranda uzunu).
function useFittingPlaceholder(ref, texts) {
  const [shown, setShown] = useState('');
  const key = texts.join('|');
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ctx = document.createElement('canvas').getContext('2d');
    const fit = () => {
      const cs = getComputedStyle(el);
      const room = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 4;
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      setShown(texts.find((s) => ctx.measureText(s).width <= room) || '');
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return shown;
}

export default function SiteHeader({ query = '', autoFocus = false }) {
  const [q, setQ] = useState(query);
  const [settings, setSettings] = useSettings();
  const navigate = useNavigate();
  const t = useT();
  const dark = settings.theme === 'dark' || settings.theme === 'black';
  const inputRef = useRef(null);
  const placeholder = useFittingPlaceholder(inputRef, [t('searchAll'), t('searchBooks'), t('searchShort')]);

  // Site dili değişince okuma dili de ona uyar (yan yana okuyan öyle kalır).
  const setLang = (ui) => setSettings({ ui, mode: settings.mode === 'dual' ? 'dual' : ui });

  return (
    <header className="site-header">
      <div className="wrap site-header-in">
        <Link className="brand" to="/">
          <Logo height={44} />
          {t('brand')}
        </Link>
        <form
          className="site-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (longEnough(q)) navigate(`/ara?q=${encodeURIComponent(q.trim())}`);
          }}
        >
          <Search size={18} />
          <input
            type="search"
            ref={inputRef}
            autoFocus={autoFocus}
            placeholder={placeholder}
            aria-label={t('searchAll')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </form>
        <div className="seg lang-seg" role="group" aria-label={t('uiLang')}>
          {UI_LANGS.map((l) => (
            <button
              key={l.id}
              type="button"
              lang={l.id === 'ind' ? 'id' : l.id}
              className={t.lang === l.id ? 'is-on' : ''}
              aria-pressed={t.lang === l.id}
              title={l.label}
              onClick={() => setLang(l.id)}
            >
              <span className="seg-long">{l.label}</span>
              <span className="seg-short">{l.short}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          className="icon-btn"
          title={dark ? t('themeLight') : t('themeDark')}
          aria-label={dark ? t('themeLight') : t('themeDark')}
          onClick={() => setSettings({ theme: dark ? 'light' : 'dark' })}
        >
          {dark ? <Sun size={20} /> : <Moon size={20} />}
        </button>
      </div>
    </header>
  );
}
