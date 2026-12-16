"""米夏劈落七支交件（12-16 A.L. 剪的 misha_mix_*_cut）→ resources/enemy/anim/man_misha_guard_<n>_v1/。
來源畫布 1200×1200 ＝立繪座標 (-625,-586) 起 2250×2250；裁到每支自己的外框、補色對齊遊戲待機、縮到 0.4（待機格是 0.32）。"""
from PIL import Image
import numpy as np, cv2, glob, json, os
SRC='C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/export/'; S=2250/1200; K=.4; D=np.array([3.7,0,-1.5],'float32')
CUT=[('A2s','1_A2s_cut'),('B2w','3_B2wide_cut'),('A3','5_A3_cut'),('B3','8_B3_cut'),('A3s','5_A3_cut12'),('B1','7_B1_cut'),('A2f','1_Af2_cut')]
for n,c in CUT:
    d=f'{SRC}misha_mix_{c}/'; e=json.load(open(d+'export.json')); F=[Image.open(f).convert('RGBA') for f in sorted(glob.glob(d+'frame_*.webp'))]; assert len(F)==len(e['kept_index']) and set(e['holds'])=={1}
    b=[f.getchannel('A').point(lambda v:255*(v>16)).getbbox() for f in F]; x0,y0,x1,y1=min(q[0] for q in b)-3,min(q[1] for q in b)-3,max(q[2] for q in b)+3,max(q[3] for q in b)+3; x0,y0,x1,y1=max(0,x0),max(0,y0),min(1200,x1),min(1200,y1)
    box=[round(x0*S-625,1),round(y0*S-586,1),round((x1-x0)*S,1),round((y1-y0)*S,1)]; px=[round(box[2]*K),round(box[3]*K)]; o=f'resources/enemy/anim/man_misha_guard_{n}_v1/'; os.makedirs(o,exist_ok=True)
    for i,f in enumerate(F):
        a=np.asarray(f.crop((x0,y0,x1,y1))).copy(); l=cv2.cvtColor((a[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB)+D
        a[...,:3]=(np.clip(cv2.cvtColor(l,cv2.COLOR_LAB2RGB),0,1)*255).round(); a[...,:3][a[...,3]==0]=0
        p=Image.fromarray(a).convert('RGBa').resize(px,Image.LANCZOS).convert('RGBA'); p.save(f'{o}frame_{i:02d}.webp',quality=90,method=6)
    json.dump({'canvas':[1024,1536],'box':box,'frames':len(F),'fps':e['fps'],'loop':False,'px':px},open(o+'anim.json','w')); print(n,len(F),box,px)
