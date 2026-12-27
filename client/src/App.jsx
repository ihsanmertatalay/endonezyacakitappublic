import { lazy, Suspense, useLayoutEffect } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigationType, useParams } from 'react-router-dom';
import { useThemeEffect } from './lib/store.js';
import { readUrl, useT } from './lib/i18n.js';
import Library from './pages/Library.jsx';
import SearchPage from './pages/SearchPage.jsx';
import Downloads from './pages/Downloads.jsx';
import Reader from './pages/Reader.jsx';
import Privacy from './pages/Privacy.jsx';
import Notes from './pages/Notes.jsx';

// Yönetim paneli ayrı bir paket olarak, yalnızca gerektiğinde yüklenir.
const Admin = lazy(() => import('./admin/Admin.jsx'));

function NotFound() {
  const t = useT();
  return (
    <div className="center-state">
      <h1>{t('pageNotFound')}</h1>
      <Link className="btn btn-primary" to="/">
        {t('backToLibrary')}
      </Link>
    </div>
  );
}

// Eski kitap sayfası adresi (/kitap/kod): ara sayfa kaldırıldı, kitap doğrudan okuyucuda açılır.
// (Sunucu bu adresi zaten 301 ile /oku/kod'a yönlendirir; bu, site içi eski bağlantılar için.)
function BookRedirect() {
  const { code } = useParams();
  const t = useT();
  return <Navigate replace to={readUrl(code, t.lang)} />;
}

// Yeni bir sayfaya geçince en üstten başla (geri tuşunda tarayıcının kaldığı yer korunur).
function ScrollToTop() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  useLayoutEffect(() => {
    if (type !== 'POP') window.scrollTo(0, 0);
  }, [pathname, type]);
  return null;
}

export default function App() {
  useThemeEffect();
  return (
    <>
      <ScrollToTop />
    <Routes>
      <Route path="/" element={<Library />} />
      <Route path="/kitap/:code" element={<BookRedirect />} />
      <Route path="/ara" element={<SearchPage />} />
      <Route path="/indir" element={<Downloads />} />
      <Route path="/gizlilik" element={<Privacy />} />
      <Route path="/bellikler" element={<Notes />} />
      <Route path="/oku/:code" element={<Reader />} />
      <Route path="/oku/:code/:page" element={<Reader />} />
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={<div className="center-state">Yükleniyor…</div>}>
            <Admin />
          </Suspense>
        }
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
    </>
  );
}
