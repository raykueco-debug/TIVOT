"""樹寄生龍平台戰 擊敗片：A.L. 剪的 treeliftC_down_all_cut → tree_dragon_lift_slim_down_v1（768×832 敵窗，對位同 treelift_strike.py）。
原片第 0 格的身體照前景地板裁（＝待機接得上）；第 15 格只留爪子在地平線下；之後整隻趴在平台上、前景地板由 fx `fgOff` 收掉。"""
from PIL import Image
import numpy as np, cv2, json, os
ROOT='../ComfyUI-master/tivot_wan/out/'; SRC=ROOT+'enemy_atk/treeliftC_down_all/frame_%03d.webp'; OUT='resources/enemy/anim/tree_dragon_lift_slim_down_v1/'
W,H,HY,S=768,832,586,0.55; K=round(1560*S); PX,PY=round((W-1254*S)/2-153*S),round(HY-945*S-220*S)
E=json.load(open(ROOT+'export/treeliftC_down_all_cut/export.json',encoding='utf8')); ks=[k for k,n in zip(E['kept_index'],E['holds']) for _ in range(n)]
fg=Image.open('resources/enemy/mon_tree_dragon_lift_slim_fg.webp').convert('RGBA'); b=fg.resize((round(fg.width*H/fg.height),H),Image.LANCZOS); x0=(b.width-W)//2
FG=np.asarray(b.crop((x0,0,x0+W,H)))[...,3].astype(float)/255
os.makedirs(OUT,exist_ok=True)
for i,k in enumerate(ks):
    o=Image.new('RGBA',(W,H)); o.alpha_composite(Image.open(SRC%k).convert('RGBA').resize((K,K),Image.LANCZOS).crop((-PX,-PY,K,K)).crop((0,0,W,H)))
    a=np.asarray(o).copy(); keep=np.ones((H,W))
    if k==0: keep=1-FG
    elif k==15: keep[HY:,225:520]=0          # 兩爪之間的脖子根在平台後面
    a[...,3]=(a[...,3]*keep).round(); u=a[...,3]*(a[...,:3].max(-1)>40); u[:HY]=0
    sh=cv2.GaussianBlur(np.roll(u,(9,7),(0,1)).astype('float32'),(0,0),7)/255*.62; sh[:HY]=0
    z=np.zeros((H,W,4),'uint8'); z[...,3]=(sh*255).round(); z=Image.fromarray(z); z.alpha_composite(Image.fromarray(a)); z.save(OUT+'frame_%02d.webp'%i,quality=84,alpha_quality=90,method=4)
json.dump(dict(frames=len(ks),fps=E['fps'],canvas=[W,H],box=[0,0,W,H],px=[W,H],loop=False),open(OUT+'anim.json','w'))
print(len(ks),'格',{k:ks.index(k) for k in (15,24,53,66,84,90)},sum(os.path.getsize(OUT+x) for x in os.listdir(OUT))//1024,'KB')
