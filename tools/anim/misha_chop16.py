"""米夏 雙手大劈（12-17 A.L.「gpt四格 四組接起來 雙手高舉刀 眼睛放光 氣勢劈下 劍光」）：四張四宮格 → 16 格同一把尺、腳踩同一點、照立繪校色。
輸出 chk：enemy_atk/misha_chop16（每格一拍，前後各 10 格待機）、misha_chop16_soft（副理排的節奏）。"""
import os, numpy as np, cv2
from PIL import Image
R='C:/Users/Ray Ku/Desktop/TIVOT/resources/'; T='C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/enemy_atk/'; SC='C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/'
KO=.42; X0,Y0,X1,Y1=-560,-420,1600,1640; W,H=round((X1-X0)*KO),round((Y1-Y0)*KO)
SRC=('1','2','3b','4')
FOOT=[(230,573),(849,573),(230,1247),(860,1247),(249,626),(867,626),(249,1251),(861,1251),(225,614),(855,613),(206,1240),(833,1240),(216,584),(828,585),(326,1237),(950,1240)]   # 前腳鞋底中心（整張圖座標，目測，下面再比對微調）
HEAD15=333; S=1512/564; XF=262   # 尺＝最後一格站姿身高；XF＝劈砍期間前腳在立繪座標的 x（頭才會跟待機對齊）
BEAT=[1,1,1,2,2,2,3,3,1,2,3,3,2,2,2,2]
sh=[np.asarray(Image.open(f'{R}_originals/enemy/man_misha_chop16_{k}.png').convert('RGBA')).astype('float32') for k in SRC]
REF=Image.open(R+'enemy/man_misha.webp').convert('RGBA')
def split(a): # 沿 alpha 最少的線切四格
    al=a[...,3]; al=np.where(al>12,al,0); y=600-20+int(np.argmin(cv2.blur(al.sum(1)[580:660].reshape(-1,1),(1,3)))); xs=[580+int(np.argmin(cv2.blur(b.sum(0)[580:690].reshape(1,-1),(3,1)))) for b in (al[:y],al[y:])]
    return y,xs
cells=[]
lum=lambda a:(a[...,:3].mean(-1)*a[...,3]/255+60*(1-a[...,3]/255)).astype('float32')
t0=lum(sh[0])[573-95:573+4,230-34:230+34]
for i,(fx,fy) in enumerate(FOOT):
    a=sh[i//4]; y,xs=split(a); r,c=(i%4)//2,(i%4)%2; m=np.zeros_like(a); ys=slice(0,y) if r==0 else slice(y,None); q=xs[r]; xx=slice(0,q) if c==0 else slice(q,None); m[ys,xx]=a[ys,xx]
    if i%4==0: print(SRC[i//4],'切線 y',y,'x',xs,'切線上殘留',[int((a[y-1:y+1,:,3]>60).sum())]+[int((a[s,x-1:x+1,3]>60).sum()) for s,x in ((slice(0,y),xs[0]),(slice(y,None),xs[1]))])
    k,lb,st,_=cv2.connectedComponentsWithStats((m[...,3]>30).astype('uint8'))
    g=lum(a)[fy-95-10:fy+4+10,fx-34-10:fx+34+10]; v=0; 
    if min(g.shape)>60 and g.shape[0]>=99: _,v,_,p=cv2.minMaxLoc(cv2.matchTemplate(g,t0,cv2.TM_CCOEFF_NORMED)); d=(p[0]-10,p[1]-10)
    if v>.75 and i<14: fx+=d[0]; fy+=d[1]
    cells.append((m,fx,fy,round(float(v),2)))
print('腳',[(c[1],c[2],c[3]) for c in cells])
idle=Image.new('RGBA',(W,H)); z=REF.resize((round(1024*KO),round(1536*KO)),Image.LANCZOS); idle.alpha_composite(z,(round(-X0*KO),round(-Y0*KO))); I=np.asarray(idle).astype('float32')
ihead=np.where((np.asarray(REF)[11:200,:,3]>128).any(0))[0]; HX=(ihead.min()+ihead.max())/2
out=[]
for i,(m,fx,fy,_) in enumerate(cells):
    X=XF if i<14 else HX-(HEAD15-326)*S if i==14 else 584.5
    p=m/255; p=p.copy(); p[...,:3]*=p[...,3:]; k=S*KO; w=cv2.warpAffine(p,np.float32([[k,0,(X-fx*S-X0)*KO],[0,k,(1523-fy*S-Y0)*KO]]),(W,H),flags=cv2.INTER_LINEAR,borderValue=(0,0,0,0)).clip(0,1); w[...,:3]=np.where(w[...,3:]>.004,w[...,:3]/np.maximum(w[...,3:],.004),0).clip(0,1); out.append(w*255)
# 校色：拿沒有光的那幾格（1、5、16）的整體中位／亮部對立繪，一張圖一組曲線；第 3 張都是光，用 2、4 的平均
def stat(a): q=a[a[...,3]>240][:,:3]; return np.percentile(q,(15,75),0)
ri=stat(I); cv={}
for s,i in ((0,0),(1,4),(3,15)): cv[s]=stat(out[i]); print('校色',SRC[s],(cv[s]-ri).round().astype(int).tolist())
cv[2]=(cv[1]+cv[3])/2
fr=[]
for i,w in enumerate(out):
    c0=ri+0; src=ri+np.clip(cv[i//4]-ri,-14,14)
    for c in range(3): w[...,c]=np.interp(w[...,c],[0,src[0,c],src[1,c],255],[0,ri[0,c],ri[1,c],255])
    w[...,3]=np.where(w[...,3]<8,0,w[...,3])   # 看不見的極淡殘留
    e=w[...,3]>50; hit=[n for n,v in zip('上下左右',(e[:2].any(),e[-2:].any(),e[:,:2].any(),e[:,-2:].any())) if v]
    if hit: print('碰邊',i+1,hit)
    fr.append(Image.fromarray(w.round().clip(0,255).astype('uint8')))
for n,L in (('misha_chop16',[idle]*10+fr+[idle]*10),('misha_chop16_soft',[f for f,b in zip(fr,BEAT) for _ in range(b)])):
    D=T+n; os.makedirs(D,exist_ok=True)
    for i,q in enumerate(L): q.save(f'{D}/frame_{i:03d}.webp',quality=93)
    print(n,len(L))
w,h=300,round(300*H/W); o=Image.new('RGB',(w*6,h*3),(62,66,80))
for i,q in enumerate([idle]+fr+[idle]): z=q.resize((w,h),Image.LANCZOS); o.paste(z,(i%6*w,i//6*h),z)
o.save(SC+'c16.png')
# 交件（12-17 A.L.「接a」）：man_misha_chop2h_v1，節奏＝BEAT（seq）；打到＝第 10 格（大月牙）
import json
O=R+'enemy/anim/man_misha_chop2h_v1/'; os.makedirs(O,exist_ok=True); rc=[]
for i,f in enumerate(fr): b=f.getchannel('A').point(lambda v:255*(v>4)).getbbox(); rc.append([b[0],b[1],b[2]-b[0],b[3]-b[1]]); f.crop(b).save(f'{O}frame_{i:02d}.webp',quality=90,method=6)
json.dump({'canvas':[1024,1536],'box':[X0,Y0,X1-X0,Y1-Y0],'frames':16,'fps':24,'loop':False,'px':[W,H],'rects':rc,'seq':[i for i,b in enumerate(BEAT) for _ in range(b)]},open(O+'anim.json','w')); print('交件 打到＝第',sum(BEAT[:9]),'拍',sum(os.path.getsize(O+x) for x in os.listdir(O))//1024,'KB')
