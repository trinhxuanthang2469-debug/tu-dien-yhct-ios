"""Biểu tượng (1024, không trong suốt) và màn hình chờ cho bản iOS, cùng kiểu với mk_icons_logo.py."""
import importlib.util, pathlib, sys
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('mk', ROOT / 'mk_icons_logo.py')
src = (ROOT / 'mk_icons_logo.py').read_text().split('tile(512,False')[0]   # chỉ lấy hàm tile, không ghi đè icon web
ns = {'__file__': str(ROOT / 'mk_icons_logo.py')}; exec(src, ns)
A = ROOT / 'ios-app/ios/App/App/Assets.xcassets'
ns['tile'](1024, True, 0.74).convert('RGB').save(A / 'AppIcon.appiconset/AppIcon-512@2x.png')
# Màn hình chờ: nền #F3F6F6, logo giữa (khoảng 22% cạnh)
L = ns['L']; W = 2732; bg = Image.new('RGB', (W, W), (0xF3, 0xF6, 0xF6))
s = W * 0.22 / max(L.size); im = L.resize((int(L.width * s), int(L.height * s)), Image.LANCZOS)
bg.paste(im, ((W - im.width) // 2, (W - im.height) // 2), im)
for n in ('splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'):
    bg.save(A / 'Splash.imageset' / n, optimize=True)
print('ok')
