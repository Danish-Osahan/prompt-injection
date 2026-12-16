# Mailroom / Sorting Hall: art preview scene. Standalone (outside the game repo). Game sprite camera: ortho 8.4, pitch 38 deg, yaw 0.
# LAYER=plate  -> the room (belts at phase 0)            LAYER=belt PH=k -> only the belt decks+ribs (transparent), phase k of 6
import bpy, math, sys, os, json
from mathutils import Vector
R = math.radians
LAYER = os.environ.get("LAYER", "plate"); PH = int(os.environ.get("PH", 0)); SAMPLES = int(os.environ.get("SAMPLES", 32)); SS = int(os.environ.get("SS", 1))
OUT = os.environ.get("OUT", "/workspace/repos/prompt-injection/art/render/mailroom/sorting/plate.png")
FK = '/workspace/games/_downloads/furniture-kit/Models/GLTF format/'
PXU = 1280 / 8.4
CY = 0.6
def L3(c): return tuple(((v / 255) ** 2.2) for v in c)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.film_transparent = (LAYER != 'plate')
sc.render.image_settings.color_mode = 'RGBA'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.006, 0.010, 0.016, 1)
def mat(name, rgb, rough=0.7, metal=0.0, emit=0.0, emit_rgb=None, bump=0.0, scale=40):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*L3(rgb), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*L3(emit_rgb or rgb), 1); b.inputs['Emission Strength'].default_value = emit
    if bump:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 6
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = 0.02
        nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m
GROUP = {}
def box(name, loc, size, m, rot=(0, 0, 0), bevel=0.0, grp=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0)); o = bpy.context.object; o.name = name; o.scale = size
    o.rotation_euler = rot; o.location = loc; o.data.materials.append(m)
    if bevel:
        md = o.modifiers.new('bv', 'BEVEL'); md.width = bevel; md.segments = 2; md.limit_method = 'ANGLE'
    GROUP.setdefault(grp or 'room', []).append(o); return o
def cyl(name, loc, r, d, m, axis='x', grp=None, verts=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=loc); o = bpy.context.object; o.name = name
    if axis == 'x': o.rotation_euler = (0, R(90), 0)
    elif axis == 'y': o.rotation_euler = (R(90), 0, 0)
    o.data.materials.append(m); bpy.ops.object.shade_smooth(); GROUP.setdefault(grp or 'room', []).append(o); return o
def glb(path, loc=(0, 0, 0), rotz=0.0, scale=1.0):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); new = [o for o in bpy.data.objects if o not in before]
    top = [o for o in new if o.parent is None]
    h = bpy.data.objects.new('h', None); sc.collection.objects.link(h)
    for o in top: o.parent = h
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in new if o.type == 'MESH' for c in o.bound_box]
    cx = (min(p.x for p in pts) + max(p.x for p in pts)) / 2; cy = (min(p.y for p in pts) + max(p.y for p in pts)) / 2; z0 = min(p.z for p in pts)
    for o in top: o.location = o.location - Vector((cx, cy, z0))
    h.location = loc; h.rotation_euler = (0, 0, rotz); h.scale = (scale,) * 3
    GROUP.setdefault('room', []).extend([o for o in new if o.type == 'MESH']); return h
def light(kind, loc, energy, col, size=0.5, rot=(0, 0, 0), shadow=True, spot=None):
    ld = bpy.data.lights.new(kind, kind); ld.energy = energy; ld.color = col; ld.use_shadow = shadow
    if kind == 'AREA': ld.size = size
    if kind == 'POINT': ld.shadow_soft_size = size
    if kind == 'SUN': ld.angle = R(size)
    if kind == 'SPOT': ld.spot_size = R(spot or 80); ld.spot_blend = 0.6; ld.shadow_soft_size = size
    o = bpy.data.objects.new(kind, ld); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = rot; return o


# =====================================================================  HALL v2  (warm pools against a cold room)
PARENT = None
_box0 = box; _cyl0 = cyl
def box(name, loc, size, m, rot=(0, 0, 0), bevel=0.0, grp=None):
    o = _box0(name, loc, size, m, rot, bevel, grp)
    if PARENT is not None: o.parent = PARENT
    return o
def cyl(name, loc, r, d, m, axis='x', grp=None, verts=24):
    o = _cyl0(name, loc, r, d, m, axis, grp, verts)
    if PARENT is not None: o.parent = PARENT
    return o
def holder(loc, rotz=0.0):
    h = bpy.data.objects.new('hold', None); sc.collection.objects.link(h); h.location = loc; h.rotation_euler = (0, 0, rotz)
    if PARENT is not None: h.parent = PARENT
    return h
import bmesh, random
random.seed(21)
def lathe(name, prof, m, loc, segs=8, solid=0.0, shadow=True, grp=None, smooth=False):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    vs = [bm.verts.new((r_, 0, z_)) for r_, z_ in prof]
    for a, b in zip(vs[:-1], vs[1:]): bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=2 * math.pi, steps=segs)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.location = loc; o.data.materials.append(m)
    if smooth:
        for p_ in me.polygons: p_.use_smooth = True
    if solid:
        md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = solid; md.offset = -1
    o.visible_shadow = shadow
    if PARENT is not None: o.parent = PARENT
    GROUP.setdefault(grp or 'room', []).append(o); return o
def sphere(name, loc, size, m, segs=24, grp=None, smooth=True):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=segs // 2, radius=1, location=loc); o = bpy.context.object; o.name = name; o.scale = size; o.data.materials.append(m)
    if smooth: bpy.ops.object.shade_smooth()
    if PARENT is not None: o.parent = PARENT
    GROUP.setdefault(grp or 'room', []).append(o); return o
def tile_mat(name, c1, c2, mortar, bw=1.2, rh=0.6, ms=0.010, rough=0.42, wear=0.30):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); tc = nt.nodes.new('ShaderNodeNewGeometry')
    br = nt.nodes.new('ShaderNodeTexBrick'); br.offset = 0.0; br.offset_frequency = 2
    for k, c in (('Color1', c1), ('Color2', c2), ('Mortar', mortar)): br.inputs[k].default_value = (*L3(c), 1)
    br.inputs['Scale'].default_value = 1.0; br.inputs['Mortar Size'].default_value = ms; br.inputs['Mortar Smooth'].default_value = 0.05
    br.inputs['Brick Width'].default_value = bw; br.inputs['Row Height'].default_value = rh; br.inputs['Bias'].default_value = 0.0
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.7, 14, 1)
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.0; nz.inputs['Detail'].default_value = 5; nz.inputs['Roughness'].default_value = 0.6
    nz2 = nt.nodes.new('ShaderNodeTexNoise'); nz2.inputs['Scale'].default_value = 1.1; nz2.inputs['Detail'].default_value = 2
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = 0.38; cr.color_ramp.elements[1].position = 0.66
    cr.color_ramp.elements[0].color = (1 - wear, 1 - wear, 1 - wear, 1); cr.color_ramp.elements[1].color = (1, 1, 1, 1)
    mx = nt.nodes.new('ShaderNodeMixRGB'); mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1.0
    mx2 = nt.nodes.new('ShaderNodeMixRGB'); mx2.blend_type = 'MULTIPLY'; mx2.inputs[0].default_value = 0.5
    rr = nt.nodes.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = rough - 0.14; rr.inputs['To Max'].default_value = rough + 0.20
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.01; bp.invert = True
    L = nt.links.new
    L(tc.outputs['Position'], br.inputs['Vector']); L(tc.outputs['Position'], mp.inputs['Vector']); L(mp.outputs['Vector'], nz.inputs['Vector']); L(tc.outputs['Position'], nz2.inputs['Vector'])
    L(nz.outputs['Fac'], cr.inputs['Fac']); L(br.outputs['Color'], mx.inputs[1]); L(cr.outputs['Color'], mx.inputs[2])
    L(mx.outputs['Color'], mx2.inputs[1]); L(nz2.outputs['Color'], mx2.inputs[2]); L(mx2.outputs['Color'], bs.inputs['Base Color'])
    L(nz.outputs['Fac'], rr.inputs['Value']); L(rr.outputs['Result'], bs.inputs['Roughness']); L(br.outputs['Fac'], bp.inputs['Height']); L(bp.outputs['Normal'], bs.inputs['Normal'])
    bs.inputs['Specular IOR Level'].default_value = 0.5
    L(bs.outputs['BSDF'], out.inputs['Surface']); return m
def wood_mat(name, c1, c2, rough=0.55, scale=14, stretch=(1, 1, 1)):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.inputs['Scale'].default_value = scale; wv.inputs['Distortion'].default_value = 4.0; wv.inputs['Detail'].default_value = 3
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (*L3(c1), 1); cr.color_ramp.elements[1].color = (*L3(c2), 1)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], wv.inputs['Vector']); nt.links.new(wv.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough; return m
def deep_mat():
    m = bpy.data.materials.new('deep'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*L3((16, 24, 30)), 1); b.inputs['Roughness'].default_value = 0.8
    tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.0; mr.inputs['From Max'].default_value = -DEPTH
    cr = nt.nodes.new('ShaderNodeValToRGB'); e = cr.color_ramp.elements; e[0].position = 0.0; e[0].color = (0, 0, 0, 1); e[1].position = 1.0; e[1].color = (*L3((70, 160, 178)), 1)
    mid = e.new(0.55); mid.color = (*L3((8, 16, 20)), 1); mid2 = e.new(0.82); mid2.color = (*L3((22, 62, 74)), 1)
    L = nt.links.new; L(tc.outputs['Object'], sp.inputs['Vector']); L(sp.outputs['Z'], mr.inputs['Value']); L(mr.outputs['Result'], cr.inputs['Fac'])
    L(cr.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 0.7; return m
# ------------------------------------------------ materials
floorM = tile_mat('floorM', (78, 96, 108), (70, 88, 100), (26, 36, 46), 0.8, 0.8, 0.010, 0.36, 0.32)
floorM2 = tile_mat('floorM2', (76, 94, 106), (68, 86, 98), (26, 36, 46), 0.8, 0.8, 0.010, 0.36, 0.32)
plaster = mat('plaster', (74, 98, 112), 0.8, bump=0.03, scale=22)
wainM = mat('wainM', (36, 54, 62), 0.55, bump=0.01, scale=40)
trim = mat('trim', (170, 132, 78), 0.35, 0.8)
steel = mat('steel', (132, 148, 156), 0.34, 0.8); steelD = mat('steelD', (74, 86, 94), 0.42, 0.7); rubber = mat('rubber', (26, 30, 36), 0.55)
rib = mat('rib', (86, 100, 108), 0.4, 0.3); brass = mat('brass', (205, 160, 84), 0.3, 0.9); cubfr = mat('cubfr', (112, 128, 132), 0.45, 0.5); cubin = mat('cubin', (12, 17, 22), 0.9)
kraft = mat('kraft', (186, 154, 112), 0.8); kraft2 = mat('kraft2', (160, 134, 100), 0.85); cream = mat('cream', (232, 224, 194), 0.75); ink = mat('ink', (30, 32, 38), 0.7)
paper = mat('paper', (226, 220, 200), 0.8); pink = mat('pink', (204, 120, 110), 0.8); blue_env = mat('blue_env', (130, 158, 178), 0.8)
warmglow = mat('warmglow', (255, 190, 110), 0.5, emit=7.0, emit_rgb=(255, 176, 96)); dark = mat('dark', (6, 8, 10), 0.9)
exitg = mat('exitg', (120, 220, 215), 0.5, emit=0.9, emit_rgb=(90, 200, 195)); glass = mat('glass', (200, 225, 235), 0.1)
canvasM = mat('canvasM', (150, 142, 116), 0.95, bump=0.25, scale=240); canvasD = mat('canvasD', (98, 100, 90), 0.95, bump=0.25, scale=240)
twine = mat('twine', (112, 84, 54), 0.9); cork = mat('cork', (176, 128, 84), 0.9, bump=0.5, scale=160)
oak = wood_mat('oak', (96, 66, 42), (126, 90, 58), 0.5, 18, (1, 6, 1)); walnut = wood_mat('walnut', (52, 34, 24), (74, 50, 36), 0.4, 14, (1, 5, 1))
pine = wood_mat('pine', (70, 54, 38), (92, 70, 48), 0.7, 22, (1, 7, 1))
rugM = mat('rugM', (70, 34, 34), 0.95, bump=0.3, scale=200); rugF = mat('rugF', (48, 26, 28), 0.95, bump=0.3, scale=200); rugL = mat('rugL', (196, 168, 118), 0.9)
runnerM = mat('runnerM', (30, 56, 62), 0.9, bump=0.2, scale=160); runnerL = mat('runnerL', (70, 104, 106), 0.8)
ochre = mat('ochre', (184, 142, 72), 0.6); deep = None
DEPTH = 5.0; deep = deep_mat()
lampGreen = mat('lampGreen', (60, 130, 98), 0.2, emit=1.4, emit_rgb=(90, 190, 130)); enamel = mat('enamel', (82, 142, 138), 0.22, 0.25); enamelB = mat('enamelB', (176, 112, 66), 0.22, 0.25)
shadeIn = mat('shadeIn', (255, 210, 150), 0.5, emit=2.6, emit_rgb=(255, 190, 120)); bulb = mat('bulb', (255, 230, 190), 0.5, emit=40.0, emit_rgb=(255, 214, 160))
opal = mat('opal', (240, 196, 140), 0.35, emit=2.1, emit_rgb=(255, 178, 104)); lipglow = mat('lipglow', (255, 220, 170), 0.4, emit=9.0, emit_rgb=(255, 206, 150))
ledM = mat('ledM', (120, 220, 215), 0.5, emit=2.2, emit_rgb=(90, 210, 205)); amberLed = mat('amberLed', (255, 170, 70), 0.5, emit=5, emit_rgb=(255, 150, 60))
# ------------------------------------------------ floor + chute
YB, YF = 2.6, -3.7; CHX = 0.5
MID = (YB + YF) / 2; LEN = YB - YF
box('slabW', ((-5.2 - CHX) / 2, MID, -0.15), (5.2 - CHX, LEN, 0.3), floorM, bevel=0.012)
box('slabE', ((5.2 + CHX) / 2, MID, -0.15), (5.2 - CHX, LEN, 0.3), floorM2, bevel=0.012)
box('ch_back', (0, YB - 0.04, -DEPTH / 2), (2 * CHX, 0.08, DEPTH), deep)
box('ch_floor', (0, MID, -DEPTH), (2 * CHX, LEN, 0.05), mat('chfl', (40, 90, 100), 0.6, emit=0.3, emit_rgb=(50, 130, 150)))
for sx in (-1, 1): box('ch_side', (sx * CHX, MID, -DEPTH / 2), (0.02, LEN, DEPTH), steelD)
# ladder on the back wall of the shaft (rails + rungs), receding into the dark
for sx in (-1, 1): box('ch_rail', (sx * 0.32, YB - 0.1, -DEPTH / 2), (0.035, 0.035, DEPTH), steelD)
z_ = -0.25
while z_ > -DEPTH + 0.2:
    box('ch_rung', (0, YB - 0.1, z_), (0.64, 0.025, 0.025), steelD); z_ -= 0.3
for zz in (-1.1, -2.3, -3.5):
    box('ch_lamp', (0.42, YB - 0.085, zz), (0.07, 0.02, 0.12), amberLed); box('ch_lamp', (-0.42, YB - 0.085, zz), (0.07, 0.02, 0.12), amberLed)
# cross-beams with a thin teal LED strip, at three depths and along the shaft (they sell the depth when seen through the gap)
for by_, bz in ((1.9, -1.0), (-0.3, -1.9), (-2.4, -2.9)):
    box('ch_beam', (0, by_, bz), (2 * CHX, 0.10, 0.07), steelD); box('ch_led', (0, by_ - 0.02, bz + 0.039), (2 * CHX - 0.1, 0.012, 0.006), ledM)
# raised kerb along both lips, with ochre chevron paint on the slab next to it
for sx in (-1, 1):
    box('kerb', (sx * (CHX + 0.04), MID, 0.03), (0.08, LEN, 0.06), steel, bevel=0.012)
    yy = YF + 0.1
    while yy < YB - 0.1:
        box('chev', (sx * (CHX + 0.145), yy, 0.003), (0.09, 0.03, 0.003), ochre, (0, 0, R(38 * sx))); yy += 0.15
# floor extras: painted bay lines, rubber runner (west aisle), rug (east station), pallet (SE), grate, a cable cover
def paint_line(x0, x1, y, wd=0.032): box('paint', ((x0 + x1) / 2, y, 0.003), (abs(x1 - x0), wd, 0.003), mat('paintm', (176, 168, 128), 0.7))
def paint_v(x, y0, y1, wd=0.032): box('paint', (x, (y0 + y1) / 2, 0.003), (wd, abs(y1 - y0), 0.003), mat('paintm2', (176, 168, 128), 0.7))
for by in ():
    for sy in (-1, 1):
        paint_line(-4.4, -CHX - 0.2, by + sy * 0.52); paint_line(CHX + 0.2, 4.4, by + sy * 0.52)
# [trim] paint_line(1.45, 3.15, -1.05); paint_line(1.45, 3.15, 0.65); paint_v(1.45, -1.05, 0.65); paint_v(3.15, -1.05, 0.65)
box('runner', (-2.95, 1.9, 0.007), (3.5, 0.66, 0.014), runnerM, bevel=0.004)
for sy in (-1, 1): box('runnerL', (-2.95, 1.9 + sy * 0.27, 0.0155), (3.5, 0.025, 0.003), runnerL)
RUGC = (2.3, -0.2)
# [trim] box('rug', (RUGC[0], RUGC[1], 0.008), (1.36, 1.36, 0.016), rugM, bevel=0.004)
# [trim] box('rugin', (RUGC[0], RUGC[1], 0.0175), (1.04, 1.04, 0.003), rugF)
# [trim] for k, (w_, h_) in enumerate(((1.20, 1.20), (0.92, 0.92))):
# [trim]     for sx in (-1, 1): box('rugl', (RUGC[0] + sx * w_ / 2, RUGC[1], 0.0165), (0.014, h_, 0.003), rugL)
# [trim]     for sy in (-1, 1): box('rugl', (RUGC[0], RUGC[1] + sy * h_ / 2, 0.0165), (w_, 0.014, 0.003), rugL)
# [trim] for i in range(14):
# [trim]     for sx in (-1, 1): box('fringe', (RUGC[0] + sx * 0.72, RUGC[1] - 0.63 + i * 0.097, 0.007), (0.07, 0.016, 0.004), rugL)
# pallet (SE beat): boards on three runners
PAL = (2.95, -2.6)
# [trim] for i in range(7): box('pboard', (PAL[0], PAL[1] - 0.36 + i * 0.12, 0.125), (1.06, 0.095, 0.026), pine, (0, 0, R(random.uniform(-0.4, 0.4))), 0.004)
# [trim] for sx in (-0.42, 0, 0.42): box('prun', (PAL[0] + sx, PAL[1], 0.06), (0.1, 0.86, 0.1), pine, bevel=0.004)
# drain grate and a cable cover
# [trim] for i in range(9): box('grate', (-3.95, -3.0 + i * 0.045, 0.002), (0.46, 0.02, 0.004), dark)
# [trim] box('gratef', (-3.95, -2.8, 0.004), (0.5, 0.42, 0.004), steelD)
# [trim] for i in range(9): box('grate2', (-3.95, -3.0 + i * 0.045, 0.007), (0.44, 0.02, 0.004), dark)

# ------------------------------------------------ back wall
box('wall', (0, YB + 0.15, 0.9), (10.6, 0.3, 1.8), plaster)
box('wain', (0, YB - 0.012, 0.16), (10.6, 0.03, 0.32), wainM)
for gx in [x * 0.45 - 4.95 for x in range(23)]: box('wgroove', (gx, YB - 0.03, 0.16), (0.012, 0.01, 0.28), dark)
box('wtrim', (0, YB - 0.02, 0.325), (10.6, 0.04, 0.025), trim, bevel=0.005); box('skirt', (0, YB - 0.022, 0.025), (10.6, 0.04, 0.05), steelD)
NC = 16; CW = 0.3; X0 = -NC * CW / 2; rows_z = [0.30, 0.58, 0.86, 1.14]
LABELS = []
box('cub_back', (0, YB - 0.01, 0.72), (NC * CW + 0.06, 0.02, 0.9), cubin)
SK = (7, 8)
def bank(c0, c1):
    xa = X0 + c0 * CW - 0.012; xb = X0 + (c1 + 1) * CW + 0.012
    for z in rows_z: box('shelf', ((xa + xb) / 2, YB - 0.15, z), (xb - xa, 0.30, 0.026), cubfr, bevel=0.004)
    for i in range(c0, c1 + 2): box('div', (X0 + i * CW, YB - 0.15, 0.72), (0.02, 0.30, 0.88), cubfr)
    box('bankcap', ((xa + xb) / 2, YB - 0.15, 1.28), (xb - xa, 0.30, 0.03), cubfr, bevel=0.004)
bank(0, 6); bank(9, 15)
letters = 'ABCDEFGHIJKLMNOP'
for r_ in range(3):
    for c in range(NC):
        if c in SK: continue
        cx = X0 + (c + 0.5) * CW; z = rows_z[r_] + 0.013
        if r_ == 0:
            box('lab', (cx, YB - 0.302, rows_z[0] - 0.035), (0.20, 0.004, 0.065), cream)
            LABELS.append(dict(x=cx, y=YB - 0.3045, z=rows_z[0] - 0.035, w=0.20, h=0.065, t=letters[c]))
        u = random.random()
        if u < 0.24:   # envelopes standing in the pigeonhole, edges toward the camera: varied heights, some leaning
            n = random.choice([2, 3, 4]); xo = -0.075
            for k in range(n):
                hh = random.uniform(0.12, 0.17)
                box('env', (cx + xo + k * 0.045 + random.uniform(-0.01, 0.01), YB - 0.17, rows_z[r_] + 0.013 + hh / 2), (0.034, 0.17, hh), random.choice([kraft, kraft2, paper, blue_env, kraft]), (0, 0, random.uniform(-0.05, 0.05)), 0.003)
        elif u < 0.30:   # a tied bundle lying flat
            for k in range(4): box('benv', (cx + random.uniform(-0.01, 0.01), YB - 0.16, rows_z[r_] + 0.021 + k * 0.012), (0.2, 0.15, 0.011), random.choice([kraft, paper, kraft2]), (0, 0, random.uniform(-0.06, 0.06)), 0.002)
            box('tie', (cx, YB - 0.16, rows_z[r_] + 0.04), (0.012, 0.16, 0.05), twine)
# the lit cubby (SLOT IS ONE)
LIT = 3; lx = X0 + (LIT + 0.5) * CW; lz = rows_z[1] + 0.15
box('lit_back', (lx, YB - 0.025, lz), (CW - 0.04, 0.006, 0.24), warmglow); LIT_POS = (lx, YB - 0.30, lz)
light('POINT', (lx, YB - 0.14, lz), 18, (1.0, 0.70, 0.40), 0.05)
# brass pneumatic tube + brackets + capsule
TZ = 1.38
cyl('tube', (0, YB - 0.1, TZ), 0.045, 10.6, brass, 'x')
for bx in (-4.2, -2.8, -1.4, 0.0, 1.4, 2.8, 4.2):
    box('brk', (bx, YB - 0.055, TZ - 0.02), (0.04, 0.08, 0.1), steelD, bevel=0.005); cyl('band', (bx, YB - 0.1, TZ), 0.052, 0.035, steel, 'x')
for jx in (-3.5, 1.9): cyl('joint', (jx, YB - 0.1, TZ), 0.056, 0.05, brass, 'x')
CAP_X = -0.9
# [trim] cyl('capsule', (CAP_X, YB - 0.1, TZ), 0.036, 0.34, glass, 'x'); cyl('capsule_in', (CAP_X, YB - 0.1, TZ), 0.02, 0.28, mat('capin', (230, 220, 190), 0.7, emit=0.8, emit_rgb=(240, 220, 170)), 'x')
# [trim] for dx in (-0.18, 0.18): cyl('capcap', (CAP_X + dx, YB - 0.1, TZ), 0.04, 0.03, steelD, 'x')
# the station clock (regulator): walnut case in the middle bay, above the shaft
CK = (0.0, YB - 0.03)
box('ck_case', (0, CK[1] - 0.04, 0.88), (0.60, 0.09, 1.10), walnut, bevel=0.012); box('ck_hood', (0, CK[1] - 0.075, 1.5 - 0.05), (0.66, 0.06, 0.07), walnut, bevel=0.012)
box('ck_door', (0, CK[1] - 0.092, 0.64), (0.34, 0.012, 0.52), mat('ckdoor', (24, 20, 18), 0.3), bevel=0.004)
box('ck_pend', (0, CK[1] - 0.10, 0.64), (0.012, 0.004, 0.46), brass); box('ck_bob', (0, CK[1] - 0.10, 0.50), (0.12, 0.006, 0.11), brass, bevel=0.003)
box('ck_bezel', (0, CK[1] - 0.09, 1.08), (0.46, 0.014, 0.46), brass, bevel=0.01); box('ck_dial', (0, CK[1] - 0.099, 1.08), (0.40, 0.006, 0.40), cream, bevel=0.01)
for k in range(12):
    a = k / 12 * 2 * math.pi; ln = 0.045 if k % 3 == 0 else 0.025
    rr = 0.165 - ln / 2
    box('tick', (math.sin(a) * rr, CK[1] - 0.104, 1.08 + math.cos(a) * rr), (0.012 if k % 3 == 0 else 0.007, 0.004, ln), ink, (0, -a, 0))
def hand(ang, ln, wd):
    box('hand', (math.sin(ang) * ln / 2, CK[1] - 0.108, 1.08 + math.cos(ang) * ln / 2), (wd, 0.004, ln), ink, (0, -ang, 0))
hand(R(30 * 11 + 47 * 0.5), 0.10, 0.016); hand(R(47 * 6), 0.15, 0.010)
light('POINT', (0, YB - 0.4, 1.0), 9, (1.0, 0.76, 0.5), 0.1)
# doorways (west in, east out with a reader and a lintel sign)
def doorway(cx, glow):
    box('dframe_l', (cx - 0.36, YB - 0.02, 0.5), (0.07, 0.1, 1.0), steelD, bevel=0.01); box('dframe_r', (cx + 0.36, YB - 0.02, 0.5), (0.07, 0.1, 1.0), steelD, bevel=0.01)
    box('dframe_t', (cx, YB - 0.02, 1.0), (0.79, 0.1, 0.07), steelD, bevel=0.01); box('dhole', (cx, YB + 0.02, 0.48), (0.65, 0.04, 0.96), dark)
    if glow: box('dglow', (cx, YB - 0.01, 0.48), (0.6, 0.01, 0.9), exitg)
    box('sign', (cx, YB - 0.045, 1.16), (0.5, 0.03, 0.12), mat('signm', (28, 44, 50), 0.4, 0.2, emit=0.4 if glow else 0.0, emit_rgb=(90, 200, 195)), bevel=0.006)
doorway(-3.65, False); doorway(3.65, True)
LABELS.append(dict(x=-3.65, y=YB - 0.062, z=1.16, w=0.44, h=0.07, t='IN', sign=1)); LABELS.append(dict(x=3.65, y=YB - 0.062, z=1.16, w=0.44, h=0.07, t='DEAD LETTERS', sign=2))
box('reader', (3.12, YB - 0.04, 0.62), (0.1, 0.06, 0.16), steelD, bevel=0.008); box('reader_led', (3.12, YB - 0.075, 0.67), (0.04, 0.01, 0.025), amberLed)
# notice board (east) and route chart (west), pipes
# [trim] box('nb_frame', (2.88, YB - 0.03, 0.88), (0.64, 0.04, 0.58), walnut, bevel=0.01); box('nb_cork', (2.88, YB - 0.052, 0.88), (0.58, 0.012, 0.52), cork)
# [trim] for k, (px_, pz_, pw, ph, pc) in enumerate(((2.70, 0.98, 0.17, 0.22, paper), (2.92, 1.0, 0.15, 0.17, pink), (3.06, 0.80, 0.13, 0.19, paper), (2.76, 0.74, 0.15, 0.14, blue_env))):
# [trim]     box('note', (px_, YB - 0.062, pz_), (pw, 0.004, ph), pc, (0, R(random.uniform(-3, 3)), R(random.uniform(-6, 6)))); box('pin', (px_, YB - 0.067, pz_ + ph / 2 - 0.02), (0.014, 0.012, 0.014), mat('pinm', (180, 50, 44), 0.4))
# [trim] box('ch_frame', (-2.95, YB - 0.03, 0.88), (0.62, 0.04, 0.5), steelD, bevel=0.01); box('ch_paper', (-2.95, YB - 0.052, 0.88), (0.56, 0.012, 0.44), mat('chartp', (176, 170, 146), 0.8))
# [trim] LABELS.append(dict(x=-2.95, y=YB - 0.0585, z=0.88, w=0.54, h=0.42, t='CHART', chart=1))
# [trim] cyl('conduitW', (-3.5, YB - 0.05, 1.2), 0.02, 2.0, steelD, 'x'); cyl('conduitE', (3.4, YB - 0.05, 1.2), 0.02, 2.4, steelD, 'x')
# [trim] box('jbox', (-2.6, YB - 0.06, 1.2), (0.12, 0.07, 0.12), steelD, bevel=0.008); box('jbox2', (2.4, YB - 0.06, 1.2), (0.12, 0.07, 0.12), steelD, bevel=0.008)
# [trim] box('vent', (-4.05, YB - 0.04, 0.5), (0.36, 0.05, 0.3), steelD, bevel=0.008)
# [trim] for k in range(6): box('ventsl', (-4.05, YB - 0.067, 0.4 + k * 0.04), (0.3, 0.008, 0.018), dark)
# ------------------------------------------------ belts: deck + ribs (re-rendered per phase)
BX0, BX1 = -1.9, 1.9; BD = 0.56; BZ = 0.2; RIBP = 0.2; PHN = 8
def belt(by, motor_side):
    for sy in (-1, 1):
        box('rail', ((BX0 + BX1) / 2, by + sy * (BD / 2 + 0.03), BZ - 0.01), (BX1 - BX0 + 0.1, 0.06, 0.15), steel, bevel=0.012, grp='beltframe')
        box('railtop', ((BX0 + BX1) / 2, by + sy * (BD / 2 + 0.03), BZ + 0.066), (BX1 - BX0 + 0.1, 0.03, 0.012), trim, bevel=0.004, grp='beltframe')
        for k in range(9): box('rivet', (BX0 + 0.1 + k * 0.45, by + sy * (BD / 2 + 0.0), BZ + 0.02), (0.022, 0.012, 0.022), brass, grp='beltframe')
    for ex in (BX0, BX1): cyl('drum', (ex, by, BZ - 0.035), 0.085, BD, steelD, 'y', grp='beltframe', verts=12)
    for ex in (-1.6, 1.6):
        for sy in (-1, 1): box('leg', (ex, by + sy * (BD / 2 + 0.03), BZ / 2 - 0.05), (0.06, 0.05, BZ + 0.1), steelD, bevel=0.008, grp='beltframe')
    mx = BX1 + 0.17 if motor_side > 0 else BX0 - 0.17
    box('motor', (mx, by, 0.12), (0.26, 0.34, 0.2), steelD, bevel=0.02, grp='beltframe'); box('motorcap', (mx, by, 0.235), (0.2, 0.28, 0.03), steel, bevel=0.01, grp='beltframe')
    box('motorled', (mx, by - 0.175, 0.15), (0.03, 0.01, 0.03), amberLed, grp='beltframe')
    box('deck', ((BX0 + BX1) / 2, by, BZ - 0.012), (BX1 - BX0, BD, 0.03), rubber, grp='belt')
    n = int((BX1 - BX0) / RIBP) + 3
    for i in range(n):
        x = BX0 - RIBP + i * RIBP - PH * RIBP / PHN
        if x < BX0 + 0.02 or x > BX1 - 0.02: continue
        box('rib', (x, by, BZ + 0.014), (0.05, BD - 0.02, 0.022), rib, bevel=0.006, grp='belt')
belt(1.1, 1); belt(-1.5, -1)
# ------------------------------------------------ props
def bundle(x, y, z, n=8, rz=0.0, w=0.2, d=0.14):
    h = holder((x, y, z), rz); global PARENT; old = PARENT; PARENT = h
    for k in range(n): box('benv', (random.uniform(-0.008, 0.008), random.uniform(-0.008, 0.008), 0.005 + k * 0.0095), (w, d, 0.009), random.choice([kraft, paper, kraft2, kraft, blue_env]), (0, 0, random.uniform(-0.05, 0.05)), 0.002)
    tz = 0.01 + n * 0.0095
    box('twine', (0, 0, tz / 2), (0.011, d + 0.012, tz + 0.006), twine); box('twine', (0, 0, tz / 2), (w + 0.012, 0.011, tz + 0.006), twine)
    box('knot', (0, 0, tz + 0.006), (0.03, 0.03, 0.012), twine, (0, 0, R(30)), 0.004)
    box('stampl', (w * 0.28, -d * 0.2, tz + 0.001), (0.026, 0.03, 0.0015), mat('stm%d' % random.randint(0, 99), random.choice([(190, 70, 56), (70, 110, 150), (200, 160, 70)]), 0.6))
    PARENT = old; return h
def mail_cart(cx, cy, rot, bin_m, load):
    global PARENT; h = holder((cx, cy, 0), rot); PARENT = h
    box('c_base', (0, 0, 0.1), (0.84, 0.52, 0.03), steelD, bevel=0.008)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl('c_wheel', (sx * 0.37, sy * 0.21, 0.05), 0.05, 0.03, ink, 'x', verts=10); box('c_fork', (sx * 0.37, sy * 0.21, 0.085), (0.03, 0.045, 0.06), steelD)
            box('c_post', (sx * 0.39, sy * 0.235, 0.36), (0.026, 0.026, 0.5), steel, bevel=0.004)
    box('c_bin', (0, 0, 0.32), (0.78, 0.5, 0.36), bin_m, bevel=0.035); box('c_binin', (0, 0, 0.5), (0.68, 0.40, 0.02), cubin)
    box('c_band', (0, -0.255, 0.30), (0.74, 0.012, 0.045), trim); box('c_stud1', (-0.3, -0.262, 0.30), (0.03, 0.012, 0.03), brass); box('c_stud2', (0.3, -0.262, 0.30), (0.03, 0.012, 0.03), brass)
    box('c_handle', (0.0, 0.29, 0.62), (0.80, 0.025, 0.025), steel, bevel=0.004)
    for sx in (-1, 1): box('c_hpost', (sx * 0.39, 0.265, 0.56), (0.025, 0.07, 0.025), steel)
    for k, (bx, by, bz, n, br) in enumerate(load): bundle(bx, by, bz, n, br)
    PARENT = None; return h
def sorting_frame(cx, cy, cols, rows):
    global PARENT; h = holder((cx, cy, 0)); PARENT = h
    W = cols * 0.22; Hh = rows * 0.24; z0 = 0.2
    for sx in (-1, 1): box('f_leg', (sx * (W / 2 + 0.02), 0, z0 / 2 + 0.0), (0.04, 0.34, z0 + 0.02), oak, bevel=0.006)
    box('f_back', (0, 0.17, z0 + Hh / 2 + 0.02), (W + 0.06, 0.02, Hh + 0.04), cubin)
    for r_ in range(rows + 1): box('f_sh', (0, 0, z0 + 0.02 + r_ * 0.24), (W + 0.06, 0.34, 0.025), oak, bevel=0.005)
    for c in range(cols + 1): box('f_dv', (-W / 2 + c * 0.22, 0, z0 + Hh / 2 + 0.02), (0.02, 0.34, Hh), oak, bevel=0.003)
    box('f_foot', (0, -0.14, 0.06), (W + 0.1, 0.05, 0.1), oak, bevel=0.006)
    for r_ in range(rows):
        for c in range(cols):
            x0 = -W / 2 + c * 0.22 + 0.11; zz = z0 + 0.035 + r_ * 0.24; u = random.random()
            box('f_tab', (x0, -0.172, zz + 0.012), (0.09, 0.004, 0.02), cream)
            if u < 0.5:
                n = random.choice([2, 3, 4])
                for k in range(n): box('f_env', (x0 - 0.06 + k * 0.04, 0.0, zz + 0.01 + 0.07), (0.03, 0.15, 0.14), random.choice([kraft, paper, kraft2, blue_env, pink]), (0, R(random.uniform(-5, 5)), R(random.uniform(-4, 4))), 0.003)
            elif u < 0.7:
                for k in range(5): box('f_fl', (0, 0.0, zz + 0.006 + k * 0.011), (0.17, 0.13, 0.01), random.choice([kraft, paper, kraft2]), (0, 0, R(random.uniform(-4, 4))), 0.002)
    PARENT = None; return h
def banker_lamp(cx, cy, z):
    global PARENT; h = holder((cx, cy, z)); PARENT = h
    box('bl_base', (0, 0, 0.012), (0.17, 0.11, 0.024), brass, bevel=0.008); box('bl_stem', (0, 0.0, 0.11), (0.022, 0.022, 0.2), brass, bevel=0.004)
    box('bl_arm', (0, 0, 0.215), (0.07, 0.04, 0.025), brass, bevel=0.004)
    box('bl_shade', (0, -0.02, 0.255), (0.34, 0.15, 0.07), lampGreen, (R(-8), 0, 0), 0.03)
    box('bl_cap', (0, 0.02, 0.292), (0.34, 0.03, 0.018), brass, bevel=0.005)
    PARENT = None; return h
def sorting_table(cx, cy):
    global PARENT; h = holder((cx, cy, 0)); PARENT = h
    box('t_top', (0, 0, 0.42), (1.14, 0.58, 0.04), oak, bevel=0.008)
    for sx in (-1, 1):
        for sy in (-1, 1): box('t_leg', (sx * 0.52, sy * 0.24, 0.2), (0.045, 0.045, 0.4), oak, bevel=0.004)
    box('t_shelf', (0, 0, 0.16), (1.0, 0.48, 0.025), oak); box('t_tray1', (0.2, 0.0, 0.2), (0.28, 0.2, 0.05), kraft2, bevel=0.01)
    box('t_blot', (-0.28, -0.05, 0.442), (0.34, 0.24, 0.006), mat('blot', (60, 92, 74), 0.9))
    box('t_pad', (0.22, -0.12, 0.45), (0.1, 0.07, 0.014), mat('padm', (50, 54, 66), 0.6)); box('t_stamp', (0.22, -0.12, 0.485), (0.04, 0.04, 0.07), oak, bevel=0.006)
    for k in range(5): box('t_pap', (0.0, 0.1, 0.446 + k * 0.006), (0.22, 0.16, 0.005), random.choice([paper, kraft]), (0, 0, R(random.uniform(-12, 12))), 0.001)
    box('t_inbox1', (0.38, 0.18, 0.48), (0.2, 0.15, 0.08), steelD, bevel=0.008); box('t_inboxin', (0.38, 0.18, 0.522), (0.17, 0.12, 0.01), cubin)
    for k in range(4): box('t_inenv', (0.38, 0.18, 0.53 + k * 0.009), (0.17, 0.12, 0.008), random.choice([kraft, paper, kraft2]), (0, 0, R(random.uniform(-5, 5))))
    PARENT = None; return h
def sack(cx, cy, s=1.0, rz=0.0):
    global PARENT; h = holder((cx, cy, 0), rz); PARENT = h
    sphere('sack', (0, 0, 0.17 * s), (0.27 * s, 0.2 * s, 0.17 * s), canvasM); sphere('sack_top', (0.01, 0, 0.3 * s), (0.11 * s, 0.09 * s, 0.14 * s), canvasM)
    box('sack_tie', (0.01, 0, 0.36 * s), (0.07 * s, 0.07 * s, 0.025), twine, bevel=0.006); box('sack_flop', (0.03 * s, 0, 0.405 * s), (0.09 * s, 0.05 * s, 0.07 * s), canvasM, (0, R(20), R(10)), 0.02)
    PARENT = None; return h
# [trim] sorting_frame(-3.55, 0.45, 5, 3)
# [trim] banker_lamp(-3.78, -1.50, 0.44); sorting_table(-3.5, -1.5)
mail_cart(-2.55, -2.85, R(-8), canvasM, [(-0.18, 0.0, 0.5, 9, R(10)), (0.16, 0.05, 0.5, 7, R(-18)), (0.0, -0.08, 0.56, 6, R(5))])
# [trim] mail_cart(3.55, 1.7, R(6), canvasD, [(-0.15, 0.0, 0.5, 8, R(-6)), (0.17, 0.0, 0.5, 6, R(22))])
# [trim] sack(3.95, 0.85, 1.0, R(25)); sack(3.55, 0.72, 0.8, R(-10))
# [trim] glb(FK + 'cardboardBoxClosed.glb', (-4.0, -2.4, 0), R(-14), 0.8)
# [trim] for (ex_, ey_, er, ec) in ((-1.0, -2.2, 20, kraft), (-3.3, -0.2, -35, paper), (1.0, -2.55, 70, kraft2), (3.9, -1.9, 10, pink)):
# [trim]     box('floor_env', (ex_, ey_, 0.004), (0.2, 0.14, 0.006), ec, (0, 0, R(er)), 0.002); box('floor_envf', (ex_ + 0.03 * math.cos(R(er)), ey_ + 0.03 * math.sin(R(er)), 0.0075), (0.1, 0.012, 0.002), dark, (0, 0, R(er + 30)))
# ------------------------------------------------ pendant lamps: octagonal enamel shade, brass band + cap, inner glow, bulb, cord to the ceiling
LAMPS = []
def pendant(x, y, zb, s, body, name, energy, spot, col=(1.0, 0.56, 0.26)):
    global PARENT; h = holder((x, y, zb)); PARENT = h
    lathe('shade', [(0.30 * s, 0.0), (0.27 * s, 0.05 * s), (0.17 * s, 0.13 * s)], opal, (0, 0, 0), 16, 0.006 * s, shadow=False, smooth=True)
    lathe('crown', [(0.175 * s, 0.125 * s), (0.10 * s, 0.19 * s), (0.06 * s, 0.215 * s), (0.05 * s, 0.22 * s)], body, (0, 0, 0), 16, 0.007 * s, shadow=False, smooth=True)
    lathe('lip', [(0.305 * s, -0.006 * s), (0.300 * s, 0.012 * s)], lipglow, (0, 0, 0), 16, 0.004 * s, shadow=False)
    lathe('shadein', [(0.285 * s, 0.002), (0.12 * s, 0.165 * s)], shadeIn, (0, 0, 0.0), 8, 0.0, shadow=False)
    lathe('band', [(0.178 * s, 0.118 * s), (0.178 * s, 0.138 * s)], brass, (0, 0, 0), 16, 0.005 * s, shadow=False)
    lathe('cap', [(0.05 * s, 0.215 * s), (0.056 * s, 0.24 * s), (0.04 * s, 0.27 * s)], brass, (0, 0, 0), 16, 0.006, shadow=False)
    sphere('bulb', (0, 0, -0.012 * s), (0.05 * s, 0.05 * s, 0.06 * s), bulb, 16); 
    o = cyl('cord', (0, 0, 0.27 * s + 3.4), 0.007, 6.8, ink, 'z', verts=6); o.visible_shadow = False
    PARENT = None
    light('SPOT', (x, y, zb + 0.05 * s), energy, col, 0.06, (0, 0, 0), True, spot)
    LAMPS.append(dict(n=name, x=x, y=y, z=zb))
    return h
pendant(2.3, -0.2, 1.08, 1.0, enamel, 'east', 620, 118)
pendant(-3.0, 1.55, 1.05, 0.9, enamelB, 'west', 480, 118)
# [trim] pendant(PAL[0], PAL[1] + 0.1, 0.98, 0.8, enamel, 'se', 270, 116)
# [trim] light('SPOT', (-3.78, -1.5, 0.66), 70, (1.0, 0.75, 0.46), 0.05, (0, 0, 0), True, 100)
# [trim] light('POINT', (-3.78, -1.5, 0.5), 40, (0.5, 0.9, 0.65), 0.06)

# ------------------------------------------------ lights: cold window bar, cool fill, the chute glow from below
sun = light('SUN', (0, 0, 9), 1.15, (0.55, 0.78, 0.92), 6.0, (R(-40), R(14), R(6)))
light('SUN', (0, 0, 5), 2.2, (0.40, 0.54, 0.74), 30, (R(48), 0, R(-20)), False)
light('AREA', (0, 0.3, 6), 75, (0.5, 0.65, 0.9), 6, (0, 0, 0), False)
light('AREA', (0, 0.3, -2.4), 110, (0.35, 0.8, 0.9), 1.0, (0, 0, 0))
light('POINT', (3.2, 2.2, 0.55), 5, (0.35, 0.85, 0.82), 0.1)
blk = mat('blk', (0, 0, 0), 1.0)
from mathutils import Euler
SUNROT = (R(-40), R(14), R(6))
dd = Euler(SUNROT).to_matrix() @ Vector((0, 0, -1)); ss = 6.5 / (-dd.z); shx, shy = -dd.x * ss, -dd.y * ss
TX0, TX1, TY0, TY1 = -3.95, -2.55, -2.9, 2.4
H0, H1, HY0, HY1 = TX0 + shx, TX1 + shx, TY0 + shy, TY1 + shy
blockers = [box('bl1', (H0 - 10, 0, 6.5), (20, 80, 0.05), blk), box('bl2', (H1 + 10, 0, 6.5), (20, 80, 0.05), blk),
            box('bl3', ((H0 + H1) / 2, HY0 - 20, 6.5), (H1 - H0, 40, 0.05), blk), box('bl4', ((H0 + H1) / 2, HY1 + 20, 6.5), (H1 - H0, 40, 0.05), blk)]
for o in blockers: o.visible_camera = False
cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = 8.4; cd.clip_end = 100
cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
t = R(90 - 38); cam.rotation_euler = (t, 0, 0); d = Vector((0, math.sin(t), -math.cos(t))); cam.location = Vector((0, CY, 0)) - d * 20
sc.render.resolution_x = 1280 * SS; sc.render.resolution_y = 720 * SS
if LAYER == 'belt':
    for g, objs in GROUP.items():
        if g != 'belt':
            for o in objs:
                if g == 'beltframe': o.is_holdout = True
                else: o.visible_camera = False
    sc.render.use_border = True; sc.render.use_crop_to_border = False
    sc.render.border_min_x = 300 / 1280; sc.render.border_max_x = 980 / 1280; sc.render.border_min_y = 1 - 600 / 720; sc.render.border_max_y = 1 - 240 / 720
json.dump(dict(labels=LABELS, lamps=LAMPS), open(os.path.splitext(OUT)[0] + '_meta.json', 'w'))
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('HALL DONE', LAYER, PH)
