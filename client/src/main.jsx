import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/literata';
import '@fontsource-variable/literata/wght-italic.css';
// Arapça ibareler: harekeleri ve med işaretini üst üste düzgün dizen bir yazı tipi
import '@fontsource/scheherazade-new/400.css';
import '@fontsource/scheherazade-new/700.css';
import './styles/base.css';
import './styles/reader.css';
import './styles/app.css';
import './styles/admin.css';
import App from './App.jsx';
import { getSettings } from './lib/store.js';
import { loadFontCss } from './lib/fonts.js';

// Okuyucu gelişmiş ayarlardan başka bir yazı tipi seçmişse tanımını hemen yükle.
{
  const s = getSettings();
  loadFontCss(s.font);
  loadFontCss(s.arFont);
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
