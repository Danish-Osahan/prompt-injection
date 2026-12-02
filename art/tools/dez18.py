# GB-8 preview (art-v18): two concepts for a taller, more refined Dez to sit beside the Keeper. PREVIEW ONLY, not wired into the game.
# Same camera, desk, lights and crop as archive13.py's Dez (so a render drops onto the game's Dez rig unchanged), but the figure is
# original procedural modelling from bevelled primitives (no Kenney mini character, no textures, no third-party assets).
#   A  "night-shift records clerk": tall, slumped shoulders, mustard-olive knit cardigan over a teal shirt, coral lanyard, mug
#   B  "senior archivist": gaunt and taller, a long grey-green cardigan-coat to the knee, rolled sleeves, grey at the temples, a pencil
# usage: blender -b --python dez18.py -- OUTDIR A_asleep,A_awake,B_asleep,B_awake [samples]
import bpy, math, sys, os, json
argv = sys.argv[sys.argv.index('--') + 1:]
OUTDIR = argv[0]; D18 = argv[1].split(','); SMP = argv[2] if len(argv) > 2 else '48'
sys.argv = [sys.argv[0], '--', OUTDIR, 'x', SMP]
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'archive13.py')).read()
exec(compile(_src[:_src.index('# ------------------------------------------------------------------ Dez')], 'archive13_helpers', 'exec'))
def V(*a): return Vector(a[0] if len(a) == 1 else a)
DZS18 = 1.12; FILL = 1.1
def orient(o, v):
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = V(v).normalized().to_track_quat('Z', 'Y')
def bar(p0, p1, th, m, parent=None, bevel=0.008, th2=None):
    p0, p1 = V(p0), V(p1); L = (p1 - p0).length; o = box('bar', (0, 0, 0), (th, th2 or th, L), m, parent=parent, bevel=bevel)
    o.location = (p0 + p1) / 2; orient(o, p1 - p0); return o
def bx(loc, size, m, par, rot=(0, 0, 0), bevel=0.008): return box('p', loc, size, m, rot, par, bevel)

def mats(v):
    A = v == 'A'
    m = {}
    m['skin'] = mat('skin', (150, 98, 68), 0.6); m['skin2'] = mat('skin2', (126, 80, 56), 0.65)
    m['hair'] = mat('hair', (28, 24, 24) if A else (122, 120, 118), 0.8)
    m['shirt'] = mat('shirt', (66, 112, 112) if A else (206, 200, 184), 0.7)
    m['card'] = mat('card', (88, 108, 62) if A else (92, 100, 90), 0.85)           # cardigan: A mustard-olive, B grey-green
    m['card'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*L3((150, 128, 60) if A else (96, 106, 96)), 1)
    m['rib'] = mat('rib', (108, 90, 42) if A else (66, 74, 68), 0.95)               # darker knit ribbing at hem, cuffs, collar
    m['pants'] = mat('pants', (46, 48, 54), 0.8); m['shoe'] = mat('shoe', (62, 40, 28), 0.5)
    m['lany'] = mat('lany', (196, 92, 80), 0.6); m['clip'] = mat('clip', (150, 150, 146), 0.35, 0.8)
    m['frame'] = mat('frame', (36, 34, 32), 0.4, 0.6); m['lens'] = mat('lens', (150, 190, 200), 0.1, 0.0, 0.25, (140, 200, 210))
    m['mug'] = mat('mug', (214, 206, 188), 0.4); m['pencil'] = mat('pencil', (214, 160, 60), 0.5)
    m['chair'] = mat('chair', (52, 56, 62), 0.55, 0.3); m['key'] = mat('key', (184, 146, 78), 0.32, 0.85)
    return m

def hand(par, p, dirv, m, s=1.0, mug=None):
    """a hand at p (parent space) pointing along dirv: palm block, four finger blocks in two segments, a thumb"""
    palm = bx(p, (0.046 * s, 0.030 * s, 0.050 * s), m['skin'], par, bevel=0.007); orient(palm, dirv)
    f = V(dirv).normalized(); side = f.cross(V(0, 0, 1)); side = side.normalized() if side.length > 0.01 else V(1, 0, 0)
    for k in range(4):
        base = V(p) + f * 0.030 * s + side * ((k - 1.5) * 0.0105 * s)
        mid = base + f * 0.026 * s - V(0, 0, 0.004 * s)
        tip = mid + f * 0.022 * s - V(0, 0, 0.010 * s)
        bar(base, mid, 0.0095 * s, m['skin'], par, 0.003); bar(mid, tip, 0.0088 * s, m['skin'], par, 0.003)
    th = V(p) + f * 0.012 * s - side * 0.027 * s; bar(th, th + f * 0.030 * s - side * 0.006 * s, 0.011 * s, m['skin'], par, 0.003)

def head(par, c, m, v, yaw=0.0, tilt=(0, 0, 0), face=True):
    """c = head centre (parent space); faces -y. A bevelled skull block, hair cap, ears, nose, rectangular glasses (no rings)."""
    A = v == 'A'
    hd = empty('head', c, par, (R(tilt[0]), R(tilt[1]), R(yaw + tilt[2])))
    bx((0, 0, 0), (0.108, 0.118, 0.132), m['skin'], hd, bevel=0.02)
    bx((0, 0.004, 0.036), (0.114, 0.124, 0.070), m['hair'], hd, bevel=0.022)                    # hair cap
    bx((0, 0.050, 0.004), (0.112, 0.030, 0.110), m['hair'], hd, bevel=0.012)                     # back of the head
    if A: bx((0, 0.0, 0.070), (0.092, 0.100, 0.030), m['hair'], hd, bevel=0.012)                 # a little fall of hair on top
    else:
        for sx in (-1, 1): bx((sx * 0.054, 0.000, 0.012), (0.012, 0.070, 0.050), m['hair'], hd, bevel=0.004)   # grey temples
    for sx in (-1, 1): bx((sx * 0.059, 0.006, -0.004), (0.010, 0.026, 0.040), m['skin2'], hd, bevel=0.004)   # ears
    if face:
        bx((0, -0.062, -0.012), (0.022, 0.026, 0.040), m['skin2'], hd, bevel=0.006)               # nose
        for sx in (-1, 1):
            bx((sx * 0.027, -0.060, 0.014), (0.036, 0.006, 0.026), m['frame'], hd, bevel=0.003)   # frame (rectangular)
            bx((sx * 0.027, -0.0635, 0.014), (0.028, 0.003, 0.018), m['lens'], hd, bevel=0.002)
        bx((0, -0.060, 0.016), (0.014, 0.006, 0.006), m['frame'], hd, bevel=0.002)                # bridge
        bx((0, -0.060, -0.040), (0.030, 0.008, 0.007), m['skin2'], hd, bevel=0.003)                # mouth line
        bx((0, -0.060, -0.052), (0.040, 0.010, 0.020), m['hair'] if not A else m['skin2'], hd, bevel=0.005)  # B: stubble/beard shadow
    return hd

def figure_standing(v, loc, rotz, reach=(1, 0, 0)):
    """awake: stands on the floor, facing the camera (-y) turned by rotz, right arm out toward the winch, the other hand in a pocket / mug."""
    A = v == 'A'; m = mats(v)
    root = empty('dez_' + v, loc, None, (0, 0, R(rotz)))
    S = 1.0 if A else 1.07                      # B stands taller
    HZ = 0.30 * S                               # hip height
    slump = 13 if A else 24
    # legs and shoes
    for sx in (-1, 1):
        hip = V((sx * 0.050, 0.0, HZ)); knee = V((sx * 0.052, -0.012, HZ * 0.52)); ank = V((sx * 0.054, 0.004, 0.030))
        bar(hip, knee, 0.066, m['pants'], root, 0.012); bar(knee, ank, 0.056, m['pants'], root, 0.010)
        bx((sx * 0.054, -0.030, 0.016), (0.060, 0.125, 0.034), m['shoe'], root, bevel=0.012)
    # torso frame leans forward from the hips (toward the camera)
    tf = empty('torso', (0, 0, HZ), root, (R(slump), 0, 0))
    TH = 0.235 * S
    bx((0, 0, TH * 0.5), (0.168, 0.100, TH), m['shirt'], tf, bevel=0.016)                                # shirt
    bx((0, -0.004, 0.012), (0.176, 0.106, 0.030), m['pants'], tf, bevel=0.01)                            # belt line
    hem = HZ * 0.10 if A else -0.205                                                                     # cardigan hem: hip (A) or knee (B coat)
    for sx in (-1, 1):                                                                                  # open-front cardigan panels
        top = TH + 0.004; bot = hem
        bx((sx * 0.066, -0.004, (top + bot) / 2), (0.060, 0.112, top - bot), m['card'], tf, bevel=0.014)
        bx((sx * 0.066, -0.0585, bot + 0.012), (0.062, 0.010, 0.026), m['rib'], tf, bevel=0.004)         # ribbed hem band
        bx((sx * 0.064, -0.060, TH * 0.28), (0.044, 0.012, 0.050), m['rib'], tf, bevel=0.004)            # patch pocket
        bx((sx * 0.052, -0.056, TH * 0.72), (0.030, 0.012, 0.190 * S), m['rib'], tf, (0, 0, R(sx * 3)), 0.004)   # front placket band
    bx((0, 0.050, (TH + hem) / 2), (0.178, 0.026, TH - hem), m['card'], tf, bevel=0.014)                  # cardigan back
    # lanyard: strap over the shoulders down to a clip at the chest (the game draws the card itself)
    for sx in (-1, 1): bar((sx * 0.030, -0.040, TH + 0.006), (sx * 0.006, -0.066, TH * 0.46), 0.011, m['lany'], tf, 0.003, 0.004)
    bx((0, -0.068, TH * 0.44), (0.020, 0.008, 0.026), m['clip'], tf, bevel=0.003)
    # shoulders slumped forward and low, arms
    shz = TH - 0.014
    for sx in (-1, 1):
        bx((sx * 0.092, -0.006, shz), (0.062, 0.082, 0.072), m['card'], tf, bevel=0.022)               # rounded shoulder
    # head forward of the shoulders, chin down
    neck = bar((0, -0.012, TH - 0.002), (0, -0.040, TH + 0.058), 0.052, m['skin2'], tf, 0.008)
    bx((0, -0.030, TH + 0.020), (0.090, 0.070, 0.026), m['shirt'], tf, bevel=0.01)                     # collar
    head(tf, (0, -0.042, TH + 0.112 * (1.0 if A else 1.0)), m, v, yaw=(-10), tilt=(12 if A else 20, 0, 0))
    # right arm (screen-left in the image is the character's right): out toward the winch
    sR = V((0.092, -0.016, shz)); eR = V((0.168, -0.080, shz - 0.100)); wR = V((0.262, -0.176, shz - 0.115))
    bar(sR, eR, 0.062, m['card'], tf, 0.016)
    if A: bar(eR, wR, 0.056, m['card'], tf, 0.014)
    else: mid = eR + (wR - eR) * 0.45; bar(eR, mid, 0.058, m['card'], tf, 0.014); bar(mid, wR, 0.046, m['skin'], tf, 0.010); bx(tuple(mid), (0.062, 0.062, 0.026), m['rib'], tf, bevel=0.006)   # B: sleeves rolled to the elbow-ish
    if A: bx(tuple(wR), (0.060, 0.060, 0.030), m['rib'], tf, bevel=0.006)                          # cuff
    hand(tf, tuple(wR + V(0.026, -0.018, -0.004)), (1, -0.55, -0.15), m)
    # left arm: hangs, hand holding a mug (A) / a pencil and folder edge (B)
    sL = V((-0.092, -0.016, shz)); eL = V((-0.112, -0.044, shz - 0.115)); wL = V((-0.092, -0.108, shz - 0.200))
    bar(sL, eL, 0.062, m['card'], tf, 0.016)
    if A: bar(eL, wL, 0.056, m['card'], tf, 0.014); bx(tuple(wL), (0.060, 0.060, 0.030), m['rib'], tf, bevel=0.006)
    else: midL = eL + (wL - eL) * 0.45; bar(eL, midL, 0.058, m['card'], tf, 0.014); bar(midL, wL, 0.046, m['skin'], tf, 0.010); bx(tuple(midL), (0.062, 0.062, 0.026), m['rib'], tf, bevel=0.006)
    hand(tf, tuple(wL + V(0.000, -0.026, -0.020)), (0.0, -1, -0.25), m, 0.95)
    if A:
        bx((-0.092, -0.150, shz - 0.222), (0.052, 0.052, 0.062), m['mug'], tf, bevel=0.010)
        bx((-0.060, -0.150, shz - 0.222), (0.014, 0.010, 0.036), m['mug'], tf, bevel=0.003)              # mug handle (square, no ring)
    else:
        bx((-0.092, -0.146, shz - 0.226), (0.110, 0.080, 0.012), mat('folder', (150, 128, 90), 0.8), tf, bevel=0.003)
        bar((0.060, -0.040, TH + 0.088), (0.052, -0.070, TH + 0.130), 0.008, m['pencil'], tf, 0.002)     # pencil behind the ear (B)
    return root, m

def figure_seated(v, loc):
    """asleep: folded forward over the desk, head down on crossed forearms, cardigan and lanyard hanging. World coordinates (root at the origin)."""
    A = v == 'A'; m = mats(v)
    root = empty('dez_' + v, (0, 0, 0), None, (0, 0, 0))
    S = 1.0 if A else 1.06
    cx, cy = 0.11, 0.56                              # the chair, behind the desk
    bx((cx, cy, 0.205), (0.20, 0.20, 0.030), m['chair'], root, bevel=0.01)
    bx((cx, cy + 0.115, 0.290), (0.19, 0.030, 0.150), m['chair'], root, (R(-8), 0, 0), 0.01)
    bar((cx, cy, 0.04), (cx, cy, 0.20), 0.030, m['clip'], root, 0.004)
    for k in range(5):
        a = R(90 + k * 72); bar((cx, cy, 0.035), (cx + math.cos(a) * 0.15, cy + math.sin(a) * 0.15, 0.025), 0.022, m['chair'], root, 0.004)
    for sx in (-1, 1):                               # thighs run forward under the desk
        x = cx + sx * 0.055
        bar((x, cy, 0.245), (x, cy - 0.22, 0.245), 0.070, m['pants'], root, 0.012)
        bar((x, cy - 0.22, 0.245), (x, cy - 0.25, 0.040), 0.058, m['pants'], root, 0.010)
        bx((x, cy - 0.28, 0.020), (0.060, 0.125, 0.034), m['shoe'], root, bevel=0.012)
    tf = empty('torso', (cx, cy - 0.02, 0.255), root, (R(64), 0, 0))     # hips at the seat, chest folded onto the desk edge
    TH = 0.235 * S
    bx((0, 0, TH * 0.5), (0.168, 0.100, TH), m['shirt'], tf, bevel=0.016)
    for sx in (-1, 1): bx((sx * 0.066, -0.004, TH * 0.5 - 0.02), (0.060, 0.112, TH - 0.01), m['card'], tf, bevel=0.014)
    bx((0, 0.050, TH * 0.5 - 0.02), (0.178, 0.026, TH - 0.01), m['card'], tf, bevel=0.014)
    for sx in (-1, 1): bx((sx * 0.066, -0.0585, -0.012), (0.062, 0.010, 0.026), m['rib'], tf, bevel=0.004)
    for sx in (-1, 1): bar((sx * 0.030, -0.040, TH + 0.006), (sx * 0.006, -0.066, TH * 0.46), 0.011, m['lany'], tf, 0.003, 0.004)
    bx((0, -0.068, TH * 0.44), (0.020, 0.008, 0.026), m['clip'], tf, bevel=0.003)
    shz = TH - 0.014
    for sx in (-1, 1): bx((sx * 0.092, -0.006, shz), (0.062, 0.082, 0.072), m['card'], tf, bevel=0.022)
    deskz = 0.40; hy = 0.03                          # forearms lie across the desk; the head rests on them
    for sx in (-1, 1):
        el = V((cx + sx * 0.15, 0.22, deskz + 0.025)); wr = V((cx - sx * 0.02, -0.02, deskz + 0.022))
        sh = V((cx + sx * 0.092, cy - 0.20, 0.40))
        bar(sh, el, 0.060, m['card'], root, 0.016)
        bar(el, wr, 0.058, m['card'], root, 0.014)
        bx(tuple(wr + V(0, 0.01, 0)), (0.060, 0.050, 0.034), m['rib'], root, bevel=0.006)
        hand(root, tuple(wr + V(-sx * 0.01, -0.040, 0.004)), (-sx * 0.3, -1, -0.05), m, 0.95)
    head(root, (cx + 0.02, 0.10, deskz + 0.076), m, v, yaw=58, tilt=(-48, 0, 0))
    if not A: bar((cx + 0.22, 0.04, deskz + 0.012), (cx + 0.34, 0.01, deskz + 0.016), 0.008, m['pencil'], root, 0.002)
    return root, m

def desk_set(parent_loc=(0, 0, 0)):
    # the same desk set as archive13.py (Kenney Furniture Kit, CC0): desk, monitor, warm desk lamp, a sticky note
    x, y = parent_loc[0], parent_loc[1]
    glb(FK + 'desk.glb', (x, y, 0), 0, centre=True)
    glb(FK + 'computerScreen.glb', (x - 0.27, y + 0.06, 0.384), R(215), centre=True)
    glb(FK + 'lampSquareTable.glb', (x + 0.27, y + 0.07, 0.384), 0, centre=True)
    note = mat('note', (232, 214, 120), 0.6); box('note', (x - 0.31, y + 0.02, 0.64), (0.07, 0.004, 0.06), note, (0, 0, R(-20)))
    return (x + 0.27, y + 0.07, 0.384 + 0.25)

def render_concept(v, kind):
    sc = reset()
    W, H = 320, 320
    cam = camera(sc, W, H, (0.05, 0.12, 0.30), ortho=max(W, H) / (PXU * DZS18))
    awake = kind == 'awake'
    bulb = desk_set((0, 0, 0))
    bpy.ops.mesh.primitive_plane_add(size=4, location=(0.2, 0.2, 0)); bpy.context.object.is_shadow_catcher = True
    archive_light(bulb, 9.0)
    light('SUN', (0, 0, 5), 1.2, (1.0, 0.80, 0.58), 8, (R(-30), R(-25), R(150)), False)
    light('SUN', (0, 0, 5), 1.1, (0.95, 0.82, 0.70), 20, (R(58), R(0), R(-18)), False)       # a soft warm key from the camera side so the face reads
    AWK = (0.70, -0.26, -24)
    if awake: root, m = figure_standing(v, (AWK[0], AWK[1], 0), AWK[2])
    else: root, m = figure_seated(v, (0, 0, 0))
    bpy.context.view_layer.update()
    meta = dict(w=W, h=H, desk_front=px(sc, cam, (0, 0, 0)), desk_top=px(sc, cam, (0, 0.18, 0.384)), bulb=px(sc, cam, bulb), feet=px(sc, cam, (AWK[0], AWK[1], 0)))
    save(sc, f'dez18_{v}_{kind}', meta)

for w in D18:
    v, kind = w.split('_'); render_concept(v, kind)
