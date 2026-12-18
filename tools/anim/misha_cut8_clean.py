"""米夏劈落 8 格：GPT alpha 四宮格 → 背景薄霧歸零（alpha 26 以下＝0、252＝實）＋照原立繪校色（靴子暗部／褲子亮部兩點對齊，一張四宮格一條曲線）→ _clean.png。"""
import sys, numpy as np
from PIL import Image
import importlib.util; ks=sys.argv[1:]
sp=importlib.util.spec_from_file_location('c','tools/anim/misha_cut8_check.py'); C=importlib.util.module_from_spec(sp); sp.loader.exec_module(C); P=C.P
def clean(k):
    a=np.array(Image.open(P+f'man_misha_c8_{k}.png').convert('RGBA')).astype(float); W=a.shape[1]//2
    al=a[...,3]; lo=max(26,np.percentile(al[:,:],60)+4) if np.percentile(al,50)>2 else 4
    a[...,3]=np.clip((al-lo)*255/(250-lo),0,255)
    b=a.astype(np.uint8); C.SC=W*.82; i=3 if k.endswith('B') else 0   # 量最清楚的那一格
    q=C.parts(b[i//2*W:i//2*W+W,i%2*W:i%2*W+W])
    for c in range(3):
        xs=[0,q['boot'][c],q['trouser'][c],255]; ys=[0,C.R['boot'][c],C.R['trouser'][c],255]; a[...,c]=np.interp(a[...,c],xs,ys)
    Image.fromarray(a.clip(0,255).astype(np.uint8)).save(P+f'man_misha_c8_{k}_clean.png'); print(k,'lo',lo,{n:(q[n]-C.R[n]).round().astype(int).tolist() for n in q})
if __name__=='__main__':
    for k in ks: clean(k)
    ref=Image.open(P+'misha_ref.webp').convert('RGBA'); ref=ref.resize((273,410)); o=Image.new('RGB',(290+410*4,410*len(ks)),(205,208,215))
    for j,k in enumerate(ks):
        o.paste(ref,(0,j*410),ref); m=Image.open(P+f'man_misha_c8_{k}_clean.png'); W=m.width//2
        for i in range(4): z=m.crop((i%2*W,i//2*W,i%2*W+W,i//2*W+W)).resize((410,410)); o.paste(z,(290+i*410,j*410),z)
    o.save(C.S)
