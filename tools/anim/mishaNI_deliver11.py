"""夢魘米夏新畫風 A（12-18）：misha_ni_nA 套 A.L. 的 misha_ni_bAR_cut 剪法；R 新畫風還沒跑完前先沿用 bR2 → man_misha_ni_rush_v8"""
import glob; s=open('mishaNI_deliver9.py',encoding='utf-8').read(); s=s.replace('out/enemy_atk/misha_ni_bAR/*.webp','out/enemy_atk/misha_ni_nA/*.webp').replace('rush_v7','rush_v8'); exec(s)
o=Image.new('RGB',(17*150,162),(72,40,80))
for n,i in enumerate(KA): q=Image.open(A[i]).convert('RGBA').resize((150,162)); o.paste(q,(n*150,0),q)
o.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/kf.png')
