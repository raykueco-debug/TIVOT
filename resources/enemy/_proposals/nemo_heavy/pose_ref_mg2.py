"""重機槍架法示意（12-23 A.L. 示範）：人側身朝左、機槍在腰、左手從槍管下面托著，同一隻手握的步槍豎起、槍口朝上，與機槍交叉。"""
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

limb([(960,850),(850,1150),(900,1440)],105,G2)
limb([(960,470),(1010,650),(1010,770)],78,RD)                                  # 右臂（遠側）：右髖旁握機槍尾端
d.rounded_rectangle((860,400,1110,880),90,fill=G); limb([(1030,850),(1120,1150),(1090,1440)],115,G); d.ellipse((840,170,1010,380),fill=G)
R=key('kar_std.png'); d=ImageDraw.Draw(o)
place(o,R,(985,385),(690,880),.62,-72)                                         # 步槍：左手握槍托頸，槍口朝上微往左倒（在機槍後面）
place(o,key('mg_std.png'),(1240,385),(1030,760),.62,3)                        # 機槍：腰的高度，往左前微微朝下
d=ImageDraw.Draw(o); limb([(1050,480),(1100,760),(770,850)],72,BL); d.ellipse((660,780,780,895),fill=BL)   # 左臂：從下面托住槍管，同一隻手握步槍
d.ellipse((985,700,1090,815),fill=RD)   # 右手：機槍尾端木握把，露在鏡頭這側
o.convert('RGB').save('C:/Users/Ray Ku/Desktop/TIVOT/resources/enemy/_proposals/nemo_heavy/pose_ref_mg2.png'); o.convert('RGB').resize((900,900)).save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/016603438596/scratchpad/m.jpg')
