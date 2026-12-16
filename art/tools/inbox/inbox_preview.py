# Inbox boss PREVIEW ONLY (docs/story/inbox-boss.md): a quick Blender still of the arena behind the Outbox reader gate, in the
# Mailroom's materials and the game's sprite camera (rooms3.py's preamble + camera). Not shipped; not loaded by the game.
# STATE=full|empty  OUT=<png>   usage: SAMPLES=32 SS=2 STATE=full OUT=/tmp/inbox_full.png blender -b -P art/tools/inbox/inbox_preview.py
import os, math, random
os.environ['ROOM'] = 'inbox'
STATE = os.environ.get('STATE', 'full')
src = open('/workspace/repos/prompt-injection/art/tools/mailroom/rooms3.py').read()
head, tail = src.split("cd = bpy.data.cameras.new('cam')")
exec(head)
random.seed(7)
YB = 2.3; X0, X1 = -4.2, 4.2
box('floor', (0, -0.8, -0.15), (X1 - X0, 6.8, 0.3), concrete, bevel=0.01)
wall_back(YB, X0, X1, h=2.2, m=concreteD); side_walls(X0, X1, YB, h=2.2)
door(-3.4, YB, True, 'OUTBOX')
# the Inbox: three wire trays, stacked, wider than a desk is long, on steel posts
IX, IY = 0.6, 1.25; TW, TD = 2.6, 0.9
wire = mat('wire', (150, 158, 160), 0.35, 0.85)
for k, z in enumerate((0.32, 0.8, 1.28)):
    box('tray', (IX, IY, z), (TW, TD, 0.03), wire, bevel=0.006)
    for sy in (-1, 1): box('tlip', (IX, IY + sy * TD / 2, z + 0.06), (TW, 0.02, 0.12), wire)
    for sx in (-1, 1): box('tlip', (IX + sx * TW / 2, IY, z + 0.06), (0.02, TD, 0.12), wire)
for sx in (-1, 1):
    for sy in (-1, 1): box('tpost', (IX + sx * (TW / 2 - 0.02), IY + sy * (TD / 2 - 0.02), 0.72), (0.04, 0.04, 1.44), steelD)
ENV = [paper, kraft, paper, kraft2, blue_env, paper]
def env(x, y, z, rz=None, rx=0.0, m=None):
    box('env', (x, y, z), (0.3, 0.2, 0.012), m or random.choice(ENV), (rx, random.uniform(-0.25, 0.25), rz if rz is not None else random.uniform(-0.6, 0.6)), 0.002)
if STATE == 'full':
    # every tray heaped, and a slope of unopened mail spilling to the floor toward Noor
    for z in (0.35, 0.83, 1.31):
        for i in range(70): env(IX + random.uniform(-1.2, 1.2), IY + random.uniform(-0.38, 0.38), z + 0.02 + random.uniform(0, 0.22))
    for i in range(420):
        t = random.random() ** 0.7; x = IX + random.uniform(-1.6, 1.6) * (1.2 - 0.5 * t); y = IY - 0.45 - t * 1.9
        z = max(0.006, (1 - t) * 0.55 * random.random()); env(x, y, z, rx=random.uniform(-0.3, 0.3))
    CNT = 'UNREAD  1,284'
else:
    # emptied: the trays are bare but one letter on the top tray, under its own light
    for i in range(14): env(IX + random.uniform(-1.6, 1.6), IY - 0.6 - random.uniform(0, 1.6), 0.006)
    box('last', (IX, IY, 1.33), (0.34, 0.23, 0.014), mat('lastL', (240, 230, 205), 0.6, emit=0.6, emit_rgb=(255, 230, 190)), (0, 0, math.radians(-6)), 0.003)
    light('SPOT', (IX, IY - 0.3, 2.3), 60, (1.0, 0.82, 0.6), 0.15, (math.radians(-12), 0, 0), True, 34)
    CNT = 'UNREAD  1'
# the feed: a big brass tube mouth over the trays, and the unread counter on the wall (red while it counts)
cyl('feed', (IX, IY - 0.1, 1.8), 0.26, 0.24, brass, 'z', verts=32); cyl('feed_lip', (IX, IY - 0.1, 1.67), 0.30, 0.04, steelD, 'z', verts=32)
box('cnt', (IX + 2.35, YB - 0.05, 1.2), (1.3, 0.05, 0.22), mat('cntm', (40, 14, 14), 0.4, emit=0.8 if STATE == 'full' else 0.2, emit_rgb=(220, 60, 50)), bevel=0.01)
LABELS.append(dict(x=IX + 2.35, y=YB - 0.085, z=1.2, w=1.2, h=0.14, t=CNT, sign=2))
# light: cold from above, red spill off the counter (full), warm from the Outbox door behind Noor
light('SUN', (0, 0, 5), 1.0, (0.40, 0.54, 0.74), 30, (math.radians(48), 0, math.radians(-20)), False)
light('AREA', (0, 0.0, 6), 60, (0.5, 0.65, 0.9), 7, (0, 0, 0), False)
if STATE == 'full': light('AREA', (IX + 1.2, YB - 0.6, 1.5), 22, (1.0, 0.25, 0.2), 1.6, (math.radians(-60), 0, 0), True)
light('POINT', (-3.4, YB - 0.4, 0.6), 14, (1.0, 0.75, 0.5), 0.2)
exec("cd = bpy.data.cameras.new('cam')" + tail)
