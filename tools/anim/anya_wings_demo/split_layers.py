# 安雅雙紫燄翼：把定稿圖拆成「身體／後翼／前翼／亮紋」四層，給 index.html 的混合版樣本用（12-25 A.L.）
# 用法：python -X utf8 tools/anim/anya_wings_demo/split_layers.py
import numpy as np, cv2, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', '..', '..', 'resources', 'ci', '_anya_wings', 'anya_ni_wings_nogold_v2.png')
im = np.array(Image.open(SRC).convert('RGBA')).astype(np.float32)
H, W = im.shape[:2]
r, g, b, a = [im[..., i] / 255 for i in range(4)]
mx = np.maximum(np.maximum(r, g), b); mn = np.minimum(np.minimum(r, g), b)
s = (mx - mn) / (mx + 1e-6); d = mx - mn + 1e-6
h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
purple = ((a > .05) & (h > .70) & (h < .92) & (s > .35)).astype(np.uint8)

# 補上亮紋（白紫、低彩度）造成的裂縫，去掉頭髮邊緣的零星雜點
k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
n, lab, st, _ = cv2.connectedComponentsWithStats(purple, 8)
keep = np.zeros_like(purple)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] > 800: keep[lab == i] = 1
# 亮紋＝被紫色包住的細縫：只補「四面都是翼」的洞（閉運算），不另外抓亮色（會吃到頭髮與金邊）
wing = cv2.morphologyEx(keep, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
hair_gold = (s < .30) | ((h < .70) | (h > .92)) & (s > .30)          # 淺色頭髮／白衣、金邊棕皮
wing = (wing & ~(hair_gold & (keep == 0) & (mx < .80))).astype(np.uint8)
# 身體只留最大的那一塊；翼外圍漂著的白色亮紋碎片歸回翼
bodym = ((a > .3) & (wing == 0)).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(bodym, 8)
small = np.isin(lab, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] < 20000])   # 前翼把身體切成上下兩塊，大塊都留
wing = (wing | ((bodym > 0) & small)).astype(np.uint8)
# 翼內被包住的小洞補滿
inv = (1 - wing).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(inv, 4)
for i in range(1, n):
    x, y, w_, h_, ar = st[i]
    if ar < 2500 and x > 0 and y > 0 and x + w_ < W and y + h_ < H: wing[lab == i] = 1
wa = np.minimum(a, wing.astype(np.float32))          # 翼的 alpha（沿用原圖的邊）

# 前翼＝繞過腿前那一段（畫面下方那條帶），其餘是身後
yy, xx = np.mgrid[0:H, 0:W]
front = (yy > 545) & (xx > 140) & (xx < 1320)
def save(alpha, name, rgb=None):
    o = np.zeros((H, W, 4), np.uint8); o[..., :3] = (im[..., :3] if rgb is None else rgb).astype(np.uint8)
    o[..., 3] = (alpha * 255).clip(0, 255).astype(np.uint8)
    Image.fromarray(o).save(os.path.join(HERE, name), optimize=True)
save(wa * (~front), 'wing_back.png')
save(wa * front, 'wing_front.png')
# 亮紋：翼裡面最亮的那些線，給程式做脈動加亮
v = (mx - .55) / .4
save(np.clip(v, 0, 1) * (s < .7) * wa, 'veins.png')
# 身體＝原圖扣掉翼
save(a * (1 - wing), 'body.png')
print('wing %', wing.mean() * 100, 'front %', (wa * front > .1).mean() * 100)
