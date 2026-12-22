"""14 歲尼莫交件：832x1104 生成畫布 → man_nemo14.webp（1024x1536）座標（KF 進畫布時縮 0.554、貼在 168,184，見 tivot_wan/in_nemo/prep_n14.py）。
用法：py tools/anim/deliver_nemo14.py <剪好的資料夾> <交件名>  （不裁格、不抽格，只裁透明邊）"""
import glob, json, os, sys
from PIL import Image
src, name = sys.argv[1:3]; S = 1/.554; OX, OY = 45-168*S, 18-184*S
F = [Image.open(p).convert('RGBA') for p in sorted(glob.glob(src+'/frame_*.webp'))]
B = [f.getchannel('A').point(lambda v: 255*(v > 8)).getbbox() for f in F]
b = (min(x[0] for x in B), min(x[1] for x in B), max(x[2] for x in B), max(x[3] for x in B)); w, h = b[2]-b[0], b[3]-b[1]
d = 'resources/enemy/anim/'+name; os.makedirs(d); n = 0
for i, f in enumerate(F):
    p = f'{d}/frame_{i:02d}.webp'; f.crop(b).save(p, 'WEBP', quality=88, alpha_quality=95, method=6); n += os.path.getsize(p)
json.dump({'canvas': [1024, 1536], 'box': [round(OX+b[0]*S, 1), round(OY+b[1]*S, 1), round(w*S, 1), round(h*S, 1)],
           'frames': len(F), 'fps': 24, 'loop': 'idle' in name, 'px': [w, h]}, open(d+'/anim.json', 'w'), indent=1)
print(name, len(F), '格', b, n//1024, 'KB')
for a in sys.argv[3:]: x, y = map(float, a.split(',')); print('槍口', a, '→', [round((x-b[0])/w, 3), round((y-b[1])/h, 3)])
