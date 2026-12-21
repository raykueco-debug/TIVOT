# 12-04 空戰骨龍 受擊墜落：spinC → ①後仰 → ②塌翅翻落 → ③半身沒入 → ④全空（GPT 四宮格 v3，Ray 已核 KF）；FLF 分段、ci 模式整張綠底
cd /c/Users/User/Desktop/ComfyUI-master/tivot_wan
W=C:/Users/User/Desktop/TIVOT/resources/enemy/_neutral_refs/dragon_sky_kf/wan
ST="camera fixed, plain green background, anime cel shading, clean lineart"
run(){ # length seed suffix start end prompt
  env TIVOT_GEN=768x432 PYTHONIOENCODING=utf-8 ../.venv/Scripts/python.exe -X utf8 tivot_wan.py --files "$W/$4" --end "$W/$5" --mode ci --fps 16 --width 768 --length $1 --seed $2 --suffix "$3" --prompt "$6" --out out/enemy_atk
}
run 33 12401 _s1 hitfall_0.png hitfall_1.png "bone dragon is struck hard, head snaps back, body jolts, wings flare, $ST"
run 49 12402 _s2 hitfall_1.png hitfall_2.png "bone dragon stalls, wings crumple and fold, body tumbles over and starts falling, $ST"
run 33 12403 _s3 hitfall_2.png hitfall_3.png "bone dragon falls fast downward, sinking past the bottom edge, $ST"
run 33 12404 _s4 hitfall_3.png hitfall_4.png "bone dragon drops out of view below, empty green background, $ST"
echo ALLDONE
