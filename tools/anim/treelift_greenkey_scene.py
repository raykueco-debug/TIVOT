"""樹寄生龍平台戰關鍵格（擊敗兩張）：場景版 1204×1306 的綠底圖 → 去綠 → 換算到 1560 母版座標（平台地平線對 y=1165、敵窗寬 1396）。只當 Wan 的輸入用。
用法：py tools/anim/treelift_greenkey_scene.py <名> <場景圖的地平線列>"""
from PIL import Image
import numpy as np, cv2, sys
D='resources/enemy/_tree_dragon/lift_roar/'; n=sys.argv[1]; HZ=float(sys.argv[2]); S=1396/1204
g=np.asarray(Image.open(D+f'treeliftA_{n}_green.png').convert('RGB')).astype('float32')
K=g[4:40,4:40].reshape(-1,3).mean(0); ex=g[...,1]-np.maximum(g[...,0],g[...,2]); EX=K[1]-max(K[0],K[2])
a=1-np.clip((ex-12)/(EX*.82),0,1); a[ex<30]=1
F=(g-K*(1-a[...,None]))/np.clip(a[...,None],.05,1); F[...,1]=np.minimum(F[...,1],np.maximum(F[...,0],F[...,2])+14); F=np.clip(F,0,255)
pm=np.dstack([F*a[...,None],a*255]).astype('float32'); X=np.float32([[S,0,82],[0,S,1165-S*HZ]])
o=cv2.warpAffine(pm,X,(1560,1560),flags=cv2.INTER_CUBIC); A=np.clip(o[...,3:],0,255); o=np.dstack([np.clip(o[...,:3]/np.clip(A/255,.02,1),0,255),A]).astype('uint8')
im=Image.fromarray(o); im.save(D+f'treeliftA_{n}_wan.png'); print(n,'框',Image.fromarray(np.where(o[...,3]>20,255,0).astype('uint8')).getbbox())
