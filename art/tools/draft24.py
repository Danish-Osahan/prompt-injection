# l22-l24: Draft boss concepts from primitives only (A clip-head dossier = the GB-11 in-game Draft; B, C kept for reference). Exec'd by scene7.py when CONCEPT is set.
# Local frame of a Draft root: +x screen-right, +y away from camera, +z up. Front faces -y (toward Noor / camera).
import bmesh
DR = random.Random(11)
def _nz(a, b, c):   # cheap deterministic value noise in [-1,1]
    return math.sin(a*12.9898 + b*78.233 + c*37.719 + 3.1)*0.5 + math.sin(a*5.1 + b*3.3 - c*7.7)*0.5
def pmat(name, rgb, rough=0.85, var=0.07, bump=0.12, scale=60, metal=0.0, hot=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 6
    tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    base = L3(rgb); lo = [c*(1-var) for c in base]; hi = [min(1, c*(1+var*0.8)) for c in base]
    ramp.color_ramp.elements[0].color = (*lo, 1); ramp.color_ramp.elements[1].color = (*hi, 1); ramp.color_ramp.elements[0].position = 0.35; ramp.color_ramp.elements[1].position = 0.65
    nt.links.new(n.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = 0.01
    nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m
def worn_steel(name, rgb=(58, 62, 70), edge=(150, 154, 160), metal=0.5, r0=0.32, r1=0.5, fres=0.28):
    rgb = tuple(min(255, c*1.0) for c in rgb)
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = 0.40
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 2.5; n.inputs['Detail'].default_value = 2
    tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (*L3(rgb), 1); ramp.color_ramp.elements[1].color = (*L3(edge), 1)
    ramp.color_ramp.elements[0].position = 0.40; ramp.color_ramp.elements[1].position = 0.60
    nt.links.new(n.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    rr = nt.nodes.new('ShaderNodeMapRange'); rr.inputs[3].default_value = r0; rr.inputs[4].default_value = r1
    nt.links.new(n.outputs['Fac'], rr.inputs[0]); nt.links.new(rr.outputs[0], b.inputs['Roughness'])
    # stamped-edge wear: brighter, rougher metal on folds and rims
    lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = fres
    bev = nt.nodes.new('ShaderNodeBevel'); bev.samples = 4; bev.inputs['Radius'].default_value = 0.010
    nt.links.new(bev.outputs['Normal'], b.inputs['Normal'])
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MIX'
    nt.links.new(lw.outputs['Fresnel'], mix.inputs[0])
    nt.links.new(ramp.outputs['Color'], mix.inputs[6])
    mix.inputs[7].default_value = (*L3(tuple(min(255, int(c*1.35)+18) for c in edge)), 1)
    nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    return m

def _mk(name, verts, faces, mat, thick=0.0, smooth=True, parent=None, idx=2):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    o.data.materials.append(mat); o.pass_index = idx
    if smooth:
        for p in me.polygons: p.use_smooth = True
    if thick:
        md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = thick; md.offset = 0
    if parent: o.parent = parent
    return o

def sheet(name, w, h, mat, F=None, nx=14, ny=22, thick=0.007, cut=None, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), idx=2):
    """upright page, base-centre at origin, x in [-w/2,w/2], z in [0,h]; F(x,z,u,v)->(x,y,z) bends it; cut(u,v) True deletes the cell"""
    vs = []
    for j in range(ny+1):
        for i in range(nx+1):
            u = i/nx - 0.5; v = j/ny; x, z = u*w, v*h
            vs.append(F(x, z, u, v) if F else (x, 0.0, z))
    fs = []
    for j in range(ny):
        for i in range(nx):
            uc = (i + 0.5)/nx - 0.5; vc = (j + 0.5)/ny
            if cut and cut(uc, vc): continue
            a = j*(nx+1) + i; fs.append((a, a+1, a+nx+2, a+nx+1))
    o = _mk(name, vs, fs, mat, thick, True, parent, idx); o.location = loc; o.rotation_euler = rot; return o

def bendF(w, h, lean=0.0, peel=0.0, pv=0.8, side=0.0, crumple=0.0, seed=0, dog=None, twist=0.0):
    def F(x, z, u, v):
        y = -lean*h*v*v
        if peel and v > pv: t = (v - pv)/(1 - pv); y -= peel*h*0.35*t*t
        if side: y -= side*w*0.5*max(0.0, abs(u)*2 - 0.4)**2 * (1 if u*twist >= 0 else 0.4)
        if crumple: y += crumple*(_nz(x*4, z*4, seed)*0.6 + _nz(x*11, z*11, seed + 1)*0.4)
        if dog:   # (corner sign, size, lift) fold the corner over onto the front
            s, d, lift = dog; du = (0.5 - s*u)*w; dv = (1 - v)*h; q = du + dv
            if q < d:
                du2 = d - dv; dv2 = d - du; nxl = s*(0.5*w - du2); nzl = h - dv2; x, z = nxl, nzl; y -= lift
        return (x, y, z)
    return F

def ribbon(name, surf, pts, widths, mat, off=-0.006, parent=None, idx=2):
    """strip following a page surface; pts: list of (x,z) centreline in page coords, widths per point; surf(x,z)->(x,y,z)"""
    vs, fs = [], []
    for k, (x, z) in enumerate(pts):
        if k == 0: dx, dz = pts[1][0] - x, pts[1][1] - z
        else: dx, dz = x - pts[k-1][0], z - pts[k-1][1]
        L = math.hypot(dx, dz) or 1; nx_, nz_ = -dz/L, dx/L; wd = widths[k]/2
        for s in (-1, 1):
            X, Z = x + nx_*wd*s, z + nz_*wd*s; px, py, pz = surf(X, Z); vs.append((px, py + off, pz))
    for k in range(len(pts)-1): a = 2*k; fs.append((a, a+1, a+3, a+2))
    return _mk(name, vs, fs, mat, 0.0, True, parent, idx)

def polyflat(name, pts2, mat, surf=None, y=-0.006, parent=None, idx=2):
    """flat n-gon (blot / pad) from (x,z) points, projected onto a surface if given"""
    vs = []
    for (x, z) in pts2:
        p = surf(x, z) if surf else (x, 0, z); vs.append((p[0], p[1] + y, p[2]))
    cx = sum(p[0] for p in vs)/len(vs); cz = sum(p[2] for p in vs)/len(vs); cy = sum(p[1] for p in vs)/len(vs)
    vs.append((cx, cy, cz)); n = len(pts2); fs = [(i, (i+1) % n, n) for i in range(n)]
    return _mk(name, vs, fs, mat, 0.0, True, parent, idx)

def rod(name, a, b, r, mat, parent=None, idx=2):
    a = Vector(a); b = Vector(b); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=r, depth=d.length, location=(a + b)/2); o = bpy.context.object; o.name = name
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.data.materials.append(mat); o.pass_index = idx
    if parent: o.parent = parent
    return o

def bevbox(name, dims, loc, mat, rot=(0, 0, 0), bev=0.012, parent=None, idx=2):
    o = box(name, dims, loc, mat, bevel=bev, rot=rot, index=idx)
    if parent: o.parent = parent
    return o

def prism(name, poly, depth, mat, parent=None, idx=2, y0=0.0):
    """extrude an (x,z) polygon along y"""
    n = len(poly); vs = [(x, y0, z) for x, z in poly] + [(x, y0 + depth, z) for x, z in poly]
    fs = [tuple(range(n)), tuple(range(2*n-1, n-1, -1))] + [(i, (i+1) % n, n + (i+1) % n, n + i) for i in range(n)]
    o = _mk(name, vs, fs, mat, 0.0, False, parent, idx)
    bpy.context.view_layer.objects.active = o; md = o.modifiers.new('bv', 'BEVEL'); md.width = 0.008; md.segments = 2; md.limit_method = 'ANGLE'
    return o

def new_root(name): r = bpy.data.objects.new(name, None); sc.collection.objects.link(r); return r

# ---------------------------------------------------------------- A: clip-head dossier
def tight_curl(w, h, radius=0.10, curl_len=0.24, side=1, lean=0.0, toward=-1.0):
    """Stiff paper corner curl: only the top corner triangle rolls, small radius."""
    def F(x, z, u, v):
        y = -lean * h * (z / max(h, 1e-6)) ** 2
        rx = side * (w / 2.0 - x)   # dist from the side edge
        rz = h - z                  # dist from the top
        if rx + rz > curl_len or rx < -0.01 or rz < -0.01:
            return (x, y, z)
        along = curl_len - (rx + rz)
        ang = min(along / max(0.02, radius), 2.2)
        retract = along - radius * math.sin(ang)
        # retract toward the cut (away from the corner), roll off the page toward camera
        nx = x - side * retract * 0.70
        nz = z - retract * 0.70
        ny = y + toward * radius * (1.0 - math.cos(ang))
        return (nx, ny, nz)
    return F

def clip_shell(name, mat, parent, Wbot=0.78, Wtop=0.36, H=0.46, gap=0.28, bulge=0.11, thick=0.016, idx=2):
    """Stamped sheet-steel binder-clip body: two faces, a tight top fold, jaws at the bite."""
    nu, nv = 12, 14
    vs = []; fs = []
    def half_w(t):
        return 0.5 * (Wbot * (1.0 - t**1.15) + Wtop * t**1.15)
    def y_prof(t, sign):
        # jaws close (small |y|), mid bulges out, top fold pinches
        return sign * (gap * 0.5 * (1.0 - t) + 0.012 * t + bulge * math.sin(math.pi * t) ** 1.15)
    # front and back outer + inner sheets, plus the fold
    for side in (-1, 1):  # -1 front (toward camera), +1 back
        base = len(vs)
        for j in range(nv + 1):
            t = j / nv
            for i in range(nu + 1):
                u = i / nu * 2.0 - 1.0
                x = u * half_w(t)
                # slight convex bow on each face
                bow = (1.0 - u * u) * 0.012
                y = y_prof(t, side) + side * bow
                z = t * H
                vs.append((x, y, z))
        for j in range(nv):
            for i in range(nu):
                a = base + j * (nu + 1) + i
                if side < 0:
                    fs.append((a, a + 1, a + nu + 2, a + nu + 1))
                else:
                    fs.append((a, a + nu + 1, a + nu + 2, a + 1))
    # tight fold cap at the top (visible stamped ridge)
    fold_pts_f = []; fold_pts_b = []
    top = nv
    for i in range(nu + 1):
        u = i / nu * 2.0 - 1.0
        x = u * half_w(1.0)
        fold_pts_f.append((x, y_prof(1.0, -1), H))
        fold_pts_b.append((x, y_prof(1.0, 1), H))
    nseg = 6
    fold_base = len(vs)
    for k in range(nseg + 1):
        ang = math.pi * k / nseg  # 180 deg over the top, from front to back
        for i in range(nu + 1):
            x, yf, zf = fold_pts_f[i]; xb, yb, zb = fold_pts_b[i]
            r = 0.5 * abs(yb - yf) + 0.010
            yc = 0.5 * (yf + yb)
            vs.append((x, yc - r * math.cos(ang), H + r * math.sin(ang)))
    for k in range(nseg):
        for i in range(nu):
            a = fold_base + k * (nu + 1) + i
            fs.append((a, a + 1, a + nu + 2, a + nu + 1))
    o = _mk(name, vs, fs, mat, thick, True, parent, idx)
    # jaw lips (the bite) — a beaded rim on each jaw
    for sign, yn in ((-1, y_prof(0.0, -1)), (1, y_prof(0.0, 1))):
        bevbox(name + '_jaw', (Wbot * 1.02, 0.022, 0.055), (0.0, yn + sign * 0.006, 0.018), mat, bev=0.008, parent=parent, idx=idx)
    return o

def wire_chain(name, pts, r, mat, parent, idx=2):
    for i in range(len(pts) - 1):
        if (Vector(pts[i + 1]) - Vector(pts[i])).length < 1e-4:
            continue
        rod(name + ('_%d' % i), pts[i], pts[i + 1], r, mat, parent, idx)

def build_A(H=2.12):
    root = new_root('draftA'); body = new_root('bodyA'); body.parent = root
    kraft = pmat('A_kraft', (124, 94, 62), rough=0.90, var=0.11, bump=0.22, scale=55)
    kraft2 = pmat('A_kraft2', (82, 62, 44), rough=0.92, var=0.11, bump=0.22, scale=55)
    steel = worn_steel('A_steel', (46, 46, 48), (112, 110, 104), metal=0.30, r0=0.55, r1=0.75, fres=0.14)
    wire = worn_steel('A_wire', (150, 148, 142), (196, 192, 184), metal=0.65, r0=0.38, r1=0.5, fres=0.10)
    red = col_mat('A_red', L3((190, 36, 34)), rough=0.5)
    cream_lbl = pmat('A_lbl', (214, 200, 168), rough=0.86, var=0.04, bump=0.08, scale=40)
    bar = col_mat('A_redact', L3((18, 16, 14)), rough=0.55)
    edge_m = pmat('A_edge', (198, 184, 152), rough=0.88, var=0.08, bump=0.16, scale=80)
    W = 2.00; lean = 0.08
    # back cover, hunched toward Noor, plus a blank label tab (no letters)
    sheet('A_back', W, H, kraft2, bendF(W, H, lean=lean, crumple=0.010, seed=1, side=0.04), nx=16, ny=26, thick=0.016, parent=body, loc=(0.0, 0.30, 0.0))
    tab = prism('A_tab', [(-0.20, 0), (0.20, 0), (0.15, 0.18), (-0.15, 0.18)], 0.016, kraft2, parent=body)
    tab.location = (-0.52, 0.30 - lean * H - 0.016, H - 0.01); tab.rotation_euler = (R(-6), 0, R(2))
    lbl = bevbox('A_label', (0.28, 0.004, 0.12), (0.0, -0.012, 0.07), cream_lbl, bev=0.004, parent=tab)
    # thin redaction bar — a solid bar, not letterforms
    bevbox('A_bar', (0.20, 0.003, 0.028), (0.0, -0.016, 0.075), bar, bev=0.003, parent=tab)

    # thick page STACK with irregular top edges (volume from edges, flat front face for a later card)
    N = 24; depth = 0.40; PH = 1.70; y_back = 0.22
    pgs = []
    for i in range(N):
        t = i / (N - 1)          # 0 = back, 1 = front
        col = (168 + 70 * t, 154 + 68 * t, 122 + 62 * t)
        m = pmat('A_pg%d' % i, col, rough=0.91, var=0.05, bump=0.16, scale=90)
        # irregular heights so the top is a stepped crown of edges; front page stays full and fairly flat
        if i == N - 1:
            h = PH; w = 1.74
            F = bendF(w, h, lean=lean * 0.55, crumple=0.003, seed=i)
        else:
            h = PH * (0.86 + 0.12 * DR.random() + 0.02 * math.sin(i * 1.7))
            w = 1.70 + DR.uniform(-0.05, 0.04)
            F = bendF(w, h, lean=lean * 0.55, crumple=0.004, seed=i * 3, dog=None)
        yy = y_back - t * depth
        o = sheet('A_page%d' % i, w, h, m, F, nx=10, ny=18, thick=depth / N * 0.95, parent=body,
                  loc=(DR.uniform(-0.012, 0.012) if i < N - 1 else 0.0, yy, 0.08),
                  rot=(R(DR.uniform(-0.4, 0.4)), 0, R(DR.uniform(-1.6, 1.6) if i < N - 1 else 0)))
        pgs.append((o, F, h, w, yy))

    # rebuild the front page as the staff-card face with a tight top-right curl; dog-ear the page just behind
    front_old, Ff_old, fh_old, fw_old, fy = pgs[-1]
    front_old.hide_render = True
    w1, h1 = 1.76, PH
    Ff = tight_curl(w1, h1, radius=0.11, curl_len=0.30, side=-1, lean=lean * 0.35, toward=-1.0)
    front = sheet('A_front', w1, h1, pmat('A_frontm', (236, 226, 200), rough=0.9, var=0.04, bump=0.16, scale=90),
                  Ff, nx=18, ny=26, thick=0.008, parent=body, loc=(0.0, fy - 0.006, 0.08))
    # crisp dog-ear on the sheet immediately behind the front (peeking at the top-right)
    behind, _, _, _, yb = pgs[-2]
    behind.hide_render = True
    w2, h2 = 1.72, PH * 0.98
    Fdog = bendF(w2, h2, lean=lean * 0.4, crumple=0.003, seed=21, dog=(-1, 0.22, 0.02))
    sheet('A_dog', w2, h2, pmat('A_dogm', (214, 202, 172), rough=0.9, var=0.04, bump=0.14, scale=90),
          Fdog, nx=14, ny=22, thick=0.007, parent=body, loc=(0.01, yb, 0.08))
    fw, fh = w1, h1

    # front cover: open like a real folder, ~65 degrees, kraft, slight curl at the free corner — not a wing
    Wc, Hc = 1.30, H * 0.97
    hinge = new_root('A_hinge'); hinge.parent = body
    hinge.location = (W * 0.50, fy - 0.01, 0.0)
    hinge.rotation_euler = (0, 0, R(float(os.environ.get('COV', 120))))
    FF = tight_curl(Wc, Hc, radius=0.09, curl_len=0.22, side=-1, lean=0.02, toward=-0.7)
    # right edge of the cover sits on the hinge (l24: key light is front-left, so its shade falls away from the card face)
    sheet('A_flap', Wc, Hc, kraft, FF, nx=16, ny=26, thick=0.016, parent=hinge, loc=(-Wc * 0.50, 0.0, 0.0))

    # binder clip "head": jaws bite the top of the stack, handles folded DOWN along the sides
    y_mid = (y_back + fy) * 0.5
    ctop = 0.08 + PH
    cl = new_root('A_clip'); cl.parent = body
    # origin at the bite, sitting on the page-stack top, slightly hunched with the folder
    cl.location = (0.0, y_mid, ctop)
    cl.rotation_euler = (R(6), 0, R(1.5))
    gap = (y_back - fy) * 0.95 + 0.04
    Wbot, Wtop, CH, bulge = 1.30, 0.62, 0.66, 0.15
    clip_shell('A_shell', steel, cl, Wbot=Wbot, Wtop=Wtop, H=CH, gap=gap, bulge=bulge, thick=0.022)
    def _hw(t):
        return 0.5 * (Wbot * (1.0 - t**1.15) + Wtop * t**1.15)
    def _yp(t, sign):
        return sign * (gap * 0.5 * (1.0 - t) + 0.012 * t + bulge * math.sin(math.pi * t) ** 1.15)
    # handles folded DOWN along each sloping side, flush to the shell — closed look, not loops, not arms
    for sg in (-1, 1):
        pts = []
        # down the front edge, starting below the fold so nothing reads as a horn
        # folded-down nickel handle legs lying on the clip's front face, top fold to jaw lip
        for t in (0.96, 0.75, 0.50, 0.25, 0.04):
            pts.append((sg * (_hw(t) * 0.70), _yp(t, -1) - 0.034, t * CH + 0.01))
        wire_chain('A_h%d' % (1 if sg > 0 else 0), pts, 0.030, wire, cl)
    # bar across the top fold joining the legs (the handle's crossbar, tucked at the fold)
    wire_chain('A_hbar', [(-_hw(0.96) * 0.70, _yp(0.96, -1) - 0.034, 0.96 * CH + 0.01), (_hw(0.96) * 0.70, _yp(0.96, -1) - 0.034, 0.96 * CH + 0.01)], 0.030, wire, cl)
    # red pen strike on the front face (colour/geometry only) — keep a clear card mount around it
    def sf(x, z):
        return Ff(x, z, x / fw, z / fh)
    ribbon('A_strike', sf, [(0.36, 0.30), (0.50, 0.24), (0.64, 0.17), (0.76, 0.12)], [0.024, 0.07, 0.065, 0.022], red, off=-0.014, parent=front)
    body.rotation_euler = (R(2.0), 0, R(-2))
    return root

# ---------------------------------------------------------------- B: revision column
def build_B(H=1.95, N=10):
    root = new_root('draftB'); body = new_root('bodyB'); body.parent = root
    red = col_mat('B_red', L3((176, 36, 34)), rough=0.5)
    W = 0.96; step = 0.17
    pages = []
    for k in range(N):        # k=0 front/palest ... N-1 back/darkest
        t = k/(N-1)
        c = (226 - 100*t, 214 - 112*t, 190 - 118*t)
        m = pmat('B_pg%d' % k, c, rough=0.9, var=0.07, bump=0.16, scale=55)
        h = H*(0.90 + 0.012*k + DR.uniform(-0.015, 0.015)); w = W*(1.0 + DR.uniform(-0.02, 0.03))
        dog = ((1 if k != 2 else -1), 0.26 + DR.uniform(0, 0.06), 0.010) if k in (1, 2, 4, 6) else None
        cut = None
        if k == 0: cut = lambda u, v: (u < -0.18 and v > 0.84 + 0.55*(u + 0.5) - 0.05*math.sin(u*55))
        if k == 3: cut = lambda u, v: (u > 0.10 and v > 0.80 + 0.30*(0.5 - u) - 0.05*math.sin(u*47))
        F = bendF(w, h, lean=0.045 + 0.006*k, peel=0.0 if k > 1 else 0.16, pv=0.8, side=0.16 + 0.02*(k % 3), crumple=0.010, seed=k*5 + 1, dog=dog, twist=(1 if k % 2 else -1))
        x = DR.uniform(-0.12, 0.12) + 0.07*math.sin(k*1.7); y = k*step
        o = sheet('B_page%d' % k, w, h, m, F, nx=14, ny=26, thick=0.010, cut=cut, parent=body, loc=(x, y, 0.0 + 0.0),
                  rot=(R(2 + 0.5*k), 0, R(DR.uniform(-5, 5)) + R(-2)))
        pages.append((o, F, x, y, h, w))
    # red strikes: bold bars across front pages (colour/geometry), a few pages struck out
    for k, pts, wd in ((0, [(-0.36, 1.30), (-0.12, 1.24), (0.18, 1.19), (0.40, 1.12)], [0.03, 0.09, 0.085, 0.03]),
                       (0, [(-0.38, 0.92), (-0.10, 0.88), (0.20, 0.81), (0.38, 0.77)], [0.03, 0.08, 0.08, 0.03]),
                       (2, [(-0.30, 1.52), (0.0, 1.44), (0.30, 1.43)], [0.03, 0.08, 0.03])):
        o, F, x, y, h, w = pages[k]
        def sf(X, Z, F=F, h=h, w=w):
            return F(X, Z, X/w, Z/h)
        ribbon('B_strike%d' % k, sf, pts, wd, red, off=-0.016, parent=o)
    # a slim torn-off scrap leaning at the base, as if it fell off
    body.rotation_euler = (R(1.0), 0, R(-2))
    return root

# ---------------------------------------------------------------- C: fastened ream
def build_C(H=1.80, W=1.22, D=0.78, NS=34):
    root = new_root('draftC'); lean_r = new_root('leanC'); lean_r.parent = root
    steel = worn_steel('C_steel', (106, 112, 120), (136, 142, 150)); coffee = col_mat('C_coffee', L3((58, 36, 22)), rough=0.3)
    mA = pmat('C_pA', (214, 204, 178), rough=0.9, var=0.07, bump=0.14, scale=60); mB = pmat('C_pB', (150, 136, 108), rough=0.9, var=0.07, bump=0.14, scale=60)
    mF = pmat('C_pF', (240, 232, 212), rough=0.9, var=0.05, bump=0.10, scale=60); mD = pmat('C_pD', (110, 98, 80), rough=0.9, var=0.07, bump=0.14, scale=60)
    dpt = D/NS
    for i in range(NS):
        w = W*(1 + DR.uniform(-0.014, 0.014)); h = H*(1 + DR.uniform(-0.014, 0.014))
        mm = mF if i == 0 else (mA if i % 3 == 1 else (mB if i % 3 == 2 else mD))
        sheet('C_s%d' % i, w, h, mm, bendF(w, h, crumple=0.003, seed=i), nx=2, ny=2, thick=dpt*0.92, parent=lean_r,
              loc=(DR.uniform(-0.014, 0.014), i*dpt, DR.uniform(-0.012, 0.012)))
    # front sheets lifting at the top right corner
    for k in range(4):
        w = W*0.98; h = H*(0.985 - 0.012*k)
        F = bendF(w, h, lean=0.01, peel=0.25 + 0.10*k, pv=0.78 - 0.02*k, side=0.12 + 0.07*k, crumple=0.006, seed=k*7, twist=1)
        lift_front = sheet('C_lift%d' % k, w, h, mF if k % 2 == 0 else mA, F, nx=14, ny=26, thick=0.008, parent=lean_r,
              loc=(0.015*k, -0.010 - k*0.020, 0.012), rot=(R(1 + 0.8*k), 0, R(-1.2*k))); lift_F = F; lift_w = w; lift_h = h
    # swipe sheets flared out to the right, hinged on the right edge
    for k in range(4):
        w = W*0.80; h = H*(0.90 - 0.06*k)
        F = bendF(w, h, lean=0.0, peel=0.5, pv=0.5, side=0.25, crumple=0.012, seed=k*11 + 3, twist=1)
        hg = new_root('C_hg%d' % k); hg.parent = lean_r; hg.location = (W/2 - 0.03, D*(0.30 + 0.16*k), 0.02); hg.rotation_euler = (0, 0, R(-14 - 17*k))
        sheet('C_flare%d' % k, w, h, mA if k % 2 == 0 else mB, F, nx=14, ny=26, thick=0.008, parent=hg, loc=(w/2, 0, 0), rot=(R(-1.5*k), 0, 0))
    # fastener spine down the left side: U channel, worn steel, with two prong tabs on the front
    sx = -W/2 - 0.02
    bevbox('C_spine', (0.05, D + 0.26, H*0.98), (sx - 0.03, D/2 - 0.04, H*0.49), steel, bev=0.01, parent=lean_r)
    bevbox('C_plateF', (0.30, 0.030, H*0.98), (sx + 0.11, -0.150, H*0.49), steel, bev=0.008, parent=lean_r)
    bevbox('C_plateB', (0.30, 0.030, H*0.98), (sx + 0.11, D + 0.07, H*0.49), steel, bev=0.008, parent=lean_r)
    for zf in (0.28, 0.68):
        for s in (-1, 1):
            bevbox('C_prong', (0.060, 0.016, 0.28), (sx + 0.11 + s*0.065, -0.178, H*zf), steel, rot=(0, R(s*26), 0), bev=0.005, parent=lean_r)
        bevbox('C_prongbar', (0.24, 0.020, 0.046), (sx + 0.11, -0.170, H*zf - 0.15), steel, bev=0.006, parent=lean_r)
    # coffee blot on the front sheet: irregular, lobed, with a run down the page
    FL = lift_front; Ffl = lift_F
    fz = lambda x, z: Ffl(x, z, x/lift_w, z/lift_h)
    pts = []; n = 19
    for i in range(n):
        a = i/n*6.283; r = (0.15 + 0.10*_nz(i*2.3, 1, 2)) * (1.55 if i % 6 == 2 else 1.0); pts.append((0.20 + math.cos(a)*r*1.75, 1.00 + math.sin(a)*r*1.0))
    polyflat('C_blot', pts, coffee, fz, y=-0.008, parent=lift_front)
    polyflat('C_run', [(0.25, 0.96), (0.32, 0.97), (0.305, 0.58), (0.28, 0.42), (0.255, 0.60)], coffee, fz, y=-0.008, parent=lift_front)
    for (bx, bz, s) in ((0.62, 0.80, 0.06), (-0.12, 1.18, 0.05), (0.50, 1.22, 0.04)):
        polyflat('C_spl', [(bx - s, bz), (bx, bz + s*1.3), (bx + s*1.4, bz + s*0.2), (bx + s*0.4, bz - s)], coffee, fz, y=-0.008, parent=lift_front)
    lean_r.rotation_euler = (R(8), R(0), R(-2.5))
    return root

BUILD_D = dict(A=build_A, B=build_B, C=build_C)

def clear_patch(cx, cy, rx, ry, keep_noor=None):
    """remove floor papers near a world point (elliptical in world axes along SCR_RZ)"""
    Rz = R(SCR_RZ); n = 0
    for o in list(sc.objects):
        if o.type != 'MESH' or not (o.name.startswith('sheet') or o.name.startswith('Icosphere')): continue
        dx, dy = o.location.x - cx, o.location.y - cy
        lx = math.cos(-Rz)*dx - math.sin(-Rz)*dy; ly = math.sin(-Rz)*dx + math.cos(-Rz)*dy
        if (lx/rx)**2 + (ly/ry)**2 < 1: bpy.data.objects.remove(o, do_unlink=True); n += 1
    return n

_P_ARENA_BASE = ROOMS6['R7_arena']
def _arena_with_draft():
    _P_ARENA_BASE()
    cc = os.environ.get('CONCEPT', '')
    if not cc: return
    dp = unproj(float(os.environ.get('DX', 640)), float(os.environ.get('DY', 380))); npos = unproj(640, float(os.environ.get('NY', 560)))
    print('cleared', clear_patch(dp.x, dp.y, 1.1, 0.8), clear_patch(npos.x, npos.y, 0.55, 0.45))
    r = BUILD_D[cc](); sS = float(os.environ.get('DS', {'A': 0.40, 'B': 0.48, 'C': 0.52}[cc])); r.scale = (sS, sS, sS); r.location = (dp.x, dp.y, 0.0); r.rotation_euler = (0, 0, R(SCR_RZ)); add_actor_objs(r)
    if not os.environ.get('NONOOR'): nr = place_noor(npos.x, npos.y, os.environ.get('NDIR', 'N'), 'idle', 10)
ROOMS6['R7_arena'] = _arena_with_draft
