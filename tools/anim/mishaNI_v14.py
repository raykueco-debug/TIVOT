"""血振重上血色（12-18）：血直接取 Wan 原片的紅，照「血＋青底」反推透明度；不吃去青的補色。整段剪好 → misha_ni_bAR2"""
import json; pre=open('mishaNI_v6.py',encoding='utf-8').read(); exec(pre[:pre.index("if 'c' in")])
def blood2(im,r):
    r=norm(r); R,G,B=r[...,0],r[...,1],r[...,2]; mx=np.maximum(G,B); a=np.asarray(im).astype('float32').copy()
    YY=np.arange(R.shape[0])[:,None]; XX=np.arange(R.shape[1])[None,:]; red=(R>95)&(G<R*.38)&(B<R*.42)&(R-mx>75)&~((YY<205)&(XX>380)&(XX<460))   # 血只在腰以下；金穗／袖口的金邊不准染紅（12-18 閃動）
    n,lb,s,_=cv2.connectedComponentsWithStats(cv2.morphologyEx(red.astype('uint8'),cv2.MORPH_CLOSE,np.ones((3,3)))); red&=(s[:,4]>=10)[lb]&(lb>0)
    near=cv2.dilate(red.astype('uint8'),np.ones((25,25)))>0; close=cv2.dilate(red.astype('uint8'),np.ones((5,5)))>0
    lum=R+mx*.8; mix=near&~red&(lum<285)&(mx>R+12)&(mx>105); semi=near&~red&~mix&(a[...,3]<238)&(lum<330)&(R>G)
    halo=near&~red&~mix&(G-B>16)&(G>R+12)
    al=np.clip((1-mx/255)/.86,0,1); o=a.copy(); Rr=np.clip(R*.8,0,188)
    for c in range(3): o[...,c]=np.where(red,Rr if c==0 else np.minimum(r[...,c],Rr*.2),o[...,c])
    o[...,3]=np.where(red,255,o[...,3]); o[...,3]=np.where(mix,np.where(close,al*255,0),o[...,3]); o[...,3]=np.where(halo,0,o[...,3])
    for c,t in enumerate((182,14,20)): o[...,c]=np.where(mix|semi,t,o[...,c])
    n,lb,s,_=cv2.connectedComponentsWithStats((o[...,3]>40).astype('uint8')); big=1+s[1:,4].argmax(); off=(lb>0)&(lb!=big)   # 離開身體的碎塊一律是血
    dirty=off&~red
    for c,t in enumerate((176,14,20)): o[...,c]=np.where(dirty,t,o[...,c])
    rd=(o[...,0]>110)&(o[...,1]<o[...,0]*.42)&(o[...,2]<o[...,0]*.45)   # 拿掉紅之後剩下的小碎塊＝血的褐邊
    n2,l2,s2,_=cv2.connectedComponentsWithStats(((o[...,3]>40)&~rd).astype('uint8')); bits=(s2[:,4]<420)[l2]&(l2>0)&(cv2.dilate(rd.astype('uint8'),np.ones((9,9)))>0)&(o[...,2]<o[...,0])
    for c,t in enumerate((160,14,20)): o[...,c]=np.where(bits,t,o[...,c])
    sm=(s[:,4]<14)[lb]&(lb>0); o[...,3]=np.where(sm,0,o[...,3])
    return Image.fromarray(o.clip(0,255).round().astype('uint8'))
v=[]; n0=0
for n,(p,q,s) in enumerate((('V2','V3',9821),('V3','V4',9822),('V4','V0',9823))):
    for x,r in list(zip(seg(p,q,s),raws(p,s)))[1 if n else 0:]: v.append(blood2(x,r) if len(v)<33 else x)
# 逐格對到待機的明暗：只用不動的軀幹＋褲＋靴量，三段色階（暗／中／亮）對齊
N0=np.asarray(Image.open('in_mishaNI/V0_a.png')).astype('float32'); m=np.zeros((896,832),bool); m[215:330,395:470]=1; m[330:450,370:500]=1; m[450:740,290:590]=1
PCT=(5,25,50,75,95)
def pc(a): q=m&(a[...,3]>235); z=a[q][:,:3]; z=z[~((z[:,0]>120)&(z[:,1]<z[:,0]*.5))]; return np.percentile(z,PCT,axis=0)
T=pc(N0); Q=np.stack([pc(np.asarray(x).astype('float32')) for x in v]); w=[]
for k,x in enumerate(v):
    a=np.asarray(x).astype('float32'); red=(a[...,0]>110)&(a[...,1]<a[...,0]*.42)&(a[...,2]<a[...,0]*.45); o=a.copy()
    for c in range(3): xs=np.concatenate([[0],Q[k][:,c],[255]]); ys=np.concatenate([[0],T[:,c],[255]]); xs=np.maximum.accumulate(xs+np.arange(7)*1e-3); o[...,c]=np.where(red,a[...,c],np.interp(a[...,c],xs,ys))
    if 0:   # 刀身露在披風外那一截：去掉彩邊、拉回銀色
        yy,xx=np.mgrid[0:896,0:832]; z=(xx<335)&(yy>630)&~red&~((o[...,0]>o[...,2]+60)&(o[...,0]>150)); l=o[...,:3].max(2); bl=z&(l>95)
        for c,t in enumerate((.955,.97,1.0)): o[...,c]=np.where(bl,np.clip(l*t*1.04,0,250),o[...,c])
        o[...,3]=np.where(z&(o[...,3]<150),0,o[...,3])
    w.append(Image.fromarray(o.clip(0,255).round().astype('uint8')))
v=w
w_('misha_ni_nR',v); sheet(v,'nR',240,258,8)
B=seg('F2','B1',9831)+seg('B1','V2',9832)[1:]; rb=raws('F2',9831)+raws('B1',9832)[1:]
for k in range(18,len(B)): p=np.asarray(B[k]); q=np.asarray(blood2(B[k],rb[k])); zz=np.zeros(p.shape[:2],bool); zz[430:640,540:]=1; B[k]=Image.fromarray(np.where(zz[...,None],q,p).astype('uint8'))
w_('misha_ni_back',B)
o=Image.new('RGB',(1800,1290),(72,40,80))
for j,q in enumerate([v[8],v[13],v[15],v[24],B[20],B[24]]): c=q.crop((0,120,700,760)).resize((600,548)); o.paste(c,(j%3*600,j//3*600),c)
o.save(PP+'kf.png')
