# -*- coding: utf-8 -*-
"""近景房屋清單（ver -3397，方案 C）。

輸入：城的插畫（JOB 的 src）＋同構圖的屋頂遮罩（GPT 在同一張圖上把每棟建築的屋頂塗成純洋紅 #FF00FF）。
輸出：city/<dst>_houses.json —— 一棟一個矩形 {u,v,L,W,a,h}，座標是平面圖的 −1..1（與 _mass.json 同一套，
      見 build_city.py 的裁切框：插畫 alpha≥128 的外框），L＝屋脊方向長、W＝寬（都是 −1..1 的比例），
      a＝屋脊方向（0＝沿 u，1＝沿 v），h＝相對高度（0..1，乘 planTall）。
⚠ 為什麼不用 _mass.json 的街廓：那是「比鄰居暗」抽出來的，雪景插畫上抓到的是大街、廣場、樹林與岩石，
  房子反而沒抓到（實測雪都 189 塊幾乎全落在非建築上）。屋頂遮罩直接說哪裡是房子。
⚠ L 形／ㄇ 形的街屋：貪婪地取「完全落在遮罩內的最大矩形」，扣掉再取，直到剩下的太小 —— 一翼一棟。
用法：python build_houses.py <src.png 或 city/<名>_plan.webp> <mask.png> <dst 前綴>
⚠ 等角視插畫（unsquash≠1）一定要拿 _plan.webp 去塗遮罩：原圖還沒反投影，位置會偏。
"""
import sys, json, os
import numpy as np
from PIL import Image
import cv2

src, msk, dst = sys.argv[1:4]
A = np.asarray(Image.open(src).convert('RGBA'))[:, :, 3]
if src.endswith('_plan.webp'):
    # 遮罩是在**平面圖本身**上畫的（已裁切、已反投影）——座標就是整張圖，不必再找裁切框
    x0, y0 = 0, 0; h, w = A.shape
else:
    ys, xs = np.where(A >= 128)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    w, h = x1 - x0, y1 - y0
M = np.asarray(Image.open(msk).convert('RGB')).astype(int)
mag = (M[..., 0] > 200) & (M[..., 2] > 200) & (M[..., 1] < 90)
mag = cv2.morphologyEx(mag.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(mag, 8)

def max_rect(b):
    """b：布林陣列。回傳完全為真的最大矩形 (x,y,w,h)。直方圖法。"""
    H, W = b.shape; hist = np.zeros(W, int); best = (0, 0, 0, 0, 0)
    for yy in range(H):
        hist = np.where(b[yy], hist + 1, 0); stack = []
        for xx in range(W + 1):
            cur = hist[xx] if xx < W else 0; start = xx
            while stack and stack[-1][1] >= cur:
                s, hh = stack.pop(); area = hh * (xx - s)
                if area > best[0]: best = (area, s, yy - hh + 1, xx - s, hh)
                start = s
            stack.append((start, cur))
    return best[1:]

K = max(w, h) / 1200.0               # 門檻依圖的解析度換算（雪都那張是 1200 px 級）
MIN = max(8, 60 * K * K)          # 像素面積：小於這個的殘塊不算一棟
MINS = max(3, 6 * K)              # 最短邊
out = []
for i in range(1, n):
    x, y, ww, hh, area = st[i]
    if area < MIN: continue
    b = (lab[y:y + hh, x:x + ww] == i)
    big = max(ww, hh)
    for _ in range(60):               # 街區連成一大片時要切很多次（東方泊地那種密集港城）
        rx, ry, rw, rh = max_rect(b)
        if rw * rh < MIN or min(rw, rh) < MINS: break
        b[ry:ry + rh, rx:rx + rw] = False
        cx, cy = x + rx + rw / 2, y + ry + rh / 2
        u = (cx - x0) / (w - 1) * 2 - 1; v = (cy - y0) / (h - 1) * 2 - 1
        along_u = rw >= rh
        L = (rw if along_u else rh) / (w - 1) * 2 if along_u else rh / (h - 1) * 2
        Wd = rh / (h - 1) * 2 if along_u else rw / (w - 1) * 2
        hv = min(1.0, 0.18 + 0.0016 * max(rw, rh) / K)   # 大棟（車站、教堂、宮殿）比較高
        out.append({'u': round(u, 4), 'v': round(v, 4), 'L': round(L, 4), 'W': round(Wd, 4),
                    'a': 0 if along_u else 1, 'h': round(hv, 3)})
json.dump({'n': len(out), 'b': out}, open(dst + '_houses.json', 'w', encoding='utf8'), separators=(',', ':'))
print('房屋 %d 棟（遮罩連通區 %d）→ %s_houses.json' % (len(out), n - 1, dst))
