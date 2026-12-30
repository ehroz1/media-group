#!/usr/bin/env python3
"""Builds every inner page from _build/content/*.json (texts of wemedia.group) and the shell of index.html.

Run:  python3 _build/build.py      (needs beautifulsoup4, lxml)
Header, menu, footer and the action bar are taken from index.html, so edit them there and rebuild.
"""
import glob, json, os, re, html
from bs4 import BeautifulSoup

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SITE = 'https://wemedia.group'
DIM = json.load(open(f'{HERE}/images.json'))
PAGES = {}
for f in glob.glob(f'{HERE}/content/*.json'):
    d = json.load(open(f))
    PAGES[d['path'].strip('/')] = d

# ---------- helpers ----------
def soup(s): return BeautifulSoup(s, 'lxml')
def inner(e): return e.decode_contents().strip() if e else ''
def txt(e): return re.sub(r'\s+', ' ', e.get_text(' ', strip=True)) if e else ''
def esc(s): return html.escape(s, quote=True)

def nb(s):
    """Headings: a short word never ends a line."""
    return re.sub(r'(?<![\w&])((?:[А-Яа-яЁё]{1,2}|для|что|как|при|без|над|под|или)) (?=\S)', '\\1\u00a0', s)

def local(url, base):
    """Links to pages that exist here become relative; the rest stay on wemedia.group."""
    if not url.startswith(SITE): return url
    m = re.match(r'/?([^?#]*)(.*)$', url[len(SITE):])
    path, tail = m.group(1).strip('/'), m.group(2)
    if path == '': return base + tail if base != './' or tail else './'
    return f'{base}{path}/{tail}' if path in PAGES else url

def relink(s, base):
    return re.sub(r'href="(https://wemedia\.group[^"]*)"', lambda m: f'href="{local(m.group(1), base)}"', s)

def glue(s):
    """Numbers never break from their units or thousands. Text only, tags untouched."""
    f = lambda t: re.sub(r'(?<=\d) (?=\d{3}(?!\d)|млн|млрд|трлн|тыс)|(?<=Город) (?=24)|(?<=Gorod) (?=24)', '\u00a0', t)
    return re.sub(r'>[^<]+<', lambda m: f(m.group(0)), s)

def arrowless(s): return re.sub(r'\s*[→↗]\s*$', '', s)

def img(key, base, alt='', sizes='', small=False, lazy=True, cls=''):
    w, h = DIM[key]
    src = f'{base}img/site/{key}.webp'
    ss = ''
    if small and key + '-s' in DIM and DIM[key + '-s'][0] < w:
        sw = DIM[key + '-s'][0]
        ss = f' srcset="{base}img/site/{key}-s.webp {sw}w, {src} {w}w" sizes="{sizes}"'
    load = ' loading="lazy" decoding="async"' if lazy else ' fetchpriority="high"'
    c = f' class="{cls}"' if cls else ''
    return f'<img{c} src="{src}"{ss} alt="{esc(alt)}" width="{w}" height="{h}"{load}>'

# The icon of the platform stands where «@» or its address was
HOSTS = {'instagram.com': 'instagram', 'tiktok.com': 'tiktok', 'youtube.com': 'youtube', 't.me': 'telegram', 'facebook.com': 'facebook', 'threads.com': 'threads', 'threads.net': 'threads', 'linkedin.com': 'linkedin'}
NAMES = {'tiktok': 'TikTok', 'youtube': 'YouTube', 'linkedin': 'LinkedIn'}
ICON = '<i class="ic ic-{}" aria-hidden="true"></i>'
def icons(s):
    def link(m):
        a, body = m.groups(); host = re.search(r'href="https?://(?:www\.)?([^/"]+)', a)
        n = HOSTS.get(host.group(1)) if host else None
        if not n or 'class="ic ' in body: return m.group(0)
        i = ICON.format(n)
        if '</b><span>' in body: body = re.sub(r'<span>@?', f'<span>{i}', body)            # windows with accounts
        elif re.match(r'\s*(<\w+>)*@', body): body = body.replace('@', i, 1)                # @name
        elif re.match(r'(www\.)?' + re.escape(host.group(1)) + '/', body): body = i.replace('aria-hidden="true"', f'role="img" aria-label="{NAMES.get(n, n.title())}"') + body.rstrip('/').split('/')[-1].lstrip('@')  # t.me/name
        return a + body + '</a>'
    s = re.sub(r'(<a [^>]*>)((?:(?!</a>).)*)</a>', link, s, flags=re.S)
    return re.sub(r'(Instagram|Telegram|TikTok|YouTube|Threads) @(?=\w)', lambda m: m[1] + ' ' + ICON.format(m[1].lower()), s)  # plain text

# ---------- shell ----------
INDEX = open(f'{ROOT}/index.html').read()
# index.html itself: keep its links pointing at our own pages
NEW = re.sub(r'(<h[23][^>]*>)([^<]+)(?=</h)', lambda m: m.group(1) + nb(m.group(2)), icons(glue(relink(INDEX, './'))))
if NEW != INDEX: open(f'{ROOT}/index.html', 'w').write(NEW); INDEX = NEW
SHELL_TOP = INDEX[INDEX.index('<body>') + 6:INDEX.index('<main id="main"')]
SHELL_END = INDEX[INDEX.index('</main>') + 7:]
# The pinned «Получить медиаплан / Обсудить партнёрство» pair is for pages that sell; people come to these to read
NO_CTA = {'news', 'topics', 'team', 'privacy', 'contact', 'press', '404'}
SHELL_END_PLAIN = re.sub(r'\s*<!--[^>]*-->\s*<aside class="cta".*?</aside>', '', SHELL_END, flags=re.S)
assert SHELL_END_PLAIN != SHELL_END
LOGOS = re.search(r'<ul class="logos" aria-label="Нам доверяют">.*?</ul>', INDEX, re.S).group(0)

def shell(part, base, path):
    part = part.replace('href="./"', f'href="{base}"')
    part = re.sub(r'(href|src)="\./', rf'\1="{base}', part)
    part = part.replace(' aria-current="page"', '').replace('class="is-ink" ', '')
    part = part.replace('href="#sec-main" tabindex="-1" draggable="false">Главная', 'href="#main" tabindex="-1" draggable="false">')
    top = path.split('/')[0] if path else ''
    if top == 'topics': top = 'news'
    cur = 'page' if path == top else 'true'
    part = part.replace(f'<a href="{base}{top}/">', f'<a href="{base}{top}/" aria-current="{cur}">')
    # the language switch opens the same page
    part = re.sub(r'<a href="[^"]*" hreflang="ru"', f'<a href="{base}{path}/" hreflang="ru"', part)
    return part.replace('href="https://wemedia.group/en"', f'href="https://wemedia.group/en/{path}"')

# ---------- pieces ----------
BRAND = {  # photo and white logo of every media
    'weproject': ('weproject', 'we-project_white', 'WEproject', 'bm-we'),
    'the-tech': ('the-tech', 'the-tech_white', 'The Tech', 'bm-tech'),
    'gorod24': ('almaty', 'gorod24_white', 'Город 24', 'bm-g24'),
    'office': ('office', 'office_white', 'OFFICE', 'bm-off'),
    'educational-bridge': ('edu-oxford', 'edubridge-logo_white', 'Educational Bridge', 'bm-edu'),
}
RAIL = {
    'Что мы делаем для клиентов': 'Услуги', 'Наши медиа': 'Медиа', 'Наши партнёры': 'Партнёры',  # short names for the pill on the right line
    'Наша аудитория и во что мы верим': 'Аудитория', 'WE Media Group в цифрах': 'В цифрах', 'Профессиональные комьюнити': 'Комьюнити',
    'Руководители направлений и редакции': 'Редакции', 'Операционная команда': 'Команда', 'С кем мы работаем': 'Клиенты',
    'IT-парки и технологические хабы': 'Партнёры', 'Нам доверяют': 'Клиенты', 'Последнее из региона': 'Новости',
    'Новости компании': 'Компания', 'Новости региона по странам': 'По странам', 'Экономика в 2026 году': 'Экономика',
    'Ключевые события': 'События', 'Партнёры и признание': 'Признание', 'Университеты, которые уже с нами': 'Университеты',
    'Последние проекты': 'Проекты', 'WE Media Group здесь': 'Рынок', 'Политика обработки персональных данных': 'Политика',
    'Educational Bridge': 'Edu Bridge',
}
def rail(h):
    if h.startswith('Зачем'): return 'Зачем'
    if h.startswith(('Кто читает', 'Кто смотрит', 'Кто в ')): return 'Аудитория'
    return RAIL.get(h, h)

class Page:
    def __init__(s, path):
        s.path, s.d = path, PAGES[path]
        s.base = '../' * (path.count('/') + 1)
        s.m = soup(s.d['main']).main
        s.out, s.n = [], 0
        for a in s.m('a', href=True):
            a['href'] = local(a['href'], s.base)
            if a['href'].startswith('http'): a['target'] = '_blank'; a['rel'] = 'noopener noreferrer'

    def add(s, body, label=None, cls='block block--tight', id=None):
        s.n += 1
        lab = f' data-label="{esc(rail(label))}"' if label else ''
        s.out.append(f'<section class="{cls}" id="{id or f"s{s.n}"}"{lab}>\n{body}\n</section>')

    def crumbs(s):
        return '<nav class="crumbs" aria-label="Навигационная цепочка">' + ' <span>/</span> '.join(
            f'<a href="{a["href"]}">{txt(a)}</a>' for a in s.m.select('.crumbs a')) + '</nav>'

    def head(s, extra=''):
        """Plain page head: path, title, one line of text."""
        h, l = s.m.h1, s.m.select_one('.page-head .lede')
        size = ' ph-title--long' if len(txt(h)) > 24 else ''
        lede = f'<p class="ph-lede">{inner(l)}</p>' if l else ''
        s.add(f'{s.crumbs()}\n<div class="ph-in"><h1 class="ph-title{size}">{nb(inner(h))}</h1>{lede}</div>{extra}', txt(h), 'ph')

    def html(s):
        t, d = esc(s.d['title']), esc(s.d['desc'])
        b = s.base
        desc = f'\n  <meta name="description" content="{d}">\n  <meta property="og:description" content="{d}">' if d else ''
        ph = ' has-photo' if 'panel--page' in s.out[0] or 'at-head' in s.out[0] else ''
        kind = s.path.split('/')[0]
        return f'''<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{t}</title>{desc}
  <meta property="og:title" content="{t}">
  <meta property="og:url" content="{SITE}/{s.path}">
  <meta property="og:site_name" content="WE Media Group">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:type" content="{'article' if s.path.startswith('news/') else 'website'}">
  <meta name="theme-color" content="#FCFCFC">
  <link rel="sitemap" type="application/xml" href="https://wemedia.group/sitemap.xml">
  <link rel="alternate" type="text/plain" title="llms.txt" href="https://wemedia.group/llms.txt">
  <link rel="preload" href="{b}fonts/inter-tight-cyrillic.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="{b}fonts/inter-tight-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="{b}styles.css">
  <link rel="stylesheet" href="{b}pages.css">
</head>
<body class="inner page-{kind}{ph}{" by-" + s.path.split("/")[1] if s.path.startswith("media/") else ""}">{shell(SHELL_TOP, b, s.path)}<main id="main" tabindex="-1">

{icons(glue(windows(s, chr(10).join(s.out))))}

  </main>{shell(SHELL_END_PLAIN if kind in NO_CTA else SHELL_END, b, s.path)}'''

    def save(s):
        d = f'{ROOT}/{s.path}'
        os.makedirs(d, exist_ok=True)
        open(f'{d}/index.html', 'w').write(s.html())

def head2(t, note=''):
    return f'<div class="head"><h2 class="h">{nb(t)}</h2>{note}</div>'

def more(sec):
    a = sec.select_one('.sec-title a.label')
    return f'<a class="arrow" href="{a["href"]}">{arrowless(txt(a))}</a>' if a else ''

def figs(e):
    r = ''
    for d in e.find_all('div', recursive=False):
        for u in d.select('sup'):
            if re.search('[а-я]', txt(u)): u.name = 'small'  # «млрд» is a unit, not an index
        if d.b: r += f'<div class="fig"><b>{inner(d.b)}</b><span>{inner(d.span)}</span></div>'
    return f'<div class="figs">{r}</div>'

def notes(ul, cols=None):
    li = ul.find_all('li', recursive=False)
    r = ''
    for l in li:
        r += f'<li><h3>{nb(inner(l.h3))}</h3><p>{inner(l.p)}</p></li>'
    return f'<ul class="notes" style="--cols: {cols or (4 if len(li) == 4 else 3)}">{r}</ul>'

def rows(ul, cls=''):
    return f'<ul class="rows {cls}">' + ''.join(f'<li>{inner(l)}</li>' for l in ul.find_all('li', recursive=False)) + '</ul>'

def links(ul):
    return '<ul class="rows rows--links">' + ''.join(
        f'<li><a href="{l.a["href"]}" target="_blank" rel="noopener noreferrer">{"" if "/" in txt(l.a) else ICON.format("site")}{arrowless(txt(l.a))}</a></li>' for l in ul('li')) + '</ul>'

def band(p, sec):
    """The closing call: one big line and the two actions."""
    a = sec.select('.btn-row a')
    p.add(f'<p class="band-text">{nb(inner(sec.select_one(".statement")))}</p>\n<div class="arrows btns">'
          f'<a class="arrow" href="{a[0]["href"]}">{txt(a[0])}</a><a class="arrow arrow--muted" href="{a[1]["href"]}">{txt(a[1])}</a></div>', None, 'band', 'band')

def pager(p, sec):
    a = sec.select('.pager a')
    t = [txt(x).strip('←→ ') for x in a]
    p.add(f'<nav class="pager" aria-label="Соседние страницы"><a class="prev" href="{a[0]["href"]}">{t[0]}</a>'
          f'<a href="{a[1]["href"]}">{t[1]}</a><a class="next" href="{a[2]["href"]}">{t[2]}</a></nav>')

# ---------- news ----------
ART = {}
def art(slug):
    """What a card needs to know about a post, read from the post itself."""
    if slug not in ART:
        m = soup(PAGES['news/' + slug]['main']).article
        c = m.select_one('.cover img')
        ART[slug] = dict(slug=slug, cover=c['src'][5:] + '-16' if c else None, date=m.time['datetime'], when=txt(m.time),
                         tags=[txt(t) for t in m.select('.meta .ftag')], region=bool(m.select_one('.meta a.ftag[href*="/countries/"]')),
                         title=inner(m.h1))
    return ART[slug]
def slug_of(a): return re.search(r'news/([^/"?#]+)', a['href']).group(1)

def tile(a, base):
    """Posts without a photo get the logo of their media on black."""
    t = ' '.join(a['tags']) + ' ' + a['title']
    f, alt, c = ('the-tech_white', 'The Tech', 'bm-tech') if 'The Tech' in t else ('we-project_white', 'WEproject', 'bm-we') if 'WEproject' in t else ('', '', '')
    if f: return f'<span class="shot shot--logo"><img class="{c}" src="{base}logos/{f}.svg" alt="" width="160" height="40" loading="lazy" decoding="async"></span>'
    return f'<span class="shot shot--logo">{LOGO}</span>'
LOGO = re.search(r'<svg class="logo-svg".*?</svg>', INDEX, re.S).group(0)

def card(li, base, tag='h3'):
    a = art(slug_of(li.h3.a))
    ph = f'<span class="shot">{img(a["cover"], base, "", "(max-width: 860px) 95vw, 29vw", True)}</span>' if a['cover'] else tile(a, base)
    ft = txt(li.select_one('.fmeta')); p = li.select_one('div > p')
    return (f'<li>{ph}<time datetime="{a["date"]}">{txt(li.time)}</time>' + (f'<span class="tag">{ft}</span>' if ft else '') +
            f'<div><{tag}><a href="{li.h3.a["href"]}">{inner(li.h3.a)}</a></{tag}>' + (f'<p>{inner(p)}</p>' if p else '') + '</div></li>')

def cards(lis, base, cols=3, tag='h3', id=''):
    return f'<div class="topics cards"{id}><ol style="--cols: {cols}">' + ''.join(card(l, base, tag) for l in lis) + '</ol></div>'

def feed(lis, tag='h3'):
    """Regional news: a ruled list, no photos."""
    r = ''
    for l in lis:
        a, src, f, p = art(slug_of(l.h3.a)), l.select_one('.fsrc'), l.select_one('.ftag'), l.select_one('div > p')
        r += (f'<li><div class="fd-meta"><time datetime="{a["date"]}">{txt(l.time)}</time>' +
              (f'<a href="{f["href"]}">{txt(f)}</a>' if f and f.name == 'a' else '') + '</div>'
              f'<{tag}><a href="{l.h3.a["href"]}">{inner(l.h3.a)}</a></{tag}><div class="fd-text">' + (f'<p>{inner(p)}</p>' if p else '') +
              (f'<a class="src" href="{src["href"]}" target="_blank" rel="noopener noreferrer">{arrowless(txt(src))}</a>' if src else '') + '</div></li>')
    return f'<ol class="feed">{r}</ol>'

# ---------- templates ----------
def photo(name, base, lazy=True, w=1400, h=788, tall=True):
    t = f'<source media="(max-aspect-ratio: 13/20)" srcset="{base}img/{name}-tall.webp">' if tall and os.path.exists(f'{ROOT}/img/{name}-tall.webp') else ''
    return f'<picture>{t}<img class="panel-bg" src="{base}img/{name}.webp" alt="" width="{w}" height="{h}"' + (' loading="lazy" decoding="async">' if lazy else ' fetchpriority="high">') + '</picture>'

def shot(name, base, sizes, W=(900, 1800), r=(16, 9), lazy=True):
    """Photo from img/photo, decorative, so no alt text."""
    h = round(W[-1] * r[1] / r[0])
    return (f'<img src="{base}img/photo/{name}-{W[-1]}.webp" srcset="' + ', '.join(f'{base}img/photo/{name}-{w}.webp {w}w' for w in W) +
            f'" sizes="{sizes}" alt="" width="{W[-1]}" height="{h}"' + (' loading="lazy" decoding="async">' if lazy else ' fetchpriority="high">'))

def wide(p, name, lazy=True, attr='', sizes='100vw'):
    p.out.append(f'<div class="wide-photo wide-photo--in"{attr}>{shot(name, p.base, sizes, lazy=lazy)}</div>')

# «История компании»: put the paragraphs here, one string each, when the client sends them
HISTORY = ['Скоро здесь появится история компании.']

def about(p):
    p.head()
    S = p.m('section')
    p.add(f'<div class="duo"><p class="lead">{inner(S[0].select_one(".lede"))}</p><p>{inner(S[0].select_one(".muted"))}</p></div>', cls='block')
    p.out.append(f'<div class="wide-photo">{photo("hero", p.base, w=2048, h=1152, tall=False)}</div>')
    s = S[1]; L = s.select('.lede')
    p.add(head2(txt(s.h2)) + f'<div class="duo"><p class="lead">{inner(L[0])}</p><p>{inner(L[1])}</p></div>' + notes(s.select_one('.dirs')) +
          f'<p class="lead lead--wide lead--end">{inner(L[2])}</p>', txt(s.h2), 'block')
    s = S[2]
    p.add(head2(txt(s.h2)) + '<div class="trio">' + ''.join(f'<p>{inner(x)}</p>' for x in s.select('.prose p')) + '</div>', txt(s.h2))
    wide(p, 'office')
    s = S[3]
    p.add(head2(txt(s.h2)) + figs(s.select_one('.figs')) + f'<p class="foot-note">{inner(s.select_one(".wide span"))}</p>', txt(s.h2))
    s = S[4]; acc = ''
    for i, l in enumerate(s.select('.numbered > li')):
        b = l.b.extract()
        acc += f'<details{" open" if i == 0 else ""}><summary><h3>{inner(b)}</h3></summary><p>{inner(l.div)}</p></details>'
    p.add(head2(txt(s.h2)) + f'<div class="acc">{acc}</div>', txt(s.h2))
    p.add(head2('История компании') + '<div class="story">' + ''.join(f'<p>{x}</p>' for x in HISTORY) + '</div>', 'История', id='history')
    s = S[5]
    p.add(head2(txt(s.h2)) + f'<p class="lead lead--wide">{inner(s.select_one(".lede"))}</p>', txt(s.h2))
    band(p, S[6])

# Telegram channels of the communities, in the order of the list on the page
CHANNELS = [('WE Trends', 'we_trends'), ('HR Кухня', 'hr_kuhnya'), ('Карьерные каналы', 'rabotavmediawe')]

def media(p):
    p.head(); S = p.m('section'); r = ''
    for b in S[0].select('.brand'):
        a = b.select_one('.more a'); slug = a['href'].strip('/').split('/')[-1]; ph, lg, nm, c = BRAND[slug]
        t = b.select('p')[0]
        r += (f'<article class="mb by-{slug}"><a class="mb-photo" href="{a["href"]}" tabindex="-1" aria-hidden="true"><img src="{p.base}img/{ph}.webp" alt="" width="1400" height="788" loading="lazy" decoding="async">'
              f'<img class="mb-logo {c}" src="{p.base}logos/{lg}.svg" alt="" loading="lazy" decoding="async"></a>'
              f'<div class="mb-text"><p class="idx">{txt(b.select_one(".label"))}</p><h2>{txt(b.h2)}</h2><p>{inner(t)}</p><a class="arrow" href="{a["href"]}">{arrowless(txt(a))}</a></div></article>')
    p.add(r, None, 'block block--flush')
    li = S[1].ul.find_all('li', recursive=False)
    assert len(li) == len(CHANNELS) and all(txt(l).startswith(n) for l, (n, _) in zip(li, CHANNELS))
    p.add(head2(txt(S[1].h2)) + '<ul class="rows rows--big rows--tg">' + ''.join(
        f'<li><span>{inner(l)}</span><a href="https://t.me/{t}" target="_blank" rel="noopener noreferrer" aria-label="{n} в Telegram: @{t}">@{t}</a></li>' for l, (n, t) in zip(li, CHANNELS)) + '</ul>', txt(S[1].h2))
    band(p, S[2])

def brand(p):
    slug = p.path.split('/')[1]; ph, lg, nm, c = BRAND[slug]; H = p.m.select_one('.page-head')
    lw, lh = (round(float(x)) for x in re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)', open(f'{ROOT}/logos/{lg}.svg').read()).groups()); a = H.select('.btn-row a')
    p.add(f'{photo(ph, p.base, False)}<div class="panel-top">{p.crumbs()}<div>'
          f'<p class="panel-meta">{txt(H.select_one(".label"))}</p><h1 class="pg-logo {c}"><img src="{p.base}logos/{lg}.svg" alt="{esc(txt(H.h1))}" width="{lw}" height="{lh}"></h1></div></div>', txt(H.h1), 'panel panel--text panel--page', 'top')
    S = p.m('section')
    p.add(f'<div class="duo"><p class="lead">{inner(H.select_one(".lede"))}</p><div class="arrows arrows--col"><a class="arrow" href="{a[0]["href"]}">{txt(a[0])}</a>'
          f'<a class="arrow arrow--muted" href="{a[1]["href"]}">{txt(a[1])}</a></div></div>' + figs(S[0].select_one('.figs')) +
          ('<ul class="cities">' + ''.join(f'<li>{inner(l)}</li>' for l in S[0].select('.cities li')) + '</ul>' if S[0].select('.cities') else ''), None, 'block block--intro')
    for s in S[1:]:
        if s.select('.pager'): pager(p, s)
        elif s.select('.halves'):
            r = ''.join(f'<div>{head2(txt(d.h2))}{rows(d.ul)}</div>' for d in s.select('.halves > div'))
            p.add(f'<div class="two">{r}</div>', txt(s.h2))
        elif s.select('.chips'): p.add(head2(txt(s.h2)) + links(s.ul), txt(s.h2))
        else: p.add(head2(txt(s.h2)) + notes(s.ul), txt(s.h2))

PLATS = {}  # name in a text -> list of accounts, the same lists as under «Площадки» on the home page
POP_LOGO = {'weproject': 'pl-we', 'the-tech': 'pl-tech', 'gorod24': 'pl-g24', 'office': 'pl-off', 'educational-bridge': 'pl-edu'}

def plats():
    if PLATS: return PLATS
    home = BeautifulSoup(open(f'{ROOT}/index.html').read(), 'html.parser').select('.plats .plat')
    media = {b[2]: [] for b in BRAND.values()}
    for h in home:
        name = txt(h.button); site = 'сайты' in name
        PLATS['наших сайтах' if site else name] = [str(li) for li in h('li')]
        for li in h('li'):
            media[li.img['alt']].append((not site, ('Сайт' if site else name) + ' ' + txt(li.b), li.a['href'], txt(li.span)))
    for slug, (_, lg, n, _) in BRAND.items():
        size = re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)', open(f'{ROOT}/logos/{lg}.svg').read()).groups()
        w, h = (round(float(x)) for x in size)
        own = (f'<li class="plat-own"><a href="./media/{slug}/"><b><img class="{POP_LOGO[slug]}" src="./logos/{lg}.svg" alt="{n}" width="{w}" height="{h}" loading="lazy" decoding="async"></b>'
               '<span>страница медиа</span></a></li>')
        PLATS[n] = [own] + [f'<li><a href="{u}" target="_blank" rel="noopener"><b>{a.strip()}</b><span>{t}</span></a></li>'
                            for _, a, u, t in sorted(media[n], key=lambda x: x[0])]
    return PLATS

# Texts that speak of our own accounts. Snippet on the page -> names in it that get a window with links;
# the third value keeps only the accounts of one media. Texts about the client's accounts stay plain
SOCIAL = ['Instagram', 'TikTok', 'YouTube', 'Telegram', 'Facebook', 'Threads', 'LinkedIn']
WINDOWS = {
    'about': [('Площадки: Instagram, TikTok', SOCIAL + ['собственные сайты медиа'], None),
              ('охвата в неделю только у Instagram', ['Instagram'], 'Город 24')],
    'media': [('Это флагман группы', ['YouTube', 'TikTok', 'Instagram'], 'WEproject')],
    'services': [('Размещения в WEproject', ['WEproject', 'The Tech', 'Город 24', 'OFFICE', 'Educational Bridge'], None),
                 ('Дистрибуция в Instagram', SOCIAL + ['наших сайтах'], None),
                 ('Email-рассылки по 20', ['WEproject', 'The Tech'], None),
                 ('Редакционные истории, выпуски на YouTube', ['YouTube'], None),
                 ('Истории сотрудников и карьерные пути', ['OFFICE', 'WEproject'], None)],
    'media/weproject': [('>в TikTok<', ['TikTok'], 'WEproject'), ('>на YouTube<', ['YouTube'], 'WEproject'), ('>в Instagram<', ['Instagram'], 'WEproject'),
                        ('Самая большая аудитория группы', ['YouTube', 'TikTok', 'Instagram'], 'WEproject'), ('>Выпуск на YouTube<', ['YouTube'], 'WEproject')],
    'media/the-tech': [('>охват в месяц в Instagram<', ['Instagram'], 'The Tech'), ('>подписчиков в Instagram<', ['Instagram'], 'The Tech'),
                       ('>подписчиков на YouTube<', ['YouTube'], 'The Tech'), ('>читателей в Telegram<', ['Telegram'], 'The Tech'),
                       ('онлайн-питчинг в Telegram', ['Telegram'], 'The Tech')],
    'media/office': [('>подписчиков в Instagram<', ['Instagram'], 'OFFICE')],
    'media/gorod24': [('>охват в неделю в Instagram<', ['Instagram'], 'Город 24'), ('>подписчиков в Instagram и YouTube<', ['Instagram', 'YouTube'], 'Город 24')],
}

def windows(p, html):
    """Put the windows with links into the texts listed in WINDOWS"""
    k = 0
    for snip, names, only in WINDOWS.get(p.path.strip('/'), []):
        assert html.count(snip) == 1, (p.path, snip, html.count(snip))
        at = html.index(snip); a = html.rindex('<', 0, at + 1); z = re.compile('</(p|li|span)>').search(html, at + 1).end()
        part = html[a:z]
        for n in names:
            assert part.count(n) >= 1, (snip, n)
            items = [x for x in plats()['наших сайтах' if n == 'собственные сайты медиа' else n] if not only or f'alt="{only}"' in x]
            assert items, (n, only)
            # A mark first: the names also stand inside the windows
            part = part.replace(n, f'\0{k}\0', 1); STASH[k] = (n, ''.join(items).replace('"./', f'"{p.base}')); k += 1
        part = re.sub('\0(\\d+)\0', lambda m: '<div class="plat"><button type="button" aria-expanded="false" aria-controls="w-{0}">{1}</button><div class="plat-pop" id="w-{0}"><ul>{2}</ul></div></div>'.format(m[1], *STASH[int(m[1])]), part)
        part = re.sub(r'(<div class="plat">(?:(?!<div class="plat">).)*?</ul></div></div>[-,.])', r'<span class="nw">\1</span>', part, flags=re.S)  # no line break before the mark
        if part.startswith('<p'): part = '<div' + part[2:-4] + '</div>'  # a paragraph can't hold a list
        html = html[:a] + part + html[z:]
    return html
STASH = {}

def services(p):
    p.head(); S = p.m('section'); r = ''
    for i, d in enumerate(S[0].select('.svc > div')):
        sm = d.h3.small; new = ''
        if sm: new = f'<small>{txt(sm)}</small>'; sm.extract()
        P = d.find_all('p', recursive=False)
        r += (f'<article class="sv" id="svc-{i+1}"><div class="sv-head"><h2>{nb(txt(d.h3))}{new}</h2>{shot(f"svc-{i+1}", p.base, "(max-width: 860px) 95vw, 36vw", (640, 1200), (3, 2), i > 0)}</div><div><p>{inner(P[0])}</p>{rows(d.ul)}<p class="sv-for">{inner(P[1].i)}</p></div></article>')
    p.add(r, None, 'block block--flush')
    s = S[1]
    p.add(head2(txt(s.h2)) + '<ul class="notes" style="--cols: 4">' + ''.join(f'<li><p>{inner(l)}</p></li>' for l in s('li')) + '</ul>', txt(s.h2))
    band(p, S[2])


def countries(p):
    p.head(); S = p.m('section'); T = S[0].select('.sec-title'); C = S[0].select('.clist')
    for t, c in zip(T, C):
        r = ''.join(f'<li><a href="{a["href"]}">{shot("city-" + a["href"].strip("/").split("/")[-1], p.base, "180px", (360,))}<strong>{txt(a.strong)}</strong><span>{txt(a.find_all("span")[1])}</span>'
                    f'<em class="arrow">{arrowless(txt(a.em))}</em></a></li>' for a in c('a'))
        p.add(head2(txt(t.h2)) + f'<ul class="clist">{r}</ul>', txt(t.h2))
    p.add(head2(txt(T[2].h2)) + f'<div class="duo"><p class="lead">{inner(S[0].select_one(".lede"))}</p><p>{inner(S[0].select_one(".note"))}</p></div>', txt(T[2].h2))
    s = S[2]; t = s.h2
    p.add(head2(txt(t), more(s)) + feed(s.select('.feed > li')), txt(t))
    band(p, S[1])

def country(p):
    p.head(); S = p.m('section'); s = S[0]; c = s.select('.cols2 > div')
    f = ''.join(f'<div><dt>{txt(d.dt)}</dt><dd>{inner(d.dd)}</dd></div>' for d in s.select('.facts > div'))
    p.add(f'<dl class="facts">{f}</dl>', None, 'block block--flush block--facts')
    k = p.path.split('/')[1]
    x = {'georgia': 40, 'azerbaijan': 54, 'armenia': 66, 'kyrgyzstan': 58}.get(k)  # what a narrow phone shows
    wide(p, 'city-' + k, False, f' style="--x: {x}%"' if x else '', 'max(100vw, 178vh)')
    a = c[1].select_one('.btn-row a')
    p.add(f'<div class="two two--lead"><div>{head2(txt(c[0].h2))}<p class="lead">{inner(c[0].select_one(".lede"))}</p></div>'
          f'<div>{head2(txt(c[1].h2))}{rows(c[1].ul)}<div class="arrows btns"><a class="arrow" href="{a["href"]}">{txt(a)}</a></div></div></div>', txt(c[0].h2))
    s = S[1]
    p.add(head2(txt(s.h2), f'<span class="head-note">{inner(s.select_one(".sec-title .label"))}</span>') + figs(s.select_one('.figs')) +
          f'<p class="lead lead--wide lead--end">{inner(s.select_one(".lede"))}</p>', txt(s.h2), id='economy')
    s = S[2]; p.add(head2(txt(s.h2), more(s)) + feed(s.select('.feed > li')), txt(s.h2), id='events')
    pager(p, S[3])

def li_for(slug, base):
    """List entry for a post the source shows only after «Ещё новости»."""
    for f in sorted(PAGES):
        if f == 'news/' + slug: continue
        for l in soup(PAGES[f]['main']).select('.feed > li'):
            if slug_of(l.h3.a) == slug and l.select_one('span.ftag'):
                l.h3.a['href'] = f'{base}news/{slug}/'; return l
    a = art(slug); m = soup(PAGES['news/' + slug]['main']); d = inner(m.select_one('.page-head .lede'))
    return soup(f'<li><time>{a["when"]}</time><div><div class="fmeta"><span class="ftag">{" · ".join(a["tags"])}</span></div><h3><a href="{base}news/{slug}/">{a["title"]}</a></h3>'
                + (f'<p>{d}</p>' if d else '') + '</div></li>').li

def news(p):
    p.head(); S = p.m('section'); s = S[0]
    lis = s.select('.feed > li'); seen = {slug_of(l.h3.a) for l in lis}
    rest = sorted((art(k[5:]) for k in PAGES if k.startswith('news/') and k[5:] not in seen), key=lambda a: a['date'], reverse=True)
    lis += [li_for(a['slug'], p.base) for a in rest if not a['region']]
    p.add(head2(txt(s.h2)) + cards(lis, p.base, id=' id="company-list"') + f'<div class="more-row"><button class="more" type="button" id="more-news" hidden>{txt(s.button)}</button></div>', txt(s.h2), id='company-news')
    s = S[1]
    r = '<nav class="jump" aria-label="Страны">' + ''.join(f'<a href="{a["href"]}">{txt(a)}</a>' for a in s.select('.region-row a')) + '</nav>'
    for c in s.select('.ncountry'):
        t = c.select_one('.sec-title')
        r += f'<div class="nc" id="{c["id"]}"><div class="nc-head"><h3>{txt(t.h3)}</h3><a class="arrow" href="{t.a["href"]}">{arrowless(txt(t.a))}</a></div>{feed(c.select(".feed > li"), "h4")}</div>'
    p.add(head2(txt(s.h2)) + r, txt(s.h2))

def topic(p):
    p.head(); lis = p.m.select('.feed > li')
    if p.m.find('a', href=re.compile('page=')):  # the source splits long topics in pages, here they are whole
        seen, name = {slug_of(l.h3.a) for l in lis}, txt(p.m.h1)
        rest = [art(k[5:]) for k in PAGES if k.startswith('news/') and k[5:] not in seen]
        lis += [li_for(a['slug'], p.base) for a in sorted(rest, key=lambda a: a['date'], reverse=True) if name in a['tags']]
    p.add(cards(lis, p.base, tag='h2'), None, 'block block--flush')

def post(p):
    m = p.m.article; S = m.find_all('section'); slug = p.path.split('/')[1]; a = art(slug)
    tags = ''.join(f'<a href="{t["href"]}">{txt(t)}</a>' if t.name == 'a' else f'<span>{txt(t)}</span>' for t in m.select('.meta .ftag'))
    c = S[0].select_one('.content'); lede = m.select_one('.page-head .lede'); src = S[0].select_one('.source')
    for i in c('img'):
        k = i['src'][5:]; i.replace_with(soup(img(k, p.base, i.get('alt', ''))).img)
    for e in c('p'):
        if not e.get_text(strip=True) and not e.img: e.decompose()
    for e in c(['h2', 'h3', 'h4']):
        for x in e('strong'): x.unwrap()
        if e.name != 'h2': e.name = 'h2'
    for e in c('span'): e.unwrap()
    body = f'<div class="content">{inner(c)}</div>' if inner(c) else ''
    if src:
        body += f'<p class="source">{inner(src)}</p>'.replace(' ↗', '')
    cov = m.select_one('.cover img')
    if cov: # 16:9, see covers.py
        cov = f'<figure class="cover">{img(a["cover"], p.base, cov.get("alt", ""), "(max-width: 860px) 95vw, 50vw", True, False)}</figure>'
    long = ' at-title--long' if len(txt(m.h1)) > 70 else ''
    lead = f'<p class="lead">{inner(lede)}</p>' if lede else ''
    p.add(f'<div class="at-head{"" if cov else " at-head--text"}"><div>{p.crumbs()}<h1 class="at-title{long}">{nb(inner(m.h1))}</h1><div class="at-meta"><time datetime="{a["date"]}">{a["when"]}</time>{tags}</div></div>{cov or ""}</div>\n'
          f'<div class="at-body">{lead}{body}</div>', 'Новость', 'post')
    s = S[-1]
    p.add(head2(txt(s.h2), more(s)) + cards(s.select('.feed > li'), p.base, 4), txt(s.h2))

def partners(p):
    p.head(); S = p.m('section'); s = S[0]; b = s.select('.block'); r = ''
    p.add(f'<p class="lead lead--wide">{inner(b[0].p)}</p>', None, 'block block--flush')
    wide(p, 'partners', False)
    for d in s.select('.halves > div'):
        ls = ''
        for l in d.select('.logos li'):
            if l.img:
                k = l.img['src'][5:]; w, h = HUB[k]; z = min(170 / w, 52 / h); 
                ls += f'<li><img class="hub" src="{p.base}partners/hub-{k}.webp" alt="{esc(l.img["alt"])}" width="{round(w*z)}" height="{round(h*z)}" loading="lazy" decoding="async"></li>'
            else: ls += f'<li class="word">{txt(l)}</li>'
        n = d.select_one('.note')
        r += f'<div class="pg"><h2>{nb(txt(d.h2))}</h2><div><ul class="logos logos--hub">{ls}</ul>' + (f'<p class="foot-note">{inner(n)}</p>' if n else '') + '</div></div>'
    p.add(r)
    p.add('<ul class="notes" style="--cols: 3">' + ''.join(f'<li><h3>{nb(txt(d.h3))}</h3><p>{inner(d.p)}</p></li>' for d in s.select('.pgroups > div')) + '</ul>')
    s = S[1]; p.add(head2(txt(s.h2)) + LOGOS.replace('./partners/', p.base + 'partners/') + f'<p class="foot-note">{inner(s.select_one(".note"))}</p>', txt(s.h2))
    s = S[2]
    p.add(head2(txt(s.h2)) + '<ul class="notes" style="--cols: 4">' + ''.join(f'<li><p>{inner(l)}</p></li>' for l in s('li')) + '</ul>', None)
    band(p, S[3])

TEAM_PHOTO = 'img/photo/team'  # a real photo of the team: -720 and -1600, 3:2

def team(p):
    S = {s['id']: s for s in p.m('section')}; h = p.m.select_one('.page-head')
    join = lambda e: f'<div class="arrows btns">{str(e.select_one(".join")).replace("join", "arrow")}</div>'
    p.add(f'<nav class="crumbs" aria-label="Навигационная цепочка">{inner(h.select_one(".crumbs")).replace(" / ", " <span>/</span> ")}</nav>\n'
          f'<div class="tm-head"><img src="{p.base}{TEAM_PHOTO}-1600.webp" srcset="{p.base}{TEAM_PHOTO}-720.webp 720w, {p.base}{TEAM_PHOTO}-1600.webp 1600w" sizes="(max-width: 860px) 100vw, 48vw" alt="Команда WE Media Group" width="1600" height="1067" fetchpriority="high">'
          f'<div><h1 class="tm-title">{nb(inner(h.h1))}</h1><p class="lead">{inner(h.select_one(".lede"))}</p>{join(h)}</div></div>', 'Команда', 'ph')
    s = S['people']; r = ''
    for i, d in enumerate(s.select('.person')):
        P = d('p')
        r += (f'<li>{img(d.img["src"][5:], p.base, txt(d.h3), lazy=i > 3)}<h3>{txt(d.h3)}</h3><p>{inner(P[0])}</p>' + (f'<p class="role">{inner(P[1])}</p>' if len(P) > 1 else '') + '</li>')
    p.add(head2(txt(s.h2)) + f'<ul class="people">{r}</ul>', 'Люди', 'block', 'people')
    s = S['philosophy']; P = [inner(x) for x in s('p')]
    p.add(head2(txt(s.h2)) + f'<p class="lead tm-lead">{P[0]}</p><div class="duo tm-duo"><p>{P[1]}</p><p>{P[2]}</p></div>', 'Философия', id='philosophy')
    s = S['culture']; p.add(head2(txt(s.h2)) + notes(s.ul), 'Культура', id='culture')
    s = S['where']; p.add(head2(txt(s.h2)) + rows(s.ul, 'rows--split'), 'Направления', id='where')
    s = S['join']; p.add(f'<h2 class="band-text">{nb(txt(s.h2))}</h2>\n<p class="lead tm-call">{inner(s.p)}</p>{join(s)}', None, 'band', 'join')

def contact(p):
    p.head(); f = p.m.form; o = p.m.select('.offices'); H = p.m('h2')
    f['id'] = 'brief'; f.attrs.pop('novalidate', None)
    for b, v in zip(f.select('.seg button'), ('2', '10', '1', '6')): b['data-who'] = v
    names = ['name', 'company', 'phone', 'email', 'market', 'task', 'consent']
    for e, n in zip(f(['input', 'select', 'textarea']), names):
        e['name'] = n; e.attrs.pop('placeholder', None)
        if n == 'phone': e['required'] = ''
    other = BeautifulSoup('<option>Другое</option>', 'html.parser').option; f.select_one('select').append(other)
    L = f.find_all('label')
    for l in L[4:6]: l['class'] = 'wide'
    btn = f.select_one('button[type=submit]'); btn['class'] = 'send'
    btn.parent['class'] = 'send-row'
    f.find('div')['class'] = 'who'
    who, send = f.find('div'), btn.parent
    who.extract(); send.extract(); L = [l.extract() for l in L]  # name, company, phone, email, market, task, consent
    f.clear()
    # Three short steps; without scripts all of them are open one under another
    parts = [('Кто вы', [who, L[1]]), ('Задача', [L[4], L[5]]), ('Контакты', [L[0], L[2], L[3], L[6]])]
    L[0]['class'] = L[1]['class'] = 'wide'
    f.append(soup('<div class="steps">' + ''.join(
        f'<fieldset class="step{" is-on" if i == 0 else ""}"><legend>{t}</legend>{"".join(map(str, e))}</fieldset>' for i, (t, e) in enumerate(parts)) + '</div>').div)
    f.insert(0, soup('<div class="step-bar" aria-hidden="true"><i class="is-on"></i><i></i><i></i></div>').div)
    send.insert(0, soup('<button class="send step-next" type="button">Далее</button>').button)
    send.insert(0, soup('<button class="step-back" type="button" hidden>Назад</button>').button)
    f.append(send)
    def of(u, cls): return f'<ul class="{cls}">' + ''.join(f'<li>{inner(l)}</li>' for l in u('li')) + '</ul>'
    p.add(f'<div class="two two--form"><div>{f}<noscript><style>.step {{ display: grid !important; visibility: visible !important; grid-area: auto !important; }} .step-bar, .step-next {{ display: none !important; }} .send[type=submit] {{ display: block !important; }}</style></noscript></div><div>{head2(txt(H[1]))}{of(o[1], "offices")}</div></div>', None, 'block block--flush')

def press(p):
    """Other media about us; to add one, put a line into content/press.json, the newest first; covers are 16:9 in img/press."""
    p.head()
    for i in p.m.ol('img'):
        i['src'] = f'{p.base}img/press/{i["src"][6:]}.webp'
        i.attrs |= dict(alt='', width='1000', height='563', loading='lazy', decoding='async')
    p.add(f'<ol class="press">{inner(p.m.ol)}</ol>', None, 'block block--flush')
    p.add(f'<nav class="pager" aria-label="Соседние страницы"><a class="prev" href="{p.base}news/">Новости</a><a class="next" href="{p.base}team/">Команда</a></nav>')

def privacy(p):
    p.head(); d = p.m.select_one('.doc'); n = d.nav
    p.add(f'<div class="doc"><nav aria-label="{txt(n.span)}"><p class="idx">{txt(n.span)}</p>' + ''.join(str(a) for a in n('a')) + f'</nav><div class="content">{inner(d.select_one(".content"))}</div></div>', None, 'block block--flush')

HUB = json.load(open(f'{HERE}/hub.json'))
T = dict(about=about, media=media, services=services, countries=countries, news=news, partners=partners, team=team, contact=contact, press=press, privacy=privacy)
SUB = dict(media=brand, countries=country, topics=topic, news=post)
KIND = dict(media='Медиа', countries='Страна', topics='Тема', news='Новость')
# Square photos for the search results: img/find/<name>.webp, made once from the photo of the page.
# FOCUS moves the square to the subject, in % from the left (or from the top for upright photos);
# after changing it delete the file and build again
FOCUS = {'office': 82, '681e2b9fb3': 100, '68771ff79e': 60, '4c65f201dc': 0, 'e1bb8b16b5': 0, 'd3ff1fd939': 38}
def thumb(e):
    if not e: return ''
    src = re.sub(r'^(\.\./)+', '', e['src']); name = re.sub(r'-(16|360|640|900|1200|1800)$', '', os.path.basename(src)[:-5])
    out = f'{ROOT}/img/find/{name}.webp'
    if not os.path.exists(out):
        from PIL import Image  # only when a photo is new
        whole = f'{ROOT}/{os.path.dirname(src)}/{name}.webp'  # the uncut cover
        i = Image.open(whole if os.path.exists(whole) else f'{ROOT}/{src}').convert('RGB'); a = min(i.size)
        at = FOCUS.get(name, 50 if i.width > i.height else 12) / 100
        x, y = round((i.width - a) * at), round((i.height - a) * at)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        i.resize((168, 168), Image.LANCZOS, (x, y, x + a, y + a)).save(out, quality=78, method=6)
    return name

# search.json: title, address, kind, first line, whole text, photo
FIND = [['WE Media Group', '', 'Страница', '', '', thumb({'src': 'img/hero.webp'})]]
NAV = {a['href'].strip('./'): txt(a) for a in BeautifulSoup(INDEX, 'html.parser').select('.menu-nav a')}
def find(p):
    m = BeautifulSoup('\n'.join(p.out), 'html.parser')
    own = {txt(e.find(['h2', 'h3'])): thumb(e.img) for e in m.select('.sv, .people li')}
    pic = (m.select_one('.wide-photo img, .panel-bg, .cover img') if p.path.startswith('news/') or m.select('.wide-photo, .panel-bg')
           else m.select_one('.mb-photo img, .shot:not(.shot--logo) img, img.shot, .sv-head img, .people img, .clist img, .press img'))
    if p.path.startswith('topics/'):  # a topic about our media shows that media
        pic = next(({'src': f'img/{b[0]}.webp'} for b in BRAND.values() if b[2] == txt(soup(p.d['main']).h1)), pic)
    pic = thumb(pic)
    for e in m.select('.crumbs, .credit, .cards, .pager, .band, form, .jump, .at-meta, img'): e.decompose()
    t = txt(soup(p.d['main']).h1); kind, sub = p.path.split('/')[0], '/' in p.path
    if p.path == 'services':
        for a in m.select('.sv'): FIND.append([re.sub(r'\s+', ' ', a.h2.find(string=True)).strip(), f'services/#{a["id"]}', 'Услуга', txt(a.select_one('h2').find_next('p')), txt(a), own[txt(a.find(['h2', 'h3']))]])
    if p.path == 'team':
        for a in m.select('.people li'): FIND.append([txt(a.h3), 'team/', 'Команда', txt(a.p), txt(a), own[txt(a.find(['h2', 'h3']))]])
    if p.path in NAV: t = NAV[p.path]  # «Услуги», not «Что мы делаем для клиентов»
    lead = m.select_one('.ph-lede, .lead')
    if kind == 'countries' and sub: lead.insert(0, f'{txt(m.select_one(".facts dd"))}. ')  # the capital first
    FIND.append([t, p.path + '/', KIND[kind] if sub else 'Страница', txt(lead) or p.d['desc'], txt(m) if p.path not in ('services', 'team', 'news') else '', pic])
for path in sorted(PAGES):
    pg = Page(path)
    (SUB[path.split('/')[0]] if '/' in path else T[path])(pg)
    pg.save(); find(pg)
json.dump(FIND, open(f'{ROOT}/search.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(PAGES), 'pages', len(FIND), 'in search')

# 404.html: GitHub Pages shows it at any address, however deep, so its links start from the root of the site.
# When the site moves to its own domain, SITE_ROOT becomes '/'
SITE_ROOT = '/media-group/'
PAGES['404'] = dict(title='404 · WE Media Group', desc='', path='/404', main='<main></main>')
pg = Page('404'); pg.base = SITE_ROOT
K = 'fill="#1a1a1a" stroke="none"'
W = 'fill="#fcfcfc"'
# The page itself, away on business: a headline, what it holds or wears, and the arm that holds it
JOKES = [
 ('Страница ушла за кофе. Дедлайн был вчера',
  f'<path d="M186 140c14 4 24 0 30-10"/><path {W} d="M208 96h38l-4 40h-30z"/><path {K} d="M209.500 108h35l-1.500 16h-32z"/><path d="M204 96h46M218 84c-5-6 5-9 0-16M234 84c-5-6 5-9 0-16"/>'),
 ('Страница в отпуске. HR&nbsp;узнал об этом от вас',
  f'<path d="M186 140c14 6 22 18 24 38"/><rect {W} x="190" y="188" width="52" height="42" rx="5"/><path d="M204 188v-10h22v10M203 188v42M229 188v42"/><path {K} d="M98 87h30v7a13 13 0 0 1-26 2zM136 87h30l-4 9a13 13 0 0 1-26-2z"/><path d="M94 87h76"/>'),
 ('Страница вышла на рынок Антарктиды. Медиаплан не согласован',
  f'<path d="M186 140c10 4 18 12 22 24"/><path {W} d="M202 229c-8-20-6-62 16-62s24 42 16 62z"/><path {K} d="M203 184c2-22 28-22 30 0-7-6-10-4-15 1-5-5-8-7-15-1z"/><path d="M200 190c-6 8-8 16-6 24M236 190c6 8 8 16 6 24M208 230h8M222 230h8"/><circle {K} cx="212" cy="191" r="2"/><circle {K} cx="224" cy="191" r="2"/><path {K} d="M214 196h8l-4 6z"/><path {W} d="M84 50c2-32 92-32 94 0z"/><path {K} d="M80 48h102v14H80z"/><circle {W} cx="131" cy="19" r="9"/>'),
 ('Источник, близкий к странице, отказался от комментариев',
  f'<path d="M186 140c10 4 18 2 24-6"/><path {W} d="M204 146l12-36 12 4-12 36z"/><circle {K} cx="225" cy="100" r="14"/><path d="M118 107h22" stroke-width="5"/>'),
]
def who(k, prop):
    smile = '' if k == 3 else '<path d="M116 103c5 9 25 9 30 0"/>'
    eyes = '' if k == 1 else f'<circle {K} cx="113" cy="88" r="4"/><circle {K} cx="149" cy="88" r="4"/>'
    return (f'<svg class="lost-pic{" is-on" if not k else ""}" viewBox="20 0 240 256" fill="none" stroke="#1a1a1a" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
            f'<path d="M110 194v40h-14M152 194v40h14M76 140c-14 0-24-10-28-26M48 114l-8-6M48 114l-2-11M48 114l7-9"/>'
            f'<path {W} d="M76 44h84l26 26v124H76z"/><path d="M160 44v26h26"/>{eyes}{smile}'
            f'<text x="131" y="164" text-anchor="middle" font-family="Inter Tight, Arial, sans-serif" font-size="38" font-weight="600" letter-spacing="-1" {K}>404</text>{prop}</svg>')
pg.out.append(f'''<section class="lost" id="s1" data-label="404">
<div class="lost-text"><h1>Страница не найдена</h1>
<div class="lost-jokes" aria-live="polite">{"".join(f'<p class="lost-joke{" is-on" if not k else ""}">{nb(t)}</p>' for k, (t, _) in enumerate(JOKES))}</div>
<button class="lost-more" type="button" hidden>Где ещё страница?</button>
<p class="lost-reach">Охват этой страницы: 1 человек. Это вы.</p>
<div class="arrows"><a class="arrow" href="{SITE_ROOT}">На главную</a><a class="arrow" href="{SITE_ROOT}news/">Настоящие новости</a></div></div>
<div class="lost-pics">{"".join(who(k, d) for k, (_, d) in enumerate(JOKES))}</div>
</section>''')
out = pg.html().replace(f'href="{SITE_ROOT}404/" hreflang="ru"', f'href="{SITE_ROOT}" hreflang="ru"').replace('wemedia.group/en/404', 'wemedia.group/en')
out = re.sub(r'\n  <meta property="og:url"[^>]*>', '\n  <meta name="robots" content="noindex">', out)
open(f'{ROOT}/404.html', 'w').write(out)
