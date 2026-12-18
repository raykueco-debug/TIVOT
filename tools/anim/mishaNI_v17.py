"""接彈重跑（12-18）：V0→H1→張掌循環→H2→H3→V0 → misha_ni_catch2；第 25～72 格＝張掌循環"""
pre=open('mishaNI_v6.py',encoding='utf-8').read(); exec(pre[:pre.index("if 'c' in")])
P=[seg('V0','H1',9842),seg('H1','H1',9841)[1:],seg('H1','H2',9843)[1:],seg('H2','H3',9844)[1:],seg('C3','V0',9814)[1:]]; print([len(x) for x in P])
v=sum(P,[]); w_('misha_ni_catch2',v); sheet(v[:72],'catch',190,205,10); sheet(v[72:],'catch2',190,205,10); print(len(v))
