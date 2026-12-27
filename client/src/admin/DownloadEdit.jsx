import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Eye, FileText, LoaderCircle, RefreshCw, Save, Trash2 } from 'lucide-react';
import { api, uploadFile } from '../lib/api.js';
import { PDF_LANGS, fileSize, pdfFileError, viewUrl } from '../lib/pdf.js';
import Cover from '../components/Cover.jsx';
import { PALETTE } from './BookForm.jsx';
import CoverUpload from './CoverUpload.jsx';

function DownloadForm({ item, books, isNew, maxMb, onSaved, onDeleted }) {
  const input = useRef(null);
  const [info, setInfo] = useState(item); // sunucudaki son hâl (dosya bilgileri için)
  const [f, setF] = useState(() => ({
    title: item.title,
    titleInd: item.titleInd,
    author: item.author,
    description: item.description,
    descriptionInd: item.descriptionInd || '',
    lang: item.lang,
    pages: item.pages ?? '',
    bookId: item.bookId ?? '',
    color: item.color,
    // Yeni yüklenen PDF taslaktır; bilgileri kaydedilince yayına alınır.
    published: isNew ? true : item.published,
  }));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [upload, setUpload] = useState(null); // dosya değiştirilirken yüzde

  const set = (patch) => {
    setF((cur) => ({ ...cur, ...patch }));
    setMsg(null);
  };

  // Kitap seçilince kapak rengi (ve boşsa yazar) kitaptan alınır.
  const pickBook = (value) => {
    const book = books.find((b) => String(b.id) === value);
    set({
      bookId: value === '' ? '' : Number(value),
      ...(book ? { color: book.color, author: f.author || book.author } : {}),
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const saved = await api.put(`/api/admin/downloads/${item.id}`, {
        ...f,
        pages: f.pages === '' ? null : Number(f.pages),
        bookId: f.bookId === '' ? null : f.bookId,
      });
      setInfo(saved);
      setMsg({ ok: true, text: 'Kaydedildi.' });
      onSaved?.(saved);
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const replaceFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const problem = pdfFileError(file, maxMb);
    if (problem) return setMsg({ ok: false, text: problem });
    setMsg(null);
    setUpload(0);
    try {
      const d = await uploadFile('PUT', `/api/admin/downloads/${item.id}/file`, file, (p) => setUpload(Math.round(p * 100)));
      setInfo(d);
      setF((cur) => ({ ...cur, pages: d.pages ?? '' }));
      setMsg({ ok: true, text: 'Dosya değiştirildi.' });
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setUpload(null);
    }
    return undefined;
  };

  const remove = async () => {
    if (!window.confirm(`"${item.title}" PDF'i indirme sayfasından ve sunucudan kalıcı olarak silinecek. Devam edilsin mi?`)) return;
    try {
      await api.del(`/api/admin/downloads/${item.id}`);
      onDeleted?.();
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    }
  };

  return (
    <form className="book-form" onSubmit={submit}>
      <div className="book-form-fields">
        {isNew && (
          <p className="notice notice-ok">Dosya yüklendi. Bilgileri kontrol edip kaydedin; kaydedince indirme sayfasında görünür.</p>
        )}
        <div className="file-row">
          <FileText size={26} />
          <div className="file-row-info">
            <strong>{info.name}</strong>
            <small>
              {fileSize(info.size)}
              {info.pages ? ` · ${info.pages} sayfa` : ''} · {info.hits} indirme
              {info.fromFolder ? ` · pdf_kitaplar/${info.fromFolder}` : ''}
            </small>
            {info.missing && <small className="file-missing">Dosya sunucuda bulunamadı; yeniden yükleyin.</small>}
            {upload != null && (
              <div className="bar">
                <i style={{ width: `${upload}%` }} />
              </div>
            )}
          </div>
          <a className="btn btn-sm" href={viewUrl(info)} target="_blank" rel="noopener">
            <Eye size={15} /> Aç
          </a>
          <button type="button" className="btn btn-sm" onClick={() => input.current?.click()} disabled={upload != null}>
            {upload != null ? <LoaderCircle className="spin" size={15} /> : <RefreshCw size={15} />}
            {upload != null ? `%${upload}` : 'Dosyayı değiştir'}
          </button>
          <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={replaceFile} />
        </div>

        <div className="field-row">
          <label className="field">
            <span>Başlık *</span>
            <input value={f.title} onChange={(e) => set({ title: e.target.value })} required autoFocus={isNew} />
          </label>
          <label className="field">
            <span>Başlık (Endonezyaca)</span>
            <input value={f.titleInd} onChange={(e) => set({ titleInd: e.target.value })} lang="id" />
            <small>Site Endonezyaca açıkken başlık olarak bu gösterilir.</small>
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            <span>Yazar</span>
            <input value={f.author} onChange={(e) => set({ author: e.target.value })} />
          </label>
          <label className="field">
            <span>Sayfa sayısı</span>
            <input
              type="number"
              min={1}
              value={f.pages}
              onChange={(e) => set({ pages: e.target.value })}
              placeholder="Dosyadan okunamadı"
            />
            <small>Dosyadan kendiliğinden okunur; yanlışsa düzeltebilirsiniz.</small>
          </label>
        </div>
        <div className="field">
          <span>PDF'in dili</span>
          <div className="seg">
            {PDF_LANGS.map((l) => (
              <button
                key={l.id}
                type="button"
                className={f.lang === l.id ? 'is-on' : ''}
                aria-pressed={f.lang === l.id}
                onClick={() => set({ lang: l.id })}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>Açıklama (Türkçe)</span>
          <textarea rows={3} value={f.description} onChange={(e) => set({ description: e.target.value })} />
        </label>
        <label className="field">
          <span>Açıklama (Endonezyaca)</span>
          <textarea rows={3} value={f.descriptionInd} onChange={(e) => set({ descriptionInd: e.target.value })} lang="id" />
          <small>Site Endonezyaca açıkken bu gösterilir; boşsa Türkçesi gösterilir.</small>
        </label>
        <label className="field">
          <span>Sitedeki kitap</span>
          <select value={f.bookId} onChange={(e) => pickBook(e.target.value)}>
            <option value="">— Bağlı kitap yok —</option>
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
          <small>Seçilirse indirme sayfasında “Sitede oku”, kitabın sayfasında “PDF indir” düğmesi çıkar.</small>
        </label>
        <div className="field">
          <span>Kapak rengi</span>
          <div className="palette">
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                className={f.color === c ? 'is-on' : ''}
                style={{ background: c }}
                aria-label={c}
                onClick={() => set({ color: c })}
              />
            ))}
            <input type="color" value={f.color} onChange={(e) => set({ color: e.target.value })} title="Özel renk" />
          </div>
        </div>
        <CoverUpload cover={info.cover} own={info.ownCover} url={`/api/admin/downloads/${item.id}/cover`} onChange={setInfo} />
        <label className="set-check">
          <input type="checkbox" checked={f.published} onChange={(e) => set({ published: e.target.checked })} />
          Yayında (kapalıysa PDF indirme sayfasında görünmez)
        </label>

        {msg && <p className={`notice ${msg.ok ? 'notice-ok' : 'notice-error'}`}>{msg.text}</p>}
        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            <Save size={17} /> {isNew ? 'Kaydet ve yayınla' : 'Kaydet'}
          </button>
          <button type="button" className="btn btn-danger" onClick={remove}>
            <Trash2 size={16} /> PDF'i sil
          </button>
        </div>
      </div>
      <div className="book-form-preview">
        <div className="dl-cover">
          <Cover book={{ title: f.title || 'Başlık', author: f.author, color: f.color, cover: info.cover }} sizes="220px" />
          <span className="dl-ribbon">PDF</span>
        </div>
      </div>
    </form>
  );
}

export default function DownloadEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const isNew = sp.get('yeni') === '1';
  const [item, setItem] = useState(null);
  const [books, setBooks] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    setItem(null);
    setError('');
    api.get(`/api/admin/downloads/${id}`).then(setItem).catch((e) => setError(e.message));
    api.get('/api/admin/books').then(setBooks).catch(() => {});
  }, [id]);

  if (error) return <p className="notice notice-error">{error}</p>;
  if (!item) {
    return (
      <div className="center-state">
        <LoaderCircle className="spin" size={28} />
      </div>
    );
  }

  return (
    <>
      <div className="admin-head">
        <div>
          <Link className="back-link" to="/admin/pdf">
            <ArrowLeft size={15} /> PDF'ler
          </Link>
          <h1>
            {isNew ? 'Yeni PDF' : item.title}
            {!isNew && !item.published && <span className="badge badge-muted">Taslak</span>}
          </h1>
        </div>
        <Link className="btn" to="/indir" target="_blank">
          <ExternalLink size={16} /> İndirme sayfası
        </Link>
      </div>
      <DownloadForm
        key={item.id}
        item={item}
        books={books}
        isNew={isNew}
        maxMb={item.maxMb}
        // Yeni PDF kaydedilince listeye dönülür; düzenlemede sayfada kalınır.
        onSaved={(saved) => (isNew ? navigate('/admin/pdf') : setItem({ ...saved, maxMb: item.maxMb }))}
        onDeleted={() => navigate('/admin/pdf')}
      />
    </>
  );
}
