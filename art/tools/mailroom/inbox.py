# Level 2 boss room: THE INBOX (behind the Outbox reader gate). Plates for the game, same pipeline as rooms3.py (its preamble,
# helpers, materials and the game's sprite camera; rendered at 2x, graded and cut by post_mailroom.py).
# STATE=base (phase 1: INBOX IS FULL, heaped trays and the spill) | open (phases 2-3: emptied trays, the last letter)
#        | read (the phase 3 reading beat: emptied, warm lamp by a bench) | mid (the emptied room without the spot, for the fade)
# usage: run_inbox.sh (SAMPLES=64 SS=2 STATE=... blender -b -P art/tools/mailroom/inbox.py)
import os, math, random
from mathutils import Vector, Matrix
os.environ['ROOM'] = 'inbox'
STATE = os.environ.get('STATE', 'base')
src = open('/workspace/repos/prompt-injection/art/tools/mailroom/rooms3.py').read()
head, tail = src.split("cd = bpy.data.cameras.new('cam')")
exec(head)
ROOM = 'inbox'
random.seed(7)
YB = 2.3; X0, X1 = -4.2, 4.2
box('floor', (0, -0.8, -0.15), (X1 - X0, 6.8, 0.3), concrete, bevel=0.01)
wall_back(YB, X0, X1, h=2.2, m=concreteD); side_walls(X0, X1, YB, h=2.2)
door(-3.4, YB, True, 'OUTBOX')
# the Inbox: three wire trays, stacked, wider than a desk, on steel posts
IX, IY = 0.6, 1.25; TW, TD = 2.6, 0.9
wire = mat('wire', (150, 158, 160), 0.35, 0.85)
for z in (0.32, 0.8, 1.28):
    box('tray', (IX, IY, z), (TW, TD, 0.03), wire, bevel=0.006)
    for sy in (-1, 1): box('tlip', (IX, IY + sy * TD / 2, z + 0.06), (TW, 0.02, 0.12), wire)
    for sx in (-1, 1): box('tlip', (IX + sx * TW / 2, IY, z + 0.06), (0.02, TD, 0.12), wire)
for sx in (-1, 1):
    for sy in (-1, 1): box('tpost', (IX + sx * (TW / 2 - 0.02), IY + sy * (TD / 2 - 0.02), 0.72), (0.04, 0.04, 1.44), steelD)
ENV = [paper, kraft, paper, kraft2, blue_env, paper]
def env(x, y, z, rz=None, rx=0.0, m=None):
    box('env', (x, y, z), (0.3, 0.2, 0.012), m or random.choice(ENV), (rx, random.uniform(-0.25, 0.25), rz if rz is not None else random.uniform(-0.6, 0.6)), 0.002)
def blocked(x, y, z):
    # keep the chute's mouth and the letters coming out of it clear of the heap (base state)
    return STATE == 'base' and abs(x - SX) < 0.42 and y < 0.98 and z > 0.8

# ---------------------------------------------------------------- the feed chute
# A square brass mail chute comes out of a framed hatch in the back wall, runs across the wall to the right, turns forward
# through an elbow and ends in an open rectangular mouth over the top tray, tipped down at it. All of it is in frame.
feedIn = mat('feedIn', (30, 25, 19), 0.95)
brassD = mat('brassD', (150, 112, 56), 0.38, 0.85)
hatchIn = mat('hatchIn', (5, 5, 6), 0.95)
CW, CH, WT = 0.50, 0.34, 0.022
def frame_of(u):
    # local axes: X across the duct (level), Y along it, Z = X cross Y
    if abs(u.x) > 0.999: X = Vector((0, 1, 0))
    else: X = Vector((1, 0, 0))
    Z = X.cross(u).normalized()
    if Z.z < 0 and abs(u.z) < 0.999: Z = -Z
    X = u.cross(Z).normalized()
    return X, Z
def duct(name, pts, w=CW, h=CH, lip_end=False):
    # a hollow rectangular duct along a polyline (pts: (x, y, z)), four walls, dark inside
    for i in range(len(pts) - 1):
        a, b = Vector(pts[i]), Vector(pts[i + 1]); d = b - a; u = d.normalized()
        side, up = frame_of(u)
        rot = Matrix((side, u, up)).transposed().to_euler()
        ext = WT * 1.2
        a2, b2 = a - u * (ext if i > 0 else 0), b + u * (ext if i < len(pts) - 2 else 0)
        c = (a2 + b2) / 2; Ln = (b2 - a2).length
        for s in (-1, 1):
            box(name, c + up * s * (h / 2 - WT / 2), (w, Ln, WT), brass, rot)
            box(name + '_in', c + up * s * (h / 2 - WT - 0.002), (w - 2 * WT, Ln, 0.004), feedIn, rot)
        for s in (-1, 1):
            box(name, c + side * s * (w / 2 - WT / 2), (WT, Ln, h - 2 * WT + 0.002), brass, rot)
            box(name + '_in', c + side * s * (w / 2 - WT - 0.002), (0.004, Ln, h - 2 * WT), feedIn, rot)
    if lip_end:   # a worn steel rim round the mouth
        a, b = Vector(pts[-2]), Vector(pts[-1]); u = (b - a).normalized(); side, up = frame_of(u)
        rot = Matrix((side, u, up)).transposed().to_euler(); c = b - u * 0.02
        for s in (-1, 1):
            box('mouth_lip', c + up * s * (h / 2 + 0.012), (w + 0.07, 0.045, 0.026), steel, rot)
            box('mouth_lip', c + side * s * (w / 2 + 0.012), (0.026, 0.045, h + 0.02), steel, rot)
HX = -2.75; HZ = 0.95; YW = YB - 0.02
# the hatch: a steel frame set into the wall, dark inside, a brass collar where the chute leaves it
box('hatch_in', (HX, YB - 0.004, HZ), (0.52, 0.01, 0.40), hatchIn)
for sx in (-1, 1): box('hatch_fr', (HX + sx * 0.29, YB - 0.03, HZ), (0.06, 0.05, 0.50), steelD, bevel=0.006)
for sz in (-1, 1): box('hatch_fr', (HX, YB - 0.03, HZ + sz * 0.23), (0.64, 0.05, 0.06), steelD, bevel=0.006)
box('hatch_collar', (HX + 0.2, YW - 0.16, HZ), (0.05, 0.1, CH + 0.07), steelD)
# the run across the wall, the elbow, and a short drop forward and down to the mouth, held above the top tray
YC = YW - 0.30; SX = -1.35   # the spout drops left of the heaped trays, clear of the pile
pts = [(HX + 0.18, YC, HZ), (SX, YC, HZ)]
R0 = 0.18; N = 6
for k in range(1, N + 1):
    a = math.pi / 2 * k / N
    pts.append((SX, YC - R0 * math.sin(a), HZ - R0 * (1 - math.cos(a))))
SLOPE = math.tan(math.radians(4))   # the spout runs forward and gently down
TIPD = math.radians(4)   # the mouth faces Noor
last = pts[-1]
mid = (SX, last[1] - 1.05, last[2] - 1.05 * SLOPE)
pts.append(mid)
LD = 0.12
pts.append((SX, mid[1] - 0.10 * math.cos(TIPD), mid[2] - 0.10 * math.sin(TIPD)))
duct('chute', pts, lip_end=True)
MOUTH = pts[-1]
# joint bands: steel straps round the wall run and the spout, so the duct reads as built sections
def band(name, c, along, w=CW + 0.03, h=CH + 0.03):
    side, up = frame_of(along); rot = Matrix((side, along, up)).transposed().to_euler()
    for s_ in (-1, 1):
        box(name, Vector(c) + up * s_ * (h / 2), (w, 0.035, 0.018), steelD, rot)
        box(name, Vector(c) + side * s_ * (w / 2), (0.018, 0.035, h), steelD, rot)
for bx in (-2.25, -1.75):
    band('chute_band', (bx, YC, HZ), Vector((1, 0, 0)))
_a, _b = Vector(pts[-3]), Vector(pts[-2]); _u = (_b - _a).normalized()
for t_ in (0.35, 0.72):
    band('spout_band', _a + (_b - _a) * t_, _u)
# brackets holding the wall run
for bx in (-1.05, 0.05):
    box('chute_br', (bx, YC, HZ - CH / 2 - 0.015), (0.04, CW * 0.9, 0.03), steelD)
    box('chute_br', (bx, YW - 0.02, HZ - CH / 2 - 0.12), (0.04, 0.04, 0.24), steelD)
print('MOUTH', tuple(round(v, 3) for v in MOUTH))

if STATE == 'base':
    for z in (0.35, 0.83, 1.31):
        for i in range(70):
            x_, y_, z_ = IX + random.uniform(-1.2, 1.2), IY + random.uniform(-0.38, 0.38), z + 0.02 + random.uniform(0, 0.22)
            if not blocked(x_, y_, z_): env(x_, y_, z_)
    for i in range(420):
        t = random.random() ** 0.7; x = IX + random.uniform(-1.6, 1.6) * (1.2 - 0.5 * t); y = IY - 0.45 - t * 1.9
        z = max(0.006, (1 - t) * 0.55 * random.random())
        if not blocked(x, y, z): env(x, y, z, rx=random.uniform(-0.3, 0.3))
    # mail coming out of the mouth: one envelope sliding out over the lip, one just dropped below it
    mx, my, mz = MOUTH
    box('out_env', (mx, my - 0.13, mz - 0.07), (0.30, 0.24, 0.012), paper, (math.radians(-72), 0.04, 0.10), 0.002)
    box('out_env2', (mx + 0.03, my - 0.20, mz - 0.24), (0.30, 0.20, 0.012), kraft, (math.radians(-15), 0.25, -0.35), 0.002)
else:
    for i in range(14): env(IX + random.uniform(-1.6, 1.6), IY - 0.6 - random.uniform(0, 1.6), 0.006)
    box('last', (IX, IY, 1.33), (0.34, 0.23, 0.014), mat('lastL', (240, 230, 205), 0.6, emit=0.6, emit_rgb=(255, 230, 190)), (0, 0, math.radians(-6)), 0.003)
    if STATE != 'mid': light('SPOT', (IX, IY - 0.4, 2.3), 60, (1.0, 0.82, 0.6), 0.15, (math.radians(-14), 0, 0), True, 34)
# the shred bin on the west wall (its card gives EMPTY): a steel cabinet with a feed slot and a brass plate
SB = (-2.55, YB - 0.3)
box('sb_body', (SB[0], SB[1], 0.4), (0.62, 0.42, 0.8), steelD, bevel=0.02); box('sb_top', (SB[0], SB[1], 0.81), (0.64, 0.44, 0.03), steel, bevel=0.008)
box('sb_slot', (SB[0], SB[1] - 0.05, 0.828), (0.42, 0.04, 0.006), dark); box('sb_led', (SB[0] + 0.22, SB[1] - 0.212, 0.7), (0.04, 0.006, 0.02), amberLed)
box('sb_plate', (SB[0], SB[1] - 0.212, 0.5), (0.3, 0.004, 0.12), brass, bevel=0.003)
# the unread counter on the wall, right of the trays (red while it counts); clear of the top-right HUD (x < 1120 px)
box('cnt', (IX + 1.95, YB - 0.05, 1.2), (1.1, 0.05, 0.22), mat('cntm', (40, 14, 14), 0.4, emit=0.8 if STATE == 'base' else 0.2, emit_rgb=(220, 60, 50)), bevel=0.01)
light('SUN', (0, 0, 5), 1.1, (0.40, 0.54, 0.74), 30, (math.radians(48), 0, math.radians(-20)), False)
light('AREA', (0, 0.0, 6), 70, (0.5, 0.65, 0.9), 7, (0, 0, 0), False)
if STATE == 'base': light('AREA', (IX + 1.1, YB - 0.6, 1.5), 22, (1.0, 0.25, 0.2), 1.6, (math.radians(-60), 0, 0), True)
light('AREA', (SB[0], SB[1] - 0.8, 1.6), 10, (0.85, 0.85, 0.9), 1.0, (0, 0, 0), True)
light('POINT', (-3.4, YB - 0.4, 0.6), 14, (1.0, 0.75, 0.5), 0.2)
light('AREA', (-0.6, YC - 1.3, 2.2), 16, (1.0, 0.86, 0.66), 1.2, (math.radians(40), 0, 0), True)   # picks out the chute's brass
exec("cd = bpy.data.cameras.new('cam')" + tail)
