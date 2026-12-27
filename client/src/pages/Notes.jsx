// Belliklerim (/bellikler): bütün kitaplardaki yer imleri, işaretler ve notlar.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, NotebookPen, Share2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { getSettings, saveEdition } from '../lib/store.js';
import { titleIn, useT } from '../lib/i18n.js';
import { exportText, removeNotes, restoreNote, useNotes } from '../lib/notes.js';
import { shareText } from '../lib/share.js';
import SiteHeader from '../components/SiteHeader.jsx';
import { NoteList, NoteSheet, ShareSheet } from '../components/NoteSheets.jsx';

const FILTERS = [
  { id: 'all', key: 'all' },
  { id: 'bm', key: 'bookmarks' },
  { id: 'hl', key: 'highlights' },
];

export default function Notes() {
  const t = useT();
  const navigate = useNavigate();
  const notes = useNotes();
  const [books, setBooks] = useState([]);
  const [filter, setFilter] = useState('all');
  const [edit, setEdit] = useState(null);
  const [quote, setQuote] = useState(null);
  const [toast, setToast] = useState(null); // { text, undo }
  const timer = useRef(0);

  useEffect(() => {
    api.get('/api/books').then(setBooks).catch(() => {});
    return () => clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    document.title = `${t('tabNotes')} · ${t('brand')}`;
  }, [t]);

  const titleOf = (code) => {
    const b = books.find((x) => x.code === code);
    return b ? titleIn(b, t.lang) : code;
  };
  // Kitaplar en son not alınana göre, kitabın içi sayfa sırasıyla
  const groups = useMemo(() => {
    const map = new Map();
    for (const x of notes) {
      if (filter !== 'all' && x.type !== filter) continue;
      if (!map.has(x.code)) map.set(x.code, { code: x.code, ts: 0, items: [] });
      const g = map.get(x.code);
      g.items.push(x);
      g.ts = Math.max(g.ts, x.ts);
    }
    const list = [...map.values()].sort((a, b) => b.ts - a.ts);
    for (const g of list) g.items.sort((a, b) => a.page - b.page || a.ts - b.ts);
    return list;
  }, [notes, filter]);

  const say = (text, undo) => {
    setToast({ text, undo });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), undo ? 5000 : 2600);
  };
  const removed = (item) => say(t('removed'), () => restoreNote(item));
  const open = (x) => {
    if (x.ed != null) saveEdition(x.code, x.ed);
    const dual = getSettings().mode === 'dual';
    navigate(`/oku/${x.code}/${x.page}${x.lang && !dual ? `?dil=${x.lang}` : ''}`, {
      state: x.type === 'hl' ? { note: x.id, page: x.page } : { anchor: x.anchor, page: x.page },
    });
  };

  return (
    <div className="site">
      <SiteHeader />
      <main className="wrap site-main notes-page">
        <div className="page-head">
          <Link className="icon-btn" to="/" title={t('backToLibrary')} aria-label={t('backToLibrary')}>
            <ArrowLeft size={21} />
          </Link>
          <h1>{t('tabNotes')}</h1>
          {notes.length > 0 && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={async () => {
                const r = await shareText(exportText(groups.flatMap((g) => g.items), titleOf, t));
                if (r === 'copied') say(t('copied'));
                if (r === 'failed') say(t('shareFailed'));
              }}
            >
              <Share2 size={15} /> {t('shareAll')}
            </button>
          )}
        </div>
        {notes.length > 0 ? (
          <>
            <div className="seg">
              {FILTERS.map((f) => (
                <button key={f.id} type="button" className={filter === f.id ? 'is-on' : ''} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                  {t(f.key)}
                </button>
              ))}
            </div>
            {groups.map((g) => (
              <section key={g.code} className="note-group">
                <h2>
                  {titleOf(g.code)} <small>{g.items.length}</small>
                </h2>
                <NoteList
                  items={g.items}
                  onOpen={open}
                  onEdit={(x) => setEdit(x.id)}
                  onRemove={(x) => {
                    removeNotes([x.id]);
                    removed(x);
                  }}
                />
              </section>
            ))}
            <p className="page-foot">{t('notesPrivate')}</p>
          </>
        ) : (
          <div className="empty-state">
            <NotebookPen size={38} strokeWidth={1.5} />
            <h2>{t('notesEmptyTitle')}</h2>
            <p>{t('notesEmpty')}</p>
          </div>
        )}
      </main>
      {edit && (
        <NoteSheet
          id={edit}
          onClose={() => setEdit(null)}
          onRemoved={removed}
          onShare={(x) => setQuote({ text: x.text, code: x.code, page: x.page, title: titleOf(x.code) })}
        />
      )}
      {quote && <ShareSheet quote={quote} onClose={() => setQuote(null)} onToast={say} />}
      {toast && (
        <div className="toast toast-site" role="status">
          {toast.text}
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo();
                setToast(null);
              }}
            >
              {t('undo')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
