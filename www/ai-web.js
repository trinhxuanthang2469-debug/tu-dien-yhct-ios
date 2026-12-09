// Lớp AI cho bản web (Google Gemini). Hai cách, theo thứ tự ưu tiên:
//  1. 'own': người dùng tự gắn khóa AI của mình → trình duyệt gọi thẳng tới Google.
//  2. 'app': ứng dụng gắn sẵn Gemini (bản v62) → trình duyệt gửi tới /api/ai, máy chủ chuyển tiếp bằng khóa của ứng dụng,
//     có giới hạn lượt theo máy và theo ngày (xem server.js). Bật khi Vibe Host có biến môi trường GEMINI_API_KEY.
// Cung cấp window.claude.use('sample') với cùng giao diện mà phần Bệnh án AI đang dùng.
(function () {
  'use strict';
  var KEY = 'yhct_gemini_key', MODEL = 'yhct_gemini_model', CFG = 'yhct_gemini_cfg';
  var DEFAULT_MODEL = 'gemini-flash-latest';
  var API = 'https://generativelanguage.googleapis.com/v1beta/models/';
  var MAX_SIDE = 1568;
  var LIMITS = { images: { maxCount: 4, maxInputBytes: 25 * 1024 * 1024, mediaTypes: ['image/jpeg', 'image/png', 'image/webp'] } };
  var SYSTEM = 'Bạn là trợ lý chuyên môn Y học cổ truyền trong ứng dụng Từ điển YHCT, hỗ trợ sinh viên và bác sĩ học tập. Trả lời bằng tiếng Việt, chính xác, thận trọng; nội dung chỉ để tham khảo, quyết định điều trị thuộc về thầy thuốc.';

  // trạng thái AI của ứng dụng (máy chủ có gắn khóa Gemini hay không)
  var APP = { enabled: false };
  var appReady = fetch('/api/ai/status', { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : { enabled: false }; })
    .catch(function () { return { enabled: false }; }).then(function (j) { APP = j || { enabled: false }; return APP; });
  function mode() { return get(KEY) ? 'own' : APP.enabled ? 'app' : null; }

  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function put(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { } }
  function err(code, message, text) { var e = new Error(message || code); e.code = code; if (text) e.text = text; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function toB64(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var s = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var d = c.toDataURL('image/jpeg', 0.85);
        resolve({ mime_type: 'image/jpeg', data: d.slice(d.indexOf(',') + 1) });
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(err('image_rejected')); };
      img.src = url;
    });
  }

  function mapHttp(status, body) {
    var msg = (body && body.error && (body.error.message || body.error.status)) || '';
    if (status === 400 && /api key|API_KEY/i.test(msg)) return err('bad_key', msg);
    if (status === 401 || status === 403) return err('bad_key', msg);
    if (status === 404) return err('model_not_found', msg);
    if (status === 429) return err('rate_limited', msg);
    if (status === 400 && /token|too long|exceeds/i.test(msg)) return err('prompt_too_large', msg);
    if (status === 400 && /image|inline_data|mime/i.test(msg)) return err('image_rejected', msg);
    return err('upstream_error', msg);
  }

  // Cấu hình gửi cho Google, theo bậc. Bậc 0 là cấu hình mới nhất; nếu Google từ chối (HTTP 400) thì lùi dần về bậc 2,
  // là cấu hình cũ đã chạy ổn. Bậc chạy được ghi nhớ 7 ngày theo từng model để không thử lại mỗi lần.
  //   0: khuôn JSON (responseFormat + schema) + suy luận mức thấp, không ép nhiệt độ
  //   1: JSON không khuôn + suy luận mức thấp, không ép nhiệt độ
  //   2: JSON không khuôn, nhiệt độ 0,4 (cấu hình trước bản v19)
  function startLevel(model) {
    if (/gemini-(1|2)[.-]/.test(model)) return 2;           // model đời cũ: giữ cấu hình cũ
    var v = get(CFG).split('|');
    return v[0] === model && Date.now() - (+v[2] || 0) < 7 * 864e5 ? Math.min(2, +v[1] || 0) : 0;
  }
  function genConfig(level, wantJson, schema) {
    var g = { maxOutputTokens: wantJson ? (level < 2 ? 65536 : 32768) : 8192 };
    if (level >= 2) { g.temperature = wantJson ? 0.4 : 0.7; if (wantJson) g.responseMimeType = 'application/json'; return g; }
    if (wantJson) {
      g.thinkingConfig = { thinkingLevel: 'low' };
      if (level === 0 && schema) g.responseFormat = { text: { mimeType: 'APPLICATION_JSON', schema: schema } };
      else g.responseMimeType = 'application/json';
    }
    return g;
  }
  async function run(input, opts, wantJson) {
    opts = opts || {};
    var own = mode() === 'own';
    var model = own ? (get(MODEL) || DEFAULT_MODEL) : 'app:' + (APP.model || DEFAULT_MODEL), level = startLevel(model.replace(/^app:/, ''));
    if (!own) { var v0 = get(CFG).split('|'); level = v0[0] === model && Date.now() - (+v0[2] || 0) < 7 * 864e5 ? Math.min(2, +v0[1] || 0) : 0; }
    if (level === 0 && wantJson && !opts.schema) level = 1;
    for (;;) {
      try {
        var out = await attempt(input, opts, wantJson, model, level);
        if (wantJson && opts.schema) {
          var cur = get(CFG).split('|');
          if (cur[0] !== model || +cur[1] !== level || Date.now() - (+cur[2] || 0) > 7 * 864e5) put(CFG, model + '|' + level + '|' + Date.now());
        }
        return out;
      } catch (e) {
        if (e && e.http400 && level < 2 && e.code !== 'bad_key') { level++; continue; }
        throw e;
      }
    }
  }
  async function attempt(input, opts, wantJson, model, level) {
    var key = get(KEY), viaApp = !key && APP.enabled;
    if (!key && !viaApp) throw err('bad_key');
    if (window.YHCT_NATIVE && !viaApp && get('yhct_ai_consent') !== '1') {
      if (!window.confirm('Gửi dữ liệu cho Google Gemini?\n\nĐể phân tích, nội dung bạn nhập (triệu chứng, lưỡi, mạch, tuổi, giới, ghi chú) và ảnh nếu có sẽ được gửi tới Google Gemini bằng khóa AI của bạn. Ứng dụng không lưu các dữ liệu này trên máy chủ. Không nhập họ tên, số điện thoại, số giấy tờ của người bệnh.\n\nBấm OK để đồng ý gửi.')) throw err('cancelled');
      put('yhct_ai_consent', '1');
    }
    var msgs = typeof input === 'string' ? [{ role: 'user', content: input }] : input;
    var contents = msgs.map(function (m) { return { role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }; });
    if (opts.images && opts.images.length) {
      var last = contents[contents.length - 1];
      for (var i = 0; i < opts.images.length; i++) last.parts.unshift({ inline_data: await toB64(opts.images[i]) });
    }
    var body = {
      contents: contents,
      systemInstruction: { parts: [{ text: SYSTEM + (wantJson ? ' Chỉ trả về MỘT đối tượng JSON hợp lệ đúng cấu trúc được yêu cầu, không bọc trong markdown, không thêm lời giải thích.' : '') }] },
      generationConfig: genConfig(level, wantJson, opts.schema)
    };
    var res;
    try {
      res = viaApp
        ? await fetch('/api/ai', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: opts.signal })
        : await fetch(API + encodeURIComponent(model) + ':streamGenerateContent?alt=sse', {
          method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify(body), signal: opts.signal
        });
    } catch (e) {
      if (e && e.name === 'AbortError') throw err('cancelled');
      throw err(navigator.onLine === false ? 'offline' : 'network');
    }
    if (!res.ok) {
      var j = null; try { j = await res.json(); } catch (e) { }
      if (viaApp && j && typeof j.error === 'string') {
        // lỗi do máy chủ của ứng dụng trả về (hết lượt, chưa bật AI…), không phải lỗi của Google
        if (j.error === 'app_limit') { APP.left = 0; throw err('app_limit'); }
        if (j.error === 'login_required') throw err('login_required');
        if (j.error === 'ad_required') { APP.pass = { freeLeft: j.freeLeft, paid: j.paid }; throw err('ad_required'); }
        throw err(j.error === 'app_quota' ? 'app_quota' : j.error === 'ai_not_configured' ? 'ai_not_configured' : j.error === 'prompt_too_large' ? 'prompt_too_large' : 'upstream_error');
      }
      var he = mapHttp(res.status, j); he.http400 = res.status === 400;
      if (viaApp && he.code === 'bad_key') he = err('ai_not_configured');
      throw he;
    }
    if (viaApp && typeof APP.left === 'number' && APP.left > 0) APP.left--;
    var reader = res.body.getReader(), dec = new TextDecoder(), buf = '', text = '', finish = '', blocked = '', appErr = null;
    function handle(line) {
      if (line.indexOf('data:') !== 0) return;
      var ev; try { ev = JSON.parse(line.slice(5).trim()); } catch (e) { return; }
      if (ev.appError) { appErr = ev.appError; return; }
      if (ev.promptFeedback && ev.promptFeedback.blockReason) blocked = ev.promptFeedback.blockReason;
      var c = ev.candidates && ev.candidates[0];
      if (!c) return;
      if (c.finishReason) finish = c.finishReason;
      var parts = (c.content && c.content.parts) || [], delta = '';
      parts.forEach(function (p) { if (p.text && !p.thought) delta += p.text; });
      if (delta) { text += delta; if (opts.onText) { try { opts.onText({ text: text, delta: delta }); } catch (e) { } } }
    }
    try {
      for (;;) {
        var r = await reader.read();
        if (r.done) break;
        buf += dec.decode(r.value, { stream: true });
        var lines = buf.split(/\r?\n/); buf = lines.pop();
        lines.forEach(handle);
      }
      if (buf) handle(buf);
    } catch (e) {
      if (e && e.name === 'AbortError') throw err('cancelled', '', text);
      throw err('network', '', text);
    }
    if (appErr && viaApp) {
      // máy chủ của ứng dụng báo lỗi phía Google trong luồng (lượt này được trả lại)
      if (!text && typeof APP.left === 'number') APP.left++;
      var ae = typeof appErr.error === 'string'
        ? err(appErr.error === 'ai_not_configured' ? 'ai_not_configured' : appErr.error === 'prompt_too_large' ? 'prompt_too_large' : 'upstream_error', '', text)
        : mapHttp(appErr.status, { error: { message: appErr.message } });
      if (typeof appErr.error !== 'string') ae.http400 = appErr.status === 400;
      if (ae.code === 'bad_key') ae = err('ai_not_configured');
      if (text) ae.text = text;
      throw ae;
    }
    if (blocked || (!text.trim() && /SAFETY|PROHIBITED|BLOCK|RECITATION/.test(finish))) throw err('refused', '', text);
    if (!text.trim()) throw err('empty_completion');
    return { text: text, truncated: finish === 'MAX_TOKENS' };
  }

  function parseJSON(t) {
    var s = t.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    try { return JSON.parse(s); } catch (e) { }
    var a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { } }
    return undefined;
  }
  // ---------- lượt AI của ứng dụng: 1 lượt miễn phí mỗi ngày, sau đó mỗi lượt đổi bằng 1 quảng cáo có tặng thưởng ----------
  // Chỉ bật khi ads-config.js có rewardedSlot (đơn vị "Quảng cáo có tặng thưởng" của AdSense). Không áp dụng cho khóa riêng.
  // Không có quảng cáo (chưa được Google duyệt, hết quảng cáo, trình chặn quảng cáo) thì không dùng được AI của ứng dụng.
  // Lượt được đếm ở MÁY CHỦ (server.js: passTake / /api/ai/ad); trình duyệt chỉ hiển thị và xin vé xem quảng cáo.
  function adCfg() { var c = window.YHCT_ADS || {}; return { client: String(c.client || '').trim(), slot: String(APP.rewardedSlot || '').trim(), test: !!(c.rewardedTest || APP.rewardedTest) }; }
  function gateOn() { var c = adCfg(); return mode() === 'app' && /^ca-pub-\d{10,20}$/.test(c.client) && /^\d{6,20}$/.test(c.slot); }
  function passInfo() { var v = APP.pass || {}; return { on: gateOn(), freeLeft: v.freeLeft == null ? 1 : v.freeLeft, paid: v.paid || 0 }; }
  function refreshStatus() {
    return fetch('/api/ai/status', { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j) APP = j; }, function () { });
  }
  function adPost(body) {
    return fetch('/api/ai/ad', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.httpOk = r.ok; return j; }); });
  }
  function loadAdLib(client, test) {
    return new Promise(function (ok, no) {
      var s = document.querySelector('script[src*="adsbygoogle.js"]');
      if (s && window.adsbygoogle && window.adsbygoogle.loaded) return ok();
      if (!s) {
        s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous';
        s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(client);
        if (test) s.setAttribute('data-adtest', 'on');
        document.head.appendChild(s);
      }
      s.addEventListener('load', function () { ok(); }); s.addEventListener('error', function () { no(err('no_ad')); });
      setTimeout(ok, 4000);   // thư viện đã nạp từ trước (không còn sự kiện load) hoặc nạp chậm: cứ gửi yêu cầu, hàng đợi adsbygoogle sẽ xử lý
    });
  }
  // xin một quảng cáo tặng thưởng; trả về rewardedAd hoặc null
  function requestAd() {
    var c = adCfg();
    return loadAdLib(c.client, c.test).then(function () {
      return new Promise(function (ok) {
        var done = false, t = setTimeout(function () { if (!done) { done = true; ok(null); } }, 15000);
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({ params: {
            google_ad_slot: c.slot, google_ad_format: 'rewarded',
            google_ad_loaded_callback: function (ad) { if (done) { try { ad && ad.disposeAd && ad.disposeAd(); } catch (e) { } return; } done = true; clearTimeout(t); ok(ad || null); }
          } });
        } catch (e) { done = true; clearTimeout(t); ok(null); }
      });
    }, function () { return null; });
  }
  var gateCss = false;
  function gateUI() {
    if (!gateCss) {
      gateCss = true;
      var st = document.createElement('style');
      st.textContent = '.aigate{position:fixed;inset:0;z-index:1000;display:grid;place-items:center;padding:16px;background:var(--scrim,rgba(10,20,20,.5))}' +
        '.aigate-box{width:min(420px,100%);background:var(--surface,#fff);color:var(--ink,#1a2a2a);border:1px solid var(--line,#dce5e4);border-radius:14px;padding:18px 18px 16px;display:grid;gap:10px}' +
        '.aigate-box h2{margin:0;font:600 18px/1.3 var(--f-display,system-ui)}.aigate-box p{margin:0;font-size:14px;line-height:1.5}' +
        '.aigate-box .muted{color:var(--muted,#5b6b6b);font-size:13px}.aigate-box .btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}';
      document.head.appendChild(st);
    }
    var el = document.createElement('div'); el.className = 'aigate'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'aigate-t');
    document.body.appendChild(el); return el;
  }
  // hỏi người dùng có muốn xem quảng cáo không; xong thì cộng 1 lượt. Từ chối → 'cancelled'; không có quảng cáo → 'no_ad'
  function earn() {
    return new Promise(function (resolve, reject) {
      var el = gateUI(), ad = null, closed = false;
      function close(e) { if (closed) return; closed = true; try { if (ad && ad.disposeAd) ad.disposeAd(); } catch (x) { } el.remove(); document.removeEventListener('keydown', onKey); if (e) reject(e); else resolve(); }
      function onKey(ev) { if (ev.key === 'Escape') close(err('cancelled')); }
      document.addEventListener('keydown', onKey);
      function view(state) {
        el.innerHTML = '<div class="aigate-box"><h2 id="aigate-t">Xem quảng cáo để dùng AI</h2>' +
          (state === 'none'
            ? '<p>Hiện chưa có quảng cáo để xem nên chưa dùng được AI. Hãy thử lại sau ít phút.</p><p class="muted">Trong lúc chờ, bạn vẫn dùng được Biện chứng trên máy và mọi mục tra cứu.</p>' +
              '<div class="btns"><button class="btn primary" data-g="retry">Thử lại</button><button class="btn ghost" data-g="no">Đóng</button></div>'
            : '<p>Mỗi ngày bạn được <b>1 lượt AI miễn phí</b>, hôm nay máy này đã dùng. Xem hết <b>1 quảng cáo</b> (khoảng 5–30 giây) để nhận <b>1 lượt AI</b>.</p>' +
              '<p class="muted">Đóng quảng cáo trước khi hết giờ thì không nhận được lượt. Không xem cũng không sao: Biện chứng trên máy và mọi mục tra cứu vẫn dùng bình thường.</p>' +
              '<div class="btns"><button class="btn primary" data-g="watch"' + (state === 'ready' ? '' : ' disabled') + '>' + (state === 'ready' ? 'Xem quảng cáo' : 'Đang tải quảng cáo…') + '</button><button class="btn ghost" data-g="no">Không, cảm ơn</button></div>') +
          '</div>';
        var b = el.querySelector('[data-g=watch]') || el.querySelector('[data-g=retry]'); if (b && !b.disabled) b.focus();
        el.querySelector('[data-g=no]').onclick = function () { close(state === 'none' ? err('no_ad') : err('cancelled')); };
        var r = el.querySelector('[data-g=retry]'); if (r) r.onclick = load;
        var w = el.querySelector('[data-g=watch]');
        if (w) w.onclick = function () {
          if (!ad) return; w.disabled = true; var a = ad; ad = null;
          // xin vé của máy chủ ngay trước khi hiện quảng cáo; xem hết thì nộp vé để máy chủ cộng lượt
          adPost({ step: 'start' }).then(function (t) {
            if (!t.httpOk || !t.ticket) { close(err(t.error === 'app_limit' ? 'app_limit' : 'no_ad')); return; }
            try {
              a.show(function (res) {
                var st = res && res.status;
                if (st === 'viewed') {
                  adPost({ step: 'done', ticket: t.ticket }).then(function (d) {
                    if (d.httpOk) { APP.pass = { freeLeft: d.freeLeft, paid: d.paid }; close(); } else close(err('ad_invalid'));
                  }, function () { close(err('network')); });
                }
                else if (st === 'dismissed') { if (window.App && App.toast) App.toast('Chưa xem hết quảng cáo nên chưa nhận được lượt AI'); close(err('cancelled')); }
                else close(err('no_ad'));
              });
            } catch (e) { close(err('no_ad')); }
          }, function () { close(err('network')); });
        };
      }
      function load() {
        view('loading');
        requestAd().then(function (a) { if (closed) { try { a && a.disposeAd && a.disposeAd(); } catch (e) { } return; } ad = a; view(a ? 'ready' : 'none'); });
      }
      load();
    });
  }
  // ---------- đăng nhập Google (khi máy chủ có GOOGLE_CLIENT_ID): lượt AI tính theo tài khoản ----------
  var NAME = 'yhct_g_name';
  function loginNeeded() { var L = APP.login || {}; return mode() === 'app' && !!L.required && !L.signedIn; }
  var gisP = null;
  function loadGis() {
    if (window.google && google.accounts && google.accounts.id) return Promise.resolve();
    if (gisP) return gisP;
    gisP = new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = function () { ok(); }; s.onerror = function () { gisP = null; no(err('login_unavailable')); };
      document.head.appendChild(s);
    });
    return gisP;
  }
  // Trình duyệt nhúng trong app khác (Facebook, Messenger, Zalo, Instagram, TikTok…): Google CHẶN đăng nhập ở đây
  // (lỗi 403 disallowed_useragent) → hướng dẫn mở bằng Chrome/Safari.
  function inAppBrowser() {
    var ua = navigator.userAgent || '';
    if (/FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram|Zalo|ZaloTheme|Line\/|MicroMessenger|TikTok|musical_ly|BytedanceWebview|Snapchat|Twitter|LinkedInApp|Pinterest|KAKAOTALK|CocCoc.*InApp/i.test(ua)) return true;
    if (/Android/i.test(ua) && /; wv\)/.test(ua)) return true;            // WebView Android trần
    return false;
  }
  function appName() {
    var ua = navigator.userAgent || '';
    return /FBAN|FBAV|FB_IAB|FBIOS|Messenger/i.test(ua) ? 'Facebook' : /Zalo/i.test(ua) ? 'Zalo' : /Instagram/i.test(ua) ? 'Instagram' : /TikTok|musical_ly|Bytedance/i.test(ua) ? 'TikTok' : 'ứng dụng này';
  }
  // App đã cài (TWA trên Google Play hoặc PWA): cửa sổ bật lên của Google hay không gửi kết quả về → dùng kiểu chuyển trang
  function standalone() {
    try { if (window.matchMedia && matchMedia('(display-mode: standalone)').matches) return true; } catch (e) { }
    return navigator.standalone === true || /^android-app:/.test(document.referrer || '');
  }
  var RESUME = 'yhct_ai_resume';
  function saveCase() {
    try {
      var A = window.App && window.App.AI; if (!A) return;
      sessionStorage.setItem(RESUME, JSON.stringify({ t: Date.now(), mode: A.mode, input: A.input, rec: A.rec, free: A.free, plan: A.plan, prio: A.prio }));
    } catch (e) { }
  }
  // Quay về từ trang Google (ux_mode redirect): /?login=ok|fail|csrf|off|bad
  function afterRedirect() {
    var m = /[?&]login=([a-z]+)/.exec(location.search); if (!m) return;
    var n = /[?&]n=([^&]*)/.exec(location.search), A = window.App;
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { }
    if (m[1] === 'ok') put(NAME, n ? decodeURIComponent(n[1]) : '');
    try {
      var j = JSON.parse(sessionStorage.getItem(RESUME) || 'null'); sessionStorage.removeItem(RESUME);
      if (j && A && A.AI && Date.now() - j.t < 3600e3) ['mode', 'input', 'rec', 'free', 'plan', 'prio'].forEach(function (k) { if (j[k] !== undefined) A.AI[k] = j[k]; });
    } catch (e) { }
    setTimeout(function () {
      if (!A) return;
      if (A.toAI) A.toAI();
      if (A.toast) A.toast(m[1] === 'ok' ? 'Đã đăng nhập' + (n && n[1] ? ': ' + decodeURIComponent(n[1]) : '') + '. Bấm lại nút Phân tích để dùng AI.' : 'Đăng nhập Google chưa thành công. Hãy thử lại.');
    }, 400);
  }
  // hộp thoại đăng nhập; xong thì máy chủ đặt cookie phiên. Bấm "Để sau" → 'cancelled'
  function signIn() {
    return new Promise(function (resolve, reject) {
      var el = gateUI(), closed = false;
      function close(e) { if (closed) return; closed = true; el.remove(); document.removeEventListener('keydown', onKey); if (e) reject(e); else resolve(); }
      function onKey(ev) { if (ev.key === 'Escape') close(err('cancelled')); }
      document.addEventListener('keydown', onKey);
      el.innerHTML = '<div class="aigate-box"><h2 id="aigate-t">Đăng nhập để dùng AI</h2>' +
        '<p>AI do ứng dụng gắn sẵn cần đăng nhập Google để tính lượt dùng cho từng người' + (gateOn() ? ' (mỗi ngày 1 lượt miễn phí, sau đó mỗi lượt đổi bằng 1 quảng cáo)' : '') + '.</p>' +
        '<p class="muted">Ứng dụng chỉ giữ mã tài khoản (đã mã hóa một chiều) để đếm lượt; không lưu tên, thư điện tử hay dữ liệu nào khác của tài khoản Google. Không đăng nhập vẫn dùng được Biện chứng trên máy và mọi mục tra cứu.</p>' +
        '<div id="aigate-g" style="min-height:44px;display:flex;align-items:center">Đang tải nút đăng nhập Google…</div>' +
        '<p class="muted" id="aigate-m" role="status"></p>' +
        '<div class="btns"><button class="btn ghost" data-g="no">Để sau</button></div></div>';
      el.querySelector('[data-g=no]').onclick = function () { close(err('cancelled')); };
      var box = el.querySelector('#aigate-g'), msg = el.querySelector('#aigate-m');
      if (inAppBrowser()) {
        var url = location.origin + location.pathname, isAnd = /Android/i.test(navigator.userAgent);
        box.style.display = 'block';
        box.innerHTML = '<p><b>Google không cho đăng nhập trong trình duyệt của ' + esc(appName()) + '.</b> Hãy mở trang bằng ' + (isAnd ? 'Chrome' : 'Safari') + ': bấm nút <b>⋯</b> ở góc màn hình → <b>Mở bằng trình duyệt</b>' + (isAnd ? ', hoặc bấm nút dưới đây' : '') + '.</p>' +
          '<div class="btns" style="justify-content:flex-start;flex-wrap:wrap">' + (isAnd ? '<a class="btn" href="intent://' + location.host + location.pathname + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(url) + ';end">Mở bằng Chrome</a>' : '') +
          '<button class="btn ghost" data-g="copy">Sao chép liên kết</button></div>';
        var cp = box.querySelector('[data-g=copy]');
        cp.onclick = function () {
          var done = function () { msg.textContent = 'Đã sao chép. Dán vào Chrome hoặc Safari để mở.'; };
          try { navigator.clipboard.writeText(url).then(done, function () { msg.textContent = url; }); } catch (e) { msg.textContent = url; }
        };
        return;
      }
      var redirect = standalone();
      function startGis(useRedirect) {
        google.accounts.id.initialize(useRedirect ? {
          client_id: APP.login.clientId, auto_select: false, ux_mode: 'redirect', login_uri: location.origin + '/api/auth/google/redirect'
        } : {
          client_id: APP.login.clientId, auto_select: false, cancel_on_tap_outside: false, use_fedcm_for_button: true,
          callback: function (r) {
            msg.textContent = 'Đang xác nhận…';
            fetch('/api/auth/google', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ credential: r && r.credential }) })
              .then(function (x) { return x.json().then(function (j) { return { ok: x.ok, j: j }; }); })
              .then(function (o) {
                if (!o.ok) { msg.textContent = 'Google chưa xác nhận được tài khoản. Hãy thử lại.'; return; }
                APP.login.signedIn = true; put(NAME, o.j.name || '');
                if (window.App && App.toast) App.toast('Đã đăng nhập' + (o.j.name ? ': ' + o.j.name : ''));
                refreshStatus().then(function () { close(); });
              }, function () { msg.textContent = 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'; });
          }
        });
        box.textContent = '';
        google.accounts.id.renderButton(box, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'vi', width: Math.min(300, box.clientWidth || 300), click_listener: function () { if (useRedirect) saveCase(); } });
      }
      loadGis().then(function () {
        if (closed) return;
        startGis(redirect);
        if (!redirect) {
          // dự phòng: cửa sổ bật lên bị chặn hoặc không gửi kết quả về → đăng nhập bằng cách chuyển sang trang Google
          var alt = document.createElement('p'); alt.className = 'muted small';
          alt.innerHTML = 'Bấm nút mà không đăng nhập được? <button class="link" data-g="alt">Đăng nhập bằng trang Google</button>';
          box.parentNode.insertBefore(alt, msg);
          alt.querySelector('[data-g=alt]').onclick = function () { alt.remove(); startGis(true); msg.textContent = 'Bấm nút Google ở trên; sau khi đăng nhập, trang sẽ quay lại đây.'; };
        }
      }, function () { box.textContent = 'Không tải được nút đăng nhập Google. Kiểm tra mạng (hoặc trình chặn quảng cáo/theo dõi) rồi thử lại.'; });
    });
  }
  function signOut() {
    try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (e) { }
    put(NAME, '');
    return fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).then(function () { return refreshStatus(); }, function () { });
  }
  // bọc một lượt gọi AI: cần đăng nhập thì mời đăng nhập; máy chủ tự trừ lượt; hết lượt (ad_required) thì mời xem quảng cáo
  function gated(fn) {
    if (mode() !== 'app') return fn();
    function after(v) { refreshStatus(); return v; }
    function fail(e) { refreshStatus(); throw e; }
    function go() {
      return fn().catch(function (e) {
        if (e && e.code === 'login_required') { if (APP.login) APP.login.signedIn = false; return signIn().then(fn); }
        if (e && e.code === 'ad_required' && gateOn()) return earn().then(fn);
        throw e;
      });
    }
    return (loginNeeded() ? signIn().then(go) : go()).then(after, fail);
  }
  function sample(input, opts) { return gated(function () { return run(input, opts, false); }); }
  sample.json = function (input, opts) {
    return gated(function () { return run(input, opts, true); }).then(function (r) { var v = parseJSON(r.text); if (v === undefined) throw err('invalid_json', '', r.text); return v; });
  };
  sample.limits = function () { return Promise.resolve(LIMITS); };
  sample.yhctSchema = true;   // phần Bệnh án AI gửi kèm khuôn JSON qua opts.schema

  // ---------- bảng gắn khóa ----------
  function setup() {
    var A = window.App; if (!A || !A.sheet) return;
    var has = !!get(KEY), app = APP.enabled;
    A.sheet('<div class="grab"></div><h2 style="font-family:var(--f-display)">' + (app ? 'AI Gemini' : 'Gắn khóa AI miễn phí') + '</h2>' +
      (app ? '<div class="banner gray" style="margin-bottom:10px"><div class="small"><b>Ứng dụng đã gắn sẵn Gemini, bạn không cần làm gì.</b> ' + (passInfo().on ? 'Mỗi ngày được 1 lượt AI miễn phí; sau đó xem 1 quảng cáo để nhận thêm 1 lượt (tối đa ' + APP.perDay + ' lượt mỗi ngày). Hôm nay: ' + (passInfo().freeLeft ? 'còn lượt miễn phí' : 'đã dùng lượt miễn phí') + (passInfo().paid ? ', còn ' + passInfo().paid + ' lượt đã nhận' : '') : 'Mỗi máy được dùng tối đa ' + APP.perDay + ' lượt mỗi ngày' + (typeof APP.left === 'number' && !has ? ' (hôm nay còn ' + APP.left + ' lượt)' : '')) + '.' + (has ? ' Máy này đang dùng khóa riêng của bạn; gỡ khóa để quay về AI của ứng dụng.' : '') + '</div></div>' +
        (APP.login && APP.login.required ? '<p class="small">' + (APP.login.signedIn ? 'Đã đăng nhập Google' + (get(NAME) ? ': <b>' + esc(get(NAME)) + '</b>' : '') + '. <button class="link" id="aik-out">Đăng xuất</button>' : 'Cần đăng nhập Google để dùng AI của ứng dụng. <button class="link" id="aik-in">Đăng nhập</button>') + '</p>' : '') +
        '<p class="small">Nếu cần dùng nhiều hơn, bạn có thể gắn khóa AI <b>miễn phí</b> của riêng mình (Google Gemini). Khóa chỉ lưu trên máy này, trình duyệt gọi thẳng tới Google.</p>'
        : '<p class="small">Ứng dụng miễn phí và không thu phí AI. Mỗi người tự tạo một khóa AI <b>miễn phí</b> của Google Gemini; khóa chỉ lưu trên máy này, trình duyệt gọi thẳng tới Google.</p>') +
      '<ol class="pwa-steps">' +
      '<li><span>Mở <b>aistudio.google.com/apikey</b> (đăng nhập tài khoản Google). <button class="link" id="aik-copy">Sao chép địa chỉ</button></span></li>' +
      '<li><span>Bấm <b>Create API key</b>, rồi sao chép khóa (dạng <code>AIza…</code>).</span></li>' +
      '<li><span>Dán vào ô dưới và bấm <b>Lưu và kiểm tra</b>.</span></li></ol>' +
      '<div class="search" style="margin:10px 0"><input id="aik" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + (has ? 'Đã có khóa — dán khóa mới để thay' : 'Dán khóa AI tại đây') + '" style="width:100%"></div>' +
      '<details class="fold"><summary>Tùy chọn nâng cao</summary><div class="body"><label class="f">Model<input class="in" id="aim" value="' + esc(get(MODEL) || DEFAULT_MODEL) + '" autocapitalize="off" spellcheck="false"></label><p class="small muted">Mặc định <code>' + DEFAULT_MODEL + '</code> (luôn trỏ tới bản Flash mới nhất của Google, có trong gói miễn phí).</p></div></details>' +
      '<div class="banner amber" style="margin-top:10px"><div class="small">Gói miễn phí của Google có giới hạn số lượt mỗi ngày và Google có thể dùng nội dung gửi lên để cải tiến dịch vụ. <b>Không nhập thông tin định danh người bệnh.</b></div></div>' +
      '<p class="small" id="aik-msg" role="status"></p>' +
      '<div class="btns"><button class="btn primary" id="aik-save">Lưu và kiểm tra</button>' + (has ? '<button class="btn ghost" id="aik-del">' + (app ? 'Gỡ khóa, dùng AI của ứng dụng' : 'Gỡ khóa') + '</button>' : '') + '<button class="btn ghost" id="aik-no">Đóng</button></div>',
      function (el) {
        var inp = el.querySelector('#aik'), msg = el.querySelector('#aik-msg'), mod = el.querySelector('#aim');
        el.querySelector('#aik-copy').onclick = function () {
          var u = 'https://aistudio.google.com/apikey';
          if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { A.toast('Đã sao chép địa chỉ'); }, function () { msg.textContent = u; });
          else msg.textContent = u;
        };
        el.querySelector('#aik-no').onclick = function () { A.closeSheet(); };
        var bo = el.querySelector('#aik-out'); if (bo) bo.onclick = function () { signOut().then(function () { A.closeSheet(); A.toast('Đã đăng xuất'); if (A.refresh) A.refresh(); }); };
        var bi = el.querySelector('#aik-in'); if (bi) bi.onclick = function () { A.closeSheet(); signIn().then(function () { if (A.refresh) A.refresh(); }, function () { }); };
        var del = el.querySelector('#aik-del');
        if (del) del.onclick = function () { put(KEY, ''); apply(); A.closeSheet(); A.toast(APP.enabled ? 'Đã gỡ khóa, dùng AI của ứng dụng' : 'Đã gỡ khóa AI'); };
        el.querySelector('#aik-save').onclick = function () {
          var k = inp.value.trim() || get(KEY), m = (mod && mod.value.trim()) || DEFAULT_MODEL;
          if (!k) { inp.focus(); return; }
          var oldK = get(KEY), oldM = get(MODEL);
          put(KEY, k); put(MODEL, m === DEFAULT_MODEL ? '' : m);
          msg.textContent = 'Đang kiểm tra khóa…';
          run('Trả lời đúng một từ: OK', { }, false).then(function () {
            apply(); A.closeSheet(); A.toast('Đã bật AI bằng khóa của bạn');
          }, function (e) {
            put(KEY, oldK); put(MODEL, oldM);
            msg.textContent = e.code === 'bad_key' ? 'Khóa không hợp lệ. Kiểm tra lại khóa đã sao chép đủ chưa.' : e.code === 'model_not_found' ? 'Không tìm thấy model "' + m + '". Để trống ô Model để dùng mặc định.' : e.code === 'rate_limited' ? 'Khóa hợp lệ nhưng đã hết lượt miễn phí hôm nay. Thử lại sau.' : 'Chưa kết nối được tới Google AI (' + (e.code || 'lỗi') + '). Kiểm tra mạng rồi thử lại.';
            if (e.code === 'rate_limited') { put(KEY, k); put(MODEL, m === DEFAULT_MODEL ? '' : m); apply(); }
          });
        };
        setTimeout(function () { inp.focus(); }, 150);
      });
  }
  function apply() {
    var A = window.App;
    if (A && A.AI && A.AI.setFn) A.AI.setFn(mode() ? sample : null, LIMITS.images);
  }

  window.claude = window.claude || { use: function (name) { return appReady.then(function () { return name === 'sample' && mode() ? sample : null; }); } };
  // Script này nạp ngay sau phần app, nên App đã có sẵn
  if (window.App) {
    window.App.setupAI = setup;
    window.App.aiMode = mode;                       // 'own' | 'app' | null
    window.App.aiApp = function () { return APP; };  // { enabled, model, perDay, perHour, left }
    window.App.aiPass = passInfo;                   // { on, freeLeft, paid } — lượt AI đổi bằng quảng cáo
    afterRedirect();
    window.App.aiLogin = function () { var L = APP.login || {}; return { required: !!L.required && mode() === 'app', signedIn: !!L.signedIn, name: get(NAME) }; };
  }
  // không gọi apply() ở đây: setFn() sẽ ép chế độ AI; phần Bệnh án tự nhận AI qua window.claude.use('sample')
})();
