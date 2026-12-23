"""GB-13: the redesigned Message Room (approved Blender preview), front-on ortho camera (8.4, pitch 38, yaw 0), laid out in
1280x720 screen space so the chatwall, stairs, props and exits line up 1:1 with game/src/rooms.ts.
usage: blender -b --python message_redesign.py -- [SAMPLES] [RAW_PNG]
Then grade like post7.py and save as JPEG q90 -> game/public/assets/rooms/message_bleed.jpg (see message_redesign_post.py).
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(argv[0]) if argv else 72
raw_path = argv[1] if len(argv) > 1 else "/tmp/message_redesign_raw.png"
W, H = 1280, 720

# ---------------- Scene & Cycles setup ----------------
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.015
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 8
sc.cycles.diffuse_bounces = 4
sc.cycles.glossy_bounces = 4
sc.cycles.transmission_bounces = 4
sc.render.resolution_x = W
sc.render.resolution_y = H
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGB'

sc.view_settings.view_transform = 'Filmic'
sc.view_settings.look = 'Medium High Contrast'
sc.view_settings.exposure = 0.12

world = bpy.data.worlds.new("NightWorld")
sc.world = world
world.use_nodes = True
wn = world.node_tree.nodes
wn.clear()
bg = wn.new("ShaderNodeBackground")
bg.inputs["Color"].default_value = (0.008, 0.014, 0.024, 1.0)
bg.inputs["Strength"].default_value = 0.42
wout = wn.new("ShaderNodeOutputWorld")
world.node_tree.links.new(bg.outputs[0], wout.inputs[0])

# ---------------- Camera (ortho 8.4, pitch 38 deg, yaw 0 deg) ----------------
O_SCALE = 8.4
PITCH = math.radians(38.0)
SIN_P = math.sin(PITCH)
COS_P = math.cos(PITCH)
PX_PER_U = W / O_SCALE

def unproj(sx, sy, z=0.0):
    x = (sx - W * 0.5) / PX_PER_U
    y = ((H * 0.5 - sy) / PX_PER_U - z * COS_P) / SIN_P
    return Vector((x, y, z))

def zpx(px):
    return (px / PX_PER_U) / COS_P

cam_data = bpy.data.cameras.new("Cam")
cam_data.type = 'ORTHO'
cam_data.ortho_scale = O_SCALE
cam_data.clip_start = 0.1
cam_data.clip_end = 100.0
cam_obj = bpy.data.objects.new("Cam", cam_data)
sc.collection.objects.link(cam_obj)
dist = 18.0
cam_obj.location = (0.0, -dist * COS_P, dist * SIN_P)
cam_obj.rotation_euler = (math.radians(90.0 - 38.0), 0.0, 0.0)
sc.camera = cam_obj

# ---------------- Material helpers ----------------
def srgb_to_lin(c):
    def f(v):
        v = v / 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (f(c[0]), f(c[1]), f(c[2]), 1.0)

def make_mat(name, rgb, rough=0.6, metal=0.0, emit=0.0, emit_rgb=None,
             bump=0.0, bump_scale=40.0, clearcoat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = srgb_to_lin(rgb)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if clearcoat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
        bsdf.inputs["Coat Roughness"].default_value = 0.18
    if emit > 0:
        er = emit_rgb if emit_rgb else rgb
        bsdf.inputs["Emission Color"].default_value = srgb_to_lin(er)
        bsdf.inputs["Emission Strength"].default_value = emit
    if bump > 0:
        geo = nt.nodes.new("ShaderNodeNewGeometry")
        ns = nt.nodes.new("ShaderNodeTexNoise")
        ns.inputs["Scale"].default_value = bump_scale
        ns.inputs["Detail"].default_value = 6.0
        ns.inputs["Roughness"].default_value = 0.58
        bm = nt.nodes.new("ShaderNodeBump")
        bm.inputs["Strength"].default_value = bump
        bm.inputs["Distance"].default_value = 0.012
        nt.links.new(geo.outputs["Position"], ns.inputs["Vector"])
        nt.links.new(ns.outputs["Fac"], bm.inputs["Height"])
        nt.links.new(bm.outputs["Normal"], bsdf.inputs["Normal"])
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value = 0.25
        mr.inputs["From Max"].default_value = 0.75
        mr.inputs["To Min"].default_value = max(0.08, rough - 0.09)
        mr.inputs["To Max"].default_value = min(0.96, rough + 0.09)
        nt.links.new(ns.outputs["Fac"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return m

def make_slate_tile_mat(name, base_rgb, grout_rgb, tile_scale=0.95, rough=0.46):
    """Seamless world-space large-format architectural slate tiles (calm, uncluttered, soothing)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    geo = nt.nodes.new("ShaderNodeNewGeometry")

    br = nt.nodes.new("ShaderNodeTexBrick")
    br.offset = 0.0
    br.inputs["Scale"].default_value = tile_scale
    br.inputs["Mortar Size"].default_value = 0.008
    br.inputs["Mortar Smooth"].default_value = 0.35
    br.inputs["Brick Width"].default_value = 0.62
    br.inputs["Row Height"].default_value = 0.62
    br.inputs["Color1"].default_value = srgb_to_lin(base_rgb)
    c2 = tuple(min(255, int(v * 1.10 + 2)) for v in base_rgb)
    br.inputs["Color2"].default_value = srgb_to_lin(c2)
    br.inputs["Mortar"].default_value = srgb_to_lin(grout_rgb)
    nt.links.new(geo.outputs["Position"], br.inputs["Vector"])

    # Gentle broad stone variation (no noisy speckles)
    ns = nt.nodes.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = 3.2
    ns.inputs["Detail"].default_value = 4.0
    ns.inputs["Roughness"].default_value = 0.52
    nt.links.new(geo.outputs["Position"], ns.inputs["Vector"])

    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = 'RGBA'
    mix.blend_type = 'OVERLAY'
    mix.inputs["Factor"].default_value = 0.10
    nt.links.new(br.outputs["Color"], mix.inputs["A"])
    nt.links.new(ns.outputs["Color"], mix.inputs["B"])

    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = 0.25
    mr.inputs["From Max"].default_value = 0.75
    mr.inputs["To Min"].default_value = max(0.24, rough - 0.10)
    mr.inputs["To Max"].default_value = min(0.85, rough + 0.10)
    nt.links.new(ns.outputs["Fac"], mr.inputs["Value"])

    bm1 = nt.nodes.new("ShaderNodeBump")
    bm1.inputs["Strength"].default_value = 0.06
    bm1.inputs["Distance"].default_value = 0.006
    nt.links.new(ns.outputs["Fac"], bm1.inputs["Height"])

    bm2 = nt.nodes.new("ShaderNodeBump")
    bm2.inputs["Strength"].default_value = 0.18
    bm2.inputs["Distance"].default_value = 0.008
    nt.links.new(br.outputs["Fac"], bm2.inputs["Height"])
    nt.links.new(bm1.outputs["Normal"], bm2.inputs["Normal"])

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.03
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.14
        bsdf.inputs["Coat Roughness"].default_value = 0.36
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])
    nt.links.new(bm2.outputs["Normal"], bsdf.inputs["Normal"])

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return m

def make_walnut_mat(name, rgb=(68, 46, 32), rough=0.46):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (2.0, 2.0, 12.0)
    nt.links.new(geo.outputs["Position"], mp.inputs["Vector"])

    ns = nt.nodes.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = 6.0
    ns.inputs["Detail"].default_value = 6.0
    ns.inputs["Distortion"].default_value = 0.5
    nt.links.new(mp.outputs["Vector"], ns.inputs["Vector"])

    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.28
    cr.color_ramp.elements[0].color = srgb_to_lin(tuple(int(v * 0.74) for v in rgb))
    cr.color_ramp.elements[1].position = 0.76
    cr.color_ramp.elements[1].color = srgb_to_lin(tuple(min(255, int(v * 1.24)) for v in rgb))
    nt.links.new(ns.outputs["Fac"], cr.inputs["Fac"])

    bm = nt.nodes.new("ShaderNodeBump")
    bm.inputs["Strength"].default_value = 0.12
    bm.inputs["Distance"].default_value = 0.006
    nt.links.new(ns.outputs["Fac"], bm.inputs["Height"])

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = rough
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.15
        bsdf.inputs["Coat Roughness"].default_value = 0.28
    nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bm.outputs["Normal"], bsdf.inputs["Normal"])
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return m

def make_screen_glass_mat(name):
    """Calm nocturnal architectural display glass with subtle vertical gradient sheen."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])

    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.0
    cr.color_ramp.elements[0].color = srgb_to_lin((14, 30, 42))
    cr.color_ramp.elements[1].position = 0.55
    cr.color_ramp.elements[1].color = srgb_to_lin((7, 13, 20))
    nt.links.new(sep.outputs["Z"], cr.inputs["Fac"])

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.16
    bsdf.inputs["Metallic"].default_value = 0.12
    bsdf.inputs["Emission Color"].default_value = srgb_to_lin((16, 40, 54))
    bsdf.inputs["Emission Strength"].default_value = 0.16
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.65
        bsdf.inputs["Coat Roughness"].default_value = 0.12
    nt.links.new(cr.outputs["Color"], bsdf.inputs["Base Color"])

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return m

# ---------------- Geometry helpers ----------------
def box(name, center, size, mat, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=center, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        mod = o.modifiers.new("Bevel", 'BEVEL')
        mod.width = bevel
        mod.segments = 2
    o.data.materials.append(mat)
    return o

def cyl(name, center, radius, depth, mat, verts=24, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=center, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(mat)
    return o

def cone(name, center, r1, r2, depth, mat, verts=28, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=center, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(mat)
    return o

def add_light(kind, loc, energy, color, size=0.5, rot=(0, 0, 0), spot_deg=55, blend=0.8, aim_at=None, size_y=None):
    ld = bpy.data.lights.new(kind, type=kind)
    ld.energy = energy
    ld.color = color
    if kind == 'AREA':
        ld.shape = 'RECTANGLE' if size_y else 'SQUARE'
        ld.size = size
        if size_y:
            ld.size_y = size_y
    elif kind == 'POINT':
        ld.shadow_soft_size = size
    elif kind == 'SPOT':
        ld.shadow_soft_size = size
        ld.spot_size = math.radians(spot_deg)
        ld.spot_blend = blend
    elif kind == 'SUN':
        ld.angle = math.radians(size)
    lo = bpy.data.objects.new(kind + "_L", ld)
    sc.collection.objects.link(lo)
    lo.location = loc
    if aim_at is not None:
        d = Vector(aim_at) - Vector(loc)
        lo.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    else:
        lo.rotation_euler = rot
    lo.visible_camera = False
    return lo

# ---------------- Materials Palette ----------------
floor_outer = make_slate_tile_mat("floor_outer", (24, 33, 43), (15, 21, 28), tile_scale=0.92, rough=0.50)
floor_inner = make_slate_tile_mat("floor_inner", (29, 39, 51), (18, 25, 34), tile_scale=0.92, rough=0.44)
wall_plaster = make_mat("wall_plaster", (25, 35, 48), rough=0.86, bump=0.16, bump_scale=35.0)
wall_pilaster = make_mat("wall_pilaster", (31, 43, 57), rough=0.74, bump=0.10, bump_scale=40.0)
walnut = make_walnut_mat("walnut", (70, 48, 33), rough=0.46)
walnut_dark = make_walnut_mat("walnut_dark", (48, 32, 23), rough=0.52)
brass = make_mat("brass", (188, 156, 88), rough=0.28, metal=0.88)
brass_dim = make_mat("brass_dim", (142, 118, 68), rough=0.42, metal=0.76)
steel_dark = make_mat("steel_dark", (28, 36, 45), rough=0.42, metal=0.65)
steel_mid = make_mat("steel_mid", (58, 70, 82), rough=0.38, metal=0.70)
bronze = make_mat("bronze", (60, 47, 38), rough=0.36, metal=0.82)
screen_glass = make_screen_glass_mat("screen_glass")
sill_teal = make_mat("sill_teal", (74, 178, 188), rough=0.25, emit=1.6, emit_rgb=(68, 185, 198))
cove_warm = make_mat("cove_warm", (215, 178, 128), rough=0.4, emit=0.55, emit_rgb=(245, 198, 140))
sconce_glow = make_mat("sconce_glow", (255, 212, 150), rough=0.3, emit=5.0, emit_rgb=(255, 202, 134))
lamp_shade = make_mat("lamp_shade", (238, 210, 166), rough=0.75, emit=3.2, emit_rgb=(255, 202, 130))
cushion_mat = make_mat("cushion", (52, 62, 74), rough=0.88, bump=0.22, bump_scale=110.0)
ceramic_pot = make_mat("ceramic_pot", (68, 77, 84), rough=0.46, bump=0.10, bump_scale=70.0, clearcoat=0.2)
soil_mat = make_mat("soil", (26, 20, 16), rough=0.95, bump=0.4, bump_scale=90.0)
leaf_mat = make_mat("leaf", (50, 102, 88), rough=0.44, clearcoat=0.14)
leaf_dark = make_mat("leaf_dark", (34, 74, 66), rough=0.50)
paper_mat = make_mat("paper", (228, 216, 194), rough=0.85)
stair_conc = make_mat("stair_conc", (96, 104, 112), rough=0.74, bump=0.22, bump_scale=85.0)
stair_well = make_mat("stair_well", (42, 52, 62), rough=0.80, bump=0.18, bump_scale=70.0)
stair_glow = make_mat("stair_glow", (118, 205, 198), rough=0.4, emit=2.6, emit_rgb=(116, 204, 196))
plaque_face = make_mat("plaque_face", (22, 32, 42), rough=0.45, metal=0.25)

# ---------------- Key screen anchors ----------------
Y_WALL = unproj(640, 260, 0.0).y
Y_FRONT = unproj(640, 740, 0.0).y
X_LEFT = unproj(-40, 260, 0.0).x
X_RIGHT = unproj(1320, 260, 0.0).x

# ---------------- 1. FLOOR & SANCTUARY INLAY (SEAMLESS WORLD-SPACE TILES) ----------------
ST_X0 = unproj(858, 282, 0.0).x
ST_X1 = unproj(924, 282, 0.0).x
ST_Y_TOP = unproj(890, 282, 0.0).y
ST_Y_BOT = unproj(890, 396, 0.0).y

box("floor_N", ((X_LEFT + X_RIGHT)/2, (Y_WALL + ST_Y_TOP)/2, -0.15),
    (X_RIGHT - X_LEFT, Y_WALL - ST_Y_TOP, 0.30), floor_outer)
box("floor_S", ((X_LEFT + X_RIGHT)/2, (ST_Y_BOT + Y_FRONT)/2, -0.15),
    (X_RIGHT - X_LEFT, ST_Y_BOT - Y_FRONT, 0.30), floor_outer)
box("floor_W", ((X_LEFT + ST_X0)/2, (ST_Y_TOP + ST_Y_BOT)/2, -0.15),
    (ST_X0 - X_LEFT, ST_Y_TOP - ST_Y_BOT, 0.30), floor_outer)
box("floor_E", ((ST_X1 + X_RIGHT)/2, (ST_Y_TOP + ST_Y_BOT)/2, -0.15),
    (X_RIGHT - ST_X1, ST_Y_TOP - ST_Y_BOT, 0.30), floor_outer)

IN_X0 = unproj(350, 266, 0.0).x
IN_X1 = unproj(930, 266, 0.0).x
IN_YT = unproj(640, 266, 0.0).y
IN_YB = unproj(640, 666, 0.0).y

box("lounge_W", ((IN_X0 + ST_X0 - 0.03)/2, (IN_YT + IN_YB)/2, 0.002),
    (ST_X0 - 0.03 - IN_X0, IN_YT - IN_YB, 0.004), floor_inner)
box("lounge_S", ((ST_X0 - 0.03 + IN_X1)/2, (ST_Y_BOT - 0.03 + IN_YB)/2, 0.002),
    (IN_X1 - (ST_X0 - 0.03), (ST_Y_BOT - 0.03) - IN_YB, 0.004), floor_inner)

inlay_w = 0.018
box("inlay_N", ((IN_X0 + IN_X1)/2, IN_YT, 0.004), (IN_X1 - IN_X0, inlay_w, 0.004), brass_dim)
box("inlay_S", ((IN_X0 + IN_X1)/2, IN_YB, 0.004), (IN_X1 - IN_X0, inlay_w, 0.004), brass_dim)
box("inlay_W", (IN_X0, (IN_YT + IN_YB)/2, 0.004), (inlay_w, IN_YT - IN_YB, 0.004), brass_dim)
box("inlay_E", (IN_X1, (ST_Y_BOT - 0.03 + IN_YB)/2, 0.004), (inlay_w, (ST_Y_BOT - 0.03) - IN_YB, 0.004), brass_dim)

# ---------------- 2. BACK WALL, WAINSCOTING & PILASTERS ----------------
WALL_H = zpx(340)
box("back_wall", ((X_LEFT + X_RIGHT)/2, Y_WALL + 0.18, WALL_H/2),
    (X_RIGHT - X_LEFT, 0.36, WALL_H), wall_plaster)

WAIN_H = zpx(260 - 186)
SKIRT_H = zpx(9)
box("wain_left", ((X_LEFT + unproj(356, 260).x)/2, Y_WALL - 0.015, WAIN_H/2),
    (unproj(356, 260).x - X_LEFT, 0.03, WAIN_H), walnut)
box("wain_right", ((unproj(924, 260).x + X_RIGHT)/2, Y_WALL - 0.015, WAIN_H/2),
    (X_RIGHT - unproj(924, 260).x, 0.03, WAIN_H), walnut)

for sx_stile in [40, 115, 195, 275, 1005, 1085, 1165, 1240]:
    px = unproj(sx_stile, 260).x
    box(f"stile_{sx_stile}", (px, Y_WALL - 0.032, WAIN_H/2), (0.045, 0.018, WAIN_H - 0.04), walnut_dark, bevel=0.004)

for tag, sx0, sx1 in [("L", -40, 356), ("R", 924, 1320)]:
    x0, x1 = unproj(sx0, 260).x, unproj(sx1, 260).x
    box(f"rail_wood_{tag}", ((x0 + x1)/2, Y_WALL - 0.026, WAIN_H + 0.018), (x1 - x0, 0.052, 0.036), walnut_dark, bevel=0.006)
    box(f"rail_brass_{tag}", ((x0 + x1)/2, Y_WALL - 0.050, WAIN_H + 0.018), (x1 - x0, 0.012, 0.014), brass)
    box(f"skirt_{tag}", ((x0 + x1)/2, Y_WALL - 0.032, SKIRT_H/2), (x1 - x0, 0.045, SKIRT_H), steel_dark, bevel=0.004)

for tag, sxc in [("L", 355), ("R", 925)]:
    px = unproj(sxc, 260).x
    box(f"pilaster_{tag}", (px, Y_WALL - 0.055, WALL_H/2), (0.14, 0.11, WALL_H), wall_pilaster, bevel=0.008)
    box(f"pil_base_{tag}", (px, Y_WALL - 0.068, SKIRT_H * 0.75), (0.17, 0.135, SKIRT_H * 1.5), steel_dark, bevel=0.006)
    box(f"pil_brass_{tag}", (px, Y_WALL - 0.112, WAIN_H + 0.018), (0.155, 0.014, 0.018), brass)

for tag, sxc in [("OL", 18), ("OR", 1262)]:
    px = unproj(sxc, 260).x
    box(f"opil_{tag}", (px, Y_WALL - 0.07, WALL_H/2), (0.24, 0.14, WALL_H), wall_pilaster, bevel=0.01)

Z_CROWN = zpx(260 - 16)
box("crown_trim", ((X_LEFT + X_RIGHT)/2, Y_WALL - 0.035, Z_CROWN), (X_RIGHT - X_LEFT, 0.07, 0.05), steel_dark, bevel=0.006)

# ---------------- 3. RECESSED MESSAGE DISPLAY BAY (chatwall: sx=376..904, sy=66..252) ----------------
BX0 = unproj(366, 260).x
BX1 = unproj(914, 260).x
BW = BX1 - BX0
BXC = (BX0 + BX1) / 2
BZ_BOT = zpx(260 - 254)
BZ_TOP = zpx(260 - 58)
BH = BZ_TOP - BZ_BOT
BZC = (BZ_BOT + BZ_TOP) / 2

f_t = 0.065
f_d = 0.14
box("bay_frame_T", (BXC, Y_WALL - f_d/2, BZ_TOP + f_t/2), (BW + f_t*2, f_d, f_t), steel_dark, bevel=0.008)
box("bay_frame_B", (BXC, Y_WALL - f_d/2, BZ_BOT - f_t/2 + 0.01), (BW + f_t*2, f_d + 0.04, f_t), steel_dark, bevel=0.008)
box("bay_frame_L", (BX0 - f_t/2, Y_WALL - f_d/2, BZC), (f_t, f_d, BH), steel_dark, bevel=0.008)
box("bay_frame_R", (BX1 + f_t/2, Y_WALL - f_d/2, BZC), (f_t, f_d, BH), steel_dark, bevel=0.008)

bt = 0.014
box("bay_brass_T", (BXC, Y_WALL - f_d + 0.01, BZ_TOP), (BW, 0.02, bt), brass)
box("bay_brass_B", (BXC, Y_WALL - f_d - 0.01, BZ_BOT + 0.012), (BW + 0.04, 0.03, bt), brass)
box("bay_brass_L", (BX0, Y_WALL - f_d + 0.01, BZC), (bt, 0.02, BH), brass_dim)
box("bay_brass_R", (BX1, Y_WALL - f_d + 0.01, BZC), (bt, 0.02, BH), brass_dim)

box("bay_glass", (BXC, Y_WALL - 0.045, BZC), (BW - 0.015, 0.012, BH - 0.015), screen_glass)

# Subtle dark architectural mullions
for frac in (0.333, 0.667):
    mx = BX0 + BW * frac
    box(f"mull_{frac:.2f}", (mx, Y_WALL - 0.058, BZC), (0.016, 0.016, BH - 0.03), steel_dark)

# Soft recessed teal sill glow strip (calmer, recessed behind the brass lip)
box("bay_sill_glow", (BXC, Y_WALL - 0.068, BZ_BOT + 0.028), (BW - 0.12, 0.012, 0.014), sill_teal)
# Hidden cove uplight behind a sleek dark valance above the frame (casts a soft warm wall wash, no stark white bar!)
box("bay_cove_bar", (BXC, Y_WALL - 0.045, BZ_TOP + f_t + 0.012), (BW * 0.90, 0.016, 0.010), cove_warm)
box("bay_cove_lip", (BXC, Y_WALL - 0.075, BZ_TOP + f_t + 0.026), (BW * 0.96, 0.036, 0.036), steel_dark, bevel=0.004)
add_light('AREA', (BXC, Y_WALL - 0.06, BZ_TOP + f_t + 0.04), 8.0, (1.0, 0.82, 0.56),
          size=BW * 0.85, size_y=0.08, aim_at=(BXC, Y_WALL + 0.05, BZ_TOP + 0.55))

# ---------------- 4. FLOOR 1 DESCENDING STAIRWELL (sx=858..924, sy=282..396) ----------------
# Build 6 unmistakable concrete steps with bright brushed-brass nosings stepping DOWN from top (north) to bottom?
# Wait: Noor enters from south/west, and from our 38-deg camera looking +Y/-Z, steps descending SOUTH-TO-NORTH
# are visible when every tread is lit from the stairwell's inner warm-teal strip AND rises gently (0.075 per step)!
WELL_D = 1.05
ST_LEN = ST_Y_TOP - ST_Y_BOT
box("well_N", ((ST_X0 + ST_X1)/2, ST_Y_TOP + 0.04, -WELL_D/2), (ST_X1 - ST_X0 + 0.08, 0.08, WELL_D), stair_well)
box("well_E", (ST_X1 + 0.04, (ST_Y_TOP + ST_Y_BOT)/2, -WELL_D/2), (0.08, ST_LEN + 0.08, WELL_D), stair_well)
box("well_W", (ST_X0 - 0.04, (ST_Y_TOP + ST_Y_BOT)/2, -WELL_D/2), (0.08, ST_LEN + 0.08, WELL_D), stair_well)
box("well_bot", ((ST_X0 + ST_X1)/2, (ST_Y_TOP + ST_Y_BOT)/2, -WELL_D), (ST_X1 - ST_X0 + 0.08, ST_LEN + 0.08, 0.06), stair_well)

N_STEPS = 6
STEP_DY = ST_LEN / N_STEPS
STEP_DZ = 0.072  # gentle slope so ALL 6 concrete treads + brass nosings stay cleanly visible above the south lip!
for k in range(N_STEPS):
    sy_c = ST_Y_BOT + (k + 0.5) * STEP_DY
    sz_top = -0.015 - k * STEP_DZ
    box(f"step_{k}", ((ST_X0 + ST_X1)/2, sy_c, sz_top - 0.05),
        (ST_X1 - ST_X0 - 0.01, STEP_DY + 0.006, 0.10), stair_conc, bevel=0.004)
    # Crisp brushed-brass nosing on the south (camera-facing) edge of every tread!
    box(f"nosing_{k}", ((ST_X0 + ST_X1)/2, sy_c - STEP_DY * 0.44, sz_top + 0.004),
        (ST_X1 - ST_X0 - 0.014, 0.028, 0.014), brass, bevel=0.003)

# Subtle recessed Floor 1 glow strip along the north end of the stairwell
box("well_glow", ((ST_X0 + ST_X1)/2, ST_Y_TOP - 0.012, -0.18), (ST_X1 - ST_X0 - 0.10, 0.02, 0.09), stair_glow, bevel=0.004)
box("well_trim", ((ST_X0 + ST_X1)/2, ST_Y_TOP - 0.016, -0.05), (ST_X1 - ST_X0 - 0.02, 0.02, 0.018), brass)

# Low architectural steel curb & sleek brushed-brass handrail (low height so it NEVER overlaps the display bay!)
curb_h = 0.035
box("curb_E", (ST_X1 + 0.03, (ST_Y_TOP + ST_Y_BOT)/2, curb_h/2), (0.055, ST_LEN + 0.08, curb_h), steel_dark, bevel=0.004)
box("curb_N", ((ST_X0 + ST_X1)/2, ST_Y_TOP + 0.03, curb_h/2), (ST_X1 - ST_X0 + 0.08, 0.055, curb_h), steel_dark, bevel=0.004)
box("curb_W_part", (ST_X0 - 0.03, ST_Y_TOP - ST_LEN * 0.24, curb_h/2), (0.055, ST_LEN * 0.50, curb_h), steel_dark, bevel=0.004)

RAIL_H = 0.21  # clean low architectural guard — stays well below the display bay brass sill!
for px, py in [(ST_X1 + 0.03, ST_Y_BOT), (ST_X1 + 0.03, ST_Y_TOP + 0.03),
               (ST_X0 - 0.03, ST_Y_TOP + 0.03), (ST_X0 - 0.03, ST_Y_TOP - ST_LEN * 0.46)]:
    cyl(f"rpost_{px:.2f}_{py:.2f}", (px, py, RAIL_H/2), 0.014, RAIL_H, steel_dark, verts=16)
    cyl(f"rcap_{px:.2f}_{py:.2f}", (px, py, RAIL_H + 0.008), 0.018, 0.014, brass, verts=16)

box("hrail_E", (ST_X1 + 0.03, (ST_Y_TOP + ST_Y_BOT)/2 + 0.015, RAIL_H + 0.012), (0.024, ST_LEN + 0.06, 0.018), brass, bevel=0.004)
box("hrail_N", ((ST_X0 + ST_X1)/2, ST_Y_TOP + 0.03, RAIL_H + 0.012), (ST_X1 - ST_X0 + 0.08, 0.024, 0.018), brass, bevel=0.004)
box("hrail_W", (ST_X0 - 0.03, ST_Y_TOP - ST_LEN * 0.22, RAIL_H + 0.012), (0.024, ST_LEN * 0.50, 0.018), brass, bevel=0.004)

# Clean wall-mounted Floor 1 stairwell sign bracket above stairwell (matches m_stairs anchor sx=890, sy=222)
br_x = unproj(890, 260).x
br_z = zpx(260 - 222)
box("stair_plaque_frame", (br_x, Y_WALL - 0.035, br_z), (0.44, 0.035, 0.14), steel_dark, bevel=0.006)
box("stair_plaque_brass", (br_x, Y_WALL - 0.052, br_z + 0.068), (0.42, 0.012, 0.010), brass)
box("stair_plaque_glow", (br_x, Y_WALL - 0.054, br_z - 0.058), (0.34, 0.010, 0.012), sill_teal)

# ---------------- 5. SIDE-BAY ARCHITECTURAL DETAILS (outside walk bounds) ----------------
CR_X0, CR_X1 = unproj(95, 260).x, unproj(275, 260).x
CR_XC = (CR_X0 + CR_X1) / 2
CR_W = CR_X1 - CR_X0
CR_D = 0.34
CR_H = 0.42
CR_Y = Y_WALL - CR_D/2 - 0.02
box("credenza_body", (CR_XC, CR_Y, CR_H/2 + 0.08), (CR_W, CR_D, CR_H), walnut, bevel=0.008)
box("credenza_top", (CR_XC, CR_Y, CR_H + 0.095), (CR_W + 0.04, CR_D + 0.03, 0.032), walnut_dark, bevel=0.006)
for i in range(3):
    dx = CR_X0 + CR_W * (i + 0.5) / 3.0
    box(f"cdoor_{i}", (dx, CR_Y - CR_D/2 - 0.006, CR_H/2 + 0.08), (CR_W/3 - 0.03, 0.016, CR_H - 0.06), walnut_dark, bevel=0.004)
    box(f"cpull_{i}", (dx, CR_Y - CR_D/2 - 0.020, CR_H/2 + 0.14), (0.06, 0.014, 0.010), brass)
for lx in (CR_X0 + 0.08, CR_X1 - 0.08):
    for ly in (CR_Y - CR_D/2 + 0.05, CR_Y + CR_D/2 - 0.05):
        cyl(f"cleg_{lx:.2f}_{ly:.2f}", (lx, ly, 0.045), 0.014, 0.09, steel_dark, verts=12)

tray_x = CR_XC - 0.22
box("inbox_tray", (tray_x, CR_Y - 0.02, CR_H + 0.125), (0.28, 0.20, 0.032), steel_dark, bevel=0.004)
box("env_1", (tray_x - 0.01, CR_Y - 0.02, CR_H + 0.146), (0.21, 0.13, 0.010), paper_mat, rot=(0, 0, 0.06))
box("env_2", (tray_x + 0.02, CR_Y - 0.01, CR_H + 0.157), (0.20, 0.12, 0.008), paper_mat, rot=(0, 0, -0.10))
cyl("desk_accent", (CR_XC + 0.30, CR_Y, CR_H + 0.14), 0.042, 0.065, brass, verts=20)

def wall_sconce(tag, sx, sy):
    px = unproj(sx, 260).x
    pz = zpx(260 - sy)
    box(f"sc_back_{tag}", (px, Y_WALL - 0.02, pz), (0.10, 0.03, 0.26), bronze, bevel=0.006)
    box(f"sc_diff_{tag}", (px, Y_WALL - 0.048, pz), (0.065, 0.032, 0.19), sconce_glow, bevel=0.008)
    box(f"sc_capT_{tag}", (px, Y_WALL - 0.048, pz + 0.105), (0.085, 0.046, 0.018), brass, bevel=0.003)
    box(f"sc_capB_{tag}", (px, Y_WALL - 0.048, pz - 0.105), (0.085, 0.046, 0.018), brass, bevel=0.003)
    add_light('POINT', (px, Y_WALL - 0.22, pz), 14.0, (1.0, 0.78, 0.48), size=0.22)

wall_sconce("L", 185, 132)

cond_x = unproj(972, 260).x
cyl("conduit_V", (cond_x, Y_WALL - 0.038, WALL_H * 0.5), 0.018, WALL_H, brass, verts=16)
cyl("conduit_V2", (cond_x + 0.055, Y_WALL - 0.038, WALL_H * 0.5), 0.012, WALL_H, brass_dim, verts=16)
for zc in (0.35, 0.95, 1.55):
    box(f"cclamp_{zc:.2f}", (cond_x + 0.025, Y_WALL - 0.035, zc), (0.11, 0.035, 0.022), steel_dark)

wall_sconce("R", 1095, 132)

pl_x = unproj(1182, 260).x
pl_z = zpx(260 - 138)
box("dir_frame", (pl_x, Y_WALL - 0.025, pl_z), (0.44, 0.03, 0.52), steel_dark, bevel=0.006)
box("dir_face", (pl_x, Y_WALL - 0.042, pl_z), (0.38, 0.008, 0.46), plaque_face)
box("dir_brass_bar", (pl_x, Y_WALL - 0.048, pl_z + 0.14), (0.26, 0.008, 0.016), brass)
for row_i in range(3):
    box(f"dir_row_{row_i}", (pl_x - 0.02, Y_WALL - 0.048, pl_z + 0.04 - row_i * 0.08), (0.22 - row_i * 0.03, 0.006, 0.012), steel_mid)

RC_X0, RC_X1 = unproj(1020, 260).x, unproj(1185, 260).x
RC_XC = (RC_X0 + RC_X1) / 2
RC_W = RC_X1 - RC_X0
RC_Y = Y_WALL - 0.18
box("rconsole_top", (RC_XC, RC_Y, 0.34), (RC_W, 0.32, 0.038), walnut, bevel=0.006)
box("rconsole_shelf", (RC_XC, RC_Y, 0.14), (RC_W - 0.08, 0.26, 0.022), walnut_dark, bevel=0.004)
for lx in (RC_X0 + 0.06, RC_X1 - 0.06):
    for ly in (RC_Y - 0.12, RC_Y + 0.12):
        cyl(f"rcleg_{lx:.2f}_{ly:.2f}", (lx, ly, 0.17), 0.014, 0.34, steel_dark, verts=12)
box("rbox_1", (RC_XC + 0.10, RC_Y, 0.43), (0.28, 0.22, 0.14), make_mat("archbox", (112, 96, 78), rough=0.82), bevel=0.005)
box("rbox_lid", (RC_XC + 0.10, RC_Y, 0.505), (0.30, 0.24, 0.025), make_mat("archlid", (92, 78, 62), rough=0.82), bevel=0.004)
box("rbox_label", (RC_XC + 0.10, RC_Y - 0.112, 0.43), (0.10, 0.006, 0.045), paper_mat)

# ---------------- 6. UPGRADED STORY PROPS (EXACT linger.ts COORDINATES) ----------------
# A) WAITING BENCH (m_bench: sx=450, sy=600)
bp = unproj(450, 608, 0.0)
BW_W, BW_D = 0.66, 0.37
SEAT_Z = 0.26
for sx in (-1, 1):
    for sy in (-1, 1):
        lx = bp.x + sx * (BW_W/2 - 0.05)
        ly = bp.y + sy * (BW_D/2 - 0.04)
        cyl(f"bleg_{sx}_{sy}", (lx, ly, SEAT_Z/2), 0.016, SEAT_Z, steel_dark, verts=14)
        cyl(f"bfoot_{sx}_{sy}", (lx, ly, 0.014), 0.018, 0.028, brass, verts=14)
box("b_rail_F", (bp.x, bp.y - BW_D/2 + 0.04, SEAT_Z - 0.02), (BW_W - 0.08, 0.024, 0.028), steel_dark)
box("b_rail_B", (bp.x, bp.y + BW_D/2 - 0.04, SEAT_Z - 0.02), (BW_W - 0.08, 0.024, 0.028), steel_dark)
for i in range(4):
    sy_off = -BW_D/2 + 0.045 + i * ((BW_D - 0.09) / 3.0)
    box(f"bslat_{i}", (bp.x, bp.y + sy_off, SEAT_Z + 0.012), (BW_W, 0.070, 0.024), walnut, bevel=0.005)
box("bcushion", (bp.x, bp.y - 0.01, SEAT_Z + 0.042), (BW_W - 0.08, BW_D - 0.09, 0.038), cushion_mat, bevel=0.014)
for sx in (-1, 1):
    box(f"bpost_{sx}", (bp.x + sx * (BW_W/2 - 0.05), bp.y + BW_D/2 - 0.02, SEAT_Z + 0.16),
        (0.024, 0.024, 0.32), steel_dark, rot=(math.radians(-12), 0, 0), bevel=0.004)
for k, dz in enumerate((0.15, 0.27)):
    box(f"bback_{k}", (bp.x, bp.y + BW_D/2 + 0.005 + k * 0.024, SEAT_Z + dz),
        (BW_W, 0.024, 0.085), walnut, rot=(math.radians(-12), 0, 0), bevel=0.005)

# B) SCREEN-LEANING PLANT (m_plant: sx=395, sy=295 — positioned cleanly inside inlay)
pp = unproj(390, 298, 0.0)
for ang_deg in (0, 120, 240):
    a = math.radians(ang_deg)
    cyl(f"pstand_{ang_deg}", (pp.x + math.cos(a)*0.11, pp.y + math.sin(a)*0.11, 0.055), 0.010, 0.11, brass, verts=12)
cone("pot_body", (pp.x, pp.y, 0.20), 0.105, 0.145, 0.30, ceramic_pot, verts=28)
cyl("pot_rim", (pp.x, pp.y, 0.345), 0.152, 0.024, brass_dim, verts=28)
cyl("pot_soil", (pp.x, pp.y, 0.33), 0.132, 0.02, soil_mat, verts=20)

leaf_specs = [
    (0.02,  0.00, 0.44, 0.068,  0.05,  0.34,  0.08, leaf_mat),
    (0.04, -0.02, 0.38, 0.060, -0.18,  0.48, -0.22, leaf_mat),
    (0.03,  0.03, 0.40, 0.062,  0.22,  0.42,  0.30, leaf_dark),
    (-0.02, 0.01, 0.36, 0.058,  0.10,  0.20,  0.15, leaf_dark),
    (-0.04,-0.02, 0.30, 0.052, -0.24,  0.10, -0.40, leaf_mat),
    (0.05,  0.01, 0.34, 0.055,  0.02,  0.58,  0.05, leaf_mat),
    (0.01, -0.04, 0.32, 0.050, -0.32,  0.36, -0.15, leaf_dark),
    (-0.03, 0.03, 0.31, 0.050,  0.28,  0.15,  0.45, leaf_dark),
    (0.04, -0.01, 0.28, 0.048, -0.10,  0.66, -0.08, leaf_mat),
    (0.00,  0.02, 0.46, 0.064,  0.12,  0.28,  0.12, leaf_mat),
]
for idx, (dx, dy, L, wd, rx, ry, rz, lm) in enumerate(leaf_specs):
    me = bpy.data.meshes.new(f"leaf_{idx}")
    bm = bmesh.new()
    segs = 5
    rings = []
    for s in range(segs + 1):
        t = s / segs
        w_t = wd * math.sin(t * math.pi * 0.88 + 0.12) * (1.0 - 0.15 * t)
        arch = 0.07 * (t ** 2)
        z_t = t * L
        v0 = bm.verts.new((-w_t * 0.5, -0.004, z_t))
        v1 = bm.verts.new((0.0, 0.008 + arch * 0.2, z_t))
        v2 = bm.verts.new((w_t * 0.5, -0.004, z_t))
        rings.append((v0, v1, v2))
    for s in range(segs):
        a0, a1, a2 = rings[s]
        b0, b1, b2 = rings[s + 1]
        bm.faces.new((a0, a1, b1, b0))
        bm.faces.new((a1, a2, b2, b1))
    bm.normal_update()
    bm.to_mesh(me); bm.free()
    lo = bpy.data.objects.new(f"leaf_{idx}", me)
    sc.collection.objects.link(lo)
    lo.location = (pp.x + dx, pp.y + dy, 0.32)
    lo.rotation_euler = (rx, ry, rz)
    lo.data.materials.append(lm)

# C) KABIR'S FLOOR LAMP (m_lamp: sx=880, sy=608)
lp = unproj(880, 610, 0.0)
cyl("lamp_base", (lp.x, lp.y, 0.022), 0.125, 0.044, bronze, verts=28)
cyl("lamp_ring", (lp.x, lp.y, 0.048), 0.095, 0.012, brass, verts=28)
cyl("lamp_stem", (lp.x, lp.y, 0.45), 0.014, 0.82, brass, verts=16)
cyl("lamp_collar", (lp.x, lp.y, 0.80), 0.026, 0.036, bronze, verts=16)
cone("lamp_shade", (lp.x, lp.y, 0.90), 0.145, 0.105, 0.24, lamp_shade, verts=32)
cyl("shade_rim_T", (lp.x, lp.y, 1.02), 0.108, 0.012, brass, verts=32)
cyl("shade_rim_B", (lp.x, lp.y, 0.78), 0.148, 0.012, brass, verts=32)

# ---------------- 7. LIGHTING (Balanced, Soothing Warm/Cool Atmosphere) ----------------
add_light('SUN', (0, 0, 6), 0.42, (0.58, 0.74, 0.95), size=30.0,
          rot=(math.radians(46), math.radians(-12), math.radians(-22)))

add_light('AREA', (0.0, (Y_WALL + Y_FRONT) * 0.42, 4.2), 68.0, (0.56, 0.72, 0.88),
          size=5.6, size_y=3.4, aim_at=(0.0, (Y_WALL + Y_FRONT) * 0.42, 0.0))

# Calmer cool-teal spill from the display bay
add_light('AREA', (BXC, Y_WALL - 0.18, BZC - 0.20), 26.0, (0.34, 0.78, 0.86),
          size=BW * 0.85, size_y=0.50, aim_at=(BXC, Y_WALL - 2.0, 0.0))

# Rich warm golden pool from Kabir's floor lamp
add_light('POINT', (lp.x, lp.y, 0.78), 68.0, (1.0, 0.73, 0.40), size=0.18)
add_light('SPOT', (lp.x, lp.y, 0.86), 135.0, (1.0, 0.75, 0.42), size=0.26,
          spot_deg=96, blend=0.88, aim_at=(lp.x - 0.26, lp.y + 0.14, 0.0))

# Gentle warm sanctuary key illuminating the waiting bench & center floor
p_mid = unproj(540, 540, 0.0)
add_light('SPOT', (p_mid.x, p_mid.y, 3.2), 115.0, (0.98, 0.82, 0.62), size=0.75,
          spot_deg=68, blend=0.92, aim_at=(p_mid.x - 0.15, p_mid.y - 0.08, 0.0))

# Stairwell lighting: warm-teal rise from Floor 1 + crisp grazing spot across ALL 6 brass nosings!
st_cx = (ST_X0 + ST_X1) / 2
st_cy = (ST_Y_TOP + ST_Y_BOT) / 2
add_light('POINT', (st_cx, ST_Y_TOP - 0.15, -0.22), 18.0, (0.48, 0.90, 0.86), size=0.18)
add_light('SPOT', (st_cx, st_cy - 0.20, 2.1), 46.0, (0.98, 0.85, 0.66),
          size=0.35, spot_deg=52, blend=0.86, aim_at=(st_cx, st_cy + 0.15, -0.25))

# ---------------- 8. RENDER ----------------
sc.render.filepath = raw_path
bpy.ops.render.render(write_still=True)
print("Rendered raw v2:", raw_path)
