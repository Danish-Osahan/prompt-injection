"""GB-32 preview: The Standup boss redesigned as THE AGENDA (design, awaiting Danishpreet's approval).
Design only: nothing in game/ is touched. Procedural Blender only, free / CC0 assets, no AI art.

Reuses the B1 room kit from b1_rooms.py (same camera as the game: front-on ortho 8.4 units across 1280 px, pitch 38 deg,
Cycles, Filmic / Medium High Contrast) and the approved walnut door, then builds the Standup room with the big wall
AGENDA board as the focus, the minutes book on the long table, and the BUDGET attack (file boxes on amber rectangular
floor bands). Graded with the B1 plate grade (b1_final_post.py).

MODE (env):
  idle    the agenda board readable, items + countdown strips, minutes book on the table
  attack  BUDGET firing: amber rectangular telegraph bands, file boxes dropping / landed
  frame   one clip frame; FRAME=0..N-1, NFRAMES=n  (countdown ticks, telegraph, boxes fall and land)
usage:
  MODE=idle   blender -b -P art/tools/b1/standup_agenda_preview.py -- 48 /workspace/standup-agenda-preview/raw/idle.png
  MODE=attack blender -b -P art/tools/b1/standup_agenda_preview.py -- 48 /workspace/standup-agenda-preview/raw/attack.png
  MODE=frame FRAME=12 NFRAMES=60 blender -b -P art/tools/b1/standup_agenda_preview.py -- 12 out.png
  then grade:  python3 art/tools/b1/standup_agenda_preview.py grade RAW.png OUT.png
"""
import os, sys

if len(sys.argv) > 1 and sys.argv[1] == "grade":
    import numpy as np
    from PIL import Image, ImageFilter
    src, dst = sys.argv[2], sys.argv[3]
    a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255; h, w = a.shape[:2]
    lum = a.mean(2); br = np.clip((lum - 0.62) / 0.38, 0, 1)[..., None] * a
    bl = np.asarray(Image.fromarray((br * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w / 90))).astype(np.float32) / 255
    a = a + bl * 0.55
    yy, xx = np.mgrid[0:h, 0:w]; d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2)
    a *= (1 - 0.28 * np.clip(d - 0.55, 0, 1)[..., None])
    a = 0.5 + (a - 0.5) * 1.04
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(dst)
    print("GRADED", dst); sys.exit(0)

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SAMPLES_ = int(argv[0]) if argv else 48
OUTP = argv[1] if len(argv) > 1 else "/workspace/standup-agenda-preview/raw/idle.png"
import bpy, math
MODE = os.environ.get("MODE", "idle")
FRAME = int(os.environ.get("FRAME", "0"))
NFRAMES = int(os.environ.get("NFRAMES", "60"))

# ---- B1 room kit (everything above the room switch in b1_rooms.py) ----
_src = open(os.path.join(HERE, "b1_rooms.py")).read()
_kit = _src[:_src.index('if ROOM == "landing":')]
sys.argv = [sys.argv[0], "--"]          # b1_rooms reads argv for SAMPLES / OUT; hide ours
exec(compile(_kit, "b1_rooms.py", "exec"))
SAMPLES = SAMPLES_
sc.cycles.samples = SAMPLES
sc.render.filepath = OUTP

def flat_text(name, body, loc, size, m, align='CENTER', font=None, spacing=1.0, rot=0.0):
    """Text lying flat on a horizontal surface (table top), read from the camera side."""
    o = text(name, body, loc, size, m, align=align, font=font, spacing=spacing)
    o.rotation_euler = (0.0, 0.0, rot)
    return o

# ---------------- extra materials ----------------
board_face = mat("agenda_face", (16, 22, 27), 0.42, 0.15)
row_live = mat("agenda_row_live", (30, 36, 40), 0.5, 0.1)
row_idle = mat("agenda_row", (22, 28, 33), 0.5, 0.1)
ink_live = mat("ink_live", (255, 214, 160), 0.4, emit=2.2, emit_rgb=(255, 206, 146))
ink_idle = mat("ink_idle", (176, 190, 196), 0.4, emit=0.9, emit_rgb=(170, 186, 192))
ink_head = mat("ink_head", (214, 232, 236), 0.4, emit=1.6, emit_rgb=(206, 228, 234))
ink_dim = mat("ink_dim", (110, 124, 132), 0.5, emit=0.5, emit_rgb=(110, 124, 132))
seg_on = mat("seg_on", (240, 150, 92), 0.35, emit=3.0, emit_rgb=(244, 148, 88))
seg_off = mat("seg_off", (44, 50, 56), 0.5, 0.2)
seg_wait = mat("seg_wait", (120, 84, 60), 0.45, emit=0.55, emit_rgb=(170, 108, 66))
band_fill = mat("band_fill", (236, 150, 96), 0.5, emit=0.55, emit_rgb=(236, 140, 84), alpha=0.42)
band_edge = mat("band_edge", (255, 176, 110), 0.4, emit=2.6, emit_rgb=(255, 168, 100))
band_fill_hot = mat("band_fill_hot", (244, 150, 92), 0.5, emit=0.9, emit_rgb=(244, 140, 80), alpha=0.55)
kraft = mat("kraft", (150, 116, 78), 0.82)
kraft_lid = mat("kraft_lid", (166, 130, 88), 0.8)
kraft_dark = mat("kraft_dark", (104, 78, 52), 0.85)
label_m = mat("box_label", (222, 216, 200), 0.8)
label_ink = mat("box_label_ink", (60, 56, 50), 0.8)
mb_ink = mat("mb_ink", (28, 40, 48), 0.8)
minutes_cover = mat("minutes_cover", (36, 52, 60), 0.55)
minutes_page = mat("minutes_page", (222, 218, 204), 0.82)
minutes_rule = mat("minutes_rule", (120, 128, 130), 0.8)
pip_on = mat("pip_on", (120, 130, 136), 0.4, 0.6)
teal_pip = mat("teal_pip", (110, 214, 200), 0.35, emit=2.2, emit_rgb=(104, 214, 198))
part_glass = mat("part_glass", (160, 182, 188), 0.5, 0.0, trans=1.0)
shelf_m = mat("shelf", (48, 58, 64), 0.5, 0.3)

# ======================= the room =======================
shell_room(tracks=False)
side_wall(-1); side_wall(1)
walnut_door(120, "LOG ROOM", 'shut')
wall_clock(318)
light_slits(((236, 262), (380, 1010)))

# ---- the big wall AGENDA board (the focus) ----
BX = unproj(690, 262).x
BW, BH = 3.30, 1.34
BZ = 1.40
YF = Y_WALL - 0.085          # front face of the board
box("ag_frame", (BX, Y_WALL - 0.045, BZ), (BW + 0.10, 0.07, BH + 0.10), anod, bevel=0.01)
box("ag_frame_lip", (BX, Y_WALL - 0.081, BZ), (BW + 0.02, 0.004, BH + 0.02), anod_l)
box("ag_face", (BX, Y_WALL - 0.078, BZ), (BW, 0.012, BH), board_face)
# header
HZ = BZ + BH / 2 - 0.13
text("ag_title", "AGENDA", (BX - BW / 2 + 0.12, YF, HZ), 0.15, ink_head, align='LEFT', font=FONT_B, spacing=1.35)
text("ag_date", "AUG 14", (BX + BW / 2 - 0.12, YF, HZ), 0.10, ink_dim, align='RIGHT', font=FONT_M, spacing=1.1)
box("ag_rule", (BX, YF - 0.002, HZ - 0.10), (BW - 0.22, 0.004, 0.008), anod_l)

# rows: (item, state word, lit segments out of 6, state)  state: live | wait
ROWS = [("BUDGET", "NEXT", 6, "live"), ("DEADLINE", "SOON", 6, "wait"),
        ("ROLL CALL", "LATER", 6, "wait"), ("PAPERS", "LAST", 6, "wait")]

def countdown_state(t):
    """Clip timeline helper: returns lit segments of the live row and attack progress."""
    return t

ROW_H = 0.235
ROW_TOP = HZ - 0.10 - 0.035 - ROW_H / 2
SEG_N = 6
SEG_W, SEG_GAP = 0.105, 0.028
STRIP_R = BX + BW / 2 - 0.14
STRIP_L = STRIP_R - (SEG_N * SEG_W + (SEG_N - 1) * SEG_GAP)

def live_segments():
    """How many segments of the live BUDGET strip are still lit."""
    if MODE == "idle": return 4
    if MODE == "attack": return 0
    t = FRAME / max(1, NFRAMES - 1)
    # 0.00-0.36: ticks 4 -> 0 ; after that the strip stays empty while the attack plays
    if t < 0.36:
        k = int(t / 0.36 * 5)          # 0..4
        return max(0, 4 - k)
    return 0

LIVE_LIT = live_segments()

for i, (item, word, lit, st) in enumerate(ROWS):
    zz = ROW_TOP - i * (ROW_H + 0.028)
    live = st == "live"
    box("ag_row", (BX, YF - 0.003, zz), (BW - 0.20, 0.006, ROW_H), row_live if live else row_idle)
    # order tab: a small rectangular index block at the left of the row
    box("ag_tab", (BX - BW / 2 + 0.19, YF - 0.008, zz), (0.05, 0.006, ROW_H - 0.07), seg_on if live else seg_wait)
    text("ag_item", item, (BX - BW / 2 + 0.28, YF - 0.01, zz), 0.165, ink_live if live else ink_idle, align='LEFT', font=FONT_B, spacing=1.12)
    text("ag_is", "IS", (BX - BW / 2 + 1.30, YF - 0.01, zz), 0.12, ink_dim, align='LEFT', font=FONT_B, spacing=1.12)
    text("ag_word", word, (BX - BW / 2 + 1.46, YF - 0.01, zz), 0.165, ink_live if live else ink_idle, align='LEFT', font=FONT_B, spacing=1.12)
    n_lit = LIVE_LIT if live else lit
    for k in range(SEG_N):
        sx0 = STRIP_L + k * (SEG_W + SEG_GAP) + SEG_W / 2
        m = (seg_on if live else seg_wait) if k < n_lit else seg_off
        box("ag_seg", (sx0, YF - 0.008, zz), (SEG_W, 0.006, 0.085), m)

# ---- the long conference table ----
TX = unproj(590, 455).x; TY = unproj(590, 455).y
TW, TD = 3.6, 1.10
box("table", (TX, TY, 0.74), (TW, TD, 0.05), oak, bevel=0.012)
box("table_edge", (TX, TY - TD / 2, 0.72), (TW, 0.012, 0.03), anod_l)
for s_ in (-1, 1):
    box("table_leg", (TX + s_ * 1.5, TY, 0.36), (0.06, 0.84, 0.72), anod)

# chairs: tucked in, three a side (props now, not the boss)
for dx in (-1.1, 0.0, 1.1):
    office_chair(TX + dx, TY + 0.82, 'S')
    office_chair(TX + dx, TY - 0.82, 'N')

# ---- the minutes book at the east end of the table: open, the thing that takes damage ----
MX = TX - 1.18; MY = TY - 0.02
box("mb_cover", (MX, MY, 0.772), (0.86, 0.60, 0.018), minutes_cover, bevel=0.003)
for s_ in (-1, 1):
    box("mb_page", (MX + s_ * 0.207, MY, 0.786), (0.40, 0.55, 0.012), minutes_page)
    for r_ in range(5):
        box("mb_line", (MX + s_ * 0.207, MY + 0.13 - r_ * 0.07, 0.793), (0.28 if r_ < 4 else 0.17, 0.009, 0.002), minutes_rule)
box("mb_spine", (MX, MY, 0.79), (0.02, 0.56, 0.012), minutes_cover)
flat_text("mb_title", "MINUTES", (MX - 0.207, MY + 0.215, 0.794), 0.075, mb_ink, font=FONT_B, spacing=1.3)
# three rectangular binding pips on the cover edge = the book's "health"
for k in range(3):
    box("mb_pip", (MX - 0.27 + k * 0.10, MY - 0.318, 0.772), (0.075, 0.022, 0.02), pip_on)

# ---- stairs down to B2 (east) ----
STX = unproj(1140, 585).x; STY = unproj(1140, 585).y
cutter = box("b2_cut", (STX, STY, -0.15), (1.25, 1.7, 0.8), dark_in)
fl = bpy.data.objects["floor"]
bm_ = fl.modifiers.new("cut", 'BOOLEAN'); bm_.operation = 'DIFFERENCE'; bm_.object = cutter
bpy.context.view_layer.objects.active = fl
bpy.ops.object.modifier_apply(modifier="cut")
bpy.data.objects.remove(cutter, do_unlink=True)
box("b2_pit", (STX, STY, -0.93), (1.25, 1.7, 0.04), dark_in)
for i in range(5):
    box("b2_step", (STX, STY - 0.68 + i * 0.32, -0.10 - i * 0.15), (1.15, 0.32, 0.10), stair_m)
    box("b2_riser", (STX, STY - 0.68 + i * 0.32 - 0.16, -0.02 - i * 0.15), (1.15, 0.01, 0.14), stair_riser)
for s_ in (-1, 1):
    box("b2_kerb", (STX + s_ * 0.67, STY, 0.02), (0.08, 1.8, 0.04), steel)
box("b2_kerb_s", (STX, STY - 0.89, 0.02), (1.42, 0.08, 0.04), steel)

# ======================= BUDGET attack =======================
# Rectangular grid cells on the open floor south of the table (screen coords -> world).
CELLS = [(280, 604), (520, 604), (760, 604), (280, 676), (520, 676)]   # 3 x 2 rectangular grid; (760, 676) stays safe   # staggered rectangular grid; the gaps between cells stay safe   # marked cells; gaps between stay safe
CW, CH_ = 170, 50     # cell size in screen px (x, y)

def cell_world(sx, sy):
    p = unproj(sx, sy)
    return p.x, p.y

def band(sx, sy, hot=False, alpha_scale=1.0):
    cx, cy = cell_world(sx, sy)
    w = CW / PXU; h = CH_ / PXU / SIN_P
    box("band_fill", (cx, cy, 0.004), (w, h, 0.003), band_fill_hot if hot else band_fill)
    e = 0.028
    for s_ in (-1, 1):
        box("band_e", (cx, cy + s_ * h / 2, 0.006), (w + e, e, 0.003), band_edge)
        box("band_e", (cx + s_ * w / 2, cy, 0.006), (e, h + e, 0.003), band_edge)

def file_box(cx, cy, z, tilt=0.0, name="fb"):
    """A lidded archive file box: kraft body, lid with a slight overhang, a paper label on the camera side."""
    bw, bd, bh = 0.56, 0.30, 0.24
    objs = []
    o = box(name, (cx, cy, z + bh / 2), (bw, bd, bh), kraft, bevel=0.008); objs.append(o)
    o = box(name + "_lid", (cx, cy, z + bh + 0.025), (bw + 0.04, bd + 0.04, 0.05), kraft_lid, bevel=0.008); objs.append(o)
    o = box(name + "_seam", (cx, cy - bd / 2 - 0.002, z + bh - 0.005), (bw, 0.004, 0.012), kraft_dark); objs.append(o)
    o = box(name + "_label", (cx, cy - bd / 2 - 0.004, z + bh * 0.52), (0.26, 0.004, 0.12), label_m); objs.append(o)
    o = box(name + "_lbl1", (cx, cy - bd / 2 - 0.007, z + bh * 0.56), (0.18, 0.002, 0.014), label_ink); objs.append(o)
    o = box(name + "_lbl2", (cx - 0.03, cy - bd / 2 - 0.007, z + bh * 0.47), (0.12, 0.002, 0.012), label_ink); objs.append(o)
    for o in objs:
        if tilt:
            o.rotation_euler = (tilt, 0, 0)
    return objs

def shadow_rect(cx, cy, k):
    """A soft rectangular contact shade under a falling box: grows as the box nears the floor."""
    m = mat("shade", (20, 26, 30), 0.9, alpha=0.35 * k)
    box("shade", (cx, cy, 0.003), (0.62 + 0.1 * (1 - k), 0.46 + 0.1 * (1 - k), 0.002), m)

SHOW_BANDS = False; BOX_STATE = []   # list of (cell index, height, landed)
if MODE == "attack":
    SHOW_BANDS = True
    BOX_STATE = [(i, 0.0, True) for i in range(len(CELLS))]
    BOX_STATE[2] = (2, 0.12, False)     # the last box still dropping onto its band
elif MODE == "frame":
    t = FRAME / max(1, NFRAMES - 1)
    if 0.36 <= t:
        SHOW_BANDS = True
    if t >= 0.62:
        # boxes fall between 0.62 and 0.86, staggered; land and settle
        for i in range(len(CELLS)):
            st = 0.62 + (i % 3) * 0.035
            if t < st: continue
            u = min(1.0, (t - st) / 0.20)
            z = 0.55 * (1 - u) ** 2
            BOX_STATE.append((i, z, u >= 1.0))

if SHOW_BANDS:
    hot = MODE == "attack" or (MODE == "frame" and FRAME / max(1, NFRAMES - 1) >= 0.80)
    for (sx, sy) in CELLS:
        band(sx, sy, hot=hot)

for (i, z, landed) in BOX_STATE:
    cx, cy = cell_world(*CELLS[i])
    if not landed:
        shadow_rect(cx, cy, 1.0 - min(1.0, z / 0.55))
    file_box(cx, cy, z)

base_lights()
# a calm pool of light on the agenda board so it reads as the focus
light('AREA', (BX, Y_WALL - 1.6, 2.6), 60.0, (0.78, 0.90, 0.95), size=3.4, size_y=1.2, aim=(BX, Y_WALL, 1.4))

os.makedirs(os.path.dirname(OUTP), exist_ok=True)
bpy.ops.render.render(write_still=True)
print("AGENDA PREVIEW RENDERED", MODE, FRAME, OUTP)
