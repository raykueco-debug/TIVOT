import math,numpy as np
from scipy.interpolate import splprep,splev
from PIL import Image,ImageDraw
a=Image.open('hv1.png').convert('RGBA')
P=np.array([(205,985),(245,1020),(316,1032),(420,1010),(573,932),(667,880),(756,806),(850,722)],float).T
tck,_=splprep(P,s=60); u=np.linspace(0,1,2000); X,Y=splev(u,tck); L=np.concatenate([[0],np.cumsum(np.hypot(np.diff(X),np.diff(Y)))])
b=Image.new('RGBA',a.size); K=4
def cart():
    W,H=16*K,56*K; t=Image.new('RGBA',(80*K,80*K)); d=ImageDraw.Draw(t); x,y=40*K,40*K; w=6.2*K
    d.rounded_rectangle((x-w,y-8*K,x+w,y+27*K),2*K,fill=(196,146,62,255),outline=(40,26,16,255),width=int(1.3*K))
    d.polygon([(x-w,y-8*K),(x-w*.62,y-13*K),(x+w*.62,y-13*K),(x+w,y-8*K)],fill=(196,146,62,255),outline=(40,26,16,255))
    d.polygon([(x-w*.6,y-13*K),(x-w*.45,y-21*K),(x,y-28*K),(x+w*.45,y-21*K),(x+w*.6,y-13*K)],fill=(158,98,66,255),outline=(40,26,16,255))
    d.line((x-w*.35,y-6*K,x-w*.35,y+24*K),fill=(246,214,140,255),width=int(1.6*K)); d.line((x-w,y+23*K,x+w,y+23*K),fill=(40,26,16,255),width=K)
    d.rectangle((x-8*K,y-2*K,x+8*K,y+13*K),fill=(122,112,88,255)); d.line((x-8*K,y-2*K,x+8*K,y-2*K),fill=(40,34,26,255),width=K); d.line((x-8*K,y+13*K,x+8*K,y+13*K),fill=(40,34,26,255),width=K)
    return t
C=cart(); n=int(L[-1]//15)
for i in range(n+1):
    s=np.interp(i*L[-1]/n,L,u); x,y=splev(s,tck); dx,dy=splev(s,tck,der=1); g=math.degrees(math.atan2(dy,dx))
    r=C.rotate(-g,resample=3).resize((80,80),1); b.alpha_composite(r,(int(x-40),int(y-40)))
o=Image.new('RGBA',a.size,(255,)*4); o.alpha_composite(b); o.alpha_composite(a)
o.convert('RGB').save('mock9.png'); o.convert('RGB').crop((0,600,1024,1400)).save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/016603438596/scratchpad/m.jpg')
