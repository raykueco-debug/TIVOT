"""左閃：E0 待機→E1 閃→E2 殘影→E3 出畫面，全格 → misha_ni_dashL"""
pre=open('mishaNI_v6.py',encoding='utf-8').read(); exec(pre[:pre.index("if 'c' in")])
v=seg('D0','D1',9984)+seg('D1','D2',9985)[1:]+[(lambda k:k if isinstance(k,Image.Image) else Image.fromarray(np.asarray(k).clip(0,255).round().astype('uint8')))(key(r)) for r in raws('D2',9986)][1:]; w_('misha_ni_dashL',v); sheet(v,'dashL',240,258,8)
