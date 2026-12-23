import sys,numpy as np
from PIL import Image
im=Image.open(sys.argv[1]); print(im.mode,im.size,im.getpixel((3,3))); im=im.convert('RGBA'); print(im.getchannel('A').point(lambda p:255*(p>30)).getbbox()); n=np.array(im); a=n[...,3]; s=(a>10)&(a<245); print('半透明近白%',round(100*((n[...,:3].min(2)>=235)&s).sum()/max(1,s.sum()),2))
W,H=1536,2048; t=im.resize((1092,round(1092*im.height/im.width)),1); b=Image.new('RGBA',(W,H),(0,70,255,255)); b.alpha_composite(t,(222,345)); b.convert('RGB').save('hw_end.png')
o=Image.new('RGB',(1536,1024)); o.paste(Image.open('hw_start.png').resize((768,1024)),(0,0)); o.paste(b.convert('RGB').resize((768,1024)),(768,0)); o.save('hw_pair.png'); b.convert('RGB').crop((200,300,1336,2020)).save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/016603438596/scratchpad/m.jpg',quality=93)
