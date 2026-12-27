// Gelişmiş görünüm ayarlarındaki seçmeli yazı tipleri. Tanımları (CSS) ancak gerektiğinde
// yüklenir: okuyucu o yazı tipini seçmişse ya da gelişmiş ayarlar açılınca (önizleme için).
// Varsayılanlar (Literata, Scheherazade New) main.jsx'te her zaman yüklüdür.
const LOADERS = {
  lora: () => Promise.all([import('@fontsource-variable/lora'), import('@fontsource-variable/lora/wght-italic.css')]),
  sourceSerif: () =>
    Promise.all([
      import('@fontsource-variable/source-serif-4'),
      import('@fontsource-variable/source-serif-4/wght-italic.css'),
    ]),
  garamond: () =>
    Promise.all([import('@fontsource-variable/eb-garamond'), import('@fontsource-variable/eb-garamond/wght-italic.css')]),
  notoSans: () =>
    Promise.all([import('@fontsource-variable/noto-sans'), import('@fontsource-variable/noto-sans/wght-italic.css')]),
  amiri: () => Promise.all([import('@fontsource/amiri/arabic-400.css'), import('@fontsource/amiri/arabic-700.css')]),
  notoNaskh: () => import('@fontsource-variable/noto-naskh-arabic'),
  lateef: () => Promise.all([import('@fontsource/lateef/arabic-400.css'), import('@fontsource/lateef/arabic-700.css')]),
  markazi: () => import('@fontsource-variable/markazi-text'),
};

const done = new Map();
export function loadFontCss(id) {
  const fn = LOADERS[id];
  if (!fn) return Promise.resolve();
  if (!done.has(id)) done.set(id, fn().catch(() => done.delete(id)));
  return done.get(id);
}
export function loadAllFontCss() {
  return Promise.all(Object.keys(LOADERS).map(loadFontCss));
}
