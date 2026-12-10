# -*- coding: utf-8 -*-
"""地下古城用的低面數模型（ver -3411，Ray：「抓 Poly Haven 的岩石、模型太利 降面數 解析度與色調與背景統一」）

輸入兩種：
  · 岩石：Poly Haven 的 glTF（CC0），--rocks <下載目錄>（每顆一個子資料夾，裡面一份 *_1k.gltf＋.bin＋diff 貼圖）
  · 遺跡：flight/models/ruins/ruins.gltf（Quaternius Ultimate Modular Ruins，CC0）
輸出：flight/models/ucrocks/ucrocks.gltf＋.bin（＝飛行頁 glLoadGltf 吃的那種：每件一個 node、純色材質、POSITION／NORMAL／索引）

做三件事（照 Ray 那三個要求）：
  1. 降面數：pyfqmr 二次誤差簡化 —— 岩石 ~260 面、遺跡件照原面數的一半以下
  2. 不要那麼「利」：頂點焊起來、法線取平均（硬邊變圓）—— 跟洞壁的高度圖一樣是軟的
  3. 色調：岩石取貼圖的平均色，再往洞裡砂岩那一色拉（飛行頁另外疊斑駁與壓暗）

需要 numpy＋pyfqmr（不進系統那一份 python）：
  python -m venv <venv> && <venv>/Scripts/python -m pip install numpy pyfqmr
  <venv>/Scripts/python flight/build_uc_models.py --rocks <Poly Haven 下載目錄>
"""
import argparse, glob, json, os, struct
import numpy as np
import pyfqmr

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'models', 'ucrocks')
SAND = np.array([0.66, 0.53, 0.36])            # 洞壁的砂岩（線性前的顯示色，同 build_undercity 的 sandB～sandA 中段 ×0.86）
RUIN_PARTS = {'Column_Round': 900, 'Column_Round_Short': 500, 'Arch_Round': 1200, 'Bricks': 540, 'Floor_Standard': 400}   # 小件（磚堆、石板）面數本來就少，簡化太多會碎成尖角

def read_gltf(path):
    g = json.load(open(path, encoding='utf8')); base = os.path.dirname(path)
    bin_ = open(os.path.join(base, g['buffers'][0]['uri']), 'rb').read()
    def acc(i):
        A = g['accessors'][i]; V = g['bufferViews'][A['bufferView']]
        off = V.get('byteOffset', 0) + A.get('byteOffset', 0)
        dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[A['componentType']]
        n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[A['type']]
        isz = np.dtype(dt).itemsize; st = V.get('byteStride', 0) or isz * n
        return np.ndarray((A['count'], n), dtype=dt, buffer=bin_, offset=off, strides=(st, isz)).copy()
    return g, acc

def simplify(P, I, target):
    q = np.round(P / 1e-5).astype(np.int64); uq, first, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)   # 先把 UV 接縫拆開的頂點焊回去，不然接縫當邊界、簡化不動
    P = P[first]; I = inv.reshape(-1)[I]
    s = pyfqmr.Simplify(); s.setMesh(P.astype(np.float64), I.reshape(-1, 3).astype(np.int32))
    s.simplify_mesh(target_count=target, aggressiveness=7, preserve_border=False, verbose=0)
    v, f, _ = s.getMesh(); return v.astype(np.float32), f.astype(np.int32)

def weld_smooth(v, f, tol):
    q = np.round(v / tol).astype(np.int64); _, inv, = np.unique(q, axis=0, return_inverse=True)[0:2]
    inv = inv.reshape(-1); nv = np.zeros((inv.max() + 1, 3), np.float64); cnt = np.zeros(inv.max() + 1)
    np.add.at(nv, inv, v); np.add.at(cnt, inv, 1); nv /= cnt[:, None]; f = inv[f]
    f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    fn = np.cross(nv[f[:, 1]] - nv[f[:, 0]], nv[f[:, 2]] - nv[f[:, 0]])     # 面積加權
    n = np.zeros_like(nv); [np.add.at(n, f[:, k], fn) for k in range(3)]
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    return nv.astype(np.float32), n.astype(np.float32), f.astype(np.uint16 if len(nv) < 65535 else np.uint32)

def mean_tex(path):
    import cv2
    im = cv2.imread(path)
    if im is None: return None
    return (im.reshape(-1, 3)[:, ::-1].mean(0) / 255.0)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--rocks', required=True); a = ap.parse_args()
    parts = []
    for d in sorted(glob.glob(os.path.join(a.rocks, '*', ''))):
        gp = glob.glob(os.path.join(d, '*.gltf'));
        if not gp: continue
        g, acc = read_gltf(gp[0]); pr = g['meshes'][0]['primitives'][0]
        P = acc(pr['attributes']['POSITION']); I = acc(pr['indices']).reshape(-1)
        v, f = simplify(P, I, 260)
        v -= np.array([(v[:, 0].min() + v[:, 0].max()) / 2, v[:, 1].min(), (v[:, 2].min() + v[:, 2].max()) / 2], np.float32)
        v /= max(v.max(0) - v.min(0))                                     # 正規化成最大邊 1（擺放時的縮放＝世界尺寸）
        v, n, f = weld_smooth(v, f, 1e-4)
        tx = glob.glob(os.path.join(d, 'textures', '*diff*'))
        mc = mean_tex(tx[0]) if tx else None
        col = SAND if mc is None else SAND * 0.75 + mc * (SAND.mean() / max(mc.mean(), 1e-3)) * 0.25   # 色調往洞裡的砂岩拉，只留一點原石的冷暖
        parts.append(('Rock_' + os.path.basename(os.path.dirname(d)), v, n, f, col))
        print('rock', parts[-1][0], len(P), '→', len(v), 'v', len(f), 'f')
    g, acc = read_gltf(os.path.join(HERE, 'models', 'ruins', 'ruins.gltf'))
    for nd in g['nodes']:
        if nd['name'] not in RUIN_PARTS: continue
        Ps, Is, off = [], [], 0
        for pr in g['meshes'][nd['mesh']]['primitives']:
            P = acc(pr['attributes']['POSITION']); I = acc(pr['indices']).reshape(-1)
            Ps.append(P); Is.append(I + off); off += len(P)
        P = np.concatenate(Ps); I = np.concatenate(Is)
        v, f = simplify(P, I, RUIN_PARTS[nd['name']])
        v, n, f = weld_smooth(v, f, 0.02 if nd['name'] in ('Column_Round', 'Column_Round_Short', 'Arch_Round') else 0.004)   # 柱與拱焊得粗一點：邊角跟著變圓（Ray：「太利」）；小件焊太粗會塌
        parts.append(('Lo_' + nd['name'], v, n, f, SAND * 1.02))
        print('ruin', nd['name'], len(P), '→', len(v), 'v', len(f), 'f')
    # 寫出：每件一個 node、一個 primitive、純色材質（baseColorFactor 是線性色）
    os.makedirs(OUT, exist_ok=True)
    bin_ = bytearray(); views, accs, meshes, nodes, mats = [], [], [], [], []
    def push(arr, target, typ, ct, mn=None, mx=None):
        while len(bin_) % 4: bin_.append(0)
        views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': arr.nbytes, 'target': target}); bin_.extend(arr.tobytes())
        A = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(arr), 'type': typ}
        if mn is not None: A['min'] = mn; A['max'] = mx
        accs.append(A); return len(accs) - 1
    for name, v, n, f, col in parts:
        ip = push(v, 34962, 'VEC3', 5126, v.min(0).tolist(), v.max(0).tolist()); inn = push(n, 34962, 'VEC3', 5126)
        ii = push(f.reshape(-1), 34963, 'SCALAR', 5123 if f.dtype == np.uint16 else 5125)
        mats.append({'name': name, 'pbrMetallicRoughness': {'baseColorFactor': [float(c) ** 2.2 for c in col] + [1.0], 'metallicFactor': 0, 'roughnessFactor': 1}})
        meshes.append({'name': name, 'primitives': [{'attributes': {'POSITION': ip, 'NORMAL': inn}, 'indices': ii, 'material': len(mats) - 1}]})
        nodes.append({'name': name, 'mesh': len(meshes) - 1})
    open(os.path.join(OUT, 'ucrocks.bin'), 'wb').write(bin_)
    json.dump({'asset': {'version': '2.0', 'generator': 'flight/build_uc_models.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}],
               'nodes': nodes, 'meshes': meshes, 'materials': mats, 'accessors': accs, 'bufferViews': views,
               'buffers': [{'uri': 'ucrocks.bin', 'byteLength': len(bin_)}]}, open(os.path.join(OUT, 'ucrocks.gltf'), 'w', encoding='utf8'))
    open(os.path.join(OUT, 'LICENSE.txt'), 'w', encoding='utf8').write(
        'Rocks: Poly Haven (https://polyhaven.com) — CC0 1.0. boulder_01, namaqualand_boulder_02..05, rock_07, rock_09, stone_01.\n'
        'Lo_* parts: decimated from Quaternius Ultimate Modular Ruins — CC0 1.0 (see ../ruins/LICENSE.txt).\n'
        'Built by flight/build_uc_models.py (simplified, welded, flat colour).\n')
    print('wrote', OUT, len(bin_) // 1024, 'KB', len(nodes), 'parts')

if __name__ == '__main__':
    main()
