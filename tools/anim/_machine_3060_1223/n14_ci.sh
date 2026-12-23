# 9＝14 歲 BR 影片；10＝現尼莫 BR 收尾（標準髮型）
cd "/c/Users/Ray Ku/Desktop/ComfyUI-master/tivot_wan"; until [ -f out/_n14q/$(($1-1)) ]; do sleep 3; done; trap "touch out/_n14q/$1" EXIT
R(){ env TIVOT_GEN=832x1104 TIVOT_LX2V=motionfix PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --mode ci --files in_nemo/$1.png --end in_nemo/$2.png --fps 24 --length $3 --width 834 --seed $4 --out out/ci --suffix _w$4 --prompt "$5" 2>&1 | tail -1; }
E='背景全程是一片平整均勻的深黑色，光線與色調全程一致。鏡頭固定。動漫風格，賽璐珞上色，乾淨線稿。'
if [ $2 = young ]; then
D='銀白色蓬亂長髮、髮尾薄荷綠、穿黑色金邊高領騎士制服的十四歲少年，面無表情，嘴巴閉著，半闔的死魚眼。'
R n14ci_bow n14ci_up 33 61 "$D他低著頭垂軟不動，接著猛然把頭往後上方抬起，由上往下冷冷看著鏡頭；同時雙臂帶著兩把手槍從下方大幅甩上來，前臂交叉，槍口對準鏡頭，長髮整片往上飛揚。動作有蓄力、爆發、回彈的節奏。$E"
R n14ci_up n14ci_end 17 62 "$D他仰著頭，接著迅速低下頭，上身往後拉開，紅色眼睛從瀏海下盯住鏡頭，雙臂交叉穩穩舉著兩把手槍，長髮與制服下擺隨動作甩動。$E"
R n14ci_end n14ci_end 33 63 "微風從側面輕輕吹過。$D長髮束隨風左右擺動，制服下擺大幅翻飛，像波浪一樣起伏。雙臂交叉穩穩舉著兩把手槍對準鏡頭，姿勢與槍口全程保持原位，胸口隨呼吸起伏。$E"
python -X utf8 in_nemo/ci_join.py n14_br_v1 n14ci_bow_w61 n14ci_up_w62 n14ci_end_w63 --kf n14ci_bow,n14ci_up,n14ci_end,n14ci_end
elif [ $2 = now3 ]; then
R nemo_brZ nemo_brN 17 91 "一陣風從側面吹來。銀白色蓬亂層次短髮、髮尾薄荷綠的少年，頭髮與黑色金邊大衣被風掀起後慢慢落下，後頸的髮束垂到領口上緣。上下排牙齒緊緊咬合，紅色眼睛睜著盯住鏡頭。雙臂交叉穩穩舉著兩把手槍對準鏡頭，姿勢與槍口全程保持原位。$E"
for w in 72 82; do python -X utf8 in_nemo/ci_join.py nemocross_brfull_$w export/nemocross_hw_oneshot_cut nemo_brZ_w91 nemo_brN_w$w --kf -,nemo_brZ,nemo_brN,nemo_brN; done
elif [ $2 = now2 ]; then
R nemo_brN nemo_brN 33 82 "強風從正面吹來，黑色金邊大衣的下擺大幅翻飛，像波浪一樣起伏，襯衫領口跟著抖動。銀白色蓬亂層次短髮、髮尾薄荷綠停在領口上緣的少年像雕像一樣定住，臉保持開頭那張圖的樣子：紅色眼睛睜大盯住鏡頭，上下排牙齒緊緊咬合。只有頭頂幾撮彎曲的長髮絲、耳後與後頸的髮尾隨風擺動。雙臂交叉穩穩舉著兩把手槍對準鏡頭。$E"
python -X utf8 in_nemo/ci_join.py nemocross_brlong_v3 export/nemocross_hw_oneshot_cut:13 nemo_brT_w71 nemo_brN_w82 --kf -,nemo_brT,nemo_brN,nemo_brN
else
D='銀白色蓬亂層次短髮、髮尾薄荷綠停在領口上緣的少年，'
R nemo_brT nemo_brN 9 71 "$D仰頭大笑後迅速低下頭，上身往後拉開，咬著牙笑，紅色眼睛從瀏海下盯住鏡頭，雙臂交叉穩穩舉著兩把手槍，頭髮與外套隨動作甩動。$E"
R nemo_brN nemo_brN 33 72 "微風從側面輕輕吹過。$D髮型全程維持開頭那張圖的長度與輪廓，瀏海垂在額前，頭頂幾撮彎曲的長髮絲左右搖晃，耳後與後頸的髮尾輕輕擺動。上下排牙齒全程緊緊咬合，露齒的笑容像面具一樣定住，紅色眼睛睜著盯住鏡頭。黑色金邊大衣的下擺大幅翻飛，像波浪一樣起伏。雙臂交叉穩穩舉著兩把手槍對準鏡頭，姿勢與槍口全程保持原位，胸口隨呼吸起伏。$E"
python -X utf8 in_nemo/ci_join.py nemocross_brlong_v2 export/nemocross_hw_oneshot_cut:13 nemo_brT_w71 nemo_brN_w72 --kf -,nemo_brT,nemo_brN,nemo_brN
fi
echo DONE $2
