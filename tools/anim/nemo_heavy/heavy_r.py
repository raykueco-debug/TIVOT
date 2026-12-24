"""重裝尼莫 D／A 補 R（12-25 A.L.「da讓WAN出R 不要倒放 自己剪一版接上」）。
  kf   <片名> <輸出資料夾>             ：片子最後一格 → 待機第 0 格，兩張 KF 放在同一個生成空間（anim.json 的畫布座標），角落各點一顆 alpha 12 的點，
                                         讓 tivot_wan 的 to_green 裁出來的外框兩張一樣（TIVOT_FIT=1 ⇒ 不縮放、位置對得上）；印出 Wan 要用的寬高
  back <片名> <Wan格資料夾> <交件名>    ：R 照快剪（隔一抽一、1,1,2,1 停格，丟掉第 0 格＝片尾重複）接在片子後面，同一個畫布座標交件
"""
import glob, json, os, sys
from PIL import Image
A = 'C:/Users/User/Desktop/TIVOT/resources/enemy/anim/'
IDLE = 'man_nemo_heavy_idle_v1'

def load(name):
    j = json.load(open(A + name + '/anim.json')); fs = sorted(glob.glob(A + name + '/frame_*.webp'))
    return j, fs

def cbox(j, im):   # 這一格 alpha 外框（畫布座標）
    bx, by, bw, bh = j['box']; s = bw / j['px'][0]; b = im.getchannel('A').point(lambda v: 255 * (v > 8)).getbbox()
    return bx + b[0] * s, by + b[1] * s, bx + b[2] * s, by + b[3] * s

def region(name):
    j, fs = load(name); ji, fi = load(IDLE)
    e = Image.open(fs[-1]).convert('RGBA'); i0 = Image.open(fi[0]).convert('RGBA')
    a, b = cbox(j, e), cbox(ji, i0); x0, y0, x1, y1 = min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])
    w, h = x1 - x0, y1 - y0; x0 -= w * .08; x1 += w * .08; y0 -= h * .06; y1 += h * .06; w, h = x1 - x0, y1 - y0
    r = (w / h) ** .5; W = max(512, round(832 * r / 16) * 16); H = max(512, round(832 / r / 16) * 16)
    if w / h < W / H: nw = h * W / H; x0 -= (nw - w) / 2; w = nw
    else: nh = w * H / W; y0 -= (nh - h) / 2; h = nh
    return (j, fs, ji, fi, e, i0), (x0, y0, w, h), (W, H)

def place(j, im, U, WH):
    x0, y0, w, h = U; W, H = WH; bx, by, bw, bh = j['box']; k = W / w
    t = im.resize((max(1, round(bw * k)), max(1, round(bh * k))), Image.LANCZOS); c = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    c.alpha_composite(t, (round((bx - x0) * k), round((by - y0) * k)))
    for p in ((0, 0), (W - 1, H - 1)): c.putpixel(p, (128, 128, 128, 12))
    return c

if sys.argv[1] == 'kf':
    name, od = sys.argv[2:4]; os.makedirs(od, exist_ok=True); (j, fs, ji, fi, e, i0), U, WH = region(name)
    place(j, e, U, WH).save(f'{od}/{name}_end.png'); place(ji, i0, U, WH).save(f'{od}/{name}_idle.png')
    json.dump({'U': U, 'WH': WH}, open(f'{od}/{name}_r.json', 'w')); print(name, 'U', [round(v, 1) for v in U], 'WH', WH)
else:
    name, wd, out = sys.argv[2:5]; kd = os.path.dirname(wd.rstrip('/'))
    j, fs = load(name); R = sorted(glob.glob(wd.rstrip('/') + '/frame_*.webp'))
    meta = json.load(open(glob.glob(f'C:/Users/User/Desktop/ComfyUI-master/tivot_wan/in_nemo/r/{name}_r.json')[0])); U, (W, H) = meta['U'], meta['WH']
    stop = int(os.environ.get('RSTOP', len(R) - 1))   # 站定之後那一段幾乎不動：抽到 RSTOP 就直接跳最後一格（＝待機第 0 格）
    keep = list(range(2, min(stop, len(R) - 1) + 1, 2)); keep += [len(R) - 1] if keep[-1] != len(R) - 1 else []
    seq = []
    for n, i in enumerate(keep): seq += [R[i]] * (2 if n % 4 == 2 else 1)
    bx, by, bw, bh = j['box']; sc = bw / j['px'][0]; x0, y0, w, h = U; ox, oy = min(bx, x0), min(by, y0)
    CW = round((max(bx + bw, x0 + w) - ox) / sc) + 2; CH = round((max(by + bh, y0 + h) - oy) / sc) + 2
    frames = []
    for f in fs: c = Image.new('RGBA', (CW, CH)); c.alpha_composite(Image.open(f).convert('RGBA'), (round((bx - ox) / sc), round((by - oy) / sc))); frames.append(c)
    k = (w / W) / sc
    for f in seq:
        im = Image.open(f).convert('RGBA')
        for (cx0, cy0) in ((0, 0), (im.width - 4, im.height - 4)): im.paste((0, 0, 0, 0), (cx0, cy0, cx0 + 4, cy0 + 4))   # KF 角落那兩顆定位點
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        c = Image.new('RGBA', (CW, CH)); c.alpha_composite(im, (round((x0 - ox) / sc), round((y0 - oy) / sc))); frames.append(c)
    B = [f.getchannel('A').point(lambda v: 255 * (v > 8)).getbbox() for f in frames]
    b = (min(x[0] for x in B), min(x[1] for x in B), max(x[2] for x in B), max(x[3] for x in B)); pw, ph = b[2] - b[0], b[3] - b[1]
    d = A + out; os.makedirs(d); n = 0
    for i, f in enumerate(frames): p = f'{d}/frame_{i:02d}.webp'; f.crop(b).save(p, 'WEBP', quality=88, alpha_quality=95, method=6); n += os.path.getsize(p)
    json.dump({'canvas': [1024, 1536], 'box': [round(ox + b[0] * sc, 1), round(oy + b[1] * sc, 1), round(pw * sc, 1), round(ph * sc, 1)],
               'frames': len(frames), 'fps': j.get('fps', 24), 'loop': False, 'px': [pw, ph]}, open(d + '/anim.json', 'w'), indent=1)
    print(out, len(fs), '+R', len(seq), '=', len(frames), 'frames', n // 1024, 'KB', 'R kept', keep)
