import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, LoaderCircle } from 'lucide-react';
import { api } from '../lib/api.js';
import BookForm from './BookForm.jsx';
import PagesTab from './PagesTab.jsx';
import TocTab from './TocTab.jsx';
import TransferTab from './TransferTab.jsx';
import EditionsTab from './EditionsTab.jsx';

const TABS = [
  { id: 'sayfalar', label: 'Sayfalar ve çeviri' },
  { id: 'nushalar', label: 'Çeviri nüshaları' },
  { id: 'aktar', label: 'Toplu içe / dışa aktar' },
  { id: 'icindekiler', label: 'İçindekiler' },
  { id: 'bilgi', label: 'Kitap bilgileri' },
];

export default function BookEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const tab = TABS.some((t) => t.id === sp.get('sekme')) ? sp.get('sekme') : 'sayfalar';
  const [book, setBook] = useState(null);
  const [error, setError] = useState('');

  const reload = useCallback(
    () => api.get(`/api/admin/books/${id}`).then(setBook).catch((e) => setError(e.message)),
    [id],
  );
  useEffect(() => {
    setBook(null);
    setError('');
    reload();
  }, [reload]);

  if (error) return <p className="notice notice-error">{error}</p>;
  if (!book) {
    return (
      <div className="center-state">
        <LoaderCircle className="spin" size={28} />
      </div>
    );
  }

  const pct = book.pageCount ? Math.floor((book.indCount / book.pageCount) * 100) : 0;
  return (
    <>
      <div className="admin-head">
        <div>
          <Link className="back-link" to="/admin">
            <ArrowLeft size={15} /> Kitaplar
          </Link>
          <h1>
            {book.title}
            {!book.published && <span className="badge badge-muted">Taslak</span>}
          </h1>
          <p>
            {book.pageCount} sayfa · Endonezyaca çeviri: {book.indCount} sayfa (%{pct})
          </p>
        </div>
        <Link className="btn" to={`/oku/${book.code}`} target="_blank">
          <ExternalLink size={16} /> Sitede gör
        </Link>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={tab === t.id ? 'is-on' : ''}
            onClick={() => setSp(t.id === 'sayfalar' ? {} : { sekme: t.id })}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'sayfalar' && <PagesTab book={book} onChanged={reload} />}
      {tab === 'nushalar' && <EditionsTab book={book} onChanged={reload} />}
      {tab === 'aktar' && <TransferTab book={book} onChanged={reload} />}
      {tab === 'icindekiler' && <TocTab book={book} />}
      {tab === 'bilgi' && <BookForm key={book.id} book={book} onSaved={setBook} onDeleted={() => navigate('/admin')} />}
    </>
  );
}
