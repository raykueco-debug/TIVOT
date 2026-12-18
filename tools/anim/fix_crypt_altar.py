# 12-07 Ray「用背景的祭壇鎖」：跳格處以祭壇為準對齊（縮放以祭壇為中心、位移讓祭壇不動），之後的格累積補正，160~200 緩回
import cv2,numpy as np,os,shutil
B='enemy_atk/gk_dash_join_kling_blood'; O='enemy_atk/gk_dash_join_kling_blood_fix'
fr=sorted(f for f in os.listdir(B) if f.startswith('frame_'))
shutil.rmtree(O,ignore_errors=True); os.makedirs(O)
g=lambda i: cv2.imread(f'{B}/{fr[i]}',0)
AX,AY,AW,AH=570,60,140,170   # 祭壇模板
def altar(i,T):
    r=cv2.matchTemplate(g(i)[20:320,480:800],T,cv2.TM_CCOEFF_NORMED); _,_,_,ml=cv2.minMaxLoc(r)
    # 次像素
    x,y=ml; 
    def sub(a,b,c): d=a-2*b+c; return 0 if d==0 else 0.5*(a-c)/d
    dx=sub(r[y,x-1],r[y,x],r[y,x+1]) if 0<x<r.shape[1]-1 else 0
    dy=sub(r[y-1,x],r[y,x],r[y+1,x]) if 0<y<r.shape[0]-1 else 0
    return np.array([x+dx+480, y+dy+20])
orb=cv2.ORB_create(5000)
def scale(i,j):
    a,b=g(i),g(j); mk=np.zeros_like(a); w=a.shape[1]; mk[:,:int(w*.3)]=255; mk[:,int(w*.7):]=255
    ka,da=orb.detectAndCompute(a,mk); kb,db=orb.detectAndCompute(b,mk)
    m=cv2.BFMatcher(cv2.NORM_HAMMING,crossCheck=True).match(db,da)
    pb=np.float32([kb[x.queryIdx].pt for x in m]); pa=np.float32([ka[x.trainIdx].pt for x in m])
    M,_=cv2.estimateAffinePartial2D(pb,pa,ransacReprojThreshold=2); return float(np.hypot(M[0,0],M[1,0]))
cuts={}
for j in [104,106,124]:
    T=g(j-1)[AY:AY+AH,AX:AX+AW]; pa=altar(j-1,T); pb=altar(j,T); s=scale(j-1,j)
    c=pb+np.array([AW/2,AH/2])   # 祭壇中心（第 j 格座標）
    # 第 j 格：以祭壇中心縮放 s，再移到上一格的祭壇位置
    M=np.array([[s,0,0],[0,s,0],[0,0,1.]]); M[:2,2]=(pa+np.array([AW/2,AH/2]))-s*c
    cuts[j]=M; print(j,'s',round(s,4),'shift',np.round(pa-pb,2))
C=np.eye(3); E0,E1=160,200
for i,f in enumerate(fr):
    if i in cuts: C=C@cuts[i]
    if i>E1 or np.allclose(C,np.eye(3)): shutil.copy(f'{B}/{f}',f'{O}/{f}'); continue
    t=0 if i<=E0 else (i-E0)/(E1-E0); k=1-t*t*(3-2*t)
    s=C[0,0]; s2=1+(s-1)*k
    M=np.array([[s2,0,C[0,2]*k],[0,s2,C[1,2]*k]])
    im=cv2.imread(f'{B}/{f}'); h,w=im.shape[:2]
    cv2.imwrite(f'{O}/{f}',cv2.warpAffine(im,M,(w,h),flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REPLICATE),[cv2.IMWRITE_WEBP_QUALITY,95])
