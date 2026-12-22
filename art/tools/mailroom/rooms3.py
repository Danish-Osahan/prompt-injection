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
def door(cx, yb, glow, sign, shut=False, side=False):
    box('dframe_l', (cx - 0.36, yb - 0.02, 0.5), (0.07, 0.1, 1.0), steelD, bevel=0.01); box('dframe_r', (cx + 0.36, yb - 0.02, 0.5), (0.07, 0.1, 1.0), steelD, bevel=0.01)
    box('dframe_t', (cx, yb - 0.02, 1.0), (0.79, 0.1, 0.07), steelD, bevel=0.01); box('dhole', (cx, yb + 0.02, 0.48), (0.65, 0.04, 0.96), dark)
    if shut:
        box('dpanel', (cx, yb - 0.01, 0.48), (0.64, 0.03, 0.95), doorM, bevel=0.01); box('dwin', (cx, yb - 0.028, 0.72), (0.22, 0.006, 0.22), glassP)
        box('dbar', (cx, yb - 0.04, 0.46), (0.5, 0.03, 0.03), steel, bevel=0.006)
    elif glow: box('dglow', (cx, yb - 0.01, 0.48), (0.6, 0.01, 0.9), exitg)
    # side=True: the sign hangs on the wall beside the door, lower down (keeps the top-right HUD corner clear)
    sx, sz, sw = (cx - 0.64, 0.9, 0.56) if side else (cx, 1.2, 0.92)
    box('sign', (sx, yb - 0.045, sz), (sw, 0.03, 0.2), mat('signm%d' % int(cx * 10), (28, 44, 50), 0.4, 0.2, emit=0.4 if glow else 0.0, emit_rgb=(90, 200, 195)), bevel=0.006)
    LABELS.append(dict(x=sx, y=yb - 0.062, z=sz, w=sw - 0.08, h=0.12, t=sign, sign=2 if glow else 1))
def side_walls(x0, x1, yb, yf=-3.9, h=1.8):
    for sx, x in ((-1, x0), (1, x1)):
        box('side', (x + sx * 1.5, (yb + yf) / 2, h / 2), (3.0, yb - yf + 0.3, h), concreteD)

if ROOM == 'stairwell':
    YB = 2.2; X0, X1 = -2.8, 2.8
    box('floor', (0, -0.8, -0.15), (X1 - X0, 6.0, 0.3), concrete, bevel=0.01)
    wall_back(YB, X0, X1, m=concreteD); side_walls(X0, X1, YB)
    if os.environ.get('FILL'):
        # GB-12: the stairwell fills the 1280x720 frame: floor out past both side edges and down past the bottom edge,
        # the back wall carried on to both sides and up past the top edge, side walls moved out to the frame edges.
        for o in [o for o in bpy.data.objects if o.name.split('.')[0] in ('floor', 'side')]: bpy.data.objects.remove(o, do_unlink=True)
        box('floor', (0, -1.6, -0.15), (12.0, 9.0, 0.3), concrete, bevel=0.01)
        wall_back(YB, -6.0, X0, m=concreteD); wall_back(YB, X1, 6.0, m=concreteD)
        wall_back(YB, -6.0, 6.0, h=3.6, m=concreteD)
        side_walls(-4.35, 4.35, YB, yf=-7.0)
    # the flight down from Floor 2: six steps climbing toward the back-left wall, a brass nosing on each, into a dark doorway
    for i in range(6):
        y = YB - 0.25 - i * 0.24; z = 0.72 - i * 0.12
        box('step', (-1.95, y, z / 2), (1.3, 0.24, z), stairM, bevel=0.006); box('nose', (-1.95, y - 0.115, z + 0.004), (1.3, 0.03, 0.012), nosing)
    box('stairhole', (-1.95, YB + 0.02, 1.2), (1.3, 0.04, 0.96), dark)
    for i in range(6): box('stringer', (-1.27, YB - 0.25 - i * 0.24, (0.72 - i * 0.12) / 2 + 0.03), (0.06, 0.24, 0.72 - i * 0.12 + 0.06), steelD)
    light('AREA', (-1.95, YB - 0.9, 1.6), 5, (0.9, 0.95, 1.0), 1.2, (0, 0, 0), True)
    box('rail', (-1.22, YB - 0.85, 0.87), (0.035, 1.5, 0.035), brass, (math.radians(26.6), 0, 0), 0.01)   # a brass handrail down the flight
    for i in (0, 3, 5):
        yy = YB - 0.25 - i * 0.24; top = 0.72 - i * 0.12; rz = 0.87 + (yy - (YB - 0.85)) * 0.5
        box('rpost', (-1.22, yy, (top + rz) / 2), (0.025, 0.025, rz - top), steelD)
    # the old building mail chute: a brass-and-glass shaft down the wall from every floor above into its box (letters caught in it)
    CX = -0.95
    box('ch_back', (CX, YB - 0.05, 1.35), (0.2, 0.06, 1.0), brass, bevel=0.01); box('ch_glass', (CX, YB - 0.085, 1.35), (0.14, 0.006, 0.98), glassP)
    for k, zz in enumerate((1.05, 1.32, 1.62)): box('ch_letter', (CX + (k - 1) * 0.012, YB - 0.075, zz), (0.11, 0.004, 0.075), paper if k != 1 else kraft, (0, math.radians((k - 1) * 9), 0), 0.002)
    box('ch_box', (CX, YB - 0.1, 0.64), (0.36, 0.17, 0.36), brass, bevel=0.025); box('ch_slot', (CX, YB - 0.186, 0.74), (0.2, 0.004, 0.02), dark)
    box('ch_plate', (CX, YB - 0.188, 0.58), (0.2, 0.004, 0.11), mat('chplate', (196, 168, 96), 0.35, 0.8), bevel=0.003)
    # the light: one caged bulkhead lamp over the chute, warm, and a soft pool on the landing
    box('bh_base', (CX + 0.8, YB - 0.03, 1.5), (0.22, 0.06, 0.16), steelD, bevel=0.02)
    box('bh_glass', (CX + 0.8, YB - 0.08, 1.5), (0.16, 0.05, 0.11), mat('bhglow', (255, 214, 160), 0.3, emit=6.0, emit_rgb=(255, 200, 140)), bevel=0.02)
    for dz in (-0.04, 0.0, 0.04): box('bh_cage', (CX + 0.8, YB - 0.11, 1.5 + dz), (0.19, 0.008, 0.008), ink)
    light('SPOT', (CX + 0.8, YB - 0.2, 1.48), 170, (1.0, 0.74, 0.48), 0.12, (math.radians(-38), 0, 0), True, 100)
    light('AREA', (0.3, 0.1, 2.6), 26, (0.62, 0.78, 0.86), 3.0, (0, 0, 0), False)   # soft cool fill, no hard pool
    # a mail trolley left at the foot of the stairs: canvas sack, two parcels, the handle toward the door
    TX, TY = 0.35, 1.72
    box('tr_deck', (TX, TY, 0.13), (0.86, 0.46, 0.03), steelD, bevel=0.008)
    for sx in (-1, 1):
        for sy in (-1, 1): cyl('tr_wheel', (TX + sx * 0.34, TY + sy * 0.19, 0.055), 0.055, 0.03, ink, 'y', verts=16)
    for sy in (-1, 1): box('tr_handle', (TX + 0.43, TY + sy * 0.2, 0.42), (0.025, 0.025, 0.6), steel)
    box('tr_bar', (TX + 0.43, TY, 0.72), (0.025, 0.44, 0.025), steel)
    canvas = mat('canvas', (104, 96, 80), 0.95, bump=0.2, scale=160)
    box('tr_sack', (TX - 0.16, TY + 0.02, 0.3), (0.44, 0.38, 0.3), canvas, (0, 0, math.radians(4)), 0.08)
    box('tr_tie', (TX - 0.16, TY + 0.02, 0.46), (0.12, 0.12, 0.05), twine, bevel=0.02)
    box('tr_parcel', (TX + 0.2, TY - 0.04, 0.22), (0.26, 0.22, 0.15), kraft, (0, 0, math.radians(-8)), 0.01)
    box('tr_parcel2', (TX + 0.18, TY - 0.02, 0.35), (0.18, 0.15, 0.1), kraft2, (0, 0, math.radians(10)), 0.01)
    box('tr_twine', (TX + 0.2, TY - 0.04, 0.297), (0.27, 0.012, 0.004), twine)
    # one letter on the landing, where it fell out of the sack
    box('lost', (-0.25, 0.15, 0.004), (0.22, 0.15, 0.004), paper, (0, 0, math.radians(17)), 0.001)
    # a worn painted lane from the stairs to the Sorting door (the only way on), and its arrow
    paintY = mat('paintY', (150, 128, 58), 0.85, bump=0.3, scale=200)
    for i in range(9): box('lane', (-1.05 + i * 0.32, 0.55, 0.003), (0.2, 0.05, 0.004), paintY)
    box('lane_up', (1.85, 1.1, 0.003), (0.05, 0.9, 0.004), paintY)
    for sx in (-1, 1): box('arrow', (1.85 + sx * 0.06, 1.62, 0.003), (0.05, 0.2, 0.004), paintY, (0, 0, math.radians(sx * 35)))
    # a worn rubber mat at the foot of the flight
    box('mat', (-1.95, 0.82, 0.006), (1.3, 0.5, 0.012), mat('rubber', (34, 36, 38), 0.95, bump=0.4, scale=200), bevel=0.004)
    # the dead pneumatic tube along the wall into its station (kept; the station's lamp still glows a little)
    cyl('ptube', (1.1, YB - 0.1, 1.0), 0.05, 3.2, brass, 'x'); cyl('ptube_up', (-0.5, YB - 0.1, 1.45), 0.05, 0.95, brass, 'z')
    cyl('ptube_elb', (-0.5, YB - 0.1, 1.0), 0.06, 0.12, brass, 'x')
    box('station', (1.0, YB - 0.12, 0.66), (0.42, 0.18, 0.62), steelD, bevel=0.02); box('st_win', (1.0, YB - 0.215, 0.74), (0.26, 0.006, 0.2), glassP)
    box('st_lamp', (1.16, YB - 0.22, 0.46), (0.05, 0.01, 0.04), mat('stamb', (200, 120, 40), 0.4, emit=2.5, emit_rgb=(255, 150, 50))); cyl('st_drop', (1.0, YB - 0.12, 0.98), 0.055, 0.1, brass, 'z')
    door(2.0, YB, True, 'SORTING')
    LABELS.append(dict(x=-0.4, y=YB - 0.03, z=0.62, w=0.5, h=0.36, t='1', big=1))
    light('SUN', (0, 0, 5), 1.1, (0.40, 0.54, 0.74), 30, (math.radians(48), 0, math.radians(-20)), False)
    light('POINT', (2.0, YB - 0.3, 0.5), 9, (0.35, 0.85, 0.82), 0.1)
elif ROOM == 'deadletter':
    YB = 2.4; X0, X1 = -4.4, 4.4
    oakF = wood_mat('oakF', (58, 44, 34), (72, 54, 40), 0.6, 10, (1, 8, 1))
    box('floor', (0, -0.8, -0.15), (X1 - X0, 6.6, 0.3), oakF, bevel=0.01)
    wall_back(YB, X0, X1)
    # shelves of undelivered mail (two banks either side of the middle)
    for (c0, c1) in ((-2.9, -0.5), (0.5, 2.5)):   # the east bank stops short of the OUTBOX sign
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
    door(3.6, YB, STATE == 'open', 'OUTBOX', shut=STATE != 'open', side=True)
    box('reader', (3.12, YB - 0.04, 0.5), (0.1, 0.06, 0.16), steelD, bevel=0.008); box('reader_led', (3.12, YB - 0.075, 0.55), (0.04, 0.01, 0.025), teal if STATE == 'open' else amberLed)
    # Noor's desk, cleared in August: a sealed box on it, the banker's lamp the only warm light
    DK = (1.0, -0.2)
    box('d_top', (DK[0], DK[1], 0.44), (1.3, 0.62, 0.045), oak, bevel=0.008)
    for sx in (-1, 1):
        box('d_ped', (DK[0] + sx * 0.5, DK[1], 0.21), (0.3, 0.56, 0.42), oak, bevel=0.006)
    glb(FK + 'cardboardBoxClosed.glb', (DK[0] - 0.12, DK[1] + 0.02, 0.465), math.radians(-6), 0.9)
    box('bl_base', (DK[0] + 0.45, DK[1] + 0.12, 0.475), (0.17, 0.11, 0.024), brass, bevel=0.008); box('bl_stem', (DK[0] + 0.45, DK[1] + 0.12, 0.57), (0.022, 0.022, 0.2), brass)
    box('bl_shade', (DK[0] + 0.45, DK[1] + 0.10, 0.70), (0.34, 0.15, 0.07), lampGreen, (math.radians(-8), 0, 0), 0.03); box('bl_cap', (DK[0] + 0.45, DK[1] + 0.14, 0.738), (0.34, 0.03, 0.018), brass, bevel=0.005)
    # the lamp: a broad, soft source under the shade (a small hot spot right over the desk burnt out to white)
    light('SPOT', (DK[0] + 0.45, DK[1] + 0.08, 0.64), 26, (1.0, 0.74, 0.46), 0.22, (0, 0, 0), True, 120)
    light('POINT', (DK[0] + 0.45, DK[1] + 0.08, 1.1), 18, (1.0, 0.78, 0.55), 0.5)
    light('POINT', (DK[0] + 0.45, DK[1] + 0.08, 0.62), 4, (0.5, 0.9, 0.65), 0.05)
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
    light('SUN', (0, 0, 5), 1.7, (0.42, 0.55, 0.74), 30, (math.radians(48), 0, math.radians(-20)), False)
    light('AREA', (0, 0.3, 6), 120, (0.55, 0.68, 0.9), 7, (0, 0, 0), False)
    # two shelf lamps: warm wash down the banks of dead letters, so the room reads without the desk lamp doing it all
    for lx in (-1.7, 1.7): light('AREA', (lx, YB - 0.9, 1.9), 34, (1.0, 0.82, 0.6), 1.6, (math.radians(30), 0, 0), True)
    light('AREA', (-2.3, -0.9, 1.6), 16, (0.85, 0.85, 0.9), 1.2, (0, 0, 0), True)   # over the stamp table
    light('POINT', (-3.6, YB - 0.3, 0.5), 5, (0.35, 0.85, 0.82), 0.1)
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
