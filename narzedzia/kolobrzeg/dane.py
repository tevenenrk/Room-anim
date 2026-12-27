# Makieta Kołobrzegu, krok 1: teren, zieleń i budynki z połączonych źródeł. python dane.py <katalog z danymi>
# Wynik dla każdego arkusza a0–a3: urzad.npz (T teren, N wysokość zieleni, V zieloność co 0,5 m) i wspólny bud.pkl (obrys, wysokość, piętra, dach).
import sys, os, math, pickle, collections, numpy as np, shapely
from shapely.strtree import STRtree; from PIL import Image, ImageDraw; from scipy.ndimage import gaussian_filter, distance_transform_edt, zoom
import zrodla as Z; from zrodla import AR, D
X0, Z0, X1, Z1 = AR.CALOSC.bounds; M = 40; X0 -= M; Z0 -= M; X1 += M; Z1 += M; OB = shapely.box(X0, Z0, X1, Z1); U = shapely.union_all
def maska(G, r):      # raster co 1/r m
    im = Image.new('L', (int((X1 - X0) * r), int((Z1 - Z0) * r))); dr = ImageDraw.Draw(im); f = lambda q: [((x - X0) * r - .5, (z - Z0) * r - .5) for x, z in q.coords]
    for g in G:
        for p in shapely.get_parts(g):
            if p.geom_type == 'Polygon' and not p.is_empty: dr.polygon(f(p.exterior), fill=255); [dr.polygon(f(i), fill=0) for i in p.interiors]
    return np.asarray(im) > 0
# --- woda i teren (co 1 m); pod wodą przy nabrzeżu wysokość najbliższego lądu, przy plaży poziom morza
wat = [r for r in Z.warstwa('water', OB) if r['g'].geom_type.endswith('Polygon') and r['class'] not in ('swimming_pool', 'bay')]; morze = U([r['g'] for r in wat if r['class'] == 'ocean']).intersection(OB); rzeki = U([r['g'].intersection(OB) for r in wat if r['class'] in ('river', 'canal', 'water')]).difference(morze); staw = U([r['g'].intersection(OB) for r in wat if r['class'] not in ('ocean', 'river', 'canal', 'water')])
plaza = U([r['g'].intersection(OB) for r in Z.warstwa('land', OB) if r['class'] in ('beach', 'sand') and r['g'].geom_type.endswith('Polygon')])
g1 = np.mgrid[Z0 + .5:Z1, X0 + .5:X1]; T = Z.teren16(g1[1].ravel(), g1[0].ravel()).reshape(g1[0].shape).astype(np.float32); print('teren n.p.m.', np.percentile(T, [0, 5, 50, 95, 100]).round(2)); falo = U([r['g'] for r in Z.warstwa('infrastructure', OB) if r['class'] == 'breakwater' and 'Polygon' in r['g'].geom_type]); mm, mr, mp = maska([morze.union(falo)], 1), maska([rzeki.difference(falo)], 1), maska([plaza.buffer(3)], 1); W = mm | mr
T = np.where(W, T, np.maximum(T, np.where(mp, .05, .7))); _, (jj, ii) = distance_transform_edt(W, return_indices=True); odl = distance_transform_edt(W); lad = T[jj, ii]; przyp = mp[jj, ii] | mm & (odl > 60); T = np.where(W, np.where(przyp, -.15, np.maximum(lad, .9)), T); T += AR.JEZ
# --- budynki: obrysy z mapy; wysokość z mapy, z liczby pięter albo z atlasu
B = [r for r in Z.warstwa('building', OB) if not r['is_underground']]; G = Z.gba(); GT = STRtree([g for g, _ in G]); cz = collections.defaultdict(list); OUT = []; stat = collections.Counter()
for r in Z.warstwa('building_part', OB): cz[r['building_id']].append(r)
for r in B:
    for p in shapely.get_parts(r['g']):
        if p.geom_type != 'Polygon' or p.area < 6: continue
        kl, fl, h, a = r['class'], r['num_floors'], r['height'], p.area; hits = GT.query(p, 'intersects'); w = [(p.intersection(G[k][0].buffer(0)).area, G[k][1]) for k in hits]; s = sum(q[0] for q in w); atl = sum(q[0] * q[1] for q in w) / s if s > .3 * a else None
        c = [dict(g=q['g'], h=q['height'], y0=q['min_height'] or 0, fl=q['num_floors'], dach=q['roof_shape'], hd=q['roof_height']) for q in cz.get(r['id'], []) if q['g'].geom_type == 'Polygon']
        if fl is None and c: fl = max([q['fl'] or 0 for q in c]) or None
        zr = 'mapa' if h else 'pietra' if fl else 'atlas' if atl and atl > 2.5 else 'domysl'
        if h and fl and fl > 1 and h < fl * 2.3: h, zr = None, 'pietra'
        OUT.append(dict(p=p, id=r['id'], n=Z.nazwa(r), kl=kl, pod=r['subtype'], fl=fl, h=h, atlas=atl, dach=r['roof_shape'], hd=r['roof_height'], kolD=r['roof_color'], cz=c, zr=zr)); stat[zr] += 1
print('budynki', len(OUT), dict(stat)); pickle.dump(OUT, open(f'{D}/bud.pkl', 'wb')); pickle.dump(dict(morze=morze, rzeki=rzeki, staw=staw, plaza=plaza), open(f'{D}/woda.pkl', 'wb'))
# pod budynkami i w wykopach garaży teren z sąsiedztwa, żeby domy nie stały w dziurach
from scipy.ndimage import grey_closing
bw = maska([b['p'].buffer(1.5) for b in OUT], 1) & ~W; _, (jj, ii) = distance_transform_edt(bw, return_indices=True); T = np.where(bw, gaussian_filter(T[jj, ii], 2), T); zam = grey_closing(gaussian_filter(T, 1), 31); T = np.where((zam - T > .9) & (distance_transform_edt(~W) > 22), zam, T).astype(np.float32); np.save(f'{D}/T1.npy', T); np.save(f'{D}/T1o.npy', [X0, Z0])
# --- zieleń: korony bez budynków; plamy iglaste głównie w lesie na wydmie
bm = maska([b['p'].buffer(1.2) for b in OUT if b['kl'] not in ('greenhouse',)], 2); g2 = np.mgrid[Z0 + .25:Z1:.5, X0 + .25:X1:.5]; N = np.zeros(g2[0].shape, np.float32)
for j in range(0, N.shape[0], 1000): q = g2[:, j:j + 1000]; N[j:j + 1000] = Z.korony(q[1].ravel(), q[0].ravel()).reshape(q[0].shape)
W2 = np.kron(W, np.ones((2, 2), bool)); N[bm | W2] = 0; print('korony', (N > 3).mean().round(3), N.max()); rng = np.random.default_rng(7); sz = zoom(gaussian_filter(rng.standard_normal((N.shape[0] // 10 + 1, N.shape[1] // 10 + 1)), 2.0), 10, order=1)[:N.shape[0], :N.shape[1]]; sz /= sz.std()
las = maska([r['g'] for r in Z.warstwa('land', OB) if r['class'] in ('forest', 'wood') and r['g'].geom_type.endswith('Polygon')], 2); V = np.where(las & (sz > .25) | (sz > 1.75), 36, 14).astype(np.int8); T2 = zoom(T, 2, order=1, grid_mode=True, mode='nearest')
for i, (ax, az) in enumerate(AR.SRODKI):
    os.makedirs(f'{D}/a{i}', exist_ok=True); a, b = int((ax - AR.SX / 2 - X0) * 2), int((az - AR.SZ / 2 - Z0) * 2); q = np.s_[b:b + AR.SZ * 2, a:a + AR.SX * 2]; np.savez_compressed(f'{D}/a{i}/urzad.npz', T=T2[q].astype(np.float32), N=N[q], V=V[q]); print(i, T2[q].shape)
Image.fromarray(np.clip((T2[::2, ::2] - 13) * 16, 0, 255).astype(np.uint8)).save(f'{D}/pl/T.png'); Image.fromarray(np.clip(N[::2, ::2] * 10, 0, 255).astype(np.uint8)).save(f'{D}/pl/N.png')
