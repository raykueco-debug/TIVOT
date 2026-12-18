"""米夏 左右閃刺擊 v3 關鍵格（12-17，Ray：動態模糊跟位移不夠）：1344×832，遊戲敵窗整個在畫布裡；每閃衝到敵窗外緣，殘影往反方向拖長，中間一格整個人拖成橫線。"""
import io, contextlib
with contextlib.redirect_stdout(io.StringIO()): import misha_zig_prep as Z
from PIL import Image, ImageDraw, ImageFont; import numpy as np, cv2
W,H=1344,832; p=500; foot=650; win=(W/2-1.425*p/2,foot-.811*1.54*p,W/2+1.425*p/2,foot+.189*1.54*p); PAD=900
def lay(im,s,ax,ay,tx,ty):
    y=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS); o=Image.new('RGBA',(W+2*PAD,H)); o.paste(y,(round(PAD+tx-ax*s),round(ty-ay*s))); a=np.asarray(o).astype('float32')/255; a[...,:3]*=a[...,3:]; return a   # 預乘
def trail(a,n,d):   # d：殘影拖的方向（+1 往右）；指數衰減
    k=np.exp(-np.arange(n)/(n*.38)); k/=k.sum(); K=np.zeros(2*n+1,'float32'); K[n-np.arange(n)*d]=k; return cv2.filter2D(a,-1,K[None],borderType=cv2.BORDER_CONSTANT)
box=lambda a,n:cv2.blur(a,(n,1),borderType=cv2.BORDER_CONSTANT)
over=lambda f,b:f+b*(1-f[...,3:])
def save(a,n):
    a=a[:,PAD:PAD+W].clip(0,1); g=np.zeros(3,'float32'); g[1]=1; c=a[...,:3]+(1-a[...,3:])*g; Image.fromarray((c*255).round().astype('uint8')).save(f'in_misha/mishaBK_{n}.png'); return a
L,R=Z.L,Z.R; c=W/2; v=[]
v.append(('1 待機',save(lay(Z.P.A,p/1514,512,1523,c,foot),'A')))
def dash(im,s,ax,ay,x,y,d,n):   # d：移動方向；拖影在反方向
    a=lay(im,s,ax,ay,x,y); t=trail(a,round(420*s/.62),-d); return save(over(box(a,11),np.clip(t*2.1,0,1)*np.clip(1,0,1)),n)
def smear(im,s,ax,ay,x,y,n): a=lay(im,s,ax,ay,x,y); return save(np.clip(box(box(a,round(330*s/.62)),61)*1.75,0,1),n)
v.append(('2 左閃',dash(L,.60,430,678,c-400,foot,-1,'Z1')))
v.append(('2→3 衝過中間',smear(R,.70,603,672,c,foot+15,'M1')))
v.append(('3 右閃',dash(R,.80,603,672,c+410,foot+35,1,'Z2')))
v.append(('3→4 衝過中間',smear(L,.92,430,678,c,foot+60,'M2')))
v.append(('4 左閃',dash(L,1.04,430,678,c-380,foot+95,-1,'Z3')))
v.append(('5 刺',save(lay(Z.S,.60,627,627,c,H/2-8),'S')))
w,h=700,433; o=Image.new('RGB',(w*2+10,(h+50)*4),(24,24,30)); D=ImageDraw.Draw(o); f=ImageFont.truetype('C:/Windows/Fonts/msjhbd.ttc',28)
for i,(t,a) in enumerate(v):
    x,y=(i%2)*(w+10),(i//2)*(h+50); b=a[...,:3]+(1-a[...,3:])*np.array((.24,.43,.35)); q=Image.fromarray((b*255).clip(0,255).astype('uint8')); ImageDraw.Draw(q).rectangle(win,outline=(255,80,80),width=4); o.paste(q.resize((w,h),Image.LANCZOS),(x,y+46)); D.text((x+12,y+6),t,font=f,fill=(255,220,140))
o.save('C:/Users/Ray Ku/Desktop/TIVOT/resources/enemy/_misha_battle/misha_blink_kf_v3.jpg',quality=92); print('窗',win)
