"""樹寄生龍平台戰（A 造型）：Wan 各段 → 整格出場片＋待機＋前景地板（挖爪子的洞）。
用法：py tools/anim/treelift_film.py <A|C>（A＝舊關鍵格那批、C＝12-15 粗摳重出＋細手那批）
片子 768×832＝敵窗；平台地平線在 y=586（＝背景 721/1024）。龍身在地板後、兩隻爪在地板前。"""
from PIL import Image
import numpy as np, cv2, glob, json, os, sys
SET = sys.argv[1]; NAME = {'A': 'a', 'C': 'slim'}[SET]; P = 'treelift' + SET + '_'
W, H, HY = 768, 832, 586
BODY = {'A': 1110, 'C': 945}[SET]; S = {'A': 0.47, 'C': 0.55}[SET]          # 龍圖（1254 座標）的哪一列貼在地平線、縮放
CLAW = {'A': [(-160, 395), (868, 1420)], 'C': [(-160, 328), (863, 1420)]}[SET]   # 爪子的橫向範圍（1254 座標）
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
            for c in (1, 2): l[..., c] = (l[..., c] - l[..., c][m].mean()) * (0.6 if SET == 'A' else 0.35) + t[c]
            a[..., :3] = (np.clip(cv2.cvtColor(l, cv2.COLOR_LAB2RGB), 0, 1) * 255).round()
        out.append(Image.fromarray(a))
    return out
def save(d, ims, **j):
    os.makedirs(d, exist_ok=True); [os.remove(x) for x in glob.glob(d + 'frame_*.webp')]
    for i, im in enumerate(ims): im.save(d + 'frame_%02d.webp' % i, quality=82, alpha_quality=88, method=4)
    json.dump(dict(frames=len(ims), fps=24, **j), open(d + 'anim.json', 'w', encoding='utf8'), ensure_ascii=False)
    print(d, len(ims), '格', sum(os.path.getsize(f) for f in glob.glob(d + '*')) // 1024, 'KB')
EXP = json.load(open(SRC + '../export/' + P + 'all_cut/export.json', encoding='utf8'))   # A.L. 在 animechk 剪的取格＋停格（來源＝treelift_tone.py 校過色的 *_all）
film = [Image.open(x).convert('RGBA') for x in sorted(glob.glob(SRC + P + 'all/frame_*.webp'))]; KEEP = EXP['kept_index']; holds = EXP['holds'][:]
pos = lambda n: next(i for i, k in enumerate(KEEP) if k >= n)   # 原片格號 → 剪完後的格號
idle = [place(x) for x in F('idle_fix')]
# 爪子的接地影（12-15 A.L.「影子不要抖」）：位置固定的一張，烘在爪子底下（片子從落爪那格才有）；卡上 noShadow 關掉每格重算的投影
u = np.max([np.asarray(x)[..., 3] for x in idle], 0) * claw
sh = cv2.GaussianBlur(np.roll(u, (9, 7), (0, 1)).astype('float32'), (0, 0), 7) / 255 * 0.62; sh[:HY] = 0
half = np.arange(W)[None] < W // 2
def dark(im, m):
    z = np.zeros((H, W, 4), 'uint8'); z[..., 3] = (m * 255).round(); o = im.copy(); o.alpha_composite(Image.fromarray(z)); return o
LAND = (8, 62); ims = []      # 原片的落爪格
for i in KEEP:
    im = film[i]
    m = sh * np.where(half, i >= LAND[0], i >= LAND[1]); f0 = dark(Image.fromarray(floor), m); g0 = np.asarray(f0).copy(); g0[claw, 3] = 0
    o = f0.copy(); o.alpha_composite(place(im)); o.alpha_composite(Image.fromarray(g0)); ims.append(o)
holds[pos(9)] = 22          # 第一隻爪攀定後停一秒（A.L. 12-15）
save(OUT + f'tree_dragon_lift_{NAME}_entry_v2/', ims, holds=holds)
def under(im): z = dark(Image.new('RGBA', (W, H)), sh); z.alpha_composite(im); return z
idle = [under(x) for x in idle]
RK = [k for k, n in zip(KEEP, EXP['holds']) if k >= 132 for _ in range(n)]   # A＝吼叫（同一份剪輯的張嘴→收回，停格直接展開）
save(OUT + f'tree_dragon_lift_{NAME}_roar_v1/', [under(place(film[k])) for k in RK], canvas=[W, H], box=[0, 0, W, H], px=[W, H], loop=False)
print('吼叫 張滿', RK.index(157))
IE = json.load(open(SRC + '../export/' + P + 'idle_fix_cut/export.json', encoding='utf8')); idle = [idle[k] for k in IE['kept_index']]   # A.L. 剪的待機：停格走 seq
save(OUT + f'mon_tree_dragon_lift_{NAME}_idle_v3/', idle, seq=[i for i, n in enumerate(IE['holds']) for _ in range(n)], canvas=[W, H], box=[0, 0, W, H], px=[W, H], loop=True)
idle[0].save(f'resources/enemy/mon_tree_dragon_lift_{NAME}.webp', quality=90)
# 洞照爪子自己的輪廓開（稍微放大、邊緣柔化）：方形的洞會露出底下敵人影子的邊，看起來是一塊方形色差
sc = bg.height / H; a = np.asarray(bg.convert('RGBA')).copy()
h = np.zeros((bg.height, bg.width)); big = np.asarray(Image.fromarray(u.astype('uint8')).resize((round(W * sc), bg.height))).astype(float); x1 = (bg.width - big.shape[1]) // 2
h[:, x1:x1 + big.shape[1]] = big; hs = np.zeros_like(h); hs[:, x1:x1 + big.shape[1]] = cv2.resize(sh, (big.shape[1], bg.height)); a[..., :3] = (a[..., :3] * (1 - hs[..., None])).round(); h = np.clip(cv2.GaussianBlur(cv2.dilate(h, np.ones((5, 5))), (0, 0), 1.2), 0, 255)
a[..., 3] = 255 - h; a[:721, :, 3] = 0
Image.fromarray(a).save(f'resources/enemy/mon_tree_dragon_lift_{NAME}_fg.webp', quality=90)
a, b = pos(157), pos(169)
print('落爪', [pos(x) for x in LAND], '大吼震動 從第', a, '格、', round(sum(holds[a:b]) * 1000 / 24), 'ms；全長', round(sum(holds) / 24, 2), '秒')
