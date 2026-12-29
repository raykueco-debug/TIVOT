"""守墓者・數不清 抬頭（光束前，12-29 A.L. 剪 gk_many_headup_v1_cut）交件：Wan 原始輸出（不走去閃，嘴裡聚光才不會被壓暗）→ 去綠底 → 960×544 → anim.json。
框＝光束片 beam_v1 的同一個生成空間（1344×768 左右各補 5／6 像素），所以疊上去對得上。"""
import sys, os, json, glob
sys.path.insert(0, r'C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan')
import numpy as np
from PIL import Image
import tivot_wan as T
X = r'C:/Users/Ray Ku/Desktop/ComfyUI-master/'
raw = sorted(glob.glob(X+'output/tivotwan/gk_many_headup_1229_*.png'))[-33:]
e = json.load(open(X+'tivot_wan/out/export/gk_many_headup_v1_cut/export.json', encoding='utf8'))
seq = [k for k, h in zip(e['kept_index'], e['holds']) for _ in range(h)]
D = 'resources/enemy/anim/mon_gravekeeper_many_headup_v1/'; os.makedirs(D, exist_ok=True)
b = json.load(open('resources/enemy/anim/mon_gravekeeper_many_beam_v1/anim.json')); B = b['box']; k = 1344/B[2]
import cv2
def clean(im):   # 去背留下的粉紫／七彩邊：這隻是骨白＋褐，偏紅紫、偏藍綠的色度壓回來
    a = np.asarray(im).astype(np.float32); l = cv2.cvtColor(a[..., :3]/255, cv2.COLOR_RGB2LAB)
    l[..., 2] = np.maximum(l[..., 2], 1); l[..., 1] = np.clip(l[..., 1], -1, 1.5+0.3*l[..., 2])
    a[..., :3] = np.clip(cv2.cvtColor(l, cv2.COLOR_LAB2RGB), 0, 1)*255
    return Image.fromarray(a.astype(np.uint8))
for n, i in enumerate(seq):
    clean(T.key(np.asarray(Image.open(raw[i]).convert('RGB')).astype(np.float32))).save(f'{D}frame_{n:02d}.webp', quality=92, method=6)
json.dump({'canvas': b['canvas'], 'box': [round(B[0]-5/k, 1), B[1], round(1355/k, 1), round(768/k, 1)], 'frames': len(seq), 'fps': e['fps'], 'loop': False, 'px': [960, 544]}, open(D+'anim.json', 'w'))
print(len(seq), open(D+'anim.json').read())
