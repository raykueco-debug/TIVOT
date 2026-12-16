# -*- coding: utf-8 -*-
"""地下古城長捲軸：四宮格接圖（12-16，Ray：「用四宮格出接圖 本來就不用那麼高畫質」）
5／7：四宮格出一圈四段 → S_n（格線切掉）→ 再出一張兩排的補縫圖（四個接縫置中），兩排頭尾相接就是整圈；
      排與排的交界回到 S_n 的像素（兩邊重畫的位置差一點點也不會看到硬縫）。
17：舊長條在 X 剪開，換掉 1024 寬、插進單薄峭壁那一張，兩側過渡用補縫圖。全部收在 512 高。
用法：py -X utf8 tools/uc_strip_grid.py  → 寫 redo_1216/strip_5/7/17.png
"""
import os, subprocess, io
import numpy as np, cv2
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'resources', 'background', '_undercity_skybattle', 'redo_1216')
rd = lambda f: cv2.imread(os.path.join(D, f)).astype(np.float32)
def shift(a, b):   # b 相對 a 的位移（只報，超過 2px 就要重出）
    g = lambda x: cv2.cvtColor(x.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
    return [round(v, 1) for v in cv2.phaseCorrelate(g(a), g(b))[0]]
def seam(L, R, x, w):  # L、R 同座標，x 處由 L 換成 R：沿差異最小的一條線切，線寬 6px 羽化
    H = L.shape[0]; d = ((L - R) ** 2).sum(2)[:, x:x + w]; C = d.copy()
    for y in range(1, H):
        p = np.pad(C[y - 1], 1, constant_values=1e12); C[y] += np.minimum(np.minimum(p[:-2], p[1:-1]), p[2:])
    j = int(C[-1].argmin()); m = np.zeros(L.shape[:2], np.float32)
    for y in range(H - 1, -1, -1):
        if y < H - 1:
            lo = max(0, j - 1); j = lo + int(C[y, lo:j + 2].argmin())
        m[y, x + j:] = 1
    m = cv2.GaussianBlur(m, (0, 0), 1.5)[..., None]
    return L * (1 - m) + R * m
def tone(src, ref, *ims):   # 同一塊內容的兩個版本（src 重畫、ref 原色）→ 線性對色，套到其他幾張
    L = lambda i: cv2.cvtColor(i / 255, cv2.COLOR_BGR2LAB)
    a, b = L(src).reshape(-1, 3), L(ref).reshape(-1, 3); k = np.clip(b.std(0) / a.std(0), .6, 1.2); d = b.mean(0) - a.mean(0) * k
    return [np.clip(cv2.cvtColor((L(i) * k + d).astype(np.float32), cv2.COLOR_LAB2BGR), 0, 1) * 255 for i in ims]
def loop(n):
    S = rd(f'S_{n}.png'); F = rd(f'uc_fix_{n}.png'); H, W = S.shape[:2]
    S = np.roll(S, -384, 1)                       # 轉到與補縫圖同一個起點
    F = np.concatenate([F[:512], F[512:]], 1)
    for k in range(6): print(n, k, 'shift', shift(S[:, 512 * k + 60:512 * k + 230], F[:, 512 * k + 60:512 * k + 230]))
    out = F
    for c in (1536, 0):                           # 兩個排界：±70 內回到 S
        r = W // 2 - c; a, b = np.roll(out, r, 1), np.roll(S, r, 1); m = W // 2
        t = seam(a, b, m - 110, 80); t = seam(t, a, m + 30, 80); out = np.roll(t, -r, 1)
    return out
def room17(X=5560):
    src = subprocess.run(['git', 'show', 'e5d6f0149:resources/background/undercity_skybattle/uc_room_17.webp'], capture_output=True, check=True).stdout
    old = cv2.imdecode(np.frombuffer(src, np.uint8), 1)
    h = lambda i: cv2.resize(i, (i.shape[1] // 2, 512), interpolation=cv2.INTER_AREA).astype(np.float32)
    O, P, F = h(old), h(cv2.imread(os.path.join(D, 'p0_17.png'))), rd('uc_seam_17.png'); x = X // 2
    r1, r2 = F[:512], F[512:]
    r1, r2 = np.split(tone(np.concatenate([r1[:, :500], r2[:, 1036:]], 1), np.concatenate([O[:, x - 512:x - 12], O[:, x + 524:x + 1024]], 1), F)[0], 2)
    P = tone(P[:, 20:500], r1[:, 1044:1524], P)[0]   # 峭壁那張再對到對過色的過渡段
    A = np.concatenate([O[:, :x], np.zeros((512, 512, 3), np.float32), P, np.zeros((512, 512, 3), np.float32), O[:, x + 512:]], 1)
    B = A.copy(); a = x - 512; b = x + 512 + 256
    B[:, a:a + 1536] = r1; C = A.copy(); C[:, b:b + 1536] = r2
    print('17 shift', shift(A[:, a:x], B[:, a:x]), shift(A[:, b:b + 512], C[:, b:b + 512]), shift(A[:, b + 1024:b + 1536], C[:, b + 1024:b + 1536]))
    t = seam(A, B, x - 130, 110)                  # 舊牆 → 過渡 1
    t = seam(t, A, x + 520, 90)                   # 過渡 1 → 峭壁原圖
    t = seam(t, C, b + 400, 110)                  # 峭壁原圖 → 過渡 2
    return seam(t, A, b + 1030, 110)              # 過渡 2 → 舊牆
for n, f in ((5, lambda: loop(5)), (7, lambda: loop(7)), (17, room17)):
    o = np.clip(f(), 0, 255).astype(np.uint8); cv2.imwrite(os.path.join(D, f'strip_{n}.png'), o); print(n, o.shape)
