"""Level 3 (B1) final post: grades the b1_rooms.py renders with the approved Calendar Hall preview grade (b1_post.py: highlight
bloom, soft vignette, slight contrast) and writes the game plates and cut-outs to game/public/assets/b1/.
Raw renders are read from B1_RAW (default /workspace/b1-build/raw). Procedural only, no AI art.
usage: python3 art/tools/b1/b1_final_post.py
"""
import os, json
import numpy as np
from PIL import Image, ImageFilter

REPO = '/workspace/repos/prompt-injection/'
RAW = os.environ.get('B1_RAW', '/workspace/b1-build/raw/')
OUT = REPO + 'game/public/assets/b1/'
os.makedirs(OUT, exist_ok=True)

def grade(a):
    a = a.astype(np.float32) / 255; h, w = a.shape[:2]
    lum = a.mean(2); br = np.clip((lum - 0.62) / 0.38, 0, 1)[..., None] * a
    bl = np.asarray(Image.fromarray((br * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w / 90))).astype(np.float32) / 255
    a = a + bl * 0.55
    yy, xx = np.mgrid[0:h, 0:w]; d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    a *= (1 - 0.28 * np.clip(d - 0.55, 0, 1)[..., None])
    a = 0.5 + (a - 0.5) * 1.04
    return (np.clip(a, 0, 1) * 255).astype(np.uint8)

def plate(src, dst):
    im = Image.open(RAW + src + '.png').convert('RGB'); assert im.size == (1280, 720), im.size
    Image.fromarray(grade(np.asarray(im))).save(OUT + dst + '.jpg', quality=90)

meta = {}
def cutout(src, dst, pad=6):
    im = Image.open(RAW + src + '.png').convert('RGBA')
    a = np.asarray(im).astype(np.float32)
    al = a[..., 3]
    # the shadow-catcher film leaves a faint haze: drop alpha under 10 and rescale the rest
    al = np.clip((al - 10) / 245 * 255, 0, 255)
    rgb = a[..., :3]
    # un-premultiply not needed: Cycles writes straight colour; shadow pixels are dark with partial alpha
    out = np.dstack([grade(rgb.astype(np.uint8)), al]).astype(np.uint8)
    o = Image.fromarray(out, 'RGBA')
    bb = Image.fromarray((al > 6).astype(np.uint8) * 255).getbbox()
    bb = (max(0, bb[0] - pad), max(0, bb[1] - pad), min(1280, bb[2] + pad), min(720, bb[3] + pad))
    o.crop(bb).save(OUT + dst + '.png', optimize=True)
    meta[dst] = {'x': bb[0], 'y': bb[1], 'w': bb[2] - bb[0], 'h': bb[3] - bb[1]}

plate('landing_base', 'landing')
plate('calendar_busynb', 'calendar_busy')
plate('calendar_freenb', 'calendar_free')
plate('log_busy', 'log')
plate('log_calm', 'log_calm')
plate('standup_chairsnone', 'standup')
plate('standup_done', 'standup_done')
cutout('calendar_blockbusy', 'block_busy')
cutout('calendar_blockfree', 'block_free')
cutout('standup_chair', 'chair')
anch = {}
for r in ('landing', 'calendar', 'log', 'standup'):
    anch[r] = json.load(open(RAW + r + ('_busy_anchors.json' if r == 'log' else '_base_anchors.json') if r != 'calendar' else RAW + 'calendar_busy_anchors.json'))
json.dump({'cutouts': meta, 'anchors': anch}, open(OUT + 'b1_meta.json', 'w'), indent=1)
print(json.dumps({'cutouts': meta, 'anchors': anch}))
