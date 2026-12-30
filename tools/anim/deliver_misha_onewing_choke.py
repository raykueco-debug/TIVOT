"""單翼米夏掐脖交件（12-30 A.L.「misha_onewing_choke_full_v2_cut 最後一格放髮飄loop」）。用法：py tools/anim/deliver_misha_onewing_choke.py
前 9 拍＝choke_full_v2 的剪片（待機→張手撲出→掐住），後 48 拍＝chokehold_v3 髮飄循環（遊戲端 suck.loop [9,56]）。
抓取畫布在 1254 立繪座標的位置＝起始格擺待機時用的那個框。"""
import json, os, shutil, sys
sys.stdout.reconfigure(encoding='utf-8')
O = r'C:/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan/out/'; D = 'resources/enemy/anim/misha_onewing_choke_v1/'; os.makedirs(D, exist_ok=True)
e = json.load(open(O+'export/misha_onewing_choke_full_v2_cut/export.json')); assert set(e['holds']) == {1} and not any(e.get('xf') or [])
L = [f"{O}{e['from']}/frame_{k:02d}.webp" for k in e['kept_index']]
L += [f'{O}enemy_atk/misha_onewing_chokehold_v3/frame_{k:02d}.webp' for k in range(48)]
for n, p in enumerate(L): shutil.copy2(p, f'{D}frame_{n:02d}.webp')
json.dump({'canvas': [1254, 1254], 'box': [-39, -560, 1340, 2010], 'frames': len(L), 'fps': 24, 'loop': False, 'px': [960, 1440]}, open(D+'anim.json', 'w'))
print(len(L))
# 退回片 R（A.L. 12-31 剪的 misha_onewing_choke_R_v1_cut：打仰→後跳回待機）。「命中瞬間…慢動作」⇒ 命中後那幾格把中間格補回來、一格停 3→2→1 拍，其餘照剪法
R = 'resources/enemy/anim/misha_onewing_choke_r_v1/'; os.makedirs(R, exist_ok=True)
e = json.load(open(O+'export/misha_onewing_choke_R_v1_cut/export.json')); k = e['kept_index']; assert k[:3] == [0, 11, 21] and set(e['holds']) == {1} and not any(e['xf'])
seq = [0]+[11]*3+[i for i in (21, 22, 23, 24) for _ in range(3)]+[i for i in (25, 26, 27, 28) for _ in range(2)]+[29, 30, 31]+[i for i in k if i > 31]
u = sorted(set(seq))
for n, i in enumerate(u): shutil.copy2(f"{O}{e['from']}/frame_{i:02d}.webp", f'{R}frame_{n:02d}.webp')
json.dump({'canvas': [1254, 1254], 'box': [-39, -560, 1340, 2010], 'frames': len(u), 'fps': 24, 'loop': False, 'px': [960, 1440], 'seq': [u.index(i) for i in seq]}, open(R+'anim.json', 'w'))
print('R', len(u), len(seq), {i: seq.index(i) for i in (11, 21, 39, 41, 47, 55, 58, 66)})
# 擊敗（12-30 A.L. 剪 misha_onewing_I_down_v1_cut；「48以後loop 不用接觸不良」）：跪下去 26 格 → 跪著喘氣循環 64 格（從第 1 格起，第 0 格＝跪地最後一格）
BX = [-336.5, -120.1, 1948.7, 1429.1]   # 與待機同一個生成空間（FIT .86／OY .7）
e = json.load(open(O+'export/misha_onewing_I_down_v1_cut/export.json')); assert set(e['holds']) == {1} and not any(e['xf']) and e['kept_index'][-1] == 48
# 喘氣循環改照 A.L. 剪的 misha_onewing_kneel_loop_v1_cut（12-31，30 格 43 拍，停格走 seq）
k = json.load(open(O+'export/misha_onewing_kneel_loop_v1_cut/export.json')); assert not any(k['xf'])
for name, x, loop in (('misha_onewing_down_v1', e, False), ('misha_onewing_kneel_v2', k, True)):
    q = f'resources/enemy/anim/{name}/'; os.makedirs(q, exist_ok=True)
    for n, i in enumerate(x['kept_index']): shutil.copy2(f"{O}{x['from']}/frame_{i:02d}.webp", f'{q}frame_{n:02d}.webp')
    J = {'canvas': [1254, 1254], 'box': BX, 'frames': len(x['kept_index']), 'fps': x['fps'], 'loop': loop, 'px': [960, 704]}
    if set(x['holds']) != {1}: J['seq'] = [n for n, h in enumerate(x['holds']) for _ in range(h)]
    json.dump(J, open(q+'anim.json', 'w')); print(name, len(x['kept_index']), len(J.get('seq', [])))
