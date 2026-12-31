#!/usr/bin/env python3
"""Gắn ảnh thật của vị thuốc vào thư mục web (www/ của iPhone hoặc public/ của trang web). Chạy lại được.
Dùng: python3 gan_anh.py <thư mục>"""
import os, shutil, sys
D = sys.argv[1]; H = os.path.dirname(os.path.abspath(__file__)); I = os.path.join(D, 'index.html')
shutil.copy2(os.path.join(H, 'anh-thuoc.js'), os.path.join(D, 'anh-thuoc.js'))
s = open(I, encoding='utf-8').read()
if 'src="anh-thuoc.js"' in s: raise SystemExit('Đã gắn sẵn, chỉ chép lại anh-thuoc.js')
def v(a, b):
    global s
    if s.count(a) != 1: raise SystemExit('Cần 1 chỗ, thấy %d: %r' % (s.count(a), a[:80]))
    s = s.replace(a, b)
a = "    if (window.Herb3D && Herb3D.has(h.id)) html += Herb3D.card(h.id, A.herbName(h));\n"
v(a, a + "    if (window.HerbAnh && HerbAnh.has(h.id)) html += HerbAnh.card(h.id, A.herbName(h));\n")
v('<script src="phuong.js"></script>', '<script src="anh-thuoc.js"></script><script src="phuong.js"></script>')
open(I, 'w', encoding='utf-8').write(s); print('Đã gắn vào', D)
