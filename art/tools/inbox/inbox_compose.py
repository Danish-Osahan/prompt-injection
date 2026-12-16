# Inbox boss PREVIEW stills (not shipped): grades inbox_preview.py's renders with the Mailroom's post pass (labels, grade,
# bloom, vignette), puts Noor in from her shipped sprite sheet, and draws the phase overlays and rule cards in code.
# usage: python3 art/tools/inbox/inbox_compose.py <render dir> <out dir>
import sys, json, os, math, random
from PIL import Image, ImageDraw, ImageFilter, ImageFont
RD, OD = sys.argv[1], sys.argv[2]
sys.argv = ['x', 'none']
exec(open('/workspace/repos/prompt-injection/art/tools/mailroom/post_mailroom.py').read())
os.makedirs(OD, exist_ok=True)
SPR = '/workspace/repos/prompt-injection/game/public/assets/sprites/'
def base(state):
    p = RD + '/%s.png' % state; M = json.load(open(os.path.splitext(p)[0] + '_meta.json'))
    a = Image.open(p).convert('RGBA'); labels(a, M)
    pools = [(-3.4, 1.6, 1.4, 0.18)] + ([(0.6, 0.4, 1.8, 0.10)] if state == 'empty' else [])
    return grade(a, pools, warm=(1.0, 0.62, 0.30)).resize((1280, 720), Image.LANCZOS).convert('RGBA')
def noor(im, x, y, row=4, col=0):
    sh = Image.open(SPR + 'noor_idle.png').convert('RGBA'); C = 192
    fr = sh.crop((col * C, row * C, (col + 1) * C, (row + 1) * C))
    sd = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(sd); d.ellipse((x - 34, y - 9, x + 34, y + 9), fill=(0, 0, 0, 110))
    im.alpha_composite(sd.filter(ImageFilter.GaussianBlur(4))); im.alpha_composite(fr, (int(x - 96), int(y - 172)))
FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
for f in (FONT_B,): FB = f
def card(im, x, y, words, slot=2, hl=None, name=''):
    # the Mailroom's staff-card look, simplified: a paper card, a name strip, the rule line; the slot word boxed
    W, H = 150, 66; L = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(L)
    d.rectangle((x - W / 2 + 4, y - H / 2 + 5, x + W / 2 + 4, y + H / 2 + 5), fill=(6, 8, 12, 120))
    d.rectangle((x - W / 2, y - H / 2, x + W / 2, y + H / 2), fill=(232, 224, 204, 255), outline=(58, 50, 38, 255))
    d.rectangle((x - W / 2, y - H / 2, x + W / 2, y - H / 2 + 14), fill=(40, 46, 56, 255))
    fs = ImageFont.truetype(FB, 10); d.text((x - W / 2 + 6, y - H / 2 + 2), name, font=fs, fill=(200, 210, 214, 255))
    f = ImageFont.truetype(FB, 17); txt = ' '.join(words); tw = d.textlength(txt, font=f); cx = x - tw / 2; ty = y + 2
    for i, w in enumerate(words):
        ww = d.textlength(w, font=f)
        if i == slot: d.rectangle((cx - 3, ty - 11, cx + ww + 3, ty + 12), fill=hl or (232, 224, 204, 255), outline=(120, 228, 232, 255), width=2)
        d.text((cx, ty), w, font=f, fill=(18, 22, 31, 255), anchor='lm'); cx += ww + d.textlength(' ', font=f)
    im.alpha_composite(L)
def slip(im, x, y, word):
    L = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(L); f = ImageFont.truetype(FB, 15); w = d.textlength(word, font=f) + 14
    d.rectangle((x - 1, y + 11, x + 1, y + 26), fill=(120, 228, 232, 230)); d.rectangle((x - w / 2, y - 10, x + w / 2, y + 10), fill=(232, 224, 204, 255), outline=(58, 50, 38, 255))
    d.rectangle((x - w / 2, y + 9, x + w / 2, y + 12), fill=(120, 228, 232, 255)); d.text((x, y), word, font=f, fill=(18, 22, 31, 255), anchor='mm'); im.alpha_composite(L)
def caption(im, a, b):
    L = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(L)
    d.rectangle((0, 664, 1280, 720), fill=(4, 8, 12, 220)); f1 = ImageFont.truetype(FB, 15); f2 = ImageFont.truetype(FB, 12)
    d.text((640, 682), a, font=f1, fill=(232, 226, 208, 255), anchor='mm'); d.text((640, 704), b, font=f2, fill=(120, 228, 232, 255), anchor='mm')
    d.text((24, 20), 'PREVIEW  ·  not in the game', font=f2, fill=(232, 170, 90, 255)); im.alpha_composite(L)
def lanes(im, o, targets, half=26, col=(232, 226, 208), a=60):
    L = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(L)
    for t in targets:
        ang = math.atan2(t[1] - o[1], t[0] - o[0]); ux, uy = math.cos(ang), math.sin(ang); nx, ny = -uy, ux; ln = math.hypot(t[0] - o[0], t[1] - o[1]) + 60
        P = [(o[0] + nx * half, o[1] + ny * half), (o[0] + ux * ln + nx * half, o[1] + uy * ln + ny * half), (o[0] + ux * ln - nx * half, o[1] + uy * ln - ny * half), (o[0] - nx * half, o[1] - ny * half)]
        d.polygon(P, fill=col + (a,), outline=col + (150,))
    im.alpha_composite(L)
def flying(im, pts, rnd):
    L = Image.new('RGBA', im.size, (0, 0, 0, 0))
    for (x, y) in pts:
        e = Image.new('RGBA', (30, 20), (0, 0, 0, 0)); de = ImageDraw.Draw(e); de.rectangle((1, 1, 28, 18), fill=rnd.choice([(226, 220, 200, 255), (186, 154, 112, 255), (130, 158, 178, 255)]), outline=(70, 60, 50, 255))
        de.line((1, 1, 15, 11, 28, 1), fill=(90, 80, 66, 255), width=1); e = e.rotate(rnd.uniform(-40, 40), expand=True, resample=Image.BICUBIC)
        L.alpha_composite(e, (int(x - e.width / 2), int(y - e.height / 2)))
    im.alpha_composite(L)
rnd = random.Random(4)
full = base('full'); empty = base('empty')
# 1. phase 1 — INBOX IS FULL: volleys of unopened mail down three lanes; Noor at the door end
im = full.copy(); O = (731, 330)
lanes(im, O, [(300, 610), (470, 640), (640, 650)])
flying(im, [(O[0] + (t[0] - O[0]) * k, O[1] + (t[1] - O[1]) * k) for t in [(300, 610), (470, 640), (640, 650)] for k in (0.35, 0.55, 0.75)], rnd)
noor(im, 470, 600); card(im, 905, 250, ['INBOX', 'IS', 'FULL'], name='THE INBOX')
card(im, 220, 330, ['BIN', 'IS', 'EMPTY'], name='SHRED BIN')
caption(im, 'PHASE 1  ·  INBOX IS FULL', 'It throws what you never opened. Take EMPTY from the shred bin; write it over FULL.')
im.convert('RGB').save(OD + '/inbox_01_phase1_full.png')
# 2. phase 2 — SENDER IS UNKNOWN: the trays shake out Reply-All and Unread minions; Noor carries PAPA from the last envelope
im = full.copy()
MR = '/workspace/repos/prompt-injection/game/public/assets/mailroom/'
# minions shaken out of the pile: a Reply-All copy stack (mr_ra frame 0, drawn at 0.5) and the Unread Badge (mr_ub frame 6 = stage 2, at 1.0)
ra = Image.open(MR + 'mr_ra.png').convert('RGBA').crop((0, 0, 364, 406)).resize((182, 203), Image.LANCZOS)
ub = Image.open(MR + 'mr_ub.png').convert('RGBA').crop((6 * 301, 0, 7 * 301, 359))
for spr, (fx, fy), (sc, ox, oy) in [(ra, (800, 520), (0.8, 0.544, 0.5734)), (ub, (905, 585), (0.8, 0.3289, 0.7886))]:
    t = spr.resize((int(spr.width * sc), int(spr.height * sc)), Image.LANCZOS)
    sd = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(sd).ellipse((fx - 40, fy - 8, fx + 40, fy + 8), fill=(0, 0, 0, 100)); im.alpha_composite(sd.filter(ImageFilter.GaussianBlur(4)))
    im.alpha_composite(t, (int(fx - ox * t.width), int(fy - oy * t.height)))
L = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(L)
for (x, y) in [(640, 600), (720, 565)]: d.rectangle((x - 30, y - 14, x + 30, y + 14), outline=(224, 70, 60, 230), width=3, fill=(224, 70, 60, 40))
im.alpha_composite(L)
flying(im, [(700, 480), (745, 500), (690, 520)], rnd)
noor(im, 380, 560, row=2); slip(im, 334, 420, 'PAPA'); card(im, 905, 250, ['SENDER', 'IS', 'UNKNOWN'], name='THE INBOX')
caption(im, 'PHASE 2  ·  SENDER IS UNKNOWN', 'The pile fights back with its own mail. The name it hides is on the envelope you kept.')
im.convert('RGB').save(OD + '/inbox_02_phase2_sender.png')
# 3. phase 3 — MESSAGE IS UNREAD -> READ: the emptied trays, one letter left under its own light
im = empty.copy(); noor(im, 640, 560, row=4); card(im, 905, 250, ['MESSAGE', 'IS', 'READ'], hl=(200, 246, 236, 255), name='THE LAST LETTER')
caption(im, 'PHASE 3  ·  MESSAGE IS UNREAD  →  READ', 'No attacks left: only the last letter. Write READ, and Noor finally reads it.')
im.convert('RGB').save(OD + '/inbox_03_phase3_read.png')
print('INBOX STILLS', OD)
