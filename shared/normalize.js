// Arama için metin sadeleştirme. Sunucu ve arayüz aynı dosyayı kullanır.
// ÖNEMLİ: çıktı, girdiyle aynı uzunluktadır (her UTF-16 birimi tek birime çevrilir);
// böylece sadeleştirilmiş metindeki konum, asıl metindeki konumla aynıdır.

const MAP = {
  İ: 'i', I: 'i', ı: 'i', Î: 'i', î: 'i',
  Ş: 's', ş: 's', Ğ: 'g', ğ: 'g',
  Ü: 'u', ü: 'u', Û: 'u', û: 'u',
  Ö: 'o', ö: 'o', Ô: 'o', ô: 'o',
  Ç: 'c', ç: 'c',
  Â: 'a', â: 'a', Ä: 'a', ä: 'a',
  Ê: 'e', ê: 'e',
  Ň: 'n', ň: 'n', Ý: 'y', ý: 'y', Ž: 'z', ž: 'z',
  '’': "'", '‘': "'", '`': "'", 'ʼ': "'", '´': "'",
  '“': '"', '”': '"', '«': '"', '»': '"',
  '\n': ' ', '\t': ' ', ' ': ' ',
};

export function norm(s) {
  if (!s) return '';
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const m = MAP[ch];
    if (m !== undefined) out += m;
    else {
      const c = ch.charCodeAt(0);
      if (c >= 65 && c <= 90) out += String.fromCharCode(c + 32);
      else out += ch;
    }
  }
  return out;
}

// Aranacak kadar uzun mu
export const longEnough = (q) => q.length >= 2;

// Başlıktan adres kodu üretir: "Hutbe-i Şamiye" -> "hutbe-i-samiye"
export function slugify(s) {
  return norm(String(s || ''))
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}
