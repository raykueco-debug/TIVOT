"""米夏 劈落 殘影版節奏預覽（12-17 A.L. 四格：起手／刀掃殘影／揮到底／收回殘影）：GPT 圖直接排，24fps → out/enemy_atk/misha_smear4_dl（chk，含前後待機）。"""
src=open('misha_parry4.py',encoding='utf-8').read().replace("O=T+f'anim/","O=f'out/_smear_tmp/").replace("D=f'out/enemy_atk/","D=f'out/_smear_tmp/d_").replace("f'man_misha_parry4_{f}_green.png'","f'man_misha_smear4_{f}_green.png'").replace("SETS=dict(DR='1b',DL='2',UR='3',UL='4')","SETS=dict(UR='ur_v1',DR='dr_v1',UL='ul_v1')").replace("p4all.png","sm.png")
exec(src[:src.index("tip=dict(")])
for k in H:
    fr=H[k][0]; seq=[idle]*10+[fr[0],fr[1],fr[2],fr[2],fr[2],fr[3]]+[idle]*10
    D='out/enemy_atk/misha_smear4_'+k.lower(); os.makedirs(D,exist_ok=True)
    for i,q in enumerate(seq): q.save(f'{D}/frame_{i:03d}.webp',quality=93)
    print(k,len(seq),fr[0].size,[f.getbbox() for f in fr])
