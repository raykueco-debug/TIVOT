"""背景線：只讓「發光」那一層跟著 Wan 動，其餘全貼原圖（12-14 地下古城祭壇圖騰微亮）。
用法：python glow_comp.py <靜圖> <Wan 前綴> <輸出名> X0 Y0 X1 Y1 [fps]
· 動區＝靜圖裡的綠青光像素（樹蔓是黃綠、B<R，被排除），外擴羽化，裁切框邊與下緣淡出（不留框線）。
· 取差值疊回：out_i = 靜圖 + (f_i − f_0 − i/N·(f_N − f_0))·M —— 首格＝靜圖，扣掉線性漂移，尾端接回首格無跳。"""
import glob, os, subprocess, sys
import numpy as np, cv2
from PIL import Image
still, pre, name = sys.argv[1:4]; X0, Y0, X1, Y1 = map(int, sys.argv[4:8]); fps = int(sys.argv[8]) if len(sys.argv) > 8 else 16
HERE = os.path.dirname(os.path.abspath(__file__)); COMFY = os.path.dirname(os.path.dirname(HERE))
g = np.asarray(Image.open(still).convert('RGB'), np.float32); H, W = g.shape[:2]
R, G, B = g[..., 0], g[..., 1], g[..., 2]
m = ((G - np.maximum(R, B * 0.9) > 35) & (G > 110) & (B > R + 10)).astype(np.uint8)
m[:, :X0 + 20] = 0; m[:, X1 - 20:] = 0; m[:Y0 + 10] = 0; m[Y1 - 10:] = 0
m = cv2.dilate(m, np.ones((9, 9), np.uint8)).astype(np.float32)
M = cv2.GaussianBlur(m, (0, 0), 6)[Y0:Y1, X0:X1]
ry = np.ones(Y1 - Y0, np.float32); ry[-180:] = np.linspace(1, 0, 180) ** 1.5
rx = np.ones(X1 - X0, np.float32); rx[:120] = np.linspace(0, 1, 120); rx[-120:] = np.linspace(1, 0, 120)
M = (M * ry[:, None] * rx[None, :])[..., None]
fr = sorted(glob.glob(os.path.join(COMFY, 'output', pre + '_*.png'))); N = len(fr) - 1
ld = lambda f: np.asarray(Image.open(f).convert('RGB'), np.float32)
f0, fN = ld(fr[0]), ld(fr[-1])
out = os.path.join(HERE, 'out', name); os.makedirs(out, exist_ok=True)
p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(fps), '-i', '-',
                      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'slow', '-movflags', '+faststart', '-an', os.path.join(out, 'loop.mp4')], stdin=subprocess.PIPE)
for i, f in enumerate(fr[:-1]):
    d = ld(f) - f0 - (i / N) * (fN - f0)
    img = g.copy(); img[Y0:Y1, X0:X1] += d * M
    p.stdin.write(img.clip(0, 255).astype(np.uint8).tobytes())
p.stdin.close(); p.wait(); print(out, N)
