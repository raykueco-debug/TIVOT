"""單翼米夏刀攻擊交件（HappyWan 720P 3 秒，去背 onewing_degreen.py，A.L. 12-30 剪）。用法：py tools/anim/deliver_misha_onewing_hw.py A|D
A＝misha_onewing_rush_hw_v1_cut（27 拍：蓄力→衝到鏡頭前紫光橫斬→跳回），原片第 24 格斬到。
D＝misha_onewing_spin_hw_v1_cut（24 拍：炎翼炸開→旋身→舉刀→劈完），原片第 57 格劈完；舉刀到劈完中間 A.L. 剪掉，由 modules/flametachi.js 畫紫燄太刀補。
首圖 hw_blade_first.png（1920×1080）裡的人與立繪同一張，box 由兩邊的人物外框換算。"""
import json, os, sys, shutil
import numpy as np
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')
CUT, OUT, HIT = {'A': ('misha_onewing_rush_hw_v1_cut', 'misha_onewing_atk_v1', 24), 'D': ('misha_onewing_spin_hw_v1_cut', 'misha_onewing_delay_v1', 57)}[sys.argv[1]]
O = r'C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/'; D = f'resources/enemy/anim/{OUT}/'; os.makedirs(D, exist_ok=True)
e = json.load(open(O+f'export/{CUT}/export.json')); assert not any(e['xf'])
seq = [k for k, h in zip(e['kept_index'], e['holds']) for _ in range(h)]; u = sorted(set(seq)); src = O+e['from']+'/'
for n, k in enumerate(u): shutil.copy2(f'{src}frame_{k:02d}.webp', f'{D}frame_{n:02d}.webp')
def tip(p, y0):   # A 原片第 38、39 格 HappyWan 把刀尖畫斷成平底：從斷口上一列往下順著刀身延伸、收尖
    a = np.array(Image.open(p).convert('RGBA')).astype(float); b = a.copy(); row = a[y0, 480:556]
    xs = 480+np.where((row[:, 3] > 200) & (row[:, 1] > 125) & (row[:, 2]-row[:, 1] < 48))[0]; xl = xs.min(); xr = min(xs.max(), xl+52); n = 62
    b[y0+1:y0+18, 470:572] = np.where((a[y0+1:y0+18, 470:572, :3].max(2) > 110)[..., None], 0, a[y0+1:y0+18, 470:572])   # 斷口下緣的光暈清掉
    for k in range(1, n):
        u = k/n; l = xl+k*.62+(u**1.5)*3; r = xr+k*.88-(xr-xl+k*.26-3)*u**1.7
        if r-l < .6: break
        for x in range(int(l), int(r)+2):
            c = max(0, min(1, min(x+1-l, r+.5-x))); t = (x-l)/max(1, r-l); src_ = a[y0, int(round(xl+t*(xr-xl)))]
            if c > 0: al = c; b[y0+k, x, :3] = src_[:3]*al+b[y0+k, x, :3]*(1-al) if b[y0+k, x, 3] > 0 else src_[:3]; b[y0+k, x, 3] = max(b[y0+k, x, 3], 255*c)
    Image.fromarray(b.clip(0, 255).astype(np.uint8)).save(p, quality=92)
if sys.argv[1] == 'A':
    for k, y0 in ((38, 541), (39, 545)):
        if k in u: tip(f'{D}frame_{u.index(k):02d}.webp', y0)
si, hw = (35, 20, 1239, 1249), (589, 261, 1331, 1019); r = ((si[2]-si[0])/(hw[2]-hw[0])+(si[3]-si[1])/(hw[3]-hw[1]))/2
box = [round((si[0]+si[2])/2-(hw[0]+hw[2])/2*r, 1), round(si[3]-hw[3]*r, 1), round(1920*r, 1), round(1080*r, 1)]
json.dump({'canvas': [1254, 1254], 'box': box, 'frames': len(u), 'fps': e['fps'], 'loop': False, 'px': [1280, 720], 'seq': [u.index(k) for k in seq]}, open(D+'anim.json', 'w'))
print(len(u), len(seq), box, '打到第', seq.index(HIT), '拍')
