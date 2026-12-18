exec(open('mishaNI_v6.py',encoding='utf-8').read().split("if 'c' in")[0])
for n,(a,x,y) in enumerate((('W1',9861,9862),('W2',9863,9864))): v=seg('V0',a,x)+seg(a,'V0',y)[1:]; w_('misha_ni_cut'+'LR'[n],v); sheet(v,'cut'+'LR'[n],270,291,7)
