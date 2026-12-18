# 12-07 Ray：kling_blood 的 103→104／105→106／123→124 有比例與位置跳動 ⇒ 對靜態背景估相似變換，之後的格累積補正，160~200 緩回原位（201 起是 Kling，對的是原框）
import cv2,numpy as np,os,shutil
B='enemy_atk/gk_dash_join_kling_blood'; O='enemy_atk/gk_dash_join_kling_blood_fix'
fr=sorted(f for f in os.listdir(B) if f.startswith('frame_'))
shutil.rmtree(O,ignore_errors=True); os.makedirs(O)
orb=cv2.ORB_create(5000)
def g(i): return cv2.cvtColor(cv2.imread(f'{B}/{fr[i]}'),cv2.COLOR_BGR2GRAY)
def est(i,j):
    a,b=g(i),g(j); mk=np.zeros_like(a); w=a.shape[1]; mk[:,:int(w*0.3)]=255; mk[:,int(w*0.7):]=255   # 只用兩側石柱（靜態），中間乾屍會動
    ka,da=orb.detectAndCompute(a,mk); kb,db=orb.detectAndCompute(b,mk)
    m=cv2.BFMatcher(cv2.NORM_HAMMING,crossCheck=True).match(db,da)
    pb=np.float32([kb[x.queryIdx].pt for x in m]); pa=np.float32([ka[x.trainIdx].pt for x in m])
    M,_=cv2.estimateAffinePartial2D(pb,pa,ransacReprojThreshold=2); return np.vstack([M,[0,0,1]])
cuts={104:est(103,104),106:est(105,106),124:est(123,124)}
C=np.eye(3); E0,E1=160,200
for i,f in enumerate(fr):
    if i in cuts: C=C@cuts[i]
    if i>E1 or np.allclose(C,np.eye(3)): shutil.copy(f'{B}/{f}',f'{O}/{f}'); continue
    k=1.0 if i<=E0 else 1-((i-E0)/(E1-E0))**2*(3-2*(i-E0)/(E1-E0))
    s=np.hypot(C[0,0],C[1,0]); ang=np.arctan2(C[1,0],C[0,0])
    s2=1+(s-1)*k; a2=ang*k; tx=C[0,2]*k; ty=C[1,2]*k
    M=np.array([[s2*np.cos(a2),-s2*np.sin(a2),tx],[s2*np.sin(a2),s2*np.cos(a2),ty]])
    im=cv2.imread(f'{B}/{f}'); h,w=im.shape[:2]
    # 補正後邊緣會缺 ⇒ 多放大一點蓋過
    out=cv2.warpAffine(im,M,(w,h),flags=cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REPLICATE)
    cv2.imwrite(f'{O}/{f}',out,[cv2.IMWRITE_WEBP_QUALITY,95])
print({k:(round(np.hypot(v[0,0],v[1,0]),4),round(v[0,2],1),round(v[1,2],1)) for k,v in cuts.items()})
