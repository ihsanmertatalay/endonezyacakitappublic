// Seçim çubuğu, not penceresi ve paylaşma penceresi (okuyucu ve "Belliklerim" sayfası kullanır).
import { useEffect, useRef, useState } from 'react';
import { Copy, Image, NotebookPen, Share2, TextQuote, Trash2 } from 'lucide-react';
import { useT } from '../lib/i18n.js';
import { HL_COLORS, getNote, removeNotes, updateNote } from '../lib/notes.js';
import { CARD_STYLES, quoteCard, quoteText, shareImage, shareText } from '../lib/share.js';
import Sheet from './Sheet.jsx';

const COLOR_KEYS = { yellow: 'hlYellow', green: 'hlGreen', blue: 'hlBlue', pink: 'hlPink' };

function Colors({ value, onPick }) {
  const t = useT();
  return HL_COLORS.map((c) => (
    <button
      key={c}
      type="button"
      className={`hl-dot hl-dot-${c}${value === c ? ' is-on' : ''}`}
      aria-label={t(COLOR_KEYS[c])}
      title={t(COLOR_KEYS[c])}
      aria-pressed={value === undefined ? undefined : value === c}
      onClick={() => onPick(c)}
    />
  ));
}

// Metin seçilince altta çıkan çubuk. Düğmeye basmak seçimi bozmasın diye pointerdown engellenir.
export function SelectionBar({ onColor, onNote, onCopy, onShare }) {
  const t = useT();
  const keep = (e) => e.preventDefault();
  return (
    <div className="sel-bar" role="toolbar" onPointerDown={keep} onMouseDown={keep}>
      <Colors onPick={onColor} />
      <i className="sel-sep" />
      <button type="button" onClick={onNote}>
        <NotebookPen size={19} />
        <span>{t('note')}</span>
      </button>
      <button type="button" onClick={onCopy}>
        <Copy size={19} />
        <span>{t('copy')}</span>
      </button>
      <button type="button" onClick={onShare}>
        <Share2 size={19} />
        <span>{t('share')}</span>
      </button>
    </div>
  );
}

// İşaretin rengi ve notu. Yazılan not pencere nasıl kapanırsa kapansın kaydedilir.
export function NoteSheet({ id, focus = false, onClose, onShare, onRemoved }) {
  const t = useT();
  const [item] = useState(() => getNote(id));
  const [color, setColor] = useState(item?.color);
  const [text, setText] = useState(item?.note || '');
  const inputRef = useRef(null);
  useEffect(() => {
    if (focus) inputRef.current?.focus({ preventScroll: true });
  }, [focus]);
  if (!item) return null;

  const save = () => {
    const note = text.trim();
    if (note !== (item.note || '') || color !== item.color) updateNote(id, { note, color });
  };
  const close = () => {
    save();
    onClose();
  };
  return (
    <Sheet title={item.note ? t('editNote') : t('addNote')} onClose={close}>
      <div className="sheet-body">
        <blockquote className={`note-quote hl-line-${color}`}>{item.text}</blockquote>
        <div className="note-colors">
          <Colors value={color} onPick={setColor} />
        </div>
        <textarea
          ref={inputRef}
          className="note-input"
          rows={4}
          value={text}
          placeholder={t('notePlaceholder')}
          aria-label={t('note')}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <footer className="sheet-foot">
        <button
          type="button"
          className="btn btn-ghost btn-danger"
          onClick={() => {
            const last = getNote(id);
            removeNotes([id]);
            onClose();
            onRemoved?.(last);
          }}
        >
          <Trash2 size={17} /> {t('remove')}
        </button>
        <span className="sheet-gap" />
        <button
          type="button"
          className="btn"
          onClick={() => {
            close();
            onShare(item);
          }}
        >
          <Share2 size={17} /> {t('share')}
        </button>
        <button type="button" className="btn btn-primary" onClick={close}>
          {t('done')}
        </button>
      </footer>
    </Sheet>
  );
}

// Alıntıyı yazı ya da resim olarak paylaşma. quote: { text, title, page, code }
export function ShareSheet({ quote, onClose, onToast }) {
  const t = useT();
  const [style, setStyle] = useState('cream');
  const [card, setCard] = useState(null); // { canvas, url }
  const pageLabel = t('pageN', { n: quote.page });

  useEffect(() => {
    let dead = false;
    quoteCard({ text: quote.text, title: quote.title, pageLabel, style }).then((canvas) => {
      if (!dead) setCard({ canvas, url: canvas.toDataURL('image/png') });
    });
    return () => {
      dead = true;
    };
  }, [quote, pageLabel, style]);

  const say = (r) => {
    if (r === 'cancelled') return;
    onClose();
    if (r === 'copied') onToast(t('copied'));
    else if (r === 'saved') onToast(t('imageSaved'));
    else if (r === 'failed') onToast(t('shareFailed'));
  };
  return (
    <Sheet title={t('share')} onClose={onClose}>
      <div className="sheet-body">
        <div className="card-preview">{card && <img src={card.url} alt={quote.text} />}</div>
        <div className="card-styles" role="group" aria-label={t('cardStyle')}>
          {CARD_STYLES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={style === c.id ? 'is-on' : ''}
              style={{ background: c.bg, color: c.line }}
              aria-pressed={style === c.id}
              onClick={() => setStyle(c.id)}
            >
              ❖
            </button>
          ))}
        </div>
      </div>
      <footer className="sheet-foot sheet-foot-even">
        <button type="button" className="btn" onClick={() => shareText(quoteText({ ...quote, pageLabel })).then(say)}>
          <TextQuote size={17} /> {t('shareAsText')}
        </button>
        <button type="button" className="btn btn-primary" disabled={!card} onClick={() => shareImage(card.canvas).then(say)}>
          <Image size={17} /> {t('shareAsImage')}
        </button>
      </footer>
    </Sheet>
  );
}

// Yer imi / işaret listesi
export function NoteList({ items, onOpen, onEdit, onRemove }) {
  const t = useT();
  return (
    <ul className="note-list">
      {items.map((x) => (
        <li key={x.id} className={x.type === 'hl' ? `hl-line-${x.color}` : 'is-bm'}>
          <button type="button" className="note-open" onClick={() => onOpen(x)}>
            <span className="note-page">{t('pageN', { n: x.page })}</span>
            {x.text && <span className="note-text">{x.text}</span>}
            {x.note && <span className="note-note">{x.note}</span>}
          </button>
          {x.type === 'hl' ? (
            <button type="button" className="icon-btn" aria-label={t('editNote')} title={t('editNote')} onClick={() => onEdit(x)}>
              <NotebookPen size={18} />
            </button>
          ) : (
            <button type="button" className="icon-btn" aria-label={t('bookmarkRemove')} title={t('bookmarkRemove')} onClick={() => onRemove(x)}>
              <Trash2 size={18} />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
