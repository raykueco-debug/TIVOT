# 收劍段重跑：bash capguards_thrust_redo.sh <種子> <名…>；輸出 _thrust3_s<種子>、剪到 thrust_cut_s<種子>，舊的不動
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan; export PYTHONIOENCODING=utf-8; PY="../.venv/Scripts/python.exe -X utf8"; I=in_capguards/atk; O=out/enemy_atk/capguards; S=$1; shift
for n in "$@"; do
 env TIVOT_GEN=832x832 TIVOT_FIT=1 $PY tivot_wan.py --files $I/${n}_T3end.png --end $I/${n}_T1A.png --mode idle --fps 24 --length 33 --width 832 --seed $S --prompt "the armored swordsman pulls his sword arm back, pushes off the front foot and steps backward into his ready stance, rigid straight narrow steel sword held firm in his hand, coat settling, constant even colors, camera fixed, plain green background, anime cel shading, clean lineart" --out $O --suffix _thrust3_s$S > out/capguards_redo_${n}_$S.log 2>&1 || { echo "FAIL $n"; continue; }
 $PY edge_check.py $O/${n}_T3end_thrust3_s$S; $PY - $n $S <<'P'
import sys,json,glob,shutil,os
n,S=sys.argv[1:]; R='out/enemy_atk/capguards/'; L=[p for s in('T1A_thrust1','T2mid_thrust2',f'T3end_thrust3_s{S}') for p in sorted(glob.glob(f'{R}{n}_{s}/frame_*.webp'))]; assert len(L)==75
c=json.load(open('out/export/capguards_cut_2/export.json')); X=f'out/export/capguard_{n}_s{S}_thrust_cut'; os.makedirs(X)
for k,i in enumerate(c['kept_index']): shutil.copy2(L[i],f'{X}/frame_{k:02d}.webp')
json.dump({**c,'from':f'{n} s{S}'},open(X+'/export.json','w'),indent=1); print('剪好',n,S)
P
done
