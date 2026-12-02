# 王座徘徊者 KF → Wan 輸入（natali rule 10：GPT 關鍵格先對色到相鄰那一格 A，再與 A 用同一個外框裁切）
# 用法：python prep_wan.py   → 輸出 wan/<名>_A.png、wan/<名>_B.png
import os, sys
import numpy as np
from PIL import Image
import cv2
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'wan'); os.makedirs(OUT, exist_ok=True)
PAIRS = {   # 名 → (A, B)
    'chase_claw':  ('dragon_chase_A_wide.png',  'dragon_chase_B_claw_wide.png'),
    'chase_bite':  ('dragon_chase_A_wide.png',  'dragon_chase_B_bite_wide.png'),
    'throne_claw': ('dragon_throne_A_wide.png', 'dragon_throne_B_claw_wide.png'),
    'throne_blunt':('dragon_throne_A_wide.png', 'dragon_throne_B_blunt_wide.png'),
}
def lab(im):
    a = np.asarray(im).astype(np.float32) / 255
    return cv2.cvtColor(a[..., :3], cv2.COLOR_RGB2LAB), a[..., 3]
def match(A, B):
    la, aa = lab(A); lb, ab = lab(B)
    ma, mb = aa > 0.9, ab > 0.9
    o = lb.copy()
    for c in range(3):
        mu_a, sd_a = la[..., c][ma].mean(), la[..., c][ma].std()
        mu_b, sd_b = lb[..., c][mb].mean(), lb[..., c][mb].std()
        o[..., c] = (lb[..., c] - mu_b) / (sd_b + 1e-6) * sd_a + mu_a
    rgb = np.clip(cv2.cvtColor(o, cv2.COLOR_LAB2RGB), 0, 1)
    out = np.dstack([rgb, ab]) * 255
    return Image.fromarray(out.round().astype(np.uint8), 'RGBA'), (la[..., 0][ma].mean(), lb[..., 0][mb].mean())
def main():
  for name, (fa, fb) in PAIRS.items():
      A = Image.open(os.path.join(HERE, fa)).convert('RGBA'); B = Image.open(os.path.join(HERE, fb)).convert('RGBA')
      B2, (La, Lb) = match(A, B)
      ims = [A.copy(), B2]
      bbs = [im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox() for im in ims]
      u = (min(x[0] for x in bbs), min(x[1] for x in bbs), max(x[2] for x in bbs), max(x[3] for x in bbs))
      for im in ims:   # 四角補幾乎透明的點（alpha 12 > 門檻 8）＝ tivot_wan 的 to_green 用同一個外框裁（同 align_bbox.py）
          for x, y in ((u[0], u[1]), (u[2]-1, u[1]), (u[0], u[3]-1), (u[2]-1, u[3]-1)):
              if im.getpixel((x, y))[3] <= 8: im.putpixel((x, y), (0, 0, 0, 12))
      ims[0].save(os.path.join(OUT, f'{name}_A.png')); ims[1].save(os.path.join(OUT, f'{name}_B.png'))
      print(f'{name}: L* A={La:.1f} B={Lb:.1f}→對齊  union={u}')

if __name__ == '__main__':
    main()
