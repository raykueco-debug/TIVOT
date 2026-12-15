# 待機剪片（animechk 輸出）→ 交件：同一格不重複存，停格寫進 anim.json 的 seq（第幾拍播第幾格）；保留 Wan 原生解析度，不放大。
# 用法：python deliver_idle_seq.py <立繪.webp> <export/xxx_cut> <交件資料夾> <TIVOT_FIT>
import glob, json, os, sys
from PIL import Image
src_img, cut, dst, FIT = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4])
J = json.load(open(os.path.join(cut, 'export.json'), encoding='utf-8'))
L = sorted(glob.glob(os.path.join(cut, 'frame_*.webp')), key=lambda p: int(os.path.basename(p)[6:-5]))
H = J['holds']; assert len(L) == sum(H), (len(L), sum(H))
uniq, seq, files = {}, [], []
p = 0
for k, h in zip(J['kept_index'], H):
    if k not in uniq: uniq[k] = len(files); files.append(L[p])
    seq += [uniq[k]] * h; p += h
im = [Image.open(f).convert('RGBA') for f in files]; W, Hh = im[0].size
src = Image.open(src_img).convert('RGBA'); th = lambda a: a.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
bb = th(src); w, h = bb[2] - bb[0], bb[3] - bb[1]; s = min(W * FIT / w, Hh * FIT / h)
ox, oy = (W - round(w * s)) // 2, round((Hh - round(h * s)) * 0.5)
bs = [th(i) for i in im]; B = (min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs))
print('碰邊' if B[0] == 0 or B[1] == 0 or B[2] == W or B[3] == Hh else '沒碰邊', B, (W, Hh))
os.makedirs(dst, exist_ok=True); tot = 0
for j, i in enumerate(im):
    q = os.path.join(dst, f'frame_{j:02d}.webp'); i.crop(B).save(q, 'WEBP', quality=88, alpha_quality=92, method=6); tot += os.path.getsize(q)
box = [round(bb[0] + (B[0] - ox) / s, 1), round(bb[1] + (B[1] - oy) / s, 1), round((B[2] - B[0]) / s, 1), round((B[3] - B[1]) / s, 1)]
json.dump({'canvas': list(src.size), 'box': box, 'frames': len(im), 'fps': J['fps'], 'loop': True, 'px': [B[2] - B[0], B[3] - B[1]], 'seq': seq},
          open(os.path.join(dst, 'anim.json'), 'w'), indent=None)
print(len(im), '張圖', len(seq), '拍', round(len(seq) / J['fps'], 2), '秒', tot // 1024, 'KB', '解碼約', round(len(im) * (B[2] - B[0]) * (B[3] - B[1]) * 4 / 1048576), 'MB（停格重複存會是', round(len(seq) * (B[2] - B[0]) * (B[3] - B[1]) * 4 / 1048576), 'MB）')
