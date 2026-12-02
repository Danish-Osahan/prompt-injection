# GB-6 (art-v17): the Archive Keeper, approved l16 design: Concept 1's drawer tower (stacked filing drawers on heron legs,
# hooked over the water, a long reaching arm) + Concept 2's lamp-face head (a shuttered iron lantern on a neck of index-tab
# blocks). Same pipeline as archive13.py: ortho 3/4 camera (38 deg pitch, yaw 0, 1280/8.4 px per unit at 1x, rendered 2x),
# primitives only (no third-party assets, no textures). The game draws the body once and swaps head poses on top of it:
#   body          the awake body + neck (no head), a warm lamp glow baked onto the drawers it looks over
#   head_NNN      the lantern head alone at yaw PSI (degrees; 0 faces the camera, +90 faces screen-left, 180 faces the wall),
#                 the body + neck as holdout so it cuts in correctly; all poses share one fixed crop
#   shut_K        the head at the sleep pose with the shutter closing (K = 1..4, pane dimming)
#   asleep        the whole Keeper asleep: folded low in the water (kept under the bridge's line), head bowed, shutter shut
# usage: blender -b --python keeper17.py -- OUTDIR body,heads,shut,asleep [samples]
import bpy, math, sys, os, json
argv = sys.argv[sys.argv.index('--') + 1:]
OUTDIR = argv[0]; K17_WHAT = argv[1].split(','); SMP = argv[2] if len(argv) > 2 else '48'
sys.argv = [sys.argv[0], '--', OUTDIR, 'x', SMP]
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'archive13.py')).read()
exec(compile(_src[:_src.index('# ------------------------------------------------------------------ Dez')], 'archive13_helpers', 'exec'))
FILL = 1.7
V = Vector
W, H = 620, 560                     # 1x canvas; the body's foot sits in it as in the l16 preview
CENTRE = (-0.50, 0, 1.55)
PSI_MIN, PSI_MAX, PSI_STEP = -81, 171, 3
SLEEP_PSI = 12                      # the pose it turns to before the shutter closes
HEAD_BOX = (124, 212, 152, 150)     # fixed head crop in 1x canvas px: x0, y0, w, h (all poses fit)
LEAN = 0.6

def mats():
    d = {}
    d['iron'] = mat('iron', (44, 42, 40), 0.42, 0.75)
    d['steel'] = mat('steel', (122, 114, 100), 0.45, 0.45); d['steel2'] = mat('steel2', (88, 82, 72), 0.5, 0.45)   # warm worn steel
    d['olive'] = mat('olive', (92, 96, 72), 0.55, 0.25); d['oak'] = mat('oak', (118, 82, 52), 0.55)                # an enamel cabinet, a card-catalogue drawer
    d['kraft'] = mat('kraft', (150, 128, 98), 0.85); d['kraft2'] = mat('kraft2', (124, 106, 84), 0.9); d['lab'] = mat('label', (220, 210, 186), 0.7)
    d['brass'] = mat('brass', (184, 146, 78), 0.32, 0.85); d['lany'] = mat('lany', (70, 92, 104), 0.6)
    d['rust'] = mat('rust', (96, 62, 44), 0.8, 0.3); d['sleeve'] = mat('sleeve', (62, 58, 52), 0.45, 0.7)
    return d

def orient(o, v, yaw=0.0):
    o.rotation_mode = 'QUATERNION'; q = V(v).normalized().to_track_quat('Z', 'Y')
    if yaw: q = q @ Quaternion((0, 0, 1), yaw)
    o.rotation_quaternion = q
def bar(p0, p1, th, m, parent=None, bevel=0.006, th2=None):
    p0, p1 = V(p0), V(p1); L = (p1 - p0).length; o = box('bar', (0, 0, 0), (th, th2 or th, L), m, parent=parent, bevel=bevel)
    o.location = (p0 + p1) / 2; orient(o, p1 - p0); return o
def frame(name, c, tangent, yaw=0.0):
    f = empty(name, c); orient(f, tangent, yaw); return f
def joint(p, s, m): return box('joint', p, (s, s, s), m, bevel=s * 0.22)
def bez(p0, p1, p2, p3, t):
    u = 1 - t; return V(p0) * u**3 + V(p1) * 3 * u * u * t + V(p2) * 3 * u * t * t + V(p3) * t**3

DRAWER_MATS = ['steel', 'steel2', 'olive', 'steel', 'oak', 'steel2', 'steel', 'olive', 'steel2', 'oak', 'steel']
def drawer(fr, i, h, w, m, out=0.0, label=True):
    """a filing drawer centred on frame fr (front faces -y): body, face, brass pull and label holder, an index-card tray when pulled out"""
    mb = m[DRAWER_MATS[i % len(DRAWER_MATS)]]; mf = m['steel2'] if DRAWER_MATS[i % len(DRAWER_MATS)] == 'steel' else mb
    box('dbody', (0, 0.03, 0), (w, 0.30, h - 0.012), mb, parent=fr, bevel=0.007)
    fy = -0.126
    if out > 0:
        box('tray', (0, -0.12 - out / 2, -h * 0.18), (w - 0.04, out, h * 0.5), m['steel2'], parent=fr, bevel=0.004)
        fy = -0.13 - out
        for k in range(6): box('icard', (-w * 0.38 + k * w * 0.15, -0.12 - out * (0.3 + 0.12 * (k % 3)), h * 0.12), (0.045, 0.004, h * 0.7), m['lab'], (R(-6 + (k % 3) * 6), 0, R(2 * k - 5)), fr)
    box('dface', (0, fy, 0), (w + 0.012, 0.018, h - 0.008), mf, parent=fr, bevel=0.005)
    box('lip', (0, fy - 0.006, h * 0.5 - 0.012), (w + 0.014, 0.012, 0.012), m['iron'], parent=fr)
    box('pull', (0, fy - 0.016, -h * 0.14), (0.11, 0.024, 0.02), m['brass'], parent=fr, bevel=0.004)
    if label:
        box('holder', (0, fy - 0.010, h * 0.20), (0.13, 0.008, 0.05), m['brass'], parent=fr); box('label', (0, fy - 0.014, h * 0.20), (0.105, 0.004, 0.036), m['lab'], parent=fr)
    if i % 4 == 1: box('rust', (w * 0.36, fy - 0.010, -h * 0.30), (0.06, 0.004, 0.03), m['rust'], parent=fr)

def fingers(wr, d, m, n=4, spread=0.22, length=0.30, thumb=True):
    """long iron fingers: three solid segments each with knuckle blocks, curled at the tip; a short thumb"""
    d = V(d).normalized(); side = d.cross(V((0, -1, 0)))
    if side.length < 1e-3: side = V((1, 0, 0))
    side.normalize(); fwd = side.cross(d).normalized()
    box_ = joint(wr, 0.085, m['iron'])
    palm_c = V(wr) + d * 0.06; bar(V(wr), palm_c + d * 0.04, 0.11, m['sleeve'], th2=0.05)
    for k in range(n):
        o = (k - (n - 1) / 2) * spread
        a = palm_c + d * 0.05 + side * (o * 0.24)
        dirs = [(d + side * o * 0.6).normalized(), (d * 0.9 + side * o * 0.8 - fwd * 0.25).normalized(), (d * 0.6 + side * o * 0.6 - fwd * 0.75).normalized()]
        lens = [length * 0.42, length * 0.34, length * 0.26]; th = [0.034, 0.030, 0.026]
        p = a
        for j in range(3):
            q = p + dirs[j] * lens[j]; bar(p, q, th[j], m['iron'], bevel=0.005); joint(p, th[j] * 1.3, m['sleeve']); p = q
        box('tip', p, (0.024, 0.024, 0.024), m['sleeve'], bevel=0.005)
    if thumb:
        a = palm_c + side * 0.06 - fwd * 0.04; q = a + (d * 0.4 - fwd * 0.9 + side * 0.4).normalized() * 0.13; bar(a, q, 0.032, m['iron']); joint(a, 0.044, m['steel2'])

def arm(S, E, Wr, m):
    """a solid iron arm: square upper and forearm bars with riveted steel sleeves, block joints"""
    bar(S, E, 0.085, m['iron'], bevel=0.01); bar(E, Wr, 0.072, m['iron'], bevel=0.01)
    for a, b, t in ((S, E, 0.105), (E, Wr, 0.09)):
        for u in (0.3, 0.62):
            c0 = V(a).lerp(V(b), u - 0.06); c1 = V(a).lerp(V(b), u + 0.06); bar(c0, c1, t, m['sleeve'], bevel=0.008)
    joint(S, 0.12, m['sleeve']); joint(E, 0.11, m['sleeve'])

def lamp_head(origin, rot, on, scale=1.5, shut=None):
    """the shuttered iron lantern. origin = top attach (local z 0), housing below, pane faces -y.
    shut: None (awake slit), or 0..1 how far the shutter has closed past the slit (1 = shut, pane dark)"""
    m = mats(); hd = empty('lhead', origin, None, rot); hd.scale = (scale,) * 3
    iron, steel2, brass = m['iron'], m['steel2'], m['brass']
    box('bracket', (0, 0, 0.04), (0.07, 0.05, 0.08), brass, parent=hd, bevel=0.008); box('bracket2', (0, 0, 0.09), (0.03, 0.04, 0.05), iron, parent=hd, bevel=0.005)
    box('roof1', (0, 0, -0.02), (0.38, 0.35, 0.035), iron, parent=hd, bevel=0.01); box('roof2', (0, 0, 0.012), (0.31, 0.29, 0.03), iron, parent=hd, bevel=0.008)
    box('roof3', (0, 0, 0.040), (0.20, 0.19, 0.03), iron, parent=hd, bevel=0.006); box('vent', (0, 0, 0.066), (0.12, 0.12, 0.028), steel2, parent=hd, bevel=0.005)
    for k in range(3): box('vslat', (0, 0, 0.066), (0.13, 0.015, 0.012), iron, (0, 0, R(60 * k)), hd)
    box('brim', (0, -0.02, -0.045), (0.40, 0.37, 0.018), brass, parent=hd, bevel=0.005)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box('post', (sx * 0.150, sy * 0.125, -0.25), (0.030, 0.030, 0.40), iron, parent=hd, bevel=0.007)
            box('cap_t', (sx * 0.150, sy * 0.125, -0.06), (0.042, 0.042, 0.022), brass, parent=hd, bevel=0.005); box('cap_b', (sx * 0.150, sy * 0.125, -0.45), (0.042, 0.042, 0.022), brass, parent=hd, bevel=0.005)
    box('plinth', (0, -0.005, -0.485), (0.37, 0.33, 0.05), iron, parent=hd, bevel=0.01); box('plinth2', (0, -0.005, -0.52), (0.30, 0.27, 0.03), steel2, parent=hd, bevel=0.008)
    for k in range(6): box('rivet', (-0.14 + k * 0.056, -0.171, -0.485), (0.014, 0.01, 0.014), brass, parent=hd)
    box('back', (0, 0.12, -0.25), (0.27, 0.02, 0.39), steel2, parent=hd, bevel=0.005)
    for k in range(5): box('bkrib', (0, 0.133, -0.10 - k * 0.075), (0.25, 0.01, 0.014), iron, parent=hd)
    for sx in (-1, 1):
        box('side', (sx * 0.150, 0, -0.25), (0.012, 0.23, 0.38), steel2, parent=hd, bevel=0.004)
        for k in range(7): box('louver', (sx * 0.158, 0, -0.10 - k * 0.048), (0.012, 0.21, 0.016), iron, parent=hd, bevel=0.003)
    k_on = 1.0 if shut is None else max(0.0, 1.0 - shut)
    glass = mat('face', (255, 214, 150), 0.25, emit=7.0 * k_on, emit_rgb=(255, 196, 120)) if k_on > 0.02 else mat('face_off', (36, 32, 28), 0.3)
    box('pane', (0, -0.128, -0.24), (0.23, 0.008, 0.34), glass, parent=hd)
    if k_on > 0.02: box('core', (0, -0.124, -0.36), (0.20, 0.010, 0.10), mat('core', (255, 235, 190), 0.2, emit=26.0 * k_on, emit_rgb=(255, 224, 160)), parent=hd)
    box('f_top', (0, -0.14, -0.065), (0.27, 0.02, 0.028), brass, parent=hd, bevel=0.005); box('f_bot', (0, -0.14, -0.415), (0.27, 0.02, 0.028), brass, parent=hd, bevel=0.005)
    for sx in (-1, 1): box('f_side', (sx * 0.125, -0.14, -0.24), (0.028, 0.02, 0.37), brass, parent=hd, bevel=0.005)
    for sx in (-1, 1): box('rail', (sx * 0.108, -0.158, -0.24), (0.014, 0.012, 0.34), iron, parent=hd, bevel=0.003)
    top, bottom = -0.082, -0.402
    open_to = -0.30; cover_to = open_to + (bottom - 0.01 - open_to) * (0 if shut is None else shut)
    nS = 6 if shut is None or shut < 0.5 else 8; step = (top - cover_to) / nS
    for k in range(nS):
        z = top - step * (k + 0.5); box('slat', (0, -0.165 - 0.004 * (k % 2), z), (0.235, 0.014, step * 1.12), steel2 if k % 2 else iron, parent=hd, bevel=0.003)
    box('pull', (0, -0.182, cover_to + 0.01), (0.07, 0.016, 0.016), brass, parent=hd, bevel=0.003); box('brow', (0, -0.17, -0.07), (0.30, 0.02, 0.03), iron, parent=hd, bevel=0.006)
    bpy.context.view_layer.update()
    slit = hd.matrix_world @ V((0, -0.17, (cover_to + bottom) / 2))
    centre = hd.matrix_world @ V((0, 0, -0.25))
    return hd, slit, centre

def legs(m, crouch=False):
    for sx in (-1, 1):
        if not crouch: hip = V((sx * 0.13, 0.04, 1.20)); knee = V((sx * 0.15, 0.22, 0.68)); foot = V((sx * 0.13, 0.0, 0.02))
        else: hip = V((sx * 0.14, 0.10, 0.36)); knee = V((sx * 0.19, -0.26, 0.56)); foot = V((sx * 0.14, -0.02, 0.02))
        bar(hip, knee, 0.068, m['iron'], bevel=0.008); bar(knee, foot, 0.060, m['iron'], bevel=0.008); joint(knee, 0.10, m['sleeve'])
        bar(V(hip).lerp(V(knee), 0.40), V(hip).lerp(V(knee), 0.52), 0.082, m['sleeve']); bar(V(knee).lerp(V(foot), 0.40), V(knee).lerp(V(foot), 0.50), 0.072, m['sleeve'])
        box('foot', (sx * 0.13, -0.02, 0.014), (0.17, 0.16, 0.028), m['iron'], bevel=0.006)
    hz = 1.21 if not crouch else 0.37
    bar((-0.21, 0.04 if not crouch else 0.10, hz), (0.21, 0.04 if not crouch else 0.10, hz), 0.09, m['iron'])

def spine_awake(t):
    u = max(0.0, t - 0.52) / 0.48
    return V((-0.06 * t - 0.50 * u ** 1.8 - 0.20 * LEAN * u, -0.03 * t - 0.36 * u ** 1.6 - 0.12 * LEAN * u, 1.26 + 1.78 * t - 0.55 * u * u))
def spine_asleep(t):
    # folded low: from the crouched hips the stack slumps forward and to the right, away from the shore and under the bridge's line
    return V((0.05 * t + 0.20 * t * t, -0.10 * t - 0.36 * t * t, 0.42 + 0.30 * t - 0.42 * t * t))

def build_body(m, asleep):
    legs(m, crouch=asleep)
    n, hh = 11, 0.165
    sp = spine_asleep if asleep else spine_awake
    outs = {2: 0.10, 4: 0.17, 6: 0.07, 8: 0.12} if not asleep else {3: 0.06}
    cs = []
    for i in range(n):
        t = (i + 0.5) / n; c = sp(t); tg = sp(t + 0.02) - sp(t - 0.02); cs.append(c)
        if asleep: tg = V((0.18 + 0.2 * t, -0.35 - 0.4 * t, 1.0 - 0.9 * t))   # each drawer tipped further over, a slumped stack
        fr = frame('d%d' % i, c, tg, R((i % 3 - 1) * 2.0)); drawer(fr, i, hh, 0.58 - i * 0.016, m, outs.get(i, 0.0), label=(i != 10))
    tp = sp(1.0)
    if not asleep: P = [tp, tp + V((-0.04, -0.02, 0.30)), tp + V((-0.30 - 0.1 * LEAN, -0.10, 0.30)), tp + V((-0.50 - 0.10 * LEAN, -0.20 - 0.08 * LEAN, -0.02))]
    else: P = [tp, tp + V((0.10, -0.08, 0.02)), tp + V((0.18, -0.22, -0.06)), tp + V((0.20, -0.34, -0.20))]
    N = 7
    for i in range(N):
        t = (i + 0.5) / N; c = bez(*P, t); g2 = bez(*P, t + 0.03) - bez(*P, t - 0.03)
        fr = frame('nk%d' % i, c, g2, R(i * 1.5))
        box('vert', (0, 0, 0), (0.13 - i * 0.005, 0.12, 0.115), m['kraft'] if i % 2 == 0 else m['kraft2'], parent=fr, bevel=0.005)
        box('tab', (0.075, -0.01, 0), (0.022, 0.075, 0.06), m['lab'], parent=fr); box('band', (0, 0, 0.05), (0.135 - i * 0.005, 0.125, 0.012), m['iron'], parent=fr)
    sh = cs[7] + V((0, -0.14, 0.04))
    if not asleep:
        SL = sh + V((-0.30, 0, 0)); E = SL + V((-0.40, -0.22, -0.85)); Wr = E + V((-0.70 - 0.2 * LEAN, -0.28, -0.95))
        arm(SL, E, Wr, m); fingers(Wr, (-0.3, -0.2, -1), m)
        SR = sh + V((0.30, 0, 0)); E2 = SR + V((0.14, -0.10, -0.95)); W2 = E2 + V((0.10, -0.28, -1.0)); arm(SR, E2, W2, m); fingers(W2, (0.1, -0.2, -1), m)
    else:
        sh = cs[5] + V((0, -0.16, 0.0))
        for sx, dx in ((-1, -0.02), (1, 0.10)):
            S = sh + V((sx * 0.30, 0, 0)); E = S + V((sx * 0.12 + dx, -0.30, -0.10)); Wr = E + V((sx * 0.06, -0.30, -0.22)); Wr.z = max(Wr.z, 0.06)
            arm(S, E, Wr, m); fingers(Wr, (sx * 0.2, -0.6, -0.6), m, length=0.26)
    c = cs[0] + V((0, -0.17, 0.0))
    bar(c + V((0.06, 0.0, 0.16)), c + V((0.0, 0, 0.02)), 0.016, m['lany'], bevel=0); bar(c + V((-0.06, 0.0, 0.16)), c + V((0.0, 0, 0.02)), 0.016, m['lany'], bevel=0)
    return cs, P, c

def lights(lamp_w, on, strength=34):
    light('SUN', (0, 0, 5), 1.3, (0.55, 0.74, 0.86), 8, (R(-30), R(-28), R(150)), False)   # a cold rim from back-left so the silhouette reads
    light('SUN', (0, 0, 5), 0.9, (1.0, 0.82, 0.62), 20, (R(40), R(20), R(-30)), False)    # the room's warm bounce from Dez's lamp side
    archive_light(lamp_w + V((0.0, -0.3, 0.0)) if on else lamp_w + V((0.2, -0.3, 0.2)), strength if on else 4)

def head_rot(psi, pitch=6): return (R(pitch), 0, R(-psi))

def meta_common(sc, cam, extra):
    d = dict(w=W, h=H, foot=px(sc, cam, (0, 0, 0)), stiltL=px(sc, cam, (-0.13, 0, 0)), stiltR=px(sc, cam, (0.13, 0, 0)))
    d.update(extra); return d

def render_body():
    sc = reset(); cam = camera(sc, W, H, CENTRE); m = mats()
    cs, P, card = build_body(m, False)
    hp = P[3] + V((0, 0, 0.02))
    # the head's glow on the body, baked from the middle of its turn
    _, slit_mid, _ = lamp_head(hp, head_rot(30), True); _clear_orphan_head()
    light('POINT', slit_mid + V((0, -0.25, 0.05)), 18, (1.0, 0.72, 0.42), 0.08)
    lights(slit_mid, True)
    bpy.context.view_layer.update()
    save(sc, 'k17_body', meta_common(sc, cam, dict(card=px(sc, cam, card), attach=px(sc, cam, hp), neck=px(sc, cam, P[0]))))

def _clear_orphan_head():
    names = []
    for o in bpy.data.objects:
        if o.name.startswith('lhead'): names += [o.name] + [c.name for c in o.children_recursive]
    for n in names:
        if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n], do_unlink=True)

def head_scene():
    sc = reset(); cam = camera(sc, W, H, CENTRE); m = mats()
    cs, P, card = build_body(m, False)
    for o in bpy.data.objects:
        if o.type == 'MESH': o.is_holdout = True
    hp = P[3] + V((0, 0, 0.02))
    x0, y0, w, h = HEAD_BOX
    sc.render.use_border = True; sc.render.use_crop_to_border = True
    sc.render.border_min_x = x0 / W; sc.render.border_max_x = (x0 + w) / W; sc.render.border_min_y = 1 - (y0 + h) / H; sc.render.border_max_y = 1 - y0 / H
    return sc, cam, hp

def render_heads(only=None):
    sc, cam, hp = head_scene()
    lights(V((-1.0, -0.5, 2.2)), True, 0)
    metas = {}
    psis = list(range(PSI_MIN, PSI_MAX + 1, PSI_STEP)) if only is None else only
    for psi in psis:
        _clear_orphan_head()
        for o in list(bpy.data.objects):
            if o.type == 'LIGHT' and o.name.startswith('HEADPT'): bpy.data.objects.remove(o, do_unlink=True)
        hd, slit, centre = lamp_head(hp, head_rot(psi), True)
        lo = light('POINT', slit + (slit - centre).normalized() * 0.20, 10, (1.0, 0.72, 0.42), 0.06); lo.name = 'HEADPT'
        bpy.context.view_layer.update()
        name = 'k17_head_%03d' % (psi - PSI_MIN)
        save(sc, name)
        metas[psi] = dict(slit=px(sc, cam, slit), centre=px(sc, cam, centre))
    json.dump(dict(box=HEAD_BOX, attach=px(sc, cam, hp), poses=metas, psi_min=PSI_MIN, psi_step=PSI_STEP, foot=px(sc, cam, (0, 0, 0))), open(os.path.join(OUTDIR, 'k17_heads%s.json' % ('' if only is None else '_test')), 'w'), indent=1)

def render_shut():
    sc, cam, hp = head_scene()
    lights(V((-1.0, -0.5, 2.2)), True, 0)
    metas = {}
    for k, f in enumerate((0.25, 0.5, 0.75, 1.0)):
        _clear_orphan_head()
        for o in list(bpy.data.objects):
            if o.type == 'LIGHT' and o.name.startswith('HEADPT'): bpy.data.objects.remove(o, do_unlink=True)
        hd, slit, centre = lamp_head(hp, head_rot(SLEEP_PSI), True, shut=f)
        if f < 1: lo = light('POINT', slit + (slit - centre).normalized() * 0.20, 10 * (1 - f), (1.0, 0.72, 0.42), 0.06); lo.name = 'HEADPT'
        bpy.context.view_layer.update(); save(sc, 'k17_shut_%d' % (k + 1)); metas[k + 1] = dict(slit=px(sc, cam, slit))
    json.dump(dict(psi=SLEEP_PSI, frames=metas), open(os.path.join(OUTDIR, 'k17_shut.json'), 'w'), indent=1)

def render_asleep():
    global H
    H = 640; sc = reset(); cam = camera(sc, W, H, (CENTRE[0], CENTRE[1], CENTRE[2] - 0.34)); m = mats()
    cs, P, card = build_body(m, True)
    hd, slit, centre = lamp_head(P[3] + V((0, 0, 0.02)), (R(34), R(-6), R(-18)), False, shut=1.0)   # bowed, its shut face still toward the room
    lights(slit, False)
    bpy.context.view_layer.update()
    # the highest point of the figure (to keep it under the bridge's line in the game)
    top = min(px(sc, cam, (o.matrix_world @ V(c)))[1] for o in bpy.data.objects if o.type == 'MESH' for c in o.bound_box)
    save(sc, 'k17_asleep', meta_common(sc, cam, dict(card=px(sc, cam, card), head=px(sc, cam, centre), top=top)))

for wh in K17_WHAT:
    if wh == 'body': render_body()
    elif wh == 'heads': render_heads()
    elif wh == 'headtest': render_heads([-81, 0, 30, 90, 171])
    elif wh == 'shut': render_shut()
    elif wh == 'asleep': render_asleep()
print('KEEPER17 DONE', K17_WHAT)
