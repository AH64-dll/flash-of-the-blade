from PIL import Image
import os
os.makedirs('docs/screenshots', exist_ok=True)
srcs = [
    ('analysis/shots/docs/title.png', 'docs/screenshots/title.jpg', 88),
    ('analysis/shots/tour/s01_prologue_banner.png', 'docs/screenshots/prologue.jpg', 88),
    ('analysis/shots/docs/mirrors.png', 'docs/screenshots/mirrors.jpg', 88),
    ('analysis/shots/docs/rival.png', 'docs/screenshots/rival.jpg', 88),
]
for s, d, q in srcs:
    im = Image.open(s).convert('RGB')
    im.save(d, 'JPEG', quality=q, optimize=True, progressive=True)
    print(d, round(os.path.getsize(d) / 1024), 'KB', im.size)
