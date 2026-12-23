"""第二版：提示詞拿掉「往前變化」＋鏡位關卡（見 uc_cam.py）。深淵樹海 ABA：A→B 短段 I2V 17 格（長段會僵住）→ B 校回原圖色調 → B→A 首尾幀 33 格新生成（不是倒放）→ 只換動區。
用法：uc_aba.py <格> [種子] [--comp]   輸出 out/uc_crown_<格>_aba/loop.mp4"""
import sys,glob,os,json,subprocess,cv2,numpy as np
k=sys.argv[1];seed=next((a for a in sys.argv[2:] if a.isdigit()),'101');PY=sys.executable
F={'altarbare':'uc_crown_altar_bare','altarlit':'uc_crown_altar_lit'}.get(k,'uc_crown_'+k)
st=cv2.imdecode(np.fromfile(f'../../../TIVOT/resources/background/undercity/{F}.webp',np.uint8),1).astype(np.float32)
I='../../input/';O='../../output/bgl/';inp=f'bgsep_uc_crown_{k}_base.png';s5=cv2.resize(st,(768,512),interpolation=cv2.INTER_AREA);cv2.imwrite(I+inp,s5)
M=cv2.imread(f'notes/uc_crown__{k}__base/green.png',0).astype(np.float32)/255;mk=M>.8
X={'lift':'；石碑上的綠色刻紋微微明滅','altarlit':'；祭壇上的綠色光焰緩緩升騰，刻紋微微明滅'}.get(k,'')
P='動漫風格的紅葉森林背景。微風持續吹拂，樹冠的紅葉沙沙搖曳，灌木輕輕擺動，遠處薄霧緩緩流動'+X+'。樹幹、石頭、地面靜止。固定機位，定點鏡頭，構圖不變。動漫風格，賽璐珞上色。'
out=lambda p:sorted(glob.glob(O+p+'_[0-9]*.png'))
ab=f'uc_crown_{k}_fix{seed}_ab';ba=f'uc_crown_{k}_fix{seed}_ba'
if len(out(ab))<17: subprocess.run([PY,'bg_wan.py',inp,'bgl/'+ab,'17',P,seed],check=True)
from uc_cam import cam
g0=cv2.cvtColor(cv2.imread(I+inp),cv2.COLOR_BGR2GRAY);M7=cv2.resize(M,(768,512));S=cv2.erode((M7<.02).astype(np.uint8)*255,np.ones((9,9)))
def gate(fs):
    z=mv=0
    for f in fs[4::4]:
        g=cv2.cvtColor(cv2.imread(f),cv2.COLOR_BGR2GRAY);T,_,_=cam(g0,g,S);z=max(z,abs(np.hypot(T[0,0],T[1,0])-1)*100);c=T@np.array([384,256,1])-[384,256];z=max(z,float(np.hypot(*c))/4)
        w=cv2.warpAffine(g,T,(768,512),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REFLECT);mv=float(np.linalg.norm(cv2.calcOpticalFlowFarneback(g0,w,None,.5,3,20,3,5,1.2,0),axis=2)[M7>.8].mean()*2)
    return z,mv
z,mv=gate(out(ab));print('關卡 ab',k,seed,f'鏡位{z:.2f} 葉{mv:.1f}px',flush=True)
if z>.5 or mv<1.2: sys.exit(3)
def cc(x,r,m): return ((x-x[m].mean(0))*np.clip(r[m].std(0)/x[m].std(0),.8,1.25)+r[m].mean(0)).clip(0,255)
if len(out(ba))<33:
    b=cv2.imread(out(ab)[-1]).astype(np.float32);cv2.imwrite(I+f'uc_crown_{k}_fixB{seed}.png',cc(b,s5,np.ones(b.shape[:2],bool)))
    subprocess.run([PY,'bg_flf.py',f'uc_crown_{k}_fixB{seed}.png',inp,'bgl/'+ba,'33',P,seed],check=True)
z,mv2=gate(out(ba));print('關卡 ba',k,seed,f'鏡位{z:.2f}',flush=True)
if z>.5: sys.exit(4)
R=lambda fs:[cv2.resize(cv2.imread(f),(1536,1024),interpolation=cv2.INTER_LANCZOS4).astype(np.float32) for f in fs]
A,B=R(out(ab)),R(out(ba));Q=A[1:]+B[1:]
mu=np.array([x[mk].mean(0) for x in Q]);sd=np.array([x[mk].std(0) for x in Q]);i=np.arange(len(Q))
def sm(a): w=np.exp(-((i[:,None]-i[None])/3.)**2/2);return (w/w.sum(1,keepdims=True))@a
mu,sd=sm(mu),sm(sd);Q=[((x-mu[j])*np.clip(st[mk].std(0)/sd[j],.8,1.25)+st[mk].mean(0)).clip(0,255) for j,x in enumerate(Q)]
ms=cv2.resize(M,(384,256))>.8;q=[cv2.resize(x,(384,256),interpolation=cv2.INTER_AREA)[ms] for x in Q];d=lambda a,b:float(np.abs(a-b).mean());n=len(q)
v,s,e=min((d(q[e],q[s]),s,e) for s in range(6) for e in range(n-9,n));fr=list(range(s,e+1));sp=[d(q[a],q[b]) for a,b in zip(fr,fr[1:])]
g=lambda x:cv2.cvtColor(cv2.resize(x,(768,512)).astype(np.uint8),cv2.COLOR_BGR2GRAY);m7=cv2.resize(M,(768,512))>.8
fl=[round(float(np.linalg.norm(cv2.calcOpticalFlowFarneback(g(Q[s]),g(Q[j]),None,.5,3,20,3,5,1.2,0),axis=2)[m7].mean()*2),1) for j in fr[::6]]
nm=f'uc_crown_{k}_fix';os.makedirs('out/'+nm,exist_ok=True)
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s','1536x1024','-r','16','-i','-','-c:v','libx264','-profile:v','high','-pix_fmt','yuv420p','-crf','22','-preset','slow','-movflags','+faststart','-an',f'out/{nm}/loop.mp4'],stdin=subprocess.PIPE)
Z=[(st*(1-M[...,None])+Q[j]*M[...,None]).clip(0,255).astype(np.uint8) for j in fr]
for z in Z: p.stdin.write(z.tobytes())
p.stdin.close();p.wait()
R=dict(格=k,種子=seed,格數=len(fr),起=s,迄=e,接縫=round(v,2),步中位=round(float(np.median(sp)),2),步最大=round(max(sp),2),最大在=int(np.argmax(sp)),位移px=fl,KB=os.path.getsize(f'out/{nm}/loop.mp4')//1024)
json.dump(R,open(f'out/{nm}/meta.json','w',encoding='utf8'),ensure_ascii=False);print(R,flush=True)
t=[cv2.resize(Z[int(len(Z)*a)],(768,512)) for a in(0,.2,.4,.6,.8)]+[cv2.resize(Z[len(Z)//3][0:512,0:768],(768,512))];cv2.imwrite(f'out/{nm}/sheet.png',np.vstack([np.hstack(t[a:a+2]) for a in(0,2,4)]))
