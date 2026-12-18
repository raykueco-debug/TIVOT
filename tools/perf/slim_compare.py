# -*- coding: utf-8 -*-
"""瘦身候選（效能副理，12-16）：把動檔照倍率＋逐格裁邊壓成 q88（比原檔大就往下降，同 slim_clip）放進 _review/slim_cmp/<名>/q88/，線上那份不動。
給 tools/enemy_review/slim_cmp.html 新舊並排。已瘦過（有 res）的略過。
用法：py -X utf8 tools/perf/slim_compare.py <scale> <動檔名>…   （data.json 累加，可分次跑）"""
import io, json, os, sys
import numpy as np
from PIL import Image
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'resources', 'enemy', 'anim')
scale = float(sys.argv[1])   # 名字後面可接 :a-b ＝這幾格不裁（片框正在放大的那段，padding 跟不上 CSS 過場）
out = os.path.join(A, '_review', 'slim_cmp', 'data.json')
meta = json.load(open(out, encoding='utf8')) if os.path.exists(out) else {}
for n in sys.argv[2:]:
    n, _, keep = n.partition(':'); ka, kb = map(int, keep.split('-')) if keep else (1, 0)
    j = json.load(open(os.path.join(A, n, 'anim.json'), encoding='utf8'))
    if j.get('res'): print(n, '已瘦過，略過'); continue
    W, H = j['px']; N = j['frames']; rects = []; qs = []; now = 0.7 if W * H > 600000 else 1; org = new = area = 0; d = os.path.join(A, '_review', 'slim_cmp', n, 'q88'); os.makedirs(d, exist_ok=True)
    pre = j.get('rects')   # 12-18：動畫端已經逐格裁過邊的片（anim.json 有 rects，格圖＝那一塊）⇒ 只縮不重裁，rects 照抄；手機解碼現況照格圖實際大小算
    nowA = 0
    for i in range(N):
        f = os.path.join(A, n, 'frame_%02d.webp' % i); org += os.path.getsize(f); im = Image.open(f).convert('RGBA')
        if pre:
            t = im.convert('RGBa').resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS).convert('RGBA'); p = os.path.join(d, 'frame_%02d.webp' % i)
            for q in (88, 84, 80, 75, 70, 65, 60):
                b = io.BytesIO(); t.save(b, 'WEBP', quality=q, method=4)
                if b.tell() <= os.path.getsize(f): break
            qs.append(q); open(p, 'wb').write(b.getvalue()); new += os.path.getsize(p)
            rects.append(pre[i]); area += t.width * t.height; nowA += round(im.width * now) * round(im.height * now); continue
        ys, xs = np.nonzero(np.asarray(im)[..., 3] > 0)
        if not len(xs): xs = ys = np.array([0])   # 整格透明（倒地片尾）
        x0, y0 = max(0, int(xs.min()) - 1), max(0, int(ys.min()) - 1); w, h = min(W, int(xs.max()) + 2) - x0, min(H, int(ys.max()) + 2) - y0
        if ka <= i <= kb: x0, y0, w, h = 0, 0, W, H
        t = im.crop((x0, y0, x0 + w, y0 + h)).convert('RGBa').resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS).convert('RGBA')
        p = os.path.join(d, 'frame_%02d.webp' % i); 
        for q in (88, 84, 80, 75, 70, 65, 60):
            b = io.BytesIO(); t.save(b, 'WEBP', quality=q, method=4)
            if b.tell() <= os.path.getsize(f): break
        qs.append(q); open(p, 'wb').write(b.getvalue()); new += os.path.getsize(p)
        rects.append([x0, y0, w, h]); area += t.width * t.height
    meta[n] = dict(scale=scale, frames=N, fps=j['fps'], px=[W, H], seq=j.get('seq'), holds=j.get('holds'), rects=rects, orig=bool(pre), size=[org, new], dec=[(nowA if pre else N * round(W * now) * round(H * now)) * 4, area * 4])
    print(n, 'x%.2f' % scale, '檔案 %.2f → %.2f MB' % (org / 1e6, new / 1e6), '解碼（手機現況→新）%.0f → %.0f MB' % ((nowA if pre else N * W * H * now * now) * 4 / 1048576, area * 4 / 1048576), 'q', min(qs), sum(qs) // N, flush=True)
json.dump(meta, open(out, 'w', encoding='utf8'))
