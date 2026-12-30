# 單翼米夏 HappyWan 綠幕去背：紫火是半透明的光，先把綠幕成分解掉再出 alpha（kling_degreen 只壓綠，火邊會留青色）
# 用法：python onewing_degreen.py <mp4> <out 底下的資料夾>
import glob, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')
def key(a, bg):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; mn = np.minimum(r, b)
    al0 = 1-np.clip((g-np.maximum(r, b)-25)/70, 0, 1)                    # 原本那條：硬邊用
    ex = np.clip(g-mn-6, 0, None); al1 = 1-np.clip(ex/(bg[1]-max(bg[0], bg[2])-12), 0, 1)   # 綠幕佔多少
    glow = np.clip((ex-10)/20, 0, 1)*np.clip((b-60)/40, 0, 1)*np.clip((b-r-6)/18, 0, 1)   # 只碰冷色（青邊）；金飾是 r>b，不准動
    al = np.minimum(al0*(1-glow)+al1*glow, 1); al[al < .06] = 0
    F = (a-(1-al1[..., None])*bg)/np.maximum(al1, .15)[..., None]; F = np.clip(F, 0, 255)
    B = np.maximum(F[..., 2], 150); w = np.clip((1-al1)*2.2+.35, 0, 1)[..., None]           # 越透明越往火的紫色靠
    F = F*(1-w)+np.dstack([.82*B, .28*B, B])*w
    C = np.dstack([r, np.minimum(g, (r+b)/2+6), b]); k = glow[..., None]
    return Image.fromarray(np.dstack([C*(1-k)+F*k, al*255]).clip(0, 255).round().astype(np.uint8))
mp4, rel = sys.argv[1:3]; od = 'out/'+rel; os.makedirs(od, exist_ok=True)
for f in glob.glob(od+'/frame_*.webp'): os.remove(f)
with tempfile.TemporaryDirectory() as td:
    subprocess.run(['ffmpeg', '-v', 'error', '-i', mp4, td+'/f_%03d.png'], check=True); fs = sorted(glob.glob(td+'/f_*.png'))
    for i, f in enumerate(fs):
        a = np.asarray(Image.open(f).convert('RGB')).astype(np.float32)
        q = a.reshape(-1, 3); q = q[(q[:, 1] > 180) & (q[:, 1]-q[:, [0, 2]].max(1) > 120)]; key(a, np.median(q, 0)).save(f'{od}/frame_{i:02d}.webp', quality=90)
print(rel, len(fs), np.median(q, 0))
