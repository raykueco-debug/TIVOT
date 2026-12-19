# -*- coding: utf-8 -*-
"""升降梯音效（12-19 A.L.「升降梯運作中放隆隆持續音效 還有鎖鍊音／到達要有停止音效」）。
全部由遊戲既有的三支合成：se_earthquake（隆隆底）、se_chain_heavy（鎖鍊）、se_crush_deepmetal（停下的重擊）。
輸出 se_lift_loop.m4a（無縫循環）、se_lift_stop.m4a。用法：py -X utf8 tools/make_lift_se.py"""
import os, subprocess, numpy as np
SE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'resources', 'audio', 'se')
SR = 44100
def load(n):
    r = subprocess.run(['ffmpeg','-v','error','-i',os.path.join(SE,n+'.m4a'),'-ar',str(SR),'-ac','2','-f','f32le','-'],capture_output=True,check=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1,2).astype(np.float64)
def save(n, x):
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','aac','-b:a','128k',os.path.join(SE,n+'.m4a')],input=x.astype(np.float32).tobytes(),check=True)
def speed(x, k):   # k<1＝慢而低
    t = np.arange(0, len(x)-1, k); i = t.astype(int); f = (t-i)[:,None]
    return x[i]*(1-f)+x[i+1]*f
def rms(x): return float(np.sqrt((x**2).mean()))
def lowpass(x, hz):
    F = np.fft.rfft(x, axis=0); fr = np.fft.rfftfreq(len(x), 1/SR)
    return np.fft.irfft(F/np.sqrt(1+(fr/hz)**4)[:,None], len(x), axis=0)
quake, chain, metal = load('se_earthquake'), load('se_chain_heavy'), load('se_crush_deepmetal')
# 隆隆底：取中段、壓平音量起伏、頭尾等功率交疊
N, X = int(8.0*SR), int(1.2*SR)
b = lowpass(speed(quake, 0.85), 900)
b = b[int(2.0*SR):int(2.0*SR)+N+X]; assert len(b) == N+X
w = int(0.5*SR); c = np.cumsum(np.pad((b**2).mean(1), (w//2, w-w//2), mode='reflect')); env = np.sqrt((c[w:]-c[:-w])/w)[:len(b)]
b = b/env[:,None]; u = np.linspace(0, np.pi/2, X)[:,None]
loop = b[:N].copy(); loop[:X] = b[:X]*np.sin(u)+b[N:]*np.cos(u)
loop *= 0.13/rms(loop)
def add(dst, src, at, g, wrap=False):
    i = int(at*SR)+np.arange(len(src))
    if wrap: i %= len(dst)
    else: src, i = src[i<len(dst)], i[i<len(dst)]
    np.add.at(dst, i, src*g)
cn = chain/np.abs(chain).max()
for at, k, g in ((0.4,.92,.30),(2.3,1.0,.22),(3.9,.86,.32),(5.6,1.06,.20),(6.9,.95,.27)): add(loop, speed(cn,k), at, g, True)
loop *= min(1, 0.9/np.abs(loop).max()); save('se_lift_loop', loop)
# 停下：重擊 → 鎖鍊甩動漸弱＋餘震
st = np.zeros((int(3.0*SR),2)); mn = metal/np.abs(metal).max()
add(st, speed(mn,.72), 0, .8); add(st, speed(cn,.82), .16, .42); add(st, speed(cn,.95), .85, .20); add(st, speed(cn,1.05), 1.5, .09)
q = b[:len(st)]*0.13*np.exp(-np.arange(len(st))/SR*2.2)[:,None]; add(st, q/1.0, 0, 1.6)
st[-int(.4*SR):] *= np.linspace(1,0,int(.4*SR))[:,None]
st *= 0.9/np.abs(st).max(); save('se_lift_stop', st)
d = load('se_lift_loop'); print('loop', len(d)/SR, 'rms', rms(d), 'seam', np.abs(d[0]-d[-1]).max(), 'typ step', np.abs(np.diff(d,axis=0)).mean())
