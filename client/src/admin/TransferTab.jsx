import { useEffect, useRef, useState } from 'react';
import { Download, FileText, Upload } from 'lucide-react';
import { api } from '../lib/api.js';

const FORMATS = [
  { id: 'auto', label: 'Otomatik algıla' },
  { id: 'md', label: 'Markdown — “## Sayfa N” başlıklı' },
  { id: 'jsonl', label: 'JSONL — satır başına {"sayfa", "metin"}' },
  { id: 'json', label: 'JSON — sayfa dizisi' },
  { id: 'txt', label: 'Düz metin — otomatik sayfalara böl' },
];

function Stat({ n, label, tone }) {
  if (!n) return null;
  return (
    <li className={tone ? `tone-${tone}` : ''}>
      <b>{n}</b> {label}
    </li>
  );
}

export default function TransferTab({ book, onChanged }) {
  const [lang, setLang] = useState(book.pageCount ? 'ind' : 'tr');
  const [format, setFormat] = useState('auto');
  const [mode, setMode] = useState('overwrite');
  const [file, setFile] = useState(null); // {name, content}
  const [pasted, setPasted] = useState('');
  const [startNo, setStartNo] = useState('1');
  const [charsPerPage, setCharsPerPage] = useState('1800');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const [editions, setEditions] = useState([]);
  const [editionId, setEditionId] = useState('');

  useEffect(() => {
    api
      .get(`/api/admin/books/${book.id}/editions`)
      .then((list) => {
        setEditions(list);
        // varsayılan hedef: okuyucuya gösterilen nüsha (kilitliyse ilk düzenlenebilir nüsha)
        const def = list.find((e) => e.isDefault && !e.locked) || list.find((e) => !e.locked);
        setEditionId(def ? String(def.id) : '');
      })
      .catch(() => {});
  }, [book.id]);
  const targetEd = editions.find((e) => String(e.id) === editionId);

  const content = file ? file.content : pasted;
  const reset = () => {
    setResult(null);
    setError('');
  };

  const pick = async (f) => {
    reset();
    if (!f) return setFile(null);
    if (f.size > 40 * 1024 * 1024) return setError('Dosya 40 MB sınırını aşıyor.');
    setFile({ name: f.name, content: await f.text() });
    return undefined;
  };

  const run = async (dryRun) => {
    setBusy(true);
    setError('');
    try {
      const r = await api.post(`/api/admin/books/${book.id}/import`, {
        lang, format, mode, dryRun, content,
        editionId: lang === 'ind' && editionId ? Number(editionId) : undefined,
        filename: file?.name || '',
        startNo, charsPerPage,
      });
      setResult(r);
      if (!dryRun) {
        onChanged?.();
        setFile(null);
        setPasted('');
        if (fileRef.current) fileRef.current.value = '';
      }
    } catch (e) {
      setResult(null);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const exp = (l, fmt, extra = '') => `/api/admin/books/${book.id}/export?lang=${l}&format=${fmt}${extra}`;
  const langName = lang === 'ind' ? 'Endonezyaca çeviri' : 'Türkçe asıl metin';

  return (
    <div className="transfer">
      <section className="card">
        <h2>
          <Upload size={18} /> Dosyadan içe aktar
        </h2>
        <p className="card-lead">
          Bütün kitabın metnini ya da çevirisini tek dosyayla yükleyin. Sayfalar <b>sayfa numarasına göre</b> eşleştirilir:
          Endonezyaca dosyadaki “Sayfa 12”, kitabın 12. sayfasının çevirisi olur.
        </p>

        <div className="field">
          <span>Ne yüklüyorsunuz?</span>
          <div className="seg">
            <button type="button" className={lang === 'ind' ? 'is-on' : ''} onClick={() => { setLang('ind'); reset(); }}>
              Endonezyaca çeviri
            </button>
            <button type="button" className={lang === 'tr' ? 'is-on' : ''} onClick={() => { setLang('tr'); reset(); }}>
              Türkçe asıl metin
            </button>
          </div>
        </div>

        {lang === 'ind' && editions.length > 0 && (
          <label className="field">
            <span>Hangi nüshaya?</span>
            <select value={editionId} onChange={(e) => { setEditionId(e.target.value); reset(); }}>
              {editions.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                  {e.isDefault ? ' — okuyucuya gösterilen' : ''}
                  {e.locked ? ' — kilitli, yalnızca boş sayfalar dolar' : ''}
                </option>
              ))}
            </select>
            <small>
              Yeni bir çevirmenin çevirisini ayrı tutmak için önce <b>Çeviri nüshaları</b> sekmesinden yeni nüsha oluşturun.
              {targetEd && !targetEd.isDefault && ' Bu nüsha okuyucuya gösterilmiyor; yüklenen metin siz seçene kadar görünmez.'}
            </small>
          </label>
        )}

        <div className="field">
          <span>Dosya (.md, .jsonl, .json, .txt)</span>
          <input ref={fileRef} type="file" accept=".md,.markdown,.jsonl,.ndjson,.json,.txt,text/plain" onChange={(e) => pick(e.target.files[0])} />
        </div>
        {!file && (
          <label className="field">
            <span>…ya da metni buraya yapıştırın</span>
            <textarea rows={5} value={pasted} onChange={(e) => { setPasted(e.target.value); reset(); }} placeholder={'## Sayfa 4\n\nBirinci paragraf…\n\n## Sayfa 5\n\n…'} />
          </label>
        )}

        <div className="field-row">
          <label className="field">
            <span>Dosya biçimi</span>
            <select value={format} onChange={(e) => { setFormat(e.target.value); reset(); }}>
              {FORMATS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Dolu sayfalar</span>
            <select value={mode} onChange={(e) => { setMode(e.target.value); reset(); }}>
              <option value="overwrite">Üzerine yaz (dosyadaki metin geçerli olsun)</option>
              <option value="fill">Dokunma (yalnızca boş sayfaları doldur)</option>
            </select>
          </label>
        </div>
        {(format === 'txt' || format === 'auto') && (
          <div className="field-row">
            <label className="field">
              <span>Düz metinde ilk sayfa numarası</span>
              <input type="number" min="0" value={startNo} onChange={(e) => { setStartNo(e.target.value); reset(); }} />
            </label>
            <label className="field">
              <span>Düz metinde sayfa başına karakter</span>
              <input type="number" min="300" max="20000" step="100" value={charsPerPage} onChange={(e) => { setCharsPerPage(e.target.value); reset(); }} />
            </label>
          </div>
        )}

        {error && <p className="notice notice-error">{error}</p>}
        {result && (
          <div className={`notice ${result.applied ? 'notice-ok' : ''}`}>
            <b>{result.applied ? 'İçe aktarıldı.' : 'Ön izleme'}</b> Dosyada {result.total} sayfa bulundu ({result.format})
            {result.edition && <> · hedef nüsha: <b>{result.edition.name}</b></>}.
            <ul className="stat-list">
              <Stat n={result.filled} label={`boş sayfaya ${langName.toLowerCase()} ${result.applied ? 'eklendi' : 'eklenecek'}`} tone="ok" />
              <Stat n={result.overwritten} label={`sayfanın mevcut metni ${result.applied ? 'değiştirildi' : 'değiştirilecek'}`} tone="warn" />
              <Stat n={result.created} label={`yeni sayfa ${result.applied ? 'oluşturuldu' : 'oluşturulacak'} (kitapta bu numara yoktu)`} tone={lang === 'ind' ? 'warn' : 'ok'} />
              <Stat n={result.unchanged} label="sayfa zaten aynı" />
              <Stat n={result.skipped} label="dolu sayfa atlandı" />
              <Stat n={result.empty} label="boş sayfa atlandı" />
              <Stat n={result.duplicates} label="yinelenen sayfa numarası (sonuncusu alındı)" tone="warn" />
            </ul>
            {!result.applied && result.sample?.length > 0 && (
              <details>
                <summary>İlk sayfalardan örnek</summary>
                {result.sample.map((s) => (
                  <p key={s.no} className="sample">
                    <b>Sayfa {s.no}:</b> {s.text}
                    {s.text.length >= 280 && '…'}
                  </p>
                ))}
              </details>
            )}
          </div>
        )}

        <div className="form-actions">
          <button type="button" className="btn" disabled={busy || !content.trim()} onClick={() => run(true)}>
            Ön izle
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || !content.trim() || !result || result.applied || !result.changes}
            onClick={() => run(false)}
            title={!result ? 'Önce ön izleme yapın' : ''}
          >
            <Upload size={16} /> {result && !result.applied ? `${result.changes} sayfayı içe aktar` : 'İçe aktar'}
          </button>
        </div>
      </section>

      <section className="card">
        <h2>
          <Download size={18} /> Dışa aktar
        </h2>
        <p className="card-lead">
          Çeviri için en kolay yol: Türkçe metni indirin, <b>“## Sayfa N” satırlarına dokunmadan</b> altındaki metni
          Endonezyacaya çevirin ve dosyayı “Endonezyaca çeviri” olarak geri yükleyin.
        </p>
        <ul className="export-list">
          <li>
            <span>
              <FileText size={16} /> Türkçe asıl metin
            </span>
            <a className="btn btn-sm" href={exp('tr', 'md')}>.md</a>
            <a className="btn btn-sm" href={exp('tr', 'jsonl')}>.jsonl</a>
          </li>
          <li>
            <span>
              <FileText size={16} /> Yalnızca çevirisi eksik sayfalar (Türkçe)
            </span>
            <a className="btn btn-sm" href={exp('tr', 'md', '&missing=1')}>.md</a>
            <a className="btn btn-sm" href={exp('tr', 'jsonl', '&missing=1')}>.jsonl</a>
          </li>
          <li>
            <span>
              <FileText size={16} /> Endonezyaca — okuyucunun gördüğü hâli ({book.indCount} sayfa)
            </span>
            <a className="btn btn-sm" href={exp('ind', 'md')}>.md</a>
            <a className="btn btn-sm" href={exp('ind', 'jsonl')}>.jsonl</a>
          </li>
          {editions.map((e) => (
            <li key={e.id}>
              <span>
                <FileText size={16} /> Endonezyaca — “{e.name}” nüshası ({e.pageCount} sayfa)
              </span>
              <a className="btn btn-sm" href={exp('ind', 'md', `&edition=${e.id}`)}>.md</a>
              <a className="btn btn-sm" href={exp('ind', 'jsonl', `&edition=${e.id}`)}>.jsonl</a>
            </li>
          ))}
        </ul>

        <h3>Dosya biçimleri</h3>
        <pre className="code">{`# Markdown (.md)
## Sayfa 4

Birinci paragraf…

İkinci paragraf…

## Sayfa 5
…`}</pre>
        <pre className="code">{`# JSONL (.jsonl) — her satır bir sayfa
{"sayfa": 4, "metin": "Birinci paragraf…\\n\\nİkinci paragraf…"}
{"sayfa": 5, "metin": "…"}`}</pre>
        <p className="hint">
          Düz metin (.txt) dosyalarında sayfa numarası olmadığından metin, paragraflar bölünmeden yaklaşık eşit
          uzunlukta sayfalara ayrılır; bu biçim yeni kitap eklerken kullanışlıdır.
        </p>
      </section>
    </div>
  );
}
