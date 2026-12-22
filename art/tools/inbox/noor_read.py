# The Inbox phase 3 reading beat: Noor sitting, holding the letter (same rig and camera as noor_side.py).
# usage: LETTER=1 blender -b --python art/tools/inbox/noor_read.py -- sith OUTDIR 24 S   (probe knobs: SITH, LET_DY, LET_DZ, LET_RX, LET_S)
# Mailroom M1: Noor's side (E/W) frames with a rounded head. A copy of the v2 preview's noor_e.py (/workspace/next-level/preview/v2/tools)
# with one change: the Kenney head mesh (a box, which reads blocky in profile) is cast part-way to a sphere so it rounds off like
# the hair-framed head in the shipped N/S frames. Same rig (art/tools/noor.py, CC0 Kenney character), camera and lights.
# usage: NWALK=12 blender -b --python art/tools/mailroom/noor_side.py -- idleT,walkT OUTDIR/E 24 E   (then OUTDIR/W ... W)
#        NOOR_SRC=OUTDIR/ python3 art/tools/mailroom/noor_ew.py
# art-v9: Noor reactions (look L/R, phone check, shadow look, surprise) on the same rig/camera as noor7.
# usage: blender -b --python noor9.py -- ANIMS OUTDIR [SAMPLES] [DIRS]
# was noor7: art-v6 (calm attack FX: teal keys, amber/ice shards, warm bolt, soft ice ring). was art-v5: render Noor's sprite frames (8 directions) at the game's 3/4 camera (ortho, 38 deg elevation, same px/unit as the
# 1280x720 mocks: ortho 8.4 / 1280 px), neon-noir rig fixed to the camera. Frames are rendered at 2x and downsampled in pack.py.
# art-v7: Noor dash + 3-hit TYPE combo. usage: blender -b --python noor7.py -- ANIMS(dash,type1,type2,type3) OUTDIR [SAMPLES] [DIRS]
import bpy, sys, math, os
from mathutils import Vector, Quaternion
argv = sys.argv[sys.argv.index('--')+1:]
ANIMS = argv[0].split(','); OUT = argv[1]; SAMPLES = int(argv[2]) if len(argv) > 2 else 24
DIRS = argv[3].split(',') if len(argv) > 3 else ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW']
T = '/workspace/repos/prompt-injection/art/tools/'
bpy.ops.wm.read_factory_settings(use_empty=True)
ELEV = float(os.environ.get('ELEV', '30')); LEG_K = float(os.environ.get('LEG_K', '1.85'))
exec(open(T+'noor.py').read())
sc = bpy.context.scene; R = math.radians
os.makedirs(OUT, exist_ok=True)
FRAME = 192; SS = 2; PX_PER_UNIT = 1280/8.4; ORTHO = FRAME/PX_PER_UNIT; FOOT_Y = 160   # foot pivot (px from top, at 1x)
ROT = dict(S=0, SE=45, E=90, NE=135, N=180, NW=225, W=270, SW=315)

def rig():
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.010, 0.016, 0.030, 1)
    exec(open(T+'rig5.py').read(), globals()); actor_rig(sc)
    cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = ORTHO
    cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
    t = R(90-ELEV); cam.rotation_euler = (t, 0, 0)
    d = Vector((0, math.sin(t), -math.cos(t)))
    # put the world origin (feet) at pixel (96, FOOT_Y): shift the camera along its up vector
    up = Vector((0, math.cos(t), math.sin(t)))
    off = (FOOT_Y - FRAME/2)/PX_PER_UNIT
    cam.location = Vector((0, 0, 0)) - d*10 + up*off
    # shadow catcher
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4; sc.cycles.transparent_max_bounces = 16
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = FRAME*SS
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.image_settings.color_mode = 'RGBA'

# ---------- pose utilities (sample CC0 Kenney actions, blend, add typing offsets) ----------
def pose_of(arm, key, frame):
    act = bpy.data.actions[arm['actions'][key]]; P = {}
    for pb in arm.pose.bones:
        base = 'pose.bones["%s"].' % pb.name
        def ev(prop, n, default):
            out = []
            for i in range(n):
                fc = act.fcurves.find(base+prop, index=i); out.append(fc.evaluate(frame) if fc else default[i])
            return out
        P[pb.name] = (Vector(ev('location', 3, (0, 0, 0))), Quaternion(ev('rotation_quaternion', 4, (1, 0, 0, 0))), Vector(ev('scale', 3, (1, 1, 1))))
    return P
def blend(A, B, t):
    return {k: (A[k][0].lerp(B[k][0], t), A[k][1].slerp(B[k][1], t), A[k][2].lerp(B[k][2], t)) for k in A}
def apply(arm, P, extra=None):
    if arm.animation_data: arm.animation_data.action = None
    for pb in arm.pose.bones:
        l, q, s = P[pb.name]; pb.rotation_mode = 'QUATERNION'
        if extra and pb.name in extra: q = q @ extra[pb.name]
        pb.location = l; pb.rotation_quaternion = q; pb.scale = s
    bpy.context.view_layer.update()
def qx(deg): return Quaternion((1, 0, 0), R(deg))
def qz(deg): return Quaternion((0, 0, 1), R(deg))


# ---------- the Caret blade: a teal text-cursor bar held in the right hand ----------
def caret_blade(arm):
    m = bpy.data.materials.new('caretblade'); m.use_nodes = True; nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL': nt.nodes.remove(n)
    e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*lin((120, 228, 232)), 1); e.inputs[1].default_value = 2.2
    nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs[0])
    bpy.ops.mesh.primitive_cube_add(size=1); b = bpy.context.object; b.name = 'blade'; b.scale = (0.025, 0.025, 0.36)
    b.data.materials.append(m)
    b.parent = arm; b.parent_type = 'BONE'; b.parent_bone = 'arm-right'
    b.location = (0, BLADE_Y, 0); b.rotation_euler = (R(BLADE_RX), 0, 0)
    ld = bpy.data.lights.new('bladeL', 'POINT'); ld.color = (0.5, 0.9, 0.92); ld.energy = 0.6; ld.shadow_soft_size = 0.05
    lo = bpy.data.objects.new('bladeL', ld); sc.collection.objects.link(lo); lo.parent = b
    return b
BLADE_Y = float(os.environ.get('BLADE_Y', '0.0')); BLADE_RX = float(os.environ.get('BLADE_RX', '90'))

def combine(*parts):
    """weighted sum of (pose, weight) in order via successive blends"""
    P, w = parts[0]; acc = w
    for Q, wq in parts[1:]:
        acc += wq; P = blend(P, Q, wq/acc)
    return P

# Plans: list of (pose, extra-rotations, root z offset, root forward offset) per frame.
def plans(arm):
    idle = pose_of(arm, 'idle', 0); cr = pose_of(arm, 'crouch', 8); sp1 = pose_of(arm, 'sprint', 2); sp2 = pose_of(arm, 'sprint', 6)
    jabA = pose_of(arm, 'holding-right', 0); jabB = pose_of(arm, 'holding-right-shoot', 2)
    mr0 = pose_of(arm, 'attack-melee-right', 2); mr1 = pose_of(arm, 'attack-melee-right', 8); mr2 = pose_of(arm, 'attack-melee-right', 14)
    ml0 = pose_of(arm, 'attack-melee-left', 2); ml1 = pose_of(arm, 'attack-melee-left', 8); ml2 = pose_of(arm, 'attack-melee-left', 14)
    L = float(os.environ.get('LEAN', '1'))
    def lean(d): return {'torso': qx(d*L)}
    back = {'arm-left': qx(-55*L), 'arm-right': qx(-55*L)}
    D = {
     # anticipation (2): crouch + lean back slightly then forward; burst (4): low, stretched, arms back; recovery (2): skid, feet planted
     'dash': [(blend(idle, cr, 0.6), lean(-6), -0.02, -0.02), (cr, lean(14), -0.05, 0.0),
              (blend(cr, sp1, 0.7), {**lean(34), **back}, -0.07, 0.10), (sp1, {**lean(38), **back}, -0.07, 0.16),
              (sp2, {**lean(38), **back}, -0.07, 0.16), (blend(sp2, cr, 0.4), {**lean(28), **back}, -0.06, 0.12),
              (cr, {**lean(-14), 'arm-left': qx(30), 'arm-right': qx(30)}, -0.05, 0.04), (blend(cr, idle, 0.6), lean(-4), -0.02, 0.0)],
     # hit 1: quick jab (antic 0-1, hit 2, follow 3-5)
     'type1': [(blend(idle, jabA, 0.6), {}, 0, -0.01), (jabA, {**lean(-6), 'arm-right': qx(25)}, 0, -0.03), (jabB, {**lean(10), 'arm-right': qx(-75)}, 0, 0.06),
               (jabB, {**lean(8), 'arm-right': qx(-70)}, 0, 0.05), (blend(jabB, idle, 0.5), lean(3), 0, 0.02), (blend(jabA, idle, 0.8), {}, 0, 0)],
     # hit 2: sideways slash
     'type2': [(blend(idle, mr0, 0.6), {'torso': qz(25)}, 0, 0), (mr0, {'torso': qz(40)}, -0.01, -0.02), (mr1, {'torso': qz(-35)}, -0.01, 0.05),
               (mr1, {'torso': qz(-50)}, -0.01, 0.06), (mr2, {'torso': qz(-25)}, 0, 0.04), (blend(mr2, idle, 0.6), {}, 0, 0.01)],
     # hit 3: heavier overhead slam (antic 0-2, hit 3, follow 4-7)
     'type3': [(blend(idle, ml0, 0.5), lean(-6), 0, 0), (ml0, {**lean(-14), 'arm-right': qx(150), 'arm-left': qx(140)}, 0.03, -0.03),
               (ml0, {**lean(-18), 'arm-right': qx(170), 'arm-left': qx(160)}, 0.05, -0.04), (blend(cr, ml1, 0.5), {**lean(30), 'arm-right': qx(-60), 'arm-left': qx(-50)}, -0.06, 0.08),
               (cr, {**lean(32), 'arm-right': qx(-70), 'arm-left': qx(-60)}, -0.07, 0.09), (cr, {**lean(24), 'arm-right': qx(-55)}, -0.06, 0.08),
               (blend(cr, idle, 0.4), lean(10), -0.03, 0.04), (blend(cr, idle, 0.85), {}, 0, 0.01)],
    }

    hr = pose_of(arm, 'holding-right', 0); inter = pose_of(arm, 'interact-right', 6)
    H = lambda x=0, z=0: qx(x) @ qz(z)
    D.update({
     'lookL': [(idle, {'head': qz(40)}, 0, 0)],
     'lookR': [(idle, {'head': qz(-40)}, 0, 0)],
     # phone check: lift, raise to the chest, look down at it (tiny head tilt = reading), lower a little
     'phone': [(blend(idle, hr, 0.5), {'arm-right': qx(-30)}, 0, 0), (hr, {'arm-right': qx(-62), 'head': H(10)}, 0, 0),
               (hr, {'arm-right': qx(-78), 'head': H(24), 'torso': qx(4)}, 0, 0), (hr, {'arm-right': qx(-80), 'head': H(26, 6), 'torso': qx(5)}, 0, 0),
               (hr, {'arm-right': qx(-80), 'head': H(26, -5), 'torso': qx(5)}, 0, 0), (hr, {'arm-right': qx(-80), 'head': H(27, 0), 'torso': qx(6)}, -0.005, 0)],
     # where her shadow should be: head drops, turns over the shoulder, torso follows a little
     'shadow': [(idle, {'head': H(10, 3)}, 0, 0), (idle, {'head': H(22, 7)}, 0, 0), (idle, {'head': H(32, 11), 'torso': qx(5)}, -0.004, 0),
                (idle, {'head': H(36, 13), 'torso': qx(7)}, -0.006, 0), (idle, {'head': H(36, 10), 'torso': qx(7)}, -0.006, 0), (idle, {'head': H(28, 6), 'torso': qx(4)}, -0.003, 0)],
     # small surprised beat after a swap: jolt back, arms twitch out, settle
     'surprise': [(idle, {'torso': qx(-6), 'head': qx(-8)}, 0.01, 0), (blend(idle, cr, 0.2), {'torso': qx(-14), 'head': qx(-16), 'arm-left': qx(-35), 'arm-right': qx(-35)}, 0.03, -0.02),
                  (idle, {'torso': qx(-10), 'head': qx(-12), 'arm-left': qx(-22), 'arm-right': qx(-22)}, 0.015, -0.02), (idle, {'torso': qx(-4), 'head': qx(-4)}, 0.004, -0.01), (idle, {}, 0, 0)],
    })
    return D

def render(path):
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)

rig()
root, arm, meshes = build_noor()
# ---- M1: round the head box (bevel + one subdivision level); faces keep their materials
HEAD_ROUND = float(os.environ.get('HEAD_ROUND', '90'))   # Cast-to-sphere factor, percent
if HEAD_ROUND > 0:
    for o in [o for o in arm.children if o.type == 'MESH' and o.name.startswith('head-mesh')]:
        print('ROUND HEAD', o.name, len(o.data.vertices), [round(d, 3) for d in o.dimensions])
        sd = o.modifiers.new('dense', 'SUBSURF'); sd.subdivision_type = 'SIMPLE'; sd.levels = sd.render_levels = 2   # enough verts to bend
        lo = [min(v.co[i] for v in o.data.vertices) for i in range(3)]; hi = [max(v.co[i] for v in o.data.vertices) for i in range(3)]
        ctr = bpy.data.objects.new('head_ctr', None); sc.collection.objects.link(ctr); ctr.parent = o; ctr.location = [(lo[i] + hi[i]) / 2 for i in range(3)]
        cs = o.modifiers.new('round', 'CAST'); cs.cast_type = 'SPHERE'; cs.factor = HEAD_ROUND / 100; cs.object = ctr; cs.use_transform = False
        cs.use_radius_as_size = True; cs.radius = 0.5 * min(hi[i] - lo[i] for i in range(3))   # the face planes stay put; only the corners pull in
        for p in o.data.polygons: p.use_smooth = True
LIFT = 0.176*(LEG_K - 1); arm.location.z += LIFT
# art-v10: contact shadow / AO on a shadow-catcher floor (baked into the sprite alpha)
bpy.ops.mesh.primitive_circle_add(vertices=48, radius=0.34, fill_type='NGON'); flo = bpy.context.object; flo.is_shadow_catcher = True
ao = bpy.data.lights.new('aoL', 'AREA'); ao.energy = 0; 
# ---- art-v7b: secondary motion. The bun lumps, flyaway loops, pencil and face locks are separate objects on the head bone;
# regroup them under pivots so the dash can trail them in the burst and let them overshoot + settle in the recovery.
from mathutils import Matrix
bpy.context.view_layer.update()
hd = [o for o in bpy.data.objects if o.parent == arm and o.parent_type == 'BONE' and o.parent_bone == 'head']
lumps = [o for o in hd if o.type == 'MESH' and o.name.startswith('Ico')]
bc = sum((o.matrix_world.translation for o in lumps), Vector())/max(1, len(lumps))
strands = [o for o in hd if o.type == 'CURVE']
fly = [o for o in strands if (o.matrix_world @ o.data.splines[0].bezier_points[0].co).z > 0.6]
locks = [o for o in strands if o not in fly]
pencil = [o for o in bpy.data.objects if o.name.startswith('pencil') and o.type == 'EMPTY']
def pivot(name, at, kids):
    pv = bpy.data.objects.new(name, None); sc.collection.objects.link(pv); pv.location = at
    bpy.context.view_layer.update(); pv.parent = arm; pv.parent_type = 'BONE'; pv.parent_bone = 'head'; pv.matrix_world = Matrix.Translation(at)
    bpy.context.view_layer.update()
    for o in kids: mw = o.matrix_world.copy(); o.parent = pv; o.parent_type = 'OBJECT'; o.matrix_world = mw
    return pv
BUN = pivot('bun_pivot', bc - Vector((0, 0, 0.04)), lumps + fly + pencil)
LOCKS = [pivot('lock_pivot', (o.matrix_world @ o.data.splines[0].bezier_points[0].co), [o]) for o in locks]
# per-frame trail (deg): dash antic, burst (trailing), skid (overshoot forward), settle
TRAIL = {'dash': [-6, -14, 36, 52, 58, 42, -22, 6]}
def hair(an, k):
    bpy.context.view_layer.update()
    ang = TRAIL.get(an, [0]*16)[k] * float(os.environ.get('HAIRSIGN', '1')) * float(os.environ.get('HAIRAMP', '1'))
    right = (root.matrix_world.to_3x3() @ Vector((1, 0, 0))).normalized()
    for pv, f in [(BUN, 1.0)] + [(l, 0.7) for l in LOCKS]:
        pv.matrix_basis = Matrix.Identity(4); pv.matrix_parent_inverse = pv.matrix_parent_inverse  # reset to rest on the bone
    bpy.context.view_layer.update()
    for pv, f in [(BUN, 1.0)] + [(l, 0.7) for l in LOCKS]:
        mw = pv.matrix_world.copy(); p0 = mw.translation.copy()
        rot = Matrix.Rotation(R(ang*f), 4, right)
        pv.matrix_world = Matrix.Translation(p0) @ rot @ Matrix.Translation(-p0) @ mw
    bpy.context.view_layer.update()
blade = caret_blade(arm)
def phone_prop():
    m = bpy.data.materials.new('ph'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0.02, 0.02, 0.025, 1); b.inputs['Roughness'].default_value = 0.3
    e = bpy.data.materials.new('phs'); e.use_nodes = True; nt = e.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL': nt.nodes.remove(n)
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (0.55, 0.85, 1.0, 1); em.inputs[1].default_value = 3.0; nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs[0])
    bpy.ops.mesh.primitive_cube_add(size=1); p = bpy.context.object; p.name = 'phone'; p.scale = (0.07, 0.13, 0.012); p.data.materials.append(m)
    bpy.ops.mesh.primitive_plane_add(size=1); s = bpy.context.object; s.name = 'phscreen'; s.scale = (0.06, 0.115, 1); s.location = (0, 0, 0.0065); s.data.materials.append(e); s.parent = p
    p.parent = root; p.location = (float(os.environ.get('PH_X', '-0.1')), float(os.environ.get('PH_Y', '-0.3')), float(os.environ.get('PH_Z', '0.36'))); p.rotation_euler = (R(float(os.environ.get('PH_RX', '40'))), 0, 0)
    ld = bpy.data.lights.new('phL', 'POINT'); ld.color = (0.55, 0.85, 1.0); ld.energy = 3.0; ld.shadow_soft_size = 0.05
    lo = bpy.data.objects.new('phL', ld); sc.collection.objects.link(lo); lo.parent = p; lo.location = (0, 0, 0.08)
    return [p, s, lo]
PL = plans(arm)
def _rng(k): a = bpy.data.actions[arm['actions'][k]]; return a.frame_range
w0, w1 = _rng('walk'); i0, i1 = _rng('idle')
NW_ = int(os.environ.get('NWALK', '10'))
def _calm(P, k=float(os.environ.get('LEGAMP', '0.5'))):   # long legs: a natural stride, not the chibi high-kick
    for b in ('leg-left', 'leg-right'):
        l, q, sc_ = P[b]; ax, an_ = q.to_axis_angle(); P[b] = (l, Quaternion(ax, an_*k), sc_)
    return P
PL['walk'] = [(_calm(pose_of(arm, 'walk', w0 + (w1 - w0)*k/NW_)), {}, 0, 0) for k in range(NW_)]
# idle breathing: Kenney idle + a tiny chest rise / head settle
PL['idle'] = [(pose_of(arm, 'idle', i0 + (i1 - i0)*k/8), {'torso': qx(-1.5*math.sin(k/8*2*math.pi)), 'head': qx(1.2*math.sin(k/8*2*math.pi + 0.6))}, 0, 0) for k in range(8)]

HT = float(os.environ.get('HEADT', '34'))
_i0 = pose_of(arm, 'idle', i0)
PL['hp'] = [(_i0, {'head': qz(HT)}, 0, 0)]
PL['hm'] = [(_i0, {'head': qz(-HT)}, 0, 0)]
def _sw(k, n): return math.sin(k / n * 2 * math.pi)
PL['idleT'] = [(pose_of(arm, 'idle', i0 + (i1 - i0) * k / 8), {'torso': qx(-1.5 * _sw(k, 8)), 'head': qz(HT) @ qx(1.2 * math.sin(k / 8 * 2 * math.pi + 0.6))}, 0, 0) for k in range(8)]
PL['walkT'] = [(_calm(pose_of(arm, 'walk', w0 + (w1 - w0) * k / NW_)), {'head': qz(HT * 0.8)}, 0, 0) for k in range(NW_)]
SITF = int(os.environ.get('SITF', '4'))
_sit = pose_of(arm, 'sit', SITF); _hb = pose_of(arm, 'holding-both', 4)
PL['sit'] = [(_sit, {'head': qx(float(os.environ.get('SITH', '18')))}, 0, 0)]
PL['sith'] = [(blend(_sit, _hb, 0.6), {'head': qx(float(os.environ.get('SITH', '18')))}, 0, 0)]
PL['sitb'] = [(_hb, {'head': qx(float(os.environ.get('SITH', '18')))}, 0, 0)]
if os.environ.get('LETTER'):
    _lm = bpy.data.materials.new('letter'); _lm.use_nodes = True; _lb = _lm.node_tree.nodes['Principled BSDF']; _lb.inputs['Base Color'].default_value = tuple(float(v) for v in os.environ.get('LETCOL', '0.86,0.80,0.66').split(',')) + (1,); _lb.inputs['Roughness'].default_value = 0.8
    bpy.ops.mesh.primitive_cube_add(size=1); LET = bpy.context.object; LET.name = 'letter'; LET.scale = tuple(float(v) for v in os.environ.get('LET_S', '0.20,0.006,0.14').split(',')); LET.data.materials.append(_lm)
    bpy.ops.mesh.primitive_cube_add(size=1); LET2 = bpy.context.object; LET2.name = 'letterfold'; LET2.scale = (0.001, 0.001, 0.001); LET2.data.materials.append(_lm)
BODY = [o for o in meshes if o.type == 'MESH' and 'body' in o.name]
def ground(dz):
    # feet planted: shift the rig so the lowest evaluated body vertex sits on the floor (z = 0)
    root.location = (0, 0, 0); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    zmin = 9
    for o in BODY:
        e = o.evaluated_get(dg); m = e.to_mesh(); M = e.matrix_world
        zmin = min(zmin, min((M @ v.co).z for v in m.vertices)); e.to_mesh_clear()
    root.location = (0, 0, -zmin + (dz if dz > 0 else 0))
PHONE = phone_prop()
if os.environ.get('MEASURE'):   # stride calibration: travel of the planted (lowest) foot along the facing axis over one cycle
    root.rotation_euler = (0, 0, 0); dg = None; ys = []
    for k, (P, ex, dz, fwd) in enumerate(PL['walk']):
        apply(arm, P, ex); ground(0); dg = bpy.context.evaluated_depsgraph_get()
        e = BODY[0].evaluated_get(dg); m = e.to_mesh(); M = e.matrix_world; pts = [M @ v.co for v in m.vertices]
        zl = min(p.z for p in pts); foot = [p for p in pts if p.z < zl + 0.02]
        ys.append((sum(p.y for p in foot)/len(foot), sum(p.x for p in foot)/len(foot))); e.to_mesh_clear()
    print('MEASURE', [round(y, 3) for y, x in ys], 'span', round(max(y for y, x in ys) - min(y for y, x in ys), 3))
    sys.exit(0)
if os.environ.get('LIST_BONES'):
    print('BONES', [b.name for b in arm.pose.bones])
    for k in ('sit', 'holding-both', 'pick-up', 'crouch'):
        a = bpy.data.actions[arm['actions'][k]]; print('RANGE', k, tuple(a.frame_range))
    sys.exit(0)
for an in ANIMS:
    for dn in DIRS:
        root.rotation_euler = (0, 0, R(ROT[dn])); yaw = R(ROT[dn])
        for k, (P, ex, dz, fwd) in enumerate(PL[an][:int(os.environ.get('NMAX', 99))]):
            apply(arm, P, ex)
            # forward offset in the facing direction (character faces -Y at rz=0, i.e. towards the camera)
            ground(dz)
            blade.hide_render = True; hair(an, k)
            for o in PHONE: o.hide_render = (an != 'phone')
            if os.environ.get('LETTER') and an in ('sith', 'sitb'):
                dg2 = bpy.context.evaluated_depsgraph_get()
                def bw(bn, tail=True):
                    pb = arm.pose.bones[bn]; return arm.matrix_world @ (pb.tail if tail else pb.head)
                hl, hr = bw('arm-left'), bw('arm-right'); mid = (hl + hr) / 2
                LET.location = mid + Vector((0, float(os.environ.get('LET_DY', '-0.17')), float(os.environ.get('LET_DZ', '-0.02')))); LET.rotation_euler = (R(float(os.environ.get('LET_RX', '-20'))), 0, 0)
                LET2.location = LET.location + Vector((0, -0.004, 0.0)); LET2.rotation_euler = (R(float(os.environ.get('LET_RX', '-20')) + 25), 0, 0)
                print('HANDS', tuple(round(v, 3) for v in hl), tuple(round(v, 3) for v in hr))
            render(os.path.join(OUT, '%s_%s_%02d.png' % (an, dn, k)))
print('DONE noor10')
