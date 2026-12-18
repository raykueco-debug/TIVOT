"""待機雙腳錨（12-17 A.L.「用雙腳錨」）：前後靴各一塊模板，逐格次像素比對，平移到與第 1 格同位。"""
import glob, cv2, numpy as np
from PIL import Image
F=sorted(glob.glob('out/enemy_atk/misha_ni_I2/*.webp')); BOX=((432,880,498,950),(445,752,522,818),(564,786,624,850)); PAD=14
def g(f): a=np.asarray(Image.open(f).convert('RGBA')).astype('float32'); al=a[...,3:]/255; return cv2.GaussianBlur((a[...,:3]*al).mean(2),(0,0),.8)
def find(im,t,b):
    x0,y0,x1,y1=b; r=cv2.matchTemplate(im[y0-PAD:y1+PAD,x0-PAD:x1+PAD],t,cv2.TM_CCOEFF_NORMED); _,v,_,(x,y)=cv2.minMaxLoc(r); s=lambda a,b_,c:(a-c)/(2*(a-2*b_+c)+1e-9) if abs(a-2*b_+c)>1e-9 else 0
    dx=s(r[y,x-1],r[y,x],r[y,x+1]) if 0<x<r.shape[1]-1 else 0; dy=s(r[y-1,x],r[y,x],r[y+1,x]) if 0<y<r.shape[0]-1 else 0; return x+dx-PAD,y+dy-PAD,v
R=g(F[0]); T=[R[b[1]:b[3],b[0]:b[2]] for b in BOX]; HB=(490,355,545,415); HT=R[HB[1]:HB[3],HB[0]:HB[2]]
if __name__=='__main__':
    import os,shutil
    P=[[find(g(f),t,b) for t,b in zip(T,BOX)] for f in F]; D=[]
    for p in P:
        q=[x for x in p if x[2]>.8 and max(abs(x[0]),abs(x[1]))<8] or [max(p,key=lambda x:x[2])]; w=np.array([x[2]**8 for x in q]); D.append((np.array([x[:2] for x in q])*w[:,None]).sum(0)/w.sum())
    D=np.array(D); O='out/enemy_atk/misha_ni_I2_foot'; shutil.rmtree(O,ignore_errors=True); os.makedirs(O); res=[]
    for i,f in enumerate(F):
        a=np.asarray(Image.open(f).convert('RGBA')).astype('float32'); a[...,:3]*=a[...,3:]/255; M=np.float32([[1,0,-D[i][0]],[0,1,-D[i][1]]]); o=cv2.warpAffine(a,M,(a.shape[1],a.shape[0]),flags=cv2.INTER_CUBIC).clip(0,255)
        al=o[...,3:]; o[...,:3]=np.where(al>0,o[...,:3]*255/np.maximum(al,1),0); Image.fromarray(o.clip(0,255).round().astype('uint8')).save(f'{O}/frame_{i:03d}.webp',quality=94,method=4)
        m=g(f'{O}/frame_{i:03d}.webp'); res.append([*[find(m,t,b)[:2] for t,b in zip(T,BOX)],find(m,HT,HB)[:2]])
    r=np.array(res); print('位移修正 最大',abs(D).max(0).round(2)); print('修後 各點標準差 (前靴,前筒,後筒,頭)',r.std(0).round(2).tolist(),'最大',abs(r).max(0).round(2).tolist())
