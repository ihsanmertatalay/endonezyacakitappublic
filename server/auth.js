import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db } from './db.js';
import { DATA_DIR, IS_PROD } from './env.js';

const COOKIE = 'kitaplik_oturum';
const SESSION_MS = 14 * 24 * 60 * 60 * 1000;

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { hash, salt };
}

function verifyPassword(password, admin) {
  const { hash } = hashPassword(password, admin.salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(admin.pass_hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function setPassword(username, password) {
  const { hash, salt } = hashPassword(password);
  db.prepare(
    `INSERT INTO admins (username, pass_hash, salt) VALUES (?, ?, ?)
     ON CONFLICT (username) DO UPDATE SET pass_hash = excluded.pass_hash, salt = excluded.salt`,
  ).run(username, hash, salt);
  db.prepare(
    'DELETE FROM sessions WHERE admin_id = (SELECT id FROM admins WHERE username = ?)',
  ).run(username);
}

// İlk çalıştırmada yönetici hesabı oluşturur.
export function ensureAdmin() {
  if (db.prepare('SELECT 1 FROM admins LIMIT 1').get()) return null;
  const username = (process.env.ADMIN_USER || 'admin').trim();
  const fromEnv = (process.env.ADMIN_PASSWORD || '').trim();
  const password = fromEnv || crypto.randomBytes(9).toString('base64url');
  setPassword(username, password);
  if (!fromEnv) {
    fs.writeFileSync(
      path.join(DATA_DIR, 'admin-giris.txt'),
      `Yönetim paneli giriş bilgileri\nKullanıcı adı: ${username}\nŞifre: ${password}\n\n` +
        'Giriş yaptıktan sonra Ayarlar bölümünden şifrenizi değiştirin ve bu dosyayı silin.\n',
    );
  }
  return { username, password, generated: !fromEnv };
}

function readCookie(req) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === COOKIE) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

export function currentAdmin(req) {
  const token = readCookie(req);
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT a.id, a.username, s.expires_at FROM sessions s
       JOIN admins a ON a.id = s.admin_id WHERE s.token = ?`,
    )
    .get(token);
  if (!row || row.expires_at < Date.now()) return null;
  return { id: row.id, username: row.username, token };
}

export function requireAdmin(req, res, next) {
  const admin = currentAdmin(req);
  if (!admin) return res.status(401).json({ error: 'Oturum açmanız gerekiyor.' });
  req.admin = admin;
  next();
}

// Basit deneme sınırlayıcı: IP başına 10 dakikada 8 hatalı giriş.
const attempts = new Map();
function tooMany(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  attempts.set(ip, list);
  return list.length >= 8;
}

export function login(req, res) {
  const ip = req.ip || 'x';
  if (tooMany(ip)) {
    return res.status(429).json({ error: 'Çok fazla hatalı deneme. Birkaç dakika sonra tekrar deneyin.' });
  }
  const { username = '', password = '' } = req.body || {};
  const admin = db.prepare('SELECT * FROM admins WHERE username = ?').get(String(username).trim());
  if (!admin || !verifyPassword(password, admin)) {
    attempts.get(ip).push(Date.now());
    return res.status(401).json({ error: 'Kullanıcı adı veya şifre hatalı.' });
  }
  attempts.delete(ip);
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
  const token = crypto.randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions (token, admin_id, expires_at) VALUES (?, ?, ?)').run(
    token,
    admin.id,
    Date.now() + SESSION_MS,
  );
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: IS_PROD && req.secure,
    maxAge: SESSION_MS,
    path: '/',
  });
  res.json({ username: admin.username });
}

export function logout(req, res) {
  const token = readCookie(req);
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.clearCookie(COOKIE, { path: '/' });
  res.json({ ok: true });
}

export function changePassword(req, res) {
  const { current = '', next = '' } = req.body || {};
  const admin = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.admin.id);
  if (!verifyPassword(current, admin)) return res.status(400).json({ error: 'Mevcut şifre hatalı.' });
  if (String(next).length < 6) return res.status(400).json({ error: 'Yeni şifre en az 6 karakter olmalı.' });
  const { hash, salt } = hashPassword(next);
  db.prepare('UPDATE admins SET pass_hash = ?, salt = ? WHERE id = ?').run(hash, salt, admin.id);
  // Diğer oturumları kapat, bu oturum açık kalsın.
  db.prepare('DELETE FROM sessions WHERE admin_id = ? AND token <> ?').run(admin.id, req.admin.token);
  const hint = path.join(DATA_DIR, 'admin-giris.txt');
  if (fs.existsSync(hint)) fs.rmSync(hint);
  res.json({ ok: true });
}
