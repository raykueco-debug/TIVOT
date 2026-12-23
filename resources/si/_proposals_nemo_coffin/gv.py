import sys
from PIL import Image
a=Image.open(sys.argv[1]).convert('RGB');W,H=a.size;print(W,H,a.getpixel((3,3)))
o=Image.new('RGB',(1950,1536),'white');o.paste(a.resize((1024,1536),1),(0,0))
o.paste(a.crop((int(W*.33),int(H*.03),int(W*.65),int(H*.21))).resize((900,760),1),(1040,0))
o.paste(a.crop((int(W*.14),int(H*.42),int(W*.36),int(H*.60))).resize((440,540),1),(1040,780));o.paste(a.crop((int(W*.64),int(H*.42),int(W*.86),int(H*.60))).resize((440,540),1),(1500,780))
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/016603438596/scratchpad/s.jpg',quality=92)
