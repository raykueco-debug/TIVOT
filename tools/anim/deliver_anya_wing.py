"""暴走安雅 M（抱頭＋炎翼打鏡頭，HappyWan；12-29 A.L. 剪 anya_rampage_wing_hw_v1_cut）交件。
首格是立繪 1536×1024 ×0.74 貼在 1920×1080 的 (391,187)，片子是 1280×720 ⇒ box 由這組數字換算，跟待機同位同大。重複用到的格共用一張（anim.json 的 seq）。"""
import json, os, sys
from PIL import Image
T = r'C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/'
e = json.load(open(T+'export/anya_rampage_wing_hw_v1_cut/export.json', encoding='utf8'))
seq = [k for k, h in zip(e['kept_index'], e['holds']) for _ in range(h)]; uniq = sorted(set(seq))
D = 'resources/enemy/anim/anya_rampage_miss_v1/'; os.makedirs(D, exist_ok=True)
for n, i in enumerate(uniq): Image.open(T+f'enemy_atk/anya_rampage_wing_hw_v1/frame_{i:02d}.webp').save(f'{D}frame_{n:02d}.webp', quality=92, method=6)
k = 0.74
json.dump({'canvas': [1536, 1024], 'box': [round(-391/k, 1), round(-187/k, 1), round(1920/k, 1), round(1080/k, 1)], 'frames': len(uniq), 'fps': e['fps'], 'loop': False, 'px': [1280, 720], 'seq': [uniq.index(i) for i in seq]}, open(D+'anim.json', 'w'))
print(len(uniq), len(seq), {i: n for n, i in enumerate(seq) if i in (15, 34, 38, 42, 46, 72)})
