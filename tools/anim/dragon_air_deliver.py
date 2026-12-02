# 王座徘徊者第四型態（bl_dragon_sky）交件：Wan 生成空間的格子 → resources/enemy/anim/<stem>_<kind>_vN ＋ anim.json
# 12-02 Ray：待機改用 cut_2 第一格那張寬幅 A（dragon_sky_A_wide），立繪也換成它 ⇒ 畫布＝1536×1024 的 A_wide。
# 格子是 tivot_wan to_green 的輸出（生成 720×480、存成 480×320）：A_wide 依 union 框裁切 → 等比縮到 720×480×FIT → 置中。
# 這支做逆變換：輸出像素 → 生成像素 → A_wide 座標，box 寫成 A_wide 畫布上的 [x, y, w, h]。
# 用法：python dragon_air_deliver.py <格資料夾> <輸出資料夾> [--loop 0|1] [--fps 24] [--union x0 y0 x1 y1]
import argparse, glob, json, os
from PIL import Image
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst')
ap.add_argument('--loop', type=int, default=0); ap.add_argument('--fps', type=float, default=24)
ap.add_argument('--union', type=int, nargs=4, default=[99, 28, 1437, 1002])   # sky_fold／sky_bite／待機的 A 外框（prep_wan.py 印的 union）
ap.add_argument('--fit', type=float, default=0.78)
a = ap.parse_args()
GW, GH = 720, 480
u = a.union; uw, uh = u[2] - u[0], u[3] - u[1]
s = min(GW * a.fit / uw, GH * a.fit / uh); iw, ih = round(uw * s), round(uh * s)
ox, oy = (GW - iw) // 2, round((GH - ih) * 0.5)
fs = sorted(glob.glob(os.path.join(a.src, 'frame_*.webp'))); ims = [Image.open(f).convert('RGBA') for f in fs]
OW, OH = ims[0].size; k = OW / GW                      # 輸出像素 / 生成像素
bb = [im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox() for im in ims]
U = (min(b[0] for b in bb if b), min(b[1] for b in bb if b), max(b[2] for b in bb if b), max(b[3] for b in bb if b))
os.makedirs(a.dst, exist_ok=True)
for i, im in enumerate(ims): im.crop(U).save(os.path.join(a.dst, f'frame_{i:02d}.webp'), 'WEBP', quality=82)
sx, sy = iw / uw, ih / uh                              # 實際縮放（含 round）
to_canvas = lambda px, py: (u[0] + (px / k - ox) / sx, u[1] + (py / k - oy) / sy)
x0, y0 = to_canvas(U[0], U[1]); x1, y1 = to_canvas(U[2], U[3])
j = {'canvas': [1536, 1024], 'box': [round(x0), round(y0), round(x1 - x0), round(y1 - y0)], 'frames': len(ims), 'fps': a.fps,
     'loop': bool(a.loop), 'px': [U[2] - U[0], U[3] - U[1]], 'from': os.path.relpath(a.src, os.path.dirname(os.path.dirname(a.src))).replace('\\', '/')}
json.dump(j, open(os.path.join(a.dst, 'anim.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
print(os.path.basename(a.dst), len(ims), '格 box', j['box'], 'px', j['px'])
