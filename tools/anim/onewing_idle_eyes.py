"""覺醒米夏待機的眼光（12-31 A.L.「i全程眼都要泛紅光 有光就好」）：逐格追頭的位移，寫進 anim.json 的 head／aura.eyes（niaura 畫）。用法：py -X utf8 tools/anim/onewing_idle_eyes.py"""
import json, numpy as np
from PIL import Image
S = r'C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/export/misha_onewing_I_v1_cut/frame_%02d.webp'
def g(i):
    a = np.asarray(Image.open(S % i).convert('RGBA')).astype(float); return a[..., :3].mean(2)*a[..., 3]/255
f0 = g(0); X0, Y0, X1, Y1 = 436, 128, 482, 186; T = f0[Y0:Y1, X0:X1]; T = (T-T.mean())/T.std()   # 髮旋＋瀏海＋手指
def at(f, x, y): p = f[y:y+T.shape[0], x:x+T.shape[1]]; return ((p-p.mean())/(p.std()+1e-6)*T).mean()
O = []; px, py = X0, Y0
for i in range(68):
    f = g(i); C = {(x, y): at(f, x, y) for x in range(px-6, px+7) for y in range(py-6, py+7)}
    px, py = max(C, key=C.get); v = lambda a, b: C.get((a, b), at(f, a, b))
    sub = lambda l, c, r: 0 if l+r-2*c == 0 else max(-.5, min(.5, .5*(l-r)/(l+r-2*c)))
    c = v(px, py); O.append((px-X0+sub(v(px-1, py), c, v(px+1, py)), py-Y0+sub(v(px, py-1), c, v(px, py+1)), c))
O = np.array(O); print('最低相關', O[:, 2].min().round(2), '位移範圍', O[:, :2].min(0), O[:, :2].max(0), '首尾差', O[0, :2]-O[-1, :2])
D = 'resources/enemy/anim/misha_onewing_idle_v1'
for d in (D, D+'_slim'):
    j = json.load(open(d+'/anim.json')); A = j['aura']; B = j['box']; F = A['frame']; k = B[2]/j['px'][0]; u = k*960/F[2]   # k＝片子 px → 立繪座標；u＝→ 設計片框 960
    Q = 1.336; ox, oy = 137.9-110*Q, 246.9-130*Q
    A['eyes'] = [[round(ox+(x*k+B[0]-F[0])/F[2]*960*Q, 1), round(oy+(y*k+B[1]-F[1])/F[3]*960*Q, 1)] for x, y in ((440.8, 184.4), (463.0, 188.2))]; A['eyeRo'] = .2
    # head 逐拍（seq 展開之後的順序＝剪片的 68 拍）
    j['head'] = [[round(a*u, 2), round(b*u, 2), 0] for a, b, _ in O]
    json.dump(j, open(d+'/anim.json', 'w')); print(d, A['eyes'], len(j['head']), len(j.get('seq', [])) or j['frames'])
