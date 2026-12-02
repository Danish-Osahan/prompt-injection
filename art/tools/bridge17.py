# GB-6 (art-v17): the Archive's bridge, rebuilt as a lowered steel library gantry that belongs to a flooded records room:
# grated steel deck on worn channel stringers, a low run of card-catalogue drawers along its far side (a few labelled),
# a thin near handrail, a warm lit strip along the near edge, and two winch chains from a steel mast on the shore to the
# far end (rectangular links, no rings). Hinged at the left pool edge; 8 frames from raised (00, upright) to down (07).
# Same 3/4 ortho camera as the room (38 deg pitch, yaw 0, 1280/8.4 px per unit), rendered 2x, framed on room pixels:
# the deck's top near-left corner (the hinge) lands on room px (446, 458), so the deck's top face spans the walk strip
# y 388..458 (GameScene extraWalk.bridge). Primitives only, no third-party assets.
# usage: blender -b --python bridge17.py -- OUTDIR [samples]
import bpy, math, sys, os, json
argv = sys.argv[sys.argv.index('--') + 1:]
B_OUT = argv[0]; B_SMP = argv[1] if len(argv) > 1 else '48'
sys.argv = [sys.argv[0], '--', B_OUT, 'x', B_SMP]
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'archive13.py')).read()
exec(compile(_src[:_src.index('# ------------------------------------------------------------------ Dez')], 'archive13_helpers', 'exec'))
FILL = 1.3
V = Vector
X0, Y0, CW, CH_ = 380, 40, 480, 440            # canvas in room px (1x)
HINGE = (446, 458)
LX, D = 2.62, 0.75                             # span (m), deck depth (m)
CENTRE = ((X0 + CW / 2 - HINGE[0]) / PXU, 0.0, (HINGE[1] - (Y0 + CH_ / 2)) / (PXU * math.cos(math.radians(38))))

def mats():
    d = {}
    d['steel'] = mat('b_steel', (92, 94, 86), 0.5, 0.6); d['steel_d'] = mat('b_steel_d', (58, 60, 56), 0.55, 0.6)
    d['grate'] = mat('b_grate', (104, 100, 90), 0.55, 0.55); d['rust'] = mat('b_rust', (104, 66, 44), 0.85, 0.2)
    d['oak'] = mat('b_oak', (116, 82, 54), 0.55); d['olive'] = mat('b_olive', (86, 92, 70), 0.55, 0.2); d['cab'] = mat('b_cab', (112, 108, 98), 0.5, 0.4)
    d['brass'] = mat('b_brass', (184, 146, 78), 0.32, 0.85); d['lab'] = mat('b_lab', (222, 212, 188), 0.7)
    d['chain'] = mat('b_chain', (178, 170, 152), 0.35, 0.75); d['lit'] = mat('b_lit', (255, 200, 130), 0.4, emit=3.2, emit_rgb=(255, 186, 112))
    d['kraft'] = mat('b_kraft', (146, 124, 94), 0.85)
    return d

def bar(p0, p1, th, m, th2=None, parent=None):
    p0, p1 = V(p0), V(p1); L = (p1 - p0).length; o = box('bar', (0, 0, 0), (th, th2 or th, L), m, parent=parent, bevel=0.004)
    o.location = (p0 + p1) / 2; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (p1 - p0).normalized().to_track_quat('Z', 'Y'); return o

def chain(p0, p1, m, link=0.095):
    """rectangular links alternating flat / edge-on along p0 -> p1 (no rings)"""
    p0, p1 = V(p0), V(p1); L = (p1 - p0).length; n = max(2, int(L / (link * 0.78)))
    q = (p1 - p0).normalized().to_track_quat('Z', 'Y')
    for k in range(n):
        c = p0.lerp(p1, (k + 0.5) / n)
        o = box('link', c, (0.046, 0.017, link) if k % 2 == 0 else (0.017, 0.046, link), m, bevel=0.004)
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = q

def deck(m):
    g = empty('deck')
    # stringers: worn channel beams along both edges, rust at the joints
    for y in (0.03, D - 0.03):
        box('stringer', (LX / 2, y, -0.09), (LX, 0.06, 0.18), m['steel_d'], parent=g, bevel=0.006)
        box('flange', (LX / 2, y + (-0.035 if y < 0.1 else 0.035), -0.012), (LX, 0.012, 0.024), m['steel'], parent=g, bevel=0.003)
        for k in range(5): box('rivetrow', (0.25 + k * 0.53, y + (-0.032 if y < 0.1 else 0.032), -0.09), (0.05, 0.008, 0.012), m['steel'], parent=g)
    for x in (0.55, 1.62, 2.30): box('rust', (x, -0.002, -0.12), (0.10, 0.006, 0.05), m['rust'], parent=g)
    # grating: steel bars running the span with narrow gaps (the water shows through), three cross ties
    n = 8
    for k in range(n):
        y = 0.08 + k * (D - 0.16) / (n - 1)
        box('gbar', (LX / 2, y, -0.014), (LX - 0.04, 0.062, 0.026), m['grate'] if k % 3 else m['steel'], parent=g, bevel=0.003)
    for x in (0.9, 1.75): box('tie', (x, D / 2, -0.03), (0.04, D - 0.06, 0.03), m['steel_d'], parent=g)
    box('kick', (LX / 2, 0.005, 0.02), (LX, 0.012, 0.04), m['steel'], parent=g)
    # the lit edge: a dim warm strip under the near kick plate
    box('litstrip', (LX / 2, -0.008, -0.03), (LX - 0.10, 0.008, 0.014), m['lit'], parent=g)
    # hinge blocks and the far lip with chain lugs
    for y in (0.03, D - 0.03): box('hinge', (0.0, y, -0.06), (0.10, 0.10, 0.14), m['steel_d'], parent=g, bevel=0.01)
    box('lip', (LX + 0.03, D / 2, -0.05), (0.06, D, 0.10), m['steel'], parent=g, bevel=0.006)
    lugs = []
    for y in (-0.02, D + 0.02):
        box('lug', (LX - 0.05, y, 0.05), (0.08, 0.03, 0.10), m['steel_d'], parent=g, bevel=0.005); lugs.append(empty('lugp', (LX - 0.05, y, 0.10), g))
    # far side: a low run of card-catalogue drawers between steel uprights (the shelving rail), a brass top rail
    yb = D - 0.04
    ups = [0.12 + k * 0.6 for k in range(5)]
    for x in ups: box('upright', (x, yb, 0.30), (0.035, 0.035, 0.60), m['steel_d'], parent=g, bevel=0.004)
    box('toprail', (LX / 2 + 0.06, yb, 0.60), (2.46, 0.05, 0.035), m['steel'], parent=g, bevel=0.005)
    box('brassrail', (LX / 2 + 0.06, yb - 0.028, 0.60), (2.46, 0.008, 0.012), m['brass'], parent=g)
    box('shelf', (LX / 2 + 0.06, yb, 0.30), (2.46, 0.10, 0.02), m['steel'], parent=g, bevel=0.003)
    cols = ['oak', 'cab', 'olive', 'oak', 'cab', 'oak', 'olive', 'cab']
    for k in range(8):
        x0 = 0.15 + k * 0.30
        for r, z in enumerate((0.075, 0.205)):
            mm = m[cols[(k + r) % len(cols)]]
            box('drw', (x0 + 0.14, yb + 0.01, z), (0.27, 0.06, 0.12), mm, parent=g, bevel=0.004)
            box('pull', (x0 + 0.14, yb - 0.024, z - 0.025), (0.06, 0.012, 0.012), m['brass'], parent=g)
            if (k * 2 + r) % 3 != 1:   # a few drawers keep a label
                box('hold', (x0 + 0.14, yb - 0.022, z + 0.022), (0.08, 0.006, 0.032), m['brass'], parent=g); box('lab', (x0 + 0.14, yb - 0.026, z + 0.022), (0.064, 0.004, 0.024), m['lab'], parent=g)
    for x, w in ((0.55, 0.20), (1.70, 0.16)): box('box', (x, yb, 0.39), (w, 0.10, 0.16), m['kraft'], parent=g, bevel=0.004)
    # near side: a thin steel handrail
    for x in (0.10, 0.85, 1.65, 2.50): box('npost', (x, 0.015, 0.20), (0.025, 0.025, 0.40), m['steel_d'], parent=g)
    box('nrail', (1.30, 0.015, 0.40), (2.44, 0.03, 0.025), m['steel'], parent=g, bevel=0.004)
    box('nrail2', (1.30, 0.015, 0.22), (2.44, 0.015, 0.015), m['steel_d'], parent=g)
    return g, lugs

def mast(m):
    x, y = -0.14, D + 0.10
    box('mast', (x, y, 1.20), (0.10, 0.08, 2.60), m['steel_d'], bevel=0.006)
    box('mastweb', (x, y - 0.045, 1.20), (0.04, 0.012, 2.56), m['steel'])
    box('head', (x + 0.04, D / 2, 2.52), (0.12, D + 0.30, 0.10), m['steel_d'], bevel=0.008)
    tops = []
    for yy in (-0.02, D + 0.02):
        box('block', (x + 0.08, yy, 2.46), (0.07, 0.07, 0.12), m['steel'], bevel=0.008); tops.append(V((x + 0.08, yy, 2.40)))
    box('stay', (x, D / 2, 1.40), (0.05, D + 0.2, 0.04), m['steel'])
    return tops

def frame(k, n=8):
    sc = reset(); cam = camera(sc, CW, CH_, CENTRE, ortho=max(CW, CH_) / PXU); m = mats()
    ang = 90.0 * (1 - k / (n - 1))
    g, lugs = deck(m); g.rotation_euler = (0, R(-ang), 0)
    tops = mast(m)
    bpy.context.view_layer.update()
    for top, lug in zip(tops, lugs): chain(top, lug.matrix_world.translation, m['chain'])
    archive_light((-0.95, 0.5, 0.75), 30)                          # Dez's desk lamp just left of the hinge
    light('SUN', (0, 0, 5), 0.8, (1.0, 0.82, 0.62), 20, (R(40), R(-20), R(-40)), False)
    bpy.context.view_layer.update()
    name = 'bridge17_%02d' % k; save(sc, name)
    return dict(angle=round(ang, 1), hinge=px(sc, cam, (0, 0, 0)))

meta = {k: frame(k) for k in range(8)}
json.dump(dict(x=X0, y=Y0, w=CW, h=CH_, frames=meta), open(os.path.join(B_OUT, 'bridge17.json'), 'w'), indent=1)
print('BRIDGE17 DONE', meta[0]['hinge'])
