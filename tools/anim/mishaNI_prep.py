"""夢魘米夏 A＝衝臉（12-17）：遊戲敵窗 832×896 青幕關鍵格 → in_mishaNI/{A,T,F,F2}.png。A＝待機第 0 格、照遊戲取景（scale 1.148／shiftY -0.0317／pos 43.6%）。"""
from PIL import Image; import json
W,H=832,896; R='C:/Users/Ray Ku/Desktop/TIVOT/resources/'; O=R+'_originals/enemy/misha_ni_atk/'
def put(im,s,x,y,n):
    q=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS); t=Image.new('RGBA',(W,H)); t.paste(q,(round(x),round(y))); t.save(f'in_mishaNI/{n}_a.png')
    b=Image.new('RGBA',(W,H),(0,255,255,255)); b.alpha_composite(t); b.convert('RGB').save(f'in_mishaNI/{n}.png'); return b
d=R+'enemy/anim/man_misha_ni_idle_v1/'; bx=json.load(open(d+'anim.json'))['box']; i0=Image.open(d+'frame_00.webp').convert('RGBA'); full=Image.new('RGBA',(1024,1536)); full.paste(i0.resize((bx[2],bx[3])),(bx[0],bx[1]))
k=1.148; s=k*H/1536; A=put(full,s,(1-k)/2*W+(k*W-1024*s)*.436,((1-k)/2-.0317)*H,'A')
t=Image.open(O+'trans_reach.png').convert('RGBA'); T=put(t,.62,416-520*.62,823-1480*.62,'T')
f=Image.open(O+'misha_ni_B_v5.png').convert('RGBA'); s=.83; F=put(f,s,(W-1024*s)/2,-230*s,'F'); s=.95; F2=put(f,s,W/2-540*s,448-760*s,'F2')
o=Image.new('RGB',(W*2,H//2))
for i,x in enumerate((A,T,F,F2)): o.paste(x.convert('RGB').resize((W//2,H//2)),(i*W//2,0))
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/nip.png')
