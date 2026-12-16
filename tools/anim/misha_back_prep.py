"""米夏 R（刺完後跳歸位，12-17）：GPT 兩格（騰空／落地滑步）→ 1344×832 綠底關鍵格 in_misha/mishaBKJ_{J,K}.png。"""
import io, contextlib
with contextlib.redirect_stdout(io.StringIO()): import misha_flash_prep as F
from PIL import Image
D=F.key('man_misha_backjump_v1_green.png'); J,K=F.Z.P.tone(D.crop((0,0,868,887))),F.Z.P.tone(D.crop((872,0,1774,887)))
j=F.put(J,.60,490,720,F.c,600,'J'); k=F.put(K,.50,1250-872,820,F.c-12,F.foot+14,'K')
o=Image.new('RGB',(1344,277)); [o.paste(Image.open(f'in_misha/mishaFL_{n}.png').resize((448,277)),(i*448,0)) for i,n in enumerate('JKA')]; o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/jk.png')
