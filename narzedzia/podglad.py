"""Szybki podgląd bryły w Blenderze (Cycles)."""
import bpy, numpy as np
from mathutils import Vector
def scena(px=(900, 620), probki=24):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = probki; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = px; s.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .65, .8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 4; l.angle = .03; o = bpy.data.objects.new('s', l); o.rotation_euler = (.75, .25, .6); s.collection.objects.link(o); return s
Z = lambda V: np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)      # y w górę -> z w górę
def siatka_bl(s, n, V, F, kol, gladko=True):
    m = bpy.data.meshes.new(n); m.from_pydata(Z(np.asarray(V)).tolist(), [], np.asarray(F).tolist()); m.shade_smooth() if gladko else None; o = bpy.data.objects.new(n, m); s.collection.objects.link(o)
    a = bpy.data.materials.new(n); a.use_nodes = True; p = a.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (*kol, 1); p.inputs['Roughness'].default_value = .6; m.materials.append(a); return o
def kamera(s, oko, cel, mm):
    c = bpy.data.cameras.new('k'); c.lens = mm; o = bpy.data.objects.new('k', c); s.collection.objects.link(o); z = lambda v: Vector((v[0], -v[2], v[1])); o.location = z(oko); o.rotation_euler = (z(cel) - z(oko)).to_track_quat('-Z', 'Y').to_euler(); s.camera = o
def podglad(plik, czesci, widoki, px=(900, 620)):
    from PIL import Image
    s = scena(px); [siatka_bl(s, f'c{i}', *c) for i, c in enumerate(czesci)]; L = []
    siatka_bl(s, 'ziemia', np.array([[-30, 0, -30], [30, 0, -30], [30, 0, 30], [-30, 0, 30]]), np.array([[0, 3, 2], [0, 2, 1]]), (.3, .3, .28), False)
    for i, w in enumerate(widoki): kamera(s, **w); s.render.filepath = f'{plik}_{i}.png'; bpy.ops.render.render(write_still=True); L.append(Image.open(s.render.filepath).convert('RGB'))
    k = 2; W, Hh = px; im = Image.new('RGB', (W * k, Hh * ((len(L) + 1) // 2))); [im.paste(x, ((i % k) * W, (i // k) * Hh)) for i, x in enumerate(L)]; im.save(plik + '.png')
