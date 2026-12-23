"""垂直律動的兩個鎖定姿勢（v8 變形，臉與上身原樣平移、兩腳釘死）：H＝彈起、L＝蹲低。大腿到腳踝之間平滑壓縮／拉長，衣襬因此自然慢半拍。"""
import sys,numpy as np,cv2
from PIL import Image
W,H=832,1104
im=Image.open('in_nemo/nemo_dream_K0.png').convert('RGBA');im=im.crop(im.getchannel('A').point(lambda v:255*(v>8)).getbbox())
h=round(H*0.80);im=im.resize((round(im.width*h/im.height),h),Image.LANCZOS);top=round(H*0.925)-h
base=np.zeros((H,W,4),np.float32);a=np.asarray(im).astype(np.float32)/255;a=a.copy();a[...,:3]*=a[...,3:];x0=(W-im.width)//2;base[top:top+h,x0:x0+im.width]=a
hip,ank=top+h*.40,top+h*.71   # 髖下緣／後腳踝
ys=np.arange(H,dtype=np.float32);t=np.clip((ys-hip)/(ank-hip),0,1);w=1-t*t*(3-2*t)
for n,d in (('H',-20.0),('L',46.0)):
    fy=ys+d*w                                  # 來源 y → 目的 y（單調）
    src=np.interp(ys,fy,ys).astype(np.float32) # 反查
    mx,my=np.meshgrid(np.arange(W,dtype=np.float32),src)
    o=cv2.remap(base,mx,my,cv2.INTER_CUBIC,borderValue=(0,0,0,0)).clip(0,1);al=o[...,3:]
    out=o[...,:3]+np.array([0,1,1],np.float32)*(1-al)
    Image.fromarray((out.clip(0,1)*255).round().astype(np.uint8)).save(f'in_nemo/nemo_dream_{n}.png')
