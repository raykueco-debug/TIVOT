import math,numpy as np,cv2
from PIL import Image,ImageDraw,ImageChops
a=Image.open('j.png').convert('RGBA'); A=a.getchannel('A').copy()
old=[((410,274),(560,378)),((560,378),(712,462)),]
out=[((112,608),(328,408)),((716,466),(922,514))]
m=Image.new('L',a.size); d=ImageDraw.Draw(m)
for p,q in old: d.line([p,q],fill=255,width=30)
d.ellipse((394,260,424,290),fill=255)
rgb=np.array(a.convert('RGB')); rgb=cv2.inpaint(rgb[...,::-1].copy(),np.array(m),4,cv2.INPAINT_TELEA)[...,::-1]
e=ImageDraw.Draw(A)
for p,q in out: e.line([p,q],fill=0,width=34)
# 棺頂與人不能被橡皮擦吃掉：只擦棺頂線以上、人外側
keep=Image.new('L',a.size); k=ImageDraw.Draw(keep)
k.polygon([(20,632),(290,582),(290,700),(20,700)],fill=255); k.polygon([(722,536),(930,508),(1000,540),(722,700)],fill=255)
A=ImageChops.lighter(A,ImageChops.darker(keep,a.getchannel('A')))
base=Image.fromarray(rgb).convert('RGBA'); base.putalpha(A)
def chain(p,q,w=58):
    l=Image.new('RGBA',a.size); L=math.dist(p,q); n=max(2,round(L/(w*.42))); g=math.degrees(math.atan2(q[1]-p[1],q[0]-p[0]))
    for k in list(range(1,n+1,2))+list(range(0,n+1,2)):
        x=p[0]+(q[0]-p[0])*k/n; y=p[1]+(q[1]-p[1])*k/n; t=Image.new('RGBA',(160,160)); e=ImageDraw.Draw(t)
        if k%2: e.ellipse((20,46,140,114),outline=(24,22,26,255),width=26); e.ellipse((26,52,134,108),outline=(84,80,88,255),width=14)
        else: e.rounded_rectangle((20,66,140,94),14,fill=(24,22,26,255)); e.rounded_rectangle((26,72,134,88),8,fill=(84,80,88,255))
        l.alpha_composite(t.rotate(-g,resample=3).resize((w,w),1),(int(x-w/2),int(y-w/2)))
    return l
o=Image.new('RGBA',a.size,(255,255,255,255)); o.alpha_composite(base)
man=A.point(lambda v:255 if v>60 else 0); mm=ImageDraw.Draw(man); mm.polygon([(0,560),(298,560),(298,720),(0,720)],fill=0); mm.polygon([(722,440),(1024,440),(1024,560),(722,560)],fill=0)
for p,q in(((103,626),(345,472)),((886,533),(680,330))):
    l=chain(p,q); l.putalpha(ImageChops.multiply(l.getchannel('A'),ImageChops.invert(man))); o.alpha_composite(l)
o.alpha_composite(chain((652,280),(396,446)))
o.convert('RGB').save('mock4.png'); o.convert('RGB').crop((0,200,1024,950)).save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/016603438596/scratchpad/m.jpg')
