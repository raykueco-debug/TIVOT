# 王座徘徊者第二批 Wan 輸入：E（A/B/C 三張同外框）、爬行（單張）、王座新 A 待機（單張）
# 規則同 prep_wan.py：GPT 關鍵格對色到 A（natali rule 10），同一組用同一個外框裁（四角補 alpha 12 的點）
import os
from PIL import Image
from prep_wan import match, HERE, OUT
GROUPS = {
    'chase_E':  ['dragon_chase_A_wide.png',  'dragon_chase_E_B_wide.png',  'dragon_chase_E_C_wide.png'],
    'throne_E': ['dragon_throne_A_wide.png', 'dragon_throne_E_B_wide.png', 'dragon_throne_E_C_wide.png'],
}
SINGLE = {   # 名 → (圖, 對色參考 A)
    'chase_crawlL': ('dragon_chase_crawl_L_wide.png', 'dragon_chase_A_wide.png'),
    'throne_idle':  ('dragon_throne_A_wide.png', None),
}
def union_save(ims, names):
    bbs = [im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox() for im in ims]
    u = (min(x[0] for x in bbs), min(x[1] for x in bbs), max(x[2] for x in bbs), max(x[3] for x in bbs))
    for im, n in zip(ims, names):
        for x, y in ((u[0], u[1]), (u[2]-1, u[1]), (u[0], u[3]-1), (u[2]-1, u[3]-1)):
            if im.getpixel((x, y))[3] <= 8: im.putpixel((x, y), (0, 0, 0, 12))
        im.save(os.path.join(OUT, n))
    return u
for g, fs in GROUPS.items():
    A = Image.open(os.path.join(HERE, fs[0])).convert('RGBA')
    ims = [A.copy()] + [match(A, Image.open(os.path.join(HERE, f)).convert('RGBA'))[0] for f in fs[1:]]
    print(g, union_save(ims, [f'{g}_A.png', f'{g}_B.png', f'{g}_C.png']))
for n, (f, ref) in SINGLE.items():
    im = Image.open(os.path.join(HERE, f)).convert('RGBA')
    if ref: im = match(Image.open(os.path.join(HERE, ref)).convert('RGBA'), im)[0]
    im.save(os.path.join(OUT, f'{n}.png')); print(n, 'ok')
