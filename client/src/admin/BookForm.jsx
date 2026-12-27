import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { norm, slugify } from '../../../shared/normalize.js';
import Cover from '../components/Cover.jsx';
import CoverUpload from './CoverUpload.jsx';

export const PALETTE = [
  '#7a1f2b', '#0f5c4e', '#1f3f6e', '#6b3d12', '#4a2a6a', '#14575f',
  '#2f4a1e', '#5a1f45', '#253858', '#8a4b16', '#1b4965', '#3a3a3a',
];

const EMPTY = {
  title: '', titleInd: '', author: '', code: '', color: PALETTE[1],
  description: '', descriptionInd: '', published: true, group: 'kucuk',
};

// Kitap bilgileri formu: hem yeni kitap hem düzenleme için.
export default function BookForm({ book, onSaved, onDeleted }) {
  const isNew = !book;
  const [f, setF] = useState(() => (book ? { ...EMPTY, ...book } : EMPTY));
  const [codeTouched, setCodeTouched] = useState(!isNew);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const set = (patch) => {
    setF((cur) => ({ ...cur, ...patch }));
    setMsg(null);
  };
  const code = codeTouched ? f.code : slugify(f.title);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const body = { ...f, code };
      const saved = isNew
        ? await api.post('/api/admin/books', body)
        : await api.put(`/api/admin/books/${book.id}`, body);
      setMsg({ ok: true, text: 'Kaydedildi.' });
      onSaved?.(saved);
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const answer = window.prompt(
      `"${book.title}" kitabı, bütün sayfaları ve çevirileriyle birlikte kalıcı olarak silinecek.\n\nOnaylamak için kitabın adres kodunu yazın: ${book.code}`,
    );
    if (answer == null) return;
    if (answer.trim() !== book.code) {
      setMsg({ ok: false, text: 'Adres kodu eşleşmedi; kitap silinmedi.' });
      return;
    }
    try {
      await api.del(`/api/admin/books/${book.id}`);
      onDeleted?.();
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    }
  };

  return (
    <form className="book-form" onSubmit={submit}>
      <div className="book-form-fields">
        <div className="field-row">
          <label className="field">
            <span>Kitap adı (Türkçe) *</span>
            <input value={f.title} onChange={(e) => set({ title: e.target.value })} required autoFocus={isNew} />
          </label>
          <label className="field">
            <span>Kitap adı (Endonezyaca)</span>
            <input value={f.titleInd} onChange={(e) => set({ titleInd: e.target.value })} lang="id" />
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            <span>Yazar</span>
            <input value={f.author} onChange={(e) => set({ author: e.target.value })} />
          </label>
          <label className="field">
            <span>Adres kodu</span>
            <input
              value={code}
              onChange={(e) => {
                setCodeTouched(true);
                set({ code: norm(e.target.value).replace(/[^a-z0-9-]+/g, '-').replace(/^-+/, '') });
              }}
              placeholder="ornek-kitap"
              required
            />
            <small>Okuma adresi: /oku/{code || '…'}</small>
          </label>
        </div>
        <label className="field">
          <span>Açıklama (Türkçe)</span>
          <textarea rows={3} value={f.description} onChange={(e) => set({ description: e.target.value })} />
        </label>
        <label className="field">
          <span>Açıklama (Endonezyaca)</span>
          <textarea rows={3} value={f.descriptionInd} onChange={(e) => set({ descriptionInd: e.target.value })} lang="id" />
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
        {isNew ? (
          <p className="hint">Kapak resmini, kitabı oluşturduktan sonra “Kitap bilgileri” sekmesinden ekleyebilirsiniz.</p>
        ) : (
          <>
            <CoverUpload
              cover={f.cover}
              url={`/api/admin/books/${book.id}/cover`}
              onChange={(saved) => {
                // Resim hemen kaydedilir; formdaki diğer (kaydedilmemiş) değişiklikler korunur.
                setF((cur) => ({ ...cur, cover: saved.cover }));
                onSaved?.(saved);
              }}
            />
            <CoverUpload
              label="Endonezyaca kapak resmi"
              note="Sitenin dili Endonezyaca iken gösterilir; yoksa yukarıdaki kapak kullanılır."
              cover={f.coverInd}
              url={`/api/admin/books/${book.id}/cover-ind`}
              onChange={(saved) => {
                setF((cur) => ({ ...cur, coverInd: saved.coverInd }));
                onSaved?.(saved);
              }}
            />
          </>
        )}
        <div className="field">
          <span>Kitaplıkta gösterileceği bölüm</span>
          <div className="seg">
            {[
              { id: 'buyuk', label: 'Büyük Kitaplar' },
              { id: 'kucuk', label: 'Küçük Kitaplar' },
            ].map((g) => (
              <button
                key={g.id}
                type="button"
                className={f.group === g.id ? 'is-on' : ''}
                aria-pressed={f.group === g.id}
                onClick={() => set({ group: g.id })}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>
        <label className="set-check">
          <input type="checkbox" checked={f.published} onChange={(e) => set({ published: e.target.checked })} />
          Yayında (kapalıysa kitap yalnızca yönetim panelinden görülür)
        </label>

        {msg && <p className={`notice ${msg.ok ? 'notice-ok' : 'notice-error'}`}>{msg.text}</p>}
        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            <Save size={17} /> {isNew ? 'Kitabı oluştur' : 'Kaydet'}
          </button>
          {!isNew && (
            <button type="button" className="btn btn-danger" onClick={remove}>
              <Trash2 size={16} /> Kitabı sil
            </button>
          )}
        </div>
      </div>
      <div className="book-form-preview">
        <Cover book={{ ...f, title: f.title || 'Kitap adı' }} sizes="220px" />
        {f.coverInd && (
          <>
            <small className="muted-line">Endonezyaca arayüzde:</small>
            <Cover book={{ ...f, title: f.titleInd || f.title || 'Kitap adı' }} lang="ind" sizes="220px" />
          </>
        )}
      </div>
    </form>
  );
}

export function BookNew() {
  const navigate = useNavigate();
  return (
    <>
      <div className="admin-head">
        <div>
          <Link className="back-link" to="/admin">
            <ArrowLeft size={15} /> Kitaplar
          </Link>
          <h1>Yeni kitap</h1>
          <p>Önce kitabın bilgilerini girin; sayfaları sonraki adımda elle ekleyebilir ya da dosyadan aktarabilirsiniz.</p>
        </div>
      </div>
      <BookForm onSaved={(b) => navigate(`/admin/kitap/${b.id}?sekme=aktar`, { replace: true })} />
    </>
  );
}
