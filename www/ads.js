// Quảng cáo Google AdSense cho bản web Từ điển YHCT.
// Đọc cấu hình từ ads-config.js (window.YHCT_ADS). Chưa điền mã thì không làm gì cả.
// Nguyên tắc đặt quảng cáo:
//  - chỉ đặt ở cuối trang nội dung và giữa trang chủ, luôn có nhãn "Quảng cáo";
//  - không đặt trong Trợ lý biện chứng, mô hình 3D, bài thi/trắc nghiệm, công cụ kiểm tra tương kỵ, bảng bật lên;
//  - tối đa 2 ô mỗi màn hình, không đè lên nội dung hay thanh điều hướng.
(function () {
  'use strict';
  var C = window.YHCT_ADS || {};
  var CLIENT = String(C.client || '').trim();
  if (!/^ca-pub-\d{10,20}$/.test(CLIENT)) return;
  var SLOT = String(C.slot || '').trim();
  var A = window.App;
  if (!A) return;

  // màn hình không hiện quảng cáo
  var NO_TAB = { benhan: 1 };
  var NO_SCREEN = { ai: 1, model: 1, quiz: 1, flash: 1, exam: 1, locate: 1, case: 1, compat: 1, stats: 1, clock: 1, rxedit: 1, myrx: 1, fulist: 1, fucase: 1, bctrain: 1, 'privacy-tongue': 1 };
  var DETAIL = { herb: 1, point: 1, formula: 1, disease: 1, term: 1, meridian: 1, plant: 1, quote: 1, lesson: 1, book: 1, tongue: 1, tsign: 1, tangphu: 1, wuxing: 1, pulse: 1, batcuong: 1 };

  // nạp thư viện AdSense một lần, chỉ khi có mạng
  var loaded = false;
  function load() {
    if (loaded || navigator.onLine === false) return;
    loaded = true;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(CLIENT);
    s.crossOrigin = 'anonymous';
    document.head.appendChild(s);
  }

  var css = document.createElement('style');
  css.textContent =
    '.adbox{display:grid;gap:6px;justify-items:stretch;margin:6px 0;padding:10px 12px 12px;border-radius:16px;background:var(--surface-2,rgba(127,127,127,.08));min-height:120px;overflow:hidden}' +
    '.adbox .adlab{font:600 11px/1 "IBM Plex Sans",system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:var(--muted,#6B7C93)}' +
    '.adbox ins{display:block;width:100%;min-height:90px}' +
    '.adbox:has(ins[data-ad-status="unfilled"]){display:none}' +
    '.view.full .adbox{margin:12px max(16px,env(safe-area-inset-left,0px))}';
  document.head.appendChild(css);

  function box() {
    var el = document.createElement('aside');
    el.className = 'adbox';
    el.setAttribute('aria-label', 'Quảng cáo');
    el.innerHTML = '<span class="adlab">Quảng cáo</span><ins class="adsbygoogle" style="display:block" data-ad-client="' + CLIENT + '" data-ad-slot="' + SLOT + '" data-ad-format="auto" data-full-width-responsive="true"></ins>';
    return el;
  }
  function fill(el) {
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { el.remove(); }
  }

  // đặt quảng cáo sau mỗi lần vẽ màn hình; NỐI TIẾP hook có sẵn (pwa.js dùng hook này cho nút Quay lại và địa chỉ #mục), không ghi đè
  function place(view, cur, tab) {
    if (!SLOT || !view || navigator.onLine === false) return;
    if (NO_TAB[tab] || !cur || NO_SCREEN[cur.v] || (cur.v === 'tongue' && cur.tab === 'photo')) return;
    load();
    var placed = 0;
    if (cur.v === 'home') {
      // giữa trang chủ: sau khối "Tủ tra cứu"
      var secs = view.querySelectorAll(':scope > .section, :scope > section');
      if (secs.length >= 3) { var b1 = box(); secs[1].after(b1); fill(b1); placed++; }
    }
    if (placed < 2 && (DETAIL[cur.v] || cur.v === 'home' || cur.v === 'list' || cur.v === 'learn' || cur.v === 'lib' || cur.v === 'books' || cur.v === 'quotes' || cur.v === 'cases')) {
      // chỉ đặt ở cuối khi trang đủ dài, để quảng cáo không chiếm phần lớn màn hình
      if (view.scrollHeight > window.innerHeight * 1.3) { var b2 = box(); view.appendChild(b2); fill(b2); }
    }
  };

  var prev = A.afterRender;
  A.afterRender = function (view, cur, tab) {
    var r = prev ? prev.apply(this, arguments) : undefined;
    try { place(view, cur, tab); } catch (e) { }
    return r;
  };

  // màn hình đầu tiên đã vẽ trước khi script này chạy
  try { place(document.getElementById('view'), A.cur(), A.tabKey()); } catch (e) { }

  // Quảng cáo tự động (nếu bạn bật trong AdSense thay vì dùng mã đơn vị)
  if (C.autoAds) {
    if (document.readyState === 'complete') load(); else window.addEventListener('load', load);
  }
  window.addEventListener('online', function () { if (C.autoAds) load(); });
})();
