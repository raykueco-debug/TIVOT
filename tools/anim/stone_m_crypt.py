# 墓穴突襲型（gk_crypt）M：鬼魂 Kling 片 → 去綠 → 龍本體石化（鬼魂不動）→ 換算回待機畫布 → 交件
# 12-07 Ray：「gk_crypt_ghost_kling40_v1_cut 這個給 m，用特效把龍本體變成石質」「M 播放中整段是石質，效果要淡入淡出」「純視覺」
# 用法：python stone_m_crypt.py <mp4> <export.json> <stone 貼圖 png> <輸出資料夾> [--preview <預覽資料夾>]
#  · 兩種框位：Kling 首幀用 p1（2732 畫布、立繪 ×1.5、左移 214 → 影片 ×0.70278），尾幀用待機 I（gk_crypt_wide_green_16x9）。
#    逐格指定用哪一個（SRC_I），把影片像素換回立繪座標 —— 龍在畫面上的位置大小才會跟待機一致。
#  · 石化只吃「暖色」像素（骨／金），鬼魂是灰綠冷色不吃；胸腔燭火（高彩橘）保留。
#  · 石紋貼圖鎖在立繪座標上（龍不動，紋路就不會在身上滑）。
import argparse, json, os, subprocess, tempfile, glob
import numpy as np
from PIL import Image, ImageFilter

ap = argparse.ArgumentParser()
ap.add_argument('mp4'); ap.add_argument('exp'); ap.add_argument('stone'); ap.add_argument('dst')
ap.add_argument('--preview'); ap.add_argument('--scale', type=float, default=0.75)
ap.add_argument('--frames'); ap.add_argument('--allI', action='store_true'); ap.add_argument('--nostone', action='store_true')
ap.add_argument('--fadein', type=int, default=5); ap.add_argument('--fadeout', type=int, default=4)
a = ap.parse_args()

P_S, P_OX, P_OY = 1.5 * 1920 / 2732, 214 * 1920 / 2732, 0.0          # p1 框位：立繪 → 影片
I_S = (1597 - 322 + 1) / (1501 - 14 + 1); I_OX, I_OY = 322 - 14 * I_S, 109 - 10 * I_S   # 待機框位
SRC_I = {160, 161, 167, 168}                                          # 這幾格是待機框位（其餘是 p1）

# --frames：已抽好的 1920 格（f_001.png…，照順序）＝直接用，mp4／exp 忽略（12-07 墓穴突襲型 D：兩支片接起來的剪格）
if a.frames:
    tmp = a.frames; kept = list(range(len(glob.glob(os.path.join(tmp, 'f_*.png')))))
else:
    kept = json.load(open(a.exp, encoding='utf-8'))['kept_index']
    tmp = tempfile.mkdtemp()
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', a.mp4, os.path.join(tmp, 'f_%03d.png')], check=True)
if a.allI: SRC_I = set(kept)

def key(arr):
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    al = 1 - np.clip((g - np.maximum(r, b) - 25) / 70, 0, 1)
    g2 = np.minimum(g, (r + b) / 2 + 6)
    return np.dstack([r, g2, b]), al

# 輸出畫布（立繪座標）：所有格子換算後的聯集
VW, VH = 1920, 1080
def vrect(s, ox, oy): return ((0 - ox) / s, (0 - oy) / s, (VW - ox) / s, (VH - oy) / s)
rs = [vrect(I_S, I_OX, I_OY) if k in SRC_I else vrect(P_S, P_OX, P_OY) for k in kept]
X0, Y0 = min(r[0] for r in rs), min(r[1] for r in rs); X1, Y1 = max(r[2] for r in rs), max(r[3] for r in rs)
SC = a.scale
OW, OH = int((X1 - X0) * SC), int((Y1 - Y0) * SC)

# 石紋：取貼圖中段平坦區、轉灰、高通，鋪滿立繪座標（鏡射平鋪）
st = np.asarray(Image.open(a.stone).convert('L')).astype(np.float32)
h, w = st.shape
tile = st[int(h * .30):int(h * .72), int(w * .08):int(w * .36)]
tile = tile - np.asarray(Image.fromarray(tile.astype(np.uint8)).filter(ImageFilter.GaussianBlur(18))).astype(np.float32)
tile = np.concatenate([tile, tile[:, ::-1]], 1); tile = np.concatenate([tile, tile[::-1]], 0)
gy, gx = np.mgrid[0:OH, 0:OW]
tex = tile[(gy // 1) % tile.shape[0], (gx // 1) % tile.shape[1]]      # 鎖在輸出畫布（＝立繪座標）

N = len(kept)
def fade(i):
    if i < a.fadein: return i / a.fadein
    if i >= N - a.fadeout: return (N - 1 - i) / a.fadeout
    return 1.0

os.makedirs(a.dst, exist_ok=True)
if a.preview: os.makedirs(a.preview, exist_ok=True)
for i, k in enumerate(kept):
    rgb, al = key(np.asarray(Image.open(os.path.join(tmp, 'f_%03d.png' % (k + 1))).convert('RGB')).astype(np.float32))
    # 影片邊緣羽化（全螢幕鬼臉那幾格才不會在戰鬥畫面上切出一條硬邊）
    fy = np.clip(np.minimum(np.arange(VH), VH - 1 - np.arange(VH)) / 40, 0, 1)[:, None]
    fx = np.clip(np.minimum(np.arange(VW), VW - 1 - np.arange(VW)) / 40, 0, 1)[None, :]
    al = al * fy * fx
    s, ox, oy = (I_S, I_OX, I_OY) if k in SRC_I else (P_S, P_OX, P_OY)
    # 輸出像素 → 立繪座標 → 影片像素（反向取樣）
    im =Image.fromarray(np.dstack([rgb, al * 255]).clip(0, 255).astype(np.uint8))
    M = (1 / SC * s, 0, X0 * s + ox, 0, 1 / SC * s, Y0 * s + oy)
    out = np.asarray(im.transform((OW, OH), Image.AFFINE, M, Image.BICUBIC)).astype(np.float32)
    r, g, b, A = out[..., 0], out[..., 1], out[..., 2], out[..., 3]
    t = fade(i)
    if t > 0 and not a.nostone:
        warm = np.clip((r - g + 2) / 10, 0, 1)                              # 骨／金＝暖；鬼魂灰綠＝冷
        flame = np.clip((r - b - 120) / 40, 0, 1) * np.clip((r - 190) / 30, 0, 1)
        wgt = warm * (1 - flame) * t
        L = (.30 * r + .59 * g + .11 * b)
        Ls = np.clip(28 + L * .78 + tex * .55, 0, 255)
        sr, sg, sb = Ls * 1.00, Ls * .96, Ls * .90                          # 冷灰帶一點暖的石色
        r = r * (1 - wgt) + sr * wgt; g = g * (1 - wgt) + sg * wgt; b = b * (1 - wgt) + sb * wgt
    fr = Image.fromarray(np.dstack([r, g, b, A]).clip(0, 255).astype(np.uint8))
    fr.save(os.path.join(a.dst, 'frame_%02d.webp' % i), 'WEBP', quality=82)
    if a.preview:
        bg = Image.new('RGBA', fr.size, (34, 32, 38, 255)); bg.alpha_composite(fr)
        bg.convert('RGB').resize((1280, int(1280 * OH / OW))).save(os.path.join(a.preview, 'frame_%03d.webp' % i), 'WEBP', quality=85)
box = [round(X0), round(Y0), round(X1 - X0), round(Y1 - Y0)]
json.dump({'canvas': [1536, 1024], 'box': box, 'frames': N, 'fps': 24, 'loop': False, 'px': [OW, OH]},
          open(os.path.join(a.dst, 'anim.json'), 'w', encoding='utf-8'), indent=1)
print(N, 'frames', 'box', box, 'px', OW, OH)
