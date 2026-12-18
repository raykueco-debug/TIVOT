"""米夏雙手格擋 → out/enemy_atk/misha_guard2h_{out,hold,ret,full}：每格整個人的平均色差往頭尾兩張輸入圖內插校正，全格不裁；full＝三段連播（接點重複格去掉）。"""
from PIL import Image
import numpy as np, cv2, glob, os, shutil
from edge_check import check
L=lambda a:cv2.cvtColor((a[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB)
def st(a): m=a[...,3]>220; return L(a)[m].mean(0)
def src(k): a=np.asarray(Image.open(f'in_misha/mishaP_{k}.png').convert('RGBA').resize((960,997),Image.LANCZOS)).copy(); a[:4]=0; a[-4:]=0; return a
def boot(a):   # Wan 靴子偏紫 → 壓回深褐（只動下半身的深色）
    a=a.copy(); y0=640; z=slice(y0,None); l=L(a)[z]; m=((l[...,0]<55)&(a[z][...,3]>0)&(l[...,2]<3)&(np.arange(a.shape[1])[None]>120)&(np.arange(a.shape[1])[None]<640)).astype('float32')
    w=cv2.GaussianBlur(m,(0,0),2)*m*np.clip(np.arange(l.shape[0])[:,None]/60,0,1); l[...,1]+=(4-l[...,1])*w; l[...,2]+=(4-l[...,2])*w
    a[z][...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round(); return a
I,G=st(src('idle')),st(src('G')); full=[]; o=Image.new('RGB',(9*200,5*210),(60,110,90)); n=0
for nm,d,a,b in (('out','mishaP_idle_outG',I,G),('hold','mishaP_G_hold',G,G),('ret','mishaP_G_ret',G,I)):
    f=sorted(glob.glob(f'out/enemy_atk/{d}/frame_*.webp')); D=f'out/enemy_atk/misha_guard2h_{nm}'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D); v=[]
    for i,x in enumerate(f):
        p=np.asarray(Image.open(x).convert('RGBA')).copy(); t=i/(len(f)-1); e=a*(1-t)+b*t-st(p); v.append(round(float(e[0]),1)); l=L(p)+np.clip(e,-7,7)
        p[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round(); p=boot(p); p[...,:3][p[...,3]==0]=0; im=Image.fromarray(p); im.save(f'{D}/frame_{i:03d}.webp',quality=93,method=4)
        if i or nm=='out': full.append(f'{D}/frame_{i:03d}.webp')
        q=im.copy(); q.thumbnail((202,210)); o.paste(q,(n%9*200,n//9*210),q); n+=1
    print(nm,len(f),'明度差',v); check(D)
D='out/enemy_atk/misha_guard2h_full'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D)
for i,x in enumerate(full): shutil.copy(x,f'{D}/frame_{i:03d}.webp')
print('full',len(full)); o.save(r'C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/f.png')
