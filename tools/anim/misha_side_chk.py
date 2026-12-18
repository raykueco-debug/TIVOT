"""米夏側閃 → chk：out/enemy_atk/misha_side_{L,R}：AB＋BC 連播（接點重複格去掉），全格不裁；逐格分類校色往頭尾關鍵格靠（同 misha_abc_chk）。"""
from PIL import Image; import numpy as np, cv2, glob, os, shutil
from edge_check import check
import misha_abc_tone as T
def key(n):
    a=np.asarray(Image.open(f'in_misha/mishaSD_{n}.png').convert('RGB')); m=(a[...,1].astype(int)-np.maximum(a[...,0],a[...,2]))<10; return T.med(T.LAB(a),m)
K={n:key(n) for n in ('A','LB','RB')}; S='C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/'
for d in 'LR':
    D=f'out/enemy_atk/misha_side_{d}'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D); out=[]
    for seg,(x,ka,kb) in enumerate(((f'mishaSD_A_A{d}',K['A'],K[d+'B']),(f'mishaSD_{d}B_{d}C',K[d+'B'],K[d+'B']))):
        F=sorted(glob.glob(f'out/enemy_atk/{x}/frame_*.webp')); print(x,len(F))
        for i,f in enumerate(F):
            if seg and not i: continue
            p=np.asarray(Image.open(f).convert('RGBA')).copy(); l=T.LAB(p); m=p[...,3]>240; t=i/(len(F)-1)
            if m.sum()>8000:
                for _ in range(2):
                    w=T.W(l); mm=T.med(l,m); sh=sum(w[n][...,None]*np.clip(ka[n]*(1-t)+kb[n]*t-mm[n],-9,9)*.7 for n in w if np.isfinite(mm[n]).all() and np.isfinite(ka[n]).all()); l=(l+cv2.GaussianBlur(sh.astype('float32'),(0,0),1)).astype('float32')
            gr=np.clip((-l[...,1]-2)/5,0,1)*np.clip((l[...,2]+1)/4,0,1); l[...,1]+=gr*(1-l[...,1])*.85; l[...,2]*=1-.4*gr
            p[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round(); p[...,:3][p[...,3]==0]=0; im=Image.fromarray(p); im.save(f'{D}/frame_{len(out):03d}.webp',quality=93,method=4); out.append(im)
    check(D); o=Image.new('RGB',(6*336,6*208),(60,110,90))
    for j,im in enumerate(out[:36]): q=im.resize((336,208),Image.LANCZOS); o.paste(q,(j%6*336,j//6*208),q)
    o.save(S+f's{d}.png'); print(d,len(out),out[0].size)
