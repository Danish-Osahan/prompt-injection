# Mailroom enemies on the game's sprite camera (ortho 8.4, pitch 38, yaw 0, 2x): Reply-All (real + shadowless grey copy) and Unread Badge.
# usage: blender -b --python sprites.py -- OUTDIR what[,what...] [samples]
import bpy, math, sys, os, json, random
from mathutils import Vector, Euler
argv = sys.argv[sys.argv.index('--') + 1:]; OUT = argv[0]; os.makedirs(OUT, exist_ok=True)
WHAT = argv[1].split(','); SAMPLES = int(argv[2]) if len(argv) > 2 else 64
R = math.radians; PXU = 1280 / 8.4; SS = 2
def L3(c): return tuple(((v / 255) ** 2.2) for v in c)
def mat(name, rgb, rough=0.7, metal=0.0, emit=0.0, emit_rgb=None, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*L3(rgb), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*L3(emit_rgb or rgb), 1); b.inputs['Emission Strength'].default_value = emit
    return m
def box(name, loc, size, m, rot=(0, 0, 0), parent=None, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0)); o = bpy.context.object; o.name = name; o.scale = size
    o.rotation_euler = rot; o.location = loc; o.data.materials.append(m)
    if bevel:
        md = o.modifiers.new('bv', 'BEVEL'); md.width = bevel; md.segments = 2; md.limit_method = 'ANGLE'
    if parent: o.parent = parent
    return o
def reset(shadow=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 4
    sc.render.film_transparent = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.006, 0.010, 0.016, 1)
    return sc
def camera(sc, W, H, centre):
    cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = max(W, H) / PXU; cd.clip_end = 100
    cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
    t = R(90 - 38); cam.rotation_euler = (t, 0, 0); d = Vector((0, math.sin(t), -math.cos(t))); cam.location = Vector(centre) - d * 20
    sc.render.resolution_x = W * SS; sc.render.resolution_y = H * SS; return cam
def px(sc, cam, v):
    from bpy_extras.object_utils import world_to_camera_view
    q = world_to_camera_view(sc, cam, Vector(v)); W = sc.render.resolution_x / SS; H = sc.render.resolution_y / SS
    return [round(q.x * W, 1), round((1 - q.y) * H, 1)]
def light(kind, loc, energy, col, size=0.5, rot=(0, 0, 0), shadow=True):
    ld = bpy.data.lights.new(kind, kind); ld.energy = energy; ld.color = col; ld.use_shadow = shadow
    if kind == 'AREA': ld.size = size
    if kind == 'POINT': ld.shadow_soft_size = size
    if kind == 'SUN': ld.angle = R(size)
    o = bpy.data.objects.new(kind, ld); bpy.context.scene.collection.objects.link(o); o.location = loc; o.rotation_euler = rot; return o
def rig(shadow=True, warm=1.0):
    # the hall's light as it falls on a cast: cold high window from behind, a faint cool fill, and the warm pendant straight above
    light('SUN', (0, 0, 5), 0.9, (0.55, 0.78, 0.92), 8, (R(-38), R(12), R(8)))
    light('SUN', (0, 0, 5), 0.75, (0.40, 0.52, 0.70), 30, (R(48), 0, R(-20)), False)
    light('AREA', (0.1, 0.1, 2.2), 38 * warm, (1.0, 0.72, 0.44), 0.3, (0, 0, 0))
    light('SUN', (0, 0, 5), 0.6, (1.0, 0.80, 0.58), 8, (R(-30), R(-25), R(150)), False)
    if shadow:
        bpy.ops.mesh.primitive_plane_add(size=4, location=(0, 0.1, 0)); bpy.context.object.is_shadow_catcher = True
def save(sc, name, meta):
    sc.render.filepath = os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True)
    json.dump(meta, open(os.path.join(OUT, name + '.json'), 'w'), indent=1)

# palettes
def pal(kind):
    if kind == 'copy':   # photocopy: flat, desaturated greys
        return dict(a=(150, 152, 150), b=(132, 134, 133), carb=(112, 116, 120), win=(150, 154, 156), steel=(96, 100, 102), dark=(40, 42, 44), clip=(110, 112, 112), tab=(110, 110, 110))
    return dict(a=(206, 198, 176), b=(170, 148, 112), carb=(48, 78, 128), win=(176, 204, 214), steel=(106, 120, 126), dark=(26, 30, 34), clip=(190, 150, 82), tab=(196, 48, 42))


# ====================================================================== v2: hand-shaped envelope stacks (offset, bent, tied, flaps, stamps), letter-fold copies, Unread growth + read
import bmesh
def surf(name, fn, nx, ny, m, thick=0.004, root=None, smooth=True, offset=-1):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); g = []
    for j in range(ny + 1):
        g.append([bm.verts.new(fn(i / nx, j / ny)) for i in range(nx + 1)])
    for j in range(ny):
        for i in range(nx): bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
    bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m)
    if smooth:
        for p_ in me.polygons: p_.use_smooth = True
    if thick:
        md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = thick; md.offset = offset
    if root: o.parent = root
    return o
def env_fz(bx, by, curl, sgn=1):
    return lambda u, v: bx * (1 - u * u) + by * (1 - v * v) + curl * (abs(u) ** 3) * max(0.0, v) * sgn
def hand_env(name, root, cx, cy, z, rz, w, d, t, m, mflap, bx=0.004, by=0.0015, curl=0.006, face=True, flap=0.0, stampc=(190, 70, 56), window=True, detail=True, mdark=None, mwin=None, mstamp=None, tilt=(0, 0)):
    """one envelope: a bent slab with chamfered edge, a glassine window + stamp + address lines (face) or a V flap with a seal (back). flap>0 opens the flap (radians)."""
    h = bpy.data.objects.new(name + '_h', None); bpy.context.scene.collection.objects.link(h); h.parent = root
    h.location = (cx, cy, z); h.rotation_euler = (tilt[0], tilt[1], rz)
    fz = env_fz(bx, by, curl)
    surf(name, lambda a, b: ((a * 2 - 1) * w / 2, (b * 2 - 1) * d / 2, fz(a * 2 - 1, b * 2 - 1) + t * 0.5), 10, 6, m, t, h)
    if not detail: return h
    top = t * 0.5 + t * 0.5
    if face:
        stamp_o = surf(name + '_st0', lambda a, b: ((0.62 + a * 0.30) * w / 2, (0.30 + b * 0.5) * d / 2, fz(0.62 + a * 0.30, 0.30 + b * 0.5) + top + 0.0012), 2, 2, mstamp['paper'], 0.0015, h, False, 1)
        surf(name + '_st1', lambda a, b: ((0.67 + a * 0.20) * w / 2, (0.38 + b * 0.34) * d / 2, fz(0.67 + a * 0.20, 0.38 + b * 0.34) + top + 0.0028), 2, 2, mstamp[stampc], 0.0015, h, False, 1)
        if window: surf(name + '_win', lambda a, b: ((-0.66 + a * 0.52) * w / 2, (-0.42 + b * 0.62) * d / 2, fz(-0.66 + a * 0.52, -0.42 + b * 0.62) + top + 0.0014), 3, 2, mwin, 0.0012, h, False, 1)
        for k in range(3):
            y0 = -0.62 + k * 0.17; ln = [0.8, 0.62, 0.7][k]
            surf(name + '_ad%d' % k, lambda a, b: ((-0.86 + a * ln * 0.9) * w / 2, (y0 + b * 0.06) * d / 2, fz(-0.86 + a * ln * 0.9, y0 + b * 0.06) + top + 0.0014), 4, 1, mdark, 0.001, h, False, 1)
    else:
        # V flap lying on the back: a thin chamfered triangle following the bend; opened flaps hinge on the top edge
        ang = flap
        def ffn(a, b):
            # a across, b from the hinge (top edge) toward the point
            xx = (a * 2 - 1) * (1 - b) * w / 2 * 0.98; yy = d / 2 * 0.98 - b * d * 0.62
            u_ = xx / (w / 2); v_ = yy / (d / 2)
            zz = fz(u_, v_) + top + 0.001
            if ang > 0:   # rotate about the hinge line y = d/2*0.98
                hy = d / 2 * 0.98; ry = yy - hy
                yy = hy - ry * math.cos(ang); zz = zz + (-ry) * math.sin(ang)
            return (xx, yy, zz)
        surf(name + '_flap', ffn, 6, 6, mflap, 0.0035, h, False, 1)
        if ang < 0.3: box(name + '_seal', (0, d / 2 * 0.98 - d * 0.62 + 0.01, fz(0, -0.2) + top + 0.003), (0.034, 0.034, 0.004), mstamp['seal'], (0, 0, R(45)), h, 0.002)
    return h
def stamp_mats():
    return {'paper': mat('stp', (236, 230, 208), 0.8), (190, 70, 56): mat('st1', (190, 70, 56), 0.7), (70, 110, 150): mat('st2', (70, 110, 150), 0.7), (206, 160, 70): mat('st3', (206, 160, 70), 0.7), (70, 130, 96): mat('st4', (70, 130, 96), 0.7), 'seal': mat('seal', (150, 46, 40), 0.4)}
def twine_band(root, x, ytop, z0, z1, ydepth, mt, bow=True):
    box('tw_top', (x, 0, z1 + 0.004), (0.011, ydepth + 0.03, 0.007), mt, (0, 0, 0), root)
    for sy in (-1, 1): box('tw_side', (x, sy * (ydepth / 2 + 0.012), (z0 + z1) / 2), (0.011, 0.008, z1 - z0 + 0.01), mt, (0, 0, 0), root)
    if bow:
        for k, sg in enumerate((-1, 1)): box('bow', (x + sg * 0.026, 0.0, z1 + 0.012), (0.04, 0.016, 0.009), mt, (0, 0, R(sg * 22)), root, 0.003)
        box('knot', (x, 0, z1 + 0.011), (0.016, 0.016, 0.011), mt, (0, 0, 0), root, 0.003)
def stack_env(root, n, z0, t, rng, M, jit=0.02, jrot=5.0, sway=0.0, ph=0.0, lift_top=0, lifts=None, alt=None, w=0.46, d=0.30, nodetail=0):
    z = z0; st = stamp_mats(); keys = [(190, 70, 56), (70, 110, 150), (206, 160, 70), (70, 130, 96)]
    mdark = mat('addr', (46, 48, 54), 0.8); mwin = mat('win', M['win'], 0.15)
    top_h = []
    for i in range(n):
        f_ = (i / max(1, n - 1)) ** 1.5
        jx = rng.uniform(-jit, jit) + sway * f_ * math.sin(ph + i * 0.5); jy = rng.uniform(-jit * 0.6, jit * 0.6) + sway * 0.5 * f_ * math.cos(ph + i * 0.3)
        rz = R(rng.uniform(-jrot, jrot) + sway * 80 * f_ * math.sin(ph + 1.0 + i * 0.4))
        mm = M['ma'] if i % 2 == 0 else M['mb']
        lf = (lifts[i] if lifts and i < len(lifts) else 0.0)
        detail = i >= n - 4
        face = (i % 2 == (n - 1) % 2)
        hh = hand_env('env%d' % i, root, jx, jy, z + lf, rz, w, d, t, mm, M['mflap'], bx=rng.uniform(0.0, 0.007), by=rng.uniform(-0.002, 0.003), curl=rng.uniform(0.0, 0.01), face=face, stampc=rng.choice(keys), window=(i % 4 != 0), detail=detail, mdark=mdark, mwin=mwin, mstamp=st)
        z += t
        if i % 5 == 4 and not M.get('copy'): box('carb', (jx, jy, z - t * 0.5), (w + 0.012, d + 0.01, 0.004), M['mcarb'], (0, 0, rz), root)
    return z

# ---------------------------------------------------------------- scenes
def ease(u): u = max(0.0, min(1.0, u)); return u * u * (3 - 2 * u)
def fold_pt(a, s, al, be, j, sp_f, L=0.42, Wd=0.30):
    yl = s * L - L / 2; yc1 = -L / 6; yc2 = L / 6; x = (a - 0.5) * Wd
    bow = 0.005 * math.sin(math.pi * a) * (1 - 0.7 * max(al, be) / math.pi)
    if yl < yc1:
        r_ = yc1 - yl; y = yc1 - r_ * math.cos(al); z = r_ * math.sin(al) + 0.0045 * (al / math.pi)
    elif yl <= yc2: y = yl; z = 0.0
    else:
        r_ = yl - yc2; y = yc2 + r_ * math.cos(be); z = r_ * math.sin(be) + 0.0090 * (be / math.pi)
    return (x, y, z + bow + j * sp_f)
def sheet_pile(root, n, f, rng, M, ph=0.0, sway=0.0, base_z=0.0):
    sp = 0.011 + 0.013 * ease(f * 1.6); sheets = []
    ms = [mat('sh%d' % i, c, 0.9) for i, c in enumerate(((158, 160, 158), (146, 148, 148), (152, 154, 152), (140, 143, 143)))]
    mbar = mat('bar', (74, 78, 80), 0.9)
    for j in range(n):
        h = bpy.data.objects.new('sheet_h%d' % j, None); bpy.context.scene.collection.objects.link(h); h.parent = root
        h.location = (rng.uniform(-0.03, 0.03) + sway * math.sin(ph + j), rng.uniform(-0.025, 0.025), base_z); h.rotation_euler = (0, 0, R(rng.uniform(-10, 10) + sway * 40 * math.sin(ph + j * 0.9)))
        stag = 0.05 * j
        al = math.pi * ease((f - stag) / 0.5); be = math.pi * ease((f - 0.5 - stag * 0.5) / 0.5)
        surf('sheet%d' % j, lambda a, s, j=j, al=al, be=be: fold_pt(a, s, al, be, j, sp), 6, 30, ms[j % 4], 0.0042, h, True, 1)
        if j == n - 1:
            for k in range(6):
                s0 = 0.18 + k * 0.1; ln = [0.78, 0.62, 0.72, 0.5, 0.7, 0.34][k]
                surf('bar%d' % k, lambda a, s, s0=s0, ln=ln, al=al, be=be, j=j: (lambda p: (p[0], p[1], p[2] + 0.0030))(fold_pt(0.12 + a * ln * 0.76, s0 + s * 0.04, al, be, j, sp)), 4, 1, mbar, 0.001, h, False, 1)
    return sp
def ra_real(pose, f):
    sc = reset(); W, H = 420, 480; SC = 1.32
    M = pal('real'); M['ma'] = mat('ma', (226, 216, 190), 0.8); M['mb'] = mat('mb', (190, 162, 120), 0.85); M['mflap'] = mat('mflap', (200, 186, 154), 0.85); M['mcarb'] = mat('carb', (48, 78, 128), 0.8)
    cam = camera(sc, W, H, (0, 0.0, 0.40 * SC)); rig(True, 1.0); rng = random.Random(5)
    root = bpy.data.objects.new('root', None); sc.collection.objects.link(root); root.scale = (SC,) * 3
    stl = mat('steel', M['steel'], 0.35, 0.8); brs = mat('brass', M['clip'], 0.3, 0.9); mt = mat('twine', (118, 88, 56), 0.9)
    for sx in (-1, 1):
        for sy in (-1, 1): box('leg', (sx * 0.23, sy * 0.14, 0.05), (0.04, 0.04, 0.10), stl, (0, 0, 0), root, 0.005)
    box('tray', (0, 0, 0.12), (0.58, 0.40, 0.045), mat('tray', (96, 72, 52), 0.75), (0, 0, 0), root, 0.012); box('trayl', (0, -0.19, 0.152), (0.58, 0.014, 0.036), stl, (0, 0, 0), root, 0.004)
    n = 14; t = 0.028; z0 = 0.145
    if pose == 'idle': ph = 2 * math.pi * f / 6; sway = 0.010; lifts = [0.0] * (n - 1) + [0.004 * (0.5 + 0.5 * math.sin(ph))]
    else:
        ph = 0.0; sway = 0.0; k = ease(f / 7.0); lifts = [0.0] * (n - 3) + [0.012 * k, 0.026 * k, 0.045 * k]
    top = stack_env(root, n, z0, t, rng, M, 0.014, 4.0, sway, ph, lifts=lifts, w=0.46, d=0.30)
    for x in (-0.10, 0.13): twine_band(root, x, 0, z0, z0 + (n - 3) * t, 0.30, mt, bow=(x > 0))
    box('clip', (0, -0.165, 0.20), (0.30, 0.024, 0.07), brs, (0, 0, 0), root, 0.006)
    if pose == 'spit':
        k = ease((f - 1) / 6.0) if f >= 1 else 0.0
        if k > 0:
            ms = mat('cpy', (150, 152, 150), 0.9)
            surf('outsheet', lambda a, s: ((a - 0.5) * 0.30, -0.12 - 0.34 * k + s * 0.34 * (1 - 0.0), 0.2 - 0.04 * k + 0.006 * math.sin(math.pi * a)), 6, 6, ms, 0.004, root, True, 1)
            mb = mat('cpyb', (96, 100, 102), 0.9)
            for q in range(4): surf('outbar%d' % q, lambda a, s, q=q: (-0.11 + a * (0.2 - q * 0.02), -0.12 - 0.34 * k + (0.25 + q * 0.14 + s * 0.04) * 0.34, 0.2 - 0.04 * k + 0.0045 + 0.006 * math.sin(math.pi * (0.2 + a * 0.6))), 4, 1, mb, 0.001, root, False, 1)
    bpy.context.view_layer.update()
    meta = dict(w=W, h=H, foot=px(sc, cam, (0, 0, 0)), top=px(sc, cam, (0, 0, (z0 + n * t) * SC)))
    save(sc, 'ra_real_%s%d' % (pose, f), meta)
def ra_copy(pose, f):
    sc = reset(); W, H = 360, 360; SC = 1.0
    M = pal('copy'); cam = camera(sc, W, H, (0, 0.0, 0.05)); rig(False, 0.6); rng = random.Random(8)
    root = bpy.data.objects.new('root', None); sc.collection.objects.link(root); root.scale = (SC,) * 3
    if pose == 'idle': ph = 2 * math.pi * f / 6; sheet_pile(root, 4, 0.0, rng, M, ph, 0.004)
    else: sheet_pile(root, 4, f / 7.0, rng, M)
    bpy.context.view_layer.update()
    save(sc, 'ra_copy_%s%d' % (pose, f), dict(w=W, h=H, foot=px(sc, cam, (0, 0, 0)), top=px(sc, cam, (0, 0, 0.05))))
def unread(stage, kind, f):
    sc = reset(); W, H = 400, 460; US = 1.3
    cam = camera(sc, W, H, (0, 0.0, 0.34 * US)); M = pal('real'); rig(True, 1.0); rng = random.Random(9 + stage)
    M['ma'] = mat('ma', (236, 230, 206), 0.8); M['mb'] = mat('mb', (212, 198, 164), 0.85); M['mflap'] = mat('mflap', (224, 214, 186), 0.85); M['mcarb'] = mat('carb', (48, 78, 128), 0.8)
    stl = mat('steel', M['steel'], 0.35, 0.8); mt = mat('twine', (118, 88, 56), 0.9)
    root = bpy.data.objects.new('root', None); sc.collection.objects.link(root); root.scale = (US,) * 3
    box('tray', (0, 0, 0.05), (0.58, 0.42, 0.05), mat('tray', (96, 76, 54), 0.8), (0, 0, 0), root, 0.012)
    for sx in (-1, 1): box('runner', (sx * 0.23, 0, 0.012), (0.05, 0.44, 0.024), stl, (0, 0, 0), root, 0.005)
    n = {1: 5, 2: 10, 3: 17}[stage]; t = 0.028; z0 = 0.078
    if kind == 'idle':
        ph = 2 * math.pi * f / 6
        top = stack_env(root, n, z0, t, rng, M, 0.018 + 0.004 * stage, 4.5, 0.007, ph, w=0.46, d=0.30)
        ntab = {1: 1, 2: 2, 3: 4}[stage]; hs = [0.19, 0.13, 0.22, 0.15]
        for k in range(ntab):
            x = -0.20 + k * 0.1; y = 0.14 - (k % 2) * 0.05; wob = 0.8 * math.sin(ph + k)
            box('tabclip', (x, y, top - 0.02), (0.08, 0.03, 0.05), stl, (0, 0, 0), root, 0.004)
            surf('tab%d' % k, lambda a, s, x=x, y=y, k=k, hh=hs[k]: (x + (a - 0.5) * 0.07, y - 0.014 + 0.006 * math.sin(math.pi * s), top - 0.01 + s * hh), 3, 5, mat('tabm', M['tab'], 0.5, 0, 0.5, (220, 50, 44)), 0.006, root, True, 1)
    else:
        kf = ease(f / 7.0); mt_ = mat('tabf', tuple(int(M['tab'][c] * (1 - kf) + (110, 106, 104)[c] * kf) for c in range(3)), 0.6, 0, 0.5 * (1 - kf), (220, 50, 44))
        z = z0
        for i in range(n):
            ang = (i - n / 2) * 5.0 * kf; off = (i - n / 2) * 0.016 * kf; tt = t * (1 - 0.65 * kf)
            hand_env('rd%d' % i, root, off * 1.4, off * 0.5 + 0.0, z, R(ang), 0.46, 0.30, t * (1 - 0.35 * kf), M['ma'] if i % 2 == 0 else M['mb'], M['mflap'], bx=0.003, by=0.0, curl=0.004, face=False, flap=2.55 * kf * (0.8 + 0.2 * (i % 2)), detail=(i >= n - 5), mstamp=stamp_mats(), mdark=mat('addr', (46, 48, 54), 0.8), mwin=mat('win', M['win'], 0.15))
            z += tt
        top = z; ntab = 4; hs = [0.19, 0.13, 0.22, 0.15]
        for k in range(ntab):
            x = -0.20 + k * 0.1; y = 0.14 - (k % 2) * 0.05
            hld = bpy.data.objects.new('tabh', None); sc.collection.objects.link(hld); hld.parent = root; hld.location = (x, y - 0.014, top - 0.01); hld.rotation_euler = (R(-82 * kf), 0, 0)
            surf('tab%d' % k, lambda a, s, hh=hs[k]: ((a - 0.5) * 0.07, 0.0, s * hh), 3, 5, mt_, 0.006, hld, True, 1)
    bpy.context.view_layer.update()
    save(sc, 'ub_%s%d_%d' % ('s' if kind == 'idle' else 'read', stage, f), dict(w=W, h=H, foot=px(sc, cam, (0, 0, 0)), top=px(sc, cam, (0, 0, 0.5 * US))))
def rider(i):
    sc = reset(); W, H = 150, 110
    M = pal('real'); cam = camera(sc, W, H, (0, 0, 0.02)); rig(False, 0.8); rng = random.Random(30 + i)
    M['ma'] = mat('ma', (226, 216, 190), 0.8); M['mb'] = mat('mb', (190, 162, 120), 0.85); M['mflap'] = mat('mflap', (200, 186, 154), 0.85)
    root = bpy.data.objects.new('root', None); sc.collection.objects.link(root)
    hand_env('rv', root, 0, 0, 0.0, R([8, -10, 4][i]), 0.26, 0.17, 0.012, M['ma'] if i != 1 else M['mb'], M['mflap'], 0.003, 0.001, 0.004, face=(i != 1), stampc=[(190, 70, 56), (70, 110, 150), (206, 160, 70)][i], window=True, mdark=mat('addr', (46, 48, 54), 0.8), mwin=mat('win', M['win'], 0.15), mstamp=stamp_mats())
    bpy.context.view_layer.update(); save(sc, 'rd%d' % i, dict(w=W, h=H, foot=px(sc, cam, (0, 0, 0)), top=px(sc, cam, (0, 0, 0.02))))
for k in WHAT:
    p = k.split(':')
    if p[0] == 'ra' and p[1] == 'real': ra_real(p[2], int(p[3]))
    elif p[0] == 'ra': ra_copy(p[2], int(p[3]))
    elif p[0] == 'ub': unread(int(p[1]), p[2], int(p[3]))
    elif p[0] == 'rd': rider(int(p[1]))
print('SPR2 DONE', WHAT)
