"""夢魘米夏新待機接片（12-17）：Wan 原始輸出去青幕＋對齊 GPT 原圖色階 → out/enemy_atk/misha_ni_I。全格不裁（只去掉與首格相同的末格）。"""
import sys
s=open('mishaNI_chk.py',encoding='utf-8').read(); exec(s[:s.index("v=seg('A'")])
F=sorted(glob.glob(f'../output/tivotwan/mishaNI_S_{sys.argv[1]}_*.png')); print(len(F))
q,c=st(np.asarray(Image.open('in_mishaNI/S_a.png')).astype('float32')); v=[]
for f in F[:-1]:
    k=key(np.asarray(Image.open(f).convert('RGB')).astype('float32')); k[:6]=0; k[-6:]=0; k[:,:4]=0; k[:,-4:]=0; v.append(fix(k,q,c,full=1))
D='out/enemy_atk/misha_ni_I'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D); P='C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/'
n=len(v); w,h=160,240; o=Image.new('RGB',(12*w,-(-n//12)*h),(70,40,80)); dr=ImageDraw.Draw(o)
for i,x in enumerate(v): x.save(f'{D}/frame_{i:03d}.webp',quality=94,method=4); y=x.resize((w,h),Image.LANCZOS); o.paste(y,(i%12*w,i//12*h),y); dr.text((i%12*w+3,i//12*h+2),str(i+1),fill=(255,255,0))
o.save(P+'ni_i.png'); o=Image.new('RGB',(4*620,930),(70,40,80))
for j,i in enumerate((0,12,26,40)): y=v[i].resize((620,930),Image.LANCZOS); o.paste(y,(j*620,0),y)
o.save(P+'ni_i2.png')
