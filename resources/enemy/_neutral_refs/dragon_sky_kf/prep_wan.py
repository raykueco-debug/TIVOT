# 王座徘徊者 空戰兩形態 KF → Wan 輸入（natali rule 10：B 對色到 A，再與 A 同外框裁切；做法同 dragon_kf/prep_wan.py）
# 用法：python prep_wan.py → wan/<名>_A.png、wan/<名>_B.png
import os
import numpy as np
from PIL import Image
import cv2
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'wan'); os.makedirs(OUT, exist_ok=True)
PAIRS = {   # 名 → (A, B)
    'front_dive': ('dragon_front_A.png',    'dragon_front_B_bite.png'),     # 第一形態 A 攻擊
    'front_wing': ('dragon_front_A.png',    'dragon_front_B_wing.png'),     # 第一形態 D 延時
    'sky_fold':   ('dragon_sky_A_wide.png', 'dragon_sky_B_wingfold.png'),   # 第四型態 A 攻擊（收翅→突然張開，接程式光束）
    'sky_claw':   ('dragon_sky_A_wide.png', 'dragon_sky_B_claw.png'),       # 第四型態 D／M 候選
    'sky_bite':   ('dragon_sky_A_wide.png', 'dragon_sky_B_bite.png'),       # 第四型態 D／M 候選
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
    return Image.fromarray((np.dstack([rgb, ab]) * 255).round().astype(np.uint8), 'RGBA'), (la[..., 0][ma].mean(), lb[..., 0][mb].mean())
for name, (fa, fb) in PAIRS.items():
    A = Image.open(os.path.join(HERE, fa)).convert('RGBA'); B = Image.open(os.path.join(HERE, fb)).convert('RGBA')
    B2, (La, Lb) = match(A, B)
    ims = [A.copy(), B2]
    bbs = [im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox() for im in ims]
    u = (min(x[0] for x in bbs), min(x[1] for x in bbs), max(x[2] for x in bbs), max(x[3] for x in bbs))
    for im in ims:
        for x, y in ((u[0], u[1]), (u[2]-1, u[1]), (u[0], u[3]-1), (u[2]-1, u[3]-1)):
            if im.getpixel((x, y))[3] <= 8: im.putpixel((x, y), (0, 0, 0, 12))
    ims[0].save(os.path.join(OUT, f'{name}_A.png')); ims[1].save(os.path.join(OUT, f'{name}_B.png'))
    print(f'{name}: L* A={La:.1f} B={Lb:.1f}  union={u}')
