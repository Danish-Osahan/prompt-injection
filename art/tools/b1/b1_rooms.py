"""Level 3 (B1, The Schedule) final room plates and cut-outs for the game. Procedural Blender only, no AI art.
Same camera as the game's rooms and the approved Calendar Hall preview (b1_preview.py): front-on ortho 8.4 units across
1280 px, pitch 38 deg, Cycles, Filmic / Medium High Contrast. Graded by b1_final_post.py into game/public/assets/b1/.

ROOM=landing | calendar | log | standup
STATE:
  landing   base
  calendar  busy (block across the lane, amber) | free (block parked west, teal lane) | busynb / freenb (same, no block)
            blockbusy / blockfree (the block alone on transparent film, with its contact shadow)
  log       busy (Meeting Clock LATE, amber) | calm (EARLY, teal, the log lit) | clockbusy / clockcalm (clock cut-outs)
  standup   base (chairs at the table) | done (stairs to B2 lit) | chair (one chair cut-out) | chairsnone
usage: ROOM=calendar STATE=busy blender -b -P art/tools/b1/b1_rooms.py -- [SAMPLES] [OUT_PNG]
"""
import bpy, math, os, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES = int(argv[0]) if argv else 64
OUT = argv[1] if len(argv) > 1 else "/workspace/b1-preview/raw.png"
ROOM = os.environ.get("ROOM", "calendar")
STATE = os.environ.get("STATE", "busy")
CUTOUT = STATE in ("blockbusy", "blockfree", "clockbusy", "clockcalm", "chair")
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
MASK = False
sc.render.image_settings.color_mode = 'RGBA' if CUTOUT else 'RGB'
sc.render.film_transparent = CUTOUT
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

# ======================= shared B1 architecture =======================
Y_WALL = unproj(640, 262).y
X_L = unproj(-80, 262).x; X_R = unproj(1360, 262).x
WH = 2.6
DW, DH = 1.05, 2.05
fabric = mat("fabric", (52, 66, 74), 0.88)
fabric_l = mat("fabric_l", (70, 86, 94), 0.85)
paper = mat("paper", (214, 210, 196), 0.8)
paper_d = mat("paper_d", (176, 172, 160), 0.8)
logbind = [mat("bind%d" % i, c, 0.7) for i, c in enumerate([(58, 70, 78), (84, 76, 66), (48, 60, 68), (96, 88, 74), (66, 80, 84)])]
stair_m = stone("stair", (92, 104, 110))
stair_riser = stone("stair_riser", (40, 48, 54))
lamp_off = mat("lamp_off", (70, 84, 88), 0.4, emit=0.25, emit_rgb=(110, 140, 144))
beyond_cool = mat("beyond", (120, 140, 146), 0.6, emit=1.1, emit_rgb=(150, 176, 182))
plate_m = mat("plate", (30, 36, 41), 0.45, 0.4)

def shell_room(tracks=True):
    box("floor", (0, Y_WALL - 4.0, -0.15), (X_R - X_L + 2, 9.0, 0.30), floor_m)
    if tracks:
        for i, sy in enumerate((372, 512, 650)):
            ty = unproj(640, sy).y
            box(f"track_{i}", (0, ty, -0.004), (X_R - X_L, 0.050, 0.010), rail_groove)
            for s_ in (-1, 1):
                box(f"tracklip_{i}", (0, ty + s_ * 0.030, 0.001), (X_R - X_L, 0.010, 0.004), steel)
    box("back_wall", (0, Y_WALL + 0.18, WH / 2), (X_R - X_L + 2, 0.36, WH), wall_m)
    box("dado", (0, Y_WALL - 0.012, 0.30), (X_R - X_L + 2, 0.03, 0.60), wall_low)
    box("dado_trim", (0, Y_WALL - 0.03, 0.605), (X_R - X_L + 2, 0.02, 0.018), anod_l)
    box("skirting", (0, Y_WALL - 0.03, 0.04), (X_R - X_L + 2, 0.03, 0.08), anod)

door_leaf_m = mat("door_leaf", (58, 70, 78), 0.42, 0.55)
door_panel_m = mat("door_panel", (44, 54, 61), 0.5, 0.4)
door_glass = mat("door_glass", (120, 150, 156), 0.3, 0.0, emit=0.35, emit_rgb=(120, 156, 162), trans=0.55)
door_glass_lit = mat("door_glass_lit", (150, 210, 202), 0.3, 0.0, emit=1.1, emit_rgb=(140, 210, 200), trans=0.45)
chrome = mat("chrome", (196, 204, 208), 0.18, 1.0)
sign_back = mat("sign_back", (14, 18, 22), 0.5, 0.3)
sign_text = mat("sign_text", (255, 236, 200), 0.4, emit=2.4, emit_rgb=(255, 226, 176))
sign_edge = mat("sign_edge", (255, 196, 120), 0.4, emit=1.6, emit_rgb=(255, 186, 104))
spill_warm = mat("spill_warm", (255, 190, 120), 0.5, emit=1.3, emit_rgb=(255, 184, 110))
lock_bar_m = mat("lock_bar", (176, 112, 52), 0.35, 0.8)          # GB-29: amber-brass lock bar on a shut door
lock_glow_m = mat("lock_glow", (255, 176, 96), 0.4, emit=1.1, emit_rgb=(255, 164, 84))   # dim amber lock indicator
spill_teal = mat("spill_teal", (120, 226, 210), 0.5, emit=1.6, emit_rgb=(110, 222, 206))
beyond_warm = mat("beyond_warm", (255, 206, 150), 0.6, emit=1.6, emit_rgb=(255, 200, 140))

def wall_door(sx, label, kind='shut', lit=False, side=1):
    """GB-27: a door that reads as a door. Deep dark reveal + thick metal frame set proud of the wall (jamb depth),
    a panelled leaf with a framed vision window, a bright chrome push bar on standoffs and a vertical pull handle,
    a lit sign box over the head (dark back, warm glowing letters, thin glowing edge) and a floor light spill
    fanning out of the threshold (warm while shut, teal when open and lit)."""
    DX = unproj(sx, 262).x
    open_ = kind == 'open'
    box("door_in", (DX, Y_WALL + 0.16, (DH + 0.1) / 2), (DW + 0.2, 0.30, DH + 0.1), dark_in)
    for s_ in (-1, 1):
        box("door_jamb", (DX + s_ * (DW / 2 + 0.075), Y_WALL - 0.075, (DH + 0.15) / 2), (0.15, 0.17, DH + 0.15), anod_l, bevel=0.008)
        box("door_jamb_in", (DX + s_ * (DW / 2 + 0.012), Y_WALL - 0.035, DH / 2), (0.026, 0.10, DH), anod, bevel=0.003)
    box("door_head", (DX, Y_WALL - 0.075, DH + 0.075), (DW + 0.30, 0.17, 0.15), anod_l, bevel=0.008)
    box("door_head_in", (DX, Y_WALL - 0.035, DH + 0.012), (DW + 0.05, 0.10, 0.026), anod, bevel=0.003)

    def leaf(cx, lw, z0, z1, glass, window=True):
        cz = (z0 + z1) / 2; lh = z1 - z0
        box("door_leaf", (cx, Y_WALL + 0.07, cz), (lw, 0.035, lh), door_leaf_m, bevel=0.004)
        pz1 = z0 + lh * 0.50
        box("door_panel", (cx, Y_WALL + 0.05, (z0 + 0.10 + pz1 - 0.06) / 2), (lw - 0.20, 0.012, pz1 - z0 - 0.16), door_panel_m, bevel=0.004)
        wz0, wz1 = pz1 + 0.08, z1 - 0.10
        if not window:
            box("door_panel_u", (cx, Y_WALL + 0.05, (wz0 + wz1) / 2), (lw - 0.20, 0.012, wz1 - wz0), door_panel_m, bevel=0.004)
        elif wz1 > wz0 + 0.1:
            box("door_win_frame", (cx, Y_WALL + 0.052, (wz0 + wz1) / 2), (lw - 0.18, 0.012, wz1 - wz0), chrome, bevel=0.003)
            box("door_win", (cx, Y_WALL + 0.046, (wz0 + wz1) / 2), (lw - 0.24, 0.012, wz1 - wz0 - 0.06), glass)
        box("door_rail", (cx, Y_WALL + 0.048, pz1 + 0.01), (lw - 0.02, 0.012, 0.05), anod_l)

    def push_bar(cx, lw, z=0.98):
        bw = lw - 0.16
        for s_ in (-1, 1):
            box("door_bar_post", (cx + s_ * (bw / 2 - 0.03), Y_WALL + 0.02, z), (0.035, 0.07, 0.035), anod)
        box("door_bar", (cx, Y_WALL - 0.03, z), (bw, 0.04, 0.05), chrome, bevel=0.012)

    def pull_handle(cx, z=1.12):
        for dz in (-0.17, 0.17):
            box("door_pull_post", (cx, Y_WALL + 0.02, z + dz), (0.03, 0.07, 0.03), anod)
        box("door_pull", (cx, Y_WALL - 0.025, z), (0.035, 0.035, 0.40), chrome, bevel=0.01)

    if kind == 'shut':
        leaf(DX, DW - 0.03, 0.0, DH - 0.01, door_glass_lit if lit else door_glass)
        push_bar(DX, DW - 0.03)
        pull_handle(DX + DW / 2 - 0.14)
    else:
        lw = DW - 0.04
        if open_:
            box("door_beyond", (DX, Y_WALL + 0.14, DH / 2), (DW - 0.02, 0.01, DH - 0.02), teal_dim if lit else beyond_warm)
            box("door_beyond_floor", (DX, Y_WALL + 0.13, 0.02), (DW - 0.02, 0.01, 0.04), spill_teal if lit else spill_warm)
            px = DX + side * (DW / 2 + lw / 2 + 0.16)
            leaf(px, lw, 0.0, DH - 0.01, door_glass, window=False)
            push_bar(px, lw)
        else:
            leaf(DX, lw, 0.0, DH - 0.01, door_glass)
            push_bar(DX, lw)
            pull_handle(DX + DW / 2 - 0.14)
    box("door_thresh", (DX, Y_WALL - 0.17, 0.004), (DW + 0.30, 0.09, 0.008), chrome)
    # GB-29: only an open, lit doorway spills light onto the floor (teal). A shut / locked door keeps a dark threshold,
    # so its warm strip can no longer be mistaken for an open door.
    if open_ and lit:
        # floor light spill: a thin glowing line along the threshold; the soft pool on the floor comes from the spot below
        box("door_spill", (DX, Y_WALL - 0.245, 0.004), (DW + 0.26, 0.035, 0.005), spill_teal)
        light('SPOT', (DX, Y_WALL - 0.75, 1.5), 190.0, (0.5, 0.95, 0.88), size=0.5, aim=(DX, Y_WALL - 0.7, 0.0), spot=80, blend=0.9)
    elif kind == 'shut':
        # locked: a horizontal amber lock bar across the leaf on two short standoffs, a dim amber status strip on it,
        # and a small dim amber lock lamp beside the pull handle
        lz = 0.70
        for s_ in (-1, 1):
            box("door_lock_post", (DX + s_ * (DW / 2 - 0.10), Y_WALL + 0.03, lz), (0.04, 0.06, 0.05), anod)
        box("door_lock_bar", (DX, Y_WALL - 0.015, lz), (DW - 0.10, 0.045, 0.075), lock_bar_m, bevel=0.006)
        box("door_lock_strip", (DX, Y_WALL - 0.039, lz), (DW - 0.26, 0.004, 0.022), lock_glow_m)
        box("door_lock_lamp", (DX + DW / 2 - 0.14, Y_WALL - 0.046, 1.40), (0.05, 0.008, 0.05), lock_glow_m)
    if label:
        lw_ = max(0.70, 0.080 * len(label) + 0.18)
        if kind == 'shut':
            sz, sy = 1.50, Y_WALL - 0.06   # in front of the leaf, below the wall light slit
        else:
            sz, sy = 1.66, Y_WALL - 0.06   # in front of the wall face
        # (no glowing backing plate: on the landing it rendered as a warm band across the sign; the dark plate + lit letters read clearly)
        box("door_sign", (DX, sy - 0.014, sz), (lw_, 0.02, 0.215), sign_back, bevel=0.004)
        text("door_label", label, (DX, sy - 0.03, sz), 0.14, sign_text, font=FONT_B, spacing=1.18)
    else:
        box("door_lamp", (DX, Y_WALL - 0.17, DH + 0.075), (DW * 0.55, 0.012, 0.03), teal if lit else lamp_off)
    return DX

def wall_clock(sx, sub="B1  SCHEDULE"):
    CX = unproj(sx, 262).x; CZ = 1.62
    box("clock_case", (CX, Y_WALL - 0.05, CZ), (1.46, 0.08, 0.62), anod, bevel=0.012)
    box("clock_face", (CX, Y_WALL - 0.092, CZ), (1.36, 0.01, 0.52), clock_face)
    text("clock_date", "AUG 14", (CX - 0.36, Y_WALL - 0.10, CZ + 0.02), 0.25, clock_amber, font=FONT_M, spacing=1.0)
    text("clock_time", "11:47", (CX + 0.41, Y_WALL - 0.10, CZ + 0.02), 0.25, clock_teal, font=FONT_M, spacing=1.0)
    box("clock_dot_a", (CX + 0.035, Y_WALL - 0.10, CZ + 0.02), (0.026, 0.006, 0.026), clock_amber)
    text("clock_sub", sub, (CX, Y_WALL - 0.10, CZ - 0.19), 0.07, anod_l, font=FONT_B, spacing=1.3)

def light_slits(spans):
    SLIT_Z = 2.10
    for a, b in spans:
        x0, x1 = unproj(a, 262).x, unproj(b, 262).x
        box("slit_recess", ((x0 + x1) / 2, Y_WALL - 0.004, SLIT_Z), (x1 - x0 + 0.04, 0.012, 0.075), anod)
        box("slit_light", ((x0 + x1) / 2, Y_WALL - 0.012, SLIT_Z), (x1 - x0, 0.006, 0.040), ceil_strip)

def side_wall(side, frosted=True):
    """Side walls close the room: a dark anodized pier with a frosted glass panel, lit, so the edges are not black voids."""
    x = unproj(8 if side < 0 else 1272, 262).x
    box("side_wall", (x, Y_WALL - 2.2, 1.3), (0.22, 6.0, 2.6), wall_low)
    if frosted:
        box("side_glass", (x - side * 0.12, Y_WALL - 1.6, 1.25), (0.02, 3.4, 1.5), frost_part)
        box("side_glass_top", (x - side * 0.13, Y_WALL - 1.6, 2.02), (0.03, 3.4, 0.04), anod)
        box("side_glass_bot", (x - side * 0.13, Y_WALL - 1.6, 0.48), (0.03, 3.4, 0.05), anod)

def fern(PX, PY, base=0.5, scale=1.0, seed=5):
    """A fern: arching pinnate fronds from a crown. Each frond is a curved rachis with paired leaflets that shorten
    toward the tip (the preview plant read as an aloe: plain spikes)."""
    import random
    random.seed(seed)
    stem = mat("fern_stem", (70, 96, 60), 0.6)
    lf = mat("fern_leaf", (58, 116, 84), 0.42, coat=0.18)
    lf_d = mat("fern_leaf_d", (36, 82, 62), 0.48, coat=0.12)
    lf_y = mat("fern_leaf_y", (96, 138, 84), 0.45, coat=0.15)
    n = 13
    for k in range(n):
        a = k / n * math.tau + random.uniform(-0.18, 0.18)
        L = random.uniform(0.42, 0.62) * scale
        upright = random.uniform(0.75, 1.25) if k % 3 else random.uniform(0.45, 0.7)
        segs = 9
        pts = []
        for i in range(segs + 1):
            t = i / segs
            # rachis: rises, then arches outward and droops at the tip
            r = L * (0.25 * t + 0.75 * t * t) * math.cos(min(upright, 1.35))  + L * 0.18 * t
            zz = base + L * (math.sin(upright) * t - 0.55 * t ** 2.4)
            pts.append((PX + math.cos(a) * r, PY + math.sin(a) * r, zz))
        for i in range(segs):
            p0, p1 = Vector(pts[i]), Vector(pts[i + 1])
            mid = (p0 + p1) / 2; d = p1 - p0
            o = box("rachis", mid, (d.length * 1.05, 0.008 * scale, 0.008 * scale), stem)
            o.rotation_euler = d.to_track_quat('X', 'Z').to_euler()
        side = Vector((-math.sin(a), math.cos(a), 0))
        for i in range(1, segs + 1):
            t = i / segs
            ln = (0.13 * scale) * math.sin(math.pi * min(1.0, 0.15 + t * 0.85)) ** 0.7 * (1.0 - 0.55 * t)
            p = Vector(pts[i])
            for s_ in (-1, 1):
                droop = -0.35
                dirv = (side * s_ * math.cos(0.55) + Vector((math.cos(a), math.sin(a), 0)) * 0.45 + Vector((0, 0, droop))).normalized()
                c = p + dirv * ln / 2
                bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=4, radius=1.0, location=c)
                o = bpy.context.active_object; o.name = "leaflet"
                o.scale = (ln / 2, 0.020 * scale, 0.004 * scale)
                o.rotation_euler = dirv.to_track_quat('X', 'Z').to_euler()
                bpy.ops.object.transform_apply(scale=True)
                o.data.materials.append(lf_y if (k + i) % 7 == 0 else lf if (k + i) % 2 == 0 else lf_d)
                for q in o.data.polygons: q.use_smooth = True

def planter(PX, PY, fern_scale=1.0, seed=5):
    box("planter", (PX, PY, 0.24), (0.52, 0.52, 0.48), planter_m, bevel=0.015)
    box("planter_rim", (PX, PY, 0.47), (0.56, 0.56, 0.04), anod_l, bevel=0.006)
    box("planter_soil", (PX, PY, 0.492), (0.46, 0.46, 0.01), soil)
    fern(PX, PY, 0.5, fern_scale, seed)

def office_chair(CX, CY, face='S', fabric_m=None, name="chair"):
    """A tidy office chair: cushioned seat, slightly reclined padded back with a lumbar seam, armrests, a slim column and
    a five-blade sled base of straight bars (no rings, no round caster wheels: rectangular feet)."""
    fm = fabric_m or fabric
    objs = []
    rot = {'S': 0, 'N': math.pi, 'E': -math.pi / 2, 'W': math.pi / 2}[face]
    def B(nm, c, s, m, bevel=0.0, r2=(0, 0, 0)):
        # local coords relative to chair centre, rotated by face
        lx, ly, lz = c
        wx = CX + lx * math.cos(rot) - ly * math.sin(rot); wy = CY + lx * math.sin(rot) + ly * math.cos(rot)
        o = box(name + "_" + nm, (wx, wy, lz), s, m, rot=(r2[0], r2[1], r2[2] + rot), bevel=bevel); objs.append(o); return o
    B("seat", (0, 0, 0.46), (0.46, 0.44, 0.07), fm, bevel=0.025)
    B("seat_lip", (0, -0.21, 0.445), (0.44, 0.03, 0.05), fabric_l, bevel=0.012)
    B("back", (0, 0.22, 0.80), (0.44, 0.06, 0.56), fm, bevel=0.025, r2=(math.radians(-7), 0, 0))
    B("back_seam", (0, 0.185, 0.66), (0.40, 0.006, 0.008), fabric_l)
    B("back_top", (0, 0.25, 1.07), (0.44, 0.065, 0.035), anod_l, bevel=0.008)
    for s_ in (-1, 1):
        B("arm_post", (s_ * 0.25, 0.06, 0.58), (0.025, 0.03, 0.20), anod)
        B("arm_pad", (s_ * 0.25, -0.02, 0.69), (0.05, 0.26, 0.025), anod, bevel=0.008)
    B("column", (0, 0.02, 0.25), (0.05, 0.05, 0.36), anod_l)
    for k in range(5):
        ang = k / 5 * math.tau + math.pi / 2
        L = 0.27
        o = B("base", (math.cos(ang) * L / 2 * 0 + 0, 0, 0), (0.035, L, 0.03), anod)
        # place along direction
        lx = math.cos(ang) * L / 2; ly = math.sin(ang) * L / 2
        wx = CX + lx * math.cos(rot) - ly * math.sin(rot); wy = CY + lx * math.sin(rot) + ly * math.cos(rot)
        o.location = (wx, wy, 0.075); o.rotation_euler = (0, 0, ang - math.pi / 2 + rot)
        fx = math.cos(ang) * L; fy = math.sin(ang) * L
        wx = CX + fx * math.cos(rot) - fy * math.sin(rot); wy = CY + fx * math.sin(rot) + fy * math.cos(rot)
        f = B("foot", (0, 0, 0), (0.05, 0.06, 0.035), anod_l, bevel=0.006); f.location = (wx, wy, 0.035); f.rotation_euler = (0, 0, ang + rot)
    return objs

def base_lights(side_fill=True):
    light('SUN', (0, 0, 6), 0.35, (0.66, 0.78, 0.86), size=35, rot=(math.radians(40), math.radians(-8), math.radians(-15)))
    for sy in (300, 470, 640):
        yy = unproj(640, sy).y
        light('AREA', (0.0, yy, 3.6), 95.0, (0.80, 0.90, 0.95), size=7.2, size_y=0.22, aim=(0.0, yy, 0.0))
    light('AREA', (0.0, Y_WALL - 0.9, 3.0), 40.0, (0.70, 0.84, 0.90), size=7.0, size_y=0.6, aim=(0.0, Y_WALL, 1.2))
    if side_fill:
        # balance the edges: soft cool fill from both sides, so left/right are not darker than the middle
        for s_ in (-1, 1):
            light('AREA', (s_ * 4.6, Y_WALL - 2.2, 2.6), 55.0, (0.74, 0.86, 0.92), size=3.0, size_y=3.0, aim=(s_ * 3.4, Y_WALL - 2.0, 0.6))

def shadow_catcher():
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0.001))
    o = bpy.context.active_object; o.name = "catcher"; o.is_shadow_catcher = True
    return o


# ======================= GB-31: walnut panel doors (approved preview /workspace/b1-door-preview) =======================
def walnut(name, light_rgb=(150, 100, 60), dark_rgb=(86, 52, 30), rough=0.38, scale=1.0):
    """Warm walnut veneer: vertical grain streaks (stretched noise + wave) with soft tonal drift, satin finish."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (9.0 / scale, 9.0 / scale, 0.55 / scale)
    nt.links.new(geo.outputs["Position"], mp.inputs["Vector"])
    ns = nt.nodes.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 2.2; ns.inputs["Detail"].default_value = 9.0
    ns.inputs["Roughness"].default_value = 0.62; ns.inputs["Distortion"].default_value = 0.35
    nt.links.new(mp.outputs["Vector"], ns.inputs["Vector"])
    wv = nt.nodes.new("ShaderNodeTexWave"); wv.wave_type = 'BANDS'; wv.bands_direction = 'X'
    wv.inputs["Scale"].default_value = 3.0; wv.inputs["Distortion"].default_value = 7.0; wv.inputs["Detail"].default_value = 3.0
    nt.links.new(mp.outputs["Vector"], wv.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = 'FLOAT'; mix.inputs["Factor"].default_value = 0.35
    nt.links.new(ns.outputs["Fac"], mix.inputs["A"]); nt.links.new(wv.outputs["Fac"], mix.inputs["B"])
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.30; cr.color_ramp.elements[0].color = lin(dark_rgb)
    cr.color_ramp.elements[1].position = 0.70; cr.color_ramp.elements[1].color = lin(light_rgb)
    nt.links.new(mix.outputs["Result"], cr.inputs["Fac"])
    bm = nt.nodes.new("ShaderNodeBump"); bm.inputs["Strength"].default_value = 0.10; bm.inputs["Distance"].default_value = 0.002
    nt.links.new(mix.outputs["Result"], bm.inputs["Height"])
    p = nt.nodes.new("ShaderNodeBsdfPrincipled"); p.inputs["Roughness"].default_value = rough
    p.inputs["Coat Weight"].default_value = 0.25; p.inputs["Coat Roughness"].default_value = 0.18
    nt.links.new(cr.outputs["Color"], p.inputs["Base Color"]); nt.links.new(bm.outputs["Normal"], p.inputs["Normal"])
    o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(p.outputs["BSDF"], o.inputs["Surface"])
    return m

wal = walnut("walnut")
wal_panel = walnut("walnut_panel", (132, 86, 50), (72, 43, 25), rough=0.42)
wal_edge = walnut("walnut_edge", (110, 70, 40), (64, 38, 22))
frame_m = mat("door_frame_dark", (26, 31, 36), 0.34, 0.85)
frame_l = mat("door_frame_lip", (58, 66, 74), 0.32, 0.9)
stainless = mat("stainless", (196, 202, 206), 0.24, 1.0)
stainless_b = mat("stainless_brushed", (160, 167, 172), 0.38, 1.0)
kick_m = mat("kickplate", (170, 177, 182), 0.34, 1.0)
vision_shut = mat("vision_shut", (120, 132, 134), 0.5, 0.0, emit=0.18, emit_rgb=(150, 160, 160), trans=0.5)
vision_open = mat("vision_open", (236, 222, 196), 0.5, 0.0, emit=0.9, emit_rgb=(255, 226, 184), trans=0.4)
lock_amber = mat("lock_amber", (255, 170, 70), 0.3, emit=6.0, emit_rgb=(255, 150, 50))
lock_green = mat("lock_green", (90, 240, 180), 0.3, emit=4.0, emit_rgb=(80, 240, 180))
hall_wall = stone("hall_wall", (96, 92, 84))
hall_wall_low = stone("hall_wall_low", (70, 66, 60))
hall_floor = poured_concrete("hall_floor", (96, 92, 84), (62, 58, 52), slab=0.55)
hall_joint = mat("hall_joint", (58, 54, 48), 0.7)
hall_border = mat("hall_border", (62, 58, 52), 0.6)
hall_bench = walnut("hall_bench", (146, 100, 62), (88, 56, 32))
hall_bench_glow = mat("hall_bench_glow", (255, 206, 150), 0.4, emit=2.2, emit_rgb=(255, 196, 130))
hall_ceil = mat("hall_ceil", (40, 40, 40), 0.8)
hall_light = mat("hall_light", (255, 236, 206), 0.4, emit=6.0, emit_rgb=(255, 226, 186))
sign_plaque = mat("sign_plaque", (12, 15, 18), 0.42, 0.35)
sign_rim = mat("sign_rim", (120, 128, 134), 0.28, 1.0)
thresh_dark = mat("thresh_dark", (48, 52, 56), 0.35, 0.9)

def cut_opening(x0, x1, ztop):
    """Remove the back-wall / dado / skirting stretch behind the doorway so a real room can be seen through it."""
    for nm in ("back_wall", "dado", "dado_trim", "skirting"):
        o = bpy.data.objects.get(nm)
        if o is None: continue
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=((x0 + x1) / 2, Y_WALL + 0.15, ztop / 2 - 0.05))
        cutter = bpy.context.active_object; cutter.scale = (x1 - x0, 1.2, ztop + 0.1)
        bpy.ops.object.transform_apply(scale=True)
        md = o.modifiers.new("cut", 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = cutter; md.solver = 'EXACT'
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=md.name)
        bpy.data.objects.remove(cutter, do_unlink=True)

def walnut_door(sx, label, kind='shut', lit=False, side=1):
    """Approved GB-31 walnut panel door: warm walnut leaf with two moulded panels, frosted vision window, stainless
    kick plate, lever handle + lock plate, big stainless hinges, dark frame. Shut: dark threshold + big amber lock
    light, no spill. Open: leaf swung inward, lit tiled room beyond, warm spill on the floor. Sign above the frame."""
    DX = unproj(sx, 262).x
    opened = kind == 'open'
    DW2, DH2 = 1.02, 1.76
    FW = 0.085
    FT = 0.045
    FY = Y_WALL - 0.012
    x0, x1 = DX - DW2 / 2, DX + DW2 / 2
    cut_opening(x0 - 0.005, x1 + 0.005, DH2 + 0.005)
    for s_, xx in ((-1, x0 - FW / 2), (1, x1 + FW / 2)):
        box("nd_jamb", (xx, Y_WALL - 0.035, (DH2 + FW) / 2), (FW, 0.07, DH2 + FW), frame_m, bevel=0.006)
        box("nd_jamb_lip", (xx - s_ * (FW / 2 - 0.008), Y_WALL - 0.071, (DH2 + FW) / 2), (0.012, 0.004, DH2 + FW), frame_l)
        box("nd_reveal", (xx - s_ * (FW / 2 + 0.012) + s_ * 0.012, Y_WALL + 0.17, DH2 / 2), (0.024, 0.36, DH2), frame_m)
    box("nd_head", (DX, Y_WALL - 0.035, DH2 + FW / 2), (DW2 + 2 * FW, 0.07, FW), frame_m, bevel=0.006)
    box("nd_head_lip", (DX, Y_WALL - 0.071, DH2 + 0.008), (DW2 + 2 * FW, 0.004, 0.012), frame_l)
    box("nd_reveal_top", (DX, Y_WALL + 0.17, DH2 - 0.012), (DW2, 0.36, 0.024), frame_m)
    for xx in (x0 - FW / 2, x1 + FW / 2):
        box("nd_plinth", (xx, Y_WALL - 0.042, 0.07), (FW + 0.025, 0.085, 0.14), frame_m, bevel=0.004)

    before = set(bpy.data.objects)
    lw = DW2 - 0.012; lh = DH2 - 0.008
    lx0 = x0 + 0.006; lcx = lx0 + lw / 2
    box("nd_leaf", (lcx, FY + FT / 2, lh / 2), (lw, FT, lh), wal, bevel=0.004)
    def moulding(px0, px1, pz0, pz1, y, m, w=0.028, d=0.012):
        cx = (px0 + px1) / 2; cz = (pz0 + pz1) / 2
        box("nd_mould", (cx, y, pz0), (px1 - px0 + w, d, w), m, bevel=0.003)
        box("nd_mould", (cx, y, pz1), (px1 - px0 + w, d, w), m, bevel=0.003)
        box("nd_mould", (px0, y, cz), (w, d, pz1 - pz0 + w), m, bevel=0.003)
        box("nd_mould", (px1, y, cz), (w, d, pz1 - pz0 + w), m, bevel=0.003)
    fy = FY - 0.012
    box("nd_panel_lo", (lcx, FY - 0.005, 0.72), (lw - 0.30, 0.012, 0.66), wal_panel, bevel=0.003)
    moulding(lcx - (lw - 0.30) / 2, lcx + (lw - 0.30) / 2, 0.39, 1.05, fy, wal_edge)
    vz0, vz1 = 1.20, 1.62
    box("nd_panel_hi", (lcx, FY - 0.005, (vz0 + vz1) / 2), (lw - 0.30, 0.012, vz1 - vz0), wal_panel, bevel=0.003)
    moulding(lcx - (lw - 0.30) / 2, lcx + (lw - 0.30) / 2, vz0, vz1, fy, wal_edge)
    vw = lw - 0.44
    box("nd_vision_frame", (lcx, FY - 0.006, (vz0 + vz1) / 2), (vw + 0.05, 0.014, vz1 - vz0 - 0.06), stainless_b, bevel=0.003)
    box("nd_vision", (lcx, FY - 0.012, (vz0 + vz1) / 2), (vw, 0.006, vz1 - vz0 - 0.11), vision_open if opened else vision_shut)
    box("nd_kick", (lcx, FY - 0.003, 0.15), (lw - 0.05, 0.006, 0.22), kick_m, bevel=0.002)
    for sxx in (-1, 1):
        for zz in (0.065, 0.235):
            cyl("nd_kick_screw", (lcx + sxx * (lw / 2 - 0.055), FY - 0.007, zz), 0.006, 0.004, frame_m, verts=12, rot=(math.radians(90), 0, 0))
    hx = lx0 + lw - 0.11
    box("nd_backplate", (hx, FY - 0.004, 0.93), (0.052, 0.008, 0.20), stainless_b, bevel=0.004)
    cyl("nd_rose", (hx, FY - 0.02, 0.985), 0.020, 0.03, stainless, verts=20, rot=(math.radians(90), 0, 0))
    box("nd_lever", (hx - 0.065, FY - 0.04, 0.985), (0.15, 0.018, 0.02), stainless, bevel=0.006)
    cyl("nd_lever_tip", (hx - 0.138, FY - 0.04, 0.985), 0.013, 0.02, stainless, verts=16, rot=(math.radians(90), 0, 0))
    cyl("nd_escutcheon", (hx, FY - 0.007, 0.885), 0.016, 0.006, stainless, verts=20, rot=(math.radians(90), 0, 0))
    box("nd_keyhole", (hx, FY - 0.011, 0.883), (0.005, 0.002, 0.014), frame_m)
    # status light above the handle: big amber = locked / shut, green = open. Dark housing + halo ring so it reads at 1280x720.
    box("nd_ind_case", (hx, FY - 0.006, 1.10), (0.075, 0.012, 0.085), frame_m, bevel=0.004)
    box("nd_ind_rim", (hx, FY - 0.012, 1.10), (0.060, 0.004, 0.070), stainless_b)
    box("nd_ind", (hx, FY - 0.015, 1.10), (0.046, 0.004, 0.056), lock_green if opened else lock_amber)
    # hinge side (left): three big stainless knuckle hinges with visible leaves
    for zz in (0.26, lh / 2, lh - 0.26):
        cyl("nd_hinge", (lx0 + 0.004, FY - 0.016, zz), 0.024, 0.15, stainless, verts=16)
        box("nd_hinge_leaf", (lx0 + 0.045, FY - 0.009, zz), (0.080, 0.006, 0.12), stainless, bevel=0.002)
        box("nd_hinge_pin", (lx0 + 0.004, FY - 0.016, zz), (0.012, 0.004, 0.156), frame_l)

    leaf_objs = [o for o in bpy.data.objects if o not in before]
    if opened:
        piv = bpy.data.objects.new("nd_pivot", None); sc.collection.objects.link(piv)
        piv.location = (lx0, FY + FT, 0.0)
        bpy.context.view_layer.update()
        for o in leaf_objs:
            o.parent = piv; o.matrix_parent_inverse = piv.matrix_world.inverted()
        piv.rotation_euler = (0, 0, math.radians(72))

    box("nd_thresh", (DX, Y_WALL + 0.02, 0.004), (DW2 + 2 * FW, 0.40, 0.008), thresh_dark if not opened else stainless_b)

    # ---- room behind the doorway ----
    yb0 = Y_WALL - 0.02; yb1 = Y_WALL + 1.55
    box("hall_floor", (DX, (yb0 + yb1) / 2, -0.017), (DW2 + 0.1, yb1 - yb0, 0.04), hall_floor)
    ny = int((yb1 - yb0) / 0.36)
    for i in range(1, ny + 1):
        yy = yb0 + i * 0.36
        if yy < yb1 - 0.05: box("hall_joint", (DX, yy, 0.0035), (DW2, 0.012, 0.002), hall_joint)
    for s_ in (-1, 1):
        box("hall_joint_l", (DX + s_ * 0.17, (yb0 + yb1) / 2, 0.0035), (0.012, yb1 - yb0, 0.002), hall_joint)
        box("hall_border", (DX + s_ * (DW2 / 2 - 0.05), (yb0 + yb1) / 2, 0.004), (0.05, yb1 - yb0, 0.002), hall_border)
    for s_ in (-1, 1):
        box("hall_side", (DX + s_ * (DW2 / 2 + 0.05), (yb0 + yb1) / 2, 1.2), (0.10, yb1 - yb0, 2.4), hall_wall)
        box("hall_dado", (DX + s_ * (DW2 / 2 + 0.0), (yb0 + yb1) / 2, 0.30), (0.012, yb1 - yb0, 0.60), hall_wall_low)
    box("hall_ceil", (DX, (yb0 + yb1) / 2, 2.0), (DW2 + 0.2, yb1 - yb0, 0.04), hall_ceil)
    box("hall_end", (DX, yb1 + 0.05, 1.2), (DW2 + 0.2, 0.10, 2.4), hall_wall)
    box("hall_end_dado", (DX, yb1 - 0.006, 0.30), (DW2, 0.012, 0.60), hall_wall_low)
    box("hall_end_skirt", (DX, yb1 - 0.008, 0.04), (DW2, 0.016, 0.08), frame_m)
    BX_ = DX + 0.12
    box("hall_bench_seat", (BX_, yb1 - 0.22, 0.40), (0.66, 0.36, 0.045), hall_bench, bevel=0.008)
    box("hall_bench_edge", (BX_, yb1 - 0.395, 0.40), (0.66, 0.012, 0.05), wal_edge, bevel=0.003)
    for s_ in (-1, 1):
        box("hall_bench_leg", (BX_ + s_ * 0.27, yb1 - 0.22, 0.19), (0.04, 0.30, 0.38), frame_m, bevel=0.004)
    box("hall_bench_rail", (BX_, yb1 - 0.22, 0.12), (0.56, 0.025, 0.025), frame_m)
    box("hall_bench_glow", (BX_, yb1 - 0.402, 0.368), (0.60, 0.004, 0.008), hall_bench_glow)
    if opened:
        light('AREA', (DX, yb1 - 0.5, 1.9), 16.0, (1.0, 0.86, 0.68), size=0.5, size_y=0.6, aim=(DX, yb1 - 0.3, 0.6))
        light('POINT', (DX, yb0 + 0.6, 1.5), 5.0, (1.0, 0.86, 0.68), size=0.3)
        light('SPOT', (DX, Y_WALL + 0.25, 1.4), 45.0, (1.0, 0.82, 0.60), size=0.4, aim=(DX, Y_WALL - 0.85, 0.0), spot=70, blend=0.9)

    if label:
        sz = DH2 + FW + 0.13
        lw_ = max(0.70, 0.080 * len(label) + 0.20)
        box("nd_sign_rim", (DX, Y_WALL - 0.018, sz), (lw_ + 0.03, 0.024, 0.215), sign_rim, bevel=0.004)
        box("nd_sign", (DX, Y_WALL - 0.030, sz), (lw_, 0.02, 0.19), sign_plaque, bevel=0.004)
        text("nd_label", label, (DX, Y_WALL - 0.043, sz), 0.125, sign_text, font=FONT_B, spacing=1.18)
        box("nd_sign_lamp", (DX, Y_WALL - 0.07, sz + 0.125), (lw_ * 0.6, 0.025, 0.018), frame_m)
    return DX

# ======================= rooms =======================
ANCH = {}
def anchor(name, x, y, z=0.0):
    ANCH[name] = [round(640 + x * PXU, 1), round(360 - y * SIN_P * PXU - z * COS_P * PXU, 1)]

if ROOM == "landing":
    shell_room()
    side_wall(-1, frosted=False); side_wall(1)
    light_slits(((-40, 250), (420, 820)))   # GB-31: no slit over the CALENDAR HALL sign
    # west: the stairs up to Floor 1 (Noor comes down them): a straight flight climbing toward the back-west wall between
    # two solid concrete side walls, slim anodized handrail, a cool light strip at the top.
    SX = unproj(150, 262).x
    N_ST = 8; TREAD = 0.30; RISE = 0.17; SW_ = 1.45
    y_front = Y_WALL - 2.75
    for i in range(N_ST):
        y0 = y_front + i * TREAD
        box("st_step", (SX, y0 + TREAD / 2, (i + 1) * RISE / 2), (SW_, TREAD + 0.005, (i + 1) * RISE), stair_m)
        box("st_riser", (SX, y0 + 0.004, (i + 1) * RISE - RISE / 2), (SW_, 0.008, RISE - 0.02), stair_riser)
        box("st_nose", (SX, y0 + 0.015, (i + 1) * RISE + 0.002), (SW_, 0.03, 0.006), steel)
    y_back = y_front + N_ST * TREAD
    for s_ in (-1, 1):
        wx = SX + s_ * (SW_ / 2 + 0.11)
        # stepped side wall following the flight
        for i in range(N_ST):
            y0 = y_front + i * TREAD
            box("st_side", (wx, y0 + TREAD / 2, ((i + 1) * RISE + 0.55) / 2), (0.22, TREAD + 0.005, (i + 1) * RISE + 0.55), wall_low)
        box("st_side_cap", (wx, (y_front + y_back) / 2, 0.0), (0.0, 0.0, 0.0), anod)
    hx = SX + SW_ / 2 + 0.11
    ang = math.atan2(RISE, TREAD)
    Lr = math.hypot(N_ST * TREAD, N_ST * RISE)
    box("st_rail", (hx, (y_front + y_back) / 2, N_ST * RISE / 2 + 0.92), (0.035, Lr, 0.035), anod_l, rot=(ang, 0, 0))
    for i in (0, 3, 7):
        y0 = y_front + i * TREAD + TREAD / 2
        box("st_post", (hx, y0, (i + 1) * RISE + 0.55 + 0.18), (0.025, 0.025, 0.40), anod)
    box("st_top_wall", (SX, y_back + 0.08, 1.9), (SW_ + 0.5, 0.16, 3.8), wall_low)
    box("st_top_light", (SX, y_back - 0.01, N_ST * RISE + 1.05), (SW_ - 0.1, 0.02, 0.05), ceil_strip)
    # east door to Calendar Hall
    walnut_door(1130, "CALENDAR HALL", 'shut')
    # the August wall calendar: a hanging paper month sheet with a square day grid, the month AUGUST across the top
    KX = unproj(470, 262).x
    box("cal_board", (KX, Y_WALL - 0.03, 1.50), (1.02, 0.04, 1.20), anod, bevel=0.008)
    box("cal_paper", (KX, Y_WALL - 0.052, 1.47), (0.94, 0.006, 1.10), paper)
    box("cal_head", (KX, Y_WALL - 0.056, 1.90), (0.94, 0.004, 0.22), mat("cal_head", (62, 92, 98), 0.7))
    text("cal_month", "AUGUST", (KX, Y_WALL - 0.06, 1.90), 0.15, paper, font=FONT_B, spacing=1.25)
    for r_ in range(5):
        for c_ in range(7):
            xx = KX - 0.39 + c_ * 0.13; zz = 1.66 - r_ * 0.13
            day = r_ * 7 + c_ - 3
            if day < 1 or day > 31: continue
            box("cal_cell", (xx, Y_WALL - 0.057, zz), (0.112, 0.003, 0.112), paper_d if day != 14 else mat("cal_today", (226, 160, 112), 0.7))
            text("cal_day", str(day), (xx, Y_WALL - 0.06, zz), 0.062, mat("cal_ink", (40, 44, 48), 0.8), font=FONT_M)
    wall_clock(800)
    planter(unproj(905, 318).x, Y_WALL - 0.45, 1.0, seed=5)   # GB-31: moved left, clear of the CALENDAR HALL door
    base_lights()
    light("AREA", (SX, Y_WALL - 1.6, 2.6), 26.0, (0.78, 0.90, 0.94), size=1.4, size_y=2.0, aim=(SX, Y_WALL - 1.5, 0.6))
    anchor("calendar", KX, Y_WALL - 0.05, 0.9)
    anchor("door_e", unproj(1130, 262).x, Y_WALL, 0)

elif ROOM == "calendar":
    FREE = STATE in ("free", "freenb", "blockfree")
    SLIDE = 1.0 if FREE else 0.0
    NOBLOCK = STATE in ("busynb", "freenb")
    shell_room()
    side_wall(-1); side_wall(1)
    DX = walnut_door(1062, "LOG ROOM", 'open' if FREE else 'shut', lit=FREE)   # GB-27: shut while the slot is BUSY
    walnut_door(150, None, 'shut')
    wall_clock(470)
    # schedule board: bigger tiles with a slim header strip and day columns, readable at game scale
    BX = unproj(760, 262).x; CZ = 1.62
    box("board_frame", (BX, Y_WALL - 0.04, CZ), (1.36, 0.06, 0.72), anod_l, bevel=0.008)
    box("board", (BX, Y_WALL - 0.072, CZ), (1.28, 0.01, 0.64), board_m)
    box("board_head", (BX, Y_WALL - 0.078, CZ + 0.26), (1.22, 0.003, 0.07), mat("board_head", (58, 72, 80), 0.6))
    text("board_title", "AUGUST  ·  WEEK 2", (BX - 0.58, Y_WALL - 0.082, CZ + 0.26), 0.05, anod_l, align='LEFT', font=FONT_B, spacing=1.2)
    for r_ in range(3):
        zz = CZ + 0.13 - r_ * 0.15
        box("board_rowlab", (BX - 0.55, Y_WALL - 0.08, zz), (0.07, 0.004, 0.10), anod_l)
        for c_ in range(5):
            xx = BX - 0.42 + c_ * 0.205
            busy = (r_ * 2 + c_) % 3 != 1
            if FREE and (r_, c_) in ((1, 2), (0, 3), (2, 0)): busy = False
            box("board_tile", (xx, Y_WALL - 0.08, zz), (0.185, 0.008, 0.105), tile_busy if busy else tile_free, bevel=0.003)
            box("board_tile_bar", (xx - 0.06, Y_WALL - 0.085, zz), (0.03, 0.002, 0.012), mat("tile_ink", (60, 50, 44), 0.8) if busy else mat("tile_ink2", (40, 70, 68), 0.8))
    light_slits(((-40, 330), (610, 905), (1160, 1320)))
    # conference table edge, south-west foreground, with one tidy office chair
    TX = unproj(250, 640).x; TY = unproj(250, 640).y
    box("table_top", (TX, TY, 0.72), (2.2, 0.95, 0.05), oak, bevel=0.012)
    box("table_edge", (TX, TY - 0.475, 0.70), (2.2, 0.012, 0.03), anod_l)
    for s_ in (-1, 1):
        box("table_leg", (TX + s_ * 0.85, TY, 0.35), (0.06, 0.70, 0.70), anod)
    office_chair(TX + 1.45, TY + 0.05, 'W')
    planter(unproj(905, 300).x, Y_WALL - 0.42, 1.0, seed=3)
    # the Calendar Block: taller now (a true room partition, head above Noor's height), on its floor rail
    RAIL_Y = unproj(640, 470).y
    BUSY_X = unproj(640, 470).x
    FREE_X = unproj(345, 470).x
    BX_ = BUSY_X + (FREE_X - BUSY_X) * SLIDE
    BW = 1.70; BH = 2.08
    rx0 = FREE_X - BW / 2 - 0.25; rx1 = BUSY_X + BW / 2 + 0.25
    box("cb_rail", ((rx0 + rx1) / 2, RAIL_Y, -0.004), (rx1 - rx0, 0.11, 0.010), rail_groove)
    for s_ in (-1, 1):
        box("cb_rail_lip", ((rx0 + rx1) / 2, RAIL_Y + s_ * 0.062, 0.001), (rx1 - rx0, 0.012, 0.005), steel)
    box("cb_pocket", (FREE_X, RAIL_Y, 0.0), (BW + 0.12, 0.20, 0.004), mat("pocket", (42, 50, 56), 0.5, 0.3))
    block = []
    if not NOBLOCK:
        block.append(box("cb_glass", (BX_, RAIL_Y, 0.20 + (BH - 0.30) / 2), (BW - 0.10, 0.028, BH - 0.30), frost, bevel=0.003))
        for s_ in (-1, 1):
            block.append(box("cb_stile", (BX_ + s_ * (BW / 2 - 0.025), RAIL_Y, BH / 2 + 0.04), (0.05, 0.06, BH - 0.02), anod, bevel=0.005))
        block.append(box("cb_bottom", (BX_, RAIL_Y, 0.15), (BW, 0.07, 0.14), anod, bevel=0.006))
        block.append(box("cb_top", (BX_, RAIL_Y, BH + 0.03), (BW, 0.07, 0.07), anod, bevel=0.006))
        block.append(box("cb_status", (BX_, RAIL_Y - 0.037, BH + 0.03), (BW - 0.16, 0.006, 0.030), teal if FREE else amber))
        for zz in (0.86, 1.46):
            block.append(box("cb_mid", (BX_, RAIL_Y, zz), (BW - 0.08, 0.04, 0.022), anod_l))
        for s_ in (-1, 1):
            block.append(box("cb_shoe", (BX_ + s_ * (BW / 2 - 0.12), RAIL_Y, 0.05), (0.16, 0.13, 0.06), anod_l, bevel=0.005))
    lane_edge = mat("lane_edge", (150, 236, 224), 0.4, emit=0.9 if FREE else 0.0, emit_rgb=(140, 236, 220))
    if FREE:
        LX0 = BUSY_X - 0.62; LX1 = DX + 0.50; LY0 = RAIL_Y - 0.50; LY1 = RAIL_Y + 0.50
        for yy in (LY0, LY1):
            box("lane_edge_h", ((LX0 + LX1) / 2, yy, 0.004), (LX1 - LX0, 0.018, 0.003), lane_edge)
        box("lane_edge_w", (LX0, (LY0 + LY1) / 2, 0.004), (0.018, LY1 - LY0, 0.003), lane_edge)
        for xx in (DX - 0.50, DX + 0.50):
            box("lane_turn_edge", (xx, (LY1 + Y_WALL - 0.22) / 2, 0.004), (0.018, (Y_WALL - 0.22) - LY1, 0.003), lane_edge)
    base_lights()
    if not FREE:
        light('AREA', (BUSY_X, RAIL_Y - 0.1, BH + 0.2), 22.0, (1.0, 0.58, 0.34), size=BW * 0.9, size_y=0.3, aim=(BUSY_X, RAIL_Y - 0.9, 0.0))
        light('POINT', (BUSY_X, RAIL_Y - 0.25, 0.5), 6.0, (1.0, 0.62, 0.38), size=0.4)
    else:
        light('SPOT', (BUSY_X - 0.2, RAIL_Y - 0.2, 3.0), 150.0, (0.42, 0.95, 0.86), size=0.9, spot=70, blend=0.95,
              aim=((BUSY_X + DX) / 2 + 0.2, (RAIL_Y + Y_WALL) / 2 - 0.2, 0.0))
        light('AREA', (DX, Y_WALL - 0.2, 1.6), 26.0, (0.45, 0.95, 0.86), size=DW, size_y=0.4, aim=(DX, Y_WALL - 1.6, 0.0))
        light('POINT', (FREE_X, RAIL_Y - 0.2, BH + 0.1), 8.0, (0.45, 0.95, 0.88), size=0.4)
    if CUTOUT:
        keep = set(block)
        for o in list(sc.collection.objects):
            if o.type in ('MESH', 'FONT', 'CURVE') and o not in keep: o.hide_render = True
        shadow_catcher()
    anchor("block_busy", BUSY_X, RAIL_Y); anchor("block_free", FREE_X, RAIL_Y)
    anchor("block_top_busy", BUSY_X, RAIL_Y, BH + 0.065)
    anchor("door_e", DX, Y_WALL); anchor("door_w", unproj(150, 262).x, Y_WALL)

elif ROOM == "log":
    CALM = STATE in ("calm", "clockcalm")
    shell_room(tracks=False)
    side_wall(-1); side_wall(1)
    walnut_door(150, None, 'shut')
    DX = walnut_door(1130, "STANDUP", 'open' if CALM else 'shut', lit=CALM)
    wall_clock(640)
    light_slits(((-40, 300), (900, 1010), (1250, 1320)))   # GB-31: no slit over the STANDUP sign
    # low shelving of bound logs along the back wall, left and right of the clock
    for (a, b) in ((250, 520), (770, 1010)):
        x0, x1 = unproj(a, 262).x, unproj(b, 262).x
        box("shelf", ((x0 + x1) / 2, Y_WALL - 0.22, 0.42), (x1 - x0, 0.40, 0.84), anod, bevel=0.006)
        box("shelf_top", ((x0 + x1) / 2, Y_WALL - 0.22, 0.855), (x1 - x0 + 0.04, 0.44, 0.03), anod_l, bevel=0.004)
        import random; random.seed(int(a))
        xx = x0 + 0.06; k = 0
        while xx < x1 - 0.1:
            wdt = random.uniform(0.06, 0.10); hgt = random.uniform(0.52, 0.64)
            o = box("logbook", (xx + wdt / 2, Y_WALL - 0.24, 0.86 + hgt / 2), (wdt, 0.30, hgt), logbind[k % 5], bevel=0.004)
            if k % 9 == 4: o.rotation_euler = (0, math.radians(9), 0)
            box("logbook_lab", (xx + wdt / 2, Y_WALL - 0.395, 0.86 + hgt * 0.72), (wdt * 0.6, 0.003, 0.05), paper_d)
            xx += wdt + 0.012; k += 1
    # the long log table under a cool light strip
    TX = unproj(600, 520).x; TY = unproj(600, 520).y
    box("logtable", (TX, TY, 0.74), (3.0, 1.05, 0.05), oak, bevel=0.012)
    box("logtable_edge", (TX, TY - 0.525, 0.72), (3.0, 0.012, 0.03), anod_l)
    for s_ in (-1, 1):
        box("logtable_leg", (TX + s_ * 1.25, TY, 0.36), (0.06, 0.80, 0.72), anod)
    # bound logs on the table, and one open log in the middle (lit for the reveal)
    for i, (dx, dy) in enumerate(((-1.05, 0.12), (-0.92, -0.18))):
        box("tlog", (TX + dx, TY + dy, 0.79 + i * 0.0), (0.34, 0.46, 0.05), logbind[(i + 2) % 5], bevel=0.006)
    OX = TX + 0.05
    for s_ in (-1, 1):
        box("open_page", (OX + s_ * 0.20, TY - 0.02, 0.775), (0.39, 0.52, 0.018), paper, rot=(0, s_ * math.radians(-3), 0))
    box("open_spine", (OX, TY - 0.02, 0.768), (0.04, 0.53, 0.02), logbind[1])
    box("tlog2", (TX + 1.05, TY + 0.05, 0.79), (0.34, 0.46, 0.05), logbind[3], bevel=0.006)
    # pendant strip above the table
    # the Meeting Clock: a tall narrow floor-standing slab with a split-flap face, east of the table
    MX = unproj(905, 470).x; MY = unproj(905, 470).y
    clock = []
    clock.append(box("mc_body", (MX, MY, 1.05), (0.62, 0.26, 2.10), anod, bevel=0.012))
    clock.append(box("mc_face", (MX, MY - 0.135, 1.50), (0.52, 0.01, 0.92), clock_face))
    for i in range(3):
        zz = 1.78 - i * 0.27
        clock.append(box("mc_flap", (MX, MY - 0.142, zz), (0.46, 0.004, 0.22), mat("flap%d" % i, (22, 27, 31), 0.4)))
        clock.append(box("mc_split", (MX, MY - 0.146, zz), (0.46, 0.002, 0.006), anod_l))
    fm_ = clock_teal if CALM else clock_amber
    text("mc_l1", "AUG 14", (MX, MY - 0.15, 1.78), 0.13, fm_, font=FONT_M)
    text("mc_l2", "11:47", (MX, MY - 0.15, 1.51), 0.15, fm_, font=FONT_M)
    text("mc_l3", "EARLY" if CALM else "LATE", (MX, MY - 0.15, 1.24), 0.13, fm_, font=FONT_B, spacing=1.3)
    clock.append(box("mc_status", (MX, MY - 0.136, 0.86), (0.46, 0.006, 0.035), teal if CALM else amber))
    clock.append(box("mc_base", (MX, MY, 0.03), (0.76, 0.40, 0.06), anod_l, bevel=0.006))
    planter(unproj(90, 560).x, unproj(90, 560).y, 0.9, seed=8)
    base_lights()
    light('AREA', (TX, TY, 2.2), 60.0, (0.80, 0.92, 0.95) if not CALM else (0.72, 0.95, 0.92), size=2.6, size_y=0.3, aim=(TX, TY, 0.74))
    if not CALM:
        light('POINT', (MX, MY - 0.4, 1.5), 10.0, (1.0, 0.62, 0.38), size=0.4)
    else:
        light('POINT', (MX, MY - 0.4, 1.5), 8.0, (0.45, 0.95, 0.88), size=0.4)
        light('SPOT', (OX, TY - 0.2, 2.3), 220.0, (0.86, 0.96, 0.94), size=0.5, spot=45, blend=0.8, aim=(OX, TY, 0.78))
    if CUTOUT:
        keep = set(clock) | {o for o in sc.collection.objects if o.type == 'FONT' and o.name.startswith('mc_')}
        for o in list(sc.collection.objects):
            if o.type in ('MESH', 'FONT') and o not in keep: o.hide_render = True
        shadow_catcher()
    anchor("meeting_clock", MX, MY); anchor("open_log", OX, TY - 0.02, 0.78); anchor("table", TX, TY)
    anchor("door_e", DX, Y_WALL)

elif ROOM == "standup":
    DONE = STATE == "done"
    NOCHAIRS = STATE in ("chairsnone", "chair")
    shell_room(tracks=False)
    side_wall(-1); side_wall(1)
    walnut_door(120, None, 'shut')
    wall_clock(470)
    light_slits(((230, 400), (600, 760), (820, 1000)))
    # agenda board on the wall, east
    AX = unproj(800, 262).x
    box("agenda_frame", (AX, Y_WALL - 0.04, 1.62), (1.10, 0.06, 0.70), anod_l, bevel=0.008)
    box("agenda", (AX, Y_WALL - 0.072, 1.62), (1.02, 0.01, 0.62), board_m)
    text("agenda_t", "AGENDA", (AX - 0.46, Y_WALL - 0.08, 1.84), 0.07, anod_l, align='LEFT', font=FONT_B, spacing=1.3)
    for i in range(4):
        zz = 1.70 - i * 0.11
        box("agenda_box", (AX - 0.42, Y_WALL - 0.078, zz), (0.05, 0.004, 0.05), teal_dim if DONE else amber_dim)
        box("agenda_line", (AX + 0.06, Y_WALL - 0.078, zz), (0.80, 0.004, 0.022), tile_plain)
    # the long conference table down the middle
    TX = unproj(600, 470).x; TY = unproj(600, 470).y
    box("table", (TX, TY, 0.74), (3.6, 1.10, 0.05), oak, bevel=0.012)
    box("table_edge", (TX, TY - 0.55, 0.72), (3.6, 0.012, 0.03), anod_l)
    for s_ in (-1, 1):
        box("table_leg", (TX + s_ * 1.5, TY, 0.36), (0.06, 0.84, 0.72), anod)
    # the meeting log at the head of the table (east end)
    box("mlog", (TX + 1.45, TY - 0.02, 0.78), (0.36, 0.46, 0.035), logbind[1], bevel=0.005)
    box("mlog_band", (TX + 1.45, TY - 0.02, 0.80), (0.07, 0.465, 0.004), amber_dim if not DONE else teal_dim)
    # straight floor lanes: rectangular strips alongside the table (north, south) and across the west and east ends
    lane_m = mat("lane_mark", (96, 110, 116), 0.45, 0.2)
    for yy in (TY + 1.05, TY - 1.05):
        for s_ in (-1, 1):
            box("lane_h", (TX, yy + s_ * 0.34, 0.002), (4.9, 0.018, 0.003), lane_m)
    for xx in (TX - 2.45, TX + 2.45):
        for s_ in (-1, 1):
            box("lane_v", (xx + s_ * 0.34, TY, 0.002), (0.018, 2.10, 0.003), lane_m)
    # stairs down to B2, east side, in the floor: a rectangular stairwell opening with steps going down.
    # The floor slab is solid, so cut the opening out of it (boolean) before building the steps.
    STX0 = unproj(1140, 560).x; STY0 = unproj(1140, 560).y
    cutter = box("b2_cut", (STX0, STY0, -0.15), (1.25, 1.7, 0.8), dark_in)
    fl = bpy.data.objects["floor"]
    bm_ = fl.modifiers.new("cut", 'BOOLEAN'); bm_.operation = 'DIFFERENCE'; bm_.object = cutter
    bpy.context.view_layer.objects.active = fl
    bpy.ops.object.modifier_apply(modifier="cut")
    bpy.data.objects.remove(cutter, do_unlink=True)
    STX = unproj(1140, 560).x; STY = unproj(1140, 560).y
    box("b2_pit", (STX, STY, -0.93), (1.25, 1.7, 0.04), stair_riser if DONE else dark_in)
    for i in range(5):
        box("b2_step", (STX, STY - 0.68 + i * 0.32, -0.10 - i * 0.15), (1.15, 0.32, 0.10), stair_m)
        box("b2_riser", (STX, STY - 0.68 + i * 0.32 - 0.16, -0.02 - i * 0.15), (1.15, 0.01, 0.14), stair_riser)
        if DONE:
            box("b2_nose", (STX, STY - 0.68 + i * 0.32 - 0.145, -0.045 - i * 0.15), (1.10, 0.025, 0.018), teal_dim)
    for s_ in (-1, 1):
        box("b2_kerb", (STX + s_ * 0.67, STY, 0.02), (0.08, 1.8, 0.04), steel)
    box("b2_kerb_s", (STX, STY - 0.89, 0.02), (1.42, 0.08, 0.04), steel)
    if DONE:
        for s_ in (-1, 1):
            box("b2_glow", (STX + s_ * 0.60, STY, 0.045), (0.025, 1.7, 0.006), teal)
        box("b2_glow_s", (STX, STY - 0.84, 0.045), (1.22, 0.025, 0.006), teal)
    # chairs: three along the north side, three along the south side, facing the table
    chairs = []
    CH = []
    for i, dx in enumerate((-1.1, 0.0, 1.1)):
        CH.append((TX + dx, TY + 0.82, 'S'))
        CH.append((TX + dx, TY - 0.82, 'N'))
    if STATE == "chair":
        chairs = office_chair(0, 0, 'S')
    elif not NOCHAIRS:
        for i, (cx, cy, f) in enumerate(CH):
            chairs += office_chair(cx, cy, f)
    base_lights()
    if DONE:
        light('AREA', (STX, STY - 0.6, 0.9), 40.0, (0.50, 0.95, 0.88), size=1.1, size_y=1.4, aim=(STX, STY + 0.2, -0.6))
        light('POINT', (STX, STY + 0.3, -0.3), 12.0, (0.45, 0.95, 0.88), size=0.4)
    if CUTOUT:
        keep = set(chairs)
        for o in list(sc.collection.objects):
            if o.type in ('MESH', 'FONT', 'CURVE') and o not in keep: o.hide_render = True
        shadow_catcher()
    anchor("table", TX, TY); anchor("log", TX + 1.45, TY - 0.02, 0.78); anchor("stairs", STX, STY)
    for i, (cx, cy, f) in enumerate(CH): anchor("chair%d" % i, cx, cy)

if CUTOUT:
    sc.cycles.film_transparent_glass = False

sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
import json
json.dump(ANCH, open(os.path.splitext(OUT)[0] + "_anchors.json", "w"))
print("B1 ROOM RENDERED", ROOM, STATE, OUT)
