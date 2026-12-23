R(){ env TIVOT_GEN=832x1104 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode ci --files in_nemo/$1.png --end in_nemo/nemo_brL.png --fps 24 --length $2 --width 834 --seed $3 --out out/ci --suffix _w$3 --prompt "$4" 2>&1 | tail -2; }
E='背景全程是一片平整均勻的深黑色，光線與色調全程一致。鏡頭固定。動漫風格，賽璐珞上色，乾淨線稿。'
R nemo_brT 9 51 "銀白色蓬亂捲翹、後髮留長到領口以下、髮尾薄荷綠的少年，仰頭大笑後迅速低下頭，上身往後拉開，咬著牙笑，紅色眼睛從瀏海下盯住鏡頭，雙臂交叉穩穩舉著兩把手槍，頭髮與外套隨動作甩動。$E"
R nemo_brL 33 52 "微風從側面輕輕吹過。銀白色蓬亂捲翹、後髮留長到領口以下、髮尾薄荷綠的少年，髮型全程維持開頭那張圖的形狀與輪廓，瀏海垂在額前，頭頂幾撮彎曲的長髮絲左右搖晃，耳後與後頸的長髮束隨風擺動。上下排牙齒全程緊緊咬合，露齒的笑容像面具一樣定住，紅色眼睛睜著盯住鏡頭。黑色金邊大衣的下擺與衣襬大幅翻飛，像波浪一樣起伏。雙臂交叉穩穩舉著兩把手槍對準鏡頭，姿勢與槍口全程保持原位，胸口隨呼吸起伏。$E"
python -X utf8 - <<'P'
import glob,os
import numpy as np
from PIL import Image
L=np.asarray(Image.open('in_nemo/nemo_brL.png').convert('RGB').resize((834,1112),Image.LANCZOS),float); q=np.linspace(0,100,41); r=[np.percentile(L[...,c],q) for c in range(3)]
A=sorted(glob.glob('out/export/nemocross_hw_oneshot_cut/frame_*.webp'))[:13]; T=sorted(glob.glob('out/ci/nemo_brT_w51/frame_*.webp'))[1:]; W=sorted(glob.glob('out/ci/nemo_brL_w52/frame_*.webp'))[1:]
O='out/ci/nemocross_brlong_v1'; os.makedirs(O,exist_ok=True); F=[Image.open(f).convert('RGB') for f in A+T]
for f in W:
    a=np.asarray(Image.open(f).convert('RGB').resize((834,1112),Image.LANCZOS),float)
    for c in range(3): a[...,c]=np.interp(a[...,c],np.percentile(a[...,c],q)+np.arange(41)*1e-3,r[c])
    F.append(Image.fromarray(a.clip(0,255).astype('uint8')))
s=Image.new('RGB',(10*190,5*253))
for i,f in enumerate(F):
    f=f.resize((834,1112)); f.save(f'{O}/frame_{i:02d}.webp',quality=93)
    if i>=11 and i<61: s.paste(f.resize((190,253)),(((i-11)%10)*190,((i-11)//10)*253))
s.save(O+'/sheet.jpg',quality=92); print(O,len(F))
P
