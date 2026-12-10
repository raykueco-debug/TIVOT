"""3D 貼圖用的四格「簡化色」：去細線＋減色（四格共用一套調色盤），輸出 <鍵>_cells_flat/。
用法：python tools/sky3d/flatcells.py <鍵> [色數=6] [中值濾波=7]
之後 bake.py 加 --cells _cells_flat。Ray 12-10：「顏色再簡化一些」——飛行距離上細線與漸層只會變成雜點。"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(__file__))
from bake import CELLS
key = sys.argv[1]; n = int(sys.argv[2]) if len(sys.argv) > 2 else 6; mf = int(sys.argv[3]) if len(sys.argv) > 3 else 7
src = os.path.join(CELLS, key + '_cells'); dst = os.path.join(CELLS, key + '_cells_flat'); os.makedirs(dst, exist_ok=True)
names = ['front', 'back', 'side', 'top']
ims = {k: Image.open(os.path.join(src, k + '.png')).convert('RGBA') for k in names}
sm = {k: im.convert('RGB').filter(ImageFilter.MedianFilter(mf)).filter(ImageFilter.MedianFilter(mf)) for k, im in ims.items()}
# 共用調色盤：四格主體像素拼一張去量化
px = np.concatenate([np.asarray(sm[k])[np.asarray(ims[k])[..., 3] > 128] for k in names])
px = px[np.random.default_rng(0).choice(len(px), min(len(px), 200000), replace=False)]
pal_img = Image.fromarray(px.reshape(-1, 1, 3)).quantize(n, method=Image.Quantize.MEDIANCUT)
for k in names:
    q = sm[k].quantize(palette=pal_img, dither=Image.Dither.NONE).convert('RGB').filter(ImageFilter.ModeFilter(int(os.environ.get("FLAT_MODE", 9))))
    o = Image.merge('RGBA', (*q.split(), ims[k].split()[3])); o.save(os.path.join(dst, k + '.png'))
print(key, 'flat', n, 'colors ->', dst)
