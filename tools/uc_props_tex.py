"""地下古城擺設物的貼圖圖集（-3431）：2×2，每格 1024 —— 0 柱石紋／1 方石紋／2 崩落岩塊／3 夯土牆。
來源是 GPT 平光可平鋪貼圖（左右兩半、中間白線），放在 resources/background/_uc_props/。
飛行頁 GL_PROP_FS 以 vMat（0..3）選格：x＝mat%2、y＝mat/2。"""
from PIL import Image
import numpy as np
SRC = 'resources/background/_uc_props/'
def halves(p):
    im = Image.open(SRC + p).convert('RGB'); a = np.asarray(im).astype(int); W = im.width
    white = np.where((a[:, :, :].min(axis=2) > 235).mean(axis=0) > 0.8)[0]          # 中間那條白線
    mid = white[(white > W * 0.3) & (white < W * 0.7)]
    l, r = (mid.min(), mid.max()) if len(mid) else (W // 2 - 6, W // 2 + 6)
    return [im.crop((3, 3, l - 3, im.height - 3)).resize((1024, 1024), Image.LANCZOS),
            im.crop((r + 4, 3, W - 3, im.height - 3)).resize((1024, 1024), Image.LANCZOS)]
T = halves('ucprops_tex_v1.png') + halves('ucprops_tex_v2_rock_mud.png')
out = Image.new('RGB', (2048, 2048))
for k, t in enumerate(T): out.paste(t, ((k % 2) * 1024, (k // 2) * 1024))
out.save('flight/models/ucprops/tex.webp', quality=88)
print('ok', out.size)
