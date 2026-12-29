// Quảng cáo AdMob cho bản iPhone (Capacitor). Đọc cấu hình từ ads-config.js (window.YHCT_ADS.admob).
// Nguyên tắc:
//  - một biểu ngữ nhỏ trong dải riêng phía trên thanh tab, có nhãn "Quảng cáo", không đè lên nội dung hay nút bấm;
//  - chỉ hiện ở màn hình tra cứu và học (danh sách SHOW); không hiện ở Khám bệnh, công cụ lâm sàng, kiểm tra tương kỵ, mô hình 3D, bài thi, AI;
//  - ẩn khi mở bảng bật lên, khi đang gõ phím, khi mất mạng;
//  - chỉ quảng cáo KHÔNG cá nhân hóa (npa), không theo dõi người dùng nên không hỏi quyền theo dõi (ATT).
(function () {
  'use strict';
  var C = (window.YHCT_ADS || {}).admob || {};
  var cap = window.Capacitor;
  if (!C.banner || !cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;
  var P = cap.Plugins && cap.Plugins.AdMob, A = window.App;
  if (!P || !A) return;

  var SHOW = { home: 1, list: 1, learn: 1, lib: 1, books: 1, quotes: 1, herb: 1, point: 1, formula: 1, disease: 1, term: 1, meridian: 1, plant: 1, quote: 1, lesson: 1, book: 1, wuxing: 1 };
  var GAP = 6;            // khoảng cách biểu ngữ – thanh tab, tránh bấm nhầm
  var LABEL = 16;         // chiều cao dòng nhãn "Quảng cáo"
  var ready = false, made = false, visible = false, busy = false, again = false, height = 0, retryAt = 0, lastBottom = -1;

  var css = document.createElement('style');
  css.textContent =
    ':root{--adh:0px}' +
    '.adstrip{position:fixed;left:0;right:0;bottom:calc(var(--tabbar-now,62px) + env(safe-area-inset-bottom,0px));height:var(--adh);z-index:24;overflow:hidden;background:var(--surface);border-top:1px solid var(--line);display:none}' +
    '.adstrip span{display:block;text-align:center;font:600 10px/' + LABEL + 'px system-ui,sans-serif;letter-spacing:.08em;color:var(--muted,#6B7C93)}' +
    'body.has-ad .adstrip{display:block}' +
    'body.has-ad .view{padding-bottom:calc(var(--tabbar-h) + 28px + var(--adh) + env(safe-area-inset-bottom,0px))}' +
    'body.has-ad .toast{bottom:calc(var(--tabbar-h) + 18px + var(--adh) + env(safe-area-inset-bottom,0px))}' +
    'body.has-ad .paratools{bottom:calc(var(--tabbar-h) + 12px + var(--adh) + env(safe-area-inset-bottom,0px))}' +
    'body.has-ad .tmini{bottom:calc(var(--tabbar-h) + 14px + var(--adh) + env(safe-area-inset-bottom,0px))}';
  document.head.appendChild(css);
  var strip = document.createElement('div');
  strip.className = 'adstrip'; strip.setAttribute('aria-hidden', 'true');
  strip.innerHTML = '<span>Quảng cáo</span>';
  document.body.appendChild(strip);

  function barH() {   // chiều cao thanh tab, không tính vùng an toàn (0 khi thanh tab ẩn ở màn hình ngang rộng)
    var b = document.querySelector('.tabbar-in');
    return b && b.offsetParent !== null ? b.offsetHeight : (b && getComputedStyle(b.parentElement).display !== 'none' ? b.offsetHeight : 0);
  }
  function typing() {
    var e = document.activeElement;
    return !!(e && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || e.isContentEditable) && !/^(checkbox|radio|button|range)$/.test(e.type || ''));
  }
  function overlay() {
    if (A.sheetOpen && A.sheetOpen()) return true;
    var s = document.getElementById('scrim');
    return !!(s && s.classList.contains('on'));
  }
  function want() {
    var cur; try { cur = A.cur(); } catch (e) { return false; }
    return ready && navigator.onLine !== false && !document.hidden && !!cur && !!SHOW[cur.v] && !overlay() && !typing();
  }
  function paint() {
    var on = visible && height > 0;
    document.documentElement.style.setProperty('--adh', on ? (height + LABEL + GAP) + 'px' : '0px');
    document.documentElement.style.setProperty('--tabbar-now', barH() + 'px');
    document.body.classList.toggle('has-ad', on);
  }
  function sync() {
    if (busy) { again = true; return; }
    var w = want(), bottom = barH() + GAP, job = null;
    if (w && made && bottom !== lastBottom) { made = false; visible = false; job = P.removeBanner(); again = true; }
    else if (w && !made) {
      if (Date.now() < retryAt) return;
      made = true; visible = true; lastBottom = bottom;
      job = P.getAdaptiveBannerSize({}).then(function (z) { if (z && z.height > 0) height = Math.ceil(z.height); }, function () { height = 60; }).then(function () {
        return P.showBanner({ adId: C.banner, adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: bottom, npa: true, isTesting: !!C.test });
      });
    }
    else if (w && !visible) { visible = true; job = P.resumeBanner(); }
    else if (!w && made && visible) { visible = false; paint(); job = P.hideBanner(); }
    if (!job) return;
    busy = true;
    job.catch(function () { made = false; visible = false; height = 0; retryAt = Date.now() + 60000; }).then(function () {
      busy = false; paint();
      if (again) { again = false; sync(); }
    });
  }
  var t = 0;
  function soon() { clearTimeout(t); t = setTimeout(sync, 60); }

  P.addListener('bannerAdSizeChanged', function (s) {
    if (s && s.height > 0) height = Math.ceil(s.height);
    paint();
  });
  // iOS báo SizeChanged trước khi biểu ngữ được dàn trang (chiều cao 0), nên tự đo lại sau khi tải xong.
  function measure() {
    return P.getBannerSize().then(function (s) { return s && s.height > 0 ? s : P.getAdaptiveBannerSize({}); })
      .then(function (s) { if (s && s.height > 0) height = Math.ceil(s.height); }, function () { if (!height) height = 60; }).then(paint);
  }
  P.addListener('bannerAdLoaded', function () { if (!want()) soon(); else setTimeout(measure, 80); });
  P.addListener('bannerAdFailedToLoad', function () { made = false; visible = false; height = 0; retryAt = Date.now() + 60000; paint(); setTimeout(soon, 61000); });

  var prev = A.afterRender;
  A.afterRender = function () { var r = prev ? prev.apply(this, arguments) : undefined; soon(); return r; };
  ['sheet', 'scrim'].forEach(function (id) {
    var e = document.getElementById(id);
    if (e && window.MutationObserver) new MutationObserver(sync).observe(e, { attributes: true, attributeFilter: ['class'] });
  });
  document.addEventListener('focusin', sync);
  document.addEventListener('focusout', soon);
  document.addEventListener('visibilitychange', soon);
  window.addEventListener('online', soon); window.addEventListener('offline', soon);
  window.addEventListener('resize', soon);

  P.initialize({ initializeForTesting: !!C.test, maxAdContentRating: 'General' }).then(function () {
    if (!P.requestConsentInfo) return;
    return P.requestConsentInfo().then(function (c) {
      if (c && c.isConsentFormAvailable && c.status === 'REQUIRED') return P.showConsentForm();
    }).catch(function () { });
  }).then(function () { ready = true; soon(); }, function () { });
})();
