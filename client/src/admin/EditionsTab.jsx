import { useEffect, useState } from 'react';
import { BookOpenCheck, Check, Copy, Download, LoaderCircle, Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api.js';

// Endonezyaca çevirinin nüshaları: okuyucuya hangisinin gösterileceği burada seçilir.
export default function EditionsTab({ book, onChanged }) {
  const [list, setList] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [rename, setRename] = useState(null); // {id, name, labelInd, labelTr}
  const [form, setForm] = useState({ name: '', copyFrom: '' });

  const url = `/api/admin/books/${book.id}/editions`;
  useEffect(() => {
    api.get(url).then(setList).catch((e) => setMsg({ ok: false, text: e.message }));
  }, [url]);

  const run = async (fn, okText) => {
    setBusy(true);
    setMsg(null);
    try {
      setList(await fn());
      if (okText) setMsg({ ok: true, text: okText });
      onChanged?.();
      return true;
    } catch (e) {
      setMsg({ ok: false, text: e.message });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const makeDefault = (e) =>
    run(() => api.put(`${url}/${e.id}/default`), `Okuyucuya artık “${e.name}” nüshası gösteriliyor.`);

  const remove = (e) => {
    if (!window.confirm(`“${e.name}” nüshası ve içindeki ${e.pageCount} sayfalık çeviri silinsin mi? Bu geri alınamaz.`)) return;
    run(() => api.del(`${url}/${e.id}`), `“${e.name}” silindi.`);
  };

  const saveName = async () => {
    const { id, ...body } = rename;
    const ok = await run(() => api.put(`${url}/${id}`, body));
    if (ok) setRename(null);
  };

  const togglePublic = (e) =>
    run(
      () => api.put(`${url}/${e.id}`, { isPublic: !e.isPublic }),
      e.isPublic ? `“${e.name}” artık okuyucunun seçeneklerinde yok.` : `Okuyucu artık “${e.name}” nüshasını seçebilir.`,
    );

  const create = async (ev) => {
    ev.preventDefault();
    const ok = await run(
      () => api.post(url, { name: form.name, copyFrom: form.copyFrom || null }),
      `“${form.name.trim()}” nüshası oluşturuldu.`,
    );
    if (ok) setForm({ name: '', copyFrom: '' });
  };

  if (!list) {
    return msg ? (
      <p className="notice notice-error">{msg.text}</p>
    ) : (
      <div className="center-state">
        <LoaderCircle className="spin" size={26} />
      </div>
    );
  }

  return (
    <div className="editions-tab">
      <p className="card-lead">
        Endonezyaca çevirinin birden çok nüshası olabilir. Okuyucu yalnızca <b>gösterilen</b> nüshayı görür; seçim size
        aittir. <b>Okuyucu seçebilir</b> işaretli nüshaları okuyucu kitap sayfasından kendisi de seçebilir. <b>İlk yüklenen</b> nüsha her sayfanın ilk yüklenen çevirisini saklar ve değiştirilemez. Bir sayfada farklı
        bir nüsha göstermek için <b>Sayfalar ve çeviri</b> sekmesinde Endonezyaca metnin üstündeki seçimi kullanın.
      </p>
      {msg && <p className={`notice ${msg.ok ? 'notice-ok' : 'notice-error'}`}>{msg.text}</p>}

      <div className="table-wrap">
        <table className="table ed-table">
          <thead>
            <tr>
              <th>Nüsha</th>
              <th style={{ width: 170 }}>Çevrilmiş sayfa</th>
              <th style={{ width: 210 }}>Okuyucuya</th>
              <th style={{ width: 230 }} />
            </tr>
          </thead>
          <tbody>
            {list.map((e) => (
              <tr key={e.id}>
                <td>
                  {rename?.id === e.id ? (
                    <form
                      className="ed-name"
                      onSubmit={(ev) => {
                        ev.preventDefault();
                        saveName();
                      }}
                    >
                      <input value={rename.name} onChange={(ev) => setRename({ ...rename, name: ev.target.value })} autoFocus title="Paneldeki ad" />
                      <input
                        value={rename.labelInd}
                        onChange={(ev) => setRename({ ...rename, labelInd: ev.target.value })}
                        placeholder="Okuyucu adı (Endonezyaca)"
                        title="Okuyucunun gördüğü ad (Endonezyaca)"
                        maxLength={80}
                      />
                      <input
                        value={rename.labelTr}
                        onChange={(ev) => setRename({ ...rename, labelTr: ev.target.value })}
                        placeholder="Okuyucu adı (Türkçe)"
                        title="Okuyucunun gördüğü ad (Türkçe)"
                        maxLength={80}
                      />
                      <button className="icon-btn" disabled={busy} aria-label="Kaydet">
                        <Check size={17} />
                      </button>
                      <button type="button" className="icon-btn" onClick={() => setRename(null)} aria-label="Vazgeç">
                        <X size={17} />
                      </button>
                    </form>
                  ) : (
                    <span className="ed-name">
                      {e.locked && <Lock size={14} aria-label="değiştirilemez" />}
                      {e.name}
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => setRename({ id: e.id, name: e.name, labelInd: e.labelInd, labelTr: e.labelTr })}
                        title="Adını ve okuyucuya görünen adını değiştir"
                      >
                        <Pencil size={14} />
                      </button>
                    </span>
                  )}
                  {e.locked && <small className="muted-line">İlk yüklenen hâl · değiştirilemez</small>}
                  {rename?.id !== e.id && (e.labelInd || e.labelTr) && (
                    <small className="muted-line">Okuyucu adı: {[e.labelInd, e.labelTr].filter(Boolean).join(' · ')}</small>
                  )}
                </td>
                <td>
                  <div className="progress-cell">
                    <div className="bar">
                      <i style={{ width: `${book.pageCount ? Math.min(100, (e.pageCount / book.pageCount) * 100) : 0}%` }} />
                    </div>
                    <span>
                      {e.pageCount} / {book.pageCount}
                    </span>
                  </div>
                </td>
                <td>
                  {e.isDefault ? (
                    <span className="badge">
                      <BookOpenCheck size={13} /> Gösteriliyor
                    </span>
                  ) : (
                    <button type="button" className="btn btn-sm" disabled={busy} onClick={() => makeDefault(e)}>
                      Bunu göster
                    </button>
                  )}
                  {e.overrideCount > 0 && <small className="muted-line">{e.overrideCount} sayfada özel olarak gösteriliyor</small>}
                  {!e.isDefault && (
                    <label className="ed-public">
                      <input type="checkbox" checked={e.isPublic} disabled={busy} onChange={() => togglePublic(e)} />
                      Okuyucu seçebilir
                    </label>
                  )}
                </td>
                <td className="row-actions">
                  <a className="icon-btn" href={`/api/admin/books/${book.id}/export?lang=ind&format=md&edition=${e.id}`} title="Bu nüshayı .md olarak indir">
                    <Download size={16} />
                  </a>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Bu nüshanın kopyasıyla yeni nüsha başlat"
                    onClick={() => setForm({ name: `${e.name} (kopya)`, copyFrom: String(e.id) })}
                  >
                    <Copy size={16} />
                  </button>
                  {!e.locked && !e.isDefault && (
                    <button type="button" className="icon-btn" title="Nüshayı sil" disabled={busy} onClick={() => remove(e)}>
                      <Trash2 size={16} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form className="card ed-new-card" onSubmit={create}>
        <h2>
          <Plus size={18} /> Yeni nüsha
        </h2>
        <div className="ed-new">
          <label className="field">
            <span>Nüsha adı</span>
            <input value={form.name} onChange={(ev) => setForm({ ...form, name: ev.target.value })} placeholder="Örn. 2. çevirmen" required />
          </label>
          <label className="field">
            <span>Başlangıç</span>
            <select value={form.copyFrom} onChange={(ev) => setForm({ ...form, copyFrom: ev.target.value })}>
              <option value="">Boş nüsha</option>
              {list.map((e) => (
                <option key={e.id} value={e.id}>
                  “{e.name}” nüshasının kopyası
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn-primary" disabled={busy || !form.name.trim()}>
            Oluştur
          </button>
        </div>
        <p className="hint">
          Yeni bir nüshayı sayfa sayfa doldurabilir ya da <b>Toplu içe / dışa aktar</b> sekmesinden dosyayla bu nüshaya
          yükleyebilirsiniz. Bir nüshada çevirisi olmayan sayfalarda okuyucuya ilk yüklenen hâl gösterilir.
        </p>
      </form>
    </div>
  );
}
