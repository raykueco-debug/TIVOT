"""四宮格收件檢視：疊深底、印每格碰邊（py chop16_view.py <png> <out>）"""
import sys, numpy as np
from PIL import Image
m=Image.open(sys.argv[1]); print(m.mode,m.size); a=np.asarray(m.convert('RGBA'))[...,3]; n=a.shape[0]//2
for i,(y,x) in enumerate(((0,0),(0,n),(n,0),(n,n))):
    c=a[y:y+n,x:x+n]>90; e=8; print(i+1,'碰邊上下左右',[int(v) for v in (c[e:e+3].any(),c[-e-3:-e].any(),c[:,e:e+3].any(),c[:,-e-3:-e].any())],'角落alpha',a[y+12,x+12])
o=Image.new('RGB',m.size,(62,66,80)); o.paste(m,(0,0),m.convert('RGBA')); o.save(sys.argv[2])
