"""GB-6 (art-v17) post: the Keeper (keeper17.py), the new bridge (bridge17.py) and Dez re-renders -> game assets + meta.
 - archive17/k17_body.png     -> assets/archive13/keeper17_body.png    (cropped, stilts fade under the waterline)
 - archive17/k17_head_NNN.png -> assets/archive13/keeper17_heads.webp  (one atlas: every yaw pose, then the 4 shutter frames)
 - archive17/k17_asleep.png   -> assets/archive13/keeper17_asleep.png
 - archive17/bridge17_NN.png  -> assets/rooms/fg/a13_bridge_NN.png     (1x, room grade; placed at x, y in roomart.ts)
 - archive13/dez_*.png        -> assets/archive13/dez_*.png             (shadow-catcher haze removed)
 - meta -> game/src/keeper17art.ts, Dez entries in game/src/archive13art.ts
usage: python3 keeper17_post.py"""
import json, os, re, glob
import numpy as np
from PIL import Image, ImageEnhance, ImageChops
H = os.path.dirname(os.path.abspath(__file__)) + '/../'; G = H + '../game/'; A = G + 'public/assets/'
R17 = H + 'render/archive17/'; R13 = H + 'render/archive13/'; DST = A + 'archive13/'

def bbox(im, thr=8): return im.getchannel('A').point(lambda v: 255 if v > thr else 0).getbbox()
def half(p): return [round(p[0], 1), round(p[1], 1)]

def waterline(im, foot_y2, band=46):
    a = np.asarray(im).astype(np.float32)
    for yy in range(max(0, foot_y2 - band), a.shape[0]):
        k = 1 - 0.75 * min(1, (yy - (foot_y2 - band)) / band); a[yy, :, 3] *= k
        a[yy, :, :3] = a[yy, :, :3] * (0.6 + 0.4 * k) + np.array([6, 16, 20]) * (1 - (0.6 + 0.4 * k))
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def figure(name, out, fade):
    im = Image.open(R17 + name + '.png').convert('RGBA'); m = json.load(open(R17 + name + '.json'))
    if fade: im = waterline(im, int(m['foot'][1] * 2))
    b = bbox(im); b = (b[0] - 2, b[1] - 2, b[2] + 2, b[3] + 2); im = im.crop(b)
    if im.width % 2: im = im.crop((0, 0, im.width + 1, im.height))
    if im.height % 2: im = im.crop((0, 0, im.width, im.height + 1))
    im.save(DST + out + '.png', optimize=True)
    ox, oy = b[0] / 2, b[1] / 2
    rel = lambda p: [round(p[0] - ox, 1), round(p[1] - oy, 1)]
    meta = dict(w=im.width // 2, h=im.height // 2)
    for k, v in m.items():
        if isinstance(v, list) and len(v) == 2 and all(isinstance(q, (int, float)) for q in v): meta[k] = rel(v)
        elif k == 'top': meta['top'] = round(v - oy, 1)
    return meta

def heads():
    hm = json.load(open(R17 + 'k17_heads.json')); sm = json.load(open(R17 + 'k17_shut.json'))
    psis = sorted(int(k) for k in hm['poses']); x0, y0, w, h = hm['box']
    files = [R17 + 'k17_head_%03d.png' % (p - hm['psi_min']) for p in psis] + [R17 + 'k17_shut_%d.png' % k for k in range(1, 5)]
    ims = [Image.open(f).convert('RGBA') for f in files]
    u = None
    for im in ims:
        b = bbox(im, 4)
        if b: u = b if u is None else (min(u[0], b[0]), min(u[1], b[1]), max(u[2], b[2]), max(u[3], b[3]))
    u = (u[0] - (u[0] % 2), u[1] - (u[1] % 2), u[2] + (u[2] % 2), u[3] + (u[3] % 2))
    fw, fh = u[2] - u[0], u[3] - u[1]; cols = 10; rows = (len(ims) + cols - 1) // cols
    atlas = Image.new('RGBA', (cols * fw, rows * fh))
    for i, im in enumerate(ims): atlas.alpha_composite(im.crop(u), ((i % cols) * fw, (i // cols) * fh))
    atlas.save(DST + 'keeper17_heads.webp', quality=92, method=6, alpha_quality=100)   # ~0.9 MB (PNG would be 5.9 MB)
    foot = hm['foot']
    org = [x0 + u[0] / 2 - foot[0], y0 + u[1] / 2 - foot[1]]          # frame top-left relative to the foot, 1x
    slits = [[round(hm['poses'][str(p)]['slit'][0] - foot[0], 1), round(hm['poses'][str(p)]['slit'][1] - foot[1], 1)] for p in psis]
    shut = [[round(sm['frames'][str(k)]['slit'][0] - foot[0], 1), round(sm['frames'][str(k)]['slit'][1] - foot[1], 1)] for k in range(1, 5)]
    return dict(fw=fw // 2, fh=fh // 2, cols=cols, n=len(psis), psiMin=psis[0], psiStep=psis[1] - psis[0], origin=[round(org[0], 1), round(org[1], 1)],
                slits=slits, shutFirst=len(psis), shutSlits=shut, sleepPsi=sm['psi'], attach=[round(hm['attach'][0] - foot[0], 1), round(hm['attach'][1] - foot[1], 1)])

def grade_fg(im):
    rgb = im.convert('RGB'); a = im.getchannel('A')
    rgb = ImageEnhance.Brightness(rgb).enhance(0.86); rgb = ImageChops.multiply(rgb, Image.new('RGB', rgb.size, (232, 238, 240)))
    out = rgb.convert('RGBA'); out.putalpha(a); return out

def bridge():
    bm = json.load(open(R17 + 'bridge17.json'))
    for k in range(8):
        im = Image.open(R17 + 'bridge17_%02d.png' % k).convert('RGBA').resize((bm['w'], bm['h']), Image.LANCZOS)
        grade_fg(im).save(A + 'rooms/fg/a13_bridge_%02d.png' % k, optimize=True)
    return bm

def dez():
    out = {}
    for n in ('dez_asleep', 'dez_awake'):
        im = Image.open(R13 + n + '.png').convert('RGBA'); a = np.asarray(im).astype(np.int16)
        dark = a[:, :, :3].max(axis=2) < 6                                     # shadow-catcher pixels: black with some alpha
        al = a[:, :, 3]; al[dark] = np.clip((al[dark] - 14) * 1.15, 0, 200); a[:, :, 3] = al
        Image.fromarray(a.astype(np.uint8)).save(DST + n + '.png', optimize=True)
        m = json.load(open(R13 + n + '.json')); out[n] = dict(m, w=im.width // 2, h=im.height // 2)
    ts = open(G + 'src/archive13art.ts').read()
    js = ts[ts.index('export const A13 = ') + len('export const A13 = '):ts.index(' as const;')]
    a13 = json.loads(js); a13.update(out)
    for k in ('keeper_awake', 'keeper_asleep', 'keeper_lantern'): a13.pop(k, None)   # GB-6: the old Keeper is retired (keeper17art.ts)
    ts = ts.replace(js, json.dumps(a13)); open(G + 'src/archive13art.ts', 'w').write(ts)

if __name__ == '__main__':
    meta = dict(body=figure('k17_body', 'keeper17_body', True), asleep=figure('k17_asleep', 'keeper17_asleep', False), heads=heads())
    bm = bridge(); dez()
    open(G + 'src/keeper17art.ts', 'w').write('// generated by art/tools/keeper17_post.py from art/render/archive17 (keeper17.py). 1x px relative to each image; images are 2x.\n'
        '// heads: atlas frames (fw x fh), yaw psi = psiMin + i * psiStep degrees (0 faces the camera, +90 screen-left); origin and slits are 1x px from the body foot.\n'
        'export const K17 = ' + json.dumps(meta) + ' as const;\n'
        'export const BRIDGE17 = ' + json.dumps(dict(x=bm['x'], y=bm['y'], w=bm['w'], h=bm['h'])) + ' as const;\n')
    print('keeper17_post ok', meta['body'], meta['asleep'], {k: v for k, v in meta['heads'].items() if k not in ('slits',)})
