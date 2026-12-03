# 王座徘徊者空戰一般態：Kling 片（chk 剪好的 export 資料夾）→ resources/enemy/anim/<dst> ＋ anim.json
# 對齊：Kling 原片第 0 格（定稿 A）的外框 → 遊戲裡待機 mon_dragon_v1_flight_side_idle_v1 第 0 格在 1536×1024 畫布上的外框（317,309,1229,874）。
# 用法：python dragon_air_deliver_kling.py <cut 資料夾> <原片第 0 格 webp> <輸出資料夾>
import glob, json, os, sys
from PIL import Image
cut, src0, dst = sys.argv[1], sys.argv[2], sys.argv[3]
IDLE0 = (317, 309, 1229, 874)
bb = lambda im, t=8: im.getchannel('A').point(lambda v: 255 if v > t else 0).getbbox()
k0 = bb(Image.open(src0).convert('RGBA'))
s = ((IDLE0[2]-IDLE0[0])/(k0[2]-k0[0]) + (IDLE0[3]-IDLE0[1])/(k0[3]-k0[1])) / 2
cxk, cyk = (k0[0]+k0[2])/2, (k0[1]+k0[3])/2; cxi, cyi = (IDLE0[0]+IDLE0[2])/2, (IDLE0[1]+IDLE0[3])/2
fs = sorted(glob.glob(os.path.join(cut, 'frame_*.webp'))); ims = [Image.open(f).convert('RGBA') for f in fs]
bs = [bb(im) for im in ims]; U = (min(b[0] for b in bs if b), min(b[1] for b in bs if b), max(b[2] for b in bs if b), max(b[3] for b in bs if b))
assert not os.path.exists(dst), '輸出資料夾已存在：重交請換版號（_vN+1），不覆蓋舊的'
os.makedirs(dst, exist_ok=True)
for i, im in enumerate(ims): im.crop(U).save(os.path.join(dst, f'frame_{i:02d}.webp'), 'WEBP', quality=82)
j = {'canvas': [1536, 1024], 'box': [round(cxi+(U[0]-cxk)*s), round(cyi+(U[1]-cyk)*s), round((U[2]-U[0])*s), round((U[3]-U[1])*s)],
     'frames': len(ims), 'fps': 24, 'loop': False, 'px': [U[2]-U[0], U[3]-U[1]], 'from': cut.replace('\\', '/').split('tivot_wan/')[-1],
     'note': 'Kling 第 0 格（定稿 A）的外框對齊遊戲裡的待機第 0 格（scale %.3f）' % s}
json.dump(j, open(os.path.join(dst, 'anim.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
print(os.path.basename(dst), len(ims), '格 box', j['box'])
