"""樹寄生龍平台戰關鍵格：GPT 綠底版 → 去綠（還原邊緣顏色）→ 用特徵點對回場景版的位置 → 換算成 v9 母版座標（1254 那一套）。只當 Wan 的輸入用。
（對位基準＝待機母版 treeliftA_idle_alpha_v9 的兩隻爪子，給「以待機為底換頭」的綠底版用）
用法：py tools/anim/treelift_greenkey_idle.py ambushC → lift_roar/treeliftA_<名>_wan.png（1560 畫布，同 treelift_prepC）"""
from PIL import Image
import numpy as np, cv2, sys
D = 'resources/enemy/_tree_dragon/lift_roar/'; n = sys.argv[1]
g = np.asarray(Image.open(D + f'treeliftA_{n}_green.png').convert('RGB')).astype('float32')
K = g[4:40, 4:40].reshape(-1, 3).mean(0); ex = g[..., 1] - np.maximum(g[..., 0], g[..., 2]); EX = K[1] - max(K[0], K[2])
a = 1 - np.clip((ex - 12) / (EX * 0.82), 0, 1); a[ex < 30] = np.where((ex < 30), 1, a)[ex < 30]
F = (g - K * (1 - a[..., None])) / np.clip(a[..., None], .05, 1); F[..., 1] = np.minimum(F[..., 1], np.maximum(F[..., 0], F[..., 2]) + 26); F = np.clip(F, 0, 255)
rgba = np.dstack([F, a * 255]).astype('uint8')
ref = np.zeros((1560, 1560, 4), 'uint8'); i9 = np.asarray(Image.open(D + 'treeliftA_idle_alpha_v9.png').convert('RGBA')); ref[220:1474, 153:1407] = i9
gm = cv2.cvtColor(rgba[..., :3], cv2.COLOR_RGB2GRAY); rg = cv2.cvtColor(ref[..., :3], cv2.COLOR_RGB2GRAY)
sf = cv2.SIFT_create(8000); ma = (a > .9).astype('uint8') * 255; ma[:int(.6 * len(ma))] = 0; mr = (ref[..., 3] > 220).astype('uint8') * 255; mr[:850] = 0
k1, d1 = sf.detectAndCompute(gm, ma); k2, d2 = sf.detectAndCompute(rg, mr)
m = [p for p, q in cv2.BFMatcher().knnMatch(d1, d2, k=2) if p.distance < .75 * q.distance]
X, ok = cv2.estimateAffinePartial2D(np.float32([k1[x.queryIdx].pt for x in m]), np.float32([k2[x.trainIdx].pt for x in m]), ransacReprojThreshold=6)
print(n, '對位點', int(ok.sum()), '/', len(m), '縮放 %.3f' % np.hypot(X[0, 0], X[1, 0]), '位移', X[:, 2].round(1))
pm = rgba.astype('float32'); pm[..., :3] *= pm[..., 3:] / 255
o = cv2.warpAffine(pm, X.astype('float32'), (1560, 1560), flags=cv2.INTER_AREA if np.hypot(X[0, 0], X[1, 0]) < 1 else cv2.INTER_CUBIC); A = np.clip(o[..., 3:], 0, 255); o = np.dstack([np.clip(o[..., :3] / np.clip(A / 255, .02, 1), 0, 255), A]).astype('uint8')
im = Image.fromarray(o); im.save(D + f'treeliftA_{n}_wan.png'); print('框', im.getbbox())
