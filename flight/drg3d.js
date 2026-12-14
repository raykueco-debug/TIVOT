/* 空中怪 3D（2026-11-06 起；王座徘徊者試驗 → 11-07 Ray：「3D 方案可行，做下去」「其他空中怪也跟進」）
   ⚠⚠ 11-23 Ray：「全部空中怪」接入遊戲 —— **預設就是 3D**（不帶參數＝1）；?drg3d=0 關掉回 2D、?drg3d=side 2D 照舊＋3D 並排。
   WebGL2 建不起來或模型載不到時 ready() 回 false，飛行頁自動退回 2D 那一套。
   &drg3dhold → 觀察模式：自動叫出一隻（&drg3dkind=<鍵>，預設王座徘徊者）停在原地，不追、撞到不開戰。
   · 產線：GPT 簡化四視圖 → Hunyuan3D-2mv → 減面＋四視圖投影貼圖（tools/sky3d/ 的 prep4.py → run_hy.py → bake.py；紀錄 resources/enemy/_dragon_3d_trial.md）
   · 動態（頂點著色器）：翼／鰭＝三節鉸鏈拍動；尾＝往後傳的波浪
   · 畫在自己的小 WebGL 畫布，再 drawImage 貼進飛行頁的 2D 畫面（地形遮擋沿用 clipByTerrainDepth）
     —— 不畫進主 GL：地形是「有變化才重畫」，怪每禎都動，畫進去等於逼地形每禎重算。 */
(function(){
'use strict';
const MODE=((location.search.match(/[?&]drg3d=(\w+)/)||[])[1])||'1';   // 預設 3D（11-23）
if(MODE==='0') return;
const LO=/[?&]drg3dlo/.test(location.search);

/* ══ 有 3D 模型的怪（鍵＝ENEMY_KINDS 的鍵）══
   dir：模型與圖集所在；file：檔名前綴（<file>.glb／<file>_lo.glb／<file>_atlas.webp）
   spanK：模型翼展 ÷ 2D 那張圖的寬（2D 的圖四邊留白，3D 沒有）
   flap：沒寫＝讀 2D 那一份（sprite.wingCut／flapAmp／wingRest／flapLag／flapDown，鐵律 7）；寫了＝3D 自己的（2D 那一份是 0 的怪）
   tail：尾巴的波浪 { from：從模型的哪個 z 比例往後算（-1 尾端 … 1 頭），amp：振幅（半翼展的比例），waves：整條尾巴上有幾個波 } */
const DEF={
  bldragon:    { dir:'enemy/flm_dragonthrone/', file:'drg3d', spanK:1.0, battle:'bl_sky' },   // battle：沒有 flight_<鍵> 戰鬥卡的怪（只走劇本那一場）在遭遇測試交棒時用這張
  sky_boneray: { dir:'enemy/flm_boneray/',      file:'mon3d', spanK:0.85,
                 flap:{ cut:[0.18,0.45,0.72], amp:[0.16,0.18,0.20], rest:[0.02,0.04,0.05], lag:0.08, down:0.42 },
                 tail:{ from:-0.15, amp:0.10, waves:1.2 } },
  sky_ribwhale:{ dir:'enemy/flm_ribwhale/',     file:'mon3d', spanK:0.85,
                 flap:{ cut:[0.22,0.48,0.74], amp:[0.12,0.14,0.16], rest:[0.02,0.03,0.04], lag:0.08, down:0.45 },
                 tail:{ from:-0.10, amp:0.12, waves:1.0 } },
  // ── 其餘空中怪（ver -2592 起整批）：有翅的拍翅＋尾波；沒翅的只有身體波（flap 全 0）──
  sky_twinwyvern:{ dir:'enemy/flm_twinwyvern/', file:'mon3d', spanK:0.85,
                 flap:{ cut:[0.16,0.45,0.72], amp:[0.18,0.20,0.22], rest:[0.02,0.04,0.05], lag:0.08, down:0.42 },
                 tail:{ from:-0.20, amp:0.10, waves:1.2 } },
  sky_mawbat:  { dir:'enemy/flm_mawbat/', file:'mon3d', spanK:0.85,
                 flap:{ cut:[0.14,0.42,0.70], amp:[0.20,0.22,0.24], rest:[0.02,0.04,0.05], lag:0.08, down:0.40 },
                 tail:{ from:-0.20, amp:0.10, waves:1.2 } },
  sky_eyemoth: { dir:'enemy/flm_eyemoth/', file:'mon3d', spanK:0.85,
                 flap:{ cut:[0.12,0.45,0.75], amp:[0.22,0.20,0.16], rest:[0.03,0.04,0.04], lag:0.05, down:0.50 },
                 tail:{ from:-0.20, amp:0.06, waves:0.8 } },
  sky_armorcrab:{ dir:'enemy/flm_armorcrab/', file:'mon3d', spanK:0.85,
                 flap:{ cut:[0.30,0.55,0.80], amp:[0.22,0.20,0.18], rest:[0.03,0.03,0.03], lag:0.03, down:0.50 },
                 tail:{ from:-0.30, amp:0.05, waves:0.8 } },
  sky2_spine:  { dir:'enemy/flm_sky2_spine/', file:'mon3d', spanK:0.85,
                 flap:{ cut:[0.12,0.42,0.72], amp:[0.16,0.18,0.20], rest:[0.02,0.04,0.05], lag:0.08, down:0.42 },
                 tail:{ from:-0.05, amp:0.14, waves:1.6 } },
  sky2_ringchain:{ dir:'enemy/flm_sky2_ringchain/', file:'mon3d', spanK:0.85,
                 flap:{ cut:[0.30,0.55,0.80], amp:[0.12,0.14,0.16], rest:[0.02,0.03,0.04], lag:0.08, down:0.45 },
                 tail:{ from:-0.30, amp:0.04, waves:0.8 } },
  sky_eelswarm:{ dir:'enemy/flm_eelswarm/', file:'mon3d', spanK:1.6, fit:'rad',
                 flap:{ cut:[0.3,0.6,0.9], amp:[0,0,0], rest:[0,0,0], lag:0, down:0.5 },
                 tail:{ from:0.40, amp:0.10, waves:1.5 } },
  sky_gasjelly:{ dir:'enemy/flm_gasjelly/', file:'mon3d', spanK:0.85,
                 flap:{ cut:[0.3,0.6,0.9], amp:[0,0,0], rest:[0,0,0], lag:0, down:0.5 },
                 tail:{ from:0.30, amp:0.05, waves:0.8 } },
  sky2_maskbanner:{ dir:'enemy/flm_sky2_maskbanner/', file:'mon3d', spanK:0.85,
                 flap:{ cut:[0.3,0.6,0.9], amp:[0,0,0], rest:[0,0,0], lag:0, down:0.5 },
                 tail:{ from:0.20, amp:0.10, waves:1.2 } },
  sky2_mouthpillar:{ dir:'enemy/flm_sky2_mouthpillar/', file:'mon3d', spanK:1.6, fit:'rad',
                 flap:{ cut:[0.3,0.6,0.9], amp:[0,0,0], rest:[0,0,0], lag:0, down:0.5 },
                 tail:{ from:0.40, amp:0.08, waves:1.0 } },
  sky2_facecrown:{ dir:'enemy/flm_sky2_facecrown/', file:'mon3d', spanK:0.85,
                 flap:{ cut:[0.3,0.6,0.9], amp:[0,0,0], rest:[0,0,0], lag:0, down:0.5 },
                 tail:{ from:0.10, amp:0.10, waves:1.2 } },
  sky2_eyeveil:{ dir:'enemy/flm_sky2_eyeveil/', file:'mon3d', spanK:1.6, fit:'rad',
                 flap:{ cut:[0.3,0.6,0.9], amp:[0,0,0], rest:[0,0,0], lag:0, down:0.5 },
                 tail:{ from:0.40, amp:0.08, waves:1.0 } },
  sky2_rift:   { dir:'enemy/flm_sky2_rift/', file:'mon3d', spanK:0.85,
                 flap:{ cut:[0.3,0.6,0.9], amp:[0,0,0], rest:[0,0,0], lag:0, down:0.5 },
                 tail:{ from:-0.10, amp:0.03, waves:0.6 } },
  sky2_maw:    { dir:'enemy/flm_sky2_maw/', file:'mon3d', spanK:1.6, fit:'rad',
                 flap:{ cut:[0.3,0.6,0.9], amp:[0,0,0], rest:[0,0,0], lag:0, down:0.5 },
                 tail:{ from:0.00, amp:0.12, waves:1.2 } },
  /* ── 羽蛇／巨型蜈蚣（11-21 補做；舊的六視圖 2D 怪，ENEMY_KINDS 鍵 serpent／centipede）──
     2D 沒有 spanW（是俯視長條那一族）：spanK 對齊 2D 那張俯視圖量到的翼展（羽蛇 ≈256、蜈蚣 ≈164 世界單位，÷980）。
     蜈蚣的 2D wingHz 是蟲翅的 0.055（一拍 114ms），3D 照讀 —— 太快就用面板的「動作速度」壓。 */
  serpent:     { dir:'enemy/flm_serpent/', file:'mon3d', spanK:0.26,
                 flap:{ cut:[0.14,0.45,0.74], amp:[0.16,0.18,0.20], rest:[0.02,0.04,0.05], lag:0.08, down:0.42 },
                 tail:{ from:0.45, amp:0.12, waves:1.4 } },
  /* 樹寄生龍（12-14 A.L.「樹寄生龍也要出3D」「龍是很長的 像蛇一樣扭動」）：直身模型（身長≈頭的 15 倍），扭動全由 slither 左右行進波演；
     沒有翅膀不拍。長條的怪用外接球對大小（fit:'rad'）：身長≈2D 遭遇動畫的 worldW。 */
  tree_dragon: { dir:'enemy/flm_tree_dragon/', file:'mon3d', spanK:1.0, fit:'rad', atlas:'long',   // 長條圖集：方格會把 15:1 的側面／俯視壓成條紋
                 flap:{ cut:[0.3,0.6,0.9], amp:[0,0,0], rest:[0,0,0], lag:0, down:0.5 },
                 slither:{ hz:0.004 } },   // 幅度／波數／左右佔比在面板（TUNE_KDEF 預設 0.06／1.4／0.35）
  centipede:   { dir:'enemy/flm_centipi/', file:'mon3d', spanK:0.17,
                 flap:{ cut:[0.12,0.45,0.75], amp:[0.20,0.18,0.14], rest:[0.03,0.04,0.04], lag:0.05, down:0.50 },
                 tail:{ from:0.30, amp:0.04, waves:1.2 } },
  /* ── 空賊船（11-22，Ray：「空賊船也全部做成3D吧」）── 剛體：不拍不扭，只有整體轉向與壓坡。
     飛行頁只有一種 `pirate`，戰鬥那邊有十艘（本船＋n1~n6／n8／n9／n10）→ 模型掛在 `vars`，
     現在由網址 `&drg3dvar=<n2…>`（或 DRG3D.dbg.variant）挑；遭遇時挑哪一艘要等戰鬥卡那一邊定（未接）。
     fit:'rad'：船是長條，照外接球（≈半船長）對齊 2D 的船長 300（bodyLen）。 */
  pirate:      { dir:'enemy/flh_pirate/', file:'mon3d', spanK:0.31, fit:'rad', twoSide:true,
                 flap:{ cut:[0.3,0.6,0.9], amp:[0,0,0], rest:[0,0,0], lag:0, down:0.5 },
                 vars:{ n1:{ dir:'enemy/flh_pirate_n1/' }, n2:{ dir:'enemy/flh_pirate_n2/' }, n3:{ dir:'enemy/flh_pirate_n3/' }, n4:{ dir:'enemy/flh_pirate_n4/' }, n5:{ dir:'enemy/flh_pirate_n5/' }, n6:{ dir:'enemy/flh_pirate_n6/' }, n8:{ dir:'enemy/flh_pirate_n8/' }, n9:{ dir:'enemy/flh_pirate_n9/' }, n10:{ dir:'enemy/flh_pirate_n10/' } } },
};
DEF.sky_southlord = Object.assign({}, DEF.sky2_maw, { battle:'li_south' });   // 南天的霸王＝無面巨首換名（index.html 的 ENEMY_KINDS 同樣是 Object.assign 抄過去）
/* ── 地下湖空戰怪 9 隻（12-11，Ray：「交給空戰 3D」；模型 12-10 交件，規格 resources/enemy/_uglake_spec.md）──
   鍵＝ENEMY_KINDS 的 `uglake_<名>`（index.html 那一段：rarity 'S'，戰鬥卡沒建之前只有遭遇測試叫得出來）。
   切點照模型逐欄量（|x|/半翼展 每 0.1 一欄的頂點高度中位數，跳上去那一欄＝翼根）：
   · 側翼（scalewing／twinhead／sicklearm）：照一般翼龍拍。
   · 背翅（wallroot／sewnwing／swarmling）：翅從背上往兩側斜上張開（外側幾欄全在 y>0.2），鉸鏈切在翼根
     那一欄，三節一起繞背上的根擺 ＝ 張合式拍動；swarmling 是蟲翅（快、下拍佔一半）。
   · 囊冠飛魘：翅往後掠（外側 z<-0.5），切點外移。
   · 棘殼滑空蠍蜥：外側是平的滑翔膜（y≈0）→ 小幅滑翔擺動，尾巴蠍尾擺。
   · 骨蕨懸刺者（spider）：無翅 → 不拍；腳走蜘蛛步態（legs.spider，12-11 Ray），身體只留很小的波（TUNE_KDEF）。 */
const UG=(k,flap,tail,x)=>Object.assign({ dir:'enemy/flm_uglake_'+k+'/', file:'mon3d', spanK:0.85, flap, tail }, x||{});
/* 昆蟲類（12-11 Ray：「昆蟲類的振翅頻率要高」「腳跟翅分開動」）：翅走蟲翅頻率（index.html 的 wingHz 0.055），
   legs＝腳的範圍（模型單位：y 低於 y、|x| 小於 x、z 大於 z 的頂點）—— 不吃翅的鉸鏈，自己用 hz 的慢時鐘划；
   bodyHz＝身體波／尾巴的時鐘（不然跟著 114ms 的翅一起抖）。範圍照 x-z／x-y 散點圖量（尾巴、下排翅尖留在外面）。 */
const UGBUG=(legs)=>({ bodyHz:0.004, legs:Object.assign({ amp:0.05, waves:0.6, hz:0.005 }, legs) });
const UGNOFLAP={ cut:[0.3,0.6,0.9], amp:[0,0,0], rest:[0,0,0], lag:0, down:0.5 };
Object.assign(DEF, {
  uglake_scalewing:  UG('scalewing',  { cut:[0.22,0.48,0.74], amp:[0.16,0.18,0.20], rest:[0.02,0.04,0.05], lag:0.08, down:0.42 }, { from:-0.20, amp:0.10, waves:1.2 }),
  uglake_twinhead:   UG('twinhead',   { cut:[0.20,0.48,0.74], amp:[0.18,0.20,0.22], rest:[0.02,0.04,0.05], lag:0.08, down:0.42 }, { from:-0.20, amp:0.10, waves:1.2 }),
  uglake_sicklearm:  UG('sicklearm',  { cut:[0.35,0.58,0.80], amp:[0.16,0.18,0.20], rest:[0.02,0.04,0.05], lag:0.08, down:0.42 }, { from:-0.20, amp:0.06, waves:1.0 }),
  uglake_wallroot:   UG('wallroot',   { cut:[0.25,0.50,0.75], amp:[0.14,0.16,0.18], rest:[0.02,0.03,0.04], lag:0.08, down:0.45 }, { from:-0.10, amp:0.10, waves:1.2 }),
  uglake_sewnwing:   UG('sewnwing',   { cut:[0.30,0.55,0.80], amp:[0.16,0.16,0.16], rest:[0.02,0.03,0.03], lag:0.05, down:0.45 }, { from:-0.20, amp:0.05, waves:0.8 }, UGBUG({ y:-0.08, x:0.50, z:-0.30 })),
  uglake_swarmling:  UG('swarmling',  { cut:[0.45,0.65,0.85], amp:[0.22,0.20,0.16], rest:[0.03,0.04,0.04], lag:0.05, down:0.50 }, { from:-0.20, amp:0.04, waves:0.8 }, UGBUG({ y:-0.08, x:0.55, z:-0.25 })),
  uglake_saccrown:   UG('saccrown',   { cut:[0.40,0.60,0.80], amp:[0.20,0.18,0.16], rest:[0.03,0.04,0.04], lag:0.05, down:0.50 }, { from:0.10, amp:0.04, waves:0.8 }, UGBUG({ y:-0.12, x:0.62, z:-1.5 })),
  uglake_shieldscorp:UG('shieldscorp',{ cut:[0.25,0.50,0.75], amp:[0.06,0.07,0.08], rest:[0.01,0.02,0.02], lag:0.10, down:0.50 }, { from:-0.20, amp:0.10, waves:1.0 }),
  uglake_rootgnat:   UG('rootgnat',   { cut:[0.40,0.60,0.80], amp:[0.20,0.18,0.16], rest:[0.03,0.04,0.04], lag:0.05, down:0.50 }, { from:-0.30, amp:0.04, waves:0.8 }, UGBUG({ y:0.0, x:0.60, z:-0.50 })),   // 吸根蚊（12-14 A.L.「做成 3D」：GPT 四視圖 12-11 提案 → match4／prep4／Hunyuan／bake）：翅往後掠（|x|>0.6 那幾欄 z<-0.25、y 上揚），長腳垂在身下 y<0
  uglake_barkwasp:   UG('barkwasp',   { cut:[0.40,0.60,0.80], amp:[0.20,0.18,0.16], rest:[0.03,0.04,0.04], lag:0.05, down:0.50 }, { from:-0.30, amp:0.05, waves:0.8 }, UGBUG({ y:-0.10, x:0.45, z:-0.40 })),   // 樹皮巢蜂（12-14）：翅往後掠上揚（|x|>0.5 z<0）
  uglake_hornbeetle: UG('hornbeetle', { cut:[0.35,0.55,0.75], amp:[0.14,0.14,0.14], rest:[0.02,0.03,0.03], lag:0.05, down:0.50 }, { from:-0.40, amp:0.03, waves:0.6 }, UGBUG({ y:-0.20, x:0.40, z:-0.40 })),   // 根角鞘翅甲（12-14）：鞘翅掀開＋後翅
  uglake_tailhawk:   UG('tailhawk',   { cut:[0.30,0.55,0.80], amp:[0.20,0.18,0.16], rest:[0.03,0.04,0.04], lag:0.04, down:0.50 }, { from:-0.20, amp:0.08, waves:1.0 }, UGBUG({ y:-0.10, x:0.30, z:0.10 })),   // 長軀蜓（12-14）：四片窄翅、長尾
  uglake_budlantern: UG('budlantern', { cut:[0.30,0.55,0.80], amp:[0.14,0.14,0.14], rest:[0.02,0.03,0.03], lag:0.06, down:0.50 }, { from:-0.30, amp:0.04, waves:0.6 }, UGBUG({ y:-0.10, x:0.35, z:-0.40 })),   // 燈籠蠟蟬（12-14）：寬圓前翅，蛾式慢拍
  uglake_fireflyqueen:UG('fireflyqueen',{ cut:[0.55,0.70,0.85], amp:[0.18,0.16,0.14], rest:[0.03,0.04,0.04], lag:0.05, down:0.50 }, { from:-0.30, amp:0.03, waves:0.6 }, UGBUG({ y:-0.20, x:0.55, z:-0.70 })),   // 螢光蟲后（12-14）：Gemini 四方向圖 v3（12-13）組四視圖；直立懸停姿，翅在背上 |x|>0.55、y>0.3
  uglake_spider:     UG('spider',     UGNOFLAP, null, { file:'mon3d_top', sat:0.55, ik:{ hz:0.010, duty:0.62, stride:0.30, lift:0.21, wave:0.06 } }),   // 12-14 A.L.「腳部動作快一點、幅度大一點」：stride 0.20→0.30、lift 0.14→0.21（鄰腳尖最近 0.38、不打架；步頻由敵人副理 gaitK 1.8）   // 12-14 A.L.「蜘蛛不要上下飄 小一點 彩度低一點」：sat 0.55、拿掉 bodyHz、身體波 wave 0（TUNE_KDEF）   // 12-14 A.L.「動作太軟了…去找骨架參考」→「可以，換上正式」：俯視圖重生的平攤蜘蛛（tools/sky3d/reorient.py＋bake --cropn 削頂板），每隻腳兩根剛體骨（tools/sky3d/rig_spider_ik.py → mon3d_top_ik.json），ikBones 跑交替四足＋兩骨 IK；舊的頂點彎腳（legs）與尾波不用   // 舊：file mon3d_rig150＋legs:{spider…}（12-11 Ray 那一套，檔案留在資料夾）
});
const MAXPX=1024;                       // 畫布上限（裝置像素）：一次配好，每禎只換 viewport
let cv=null, g=null, prog=null, U={}, initErr='';
const M={};                              // 鍵 → { state:0 未載/1 載入中/2 好了/-1 壞了, vao, nIdx, idxT, span, hinge, bbMin, bbMax, tex, texOK, zMin, zMax }
const stat={ frames:0, ms:0, held:0 };

const VS=`#version 300 es
in vec3 p; in vec3 n; in vec4 c;
in vec3 bw;                             // 綁骨（DEF.ik，tools/sky3d/rig_spider_ik.py）：骨A、骨B、B 的權重×255；沒綁＝(0,0,0) ⇒ 0 號骨＝單位矩陣
uniform mat4 uB[17];                    // 0＝身體（單位）、1+2i＝第 i 隻腳的大腿、2+2i＝小腿 —— 每根都是剛體（JS 那邊 IK 算好）
uniform float uSkin;
uniform float uBend[49];                // 爬牆怪貼面（12-14 A.L.「以怪的足底為錨貼在面上，絕不穿到面下；如果有起伏，就優先 bend 蜘蛛模型」）：敵人副理量的牆面 7×7（d[a*7+b]，a＝沿頭 −R..R、b＝世界向上 −R..R，世界單位；＞0＝牆比錨點深 ⇒ 往腹面推）
uniform vec2 uBendM;                    // (R, 世界向上對應模型 ±x 的號誌)；R＝0 ⇒ 不彎
uniform float uS, uOut;                 // 世界尺度、描邊外擴（模型單位）
uniform vec2 uYaw;                      // 航向在鏡頭座標：(橫向, 進深)
uniform vec3 uO;                        // 中心：橫向、(鏡頭高−牠高)、進深
uniform vec2 uF, uHalf;                 // 焦距 (fx,fy) px、畫布半寬半高 px
uniform float uR;                       // 深度範圍
uniform vec3 uCut, uHy, uAng;           // 三節鉸鏈：切點（半幅比例）、鉸鏈高、各節擺角（rad，往下為正）
uniform float uHs;                      // 半翼展（模型單位）
uniform vec4 uTail;                     // 尾波：起點 z、振幅、波數、相位（rad）
uniform vec2 uZr;                       // 模型 z 範圍（min, max）
uniform vec4 uTent;                     // 觸手蠕動：起點 y、幅度（×半翼展）、波數、相位
uniform float uYmin;
uniform vec4 uSlit;                     // 蛇行（12-14 樹寄生龍：A.L.「像蛇一樣扭動」）：幅度（×身長）、波數、相位、左右佔比（其餘上下）
uniform vec3 uWave;                     // 全身上下波（像飛鰩）：幅度（×半翼展）、波數、相位
uniform vec4 uLeg;                      // 腳的範圍（DEF.legs）：開關 w＝1 昆蟲類（y 上限、|x| 上限、z 下限）／w＝2 蜘蛛（x＝身體半寬，|x| 以外全是腳）
uniform vec3 uLegM;                     // 腳自己的動作：幅度（×半翼展）、波數、相位（腳的時鐘，跟翅分開）
uniform vec3 uKnee;                     // 有關節的蜘蛛腳（DEF.legs.knee，12-14 A.L.「腳要有節」）：x＝膝蓋離髖的水平距離、y＝膝蓋高度、z＝邁步時膝下那段折起的角度（rad）；x＝0 ⇒ 舊的整隻剛體掃
uniform float uRoll;                    // 側傾（rad，繞機身前後軸；正＝右翼往下，轉右彎）
out vec3 vC; out vec3 vN; out vec3 vP; out vec3 vN0; out float vA;   // vA＜0.5＝這個頂點不吃貼圖（空賊船的帆：bake.py --sail）
vec2 rot(vec2 q, float a){ float s=sin(a), co=cos(a); return vec2(co*q.x-s*q.y, s*q.x+co*q.y); }
void main(){
  vec3 P=p+n*uOut, N=n;
  if(uSkin>0.5){   /* 剛體骨（12-14 A.L.「動作太軟了…去找骨架參考」）：每個頂點跟著自己那根骨整塊轉，只有關節那一圈兩根混合 */
    int ia=int(bw.x+0.5), ib=int(bw.y+0.5); float wb=bw.z/255.0;
    mat4 MA=uB[ia], MB=uB[ib];
    P=mix((MA*vec4(P,1.0)).xyz,(MB*vec4(P,1.0)).xyz,wb); N=normalize(mix(mat3(MA)*N,mat3(MB)*N,wb));
  }
  if(uBendM.x>0.0){   /* 貼面：照頂點（骨架動完之後）落在哪一格對牆面雙線性取樣，沿腹面（模型 −y）位移。錨在中心 ⇒ 身體中心不動、腳順著起伏彎 */
    vec2 g=clamp((vec2(P.z, uBendM.y*P.x)*uS+uBendM.x)/(2.0*uBendM.x)*6.0, 0.0, 6.0);
    ivec2 i=ivec2(min(floor(g),vec2(5.0))); vec2 fr=g-vec2(i);
    float d0=mix(uBend[i.x*7+i.y],   uBend[i.x*7+i.y+1],   fr.y);
    float d1=mix(uBend[(i.x+1)*7+i.y],uBend[(i.x+1)*7+i.y+1],fr.y);
    P.y-=mix(d0,d1,fr.x)/uS;
  }
  /* 蜘蛛的警戒腳（12-11 Ray 圈圖：「這兩條腳一直左右扭 不要動 舉高 保持爪度」→「綁骨架進3D修吧」）：
     姿勢在模型裡（tools/sky3d/rig_legs.py：後面那一對綁骨、繞髖往後上翻，存成 mon3d_rig），
     綁骨的權重寫在頂點色 alpha（255−w×127）。這裡只讀它：rm＝那一隻腳的權重 ⇒ 不走、不吃尾波與身體波。 */
  float rm=(uLeg.w>1.5) ? clamp((1.0-c.a)*255.0/127.0,0.0,1.0) : 0.0;
  /* 尾波：起點以後的頂點上下擺，越往尾端擺越大、相位越落後 */
  if(uTail.y>0.0){
    float L=max(uTail.x-uZr.x,1e-3), u=clamp((uTail.x-p.z)/L,0.0,1.0);
    float w=u*u;
    P.y+=sin(uTail.w-u*uTail.z*6.2832)*uTail.y*uHs*w*(1.0-rm);
  }
  /* 全身上下波：頭→尾的行進波，越往尾端越大（頭留三成，不然整隻在原地抖） */
  if(uWave.x>0.0){
    float u=clamp((uZr.y-p.z)/max(uZr.y-uZr.x,1e-3),0.0,1.0);
    P.y+=sin(uWave.z-u*uWave.y*6.2832)*uWave.x*uHs*(0.3+0.7*u)*(1.0-rm);
  }
  /* 蛇行：頭→尾的行進波，越往尾端越大（頭留兩成五，不然整條在原地甩）；幅度以身長算，細長的身體才擺得開。
     ⚠ 主要是**上下**擺：飛行鏡頭跟牠差不多同高，左右擺從側面看只是前後晃、看不出扭（12-14 實測）；2D 遭遇動畫的側游也是上下的 S。
     左右那一份相位錯開四分之一，從斜前方看才有立體的螺旋感。 */
  if(uSlit.x>0.0){
    float Lz=max(uZr.y-uZr.x,1e-3), u=clamp((uZr.y-p.z)/Lz,0.0,1.0), ph=uSlit.z-u*uSlit.y*6.2832, a=uSlit.x*Lz*(0.25+0.75*u);
    P.y+=sin(ph)*a*(1.0-uSlit.w); P.x+=cos(ph)*a*uSlit.w;
  }
  /* 觸手蠕動（水母那一類）：起點以下的頂點水平扭，越往末端越大；繞中軸的角度錯開相位，每條各扭各的 */
  if(uTent.y>0.0 && p.y<uTent.x){
    float u=clamp((uTent.x-p.y)/max(uTent.x-uYmin,1e-3),0.0,1.0), th=atan(p.z,p.x), w=u*u;
    P.x+=sin(uTent.w-u*uTent.z*6.2832+th*3.0)*uTent.y*uHs*w;
    P.z+=cos(uTent.w*1.3-u*uTent.z*6.2832+th*2.0)*uTent.y*uHs*w;
  }
  /* 腳（昆蟲類）：不跟著翅的鉸鏈擺，自己划 —— 範圍外 lw＝0。划法同觸手：越往腳尖擺越大，繞中軸的角度錯開相位（每隻腳各划各的） */
  float lw=0.0;
  if(uLeg.w>1.5){
    /* 蜘蛛步態（12-11 Ray：「骨蕨懸刺者的動作綁蜘蛛」）：身體兩側以外都是腳；左右相反、前後每隔約半個身長差半拍（交替四足步態），
       前後划＋往前划時抬腳，越往腳尖動得越大 */
    /* 12-11 二版（Ray：「腳沒在動啊」）：一版只是腳尖小位移、肉眼看不出來 → 改成**整隻腳繞髖關節前後掃**（水平面旋轉）＋掃回時抬腳。
       四對腳分兩組交替（L1 R2 L3 R4 ／ R1 L2 R3 L4）：相位＝左右差半拍＋每隻腳的方位角 ×4（相鄰兩隻腳約差 45° ⇒ 差半拍）。 */
    float ax=abs(p.x), sd=sign(p.x); lw=smoothstep(uLeg.x-0.04,uLeg.x+0.04,ax);
    float u=clamp((ax-uLeg.x)/max(uHs-uLeg.x,1e-3),0.0,1.0);
    float th=atan(p.z,ax);
    float ph=uLegM.z+(sd<0.0?3.1416:0.0)+th*uLegM.y;
    vec2 hip=vec2(sd*uLeg.x,0.0);                      // 髖：身體側緣、身體中段
    /* 最前面那對垂腳（頭前方、髖以下；12-11 Ray：「把拿掉的前腳加回去 動法跟中間那一對一樣」）：
       它們垂在頭前、髖在 z≈0.55，繞身體中段的髖水平掃會變成左右甩（Ray 說的「一直扭」）——
       改成繞自己的髖（y −0.08、z 0.55）前後擺＋往前擺回時抬腳，與中間那對同一個相位式、同一個幅度 */
    float pm=(1.0-smoothstep(-0.12,-0.04,p.y))*smoothstep(0.41,0.47,p.z)*smoothstep(0.80,0.88,th)*smoothstep(0.14,0.20,ax)*(1.0-rm);
    float sw=sin(ph)*uLegM.x*lw*(1.0-rm)*(1.0-pm);     // 掃角（rad）；舉著的那對（rm，見最上面）不走、前垂腳（pm）改前後擺
    if(uKnee.x>0.0){
      /* 有關節的邁步（平攤版，12-14）：往前邁的那半拍（cos(ph)>0）腳在「自己那一面直立平面」裡折起 ——
         大腿繞髖往上抬 ×0.5、膝下那段繞膝蓋往內收 ×0.6，著地那半拍伸直推回去（掃角照舊）。 */
      float fs=max(0.0,cos(ph))*lw*(1.0-rm)*(1.0-pm);
      vec2 q0=vec2(P.x,P.z)-hip; float rr=length(q0); vec2 dr=q0/max(rr,1e-4);
      float a1=fs*uKnee.z*0.5, a2=-fs*uKnee.z*0.6;   // a1＞0 大腿往上抬、a2＜0 膝下那段往內收（膝角變小＝折起），腳尖離地往回收
      vec2 v=rot(vec2(rr,P.y),a1), K=rot(uKnee.xy,a1);
      float kw=smoothstep(uKnee.x-0.06,uKnee.x+0.06,rr);
      v=mix(v, rot(v-K,a2)+K, kw);
      P.x=hip.x+dr.x*v.x; P.z=hip.y+dr.y*v.x; P.y=v.y;
    }
    vec2 q=vec2(P.x,P.z)-hip; float cs=cos(sw*sd), sn=sin(sw*sd);
    q=vec2(cs*q.x-sn*q.y, sn*q.x+cs*q.y)+hip; P.x=q.x; P.z=q.y;
    if(uKnee.x<=0.0) P.y+=max(0.0,cos(ph))*uLegM.x*0.45*uHs*u*lw*(1.0-rm)*(1.0-pm);   // 往前掃回的那半拍抬腳（有關節的走上面那段折腳）
    if(pm>0.0){
      float dd=clamp((-0.08-p.y)/0.7,0.0,1.0);          // 離髖越遠擺越大（同中間那對的 u）
      float a=sin(ph)*uLegM.x*pm, ca=cos(a), sa=sin(a); vec2 pv=vec2(0.55,-0.08); vec2 q2=vec2(P.z,P.y)-pv;
      q2=vec2(ca*q2.x-sa*q2.y, sa*q2.x+ca*q2.y)+pv; P.z=q2.x; P.y=q2.y;
      P.y+=max(0.0,cos(ph))*uLegM.x*0.45*uHs*dd*pm;
    }
  } else if(uLeg.w>0.5){
    lw=(1.0-smoothstep(uLeg.x-0.03,uLeg.x+0.03,p.y))*(1.0-smoothstep(uLeg.y-0.03,uLeg.y+0.03,abs(p.x)))*smoothstep(uLeg.z-0.03,uLeg.z+0.03,p.z);
    float u=clamp((uLeg.x-p.y)/max(uLeg.x-uYmin,1e-3),0.0,1.0), th=atan(p.z,p.x), w=u*u*lw;
    P.z+=sin(uLegM.z-u*uLegM.y*6.2832+th*3.0)*uLegM.x*uHs*w;
    P.x+=cos(uLegM.z*1.1-u*uLegM.y*6.2832+th*2.0)*uLegM.x*0.5*uHs*w;
  }
  float sd=sign(P.x), ax=abs(p.x)/uHs;
  for(int k=2;k>=0;k--){
    float w=smoothstep(uCut[k]-0.035, uCut[k]+0.035, ax)*(1.0-lw);
    float a=-sd*uAng[k]*w;              // 往下擺：右翼（x>0）是順時針
    vec2 h=vec2(sd*uCut[k]*uHs, uHy[k]);
    P.xy=rot(P.xy-h,a)+h; N.xy=rot(N.xy,a);
  }
  P.xy=rot(P.xy,uRoll); N.xy=rot(N.xy,uRoll);   // 轉彎時壓坡（遭遇的「打斜再鎖定」）
  float l=uYaw.x, f=uYaw.y;
  float lat=-P.x*f+P.z*l, dep=P.x*l+P.z*f;  // 模型 +x＝牠的左、+z＝牠的前
  float nl=-N.x*f+N.z*l, nd=N.x*l+N.z*f;
  float X=uO.x+lat*uS, Y=uO.y-P.y*uS, Z=uO.z+dep*uS;   // dep＝沿鏡頭前方的分量：迎面飛來時頭的 dep<0 ＝更近
  gl_Position=vec4((uF.x*X-uF.x*uO.x/uO.z*Z)/uHalf.x,
                   -(uF.y*Y-uF.y*uO.y/uO.z*Z)/uHalf.y,
                   (Z-uO.z)/uR*Z, Z);
  vP=p; vN0=n;
  vC=c.rgb; vA=c.a; vN=vec3(nl,N.y,-nd);       // 鏡頭空間：x 右、y 上、z 朝鏡頭
}`;
const FS=`#version 300 es
precision mediump float;
in vec3 vC; in vec3 vN; in vec3 vP; in vec3 vN0; in float vA;
uniform vec3 uLit; uniform float uLine; uniform vec3 uLineC;
uniform sampler2D uTex; uniform vec3 uMin, uMax; uniform float uUseTex;
uniform float uSat;   // 彩度倍率（DEF.sat，12-14 A.L.「蜘蛛彩度低一點」）：1＝原色
out vec4 o;
/* 四視圖投影：模型外框線性對到圖集的四格（正／背／側／俯），依原始法線混合 */
uniform float uLong;   // 長條圖集（DEF.atlas:'long'，12-14 樹寄生龍）：上四分之一＝側面長條、次四分之一＝俯視長條（頭朝左）、下半＝正｜背
vec4 cell(vec2 uv, float i){ uv=clamp(uv,0.004,0.996);
  if(uLong>0.5){ vec2 t= i<0.5 ? uv*0.5+vec2(0.0,0.5) : i<1.5 ? uv*0.5+vec2(0.5,0.5) : i<2.5 ? vec2(uv.x,uv.y*0.25) : vec2(uv.y,0.25+(1.0-uv.x)*0.25); return texture(uTex,t); }
  return texture(uTex, (uv+vec2(mod(i,2.0), floor(i/2.0)))*0.5); }
void main(){
  if(uLine>0.5){ if(vA<0.75) discard; o=vec4(uLineC,1.0); return; }   // 發光區也不描邊（光不該有黑框）   // 帆不描邊：薄帆破洞會透出一點一點的深色（Ray 11-22「帆單色不要有紋」）
  if(vA<0.25){ o=vec4(vC*0.92*uLit,1.0); return; }                     // 帆：單色、不分明暗、不吃貼圖
  if(vA<0.75){ o=vec4(vC,1.0); return; }                               // 自發光（alpha 128，12-14 螢光蟲后尾燈）：不吃環境光、不分明暗
  vec3 R=uMax-uMin, q=(vP-uMin)/R;
  vec3 col=vC;
  if(uUseTex>0.5 && vA>0.5){
    vec3 n=normalize(vN0);
    float wf=pow(max(n.z,0.0),8.0), wb=pow(max(-n.z,0.0),8.0), ws=pow(abs(n.x),8.0), wt=pow(abs(n.y),8.0);   // 指數大＝每個面只吃最對得上的那一張，不疊成水彩
    vec4 tf=cell(vec2(q.x,1.0-q.y),0.0), tb=cell(vec2(1.0-q.x,1.0-q.y),1.0),
         ts=cell(vec2(n.x>0.0 ? 1.0-q.z : q.z, 1.0-q.y),2.0), tt=cell(vec2(1.0-q.x,1.0-q.z),3.0);
    float W=wf+wb+ws+wt+1e-4;
    vec3 acc=tf.rgb*tf.a*wf+tb.rgb*tb.a*wb+ts.rgb*ts.a*ws+tt.rgb*tt.a*wt;
    float aw=tf.a*wf+tb.a*wb+ts.a*ws+tt.a*wt;
    col=(acc+vC*(W-aw))/W;
  }
  vec3 N=normalize(vN);
  float d=dot(N,normalize(vec3(-0.45,0.75,0.55)));
  float t=uUseTex>0.5 ? (d>-0.2 ? 1.0 : 0.80) : (d>0.18 ? 1.0 : (d>-0.35 ? 0.72 : 0.56));   // 貼圖本身已有明暗：只再壓一階
  col=mix(vec3(dot(col,vec3(0.299,0.587,0.114))),col,uSat);
  o=vec4(col*t*uLit,1.0);
}`;

function sh(type,src){ const s=g.createShader(type); g.shaderSource(s,src); g.compileShader(s);
  if(!g.getShaderParameter(s,g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; }

function init(){
  if(g || initErr) return !!g;
  try{
    cv=document.createElement('canvas'); cv.width=MAXPX; cv.height=MAXPX;
    g=cv.getContext('webgl2',{ antialias:true, premultipliedAlpha:true, alpha:true, depth:true, preserveDrawingBuffer:true });   // 抽格的那一禎要沿用上一張
    if(!g) throw new Error('沒有 WebGL2');
    prog=g.createProgram(); g.attachShader(prog,sh(g.VERTEX_SHADER,VS)); g.attachShader(prog,sh(g.FRAGMENT_SHADER,FS)); g.linkProgram(prog);
    if(!g.getProgramParameter(prog,g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(prog));
    for(const k of ['uS','uOut','uYaw','uO','uF','uHalf','uR','uCut','uHy','uAng','uHs','uTail','uZr','uRoll','uWave','uSlit','uTent','uLeg','uLegM','uKnee','uB','uSkin','uSat','uBend','uBendM','uYmin','uLit','uLine','uLineC','uTex','uMin','uMax','uUseTex','uLong']) U[k]=g.getUniformLocation(prog,k);
  }catch(e){ initErr=String(e); g=null; console.warn('[mon3d] GL 建不起來',e); }
  return !!g;
}

/* 切點比例：DEF 有寫 flap 就用它，沒寫讀 2D 那一份 */
function flapOf(kind){
  const D=DEF[kind], SP=(ENEMY_KINDS[kind]&&ENEMY_KINDS[kind].sprite)||{};
  if(D.flap) return D.flap;
  return { cut:SP.wingCut||[0.15,0.42,0.72], amp:SP.flapAmp||[0.2,0.2,0.22], rest:SP.wingRest||[0.05,0.1,0.12],
           lag:(SP.flapLag!=null)?SP.flapLag:0.07, down:(SP.flapDown!=null)?SP.flapDown:0.38 };
}

/* 同一種怪有好幾個模型（`vars`，空賊船）：目前挑哪一個由 DBG.variant 決定；M 的鑰匙是「種類#款」 */
/* `drg3dvar=all`（檢查用，Ray 11-22：「一次開十艘在同一個遊戲裡」）：數量自動＝款數，第 i 隻用第 i 款（0＝本船） */
function varList(kind){ const D=DEF[kind]; return (D && D.vars) ? [''].concat(Object.keys(D.vars)) : ['']; }
const varAll=kind=>DBG.variant==='all' && !!(DEF[kind] && DEF[kind].vars);
/* 正式遊戲（11-23）：沒指定款式時，**每一隻怪各自隨機挑一款**，記在牠身上（o.ent._v3d），之後都用同一款；
   數量 >1 的隊伍照順序往下排，同一隊不會整排一樣 */
function varOf(kind,slot,ent){ const D=DEF[kind], v=DBG.variant;
  if(!D || !D.vars) return '';
  const L=varList(kind);
  if(varAll(kind)) return L[(slot||0)%L.length];
  if(v && D.vars[v]) return v;
  if(ent && typeof ent.look==='string' && (ent.look==='' || D.vars[ent.look])) return ent.look;   // 劇本遭遇指定款式（ver -3017，空戰副理：瓦爾士黑船＝本船 ''，Ray「第一個空賊黑船應該要選黑色船身」）
  if(ent){ if(ent._v3d==null) ent._v3d=Math.floor(Math.random()*L.length); return L[(ent._v3d+(slot||0))%L.length]; }
  return ''; }
const keyV=(kind,v)=>v ? kind+'#'+v : kind;
const defV=(kind,v)=>v ? Object.assign({}, DEF[kind], DEF[kind].vars[v]) : DEF[kind];
function mkey(kind,slot,ent){ return keyV(kind,varOf(kind,slot,ent)); }
function load(kind,slot){
  if(slot==null && varAll(kind)){ varList(kind).forEach((_,i)=>load(kind,i)); return; }
  loadV(kind,varOf(kind,slot));
}
function loadV(kind,v){
  const key=keyV(kind,v), D=defV(kind,v); if(!D || M[key]) return;
  const R=M[key]={ state:1 };
  if(!init()){ R.state=-1; return; }
  const base=D.dir+D.file;
  fetch(base+(LO?'_lo':'')+'.glb').then(r=>{ if(!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(buf=>{
    const dv=new DataView(buf), jl=dv.getUint32(12,true);
    const J=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,jl)));
    const bin=buf.slice(20+jl+8);
    const acc=i=>{ const A=J.accessors[i], V=J.bufferViews[A.bufferView], off=(V.byteOffset||0)+(A.byteOffset||0);
      const T={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[A.componentType];
      const n={SCALAR:1,VEC3:3,VEC4:4}[A.type]; return { A, a:new T(bin,off,A.count*n) }; };
    const pr=J.meshes[0].primitives[0];
    const P=acc(pr.attributes.POSITION), N=acc(pr.attributes.NORMAL), C=acc(pr.attributes.COLOR_0), I=acc(pr.indices);
    R.vao=g.createVertexArray(); g.bindVertexArray(R.vao);
    const put=(arr,name,size,type,norm)=>{ const b=g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER,b); g.bufferData(g.ARRAY_BUFFER,arr,g.STATIC_DRAW);
      const l=g.getAttribLocation(prog,name); if(l<0) return; g.enableVertexAttribArray(l); g.vertexAttribPointer(l,size,type,norm,0,0); };
    put(P.a,'p',3,g.FLOAT,false); put(N.a,'n',3,g.FLOAT,false); put(C.a,'c',4,g.UNSIGNED_BYTE,true);
    R.put=put;
    const ib=g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER,I.a,g.STATIC_DRAW);
    g.bindVertexArray(null);
    R.nIdx=I.A.count; R.idxT=I.A.componentType;
    const pos=P.a; let hs=0, r2=0; for(let i=0;i<pos.length;i+=3){ hs=Math.max(hs,Math.abs(pos[i])); r2=Math.max(r2,pos[i]*pos[i]+pos[i+1]*pos[i+1]+pos[i+2]*pos[i+2]); }
    R.span=hs; R.rad=Math.sqrt(r2); R.bbMin=P.A.min; R.bbMax=P.A.max;   // rad：外接球半徑（身體長的怪遠大於翼展，畫布照它開才不會切掉）
    /* 鉸鏈高：切點那一欄頂點的中位高 */
    const cut=flapOf(kind).cut;
    R.hinge=[0,1,2].map(k=>{ const c=cut[k], ys=[];
      const L=D.legs;   // 昆蟲類：腳不算進鉸鏈高（不然翼根被拉到腳那一層）
      for(let i=0;i<pos.length;i+=3){ if(L && pos[i+1]<L.y && Math.abs(pos[i])<L.x && pos[i+2]>L.z) continue;
        if(Math.abs(Math.abs(pos[i])/hs-c)<0.03) ys.push(pos[i+1]); }
      ys.sort((a,b)=>a-b); return [c, ys.length? ys[(ys.length*0.5)|0] : 0]; });
    R.tex=g.createTexture(); const im=new Image(); im.onload=()=>{ g.bindTexture(g.TEXTURE_2D,R.tex); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,im); g.generateMipmap(g.TEXTURE_2D);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR); R.texOK=true; };
    im.src=base+'_atlas.webp';
    if(D.ik){   /* 綁骨資料（rig_spider_ik.py 寫的 <檔>_ik.json）：到了才算載好 —— 沒骨的話腳會整片不動 */
      fetch(base+(LO?'_lo':'')+'_ik.json').then(r=>{ if(!r.ok) throw new Error(r.status); return r.json(); }).then(js=>{
        const raw=atob(js.bw), bw=new Uint8Array(raw.length); for(let i=0;i<raw.length;i++) bw[i]=raw.charCodeAt(i);
        g.bindVertexArray(R.vao); R.put(bw,'bw',3,g.UNSIGNED_BYTE,false); g.bindVertexArray(null);
        R.ik=js.legs; R.state=2;
      }).catch(e=>{ R.state=-1; R.err='ik '+e; console.warn('[mon3d] 骨載不到', kind, e); });
    } else R.state=2;
    console.log('[mon3d]', key, (R.nIdx/3)|0, '面', '鉸鏈', R.hinge.map(h=>h.map(v=>+v.toFixed(3))));
  }).catch(e=>{ R.state=-1; R.err=String(e); console.warn('[mon3d] 載不到', kind, e); });
}

/* ══ 蜘蛛腳 IK（12-14 A.L.「動作太軟了 你沒辦法做出正確的動作嗎? 去找骨架參考」）══
   參考：蜘蛛走路是**交替四足步態**（alternating tetrapod：L1 R2 L3 R4 ／ R1 L2 R3 L4 兩組輪流），著地比例 >60%
   （PMC6935789 Grammostola rosea 的 duty factor；Spagna 2011 Hololena），膝（股節-膝節）與跗蹠關節靠液壓伸直、彎折很銳利。
   作法同遊戲界的程序式蜘蛛：每隻腳的腳尖有目標點 —— 著地那段**釘在地上**（相對身體往後退＝身體往前走），
   抬腳那段沿弧線往前搬；再用兩骨 IK（髖→膝→腳尖）解出膝蓋，每根骨整塊剛體轉（不再是頂點各自彎，那就是「軟」的原因）。
   DEF.ik：{ hz 每秒步數係數, duty 著地比例, stride 步幅（模型單位）, lift 抬腳高, wave 同組前後腳的時間差（相位） } */
function ikBones(legs, t, P){
  const out=new Float32Array(17*16); out[0]=out[5]=out[10]=out[15]=1;
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], len=a=>Math.sqrt(dot(a,a)), nrm=a=>mul(a,1/Math.max(len(a),1e-9));
  const crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const perp=(v,u)=>nrm(sub(v,mul(u,dot(v,u))));
  /* 剛體：把 rest 骨（起點 A0、方向 e0、極向 p0）搬到新骨（起點 A、方向 e、極向 p）：M＝T(A)·R·T(−A0)，R＝[e p e×p]·[e0 p0 e0×p0]ᵀ */
  const put=(k,A0,e0,p0,A,e,p)=>{
    const q0=crs(e0,p0), q=crs(e,p), Rm=[];
    for(let r=0;r<3;r++) for(let c=0;c<3;c++) Rm[r*3+c]=e[r]*e0[c]+p[r]*p0[c]+q[r]*q0[c];
    const o=k*16; for(let c=0;c<3;c++) for(let r=0;r<3;r++) out[o+c*4+r]=Rm[r*3+c];
    for(let r=0;r<3;r++) out[o+12+r]=A[r]-(Rm[r*3]*A0[0]+Rm[r*3+1]*A0[1]+Rm[r*3+2]*A0[2]);
    out[o+15]=1;
  };
  for(const L of legs){
    const H=L.hip, K0=L.knee, T0=L.tip, l1=len(sub(K0,H)), l2=len(sub(T0,K0));
    const g=((L.rank+(L.side>0?0:1))&1)*0.5;                 // 交替四足：同一側前後相鄰的兩隻、左右對稱的兩隻都差半拍
    const ph=((t+g+L.rank*P.wave)%1+1)%1;
    let off, lift;
    if(ph<P.duty){ const u=ph/P.duty; off=P.stride*(0.5-u); lift=0; }      // 著地：腳尖釘在地上，相對身體等速往後
    else { const u=(ph-P.duty)/(1-P.duty), e=0.5-0.5*Math.cos(Math.PI*u); off=P.stride*(e-0.5); lift=P.lift*Math.sin(Math.PI*u); }   // 抬腳：弧線往前搬
    const T=[T0[0], T0[1]+lift, T0[2]+off];
    const u0=nrm(sub(T0,H)), pole=perp(sub(K0,H),u0);
    let d=sub(T,H), dist=len(d); const u=nrm(d);
    dist=Math.min(Math.max(dist,Math.abs(l1-l2)+1e-3),l1+l2-1e-3);
    const a=(l1*l1-l2*l2+dist*dist)/(2*dist), hh=Math.sqrt(Math.max(0,l1*l1-a*a));
    const v=perp(pole,u), K=add(H,add(mul(u,a),mul(v,hh))), Tt=add(H,mul(u,dist));
    const e10=nrm(sub(K0,H)), e1=nrm(sub(K,H)), e20=nrm(sub(T0,K0)), e2=nrm(sub(Tt,K));
    put(1+2*L.i, H, e10, perp(pole,e10), H, e1, perp(v,e1));
    put(2+2*L.i, K0, e20, perp(pole,e20), K, e2, perp(v,e2));
  }
  return out;
}

/* 一拍的波形：與 2D 那支 flapWave 同一個形狀（下拍快、上收慢）。
   ⚠ 這是**照抄**不是重算：2D 那一支是 drawEnemy3D 裡的區域函式，拿不到。改一邊要改另一邊。 */
function flapWave(t,DOWN){
  if(t<DOWN){ const u=t/DOWN, e=u*u*(3-2*u); return 1-2*e; }
  const u=(t-DOWN)/(1-DOWN), e=u*u*(3-2*u); return -1+2*e;
}

const off={ on:true }, DBG={ yaw:null, noTex:false, variant:((location.search.match(/[?&]drg3dvar=(\w+)/)||[])[1])||null };
/* ⚠ 抽格（Ray 11-07：「3D 讓他幀數減少 33%」）：每 3 禎只重算 2 次姿勢，第 3 禎沿用上一張 ——
   位置與大小照常跟著走（貼的地方是這一禎的），只有動作是頓的，像手繪動畫。
   `CAD.pat` 是節拍（1＝重畫、0＝沿用），要改節奏只改這一串。 */
const CAD={ pat:[1,1,0], n:0, dpx:0, kind:'', slots:[], keepNow:false };

/* 畫一隻：o＝{ kind, ctx, x, y（螢幕 CSS px 的中心）, lat, h, z（中心在鏡頭座標：橫向／鏡頭高−牠高／進深）,
   l, f（航向在鏡頭座標）, W, VIEWH, now, lit:[r,g,b], pxScale, clip:fn } */
function draw(o){
  const kind=o.kind||'bldragon';
  let v=varOf(kind,o.slot,o.ent), key=keyV(kind,v), R=M[key];
  if(!R){ loadV(kind,v); R=M[key]; }
  if(R.state!==2){ v=''; key=kind; R=M[key]; }   // 這一款還在載：先畫本款（ready 已保證它好了）
  if(!R || R.state!==2) return false;
  const t0=performance.now();
  const D=defV(kind,v), K=ENEMY_KINDS[kind]||{}, SP=K.sprite||{};   // 沒有 2D 卡的怪（樹寄生龍：劇本遭遇自己畫）照 980 算
  const spanW=(SP.frontSpanW||SP.spanW||980)*D.spanK*tuneOf('size',o.kind);   // TUNE：遭遇測試的大小滑桿（只在測試時有值）
  const span=R.span, sWorld=spanW/2/(D.fit==='rad' ? R.rad : span);   // 模型單位 → 世界單位（翼展對齊 2D 那張圖；管狀的怪 fit:'rad' 改用外接球）
  const fx=o.W/2, fy=0.62*o.VIEWH;
  const rW=Math.max(span*1.35, R.rad*1.12)*sWorld;      // 外接半徑（世界）：翼展＋拍翅餘裕，或整隻的外接球，取大
  const zn=Math.max(o.z-rW, o.z*0.35);
  /* 畫布半邊（CSS px）：離畫面中央越遠，近端被透視往外拉得越多 —— 只算 rW/zn 會把近端切掉，
     切口是一條直邊，看起來像一圈方框（Ray 11-22：「中近距離、尤其最右邊那艘，一閃即逝的方型外框」） */
  const skew=Math.max(fx*(1+Math.abs(o.lat)/o.z), fy*(1+Math.abs(o.h)/o.z));
  const half=Math.ceil(skew*rW/zn);
  const dpr=o.pxScale||Math.min(window.devicePixelRatio||1, 2);   // 與 2D 怪同一個解析度（飛行頁的背景緩衝）
  const dpx=Math.min(MAXPX, Math.ceil(half*2*dpr));
  if(dpx<8) return true;
  const hp=dpx/2, sc=hp/half;
  const c=o.ctx;
  /* 同一隻怪畫好幾隻（數量 >1）：每一隻各存一張（o.slot），節拍由 0 號推進一次、整群同進退 */
  if(o.slot!=null){
    if(o.slot===0) CAD.keepNow=!CAD.pat[CAD.n++ % CAD.pat.length];
    const S=CAD.slots[o.slot];
    if(!o.noHold && CAD.keepNow && S && S.kind===key){
      c.save(); c.imageSmoothingEnabled=false; if(o.clip) o.clip();
      c.drawImage(S.cv, 0, 0, S.dpx, S.dpx, o.x-half, o.y-half, half*2, half*2);
      c.restore(); stat.held++; return true;
    }
  }
  const keep=o.slot==null && !o.noHold && CAD.dpx>0 && CAD.kind===key && !CAD.pat[CAD.n++ % CAD.pat.length];
  if(keep){
    c.save(); c.imageSmoothingEnabled=false; if(o.clip) o.clip();
    c.drawImage(cv, 0, MAXPX-CAD.dpx, CAD.dpx, CAD.dpx, o.x-half, o.y-half, half*2, half*2);
    c.restore(); stat.held++; return true;
  }
  CAD.dpx=dpx; CAD.kind=key;
  g.viewport(0,0,dpx,dpx);
  g.enable(g.SCISSOR_TEST); g.scissor(0,0,dpx,dpx);
  g.clearColor(0,0,0,0); g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  g.disable(g.SCISSOR_TEST);
  g.useProgram(prog); g.bindVertexArray(R.vao);
  g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL);
  let yl=o.l, yf=o.f; if(DBG.yaw!=null){ yl=Math.sin(DBG.yaw); yf=-Math.cos(DBG.yaw); }   // 除錯：0＝迎面、π/2＝往右
  g.uniform1f(U.uS,sWorld); g.uniform2f(U.uYaw,yl,yf); g.uniform3f(U.uO,o.lat,o.h,o.z);
  g.uniform2f(U.uF,fx*sc,fy*sc); g.uniform2f(U.uHalf,hp,hp); g.uniform1f(U.uR,rW*1.2);
  g.uniform1f(U.uHs,span);
  g.uniform1f(U.uRoll,(o.roll||0)*tuneOf('bank',kind)*Math.PI/180);
  g.uniform3f(U.uCut,R.hinge[0][0],R.hinge[1][0],R.hinge[2][0]);
  g.uniform3f(U.uHy,R.hinge[0][1],R.hinge[1][1],R.hinge[2][1]);
  /* 擺角：常駐下壓 REST ＋ 波形 × 幅度，往外逐節落後 LAG */
  const F=flapOf(kind);
  const tt=((o.now*tuneOf('anim',kind)*(K.wingHz||0.004))/(2*Math.PI))%1;   // 剛體（空賊船）沒有 wingHz：給個慢的，只推尾波／全身波的相位   // 動作速度：遭遇測試的滑桿（預設 1）
  const A3=[0,1,2].map(k=>F.rest[k]-F.amp[k]*flapWave(((tt-F.lag*k)%1+1)%1,F.down));
  g.uniform3f(U.uAng,A3[0],A3[1],A3[2]);
  /* 尾波：與拍翅同一個週期，相位跟著拍。⚠ 昆蟲類（DEF.bodyHz）翅拍得快，身體與尾巴跟著翅的週期會抖 → 改走自己的慢時鐘 */
  const tb=D.bodyHz ? ((o.now*tuneOf('anim',kind)*D.bodyHz)/(2*Math.PI))%1 : tt;
  const T=D.tail, zr=[R.bbMin[2],R.bbMax[2]];
  g.uniform2f(U.uZr,zr[0],zr[1]);
  if(T) g.uniform4f(U.uTail, zr[0]+(zr[1]-zr[0])*(T.from+1)/2, T.amp, T.waves, tb*6.2832);
  else g.uniform4f(U.uTail,0,0,0,0);
  g.uniform3f(U.uWave, tuneOf('wave',kind), tuneOf('waveN',kind), tb*6.2832);
  { const S=D.slither, a=tuneOf('slit',kind);   // 蛇行：幅度／波數／左右佔比走面板（TUNE，預設在 TUNE_KDEF）；速度在 DEF（再乘動作速度）
    if(S && a>0) g.uniform4f(U.uSlit, a, tuneOf('slitN',kind), (((o.now*tuneOf('anim',kind)*S.hz)/(2*Math.PI))%1)*6.2832, tuneOf('slitSide',kind)); else g.uniform4f(U.uSlit,0,0,0,0); }
  { const L=D.legs; if(L){ const tl=((o.now*tuneOf('anim',kind)*L.hz)/(2*Math.PI))%1;
      if(L.spider) g.uniform4f(U.uLeg,L.x,0,0,2); else g.uniform4f(U.uLeg,L.y,L.x,L.z,1); g.uniform3f(U.uLegM,L.amp,L.waves,tl*6.2832);
      const K=L.knee; g.uniform3f(U.uKnee, K?K[0]:0, K?K[1]:0, K?K[2]:0); }
    else { g.uniform4f(U.uLeg,0,0,0,0); g.uniform3f(U.uLegM,0,0,0); g.uniform3f(U.uKnee,0,0,0); } }
  { const IK=D.ik;   /* 綁骨的腳（ikBones）：骨架每一幀重算，0 號骨＝身體不動 */
    if(IK && R.ik){ g.uniformMatrix4fv(U.uB,false,ikBones(R.ik,(o.now*tuneOf('anim',kind)*IK.hz)/(2*Math.PI),IK)); g.uniform1f(U.uSkin,1); }
    else g.uniform1f(U.uSkin,0); }
  { const WB=o.ent&&o.ent.wallBend, rl=o.roll||0;   /* 爬牆怪的牆面起伏（敵人副理 enemy.wallBend）：側傾 ±90° 時模型 ±x＝世界向上 */
    if(WB && WB.d && WB.d.length>=49 && rl){ g.uniform1fv(U.uBend,WB.d); g.uniform2f(U.uBendM,WB.R,Math.sign(rl)); }
    else g.uniform2f(U.uBendM,0,0); }
  { const y0=R.bbMin[1], y1=R.bbMax[1]; g.uniform1f(U.uYmin,y0);
    g.uniform4f(U.uTent, y0+(y1-y0)*tuneOf('tentY',kind), tuneOf('tent',kind), tuneOf('tentN',kind), tb*6.2832); }
  g.uniform3fv(U.uLit,o.lit);
  g.uniform3f(U.uMin,R.bbMin[0],R.bbMin[1],R.bbMin[2]); g.uniform3f(U.uMax,R.bbMax[0],R.bbMax[1],R.bbMax[2]);
  g.uniform1f(U.uSat,D.sat!=null?D.sat:1); g.uniform1f(U.uLong,D.atlas==='long'?1:0);
  g.uniform1f(U.uUseTex,(R.texOK&&!DBG.noTex)?1:0); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D,R.tex); g.uniform1i(U.uTex,0);
  /* ① 描邊：背面外擴、深色 */
  /* 描邊粗細照畫面上的大小收（Ray：「縮了以後只剩線的顏色」）：怪在畫面上的半徑小於 lineMin（裝置像素）
     的三倍就開始變細，到 lineMin 以下整條拿掉 —— 細部本身只剩一兩個像素時，1.3 像素的線會把它整個吃掉 */
  const pxPerUnit=fx*sc*sWorld/o.z, pxR=pxPerUnit*Math.max(span,R.rad), lm=tuneOf('lineMin',kind);
  const fade=Math.max(0,Math.min(1,(pxR-lm)/(lm*2||1)));
  const lineW=Math.max(0.9, 1.3*dpr)*tuneOf('line',kind)*fade/pxPerUnit;   // 約 1.3 裝置像素寬，換回模型單位
  g.enable(g.CULL_FACE);
  if(lineW>0){
    g.cullFace(g.FRONT);   // 描邊只畫背面（外擴後露在本體外的那一圈）
    g.uniform1f(U.uOut,lineW); g.uniform1f(U.uLine,1); g.uniform3f(U.uLineC,0.16*o.lit[0],0.11*o.lit[1],0.10*o.lit[2]);
    g.drawElements(g.TRIANGLES,R.nIdx,R.idxT,0);
  }
  /* ② 本體 */
  g.cullFace(g.BACK);
  if(D.twoSide) g.disable(g.CULL_FACE);   // 空賊船：薄帆的面向不一致，單面畫會破洞
  g.uniform1f(U.uOut,0); g.uniform1f(U.uLine,0);
  g.drawElements(g.TRIANGLES,R.nIdx,R.idxT,0);
  g.disable(g.CULL_FACE);
  g.bindVertexArray(null);
  stat.px=dpx;
  /* 貼回 2D 畫面 */
  c.save(); c.imageSmoothingEnabled=false;
  if(o.clip) o.clip();
  c.drawImage(cv, 0, MAXPX-dpx, dpx, dpx, o.x-half, o.y-half, half*2, half*2);
  c.restore();
  if(o.slot!=null){   // 存一張給下一個「沿用」的節拍
    let S=CAD.slots[o.slot]; if(!S){ S=CAD.slots[o.slot]={ cv:document.createElement('canvas') }; }
    if(S.cv.width<dpx){ S.cv.width=S.cv.height=dpx; }
    const sg=S.cv.getContext('2d'); sg.clearRect(0,0,dpx,dpx); sg.drawImage(cv, 0, MAXPX-dpx, dpx, dpx, 0, 0, dpx, dpx);
    S.dpx=dpx; S.kind=key;
  }
  stat.frames++; stat.ms+=performance.now()-t0;
  return true;
}

/* 基準測試：同步連畫 n 次、最後讀回一次 —— 量「多畫一隻 3D 怪」的增量成本（不受分頁可見與否影響） */
function bench(n, halfPx, kind){
  kind=kind||'bldragon';
  const cv2=document.createElement('canvas'); cv2.width=cv2.height=halfPx*2; const c2=cv2.getContext('2d');
  const px=new Uint8Array(4), o={ kind, noHold:true, ctx:c2, x:halfPx, y:halfPx, lat:0, h:60, z:1200, l:0, f:-1, W:375, VIEWH:430, now:0, lit:[1,1,1], pxScale:1 };
  draw(o); g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);
  const run=k=>{ const t0=performance.now(); for(let i=0;i<k;i++){ o.now=i*16.7; draw(o); } g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px); return performance.now()-t0; };
  const a=run(1), b=run(n+1);                                  // 兩次都含一次讀回同步 → 相減就是 n 次繪製
  return { ms:(b-a)/n, px:stat.px, tris:(M[kind].nIdx/3)|0 };
}

/* 遭遇測試的調整值（大小×、開戰距離）：存在這個瀏覽器，重整不會丟；定案後由 Ray 報數字寫進 DEF／ENEMY_CFG */
/* 調整值的唯一真相：`flight/enemy/sky3d_tune.json`（遭遇測試面板的「儲存」寫它；開機讀它）。
   滑桿改的是記憶體裡這一份，按「儲存」才寫回檔案（devserver `/__save/` 白名單）。 */
const TUNE={ size:{}, engage:{}, count:{}, anim:{}, speed:{}, approach:{}, chase:{}, gone:{}, bank:{}, bankT:{}, wave:{}, waveN:{}, slit:{}, slitN:{}, slitSide:{}, tent:{}, tentY:{}, tentN:{}, line:{}, lineMin:{} };
let tuneDirty=false;
(()=>{ try{ const x=new XMLHttpRequest(); x.open('GET','enemy/sky3d_tune.json?v='+Date.now(),false); x.send();   // 同步：第一幀就要用到
  if(x.status===200){ const t=JSON.parse(x.responseText); for(const k in TUNE) if(t[k] && typeof t[k]==='object') TUNE[k]=t[k]; } }catch(e){} })();
const TUNE_DEF={ engage:null, size:1, count:1, anim:1, speed:1, approach:'', chase:null, gone:3400, bank:45, bankT:350, wave:0.06, waveN:1.0, slit:0, slitN:1.4, slitSide:0.35, tent:0, tentY:0.55, tentN:1.2, line:1, lineMin:40 };   // null＝沿用 ENEMY_CFG.engage
const TUNE_KDEF={ sky_gasjelly:{ tent:0.12 }, pirate:{ wave:0, bank:12 }, uglake_spider:{ wave:0, bank:15 }, tree_dragon:{ wave:0, bank:20, slit:0.06 } };   // 空賊船：不扭、轉彎只微傾   // 這一種怪的預設（沒存過才用）
const tuneOf=(f,k)=>{ if(f==='count' && varAll(k)) return varList(k).length;   // 十艘並排檢查：不動 Ray 存的數量
  const v=TUNE[f][k]; if(v!=null) return v; if(TUNE_KDEF[k] && TUNE_KDEF[k][f]!=null) return TUNE_KDEF[k][f];
  try{ if(f==='engage') return ENEMY_CFG.engage; if(f==='chase') return Math.round(ENEMY_CFG.spawnDist*ENEMY_CFG.chaseAt); }catch(e){ return f==='engage'?300:1680; }
  return TUNE_DEF[f]; };
function tuneSave(){ tuneDirty=true; const b=document.getElementById('drg3dSave'); if(b){ b.textContent='儲存 *'; b.style.background='#c0392b'; } }
async function tuneWrite(){
  const b=document.getElementById('drg3dSave');
  try{ const r=await fetch('/__save/flight/enemy/sky3d_tune.json',{ method:'POST', body:JSON.stringify(TUNE,null,1) });
    if(!r.ok) throw new Error(await r.text());
    tuneDirty=false; if(b){ b.textContent='已儲存 ✓'; b.style.background='#2e7d32'; }
  }catch(e){ if(b){ b.textContent='儲存失敗'; b.style.background='#c0392b'; } console.warn('sky3d_tune 儲存失敗', e); }
}
const HOLD=/[?&]drg3dhold/.test(location.search);
const FIGHT=/[?&]drg3dfight/.test(location.search);   // 遭遇測試：照常追擊，到開戰距離只閃字不進戰鬥，馬上再刷下一隻（調開戰距離用）
const HOLDARG=((location.search.match(/[?&]drg3dkind=(\w+)/)||[])[1])||'bldragon';
/* drg3dkind=all：全部空中怪輪流看 —— 畫面上方的「◀ 名字 ▶」或 [ ]／PgUp PgDn 鍵換上／下一隻（index.html 的掛鉤看到種類變了就收掉重生） */
const HOLDLIST=HOLDARG==='all' ? Object.keys(DEF) : HOLDARG==='uglake' ? Object.keys(DEF).filter(k=>k.startsWith('uglake_')) : [HOLDARG];   // uglake＝只看地下湖（洞穴）那 9 隻（12-11 Ray：「開洞穴那幾隻給我先調」）   // 南天的霸王也在（借無面巨首的模型，戰鬥卡 li_south）
let holdIx=0;
/* 原地動作（12-11 Ray：「多一個原地動作的 chkbox 可以勾」）：遭遇測試面板勾了＝走觀察模式那一條（停在前方原地振翅、不追不開戰），記在這個瀏覽器 */
const INPLACE=FIGHT && (()=>{ try{ return localStorage.getItem('drg3dInPlace')==='1'; }catch(e){ return false; } })();
/* 遭遇測試／觀察模式：DEF 有、ENEMY_KINDS 沒有的怪（樹寄生龍：劇本遭遇自己畫，沒有 2D 卡）借羽蛇的卡生出來，面板才調得到。
   只在 ?drg3dhold／?drg3dfight 補；正式遊戲不碰 ENEMY_KINDS。 */
if(HOLD||FIGHT) window.addEventListener('load',()=>{ try{ for(const k in DEF) if(!ENEMY_KINDS[k] && ENEMY_KINDS.serpent) ENEMY_KINDS[k]=Object.assign({}, ENEMY_KINDS.serpent, { name:k==='tree_dragon'?'樹寄生龍':k }); }catch(e){} });
window.DRG3D={ canBend:true, mode:MODE, hold:HOLD||INPLACE, fight:FIGHT, noFight:(()=>{ try{ return localStorage.getItem('drg3dNoFight')!=='0'; }catch(e){ return true; } })(), fightTimer:1500, engaged, fightTick, get holdKind(){ return HOLDLIST[holdIx]; }, cad:CAD, bench, off, dbg:DBG, def:DEF, models:M, stat, draw,
  has:k=>!!DEF[k],
  lookOf:(k,ent)=>varOf(k,undefined,ent),   // 這一隻畫的是哪一款（''＝本船）：交棒進戰鬥時帶過去換立繪（ver -2950，空戰副理；index.html 的 battleLook）
  ready:k=>{ k=k||'bldragon'; if(!off.on || !DEF[k]) return false; if(varAll(k)){ load(k); return varList(k).every((_,i)=>M[mkey(k,i)] && M[mkey(k,i)].state===2); }
    const key=mkey(k); if(!M[key]) load(k); return M[key].state===2; },
  next:d=>{ holdIx=(holdIx+(d||1)+HOLDLIST.length)%HOLDLIST.length; load(HOLDLIST[holdIx]); holdUi(); if(FIGHT) fightUi(); }, tune:TUNE, tuneOf,
  spanOf:k=>{ let SP={}; try{ SP=ENEMY_KINDS[k].sprite||{}; }catch(e){} return (SP.frontSpanW||SP.spanW||980)*(DEF[k]?DEF[k].spanK:1)*tuneOf('size',k); } };
/* 整個面板（選怪列＋調整表）一起收：只留左上一顆小鈕（Ray：「收合的是整個表單，擋在畫面上我看個屁」）。
   收不收記在這個瀏覽器。 */
let uiHidden=(()=>{ try{ return localStorage.getItem('drg3dHide')==='1'; }catch(e){ return false; } })();
function setHidden(h){
  uiHidden=h; try{ localStorage.setItem('drg3dHide',h?'1':'0'); }catch(e){}
  for(const id of ['drg3dBar','drg3dFight']){ const el=document.getElementById(id); if(el) el.style.display=h?'none':(id==='drg3dBar'?'flex':''); }
  const t=document.getElementById('drg3dTog'); if(t) t.textContent=h?'空戰調整 ▼':'收合 ▲';
}
function ensureTog(){
  if(document.getElementById('drg3dTog')) return;
  const t=document.createElement('button'); t.id='drg3dTog';
  t.style.cssText='position:fixed;top:calc(env(safe-area-inset-top) + 48px);left:6px;z-index:99999;font:600 13px sans-serif;color:#fff;'+
    'background:rgba(0,0,0,.55);border:0;border-radius:14px;padding:6px 12px';
  ['pointerdown','touchstart','mousedown'].forEach(e=>t.addEventListener(e,ev=>ev.stopPropagation()));
  t.addEventListener('click',ev=>{ ev.stopPropagation(); setHidden(!uiHidden); });
  document.body.appendChild(t);
  /* 「圈給我」（12-11 Ray：「弄一個面板 可以讓我把要改的地方圈給你」）：凍結這一刻的畫面、紅筆圈、寫一句備註，
     送出＝寫進 tools/sky3d/_mark.png＋_mark.json（devserver 白名單），空戰 3D 副理讀那兩個檔。存不了就改成下載到「下載」資料夾。 */
  const m=document.createElement('button'); m.id='drg3dMarkBtn'; m.textContent='✎ 圈給我';
  m.style.cssText=t.style.cssText+';left:auto;right:6px;top:calc(env(safe-area-inset-top) + 56px);background:rgba(160,20,20,.75)';
  ['pointerdown','touchstart','mousedown'].forEach(e=>m.addEventListener(e,ev=>ev.stopPropagation()));
  m.addEventListener('click',ev=>{ ev.stopPropagation(); markOpen(); });
  document.body.appendChild(m);
}
function markShot(){   // 畫面上所有看得見的 canvas 照疊放順序合成一張（GL 那幾張都開了 preserveDrawingBuffer）
  const W=innerWidth, H=innerHeight, D=Math.min(2,devicePixelRatio||1), o=document.createElement('canvas');
  o.width=Math.round(W*D); o.height=Math.round(H*D); const c=o.getContext('2d'); c.scale(D,D); c.fillStyle='#000'; c.fillRect(0,0,W,H);
  const cs=[...document.querySelectorAll('canvas')].filter(v=>{ const st=getComputedStyle(v); const r=v.getBoundingClientRect();
    return v.id!=='drg3dMarkCv' && st.display!=='none' && st.visibility!=='hidden' && +st.opacity>0 && r.width>4 && r.height>4; });
  cs.sort((a,b)=>(+getComputedStyle(a).zIndex||0)-(+getComputedStyle(b).zIndex||0));
  for(const v of cs){ const r=v.getBoundingClientRect(); try{ c.drawImage(v,r.left,r.top,r.width,r.height); }catch(e){} }
  return o;
}
function markOpen(){
  if(document.getElementById('drg3dMark')) return;
  const shot=markShot(), W=innerWidth, H=innerHeight;
  const box=document.createElement('div'); box.id='drg3dMark';
  box.style.cssText='position:fixed;inset:0;z-index:100000;background:#000;touch-action:none;user-select:none';
  const cv=document.createElement('canvas'); cv.id='drg3dMarkCv'; cv.width=shot.width; cv.height=shot.height;
  cv.style.cssText='position:absolute;left:0;top:0;width:'+W+'px;height:'+H+'px;cursor:crosshair';
  const c=cv.getContext('2d'), K=shot.width/W; const strokes=[]; let cur=null;
  const redraw=()=>{ c.drawImage(shot,0,0); c.lineCap='round'; c.lineJoin='round';
    for(const st of strokes){ c.strokeStyle='#ff2020'; c.lineWidth=4*K; c.beginPath(); st.forEach(([x,y],i)=>i?c.lineTo(x*K,y*K):c.moveTo(x*K,y*K)); c.stroke(); } };
  redraw();
  const stop=e=>{ e.stopPropagation(); };
  ['pointerdown','pointermove','pointerup','pointercancel','touchstart','touchmove','touchend','mousedown','mouseup','click','wheel'].forEach(ev=>box.addEventListener(ev,stop));
  cv.addEventListener('pointerdown',e=>{ e.preventDefault(); try{ cv.setPointerCapture(e.pointerId); }catch(_){} cur=[[e.clientX,e.clientY]]; strokes.push(cur); redraw(); });
  cv.addEventListener('pointermove',e=>{ if(!cur) return; cur.push([e.clientX,e.clientY]); redraw(); });
  const up=()=>{ cur=null; }; cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up);
  const bar=document.createElement('div');
  bar.style.cssText='position:absolute;left:6px;right:6px;bottom:calc(env(safe-area-inset-bottom) + 8px);display:flex;gap:6px;align-items:center;'+
    'font:600 14px sans-serif;color:#fff;background:rgba(0,0,0,.7);border-radius:14px;padding:6px';
  const note=document.createElement('input'); note.placeholder='備註（要怎麼改）'; note.style.cssText='flex:1;min-width:0;font:inherit;padding:6px 8px;border-radius:8px;border:0';
  ['keydown','keyup','keypress'].forEach(ev=>note.addEventListener(ev,e=>e.stopPropagation()));
  const btn=(t,bg,f)=>{ const b=document.createElement('button'); b.textContent=t; b.style.cssText='font:inherit;color:#fff;border:0;border-radius:8px;padding:6px 10px;background:'+bg; b.addEventListener('click',e=>{ e.stopPropagation(); f(b); }); return b; };
  const close=()=>box.remove();
  bar.append(btn('復原','#555',()=>{ strokes.pop(); redraw(); }), btn('清除','#555',()=>{ strokes.length=0; redraw(); }), note,
    btn('取消','#555',close),
    btn('送出','#c0392b',async b=>{
      b.textContent='送出中…'; b.disabled=true;
      const k=HOLDLIST[holdIx]; let K2=null; try{ K2=ENEMY_KINDS[k]; }catch(e){}
      const meta={ kind:k, name:(K2&&K2.name)||k, note:note.value, at:new Date().toISOString(), ver:(window.VERSION||((document.querySelector('script[src*="drg3d.js"]')||{}).src||'').split('v=')[1]||''), strokes:strokes.length };
      const blob=await new Promise(r=>cv.toBlob(r,'image/png'));
      try{
        const r1=await fetch('/__save/tools/sky3d/_mark.png',{ method:'POST', body:blob }); if(!r1.ok) throw new Error(await r1.text());
        const r2=await fetch('/__save/tools/sky3d/_mark.json',{ method:'POST', body:JSON.stringify(meta,null,1) }); if(!r2.ok) throw new Error(await r2.text());
        b.textContent='已送出 ✓'; setTimeout(close,700);
      }catch(e){
        console.warn('圈給我：存檔失敗，改下載', e);
        const dl=(bl,name)=>{ const a=document.createElement('a'); a.href=URL.createObjectURL(bl); a.download=name; document.body.appendChild(a); a.click(); a.remove(); };
        dl(blob,'sky3d_mark.png'); dl(new Blob([JSON.stringify(meta,null,1)],{type:'application/json'}),'sky3d_mark.json');
        b.textContent='已下載 ✓'; setTimeout(close,900);
      }
    }));
  box.append(cv,bar); document.body.appendChild(box);
}
function holdUi(){
  if(HOLDLIST.length<2) return;
  ensureTog();
  let bar=document.getElementById('drg3dBar');
  if(!bar){
    bar=document.createElement('div'); bar.id='drg3dBar';
    bar.style.cssText='position:fixed;top:calc(env(safe-area-inset-top) + 86px);left:6px;z-index:99999;display:flex;gap:6px;align-items:center;'+
      'font:600 15px sans-serif;color:#fff;background:rgba(0,0,0,.55);border-radius:20px;padding:4px 6px;user-select:none';
    const mk=(t,d)=>{ const b=document.createElement('button'); b.textContent=t;
      b.style.cssText='font:inherit;color:#fff;background:rgba(255,255,255,.18);border:0;border-radius:16px;width:40px;height:34px';
      b.addEventListener('pointerdown',e=>{ e.stopPropagation(); e.preventDefault(); window.DRG3D.next(d); }); return b; };
    const lab=document.createElement('span'); lab.id='drg3dLab'; lab.style.cssText='min-width:150px;text-align:center';
    bar.append(mk('◀',-1),lab,mk('▶',1)); document.body.appendChild(bar);
    /* 12-11 Ray：PgDn 下一隻（PgUp 上一隻）。掛在捕獲階段、也認 e.code：焦點落在面板的鈕／滑桿上時照樣切（不讓它被拿去捲動或調滑桿） */
    addEventListener('keydown',e=>{ const k=e.key, c=e.code;
      if(k===']'||k==='PageDown'||c==='PageDown'){ e.preventDefault(); e.stopPropagation(); window.DRG3D.next(1); }
      else if(k==='['||k==='PageUp'||c==='PageUp'){ e.preventDefault(); e.stopPropagation(); window.DRG3D.next(-1); } }, true);
  }
  const k=HOLDLIST[holdIx]; let K=null; try{ K=ENEMY_KINDS[k]; }catch(e){}
  document.getElementById('drg3dLab').textContent=(holdIx+1)+'/'+HOLDLIST.length+'　'+((K&&K.name)||k);
  setHidden(uiHidden);
}
/* ── 遭遇測試（?drg3d=1&drg3dfight[&drg3dkind=all]）──
   開戰距離＝ENEMY_CFG.engage（唯一真相，這裡只改它的值）；滑桿調、即時生效。
   index.html 的掛鉤：沒怪就 fightTimer 倒數後 spawnEnemy；到距離就叫 engaged() 而不交棒。 */
let fightLast=null;
const SLIDERS=[ ['engage','開戰距離',100,1500,10,0], ['size','大小 ×',0.3,3,0.05,2], ['count','數量',1,8,1,0],
  ['anim','動作速度 ×',0.2,3,0.05,2], ['speed','接近速度 ×',0.2,4,0.05,2], ['chase','巡航轉追',300,3000,50,0], ['gone','巡航消失',1000,6000,100,0],
  ['bank','轉彎傾斜°',0,80,1,0], ['bankT','傾斜快慢ms',80,1200,10,0],
  ['wave','上下扭動',0,0.3,0.005,3], ['waveN','扭動波數',0.2,3,0.05,2],
  ['slit','蛇行幅度',0,0.2,0.005,3], ['slitN','蛇行波數',0.3,4,0.05,2], ['slitSide','左右佔比',0,1,0.05,2],
  ['tent','觸手蠕動',0,0.4,0.005,3], ['tentY','觸手起點',0,1,0.01,2], ['tentN','觸手波數',0.2,4,0.05,2],
  ['line','描邊粗細 ×',0,2,0.05,2], ['lineMin','描邊消失px',0,200,5,0] ];
/* 面板分組（Ray：「表太長了，加個收合」）：點標題收合／展開，狀態記在這個瀏覽器；預設只開「基本」 */
const GROUPS=[ ['base','基本',['engage','size','count','anim','speed']], ['app','出場',['chase','gone']], ['bank','轉彎',['bank','bankT']],
  ['wave','上下扭動',['wave','waveN']], ['slit','蛇行',['slit','slitN','slitSide']], ['tent','觸手',['tent','tentY','tentN']], ['line','描邊',['line','lineMin']], ['sum','已調清單',[]] ];
const FOLD=(()=>{ try{ return JSON.parse(localStorage.getItem('drg3dFold')||'null')||{ base:true }; }catch(e){ return { base:true }; } })();
const APPROACH=[['','側面出、立刻追（原本）'],['direct','出怪後直接飛來'],['cruise','側面巡航，靠近才追']];
function fightUi(){
  let box=document.getElementById('drg3dFight');
  const k=HOLDLIST[holdIx];
  if(!box){
    box=document.createElement('div'); box.id='drg3dFight';
    box.style.cssText='position:fixed;top:calc(env(safe-area-inset-top) + 130px);left:6px;z-index:99999;'+
      'font:600 12px sans-serif;color:#fff;background:rgba(0,0,0,.5);border-radius:12px;padding:5px 9px;user-select:none;width:250px;max-height:calc(100vh - 150px);overflow:auto';
    let h='<div id="drg3dHead" style="display:flex;justify-content:space-between"><span>現在距離 <span id="drg3dDist"></span></span><span><label style="font-weight:400"><input id="drg3dNoF" type="checkbox">免戰</label> <label style="font-weight:400"><input id="drg3dInP" type="checkbox">原地</label> <button id="drg3dStd" style="font:inherit;color:#fff;background:#555;border:0;border-radius:8px;padding:2px 8px">標準化</button> <button id="drg3dRe" style="font:inherit;color:#fff;background:#555;border:0;border-radius:8px;padding:2px 8px">重刷</button> <button id="drg3dSave" style="font:inherit;color:#fff;background:#2e7d32;border:0;border-radius:8px;padding:2px 10px">已儲存 ✓</button> <span id="drg3dFold" style="padding:0 4px">收合 ▲</span></span></div><div id="drg3dBody">';
    const row=f=>{ const [,t,mn,mx,st]=SLIDERS.find(x=>x[0]===f); return '<div style="display:flex;align-items:center;gap:6px"><span style="width:84px">'+t+'</span>'+
      '<input data-f="'+f+'" type="range" min="'+mn+'" max="'+mx+'" step="'+st+'" style="flex:1"><b data-v="'+f+'" style="width:44px;text-align:right"></b></div>'; };
    const apRow='<div style="display:flex;align-items:center;gap:6px"><span style="width:84px">出場方式</span><select id="drg3dAp" style="flex:1;font:inherit">'+
      APPROACH.map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('')+'</select></div>';
    for(const [id,title,fs] of GROUPS){
      const open=!!FOLD[id];
      h+='<div data-g="'+id+'" style="margin-top:3px;padding:2px 0;border-top:1px solid rgba(255,255,255,.18);cursor:pointer;color:#ffd27a">'+(open?'▼ ':'▶ ')+title+'</div>'+
         '<div data-gb="'+id+'" style="display:'+(open?'':'none')+'">'+(id==='app'?apRow:'')+(id==='sum'?'<div id="drg3dSum" style="font-weight:400;font-size:11px;opacity:.85"></div>':fs.map(row).join(''))+'</div>';
    }
    h+='</div><div id="drg3dHit" style="color:#ffd27a;min-height:15px"></div>';
    box.innerHTML=h; document.body.appendChild(box);
    box.querySelector('#drg3dSave').addEventListener('click',tuneWrite);
    const nf=box.querySelector('#drg3dNoF'); nf.checked=window.DRG3D.noFight;
    nf.addEventListener('change',()=>{ window.DRG3D.noFight=nf.checked; try{ localStorage.setItem('drg3dNoFight', nf.checked?'1':'0'); }catch(e){} });
    const ip=box.querySelector('#drg3dInP'); ip.checked=window.DRG3D.hold;
    ip.addEventListener('change',()=>{ window.DRG3D.hold=ip.checked; window.DRG3D.respawn=true; try{ localStorage.setItem('drg3dInPlace', ip.checked?'1':'0'); }catch(e){} });   // 切換時收掉現在那隻，照新模式重生
    /* 標準化：把目前這一隻的設定（大小與觸手以外）照抄給全部空戰怪 —— 大小與觸手是那一隻的長相，不抄 */
    box.querySelector('#drg3dStd').addEventListener('click',()=>{
      const src=HOLDLIST[holdIx], skip=new Set(['size','tent','tentY','tentN']);
      let nm=src; try{ nm=ENEMY_KINDS[src].name; }catch(e){}
      if(!confirm('把「'+nm+'」的設定（大小、觸手以外）套用到全部 '+HOLDLIST.length+' 隻空戰怪？')) return;
      for(const f in TUNE){ if(skip.has(f)) continue; const v=f==='approach' ? (TUNE.approach[src]||'') : tuneOf(f,src);
        for(const k of HOLDLIST){ if(f==='approach' && !v) delete TUNE.approach[k]; else TUNE[f][k]=v; } }
      tuneSave(); fightUi(); });
    box.querySelector('#drg3dRe').addEventListener('click',()=>{ window.DRG3D.respawn=true; });   // index.html 的掛鉤收掉現在那隻、0.3 秒後重刷
    box.querySelector('#drg3dAp').addEventListener('change',e=>{ const kk=HOLDLIST[holdIx];
      if(e.target.value) TUNE.approach[kk]=e.target.value; else delete TUNE.approach[kk]; tuneSave(); fightUi(); });
    addEventListener('beforeunload',e=>{ if(tuneDirty){ e.preventDefault(); e.returnValue=''; } });
    box.querySelector('#drg3dFold').addEventListener('click',()=>setHidden(true));
    box.querySelectorAll('[data-g]').forEach(hd=>hd.addEventListener('click',()=>{ const id=hd.dataset.g, b=box.querySelector('[data-gb="'+id+'"]'), o=b.style.display==='none';
      b.style.display=o?'':'none'; hd.textContent=(o?'▼ ':'▶ ')+GROUPS.find(g=>g[0]===id)[1]; FOLD[id]=o; try{ localStorage.setItem('drg3dFold',JSON.stringify(FOLD)); }catch(e){} }));
    ['pointerdown','touchstart','mousedown','click'].forEach(t=>box.addEventListener(t,e=>e.stopPropagation()));
    box.querySelectorAll('input[data-f]').forEach(r=>r.addEventListener('input',()=>{
      const f=r.dataset.f, kk=HOLDLIST[holdIx]; TUNE[f][kk]=+r.value; tuneSave(); fightUi(); }));
  }
  for(const [f,,,,,dg] of SLIDERS){ const v=tuneOf(f,k);
    box.querySelector('input[data-f="'+f+'"]').value=v; box.querySelector('b[data-v="'+f+'"]').textContent=(+v).toFixed(dg); }
  box.querySelector('#drg3dAp').value=TUNE.approach[k]||'';
  const nm=x=>{ try{ return ENEMY_KINDS[x].name; }catch(e){ return x; } };
  const kinds=new Set(); for(const f in TUNE) for(const x in TUNE[f]) kinds.add(x);
  const rows=[...kinds].map(x=>nm(x)+'：'+SLIDERS.filter(([f])=>TUNE[f][x]!=null).map(([f,t,,,,dg])=>t.replace(' ×','')+' '+(+TUNE[f][x]).toFixed(dg)).concat(TUNE.approach[x]?[APPROACH.find(a=>a[0]===TUNE.approach[x])[1]]:[]).join('／'));
  box.querySelector('#drg3dSum').innerHTML=rows.length?('已調：<br>'+rows.join('<br>')):'';
  ensureTog(); setHidden(uiHidden);
}
function fightTick(dist){ const d=document.getElementById('drg3dDist'); if(d) d.textContent=dist!=null?('現在 '+Math.round(dist)):''; }
function engaged(dist){
  fightLast=Math.round(dist);
  /* 浮在畫面上方中央（面板收合時也看得到） */
  let h=document.getElementById('drg3dFlash');
  if(!h){ h=document.createElement('div'); h.id='drg3dFlash';
    h.style.cssText='position:fixed;top:calc(env(safe-area-inset-top) + 48px);left:50%;transform:translateX(-50%);z-index:99999;pointer-events:none;'+
      'font:700 15px sans-serif;color:#ffd27a;background:rgba(0,0,0,.55);border-radius:12px;padding:5px 12px;display:none';
    document.body.appendChild(h); }
  h.textContent='接戰！（觸發時距離 '+fightLast+'）'; h.style.display=''; clearTimeout(h._t); h._t=setTimeout(()=>{ h.style.display='none'; },2500);
  window.DRG3D.fightTimer=1500;
}
if(FIGHT){ load(HOLDLIST[0]); const go=()=>{ holdUi(); fightUi(); }; if(document.body) go(); else addEventListener('DOMContentLoaded',go); addEventListener('load',()=>setTimeout(go,500)); }
if(HOLD){ load(HOLDLIST[0]); if(document.body) holdUi(); else addEventListener('DOMContentLoaded',holdUi); addEventListener('load',()=>setTimeout(holdUi,500)); }   // load 之後再寫一次：ENEMY_KINDS 那時才有中文名
})();
