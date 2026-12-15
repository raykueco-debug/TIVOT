# 樹寄生龍平台戰 吼叫關鍵格（2026-12-15）
- 退件：`treelift_roar_kf_v1.png`（單怪正面：脖子短、頭大、臉正、透視無趣）。
- **定案 A**（A.L.「用A 這不是氣勢就出來了嗎」）：場景圖 `treelift_scene_A.png` → 真 alpha 重繪 `treelift_sceneA_alpha_v1.png`（1254×1254，角落 alpha 0、白邊 0.2%）。B／C 備用。
- 作法：先給場景情境讓 GPT 發揮（只守造型＋動作），過關再重繪 alpha。
- 下一步：等 A.L. 決定待機要不要照 A 的造型重做，再跑動畫。
- **待機與出場也照 A 重做**（12-15 A.L.）：場景版 `treeliftA_{climb1,climb2,idle}_scene.png` → 真 alpha `treeliftA_{climb1,climb2,idle}_alpha_v3.png`（`_alpha_v1/v2` 是假棋盤格的中間檔，未入庫）。
  爪子不漂的作法：以吼叫透明圖當母版（第 1 張）＋場景圖當姿勢（第 2 張），只換脖子與頭。
- 比對頁：`py tools/enemy_review/serve_review.py` → http://localhost:8135/tools/enemy_review/treelift_kf.html
- 本機 Wan：`ComfyUI-master/tivot_wan/treelift_prep.py`（統一畫布與色調）＋`treelift_run.sh`，輸出 `out/enemy_atk/treeliftA_*`。
- ⚠ `*_alpha_v3` 被 A.L. 退（12-15「去背重繪的畫質跟風格明顯跑掉了 樹枝變得很粗像珊湖」）：重繪疊了兩次。**現行＝climb1_alpha_v6、climb2_alpha_v7、idle_alpha_v8、roar_alpha_v8**（待 A.L. 點頭）。
  作法：`tools/anim/treelift_roughcut.py` 從場景原圖粗摳（`*_rough.png`）→ 白底新串給 GPT 一次「100% 保留這張原圖的龍，只把背景變成真正透明 Alpha PNG，拿掉鎖鏈小人煙塵、補完龍身」。給假透明就從粗摳圖重送，不要拿它的產物再重繪。
  roar_v8 左爪由 idle_v7 補（GPT 少畫一根）；idle_v8 右肩由 roar_v7 補（原圖有背景殘石）。
- **現行關鍵格＝`treeliftA_{climb1,climb2,idle,roar}_alpha_v9`（細手版）**：A.L. 12-15「手能不能不那麼粗」「改爪吧」。GPT 只改一次手（`treeliftA_slim_v1`，以 idle_v8 為底），`tools/anim/treelift_slimarm.py` 貼回四張。
- 進遊戲：`tools/anim/treelift_film.py C` 組出場片／待機／前景 → 測試戰 `test_treelift_a`（卡 `tree_dragon_lift_a`，數值同正式那隻；正式 `uc_lift_dragon` 還沒換）。
- **突襲定案 C**（12-15 A.L.「用 C」；v1 正臉瞪眼吐舌被退「沒有古神氣勢」）：`treeliftA_ambush_scene_v2C.png`（A／B 備用）。
  作法：以 `treelift_scene_A.png` 當「上一刻」給場景情境，畫下一刻 → 再把「待機綠底＋場景 C」兩張一起給 GPT，以待機為底只換頭與脖子 → `treeliftA_ambushC_green.png` → `tools/anim/treelift_greenkey_idle.py ambushC` 對回待機母版。
- ⚠ **牛角修正**（12-15 A.L.「牛角變型了 上一次拿去跑wan的也變了」）：`treeliftA_ambushC_*` 與 `treeliftA_bite_scene_v1*` 的角畫成捲角、還多一支，**作廢**。現行＝`treeliftA_ambushC2_{green,wan}`、`treeliftA_bite{A,B,C}_{green,wan}`。
  角的規格：左右各一支、從頭側往外彎再往上翹的打開 S 形長弧、尖端朝上、總共兩支。**每次換角度都附 `roar/idle_alpha_v9` 的角部特寫並把這句寫進提示詞，收件先數角。**
- ⚠ **咬下 A／B／C（含 `treeliftA_bite[ABC]_*`）退件**（12-15 A.L.「咬合kf完全不對」）：臉變成圓鈍大餅臉、嘴縫橫在側面。閉嘴的臉＝待機那種窄楔形尖喙，上下顎尖在鏡頭前合成一點。
  重出 `treeliftA_bite_scene_v2{D,E,F}.png`：附「突襲 C2 ＋ 待機閉嘴頭部特寫」兩張，走場景情境。待挑。
- **咬下定案 E**（12-15 A.L.「用 E」）：動畫用＝`treeliftA_biteE_{green,wan}`（突襲 C2 為底只換頭）。動畫三張＝idle_v9 → ambushC2 → biteE。
- **D 突襲片上線**（-3722）：A.L. 剪 strike_all_cut → `tools/anim/treelift_strike.py` → `tree_dragon_lift_slim_strike_v1`；咬死格＝水平衝擊（modules/biteshock.js）＋重震。
- **M 仰天吼片上線**（-3729）：sky_all_cut → `treelift_strike.py skyroar` → `tree_dragon_lift_slim_skyroar_v2`，第 17 格射種子。
- **擊敗兩張定案 v2**（12-15 A.L.「把舌頭拿掉就好」）：`treeliftA_down1_scene_v2`（趴下）→ `down2_scene_v2`（爪抓地滑落）。

- 12-15 擊敗第三段關鍵格 `treeliftA_down3`（頭已掉下去、只剩兩爪扒著平台邊緣，A.L.「可以，跑」）。Wan 直接鬆手會把爪子翻成掌心朝上，改成 down3→down4（下移 34px、裁在地平線）9 格才對。三段接好在 animechk `treeliftC_down_all`（92 格：①0–48 ②49–80 ③81–89 空 90–91），等剪。
