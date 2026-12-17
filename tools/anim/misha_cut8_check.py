"""米夏劈落 8 格（12-17）：GPT alpha 四宮格收件檢查 —— 角落 alpha、半透明帶綠、逐格對原立繪量色差（頭髮／褲靴）。用法：py tools/anim/misha_cut8_check.py <代號…>"""
import sys, numpy as np
from PIL import Image
P='resources/_originals/enemy/'; S='C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/c8.png'
def parts(a):
    al=a[...,3]>200; ys=np.where(al.sum(1)>3)[0]
    t,b=ys[0],ys[-1]; bx=np.where(al[b-12:b].any(0))[0]; cx=int(bx.mean()); h=b-t
    f=lambda y0,y1,x0,x1:(lambda r:r[r[...,3]>250][:,:3].mean(0))(a[int(b-y1*H):int(b-y0*H),int(cx+x0*H):int(cx+x1*H)].astype(float))
    H=SC; return dict(boot=f(0.02,.28,-.05,.05),trouser=f(.36,.52,-.04,.05),all=a[al][:,:3].mean(0))
ref=np.array(Image.open(P+'misha_ref.webp').convert('RGBA')); SC=1515; R=parts(ref); print('REF',{k:v.round().astype(int).tolist() for k,v in R.items()})
ks=sys.argv[1:] if __name__=='__main__' else []; o=Image.new('RGB',(400*4,420*len(ks)),(60,64,78))
for j,k in enumerate(ks):
    m=Image.open(P+f'man_misha_c8_{k}.png'); raw=m.mode; m=m.convert('RGBA'); a=np.array(m); W=m.width//2
    s=(a[...,3]>8)&(a[...,3]<247); g=a[...,1].astype(int)-np.maximum(a[...,0],a[...,2]); print(k,raw,m.size,'角落',a[3,3,3],a[W,W,3],'半透明',int(s.sum()),'帶綠%',round(100*float((g[s]>20).mean()),2))
    for i in range(4):
        c=m.crop((i%2*W,i//2*W,i%2*W+W,i//2*W+W)); b=np.array(c); SC=W*.82; al=b[...,3]>60
        e=[int(al[:3].any()),int(al[-3:].any()),int(al[:,:3].any()),int(al[:,-3:].any())]; q=parts(b)
        print('  ',i+1,'碰邊上下左右',e,{n:(q[n]-R[n]).round().astype(int).tolist() for n in q}); z=c.resize((400,400)); o.paste(z,(i*400,j*420),z)
if ks: o.save(S)
