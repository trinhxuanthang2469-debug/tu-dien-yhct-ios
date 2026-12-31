// Từ điển YHCT – lớp web app cài được (PWA): service worker, nút cài lên màn hình chính, lời nhắc lần đầu.
(function () {
  'use strict';
  var A = window.App;
  var LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  };
  var ua = navigator.userAgent || '';
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

  // ---------- service worker: chạy offline + nhận bản cập nhật ----------
  if (!window.YHCT_NATIVE && 'serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      var hadCtrl = !!navigator.serviceWorker.controller, shown = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () { if (hadCtrl && !shown) { shown = true; showUpdate(); } });
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        reg.addEventListener('updatefound', function () {
          var w = reg.installing;
          if (!w) return;
          w.addEventListener('statechange', function () {
            if (w.state === 'installed' && navigator.serviceWorker.controller && !shown) { shown = true; showUpdate(); }
          });
        });
      }).catch(function () { });
    });
  }
  function showUpdate() {
    var bar = banner('Đã có phiên bản mới của Từ điển YHCT.', 'Cập nhật', function () { location.reload(); });
    bar.classList.add('upd');
  }

  // ---------- giao diện banner ----------
  var css = document.createElement('style');
  css.textContent =
    '.pwa-bar{position:fixed;left:max(12px,env(safe-area-inset-left,0px));right:max(12px,env(safe-area-inset-right,0px));bottom:calc(var(--tabbar-h,64px) + 14px + env(safe-area-inset-bottom,0px));z-index:35;max-width:520px;margin:0 auto;display:flex;align-items:center;gap:12px;padding:10px 10px 10px 12px;border-radius:18px;background:#173A30;color:#fff;box-shadow:0 10px 30px rgba(6,22,41,.35);font:500 14px/1.35 "Be Vietnam Pro",system-ui,sans-serif;transform:translateY(16px);opacity:0;transition:transform .25s,opacity .25s}' +
    '.pwa-bar.on{transform:none;opacity:1}' +
    '.pwa-bar .ic{flex:none;width:40px;height:40px;border-radius:10px;display:block}' +
    '.pwa-bar .tx{flex:1;min-width:0}' +
    '.pwa-bar button{font:inherit;border:0;cursor:pointer}' +
    '.pwa-bar .go{flex:none;background:#9ED9D3;color:#062016;font-weight:700;padding:9px 14px;border-radius:12px}' +
    '.pwa-bar .x{flex:none;background:transparent;color:#C6CEC3;width:32px;height:32px;border-radius:10px;font-size:20px;line-height:1}' +
    '@media (min-width:960px){.pwa-bar{bottom:24px;left:auto;right:24px}}' +
    '.pwa-steps{display:grid;gap:12px;margin:8px 0 4px;padding:0;list-style:none;counter-reset:s}' +
    '.pwa-steps li{display:flex;gap:12px;align-items:flex-start;counter-increment:s}' +
    '.pwa-steps li::before{content:counter(s);flex:none;width:28px;height:28px;border-radius:50%;background:var(--jade,#14694C);color:#fff;display:grid;place-items:center;font-weight:700}' +
    '.pwa-steps svg{width:20px;height:20px;vertical-align:-4px}';
  document.head.appendChild(css);

  function banner(text, action, onAction, onClose) {
    var old = document.querySelector('.pwa-bar'); if (old) old.remove();
    var el = document.createElement('div');
    el.className = 'pwa-bar'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', text);
    el.innerHTML = '<img class="ic" src="icons/icon-192.png" alt="" width="40" height="40"><span class="tx"></span><button class="go"></button><button class="x" aria-label="Đóng">×</button>';
    el.querySelector('.tx').textContent = text;
    el.querySelector('.go').textContent = action;
    el.querySelector('.go').onclick = function () { onAction && onAction(); };
    el.querySelector('.x').onclick = function () { hide(el); onClose && onClose(); };
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('on'); });
    return el;
  }
  function hide(el) { el.classList.remove('on'); setTimeout(function () { el.remove(); }, 260); }

  // ---------- mời tải app từ cửa hàng, xin đánh giá, chia sẻ ----------
  var IOS_URL = 'https://apps.apple.com/vn/app/id6840940825';
  var PLAY_ID = 'https://play.google.com/store/apps/details?id=vn.tudienyhct.app';
  function playUrl(c) { return PLAY_ID + '&referrer=' + encodeURIComponent('utm_source=web&utm_medium=' + c); }
  var isAndroid = /Android/i.test(ua), SNOOZE = 'yhct_install_snooze', TWA = 'yhct_twa';
  // app Android (Google Play) mở trang này qua Trusted Web Activity: lần mở đầu có referrer android-app://
  if (document.referrer.indexOf('android-app://vn.tudienyhct.app') === 0) LS.set(TWA, '1');
  var inStoreApp = !!window.YHCT_NATIVE || (standalone && isAndroid && LS.get(TWA) === '1');
  function snoozed() { var t = +LS.get(SNOOZE) || 0; return Date.now() < t; }
  function snooze(days) { LS.set(SNOOZE, String(Date.now() + days * 864e5)); }
  function openUrl(u) { var w = window.open(u, '_blank', 'noopener'); if (!w && !window.YHCT_NATIVE) location.href = u; }
  window.addEventListener('beforeinstallprompt', function (e) { if (isAndroid) e.preventDefault(); });

  function busy() { return document.querySelector('.pwa-bar') || (A && A.sheetOpen && A.sheetOpen()); }
  function offer() {
    if (busy()) { setTimeout(offer, 5000); return; }
    var b = banner(isIOS ? 'Tải app miễn phí trên App Store: mô hình 3D mượt hơn, dùng khi không có mạng.' : 'Tải app miễn phí trên Google Play: mở nhanh, dùng khi không có mạng.', 'Tải app',
      function () { snooze(30); hide(b); openUrl(isIOS ? IOS_URL : playUrl('banner')); }, function () { snooze(7); });
  }
  // Safari trên iPhone đã có dải Smart App Banner của Apple (thẻ apple-itunes-app) nên không hiện thêm
  var safari = isIOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|FBAN|FBAV|Zalo|Instagram|GSA/.test(ua);
  if ((isAndroid || (isIOS && !safari)) && !standalone && !window.YHCT_NATIVE && !snoozed()) setTimeout(offer, 12000);

  // Xin đánh giá: chỉ trong app cài từ cửa hàng, từ ngày dùng thứ 3, mỗi máy hỏi tối đa 2 lần, cách nhau 60 ngày
  (function () {
    if (!inStoreApp || !A) return;
    var K = 'yhct_rate', r; try { r = JSON.parse(LS.get(K) || '{}'); } catch (e) { r = {}; }
    var today = new Date().toDateString();
    if (r.day !== today) { r.day = today; r.n = (r.n || 0) + 1; LS.set(K, JSON.stringify(r)); }
    if (r.done || r.n < 3 || (r.asked || 0) >= 2 || Date.now() - (r.at || 0) < 60 * 864e5) return;
    function ask() {
      if (busy()) { setTimeout(ask, 15000); return; }
      r.asked = (r.asked || 0) + 1; r.at = Date.now(); LS.set(K, JSON.stringify(r));
      var b = banner('Bạn thấy app thế nào? Đánh giá của bạn giúp nhiều người học YHCT tìm thấy app.', 'Đánh giá', function () {
        r.done = 1; LS.set(K, JSON.stringify(r)); hide(b); openUrl(window.YHCT_NATIVE ? 'https://apps.apple.com/app/id6840940825?action=write-review' : PLAY_ID);
      });
    }
    setTimeout(ask, 90000);
  })();

  if (A) {
    // Chia sẻ một mục: gửi đường dẫn trang riêng của mục đó (server.js: /m/… chuyển về trang đúng)
    A.shareItem = function (key) {
      var P = { point: 'huyệt', herb: 'vị thuốc', formula: 'bài thuốc', disease: 'bệnh chứng' }, g = key.split(':'), I = A.IDX[g[0]] && A.IDX[g[0]][g[1]];
      var name = I ? (g[0] === 'herb' && A.herbName ? A.herbName(I) : I.vn) : '', u = 'https://tudienyhct.io.vn/m/' + key;
      var t = 'Tra cứu ' + P[g[0]] + ' ' + name + ' trên Từ Điển YHCT';
      var N = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
      if (window.YHCT_NATIVE && N) N.share({ title: t, text: t, url: u }).catch(function () { });
      else if (navigator.share) navigator.share({ title: t, text: t, url: u }).catch(function () { });
      else if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { A.toast('Đã chép đường dẫn ' + name); }, function () { A.toast(u); });
      else A.toast(u);
    };
    A.actions.shareitem = function (t) { A.shareItem(t.getAttribute('data-key')); };
    A.installApp = function () { openUrl(isIOS ? IOS_URL : playUrl('menu')); };
  }

  // ---------- nút Quay lại của trình duyệt / điện thoại và đường dẫn sâu ----------
  // Bấm Quay lại: đóng bảng đang mở → lùi một màn hình → về trang đầu (Khám) → (lần nữa) mới thoát app.
  // Địa chỉ trang đổi theo mục đang xem (vd. #herb:nhansam) để chép, chia sẻ hoặc mở lại đúng mục.
  (function () {
    if (!A || !A.cur || !window.history || !history.pushState) return;
    var DEEP = /^(point|herb|formula|disease|term|meridian|plant|book|lesson|quote|tsign|case):[\w.\-]+$/;
    function hashOf() { var c = A.cur(); return c && c.id && DEEP.test(c.v + ':' + c.id) ? '#' + c.v + ':' + c.id : ''; }
    function url() { return location.pathname + location.search + hashOf(); }
    var HOME = (A.TABS && A.TABS[0] && A.TABS[0].k) || 'tracuu';   // tab trang đầu (Khám)
    function inside() { return (A.sheetOpen && A.sheetOpen()) || A.canBack() || A.tabKey() !== HOME; }
    var armed = false;
    function arm() { if (!armed) { armed = true; try { history.pushState({ yhct: 1 }, '', url()); } catch (e) { } } }
    function sync() { try { history.replaceState(history.state, '', url()); } catch (e) { } }
    var h0 = ''; try { h0 = decodeURIComponent((location.hash || '').slice(1)); } catch (e) { }
    try { history.replaceState({ yhct: 0 }, '', location.pathname + location.search); } catch (e) { }
    var after = A.afterRender;
    A.afterRender = function () { var r = after ? after.apply(this, arguments) : undefined; sync(); if (inside()) arm(); return r; };
    var sheet = A.sheet;
    if (sheet) A.sheet = function () { var r = sheet.apply(this, arguments); arm(); return r; };
    window.addEventListener('popstate', function (e) {
      if (!e.state) return;   // đổi #mục bằng tay: để sự kiện hashchange xử lý
      armed = false;
      if (A.sheetOpen && A.sheetOpen()) A.closeSheet();
      else if (A.canBack()) A.back();
      else if (A.tabKey() !== HOME) A.tab(HOME);
      if (inside()) arm(); else sync();
    });
    function open(h) { if (DEEP.test(h) && hashOf() !== '#' + h) { var g = A.parseGo(h); if (A.screenFn(g.v)) { A.closeSheet && A.closeSheet(); A.tab('tracuu', g); } } }
    open(h0);
    // dán đường dẫn có #mục vào thanh địa chỉ khi app đang mở
    window.addEventListener('hashchange', function () { var h = ''; try { h = decodeURIComponent((location.hash || '').slice(1)); } catch (e) { } if (DEEP.test(h)) { armed = true; try { history.replaceState({ yhct: 1 }, ''); } catch (e) { } } open(h); });
  })();

  // ---------- lời nhắc lần đầu (nội dung y khoa) ----------
  var KEY = 'yhct_disclaimer_v1';
  if (LS.get(KEY) !== '1' && A && A.sheet) {
    setTimeout(function () {
      A.sheet('<div class="grab"></div><h2 style="font-family:var(--f-display)">Trước khi bắt đầu</h2>' +
        '<p>Từ điển YHCT là tài liệu <b>tham khảo phục vụ học tập</b> cho sinh viên và người làm nghề Y học cổ truyền.</p>' +
        '<p>Nội dung về huyệt vị, vị thuốc, liều dùng và bài thuốc <b>không thay thế chẩn đoán, chỉ định điều trị của thầy thuốc</b>. Không tự dùng thuốc hay châm cứu dựa trên ứng dụng. Mô hình 3D chỉ minh họa; vị trí huyệt cần xác định trên người bệnh theo giáo trình.</p>' +
        '<div class="btns"><button class="btn primary" id="disc-ok">Tôi đã hiểu</button></div>',
        function (el) {
          var b = el.querySelector('#disc-ok');
          if (b) b.onclick = function () { LS.set(KEY, '1'); A.closeSheet(); };
        });
    }, 500);
  }
})();
