"""同一張關鍵格擺成兩個站位（青幕、832x1104、不透明 ⇒ tivot_wan 不會再裁切縮放）：A＝退後（小、腳高），B＝踏前（大、腳低）。"""
from PIL import Image
W,H=832,1104
im=Image.open('in_nemo/nemo_dream_K0.png').convert('RGBA');im=im.crop(im.getchannel('A').point(lambda v:255*(v>8)).getbbox())
for n,h,foot in (('A4',0.80,0.905),('B4',0.87,0.950)):
    s=H*h/im.height;t=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS)
    bg=Image.new('RGBA',(W,H),(0,255,255,255));bg.alpha_composite(t,((W-t.width)//2,round(H*foot)-t.height));bg.save(f'in_nemo/nemo_dream_{n}.png');print(n,t.size,round(H*foot)-t.height,(W-t.width)//2)
