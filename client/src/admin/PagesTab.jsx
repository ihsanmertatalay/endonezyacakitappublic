import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpenCheck, ChevronLeft, ChevronRight, Eye, EyeOff, ExternalLink, LoaderCircle, Lock, Plus, Save, Trash2, Undo2,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { Blocks, parseBlocks } from '../lib/text.jsx';

const FILTERS = [
  { id: 'all', label: 'Tümü' },
  { id: 'missing', label: 'Çevirisi eksik' },
  { id: 'done', label: 'Çevrilmiş' },
];

const PageList = memo(function PageList({ items, selected, onSelect }) {
  const activeRef = useRef(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest' });
  }, [selected]);
  return (
    <ul className="page-list">
      {items.map((p) => (
        <li key={p.no}>
          <button
            type="button"
            ref={p.no === selected ? activeRef : null}
            className={p.no === selected ? 'is-on' : ''}
            onClick={() => onSelect(p.no)}
          >
            <i className={p.indLen ? 'dot is-done' : 'dot'} title={p.indLen ? 'Çevirisi var' : 'Çevirisi yok'} />
            <b>{p.no}</b>
            <span>{p.section}</span>
          </button>
        </li>
      ))}
      {!items.length && <li className="empty-note">Sayfa yok.</li>}
    </ul>
  );
});

// Endonezyaca sütununun üstünde: düzenlenen nüshayı seçme ve bu sayfada okuyucuya hangisinin gösterileceği.
function EditionPicker({ editions, page, indEd, onPick, onShow, busy }) {
  const shownId = page.indOverride ?? page.defaultEditionId;
  const shown = editions.find((e) => e.id === shownId);
  const cur = editions.find((e) => e.id === indEd);
  const shownEmpty = !page.indVersions[shownId];
  return (
    <div className="ed-picker">
      <div className="ed-chips" role="tablist" aria-label="Çeviri nüshası">
        {editions.map((e) => (
          <button
            key={e.id}
            type="button"
            role="tab"
            aria-selected={e.id === indEd}
            className={`ed-chip${e.id === indEd ? ' is-on' : ''}`}
            onClick={() => onPick(e.id)}
            title={page.indVersions[e.id] ? 'Bu sayfada metni var' : 'Bu sayfada metni yok'}
          >
            <i className={page.indVersions[e.id] ? 'dot is-done' : 'dot'} />
            {e.locked && <Lock size={12} />}
            {e.name}
            {e.id === shownId && <BookOpenCheck size={14} className="ed-shown" aria-label="okuyucuya gösterilen" />}
          </button>
        ))}
      </div>
      <div className="ed-status">
        <span>
          Okuyucuya gösterilen: <b>{shown?.name}</b>
          {page.indOverride ? ' (bu sayfaya özel seçim)' : ' (kitabın nüshası)'}
          {shownEmpty && page.ind && ' · bu nüshada sayfa boş olduğu için yedek metin gösteriliyor'}
        </span>
        {cur && indEd !== shownId && (
          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => onShow(indEd)}>
            <BookOpenCheck size={14} /> Bu sayfada “{cur.name}” gösterilsin
          </button>
        )}
        {page.indOverride && (
          <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={() => onShow(null)}>
            <Undo2 size={14} /> Kitabın nüshasına dön
          </button>
        )}
      </div>
    </div>
  );
}

export default function PagesTab({ book, onChanged }) {
  const [sp, setSp] = useSearchParams();
  const selected = /^\d+$/.test(sp.get('sayfa') || '') ? Number(sp.get('sayfa')) : null;
  const [list, setList] = useState(null);
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(null); // sunucudaki hali
  const [draft, setDraft] = useState(null); // düzenlenen hali
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [renumber, setRenumber] = useState(false);
  const [add, setAdd] = useState(null); // {no, shift}
  const [goto, setGoto] = useState('');
  const [editions, setEditions] = useState([]);
  const [indEd, setIndEd] = useState(null); // düzenlenen nüsha (sayfalar arasında korunur)
  const indEdRef = useRef(null);
  indEdRef.current = indEd;

  const indBase = page && indEd != null ? page.indVersions[indEd] || '' : '';
  const edLocked = !!editions.find((e) => e.id === indEd)?.locked;
  const dirty = !!(
    page &&
    draft &&
    (draft.tr !== page.tr || draft.section !== page.section || (!edLocked && draft.ind !== indBase))
  );
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;

  const loadList = useCallback(
    () => api.get(`/api/admin/books/${book.id}/pages`).then((l) => (setList(l), l)),
    [book.id],
  );
  useEffect(() => {
    loadList().catch((e) => setMsg({ ok: false, text: e.message }));
  }, [loadList]);

  useEffect(() => {
    api
      .get(`/api/admin/books/${book.id}/editions`)
      .then(setEditions)
      .catch((e) => setMsg({ ok: false, text: e.message }));
  }, [book.id]);

  const select = useCallback(
    (no, { force = false } = {}) => {
      if (!force && dirtyRef.current && !window.confirm('Kaydedilmemiş değişiklikler var. Yine de başka sayfaya geçilsin mi?')) return;
      if (!force) setMsg(null); // işlem sonrası (kaydet/sil/ekle) geçişlerde sonuç mesajı kalsın
      setSp(no == null ? {} : { sayfa: String(no) });
    },
    [setSp],
  );

  // Sayfa seçilmediyse ilk sayfayı aç.
  useEffect(() => {
    if (selected == null && list?.length) setSp({ sayfa: String(list[0].no) }, { replace: true });
  }, [selected, list, setSp]);

  useEffect(() => {
    setConfirmDel(false);
    if (selected == null) {
      setPage(null);
      setDraft(null);
      return undefined;
    }
    let dead = false;
    setPage(null);
    setDraft(null);
    api
      .get(`/api/admin/books/${book.id}/pages/${selected}`)
      .then((p) => {
        if (dead) return;
        const ed = indEdRef.current ?? p.defaultEditionId;
        setPage(p);
        setIndEd(ed);
        setDraft({ section: p.section, tr: p.tr, ind: p.indVersions[ed] || '' });
      })
      .catch((e) => !dead && setMsg({ ok: false, text: e.message }));
    return () => {
      dead = true;
    };
  }, [book.id, selected]);

  // Kaydedilmemiş değişiklik varken sekme kapanmasın.
  useEffect(() => {
    const warn = (e) => {
      if (dirtyRef.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const shownList = useMemo(() => {
    if (!list) return [];
    if (filter === 'missing') return list.filter((p) => !p.indLen || p.no === selected);
    if (filter === 'done') return list.filter((p) => p.indLen || p.no === selected);
    return list;
  }, [list, filter, selected]);

  const pos = shownList.findIndex((p) => p.no === selected);
  const prevNo = pos > 0 ? shownList[pos - 1].no : null;
  const nextNo = pos >= 0 && pos < shownList.length - 1 ? shownList[pos + 1].no : null;

  const save = async (thenNext = false) => {
    if (!draft || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const body = { section: draft.section, tr: draft.tr };
      if (!edLocked) Object.assign(body, { ind: draft.ind, indEditionId: indEd });
      const saved = await api.put(`/api/admin/books/${book.id}/pages/${selected}`, body);
      setPage(saved);
      setDraft({ section: saved.section, tr: saved.tr, ind: saved.indVersions[indEd] || '' });
      api.get(`/api/admin/books/${book.id}/editions`).then(setEditions).catch(() => {});
      setList((l) =>
        l.map((p) => (p.no === saved.no ? { ...p, section: saved.section, trLen: saved.tr.length, indLen: saved.ind.length } : p)),
      );
      setMsg({ ok: true, text: `${saved.no}. sayfa kaydedildi.` });
      onChanged?.();
      if (thenNext && nextNo != null) select(nextNo, { force: true });
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  };
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveRef.current(false);
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        saveRef.current(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Başka bir nüshayı düzenlemeye geç.
  const pickEdition = (id) => {
    if (id === indEd) return;
    if (draft && !edLocked && draft.ind !== indBase && !window.confirm('Bu nüshadaki çeviri değişikliği kaydedilmedi. Yine de geçilsin mi?')) return;
    setIndEd(id);
    if (page) setDraft((d) => ({ ...d, ind: page.indVersions[id] || '' }));
  };

  // Bu sayfada okuyucuya hangi nüsha gösterilsin (null: kitabın nüshası).
  const showEdition = async (editionId) => {
    setBusy(true);
    try {
      const saved = await api.put(`/api/admin/books/${book.id}/pages/${selected}/edition`, { editionId });
      setPage((p) => ({ ...p, ind: saved.ind, indOverride: saved.indOverride, defaultEditionId: saved.defaultEditionId }));
      setList((l) => l.map((p) => (p.no === saved.no ? { ...p, indLen: saved.ind.length } : p)));
      const name = editions.find((e) => e.id === (saved.indOverride ?? saved.defaultEditionId))?.name;
      setMsg({ ok: true, text: `${saved.no}. sayfada okuyucuya artık “${name}” gösteriliyor.` });
      onChanged?.();
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.del(`/api/admin/books/${book.id}/pages/${selected}${renumber ? '?renumber=1' : ''}`);
      const l = await loadList();
      onChanged?.();
      const after = l.find((p) => p.no >= selected) || l[l.length - 1];
      select(after ? after.no : null, { force: true });
      setMsg({ ok: true, text: `${selected}. sayfa silindi.` });
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
      setConfirmDel(false);
    }
  };

  const createPage = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await api.post(`/api/admin/books/${book.id}/pages`, {
        no: add.no === '' ? undefined : Number(add.no),
        shift: add.shift,
      });
      await loadList();
      onChanged?.();
      setAdd(null);
      setFilter('all');
      select(created.no, { force: true });
      setMsg({ ok: true, text: `${created.no}. sayfa eklendi. Metnini yazıp kaydedin.` });
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const trCount = draft ? parseBlocks(draft.tr).length : 0;
  const indCount = draft ? parseBlocks(draft.ind).length : 0;
  const lastNo = list?.length ? list[list.length - 1].no : 0;
  const addExists = add && add.no !== '' && list?.some((p) => p.no === Number(add.no));

  return (
    <div className="pages-tab">
      {/* Sol: sayfa listesi */}
      <aside className="pages-side">
        <div className="seg seg-fill">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" className={filter === f.id ? 'is-on' : ''} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
        <form
          className="goto"
          onSubmit={(e) => {
            e.preventDefault();
            const no = Number(goto);
            if (list?.some((p) => p.no === no)) {
              setFilter('all');
              select(no);
              setGoto('');
            } else setMsg({ ok: false, text: `${goto}. sayfa bulunamadı.` });
          }}
        >
          <input type="number" min="0" placeholder="Sayfa no…" value={goto} onChange={(e) => setGoto(e.target.value)} />
          <button className="btn btn-sm" disabled={!goto}>
            Git
          </button>
          <button
            type="button"
            className="btn btn-sm"
            title="Yeni sayfa ekle"
            onClick={() => setAdd(add ? null : { no: String(lastNo + 1), shift: false })}
          >
            <Plus size={15} /> Sayfa
          </button>
        </form>
        {add && (
          <form className="add-page" onSubmit={createPage}>
            <label className="field">
              <span>Yeni sayfanın numarası</span>
              <input type="number" min="0" value={add.no} onChange={(e) => setAdd({ ...add, no: e.target.value })} autoFocus />
            </label>
            {addExists && (
              <label className="set-check">
                <input type="checkbox" checked={add.shift} onChange={(e) => setAdd({ ...add, shift: e.target.checked })} />
                Araya ekle: {add.no} ve sonraki sayfaları bir ileri kaydır
              </label>
            )}
            <div className="form-actions">
              <button className="btn btn-primary btn-sm" disabled={busy || (addExists && !add.shift)}>
                Ekle
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setAdd(null)}>
                Vazgeç
              </button>
            </div>
          </form>
        )}
        {!list ? (
          <div className="empty-note">
            <LoaderCircle className="spin" size={18} /> Yükleniyor…
          </div>
        ) : (
          <PageList items={shownList} selected={selected} onSelect={select} />
        )}
      </aside>

      {/* Sağ: düzenleyici */}
      <section className="pages-editor">
        {list && !list.length && (
          <div className="notice">
            Bu kitapta henüz sayfa yok. Soldaki <b>+ Sayfa</b> ile elle ekleyin ya da <b>Toplu içe / dışa aktar</b>{' '}
            sekmesinden dosya yükleyin.
          </div>
        )}
        {msg && <p className={`notice ${msg.ok ? 'notice-ok' : 'notice-error'}`}>{msg.text}</p>}
        {selected != null && !draft && !msg && (
          <div className="center-state">
            <LoaderCircle className="spin" size={26} />
          </div>
        )}
        {draft && (
          <>
            <div className="editor-bar">
              <button type="button" className="icon-btn" disabled={prevNo == null} onClick={() => select(prevNo)} title="Önceki sayfa">
                <ChevronLeft size={20} />
              </button>
              <h2>
                Sayfa {page.no}
                {dirty && <span className="dirty">● kaydedilmedi</span>}
              </h2>
              <button type="button" className="icon-btn" disabled={nextNo == null} onClick={() => select(nextNo)} title="Sonraki sayfa">
                <ChevronRight size={20} />
              </button>
              <span className="spacer" />
              <button type="button" className="btn btn-sm" onClick={() => setPreview(!preview)}>
                {preview ? <EyeOff size={15} /> : <Eye size={15} />} Ön izleme
              </button>
              <a className="btn btn-sm" href={`/oku/${book.code}/${page.no}?dil=dual`} target="_blank" rel="noreferrer">
                <ExternalLink size={15} /> Okuyucuda aç
              </a>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmDel(!confirmDel)}>
                <Trash2 size={15} />
              </button>
              <button type="button" className="btn btn-sm" disabled={busy || !dirty} onClick={() => save(true)} title="Ctrl + Enter">
                Kaydet ve sonraki
              </button>
              <button type="button" className="btn btn-primary btn-sm" disabled={busy || !dirty} onClick={() => save(false)} title="Ctrl + S">
                <Save size={15} /> Kaydet
              </button>
            </div>

            {confirmDel && (
              <div className="notice notice-error confirm-bar">
                <span>
                  <b>{page.no}. sayfa</b> Türkçe metni ve çevirisiyle birlikte silinsin mi?
                </span>
                <label className="set-check">
                  <input type="checkbox" checked={renumber} onChange={(e) => setRenumber(e.target.checked)} />
                  Sonraki sayfaların numarasını bir azalt
                </label>
                <button type="button" className="btn btn-sm btn-danger" onClick={remove} disabled={busy}>
                  Evet, sil
                </button>
                <button type="button" className="btn btn-sm" onClick={() => setConfirmDel(false)}>
                  Vazgeç
                </button>
              </div>
            )}

            <label className="field field-inline">
              <span>Bölüm</span>
              <input
                value={draft.section}
                onChange={(e) => setDraft({ ...draft, section: e.target.value })}
                placeholder="Örn. Birinci Söz"
              />
            </label>

            <div className="editor-cols">
              <label className="editor-col">
                <span className="editor-col-head">
                  <b>Türkçe</b> asıl metin
                  <small>
                    {trCount} paragraf · {draft.tr.length} karakter
                  </small>
                </span>
                <textarea
                  lang="tr"
                  spellCheck={false}
                  value={draft.tr}
                  onChange={(e) => setDraft({ ...draft, tr: e.target.value })}
                />
              </label>
              <div className="editor-col">
                <span className="editor-col-head">
                  <b>Endonezyaca</b> çeviri
                  <small>
                    {indCount} paragraf · {draft.ind.length} karakter
                  </small>
                </span>
                {editions.length > 0 && (
                  <EditionPicker
                    editions={editions}
                    page={page}
                    indEd={indEd}
                    onPick={pickEdition}
                    onShow={showEdition}
                    busy={busy}
                  />
                )}
                <textarea
                  lang="id"
                  spellCheck={false}
                  aria-label="Endonezyaca çeviri"
                  readOnly={edLocked && !!indBase}
                  className={edLocked && indBase ? 'is-locked' : ''}
                  placeholder="Bu sayfanın Endonezyaca çevirisini buraya yazın ya da yapıştırın…"
                  value={draft.ind}
                  onChange={(e) => setDraft({ ...draft, ind: e.target.value })}
                />
                {edLocked && indBase && (
                  <p className="hint">
                    <Lock size={12} /> Bu nüsha çevirinin ilk yüklenen hâlidir ve değiştirilemez. Düzeltme yapmak için başka
                    bir nüsha seçin.
                  </p>
                )}
              </div>
            </div>

            {draft.ind.trim() && trCount !== indCount && (
              <p className="hint">
                Paragraf sayıları farklı (Türkçe {trCount}, Endonezyaca {indCount}). Eşit olursa yan yana okumada paragraflar
                karşılıklı hizalanır; farklıysa iki metin sayfa düzeyinde yan yana gösterilir.
              </p>
            )}

            <details className="syntax-help">
              <summary>Metin yazım kuralları</summary>
              <ul>
                <li>Paragrafları <b>boş bir satırla</b> ayırın. Tek satır sonu, aynı paragrafta alt satıra geçer (şiir vb.).</li>
                <li><code># Başlık</code>, <code>## Alt başlık</code>, <code>### Küçük başlık</code></li>
                <li><code>[Meali: …]</code>, Endonezyacada <code>[Artinya: …]</code> — Arapça ibarenin meali (okuyucu isterse gizleyebilir)</li>
                <li><code>{'{(Haşiye): …}'}</code>, Endonezyacada <code>{'{(Catatan): …}'}</code> — dipnot kutusu</li>
                <li><code>* * *</code> — bölüm ayracı</li>
              </ul>
            </details>

            {preview && (
              <div className="preview-pane">
                <div className="preview-col" lang="tr">
                  <Blocks text={draft.tr} mealInline />
                </div>
                <div className="preview-col" lang="id">
                  {draft.ind.trim() ? <Blocks text={draft.ind} mealInline /> : <p className="missing">Çeviri henüz girilmedi.</p>}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
