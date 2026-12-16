"""Mailroom M0: Noor's new east/west frames (the v2 preview's side renders, /workspace/next-level/preview/v2/render/noor)
brought in line with her shipped N/S sheets, and written into the E and W rows of noor_idle / noor_walk (+ their code-view wire sheets).
 - the preview's ground shadow is removed (the shipped sheets carry none; the game draws Noor's shadow)
 - 2x -> 1x with premultiplied resampling; feet on the shipped sheets' baseline; colour matched to the N/S frames' mean
 - idle: preview idle frames 0-5; walk: 8 of the preview's 12 walk frames, evenly spaced
The wire pass is wire8.py's (same maths), run only over the two patched sheets and written straight to the game folder.
usage: python3 art/tools/mailroom/noor_ew.py"""
import os, json
import numpy as np
from PIL import Image, ImageFilter
REPO = '/workspace/repos/prompt-injection/'; G = REPO + 'game/public/assets/sprites/'
V = os.environ.get('NOOR_SRC', '/workspace/next-level/preview/v2/render/noor/')
# Always start from the untouched originals (the sheets as committed before M0), never from the game folder's already-patched
# sheets, so a re-run never processes Noor twice. Override with NOOR_BASE; get them back with
#   git show a820d81:game/public/assets/sprites/noor_idle.png > <dir>/noor_idle.png   (and noor_walk.png)
B = os.environ.get('NOOR_BASE', '/workspace/mailroom-m0/noor_before')
if not all(os.path.exists(os.path.join(B, n + '.png')) for n in ('noor_idle', 'noor_walk')):
    raise SystemExit('noor_ew: untouched originals not found in %s (set NOOR_BASE)' % B)
ROWS = {'E': 2, 'W': 6}; C = 192
def fix(path, ref_mean, base):
    a = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32)
    al = a[..., 3]; mx = a[..., :3].max(2)
    shadow = (al < 215) & (mx < 70)                       # the soft black ground shadow (the outline is opaque)
    a[shadow, 3] = 0
    a[..., 3] = np.where(a[..., 3] < 16, 0, a[..., 3])
    im = Image.fromarray(a.astype(np.uint8), 'RGBA').convert('RGBa').resize((C, C), Image.LANCZOS).convert('RGBA')
    b = np.asarray(im).astype(np.float32)
    fig = b[..., 3] > 200
    gain = ref_mean / np.maximum(b[fig][:, :3].mean(0), 1)
    b[..., :3] = np.clip(b[..., :3] * gain[None, None], 0, 255)
    ys = np.where(b[..., 3].max(1) > 200)[0]; dy = base - ys.max()
    out = np.zeros_like(b); 
    if dy < 0: out[:C + dy] = b[-dy:]
    else: out[dy:] = b[:C - dy] if dy else b
    return Image.fromarray(out.astype(np.uint8), 'RGBA')
def ref_stats(sheet):
    a = np.asarray(sheet).astype(np.float32); ms, bs = [], []
    for r in (0, 4):                                      # S and N
        c = a[r * C:(r + 1) * C, 0:C]; m = c[..., 3] > 200; ms.append(c[m][:, :3].mean(0)); bs.append(np.where(c[..., 3].max(1) > 200)[0].max())
    return np.mean(ms, 0), int(round(np.mean(bs)))
def mf(a, n, mode='max'):
    im = Image.fromarray((a * 255).astype(np.uint8)); im = im.filter(ImageFilter.MaxFilter(n) if mode == 'max' else ImageFilter.MinFilter(n))
    return np.asarray(im).astype(np.float32) / 255
def wire(png, nm):                                        # wire8.py's code-vision pass, unchanged maths
    TEAL = np.array([120, 228, 232], np.float32); BRIGHT = np.array([214, 252, 252], np.float32); DEEP = np.array([10, 52, 60], np.float32)
    im = np.asarray(Image.open(png).convert('RGBA')).astype(np.float32) / 255
    a = (im[..., 3] > 0.45).astype(np.float32)
    contour = np.clip(a - mf(a, 3, 'min'), 0, 1)
    lum = (im[..., :3] * np.array([0.3, 0.59, 0.11])).sum(2) * a
    L = Image.fromarray((lum * 255).astype(np.uint8)); gx = np.asarray(L.filter(ImageFilter.Kernel((3, 3), [-1, 0, 1, -2, 0, 2, -1, 0, 1], 1))).astype(np.float32)
    gy = np.asarray(L.filter(ImageFilter.Kernel((3, 3), [-1, -2, -1, 0, 0, 0, 1, 2, 1], 1))).astype(np.float32); g = np.hypot(gx, gy) / 255
    inner = np.clip((g - 0.10) * 5, 0, 1) * mf(a, 5, 'min')
    scan = np.zeros_like(a); scan[::4] = 1; scan *= mf(a, 3, 'min') * 0.22
    out = np.zeros(im.shape, np.float32)
    col = DEEP * (1 - inner[..., None]) + TEAL * inner[..., None]
    col = col * (1 - contour[..., None]) + BRIGHT * contour[..., None]
    out[..., :3] = col / 255; out[..., 3] = np.clip(a * 0.16 + scan + inner * 0.95 + contour, 0, 1)
    Image.fromarray((out * 255).astype(np.uint8), 'RGBA').save(G + nm + '_wire.png', optimize=True)
for nm, kind, n_src, n_dst in (('noor_idle', 'idleT', 8, 6), ('noor_walk', 'walkT', 12, 8)):
    sheet = Image.open(os.path.join(B, nm + '.png')).convert('RGBA'); ref, base = ref_stats(sheet)
    pick = list(range(n_dst)) if kind == 'idleT' else [int(i * n_src / n_dst + 0.5) for i in range(n_dst)]
    for d, row in ROWS.items():
        for col, k in enumerate(pick):
            fr = fix(V + '%s/%s_%s_%02d.png' % (d, kind, d, k), ref, base)
            sheet.paste((0, 0, 0, 0), (col * C, row * C, col * C + C, row * C + C)); sheet.alpha_composite(fr, (col * C, row * C))
    sheet.save(G + nm + '.png', optimize=True); wire(G + nm + '.png', nm)
    print(nm, 'E/W rows from', kind, pick, 'ref mean', ref.round(1), 'baseline', base)
