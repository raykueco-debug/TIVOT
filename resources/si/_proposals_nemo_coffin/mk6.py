from PIL import Image,ImageDraw,ImageChops
a=Image.open('m0.png').convert('RGBA'); al=a.getchannel('A')
P=Image.new('L',a.size); d=ImageDraw.Draw(P)
d.rectangle((0,0,1024,440),fill=255); d.rectangle((0,862,1024,1536),fill=255)
d.polygon([(290,440),(288,470),(280,505),(262,532),(250,580),(262,592),(240,612),(213,692),(203,738),(192,765),(168,765),(160,800),(135,870),(205,870),(262,846),(274,790),(272,765),(250,738),(258,722),(300,625),(322,604),(345,590),(358,560),(392,470),(420,440)],fill=255)
d.polygon([(640,440),(735,440),(748,470),(752,490),(787,545),(788,582),(778,592),(800,690),(830,745),(832,765),(862,766),(872,810),(895,870),(815,870),(765,815),(752,770),(775,745),(768,700),(735,612),(692,602),(686,560),(643,490)],fill=255)
d.polygon([(392,430),(735,430),(646,470),(640,490),(645,560),(662,600),(708,712),(655,757),(657,800),(665,870),(350,870),(362,790),(372,730),(355,748),(318,710),(385,570),(412,500),(393,470)],fill=255)
# 鍊子棺外段在 440 以上也清掉
M=ImageChops.multiply(P,al); e=ImageDraw.Draw(M)
man=a.copy(); man.putalpha(M)
import numpy as np, math
g0=Image.open('gun_std.png').convert('RGBA'); n=np.array(g0); mn=n[...,:3].min(2)
f=Image.fromarray(np.where(mn>236,255,0).astype('uint8')).copy()
for xy in((2,2),(700,335),(1341,2),(2,753)):
    if f.getpixel(xy)==255: ImageDraw.floodfill(f,xy,128)
n[...,3]=np.where(np.array(f)==128,0,255); n[...,:3]=np.clip(n[...,:3]*np.array([.86,.80,.86]),0,255); g0=Image.fromarray(n)
def guns(man):
    for side in(0,1):
        k=0.19; th=79; big=Image.new('RGBA',(1600,1600)); big.alpha_composite(g0,(100,465))
        r=big.rotate(th,resample=3).resize((int(1600*k),)*2,1); cx=205
        if side: r=r.transpose(0); cx=1024-205+1
        lay=Image.new('RGBA',man.size); lay.alpha_composite(r,(int(cx-800*k),int(855-800*k)))
        b=(110,750,285,975) if not side else (742,750,920,975)
        c=np.array(man.crop(b)); R,G,B=[c[...,i].astype(int) for i in range(3)]
        skin=(R>165)&(R-B>12)&(R-B<95)&(G>110); c[...,3]=np.where(skin,c[...,3],0)
        hand=Image.new('RGBA',man.size); hand.paste(Image.fromarray(c),b[:2])
        keep=man.getchannel('A').copy(); ImageDraw.Draw(keep).rectangle(b,fill=0); man.putalpha(keep)
        man.alpha_composite(lay); man.alpha_composite(hand)
guns(man)
# 槍棺層：人遮住的地方用棺色補平
F=[(135,640),(985,565),(992,755),(140,850)]
cof=Image.new('RGBA',a.size); q=ImageDraw.Draw(cof)
q.polygon([(40,625),(935,530),(985,560),(135,650)],fill=(58,56,62,255)); q.polygon([(130,648),(985,560),(992,756),(140,850)],fill=(38,36,40,255))
box=Image.new('L',a.size); ImageDraw.Draw(box).polygon([(30,612),(130,600),(130,580),(178,580),(178,596),(840,535),(845,515),(895,515),(895,530),(940,525),(990,555),(996,758),(110,852),(36,825)],fill=255)
v=ImageChops.multiply(ImageChops.multiply(box,al),ImageChops.invert(P)); t=a.copy(); t.putalpha(v); cof.alpha_composite(t)
import sys
S=float(sys.argv[1]) if len(sys.argv)>1 else 1.3; m=0.84
# 人縮到 m，棺相對人放大 S；棺心對腰後
W,H=1024,1536; o=Image.new('RGBA',(W,H),(255,255,255,255))
cs=m*S; cc=(515,690); target=(512,60+690*m+10)
ch=m*1.38; c2=cof.resize((int(W*cs),int(H*ch)),1); o.alpha_composite(c2,(max(0,int(target[0]-cc[0]*cs)),int(target[1]-cc[1]*ch))) if target[0]-cc[0]*cs>=0 else o.alpha_composite(c2,(0,int(target[1]-cc[1]*ch)),(int(cc[0]*cs-target[0]),0))
import math
def chain(p,q,w=46):
    L=math.dist(p,q); k0=max(2,round(L/(w*.42))); g=math.degrees(math.atan2(q[1]-p[1],q[0]-p[0]))
    for k in list(range(1,k0+1,2))+list(range(0,k0+1,2)):
        x=p[0]+(q[0]-p[0])*k/k0; y=p[1]+(q[1]-p[1])*k/k0; t=Image.new('RGBA',(160,160)); e=ImageDraw.Draw(t)
        if k%2: e.ellipse((20,46,140,114),outline=(24,22,26,255),width=26); e.ellipse((26,52,134,108),outline=(84,80,88,255),width=14)
        else: e.rounded_rectangle((20,66,140,94),14,fill=(24,22,26,255)); e.rounded_rectangle((26,72,134,88),8,fill=(84,80,88,255))
        o.alpha_composite(t.rotate(-g,resample=3).resize((w,w),1),(int(x-w/2),int(y-w/2)))
chain((153,542),(400,410)); chain((862,470),(660,340))
m2=man.resize((int(W*m),int(H*m)),1); o.alpha_composite(m2,(int((W-W*m)/2),60))
o.convert('RGB').save('mock5.png'); o.convert('RGB').save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/016603438596/scratchpad/m.jpg')
