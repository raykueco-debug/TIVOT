"""米夏 左右閃刺擊 v4 接片：misha_flash_v2＝六段全格不裁＋GPT 過渡幀；misha_flash_v2_fast＝照節奏預覽抽格的快版。都裁成遊戲敵窗。"""
from PIL import Image; import numpy as np, cv2, glob, os, shutil
import misha_abc_tone as T
W,H=1344,832; p=500; foot=650; BOX=tuple(map(round,(W/2-1.425*p/2,foot-.811*1.54*p,W/2+1.425*p/2,foot+.189*1.54*p)))
def green(n):
    g=np.asarray(Image.open(f'in_misha/mishaFL_{n}.png').convert('RGB')).astype('float32'); al=1-np.clip((g[...,1]-np.maximum(g[...,0],g[...,2]))/255,0,1); al=np.where(al<.03,0,np.where(al>.97,1,al)); c=((g-(1-al[...,None])*np.array([0,255,0]))/np.maximum(al[...,None],.04)).clip(0,255); c[...,1]=np.minimum(c[...,1],(c[...,0]+c[...,2])/2+np.where(al>.97,9,0)); return Image.fromarray(np.dstack([c*(al[...,None]>0),al*255]).round().astype('uint8'))
def med(im): a=np.asarray(im); return T.med(T.LAB(a),a[...,3]>240)
def seg(a,b):
    F=sorted(glob.glob(f'out/enemy_atk/mishaFL_{a}_{b}/frame_*.webp')); ka,kb=med(green(a)),med(green(b)); r=[]
    for i,f in enumerate(F):
        q=np.asarray(Image.open(f).convert('RGBA')).copy(); l=T.LAB(q); m=q[...,3]>240; t=i/(len(F)-1)
        if m.sum()>6000:
            for _ in range(2):
                w=T.W(l); mm=T.med(l,m); sh=0
                for n in w:
                    k=ka[n]*(1-t)+kb[n]*t
                    if np.isfinite(mm[n]).all() and np.isfinite(k).all(): sh=sh+w[n][...,None]*np.clip(k-mm[n],-9,9)*.7
                if not np.isscalar(sh): l=(l+cv2.GaussianBlur(sh.astype('float32'),(0,0),1)).astype('float32')
        gr=np.clip((-l[...,1]-2)/5,0,1)*np.clip((l[...,2]+1)/4,0,1); l[...,1]+=gr*(1-l[...,1])*.85; l[...,2]*=1-.4*gr
        q[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round(); q[...,:3][q[...,3]==0]=0; r.append(Image.fromarray(q))
    print(a,b,len(r)); return r
S1,S2,S3,S4,S5,S6=seg('A','M0'),seg('L1','L1e'),seg('R2','R2e'),seg('L3','L3e'),seg('M3','S'),seg('S','S'); g={k:green(k) for k in ('M0','M1','M1b','M2','M2b','M3')}

DEG=10
def rot(im,deg,px,py=560):   # 往左閃＝往左下斜（deg>0），往右閃＝往右下斜（deg<0）；預乘後轉，邊緣不發黑
    a=np.asarray(im).astype('float32')/255; a=a.copy(); al=a[...,3]; half=(al<.94)&(al>0); lab=cv2.cvtColor(a[...,:3],cv2.COLOR_RGB2LAB); lab[...,1]=np.where(half,np.maximum(lab[...,1],0),lab[...,1]); lab[...,2]=np.where(half,lab[...,2]*.5,lab[...,2]); a[...,:3]=cv2.cvtColor(lab,cv2.COLOR_LAB2RGB).clip(0,1)
    a[...,:3]*=a[...,3:]; b=cv2.warpAffine(a,cv2.getRotationMatrix2D((px,py),deg,1),(W,H),flags=cv2.INTER_CUBIC,borderValue=(0,0,0,0)).clip(0,1); b[...,:3]=np.where(b[...,3:]>.002,b[...,:3]/np.maximum(b[...,3:],.002),0).clip(0,1); return Image.fromarray((b*255).round().astype('uint8'))
c=W/2
S1=[x if i<8 else rot(x,DEG*(i-7)/5,c) for i,x in enumerate(S1)]; S2=[rot(x,DEG,c-210) for x in S2]; S3=[rot(x,-DEG,c+210) for x in S3]; S4=[rot(x,DEG,c-200) for x in S4]
S5=[rot(S5[0],-DEG,c),rot(S5[1],-DEG*.6,c),rot(S5[2],-DEG*.3,c)]+S5[3:]
for k,d in (('M0',1),('M1',-1),('M1b',-1),('M2',1),('M2b',1),('M3',-1)): g[k]=rot(g[k],d*DEG,c)
full=S1+S2+[g['M1'],g['M1b']]+S3+[g['M2'],g['M2b']]+S4+[g['M3']]+S5+S6[1:]
fast=S1[::2][:5]+[g['M0']]+S2[::4][:3]+[g['M1'],g['M1b']]+S3[::4][:3]+[g['M2'],g['M2b']]+S4[::4][:3]+[g['M3']]+[S5[2],S5[3],S5[5],S5[8]]+S6[1:]
for n,v in (('misha_flash_v2',full),('misha_flash_v2_fast',fast)):
    D=f'out/enemy_atk/{n}'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D)
    for i,x in enumerate(v): x.crop(BOX).save(f'{D}/frame_{i:03d}.webp',quality=93,method=4)
    o=Image.new('RGB',(12*165,-(-len(v)//12)*180),(70,74,88))
    for j,x in enumerate(v): q=x.crop(BOX).resize((165,178),Image.LANCZOS); o.paste(q,(j%12*165,j//12*180),q)
    o.save(f'C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/{n}.png'); print(n,len(v))
