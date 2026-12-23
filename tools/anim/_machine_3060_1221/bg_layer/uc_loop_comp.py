"""首尾鎖原圖（bg_flf 起＝終＝原圖）單段循環的合成：動區取 Wan、其餘原圖。用法：uc_loop_comp.py <格> <Wan前綴> <輸出名>
色偏校正＝動區逐格平均／標準差對原圖，係數沿循環平滑（不吃掉綠光明滅）；接點＝頭尾各 8 格裡接縫最小的一組；只做整格取捨，不倒放不淡化。"""
import sys,glob,json,os,subprocess,cv2,numpy as np
k,pre,name=sys.argv[1:4]
F={'altarbare':'uc_crown_altar_bare','altarlit':'uc_crown_altar_lit'}.get(k,'uc_crown_'+k)
st=cv2.imdecode(np.fromfile(f'../../../TIVOT/resources/background/undercity/{F}.webp',np.uint8),1).astype(np.float32)
M=cv2.imread(f'notes/uc_crown__{k}__base/green.png',0).astype(np.float32)/255;mk=M>.8
X=[cv2.resize(cv2.imread(f),(1536,1024),interpolation=cv2.INTER_LANCZOS4).astype(np.float32) for f in sorted(glob.glob(f'../../output/bgl/{pre}_*.png'))]
mu=np.array([x[mk].mean(0) for x in X]);sd=np.array([x[mk].std(0) for x in X]);i=np.arange(len(X));i0=slice(1,None)
def sm(a):
    w=np.exp(-((i[:,None]-i[None])/8.)**2/2);w[:,0]=0;w/=w.sum(1,keepdims=True);return w@a
mu,sd=sm(mu),sm(sd);m0,s0=st[mk].mean(0),st[mk].std(0)
X=[((x-mu[j])*np.clip(s0/sd[j],.8,1.25)+m0).clip(0,255) for j,x in enumerate(X)]
q=[cv2.resize(x,(384,256),interpolation=cv2.INTER_AREA)[cv2.resize(M,(384,256))>.8] for x in X];d=lambda a,b:float(np.abs(a-b).mean())
n=len(X);step=[d(q[j],q[j+1]) for j in range(1,n-1)]
v,s,e=min((d(q[e],q[s]),s,e) for s in range(1,9) for e in range(n-8,n))
fr=list(range(s,e+1));R=dict(格數=len(fr),起=s,迄=e,接縫=round(v,2),步中位=round(float(np.median(step)),2),步最大=round(max(step),2),擺幅=[round(d(q[j],q[s]),1) for j in fr[::8]])
os.makedirs('out/'+name,exist_ok=True)
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s','1536x1024','-r','16','-i','-','-c:v','libx264','-profile:v','high','-pix_fmt','yuv420p','-crf','22','-preset','slow','-movflags','+faststart','-an',f'out/{name}/loop.mp4'],stdin=subprocess.PIPE)
for j in fr: p.stdin.write((st*(1-M[...,None])+X[j]*M[...,None]).clip(0,255).astype(np.uint8).tobytes())
p.stdin.close();p.wait();json.dump(R,open(f'out/{name}/meta.json','w',encoding='utf8'),ensure_ascii=False);print(k,R,os.path.getsize(f'out/{name}/loop.mp4')//1024,'KB')
