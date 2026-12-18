# 樹寄生龍平台戰（A 造型）四張 KF → 同一個 1560 方畫布；四角放淡點鎖住裁切框，四張同一個縮放同一個位置
from PIL import Image
import numpy as np, cv2
D=r'C:/Users/Ray Ku/Desktop/TIVOT/resources/enemy/_tree_dragon/lift_roar/'
F={'climb1':('treeliftA_climb1_alpha_v9',0),'climb2':('treeliftA_climb2_alpha_v9',0),'idle':('treeliftA_idle_alpha_v9',0),'roar':('treeliftA_roar_alpha_v9',0)}
lab=lambda a:cv2.cvtColor((a[...,:3]/255).astype('float32'),cv2.COLOR_RGB2LAB)
R=np.asarray(Image.open(D+'treeliftA_roar_alpha_v9.png').convert('RGBA')); box=(slice(900,1240),slice(860,1240)) if 0 else (slice(880,1060),slice(20,330))   # 基準取爪與胸（四張共有）
def st(a): l=lab(a)[box]; m=a[...,3][box]>200; return [(l[...,c][m].mean(),l[...,c][m].std()) for c in range(3)]
ref=st(R); P=1560
def put(im,n):
    c=Image.new('RGBA',(P,P),(0,0,0,0))
    if im: c.alpha_composite(im[0],(153,220+im[1]))
    for p in((0,0),(P-1,0),(0,P-1),(P-1,P-1)): c.putpixel(p,(0,255,0,12))
    c.save('in_treelift/treeliftC_%s.png'%n)
for n,(f,dy) in F.items():
    a=np.asarray(Image.open(D+f+'.png').convert('RGBA')).copy(); s=st(a); l=lab(a)
    if n!='roar':
        for c in range(3): l[...,c]=(l[...,c]-s[c][0])/s[c][1]*ref[c][1]+ref[c][0]
        a[...,:3]=(np.clip(cv2.cvtColor(l,cv2.COLOR_LAB2RGB),0,1)*255).round()
    print(n,[round(float(x[0]),1) for x in s],'→',[round(float(x[0]),1) for x in ref]); put((Image.fromarray(a),dy),n)
put(None,'empty')
