// Site logosu: yıldız rozetinin içinde açık kitap ve ışık. client/public/logo.webp, marka/uret.mjs ile üretilir.
export default function Logo({ height = 44, className = 'brand-logo', alt = '' }) {
  return <img className={className} src="/logo.webp" alt={alt} width={height} height={height} decoding="async" />;
}
