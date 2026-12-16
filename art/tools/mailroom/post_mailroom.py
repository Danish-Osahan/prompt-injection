# Mailroom M0 post: Blender renders (art/render/mailroom) -> game assets (game/public/assets/mailroom).
# Plates: grade, warm pools, bloom, vignette, readable wall text (signs, cubby letters) projected with the game camera; a code-view plate
# (teal edges on near-black, like the shipped *_code.jpg). Belts: 8 phase layers cut to the belt box, packed 2x4. Sprites: union-cropped
# sheets (1x logical = the 2x render shown at scale 0.5) + a meta json (frame size, foot).
import json, math, os, glob, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
REPO = '/workspace/repos/prompt-injection/'
RN = REPO + 'art/render/mailroom/'
OUT = REPO + 'game/public/assets/mailroom/'
FONT_B = REPO + 'game/public/assets/fonts/BarlowCondensed-ExtraBold.ttf'
PXU = 1280 / 8.4; SINP = math.sin(math.radians(38)); COSP = math.cos(math.radians(38)); CY = 0.6; Z2 = 2
os.makedirs(OUT, exist_ok=True)
def S(x, y, z=0.0): return (Z2 * (640 + x * PXU), Z2 * (360 - (y - CY) * SINP * PXU - z * COSP * PXU))
def wall_text(a, txt, cx, z, y, wmax, hmax, col, alpha=230):
    px, py = S(cx, y, z); wpx = wmax * PXU * Z2; hpx = hmax * COSP * PXU * Z2
    size = max(4, int(hpx * 1.15)); ft = ImageFont.truetype(FONT_B, size)
    while ft.getlength(txt) > wpx and size > 4: size -= 1; ft = ImageFont.truetype(FONT_B, size)
    l = Image.new('RGBA', a.size, (0, 0, 0, 0)); d = ImageDraw.Draw(l); d.text((px, py), txt, font=ft, fill=col + (alpha,), anchor='mm'); a.alpha_composite(l)
def grade(a, pools, warm=(1.0, 0.62, 0.30), bloom=1.0, vig=0.20):
    arr = np.asarray(a.convert('RGB')).astype(np.float32) / 255; H, W = arr.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    for (lx_, ly_, rx_, st_) in pools:
        cx_, cy_ = S(lx_, ly_, 0.0); sx_ = rx_ * PXU * Z2; sy_ = rx_ * PXU * Z2 * SINP
        g_ = np.exp(-(((xx - cx_) / sx_) ** 2 + ((yy - cy_) / sy_) ** 2) * 1.2)[..., None]
        arr = 1 - (1 - arr) * (1 - np.array(warm, np.float32) * st_ * g_)
    lum = (arr * np.array([0.3, 0.55, 0.15])).sum(2, keepdims=True)
    arr = arr + (np.array([0.012, 0.022, 0.034]) * (1 - lum)) + np.array([0.030, 0.012, -0.012]) * np.clip(lum - 0.25, 0, 1)
    hot = np.clip((lum - 0.52) / 0.35, 0, 1) * arr
    hi = Image.fromarray((np.clip(hot, 0, 1) * 255).astype(np.uint8)); b1 = np.asarray(hi.filter(ImageFilter.GaussianBlur(10))).astype(np.float32) / 255; b2 = np.asarray(hi.filter(ImageFilter.GaussianBlur(34))).astype(np.float32) / 255
    arr = arr + bloom * (0.45 * b1 * np.array([1.0, 0.82, 0.6]) + 0.5 * b2 * np.array([1.0, 0.72, 0.46]))
    v = 1 - vig * (((xx / W - 0.5) * 1.6) ** 2 + ((yy / H - 0.5) * 1.3) ** 2); arr *= v[..., None]
    return Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8))
def labels(a, M):
    for L in M['labels']:
        if L.get('big'): wall_text(a, L['t'], L['x'], L['z'], L['y'], L['w'], L['h'], (150, 140, 96), 150); continue
        if L.get('sign'):
            col = (196, 226, 224) if L['sign'] == 2 else (150, 168, 172)
            wall_text(a, L['t'], L['x'], L['z'], L['y'], L['w'] * 0.92, L['h'] * 0.72, col, 240); continue
        wall_text(a, L['t'], L['x'], L['z'], L['y'], L['w'] * 0.8, L['h'] * 0.86, (36, 30, 26), 245)
def code_view(img):
    g = img.convert('L').filter(ImageFilter.GaussianBlur(1.2)); e = g.filter(ImageFilter.FIND_EDGES).point(lambda v: min(255, v * 5))
    e = np.asarray(e).astype(np.float32) / 255; base = np.asarray(g).astype(np.float32) / 255 * 0.16
    out = np.stack([base * 0.25 + e * 0.30, base * 0.55 + e * 0.85, base * 0.62 + e * 0.88], 2)
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))
def finish(name, img2x, pools, **kw):
    a = img2x.convert('RGBA'); return grade(a, pools, **kw).resize((1280, 720), Image.LANCZOS)
POOLS = {
    'sorting': [(2.3, -0.35, 1.45, 0.30), (-3.0, 1.35, 1.3, 0.26)],
    'stairwell': [(-0.45, 1.1, 1.5, 0.12)],
    'deadletter': [(1.45, -0.2, 1.7, 0.14)],
    'outbox': [(3.4, 0.25, 1.6, 0.10)],
    'inbox': [(-3.4, 1.9, 1.3, 0.10), (0.6, 0.9, 1.7, 0.08)],
}
WARM = {'stairwell': (0.55, 0.85, 0.80), 'outbox': (0.50, 0.90, 0.88)}
def plate(room, state='base', src=None):
    p = src or (RN + '%s/%s.png' % (room, state)); M = json.load(open(os.path.splitext(p)[0] + '_meta.json'))
    a = Image.open(p).convert('RGBA'); labels(a, M)
    return finish(room, a, POOLS[room], warm=WARM.get(room, (1.0, 0.62, 0.30)))
which = sys.argv[1:] or ['sorting', 'stairwell', 'deadletter', 'outbox', 'belts', 'sprites']
if 'sorting' in which:
    im = plate('sorting', src=RN + 'sorting/plate.png'); im.save(OUT + 'sorting_bleed.jpg', quality=90); code_view(im).save(OUT + 'sorting_code.jpg', quality=85)
for room in ('stairwell', 'outbox'):
    if room in which:
        im = plate(room); im.save(OUT + room + '_bleed.jpg', quality=90); code_view(im).save(OUT + room + '_code.jpg', quality=85)
if 'deadletter' in which:
    im = plate('deadletter', 'base'); im.save(OUT + 'deadletter_bleed.jpg', quality=90); code_view(im).save(OUT + 'deadletter_code.jpg', quality=85)
    plate('deadletter', 'open').save(OUT + 'deadletter_open.jpg', quality=90)
if 'inbox' in which:   # the boss room (inbox.py): base = INBOX IS FULL, open = emptied
    im = plate('inbox', 'base'); im.save(OUT + 'inbox_bleed.jpg', quality=90); code_view(im).save(OUT + 'inbox_code.jpg', quality=85)
    plate('inbox', 'open').save(OUT + 'inbox_open.jpg', quality=90)
if 'belts' in which:
    # border box of the belt renders (1x): x 300..980, y 240..600
    sheet = Image.new('RGBA', (680 * 2, 360 * 4), (0, 0, 0, 0))
    for k in range(8):
        b = Image.open(RN + 'sorting/belt_%d.png' % k).convert('RGBA').crop((600, 480, 1960, 1200)).resize((680, 360), Image.LANCZOS)
        sheet.alpha_composite(b, ((k % 2) * 680, (k // 2) * 360))
    sheet.save(OUT + 'belts.png', optimize=True)
if 'sprites' in which:
    SP = RN + 'spr/'
    groups = {
        'mr_ra': ['ra_real_idle%d' % i for i in range(6)] + ['ra_real_spit%d' % i for i in range(8)],
        'mr_copy': ['ra_copy_idle%d' % i for i in range(6)] + ['ra_copy_fold%d' % i for i in range(8)],
        'mr_ub': ['ub_s1_%d' % i for i in range(6)] + ['ub_s2_%d' % i for i in range(6)] + ['ub_s3_%d' % i for i in range(6)] + ['ub_read3_%d' % i for i in range(8)],
        'mr_rider': ['rd%d' % i for i in range(3)],
    }
    meta = {}
    HALF = {'mr_ub'}
    for g, names in groups.items():
        ims = [Image.open(SP + n + '.png').convert('RGBA') for n in names]; ms = [json.load(open(SP + n + '.json')) for n in names]
        bb = None
        basis = ims[:6] if g == 'mr_ra' else ims   # Reply-All: the stack's box (the spat sheet is drawn by the game as the copy's arc)
        for im in basis:
            b = im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
            if b: bb = b if bb is None else (min(bb[0], b[0]), min(bb[1], b[1]), max(bb[2], b[2]), max(bb[3], b[3]))
        pd = 24 if g == 'mr_ra' else 4; bb = (max(0, bb[0] - pd) // 2 * 2, max(0, bb[1] - pd) // 2 * 2, (bb[2] + pd + 1) // 2 * 2, (bb[3] + pd + 1) // 2 * 2)
        fw, fh = bb[2] - bb[0], bb[3] - bb[1]; cols = min(len(ims), max(1, 4096 // fw)); rows = (len(ims) + cols - 1) // cols
        half = g in HALF   # Unread Badge: packed at 1x (the game draws it at scale 1, not 0.5): a quarter of the pixels
        if half: fw, fh = fw // 2, fh // 2; cols = min(len(ims), max(1, 4096 // fw)); rows = (len(ims) + cols - 1) // cols
        sh = Image.new('RGBA', (fw * cols, fh * rows), (0, 0, 0, 0))
        for i, im in enumerate(ims):
            fr = im.crop(bb)
            if half: fr = fr.resize((fw, fh), Image.LANCZOS)
            sh.alpha_composite(fr, ((i % cols) * fw, (i // cols) * fh))
        sh.save(OUT + g + '.png', optimize=True)
        foot = (ms[0]['foot'][0] * 2 - bb[0], ms[0]['foot'][1] * 2 - bb[1]); k = 2 if half else 1
        meta[g] = dict(fw=fw, fh=fh, n=len(ims), ox=round(foot[0] / k / fw, 4), oy=round(foot[1] / k / fh, 4), ds=1.0 if half else 0.5, names=names)
        print(g, fw, fh, cols, rows, sh.size)
    json.dump(meta, open(OUT + 'sprites.json', 'w'), indent=1)

    out = {k: {kk: v[kk] for kk in ('fw', 'fh', 'n', 'ox', 'oy', 'ds')} for k, v in meta.items()}
    hdr = '// generated by art/tools/mailroom/post_mailroom.py (sprite sheets: frame size in sheet px, foot origin as a fraction of the frame, ds = display scale)'
    open(REPO + 'game/src/mailroomart.ts', 'w').write(hdr + chr(10) + 'export const MRART = ' + json.dumps(out) + ' as const;' + chr(10))
print('POST DONE', which)
