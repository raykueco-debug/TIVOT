"""夢魘米夏新站姿 v2（氣浪張開）→ 敵窗 832×896（頭頂 .1606～前腳底 .8094，對齊一般米夏）＋待機大畫布 960×1120（窗外左右 64、上 224）；血振四宮格 → P1～P4。"""
src=open('mishaNI_v3.py',encoding='utf-8').read(); i=src.index("g=Image.open"); pre=open('mishaNI_chk.py',encoding='utf-8').read(); exec(pre[:pre.index("v=seg('A'")])
R='C:/Users/Ray Ku/Desktop/TIVOT/resources/_originals/enemy/misha_ni_atk/'; im=Image.open(R+'misha_ni_stand_v2.png').convert('RGBA'); S=581.3/(1172-520); X=437-519*S; Y=725.2-1172*S
def put(q,w,h,x,y,nm):
    t=Image.new('RGBA',(w,h)); t.paste(q,(round(x),round(y))); t.save(f'in_mishaNI/{nm}_a.png'); b=Image.new('RGBA',(w,h),(0,255,255,255)); b.alpha_composite(t); b.convert('RGB').save(f'in_mishaNI/mishaNI_{nm}.png'); return t
q=im.resize((round(1024*S),round(1536*S)),Image.LANCZOS); a3=put(q,832,896,X,Y,'A3'); s2=put(q,960,1120,X+64,Y+224,'S2'); print('S',S,X,Y,s2.getbbox())
g=Image.open(R+'misha_ni_chiburi4_v3.png').convert('RGBA'); q0,c0=st(np.asarray(a3).astype('float32'))
for n in range(4):
    p=g.crop((n%2*512,n//2*767,n%2*512+512,n//2*767+768)); a=np.asarray(p); fy=np.where((a[...,:3].max(2)<140)&(a[...,3]>200))[0].max(); t=Image.new('RGBA',(W,H)); t.paste(p.resize((441,661),Image.LANCZOS),(209,round(725-fy*.861)))
    put(fix(np.asarray(t).astype('float32'),q0,c0),W,H,0,0,f'P{n+1}')
o=Image.new('RGB',(2*480,560)); o.paste(Image.open('in_mishaNI/mishaNI_S2.png').resize((480,560)),(0,0)); o.paste(Image.open('in_mishaNI/mishaNI_A3.png').resize((480,517)),(480,0)); o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/s2.png')
