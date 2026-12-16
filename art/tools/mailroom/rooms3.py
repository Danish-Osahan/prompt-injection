# Mailroom M0: Stairwell landing, Dead Letter Office, Outbox hall plates. Same pipeline as hall3.py (the game's sprite camera:
# ortho 8.4 units across 1280 px, pitch 38 deg, yaw 0; rendered at 2x and cut to 1280x720 by post_rooms.py).
# ROOM=stairwell|deadletter|outbox   STATE=base|open (deadletter: the Outbox door shut / open)
import os, math, json
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in dir() else '/workspace/repos/prompt-injection/art/tools/mailroom'
HERE = '/workspace/repos/prompt-injection/art/tools/mailroom'
ROOM = os.environ.get('ROOM', 'stairwell'); STATE = os.environ.get('STATE', 'base')
src = open(HERE + '/hall3.py').read()
head = src.split('# ------------------------------------------------ floor + chute')[0]
pend = src.split('LAMPS = []')[1].split("pendant(2.3")[0]
exec(head)
LAMPS = []
exec(pend)
LABELS = []
concrete = mat('concrete', (92, 98, 102), 0.85, bump=0.35, scale=90); concreteD = mat('concreteD', (60, 66, 72), 0.9, bump=0.3, scale=90)
stairM = mat('stairM', (112, 118, 122), 0.8, bump=0.3, scale=120); nosing = mat('nosing', (150, 132, 70), 0.5, 0.6)
tubeLit = mat('tubeLit', (220, 240, 236), 0.4, emit=14.0, emit_rgb=(200, 236, 228)); fixture = mat('fixture', (60, 68, 74), 0.5, 0.5)
amberDead = mat('amberDead', (90, 60, 30), 0.5); termGlow = mat('termGlow', (150, 220, 210), 0.3, emit=3.0, emit_rgb=(130, 214, 205))
glassP = mat('glassP', (40, 60, 66), 0.08)
carpet = mat('carpet', (58, 30, 30), 0.95, bump=0.25, scale=220); carpetL = mat('carpetL', (120, 92, 64), 0.9)
doorM = mat('doorM', (54, 66, 74), 0.45, 0.4); teal = mat('tealg', (90, 200, 195), 0.5, emit=1.2, emit_rgb=(90, 200, 195))
def wall_back(yb, x0, x1, h=1.8, m=plaster):
    box('wall', ((x0 + x1) / 2, yb + 0.15, h / 2), (x1 - x0, 0.3, h), m)
    box('wain', ((x0 + x1) / 2, yb - 0.012, 0.16), (x1 - x0, 0.03, 0.32), wainM)
    box('wtrim', ((x0 + x1) / 2, yb - 0.02, 0.325), (x1 - x0, 0.04, 0.025), trim, bevel=0.005); box('skirt', ((x0 + x1) / 2, yb - 0.022, 0.025), (x1 - x0, 0.04, 0.05), steelD)
def door(cx, yb, glow, sign, shut=False):
    box('dframe_l', (cx - 0.36, yb - 0.02, 0.5), (0.07, 0.1, 1.0), steelD, bevel=0.01); box('dframe_r', (cx + 0.36, yb - 0.02, 0.5), (0.07, 0.1, 1.0), steelD, bevel=0.01)
    box('dframe_t', (cx, yb - 0.02, 1.0), (0.79, 0.1, 0.07), steelD, bevel=0.01); box('dhole', (cx, yb + 0.02, 0.48), (0.65, 0.04, 0.96), dark)
    if shut:
        box('dpanel', (cx, yb - 0.01, 0.48), (0.64, 0.03, 0.95), doorM, bevel=0.01); box('dwin', (cx, yb - 0.028, 0.72), (0.22, 0.006, 0.22), glassP)
        box('dbar', (cx, yb - 0.04, 0.46), (0.5, 0.03, 0.03), steel, bevel=0.006)
    elif glow: box('dglow', (cx, yb - 0.01, 0.48), (0.6, 0.01, 0.9), exitg)
    box('sign', (cx, yb - 0.045, 1.2), (0.92, 0.03, 0.2), mat('signm%d' % int(cx * 10), (28, 44, 50), 0.4, 0.2, emit=0.4 if glow else 0.0, emit_rgb=(90, 200, 195)), bevel=0.006)
    LABELS.append(dict(x=cx, y=yb - 0.062, z=1.2, w=0.84, h=0.12, t=sign, sign=2 if glow else 1))
def side_walls(x0, x1, yb, yf=-3.9, h=1.8):
    for sx, x in ((-1, x0), (1, x1)):
        box('side', (x + sx * 1.5, (yb + yf) / 2, h / 2), (3.0, yb - yf + 0.3, h), concreteD)

if ROOM == 'stairwell':
    YB = 2.2; X0, X1 = -2.8, 2.8
    box('floor', (0, -0.8, -0.15), (X1 - X0, 6.0, 0.3), concrete, bevel=0.01)
    wall_back(YB, X0, X1, m=concreteD); side_walls(X0, X1, YB)
    # the flight down from Floor 2: six steps climbing toward the back-left wall, a brass nosing on each, into a dark doorway
    for i in range(6):
        y = YB - 0.25 - i * 0.24; z = 0.72 - i * 0.12
        box('step', (-1.95, y, z / 2), (1.3, 0.24, z), stairM, bevel=0.006); box('nose', (-1.95, y - 0.115, z + 0.004), (1.3, 0.03, 0.012), nosing)
    box('stairhole', (-1.95, YB + 0.02, 1.2), (1.3, 0.04, 0.96), dark)
    for i in range(6): box('stringer', (-1.27, YB - 0.25 - i * 0.24, (0.72 - i * 0.12) / 2 + 0.03), (0.06, 0.24, 0.72 - i * 0.12 + 0.06), steelD)
    light('AREA', (-1.95, YB - 0.9, 1.6), 9, (0.9, 0.95, 1.0), 1.2, (0, 0, 0), True)
    # the one light: a bare tube on two chains over the landing
    box('fix', (0.35, 0.3, 1.32), (1.3, 0.12, 0.05), fixture, bevel=0.01); box('tube', (0.35, 0.3, 1.28), (1.2, 0.05, 0.04), tubeLit)
    for cx in (-0.2, 0.9): o = cyl('chain', (cx, 0.3, 1.32 + 3.0), 0.006, 6.0, ink, 'z', verts=6); o.visible_shadow = False
    light('AREA', (0.35, 0.3, 1.25), 32, (0.78, 0.95, 0.9), 2.2, (0, 0, 0), True)
    # a dead brass pneumatic tube along the wall, into a station with a cold amber lamp
    cyl('ptube', (0.4, YB - 0.1, 1.0), 0.05, 4.6, brass, 'x')
    box('station', (1.0, YB - 0.12, 0.66), (0.42, 0.18, 0.62), steelD, bevel=0.02); box('st_win', (1.0, YB - 0.215, 0.74), (0.26, 0.006, 0.2), glassP)
    box('st_lamp', (1.16, YB - 0.22, 0.46), (0.05, 0.01, 0.04), amberDead); cyl('st_drop', (1.0, YB - 0.12, 0.98), 0.055, 0.1, brass, 'z')
    door(2.0, YB, True, 'SORTING')
    LABELS.append(dict(x=-0.75, y=YB - 0.03, z=0.6, w=0.5, h=0.36, t='1', big=1))
    light('SUN', (0, 0, 5), 1.4, (0.40, 0.54, 0.74), 30, (math.radians(48), 0, math.radians(-20)), False)
    light('POINT', (2.0, YB - 0.3, 0.5), 6, (0.35, 0.85, 0.82), 0.1)
elif ROOM == 'deadletter':
    YB = 2.4; X0, X1 = -4.4, 4.4
    oakF = wood_mat('oakF', (58, 44, 34), (72, 54, 40), 0.6, 10, (1, 8, 1))
    box('floor', (0, -0.8, -0.15), (X1 - X0, 6.6, 0.3), oakF, bevel=0.01)
    wall_back(YB, X0, X1)
    # shelves of undelivered mail (two banks either side of the middle)
    for (c0, c1) in ((-2.9, -0.5), (0.5, 2.9)):
        for z in (0.3, 0.62, 0.94, 1.26): box('shelf', ((c0 + c1) / 2, YB - 0.16, z), (c1 - c0, 0.3, 0.025), walnut, bevel=0.004)
        for x in [c0 + i * 0.4 for i in range(int(round((c1 - c0) / 0.4)) + 1)]: box('sdiv', (x, YB - 0.16, 0.78), (0.025, 0.3, 0.98), walnut)
        box('sback', ((c0 + c1) / 2, YB - 0.01, 0.78), (c1 - c0, 0.02, 0.98), cubin)
        for z in (0.3, 0.62, 0.94):
            for i in range(int(round((c1 - c0) / 0.4))):
                if random.random() < 0.3: continue
                cx = c0 + 0.2 + i * 0.4
                for k in range(random.choice([3, 5, 7])): box('dl_env', (cx + random.uniform(-0.02, 0.02), YB - 0.17, z + 0.02 + k * 0.012), (0.3, 0.2, 0.011), random.choice([kraft, paper, kraft2, paper, blue_env]), (0, 0, random.uniform(-0.08, 0.08)), 0.002)
                box('dl_tie', (cx, YB - 0.17, z + 0.03), (0.012, 0.21, 0.05), twine)
    door(-3.6, YB, False, 'SORTING')
    door(3.6, YB, STATE == 'open', 'OUTBOX', shut=STATE != 'open')
    box('reader', (3.05, YB - 0.04, 0.62), (0.1, 0.06, 0.16), steelD, bevel=0.008); box('reader_led', (3.05, YB - 0.075, 0.67), (0.04, 0.01, 0.025), teal if STATE == 'open' else amberLed)
    # Noor's desk, cleared in August: a sealed box on it, the banker's lamp the only warm light
    DK = (1.0, -0.2)
    box('d_top', (DK[0], DK[1], 0.44), (1.3, 0.62, 0.045), oak, bevel=0.008)
    for sx in (-1, 1):
        box('d_ped', (DK[0] + sx * 0.5, DK[1], 0.21), (0.3, 0.56, 0.42), oak, bevel=0.006)
    glb(FK + 'cardboardBoxClosed.glb', (DK[0] - 0.12, DK[1] + 0.02, 0.465), math.radians(-6), 0.9)
    box('bl_base', (DK[0] + 0.45, DK[1] + 0.12, 0.475), (0.17, 0.11, 0.024), brass, bevel=0.008); box('bl_stem', (DK[0] + 0.45, DK[1] + 0.12, 0.57), (0.022, 0.022, 0.2), brass)
    box('bl_shade', (DK[0] + 0.45, DK[1] + 0.10, 0.70), (0.34, 0.15, 0.07), lampGreen, (math.radians(-8), 0, 0), 0.03); box('bl_cap', (DK[0] + 0.45, DK[1] + 0.14, 0.738), (0.34, 0.03, 0.018), brass, bevel=0.005)
    light('SPOT', (DK[0] + 0.45, DK[1] + 0.08, 0.66), 60, (1.0, 0.72, 0.42), 0.05, (0, 0, 0), True, 110)
    light('POINT', (DK[0] + 0.45, DK[1] + 0.08, 0.62), 10, (0.5, 0.9, 0.65), 0.05)
    # the Unread pile's spot (pallet, east of the desk) and the clerk's stamp table (west)
    for i in range(6): box('pboard', (2.55, -0.7 - 0.3 + i * 0.12, 0.125), (0.9, 0.095, 0.026), pine, (0, 0, math.radians(random.uniform(-0.4, 0.4))), 0.004)
    for sx in (-0.36, 0, 0.36): box('prun', (2.55 + sx, -0.7, 0.06), (0.1, 0.74, 0.1), pine, bevel=0.004)
    ST = (-2.3, -0.9)
    box('s_top', (ST[0], ST[1], 0.42), (1.0, 0.5, 0.04), oak, bevel=0.008)
    for sx in (-1, 1):
        for sy in (-1, 1): box('s_leg', (ST[0] + sx * 0.45, ST[1] + sy * 0.2, 0.2), (0.04, 0.04, 0.4), oak, bevel=0.004)
    box('s_rack', (ST[0] + 0.1, ST[1] + 0.1, 0.47), (0.44, 0.14, 0.06), walnut, bevel=0.006)
    for k in range(5): box('s_stamp', (ST[0] - 0.08 + k * 0.09, ST[1] + 0.1, 0.53), (0.04, 0.04, 0.08), oak, bevel=0.006); box('s_knob', (ST[0] - 0.08 + k * 0.09, ST[1] + 0.1, 0.585), (0.05, 0.05, 0.03), ink, bevel=0.01)
    box('s_pad', (ST[0] - 0.25, ST[1] - 0.08, 0.445), (0.16, 0.1, 0.014), mat('padm', (150, 40, 40), 0.6))
    light('SUN', (0, 0, 5), 1.0, (0.40, 0.54, 0.74), 30, (math.radians(48), 0, math.radians(-20)), False)
    light('AREA', (0, 0.3, 6), 46, (0.5, 0.65, 0.9), 6, (0, 0, 0), False)
    light('POINT', (-3.6, YB - 0.3, 0.5), 3, (0.35, 0.85, 0.82), 0.1)
    if STATE == 'open': light('POINT', (3.6, YB - 0.3, 0.5), 8, (0.35, 0.85, 0.82), 0.1)
elif ROOM == 'outbox':
    YB = 1.7; X0, X1 = -4.4, 4.4; YF = -3.9
    box('floor', (0, (YB + YF) / 2, -0.15), (X1 - X0, YB - YF, 0.3), floorM, bevel=0.01)
    wall_back(YB, X0, X1)
    box('runner', (-0.5, -0.45, 0.007), (6.6, 1.0, 0.014), carpet, bevel=0.004)
    for sy in (-1, 1): box('runnerL', (-0.5, -0.45 + sy * 0.42, 0.0155), (6.6, 0.03, 0.003), carpetL)
    door(-3.75, YB, False, 'DEAD LETTERS')
    # the end: a glass partition, the Outbox terminal behind it lighting the hall
    GX = 3.15
    box('g_frame', (GX, (YB + YF) / 2, 0.6), (0.06, YB - YF, 1.2), steelD)
    box('g_glass', (GX + 0.04, (YB + YF) / 2, 0.6), (0.01, YB - YF, 1.16), glassP)
    box('t_desk', (3.75, 0.55, 0.42), (0.8, 0.5, 0.04), oak, bevel=0.008)
    for sx in (-1, 1): box('t_leg', (3.75 + sx * 0.35, 0.55, 0.2), (0.04, 0.44, 0.4), steelD)
    box('t_mon', (3.75, 0.62, 0.72), (0.56, 0.05, 0.38), fixture, bevel=0.01); box('t_scr', (3.75, 0.592, 0.72), (0.5, 0.006, 0.32), termGlow)
    box('t_kb', (3.75, 0.38, 0.45), (0.4, 0.13, 0.02), fixture, bevel=0.004)
    light('AREA', (3.75, 0.3, 0.75), 55, (0.6, 0.95, 0.92), 0.5, (math.radians(70), 0, math.radians(90)), True)
    # the reader gate: two posts and a bar across the hall, the reader's amber LED
    RG = 2.35
    for y in (YB - 0.15, -2.9): box('gpost', (RG, y, 0.45), (0.1, 0.1, 0.9), steelD, bevel=0.01)
    box('gbar', (RG, (YB - 0.15 - 2.9) / 2, 0.62), (0.05, YB - 0.15 + 2.9, 0.05), steel, bevel=0.006)
    box('greader', (RG, -2.9, 0.95), (0.12, 0.1, 0.14), steelD, bevel=0.008); box('gled', (RG, -2.955, 0.98), (0.05, 0.01, 0.03), amberLed)
    # two dim pendants down the hall (the Sorting Hall's lamps, turned low)
    pendant(-2.2, -0.2, 1.08, 0.9, enamelB, 'ob_w', 260, 118)
    pendant(0.4, -0.2, 1.08, 0.9, enamelB, 'ob_e', 220, 118)
    light('SUN', (0, 0, 5), 0.9, (0.40, 0.54, 0.74), 30, (math.radians(48), 0, math.radians(-20)), False)
    light('AREA', (0, 0, 6), 22, (0.5, 0.65, 0.9), 6, (0, 0, 0), False)
    light('POINT', (-3.75, YB - 0.3, 0.5), 2, (0.35, 0.85, 0.82), 0.1)
cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = 8.4; cd.clip_end = 100
cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
t = R(90 - 38); cam.rotation_euler = (t, 0, 0); d = Vector((0, math.sin(t), -math.cos(t))); cam.location = Vector((0, CY, 0)) - d * 20
sc.render.resolution_x = 1280 * SS; sc.render.resolution_y = 720 * SS
OUT = os.environ.get('OUT', '/workspace/repos/prompt-injection/art/render/mailroom/%s/%s.png' % (ROOM, STATE))
os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump(dict(labels=LABELS, lamps=LAMPS), open(os.path.splitext(OUT)[0] + '_meta.json', 'w'))
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('ROOM DONE', ROOM, STATE)
