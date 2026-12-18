"""血振四格（新站姿 GPT：q1 刀指右下／q2 左甩模糊／cbk3 尾幀／q4 回待機過渡）→ 敵窗 832×896，腳底與頭頂對齊 A3。出 chk 片 misha_ni_chiburi4＋Wan 關鍵格 Q1～Q4。"""
pre=open('mishaNI_chk.py',encoding='utf-8').read(); exec(pre[:pre.index("v=seg('A'")]); R='C:/Users/Ray Ku/Desktop/TIVOT/resources/_originals/enemy/misha_ni_atk/'; a3=Image.open('in_mishaNI/A3_a.png'); q0,c0=st(np.asarray(a3).astype('float32'))
fr=[]
for j,(f,top,bot) in enumerate((('misha_ni_q1',458,1303),('misha_ni_q2',460,1305),('misha_ni_cbk3',460,1303),('misha_ni_q4',456,1295))):
    s=581.3/(bot-top); im=Image.open(R+f+'.png').convert('RGBA'); t=Image.new('RGBA',(W,H)); t.paste(im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS),(round(437-515*s),round(725.2-bot*s)))
    o=np.asarray(t).astype('float32'); r=np.asarray(fix(o,q0,c0)).astype('float32').copy(); red=cv2.GaussianBlur(((o[...,0]>110)&(o[...,1]<o[...,0]*.5)&(o[...,2]<o[...,0]*.5)&(np.mgrid[0:H,0:W][0]>300)).astype('float32'),(0,0),1)[...,None]; r[...,:3]=r[...,:3]*(1-red)+o[...,:3]*red; t=Image.fromarray(r.round().astype('uint8')); fr.append(t)
    t.save(f'in_mishaNI/Q{j+1}_a.png'); b=Image.new('RGBA',(W,H),(0,255,255,255)); b.alpha_composite(t); b.convert('RGB').save(f'in_mishaNI/mishaNI_Q{j+1}.png')
fr.append(a3); D='out/enemy_atk/misha_ni_chiburi4'; shutil.rmtree(D,ignore_errors=True); os.makedirs(D); o=Image.new('RGB',(5*430,463),(70,40,80))
for i,x in enumerate(fr): x.save(f'{D}/frame_{i:03d}.webp',quality=94); q=x.resize((430,463),Image.LANCZOS); o.paste(q,(i*430,0),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/q4.png')
