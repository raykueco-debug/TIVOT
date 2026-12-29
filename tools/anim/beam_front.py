"""從動作片拆出「只有光束」的前景層（12-29 A.L. 暴走安雅 A：「光束應該要在安雅圖層之上」）。
用法：py -X utf8 tools/anim/beam_front.py <來源夾> <目的夾> <最後一格>
光束＝近白、低彩度、夠粗的連通塊（開運算去掉骨頭與細閃電），邊緣磨平後羽化。框與來源完全相同，兩層疊起來對得上。"""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage as nd
src, dst, last = sys.argv[1], sys.argv[2], int(sys.argv[3])
os.makedirs(dst, exist_ok=True)
j = json.load(open(f'{src}/anim.json', encoding='utf8')); res = j.get('res', 1); W, H = j['px']
rects = []; yy, xx = np.mgrid[-6:7, -6:7]
for i in range(last+1):
    im = Image.open(f'{src}/frame_{i:02d}.webp').convert('RGBA'); a = np.asarray(im).astype(np.float32)
    rgb, al = a[..., :3], a[..., 3]; mn = rgb.min(2)
    solid = (mn > 236) & (al > 150)
    core = nd.binary_opening(np.pad(solid, 12, mode='edge'), yy*yy+xx*xx <= 36, iterations=1)   # 補邊：出框的光束不被侵蝕
    lab, n = nd.label(core)
    if n:
        sz = nd.sum(core, lab, range(1, n+1)); core = np.isin(lab, [k+1 for k, s in enumerate(sz) if s > 500])
    g = nd.gaussian_filter(core.astype(np.float32), 3)[12:-12, 12:-12]   # 邊緣磨平：骨頭沾上的毛刺不跟著走
    out = 255*np.clip((g-0.3)/0.45, 0, 1); rgb = np.where(solid[..., None], rgb, 252)
    A = out.astype(np.uint8); ys, xs = np.where(A > 4)
    o = np.dstack([rgb.astype(np.uint8), A]); rx, ry, rw, rh = j['rects'][i]
    if len(xs): x0, y0, x1, y1 = xs.min(), ys.min(), xs.max()+1, ys.max()+1
    else: x0 = y0 = 0; x1 = y1 = 2
    kx, ky = rw/im.width, rh/im.height
    rects.append([round(rx+x0*kx, 2), round(ry+y0*ky, 2), round((x1-x0)*kx, 2), round((y1-y0)*ky, 2)])
    Image.fromarray(o[y0:y1, x0:x1]).save(f'{dst}/frame_{i:02d}.webp', quality=85, method=6)
j.update(frames=last+1, rects=rects); j.pop('seq', None)
json.dump(j, open(f'{dst}/anim.json', 'w', encoding='utf8'))
