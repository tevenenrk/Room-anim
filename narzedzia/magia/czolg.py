"""Czołg krasnoludków: pękaty, w duchu T-34. Bryły i wypiek farby (odpryski, kurz, śnieg) w Blenderze.
Wyjście: kadlub, wieza, lufa, wlaz, kolo, ogniwo – ruszają się osobno. Układ gry: y w górę, z do przodu, metry (w grze skala 0,6)."""
import bpy, bmesh, sys, math, os, numpy as np
from mathutils import Vector, Matrix
wyj, ROZ = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 2048
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; SC = C.scene; W = lambda x, y, z: Vector((x, -z, y)); G = {}
def obiekt(grupa, bm, bev=.012, seg=2, gladko=True, kat=30):
    me = bpy.data.meshes.new(grupa); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(grupa, me); SC.collection.objects.link(o)
    if bev: m = o.modifiers.new('b', 'BEVEL'); m.width = bev; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(kat); m.harden_normals = False
    C.view_layer.objects.active = o; o.select_set(True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    o.select_set(False); G.setdefault(grupa, []).append(o)
    for p in o.data.polygons: p.use_smooth = gladko
    return o
def otoczka(gr, P, **k): bm = bmesh.new(); [bm.verts.new(W(*p)) for p in P]; bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.dissolve_limit(bm, angle_limit=.02, verts=bm.verts, edges=bm.edges); return obiekt(gr, bm, **k)
def pudlo(gr, c, r, obr=(0, 0, 0), **k):
    M = Matrix.Rotation(obr[1], 3, 'Z') @ Matrix.Rotation(obr[0], 3, 'X') @ Matrix.Rotation(obr[2], 3, 'Y'); bm = bmesh.new()
    for a in (-1, 1):
        for b in (-1, 1):
            for d in (-1, 1): bm.verts.new(W(*c) + M @ W(a * r[0], b * r[1], d * r[2]))
    bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.dissolve_limit(bm, angle_limit=.02, verts=bm.verts, edges=bm.edges); return obiekt(gr, bm, **k)
def toczone(gr, a, b, prof, n=32, **k):
    """bryła obrotowa: oś a→b, prof: [(ułamek osi, promień)]"""
    a, b = W(*a), W(*b); d = (b - a); q = d.to_track_quat('Z', 'Y'); L = d.length; bm = bmesh.new(); R = []
    for t, r in prof: R.append([bm.verts.new(a + q @ Vector((r * math.cos(i / n * 2 * math.pi), r * math.sin(i / n * 2 * math.pi), t * L))) for i in range(n)])
    for u, v in zip(R, R[1:]): [bm.faces.new((u[i], u[(i + 1) % n], v[(i + 1) % n], v[i])) for i in range(n)]
    bm.faces.new(R[0]); bm.faces.new(R[-1]); return obiekt(gr, bm, **{'bev': .008, **k})
def petle(gr, P, **k):
    bm = bmesh.new(); R = [[bm.verts.new(W(*q)) for q in r] for r in P]; n = len(R[0])
    for u, v in zip(R, R[1:]): [bm.faces.new((u[i], u[(i + 1) % n], v[(i + 1) % n], v[i])) for i in range(n)]
    bm.faces.new(R[0]); bm.faces.new(R[-1]); return obiekt(gr, bm, **k)
def rura(gr, P, r, n=8):
    bm = bmesh.new(); P = [W(*p) for p in P]; R = []
    for i, p in enumerate(P): d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); q = d.to_track_quat('Z', 'Y'); R.append([bm.verts.new(p + q @ Vector((r * math.cos(j / n * 6.2832), r * math.sin(j / n * 6.2832), 0))) for j in range(n)])
    for u, v in zip(R, R[1:]): [bm.faces.new((u[i], u[(i + 1) % n], v[(i + 1) % n], v[i])) for i in range(n)]
    bm.faces.new(R[0]); bm.faces.new(R[-1]); return obiekt(gr, bm, bev=0)
K = 'kadlub'
# ---------- kadłub ----------
otoczka(K, [(s*.93, y, z) for s in (1, -1) for y, z in ((.40, 1.75), (.92, 2.42), (1.0, 2.42), (1.0, -2.25), (.44, -2.05), (.40, -1.7))], bev=.02)
otoczka(K, [(s*x, y, z) for s in (1, -1) for x, y, z in ((1.36, .98, 2.10), (1.36, .98, -2.30), (1.02, 1.62, 1.20), (1.02, 1.62, -1.95), (1.02, .98, 2.46))], bev=.025, seg=3)
toczone(K, (-.95, .97, 2.44), (.95, .97, 2.44), [(0, .05), (1, .05)], n=16)
for s in (1, -1):
    petle(K, [[(s*x, y + dy, z) for x, dy in ((.92, 0), (1.50, 0), (1.50, .03), (.92, .03))] for y, z in ((.72, 2.78), (.92, 2.70), (1.03, 2.50), (1.06, 2.2), (1.06, -2.2), (1.02, -2.45), (.88, -2.62))], bev=.006)
    for z in (1.2, 0, -1.2): pudlo(K, (s*1.505, 1.045, z), (.012, .035, .05), bev=.004)
    # zbiorniki, skrzynki, uchwyty
    toczone(K, (s*1.26, 1.30, -.95), (s*1.26, 1.30, -2.05), [(0, .165), (.02, .18), (.33, .18), (.335, .188), (.36, .188), (.365, .18), (.65, .18), (.655, .188), (.68, .188), (.685, .18), (.98, .18), (1, .165)], n=24, bev=0); toczone(K, (s*1.26, 1.47, -1.25), (s*1.26, 1.51, -1.25), [(0, .035), (1, .035)], n=12)
    rura(K, [(s*1.10, 1.50, .95), (s*1.13, 1.53, .90), (s*1.13, 1.53, .10), (s*1.10, 1.50, .05)], .013); toczone(K, (s*.62, 1.10, -2.18), (s*.62, 1.00, -2.52), [(0, .09), (.9, .085), (1, .078), (.95, .066), (.4, .064)], n=20, bev=0)
    for z in (2.33, ): pudlo(K, (s*.72, .74, z), (.035, .10, .06), bev=.012); toczone(K, (s*.76, .72, z+.05), (s*.68, .72, z+.05), [(0, .055), (1, .055)], n=14)
pudlo(K, (1.24, 1.20, .75), (.13, .12, .42), bev=.014); [pudlo(K, (1.24, 1.21, z), (.137, .11, .012), bev=.003) for z in (.45, 1.05)]
rura(K, [(-1.22, 1.10, 1.45), (-1.22, 1.10, -.2)], .028); pudlo(K, (-1.22, 1.10, 1.52), (.09, .018, .12), bev=.01); rura(K, [(-1.33, 1.13, .1), (-1.33, 1.13, 1.3)], .016)
# pochylona płyta przednia: właz kierowcy, kaem, reflektor, zapasowe ogniwa
n = Vector((0, 1.26, .64)).normalized(); P0 = lambda x, t, h=0: (x, .98 + t*.64 + h*n[1]*1, 2.46 - t*1.26 + h*n[2]); ob = (math.atan2(.64, 1.26), 0, 0)
pudlo(K, P0(-.36, .60, .03), (.28, .035, .24), ob, bev=.02, seg=3); pudlo(K, P0(-.36, .86, .07), (.24, .03, .03), ob, bev=.01); [pudlo(K, P0(-.36 + d, .82, .08), (.055, .035, .05), ob, bev=.012) for d in (-.13, .13)]
toczone(K, P0(.46, .56, -.05), P0(.46, .50, .16), [(0, .20), (.55, .19), (.85, .13), (1, .05)], n=24, bev=0); toczone(K, P0(.46, .52, .10), (.46, 1.37, 2.15), [(0, .028), (1, .022)], n=12)
toczone(K, (-1.0, 1.24, 1.82), (-1.0, 1.24, 1.98), [(0, .05), (.35, .10), (.95, .115), (1, .105), (.93, .095)], n=24, bev=0); toczone('szklo', (-1.0, 1.24, 1.94), (-1.0, 1.24, 1.972), [(0, .098), (.7, .09), (1, .05)], n=20, bev=0)
for x in (-.22, 0, .22): pudlo(K, (x, .80, 2.40), (.10, .13, .035), (-.12, 0, 0), bev=.015)
# płyta silnika
for i in range(7): pudlo(K, (0, 1.64, -1.10 - i*.075), (.52, .018, .018), (.5, 0, 0), bev=.003)
for s in (1, -1): pudlo(K, (s*.72, 1.635, -1.3), (.12, .02, .30), bev=.008)
toczone(K, (0, 1.61, -.02), (0, 1.67, -.02), [(0, .86), (1, .84)], n=48)
# śruby
for s in (1, -1):
    for i in range(9): z = 1.0 - i * .37; toczone(K, (s*1.045, 1.60, z), (s*1.075, 1.625, z), [(0, .018), (1, .015)], n=6, bev=0)
# ---------- wieża (obrót wokół x=0, z=0) ----------
w = 'wieza'; P = []
for y, sk, dz in ((1.66, .80, 0), (1.72, .92, 0), (1.90, 1.0, .02), (2.12, .97, .02), (2.30, .88, 0), (2.40, .74, -.02), (2.44, .50, -.03)):
    r = []
    for i in range(40):
        a = i / 40 * 2 * math.pi; c, s = math.sin(a), math.cos(a); e = .72; x = math.copysign(abs(c)**e, c) * .92; z = math.copysign(abs(s)**e, s) * (1.02 if s > 0 else 1.18); z -= .06; x *= 1 - .20 * max(0, z / 1.0) ** 2; r.append((x * sk, y, z * sk + dz))
    P.append(r)
petle(w, P, bev=0)
toczone(w, (.36, 2.36, -.28), (.36, 2.62, -.28), [(0, .36), (.78, .35), (.92, .33), (1, .30)], n=36, bev=0)
for i in range(6): a = i / 6 * 2 * math.pi + .3; pudlo(w, (.36 + math.sin(a)*.345, 2.52, -.28 + math.cos(a)*.345), (.075, .028, .012), (0, a, 0), bev=.004)
toczone(w, (.36, 2.615, -.28), (.36, 2.625, -.28), [(0, .255), (1, .25)], n=30, bev=0); toczone(w, (-.42, 2.40, -.10), (-.42, 2.47, -.10), [(0, .23), (.8, .23), (1, .20)], n=28, bev=0); pudlo(w, (-.42, 2.475, .12), (.10, .025, .03), bev=.008); toczone(w, (-.40, 2.40, -.72), (-.40, 2.50, -.72), [(0, .13), (.7, .15), (1, .10)], n=20, bev=0); toczone(w, (.0, 2.40, -.82), (.0, 2.50, -.82), [(0, .13), (.7, .15), (1, .10)], n=20, bev=0)
for s in (1, -1): rura(w, [(s*.95, 2.0, .28), (s*1.01, 2.0, .24), (s*1.01, 2.0, -.62), (s*.95, 2.0, -.66)], .014); pudlo(w, (s*.70, 2.33, .52), (.03, .05, .03), bev=.01)
rura(w, [(-.62, 2.36, -.55), (-.63, 2.6, -.57), (-.66, 3.25, -.66), (-.72, 3.85, -.80)], .007, 6); toczone(w, (-.62, 2.34, -.55), (-.62, 2.42, -.55), [(0, .035), (1, .022)], n=12)
pudlo(w, (0, 2.05, .93), (.40, .27, .10), bev=.06, seg=4)
# ---------- lufa (zawias y=2.05, z=0.95) ----------
l = 'lufa'; pudlo(l, (0, 2.05, 1.08), (.27, .22, .14), bev=.09, seg=5); toczone(l, (0, 2.05, 1.10), (0, 2.05, 3.05), [(0, .17), (.10, .165), (.16, .125), (.42, .118), (.43, .100), (.86, .088), (.865, .115), (.97, .118), (1, .108), (.985, .070), (.7, .068)], n=36, bev=0)
# ---------- właz wieży ----------
toczone('wlaz', (.36, 2.625, -.28), (.36, 2.665, -.28), [(0, .262), (.7, .262), (1, .235)], n=32, bev=0); rura('wlaz', [(.28, 2.66, -.22), (.28, 2.70, -.22), (.44, 2.70, -.22), (.44, 2.66, -.22)], .012); pudlo('wlaz', (.36, 2.645, -.55), (.09, .025, .03), bev=.008)
# ---------- koło nośne i ogniwo (środek w zerze) ----------
toczone('kolo', (-.17, 0, 0), (.17, 0, 0), [(0, .33), (0.02, .36), (.10, .40), (.40, .40), (.44, .34), (.56, .34), (.60, .40), (.90, .40), (.98, .36), (1, .33), (.95, .30), (.86, .16), (.95, .12), (1.02, .09), (1.05, .03)], n=40, bev=0)
for i in range(6): a = i / 6 * 2 * math.pi; toczone('kolo', (.135, math.sin(a)*.225, math.cos(a)*.225), (.160, math.sin(a)*.225, math.cos(a)*.225), [(0, .050), (1, .044)], n=14, bev=0); a += .5; toczone('kolo', (.17, math.sin(a)*.085, math.cos(a)*.085), (.19, math.sin(a)*.085, math.cos(a)*.085), [(0, .014), (1, .012)], n=6, bev=0)
pudlo('ogniwo', (0, 0, 0), (.245, .016, .070), bev=.008); pudlo('ogniwo', (0, -.024, .02), (.235, .012, .016), bev=.005); pudlo('ogniwo', (0, -.024, -.03), (.235, .012, .016), bev=.005); toczone('ogniwo', (-.25, 0, .078), (.25, 0, .078), [(0, .014), (1, .014)], n=8, bev=0); pudlo('ogniwo', (0, .055, 0), (.022, .055, .040), bev=.02)
# ---------- złączenie, UV i farba ----------
def polacz(g): bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in G[g]]; C.view_layer.objects.active = G[g][0]; bpy.ops.object.join() if len(G[g]) > 1 else None; o = C.view_layer.objects.active; o.name = o.data.name = g; return o
O = {g: polacz(g) for g in G}; PIV = dict(kadlub=(0, 0, 0), szklo=(0, 0, 0), wieza=(0, 1.66, 0), lufa=(0, 2.05, .95), wlaz=(.36, 2.64, -.56), kolo=(0, 0, 0), ogniwo=(0, 0, 0))
for i, (g, p) in enumerate((('kolo', (30, 0, 0)), ('ogniwo', (34, 0, 0)))): O[g].location = W(*p)
C.view_layer.update(); L = [O[g] for g in ('kadlub', 'wieza', 'lufa', 'wlaz', 'kolo', 'ogniwo')]; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in L]; C.view_layer.objects.active = L[0]
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=.002, area_weight=0, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0025, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
SC.render.engine = 'CYCLES'; SC.cycles.device = 'CPU'; SC.cycles.samples = 24; SC.cycles.use_denoising = False; m = bpy.data.materials.new('czolg'); m.use_nodes = True; N, LK = m.node_tree.nodes, m.node_tree.links; N.clear(); wy = N.new('ShaderNodeOutputMaterial')
def w_(t, **k):
    n_ = N.new(t); [setattr(n_, a, b) for a, b in k.items() if not a.startswith('i_')]
    for a, b in k.items():
        if a.startswith('i_'): s = n_.inputs[a[2:].replace('_', ' ')]; (LK.new(b, s) if hasattr(b, 'links') else setattr(s, 'default_value', b))
    return n_
geo = w_('ShaderNodeNewGeometry'); poz = geo.outputs['Position']; sep = w_('ShaderNodeSeparateXYZ', i_Vector=poz); wys = sep.outputs['Z']; nz = w_('ShaderNodeSeparateXYZ', i_Vector=geo.outputs['Normal']).outputs['Z']
szum = lambda sk, det=4: w_('ShaderNodeTexNoise', i_Vector=poz, i_Scale=sk, i_Detail=det).outputs[0]
def mr(x, a, b, c=0, d=1): return w_('ShaderNodeMapRange', i_Value=x, i_From_Min=a, i_From_Max=b, i_To_Min=c, i_To_Max=d).outputs[0]
def mm(op, a, b): n_ = w_('ShaderNodeMath', operation=op, use_clamp=True); [(LK.new(q, n_.inputs[i]) if hasattr(q, 'links') else setattr(n_.inputs[i], 'default_value', q)) for i, q in ((0, a), (1, b))]; return n_.outputs[0]
def mix(f, a, b):
    n_ = N.new('ShaderNodeMix'); n_.data_type = 'RGBA'; (LK.new(f, n_.inputs[0]) if hasattr(f, 'links') else setattr(n_.inputs[0], 'default_value', f))
    for i, q in ((6, a), (7, b)): LK.new(q, n_.inputs[i]) if hasattr(q, 'links') else setattr(n_.inputs[i], 'default_value', (*q, 1))
    return n_.outputs[2]
s1, s2, s3 = szum(2.2), szum(9, 6), szum(38, 3); ostre = mr(w_('ShaderNodeBevel', samples=6, i_Radius=.022).outputs[0], 0, 1) if False else mr(geo.outputs['Pointiness'], .515, .60)
kol = mix(mr(s1, .35, .7), (.052, .078, .024), (.082, .110, .036)); kol = mix(mm('MULTIPLY', mr(s2, .5, .72), .45), kol, (.105, .130, .055)); odp = mm('MULTIPLY', ostre, mr(s3, .40, .58)); plam = mm('MULTIPLY', mr(s2, .635, .66), mr(s3, .5, .56)); kol = mix(mm('MAXIMUM', odp, plam), kol, (.15, .145, .135)); kol = mix(mm('MULTIPLY', mr(s2, .60, .64), mr(s3, .52, .60)), kol, (.105, .040, .016))
kol = mix(mm('MULTIPLY', mr(wys, 1.25, .55), mr(s1, .25, .6)), kol, (.115, .088, .058))
nie = w_('ShaderNodeObjectInfo').outputs['Object Index']; stal = mix(mr(s2, .4, .65), (.070, .062, .055), (.115, .085, .060)); kol = mix(mr(nie, 1.5, 1.6), kol, stal); gum = mm('MULTIPLY', mr(nie, .5, .6), mm('SUBTRACT', 1, mr(nie, 1.5, 1.6))); prom = w_('ShaderNodeVectorMath', operation='LENGTH', i_Vector=w_('ShaderNodeVectorMath', operation='MULTIPLY').outputs[0]).outputs['Value']; prom.node.inputs[0].links[0].from_node.inputs[1].default_value = (0, 1, 1); LK.new(poz, prom.node.inputs[0].links[0].from_node.inputs[0]); kol = mix(mm('MULTIPLY', gum, mr(prom, .355, .36)), kol, (.018, .018, .019))
ao = w_('ShaderNodeAmbientOcclusion', samples=12, i_Distance=.45).outputs['AO']; sn = mm('MULTIPLY', mr(nz, .72, .93), mr(s2, .44, .52)); sn = mm('MULTIPLY', sn, mm('SUBTRACT', 1, mr(nie, .5, .6))); sn = mm('MULTIPLY', sn, mr(s1, .38, .55)); kol = mix(mm('MULTIPLY', sn, .93), kol, (.80, .84, .90))
aoK = w_('ShaderNodeVectorMath', operation='SCALE', i_Vector=kol); LK.new(mr(ao, 0, .85, .22, 1), aoK.inputs['Scale']); em = w_('ShaderNodeEmission', i_Color=aoK.outputs[0]); bu = w_('ShaderNodeBump', i_Strength=.35, i_Distance=.012); LK.new(mm('ADD', mm('MULTIPLY', s3, .25), mm('MULTIPLY', sn, .6)), bu.inputs['Height']); bs = w_('ShaderNodeBsdfDiffuse', i_Normal=bu.outputs[0])
O['kolo'].pass_index = 1; O['ogniwo'].pass_index = 2; im = {}
for o in L: o.data.materials.clear(); o.data.materials.append(m)
for n_, wezel, typ in (('kolor', em, 'EMIT'), ('norm', bs, 'NORMAL')):
    I = bpy.data.images.new(n_, ROZ, ROZ, float_buffer=typ == 'EMIT'); I.colorspace_settings.name = 'Non-Color'; t = w_('ShaderNodeTexImage', image=I); N.active = t; LK.new(wezel.outputs[0], wy.inputs[0]); bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in L]; C.view_layer.objects.active = L[0]
    # koło stoi 30 m obok, więc „promień” liczymy od jego środka
    SC.cycles.samples = 24 if typ == 'EMIT' else 4; bpy.ops.object.bake(type=typ, margin=6, use_clear=True); a = np.empty(ROZ * ROZ * 4, np.float32); I.pixels.foreach_get(a); im[n_] = a.reshape(ROZ, ROZ, 4)[::-1, :, :3]
print('wypieczone', im['kolor'].mean((0, 1)))
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from rzezba import Glb
g = Glb(); b8 = lambda x: (np.clip(x, 0, 1) * 255).round().astype(np.uint8); ka, kn = g.obraz(b8(im['kolor'] ** (1 / 2.2)), 'WEBP', 90), g.obraz(b8(im['norm']), 'JPEG', 88); mt = g.material(name='czolg', pbrMetallicRoughness=dict(baseColorTexture=dict(index=ka), metallicFactor=0, roughnessFactor=.62), normalTexture=dict(index=kn)); ms = g.material(name='szklo', pbrMetallicRoughness=dict(baseColorFactor=[1, .9, .65, 1], metallicFactor=0, roughnessFactor=.2))
for k, o in O.items():
    me = o.data; me.calc_loop_triangles(); T = np.array([t.loops for t in me.loop_triangles]); V = np.array([v.co for v in me.vertices]); lv = np.array([l.vertex_index for l in me.loops]); NN = np.array([c.vector for c in me.corner_normals]); uv = np.array([d.uv for d in me.uv_layers[0].data]) if me.uv_layers else np.zeros((len(lv), 2)); p = V[lv]; p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1) - np.array(PIV[k]); nn = np.stack([NN[:, 0], NN[:, 2], -NN[:, 1]], 1); uv = np.stack([uv[:, 0], 1 - uv[:, 1]], 1)
    kl = np.round(np.concatenate([p, nn * .2, uv], 1), 4); _, i, inv = np.unique(kl, axis=0, return_index=True, return_inverse=True); g.siatka(k, p[i], inv.reshape(-1)[T], ms if k == 'szklo' else mt, nn[i], uv[i]); g.j['nodes'][-1]['translation'] = list(PIV[k]); print(k, len(T), 'trójkątów')
g.zapisz(wyj)
