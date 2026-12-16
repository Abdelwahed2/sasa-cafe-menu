/* ============================================================
   صفحة المنيو (واجهة العميل)
   ============================================================ */
(function () {
  'use strict';
  var S = window.MenuStore;
  var CFG = window.MENU_CONFIG || {};
  var CUR = CFG.currency || 'ج.م';
  var cat = null, cart = [], activeCat = '', query = '';
  var CUSTOMER_KEY = (CFG.storageKey || 'menuapp') + '.customer.v1';

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(v) { return S.egp(v); }
  function store() { return (cat && cat.store) || {}; }
  function waNum() { return S.waNumber(store().whatsapp || CFG.whatsappNumber); }

  /* ---------- تشغيل ---------- */
  function init() {
    cart = S.readCart();
    bindUI();
    S.load().then(function (c) {
      cat = c;
      paint();
      renderCart();
      warmImages();
    }).catch(function (e) {
      $('menuRoot').innerHTML = '<div class="empty-state"><b>مشكلة في تحميل المنيو</b>' + esc(e.message) + '</div>';
    });
  }

  /* ---------- أغلفة الهيرو ----------
     خمس أغلفة جاهزة في assets/covers، بتتبدل لوحدها كل شوية
     بانتقال ناعم. لو صاحب المكان رفع غلاف من صفحة الإدارة،
     الغلاف بتاعه هو اللي بيظهر لوحده من غير تبديل. */
  var HERO_COVERS = [
    'assets/covers/cover-1.webp',
    'assets/covers/cover-2.webp',
    'assets/covers/cover-3.webp',
    'assets/covers/cover-4.webp',
    'assets/covers/cover-5.webp'
  ];
  var HERO_SLOTS = HERO_COVERS.length;
  var HERO_OLD_COVER = 'assets/cover.svg';   /* الغلاف القديم = مفيش غلاف مخصص */
  var HERO_EVERY = 7000;
  var heroTimer = null, heroSlideA = null, heroSlideB = null, heroFront = 0;

  /* الخانة اللي صاحب المكان رفع فيها غلاف = غلافه، واللي فاضية = الغلاف الجاهز بتاعها */
  function heroList(st) {
    st = st || {};
    var custom = Array.isArray(st.covers) ? st.covers.slice(0, HERO_SLOTS) : [];
    var single = String(st.cover || '').trim();
    if (single === HERO_OLD_COVER) single = '';
    var hasAny = false, i;
    for (i = 0; i < custom.length; i++) { if (String(custom[i] || '').trim()) hasAny = true; }
    if (single && !hasAny) custom = [single];
    var out = [];
    for (i = 0; i < HERO_SLOTS; i++) {
      var u = String(custom[i] || '').trim();
      out.push(u && u !== HERO_OLD_COVER ? u : HERO_COVERS[i]);
    }
    return out;
  }

  function paintHeroCovers(st) { startHero(heroList(st)); }

  function startHero(list) {
    heroSlideA = $('heroSlideA');
    heroSlideB = $('heroSlideB');
    if (!heroSlideA || !heroSlideB || !list || !list.length) return;
    if (heroTimer) { clearInterval(heroTimer); heroTimer = null; }

    heroSlideA.src = list[0];
    heroSlideA.classList.add('is-active');
    heroSlideB.classList.remove('is-active');
    heroSlideB.removeAttribute('src');
    heroFront = 0;
    if (list.length < 2) return;

    var at = 0;
    function advance() {
      if (document.hidden) return;            /* التاب مقفول: منبدّلش في الخلفية */
      at = (at + 1) % list.length;
      var back = heroFront === 0 ? heroSlideB : heroSlideA;
      var front = heroFront === 0 ? heroSlideA : heroSlideB;
      var swapped = false;
      function swap() {
        if (swapped) return;
        swapped = true;
        back.classList.add('is-active');
        front.classList.remove('is-active');
        heroFront = heroFront === 0 ? 1 : 0;
      }
      back.onload = swap;
      back.onerror = function () { swapped = true; };
      back.src = list[at];
      if (back.complete && back.naturalWidth) swap();
    }
    heroTimer = setInterval(advance, HERO_EVERY);
  }

  function paint() {
    var st = store();
    document.title = (st.name || 'المنيو') + ' — المنيو';
    $('brandName').textContent = st.name || 'المنيو';
    $('footName').textContent = st.name || 'المنيو';
    $('heroTitle').textContent = st.name || 'المنيو';
    $('heroKicker').textContent = st.kicker || 'منيو إلكتروني';
    $('heroTagline').textContent = st.tagline || '';
    $('heroTagline').hidden = !st.tagline;

    var logo = st.logo || 'assets/logo.svg';
    $('brandLogo').src = logo; $('footLogo').src = logo;
    paintHeroCovers(st);

    var meta = [];
    if (st.hours) meta.push(iconClock + '<span>' + esc(st.hours) + '</span>');
    if (st.address) meta.push(iconPin + '<span>' + esc(st.address) + '</span>');
    if (st.phone) meta.push(iconPhone + '<span dir="ltr">' + esc(st.phone) + '</span>');
    $('heroMeta').innerHTML = meta.join('');

    if (st.phone) {
      $('heroCall').hidden = false;
      $('heroCall').href = 'tel:' + S.digits(st.phone);
      $('heroCall').textContent = 'اتصل بينا';
    }
    if (st.notice) {
      var n = document.createElement('div');
      n.className = 'notice';
      n.textContent = st.notice;
      $('heroMeta').after(n);
    }

    var lines = [];
    if (st.address) lines.push(iconPin + '<span>' + esc(st.address) + '</span>');
    if (st.hours) lines.push(iconClock + '<span>' + esc(st.hours) + '</span>');
    if (st.phone) lines.push(iconPhone + '<span dir="ltr">' + esc(st.phone) + '</span>');
    lines.push(iconWa + '<span>الطلبات على واتساب</span>');
    $('footLines').innerHTML = lines.join('');

    paintComplaints(st);

    renderChips();
    renderMenu();
  }

  /* سطر الشكاوي والاقتراحات — في آخر الصفحة بس (اتشال من الهيرو) */
  function paintComplaints(st) {
    var local = S.digits(st.complaints);
    var footEl = $('footContact');
    if (!footEl) return;
    if (!local) {
      footEl.hidden = true;
      footEl.innerHTML = '';
      return;
    }
    var intl = S.waNumber(local);
    var waText = 'السلام عليكم، بخصوص ' + (st.name || 'المنيو') + ':';
    var waHref = 'https://wa.me/' + intl + '?text=' + encodeURIComponent(waText);
    footEl.innerHTML =
      '<span class="cpl-label">للشكاوي والاقتراحات:</span>' +
      '<a class="cpl-num" href="' + esc(waHref) + '" target="_blank" rel="noopener" title="راسلنا على واتساب" dir="ltr">' +
      iconWa + '<span>' + esc(local) + '</span></a>' +
      '<a class="cpl-call" href="tel:' + esc(local) + '" title="اتصل" aria-label="اتصل على ' + esc(local) + '">' +
      iconPhone + '<span>اتصال</span></a>';
    footEl.hidden = false;
  }

  var iconClock = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  var iconPin = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg>';
  var iconPhone = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h3l2 5-2.2 1.4a12 12 0 0 0 5.8 5.8L15 13l5 2v3a2 2 0 0 1-2.2 2A16 16 0 0 1 3 5.2 2 2 0 0 1 5 3Z"/></svg>';
  var iconWa = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.5 15.2L2 22l4.9-1.4A10 10 0 1 0 12 2Zm0 2a8 8 0 1 1-4.2 14.8l-.4-.2-2.6.7.7-2.5-.2-.4A8 8 0 0 1 12 4Zm-3.1 4.3c-.2 0-.5.1-.7.4-.3.3-.8.9-.8 1.9 0 1 .7 2 1 2.4.3.4 1.6 2.4 3.9 3.3 1.9.7 2.3.6 2.7.6.4 0 1.3-.5 1.5-1.1.2-.5.2-1 .1-1.1 0-.1-.2-.2-.4-.3l-1.4-.7c-.2-.1-.4-.1-.5.1l-.6.8c-.1.1-.3.2-.5.1-.2-.1-.9-.3-1.7-1.1-.6-.6-1-1.2-1.1-1.4-.1-.2 0-.3.1-.4l.4-.5c.1-.2.1-.3 0-.4l-.6-1.5c-.2-.4-.3-.4-.5-.4h-.4Z"/></svg>';

  /* ---------- الأقسام والمنيو ---------- */
  function catsWithItems() {
    return (cat.categories || []).filter(function (c) {
      return (cat.products || []).some(function (p) { return p.categoryId === c.id; });
    });
  }
  function renderChips() {
    var list = catsWithItems();
    var html = '<button class="chip' + (activeCat === '' ? ' active' : '') + '" data-cat="">الكل</button>';
    list.forEach(function (c) {
      html += '<button class="chip' + (activeCat === c.id ? ' active' : '') + '" data-cat="' + esc(c.id) + '">' + esc(c.name) + '</button>';
    });
    $('catBar').innerHTML = html;
    Array.prototype.forEach.call($('catBar').querySelectorAll('.chip'), function (b) {
      b.addEventListener('click', function () {
        activeCat = b.getAttribute('data-cat');
        renderChips(); renderMenu();
        var target = activeCat ? document.querySelector('[data-section="' + activeCat + '"]') : null;
        if (target) {
          var y = target.getBoundingClientRect().top + window.pageYOffset - 150;
          window.scrollTo({ top: y, behavior: 'smooth' });
        } else {
          window.scrollTo({ top: $('menuRoot').offsetTop - 120, behavior: 'smooth' });
        }
      });
    });
  }

  /* بعد ما المنيو يظهر: نطلب من الـservice worker ينزّل صور
     المنتجات في الخلفية، فأول زيارة بتنزّلهم والباقي بيفتح فورًا. */
  function warmImages() {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return;
    var urls = [];
    (cat && cat.products ? cat.products : []).forEach(function (p) {
      if (p.image && p.image.indexOf('assets/products/') === 0) {
        urls.push(p.image.replace('assets/products/', 'assets/products/w480/'));
      }
    });
    if (!urls.length) return;
    var go = function () {
      try { navigator.serviceWorker.controller.postMessage({ type: 'WARM', urls: urls }); } catch (e) {}
    };
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 4000 });
    else setTimeout(go, 2500);
  }

  function match(p) {
    if (!query) return true;
    var q = query.trim().toLowerCase();
    return (p.name + ' ' + (p.desc || '')).toLowerCase().indexOf(q) >= 0;
  }

  function cardHtml(p) {
    var img = p.image || placeholder(p.name);
    var cardImg = img.indexOf('assets/products/') === 0 ? img.replace('assets/products/', 'assets/products/w480/') : img;
    var soldout = p.available ? '' : '<div class="badge-soldout">خلص مؤقتاً</div>';
    var feat = p.featured && p.available ? '<span class="badge-feat">الأكثر طلباً</span>' : '';
    return '<article class="card" data-open="' + esc(p.id) + '">' +
      '<div class="card-media"><img loading="lazy" decoding="async" src="' + esc(cardImg) + '" alt="' + esc(p.name) + '">' + feat + soldout + '</div>' +
      '<div class="card-body">' +
      '<div class="card-name">' + esc(p.name) + '</div>' +
      (p.desc ? '<div class="card-desc">' + esc(p.desc) + '</div>' : '<div class="card-desc"></div>') +
      '<div class="card-foot">' +
      '<div class="price">' + money(p.price) + '</div>' +
      (p.available ? '<button class="add-btn" data-add="' + esc(p.id) + '" aria-label="أضف ' + esc(p.name) + '">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>' : '') +
      '</div></div></article>';
  }

  function renderMenu() {
    var list = catsWithItems();
    var html = '';
    var shown = 0;
    list.forEach(function (c) {
      if (activeCat && activeCat !== c.id) return;
      var items = cat.products.filter(function (p) { return p.categoryId === c.id && match(p); });
      if (!items.length) return;
      shown += items.length;
      items.sort(function (a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0); });
      html += '<section class="cat-section" data-section="' + esc(c.id) + '">' +
        '<h2 class="cat-title">' + esc(c.name) + ' <small>' + items.length + ' صنف</small></h2>' +
        '<div class="grid">' + items.map(cardHtml).join('') + '</div></section>';
    });
    if (!shown) {
      html = '<div class="empty-state"><b>' + (query ? 'مفيش نتائج للبحث ده' : 'المنيو فاضي') + '</b>' +
        (query ? 'جرّب كلمة تانية.' : 'صاحب المكان لسه بيضيف الأصناف.') + '</div>';
    }
    $('menuRoot').innerHTML = html;
  }

  function placeholder(name) {
    var hue = 24;
    for (var i = 0; i < (name || '').length; i++) hue = (hue + name.charCodeAt(i) * 7) % 360;
    var body = '<path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0Z"/><path d="M8.5 8.2c0-2 1.6-2 1.6-4M13.9 8.2c0-2 1.6-2 1.6-4"/>';
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="hsl(' + hue + ',64%,96%)"/><stop offset="1" stop-color="hsl(' + hue + ',46%,85%)"/>' +
      '</linearGradient></defs><rect width="480" height="360" fill="url(#g)"/>' +
      '<circle cx="240" cy="180" r="92" fill="hsl(' + hue + ',72%,99%)" opacity=".9"/>' +
      '<g transform="translate(240,180) scale(4.6) translate(-12,-12)" fill="none" stroke="hsl(' + hue + ',42%,36%)" ' +
      'stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">' + body + '</g></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }


  /* ---------- شيت المنتج ---------- */
  var sheetState = { p: null, qty: 1 };

  /* الاختيار الافتراضي في شاشة الطلب: المشروبات الساخنة بتبدأ بـ«وسط» */
  function isSugarGroup(g) {
    return g && (g.id === 'o_sugar' || /\u0633\u0643\u0631/.test(g.name || ''));
  }
  function defaultChoiceId(p, g) {
    var pref = CFG.hotSugarDefault || '';
    var hotIds = CFG.hotCategoryIds || ['c_hot'];
    if (!pref || !isSugarGroup(g)) return '';
    if (hotIds.indexOf(p.categoryId) < 0) return '';
    var hit = (g.choices || []).filter(function (c) { return c.name === pref; })[0];
    return hit ? hit.id : '';
  }

  function openSheet(id) {
    var p = cat.products.filter(function (x) { return x.id === id; })[0];
    if (!p || !p.available) return;
    sheetState.p = p; sheetState.qty = 1;
    $('sheetImg').src = p.image || placeholder(p.name);
    $('sheetName').textContent = p.name;
    $('sheetDesc').textContent = p.desc || '';
    $('sheetDesc').hidden = !p.desc;
    var html = '';
    (p.options || []).forEach(function (g) {
      if (!g.choices || !g.choices.length) return;
      html += '<div class="opt-group" data-group="' + esc(g.id) + '">' +
        '<div class="opt-head"><b>' + esc(g.name) + '</b>' + (function () {
          var b = ['<em>' + (g.required ? 'مطلوب' : 'اختياري') + '</em>'];
          if (g.multi) b.push('<em>تقدر تختار أكتر من واحد</em>');
          return b.join('');
        })() + '</div>' +
        '<div class="opt-list">' + g.choices.map(function (c, i) {
          var defId = defaultChoiceId(p, g);
          var checked = (!g.multi && g.required && (defId ? c.id === defId : i === 0)) ? ' checked' : '';
          return '<label class="opt-pill"><input type="' + (g.multi ? 'checkbox' : 'radio') + '" name="og_' + esc(g.id) + '" value="' + esc(c.id) + '"' + checked + '>' +
            '<span>' + esc(c.name) + '</span>' +
            (c.price ? '<span class="delta">+ ' + S.num(c.price) + ' ' + CUR + '</span>' : '') + '</label>';
        }).join('') + '</div></div>';
    });
    if (p.note && p.note.on) {
      html += '<div class="sheet-note">' +
        '<label for="sheetNote">' + esc(p.note.label || 'ملاحظات على الطلب') + '</label>' +
        '<textarea id="sheetNote" maxlength="140" rows="2" placeholder="اكتب أي حاجة تحب نقولها للمحضر"></textarea>' +
        '</div>';
    }
    $('sheetOptions').innerHTML = html;
    $('sheetQty').textContent = '1';
    Array.prototype.forEach.call($('sheetOptions').querySelectorAll('input'), function (inp) {
      inp.addEventListener('change', updateSheetPrice);
    });
    updateSheetPrice();
    $('sheet').classList.add('open');
    $('sheet').setAttribute('aria-hidden', 'false');
    $('scrim').classList.add('show');
    document.body.classList.add('no-scroll');
  }

  function sheetSelections() {
    var p = sheetState.p, sel = [], extra = 0;
    (p.options || []).forEach(function (g) {
      var picked = $('sheetOptions').querySelectorAll('input[name="og_' + g.id + '"]:checked');
      Array.prototype.forEach.call(picked, function (inp) {
        var c = g.choices.filter(function (x) { return x.id === inp.value; })[0];
        if (c) { sel.push({ group: g.name, name: c.name, price: S.num(c.price) }); extra += S.num(c.price); }
      });
    });
    return { sel: sel, extra: extra };
  }
  function updateSheetPrice() {
    var s = sheetSelections();
    var unit = S.num(sheetState.p.price) + s.extra;
    $('sheetPrice').textContent = money(unit * sheetState.qty);
  }
  function closeSheet() {
    $('sheet').classList.remove('open');
    $('sheet').setAttribute('aria-hidden', 'true');
    if (!$('drawer').classList.contains('open')) {
      $('scrim').classList.remove('show');
      document.body.classList.remove('no-scroll');
    }
  }
  function addFromSheet() {
    var s = sheetSelections(), p = sheetState.p;
    var noteEl = $('sheetNote');
    var note = noteEl ? noteEl.value.trim().slice(0, 140) : '';
    var key = p.id + '|' + s.sel.map(function (x) { return x.name; }).sort().join(',') + '|' + note;
    var existing = cart.filter(function (i) { return i.key === key; })[0];
    if (existing) existing.qty += sheetState.qty;
    else cart.push({
      key: key, id: p.id, name: p.name, image: p.image || '',
      price: S.num(p.price) + s.extra, qty: sheetState.qty, opts: s.sel, note: note
    });
    S.saveCart(cart);
    renderCart();
    closeSheet();
    toast('اتضاف للسلة · ' + p.name, true);
  }

  /* ---------- السلة ---------- */
  function cartCount() { return cart.reduce(function (n, i) { return n + i.qty; }, 0); }
  function subtotal() { return cart.reduce(function (n, i) { return n + i.price * i.qty; }, 0); }
  /* ---------- طريقة الطلب: تيك أواي / داخل الكافيه ---------- */
  var ORDER_TYPE_LABEL = { takeaway: 'تيك أواي', dinein: 'داخل الكافيه', delivery: 'توصيل', pickup: 'استلام من الفرع' };
  var ORDER_TYPE_ICON = { takeaway: '\ud83e\udd61', dinein: '\ud83e\ude91', delivery: '\ud83d\udef5', pickup: '\ud83c\udfc3' };
  function orderTypes() {
    var list = (CFG.orderTypes && CFG.orderTypes.length) ? CFG.orderTypes : ['takeaway', 'dinein'];
    list = list.filter(function (t) { return ORDER_TYPE_LABEL[t]; });
    return list.length ? list : ['takeaway'];
  }
  function defaultOrderType() {
    var def = CFG.defaultOrderType || 'takeaway';
    return orderTypes().indexOf(def) < 0 ? orderTypes()[0] : def;
  }
  function renderOrderTypes() {
    var host = $('orderTypeSeg');
    if (!host) return;
    var def = defaultOrderType();
    host.innerHTML = orderTypes().map(function (t) {
      return '<label><input type="radio" name="orderType" value="' + t + '"' + (t === def ? ' checked' : '') + '>' + ORDER_TYPE_LABEL[t] + '</label>';
    }).join('');
  }
  function orderType() {
    var r = document.querySelector('input[name="orderType"]:checked');
    return r ? r.value : defaultOrderType();
  }
  function tableLimits() {
    var lo = parseInt(CFG.tableMin, 10), hi = parseInt(CFG.tableMax, 10);
    if (!isFinite(lo) || lo < 1) lo = 1;
    if (!isFinite(hi) || hi < lo) hi = 99;
    return { min: lo, max: hi };
  }
  function latinDigits(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }
  function tableValue() { return latinDigits($('cTable').value).replace(/\D/g, ''); }
  function tableOk() {
    var v = tableValue();
    if (!v) return false;
    var n = parseInt(v, 10), lim = tableLimits();
    return n >= lim.min && n <= lim.max;
  }
  function orderTypeLine(type) {
    var label = ORDER_TYPE_LABEL[type] || ORDER_TYPE_LABEL.takeaway;
    if (type === 'dinein') return ORDER_TYPE_ICON.dinein + ' ' + label + ' — طاولة ' + tableValue();
    return (ORDER_TYPE_ICON[type] || '') + ' ' + label;
  }
  function deliveryFee() {
    var st = store();
    return (orderType() === 'delivery' && cart.length) ? S.num(st.deliveryFee) : 0;
  }
  function grandTotal() { return subtotal() + deliveryFee(); }

  function renderCart() {
    var n = cartCount();
    $('cartCount').textContent = n;
    $('cartCount').hidden = n === 0;
    $('fabCount').textContent = n;
    $('fabTotal').textContent = money(grandTotal());
    $('cartFab').classList.toggle('show', n > 0);
    $('cartBtn').setAttribute('aria-label', 'السلة (' + n + ')');

    if (!cart.length) {
      $('cartList').innerHTML = '';
      $('cartEmpty').hidden = false;
      $('toCheckout').disabled = true;
      $('sendWa').disabled = true;
      $('totals').innerHTML = '';
      $('drawerFoot').hidden = true;
      return;
    }
    if ($('sentView').hidden) $('drawerFoot').hidden = false;
    $('cartEmpty').hidden = true;
    $('toCheckout').disabled = false;
    $('sendWa').disabled = false;

    $('cartList').innerHTML = cart.map(function (it, idx) {
      var opts = (it.opts || []).map(function (o) { return esc(o.group) + ': ' + esc(o.name); }).join(' · ');
      return '<div class="cart-line">' +
        '<img class="cart-thumb" src="' + esc(it.image || placeholder(it.name)) + '" alt="">' +
        '<div class="cart-line-main">' +
        '<div class="cart-line-name">' + esc(it.name) + '</div>' +
        (opts ? '<div class="cart-line-opts">' + opts + '</div>' : '') +
        (it.note ? '<div class="cart-line-note">✎ ' + esc(it.note) + '</div>' : '') +
        '<div class="cart-line-row">' +
        '<div class="qty"><button type="button" data-dec="' + idx + '" aria-label="أقل">−</button><b>' + it.qty + '</b><button type="button" data-inc="' + idx + '" aria-label="أكتر">+</button></div>' +
        '<span class="line-price">' + money(it.price * it.qty) + '</span>' +
        '</div>' +
        '<button type="button" class="link-danger" data-del="' + idx + '">شيل من السلة</button>' +
        '</div></div>';
    }).join('');

    var st = store(), fee = deliveryFee();
    var html = '<div class="row"><span>المجموع الفرعي</span><span>' + money(subtotal()) + '</span></div>';
    if (fee) html += '<div class="row"><span>التوصيل</span><span>' + money(fee) + '</span></div>';
    html += '<div class="row grand"><span>الإجمالي</span><span>' + money(grandTotal()) + '</span></div>';
    if (st.minOrder && subtotal() < S.num(st.minOrder)) {
      html += '<div class="row" style="color:#C0392B;font-size:12px"><span>أقل قيمة للطلب ' + money(st.minOrder) + '</span><span></span></div>';
    }
    $('totals').innerHTML = html;
  }

  /* ---------- الدرج ---------- */
  function openDrawer() {
    $('drawer').classList.add('open');
    $('drawer').setAttribute('aria-hidden', 'false');
    $('scrim').classList.add('show');
    document.body.classList.add('no-scroll');
    /* التوست بيتشال عشان ميتغطّاش على عنوان الدرج */
    $('toast').classList.remove('show');
    clearTimeout(toastTimer);
    showView('cart');
  }
  function closeDrawer() {
    $('drawer').classList.remove('open');
    $('drawer').setAttribute('aria-hidden', 'true');
    $('scrim').classList.remove('show');
    document.body.classList.remove('no-scroll');
    showView('cart');
  }
  function showView(v) {
    $('cartView').hidden = v !== 'cart';
    $('checkoutView').hidden = v !== 'checkout';
    $('sentView').hidden = v !== 'sent';
    $('drawerTitle').textContent = v === 'checkout' ? 'بيانات الطلب' : v === 'sent' ? 'تم' : 'سلة الطلب';
    $('toCheckout').hidden = v !== 'cart';
    $('sendWa').hidden = v !== 'checkout';
    $('drawerFoot').hidden = v === 'sent';
    if (v === 'cart') renderCart();
  }

  /* ---------- الإرسال على واتساب ---------- */
  function buildMessage(phone) {
    var st = store(), type = orderType();
    var L = [];
    L.push('*طلب جديد* 🧾');
    L.push(orderTypeLine(type));
    if (type === 'delivery') {
      var addr = $('cAddress').value.trim();
      if (addr) L.push('📍 العنوان: ' + addr);
    }
    L.push('*' + (st.name || 'المنيو') + '*');
    L.push('');
    var name = $('cName').value.trim();
    if (name) L.push('👤 الاسم: ' + name);
    if (phone) L.push('📱 الموبايل: ' + phone);
    L.push('──────────');
    cart.forEach(function (it, i) {
      L.push((i + 1) + ') ' + it.name + ' × ' + it.qty);
      (it.opts || []).forEach(function (o) {
        L.push('   • ' + o.group + ': ' + o.name + (o.price ? ' (+' + S.num(o.price) + ' ' + CUR + ')' : ''));
      });
      if (it.note) L.push('   ✎ ' + it.note);
      L.push('   = ' + money(it.price * it.qty));
    });
    L.push('──────────');
    L.push('المجموع: ' + money(subtotal()));
    var fee = deliveryFee();
    if (fee) L.push('التوصيل: ' + money(fee));
    L.push('*الإجمالي: ' + money(grandTotal()) + '*');
    var notes = $('cNotes').value.trim();
    if (notes) { L.push(''); L.push('📝 ملاحظات: ' + notes); }
    return L.join('\n');
  }

  function sendOrder() {
    if (!cart.length) return;
    var phone = $('cPhone').value.trim();
    var ok = true;
    if (orderType() === 'delivery' && !$('cAddress').value.trim()) {
      $('cAddress').classList.add('invalid');
      $('addressErr').classList.add('show');
      ok = false;
    }
    if (orderType() === 'dinein' && !tableOk()) {
      $('cTable').classList.add('invalid');
      $('tableErr').classList.add('show');
      $('cTable').focus({ preventScroll: true });
      ok = false;
    }
    if (!ok) return;

    var msg = buildMessage(phone);
    var url = S.waLink(msg);
    var appUrl = S.waAppLink(msg);
    window.__lastWaUrl = url;
    window.__lastWaAppUrl = appUrl;
    $('waFallback').href = url;

    try {
      localStorage.setItem(CUSTOMER_KEY, JSON.stringify({
        name: $('cName').value.trim(), phone: phone,
        address: $('cAddress').value.trim(), type: orderType()
      }));
    } catch (e) {}

    showView('sent');
    var appWindow = window.open(appUrl, '_blank');
    var onVisibilityChange = function () {
      if (document.hidden) {
        clearTimeout(fallbackTimer);
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
    var fallbackTimer = setTimeout(function () {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (!document.hidden) {
        if (appWindow && !appWindow.closed) appWindow.location.href = url;
        else window.location.href = url;
      }
    }, 1500);
    document.addEventListener('visibilitychange', onVisibilityChange);
    cart = []; S.saveCart(cart); renderCart();
    $('cNotes').value = '';
  }

  /* ---------- ربط الأحداث ---------- */
  function bindUI() {
    window.addEventListener('scroll', function () {
      $('topbar').classList.toggle('stuck', window.pageYOffset > 6);
    }, { passive: true });

    $('heroCta').addEventListener('click', function () {
      var y = $('menuRoot').offsetTop - 120;
      window.scrollTo({ top: y < 0 ? 0 : y, behavior: 'smooth' });
    });
    $('cartBtn').addEventListener('click', openDrawer);
    $('cartFab').addEventListener('click', openDrawer);
    $('drawerClose').addEventListener('click', closeDrawer);
    $('sheetClose').addEventListener('click', closeSheet);
    $('scrim').addEventListener('click', function () { closeDrawer(); closeSheet(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeSheet(); closeDrawer(); }
    });

    $('sheetMinus').addEventListener('click', function () {
      if (sheetState.qty > 1) sheetState.qty--;
      $('sheetQty').textContent = sheetState.qty; updateSheetPrice();
    });
    $('sheetPlus').addEventListener('click', function () {
      if (sheetState.qty < 99) sheetState.qty++;
      $('sheetQty').textContent = sheetState.qty; updateSheetPrice();
    });
    $('sheetAdd').addEventListener('click', addFromSheet);

    $('searchInput').addEventListener('input', function (e) {
      query = e.target.value; renderMenu();
    });

    $('menuRoot').addEventListener('click', function (e) {
      var add = e.target.closest('[data-add]');
      if (add) {
        e.stopPropagation();
        var id = add.getAttribute('data-add');
        var p = cat.products.filter(function (x) { return x.id === id; })[0];
        if (!p) return;
        if (p.options && p.options.some(function (g) { return g.choices && g.choices.length; })) openSheet(id);
        else {
          var key = p.id + '|';
          var ex = cart.filter(function (i) { return i.key === key; })[0];
          if (ex) ex.qty++;
          else cart.push({ key: key, id: p.id, name: p.name, image: p.image || '', price: S.num(p.price), qty: 1, opts: [] });
          S.saveCart(cart); renderCart(); toast('اتضاف للسلة · ' + p.name, true);
        }
        return;
      }
      var open = e.target.closest('[data-open]');
      if (open) openSheet(open.getAttribute('data-open'));
    });

    $('cartList').addEventListener('click', function (e) {
      var inc = e.target.closest('[data-inc]'), dec = e.target.closest('[data-dec]'), del = e.target.closest('[data-del]');
      if (inc) { cart[+inc.getAttribute('data-inc')].qty++; }
      else if (dec) {
        var i = +dec.getAttribute('data-dec');
        if (cart[i].qty > 1) cart[i].qty--; else cart.splice(i, 1);
      } else if (del) { cart.splice(+del.getAttribute('data-del'), 1); }
      else return;
      S.saveCart(cart); renderCart();
    });

    renderOrderTypes();
    Array.prototype.forEach.call(document.querySelectorAll('input[name="orderType"]'), function (r) {
      r.addEventListener('change', function () {
        var t = orderType();
        $('addressField').hidden = t !== 'delivery';
        $('tableField').hidden = t !== 'dinein';
        if (t !== 'dinein') { $('cTable').classList.remove('invalid'); $('tableErr').classList.remove('show'); }
        renderCart();
      });
    });
    (function () {
      var cur = document.querySelector('input[name="orderType"]:checked');
      if (cur) cur.dispatchEvent(new Event('change'));
    })();

    $('toCheckout').addEventListener('click', function () {
      showView('checkout');
      $('drawer').querySelector('.drawer-scroll:not([hidden])');
      setTimeout(function () { $('cPhone').focus({ preventScroll: true }); }, 260);
    });
    $('sendWa').addEventListener('click', sendOrder);
    $('cPhone').addEventListener('input', function () {
      $('cPhone').classList.remove('invalid');
    });
    $('cAddress').addEventListener('input', function () {
      $('cAddress').classList.remove('invalid'); $('addressErr').classList.remove('show');
    });
    $('cTable').addEventListener('input', function () {
      $('cTable').classList.remove('invalid'); $('tableErr').classList.remove('show');
    });
    $('newOrder').addEventListener('click', function () {
      closeDrawer();
      $('cPhone').value = ''; $('cNotes').value = ''; $('cTable').value = '';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    restoreCustomer();
  }

  function restoreCustomer() {
    try {
      var c = JSON.parse(localStorage.getItem(CUSTOMER_KEY) || 'null');
      if (!c) return;
      if (c.name) $('cName').value = c.name;
      if (c.phone) $('cPhone').value = c.phone;
      if (c.address) $('cAddress').value = c.address;
      if (c.type) {
        var r = document.querySelector('input[name="orderType"][value="' + c.type + '"]');
        if (r) { r.checked = true; r.dispatchEvent(new Event('change')); }
      }
    } catch (e) {}
  }

  var toastTimer;
  function toast(msg, ok) {
    var t = $('toast');
    t.querySelector('span').textContent = msg;
    t.classList.toggle('ok', !!ok);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
