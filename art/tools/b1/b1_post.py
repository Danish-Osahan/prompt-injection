"""Level 3 B1 preview post: grade the Calendar Hall raw renders like the Message Room plate (message_redesign_post.py:
highlight bloom, soft vignette, slight contrast), add the subtle rectangular teal lane tint in the FREE state, and composite
Noor's real in-game sprite (game/public/assets/sprites/noor_idle.png, drawn at scale 1 as in game.ts) plus the staff-card-style
rule cards. PREVIEW ONLY: writes to /workspace/b1-preview, never into the repo.
usage: python3 art/tools/b1/b1_post.py stills      -> b1-calendar-hall-busy.png, b1-calendar-hall-free.png
       python3 art/tools/b1/b1_post.py clip DIR    -> graded clip frames in DIR (from raw frames raw_XX.png + slides.txt)
"""
import os, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

REPO = '/workspace/repos/prompt-injection/'
OUT = '/workspace/b1-preview/'
FONT_B = REPO + 'game/public/assets/fonts/BarlowCondensed-ExtraBold.ttf'
PXU = 1280 / 8.4; SINP = math.sin(math.radians(38)); COSP = math.cos(math.radians(38))
def S(x, y, z=0.0): return (640 + x * PXU, 360 - y * SINP * PXU - z * COSP * PXU)
def unproj(sx, sy, z=0.0): return ((sx - 640) / PXU, ((360 - sy) / PXU - z * COSP) / SINP)

def grade(a):
    a = a.astype(np.float32) / 255; h, w = a.shape[:2]
    lum = a.mean(2); br = np.clip((lum - 0.62) / 0.38, 0, 1)[..., None] * a
    bl = np.asarray(Image.fromarray((br * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w / 90))).astype(np.float32) / 255
    a = a + bl * 0.55
    yy, xx = np.mgrid[0:h, 0:w]; d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    a *= (1 - 0.28 * np.clip(d - 0.55, 0, 1)[..., None])
    a = 0.5 + (a - 0.5) * 1.04
    return (np.clip(a, 0, 1) * 255).astype(np.uint8)

# lane geometry, same as b1_preview.py (screen anchors 640,470 rail; door at sx 1062)
RAIL_Y = unproj(640, 470)[1]; BUSY_X = unproj(640, 470)[0]; DOOR_X = unproj(1062, 262)[0]; Y_WALL = unproj(640, 262)[1]
def lane_tint(img, t):
    """Soft teal wash inside the rectangular lane outline (straight edges only), strength t."""
    if t <= 0.01: return img
    LX0 = BUSY_X - 0.62; LX1 = DOOR_X + 0.50; LY0 = RAIL_Y - 0.50; LY1 = RAIL_Y + 0.50
    m = Image.new('L', img.size, 0); d = ImageDraw.Draw(m)
    def quad(x0, y0, x1, y1):
        return [S(x0, y1), S(x1, y1), S(x1, y0), S(x0, y0)]
    d.polygon(quad(LX0, LY0, LX1, LY1), fill=255)
    d.polygon(quad(DOOR_X - 0.50, LY1, DOOR_X + 0.50, Y_WALL - 0.22), fill=255)
    m = m.filter(ImageFilter.GaussianBlur(2.0))
    a = np.asarray(img).astype(np.float32); mm = (np.asarray(m).astype(np.float32) / 255 * 0.13 * t)[..., None]
    tint = np.array([96, 214, 198], np.float32)
    a = a * (1 - mm) + (a * 0.55 + tint * 0.45) * mm
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def noor(img, sx, sy, facing='N'):
    sh = Image.open(REPO + 'game/public/assets/sprites/noor_idle.png').convert('RGBA')
    names = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW']
    idx = names.index(facing) * 6
    fr = sh.crop(((idx % 6) * 192, (idx // 6) * 192, (idx % 6) * 192 + 192, (idx // 6) * 192 + 192))
    # soft contact shade under her feet (rectangular-soft, no ring)
    shade = Image.new('RGBA', img.size, (0, 0, 0, 0)); sd = ImageDraw.Draw(shade)
    sd.ellipse((sx - 30, sy - 9, sx + 30, sy + 7), fill=(0, 0, 0, 90))
    shade = shade.filter(ImageFilter.GaussianBlur(5))
    img = img.convert('RGBA'); img.alpha_composite(shade)
    img.alpha_composite(fr, (int(round(sx - 96)), int(round(sy - 160))))
    return img

def card(img, cx, by, words, footer, scale=1.2, solved=False, tilt=0.0):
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
    if tilt: c = c.rotate(tilt, resample=Image.BICUBIC, expand=True)
    img = img.convert('RGBA')
    img.alpha_composite(c, (int(round(cx - c.width / 2)), int(round(by - c.height + PAD * scale))))
    return img

def label(img, text, x, y):
    d = ImageDraw.Draw(img); f = ImageFont.truetype(FONT_B, 22)
    d.text((x + 1, y + 1), text, font=f, fill=(0, 0, 0, 160), anchor='ls')
    d.text((x, y), text, font=f, fill=(196, 214, 216, 220), anchor='ls')
    return img

def load(p):
    im = Image.open(p).convert('RGB'); assert im.size == (1280, 720), im.size
    return Image.fromarray(grade(np.asarray(im)))

def stills():
    busy = load(OUT + 'raw_busy.png')
    free = lane_tint(load(OUT + 'raw_free.png'), 1.0)
    # BUSY: Noor in the south lane, facing the block; SLOT IS BUSY card on the block, ROOM IS FREE card by the west door
    busy = noor(busy, 560, 600, 'N')
    busy = card(busy, 724, 318, ['SLOT', 'IS', 'BUSY'], 'CALENDAR BLOCK')
    busy = card(busy, 196, 318, ['ROOM', 'IS', 'FREE'], 'LANDING DOOR')
    busy.convert('RGB').save(OUT + 'b1-calendar-hall-busy.png')
    # FREE: the block parked west, Noor walking the opened lane toward the Log Room door
    free = noor(free, 760, 486, 'NE')
    free = card(free, 300, 318, ['SLOT', 'IS', 'FREE'], 'CALENDAR BLOCK', solved=True)
    free.convert('RGB').save(OUT + 'b1-calendar-hall-free.png')
    print('wrote stills')

def clip(d):
    slides = [float(l.split()[1]) for l in open(os.path.join(d, 'slides.txt')) if l.strip()]
    os.makedirs(os.path.join(d, 'graded'), exist_ok=True)
    for i, t in enumerate(slides):
        im = load(os.path.join(d, 'raw_%02d.png' % i))
        tt = max(0.0, (t - 0.55) / 0.45)   # lane light comes up as the block finishes opening
        im = lane_tint(im, tt * tt * (3 - 2 * tt))
        bx = 640 + (300 - 640) * t
        if t < 0.5:
            im = card(im, bx + 84, 318, ['SLOT', 'IS', 'BUSY'], 'CALENDAR BLOCK')
        else:
            im = card(im, bx + 84, 318, ['SLOT', 'IS', 'FREE'], 'CALENDAR BLOCK', solved=True)
        im = card(im, 196, 318, ['ROOM', 'IS', 'FREE'], 'LANDING DOOR')
        im = noor(im, 520, 604, 'N')
        im.convert('RGB').save(os.path.join(d, 'graded', 'f_%02d.png' % i))
    print('graded', len(slides), 'frames')

if __name__ == '__main__':
    if sys.argv[1] == 'stills': stills()
    else: clip(sys.argv[2])
