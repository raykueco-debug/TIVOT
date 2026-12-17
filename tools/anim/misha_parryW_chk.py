"""米夏 劈落 Wan 四組接片（全格不裁）→ out/enemy_atk/misha_parryW_{dl,ur,dr,ul}（chk 用，裁 BOX2）。"""
import io, contextlib, glob, os, shutil
src=open('misha_flash_chk2.py',encoding='utf-8').read(); exec(src[:src.index('S1,S2')].replace('out/enemy_atk/mishaFL_','out/enemy_atk/mishaPW_').replace('in_misha/mishaFL_','in_misha/mishaPW_'))
BOX2=(256,0,1088,690); o=Image.new('RGB',(21*92,8*88),(70,74,88))
for j,k in enumerate(('DL','UR','DR','UL')):
    v=seg('A',k+'1')+seg(k+'1',k+'2')[1:]+seg(k+'2',k+'3')[1:]+seg(k+'3','A')[1:]; D=f'out/enemy_atk/misha_parryW_{k.lower()}'; os.makedirs(D,exist_ok=True)
    for i,x in enumerate(v):
        y=x.crop(BOX2); y.save(f'{D}/frame_{i:03d}.webp',quality=94,method=4); q=y.resize((92,84)); o.paste(q,(i%21*92,(j*2+i//21)*88),q)
    e=[i for i,x in enumerate(v) if (lambda b:b[0]<3 or b[1]<3 or b[2]>W-3)(x.getchannel('A').point(lambda t:255*(t>20)).getbbox())]; print(k,len(v),'碰邊',e)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/pwall.png')
