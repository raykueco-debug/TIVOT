"""地下古城長捲軸：本機調色（不花 GPT 額度）

兩件事一起做，都在 Lab 色彩空間、以「逐欄的區域平均」（沿 x 方向高斯，首尾循環）為準：
  1. 消漂移：每一欄的亮度／偏色／飽和度，先拉回整條的平均值 → GPT 一段一段接、越接越濃的漂移消掉
  2. 統一：整條的平均值再往共同的中性目標收斂（保留一部分各間自己的個性）
目標值取自 GPT 出的色調基準圖（base/base_N.png：2 3 4 9）。

用法：py tools/strip_grade.py 9 2 8          → strip<n>/graded.png、preview_graded.jpg
      py tools/strip_grade.py 9 --layers      → 另外把同一套轉換套到 layers/*.png → layers_graded/
"""
import argparse, os, numpy as np, cv2

ROOT = os.path.join(os.path.dirname(__file__), '..', 'resources', 'background', '_undercity_skybattle')
ap = argparse.ArgumentParser()
ap.add_argument('rooms', nargs='+', type=int)
ap.add_argument('--sigma', type=float, default=1000)   # 區域平均的高斯寬度（px）
ap.add_argument('--keep', type=float, default=0.35)    # 保留多少各間自己的偏色／飽和（0＝全部統一）
ap.add_argument('--tL', type=float, default=57)        # 目標亮度
ap.add_argument('--tsd', type=float, default=14)       # 目標亮度標準差（對比）
ap.add_argument('--ta', type=float, default=-2)        # 目標 a（綠−紅）
ap.add_argument('--tb', type=float, default=9)         # 目標 b（藍−黃）
ap.add_argument('--tC', type=float, default=12)        # 目標彩度
ap.add_argument('--layers', action='store_true')
args = ap.parse_args()


def smooth(v):  # 沿 x 的高斯平均，首尾循環（捲軸是無縫循環）
    W = len(v); P = min(W, int(args.sigma * 3))
    e = np.concatenate([v[-P:], v, v[:P]]).astype(np.float32)[None, :]
    return cv2.GaussianBlur(e, (0, 0), sigmaX=args.sigma, borderType=cv2.BORDER_REFLECT)[0, P:P + W]


def params(lab):
    L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    mL, ma, mb = smooth(L.mean(0)), smooth(a.mean(0)), smooth(b.mean(0))
    sd = np.sqrt(np.maximum(smooth(((L - L.mean(0)) ** 2).mean(0)), 1))
    C = smooth(np.hypot(a, b).mean(0))
    G = dict(L=L.mean(), a=a.mean(), b=b.mean(), C=np.hypot(a, b).mean(), sd=L.std())
    k = args.keep
    tL = args.tL + (G['L'] - args.tL) * 0.3
    ta = args.ta + (G['a'] - args.ta) * k
    tb = args.tb + (G['b'] - args.tb) * k
    tC = args.tC + (G['C'] - args.tC) * k
    return dict(mL=mL, ma=ma, mb=mb, sd=sd, C=C, tL=tL, ta=ta, tb=tb, tC=tC)


def apply(lab, p):
    L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    gs = np.clip(args.tsd / p['sd'], 0.8, 1.35)
    L2 = (L - p['mL']) * gs + p['tL']
    # 先把該欄偏色移走，再按彩度比例縮放，最後加回目標偏色
    a0, b0 = a - p['ma'], b - p['mb']
    Cdev = np.maximum(p['C'], 1)   # 原本的區域彩度（含偏色）
    kC = np.clip(p['tC'] / Cdev, 0.3, 1.1)
    a2 = a0 * kC + p['ta']; b2 = b0 * kC + p['tb']
    return np.dstack([np.clip(L2, 0, 100), a2, b2])


def to_lab(bgr): return cv2.cvtColor(bgr.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)
def to_bgr(lab): return np.clip(cv2.cvtColor(lab.astype(np.float32), cv2.COLOR_LAB2BGR) * 255 + 0.5, 0, 255).astype(np.uint8)


for n in args.rooms:
    d = os.path.join(ROOT, f'strip{n}')
    bgr = cv2.imread(os.path.join(d, 'strip.png'))
    lab = to_lab(bgr); p = params(lab)
    out = to_bgr(apply(lab, p))
    cv2.imwrite(os.path.join(d, 'graded.png'), out)
    H, W = out.shape[:2]
    cv2.imwrite(os.path.join(d, 'preview_graded.jpg'), cv2.resize(out, (W // 4, H // 4), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 85])
    o = to_lab(out)
    seg = [o[:, i * W // 8:(i + 1) * W // 8] for i in range(8)]
    print(f'{n}: 目標 L={p["tL"]:.0f} a={p["ta"]:.1f} b={p["tb"]:.1f} C={p["tC"]:.1f} | 調後逐段 b=' +
          str([round(float(s[..., 2].mean())) for s in seg]) + ' C=' + str([round(float(np.hypot(s[..., 1], s[..., 2]).mean())) for s in seg]))
    if args.layers and os.path.isdir(os.path.join(d, 'layers')):
        ld = os.path.join(d, 'layers'); od = os.path.join(d, 'layers_graded'); os.makedirs(od, exist_ok=True)
        for f in sorted(os.listdir(ld)):
            im = cv2.imread(os.path.join(ld, f), cv2.IMREAD_UNCHANGED)
            if im is None or im.shape[1] != W: print('  略過', f); continue
            rgb = im[..., :3]; g = to_bgr(apply(to_lab(rgb), p))
            cv2.imwrite(os.path.join(od, f), np.dstack([g, im[..., 3]]) if im.shape[2] == 4 else g)
        print('  layers →', od)
