"""夢魘米夏純人物待機（法環氣浪改程式，12-17）：K0 → out/enemy_atk/misha_ni_body_I（全格）＋ ni_aura_demo/idle/*.webp、head.json（每格頭的位移與轉角，給法環／眼光跟）"""
import json; pre=open('mishaNI_v6.py',encoding='utf-8').read(); exec(pre[:pre.index("if 'c' in")])
q,c=st(np.asarray(Image.open('in_mishaNI/K0_a.png')).astype('float32')); rr=raws('K0',9995); v=[fix(key(r),q,c,full=1) for r in rr[:-1]]; w_('misha_ni_body_I',v); sheet(v,'i5',240,240,8)
g=lambda r:cv2.GaussianBlur(cv2.cvtColor(r.astype('uint8'),cv2.COLOR_RGB2GRAY),(0,0),1.2).astype('float32'); X0,Y0,X1,Y1=622,160,706,236; ref=g(rr[0]); m=np.zeros_like(ref,'uint8'); m[Y0:Y1,X0:X1]=255; M=np.eye(2,3,dtype='float32'); P=[]; cx,cy=664,198
for r in rr[:-1]:
    try: cc,M=cv2.findTransformECC(ref,g(r),M,cv2.MOTION_EUCLIDEAN,(3,120,1e-6),m,5)
    except cv2.error: cc=0
    x,y=M@np.array([cx,cy,1]); P.append([x-cx,y-cy,float(np.degrees(np.arctan2(M[1,0],M[0,0]))),cc])
P=np.array(P); n=len(P); S=np.stack([np.convolve(np.r_[P[-3:,k],P[:,k],P[:3,k]],[.06,.24,.4,.24,.06],'same')[3:3+n] for k in range(3)],1); print('頭位移範圍',S.min(0).round(1),S.max(0).round(1),'相關',P[:,3].min().round(2))
D='out/ni_aura_demo/idle'; os.makedirs(D,exist_ok=True); [x.save(f'{D}/{i:02d}.webp',quality=92,method=4) for i,x in enumerate(v)]; json.dump({'n':n,'fps':16,'head':S.round(2).tolist()},open('out/ni_aura_demo/head.json','w'))
for i,x in enumerate(v):
    a=np.asarray(x)[...,3]; e=[k for k,t in zip('上下左右',(a[7:9],a[-9:-7],a[:,5:7],a[:,-7:-5])) if (t>60).sum()>3]
    if e: print('碰邊',i+1,e)
