# Hunyuan 原始 glb 轉軸（12-14 蜘蛛平攤版：拿「俯視圖」當正面餵 Hunyuan，背＝+z、頭＝+y ⇒ 轉回遊戲軸 頭＝+z、背＝+y）
# 新座標 (x,y,z) ← (−x, z, y)：繞 x 轉 −90° 再繞 y 轉 180°（正交、行列式 +1，三角形繞向不用改）
# 用法：py tools/sky3d/reorient.py <in.glb> <out.glb>
import sys, json, struct, numpy as np
b=bytearray(open(sys.argv[1],'rb').read()); jl=struct.unpack_from('<I',b,12)[0]; J=json.loads(b[20:20+jl]); bo=20+jl+8
for m in J['meshes']:
    for pr in m['primitives']:
        for key in ('POSITION','NORMAL'):
            if key not in pr['attributes']: continue
            A=J['accessors'][pr['attributes'][key]]; V=J['bufferViews'][A['bufferView']]; off=bo+V.get('byteOffset',0)+A.get('byteOffset',0)
            P=np.frombuffer(bytes(b[off:off+A['count']*12]),np.float32).reshape(-1,3)
            Q=np.stack([-P[:,0],P[:,2],P[:,1]],1).astype(np.float32); b[off:off+Q.nbytes]=Q.tobytes()
            if 'min' in A: A['min']=Q.min(0).tolist(); A['max']=Q.max(0).tolist()
js=json.dumps(J,separators=(',',':')).encode(); js+=b' '*((-len(js))%4)
b=b[:12]+struct.pack('<I',len(js))+b'JSON'+js+b[20+jl:]; struct.pack_into('<I',b,8,len(b))
open(sys.argv[2],'wb').write(b); print('ok',sys.argv[2])
