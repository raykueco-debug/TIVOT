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
def shift(a, dx, dy):   # 平移、出界側邊緣延伸（⚠ 不用 roll：會把底部水面捲到頂端，留下一條藍綠邊）
    h, w = a.shape[:2]; P = np.pad(a, ((abs(dy), abs(dy)), (abs(dx), abs(dx)), (0, 0)), mode='edge')
    return P[abs(dy) - dy:abs(dy) - dy + h, abs(dx) - dx:abs(dx) - dx + w]
# 位移搜尋（±40 像素；12-12 實測 GPT 偏到 26 以上）：GPT 重畫的那一段可能整體偏一點
best = None
for dy in range(-40, 41, 2):
    for dx in range(-40, 41, 2):
        g = shift(G, dx, dy)[:, :ov]
        e = np.abs(g[48:-48, 48:-48] - Lt[48:-48, 48:-48]).mean()
        if best is None or e < best[0]: best = (e, dx, dy)
e, dx, dy = best
for dy2 in range(dy - 2, dy + 3):
    for dx2 in range(dx - 2, dx + 3):
        g = shift(G, dx2, dy2)[:, :ov]
        e2 = np.abs(g[48:-48, 48:-48] - Lt[48:-48, 48:-48]).mean()
        if e2 < best[0]: best = (e2, dx2, dy2)
e, dx, dy = best
G = shift(G, dx, dy)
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
