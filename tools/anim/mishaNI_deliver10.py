"""夢魘米夏左閃（12-18 A.L. 剪 misha_ni_dashL_cut，6 格）→ man_misha_ni_dash_v1；消失與刃光由程式（enemy.js blinkOut）"""
import glob; s=open('mishaNI_deliver7.py',encoding='utf-8').read(); exec(s[:s.index('import cv2')]); exec(s[s.index('def deliver'):s.index('# A v6')])
F=sorted(glob.glob('out/export/misha_ni_dashL_cut/*.webp')+glob.glob('out/export/misha_ni_dashL_cut/*.png')); print(len(F),Image.open(F[0]).size)
deliver(F,list(range(len(F))),'man_misha_ni_dash_v1',0,0,[W,H],False)
