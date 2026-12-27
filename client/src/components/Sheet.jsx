// Ekranın altından açılan pencere (geniş ekranda ortada durur). Arkaya dokununca, Esc ya da geri tuşuyla kapanır.
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useT } from '../lib/i18n.js';

export default function Sheet({ title, onClose, children }) {
  const t = useT();
  const ref = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation(); // altta açık panel varsa o kapanmasın
      close.current();
    };
    document.addEventListener('keydown', onKey, true);
    // Ekran klavyesi pencerenin üstüne binmesin
    const vv = window.visualViewport;
    const fit = () => {
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      ref.current?.style.setProperty('--kb', `${Math.round(kb)}px`);
      ref.current?.style.setProperty('--vh', `${Math.round(vv.height)}px`);
    };
    if (vv) {
      fit();
      vv.addEventListener('resize', fit);
      vv.addEventListener('scroll', fit);
    }
    return () => {
      document.removeEventListener('keydown', onKey, true);
      vv?.removeEventListener('resize', fit);
      vv?.removeEventListener('scroll', fit);
    };
  }, []);

  return createPortal(
    <div className="sheet-root" ref={ref}>
      <div className="sheet-backdrop" onClick={onClose} />
      <section className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('close')}>
            <X size={20} />
          </button>
        </header>
        {children}
      </section>
    </div>,
    document.body,
  );
}
