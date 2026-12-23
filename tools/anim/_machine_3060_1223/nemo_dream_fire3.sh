# 尼莫 夢境戰 開槍段第三跑：第二跑槍口沒動，這裡把後座寫大（槍口往上彈到指天再砸回來）。接在 ADM2 後面。
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; PY=../.venv/Scripts/python.exe
until grep -q ALLDONE out/nemo_dream_ADM2.log; do sleep 5; done
export TIVOT_BG=cyan TIVOT_GEN=832x1104 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8
WHO="anime silver-haired young fighter with mint green hair tips in a black military coat with gold trim, a black M1911 pistol in each hand, faint calm smile, red eyes locked on the camera."
END="His hair and long coat tails flutter. plain solid cyan background, static camera, anime cel shading, clean lineart"
run(){ $PY -X utf8 tivot_wan.py --files in_nemo/nemo_dream_$1.png --end in_nemo/nemo_dream_$1.png --mode idle --fps 16 --width 832 --length 13 --seed $2 --suffix _$3_$2 --out out/enemy_atk --prompt "$WHO $4 $END"; }
K="violent recoil throws the muzzle up until it points at the sky, elbow bending, forearm whipping upward beside his face, then he slams the pistol back down onto aim at the camera"
run KA 12234 Af1 "Low wide stance. The pistol in the foreground hand bucks hard: $K. His front shoulder is knocked back and his whole torso twists with the kick, then snaps forward again. The other pistol keeps aiming at the camera."
run KA 12235 Af2 "Low wide stance. The pistol in the rear hand bucks hard: $K. His rear shoulder is knocked back and his whole torso twists with the kick, then snaps forward again. The foreground pistol keeps aiming at the camera."
B="Hanging in mid air in a leaping pose. Both pistols buck hard at the same instant: violent recoil throws both muzzles up until they point at the sky, elbows bending, forearms whipping upward, his torso knocked back in the air, then he slams both pistols back down onto aim at the camera."
run KD 12243 Dfire "$B"
run KM 12253 Mfire "$B"
echo ALLDONE
