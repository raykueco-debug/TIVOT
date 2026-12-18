"""新畫風接片（12-18）：i＝V0 循環 → misha_ni_nI；a＝V0→V1→F→F2（後段沿用 9953）→ misha_ni_nA"""
import sys; pre=open('mishaNI_v6.py',encoding='utf-8').read(); exec(pre[:pre.index("if 'c' in")])
if 'i' in sys.argv[1]: v=seg('V0','V0',9801)[:-1]; w_('misha_ni_nI',v); sheet(v[::3],'nI',300,323,8); print(len(v))
if 'a' in sys.argv[1]: v=seg('V0','V1',9802)+seg('V1','F',9803)[1:]+seg('F','F2',9953)[1:]; w_('misha_ni_nA',v); sheet(v,'nA',240,258,8); print(len(v))
