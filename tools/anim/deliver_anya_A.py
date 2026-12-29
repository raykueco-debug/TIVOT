"""暴走安雅 A 交件（12-29 A.L. 剪 anya_rampage_flapatk_hw_v2_cut_2，21 格：蓄力→往鏡頭炸開→收）。原片第 29 格炸開＝剪後第 9 格（config 的 fx 照這個）。
畫布同 deliver_anya_D.py。裁邊另跑 tools/perf/slim_clip.py --scale 1.0 --crop"""
import json, os, sys, shutil
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')
O = r'C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/'; D = 'resources/enemy/anim/anya_rampage_atk_v2/'; os.makedirs(D, exist_ok=True)
e = json.load(open(O+'export/anya_rampage_flapatk_hw_v2_cut_2/export.json')); assert not any(e['xf'])
seq = [k for k, h in zip(e['kept_index'], e['holds']) for _ in range(h)]; u = sorted(set(seq)); src = O+e['from']+'/'; fs = sorted(f for f in os.listdir(src) if f.startswith('frame_') and f.endswith('.webp'))
for n, k in enumerate(u): shutil.copy2(src+fs[k], f'{D}frame_{n:02d}.webp')
json.dump({'canvas': [1536, 1024], 'box': [-946.4, -760.7, 3428.6, 1928.6], 'frames': len(u), 'fps': e['fps'], 'loop': False, 'px': list(Image.open(src+fs[0]).size), 'seq': [u.index(k) for k in seq]}, open(D+'anim.json', 'w'))
print(len(u), len(seq), '炸開', seq.index(29))
