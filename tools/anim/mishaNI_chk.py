"""夢魘米夏 A 接片：用 Wan 原始輸出（不過 deflicker，它會把貼臉那段照起始格染色），兩端各對齊自己的關鍵格、中間線性內插。全格不裁 → out/enemy_atk/misha_ni_A。"""
import glob, os, shutil, cv2, numpy as np
from PIL import Image, ImageDraw
W,H=832,896; lab=lambda a:cv2.cvtColor((a/255).astype('float32'),cv2.COLOR_RGB2LAB)
def fg(a): return (np.minimum(a[...,1],a[...,2])-a[...,0])<15
CY=np.array([0,255,255],'float32')
def key(a):
    r,g,b=a[...,0],a[...,1],a[...,2]; m=np.minimum(g,b); al=1-np.clip((m-r-45)/(235-45),0,1)
    lo=1-np.clip((m-r-12)/(235-12),0,1); near=cv2.dilate((al<.5).astype('uint8'),np.ones((7,7)))>0; al=np.where(near,np.clip((lo-.16)/.84,0,1),al)   # 內部的深藍斗篷不准半透明，只有靠近底色的邊緣用嚴的
    gold=(g>r+4)&(g>b+10)   # 人身上沒有綠色：綠的一律是金光混到青底，照金色反推透明度
    al=np.where(gold,np.minimum(al,np.clip(np.maximum((255-b)/170,r/250),0,1)),al); al=np.where(al<.06,0,np.where(al>.95,1,al))
    c=((a-(1-al[...,None])*CY)/np.maximum(al[...,None],.06)).clip(0,255); ex=np.clip(np.minimum(c[...,1],c[...,2])-c[...,0]-4,0,None)*near; c[...,1]-=ex; c[...,2]-=ex
    gy=(c[...,1]>c[...,0]*.86)&(c[...,1]>c[...,2]+14); t=np.maximum(c[...,0],c[...,1]*.97); c[...,0]=np.where(gy,t,c[...,0]); c[...,1]=np.where(gy,t*.84,c[...,1])
    return np.dstack([c*(al[...,None]>0),al*255]).clip(0,255).astype('float32')
def st(k):
    m=k[...,3]>245; l=lab(k[...,:3])[m]; q=np.percentile(l[:,0],(6,35,65,94)); c=np.hypot(l[:,1],l[:,2]); return q,np.percentile(c,(50,80))
def fix(k,tq,tc,full=0):
    q,c=st(k); l=lab(k[...,:3]); hi=min(100,tq[3]+100-q[3]); lo=max(0,tq[0]-q[0]); xs=np.r_[0,q if full else q[[0,3]],100.01]; ys=np.r_[lo,tq if full else tq[[0,3]],hi]; l[...,0]=np.interp(l[...,0],xs,ys); g=np.clip(tc[1]/max(c[1],1),.6,1.35); l[...,1:]*=g
    o=k.copy(); o[...,:3]=cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB).clip(0,1)*255; o[o[...,3]==0]=0; return Image.fromarray(o.round().astype('uint8'))
def seg(a,b,s):
    F=sorted(glob.glob(f'../output/tivotwan/mishaNI_{a}_{s}_*.png')); X=[key(np.asarray(Image.open(f).convert('RGB')).astype('float32')) for f in F]; K=[]
    for k in (a,b): q=np.asarray(Image.open(f'in_mishaNI/{k}_a.png')).astype('float32'); K.append(st(q))
    print(a,b,len(X)); r=[]
    for i,x in enumerate(X): t=i/(len(X)-1); r.append(fix(x,K[0][0]*(1-t)+K[1][0]*t,K[0][1]*(1-t)+K[1][1]*t,full=(a=='F' or (a=='T' and i>=10))))
    return r
v=seg('A','T',9951)+seg('T','F',9952)[1:]+seg('F','F2',9953)[1:]+seg('F2','A',9964)[1:]
D='out/enemy_atk/misha_ni_A'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D)
n=len(v); w,h=195,210; o=Image.new('RGB',(10*w,-(-n//10)*h),(70,40,80)); dr=ImageDraw.Draw(o)
for i,x in enumerate(v): x.save(f'{D}/frame_{i:03d}.webp',quality=94,method=4); q=x.resize((w,h),Image.LANCZOS); o.paste(q,(i%10*w,i//10*h),q); dr.text((i%10*w+4,i//10*h+3),str(i+1),fill=(255,255,0))
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/niA.png'); print(n)

o=Image.new('RGB',(4*620,2*668),(70,40,80))
for j,i in enumerate((6,12,19,23,35,39,43,47)): q=v[i].resize((620,668),Image.LANCZOS); o.paste(q,(j%4*620,j//4*668),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/niB.png')
for i,x in enumerate(v): a=np.asarray(x); m=a[...,3]>245; print(i+1,round(float(lab(a[...,:3].astype('float32'))[m][:,0].mean()),1),end=' | ')
