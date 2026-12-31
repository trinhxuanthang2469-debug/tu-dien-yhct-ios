#!/usr/bin/env python3
"""Tạo thư mục www/ cho bản iOS từ vibe/public (bản web đang chạy).

- Chép mọi tệp trừ models/ (mô hình 3D tải trong CI từ tudienyhct.io.vn, xem models.txt),
  admin.html, ads.txt, sw.js.
- Tắt AdSense (không được dùng trong WebView của app), thay bằng biểu ngữ AdMob.
- Đánh dấu window.YHCT_NATIVE = 'ios' để pwa.js không mời cài app / đăng ký service worker.
- Gửi ảnh lưỡi: bản iOS chưa hỗ trợ, báo người dùng dùng trang web.
- Không có AI trên iPhone (từ 1.3), chỉ dùng Biện chứng trên máy.

Chạy: python3 scripts/prepare_www.py <thư mục public của bản web>
"""
import os, shutil, sys

SRC = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '../vibe/public')
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DST = os.path.join(HERE, 'www')
SKIP = {'models', 'admin.html', 'ads.txt', 'app-ads.txt', 'sw.js', 'trang.css', 'gioi-thieu.html', 'google71846144e5266ee9.html'}   # tệp chỉ dùng cho trang web


def patch(path, pairs):
    s = open(path, encoding='utf-8').read()
    for old, new in pairs:
        if old not in s:
            raise SystemExit('Không tìm thấy đoạn cần vá trong %s: %r' % (path, old[:80]))
        s = s.replace(old, new, 1)
    open(path, 'w', encoding='utf-8').write(s)


if os.path.isdir(DST):
    shutil.rmtree(DST)
os.makedirs(DST)
for name in os.listdir(SRC):
    if name in SKIP:
        continue
    a, b = os.path.join(SRC, name), os.path.join(DST, name)
    (shutil.copytree if os.path.isdir(a) else shutil.copy2)(a, b)

for f in os.listdir(os.path.join(DST, 'icons')):   # ảnh xem trước khi chia sẻ link, app không dùng
    if f.startswith('og-'):
        os.remove(os.path.join(DST, 'icons', f))
# Trang giới thiệu riêng của iPhone (không nhắc cửa hàng khác)
shutil.copy2(os.path.join(HERE, 'scripts', 'gioi-thieu-ios.html'), os.path.join(DST, 'gioi-thieu.html'))

# Danh sách mô hình để CI tải về
models = sorted(f for f in os.listdir(os.path.join(SRC, 'models')) if f.endswith('.glb'))
open(os.path.join(HERE, 'models.txt'), 'w').write('\n'.join(models) + '\n')

# 1) Cờ native: đặt trước mọi script khác
patch(os.path.join(DST, 'index.html'), [
    ('<head>', '<head>\n<script>window.YHCT_NATIVE = \'ios\';</script>'),
    ('<meta name="apple-itunes-app" content="app-id=6840940825">\n', ''),
    # Gửi ảnh lưỡi chưa hỗ trợ trên iOS
    ("fetch('/api/tongue', { method: 'POST', body: fd })",
     "(window.YHCT_NATIVE ? Promise.reject(new Error('native')) : fetch('/api/tongue', { method: 'POST', body: fd }))"),
    ("S.err = 'Chưa gửi được ảnh. Hãy kiểm tra kết nối mạng rồi thử lại.';",
     "S.err = window.YHCT_NATIVE ? 'Bản iPhone chưa gửi được ảnh lưỡi. Bạn có thể đóng góp ảnh trên trang web tudienyhct.io.vn.' : 'Chưa gửi được ảnh. Hãy kiểm tra kết nối mạng rồi thử lại.';"),
    # Không có AI trên iPhone (từ 1.3): AI của ứng dụng cần đăng nhập Google, không đăng nhập được trong WebView.
    # Chỉ dùng bộ máy biện chứng trên máy, ẩn mọi nút và lời nhắc về AI.
    ("function isLocal() { return ", "function isLocal() { return !!window.YHCT_NATIVE || "),
    ("html += '<div class=\"seg eng\" role=\"group\" aria-label=\"Cách phân tích\">",
     "if (!window.YHCT_NATIVE) html += '<div class=\"seg eng\" role=\"group\" aria-label=\"Cách phân tích\">"),
    ("if (!S.fn) html += '<div class=\"banner amber\">' + icon('info') + '<div>Chưa bật AI: câu trả lời",
     "if (!S.fn && !window.YHCT_NATIVE) html += '<div class=\"banner amber\">' + icon('info') + '<div>Chưa bật AI: câu trả lời"),
    ('data-act="caseai">Phân tích ca này bằng AI</button>', 'data-act="caseai">Phân tích ca này</button>'),
])

# 2) Tắt AdSense, bật biểu ngữ AdMob (scripts/ads-native.js)
open(os.path.join(DST, 'ads-config.js'), 'w', encoding='utf-8').write(
    "// Bản iOS: AdSense tắt (không được dùng trong WebView của app); quảng cáo là biểu ngữ AdMob, xem ads-native.js.\n"
    "window.YHCT_ADS = { client: '', slot: '', autoAds: false, rewardedTest: false, admob: { banner: 'ca-app-pub-2050727374201777/9887607922' } };\n")
shutil.copy2(os.path.join(HERE, 'scripts', 'ads-native.js'), os.path.join(DST, 'ads-native.js'))
patch(os.path.join(DST, 'index.html'), [
    ('<script src="ads.js"></script>', '<script src="ads.js"></script><script src="ads-native.js"></script>')])

# 3) pwa.js: không đăng ký service worker; chia sẻ bằng bảng chia sẻ của iPhone (@capacitor/share)
patch(os.path.join(DST, 'pwa.js'), [
    ("if ('serviceWorker' in navigator && location.protocol !== 'file:') {",
     "if (!window.YHCT_NATIVE && 'serviceWorker' in navigator && location.protocol !== 'file:') {"),
    ("if (navigator.share) navigator.share(",
     "var N = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;\n"
     "      if (window.YHCT_NATIVE && N) N.share({ title: t, text: t, url: u }).catch(function () { });\n"
     "      else if (navigator.share) navigator.share("),
])

# 4) Chính sách quyền riêng tư: iPhone từ 1.3 không gửi gì cho AI
s = open(os.path.join(DST, 'chinh-sach-quyen-rieng-tu.html'), encoding='utf-8').read()
i = s.index('<p>Riêng ứng dụng iPhone: nếu bạn tự gắn khóa AI'); j = s.index('</p>', i) + 4
s = s[:i] + '<p><b>Ứng dụng iPhone (từ phiên bản 1.3) không có chức năng AI:</b> bệnh án bạn nhập được phân tích ngay trên máy và không gửi đi đâu. Phần nói về AI trong mục này chỉ áp dụng cho trang web và ứng dụng Android.</p>' + s[j:]
open(os.path.join(DST, 'chinh-sach-quyen-rieng-tu.html'), 'w', encoding='utf-8').write(s)

print('www/ xong:', len(os.listdir(DST)), 'mục;', len(models), 'mô hình trong models.txt')
