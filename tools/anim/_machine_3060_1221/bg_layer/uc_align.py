"""深淵樹海 ABA 合成＋鏡位對齊：不動區特徵點量每格鏡位（相似變換＋局部平滑位移），動區拉回原圖位置；拉回後缺的邊用原圖補。
用法：uc_align.py <格> <輸出png>   讀 bgl/uc_crown_<格>_aba101_{ab,ba}，輸出 out/uc_crown_<格>_al/loop.mp4"""
import sys,glob,os,json,subprocess,cv2,numpy as np
k,png=sys.argv[1:3];W,H=1536,1024
F={'altarbare':'uc_crown_altar_bare','altarlit':'uc_crown_altar_lit'}.get(k,'uc_crown_'+k)
st=cv2.imdecode(np.fromfile(f'../../../TIVOT/resources/background/undercity/{F}.webp',np.uint8),1);sf=st.astype(np.float32)
Mu=cv2.imread(f'notes/uc_crown__{k}__base/green.png',0);M=Mu.astype(np.float32)/255;mk=M>.8
O='../../output/bgl/';ab=sorted(glob.glob(O+f'uc_crown_{k}_aba101_ab_[0-9]*.png')) or sorted(glob.glob(O+f'uc_crown_{k}_base_s63dd92_ab_*.png'))
fs=ab[1:]+sorted(glob.glob(O+f'uc_crown_{k}_aba101_ba_[0-9]*.png'))[1:]
Q=[cv2.resize(cv2.imread(f),(W,H),interpolation=cv2.INTER_LANCZOS4) for f in fs];n=len(Q)
gr=lambda x:cv2.cvtColor(x,cv2.COLOR_BGR2GRAY);g0=gr(st)
S=cv2.erode((Mu<8).astype(np.uint8)*255,np.ones((13,13)));p=np.vstack([cv2.goodFeaturesToTrack(g0,2500,.003,9,mask=S)]);P=p[:,0]
# 逐格接續追蹤（前一格的位置當初值），再反向驗證
pts=p.copy();D=[];cams=[]
gx,gy=np.meshgrid(np.arange(0,W+1,32),np.arange(0,H+1,32));G=np.stack([gx,gy],-1).reshape(-1,2).astype(np.float32)
for q in Q:
    g=gr(q);c,s,_=cv2.calcOpticalFlowPyrLK(g0,g,p,pts.copy(),winSize=(41,41),maxLevel=3,flags=cv2.OPTFLOW_USE_INITIAL_FLOW)
    b,s2,_=cv2.calcOpticalFlowPyrLK(g,g0,c,p.copy(),winSize=(41,41),maxLevel=3,flags=cv2.OPTFLOW_USE_INITIAL_FLOW)
    ok=(s.ravel()==1)&(s2.ravel()==1)&(np.linalg.norm(b[:,0]-P,axis=1)<1.5)
    A,_=cv2.estimateAffinePartial2D(P[ok],c[ok,0],ransacReprojThreshold=4.);pr=P@A[:,:2].T+A[:,2];r=c[:,0]-pr;ok&=np.linalg.norm(r,axis=1)<14
    pts=np.where(ok[:,None,None],c,pr[:,None].astype(np.float32)).astype(np.float32)
    w=np.exp(-((G[:,None]-P[ok][None])**2).sum(2)/(2*70.**2));R=(w@r[ok])/(w.sum(1,keepdims=True)+.5)
    D.append(((G@A[:,:2].T+A[:,2]-G)+R).reshape(*gx.shape,2));cams.append((np.hypot(A[0,0],A[1,0])-1)*100)
D=np.array(D);t=np.arange(n);w=np.exp(-((t[:,None]-t[None])/1.2)**2/2);w/=w.sum(1,keepdims=True);D=np.tensordot(w,D,1).astype(np.float32)
yy,xx=np.mgrid[0:H,0:W].astype(np.float32);X=[];E0=[];E1=[];hs=cv2.cvtColor(st,cv2.COLOR_BGR2GRAY).astype(float);ring=S>0
for j,q in enumerate(Q):
    d=cv2.remap(D[j],xx/32,yy/32,cv2.INTER_LINEAR);mx,my=xx+d[...,0],yy+d[...,1]
    x=cv2.remap(q,mx,my,cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REFLECT).astype(np.float32)
    v=np.clip(np.minimum(np.minimum(mx,W-1-mx),np.minimum(my,H-1-my))/10+1,0,1);v=cv2.GaussianBlur(cv2.erode(v,np.ones((9,9))),(0,0),4);X.append((x,v))
    E0.append(np.abs(gr(q).astype(float)-hs)[ring].mean());E1.append(np.abs(gr(x.clip(0,255).astype(np.uint8)).astype(float)-hs)[ring].mean())
mu=np.array([x[mk].mean(0) for x,_ in X]);sd=np.array([x[mk].std(0) for x,_ in X]);w=np.exp(-((t[:,None]-t[None])/3.)**2/2);w/=w.sum(1,keepdims=True);mu,sd=w@mu,w@sd
Z=[]
for j,(x,v) in enumerate(X):
    x=((x-mu[j])*np.clip(sf[mk].std(0)/sd[j],.8,1.25)+sf[mk].mean(0)).clip(0,255);a=(M*v)[...,None];Z.append((sf*(1-a)+x*a).clip(0,255).astype(np.uint8))
ms=cv2.resize(M,(384,256))>.8;q=[cv2.resize(z,(384,256),interpolation=cv2.INTER_AREA)[ms].astype(float) for z in Z];d=lambda a,b:float(np.abs(a-b).mean())
v,s,e=min((d(q[e],q[s]),s,e) for s in range(6) for e in range(n-9,n));Z=Z[s:e+1];sp=[d(a,b) for a,b in zip(q[s:e],q[s+1:e+1])]
m7=cv2.resize(M,(768,512))>.8;h=lambda x:gr(cv2.resize(x,(768,512)));fl=[]
for z in Z[::6]: f=np.linalg.norm(cv2.calcOpticalFlowFarneback(h(Z[0]),h(z),None,.5,3,20,3,5,1.2,0),axis=2)[m7]*2;fl.append((round(float(f.mean()),1),round(float(np.percentile(f,95)),1)))
nm=f'uc_crown_{k}_al';os.makedirs('out/'+nm,exist_ok=True)
pp=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s','1536x1024','-r','16','-i','-','-c:v','libx264','-profile:v','high','-pix_fmt','yuv420p','-crf','22','-preset','slow','-movflags','+faststart','-an',f'out/{nm}/loop.mp4'],stdin=subprocess.PIPE)
for z in Z: pp.stdin.write(z.tobytes())
pp.stdin.close();pp.wait()
R=dict(格=k,格數=len(Z),鏡位原始=round(max(map(abs,cams)),2),不動區誤差_前=round(max(E0),1),不動區誤差_後=round(max(E1),1),不動區誤差_底=round(min(E0),1),接縫=round(v,2),步中位=round(float(np.median(sp)),2),步最大=round(max(sp),2),葉位移=fl,KB=os.path.getsize(f'out/{nm}/loop.mp4')//1024)
json.dump(R,open(f'out/{nm}/meta.json','w',encoding='utf8'),ensure_ascii=False);print(R,flush=True)
z=Z[min(14,len(Z)-1)];cv2.imwrite(png,np.vstack([np.hstack([cv2.resize(z,(768,512)),z[0:512,0:768]]),np.hstack([z[0:512,768:],z[300:812,0:768]]),np.hstack([z[300:812,768:],z[300:812,384:1152]])]))
