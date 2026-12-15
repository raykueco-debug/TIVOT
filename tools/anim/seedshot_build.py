"""寄生種子 16 顆（12-15）：GPT 的透明表 seedshot_4.png → seed_00~15.webp，逐顆把「重心→尖頭」轉成水平朝右。py tools/anim/seedshot_build.py"""
import numpy as np
from PIL import Image
S=Image.open('resources/enemy/_tree_dragon/seedbloom/seedshot_4.png').convert('RGBA')
for k in range(16):
    x,y=round(k%4*313.5),round(k//4*313.5); im=S.crop((x+1,y+1,x+313,y+313)); a=np.array(im)[...,3]>128; ys,xs=np.nonzero(a)
    t=xs.argmax(); ang=np.degrees(np.arctan2(ys[t]-ys.mean(),xs[t]-xs.mean())); c=Image.new('RGBA',(520,520)); c.alpha_composite(im,(104,104))
    p=np.array(c).astype(float); p[...,:3]*=p[...,3:]/255; r=[np.array(Image.fromarray(p[...,i].astype('f4')).rotate(ang,Image.BICUBIC)) for i in range(4)]; A=np.clip(r[3],0,255)
    o=np.dstack([np.clip(q/np.maximum(A,1)*255,0,255) for q in r[:3]]+[A]).astype('u1'); o[A<10]=0; o=Image.fromarray(o); o=o.crop(o.getbbox()); o.save(f'resources/effects/seedbloom/seed_{k:02d}.webp',quality=86,method=6); print(k,round(ang),o.size,end=' | ')
