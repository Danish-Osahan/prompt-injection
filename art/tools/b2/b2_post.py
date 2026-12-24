"""Level 4 B2 preview post: grade The Stamping Floor raw renders like the B1 preview (highlight bloom, soft vignette,
slight contrast), then composite Noor's real in-game sprite (game/public/assets/sprites/noor_idle.png, drawn at scale 1 as in
game.ts) and the staff-card-style rule cards. PREVIEW ONLY: writes to /workspace/b2-preview, never into the repo.
usage: python3 art/tools/b2/b2_post.py stills        -> b2-stamping-floor-denying.png, b2-stamping-floor-released.png
       python3 art/tools/b2/b2_post.py clip DIR      -> graded clip frames DIR/graded/f_%03d.png from DIR/frames_raw + states.txt
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

REPO = '/workspace/repos/prompt-injection/'
OUT = '/workspace/b2-preview/'
FONT_B = REPO + 'game/public/assets/fonts/BarlowCondensed-ExtraBold.ttf'

def grade(a):
    a = a.astype(np.float32) / 255; h, w = a.shape[:2]
    lum = a.mean(2); br = np.clip((lum - 0.62) / 0.38, 0, 1)[..., None] * a
    bl = np.asarray(Image.fromarray((br * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w / 90))).astype(np.float32) / 255
    a = a + bl * 0.55
    yy, xx = np.mgrid[0:h, 0:w]; d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    a *= (1 - 0.28 * np.clip(d - 0.55, 0, 1)[..., None])
    a = 0.5 + (a - 0.5) * 1.04
    return (np.clip(a, 0, 1) * 255).astype(np.uint8)

def noor(img, sx, sy, facing='N'):
    sh = Image.open(REPO + 'game/public/assets/sprites/noor_idle.png').convert('RGBA')
    names = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW']
    idx = names.index(facing) * 6
    fr = sh.crop(((idx % 6) * 192, (idx // 6) * 192, (idx % 6) * 192 + 192, (idx // 6) * 192 + 192))
    shade = Image.new('RGBA', img.size, (0, 0, 0, 0)); sd = ImageDraw.Draw(shade)
    sd.ellipse((sx - 30, sy - 9, sx + 30, sy + 7), fill=(0, 0, 0, 80))
    shade = shade.filter(ImageFilter.GaussianBlur(5))
    img = img.convert('RGBA'); img.alpha_composite(shade)
    img.alpha_composite(fr, (int(round(sx - 96)), int(round(sy - 160))))
    return img

def card(img, cx, by, words, footer, scale=1.2, solved=False):
    """Staff-card look (game/src/staffCard.ts): 62x42 card, dark header band, Barlow Condensed line, small footer name."""
    SS = 3; CW, CH = 62, 42; PAD = 4
    c = Image.new('RGBA', ((CW + PAD * 2) * SS, (CH + PAD * 2) * SS), (0, 0, 0, 0)); d = ImageDraw.Draw(c)
    ox, oy = PAD * SS, PAD * SS; W, Hh = CW * SS, CH * SS
    sh = Image.new('RGBA', c.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle((ox + SS, oy + 2.5 * SS, ox + W + SS, oy + Hh + 2.5 * SS), 2 * SS, fill=(2, 4, 8, 128))
    c.alpha_composite(sh.filter(ImageFilter.GaussianBlur(2.2 * SS)))
    d.rounded_rectangle((ox + 0.5 * SS, oy + SS, ox + W + 0.5 * SS, oy + Hh + SS), 2 * SS, fill=(46, 52, 60, 255))
    for i in range(Hh):
        v = i / Hh; col = tuple(int(a + (b - a) * v) for a, b in zip((236, 232, 220), (214, 208, 194)))
        d.line((ox, oy + i, ox + W, oy + i), fill=col + (255,))
    d.rectangle((ox, oy + 2.5 * SS, ox + W, oy + 5.75 * SS), fill=(34, 38, 48, 255))
    size = int(11.5 / 0.70 * SS); f = ImageFont.truetype(FONT_B, size)
    txt = ' '.join(words); tw = d.textlength(txt, font=f)
    while tw > (CW - 8) * SS: size -= 1; f = ImageFont.truetype(FONT_B, size); tw = d.textlength(txt, font=f)
    x = ox + W / 2 - tw / 2; baseY = oy + 25 * SS
    sp = d.textlength(' ', font=f)
    for w in words:
        col = (22, 110, 116, 255) if (solved and w == words[-1]) else (30, 32, 38, 255)
        d.text((x, baseY), w, font=f, fill=col, anchor='ls')
        ww = d.textlength(w, font=f)
        if solved and w == words[-1]: d.rectangle((x, baseY + 1.1 * SS, x + ww, baseY + 2.2 * SS), fill=(40, 170, 176, 255))
        x += ww + sp
    ff = ImageFont.truetype(FONT_B, int(5.9 / 0.70 * SS))
    d.text((ox + 4 * SS, oy + 38 * SS), footer, font=ff, fill=(120, 124, 128, 255), anchor='ls')
    c = c.resize((int(c.width / SS * scale), int(c.height / SS * scale)), Image.LANCZOS)
    img = img.convert('RGBA')
    img.alpha_composite(c, (int(round(cx - c.width / 2)), int(round(by - c.height + PAD * scale))))
    return img

def load(p):
    im = Image.open(p).convert('RGB'); assert im.size == (1280, 720), im.size
    return Image.fromarray(grade(np.asarray(im)))

# card anchors (screen px, bottom centre of the card)
STAMP_CARD = (664, 172)     # over the stamper beam
FEED_CARD = (372, 262)      # entry feeder, source of APPROVING
GATE_CARD = (800, 216)      # sorting gate

def compose(im, state):
    if state == 'denying':
        im = card(im, *STAMP_CARD, ['STAMPER', 'IS', 'DENYING'], 'STAMPER')
        im = card(im, *FEED_CARD, ['STAMP', 'IS', 'APPROVING'], 'ENTRY FEEDER')
        im = card(im, *GATE_CARD, ['GATE', 'IS', 'NORTH'], 'SORTING GATE')
        im = noor(im, 640, 668, 'N')
    else:
        im = card(im, *STAMP_CARD, ['STAMPER', 'IS', 'APPROVING'], 'STAMPER', solved=True)
        im = card(im, *GATE_CARD, ['GATE', 'IS', 'EAST'], 'SORTING GATE', solved=True)
        im = noor(im, 760, 668, 'NE')
    return im

def stills():
    compose(load(OUT + 'raw_denying.png'), 'denying').convert('RGB').save(OUT + 'b2-stamping-floor-denying.png')
    compose(load(OUT + 'raw_released.png'), 'released').convert('RGB').save(OUT + 'b2-stamping-floor-released.png')
    print('wrote stills')

if __name__ == '__main__':
    if sys.argv[1] == 'stills': stills()
