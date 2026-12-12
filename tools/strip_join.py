"""地下古城空戰背景：把 GPT 往右延伸出來的那一張接到既有的長條後面（-3424）。
GPT 的輸入＝左邊 ov 寬是上一段的右緣、其餘空白；它會把那 ov 寬重畫一次（近似、不完全一樣）。
接法：先在重疊區找最佳水平／垂直位移（GPT 常常偏幾個像素），再沿「兩邊差最小」的路徑一刀切開（image quilting 的最小誤差切割）。
⚠ 硬切、不是交叉淡化（憲法：動畫／接段不准交叉淡化）。
用法：strip_join.py <長條.png> <GPT 輸出.png> <ov> <輸出.png>
"""
import sys, numpy as np
from PIL import Image
L = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)
ov = int(sys.argv[3]); H = L.shape[0]
Lt = L[:, -ov:]

def tone_match(G, ref, ov, m=48, win=129):
    """12-12：GPT 每一段整體色調會飄（5 號實測接縫亮度跳 8~11）。用重疊區把新段對齊到 ref：
    逐列平均（上下平滑）＋整體對比，套到新段整張。只調色、不動形狀。"""
    g = G[:, m:ov - m]; r = ref[:, m:ov - m]
    k = np.ones(win) / win
    def rowmean(a):
        mu = a.mean(1)                      # (H,3)
        P = np.pad(mu, ((win // 2, win // 2), (0, 0)), mode='edge')
        return np.stack([np.convolve(P[:, c], k, 'valid') for c in range(3)], 1)
    mg, mr = rowmean(g), rowmean(r)
    gain = np.ones(3)   # 只對齊亮度：對比係數會一段一段疊乘（5 號實測一路掉到 0.8），不動
    # 12-12 Ray：「彩度是不是被降低了？應該維持原彩度」—— 整段套修正會一段段把彩度拉回 p0（最灰的那張）。
    # 改成只在接縫附近修：重疊區吃滿，往右 1024 寬內線性退回 GPT 原色，不累積。
    w = np.clip(1 - (np.arange(G.shape[1]) - ov) / 1024, 0, 1)[None, :, None]
    corr = (G - mg[:, None, :]) * gain + mr[:, None, :]
    return G * (1 - w) + corr * w, gain, float(np.abs(mr - mg).mean())
_CACHE = {}
def place(Gimg, sc, ox, oy):
    """縮放 sc 後取 (ox,oy) 起的 1536×1024（新像素 (x,y)＝縮放圖 (x+ox, y+oy)）；出界側邊緣延伸。
    ⚠ 不用 roll：會把底部水面捲到頂端，留下一條藍綠邊。"""
    if sc not in _CACHE:
        w, h = int(round(1536 * sc)), int(round(1024 * sc))
        _CACHE[sc] = np.asarray(Gimg.resize((w, h), Image.LANCZOS)).astype(np.float32) if sc != 1 else np.asarray(Gimg).astype(np.float32)
    A = _CACHE[sc]; h, w = A.shape[:2]
    ys = np.clip(np.arange(1024) + oy, 0, h - 1); xs = np.clip(np.arange(1536) + ox, 0, w - 1)
    return A[ys][:, xs]
# 位移＋縮放搜尋（12-12：2 號 GPT 每段都把景物畫小一點，純位移對不上 —— dy 一路 +32/+16/+24、dx 撞到 42）
# 先 1/4 解析度粗搜（縮放 0.88~1.12、位移 ±64），再全解析度細修位移 ±3。縮放要比 1.0 好 5% 以上才採用。
Gimg = Image.open(sys.argv[2]).convert('RGB').resize((1536, 1024), Image.LANCZOS)
R = Lt[48:-48:4, 48:ov - 48:4]
def err_small(A, sc, ox, oy):
    h, w = A.shape[:2]
    ys = np.clip(np.arange(48, 1024 - 48, 4) + oy, 0, h - 1); xs = np.clip(np.arange(48, ov - 48, 4) + ox, 0, w - 1)
    return float(np.abs(A[ys][:, xs] - R).mean())
cands = []
for sc in [round(1 + i * 0.01, 2) for i in range(-12, 13)]:
    w, h = int(round(1536 * sc)), int(round(1024 * sc))
    A = np.asarray(Gimg.resize((w, h), Image.BILINEAR)).astype(np.float32)
    cy, cx = (h - 1024) // 2, 0
    best = min((err_small(A, sc, ox, oy), ox, oy) for oy in range(cy - 64, cy + 65, 4) for ox in range(cx - 64, cx + 65, 4))
    cands.append((best[0], sc, best[1], best[2]))
one = min(c for c in cands if c[1] == 1.0); top = min(cands)
e0, sc, ox, oy = top if top[0] < one[0] * 0.95 else one
best = None
for dy2 in range(oy - 4, oy + 5):
    for dx2 in range(ox - 4, ox + 5):
        g = place(Gimg, sc, dx2, dy2)[:, :ov]
        e2 = float(np.abs(g[48:-48, 48:-48] - Lt[48:-48, 48:-48]).mean())
        if best is None or e2 < best[0]: best = (e2, dx2, dy2)
e, dx, dy = best
G = place(Gimg, sc, dx, dy)
print(f'縮放 {sc}（1.0 時粗搜差 {one[0]:.1f}、最佳 {top[0]:.1f}）')
print(f'對齊 dx={dx} dy={dy} 重疊區平均差={e:.1f}')
G, gain, d0 = tone_match(G, Lt, ov)
print(f'色調對齊 平均差 {d0:.1f} → 調整後重疊區差 {np.abs(G[:, 48:ov-48]-Lt[:, 48:ov-48]).mean():.1f}  對比 {np.round(gain,3).tolist()}')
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
