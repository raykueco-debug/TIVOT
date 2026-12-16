# -*- coding: utf-8 -*-
"""瘦身候選（效能副理，12-16）：把動檔照 0.7 倍＋逐格裁邊壓成幾種品質放進 _review/slim_cmp/，線上那份不動。
給 tools/enemy_review/treedragon_slim.html 並排比對。用法：py -X utf8 tools/perf/slim_compare.py <scale> <動檔名>…"""
import io, json, os, sys
import numpy as np
from PIL import Image
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'resources', 'enemy', 'anim')
scale = float(sys.argv[1]); meta = {}
for n in sys.argv[2:]:
    j = json.load(open(os.path.join(A, n, 'anim.json'), encoding='utf8')); W, H = j['px']; N = j['frames']; rects = []; size = {'org': 0, 'q88': 0, 'q80': 0}; area = 0
    for i in range(N):
        f = os.path.join(A, n, 'frame_%02d.webp' % i); size['org'] += os.path.getsize(f); im = Image.open(f).convert('RGBA')
        a = np.asarray(im)[..., 3]; ys, xs = np.nonzero(a > 0)
        if not len(xs): xs = ys = np.array([0])   # 整格透明（倒地片尾）
        x0, y0 = max(0, int(xs.min()) - 1), max(0, int(ys.min()) - 1); w, h = min(W, int(xs.max()) + 2) - x0, min(H, int(ys.max()) + 2) - y0
        t = im.crop((x0, y0, x0 + w, y0 + h)).convert('RGBa').resize((round(w * scale), round(h * scale)), Image.LANCZOS).convert('RGBA')
        rects.append([x0, y0, w, h]); area += t.width * t.height
        for q in (88, 80):
            d = os.path.join(A, '_review', 'slim_cmp', n, 'q%d' % q); os.makedirs(d, exist_ok=True); p = os.path.join(d, 'frame_%02d.webp' % i)
            t.save(p, 'WEBP', quality=q, method=4); size['q%d' % q] += os.path.getsize(p)
    meta[n] = dict(frames=N, fps=j['fps'], px=[W, H], seq=j.get('seq'), holds=j.get('holds'), rects=rects, size=size, dec=[N * W * H * 4, area * 4])
    print(n, {k: round(v / 1e6, 2) for k, v in size.items()}, 'MB 解碼', round(N * W * H * 4 / 1048576), '→', round(area * 4 / 1048576), flush=True)
json.dump(meta, open(os.path.join(A, '_review', 'slim_cmp', 'data.json'), 'w'))
