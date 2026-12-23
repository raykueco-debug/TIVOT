"""尼莫 交叉雙槍全身 KF → Wan 畫布（832x1104 青底）；身材對齊 idle（站高約 838），腳底對齊 JG。"""
from PIL import Image
import numpy as np, sys
im=Image.open('C:/Users/Ray Ku/Desktop/TIVOT/resources/ci/_proposals/nemo_cross/kf_full2.png').convert('RGBA')
a=np.array(im)[...,3]; ys,xs=np.nonzero(a>30); im=im.crop((xs.min(),ys.min(),xs.max()+1,ys.max()+1))
k=840/im.height; im=im.resize((round(im.width*k),840),Image.LANCZOS)
jg=np.array(Image.open('in_nemo/nemo_dream_JG.png').convert('RGB')).astype(int); m=np.abs(jg-[0,255,255]).sum(2)>90; y,x=np.nonzero(m); foot=y.max(); cx=424
c=Image.new('RGBA',(832,1104),(0,255,255,255)); c.alpha_composite(im,(round(cx-im.width/2),foot+1-840)); c.convert('RGB').save('in_nemo/nemo_xfire_K.png'); print(im.size,foot)
o=Image.new('RGB',(1248,828))
for i,n in enumerate(('nemo_xfire_K','nemo_dream_JG')):
  t=Image.open(f'in_nemo/{n}.png').convert('RGB'); t.thumbnail((624,828)); o.paste(t,(i*624,0))
o.save(sys.argv[1]+'/k.jpg')
