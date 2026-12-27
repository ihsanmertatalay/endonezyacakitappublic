// Yönetici şifresini sıfırlar:  npm run admin-sifre -- <yeniSifre> [kullaniciAdi]
import './env.js';
import { db } from './db.js';
import { setPassword } from './auth.js';

const [password, userArg] = process.argv.slice(2);
if (!password || password.length < 6) {
  console.error('Kullanım: npm run admin-sifre -- <yeniSifre (en az 6 karakter)> [kullaniciAdi]');
  process.exit(1);
}
const username = userArg || db.prepare('SELECT username FROM admins ORDER BY id LIMIT 1').get()?.username || 'admin';
setPassword(username, password);
console.log(`"${username}" kullanıcısının şifresi güncellendi.`);
