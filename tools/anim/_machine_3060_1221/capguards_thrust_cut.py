# 12-20 A.L.「用這個 之後這系列的劍擊都用這個邏輯」：刺擊三段（25＋17＋33）接成 75 格 → 照 capguards_cut_2（旅店 1 號）的格號剪。用法：python capguards_thrust_cut.py <名>
import sys,json,os,shutil
n=sys.argv[1]; R='out/enemy_atk/capguards/'; J=f'{R}{n}_thrust_join'; X=f'out/export/capguard_{n}_thrust_cut'; c=json.load(open('out/export/capguards_cut_2/export.json'))
assert not os.path.exists(J) and not os.path.exists(X),'已存在'
out=[]; seg=[json.load(open(f'{R}{n}_{s}/meta.json',encoding='utf-8')) for s in('T1A_thrust1','T2mid_thrust2','T3end_thrust3')]; assert [len(s['frames']) for s in seg]==[25,17,33]
os.makedirs(J)
for s,a in zip(('T1A_thrust1','T2mid_thrust2','T3end_thrust3'),seg):
    for f in a['frames']: o=f'frame_{len(out):02d}.webp'; shutil.copy2(f'{R}{n}_{s}/{f}',f'{J}/{o}'); out.append(o)
a.update(name=n+'_thrust_join',frames=out,fps=24,duration_ms=len(out)/24*1000,bytes=sum(os.path.getsize(f'{J}/{f}') for f in out)); json.dump(a,open(J+'/meta.json','w',encoding='utf-8'),indent=1,ensure_ascii=False)
os.makedirs(X)
for k,i in enumerate(c['kept_index']): shutil.copy2(f'{J}/{out[i]}',f'{X}/frame_{k:02d}.webp')
json.dump({**c,'from':J[4:]},open(X+'/export.json','w'),indent=1); print('剪好',n,len(c['kept_index']),'格')
