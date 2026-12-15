"""擊敗用的兩支音效（原檔不動）：
 se_treedragon_slide ＝ 爪子刮地滑落（se_cannonslide 0.8～2.0 秒的拖行 ＋ se_brickcrush 碎石墊底）
 se_treedragon_fallroar ＝ 龍吼越掉越遠（se_enemy_dragonroar：音高慢慢下滑、高頻慢慢不見、音量慢慢變小、回音越來越重）"""
import subprocess,numpy as np
SR=44100; D='resources/audio/se/'
def rd(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',D+f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,'f4').astype(float)
def wr(n,x):
    x=x/np.abs(x).max()*.89; subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','aac','-b:a','80k',D+n+'.m4a'],input=x.astype('f4').tobytes(),check=True); print(n,round(len(x)/SR,2),'秒')
a=rd('se_cannonslide.mp3')[int(.8*SR):int(2.0*SR)]; b=rd('se_brickcrush.m4a')[:len(a)]; n=min(len(a),len(b)); t=np.arange(n)/SR
wr('se_treedragon_slide',(a[:n]/np.abs(a).max()+.8*b[:n]/np.abs(b).max())*np.minimum(1,t/.02)*np.clip((t[-1]-t)/.35,0,1))
r=rd('se_enemy_dragonroar.mp3')[int(.12*SR):int(3.5*SR)]; T=3.4; N=int(T*SR); t=np.arange(N)/SR; p=t/T
rate=1-.30*p; pos=np.cumsum(rate); x=np.interp(pos,np.arange(len(r)),r,right=0)
fc=9000*(350/9000)**(p**.8); al=1-np.exp(-2*np.pi*fc/SR); y=x.copy()
for _ in range(2):
    s=0.; o=np.empty(N)
    for i in range(N): s+=al[i]*(y[i]-s); o[i]=s
    y=o
y=np.concatenate([y*10**(-34*p/20),np.zeros(int(.9*SR))]); rng=np.random.default_rng(3); m=int(1.6*SR); ir=rng.standard_normal(m)*np.exp(-np.arange(m)/SR/.42); ir=np.convolve(ir,np.ones(14)/14,'same'); ir/=np.sqrt((ir**2).sum())
L=len(y); wet=np.fft.irfft(np.fft.rfft(y,2**19)*np.fft.rfft(ir,2**19))[:L]; q=np.clip(np.arange(L)/N,0,1)
z=y*(1-.5*q)+wet*(.15+.75*q); z*=np.clip((L-np.arange(L))/(.5*SR),0,1); wr('se_treedragon_fallroar',z)
e=int(.3*SR); print('每 0.3 秒響度 dB',[round(20*np.log10(np.sqrt((z[i:i+e]**2).mean())/np.abs(z).max()+1e-9)) for i in range(0,L-e,e)])
