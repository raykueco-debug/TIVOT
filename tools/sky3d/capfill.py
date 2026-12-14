"""capfill.py — 拿掉 Hunyuan 長出的平板，把破洞補成圓頂（12-14，螢光蟲后尾端棕色平切面）
用法：capfill.py raw.glb out.glb --planez=z,容差 [--box=x0,y0,z0,x1,y1,z1] [--dome=0.35] [--dir=-1]
  平板面＝重心 |z−z0|<容差、法線朝 z（|nz|>0.9）、而且在 box 裡
  補洞：每個邊界環（≥12 邊）往 dir·z 方向鼓出 dome×環半徑 的圓頂（三圈同心環＋中心點）
  輸出仍是無色的 raw glb，顏色交給 bake.py 照常從四視圖投影
"""
import sys, os, argparse, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from bake import load_glb, face_normals
import json, struct

def save_raw(f, P, I):
    P = P.astype(np.float32); I = I.astype(np.uint32).ravel(); bl = [P.tobytes(), I.tobytes()]
    bin_ = bl[0] + bl[1]
    j = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0}],
         "meshes": [{"primitives": [{"attributes": {"POSITION": 0}, "indices": 1}]}],
         "buffers": [{"byteLength": len(bin_)}],
         "bufferViews": [{"buffer": 0, "byteOffset": 0, "byteLength": len(bl[0])}, {"buffer": 0, "byteOffset": len(bl[0]), "byteLength": len(bl[1])}],
         "accessors": [{"bufferView": 0, "componentType": 5126, "count": len(P) , "type": "VEC3", "min": P.min(0).tolist(), "max": P.max(0).tolist()},
                       {"bufferView": 1, "componentType": 5125, "count": len(I), "type": "SCALAR"}]}
    js = json.dumps(j).encode(); js += b' ' * ((-len(js)) % 4)
    open(f, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bin_), 0x004E4942) + bin_)

def loops(I):
    E = np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1)
    u, c = np.unique(E, axis=0, return_counts=True); B = u[c == 1]
    # 有向邊（照面的方向）才接得成環
    D = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); key = set(map(tuple, B))
    D = [tuple(e) for e in D if tuple(sorted(e)) in key]
    nxt = {}
    for a, b in D: nxt.setdefault(a, []).append(b)
    seen = set(); out = []
    for a, b in D:
        if (a, b) in seen: continue
        ring = [a]; cur = a; nb = b; ok = True
        while True:
            seen.add((cur, nb)); ring.append(nb); cur = nb
            cand = [x for x in nxt.get(cur, []) if (cur, x) not in seen]
            if not cand: break
            nb = cand[0]
            if nb == ring[0]: seen.add((cur, nb)); break
            if len(ring) > 20000: ok = False; break
        if ok and len(ring) > 2: out.append(ring)
    return out

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('raw'); ap.add_argument('out')
    ap.add_argument('--planez', required=True); ap.add_argument('--box', default='-9,-9,-9,9,9,9')
    ap.add_argument('--dome', type=float, default=0.35); ap.add_argument('--dir', type=float, default=-1); ap.add_argument('--minring', type=int, default=12)
    a = ap.parse_args()
    P, I = load_glb(a.raw); z0, tol = map(float, a.planez.split(',')); b = np.array([float(x) for x in a.box.split(',')])
    fn = face_normals(P, I); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12); C = P[I].mean(1)
    drop = (np.abs(C[:, 2] - z0) < tol) & (np.abs(fn[:, 2]) > 0.9) & np.all((C >= b[:3]) & (C <= b[3:]), 1)
    I = I[~drop]; print('plate faces dropped', drop.sum())
    R = loops(I); R.sort(key=len, reverse=True); print('boundary loops', [len(r) for r in R[:8]])
    P = list(P); newF = []
    for r in R:
        r = r[:-1] if r[-1] == r[0] else r
        if len(r) < a.minring: continue
        V = np.array([P[i] for i in r]); cen = V.mean(0); rad = np.linalg.norm(V[:, :2] - cen[:2], axis=1).mean()
        if not (np.abs(V[:, 2] - z0) < 0.12).mean() > 0.6: continue   # 只補平板那一圈
        prev = r
        for t in (0.75, 0.45, 0.18):                               # 往中心縮、往外鼓（圓頂）
            h = a.dir * a.dome * rad * np.sqrt(1 - t * t)
            ring = []
            for i in r:
                p = np.array(P[i]); q = cen + (p - cen) * t; q[2] = cen[2] + (p[2] - cen[2]) * t + h; P.append(q); ring.append(len(P) - 1)
            n = len(r)
            for k in range(n):
                a0, a1, b0, b1 = prev[k], prev[(k + 1) % n], ring[k], ring[(k + 1) % n]
                newF += [[a1, a0, b0], [a1, b0, b1]]
            prev = ring
        P.append(cen + np.array([0, 0, a.dir * a.dome * rad])); c = len(P) - 1; n = len(r)
        for k in range(n): newF.append([prev[(k + 1) % n], prev[k], c])
        print('capped ring', len(r), 'rad', round(rad, 3), 'center', cen.round(3))
    P = np.array(P); I = np.concatenate([I, np.array(newF, np.int64).reshape(-1, 3)])
    save_raw(a.out, P, I); print('saved', a.out, len(P), 'v', len(I), 'f')

if __name__ == '__main__':
    main()
