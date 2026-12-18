"""樹寄生龍擊敗：嘴裡的舌頭／紅肉壓成漆黑喉嚨（12-15 A.L.「把舌頭拿掉」）。嘴的範圍逐格標（中間線性內插），框裡只動紅的、牙齒不動。"""
from PIL import Image
import numpy as np, cv2
Q=0.7776; P=lambda L:np.float32([(290+x*Q,420+y*Q) for x,y in L])   # 標點用的是檢查圖座標
KEY={'idle_AB_down':{12:P([(262,255),(305,222),(372,226),(362,250),(272,275)]),15:P([(236,287),(288,256),(362,260),(345,287),(248,310)]),17:P([(211,327),(245,288),(339,296),(319,320),(220,357)]),19:P([(175,377),(212,333),(306,333),(296,367),(192,395)]),22:P([(134,432),(169,406),(278,406),(253,434),(144,452)]),26:P([(126,420),(165,396),(270,396),(258,424),(143,444)])},
 'down1_BC_down2':{4:P([(140,420),(165,395),(200,390),(262,392),(268,405),(245,425),(160,440)]),8:P([(154,404),(184,360),(220,352),(268,350),(283,372),(246,399),(179,424)]),12:P([(179,384),(188,314),(202,310),(288,331),(303,347),(268,379),(211,411)]),15:P([(203,376),(208,282),(226,277),(294,303),(298,320),(290,340),(235,396)]),18:P([(210,361),(220,278),(237,264),(299,283),(304,324),(269,366),(232,381)]),22:P([(222,356),(232,273),(259,260),(306,288),(311,334),(296,361),(239,371)]),26:P([(224,351),(234,278),(261,262),(308,293),(313,334),(298,351),(241,358)]),32:P([(224,351),(234,278),(261,262),(308,293),(313,334),(298,351),(241,358)])}}
def mouth(im,s,k):
    K=KEY.get(s); 
    if not K or k<min(K) or k>max(K): return im
    ks=sorted(K); a0=max(x for x in ks if x<=k); b0=min(x for x in ks if x>=k); t=0 if a0==b0 else (k-a0)/(b0-a0); pts=K[a0]*(1-t)+K[b0]*t
    a=np.asarray(im).copy(); h,w=a.shape[:2]; l=cv2.cvtColor((a[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB); A,B=l[...,1],l[...,2]
    z=np.zeros((h,w),'uint8'); cv2.fillPoly(z,[cv2.convexHull(pts).round().astype('int32')],1); z=cv2.GaussianBlur(cv2.dilate(z,np.ones((5,5))).astype('float32'),(0,0),1.5)
    red=np.clip((A-11)/5,0,1); red=cv2.GaussianBlur(cv2.morphologyEx(red.astype('float32'),cv2.MORPH_CLOSE,np.ones((3,3))),(0,0),.8)
    tooth=np.clip((l[...,0]-60)/8,0,1)*np.clip((17-A)/5,0,1); q=z*red*(1-tooth)
    l[...,0]=l[...,0]*(1-q)+(5+np.minimum(l[...,0],70)*.13)*q; l[...,1]=A*(1-q)+7*q; l[...,2]=B*(1-q)+3*q
    a[...,:3]=(np.clip(cv2.cvtColor(l,cv2.COLOR_LAB2RGB),0,1)*255).round(); return Image.fromarray(a)
if __name__=='__main__':
    o=Image.new('RGBA',(2400,1800),(60,90,130,255)); B='out/enemy_atk/treeliftC_'; LI=[('idle_AB_down',k) for k in (13,16,18,20)]+[('down1_BC_down2',k) for k in (6,9,11,13,15,17,20,25)]
    for j,(s,k) in enumerate(LI): o.alpha_composite(mouth(Image.open(B+s+'/frame_%02d.webp'%k).convert('RGBA'),s,k).crop((290,420,720,850)).resize((600,600),Image.LANCZOS),(j%4*600,j//4*600))
    o.convert('RGB').save(r"C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/f.jpg")
