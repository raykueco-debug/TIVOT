import cv2,numpy as np,shutil,os,json
from PIL import Image
S='misha_onewing_chokehold_v2/';O='misha_onewing_chokehold_v3/'
if not os.path.exists(O): shutil.copytree(S,O)
rd=lambda i:np.array(Image.open(f'{S}frame_{i:02d}.webp').convert('RGBA'))
g=lambda a:cv2.cvtColor(a[...,:3],cv2.COLOR_RGB2GRAY)
x0,x1,y0,y1=395,600,700,800
for t,s in((17,16),(18,16),(19,21),(20,21)):
    A,B=rd(t),rd(s)
    # 用鼻子到下巴左側(不含嘴)的區塊對位
    m=np.zeros(A.shape[:2],np.uint8);m[600:860,330:640]=255;m[712:790,415:585]=0
    W=np.float32([[1,0,0],[0,1,0]])
    try: _,W=cv2.findTransformECC(g(A),g(B),W,cv2.MOTION_EUCLIDEAN,(3,200,1e-6),m,5)
    except cv2.error as e: print('ecc',e)
    print(t,s,W.round(3).tolist())
    B2=cv2.warpAffine(B,W,(960,1440),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP)
    k=np.zeros(A.shape[:2],np.float32);cv2.ellipse(k,(500,752),(98,46),-12,0,360,1,-1);k=cv2.GaussianBlur(k,(0,0),7)[...,None]
    r=A.copy();r[...,:3]=(A[...,:3]*(1-k)+B2[...,:3]*k).round();Image.fromarray(r).save(f'{O}frame_{t:02d}.webp',quality=92)
m=json.load(open(O+'meta.json',encoding='utf8'));m['name']='misha_onewing_chokehold_v3';json.dump(m,open(O+'meta.json','w',encoding='utf8'),ensure_ascii=False)
# 接上 A.L. 剪好的 9 格 → 循環兩圈，給他看銜接
F='misha_onewing_choke_full_v2/';K=[2,3,9,10,21,41,55,56,62];P='misha_onewing_choke_hold_join_v1/';os.makedirs(P,exist_ok=True)
L=[f'{F}frame_{i:02d}.webp' for i in K]+[f'{O}frame_{i:02d}.webp' for i in list(range(1,48))+[0]]
for n,f in enumerate(L): shutil.copy2(f,f'{P}frame_{n:02d}.webp')
m.update(name=P[:-1],frames=[f'frame_{n:02d}.webp' for n in range(len(L))]);json.dump(m,open(P+'meta.json','w',encoding='utf8'),ensure_ascii=False)
o=np.hstack([np.array(Image.open(f'{O}frame_{i:02d}.webp').convert('RGB'))[560:900,300:700] for i in range(16,22)])
Image.fromarray(o).resize((1800,255)).save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/115898608981/scratchpad/mfix.png')
