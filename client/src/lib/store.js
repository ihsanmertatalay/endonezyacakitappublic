// Okuyucu ayarları ve okuma ilerlemesi (tarayıcıda saklanır).
import { useSyncExternalStore, useEffect } from 'react';

const SETTINGS_KEY = 'kitaplik:ayarlar';
const PROGRESS_KEY = 'kitaplik:ilerleme';
const EDITION_KEY = 'kitaplik:nusha';

// Yazı boyutunun sınırları (px): ayar düğmeleri, klavye ve iki parmakla büyütme/küçültme.
export const FONT_MIN = 9;
export const FONT_MAX = 40;
// Yan boşluğun üst sınırı (px): tablette daha çok yer var. Tablet: dokunmatik, telefon olmayan ekran
// (aynı koşul reader.css'te "Tablet" bölümünde).
export const PAD_MAX =
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse) and (min-width: 761px) and (min-height: 501px)').matches
    ? 200
    : 40;

const DEFAULTS = {
  theme: 'light', // light | sepia | dark | black
  ui: 'ind', // arayüz dili: ind (sitenin aslı) | tr
  mode: 'ind', // okuma dili: ind | tr | dual (yan yana)
  fontSize: typeof window !== 'undefined' && window.innerWidth < 640 ? 18 : 20,
  lineHeight: 1.75,
  font: 'serif', // yazı tipi: LATIN_FONTS kimliklerinden biri (serif | sans | lora | ...)
  arFont: 'scheherazade', // Arapça hat yazı tipi: AR_FONTS kimliklerinden biri
  arScale: 1, // Arapça ibarelerin metne göre büyüklük çarpanı (0.8-1.6)
  // Gelişmiş ayarlardaki renkler, her tema için ayrı: { light: { bg, text, head, ar }, ... }
  // Boş bırakılan renk temanın kendi rengidir.
  colors: {},
  width: 'full', // bilgisayarda yan boşluk: edge (yok) | full (%15) | wide (%22) | medium (%29)
  widthLand: 'edge', // telefon yan çevrilince (yatay) yan boşluk; aynı seçenekler, varsayılan tam genişlik
  pad: 5, // telefonda ve tablette metnin iki yanındaki boşluk (px, 0-PAD_MAX)
  // Dar ekranda iki yana yaslama kelime aralarını açar; telefonda sola hizalı başlar.
  align: typeof window !== 'undefined' && window.innerWidth < 640 ? 'left' : 'justify', // justify | left
  mealInline: false, // false: meal, Arapça ibareye tıklanınca kutuda açılır; true: açıktan yazılır
  showPageNo: true,
  // Ekranın sağına / soluna dokununca sayfa çevirme (dokunmatik ekranlarda açık başlar)
  pageTurn: typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches,
};

// text / head / ar: temanın metin, başlık ve Arapça renkleri (base.css ile aynı; renk seçicide
// "temanınki" olarak gösterilir).
export const THEMES = [
  { id: 'light', label: 'Açık', bg: '#fbfaf7', fg: '#1d1b18', text: '#1d1b18', head: '#0f6b5c', ar: '#0b4f44' },
  { id: 'sepia', label: 'Sepya', bg: '#f4ecd8', fg: '#3b2f20', text: '#3b2f20', head: '#8a4b16', ar: '#6b3410' },
  { id: 'dark', label: 'Koyu', bg: '#16181c', fg: '#d9d6cf', text: '#dcd9d2', head: '#5cc2ad', ar: '#a5e3d5' },
  { id: 'black', label: 'Siyah', bg: '#000000', fg: '#c9c6bf', text: '#cbc8c1', head: '#5cc2ad', ar: '#9bdccd' },
];

// Metin (Endonezyaca / Türkçe) için yazı tipleri. "serif" ve "sans" temel ayarlarda da var.
export const LATIN_FONTS = [
  { id: 'serif', name: 'Literata', family: "'Literata Variable', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif" },
  { id: 'lora', name: 'Lora', family: "'Lora Variable', Georgia, serif" },
  { id: 'sourceSerif', name: 'Source Serif', family: "'Source Serif 4 Variable', Georgia, serif" },
  { id: 'garamond', name: 'EB Garamond', family: "'EB Garamond Variable', Garamond, Georgia, serif" },
  { id: 'notoSans', name: 'Noto Sans', family: "'Noto Sans Variable', system-ui, sans-serif" },
  { id: 'sans', name: 'Sistem', family: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif" },
];

// Arapça hat için yazı tipleri (hepsi harekeleri düzgün dizer).
const AR_FALLBACK = "'Scheherazade New', 'Traditional Arabic', serif";
export const AR_FONTS = [
  { id: 'scheherazade', name: 'Scheherazade', family: `'Scheherazade New', 'Amiri', 'Traditional Arabic', serif` },
  { id: 'amiri', name: 'Amiri', family: `'Amiri', ${AR_FALLBACK}` },
  { id: 'notoNaskh', name: 'Noto Naskh', family: `'Noto Naskh Arabic Variable', ${AR_FALLBACK}` },
  { id: 'lateef', name: 'Lateef', family: `'Lateef', ${AR_FALLBACK}` },
  { id: 'markazi', name: 'Markazi', family: `'Markazi Text Variable', ${AR_FALLBACK}` },
];

// Gelişmiş ayarlardaki renk seçicinin dört ana paleti (açıktan koyuya).
export const PALETTES = [
  { id: 'neutral', colors: ['#ffffff', '#fbfaf7', '#f1ede4', '#ddd8cc', '#b9b3a7', '#8a857c', '#5c574f', '#2e2b27', '#16181c', '#000000'] },
  { id: 'warm', colors: ['#fff8ea', '#f4ecd8', '#ecdcb9', '#e3b04b', '#c08a1e', '#a0522d', '#b3261e', '#8b1e3f', '#6b3410', '#3b2f20'] },
  { id: 'green', colors: ['#eef7f3', '#dcefe9', '#a5e3d5', '#5cc2ad', '#3a9e6f', '#1f7a4a', '#0f6b5c', '#0b4f44', '#14302b', '#0c1f1a'] },
  { id: 'blue', colors: ['#eef2fa', '#dbe4f3', '#b8c8ea', '#8fb3e8', '#5b8dd6', '#3f6fb5', '#2b4c7e', '#1e3a8a', '#4b3b7a', '#141c33'] },
];

// Okuyucuya uygulanacak yazı tipi ve renk değişkenleri.
export function readerVars(s) {
  const latin = LATIN_FONTS.find((f) => f.id === s.font) || LATIN_FONTS[0];
  const ar = AR_FONTS.find((f) => f.id === s.arFont) || AR_FONTS[0];
  const c = (s.colors && s.colors[s.theme]) || {};
  const v = {
    '--font-read': latin.family,
    '--font-ar': ar.family,
    '--ar-scale': Math.min(1.6, Math.max(0.8, Number(s.arScale) || 1)),
  };
  if (c.bg) {
    v['--read-bg'] = c.bg;
    // Dipnot kutusu yeni zeminden biraz koyu/açık durur.
    v['--read-fn-bg'] = `color-mix(in srgb, ${c.text || 'var(--text)'} 6%, ${c.bg})`;
  }
  if (c.text) v['--read-text'] = c.text;
  if (c.head) v['--read-head'] = c.head;
  if (c.ar) v['--ar'] = c.ar;
  return v;
}

function read(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v && typeof v === 'object' ? v : fallback;
  } catch {
    return fallback;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* depolama kapalı olabilir */
  }
}

// ---- Ayarlar ------------------------------------------------------------------
const stored = read(SETTINGS_KEY, {});
// Site Endonezyaca açılır: arayüz dili henüz seçilmemişse (dil seçeneği gelmeden önceki ziyaretçiler
// dahil) okuma dili de Endonezyaca başlar.
if (stored.ui !== 'ind' && stored.ui !== 'tr') {
  stored.ui = 'ind';
  stored.mode = 'ind';
}
let settings = { ...DEFAULTS, ...stored };
export const getSettings = () => settings;
const listeners = new Set();
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function updateSettings(patch) {
  settings = { ...settings, ...patch };
  write(SETTINGS_KEY, settings);
  listeners.forEach((fn) => fn());
}

export function useSettings() {
  const s = useSyncExternalStore(subscribe, () => settings);
  return [s, updateSettings];
}

// Temayı <html> öğesine uygular.
export function useThemeEffect() {
  const [s] = useSettings();
  useEffect(() => {
    document.documentElement.dataset.theme = s.theme;
    document.documentElement.lang = s.ui === 'tr' ? 'tr' : 'id';
    const t = THEMES.find((x) => x.id === s.theme) || THEMES[0];
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.bg);
  }, [s.theme, s.ui]);
}

// Telefon yatay tutuluyor mu (yatay ve kısa ekran; tablet ve bilgisayar sayılmaz).
const PHONE_LAND = '(orientation: landscape) and (max-height: 500px)';
const subscribeLand = (fn) => {
  const mq = window.matchMedia?.(PHONE_LAND);
  mq?.addEventListener('change', fn);
  return () => mq?.removeEventListener('change', fn);
};
export function usePhoneLandscape() {
  return useSyncExternalStore(subscribeLand, () => !!window.matchMedia?.(PHONE_LAND).matches, () => false);
}

// ---- Okuma ilerlemesi -----------------------------------------------------------
export function allProgress() {
  return read(PROGRESS_KEY, {});
}
export function getProgress(code) {
  return allProgress()[code] || null;
}
export function saveProgress(code, data) {
  const all = allProgress();
  all[code] = { ...data, ts: Date.now() };
  write(PROGRESS_KEY, all);
}
export function clearProgress(code) {
  const all = allProgress();
  delete all[code];
  write(PROGRESS_KEY, all);
}

// ---- Çeviri nüshası seçimi (kitap başına) -------------------------------------------
// Kitabın birden çok Endonezyaca nüshası varsa okuyucunun seçtiği; seçilmemişse ya da artık
// yoksa kitabın varsayılan nüshası. -> nüsha kimliği
export function chosenEdition(book) {
  const list = book?.editions || [];
  if (!list.length) return null;
  const saved = read(EDITION_KEY, {})[book.code];
  return (list.find((e) => e.id === saved) || list.find((e) => e.isDefault) || list[0]).id;
}
export function saveEdition(code, id) {
  const all = read(EDITION_KEY, {});
  all[code] = id;
  write(EDITION_KEY, all);
}
// Sayfa ve arama isteklerine eklenecek parametre (varsayılan nüshada boş).
export function editionParam(book, id) {
  const e = (book?.editions || []).find((x) => x.id === id);
  return e && !e.isDefault ? `&nusha=${e.id}` : '';
}
