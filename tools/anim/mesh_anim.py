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

else:  # pop —— 氣球破（12-12 Ray：「碎片太硬 要像氣球一樣破掉 給他24格」）
    # 撐脹 → 從傘頂一個破口撕開 → 表皮像橡膠一樣往回彈縮、捲曲、軟軟地垂落 → 淡光 → 全空
    N = a.frames
    POP = int(N * 0.58)               # 破的那一格（24 格＝第 13 格）
    SHRED = max(3, int(N * 0.25))     # 破皮回縮、垂落的格數（24 格＝6 格），之後全空
    random.seed(a.seed)
    bcy = (top + by) / 2
    KMAX = 0.42
    def inflate(k):
        def d(X, Y):
            dx = (X - cx) * k / (1 + k); dy = (Y - bcy) * k / (1 + k)
            if Y > by: dy *= 0.6; dx *= 0.8                   # 觸手被撐開、繃直
            return dx, dy
        return d
    for i in range(POP):
        t = i / max(1, POP - 1)
        k = KMAX * t ** 1.6 + 0.014 * t * t * math.sin(i * 2.7)   # 越撐越快，快破時表皮發顫
        save(warp(inflate(k)), i)
    full = warp(inflate(KMAX))
    # 破口在傘頂偏一側；表皮從破口放射撕成幾條，邊緣是抖動的撕痕（不是直線）
    O = (cx + random.uniform(-0.12, 0.12) * w, top - 0.05 * h)
    split = by + (by - bcy) * KMAX                         # 撐大後的傘緣：以下是觸手
    K = 7
    angs = sorted(random.uniform(0.15 * math.pi, 0.85 * math.pi) for _ in range(K - 1))
    edges = [0.0] + angs + [math.pi]                       # 從破口往下放射（0..π＝右→左的下半圓）
    R = max(W, H) * 1.5
    def ray(aa):                                           # 一條抖動的撕痕
        pts = []
        for m in range(1, 25):
            r = R * m / 24
            jit = random.uniform(-0.05, 0.05) * (1 - m / 30)
            pts.append((O[0] + r * math.cos(aa + jit), O[1] + r * math.sin(aa + jit)))
        return pts
    rays = [ray(e) for e in edges]
    rays[0] = [(O[0] + R, O[1] - R * 0.2)] + rays[0]; rays[-1] = rays[-1] + [(O[0] - R, O[1] - R * 0.2)]
    skin = full.copy(); m2 = Image.new('L', (W, H), 0); ImageDraw.Draw(m2).rectangle([0, 0, W, split], fill=255)
    skin.putalpha(Image.composite(skin.getchannel('A'), Image.new('L', (W, H), 0), m2))
    tent = full.copy(); m3 = Image.new('L', (W, H), 0); ImageDraw.Draw(m3).rectangle([0, split, W, H], fill=255)
    tent.putalpha(Image.composite(tent.getchannel('A'), Image.new('L', (W, H), 0), m3))
    pieces = []
    for j in range(K):
        poly = [O] + rays[j] + list(reversed(rays[j + 1]))
        mask = Image.new('L', (W, H), 0); ImageDraw.Draw(mask).polygon(poly, fill=255)
        pc = Image.new('RGBA', (W, H), (0, 0, 0, 0)); pc.paste(skin, (0, 0), mask)
        bb = pc.getchannel('A').getbbox()
        if not bb: continue
        C = ((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2)
        ux, uy = C[0] - O[0], C[1] - O[1]; L = math.hypot(ux, uy) or 1
        pieces.append((pc, C, ux / L, uy / L, random.uniform(0, 6.28), random.uniform(-40, 40)))
    tb = tent.getchannel('A').getbbox()
    def place(img, C, sc, tx, ty, rot):
        g = img.rotate(rot, center=C, resample=Image.BICUBIC) if rot else img
        if sc != 1:
            g = g.resize((max(1, int(W * sc)), max(1, int(H * sc))), Image.BICUBIC)
        ox, oy = int(C[0] - C[0] * sc + tx), int(C[1] - C[1] * sc + ty)
        tmp = Image.new('RGBA', (W, H), (0, 0, 0, 0)); tmp.paste(g, (ox, oy), g); return tmp
    def fade(img, f):
        img.putalpha(img.getchannel('A').point(lambda v: int(v * f))); return img
    for q in range(N - POP):
        fr = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        if q >= SHRED: save(fr, POP + q); continue
        t = (q + 1) / SHRED
        e = 1 - (1 - t) ** 3                               # 橡膠回彈：一開始最快
        al = 1.0 if t <= 0.5 else max(0.0, 1 - (t - 0.5) / 0.5)
        for pc, C, ux, uy, ph, rot in pieces:
            A = 0.05 * w * e                                # 捲曲／抖動：表皮是軟的
            def wob(X, Y, ph=ph, A=A, t=t):
                return A * math.sin(Y / (0.09 * h) + ph + 5 * t), 0.6 * A * math.cos(X / (0.09 * w) + ph + 5 * t)
            g = warp(wob, pc)
            g = place(g, C, 1 - 0.72 * e, ux * 0.22 * w * e, uy * 0.22 * w * e + 0.30 * h * t * t, rot * e)
            fr.alpha_composite(fade(g, al))
        if tb:                                             # 觸手：失去支撐，軟垂下墜
            Ct = ((tb[0] + tb[2]) / 2, tb[1])
            def sway(X, Y, t=t):
                v = max(0.0, (Y - tb[1]) / max(1, tb[3] - tb[1]))
                return 0.06 * w * v * math.sin(3 * v + 6 * t) * t, 0
            g = warp(sway, tent)
            g = place(g, Ct, 1 - 0.30 * e, 0, 0.40 * h * t * t, 0)
            fr.alpha_composite(fade(g, al))
        save(fr, POP + q)
    print('pop', N, 'frames (pop at', POP, ', shreds', SHRED, ')', W, 'x', H)
