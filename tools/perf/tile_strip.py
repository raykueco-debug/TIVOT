# -*- coding: utf-8 -*-
"""
空戰長捲軸切段（效能副理，12-16 Ray「背景也要瘦」）
整條 9400×1024 一次解碼要 37 MB，畫面上同時只看得到約一成 ⇒ 切成 --n 段，enemy.js 只掛畫面附近那幾段。
  · 每段右邊多帶 PAD 欄（下一段的頭幾欄，末段接回第 0 段）⇒ 兩段疊著放，縮放後接縫不透光。
  · 輸出 undercity_skybattle/tiles/uc_room_<間>_t<k>.webp；原本那一條留著當來源（不進下載清單，tools/offline_list.py）。
  · 印出 config `skyBattle.undercity.rooms` 那一間要寫的 `tiles:{ n, w }`（w＝原條寬，段界＝floor(k*w/n)，播放端同一條式子）。
換了長捲軸（uc_room_N.webp）之後要重跑：py -X utf8 tools/perf/tile_strip.py [間…]
"""
import argparse, glob, io, os, re
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'resources', 'background', 'undercity_skybattle')
PAD = 4
ap = argparse.ArgumentParser(); ap.add_argument('rooms', nargs='*'); ap.add_argument('--n', type=int, default=8); ap.add_argument('--q', type=int, default=82)
a = ap.parse_args(); os.makedirs(os.path.join(D, 'tiles'), exist_ok=True)
rooms = a.rooms or sorted((re.search(r'uc_room_(\d+)', f).group(1) for f in glob.glob(os.path.join(D, 'uc_room_*.webp'))), key=int)
T0 = T1 = 0
for r in rooms:
    src = os.path.join(D, 'uc_room_%s.webp' % r); im = Image.open(src); md = 'RGBA' if im.mode == 'RGBA' else 'RGB'; im = np.asarray(im.convert(md)); H, W = im.shape[:2]
    if W < 4 * H: print(r, '不是長條，略過', (W, H)); continue
    out = 0; err = 0.0
    for k in range(a.n):
        x0, x1 = k * W // a.n, (k + 1) * W // a.n
        t = np.take(im, np.arange(x0, x1 + PAD) % W, axis=1)
        b = io.BytesIO(); Image.fromarray(t).save(b, 'WEBP', quality=a.q, method=6); out += b.tell()
        err += ((np.asarray(Image.open(b).convert(md)).astype(np.float32) - t) ** 2).mean()
        open(os.path.join(D, 'tiles', 'uc_room_%s_t%d.webp' % (r, k)), 'wb').write(b.getvalue())
    T0 += os.path.getsize(src); T1 += out
    print('%s: tiles:{ n:%d, w:%d }  %.2f → %.2f MB  PSNR %.1f dB' % (r, a.n, W, os.path.getsize(src) / 1e6, out / 1e6, 10 * np.log10(65025 / (err / a.n))), flush=True)
print('合計 %.1f → %.1f MB' % (T0 / 1e6, T1 / 1e6))
