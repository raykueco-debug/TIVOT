"""逐格量 Wan 鏡位（只用不動區的特徵點對原圖），並量扣掉鏡位後動區真正的位移。用法：uc_cam.py <格…>"""
import sys,glob,os,cv2,numpy as np
def cam(g0,g,still):
    p=cv2.goodFeaturesToTrack(g0,1500,.005,6,mask=still)
    q,s,_=cv2.calcOpticalFlowPyrLK(g0,g,p,None,winSize=(31,31),maxLevel=4);ok=s.ravel()==1
    A,inl=cv2.estimateAffinePartial2D(p[ok],q[ok],ransacReprojThreshold=1.0);return A,float(inl.mean()),int(ok.sum())
if __name__=='__main__':
  for k in sys.argv[1:]:
    st=cv2.imread(f'../../input/bgsep_uc_crown_{k}_base.png');g0=cv2.cvtColor(st,cv2.COLOR_BGR2GRAY)
    M=cv2.resize(cv2.imread(f'notes/uc_crown__{k}__base/green.png',0),(768,512));S=cv2.erode((M<5).astype(np.uint8)*255,np.ones((9,9)));m=M>200
    ab=sorted(glob.glob(f'../../output/bgl/uc_crown_{k}_aba101_ab_[0-9]*.png')) or sorted(glob.glob(f'../../output/bgl/uc_crown_{k}_base_s63dd92_ab_*.png'))
    fs=ab+sorted(glob.glob(f'../../output/bgl/uc_crown_{k}_aba101_ba_[0-9]*.png'))[1:]
    print('==',k,len(ab),len(fs))
    for i in (0,4,8,12,16,20,26,32,40,len(fs)-1):
        g=cv2.cvtColor(cv2.imread(fs[i]),cv2.COLOR_BGR2GRAY);A,r,n=cam(g0,g,S)
        sc=np.hypot(A[0,0],A[1,0]);c=A@np.array([384,256,1])-[384,256]
        w=cv2.warpAffine(g,A,(768,512),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REFLECT)
        f=lambda x:np.linalg.norm(cv2.calcOpticalFlowFarneback(g0,x,None,.5,3,20,3,5,1.2,0),axis=2)[m]*2
        a,b=f(g),f(w);print(i,f'縮放{(sc-1)*100:+.2f}% 中心移{c[0]*2:+.1f},{c[1]*2:+.1f}px 內點{r:.2f}/{n}｜位移 原{a.mean():.1f} 扣鏡位後{b.mean():.1f} p95 {np.percentile(b,95):.1f}')
