# The Inbox's mail minions (Level 2 boss, phase 2): two small mail creatures, modelled and rendered in Blender on the game's
# sprite camera (ortho, pitch 38), lit like the Mailroom sprites. No AI art.
#   ib_stack  a tied bundle of letters, standing on edge on two folded-paper feet, twine cross and knot; its loose top
#             sheet lifts and leans back (tell), then snaps forward (attack); it folds flat and the twine slips (fold)
#   ib_env    a sealed kraft envelope on two folded-paper feet, its pointed flap on the front, a red unread tab; the flap
#             lifts open (tell), snaps shut as it lunges (attack); it folds flat (fold)
# Frames per creature: idle 0-5, tell 6-8, attack 9-11, fold 12-17.
# usage: blender -b --python art/tools/inbox/minions.py -- OUTDIR [samples] [which]
import bpy, math, sys, os, json
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:]; OUT = argv[0]; os.makedirs(OUT, exist_ok=True)
SAMPLES = int(argv[1]) if len(argv) > 1 else 48
WHICH = argv[2].split(',') if len(argv) > 2 else ['stack', 'env']
R = math.radians; PXU = 1280 / 8.4; SS = 2
def L3(c): return tuple(((v / 255) ** 2.2) for v in c)
def mat(name, rgb, rough=0.7, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*L3(rgb), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m
def box(name, loc, size, m, rot=(0, 0, 0), parent=None, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0)); o = bpy.context.object; o.name = name; o.scale = size
    o.rotation_euler = rot; o.location = loc; o.data.materials.append(m)
    if bevel:
        md = o.modifiers.new('bv', 'BEVEL'); md.width = bevel; md.segments = 2; md.limit_method = 'ANGLE'
    if parent: o.parent = parent
    return o
def tri(name, pts, thick, m, parent=None):
    # a flat triangular sheet in the XZ plane (pts: (x, z)), thickness along Y
    me = bpy.data.meshes.new(name); n = len(pts)
    vs = [(x, -thick / 2, z) for x, z in pts] + [(x, thick / 2, z) for x, z in pts]
    fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(m)
    if parent: o.parent = parent
    return o
def empty(name, loc, parent=None):
    o = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(o); o.location = loc
    if parent: o.parent = parent
    return o
def reset():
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
    if kind == 'SUN': ld.angle = R(size)
    o = bpy.data.objects.new(kind, ld); bpy.context.scene.collection.objects.link(o); o.location = loc; o.rotation_euler = rot; return o
def rig():
    light('SUN', (0, 0, 5), 0.9, (0.55, 0.78, 0.92), 8, (R(-38), R(12), R(8)))
    light('SUN', (0, 0, 5), 0.75, (0.40, 0.52, 0.70), 30, (R(48), 0, R(-20)), False)
    light('AREA', (0.1, 0.1, 2.2), 38, (1.0, 0.72, 0.44), 0.3, (0, 0, 0))
    light('SUN', (0, 0, 5), 0.6, (1.0, 0.80, 0.58), 8, (R(-30), R(-25), R(150)), False)
    bpy.ops.mesh.primitive_plane_add(size=4, location=(0, 0.1, 0)); bpy.context.object.is_shadow_catcher = True
def save(sc, name, meta):
    sc.render.filepath = os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True)
    json.dump(meta, open(os.path.join(OUT, name + '.json'), 'w'), indent=1)

PAPER = [(228, 220, 200), (206, 192, 162), (196, 204, 204), (220, 210, 186), (190, 176, 150), (214, 206, 190)]
TWINE = (146, 112, 66)
FRAMES = [('idle', i, 6) for i in range(6)] + [('tell', i, 3) for i in range(3)] + [('attack', i, 3) for i in range(3)] + [('fold', i, 6) for i in range(6)]

def pose_params(kf):
    pose, i, n = kf
    p = dict(pose=pose, k=0.0, lean=0.0, bob=0.0, flap=0.0, fold=0.0, sway=0.0, hop=0.0, step=0.0)
    if pose == 'idle':
        a = i / n * 2 * math.pi
        p['bob'] = 0.008 * math.sin(a); p['sway'] = 2.5 * math.sin(a); p['flap'] = 5 * math.sin(a + 0.8); p['step'] = math.sin(a)
    elif pose == 'tell':
        k = (i + 1) / n; p['k'] = k
        p['lean'] = -14 * k; p['flap'] = 70 * k; p['bob'] = 0.012 * k
    elif pose == 'attack':
        k = i / (n - 1); p['k'] = k
        p['lean'] = 16 - 10 * k; p['flap'] = [-150, -60, 0][i]; p['hop'] = 0.025 * (1 - k)
    elif pose == 'fold':
        p['fold'] = (i + 1) / n
    return p

def feet(root, m, spread=0.10, h=0.06):
    out = []
    for sx in (-1, 1):
        ft = empty('foot', (sx * spread, -0.005, h), root)
        box('leg', (0, 0, -h / 2), (0.045, 0.035, h), m, (0, 0, R(sx * 5)), ft, 0.004)
        box('sole', (sx * 0.006, -0.018, -h + 0.008), (0.06, 0.075, 0.016), m, (0, 0, R(sx * 8)), ft, 0.003)
        out.append(ft)
    return out

# ------------------------------------------------------------ the tied bundle
def build_stack():
    M = [mat('p%d' % i, c, 0.82) for i, c in enumerate(PAPER)]
    tw = mat('twine', TWINE, 0.9); foot = mat('foot', (176, 160, 132), 0.85)
    root = empty('root', (0, 0, 0))
    body = empty('body', (0, 0, 0.055), root)
    W, H, T = 0.30, 0.27, 0.011
    sheets = []
    depth = 0
    for j in range(7):
        y = (j - 3) * (T + 0.0025); depth = max(depth, abs(y) + T / 2)
        o = box('sheet', (0, y, H / 2), (W * (1 - 0.02 * (j % 3)), T, H * (1 - 0.025 * ((j + 1) % 2))), M[j % len(M)], (0, 0, R((j - 3) * 1.4)), body, 0.0015)
        sheets.append(o)
    D = depth
    box('tw_v', (0.0, 0, H / 2), (0.016, 2 * D + 0.01, H + 0.006), tw, (0, 0, 0), body)
    box('tw_h', (0, 0, H * 0.40), (W + 0.008, 2 * D + 0.01, 0.014), tw, (0, 0, 0), body)
    box('knot', (0, -D - 0.008, H * 0.40), (0.03, 0.014, 0.024), tw, (0, 0, R(25)), body, 0.004)
    box('knot2', (0.012, -D - 0.012, H * 0.36), (0.012, 0.01, 0.03), tw, (0, R(20), R(-15)), body)
    hinge = empty('hinge', (0, D, H), body)
    top = box('top', (0, -H * 0.48, 0.004), (W * 0.94, H * 0.96, 0.005), M[0], (R(90), 0, 0), hinge, 0.0015)
    fl = feet(root, foot, 0.085, 0.06)
    return dict(root=root, body=body, hinge=hinge, sheets=sheets, feet=fl, top=top)

def anim_stack(B, p):
    root, body, hinge = B['root'], B['body'], B['hinge']
    f = p['fold']
    body.rotation_euler = (R(p['lean']), R(p['sway']), 0)
    root.location = (0, 0, p['bob'] + p['hop'])
    hinge.rotation_euler = (R(-p['flap']), 0, 0)
    for k, ft in enumerate(B['feet']): ft.rotation_euler = (R(8 * p['step'] * (1 if k == 0 else -1)), 0, 0)
    if f > 0:
        body.rotation_euler = (R(86 * min(1, f * 1.3)), 0, R(8 * f))
        root.location = (0, 0, 0.055 * (1 - min(1, f * 1.3)))
        body.scale = (1 + 0.06 * f, 1, 1 - 0.35 * max(0, f - 0.5) * 2)
        hinge.rotation_euler = (R(-8 * (1 - f)), 0, 0)
        for j, s in enumerate(B['sheets']): s.rotation_euler = (0, 0, R((j - 3) * (1.4 + 4.5 * f)))
        for ft in B['feet']: ft.scale = (1, 1, max(0.05, 1 - f * 1.5))

# ------------------------------------------------------------ the sealed envelope
def build_env():
    kraft = mat('kraft', (204, 172, 124), 0.85); kraftD = mat('kraftD', (176, 144, 100), 0.85); flapM = mat('flap', (226, 202, 160), 0.85); flapE = mat('flapE', (150, 118, 78), 0.85)
    red = mat('tab', (198, 52, 44), 0.55); seam = mat('seam', (160, 132, 94), 0.8); foot = mat('foot', (170, 142, 100), 0.85)
    root = empty('root', (0, 0, 0))
    body = empty('body', (0, 0, 0.06), root)
    W, H, T = 0.40, 0.26, 0.016
    box('env', (0, 0, 0), (W, T, H), kraft, (0, 0, 0), body, 0.003)
    # the pointed flap, hinged along the top edge, lying on the front
    hinge = empty('flapH', (0, -T / 2 - 0.002, H / 2), body)
    tri('flapedge', [(-W / 2 + 0.002, 0), (W / 2 - 0.002, 0), (0, -H * 0.84)], 0.004, flapE, hinge).location = (0, 0.0015, 0)
    tri('flap', [(-W / 2 + 0.006, 0), (W / 2 - 0.006, 0), (0, -H * 0.78)], 0.005, flapM, hinge)
    box('seamL', (-W * 0.25, -T / 2 - 0.001, -H * 0.2), (0.004, 0.002, H * 0.5), seam, (0, R(-32), 0), body)
    red_tab = box('tab', (W / 2 - 0.04, -T / 2 - 0.004, -H / 2 + 0.035), (0.05, 0.005, 0.036), red, (0, 0, 0), body, 0.002)
    fl = feet(root, foot, 0.11, 0.06)
    return dict(root=root, body=body, hinge=hinge, feet=fl)

def anim_env(B, p):
    root, body, hinge = B['root'], B['body'], B['hinge']
    f = p['fold']
    body.rotation_euler = (R(p['lean'] * 0.8), R(p['sway']), 0)
    root.location = (0, 0, p['bob'] * 1.4 + p['hop'])
    hinge.rotation_euler = (R(-p['flap'] * 1.2), 0, 0)
    for k, ft in enumerate(B['feet']): ft.rotation_euler = (R(8 * p['step'] * (1 if k == 0 else -1)), 0, 0)
    if f > 0:
        body.rotation_euler = (R(86 * min(1, f * 1.25)), 0, R(-8 * f))
        root.location = (0, 0, 0.06 * (1 - min(1, f * 1.25)))
        hinge.rotation_euler = (0, 0, 0)
        for ft in B['feet']: ft.scale = (1, 1, max(0.05, 1 - f * 1.4))

for which in WHICH:
    for kf in FRAMES:
        sc = reset(); W, H = 170, 170
        cam = camera(sc, W, H, (0, 0.0, 0.17)); rig()
        p = pose_params(kf)
        if which == 'stack':
            B = build_stack(); anim_stack(B, p); name = 'ib_stack_%s%d' % (kf[0], kf[1])
        else:
            B = build_env(); anim_env(B, p); name = 'ib_env_%s%d' % (kf[0], kf[1])
        bpy.context.view_layer.update()
        save(sc, name, dict(w=W, h=H, foot=px(sc, cam, (0, 0, 0))))
        print('FRAME', name)
print('MINIONS DONE')
