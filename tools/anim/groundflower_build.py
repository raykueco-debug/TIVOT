"""樹寄生龍 M 的地上妖花（12-15）：GPT 三張 16 格（破土開花／待機／噴花粉）→ 以石板底寬對齊成同一個框，底邊與兩側羽化進地板；花粉污漬 16 格切出來。
用法：py tools/anim/groundflower_build.py"""
from PIL import Image
import numpy as np, os
S = 'resources/enemy/_tree_dragon/seedbloom/'; O = 'resources/effects/seedflower/'; os.makedirs(O, exist_ok=True)
def cells(f):
    im = Image.open(S + f).convert('RGBA'); s = im.width / 4
    return [im.crop((round(k % 4 * s) + 3, round(k // 4 * s) + 3, round((k % 4 + 1) * s) - 3, round((k // 4 + 1) * s) - 3)) for k in range(16)]
P = 400; BASE = 372; SLAB = 300        # 成品 400 方框：石板底邊 y、石板寬
yy, xx = np.mgrid[0:P, 0:P]
fade = np.clip((BASE + 2 - yy) / 26, 0, 1) * np.clip((SLAB / 2 + 2 - np.abs(xx - P / 2)) / 34, 0, 1)   # 只羽化石板那一帶
for name, f in (('grow', 'ground_grow_alpha.png'), ('idle', 'ground_idle_alpha.png'), ('atk', 'ground_atk_alpha.png')):
    C = cells(f); n = 0
    for k, c in enumerate(C):
        a = np.asarray(c)[..., 3].copy(); a[-4:] = 0 if name != 'grow' else a[-4:]
        rows = np.where((a > 120).sum(1) > 60)[0]; bot = rows[-1]; xs = np.where((a[bot - 8:bot] > 120).any(0))[0]
        # 石板＝最下面 8 列的左右範圍
        l, r = xs[0], xs[-1]; z = SLAB / (r - l); im = c.resize((round(c.width * z), round(c.height * z)), Image.LANCZOS)
        o = Image.new('RGBA', (P, P)); x, y = round(P / 2 - (l + r) / 2 * z), round(BASE - bot * z)
        t = Image.new('RGBA', (P * 2, P * 2)); t.paste(im, (x + P // 2, y + P // 2)); o = t.crop((P // 2, P // 2, P // 2 + P, P // 2 + P))
        A = np.asarray(o).copy(); slab = yy > BASE - 34; g = np.where(slab, np.where(yy > BASE, 0, fade), 1); A[..., 3] = (A[..., 3] * g).astype('uint8')
        c3 = A[..., :3].astype(int); st = (c3.max(2) - c3.min(2) < 60) & (c3.max(2) > 12) & (yy > BASE - (78 if name == 'grow' else 60)) & ((c3[..., 0] - c3[..., 2] < 38) | (name == 'grow' and k == 0))   # 石頭（灰、在底下）壓到平台地板的明度
        A[..., :3] = np.where(st[..., None], (c3 * 0.46).astype(int), c3).astype('uint8')
        Image.fromarray(A).save(O + f'{name}_{k:02d}.webp', quality=84, method=5); n += os.path.getsize(O + f'{name}_{k:02d}.webp')
        if k in (0, 15): print(name, k, 'slab', l, r, 'bot', bot, 'z %.2f' % z)
    print(name, n // 1024, 'KB')
for k, c in enumerate(cells('pollen_sheet.png')):   # 背景殘留的淡霧清掉
    A = np.asarray(c).copy(); A[..., 3] = np.where(A[..., 3] < 40, 0, A[..., 3]); Image.fromarray(A).save(O + f'pollen_{k:02d}.webp', quality=84, method=5)
W = Image.new('RGB', (P * 6, P * 2), (90, 84, 90))
for i, n in enumerate(('grow_00', 'grow_03', 'grow_08', 'grow_15', 'idle_00', 'idle_03', 'atk_00', 'atk_04', 'atk_05', 'atk_07', 'atk_15', 'pollen_02')):
    im = Image.open(O + n + '.webp').convert('RGBA'); W.paste(im, (i % 6 * P, i // 6 * P), im)
W.resize((1500, 500)).save(S + '_groundflower_check.jpg')
