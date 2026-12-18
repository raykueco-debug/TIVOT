"""新畫風關鍵格進敵窗（12-18）：真 alpha 圖 → 色階對齊站姿 S0c → 832×896。用法：原圖名:KF名"""
import sys,numpy as np; from PIL import Image
R='C:/Users/Ray Ku/Desktop/TIVOT/resources/_originals/enemy/misha_ni_atk/'; I='C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/in_mishaNI/'
L=lambda n:np.asarray(Image.open(R+f'misha_ni_{n}.png').convert('RGBA')).astype('float32'); P=[0,2,10,25,50,75,90,98,100]
S=L('S0c'); pc=lambda a:np.percentile(a[a[...,3]>240][:,:3],P,axis=0); T=pc(S)
for x in sys.argv[1:]:
    n,t=x.split(':'); a=L(n).copy(); q=pc(a); red=(a[...,0]>110)&(a[...,1]<a[...,0]*.42)&(a[...,2]<a[...,0]*.45)
    for c in range(3): a[...,c]=np.where(red,a[...,c],np.interp(a[...,c],np.maximum.accumulate(q[:,c]+np.arange(9)*1e-3),T[:,c]))
    i=Image.fromarray(a.clip(0,255).astype('uint8')); w=round(1254*.4881); o=Image.new('RGBA',(832,896)); o.paste(i.resize((w,w),Image.LANCZOS),(46,132)); o.save(I+t+'_a.png'); b=Image.new('RGBA',(832,896),(0,255,255,255)); b.alpha_composite(o); b.convert('RGB').save(I+f'mishaNI_{t}.png'); print(t)
