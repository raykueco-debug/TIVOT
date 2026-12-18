"""新畫風關鍵格進敵窗（12-18）：真 alpha 圖 → 色階對齊站姿 S0c → 832×896。用法：原圖名:KF名"""
import sys,numpy as np; from PIL import Image
R='C:/Users/Ray Ku/Desktop/TIVOT/resources/_originals/enemy/misha_ni_atk/'; I='C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/in_mishaNI/'
L=lambda n:np.asarray(Image.open(R+f'misha_ni_{n}.png').convert('RGBA')).astype('float32'); P=[0,2,10,25,50,75,90,98,100]
S=L('S0c'); pc=lambda a:np.percentile(a[a[...,3]>240][:,:3],P,axis=0); T=pc(S)
for x in sys.argv[1:]:
    n,t=x.split(':'); a=L(n).copy(); q=pc(a); red=(a[...,0]>110)&(a[...,1]<a[...,0]*.42)&(a[...,2]<a[...,0]*.45)
    for c in range(3): a[...,c]=np.where(red,a[...,c],np.interp(a[...,c],np.maximum.accumulate(q[:,c]+np.arange(9)*1e-3),T[:,c]))
    i=Image.fromarray(a.clip(0,255).astype('uint8')); 
    def feet(m): m=m>200; m[:,:330]=False; b=np.where(m.any(1))[0].max(); x=np.where(m[b-40:b-4].any(0))[0]; return x.min(),x.max(),b
    f0=feet(S[...,3]); f1=feet(a[...,3]); z=(f0[1]-f0[0])/(f1[1]-f1[0])*1.05; sc=.4881*z; w=round(1254*sc); ox=round(46+(f0[0]+f0[1])/2*.4881-(f1[0]+f1[1])/2*sc); oy=round(132+f0[2]*.4881-f1[2]*sc); print(f0,f1,'z',round(z,3),ox,oy)
    o=Image.new('RGBA',(832,896)); o.paste(i.resize((w,w),Image.LANCZOS),(ox,oy)); o.save(I+t+'_a.png'); b=Image.new('RGBA',(832,896),(0,255,255,255)); b.alpha_composite(o); b.convert('RGB').save(I+f'mishaNI_{t}.png'); print(t)
