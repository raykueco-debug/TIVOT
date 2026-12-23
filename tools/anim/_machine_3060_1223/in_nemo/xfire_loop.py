"""交叉連射循環＝兩段各取前 5 格（後半段 Wan 段尾變色）；揚起的槍身偏紅 → 暗部紅通道壓回中性。整格取捨，不混格。"""
import glob,json,os,sys,numpy as np
from PIL import Image
R='out/enemy_atk/'; O=R+'nemo_xfire_loop_v2'; os.makedirs(O,exist_ok=True); F=[]
for d in ('nemo_xfire_UL_x2_12421','nemo_xfire_UR_x2_12422'):
  for f in sorted(glob.glob(R+d+'/frame_*.webp'))[:5]:
    a=np.array(Image.open(f).convert('RGBA')).astype(float); H,W=a.shape[:2]; yy,xx=np.mgrid[:H,:W]
    r,g,b=a[...,0],a[...,1],a[...,2]; lo=(g+b)/2; m=(yy<440)&((xx<345)|(xx>475))&(r-lo>6)&(lo<75)   # 槍的範圍、只動暗色；臉與手（亮）不碰
    w=np.clip((75-lo)/25,0,1)*m; a[...,0]=r-(r-lo-4).clip(0)*w
    n=f'frame_{len(F):02d}.webp'; Image.fromarray(a.round().clip(0,255).astype('uint8')).save(f'{O}/{n}',quality=95,exact=True); F.append(n)
m=json.load(open(R+'nemo_xfire_UL_x2_12421/meta.json',encoding='utf-8')); m.update(name='nemo_xfire_loop_v2',frames=F,duration_ms=len(F)*1000/16); json.dump(m,open(O+'/meta.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
Image.open(R+'nemo_xfire_UL_x2_12421/sheet.jpg').save(O+'/sheet.jpg')
o=Image.new('RGB',(5*380,2*420),(70,80,90))
for i,n in enumerate(F):
  im=Image.open(f'{O}/{n}').crop((190,150,665,675)).resize((380,420),Image.LANCZOS); o.paste(im,(i%5*380,i//5*420),im)
o.save(sys.argv[1],quality=93)
