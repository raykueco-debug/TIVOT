"""格擋圖 v3 的刀身換成日本刀弧度當 GPT 引導圖：抹掉舊刀身 → 沿刀柄延長的單一圓弧畫等寬微彎的刀（刃朝上、背朝下）。"""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, cv2, math, sys
D='resources/enemy/_misha_battle/'; S=r'C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/'
a=np.asarray(Image.open(D+'misha_guard2h_v3.png').convert('RGB')).copy()
OLD=[(384,436),(480,428),(600,404),(740,352),(850,324),(930,312),(1014,322),(1012,330),(930,344),(850,366),(740,396),(600,438),(480,464),(384,474)]
m=Image.new('L',(1024,1536),0); ImageDraw.Draw(m).polygon(OLD,fill=255); m=np.asarray(m.filter(ImageFilter.MaxFilter(5)))
a=cv2.inpaint(a,m,5,cv2.INPAINT_TELEA)
x,y=384.,455.; L=600; A0,A1=7.5,0.5; pts=[]
for i in range(L+1): th=math.radians(A0+(A1-A0)*i/L); pts.append((x,y,th)); x+=math.cos(th); y-=math.sin(th)
def side(h,a=0,b=L): return [(p[0]-math.sin(p[2])*h,p[1]-math.cos(p[2])*h) for p in pts[a:b+1]]   # h>0＝上（刃）
K=4; im=Image.new('RGBA',(1024*K,1536*K),(0,0,0,0)); d=ImageDraw.Draw(im); P=lambda q:[(u*K,v*K) for u,v in q]
H=lambda i:13-2.5*i/L
def band(f,g,n=L): return P([ (side(f(i),i,i)[0]) for i in range(n+1)]+[(side(g(i),i,i)[0]) for i in range(n,-1,-1)])
tip=L-26; k=lambda i:0 if i<=tip else ((i-tip)/26)**1.6      # 切先：刃側收向刀背
top=lambda i:H(i)-k(i)*2*H(i); bot=lambda i:-H(i)
d.polygon(band(lambda i:top(i)+2,lambda i:bot(i)-2),fill=(46,42,54,255))
d.polygon(band(top,bot),fill=(176,180,194,255))
d.polygon(band(top,lambda i:min(top(i),H(i)*.35)),fill=(238,240,248,255))          # 刃文（亮）
d.polygon(band(lambda i:min(top(i),bot(i)+H(i)*.75),bot),fill=(128,130,150,255))   # 棟側（暗）
im=im.resize((1024,1536),Image.LANCZOS); o=Image.fromarray(a).convert('RGBA'); o.alpha_composite(im); print('刀尖',pts[-1][:2]); o.convert('RGB').save(S+'guard_guide.png')
o.crop((130,180,1024,720)).convert('RGB').save(S+'f.png')
