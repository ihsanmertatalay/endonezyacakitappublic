import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, ExternalLink, Eye, LoaderCircle, Pencil, Upload } from 'lucide-react';
import { api, uploadFile } from '../lib/api.js';
import { fileSize, langLabel, pdfFileError, viewUrl } from '../lib/pdf.js';

// İndirme sayfasındaki (/indir) PDF'lerin listesi: yükleme, sıralama, yayına alma.
export default function DownloadList() {
  const navigate = useNavigate();
  const input = useRef(null);
  const [data, setData] = useState(null); // { maxMb, items }
  const [error, setError] = useState('');
  const [upload, setUpload] = useState(null); // { name, pct }

  const load = () => api.get('/api/admin/downloads').then(setData).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);
  const items = data?.items;

  // Dosya seçilince hemen yüklenir; ardından bilgilerin doldurulacağı sayfa açılır.
  const onPick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const problem = pdfFileError(file, data?.maxMb);
    if (problem) return setError(problem);
    setError('');
    setUpload({ name: file.name, pct: 0 });
    try {
      const d = await uploadFile('POST', '/api/admin/downloads', file, (p) =>
        setUpload({ name: file.name, pct: Math.round(p * 100) }),
      );
      navigate(`/admin/pdf/${d.id}?yeni=1`);
    } catch (err) {
      setError(err.message);
      setUpload(null);
    }
    return undefined;
  };

  // İki PDF'in sırasını değiştirir.
  const move = async (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const list = [...items];
    [list[i], list[j]] = [list[j], list[i]];
    setData({ ...data, items: list });
    try {
      await Promise.all(
        list.map((d, k) => (d.sort === (k + 1) * 10 ? null : api.put(`/api/admin/downloads/${d.id}`, { sort: (k + 1) * 10 }))),
      );
      await load();
    } catch (e) {
      setError(e.message);
      load();
    }
  };

  const togglePublished = async (d) => {
    try {
      await api.put(`/api/admin/downloads/${d.id}`, { published: !d.published });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>PDF'ler</h1>
          <p>
            Sitedeki “PDF indir” sayfasında gösterilen dosyalar.
            {items && items.length > 0 && (
              <>
                {' '}
                {items.length} PDF · toplam {items.reduce((n, d) => n + d.hits, 0)} indirme
              </>
            )}
          </p>
        </div>
        <div className="form-actions">
          <Link className="btn" to="/indir" target="_blank">
            <ExternalLink size={16} /> İndirme sayfası
          </Link>
          <button type="button" className="btn btn-primary" onClick={() => input.current?.click()} disabled={!data || !!upload}>
            <Upload size={17} /> PDF yükle
          </button>
          <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={onPick} />
        </div>
      </div>

      {upload && (
        <div className="notice upload-progress">
          <span>
            <LoaderCircle className="spin" size={16} /> “{upload.name}” yükleniyor… %{upload.pct}
          </span>
          <div className="bar">
            <i style={{ width: `${upload.pct}%` }} />
          </div>
        </div>
      )}
      {error && <p className="notice notice-error">{error}</p>}
      {!data && !error && (
        <div className="center-state">
          <LoaderCircle className="spin" size={28} />
        </div>
      )}
      {items && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 70 }}>Sıra</th>
                <th>PDF</th>
                <th style={{ width: 90 }}>Sayfa</th>
                <th style={{ width: 100 }}>Boyut</th>
                <th style={{ width: 100 }}>İndirme</th>
                <th style={{ width: 110 }}>Durum</th>
                <th style={{ width: 150 }} />
              </tr>
            </thead>
            <tbody>
              {items.map((d, i) => (
                <tr key={d.id}>
                  <td>
                    <div className="order-btns">
                      <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Yukarı taşı">
                        <ArrowUp size={15} />
                      </button>
                      <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Aşağı taşı">
                        <ArrowDown size={15} />
                      </button>
                    </div>
                  </td>
                  <td>
                    <Link className="book-cell" to={`/admin/pdf/${d.id}`}>
                      <i style={{ background: d.color }} />
                      <span>
                        <strong>{d.title}</strong>
                        <small>
                          {langLabel(d.lang)}
                          {d.book ? ` · kitap: ${d.book.title}` : ''}
                          {d.missing ? ' · DOSYA EKSİK' : ''}
                        </small>
                      </span>
                    </Link>
                  </td>
                  <td>{d.pages ?? '—'}</td>
                  <td>{fileSize(d.size)}</td>
                  <td>{d.hits}</td>
                  <td>
                    <button
                      type="button"
                      className={`badge badge-btn${d.published ? '' : ' badge-muted'}`}
                      onClick={() => togglePublished(d)}
                      title="Yayın durumunu değiştir"
                    >
                      {d.published ? 'Yayında' : 'Taslak'}
                    </button>
                  </td>
                  <td className="row-actions">
                    <Link className="btn btn-sm" to={`/admin/pdf/${d.id}`}>
                      <Pencil size={14} /> Düzenle
                    </Link>
                    <a className="icon-btn" href={viewUrl(d)} target="_blank" rel="noopener" title="PDF'i aç">
                      <Eye size={17} />
                    </a>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-note">
                    Henüz PDF yok. “PDF yükle” ile başlayın.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {data && <p className="hint table-hint">Bir dosya en fazla {data.maxMb} MB olabilir.</p>}
    </>
  );
}
