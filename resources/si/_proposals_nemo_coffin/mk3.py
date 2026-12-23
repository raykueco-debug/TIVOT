import math
from PIL import Image,ImageDraw
a=Image.open('j.png').convert('RGBA'); d=ImageDraw.Draw(a)
arm=a.crop((640,330,712,400))
# 拿掉棺外的舊鍊
d.polygon([(100,618),(92,598),(300,412),(326,402),(331,425),(306,446),(128,612)],fill=(0,0,0,0))
d.polygon([(716,452),(900,500),(903,516),(716,486)],fill=(0,0,0,0))
# 手臂上那段用袖子蓋掉
a.alpha_composite(arm.resize((72,66)),(638,406)); 
def chain(p,q,layer):
    L=math.dist(p,q); n=round(L/19); g=math.degrees(math.atan2(q[1]-p[1],q[0]-p[0]))
    for k in list(range(1,n+1,2))+list(range(0,n+1,2)):
        x=p[0]+(q[0]-p[0])*k/n; y=p[1]+(q[1]-p[1])*k/n; t=Image.new('RGBA',(160,160)); e=ImageDraw.Draw(t)
        if k%2: e.ellipse((20,44,140,116),outline=(24,22,26,255),width=26); e.ellipse((26,50,134,110),outline=(84,80,88,255),width=14)
        else: e.rounded_rectangle((20,66,140,94),14,fill=(24,22,26,255)); e.rounded_rectangle((26,72,134,88),8,fill=(84,80,88,255))
        t=t.rotate(-g,resample=3).resize((44,44),1); layer.alpha_composite(t,(int(x-22),int(y-22)))
# 身後兩段：先畫鍊再疊人
o=Image.new('RGBA',a.size,(255,255,255,255)); b=Image.new('RGBA',a.size)
chain((112,606),(372,300),b); chain((922,512),(640,428),b)
m=a.getchannel('A').point(lambda v:255 if v>60 else 0)
cof=ImageDraw.Draw(m); cof.polygon([(60,560),(300,560),(300,640),(60,660)],fill=0); cof.polygon([(735,440),(1000,440),(1000,540),(735,540)],fill=0)
o.alpha_composite(a); k=Image.new('RGBA',a.size); k.paste(b,(0,0)); 
from PIL import ImageChops
k.putalpha(ImageChops.multiply(b.getchannel('A'),ImageChops.invert(m))); o.alpha_composite(k)
o.convert('RGB').save('mock3.png'); o.convert('RGB').crop((0,200,1024,950)).save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/016603438596/scratchpad/m.jpg')
