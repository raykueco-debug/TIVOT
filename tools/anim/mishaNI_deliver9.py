"""夢魘米夏 A＋R 無氣浪版（12-18）：A＝misha_ni_bAR_cut（A.L. 剪 17 格）、R＋血振＝misha_ni_bR2 副理剪 → man_misha_ni_rush_v7"""
import glob; s=open('mishaNI_deliver7.py',encoding='utf-8').read(); exec(s[:s.index('import cv2')]); exec(s[s.index('def deliver'):s.index('# A v6')])
A=sorted(glob.glob('out/enemy_atk/misha_ni_bAR/*.webp')); R=sorted(glob.glob('out/enemy_atk/misha_ni_bR2/*.webp'))
KA=json.load(open('out/export/misha_ni_bAR_cut/export.json'))['kept_index']
CUT=[(0,5),(4,1),(6,1),(8,1),(9,1),(10,1),(11,1),(13,1),(14,3),(16,1),(18,1),(20,1),(22,1),(24,2),(26,1),(27,1),(28,2),(30,1),(32,1),(34,1),(36,1),(38,1),(40,1),(42,1),(44,1),(46,1),(48,1)]
n=len(KA); deliver([A[i] for i in KA]+[R[i] for i,_ in CUT],list(range(n))+[n+j for j,(i,h) in enumerate(CUT) for _ in range(h)],'man_misha_ni_rush_v7',0,0,[W,H],False)
