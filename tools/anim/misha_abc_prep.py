from PIL import Image; import sys, numpy as np
R='C:/Users/Ray Ku/Desktop/TIVOT/resources/'
A=Image.open(R+'enemy/man_misha.webp').convert('RGBA'); B=Image.open(R+'enemy/man_misha_attack_v2.webp').convert('RGBA'); C=Image.open(R+'_originals/enemy/man_misha_attack_C.png').convert('RGBA')
for n,x in zip('ABC',(A,B,C)):
    p=np.asarray(x); al=p[...,3]; s=(al>8)&(al<247); print(n,x.size,x.getchannel('A').point(lambda v:255*(v>30)).getbbox(),'角落',al[3,3],'近白%',round(100*((p[...,:3].min(2)>=235)&s).sum()/max(1,s.sum()),2))
W,H=2100,1890; OUT=(1680,1512)
def put(x,s,ax,ay,tx,ty):   # 圖上 (ax,ay) 放到畫布 (tx,ty)
    y=x.resize((round(x.width*s),round(x.height*s)),Image.LANCZOS); c=Image.new('RGBA',(W,H)); c.paste(y,(round(tx-ax*s),round(ty-ay*s))); return c
P=dict(A=put(A,.82,512,1528,1130,1700), B=put(B,1.0,760,1235,1180,1765), C=put(C,1.03,750,1200,1180,1765))
o=Image.new('RGB',(1800,540),(60,110,90))
for i,(k,v) in enumerate(P.items()):
    print(k,v.getchannel('A').point(lambda q:255*(q>30)).getbbox()); v=v.resize(OUT,Image.LANCZOS); v.save(f'in_misha/mishaABC_{k}.png'); t=v.resize((600,540)); o.paste(t,(i*600,0),t)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/f.png')
