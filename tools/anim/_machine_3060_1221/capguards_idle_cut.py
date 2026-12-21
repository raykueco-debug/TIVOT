# 12-20 A.L.「capguards_cut 交件 idle都這樣剪」：同一組格號套到 16 人待機；缺腳的舊版（square1/uptown1 的 _idle）不用，改吃 _idle2。已剪的跳過
import json,os,shutil
R='out/enemy_atk/capguards/'; X='out/export/'; c=json.load(open(X+'capguards_cut/export.json'))
N='hotel1 hotel2 hotel3 uptown1 uptown2 uptown3 uptown4 square1 square2 square3 square4 square5 downtown1 downtown2 downtown3 downtown4'.split()
for n in N:
    s=f"{R}{n}_A{'_idle2' if n in('square1','uptown1') else '_idle'}"; d=f'{X}capguard_{n}_idle_cut'
    if os.path.exists(d): print('已剪',n); continue
    if not os.path.exists(s+'/meta.json'): print('還沒跑完',n); continue
    f=json.load(open(s+'/meta.json'))['frames']; assert len(f)==48,(n,len(f))
    os.makedirs(d)
    for k,i in enumerate(c['kept_index']): shutil.copy2(f'{s}/{f[i]}',f'{d}/frame_{k:02d}.webp')
    json.dump({**c,'from':s[4:]},open(d+'/export.json','w'),indent=1); print('剪好',n,len(c['kept_index']),'格')
