#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""地下古城的地圖產生器（ver -2399）。

Ray：「按照大溶洞的方式做一個地下古城」
     「但是風格與溶洞不同，以岩洞通道為主，先不指定（入口），沒有發光植物跟胞子、地下湖等，
       比較像是風蝕迴廊，但各腔室還是要有一些有辨識度的場景，穿過迴廊抵達巨大腔室，地面是地下都市」

⇒ 與 build_cave.py 同一套輸出格式（飛行頁同一支地底引擎讀，`?world=undercity`）：
    undercity/cave_hm.png   R＝地面高度/8、G＝天頂高度/8（255＝天頂的洞）、B＝發光（這裡一律 0）
    undercity/cave_aux.png  R＝光柱遮罩、G＝溢光（這裡是暖色：天光的反光＋城裡的燈）、B＝地貌類別
    undercity/cave_col.png  地面顏色（砂岩）
    undercity/world.js      window.UNDERCITY_DATA＝{v, start, rooms, exit, city}（飛行頁只在 ?world=undercity 時載入）

    D 入口豎井 ── 石柱廳 ─────────── 迴廊盡頭（死路）
         │
       天光裂隙
         │
       層岩高廳 ── 風穴（死路）
         │
       崩落廳 ── 拱門峽 ── 斷橋深谷 ── 地下都市（巨大腔室）
    ver -2426 再加 7 間（×1.7）：斷柱迴廊（拱門峽）、裂光側室（天光裂隙）、星孔廳（層岩高廳）、
    落石坡（斷橋深谷—雙拱廳）、雙拱廳（—迴廊盡頭）、層岩小廳（石柱廳—風穴）、懸崖廊（拱門峽—斷橋深谷）

⚠ 尺度同大溶谷：768² 排好、輸出前加密成 1536²（飛行頁地底 MAP_SCALE＝10）。
⚠ 船的定高、岩層、地面與天頂的編碼與 build_cave.py 相同（改一邊要改另一邊）。
用法：python flight/build_undercity.py
"""
import hashlib, json, math, os, re
import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'undercity')
N = 768
SEED = 2399
rng = np.random.default_rng(SEED)
FLOOR_SCALE = 8; CEIL_SCALE = 8; HOLE = 255
ZOFF = 400                     # ＝ build_cave.py
ALT = 700 + ZOFF               # 船的定高 ＝ flight/index.html 的 CAVE_ALT
SOLID = 1900
SLAB = 1700                    # ＝ flight/index.html 的 CAVE_SLAB
WALL_W = 7
CITY = 'Z'

# 鍵 → 位置／大小／地面／天頂／場景
ROOMS = {
    'A': dict(no=1, x=90,  y=690, a=46, b=42, rot=0,   floor=260, ceil=950,  name='入口豎井'),   # -2427：水往下流 12→3→2→1，地面跟著一路降
    'B': dict(no=2, x=240, y=600, a=62, b=48, rot=-20, floor=290, ceil=1450, g=(1.2, 1.2), pillars=11, name='石柱廳'),
    'C': dict(no=3, x=105, y=440, a=92, b=56, rot=75,  floor=320, ceil=1500, slit=1, name='天光裂隙'),   # 12-12（Ray：「3D 地圖照 2D 為參考全改，地形也重做」）樣本：72×42 → 92×56、頂 1150 → 1500（2D 長捲軸＝湖在遠遠的下方、四周一階一階的岩台）
    'E': dict(no=4, x=150, y=205, a=60, b=50, rot=10,  floor=200, ceil=1500, g=(1.15, 1.15), strata=1, name='層岩高廳'),
    'F': dict(no=5, x=360, y=110, a=64, b=46, rot=-10, floor=300, ceil=1450, g=(1.2, 1.2), boulders=14, name='崩落廳'),
    'D': dict(no=6, x=585, y=115, a=66, b=44, rot=15,  floor=300, ceil=1300, arch=1, name='障氣沼澤'),   # -3417 由拱門峽改（Ray：「拱門峽改成障氣沼澤 牆上爬滿低彩度藤蔓」）
    'G': dict(no=7, x=690, y=320, a=56, b=52, rot=80,  floor=320, ceil=1150, chasm=1, name='斷橋深谷'),
    'H': dict(no=8, x=305, y=330, a=50, b=42, rot=30,  floor=280, ceil=1450, g=(1.2, 1.2), pores=7, name='風穴'),
    'I': dict(no=9, x=430, y=720, a=44, b=40, rot=0,   floor=300, ceil=1400, g=(1.3, 1.3), name='迴廊盡頭'),
    'Z': dict(no=10, x=470, y=500, a=150, b=128, rot=-8, floor=120, ceil=1650, city=1, holes=5, name='地下都市'),
    # ver -2426（Ray：「把腔室數量 ×1.7」）：10 → 17。擺在既有腔室之間的空地，幾條連成迴圈（不只是死路）。
    # ⚠ 這幾間（NEW）的場景與迴廊**用另一條亂數**（rng2）—— 不然整條亂數序列位移，地下都市的建築／高塔
    #   （連帶地表樹海的樹位，crowns.js）會整個重排。
    'J': dict(no=11, x=470, y=240, a=105, b=78, rot=5,  floor=290, ceil=1700, pillars=6, name='斷柱迴廊'),   # -3428（Ray：「腔室再大一點 廣大 多柱」）：52×40 → 85×62 → 105×78（-3429「再大一點」）、頂 1150 → 1700
    'K': dict(no=12, x=60,  y=318, a=34, b=40, rot=90,  floor=520, ceil=1550, g=(1.25, 1.0), slit=1, name='裂光側室'),   # -2427：地勢高，水源
    'L': dict(no=13, x=70,  y=75,  a=44, b=40, rot=0,   floor=290, ceil=1450, g=(1.2, 1.2), pores=9, name='星孔廳'),
    'M': dict(no=14, x=712, y=560, a=40, b=52, rot=70,  floor=300, ceil=1400, g=(1.15, 1.15), boulders=10, name='落石坡'),
    'N': dict(no=15, x=640, y=712, a=52, b=36, rot=0,   floor=300, ceil=1200, wind=1, name='無底風穴'),   # -2434（Ray：「15 刪掉改成風穴，無底，有氣流一直往上吹，頂有外部光源…只出不進」）
    'O': dict(no=16, x=228, y=468, a=40, b=34, rot=20,  floor=290, ceil=1450, g=(1.25, 1.25), strata=1, name='層岩小廳'),
    'P': dict(no=17, x=712, y=195, a=32, b=40, rot=80,  floor=300, ceil=1450, g=(1.15, 1.15), chasm=1, name='懸崖廊'),
}
# 12-12 全改（Ray：「照這方向全改」）：g＝形狀放大倍數（只放大腔室的形狀，亂數擺位照舊用 a/b ⇒ 地下都市不重排）、頂拉高
NEW = {'J', 'K', 'L', 'M', 'N', 'O', 'P'}
# -2427（Ray：「9 跟 15 不要連結、3 跟 4 不要連結」）：這兩條**亂數照抽、只是不挖** —— 拿掉的話亂數序列位移，地下都市整個重排
SKIP = {('C', 'E'), ('N', 'I')}
LPTS = {}                                         # 每條迴廊的中心線（水沿著它流）
OUTW = 12                                        # 地圖最左邊這一條＝洞外（雲海＋天），出口從 1 號往左挖出去
rng2 = np.random.default_rng(SEED + 26)
LINKS = [('A', 'B', 14), ('B', 'C', 13), ('C', 'E', 14), ('E', 'F', 14), ('F', 'D', 15),
         ('D', 'G', 14), ('G', 'Z', 17), ('B', 'I', 12), ('E', 'H', 12)]
LINKS_NEW = [('D', 'J', 12), ('C', 'K', 12), ('E', 'L', 12), ('G', 'M', 13), ('M', 'N', 12), ('N', 'I', 12),
             ('B', 'O', 11), ('O', 'H', 11), ('D', 'P', 12), ('P', 'G', 12)]

# 迴廊起點的位移（ver -3408，Ray 認可：16 層岩小廳與 3 天光裂隙進 2 石柱廳的口太近）：
#   2→16 那條的起點從 2 的中心挪到東北側 ⇒ 口移到 2 的東北緣。只改起點座標，亂數一個都沒多抽／少抽（LINKS 順序不動）。
LINK_FROM = {('B', 'O'): (58, -34)}
# 12 裂光側室（K）的天頂開口＋大瀑布（ver -3408，Ray 認可）：水從上空直落進 12，再沿 12→3→2→1 的水道流出洞外
SKYFALL = dict(room='K', r=9.0, fall_r=230)     # r＝開口半徑（格）、fall_r＝主水柱半徑（世界單位）；-3409（Ray：「太單薄，像光柱」）由 4.5／120 加粗，旁邊再兩股
rng3 = np.random.default_rng(SEED + 3409)       # -3409 新加的模型擺位走這一條（不動 rng／rng2，地下都市不重排）
def h2(i, j): q = math.sin(i * 127.1 + j * 311.7) * 43758.5453; return q - math.floor(q)
YY, XX = np.mgrid[0:N, 0:N].astype(np.float32)
def fbm(n, octaves=5, base=64, persistence=0.5):
    out = np.zeros((n, n), np.float32); amp, tot, cell = 1.0, 0.0, base
    for _ in range(octaves):
        g = max(2, n // cell + 2)
        grid = rng.random((g, g)).astype(np.float32)
        out += cv2.resize(grid, (n + cell, n + cell), interpolation=cv2.INTER_CUBIC)[:n, :n] * amp
        tot += amp; amp *= persistence; cell = max(2, cell // 2)
    out /= tot
    return (out - out.min()) / (out.max() - out.min() + 1e-6)
def disc(cx, cy, r, soft=1.0):
    return np.clip((1 - np.sqrt((XX - cx) ** 2 + (YY - cy) ** 2) / r) / soft, 0, 1)
def seg_dist(ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    t = np.clip(((XX - ax) * vx + (YY - ay) * vy) / (vx * vx + vy * vy + 1e-9), 0, 1)
    return np.sqrt((XX - ax - t * vx) ** 2 + (YY - ay - t * vy) ** 2)
def room_uv(R):
    c, s = math.cos(math.radians(R['rot'])), math.sin(math.radians(R['rot']))
    return ((XX - R['x']) * c + (YY - R['y']) * s) / R['a'], (-(XX - R['x']) * s + (YY - R['y']) * c) / R['b']

wob = (fbm(N, 4, 28, 0.55) - 0.5) * 2
scal = (fbm(N, 3, 7, 0.5) - 0.5) * 2             # 風蝕的扇貝：高頻、淺
room_f = {}
for k, R in ROOMS.items():
    u, v = room_uv(R)
    w = 0.10 if R.get('city') else 0.28
    ga, gb = R.get('g', (1.0, 1.0))
    room_f[k] = (1 + w * wob + 0.06 * scal - np.sqrt((u / ga) ** 2 + (v / gb) ** 2)) * R['b'] * gb
best = np.full((N, N), -1e9, np.float32); owner = np.full((N, N), '', object)
for k, f in room_f.items():
    m = f > best; owner[m] = k; best = np.where(m, f, best)
in_room = best > 0

# ── 風蝕迴廊：蛇行的多段折線，壁面扇貝狀 ─────────────────────────────
tunnel_f = np.full((N, N), -1e9, np.float32)
for a, b, hw in LINKS + LINKS_NEW:
    R_ = rng2 if (a, b, hw) in LINKS_NEW else rng
    ax, ay, bx, by = ROOMS[a]['x'], ROOMS[a]['y'], ROOMS[b]['x'], ROOMS[b]['y']
    if (a, b) in LINK_FROM: ax, ay = ax + LINK_FROM[(a, b)][0], ay + LINK_FROM[(a, b)][1]   # 只挪口、不改連線（亂數照抽）
    L = math.hypot(bx - ax, by - ay); nx, ny = -(by - ay) / L, (bx - ax) / L
    amp, ph, nseg = R_.uniform(0.06, 0.13) * L, R_.uniform(0, 6.28), 7
    pts = []
    for i in range(nseg + 1):
        t = i / nseg
        o = math.sin(t * math.pi * R_.uniform(1.6, 2.4) + ph) * amp * math.sin(t * math.pi)
        pts.append((ax + (bx - ax) * t + nx * o, ay + (by - ay) * t + ny * o))
    LPTS[(a, b)] = pts
    if (a, b) in SKIP: continue
    d = np.full((N, N), 1e9, np.float32)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        d = np.minimum(d, seg_dist(x0, y0, x1, y1))
    tunnel_f = np.maximum(tunnel_f, hw * (1 + 0.32 * wob + 0.18 * scal) - d)
# ── 出口（-2427，Ray：「從 1 流到地圖外，出口做成一個開口，外面是雲海」）：1 號往左一條迴廊挖到地圖邊 ──
ax_, ay_ = ROOMS['A']['x'], ROOMS['A']['y']
MOUTH = [(ax_, ay_), (ax_ - 30, ay_ + 6), (ax_ - 58, ay_ + 4), (OUTW - 4, ay_ + 10)]
d = np.full((N, N), 1e9, np.float32)
for (x0, y0), (x1, y1) in zip(MOUTH, MOUTH[1:]):
    d = np.minimum(d, seg_dist(x0, y0, x1, y1))
tunnel_f = np.maximum(tunnel_f, 18 * (1 + 0.18 * wob + 0.10 * scal) - d)
outside = (XX < OUTW + 7 * wob + 3 * scal) & (np.abs(YY - (ay_ + 10)) < 70 + 18 * wob)   # -2428：只留出口外那一段；-2436：崖面的邊照風蝕的起伏走（直線的邊從洞裡看出去是一道直角的黑柱＝破圖）
openm = (best > 0) | (tunnel_f > 0) | outside
# 12-16（Ray：「迴廊盡頭的3D圖不要有出口 封起來」）：9 號放大之後碰到地圖下緣，那一段牆沒了、看得到洞外的天 ⇒ 地圖四邊留 EDGE 格一定是岩石（洞口 outside 那一條除外）
EDGE = 13 + 6 * wob + 4 * scal                      # 照風蝕的起伏走，不是一道直牆
openm &= ((XX >= EDGE) & (XX < N - EDGE) & (YY >= EDGE) & (YY < N - EDGE)) | outside | (XX < OUTW + 30) & (tunnel_f > 0)
dist = cv2.distanceTransform(openm.astype(np.uint8), cv2.DIST_L2, 5).astype(np.float32)

def field(key, default):
    num = np.zeros((N, N), np.float32); den = np.zeros((N, N), np.float32)
    for k, R in ROOMS.items():
        dd = np.sqrt((XX - R['x']) ** 2 + (YY - R['y']) ** 2) / max(R['a'], R['b'])
        w = 1.0 / (dd ** 4 + 1e-3); num += w * R.get(key, default); den += w
    return num / den
floor_base = field('floor', 300) + ZOFF
ceil_top = field('ceil', 1000) + ZOFF
roomness = np.clip(best / 12.0, 0, 1)

# 地面：風吹出的沙紋＋緩起伏；迴廊天頂壓低成管狀
dune = np.sin((XX * 0.8 + YY * 0.45) * 0.55 + fbm(N, 3, 32, 0.5) * 6) * 9
floor = floor_base + (fbm(N, 5, 80, 0.5) - 0.5) * 90 + dune
ceil = ceil_top * roomness + (ALT + 230 + (fbm(N, 3, 40, 0.5) - 0.5) * 120) * (1 - roomness)
ceil = ceil - fbm(N, 4, 24, 0.55) * 90 * roomness

pillar_core = np.zeros((N, N), bool)
PILLARS = []                                       # 風蝕石柱 [x, y, 半徑]（世界座標）
HOODOOS = []                                       # 12-12 晚（Ray：「石柱廳的 3D 要修得跟 2D 像一點 形狀跟色調都是」）：2 石柱廳的柱不進高度圖（直筒），由飛行頁 ucPropGeom 畫成一節一節的風蝕砂岩柱
holes = []
chasm = np.zeros((N, N), np.float32)
chasm_g = np.zeros((N, N), np.float32)            # 斷橋深谷那一間的谷底（樹海）
bridge_m = np.zeros((N, N), bool); bridge_par = np.zeros((N, N), bool); wind_m = np.zeros((N, N), bool)
BR_GAP = (0.30, 0.47)                             # 斷口（u）：偏往 14
BR_Z = 320 + ZOFF                                 # 橋面高 ＝ 斷橋深谷的地面
FOREST_Z = 470                                    # 谷底（樹海的地面）
strata_k = np.zeros((N, N), np.float32)
BOULDERS = []   # 落石（-3431）：[x, y, 半徑, 高]（世界座標）
rng_main = rng
for k, R in ROOMS.items():
    rng = rng2 if k in NEW else rng_main                # 新腔室走自己那條亂數（見 NEW）
    rmask = owner == k
    u, v = room_uv(R)
    def inside(n, margin=0.8, sep=10):
        out = []
        for _ in range(n * 60):
            ang, rr = rng.uniform(0, 6.283), math.sqrt(rng.uniform(0, 1)) * margin
            c, s = math.cos(math.radians(R['rot'])), math.sin(math.radians(R['rot']))
            lu, lv = math.cos(ang) * rr * R['a'], math.sin(ang) * rr * R['b']
            px, py = R['x'] + lu * c - lv * s, R['y'] + lu * s + lv * c
            if all(math.hypot(px - qx, py - qy) > sep for qx, qy in out):
                out.append((px, py))
            if len(out) >= n: break
        return out
    if k == 'A':                                   # 進出口：正上方的天井（＝起點）
        holes.append((R['x'], R['y'], R['b'] * 0.46))
    for px, py in inside(R.get('pillars', 0), 0.78, 13):     # 風蝕石柱：腰細頭粗的岩柱（高度圖裡是實心柱＋腳下的岩裙）
        r = rng.uniform(3.2, 6.5)
        if k not in ('J', 'B'): pillar_core |= disc(px, py, r * (1 + 0.25 * wob[int(py), int(px)]), 0.3) > 0.5   # -3409：11 斷柱迴廊的柱改成模型（亂數照抽）；12-12：2 石柱廳改由飛行頁畫成風蝕岩柱（HOODOOS）
        if k == 'B': HOODOOS.append([round(px * 20), round(py * 20), round(r * (1 + 0.25 * wob[int(py), int(px)]) * 20)])
        if k != 'J': PILLARS.append([round(px * 20), round(py * 20), round(r * (1 + 0.25 * wob[int(py), int(px)]) * 20)])   # 飛行頁：撞到石柱的語音（-2435）
        fl = disc(px, py, r * 2.3, 1.0) ** 2 * (k != 'J')
        floor = floor + fl * rng.uniform(60, 140); ceil = ceil - fl * rng.uniform(80, 180)
    if R.get('slit'):                              # 天光裂隙：沿長軸一道細縫
        c, s = math.cos(math.radians(R['rot'])), math.sin(math.radians(R['rot']))
        for i in range(-12, 13):
            t = i / 12 * 0.75
            holes.append((R['x'] + c * t * R['a'] + s * math.sin(i * 0.7) * 2, R['y'] + s * t * R['a'] - c * math.sin(i * 0.7) * 2, 2.6))
    if R.get('strata'):
        strata_k = np.maximum(strata_k, rmask * 1.0)
    for px, py in inside(R.get('boulders', 0), 0.8, 9):      # 落石
        # -3431（Ray：落石也改成「粗模型＋GPT 貼圖」）：不再捏進高度圖，改成擺放表給飛行頁畫成多面岩塊；亂數照抽（順序不能動）
        r_ = rng.uniform(4, 8); h_ = rng.uniform(120, 260)
        BOULDERS.append([round(px * 20), round(py * 20), round(r_ * 20), round(h_)])
    if R.get('arch'):                              # 天然石拱：一道低垂的岩樑橫過頭頂
        band = np.clip(1 - np.abs(u) / 0.13, 0, 1) * rmask
        ceil = ceil * (1 - band) + np.minimum(ceil, ALT + 110) * band
    if R.get('chasm') and k == 'G':                # 斷橋深谷（-2434 Ray：「橋改成人造石橋，古舊，在往 14 的方向橋斷，不要斷在正中間，要分長短」）
        # 橋沿 u 軸（+u 朝 14／南）；斷口在 u∈[BR_GAP]（偏 14 那一頭）⇒ 北段長、南段短；斷口兩端的邊緣參差（崩掉的）
        jag = wob * 0.05
        deck = (np.abs(v) < 0.085) & (np.sqrt(u * u + v * v) < 1.02) & ~((u > BR_GAP[0] + jag) & (u < BR_GAP[1] - jag))
        bridge_m |= deck & rmask
        bridge_par |= deck & (np.abs(v) > 0.064) & rmask & ((wob * 7.0) % 1.0 > 0.18)   # 欄杆：一段一段，缺了幾塊
        cm = np.clip((np.sqrt(u * u + v * v) < 0.92) * 1.0, 0, 1) * rmask * (~deck)
        chasm = np.maximum(chasm, cm); chasm_g = np.maximum(chasm_g, cm)
    elif R.get('chasm'):                           # 懸崖廊：整間裂開，中間留一道石脊
        cm = np.clip((np.sqrt(u * u + v * v) < 0.92) * 1.0 - np.clip(1 - np.abs(v) / 0.10, 0, 1) * 1.6, 0, 1) * rmask
        chasm = np.maximum(chasm, cm)
    if R.get('wind'):                              # 無底風穴：腔室中央往下沒底、天頂開一個大口（外面的光照下來）
        wind_m |= (np.sqrt(u * u + v * v) < 0.86) & rmask
        holes.append((R['x'], R['y'], R['b'] * 0.55))
    for px, py in inside(R.get('pores', 0), 0.75, 8):         # 風穴：天頂一堆小孔
        r_ = rng.uniform(1.6, 3.0)
        if k != 'L': holes.append((px, py, r_))      # -2434：13 是全黑的（亂數照抽、只是不開，不然後面的腔室與城會重排）
    if R.get('city'):
        # 神殿頂上那一束藤（ver -2405）：高度圖裡**不再**放實心柱 —— 藤束會往上收、會彎，直柱包不住；
        # 碰撞改由飛行頁照同一條藤束的中軸判（flight/index.html 的 ucTrunkAt，caveSolidAt 裡）。
        for px, py in inside(R.get('holes', 0), 0.60, 34):
            holes.append((px, py, rng.uniform(2.5, 10)))   # 大小不一（Ray：「天空有大小的洞」）
        cityflat = np.clip(best / 10.0, 0, 1) * rmask
        floor = floor * (1 - cityflat) + (R['floor'] + ZOFF) * cityflat   # 都市的地面是平的（鋪過的）

rng = rng_main
# 2 石柱廳（B）12-12 照 2D：湖裡站著粗細不一的風蝕砂岩柱、一路頂進黑暗 —— 原本 11 根之外再補 9 根（自己的亂數，不動 rng）
_rp = np.random.default_rng(SEED + 1212); RB_ = ROOMS['B']; ub_, vb_ = room_uv(RB_)
_bp = []
for _ in range(400):
    a_, r_ = _rp.uniform(0, 6.283), math.sqrt(_rp.uniform(0, 1)) * 0.95
    cb_, sb_ = math.cos(math.radians(RB_['rot'])), math.sin(math.radians(RB_['rot']))
    lu_, lv_ = math.cos(a_) * r_ * RB_['a'] * 1.2, math.sin(a_) * r_ * RB_['b'] * 1.2
    px, py = RB_['x'] + lu_ * cb_ - lv_ * sb_, RB_['y'] + lu_ * sb_ + lv_ * cb_
    r = _rp.uniform(2.2, 7.0)
    if not (0 <= px < N and 0 <= py < N) or owner[int(py), int(px)] != 'B' or best[int(py), int(px)] < r + 4: continue
    if any(math.hypot(px - q[0] / 20, py - q[1] / 20) < q[2] / 20 + r + 9 for q in PILLARS) or any(math.hypot(px - qx, py - qy) < qr + r + 9 for qx, qy, qr in _bp): continue
    _bp.append((px, py, r))
    if len(_bp) >= 9: break
for px, py, r in _bp:
    PILLARS.append([round(px * 20), round(py * 20), round(r * 20)])
    HOODOOS.append([round(px * 20), round(py * 20), round(r * 20)])
    fl = disc(px, py, r * 2.3, 1.0) ** 2; floor = floor + fl * _rp.uniform(60, 140); ceil = ceil - fl * _rp.uniform(80, 180)   # 腳下的岩台／頭上的鐘乳（同原本 11 根）
# 9 迴廊盡頭的岩塔（12-12 晚，照 2D：靠牆幾座高聳的風蝕砂岩塔，一階一階收尖；飛行頁照石柱廳那一套畫成平滑車床體）。自己的亂數、不動 rng
SPIRES = []
_rs = np.random.default_rng(SEED + 1209); RI_ = ROOMS['I']; gIx, gIy = RI_['g']
_toB = math.atan2(ROOMS['B']['y'] - RI_['y'], ROOMS['B']['x'] - RI_['x'])
for _ in range(300):
    a_ = _rs.uniform(0, 6.283)
    if abs((a_ - _toB + math.pi) % (2 * math.pi) - math.pi) < 0.75: continue     # 往 2 的出口那一側不放（不擋航道）
    rr_ = _rs.uniform(0.55, 0.80)
    px, py = RI_['x'] + math.cos(a_) * rr_ * RI_['a'] * gIx, RI_['y'] + math.sin(a_) * rr_ * RI_['b'] * gIy
    r_ = _rs.uniform(5.5, 9.5)
    if any(math.hypot(px - q[0] / 20, py - q[1] / 20) < q[2] / 20 + r_ + 10 for q in SPIRES): continue
    SPIRES.append([round(px * 20), round(py * 20), round(r_ * 20), round(float(_rs.uniform(0, 1)), 3)])
    if len(SPIRES) >= 5: break
floor = np.clip(floor, 40 + ZOFF, ALT - 90)
chf = 60 + fbm(N, 4, 40, 0.5) * 120              # ⚠ 照抽（亂數序列）
floor = floor * (1 - chasm) + chf * chasm
floor = floor * (1 - chasm_g) + (FOREST_Z + (chf - 60) * 0.25) * chasm_g   # 斷橋深谷的谷底＝樹海的地面（-2434）
floor[bridge_m] = BR_Z; floor[bridge_par] = BR_Z + 26
def link_dt(key):                                 # 每一格到某條迴廊中心線的距離 d 與沿線位置 t（0＝起點腔室、1＝終點）
    pts_ = LPTS[key]; Ls = [math.hypot(b_[0] - a_[0], b_[1] - a_[1]) for a_, b_ in zip(pts_, pts_[1:])]; Lt = sum(Ls)
    dd = np.full((N, N), 1e9, np.float32); tt = np.zeros((N, N), np.float32); acc = 0
    for (a_, b_), Lk in zip(zip(pts_, pts_[1:]), Ls):
        vx, vy = b_[0] - a_[0], b_[1] - a_[1]
        q = np.clip(((XX - a_[0]) * vx + (YY - a_[1]) * vy) / (vx * vx + vy * vy + 1e-9), 0, 1)
        d_ = np.sqrt((XX - a_[0] - q * vx) ** 2 + (YY - a_[1] - q * vy) ** 2)
        m_ = d_ < dd; dd = np.where(m_, d_, dd); tt = np.where(m_, (acc + q * Lk) / Lt, tt); acc += Lk
    return dd, tt
# 樹海往 10 延伸（-2434 Ray：「橋的下面是樹海往 10 延伸」）：7→10 那條迴廊挖成一道谷，谷底同高，接近 10 時順坡接上都市的地面
dGZ, tGZ = link_dt(('G', 'Z'))
ravine = (dGZ < 15 * (1 + 0.25 * wob)) & ~((owner == CITY) & (best > 0))
rz = FOREST_Z + (ROOMS[CITY]['floor'] + ZOFF - FOREST_Z) * np.clip((tGZ - 0.78) / 0.22, 0, 1)
floor = np.where(ravine, np.minimum(floor, rz + (chf - 60) * 0.2), floor)
forest_m = (chasm_g > 0.5) | ravine
floor[wind_m] = 30                                 # 無底：比雲底還低（飛行頁畫成往下沒底的灰黑雲）
ceil = np.maximum(ceil, ALT + 90)
hole = np.zeros((N, N), np.float32)
for hx, hy, hr in holes:
    hole = np.maximum(hole, disc(hx, hy, hr * (1 + 0.18 * wob[min(N - 1, int(hy)), min(N - 1, int(hx))]), 0.15))
holemask = (hole > 0.5) & openm
# ver -2400（Ray：「天空的洞透入洞外的光，不用畫出，做成束狀光源就好」）：
#   洞只拿來算光柱與落點的亮；天頂上真的開口的只有進出口那一個（要從那裡飛出去）（-2432 起天頂完全不開口）
floor[outside] = 40 + ZOFF
# 水道（-2427，Ray：「12 地勢較高，水流到 3 2 1，然後從 1 流到地圖外」）：中心線 12→3→2→1→出口，
#   水面高度沿路線性往下（WAYZ），溝底再低 20；水面那一段標成水（geo 8，飛行頁的水膜照 stream 那一份高度鋪）
def _rev(k): return list(reversed(LPTS[k]))
WAY = [(_rev(('C', 'K')), 900, 715), (_rev(('B', 'C')), 715, 685), (_rev(('A', 'B')), 685, 655), (MOUTH, 655, 600)]
stream = []
for pts_, z0, z1 in WAY:
    seg = [(pts_[i], pts_[i + 1]) for i in range(len(pts_) - 1)]
    Ls = [math.hypot(b_[0] - a_[0], b_[1] - a_[1]) for a_, b_ in seg]; Lt = sum(Ls) or 1; acc = 0
    for (a_, b_), Lk in zip(seg, Ls):
        n_ = max(1, int(Lk / 1.5))
        for q in range(n_):
            f_ = q / n_; x_ = a_[0] + (b_[0] - a_[0]) * f_; y_ = a_[1] + (b_[1] - a_[1]) * f_
            stream.append((x_, y_, z0 + (z1 - z0) * (acc + Lk * f_) / Lt))
        acc += Lk
stream.append((OUTW - 4, ay_ + 10, 600))
water = np.zeros((N, N), bool); HW = 3.6
for x_, y_, z_ in stream:
    x0, x1, y0, y1 = int(x_ - HW - 2), int(x_ + HW + 3), int(y_ - HW - 2), int(y_ + HW + 3)
    x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(N, x1), min(N, y1)
    dd = np.sqrt((XX[y0:y1, x0:x1] - x_) ** 2 + (YY[y0:y1, x0:x1] - y_) ** 2)
    bed = z_ - 20 * np.clip(1 - (dd / (HW + 1.5)) ** 2, 0, 1) + 26 * np.clip(dd / (HW + 1.5) - 1, 0, 1)
    floor[y0:y1, x0:x1] = np.where(dd < HW + 2.5, np.minimum(floor[y0:y1, x0:x1], bed), floor[y0:y1, x0:x1])
    water[y0:y1, x0:x1] |= dd < HW
water &= openm & ~outside
# 整間的湖：每間一個水面（高的先、一路往下），迴廊的水面沿中心線從上一間的水位降到下一間（照 stream 的線性水位）
LAKE = {'K': 900, 'C': 715, 'B': 685, 'A': 655}
# 3 天光裂隙（C）12-12 照 2D 長捲軸：湖在中間，往牆一圈一圈的岩台（stacked rock terraces）往上收
RC_ = ROOMS['C']; uc_, vc_ = room_uv(RC_); rc_ = np.sqrt(uc_ * uc_ + vc_ * vc_) * (1 + 0.10 * wob)
C_LAKE = rc_ < 0.52
# 12-16（Ray：「天光裂隙3D改得更像2D一點」）：岩台由五階（收在船底下）改成九階、一路疊到船頭頂上的圓形看台；越上面一階越高、寬窄不一（照 2D 的層層岩台）。
#   兩條迴廊口（往 2、往 12）留谷：離中心線 13 格內壓低，船照樣進出。
C_EDGE = (0.52, 0.61, 0.67, 0.74, 0.79, 0.86, 0.91, 0.97, 1.03); C_RISE = (24, 92, 168, 236, 322, 404, 492, 580, 668)
def c_terrace(rc, cap):
    h = np.full(rc.shape, 715.0 + C_RISE[0], np.float32)
    for e_, r_ in zip(C_EDGE, C_RISE): h = np.where(rc >= e_, 715.0 + r_, h)
    return np.minimum(h, cap)
_dcb, _dck = link_dt(('B', 'C'))[0], link_dt(('C', 'K'))[0]
C_CAP = 739 + np.maximum(0, np.minimum(_dcb, _dck) - 13) * 34
lev = np.zeros((N, N), np.float32); lbest = np.full((N, N), 1e9, np.float32)
fdx = np.zeros((N, N), np.float32); fdy = np.zeros((N, N), np.float32)   # 流向（-2428 Ray：「水要有流向，高至低」）
for i_, (x_, y_, z_) in enumerate(stream):                  # 迴廊：最近的那一個水道點給水位與流向
    xn, yn, _ = stream[min(i_ + 1, len(stream) - 1)]; xp, yp, _ = stream[max(i_ - 1, 0)]
    vx, vy = xn - xp, yn - yp; vl = math.hypot(vx, vy) or 1
    R_ = 50 if any(abs(x_ - ROOMS[k_]['x']) < ROOMS[k_]['a'] and abs(y_ - ROOMS[k_]['y']) < ROOMS[k_]['a'] for k_ in ('K', 'C', 'B', 'A')) else 20
    x0, x1, y0, y1 = max(0, int(x_ - R_)), min(N, int(x_ + R_ + 1)), max(0, int(y_ - R_)), min(N, int(y_ + R_ + 1))
    dd = np.sqrt((XX[y0:y1, x0:x1] - x_) ** 2 + (YY[y0:y1, x0:x1] - y_) ** 2)
    m = dd < lbest[y0:y1, x0:x1]
    lbest[y0:y1, x0:x1] = np.where(m, dd, lbest[y0:y1, x0:x1]); lev[y0:y1, x0:x1] = np.where(m, z_, lev[y0:y1, x0:x1])
    fdx[y0:y1, x0:x1] = np.where(m, vx / vl, fdx[y0:y1, x0:x1]); fdy[y0:y1, x0:x1] = np.where(m, vy / vl, fdy[y0:y1, x0:x1])
corr = (lbest < 19) & (tunnel_f > 0) & openm & ~outside
for k_, L_ in LAKE.items():                                 # 湖：整間同一個水面
    rm = (owner == k_) & (best > 0) & openm
    if k_ == 'C': rm &= C_LAKE                                # 12-12：3 號的湖只佔中間，外圈是一階一階的岩台（見下）
    lev[rm] = L_; corr |= rm
water |= corr
floor = np.where(water, np.minimum(floor, lev - 34), floor)  # 湖底在水面下 34（牆邊的過渡會把岸墊回來）
# 2 與 16、2 與 9 的接點（-2434 Ray：「靠 2 那一側地勢要略高一些」）：出湖那一段墊一道比水面高的坎，往迴廊裡順坡降回去
for key_ in (('B', 'O'), ('B', 'I')):
    d_, t_ = link_dt(key_)
    w_ = (d_ < 14) & ~water & (t_ < 0.5)
    sill = LAKE['B'] + 30 + 34 * np.clip(1 - t_ / 0.42, 0, 1)
    floor = np.where(w_, np.maximum(floor, sill * (1 - np.clip((t_ - 0.30) / 0.15, 0, 1)) + floor * np.clip((t_ - 0.30) / 0.15, 0, 1)), floor)
# ══ -3409（Ray 逐間指定）══════════════════════════════════════════════
# 8 風穴（H）與 17 懸崖廊（P）：無底（同無底風穴那一套：地面 30、geo 14）
abyss_m = np.zeros((N, N), bool)
for k_ in ('H', 'P', 'N', 'L'):   # 12-12：13 星孔廳也無底（Ray）
                            # -3414：15 出口風穴同一套（Ray：「出口風穴也是無底洞 牆往下延伸 邊緣黑色羽化」）                              # -3410（Ray：「風穴應該是牆往下延伸羽化」）：整間到牆腳都挖空 ⇒ 岩壁直接往下延伸，不留一圈平台
    abyss_m |= (owner == k_) & (best > -1)
_up_, _vp_ = room_uv(ROOMS['P']); P_RIDGE = (owner == 'P') & (np.abs(_vp_) < 0.10 * (1 + 0.3 * wob)) & (best > -1)
abyss_m &= ~P_RIDGE                                # 12-12 照 2D：17 懸崖廊是「無底深淵上一道細石脊」—— 石脊不挖（舊版整間挖空、石脊沒了）
# 8 風穴（H）12-12 照 2D：深坑的牆上幾段沿壁的岩架（上面有小石屋殘跡，模型見後）
_uh_, _vh_ = room_uv(ROOMS['H']); _th_ = np.arctan2(_vh_, _uh_)
H_LEDGE = (owner == 'H') & openm & (dist < WALL_W + 8) & (np.sin(_th_ * 3 + 0.8) + 0.25 * wob > 0.35)
abyss_m &= ~H_LEDGE
# 6 障氣沼澤（-3417）：整間壓成一片低平的泥地，泥裡一窪一窪的死水（geo 7＝沼澤水；飛行頁染成混濁的黃綠）
#   ⚠ 自己的亂數（SEED+3417），不碰 rng／fbm —— 那兩個一動，整城重排
_rs = np.random.default_rng(SEED + 3417)
def _blob(sig):
    a_ = cv2.GaussianBlur(_rs.random((N, N)).astype(np.float32), (0, 0), sig); return (a_ - a_.mean()) / (a_.std() + 1e-6)
swamp_m = (owner == 'D') & (best > 0)
_sw_in = (owner == 'D') & (best > 3)
SW_L = float(np.median(floor[_sw_in]))
_pn = _blob(5.0) * 0.7 + _blob(2.0) * 0.3
pool_m = _sw_in & (_pn > 0.10)
# -3418（Ray：「與其他腔室的過渡要漸進」）：沼澤的權重由房內 1 往迴廊與牆腳慢慢降到 0（模糊過的遮罩），地面、泥色、裂紋都照它混
SW_W = np.clip((cv2.GaussianBlur(swamp_m.astype(np.float32), (0, 0), 9) - 0.12) / 0.55, 0, 1) * openm
floor = floor * (1 - SW_W) + (SW_L + 8 + 16 * np.clip(-_pn, 0, 1.5)) * SW_W   # 泥地：比水面高一點點，低平的小土丘；往外慢慢接回原本的地
floor = np.where(pool_m, SW_L - 26, floor)                                    # 水窪底
water |= pool_m; lev[pool_m] = SW_L
# 4 層岩高廳（E）：階梯狀的土屋群 —— 一格一戶的平頂方塊，越靠牆越高，戶與戶之間是低一截的巷道
RE = ROOMS['E']; ue, ve = room_uv(RE); ce, se = math.cos(math.radians(RE['rot'])), math.sin(math.radians(RE['rot']))
le = ((XX - RE['x']) * ce + (YY - RE['y']) * se) / 11.0; we = (-(XX - RE['x']) * se + (YY - RE['y']) * ce) / 11.0
gi, gj = np.floor(le), np.floor(we); fe, ge = le - gi, we - gj
hv = np.vectorize(h2)(gi, gj).astype(np.float32)
rr_e = np.sqrt(ue * ue + ve * ve)
lvl = np.clip(np.floor((rr_e - 0.22) * 6.0 + hv * 1.6), 0, 5)
house = (fe > 0.17) & (fe < 0.90) & (ge > 0.15) & (ge < 0.88) & (rr_e > 0.50) & (hv > 0.10)   # 12-12 照 2D：村子貼著遠牆一階階往上，中間留成空的低地（原 0.18）
E_HOUSE = house & (owner == 'E') & (best > 2) & False   # 12-12（Ray：「排成四方行、長得像沙包的東西拿掉」「房子不要那麼大也不用重繪 用地形表現」）：土屋方塊整批撤，改環形梯田（下面）
e_base = RE['floor'] + ZOFF + 40
# 12-12（Ray：「整體應該呈環形梯田狀……像天光裂隙那樣」）：中間一塊低地，往牆一圈一圈的梯田（七階、一階 40，最高離航道還有 200 多），田埂上零星幾戶小土屋（高度圖裡的小方墩，不另畫模型）
e_ring = np.clip(np.floor((rr_e * (1 + 0.08 * wob) - 0.30) / 0.10), 0, 6)
_eg = (np.floor(le * 2.2) + np.floor(we * 2.2) * 7) % 13
_ef, _eh = (le * 2.2) % 1.0, (we * 2.2) % 1.0
e_hut = (rr_e > 0.42) & (np.vectorize(h2)(np.floor(le * 2.2), np.floor(we * 2.2) + 50).astype(np.float32) > 0.80) & (_ef > 0.30) & (_ef < 0.72) & (_eh > 0.30) & (_eh < 0.72)
# 12-12（Ray：「層岩高廳中間有一些城市遺跡」）：中間那塊低地＝一片古城殘跡 —— 一格一格的矮牆基（只剩幾段，高 44）
_rf, _rh = (le * 1.4) % 1.0, (we * 1.4) % 1.0
_rk = np.vectorize(h2)(np.floor(le * 1.4) + 30, np.floor(we * 1.4)).astype(np.float32)
_rk2 = np.vectorize(h2)(np.floor(le * 1.4), np.floor(we * 1.4) + 80).astype(np.float32)
e_ruin = (rr_e < 0.30) & (_rk > 0.25) & (((_rf < 0.16) & (_rk2 > 0.35)) | ((_rh < 0.16) & (_rk2 < 0.75)))
floor = np.where((owner == 'E') & (best > 0), e_base + e_ring * 40 + e_hut * 30 + e_ruin * 44, floor)
HOUSES = []   # 土屋：[x, y, 長（沿長軸）, 寬, 屋頂高（絕對）, 轉向度]（世界座標）
_hy, _hx = np.nonzero(E_HOUSE)
_hk = {}
for y_, x_ in zip(_hy, _hx): _hk.setdefault((int(gi[y_, x_]), int(gj[y_, x_])), []).append((y_, x_))
for key_ in sorted(_hk):
    P_ = np.array(_hk[key_]); L_ = le[P_[:, 0], P_[:, 1]]; W_ = we[P_[:, 0], P_[:, 1]]
    if len(P_) < 12: continue
    lc, wc = (L_.min() + L_.max() + 1 / 11) / 2 * 11, (W_.min() + W_.max() + 1 / 11) / 2 * 11
    px_, py_ = RE['x'] + lc * ce - wc * se, RE['y'] + lc * se + wc * ce
    lv_ = float(np.median(lvl[P_[:, 0], P_[:, 1]]))
    HOUSES.append([round(px_ * 20), round(py_ * 20), round((L_.max() - L_.min() + 1 / 11) * 11 * 20), round((W_.max() - W_.min() + 1 / 11) * 11 * 20),
                   round(e_base + 60 + lv_ * 46), RE['rot']])
# 14 落石坡（M）→ 15 無底風穴（N）：下坡。M 往 N 那一側壓低、迴廊一路往下、N 的外圈接住
RM, RN_ = ROOMS['M'], ROOMS['N']
dvx, dvy = RN_['x'] - RM['x'], RN_['y'] - RM['y']; dvl = math.hypot(dvx, dvy)
sM = ((XX - RM['x']) * dvx + (YY - RM['y']) * dvy) / dvl / max(RM['a'], RM['b'])
floor = np.where(owner == 'M', floor - np.clip(sM + 0.3, 0, 1.3) * 110, floor)
dMN, tMN = link_dt(('M', 'N'))
floor = np.where((dMN < 18) & (owner != 'M') & (owner != 'N'), np.minimum(floor, 560 - 230 * tMN), floor)
floor = np.where((owner == 'N') & ~wind_m, np.minimum(floor, 340), floor)
# 16 層岩小廳（O，交給地圖副理設計）：古代採石場 —— 直角切下去的一階一階石台，中間最低；台上散著切好的石塊與沒運走的柱
RO = ROOMS['O']; uo, vo = room_uv(RO)
qo = np.maximum(np.abs(uo) * 1.05, np.abs(vo))
O_BENCH = (owner == 'O') & (best > 0)
floor = np.where(O_BENCH, RO['floor'] + ZOFF - 150 + np.clip(np.floor(qo * 4.5), 0, 4) * 58, floor)
C_TERR = (owner == 'C') & (best > 0) & ~C_LAKE & ~water        # 12-12：3 號外圈的岩台 —— 水面上 24 起，一階高 60、五階收到牆腳（流進來的水道照樣切過岩台）
floor = np.where(C_TERR, c_terrace(rc_, C_CAP), floor)
# 5 崩落廳（F）與 11 斷柱迴廊（J）：地上的亂石堆（高度圖，跟洞壁同一種岩）—— 大塊夾小塊、一路堆到牆腳
for k_, nbig, nsmall in (('F', 12, 0), ('J', 6, 0)):            # -3411：小塊改成 Poly Haven 的岩石模型（見 MODELS），高度圖只留大石堆
    R_ = ROOMS[k_]; c_, s_ = math.cos(math.radians(R_['rot'])), math.sin(math.radians(R_['rot']))
    for n_, (rlo, rhi), (hlo, hhi) in ((nbig, (4.0, 7.0), (90, 190)), (nsmall, (1.6, 3.4), (35, 90))):
        for _ in range(n_):
            a_, r_ = rng3.uniform(0, 6.283), math.sqrt(rng3.uniform(0, 1)) * 1.02
            lu_, lv_ = math.cos(a_) * r_ * R_['a'], math.sin(a_) * r_ * R_['b']
            px, py = R_['x'] + lu_ * c_ - lv_ * s_, R_['y'] + lu_ * s_ + lv_ * c_
            if not (0 <= px < N and 0 <= py < N) or owner[int(py), int(px)] != k_: continue
            rad = rng3.uniform(rlo, rhi); el = rng3.uniform(0.6, 1.0); an = rng3.uniform(0, 3.14)
            du = ((XX - px) * math.cos(an) + (YY - py) * math.sin(an)) / rad; dv = (-(XX - px) * math.sin(an) + (YY - py) * math.cos(an)) / (rad * el)
            bump = np.clip(1 - (du * du + dv * dv) * (1 + 0.35 * scal), 0, 1) ** 0.45
            floor = np.maximum(floor, np.where(bump > 0, floor + bump * rng3.uniform(hlo, hhi) * (owner == k_) * (k_ != 'F'), floor))   # 12-16：5 的石堆改照 2D 的位置擺（F_RING），亂數照抽
floor = np.where((owner == 'F') | (owner == 'J'), np.minimum(floor, ALT - 150), floor)   # 石堆疊起來也不准頂到船
# 12-12 晚（Ray：「改成湖」）：4 層岩高廳、5 崩落廳照 2D 是一整片湖 —— 整間同一個水面，低於水位的地方成湖、湖底在水面下 34。
#   4：水位＝中間低地上 180（內圈五階梯田淹掉）⇒ 中間那片古城殘跡的牆基抬到水面上 24、成一座座小島，外圈梯田變成湖岸一階階往上。
#   5：水位＝地面上 40 ⇒ 地上的大石堆（高 90～190）露出水面成岩島（2D 的湖上岩塊）。⚠ 不動任何亂數，只改高度與水的遮罩
floor = np.where((owner == 'E') & (best > 0) & e_ruin, e_base + 204, floor)   # 4 的古城殘跡牆基抬到水面上 24（成島，不被淹）
for k_, lv_ in (('E', e_base + 180), ('F', ROOMS['F']['floor'] + ZOFF + 40)):   # 4：水位淹到第五階梯田（0～4 階成湖、外圈 5～6 階是湖岸）
    m_ = (owner == k_) & (best > 0) & openm & (floor < lv_ + (60 if k_ == 'F' else 0))   # 12-16：5 的地形石堆拿掉後，湖底那道稜剛好冒出水面一線 ⇒ 一起淹掉
    water |= m_; lev[m_] = lv_
    floor = np.where(m_, np.minimum(floor, lv_ - 34), floor)
floor[abyss_m] = 30
floor[H_LEDGE] = 640 + 30 * wob[H_LEDGE]          # 12-12：8 風穴沿壁的岩架（離船 400 多，從船上往下看得到）
I_FLAT = (owner == 'I') & (best > 0)               # 12-12 照 2D：9 迴廊盡頭＝空曠的砂岩腔室、底下一條平的黃土地
floor = np.where(I_FLAT, ROOMS['I']['floor'] + ZOFF + 6 * wob, floor)
t = np.clip(dist / WALL_W, 0, 1); t = t * t * (3 - 2 * t)
floor = SOLID * (1 - t) + floor * t
ceil = SOLID * (1 - t) + ceil * t
solid = ~openm | pillar_core
floor[outside] = 40 + ZOFF                         # 洞外：牆的過渡會把它墊回去（-2428 抓到：洞外地面一路 800～1800），這裡再壓回雲海面
floor[solid] = SOLID; ceil[solid] = SOLID
# 12-12 晚（Ray：「接著補」）照 2D：3 天光裂隙的岩台上散著拱門殘跡、7 斷橋深谷的峭壁邊架著一道拱橋水道（飛行頁 ucPropGeom 畫圓拱）。
#   ⚠ 自己一支亂數（SEED+1313），不動既有的抽取順序
_ra = np.random.default_rng(SEED + 1313)
_RC = ROOMS['C']
_flat = np.ones_like(solid)
for _ax, _d in ((0, 2), (0, -2), (1, 2), (1, -2)): _flat &= np.abs(floor - np.roll(floor, _d, _ax)) < 1
_ys, _xs = np.nonzero(C_TERR & _flat & ~solid & ~water & (floor <= ALT + 320))   # 12-16：上層的岩台也有（2D 一路散到高處）
ARCHES = []                                         # [x, y, 地面高, 拱面朝向（度）, 樣式 0~1]
for _i in _ra.permutation(len(_ys)):
    x_, y_ = int(_xs[_i]), int(_ys[_i])
    if any(math.hypot(x_ - q[0] / 20, y_ - q[1] / 20) < 11 for q in ARCHES): continue
    _ang = math.degrees(math.atan2(y_ - _RC['y'], x_ - _RC['x'])) + 90 + _ra.uniform(-25, 25)
    ARCHES.append([x_ * 20, y_ * 20, round(float(floor[y_, x_])), round(_ang, 1), round(float(_ra.uniform(0, 1)), 3)])
    if len(ARCHES) >= 24: break
_RG = ROOMS['G']; _cg, _sg = math.cos(math.radians(_RG['rot'])), math.sin(math.radians(_RG['rot']))
AQ_SEGS, _seg = [], []                               # 水道：沿 7 號的邊（不跨石橋那半）一串橋墩點，遇到迴廊口就斷開
for k in range(19):
    a_ = math.radians(28 + 124 * k / 18)
    lu_, lv_ = math.cos(a_) * 0.90 * _RG['a'], math.sin(a_) * 0.90 * _RG['b']
    px, py = _RG['x'] + lu_ * _cg - lv_ * _sg, _RG['y'] + lu_ * _sg + lv_ * _cg
    if owner[int(py), int(px)] == 'G' and not solid[int(py), int(px)]: _seg.append([round(px * 20), round(py * 20)])
    else:
        if len(_seg) > 1: AQ_SEGS.append(_seg)
        _seg = []
if len(_seg) > 1: AQ_SEGS.append(_seg)
print('拱門殘跡', len(ARCHES), '水道段', [len(q) for q in AQ_SEGS])
ceil[outside] = SOLID - 1                          # 洞外的天頂：下面 Gc 會換成 HOLE（開成天）

# ── 黑暗（-2434 Ray：「13 從入口開始漸暗到全黑，進到 13 以後也是全黑」「7 往 10 的通道會有一段全暗，進到 10 以後才漸亮起來」）──
#   0＝照常、1＝全黑（只剩船燈與牆上的光點）。寫進 cave_hm 的 B（飛行頁地下古城把它當黑暗讀；大溶谷那一格是發光植物）
dark = np.zeros((N, N), np.float32)
dEL, tEL = link_dt(('E', 'L'))
dark = np.where((dEL < 26) & (owner != 'E'), np.maximum(dark, np.clip(tEL / 0.85, 0, 1)), dark)
dark[(owner == 'L') & (best > -WALL_W - 4)] = 1
pin = next(((x_, y_) for x_, y_ in LPTS[('G', 'Z')] if owner[int(y_), int(x_)] == CITY and best[int(y_), int(x_)] > 0), LPTS[('G', 'Z')][-1])
dark = np.where((dGZ < 30) & (owner != CITY) & (owner != 'G'), np.maximum(dark, np.clip((tGZ - 0.18) / 0.22, 0, 1)), dark)
dPin = np.sqrt((XX - pin[0]) ** 2 + (YY - pin[1]) ** 2)
dark = np.where((owner == CITY), np.maximum(dark, 1 - np.clip(dPin / 75, 0, 1)), dark)
dark = cv2.GaussianBlur(dark, (0, 0), 2.0)

# ── 地下都市：建築清單（飛行頁畫成 3D）＋街道 ─────────────────────────────
Rz = ROOMS[CITY]
cz, sz_ = math.cos(math.radians(Rz['rot'])), math.sin(math.radians(Rz['rot']))
CELLP = 9.0                                     # 一個街區（像素）
CITYL = []
gfloor = Rz['floor'] + ZOFF
for i in range(-18, 19):
    for j in range(-16, 17):
        lu, lv = (i + 0.5) * CELLP, (j + 0.5) * CELLP
        px, py = Rz['x'] + lu * cz - lv * sz_, Rz['y'] + lu * sz_ + lv * cz
        if not (0 <= px < N and 0 <= py < N): continue
        if owner[int(py), int(px)] != CITY or best[int(py), int(px)] < 14: continue
        if abs(j) <= 0 or abs(i) <= 0: continue                          # 十字大道
        r0 = math.hypot(lu / Rz['a'], lv / Rz['b'])
        if r0 < 0.16: continue                                            # 中央廣場（神殿另外放）
        if rng.random() < 0.12: continue                                  # 空地
        kind = 0
        rr = rng.random()
        if rr < 0.08: kind = 1                                            # 塔（少）
        elif rr < 0.50: kind = 3                                          # 坍塌（ver -2400：失落的古文明，殘垣過半）
        w = rng.uniform(4.4, 6.8); d = rng.uniform(4.4, 6.8)
        # ⚠ 高度上限：塔＋尖頂（×1.35）要低於船的航高（ALT−60），不然船從塔頂穿過去；古城也不該是摩天樓
        h = {0: rng.uniform(70, 210) * (1.1 - 0.4 * r0), 1: rng.uniform(230, 330), 3: rng.uniform(25, 90)}[kind]
        CITYL.append([round(px * 20), round(py * 20), round(w * 20), round(d * 20), round(h), round(Rz['rot'], 1), kind, round(float(rng.random()), 3), gfloor])
        if kind == 3:                                                     # 坍塌的旁邊散一地碎石塊（種類 4）
            for _ in range(rng.integers(2, 5)):
                a_, r_ = rng.uniform(0, 6.283), rng.uniform(2.6, 5.0)
                CITYL.append([round((px + r_ * math.cos(a_)) * 20), round((py + r_ * math.sin(a_)) * 20),
                              round(rng.uniform(0.9, 2.2) * 20), round(rng.uniform(0.9, 2.2) * 20), round(rng.uniform(8, 26)),
                              round(float(rng.uniform(0, 90)), 1), 4, round(float(rng.random()), 3), gfloor])
# 十字大道兩側的列柱（種類 5）：一根一根，斷的多、站著的少
for ax in (0, 1):
    for tc in np.arange(-15.0, 15.01, 1.6):
        for side in (-1, 1):
            lu, lv = (tc * CELLP, side * 1.45) if ax == 0 else (side * 1.45, tc * CELLP)
            if math.hypot(lu / Rz['a'], lv / Rz['b']) < 0.20: continue
            px, py = Rz['x'] + lu * cz - lv * sz_, Rz['y'] + lu * sz_ + lv * cz
            if not (0 <= px < N and 0 <= py < N): continue
            if owner[int(py), int(px)] != CITY or best[int(py), int(px)] < 14: continue
            if rng.random() < 0.25: continue                              # 整根倒了不見
            ok = rng.random() < 0.35
            h = rng.uniform(150, 200) if ok else rng.uniform(25, 110)
            CITYL.append([round(px * 20), round(py * 20), 26, 26, round(h), round(Rz['rot'], 1), 5, round(float(rng.random()), 3), gfloor])
TEMPLE = [(26, 120), (19, 110), (12, 100), (6, 120)]
for lvl, (w, h) in enumerate(TEMPLE):            # 中央的階梯神殿：四層往上收
    CITYL.append([Rz['x'] * 20, Rz['y'] * 20, w * 20, w * 20, h, Rz['rot'], 2, lvl, gfloor + sum(x[1] for x in TEMPLE[:lvl])])
# 巨樹（種類 8）：ver -2403 起飛行頁不畫它了 —— 神殿頂改成藤蔓交纏直通天頂（flight/index.html 的 glBuildUnderCity），這一筆只留著當位置標記；碰撞由飛行頁的 ucTrunkAt 判
CITYL.append([Rz["x"] * 20, Rz["y"] * 20, 190, 0, 1900, 0, 8, 0.5, gfloor + sum(x[1] for x in TEMPLE)])

# ── 光：天光的反光、城裡零星的燈（暖色溢光）─────────────────────────────
shaft = cv2.GaussianBlur(holemask.astype(np.float32), (0, 0), 3.5); shaft /= (shaft.max() + 1e-6)
# ver -2400：遺跡沒有燈（Ray：「非現代」）—— 光只剩天光的反光
spill = cv2.GaussianBlur(holemask.astype(np.float32) * 0.8, (0, 0), 9); spill /= (spill.max() + 1e-6)
spill = np.clip(spill * 1.2, 0, 1) * (~solid)
# 洞外的天光照進出口（-2428：出口一圈的岩壁與天頂不然是全黑的，貼著亮的洞外就是破圖）
osh = cv2.GaussianBlur(outside.astype(np.float32), (0, 0), 14); osh = np.clip(osh / (osh.max() + 1e-6) * 1.6, 0, 1)
_abw = cv2.GaussianBlur(cv2.dilate((abyss_m | wind_m).astype(np.uint8), np.ones((2 * WALL_W + 9, 2 * WALL_W + 9), np.uint8)).astype(np.float32), (0, 0), 4)
spill = np.maximum(spill, _abw * 0.55)   # -3414（Ray：「無底洞的黑色會吃到岩壁上」）：無底那幾間的牆一整圈給同樣的底光 —— 不然只有天光照到的那一片亮，其餘的牆是黑的、在光柱邊上剪成一根根黑齒；往下變暗只交給 UC_ABYSS_FADE
spill = np.maximum(spill, cv2.GaussianBlur(cv2.dilate(swamp_m.astype(np.uint8), np.ones((15, 15), np.uint8)).astype(np.float32), (0, 0), 12) * 0.45)   # -3417：沼澤一整間給一層淡淡的底光（瘴氣自己微微泛光），不然牆上的藤一片黑看不見
spill = np.maximum(spill, cv2.GaussianBlur(((owner == 'C') & (best > -WALL_W - 4)).astype(np.float32), (0, 0), 9) * 0.62)   # 12-16：3 天光裂隙照 2D，整圈岩台都吃得到天光（不然只有光束底下亮、四周岩台是黑的）
spill = np.maximum(spill, osh * 1.1)   # -2436：只進溢光（照亮表面），不進光柱 —— 光柱那一格會累積成體積光，整個出口變成一片霧白（Ray：「出口還是有霧白破圖」）

# ── 顏色：砂岩（赭黃～褐），岩層一層一層；都市地面＝鋪石＋街道 ───────────────
tone = fbm(N, 5, 24, 0.55)[..., None]
# ver -2400（Ray：「地表也要貼黃土材質」）：地面＝黃土，配地貌貼圖 waste_brown（geo 6）
sandA = np.array([200, 162, 104], np.float32); sandB = np.array([156, 120, 78], np.float32)
col = sandB * (1 - tone) + sandA * tone
ripple = (0.5 + 0.5 * np.sin((XX * 0.8 + YY * 0.45) * 1.1))[..., None]
col = col * (0.92 + 0.08 * ripple)
lit = np.clip(cv2.GaussianBlur(holemask.astype(np.float32), (0, 0), 8)[..., None] * 2.0, 0, 1)
col = col * (1 - lit) + np.array([210, 180, 136], np.float32) * lit
cityk = (owner == CITY) & (best > 8)
lu = (XX - Rz['x']) * cz + (YY - Rz['y']) * sz_; lv = -(XX - Rz['x']) * sz_ + (YY - Rz['y']) * cz
street = ((np.abs((lu / CELLP) - np.round(lu / CELLP)) < 0.16) | (np.abs((lv / CELLP) - np.round(lv / CELLP)) < 0.16) |
          (np.abs(lu) < 2.2) | (np.abs(lv) < 2.2))
# 都市地面也是黃土；舊街道只剩一點被踩實的淡痕（不是鋪面）
road = np.array([172, 140, 96], np.float32)
col[cityk] = np.where(street[cityk][..., None], col[cityk] * 0.6 + road * 0.4, col[cityk])
# ver -2401（Ray：「古城的路應該讓野生植物遍布」）：街道上一片一片的野草野灌木，空地與廣場也零星長著
ovn = fbm(N, 4, 20, 0.55)
# 「綠植要幾乎布滿道路」：街道上幾乎全綠（只剩零星露出的黃土），街區裡一片一片
over = (street * np.clip(0.78 + (ovn - 0.5) * 1.2, 0, 1) + (~street) * np.clip((ovn - 0.35) * 2.6, 0, 1)) * cityk
over = cv2.GaussianBlur(over.astype(np.float32), (0, 0), 0.8)
grassA = np.array([96, 128, 58], np.float32); grassB = np.array([62, 92, 44], np.float32)
green = grassB * (1 - tone) + grassA * tone
col = col * (1 - over[..., None]) + green * over[..., None]
# 灌木叢（種類 6，飛行頁畫成一團一團的 3D 草叢）：長在野草最密的地方
ys, xs = np.nonzero((over > 0.5) & street & (best > 10))
for q in rng.choice(len(xs), size=min(len(xs), 1100), replace=False) if len(xs) else []:
    px, py = float(xs[q]) + rng.uniform(-0.5, 0.5), float(ys[q]) + rng.uniform(-0.5, 0.5)
    CITYL.append([round(px * 20), round(py * 20), round(rng.uniform(1.6, 3.6) * 20), 0, round(rng.uniform(26, 72)),
                  0, 6, round(float(rng.random()), 3), gfloor])
# 大樹（種類 7）：ver -2411 起飛行頁不畫（Ray：「把舊的樹移除」，樹只剩藤蔓樹）；這幾筆仍留著，因為拿掉會讓亂數序列位移、整城重排。原本：跟高樓差不多高（260～380；樹頂 < 航高），長在街口與空地上，彼此隔開
trees = []
ys, xs = np.nonzero(street & cityk & (best > 14) & (over > 0.3))
for q in rng.permutation(len(xs))[:4000]:
    px, py = float(xs[q]), float(ys[q])
    if math.hypot(px - Rz['x'], py - Rz['y']) < 34: continue          # 神殿那一圈不長
    if any(math.hypot(px - a_, py - b_) < 42 for a_, b_ in trees): continue
    trees.append((px, py))
    CITYL.append([round(px * 20), round(py * 20), round(rng.uniform(5.5, 8.0) * 20), 0, round(rng.uniform(300, 420)),
                  0, 7, round(float(rng.random()), 3), gfloor])
    if len(trees) >= 9: break
col[forest_m & ~solid] = col[forest_m & ~solid] * 0.25 + np.array([52, 70, 40], np.float32) * 0.75   # 樹海的地面（林下的暗綠）
_ad = (owner == 'E') & (best > 0) & ~solid                                           # -3409：4 的土屋＝夯土色，一戶一個深淺；巷道暗一階
col[_ad] = np.where(E_HOUSE[_ad][..., None], np.array([188, 146, 102], np.float32) * (0.80 + 0.30 * hv[_ad][..., None]), col[_ad] * 0.72)
# 石橋（-2434）：灰石、一塊一塊錯縫（沿 u 每 4 格一道縫）、欄杆亮一階、綠苔一叢一叢
Rg = ROOMS['G']; ug, vg = room_uv(Rg)
blk = ((ug * Rg['a'] / 4.0 + np.floor(vg * Rg['b'] / 3.0) * 0.5) % 1.0 < 0.14) | ((vg * Rg['b'] / 3.0) % 1.0 < 0.12)
stone = np.array([148, 144, 134], np.float32) * (0.86 + 0.24 * tone)
mossk = np.clip((ovn - 0.48) * 4, 0, 1)[..., None]
bcol = stone * np.where(blk[..., None], 0.72, 1.0)
bcol = bcol * (1 - mossk * 0.7) + np.array([88, 112, 56], np.float32) * mossk * 0.7
col[bridge_m] = bcol[bridge_m]; col[bridge_par] = bcol[bridge_par] * 1.12
col[solid] = sandB * 0.85
_kw = (owner == 'K') & ~solid & ~water & (dist < WALL_W + 6)     # 12-12 照 2D：12 裂光側室的岩壁長滿苔（牆腳一圈染綠，一塊一塊）
_kmo = np.clip((ovn - 0.30) * 3, 0, 1)[..., None]
col[_kw] = (col * (1 - _kmo * 0.8) + np.array([78, 118, 60], np.float32) * _kmo * 0.8)[_kw]
col[water] = col[water] * 0.35 + np.array([40, 70, 96], np.float32) * 0.65   # 水底
_fl = water & (owner == 'F'); col[_fl] = col[_fl] * 0.35 + np.array([24, 92, 96], np.float32) * 0.65   # 12-16：5 崩落廳的湖底照 2D 偏青綠
_bw = (owner == 'B') & ~water & (best > -WALL_W - 4)   # 12-12 晚（照 2D）：2 石柱廳的岩壁與洞頂＝赭紅砂岩（一層一層）
col[_bw] = (np.array([108, 62, 66], np.float32) * (0.85 + 0.25 * tone))[_bw]
_mud = np.array([74, 70, 48], np.float32) * (0.82 + 0.10 * np.clip(_blob(4.0), -2, 2))[..., None]   # 泥：暗的橄欖褐
col = np.where((~solid)[..., None], col * (1 - SW_W[..., None]) + _mud * SW_W[..., None], col)   # 泥色也照權重往外淡（-3418）
col[outside] = sandB * 0.85                                                    # 洞外邊上那一圈＝崖壁（雲海那幾格飛行頁另外依時段上色）
col = np.clip(col, 0, 255).astype(np.uint8)
geo = np.full((N, N), 6, np.uint8)             # 黃土
geo[lit[..., 0] > 0.5] = 5                      # 天光落點：淺色碎石
geo[over > 0.45] = np.where(tone[..., 0][over > 0.45] > 0.5, 1, 0)   # 野草：森林的地貌貼圖
geo[solid] = 3
geo[forest_m & ~solid] = 1                       # 樹海的地面：森林的地貌貼圖
geo[bridge_m] = 5
geo[(abyss_m | wind_m) & (floor <= 30 + 60)] = 14   # -3415：照地底大空洞（build_sanctum.py）—— 只有真的落到底的那幾格是深淵；牆往上翻的那一圈是岩壁
geo[wind_m & (floor <= 30 + 60)] = 14                                 # 無底（飛行頁：往下沒底的灰黑雲，頂上的光照得到）
geo[water & ~solid] = 8                                  # 水（飛行頁的水膜）
geo[pool_m & ~solid] = 7                                 # 沼澤水（-3417）
# 沼澤四周的牆：藤蔓由飛行頁照沼澤的橢圓（miasma）算濃淡，往外的迴廊漸漸變少（-3418 起不再用 geo 標，標了邊界就是一刀切）
outside_in = cv2.erode(outside.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
geo[outside_in] = 10                            # 洞外的雲海（飛行頁依時段上色、不吃洞裡的霧）
# ⚠ 往內縮兩格（-2428）：牆腳那一圈若標成雲海，牆的下半截就被塗成白的 ⇒ 看起來是一塊懸空的岩板

# ── 加密（同 build_cave.py）───────────────────────────────────────────
SUPER = 2; N2 = N * SUPER
def up(a, it=cv2.INTER_CUBIC): return cv2.resize(a.astype(np.float32), (N2, N2), interpolation=it)
def upn(a): return cv2.resize(a.astype(np.uint8), (N2, N2), interpolation=cv2.INTER_NEAREST)
tt = np.clip(up(t, cv2.INTER_LINEAR), 0, 1)
bandw = np.clip(4 * tt * (1 - tt), 0, 1)
fine = fbm(N2, 3, 6, 0.55) - 0.5; mid = fbm(N2, 3, 22, 0.5) - 0.5
# 風蝕岩壁：水平的岩層凹凸（一圈一圈），比大溶谷的亂紋規整
Y2, X2 = np.mgrid[0:N2, 0:N2].astype(np.float32)
rough = fine * 50 + mid * 80
city2 = up(cityk.astype(np.float32), cv2.INTER_LINEAR) > 0.5
floor2 = up(floor) + bandw * rough + (1 - bandw) * fine * 10 * (tt > 0.99) * (~city2)
ceil2 = up(ceil) - bandw * rough
solid2 = upn(solid).astype(bool)
floor2[solid2] = SOLID; ceil2[solid2] = SOLID
floor2[upn(outside).astype(bool)] = 40 + ZOFF      # 加密時的粗糙度也不准把洞外墊起來（-2428）
floor2[upn(bridge_m).astype(bool)] = up(floor)[upn(bridge_m).astype(bool)]
_ab2 = upn(cv2.dilate((abyss_m | wind_m).astype(np.uint8), np.ones((3, 3), np.uint8)) & ~solid).astype(bool)   # -3414：無底那幾間的牆往下不加岩壁的粗糙度 —— 加了會在深淵前面立一排黑齒（Ray：「邊緣黑色羽化」）
floor2[_ab2] = up(floor, cv2.INTER_LINEAR)[_ab2]
_flat2 = upn(((owner == 'E') | O_BENCH) & (best > 1) & ~solid).astype(bool)          # -3409：土屋與採石台要直角的邊（三次內插會在台階邊上冒出尖刺）
# 12-16：3 號的岩台在加密圖上直接算（等高線才是順的曲線，不是 2×2 的鋸齒；三次內插會在階緣冒尖刺）
C2 = upn(C_TERR & ~solid).astype(bool); rc2 = up(rc_); rc2 += (fine * 0.030 + mid * 0.035)
_ct2 = c_terrace(rc2, up(C_CAP)); floor2[C2] = (SOLID * (1 - tt) + _ct2 * tt)[C2]
floor2[_flat2] = cv2.resize(floor.astype(np.float32), (N2, N2), interpolation=cv2.INTER_NEAREST)[_flat2]   # 橋面是平的（不吃岩壁的粗糙度）
open2 = ~solid2
floor2[open2] = np.minimum(floor2[open2], np.maximum(up(floor)[open2], ALT - 90))
ceil2[open2] = np.maximum(ceil2[open2], np.minimum(up(ceil)[open2], ALT + 90))
holemask2 = upn(holemask).astype(bool)
shaft2 = np.clip(up(shaft, cv2.INTER_LINEAR), 0, 1); spill2 = np.clip(up(spill, cv2.INTER_LINEAR), 0, 1)
geo2 = upn(geo)
# -3415（Ray：「為什麼無底洞會有分界線 參考地底大空洞的做法」）：加密之後才定深淵的邊 ——
#   粗格的深淵一格＝加密 2×2 格，牆腳被內插墊高的那幾格若還標 14，就在牆跟深淵之間畫出一條方格狀的界線
_ab_lo = (geo2 == 14) & open2 & (up(floor) < 30 + 40)
floor2[_ab_lo] = 30
geo2[(geo2 == 14) & (floor2 > 36)] = 3
col2 = np.clip(up(col), 0, 255)
strata2 = up(strata_k, cv2.INTER_LINEAR)
shade = 1 + bandw[..., None] * (fine[..., None] * 0.30 + 0.12 * np.sin(up(ceil) / 40.0)[..., None] * (0.5 + strata2[..., None]))
col2 = col2 * shade
# ver -2400（Ray：「地表要有土質紋理」）：黃土的龜裂（Voronoi 的邊）＋大小土塊的深淺，只上在地面（不上牆）
pts = np.ones((N2, N2), np.uint8)
for _ in range(9000):
    pts[rng.integers(0, N2), rng.integers(0, N2)] = 0
_, lab = cv2.distanceTransformWithLabels(pts, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
edge = ((lab != np.roll(lab, 1, 0)) | (lab != np.roll(lab, 1, 1))).astype(np.float32)
edge = cv2.GaussianBlur(edge, (0, 0), 0.6)
clod = cv2.resize(fbm(N, 3, 6, 0.6), (N2, N2), interpolation=cv2.INTER_LINEAR)
cell = np.random.default_rng(SEED + 7).uniform(0.88, 1.10, lab.max() + 2)[lab]
water2 = upn(water).astype(bool)
ground = (1 - up(SW_W, cv2.INTER_LINEAR)) * (1 - bandw) * (1 - np.clip(up(over, cv2.INTER_LINEAR) * 1.4, 0, 1)) * (~water2) * (~upn(forest_m | bridge_m).astype(bool))   # 樹海的地面、石橋也不上龜裂（-2434）   # 牆帶、長草、水底都不上龜裂（-2428 Ray：「有水就不該是乾裂地」）
soil = (cell * (0.86 + 0.24 * clod)) * (1 - 0.38 * np.clip(edge * 1.6, 0, 1))
# 12-12 晚（Ray：「全照 2D 除了最終腔室跟星孔都改」）：2D 的地面沒有龜裂格 ⇒ 只有 10 地下都市、13 星孔廳、16 層岩小廳（沒有 2D）留龜裂；
#   其餘（含迴廊）改成只有大小土塊的深淺斑駁（clod），不畫 Voronoi 的格與縫
_keepCrack = upn(np.isin(owner, [CITY, 'L', 'O'])).astype(bool)
soil = np.where(_keepCrack, soil, 0.92 + 0.16 * clod)
col2 = col2 * (1 + (soil[..., None] - 1) * ground[..., None])
# 河床（-2429 Ray：「地下河的地表底圖要換」）：⚠ 不准借龜裂那張 Voronoi —— 格子＋暗縫讀起來就是乾裂的泥。
#   改成：淤泥色的底＋大小兩層的斑駁（水流沖出來的深淺）＋稀疏的小卵石（亮點，不畫縫）
rb = np.random.default_rng(SEED + 31)
mott = cv2.GaussianBlur(rb.random((N2, N2)).astype(np.float32), (0, 0), 9); mott = (mott - mott.mean()) / (mott.std() + 1e-6)
silt = cv2.GaussianBlur(rb.random((N2, N2)).astype(np.float32), (0, 0), 2.2); silt = (silt - silt.mean()) / (silt.std() + 1e-6)
peb = np.zeros((N2, N2), np.float32)
for _ in range(26000):
    py_, px_ = rb.integers(0, N2), rb.integers(0, N2); peb[py_, px_] = rb.uniform(0.5, 1.0)
peb = cv2.GaussianBlur(peb, (0, 0), 0.9) * 6
k_ = np.clip(1 + 0.10 * mott + 0.05 * silt + 0.20 * np.clip(peb, 0, 1), 0.6, 1.5)
bed = np.array([66, 88, 80], np.float32)[None, None, :] * k_[..., None]
col2[water2] = bed[water2]
# 12-12 晚（Ray：「其他腔室也照 2D 修」）：各間岩壁照 2D 的岩色（只取岩石本身的色相，不取 2D 的大氣色調）。
#   牆帶＝tt<0.9（牆往地面的過渡＋牆本身）；歸屬＝離哪一間的橢圓最近（迴廊的牆也算進去）；顏色圖先模糊 ⇒ 迴廊裡兩間交界不會一刀切。
#   B 石柱廳整間是湖、水底色一路塗上牆 ⇒ 牆帶連水底那幾格也蓋（其他間只蓋非水）。12 裂光側室牆上有苔、13 全黑、16 沒有 2D ⇒ 不動。
WALLC = {'B': (108, 62, 66), 'C': (190, 124, 78), 'E': (142, 72, 66), 'F': (96, 102, 112), 'D': (98, 96, 94), 'G': (92, 98, 112),
         'H': (92, 66, 72), 'I': (128, 96, 64), 'J': (112, 92, 80), 'M': (132, 82, 62), 'P': (110, 76, 62)}
_nrm = np.full((N, N), 99.0, np.float32); _rid = np.full((N, N), -1, np.int16); _keys = list(ROOMS)
for i_, k_r in enumerate(_keys):
    R_ = ROOMS[k_r]; gx_, gy_ = R_.get('g', (1, 1)); u_, v_ = room_uv(R_); n_ = np.sqrt((u_ / gx_) ** 2 + (v_ / gy_) ** 2)
    _rid = np.where(n_ < _nrm, i_, _rid); _nrm = np.minimum(_nrm, n_)
_wc = np.zeros((N, N, 3), np.float32); _wk = np.zeros((N, N), np.float32)
for i_, k_r in enumerate(_keys):
    if k_r in WALLC: m_ = (_rid == i_) & (_nrm < 2.4); _wc[m_] = WALLC[k_r]; _wk[m_] = 1.0
_wc = cv2.GaussianBlur(_wc, (0, 0), 5); _wk = cv2.GaussianBlur(_wk, (0, 0), 5); _wc = _wc / np.maximum(_wk[..., None], 1e-3)
_wc2 = up(_wc); _wk2 = np.clip(up(_wk, cv2.INTER_LINEAR), 0, 1)
_isB2 = up(np.sqrt(ub_ * ub_ + vb_ * vb_), cv2.INTER_LINEAR) < 2.3                               # 同 -3470 的那一圈   # ⚠ 只認石柱廳那一圈牆（12-12 晚 Ray：「入口的水怎麼不見了」—— 用「最近的腔室」去認，B 會吃到往 1 的水道，水底被塗成岩壁色）
_wm2 = (tt < 0.9) & (~water2 | _isB2)
_wall2 = _wc2 * (0.85 + 0.25 * up(tone[..., 0])[..., None]) * shade
col2 = np.where(_wm2[..., None], col2 * (1 - _wk2[..., None]) + _wall2 * _wk2[..., None], col2)
# 地面照 2D（不畫龜裂格，改大片的深淺斑駁）：9 迴廊盡頭＝平的黃土、11 斷柱迴廊＝灰褐砂地、14 落石坡＝紅褐塵土
FLOORC = {'I': (176, 138, 72), 'J': (124, 104, 84), 'M': (150, 96, 72)}
for k_r, c_r in FLOORC.items():
    _f = upn(_rid == _keys.index(k_r)).astype(bool) & (tt >= 0.9) & ~water2
    col2[_f] = (np.array(c_r, np.float32)[None, None, :] * (0.90 + 0.18 * up(tone[..., 0])[..., None]) * (1 + 0.06 * mott[..., None]))[_f]
# 12-16：3 號岩台照 2D 上色 —— 橘褐的岩、台面長滿草、草從階緣一叢一叢垂下來（階緣那一格的顏色就是立面的顏色）
_in2 = np.zeros((N2, N2), np.float32)                                     # 離階緣多遠（0＝階緣、1＝台面裡側）
for e0_, e1_ in zip(C_EDGE, C_EDGE[1:] + (1.12,)): _in2 = np.where((rc2 >= e0_) & (rc2 < e1_), (rc2 - e0_) / (e1_ - e0_), _in2)
_gn = cv2.GaussianBlur(np.random.default_rng(SEED + 1616).random((N2, N2)).astype(np.float32), (0, 0), 3.2); _gn = (_gn - _gn.mean()) / _gn.std()
_rock3 = np.array([196, 130, 82], np.float32)[None, None, :] * (0.84 + 0.26 * up(tone[..., 0])[..., None]) * (1 + 0.07 * mott[..., None])
_grs3 = np.array([92, 128, 62], np.float32)[None, None, :] * (0.86 + 0.14 * np.clip(silt, -1.5, 1.5)[..., None])
_gk3 = np.where(_in2 > 0.30, np.clip(0.75 + _gn * 0.55, 0, 1), np.clip((_gn - 0.85) * 2.2, 0, 1))[..., None]
col2 = np.where(C2[..., None], _rock3 * (1 - _gk3) + _grs3 * _gk3, col2)
_pool2 = upn(pool_m).astype(bool); col2[_pool2] = (np.array([44, 46, 28], np.float32)[None, None, :] * k_[..., None])[_pool2]   # 沼澤水底：爛泥
col2 = np.clip(col2, 0, 255).astype(np.uint8)

os.makedirs(OUT, exist_ok=True)
R_ = np.clip(np.round(floor2 / FLOOR_SCALE), 0, 255)
Gc = np.clip(np.round(ceil2 / CEIL_SCALE), 0, 254)   # -2432（Ray：舊的 1 號豎井天窗出口「拿掉」）：天頂不再開洞，出入只走 1 號往外那條出口
Gc[cv2.dilate(upn(outside), np.ones((5, 5), np.uint8)).astype(bool)] = HOLE
RN = ROOMS['N']; Gc[upn(disc(RN['x'], RN['y'], RN['b'] * 0.42, 0.2) > 0.5).astype(bool)] = HOLE   # 無底風穴的天頂開口（外面的光從這裡下來）   # 洞外的天往岩石裡多開兩格（-2428：不然天頂雙線性在邊上混出一條懸空的黑岩頂）
RK = ROOMS[SKYFALL['room']]; Gc[upn(disc(RK['x'], RK['y'], SKYFALL['r'], 0.25) > 0.5).astype(bool)] = HOLE   # 12 的天頂開口（瀑布從這裡落下）
B = np.clip(np.round(up(dark, cv2.INTER_LINEAR) * 255), 0, 255)   # 地下古城：B＝黑暗（-2434）
hm = np.stack([R_, Gc, B], -1).astype(np.uint8)
aux = np.stack([np.round(shaft2 * 255), np.round(spill2 * 255), geo2], -1).astype(np.uint8)
paths = {}
for name, arr in (('cave_hm.png', hm), ('cave_aux.png', aux), ('cave_col.png', col2)):
    p = os.path.join(OUT, name)
    Image.fromarray(arr).save(p, optimize=True)
    paths[name] = hashlib.md5(open(p, 'rb').read()).hexdigest()[:8]

WT = 8; wlev_grid = []; wflow_grid = []
for gy in range(0, N + 1, WT):
    for gx in range(0, N + 1, WT):
        y0, y1, x0, x1 = max(0, gy - WT // 2), min(N, gy + WT // 2 + 1), max(0, gx - WT // 2), min(N, gx + WT // 2 + 1)
        wm = water[y0:y1, x0:x1]
        wlev_grid.append(int(round(float(lev[y0:y1, x0:x1][wm].mean()))) if wm.any() else 0)
        if wm.any():
            ux, uy = float(fdx[y0:y1, x0:x1][wm].mean()), float(fdy[y0:y1, x0:x1][wm].mean()); ul = math.hypot(ux, uy) or 1
            wflow_grid += [round(ux / ul * 100), round(uy / ul * 100)]
        else: wflow_grid += [0, 0]
# 樹海（-2434）：抖動格，樹冠頂在地面上 80～130（比橋面 720 低一截，橋才浮在樹海上）；第四欄＝那一點有多暗（×100，飛行頁照它壓暗葉子）
FOREST = []; rf = np.random.default_rng(SEED + 41); FS = 3.6
for gy in np.arange(0, N, FS):
    for gx in np.arange(0, N, FS):
        x_, y_ = gx + rf.uniform(-1.2, 1.2), gy + rf.uniform(-1.2, 1.2); xi, yi = int(x_), int(y_)
        if not (0 <= xi < N and 0 <= yi < N): continue
        ok = forest_m[yi, xi] and not solid[yi, xi] and dist[yi, xi] > WALL_W + 1   # 不長在牆腳的坡上（那裡的地面一路墊高到岩頂）
        nz = owner[yi, xi] == CITY and 0 < best[yi, xi] < 13 and math.hypot(x_ - pin[0], y_ - pin[1]) < 60   # 進 10 的那一圈也長（不碰到建築）
        if not (ok or nz) or floor[yi, xi] > 760: continue          # 只長在谷底與都市的地面上（牆、岩柱上不長）
        if bridge_m[max(0, yi - 3):yi + 4, max(0, xi - 3):xi + 4].any(): continue   # 離橋三格（樹冠才不會蓋到橋面上）
        FOREST.append([round(x_ * 20), round(y_ * 20), round(float(floor[yi, xi]) + rf.uniform(80, 130)), round(float(dark[yi, xi]) * 100)])
# ══ -3409 的模型（全部走 rng3、接在 CITYL 最後，前面一筆都不動）══════════════
def _gz(px, py): return round(float(floor[int(py), int(px)]))
def _ok(px, py, m=1.5): return 0 <= px < N and 0 <= py < N and openm[int(py), int(px)] and not solid[int(py), int(px)] and dist[int(py), int(px)] > m
def _in(R, n, margin, sep, minb=0.0):
    out = []
    for _ in range(n * 80):
        a_, r_ = rng3.uniform(0, 6.283), math.sqrt(rng3.uniform(0, 1)) * margin
        c_, s_ = math.cos(math.radians(R['rot'])), math.sin(math.radians(R['rot']))
        lu_, lv_ = math.cos(a_) * r_ * R['a'], math.sin(a_) * r_ * R['b']
        px, py = R['x'] + lu_ * c_ - lv_ * s_, R['y'] + lu_ * s_ + lv_ * c_
        if not _ok(px, py) or owner[int(py), int(px)] != next(k for k, v in ROOMS.items() if v is R) or best[int(py), int(px)] < minb: continue
        if all(math.hypot(px - qx, py - qy) > sep for qx, qy in out): out.append((px, py))
        if len(out) >= n: break
    return out
# ── -3410（Ray：「程式拼的模型品質太低、跟場景不搭」→ 換成可商用的模型包）──
#   拱門、石柱、切石一律用 Quaternius Ultimate Modular Ruins（CC0，flight/models/ruins，地表入口那一包）；
#   亂石改回地形（高度圖裡的石堆），跟洞壁同一種岩、同一套光。
#   MODELS：[檔, 件名, x, y, 底高, 轉向（度：模型的 x 軸轉到這個方位）, 縮放（世界單位／公尺）]，同 build_sanctum.py；飛行頁 glDrawSnModels 照它畫。
MODELS = []
def mdl(name, px, py, z, rot, sc): MODELS.append(['ucrocks', name, round(px * 20), round(py * 20), round(z), round(rot, 1), round(sc, 1)])
# 11 斷柱迴廊（J）：兩排圓柱（完整的 4 公尺 ×145 ≈ 580 高，斷的換短柱）；倒掉的那幾根只剩柱礎旁一堆碎磚
RJ = ROOMS['J']; cj, sj = math.cos(math.radians(RJ['rot'])), math.sin(math.radians(RJ['rot']))
for row in (-0.48, 0.48):
    for i_, tu in enumerate(np.linspace(-0.74, 0.74, 7)):
        lu_, lv_ = tu * RJ['a'], row * RJ['b']
        px, py = RJ['x'] + lu_ * cj - lv_ * sj, RJ['y'] + lu_ * sj + lv_ * cj
        q_ = rng3.random(); rr = round(float(rng3.uniform(0, 90)), 1); u2_ = rng3.uniform(150, 205) if 0.50 <= q_ < 0.85 else (rng3.uniform(55, 75) if q_ >= 0.85 else 0)
        if not _ok(px, py, 3): continue   # -3429：亂數先抽再判（腔室放大後有一格落進岩石被跳過，少抽會讓後面 3 天光裂隙的光束整批移位）
        g_ = _gz(px, py)
        if q_ < 0.50:
            top_ = float(ceil[int(py), int(px)]) + 120; sc_ = (top_ - g_ + 6) / 3.99   # -3414（Ray：「柱子粗一點高一點 看不到頂」）：柱頂插進天頂，縮放跟著變大＝也變粗
            mdl('Lo_Column_Round', px, py, g_ - 6, rr, sc_); PILLARS.append([round(px * 20), round(py * 20), round(0.33 * sc_ * 1.05), round(top_)])   # 第 4 欄＝柱頂（模型柱沒有高度圖的岩柱可查）
        elif q_ < 0.85:                                 # 12-12（Ray：「石柱沒斷的都要頂天」）：原本的短柱是完整的一根矮柱 ⇒ 改成頂到洞頂（亂數照抽，u2_ 不用）
            top_ = float(ceil[int(py), int(px)]) + 120; sc_ = (top_ - g_ + 6) / 3.99
            mdl('Lo_Column_Round', px, py, g_ - 6, rr, sc_); PILLARS.append([round(px * 20), round(py * 20), round(0.33 * sc_ * 1.05), round(top_)])
        else: mdl('Lo_Bricks', px, py, g_ - 4, rr, u2_)
# -3413（Ray：「拱門都破圖了 拿掉」「岩石堆放得太整齊了拿掉」）：6 的入口拱門與 5、11 的岩石模型都撤了；岩石模型仍在 models/ucrocks（build_uc_models.py）可再用
# 3 天光裂隙（C）：天頂那道縫往下照的光束（種類 16，疊加發光；一束一束、斜度與寬度各不相同）
RC = ROOMS['C']; cc_, sc_ = math.cos(math.radians(RC['rot'])), math.sin(math.radians(RC['rot']))
for i_ in range(-6, 7):
    tq = i_ / 6 * 0.68 + rng3.uniform(-0.04, 0.04)
    px, py = RC['x'] + cc_ * tq * RC['a'], RC['y'] + sc_ * tq * RC['a']
    if not _ok(px, py, 0): continue
    top = round(float(ceil[int(py), int(px)])) + 60; bot = _gz(px, py)
    for rot_ in (RC['rot'] + rng3.uniform(-25, 25), RC['rot'] + 90 + rng3.uniform(-25, 25)):
        CITYL.append([round(px * 20), round(py * 20), round(rng3.uniform(30, 70)), 0, top - bot, round(rot_, 1), 16, round(float(rng3.random()), 3), top])
# 16 層岩小廳（O）：採石場 —— 台上一落一落切好的石板、成堆的磚石、一根立著的圓柱（還沒運走）
RO_ = ROOMS['O']
for px, py in _in(RO_, 9, 0.85, 7.0):
    g_ = _gz(px, py); rr = round(float(rng3.uniform(0, 90)), 1); sc = rng3.uniform(40, 55)
    for lv in range(int(rng3.integers(1, 4))): mdl('Lo_Floor_Standard', px, py, g_ + lv * 0.29 * sc - 2, rr + rng3.uniform(-6, 6), sc)
for px, py in _in(RO_, 6, 0.85, 6.0): mdl('Lo_Bricks', px, py, _gz(px, py) - 4, rng3.uniform(0, 90), rng3.uniform(50, 70))
for px, py in _in(RO_, 1, 0.30, 1.0):              # 12-12（Ray：「沒斷的都要頂天」）：這根也頂到洞頂
    g_ = _gz(px, py); top_ = float(ceil[int(py), int(px)]) + 120; sc_ = (top_ - g_ + 6) / 3.99
    mdl('Lo_Column_Round', px, py, g_ - 6, 0, sc_); PILLARS.append([round(px * 20), round(py * 20), round(0.33 * sc_ * 1.05), round(top_)])
# ══ 12-12 全改的模型（自己的亂數 rng4、接在最後，前面一筆都不動）══
rng4 = np.random.default_rng(SEED + 1213)
# 5 崩落廳（F）照 2D：遠遠一排古石拱廊 —— 沿北側長牆一列圓柱（多數立著頂到洞頂、幾根斷成短柱、倒掉的剩碎磚）
RF_ = ROOMS['F']; cf_, sf_ = math.cos(math.radians(RF_['rot'])), math.sin(math.radians(RF_['rot']))
for tu in np.linspace(-0.80, 0.80, 11):
    lu_, lv_ = tu * RF_['a'] * 1.2, -0.70 * RF_['b'] * 1.2
    px, py = RF_['x'] + lu_ * cf_ - lv_ * sf_, RF_['y'] + lu_ * sf_ + lv_ * cf_
    q_ = rng4.random(); rr = round(float(rng4.uniform(0, 90)), 1); u2_ = rng4.uniform(150, 205)
    if not _ok(px, py, 3) or owner[int(py), int(px)] != 'F': continue
    if q_ >= 0.88: rng4.uniform(55, 75)             # 12-16：這一排不擺了（改成下面照 2D 的一圈），亂數照抽
# 12-16（Ray：「把崩落廳的 3D 依照 2D 圖做柱的排列 數量修正」）：2D 長捲軸＝人在廳中央往外看的一圈 ⇒ 3D 沿牆排成一圈。
#   2D 一圈 28 個柱位、站著 23 根：倒柱缺口（2 位）→ 13 根 → 岩坡缺口（3 位）→ 10 根。柱一樣粗、一樣間距、全部頂到洞頂、柱座站在湖裡。
#   兩個缺口剛好對上兩個出入口：倒柱在西（通 4）、岩坡在東（通 6）；2D 左→右＝地圖上順時針。
_fa, _fb, _fk = RF_['a'] * 1.2, RF_['b'] * 1.2, 0.76
def _ring(s_, k=_fk):                                    # s_＝柱位（0～28，照弧長等分）；k＝離中心的比例
    i_ = int((s_ % 28) / 28 * 2000) % 2000; a_ = _fth[i_]; lu_, lv_ = math.cos(a_) * k * _fa, math.sin(a_) * k * _fb
    return RF_['x'] + lu_ * cf_ - lv_ * sf_, RF_['y'] + lu_ * sf_ + lv_ * cf_
_th = np.linspace(0, 2 * math.pi, 20001); _al = np.concatenate([[0], np.cumsum(np.hypot(np.diff(np.cos(_th) * _fa), np.diff(np.sin(_th) * _fb)))])
_fth = np.interp(np.arange(2000) / 2000 * _al[-1], _al, _th)
def _mouth(lk):                                          # 迴廊口在第幾個柱位
    d_ = link_dt(lk)[0]; return min(np.arange(0, 28, 0.05), key=lambda q: d_[int(_ring(q)[1]), int(_ring(q)[0])])
_mE, _mD = _mouth(('E', 'F')), _mouth(('F', 'D')); print('5 崩落廳 出入口柱位', round(_mE, 2), round(_mD, 2), '相距', round((_mD - _mE) % 28, 2))
_s0 = _mE + ((_mD - _mE) % 28 - 15.5) / 3                # 倒柱缺口中心（兩個出入口的誤差分攤，窄的那個缺口少偏一點）；岩坡缺口中心＝_s0＋15.5
F_SLOT = [_s0 + 1.5 + i_ for i_ in range(13)] + [_s0 + 18 - 0.5 + i_ for i_ in range(10)]
_fp = []
for s_ in F_SLOT:
    k_ = _fk
    while k_ > 0.5 and not _ok(*_ring(s_, k_), 4): k_ -= 0.02
    _fp.append((s_, *_ring(s_, k_)))
_top = [float(ceil[int(py), int(px)]) + 60 for _, px, py in _fp]; _gg = [_gz(px, py) for _, px, py in _fp]
_fs = 300.0                                              # 同一個縮放＝一樣粗；頂不到的整根往上多疊（見下）
for (s_, px, py), top_, g_ in zip(_fp, _top, _gg):
    _a = math.degrees(math.atan2(py - RF_['y'], px - RF_['x']))
    _sc = max(_fs, (top_ - g_ + 6) / 3.99)
    mdl('Lo_Column_Round', px, py, g_ - 6, _a, _sc); PILLARS.append([round(px * 20), round(py * 20), round(0.33 * _sc * 1.05), round(g_ - 6 + 3.99 * _sc)])
print('5 崩落廳 柱', len(_fp), '間距', round(min(math.hypot(_fp[i][1] - _fp[i - 1][1], _fp[i][2] - _fp[i - 1][2]) for i in range(1, 13)) * 20), '縮放', sorted(round(max(_fs, (t_ - g_ + 6) / 3.99)) for t_, g_ in zip(_top, _gg)))
_fw = ROOMS['F']['floor'] + ZOFF + 40                     # 水面
F_ROCKS = []                                             # 2D 湖上的長苔岩塊：[柱位（由倒柱缺口右緣的第 1 根起算）, 離中心比例, 半徑, 高]
for s_, k_, r_, h_ in ((-11.2, .60, 60, 60), (-9.6, .50, 70, 60), (-8.2, .56, 34, 34), (3.6, .50, 48, 44), (4.9, .46, 105, 95), (5.9, .56, 130, 150), (6.5, .44, 56, 56), (7.3, .50, 48, 44), (10.6, .42, 46, 42), (-12.6, .52, 70, 66), (-13.6, .46, 44, 40)):
    px, py = _ring(_s0 + 1.5 + s_, k_); F_ROCKS.append([round(px * 20), round(py * 20), r_, h_ + 34, _fw - 34])
F_DRUMS = []                                             # 倒下的柱身：[x, y, 軸心高, 長, 半徑, 方位（度）]
for s_, k_, L_, a_ in ((-0.45, .70, 330, 20), (0.75, .64, 130, 75)):
    px, py = _ring(_s0 + s_, k_); F_DRUMS.append([round(px * 20), round(py * 20), _fw + 26, L_, 78, round(math.degrees(math.atan2(py - RF_['y'], px - RF_['x'])) + a_)])
F_SLABS = []                                             # 岩坡：一塊塊往湖裡滑下來的大石板 [x, y, 中心高, 長, 寬, 厚, 方位（度，朝外）, 仰角（度）]；頂都壓在船下
for s_, k_, z_, L_, W_, T_, da_, p_ in ((-0.9, .92, 90, 520, 210, 90, -8, 22), (0.35, .86, 60, 560, 230, 100, 6, 20), (1.15, .98, 110, 460, 190, 90, 14, 24), (-0.2, 1.06, 170, 420, 260, 90, 0, 20), (0.0, .66, 4, 300, 190, 80, -14, 14)):
    px, py = _ring(_s0 + 15.5 + s_, k_); F_SLABS.append([round(px * 20), round(py * 20), _fw + z_, L_, W_, T_, round(math.degrees(math.atan2(py - RF_['y'], px - RF_['x'])) + da_), p_])
for s_, k_, r_, h_ in ((-1.3, .66, 80, 80), (-0.5, .56, 70, 60), (0.9, .60, 90, 90), (1.4, .70, 70, 100)):
    px, py = _ring(_s0 + 15.5 + s_, k_); F_ROCKS.append([round(px * 20), round(py * 20), r_, h_ + 34, _fw - 34])
# 8 風穴（H）照 2D：岩架上的小石屋殘跡（切石疊幾層＋碎磚）
_hy_, _hx_ = np.nonzero(H_LEDGE & (dist > WALL_W + 2) & ~solid)
_hn_ = 0
for q in (rng4.permutation(len(_hx_))[:400] if len(_hx_) else []):
    px, py = float(_hx_[q]) + 0.5, float(_hy_[q]) + 0.5
    if any(math.hypot(px - m[2] / 20, py - m[3] / 20) < 9 for m in MODELS[-40:] if m[1] in ('Lo_Floor_Standard', 'Lo_Bricks')): continue
    g_ = _gz(px, py); rr = round(float(rng4.uniform(0, 90)), 1); sc = rng4.uniform(38, 52)
    if rng4.random() < 0.6:
        for lv in range(int(rng4.integers(2, 5))): mdl('Lo_Floor_Standard', px, py, g_ + lv * 0.29 * sc - 2, rr, sc)
    else: mdl('Lo_Bricks', px, py, g_ - 4, rr, rng4.uniform(50, 70))
    _hn_ += 1
    if _hn_ >= 14: break
# 4 層岩高廳（E）中間的古城殘跡：只用地形的矮牆基表現（12-12 晚 Ray：「古城殘骸為什麼又出現沙包？拿掉」—— 切石疊／碎磚模型一律不放）
# 12-12 晚（Ray：「其他沙包也都拿掉」）：切石疊（Lo_Floor_Standard）與碎磚（Lo_Bricks）在畫面上就是沙包 ⇒ 全圖一件不留。
#   ⚠ 只在這裡濾掉、上面的亂數照抽 —— 不然 rng3／rng4 後面的東西（光束、柱子）會整批移位。
MODELS = [m for m in MODELS if m[1] not in ('Lo_Floor_Standard', 'Lo_Bricks')]
BOULDERS = F_ROCKS   # 12-16：5 號照 2D 的湖上岩塊（第 5 欄＝底高）；其餘照舊不放。以下是 12-12 的紀錄：：5、14 號長青苔的多面岩塊看起來也是沙包 ⇒ 拿掉（亂數在上面照抽，不影響別的東西）
ax, ay, bx, by = ROOMS['A']['x'], ROOMS['A']['y'], ROOMS['B']['x'], ROOMS['B']['y']
# ══ 6 障氣沼澤的藤（-3418，Ray：「太扯了 藤蔓是立體的 參考最終腔室的樹蔓」）══
#   不是畫在牆上的花紋，是一條條真的管子（飛行頁用藤蔓樹那一支 vineTube 鋪）：從天頂與牆頂垂下來，貼著岩壁往下爬，
#   有的拖到泥地上、有的懸在半空；相鄰兩條之間偶爾橫掛一條往下垂的藤。濃淡照沼澤權重（房裡密、往迴廊慢慢稀掉）。
#   每條：[半徑, x0,y0,z0, x1,y1,z1, …]（世界座標）
_rv = np.random.default_rng(SEED + 3418)
_vw = np.clip((cv2.GaussianBlur(swamp_m.astype(np.float32), (0, 0), 14) - 0.06) / 0.50, 0, 1)
_gy, _gx = np.gradient(cv2.GaussianBlur(dist, (0, 0), 1.5))
def _f2(a_, x, y):                                    # 加密圖上取值（x、y 是世界座標）
    return float(a_[min(N2 - 1, max(0, int(y / 10))), min(N2 - 1, max(0, int(x / 10)))])
SWAMP_VINES = []; SWAMP_LEAVES = []
# -3419（Ray：「要整個做成網狀的貼上去吧? 不會比較容易嗎?」）：
#   ① 把 6 號四周的岩面「攤平」成一張長條（沿牆繞一圈的弧長 u × 高度 z），在這張平面上長一整片藤網 ——
#      藤從牆腳的根往上爬，每一步隨機轉向、一路分岔（分一次細一階），不同株的枝自然交叉；牆頂再垂下幾條兩點之間的弧
#   ② 再把網上每一點貼回真的岩面：從房中央朝那個方位、在那個高度往外找第一個碰到岩石的地方（直立的牆或往下垂的天頂都算），
#      往房內退一點點。找不到岩面（迴廊開口、比天頂還高）就把那一段剪斷
def _vadd(r, pts):
    if len(pts) >= 2: SWAMP_VINES.append([round(float(r), 1)] + [int(round(float(v))) for P_ in pts for v in P_])
RDv = ROOMS['D']; _cx, _cy = RDv['x'] * 20, RDv['y'] * 20; _ra, _rb = RDv['a'] * 20, RDv['b'] * 20
_rc, _rs_ = math.cos(math.radians(RDv['rot'])), math.sin(math.radians(RDv['rot']))
_per = 2 * math.pi * math.sqrt((_ra ** 2 + _rb ** 2) / 2)          # 攤平之後的總長（繞一圈）
def _surf(u, z, out):                                   # 攤平座標 → 岩面上的一點（找不到回 None）
    th = (u / _per) * 2 * math.pi
    ex, ey = math.cos(th) * _ra, math.sin(th) * _rb
    dx, dy = ex * _rc - ey * _rs_, ex * _rs_ + ey * _rc; L = math.hypot(dx, dy); dx, dy = dx / L, dy / L
    r = L * 0.55
    while r < L * 1.7:
        x, y = _cx + dx * r, _cy + dy * r
        fz, cz = _f2(floor2, x, y), _f2(ceil2, x, y)
        if fz >= z or cz <= z or fz >= SOLID - 1:
            if r < L * 0.56: return None
            if fz >= z and z < SW_L + 150: return None      # -3420（Ray：「地上不要鋪」）：貼到的是地面（不是牆）就剪掉                # 一開始就在岩石裡（這個高度在天頂之上）
            if _vw[min(N - 1, int(y / 20)), min(N - 1, int(x / 20))] < 0.05: return None
            return [x - dx * (8 + out), y - dy * (8 + out), z]
        r += 8
    return None                                         # 迴廊開口：一路沒碰到岩石
def _wrap(P, r, root=False):                            # 一條攤平的折線貼回岩面；碰到缺口就剪成兩段
    seg = []; first = [root]
    def _flush():
        if first[0] and seg and seg[0][2] < SW_L + 320:   # -3421（Ray：「地上不要鋪 可是要伸到地裡」）：主藤的頭從牆腳直直鑽進泥裡
            x_, y_, z_ = seg[0]; seg.insert(0, [x_, y_, SW_L - 60]); seg.insert(1, [x_, y_, (z_ + SW_L - 60) / 2])
        first[0] = False
        _vadd(r, seg)
    for u, z, o in P:
        q = _surf(u % _per, z, o)
        if q is None:
            _flush(); seg = []
        else: seg.append(q)
    _flush()
zlo, zhi = SW_L + 150, SW_L + 1500
def _grow(u, z, hd, r, lvl, budget):                    # 一條藤在攤平的牆面上爬：每步 34，隨機轉向、偏往上；會分岔
    P = [(u, z, 0)]
    for st in range(budget):
        hd += _rv.normal(0, 0.30) + 0.10 * (math.pi / 2 - hd)            # 隨機轉、慢慢被拉回朝上
        hd = min(max(hd, math.radians(8)), math.radians(172))
        u += math.cos(hd) * 34; z += math.sin(hd) * 34
        if z > zhi: break
        P.append((u, z, 4 + 8 * abs(math.sin(st * 0.7 + u * 0.01))))
        if lvl < 3 and st > 2 and _rv.random() < 0.10 - 0.02 * lvl:      # 分岔：往一側岔開 25～65 度
            sg = 1 if _rv.random() < 0.5 else -1
            _grow(u, z, hd + sg * math.radians(_rv.uniform(25, 65)), r * 0.62, lvl + 1, int(budget * 0.55))
            SWAMP_LEAVES.append(('u', u, z))
        if False and st % 3 == 1 and _rv.random() < 0.55:   # 細藤絲（-3422 拿掉，Ray：「2000太多了 細的藤管拿掉」）：從藤上垂下來、貼著岩面往下（照 Ray 那張背景：粗藤之間垂滿細絲）
            D = _rv.uniform(90, 480); ph_ = _rv.uniform(0, 6.28)
            _wrap([(u + 6 * math.sin(t_ * 4 + ph_), z - D * t_, 3) for t_ in np.linspace(0, 1, 6)], _rv.uniform(1.6, 2.8))
    _wrap(P, r, root=(lvl == 0))
    SWAMP_LEAVES.append(('u', P[-1][0], P[-1][1]))
u = 0.0
while u < _per:                                         # 根：沿牆腳每 110～200 一株；一株 1～3 條主藤（從同一點出發、方向錯開 ⇒ 交纏）
    for k in range(int(_rv.integers(1, 4))):
        _grow(u + _rv.uniform(-20, 20), zlo, math.radians(90 + _rv.uniform(-55, 55)), _rv.uniform(7, 12), 0, int(_rv.integers(24, 46)))
    # 根腳（往泥地攤開）-3420 拿掉：Ray「地上不要鋪」
    u += _rv.uniform(110, 200)
for lp in range(int(_per / 260)):                       # 垂弧：牆上兩點之間往下垂的藤（往房內鼓出去一點）
    u0 = _rv.uniform(0, _per); w_ = _rv.uniform(120, 360); z0_ = _rv.uniform(SW_L + 500, zhi - 50); D = _rv.uniform(150, 450)
    _wrap([(u0 + w_ * t_, z0_ - D * math.sin(t_ * math.pi), 10 + 60 * math.sin(t_ * math.pi)) for t_ in np.linspace(0, 1, 10)], _rv.uniform(3.5, 6))
_lv = []                                                 # 葉叢：分岔點與枝尖
for _, lu, lz in SWAMP_LEAVES:
    if _rv.random() < 0.8:
        q = _surf(lu % _per, lz, 12)
        if q is not None: _lv.append([int(q[0]), int(q[1]), int(q[2]), int(_rv.uniform(12, 22))])
SWAMP_LEAVES = _lv
print('沼澤的藤', len(SWAMP_VINES), '葉叢', len(SWAMP_LEAVES))
RD_ = ROOMS['D']
# 12-12（Ray：「障氣沿伸到斷柱迴廊」）：6 → 11 那條迴廊與 11 整間也鋪貼地瘴氣（同一套層，各自一個橢圓、各自貼自己的地面高度）
RJ_ = ROOMS['J']; _dj = link_dt(('D', 'J'))
_cm = (_dj[0] < 10) & (_dj[1] > 0.05) & (_dj[1] < 0.95) & openm
_mx, _my = (RD_['x'] + RJ_['x']) / 2, (RD_['y'] + RJ_['y']) / 2; _ml = math.hypot(RJ_['x'] - RD_['x'], RJ_['y'] - RD_['y'])
MIASMA_MORE = [
    [round(_mx * 20), round(_my * 20), round(_ml * 0.55 * 20), round(16 * 20), round(math.degrees(math.atan2(RJ_['y'] - RD_['y'], RJ_['x'] - RD_['x'])), 1), round(float(np.median(floor[_cm])))],
    [RJ_['x'] * 20, RJ_['y'] * 20, RJ_['a'] * 20, RJ_['b'] * 20, RJ_['rot'], round(float(np.median(floor[(owner == 'J') & (best > 3)])))],
]
print('瘴氣延伸', MIASMA_MORE, 'SW_L', round(SW_L))
data = {
    'v': {'hm': paths['cave_hm.png'], 'aux': paths['cave_aux.png'], 'col': paths['cave_col.png']},
    # 起點（-2431）：從地表崖壁的入口進來 ⇒ 落在出口迴廊裡、面朝 1 號（往東）
    'start': [int((ax_ - 34) * 20), int((ay_ + 6) * 20), round(-math.pi / 2, 4)],
    'rooms': [[R['name'], R['x'], R['y'], R['a'], R['b'], R['rot'], 0, R['no']] for k, R in ROOMS.items()],
    'city': CITYL,
    'stream': [[round(x_ * 20), round(y_ * 20), round(z_)] for x_, y_, z_ in stream[::2]],   # 水面（世界座標＋水面高）：飛行頁鋪水膜
    'streamW': round(HW * 20),
    'outW': OUTW * 20,                                       # 洞外那一條的寬（世界單位）：船飛進去就開始出洞
    'wlev': wlev_grid,
    'models': MODELS,                                       # 外部 3D 模型（-3410；Quaternius 遺跡包 CC0）
    'falls': [[RK['x'] * 20 + ox, RK['y'] * 20 + oy, fr_, round(float(lev[RK['y'], RK['x']] or floor[RK['y'], RK['x']])), SOLID] for ox, oy, fr_ in ((0, 0, SKYFALL['fall_r']), (150, -70, 120), (-120, 90, 105))],   # 12 的大瀑布：[x, y, 半徑, 落點（水面）, 頂]（飛行頁同大溶谷那一套 3D 水柱＋水花＋瀑布聲）
    'wflow': wflow_grid,
    'pillars': PILLARS,
    'arches': ARCHES,                                       # 3 岩台上的拱門殘跡（12-12 晚）
    'aqueduct': {'segs': AQ_SEGS, 'z': BR_Z + 230},          # 7 峭壁的拱橋水道（12-12 晚）：橋面高
    'spires': SPIRES,                                       # 9 迴廊盡頭的岩塔（12-12 晚）：飛行頁 ucPropGeom 畫、實體障礙物
    'hoodoos': HOODOOS,                                     # 2 石柱廳的風蝕砂岩柱（12-12 晚）：飛行頁 ucPropGeom 畫、也是實體障礙物
    'drums': F_DRUMS, 'slabs': F_SLABS,                     # 5 的倒柱與岩坡（12-16 照 2D）
    'boulders': BOULDERS,                                   # 落石（-3431）：飛行頁 ucPropGeom 畫成多面岩塊、也是實體障礙物
    'houses': HOUSES,                                       # 4 的土屋（-3431）：飛行頁畫成夯土方塊                                     # 風蝕石柱（-2435）：撞到它跟撞到樹柱一樣，索菈娜會吐槽
    'forest': FOREST,                                       # 斷橋深谷底下往 10 延伸的樹海：[x, y, 樹冠頂, 黑暗×100]（-2434）
    'swampVines': SWAMP_VINES,
    'swampLeaves': SWAMP_LEAVES,                            # 藤上的葉叢 [x,y,z,半徑]                              # 6 障氣沼澤的立體藤（-3418）
    'miasma': [RD_['x'] * 20, RD_['y'] * 20, RD_['a'] * 20, RD_['b'] * 20, RD_['rot'], round(SW_L)],
    'miasmaMore': MIASMA_MORE,                              # 12-12：瘴氣延伸到 11（迴廊＋11 整間），格式同 miasma   # 6 障氣沼澤的貼地瘴氣（-3417）
    'wind': [ROOMS['N']['x'] * 20, ROOMS['N']['y'] * 20, round(ROOMS['N']['b'] * 0.62 * 20)],   # 無底風穴：飛進這一圈就被氣流往上送出去（只出不進）                                     # 流向網格（同 wlev 的角點；每點 [dx,dy]×100，往下游）                                       # 水位網格（768² 每 8 格一個角點＝97×97；0＝沒水）：飛行頁的水膜照它鋪
}
js = 'window.UNDERCITY_DATA=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(os.path.join(OUT, 'world.js'), 'w', encoding='utf-8').write(js)
v = hashlib.md5(js.encode('utf-8')).hexdigest()[:8]
idx = os.path.join(HERE, 'index.html')
s = open(idx, encoding='utf-8', newline='').read()
s2, n = re.subn(r"undercity/world\.js\?v=[0-9a-f]*", "undercity/world.js?v=" + v, s)
if n: open(idx, 'w', encoding='utf-8', newline='').write(s2)
print('undercity:', N2, 'px,', len(CITYL), 'buildings,', len(holes), 'holes,', paths, 'world.js v', v, '(index 更新 %d 處)' % n)
# 航道自檢：船能走的格子是否連成一塊
nav = (floor2 < ALT - 60) & (ceil2 > ALT + 60) & open2
nlab, lab = cv2.connectedComponents(nav.astype(np.uint8))
ids = {k: int(lab[int(R['y'] * SUPER), int(R['x'] * SUPER)]) for k, R in ROOMS.items()}
print('航道連通（同一個數字＝連得通）:', ids)
