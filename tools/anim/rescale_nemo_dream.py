"""尼莫夢境戰：把關鍵格畫得比較大的片子逐格縮回待機的大小（12-22 A.L.「右閃跟雙射人的大小會變 修正」）。
用法：py tools/anim/rescale_nemo_dream.py <剪好的資料夾> <交件名> "<格:倍率 格:倍率 …>" [舊交件名 at_x,at_y …]
可寫「格:倍率:位移」＝這一格再往右推幾單位（負＝左；遊戲畫布座標）。倍率與位移在兩個寫明的格之間線性補；以腳底那一點為軸（遊戲畫布 1024x1536 座標 PV），腳不離地。換算同 deliver_nemo_dream.py。
給舊交件名＋槍口比例 → 印出槍口在新片框裡的比例（fx.at 用），格式 格@x,y。"""
import glob, json, os, sys
from PIL import Image
S, OX, OY = 1058.8/636, -29.6-97*1058.8/636, 49.3-134*1058.8/636; PV = (545, 1510)
src, name, keys = sys.argv[1:4]
F = [Image.open(p).convert('RGBA') for p in sorted(glob.glob(src+'/frame_*.webp'))]; K = sorted((int(a[0]), float(a[1]), float(a[2]) if len(a) > 2 else 0.0) for a in (k.split(':') for k in keys.split()))
def sc(i):
    if i <= K[0][0]: return K[0][1:]
    for (a, x, u), (b, y, v) in zip(K, K[1:]):
        if a <= i <= b: t = (i-a)/(b-a); return x+(y-x)*t, u+(v-u)*t
    return K[-1][1:]
PAD = 200   # 往旁邊推不准被生成畫布切到：先左右各墊寬
px, py = (PV[0]-OX)/S+PAD, (PV[1]-OY)/S; G = []
for i, f in enumerate(F):
    k, dx = sc(i); g = Image.new('RGBA', (f.width+2*PAD, f.height)); g.paste(f, (PAD, 0)); f = g; q = px+dx/S
    if k != 1 or dx:   # 預乘 alpha 再縮，邊緣不帶黑邊
        f = f.convert('RGBa').transform(f.size, Image.AFFINE, (1/k, 0, px-q/k, 0, 1/k, py-py/k), Image.BICUBIC, fillcolor=(0, 0, 0, 0)).convert('RGBA')
    G.append(f)
B = [f.getchannel('A').point(lambda v: 255*(v > 8)).getbbox() for f in G]
b = (min(x[0] for x in B), min(x[1] for x in B), max(x[2] for x in B), max(x[3] for x in B)); w, h = b[2]-b[0], b[3]-b[1]
d = 'resources/enemy/anim/'+name; os.makedirs(d)
for i, f in enumerate(G): f.crop(b).save(f'{d}/frame_{i:02d}.webp', 'WEBP', quality=88, alpha_quality=95, method=6)
box = [round(OX+(b[0]-PAD)*S, 1), round(OY+b[1]*S, 1), round(w*S, 1), round(h*S, 1)]
json.dump({'canvas': [1024, 1536], 'box': box, 'frames': len(G), 'fps': 24, 'loop': False, 'px': [w, h]}, open(d+'/anim.json', 'w'), indent=1); print(name, len(G), '格', box)
if len(sys.argv) > 4:
    o = json.load(open('resources/enemy/anim/'+sys.argv[4]+'/anim.json'))['box']
    for a in sys.argv[5:]:
        i, xy = a.split('@'); x, y = map(float, xy.split(',')); k, dx = sc(int(i)); X = dx+PV[0]+(o[0]+x*o[2]-PV[0])*k; Y = PV[1]+(o[1]+y*o[3]-PV[1])*k
        print('槍口', a, '→', [round((X-box[0])/box[2], 3), round((Y-box[1])/box[3], 3)])
