# -*- coding: utf-8 -*-
"""已經縮過（anim.json 有 res）、還沒逐格裁邊（沒有 rects）的動檔：只裁透明四邊、不再縮（效能副理 12-18，樹寄生龍出場片）。
寫回原資料夾，原檔先備份到 resources/_originals/（已有備份就不覆蓋）。
anim.json 補 `rects`＝每一格那一塊在**原圖像素座標**（px）裡的 [x,y,w,h]（＝檔案座標 ÷ res），播放端照 enemy.framePad 用 padding 放回原位。
存檔先試無損，比原檔大就 q95→q80 往下，取第一個不超過原檔的（下載量不准變大）。
用法：py -X utf8 tools/perf/crop_only.py <動檔資料夾>…"""
import io, json, os, shutil, sys
import numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
for d in sys.argv[1:]:
    d = os.path.abspath(d); jp = os.path.join(d, 'anim.json'); j = json.load(open(jp, encoding='utf8'))
    if j.get('rects') or not j.get('res'): print(os.path.basename(d), '已裁過或沒縮過，略過'); continue
    res = j['res']; n = j['frames']; bak = os.path.join(ROOT, 'resources', '_originals', os.path.relpath(d, os.path.join(ROOT, 'resources'))); os.makedirs(bak, exist_ok=True)
    for f in ['frame_%02d.webp' % i for i in range(n)] + ['anim.json']:
        if not os.path.exists(os.path.join(bak, f)): shutil.copy2(os.path.join(d, f), bak)
    rects = []; org = new = a0 = a1 = 0; qs = []
    for i in range(n):
        src = os.path.join(bak, 'frame_%02d.webp' % i); im = Image.open(src).convert('RGBA'); W, H = im.size; org += os.path.getsize(src); a0 += W * H
        ys, xs = np.nonzero(np.asarray(im)[..., 3] > 0)
        if not len(xs): xs = ys = np.array([0])
        x0, y0 = int(xs.min()), int(ys.min()); x1, y1 = int(xs.max()) + 1, int(ys.max()) + 1
        t = im.crop((x0, y0, x1, y1)); a1 += t.width * t.height
        for q in ('L', 95, 92, 88, 84, 80):
            b = io.BytesIO(); t.save(b, 'WEBP', lossless=True, method=4) if q == 'L' else t.save(b, 'WEBP', quality=q, method=4)
            if b.tell() <= os.path.getsize(src): break
        qs.append(q); open(os.path.join(d, 'frame_%02d.webp' % i), 'wb').write(b.getvalue()); new += b.tell()
        kx, ky = j['px'][0] / W, j['px'][1] / H   # 換算用「原圖÷檔案」的實際比例，不用 1/res（捨入會讓框超出原圖 ⇒ 負的 padding 整條被丟掉）
        rects.append([round(x0 * kx, 2), round(y0 * ky, 2), round((x1 - x0) * kx, 2), round((y1 - y0) * ky, 2)])
    j['rects'] = rects; json.dump(j, open(jp, 'w', encoding='utf8'), ensure_ascii=False)
    print(os.path.basename(d), '檔案 %.2f → %.2f MB' % (org / 1e6, new / 1e6), '解碼 %.0f → %.0f MB' % (a0 * 4 / 1e6, a1 * 4 / 1e6), '畫質', {q: qs.count(q) for q in set(qs)})
