"""血振關鍵格（新站姿版）：misha_ni_cbk1a 蓄力／cbk3 停刀 → 敵窗 832×896，頭頂腳底對齊新站姿 A3、顏色對齊。"""
pre=open('mishaNI_chk.py',encoding='utf-8').read(); exec(pre[:pre.index("v=seg('A'")]); R='C:/Users/Ray Ku/Desktop/TIVOT/resources/_originals/enemy/misha_ni_atk/'; q0,c0=st(np.asarray(Image.open('in_mishaNI/A3_a.png')).astype('float32'))
a3=Image.open('in_mishaNI/A3_a.png'); o=Image.new('RGB',(3*480,517))
for j,(nm,f,top,bot,mx) in enumerate((('K1','misha_ni_cbk1a',462,1301,515),('K3','misha_ni_cbk3',460,1303,515))):
    s=581.3/(bot-top); im=Image.open(R+f+'.png').convert('RGBA'); t=Image.new('RGBA',(W,H)); t.paste(im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS),(round(437-mx*s),round(725.2-bot*s))); t=fix(np.asarray(t).astype('float32'),q0,c0)
    t.save(f'in_mishaNI/{nm}_a.png'); b=Image.new('RGBA',(W,H),(0,255,255,255)); b.alpha_composite(t); b.convert('RGB').save(f'in_mishaNI/mishaNI_{nm}.png'); o.paste(b.convert('RGB').resize((480,517)),(j*480,0))
o.paste(Image.open('in_mishaNI/mishaNI_A3.png').resize((480,517)),(960,0)); o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/k5.png')
