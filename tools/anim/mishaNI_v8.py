"""純人物版 A／R 接片（12-18）：a＝N0→T2→F→F2（後段沿用 9953，本來就沒有氣浪）；r＝N1→N2→N3→N0。全格 → misha_ni_bA／misha_ni_bR"""
import sys; pre=open('mishaNI_v6.py',encoding='utf-8').read(); exec(pre[:pre.index("if 'c' in")])
if 'a' in sys.argv[1]: v=seg('N0','T2',9961)+seg('T2','F',9962)[1:]+seg('F','F2',9953)[1:]; w_('misha_ni_bA',v); sheet(v,'bA',240,258,8)
if 'r' in sys.argv[1]:
    v=[]
    for n,(a,b,s) in enumerate((('N1','N2',9971),('N2','N3',9972),('N3','N0',9973))): v+=[blood(x,r,1) for x,r in zip(seg(a,b,s),raws(a,s))][1 if n else 0:]
    w_('misha_ni_bR',v); sheet(v,'bR',240,258,8)
