"""暴走安雅 D 交件（12-29 A.L. 剪 anya_rampage_D_R_v1_cut，46 格 1.92 秒：振翅→張滿狂燃→收回待機）。從 chk 的整支取格，不再壓一次。
原片第 42 格起爆 ＝ 剪後第 14 格（config 的 fx 照這個）。畫布同 deliver_anya_flap.py。裁邊另跑 tools/perf/slim_clip.py --scale 1.0 --crop"""
import json, os, sys, shutil
sys.stdout.reconfigure(encoding='utf-8')
from PIL import Image
O = r'C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/'; D = 'resources/enemy/anim/anya_rampage_D_v1/'; os.makedirs(D, exist_ok=True)
e = json.load(open(O+'export/anya_rampage_D_R_v1_cut/export.json')); assert not any(e['xf'])
seq = [k for k, h in zip(e['kept_index'], e['holds']) for _ in range(h)]; u = sorted(set(seq))
a, b = seq.index(48), seq.index(92); seq = seq[:b+1]+seq[a:]   # 12-29 A.L.「爆發再多一個loop」：張滿狂燃那段（剪後第 15～32 格）多轉一圈（只有動畫，地面爆炸仍是一次）
for n, k in enumerate(u): shutil.copy2(f"{O}{e['from']}/frame_{k:03d}.webp", f'{D}frame_{n:02d}.webp')
json.dump({'canvas': [1536, 1024], 'box': [-946.4, -760.7, 3428.6, 1928.6], 'frames': len(u), 'fps': e['fps'], 'loop': False, 'px': [1280, 720], 'seq': [u.index(k) for k in seq]}, open(D+'anim.json', 'w'))
print(len(u), len(seq), '起爆', seq.index(42))
