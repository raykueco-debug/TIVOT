"""米夏 D（延時）交件：A.L. 剪的 misha_abc_hailuo_v1_cut（海螺片 8 格）→ resources/enemy/anim/man_misha_delay_v1/。
幾何：海螺第 0 格人物外框 (264,178)-(599,689) 對到立繪 (6,8)-(1019,1523)；顏色補到遊戲待機第 0 格；刀光去紫、碰畫面邊的地方羽化。"""
from PIL import Image
import numpy as np, cv2, glob, json, os
T='C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/'; d=T+'export/misha_abc_hailuo_v1_cut/'; o='resources/enemy/anim/man_misha_delay_v1/'
S=1515/511; OX,OY=512.5-431.5*S,8-178*S
L=lambda a:cv2.cvtColor((a[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB)
def st(p): a=np.asarray(Image.open(p).convert('RGBA')); return L(a)[a[...,3]>220].mean(0)
D=st('resources/enemy/anim/man_misha_idle_v1/frame_00.webp')-st(T+'enemy_atk/misha_abc_hailuo_v1/frame_000.webp'); print('補色',D.round(1)); D=np.clip(D,-6,6)
e=json.load(open(d+'export.json')); F=[Image.open(f).convert('RGBA') for f in sorted(glob.glob(d+'frame_*.webp'))]; assert len(F)==sum(e['holds'])
H,W=768,768; X,Y=np.meshgrid(np.arange(W),np.arange(H)); edge=np.clip(np.minimum(np.minimum(X,W-1-X),Y)/28,0,1)
b=[f.getchannel('A').point(lambda v:255*(v>10)).getbbox() for f in F]; x0,y0,x1,y1=min(q[0] for q in b),min(q[1] for q in b),max(q[2] for q in b),max(q[3] for q in b)
box=[round(x0*S+OX,1),round(y0*S+OY,1),round((x1-x0)*S,1),round((y1-y0)*S,1)]; px=[x1-x0,y1-y0]; os.makedirs(o,exist_ok=True)
for i,f in enumerate(F):
    a=np.asarray(f).copy(); l=L(a); hi=np.clip((l[...,0]-72)/14,0,1); 
    if i in (3,4): l[...,1:]*=(1-.7*hi)[...,None]   # 刀光偏紫 → 中性銀白
    l=l+D*(1-.5*hi)[...,None]; a[...,:3]=(np.clip(cv2.cvtColor(l.astype('float32'),cv2.COLOR_LAB2RGB),0,1)*255).round()
    if i in (3,4,5): a[...,3]=(a[...,3]*edge).round()
    a[...,:3][a[...,3]==0]=0; Image.fromarray(a).crop((x0,y0,x1,y1)).save(f'{o}frame_{i:02d}.webp',quality=90,method=6)
json.dump({'canvas':[1024,1536],'box':box,'frames':len(F),'fps':e['fps'],'loop':False,'px':px},open(o+'anim.json','w')); print(len(F),box,px)
idle=Image.open('resources/enemy/anim/man_misha_idle_v1/frame_00.webp').convert('RGBA').resize((1045,1538)); s=Image.new('RGB',(9*420,640),(70,80,95)); k=.36
for i in range(9):
    c=Image.new('RGBA',(2300,1900)); q=idle if i==0 else Image.open(f'{o}frame_{i-1:02d}.webp').convert('RGBA').resize((round(box[2]),round(box[3])))
    c.alpha_composite(q,((795,186) if i==0 else (round(box[0])+800,round(box[1])+200))); c=c.resize((round(2300*.3),round(1900*.3))); s.paste(c,(i*420-110,30),c)
s.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/f.png')
