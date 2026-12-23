"""Level 3 (B1, The Schedule) design preview: CALENDAR HALL, the signature B1 room. PREVIEW ONLY, not wired into the game.
Same camera as the game's rooms and the approved Message Room redesign: front-on ortho 8.4 units across 1280 px, pitch 38 deg,
yaw 0, Cycles, Filmic / Medium High Contrast. Pure procedural Blender geometry, no AI art. Graded and composited by b1_post.py.

STATE=busy  the room as found: the frosted Calendar Block sits across the middle lane, amber BUSY status bar
STATE=free  after BUSY -> FREE: the block has slid west along its floor rail, teal FREE light down the opened lane
STATE=slide the block part-way along the rail (SLIDE=0..1, 0 = busy, 1 = free), for the clip
STATE=blockmask  the FREE room with the block and its rail shoes as a white mask (film transparent), to cut the block out
NOBLOCK=1  with STATE=free: the FREE room without the block (the clip's clean base plate)
usage: STATE=busy blender -b -P art/tools/b1/b1_preview.py -- [SAMPLES] [OUT_PNG]
"""
import bpy, math, os, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(argv[0]) if argv else 64
OUT = argv[1] if len(argv) > 1 else "/workspace/b1-preview/raw.png"
STATE = os.environ.get("STATE", "busy")
NOBLOCK = os.environ.get("NOBLOCK", "0") == "1"
if STATE == "busy": SLIDE = 0.0
elif STATE == "free" or STATE == "blockmask": SLIDE = 1.0
else: SLIDE = float(os.environ.get("SLIDE", "0.5"))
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
sc.cycles.transparent_max_bounces = 8
sc.render.resolution_x = W
sc.render.resolution_y = H
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'PNG'
MASK = STATE == "blockmask"
sc.render.image_settings.color_mode = 'RGBA' if MASK else 'RGB'
sc.render.film_transparent = MASK
sc.view_settings.view_transform = 'Filmic'
sc.view_settings.look = 'Medium High Contrast'
sc.view_settings.exposure = 0.10

world = bpy.data.worlds.new("W"); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.010, 0.016, 0.020, 1.0)
bg.inputs["Strength"].default_value = 0.45

# ---------------- camera ----------------
PITCH = math.radians(38.0); SIN_P = math.sin(PITCH); COS_P = math.cos(PITCH)
PXU = W / 8.4
def unproj(sx, sy, z=0.0):
    return Vector(((sx - 640) / PXU, ((360 - sy) / PXU - z * COS_P) / SIN_P, z))
def zpx(px): return (px / PXU) / COS_P
cam_d = bpy.data.cameras.new("Cam"); cam_d.type = 'ORTHO'; cam_d.ortho_scale = 8.4; cam_d.clip_end = 100
cam = bpy.data.objects.new("Cam", cam_d); sc.collection.objects.link(cam)
cam.location = (0.0, -18 * COS_P, 18 * SIN_P); cam.rotation_euler = (math.radians(52.0), 0.0, 0.0); sc.camera = cam

# ---------------- helpers ----------------
def lin(c):
    def f(v):
        v = v / 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (f(c[0]), f(c[1]), f(c[2]), 1.0)

def mat(name, rgb, rough=0.6, metal=0.0, emit=0.0, emit_rgb=None, bump=0.0, bump_scale=40.0, coat=0.0,
        trans=0.0, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = lin(rgb)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if coat > 0:
        b.inputs["Coat Weight"].default_value = coat; b.inputs["Coat Roughness"].default_value = 0.2
    if trans > 0:
        b.inputs["Transmission Weight"].default_value = trans
        b.inputs["IOR"].default_value = 1.45
    if alpha < 1.0:
        b.inputs["Alpha"].default_value = alpha
        m.surface_render_method = 'BLENDED' if hasattr(m, "surface_render_method") else m.surface_render_method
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

def poured_concrete(name, base, joint, slab=1.25):
    """Smooth poured slate concrete: big calm slabs with hairline joints, broad soft tonal drift, faint polish."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    br = nt.nodes.new("ShaderNodeTexBrick"); br.offset = 0.5
    br.inputs["Scale"].default_value = 1.0 / slab
    br.inputs["Mortar Size"].default_value = 0.004; br.inputs["Mortar Smooth"].default_value = 0.6
    br.inputs["Brick Width"].default_value = 1.0; br.inputs["Row Height"].default_value = 1.0
    br.inputs["Color1"].default_value = lin(base)
    br.inputs["Color2"].default_value = lin(tuple(min(255, int(v * 1.06 + 1)) for v in base))
    br.inputs["Mortar"].default_value = lin(joint)
    nt.links.new(geo.outputs["Position"], br.inputs["Vector"])
    ns = nt.nodes.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 1.6; ns.inputs["Detail"].default_value = 3.0
    nt.links.new(geo.outputs["Position"], ns.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = 'RGBA'; mix.blend_type = 'OVERLAY'; mix.inputs["Factor"].default_value = 0.09
    nt.links.new(br.outputs["Color"], mix.inputs["A"]); nt.links.new(ns.outputs["Color"], mix.inputs["B"])
    fine = nt.nodes.new("ShaderNodeTexNoise"); fine.inputs["Scale"].default_value = 60.0; fine.inputs["Detail"].default_value = 4.0
    nt.links.new(geo.outputs["Position"], fine.inputs["Vector"])
    b1 = nt.nodes.new("ShaderNodeBump"); b1.inputs["Strength"].default_value = 0.05; b1.inputs["Distance"].default_value = 0.004
    nt.links.new(fine.outputs["Fac"], b1.inputs["Height"])
    b2 = nt.nodes.new("ShaderNodeBump"); b2.inputs["Strength"].default_value = 0.16; b2.inputs["Distance"].default_value = 0.006
    nt.links.new(br.outputs["Fac"], b2.inputs["Height"]); nt.links.new(b1.outputs["Normal"], b2.inputs["Normal"])
    p = nt.nodes.new("ShaderNodeBsdfPrincipled"); p.inputs["Roughness"].default_value = 0.40; p.inputs["Metallic"].default_value = 0.02
    p.inputs["Coat Weight"].default_value = 0.18; p.inputs["Coat Roughness"].default_value = 0.30
    nt.links.new(mix.outputs["Result"], p.inputs["Base Color"]); nt.links.new(b2.outputs["Normal"], p.inputs["Normal"])
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(p.outputs["BSDF"], o.inputs["Surface"])
    return m

def stone(name, base):
    """Matte honed stone for the back wall: very soft broad variation, no speckle."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    ns = nt.nodes.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 2.2; ns.inputs["Detail"].default_value = 4.0
    nt.links.new(geo.outputs["Position"], ns.inputs["Vector"])
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.3; cr.color_ramp.elements[0].color = lin(tuple(int(v * 0.86) for v in base))
    cr.color_ramp.elements[1].position = 0.7; cr.color_ramp.elements[1].color = lin(tuple(min(255, int(v * 1.10)) for v in base))
    nt.links.new(ns.outputs["Fac"], cr.inputs["Fac"])
    bm = nt.nodes.new("ShaderNodeBump"); bm.inputs["Strength"].default_value = 0.08; bm.inputs["Distance"].default_value = 0.01
    nt.links.new(ns.outputs["Fac"], bm.inputs["Height"])
    p = nt.nodes.new("ShaderNodeBsdfPrincipled"); p.inputs["Roughness"].default_value = 0.72
    nt.links.new(cr.outputs["Color"], p.inputs["Base Color"]); nt.links.new(bm.outputs["Normal"], p.inputs["Normal"])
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
    o = bpy.context.active_object; o.name = name; o.data.materials.append(m); return o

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

def text(name, body, loc, size, m, align='CENTER', font=None, spacing=1.0):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = body; cu.size = size; cu.align_x = align; cu.align_y = 'CENTER'
    cu.space_character = spacing; cu.extrude = 0.001
    if font: cu.font = font
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (math.radians(90), 0, 0)   # face -Y (the camera side), upright on a wall
    o.data.materials.append(m)
    return o

FONT_B = bpy.data.fonts.load("/workspace/repos/prompt-injection/game/public/assets/fonts/BarlowCondensed-ExtraBold.ttf")
FONT_M = bpy.data.fonts.load("/workspace/repos/prompt-injection/game/public/assets/fonts/IBMPlexMono-Medium.ttf")

# ---------------- palette (cool slate + anodized aluminum + amber/teal status) ----------------
floor_m = poured_concrete("floor", (64, 75, 81), (46, 55, 61), slab=1.30)
wall_m = stone("wall", (80, 91, 97))
wall_low = stone("wall_low", (62, 72, 78))
anod = mat("anod", (34, 40, 46), 0.36, 0.85)
anod_l = mat("anod_l", (78, 88, 96), 0.32, 0.9)
steel = mat("steel", (120, 130, 136), 0.30, 0.92)
brass = mat("brass", (170, 140, 82), 0.32, 0.88)
rail_groove = mat("rail_groove", (22, 27, 31), 0.55, 0.4)
dark_in = mat("dark_in", (8, 11, 13), 0.9)
frost = mat("frost", (196, 214, 216), 0.42, 0.0, trans=1.0)
frost_part = mat("frost_part", (150, 170, 176), 0.55, 0.0, trans=1.0)
frost_door = mat("frost_door", (170, 196, 200), 0.5, 0.0, emit=0.55, emit_rgb=(150, 184, 190), trans=0.6)
ceil_strip = mat("ceil_strip", (225, 238, 240), 0.4, emit=2.6, emit_rgb=(214, 232, 238))
strip_housing = mat("strip_housing", (40, 46, 52), 0.5, 0.6)
clock_face = mat("clock_face", (10, 14, 17), 0.25, 0.2, coat=0.6)
amber = mat("amber", (236, 150, 96), 0.35, emit=3.2, emit_rgb=(240, 146, 88))
amber_dim = mat("amber_dim", (150, 96, 64), 0.4, emit=0.8, emit_rgb=(190, 116, 70))
teal = mat("teal", (110, 214, 200), 0.35, emit=3.0, emit_rgb=(104, 214, 198))
teal_dim = mat("teal_dim", (70, 130, 124), 0.4, emit=0.9, emit_rgb=(90, 170, 160))
clock_amber = mat("clock_amber", (255, 190, 120), 0.3, emit=4.0, emit_rgb=(255, 184, 110))
clock_teal = mat("clock_teal", (140, 230, 220), 0.3, emit=3.0, emit_rgb=(130, 226, 214))
board_m = mat("board", (40, 48, 54), 0.55, 0.3)
tile_busy = mat("tile_busy", (214, 150, 110), 0.6)
tile_free = mat("tile_free", (150, 206, 196), 0.6)
tile_plain = mat("tile_plain", (120, 132, 138), 0.6)
oak = mat("oak", (118, 96, 74), 0.5)
planter_m = mat("planter", (70, 80, 84), 0.45, 0.2)
soil = mat("soil", (26, 22, 18), 0.95)
leaf = mat("leaf", (52, 104, 86), 0.45, coat=0.12)
leaf_d = mat("leaf_d", (34, 74, 64), 0.5)

WHITE = mat("mask_white", (255, 255, 255), 1.0, emit=1.0, emit_rgb=(255, 255, 255))
if MASK:
    WHITE.use_nodes = True
    nt = WHITE.node_tree; nt.nodes.clear()
    em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (1, 1, 1, 1)
    oo = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(em.outputs[0], oo.inputs[0])

# ---------------- layout anchors (screen space) ----------------
Y_WALL = unproj(640, 262).y           # back wall foot
WALL_H = zpx(262 - 0) + 0.0
X_L = unproj(-60, 262).x; X_R = unproj(1340, 262).x

# ---------------- floor ----------------
box("floor", (0, Y_WALL - 4.0, -0.15), (X_R - X_L + 2, 9.0, 0.30), floor_m)

# three east-west lanes marked by recessed guide tracks (thin dark grooves with a steel lip), running the width of the hall
LANE_Y = [unproj(640, 372).y, unproj(640, 512).y, unproj(640, 650).y]   # track lines between/around lanes
for i, ty in enumerate(LANE_Y):
    box(f"track_{i}", (0, ty, -0.004), (X_R - X_L, 0.050, 0.010), rail_groove)
    for sy in (-1, 1):
        box(f"tracklip_{i}", (0, ty + sy * 0.030, 0.001), (X_R - X_L, 0.010, 0.004), steel)

# ---------------- back wall ----------------
WH = 2.6
box("back_wall", (0, Y_WALL + 0.18, WH / 2), (X_R - X_L + 2, 0.36, WH), wall_m)
box("dado", (0, Y_WALL - 0.012, 0.30), (X_R - X_L + 2, 0.03, 0.60), wall_low)
box("dado_trim", (0, Y_WALL - 0.03, 0.605), (X_R - X_L + 2, 0.02, 0.018), anod_l)
box("skirting", (0, Y_WALL - 0.03, 0.04), (X_R - X_L + 2, 0.03, 0.08), anod)

# doorway to the Log Room, east end of the back wall: dark anodized frame, frosted transom, teal when FREE
DX = unproj(1062, 262).x
DW, DH = 1.05, 2.05
box("door_in", (DX, Y_WALL + 0.02, DH / 2), (DW, 0.05, DH), dark_in)
for sx in (-1, 1):
    box("door_jamb", (DX + sx * (DW / 2 + 0.045), Y_WALL - 0.04, (DH + 0.09) / 2), (0.09, 0.10, DH + 0.09), anod, bevel=0.006)
box("door_head", (DX, Y_WALL - 0.04, DH + 0.045), (DW + 0.18, 0.10, 0.09), anod, bevel=0.006)
box("door_transom", (DX, Y_WALL - 0.005, DH - 0.20), (DW - 0.04, 0.02, 0.34), frost)
box("door_transom_bar", (DX, Y_WALL - 0.02, DH - 0.38), (DW - 0.02, 0.03, 0.025), anod)
# door leaf: frosted glass, slid partly open into the wall pocket on the east side (a glimpse of the lit room beyond)
box("door_leaf", (DX + 0.34, Y_WALL - 0.012, (DH - 0.40) / 2), (DW - 0.36, 0.025, DH - 0.40), frost_door, bevel=0.004)
box("door_leaf_edge2", (DX + 0.34 - (DW - 0.36) / 2, Y_WALL - 0.012, (DH - 0.40) / 2), (0.035, 0.035, DH - 0.40), anod_l)
box("door_leaf_edge", (DX + 9 - (DW - 0.30) / 2, Y_WALL - 0.012, (DH - 0.40) / 2), (0.035, 0.035, DH - 0.40), anod_l)
beyond = teal_dim if SLIDE > 0.5 else mat("beyond", (120, 140, 146), 0.6, emit=1.1, emit_rgb=(150, 176, 182))
box("door_beyond", (DX - 0.25, Y_WALL + 0.0, 0.55), (0.50, 0.01, 1.1), beyond)
box("door_thresh", (DX, Y_WALL - 0.16, 0.003), (DW + 0.1, 0.10, 0.006), steel)
plate_m = mat("plate", (30, 36, 41), 0.45, 0.4)
box("door_plate", (DX, Y_WALL - 0.035, DH + 0.22), (0.62, 0.02, 0.13), plate_m, bevel=0.004)
text("door_label", "LOG ROOM", (DX, Y_WALL - 0.05, DH + 0.22), 0.085, steel, font=FONT_B, spacing=1.15)

box("door_lamp", (DX, Y_WALL - 0.095, DH + 0.045), (DW * 0.55, 0.012, 0.028), teal if SLIDE > 0.5 else mat("lamp_off", (70, 84, 88), 0.4, emit=0.25, emit_rgb=(110, 140, 144)))

# west door back to the B1 Landing
WX = unproj(150, 262).x
box("wdoor_in", (WX, Y_WALL + 0.02, DH / 2), (DW, 0.05, DH), dark_in)
for sx in (-1, 1):
    box("wdoor_jamb", (WX + sx * (DW / 2 + 0.045), Y_WALL - 0.04, (DH + 0.09) / 2), (0.09, 0.10, DH + 0.09), anod, bevel=0.006)
box("wdoor_head", (WX, Y_WALL - 0.04, DH + 0.045), (DW + 0.18, 0.10, 0.09), anod, bevel=0.006)
box("wdoor_leaf", (WX, Y_WALL - 0.005, (DH - 0.02) / 2), (DW - 0.02, 0.025, DH - 0.02), frost_door, bevel=0.004)
box("wdoor_bar", (WX, Y_WALL - 0.02, 1.0), (DW - 0.02, 0.03, 0.03), anod_l)

# ---------------- digital wall clock, stuck on AUG 14 11:47 ----------------
CX = unproj(470, 262).x
CZ = 1.62
box("clock_case", (CX, Y_WALL - 0.05, CZ), (1.46, 0.08, 0.62), anod, bevel=0.012)
box("clock_face", (CX, Y_WALL - 0.092, CZ), (1.36, 0.01, 0.52), clock_face)
text("clock_date", "AUG 14", (CX - 0.36, Y_WALL - 0.10, CZ + 0.02), 0.25, clock_amber, font=FONT_M, spacing=1.0)
text("clock_time", "11:47", (CX + 0.41, Y_WALL - 0.10, CZ + 0.02), 0.25, clock_teal, font=FONT_M, spacing=1.0)
box("clock_dot_a", (CX + 0.035, Y_WALL - 0.10, CZ + 0.02), (0.026, 0.006, 0.026), clock_amber)
pass
text("clock_sub", "B1  SCHEDULE", (CX, Y_WALL - 0.10, CZ - 0.19), 0.07, anod_l, font=FONT_B, spacing=1.3)

# ---------------- minimal magnetic schedule board ----------------
BX = unproj(760, 262).x
box("board_frame", (BX, Y_WALL - 0.04, CZ), (1.30, 0.06, 0.66), anod_l, bevel=0.008)
box("board", (BX, Y_WALL - 0.072, CZ), (1.22, 0.01, 0.58), board_m)
for r in range(3):
    zz = CZ + 0.17 - r * 0.17
    box("board_rule", (BX, Y_WALL - 0.078, zz - 0.07), (1.14, 0.002, 0.004), anod_l)
    for cidx in range(4):
        xx = BX - 0.42 + cidx * 0.28
        busy = (r + cidx) % 3 != 1 or SLIDE < 0.5 and (r, cidx) == (1, 2)
        if SLIDE > 0.5 and (r, cidx) in ((1, 2), (0, 1)): busy = False
        box("board_tile", (xx, Y_WALL - 0.08, zz), (0.20, 0.006, 0.085), tile_busy if busy else tile_free, bevel=0.003)

# ---------------- ceiling light strips (seen as slim glowing bars high on the wall line, casting pools) ----------------

SLIT_Z = 2.10
for x0, x1 in ((X_L + 0.2, unproj(330, 262).x), (unproj(610, 262).x, unproj(905, 262).x), (unproj(1160, 262).x, X_R - 0.2)):
    box("slit_recess", ((x0 + x1) / 2, Y_WALL - 0.004, SLIT_Z), (x1 - x0 + 0.04, 0.012, 0.075), anod)
    box("slit_light", ((x0 + x1) / 2, Y_WALL - 0.012, SLIT_Z), (x1 - x0, 0.006, 0.040), ceil_strip)

# ---------------- frosted side partitions (fixed conference glass), left and right edges ----------------
def fixed_partition(x, y0, y1):
    box("fp_glass", (x, (y0 + y1) / 2, 1.05), (0.03, y1 - y0, 1.55), frost_part)
    box("fp_top", (x, (y0 + y1) / 2, 1.84), (0.05, y1 - y0, 0.04), anod)
    box("fp_bot", (x, (y0 + y1) / 2, 0.26), (0.05, y1 - y0, 0.05), anod)
    for yy in (y0, y1):
        box("fp_post", (x, yy, 0.93), (0.06, 0.06, 1.86), anod, bevel=0.005)
fixed_partition(unproj(62, 262).x, Y_WALL - 0.1, Y_WALL - 2.6)
fixed_partition(unproj(1222, 262).x, Y_WALL - 0.1, Y_WALL - 2.6)

# ---------------- conference table edge, south-west foreground ----------------
TX = unproj(250, 640).x; TY = unproj(250, 640).y
box("table_top", (TX, TY, 0.72), (2.2, 0.95, 0.05), oak, bevel=0.012)
box("table_edge", (TX, TY - 0.475, 0.70), (2.2, 0.012, 0.03), anod_l)
for sx in (-1, 1):
    box("table_leg", (TX + sx * 0.85, TY, 0.35), (0.06, 0.70, 0.70), anod)
# one chair tucked at the table
CHX = TX + 1.45; CHY = TY + 0.05
box("chair_seat", (CHX, CHY, 0.45), (0.44, 0.46, 0.05), anod_l, bevel=0.01)
box("chair_back", (CHX + 0.21, CHY, 0.72), (0.04, 0.46, 0.50), mat("chair_fabric", (58, 72, 78), 0.85), bevel=0.01)
for sx in (-1, 1):
    box("chair_leg", (CHX, CHY + sx * 0.20, 0.22), (0.40, 0.03, 0.44), anod)

# ---------------- planter with a fern, north-east by the Log Room door ----------------
PX = unproj(905, 300).x; PY = Y_WALL - 0.42
box("planter", (PX, PY, 0.24), (0.52, 0.52, 0.48), planter_m, bevel=0.015)
box("planter_soil", (PX, PY, 0.485), (0.46, 0.46, 0.01), soil)
import random
random.seed(3)
for k in range(11):
    a = k / 11 * math.tau + random.uniform(-0.2, 0.2)
    L = random.uniform(0.34, 0.52)
    tilt = random.uniform(0.55, 0.95)
    fx = PX + math.cos(a) * 0.05; fy = PY + math.sin(a) * 0.05
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=6, radius=1.0, location=(fx, fy, 0.52))
    o = bpy.context.active_object; o.name = "frond"
    o.scale = (0.055, L / 2, 0.012)
    o.rotation_euler = (0, -tilt * math.cos(a) * 0 + 0, 0)
    # orient: long axis along radial direction, tilted up then drooping
    o.rotation_euler = (math.sin(a) * tilt, -math.cos(a) * tilt, 0)
    o.location = (fx + math.cos(a) * L * 0.42 * math.cos(tilt), fy + math.sin(a) * L * 0.42 * math.cos(tilt), 0.52 + L * 0.42 * math.sin(tilt))
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(leaf if k % 2 == 0 else leaf_d)
    for p in o.data.polygons: p.use_smooth = True

# ---------------- the Calendar Block on its floor rail ----------------
RAIL_Y = unproj(640, 470).y
BUSY_X = unproj(640, 470).x
FREE_X = unproj(300, 470).x
BX_ = BUSY_X + (FREE_X - BUSY_X) * SLIDE
BW = 1.70     # width across the lane (x)
BH = 1.62
rail_objs_x0 = FREE_X - BW / 2 - 0.25; rail_objs_x1 = BUSY_X + BW / 2 + 0.25
# rail: a recessed steel track running west-east, with the block's parking pocket at the west end
box("cb_rail", ((rail_objs_x0 + rail_objs_x1) / 2, RAIL_Y, -0.004), (rail_objs_x1 - rail_objs_x0, 0.11, 0.010), rail_groove)
for sy in (-1, 1):
    box("cb_rail_lip", ((rail_objs_x0 + rail_objs_x1) / 2, RAIL_Y + sy * 0.062, 0.001), (rail_objs_x1 - rail_objs_x0, 0.012, 0.005), steel)
box("cb_pocket", (FREE_X, RAIL_Y, 0.0), (BW + 0.12, 0.20, 0.004), mat("pocket", (42, 50, 56), 0.5, 0.3))

block = []
if not NOBLOCK:
    g = box("cb_glass", (BX_, RAIL_Y, 0.20 + (BH - 0.30) / 2), (BW - 0.10, 0.028, BH - 0.30), frost, bevel=0.003); block.append(g)
    for sx in (-1, 1):
        block.append(box("cb_stile", (BX_ + sx * (BW / 2 - 0.025), RAIL_Y, BH / 2 + 0.04), (0.05, 0.06, BH - 0.02), anod, bevel=0.005))
    block.append(box("cb_bottom", (BX_, RAIL_Y, 0.15), (BW, 0.07, 0.14), anod, bevel=0.006))
    block.append(box("cb_top", (BX_, RAIL_Y, BH + 0.03), (BW, 0.07, 0.07), anod, bevel=0.006))
    # status bar on the top rail: amber BUSY, teal FREE
    sb = amber if SLIDE < 0.5 else teal
    block.append(box("cb_status", (BX_, RAIL_Y - 0.037, BH + 0.03), (BW - 0.16, 0.006, 0.030), sb))
    # a slim horizontal mid rail, like a schedule row line
    block.append(box("cb_mid", (BX_, RAIL_Y, 0.98), (BW - 0.08, 0.04, 0.022), anod_l))
    for sx in (-1, 1):
        block.append(box("cb_shoe", (BX_ + sx * (BW / 2 - 0.12), RAIL_Y, 0.05), (0.16, 0.13, 0.06), anod_l, bevel=0.005))
    # small card holder on the camera-side stile
    block.append(box("cb_holder", (BX_ + BW / 2 + 0.0, RAIL_Y - 0.035, 1.12), (0.05, 0.012, 0.05), anod_l))

if MASK:
    keep = set(block)
    for o in list(sc.collection.objects):
        if o.type == 'MESH' and o not in keep: o.hide_render = True
        if o.type == 'LIGHT': o.hide_render = True
    for o in block: o.data.materials.clear(); o.data.materials.append(WHITE)
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.view_settings.exposure = 0
    bg.inputs["Strength"].default_value = 0.0

lane_glow = mat("lane_glow", (78, 112, 112), 0.32, 0.05, emit=0.10 * SLIDE, emit_rgb=(100, 200, 188), coat=0.3)
lane_edge = mat("lane_edge", (150, 236, 224), 0.4, emit=0.9 * SLIDE, emit_rgb=(140, 236, 220))
if SLIDE > 0.6:
    LX0 = BUSY_X - 0.62; LX1 = DX + 0.50
    LY0 = RAIL_Y - 0.50; LY1 = RAIL_Y + 0.50
    for yy in (LY0, LY1):
        box("lane_edge_h", ((LX0 + LX1) / 2, yy, 0.004), (LX1 - LX0, 0.018, 0.003), lane_edge)
    box("lane_edge_w", (LX0, (LY0 + LY1) / 2, 0.004), (0.018, LY1 - LY0, 0.003), lane_edge)
    # a short square-cornered turn north toward the door threshold
    TX0 = DX - 0.50; TX1 = DX + 0.50
    for xx in (TX0, TX1):
        box("lane_turn_edge", (xx, (LY1 + 0.0 + Y_WALL - 0.22) / 2, 0.004), (0.018, (Y_WALL - 0.22) - LY1, 0.003), lane_edge)

# ---------------- lighting ----------------
# soft cool daylight-ish fill from above
light('SUN', (0, 0, 6), 0.35, (0.66, 0.78, 0.86), size=35, rot=(math.radians(40), math.radians(-8), math.radians(-15)))
# three ceiling strips: long rectangular area lights above the lanes
for i, sy in enumerate((300, 470, 640)):
    yy = unproj(640, sy).y
    light('AREA', (0.0, yy, 3.6), 95.0, (0.80, 0.90, 0.95), size=7.2, size_y=0.22, aim=(0.0, yy, 0.0))
# visible slim strip fixtures floating at the top edge of frame (the near strip), plus two farther ones
for i, sy in enumerate(()):
    yy = unproj(640, sy, 2.5).y
    box("ceil_fixture", (0, yy, 2.52), (6.4, 0.16, 0.05), strip_housing)
    box("ceil_strip", (0, yy, 2.49), (6.2, 0.10, 0.012), ceil_strip)
# wall wash: cool light grazing down the back wall
light('AREA', (0.0, Y_WALL - 0.9, 3.0), 40.0, (0.70, 0.84, 0.90), size=7.0, size_y=0.6, aim=(0.0, Y_WALL, 1.2))
# status light: amber pool at the block while BUSY; teal wash down the opened lane toward the Log Room door when FREE
if SLIDE < 0.5:
    light('AREA', (BUSY_X, RAIL_Y - 0.1, BH + 0.2), 22.0, (1.0, 0.58, 0.34), size=BW * 0.9, size_y=0.3, aim=(BUSY_X, RAIL_Y - 0.9, 0.0))
    light('POINT', (BUSY_X, RAIL_Y - 0.25, 0.5), 6.0, (1.0, 0.62, 0.38), size=0.4)
else:
    t = SLIDE
    lx = BUSY_X + 0.4
    light('AREA', (lx, RAIL_Y, 0.08), 0.0, (0.4, 1.0, 0.9))
    spot_to = (DX, Y_WALL - 0.3, 0.0)
    light('SPOT', (BUSY_X - 0.2, RAIL_Y - 0.2, 3.0), 150.0 * t, (0.42, 0.95, 0.86), size=0.9, spot=70, blend=0.95,
          aim=((BUSY_X + DX) / 2 + 0.2, (RAIL_Y + Y_WALL) / 2 - 0.2, 0.0))
    light('AREA', (DX, Y_WALL - 0.2, 1.6), 26.0, (0.45, 0.95, 0.86), size=DW, size_y=0.4, aim=(DX, Y_WALL - 1.6, 0.0))
    light('POINT', (FREE_X, RAIL_Y - 0.2, BH + 0.1), 8.0, (0.45, 0.95, 0.88), size=0.4)

sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("B1 PREVIEW RENDERED", STATE, SLIDE, OUT)
