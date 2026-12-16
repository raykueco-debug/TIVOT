"""米夏 左右閃刺擊 v4（12-17）：GPT 側身閃（強殘影）＋完全模糊過渡幀。1344×832 綠底關鍵格 → in_misha/mishaFL_*.png；節奏預覽（只排關鍵格，不是成品）→ out/enemy_atk/misha_flash_rhythm（裁成遊戲敵窗）。"""
import io, contextlib
with contextlib.redirect_stdout(io.StringIO()): import misha_zig_prep as Z
from PIL import Image, ImageDraw, ImageFont; import numpy as np, os, shutil
W,H=1344,832; p=500; foot=650; wx0,wx1=W/2-1.425*p/2,W/2+1.425*p/2; wy0,wy1=foot-.811*1.54*p,foot+.189*1.54*p; R=Z.P.R+'_originals/enemy/'
def key(f,tone=True):
    g=np.asarray(Image.open(R+f).convert('RGB')).astype('float32'); bg=np.median(g[:30].reshape(-1,3),0); ex=g[...,1]-np.maximum(g[...,0],g[...,2]); al=1-np.clip(ex/(bg[1]-max(bg[0],bg[2])),0,1); al=np.where(al<.03,0,np.where(al>.97,1,al))
    c=((g-(1-al[...,None])*bg)/np.maximum(al[...,None],.04)).clip(0,255); c[...,1]=np.minimum(c[...,1],(c[...,0]+c[...,2])/2+np.where(al>.97,9,0)); im=Image.fromarray(np.dstack([c*(al[...,None]>0),al*255]).round().astype('uint8')); return im
D=key('man_misha_blinkside_v2_green.png'); M=key('man_misha_blinkmid_v1_green.png')
L,Rr,ML,MR=D.crop((0,0,887,887)),D.crop((887,0,1774,887)),M.crop((0,0,887,887)),M.crop((887,0,1774,887)); 
def fade(im,d):   # 殘影尾端逐列長短不一地淡掉（d=+1 尾巴在右），不留格線的直切
    a=np.asarray(im).copy(); n=np.random.default_rng(7).random(887); n=np.convolve(np.pad(n,4,'wrap'),np.ones(9)/9,'valid')[:887]; n=(n-n.min())/(n.max()-n.min()); x=np.arange(887)[None] if d>0 else 886-np.arange(887)[None]
    end=(886-n*170)[:,None]; w=np.clip((end-x)/230,0,1); w=w*w*(3-2*w); legs=np.zeros((887,1)); legs[560:]=0; a[...,3]=(a[...,3]*np.where(np.arange(887)[:,None]>575,np.clip((886-x)/40,0,1),w)).astype('uint8'); return Image.fromarray(a)
L,Rr=fade(Z.P.tone(L),1),fade(Z.P.tone(Rr),-1)
def put(im,s,ax,ay,tx,ty,n):
    y=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS); o=Image.new('RGBA',(W,H)); t=Image.new('RGBA',(W,H)); t.paste(y,(round(tx-ax*s),round(ty-ay*s))); b=Image.new('RGBA',(W,H),(0,255,0,255)); b.alpha_composite(t); b.convert('RGB').save(f'in_misha/mishaFL_{n}.png'); return t
c=W/2; G=700   # GPT 圖腳底 y≈700
K=dict(A=put(Z.P.A,p/1514,512,1523,c,foot,'A'),
 M0=put(ML,.62,443,620,c-170,foot,'M0'), L1=put(L,.62,220,G,c-425,foot,'L1'),
 M1=put(MR,.82,443,620,c-190,foot+25,'M1'), M1b=put(MR,.90,443,620,c+190,foot+45,'M1b'), R2=put(Rr,.90,887-220,G,c+425,foot+62,'R2'),
 M2=put(ML,.92,443,620,c+190,foot+65,'M2'), M2b=put(ML,.95,443,620,c-190,foot+75,'M2b'), L3=put(L,.95,220,G,c-410,foot+85,'L3'),
 M3=put(MR,1.1,443,620,c-150,foot+80,'M3'), S=put(Z.S,.60,627,627,c,H/2-8,'S'))
seq=['A']*5+['M0']*1+['L1']*3+['M1','M1b']+['R2']*3+['M2','M2b']+['L3']*3+['M3']*1+['S']*12
O='out/enemy_atk/misha_flash_rhythm'; shutil.rmtree(O,ignore_errors=True); os.makedirs(O)
for i,k in enumerate(seq): K[k].crop(tuple(map(round,(wx0,wy0,wx1,wy1)))).save(f'{O}/frame_{i:03d}.webp',quality=93)
w,h=560,347; o=Image.new('RGB',(w*3+20,(h+46)*4),(24,24,30)); d=ImageDraw.Draw(o); f=ImageFont.truetype('C:/Windows/Fonts/msjhbd.ttc',24)
for i,(k,t) in enumerate(zip(K,('1 待機','過渡：往左','2 左閃','過渡：左→右 a','過渡：左→右 b','3 右閃','過渡：右→左 a','過渡：右→左 b','4 左閃（最近）','過渡：切回中間','5 刺'))):
    q=Image.new('RGBA',(W,H),(70,74,88,255)); q.alpha_composite(K[k]); ImageDraw.Draw(q).rectangle((wx0,wy0,wx1,wy1),outline=(255,80,80,255),width=4); x,y=i%3*(w+10),i//3*(h+46); o.paste(q.convert('RGB').resize((w,h),Image.LANCZOS),(x,y+42)); d.text((x+10,y+6),t,font=f,fill=(255,220,140))
o.save('C:/Users/Ray Ku/Desktop/TIVOT/resources/enemy/_misha_battle/misha_flash_kf_v4.jpg',quality=93); print(len(seq))
# Wan 用的側閃尾格：同姿勢再往外滑 45px
put(L,.62,220,G,c-470,foot,'L1e'); put(Rr,.91,887-220,G,c+465,foot+64,'R2e'); put(L,.97,220,G,c-450,foot+88,'L3e')
