"""步槍腰射示意（12-23 A.L. 示範）：人側身朝右、兩前臂交叉，右手機槍往後架過左肩，左手步槍從底下橫出。"""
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
limb([(640,860),(560,1150),(600,1440)],115,G); limb([(700,860),(800,1150),(780,1440)],105,G2)
place(o,key('mg_std.png'),(1240,385),(850,720),.62,-52)                 # 機槍：握把在右手，槍身往後上方架過左肩（頭的後面）
d=ImageDraw.Draw(o); d.rounded_rectangle((540,400,780,880),90,fill=G); d.ellipse((590,190,760,390),fill=G)
limb([(700,520),(690,720),(900,830)],72,BL)                             # 左臂（遠側）從底下穿出
place(o,F(key('kar_std.png')),(1344-985,385),(930,840),.66,-4)          # 步槍：左手握槍托頸，橫在腰前朝右
d=ImageDraw.Draw(o); d.ellipse((875,790,985,895),fill=BL)
limb([(620,480),(650,700),(850,720)],78,RD)                             # 右臂（近側）橫過胸前，疊在左臂上面
o.convert('RGB').save('pose_ref_rifle.png'); o.convert('RGB').resize((900,900)).save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/016603438596/scratchpad/m.jpg')
