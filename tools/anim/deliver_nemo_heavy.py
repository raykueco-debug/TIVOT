"""重裝尼莫交件：832x1104 生成畫布 → man_nemo_heavy.webp（1024x1536）座標（TIVOT_FIT=0.95 把立繪外框 12,9–1023,1461 縮到畫布 52,29–779,1077）。
用法：py tools/anim/deliver_nemo_heavy.py <剪好的資料夾> <交件名>  （不裁格、不抽格，只裁透明邊）
   happywan 片（in_nemo/heavy_hw.py 去底，畫布 1039x1385）加 NH_OFF=108.5,181.3"""
import glob, json, os, sys
from PIL import Image
src, name = sys.argv[1:3]; S = 1452/1048; DX, DY = map(float, os.environ.get('NH_OFF', '0,0').split(',')); OX, OY = 12-(52+DX)*S, 9-(29+DY)*S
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
