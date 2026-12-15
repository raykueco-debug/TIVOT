"""樹寄生龍平台戰（A 造型）：Wan 各段 → 整格出場片＋待機＋前景地板（挖爪子的洞）。
用法：py tools/anim/treelift_film.py <A|C>（A＝舊關鍵格那批、C＝12-15 粗摳重出＋細手那批）
片子 768×832＝敵窗；平台地平線在 y=586（＝背景 721/1024）。龍身在地板後、兩隻爪在地板前。"""
from PIL import Image
import numpy as np, cv2, glob, json, os, sys
SET = sys.argv[1]; P = 'treelift' + SET + '_'
W, H, HY = 768, 832, 586
BODY = {'A': 1110, 'C': 945}[SET]; S = {'A': 0.47, 'C': 0.55}[SET]          # 龍圖（1254 座標）的哪一列貼在地平線、縮放
CLAW = {'A': [(-160, 395), (868, 1420)], 'C': [(-160, 400), (850, 1420)]}[SET]   # 爪子的橫向範圍（1254 座標）
SRC = '../ComfyUI-master/tivot_wan/out/enemy_atk/'; OUT = 'resources/enemy/anim/'
OX, OY = (W - 1254 * S) / 2, HY - BODY * S
K = round(1560 * S); PX, PY = round(OX - 153 * S), round(OY - 220 * S)
bg = Image.open('resources/background/undercity/uc_lift_platform.webp').convert('RGB')
b = bg.resize((round(bg.width * H / bg.height), H), Image.LANCZOS); x0 = (b.width - W) // 2
floor = np.asarray(b.crop((x0, 0, x0 + W, H)).convert('RGBA')).copy(); floor[:HY, :, 3] = 0
claw = np.zeros((H, W), bool)
for l, r in CLAW: claw[HY:, max(0, round(OX + l * S)):min(W, round(OX + r * S))] = 1
front = floor.copy(); front[claw, 3] = 0
F = lambda n: [Image.open(f).convert('RGBA') for f in sorted(glob.glob(SRC + P + n + '/frame_*.webp'))]
def place(im):
    o = Image.new('RGBA', (W, H)); o.alpha_composite(im.resize((K, K), Image.LANCZOS).crop((max(0, -PX), max(0, -PY), K, K)), (max(0, PX), max(0, PY))); return o
def lab(a): return cv2.cvtColor((a[..., :3] / 255).astype('float32'), cv2.COLOR_RGB2LAB)
def tone(fr, ref):   # 開頭沒有人物、Wan 沒做去閃的那一段：每格色偏拉回最後一格
    R = np.asarray(ref); m = R[..., 3] > 200; t = [lab(R)[..., c][m].mean() for c in range(3)]; out = []
    for im in fr:
        a = np.asarray(im).copy(); m = a[..., 3] > 200
        if m.sum() > 400:
            l = lab(a)
            for c in (1, 2): l[..., c] = (l[..., c] - l[..., c][m].mean()) * 0.6 + t[c]
            a[..., :3] = (np.clip(cv2.cvtColor(l, cv2.COLOR_LAB2RGB), 0, 1) * 255).round()
        out.append(Image.fromarray(a))
    return out
def save(d, ims, **j):
    os.makedirs(d, exist_ok=True)
    for i, im in enumerate(ims): im.save(d + 'frame_%02d.webp' % i, quality=82, alpha_quality=88, method=4)
    json.dump(dict(frames=len(ims), fps=24, **j), open(d + 'anim.json', 'w', encoding='utf8'), ensure_ascii=False)
    print(d, len(ims), '格', sum(os.path.getsize(f) for f in glob.glob(d + '*')) // 1024, 'KB')
c1 = F('empty_c1'); c1 = tone(c1, c1[-1])
segs = [c1, F('climb1_c2')[1:], F('climb2_c3')[1:], F('idle_AB_roar')[1:], F('roar_BA_roar')[1:]]
film = [x for s in segs for x in s]; at = np.cumsum([0] + [len(s) for s in segs])
fl, fr = Image.fromarray(floor), Image.fromarray(front); ims = []
for im in film:
    o = fl.copy(); o.alpha_composite(place(im)); o.alpha_composite(fr); ims.append(o)
holds = [1] * len(ims); holds[9] = 22          # 第一隻爪攀定後停一秒（A.L. 12-15）
save(OUT + f'tree_dragon_lift_{SET}_entry_v1/', ims, holds=holds)
idle = [place(x) for x in F('idle_idleloop')]
save(OUT + f'mon_tree_dragon_lift_{SET}_idle_v1/', idle, canvas=[W, H], box=[0, 0, W, H], px=[W, H], loop=True)
idle[0].save(f'resources/enemy/mon_tree_dragon_lift_{SET}.webp', quality=90)
# 洞照爪子自己的輪廓開（稍微放大、邊緣柔化）：方形的洞會露出底下敵人影子的邊，看起來是一塊方形色差
sc = bg.height / H; a = np.asarray(bg.convert('RGBA')).copy()
u = np.max([np.asarray(x)[..., 3] for x in idle], 0) * claw
h = np.zeros((bg.height, bg.width)); big = np.asarray(Image.fromarray(u.astype('uint8')).resize((round(W * sc), bg.height))).astype(float); x1 = (bg.width - big.shape[1]) // 2
h[:, x1:x1 + big.shape[1]] = big; h = np.clip(cv2.GaussianBlur(cv2.dilate(h, np.ones((5, 5))), (0, 0), 1.2), 0, 255)
a[..., 3] = 255 - h; a[:721, :, 3] = 0
Image.fromarray(a).save(f'resources/enemy/mon_tree_dragon_lift_{SET}_fg.webp', quality=90)
print('左爪落地 8，右爪落地', at[1] + 15, '，大吼停格', at[4] - 1)
