# -*- coding: utf-8 -*-
"""動作片瘦身成新資料夾（效能副理 12-29，尼莫全系列）：<片>/ → <片>_slim/，原片一個位元組都不動（要重剪從原片開始）。
  1. 停格併檔：位元組完全相同的格只存一張，anim.json 用 `seq`（第幾拍播第幾張）指回去 —— 每一拍的畫面、拍數、時間都跟原片一樣。
  2. 逐格裁透明邊（--nocrop 關）：記 `rects`，播放端用 padding 放回原位（enemy.framePad）。
  3. 降解析（--scale，預設 1＝不縮）：只給「遊戲載入時本來就會縮成 0.7」的大片用（config.tuning.frameRes.bigCap），把執行時那一次縮圖搬進檔案。記 `res`。
存檔：先試無損，比原檔大就 q96 往下，取第一個不超過原檔大小的；alpha 一律無損。每片印 PSNR（跟同尺寸的原圖比，只算看得見的像素）。
用法：py -X utf8 tools/perf/slim_seq.py [--scale 0.7] [--nocrop] <動檔資料夾>…"""
import argparse, hashlib, io, json, math, multiprocessing, os
import numpy as np
from PIL import Image
def one(job):
    """一格：裁邊＋（可選）縮＋存。回傳 (rect, 畫質, 位元組, 像素數, PSNR)。"""
    p, out, W, H, scale, crop, minq, nogrow = job; im = Image.open(p).convert('RGBA'); assert im.size == (W, H); rect = None
    if crop:
        ys, xs = np.nonzero(np.asarray(im)[..., 3] > 0); x0, y0, x1, y1 = 0, 0, W, H
        if len(xs): x0, y0, x1, y1 = max(0, int(xs.min()) - 1), max(0, int(ys.min()) - 1), min(W, int(xs.max()) + 2), min(H, int(ys.max()) + 2)
        if nogrow and scale == 1 and (x1 - x0) * (y1 - y0) > 0.95 * W * H: d = open(p, 'rb').read(); open(out, 'wb').write(d); return [0, 0, W, H], '原檔', len(d), W * H, 99   # 這一格本來就幾乎貼滿（留白不到 5%）：不重壓
        im = im.crop((x0, y0, x1, y1)); rect = [x0, y0, x1 - x0, y1 - y0]
    t = (max(1, round(im.width * scale)), max(1, round(im.height * scale)))
    if t != im.size: im = im.convert('RGBa').resize(t, Image.LANCZOS).convert('RGBA')   # 預乘 alpha 再縮：邊緣不滲色
    lim = os.path.getsize(p)
    if not crop and scale == 1: d = open(p, 'rb').read(); open(out, 'wb').write(d); return None, '原檔', len(d), W * H, 99   # 不裁不縮：位元組照搬，不重壓
    raw = open(p, 'rb').read(); LL = not nogrow or b'VP8L' in raw[:64]   # --nogrow：原檔是有損的就不試無損（一定更大）
    for q in [q for q in ('L', 96, 94, 92, 90, 88) if (q == 'L' and LL) or (q != 'L' and q >= minq)]:
        b = io.BytesIO(); im.save(b, 'WEBP', lossless=True, method=3) if q == 'L' else im.save(b, 'WEBP', quality=q, method=5, alpha_quality=100)
        if b.tell() <= lim: break
    open(out, 'wb').write(b.getvalue())
    x = np.asarray(im).astype(float); y = np.asarray(Image.open(io.BytesIO(b.getvalue())).convert('RGBA')).astype(float)
    m = x[..., 3:] / 255; e = (((x[..., :3] - y[..., :3]) * m) ** 2).sum() / max(1, m.sum() * 3)
    return rect, q, b.tell(), t[0] * t[1], 99 if e == 0 else 10 * math.log10(65025 / e)

SLIM_V = 2   # anim.json 的 `slim`：1＝12-30 以前瘦過的，2＝去重＋全部裁邊
def bbox(p):
    b = Image.open(p).convert('RGBA').getchannel('A').getbbox(); return (b[2] - b[0], b[3] - b[1]) if b else Image.open(p).size

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('dirs', nargs='+'); ap.add_argument('--scale', type=float, default=1); ap.add_argument('--nocrop', action='store_true'); ap.add_argument('--out'); ap.add_argument('--rel', help='搭 --out：照這個根目錄保留子資料夾'); ap.add_argument('--minq', type=int, default=88); ap.add_argument('--nogrow', action='store_true', help='整批用：留白不到 5%% 的格放原檔；有損的原檔不試無損'); ap.add_argument('--big', type=int, default=0, help='單格像素超過這個數、又沒寫 cap:0／resCap 的片縮 0.7（同 config.tuning.frameRes.bigCap 載入時縮的那一次）'); ap.add_argument('--mincrop', type=float, default=0, help='裁邊省不到這個比例就不裁（原檔照搬）'); a = ap.parse_args()
    pool = multiprocessing.Pool(max(2, os.cpu_count() // 2))
    for d in a.dirs:
        d = d.rstrip('/\\'); j = json.load(open(d + '/anim.json', encoding='utf8')); name = os.path.basename(d)
        if j.get('res') or j.get('rects'): print(name, '已有 res／rects，略過'); continue
        old = j.pop('seq', None); n = j['frames']; dst = os.path.join(a.out, a.rel and os.path.relpath(d, a.rel) or name + '_slim') if a.out else d + '_slim'; os.makedirs(dst, exist_ok=True)
        ids = {}; seq = []; src = []
        for i in range(n):
            p = '%s/frame_%02d.webp' % (d, i); h = hashlib.md5(open(p, 'rb').read()).hexdigest()
            if h not in ids: ids[h] = len(src); src.append(p)
            seq.append(ids[h])
        W, H = Image.open(src[0]).size
        if j.get('px') and list(j['px']) != [W, H]: print(name, 'px 與圖不符，略過'); continue
        crop = not a.nocrop; SC = 0.7 if (a.big and W * H > a.big and j.get('cap') != 0 and not j.get('resCap')) else a.scale
        if crop and a.mincrop and SC == 1:
            bb = pool.map(bbox, src); crop = 1 - sum(b[0] * b[1] for b in bb) / (W * H * len(src)) >= a.mincrop
        R = pool.map(one, [(p, '%s/frame_%02d.webp' % (dst, k), W, H, SC, crop, a.minq, a.nogrow) for k, p in enumerate(src)])
        rects = [r[0] for r in R if r[0]]; qs = {q: sum(1 for r in R if r[1] == q) for q in {r[1] for r in R}}; b1 = sum(r[2] for r in R); a1 = sum(r[3] for r in R); worst = min(r[4] for r in R)
        j['px'] = [W, H]; j['frames'] = len(src)
        if old: j['seq'] = [seq[k] for k in old]   # 本來就有停格表：兩層指標併成一層
        elif len(src) < n: j['seq'] = seq
        if SC != 1: j['res'] = SC
        if rects and not (SC == 1 and all(q[2:] == [W, H] for q in rects)): j['rects'] = rects
        j['slim'] = SLIM_V   # 做好的標記（tools/perf/slim_check.py 查沒標的）
        j['slimFrom'] = j.get('slimFrom') or name; json.dump(j, open(dst + '/anim.json', 'w', encoding='utf8'), ensure_ascii=False)
        print('%-32s 拍 %d 張 %d  解碼 %.0f→%.0f MB  檔案 %.2f→%.2f MB  畫質 %s  最差 PSNR %.1f' % (name, n, len(src), W * H * 4 * n / 1048576, a1 * 4 / 1048576, sum(os.path.getsize('%s/frame_%02d.webp' % (d, i)) for i in range(n)) / 1e6, b1 / 1e6, qs, worst))
