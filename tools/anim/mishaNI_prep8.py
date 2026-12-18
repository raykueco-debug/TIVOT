"""純人物關鍵格進敵窗 832×896（12-18）：N0＝新待機原圖、T2＝衝刺、N1~N3＝血振。N* 跟 body5 同一張 1254 畫布 ⇒ 同一個換算（K0→窗：縮放 .7847＋平移，mishaNI_deliver8 配準）。"""
import sys,os,numpy as np
from PIL import Image
R='C:/Users/Ray Ku/Desktop/TIVOT/resources/_originals/enemy/misha_ni_atk/'; W,H=832,896; S=581.3/(1172-520); X=437-519*S; Y=725.2-1172*S
bx,by,bw=-16.6*S+X,392.5*S+Y,845*S; k=bw/960; s=k*780/1254; ox,oy=bx+110*k,by+130*k; print('body5→窗',round(s,4),round(ox,1),round(oy,1))
def put(n,t):
    i=Image.open(R+n+'.png').convert('RGBA')
    if n=='misha_ni_T2': c=i.resize((W,H),Image.LANCZOS)
    else: i=i.resize((1254,1254),Image.LANCZOS); c=i.transform((W,H),Image.AFFINE,(1/s,0,-ox/s,0,1/s,-oy/s),Image.BICUBIC) if 0 else Image.new('RGBA',(W,H)); w=round(1254*s); (c.paste(i.resize((w,w),Image.LANCZOS),(round(ox),round(oy))) if n!='misha_ni_T2' else 0)
    c.save(f'in_mishaNI/{t}_a.png'); b=Image.new('RGBA',(W,H),(0,255,255,255)); b.alpha_composite(c); b.convert('RGB').save(f'in_mishaNI/mishaNI_{t}.png')
for a in sys.argv[1:]: n,t=a.split(':'); put('misha_ni_'+n,t); print(t,Image.open(f'in_mishaNI/{t}_a.png').getchannel('A').point(lambda v:255*(v>40)).getbbox())
