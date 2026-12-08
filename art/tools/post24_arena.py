"""l24 arena post (GB-11): wide rectangular arena plate + the clip-head Draft sprite.
Reads the Blender passes made with art/tools (rooms7 wide P_arena, draft24 build_A):
  NOTILES=1 FGPASS=1 blender -b -t 6 --python scene7.py -- R7_arena <RD>/plate 1280 720 64
  CONCEPT=A NONOOR=1 SKIPMAIN=1 DRAFTISO=idle COV=120 NOTILES=1 blender ... -- R7_arena <RD>/iso 2560 1440 48
  CONCEPT=A NONOOR=1 SKIPMAIN=1 DRAFTISO=open COV=158 NOTILES=1 blender ... -- R7_arena <RD>/iso 2560 1440 48
Writes rooms/arena{,_bleed,_code}.jpg, rooms/fg/arena_pillar.png (cut from the graded plate), draft24/draft_{idle,open}.png (2x).
usage: R24=<render dir> python3 post24_arena.py"""
import os, json, numpy as np
from PIL import Image
from PIL import ImageFilter
# same room grade + code view as every other plate (copied from post11; importing post11 would re-run its office pass)
def grade(a):   # = post7.grade (the room plate grade)
    a = a.astype(np.float32)/255; h, w = a.shape[:2]
    lum = a.mean(2); br = np.clip((lum - 0.62)/0.38, 0, 1)[..., None]*a
    bl = np.asarray(Image.fromarray((br*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w/90))).astype(np.float32)/255
    a = a + bl*0.55
    yy, xx = np.mgrid[0:h, 0:w]; d = np.sqrt(((xx - w/2)/(w/2))**2 + ((yy - h/2)/(h/2))**2); a *= (1 - 0.28*np.clip(d - 0.55, 0, 1)[..., None])
    a = 0.5 + (a - 0.5)*1.04
    return np.clip(a, 0, 1)*255
def codeview(g):
    a = g.astype(np.float32)/255; lum = a.mean(2)
    e = np.asarray(Image.fromarray(g.astype(np.uint8)).convert('L').filter(ImageFilter.FIND_EDGES)).astype(np.float32)/255
    cy = np.array([0x78, 0xE4, 0xE8], np.float32)/255
    o = lum[..., None]*np.array([0.10, 0.28, 0.32]) + np.clip(e*3.2, 0, 1)[..., None]*cy*0.55
    o[::3] *= 0.78
    return (np.clip(o, 0, 1)*255).astype(np.uint8)
H = os.path.dirname(os.path.abspath(__file__)) + '/../'; G = H + '../game/public/assets/'
RD = os.environ.get('R24', H + 'render/arena24/')
raw = np.asarray(Image.open(RD + 'plate/R7_arena_clean.png').convert('RGB'))
g = grade(raw).astype(np.uint8)
for n in ('arena.jpg', 'arena_bleed.jpg'): Image.fromarray(g).save(G + 'rooms/' + n, quality=90)
Image.fromarray(codeview(g)).save(G + 'rooms/arena_code.jpg', quality=88)
# pillar overlay: the plate's own pixels under the pillar's anti-aliased alpha (same bbox as before: 379,178)
fa = np.asarray(Image.open(RD + 'plate/R7_arena_fg_pillar.png').convert('RGBA'))[..., 3]
x0, y0, x1, y1 = Image.fromarray(fa).getbbox()
ov = np.dstack([g[y0:y1, x0:x1], fa[y0:y1, x0:x1]])
Image.fromarray(ov, 'RGBA').save(G + 'rooms/fg/arena_pillar.png', optimize=True)
# Draft frames: 2x renders, one shared crop so the frames register; foot point = screen (640,380)*2
ims = {k: np.asarray(Image.open(RD + 'iso/draft_iso_%s.png' % k).convert('RGBA')).astype(np.float32) for k in ('idle', 'open')}
bbs = [Image.fromarray(v[..., 3].astype(np.uint8)).getbbox() for v in ims.values()]
cx0 = min(b[0] for b in bbs) - 4; cy0 = min(b[1] for b in bbs) - 4; cx1 = max(b[2] for b in bbs) + 4; cy1 = max(b[3] for b in bbs) + 4
for k, v in ims.items():
    rgb = v[..., :3] / 255; rgb = np.clip(0.5 + (rgb - 0.5) * 1.04, 0, 1) * 255     # the plate's contrast step, no vignette/bloom
    out = np.dstack([rgb, v[..., 3]]).astype(np.uint8)[cy0:cy1, cx0:cx1]
    Image.fromarray(out, 'RGBA').save(G + 'draft24/draft_%s.png' % k, optimize=True)
meta = dict(w=cx1 - cx0, h=cy1 - cy0, ox=(1280 - cx0) / (cx1 - cx0), oy=(760 - cy0) / (cy1 - cy0), scale=0.5, pillar=[x0, y0])
json.dump(meta, open(G + 'draft24/draft.json', 'w'), indent=1); print(meta)
