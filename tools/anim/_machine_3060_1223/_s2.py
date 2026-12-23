import sys,glob
from PIL import Image
D=sys.argv[2:]; o=Image.new('RGB',(9*220,len(D)*250),(70,80,90))
for r,d in enumerate(D):
  for i,p in enumerate(sorted(glob.glob(f'out/enemy_atk/{d}/frame_*.webp'))[::2]):
    im=Image.open(p).convert('RGBA').crop((230,165,630,620)).resize((220,250),Image.LANCZOS); o.paste(im,(i*220,r*250),im)
o.save(sys.argv[1],quality=93)
