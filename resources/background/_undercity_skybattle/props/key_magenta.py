"""洋紅底去背：洋紅度 m=min(R,B)-G → alpha，邊緣用背景色反解前景色（去洋紅溢色），再依空欄拆成單件。
用法：py key_magenta.py raw.png outprefix"""
import sys, numpy as np
from PIL import Image
src, pre = sys.argv[1], sys.argv[2]
a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
K = np.median(np.concatenate([a[:8,:8].reshape(-1,3), a[:8,-8:].reshape(-1,3)]), axis=0)
m = np.minimum(a[...,0], a[...,2]) - a[...,1]
lo, hi = 30.0, min(K[0], K[2]) - K[1] - 15
al = 1 - np.clip((m - lo) / (hi - lo), 0, 1)
fg = a.copy(); w = al[..., None]
fg = np.where(w > 0.02, (a - (1 - w) * K) / np.maximum(w, 0.02), 0)
fg = np.clip(fg, 0, 255)
# 殘留洋紅溢色：前景不准 min(R,B) > G+40
spill = np.minimum(fg[...,0], fg[...,2]) - fg[...,1] - 6
fix = spill > 0
fg[...,0] -= np.where(fix, spill, 0); fg[...,2] -= np.where(fix, spill, 0)
rgba = np.dstack([np.clip(fg,0,255), al*255]).astype(np.uint8)
Image.fromarray(rgba).save(pre + '_all.png')
col = (al > 0.5).sum(0) > 0
segs, on = [], None
for x, c in enumerate(list(col) + [False]):
    if c and on is None: on = x
    if not c and on is not None:
        if x - on > 20: segs.append((on, x))
        on = None
for i, (x0, x1) in enumerate(segs):
    sub = rgba[:, max(0,x0-4):x1+4]
    ys = np.where((sub[...,3] > 8).any(1))[0]
    sub = sub[ys[0]:ys[-1]+1]
    Image.fromarray(sub).save(f'{pre}_{chr(97+i)}.png'); print(pre, chr(97+i), sub.shape[1], 'x', sub.shape[0])
print('K', K, 'semi-transparent px', int(((al>0.02)&(al<0.98)).sum()))
