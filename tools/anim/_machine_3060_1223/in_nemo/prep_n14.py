"""14 歲尼莫 KF → Wan 畫布（832x1104 藍底）。大小用頭／眼距統一（K）、腳底與橫向中心照現尼莫同一格；顏色對齊待機那張（LAB 平均／標準差）。"""
import numpy as np, cv2
from PIL import Image
P='C:/Users/Ray Ku/Desktop/TIVOT/resources/enemy/_proposals/nemo14/'
K=dict(idle=(.554,1020,416),jump=(.554,965,418),atk=(.51,1026,409),delay=(.53,964,340),miss=(.46,868,495),landl=(.525,1019,345),landr=(.505,1018,490),guard1=(.485,1019,415),guard2=(.485,1019,415),cross=(.55,1019,424),crossL2=(.548,1019,423),crossR2=(.547,1019,423))
lab=lambda r:cv2.cvtColor((r/255).astype('float32'),cv2.COLOR_RGB2LAB); ref=None
sh=Image.new('RGB',(5*300,3*398))
for i,(n,(k,foot,cx)) in enumerate(K.items()):
    im=Image.open(P+n+'.png').convert('RGBA'); a=np.asarray(im); al=a[...,3]; ys,xs=np.where(al>60); x=lab(a[...,:3].astype(float)); m=al>250; st=[(x[...,c][m].mean(),x[...,c][m].std()) for c in range(3)]
    if ref is None: ref=st
    print(n,[tuple(np.round(s,1)) for s in st])
    for c in range(3): x[...,c]=(x[...,c]-st[c][0])*(ref[c][1]/st[c][1]*.6+.4)+st[c][0]*.3+ref[c][0]*.7
    rgb=(cv2.cvtColor(x,cv2.COLOR_LAB2RGB).clip(0,1)*255).round().astype('uint8'); im=Image.fromarray(np.dstack([rgb,al])).crop((xs.min(),ys.min(),xs.max()+1,ys.max()+1))
    # 預乘再縮，邊緣不帶雜色
    s=im.convert('RGBa').resize((round(im.width*k),round(im.height*k)),Image.LANCZOS).convert('RGBA')
    c=Image.new('RGBA',(832,1104),(30,50,235,255)); L=round(cx-s.width/2); T=foot+1-s.height; print('   框',L,T,L+s.width,T+s.height); c.alpha_composite(s,(max(0,L),max(0,T))); c=c.convert('RGB'); c.save(f'in_nemo/n14_{n}.png'); sh.paste(c.resize((300,398)),((i%5)*300,(i//5)*398))
sh.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/016603438596/scratchpad/s.jpg',quality=92)
