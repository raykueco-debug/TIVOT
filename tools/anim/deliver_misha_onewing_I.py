"""單翼米夏待機交件（12-30 A.L. 剪 misha_onewing_I_v1_cut，46 張 68 拍，24fps）。
綠幕把紫火的細火舌染成灰褐：右側火翼那一塊裡「不夠紫」的像素，照原立繪火翼的亮度→顏色表重上色；人物不動。
首格＝立繪 1254×1254 依 tivot_wan 的 make_first（960×704、FIT 0.86、OY 0.7）縮放貼上 ⇒ box 由同一組數字換算。"""
import json, os, sys
import numpy as np, cv2
from PIL import Image
T = r'C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/'; SI = 'resources/enemy/_proposals/misha_onewing/v14_1.png'
D = 'resources/enemy/anim/misha_onewing_idle_v1/'; os.makedirs(D, exist_ok=True)
e = json.load(open(T+'export/misha_onewing_I_v1_cut/export.json', encoding='utf8')); assert not any(e['xf'])
seq = [k for k, h in zip(e['kept_index'], e['holds']) for _ in range(h)]; uniq = sorted(set(seq))
si = Image.open(SI).convert('RGBA'); W, H, FIT, OY = 960, 704, .86, .7
bb = si.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox(); bw, bh = bb[2]-bb[0], bb[3]-bb[1]
s = min(W*FIT/bw, H*FIT/bh); ox, oy = (W-round(bw*s))//2, round((H-round(bh*s))*OY)
box = [round(bb[0]-ox/s, 1), round(bb[1]-oy/s, 1), round(W/s, 1), round(H/s, 1)]
# 亮度 → 火翼顏色（取立繪右側那一塊火）
a = np.array(si).astype(float); w = a[60:560, 900:1254].reshape(-1, 4); w = w[w[:, 3] > 240][:, :3]; L = w @ [.299, .587, .114]
lut = np.zeros((256, 3)); cnt = np.zeros(256)
for l in range(256):
    m = np.abs(L-l) < 5
    if m.sum() > 30: lut[l] = w[m].mean(0); cnt[l] = 1
xs = np.where(cnt > 0)[0]; lut = np.stack([np.interp(range(256), xs, lut[xs, c]) for c in range(3)], 1)
yy, xx = np.mgrid[:H, :W]
def region(al):   # 火翼：頭肩右邊、肩繩與披風之上；下緣跟著尾段
    r = np.zeros((H, W), np.uint8); P = lambda x, y: (int(160+x), int(y))
    cv2.fillPoly(r, [np.array([P(338, 0), P(800, 0), P(800, 330), P(520, 330), P(500, 299), P(425, 288), P(420, 255), P(400, 215), P(372, 205), P(372, 190), P(340, 172)])], 1); return cv2.GaussianBlur(r.astype(np.float32), (0, 0), 1.2)
def fix(im):
    x = np.array(im.convert('RGBA')).astype(np.float32); c = x[..., :3]; r, g, b = c[..., 0], c[..., 1], c[..., 2]
    mx, mn = c.max(2), c.min(2); pur = np.minimum(r, b)-g          # 夠不夠紫
    white = np.clip((mn-150)/50, 0, 1); dark = np.clip((40-mx)/20, 0, 1)
    want = np.clip(.62*b, 0, 160); bad = np.clip((want-pur)/np.maximum(want*.5, 1), 0, 1); warm = np.clip((r-b)/25, 0, 1)
    k = np.maximum(bad, warm)*(1-dark)*(1-white*(1-warm))*region(x[..., 3])
    lum = np.clip(c @ np.float32([.299, .587, .114]), 0, 95).astype(int); t = lut[np.clip(lum, 18, 95)]
    x[..., :3] = c*(1-k[..., None])+t*k[..., None]; return Image.fromarray(np.clip(x, 0, 255).round().astype(np.uint8))
if __name__ == '__main__':
    F = [Image.open(T+f'enemy_atk/misha_onewing_I_v1/frame_{i:02d}.webp') for i in uniq]
    for n, f in enumerate(F): fix(f).save(f'{D}frame_{n:02d}.webp', quality=90, method=6)
    json.dump({'canvas': [1254, 1254], 'box': box, 'frames': len(uniq), 'fps': e['fps'], 'loop': True, 'px': [W, H], 'seq': [uniq.index(i) for i in seq]}, open(D+'anim.json', 'w'))
    print(len(uniq), len(seq), box)
    G = (70, 75, 80, 255); o = Image.new('RGB', (1920, 1080))
    for j, n in enumerate((6, 20, 40)):
        for q, im in enumerate((F[n].convert('RGBA'), Image.open(f'{D}frame_{n:02d}.webp').convert('RGBA'))):
            v = Image.new('RGBA', im.size, G); v.alpha_composite(im); o.paste(v.convert('RGB').crop((450, 40, 800, 340)).resize((630, 540), 3), (j*640, q*540))
    if len(sys.argv) > 1: o.save(sys.argv[1])
