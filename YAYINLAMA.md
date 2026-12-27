# Yayınlama: Hetzner sunucusu

Bu belgede geçen iki yer tutucuyu her yerde kendi bilgilerinizle değiştirin:

- `ALANADI.com` → sitenin alan adı (ör. `endonezyaca.yuallim.com`); DNS'te sunucunun IP adresine bir **A kaydı** ekleyin.
- `SUNUCU_IP` → Hetzner sunucusunun IP adresi (Türkmence ve Çince sitelerle aynı sunucu olabilir).

| Bilgi | Değer |
|---|---|
| Site | `ALANADI.com` |
| Depo | https://github.com/ihsanmertatalay/endonezyacakitappublic |
| Sunucudaki klasör | `/var/www/endonezyacakitappublic` |
| Port | `3013` (3011 Türkmence, 3012 Çince sitede kullanılıyor) |

Sunucuda başka React projeleriniz çalıştığı için Nginx ve Node'un kurulu olduğu varsayılmıştır.
Bütün komutlar sunucuda, normal girdiğiniz kullanıcıyla (`root`) yazılır.

```bash
ssh root@SUNUCU_IP
```

---

## 1. Ön kontrol

```bash
node -v
ss -ltnp | grep :3013
```

- `node -v` **v22.13 veya üzeri** olmalı (uygulama Node'un yerleşik SQLite modülünü kullanır).
  Daha eskiyse bkz. [Sorun giderme](#sorun-giderme).
- İkinci komut **hiçbir şey yazdırmamalı** (port boş demektir). Bir şey yazdırırsa 3013 portu başka bir
  projenizde kullanılıyordur; aşağıda her yerde `3013` yerine boş bir port yazın.

## 2. Projeyi çekme ve kurma

```bash
cd /var/www
git clone https://github.com/ihsanmertatalay/endonezyacakitappublic.git
cd endonezyacakitappublic
```

Depo gizliyse `git clone` kullanıcı adı ve şifre sorar: kullanıcı adı `ihsanmertatalay`, şifre yerine bir
**token** yapıştırın (GitHub → Settings → Developer settings → Personal access tokens → Fine-grained,
yalnızca bu depoya "Contents: Read" izni). Diğer projelerinizi nasıl çekiyorsanız o yöntem de olur.

Ayarlar:

```bash
cp .env.example .env
nano .env
```

Şu satırları doldurun (diğerlerine dokunmayın), `Ctrl+O`, `Enter`, `Ctrl+X` ile kaydedin:

```
PORT=3013
HOST=127.0.0.1
NODE_ENV=production
SITE_URL=https://ALANADI.com
ADMIN_PASSWORD=buraya-uzun-bir-sifre
```

`ADMIN_PASSWORD` yönetim panelinin ilk şifresidir; sonradan panelden (**Hesap**) değiştirilir.

```bash
npm ci
npm run build
```

## 3. Backend'i başlatma

Backend `npm start` ile çalışır; ama onu siz değil **sunucunun kendisi** başlatır. Böylece SSH'ı kapatınca,
uygulama bir hatayla kapanınca ya da sunucu yeniden başlayınca kendiliğinden yeniden açılır.
Aşağıdaki bloğu olduğu gibi yapıştırın (tek seferlik):

```bash
cd /var/www/endonezyacakitappublic

# Elle (nohup ile) başlatılmış eski kopyayı kapat: yalnızca bu klasörde çalışan süreçler
for p in $(pgrep -f "server/index.js|npm start"); do
  [ "$(readlink /proc/$p/cwd)" = "/var/www/endonezyacakitappublic" ] && kill $p
done
sleep 2

# Sunucuya "npm start" komutunu kendisinin çalıştırmasını söyle
cat > /etc/systemd/system/endonezyacakitappublic.service <<EOF
[Unit]
Description=ALANADI.com
After=network.target

[Service]
WorkingDirectory=/var/www/endonezyacakitappublic
Environment=PATH=$(dirname "$(which node)"):/usr/local/bin:/usr/bin:/bin
ExecStart=$(which npm) start
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now endonezyacakitappublic
```

İlk açılışta kitaplar ve çeviriler veritabanına aktarılır (yarım dakika kadar). Sonra kontrol edin:

```bash
systemctl is-active endonezyacakitappublic
ss -ltnp | grep :3013
curl -s http://127.0.0.1:3013/api/books | head -c 80
```

- `active` yazmalı.
- `ss` satırında `node` görünmeli. Başka bir program görünüyorsa 3013'i başka bir projeniz kullanıyordur:
  boş bir port seçip `.env` dosyasında `PORT` ve Nginx ayarında `proxy_pass` satırını değiştirin.
- `curl` çıktısı `[{"id":1,"code":"sozler",...` ile başlamalı.

Bundan sonra lazım olacak üç komut:

| Ne için | Komut |
|---|---|
| Yeniden başlatmak | `systemctl restart endonezyacakitappublic` |
| Durdurmak | `systemctl stop endonezyacakitappublic` |
| Günlüğe (hata mesajlarına) bakmak | `journalctl -u endonezyacakitappublic -n 50 --no-pager` |

## 4. Nginx ve HTTPS

```bash
cat > /etc/nginx/sites-available/endonezyacakitappublic <<'EOF'
server {
    listen 80;
    server_name ALANADI.com;
    client_max_body_size 64m;

    location / {
        proxy_pass http://127.0.0.1:3013;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF
ln -s /etc/nginx/sites-available/endonezyacakitappublic /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
certbot --nginx -d ALANADI.com
```

Bitti: **https://ALANADI.com** — yönetim paneli **/admin** (kullanıcı `admin`, şifre `.env` dosyasındaki).

- `client_max_body_size 64m` panelden büyük dosya içe aktarmak ve PDF yüklemek için gereklidir.
  60 MB'tan büyük PDF yükleyecekseniz hem bu değeri hem `.env` içindeki `PDF_MAX_MB` değerini büyütün.
- Sunucunuz Nginx yerine Caddy kullanıyorsa: Caddyfile'a
  `ALANADI.com { reverse_proxy 127.0.0.1:3013 }` ekleyip `systemctl reload caddy`.

---

## Güncelleme

Bilgisayarınızda değişiklik yapıp `git push` ettikten sonra sunucuda:

```bash
cd /var/www/endonezyacakitappublic
git pull && npm ci && npm run build && npm run seed && npm run ceviri-aktar
systemctl restart endonezyacakitappublic
```

`npm run seed`, `risale_kutuphanesi/` klasörüne eklenmiş olup veritabanında bulunmayan kitapları ekler
(mevcut kitaplara dokunmaz). `npm run ceviri-aktar` yalnızca **çevirisi boş** sayfaları `endonezyaca_ceviri/` klasöründen doldurur;
panelden düzelttiğiniz sayfalara dokunmaz.

`pdf_kitaplar/` klasörüne eklediğiniz (ya da yenilediğiniz) PDF'ler yeniden başlatınca kendiliğinden
**PDF indir** sayfasına eklenir.

> Canlı içerik sunucudaki `server/data/kitaplik.db` dosyasındadır ve git'e girmez.
> Panelden yüklenen PDF'ler `server/data/pdf/`, kapak resimleri `server/data/kapak/` klasöründedir;
> gecelik yedek yalnızca veritabanını alır.
> Panelden yaptığınız düzeltmeler yalnızca orada durur; bilgisayarınızdaki kopyayla eşitlenmez.

## Arama motorları (SEO)

Sunucu her adres için başlık, açıklama, paylaşım önizlemesi ve sayfa metnini HTML'e kendisi yazar;
`/robots.txt` ve `/sitemap.xml` de kendiliğinden üretilir (bkz. `server/lib/seo.js`). `.env`'deki
`SITE_URL` sitenin asıl adresidir; canonical bağlantılar ve site haritası onu gösterir (boş bırakılırsa
siteye hangi adresten girildiyse o kullanılır).

1. Deneyin: tarayıcıda `https://ALANADI.com/robots.txt` ve `https://ALANADI.com/sitemap.xml` açılmalı.
2. Site ikinci bir adresten de açılıyorsa (ör. `www.`) Nginx'te o adresin bloğunda
   `return 301 https://ALANADI.com$request_uri;` ile asıl adrese yönlendirin.
3. Siteyi arama motorlarına tanıtın ve site haritasını gönderin. Doğrulama kodunu ("content" değeri) `.env`
   dosyasına yazıp `systemctl restart endonezyacakitappublic` ile yeniden başlatın:
   - **Google Search Console** → `GOOGLE_SITE_VERIFICATION=`
   - **Bing Webmaster Tools** → `BING_VERIFICATION=`
   - **Yandex Webmaster** (isteğe bağlı) → `YANDEX_VERIFICATION=`

Site haritasına yalnızca **Endonezyaca çevirisi olan** sayfalar girer; çevirisi olmayan sayfalar `noindex` ile işaretlenir.

## Yedek

Her gece 03.15'te otomatik yedek (son 14 tanesi saklanır):

```bash
echo '15 3 * * * root cd /var/www/endonezyacakitappublic && npm run yedek >/dev/null 2>&1' > /etc/cron.d/endonezyacakitappublic-yedek
```

Elle yedek almak için: `cd /var/www/endonezyacakitappublic && npm run yedek`

Yedekler `/var/www/endonezyacakitappublic/server/data/yedek/` klasöründedir. Bilgisayarınıza indirmek için (kendi bilgisayarınızda):

```bash
scp "root@SUNUCU_IP:/var/www/endonezyacakitappublic/server/data/yedek/*.db" .
```

Yedeği geri yüklemek:

```bash
systemctl stop endonezyacakitappublic
cd /var/www/endonezyacakitappublic/server/data
rm -f kitaplik.db-wal kitaplik.db-shm
cp yedek/kitaplik-YYYYAAGG-SSDD.db kitaplik.db
systemctl start endonezyacakitappublic
```

---

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| 502 Bad Gateway | `systemctl status endonezyacakitappublic --no-pager` ve `journalctl -u endonezyacakitappublic -n 50 --no-pager`; Nginx'teki port: `grep proxy_pass /etc/nginx/sites-available/endonezyacakitappublic` (`.env` içindeki `PORT` ile aynı olmalı) |
| Günlükte `portu başka bir program tarafından kullanılıyor` | `.env` dosyasında boş bir port yazın, Nginx'teki `proxy_pass` satırını da aynı porta çevirin, `systemctl restart endonezyacakitappublic` |
| Günlükte `node:sqlite` hatası | Node 22.13'ten eski (aşağıya bakın) |
| "Arayüz henüz derlenmemiş" | `npm run build` çalıştırılmamış |
| Yönetici şifresi unutuldu | `cd /var/www/endonezyacakitappublic && npm run admin-sifre -- yeniSifre` |
| Panelden büyük dosya yüklenmiyor | Nginx ayarında `client_max_body_size 64m` eksik |
| Kapak yüklerken "sharp kurulu değil" | `cd /var/www/endonezyacakitappublic && npm ci` ve `systemctl restart endonezyacakitappublic` |

**Node eski ise** ve diğer projelerinizi etkilememek için sistem Node'unu değiştirmek istemiyorsanız,
yalnızca bu uygulamaya ayrı bir Node 22 kurun:

```bash
curl -fsSL https://nodejs.org/dist/v22.17.0/node-v22.17.0-linux-x64.tar.xz | tar -xJ -C /opt
/opt/node-v22.17.0-linux-x64/bin/node -v
```

Sonra bu projedeki `npm` komutlarını bu Node ile çalıştırın; 3. adımdaki bloğu da önce şu satırı yazarak yapıştırın:

```bash
export PATH=/opt/node-v22.17.0-linux-x64/bin:$PATH
```
