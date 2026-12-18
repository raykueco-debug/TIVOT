"""夢魘米夏 A＋後撤 R＋血振（12-18 新畫風全套）→ man_misha_ni_rush_v9；A＝A.L. 的 misha_ni_bAR_cut 剪法，R＋血振＝副理剪"""
import glob; s=open('mishaNI_deliver7.py',encoding='utf-8').read(); exec(s[:s.index('import cv2')]); exec(s[s.index('def deliver'):s.index('# A v6')]); HH=H
g=lambda n:sorted(glob.glob(f'out/enemy_atk/{n}/*.webp')); A,B,R=g('misha_ni_nA'),g('misha_ni_back'),g('misha_ni_nR'); KA=json.load(open('out/export/misha_ni_bAR_cut/export.json'))['kept_index']
T=g('misha_ni_nR_trim'); T=[T[i] for i in json.load(open('out/export/misha_ni_nR_trim_cut/export.json'))['kept_index']]; H=[1]*len(T)
L=[(A[i],1) for i in KA]+list(zip(T,H)); seq=[n for n,(_,h) in enumerate(L) for _ in range(h)]; print(len(seq))
deliver([f for f,_ in L],seq,'man_misha_ni_rush_v11',0,0,[W,HH],False)
