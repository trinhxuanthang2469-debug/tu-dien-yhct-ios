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

  // ---------- mời cài lên màn hình chính ----------
  var deferred = null;
  var SNOOZE = 'yhct_install_snooze';
  function snoozed() { var t = +LS.get(SNOOZE) || 0; return Date.now() < t; }
  function snooze(days) { LS.set(SNOOZE, String(Date.now() + days * 864e5)); }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e;
    if (!standalone && !snoozed()) setTimeout(offer, 2500);
  });
  window.addEventListener('appinstalled', function () {
    deferred = null; var b = document.querySelector('.pwa-bar'); if (b) hide(b);
  });

  function offer() {
    if (document.querySelector('.pwa-bar') || (A && A.sheetOpen && A.sheetOpen())) { setTimeout(offer, 4000); return; }
    banner('Cài app lên màn hình chính, dùng cả khi không có mạng.', 'Cài đặt', install, function () { snooze(7); });
  }
  function install() {
    var b = document.querySelector('.pwa-bar'); if (b) hide(b);
    if (deferred) {
      deferred.prompt();
      deferred.userChoice.then(function (c) { if (c.outcome !== 'accepted') snooze(7); deferred = null; });
    } else if (isIOS) {
      iosSteps();
    }
  }
  var SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8"/></svg>';
  var PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
  function iosSteps() {
    if (!A || !A.sheet) return;
    A.sheet('<div class="grab"></div><h2 style="font-family:var(--f-display)">Thêm vào màn hình chính</h2>' +
      '<ol class="pwa-steps">' +
      '<li><span>Mở trang này bằng <b>Safari</b> (hoặc Chrome trên iOS 16.4 trở lên).</span></li>' +
      '<li><span>Bấm nút <b>Chia sẻ</b> ' + SHARE + ' ở thanh công cụ.</span></li>' +
      '<li><span>Kéo xuống, chọn <b>Thêm vào MH chính</b> ' + PLUS + ', rồi bấm <b>Thêm</b>.</span></li>' +
      '</ol><p class="small muted">Biểu tượng Từ điển YHCT sẽ xuất hiện trên màn hình chính. Mở từ đó, app chạy toàn màn hình và dùng được khi không có mạng.</p>' +
      '<div class="btns"><button class="btn primary" id="pwa-ok">Đã hiểu</button></div>',
      function (el) { var b = el.querySelector('#pwa-ok'); if (b) b.onclick = function () { snooze(30); A.closeSheet(); }; });
  }
  // iOS không có sự kiện beforeinstallprompt: tự mời sau vài giây
  if (isIOS && !standalone && !window.YHCT_NATIVE && !snoozed()) setTimeout(offer, 4000);
  // Cho phép mở hướng dẫn từ nơi khác: App.installApp()
  if (A) A.installApp = install;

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
