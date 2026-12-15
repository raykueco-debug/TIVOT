"""樹寄生龍平台戰出場片：第一隻爪攀定後龍停 1 秒、碎石照樣落完（12-15 A.L.）。
v2（去黑底、59 格）→ v3。第 6 格左爪落地、第 18 格右爪落地（v2 編號）。
M＝地板＋左爪那一塊：停格期間 M 照原片 8～17 格跑（碎石落完），身體押在第 7 格；之後 M 固定在第 17 格（石頭已落地）。"""
import json, os, shutil, sys
import numpy as np
from PIL import Image
S='resources/enemy/anim/tree_dragon_lift_entry_v2/'; D='resources/enemy/anim/tree_dragon_lift_entry_v3/'
if len(sys.argv)>1: S=sys.argv[1]
os.makedirs(D, exist_ok=True)
L=lambda i: np.asarray(Image.open(S+'frame_%02d.webp'%i).convert('RGBA'))
f=[L(i) for i in range(59)]; H,W=f[0].shape[:2]; hy=585
M=np.zeros((H,W),bool); M[hy:]=1; M[524:hy,:275]=1; M[400:505,:135]=1
still=f[17].copy(); still[hy:,:60]=f[0][hy:,:60]; still[400:hy,:60]=f[0][400:hy,:60]
def comp(body, m): o=body.copy(); o[M]=m[M]; return o
out=list(range(8)); holds=[1]*8; new={}
def add(img): new[len(out)]=img; out.append(None); holds.append(1)
for k in range(8,17): add(comp(f[7], f[k]))
add(comp(f[7], still)); holds[-1]=24-11          # 6、7 兩格＋9 格碎石＋這一格 13 拍＝24 拍＝1 秒
for k in range(8,18): add(comp(f[k], still))
base=len(out)-18
for i in range(18,59): out.append(i); holds.append(1)
for n,i in enumerate(out):
    dst=D+'frame_%02d.webp'%n
    if i is None: Image.fromarray(new[n]).save(dst, quality=88, alpha_quality=90, method=6)
    else: shutil.copyfile(S+'frame_%02d.webp'%i, dst)
json.dump({'frames':len(out),'fps':24,'holds':holds,'from':'v2 ＋ 第一隻爪停 1 秒（tools/anim/tree_lift_entry.py）'}, open(D+'anim.json','w',encoding='utf8'), ensure_ascii=False)
print(len(out),'右爪落地',18+base,'張嘴停格',36+base, '左爪落地到續播', sum(holds[6:18]),'拍')
