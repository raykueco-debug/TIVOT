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

def warp(disp):
    """disp(X,Y)->(dx,dy)：輸出點 (X,Y) 的內容來自 (X-dx, Y-dy)（小位移的反向近似）。"""
    mesh = []
    c = a.cell
    for y0 in range(0, H, c):
        for x0 in range(0, W, c):
            x1, y1 = min(x0 + c, W), min(y0 + c, H)
            q = []
            for X, Y in ((x0, y0), (x0, y1), (x1, y1), (x1, y0)):
                dx, dy = disp(X, Y); q += [X - dx, Y - dy]
            mesh.append(((x0, y0, x1, y1), q))
    return base.transform((W, H), Image.MESH, mesh, Image.BICUBIC)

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

else:  # pop
    N = a.frames                      # 撐脹 + 破 + 碎片；最後補一格全空（16+1）
    POP = int(N * 0.70)               # 破的那一格
    random.seed(a.seed)
    bcy = (top + by) / 2              # 撐脹中心＝傘的中心
    for i in range(POP):
        t = i / max(1, POP - 1)
        s = 0.42 * t ** 1.6                                  # 越撐越快
        tremble = 0.012 * t * math.sin(i * 2.7)               # 快破前表皮發顫
        def disp(X, Y, s=s, tr=tremble):
            k = s + tr
            dx = (X - cx) * k / (1 + k)
            dy = (Y - bcy) * k / (1 + k)
            if Y > by: dy *= 0.6; dx *= 0.8                   # 觸手被撐開、繃直
            return dx, dy
        save(warp(disp), i)
    # 破：最後那一格撐到最大的樣子切成碎片（以撐脹中心放射的扇形，邊緣不規則），往外飛、轉、縮、淡
    def disp_max(X, Y):
        k = 0.42; dx = (X - cx) * k / (1 + k); dy = (Y - bcy) * k / (1 + k)
        if Y > by: dy *= 0.6; dx *= 0.8
        return dx, dy
    full = warp(disp_max)
    K = 11
    angs = sorted(random.uniform(0, 2 * math.pi) for _ in range(K))
    R = max(W, H)
    pieces = []
    for j in range(K):
        a0, a1 = angs[j], angs[(j + 1) % K] + (2 * math.pi if j == K - 1 else 0)
        poly = [(cx, bcy)]
        for m in range(7):
            aa = a0 + (a1 - a0) * m / 6
            rr = R * (1 if 0 < m < 6 else 1)
            jit = random.uniform(-0.08, 0.08)
            poly.append((cx + rr * math.cos(aa + jit), bcy + rr * math.sin(aa + jit)))
        mask = Image.new('L', (W, H), 0); ImageDraw.Draw(mask).polygon(poly, fill=255)
        pc = Image.new('RGBA', (W, H), (0, 0, 0, 0)); pc.paste(full, (0, 0), mask)
        am = (a0 + a1) / 2
        pieces.append((pc, math.cos(am), math.sin(am), random.uniform(-70, 70), random.uniform(0.8, 1.2)))
    rest = N - POP
    FLY = 4                           # Ray 12-12「爆炸以後要消失」：碎片 3 格內飛散淡光，之後全空
    for q in range(rest):
        t = (q + 1) / FLY
        fr = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        if t > 1: save(fr, POP + q); continue
        for pc, ux, uy, rot, sp in pieces:
            d = 0.95 * w * sp * (1 - (1 - t) ** 2)            # 一開始最快，越飛越慢
            sc = 1 - 0.35 * t
            g = pc.rotate(rot * t, center=(cx, bcy), resample=Image.BICUBIC)
            g = g.resize((max(1, int(W * sc)), max(1, int(H * sc))), Image.BICUBIC)
            al = g.getchannel('A').point(lambda v, f=max(0.0, 1 - t) ** 0.7: int(v * f)); g.putalpha(al)
            ox = int(cx - cx * sc + ux * d); oy = int(bcy - bcy * sc + uy * d + 0.10 * h * t * t)   # 碎片受重力往下掉一點
            tmp = Image.new('RGBA', (W, H), (0, 0, 0, 0)); tmp.paste(g, (ox, oy), g); fr.alpha_composite(tmp)
        save(fr, POP + q)
    save(Image.new('RGBA', (W, H), (0, 0, 0, 0)), N)          # +1：全空
    print('pop', N + 1, 'frames (pop at', POP, ')', W, 'x', H)
