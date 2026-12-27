import { useRef, useState } from 'react';
import { ImageUp, LoaderCircle, Trash2 } from 'lucide-react';
import { api, uploadFile } from '../lib/api.js';
import { coverUrl } from '../components/Cover.jsx';

const MAX_MB = 15;

// Kapak resmi yükleme alanı (kitaplar ve PDF'ler için ortak). Resim seçilir seçilmez yüklenir;
// sunucu onu 2:3 oranında kırpıp sitede kullanılacak küçük WebP kopyalarını üretir.
//   cover:    şu an gösterilen kapak ({ key, widths }) ya da null
//   own:      kapak bu kayda mı ait (false ise bağlı kitaptan geliyordur; kaldırılamaz)
//   url:      PUT (yükle) ve DELETE (kaldır) isteklerinin adresi
//   onChange: sunucudan dönen güncel kayıtla çağrılır
//   label / note: alan başlığı ve (resim yokken) altta gösterilen ek açıklama
export default function CoverUpload({ cover, own = !!cover, url, onChange, label = 'Kapak resmi', note = '' }) {
  const input = useRef(null);
  const [pct, setPct] = useState(null); // yükleniyorsa yüzde
  const [error, setError] = useState('');

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type && !file.type.startsWith('image/')) return setError('Lütfen bir resim dosyası seçin (JPG, PNG ya da WebP).');
    if (file.size > MAX_MB * 1024 * 1024) return setError(`Resim çok büyük; en fazla ${MAX_MB} MB yüklenebilir.`);
    setError('');
    setPct(0);
    try {
      onChange(await uploadFile('PUT', url, file, (p) => setPct(Math.round(p * 100))));
    } catch (err) {
      setError(err.message);
    } finally {
      setPct(null);
    }
    return undefined;
  };

  const remove = async () => {
    if (!window.confirm('Kapak resmi kaldırılsın mı?')) return;
    setError('');
    try {
      onChange(await api.del(url));
    } catch (err) {
      setError(err.message);
    }
  };

  const busy = pct != null;
  return (
    <div className="field">
      <span>{label}</span>
      <div className="cover-upload">
        {cover && <img className="cover-upload-thumb" src={coverUrl(cover, cover.widths[0])} alt="" />}
        <div className="cover-upload-body">
          <div className="form-actions">
            <button type="button" className="btn btn-sm" onClick={() => input.current?.click()} disabled={busy}>
              {busy ? <LoaderCircle className="spin" size={15} /> : <ImageUp size={15} />}
              {busy ? (pct < 100 ? `Yükleniyor %${pct}` : 'İşleniyor…') : own ? 'Resmi değiştir' : 'Resim yükle'}
            </button>
            {own && !busy && (
              <button type="button" className="btn btn-sm btn-danger" onClick={remove}>
                <Trash2 size={15} /> Resmi kaldır
              </button>
            )}
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={pick} />
          </div>
          {own && cover ? (
            <small>Sitede kullanılan kopyalar: {cover.widths.join(' · ')} piksel genişliğinde (WebP). Ekrana uygun olan yüklenir.</small>
          ) : (
            <small>
              {note ? `${note} ` : ''}
              {cover ? 'Şu an bağlı kitabın kapağı kullanılıyor; isterseniz buna özel bir resim yükleyin. ' : ''}
              JPG, PNG ya da WebP. Resim kitap kapağı oranında (2:3) ortadan kırpılır ve küçük kopyaları kendiliğinden
              üretilir. Resim yoksa renkli kapak gösterilir.
            </small>
          )}
          {error && <small className="file-missing">{error}</small>}
        </div>
      </div>
    </div>
  );
}
