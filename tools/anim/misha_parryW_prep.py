"""米夏 劈落四組的 Wan 輸入（12-17 A.L.「劈落跑wan」）：misha_parry4 對齊好的四宮格 → 1344×832 綠底 in_misha/mishaPW_<組><1~3>.png（腳底、大小與 mishaFL_A 相同）。"""
import cv2, numpy as np
from PIL import Image
src=open('misha_parry4.py',encoding='utf-8').read().replace("O=T+f'anim/","O=f'out/_parryW_tmp/").replace("D=f'out/enemy_atk/","D=f'out/_parryW_tmp/d_").replace("H[n]=(fr,s,tx,ty)","H[n]=(fr,s,tx,ty,[x for x,_ in out])").replace("for n,(fr,s,tx,ty) in","for n,(fr,s,tx,ty,_) in")
exec(src); K=500/1514
fa=meas(np.asarray(Image.open('in_misha/mishaFL_A.png').convert('RGB'))[...,[0,1,2]].copy() if 0 else np.dstack([np.zeros((832,1344,3),'uint8'),(np.abs(np.asarray(Image.open('in_misha/mishaFL_A.png').convert('RGB')).astype(int)-[0,255,0]).sum(-1)>120).astype('uint8')*255]),640,710); print('A',fa)
S=Image.new('RGB',(4*448,4*277))
for j,(n,(fr,s,tx,ty,ims)) in enumerate(H.items()):
    S.paste(Image.open('in_misha/mishaFL_A.png').resize((448,277)),(0,j*277))
    for i in range(3):
        a=np.asarray(ims[i]).astype('float32')/255; a=a.copy(); a[...,:3]*=a[...,3:]; k=s*K; q=cv2.warpAffine(a,np.float32([[k,0,(tx-512)*K+672],[0,k,(ty-1523)*K+650]]),(1344,832),flags=cv2.INTER_CUBIC,borderValue=(0,0,0,0)).clip(0,1)
        o=q[...,:3]+(1-q[...,3:])*np.array([0,1,0],'float32'); im=Image.fromarray((o.clip(0,1)*255).round().astype('uint8')); im.save(f'in_misha/mishaPW_{n}{i+1}.png'); S.paste(im.resize((448,277)),((i+1)*448,j*277))
S.save('C:/Users/Ray Ku/AppData/Local/Temp/claude/s/711142350009/scratchpad/pw.png')
