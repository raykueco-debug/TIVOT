"""「射擊目標是雙翼」的落點表（12-29 A.L.「射擊目標是雙翼 不可以射到安雅」）：
讀待機動檔每一格 → 立繪畫布上切 64×43 格 → 只留「九成以上的格都是紫燄翼、而且離身體（任何一格的非翼像素）至少兩格遠」的格心，
印出 [x,y]（畫布比例的千分之幾）貼進 config 的 ENEMY_AIM。用法：wing_aim.py <待機資料夾> [檢視圖輸出]"""
import sys, json, glob
import numpy as np
from PIL import Image, ImageDraw
D = sys.argv[1].rstrip('/')+'/'; j = json.load(open(D+'anim.json', encoding='utf8')); W, H = j['canvas']; w, h = 1536//4, round(1536/4*H/W); N = 64; M = round(N*H/W)
fs = sorted(glob.glob(D+'frame_*.webp')); px = j.get('px') or Image.open(fs[0]).size; box = j.get('box') or [0, 0, W, H]; k = w/W
wing = np.zeros((M, N)); body = np.zeros((M, N), bool); base = None
for n, f in enumerate(fs):
    im = Image.open(f).convert('RGBA'); r = (j.get('rects') or [[0, 0, *px]]*len(fs))[n]; c = Image.new('RGBA', (w, h))
    sx, sy = box[2]/px[0]*k, box[3]/px[1]*k
    p = im.resize((max(1, round(r[2]*sx)), max(1, round(r[3]*sy)))); c.paste(p, (round(box[0]*k+r[0]*sx), round(box[1]*k+r[1]*sy)))
    a = np.asarray(c).astype(float); base = base or c; R, G, B, A = a[..., 0], a[..., 1], a[..., 2], a[..., 3]; op = A > 128
    mx, mn = a[..., :3].max(-1), a[..., :3].min(-1); pur = op & (B >= R) & (R > G+20) & ((mx-mn)/np.maximum(mx, 1) > 0.55)
    # 燄心是白的：把紫色往外長幾像素再收回來，填掉燄心
    from scipy import ndimage as nd
    flame = op & nd.binary_closing(np.pad(pur, 12), iterations=6)[12:-12, 12:-12]; other = nd.binary_opening(op & ~flame, iterations=2)
    lab, m = nd.label(other); 
    if m: sz = nd.sum(other, lab, range(1, m+1)); other = lab == (1+int(np.argmax(sz)))   # 最大的一塊非翼＝身體
    ys, xs = np.linspace(0, h, M+1).astype(int), np.linspace(0, w, N+1).astype(int)
    for y in range(M):
        for x in range(N):
            s = np.s_[ys[y]:ys[y+1], xs[x]:xs[x+1]]; wing[y, x] += flame[s].mean() > 0.85; body[y, x] |= other[s].any()
ok = (wing >= 0.9*len(fs)) & ~nd.binary_dilation(body, np.ones((3, 3)), iterations=2)
pts = [[round((x+.5)/N*1000), round((y+.5)/M*1000)] for y in range(M) for x in range(N) if ok[y, x]]
print(len(pts), json.dumps(pts, separators=(',', ':')))
if len(sys.argv) > 2:
    c = Image.new('RGB', (w, h), (60, 90, 70)); c.paste(base, (0, 0), base); d = ImageDraw.Draw(c)
    for x, y in pts: d.ellipse([x/1000*w-2, y/1000*h-2, x/1000*w+2, y/1000*h+2], fill=(255, 230, 0))
    c.resize((w*2, h*2)).save(sys.argv[2])
