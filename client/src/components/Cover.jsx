// Kitap kapağı: yönetim panelinden resim yüklendiyse o, yoksa renkten üretilen kapak gösterilir.
// Endonezyaca arayüzde (lang = 'ind') kitabın Endonezyaca kapağı varsa o gösterilir.
//
// Resmin sunucuda birkaç genişlikte WebP kopyası vardır (book.cover.widths); tarayıcı, kapağın
// ekrandaki boyutuna ve ekran yoğunluğuna göre en uygun olanı kendisi indirir (srcset + sizes).

import { authorIn } from '../lib/i18n.js';

export const coverUrl = (cover, width) => `/api/kapak/${cover.key}-${width}.webp`;

// Kapağın ekranda kapladığı yaklaşık genişlik (tarayıcıya hangi kopyayı seçeceğini söyler)
const SIZES = {
  sm: '64px',
  md: '(max-width: 760px) 45vw, 190px',
  lg: '(max-width: 430px) 44vw, 190px',
};

export default function Cover({ book, size = 'md', lang = 'tr', sizes, eager = false }) {
  const title = lang === 'ind' && book.titleInd ? book.titleInd : book.title;
  const long = title.length > 22;
  const ind = lang === 'ind' && book.coverInd?.widths?.length ? book.coverInd : null;
  const img = ind || (book.cover?.widths?.length ? book.cover : null);
  const largest = img?.widths.at(-1);
  return (
    <div
      className={`cover cover-${size}${img ? ' has-img' : ''}`}
      style={{ '--c': book.color || '#0f6b5c' }}
      aria-hidden="true"
    >
      {img ? (
        <img
          src={coverUrl(img, img.widths.find((w) => w >= 320) ?? largest)}
          srcSet={img.widths.map((w) => `${coverUrl(img, w)} ${w}w`).join(', ')}
          sizes={sizes || SIZES[size] || SIZES.md}
          width={largest}
          height={Math.round(largest * 1.5)}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
        />
      ) : (
        <div className="cover-frame">
          <span className="cover-orn">❖</span>
          <span className={`cover-title${long ? ' is-long' : ''}`}>{title}</span>
          {book.author && <span className="cover-author">{authorIn(book, lang)}</span>}
        </div>
      )}
    </div>
  );
}
