"""米夏 劈落 8 格版（12-17 A.L.：每個動作兩張四宮格＝舉刀／殘影1／殘影2／揮到底＋收刀四格；GPT 直接出 alpha、不走綠幕）
man_misha_c8_<向><A|B>.png → 薄霧歸零 → 以小腿靴子比對待機立繪定大小位置 → 照立繪校色 → out/enemy_atk/misha_cut8_<向>（前後各接待機 10 格）。"""
import os, sys, numpy as np, cv2
from PIL import Image
T='C:/Users/Ray Ku/Desktop/TIVOT/resources/'; S='C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/'
KO=.36; X0,Y0,X1,Y1=-560,-420,1600,1640; W,H=round((X1-X0)*KO),round((Y1-Y0)*KO)
REF=Image.open(T+'enemy/man_misha.webp').convert('RGBA'); R=np.asarray(REF).astype('float32')
lum=lambda a:(a[...,:3].mean(-1)*a[...,3]/255+128*(1-a[...,3]/255)).astype('float32')
bx=(455,1200,610,1530); tpl=lum(R)[bx[1]:bx[3],bx[0]:bx[2]]   # 前腳靴子
def match(a,ss):
    g=lum(a); y0=int(len(g)*.5); best=(-9,)
    for s in ss:   # s＝立繪 px／圖 px
        t=cv2.resize(tpl,None,fx=1/s,fy=1/s,interpolation=cv2.INTER_AREA); r=cv2.matchTemplate(g[y0:],t,cv2.TM_CCOEFF_NORMED); _,v,_,p=cv2.minMaxLoc(r)
        if v>best[0]: best=(v,s,bx[0]-p[0]*s,bx[1]-(p[1]+y0)*s)
    return best
idle=Image.new('RGBA',(W,H)); r=REF.resize((round(1024*KO),round(1536*KO)),Image.LANCZOS); idle.alpha_composite(r,(round(-X0*KO),round(-Y0*KO))); I=np.asarray(idle).astype('float32')
box=lambda x0,y0,x1,y1:(slice(round((y0-Y0)*KO),round((y1-Y0)*KO)),slice(round((x0-X0)*KO),round((x1-X0)*KO)))
ZB,ZT=box(490,1180,580,1460),box(480,760,560,960)
out={}; UP=dict(dl=0,ur=3,dr=0,ul=3); b=R[...,3]>128; FR=1523; r=np.where(b[FR-40:FR-6,450:640].any(0))[0]+450; FX=(r.min()+r.max())/2; HR=np.where(b[:,420:600].sum(1)>=54)[0].min(); print('立繪 頭頂',HR,'鞋底',FR,'鞋中',FX)   # UP＝那張裡站最直、拿來量身高的格
VER={'drA':'2','drB':'2','ulA':'2','ulB':'2'}   # 12-17 重跑的兩支
for d in sys.argv[1:] or ('dl','ur','dr','ul'):
    fr=[]
    for g in 'AB':
        a=np.asarray(Image.open(T+f'_originals/enemy/man_misha_c8_{d}{g}{VER.get(d+g,"")}.png').convert('RGBA')).astype('float32').copy(); n=627; cs=[a[y:y+n,x:x+n] for y in (0,n) for x in (0,n)]
        for c in cs: e=c[...,3]; e[:5]=e[-5:]=0; e[:,:5]=e[:,-5:]=0   # 四宮格的細框線
        for c in cs:   # 背景薄霧：量這一格四邊 30px 的霧值，歸零
            al=c[...,3]; e=np.r_[al[:30].ravel(),al[:,:30].ravel(),al[:,-30:].ravel()]; e=e[e<70]; lo=max(4,np.percentile(e,99)+3); c[...,3]=np.clip((al-lo)*255/(250-lo),0,255)
        for c in cs:   # 隔壁格飄過來的小碎片（GPT 偶爾把披風尖畫過界）
            k,lb,st,_=cv2.connectedComponentsWithStats((c[...,3]>30).astype('uint8'))
            for j in range(1,k):
                x,y,w_,h_,ar=st[j]
                if ar<500 and (x<3 or y<3 or x+w_>n-3 or y+h_>n-3): c[cv2.dilate((lb==j).astype('uint8'),np.ones((7,7)))>0,3]=0
        def foot(c):
            b=c[...,3]>128; f=np.where(b[:,270:380].sum(1)>=12)[0].max(); r=np.where(b[f-14:f-2].any(0))[0]; r=r[(r>250)&(r<400)]; return f,(r.min()+r.max())/2
        u=3 if g=='B' else UP[d]; f,fx=foot(cs[u]); hd=np.where((cs[u][...,3]>128)[:,int(fx)-60:int(fx)+6].sum(1)>=20)[0].min(); s=(FR-HR)/(f-hd); ft=[foot(c) for c in cs]; m=[(0,s,FX-q[1]*s,FR-q[0]*s) for q in ft]
        ws=[]
        for c,q in zip(cs,m):
            p=c/255; p=p.copy(); p[...,:3]*=p[...,3:]; k=s*KO; M=np.float32([[k,0,(q[2]-X0)*KO],[0,k,(q[3]-Y0)*KO]]); w=cv2.warpAffine(p,M,(W,H),flags=cv2.INTER_CUBIC if k>1 else cv2.INTER_AREA,borderValue=(0,0,0,0)).clip(0,1); w[...,:3]=np.where(w[...,3:]>.004,w[...,:3]/np.maximum(w[...,3:],.004),0).clip(0,1); ws.append(w*255)
        pc=lambda w,z,p:np.percentile(w[z][w[z][...,3]>240][:,:3],p,0); med=lambda z,p:np.median([pc(w,z,p) for w in ws],0); B,Tt=med(ZB,50),med(ZT,75); rb,rt=pc(I,ZB,50),pc(I,ZT,75)
        print(d+g,'s',round(s,2),'比對',[round(q[0],2) for q in m],'色差 靴',(B-rb).round().astype(int),'褲',(Tt-rt).round().astype(int))
        Tt=rt+np.clip(Tt-rt,-10,10)   # 彎身時褲子在陰影裡，量到的偏暗不是色偏：亮部最多修 10
        for w in ws:
            for c in range(3): w[...,c]=np.interp(w[...,c],[0,B[c],Tt[c],255],[0,rb[c],rt[c],255])
            fr.append(Image.fromarray(w.round().clip(0,255).astype('uint8')))
    out[d]=fr; D=f'out/enemy_atk/misha_cut8_{d}'+('_v2' if d+'A' in VER else ''); os.makedirs(D,exist_ok=True)
    for i,q in enumerate([idle]*10+fr+[idle]*10): q.save(f'{D}/frame_{i:03d}.webp',quality=93)
    for i,q in enumerate(fr):
        e=np.asarray(q)[...,3]>60; hit=[x for x,v in zip('上下左右',(e[:2].any(),e[-2:].any(),e[:,:2].any(),e[:,-2:].any())) if v]
        if hit: print('  碰邊',d,i,hit)
w,h=240,237; o=Image.new('RGB',(w*9,h*len(out)),(60,64,78))
for j,d in enumerate(out):
    for i,q in enumerate([idle]+out[d]): z=q.crop((50,60,740,742)).resize((w,h),Image.LANCZOS); o.paste(z,(i*w,j*h),z)
o.save(S+'cut8.png')
