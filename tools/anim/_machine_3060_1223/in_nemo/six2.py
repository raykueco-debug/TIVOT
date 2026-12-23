# 尼莫 A 六槍（後座版）：就位 7＋每槍 4 格（開火→彈起→回落→回瞄）×6＋收回 8
from PIL import Image,ImageDraw
import numpy as np,json,cv2,os
from scipy import ndimage as nd
A='out/enemy_atk/nemo_dream_A_v2/frame_%02d.webp';Fr='out/enemy_atk/nemo_dream_KA_Bfront_12234/frame_%02d.webp';Bk='out/enemy_atk/nemo_dream_KA_Bback_12235/frame_%02d.webp'
D='out/export/nemo_dream_A_six_cut_2/';os.makedirs(D,exist_ok=True)
S=[A%i for i in (0,3,5,7,9,11,14)]
b1=[(Bk,0),(Bk,8),(Bk,9),(Bk,10)];b2=[(Bk,11),(Bk,3),(Bk,2),(Bk,10)];f1=[(Fr,0),(Fr,3),(Fr,8),(Fr,10)];f2=[(Fr,11),(Fr,8),(Fr,9),(Fr,10)]
for q in (b1,f1,b2,f1,b1,f1): S+=[p%i for p,i in q]
S+=[A%i for i in (41,43,45,47,49,51,53,55)]
for k,p in enumerate(S):
    im=np.array(Image.open(p).convert('RGBA'));l,n=nd.label(im[...,3]>8);s=nd.sum(im[...,3]>8,l,range(1,n+1))
    for j,v in enumerate(s,1):
        if v<600: im[l==j]=0
    if p==Bk%8: im[615:700,440:510]=np.array(Image.open(Bk%10).convert('RGBA'))[615:700,440:510]   # 腿上的橘色小火星
    if '_B' in p:                                   # 槍身泛紅 → 拉回槍鐵灰（暗部、偏紅、不是金邊也不是膚色）
        x=cv2.cvtColor((im[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB);L,a,b=x[...,0],x[...,1],x[...,2]
        box=np.zeros(L.shape,bool)
        if 'Bback' in p: box[60:470,190:400]=1
        else: box[250:620,280:520]=1
        m=(box&(L<48)&(a>7)&(b<a*1.6+4)).astype('float32');m=cv2.GaussianBlur(m,(0,0),1.2)
        x[...,1]=a*(1-m)+(3+(a-3)*.12)*m;x[...,2]=b*(1-m)+(2+(b-2)*.2)*m
        im[...,:3]=(cv2.cvtColor(x,cv2.COLOR_LAB2RGB).clip(0,1)*255).round()
    Image.fromarray(im).save(f'{D}frame_{k:02d}.webp','WEBP',quality=95)
json.dump({'src':[p.replace('out/enemy_atk/','') for p in S],'kept_index':list(range(len(S))),'holds':[1]*len(S),'fps':24},open(D+'export.json','w'),indent=0)
o=Image.new('RGB',(2100,1240),(80,80,90));d=ImageDraw.Draw(o)
for q,k in enumerate(range(7,31)):
    t=Image.open(f'{D}frame_{k:02d}.webp').crop((110,60,560,660)).resize((230,307));x,y=q%8*262,q//8*410;t=Image.open(f'{D}frame_{k:02d}.webp').crop((110,60,560,660)).resize((262,350));o.paste(t,(x,y),t);d.text((x+3,y+3),str(k)+(' FIRE' if q%4==0 else ''),fill='yellow')
o.save(r'C:/Users/Ray Ku/AppData/Local/Temp/claude/s/016603438596/scratchpad/x.png');print(len(S))
import sys;sys.path.insert(0,'.')
import export_preview;export_preview.write(D[:-1],24)
