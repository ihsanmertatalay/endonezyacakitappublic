// Sayfa çevirme: ekrandaki metnin bir "kâğıt" gibi sağ alt köşesinden kıvrılıp çevrilmesi.
//
// Okuyucu aslında tek parça, kaydırılan bir metindir. Çevirirken ekranda görünen kısmın kopyası
// (kâğıt) asıl metnin üstüne konur, asıl metin bir ekran ileri alınır ve kâğıt bir kıvrım çizgisi
// boyunca kaldırılır. Kıvrım düz bir katlama olarak hesaplanır: çizginin ötesinde kalan parça
// çizgiye göre yansıtılıp (arka yüzü, silik ve ters yazıyla) kâğıdın üstüne yatırılır.
// Her karede yalnızca "transform" değişir; metin yeniden çizilmez.

// Bir öğenin içindeki metin satırlarının üst / alt sınırları (ekran koordinatı), yukarıdan aşağıya.
// Aynı satırdaki farklı boydaki parçalar (ör. Arapça ibare) tek satır sayılır.
export function lineBoxes(el) {
  const rects = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.nodeValue.trim()) continue;
    if (node.parentElement?.closest('.meal-pop')) continue; // açık meal kutusu akışın dışında durur
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      if (r.width > 0 && r.height > 0) rects.push(r);
    }
  }
  rects.sort((a, b) => a.top - b.top);
  const lines = [];
  for (const r of rects) {
    const last = lines[lines.length - 1];
    if (last) {
      const overlap = Math.min(last.bottom, r.bottom) - Math.max(last.top, r.top);
      if (overlap > 0.5 * Math.min(last.bottom - last.top, r.height)) {
        last.top = Math.min(last.top, r.top);
        last.bottom = Math.max(last.bottom, r.bottom);
        continue;
      }
    }
    lines.push({ top: r.top, bottom: r.bottom });
  }
  return lines;
}

// Kaydırılan metnin, ekranda (dy kadar kaydırılmış olsaydı) görünecek kısmının kopyası.
// sc: kaydırma kabı, content: içindeki metin kabı, masks: üst / alt kenarı örten şeritlerin
// yüksekliği. Dönen öğe ekran boyutunda bir "kâğıt"tır; ölçülebilsin diye layer'a eklenmiş döner.
export function snapshot(layer, sc, content, dy = 0, masks = [0, 0]) {
  const view = sc.getBoundingClientRect();
  const box = content.getBoundingClientRect();
  const top = view.top + dy;
  const bottom = view.bottom + dy;

  const holder = content.cloneNode(false);
  holder.removeAttribute('id');
  let first = null;
  for (const child of content.children) {
    const r = child.getBoundingClientRect();
    if (r.bottom <= top - 40) continue;
    if (r.top >= bottom + 40) break;
    if (!first) first = r;
    holder.appendChild(child.cloneNode(true));
  }
  holder.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  Object.assign(holder.style, {
    position: 'absolute',
    left: `${box.left - view.left}px`,
    top: `${first ? first.top - top : 0}px`,
    width: `${box.width}px`,
    margin: '0',
    paddingTop: '0',
    paddingBottom: '0',
  });

  const sheet = document.createElement('div');
  sheet.className = 'turn-sheet';
  sheet.style.width = `${view.width}px`;
  sheet.style.height = `${view.height}px`;
  sheet.appendChild(holder);
  ['top', 'bottom'].forEach((side, i) => {
    if (!masks[i]) return;
    const m = document.createElement('div');
    m.className = `turn-mask turn-mask-${side}`;
    m.style.height = `${masks[i]}px`;
    sheet.appendChild(m);
  });

  // Kopyadaki ilk öğe, üst boşluğu (margin) yüzünden biraz aşağıda durabilir; ölçülüp düzeltilir.
  layer.textContent = '';
  layer.appendChild(sheet);
  if (first) {
    const off = first.top - dy - holder.firstElementChild.getBoundingClientRect().top;
    if (off) holder.style.top = `${first.top - top + off}px`;
  }
  return sheet;
}

const div = (className, parent) => {
  const el = document.createElement('div');
  el.className = className;
  parent.appendChild(el);
  return el;
};

const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p));

// Kâğıdı çevirir. dir > 0: kâğıt sağ alttan kıvrılıp sola doğru kalkar (altındaki metin açılır);
// dir < 0: aynı hareket tersine oynar (kâğıt soldan gelip metnin üstüne yatar).
// Dönen nesnenin finish() işlevi animasyonu hemen bitirir. onDone her durumda bir kez çağrılır.
export function runTurn(layer, sheet, { dir = 1, duration = 340, onDone } = {}) {
  const W = layer.clientWidth;
  const H = layer.clientHeight;
  const S = 2 * (W + H); // kırpma kutusunun kenarı: her açıda ekranı fazlasıyla örter
  const cx = W / 2;
  const cy = H / 2;

  sheet.remove();
  layer.textContent = '';
  const shade = div('turn-shade', layer); // açılan sayfaya düşen gölge
  const clip = div('turn-clip', layer); // kıvrım çizgisinin solunda kalan yarı düzlem
  clip.style.width = clip.style.height = `${S}px`;
  const un = div('turn-un', clip); // kırpma kutusunun dönüşünü geri alır (içi ekran koordinatında)
  un.appendChild(sheet);
  const flap = div('turn-flap', un); // kâğıdın kalkan parçası: arka yüzü
  flap.style.width = `${W}px`;
  flap.style.height = `${H}px`;
  const ghost = sheet.cloneNode(true);
  ghost.classList.add('turn-ghost');
  flap.appendChild(ghost);
  const gloss = div('turn-gloss', flap); // kıvrımın üstündeki ışık / gölge
  shade.style.height = gloss.style.height = `${S}px`;

  // Gölgeler ekranın dışına çıkana kadar sürsün diye çizgi biraz daha ileri götürülür.
  const OVER = 36;
  const draw = (p) => {
    const phi = ((13 - 9 * p) * Math.PI) / 180; // kıvrım çizgisinin eğimi: başta yatık, sonda dike yakın
    const nx = Math.cos(phi);
    const ny = Math.sin(phi);
    const dMax = W * nx + H * ny;
    const d = dMax - p * (dMax + OVER); // çizgi: p·n = d
    const ct = -cx * ny + cy * nx; // ekran ortasının çizgi boyunca konumu
    const deg = (phi * 180) / Math.PI;

    // Kırpma kutusu: sağ kenarı kıvrım çizgisinde.
    const tx = (d - S) * nx - (ct - S / 2) * ny;
    const ty = (d - S) * ny + (ct - S / 2) * nx;
    clip.style.transform = `translate(${tx}px, ${ty}px) rotate(${deg}deg)`;
    un.style.transform = `rotate(${-deg}deg) translate(${-tx}px, ${-ty}px)`;

    // Kalkan parça: kâğıdın çizgiye göre yansıması.
    flap.style.transform = `matrix(${1 - 2 * nx * nx}, ${-2 * nx * ny}, ${-2 * nx * ny}, ${1 - 2 * ny * ny}, ${2 * d * nx}, ${2 * d * ny})`;

    // Çizgiden sağa doğru uzanan şeritler (açılan sayfadaki gölge ve kıvrımın parlaklığı).
    const sx = d * nx - (ct - S / 2) * ny;
    const sy = d * ny + (ct - S / 2) * nx;
    shade.style.transform = gloss.style.transform = `translate(${sx}px, ${sy}px) rotate(${deg}deg)`;
    // Başta ve sonda gölgeler yumuşakça belirip kaybolur.
    const k = Math.min(1, p * 6, (1 - p) * 6 + 0.25);
    shade.style.opacity = k;
    flap.style.setProperty('--turn-k', k);
  };

  let raf = 0;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    onDone?.();
    layer.textContent = '';
  };

  const t0 = performance.now();
  const frame = (now) => {
    const x = Math.min(1, Math.max(0, (now - t0) / duration));
    if (x >= 1) {
      finish();
      return;
    }
    draw(dir > 0 ? ease(x) : 1 - ease(x));
    raf = requestAnimationFrame(frame);
  };
  draw(dir > 0 ? 0 : 1);
  raf = requestAnimationFrame(frame);
  return { finish };
}
