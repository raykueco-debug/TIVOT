# 網格變形動畫（12-12，Ray：「檢討網格動畫與工具建置」）
# 不經 Wan：把一張真 alpha 的立繪切成細網格，逐格算變形（PIL Image.transform MESH），出 frame_NN.webp。
# 適合「動作規律、不需要長出新東西」的動作：水母收縮推進、觸手拖曳、氣球撐脹後破掉。
#
# 用法：python tools/anim/mesh_anim.py <模式> <圖> <輸出資料夾> [--bell 0.45] [--frames 16]
#   模式 jelly ：水母待機（loop）。傘收縮（橫縮直伸）→ 身體往上竄 → 放鬆下沉；觸手由根到梢延遲跟隨、尾端拖曳。
#   模式 pop   ：氣球爆（不 loop）。前段整隻撐脹、表皮發顫，破的那一格本體裂成碎片往外飛、縮小淡出；最後一格全空。
#   --bell  傘與觸手的分界（圖高的比例，傘在上）。
import argparse, math, os, random
from PIL import Image, ImageDraw

ap = argparse.ArgumentParser()
ap.add_argument('mode', choices=['jelly', 'pop'])
ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--bell', type=float, default=0.45)
ap.add_argument('--frames', type=int, default=16)
ap.add_argument('--pad', type=float, default=0.30)
ap.add_argument('--cell', type=int, default=8)
ap.add_argument('--seed', type=int, default=7)
a = ap.parse_args()

src = Image.open(a.src).convert('RGBA')
w, h = src.size
P = int(max(w, h) * a.pad)
W, H = w + 2 * P, h + 2 * P
base = Image.new('RGBA', (W, H), (0, 0, 0, 0)); base.paste(src, (P, P))
cx = P + w / 2                       # 身體中軸
by = P + h * a.bell                  # 傘／觸手分界
top = P                              # 傘頂
os.makedirs(a.out, exist_ok=True)
for f in os.listdir(a.out):
    if f.startswith('frame_') and f.endswith('.webp'): os.remove(os.path.join(a.out, f))

def warp(disp, img=None):
    """disp(X,Y)->(dx,dy)：輸出點 (X,Y) 的內容來自 (X-dx, Y-dy)（小位移的反向近似）。img 不給＝原圖。"""
    mesh = []
    c = a.cell
    for y0 in range(0, H, c):
        for x0 in range(0, W, c):
            x1, y1 = min(x0 + c, W), min(y0 + c, H)
            q = []
            for X, Y in ((x0, y0), (x0, y1), (x1, y1), (x1, y0)):
                dx, dy = disp(X, Y); q += [X - dx, Y - dy]
            mesh.append(((x0, y0, x1, y1), q))
    return (img or base).transform((W, H), Image.MESH, mesh, Image.BICUBIC)

def save(im, i):
    im.save(os.path.join(a.out, f'frame_{i:02d}.webp'), 'WEBP', quality=90, alpha_quality=95, method=6)

def smooth(v): return v * v * (3 - 2 * v)

if a.mode == 'jelly':
    N = a.frames
    def pulse(p):                     # 收縮快（前 35%）、放鬆慢；0=放鬆 1=收縮到底
        p %= 1.0
        return smooth(p / 0.35) if p < 0.35 else 1 - smooth((p - 0.35) / 0.65)
    def lift(p):                      # 身體高度：收縮時往上竄、放鬆時慢慢沉回（loop 首尾相接）
        return -0.10 * h * (0.5 - 0.5 * math.cos(2 * math.pi * ((p - 0.12) % 1.0)))
    for i in range(N):
        p = i / N
        c = pulse(p)
        def disp(X, Y):
            u = (X - cx) / (w / 2)                            # -1..1 橫向
            if Y <= by:                                      # 傘：橫縮直伸，以傘底中心為錨
                v = (Y - top) / max(1, by - top)              # 0 傘頂 .. 1 傘緣
                sx = -0.20 * c * (0.4 + 0.6 * v)              # 傘緣收得多、傘頂收得少
                dx = (X - cx) * sx
                dy = -(by - Y) * 0.12 * c                     # 傘頂往上頂（變高）
                return dx, dy + lift(p)
            v = min(1.0, (Y - by) / max(1, P + h - by))        # 0 觸手根 .. 1 梢
            lag = 0.22 * v                                    # 越往梢越晚跟上
            cl = pulse(p - lag)
            dx = (X - cx) * (-0.10 * cl) * (1 - 0.5 * v)       # 根部跟著傘一起收
            dx += 0.07 * w * v * v * math.sin(2 * math.pi * (p - lag * 1.6))   # 梢部隨水流擺
            dy = lift(p - lag)                                # 觸手晚一步跟上身體＝竄上時拖在後面、沉下時被頂起
            return dx, dy
        save(warp(disp), i)
    print('jelly', N, 'frames', W, 'x', H)

else:  # pop —— 氣球脹破（12-12 Ray：「碎片太硬」「不夠柔軟 要有脹破的感覺」）
    # 撐脹（最後幾格一處薄弱點鼓出來）→ 薄弱點破口 → 表皮像橡膠膜一樣從破口往反方向急縮、擠成皺邊
    # → 剩下的皺皮與觸手洩氣、軟垂下墜、淡光 → 全空。不切碎片：表皮從頭到尾是連續的一張膜。
    N = a.frames
    POP = int(N * 0.58)               # 破的那一格（24 格＝第 13 格）
    RET = max(2, int(N * 0.17))       # 膜急縮的格數（24 格＝4 格）
    SAG = max(2, int(N * 0.13))       # 洩氣垂落淡光的格數（24 格＝3 格），之後全空
    random.seed(a.seed)
    bcy = (top + by) / 2
    KMAX = 0.42
    Ow = (cx + 0.10 * w, top + 0.02 * h)                  # 薄弱點（原圖座標：傘頂偏右）
    def inflate(k, bump=0.0):
        def d(X, Y):
            dx = (X - cx) * k / (1 + k); dy = (Y - bcy) * k / (1 + k)
            if Y > by: dy *= 0.6; dx *= 0.8                   # 觸手被撐開、繃直
            if bump:                                          # 薄弱點鼓起：沿撐脹方向多推一把，越近越多
                ox, oy = Ow[0] + (Ow[0] - cx) * k, Ow[1] + (Ow[1] - bcy) * k
                g = math.exp(-((X - ox) ** 2 + (Y - oy) ** 2) / (2 * (0.16 * w) ** 2))
                vx, vy = Ow[0] - cx, Ow[1] - bcy; L = math.hypot(vx, vy) or 1
                dx += bump * 0.16 * w * g * vx / L; dy += bump * 0.16 * w * g * vy / L
            return dx, dy
        return d
    for i in range(POP):
        t = i / max(1, POP - 1)
        k = KMAX * t ** 1.6 + 0.014 * t * t * math.sin(i * 2.7)   # 越撐越快，快破時表皮發顫
        bump = max(0.0, (t - 0.65) / 0.35) ** 1.5                  # 最後三成：薄弱點越鼓越大
        save(warp(inflate(k, bump)), i)
    full = warp(inflate(KMAX, 1.0))
    split = by + (by - bcy) * KMAX                         # 撐大後的傘緣：以下是觸手
    def part(y0, y1):
        g = full.copy(); m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).rectangle([0, y0, W, y1], fill=255)
        g.putalpha(Image.composite(g.getchannel('A'), Image.new('L', (W, H), 0), m)); return g
    skin, tent = part(0, split), part(split, H)
    O = (Ow[0] + (Ow[0] - cx) * KMAX + 0.04 * w, Ow[1] + (Ow[1] - bcy) * KMAX - 0.03 * h)   # 破口＝鼓起的頂點
    sb = skin.getchannel('A').getbbox()
    R = max(math.hypot(x - O[0], y - O[1]) for x in (sb[0], sb[2]) for y in (sb[1], sb[3])) * 1.02
    ph = [random.uniform(0, 6.28) for _ in range(3)]
    def warpf(f, img):                                     # 直接給「輸出點 → 取樣點」
        mesh = []; c = a.cell
        for y0 in range(0, H, c):
            for x0 in range(0, W, c):
                x1, y1 = min(x0 + c, W), min(y0 + c, H); q = []
                for X, Y in ((x0, y0), (x0, y1), (x1, y1), (x1, y0)): q += list(f(X, Y))
                mesh.append(((x0, y0, x1, y1), q))
        return img.transform((W, H), Image.MESH, mesh, Image.BICUBIC)
    def jag(th, t):                                        # 破口邊緣不是正圓：撕裂的鋸齒
        return 1 + 0.07 * math.sin(7 * th + ph[0]) + 0.04 * math.sin(13 * th + ph[1]) * (0.5 + t)
    # 每個方向上膜從哪裡開始、到哪裡結束（從破口放射出去量）：膜只在自己的範圍裡往遠端擠，不會拉出整圈細線
    NA = 360; SA = skin.getchannel('A'); prof = []
    for j in range(NA):
        th = 2 * math.pi * j / NA; c_, s_ = math.cos(th), math.sin(th); lo = hi = None; dd = 0.0
        while dd < R:
            x, y = int(O[0] + dd * c_), int(O[1] + dd * s_)
            if 0 <= x < W and 0 <= y < H and SA.getpixel((x, y)) > 40:
                if lo is None: lo = dd
                hi = dd
            dd += 2
        prof.append((lo, hi))
    Z = (1.0, 1.0)                                         # 保證透明的取樣點（留邊的左上角）
    def retract(rf, t):
        """膜從破口往外急縮：輸出 [rf, R] 這一圈要裝下原本 [0, R] 的膜 → 越靠破口邊越擠（皺邊）。"""
        band = 0.10 * R
        def f(X, Y):
            dx, dy = X - O[0], Y - O[1]; d = math.hypot(dx, dy); th = math.atan2(dy, dx)
            lo, hi = prof[int(round((th % (2 * math.pi)) / (2 * math.pi) * NA)) % NA]
            if lo is None or d > hi: return Z
            r = max(lo, rf * jag(th, t))                   # 這個方向的破口邊緣
            if d <= r or r >= hi: return Z                 # 破口裡、或這個方向的膜已經縮光
            u = min(1.0, (d - r) / max(1.0, hi - r))
            sd = lo + (hi - lo) * u ** 0.55                # 這一段膜 [lo,hi] 擠進 [r,hi]，越靠破口越擠（皺邊）
            wr = math.exp(-(d - r) / band) * min(1.0, rf / (0.2 * R))
            th2 = th + 0.08 * wr * math.sin(11 * th + ph[2] + 9 * t)          # 皺邊的褶
            sd += 0.04 * R * wr * math.sin(17 * th + ph[1])
            return (O[0] + sd * math.cos(th2), O[1] + sd * math.sin(th2))
        g = warpf(f, skin)
        m = Image.new('L', (W, H), 255)                    # 把破口內清乾淨（網格跨邊界會拖出殘影）
        ImageDraw.Draw(m).polygon([(O[0] + rf * jag(2 * math.pi * j / 180, t) * math.cos(2 * math.pi * j / 180),
                                    O[1] + rf * jag(2 * math.pi * j / 180, t) * math.sin(2 * math.pi * j / 180)) for j in range(180)], fill=0)
        g.putalpha(Image.composite(g.getchannel('A'), Image.new('L', (W, H), 0), m)); return g
    tb = tent.getchannel('A').getbbox()
    def tent_at(jolt, sag):                                # 觸手：破的那一下往上一抽，之後洩氣軟垂
        def d(X, Y):
            v = max(0.0, (Y - tb[1]) / max(1, tb[3] - tb[1]))
            return (0.05 * w * v * v * math.sin(3 * v + 5 * sag + ph[0]) * sag,
                    -0.06 * h * jolt * (1 - v) + 0.10 * h * sag * v * v)
        return warp(d, tent)
    def shift(img, dy, f=1.0):
        out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); out.paste(img, (0, int(dy)), img)
        if f < 1: out.putalpha(out.getchannel('A').point(lambda v: int(v * f)))
        return out
    RF_END = 0.97 * max(hi for lo, hi in prof if hi)   # 縮到只剩最遠那一圈皺皮
    for q in range(N - POP):
        fr = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        if q < RET:                                        # 急縮：一開始最快（橡膠彈回）
            t = (q + 1) / RET; e = 1 - (1 - t) ** 2.2
            fr.alpha_composite(retract(RF_END * e, t))
            fr.alpha_composite(tent_at(math.sin(math.pi * t) * 1.0, 0.0))
        elif q < RET + SAG:                                # 洩氣：皺皮與觸手一起往下垂、淡光
            t = (q - RET + 1) / SAG
            al = max(0.0, 1 - t) ** 0.8
            fr.alpha_composite(shift(retract(RF_END, 1.0 + t), 0.18 * h * t * t, al))
            fr.alpha_composite(shift(tent_at(0.0, t), 0.22 * h * t * t, al))
        save(fr, POP + q)
    print('pop', N, 'frames (pop at', POP, ', retract', RET, ', sag', SAG, ')', W, 'x', H)
