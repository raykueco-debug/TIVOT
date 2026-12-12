"""地下古城空戰長捲軸 → 拆成視差分層（12-12，Ray：「拆遠近做分層捲軸」）。
四層（由遠到近）：
  L0_wall  遠壁（不透明，底層）—— 中景與洞頂的位置用 inpaint 補成牆
  L1_mid   中景（遺跡／台地／岸邊建築，alpha）—— 每欄「第一個前景像素」到水岸線
  L2_floor 地面／水面帶（alpha，水岸線以下整塊不透明）
  L3_ceil  洞頂（alpha，從第 0 列往下連續的前景）
判前景＝與「遠壁顏色模型」的距離；遠壁模型取中段那幾列的中位數。每層寬度不變 ⇒ 各自無縫循環。
⚠ 只拆、不調色、不模糊（Ray：「要模糊或其他效果給程式處理」）。
用法：strip_layers.py <strip.png> <輸出資料夾> [--wall-rows a,b] [--thr T]
"""
import sys, os, argparse, numpy as np, cv2
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--wall-rows', default='0.18,0.40')   # 取遠壁顏色的列範圍（佔高比例）
ap.add_argument('--thr', type=float, default=26)       # 與遠壁的色距門檻
ap.add_argument('--ceil-max', type=float, default=0.28)
ap.add_argument('--ceil-chroma', type=float, default=9)   # 洞頂比牆多出的 R−G
ap.add_argument('--gap', type=int, default=6)
args = ap.parse_args()
os.makedirs(args.out, exist_ok=True)

A = np.asarray(Image.open(args.src).convert('RGB'))
H, W = A.shape[:2]
P = 256                                   # 左右各環狀補 P，處理完再裁 —— 保持循環
Ap = np.concatenate([A[:, -P:], A, A[:, :P]], 1)
F = Ap.astype(np.float32)
sm = cv2.GaussianBlur(F, (0, 0), 2)

# 遠壁顏色模型：逐欄（平滑）—— 牆的顏色會沿長條緩慢變
r0, r1 = (int(float(v) * H) for v in args.wall_rows.split(','))
wall_col = np.median(sm[r0:r1], 0)                      # (W,3)
wall_col = cv2.GaussianBlur(wall_col[None], (0, 0), 60)[0]
dist = np.sqrt(((sm - wall_col[None]) ** 2).sum(2))
fg = (dist > args.thr).astype(np.uint8)
fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))

# 水岸線：每欄從底往上，第一列與「水」差很多的位置
water = np.median(sm[H - 60:H], 0)                      # (W,3)
water = cv2.GaussianBlur(water[None], (0, 0), 40)[0]
dw = np.sqrt(((sm - water[None]) ** 2).sum(2))
wl = np.full(W + 2 * P, H, int)
y0 = int(H * 0.55)
for x in range(W + 2 * P):
    col = dw[y0:, x] > args.thr
    idx = np.where(col)[0]
    wl[x] = y0 + (idx.max() + 1 if len(idx) else 0)
wl = cv2.medianBlur(wl.astype(np.float32)[None], 5)[0] if False else np.round(
    np.convolve(np.pad(wl, 15, mode='wrap'), np.ones(31) / 31, 'valid')).astype(int)

# 洞頂：洞頂岩偏紫（R−G 高）、牆偏藍 —— 用色相＋與牆色距離一起判，每欄從第 0 列往下，容許 ≤ gap 列的斷點
cmax = int(H * args.ceil_max)
chroma = (sm[..., 0] - sm[..., 1]) - (wall_col[None, :, 0] - wall_col[None, :, 1])
cf = ((chroma > args.ceil_chroma) | (dist > args.thr * 1.6)).astype(np.uint8)
cf = cv2.morphologyEx(cf, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
ceil = np.zeros((H, W + 2 * P), np.uint8)
for x in range(W + 2 * P):
    run = cf[:cmax, x]; k = 0; miss = 0
    for y in range(cmax):
        if run[y]: k = y + 1; miss = 0
        else:
            miss += 1
            if miss > args.gap: break
    ceil[:k, x] = 1
ceil = cv2.morphologyEx(ceil, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))

# 中景：每欄第一個前景（洞頂以下、水岸線以上）到水岸線
mid = np.zeros_like(ceil)
fgm = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
lo = int(H * 0.30)
for x in range(W + 2 * P):
    seg = fgm[lo:wl[x], x]
    idx = np.where(seg)[0]
    if len(idx): mid[lo + idx[0]:wl[x], x] = 1
# 中景的頂緣不要逐欄鋸齒：開運算去掉細刺
mid = cv2.morphologyEx(mid, cv2.MORPH_OPEN, np.ones((7, 3), np.uint8))

floor = np.zeros_like(ceil)
for x in range(W + 2 * P): floor[wl[x]:, x] = 1

def soft(m):   # 邊緣 1px 抗鋸齒，不是模糊
    return np.clip(cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.7), 0, 1)

# 遠壁：洞頂與中景的位置補牆（縮小 4 倍 inpaint 再放大，只貼回遮罩處）
hole = ((ceil | mid) > 0).astype(np.uint8)
hole = cv2.dilate(hole, np.ones((7, 7), np.uint8))
s = 4
small = cv2.resize(Ap, ((W + 2 * P) // s, H // s), interpolation=cv2.INTER_AREA)
hs = cv2.resize(hole, ((W + 2 * P) // s, H // s), interpolation=cv2.INTER_NEAREST)
fill = cv2.inpaint(small, hs, 12, cv2.INPAINT_TELEA)
fill = cv2.resize(fill, (W + 2 * P, H), interpolation=cv2.INTER_CUBIC)
hm = soft(hole)[..., None]
wall = (Ap * (1 - hm) + fill * hm).clip(0, 255).astype(np.uint8)

def crop(a): return a[:, P:P + W]
def save_rgba(rgb, m, name):
    al = (soft(m) * 255).astype(np.uint8)
    Image.fromarray(np.dstack([crop(rgb), crop(al)])).save(os.path.join(args.out, name))
Image.fromarray(crop(wall)).save(os.path.join(args.out, 'L0_wall.png'))
save_rgba(Ap, mid, 'L1_mid.png')
save_rgba(Ap, floor, 'L2_floor.png')
save_rgba(Ap, ceil, 'L3_ceil.png')
print(f'{W}×{H}  水岸線 y={int(np.median(wl))}（{wl.min()}~{wl.max()}）  洞頂最深 {int(crop(ceil).sum(0).max())}  中景佔 {crop(mid).mean():.1%}')
