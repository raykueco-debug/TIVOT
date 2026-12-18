"""米夏 劈落 七格版（12-17 A.L.「好像對了又差了什麼」：補抬刀、弧光分前後半、收刀餘勢）→ out/enemy_atk/misha_smear7_dl（前後各接待機 10 格）。"""
s=open('misha_smear4.py',encoding='utf-8').read(); s=s[:s.index('for k in H:')].replace("SETS=dict(UR='ur_v1',DR='dr_v1',UL='ul_v1')","SETS=dict(DL='dl_v2',DX='dlx_v1')"); exec(s)
a,b=H['DL'][0],H['DX'][0]; core=[b[0],b[1],b[2],a[3],b[3],b[3]]; seq=[idle]*10+core+[idle]*10
D='out/enemy_atk/misha_smear7_dl'; os.makedirs(D,exist_ok=True)
for i,q in enumerate(seq): q.save(f'{D}/frame_{i:03d}.webp',quality=93)
W,Hh=400,395; o=Image.new('RGB',(W*4,Hh*2),(60,64,78))
for i,q in enumerate([idle]+core+[idle]):
    q=q.crop((70,90,730,742)).resize((W,Hh)); o.paste(q,(i%4*W,i//4*Hh),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/c7.png')
import numpy as np
for q in [idle]+core:
    al=np.array(q)[...,3]; f=al[660:]; x=np.where((f>128).sum(0)>0)[0]; y=np.where((al>128).sum(1)>0)[0]; print('boot x',x.min(),x.max(),'y',y.min(),y.max())
