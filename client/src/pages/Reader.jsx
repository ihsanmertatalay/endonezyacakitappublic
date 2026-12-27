import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, Bookmark, Columns2, List, LoaderCircle, Maximize, Minimize, Search, ALargeSmall, X,
} from 'lucide-react';
import { api } from '../lib/api.js';
import {
  FONT_MAX,
  FONT_MIN,
  PAD_MAX,
  chosenEdition,
  editionParam,
  getProgress,
  getSettings,
  readerVars,
  saveEdition,
  saveProgress,
  usePhoneLandscape,
  useSettings,
} from '../lib/store.js';
import { blockBase, closedMealBox, normQuery, parseBlocks } from '../lib/text.jsx';
import { addNote, coveredBy, removeNotes, useNotes } from '../lib/notes.js';
import { readSelection } from '../lib/selection.js';
import { copyText } from '../lib/share.js';
import { NoteList, NoteSheet, SelectionBar, ShareSheet } from '../components/NoteSheets.jsx';
import { lineBoxes, runTurn, snapshot } from '../lib/pageturn.js';
import { authorIn, titleIn, useT } from '../lib/i18n.js';
import PageView from '../components/PageView.jsx';
import Toc from '../components/Toc.jsx';
import { SearchPanel, SettingsPanel } from '../components/ReaderPanels.jsx';

const CHUNK = 8; // tek istekte yüklenen sayfa sayısı
const TURN_HINT_KEY = 'kitaplik:ipucu:cevir'; // sayfa çevirme ipucu gösterildi mi
// Masaüstünde metnin iki yanında bırakılan boşluk (ekran genişliğine oranla).
// Telefonda yan boşluk hiç bırakılmaz; bkz. reader.css içindeki dar ekran kuralı.
const SIDES = {
  edge: 'clamp(18px, 4vw, 64px)', // kenardan kenara
  full: '15vw', // varsayılan
  wide: '22vw',
  medium: '29vw',
};
// Okuma dilleri (klavye: 1, 2, 3). Sitenin aslı Endonezyaca olduğu için ilk sırada o gelir.
const MODES = [
  { id: 'ind', key: 'langInd', short: 'ID' },
  { id: 'tr', key: 'langTr', short: 'TR' },
  { id: 'dual', key: 'modeDual', short: null },
];

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const bare = (s) => s.trim().replace(/[\s:.]+$/u, '').toLocaleLowerCase('tr');

// Sayfa numarasına karşılık gelen sırayı bulur (yoksa sonraki en yakın sayfa).
function indexOfPage(pages, no) {
  let lo = 0;
  let hi = pages.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (pages[mid] < no) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export default function Reader() {
  const { code } = useParams();
  return <ReaderView key={code} code={code} />;
}

function ModeSwitch({ mode, onChange, className = '' }) {
  const t = useT();
  return (
    <div className={`seg ${className}`} role="group" aria-label={t('readingLang')}>
      {MODES.map((m, i) => (
        <button
          key={m.id}
          type="button"
          className={mode === m.id ? 'is-on' : ''}
          aria-pressed={mode === m.id}
          title={m.id === 'dual' ? t('modeDualTitle') : `${t(m.key)} (${i + 1})`}
          onClick={() => onChange(m.id)}
        >
          {m.id === 'dual' && <Columns2 size={16} />}
          <span className="seg-long">{t(m.key)}</span>
          {m.short && <span className="seg-short">{m.short}</span>}
        </button>
      ))}
    </div>
  );
}

function ReaderView({ code }) {
  const params = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [settings, setSettings] = useSettings();
  const phoneLand = usePhoneLandscape();
  const t = useT();

  const [book, setBook] = useState(null);
  const [error, setError] = useState('');
  const [range, setRangeState] = useState(null); // ekrana basılan sayfa aralığı {s, e} (sıra numarası)
  const [cur, setCur] = useState(0); // o an okunan sayfanın sırası
  const [chrome, setChrome] = useState(true); // üst/alt çubuklar görünür mü
  const [panel, setPanel] = useState(null); // 'toc' | 'search' | 'settings'
  const [hl, setHl] = useState(() => normQuery(searchParams.get('vurgu')));
  const [drag, setDrag] = useState(null);
  const [toast, setToast] = useState('');
  const [isFull, setIsFull] = useState(false);
  const [pinchSize, setPinchSize] = useState(null); // iki parmakla boyut ayarlanırken gösterilen değer
  const [sel, setSel] = useState(null); // seçili metin (lib/selection.js)
  const [noteOpen, setNoteOpen] = useState(null); // açık not penceresi { id, focus }
  const [quote, setQuote] = useState(null); // paylaşılacak alıntı
  const [listTab, setListTab] = useState('toc'); // sol panel: toc | bm | hl
  const [edition, setEditionState] = useState(null); // okunan çeviri nüshası (kitabın birden çok nüshası varsa)

  const bookRef = useRef(null);
  const editionRef = useRef(null);
  const rangeRef = useRef(null);
  const rangeGen = useRef(0);
  const jumpSeq = useRef(0);
  const cache = useRef(new Map()); // sıra -> sayfa
  const chunks = useRef(new Map()); // parça no -> istek
  const busy = useRef({ up: false, down: false });
  const scRef = useRef(null);
  const contentRef = useRef(null);
  const pageEls = useRef(new Map());
  const raf = useRef(0);
  const lastY = useRef(0);
  const acc = useRef(0);
  const ignoreUntil = useRef(0);
  const saveTimer = useRef(0);
  const lastAnchor = useRef(null);
  const touched = useRef(false);
  const toastTimer = useRef(0);
  const panelRef = useRef(null);
  panelRef.current = panel;
  const rootRef = useRef(null);
  const topRef = useRef(null);
  const bottomRef = useRef(null);
  const turnLayer = useRef(null); // sayfa çevirme animasyonunun katmanı
  const turning = useRef(null); // süren çevirme animasyonu
  const turnFn = useRef(null);
  const maskEls = useRef([null, null]); // çevrilen ekranın üst / alt kenarını örten şeritler
  const maskNow = useRef([0, 0]);
  const selRef = useRef(null);
  selRef.current = sel;
  const marksCache = useRef(new Map());

  const mode = settings.mode;
  const n = book ? book.pages.length : 0;

  const setRange = (r) => {
    rangeRef.current = r;
    setRangeState(r);
  };
  const setRef = useCallback((idx, el) => {
    if (el) pageEls.current.set(idx, el);
    else pageEls.current.delete(idx);
  }, []);
  const programmatic = () => {
    ignoreUntil.current = performance.now() + 250;
  };
  // Sayfa çevrilince ekranın üstünde (çentik / saat satırı) ve altında yarım kalan satırlar kâğıt
  // rengi şeritle örtülür; metin elle kaydırılınca şeritler kalkar.
  const setMask = (top, bottom) => {
    if (maskNow.current[0] === top && maskNow.current[1] === bottom) return;
    maskNow.current = [top, bottom];
    maskEls.current.forEach((el, i) => {
      if (el) el.style.height = `${maskNow.current[i]}px`;
    });
  };

  // ---- Veri -------------------------------------------------------------------
  const loadChunk = useCallback(
    (k) => {
      let p = chunks.current.get(k);
      if (!p) {
        p = api
          .get(`/api/books/${code}/pages?offset=${k * CHUNK}&limit=${CHUNK}${editionParam(bookRef.current, editionRef.current)}`)
          // Yanıt gelene kadar nüsha değiştiyse eski nüshanın sayfaları atılır.
          .then((d) => chunks.current.get(k) === p && d.pages.forEach((pg, i) => cache.current.set(d.offset + i, pg)))
          .catch((e) => {
            if (chunks.current.get(k) === p) chunks.current.delete(k);
            throw e;
          });
        chunks.current.set(k, p);
      }
      return p;
    },
    [code],
  );

  // ---- Konum ölçme / yerleştirme -------------------------------------------------
  // Ekran koordinatı y'yi içeren (basılmış) sayfanın sırası.
  const pageAt = (y) => {
    const r = rangeRef.current;
    let lo = r.s;
    let hi = r.e;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      const el = pageEls.current.get(mid);
      if (el && el.getBoundingClientRect().top <= y) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };

  // Ekranın en üstündeki paragrafı "çapa" olarak kaydeder.
  const getAnchor = () => {
    const sc = scRef.current;
    if (!sc || !rangeRef.current) return null;
    const top = sc.getBoundingClientRect().top;
    const idx = pageAt(top + 1);
    const el = pageEls.current.get(idx);
    if (!el) return null;
    const items = el.querySelectorAll('[data-pi]');
    for (let i = 0; i < items.length; i++) {
      const rc = items[i].getBoundingClientRect();
      if (rc.bottom > top + 1) {
        return { idx, pi: i, pc: items.length, off: rc.height ? clamp((top - rc.top) / rc.height, 0, 1) : 0 };
      }
    }
    return { idx, pi: Math.max(0, items.length - 1), pc: Math.max(1, items.length), off: 1 };
  };

  // Verilen sayfayı (ve varsa çapa/başlık/vurgu konumunu) ekranın üstüne getirir.
  const placeAt = (idx, { anchor, heading, mark, note } = {}) => {
    const sc = scRef.current;
    const el = pageEls.current.get(idx);
    if (!sc || !el) return;
    turning.current?.finish();
    setMask(0, 0);
    const scTop = sc.getBoundingClientRect().top;
    const yOf = (node) => node.getBoundingClientRect().top - scTop + sc.scrollTop;
    // Üst çubuk (çentikli telefonda çentik payıyla daha yüksek) sayfanın ilk satırını örtmesin.
    const head = (topRef.current?.offsetHeight || 56) + 8;
    // Kitabın ilk sayfasına gidiliyorsa kitap başlığı da görünsün.
    let y = idx === 0 && !anchor && !heading && !mark && !note ? 0 : yOf(el) - head;

    const noteEl = note && el.querySelector(`[data-hl="${note}"]`);
    if (noteEl) {
      // Sayfanın başındaki işarette önceki sayfaya taşma: sayaç o sayfayı gösterirdi
      y = Math.max(y, yOf(noteEl) - sc.clientHeight * 0.25);
    } else if (anchor) {
      const items = el.querySelectorAll('[data-pi]');
      if (items.length) {
        const i =
          anchor.pc === items.length
            ? anchor.pi
            : Math.round((anchor.pi / Math.max(1, anchor.pc)) * items.length);
        const it = items[clamp(i, 0, items.length - 1)];
        y = yOf(it) + (anchor.off || 0) * it.offsetHeight;
      }
    } else if (mark && el.querySelector('mark')) {
      y = yOf(el.querySelector('mark')) - sc.clientHeight * 0.3;
    } else if (heading) {
      const heads = [...el.querySelectorAll('[data-h]')];
      // Sayfadaki başlık okunan dile göre Türkçe ya da Endonezyaca olabilir.
      const wants = [heading.title, heading.titleInd].filter(Boolean).map(bare);
      let target = heads.find((h) => wants.includes(bare(h.textContent)));
      if (!target) {
        const pageNo = bookRef.current.pages[idx];
        const sameArr = bookRef.current.toc.filter((t) => t.page === pageNo);
        const k = sameArr.findIndex((t) => t.title === heading.title);
        if (k >= 0 && heads.length === sameArr.length) target = heads[k];
      }
      if (target) y = yOf(target) - head - 20;
    }
    programmatic();
    sc.scrollTop = Math.max(0, Math.round(y));
    lastY.current = sc.scrollTop;
  };

  // ---- Aralığı büyütme (sonsuz kaydırma) -------------------------------------------
  const extend = async (dir) => {
    const gen = rangeGen.current;
    const total = bookRef.current.pages.length;
    busy.current[dir] = true;
    let ok = false;
    try {
      const r0 = rangeRef.current;
      const k = dir === 'down' ? Math.floor((r0.e + 1) / CHUNK) : Math.floor((r0.s - 1) / CHUNK);
      await loadChunk(k);
      if (gen !== rangeGen.current) return;
      const r = rangeRef.current;
      if (dir === 'down') {
        setRange({ s: r.s, e: Math.min(k * CHUNK + CHUNK - 1, total - 1) });
      } else {
        // Üste sayfa eklenince görünen metin yerinden oynamasın.
        const sc = scRef.current;
        const first = pageEls.current.get(r.s);
        const before = first.getBoundingClientRect().top;
        flushSync(() => setRange({ s: k * CHUNK, e: r.e }));
        const delta = first.getBoundingClientRect().top - before;
        if (delta) {
          programmatic();
          sc.scrollTop += delta;
          lastY.current = sc.scrollTop;
        }
      }
      ok = true;
    } catch {
      /* ağ hatası: sonraki kaydırmada yeniden denenir */
    } finally {
      busy.current[dir] = false;
    }
    if (ok && gen === rangeGen.current) requestAnimationFrame(checkEdges);
  };

  const checkEdges = () => {
    const sc = scRef.current;
    const r = rangeRef.current;
    if (!sc || !r || !bookRef.current) return;
    const vh = sc.clientHeight;
    const total = bookRef.current.pages.length;
    if (r.e < total - 1 && !busy.current.down && sc.scrollHeight - sc.scrollTop - vh < vh * 3) extend('down');
    if (r.s > 0 && !busy.current.up && sc.scrollTop < vh * 2) extend('up');
  };

  // ---- İlerlemeyi kaydetme -----------------------------------------------------------
  const persist = (withUrl = true) => {
    const b = bookRef.current;
    const a = getAnchor();
    if (!b || !a) return;
    lastAnchor.current = a;
    const pageNo = b.pages[a.idx];
    saveProgress(code, {
      page: pageNo,
      pi: a.pi,
      pc: a.pc,
      off: Math.round(a.off * 1000) / 1000,
      pct: Math.round(((a.idx + 1) / b.pages.length) * 100),
    });
    if (withUrl) {
      const url = `/oku/${code}/${pageNo}`;
      if (window.location.pathname + window.location.search !== url) {
        window.history.replaceState(window.history.state, '', url);
      }
      document.title = pageTitle(b, pageNo);
    }
  };
  const schedulePersist = () => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(persist, 300);
  };

  // ---- Sayfaya gitme ----------------------------------------------------------------
  const jumpTo = async (idx, opts = {}) => {
    const b = bookRef.current;
    if (!b || !b.pages.length) return;
    idx = clamp(idx, 0, b.pages.length - 1);
    const seq = ++jumpSeq.current;
    const k = Math.floor(idx / CHUNK);
    try {
      await loadChunk(k);
    } catch (e) {
      if (!rangeRef.current) setError(e.message);
      else showToast(e.message);
      return;
    }
    if (seq !== jumpSeq.current) return;
    const r = rangeRef.current;
    flushSync(() => {
      if (opts.hl !== undefined) setHl(opts.hl);
      if (!r || idx < r.s || idx > r.e) {
        rangeGen.current++;
        busy.current = { up: false, down: false };
        setRange({ s: k * CHUNK, e: Math.min(k * CHUNK + CHUNK - 1, b.pages.length - 1) });
      }
      setCur(idx);
    });
    placeAt(idx, opts);
    requestAnimationFrame(() => {
      checkEdges();
      schedulePersist();
    });
  };

  // Görünümü değiştiren işlemlerde (dil, yazı boyutu…) okunan yer korunur.
  const keepPlace = (fn) => {
    const a = getAnchor();
    flushSync(fn);
    if (a) {
      placeAt(a.idx, { anchor: a });
      lastAnchor.current = a;
    }
  };

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3200);
  };

  const changeMode = (m) => {
    if (m === mode) return;
    keepPlace(() => setSettings({ mode: m }));
    if (m !== 'tr' && bookRef.current && !bookRef.current.indCount) {
      showToast(t('noIndYet'));
    }
  };
  const changeSettings = (patch) => keepPlace(() => setSettings(patch));

  // Çeviri nüshasını değiştirir: sayfalar yeni nüshadan yeniden yüklenir, okunan yer korunur.
  const changeEdition = async (id) => {
    const b = bookRef.current;
    if (!b || id === editionRef.current) return;
    const a = getAnchor();
    const idx = a ? a.idx : cur;
    const k = Math.floor(idx / CHUNK);
    const seq = ++jumpSeq.current;
    // Yeni nüshanın sayfaları gelene kadar ekrandaki metin yerinde kalır.
    let d;
    try {
      d = await api.get(`/api/books/${code}/pages?offset=${k * CHUNK}&limit=${CHUNK}${editionParam(b, id)}`);
    } catch (e) {
      showToast(e.message);
      return;
    }
    if (seq !== jumpSeq.current) return;
    saveEdition(code, id);
    editionRef.current = id;
    cache.current = new Map(d.pages.map((pg, i) => [d.offset + i, pg]));
    chunks.current = new Map([[k, Promise.resolve()]]);
    rangeGen.current++;
    busy.current = { up: false, down: false };
    flushSync(() => {
      setEditionState(id);
      setRange({ s: k * CHUNK, e: Math.min(k * CHUNK + CHUNK - 1, b.pages.length - 1) });
    });
    placeAt(idx, a ? { anchor: a } : {});
    requestAnimationFrame(checkEdges);
  };

  // ---- Kitabı yükle ---------------------------------------------------------------
  useEffect(() => {
    let dead = false;
    const dil = searchParams.get('dil');
    if (['tr', 'ind', 'dual'].includes(dil) && dil !== settings.mode) setSettings({ mode: dil });

    api
      .get(`/api/books/${code}`)
      .then(async (b) => {
        if (dead) return;
        bookRef.current = b;
        // Kitaplıktan Endonezyaca açılan ama henüz hiç çevrilmemiş kitap Türkçe okunur.
        if (dil === 'ind' && !b.indCount) setSettings({ mode: 'tr' });
        editionRef.current = chosenEdition(b);
        setEditionState(editionRef.current);
        setBook(b);
        if (!b.pages.length) return;

        const saved = getProgress(code);
        const wanted = params.page != null && /^\d+$/.test(params.page) ? Number(params.page) : null;
        let idx = 0;
        const opts = {};
        if (wanted != null) {
          idx = indexOfPage(b.pages, wanted);
          const st = location.state;
          if (hl) opts.mark = true;
          // "Belliklerim"den gelindi: işaretin / yer iminin konumu
          else if (st?.page === b.pages[idx] && (st.note || st.anchor)) {
            if (st.note) opts.note = st.note;
            else opts.anchor = st.anchor;
          }
          else if (location.state?.heading) {
            opts.heading = { title: location.state.heading, titleInd: location.state.headingInd };
          }
          else if (saved && saved.page === b.pages[idx]) opts.anchor = saved;
        } else if (saved) {
          idx = indexOfPage(b.pages, saved.page);
          if (saved.page === b.pages[idx]) opts.anchor = saved;
        }
        await jumpTo(idx, opts);
        // Sayfa çevirme açıksa nasıl çevrileceği bir kez söylenir.
        try {
          if (!dead && getSettings().pageTurn && !localStorage.getItem(TURN_HINT_KEY)) {
            localStorage.setItem(TURN_HINT_KEY, '1');
            showToast(t('turnHint'));
          }
        } catch {
          /* depolama kapalı */
        }
        // Yazı tipleri sonradan yüklenirse satırlar kayar; kullanıcı dokunmadıysa yeniden hizala.
        document.fonts?.ready.then(() => {
          if (!dead && !touched.current) placeAt(idx, opts);
        });
      })
      .catch((e) => !dead && setError(e.status === 404 ? t('bookNotFound') : e.message));

    return () => {
      dead = true;
      jumpSeq.current++;
      clearTimeout(saveTimer.current);
      clearTimeout(toastTimer.current);
      cancelAnimationFrame(raf.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  // Sekme başlığı: "Kitap · Halaman N · Koleksi Risalah Nur" (sunucudaki karşılığı server/lib/seo.js).
  // Sayfa değiştikçe persist() günceller.
  const pageTitle = (b, no) =>
    no != null ? `${titleIn(b, t.lang)} · ${t('pageN', { n: no })} · ${t('brand')}` : `${titleIn(b, t.lang)} · ${t('brand')}`;
  useEffect(() => {
    if (!book) return;
    const m = /^\/oku\/[^/]+\/(\d+)$/.exec(window.location.pathname);
    document.title = pageTitle(book, m ? Number(m[1]) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book, t]);

  // Okuyucudan çıkarken (sayfa henüz ekrandayken) son konumu kaydet.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(
    () => () => {
      turning.current?.finish();
      persist(false);
    },
    [],
  );

  // ---- Kaydırma -------------------------------------------------------------------
  const onScroll = () => {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      const sc = scRef.current;
      if (!sc || !rangeRef.current) return;
      const y = sc.scrollTop;
      const dy = y - lastY.current;
      lastY.current = y;
      if (performance.now() > ignoreUntil.current) setMask(0, 0);
      if (performance.now() > ignoreUntil.current && !panelRef.current) {
        if (dy > 0) {
          acc.current = Math.max(0, acc.current) + dy;
          if (acc.current > 48 && y > 120) setChrome(false);
        } else if (dy < 0) {
          acc.current = Math.min(0, acc.current) + dy;
          if (acc.current < -140 || y < 40) setChrome(true);
        }
      }
      const top = sc.getBoundingClientRect().top;
      setCur(pageAt(top + sc.clientHeight * 0.3));
      checkEdges();
      schedulePersist();
    });
  };

  // Pencere genişliği değişince (döndürme, yeniden boyutlandırma) okunan yere dön.
  useEffect(() => {
    const el = contentRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    let w = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === w) return;
      w = el.clientWidth;
      const a = lastAnchor.current;
      if (a && rangeRef.current && a.idx >= rangeRef.current.s && a.idx <= rangeRef.current.e) {
        placeAt(a.idx, { anchor: a });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Sekme kapanırken / gizlenirken son konumu kaydet.
  useEffect(() => {
    const save = () => persist(false);
    const vis = () => document.visibilityState === 'hidden' && save();
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', vis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- İçindekiler düğmesinin yeri --------------------------------------------------------
  // Düğme alt çubuğun dışında (ayrı katmanda) durur; dikey ortası, alt çubuktaki hedef satırın
  // ortasına denk getirilir: telefonda dil düğmeleri, masaüstünde sayfa çubuğu.
  useLayoutEffect(() => {
    const root = rootRef.current;
    const bar = bottomRef.current;
    if (!root || !bar || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      const seg = bar.querySelector('.seg-bottom');
      const row = seg && getComputedStyle(seg).display !== 'none' ? seg : bar.querySelector('.reader-seek');
      // offsetTop/offsetHeight dönüşümden (çubuk gizlenirken kayması) etkilenmez
      const y = row ? bar.offsetHeight - (row.offsetTop + row.offsetHeight / 2) : bar.offsetHeight / 2;
      root.style.setProperty('--toc-y', `${Math.round(y)}px`);
      root.style.setProperty('--bottom-h', `${bar.offsetHeight}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(bar);
    return () => ro.disconnect();
  }, [book]);

  // ---- Tam ekran ----------------------------------------------------------------------
  const canFull = typeof document !== 'undefined' && !!document.documentElement.requestFullscreen;
  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };
  useEffect(() => {
    const fn = () => setIsFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', fn);
    return () => document.removeEventListener('fullscreenchange', fn);
  }, []);

  // ---- İki parmakla yazı boyutu ------------------------------------------------------------
  // Dokunmatik ekranda iki parmağı açıp kapatmak sayfayı yakınlaştırmaz, yazı boyutunu değiştirir.
  // Okunan yer (ekranın üstündeki paragraf) hareket boyunca sabit kalır.
  useEffect(() => {
    const sc = scRef.current;
    if (!sc) return undefined;
    let pinch = null; // { d0, fs0, anchor, fs }
    let frame = 0;
    let hideTimer = 0;
    const dist = (e) => {
      const [a, b] = e.touches;
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    };
    const apply = () => {
      frame = 0;
      if (!pinch || pinch.fs === getSettings().fontSize) return;
      flushSync(() => setSettings({ fontSize: pinch.fs }));
      if (pinch.anchor) {
        placeAt(pinch.anchor.idx, { anchor: pinch.anchor });
        lastAnchor.current = pinch.anchor;
      }
    };
    const start = (e) => {
      if (e.touches.length !== 2) return;
      const d0 = dist(e);
      if (d0 < 10) return;
      const fs0 = getSettings().fontSize;
      pinch = { d0, fs0, fs: fs0, anchor: getAnchor() };
      clearTimeout(hideTimer);
      setPinchSize(fs0);
    };
    const move = (e) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault(); // tarayıcının kendi yakınlaştırması olmasın
      const fs = clamp(Math.round(pinch.fs0 * (dist(e) / pinch.d0)), FONT_MIN, FONT_MAX);
      if (fs === pinch.fs) return;
      pinch.fs = fs;
      setPinchSize(fs);
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const end = (e) => {
      if (!pinch || e.touches.length >= 2) return;
      if (frame) cancelAnimationFrame(frame);
      apply();
      pinch = null;
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => setPinchSize(null), 700);
      schedulePersist();
    };
    // iOS Safari: sayfa yakınlaştırma hareketini engelle
    const gesture = (e) => e.preventDefault();
    sc.addEventListener('touchstart', start, { passive: true });
    sc.addEventListener('touchmove', move, { passive: false });
    sc.addEventListener('touchend', end);
    sc.addEventListener('touchcancel', end);
    sc.addEventListener('gesturestart', gesture);
    sc.addEventListener('gesturechange', gesture);
    return () => {
      sc.removeEventListener('touchstart', start);
      sc.removeEventListener('touchmove', move);
      sc.removeEventListener('touchend', end);
      sc.removeEventListener('touchcancel', end);
      sc.removeEventListener('gesturestart', gesture);
      sc.removeEventListener('gesturechange', gesture);
      if (frame) cancelAnimationFrame(frame);
      clearTimeout(hideTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Sayfa çevirme ------------------------------------------------------------------------
  // Metin tek parça kaydırılır; "sayfa çevirmek" bir ekranlık ilerlemektir. Ekranın altında yarım
  // kalan satır yeni ekranın ilk satırı olur (satır ortasından kesilmez). Geçiş, kâğıt kıvrılması
  // olarak gösterilir (lib/pageturn.js).

  // y'den (ekran koordinatı) başlayarak aşağı doğru metin satırları.
  const linesFrom = function* (y) {
    const r = rangeRef.current;
    const start = pageAt(y);
    for (let i = start; i <= r.e && i < start + 4; i++) {
      const el = pageEls.current.get(i);
      if (!el) continue;
      for (const it of el.querySelectorAll('[data-pi]')) {
        const rc = it.getBoundingClientRect();
        if (!rc.height || rc.bottom <= y - 1) continue;
        const lines = lineBoxes(it);
        if (lines.length) yield* lines;
        else yield { top: rc.top, bottom: rc.bottom };
      }
    }
  };

  // Satırın üstünde, bir önceki satıra değmeyecek kadar boşluk bırakılır.
  const edgeOf = (line, prev) => line.top - (prev ? clamp((line.top - prev.bottom) / 2, 1, 8) : 8);

  // Çubuklar gizliyken okunabilen alan (çentik / sistem çubukları dışında kalan kısım).
  const turnArea = () => {
    const view = scRef.current.getBoundingClientRect();
    const cs = getComputedStyle(turnLayer.current);
    const top = view.top + (parseFloat(cs.paddingTop) || 0);
    const bottom = view.bottom - (parseFloat(cs.paddingBottom) || 0);
    return { view, top, bottom, h: bottom - top };
  };

  // Çevirince metnin ne kadar kayacağı (px; ileri: artı, geri: eksi).
  const turnDelta = (dir, { top, bottom, h }) => {
    const barsOn = chrome || !!panelRef.current;

    if (dir > 0) {
      // Şu an görünen alanın altı: çubuk açıksa çubuğun üstü.
      const bar = barsOn && bottomRef.current ? bottomRef.current.getBoundingClientRect().top : bottom;
      const limit = Math.min(bottom, bar);
      let prev = null;
      for (const line of linesFrom(limit)) {
        if (line.bottom > limit - 1) {
          const y = edgeOf(line, prev);
          if (y - top > h * 0.2) return y - top;
          break;
        }
        prev = line;
      }
      return (limit - top) * 0.9;
    }

    // Geri: şu an en üstteki satır, önceki ekranın bittiği yerdir.
    const bar = barsOn && topRef.current ? topRef.current.getBoundingClientRect().bottom : top;
    let edge = Math.max(top, bar);
    for (const line of linesFrom(edge)) {
      if (line.bottom > edge + 1) {
        // Üstte yarım görünen satır önceki ekranda bütün görünsün.
        if (line.top < edge - 2) edge = line.bottom + 2;
        break;
      }
    }
    const y0 = edge - h;
    const first = pageEls.current.get(rangeRef.current.s);
    if (first && first.getBoundingClientRect().top > y0) return y0 - top; // kitabın / yüklü kısmın başı
    let prev = null;
    for (const line of linesFrom(y0)) {
      if (line.top >= y0 - 1) {
        const y = edgeOf(line, prev);
        if (edge - y > h * 0.2) return y - top;
        break;
      }
      prev = line;
    }
    return edge - h * 0.9 - top;
  };

  // Metin dy kadar kayınca ekranın altında yarım kalacak satırı örtecek şeridin yüksekliği.
  const bottomMask = (dy, { view, bottom, h }) => {
    const limit = bottom + dy;
    let prev = null;
    for (const line of linesFrom(limit)) {
      if (line.bottom > limit - 1) {
        const m = view.bottom + dy - edgeOf(line, prev);
        return m > 0 && m < h * 0.3 ? Math.ceil(m) : 0;
      }
      prev = line;
    }
    return 0;
  };

  // Bir ekran ileri (dir > 0) ya da geri gider. İlerlenecek yer yoksa false döner.
  const turnPage = (dir) => {
    const sc = scRef.current;
    const layer = turnLayer.current;
    if (!sc || !layer || !rangeRef.current) return false;
    turning.current?.finish(); // art arda dokunuşta önceki çevirme hemen tamamlanır
    const area = turnArea();
    const max = sc.scrollHeight - sc.clientHeight;
    const dy = clamp(Math.round(sc.scrollTop + turnDelta(dir, area)), 0, max) - sc.scrollTop;
    if (Math.abs(dy) < 8) return false;
    touched.current = true;
    const mask = [Math.ceil(area.top - area.view.top), bottomMask(dy, area)];
    // Animasyon sürerken üste sayfa eklenirse ya da metin kaydırılırsa hedef kaymasın diye
    // konum, basılı ilk sayfaya göre düzeltilir.
    const ref = pageEls.current.get(rangeRef.current.s);
    const ref0 = ref ? ref.getBoundingClientRect().top : 0;
    const go = () => {
      if (ref && !ref.isConnected) return;
      programmatic();
      sc.scrollTop += dy + (ref ? ref.getBoundingClientRect().top - ref0 : 0);
      lastY.current = sc.scrollTop;
      setMask(...mask);
    };
    setChrome(false);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      go();
    } else if (dir > 0) {
      // Görünen ekranın kopyası kıvrılıp kalkar; asıl metin altında yeni yerindedir.
      const sheet = snapshot(layer, sc, contentRef.current, 0, maskNow.current);
      go();
      turning.current = runTurn(layer, sheet, { dir });
    } else {
      // Önceki ekranın kopyası soldan gelip yerine yatar; metin animasyon bitince kaydırılır.
      turning.current = runTurn(layer, snapshot(layer, sc, contentRef.current, dy, mask), { dir, onDone: go });
    }
    return true;
  };
  turnFn.current = turnPage;

  // Yatay kaydırma hareketi de sayfa çevirir (sola: ileri, sağa: geri).
  useEffect(() => {
    const sc = scRef.current;
    if (!sc) return undefined;
    let from = null;
    const start = (e) => {
      const p = e.touches[0];
      // Ekranın en kenarından başlayan hareket sistemin "geri" hareketidir.
      const ok = e.touches.length === 1 && p.clientX > 24 && p.clientX < window.innerWidth - 24;
      from = ok ? { x: p.clientX, y: p.clientY, t: e.timeStamp } : null;
    };
    const end = (e) => {
      const s = from;
      from = null;
      if (!s || e.touches.length || !getSettings().pageTurn || panelRef.current) return;
      const p = e.changedTouches[0];
      const dx = p.clientX - s.x;
      const dy = p.clientY - s.y;
      if (e.timeStamp - s.t > 600 || Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 2) return;
      if (String(window.getSelection?.() ?? '').trim()) return;
      turnFn.current(dx < 0 ? 1 : -1);
    };
    const cancel = () => {
      from = null;
    };
    sc.addEventListener('touchstart', start, { passive: true });
    sc.addEventListener('touchend', end);
    sc.addEventListener('touchcancel', cancel);
    return () => {
      sc.removeEventListener('touchstart', start);
      sc.removeEventListener('touchend', end);
      sc.removeEventListener('touchcancel', cancel);
    };
  }, []);

  // ---- Yer imleri, işaretler, notlar -----------------------------------------------------------
  const notes = useNotes();
  const bookNotes = useMemo(
    () => notes.filter((x) => x.code === code).sort((a, b) => a.page - b.page || a.ts - b.ts),
    [notes, code],
  );
  // Sayfa no -> o sayfadaki işaretler. Değişmeyen sayfalar aynı diziyi alır (yeniden çizilmesinler).
  const marks = useMemo(() => {
    const map = new Map();
    for (const x of bookNotes) {
      if (x.type !== 'hl' || (x.lang === 'ind' && (x.ed ?? null) !== (edition ?? null))) continue;
      const last = x.segs[x.segs.length - 1];
      for (const p of new Set(x.segs.map((g) => g.p))) {
        if (!map.has(p)) map.set(p, []);
        const segs = x.segs.filter((g) => g.p === p).map((g) => ({ ...g, last: g === last }));
        map.get(p).push({ id: x.id, lang: x.lang, color: x.color, note: !!x.note, segs });
      }
    }
    for (const [p, list] of map) {
      const old = marksCache.current.get(p);
      if (old && JSON.stringify(old) === JSON.stringify(list)) map.set(p, old);
    }
    marksCache.current = map;
    return map;
  }, [bookNotes, edition]);

  const pageByNo = (no) => {
    const i = bookRef.current ? bookRef.current.pages.indexOf(no) : -1;
    return i < 0 ? null : cache.current.get(i);
  };
  // Metin seçilince altta renk / not / paylaş çubuğu çıkar.
  useEffect(() => {
    let timer = 0;
    const onSel = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const s = window.getSelection?.();
        const range = s && s.rangeCount && !s.isCollapsed ? s.getRangeAt(0) : null;
        setSel(range && contentRef.current ? readSelection(range, contentRef.current, pageByNo) : null);
      }, 280);
    };
    document.addEventListener('selectionchange', onSel);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('selectionchange', onSel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const dropSelection = () => {
    window.getSelection?.()?.removeAllRanges();
    setSel(null);
  };
  const highlightSel = (color, withNote) => {
    if (!sel) return;
    const ed = sel.lang === 'ind' ? editionRef.current ?? null : null;
    const old = coveredBy(sel.segs, { code, lang: sel.lang, ed });
    if (old.length) removeNotes(old);
    const item = addNote({ type: 'hl', code, page: sel.page, lang: sel.lang, ed, color, note: '', text: sel.text, segs: sel.segs });
    dropSelection();
    if (withNote) setNoteOpen({ id: item.id, focus: true });
  };
  const bookTitleIn = (lang) => (bookRef.current ? titleIn(bookRef.current, lang) : '');
  const quoteOf = (x) => ({ text: x.text, code, page: x.page, title: bookTitleIn(x.lang || t.lang) });

  const curNo = book && n ? book.pages[clamp(cur, 0, n - 1)] : null;
  const marked = bookNotes.filter((x) => x.type === 'bm' && x.page === curNo);
  const toggleBookmark = () => {
    if (curNo == null) return;
    if (marked.length) {
      removeNotes(marked.map((x) => x.id));
      showToast(t('bookmarkRemoved'));
      return;
    }
    const a = getAnchor();
    const anchor = a && a.idx === cur ? { pi: a.pi, pc: a.pc, off: Math.round(a.off * 1000) / 1000 } : { pi: 0, pc: 1, off: 0 };
    const pg = pageByNo(curNo);
    const blocks = parseBlocks((mode === 'tr' ? pg?.tr || pg?.ind : pg?.ind || pg?.tr) || '');
    const text = blocks.slice(anchor.pi).map(blockBase).find((x) => x.trim()) || '';
    addNote({ type: 'bm', code, page: curNo, anchor, text: text.trim().replace(/\s+/g, ' ').slice(0, 140) });
    showToast(t('bookmarkAdded'));
  };
  const openNote = async (x) => {
    setPanel(null);
    const idx = book.pages.indexOf(x.page);
    if (idx < 0) return;
    if (x.type === 'bm') {
      jumpTo(idx, { anchor: x.anchor });
      return;
    }
    // İşaret başka dilde ya da nüshada konmuşsa ona geçilir.
    if (x.ed != null && x.ed !== editionRef.current) await changeEdition(x.ed);
    if (mode !== 'dual' && mode !== x.lang) flushSync(() => setSettings({ mode: x.lang }));
    jumpTo(idx, { note: x.id });
  };

  // ---- Klavye ---------------------------------------------------------------------------
  useEffect(() => {
    const onKey = (e) => {
      touched.current = true;
      if (document.querySelector('.sheet')) return; // not / paylaşma penceresi açık
      if (e.key === 'Escape') {
        if (panelRef.current) setPanel(null);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      const sc = scRef.current;
      switch (e.key) {
        case '1': changeMode('ind'); break;
        case '2': changeMode('tr'); break;
        case '3': changeMode('dual'); break;
        case 'f': case 'F': toggleFull(); break;
        case 'b': case 'B': toggleBookmark(); break;
        case 'i': case 'İ': case 'ı': case 'I': setPanel((p) => (p === 'toc' ? null : 'toc')); break;
        case '/': e.preventDefault(); setPanel('search'); break;
        case '+': case '=': changeSettings({ fontSize: clamp(settings.fontSize + 1, FONT_MIN, FONT_MAX) }); break;
        case '-': changeSettings({ fontSize: clamp(settings.fontSize - 1, FONT_MIN, FONT_MAX) }); break;
        case ' ': case 'PageDown':
          if (sc && settings.pageTurn) {
            e.preventDefault();
            turnPage(e.shiftKey ? -1 : 1);
          } else if (sc && document.activeElement !== sc) {
            e.preventDefault();
            sc.scrollBy({ top: (e.shiftKey ? -1 : 1) * sc.clientHeight * 0.88 });
          }
          break;
        case 'PageUp':
          if (sc && settings.pageTurn) {
            e.preventDefault();
            turnPage(-1);
          } else if (sc && document.activeElement !== sc) {
            e.preventDefault();
            sc.scrollBy({ top: -sc.clientHeight * 0.88 });
          }
          break;
        case 'ArrowRight': case 'ArrowLeft':
          if (sc && settings.pageTurn && !panelRef.current) {
            e.preventDefault();
            turnPage(e.key === 'ArrowRight' ? 1 : -1);
          }
          break;
        case 'ArrowDown': case 'ArrowUp':
          if (sc && document.activeElement !== sc) {
            e.preventDefault();
            sc.scrollBy({ top: e.key === 'ArrowDown' ? 60 : -60 });
          }
          break;
        case 'Home': if (sc) { e.preventDefault(); jumpTo(0); } break;
        case 'End': if (sc) { e.preventDefault(); jumpTo(n - 1); } break;
        default:
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ---- Etkileşim --------------------------------------------------------------------
  const onTap = (e) => {
    // Açık meal kutusunu kapatan tıklama yalnızca kutuyu kapatır; çubuklara dokunmaz.
    if (closedMealBox(e.nativeEvent)) return;
    if (selRef.current) {
      dropSelection(); // seçimi bırakan dokunuş sayfa çevirmesin
      return;
    }
    if (e.target.closest('a, button, input, label, .has-meal, .meal-pop')) return;
    const own = e.target.closest('.uhl');
    if (own) {
      setNoteOpen({ id: own.dataset.hl });
      return;
    }
    if (e.target.closest('mark')) return;
    if (String(window.getSelection?.() ?? '').trim()) return;
    // Sayfa çevirme açıkken ekranın sağ üçte biri ileri, sol üçte biri geri çevirir;
    // ortası çubukları açıp kapatır. İlerlenecek yer kalmadıysa çubuklar gösterilir.
    if (settings.pageTurn && !panel) {
      const r = e.currentTarget.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      if (x > 0.67 || x < 0.33) {
        if (!turnPage(x > 0.5 ? 1 : -1)) setChrome(true);
        return;
      }
    }
    setChrome((c) => !c);
  };
  const onMouseMove = (e) => {
    if (!chrome && (e.clientY < 40 || e.clientY > window.innerHeight - 40)) setChrome(true);
  };
  const markTouched = () => {
    touched.current = true;
  };
  // Fare üst/alt çubuğun üzerindeyken de tekerlek metni kaydırsın.
  const forwardWheel = (e) => {
    touched.current = true;
    scRef.current?.scrollBy({ top: e.deltaY });
  };

  const commitDrag = () => {
    if (drag == null) return;
    const v = drag;
    setDrag(null);
    setCur(v);
    jumpTo(v);
  };

  // ---- Türetilen değerler -------------------------------------------------------------
  const shown = drag ?? cur;
  const pageNo = book && n ? book.pages[clamp(shown, 0, n - 1)] : null;
  const section = useMemo(() => {
    if (!book || pageNo == null) return null;
    let found = null;
    for (const t of book.toc) {
      if (t.page <= pageNo) found = t;
      else break;
    }
    return found;
  }, [book, pageNo]);
  // Adlar ve başlıklar okunan dilde gösterilir; yan yana okurken sitenin dilinde.
  const titleLang = mode === 'dual' ? t.lang : mode;
  const sectionTitle = section ? titleIn(section, titleLang) : '';
  const bookTitle = book ? titleIn(book, titleLang) : '';
  const pct = n ? Math.round(((shown + 1) / n) * 100) : 0;
  const chromeOn = chrome || !!panel;
  // Telefon yan çevrilince metin genişliği ayrı bir ayardır (varsayılanı tam genişlik).
  const widthKey = phoneLand ? 'widthLand' : 'width';
  const side = SIDES[settings[widthKey]] || SIDES.full;

  const pagesToRender = [];
  if (range) {
    for (let i = range.s; i <= range.e; i++) {
      const pg = cache.current.get(i);
      if (pg) pagesToRender.push([i, pg]);
    }
  }

  return (
    <div
      ref={rootRef}
      className={`reader mode-${mode} align-${settings.align} ${chromeOn ? 'chrome-on' : 'chrome-off'}${panel === 'toc' ? ' toc-open' : ''}`}
      style={{
        '--fs': `${settings.fontSize}px`,
        '--lh': settings.lineHeight,
        '--side': side,
        '--pad': `${clamp(Number(settings.pad) || 0, 0, PAD_MAX)}px`,
        ...readerVars(settings),
      }}
      onMouseMove={onMouseMove}
    >
      <div
        className="reader-scroll"
        ref={scRef}
        tabIndex={-1}
        onScroll={onScroll}
        onClick={onTap}
        onWheel={markTouched}
        onTouchStart={markTouched}
      >
        <div className="reader-content" ref={contentRef}>
          {range && range.s === 0 && (
            <header className="book-head">
              <p className="book-head-author">{authorIn(book, titleLang)}</p>
              <h1>{mode === 'tr' || !book.titleInd ? book.title : book.titleInd}</h1>
              {mode === 'dual' && book.titleInd && <p className="book-head-sub">{book.title}</p>}
              <span className="book-head-orn">❖</span>
            </header>
          )}
          {range && range.s > 0 && (
            <div className="edge-loader">
              <LoaderCircle className="spin" size={22} />
            </div>
          )}
          {pagesToRender.map(([i, pg]) => (
            <PageView
              key={pg.no}
              page={pg}
              idx={i}
              mode={mode}
              ui={t.lang}
              mealInline={settings.mealInline}
              showPageNo={settings.showPageNo}
              q={hl}
              marks={marks.get(pg.no)}
              setRef={setRef}
            />
          ))}
          {range && range.e < n - 1 && (
            <div className="edge-loader">
              <LoaderCircle className="spin" size={22} />
            </div>
          )}
          {range && range.e === n - 1 && (
            <footer className="book-end">
              <span className="book-head-orn">❖</span>
              <p>{t('endOfBook')}</p>
              <div className="book-end-actions">
                <button type="button" className="btn" onClick={() => jumpTo(0)}>
                  {t('backToStart')}
                </button>
                <Link className="btn btn-primary" to="/">
                  {t('backToLibrary')}
                </Link>
              </div>
            </footer>
          )}
        </div>

        {!range && (
          <div className="reader-state">
            {error ? (
              <>
                <p>{error}</p>
                <Link className="btn btn-primary" to="/">
                  {t('backToLibrary')}
                </Link>
              </>
            ) : book && !n ? (
              <>
                <p>{t('noPagesYet')}</p>
                <Link className="btn btn-primary" to="/">
                  {t('backToLibrary')}
                </Link>
              </>
            ) : (
              <LoaderCircle className="spin" size={30} />
            )}
          </div>
        )}
      </div>

      <div className="turn-mask turn-mask-top" ref={(el) => { maskEls.current[0] = el; }} />
      <div className="turn-mask turn-mask-bottom" ref={(el) => { maskEls.current[1] = el; }} />
      <div className="turn-layer" ref={turnLayer} aria-hidden="true" />

      {/* Üst çubuk */}
      <header className="reader-top" ref={topRef} onWheel={forwardWheel}>
        <Link className="icon-btn" to="/" title={t('back')} aria-label={t('back')}>
          <ArrowLeft size={20} />
        </Link>
        <div className="reader-title">
          <strong>{bookTitle}</strong>
          {sectionTitle && <span>{sectionTitle}</span>}
        </div>
        <ModeSwitch mode={mode} onChange={changeMode} className="seg-top" />
        <div className="reader-actions">
          <button type="button" className={`icon-btn${marked.length ? ' is-marked' : ''}`} title={`${t(marked.length ? 'bookmarkRemove' : 'bookmarkAdd')} (b)`} aria-label={t(marked.length ? 'bookmarkRemove' : 'bookmarkAdd')} aria-pressed={marked.length > 0} onClick={toggleBookmark}>
            <Bookmark size={20} fill={marked.length ? 'currentColor' : 'none'} />
          </button>
          <button type="button" className={`icon-btn${panel === 'search' ? ' is-on' : ''}`} title={t('searchInBookKey')} aria-label={t('searchInBookLabel')} onClick={() => setPanel(panel === 'search' ? null : 'search')}>
            <Search size={20} />
          </button>
          <button type="button" className={`icon-btn${panel === 'settings' ? ' is-on' : ''}`} title={t('viewSettings')} aria-label={t('viewSettings')} onClick={() => setPanel(panel === 'settings' ? null : 'settings')}>
            <ALargeSmall size={22} />
          </button>
          {canFull && (
            <button type="button" className="icon-btn full-btn" title={t('fullscreenKey')} aria-label={t('fullscreen')} onClick={toggleFull}>
              {isFull ? <Minimize size={20} /> : <Maximize size={20} />}
            </button>
          )}
        </div>
      </header>

      {/* Alt çubuk */}
      <footer className="reader-bottom" ref={bottomRef} onWheel={forwardWheel}>
        <ModeSwitch mode={mode} onChange={changeMode} className="seg-bottom" />
        {n > 0 && (
          <div className="reader-seek">
            <input
              type="range"
              min={0}
              max={Math.max(0, n - 1)}
              value={shown}
              aria-label={t('page')}
              onChange={(e) => setDrag(Number(e.target.value))}
              onPointerUp={commitDrag}
              onTouchEnd={commitDrag}
              onKeyUp={commitDrag}
              onBlur={commitDrag}
            />
            <span className="reader-pos">
              {t('page')} <b>{pageNo}</b> / {book.lastPage}
            </span>
          </div>
        )}
      </footer>

      <div className="reader-progress" aria-hidden="true">
        <i style={{ width: `${pct}%` }} />
      </div>

      {hl && panel !== 'search' && (
        <button type="button" className="hl-chip" onClick={() => setHl('')} title={t('removeHighlight')}>
          <Search size={14} /> “{hl}” <X size={14} />
        </button>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
      {pinchSize != null && (
        <div className="pinch-size" role="status">
          <ALargeSmall size={18} /> {pinchSize}
        </div>
      )}

      {sel && !panel && !noteOpen && !quote && (
        <SelectionBar
          onColor={(c) => highlightSel(c)}
          onNote={() => highlightSel('yellow', true)}
          onCopy={async () => {
            const ok = await copyText(sel.text);
            dropSelection();
            if (ok) showToast(t('copied'));
          }}
          onShare={() => {
            setQuote(quoteOf(sel));
            dropSelection();
          }}
        />
      )}
      {noteOpen && (
        <NoteSheet
          id={noteOpen.id}
          focus={noteOpen.focus}
          onClose={() => setNoteOpen(null)}
          onShare={(x) => setQuote(quoteOf(x))}
          onRemoved={() => showToast(t('removed'))}
        />
      )}
      {quote && <ShareSheet quote={quote} onClose={() => setQuote(null)} onToast={showToast} />}

      {/* Paneller */}
      {panel && <div className="panel-backdrop" onClick={() => setPanel(null)} />}
      {panel === 'toc' && book && (
        <aside className="panel panel-left" aria-label={t('toc')}>
          <div className="panel-head panel-tabs">
            <div className="seg seg-fill">
              {[
                ['toc', 'toc'],
                ['bm', 'bookmarks'],
                ['hl', 'tabNotes'],
              ].map(([id, key]) => (
                <button key={id} type="button" className={listTab === id ? 'is-on' : ''} aria-pressed={listTab === id} onClick={() => setListTab(id)}>
                  {t(key)}
                </button>
              ))}
            </div>
          </div>
          <div className="panel-body">
            {listTab === 'toc' ? (
              <Toc
                scrollToActive
                toc={book.toc}
                currentPage={book.pages[cur]}
                lang={titleLang}
                onSelect={(h) => {
                  setPanel(null);
                  jumpTo(indexOfPage(book.pages, h.page), { heading: h });
                }}
              />
            ) : bookNotes.some((x) => x.type === listTab) ? (
              <NoteList
                items={bookNotes.filter((x) => x.type === listTab)}
                onOpen={openNote}
                onEdit={(x) => setNoteOpen({ id: x.id })}
                onRemove={(x) => removeNotes([x.id])}
              />
            ) : (
              <p className="empty-note">{t(listTab === 'bm' ? 'bookmarksEmpty' : 'highlightsEmpty')}</p>
            )}
          </div>
        </aside>
      )}
      {/* İçindekiler düğmesi: sağ altta, alt çubuğun hizasında. Ayrı katmandadır; içindekiler
          açıkken karartmanın ve panelin üstünde kalır ve kapatma düğmesine dönüşür. */}
      {book && n > 0 && (
        <button
          type="button"
          className="toc-fab"
          title={t('tocKey')}
          aria-label={panel === 'toc' ? t('close') : t('toc')}
          aria-expanded={panel === 'toc'}
          onClick={() => setPanel(panel === 'toc' ? null : 'toc')}
          onWheel={forwardWheel}
        >
          {panel === 'toc' ? <X size={26} strokeWidth={2.1} /> : <List size={26} strokeWidth={2.1} />}
        </button>
      )}
      {panel === 'search' && book && (
        <SearchPanel
          code={code}
          mode={mode}
          edition={editionParam(book, edition)}
          initial={hl}
          onClose={() => setPanel(null)}
          onClear={() => setHl('')}
          onPick={(r, q) => {
            if (window.innerWidth < 900) setPanel(null);
            if (r.lang === 'ind' && mode === 'tr') setSettings({ mode: 'ind' });
            if (r.lang === 'tr' && mode === 'ind') setSettings({ mode: 'tr' });
            jumpTo(indexOfPage(book.pages, r.page), { hl: q, mark: true });
          }}
        />
      )}
      {panel === 'settings' && (
        <SettingsPanel
          settings={settings}
          onChange={changeSettings}
          onClose={() => setPanel(null)}
          widthKey={widthKey}
          editions={book?.indCount ? book.editions : null}
          edition={edition}
          onEdition={changeEdition}
        />
      )}
    </div>
  );
}
