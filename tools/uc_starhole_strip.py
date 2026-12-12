"""13 星孔廳的空戰長捲軸：程式產生（12-12 晚，Ray：「星孔廳就是全黑跟大小不一的光點 應該用程式跑就行了 那些光點是發光的蟲」）。

全黑底 ＋ 四層視差的發光蟲光點（大小不一），左右無縫。輸出同其他間的長捲軸：
  strip13/strip.png（合成）、strip13/layers/L0_wall.png（不透明黑底＋最遠最小的光點）、L1_mid／L2_floor／L3_ceil（透明，越近越大越少）。
光點＝圓的亮芯＋柔光暈（不畫十字星芒）；色是發光蟲的藍綠，少數偏黃綠。上半（洞頂）比較密 —— 蟲掛在頂上。
用法：py -X utf8 tools/uc_starhole_strip.py [種子]
"""
import os, sys
import numpy as np
from PIL import Image

W, H = 9437, 1024
SEED = int(sys.argv[1]) if len(sys.argv) > 1 else 1313
OUT = os.path.join(os.path.dirname(__file__), '..', 'resources', 'background', '_undercity_skybattle', 'strip13')
rng = np.random.default_rng(SEED)

# 層：(檔名, 光點數, 芯半徑範圍 px, 亮度範圍, 暈的倍數)
LAYERS = [
    ('L0_wall', 1400, (0.6, 1.4), (0.35, 0.75), 3.0),
    ('L1_mid', 520, (1.2, 2.6), (0.55, 0.95), 3.5),
    ('L2_floor', 170, (2.2, 4.5), (0.75, 1.0), 4.0),
    ('L3_ceil', 40, (4.5, 9.0), (0.85, 1.0), 4.5),
]
COLS = np.array([[0.55, 1.00, 0.88], [0.45, 0.92, 1.00], [0.80, 1.00, 0.55]])   # 藍綠／偏藍／偏黃綠


def layer(n, rr, br, halo):
    acc = np.zeros((H, W, 3), np.float32)
    for _ in range(n):
        y = H * (rng.beta(1.3, 2.2))                 # 偏上（洞頂密）
        x = rng.uniform(0, W)
        r = rng.uniform(*rr) * (1 + 0.6 * rng.random() ** 4)   # 大小不一：少數特別大
        b = rng.uniform(*br)
        c = COLS[0] if rng.random() < 0.6 else COLS[1] if rng.random() < 0.6 else COLS[2]
        R = int(np.ceil(r * halo * 2.2)) + 2
        y0, y1 = max(0, int(y) - R), min(H, int(y) + R + 1)
        ys = np.arange(y0, y1)[:, None] + 0.5
        xs = np.arange(int(x) - R, int(x) + R + 1)[None, :] + 0.5
        d = np.sqrt((xs - x) ** 2 + (ys - y) ** 2)
        core = np.clip(r + 0.8 - d, 0, 1)                         # 圓的亮芯（邊緣 1px 抗鋸齒）
        glow = np.exp(-(d / (r * halo)) ** 2) * 0.55               # 柔光暈
        v = (np.maximum(core, glow) * b)[..., None] * c
        cols = np.mod(np.arange(int(x) - R, int(x) + R + 1), W)    # 左右無縫：超出右緣的捲回左邊
        acc[y0:y1, cols] = np.maximum(acc[y0:y1, cols], v)
    return acc


os.makedirs(os.path.join(OUT, 'layers'), exist_ok=True)
comp = np.zeros((H, W, 3), np.float32)
for name, n, rr, br, halo in LAYERS:
    a = layer(n, rr, br, halo)
    comp = 1 - (1 - comp) * (1 - a)                                # 疊加發光（screen）
    if name == 'L0_wall':
        Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGB').save(os.path.join(OUT, 'layers', name + '.png'))
    else:
        al = np.clip(a.max(axis=2), 0, 1)
        rgb = np.where(al[..., None] > 0, a / np.maximum(al[..., None], 1e-6), 0)
        Image.fromarray((np.dstack([np.clip(rgb, 0, 1), al]) * 255).astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'layers', name + '.png'))
    print(name, n)
Image.fromarray((np.clip(comp, 0, 1) * 255).astype(np.uint8), 'RGB').save(os.path.join(OUT, 'strip.png'))
print('strip.png', W, H)
