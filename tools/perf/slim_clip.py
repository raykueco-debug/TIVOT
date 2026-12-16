# -*- coding: utf-8 -*-
"""
動畫格瘦身（效能副理，12-07 Ray：「逐格先無損壓縮」「降解析要做到肉眼難辨但有省到」「兩個都做」）

對一支動畫資料夾（anim.json＋frame_NN.webp）做兩件事，**寫回原資料夾**（原檔先備份到 resources/_originals/）：
  1. 降解析：每一格縮成原圖的 --scale 倍（LANCZOS，預乘 alpha 再縮，邊緣不會滲白／滲黑）。
  2. 逐格裁邊（--crop）：每一格各自裁掉透明的四邊，只存看得到的那一塊。
     anim.json 記 `rects`：每一格那一塊在**原圖像素座標**裡的 [x, y, w, h]；播放端用 padding 把它放回原位（enemy.framePad）。
  · anim.json 的 `px` 照舊是**原圖尺寸**（box 的對應基準不變）；另記 `res`＝檔案相對原圖的倍率（enemy.frameScale 會扣掉它，執行時不再重複縮）。
  · 存檔先試**無損 WebP**；比原檔大就依序降到 q92 … q60，取第一個不超過原檔的（下載量不准變大）。
  · 已經瘦過的（anim.json 有 res）不會重做。

用法：py -X utf8 tools/perf/slim_clip.py <資料夾>... --scale 0.5 [--crop]
"""
import argparse, io, json, os, shutil, sys, time
from PIL import Image
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))

def slim(d, scale, crop, qmax=None):
    d = os.path.abspath(d)
    jp = os.path.join(d, 'anim.json'); j = json.load(open(jp, encoding='utf8'))
    if j.get('res'): print(os.path.basename(d), '已瘦過，略過'); return
    n = j['frames']
    bak = os.path.join(ROOT, 'resources', '_originals', os.path.relpath(d, os.path.join(ROOT, 'resources')))
    os.makedirs(bak, exist_ok=True)
    for i in range(n):   # 先把原檔全部備份；之後一律從備份讀（中途中斷重跑也不會拿縮過的再縮一次）
        if not os.path.exists(os.path.join(bak, 'frame_%02d.webp' % i)): shutil.copy2(os.path.join(d, 'frame_%02d.webp' % i), bak)
    f0 = Image.open(os.path.join(bak, 'frame_00.webp')); W, H = f0.size
    if j.get('px') and list(j['px']) != [W, H]: print(os.path.basename(d), 'px 與圖不符，略過', j['px'], (W, H)); return
    before = after = 0; rects = []; area0 = area1 = 0; lossy = [0]
    for i in range(n):
        fp = os.path.join(d, 'frame_%02d.webp' % i)
        src = os.path.join(bak, 'frame_%02d.webp' % i)
        before += os.path.getsize(src)
        im = Image.open(src).convert('RGBA')
        x0, y0, w, h = 0, 0, W, H
        if crop:
            a = np.asarray(im)[..., 3]; ys, xs = np.nonzero(a > 0)
            if len(xs): x0, y0 = max(0, xs.min() - 1), max(0, ys.min() - 1); w, h = min(W, xs.max() + 2) - x0, min(H, ys.max() + 2) - y0
            else: x0, y0, w, h = 0, 0, 1, 1
            im = im.crop((x0, y0, x0 + w, y0 + h)); rects.append([int(x0), int(y0), int(w), int(h)])
        tw, th = max(1, round(w * scale)), max(1, round(h * scale))
        if (tw, th) != im.size: im = im.convert('RGBa').resize((tw, th), Image.LANCZOS).convert('RGBA')
        lim = os.path.getsize(src)   # 下載量不准變大：依序試 無損 → q92 … q60，取第一個不超過原檔的
        for q in ([q for q in (92, 88, 84, 80, 75, 70, 65, 60) if q <= qmax] if qmax else (None, 92, 88, 84, 80, 75, 70, 65, 60)):
            buf = io.BytesIO()
            if q is None: im.save(buf, 'WEBP', lossless=True, quality=60, method=4, exact=False)
            else: im.save(buf, 'WEBP', quality=q, method=4)
            if buf.tell() <= lim: break
        if q is not None: lossy[0] += 1
        for k in range(20):   # Windows 偶發檔案鎖（防毒／索引正在掃剛寫的檔）：Errno 22，等一下再寫
            try:
                with open(fp, 'wb') as fh: fh.write(buf.getvalue())
                break
            except OSError:
                if k == 19: raise
                time.sleep(0.5)
        after += os.path.getsize(fp); area0 += W * H * scale * scale; area1 += tw * th
    if not os.path.exists(os.path.join(bak, 'anim.json')): shutil.copy2(jp, bak)
    j['px'] = [W, H]; j['res'] = scale
    if crop: j['rects'] = rects
    json.dump(j, open(jp, 'w', encoding='utf8'), ensure_ascii=False)
    full = W * H * 4 * n / 1048576
    print('%-40s %3d 格 ×%.2f%s  解碼 %.0f MB（原尺寸）→ %.0f MB  檔案 %.2f → %.2f MB  有損 %d 格' % (
        os.path.basename(d), n, scale, ' 裁邊' if crop else '', full, area1 * 4 / 1048576, before / 1e6, after / 1e6, lossy[0]))

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('dirs', nargs='+'); ap.add_argument('--scale', type=float, required=True)
    ap.add_argument('--crop', action='store_true'); ap.add_argument('--qmax', type=int, help='直接從這個有損品質起跳（要連檔案一起瘦時用，12-16）'); a = ap.parse_args()
    for d in a.dirs: slim(d, a.scale, a.crop, a.qmax)
