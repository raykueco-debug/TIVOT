"""米夏雙手硬擋交件（12-16 A.L. 剪的 misha_guard2h_full_cut，停格展開）→ resources/enemy/anim/man_misha_guard_heavy_v1/。
來源 960×997 ＝立繪座標 (-300,-265) 起 1800×1869；補色對齊遊戲待機，縮到 0.4（同劈落七支）。"""
from PIL import Image
import numpy as np, cv2, glob, json, os
T='C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/'; d=T+'export/misha_guard2h_full_cut/'; S=1800/960; K=.4; o='resources/enemy/anim/man_misha_guard_heavy_v1/'
L=lambda a:cv2.cvtColor((a[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB)
def st(p): a=np.asarray(Image.open(p).convert('RGBA')); return L(a)[a[...,3]>220].mean(0)
D=st('resources/enemy/anim/man_misha_idle_v1/frame_00.webp')-st(T+'enemy_atk/misha_guard2h_out/frame_000.webp'); print('補色',D.round(1))
e=json.load(open(d+'export.json')); F=[Image.open(f).convert('RGBA') for f in sorted(glob.glob(d+'frame_*.webp'))]; assert len(F)==sum(e['holds'])
b=[f.getchannel('A').point(lambda v:255*(v>16)).getbbox() for f in F]; x0,y0,x1,y1=min(q[0] for q in b)-3,min(q[1] for q in b)-3,max(q[2] for q in b)+3,max(q[3] for q in b)+3
box=[round(x0*S-300,1),round(y0*S-265,1),round((x1-x0)*S,1),round((y1-y0)*S,1)]; px=[round(box[2]*K),round(box[3]*K)]; os.makedirs(o,exist_ok=True)
for i,f in enumerate(F):
    a=np.asarray(f).copy(); l=L(a); m=((l[...,0]<55)&(l[...,1]>6)&(np.arange(a.shape[0])[:,None]>640)&(a[...,3]>0)).astype('float32'); w=cv2.GaussianBlur(m,(0,0),2)*m   # 靴子偏紅 → 深褐
    l[...,1]+=(5-l[...,1])*w; l[...,2]+=(4-l[...,2])*w; l+=D; a[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round(); a[...,:3][a[...,3]==0]=0
    Image.fromarray(a).crop((x0,y0,x1,y1)).convert('RGBa').resize(px,Image.LANCZOS).convert('RGBA').save(f'{o}frame_{i:02d}.webp',quality=90,method=6)
json.dump({'canvas':[1024,1536],'box':box,'frames':len(F),'fps':e['fps'],'loop':False,'px':px},open(o+'anim.json','w')); print(len(F),box,px)
