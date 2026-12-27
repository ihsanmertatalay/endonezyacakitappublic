import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { api } from '../lib/api.js';

export default function Account() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (next !== again) return setMsg({ ok: false, text: 'Yeni şifreler birbiriyle aynı değil.' });
    setBusy(true);
    setMsg(null);
    try {
      await api.post('/api/admin/password', { current, next });
      setMsg({ ok: true, text: 'Şifreniz değiştirildi.' });
      setCurrent('');
      setNext('');
      setAgain('');
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Hesap</h1>
          <p>Yönetim paneli şifrenizi buradan değiştirebilirsiniz.</p>
        </div>
      </div>
      <form className="card account-form" onSubmit={submit}>
        <h2>
          <KeyRound size={18} /> Şifre değiştir
        </h2>
        <label className="field">
          <span>Mevcut şifre</span>
          <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
        </label>
        <label className="field">
          <span>Yeni şifre (en az 6 karakter)</span>
          <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={6} required />
        </label>
        <label className="field">
          <span>Yeni şifre (tekrar)</span>
          <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" minLength={6} required />
        </label>
        {msg && <p className={`notice ${msg.ok ? 'notice-ok' : 'notice-error'}`}>{msg.text}</p>}
        <div className="form-actions">
          <button className="btn btn-primary" disabled={busy}>
            Şifreyi değiştir
          </button>
        </div>
      </form>
    </>
  );
}
