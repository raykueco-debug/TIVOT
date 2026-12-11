"""擺設物立牌的圖集（-3425）：GPT 出的一排道具（真 alpha）→ 依 alpha 的空白欄切開、各自裁到邊 → props.webp ＋ props.json（uv 與寬高比）。
用法：uc_props_pack.py <GPT 圖.png> [每件的高度係數，逗號分隔]"""
import sys, json, numpy as np
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGBA'); a = np.asarray(im)
on = (a[..., 3] > 40).any(0)
cols = []; x = 0; W, H = im.size
while x < W:
    if on[x]:
        s = x
        while x < W and on[x]: x += 1
        if x - s > 20: cols.append((s, x))
    x += 1
hk = [float(v) for v in sys.argv[2].split(',')] if len(sys.argv) > 2 else [1] * len(cols)
cells = []
for i, (x0, x1) in enumerate(cols):
    rows = np.where((a[:, x0:x1, 3] > 40).any(1))[0]; y0, y1 = rows[0], rows[-1] + 1
    cells.append(dict(u0=x0 / W, u1=x1 / W, v0=y0 / H, v1=y1 / H, aspect=round((x1 - x0) / (y1 - y0), 4), hk=hk[i] if i < len(hk) else 1))
Image.fromarray(a).save('flight/models/ucprops/props.webp', lossless=False, quality=90, method=6)
# lit＝整體亮度（洞窟裡要壓暗，-3425 實測 1.0 像在發光）
json.dump(dict(cells=cells, lit=0.62), open('flight/models/ucprops/props.json', 'w'), indent=1)
print(len(cells), [round(c['aspect'], 2) for c in cells])
