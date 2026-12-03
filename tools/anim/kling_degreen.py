# Kling 綠底 mp4 → 去背格（frame_NN.webp，原尺寸）放進 ComfyUI out/<目錄>，給 animechk 與 auto_cut 用
# 用法：python kling_degreen.py <mp4> <out 底下的相對資料夾，例：monsters/kling_censer_atk_16x9_3s>
# 綠幕去背公式同 deliver_kling.key（tivot_wan.key 那一條）
import glob, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
# 12-04 修：兩份（tivot_wan／TIVOT/tools/anim）都要寫到 Desktop/ComfyUI-master/tivot_wan/out —— 舊式只對 TIVOT 那份成立，tivot_wan 那份會寫到 C:/Users/User/ComfyUI-master
_HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(_HERE, 'out') if os.path.basename(_HERE) == 'tivot_wan' else os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(_HERE))), 'ComfyUI-master', 'tivot_wan', 'out')
sys.stdout.reconfigure(encoding='utf-8')

def key(arr):
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    al = 1 - np.clip((g - np.maximum(r, b) - 25) / 70, 0, 1)
    g2 = np.minimum(g, (r + b) / 2 + 6)
    return Image.fromarray(np.dstack([r, g2, b, al * 255]).clip(0, 255).astype(np.uint8))

mp4, rel = sys.argv[1], sys.argv[2]
od = os.path.join(OUT, rel); os.makedirs(od, exist_ok=True)
for f in glob.glob(os.path.join(od, 'frame_*.webp')): os.remove(f)
with tempfile.TemporaryDirectory() as td:
    subprocess.run(['ffmpeg', '-v', 'error', '-i', mp4, os.path.join(td, 'f_%03d.png')], check=True)
    fs = sorted(glob.glob(os.path.join(td, 'f_*.png')))
    nd = max(2, len(str(len(fs) - 1)))   # 12-04 修：超過 100 格用三位數，不然 frame_100 會排在 frame_11 前面（animechk 順序錯亂）
    for i, f in enumerate(fs):
        key(np.asarray(Image.open(f).convert('RGB')).astype(float)).save(os.path.join(od, f'frame_{i:0{nd}d}.webp'), 'WEBP', quality=88)
print(f'{rel}：{len(fs)} 格')
