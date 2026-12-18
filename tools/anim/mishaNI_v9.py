"""血振重上血色（12-18）：血直接取 Wan 原片的紅，照「血＋青底」反推透明度；不吃去青的補色。整段剪好 → misha_ni_bAR2"""
import json; pre=open('mishaNI_v6.py',encoding='utf-8').read(); exec(pre[:pre.index("if 'c' in")])
def blood2(im,r):
    r=norm(r); R,G,B=r[...,0],r[...,1],r[...,2]; mx=np.maximum(G,B); a=np.asarray(im).astype('float32').copy()
    YY=np.arange(R.shape[0])[:,None]; red=(R>95)&(G<R*.38)&(B<R*.42)&(R-mx>75)&(YY>435)   # 血只在腰以下；金穗／袖口的金邊不准染紅（12-18 閃動）
    n,lb,s,_=cv2.connectedComponentsWithStats(cv2.morphologyEx(red.astype('uint8'),cv2.MORPH_CLOSE,np.ones((3,3)))); red&=(s[:,4]>=10)[lb]&(lb>0)
    near=cv2.dilate(red.astype('uint8'),np.ones((25,25)))>0; close=cv2.dilate(red.astype('uint8'),np.ones((5,5)))>0
    lum=R+mx*.8; mix=near&~red&(lum<285)&(mx>R+12)&(mx>105); semi=near&~red&~mix&(a[...,3]<238)&(lum<330)&(R>G)
    halo=near&~red&~mix&(G-B>16)&(G>R+12)
    al=np.clip((1-mx/255)/.86,0,1); o=a.copy(); Rr=np.clip(R*.93,0,212)
    for c in range(3): o[...,c]=np.where(red,Rr if c==0 else np.minimum(r[...,c],Rr*.2),o[...,c])
    o[...,3]=np.where(red,255,o[...,3]); o[...,3]=np.where(mix,np.where(close,al*255,0),o[...,3]); o[...,3]=np.where(halo,0,o[...,3])
    for c,t in enumerate((182,14,20)): o[...,c]=np.where(mix|semi,t,o[...,c])
    n,lb,s,_=cv2.connectedComponentsWithStats((o[...,3]>40).astype('uint8')); big=1+s[1:,4].argmax(); off=(lb>0)&(lb!=big)   # 離開身體的碎塊一律是血
    dirty=off&~red&(YY>435)&(near|(np.arange(R.shape[1])[None,:]<330))
    for c,t in enumerate((176,14,20)): o[...,c]=np.where(dirty,t,o[...,c])
    sm=(s[:,4]<14)[lb]&(lb>0); o[...,3]=np.where(sm,0,o[...,3])
    return Image.fromarray(o.clip(0,255).round().astype('uint8'))
v=[]; n0=0
for n,(p,q,s) in enumerate((('N1','N2',9971),('N2','N3',9972),('N3','N0',9973))):
    for x,r in list(zip(seg(p,q,s),raws(p,s)))[1 if n else 0:]: v.append(blood2(x,r) if len(v)<33 else x)
# 逐格對到待機的明暗：只用不動的軀幹＋褲＋靴量，三段色階（暗／中／亮）對齊
N0=np.asarray(Image.open('in_mishaNI/N0_a.png')).astype('float32'); m=np.zeros((896,832),bool); m[200:420,440:540]=1; m[420:600,425:560]=1; m[600:735,360:610]=1
PCT=(5,25,50,75,95)
def pc(a): q=m&(a[...,3]>235); z=a[q][:,:3]; z=z[~((z[:,0]>120)&(z[:,1]<z[:,0]*.5))]; return np.percentile(z,PCT,axis=0)
T=pc(N0); Q=np.stack([pc(np.asarray(x).astype('float32')) for x in v]); w=[]
for k,x in enumerate(v):
    a=np.asarray(x).astype('float32'); red=(a[...,0]>110)&(a[...,1]<a[...,0]*.42)&(a[...,2]<a[...,0]*.45); o=a.copy()
    for c in range(3): xs=np.concatenate([[0],Q[k][:,c],[255]]); ys=np.concatenate([[0],T[:,c],[255]]); xs=np.maximum.accumulate(xs+np.arange(7)*1e-3); o[...,c]=np.where(red,a[...,c],np.interp(a[...,c],xs,ys))
    if k>12:   # 刀身露在披風外那一截：去掉彩邊、拉回銀色
        yy,xx=np.mgrid[0:896,0:832]; z=(xx<335)&(yy>630)&~red&~((o[...,0]>o[...,2]+60)&(o[...,0]>150)); l=o[...,:3].max(2); bl=z&(l>95)
        for c,t in enumerate((.955,.97,1.0)): o[...,c]=np.where(bl,np.clip(l*t*1.04,0,250),o[...,c])
        o[...,3]=np.where(z&(o[...,3]<150),0,o[...,3])
    w.append(Image.fromarray(o.clip(0,255).round().astype('uint8')))
v=w
w_('misha_ni_bR2',v); sheet(v,'bR2',240,258,8)
o=Image.new('RGB',(1800,1200),(72,40,80))
for j,k in enumerate((1,7,9,11,13,16,20,24,26)): c=v[k].crop((20,380,620,780)); o.paste(c,(j%3*600,j//3*400),c)
o.save(PP+'kf.png')
