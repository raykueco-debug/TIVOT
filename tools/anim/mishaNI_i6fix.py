"""新待機修嘴（12-18 A.L.「張嘴修掉」）：張嘴那幾格貼上同一支片閉嘴格的嘴（鼻＋臉側對位、膚色對齊、羽化）"""
import glob,json,os,cv2,numpy as np; from PIL import Image
F=sorted(glob.glob('out/export/misha_ni_nI_cut/frame*.webp')); A=[np.asarray(Image.open(f).convert('RGBA')).astype('float32') for f in F]; OPEN=list(range(9,21)); R=8
# 嘴在裁切(375,155)裡約 (43~48, 28~38)/縮放2.5 → 每格座標
X0,Y0=375,155; MX=lambda k:None
g=lambda a:cv2.GaussianBlur(cv2.cvtColor(a[...,:3].astype('uint8'),cv2.COLOR_RGB2GRAY),(0,0),.6)
refs={k:(8 if k<15 else 21) for k in OPEN}
tb=(X0+26,Y0+8,X0+66,Y0+23)   # 眼＋鼻（嘴以上）
out='out/enemy_atk/misha_ni_nI_fix/'; os.makedirs(out,exist_ok=True); S=4
for k in range(len(A)):
    a=A[k]
    if k in refs:
        r=A[refs[k]]; G=cv2.resize(g(a),None,fx=S,fy=S,interpolation=cv2.INTER_CUBIC); T=cv2.resize(g(r),None,fx=S,fy=S,interpolation=cv2.INTER_CUBIC); x0,y0,x1,y1=[v*S for v in tb]; P=8*S
        m=cv2.matchTemplate(G[y0-P:y1+P,x0-P:x1+P],T[y0:y1,x0:x1],cv2.TM_CCOEFF_NORMED); _,v,_,(dx,dy)=cv2.minMaxLoc(m); dx,dy=(dx-P)/S,(dy-P)/S
        w=cv2.warpAffine(r,np.float32([[1,0,dx],[0,1,dy]]),(832,896),flags=cv2.INTER_CUBIC)
        cx,cy=X0+45.2+dx,Y0+31.2+dy; M=np.zeros((896*S,832*S),'uint8'); cv2.ellipse(M,(int(cx*S),int(cy*S)),(int(12.5*S),int(9*S)),0,0,360,255,-1); M=cv2.GaussianBlur(cv2.resize(M,(832,896),interpolation=cv2.INTER_AREA).astype('float32')/255,(0,0),1.3)
        ring=(M>.02)&(M<.35); dc=a[ring][:,:3].mean(0)-w[ring][:,:3].mean(0); a=a.copy(); a[...,:3]=a[...,:3]*(1-M[...,None])+(w[...,:3]+dc)*M[...,None]; print(k,round(dx,2),round(dy,2),round(v,2),dc.round(1))
    A[k]=a.clip(0,255); Image.fromarray(A[k].round().astype('uint8')).save(out+f'frame_{k:03d}.webp',quality=95)
o=Image.new('RGB',(7*300,4*260),(72,40,80))
for n,a in enumerate(A): q=Image.fromarray(a.round().astype('uint8')).crop((375,155,467,235)).resize((300,260),3); o.paste(q,(n%7*300,n//7*260),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/kf.png')
