// Sunucu ile konuşan küçük yardımcı.
import { currentLang, translate } from './i18n.js';

// Hata metinlerinin dili: yönetim paneli Türkçe, site o anki arayüz dilinde.
const langFor = (url) => (url.startsWith('/api/admin') ? 'tr' : currentLang());

async function request(method, url, body) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw new Error(translate(langFor(url), 'netError'));
  }
  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? await res.json() : null;
  if (!res.ok) {
    const err = new Error(data?.error || translate(langFor(url), 'requestFailed', { status: res.status }));
    err.status = res.status;
    // Yönetim oturumu düştüyse panel giriş ekranına döner.
    if (res.status === 401 && url.startsWith('/api/admin/') && !url.endsWith('/login')) {
      window.dispatchEvent(new Event('admin-oturum-bitti'));
    }
    throw err;
  }
  return data;
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body = {}) => request('POST', url, body),
  put: (url, body = {}) => request('PUT', url, body),
  del: (url) => request('DELETE', url),
};

// Dosyayı istek gövdesi olarak (ham) yükler; onProgress(0..1) ile ilerlemeyi bildirir.
export function uploadFile(method, url, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onerror = () => reject(new Error('Dosya yüklenemedi: sunucuya ulaşılamadı ya da dosya çok büyük.'));
    xhr.onload = () => {
      let data = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        /* JSON olmayan yanıt (ör. Nginx hata sayfası) */
      }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(data);
      if (xhr.status === 401) window.dispatchEvent(new Event('admin-oturum-bitti'));
      const fallback = xhr.status === 413 ? 'Dosya sunucunun kabul ettiğinden büyük.' : `İstek başarısız (${xhr.status}).`;
      return reject(new Error(data?.error || fallback));
    };
    xhr.send(file);
  });
}
