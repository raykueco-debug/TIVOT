"""bake.py 之後的收尾：把輸出 glb 裡的小碎塊丟掉（減面後才斷開的平板殘渣、細桿）。
用法：python tools/sky3d/dropbits.py <mon3d.glb> [比例=0.03]   原地覆寫
bake 的 --keep 是在減面「之前」算連通塊，殘渣那時還連著平板／身體，要減面後才斷開，所以另外收一次。
⚠ drg3d.js 拿模型外框對進圖集格子 —— 殘渣撐大外框會讓貼圖整個偏掉，所以這一步不能省。"""
import sys, os, json, struct
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from bake import save_glb, components

def load(p):
    b = open(p, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); bn = b[20 + jl + 8:]
    def acc(i, dt, n):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0)
        return np.frombuffer(bn, dt, a['count'] * n, o).reshape(a['count'], n) if n > 1 else np.frombuffer(bn, dt, a['count'], o)
    return acc(0, np.float32, 3), acc(1, np.float32, 3), acc(2, np.uint8, 4), acc(3, np.uint16, 1).reshape(-1, 3).astype(np.int64)

f = sys.argv[1]; frac = float(sys.argv[2]) if len(sys.argv) > 2 else 0.03
P, N, C, I = load(f)
comp = components(len(P), I)
fc = comp[I[:, 0]]; ids, cnt = np.unique(fc, return_counts=True)
keep = ids[cnt >= cnt.max() * frac]; I = I[np.isin(fc, keep)]
used = np.unique(I); remap = -np.ones(len(P), np.int64); remap[used] = np.arange(len(used))
save_glb(f, P[used], N[used], C[used], remap[I])
print(os.path.basename(os.path.dirname(f)), os.path.basename(f), 'components', len(ids), '->', len(keep), 'faces', len(I))
