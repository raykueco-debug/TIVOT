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
# 產線：build_terrain.py → build_island.py → build_loneisle.py → **build_world1908.py**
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
    land0 = base > SEA_GREY
    h = world1908(base, load_pins() + EXTRA_KEEP)
    h = settle_rivers(h, t, land0)
    h = keep_under_strokes(h, base)
    # ⚠ 小島（< 5000 格的獨立陸塊：獵戶座小島、孤舟島…）一律還原 —— Ray：已釘的島連形狀都不准動。
    lab, n = ndimage.label(land0)
    sizes = ndimage.sum(np.ones_like(lab), lab, index=np.arange(1, n + 1))
    small = np.isin(lab, np.nonzero(sizes < 5000)[0] + 1)
    h = np.where(small, base, h)
    print('  小島還原：%d 塊、%d px' % (int((sizes < 5000).sum()), int(small.sum())))
    moved = int(((h > SEA_GREY) != land0).sum())
    print('海岸線變動 %d px' % moved)
    t = recolour(h, base, t, land0)
    Image.fromarray(np.clip(np.round(h), 0, 255).astype(np.uint8)).save(OUT_H)
    Image.fromarray(np.clip(t, 0, 255).astype(np.uint8)).save(OUT_T)
    bump_terrain_v()
    print('→ silvermoon_heightmap.png / silvermoon_terrain.png')


if __name__ == '__main__':
    main()
