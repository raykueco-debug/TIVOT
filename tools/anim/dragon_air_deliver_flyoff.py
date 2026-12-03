# 王座徘徊者空戰覺醒態：飛離畫面（Kling idle→側飛→翻滾→俯視）交件 → resources/enemy/anim/<dst> ＋ anim.json
# 12-04 Ray：「dragon_air_spin_idle2top_kling40_v1_cut 飛離畫面用這個 最後留尾保持原幀數移出畫面」
#   → 選定「cut 後面接原片尾巴」：cut 的格（原片 47→80，照 Ray 剪的）＋ 原片 81→120 全部（不抽格），尾巴那段由程式推出畫面。
# 對齊：Kling 的首格是 dragon_sky_A_wide（1536×1024）縮成 1620×1080 貼在 1920×1080 綠幕的 x=150，輸出 1280×720
#   ⇒ 立繪畫布座標 = ((影片 x × 1.5) − 150) × 1536/1620，y = 影片 y × 1.5 × 1024/1080（解析換算，不量外框）
# 用法：python dragon_air_deliver_flyoff.py <cut 資料夾> <原片格資料夾> <尾巴起格|none> <輸出資料夾>
#   12-04 Ray 改定「不要接尾巴」→ 尾巴起格給 none：只交 cut 那幾格，播完由程式把最後一格推出畫面（v2）
import glob, json, os, sys
from PIL import Image
cut, src, dst = sys.argv[1], sys.argv[2], sys.argv[4]; tail0 = None if sys.argv[3] == 'none' else int(sys.argv[3])
assert not os.path.exists(dst), '輸出資料夾已存在：重交請換版號（_vN+1），不覆蓋舊的'
fc = sorted(glob.glob(os.path.join(cut, 'frame_*.webp')))
fo = sorted(glob.glob(os.path.join(src, 'frame_*.webp')))
ex = json.load(open(os.path.join(cut, 'export.json'), encoding='utf-8'))
assert tail0 is None or max(ex['kept_index']) < tail0, 'cut 已經含尾巴的格'
fs = fc + (fo[tail0:] if tail0 is not None else [])
ims = [Image.open(f).convert('RGBA') for f in fs]
bb = [im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox() for im in ims]
U = (min(b[0] for b in bb if b), min(b[1] for b in bb if b), max(b[2] for b in bb if b), max(b[3] for b in bb if b))
os.makedirs(dst)
for i, im in enumerate(ims): im.crop(U).save(os.path.join(dst, f'frame_{i:02d}.webp'), 'WEBP', quality=82)
sx, sy = 1.5 * 1536 / 1620, 1.5 * 1024 / 1080
cx = lambda x: (x * 1.5 - 150) * 1536 / 1620
j = {'canvas': [1536, 1024], 'box': [round(cx(U[0])), round(U[1] * sy), round((U[2] - U[0]) * sx), round((U[3] - U[1]) * sy)],
     'frames': len(ims), 'fps': 24, 'loop': False, 'px': [U[2] - U[0], U[3] - U[1]], **({'tailFrom': len(fc)} if tail0 is not None else {}),
     'from': ex['from'], 'note': (f'cut {len(fc)} 格（原片 {ex["kept_index"][0]}→{ex["kept_index"][-1]}），不接尾巴；播完由程式把最後一格推出畫面' if tail0 is None else None) or f'cut {len(fc)} 格（原片 {ex["kept_index"][0]}→{ex["kept_index"][-1]}）＋原片 {tail0}→{len(fo)-1} 尾巴 {len(fo)-tail0} 格；tailFrom 起由程式推出畫面'}
json.dump(j, open(os.path.join(dst, 'anim.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
print(os.path.basename(dst), len(ims), '格 box', j['box'], 'tailFrom', j.get('tailFrom'))
