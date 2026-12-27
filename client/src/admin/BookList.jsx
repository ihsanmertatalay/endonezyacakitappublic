import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Eye, FolderInput, LoaderCircle, Pencil, Plus, X } from 'lucide-react';
import { api } from '../lib/api.js';

export default function BookList() {
  const [books, setBooks] = useState(null);
  const [error, setError] = useState('');
  const [folder, setFolder] = useState(null); // çeviri klasörü aktarımının sonucu
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/api/admin/books').then(setBooks).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  // İki kitabın sırasını değiştirir.
  const move = async (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= books.length) return;
    const list = [...books];
    [list[i], list[j]] = [list[j], list[i]];
    setBooks(list);
    try {
      // Sıra numaralarını baştan, 10'ar aralıkla ver.
      await Promise.all(
        list.map((b, k) => (b.sort === (k + 1) * 10 ? null : api.put(`/api/admin/books/${b.id}`, { sort: (k + 1) * 10 }))),
      );
      await load();
    } catch (e) {
      setError(e.message);
      load();
    }
  };

  // endonezyaca_ceviri/ klasöründeki sayfa dosyalarını çeviri olarak aktarır.
  const importFolder = async (overwrite = false) => {
    if (overwrite && !window.confirm('Veritabanındaki çevirisi dosyadakinden farklı olan sayfaların üzerine dosyadaki metin yazılacak. Panelden yaptığınız düzeltmeler varsa kaybolur. Devam edilsin mi?')) return;
    setBusy(true);
    setError('');
    try {
      setFolder(await api.post('/api/admin/import-folder', { overwrite }));
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const togglePublished = async (b) => {
    try {
      await api.put(`/api/admin/books/${b.id}`, { published: !b.published });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Kitaplar</h1>
          {books && (
            <p>
              {books.length} kitap · {books.reduce((n, b) => n + b.pageCount, 0)} sayfa ·{' '}
              {books.reduce((n, b) => n + b.indCount, 0)} sayfa Endonezyaca çeviri
            </p>
          )}
        </div>
        <div className="form-actions">
          <button type="button" className="btn" onClick={() => importFolder(false)} disabled={busy} title="endonezyaca_ceviri klasöründeki sayfa dosyalarını çeviri olarak aktarır">
            {busy ? <LoaderCircle className="spin" size={17} /> : <FolderInput size={17} />} Çeviri klasöründen aktar
          </button>
          <Link className="btn btn-primary" to="/admin/kitap/yeni">
            <Plus size={18} /> Yeni kitap
          </Link>
        </div>
      </div>
      {folder && (
        <div className="notice folder-result">
          <button type="button" className="icon-btn" onClick={() => setFolder(null)} aria-label="Kapat">
            <X size={18} />
          </button>
          {!folder.exists ? (
            <p>
              Çeviri klasörü bulunamadı: <code>{folder.dir}</code>
            </p>
          ) : (
            <>
              <p>
                <b>Çeviri klasörü tarandı.</b> Yalnızca çevirisi boş olan sayfalar dolduruldu.
              </p>
              <ul className="stat-list">
                {folder.books.map((b) => (
                  <li key={b.folder}>
                    <b>{b.title || b.folder}</b>:{' '}
                    {!b.title
                      ? `“${b.code}” kodlu kitap yok, ${b.files} dosya atlandı`
                      : [
                          b.filled && `${b.filled} sayfa eklendi`,
                          b.updated && `${b.updated} sayfa güncellendi`,
                          b.unchanged && `${b.unchanged} sayfa zaten aynı`,
                          b.differs && `${b.differs} sayfa veritabanındakinden farklı (dokunulmadı)`,
                          b.noPage && `${b.noPage} dosyanın kitapta sayfası yok`,
                          b.empty && `${b.empty} boş dosya`,
                          b.missingTags && `${b.missingTags} sayfada karşılığı olmayan ⟦A#⟧ etiketi`,
                          b.unaligned && `${b.unaligned} sayfada paragraf sayısı farklı`,
                        ]
                          .filter(Boolean)
                          .join(', ') || 'değişiklik yok'}
                  </li>
                ))}
                {!folder.books.length && <li>Klasörde aktarılacak çeviri dosyası bulunamadı.</li>}
                {folder.titles?.exists && (folder.titles.books > 0 || folder.titles.toc > 0) && (
                  <li>
                    <b>Endonezyaca adlar</b>: {folder.titles.books} kitap adı, {folder.titles.toc} fihrist başlığı eklendi
                  </li>
                )}
              </ul>
              {folder.books.some((b) => b.differs) && (
                <button type="button" className="btn btn-sm" onClick={() => importFolder(true)} disabled={busy}>
                  Farklı sayfalara da dosyadaki metni yaz
                </button>
              )}
            </>
          )}
        </div>
      )}
      {error && <p className="notice notice-error">{error}</p>}
      {!books && !error && (
        <div className="center-state">
          <LoaderCircle className="spin" size={28} />
        </div>
      )}
      {books && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 70 }}>Sıra</th>
                <th>Kitap</th>
                <th style={{ width: 90 }}>Sayfa</th>
                <th style={{ width: 210 }}>Endonezyaca çeviri</th>
                <th style={{ width: 110 }}>Durum</th>
                <th style={{ width: 150 }} />
              </tr>
            </thead>
            <tbody>
              {books.map((b, i) => {
                const pct = b.pageCount ? Math.floor((b.indCount / b.pageCount) * 100) : 0;
                return (
                  <tr key={b.id}>
                    <td>
                      <div className="order-btns">
                        <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Yukarı taşı">
                          <ArrowUp size={15} />
                        </button>
                        <button type="button" onClick={() => move(i, 1)} disabled={i === books.length - 1} aria-label="Aşağı taşı">
                          <ArrowDown size={15} />
                        </button>
                      </div>
                    </td>
                    <td>
                      <Link className="book-cell" to={`/admin/kitap/${b.id}`}>
                        <i style={{ background: b.color }} />
                        <span>
                          <strong>{b.title}</strong>
                          <small>
                            {b.group === 'buyuk' ? 'Büyük' : 'Küçük'} · {b.titleInd ? `${b.titleInd} · ` : ''}/{b.code}
                          </small>
                        </span>
                      </Link>
                    </td>
                    <td>{b.pageCount}</td>
                    <td>
                      <div className="progress-cell">
                        <div className="bar">
                          <i style={{ width: `${pct}%` }} />
                        </div>
                        <span>
                          {b.indCount} / {b.pageCount}
                        </span>
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`badge badge-btn${b.published ? '' : ' badge-muted'}`}
                        onClick={() => togglePublished(b)}
                        title="Yayın durumunu değiştir"
                      >
                        {b.published ? 'Yayında' : 'Taslak'}
                      </button>
                    </td>
                    <td className="row-actions">
                      <Link className="btn btn-sm" to={`/admin/kitap/${b.id}`}>
                        <Pencil size={14} /> Düzenle
                      </Link>
                      <Link className="icon-btn" to={`/oku/${b.code}`} target="_blank" title="Sitede gör">
                        <Eye size={17} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {books.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-note">
                    Henüz kitap yok. “Yeni kitap” ile başlayın.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
