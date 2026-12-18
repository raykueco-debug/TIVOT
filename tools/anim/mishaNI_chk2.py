"""夢魘米夏 A v2（12-17）：新站姿起手（A.L. 剪法照 misha_ni_A_cut 的 19 格）＋血振全格不裁 → out/enemy_atk/misha_ni_A2（合一支）／misha_ni_chiburi（只有血振）。"""
s=open('mishaNI_chk.py',encoding='utf-8').read(); exec(s[:s.index("v=seg('A'")])
import json
A=seg('A2','T',9951); R=seg('T','F',9952)[1:]+seg('F','F2',9953)[1:]; E=json.load(open('out/export/misha_ni_A_cut/export.json'))
old=A+R; cut=[old[i] for i in E['kept_index']]; cb=seg('BL','K',9971)+seg('K','A2',9972)[1:]
P='C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/'
for nm,v in (('misha_ni_A2',cut+cb),('misha_ni_chiburi',cb)):
    D='out/enemy_atk/'+nm; shutil.rmtree(D,ignore_errors=True); os.makedirs(D)
    for i,x in enumerate(v): x.save(f'{D}/frame_{i:03d}.webp',quality=94,method=4)
    w,h=260,280; o=Image.new('RGB',(7*w,-(-len(v)//7)*h),(70,40,80)); dr=ImageDraw.Draw(o)
    for i,x in enumerate(v): q=x.resize((w,h),Image.LANCZOS); o.paste(q,(i%7*w,i//7*h),q); dr.text((i%7*w+4,i//7*h+3),str(i+1),fill=(255,255,0))
    o.save(P+nm+'.png'); print(nm,len(v))
