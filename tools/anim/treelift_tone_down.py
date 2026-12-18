"""樹寄生龍各段接起來＋校色（12-15 A.L.「中間有變色的調整一下」）→ treeliftC_all（出場，不含待機）、treeliftC_idle_fix（待機）
① 每格整體的明度與色偏拉回定稿關鍵格 ② 偏紫／偏桃紅的像素，顏色換成關鍵格同明度的石色（苔綠、爪牙不動）"""
from PIL import Image
import numpy as np, cv2, glob, os, shutil, sys
B='out/enemy_atk/treeliftC_'
L=lambda a:cv2.cvtColor((a[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB)
A=lambda f:np.asarray(Image.open(f).convert('RGBA'))
segs=['empty_c1','climb1_c2','climb2_c3','idle_AB_roar','roar_BA_roar','idle_idleloop']
fs=lambda s:sorted(glob.glob(B+s+'/frame_*.webp'))
ref=A(fs('idle_idleloop')[0]); rl=L(ref); rm=ref[...,3]>220
bins=np.clip(rl[...,0][rm]//4,0,24).astype(int); cnt=np.bincount(bins,minlength=25)
lut=np.stack([np.bincount(bins,rl[...,c][rm],25)/np.maximum(cnt,1) for c in (1,2)],1)
for k in range(25):
    if cnt[k]<60: j=min((j for j in range(25) if cnt[j]>=60),key=lambda j:abs(j-k)); lut[k]=lut[j]
mag=lambda l:l[...,1]-l[...,2]*0.9
T=np.percentile(mag(rl)[rm],97); print('ref mag p50/97',np.percentile(mag(rl)[rm],50),T, 'mean',[rl[...,c][rm].mean() for c in range(3)])
refmean=np.array([rl[...,c][rm].mean() for c in range(3)])
def fix(f,n):
    a=A(f).copy(); m=a[...,3]>200
    if m.sum()<400: return Image.fromarray(a),(0,0)
    l=L(a); d=refmean-[l[...,c][m].mean() for c in range(3)]; before=float((mag(l)[m]>T+3).mean())
    l[...,1]+=d[1]; l[...,2]+=d[2]; l[...,0]+=np.clip(d[0]*0.6,-8,8)
    w=np.clip((mag(l)-T)/5,0,1); w=cv2.GaussianBlur(w,(0,0),1.5)[...,None]
    g=np.clip(l[...,0]/4-0.5,0,23.999); i=g.astype(int); t=(g-i)[...,None]; tgt=lut[i]*(1-t)+lut[i+1]*t
    l[...,1:]=l[...,1:]*(1-w)+tgt*w
    a[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round()
    return Image.fromarray(a),(before,float((mag(L(a))[m]>T+3).mean()))
def out(name,files):
    D=B+name; os.makedirs(D,exist_ok=True)
    for x in glob.glob(D+'/frame_*.webp'): os.remove(x)
    s=[]
    for n,f in enumerate(files):
        im,r=fix(f,n); im.save(D+'/frame_%03d.webp'%n,quality=92,method=4); s.append(r)
    print(name,len(files),'偏紫比例 前/後',[f'{n}:{a:.2f}/{b:.2f}' for n,(a,b) in enumerate(s) if a>.06][:40])

# 擊敗：①趴下 49 ＋ ②滑落 32 ＋ ③只剩爪子→沉下去 9 ＋ 空畫面 2（12-15 A.L.「三個接起來」）。嘴裡先壓黑再校色；③ 只有爪子，色調對到 ② 最後一格的爪子
from treelift_mouth import mouth
D=B+'down_all'; os.makedirs(D,exist_ok=True)
for x in glob.glob(D+'/frame_*.webp'): os.remove(x)
TMP='out/_tmp_down.png'; res=[]
for s,st in (('idle_AB_down',0),('down1_BC_down2',1)):
    for k,f in enumerate(fs(s)):
        if k<st: continue
        mouth(Image.open(f).convert('RGBA'),s,k).save(TMP); res.append(np.asarray(fix(TMP,0)[0]))
# 明度接平：每格整體明度的跳動
def Lm(a): m=a[...,3]>200; return float(L(a)[...,0][m].mean())
v=[Lm(a) for a in res]; print('明度',[round(x,1) for x in v]); print('跳最大',sorted([(round(abs(v[i+1]-v[i]),2),i) for i in range(len(v)-1)])[-4:])
de=[A(f) for f in fs('down3_DE_slip')]; last=res[-1]; m=(de[0][...,3]>220)&(last[...,3]>220); tl=L(last); l0=L(de[0]); d=[tl[...,c][m].mean()-l0[...,c][m].mean() for c in range(3)]; print('爪子色差',d)
sc=tl[...,0][m].std()/l0[...,0][m].std(); mu=l0[...,0][m].mean()
for a in de:
    a=a.copy(); l=L(a); l[...,0]=(l[...,0]-mu)*np.clip(sc,.8,1.1)+mu+d[0]; l[...,1]+=d[1]; l[...,2]+=d[2]
    w=np.clip((mag(l)-T)/5,0,1); w=cv2.GaussianBlur(w,(0,0),1.5)[...,None]; g=np.clip(l[...,0]/4-.5,0,23.999); i=g.astype(int); t=(g-i)[...,None]; tgt=lut[i]*(1-t)+lut[i+1]*t
    l[...,1:]=l[...,1:]*(1-w)+tgt*w; a[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round(); res.append(a)
res+=[np.zeros_like(res[0])]*2
for n,a in enumerate(res): Image.fromarray(a).save(D+'/frame_%03d.webp'%n,quality=92,method=4)
print(len(res)); ks=[0,6,12,16,20,26,36,48,52,56,60,64,70,76,80,81,83,85,86,87,88,89,90,91]
o=Image.new('RGBA',(8*300,3*330),(40,60,70,255))
for j,k in enumerate(ks): o.alpha_composite(Image.open(D+'/frame_%03d.webp'%k).convert('RGBA').resize((300,300)),(j%8*300,j//8*330))
o.convert('RGB').save(sys.argv[1])
