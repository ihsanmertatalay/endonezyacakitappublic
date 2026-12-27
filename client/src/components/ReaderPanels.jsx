import { useEffect, useRef, useState } from 'react';
import {
  AlignJustify,
  AlignLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Minus,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { AR_FONTS, FONT_MAX, FONT_MIN, PAD_MAX, LATIN_FONTS, PALETTES, THEMES, readerVars } from '../lib/store.js';
import { loadAllFontCss, loadFontCss } from '../lib/fonts.js';
import { normQuery } from '../lib/text.jsx';
import { editionLabel, useT } from '../lib/i18n.js';
import { longEnough } from '../../../shared/normalize.js';

// Arapça çeken esre işareti (bkz. lib/text.jsx, showArabic)
const fixAr = (s) => (s || '').replace(/\u06EA/g, '\u0656');
export function Snippet({ r }) {
  return (
    <span className="snippet">
      {fixAr(r.before)}
      <mark>{fixAr(r.match)}</mark>
      {fixAr(r.after)}
    </span>
  );
}

// ---- Kitap içinde arama -----------------------------------------------------------
export function SearchPanel({ code, mode, edition = '', initial = '', onPick, onClose, onClear }) {
  const t = useT();
  const [q, setQ] = useState(initial);
  const [state, setState] = useState({ loading: false, data: null, error: '' });
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const nq = normQuery(q);
    if (!longEnough(nq)) {
      setState({ loading: false, data: null, error: '' });
      return undefined;
    }
    let dead = false;
    setState((s) => ({ ...s, loading: true, error: '' }));
    const lang = mode === 'dual' ? 'all' : mode;
    const t = setTimeout(() => {
      api
        .get(`/api/search?book=${encodeURIComponent(code)}&lang=${lang}&limit=100&q=${encodeURIComponent(q)}${edition}`)
        .then((data) => !dead && setState({ loading: false, data, error: '' }))
        .catch((e) => !dead && setState({ loading: false, data: null, error: e.message }));
    }, 280);
    return () => {
      dead = true;
      clearTimeout(t);
    };
  }, [q, code, mode, edition]);

  const { loading, data, error } = state;
  return (
    <aside className="panel panel-right" aria-label={t('searchInBookLabel')}>
      <div className="panel-head">
        <label className="panel-search">
          <Search size={18} />
          <input
            ref={inputRef}
            type="search"
            placeholder={t('searchInBook')}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              if (!e.target.value) onClear();
            }}
          />
        </label>
        <button type="button" className="icon-btn" onClick={onClose} aria-label={t('close')}>
          <X size={20} />
        </button>
      </div>
      <div className="panel-body">
        {loading && (
          <p className="empty-note">
            <LoaderCircle className="spin" size={18} /> {t('searching')}
          </p>
        )}
        {error && <p className="empty-note">{error}</p>}
        {!loading && !data && !error && <p className="empty-note">{t('searchPanelHint')}</p>}
        {!loading && data && (
          <>
            <p className="result-count">
              {data.total ? t('foundInPages', { n: data.total }) : t('noResults')}
              {data.total > data.results.length && t('firstNShown', { n: data.results.length })}
            </p>
            <ul className="result-list">
              {data.results.map((r, i) => (
                <li key={`${r.page}-${r.lang}-${i}`}>
                  <button type="button" onClick={() => onPick(r, data.q)}>
                    <span className="result-meta">
                      {t('pageN', { n: r.page })}
                      {mode === 'dual' && <em>{t(r.lang === 'ind' ? 'langInd' : 'langTr')}</em>}
                    </span>
                    <Snippet r={r} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </aside>
  );
}

// ---- Görünüm ayarları ------------------------------------------------------------
function Row({ label, children, className = '' }) {
  return (
    <div className={`set-row ${className}`}>
      <span className="set-label">{label}</span>
      <div className="set-control">{children}</div>
    </div>
  );
}

function Choice({ value, options, onChange }) {
  return (
    <div className="seg seg-fill">
      {options.map((o) => (
        <button key={o.id} type="button" className={value === o.id ? 'is-on' : ''} aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
          {o.icon}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

const THEME_KEYS = { light: 'themeNameLight', sepia: 'themeNameSepia', dark: 'themeNameDark', black: 'themeNameBlack' };

function ThemeRow({ value, onChange }) {
  const t = useT();
  return (
    <div className="theme-row">
      {THEMES.map((th) => (
        <button
          key={th.id}
          type="button"
          className={`theme-swatch${value === th.id ? ' is-on' : ''}`}
          style={{ background: th.bg, color: th.fg }}
          aria-pressed={value === th.id}
          onClick={() => onChange({ theme: th.id })}
        >
          <b>Aa</b>
          <span>{t(THEME_KEYS[th.id])}</span>
        </button>
      ))}
    </div>
  );
}

export function SettingsPanel(props) {
  const [view, setView] = useState('basic'); // basic | advanced
  return view === 'advanced' ? (
    <AdvancedSettings {...props} onBack={() => setView('basic')} />
  ) : (
    <BasicSettings {...props} onAdvanced={() => setView('advanced')} />
  );
}

function BasicSettings({ settings: s, onChange, onClose, editions, edition, onEdition, onAdvanced, widthKey = 'width' }) {
  const t = useT();
  const size = (d) => onChange({ fontSize: Math.min(FONT_MAX, Math.max(FONT_MIN, s.fontSize + d)) });
  return (
    <div className="popover" role="dialog" aria-label={t('viewSettings')}>
      <div className="panel-head">
        <h2>{t('appearance')}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label={t('close')}>
          <X size={20} />
        </button>
      </div>

      <ThemeRow value={s.theme} onChange={onChange} />

      {editions?.length > 1 && (
        <Row label={t('edition')} className="set-row-stack">
          <Choice value={edition} onChange={onEdition} options={editions.map((e) => ({ id: e.id, label: editionLabel(e, t.lang) }))} />
        </Row>
      )}
      <Row label={t('fontSize')}>
        <div className="stepper">
          <button type="button" onClick={() => size(-1)} aria-label={t('smaller')}>
            <Minus size={16} />
          </button>
          <output>{s.fontSize}</output>
          <button type="button" onClick={() => size(1)} aria-label={t('larger')}>
            <Plus size={16} />
          </button>
        </div>
      </Row>
      <Row label={t('lineHeight')}>
        <input
          type="range"
          min="1.3"
          max="2.3"
          step="0.05"
          value={s.lineHeight}
          onChange={(e) => onChange({ lineHeight: Number(e.target.value) })}
        />
      </Row>
      <Row label={t('font')}>
        <Choice
          value={s.font}
          onChange={(font) => onChange({ font })}
          options={[
            { id: 'serif', label: t('fontSerif') },
            { id: 'sans', label: t('fontSans') },
          ]}
        />
      </Row>
      <Row label={t('textWidth')} className="set-row-width">
        <Choice
          value={s[widthKey]}
          onChange={(w) => onChange({ [widthKey]: w })}
          options={[
            { id: 'edge', label: t('widthEdge') },
            { id: 'full', label: t('widthFull') },
            { id: 'wide', label: t('widthWide') },
            { id: 'medium', label: t('widthMedium') },
          ]}
        />
      </Row>
      <Row label={t('sidePad')} className="set-row-pad">
        <input
          type="range"
          min="0"
          max={PAD_MAX}
          step={PAD_MAX > 40 ? 5 : 1}
          value={s.pad}
          aria-valuetext={`${s.pad} px`}
          onChange={(e) => onChange({ pad: Number(e.target.value) })}
        />
        <output className="set-value">{s.pad} px</output>
      </Row>
      <Row label={t('align')}>
        <Choice
          value={s.align}
          onChange={(align) => onChange({ align })}
          options={[
            { id: 'justify', label: t('alignJustify'), icon: <AlignJustify size={15} /> },
            { id: 'left', label: t('alignLeft'), icon: <AlignLeft size={15} /> },
          ]}
        />
      </Row>
      <label className="set-check">
        <input type="checkbox" checked={!!s.mealInline} onChange={(e) => onChange({ mealInline: e.target.checked })} />
        {t('mealInline')}
      </label>
      <label className="set-check">
        <input type="checkbox" checked={s.showPageNo} onChange={(e) => onChange({ showPageNo: e.target.checked })} />
        {t('showPageNo')}
      </label>
      <label className="set-check">
        <input type="checkbox" checked={!!s.pageTurn} onChange={(e) => onChange({ pageTurn: e.target.checked })} />
        {t('pageTurn')}
      </label>
      <button type="button" className="set-more" onClick={onAdvanced}>
        <SlidersHorizontal size={17} />
        <span>{t('advanced')}</span>
        <ChevronRight size={18} />
      </button>
    </div>
  );
}

// ---- Gelişmiş görünüm ayarları ------------------------------------------------------
const PALETTE_KEYS = { neutral: 'paletteNeutral', warm: 'paletteWarm', green: 'paletteGreen', blue: 'paletteBlue' };
const AR_SAMPLE = 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيمِ';
const LATIN_SAMPLE = 'Aa Çç Ğğ Şş';

// Yazı tipini önce indirir, sonra uygular: metin bir kez yeniden dizilir, okunan yer kaymaz.
function whenLoaded(id, family, text) {
  const ready = loadFontCss(id).then(() => document.fonts?.load?.(`20px ${family}`, text));
  return Promise.race([ready, new Promise((r) => setTimeout(r, 4000))]).catch(() => {});
}

function ColorRow({ label, value, fallback, open, onToggle, onPick }) {
  const t = useT();
  const shown = value || fallback;
  return (
    <div className={`color-row${open ? ' is-open' : ''}`}>
      <button type="button" className="color-head" aria-expanded={open} onClick={onToggle}>
        <span className="color-label">{label}</span>
        <span className="color-now">
          <i style={{ background: shown }} />
          {value ? value.toUpperCase() : t('themeDefault')}
        </span>
        <ChevronDown size={16} className="color-chev" />
      </button>
      {open && (
        <div className="color-pick">
          {PALETTES.map((p) => (
            <div key={p.id} className="palette">
              <span className="palette-name">{t(PALETTE_KEYS[p.id])}</span>
              <div className="palette-swatches">
                {p.colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`swatch${value === c ? ' is-on' : ''}`}
                    style={{ background: c }}
                    title={c.toUpperCase()}
                    aria-label={c.toUpperCase()}
                    aria-pressed={value === c}
                    onClick={() => onPick(c)}
                  />
                ))}
              </div>
            </div>
          ))}
          <div className="color-extra">
            <label className="color-custom">
              <input type="color" value={shown} onChange={(e) => onPick(e.target.value)} />
              {t('customColor')}
            </label>
            <button type="button" className="color-reset" disabled={!value} onClick={() => onPick('')}>
              <RotateCcw size={14} /> {t('themeDefault')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdvancedSettings({ settings: s, onChange, onClose, onBack }) {
  const t = useT();
  const [open, setOpen] = useState(null); // açık renk seçici: bg | text | head | ar
  const [pending, setPending] = useState({}); // indirilmekte olan yazı tipi: { font, arFont }
  const theme = THEMES.find((x) => x.id === s.theme) || THEMES[0];
  const colors = (s.colors && s.colors[theme.id]) || {};
  const scale = Math.min(1.6, Math.max(0.8, Number(s.arScale) || 1));

  // Yazı tipi kartlarındaki örnekler kendi yazı tipleriyle görünsün.
  useEffect(() => {
    loadAllFontCss();
  }, []);

  const setColor = (key, c) =>
    onChange({ colors: { ...s.colors, [theme.id]: { ...colors, [key]: c || undefined } } });
  const pickFont = (key, f, sample) => {
    setPending((p) => ({ ...p, [key]: f.id }));
    whenLoaded(f.id, f.family, sample).then(() => {
      setPending((p) => (p[key] === f.id ? { ...p, [key]: null } : p));
      onChange({ [key]: f.id });
    });
  };
  const reset = () => {
    setOpen(null);
    onChange({ font: 'serif', arFont: 'scheherazade', arScale: 1, colors: { ...s.colors, [theme.id]: {} } });
  };
  const color = (key, label) => (
    <ColorRow
      label={label}
      value={colors[key]}
      fallback={theme[key]}
      open={open === key}
      onToggle={() => setOpen(open === key ? null : key)}
      onPick={(c) => setColor(key, c)}
    />
  );
  const latinOn = pending.font || s.font;
  const arOn = pending.arFont || s.arFont;

  return (
    <div className="popover popover-adv" role="dialog" aria-label={t('advanced')}>
      <div className="panel-head panel-head-back">
        <button type="button" className="icon-btn" onClick={onBack} aria-label={t('back')}>
          <ChevronLeft size={20} />
        </button>
        <h2>{t('advanced')}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label={t('close')}>
          <X size={20} />
        </button>
      </div>

      <div className="adv-preview" style={readerVars(s)}>
        <b className="bk-h">{t('previewHead')}</b>
        <p>{t('previewText')}</p>
        <p className="adv-preview-ar">
          <span className="ar" lang="ar" dir="rtl">
            {AR_SAMPLE}
          </span>
        </p>
      </div>

      <ThemeRow value={s.theme} onChange={onChange} />
      <p className="adv-note">{t('colorsForTheme', { theme: t(THEME_KEYS[theme.id]) })}</p>

      <h3 className="adv-sec">{t('secPage')}</h3>
      {color('bg', t('colorBg'))}

      <h3 className="adv-sec">{t('secLatin')}</h3>
      <div className="font-grid">
        {LATIN_FONTS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={`font-card${latinOn === f.id ? ' is-on' : ''}`}
            aria-pressed={latinOn === f.id}
            onClick={() => pickFont('font', f, LATIN_SAMPLE)}
          >
            <span className="font-sample" style={{ fontFamily: f.family }}>
              {LATIN_SAMPLE}
            </span>
            <small>
              {f.id === 'sans' ? t('fontSystem') : f.name}
              {pending.font === f.id && <LoaderCircle className="spin" size={12} />}
            </small>
          </button>
        ))}
      </div>

      <h3 className="adv-sec">{t('secText')}</h3>
      {color('text', t('colorText'))}
      {color('head', t('colorHead'))}

      <h3 className="adv-sec">{t('secArabic')}</h3>
      <div className="font-grid">
        {AR_FONTS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={`font-card${arOn === f.id ? ' is-on' : ''}`}
            aria-pressed={arOn === f.id}
            onClick={() => pickFont('arFont', f, AR_SAMPLE)}
          >
            <span className="font-sample font-sample-ar" lang="ar" dir="rtl" style={{ fontFamily: f.family }}>
              بِسْمِ اللّٰهِ
            </span>
            <small>
              {f.name}
              {pending.arFont === f.id && <LoaderCircle className="spin" size={12} />}
            </small>
          </button>
        ))}
      </div>
      {color('ar', t('colorAr'))}
      <Row label={t('arSize')} className="set-row-range">
        <input
          type="range"
          min="0.8"
          max="1.6"
          step="0.05"
          value={scale}
          aria-valuetext={`${Math.round(scale * 100)}%`}
          onChange={(e) => onChange({ arScale: Number(e.target.value) })}
        />
        <output className="set-value">{Math.round(scale * 100)}%</output>
      </Row>

      <button type="button" className="adv-reset" onClick={reset}>
        <RotateCcw size={15} /> {t('resetAdvanced')}
      </button>
    </div>
  );
}
