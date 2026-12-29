"""暴走安雅 D 振翅片補順（12-29 A.L.「動作不夠順」）：HappyWan 那支 73 格只有約 30 張不同的畫（每 2～3 格才換一張），
用 RIFE 4.7 把兩張畫之間的動作算出來（不是淡化），讓 24 格每格都有新畫面；循環段（原片 47～57）首尾也用同一套補過去。
拍點不變：47 拍振翅 → 48 拍循環（12 拍一圈 ×4，跟原片同速）→ 15 拍收回，共 110 拍，config 的 fx 拍號照舊。
用法（ComfyUI 的 python）：python tools/anim/smooth_anya_flap.py"""
import json, os, sys, glob, types
import numpy as np, torch
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')
C = r'C:/Users/Ray Ku/Desktop/ComfyUI-master/'
S = C+'tivot_wan/out/enemy_atk/anya_rampage_flap_hw_v2/'
D = 'resources/enemy/anim/anya_rampage_flap_v2/'; os.makedirs(D, exist_ok=True)
import importlib.util
src = open(C+'custom_nodes/ComfyUI-Frame-Interpolation/vfi_models/rife/rife_arch.py', encoding='utf-8').read()
cm = types.ModuleType('comfy'); mm = types.ModuleType('comfy.model_management'); mm.get_torch_device = lambda: torch.device('cuda'); mm.soft_empty_cache = lambda *a: None
cm.model_management = mm; sys.modules['comfy'] = cm; sys.modules['comfy.model_management'] = mm
ns = {'__name__': 'rife_arch'}; exec(compile(src, 'rife_arch', 'exec'), ns)
net = ns['IFNet'](arch_ver='4.7'); net.load_state_dict(torch.load(C+'custom_nodes/ComfyUI-Frame-Interpolation/ckpts/rife/rife47.pth', weights_only=True)); net.eval().cuda()
F = [np.asarray(Image.open(f'{S}frame_{i:02d}.webp').convert('RGBA')).astype(np.float32)/255 for i in range(73)]
sm = [np.asarray(Image.open(f'{S}frame_{i:02d}.webp').convert('RGBA').resize((120, 68))).astype(float) for i in range(73)]
new = [0]+[i for i in range(1, 73) if np.abs(sm[i]-sm[i-1]).mean() > 3]   # 真的換畫的那幾格
print('不同的畫：', new)
def pack(a):   # 前三通道＝灰底合成（給網路算位移），後四通道＝預乘 RGBA（跟著同一份位移搬，邊緣才不會有黑漬）
    pm = a[..., :3]*a[..., 3:]; x = np.concatenate([pm+0.35*(1-a[..., 3:]), pm, a[..., 3:]], -1)
    x = np.pad(x, ((0, 48), (0, 0), (0, 0)), mode='edge'); return torch.from_numpy(x.transpose(2, 0, 1)[None]).cuda()
def mid(i, j, t):
    if t < 0.02: return F[i]
    if t > 0.98: return F[j]
    with torch.no_grad(): o = net(pack(F[i]), pack(F[j]), t, [8, 4, 2, 1], False, True, True)[0].cpu().numpy().transpose(1, 2, 0)[:720].clip(0, 1)
    al = o[..., 6]; al[al < 0.02] = 0
    return np.dstack([(o[..., 3:6]/np.maximum(al, 1e-3)[..., None]).clip(0, 1), al])
def track(keys, times, n):   # keys＝畫、times＝各畫落在第幾拍；輸出 0..n-1 拍
    out = []
    for k in range(n):
        s = max(q for q in range(len(times)) if times[q] <= k)
        out.append(F[keys[s]] if s == len(keys)-1 else mid(keys[s], keys[s+1], (k-times[s])/(times[s+1]-times[s])))
    return out
LP = [i for i in new if 47 <= i <= 57]; P = 12; print('循環的畫：', LP)
step = P/len(LP)/1
A = [i for i in new if i < 47]; a = track(A+[LP[0]], A+[47], 47)
b = track(LP+[LP[0]], [q*step for q in range(len(LP)+1)], P)
Z = [i for i in new if i > 57]; c = track([LP[0]]+Z, [0]+[i-55 for i in Z], 16)[1:]
fr = a+b+c
for f in glob.glob(D+'frame_*.webp'): os.remove(f)
for i, x in enumerate(fr): Image.fromarray((x*255).round().astype(np.uint8)).save(f'{D}frame_{i:02d}.webp', quality=90, method=6)
j = {'canvas': [1536, 1024], 'box': [-946.4, -760.7, 3428.6, 1928.6], 'fps': 24, 'loop': False, 'px': [1280, 720]}; j['frames'] = len(fr)
j['seq'] = list(range(47))+list(range(47, 59))*4+list(range(59, 59+len(c))); json.dump(j, open(D+'anim.json', 'w')); print(len(fr), len(j['seq']))
q = [np.asarray(Image.fromarray((x*255).astype(np.uint8)).resize((120, 68))).astype(float) for x in fr]
print([round(float(np.abs(q[s2]-q[s1]).mean()), 1) for s1, s2 in zip(j['seq'], j['seq'][1:])])
