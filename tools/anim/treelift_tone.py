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
out('all',[x for i,s in enumerate(segs[:5]) for x in fs(s)[1 if i else 0:]])
out('idle_fix',fs('idle_idleloop'))
ks=[3,5,7,9,12,14,16,18,20,24,30,40, 50,52,54,56,58,60,62,64,66,70,80,96, 100,106,112,118,124,128,135,145,160,165,172,192]
o=Image.new('RGBA',(12*200,6*200),(40,60,70,255)); src=[x for i,s in enumerate(segs[:5]) for x in fs(s)[1 if i else 0:]]
for j,k in enumerate(ks):
    for r,f in ((0,src[k]),(1,B+'all/frame_%03d.webp'%k)): o.alpha_composite(Image.open(f).convert('RGBA').resize((200,200)),(j%12*200,(j//12*2+r)*200))
o.convert('RGB').save(sys.argv[1])
