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
