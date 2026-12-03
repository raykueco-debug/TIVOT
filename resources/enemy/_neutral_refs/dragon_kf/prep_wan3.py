# 覺醒態（王座型）三種攻擊 → Wan 輸入（12-03：振翅暴風／強透視下砸爪擊／光束橫掃）
# 同 prep_wan.py：B 對色到 A、兩張用同一個外框（四角補 alpha 12 的點）
import os
from PIL import Image
from prep_wan import match, HERE, OUT
A_SRC = 'atkB/throne_A_ref.png'
PAIRS = {'throne_gust': 'atkB/throne_B_gust_gpt.png',
         'throne_claw2': 'atkB/throne_B_claw_gpt.png',
         'throne_beam': 'atkB/throne_B_beam_gpt2.png'}
for name, fb in PAIRS.items():
    A = Image.open(os.path.join(HERE, A_SRC)).convert('RGBA'); B = Image.open(os.path.join(HERE, fb)).convert('RGBA')
    B2, (La, Lb) = match(A, B)
    ims = [A, B2]
    bbs = [im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox() for im in ims]
    u = (min(x[0] for x in bbs), min(x[1] for x in bbs), max(x[2] for x in bbs), max(x[3] for x in bbs))
    for im in ims:
        for x, y in ((u[0], u[1]), (u[2]-1, u[1]), (u[0], u[3]-1), (u[2]-1, u[3]-1)):
            if im.getpixel((x, y))[3] <= 8: im.putpixel((x, y), (0, 0, 0, 12))
    ims[0].save(os.path.join(OUT, f'{name}_A.png')); ims[1].save(os.path.join(OUT, f'{name}_B.png'))
    print(f'{name}: L* A={La:.1f} B={Lb:.1f}  union={u}')
