# -*- coding: utf-8 -*-
"""世界觀地形（ver -3377，Ray：「全面重塑」→ 看過概念圖「先照這樣改，地形多樣化之後再加」）。

依 docs/WORLD_1908.md 第十節「各國地理設計的關鍵特徵」重排大陸內陸的高度：
每國先給一個低地基準，再疊上藍圖指名的山脈（折線＋山口）、高原、平原、盆地、谷地，
最後加一層固定種子的雜訊。
產線的**最後一步**：build_terrain → build_island → build_loneisle → 本檔（見檔尾 main）。
用法：py flight/build_world1908.py [--snapshot]（上游重跑過才加 --snapshot）。

⚠ 海岸線不動：海（<= 雲海 44）一格不改，國界因此不必重劃。
⚠ 遺蹟／特殊點（KEEP）半徑約 34 格內保留輸入地形的局部起伏，只整體平移到新地形的高度
  —— 卡耶爾山谷的兩道脊、木雅克神殿、地底入口的坑、獵戶座小島都是靠這一條留下來的。
⚠ Ray 的地形筆畫（map_edits.json，唯讀）底下維持重排前的地形 —— 筆畫存的是絕對高度（keep_under_strokes）。
⚠ 城不在 KEEP：城的整地（SETTLEMENTS 的 podium）在執行期做，這裡只決定台基坐多高。
⚠ 每一塊平原／高原只作用在自己的國內（regs，邊緣羽化 24 格）；山脈 regs=None 才跨國界。
⚠ 雜訊是固定種子（1908）：同一份輸入重跑結果一模一樣。
⚠ 要調地形改這一檔的特徵清單，不要去手改輸出的 PNG（重跑會被蓋掉）。
"""
import json, math, os, re
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))


def load_pins():
    """已釘點（SETTLEMENTS／PLACES 的名字與座標 ＋ 地底與特殊點），從 index.html 讀，不另抄一份。"""
    s = open(os.path.join(HERE, 'index.html'), encoding='utf8').read()
    out, seen = [], set()
    NL = chr(10)
    for start, kind in (('const SETTLEMENTS = [', '城'), ('const PLACES=[', '地標')):
        a = s.index(start); b = s.index(NL + '];', a)
        for L in s[a:b].split(NL):
            xm = re.search(r"\bx\s*:\s*([\d.]+)\s*,\s*y\s*:\s*([\d.]+)", L)
            nm = re.search(r"(?:\bn|name)\s*:\s*i18nT\('([^']+)'\)", L)
            if xm and nm and (nm.group(1), xm.group(1)) not in seen:
                seen.add((nm.group(1), xm.group(1)))
                out.append([kind, nm.group(1), float(xm.group(1)), float(xm.group(2))])
    def const(name):
        m = re.search(r"const " + name + r"\s*=\s*\{\s*x\s*:\s*([\d.]+)(?:\s*\*\s*20)?\s*,\s*y\s*:\s*([\d.]+)", s)
        return (float(m.group(1)), float(m.group(2))) if m else None
    for nm, key in (('地下古城入口', 'UC_GATE'), ('樹海坑', 'UC_CROWN_SITE'), ('UC_SHAFT', 'UC_SHAFT'), ('地底入口', 'CAVE_PIT')):
        p = const(key)
        if p: out.append(['特殊', nm, p[0], p[1]])
    return out


def world1908(grey, pins=None):
    """grey：高度圖灰階（0~255）。回傳同尺寸的新灰階。"""
    H, W = grey.shape
    cur = grey.astype(np.float32) * 520 / 255
    sea = cur <= 44
    land = ~sea
    REG = np.array(Image.open(os.path.join(HERE, 'region_map.png')).resize((W, H), Image.NEAREST))
    if pins is None: pins = load_pins()
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    # ── 雜訊（固定種子，可重現）──
    rng = np.random.default_rng(1908)
    def fbm(oct=5, base=160.0, gain=0.5):
        out = np.zeros((H, W), np.float32); amp = 1.0; tot = 0
        sc = base
        for _ in range(oct):
            g = rng.standard_normal((int(H / sc) + 3, int(W / sc) + 3)).astype(np.float32)
            z = ndimage.zoom(g, sc, order=3)[:H, :W]
            out += amp * z; tot += amp; amp *= gain; sc /= 2
        out /= tot
        return out / (out.std() + 1e-6)
    N1 = fbm(5, 180); N2 = fbm(4, 60); RIDGE = 1 - np.abs(fbm(5, 90))  # 0..~1，山脊狀

    # ── 基準：各國的低地高度 ──
    BASE = {1: 85, 2: 95, 3: 80, 4: 80, 5: 95, 6: 90, 7: 85, 8: 120, 9: 110, 10: 120, 11: 70, 12: 90, 13: 85}
    h = np.zeros((H, W), np.float32)
    for k, v in BASE.items():
        h[REG == k] = v
    h[land & (REG == 0)] = 80
    h = ndimage.gaussian_filter(h, 25)   # 國與國之間不要有台階

    feat = []   # (類別, 名字, 標字座標)

    def seg_dist(px, py, pts):
        d = np.full((H, W), 1e9, np.float32); t = np.zeros((H, W), np.float32)
        L = 0; tot = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]))
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            vx, vy = bx - ax, by - ay; l2 = vx * vx + vy * vy
            u = np.clip(((px - ax) * vx + (py - ay) * vy) / l2, 0, 1)
            dd = np.hypot(px - (ax + u * vx), py - (ay + u * vy))
            m = dd < d; d[m] = dd[m]; t[m] = (L + u * math.sqrt(l2))[m] / tot
            L += math.sqrt(l2)
        return d, t

    REGM = {}
    def regmask(regs, sig=24):
        # ⚠ 山脈用 sig=60：山脈常貼著國界走，羽化太窄會在國界上切出半邊山（一道直牆）
        if regs is None: return 1.0
        k = (tuple(regs), sig)
        if k not in REGM:
            m = np.isin(REG, regs).astype(np.float32)
            if sig > 24: m = ndimage.grey_dilation(m, size=(31, 31))   # 先往外長半個羽化寬，國內的山不被削
            REGM[k] = ndimage.gaussian_filter(m, sig)
        return REGM[k]

    AREAS, RIDGES, VALLEYS, KEEPS, HOLLOWS = [], [], [], [], []
    def ridge(name, pts, peak, width, gaps=(), kind='山脈', regs=None): RIDGES.append((name, pts, peak, width, gaps, kind, regs))
    def plateau(name, poly, level, regs, soft=30, kind='高原'): AREAS.append((name, poly, level, regs, soft, kind))
    def basin(name, poly, level, regs, soft=30, kind='平原'): AREAS.append((name, poly, level, regs, soft, kind))
    def hollow(name, poly, level, regs, soft=14, kind='谷地'): HOLLOWS.append((name, poly, level, regs, soft, kind))
    def valley(name, pts, floor, width, kind='河谷'): VALLEYS.append((name, pts, floor, width, kind))

    WX, WY = yy + 45 * N1, xx + 45 * fbm(4, 120)   # 輪廓扭曲：多邊形的邊是直線，不扭的話高原邊緣看得出一條直線
    def warp(m):
        return ndimage.map_coordinates(m, [WX, WY], order=1, mode='nearest').astype(np.float32)

    def apply_all():
        nonlocal h
        for name, poly, level, regs, soft, kind in AREAS:
            im = Image.new('L', (W, H), 0); ImageDraw.Draw(im).polygon(poly, fill=255)
            m = warp(ndimage.gaussian_filter(np.asarray(im, np.float32) / 255, soft)) * regmask(regs)
            h = h * (1 - m) + (level + 12 * N2) * m
            feat.append((kind, name, sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly)))
        for name, pts, peak, width, gaps, kind, regs in RIDGES:
            d, t = seg_dist(xx, yy, pts)
            prof = np.exp(-(d / width) ** 2) * regmask(regs, 60)
            segs = list(zip(pts, pts[1:])); tot = sum(math.hypot(q[0] - p[0], q[1] - p[1]) for p, q in segs)
            de = np.minimum(np.hypot(xx - pts[0][0], yy - pts[0][1]), np.hypot(xx - pts[-1][0], yy - pts[-1][1]))
            env = np.clip(de / (0.22 * tot), 0, 1) ** 0.6          # 兩端收尾（只看離端點多遠 → 轉角處不會有接縫）
            def at(f):
                L = f * tot
                for p, q in segs:
                    l = math.hypot(q[0] - p[0], q[1] - p[1])
                    if L <= l: return p[0] + (q[0] - p[0]) * L / l, p[1] + (q[1] - p[1]) * L / l
                    L -= l
                return pts[-1]
            for gt, gw in gaps:
                gx, gy = at(gt)
                env = env * (1 - 0.8 * np.exp(-(np.hypot(xx - gx, yy - gy) / (gw * tot)) ** 2))
            add = peak * prof * env * (0.72 + 0.28 * RIDGE) * (0.85 + 0.15 * N2)
            h = np.maximum(h, h * (1 - prof * env) + add)
            feat.append((kind, name, pts[len(pts) // 2][0], pts[len(pts) // 2][1]))
        for name, poly, level, regs, soft, kind in HOLLOWS:
            im = Image.new('L', (W, H), 0); ImageDraw.Draw(im).polygon(poly, fill=255)
            m = ndimage.gaussian_filter(np.asarray(im, np.float32) / 255, soft) * regmask(regs)
            h = h * (1 - m) + (level + 8 * N2) * m
            feat.append((kind, name, sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly) + 30))
        for name, pts, floor, width, kind in VALLEYS:
            d, t = seg_dist(xx, yy, pts)
            prof = np.exp(-(d / width) ** 2)
            h = h * (1 - prof) + np.minimum(h, floor + 6 * N2) * prof
            feat.append((kind, name, pts[len(pts) // 2][0], pts[len(pts) // 2][1] - 14))

    S_, Z_, F_ = [1], [7], [10]
    # ═════ 各國 ═════
    # 薩梅爾：北部中歐平原、中部丘陵盆地、南部阿爾卑斯（山口）、東南潘諾尼亞平原、南岸北義大利平原
    basin('中歐平原', [(720, 440), (1090, 520), (1300, 470), (1420, 520), (1380, 610), (1100, 640), (800, 640), (700, 560)], 72, [1])
    plateau('中部丘陵', [(760, 660), (1150, 650), (1380, 650), (1400, 740), (1000, 740), (760, 740)], 150, [1], kind='丘陵')
    ridge('帝國阿爾卑斯', [(720, 800), (840, 770), (960, 790), (1060, 760), (1180, 750), (1300, 770), (1420, 830), (1470, 880)], 480, 50,
          gaps=((0.30, 0.03), (0.58, 0.035)), regs=[1])
    hollow('夏爾谷地', [(1020, 780), (1120, 780), (1125, 845), (1030, 845)], 115, [1], soft=16)
    basin('潘諾尼亞平原', [(1420, 680), (1560, 650), (1660, 760), (1620, 900), (1500, 900), (1440, 800)], 66, [1])
    basin('南岸大平原（波河型）', [(880, 900), (1050, 880), (1250, 880), (1420, 930), (1360, 1000), (1150, 1010), (940, 990)], 64, [1])
    ridge('南方半島山脊', [(1500, 960), (1540, 1030), (1560, 1100)], 260, 26, regs=[1])
    valley('帝國大河（多瑙河型）', [(740, 650), (900, 640), (1005, 616), (1150, 650), (1300, 690), (1450, 760), (1560, 820)], 60, 16)
    # 法爾登
    basin('波希米亞盆地', [(1140, 330), (1270, 310), (1300, 400), (1190, 430), (1130, 400)], 115, [10])
    ridge('蘇台德山地', [(1110, 300), (1220, 262), (1330, 250), (1405, 285)], 330, 24, regs=[10, 2])
    ridge('喀爾巴阡西段', [(1405, 295), (1400, 380), (1380, 450)], 320, 22, regs=[10, 11])
    basin('法爾登南平原', [(1150, 460), (1320, 440), (1360, 500), (1140, 510)], 72, [10])
    # 馬爾維恩
    basin('馬爾維恩平原', [(1330, 360), (1720, 400), (1720, 480), (1340, 490)], 70, [11])
    basin('北方湖區', [(1450, 340), (1620, 345), (1600, 390), (1460, 385)], 58, [11], kind='湖區')
    ridge('喀爾巴阡山麓', [(1360, 505), (1500, 510), (1640, 475)], 190, 18, kind='丘陵', regs=[11])
    # 瓦爾士
    basin('北方森林湖沼', [(1150, 40), (2080, 60), (2080, 200), (1180, 220)], 62, [2], kind='湖沼')
    plateau('中部丘陵河谷', [(1250, 200), (2080, 190), (2080, 300), (1300, 310)], 130, [2], kind='丘陵')
    ridge('瓦爾士屏障山地', [(1200, 250), (1330, 320), (1480, 355), (1640, 340), (1760, 375), (1900, 330), (2040, 320)], 430, 34,
          gaps=((0.45, 0.035),), regs=[2])
    # 澤維利亞（東方泊地 (2003,590) 在北岸，山脈退到南邊）
    basin('澤維利亞北平原', [(1720, 440), (2120, 450), (2120, 560), (1760, 560)], 66, [7])
    ridge('巴爾幹山脈', [(1740, 650), (1850, 630), (1930, 660), (2010, 700), (2090, 690)], 360, 26, regs=[7])
    basin('澤維利亞東岸平原', [(2060, 560), (2137, 560), (2137, 640), (2060, 640)], 64, [7])
    # 瓦爾德尼亞
    ridge('迪納拉山地 甲', [(1460, 520), (1580, 600), (1700, 700), (1800, 800)], 330, 26, regs=[8])
    ridge('迪納拉山地 乙', [(1540, 500), (1660, 580), (1780, 660), (1860, 760)], 280, 20, regs=[8])
    basin('內陸盆地', [(1600, 640), (1700, 640), (1720, 720), (1620, 720)], 120, [8])
    # 埃爾比斯
    basin('埃爾比斯東部低地', [(600, 240), (780, 250), (780, 430), (600, 430)], 88, [5])
    basin('南部低地', [(420, 380), (650, 400), (630, 460), (420, 460)], 62, [5])
    ridge('埃爾比斯脊梁（峽灣山地）', [(460, 70), (490, 160), (505, 230), (530, 330)], 440, 58, gaps=((0.6, 0.04),), regs=[5])
    hollow('雪都高谷', [(545, 220), (610, 220), (610, 265), (545, 265)], 140, [5], soft=12)
    # 諾爾維亞
    basin('諾爾維亞森林平原', [(720, 150), (1150, 150), (1160, 500), (740, 500)], 82, [4], kind='森林')
    ridge('內陸礦山丘', [(820, 200), (920, 260), (1020, 300)], 200, 30, kind='丘陵', regs=[4])
    # 伊斯維亞
    basin('伊斯維亞北部平原', [(150, 220), (520, 200), (560, 330), (200, 380)], 72, [3])
    plateau('中央高原', [(230, 420), (420, 400), (450, 540), (280, 580), (220, 520)], 250, [3])
    ridge('東部山區', [(520, 300), (560, 400), (560, 500)], 330, 24, regs=[3])
    ridge('南方山脈（庇里牛斯型）', [(260, 640), (380, 660), (480, 640), (560, 600), (620, 560)], 400, 28)
    # 瓦勒里亞（聖索菲亞城在高原上）
    plateau('梅塞塔高原', [(520, 560), (720, 540), (740, 780), (540, 820), (500, 700)], 220, [6])
    ridge('北緣山地', [(500, 495), (620, 470), (740, 470)], 320, 22, regs=[6])
    ridge('南緣山地', [(520, 860), (640, 880), (740, 840)], 300, 20, regs=[6])
    ridge('東緣山地', [(760, 520), (765, 650), (750, 780)], 280, 18, regs=[6])
    # 羅賽爾
    plateau('羅賽爾荒原', [(100, 700), (420, 680), (540, 760), (380, 850), (120, 830)], 140, [9], kind='荒原')
    ridge('荒原丘陵', [(150, 760), (260, 730), (340, 790)], 200, 30, kind='丘陵', regs=[9])
    basin('深淵樹海', [(460, 670), (560, 670), (570, 760), (470, 760)], 95, [9], soft=18, kind='森林')
    # 阿斯佩里亞
    ridge('北方高地', [(80, 960), (180, 935), (300, 930), (380, 950)], 300, 28, regs=[13])
    plateau('中央高地', [(120, 980), (300, 980), (290, 1040), (130, 1050)], 170, [13], kind='丘陵')
    basin('東南平原', [(260, 1030), (420, 1000), (450, 1080), (280, 1100)], 70, [13])
    # 埃蘭
    basin('埃蘭中央低地', [(95, 570), (150, 570), (150, 640), (95, 640)], 75, [12])
    ridge('埃蘭外環丘陵', [(95, 530), (72, 600), (100, 665), (150, 655)], 170, 14, kind='丘陵', regs=[12])
    apply_all()

    # ── 遺蹟／特殊點：保留原本的局部起伏，只整體平移到新地形的高度 ──
    KEEP = ['卡耶爾山谷', '夏爾森林', '木雅克神殿', '無名遺蹟', '伊甸古墓', '鏡湖', '貝利薩爾遺址', '羅賽爾廢城',
            '地下古城入口', '樹海坑', 'UC_SHAFT', '地底入口', 'Alnilam', 'Alnitak', '孤舟島']
    _pins = pins
    for k, n, x, y in _pins:
        if n not in KEEP: continue
        r = 34
        m = np.exp(-((xx - x) ** 2 + (yy - y) ** 2) / (r * r)) ** 1.0
        off = float(ndimage.gaussian_filter(h, 20)[int(y), int(x)] - ndimage.gaussian_filter(cur, 20)[int(y), int(x)])
        lo = float(cur[int(y) - 25:int(y) + 26, int(x) - 25:int(x) + 26][land[int(y) - 25:int(y) + 26, int(x) - 25:int(x) + 26]].min())
        off = max(off, 50 - lo)
        h = h * (1 - m) + np.where(land, cur + off, h) * m

    # ── 細節雜訊 ＋ 海岸收低 ──
    h = h + 14 * N1 + 8 * N2
    coast = ndimage.distance_transform_edt(land)
    h = np.where(land, 46 + (h - 46) * np.clip(coast / 14, 0.25, 1), cur)
    h = np.clip(h, 46, 500)
    h[sea] = cur[sea]


    out = np.where(land, np.clip(h, 46, 500), cur) * 255 / 520
    return out.astype(np.float32)


# ══════════════════════════ 產線的最後一步 ══════════════════════════
# 產線：build_terrain.py → build_island.py → build_loneisle.py → **build_world1908.py**（地形＋海岸線＋國界＋靜水域）
# ⚠ 島（阿斯佩里亞、埃蘭、獵戶座小島、孤舟島）由前兩支疊上去，所以世界觀地形放最後。
# ⚠ 一律從「世界觀之前」的快照算（_src/terrain/preworld_*.png）→ 重跑幾次都一樣。
#   上游（前三支）重跑過，就加 --snapshot 把新成品存成快照再算。
PRE_H = os.path.join(HERE, '_src/terrain/preworld_heightmap.png')
PRE_T = os.path.join(HERE, '_src/terrain/preworld_terrain.png')
OUT_H = os.path.join(HERE, 'silvermoon_heightmap.png')
OUT_T = os.path.join(HERE, 'silvermoon_terrain.png')
SEA_GREY = 44 / 520 * 255.0
# 島上的點（不在 SETTLEMENTS／PLACES 裡）：保留形狀與局部起伏
EXTRA_KEEP = [['島', 'Alnilam', 455.8, 946.7], ['島', 'Alnitak', 507.8, 1057.6]]


def river_mask(t):
    """地表色上畫的河（同 index.html 的判定：b>r+16 && b>g+4 && 70<b<200）。"""
    r, g, b = t[:, :, 0], t[:, :, 1], t[:, :, 2]
    return (b > r + 16) & (b > g + 4) & (b > 70) & (b < 200)


def settle_rivers(h, t, land0):
    """重排後地表色上的河不一定還在谷底 —— 河床壓到附近 15 格內的最低處＋2 灰階，兩岸 6 格羽化。
    穿過新山脈的河因此成為峽谷，不會往山上爬。"""
    rv = river_mask(t) & land0
    floor = ndimage.minimum_filter(np.where(land0, h, 255), size=31) + 2.0
    floor = np.maximum(floor, SEA_GREY + 2.5)
    # ⚠ 不可以直接把河床壓下去：兩岸會變成垂直的牆，引擎把「河＋大落差」畫成瀑布方塊
    #   （第一版實測 78 處）。改成沿河挖一條寬谷：離河每 1 格最多高 1.6 灰階（約 3.3 世界單位）。
    dist = ndimage.distance_transform_edt(~rv)
    floor = ndimage.grey_dilation(np.where(rv, floor, 0), size=(3, 3))   # 河床高度往兩岸攤一格再算坡
    _, (iy, ix) = ndimage.distance_transform_edt(~rv, return_indices=True)
    bed = floor[iy, ix]
    # ⚠ 只作用在河兩側 30 格內、往外漸弱 —— 作用範圍不設限的話，河附近幾十格的山全被削成錐面（扇形條紋）。
    wgt = np.clip(1 - dist / 30.0, 0, 1) ** 1.5
    out = h * (1 - wgt) + np.minimum(h, bed + 3.0 * dist) * wgt
    out = np.where(land0, out, h)
    print('  河道落谷：河 %d px，平均下切 %.1f 灰階' % (int(rv.sum()), float((h - out)[rv].mean()) if rv.any() else 0))
    return out


def recolour(h, base, t, land0):
    """地表色跟著高度走：抬高 → 岩／雪（雪線隨緯度，同 build_terrain.py 那一段）；
    壓低 → 附近低地的顏色（快照裡低處、非河的像素往外填）。河道像素不動。"""
    rv = river_mask(t)
    t = t.copy()
    d = h - base
    wr = np.clip((d - 3) / 22.0, 0, 1) * land0 * ~rv
    yy2 = np.arange(h.shape[0], dtype=np.float32)[:, None]
    snowline = 148.0 + np.maximum(0.0, yy2 - 600.0) * 0.34
    ws = np.clip((h - snowline) / 38.0, 0, 1)
    for col, w in (((126, 120, 110), wr * (1 - ws) * 0.72), ((226, 228, 232), wr * ws * 0.82)):
        for c in range(3):
            t[:, :, c] = t[:, :, c] * (1 - w) + col[c] * w
    src = land0 & (base < 60) & ~rv
    # 由近到遠多層取色：近處找不到低地（大片舊山頭）就往更遠找，否則除以 0 → 黑色
    fill = np.zeros_like(t); got = np.zeros(h.shape, np.float32)
    for sig in (18, 60, 180):
        ws_ = ndimage.gaussian_filter(src.astype(np.float32), sig)
        f = np.stack([ndimage.gaussian_filter(t[:, :, c] * src, sig) for c in range(3)], -1) / np.maximum(ws_, 1e-6)[..., None]
        k = np.clip(ws_ / 0.02, 0, 1) * (1 - got)
        fill += f * k[..., None]; got += k
    fill /= np.maximum(got, 1e-6)[..., None]
    wl = (np.clip((-d - 8) / 30.0, 0, 1) * land0 * ~rv)[..., None]
    t = t * (1 - wl) + fill * wl
    print('  地表色：抬高換岩雪 %d px、壓低換低地色 %d px' % (int((wr > 0.5).sum()), int((wl[..., 0] > 0.5).sum())))
    return t


def keep_under_strokes(h, base):
    """Ray 手拉的地形筆畫（map_edits.json，**唯讀，一個字都不改**）存的是**絕對高度**
    （整平到 73、湖面 136…）。新地形把周圍抬高或壓低，筆畫套上去就變成坑或台
    （夏爾村那一帶實測：湖被畫成一面藍色的牆）。
    ⇒ 筆畫底下（半徑＋12 格，再羽化 16 格）維持重排前的地形，筆畫照它設計時的樣子落地。"""
    p = os.path.join(HERE, 'map_edits.json')
    if not os.path.exists(p): return h
    E = json.load(open(p, encoding='utf-8'))
    im = Image.new('L', (h.shape[1], h.shape[0]), 0); d = ImageDraw.Draw(im)
    for e in E:
        pts = e.get('pts') or []
        r = float(e.get('r', 4)) + 12
        for x, y in pts:
            d.ellipse((x - r, y - r, x + r, y + r), fill=255)
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            d.line((x0, y0, x1, y1), fill=255, width=int(2 * r))
    m = ndimage.gaussian_filter(np.asarray(im, np.float32) / 255, 8)
    m = np.clip(m * 1.6, 0, 1)
    print('  筆畫保留區：%d px（%d 筆）' % (int((m > 0.5).sum()), len(E)))
    return h * (1 - m) + base * m


def bump_terrain_v():
    p = os.path.join(HERE, 'index.html')
    s = open(p, encoding='utf-8').read()
    m = re.search(r"const TERRAIN_V\s*=\s*'\?v=(\d+)'", s)
    if not m:
        print('  ⚠ 找不到 TERRAIN_V，版本號沒跳 —— 瀏覽器會拿到舊的地形圖！'); return
    n = int(m.group(1)) + 1
    s = s[:m.start()] + ("const TERRAIN_V  = '?v=%d'" % n) + s[m.end():]
    open(p, 'w', encoding='utf-8', newline='').write(s)
    print('  TERRAIN_V → ?v=%d' % n)


def main():
    import argparse, shutil
    ap = argparse.ArgumentParser()
    ap.add_argument('--snapshot', action='store_true', help='先把現行成品存成「世界觀之前」的快照')
    a = ap.parse_args()
    if a.snapshot or not os.path.exists(PRE_H):
        shutil.copyfile(OUT_H, PRE_H); shutil.copyfile(OUT_T, PRE_T)
        print('快照：現行成品 → _src/terrain/preworld_*.png')
    base = np.asarray(Image.open(PRE_H).convert('L')).astype(np.float32)
    t = np.asarray(Image.open(PRE_T).convert('RGB')).astype(np.float32)
    t_pre = t.copy()
    land0 = base > SEA_GREY
    h = world1908(base, load_pins() + EXTRA_KEEP)
    h = triangle_relief(h, t, land0)
    h = special_terrain(h, t, land0)
    h = settle_rivers(h, t, land0)
    h = keep_under_strokes(h, base)
    # ⚠ 小島（< 5000 格的獨立陸塊：獵戶座小島、孤舟島…）一律還原 —— Ray：已釘的島連形狀都不准動。
    lab, n = ndimage.label(land0)
    sizes = ndimage.sum(np.ones_like(lab), lab, index=np.arange(1, n + 1))
    small = np.isin(lab, np.nonzero(sizes < 5000)[0] + 1)
    h = np.where(small, base, h)
    print('  小島還原：%d 塊、%d px' % (int((sizes < 5000).sum()), int(small.sum())))
    h, t, new, cut, own, lag = coast1908(h, t, land0)
    land = h > SEA_GREY
    h, t = extend_rivers_to_lip(h, t, land)
    moved = int((land != land0).sum())
    print('海岸線變動 %d px（ver -3378 起是刻意的：見 COAST_ADD／COAST_CUT）' % moved)
    base_ref = np.where(new, np.minimum(h, 45.0), base)          # 新陸地：只有真的抬高的（脊）才換岩／雪
    t = recolour(h, base_ref, t, land)
    # ⚠ Mintaka（UC_GATE）一格都不准動 —— 連整體抬高或降低都不行（Ray）。前面每一步都可能碰到它，所以最後原樣還原；
    #   外圈 15 格羽化回新地形。
    yy, xx = np.mgrid[0:h.shape[0], 0:h.shape[1]]
    for x, y, r in COAST_FROZEN:
        dd = np.hypot(xx - x, yy - y)
        wf = np.clip((r + 15 - dd) / 15.0, 0, 1)
        h = h * (1 - wf) + base * wf
        t = t * (1 - wf[..., None]) + t_pre * wf[..., None]
    t = taiga(h, t, h > SEA_GREY)
    h, t = inland_lakes(h, t, h > SEA_GREY)
    if KARST_CLOUD is not None:                                   # 雲井坑底：一層薄雲（地表色，零成本）
        ky_, kx_ = np.mgrid[0:h.shape[0], 0:h.shape[1]].astype(np.float32)
        nz = 0.5 + 0.25 * np.sin(kx_ * 0.9) * np.sin(ky_ * 0.7) + 0.25 * np.sin(kx_ * 0.37 + ky_ * 0.53)
        cw = np.stack([226 + 14 * nz, 230 + 12 * nz, 236 + 10 * nz], -1)
        a = (KARST_CLOUD * (0.78 + 0.22 * nz))[..., None]
        t = t * (1 - a) + cw * a
    write_regions(cut, own, h > SEA_GREY)
    Image.fromarray(np.clip(np.round(h), 0, 255).astype(np.uint8)).save(OUT_H)
    Image.fromarray(np.clip(t, 0, 255).astype(np.uint8)).save(OUT_T)
    bump_terrain_v()
    print('→ silvermoon_heightmap.png / silvermoon_terrain.png')



# ══════════════════════ 海岸線重塑（ver -3378，Ray：「一起改海岸線」→ 看過第二版「照這版做」）══════════════════════
# 增減陸地都是多邊形／折線（輪廓用固定種子扭曲，不要直邊）；新陸地劃給接上的那一國，被海吃掉的從原國扣掉。
# ⚠ 不准動：Mintaka（UC_GATE）半徑 40 格整塊原樣（連高度）；獵戶座兩座小島半徑 45 格維持海；已釘座標不動。
COAST_ADD = [   # (名字, 國 id, 多邊形 | ('disc', x, y, r), 扭曲倍率)
    ('瓦勒里亞半島', 6, [(585, 880), (640, 860), (720, 865), (790, 880), (830, 915), (862, 960), (845, 990), (870, 1030),
                       (830, 1060), (800, 1050), (770, 1090), (720, 1080), (690, 1100), (660, 1060), (630, 1040), (612, 1010), (596, 960), (600, 925)], 2.4),
    ('澤維利亞南半島', 7, [(2005, 635), (2040, 625), (2080, 640), (2075, 690), (2095, 700), (2095, 730), (2085, 790), (2100, 840), (2080, 885), (2092, 930),
                        (2060, 965), (2035, 940), (2015, 960), (1995, 925), (2012, 880), (1995, 840), (2008, 790), (1998, 740), (2012, 690)], 1.8),
    ('多島海', 7, ('disc', 1960, 800, 11), 1.0), ('多島海', 7, ('disc', 1948, 868, 8), 1.0), ('多島海', 7, ('disc', 1972, 935, 9), 1.0),
    ('多島海', 7, ('disc', 2050, 1005, 8), 1.0), ('多島海', 7, ('disc', 2110, 990, 7), 1.0),
    ('埃爾比斯北端小島', 5, ('disc', 560, 30, 7), 1.0), ('埃爾比斯北端小島', 5, ('disc', 612, 22, 6), 1.0), ('埃爾比斯北端小島', 5, ('disc', 672, 28, 6), 1.0),
    ('阿斯佩里亞海峽岬', 13, [(335, 972), (326, 935), (340, 905), (362, 893), (382, 903), (382, 940), (372, 972)], 1.0),
]
COAST_CUT = [   # (名字, 多邊形 | ('line', 點, 寬))
    ('殖民老港灣', [(585, 985), (603, 979), (612, 990), (610, 1008), (598, 1016), (587, 1008)]),
    ('澤維利亞半島西灣', ('line', [(1990, 860), (2030, 865), (2048, 878)], 10)),
    ('埃爾比斯峽灣', ('line', [(440, 135), (470, 142), (500, 136), (528, 150)], 6)),
    ('埃爾比斯峽灣', ('line', [(445, 182), (478, 190), (505, 204), (532, 214)], 7)),
    ('埃爾比斯峽灣', ('line', [(455, 232), (480, 236), (500, 250)], 5)),
    ('埃爾比斯峽灣', ('line', [(440, 108), (470, 112), (492, 104)], 5)),
    ('埃爾比斯北端海峽', ('line', [(588, 30), (594, 62), (604, 92)], 7)),
    ('埃爾比斯北端海峽', ('line', [(636, 38), (642, 66), (652, 90)], 6)),
    ('埃蘭西港灣', [(60, 560), (85, 565), (92, 585), (78, 600), (60, 592)]),
    ('埃蘭東港灣', [(178, 605), (158, 612), (152, 630), (166, 642), (180, 635)]),
    ('伊斯維亞大西洋灣', [(92, 425), (140, 430), (185, 452), (200, 478), (176, 492), (128, 484), (96, 470)]),
]
CLOUD_H_W = 44                                                     # 雲海高（世界單位，＝index.html 的 CLOUD_H）
COAST_FROZEN = [(402, 840, 40)]                                    # Mintaka
COAST_SEA_KEEP = [(455.8, 946.7, 45), (507.8, 1057.6, 45)]        # 獵戶座小島
# 港的靜水域（河先進一片平靜的水，船停在上面，再從崖邊溢出成瀑布）：(港, 圓心, 半徑) 或多邊形。
# 東方泊地用北邊既有的潟湖（地表色上本來就是水），這裡不必另挖。
LAGOONS = [('薇拉馮德港', ('disc', 1385, 948, 12)), ('羅賽爾廢城', ('disc', 154, 753, 12)),
           ('殖民老港', [(608, 991), (619, 987), (624, 998), (619, 1008), (607, 1005)])]   # 殖民老港的城在 (632,1000)（Ray 核准），這片水的東岸
WATER_RGB = (88, 116, 132)                                         # 同東方泊地那片既有潟湖的顏色（＝index.html 的河判定吃得到）


def _coast_fields(H, W):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rng = np.random.default_rng(7)
    def noise(sc):
        g = rng.standard_normal((int(H / sc) + 3, int(W / sc) + 3)).astype(np.float32)
        return ndimage.zoom(g, sc, order=3)[:H, :W]
    NX, NY = noise(40) * 9 + noise(12) * 3, noise(40) * 9 + noise(12) * 3
    def shape(spec, amp=1.0):
        im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
        if isinstance(spec, tuple) and spec[0] == 'disc':
            _, x, y, r = spec; d.ellipse((x - r, y - r, x + r, y + r), fill=255); amp = 0.5   # 小島不要正圓
        elif isinstance(spec, tuple) and spec[0] == 'line':
            _, pts, wd = spec; d.line(pts, fill=255, width=wd, joint='curve')
            for x, y in pts[1:-1]: d.ellipse((x - wd / 2, y - wd / 2, x + wd / 2, y + wd / 2), fill=255)
            amp = 0.35
        else:
            d.polygon(spec, fill=255)
        m = np.asarray(im, np.float32) / 255
        if amp: m = ndimage.map_coordinates(m, [yy + NY * amp, xx + NX * amp], order=1)
        return m > 0.5
    return yy, xx, noise, shape


def coast1908(h, t, land0):
    """回傳 (h, t, 新陸地遮罩, 被吃掉遮罩, {國 id: 新陸地遮罩}, 靜水域遮罩)。h 是灰階。"""
    H, W = h.shape
    yy, xx, noise, shape = _coast_fields(H, W)
    disc = lambda x, y, r: np.hypot(xx - x, yy - y) <= r
    frozen = np.zeros((H, W), bool)
    for x, y, r in COAST_FROZEN: frozen |= disc(x, y, r)
    seakeep = np.zeros((H, W), bool)
    for x, y, r in COAST_SEA_KEEP: seakeep |= disc(x, y, r)
    seakeep &= ~land0
    own = {}
    new = np.zeros((H, W), bool)
    for name, oid, spec, amp in COAST_ADD:
        m = shape(spec, amp) & ~land0 & ~seakeep & ~frozen
        own[oid] = own.get(oid, np.zeros((H, W), bool)) | m; new |= m
    cut = np.zeros((H, W), bool)
    for name, spec in COAST_CUT:
        cut |= shape(spec) & land0 & ~frozen
    land = (land0 | new) & ~cut
    # 半島圍出來的封閉小海洞（原本是海、現在四面是陸）→ 填成陸地，劃給圍住它的那一國
    sl, sn = ndimage.label(~land)
    if sn > 1:
        sz = ndimage.sum(np.ones_like(sl), sl, range(sn + 1)); sz[0] = 0
        hole = (sl > 0) & (sz[sl] < 3000) & ~land0
        if hole.any():
            for oid in own:
                near = ndimage.binary_dilation(own[oid], iterations=6)
                hh = hole & near
                own[oid] |= hh; new |= hh
            land = (land0 | new) & ~cut
            print('  封閉海洞填陸：%d px' % int(hole.sum()))
    # 新陸地的高度（世界單位）：岸邊低、往內升；澤維利亞半島一道沿中線彎曲的脊；瓦勒里亞半島接續高原
    dm = ndimage.distance_transform_edt(land)
    base = 50 + np.minimum(dm, 30) * 3.0 + noise(50) * 14 + noise(15) * 5
    sp = np.abs(xx - (2045 + 14 * np.sin((yy - 700) / 55.0) + noise(30) * 5))
    spine = 230 * np.exp(-(sp / 16) ** 2) * np.clip((yy - 690) / 40, 0, 1) * np.clip((950 - yy) / 40, 0, 1)
    base = base + spine * (dm > 6)
    plat = ndimage.gaussian_filter(shape([(640, 920), (760, 925), (820, 980), (790, 1040), (700, 1040), (650, 990)]).astype(np.float32), 14)
    base = base * (1 - plat) + np.maximum(base, 150 + noise(40) * 10) * plat
    h = h.copy()
    h[new] = np.clip(base[new], 47, 500) * 255 / 520
    h[cut] = 0
    # 新陸地的顏色：附近舊陸地的顏色往外填（多層，近的優先）
    t = t.copy()
    fill = np.zeros_like(t); got = np.zeros((H, W), np.float32)
    for sig in (10, 30, 90):
        ws_ = ndimage.gaussian_filter(land0.astype(np.float32), sig)
        f = np.stack([ndimage.gaussian_filter(t[:, :, c] * land0, sig) for c in range(3)], -1) / np.maximum(ws_, 1e-6)[..., None]
        k = np.clip(ws_ / 0.05, 0, 1) * (1 - got)
        fill += f * k[..., None]; got += k
    fill /= np.maximum(got, 1e-6)[..., None]
    # 只有模糊的底色會是一整片平的 → 疊兩層雜訊（明暗＋草地／裸土的色偏），高處偏灰岩
    nv = noise(25) * 0.06 + noise(7) * 0.03
    green = np.clip(noise(60) * 0.8, -1, 1)
    tint = np.stack([1 + nv - 0.05 * green, 1 + nv + 0.04 * green, 1 + nv - 0.06 * green], -1)
    rock = np.clip((base - 120) / 120, 0, 1)[..., None]
    fill = fill * tint * (1 - rock) + np.array([150, 146, 140], np.float32) * (1 + nv[..., None]) * rock
    t[new] = np.clip(fill[new], 0, 255)
    t[cut] = (46, 52, 58)
    # 港的靜水域：水面平（＝那一片的中位高）、塗成水色
    lag = np.zeros((H, W), bool)
    pins = {n: (x, y) for _, n, x, y in load_pins()}
    pins['殖民老港'] = (632, 1000)
    S = 255 / 520
    for port, spec in LAGOONS:
        m = shape(spec) & land
        if not m.any(): continue
        lv = float(np.median(h[m]))
        # 港要落在平的岸上（Ray：「一定有相應的靜水域」）：水面不高於城（城 −6）、
        # 水邊到城之間整成一條平緩的岸（城那一格＝水面＋8），外圈 10 格羽化回原地形。城的座標不動。
        cx, cy = pins[port]; ch = float(h[int(round(cy)), int(round(cx))])
        lv = max((CLOUD_H_W + 4) * S, min(lv, ch - 6 * S))
        ys, xs = np.nonzero(m); lx, ly = xs.mean(), ys.mean()
        vx, vy = cx - lx, cy - ly; L2 = vx * vx + vy * vy + 1e-6
        u = np.clip(((xx - lx) * vx + (yy - ly) * vy) / L2, 0, 1)
        dcap = np.hypot(xx - (lx + u * vx), yy - (ly + u * vy))
        wf = np.clip((20 - dcap) / 10, 0, 1) * land
        h = h * (1 - wf) + (lv + 8 * S) * wf
        h[m] = lv; t[m] = WATER_RGB; lag |= m
        print('  靜水域 %s：%d px，水面 %.0f（世界）' % (port, int(m.sum()), lv * 520 / 255))
    print('  海岸線：新增 %d px、被海吃掉 %d px' % (int(new.sum()), int(cut.sum())))
    return h, t, new & land, cut, own, lag


def extend_rivers_to_lip(h, t, land):
    """停在岸前 6 格內的河延伸到崖邊（比照 Mintaka：河在崖邊斷開，直接落海）。
    沿「往最近海格」的方向畫一條 2 格寬的河，河床不高於河尾。東方泊地那片大潟湖不算河。"""
    rv = river_mask(t) & land
    lab, n = ndimage.label(rv, structure=np.ones((3, 3)))
    if n == 0: return h, t
    sizes = ndimage.sum(rv, lab, range(n + 1))
    lake = lab == int(np.argmax(sizes))
    dm = ndimage.distance_transform_edt(land)
    _, (iy, ix) = ndimage.distance_transform_edt(land, return_indices=True)   # 每一格最近的海格
    tip = rv & ~lake & (sizes[lab] >= 40) & (dm <= 6) & (dm > 1.5)
    tl, tn = ndimage.label(ndimage.binary_dilation(tip, iterations=3))
    im = Image.new('L', (h.shape[1], h.shape[0]), 0); d = ImageDraw.Draw(im)
    beds = []
    for i in range(1, tn + 1):
        k = (tl == i) & tip
        ys, xs = np.nonzero(k); j = int(np.argmin(dm[k]))
        x, y = xs[j], ys[j]; sx, sy = ix[y, x], iy[y, x]
        d.line((x, y, sx, sy), fill=255, width=2); beds.append(float(h[y, x]))
    m = np.asarray(im) > 0
    m &= land
    if beds:
        hb = ndimage.grey_dilation(np.where(rv, h, 0), size=(9, 9))
        h = np.where(m, np.minimum(h, np.where(hb > 0, hb, h)), h)
        t = t.copy(); t[m] = WATER_RGB
    print('  河道延伸到崖邊：%d 條' % len(beds))
    return h, t


def write_regions(cut, own, land=None):
    """國界：新陸地劃給接上的那一國、被海吃掉的歸 0。直接改 region_map.png／json（確定性），
    同時把新陸地遮罩寫進 _src/region_edits/，build_regions.py 的 BORDER_EDITS 重跑時照套。"""
    rp = os.path.join(HERE, 'region_map.png'); jp = os.path.join(HERE, 'region_map.json')
    R = np.array(Image.open(rp)); J = json.load(open(jp, encoding='utf8'))
    w2, h2 = R.shape[1], R.shape[0]
    half = lambda m: np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize((w2, h2), Image.NEAREST)) > 127
    R0 = R.copy()
    R[half(cut)] = 0
    os.makedirs(os.path.join(HERE, '_src/region_edits'), exist_ok=True)
    for oid, m in own.items():
        hm = half(m); R[hm] = oid
        Image.fromarray((hm * 255).astype(np.uint8)).save(os.path.join(HERE, '_src/region_edits/coast1908_%d.png' % oid))
    if land is not None:   # 陸地上沒國籍的格（半解析度邊緣的縫）歸給最近的國家
        lh = half(land)
        hole = lh & (R == 0)
        if hole.any():
            _, (iy, ix) = ndimage.distance_transform_edt(R == 0, return_indices=True)
            R[hole] = R[iy[hole], ix[hole]]
    for q in J['regions'][1:]:
        q['px'] = int((R == q['id']).sum()) * 4
    Image.fromarray(R.astype(np.uint8)).save(rp)
    json.dump(J, open(jp, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('  國界：%d 格改歸屬' % int((R != R0).sum()))


# ══ 高緯樹海（ver -3386，Ray：「某些地方也可以放高緯樹海」）══
# 北方三國（瓦爾士、諾爾維亞、埃爾比斯）往北成片的針葉林帶：地表色換成深藍綠，引擎看到這個顏色就固定鋪深林貼圖
# （index.html 的 TAIGA_RGB 判定，兩邊互指；改色要兩邊一起改）。越往北越密、樹線以上與河、城、筆畫不鋪。
TAIGA = [(2, 300), (4, 290), (5, 330)]      # (國 id, 從這個 y 往北開始有)
TAIGA_RGB = (58, 78, 60)


# ══ 內陸小湖（ver -3387）══ Ray：「伊甸古墓前面放座小湖」—— 古墓嵌在東北面的崖腳，門朝西南，湖放在門前那片平地。
# 水面比岸低一階灰（≈2 世界單位）；塗水色＝引擎的河判定吃得到。
INLAND_LAKES = [('伊甸古墓前', [(703, 146), (710, 144), (716, 146), (718, 150), (714, 154), (706, 155), (701, 151)])]


def inland_lakes(h, t, land):
    H, W = h.shape
    _, _, _, shape = _coast_fields(H, W)
    for name, poly in INLAND_LAKES:
        m = shape(poly, amp=0.2) & land
        lv = max(np.floor(h[m].min()) - 1, 22)      # 22 灰＝45 世界，仍在雲海（44）之上
        h[m] = lv; t[m] = WATER_RGB
        print('  內陸小湖 %s：%d px，水面 %.0f（世界）' % (name, int(m.sum()), lv * 520 / 255))
    return h, t


# ══ 三角法則起伏（ver -3391，Ray：「地型起伏的原則參考曠野之息的三角法則」「先套最強，除了有城市村莊的地方以外都要有起伏，高山要多一點」）══
# 剖面一律是三角形（直線坡、山頂尖、有長軸、不對稱），三種尺度疊加：
#   大三角＝新增的高山（遠方就看得到的方向錨點）＋既有山脈加高
#   中三角＝丘陵，擋得住低空視線，平原上約每 36 格一座
#   小三角＝土丘岩堆，打破近景的平
# 只避開：城市與 1900 年城鎮村莊（中心平、往外羽化）、地標（小圈，保護手寫模型）；河 10 格內、崖邊 8 格內漸淡（河就成了谷）。
# Ray 的手繪筆畫由後面的 keep_under_strokes 還原，小島也照舊還原。
TRI_SEED = 1908
TRI_BIG = (150, 0.50, 26, 52, 200, 330)     # (格距, 機率, 半徑min, 半徑max, 高min, 高max)：世界單位
TRI_MED = (36, 0.85, 13, 26, 95, 230)
TRI_SML = (12, 0.60, 3, 7, 14, 40)
TRI_AMP_FROM, TRI_AMP_K = 170, 0.85         # 既有山脈：170 以上的部分 ×1.85
SETTLE_R = {'城': 26, '國都': 26, '港市': 22, '工業城': 22, '河港城': 22, '要塞城': 20, '城鎮': 16, '礦業鎮': 14, '港村': 12, '農村': 11}


# ══ 特殊地形第一批（ver -3401，Ray：「特殊地形呢? 做了嗎?」；提案見 special_terrain_proposal_v2）══
#   T1 帝國南牆＋唯一山口、T2 庇里牛斯天險、T4 鐵門峽、S1 天塹（大陸裂隙）、S3 喀斯特雲井。
#   全部只改高度圖（每幀零成本）。城、地標、聚落一律挖洞不動（同 triangle_relief 的 hole）。
SPECIAL_WALLS = [   # (折線, 稜高, 半寬, 山口 [(x,y,半徑)])
    ([(720, 800), (840, 768), (960, 790), (1005, 730), (1100, 712), (1180, 732), (1240, 758), (1300, 772), (1420, 830)], 508, 13, [(1240, 758, 14)]),
    ([(260, 640), (380, 660), (420, 655), (510, 620), (575, 590)], 500, 12, [(420, 655, 13)]),
]
SPECIAL_GORGE = [(1500, 800), (1545, 785), (1580, 768), (1640, 745)]   # T4 鐵門峽：一道橫過河的山脊，河從中間切一道窄縫穿過去
SPECIAL_RIFT = [(700, 640), (722, 700), (740, 760), (760, 830), (766, 860)]   # S1 天塹：內陸 → 南岸
SPECIAL_KARST = (1735, 705, 46)                                 # S3 喀斯特雲井：台地中心、半徑


def _poly_dist(xx, yy, pts):
    """每一格到折線的距離與沿線位置 t（0..1）。"""
    d = np.full(xx.shape, 1e9, np.float32); tt = np.zeros(xx.shape, np.float32)
    seg = [np.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1)]
    tot = sum(seg); acc = 0.0
    for i in range(len(pts) - 1):
        (ax, ay), (bx, by) = pts[i], pts[i + 1]
        vx, vy = bx - ax, by - ay; L2 = vx * vx + vy * vy
        u = np.clip(((xx - ax) * vx + (yy - ay) * vy) / L2, 0, 1)
        dd = np.hypot(xx - (ax + u * vx), yy - (ay + u * vy))
        m = dd < d; d[m] = dd[m]; tt[m] = ((acc + u * seg[i]) / tot)[m]
        acc += seg[i]
    return d, tt


KARST_CLOUD = None                                               # 雲井坑底的薄雲（0..1），special_terrain 算、存檔前塗色


def special_terrain(g, t, land):
    global KARST_CLOUD
    H, W = g.shape
    KARST_CLOUD = np.zeros((H, W), np.float32)
    S = 520 / 255
    h = g.astype(np.float32) * S
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    flat = np.zeros((H, W), np.float32)
    def hole(x, y, r):
        dd = np.hypot(xx - x, yy - y); np.maximum(flat, np.clip((r + 16 - dd) / 16.0, 0, 1), out=flat)
    for kind, n, x, y in load_pins():
        hole(x, y, 30 if kind == '城' else 12)
    sp = os.path.join(HERE, 'world_sites_1900.json')
    if os.path.exists(sp):
        for st in json.load(open(sp, encoding='utf-8'))['sites']:
            hole(st['x'], st['y'], SETTLE_R.get(st['kind'], 12))
    keep = 1 - flat
    rng = np.random.default_rng(3401)
    # 天險：連續的牆，只留指定的山口
    for pts, top, hw, gaps in SPECIAL_WALLS:
        d, tt = _poly_dist(xx, yy, pts)
        crest = top * (0.93 + 0.07 * np.sin(tt * 61.0) * np.sin(tt * 23.0 + 1.3))      # 稜線略有起伏（但不斷）
        prof = np.clip(1 - (d / hw) ** 3.5, 0, 1)                                       # 平頂、兩側陡：讀起來是牆不是丘
        for gx, gy, gr in gaps:
            gd = np.hypot(xx - gx, yy - gy)
            prof = prof * (1 - 0.62 * np.clip(1 - gd / gr, 0, 1) ** 0.8)                # V 形山口：降到四成上下
        wall = crest * prof
        cap = 170 + np.clip(d - hw * 1.1, 0, None) * 2.6                                # 牆兩側的山壓成低丘、往外慢慢回到原高：牆要比周圍高一大截才讀得出來
        h = np.where(land & (d > hw * 0.9), np.minimum(h, h * (1 - keep) + cap * keep), h)
        h = np.where(land, np.maximum(h, h + (wall - h).clip(0) * keep), h)
    # 鐵門峽：河道本身不動，兩岸 4~15 格抬成直壁
    rv = river_mask(t.astype(np.uint8) if t.dtype != np.uint8 else t)
    gd, gt = _poly_dist(xx, yy, SPECIAL_GORGE)
    rvb = (rv | (h <= 44)) & (np.hypot(xx - 1597, yy - 772) < 90)                                                # 這一段河是深水（灰階在海平面以下），river_mask 認不到
    rd = ndimage.distance_transform_edt(~rvb).astype(np.float32)
    gcx, gcy = 1597, 772                                                              # 峽谷中心（河穿過的地方）
    span = np.clip((60 - np.hypot(xx - gcx, yy - gcy)) / 20.0, 0, 1)                  # 沿河上下游各約 60 格
    wob = 0.86 + 0.14 * np.sin(xx * 0.21 + yy * 0.13) * np.sin(yy * 0.17 - xx * 0.05)
    ridge = 430 * wob * np.clip(1 - (rd - 4.0) / 28.0, 0, 1) ** 1.2 * span           # 河岸直立，往外收成山坡（V 形大峽谷）
    ridge = ridge * np.clip((rd - 2.5) / 1.5, 0, 1)                                    # 河道兩側 2.5 格之內不抬：兩壁直落
    h = np.where(land & ~rvb, np.maximum(h, h + (ridge - h).clip(0) * keep), h)
    # 天塹：一路裂到雲海（高度 0＝看得到下方的雲海），口寬 2 格 → 南岸 7 格；兩側崖緣略抬
    d, tt = _poly_dist(xx, yy, SPECIAL_RIFT)
    wr = (1.5 + 5.5 * tt) * (0.75 + 0.25 * np.sin(tt * 47.0) + 0.18 * np.sin(tt * 131.0 + 2.0))   # 裂口寬窄不一
    d = d + 1.6 * np.sin(yy * 0.31 + xx * 0.07) + 1.1 * np.sin(yy * 0.83 - xx * 0.2)                # 崖緣鋸齒
    cut = (d < wr) & land
    rim = (d >= wr) & (d < wr + 4) & land
    h = np.where(cut & (keep > 0.5), 2.0, h)
    h = np.where(rim, h + 30 * keep, h)
    # 喀斯特雲井：石灰岩台地＋幾個深到雲海以下的天坑
    kx, ky, kr = SPECIAL_KARST
    kd = np.hypot(xx - kx, yy - ky)
    plat = np.clip((kr - kd) / 12.0, 0, 1)
    h = np.where(land, h * (1 - plat * keep) + 300 * plat * keep, h)                   # 台地頂壓平
    for i in range(7):
        a = i / 7 * 2 * np.pi + rng.uniform(-0.3, 0.3); rr = kr * rng.uniform(0.25, 0.62); r = rng.uniform(3.5, 5.0)   # 平均散開，不要擠成一團
        R = r + rng.uniform(5.0, 7.0)
        sx, sy = kx + rr * np.cos(a), ky + rr * np.sin(a)
        sd = np.hypot(xx - sx, yy - sy)
        fun = 190 + 110 * np.clip((sd - r) / (R - r), 0, 1) ** 0.55                   # 漏斗：斜壁才讀得出「深」；不挖到雲海，坑底留一層薄雲（Ray）
        h = np.where((sd < R) & land, np.minimum(h, fun), h)
        np.maximum(KARST_CLOUD, np.clip((r + 1.5 - sd) / 2.5, 0, 1), out=KARST_CLOUD)
    print('  特殊地形：天險 %d 道、鐵門峽、天塹、喀斯特雲井' % len(SPECIAL_WALLS))
    return np.clip(h / S, 0, 255)


def triangle_relief(g, t, land):
    """g：灰階高度（0~255）。回傳新的灰階。"""
    H, W = g.shape
    S = 520 / 255
    h = g.astype(np.float32) * S
    rng = np.random.default_rng(TRI_SEED)
    yy, xx = np.mgrid[0:H, 0:W]
    flat = np.zeros((H, W), np.float32)                         # 1＝完全不起伏
    def hole(x, y, r):
        d = np.hypot(xx - x, yy - y)
        np.maximum(flat, np.clip((r + 16 - d) / 16.0, 0, 1), out=flat)
    for kind, n, x, y in load_pins():
        lag = n in [L[0] for L in LAGOONS]                      # 港的靜水域那一圈也不起伏（水面高度看那一片的中位數）
        hole(x, y, 45 if lag else (26 if kind == '城' else 9))
    sp = os.path.join(HERE, 'world_sites_1900.json')
    if os.path.exists(sp):
        for s in json.load(open(sp, encoding='utf-8'))['sites']:
            hole(s['x'], s['y'], SETTLE_R.get(s['kind'], 12))
    rv = river_mask(t.astype(np.uint8) if t.dtype != np.uint8 else t) & land
    keep = (1 - flat) * np.clip(ndimage.distance_transform_edt(~rv) / 10, 0, 1) * np.clip(ndimage.distance_transform_edt(land) / 8, 0, 1)
    keep = keep.astype(np.float32)
    def field(spec):
        grid, prob, r0, r1, a0, a1 = spec
        f = np.zeros((H, W), np.float32)
        for gy in range(0, H, grid):
            for gx in range(0, W, grid):
                if rng.random() > prob: continue
                cx = gx + rng.random() * grid; cy = gy + rng.random() * grid
                r = rng.uniform(r0, r1); A = rng.uniform(a0, a1); asp = rng.uniform(1, 2.4); th = rng.uniform(0, np.pi)
                sk = rng.uniform(-0.45, 0.45)                    # 不對稱：一面陡一面長坡
                if not land[int(min(cy, H - 1)), int(min(cx, W - 1))]: continue
                R = int(r * asp * 1.5) + 2
                x0, x1 = int(max(0, cx - R)), int(min(W, cx + R)); y0, y1 = int(max(0, cy - R)), int(min(H, cy + R))
                if x1 <= x0 or y1 <= y0: continue
                X, Y = np.meshgrid(np.arange(x0, x1) - cx, np.arange(y0, y1) - cy)
                u = X * np.cos(th) + Y * np.sin(th); v = -X * np.sin(th) + Y * np.cos(th)
                v = np.where(v > 0, v * (1 + sk), v * (1 - sk))
                d = np.sqrt((u / asp) ** 2 + v ** 2) / r
                np.maximum(f[y0:y1, x0:x1], np.clip(1 - d, 0, 1) ** 1.35 * A, out=f[y0:y1, x0:x1])
        return f
    bump = field(TRI_BIG) + field(TRI_MED) + field(TRI_SML)
    amp = np.clip(h - TRI_AMP_FROM, 0, None) * TRI_AMP_K
    h2 = h + (bump + amp) * keep
    hi = h2 > 440
    h2[hi] = 440 + (h2[hi] - 440) * 0.4                          # 山頂軟收，不要頂到 520 變平台
    h2 = np.minimum(h2, 510)
    h2 = np.where(land, h2, h)
    def rel(a):
        r = ndimage.maximum_filter(a, 25) - ndimage.minimum_filter(a, 25)
        return int(np.median(r[land]))
    print('  三角法則起伏：25 格起伏中位 %d → %d；300 以上的高山 %d → %d px' % (rel(h), rel(h2), int((h > 300).sum()), int((h2 > 300).sum())))
    return h2 / S


def strokes_xy():
    """map_edits.json 的筆畫點（唯讀）：[(x, y, r), …]"""
    p = os.path.join(HERE, 'map_edits.json')
    if not os.path.exists(p): return []
    out = []
    for e in json.load(open(p, encoding='utf-8')):
        r = float(e.get('r', 4))
        for x, y in (e.get('pts') or []): out.append((x, y, r))
    return out


def taiga(h, t, land):
    H, W = h.shape
    hw = h * 520 / 255
    yy, xx = np.mgrid[0:H, 0:W]
    R = np.asarray(Image.open(os.path.join(HERE, 'region_map.png')).resize((W, H), Image.NEAREST))
    rng = np.random.default_rng(31)
    def noise(sc):
        g = rng.standard_normal((int(H / sc) + 3, int(W / sc) + 3)).astype(np.float32)
        return ndimage.zoom(g, sc, order=3)[:H, :W]
    nz = noise(45) * 0.8 + noise(14) * 0.35
    excl = river_mask(t) | (hw > 250)
    npin = noise(7)
    for _, n, x, y in load_pins():                                 # 地標周圍留林間空地：半徑隨雜訊起伏，不要正圓
        excl |= np.hypot(xx - x, yy - y) < 10 + 5 * npin
    for x, y, r, *_ in strokes_xy():
        excl |= np.hypot(xx - x, yy - y) < r + 12
    m = np.zeros((H, W), bool)
    for rid, ylim in TAIGA:
        lat = np.clip((ylim - yy) / 160.0, 0, 1)                 # 0（南界）→ 1（往北 160 格）
        m |= (R == rid) & (nz + lat * 1.6 > 0.9)
    m &= land & ~excl
    m = ndimage.binary_opening(m, iterations=2)
    k = ndimage.gaussian_filter(m.astype(np.float32), 2.0)[..., None]
    tone = np.array(TAIGA_RGB, np.float32) * (1 + noise(9)[..., None] * 0.06)
    t = t * (1 - k) + tone * k
    t[m] = np.clip(tone[m], 0, 255)
    print('  高緯樹海：%d px' % int(m.sum()))
    return t


if __name__ == '__main__':
    main()
