# يبني غلاف صفحة الاستوديو (studio.html) بهوية زيرو. المحرّك نفسه بملفات js/
import json
import sys

repo, out = sys.argv[1], sys.argv[2]
L = json.load(open(repo + '/src/data/logo.json'))
I = json.load(open(repo + '/src/data/icons.json'))


def paths(k):
    return ''.join('<path d="%s"/>' % d for d in L[k])


def ic(n):
    return '<svg class="zic" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="%s"/></svg>' % I[n]


mark = '<svg class="zmark" viewBox="0 0 %s 100" aria-hidden="true">%s</svg>' % (L['mw'], paths('mark'))
word = '<svg class="zword" viewBox="0 0 %s %s" aria-hidden="true">%s</svg>' % (L['ww'], L['wh'], paths('word'))
api = 'svjczslsjgokhawqkjhj.supabase.co'
importmap = '{"imports":{"three":"./lib/three.module.min.js","three/addons/":"./lib/jsm/"}}'
csp = '; '.join([
    "default-src 'none'",
    "script-src 'self' 'wasm-unsafe-eval' 'sha256-WHF2x/SWQpopViwL8RNeJCPLMuWRu5jyQ+CUAcBjIec='",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: blob: https://" + api,
    "connect-src 'self' blob: data: https://%s wss://%s" % (api, api),
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "object-src 'none'",
])
t = 'الاستوديو، ZIRU MALL'
d = 'صوّر غرفتك أو محلك وجرّب عليه الأرضيات والجدران والأثاث بمقاسها الحقيقي.'
url = 'https://xhhh55.github.io/souq-hosh/'
nav = [('market/', 'السوق'), ('stores/', 'المحلات'), ('studio.html', 'الاستوديو'), ('calculator/', 'الحاسبة'), ('atelier/', 'الأتيليه'), ('business/', 'للأعمال')]
dock = [('home/', 'المول', 'home'), ('market/', 'السوق', 'grid'), ('stores/', 'المحلات', 'store'), ('cart/', 'السلة', 'cart'), ('account/', 'حسابي', 'me')]

foot = [
    ('تسوّق', [('market/', 'السوق'), ('stores/', 'المحلات')]),
    ('جهّز بيتك', [('studio.html', 'الاستوديو'), ('calculator/', 'الحاسبة'), ('atelier/', 'الأتيليه')]),
    ('حسابك', [('orders/', 'طلباتي'), ('account/?t=saved', 'محفوظاتي'), ('business/', 'افتح محلك بالمول')]),
]


def here(h):
    return ' aria-current="page"' if h == 'studio.html' else ''


count = '<b data-count hidden></b>'
head = [
    '<!DOCTYPE html>', '<html lang="ar" dir="rtl">', '<head>', '<meta charset="utf-8">',
    '<meta http-equiv="Content-Security-Policy" content="%s">' % csp,
    '<meta name="referrer" content="strict-origin-when-cross-origin">',
    '<title>%s</title>' % t,
    '<meta name="description" content="%s">' % d,
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
    '<link rel="icon" type="image/svg+xml" href="icon.svg">',
    '<link rel="canonical" href="%sstudio.html">' % url,
    '<meta property="og:type" content="website"><meta property="og:title" content="%s"><meta property="og:description" content="%s"><meta property="og:image" content="%sthumb.jpg"><meta name="twitter:card" content="summary_large_image">' % (t, d, url),
    '<meta name="theme-color" content="#ffffff">',
    *['<link rel="preload" href="font/%s.woff2" as="font" type="font/woff2" crossorigin>' % f for f in ('fustat-arabic', 'fustat-latin')],
    *['<link rel="stylesheet" href="css/%s.css">' % c for c in ('ui', 'room', 'rooms', 'shop', 'flow', 'studio', 'hosh', 'ziru')],
    '<script type="importmap">%s</script>' % importmap,
    *['<link rel="modulepreload" href="js/%s.js">' % m for m in ('studio-main', 'core', 'data', 'paint', 'room', 'rooms', 'looks', 'sets', 'pages', 'glass', 'studio')],
    '</head>',
]
body = [
    '<body data-file="studio" data-root="studio" data-p="studio">',
    '<a class="skip" href="#app" tabindex="0">للمحتوى</a>',
    '<header class="ztop"><a class="zbrand" href="home/" aria-label="ZIRU MALL، الرئيسية">%s%s</a>' % (mark, word),
    '<nav class="znav" aria-label="أقسام المول">%s</nav>' % ''.join('<a href="%s"%s>%s</a>' % (h, here(h), n) for h, n in nav),
    '<div class="zacts"><a href="market/?find=1" aria-label="بحث">%s</a><a class="zme" href="account/" data-me>%s<span>دخول</span></a><a class="zbag" href="cart/" aria-label="السلة">%s%s</a></div></header>' % (ic('find'), ic('me'), ic('cart'), count),
    '<main id="app"><p class="load">لحظة…</p></main>',
    '<div class="zfoot" role="contentinfo">%s<p>بغداد، العراق. كل الأسعار بالدينار، والدفع نقداً لكل محل من يوصلك طلبه.</p>%s</div>'
    % (''.join('<nav aria-label="%s"><h2>%s</h2>%s</nav>' % (g, g, ''.join('<a href="%s">%s</a>' % x for x in l)) for g, l in foot), word),
    '<nav class="zdock" aria-label="تنقل سريع">%s</nav>' % ''.join('<a href="%s"%s><i>%s</i><span>%s</span>%s</a>' % (h, here(h), ic(i), n, count if i == 'cart' else '') for h, n, i in dock),
    '<div id="toast" role="status" aria-live="polite"></div>',
    '<noscript><p class="load">الموقع يحتاج جافاسكربت حتى يشتغل.</p></noscript>',
    '<script type="module" src="js/studio-main.js"></script>',
    '</body>', '</html>', '',
]
open(out, 'w').write('\n'.join(head + body))
