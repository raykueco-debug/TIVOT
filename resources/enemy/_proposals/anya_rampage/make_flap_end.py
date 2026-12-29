"""振翅張翼的尾格：HappyWan v1 第 60 格的身體（去掉洋紅翅膀）＋紫黑之翼（mon_np_anyawings）的火燄翼接在背後。"""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
T='C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/enemy_atk/anya_rampage_flap_hw_v1/'
f=Image.open(T+'frame_60.webp').convert('RGBA'); a=np.asarray(f).astype(float); R,G,B,A=[a[...,i] for i in range(4)]
mx=a[...,:3].max(-1); mn=a[...,:3].min(-1); s=(mx-mn)/np.maximum(mx,1)
wing=(A>20)&(B>120)&(R>70)&(G<0.62*B)&(s>0.38)
body=(A>20)&~nd.binary_dilation(wing,iterations=1); body=nd.binary_opening(body,iterations=1); l,n=nd.label(body); sz=nd.sum(body,l,range(1,n+1)); body=l==1+int(np.argmax(sz))
ys,xs=np.where(body); print(xs.min(),xs.max(),ys.min(),ys.max())
al=np.clip(nd.gaussian_filter(body.astype(float),0.8)*1.6-0.3,0,1)*A; b=a.copy(); b[...,3]=al; b=Image.fromarray(b.astype(np.uint8))
w=Image.open('../../mon_np_anyawings.webp').convert('RGBA'); print(w.size,w.getbbox()); w=w.crop(w.getbbox())
W=680; k=W/w.width; w=w.resize((W,round(w.height*k)),Image.LANCZOS)
cx=(xs.min()+xs.max())//2; root=(round(w.width*0.5),w.height)
c=Image.new('RGBA',(1280,720),(0,255,0,255)); wx=590-root[0]; wy=478-root[1]; print('wing',wx,wy,w.size)
c.alpha_composite(w.crop((max(0,-wx),max(0,-wy),w.width,w.height)),(max(0,wx),max(0,wy))); c.alpha_composite(b); c.convert('RGB').save('hw_flap_last.png')
