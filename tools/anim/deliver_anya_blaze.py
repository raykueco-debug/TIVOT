"""暴走安雅 D 張滿那 2 秒換成狂燃（12-29 A.L.「展翅持續loop時燄翼再狂暴一點」）：本機 Wan（tivot_wan/anya_rampage_blaze2.sh，原片五張燄翼當錨點）
49 格原速 24 格／秒播＝2 秒，頭尾都是原片第 49 格，接得回 smooth_anya_flap.py 出的前後段。
火的顏色照原片重上（亮度 → 原片同亮度的平均色），人物逐格把明暗對回原片，才不會偏藍、閃動。輸出 anya_rampage_flap_v3。"""
import glob, json, os, sys
import numpy as np
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')
C = r'C:/Users/Ray Ku/Desktop/ComfyUI-master/'; O = C+'tivot_wan/out/enemy_atk/anya_rampage_flap_hw_v2/'
V2 = 'resources/enemy/anim/anya_rampage_flap_v2/'; D = 'resources/enemy/anim/anya_rampage_flap_v3/'; os.makedirs(D, exist_ok=True)
raw = sorted(glob.glob(C+'output/tivotwan/anya_rampage_blaze_1229_*.png'))[-49:]
BX = (400, 285, 780, 720)   # 人物框（1280×720）
def key(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; al = 1-np.clip((g-np.maximum(r, b)-15)/90, 0, 1)
    return np.dstack([r, np.minimum(g, (r+b)/2+6), b, al*255]).clip(0, 255)
lum = lambda x: x[..., 0]*.3+x[..., 1]*.5+x[..., 2]*.2
def flame_w(x):   # 1＝火、0＝人物
    mx = x[..., :3].max(-1); s = (mx-x[..., 1])/np.maximum(mx, 1); w = np.clip((s-.45)/.2, 0, 1)*(np.minimum(x[..., 0], x[..., 2]) > x[..., 1]*1.25)
    o = np.ones(w.shape); x0, y0, x1, y1 = BX; o[y0:y1, x0:x1] = w[y0:y1, x0:x1]; return o
org = [np.asarray(Image.open(f'{O}frame_{i:02d}.webp').convert('RGBA')).astype(float) for i in (46, 49, 52, 55, 58)]
px = np.concatenate([x[(x[..., 3] > 240) & (flame_w(x) > .9)][:, :3] for x in org]); lp = lum(px)
LUT = np.array([[np.nan]*3 if ((lp >= k) & (lp < k+4)).sum() < 40 else px[(lp >= k) & (lp < k+4)].mean(0) for k in range(0, 256, 4)])
ks = np.arange(0, 256, 4)+2.; LUT = np.stack([np.interp(np.arange(256), ks[~np.isnan(LUT[:, c])], LUT[:, c][~np.isnan(LUT[:, c])]) for c in range(3)], -1)
def body(x): m = np.zeros(x.shape[:2], bool); x0, y0, x1, y1 = BX; m[y0:y1, x0:x1] = True; return m & (x[..., 3] > 240) & (flame_w(x) < .1)
QR = np.percentile(lp, np.arange(0, 101, 2))   # 原片火的明暗分佈
rb = org[1][body(org[1])][:, :3]; out = []
for f in raw:
    x = key(np.asarray(Image.open(f).convert('RGB').resize((1280, 720), Image.LANCZOS)).astype(float)); w = flame_w(x)[..., None]; bb = x[body(x)][:, :3]
    c = (x[..., :3]-bb.mean(0))/bb.std(0)*rb.std(0)+rb.mean(0)
    l = lum(x); fp = l[(x[..., 3] > 240) & (w[..., 0] > .9)]; l = l*.15+np.interp(l, np.percentile(fp, np.arange(0, 101, 2))+np.arange(51)*1e-6, QR)*.85   # 明暗分佈對齊，火不會忽深忽淺
    fl = LUT[np.clip(l, 0, 255).astype(int)]*.92+x[..., :3]*.08
    out.append(np.dstack([(fl*w+c*(1-w)).clip(0, 255), x[..., 3]]).round().astype(np.uint8))
n = 0
def put(im):
    global n; im.save(f'{D}frame_{n:02d}.webp', quality=90, method=6); n += 1
for f in glob.glob(D+'*'): os.remove(f)
v2 = lambda i: Image.open(f'{V2}frame_{i:02d}.webp')
for i in range(47): put(v2(i))
for x in out[:48]: put(Image.fromarray(x))
for i in range(59, 72): put(v2(i))   # 收回（v2 最後三格同一張，留一張）
j = json.load(open(V2+'anim.json')); j.update(frames=n, seq=list(range(n))+[n-1]*2); json.dump(j, open(D+'anim.json', 'w')); print(n, len(j['seq']))
