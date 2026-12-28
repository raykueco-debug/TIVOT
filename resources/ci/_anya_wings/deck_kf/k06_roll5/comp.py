# 滾摔五格：空甲板 bg.png ＋ 五個人 p1~p5（GPT alpha）→ kf1~kf5。改位置／大小只改 P 這張表。
import os, sys
import numpy as np
from PIL import Image, ImageFilter, ImageOps
H=os.path.dirname(os.path.abspath(__file__)); f=lambda n:os.path.join(H,n)
# (中心 x, 著地 y, 縮放)；越後面越靠船尾、越小
P=[(560,1110,.70),(590,945,.50),(610,815,.50),(625,705,.385),(640,600,.185)]
bg=Image.open(f('bg.png')).convert('RGB')
for i,(cx,gy,s) in enumerate(P,1):
    a=Image.open(f(f'p{i}.png')).convert('RGBA'); a=a.crop(a.getchannel('A').point(lambda v:255*(v>8)).getbbox())
    pre=Image.merge('RGBA',[Image.fromarray((np.asarray(a.getchannel(c),float)*np.asarray(a.getchannel('A'),float)/255).astype('uint8')) for c in 'RGB']+[a.getchannel('A')])
    w,h=round(a.width*s),round(a.height*s); p=np.dstack([np.asarray(c.resize((w,h),Image.LANCZOS),float) for c in pre.split()]); p[...,:3]=np.minimum(p[...,:3],p[...,3:])   # 逐通道縮：PIL 對 RGBA 會自己再預乘一次，邊緣會冒白點
    x,y=round(cx-w/2),gy-h
    al=Image.fromarray(p[...,3].astype('uint8'))
    out=np.asarray(bg,float).copy(); W=bg.width
    def paste(img,pos):
        L=Image.new('L',bg.size,0); L.paste(img,pos); return L
    sh=al.resize((w,max(4,round(h*.22)))); sh=paste(sh,(x,gy-round(sh.height*.72))).filter(ImageFilter.GaussianBlur(max(3,26*s)))   # 接觸陰影
    out*=1-.75*np.asarray(sh,float)[...,None]/255
    rh=round(h*.35); rf=ImageOps.flip(Image.fromarray(p.astype('uint8'),'RGBA')).crop((0,0,w,rh))                     # 濕甲板倒影
    R=Image.new('RGBA',bg.size,(0,0,0,0)); R.paste(rf,(x,gy-round(8*s))); R=np.asarray(R.filter(ImageFilter.GaussianBlur(max(2,12*s))),float)
    fade=np.clip(1-(np.arange(bg.height)-gy)/max(rh,1),0,1)[:,None,None]*(np.arange(bg.height)>=gy-10)[:,None,None]
    out=out*(1-.16*fade*R[...,3:]/255)+R[...,:3]*.16*fade
    F=np.zeros((bg.height,W,4)); y0,x0=max(y,0),max(x,0); y1,x1=min(y+h,bg.height),min(x+w,W); F[y0:y1,x0:x1]=p[y0-y:y1-y,x0-x:x1-x]
    out=out*(1-F[...,3:]/255)+F[...,:3]*np.array([.90,.88,.93])                                                   # 夜色壓一點
    Image.fromarray(out.clip(0,255).astype('uint8')).save(f(f'kf{i}.png'))
