pre=open('mishaNI_v6.py',encoding='utf-8').read(); exec(pre[:pre.index("if 'c' in")])
A=[Image.open(f).convert('RGBA') for f in sorted(glob.glob('out/enemy_atk/misha_ni_bA/*.webp'))]; L_=lambda im:np.asarray(im).astype('float32'); q=[st(L_(A[i])) for i in (18,20)]
A[19]=fix(L_(A[19]),(q[0][0]+q[1][0])/2,(q[0][1]+q[1][1])/2,full=1); A[19].save('out/enemy_atk/misha_ni_bA/frame_019.webp',quality=94)
w_('misha_ni_bAR',A+[Image.open(f).convert('RGBA') for f in sorted(glob.glob('out/enemy_atk/misha_ni_bR/*.webp'))]); sheet(A[17:22],'b20',380,409,5)
