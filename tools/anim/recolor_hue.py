"""把動畫格／立繪的某一段色相換成另一個色相（整組格子同一套參數，不會閃）。
用法：python tools/anim/recolor_hue.py <輸入資料夾或檔> <輸出資料夾或檔> <規則>...
  規則：from_lo:from_hi:to_hue[:sat_mul[:val_mul]]   色相單位 0~360；from_lo>from_hi 表示跨 0 度（例 330:25 ＝ 紅）
  只動彩度 > RECOLOR_SMIN（預設 0.28）的像素（骨白、線稿、灰不動）；邊界 8 度內漸變，不會出硬邊。alpha 原樣保留。
"""
import sys, os, glob
import numpy as np
from PIL import Image

def rgb2hsv(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = a.max(-1); mn = a.min(-1); d = mx - mn
    h = np.zeros_like(mx)
    m = d > 1e-6
    rr = m & (mx == r); gg = m & (mx == g) & ~rr; bb = m & ~rr & ~gg
    h[rr] = ((g - b)[rr] / d[rr]) % 6
    h[gg] = (b - r)[gg] / d[gg] + 2
    h[bb] = (r - g)[bb] / d[bb] + 4
    h *= 60
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    return h, s, mx

def hsv2rgb(h, s, v):
    h = (h % 360) / 60; i = np.floor(h).astype(int) % 6; f = h - np.floor(h)
    p = v * (1 - s); q = v * (1 - s * f); t = v * (1 - s * (1 - f))
    out = np.zeros(h.shape + (3,))
    for k, (a, b, c) in enumerate([(v, t, p), (q, v, p), (p, v, t), (p, q, v), (t, p, v), (v, p, q)]):
        m = i == k; out[m, 0] = a[m]; out[m, 1] = b[m]; out[m, 2] = c[m]
    return out

def band_w(h, lo, hi, feather=8.0):
    if lo <= hi: inside = np.minimum(h - lo, hi - h)
    else: inside = np.minimum((h - lo) % 360, (hi - h) % 360); inside = np.where(((h >= lo) | (h <= hi)), inside, -np.minimum(np.abs(h - lo), np.abs(h - hi)))
    return np.clip(0.5 + inside / (2 * feather), 0, 1)

def recolor(im, rules):
    a = np.asarray(im.convert('RGBA')).astype(np.float64) / 255
    rgb = a[..., :3]; h, s, v = rgb2hsv(rgb)
    S0 = float(os.environ.get('RECOLOR_SMIN', 0.28)); sw = np.clip((s - S0) / 0.12, 0, 1)   # 彩度門檻：骨白帶一點粉，要擋在外面
    nh, ns, nv = h.copy(), s.copy(), v.copy(); acc = np.zeros_like(h)
    for lo, hi, to, sm, vm in rules:
        w = band_w(h, lo, hi) * sw * (1 - acc)
        nh = np.where(w > 0, to, nh) if False else nh
        tgt_h = to; tgt_s = np.clip(s * sm, 0, 1); tgt_v = np.clip(v * vm, 0, 1)
        new = hsv2rgb(np.full_like(h, tgt_h), tgt_s, tgt_v)
        rgb = rgb * (1 - w[..., None]) + new * w[..., None]; acc += w
    out = np.concatenate([rgb, a[..., 3:]], -1)
    return Image.fromarray((np.clip(out, 0, 1) * 255).round().astype(np.uint8))

def parse(r):
    p = [float(x) for x in r.split(':')]
    return (p[0], p[1], p[2], p[3] if len(p) > 3 else 1.0, p[4] if len(p) > 4 else 1.0)

if __name__ == '__main__':
    src, dst, rules = sys.argv[1], sys.argv[2], [parse(r) for r in sys.argv[3:]]
    if os.path.isdir(src):
        os.makedirs(dst, exist_ok=True)
        for f in sorted(glob.glob(os.path.join(src, '*.webp')) + glob.glob(os.path.join(src, '*.png'))):
            o = os.path.join(dst, os.path.basename(f)); im = recolor(Image.open(f), rules)
            im.save(o, 'WEBP', quality=85, alpha_quality=90, method=6) if o.endswith('.webp') else im.save(o)
        for j in glob.glob(os.path.join(src, '*.json')):
            open(os.path.join(dst, os.path.basename(j)), 'wb').write(open(j, 'rb').read())
    else:
        recolor(Image.open(src), rules).save(dst)
    print('ok', dst)
