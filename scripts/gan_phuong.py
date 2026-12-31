#!/usr/bin/env python3
"""Gắn phần phân tích phương dược – phương huyệt vào một thư mục web (www/ của iOS hoặc public/ của trang web).
Chạy lại nhiều lần không sao. Dùng: python3 scripts/gan_phuong.py <thư mục>"""
import os, shutil, sys
D = sys.argv[1]; H = os.path.dirname(os.path.abspath(__file__)); I = os.path.join(D, 'index.html')
shutil.copy2(os.path.join(H, 'phuong.js'), os.path.join(D, 'phuong.js'))
s = open(I, encoding='utf-8').read()
if 'src="phuong.js"' in s: raise SystemExit('Đã gắn sẵn, chỉ chép lại phuong.js')
def v(old, new, n=1):
    global s
    if s.count(old) != n: raise SystemExit('Cần %d chỗ, thấy %d: %r' % (n, s.count(old), old[:90]))
    s = s.replace(old, new)
v('<button class="btn" data-act="caseai">Phân tích ca này bằng AI</button></div></div>\';', '<button class="btn" data-act="caseai">Phân tích ca này bằng AI</button></div></div>\' + (A.phuong ? A.phuong.caseHtml(c) : \'\');')
v("(Q.i + 1 < Q.list.length ? 'Câu tiếp theo' : 'Xem kết quả') + '</button>' : '') + '</div>';", "(Q.i + 1 < Q.list.length ? 'Câu tiếp theo' : 'Xem kết quả') + '</button>' : '') + '</div>' + (Q.answered && A.phuong ? A.phuong.quizHtml(q) : '');")
v("'<span class=\"small muted\">' + esc(q.why) + '</span></div></div></div>';" if "'<span class=\"small muted\">' + esc(q.why)" in s else "</span><span class=\"small muted\">' + esc(q.why) + '</span></div></div></div>';", "</span><span class=\"small muted\">' + esc(q.why) + '</span></div></div>' + (A.phuong ? A.phuong.quizHtml(q, true) : '') + '</div>';")
v("ref: 'disease:' + x[0].id }", "ref: 'disease:' + x[0].id, pd: x[0], pf: x[1] }", s.count("ref: 'disease:' + x[0].id }"))
v("    if (R.engine === 'local') html += altsHtml(R);\n", "    if (A.phuong) html += A.phuong.resultHtml(d);\n    if (R.engine === 'local') html += altsHtml(R);\n")
v('<script src="ai-web.js"></script>', '<script src="phuong.js"></script><script src="ai-web.js"></script>')
open(I, 'w', encoding='utf-8').write(s); print('Đã gắn vào', D)
