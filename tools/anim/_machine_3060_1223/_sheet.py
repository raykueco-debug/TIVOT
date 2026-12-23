import sys,glob
from PIL import Image
D=sys.argv[2:]; o=Image.new('RGB',(9*200,len(D)*400),(70,80,90))
for r,d in enumerate(D):
  f=sorted(glob.glob(f'out/enemy_atk/{d}/frame_*.webp'))
  for i in range(9):
    im=Image.open(f[round(i*(len(f)-1)/8)]).convert('RGBA').crop((130,130,730,1104)); im.thumbnail((246,400)); im=im.crop((23,0,223,400)); o.paste(im,(i*200,r*400),im)
o.save(sys.argv[1],quality=92)
