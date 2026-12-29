"""暴走安雅 A 交件（12-29 HappyWan anya_rampage_flapatk_hw_v2，73 格不裁：蓄力→第 29 格往鏡頭炸開→收回待機）。
幾乎一樣的連續格共用一張（anim.json 的 seq），節奏不變。畫布同 deliver_anya_D.py。裁邊另跑 tools/perf/slim_clip.py --scale 1.0 --crop"""
import json, os, sys, shutil, glob
import numpy as np
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')
fs = sorted(glob.glob(r'C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/enemy_atk/anya_rampage_flapatk_hw_v2/frame_*.webp')); D = 'resources/enemy/anim/anya_rampage_atk_v1/'; os.makedirs(D, exist_ok=True)
A = [np.asarray(Image.open(f).convert('RGBA').resize((320, 180))).astype(float) for f in fs]
u, seq = [], []
for i in range(len(fs)):
    if not u or np.abs(A[i]-A[u[-1]]).mean() >= 0.75: u.append(i)
    seq.append(len(u)-1)
for n, k in enumerate(u): shutil.copy2(fs[k], f'{D}frame_{n:02d}.webp')
json.dump({'canvas': [1536, 1024], 'box': [-946.4, -760.7, 3428.6, 1928.6], 'frames': len(u), 'fps': 24, 'loop': False, 'px': list(Image.open(fs[0]).size), 'seq': seq}, open(D+'anim.json', 'w'))
print(len(fs), '→', len(u))
