/* ============================================================
   Service Worker — منيو الصاصا كافيه
   ------------------------------------------------------------
   وظيفته حاجتين بس:
   1) يخلي المنيو «يتسطّب» على الشاشة الرئيسية (شرط في كروم).
   2) يخلي المنيو يفتح بسرعة، ولو النت قطع بيفتح آخر نسخة.

   إزاي بيجيب الملفات:
   - صفحة المنيو (index.html): من النت الأول. لو مفيش نت،
     بيفتح آخر نسخة محفوظة.
   - data/products.json (المنيو والأسعار): من النت الأول دايمًا،
     والكاش بديل بس لما النت يقطع. كده أي تعديل سعر بتنشره من
     صفحة الإدارة بيبان على طول، ومستحيل يتخفي ورا كاش قديم.
   - التنسيقات والكود والصور: من الكاش على طول (عشان السرعة)،
     وبيتجدد في الخلفية أول ما النت يرجع.

   ⚠️ مهم: لو غيّرت أي ملف من ملفات الموقع (CSS أو JS أو صورة)،
   غيّر رقم VERSION اللي تحت (مثلاً v2، v3…). الرقم الجديد
   بيخلي المتصفح ينزّل الملفات من أول وجديد ويمسح القديمة.
   ============================================================ */

var VERSION = 'v16';
var SHELL_CACHE = 'alsaasa-shell-' + VERSION;
var DATA_CACHE = 'alsaasa-data-' + VERSION;

/* الملفات اللي بتتحفظ مع التسطيب عشان المنيو يفتح من غير نت */
var SHELL = [
  './',
  'index.html',
  'manifest.json',
  'css/style.css',
  'css/fonts.css',
  'assets/fonts/cairo-arabic.woff2',
  'assets/fonts/cairo-latin.woff2',
  'js/config.js',
  'js/demo-data.js',
  'js/data.js',
  'js/app.js',
  'js/install.js',
  'assets/logo.png',
  'assets/logo.svg',
  'assets/cover.svg',
  'assets/covers/cover-1.webp',
  'assets/covers/cover-2.webp',
  'assets/covers/cover-3.webp',
  'assets/covers/cover-4.webp',
  'assets/covers/cover-5.webp',
  'assets/favicon.png',
  'assets/favicon.svg',
  'assets/apple-touch-icon.png',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/icon-maskable-192.png',
  'assets/icon-maskable-512.png'
];

var MENU_PAGE = /\/(index\.html)?$/i;
var MENU_DATA = /\/products\.json$/i;

/* ---------- التسطيب ---------- */
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(function (cache) {
      /* بنحفظ كل ملف لوحده: لو ملف واحد ناقص، الباقي يتحفظ عادي */
      return Promise.all(SHELL.map(function (url) {
        return cache.add(new Request(url, { cache: 'reload' })).catch(function () { return null; });
      }));
    }).then(function () {
      /* النسخة الجديدة تاخد مكان القديمة على طول */
      return self.skipWaiting();
    })
  );
});

/* ---------- التفعيل: نمسح كاش النسخ القديمة ---------- */
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== SHELL_CACHE && key !== DATA_CACHE) return caches.delete(key);
        return null;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('message', function (event) {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  /* الصفحة بتطلب مننا ننزّل صور المنتجات في الخلفية بعد ما تفتح */
  if (event.data && event.data.type === 'WARM' && event.data.urls && event.data.urls.length) {
    event.waitUntil(warmImages(event.data.urls));
  }
});

/* تنزيل صور المنتجات في الخلفية، 3 في نفس الوقت، واللي متحفظ بيتخطّى */
function warmImages(urls) {
  var queue = urls.slice(), running = 0;
  return caches.open(SHELL_CACHE).then(function (cache) {
    return new Promise(function (done) {
      function next() {
        if (!queue.length && running === 0) return done();
        while (queue.length && running < 3) {
          var u = queue.shift();
          running++;
          cache.match(u).then(function (hit) {
            if (hit) return null;
            return fetch(u).then(function (res) {
              if (res && res.ok && res.type === 'basic') return cache.put(u, res.clone());
              return null;
            }).catch(function () { return null; });
          }).then(function () { running--; next(); });
        }
      }
      next();
    });
  });
}

/* ---------- الجلب ---------- */
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  /* أي حاجة برّه الموقع (واتساب، جوجل فونتس…) بنسيبها للنت */
  if (url.origin !== self.location.origin) return;

  if (MENU_DATA.test(url.pathname)) { event.respondWith(menuData(req)); return; }
  if (req.mode === 'navigate') { event.respondWith(page(req)); return; }
  event.respondWith(asset(req));
});

/* المنيو والأسعار: من النت الأول — الكاش بديل وقت قطع النت بس */
function menuData(req) {
  return fetch(req.url, { cache: 'no-store', credentials: 'same-origin' })
    .then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(DATA_CACHE).then(function (cache) { cache.put(req.url, copy); });
      }
      return res;
    })
    .catch(function () {
      return caches.match(req.url, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        /* مفيش نسخة محفوظة: الموقع بيرجع لنسخته الاحتياطية لوحده */
        return new Response('{"error":"offline"}', {
          status: 503,
          headers: { 'Content-Type': 'application/json; charset=utf-8' }
        });
      });
    });
}

/* صفحات: من النت الأول، ولو النت قطع نفتح آخر نسخة محفوظة */
function page(req) {
  return fetch(req)
    .then(function (res) {
      var isMenu = MENU_PAGE.test(new URL(req.url).pathname);
      if (isMenu && res && res.ok && res.type === 'basic') {
        var copy = res.clone();
        caches.open(SHELL_CACHE).then(function (cache) { cache.put('index.html', copy); });
      }
      return res;
    })
    .catch(function () {
      return caches.match('index.html').then(function (hit) {
        return hit || caches.match('./');
      }).then(function (hit) {
        if (hit) return hit;
        return new Response(
          '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">' +
          '<meta name="viewport" content="width=device-width,initial-scale=1">' +
          '<title>المنيو</title>' +
          '<body style="font-family:sans-serif;text-align:center;padding:40px 20px;color:#2A1508;background:#FFF9F1">' +
          '<h1 style="font-size:20px">مفيش اتصال بالنت</h1>' +
          '<p style="color:#8C735A">افتح المنيو تاني أول ما النت يرجع.</p></body></html>',
          { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      });
    });
}

/* التنسيقات والكود والصور: من الكاش على طول + تجديد في الخلفية */
function asset(req) {
  return caches.open(SHELL_CACHE).then(function (cache) {
    return cache.match(req).then(function (hit) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
        return res;
      }).catch(function () {
        return hit || new Response('', { status: 504, statusText: 'Offline' });
      });
      return hit || network;
    });
  });
}
