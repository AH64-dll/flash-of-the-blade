"""Generate a subtle paper-grain texture (public/ui/grain.png) and an emblem favicon."""
import numpy as np
from PIL import Image, ImageFilter
rng = np.random.default_rng(7)
n = 256
base = rng.normal(128, 34, (n, n))
# add a few soft fibre streaks
fib = rng.normal(128, 12, (n, n))
img = np.clip(base, 0, 255).astype(np.uint8)
im = Image.fromarray(img, 'L').filter(ImageFilter.GaussianBlur(0.45)).convert('RGB')
arr = np.asarray(im).astype(np.float32)
noise = rng.normal(0, 14, (n, n, 1))
arr = np.clip(arr + noise, 0, 255).astype(np.uint8)
Image.fromarray(arr, 'RGB').save('public/ui/grain.png', optimize=True)

# favicon: ember diamond / blade mark
S = 128
fav = np.zeros((S, S, 4), dtype=np.uint8)
yy, xx = np.mgrid[0:S, 0:S]
cx, cy = 64, 64
# dark rounded square backdrop
mask = ((np.abs(xx - cx) / 60) ** 6 + (np.abs(yy - cy) / 60) ** 6) <= 1
fav[mask] = [14, 12, 24, 255]
# blade diamond
d = np.abs(xx - cx) + np.abs(yy - cy) * 0.72
blade = d < 40
fav[blade & mask] = [232, 178, 90, 255]
inner = d < 30
fav[inner & mask] = [255, 236, 196, 255]
core = (np.abs(xx - cx) + np.abs(yy - cy) * 0.72) < 15
fav[core & mask] = [168, 46, 44, 255]
Image.fromarray(fav, 'RGBA').save('public/ui/favicon.png')
print('grain + favicon written')
