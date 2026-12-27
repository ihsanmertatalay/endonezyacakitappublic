import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, LoaderCircle, Plus, Save, WandSparkles, X } from 'lucide-react';
import { api } from '../lib/api.js';

let nextKey = 1;
const withKeys = (items) => items.map((it) => ({ ...it, key: nextKey++ }));

const Row = memo(function Row({ item, index, last, onChange, onMove, onRemove }) {
  return (
    <tr>
      <td>
        <select value={item.level} onChange={(e) => onChange(item.key, { level: Number(e.target.value) })} aria-label="Seviye">
          {[0, 1, 2, 3, 4].map((l) => (
            <option key={l} value={l}>
              {'— '.repeat(l)}
              {l + 1}. seviye
            </option>
          ))}
        </select>
      </td>
      <td>
        <input
          value={item.title}
          style={{ paddingLeft: 10 + item.level * 14 }}
          onChange={(e) => onChange(item.key, { title: e.target.value })}
          placeholder="Başlık (Türkçe)"
        />
      </td>
      <td>
        <input
          lang="id"
          value={item.titleInd}
          onChange={(e) => onChange(item.key, { titleInd: e.target.value })}
          placeholder="Başlık (Endonezyaca)"
        />
      </td>
      <td>
        <input type="number" min="0" value={item.page} onChange={(e) => onChange(item.key, { page: e.target.value })} aria-label="Sayfa" />
      </td>
      <td className="row-actions">
        <button type="button" className="icon-btn" disabled={index === 0} onClick={() => onMove(index, -1)} aria-label="Yukarı">
          <ArrowUp size={15} />
        </button>
        <button type="button" className="icon-btn" disabled={last} onClick={() => onMove(index, 1)} aria-label="Aşağı">
          <ArrowDown size={15} />
        </button>
        <button type="button" className="icon-btn" onClick={() => onRemove(item.key)} aria-label="Sil">
          <X size={16} />
        </button>
      </td>
    </tr>
  );
});

export default function TocTab({ book }) {
  const [items, setItems] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const endRef = useRef(null);

  useEffect(() => {
    api
      .get(`/api/admin/books/${book.id}/toc`)
      .then((t) => setItems(withKeys(t)))
      .catch((e) => setMsg({ ok: false, text: e.message }));
  }, [book.id]);

  const change = useCallback((key, patch) => {
    setItems((list) => list.map((it) => (it.key === key ? { ...it, ...patch } : it)));
    setDirty(true);
  }, []);
  const move = useCallback((i, dir) => {
    setItems((list) => {
      const j = i + dir;
      if (j < 0 || j >= list.length) return list;
      const copy = [...list];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
    setDirty(true);
  }, []);
  const remove = useCallback((key) => {
    setItems((list) => list.filter((it) => it.key !== key));
    setDirty(true);
  }, []);

  const addRow = () => {
    setItems((list) => [
      ...list,
      { key: nextKey++, title: '', titleInd: '', level: 0, page: list.length ? list[list.length - 1].page : book.firstPage ?? 1 },
    ]);
    setDirty(true);
    setTimeout(() => endRef.current?.scrollIntoView({ block: 'center' }), 50);
  };

  const suggest = async () => {
    if (items.length && !window.confirm('Liste, metindeki "# Başlık" satırlarından yeniden oluşturulacak ve şimdiki listenin yerine geçecek (Kaydet’e basana kadar kalıcı olmaz). Devam edilsin mi?')) return;
    setBusy(true);
    try {
      const s = await api.get(`/api/admin/books/${book.id}/toc/suggest`);
      setItems(withKeys(s));
      setDirty(true);
      setMsg({ ok: true, text: s.length ? `${s.length} başlık bulundu. Gözden geçirip kaydedin.` : 'Metinde "# Başlık" satırı bulunamadı.' });
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const saved = await api.put(`/api/admin/books/${book.id}/toc`, {
        items: items.map(({ title, titleInd, level, page }) => ({ title, titleInd, level, page: Number(page) })),
      });
      setItems(withKeys(saved));
      setDirty(false);
      setMsg({ ok: true, text: 'İçindekiler kaydedildi.' });
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  };

  if (!items) {
    return msg ? (
      <p className="notice notice-error">{msg.text}</p>
    ) : (
      <div className="center-state">
        <LoaderCircle className="spin" size={26} />
      </div>
    );
  }

  return (
    <div className="toc-tab">
      <div className="editor-bar sticky-bar">
        <h2>
          {items.length} başlık
          {dirty && <span className="dirty">● kaydedilmedi</span>}
        </h2>
        <span className="spacer" />
        <button type="button" className="btn btn-sm" onClick={suggest} disabled={busy}>
          <WandSparkles size={15} /> Metindeki başlıklardan oluştur
        </button>
        <button type="button" className="btn btn-sm" onClick={addRow}>
          <Plus size={15} /> Başlık ekle
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={busy || !dirty}>
          <Save size={15} /> Kaydet
        </button>
      </div>
      {msg && <p className={`notice ${msg.ok ? 'notice-ok' : 'notice-error'}`}>{msg.text}</p>}
      <div className="table-wrap">
        <table className="table table-form">
          <thead>
            <tr>
              <th style={{ width: 130 }}>Seviye</th>
              <th>Başlık (Türkçe)</th>
              <th>Başlık (Endonezyaca)</th>
              <th style={{ width: 90 }}>Sayfa</th>
              <th style={{ width: 120 }} />
            </tr>
          </thead>
          <tbody>
            {items.map((it, i) => (
              <Row key={it.key} item={it} index={i} last={i === items.length - 1} onChange={change} onMove={move} onRemove={remove} />
            ))}
            {!items.length && (
              <tr>
                <td colSpan={5} className="empty-note">
                  Henüz başlık yok. Elle ekleyin ya da metindeki “# Başlık” satırlarından oluşturun.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div ref={endRef} />
    </div>
  );
}
