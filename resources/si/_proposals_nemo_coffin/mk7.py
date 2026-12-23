import math,numpy as np
from PIL import Image,ImageDraw
S=1664/1024; a=Image.open('gem3.png').convert('RGB'); d=ImageDraw.Draw(a)
sc=lambda P:[(x*S,y*S) for x,y in P]
# 擦掉棺外舊鍊（只擦白底上的那段）
d.polygon(sc([(168,512),(322,440),(329,446),(326,470),(182,536),(170,536)]),fill='white')
d.polygon(sc([(690,346),(700,352),(845,448),(836,470),(822,462),(692,372)]),fill='white')
n=np.array(a); bg=(n.min(2)>238)
ys,xs=np.mgrid[:a.height,:a.width]
R=[(152,543),(861,470)]
ok=bg.copy()
for x,y in R: ok|=((xs-x*S)**2+(ys-(y-6)*S)**2)<(17*S)**2
o=a.convert('RGBA')
def chain(p,q,w):
    p=(p[0]*S,p[1]*S);q=(q[0]*S,q[1]*S); w=int(w*S); l=Image.new('RGBA',a.size); L=math.dist(p,q); k0=round(L/(w*.47)); g=math.degrees(math.atan2(q[1]-p[1],q[0]-p[0]))
    for k in list(range(1,k0+1,2))+list(range(0,k0+1,2)):
        x=p[0]+(q[0]-p[0])*k/k0; y=p[1]+(q[1]-p[1])*k/k0; t=Image.new('RGBA',(160,160)); e=ImageDraw.Draw(t)
        if k%2: e.ellipse((10,42,150,118),outline=(20,18,22,255),width=25); e.ellipse((14,46,146,114),outline=(84,82,90,255),width=17); e.arc((18,50,142,110),190,300,fill=(150,148,158,255),width=5)
        else: e.rounded_rectangle((22,66,138,94),13,fill=(20,18,22,255)); e.rounded_rectangle((26,70,134,90),9,fill=(84,82,90,255)); e.line((40,76,120,76),fill=(150,148,158,255),width=5)
        l.alpha_composite(t.rotate(-g,resample=3).resize((w,w),1),(int(x-w/2),int(y-w/2)))
    A=np.array(l); A[...,3]=np.where(ok,A[...,3],0); o.alpha_composite(Image.fromarray(A))
chain((405,452),(152,543),50); chain((640,275),(861,470),50)
o=o.convert('RGB'); o.save('mock7.png'); o.crop((0,int(230*S),1664,int(880*S))).resize((1500,952)).save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/016603438596/scratchpad/m.jpg')
