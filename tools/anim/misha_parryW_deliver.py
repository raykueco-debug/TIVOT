"""米夏 劈落 Wan 四支交件（12-17 A.L. 在 chk 剪的 misha_parryW_*；他沒按輸出，格號抄自 chk 的勾選紀錄）→ TIVOT resources/enemy/anim/man_misha_parryw_<k>_v1/。"""
import io, contextlib, json, os
src=open('misha_flash_chk2.py',encoding='utf-8').read(); exec(src[:src.index('S1,S2')].replace('out/enemy_atk/mishaFL_','out/enemy_atk/mishaPW_').replace('in_misha/mishaFL_','in_misha/mishaPW_'))
KEEP=dict(DL=[5,11,16,23,27,31],UR=[15,17,27,31,32,35],DR=[7,16,22,27,31,35,36],UL=[7,16,17,23,27,28,32,36]); KK=500/1514; R={}; B=[W,H,0,0]
for k,ix in KEEP.items():
    with contextlib.redirect_stdout(io.StringIO()): v=seg('A',k+'1')+seg(k+'1',k+'2')[1:]+seg(k+'2',k+'3')[1:]+seg(k+'3','A')[1:]
    R[k]=[v[i] for i in ix]
o=Image.new('RGB',(8*240,4*200),(70,74,88))
for r,(k,F) in enumerate(R.items()):
    O=f'C:/Users/Ray Ku/Desktop/TIVOT/resources/enemy/anim/man_misha_parryw_{k.lower()}_v1/'; os.makedirs(O,exist_ok=True); rects=[]; X0,X1=232,1112
    for i,f in enumerate(F):
        f=f.crop((X0,0,X1,700)); b=f.getchannel('A').point(lambda t:255*(t>4)).getbbox(); rects.append([b[0],b[1],b[2]-b[0],b[3]-b[1]]); f.crop(b).save(f'{O}frame_{i:02d}.webp',quality=90,method=6); q=f.resize((240,191),Image.LANCZOS); o.paste(q,(i*240,r*200),q)
    json.dump({'canvas':[1024,1536],'box':[round(512+(X0-672)/KK,1),round(1523-650/KK,1),round((X1-X0)/KK,1),round(700/KK,1)],'frames':len(F),'fps':24,'loop':False,'px':[X1-X0,700],'rects':rects},open(O+'anim.json','w')); print(k,len(F),[q[:2] for q in rects])
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/pwd.png')
