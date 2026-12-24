"""Level 4 (B2, The Claims Floor) design preview: THE STAMPING FLOOR, the signature B2 room. PREVIEW ONLY, not wired into the game.
Same camera as the game's rooms and the B1 previews: front-on ortho 8.4 units across 1280 px, pitch 38 deg, yaw 0, Cycles,
Filmic / Medium High Contrast. Pure procedural Blender geometry, no AI art. Graded and composited by b2_post.py.

STATE=denying   the room as found: STAMPER IS DENYING, the gate sends DENIED folders north to the shred hatch, the
                FINE PRINT door is bolted, the release tray is empty
STATE=released  after STAMPER IS APPROVING and GATE IS EAST: teal stamper strip, an OPEN folder in the lit release tray,
                bolt slid back, the door open with light spilling out
STATE=anim      clip frame; keys from the environment (each 0..1):
                  PRESS  stamp head lift (0 = down on the belt, 1 = raised)
                  APPROVE  stamper status amber -> teal, folder under the stamp DENIED -> OPEN
                  DENIED_UNDER  1 = the folder under the stamp shows DENIED (0 = blank)
                  GATE   sorting arm NORTH (0) -> EAST (1), swung about its pivot
                  TRAVEL folder on the north spur (0) -> junction -> release tray (1)
                  BOLT   east door bolt locked (0) -> slid back (1)
                  DOOR   east door leaf shut (0) -> slid east, open (1)
usage: STATE=denying blender -b -P art/tools/b2/b2_preview.py -- [SAMPLES] [OUT_PNG]
"""
import bpy, math, os, sys, random
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(argv[0]) if argv else 64
OUT = argv[1] if len(argv) > 1 else "/workspace/b2-preview/raw.png"
STATE = os.environ.get("STATE", "denying")
REL = STATE == "released"
ANIM = STATE == "anim"
def envf(k, d):
    return float(os.environ.get(k, d))
if ANIM:
    PRESS = envf("PRESS", 0); APPROVE = envf("APPROVE", 0); DENIED_UNDER = envf("DENIED_UNDER", 1)
    GATE = envf("GATE", 0); TRAVEL = envf("TRAVEL", -1); BOLT = envf("BOLT", 0); DOOR = envf("DOOR", 0)
else:
    PRESS = envf("PRESS", 0); APPROVE = 1.0 if REL else 0.0; DENIED_UNDER = 1.0
    GATE = 1.0 if REL else 0.0; TRAVEL = -1.0; BOLT = 1.0 if REL else 0.0; DOOR = 1.0 if REL else 0.0
OPEN_DOOR = DOOR > 0.001
W, H = 1280, 720

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.02
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 8
sc.cycles.diffuse_bounces = 4
sc.cycles.glossy_bounces = 4
sc.cycles.transmission_bounces = 6
sc.render.resolution_x = W
sc.render.resolution_y = H
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGB'
sc.view_settings.view_transform = 'Filmic'
sc.view_settings.look = 'Medium High Contrast'
sc.view_settings.exposure = 0.0

world = bpy.data.worlds.new("W"); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.020, 0.016, 0.012, 1.0)
bg.inputs["Strength"].default_value = 0.35

# ---------------- camera ----------------
PITCH = math.radians(38.0); SIN_P = math.sin(PITCH); COS_P = math.cos(PITCH)
PXU = W / 8.4
def unproj(sx, sy, z=0.0):
    return Vector(((sx - 640) / PXU, ((360 - sy) / PXU - z * COS_P) / SIN_P, z))
cam_d = bpy.data.cameras.new("Cam"); cam_d.type = 'ORTHO'; cam_d.ortho_scale = 8.4; cam_d.clip_end = 100
cam = bpy.data.objects.new("Cam", cam_d); sc.collection.objects.link(cam)
cam.location = (0.0, -18 * COS_P, 18 * SIN_P); cam.rotation_euler = (math.radians(52.0), 0.0, 0.0); sc.camera = cam

# ---------------- helpers ----------------
def lin(c):
    def f(v):
        v = v / 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (f(c[0]), f(c[1]), f(c[2]), 1.0)

def mat(name, rgb, rough=0.6, metal=0.0, emit=0.0, emit_rgb=None, bump=0.0, bump_scale=40.0, coat=0.0, trans=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = lin(rgb)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if coat > 0:
        b.inputs["Coat Weight"].default_value = coat; b.inputs["Coat Roughness"].default_value = 0.2
    if trans > 0:
        b.inputs["Transmission Weight"].default_value = trans; b.inputs["IOR"].default_value = 1.45
    if emit > 0:
        b.inputs["Emission Color"].default_value = lin(emit_rgb or rgb)
        b.inputs["Emission Strength"].default_value = emit
    if bump > 0:
        geo = nt.nodes.new("ShaderNodeNewGeometry"); ns = nt.nodes.new("ShaderNodeTexNoise")
        ns.inputs["Scale"].default_value = bump_scale; ns.inputs["Detail"].default_value = 5.0
        bm = nt.nodes.new("ShaderNodeBump"); bm.inputs["Strength"].default_value = bump; bm.inputs["Distance"].default_value = 0.01
        nt.links.new(geo.outputs["Position"], ns.inputs["Vector"]); nt.links.new(ns.outputs["Fac"], bm.inputs["Height"])
        nt.links.new(bm.outputs["Normal"], b.inputs["Normal"])
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(b.outputs["BSDF"], o.inputs["Surface"])
    return m

def terrazzo(name, base, joint, chip_a, chip_b, slab=1.45):
    """Warm putty terrazzo: big calm slabs, hairline joints, fine sparse chips, soft polish."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    br = nt.nodes.new("ShaderNodeTexBrick"); br.offset = 0.5
    br.inputs["Scale"].default_value = 1.0 / slab
    br.inputs["Mortar Size"].default_value = 0.0035; br.inputs["Mortar Smooth"].default_value = 0.6
    br.inputs["Brick Width"].default_value = 1.0; br.inputs["Row Height"].default_value = 1.0
    br.inputs["Color1"].default_value = lin(base)
    br.inputs["Color2"].default_value = lin(tuple(min(255, int(v * 1.04 + 1)) for v in base))
    br.inputs["Mortar"].default_value = lin(joint)
    nt.links.new(geo.outputs["Position"], br.inputs["Vector"])
    vor = nt.nodes.new("ShaderNodeTexVoronoi"); vor.inputs["Scale"].default_value = 38.0
    nt.links.new(geo.outputs["Position"], vor.inputs["Vector"])
    cr = nt.nodes.new("ShaderNodeValToRGB"); cr.color_ramp.interpolation = 'CONSTANT'
    cr.color_ramp.elements[0].position = 0.0; cr.color_ramp.elements[0].color = lin(chip_a)
    e = cr.color_ramp.elements.new(0.16); e.color = lin(chip_b)
    e2 = cr.color_ramp.elements.new(0.30); e2.color = (1, 1, 1, 1)
    nt.links.new(vor.outputs["Distance"], cr.inputs["Fac"])
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = 'RGBA'
    # chips only where the voronoi cell colour says so
    vc = nt.nodes.new("ShaderNodeValToRGB"); vc.color_ramp.interpolation = 'CONSTANT'
    vc.color_ramp.elements[0].position = 0.0; vc.color_ramp.elements[0].color = (0, 0, 0, 1)
    q = vc.color_ramp.elements.new(0.55); q.color = (1, 1, 1, 1)
    nt.links.new(vor.outputs["Color"], vc.inputs["Fac"])
    fm = nt.nodes.new("ShaderNodeMath"); fm.operation = 'MULTIPLY'
    # chip mask = near centre AND cell selected
    inv = nt.nodes.new("ShaderNodeMath"); inv.operation = 'LESS_THAN'; inv.inputs[1].default_value = 0.30
    nt.links.new(vor.outputs["Distance"], inv.inputs[0])
    nt.links.new(inv.outputs[0], fm.inputs[0]); nt.links.new(vc.outputs["Color"], fm.inputs[1])
    nt.links.new(fm.outputs[0], mix.inputs["Factor"])
    nt.links.new(br.outputs["Color"], mix.inputs["A"]); nt.links.new(cr.outputs["Color"], mix.inputs["B"])
    p = nt.nodes.new("ShaderNodeBsdfPrincipled"); p.inputs["Roughness"].default_value = 0.34
    p.inputs["Coat Weight"].default_value = 0.22; p.inputs["Coat Roughness"].default_value = 0.25
    nt.links.new(mix.outputs["Result"], p.inputs["Base Color"])
    b2 = nt.nodes.new("ShaderNodeBump"); b2.inputs["Strength"].default_value = 0.14; b2.inputs["Distance"].default_value = 0.005
    nt.links.new(br.outputs["Fac"], b2.inputs["Height"])
    nt.links.new(b2.outputs["Normal"], p.inputs["Normal"])
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(p.outputs["BSDF"], o.inputs["Surface"])
    return m

def glazed_tile(name, base, grout):
    """Bottle-green glazed wall tile: long horizontal tiles, thin grout, glossy coat."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value = (math.radians(90), 0, 0)
    nt.links.new(geo.outputs["Position"], mp.inputs["Vector"])
    br = nt.nodes.new("ShaderNodeTexBrick"); br.offset = 0.5
    br.inputs["Scale"].default_value = 1.0
    br.inputs["Mortar Size"].default_value = 0.006; br.inputs["Mortar Smooth"].default_value = 0.4
    br.inputs["Brick Width"].default_value = 0.50; br.inputs["Row Height"].default_value = 0.17
    br.inputs["Color1"].default_value = lin(base)
    br.inputs["Color2"].default_value = lin(tuple(min(255, int(v * 1.08 + 2)) for v in base))
    br.inputs["Mortar"].default_value = lin(grout)
    nt.links.new(mp.outputs["Vector"], br.inputs["Vector"])
    b2 = nt.nodes.new("ShaderNodeBump"); b2.inputs["Strength"].default_value = 0.35; b2.inputs["Distance"].default_value = 0.006
    b2.invert = True
    nt.links.new(br.outputs["Fac"], b2.inputs["Height"])
    p = nt.nodes.new("ShaderNodeBsdfPrincipled"); p.inputs["Roughness"].default_value = 0.18
    p.inputs["Coat Weight"].default_value = 0.5; p.inputs["Coat Roughness"].default_value = 0.1
    nt.links.new(br.outputs["Color"], p.inputs["Base Color"]); nt.links.new(b2.outputs["Normal"], p.inputs["Normal"])
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(p.outputs["BSDF"], o.inputs["Surface"])
    return m

def plaster(name, base):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    ns = nt.nodes.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 2.4; ns.inputs["Detail"].default_value = 4.0
    nt.links.new(geo.outputs["Position"], ns.inputs["Vector"])
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.3; cr.color_ramp.elements[0].color = lin(tuple(int(v * 0.9) for v in base))
    cr.color_ramp.elements[1].position = 0.7; cr.color_ramp.elements[1].color = lin(tuple(min(255, int(v * 1.06)) for v in base))
    nt.links.new(ns.outputs["Fac"], cr.inputs["Fac"])
    p = nt.nodes.new("ShaderNodeBsdfPrincipled"); p.inputs["Roughness"].default_value = 0.8
    nt.links.new(cr.outputs["Color"], p.inputs["Base Color"])
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(p.outputs["BSDF"], o.inputs["Surface"])
    return m

def wood(name, base, dark, scale=6.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.0, 14.0, 14.0)
    nt.links.new(geo.outputs["Position"], mp.inputs["Vector"])
    ns = nt.nodes.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = scale; ns.inputs["Detail"].default_value = 6.0
    ns.inputs["Distortion"].default_value = 0.6
    nt.links.new(mp.outputs["Vector"], ns.inputs["Vector"])
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.35; cr.color_ramp.elements[0].color = lin(dark)
    cr.color_ramp.elements[1].position = 0.65; cr.color_ramp.elements[1].color = lin(base)
    nt.links.new(ns.outputs["Fac"], cr.inputs["Fac"])
    p = nt.nodes.new("ShaderNodeBsdfPrincipled"); p.inputs["Roughness"].default_value = 0.38
    p.inputs["Coat Weight"].default_value = 0.25; p.inputs["Coat Roughness"].default_value = 0.2
    nt.links.new(cr.outputs["Color"], p.inputs["Base Color"])
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(p.outputs["BSDF"], o.inputs["Surface"])
    return m

def box(name, c, s, m, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=c, rotation=rot)
    o = bpy.context.active_object; o.name = name; o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        md = o.modifiers.new("Bevel", 'BEVEL'); md.width = bevel; md.segments = 2
    o.data.materials.append(m)
    return o

def cyl(name, c, r, d, m, verts=32, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=c, rotation=rot)
    o = bpy.context.active_object; o.name = name; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o

def light(kind, loc, energy, color, size=0.5, size_y=None, aim=None, rot=(0, 0, 0), spot=60, blend=0.85):
    ld = bpy.data.lights.new(kind, type=kind); ld.energy = energy; ld.color = color
    if kind == 'AREA':
        ld.shape = 'RECTANGLE' if size_y else 'SQUARE'; ld.size = size
        if size_y: ld.size_y = size_y
    elif kind in ('POINT', 'SPOT'): ld.shadow_soft_size = size
    if kind == 'SPOT': ld.spot_size = math.radians(spot); ld.spot_blend = blend
    if kind == 'SUN': ld.angle = math.radians(size)
    lo = bpy.data.objects.new(kind, ld); sc.collection.objects.link(lo); lo.location = loc
    if aim is not None: lo.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    else: lo.rotation_euler = rot
    return lo

FONT_B = bpy.data.fonts.load("/workspace/repos/prompt-injection/game/public/assets/fonts/BarlowCondensed-ExtraBold.ttf")
FONT_M = bpy.data.fonts.load("/workspace/repos/prompt-injection/game/public/assets/fonts/IBMPlexMono-Medium.ttf")
def text(name, body, loc, size, m, align='CENTER', font=None, spacing=1.0, flat=False):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = body; cu.size = size; cu.align_x = align; cu.align_y = 'CENTER'
    cu.space_character = spacing; cu.extrude = 0.001
    if font: cu.font = font
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (0, 0, 0) if flat else (math.radians(90), 0, 0)
    o.data.materials.append(m)
    return o

# ---------------- palette (bottle green, warm putty, walnut, aged brass, paper ivory) ----------------
floor_m = terrazzo("floor", (118, 108, 94), (92, 82, 70), (150, 138, 118), (86, 96, 86))
tile_m = glazed_tile("tile", (30, 62, 54), (18, 36, 32))
plaster_m = plaster("plaster", (150, 134, 110))
walnut = wood("walnut", (96, 62, 38), (62, 38, 22))
walnut_d = wood("walnut_d", (64, 40, 25), (42, 26, 16))
brass = mat("brass", (184, 146, 78), 0.28, 1.0)
brass_d = mat("brass_d", (120, 92, 48), 0.36, 1.0)
iron = mat("iron", (38, 38, 36), 0.42, 0.8)
belt_m = mat("belt", (46, 42, 38), 0.62, 0.0, bump=0.15, bump_scale=90)
belt_rib = mat("belt_rib", (56, 50, 44), 0.6)
paper = mat("paper", (232, 222, 198), 0.75)
paper_d = mat("paper_d", (206, 194, 168), 0.78)
folder_m = mat("folder", (214, 184, 132), 0.72)
ink = mat("ink", (52, 38, 70), 0.6)
ink_teal = mat("ink_teal", (30, 96, 92), 0.6)
dark_in = mat("dark_in", (6, 6, 6), 0.9)
amber = mat("amber", (240, 156, 96), 0.35, emit=3.2, emit_rgb=(244, 150, 86))
teal = mat("teal", (110, 214, 200), 0.35, emit=3.0, emit_rgb=(104, 214, 198))
lamp_glow = mat("lamp_glow", (255, 226, 180), 0.4, emit=6.0, emit_rgb=(255, 214, 160))
sign_back = mat("sign_back", (16, 14, 12), 0.5, 0.3)
sign_text = mat("sign_text", (255, 236, 200), 0.4, emit=2.6, emit_rgb=(255, 226, 176))
spill_warm = mat("spill_warm", (255, 196, 128), 0.5, emit=1.5, emit_rgb=(255, 188, 116))
spill_teal = mat("spill_teal", (120, 226, 210), 0.5, emit=1.6, emit_rgb=(110, 222, 206))
beyond_warm = mat("beyond_warm", (255, 214, 160), 0.6, emit=1.1, emit_rgb=(255, 206, 146))
glass_slot = mat("glass_slot", (150, 140, 110), 0.25, 0.0, emit=0.25, emit_rgb=(170, 150, 110), trans=0.5)
glass_lit = mat("glass_lit", (230, 200, 150), 0.25, 0.0, emit=1.2, emit_rgb=(240, 204, 150), trans=0.4)
planter_m = mat("planter", (92, 70, 48), 0.5, 0.1)
soil = mat("soil", (26, 22, 18), 0.95)
leaf = mat("leaf", (52, 104, 86), 0.45, coat=0.12)
leaf_d = mat("leaf_d", (34, 74, 64), 0.5)
hatch_roller = mat("roller", (70, 66, 60), 0.4, 0.7)

# ---------------- layout anchors ----------------
Y_WALL = unproj(640, 262).y
X_L = unproj(-80, 262).x; X_R = unproj(1360, 262).x

# ---------------- floor ----------------
box("floor", (0, Y_WALL - 4.5, -0.15), (X_R - X_L + 2, 10.0, 0.30), floor_m)

# brass inlay lines along the conveyor routes (straight, thin)
BELT_SY = 440
BY = unproj(640, BELT_SY).y
for sy in (BELT_SY - 78, BELT_SY + 78):
    yy = unproj(640, sy).y
    box("inlay", (0, yy, 0.001), (X_R - X_L, 0.018, 0.003), brass_d)

# ---------------- back wall: glazed tile dado, brass rail, putty plaster above ----------------
WH = 3.2
box("back_wall", (0, Y_WALL + 0.18, WH / 2), (X_R - X_L + 2, 0.36, WH), plaster_m)
TILE_H = 1.32
box("tile_dado", (0, Y_WALL - 0.02, TILE_H / 2), (X_R - X_L + 2, 0.05, TILE_H), tile_m)
box("dado_rail", (0, Y_WALL - 0.05, TILE_H + 0.02), (X_R - X_L + 2, 0.05, 0.045), brass, bevel=0.006)
box("dado_rail_low", (0, Y_WALL - 0.045, TILE_H - 0.06), (X_R - X_L + 2, 0.03, 0.012), brass_d)
box("skirting", (0, Y_WALL - 0.04, 0.05), (X_R - X_L + 2, 0.04, 0.10), walnut_d)

# ---------------- doors ----------------
DW, DH = 1.08, 2.08
def wall_door(sx, label, kind='shut', locked=False, lit=False, side=1, lamp=False, slide=None, bolt=None):
    DX = unproj(sx, 262).x
    open_ = kind == 'open'
    slid = open_ if slide is None else slide > 0.001
    # deep recessed reveal
    box("door_in", (DX, Y_WALL + 0.17, (DH + 0.1) / 2), (DW + 0.22, 0.32, DH + 0.1), dark_in)
    for s_ in (-1, 1):
        box("door_jamb", (DX + s_ * (DW / 2 + 0.08), Y_WALL - 0.08, (DH + 0.16) / 2), (0.16, 0.18, DH + 0.16), walnut, bevel=0.008)
        box("door_jamb_brass", (DX + s_ * (DW / 2 + 0.012), Y_WALL - 0.04, DH / 2), (0.026, 0.11, DH), brass_d, bevel=0.003)
        box("door_jamb_edge", (DX + s_ * (DW / 2 + 0.15), Y_WALL - 0.172, (DH + 0.16) / 2), (0.018, 0.012, DH + 0.16), brass)
    box("door_head", (DX, Y_WALL - 0.08, DH + 0.08), (DW + 0.32, 0.18, 0.16), walnut, bevel=0.008)
    box("door_head_brass", (DX, Y_WALL - 0.04, DH + 0.012), (DW + 0.05, 0.11, 0.026), brass_d, bevel=0.003)
    box("door_head_edge", (DX, Y_WALL - 0.172, DH + 0.15), (DW + 0.32, 0.012, 0.018), brass)

    def leaf(cx, lw, glass):
        z0, z1 = 0.0, DH - 0.01; cz = (z0 + z1) / 2; lh = z1 - z0
        box("door_leaf", (cx, Y_WALL - 0.075, cz), (lw, 0.035, lh), walnut_d, bevel=0.004)
        # lower panel
        box("door_panel", (cx, Y_WALL - 0.096, 0.52), (lw - 0.22, 0.012, 0.78), walnut, bevel=0.004)
        box("door_panel_in", (cx, Y_WALL - 0.103, 0.52), (lw - 0.34, 0.006, 0.66), walnut_d, bevel=0.003)
        # narrow brass-framed vision slot, below the lit sign
        box("door_slot_frame", (cx, Y_WALL - 0.096, 1.40), (0.22, 0.012, 0.46), brass, bevel=0.003)
        box("door_slot", (cx, Y_WALL - 0.103, 1.40), (0.15, 0.012, 0.39), glass)
        box("door_rail", (cx, Y_WALL - 0.100, 1.0), (lw - 0.02, 0.012, 0.05), brass_d)

    def push_bar(cx, lw, z=0.98):
        bw = lw - 0.18
        for s_ in (-1, 1):
            box("door_bar_post", (cx + s_ * (bw / 2 - 0.03), Y_WALL - 0.12, z), (0.035, 0.07, 0.035), brass_d)
        box("door_bar", (cx, Y_WALL - 0.165, z), (bw, 0.04, 0.05), brass, bevel=0.012)

    def pull_handle(cx, z=1.12):
        for dz in (-0.17, 0.17):
            box("door_pull_post", (cx, Y_WALL - 0.12, z + dz), (0.03, 0.07, 0.03), brass_d)
        box("door_pull", (cx, Y_WALL - 0.165, z), (0.035, 0.035, 0.40), brass, bevel=0.01)

    lw = DW - 0.04
    glass = glass_lit if (locked is False and kind == 'shut' and lit) else glass_slot
    if open_:
        # the lit room beyond, set into a shallow lit recess in front of the wall face
        box("door_beyond", (DX, Y_WALL - 0.10, DH / 2), (DW - 0.02, 0.01, DH - 0.02), beyond_warm)
        box("door_beyond_floor", (DX, Y_WALL - 0.10, 0.05), (DW - 0.02, 0.01, 0.10), spill_warm)
        box("door_recess_l", (DX - DW / 2 + 0.01, Y_WALL - 0.08, DH / 2), (0.02, 0.10, DH), walnut_d)
        box("door_recess_r", (DX + DW / 2 - 0.01, Y_WALL - 0.08, DH / 2), (0.02, 0.10, DH), walnut_d)
        px = DX + side * (DW / 2 + lw / 2 + 0.17)
        leaf(px, lw, glass_slot)
        push_bar(px, lw)
    elif slid:
        # partly slid: the leaf moves east, the lit recess shows in the gap it leaves
        box("door_beyond", (DX, Y_WALL - 0.10, DH / 2), (DW - 0.02, 0.01, DH - 0.02), beyond_warm)
        box("door_beyond_floor", (DX, Y_WALL - 0.10, 0.05), (DW - 0.02, 0.01, 0.10), spill_warm)
        box("door_recess_l", (DX - DW / 2 + 0.01, Y_WALL - 0.08, DH / 2), (0.02, 0.10, DH), walnut_d)
        box("door_recess_r", (DX + DW / 2 - 0.01, Y_WALL - 0.08, DH / 2), (0.02, 0.10, DH), walnut_d)
        px = DX + side * slide * (DW / 2 + lw / 2 + 0.17)
        leaf(px, lw, glass_slot)
        push_bar(px, lw)
        pull_handle(px + DW / 2 - 0.15)
    else:
        leaf(DX, lw, glass)
        push_bar(DX, lw)
        pull_handle(DX + DW / 2 - 0.15)
    # bolt across the leaf when locked; slid back into the jamb when unlocked
    if kind == 'shut' or locked or True:
        if locked:
            bshift = 0.0 if bolt is None else bolt * 0.62
            if bolt is None or bolt < 0.999:
                box("door_bolt", (DX + 0.10 + bshift, Y_WALL - 0.125, 1.24), (DW * 0.78, 0.035, 0.06), brass, bevel=0.006)
                box("door_bolt_knob", (DX + 0.10 - DW * 0.22 + bshift, Y_WALL - 0.155, 1.24), (0.05, 0.04, 0.085), walnut_d)
            box("door_bolt_socket", (DX + DW / 2 + 0.03, Y_WALL - 0.12, 1.24), (0.07, 0.04, 0.10), iron, bevel=0.004)
        elif not open_:
            box("door_bolt", (DX + DW / 2 + 0.0, Y_WALL - 0.12, 1.22), (0.22, 0.03, 0.055), iron, bevel=0.006)
    box("door_thresh", (DX, Y_WALL - 0.18, 0.004), (DW + 0.32, 0.10, 0.008), brass)
    sp = spill_teal if (open_ and lit) else spill_warm
    box("door_spill", (DX, Y_WALL - 0.255, 0.004), (DW + 0.28, 0.035, 0.005), sp)
    warm = sp is spill_warm
    light('SPOT', (DX, Y_WALL - 0.78, 1.5), 170.0 if warm else 190.0, (1.0, 0.76, 0.48) if warm else (0.5, 0.95, 0.88),
          size=0.5, aim=(DX, Y_WALL - 0.72, 0.0), spot=80, blend=0.9)
    if open_:
        light('AREA', (DX, Y_WALL + 0.05, 1.0), 30.0, (1.0, 0.80, 0.55), size=DW, size_y=1.6, aim=(DX, Y_WALL - 1.5, 0.0))
    # lit sign over the head, on the plaster
    # lit sign: on the upper leaf while shut (as B1's GB-27 doors), on the head band's visible face is impossible
    # (off the top of frame), so an open door carries its sign on the slid leaf
    lw_ = max(0.70, 0.082 * len(label) + 0.20)
    if not open_ and not slid:
        sx_, sy_, sz = DX, Y_WALL - 0.10, 1.80
    elif not open_:
        sx_, sy_, sz = DX + side * slide * (DW / 2 + lw / 2 + 0.17), Y_WALL - 0.10, 1.80 - 0.14 * slide
    else:
        sx_, sy_, sz = DX + side * (DW / 2 + lw / 2 + 0.17), Y_WALL - 0.10, 1.66
    box("door_sign", (sx_, sy_ - 0.012, sz), (lw_, 0.024, 0.25), sign_back, bevel=0.004)
    box("door_sign_trim", (sx_, sy_ - 0.026, sz - 0.135), (lw_, 0.006, 0.010), brass)
    text("door_label", label, (sx_, sy_ - 0.03, sz), 0.15, sign_text, font=FONT_B, spacing=1.18)
    if lamp:
        lamp_teal = (not locked) or (bolt is not None and bolt > 0.6)
        box("lock_lamp", (DX + DW / 2 + 0.08, Y_WALL - 0.175, 1.80), (0.05, 0.02, 0.16), teal if lamp_teal else amber)
    return DX

wall_door(150, "LANDING", 'shut', locked=False)
if ANIM:
    DX_E = wall_door(1000, "FINE PRINT", 'shut', locked=BOLT < 0.999, lit=False, side=1, lamp=True, slide=DOOR, bolt=BOLT)
else:
    DX_E = wall_door(1000, "FINE PRINT", 'open' if REL else 'shut', locked=not REL, lit=REL, side=1, lamp=True)

# ---------------- shred hatch on the back wall, north of the sorting gate ----------------
GX_S = 800
HX = unproj(GX_S, 262).x
HW = 0.92
box("hatch_reveal", (HX, Y_WALL - 0.03, 0.40), (HW + 0.16, 0.04, 0.80), walnut, bevel=0.006)
box("hatch_in", (HX, Y_WALL - 0.052, 0.38), (HW, 0.01, 0.66), dark_in)
for k in range(3):
    cyl("hatch_roller", (HX, Y_WALL - 0.07, 0.16 + k * 0.0), 0.05, HW - 0.06, hatch_roller, rot=(0, math.radians(90), 0))
box("hatch_lip", (HX, Y_WALL - 0.09, 0.06), (HW + 0.1, 0.10, 0.03), brass_d)
text("hatch_label", "SHRED", (HX, Y_WALL - 0.052, 0.90), 0.09, brass, font=FONT_B, spacing=1.25)

# ---------------- wall plate: B2 CLAIMS, a brass-framed floor plate between the hatch and doors ----------------
PX_ = unproj(470, 262).x
box("plate_frame", (PX_, Y_WALL - 0.02, 2.02), (1.30, 0.04, 0.40), brass_d, bevel=0.006)
box("plate", (PX_, Y_WALL - 0.042, 2.02), (1.22, 0.01, 0.32), mat("plate_face", (22, 40, 36), 0.4, 0.2))
text("plate_t1", "B2", (PX_ - 0.40, Y_WALL - 0.05, 2.02), 0.20, sign_text, font=FONT_B, spacing=1.1)
text("plate_t2", "CLAIMS", (PX_ + 0.13, Y_WALL - 0.05, 2.02), 0.20, brass, font=FONT_B, spacing=1.2)

# ---------------- conveyor belt (east-west) ----------------
BX0 = unproj(250, BELT_SY).x; BX1 = unproj(1010, BELT_SY).x
BELT_Z = 0.62; BELT_W = 0.62
def belt_run_x(x0, x1, y, z=BELT_Z):
    box("belt_frame", ((x0 + x1) / 2, y, z - 0.07), (x1 - x0, BELT_W + 0.10, 0.10), iron, bevel=0.008)
    box("belt_top", ((x0 + x1) / 2, y, z + 0.0), (x1 - x0 - 0.02, BELT_W, 0.025), belt_m)
    for s_ in (-1, 1):
        box("belt_rail", ((x0 + x1) / 2, y + s_ * (BELT_W / 2 + 0.035), z + 0.03), (x1 - x0, 0.035, 0.07), brass_d, bevel=0.004)
    n = int((x1 - x0) / 0.22)
    for k in range(n):
        xx = x0 + 0.11 + k * 0.22
        box("belt_slat", (xx, y, z + 0.0135), (0.012, BELT_W - 0.02, 0.003), belt_rib)
    # legs
    k = 0
    xx = x0 + 0.25
    while xx < x1 - 0.1:
        for s_ in (-1, 1):
            box("belt_leg", (xx, y + s_ * (BELT_W / 2 - 0.02), (z - 0.12) / 2), (0.05, 0.05, z - 0.12), iron)
        xx += 1.25
belt_run_x(BX0, BX1, BY)
# end roller at the west feeder
cyl("belt_end", (BX0, BY, BELT_Z - 0.02), 0.07, BELT_W, hatch_roller, rot=(0, math.radians(90), 0))

# north spur from the gate to the shred hatch
GX = unproj(GX_S, BELT_SY).x
SP_Y0 = BY; SP_Y1 = Y_WALL - 0.10
box("spur_frame", (GX, (SP_Y0 + SP_Y1) / 2, BELT_Z - 0.07), (BELT_W + 0.10, SP_Y1 - SP_Y0, 0.10), iron, bevel=0.008)
box("spur_top", (GX, (SP_Y0 + SP_Y1) / 2 + 0.1, BELT_Z), (BELT_W, SP_Y1 - SP_Y0 - 0.2, 0.025), belt_m)
for s_ in (-1, 1):
    box("spur_rail", (GX + s_ * (BELT_W / 2 + 0.035), (SP_Y0 + SP_Y1) / 2 + 0.1, BELT_Z + 0.03), (0.035, SP_Y1 - SP_Y0 - 0.2, 0.07), brass_d, bevel=0.004)

# ---------------- folders ----------------
def folder(x, y, stamp=None, rot=0.0, z=BELT_Z + 0.013):
    box("folder", (x, y, z + 0.012), (0.40, 0.30, 0.022), folder_m, rot=(0, 0, rot), bevel=0.003)
    box("folder_sheet", (x, y - 0.01, z + 0.025), (0.34, 0.24, 0.004), paper, rot=(0, 0, rot))
    if stamp:
        m = ink if stamp == "DENIED" else ink_teal
        box("stamp_box", (x, y - 0.01, z + 0.028), (0.24, 0.10, 0.002), m, rot=(0, 0, rot))
        box("stamp_box_in", (x, y - 0.01, z + 0.0295), (0.225, 0.085, 0.002), paper, rot=(0, 0, rot))
        text("stamp_word", stamp, (x, y - 0.012, z + 0.031), 0.062, m, font=FONT_B, spacing=1.1, flat=True)

# ---------------- the stamper ----------------
# A gantry stamp press seen front-on: two walnut posts behind the belt, a heavy east-west beam across them,
# the ram and stamp head hanging over the belt, an ink pad beside the strike point.
SX = unproj(560, BELT_SY).x
POST_H = 1.95
PY_ = BY + BELT_W / 2 + 0.24
for s_ in (-1, 1):
    px_ = SX + s_ * 0.66
    box("stamp_foot", (px_, PY_, 0.04), (0.36, 0.36, 0.08), iron, bevel=0.008)
    box("stamp_post", (px_, PY_, POST_H / 2), (0.17, 0.17, POST_H), walnut, bevel=0.01)
    box("stamp_post_band", (px_, PY_, 0.30), (0.19, 0.19, 0.05), brass_d)
    box("stamp_post_cap", (px_, PY_, POST_H + 0.17), (0.21, 0.21, 0.04), brass_d, bevel=0.004)
box("stamp_beam", (SX, PY_, POST_H + 0.06), (1.52, 0.24, 0.20), walnut, bevel=0.01)
box("stamp_beam_top", (SX, PY_, POST_H + 0.17), (1.56, 0.27, 0.03), brass_d)
# status strip on the front face of the beam
box("stamp_status", (SX, PY_ - 0.125, POST_H + 0.06), (0.62, 0.012, 0.055), teal if APPROVE > 0.5 else amber)
# arm forward from the beam to over the belt
box("stamp_arm", (SX, (PY_ + BY) / 2, POST_H + 0.06), (0.20, PY_ - BY, 0.16), iron, bevel=0.006)
# cylinder / ram and head
lift = PRESS * 0.34
head_bottom = BELT_Z + 0.05 + lift if (ANIM or not REL) else BELT_Z + 0.05 + 0.34
cyl("stamp_ram", (SX, BY, (head_bottom + 0.36 + POST_H) / 2), 0.045, POST_H - head_bottom - 0.30, brass_d)
box("stamp_head", (SX, BY, head_bottom + 0.17), (0.46, 0.36, 0.30), iron, bevel=0.012)
box("stamp_head_band", (SX, BY, head_bottom + 0.29), (0.48, 0.38, 0.035), brass)
box("stamp_die", (SX, BY, head_bottom + 0.01), (0.40, 0.30, 0.025), mat("die", (60, 44, 76), 0.5))
# folder under the stamper
if ANIM:
    if TRAVEL < 0.0:
        folder(SX, BY, ("OPEN" if APPROVE > 0.5 else "DENIED") if (DENIED_UNDER > 0.5 and PRESS < 0.3) else None)
elif not REL:
    folder(SX, BY, "DENIED" if PRESS < 0.3 else None)
# a fresh folder waiting at the feeder
folder(unproj(340, BELT_SY).x, BY, None)
# folders on the spur / tray
if ANIM:
    if TRAVEL < 0.0:
        folder(GX, BY + 0.62, "OPEN" if APPROVE > 0.5 else "DENIED")
    else:
        # spur -> junction -> east along the belt into the release tray
        TXq = unproj(960, BELT_SY).x + 0.03
        if TRAVEL < 0.35:
            u = TRAVEL / 0.35
            folder(GX, (BY + 0.62) + (BY - (BY + 0.62)) * u, "OPEN")
        else:
            u = (TRAVEL - 0.35) / 0.65
            folder(GX + (TXq - GX) * u, BY, "OPEN", z=BELT_Z + 0.013 + 0.035 * max(0.0, (u - 0.8) / 0.2))
elif not REL:
    folder(GX, BY + 0.62, "DENIED")

# ---------------- sorting gate ----------------
# a brass diverter arm pivoting on a post at the north-east corner of the junction
piv = (GX + BELT_W / 2 + 0.02, BY - BELT_W / 2 - 0.02)
cyl("gate_post", (piv[0], piv[1], BELT_Z + 0.12), 0.035, 0.26, brass_d)
# arm pivots about the post: NORTH (angled, deflecting north) -> EAST (lying along the north side, spur blocked)
ang0 = math.radians(62); cx0 = GX + 0.10; cy0 = BY + 0.02
cx1 = GX; cy1 = BY + BELT_W / 2
g = GATE * GATE * (3 - 2 * GATE)
ang = ang0 * (1 - g)
cx = cx0 + (cx1 - cx0) * g; cy = cy0 + (cy1 - cy0) * g
box("gate_arm", (cx, cy, BELT_Z + 0.14), (0.70 + (BELT_W + 0.04 - 0.70) * g, 0.035, 0.18), brass, rot=(0, 0, ang), bevel=0.004)

# ---------------- release tray at the east end of the belt ----------------
TX = unproj(960, BELT_SY).x
box("tray", (TX + 0.05, BY, BELT_Z + 0.03), (0.56, BELT_W + 0.06, 0.035), walnut, bevel=0.006)
for s_ in (-1, 1):
    box("tray_lip", (TX + 0.05, BY + s_ * (BELT_W / 2 + 0.03), BELT_Z + 0.07), (0.56, 0.025, 0.06), brass_d)
box("tray_lip_e", (TX + 0.32, BY, BELT_Z + 0.07), (0.025, BELT_W + 0.08, 0.06), brass_d)
tray_on = REL or (ANIM and TRAVEL > 0.97)
box("tray_lamp", (TX + 0.32, BY, BELT_Z + 0.105), (0.03, BELT_W * 0.6, 0.012), teal if tray_on else amber)
if REL:
    folder(TX + 0.03, BY, "OPEN", z=BELT_Z + 0.048)

# ---------------- pendant lamps ----------------
for sx, ln in ((420, 1.9), (960, 1.9)):
    lx = unproj(sx, 760).x; ly = unproj(sx, 760).y
    box("pend_body", (lx, ly, 2.02), (ln, 0.20, 0.09), brass, bevel=0.01)
    box("pend_shade", (lx, ly, 2.085), (ln + 0.06, 0.26, 0.045), walnut_d, bevel=0.006)
    box("pend_glow", (lx, ly, 1.972), (ln - 0.06, 0.15, 0.012), lamp_glow)
    box("pend_glow_front", (lx, ly - 0.104, 2.015), (ln - 0.10, 0.008, 0.035), lamp_glow)
    for s_ in (-1, 1):
        box("pend_rod", (lx + s_ * ln * 0.35, ly, 2.65), (0.012, 0.012, 1.10), iron)
    light('AREA', (lx, ly, 1.96), 110.0, (1.0, 0.82, 0.60), size=ln, size_y=0.22, aim=(lx, ly, 0.0))

# ---------------- flat-file cabinet and planter, kept sparse ----------------
# (cabinet sits against the wall between LANDING door and plate)
FX = unproj(372, 262).x
box("cabinet", (FX, Y_WALL - 0.30, 0.46), (0.95, 0.52, 0.92), walnut, bevel=0.01)
for k in range(3):
    zz = 0.18 + k * 0.28
    box("cab_drawer", (FX, Y_WALL - 0.565, zz), (0.87, 0.012, 0.24), walnut_d, bevel=0.004)
    box("cab_pull", (FX, Y_WALL - 0.58, zz), (0.22, 0.02, 0.025), brass)
    box("cab_label", (FX - 0.28, Y_WALL - 0.575, zz + 0.04), (0.12, 0.006, 0.05), brass_d)
box("cabinet_top", (FX, Y_WALL - 0.30, 0.935), (0.99, 0.56, 0.03), walnut_d, bevel=0.004)

PLX = unproj(150, 640).x; PLY = unproj(110, 640).y
box("planter", (PLX, PLY, 0.24), (0.50, 0.50, 0.48), planter_m, bevel=0.015)
box("planter_band", (PLX, PLY, 0.40), (0.52, 0.52, 0.03), brass_d)
box("planter_soil", (PLX, PLY, 0.485), (0.44, 0.44, 0.01), soil)
random.seed(3)
for k in range(11):
    a = k / 11 * math.tau + random.uniform(-0.2, 0.2)
    L = random.uniform(0.34, 0.52)
    tilt = random.uniform(0.55, 0.95)
    fx = PLX + math.cos(a) * 0.05; fy = PLY + math.sin(a) * 0.05
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=6, radius=1.0, location=(fx, fy, 0.52))
    o = bpy.context.active_object; o.name = "frond"
    o.scale = (0.055, L / 2, 0.012)
    o.rotation_euler = (math.sin(a) * tilt, -math.cos(a) * tilt, 0)
    o.location = (fx + math.cos(a) * L * 0.42 * math.cos(tilt), fy + math.sin(a) * L * 0.42 * math.cos(tilt), 0.52 + L * 0.42 * math.sin(tilt))
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(leaf if k % 2 == 0 else leaf_d)
    for p in o.data.polygons: p.use_smooth = True

# ---------------- lighting ----------------
light('SUN', (0, 0, 6), 0.25, (1.0, 0.86, 0.70), size=35, rot=(math.radians(40), math.radians(-8), math.radians(-15)))
# warm fill over the south aisle
light('AREA', (0.0, unproj(640, 660).y, 3.4), 70.0, (1.0, 0.86, 0.70), size=8.0, size_y=1.2, aim=(0.0, unproj(640, 660).y, 0.0))
# wall wash
light('AREA', (0.0, Y_WALL - 1.2, 3.0), 45.0, (1.0, 0.84, 0.64), size=8.0, size_y=0.6, aim=(0.0, Y_WALL, 1.4))
# status glow at the stamper
light('POINT', (SX, BY - 0.7, POST_H + 0.05), 5.0, (0.45, 0.95, 0.88) if APPROVE > 0.5 else (1.0, 0.60, 0.36), size=0.3)
if REL:
    light('POINT', (TX + 0.1, BY - 0.3, BELT_Z + 0.4), 6.0, (0.45, 0.95, 0.88), size=0.3)

sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("B2 PREVIEW RENDERED", STATE, OUT)
