"""暴走安雅 D 的本尊片（振翅張翼，HappyWan v2；12-29 A.L.「把張翼最大的部份loop到2秒／我是指79~89／接入d」）交件。
原片 73 格，47～57 格循環成 48 拍（2 秒），重複的格共用一張（anim.json 的 seq）。
首格是立繪 1536×1024 ×0.56 貼在 1920×1080 的 (530,426)（hw_flap_first.png）⇒ box 由這組數字換算，跟待機同位同大。"""
import json, os
from PIL import Image
T = r'C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/enemy_atk/anya_rampage_flap_hw_v2/'
D = 'resources/enemy/anim/anya_rampage_flap_v1/'; os.makedirs(D, exist_ok=True)
r = lambda a, b: list(range(a, b+1))
seq = r(0, 46)+r(47, 57)+r(49, 57)+r(50, 57)+r(47, 57)+r(49, 57)+r(58, 72)
for i in range(73): Image.open(f'{T}frame_{i:02d}.webp').save(f'{D}frame_{i:02d}.webp', quality=92, method=6)
k = 0.56
json.dump({'canvas': [1536, 1024], 'box': [round(-530/k, 1), round(-426/k, 1), round(1920/k, 1), round(1080/k, 1)], 'frames': 73, 'fps': 24, 'loop': False, 'px': [1280, 720], 'seq': seq}, open(D+'anim.json', 'w'))
print(len(seq))
