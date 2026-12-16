
import re
src = open('/workspace/next-level/preview/v2/tools/hall2.py').read()
def cut(prefix):
    global src
    lines = src.split('\n'); n0 = len(lines)
    lines = [('# [trim] ' + l) if l.lstrip().startswith(prefix.strip()) and not l.startswith('def ') else l for l in lines]
    src = '\n'.join(lines)
def rep(a, b, cnt=1):
    global src
    assert a in src, a[:60]
    src = src.replace(a, b, cnt)
rep('OUT = os.environ.get("OUT", "/workspace/next-level/preview/v2/render/plate.png")', 'OUT = os.environ.get("OUT", "/workspace/repos/prompt-injection/art/render/mailroom/sorting/plate.png")')
# floor: drop the bay paint, the rug, the pallet, the grate (keep the runner aisle and the kerb chevrons)
rep("for by in (1.1, -1.5):\n    for sy in (-1, 1):\n        paint_line", "for by in ():\n    for sy in (-1, 1):\n        paint_line")
cut("paint_line(1.45"); 
for p in ["box('rug'", "box('rugin'", "for k, (w_, h_) in enumerate(((1.20", "    for sx in (-1, 1): box('rugl'", "    for sy in (-1, 1): box('rugl'", "for i in range(14):", "    for sx in (-1, 1): box('fringe'",
          "for i in range(7): box('pboard'", "for sx in (-0.42, 0, 0.42): box('prun'", "for i in range(9): box('grate'", "box('gratef'", "for i in range(9): box('grate2'"]:
    cut(p)
# pigeonholes: fewer things in them; one big readable code tag per column (bottom shelf only)
rep("        box('lab', (cx, YB - 0.302, z), (0.12, 0.004, 0.022), cream)\n        LABELS.append(dict(x=cx, y=YB - 0.3045, z=z, w=0.12, h=0.022, t='%s%d' % (letters[c], r_ + 1)))",
    "        if r_ == 0:\n            box('lab', (cx, YB - 0.302, rows_z[0] - 0.035), (0.20, 0.004, 0.065), cream)\n            LABELS.append(dict(x=cx, y=YB - 0.3045, z=rows_z[0] - 0.035, w=0.20, h=0.065, t=letters[c]))")
rep("if u < 0.40:   # envelopes", "if u < 0.24:   # envelopes"); rep("elif u < 0.52:   # a tied bundle", "elif u < 0.30:   # a tied bundle")
# wall clutter: no capsule, notice board, chart, conduits, junction boxes, vent
for p in ["cyl('capsule'", "for dx in (-0.18, 0.18): cyl('capcap'", "box('nb_frame'", "for k, (px_, pz_, pw, ph, pc) in enumerate(", "    box('note'", "box('ch_frame'", "LABELS.append(dict(x=-2.95", "cyl('conduitW'", "box('jbox'", "box('vent'", "for k in range(6): box('ventsl'"]:
    cut(p)
rep("t='OUTBOX', sign=2)", "t='DEAD LETTERS', sign=2)")
# props: one mail cart, nothing else on the floor
for p in ["sorting_frame(-3.55", "banker_lamp(-3.78", "mail_cart(3.55", "sack(3.95", "glb(FK + 'cardboardBoxClosed.glb'", "for (ex_, ey_, er, ec) in", "    box('floor_env'", "light('SPOT', (-3.78", "light('POINT', (-3.78", "pendant(PAL[0]"]:
    cut(p)
# pendant: a glowing opal skirt under a short enamel crown, a hot lip, the bulb showing below
rep("""    lathe('shade', [(0.30 * s, 0.0), (0.29 * s, 0.012 * s), (0.125 * s, 0.17 * s), (0.075 * s, 0.205 * s), (0.05 * s, 0.22 * s)], body, (0, 0, 0), 8, 0.007 * s, shadow=False, smooth=False)""",
"""    lathe('shade', [(0.30 * s, 0.0), (0.27 * s, 0.05 * s), (0.17 * s, 0.13 * s)], opal, (0, 0, 0), 16, 0.006 * s, shadow=False, smooth=True)
    lathe('crown', [(0.175 * s, 0.125 * s), (0.10 * s, 0.19 * s), (0.06 * s, 0.215 * s), (0.05 * s, 0.22 * s)], body, (0, 0, 0), 16, 0.007 * s, shadow=False, smooth=True)
    lathe('lip', [(0.305 * s, -0.006 * s), (0.300 * s, 0.012 * s)], lipglow, (0, 0, 0), 16, 0.004 * s, shadow=False)""")
rep("    lathe('band', [(0.305 * s, -0.014 * s), (0.305 * s, 0.022 * s)], brass, (0, 0, 0), 8, 0.006 * s, shadow=False)", "    lathe('band', [(0.178 * s, 0.118 * s), (0.178 * s, 0.138 * s)], brass, (0, 0, 0), 16, 0.005 * s, shadow=False)")
rep("    lathe('cap', [(0.05 * s, 0.215 * s), (0.056 * s, 0.24 * s), (0.04 * s, 0.27 * s)], brass, (0, 0, 0), 8, 0.006, shadow=False)", "    lathe('cap', [(0.05 * s, 0.215 * s), (0.056 * s, 0.24 * s), (0.04 * s, 0.27 * s)], brass, (0, 0, 0), 16, 0.006, shadow=False)")
rep("sphere('bulb', (0, 0, 0.06 * s), (0.045 * s, 0.045 * s, 0.055 * s), bulb, 16)", "sphere('bulb', (0, 0, -0.012 * s), (0.05 * s, 0.05 * s, 0.06 * s), bulb, 16)")
rep("ledM = mat('ledM'", "opal = mat('opal', (240, 196, 140), 0.35, emit=2.1, emit_rgb=(255, 178, 104)); lipglow = mat('lipglow', (255, 220, 170), 0.4, emit=9.0, emit_rgb=(255, 206, 150))\nledM = mat('ledM'")
open('/workspace/repos/prompt-injection/art/tools/mailroom/hall3.py', 'w').write(src)
print(src.count('# [trim]'))
