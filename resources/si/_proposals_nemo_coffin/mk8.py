import math,numpy as np
from PIL import Image,ImageDraw,ImageChops
src=open('mk6.py',encoding='utf-8').read()
exec(src[:src.index("import numpy as np")])       # 取得 a, al, P, M, man（人物層）
exec(src[src.index("# 槍棺層"):src.index("import sys")])   # cof（棺層）
CW,CH,OX,OY=1280,1920,128,170
def key(f):
    g=Image.open(f).convert('RGBA'); n=np.array(g); m=Image.fromarray(np.where(n[...,:3].min(2)>236,255,0).astype('uint8')).copy()
    for xy in((2,2),(1341,2),(2,753),(1341,753),(850,340 if 'mg' in f else 2),(905,430)):
        if m.getpixel(xy)==255: ImageDraw.floodfill(m,xy,128)
    n[...,3]=np.where(np.array(m)==128,0,255); return Image.fromarray(n)
def place(g,grip,k,th,at,flip):
    R=1500; b=Image.new('RGBA',(2*R,2*R)); b.alpha_composite(g,(R-grip[0],R-grip[1])); s=int(2*R*k)
    r=b.rotate(th,resample=3).resize((s,s),1); r=r.transpose(0) if flip else r
    l=Image.new('RGBA',(CW,CH)); x,y=int(at[0]+OX-s/2),int(at[1]+OY-s/2); l.alpha_composite(r.crop((max(0,-x),max(0,-y),s,s)),(max(0,x),max(0,y))); return l
def full(i): l=Image.new('RGBA',(CW,CH)); l.alpha_composite(i,(OX,OY)); return l
hands=Image.new('RGBA',man.size)
for b in((110,750,285,975),(742,750,920,975)):
    c=np.array(man.crop(b)); R_,G,B=[c[...,i].astype(int) for i in range(3)]
    c[...,3]=np.where((R_>165)&(R_-B>12)&(R_-B<95)&(G>110),c[...,3],0)
    c[88:,:,3]=0                                    # 扣扳機的食指不要
    hands.paste(Image.fromarray(c),b[:2]); k=man.getchannel('A').copy(); ImageDraw.Draw(k).rectangle(b,fill=0); man.putalpha(k)
o=Image.new('RGBA',(CW,CH),(255,)*4); o.alpha_composite(full(cof))
def chain(p,q,w=62):
    L=math.dist(p,q); k0=round(L/(w*.47)); g=math.degrees(math.atan2(q[1]-p[1],q[0]-p[0]))
    for k in list(range(1,k0+1,2))+list(range(0,k0+1,2)):
        x=p[0]+(q[0]-p[0])*k/k0+OX; y=p[1]+(q[1]-p[1])*k/k0+OY; t=Image.new('RGBA',(160,160)); e=ImageDraw.Draw(t)
        if k%2: e.ellipse((10,42,150,118),outline=(20,18,22,255),width=25); e.ellipse((14,46,146,114),outline=(84,82,90,255),width=17)
        else: e.rounded_rectangle((22,66,138,94),13,fill=(20,18,22,255)); e.rounded_rectangle((26,70,134,90),9,fill=(84,82,90,255))
        o.alpha_composite(t.rotate(-g,resample=3).resize((w,w),1),(int(x-w/2),int(y-w/2)))
chain((392,465),(153,592)); chain((655,262),(868,545))
o.alpha_composite(place(key('mg_std.png'),(1272,392),.60,70,(236,800),False))
o.alpha_composite(place(key('kar_std.png'),(1010,385),.70,66,(792,800),True))
o.alpha_composite(full(man)); o.alpha_composite(full(hands))
o=o.convert('RGB').resize((1024,1536),1); o.save('mock8.png'); o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/016603438596/scratchpad/m.jpg')
