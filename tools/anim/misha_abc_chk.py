"""米夏攻擊 A→B→C → out/enemy_atk/misha_abc_{AB,BC,full}：每格整個人的平均色往頭尾關鍵格內插校正，全格不裁；full＝兩段連播（接點重複格去掉）。"""
from PIL import Image; import numpy as np, cv2, glob, os, shutil
from edge_check import check
import misha_abc_tone as T
L=lambda a:cv2.cvtColor((a[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB)
st=lambda a:L(a)[a[...,3]>220].mean(0); full=[]; fr=[]
for nm,d in (('AB','mishaABC_A_AB'),('BC','mishaABC_Br_BC')):
    f=sorted(glob.glob(f'out/enemy_atk/{d}/frame_*.webp')); D=f'out/enemy_atk/misha_abc_{nm}'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D); v=[]
    a,b=[st(np.asarray(Image.open(f'in_misha/mishaABC_{k}.png').convert('RGBA'))[4:-4]) for k in nm]
    ka,kb=[(lambda q:T.med(T.LAB(q),q[...,3]>240))(np.asarray(Image.open(f'in_misha/mishaABC_{k}.png').convert('RGBA'))[4:-4]) for k in nm]
    for i,x in enumerate(f):
        p=np.asarray(Image.open(x).convert('RGBA')).copy(); t=i/(len(f)-1); e=a*(1-t)+b*t-st(p); v.append(e.round(1).tolist()); l=L(p)
        m=p[...,3]>240
        for _ in range(2):   # 白布／膚／金／深藍／皮革各自往頭尾關鍵格的中位色靠（短片段 Wan 會把金色燒成橘、頭髮推藍）
            w=T.W(l); mm=T.med(l,m); sh=sum(w[n][...,None]*np.clip(ka[n]*(1-t)+kb[n]*t-mm[n],-9,9)*.7 for n in w if np.isfinite(mm[n]).all()); l=(l+cv2.GaussianBlur(sh.astype('float32'),(0,0),1)).astype('float32')
        # 快動作格的紫邊／綠邊（去綠幕的溢色）：紫＝a 高 b 低、綠＝a 負 b 正 → 收回接近灰
        pu=np.clip((l[...,1]-l[...,2]-15)/10,0,1)*(l[...,2]<-3); gr=np.clip((-l[...,1]-2)/5,0,1)*np.clip((l[...,2]+1)/4,0,1)
        l[...,1]+=pu*(4-l[...,1])*.85+gr*(1-l[...,1])*.85; l[...,2]+=pu*(-4-l[...,2])*.85+gr*(0-l[...,2])*.4
        p[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round(); p[...,:3][p[...,3]==0]=0; im=Image.fromarray(p); q=Image.new('RGBA',(1280,1008)); q.paste(im,(160 if nm=='AB' else 0,0)); im=q; im.save(f'{D}/frame_{i:03d}.webp',quality=93,method=4)
        if i or nm=='AB': full.append(f'{D}/frame_{i:03d}.webp'); fr.append(im)
    print(nm,len(f),im.size,'校正量',v[::4]); check(D)
D='out/enemy_atk/misha_abc_full'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D)
for i,x in enumerate(full): shutil.copy(x,f'{D}/frame_{i:03d}.webp')
for n,(s,e) in enumerate(((0,25),(25,49))):
    o=Image.new('RGB',(5*380,5*300),(60,110,90))
    for j,im in enumerate(fr[s:e]): q=im.resize((380,300),Image.LANCZOS); o.paste(q,(j%5*380,j//5*300),q)
    o.save(f'C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/f{n}.png')
print('full',len(full))
