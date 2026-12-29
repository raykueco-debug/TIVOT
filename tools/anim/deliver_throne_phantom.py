"""暴走安雅 D（12-29 A.L.「d用王座徘徊者光束 陸戰型態」）：王座徘徊者覺醒態的光束橫掃片 → 幻影用的兩支。
身體＝原片第 0～55 格縮小裁邊；光束層＝白心＋橘色火邊（從白心往外長、限定距離與顏色，不吃到骨頭），疊在安雅前面。框相同。"""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
A = 'resources/enemy/anim/'; SRC = A+'mon_dragon_v1_unsealed_wide_atk_v1/'; B = A+'mon_dragon_v1_unsealed_beam_ph_v1/'; F = A+'mon_dragon_v1_unsealed_beam_ph_front_v1/'
j = json.load(open(SRC+'anim.json', encoding='utf8')); LAST = 55; W, H = j['px']; yy, xx = np.mgrid[-8:9, -8:9]; disk = lambda r: yy*yy+xx*xx <= r*r
def save(D, im, n, k, rects):
    a = np.asarray(im)[..., 3]; ys, xs = np.where(a > 4)
    x0, y0, x1, y1 = (xs.min(), ys.min(), xs.max()+1, ys.max()+1) if len(xs) else (0, 0, 2, 2)
    c = im.crop((x0, y0, x1, y1)); pm = np.asarray(c).astype(np.float32); pm[..., :3] *= pm[..., 3:]/255   # 預乘再縮，邊緣不帶髒色
    q = [Image.fromarray(pm[..., i]).resize((max(2, round((x1-x0)*k)), max(2, round((y1-y0)*k))), Image.BOX if k <= .5 else Image.LANCZOS) for i in range(4)]
    o = np.stack([np.asarray(v) for v in q], -1); o[..., :3] = o[..., :3]*255/np.maximum(o[..., 3:], 1); Image.fromarray(np.clip(o, 0, 255).astype(np.uint8)).save(f'{D}frame_{n:02d}.webp', quality=86, method=6)
    rects.append([int(x0), int(y0), int(x1-x0), int(y1-y0)])
rb, rf = [], []
for D in (B, F): os.makedirs(D, exist_ok=True)
for i in range(LAST+1):
    im = Image.open(f'{SRC}frame_{i:02d}.webp').convert('RGBA'); a = np.asarray(im).astype(np.float32); save(B, im, i, 0.7, rb)
    out = a.copy(); out[..., 3] = 0
    if 11 <= i <= 51:
        r, g, b, al = (a[..., n] for n in range(4)); P = 80; pad = lambda m: np.pad(m, P, mode='edge')
        core = nd.binary_opening(pad((np.minimum(np.minimum(r, g), b) > 232) & (al > 150)), disk(7)); lab, n = nd.label(core)
        if n: sz = nd.sum(core, lab, range(1, n+1)); core = lab == 1+int(np.argmax(sz))
        if core.any():
            fire = pad((al > 40) & (r > 215) & (r-b > 8) & (g > 110) & (r-g < 130)) | core
            near = nd.distance_transform_edt(~core) < 62
            m = nd.binary_opening(fire & near, disk(5)); lab, n = nd.label(m | core); m = np.isin(lab, np.unique(lab[core])); m = nd.binary_fill_holes(m)
            out[..., 3] = al*np.clip((nd.gaussian_filter(m.astype(np.float32), 4)-0.35)/0.5, 0, 1)[P:-P, P:-P]
    save(F, Image.fromarray(out.astype(np.uint8)), i, 0.5, rf)
for D, r, k in ((B, rb, 0.7), (F, rf, 0.5)): json.dump({**{q: j[q] for q in ('canvas', 'box', 'fps', 'loop', 'px')}, 'frames': LAST+1, 'res': k, 'rects': r}, open(D+'anim.json', 'w'))
