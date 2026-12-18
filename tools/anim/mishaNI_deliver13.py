"""夢魘米夏 A＋後撤 R＋血振（12-18 新畫風全套）→ man_misha_ni_rush_v9；A＝A.L. 的 misha_ni_bAR_cut 剪法，R＋血振＝副理剪"""
import glob; s=open('mishaNI_deliver7.py',encoding='utf-8').read(); exec(s[:s.index('import cv2')]); exec(s[s.index('def deliver'):s.index('# A v6')])
g=lambda n:sorted(glob.glob(f'out/enemy_atk/{n}/*.webp')); A,B,R=g('misha_ni_nA'),g('misha_ni_back'),g('misha_ni_nR'); KA=json.load(open('out/export/misha_ni_bAR_cut/export.json'))['kept_index']
CB=[(2,1),(4,1),(5,1),(6,1),(7,1),(8,1),(9,1),(10,1),(11,1),(12,2),(13,1),(14,1),(15,2),(16,1),(17,1),(18,1),(19,1),(20,1),(21,1),(23,1)]
CR=[(0,4),(2,1),(4,1),(5,1),(6,1),(7,1),(8,1),(9,1),(10,1),(13,1),(14,1),(15,1),(16,1),(17,1),(18,1),(19,2),(20,3),(21,1),(22,1),(24,2)]+[(i,1) for i in range(26,49,2)]
L=[(A[i],1) for i in KA]+[(B[i],h) for i,h in CB]+[(R[i],h) for i,h in CR]; seq=[n for n,(_,h) in enumerate(L) for _ in range(h)]
cum=lambda n:sum(h for _,h in L[:n]); print('後撤起',cum(17),'全身入窗',cum(17+8),'站穩',cum(17+15),'血振起',cum(17+len(CB)),'甩',cum(17+len(CB)+3),'總',len(seq))
deliver([f for f,_ in L],seq,'man_misha_ni_rush_v9',0,0,[W,H],False)
