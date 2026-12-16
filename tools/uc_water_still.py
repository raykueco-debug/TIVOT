# -*- coding: utf-8 -*-
"""12 裂光側室：水面不捲（12-16 Ray：「裂光側室的水不要捲動」）
長捲軸的水面以下挖成透明（每一欄沿岸線切，岸線由動態規劃找「上面是岩／苔、下面是青水」的交界），
水另外存成一張靜止的 uc_water_12.webp（從同一張最乾淨的那段水取樣、抹平直向倒影、左右可相接），墊在捲動層底下。
用法：py -X utf8 tools/uc_water_still.py；之後跑 tools/perf/tile_strip.py 12
"""
import os, subprocess
import numpy as np, cv2
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); D = os.path.join(R, 'resources/background/undercity_skybattle')
src = subprocess.run(['git', 'show', 'e5d6f0149:resources/background/undercity_skybattle/uc_room_12.webp'], capture_output=True, check=True, cwd=R).stdout
im = cv2.imdecode(np.frombuffer(src, np.uint8), 1); H, W = im.shape[:2]
lab = cv2.cvtColor(im.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); w = np.clip((4 - lab[..., 2]) / 10, 0, 1)   # 青＝1
Y0, Y1, K = 618, 678, 14
cs = np.vstack([np.zeros((1, W)), np.cumsum(w, 0)])
sc = np.stack([(cs[y + 40] - cs[y]) / 40 - (cs[y] - cs[y - K]) / K for y in range(Y0, Y1)])   # 越大越像岸線
sc = np.concatenate([sc[:, -300:], sc, sc[:, :300]], 1); N, M = sc.shape; C = sc.copy(); B = np.zeros((N, M), int)
for x in range(1, M):
    best = np.full(N, -1e9); bi = np.zeros(N, int)
    for d in range(-2, 3):
        p = np.full(N, -1e9); a, b = max(0, d), min(N, N + d); p[a - d:b - d] = C[a:b, x - 1] - abs(d) * 0.22
        m = p > best; best[m] = p[m]; bi[m] = d
    C[:, x] += best; B[:, x] = bi
y = np.zeros(M, int); y[-1] = C[:, -1].argmax()
for x in range(M - 1, 0, -1): y[x - 1] = y[x] + B[y[x], x]
y = y[300:-300] + Y0; print('岸線', y.min(), y.max())
al = np.clip(y[None, :] + 1.5 - np.arange(H)[:, None], 0, 1)
a = cv2.GaussianBlur((al * 255).astype(np.uint8), (0, 0), 0.8)
Image.fromarray(np.dstack([im[..., ::-1], a])).save(os.path.join(D, 'uc_room_12.webp'), quality=85, method=6)
T = y.min() - 6; n = 2100; x0 = W - n - 60; s = im[y[x0:x0 + n].max() + 5:, x0:x0 + n].astype(np.float32)
s = cv2.resize(s, (n, H - T), interpolation=cv2.INTER_CUBIC); cm = cv2.GaussianBlur(s, (0, 0), 25); s += cm.mean(1, keepdims=True) - cm
f = 240; k = np.linspace(0, 1, f)[None, :, None]; s[:, :f] = s[:, :f] * k + s[:, -f:] * (1 - k); s = s[:, :-f]
# 水域加大（12-16 Ray：「水域大一點 背景遠一點」）：遠處小波、近處大波疊成一張高的（TALL＝畫面高的比例），上下段用漸層接起來
TALL = 0.46; HH = int(H * TALL); WW = s.shape[1]; s -= s.mean((1, ), keepdims=True)
far = np.concatenate([cv2.resize(s, (WW // 2, 96), interpolation=cv2.INTER_AREA)] * 2, 1); mid = s; near = np.roll(s[::-1], 700, 1)
O = np.zeros((HH, WW, 3), np.float32); Z = np.zeros((HH, 1, 1), np.float32); yy = 0
for q in (far, mid, near):
    h = q.shape[0]; m = np.clip(np.minimum(np.arange(h) + 1, h - np.arange(h)) / 30, 0, 1)[:, None, None].astype(np.float32); e = min(HH, yy + h)
    O[yy:e] += (q * m)[:e - yy]; Z[yy:e] += m[:e - yy]; yy += h - 30
g = np.linspace(0, 1, HH)[:, None, None]; col = im[y.max() + 8:].reshape(-1, 3).mean(0)
s = O / np.maximum(Z, 1e-3) * (0.8 + 0.35 * g) + col * (1.10 - 0.20 * g)
Image.fromarray(np.clip(s, 0, 255).astype(np.uint8)[..., ::-1]).save(os.path.join(D, 'uc_water_12.webp'), quality=85, method=6)
print('water', s.shape, '畫面高的比例 %.4f' % (s.shape[0] / H))
p = np.zeros((H, W, 3), np.float32); t = np.concatenate([s] * 5, 1)[:, :W]; p[H - t.shape[0]:] = t; A = a[..., None] / 255.; o = im * A + p * (1 - A)
cv2.imwrite(os.path.join(R, 'resources/background/_undercity_skybattle/redo_1216/z3.jpg'), np.vstack([cv2.resize(o[380:, i * W // 4:(i + 1) * W // 4], (1500, 282)) for i in range(4)]))
