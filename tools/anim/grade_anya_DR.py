"""暴走安雅 D 的 R（12-29 A.L. 指定 107 起 R）：本機 Wan（tivot_wan/anya_rampage_DR.sh，107 → 待機第一格，25 格）校色。
火與人物的顏色由 107 那格逐格過渡到待機第一格；去掉與 107 相同的第 0 格，接在 D 後面放進 chk（anya_rampage_D_R_v1）。算法同 deliver_anya_blaze.py。"""
import glob, os, sys
import numpy as np
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')
C = r'C:/Users/Ray Ku/Desktop/ComfyUI-master/'; T = C+'tivot_wan/'; O = T+'out/enemy_atk/'
raw = sorted(glob.glob(C+'output/tivotwan/anya_rampage_DR_1229_*.png'))[-25:]
BX = (400, 285, 780, 720); PC = np.arange(0, 101, 2)
def key(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; al = 1-np.clip((g-np.maximum(r, b)-15)/90, 0, 1)
    return np.dstack([r, np.minimum(g, (r+b)/2+6), b, al*255]).clip(0, 255)
load = lambda f: key(np.asarray(Image.open(f).convert('RGB').resize((1280, 720), Image.LANCZOS)).astype(float))
lum = lambda x: x[..., 0]*.3+x[..., 1]*.5+x[..., 2]*.2
def flame_w(x):
    mx = x[..., :3].max(-1); s = (mx-x[..., 1])/np.maximum(mx, 1); w = np.clip((s-.45)/.2, 0, 1)*(np.minimum(x[..., 0], x[..., 2]) > x[..., 1]*1.25)
    o = np.ones(w.shape); x0, y0, x1, y1 = BX; o[y0:y1, x0:x1] = w[y0:y1, x0:x1]; return o
def body(x): m = np.zeros(x.shape[:2], bool); x0, y0, x1, y1 = BX; m[y0:y1, x0:x1] = True; return m & (x[..., 3] > 240) & (flame_w(x) < .1)
def ref(x):
    px = x[(x[..., 3] > 240) & (flame_w(x) > .9)][:, :3]; lp = lum(px); L = []; K = []
    for k in range(0, 256, 6):
        m = (lp >= k) & (lp < k+6)
        if m.sum() > 40: K.append(k+3); L.append(px[m].mean(0))
    L = np.array(L); b = x[body(x)][:, :3]
    return np.stack([np.interp(np.arange(256), K, L[:, c]) for c in range(3)], -1), np.percentile(lp, PC), b.mean(0), b.std(0)
A, B = ref(load(T+'in_anya/anya_rampage_DR.png')), ref(load(T+'in_anya/anya_rampage_DR_end.png'))
D = O+'anya_rampage_D_R_v1/'; os.makedirs(D, exist_ok=True)
for f in glob.glob(D+'*'): os.remove(f)
for i in range(108): Image.open(f'{O}anya_rampage_D_v3/frame_{i:03d}.webp').save(f'{D}frame_{i:03d}.webp', quality=90)
for n, f in enumerate(raw):
    if not n: continue
    t = n/24; lut, q, bm, bs = [a*(1-t)+b*t for a, b in zip(A, B)]; x = load(f); w = flame_w(x)[..., None]; bb = x[body(x)][:, :3]
    c = (x[..., :3]-bb.mean(0))/bb.std(0)*bs+bm; l = lum(x); fp = l[(x[..., 3] > 240) & (w[..., 0] > .9)]
    l = l*.15+np.interp(l, np.percentile(fp, PC)+np.arange(51)*1e-6, q)*.85; fl = lut[np.clip(l, 0, 255).astype(int)]*.92+x[..., :3]*.08
    Image.fromarray(np.dstack([(fl*w+c*(1-w)).clip(0, 255), x[..., 3]]).round().astype(np.uint8)).save(f'{D}frame_{107+n:03d}.webp', quality=90)
S = Image.new('RGB', (5*400, 3*310), (70, 30, 40))
for n, i in enumerate([106, 107, 108, 110, 112, 114, 116, 118, 120, 122, 124, 126, 128, 130, 131]):
    m = Image.open(f'{D}frame_{i:03d}.webp').crop((150, 0, 1130, 720)).resize((395, 290)); S.paste(m, (n%5*400, n//5*310), m)
S.save(sys.argv[1])
