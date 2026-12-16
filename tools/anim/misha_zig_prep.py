"""米夏 左右閃逼近＋刺擊 關鍵格（12-16，照插圖 038_mishasting 的節奏）：待機 → 左閃(遠) → 右閃(中) → 左閃(近) → 刺。刺＝待 GPT 出圖。1120×1008 綠底。"""
import io, contextlib
with contextlib.redirect_stdout(io.StringIO()): import misha_side_prep as P
from PIL import Image
W,H=1120,1008
def put(im,s,ax,ay,tx,ty,n):
    y=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS); o=Image.new('RGBA',(W*3,H*3)); o.paste(y,(round(W+tx-ax*s),round(H+ty-ay*s))); o=o.crop((W,H,2*W,2*H)); b=Image.new('RGBA',(W,H),(0,255,0,255)); b.alpha_composite(o); b.convert('RGB').save(f'in_misha/mishaZG_{n}.png'); return o
L,R=P.tone(P.L),P.tone(P.Rr); c=W/2
v=[put(P.A,.50,512,1523,c,830,'A'),put(L,.80,430,678,c-230,820,'Z1'),put(R,1.02,603,672,c+220,880,'Z2'),put(L,1.2,430,678,c-60,960,'Z3')]
o=Image.new('RGB',(4*480,432),(60,110,90))
for i,x in enumerate(v): q=x.resize((480,432),Image.LANCZOS); o.paste(q,(i*480,0),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/f.png')
# 第 5 格 刺擊（GPT 綠底 1254²）：去綠、校色對齊待機，頭要比 Z3 大一點
import numpy as np
g=np.asarray(Image.open(P.R+'_originals/enemy/man_misha_sting_v1_green.png').convert('RGB')).astype('float32'); bg=np.median(g[:30,600:640].reshape(-1,3),0)
al=1-np.clip((g[...,1]-np.maximum(g[...,0],g[...,2]))/(bg[1]-max(bg[0],bg[2])),0,1); al=np.where(al<.04,0,np.where(al>.96,1,al)); c=((g-(1-al[...,None])*bg)/np.maximum(al[...,None],.05)).clip(0,255)
S=P.tone(Image.fromarray(np.dstack([c*(al[...,None]>0),al*255]).round().astype('uint8')))
s=put(S,.79,627,627,W/2,502,'S'); o=Image.new('RGB',(960,432),(60,110,90))
for i,x in enumerate((v[3],s)): q=x.resize((480,432),Image.LANCZOS); o.paste(q,(i*480,0),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/f.png')
