import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { ExternalLink, LoaderCircle, LogOut } from 'lucide-react';
import { api } from '../lib/api.js';
import BookList from './BookList.jsx';
import BookEdit from './BookEdit.jsx';
import { BookNew } from './BookForm.jsx';
import Account from './Account.jsx';
import DownloadList from './DownloadList.jsx';
import DownloadEdit from './DownloadEdit.jsx';
import Logo from '../components/Logo.jsx';

function Login({ onLogin }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      onLogin(await api.post('/api/admin/login', { username, password }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <form className="login-card" onSubmit={submit}>
        <Logo height={84} />
        <h1>Yönetim paneli</h1>
        <label className="field">
          <span>Kullanıcı adı</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
        </label>
        <label className="field">
          <span>Şifre</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            autoFocus
            required
          />
        </label>
        {error && <p className="notice notice-error">{error}</p>}
        <button className="btn btn-primary btn-lg" disabled={busy}>
          {busy ? 'Giriş yapılıyor…' : 'Giriş yap'}
        </button>
        <Link className="login-back" to="/">
          ← Kitaplığa dön
        </Link>
      </form>
    </div>
  );
}

export default function Admin() {
  const [me, setMe] = useState(undefined); // undefined: denetleniyor, null: oturum yok

  useEffect(() => {
    document.title = 'Yönetim · Kitaplık';
    api.get('/api/admin/me').then(setMe).catch(() => setMe(null));
    const expired = () => setMe(null);
    window.addEventListener('admin-oturum-bitti', expired);
    return () => window.removeEventListener('admin-oturum-bitti', expired);
  }, []);

  if (me === undefined) {
    return (
      <div className="center-state">
        <LoaderCircle className="spin" size={28} />
      </div>
    );
  }
  if (!me) return <Login onLogin={setMe} />;

  const logout = async () => {
    await api.post('/api/admin/logout').catch(() => {});
    setMe(null);
  };

  return (
    <div className="admin">
      <header className="admin-top">
        <div className="wrap admin-top-in">
          <Link className="brand" to="/admin">
            <Logo height={36} />
            Yönetim
          </Link>
          <nav className="admin-nav">
            <NavLink to="/admin" end>
              Kitaplar
            </NavLink>
            <NavLink to="/admin/pdf">PDF'ler</NavLink>
            <NavLink to="/admin/hesap">Hesap</NavLink>
          </nav>
          <Link className="btn btn-ghost btn-sm" to="/" target="_blank">
            <ExternalLink size={15} /> Siteyi aç
          </Link>
          <button type="button" className="btn btn-ghost btn-sm" onClick={logout} title={me.username}>
            <LogOut size={15} /> Çıkış
          </button>
        </div>
      </header>
      <main className="wrap admin-main">
        <Routes>
          <Route index element={<BookList />} />
          <Route path="kitap/yeni" element={<BookNew />} />
          <Route path="kitap/:id" element={<BookEdit />} />
          <Route path="pdf" element={<DownloadList />} />
          <Route path="pdf/:id" element={<DownloadEdit />} />
          <Route path="hesap" element={<Account />} />
          <Route path="*" element={<p className="empty-note">Sayfa bulunamadı.</p>} />
        </Routes>
      </main>
    </div>
  );
}
