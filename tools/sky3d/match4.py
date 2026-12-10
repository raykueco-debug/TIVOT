"""四視圖色調對齊：把 GPT 四視圖的主體色（LAB 均值／標準差）對到已定稿的 2D 圖。
用法：python tools/sky3d/match4.py <四視圖.png> <參考圖(真alpha)> <輸出.png>
只動主體（白底不動）；GPT 出圖常偏亮偏飽和，3D 要與 2D 同色才用這支。"""
import sys
import numpy as np
from PIL import Image
M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]]); W = np.array([0.95047, 1.0, 1.08883])
def lab(c):
    l = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92); x = l @ M.T / W
    f = np.where(x > 0.008856, np.cbrt(x), 7.787 * x + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)
def rgb(L):
    fy = (L[..., 0] + 16) / 116; f = np.stack([fy + L[..., 1] / 500, fy, fy - L[..., 2] / 200], -1)
    x = np.where(f ** 3 > 0.008856, f ** 3, (f - 16 / 116) / 7.787) * W; l = x @ np.linalg.inv(M).T
    return np.clip(np.where(l > 0.0031308, 1.055 * np.clip(l, 0, None) ** (1 / 2.4) - 0.055, 12.92 * l), 0, 1)
src, ref, out = sys.argv[1:4]
a = np.asarray(Image.open(src).convert('RGB')).astype(float) / 255
r = np.asarray(Image.open(ref).convert('RGBA')).astype(float) / 255
m = a.min(-1) < 0.93; rm = r[..., 3] > 0.9
la = lab(a); fa = la[m]; fr = lab(r[..., :3])[rm]
ma, sa = fa.mean(0), fa.std(0) + 1e-6; mr, sr = fr.mean(0), fr.std(0)
k = sr / sa; k[0] = np.clip(k[0], 0.7, 1.3)
o2 = rgb((la - ma) * k + mr)
w = np.clip((0.97 - a.min(-1)) / 0.04, 0, 1)[..., None]
o = a * (1 - w) + o2 * w
Image.fromarray((o * 255).round().astype(np.uint8)).save(out)
print('ok', np.round(ma, 1), '->', np.round(mr, 1))
