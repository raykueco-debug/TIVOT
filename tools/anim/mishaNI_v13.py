"""接彈（12-18）：V0→C1→C2→C3→V0 → misha_ni_catch"""
pre=open('mishaNI_v6.py',encoding='utf-8').read(); exec(pre[:pre.index("if 'c' in")])
v=seg('V0','C1',9811)+seg('C1','C2',9812)[1:]+seg('C2','C3',9813)[1:]+seg('C3','V0',9814)[1:]; w_('misha_ni_catch',v); sheet(v[:40],'catch',240,258,8); sheet(v[40:],'catch2',240,258,8); print(len(v))
