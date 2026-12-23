"""尼莫 A／D／M 關鍵格擺進青幕 832x1104。比例取「靴子大小與待機差不多、略大一點（撲向鏡頭）」。用法：atk_pose.py <鍵> <圖> <縮放> <人物外框中心x> <最低點y>"""
import sys
from PIL import Image
k,f,s,cx,by=sys.argv[1],sys.argv[2],*map(float,sys.argv[3:6])
im=Image.open(f).convert('RGBA');b=im.getchannel('A').point(lambda v:255*(v>40)).getbbox()
t=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS);L=Image.new('RGBA',(832,1104))
L.paste(t,(round(cx-(b[0]+b[2])/2*s),round(by-b[3]*s)));
import numpy as np                                       # 顏色對齊待機 L7（natali rule 10：不對齊段接點會跳亮度）
r=np.array(Image.open('in_nemo/nemo_dream_L7.png').convert('RGB')).astype(float);rm=~((r[...,0]<90)&(r[...,1]>150)&(r[...,2]>150))
a=np.array(L).astype(float);m=a[...,3]>200
for c in range(3):
    x,y=a[...,c][m],r[...,c][rm];a[...,c]=np.clip((a[...,c]-x.mean())*np.clip(y.std()/x.std(),.94,1.06)+y.mean(),0,255)
print('L7',[round(r[...,c][rm].mean()) for c in range(3)]);L=Image.fromarray(a.astype('uint8'));bg=Image.new('RGBA',L.size,(0,255,255,255));bg.alpha_composite(L)
bg.convert('RGB').save(f'in_nemo/nemo_dream_{k}.png');print(k,L.getchannel('A').point(lambda v:255*(v>40)).getbbox())
