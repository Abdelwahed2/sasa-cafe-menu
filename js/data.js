/* ============================================================
   طبقة البيانات: تحميل المنيو، الحفظ المحلي، تصدير الملف
   ============================================================ */
(function () {
  'use strict';
  var CFG = window.MENU_CONFIG || {};
  var BASE = CFG.storageKey || 'menuapp';
  var DRAFT_KEY = BASE + '.draft.v1';
  var CART_KEY = BASE + '.cart.v1';
  var CUR = CFG.currency || 'ج.م';

  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }
  function num(v) {
    var n = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }
  function egp(v) {
    var n = Math.round(num(v) * 100) / 100;
    var s = (n % 1 === 0) ? String(n) : n.toFixed(2);
    return s + ' ' + CUR;
  }
  function digits(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }

  /* رقم واتساب بالصيغة الدولية: 201098658847 */
  function waNumber(v) {
    var d = digits(v);
    if (!d) d = digits(CFG.whatsappNumber);
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.charAt(0) === '0') d = '20' + d.slice(1);   /* رقم مصري محلي 01xxxxxxxxx */
    return d;
  }
  function waLink(text) {
    return 'https://wa.me/' + waNumber() + '?text=' + encodeURIComponent(text || '');
  }
  function waAppLink(text) {
    return 'whatsapp://send?phone=' + waNumber() + '&text=' + encodeURIComponent(text || '');
  }

  /* ---------- التحميل ---------- */
  function emptyCatalogue() {
    return {
      version: 2,
      updatedAt: new Date().toISOString(),
      store: {
        name: 'مطعمي', tagline: 'أكل طازة كل يوم', kicker: 'منيو إلكتروني',
        logo: '', cover: '', whatsapp: CFG.whatsappNumber || '', phone: '',
        address: '', hours: '', mapUrl: '', instagram: '', facebook: '',
        deliveryFee: 0, minOrder: 0, notice: '', complaints: ''
      },
      categories: [],
      products: [],
      presets: []
    };
  }

  function normalize(cat) {
    var c = cat && typeof cat === 'object' ? cat : {};
    var out = emptyCatalogue();
    out.version = 2;
    out.updatedAt = c.updatedAt || out.updatedAt;
    out.store = Object.assign(out.store, c.store || {});
    out.store.deliveryFee = num(out.store.deliveryFee);
    out.store.minOrder = num(out.store.minOrder);
    var cats = Array.isArray(c.categories) ? c.categories : [];
    out.categories = cats.filter(function (x) { return x && x.name; }).map(function (x) {
      return { id: x.id || uid('c'), name: String(x.name) };
    });
    var prods = Array.isArray(c.products) ? c.products : [];
    var prs = Array.isArray(c.presets) ? c.presets : [];
    out.presets = prs.filter(function (g) { return g && g.name; }).map(function (g) {
      var ch = Array.isArray(g.choices) ? g.choices : [];
      return {
        id: g.id || uid('pr'),
        name: String(g.name),
        multi: !!g.multi,
        required: g.required !== false,
        choices: ch.filter(function (x) { return x && x.name; }).map(function (x) {
          return { id: x.id || uid('ch'), name: String(x.name), price: num(x.price) };
        })
      };
    });
    out.products = prods.filter(function (p) { return p && p.name; }).map(function (p) {
      var opts = Array.isArray(p.options) ? p.options : [];
      return {
        id: p.id || uid('p'),
        name: String(p.name),
        desc: p.desc ? String(p.desc) : '',
        price: num(p.price),
        categoryId: p.categoryId || (out.categories[0] && out.categories[0].id) || '',
        image: p.image || '',
        available: p.available !== false,
        featured: !!p.featured,
        note: { on: !!(p.note && p.note.on), label: (p.note && p.note.label) ? String(p.note.label) : 'ملاحظات على الطلب' },
        options: opts.map(function (o) {
          var ch = Array.isArray(o.choices) ? o.choices : [];
          return {
            id: o.id || uid('o'),
            name: String(o.name || 'خيارات'),
            multi: !!o.multi,
            required: o.required !== false,
            choices: ch.filter(function (x) { return x && x.name; }).map(function (x) {
              return { id: x.id || uid('ch'), name: String(x.name), price: num(x.price) };
            })
          };
        })
      };
    });
    /* أي قسم فاضي من غير منتجات يفضل موجود، وأي منتج بقسم مش موجود يتنقل لأول قسم */
    var ids = out.categories.map(function (c2) { return c2.id; });
    if (!out.categories.length && out.products.length) {
      out.categories.push({ id: uid('c'), name: 'المنيو' });
      ids = [out.categories[0].id];
    }
    out.products.forEach(function (p) {
      if (ids.indexOf(p.categoryId) < 0) p.categoryId = ids[0] || '';
    });
    return out;
  }

  function readJson(key) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; }
    catch (e) { return null; }
  }
  function writeJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; }
    catch (e) { return false; }
  }

  function readDraft() { return readJson(DRAFT_KEY); }
  function saveDraft(cat) {
    cat.updatedAt = new Date().toISOString();
    writeJson(DRAFT_KEY, cat);
    return cat.updatedAt;
  }
  function clearDraft() { try { localStorage.removeItem(DRAFT_KEY); } catch (e) {} }
  function hasDraft() { return !!readDraft(); }

  function loadDemo() {
    if (window.MENU_DEMO) return Promise.resolve(true);
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = 'js/demo-data.js';
      s.onload = function () { resolve(true); };
      s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
  }

  function fetchJson(url) {
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  /* التحميل: ملف المشروع أولاً، وبعده مسودة الأدمن لو أحدث، وبعده نسخة تجريبية */
  function load() {
    var draft = readDraft();
    return fetchJson('data/products.json').then(function (remote) {
      return pick(remote, draft);
    }).catch(function () {
      /* النسخة التجريبية ملف كبير — بنجيبه بس لو الملف الأصلي مش موجود */
      return loadDemo().then(function () { return pick(null, draft); });
    });
  }
  function pick(remote, draft) {
    var r = remote ? normalize(remote) : null;
    var d = draft ? normalize(draft) : null;
    var src, data;
    if (r && d) {
      src = (new Date(d.updatedAt) > new Date(r.updatedAt)) ? 'draft' : 'file';
      data = src === 'draft' ? d : r;
    } else if (r) { src = 'file'; data = r; }
    else if (d) { src = 'draft'; data = d; }
    else { src = 'demo'; data = normalize(window.MENU_DEMO || emptyCatalogue()); }
    data.__source = src;
    return data;
  }

  /* ---------- التصدير ---------- */
  function toJsonText(cat) {
    var clean = JSON.parse(JSON.stringify(cat));
    delete clean.__source;
    clean.version = 2;
    clean.updatedAt = new Date().toISOString();
    return JSON.stringify(clean, null, 2);
  }
  function download(filename, text, mime) {
    var blob = new Blob([text], { type: (mime || 'application/json') + ';charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function exportFile(cat) { download('products.json', toJsonText(cat), 'application/json'); }

  /* ---------- السلة ---------- */
  function readCart() {
    var c = readJson(CART_KEY);
    return Array.isArray(c) ? c : [];
  }
  function saveCart(items) { writeJson(CART_KEY, items || []); }

  window.MenuStore = {
    uid: uid, num: num, egp: egp, digits: digits, waNumber: waNumber, waLink: waLink, waAppLink: waAppLink,
    load: load, normalize: normalize, emptyCatalogue: emptyCatalogue,
    readDraft: readDraft, saveDraft: saveDraft, clearDraft: clearDraft, hasDraft: hasDraft,
    toJsonText: toJsonText, exportFile: exportFile, download: download,
    readCart: readCart, saveCart: saveCart, DRAFT_KEY: DRAFT_KEY, CART_KEY: CART_KEY
  };
})();
