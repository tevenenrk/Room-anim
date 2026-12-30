# Poligon, krok 3: światło ulicy liczone w Cyclesie dla każdego wierzchołka (niebo z odbiciami, latarnie i witryny, słońce odbite o trzech stałych porach).
# blender-python swiatlo.py <roboczy.npz> <wynik.npz> [próbek] [części, np. niebo,lampy,0,1,2]
import sys, math, time, numpy as np, bpy
sys.path.insert(0, __file__.rsplit('/', 1)[0]); import uklad as U
WE, WY = sys.argv[1:3]; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 384; CO = sys.argv[4].split(',') if len(sys.argv) > 4 else ['niebo', 'lampy', *'012']
GODZ = [8, 13, 18.67]      # rano, południe, wieczór (noc: niebo i latarnie)
PORY = [(5.0, (.86, .10, -.50)), (6.2, (.93, .13, -.34)), (8.5, (.80, .46, .10)), (12.5, (.22, .80, .56)), (16.5, (-.74, .50, .44)), (19.8, (-.93, .19, .16))]
def slonce(h): i = max(j for j in range(len(PORY) - 1) if PORY[j][0] <= h); (a, p), (b, q) = PORY[i], PORY[i + 1]; t = (h - a) / (b - a); v = np.array(p) * (1 - t) + np.array(q) * t; return v / np.linalg.norm(v)
D = np.load(WE); P, N, m, k, q, T = (D[x] for x in ('P', 'N', 'm', 'k', 'q', 'T')); B = lambda a: np.column_stack([a[:, 0], -a[:, 2], a[:, 1]]); n = len(P)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SPP; sc.cycles.use_adaptive_sampling = False; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 5; sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False; sc.cycles.sample_clamp_indirect = 0; sc.render.threads_mode = 'FIXED'; sc.render.threads = 4
def siatka(nazwa, V, F, mats, mi=None):
    me = bpy.data.meshes.new(nazwa); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); s = F.shape[1]; me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, s, dtype=np.int32)); me.update(calc_edges=True)
    for a in mats: me.materials.append(a)
    if mi is not None: me.polygons.foreach_set('material_index', mi.astype(np.int32))
    o = bpy.data.objects.new(nazwa, me); sc.collection.objects.link(o); return o
def material(nazwa, kolor=None, swiec=0):
    a = bpy.data.materials.new(nazwa); a.use_nodes = True; t = a.node_tree; t.nodes.clear(); w = t.nodes.new('ShaderNodeOutputMaterial'); d = t.nodes.new('ShaderNodeBsdfDiffuse'); t.links.new(d.outputs[0], w.inputs[0])
    if kolor: d.inputs[0].default_value = (*kolor, 1)
    else: v = t.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'kol'; t.links.new(v.outputs[0], d.inputs[0])
    if swiec: e = t.nodes.new('ShaderNodeEmission'); e.name = 'E'; e.inputs[0].default_value = (1, 1, 1, 1); e.inputs[1].default_value = 0; s = t.nodes.new('ShaderNodeAddShader'); t.links.new(d.outputs[0], s.inputs[0]); t.links.new(e.outputs[0], s.inputs[1]); t.links.new(s.outputs[0], w.inputs[0])
    return a
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
szyba = m == 20; wit = szyba & (k[:, 3] == 1); kol = lin(k[:, :3] / 255.) * .92; kol[szyba] = .05; mS, mW, mG = material('mur'), material('witryna', (.05, .05, .05), 1), material('grunt', (.17, .19, .12))
o = siatka('ulica', B(P), T, [mS, mW], wit[T[:, 0]].astype(int)); ca = o.data.color_attributes.new('kol', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.column_stack([kol, np.ones(n)]).astype(np.float32).ravel())
siatka('grunt', np.array([[-400, -400, -.104], [400, -400, -.104], [400, 400, -.104], [-400, 400, -.104]]), np.array([[0, 1, 2, 3]]), [mG])
# sondy: jeden mały kwadrat na wierzchołek, jeden piksel obrazka
W = math.ceil(math.sqrt(n)); nb, qb = B(N), B(q); t1 = np.cross(nb, np.where(np.abs(nb[:, 2:3]) < .9, [[0, 0, 1.]], [[1., 0, 0]])); t1 /= np.linalg.norm(t1, axis=1)[:, None]; t2 = np.cross(nb, t1); r = .0008; C = np.stack([qb - t1 * r - t2 * r, qb + t1 * r - t2 * r, qb + t1 * r + t2 * r, qb - t1 * r + t2 * r], 1).reshape(-1, 3)
s = siatka('sondy', C, np.arange(4 * n).reshape(-1, 4), []); ix, iy = np.arange(n) % W, np.arange(n) // W; uv = np.stack([np.stack([ix + a, iy + b], 1) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))], 1).reshape(-1, 2) / W; s.data.uv_layers.new(name='UV').data.foreach_set('uv', uv.astype(np.float32).ravel()); s.visible_diffuse = s.visible_shadow = s.visible_glossy = False
im = bpy.data.images.new('w', W, W, float_buffer=True, is_data=True); ms = material('sonda', (.5, .5, .5)); tx = ms.node_tree.nodes.new('ShaderNodeTexImage'); tx.image = im; ms.node_tree.nodes.active = tx; s.data.materials.append(ms)
sw = bpy.data.worlds.new('w'); sc.world = sw; sw.use_nodes = True; tlo = next(x for x in sw.node_tree.nodes if x.type == 'BACKGROUND'); tlo.inputs[0].default_value = (1, 1, 1, 1); tlo.inputs[1].default_value = 0
L = bpy.data.lights.new('s', 'SUN'); L.angle = math.radians(1); L.energy = 0; so = bpy.data.objects.new('s', L); sc.collection.objects.link(so); LA = []
for x in np.arange(-58, 60, 23.0):
    for lx, lz in ((x, U.ZN - U.W2 - U.PARK + .55), (x + 11.5, U.ZN + U.W2 + U.PARK - .55)): l = bpy.data.lights.new('l', 'SPOT'); l.shadow_soft_size = .12; l.spot_size = math.radians(150); l.spot_blend = .6; l.energy = 0; a = bpy.data.objects.new('l', l); a.location = (lx, -lz, 5.4); sc.collection.objects.link(a); LA.append(l)
bpy.context.view_layer.objects.active = s; s.select_set(True); W_ = {}
def licz(nazwa, posr):
    t = time.time(); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'INDIRECT'} if posr else {'DIRECT', 'INDIRECT'}, margin=0, use_clear=True); a = np.empty(W * W * 4, np.float32); im.pixels.foreach_get(a); W_[nazwa] = a.reshape(-1, 4)[:n, :3].copy(); print(nazwa, round(time.time() - t), 's', W_[nazwa].mean(0), flush=True); np.savez(WY, **W_)
if 'niebo' in CO: tlo.inputs[1].default_value = 1; licz('niebo', False); tlo.inputs[1].default_value = 0
if 'lampy' in CO:
    for l in LA: l.energy = 300
    mW.node_tree.nodes['E'].inputs[1].default_value = 1.2; licz('lampy', False); mW.node_tree.nodes['E'].inputs[1].default_value = 0
    for l in LA: l.energy = 0
from mathutils import Vector
for i in range(len(GODZ)):
    if str(i) in CO: v = slonce(GODZ[i]); so.rotation_euler = Vector((v[0], -v[2], v[1])).to_track_quat('Z', 'Y').to_euler(); L.energy = math.pi; licz(f's{i}', True)
