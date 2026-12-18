pre=open('mishaNI_v6.py',encoding='utf-8').read(); exec(pre[:pre.index("if 'c' in")])
v=[fix(x,*st(np.asarray(Image.open('in_mishaNI/J0_a.png')).astype('float32'))) if 0 else x for x in seg('J0','Q5',9985)][::-1]; w_('misha_ni_ret',v); sheet(v,'ret',240,258,8)
