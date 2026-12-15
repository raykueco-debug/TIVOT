"""擊敗的爪痕層：從定案關鍵格 treeliftA_down2_scene_v2（地板與遊戲平台逐格對齊）取出兩組刮痕 → mon_tree_dragon_lift_gouge.webp（768×832 敵窗，其餘透明）。
關鍵格上被爪子壓住的那一小段，沿透視線（消失點 386,457）從下面的刮痕折回去補滿到平台邊。"""
from PIL import Image
import numpy as np, cv2
W,H,HY=768,832,586; k=1396/1204*.55
s=cv2.imread('resources/enemy/_tree_dragon/lift_roar/treeliftA_down2_scene_v2.png')[:,:,::-1]
s=cv2.warpAffine(s,np.float32([[k,0,0],[0,k,HY-k*866]]),(W,H),flags=cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE)
yy,xx=np.mgrid[0:H,0:W].astype('float32'); F=616
y2=np.where(yy<F,2*F-yy,yy).astype('float32'); x2=(386+(xx-386)*(y2-457)/np.maximum(yy-457,1)).astype('float32')
f=cv2.remap(cv2.GaussianBlur(s,(0,0),.8),x2,y2,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
c=np.zeros((H,W),'float32')
for a,b in((48,212),(540,712)): c[HY-2:F-1,a:b]=1
c=cv2.GaussianBlur(c,(0,0),1.2)[...,None]; s=(s*(1-c)+f*c)
m=np.zeros((H,W),'uint8')
for p in([(-20,HY),(228,HY),(182,690),(138,800),(-20,800)],[(530,HY),(790,HY),(790,800),(660,800),(578,690)]): cv2.fillPoly(m,[np.int32(p)],255)
m=cv2.GaussianBlur(m.astype('float32'),(0,0),9); m=np.clip((m-70)/120,0,1); m*=np.clip((812-yy)/60,0,1); m[:HY]=0
Image.fromarray(np.dstack([s.clip(0,255),m*255]).round().astype('uint8')).save('resources/enemy/mon_tree_dragon_lift_gouge.webp',quality=86,alpha_quality=90,method=6)
def cov(b): b=b.resize((round(b.width*H/b.height),H),Image.LANCZOS); x=(b.width-W)//2; return b.crop((x,0,x+W,H))
if __import__('sys').argv[1:]:
    b=cov(Image.open('resources/background/undercity/uc_lift_platform.webp').convert('RGBA')); b.alpha_composite(Image.open('resources/enemy/mon_tree_dragon_lift_gouge.webp').convert('RGBA')); b.crop((0,540,W,H)).resize((1536,584)).convert('RGB').save(__import__('sys').argv[1])
