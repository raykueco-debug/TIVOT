"""米夏 左右閃逼近＋刺擊 → out/enemy_atk/misha_zigzag_v2：四段連播（接點重複格去掉），全格不裁，逐格分類校色往頭尾關鍵格靠。"""
from PIL import Image; import numpy as np, cv2, glob, os, shutil
from edge_check import check
import misha_abc_tone as T
def key(n):
    a=np.asarray(Image.open(f'in_misha/mishaZG_{n}.png').convert('RGB')); m=(a[...,1].astype(int)-np.maximum(a[...,0],a[...,2]))<10; return T.med(T.LAB(a),m)
N=['A','Z1','Z2','Z3','S']; K={n:key(n) for n in N}; D='out/enemy_atk/misha_zigzag_v2'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D); out=[]
for s in range(4):
    a,b=N[s],N[s+1]; F=sorted(glob.glob(f'out/enemy_atk/mishaZG_{a}_{b}{"v2" if s in (0,3) else ""}/frame_*.webp')); print(a,b,len(F),'起始格',len(out))
    for i,f in enumerate(F):
        if s and not i: continue
        p=np.asarray(Image.open(f).convert('RGBA')).copy(); l=T.LAB(p); m=p[...,3]>240; t=i/(len(F)-1)
        for _ in range(2):
            w=T.W(l); mm=T.med(l,m); sh=sum(w[n][...,None]*np.clip(K[a][n]*(1-t)+K[b][n]*t-mm[n],-9,9)*.7 for n in w if np.isfinite(mm[n]).all()); l=(l+cv2.GaussianBlur(sh.astype('float32'),(0,0),1)).astype('float32')
        gr=np.clip((-l[...,1]-2)/5,0,1)*np.clip((l[...,2]+1)/4,0,1); l[...,1]+=gr*(1-l[...,1])*.85; l[...,2]*=1-.4*gr
        p[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round(); p[...,:3][p[...,3]==0]=0; im=Image.fromarray(p); im.save(f'{D}/frame_{len(out):03d}.webp',quality=93,method=4); out.append(im)
check(D); o=Image.new('RGB',(8*250,5*225),(60,110,90))
for j,im in enumerate(out[:40]): q=im.resize((250,225),Image.LANCZOS); o.paste(q,(j%8*250,j//8*225),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/zg2.png'); print('total',len(out))
