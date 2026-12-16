# Level 2 boss room: THE INBOX (behind the Outbox reader gate). Plates for the game, same pipeline as rooms3.py (its preamble,
# helpers, materials and the game's sprite camera; rendered at 2x, graded and cut by post_mailroom.py).
# STATE=base (phase 1: INBOX IS FULL, heaped trays and the spill) | open (phases 2-3: emptied trays, the last letter)
# usage: run_inbox.sh (SAMPLES=64 SS=2 STATE=base|open blender -b -P art/tools/mailroom/inbox.py)
import os, math, random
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
# the feed: a brass chute out of the back wall, its open mouth tipped down at the trays (dark inside, a worn steel lip)
def tube(name, r, depth, loc, rot, m):
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=r, depth=depth, location=loc, rotation=rot, end_fill_type='NOTHING')
    o = bpy.context.object; o.name = name; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
TIP = math.radians(52)
dv = (0, -math.cos(TIP), -math.sin(TIP)); L = 0.62; mouth = (IX, IY - 0.05, 1.72)
ctr = tuple(mouth[i] - dv[i] * L / 2 for i in range(3))
rot = (math.radians(90) - TIP, 0, 0)
tube('feed', 0.24, L, ctr, rot, brass); tube('feed_in', 0.215, L - 0.02, ctr, rot, mat('feedIn', (8, 8, 10), 0.9))
tube('feed_lip', 0.255, 0.05, mouth, rot, steelD)
tube('feed_back', 0.24, 1.0, (IX, YB - 0.45, 2.0), (math.radians(90), 0, 0), brass)
if STATE == 'base':
    for z in (0.35, 0.83, 1.31):
        for i in range(70): env(IX + random.uniform(-1.2, 1.2), IY + random.uniform(-0.38, 0.38), z + 0.02 + random.uniform(0, 0.22))
    for i in range(420):
        t = random.random() ** 0.7; x = IX + random.uniform(-1.6, 1.6) * (1.2 - 0.5 * t); y = IY - 0.45 - t * 1.9
        z = max(0.006, (1 - t) * 0.55 * random.random()); env(x, y, z, rx=random.uniform(-0.3, 0.3))
    for k in range(3): env(IX + (k - 1) * 0.05, IY + 0.12 - k * 0.05, 1.66 - k * 0.12, rx=math.radians(40 + k * 20))
else:
    for i in range(14): env(IX + random.uniform(-1.6, 1.6), IY - 0.6 - random.uniform(0, 1.6), 0.006)
    box('last', (IX, IY, 1.33), (0.34, 0.23, 0.014), mat('lastL', (240, 230, 205), 0.6, emit=0.6, emit_rgb=(255, 230, 190)), (0, 0, math.radians(-6)), 0.003)
    light('SPOT', (IX, IY - 0.4, 2.3), 60, (1.0, 0.82, 0.6), 0.15, (math.radians(-14), 0, 0), True, 34)
# the shred bin on the west wall (its card gives EMPTY): a steel cabinet with a feed slot and a brass plate
SB = (-2.55, YB - 0.3)
box('sb_body', (SB[0], SB[1], 0.4), (0.62, 0.42, 0.8), steelD, bevel=0.02); box('sb_top', (SB[0], SB[1], 0.81), (0.64, 0.44, 0.03), steel, bevel=0.008)
box('sb_slot', (SB[0], SB[1] - 0.05, 0.828), (0.42, 0.04, 0.006), dark); box('sb_led', (SB[0] + 0.22, SB[1] - 0.212, 0.7), (0.04, 0.006, 0.02), amberLed)
box('sb_plate', (SB[0], SB[1] - 0.212, 0.5), (0.3, 0.004, 0.12), brass, bevel=0.003)
# the unread counter on the wall, right of the trays (red while it counts); clear of the top-right HUD (x < 1120 px)
box('cnt', (IX + 1.95, YB - 0.05, 1.2), (1.1, 0.05, 0.22), mat('cntm', (40, 14, 14), 0.4, emit=0.8 if STATE == 'base' else 0.2, emit_rgb=(220, 60, 50)), bevel=0.01)
# (the count itself is drawn by the game, mailroom.ts: it ticks with the fight)
light('SUN', (0, 0, 5), 1.1, (0.40, 0.54, 0.74), 30, (math.radians(48), 0, math.radians(-20)), False)
light('AREA', (0, 0.0, 6), 70, (0.5, 0.65, 0.9), 7, (0, 0, 0), False)
if STATE == 'base': light('AREA', (IX + 1.1, YB - 0.6, 1.5), 22, (1.0, 0.25, 0.2), 1.6, (math.radians(-60), 0, 0), True)
light('AREA', (SB[0], SB[1] - 0.8, 1.6), 10, (0.85, 0.85, 0.9), 1.0, (0, 0, 0), True)
light('POINT', (-3.4, YB - 0.4, 0.6), 14, (1.0, 0.75, 0.5), 0.2)
light('AREA', (IX - 0.9, IY - 1.2, 2.6), 9, (1.0, 0.86, 0.66), 0.6, (math.radians(30), 0, math.radians(-30)), True)   # picks out the feed's brass
exec("cd = bpy.data.cameras.new('cam')" + tail)
