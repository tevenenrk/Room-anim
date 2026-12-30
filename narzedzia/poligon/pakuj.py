# Poligon, krok 5: geometria ulicy i policzone światło w jednym pliku ulica.bin.gz (32 bajty na wierzchołek).
# python pakuj.py <roboczy.npz> <swiatlo.npz> <assets/poligon>
import sys, os, json, gzip, numpy as np, uklad as U; from scipy.spatial import cKDTree
G, L = np.load(sys.argv[1]), np.load(sys.argv[2]); P, N, m, u, k, T, q = (G[x] for x in ('P', 'N', 'm', 'u', 'k', 'T', 'q')); n = len(P); wz = np.array([.2126, .7152, .0722])
niebo = L['niebo'] @ wz; lampy = (L['lampy'] @ wz) if 'lampy' in L else np.zeros(n); S = [(L[f's{i}'] @ wz) if f's{i}' in L else (L['s2'] @ wz) for i in range(6)]; suma = sum(L[f's{i}'] for i in range(6) if f's{i}' in L) + 1e-4; tint = suma / (suma @ wz)[:, None]
# punkty schowane w innych bryłach są czarne: biorą światło od najbliższych odsłoniętych o tej samej normalnej
D = np.column_stack([niebo, lampy, *S, tint]); zle = (niebo < .004) & (sum(S) < .004); F = np.column_stack([q, N * 1.5]); d, i = cKDTree(F[~zle]).query(F[zle], 6); w = 1 / (d + .02); D[zle] = (D[~zle][i] * w[..., None]).sum(1) / w.sum(1)[:, None]; print('zasłonięte', int(zle.sum()))
# małe trójkąty, których nie widać z żadnej strony, odpadają (duże mogą wystawać środkiem, więc zostają)
pol = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) / 2; T = T[~(zle[T].all(1) & (pol < .012))]; print('widoczne trójkąty', len(T))
# łagodne wygładzenie szumu między sąsiadami w tej samej płaszczyźnie
d, i = cKDTree(np.column_stack([q, N * 4])).query(np.column_stack([q, N * 4]), 5, workers=4); w = np.exp(-(d / .12) ** 2); w[:, 0] = 1; D = (D[i] * w[..., None]).sum(1) / w.sum(1)[:, None]
sk = [1.25, max(.05, float(np.quantile(D[:, 1], .998))), *[max(.02, float(np.quantile(D[:, 2 + i], .999))) for i in range(6)]]; E = np.round(np.sqrt(np.clip(D[:, :8] / sk, 0, 1)) * 255).astype(np.uint8); ti = np.round(np.clip(D[:, 8:] / 2, 0, 1) * 255).astype(np.uint8)
B = np.zeros(n, np.dtype([('p', '<i2', 4), ('n', 'i1', 4), ('u', '<i2', 2), ('k', 'u1', 4), ('a', 'u1', 4), ('b', 'u1', 4), ('c', 'u1', 4)])); B['p'][:, :3] = np.round(P * 400); B['n'][:, :3] = np.round(N * 127); B['n'][:, 3] = m; B['u'] = np.round(u * 200); B['k'] = k; B['a'] = np.column_stack([E[:, 0], E[:, 1], ti[:, 0], ti[:, 2]]); B['b'] = E[:, 2:6]; B['c'][:, :2] = E[:, 6:8]
# kolejność trójkątów: dom po domu, w każdym najpierw główne, potem drobne; na końcu nawierzchnia
domy = int(G['domy']); t0 = T[:, 0]; pole = np.linalg.norm(np.cross(P[T[:, 1]] - P[t0], P[T[:, 2]] - P[t0]), axis=1) / 2; dr = np.isin(m[t0], (5, 13)) | (pole < .003) & (m[t0] != 20); c = P[T].mean(1); nr = np.full(len(T), len(U.D)); nal = t0 < domy; od = np.stack([np.maximum(d['x'][0] - c[:, 0], c[:, 0] - d['x'][1]) + (0 if d['r'] == 'N' else 0) + np.where((c[:, 2] < U.ZN) == (d['r'] == 'N'), 0, 1e3) for d in U.D]); nr[nal] = od.argmin(0)[nal]; dr &= nal; nr[nal & (c[:, 2] > U.FS + U.GL + 1.5)] = 0; plac = nal & (c[:, 2] > U.FS + U.GL + 1.5); dr &= ~plac
kl = np.where(plac, -1, nr * 2 + dr); o = np.argsort(kl, kind='stable'); T, kl = T[o], kl[o]; CZ = []; uz = np.unique(T); no = np.zeros(n, np.int64); no[uz] = np.arange(len(uz)); P = P[uz]; B = B[uz]; T = no[T]; n = len(uz)
for i in range(-1, len(U.D) * 2 + 1):
    w = np.nonzero(kl == i)[0]
    if len(w): a = P[T[w].ravel()]; CZ.append([i, int(w[0] * 3), len(w) * 3, *[round(float(v), 2) for v in (*a.min(0), *a.max(0))]])
nagl = json.dumps(dict(n=n, i=int(T.size), sk=[round(x, 4) for x in sk], cz=CZ, h=[7, 9.5, 12.5, 15, 17.5, 19.5], d=[[*d['x'], 0 if d['r'] == 'N' else 1, round(U.wysG(d), 2), *d['k'], d['n'], d['p'], d['h'], d['prz']] for d in U.D], fn=U.FN, fs=U.FS), separators=(',', ':')).encode(); nagl += b' ' * (-(len(nagl) + 4) % 4)
# kolumnami i jako różnice między sąsiadami: po spakowaniu ponad dwa razy mniejsze
kol = lambda a, r: np.diff(a, prepend=a[:1] * 0).astype(r)
W16 = np.concatenate([kol(B['p'][:, i].astype(np.int64), '<i2') for i in range(3)] + [kol(B['u'][:, i].astype(np.int64), '<i2') for i in range(2)]).view(np.uint8).reshape(-1, 2); W8 = np.concatenate([kol(B[f][:, i].astype(np.int64), np.uint8) for f in ('n', 'k', 'a', 'b') for i in range(4)] + [kol(B['c'][:, i].astype(np.int64), np.uint8) for i in range(2)]); dI = np.diff(T.ravel().astype(np.int64), prepend=0); dI = np.where(dI < 0, -2 * dI - 1, 2 * dI).astype('<u4').view(np.uint8).reshape(-1, 4)
b = np.uint32(len(nagl)).tobytes() + nagl + W16[:, 0].tobytes() + W16[:, 1].tobytes() + W8.tobytes() + b''.join(dI[:, i].tobytes() for i in range(4)); f = f'{sys.argv[3]}/ulica.bin.gz'; gzip.GzipFile(f, 'wb', 9, mtime=0).write(b); print(n, 'wierzchołków', len(T), 'trójkątów', round(len(b) / 1e6, 1), 'MB', round(os.path.getsize(f) / 1e6, 2), 'MB po spakowaniu; skale', sk)
