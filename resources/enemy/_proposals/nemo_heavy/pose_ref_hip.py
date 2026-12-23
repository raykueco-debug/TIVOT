"""側身腰射尾格示意（12-24）：右腳在前小步、胸口朝畫面右、右臂(紅)抱機槍架過左肩、左臂(藍)從底下穿出單手腰射，槍口對鏡頭放大。"""
import numpy as np
from PIL import Image,ImageDraw
D='C:/Users/Ray Ku/Desktop/TIVOT/resources/SI/_proposals_nemo_coffin/'
def key(f):
    g=Image.open(D+f).convert('RGBA'); n=np.array(g); m=Image.fromarray(np.where(n[...,:3].min(2)>236,255,0).astype('uint8')).copy()
    for xy in((2,2),(1341,2),(2,753),(1341,753)):
        if m.getpixel(xy)==255: ImageDraw.floodfill(m,xy,128)
    n[...,3]=np.where(np.array(m)==128,0,255); return Image.fromarray(n)
def place(o,g,pt,at,k,th):
    R=1500; b=Image.new('RGBA',(2*R,2*R)); b.alpha_composite(g,(R-pt[0],R-pt[1])); s=int(2*R*k); r=b.rotate(th,resample=3).resize((s,s),1)
    x,y=int(at[0]-s/2),int(at[1]-s/2); l=Image.new('RGBA',o.size); l.alpha_composite(r.crop((max(0,-x),max(0,-y),s,s)),(max(0,x),max(0,y))); o.alpha_composite(l)
o=Image.new('RGBA',(1536,1536),(255,)*4); d=ImageDraw.Draw(o)
def limb(p,w,c):
    for a,b in zip(p,p[1:]): d.line((*a,*b),fill=c,width=w)
    for a in p: d.ellipse((a[0]-w/2,a[1]-w/2,a[0]+w/2,a[1]+w/2),fill=c)
G=(176,180,190,255);G2=(150,154,166,255);BL=(80,130,220,255);RD=(225,110,90,255)

F=lambda g:g.transpose(0)

limb([(760,860),(850,1100),(900,1330)],92,G2)                           # 左腿（後）
limb([(640,860),(600,1160),(560,1440)],125,G); d.ellipse((440,1400,650,1500),fill=G)   # 右腿（前）
place(o,key('mg_std.png'),(1240,385),(850,720),.62,-52)
d=ImageDraw.Draw(o); d.rounded_rectangle((540,400,780,880),90,fill=G); d.ellipse((580,190,750,390),fill=G)
limb([(700,520),(690,720),(860,820)],72,BL)
W=(150,92,50,255);M=(60,64,70,255)
d.polygon([(800,790),(800,850),(1000,905),(1000,775)],fill=W); d.polygon([(1000,790),(1000,895),(1150,945),(1150,765)],fill=M)
d.ellipse((1075,765,1255,945),fill=M); d.ellipse((1125,815,1205,895),fill=(15,15,18,255))
d.ellipse((835,765,945,875),fill=BL)
limb([(620,480),(650,690),(850,700)],78,RD)
o.convert('RGB').save('pose_ref_hip.png'); o.convert('RGB').resize((700,700)).save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/016603438596/scratchpad/m.jpg')
