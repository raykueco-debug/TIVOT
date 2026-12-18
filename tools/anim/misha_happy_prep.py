"""米夏 左右閃刺擊 HappyWan 用圖（12-17）：16:9 綠底 1920×1080；遊戲敵窗（寬 1.425p、高 1.54p、腳在 81.1%）整個包在畫布裡，左右各多半個人以上 → 閃出去不會有裁切線。"""
import io, contextlib
with contextlib.redirect_stdout(io.StringIO()): import misha_zig_prep as Z
from PIL import Image, ImageDraw
W,H=1920,1080; p=446*1.5; foot=573*1.5; win=(W/2-1.425*p/2,foot-.811*1.54*p,W/2+1.425*p/2,foot+.189*1.54*p); print('敵窗',[round(x) for x in win])
def put(im,s,ax,ay,tx,ty,n):
    y=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS); b=Image.new('RGBA',(W,H),(0,255,0,255)); o=Image.new('RGBA',(W,H)); o.paste(y,(round(tx-ax*s),round(ty-ay*s))); b.alpha_composite(o); b=b.convert('RGB'); b.save(f'in_misha/mishaHW_{n}.png'); return b
a=put(Z.P.A,p/1514,512,1523,W/2,foot,'A'); s=put(Z.S,.8,627,627,W/2,H/2,'S')
o=Image.new('RGB',(1600,450))
for i,x in enumerate((a,s)): x=x.copy(); ImageDraw.Draw(x).rectangle(win,outline=(255,0,0),width=6); o.paste(x.resize((800,450)),(i*800,0))
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/f.png')
