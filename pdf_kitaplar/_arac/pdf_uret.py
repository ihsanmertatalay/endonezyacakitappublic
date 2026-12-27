#!/usr/bin/env python3
"""Endonezyaca çeviriden kitap PDF'i üretir (XeLaTeX, A5) ve liste.json'u yazar.

    python3 pdf_kitaplar/_arac/pdf_uret.py sozler ramazan ...   # seçilen kitaplar
    python3 pdf_kitaplar/_arac/pdf_uret.py --hepsi              # 50 kitabın tamamı (3 iş yan yana)
    python3 pdf_kitaplar/_arac/pdf_uret.py --liste              # yalnızca liste.json
    ... --meal    Arapça ibarelerin meallerini de (küçük gri yazıyla) yazar

Kaynaklar (sitenin kullandığı verilerin aynısı):
  * endonezyaca_ceviri/<NN_kod>/<kod>_ind.jsonl          Endonezyaca sayfalar
  * risale_kutuphanesi/<klasor>/<kod>.jsonl       Türkçe sayfalar (başlıkların yeri ve düzeyi buradan)
  * risale_kutuphanesi/kapaklar_ind/<kod>.webp     ilk sayfadaki kapak

Arapça ibarelerin [Artinya: …] mealleri kitabın aslında olmadığı için varsayılan olarak yazılmaz.

Gerekenler (Debian/Ubuntu): texlive-xetex texlive-latex-extra texlive-fonts-recommended texlive-lang-other
texlive-lang-arabic fonts-hosny-amiri fonts-texgyre python3-pil
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
KUTUP = os.path.join(ROOT, 'risale_kutuphanesi')
CEVIRI = os.path.join(ROOT, 'endonezyaca_ceviri')
CIKTI = os.path.join(ROOT, 'pdf_kitaplar')
YAZAR = 'Badiuzzaman Said Nursi'
MEAL_YAZ = '--meal' in sys.argv

# Kitabın Arapça / Osmanlıca adı (iç kapakta)
AR_AD = {
    'sozler': 'الكلمات', 'mektubat': 'المكتوبات', 'lemalar': 'اللمعات', 'sualar': 'الشعاعات',
    'mesnevi': 'المثنوى العربى النورى', 'isarat': 'اشارات الاعجاز فى مظان الايجاز',
    'stgayb': 'سكۀ تصديق غيبى', 'tarihce': 'تاريخچۀ حيات', 'asamusa': 'عصاى موسى',
    'imankufur': 'موازنات الايمان والكفر', 'barla': 'بارلا لاحقه‌سى', 'kastamonu': 'قسطمونى لاحقه‌سى',
    'bcevab': 'بديع الزمان جواب ويرييور', 'dvan': 'ديوان حرب عرفى', 'gencreh': 'گنجلك رهبرى', 'hanimreh': 'خانملر رهبرى',
    'hizmetreh': 'خدمت رهبرى', 'hutbe': 'خطبۀ شاميه', 'konferans': 'قونفرانس', 'latifnukte': 'لطيف نكته‌لر', 'miftah': 'مفتاح الايمان',
    'munazarat': 'مناظرات', 'nurcesme': 'نور چشمه‌سى', 'nuralemi': 'نور عالمنك بر آناختارى', 'nurilkka': 'نورڭ ايلك قاپوسى',
    'sunuhat': 'سنوحات - طلوعات - اشارات', 'elhuccet': 'الحجة الزهراء', 'uhuvvet': 'رسالة الاخوة',
    'emirdag1': 'اميرطاغ لاحقه‌سى - ١', 'emirdag2': 'اميرطاغ لاحقه‌سى - ٢', 'muhakemat': 'محاكمات',
}

AR = '\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF'
AR_RUN = re.compile(f'[{AR}](?:[{AR}\\s\u200c\u200d.,:;!?()«»"\'\\-*0-9]*[{AR}])?')
AR_CH = re.compile(f'[{AR}]')
HARF = re.compile(r'[A-Za-zÀ-ɏ]')
MEAL = re.compile(r'\s*\[(?:Artinya|Meali):\s*((?:[^\[\]]|\[[^\[\]]*\])*)(?:\]|$)')
SON = re.compile(r'[.!?:;…"”»)\]\'’]\s*$')
KUCUK = re.compile(r'^[a-zà-ÿāīūşğçöü]')
AYRAC = re.compile(r'^(?:\*[ \t]*){3,}$|^[-–—_]{3,}$')
# Dipnotun başı: "{(Catatan-1): …", "{(*): …", "{1: …", "{*: …" (client/src/lib/text.jsx ile aynı)
DIPNOT = re.compile(r'^\{(?:\(([^)]*)\)|([\w*-]{1,14})(?=:))[ \t]*:?\s*([\s\S]*?)\}?$')
DIPNOT_BAS = re.compile(r'^\{(?:\(|[\w*-]{1,14}:)')
IMZA = re.compile(r'^(?:Said|Said Nursi|Badiuzzaman|Badiuzzaman Said Nursi|Said Lama|Said Baru)[.]?$')


def jsonl(path):
    with open(path, encoding='utf-8') as f:
        return {r['sayfa']: r.get('metin') or '' for r in map(json.loads, filter(str.strip, f))}


def paragraflar(s):
    return [p.strip() for p in re.split(r'\n[ \t]*\n+', s) if p.strip()]


def arapca_mi(p):
    p = MEAL.sub('', p)
    return bool(AR_CH.search(p)) and not HARF.search(p)


def basliklari_isaretle(tr, basliklar):
    """Tek başına paragraf duran başlıkların başına # koyar (server/seed.js, markHeadings ile aynı)."""
    son = lambda x: re.sub(r'[\s:.…]+$', '', x)
    ps, i = paragraflar(tr), 0
    for ad, lv in basliklar:
        want = son(re.sub(r'\s+', ' ', ad.split('@')[0]).strip())
        for k in range(i, len(ps)):
            q = re.sub(r'\s+', ' ', ps[k])
            if want and len(q) <= len(want) + 3 and not q.startswith('#') and son(q) == want:
                ps[k] = '#' * min(3, lv + 1) + ' ' + ps[k]
                i = k + 1
                break
    return ps


def baglanir(a, b):
    """Sayfa sonundaki paragraf (a) sonraki sayfanın ilk paragrafıyla (b) aynı paragraf mı?"""
    a = a.rstrip()
    if not a or SON.search(a) and not (a[-1] in '"\'”’)' and KUCUK.match(b)):
        return False
    return a[-1] in ',-–—' or bool(KUCUK.match(b)) or len(a) > 90


# ---- LaTeX -------------------------------------------------------------------------
ESC = {'\\': r'\textbackslash{}', '{': r'\{', '}': r'\}', '$': r'\$', '&': r'\&', '#': r'\#',
       '^': r'\^{}', '_': r'\_', '%': r'\%', '~': r'\textasciitilde{}', '﹛': r'\{', '﹜': r'\}'}


def tirnak(s):
    """Düz tırnakları açılış / kapanış tırnağına çevirir."""
    s = re.sub(r'(^|[\s(\[{—–-])"', r'\1“', s).replace('"', '”')
    return re.sub(r"(^|[\s(\[{—–“])'", r'\1‘', s).replace("'", '’')


def esc(s):
    s = ''.join(ESC.get(c, c) for c in s)
    return re.sub('[\u200e\u200f\u00ad]', '', s)


def ar_esc(s):
    # U+06EA kaynakta "çeken esre" yerine kullanılmış; doğrusu U+0656 (bkz. client/src/lib/text.jsx)
    return esc(re.sub(r'\s+', ' ', s).strip()).replace('\u06ea', '\u0656')


def duz(s):
    """Endonezyaca metin; içindeki Arapça ibareler kırmızı ve sağdan sola."""
    s = tirnak(s)
    out, i = [], 0
    for m in AR_RUN.finditer(s):
        out += [esc(s[i:m.start()]), r'\ar{', ar_esc(m.group(0)), '}']
        i = m.end()
    out.append(esc(s[i:]))
    return ''.join(out)


def satir(s):
    """Mealleri ayırarak dizgiye hazırlar."""
    out, i = [], 0
    for m in MEAL.finditer(s):
        out.append(duz(s[i:m.start()]))
        if MEAL_YAZ and m.group(1).strip():
            out.append(r'\meal{' + duz(m.group(1).strip()) + '}')
        i = m.end()
    out.append(duz(s[i:]))
    return ''.join(out)


# ---- Kitabı okuma -------------------------------------------------------------------
def kitap_oku(b):
    klasor = os.path.basename(b['klasor'])
    ind = jsonl(os.path.join(CEVIRI, klasor, f"{b['kod']}_ind.jsonl"))
    tr = jsonl(os.path.join(KUTUP, b['klasor'], f"{b['kod']}.jsonl"))
    buyuk = b['grup'] == 'buyuk'
    fihrist = {}
    for e in json.load(open(os.path.join(KUTUP, b['klasor'], 'fihrist.json'), encoding='utf-8')):
        fihrist.setdefault(e['sayfa'], []).append((e['baslik'], e.get('seviye') or 0))
    items = []
    for no in sorted(ind):
        ps = paragraflar(ind[no])
        if not ps or (no == b['ilk_sayfa'] and not any(AR_CH.search(x) for x in ps)):
            continue  # kitabın kendi iç kapağı: yerine bizimki var
        trp = basliklari_isaretle(re.sub(r'\s*#sayfa\d+[\s\S]*$', '', tr.get(no, '')), fihrist.get(no, []))
        esit = len(trp) == len(ps)
        i = 0
        while i < len(ps):
            x, bas = ps[i], i
            h = re.match(r'^(#{1,3})[ \t]+', x) or (esit and '\n' not in x and len(x) <= 200 and re.match(r'^(#{1,3})[ \t]+', trp[i]))
            if DIPNOT_BAS.match(x):
                j = i
                while not ps[j].endswith('}') and j + 1 < len(ps) and j - i <= 8 and not DIPNOT_BAS.match(ps[j + 1]):
                    j += 1
                if ps[j].endswith('}'):
                    x, i = '\n\n'.join(ps[i:j + 1]), j
                items.append(dict(t='fn', x=x, no=no))
            elif h and HARF.search(x):
                lv = len(h.group(1))
                t = ('chapter', 'section', 'sub')[lv - 1] if buyuk else ('section', 'section', 'sub')[lv - 1]
                items.append(dict(t=t, x=re.sub(r'\s+', ' ', re.sub(r'^#{1,3}[ \t]+', '', x)), lv=lv - 1, no=no))
            else:
                items.append(dict(t='par', x=x, no=no, ilk=bas == 0))
            i += 1

    # Sayfa sonunda (ya da araya giren dipnotta) yarım kalan paragrafı devamıyla birleştir; aradaki dipnotlar arkaya düşer.
    out = []
    for it in items:
        if it['t'] == 'par' and out and (it['ilk'] or out[-1]['t'] == 'fn'):
            k = len(out) - 1
            while k > 0 and out[k]['t'] == 'fn':
                k -= 1
            p = out[k]
            if p['t'] == 'par' and p['no'] == it['no'] - (1 if it['ilk'] else 0) and not any(arapca_mi(q) or AYRAC.match(q) or '\n' in q for q in (p['x'], it['x'])) \
                    and baglanir(MEAL.sub('', p['x']), it['x']):
                p['x'] += ' ' + it['x']
                p['no'] = it['no']
                continue
        # Yeni sayfadan başlayan bölümün hemen önündeki ayraç boş sayfada tek başına kalmasın
        if it['t'] == 'chapter' and out and out[-1]['t'] == 'par' and AYRAC.match(out[-1]['x']):
            out.pop()
        out.append(it)
    return out


# ---- LaTeX belgesi --------------------------------------------------------------------
PREAMBLE = r"""\documentclass[twoside,openany]{book}
\usepackage[a5paper,inner=48pt,outer=48pt,top=66pt,bottom=42pt,headsep=16pt,headheight=14pt]{geometry}
\usepackage{fontspec}
\usepackage{polyglossia}
\setdefaultlanguage{indonesian}
\setmainfont{TeX Gyre Pagella}
\newfontfamily\arfont[Script=Arabic,Scale=1.1]{Amiri}
\usepackage{xcolor}
\definecolor{yesil}{HTML}{1E4A3C}
\definecolor{kirmizi}{HTML}{B3202C}
\definecolor{altin}{HTML}{B8913A}
\definecolor{gri}{HTML}{555555}
\usepackage{graphicx}
\usepackage{tikz}
\usepackage{pgfornament}
\usepackage{fancyhdr}
\usepackage{needspace}
\usepackage[hidelinks,bookmarksopen=true,bookmarksopenlevel=0,pdfencoding=auto,unicode]{hyperref}
\usepackage{microtype}
\TeXXeTstate=1
\renewcommand{\normalsize}{\fontsize{10.6}{16.4}\selectfont}
\renewcommand{\small}{\fontsize{9.2}{13.8}\selectfont}
\setlength{\parindent}{1.35em}
\setlength{\parskip}{0pt}
\setlength{\emergencystretch}{2.2em}
\tolerance=1200
\clubpenalty=8000 \widowpenalty=8000
\raggedbottom
\newcommand{\ar}[1]{{\arfont\color{kirmizi}\beginR #1\endR}}
\newcommand{\meal}[1]{{\small\color{gri}(#1)}}
\newcommand{\cizgi}{{\color{altin}\pgfornament[width=3.4cm]{88}}}
\newcommand{\susle}{{\color{altin}\pgfornament[width=1.8cm]{84}}}
\newcommand{\kisacizgi}{{\color{altin}\rule{1.6cm}{0.4pt}}}
\newcommand{\basbilgi}{}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[LE,RO]{\small\thepage}
\fancyhead[C]{\footnotesize\color{yesil}\basbilgi}
\renewcommand{\headrulewidth}{0.4pt}
\renewcommand{\headrule}{{\color{altin}\hrule height \headrulewidth width\headwidth}\vskip-\headrulewidth}
\fancypagestyle{bolum}{\fancyhf{}\fancyhead[LE,RO]{\small\thepage}\renewcommand{\headrulewidth}{0pt}\renewcommand{\headrule}{}}
\newcounter{yer}
\newcommand{\imle}[2]{\stepcounter{yer}\phantomsection\pdfbookmark[#1]{#2}{yer.\theyer}}
\newenvironment{arpar}{\par\smallskip\begin{center}\fontsize{13.6}{25}\selectfont}{\end{center}\smallskip}
\newenvironment{siir}{\par\smallskip\begin{center}\itshape\color{gri}}{\end{center}\smallskip}
"""


def kapak_jpg(kod, tmp):
    im = Image.open(os.path.join(KUTUP, 'kapaklar_ind', f'{kod}.webp')).convert('RGBA')
    zemin = Image.new('RGBA', im.size, im.getpixel((im.width // 2, 6)))
    im = Image.alpha_composite(zemin, im).convert('RGB')
    w, h = im.size
    im = im.crop((0, 0, w, h))
    # A5 (1:1,4189) ile kapağın oranı (1:1,5) farklı: üstten ve alttan biraz kırpılır, kalanı esnetilir
    kes = max(0, (h - round(w * (595.28 / 419.53 + 1.5) / 2)) // 2)
    out = os.path.join(tmp, 'kapak.jpg')
    im.crop((0, kes, w, h - kes)).save(out, quality=88, optimize=True)
    return out


def ic_kapak(ad, kod):
    boyut = 27 if len(ad) <= 14 else 22 if len(ad) <= 22 else 18
    ar_ad = r'{\arfont\fontsize{18}{28}\selectfont\color{kirmizi}\beginR %s\endR\par}' % esc(AR_AD[kod]) if kod in AR_AD else ''
    return r"""
\thispagestyle{empty}
\begin{center}
\vspace*{36pt}
{\arfont\fontsize{19}{30}\selectfont\color{kirmizi}\beginR بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحٖيمِ\endR\par}
\vskip 26pt \cizgi \par\vskip 28pt
{\bfseries\fontsize{%d}{%d}\selectfont\color{yesil}%s\par}
\vskip 10pt %s
\vskip 20pt \susle \par\vskip 16pt
{\small\color{yesil}DARI KOLEKSI RISALAH NUR\par}
\vfill
{\small\itshape\color{gri}Karya\par}\vskip 4pt
{\large\bfseries\color{yesil}%s\par}
\vskip 22pt
{\small\color{gri}Terjemahan bahasa Indonesia\par}
\vspace*{30pt}
\end{center}
\clearpage
""" % (boyut, int(boyut * 1.4), esc(ad), ar_ad, YAZAR)


def kisa(s, n=46):
    s = MEAL.sub('', s).strip().rstrip(':')
    s = AR_RUN.sub('', s).strip()
    s = tirnak(re.sub(r'\s+', ' ', s))
    return s if len(s) <= n else s[:n].rsplit(' ', 1)[0] + '…'


def dipnot(x):
    m = DIPNOT.match(x)
    etiket = (m.group(1) or m.group(2) or '').strip()
    parca = []
    for k, p in enumerate(paragraflar(m.group(3))):
        bas = r'{\bfseries\color{yesil}(%s):}\enspace ' % esc(etiket) if k == 0 and etiket else ''
        if arapca_mi(p):
            parca.append((r'\par\noindent ' + bas if bas else '') + r'\par{\centering\ar{%s}\par}' % ar_esc(MEAL.sub('', p)))
        else:
            parca.append((r'\par\noindent ' if k == 0 else r'\par ') + bas + satir(re.sub(r'\s*\n\s*', ' ', p)))
    return (r'\par\vskip 8pt plus 2pt\noindent{\color{altin}\rule{2.2cm}{0.4pt}}\par\vskip 2pt'
            r'\begin{list}{}{\leftmargin=1.2em\rightmargin=1.2em\itemindent=0pt\listparindent=1.2em'
            r'\topsep=0pt\parsep=0pt}\small\item[]' + ''.join(parca) + r'\end{list}\vskip 4pt plus 2pt')


def paragraf(x):
    if AYRAC.match(x):
        return r'\par\vskip 4pt{\centering\susle\par}\vskip 4pt'
    if arapca_mi(x):
        lines = [ar_esc(l) for l in MEAL.sub('', x).split('\n') if l.strip()]
        meal = [m.group(1).strip() for m in MEAL.finditer(x)] if MEAL_YAZ else []
        return r'\begin{arpar}\color{kirmizi}\arfont ' + r'\\'.join(r'\beginR ' + l + r'\endR' for l in lines) + \
            ''.join(r'\par{\small\color{gri}%s\par}' % duz(m) for m in meal) + r'\end{arpar}'
    if '\n' in x:
        lines = [l.strip() for l in x.split('\n') if l.strip()]
        if len(lines) > 1 and all(len(l) <= 75 for l in lines):
            return r'\begin{siir}' + r'\\'.join(satir(l) for l in lines) + r'\end{siir}'
        x = ' '.join(lines)
    if IMZA.match(x):
        return r'\par{\raggedleft\itshape\color{yesil}%s\par}' % satir(x)
    return r'\par ' + satir(x)


def belge(b, items, ad, kapak):
    out = [PREAMBLE,
           r'\hypersetup{pdftitle={%s},pdfauthor={%s},pdfsubject={Koleksi Risalah Nur (Risale-i Nur) — terjemahan bahasa Indonesia}}' % (esc(ad), YAZAR),
           r'\begin{document}',
           r'\thispagestyle{empty}\AddToHookNext{shipout/background}{\put(0pt,-\paperheight){\includegraphics[width=\paperwidth,height=\paperheight]{%s}}}\null\clearpage' % kapak,
           ic_kapak(ad, b['kod']), r'\setcounter{page}{1}', r'\renewcommand{\basbilgi}{%s}' % esc(ad), r'\normalsize']
    govde, ar_bas = len(out), None
    for it in items:
        t, x = it['t'], it['x']
        if t == 'chapter':
            # Bölümden hemen önceki kısa Arapça satırlar (besmele vb.) bölümle birlikte yeni sayfaya geçer
            if ar_bas is None:
                if len(out) > govde:
                    out.append(r'\clearpage')
            elif ar_bas > govde:
                out.insert(ar_bas, r'\clearpage')
            boyut = 19 if len(x) <= 22 else 15 if len(x) <= 44 else 13
            out.append(r'\renewcommand{\basbilgi}{%s}\thispagestyle{bolum}\imle{0}{%s}' % (esc(kisa(x)), esc(kisa(x, 90)))
                       + r'\begin{center}\vspace*{10pt}\cizgi\par\vskip 14pt{\bfseries\fontsize{%d}{%d}\selectfont\color{yesil}%s\par}'
                         r'\vskip 12pt\susle\par\vskip 6pt\end{center}' % (boyut, int(boyut * 1.5), satir(x)))
        elif t == 'section':
            out.append(r'\par\needspace{6\baselineskip}\vskip 12pt plus 6pt\imle{%d}{%s}' % (it['lv'], esc(kisa(x, 90)))
                       + r'\begin{center}{\bfseries\fontsize{12.5}{20}\selectfont\color{yesil}%s\par}\vskip 4pt\kisacizgi\par\end{center}\nopagebreak' % satir(x))
        elif t == 'sub':
            out.append(r'\par\needspace{4\baselineskip}\vskip 6pt plus 2pt\imle{2}{%s}{\noindent\bfseries\color{yesil}%s\par}\nopagebreak' % (esc(kisa(x, 90)), satir(x)))
        elif t == 'fn':
            out.append(dipnot(x))
        else:
            out.append(paragraf(x))
        if t == 'par' and arapca_mi(x) and len(x) < 160:
            ar_bas = len(out) - 1 if ar_bas is None else ar_bas
        else:
            ar_bas = None
    return '\n'.join(out + [r'\end{document}'])


def adlari():
    return json.load(open(os.path.join(CEVIRI, '_fihrist', 'kitaplar.json'), encoding='utf-8'))


def dosya_adi(b):
    ad = adlari()[b['kod']].translate(str.maketrans('çğıöşüâîûÇĞİÖŞÜÂÎÛ', 'cgiosuaiuCGIOSUAIU'))
    return f"{b['sira']:02d}_{re.sub(r'[^A-Za-z0-9]+', '_', ad.replace(chr(39), '')).strip('_')}.pdf"


def derle(b, ad):
    tmp = tempfile.mkdtemp(prefix=f"pdf_{b['kod']}_")
    try:
        items = kitap_oku(b)
        with open(os.path.join(tmp, 'k.tex'), 'w', encoding='utf-8') as f:
            f.write(belge(b, items, ad, kapak_jpg(b['kod'], tmp)))
        for _ in range(2):
            r = subprocess.run(['xelatex', '-interaction=nonstopmode', '-halt-on-error', 'k.tex'], cwd=tmp, capture_output=True, text=True, errors='replace')
            log = open(os.path.join(tmp, 'k.log'), encoding='utf-8', errors='replace').read()
            if r.returncode:
                i = log.find('\n!')
                raise RuntimeError(f"{b['kod']}: xelatex hata verdi\n{log[i:i + 1200]}")
        shutil.copyfile(os.path.join(tmp, 'k.pdf'), os.path.join(CIKTI, dosya_adi(b)))
        eksik = sorted(set(re.findall(r'Missing character: There is no (.)', log)))
        sayfa = re.findall(r'\((\d+) pages', log)
        return f"{b['kod']}: {sayfa[-1] if sayfa else '?'} sayfa, bölüm {sum(i['t'] == 'chapter' for i in items)}, başlık {sum(i['t'] in ('section', 'sub') for i in items)}" + (f", EKSİK KARAKTER: {' '.join(eksik)}" if eksik else '')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def liste_yaz(kitaplar, adlar):
    liste = [dict(file=dosya_adi(b), title=b['ad'], titleInd=adlar[b['kod']], author='Bedîüzzaman Said Nursî', lang='ind', book=b['kod'],
                  description=f"Risale-i Nur Külliyatı'ndan «{b['ad']}» kitabının Endonezyaca çevirisi. Kitabın tamamı tek dosyada.",
                  descriptionInd=f"Terjemahan Indonesia buku “{adlar[b['kod']]}” dari Koleksi Risalah Nur. Seluruh buku dalam satu berkas.")
             for b in kitaplar if os.path.exists(os.path.join(CIKTI, dosya_adi(b)))]
    with open(os.path.join(CIKTI, 'liste.json'), 'w', encoding='utf-8') as f:
        json.dump(liste, f, ensure_ascii=False, indent=1)
        f.write('\n')


def main():
    kitaplar = json.load(open(os.path.join(KUTUP, 'kitaplar.json'), encoding='utf-8'))
    adlar = adlari()
    kodlar = [a for a in sys.argv[1:] if not a.startswith('--')]
    if not kodlar and not {'--hepsi', '--liste'} & set(sys.argv):
        print(__doc__)
        return
    bilinmeyen = set(kodlar) - {b['kod'] for b in kitaplar}
    if bilinmeyen:
        raise SystemExit(f'Bilinmeyen kitap: {", ".join(bilinmeyen)}')
    sec = [] if '--liste' in sys.argv else [b for b in kitaplar if not kodlar or b['kod'] in kodlar]
    with ThreadPoolExecutor(3) as ex:
        for sonuc in ex.map(lambda b: derle(b, adlar[b['kod']]), sec):
            print(sonuc, flush=True)
    liste_yaz(kitaplar, adlar)


if __name__ == '__main__':
    main()
