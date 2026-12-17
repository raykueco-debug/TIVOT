"""米夏 單手踏出劈落（A／點錯）副理剪法（12-17 A.L.「單手劈也讓副理改一下」）：蓄力舉刀停一拍 → 劈 → 壓低停住 → 收回站定停一拍。
來源＝海螺全格 enemy_atk/misha_abc_hailuo_v1；幾何、補色同 misha_D_deliver.py。交件 man_misha_chop1h_v1（seq＝拍），攤平一份進 chk：enemy_atk/misha_chop1h_soft。"""
from PIL import Image
import numpy as np, cv2, json, os
T='C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/enemy_atk/'; d=T+'misha_abc_hailuo_v1/'; O='resources/enemy/anim/man_misha_chop1h_v1/'; C=T+'misha_chop1h_soft/'
BT=[10,12,18,22,22,25,26,29,31,32,34,36,38,38,80,82,84,88,96,96]; HIT=29   # 避開 14/16/72～78（刀被畫面上緣切）、27/68～71（摳壞）
S=1515/511; OX,OY=512.5-431.5*S,8-178*S
L=lambda a:cv2.cvtColor((a[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB)
def st(p): a=np.asarray(Image.open(p).convert('RGBA')); return L(a)[a[...,3]>220].mean(0)
D=np.clip(st('resources/enemy/anim/man_misha_idle_v1/frame_00.webp')-st(d+'frame_000.webp'),-6,6)
X,Y=np.meshgrid(np.arange(768),np.arange(768)); edge=np.clip(np.minimum(np.minimum(X,767-X),Y)/28,0,1)
ix=sorted(set(BT)); F={}
for f in ix:
    a=np.asarray(Image.open(f'{d}frame_{f:03d}.webp').convert('RGBA')).copy(); l=L(a); hi=np.clip((l[...,0]-72)/14,0,1)
    if 26<=f<=32: l[...,1:]*=(1-.7*hi)[...,None]   # 刀光偏紫 → 銀白
    l=l+D*(1-.5*hi)[...,None]; a[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round()
    a[...,3]=(a[...,3]*edge).round(); a[...,:3][a[...,3]==0]=0
    n,lb,sx,_=cv2.connectedComponentsWithStats((a[...,3]>30).astype('uint8'))   # 34 格刀尖旁的碎光
    if f>=34:
        for j in range(1,n):
            if sx[j][4]<400: a[lb==j]=0
    F[f]=Image.fromarray(a)
os.makedirs(O,exist_ok=True); os.makedirs(C,exist_ok=True); R=[]
for i,f in enumerate(ix): b=F[f].getchannel('A').point(lambda v:255*(v>4)).getbbox(); R.append([b[0],b[1],b[2]-b[0],b[3]-b[1]]); F[f].crop(b).save(f'{O}frame_{i:02d}.webp',quality=90,method=6)
json.dump({'canvas':[1024,1536],'box':[round(OX,1),round(OY,1),round(768*S,1),round(768*S,1)],'frames':len(ix),'fps':24,'loop':False,'px':[768,768],'rects':R,'seq':[ix.index(f) for f in BT]},open(O+'anim.json','w'))
for i,f in enumerate(BT): F[f].save(f'{C}frame_{i:03d}.webp',quality=93)
print(len(ix),'格',len(BT),'拍 打到＝第',BT.index(HIT),'拍')
o=Image.new('RGB',(10*230,2*230),(62,66,80))
for i,f in enumerate(BT): q=F[f].resize((230,230)); o.paste(q,(i%10*230,i//10*230),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/h1.png')
