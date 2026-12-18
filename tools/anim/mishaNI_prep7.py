"""A 回待機的跳動（12-17 A.L.「a完回i的時後會跳一下 修掉」）：J0＝待機第 0 格、Q5＝血振收尾（校正過站位）；Wan 從 J0 生成到 Q5，再倒著播＝收尾必定接在待機上。"""
import json,glob; from PIL import Image
W,H=832,896; S=581.3/(1172-520); X=437-519*S; Y=725.2-1172*S; D='C:/Users/Ray Ku/Desktop/TIVOT/resources/enemy/anim/man_misha_ni_idle_v3/'
j=json.load(open(D+'anim.json')); r=j['rects'][0]; f=sorted(glob.glob(D+'*.webp'))[0]; p=Image.new('RGBA',tuple(j['px'])); p.paste(Image.open(f).convert('RGBA'),(r[0],r[1])); b=j['box']
q=p.resize((round(b[2]*S),round(b[3]*S)),Image.LANCZOS) if abs(b[2]*S-p.width)>1 else p; t=Image.new('RGBA',(W,H)); t.paste(q,(round(b[0]*S+X),round(b[1]*S+Y))); print(b[2]*S,p.width,b[0]*S+X,b[1]*S+Y)
for n,i in (('J0',t),('Q5',Image.open('out/_tmp_cb/033.png').convert('RGBA') if 0 else Image.open(sorted(glob.glob('out/_tmp_cb/034.png'))[0]).convert('RGBA'))): i.save(f'in_mishaNI/{n}_a.png'); c=Image.new('RGBA',(W,H),(0,255,255,255)); c.alpha_composite(i); c.convert('RGB').save(f'in_mishaNI/mishaNI_{n}.png')
o=Image.new('RGB',(W*2,H)); [o.paste(Image.open(f'in_mishaNI/mishaNI_{n}.png'),(k*W,0)) for k,n in enumerate(('J0','Q5'))]; o.resize((1000,538)).save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/j.png')
