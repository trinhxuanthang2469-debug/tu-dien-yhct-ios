#!/usr/bin/env python3
"""Tạo thư mục www/ cho bản iOS từ vibe/public (bản web đang chạy).

- Chép mọi tệp trừ models/ (mô hình 3D tải trong CI từ tudienyhct.io.vn, xem models.txt),
  admin.html, ads.txt, sw.js.
- Tắt AdSense (không được dùng trong WebView của app), thay bằng biểu ngữ AdMob.
- Đánh dấu window.YHCT_NATIVE = 'ios' để pwa.js không mời cài app / đăng ký service worker.
- Gửi ảnh lưỡi: bản iOS chưa hỗ trợ, báo người dùng dùng trang web.

Chạy: python3 scripts/prepare_www.py ../vibe/public
"""
import os, shutil, sys

SRC = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '../vibe/public')
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DST = os.path.join(HERE, 'www')
SKIP = {'models', 'admin.html', 'ads.txt', 'app-ads.txt', 'sw.js'}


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

# Danh sách mô hình để CI tải về
models = sorted(f for f in os.listdir(os.path.join(SRC, 'models')) if f.endswith('.glb'))
open(os.path.join(HERE, 'models.txt'), 'w').write('\n'.join(models) + '\n')

# 1) Cờ native: đặt trước mọi script khác
patch(os.path.join(DST, 'index.html'), [
    ('<head>', '<head>\n<script>window.YHCT_NATIVE = \'ios\';</script>'),
    # Từ v59 tab đầu 'benhan' là trang Khám (có công cụ chạy trên máy, AI dùng khóa riêng vẫn được),
    # nên bản iOS giữ tab này thay vì ẩn như code native cũ.
    ("if (A.NATIVE) TABS = TABS.filter(function (t) { return t.k !== 'benhan'; });",
     "/* iOS: giữ tab Khám */"),
    # Gửi ảnh lưỡi chưa hỗ trợ trên iOS
    ("fetch('/api/tongue', { method: 'POST', body: fd })",
     "(window.YHCT_NATIVE ? Promise.reject(new Error('native')) : fetch('/api/tongue', { method: 'POST', body: fd }))"),
    ("S.err = 'Chưa gửi được ảnh. Hãy kiểm tra kết nối mạng rồi thử lại.';",
     "S.err = window.YHCT_NATIVE ? 'Bản iPhone chưa gửi được ảnh lưỡi. Bạn có thể đóng góp ảnh trên trang web tudienyhct.io.vn.' : 'Chưa gửi được ảnh. Hãy kiểm tra kết nối mạng rồi thử lại.';"),
])

# 2) Tắt AdSense, bật biểu ngữ AdMob (scripts/ads-native.js)
open(os.path.join(DST, 'ads-config.js'), 'w', encoding='utf-8').write(
    "// Bản iOS: AdSense tắt (không được dùng trong WebView của app); quảng cáo là biểu ngữ AdMob, xem ads-native.js.\n"
    "window.YHCT_ADS = { client: '', slot: '', autoAds: false, rewardedTest: false, admob: { banner: 'ca-app-pub-2050727374201777/9887607922' } };\n")
shutil.copy2(os.path.join(HERE, 'scripts', 'ads-native.js'), os.path.join(DST, 'ads-native.js'))
patch(os.path.join(DST, 'index.html'), [
    ('<script src="ads.js"></script>', '<script src="ads.js"></script><script src="ads-native.js"></script>')])

# 3) pwa.js: không đăng ký service worker, không mời cài app
patch(os.path.join(DST, 'pwa.js'), [
    ("if ('serviceWorker' in navigator && location.protocol !== 'file:') {",
     "if (!window.YHCT_NATIVE && 'serviceWorker' in navigator && location.protocol !== 'file:') {"),
    ("if (isIOS && !standalone && !snoozed()) setTimeout(offer, 4000);",
     "if (isIOS && !standalone && !window.YHCT_NATIVE && !snoozed()) setTimeout(offer, 4000);"),
])

# 4) AI dùng khóa riêng: xin đồng ý một lần trước khi gửi dữ liệu ca bệnh tới Google Gemini (Apple 5.1.2(i))
patch(os.path.join(DST, 'ai-web.js'), [
    ("if (!key && !viaApp) throw err('bad_key');",
     "if (!key && !viaApp) throw err('bad_key');\n"
     "    if (window.YHCT_NATIVE && !viaApp && get('yhct_ai_consent') !== '1') {\n"
     "      if (!window.confirm('Gửi dữ liệu cho Google Gemini?\\n\\nĐể phân tích, nội dung bạn nhập (triệu chứng, lưỡi, mạch, tuổi, giới, ghi chú) và ảnh nếu có sẽ được gửi tới Google Gemini bằng khóa AI của bạn. Ứng dụng không lưu các dữ liệu này trên máy chủ. Không nhập họ tên, số điện thoại, số giấy tờ của người bệnh.\\n\\nBấm OK để đồng ý gửi.')) throw err('cancelled');\n"
     "      put('yhct_ai_consent', '1');\n"
     "    }"),
])

print('www/ xong:', len(os.listdir(DST)), 'mục;', len(models), 'mô hình trong models.txt')
