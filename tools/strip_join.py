"""地下古城空戰背景：把 GPT 往右延伸出來的那一張接到既有的長條後面（-3424）。
GPT 的輸入＝左邊 ov 寬是上一段的右緣、其餘空白；它會把那 ov 寬重畫一次（近似、不完全一樣）。
接法：先在重疊區找最佳水平／垂直位移（GPT 常常偏幾個像素），再沿「兩邊差最小」的路徑一刀切開（image quilting 的最小誤差切割）。
⚠ 硬切、不是交叉淡化（憲法：動畫／接段不准交叉淡化）。
用法：strip_join.py <長條.png> <GPT 輸出.png> <ov> <輸出.png>
"""
import sys, numpy as np
from PIL import Image
L = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)
G = np.asarray(Image.open(sys.argv[2]).convert('RGB').resize((1536, 1024), Image.LANCZOS)).astype(np.float32)
ov = int(sys.argv[3]); H = L.shape[0]
Lt = L[:, -ov:]
# 位移搜尋（±12 像素）：GPT 重畫的那一段可能整體偏一點
best = None
for dy in range(-12, 13, 2):
    for dx in range(-12, 13, 2):
        g = np.roll(np.roll(G, dy, 0), dx, 1)[:, :ov]
        e = np.abs(g[40:-40, 40:-40] - Lt[40:-40, 40:-40]).mean()
        if best is None or e < best[0]: best = (e, dx, dy)
e, dx, dy = best
for dy2 in range(dy - 2, dy + 3):
    for dx2 in range(dx - 2, dx + 3):
        g = np.roll(np.roll(G, dy2, 0), dx2, 1)[:, :ov]
        e2 = np.abs(g[40:-40, 40:-40] - Lt[40:-40, 40:-40]).mean()
        if e2 < best[0]: best = (e2, dx2, dy2)
e, dx, dy = best
G = np.roll(np.roll(G, dy, 0), dx, 1)
print(f'對齊 dx={dx} dy={dy} 重疊區平均差={e:.1f}')
# 最小誤差垂直切割：只在重疊區中段 [ov*0.25, ov*0.75] 找
E = ((G[:, :ov] - Lt) ** 2).sum(2)
a, b = int(ov * 0.25), int(ov * 0.75)
E = E[:, a:b]; C = E.copy(); W = b - a
for y in range(1, H):
    p = C[y - 1]
    m = np.minimum(p, np.minimum(np.r_[np.inf, p[:-1]], np.r_[p[1:], np.inf]))
    C[y] += m
path = np.zeros(H, int); path[-1] = int(np.argmin(C[-1]))
for y in range(H - 2, -1, -1):
    x = path[y + 1]; lo, hi = max(0, x - 1), min(W, x + 2)
    path[y] = lo + int(np.argmin(C[y, lo:hi]))
cut = path + a
out = np.concatenate([L, G[:, ov:]], 1)
x0 = L.shape[1] - ov
for y in range(H):
    c = cut[y]
    out[y, x0 + c: x0 + ov] = G[y, c:ov]
seam = np.array([((G[y, cut[y]] - Lt[y, cut[y]]) ** 2).sum() ** 0.5 for y in range(H)])
print(f'切線上的色差 平均={seam.mean():.1f} 最大={seam.max():.1f}  長條寬={out.shape[1]}')
Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(sys.argv[4])
