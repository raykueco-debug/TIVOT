"""格擋圖 v5 → v6：刀身收窄、拉長（沿同一條弧線重鋪原本的刀紋，切先不拉長）。畫布左右加寬，立繪內容位移 PAD。
用法：misha_guard2h_slim.py [長度倍率 1.23] [寬度倍率 0.70]"""
from PIL import Image
import numpy as np, cv2, sys
D='resources/enemy/_misha_battle/'; KL=float(sys.argv[1]) if len(sys.argv)>1 else 1.23; KW=float(sys.argv[2]) if len(sys.argv)>2 else .70; PAD=170
a=np.asarray(Image.open(D+'misha_guard2h_v5.png').convert('RGBA')).astype('float32'); h,w=a.shape[:2]; a=np.pad(a,((0,0),(PAD,PAD),(0,0)))
tp=np.polyfit([376,505,670,835,930],[440.2,428.5,415.2,407.8,406.6],3); bt=np.polyfit([376,505,670,835,930,996],[469,455.3,440.7,429.8,427.3,427.3],3)
X0,X1=378,998; TIP=48; pm=a.copy(); pm[...,:3]*=a[...,3:]/255
xs=np.arange(X0-1,X1+3)
L0=X1-X0; L=round(L0*KL); s0,s1=.093,.0; SS=4; H=round(60*SS)
cy0=(np.polyval(tp,X0)+np.polyval(bt,X0))/2
# 收窄露出來的縫：把刀上下各 R 像素的衣服／手套紋理拉伸進來蓋到新刀身底下（不用模糊填補）
base=pm.copy(); R_=20; yy=np.arange(h)
for x in range(X0,X1+3):
    g=x-X0; c=cy0-(s0*g+(s1-s0)*g*g/(2*L)); c=float(c); o1=np.polyval(tp,min(x,960))-3; o2=np.polyval(bt,x)+3
    if x>X1-TIP: o1=min(o1,o2-1)
    col=pm[:,x+PAD].copy(); out=col.copy()
    Ru=R_-18*np.clip((34-abs(x-512))/10,0,1); Rd=R_-16.5*max(np.clip((20-abs(x-465))/7,0,1),np.clip((20-abs(x-541))/7,0,1))   # 嘴、兩顆鈕扣那幾欄縮短，免得被拉長
    u0=o1-Ru; i=np.arange(int(np.ceil(u0)),int(c)+1); src=u0+(i-u0)*Ru/max(c-2-u0,Ru)
    d1=o2+Rd; j=np.arange(int(c)+1,int(d1)+1); sr2=d1-(d1-j)*Rd/max(d1-c-2,Rd)
    for q in range(4): out[i,q]=np.interp(np.minimum(src,o1),yy,col[:,q]); out[j,q]=np.interp(np.maximum(sr2,o2),yy,col[:,q])
    base[:,x+PAD]=out
# 下巴：收窄後露出來的那一小段補回弧線，弧線外側填脖子陰影
from PIL import ImageDraw
K_=8; bx=(650,405,722,445); im_=Image.new('RGBA',((bx[2]-bx[0])*K_,(bx[3]-bx[1])*K_),(0,0,0,0)); d_=ImageDraw.Draw(im_)
def bz(p0,p1,p2): return [tuple(((1-t)**2*p0[i]+2*t*(1-t)*p1[i]+t*t*p2[i]-bx[i])*K_ for i in (0,1)) for t in np.linspace(0,1,24)]
for c_,out in ((bz((664.5,420.5),(673,431.5),(682,436)),(664.5,436)),(bz((706.5,416.5),(700,431),(690,436)),(706.5,436))):
    d_.polygon(c_+[((out[0]-bx[0])*K_,(out[1]-bx[1])*K_)],fill=(112,58,58,255)); d_.line(c_,fill=(70,34,42,255),width=9)
e_=np.asarray(im_).astype('float32'); e_[...,:3]*=e_[...,3:]/255; e_=cv2.resize(e_,(bx[2]-bx[0],bx[3]-bx[1]),interpolation=cv2.INTER_AREA)
R=base[bx[1]:bx[3],bx[0]:bx[2]]; R[:]=e_+R*(1-e_[...,3:]/255)
gx=np.arange(0,(L+4)*SS)/SS; cy=cy0-(s0*gx+(s1-s0)*gx**2/(2*L))
u=np.where(gx<L-TIP, gx*(L0-TIP)/(L-TIP), L0-(L-gx)); sx=np.clip(X0+u,X0,X1+2)     # 切先 1:1
t=np.polyval(tp,np.minimum(sx,960)); b=np.polyval(bt,sx); half=(b-t)/2*(KW+.12*np.exp(-gx/40))*(1-.06*gx/L)
y0=int(min(cy))-30; Y=(np.arange(80*SS)/SS+y0)[:,None]; v=(Y-cy)/half; sy=(t+b)/2+v*(b-t)/2
big=cv2.remap(pm,(np.broadcast_to(sx,sy.shape)+PAD).astype('float32'),sy.astype('float32'),cv2.INTER_CUBIC,borderMode=cv2.BORDER_CONSTANT)
big[np.abs(v)>1.0]=0; big=np.clip(big,0,255); 
q=np.clip((1.0-np.abs(v))*half*1.0,0,1)[...,None]; ex=(u>L0-TIP)[None,:,None]   # 切先以外整條不透明，邊緣一像素柔化
A=np.where(ex,big[...,3:]/255*q,q); big=np.dstack([np.where(ex,big[...,:3],big[...,:3]*255/np.maximum(big[...,3:],1))*(np.where(ex,q,A)),A*255])
bl=cv2.resize(big,(L+4,80),interpolation=cv2.INTER_AREA)
R=base[y0:y0+80,X0+PAD:X0+PAD+L+4]; R[:]=bl+R*(1-bl[...,3:]/255)
o=base; al=o[...,3:]; o=np.dstack([np.where(al>0,o[...,:3]*255/np.maximum(al,1),0),al]).clip(0,255).round().astype('uint8'); im=Image.fromarray(o); im.save(D+'misha_guard2h_v6.png'); print(im.size,im.getchannel('A').point(lambda v:255*(v>30)).getbbox(),'刀長',L0,'→',L)
g=Image.new('RGBA',im.size,(60,110,90,255)); g.alpha_composite(im); g.convert('RGB').save(D+'misha_guard2h_v6_preview.jpg',quality=93)
S=r'C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/'; z=Image.new('RGB',(1600,1250)); z.paste(g.convert('RGB').crop((500,360,900,500)).resize((1600,560),Image.LANCZOS),(0,0)); z.paste(g.convert('RGB').crop((880,360,1364,500)).resize((1600,463),Image.LANCZOS),(0,570)); z.save(S+'f.png'); g.convert('RGB').resize((910,1023)).save(S+'g.png')
