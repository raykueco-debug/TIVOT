cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"
T="silver-haired young male fighter with short hair in a white and black military uniform with gold trim and a long dark navy cape, holding one very long curved saber of constant length in his right hand, full body, plain green background, static camera, anime cel shading, clean lineart"
B="his boots stay planted on the same spot, his cape, hair and gold cords whip in the wind"
G(){ d=out/enemy_atk/mishaPW_$1_$2; [ -f "$d/frame_08.webp" ] && { echo "SKIP $1_$2"; return; }; s=in_misha/mishaPW_$1.png; e=in_misha/mishaPW_$2.png; [ $2 = A ] && e=in_misha/mishaFL_A.png; [ $1 = A ] && s=in_misha/mishaPW_A.png; env TIVOT_GEN=1344x832 TIVOT_FIT=1 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files $s --end $e --mode idle --fps 16 --width 1344 --length $4 --seed $3 --suffix _$2 --out out/enemy_atk --prompt "$5, $B, $T"; echo "DONE $1_$2"; }
cp in_misha/mishaFL_A.png in_misha/mishaPW_A.png
n=9900
for q in "DL|raises the saber across his face to the upper right|down to the lower left" "UR|lowers the saber to the lower left|up to the upper right" "DR|raises the saber high to the upper left|down to the lower right" "UL|swings the saber across his waist to the lower right|up to the upper left"; do
 IFS='|' read k w c <<< "$q"; n=$((n+10))
 G A ${k}1 $((n+1)) 9 "He quickly $w, winding up a slash"
 G ${k}1 ${k}2 $((n+2)) 9 "His right arm whips the saber in a lightning fast diagonal slash $c, strong motion blur on the arm and blade"
 G ${k}2 ${k}3 $((n+3)) 9 "The fast diagonal slash finishes $c, the blade snaps to a sharp stop with the arm fully extended"
 G ${k}3 A $((n+4)) 17 "Carried by the momentum he swings the saber around and lowers it back to his side, returning to a calm standing pose"
done
echo ALLDONE
