// İndirilebilir PDF'ler için ortak küçük yardımcılar.
export const PDF_LANGS = [
  { id: 'ind', label: 'Endonezyaca' },
  { id: 'tr', label: 'Türkçe' },
  { id: 'iki', label: 'Türkçe · Endonezyaca' },
];

export const langLabel = (id) => (PDF_LANGS.find((l) => l.id === id) || PDF_LANGS[0]).label;

// 3409644 -> "3,3 MB"
export function fileSize(bytes, lang = 'tr') {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toLocaleString(lang === 'ind' ? 'id' : 'tr-TR', { maximumFractionDigits: 1 })} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// Tarayıcıda açma adresi (indirme sayılmaz)
export const viewUrl = (d) => `${d.url}?goster=1`;

// Yüklenecek dosya uygun değilse hata metni, uygunsa boş metin döner.
export function pdfFileError(file, maxMb) {
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') return 'Lütfen bir PDF dosyası seçin.';
  if (maxMb && file.size > maxMb * 1024 * 1024) {
    return `Dosya çok büyük (${fileSize(file.size)}). En fazla ${maxMb} MB yüklenebilir.`;
  }
  return '';
}
