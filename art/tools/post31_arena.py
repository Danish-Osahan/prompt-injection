"""l31 arena post (Cabinet Walls): calms the l24 arena plate without a re-render.
- removes the scattered papers and crumpled balls (keeps a sparse few), the left pillar, the paper bin and the chair
  (the old WEAK source and props; the side walls are now filing-cabinet banks drawn in game);
- dims the room (about 0.6) while keeping the boss spotlight under the door;
- cuts the archive cabinet (the archive_H plate's right-hand cabinet, a real in-game render) as rooms/fg/arena_cabinet.png.
Input: art/src/arena24_plate.jpg (the l24 arena.jpg, kept so this script is repeatable). No new third-party art.
usage: python3 art/tools/post31_arena.py"""
import os, numpy as np, cv2
from PIL import Image, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)) + '/../'; G = H + '../game/public/assets/'
im = cv2.imread(H + 'src/arena24_plate.jpg'); f = im.astype(np.float32)
g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
bright = ((g > 128) & (hsv[..., 1] < 70)).astype(np.uint8)
cone = np.zeros_like(bright); cone[140:345, 430:810] = 1
bright[(cone > 0) & (g < 205)] = 0
bright[:150, 560:720] = 0                                   # the exit door frame
# keep a sparse few: papers / one ball whose blob centre is near these points
KEEP = [(937, 190), (412, 575), (812, 619), (1006, 397), (975, 585)]
n, lab, stats, cent = cv2.connectedComponentsWithStats(bright, 8)
mask = np.zeros_like(bright)
for i in range(1, n):
    cx, cy = cent[i]
    if any(abs(cx - kx) < 30 and abs(cy - ky) < 30 for kx, ky in KEEP): continue
    mask[lab == i] = 255
mask = cv2.dilate(mask, np.ones((29, 29), np.uint8))
for x0, y0, x1, y1 in [(360, 165, 470, 345), (290, 118, 380, 225), (835, 560, 920, 660)]:   # pillar + its shadow, bin, chair
    mask[y0:y1, x0:x1] = 255
for kx, ky in KEEP: mask[ky - 26:ky + 26, kx - 34:kx + 34] = 0
mask[:150, 560:720] = 0
keep = (mask == 0).astype(np.float32)[..., None]
num = cv2.GaussianBlur(f * keep, (0, 0), 24); den = cv2.GaussianBlur(keep, (0, 0), 24)[..., None] + 1e-4
fill = num / den
soft = cv2.GaussianBlur((mask > 0).astype(np.float32), (0, 0), 3)[..., None]
rng = np.random.default_rng(31); noise = rng.normal(0, 1.3, f.shape[:2])[..., None]
out = f * (1 - soft) + (fill + noise) * soft
# dim the room, keep the spotlight under the door (where the Draft starts) and the door itself
yy, xx = np.mgrid[0:720, 0:1280].astype(np.float32)
spot = np.exp(-(((xx - 640) / 190) ** 2 + ((yy - 250) / 150) ** 2))
door = np.exp(-(((xx - 640) / 90) ** 2 + ((yy - 100) / 60) ** 2))
m = 0.6 + 0.4 * np.clip(spot + door, 0, 1)
out = np.clip(out * m[..., None], 0, 255).astype(np.uint8)
rgb = cv2.cvtColor(out, cv2.COLOR_BGR2RGB)
for nme in ('arena.jpg', 'arena_bleed.jpg'): Image.fromarray(rgb).save(G + 'rooms/' + nme, quality=90)
def codeview(gr):
    a = gr.astype(np.float32) / 255; lum = a.mean(2)
    e = np.asarray(Image.fromarray(gr.astype(np.uint8)).convert('L').filter(ImageFilter.FIND_EDGES)).astype(np.float32) / 255
    cy = np.array([0x78, 0xE4, 0xE8], np.float32) / 255
    o = lum[..., None] * np.array([0.10, 0.28, 0.32]) + np.clip(e * 3.2, 0, 1)[..., None] * cy * 0.55
    o[::3] *= 0.78
    return (np.clip(o, 0, 1) * 255).astype(np.uint8)
Image.fromarray(codeview(rgb)).save(G + 'rooms/arena_code.jpg', quality=88)
# cabinet: the plain right-hand cabinet of the archive_H plate (real render), alpha from its silhouette
a = np.asarray(Image.open(G + 'rooms/archive_H.jpg').convert('RGB'))[118:232, 1088:1172].astype(np.float32)
sil = (a.mean(2) > 62).astype(np.uint8) * 255
sil = cv2.morphologyEx(sil, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); sil = cv2.morphologyEx(sil, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
nl, ll, st, _ = cv2.connectedComponentsWithStats(sil, 8); big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
x, y, w, h = st[big, :4]; alpha = np.zeros_like(sil); alpha[y:y + h, x:x + w] = 255   # a box: its bbox is its silhouette
alpha = cv2.erode(alpha, np.ones((2, 2), np.uint8))
cab = np.dstack([a[y:y + h, x:x + w], alpha[y:y + h, x:x + w]]).astype(np.uint8)
Image.fromarray(cab, 'RGBA').save(G + 'rooms/fg/arena_cabinet.png', optimize=True)
print('cabinet', w, h)
