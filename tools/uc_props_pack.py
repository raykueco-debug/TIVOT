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
# 車床輪廓（-3426，Ray：「包在粗模型上」）：完整柱／斷柱的 alpha 輪廓 → 每一列的半徑（相對高度），斷柱另外量斷口頂緣
def lathe(c, nrow=160):
    x0, x1 = int(c['u0'] * W), int(c['u1'] * W); y0, y1 = int(c['v0'] * H), int(c['v1'] * H); h = y1 - y0
    al = a[y0:y1, x0:x1, 3] > 40
    top = []                                   # 斷口：各欄最上面那一個不透明像素的高度（t，底＝0）
    for k in range(17):
        xs = int(k / 16 * (x1 - x0 - 1)); col = np.where(al[:, xs])[0]
        top.append(round(1 - col[0] / h, 3) if len(col) else 0)
    prof = []
    for k in range(nrow + 1):
        yy = min(h - 1, int((1 - k / nrow) * h)); row = np.where(al[yy])[0]
        prof.append([round(k / nrow, 3), round((row[-1] - row[0] + 1) / 2 / h, 4) if len(row) else 0])
    return prof, top
for i in (0, 1):
    if i < len(cells): cells[i]['lathe'], cells[i]['top'] = lathe(cells[i])
Image.fromarray(a).save('flight/models/ucprops/props.webp', lossless=False, quality=90, method=6)
# lit＝整體亮度（洞窟裡要壓暗，-3425 實測 1.0 像在發光）
json.dump(dict(cells=cells, lit=0.85), open('flight/models/ucprops/props.json', 'w'), indent=1)
print(len(cells), [round(c['aspect'], 2) for c in cells])
