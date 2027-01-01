/* 立繪取景值（每張圖的 top/bot/fx）**只有一份**，就在 script/speakers.js 的 ART。
   教學的說明立繪與劇情的立繪是同一批圖，量出來的當然是同一組數字 ——
   ⚠ 不要在這裡再抄一份。這個專案被「同一組數字寫在兩個地方」咬過好幾次
     （speakers.js 與 flight 的 PORTRAIT 至今仍是「改一邊要改兩邊」，
      那是因為兩邊隔著資料夾邊界不好共用，不是因為抄一份比較好）。
   ⚠ speakers.js 不 import 任何東西，所以這條相依不會成環。 */
import { i18nT, trTree } from './i18n/scriptTr.js';   // 介面字譯文（ver -1909；中文時原樣回傳）
import { ART } from './script/speakers.js';
import { ENEMIES } from './script/enemies.js';   // 敵人卡抽成獨立檔（ver -794）
import { WEAPONS } from './script/weapons.js';   // 副武器卡抽成獨立檔（ver -1781）
import { SHOP_CARDS } from './script/shopcards.js';   // 商店卡抽成獨立檔（ver -1831，Excel：tools/shops_xlsx.py）

/* ══ 受擊特效 → 視覺＋音效（ver -800，Ray：「音效直接跟 hitFx 綁定，改 hitFx 就自動
   連到音效；特殊怪 fx 直接寫 centipi_bite 之類的專屬 type」）══
   敵人卡的 `hitFx:{ ult/delay/wrong:{ type:'…' } }` 只寫 type，這張表把 type 翻成：
     · `base` ＝視覺（enemy.showHitFx 的 switch 吃它：claw/blood/bite/bullet/slash/blunt）
     · `se`   ＝受擊音（combat 播它）
   —— 所以卡上**不再需要 `sound` 欄位**（鐵律 7：一個 type 一個音，不用兩處各寫）。
   ⚠ 通用 type（claw/slash/…）＝通用音；**特殊怪**自己的簽名音用**專屬 type 名**
     （serpent_bite＝羽蛇吼叫、centipi_claw＝蜈蚣叫聲、pirate_*＝空賊船三種艦砲…），
     視覺沿用某個 base，音效獨立——別人用不到，改一格連 fx 帶音一起換掉。 */
/* ══⚠⚠⚠ **受擊特效：一個名字就是一整個樣子**（ver -951，Ray：「受擊特效只要有
   slash, bite 這些單名指定就好，已經全默認 random 了根本不用再列 angle」）══
   敵人卡上那四格（延時／按錯／攻擊／大絕）現在只寫**一個名字**，
   `count`／`pos`／`scale`／`flash`／`angle` 全部住在這張表裡。
   ⚠ 為什麼搬過來：那些參數是「**這種特效**長什麼樣」，不是「這隻怪的性質」——
     散在六十張卡上，同一個 `claw` 就出現了 1/3/4 三種爪數，看卡看不出差別在哪（鐵律 1）。
   ⚠ 所以爪數不同的就**各給一個名字**（`claw1`／`claw`／`claw4`）：名字要能在
     Excel 的下拉選單裡讀得懂，那是 Ray 挑特效的唯一介面。
   ⚠ `angle` 一律 random，表上不再出現（`showHitFx` 的預設）。 */
/* 音效的播放調整（ver -2765，Ray：「se_enemy_warpmagig 心魘用這個 pitch 壓低一點帶點扭曲」）：
   鍵＝音效名，rate＝變調倍率（＜1 低）、drive＝失真強度（0＝不失真）。原檔不動，播放時才調（同 windupFit 那條原則）。
   ⚠ 目前只有受擊音（combat.playHitSe）會查這張表。 */
export const SE_PLAY = {
  se_enemy_warpmagig: { rate:0.8, drive:2.5 },   // 心魘
  se_enemy_snake:     { rate:1.25 },             // 羽蛇攻擊（ver -2767）
};
export const HITFX = {
  // ── 通用 ──
  claw1:  { base:'claw',   se:'em_slash', count:1 },   // 一道爪痕
  claw:   { base:'claw',   se:'em_slash', count:3 },   // 三爪（預設）
  claw4:  { base:'claw',   se:'em_slash', count:4 },   // 四爪（重擊）
  slash:  { base:'slash',  se:'em_slash'  },
  bite:   { base:'bite',   se:'em_slash'  },
  gk_coffin_fly: { base:'none', se:'se_gk_coffin_fly' },   // 守墓者・聖印失效 飛棺（12-05 Ray「不要有受擊特效」→「不要模糊 用畫面震動好了」）：不放受擊圖、只放飛棺音；震動走卡上的 hitShake:'heavy'
  dragon_rush: { base:'rush', se:'se_enemy_roardeer', wipe:true, ms:2520 },   /* ms＝模糊與速度線撐多久＝吼的長度（se_enemy_roardeer 2.52 秒，ffprobe） */   // 王座徘徊者追擊型 M＝吼（ver -3162，Ray：「M不是咬 是吼」「效果是模糊速度線 會把當前盤面清空」）：模糊＋放射速度線＋龍吼（同這隻出場的吼 se_enemy_roardeer），打中把當前盤面清空
  blood:  { base:'blood',  se:'em_smack'  },
  blunt:  { base:'blunt',  se:'em_smack'  },
  dragon_tail: { base:'blunt', se:'em_smack' },   // 王座徘徊者甩尾（ver -3168）：尾巴橫掃是鈍擊，不見爪痕 —— 衝擊環＋悶響
  censer_crash: { base:'blunt', se:'se_crash_rocks' },
  hound_maul:   { base:'claw', se:'em_slash', count:3, scale:1.35 },   // 餓獸撲咬（ver -2707，Ray：「爪痕跟爪擊音呢」：打擊格放三道爪痕＋揮砍音；起手吼 windupSe 照舊）。-2661 的「打擊格不另響」已推翻
  bell_claw:    { base:'claw', se:'em_slash', count:1 },   // 鐘殼蟲揮鉗（ver -2663，Ray：「slash 保留 跟隨動作三下」）：單爪痕＋揮砍音，跟著 strikes 三下各一次；嘶鳴另走 ENEMY_ATK 的 `windupSe`
  chain_maul:   { base:'claw', se:'em_slash', count:3, scale:1.35, flip:true, angle:-12 },   // 鎖鏈餓犬撲咬（ver -2668／-2669，Ray：「受擊特效用爪痕跟 slash」「爪痕大一點 要跟揮爪速度一樣」）：三道爪痕放大 1.35、由左往右 250ms 劃出（片子第 39→45 格那一揮）＋揮砍音；吼聲另由 ENEMY_ATK `windupSe` 從轉正那一格放
  stilt_claw:   { base:'claw', se:'em_slash', count:3, scale:1.3, flip:true, angle:12 },   // 高蹺細影斜劈（ver -2706，Ray：「音效用 slash 受擊用跟揮擊角度一樣的爪痕」）：片子是左上→右下的斜劈 ⇒ flip（左上→右下）再往下壓 12°
  ugsaint_claw: { base:'claw', se:'em_slash', gap:60, sets:[ { at:[0.40,0.38], w:0.62, angle:20, flip:true }, { at:[0.58,0.56], w:0.62, angle:20, flip:true } ] },   // 地下聖徒爪撲（ver -2845，敵人線 TO_CODE：右爪左上→右下斜劈到底）：照禍魘祭司那一組斜劈角度；ver -2848（Ray：「爪擊用多道爪」）：兩組三爪沿斜劈方向錯開 60ms 疊上＝六道（`count` 只分單爪／三爪圖，寫 4 沒有效果）
  ugsaint_punch: { base:'blast', se:'em_smack' },   // 地下聖徒拳頭（ver -2846，Ray：「拳頭受擊用 impact 效果 透明那個」＝迎面衝擊模糊）；音效先沿用鈍器的 em_smack
  candletower_claw: { base:'claw', se:'em_slash', count:3, scale:1.3, flip:true, angle:20 },   // 禍魘祭司爪擊（ver -2734，Ray：「角度爪痕跟爪擊音」）：片子是左上→右下的大斜劈 ⇒ flip 再往下壓 20°＋揮砍音
  crawler_hit:  { base:'claw', se:'em_slash', count:1, angle:16 },   // 爬行朝聖者（ver -2708，Ray：「單爪受擊特效 同角度」）：單爪痕＋揮砍音；片子那一揮是右上→左下、接近水平的弧 ⇒ 原圖（左下→右上約 26°）轉 16° 壓成約 10° 的斜線。原 -2671：鈍擊＋揮砍音
  beetle_claw:  { base:'claw', se:'em_slash', count:1, angle:26 },   // 石棺甲蟲（ver -2674，Ray：「固定橫痕 slash 在最大時出」）：單爪痕轉成水平（原圖那一道往右上斜 26°）＋揮砍音
  pilgrim_sonic:{ base:'sonic', se:'se_enemy_squeal_echo' },   // 朝聖者團塊聲波（ver -2676，Ray：「se_enemy_squeal 尾音迴音」）：聲波環＋數字淡出，配加了迴音尾的尖嘯
  wyrm_bite:    { base:'blunt', se:'se_enemy_bite' },   // 喪鐘蠕蟲鐘口咬下（ver -2677，Ray：「se_enemy_bite」）：音檔裁掉前段 0.48 秒空白，咬聲＝打擊格
  iron_smash:   { base:'dust', se:'se_crush_deepmetal' },
  reassembled_claw:{ base:'claw', se:'em_slash', count:3, sets:[ { at:[0.78,0.56], w:0.55, angle:-25, flip:true } ] },   // ver -2775（Ray：「是一排的那個 且要在伸手的那一側 角度也要對」）：三道一排、落在右下伸手那一側、沿主爪伸出方向（約往下 20 度）   // 心魘撲擊（A）：單爪，角度配合撲擊（ver -2773，Ray：「張三手是放光攻擊 單爪才是爪擊」）
  reassembled_wave:{ base:'wave', tone:'orange', at:[0.50,0.23], plunder:true, se:'se_enemy_warpmagig' },   // 心魘（ver -2759，Ray：「跟紫黑之翼一樣的光波…從心臟為中心發出 偏橘 效果是盤面剩餘數字隨機重組」；-2763 改成「隨機被抽掉一個」）
  colossus_smash:{ base:'dust', se:['se_rockimpact','se_crush_deepmetal'] },   // 崩岩巨像拳砸地（ver -2689，Ray：「擊點是拳頭落地那一瞬 地面揚塵 播 se_rockimpact 跟 se_crush_deepmetal」）：`se` 寫成陣列＝同一拍一起放   // 鐵衣苦修者錘砸（ver -2680／-2681，Ray：「擊中 heavymetal」「受擊效果是地面揚塵」）
  rib_fire:     { base:'none', se:'se_enemy_breathfire' },
  sickle_cross: { base:'claw', gap:1, screen:1, sets:[ { at:[0.42,0.40], w:0.8, angle:-35, one:1 }, { at:[0.53,0.52], w:0.8, angle:-35, one:1 }, { at:[0.47,0.40], w:0.8, angle:35, flip:true, one:1 }, { at:[0.58,0.52], w:0.8, angle:35, flip:true, one:1 } ] },   // 鐮臂掠飛者雙鐮劈下（12-14 A.L.「被攻擊時特效是兩道雙爪痕」「舊的受擊音效跟特效拿掉」）：左右各一組雙爪痕（兩道單爪平行）交叉，受擊音換 se_slash（刀刃）
  sting_bite:   { base:'bite' },   // 縫翅刃蟲尾針螫（12-14 A.L.「特效可以用齒痕」）：齒痕、不放受擊音（刺擊音掛在片子打到那一格）
  swarm_dash:   { base:'none' },   // 群飛蟲劃過撞到（12-14 A.L.「不要有齒痕受擊特效」「原本的受擊音效拿掉」）：不出痕、不放受擊音（劃過那一下的昆蟲衝刺音照放）
  gas_hit:      { base:'none' },   // 骨蕨懸刺者 A 毒氣打到（12-14）：不出爪痕（畫面已被毒霧罩住）；噴氣音暫用肋籠獸噴火，缺真正的毒氣嘶聲   // 肋籠獸噴火（ver -2686，Ray：「se_enemy_breathfire 音效用這個 不要其他受擊效果」）：不放受擊圖，畫面只有程式噴火
  /* 放光（ver -1351，王座徘徊者）。⚠ **刻意沒有 `se`**：那一支 6.7 秒、有頭有尾，
     由 `enemy.spawnHolyBurst` 用 `playCue` 的把手播（收得掉）—— 掛在這裡的話
     combat 會直接播到底，換敵／離場都停不下來（同 `HITFX.sakura` 的理由）。 */
  /* ⚠⚠⚠ **`cdSec` ＝放光的冷卻，而這裡只是「沒填時的保底」**（ver -1666 立；
     -1667 改由敵人卡決定，Ray：「怎麼沒 CD 啊」「**CD 沒有在 enemie.xls 嗎?**」）——
     它是這一隻的**主動攻擊特效**（`hitFx.assault`），而那隻龍每 3~5 秒攻擊一次
     ⇒ 沒有冷卻的話 2.9 秒的全螢幕白光幾乎連成一片，玩家什麼都看不到。
     ⚠⚠ **逐怪的值在敵人卡上**：`hitFxCd`（秒）＝ `enemies.xlsx` 的「受擊特效／CD秒」
       那一欄（ver -1667 新增），Ray 在 Excel 上直接調。**卡上有值就用卡上的**，
       這一格只在卡上留白時頂著 —— 留著它是因為漏填的下場不可以是「沒有冷卻」
       （鐵律 13：安全的那一側是預設）。
       ⚠ 所以這個 12 與 `bl_dragon_sky` 卡上的 12 是**兩件事**（保底／實際值），
         不是同一個數字寫兩次；改卡上那一格不必回來動這裡。
     ⚠ **冷卻中那一發照樣打中、照樣扣血**，只是改放三爪（見 `enemy.spawnHolyBurst`
       的回傳值與 `spawnFxNamed` 的退路）—— 打中卻什麼都不演比放光太多還糟。 */
  holyburst:{ base:'holyburst', cdSec:12 },
  /* 櫻花狂亂（ver -899，鹿主）：⚠⚠ **刻意沒有 `se`** —— 它的聲音是「跟花瓣一起播
     兩秒再淡出」的**演出**，長度只有 `enemy.spawnSakura` 知道（走 `SFX.playCue`
     的把手）。寫在這裡會被 combat 當一次性受擊音直接放到底，變成兩份聲音（鐵律 7）。 */
  sakura: { base:'sakura' },
  sonic:  { base:'sonic' },   // 聲波（ver -2652／-2655，enemy.sonicHit）：模糊聲波環＋盤面數字淡出淡回；從剛出手的那一隻身上擴出
  bullet:     { base:'bullet', se:'em_shot', count:1, pos:'random' },              // 彈孔
  bullet_big: { base:'bullet', se:'em_shot', count:1, pos:'random', scale:1.8 },
  hunter_shot: { base:'bullet', se:'em_revolver', count:1, pos:'random', scale:1.6 },   // 賞金獵人開槍（ver -2854，敵人線 TO_CODE：「受擊用槍擊那一套、左輪槍聲」）—— A／D／M 同一支開槍片，三格都用它  // 大彈孔
  nemo_dual: { base:'bullet', count:2, pos:'pair', scale:1.25 },   // 尼莫夢境戰雙槍齊射：左右各一個彈孔（12-21 A.L.「配兩個彈孔受擊」）；槍聲寫在動作片的 fx（隔 2 格＝83ms 兩聲，A.L.「兩聲極近的槍響」），這裡不再放一次
  nemo_rifle: { base:'bullet', count:1, pos:'random', scale:1.8 },   // 重裝尼莫 D 步槍腰射一發：一顆大彈孔（12-25 A.L.「D給一顆大彈孔 不要給兩顆小的」）；槍聲在動作片 fx 第 18 格，這裡不放
  phantom_beam: { base:'none' },   // 幻影光束打到：不出咬痕（現在沒有卡在用，A.L. 12-29 要留著）
  anya_flame: { base:'none' },   // 暴走安雅 A 炎彈／D 爆發／M 炎翼打到（12-29）：不出咬痕
  nemo_reload: { base:'none' },   // 聖徒尼莫換彈（M）：不出彈孔（12-28 A.L.「換彈時的白彈孔不用」）
  nemo_shot: { base:'bullet', se:'em_shot', count:1, pos:'random', scale:1.25 },   // 尼莫雙槍輪射的一發
  dagger: { base:'slash',  se:'em_dagger' },   // 匕首（貝琳妲語彙）：slash 視覺＋匕首音
  sorana_slash: { base:'slash', se:'em_dagger', deg:60 },   // 索菈娜撲斬（ver -2824，Ray：「A的刀痕要跟動畫一致」）：她從左上往右下斬，ef_slash 原圖約 -20°，轉 60° 落在約 40° 的右下斜
  sorana_knife: { base:'none' },          // 索菈娜飛刀（ver -2824，Ray：「飛刀不用刀痕受擊效果」）：畫面只有程式飛刀與命中閃光；音效同共鬥（ver -2825），由 enemy.spawnKnives 自己放
  /* 米夏的大絕（ver -1957，Ray：「像殘影一樣脈動彈出＋斬」）：`img` 那張攻擊圖疊三層殘影
     一拍一拍彈出，最後一斬（`enemy.spawnAfterimage`）。音效照 slash 那一支（斬的那一下）。 */
  misha_attack: { base:'afterimage', se:'em_slash', img:'misha_attack' },
  misha_stab:   { base:'bloodspray', se:'em_slash', at:[0.32,0.76], alt:'slash' },   // 米夏左右閃刺擊打中（12-17 A.L.「血珠飛濺用程式跑 參考mishasting」）：at＝血噴出的點（敵窗比例，刀身中段）
  misha_slash:  { base:'slash', se:'em_slash', alt:'misha_attack' },   // 米夏踏出劈落打中＝斬；alt：沒有攻擊片的立繪（NI）退回殘影彈出
  // ── 特殊怪的簽名（視覺沿用 base、音效專屬）──
  serpent_bite:      { base:'bite',   se:'se_enemy_snake' },   // 羽蛇：牙印＋蛇嘶（ver -2767，Ray：攻擊音改 enemy_snake、pitch 拉高 → SE_PLAY）
  centipi_claw:      { base:'claw',   se:'se_enemy_centipi' },   // 蜈蚣：爪痕＋叫聲
  witch_revolver:    { base:'bullet', se:'em_revolver',      count:1, pos:'random', scale:1.6 },  // 魔女大絕：彈痕＋左輪
  pirate_cannon:     { base:'bullet', se:'se_weapon_cannon', count:1, pos:'random', scale:2.4, flash:'red' },  // 空賊船大絕：艦砲＋畫面閃紅
  pirate_shipcannon: { base:'bullet', se:'se_ship_cannon',   count:1, pos:'random' },  // 空賊船延時：艦砲（另一支）
  pirate_sniper:     { base:'bullet', se:'se_sniper_falcon', count:1, pos:'random' },  // 空賊船按錯：狙擊
};

/* ============================================================================
 *  config.js — 遊戲內容資料層（唯一資料來源）
 *  ---------------------------------------------------------------------------
 *  自 reference/index.html 抽出的 GAME_CONFIG 與 ASSETS，逐字搬遷、行為等價。
 *  鐵律：所有內容數值集中在此，程式碼一律讀 config，不得寫死內容數值。
 *  ASSETS 路徑已指向專案內現有的 resources/ 目錄。
 * ========================================================================== */

/* 版本號：顯示於診斷 HUD（首頁連點團徽 5 下開啟），每次部署遞增尾碼——
 *  用來確認手機（尤其 iOS 主畫面 App 的頑固快取）實際跑到的是哪一版。
 *  ⚠⚠ **尾碼要跟 commit 訊息的 `ver -NNN` 一致，改程式就順手改這裡**
 *    （ver -626 修：-568 到 -625 這 57 版都沒動過它，Ray 看 HUD 一直是 568，
 *     以為是快取卡住 —— 版本號不動就等於沒有版本號）。
 *  ⚠ 它同時是**暖開機戳記的鑰匙**（main.js 的 `WARM_BOOT`）：版本一變，
 *    上一版的戳記就失效 → 下一次開機重跑完整讀取。那正是改版後該有的行為。 */
export const VERSION = 'ver 2027.01.02-4089';

/* ══ 空中怪 16 隻的戰鬥卡（ver -2268）══ 每一隻一張 `flight_<鍵>`（飛行頁 `battleIdFor` 的命名），
   內容同羽蛇那一場：船戰、艦載武器音、連射間隔 180ms。⚠ 這份鍵清單在三處：這裡／
   script/enemies.js 的卡／flight/index.html 的 `SKY_FLIGHT_KINDS`（非 module，import 不到）—— 改一邊要改另外兩邊。 */
const SKY_FLIGHT_KINDS = [
  'sky_twinwyvern',
  'sky_boneray',
  'sky_ribwhale',
  'sky_mawbat',
  'sky_eyemoth',
  'sky_eelswarm',
  'sky_gasjelly',
  'sky_armorcrab',
  'sky2_spine',
  'sky2_maskbanner',
  'sky2_ringchain',
  'sky2_mouthpillar',
  'sky2_facecrown',
  'sky2_eyeveil',
  'sky2_rift',
  'sky2_maw'];
const SHIP_WEAPON_SOUND = { '重機槍':'se_ship_heavygun',
                            '霰彈槍':{ key:'se_spiltcannon', once:'se_weapon_cannonshell' },
                            '萊福槍':{ key:'se_weapon_cannon', once:'se_weapon_cannonshell' } };

export const GAME_CONFIG = {

  /* ------------------------------------------------------------------ *
   *  一、武器（特武）— Counter 反擊時使用
   *  counterWin  = 反擊判定窗口大小（越大越好按，越小風險越高回報越大，範圍 0~1）
   *  hits        = 反擊打幾發
   *  dmgPerHit   = 每發傷害（反擊總傷＝hits×dmgPerHit；重機槍 48 為基準）
   *  vfx         = 傷害數字視覺：'burst'＝同區塊同時跳多個數字（散彈）、
   *                'single'＝單發較大紅字（狙擊）、留 null＝預設逐發跳
   *  ⚠⚠ ver -706：三帶的行為改由卡上的 `bands` 表決定（見 weaponBand）。
   *     以下 defenseDamageScale／noPerfectBand／perfectDmgPerHit 的說明是**歷史**，
   *     六張卡都已改寫，程式端也沒有人再讀它們。
   *  defenseDamageScale = Defense（格擋）段受傷倍率（相對大絕 ASSAULT_DAMAGE）：
   *                      0.5＝半傷（預設，重機槍等）、0.25＝四分之一傷（散彈的保命特性）、
   *                      0＝完全免傷。留 null 視為 0.5。
   *  noPerfectBand     = true → 取消 Perfect 免傷帶（橘圈被黃圈取代）：
   *                      只剩「防一半」或「反擊成功」（狙擊的高風險特性）
   *  image       = 武器 icon（可留 null，暫時不顯示）
   *  sound       = 反擊音效鑰匙（可留 null，用預設合成音）
   *  新增武器：複製一整段 {...}，改鑰匙名與數值即可。
   * ------------------------------------------------------------------ */
  //  ⚠ 武器鑰匙＝圖檔基底名（類型_武器名，同 resources/weapon/ 圖庫命名，統一代碼與檔名）。
  //  name＝選單全名；shortName＝首頁 loadout 鈕顯示的綽號（全名過長會爆版）。
  //  desc＝選單規格文案（\n 換行，.ws-desc 為 pre-line）；暴擊率＝tuning.counterCritRate（20%）。
  /* ══ 副武器（反擊武器）══
     ⚠ 欄位對照 Ray 的**武器卡**（ver -377 起）：
         分類 → `cat`（比較數值時用它找同類）
         ⚠ ver -706 起三帶一律寫 `bands`（見檔尾的 `weaponBand`），下面兩行是歷史。
         黃圈 → `defenseDamageScale`（1＝無減傷、0.5＝減傷 50%、0.25＝減傷 75%）
         橘圈 → `noPerfectBand:true`＝沒有完防帶；否則免傷，或 `perfectDmgPerHit`＝改打傷害
         紅圈 → `hits` × `dmgPerHit`
         爆擊率 → `critRate`（沒寫才回去用 tuning.counterCritRate）
         最大改裝等級 → `maxMod`（ver -714 起真的在用：每階 +20% 反擊傷害，
                                    加成率在 `tuning.weaponMod.perLv`）
         價格 → `price`（沒寫＝**買不到也賣不掉**）
     ⚠ `perfectDmgPerHit` 存的是**卡上的絕對值**（龍息橘圈 6 發 ×4），不是倍率 ——
       倍率由 `defense.js` 現算（`perfectDmgPerHit / dmgPerHit`）。卡上寫幾就存幾（鐵律 7）。
     ⚠ `owned:true` ＝ **開局就有**。其餘要在槍店買，持有量記在道具欄（id 就是這個鑰匙）。
     ⚠⚠ **`story` ＝ 本篇（劇情／城鎮）專用的數值覆寫**（ver -378，Ray 指定：
       「修改初始特殊武器數值，但是跟試玩版的『出陣』那個分開，試玩版的不要動」）。
       本體那一組是**試玩版**（首頁出陣、教學）在用的，一個字都不要動；
       本篇要調就只動 `story` 裡那幾欄。讀取一律走 `weaponOf(key, story?)`（鐵律 8：
       一個判斷一支函式）—— 不要在各處自己 `Object.assign` 一次。
     ⚠ `value` ＝ **市價**（卡上寫的那個數字），**不是** `price`：初始武器
       Ray 指定「不能賣」，而 `price` 一寫下去就會有賣價（見 inventory.sellPrice）。
       兩者分開之後，卡上的數字留著給改裝／日後的估價用，但賣不掉。 */
  weapons: WEAPONS,   // 副武器卡抽成獨立檔（ver -1781，見 script/weapons.js）
  /* ══⚠⚠ 戰鬥曲的預設（ver -658，Ray：「所有打靶遊戲都用這個音樂」）══════════
     卡上寫了 `bgm` 就用卡上那一首；沒寫就照這張表。
     `timeAttack` ＝**打靶場**（計時挑戰）—— 寫成**規則**不是逐張卡填：
     日後多一座城的靶場自動吃到，不必記得補一行（鐵律 1＋8）。
     ⚠ 決定只有 `main.js` 的 `battleBgmOf` 一支（門的 cue 與交棒兩處都問它）。 */
  /* `shipHarm`（ver -741，Ray：「船戰禍魘默認這一首 PerituneMaterial_EpicBattle_loop」）：
     卡上沒寫 `bgm`、而且是**船戰**、敵人卡 `kind:'harm'` → 用這一首。
     判定只有 main.battleBgmOf 一處。
     ⚠⚠ ver -1456：「是不是船戰」由 `卡上有 weaponSound` 改成 **`卡上的 ship`**
       —— 拿音效表當記號是第二份真相（鐵律 7，見 `modules/weapon.js` 那一段）。
       ⚠ 既有那三張船戰卡都已經補上 `ship:true`，行為不變。 */
  /* ⚠⚠ ver -1973（Ray：「空中戰未指定 bgm 一律預設 EpicBattle」）：`shipHarm`（只管船戰的禍魘）
       改成 `ship` ＝**空中戰／船戰沒指定曲子就一律這一首**，不分敵人種類、也蓋過搭檔專屬曲。 */
  battleBgm: { default:'bgm_battle', timeAttack:'bgm_hopstep', ship:'bgm_epicbattle',
               /* ver -837（-893 前用詞）（Ray：「索拉娜為夥伴時戰鬥音樂換成 Peritune_Whirlwind」）——
                  這一場的搭檔（卡上的 partner，否則整備頁選的人）在這張表裡就換曲；
                  卡上明寫的 bgm 仍最優先（main.battleBgmOf，鐵律 7）。 */
               /* ver -873（Ray 指定，混亂 session 遺失件補回）：安雅＝BattleField4。
                  12-18 A.L.「安雅為伙伴時的戰鬥 bgm」→ Puppeteer（BattleField4 留著鑰匙，沒人叫）。 */
               partner:{ sorana:'bgm_whirlwind', anya:'bgm_puppeteer',
                        cecilie:'bgm_retroroman' } },   // ver -2141（Ray：「賽西莉有固定 BGM」）：碎片 01 她那一場的曲子，搭檔是她就放這首

  /* ══⚠⚠⚠ **飛行畫面的曲子由旗決定**（ver -1433，Ray 兩條）══════════════════
     > 「上船追換 warhorn 是**進到飛行畫面以後**換」
     > 「空中戰以後飛行畫面 bgm 走 crisis **直到切換到探索地圖**」

     形狀同城的 `TOWNS[].bgmWhen`：**由上往下取第一個成立的**（`need` 立了、
     `until` 還沒立）。判定與播放只有 `main.js` 的 `flightBgmKey()`／`openFlight` 一處
     （鐵律 7/8）；查不到＝`null` ⇒ 照舊由飛行頁放它自己那一首 `bgm_flight`。

     ⚠⚠ **為什麼不寫在腳本那一拍上**：飛行頁是**另一個 document**、有自己的一套
       HTMLAudio —— 父頁要「繼續放著」得靠 `tivot_keepbgm_v1` 那支旗讓那一頁讓位
       （§6.10）。曲子因此是**進那一頁時**決定的狀態，不是某一句台詞的效果。
       `bgm:'warhorn'` 原本掛在「上船追！」那一句上 ＝ **還在古城裡就換了**，
       而 Ray 要的是「進到飛行畫面以後」。
     ⚠⚠⚠ **crisis 那一條 ver -1527 補上 `until`**（Ray：「飛行地圖也是，劇情 bgm
       在劇情結束後就要回到預設 bgm」）══
       · -1433 的理由是「『直到切換到探索地圖』是自然發生的 —— 降落進城時 `town`
         自己的 `bgm`／`bgmWhen` 會接手，不必再記一支旗」。
       · **那句話只算到「降落那一次」為止**：旗是永久的，所以**下一次起飛**
         （以及之後的每一次）`need` 照樣成立 ⇒ 整個遊戲後半段的飛行畫面
         **永遠**是 crisis，而畫面上沒有任何錯誤訊息。
       · ⇒ 這是鐵律 7 但書那條「過期的假設躺在註解裡，沒有人會回頭看它」的又一次：
         **「接手」與「結束」是兩件事** —— 城接手的是**那一格**的曲子，
         它管不到「我下次再飛上天要放什麼」。
       ⚠⚠ 終點取 `bl_night_done`（＝古城入口那一段演完、人被搬回東泊旅店）
         —— 那就是 Ray 原話裡的「切換到探索地圖」那一刻，**用旗把它寫下來**
         而不是靠「自然發生」。
       ⚠ **「沒有終點」的那一條一律是地雷**：這張表由上往下取第一個成立的，
         而旗只會越插越多 —— 加任何一列之前先回答「誰把它收掉？」（鐵律 9）。
     ⚠ crisis 要排在 warhorn **上面**：空中戰打完之後兩條的 `need` 都成立。 */
  flightBgmWhen: [
    { need:'bl_night_sky', until:'bl_night_done', bgm:'crisis' },
    { need:'bl_sky_hunt', until:'bl_night_sky',   bgm:'warhorn' },
  ],

  /* ══⚠⚠ 主武器：迦尼米德雙槍（ver -699，Ray 交卡）══════════════════════════
     Ray：「裝備欄加入雙槍　迦尼米德α「王之運」／迦尼米德β「運之王」。
           兩支算同一個武器，但是各有一個掛件槽，可以掛強化護符」
           「固定武器不可更換，但可以在槍店強化」

     ⚠⚠ **它不進 `weapons`**：那張表是**副武器**（可買可賣可換、有反擊數值
       `counterWin`/`hits`/`dmgPerHit`）。主武器是主角的**普攻**，數值住在
       `tuning`（`dmgBase`/`dmgPerCombo`），而且**不可更換** —— 混進那張表會
       立刻長出「賣掉主槍」「把主槍排進副武器順位」這種不該存在的操作。
     ⚠ 「兩支算同一個武器」：一張卡、一組數值，**只有掛件是逐支的**。
       所以 `barrels` 兩筆只帶名字與掛件槽，不帶任何戰鬥數值。
     ⚠ 強化走槍店（Ray 指定）：目前只有打靶獎品那一項（`tuning.gunTune`），
       改裝分頁的內容等 Ray 的卡 —— 不要先做一個半套的出來（同 loot.js 那一頁）。 */
  mainGun: {
    name:i18nT('迦尼米德'), image:'weapon_ganymede_ab', fixed:true,
    /* Ray 指定的字面（ver -700）：不寫「固定・不可更換」，寫**固有武裝**。 */
    tag:i18nT('固有武裝'),
    barrels:[
      /* `charm` ＝開局就掛在這一支上的掛飾（ver -2974，Ray：「開局掛件槽補上紅寶石耳墜」）。
         哪一支掛哪一個照資料上的線索：α「王之運」＝爆擊傷害（九星 Sadalmelik critDmg 0.20）↔ 右耳墜 critDmg 0.20；
         β「運之王」＝爆擊機率（Sadalsuud critRate 0.10）↔ 左耳墜 critRate 0.10。
         ⚠ 這也是「槍上原本就掛著的」那份名單：公會封印盒不開它們（loot.relicPool 由這裡推，鐵律 7）。 */
      { id:'alpha', name:i18nT('迦尼米德α「王之運」'), charm:'charm_C06' },
      { id:'beta',  name:i18nT('迦尼米德β「運之王」'), charm:'charm_C05' },
    ],
    /* 掛件槽收哪一類道具（鐵律 1：不在程式裡寫死類別字串）。 */
    charmCat:'charm',
  },

  /* ══⚠⚠ 主武器的九階強化（ver -707，Ray 交卡）══════════════════════════════
     > 「升級機制：**非線性**。等級編號僅為排列順序，不代表升級先後。升級看素材是否
     >   足夠，玩家自由選擇要升哪一項；部分關鍵素材由劇情控制產出。」
     > 「命名：水瓶座九顆星。強化武器＝逐顆點亮蕾娜的星座；武力巔峰（爆擊）以主角
     >   雙槍 Ganymede 命名。」

     ⚠⚠ **這一版取代 -700/-701 的線性 Lv1~9**：等級不再是一個數字，而是**九顆各自
       獨立的星**（`progress.gunStars` 存 id→已升幾次）。舊存檔的等級會遷移成
       「吞噬者」的次數 —— 那時的效果就是 +5% 普攻，語意完全對得上。
     ⚠⚠ **括號內的數值是內部參數，不顯示給玩家**（Ray 指定）：UI 只印星名、
       名稱與效果那一句。所以數值欄位與 `desc` 是分開的兩件事，不要把數字寫進 desc。
     ⚠ 效果的**累計**只有一個查詢點：`progress.bonus('<欄位名>')`（鐵律 7）——
       各模組一律問它，不要自己去翻 `gunStars`。
     ⚠ `repeat:true` ＝可多次升級（目前只有「吞噬者」，每次 +5% 普攻）。 */
  /* ⚠ ver -737（Ray）：王之運／運之王**拿掉「/ Ganymede α・β」字尾**（那兩個
     西文名是槍管的，已經印在主武器卡上）；疾走→疾行星、方舟→方舟星、
     交界點→界星、源泉→泉之星；**吞噬者移到最下面**（順序＝改裝頁的排列，
     效果查詢全走 id，搬動不影響任何計算）。 */
  gunStars: [
    { id:'sadalmelik', star:'Sadalmelik', name:i18nT('王之運'),
      desc:i18nT('增加爆擊傷害'),                 critDmg:0.20 },
    { id:'sadalsuud',  star:'Sadalsuud',  name:i18nT('運之王'),
      desc:i18nT('增加爆擊機率'),                 critRate:0.10 },
    { id:'skat',       star:'Skat',       name:i18nT('疾行星'),
      desc:i18nT('加速破防值累積，提升普攻壓制力'), energyMul:0.10,
      suppress:0.10 },   // ver -3041（Ray：「主槍走星」）：主槍壓制力 +10 個百分點（提案，待 Ray 定）
    { id:'sadaltager', star:'Sadaltager', name:i18nT('銀幣星'),
      desc:i18nT('增加戰鬥金錢掉落數額'),         moneyMul:0.20 },
    { id:'safina',     star:'Safina',     name:i18nT('方舟星'),
      desc:i18nT('無傷使敵 HP 歸零，可回復已使用的被動技') },   // ⚠ 無數值參數（Ray 註明）
    { id:'sadachbia',  star:'Sadachbia',  name:i18nT('幸運星'),
      desc:i18nT('增加戰鬥掉落物機率'),           lootMul:0.10 },
    { id:'ancha',      star:'Ancha',      name:i18nT('界星'),
      desc:i18nT('增加反擊後的普攻增益持續時間'), buffSec:3 },
    { id:'situla',     star:'Situla',     name:i18nT('泉之星'),
      desc:i18nT('聖徒化期間連續普攻 3 Combo，可微量增加聖徒化時間'),
      saintCombo:3, saintSec:1 },
    /* ⚠⚠ 吞噬者的第 1 級是**北方泊地槍匠**開的（打靶 30 秒內，腳本
       `gunStar:'albali'`）—— `storyFirst` ＝ 還沒點亮之前**素材升級不開放**
       （Ray ver -737：「北泊槍匠開啟至 LV.1 以後才走素材升級，每一次升級
       +5% 普攻」）。判定只在 `loot.modReady` 一處（鐵律 8）；鎖著時
       改裝頁印 `lockText` 不印素材。 */
    { id:'albali',     star:'Albali',     name:i18nT('吞噬者'),
      desc:i18nT('增加普攻攻擊力（可多次升級）'), dmgMul:0.05, repeat:true,
      storyFirst:true, lockText:i18nT('尚未開啟——聽說北方泊地的槍匠有辦法') },
  ],
  /* ══ 每一顆星要交什麼（ver -707；-701 的按等級配方已改成按星）══════════════
     鑰匙＝星的 id。⚠⚠⚠ **下面的素材與價格仍是我擬的草案**，等 Ray 的卡覆蓋 ——
     他給的是九顆星的**效果**，沒給配方。排法照原本的三階：靠前的收低階素材、
     靠後的收高階，「吞噬者」可多次所以每次同價。
     ⚠ 「部分關鍵素材由劇情控制產出」（Ray）—— 那幾樣等劇情給了再填進來。 */
  gunUpgrade: {
    recipes: {
      sadalmelik:{ money:200,  items:{ scrap_iron:4,     brass_casing:4 } },
      sadalsuud: { money:400,  items:{ scrap_iron:6,     brass_casing:6,   chitin_shell:3 } },
      skat:      { money:700,  items:{ chitin_shell:6,   venom_claw:4 } },
      sadaltager:{ money:1000, items:{ venom_claw:6,     azure_scale:5 } },
      safina:    { money:1400, items:{ azure_scale:8,    azure_feather:6 } },
      albali:    { money:600,  items:{ scrap_iron:5,     brass_casing:5,   chitin_shell:2 } },
      sadachbia: { money:2000, items:{ azure_feather:8,  chitin_wing:5,    saint_claw_low:3 } },
      ancha:     { money:2800, items:{ chitin_wing:8,    venom_fang:6,     saint_claw_low:5 } },
      situla:    { money:4000, items:{ venom_fang:10,    saint_claw_low:8 } },
    },
  },

  /* ⚠⚠⚠ **大小寫要與上面 `weapons` 的鑰匙一字不差**（ver -1695 修）：
     `d556b53d`（-1554「檔名全面小寫化」）把這一格也小寫成 `mg_squall` ——
     **但它不是檔名，是 `config.weapons` 的鑰匙**，而那張表的鑰匙還是 `MG_Squall`。
     ⇒ `weaponOf()` 查不到 → `weapon.weaponCounter()` **第一行就 return** ⇒
       **反擊整個不開火**：沒有傷害、沒有音、沒有彈殼、沒有槍火、連帳都不記
       （`counterFired` 停在 0）—— **而且畫面上沒有任何錯誤訊息**，
       看起來只是「這一發沒打中」。實測：挑戰場預設裝備打一次反擊，敵血 0 變化。
     ⚠ 只有「玩家自己挑過武器」的人不受影響（`weapon.js` 選槍那兩處寫的是真鑰匙）；
       沒挑過的、教學（`tutLoadout` 直接讀這一格）一律中招。
     ⚠ 自檢：這一格、`defaultPartner`、`defaultInspector` 都是**鑰匙不是檔名**，
       改大小寫之前先 `grep` 它指向的那張表。（另外兩格對得上，只有這一格壞掉。） */
  defaultWeapon: 'MG_Squall',   // 開局預設武器（填上面的鑰匙名）
  /* 副武器類別 → 切換鈕的徽章（ver -549，Ray 交圖：連射=Switch_MG、
     散射=Switch_Split、高爆=Switch_Hyper）。值＝ASSETS 鑰匙，weapon.js 的
     renderSwitch 直接 asset() 取圖（-481 的手繪 SVG 圖示已退場）。
     加新類別補一行（鐵律 1）。 */
  weaponCatIcons: { '重機槍':'switch_mg', '霰彈槍':'switch_split', '萊福槍':'switch_hyper' },
  /* 副武器類別 → 紅點的**觸碰範圍**規則（ver -552，Ray 指定）：
       visual      觸碰＝視覺圈當下大小（高爆：有效觸點與實際圈一致）
       orangeOnRed 平時同視覺；**只剩紅圈時**觸碰擴到橘圈的最大範圍（連射）
       yellowMax   不論圈縮到多小，觸碰永遠是黃圈最大範圍（散射）
     實作只有 defense.js 的 hitDia() 一處（鐵律 8）。 */
  weaponCatHitZone: { '重機槍':'orangeOnRed', '霰彈槍':'yellowMax', '萊福槍':'visual' },
  /* 副武器類別 → **散射範圍**（ver -1700，Ray：「霰彈類武器範圍內的攻擊圈可以同時反擊」）：
     點掉一顆圈時，中心距在「黃圈最大直徑 × 這個倍數」之內的其他圈**一起判定**
     （各自照自己縮到哪一帶分色、各自開火）。沒寫＝只打點到的那一顆。
     實作只有 defense.js 的 resolveThreat 一處（鐵律 8）。 */
  weaponCatSpread: { '霰彈槍':1.5 },

  /* ------------------------------------------------------------------ *
   *  二、搭檔（修女 Partner）— 改變戰鬥規則的角色
   *  image  = 立繪鑰匙
   *  cutin  = 聖徒化 cut-in 大圖鑰匙
   *  voice  = 語音鑰匙（可 null）
   *  perk   = 被動效果說明（目前僅記錄，效果之後接）
   *  新增搭檔：複製一段，改鑰匙名與圖音即可。
   * ------------------------------------------------------------------ */
  partners: {
    /* 蕾妮（renee，挑戰搭檔）的卡已撤（ver -3133，挑戰回收）。 */
    /* ── 諾薇兒（ver -422，Ray：「延用蕾妮的能力，CI 之後再補」）───────────
       ⚠⚠ **能力鑰匙沿用蕾妮的**（`deathGuard` / `lifeReturn`）—— 那兩支的實作在
         `modules/partner.js` 與 `modules/saint.js`，`key` 是程式認的字串。
         給新鑰匙等於要新寫一支技能，不是改資料（Ray 指定先延用）。
       ⚠ `cutin` / `voice` 也**暫時借蕾妮的**（Ray：「CI 之後再補」）——
         換成她自己的圖時，改這裡三個欄位就好，程式不必動。
       ⚠ 本篇的整備頁**只列她一個**（見 modules/gear.js 的 `partnerKeys`）；
         試玩版的選人畫面照舊列全部。 */
    nouvelle: {
      /* 升級語音（ver -1022，Ray：「升級要播 se 跟 vo，後補」）——
         可寫陣列＝輪播（走 `SFX.pickRot`）；null ＝不出聲。 */
      /* ══ 「這一局沒招了」的臉（ver -1047，Ray：「三人如果處於熔斷、無飛刀狀態
         分別用的圖是 Anya_SI_Desperate／Sorana_SI_panic／Nouvelle_SI_Desperate」）══
         破防計量表中央的頭像，在**變身的槽已經用掉**時換成這一張（`ART` 的差分鍵）。
         ⚠ 三種變身各有自己的槽（`state.installUsed`，2027-01-01 起），這裡看的是她自己那一格 ——
           聖徒化／夢魘化／共鬥發動即鎖，所以「用掉了」對三個人是同一件事。
         ⚠ 沒寫＝一直用基本立繪（蕾妮／馬季諾就是這樣）。 */
      faceSpent:'desperate',
      levelUpVoice:'vo_nouvelle_lvup',
      cheerVoice:['vo_nouvelle_cheer1','vo_nouvelle_cheer2','vo_nouvelle_cheer3','vo_nouvelle_cheer4','vo_nouvelle_cheer5','vo_nouvelle_cheer6','vo_nouvelle_cheerB1','vo_nouvelle_cheerB2','vo_nouvelle_cheerB3','vo_nouvelle_cheerB4','vo_nouvelle_cheerB5','vo_nouvelle_cheerB6'],   // 讚聲（ver -3055，PERFECT CRITICAL／五連 MB 時輪播；Ray 11-26 審稿）
      name:i18nT('諾薇兒'),
      image:'partner_nouvelle',
      /* 整備頁伙伴卡的「變身」欄（ver -841，Ray：「伙伴卡也要記載聖徒化 夢魘化
         共鬥的效果」）—— 純顯示文案（gear.js 讀），機制本體在 saint.js。 */
      /* ══⚠⚠⚠ **ver -984：說明整組換掉**（Ray 交稿：「技能說明太囉唆了，改成這樣」）══
         格式固定兩段：**發動方式**一行，然後一段白話。
         ⚠⚠ **這是技能的初始值，點星之後不改**（Ray：「後面點星以後不需更改，
           頁面放最基本的說明即可」）—— 所以這幾段字**不要**跟著九星去補條件，
           星的效果各自寫在 `girls.levels` 的 `desc` 上（技能表視窗才看得到）。
         ⚠ 換行用 `<br>`：整備頁是 innerHTML 塞進去的（`gear.js` 的 `.gs-perk`）。 */
      install:{ name:i18nT('聖徒化'), en:'SAINT INSTALL',
        desc:i18nT('發動方式：戰鬥畫面右滑<br>')
            +i18nT('強行灌注聖徒之力的爆發模式。期間 HP 快速回復至全滿後結束聖徒化。')
            +i18nT('HP 越低，持續時間越長。受敵攻擊僅會縮短時間，不會受到傷害，連擊疊傷無上限。')
            +i18nT('期間爆擊率提升 30%。'),
        /* 期間普攻爆擊率加成（ver -2019，Ray：「諾聖徒化期間 爆擊率+30%」）：**加法**，加在
           `combat.critRateAt` 那一處（鐵律 7）。寫在卡上＝只有她的聖徒化吃得到（挑戰那一套沒寫＝0）。 */
        critRate:0.30 },
      /* 取景：她的立繪是全身直幅（1024×1536），蕾妮那張是膝上構圖 ——
         同樣的框要放到「頭大小相當」，得往下推並放大。⚠ 這是估的，Ray 換圖時要重量。 */
      siFit:{ zoom:1.6, top:0.01 },
      cutin:'cutin_saint',
      voice:null,
      /* 選人確認的語音（ver -743，Ray：「諾薇兒播主動技語音」＝生命歸還）。 */
      selectVoice:'vo_nou_return',
      perk:i18nT('即死防禦（被動）＋生命歸還（主動）'),
      /* ⚠⚠ ver -740（Ray）：即死防禦加**十秒免傷**、期間普攻每次回血 2%
         （「免傷仍算受擊，只是不扣血」—— 實作見 combat.enemyAttack 的扣血行）。
         `immuneSeconds`／`immuneHealPct` 是**這張卡**的：蕾妮的即死防禦沒寫
         ＝沒有這扇窗（挑戰那一套不動，ver -694）。 */
      /* ⚠⚠⚠ **ver -971：`oncePerBattle` 回到原義＝一局一次**（Ray：「兩條都收」）。
         ver -888~-970 是「每換一隻怪 reload」（＝一場一次），那條現在是
         Lv7「蟹生星」的獎勵（`guardPerEnemy`）—— 守門在 `partner.onEnemySet`。
         ⚠ **試玩版不動**：蕾妮／馬季諾不在 `girls.who` 裡，那道守門不咬他們，
           他們照舊每場 reload（同「本篇與試玩版是兩套數值」，§6.5.3）。 */
      /* ⚠⚠ **ver -984：名字改成「獄門天鎖」**（Ray 交稿）。`key` 仍是 `deathGuard`
         —— 那是機制的識別碼，改它會牽動一整串判定（`pas.key==='deathGuard'`）。
         ⚠ 它在**戰鬥中**印出來的字走 i18n（`L.cutins.deathGuard`／`L.battle.deathGuard`），
           不是這裡的 `name` —— 兩邊都改了才不會一邊「獄門天鎖」一邊「即死防禦」。
           英文副標維持 `Death Guard`（[EN-STYLE] 不譯；Ray 沒給新的英文名）。 */
      passive:{ key:'deathGuard', name:i18nT('獄門天鎖'), en:'Hellgate Seal', oncePerBattle:true,
                /* 她自己的 CI（ver -499，Ray 交件 CI_Nouvelle_Deathguard）——
                   之前借蕾妮的 `cutin_guard`；蕾妮那張是試玩版的，不動。 */
                cutin:'cutin_nouvelle_guard', voice:'vo_nou_guard',   // ver -711：她自己的語音（原本借蕾妮的）
                /* ══⚠⚠⚠ **ver -986：基礎不再回血**（Ray 選 (C)：「那些其實不該在
                   基礎技能裡，要移到星上」）══ `immuneHealPct` 由 0.02 **移到
                   Lv4「堅殼星」**（那顆星原本寫「提升為 5%」，現在是「獲得 5%」——
                   Ray 交卡時的原話就是「即死防禦發動後 10 秒吸血 Buff」＝**給**不是**升**）。
                   ⚠ 欄位留著寫 0 不刪：它是「這張卡的免傷窗回不回血」那個旋鈕，
                     蕾妮的卡沒寫＝沒有這扇窗（試玩版不動）。
                   ⚠ 讀值走 `partner.guardHealPct`：那一支現在是 **卡上的值 ＋ 星**。 */
                immuneSeconds:10, immuneHealPct:0,
                desc:i18nT('發動方式：戰鬥中受到致死攻擊時保留 1 HP，並獲得 10 秒免傷。') },
      /* ⚠⚠⚠ **ver -964（Ray 改定）：不再回滿，改成「保留現血量 ＋ 10 秒吸血」**
           > 「主動技中止聖徒化，**保留現血量**並發動 10 秒吸血 buff，
           >   **一發回復玩家最大血量 5%**」
         ⚠ 所以 -740 那條「發動一律回滿」**已推翻**（留著當紀錄）：現在中止那一刻
           倒數槽推到哪裡就剩多少，回血全部靠自己打回來 —— 打得準才活得下去。
         ⚠ `lifestealSeconds`／`lifestealPct` 是**這張卡**的（鐵律 1）；
           窗口在 cut-in 撤下才起算，實作見 `partner.js` 的 `vampUntil`。
         ⚠ **實際射出去的每一發都回血**（ver -965，Ray：「放寬吧，強化諾的奶媽感」）
           —— 普攻／雙槍破防／overkill 追打都算，實作只有 `combat.shotHeal()` 一支。
           ⚠ 聖徒化／惡夢化期間走不到（那兩條血條是槽，回血＝推向 OBE／延長惡夢化）。
         ⚠ ver -740（已推翻）：發動一律回滿（不再看當前血量）。
         ⚠⚠ **`context` 是 `'saint'`，不要再改**（ver -889，Ray：「只有聖徒化期間
           才能發動是正確的，放回去」）—— -888 誤讀「不囉唆」把這道門拆成 `'any'`，
           當天就被推翻。Ray 那句指的是**回滿**那一半，不是發動條件。
           ⚠ 這已經是第二次被推翻（-740 同日也撤過一次「隨時可發＋免傷」）。 */
      /* ══⚠⚠ **ver -971（Ray 的九星卡抬頭）：同一扇窗多一件事 —— 連擊延續** ══
           > 「主動技：中止聖徒化，保留現血量，發動後 10 秒吸血 buff，
           >   **並連續聖徒化 combo 增益 10 秒**，一發回最大血量 5%」
         `comboKeepSeconds` ＝那扇窗開著時，普攻（與 overkill 追打）照樣吃
         **聖徒化的連擊疊傷**（`tuning.saintComboStep`）—— 中止之後火力不會斷崖。
         ⚠⚠ **它與 `lifestealSeconds` 是同一扇窗**（`partner.js` 的 `vampUntil`，
           鐵律 7）：Ray 的卡上兩者永遠同一個數字，兩個計時器必然走鐘。
           所以引路星（Lv5）的 `lifeReturnSec:5` 一次把兩者都推到 15 秒。
         ⚠ **雙槍破防（BR）不吃**：那一支本來就不吃暴擊與 atkBuff（降攻安全牌）。 */
      /* ⚠⚠ **ver -984：名字改成「魂之歸所」**（Ray 交稿）。`key` 仍是 `lifeReturn`。
         ⚠ 這個 `name` **戰鬥中也會印**（`partner.js` 的 cut-in 標題與浮字都讀它），
           所以改這裡就等於改了畫面上那一行；浮字另有一份在 i18n（`L.battle.lifeReturn`），
           兩邊都改了。 */
      /* ⚠⚠ **CI 是她自己那一張**（ver -1035，Ray：「魂之歸所的 ci 錯了，應該是
         CI_Nouvelle_Lifereturn」）—— 卡上原本寫 `cutin_return`＝**蕾妮**那張
         （試玩版的圖）。聖徒化期間發動那一條看不出來，因為 saint 的結局 cut-in
         另外做了 `storyMode()` 分流；但 ver -1014 起這一招**一般盤面也發得動**，
         那一條走的是 partner 的 `act.cutin` ＝ 卡上這一格，於是本篇演出裡
         出現了蕾妮（同 -454「本篇的搭檔是諾薇兒，演出裡出現蕾妮是錯的人」）。
         ⚠ 蕾妮自己那張卡（`partners.renee`）不動 —— 試玩版照舊。 */
      active:{ key:'lifeReturn', name:i18nT('魂之歸所'), en:'Soul Return', context:'any',
               /* ⚠⚠⚠ **ver -1463 補上**（Ray：「魂之歸所不知為何可以無限使用，沒關好？」）
                  —— 這一格以前**漏寫**，而 `partner.tryActive` 的守門是
                  `if(act.oncePerBattle && …)` ⇒ 條件永遠 false ⇒ **守門等於不存在**。
                  ⚠ 那一支同版把**預設翻成安全的那一側**（不寫＝一局一次），
                    所以這一行是「明寫」不是「必要」—— 但明寫比較讀得出意圖。
                  ⚠ 單位是**局**不是場（§0.5）：連戰整段共用一個槽。
                  ⚠ 「彈雨傾洩回復使用次數」那顆星（`roarReloadActive`）靠的正是它
                    （`partner.js` 把 `partnerActiveUsed` 設回 false）—— 沒有次數上限，
                    那顆星就沒有意義。 */
               oncePerBattle:true,
               cutin:'cutin_return_nouvelle', voice:'vo_nou_return',   // ver -711：她自己的語音
               /* ══⚠⚠⚠ **ver -986：基礎不再吸血**（Ray 選 (C)）══ 吸血整組移到
                  Lv5「引路星」（`lifeReturnPct` ＋ `lifeReturnSec`）—— 那顆星 Ray 交卡時
                  寫的就是「發動後 15 秒吸血 buff…一發回最大血量 5%」＝**給**不是**升**。
                  ⚠⚠ **連擊延續留在基礎**（Ray：「主動技延續聖徒化連擊增傷 10 秒，
                    這個是要加在文案的」）—— 所以那扇窗**基礎就要開 10 秒**，
                    只是期間不回血。窗長改由 `max(吸血秒, 連擊秒) ＋ 星` 算
                    （見 `partner.js` 的 lifeReturn handler）。 */
               /* ══⚠⚠⚠ **ver -988（Ray 定稿）：基礎只剩「中止 ＋ 保留 HP」** ══
                  · 吸血 -986 移到星，**-988 起連星上也沒有**（定稿把「一發回最大體力 5%」
                    整句拿掉了）—— 回血現在**只存在於獄門天鎖那扇窗**（Lv4 堅殼星）。
                  · 連擊延續 -986 還在基礎，**-988 移到 Lv5「引路星」**。
                  ⚠ 兩個秒數都歸 0 ＝**基礎不開那扇窗**；引路星的 `lifeReturnSec:15`
                    是**絕對值**，窗長＝`max(卡上兩個秒數) ＋ 星`。 */
               lifestealSeconds:0, lifestealPct:0,            // ver -986/-988：那一扇（秒數制）窗不吸血
               comboKeepSeconds:0,                            // ver -988：連擊延續曾在引路星（-1014 起無人給）
               /* ══⚠⚠⚠ **ver -1014（Ray 交卡）：一般時間也發得動，而且會回血** ══
                  > 「一般時間發動：至本盤清盤為止，每次射擊回復最大體力 5%。
                  >   聖徒化期間發動，強制中止爆發時間，保留已回復之 HP。」
                  · `context:'any'` ＝兩個手勢入口都吃（main.js 的兩層上滑早就分開了，
                    `tryActive('board')` / `tryActive('saint')`），**聖徒化那半一個字沒動**。
                  · `boardHealPct` ＝一般時間那扇窗每一發回多少（＝文案上的 5%）。
                  ⚠⚠ 這**不是**把 -889 那條推翻回去：-888 想做的是「隨時可發＝隨時中止
                    聖徒化」，被 Ray 撤回過兩次。這一版是**兩個情境兩種效果**。
                  ⚠ 窗以**盤**為單位不算秒（Ray：「清盤就結束」）——份量因此由盤面大小
                    決定（9 格最多 45%、16 格 80%），而玩家可以自己挑「開盤時發動」，
                    那是技術表現不是讀秒。實作見 `partner.vampBoardPct`。 */
               boardHealPct:0.05,
               desc:i18nT('發動方式：戰鬥畫面上滑。<br>')
                   +i18nT('一般時間發動：至本盤清盤為止，每次射擊回復最大體力 5%。<br>')
                   +i18nT('聖徒化期間發動：強制中止爆發時間，保留已回復之 HP。') },
      /* ══ 點錯的兩層聲音（ver -1015，Ray 交檔）══
         · `missVoice` ＝**只要點錯就出**的失誤語音（三支輪播，走 `SFX.pickRot`）。
         · `missBlockSe` ＝那一下**被擋下來**時**同時**再疊一聲：
           「無敵期間點錯」與「容錯吃掉」兩種都算（Ray 指定）。
         ⚠ 兩者是**同時**不是二選一：語音是她的反應，SE 是「這一下沒落在你身上」。
         ⚠ 沒填就安靜 —— 別的搭檔（蕾妮／馬季諾）卡上沒有這兩格，行為一個字不變。 */
      missVoice:['vo_nouvellemiss1','vo_nouvellemiss2','vo_nouvellemiss3'],
      missBlockSe:'se_windblock',
      /* ══ 無傷擊殺一場 → reload 聖徒化（ver -892 定為兩場，**ver -903 Ray 改成一場**：
         「諾薇兒改無傷一場就恢復聖徒化」）══
         ⚠ 「無傷」是**逐場（逐隻怪）**算的（`state.enemyHitsTaken`，同九星「方舟」
           的定義，ver -708）—— 以整局算的話，同一局中途挨過一次就永遠回不來。
           （ver -893 用詞：局＝結算、場＝一隻怪）
         ⚠ 與九星「方舟」仍是兩件事（雖然條件現在一樣是「一場無傷」）：
           那顆星回復的是**已用掉的被動**，這一條回復的是**聖徒化的槽**
           （`saintUsedThisBattle`）。兩者可以同時發生。
         ⚠ `flawless` 這個欄位留著寫 1 不刪 —— 它是「連續幾場」這個**規則的旋鈕**，
           -892 是 2、-903 是 1，日後要調只動這個數字（鐵律 1）。
         ⚠ 專屬 CI 已交件（ver -894，Ray：「reload CI 為 CI_Nouvelle_saintreload」）
           —— -893 借被動那張的過渡期結束。
         ⚠ 插入的時機是**那一隻無傷打完最後一格那一刻**（Ray）—— 走
           `combat.finishEnemyOrAdvance` 那個匯流點（自然清盤／按錯／逾時／聖徒化
           擊殺四條路都經過它），也就是 partner.onEnemyCleared。
         實作只有那一支（鐵律 8）。 */
      /* ⚠⚠⚠ **ver -971：這一條改成 Lv3「探覓星」的獎勵**（Ray：「兩條都收」）——
         `needStar` ＝要有那顆星才生效（`progress.girlHas` 那個唯一查詢點）。
         -903~-970 它是預設就有的，現在 Lv1~2 沒有。⚠ 欄位寫在**卡上**不寫死在
         `partner.js`（鐵律 1）：日後別的搭檔要有自己的回填條件，加一格就好。 */
      installReload:{ flawless:1, name:i18nT('聖徒再臨'), en:'SAINT RELOAD',
                      needStar:'saintReload',         // ver -971：諾薇兒 Lv3（探覓星）
                      /* ver -2960（Ray：「先把聖徒化reload的cut in跟音效拿掉」）：明寫 null ＝不演 CI、不放語音
                         （不寫的話 partner.js 會退回借被動那張 CI）。素材沒回收：要恢復就改回
                         cutin:'cutin_saintreload'／voice:'vo_nou_saintreload'。字（聖徒再臨）照跳。 */
                      cutin:null, voice:null },
    },
    /* ══ 安雅（ver -671，Ray：「從玩家跟安雅一起出旅店後，夥伴就從諾薇兒
       換成安雅了」）══
       ⚠⚠ **她沒有即死防禦**（ver -672，Ray：「諾薇兒現在不是夥伴，所以不會有
         即死防禦」）—— `passive`／`active` 都不寫。那不是漏寫：即死防禦是
         **諾薇兒**的技，換人就沒有了。
       ⚠ 她的能力是**惡夢化**（`saint.activateNightmare`），走的是它自己那一套
         （右滑發動、上滑自爆），不經過搭檔的被動／主動系統。
       ⚠ `siFit` 是估的（同諾薇兒那一張的作法）—— 換成她自己的選人立繪時要重量。 */
    anya: {
      /* 升級語音（ver -1022，Ray：「升級要播 se 跟 vo，後補」）——
         可寫陣列＝輪播（走 `SFX.pickRot`）；null ＝不出聲。 */
      /* ══ 「這一局沒招了」的臉（ver -1047，Ray：「三人如果處於熔斷、無飛刀狀態
         分別用的圖是 Anya_SI_Desperate／Sorana_SI_panic／Nouvelle_SI_Desperate」）══
         破防計量表中央的頭像，在**變身的槽已經用掉**時換成這一張（`ART` 的差分鍵）。
         ⚠ 三種變身各有自己的槽（`state.installUsed`，2027-01-01 起），這裡看的是她自己那一格 ——
           聖徒化／夢魘化／共鬥發動即鎖，所以「用掉了」對三個人是同一件事。
         ⚠ 沒寫＝一直用基本立繪（蕾妮／馬季諾就是這樣）。 */
      takenVoice:'vo_anya_taken',   // 墓穴突襲時限到被帶走那一刻（12-07 Ray）
      faceSpent:'desperate',
      /* 失誤語音（12-03，Ray：「itai5 machigai2 miss4 yudan1 aseri3 就這五個輪就好 有些問音不夠」）：
         ElevenLabs Suzu／v4 五句（いたい？／まちがい？／ミス？／油断？／あせり？），每句只留問句語調夠的那一支。
         五支洗牌輪播（`SFX.pickShuffle`，12-04：不照固定順序、一輪不重複）。其餘 16 支 12-04 收進回收區（Ray 指定）。 */
      missVoice:['vo_anya_miss_itai5','vo_anya_miss_machigai2','vo_anya_miss_miss4','vo_anya_miss_yudan1','vo_anya_miss_aseri3'],
      levelUpVoice:'vo_anya_lvup',
      cheerVoice:['vo_anya_cheer2','vo_anya_cheer2b','vo_anya_cheer3','vo_anya_cheer4','vo_anya_cheer4b','vo_anya_cheer5','vo_anya_cheer6','vo_anya_cheer6b','vo_anya_cheerB2','vo_anya_cheerB2b','vo_anya_cheerB3','vo_anya_cheerB4','vo_anya_cheerB4b','vo_anya_cheerB5','vo_anya_cheerB6','vo_anya_cheerB6b'],   // 讚聲（ver -3055）；第 1 句驚呼 -3058 拿掉（Ray：「像在喘氣」）；原檔連唸兩次的 -3059 切成兩支都進輪播（b＝第二次）；-3060 起 B 版也進（cheerB<n>，Ray：「ＡＢ版全進輪播」）
      install:{ name:i18nT('夢魘化'), en:'NIGHTMARE INSTALL',
        /* ⚠ ver -967：「體力灌滿後」→「由**當下的體力**」（不再灌滿）。
           ⚠ ver -974：**滿血 13 秒**（長度由血量決定，不再是一律 15 秒）、
             期間反擊命中 100%、清空 16 格＝**回到發動時的體力**（不是全回復）。 */
        /* ⚠⚠ **ver -994：文案由 Ray 定稿**，排版比照諾薇兒（「發動方式」一行 ＋ 一段白話）。
           ⚠ 定稿**不再提「每場一次」「命中 100%」「清空 16 格＝MB」** —— 三件事機制照舊
             （Ray 確認「命中 100% 兩邊都保留」），只是不寫進這一段。 */
        desc:i18nT('發動方式：戰鬥畫面右滑<br>')
            +i18nT('強行灌注惡夢之力的爆發模式。期間 HP 快速削減至 1 後結束夢魘化。')
            +i18nT('HP 越高，持續時間越長。受敵攻擊僅會縮短時間，不會受到傷害，連擊疊傷無上限。') },
      name:i18nT('安雅'),
      image:'partner_anya',
      siFit:{ zoom:1.6, top:0.01 },
      cutin:'ci_anya_ni',
      voice:null,
      /* 選人確認的語音（ver -743，Ray：「安雅播被動技語音」＝明晰之夢）。 */
      selectVoice:'vo_anya_lucid',   // 選人確認音（ver -837：明晰之夢語音收成單支）
      perk:i18nT('夢中夢（被動）＋清醒夢（主動）＋惡夢化・夢境粉碎（劇情）'),   // ver -2087 改名（Ray）
      /* ══ 被動：明晰之夢（Lucid Dream；中文名 ver -682 由 Ray 定）══
         ⚠⚠ **觸發條件 ver -693 改了**（Ray：「娜塔莉戰如果先觸發 lucid dream 再進入
           NI 劇情會卡住，或者同時，所以我決定改 luciddream 的發動條件為觸發單怪
           觸發第一次反擊成功時發動，不算場，每隻怪都可以觸發一次，
           觸發期間 5 秒普攻 2 倍」）：
             舊（-681）：HP ≤30% 發動 —— 與惡夢化**搶同一個時刻**（NI 的倒數槽本來就
               會把血抽到 1），兩段演出疊在一起就卡住。
             新（-693）：**每隻怪第一次反擊成功**時發動。連戰換敵重新上膛。
             ⚠⚠ **現行（ver -886，Ray：「把安雅的被動技改成無限制發動」）：
               每一次完美反擊都發動，沒有次數上限**（-693 的「每隻怪一次」已撤）。
               唯一還擋著的是「這一段還在跑就不重播」—— 見 partner.armFirstCounter
               上面那一段的理由（發動期間任何反擊都算完美反擊，不擋會自我續命）。
         ⚠ 效果不變（5 秒普攻加倍），與 `lowHpBuff` **共用同一個執行體**
           （`partner.fireBuff`，鐵律 8）—— 換的是條件不是效果。 */
      passive:{
        key:'firstCounter',
        /* ⚠ cut-in 上印的就是這個字（`partner` 讀 `passive.name`）—— 只有這一處。 */
        /* ver -2087（Ray 改名）：被動＝夢中夢／Dream Within；「清醒夢／Lucid Dream」改給主動技與增益狀態本身。內部鍵（lucid*）不改。 */
        name:i18nT('夢中夢'),
        en:'Dream Within',
        /* ⚠⚠⚠ **ver -974（Ray 改定）：10 秒，而且只有「命中 100%」** ══
           > 「被動技：是完美反擊後 10 秒間普攻加倍。**反擊命中 100%**。
           >   改成這樣，點星以後才升攻」
           ⚠ 推翻 ver -740「發動期間任何反擊都算完美反擊，傷害跟評價都是」：
             現在**判定分色**（免傷／完美反擊計數／折秒／硬直照玩家真的點到的那一帶），
             **攻擊力**要點星才升（赤足星→橘圈、蹄鐵星→紅圈），
             命中則是霸王條款壓成 100%。
           ⚠ 秒數也吃星（`lucidSec`）：10 ＋ 赤足星的 5 ＝ 15。 */
        /* ⚠⚠ **ver -994：基礎回到 5 秒**（Ray 定稿）—— -974 是 10 秒。
           現在的階梯是 **5 →（赤足星）10 →（蹄鐵星）15**，兩顆星各 +5。 */
        buffSeconds:5,
        /* ══ 發動條件（ver -3039，Ray：「夢中夢改成連續三次紅圈反擊成功才發動」）══
           連續 N 次紅圈（完美反擊）才發動；中間點到非紅圈就歸零。計數＝`state.lucidStreak`（跨場、限局內，§0.5），
           與下面 `reloadStreak` 共用同一個計數（到 N 那一發同時發動＋回填惡夢化）。實作只有 partner.onCounter。 */
        fireStreak:3,
        /* ⚠⚠ **發動期間普攻 +25% 基本攻擊**（ver -1700，Ray：「lucid dream 加入效果普攻
           +25% 基本攻擊，這 25% 不疊 combo」）—— 只加在 `DMG_BASE` 那一項上，
           連擊那一段（`combo × DMG_PER_COMBO`）不跟著放大。
           判定與加總只有 `combat.hitDamage` 一處（問 `partner.lucidBaseAtk`，鐵律 7）。 */
        baseAtk:0.25,
        cutin:'cutin_nireload',   // ver -2082（Ray：「安雅的被動 CI 改用 nightmare reload 的動畫」）；ci_anya_lucid（紅色氣浪）-2084 起給夢境粉碎
        /* ══ 連續三次完美反擊 → reload 惡夢化（ver -887，Ray）══
           那一發的 CI 與浮字換成「夢魘再臨 / Nightmare Returns」（只換字，圖沿用）。
           實作只有 partner.onCounter 一支（鐵律 8）；解槽走 saint.resetInstallSlot。 */
        reloadStreak:3,
        /* ⚠⚠⚠ **ver -974：這一條改成 Lv3「烙印星」的獎勵**（Ray：「收」，同諾薇兒
           探覓星的作法）—— -887~-973 它是預設就有的，現在 Lv1~2 沒有。
           ⚠ 條件寫在**卡上**不寫死在 `partner.js`（鐵律 1，同 `installReload.needStar`）。 */
        reloadNeedStar:'niReload',
        reloadName:i18nT('夢魘再臨'),
        /* 專屬 CI 與語音（ver -894，Ray 交件）—— 那一發不再借明晰之夢那張圖。 */
        /* ⚠ ver -2084（Ray：「夢魘裝填現在為空 不放 CI，原夢魘裝填 CI 移給明晰夢」）：
           空字串＝**刻意不放 CI**（只跳字＋語音、buff 立即起算）；不寫才是「退回 `cutin`」。
           判斷只有 `partner.fireBuff` 一處。 */
        reloadCutin:'',
        reloadVoice:'vo_anya_nireload',
        /* ⚠ 英文用 **NIGHTMARE RELOAD**（ver -891，Ray：「用顯眼的字寫
           NIGHTMARE RELOAD…要讓人一看就知道夢魘可以再用了」）——
           -887 的 `Nightmare Returns` 只講「它回來了」，講不出「你可以再發一次」。
           全大寫是刻意的：CI 上那一行要一眼看到。 */
        reloadEn:'NIGHTMARE RELOAD',
        /* ver -759：四支輪播（Ray 指定）—— 陣列＝發動一次換下一支（fireBuff）。 */
        voice:'vo_anya_lucid',   // ver -837：Ray 交新單支，取代 -759 的 ×4 輪播（沒編號＝不輪播）
        /* ver -740（Ray）：發動期間追加「反擊不論哪一圈都算完美反擊（傷害與評價）」
           與「指引每一個應點格」—— 實作見 defense.resolveThreat 與 combat.markNext。 */
        desc:i18nT('發動方式：連續三次完美反擊即進入清醒夢。<br>')
            +i18nT('5 秒內普攻傷害加倍、反擊命中率為 100%。'),
      },
      /* ══⚠⚠⚠ **夢境破碎：純顯示的一格**（ver -994，Ray 的定稿給了它自己一段）══
         她的這一招**不走搭檔主動技那套系統** —— 它是夢魘化期間的上滑，由
         `saint.nightmareActive` 直接處理（同「夢境粉碎」的既有實作）。
         ⚠⚠ 所以 `context` 寫 **'none'**：`partner.tryActive` 的第一道守門是
           「情境要對得上」，寫 none 就永遠不會被它接走（就算被接走也沒有
           對應的 handler，這是第二道保險）。
         ⚠ 加這一格**只為了整備頁印得出來**：九星有三顆（Lv2／Lv5／Lv8）在強化它，
           玩家卻在卡上找不到那一招的說明。
         ⚠ 名字與英文照定稿；`key` 不與任何 handler 同名。 */
      /* ⚠ ver -1778（Ray）：**非夢魘化期間也能發動** ＝ 主動進入明晰之夢那一套增益（反擊必中＋星的威力升階），
         場上的攻擊圈不重置（不演 cut-in、不重排敵人計時）。一局一次（`partnerActiveUsed`）。
         夢魘化期間的上滑照舊是粉碎本體（`saint.nightmareActive`，不經這裡）。 */
      /* ⚠⚠ ver -2606／-2607（Ray：「安雅主動技效果改成敵人的 d 跟 a 速度減半 10 秒」「縮圈變慢，不是頻率變慢」「d 讀秒 x2」）：非夢魘化那一半**不再是清醒夢增益**，
         改成敵人減速（`slowSec`／`slowMul`，partner.startEnemySlow；倍率唯一計算點 state.enemyTimeK）。下面兩段是舊紀錄。 */
      /* ⚠ ver -1779b（Ray）：非夢魘化那一半**固定 5 秒**（`buffSec`），不吃赤足／鐵蹄的延長 ——
         「用來跟 Boss 丟的密集圈對沖，不用太長駐，免得又變永動機」。 */
      /* ver -2087（Ray 改名）：這一格的名字＝一般版「清醒夢／Lucid Dream」（`startLucidDirect` 的 CI 字讀它）；
         夢魘化版仍叫「夢境粉碎」（`tuning.nightmare.burstName`，saint 讀那一份）。 */
      /* ver -2089（Ray：「明晰夢還是放錯 CI，要用 ci_anya_luciddream_v2」）：一般版上滑播紅色氣浪藍眼版（`ci_anya_lucid` ＝ v2）。
         沒寫的話 `startLucidDirect` 會退回被動的 `cutin`（夢魘再臨那支）—— -2084 就是錯在這裡。 */
      active:{ key:'dreamBreakInfo', name:i18nT('清醒夢'), en:'Lucid Dream', context:'board', slowSec:10, slowMul:0.5, cutin:'ci_anya_lucid',
               desc:i18nT('發動方式：戰鬥畫面上滑。<br>')
                   +i18nT('非夢魘化期間發動：敵人的延時讀秒與攻擊圈縮圈速度減半，持續 10 秒。<br>')
                   +i18nT('夢魘化期間發動（夢境粉碎）：強制中止爆發時間，保留已削減之 HP，並一次性給予敵最大 HP 20% 的傷害。') },
    },
    /* ══ 索菈娜（ver -803，Ray 交稿）══ 夏爾村村內戰一進場就強配（見 config.battles
       的 sv_* 的 `partner:'sorana'`，combat.startGame 讀它覆寫）。
       ⚠ 她的變身是**共鬥**（`saint.activateCoop`，右滑發動、發動邏輯等同聖徒化）——
         走它自己那一套（無敵窗＋自動完美反擊），不經搭檔的被動／主動系統，
         同安雅的惡夢化。所以 `cutin` 是共鬥的變身圖。
       ⚠ 被動名「獵手的直覺」是**我填的佔位**（Ray 只給了效果與 CI_Sorana_cheer）。 */
    sorana: {
      /* 升級語音（ver -1022，Ray：「升級要播 se 跟 vo，後補」）——
         可寫陣列＝輪播（走 `SFX.pickRot`）；null ＝不出聲。 */
      /* ══ 「這一局沒招了」的臉（ver -1047，Ray：「三人如果處於熔斷、無飛刀狀態
         分別用的圖是 Anya_SI_Desperate／Sorana_SI_panic／Nouvelle_SI_Desperate」）══
         破防計量表中央的頭像，在**變身的槽已經用掉**時換成這一張（`ART` 的差分鍵）。
         ⚠ 三種變身各有自己的槽（`state.installUsed`，2027-01-01 起），這裡看的是她自己那一格 ——
           聖徒化／夢魘化／共鬥發動即鎖，所以「用掉了」對三個人是同一件事。
         ⚠ 沒寫＝一直用基本立繪（蕾妮／馬季諾就是這樣）。 */
      takenVoice:'vo_sorana_taken',   // 墓穴突襲時限到被帶走那一刻（12-07 Ray）
      faceSpent:'panic',
      levelUpVoice:'vo_sorana_lvup',
      cheerVoice:['vo_sorana_cheer1','vo_sorana_cheer1b','vo_sorana_cheer2','vo_sorana_cheer3','vo_sorana_cheer4','vo_sorana_cheer5','vo_sorana_cheer6','vo_sorana_cheerB1','vo_sorana_cheerB2','vo_sorana_cheerB3','vo_sorana_cheerB4','vo_sorana_cheerB5','vo_sorana_cheerB6'],   // 讚聲（ver -3055）
      name:i18nT('索菈娜'),
      image:'partner_sorana',
      selectVoice:'vo_sorana_pack',   // 選人確認音（ver -839，Ray 指定）
      /* ⚠ 英文 ver -894 由 `PREDATOR'S PACK` 改成 **`PREDATOR'S FANGS`**（Ray 指定）。
         中文「獵手的共鬥」不變。 */
      /* ⚠⚠ **ver -993：文案由 Ray 定稿**（同諾薇兒 -984/-988 的作法：頁面只放最基本的
         說明，細節交給九星那九列）。⚠ 定稿**不再提「每場一次」「無敵」與「滿值 12 秒」**
         —— 那三件事機制照舊在（`saintUsedThisBattle` 的槽、`partner` 的免傷窗、
         `coop.baseSec`），只是不寫進這一段（同諾薇兒的 MB／每場一次）。 */
      install:{ name:i18nT('獵手的共鬥'), en:"PREDATOR'S FANGS",
        /* ⚠ ver -996：排版比照諾薇兒（「發動方式」一行 ＋ 一段白話）。
           ⚠ 手勢那一句統一寫「**戰鬥畫面右滑**」—— 三位是同一個手勢，
             -993 這裡寫「敵人框右滑」是三段裡唯一的異寫。 */
        desc:i18nT('發動方式：戰鬥畫面右滑<br>')
            +i18nT('消耗全部破防值發動共鬥，期間索菈娜會自動反擊敵人攻擊。')
            +i18nT('玩家射擊失誤會加速消耗。') },
      siFit:{ zoom:1.6, top:0.01 },   // 估（同諾薇兒/安雅）；Ray 交專用選人立繪再重量
      cutin:'ci_sorana_predator',     // 共鬥的變身 cut-in
      voice:null,
      /* ══⚠⚠ **她搭檔時副武器命中率減半，步槍除外**（ver -962，Ray 指定）══
         `counterHit:{ mul, except:[類別…] }` —— 乘在**副武器反擊的命中率**上。
         ⚠ 這是她的**代價**：共鬥期間無敵、又有飛刀，所以近距離的那兩把要付出代價；
           `萊福槍`（步槍）是遠距的那一把，不受影響（Ray 指定的唯一例外）。
         ⚠ 寫在**搭檔卡**上不寫死在程式（鐵律 1，同 `timeKBonus`）：日後別的搭檔
           要有自己的命中修正，加一格就好。
         ⚠ 類別名照 `weapons[].cat`（重機槍／霰彈槍／萊福槍）—— 不要另立一套代號。
         ⚠ 計算點只有 `weapon.weaponCounter` 的 `hitR` 一處（鐵律 7）。
         ══⚠⚠⚠ **ver -970 追加：玩家自點的黃圈／橘圈再 ×0.7**（Ray：「另外加入
           索拉娜為隊友時，玩家自點黃橘圈命中率降 30%」＋理由：「因為她不是後方
           輔助是**共鬥者**，重武器為了要避免 TK 命中率會變低」）══
         · `bandMul:{ 帶:倍率 }` —— **乘在那一帶之上**（與 `mul` 相乘，不是取代）。
           所以現在：黃／橘 ＝ 0.5×0.7 ＝ **0.35**、紅 ＝ 0.5。
         · **為什麼只砍黃橘不砍紅**：紅圈是抓準了那一瞬間才開的火（精準），
           黃橘是提早亂噴 —— 她就在你前面，噴得越亂越可能打到她。
         · ⚠ **同一條 `except` 也適用**（`萊福槍` 不受影響）：TK 是**重武器**的問題，
           Ray 那句理由講的就是重武器 —— 遠距單發的那一把沒有這個問題。
           ⚠⚠ **ver -971 Ray 確認沿用**（「索是共鬥者，不是後方術師，而且定位玩法是
             破防 loop，設定上防止重武器 TK 本來就會降命中」）—— 這一段不再是待決事項。
           ⚠ 但**它對現有六把槍一發都不差**：萊福槍的黃橘圈本來就不反擊
             （卡上 `block:{take:0.5}`／`perfect:{take:0.25}` 沒有 `counter:true`，
             `defense.resolveThreat` 只在 `counter:true` 那兩支才叫 `weaponCounter`）
             —— `except` 在 `bandMul` 這一格是空的，留著只為了語意一致：
             日後真的給萊福槍開黃橘反擊時，規則不會突然變樣。
             `except` 現在唯一真的在擋的是 `mul`（紅圈 ×0.5）。
         · ⚠ **只咬「玩家自點」那條路**：共鬥的飛刀（`weapon.coopCounter`）根本沒有
           命中判定，天生不受影響 —— 不必另外寫守門。
         · ⚠ 帶名照 `weaponBand` 的三個鑰匙（`block`／`perfect`／`counter`），
           不要另立代號。 */
      /* ⚠⚠ **這條代價刻意不寫進技能文案**（ver -995，Ray：「目前只活在程式裡，
         劇情或評價時再提就好」）—— 整備頁那三段是「這一招怎麼用」，
         「帶她出場要付什麼代價」由劇情或蕾娜的結算評價講。
         ⚠ 所以看到 `install`／`passive`／`active` 的 desc 沒提它**不是漏寫**，
           不要好心補進去。 */
      /* ⚠ ver -2258（Ray：「索拉娜不論什麼反擊圈色都要出手，100%反擊」）：命中減半那條（counterHit）拿掉，
         改成 `counterAll` —— 黃／橘／紅三帶一律反擊、命中 100%（defense.resolveThreat 讀）。 */
      counterAll:true,
      /* ══ 難度加成（ver -805 立；**-935 由 Ray 調高**）══ 共鬥的無敵讓她好打，
         評價就要更嚴 —— `inspector.evaluate` 把它加在全域 `timeK` 上（鐵律 1）。
         ⚠⚠ Ray -935：「索拉娜搭檔**評價係數給到 650**」—— 那是**加完之後的值**：
           全域 `rating.timeK` 400 ＋ 這裡的 250 ＝ **650**。
           所以改全域 timeK 的時候**這個數字要跟著回推**，不然她那邊就不是 650 了
           （這一格存的是差值不是絕對值 —— 它是「比別人嚴多少」）。
         ⚠ -805 原本是 +100（＝當時的 500）。 */
      timeKBonus:250,
      perk:i18nT('獵手的共鬥（共鬥/無敵）＋獵手的智慧（上滑 Bullets Rain）＋獵手的戰吼（被動）'),
      /* ══ 共鬥（Predator's Pack）的參數（saint.activateCoop 讀，鐵律 1）══
         無敵秒數 ＝ baseSec × (破防值/100)（下夾 minSec），發動消耗全部破防值、
         每場一次；點錯縮短 wrongShortenSec 秒；敵攻擊自動完美反擊（counterScale 倍）。
         ⚠ baseSec=12＝滿破防的無敵秒數（Ray：「無敵12秒」＋「破防越高越長」）。 */
      /* 語音（ver -818，Ray）：`voice` 陣列＝發動時輪播（同安雅明晰之夢的輪播）；
         `endVoice`＝共鬥時間結束那一刻播。 */
      /* ⚠⚠ **ver -976（Ray 的射手座卡）：「玩家受擊會扣一秒（**失誤或延時**）」** ——
         1.5 → **1**，而且**延時懲罰也算**（-803~-975 只有點錯會縮短）。
         兩條路都走 `saint.coopShorten`（鐵律 8）：點錯在 `combat.tap`、
         延時在 `combat.enemyAttack` 的 coopMode 分支。
         ⚠ `baseSec` 是**上限**（實際秒數 ＝ baseSec × 破防值/100）；
           Lv8「射手星」把它抬到 15。 */
      /* ══⚠⚠⚠ `energyBackMul` ＝ **共鬥期間普攻回充破防值的比例**（ver -1006，Ray：
           「普攻加太多，索拉娜飛刀也會加，兩個加上去整個自給自足，永動機」）══
         -1005 起破防計量表就是共鬥的碼表，所以「加破防值」＝「加時間」——
         照平時的速率回充的話，點盤面每秒賺到的時間比抽掉的還多，共鬥就永遠不會結束。
         現行 **0.5＝減半**（Ray 指定：「把普攻增加的量減半」）。
         ⚠ 它只在 Lv9「獵手星」開了閘門之後才有意義（之前是一點都不加）。
         ⚠ **飛刀不吃這一格，是根本不加**（見 weapon.coopCounter）：那是共鬥自己打的，
           回充自己就是自給自足，折多少都還是永動機。 */
      /* 點錯的失誤語音（ver -1015，Ray 交檔）：三支輪播，只要點錯就出。
         ⚠ 她**沒有** `missBlockSe`：那一聲（`se_windblock`）是諾薇兒那張卡的東西
           （Ray 只指定她）——共鬥期間的無敵是另一回事，不要順手一起給。 */
      missVoice:['vo_sorana_miss1','vo_sorana_miss2','vo_sorana_miss3','vo_sorana_miss4'],
      coop:{ baseSec:12, minSec:3, wrongShortenSec:1, counterScale:1, energyBackMul:0.5,
             voice:['vo_sorana_pack','vo_sorana_pack2'],
             /* 共鬥結束＝飛刀耗盡（obe，ver -822）。ver -837：語音兩支輪播（Ray：「有編1、2的都是輪播」）。 */
             endVoice:['vo_sorana_obe1','vo_sorana_obe2'], endCutin:'ci_sorana_obe', endName:i18nT('飛刀耗盡') },
      /* 主動技：**照搬馬季諾的前線補給**（Ray 指定）＝ supplyRefill（立即進入雙槍破防、
         不吃破防值）。上滑手勢（bindBoardActiveSwipe → tryActive('board')）發動，
         只換她自己的名字與 CI。 */
      /* ⚠ `reloadName`／`reloadEn`／`reloadVoice` ＝ Lv7「聚落星」那一發的臉與聲音
         （ver -976 由被動的 streak2 搬過來 —— 那一段已被 Ray 的新卡取代）。
         CI 沿用被動那三張輪播（`passive.cutin`）：同一個人吼的同一件事。 */
      active:{ key:'supplyRefill', name:i18nT('獵手的智慧'), en:"Predator's Wisdom", context:'board',
               oncePerBattle:true, cutin:'ci_sorana_supply', voice:['vo_sorana_supply1','vo_sorana_supply2'],   // ver -837 輪播
               reloadName:i18nT('共鬥再開'), reloadEn:'FANGS RELOAD', reloadVoice:'vo_sorana_roar',
               // ⚠ 定稿用「彈雨傾洩」（＝那扇窗的正式名字，i18n 的 cutins.dualBreak，ver -750）。
               /* ⚠ 「共鬥期間以外」＝Ray 的卡上那一句（`context:'board'`：一般盤面才發得動，
                  共鬥期間不算）—— 排版比照諾薇兒的主動技那一段。 */
               desc:i18nT('發動方式：共鬥期間以外，戰鬥畫面上滑。<br>')
                   +i18nT('無視破防值，立即進入彈雨傾洩。') },
      /* 被動：連續三輪完美清盤 → 10 秒破防值累積速度加倍，可重覆發動。
         實作＝ combat.clearBoard 累加 `svPerfectStreak`，滿 `streak` 由 partner.fireEnergyBuff
         開一段 `energyBoostUntil`（addEnergy 讀它 ×`energyMul`）。 */
      /* CI 三張隨機輪播（ver -809，Ray 指定）——發動時 partner.onBoardCleared 隨機挑一張。 */
      /* 被動＝獵手的戰吼（ver -822 定名；**ver -837 改成兩段式**，Ray：「連三場會發動
         獵手戰吼，播 vo_sorana_roar2；連五場會再發動一次並重置獵手的共鬥，播 vo_sorana_roar」）：
         · 連 `streak`(3) 盤完美清盤 → 發動（10 秒破防加速），語音 `voice`（roar2）
         · 連 `streak2`(5) 盤 → **再發動一次＋重置共鬥**（saintUsedThisBattle 歸零，
           可再右滑共鬥），語音 `voice2`（roar），連擊計數歸零重頭數。
         ⚠ 3 那一發**不歸零**計數 —— 歸零的話 5 永遠到不了。CI 三張照舊隨機輪播。 */
      /* ⚠ 連 `streak2`(5) 那一發的 CI 字另外給（ver -894，Ray：「索拉娜觸發第五次
         完美清盤時 CI 文字為『共鬥再開』FANGS RELOAD」）—— 那一發的重點不是
         「她又吼了」，是**共鬥可以再發一次**，所以字要換（同安雅的夢魘再臨）。
         連 3 那一發照舊印「獵手的戰吼」。 */
      /* ══⚠⚠⚠ **ver -976（Ray 的射手座卡）：改回單段** ══
         > 「被動技：獵手的戰吼，**連 5 盤**完美清盤增加 10 秒的破防值累積量 200%」
         ⚠⚠ **推翻 ver -837／-894 的兩段式**（連 3 發動／連 5 再發動＋重置共鬥）：
           · 門檻 3 → **5**（Lv5「箭頭星」減 2 ＝ 回到 3）
           · reload **主動技** 移到 Lv2「海宣星」（戰吼發動時）
           · reload **共鬥**   移到 Lv7「聚落星」（主動技發動時）
           所以 `streak2`／`voice2` 整組拿掉，「共鬥再開」的字與語音搬到 `active`。
         ⚠ `voice` 改成**兩支輪播**（Ray：「被動語音改輪播」「兩個輪播」）——
           走既有的 `SFX.pickRot`（同 `active.voice` 那一組的作法）。 */
      passive:{ key:'perfectStreak', name:i18nT('獵手的戰吼'), en:"Predator's Roar",
                streak:5, buffSeconds:10, energyMul:2,
                voice:['vo_sorana_roar2','vo_sorana_roar'],
                cutin:['ci_sorana_roar_renna','ci_sorana_roar_anya','ci_sorana_roar_nouvelle'],
                /* ⚠ 「同戰役內可跨戰鬥累計」＝既有行為（ver -891/-892：連段跨場不歸零、
                   換局才歸零；`sessionSave` 帶著 `svStreak` 過場）—— 定稿把它寫出來了。 */
                desc:i18nT('發動方式：連續五輪完美清盤即發動。<br>')
                    +i18nT('10 秒內破防值累積速度加倍。同戰役內可跨戰鬥累計。') },
    },
    // ── 第二搭檔：馬季諾 Malzeno ──────────────────────────
    /* 馬季諾（malzeno，挑戰搭檔）的卡已撤（ver -3133，挑戰回收）。 */
  },
  /* defaultPartner（蕾妮）與 challengePartners（挑戰選人名單）已撤（ver -3133，挑戰回收）；預設搭檔一律讀 storyPartner。 */
  /* 本篇（story）的搭檔（ver -510）：劇情/城鎮/船戰一進場就切過去 ——
     以前只有開過整備頁才切，出航直接進的船戰帶著試玩版的蕾妮/露娜，
     即死防禦與聖徒化 cut-in 都是舊圖（Ray 連報兩張圖錯）。
     讀取點：combat.startGame（scriptRun）與 gear（清單第一位），都指這裡（鐵律 7）。 */
  storyPartner: 'nouvelle',
  /* ══⚠⚠ **本篇的搭檔會換人**（ver -671，Ray：「從玩家跟安雅一起出旅店後，
     夥伴就從諾薇兒換成安雅了」）══
     由上往下取**第一個 `need` 成立的**（同 `acts`／`innDoors` 的取法）；
     都不成立就回 `storyPartner`。
     ⚠ 判定只有 `partner.storyPartnerKey()` 一支（鐵律 8）：`combat.startGame`
       與整備頁都問它，不要各自讀這張表。
     ⚠ 這是**資料**不是狀態：換人的那個事件記的是 `np_anya_join` 那支旗
       （離開旅店那一段演完才記）—— 一個狀態一個擁有事件（鐵律 9）。 */
  /* ══⚠⚠ **這一段主角身上沒有伙伴**（ver -1881，Ray：「紫黑之爪戰後到墓地首戰結束為止，
     主角身上都不會有伙伴」）══ `need` 立了、`until` 還沒立 ⇒ `partner.storyPartnerKey()`
     回 null（＝無夥伴，見 state.setPickedPartner）、池子是空的（整備頁沒有頁籤）。
     ⚠ 判定只有 partner.js 那兩支（鐵律 7）。`np_cem1_won` 由墓地第一戰之後那一拍插。 */
  storyPartnerNone: [
    /* ⚠ `until` 吃陣列（任一支立了就結束）：`np_grave_done`（整段墓地戲演完）一起列，
       舊存檔與章節跳關沒有 `np_cem1_won`（-1881 才有的旗）也不會永遠困在無伙伴。 */
    { need:'np_claws_done', until:['np_cem1_won','np_grave_done'] },
  ],
  storyPartnerBy: [
    /* ══ 夏爾村村內戰：強配索菈娜（ver -804，Ray：「村莊戰索拉娜是強制搭配出擊的，
       在前一段劇情就先設置，出戰之前」）══ 那一夜（`sv_night_done`）演完就切成她 ——
       ⚠ 這是**在出戰之前**設好的：整備頁／任何進戰前的畫面都已經是索菈娜（比戰鬥卡
         上的 `partner` 覆寫更早、更正，所以那條已拿掉，單一真相＝這裡）。
       ⚠ **排在安雅之前**：stage5 時 `np_anya_join` 早已立（stage4 入隊），
         storyPartnerKey 取**第一個 need 成立的** —— 要索菈娜贏就得排前面。
       ⚠⚠ **ver -970：圍城打完就自由選**（Ray：「過了夏爾村圍城夜之後就自由選」）——
         -804 那句「村戰後索菈娜仍是搭檔，等 Ray 的轉場旗」的旗來了，就是既有的
         `safehouse_shinier`（圍城收尾格 `sv_clear_wild` 演完＝打贏才插，
         見 script/town.js）。
         · **`not`（ver -970 新增的欄位）**＝這支旗立了這一條就不算。所以
           `sv_night_done` 那一條只在**圍城期間**成立（強配索菈娜）；圍城一結束
           它退場，三個人一起留在池子裡 → 整備頁的頁籤可以自由切（ver -741 的機制）。
         · ⚠ 「自由選」是**池子**的事，不是「誰排第一」的事：`storyPartnerKey()` 先看
           玩家在整備頁挑過誰（`load.partner()`，還在池子裡才算），沒挑過才取 `pool[0]`。
         · ⚠⚠ 圍城結束**之後**索菈娜是靠**最後那一條**留在池子裡的 —— 所以要**兩條**：
           一條帶 `not` 管「圍城期間強配」、一條不帶 `not` 管「之後仍可選」。
           少了後者她會整個從池子裡消失。 */
    /* 圍城期間：強配索菈娜（排在安雅前面才贏得了）。 */
    /* ⚠⚠ ver -2181（Ray：「夏爾村戰索拉娜強制出擊失效」）：force:true ＝這條成立時**池子只剩她** ——
       以前她只是排第一，而 storyPartnerKey 會先用玩家在整備頁挑過的人（還在池子裡就算），
       挑過諾薇兒／安雅的人就不是她了。 */
    { need:'sv_night_done', not:'safehouse_shinier', key:'sorana', force:true },
    /* ══⚠⚠ **古墓分組之後只剩諾薇兒**（ver -1571，Ray：「夥伴只剩諾薇兒」）══
       靠既有的 `not` 把另外兩位從池子裡拿掉 —— 池子空了就落到最底下的預設
       （`storyPartner:'nouvelle'`），所以**不必**再加一條「強配諾薇兒」。
       ⚠ 這是**池子**的事：`storyPartnerKey()` 會先看玩家在整備頁挑過誰，
         但那一位若已經不在池子裡就不算（那一段的註解寫著）—— 所以分組之後
         就算他之前選了安雅，戰鬥裡也會是諾薇兒。
       ⚠⚠ `tomb_split` **沒有人拔** —— 她們會合的那一段還沒有稿（鐵律 9：
         名字先留好，拔旗的事件由那一段自己認領）。 */
    { need:'np_anya_join', not:'tomb_split', key:'anya' },
    /* 圍城打完：她照樣留在池子裡（自由選）。 */
    { need:'sv_night_done', not:'tomb_split', key:'sorana' },
    /* ══⚠⚠ **會合之後兩位回到池子裡**（ver -1679）══
       上面那兩條用 `not:'tomb_split'` 把她們拿掉 —— 而 `not` 表達不了「窗口」
       （分組之後、會合之前）。⇒ 不去動 `tomb_split`（它同時鎖著 BGM，
       一支旗兩個用途，拔了音樂會跟著跑掉），**改成再加兩條「會合就回來」**：
       `storyPartnerPool` 是由上往下收集＋去重，所以後面這兩條補得回來。
       ⚠ `tomb_rejoin` 由底層梯廳那一段插（蕾娜第一次開口那一拍）。
       ⚠⚠ 順序＝池子的順序，而 `storyPartnerKey` 沒得挑時取第一個 ⇒
         會合之後預設是**安雅** —— 那正好是諾薇兒熔斷之後該遞補的人（見 `partnerBench`）。 */
    { need:'tomb_rejoin', key:'anya' },
    { need:'tomb_rejoin', key:'sorana' },
  ],

  /* ══════════════════════════════════════════════════════════════════════ *
   *  出局中的搭檔（`partnerBench`，ver -1679，Ray：「強制 NI 那一場以後諾薇兒
   *  到走出古墓為止都不能選做夥伴，**選她時確定鈕會顯示熔斷**」）
   * ----------------------------------------------------------------------
   *  ⚠⚠⚠ **「在池子裡但不能配對」與「不在池子裡」是兩件事**：
   *    · `storyPartnerBy` 的 `not` ＝ 她**根本不在**（頁籤上看不到她）
   *    · 這一張表     ＝ 她**看得到、按得下去預覽，但確認鈕變成那三個字**
   *    後者才是 Ray 要的 —— §6.5.5「不要靠藏起鈕擋」：鈕不見了玩家只會以為壞了，
   *    看得到而且被告知原因，他才知道發生了什麼事。
   *  ⚠ 一項：`key`／`need`（哪支旗開始）／`until`（哪支旗解除，可不寫）／
   *    `map`（只在這張地圖上出局，可不寫）／`label`（確認鈕上印什麼）。
   *  ⚠⚠ 「到**走出古墓**為止」寫成 `map:'tomb'` **而不是再發明一支沒人拔的旗**：
   *    離開那張圖這件事本來就有唯一的真相（人現在在哪），
   *    多一支 `tomb_out` 等於多一個「誰來拔」的問題（鐵律 9）。
   *  ⚠ 判定只有 `partner.benchLabel()` 一支（鐵律 7）。
   * ══════════════════════════════════════════════════════════════════════ */
  /* ══ 這張地圖上**不在池子裡**的搭檔（`partnerMapOff`，ver -2203，Ray：「整個帝都郊外是不可以選安雅的，
     安雅直接從選人選項中拿掉」）══ 與 `partnerBench`（看得到、確認鈕印字）不同：這裡是頁籤上**根本沒有她**。
     判定只有 `partner.storyPartnerPool()` 一支（鐵律 7）；人在哪張圖問 `setMapGetter` 注入的那一支。 */
  partnerMapOff: [
    { key:'anya', map:'capital_outer' },
  ],
  partnerBench: [
    { key:'nouvelle', need:'nou_melted', map:'tomb', label:i18nT('熔　斷') },
  ],

  /* ══════════════════════════════════════════════════════════════════════ *
   *  三之〇、女主的九級（ver -970，Ray 交辦）
   * ----------------------------------------------------------------------
   *  > Ray：「現在要把女主們加入等級系統。像嘉尼米德那樣分九級，但是**純吃 exp**，
   *  >   所以現在重新把 exp 放回去，升級陡度你先拿捏，遊戲內時間是兩個月，
   *  >   要三個女主都有機會滿級的陡度。」
   *  > 「你先放 lv1~lv9，**星名跟對應技能我會分角色給你**。」
   *
   *  ⚠⚠ **與迦尼米德九星是兩套，刻意不共用**（鐵律 7 的反面：它們不是同一個量）：
   *    · 九星（`gunStars`）＝**非線性**，玩家挑要升哪一顆，吃**素材**，`{id:次數}`
   *    · 女主九級（這裡）  ＝**線性** Lv1→Lv9，純吃 **EXP**，一位一個累計數字
   *    共用的只有「九格」這個形狀與 `bonus` 那種「唯一查詢點」的作法。
   *
   *  ⚠⚠⚠ **EXP 發給誰：單局出場數最多的那一位**（Ray 定案）——
   *    「exp 給單局最多出場數的那一個，平手的話給好感度高的那一個，
   *      還是平手的話均分」。判定只有 `inspector.settleExpShares()` 一支（鐵律 7/8），
   *    出場帳沿用 ver -921 的 `state.partnerFights`（`enemy.setEnemy` 記，一局一份）
   *    —— **不另開一份帳**：好感與 EXP 問的是同一件事「這一局誰打得多」。
   *    ⚠ 它與好感的分配規則**不一樣**，所以是兩支 resolver：好感那邊索菈娜自己一桶
   *      （低評價高好感，不與人爭），EXP 沒有那種事，就是比場數。
   * ────────────────────────────────────────────────────────────────────── */
  girls: {
    /* 吃這套的是**三位戰鬥搭檔**。⚠ 蕾娜不在裡面：她是監察官不是搭檔，沒有戰鬥技能
       （她走 `rating.affection.renna` 那一欄）。⚠ 蕾妮／馬季諾是**試玩版**的，
       本篇不會有他們（§6.5「挑戰的伙伴只留馬跟蕾妮」的反面）。
       ⚠ 名字不抄一份 —— 一律讀 `partners[key].name`（鐵律 7）。 */
    who: ['nouvelle', 'anya', 'sorana'],

    /* ══⚠⚠ **升級陡度**（Ray：「你先拿捏」）══ 累計 EXP 門檻，索引＝等級−1。
       Lv1 是出廠（0），所以只有八段要爬。

         Lv   1     2     3     4     5     6      7      8      9
         累計  0   600  1500  2800  4600  7000  10200  14400  20000
         這一級  —   600   900  1300  1800  2400   3200   4200   5600   （比例 ≈1.33）

       **怎麼拿捏出來的**（數字都可以直接調，形狀不必動）：
       · 一局拿多少 ＝ `rating.exp` 那個式子：`137 + 分數×8.7 + 微擾 + overkill×3`
         → D 約 140~440、C 約 445、B 約 575、A 約 705、S 約 835~1010。
         **平均一局 600 上下**（連戰是整局併帳算一次，不是逐隻；boss ×2）。
       · ver -1027 起 **Lv9 ＝ 50000 ≈ 專養一位 70 局**（boss 局約 1400，
         全走 boss 約 36 局）。
       · 三個人輪流養 ⇒ 全部滿級需要 **約 200 局** —— 那是「主線做完之後」的量級，
         現在（主線約 1/5）刻意到不了，正是 Ray 要的「不要升太快」。
         遊戲內兩個月、而且野怪 session 可以重複刷，100 局達得到
         —— 所以是「**有機會**滿級」而不是「一定滿級」，正好是 Ray 那句話的份量。
       ⚠⚠ **形狀是「前期快、後期慢」**（每級 ×1.33）：Lv2 一局就到（立刻有回饋），
         Lv9 那一段要 5600（差不多九局），才撐得起一個目標。
         要整體變快／變慢**只動這一排數字**；要改形狀改比例。
       ⚠ 這裡是**累計**不是逐級（同 `rating.tiers` 的門檻寫法）：等級由累計值查表推出來，
         不必存「等級」這個第二真相（鐵律 7 —— 存了就會與 EXP 走鐘）。 */
    /* ══⚠⚠⚠ **ver -1027：整條 ×2.5**（Ray：「現在三女角升級太快了，以諾薇兒為例
       她在安雅登場前（娜塔莉戰前）差不多可以升到 lv2~lv3 是最妥當的。也就是
       訓練用聖徒、賞金獵人、蜈蚣（boss）、北泊掃盪(含一個 boss)、紫黑之爪(boss)
       後可以升到 lv3」）══
       校準的算法（**照 Ray 點名的那條路實算**，不是憑感覺乘一個數）：
         · 訓練用聖徒＝教學戰，`tutorialSettle` **不發 EXP** → 0
         · 其餘四場各一局（北泊掃盪整段是一個 `session`，收段那一場才結算）
         · 蜈蚣／北泊收段（np_boss）／紫黑之爪三隻**都是 boss**（ver -1024 的
           `bossMul.exp` ×2；那三張卡的 `boss` 也在這一版一併標成 1）
       實算（`scoreToExp` 含 jitter）：
         55 分 → 618＋1236×3 ＝ 4326    65 分 → 708＋1416×3 ＝ 4956
         75 分 → 792＋1584×3 ＝ 5544    85 分 → 880＋1760×3 ＝ 6160
       ⇒ ×2.5 之下 **55~85 分全部落在 Lv3**，而且過程正好是
         賞金獵人 Lv1 → 蜈蚣 Lv2 → 北泊 Lv2 → **紫黑之爪 Lv3** —— 與 Ray 的
         「lv2~lv3」「紫黑之爪後 lv3」一字對得上。
       ⚠ 試過 ×3（低分會掉回 Lv2）與 ×3.5（要 75 分以上才 Lv3）—— 都不夠穩。
       ⚠ 索菈娜的方向相反（D 約 1000／局），所以她天生升得比另外兩位快 —— 那是
         `invertFor` 的設計，不是這一排數字的事。 */
    /* ══⚠⚠⚠ **ver -1776：上限 Lv20**（Ray：「照現在的算法，女主的等級上限應該是 20」）══
       每升一級 1 份《戰鬥紀錄》、①～⑧ 全亮要 20 份 ⇒ 等級要拉長到 20。
       ⚠ **總量不變**（Lv 滿 ≈ 5 萬，同 -1027 的「專養一位約 70 局」），只是切成 19 段：
         第一段 800、之後每段 ×1.12（取整到 50）—— 前期一兩局就升一級（立刻有回饋），後期一段約 6000。
       ⚠ 對照：紫黑之爪（-1027 校準點，約 4300~6200）大約 **Lv5** ⇒ 手上 4 份，
         剛好買得起諾薇兒的 ①先鋒＋②引路＋④堅殼（Ray：「早期就進入穩定的不死狀態」）。
       ⚠ 舊的九段表（-1027）：[0,1500,3800,7000,11500,17500,25500,36000,50000]。 */
    expTo: [0, 800, 1700, 2700, 3800, 5050, 6450, 8050, 9800, 11800,
            14000, 16500, 19300, 22400, 25900, 29800, 34200, 39100, 44600, 50750],

    /* ══⚠⚠⚠ **星要用「戰鬥紀錄」點亮**（ver -1132，Ray 交辦）══════════════════
       > 「女主等級系統修正，**每一次升級會產生一份特殊道具「戰鬥紀錄」**，
       >   女主的星要用戰鬥紀錄點亮，**等級越高的星所需的戰鬥紀錄量越多**，
       >   把 exp 改成戰鬥紀錄」「**戰鬥紀錄要分角色**喔」

       所以現在**一位有三個量**（全部逐角色）：
         ① 累積的戰鬥紀錄（點數）＝原本的 EXP（`expTo` 那張門檻表）→ 決定**等級**
         ② 道具《她的戰鬥紀錄》（`items.defs.rec_<key>`）＝**升一級產出一份**
         ③ 已點亮的星（`progress.girlStars`）＝**花掉②換來的**
       ⚠⚠ 等級到了**不會自動亮星**（這是這一版最大的改變）：等級只是「能不能點」
         的門檻，真的要亮還得花道具 —— `girlBonus` 因此改成只加**已點亮**的星。
       ⚠ 舊存檔沒有③那把鑰匙 ＝ 視為「Lv1~現等級全部已點亮」（不沒收玩家手上
         已經有的能力），見 `progress.girlStarsAll` 的遷移。

       ⚠⚠⚠ **這兩排數字是草案，等 Ray 定**（同護符與 `gunUpgrade.recipes`）：
         · `recordPerLevel` ＝升一級給幾份（1）
         · `starCost[i]`    ＝第 i+1 顆星要幾份（1,1,2,2,3,3,4,4,5，合計 23）
         九級一共只產出 9 份，而九顆全點要 23 份 ⇒ **點不滿，要選**
         （形狀刻意照主武器九星那一套「非線性、玩家自己挑」）。
         要「打完能全點亮」就把 `recordPerLevel` 調到 3（27≥23），
         要更嚴就調 `starCost`。**兩個旋鈕都在這裡，程式不必動。** */
    recordPerLevel: 1,
    /* ══⚠⚠⚠ **ver -1774：星不再用等級鎖**（Ray：「女主的技能不要用等級來鎖，前兩個技能各消耗一份戰鬥紀錄
       就可以點亮，三四個各消耗兩個，五六各消耗三個，七八各消耗四個，9 是滿足特定條件」）══
       · 1~8 顆：只看手上的《戰鬥紀錄》夠不夠（`progress.canLightStar`，唯一的判定）。等級只負責**產出**紀錄。
       · 第 9 顆：**不花紀錄**，要旗 `starCondFlag + '_' + 她的鍵`（例 `girlstar9_nouvelle`）插著才點得動。
         ⚠ 鐵律 9：**那支旗現在還沒有人插** —— 「特定條件」是什麼 Ray 還沒定，定了由那個事件插。
       · 經濟的試算表：`docs/girl_star_economy.xlsx`（收入 vs 成本，三種情境）。 */
    starCost: [0, 1, 2, 2, 3, 3, 4, 4, 0],
    starCond: { 9: 'girlstar9' },
    /* ══ ver -1776：**①一出場就亮**（Ray：「讓女主一出場就至少先把第一顆星點掉就好了」）══
       Lv20 升 19 級＝19 份，②～⑧ 剛好 19 份 ⇒ 滿級正好全亮（原本 ① 要 1 份，會差一份）。
       亮不亮只有 `progress.girlStarOn` 一支在答（鐵律 7），這裡列的星一律當作已點亮、不花紀錄。 */
    freeStars: [1],

    /* ══⚠⚠⚠ NIEM ＝ 她們**飛行能力**的等級（ver -1186，Ray 交稿）══════════════
       > 「跳出訊息『獵手之眼』等級提升為 LV.2」
       > 「諾薇兒：破凪之吐息冷卻時間減少 10%／安雅：混沌感知範圍增加 10%」
       ⚠⚠ **這與九星（`levels`）是兩套**，不要混：
         · 九星＝**戰鬥**裡的能力，用《戰鬥紀錄》點亮（打架賺來的）
         · NIEM＝**飛行地圖**上的能力，用 NIEM 提升（啟動遺蹟換來的）
       ⚠ 出廠就是 **LV.1**（等級＝1＋用掉的份數），所以第一份用下去是「提升為 LV.2」。
       ⚠⚠ `per` 是**每一級的幅度**，不是總量；`desc` **不寫數字**
         （Ray：「括號內的字不用寫進 UI」）。
       ⚠ 生效的地方在**飛行頁**（另一個 document，讀 `tivot_girlniem_v1`）——
         那邊各有一處在乘（鐵律 7），註解互指。 */
    niem: {
      voice: { sorana:'vo_sorana_roar2', nouvelle:'vo_nouvelle_saintreload', anya:'vo_anya_lvup' },
      skill: {
        sorana:   { name:i18nT('獵手之眼'),   per:0.10, desc:i18nT('在船上發現稀有敵人的機率增加。') },
        nouvelle: { name:i18nT('破凪之吐息'), per:0.10, desc:i18nT('破凪之吐息的冷卻時間減少。') },
        anya:     { name:i18nT('混沌感知'),   per:0.10, desc:i18nT('混沌感知的範圍增加。') },
      },
      /* ⚠⚠ **第一份一定給索菈娜**（Ray：「使用對象三女角，但只有索菈娜高光可點」）
         —— 那一段戲就是她自告奮勇。教過之後（`niem_taught`）三位都能選。
         ⚠ 鐵律 9：`niem_taught` 由那一段的最後一拍插，沒有人拔。 */
      firstTo: 'sorana',
      taughtFlag: 'niem_taught',
    },

    /* ══ 九格的內容 —— **Ray 分角色給**（他的原話：「星名跟對應技能我會分角色
       給你，有不懂的就問別瞎做」）══
       `star` 是西文星名、`name` 是中文星名、`desc` 是給玩家看的說明，
       其餘欄位是效果（格式照 `gunStars`）。
       ⚠⚠ **諾薇兒（巨蟹座九星）已交卡，ver -971 填好了**；
         **安雅與索菈娜還是空的 —— 不要自己發明星名或效果**
         （同護符 `items.defs` 那一批、同副武器的 `weaponPerks`：
         那兩處也是「Ray 的卡還沒到就空著」）。
       ⚠ 一位九格、順序就是 Lv1→Lv9；填的時候只動 `name`／`desc` 與效果欄位，
         不要動陣列長度（`maxLv` 由 `expTo` 的長度推，鐵律 7）。 */
    levels: {
      /* ══⚠⚠⚠ 諾薇兒（ver -971，Ray 交卡）—— **巨蟹座九星** ══════════════
         > 「諾薇兒　聖徒化（血越少持續時間越長）／被動技：即死防禦／
         >   主動技：中止聖徒化，保留現血量，發動後 10 秒吸血 buff，
         >   **並連續聖徒化 combo 增益 10 秒**，一發回最大血量 5%」

         ⚠⚠ **那段抬頭＝出廠就有的基礎組**（Ray 定案）。⚠ `expTo[0]` 是 0，
           所以 **Lv1 同時就已經點亮「先鋒星」** —— 抬頭那一段是「一顆星都沒有時
           她會什麼」，不是 Lv1 的全部。所以有兩件現行預設的能力
           **被收回去當升級獎勵**（他選的是「兩條都收」）：
           · 聖徒化 Reload（`installReload`，ver -903 起一直是預設）→ **Lv3** 才有
           · 即死防禦「一場（怪）一次」（ver -888 起是預設）→ **Lv7** 才有；
             Lv1~6 退回卡上 `oncePerBattle` 的原義＝**一局一次**
           ⚠⚠ **試玩版不受影響**：蕾妮／馬季諾不在 `girls.who` 裡，
             `onEnemySet` 那道守門只咬本篇的三位（同「本篇與試玩版是兩套」）。
         ⚠ 抬頭裡的「連續聖徒化 combo 增益 10 秒」是**這一版才實作的**
           （`active.comboKeepSeconds`）—— 舊版只有吸血窗。

         格式照 `gunStars`：`star`＝西文星名、`name`＝中文星名、`desc`＝給玩家看的
         一句話，其餘欄位是效果（讀值一律走 `progress.girlBonus/girlHas` 那個
         唯一查詢點，鐵律 7 —— 呼叫端不自己翻這張表）。
         ⚠ 效果是**累加到現在這一級為止**（`girlBonus` 把 Lv1~現級加總），
           所以每一格寫的是**增量**不是絕對值（`guardHealPct:0.03` ＝卡上的
           0.02 再加 3% ＝ 5%）。 */
      nouvelle: [
        { star:'Guisuer', skill:'install',           name:i18nT('先鋒星'),
          desc:i18nT('聖徒化的連擊疊傷提升至 150%。'),
          /* 聖徒化每 combo 的疊傷斜率（`tuning.saintComboStep` 1.0）**乘上 1+這個值**
             → 1.5。⚠ Ray 選的是「只調斜率」：「無上限」是對現況的確認
             （聖徒化那一段本來就沒有上限），**普攻 `dmgComboCap:20` 不解除**。 */
          saintComboMul:0.50 },
        /* ══⚠⚠⚠ **ver -1014：Lv2 與 Lv5 對調，而且 Lv2 換成全新的效果**（Ray 交卡）══
           診斷：她的前四顆星全部只在「聖徒化」與「獄門天鎖」那兩扇**一局一次**的窗裡
           生效 —— 是**事件型**回報；而安雅 Lv1（每一顆圈）、索菈娜 Lv1~3（每一盤）
           都是**頻率型**。玩家在練到 Lv8 之前感覺不到自己變強，所以在她真正發威之前
           就把她換掉了 —— 那不是強度問題，是**兌現頻率**問題。
           ⇒ 容錯是**每一次點擊**都在兌現的東西，放前期正是為了補這條曲線。
           ⚠ 舊 Lv5「引路星」的效果（魂之歸所後延續連擊增傷 15 秒＋指引）**整顆退場**
             （Ray：「先不用，本來就是湊數的」）—— 連擊延續的**基礎那 10 秒仍在**
             （卡上的 `comboKeepSeconds`），沒有一起消失。 */
        { star:'Asellus Borealis', skill:'install',  name:i18nT('引路星'),
          desc:i18nT('失誤一次不受擊，點擊正確就重置。並在聖徒化期間全程指引下一格。'),
          /* `missGuard` ＝容錯本體（實作見 `partner.tryMissGuard` ／ `combat.tap`）；
             `saintHint` ＝聖徒化全程指引（舊「端首星」的那一半，搬過來合併）。
             ⚠ 被吃掉的那一次**盤面與評價都不算**（Ray：「留著，她就是衝評價女神，
               這是最開始我給她的定位」）、而且**連擊不斷**。 */
          missGuard:1, saintHint:1 },
        { star:'Nahn', skill:'active',               name:i18nT('探覓星'),
          desc:i18nT('發動彈雨傾洩可回復魂之歸所的使用次數。'),
          /* ver -1014（Ray 交卡）：舊效果（單場無傷擊殺回填聖徒化）搬到 Lv5「端首星」。
             ⚠ 回填的是**主動技的次數**（`state.partnerActiveUsed`）——
               掛在雙槍破防真的發動那一刻（`weapon.activateDual`），那是唯一的入口。 */
          brReloadActive:1 },
        { star:'Tegmine', skill:'passive',           name:i18nT('堅殼星'),
          desc:i18nT('獄門天鎖的十秒免傷期間，每次射擊回復最大體力 5%。')
              +i18nT('反擊一次算一發，聖徒化期間不作動。'),
          /* `guardHealPct` 是**增量**：卡上 0.02 ＋ 這裡 0.03 ＝ 5%。
             ⚠ 「單局一次」＝**即死防禦本身**一局一次（Ray 確認）——
               那正是 Lv1~6 的基礎行為（Lv7 的蟹生星才放寬成一場一次），
               所以這一格不必再寫一次那個限制。
             ⚠ `guardHealCounter` ＝副武器反擊也算一發（**一次反擊算 1 hit**，
               不是每一顆子彈各算一次）。
             ⚠⚠⚠ **聖徒化／惡夢化期間這個回血一律失效**（ver -973，Ray 定案：
               「那就讓堅殼星的回血效果在聖徒化期間失效吧」）—— 那兩條血條是
               倒數槽，回血＝把自己推向 OBE。會撞在一起是因為**反擊在聖徒化期間
               打得出來**（另外三種射擊在 `tap` 就被分流給 saint 了，碰不到）：
               即死防禦接住 → 10 秒窗開著 → 立刻右滑進聖徒化，那幾秒的每一次反擊
               都會推槽。守門在 `combat.shotHeal()` 一支（鐵律 8）。 */
          guardHealPct:0.05, guardHealCounter:1 },
        { star:'Guisuyi', skill:'install',           name:i18nT('端首星'),
          desc:i18nT('單場無傷擊殺即回復聖徒化熔斷；同場戰鬥內不可連續使用。同戰役的次場戰鬥生效。'),
          /* ver -1014：由 Lv3「探覓星」搬過來（效果一個字沒改，只換星位）。
             ⚠ 用字統一成「**熔斷**」（Ray：「聖徒跟夢魘用字都是熔斷」）——
               聖徒化推滿與夢魘化抽乾是同一件事的兩端，兩邊同一個詞。 */
          saintReload:1 },
        { star:'Acubens', skill:'install',           name:i18nT('斷鉗星'),
          desc:i18nT('聖徒化時體力降至 1。'),
          /* 聖徒化的長度＝倒數槽從**當下血量**推到滿要多久，所以血越少撐越久
             （抬頭那句「血越少持續時間越長」）。這顆星把它推到極限。
             ⚠ 走 `combat.setPlayerHpRatio(0)`（下限夾 1 HP，既有語意）。 */
          saintStartHp1:1 },
        { star:'Yuyu', skill:'passive',              name:i18nT('蟹生星'),
          desc:i18nT('獄門天鎖於同場戰役內的每一場戰鬥都可發動一次。'),
          /* ＝ver -888 那條「每換一隻怪 reload」，現在是這一級的獎勵。
             ⚠ 九星「方舟」（無傷擊殺回復被動）與它**是兩件事**，照舊各自生效。 */
          guardPerEnemy:1 },
        { star:'Asellus Australis', skill:'install', name:i18nT('負行星'),
          desc:i18nT('聖徒化時間不受到敵方攻擊減少。'),
          /* ══⚠⚠⚠ **ver -988：Lv8 與 Lv9 的效果對調**（Ray 定稿）══
             星名與順位不動，換的是**效果**：這一顆現在是「受擊不推進倒數槽」
             （-987 之前在 Lv9 終焉星）。
             ⚠ 只擋**敵方攻擊**（含格擋那一半）；點錯與反應逾時照舊推進 ——
               那兩支在 `saint.js` 自己叫 `saintAdvance`，守門在
               `combat.enemyAttack` 的聖徒化分支。 */
          saintNoHitAdvance:1 },
        { star:'Tarf', skill:'install',              name:i18nT('終焉星'),
          desc:i18nT('聖徒化期間的攻擊可小幅延長爆發時間。'),
          /* ══⚠⚠⚠ **ver -988：與 Lv8 對調**（Ray 定稿）══ 這一顆現在是
             「每一發射擊延長倒數」（-987 之前在 Lv8 負行星）。
             聖徒化期間血條＝倒數槽，**扣血＝延長**：每發扣 `playerMax` 的 1%
             （走 `combat.drainPlayer`，下限夾 1 ＝不會歸零）。
             ⚠⚠ **「第 2 Hit 開始」數的是「這一段聖徒化的第幾發」**（ver -1016 修）——
               -988~-1015 寫成 `state.combo>=2`，而 `combat.enemyAttack` 一律把連擊
               歸零（ver -522「只要受擊就歸 0」，聖徒化期間照樣跑）。碰到高頻攻擊的怪
               （鹿主）連擊永遠停在 0~1，**這顆星整個沒作動**（Ray：「終焉星效果
               沒發動啊」「被鹿主打得迷迷冒冒」）。現在用 saint 自己的射擊計數。
             ⚠⚠ **ver -1019 加倍：0.01 → 0.02**（Ray：「終焉星不夠強，加倍看看」）。
             ⚠ 匯率備忘：被動推進每 100ms 是 `playerMax×0.01`，所以 0.02 ＝
               **一發抵銷 200ms**，要 5 發/秒才打得平。
               2 發/秒 → 約 17 秒；2.7 發/秒 → 約 22 秒；4 發/秒 → 約 50 秒。
             ⚠ **它不會變成永動機**：聖徒化的終點有兩個 —— 槽推滿（熔斷）**或
               16 格點完（Maximum Burst）**。點得越快越早清完盤，所以「快到打平」
               那個人根本撐不到那裡就結束了。延長只在你被打斷、變慢的時候有意義，
               而那正是需要它的時候。 */
          saintDrainPct:0.02 },
      ],
      /* ══⚠⚠⚠ 安雅（ver -974，Ray 交卡）—— **雙子座九星** ══════════════════
         > 「夢魘降臨是以現有血量回扣倒數到 hp1 的時候熔斷，13 秒夢魘期間所有反擊
         >   命中都是 100%，普攻 combo 增益無上限。夢魘期間成功清完所有格子玩家 HP
         >   會回到發動夢魘時的值，失敗的話 OBE 也就是 hp 被扣到 1。
         >   主動技夢境破碎可以在夢魘期間發動，效果是依夢魘期間清除的格數比例對敵
         >   一次性產生敵最大 hp 25％ 的傷害。
         >   **被動技：完美反擊後 10 秒間普攻加倍。反擊命中 100%。**」

         ⚠⚠⚠ **這張卡推翻了三條舊規則**（舊註解會騙人，見各處的 ver -974 標註）：
           · ver -740「明晰之夢期間任何反擊都算完美反擊，傷害跟評價都是」
           · ver -959「惡夢化期間三帶一律紅圈」
           · ver -897「16 格點完不出 MB，直接出夢境粉碎」
         ⚠⚠⚠ **反擊現在是三件事，分開處理**（Ray：「只有攻擊力走紅圈，判定還是
           分色。命中則是技能霸王條款覆蓋」）：
             · **判定**（免傷／算不算完美反擊／折秒／硬直／教學通知）＝**玩家真的
               點到哪一帶**，技能不再覆蓋它
             · **命中**＝技能可以霸王條款壓成 100%
             · **攻擊力**＝技能可以把它抬到橘圈／紅圈（就是這一族星在賣的東西）
           判定只有 `defense.resolveThreat` 一支（鐵律 7），三者都在那裡分流。

         ⚠ `counterAtk`／`burstAtk` 是**階數**（girlBonus 會加總）：1＝橘圈攻擊力、
           2＝紅圈攻擊力。所以 Lv4 寫 1、Lv7 再寫 1（累計 2），不要寫絕對值。
         ⚠⚠ **`skill` ＝這一顆強化的是哪一招**（ver -990，Ray：「在技能表裡也要標色」）：
           `install`（變身，金）／`passive`（被動，淡藍）／`active`（主動，淡紅）——
           顏色與搭檔卡上那三行同一套（值在 CSS，鐵律 1）。
           ⚠ 兩顆是**判斷題**（Ray 沒明說，跟著「敘述裡先出現哪一招」歸）：
             索菈娜的「地弓星」（破防彈雨的攻擊力 → 歸主動，因為主動技就是直接進 BR）
             與「海宣星」（戰吼發動時回填主動技 → 歸被動，因為觸發的是戰吼）。 */
      anya: [
        { star:'Pollux', skill:'install',          name:i18nT('拳鬥者星'),
          /* ⚠ ver -1012（Ray：「我記得夢魘化好像也會加普攻，拿掉」）：
             這顆星只加**反擊** —— 盤面點格那一份（`saint.nightmareTap`）已經拿掉。
             安雅的定位是反擊，普攻加成是白給的。 */
          desc:i18nT('夢魘化期間反擊攻擊力提升至 120%。'),
          /* 只在**夢魘化期間**生效。普攻在 `saint.nightmareTap`、反擊在
             `weapon.weaponCounter` 的 `scale`（各自唯一的計算點，鐵律 7）。 */
          niDmgMul:0.20 },
        { star:'Castor', skill:'active',          name:i18nT('築壩者星'),
          desc:i18nT('夢境粉碎發動後追加 10 秒反擊增益，並全程指引下一格。'),
          /* 那扇窗的擁有者是 `partner`（`burstBuffUntil`）—— 與生命歸還那扇窗
             同一個形狀。⚠ 這裡**只抬攻擊力**，不壓命中（卡上沒說）。 */
          burstBuffSec:10, burstAtk:1, burstHint:1 },
        { star:'Alhena', skill:'install',          name:i18nT('烙印星'),
          /* ⚠ Ray 的定稿這一句寫成「回填**聖徒化**」—— 那是諾薇兒的招，已確認是筆誤
             （「是筆誤，改夢魘化」），照實作寫成夢魘化。措辭比照諾薇兒的探覓星。 */
          desc:i18nT('連續三次完美反擊即回復夢魘化熔斷；同場戰鬥內不可連續使用。同戰役的次場戰鬥生效。'),
          /* ＝既有的 `passive.reloadStreak`（ver -887），ver -974 起收成這一級的獎勵
             （同諾薇兒探覓星的作法，Ray：「收」）。守門走卡上的 `reloadNeedStar`。
             ⚠ 「連續三次**紅圈**」數的是 `realGrade` —— 靠技能算成紅圈的不算
               （ver -887 就定了）。判定分色之後這件事更單純：兩個等級現在一樣。 */
          niReload:1 },
        { star:'Tejat', skill:'passive',           name:i18nT('赤足星'),
          desc:i18nT('清醒夢延長為 10 秒。清醒夢與夢魘化期間的反擊威力升一階：黃圈打橘圈傷害、橘圈打紅圈傷害、紅圈全暴擊。'),
          /* `lucidSec` 是**增量**：卡上的 10 ＋ 5 ＝ 15 秒。 */
          lucidSec:5, counterAtk:1 },
        { star:'Mebsuta', skill:'active',         name:i18nT('赤爪星'),
          desc:i18nT('連續十次反擊成功（不限圈色）即回填夢境粉碎。'),
          /* ══ ver -1778 改（Ray：「赤爪星改成連續十次反擊成功（不限圈色）回填主動技」）══
             舊效果（夢境破碎後的反擊增益再升一階，`burstAtk:1`）退場 —— 升階改由赤足／鐵蹄統一管。
             「成功」＝那一次**真的開火**（任何一圈；拉栓中、該圈不反擊、整顆挨打都算中斷）。
             計數在 `partner.onCounterResult`（state.counterStreak，跨場累積、換局歸零）。 */
          counterReloadActive:10 },
        { star:'Propus', skill:'install',          name:i18nT('前引星'),
          desc:i18nT('夢魘化發動時體力先回滿，發動時間最大化。'),
          /* 夢魘化的長度＝從**發動當下的血**以固定速率抽到 1（滿血＝`maxSec`），
             所以血少就比較短 —— 這顆星把起點拉回滿血＝一律撐滿 13 秒。
             ⚠ 「從滿 HP 開始算」只有「**真的把血灌滿再抽**」這一個讀法能自洽：
               不灌血而用滿血的斜率去抽，會提早見底，比原本還短。 */
          niFullStart:1 },
        { star:'Alzirr', skill:'passive',          name:i18nT('鐵蹄星'),
          desc:i18nT('清醒夢延長為 15 秒。反擊威力再升一階：黃圈打紅圈傷害、橘圈全暴擊、紅圈兩倍傷害。'),
          /* 攻擊力與赤足星累計＝2（紅圈）。**秒數也再 +5**（ver -994）：
             5 →（赤足星）10 →（這一顆）15 —— 定稿的兩句都寫了「延長為」。
             ⚠ 中文名「鐵蹄星」由 Ray 定（ver -995）—— 他的卡上這一顆原本只有西文
               星名與「被動技升級」，我一度暫填成「蹄鐵星」，已更正。 */
          lucidSec:5, counterAtk:1 },
        { star:'Wasat', skill:'active',           name:i18nT('界心星'),
          desc:i18nT('夢境粉碎若在夢魘化期間最後一格時發動，一次給與敵人最大體力的 30% 傷害。'),
          /* 取代比例算法的那一發（比例算到 15/16 也只有 23.4%）。
             ⚠ 「打不死」的下限（`burstFloor`）照舊 —— 那是另一條規則。 */
          burstLastCell:0.30 },
        { star:'κ Geminorum', skill:'install',     name:i18nT('孿生星'),
          desc:i18nT('夢魘化期間發動反擊先消耗破防計，破防計耗盡才開始消耗體力。'),
          /* ══⚠⚠⚠ ver -1012（Ray 定案）：整顆換掉 —— 舊效果是「反擊讓抽血減緩
             0.5 秒」（`niCounterPauseSec`），那是**在補她已經最強的地方**。
             現在它是「**先付破防、再付命**」：霸王條款那一發反擊的代價
             （`tuning.nightmare.forcedCounterSec`，1 秒）改成**先從破防計扣**，
             扣完了才開始扣倒數槽。
             · 值 ＝ 一次反擊扣掉**多少比例的破防計**（0.3333 ＝ 1/3 表）——
               Ray：「滿表讓她多扛三次反擊就很多了，一次約扣 1/3」。
             · 抽的是**次數**不是傷害：三刀十刀都一樣，那是「用了幾次外掛」。
             ⚠⚠ **夢魘化期間破防計只減不增**（ver -1012 的全域規則，見
               `combat.addEnergy`）—— 所以那 100 點是**進場前存好的彈藥**，
               玩法變成「我要不要先攢滿再開」。累積的話就是共鬥 -1005 那個永動機。 */
          niCounterEnergy:0.3333 },
      ],
      /* ══⚠⚠⚠ 索菈娜（ver -976，Ray 交卡）—— **射手座九星** ══════════════════
         > 「獵手的共鬥：以現玩家累積的破防值，最大進行 12 秒的全自動反擊。
         >   玩家受擊會扣一秒（失誤或延時）。**初始為黃圈的攻擊力，命中都是 100%**。
         >   被動技：獵手的戰吼，**連 5 盤**完美清盤增加 10 秒的破防值累積量 200%。
         >   主動技：共鬥期間以外，可無視破防值立即進入破防彈雨。」

         ⚠⚠⚠ **這張卡推翻了被動的兩段式**（ver -837／-894 的「連 3 發動／連 5 再發動
           ＋重置共鬥」）—— Ray：「換成卡上的，被動語音改輪播」。現在是**單段**：
             · 基礎＝連 **5** 盤（Lv5「箭頭星」降為 3 盤）
             · reload **主動技** → Lv2「海宣星」
             · reload **共鬥**   → Lv7「聚落星」（改掛在主動技發動時）
           「共鬥再開 FANGS RELOAD」那張臉與語音**搬到 Lv7 那一發**（素材不浪費）。
         ⚠⚠⚠ **共鬥的飛刀改吃副武器的帶位攻擊力**（Ray：「以玩家現裝備的副武器
           攻擊力為準，步槍一樣 nerf 50%，**演出不變**」）：飛刀的動畫、音效、
           三段時序一個字都沒動，只有**傷害的來源**換了。
         ══⚠⚠⚠ **ver -1012（Ray 定案）：飛刀的傷害改成「三刀合計＝一次普攻」** ══
           > 「自動反擊的威力改成 3 刀＝1 普攻。獵弓星跟天弓星改成反擊威力
           >   +50% 跟 +100%，共 150% 就好」
           **理由是分工不是數字**：安雅賣的是「反擊」，索菈娜賣的是「你不用管圈」——
           飛刀的價值在**自動**，不在傷害。它一強就變成「自動打贏」，而且那份傷害
           **不收技術費**（安雅的反擊要玩家點得到圈，這個不用）。
           · 基底 ＝ `combat.hitDamage()`（一次普攻，唯一的計算點，鐵律 7）
           · 獵弓星 +50%／天弓星 +100% → 滿星 ×2.5
           ⚠ ver -976 的「以副武器在那一帶的攻擊力為準」整條退場：帶位（`coopAtk`）、
             改裝、`weaponBand` 都不再參與 —— 連帶「萊福槍 nerf 50% 自動成立」
             那一句也不再適用（飛刀根本不看武器了）。 */
      sorana: [
        { star:'Kaus Australis', skill:'active',  name:i18nT('地弓星'),
          desc:i18nT('彈雨傾洩的攻擊力提升至 120%。'),
          /* 「破防攻擊力」＝雙槍破防（Bullets Rain）那一段的每一發。
             唯一的計算點在 `combat.tap` 的 `dualWield` 分支。 */
          brDmgMul:0.20 },
        { star:'Alnasl', skill:'passive',          name:i18nT('箭頭星'),
          desc:i18nT('獵手的戰吼發動條件由連續5盤完美清盤降低為3盤。'),
          /* 減量寫在星上（5 − 2 ＝ 3）：門檻的真相仍是卡上的 `passive.streak`。 */
          roarStreakCut:2 },
        /* ⚠ ver -1778：② 與 ⑤ 對調（Ray：「海宣太便宜了，海宣＋箭頭基本就永動了」）—— 海宣（回填主動技）改 3 份、箭頭（戰吼 3 盤）改 1 份。 */
        { star:'Ascella', skill:'active',         name:i18nT('曳弦星'),
          desc:i18nT('獵手的智慧發動後追加 10 秒破防值累積量 200%。'),
          /* 與戰吼**同一個執行體**（`partner.fireEnergyBuff`，鐵律 8）：
             倍率照卡上的 `passive.energyMul`，這裡只給秒數。 */
          activeEnergyBuffSec:10 },
        { star:'Kaus Media', skill:'install',      name:i18nT('獵弓星'),
          /* ⚠ ver -1012 起兩顆星的**數字不同**（+50% / +100%），所以文案也分開寫了
             —— -976~-1011 那條「兩顆一字不差是刻意的」已不再適用（那時是帶位制，
             刻意不對玩家講橘圈／紅圈）。加成走 `prog.girlBonus` 累加：滿星 ×2.5。 */
          desc:i18nT('獵手的共鬥期間，自動反擊威力提升 50%。'),
          coopCounterMul:0.5 },
        { star:'Nunki', skill:'passive',           name:i18nT('海宣星'),
          desc:i18nT('獵手的戰吼發動時，可再次使用獵手的智慧。'),
          /* ⚠ 「5 盤」是**戰吼的門檻**不是另一個數字 —— 點了箭頭星之後就是 3 盤
             （鐵律 7：門檻只有 `passive.streak` 減去 `roarStreakCut` 一處在算）。 */
          roarReloadActive:1 },
        { star:'Kaus Borealis', skill:'install',   name:i18nT('天弓星'),
          desc:i18nT('獵手的共鬥期間，自動反擊威力再提升 100%。'),
          coopCounterMul:1.0 },
        { star:'Albaldah', skill:'active',        name:i18nT('聚落星'),
          desc:i18nT('主動技發動同時回填獵手的共鬥。同一場戰鬥可連續使用。'),
          /* 與海宣星串成一個循環：戰吼 → 回填主動技 → 主動技 → 回填共鬥。
             ⚠ 「單場可連續使用」是這個循環的**結果**，不是另一條規則 ——
               不必再開一個「共鬥不限次數」的旗（那會讓兩處各說一次）。 */
          activeReloadCoop:1 },
        { star:'Eta Sagittarii', skill:'install',  name:i18nT('射手星'),
          desc:i18nT('獵手的共鬥最大持續時間延長。'),
          /* 增量：卡上的 `coop.baseSec` 12 ＋ 3 ＝ 15。
             ⚠ 實際秒數仍照破防值換算（`baseSec × 破防值/100`）—— 這顆星抬的是**上限**。 */
          coopSec:3 },
        { star:'Phi Sagittarii', skill:'install',  name:i18nT('獵手星'),
          desc:i18nT('獵手的共鬥期間可累積之破防值，延長爆發時間。'),
          /* 「每一 hit 可增加破防值，即延長共鬥時間」—— 共鬥期間本來就照常
             `addEnergy`（共鬥不是盤面模式，玩家照樣點盤），這顆星把**那一份增量**
             即時換算成秒數（同一條匯率：`baseSec/100` 秒 per 點）。
             ⚠ 所以**不必發明一個「每 hit 幾點」的數字**（鐵律 1：Ray 沒給就不要編）
               —— 用的就是既有的每擊破防量。 */
          coopEnergyTime:1 },
      ],
    },
  },

  /* ------------------------------------------------------------------ *
   *  三、監察官（Inspector）— 結算畫面角色（框架預留，之後接）
   * ------------------------------------------------------------------ */
  /* ------------------------------------------------------------------ *
   *  載入畫面教學 Hint（監察官口吻,冷冷的大姐姐）
   *  隨機不重複輪播:整句淡入 0.4s → 停 5s → 淡出換下一句(不用打字機)。
   *  展示參數見 tuning.loadingHintHoldMs / loadingHintFadeMs。
   * ------------------------------------------------------------------ */
  loadingHints: [
    i18nT('反擊武器的有效攻擊時間各不相同,可別手忙腳亂了。'),
    i18nT('太早反擊的話,雖然安全,但傷害很有限。'),
    i18nT('越是危機時刻聖徒化的價值越高,覺得撐不住了的話就別猶豫。'),
    i18nT('好好與搭檔配合,戰鬥也能更加輕鬆的吧?'),
    i18nT('連擊會讓子彈越來越痛。手停下來的那一刻,一切歸零。'),
    i18nT('猶豫太久,敵人可不會站著等你。指尖別停。'),
    i18nT('按錯一格,代價是血。看清楚,再出手。'),
    i18nT('連續命中能磨利你的暴擊。失手一次,就從頭來過。'),
    i18nT('紅圈收得越小,反擊的價值越高。賭不賭,你自己決定。'),
    i18nT('防住了不代表沒事——半傷,也是傷。'),
    i18nT('計量表滿了就別捨不得,那雙槍是替你保命用的。'),
    i18nT('乾淨俐落地打出一輪,敵人的架勢就更容易崩潰。'),
    i18nT('聖徒化中受的每一擊,都在把你推向深淵。'),
    i18nT('能撐到聖徒化的最後一槍,就再多送他兩成的痛苦。'),
    i18nT('敵人倒下後的三秒,是追加審判的時間。別浪費。'),
    i18nT('傷痕太多的話,我給的評價可不會好看。'),
  ],

  /* 監察官（inspectors：芙蕾雅／璐娜莉亞／讀取頁的蕾娜）、defaultInspector、bossInspector、loadingHost 已撤（ver -3133，挑戰回收；讀取頁說明者 -3111 已拿掉）。 */
  /* 開機那一頁（第一個預載）要不要放說明者立繪與提示輪播（ver -3111，Ray：「fraya就是開頭第一個預載而已 拿掉就好 提示文字也拿掉」）。
     false＝只剩讀取本身。⚠ 飛行頁自己的讀取頁是第二份（flight/index.html 的 BOOT_HOST.before＝null），兩邊互指。 */
  bootLoaderHost: false,

  /* ------------------------------------------------------------------ *
   *  三之四、教學關卡（tutorial）— 首次出陣時插入的對話教學
   *  ------------------------------------------------------------------
   *  首次判定：localStorage[storageKey]；「看完」或「跳過」都記為已看，
   *  之後出陣一律直接進正常戰鬥。中途按退出回主選單＝不算看過。
   *  型態：穿插式——教學就是一場真實戰鬥，打到 steps[].trigger 對應節點
   *  即暫停插入對話（不計時/敵不攻擊/無延時懲罰/不可點盤面與反擊），
   *  講完繼續打。可觸發節點（由 combat/defense 於該節點通知 tutorial）：
   *    'battleStart' ＝開戰首盤載入後（延遲 startDelayMs 讓戰鬥畫面先浮現）
   *    'threat'      ＝敵人首次生成大絕紅點時（紅點凍結於畫面上講解）
   *    'board:N'     ＝第 N 盤（0-based）載入時
   *  lines[].who 對應 cast 鑰匙；cast[].side 決定立繪自左或右移入。
   *  ⚠ 台詞為佔位稿，之後定稿改這裡即可（資料/程式分離）。
   * ------------------------------------------------------------------ */
  /* ------------------------------------------------------------------
   *  舞台幾何：立繪取景的共用常數（ver -365，鐵律 7「一個量只有一個計算點」）
   *  ------------------------------------------------------------------
   *  ⚠⚠ 這三個數字**劇情頁與戰鬥教學共用**。以前兩邊各寫一份（`0.56` 出現在
   *    story.js 與 tutorial.js、`44/10` 也是），於是「同一把尺」得靠人記得改兩處 ——
   *    正是鐵律 7 列舉的那類坑。現在只有這裡是計算點，兩邊都讀它。
   *  ⚠ CSS 那邊仍有對應值（`#storyStage{--story-top:56%}`、`.corner-btn{44px}`、
   *    `#storyExit{top:…+10px}`）—— CSS 讀不到 JS，所以那是**必須存在的第二處**：
   *    照鐵律 7 的但書，兩邊註解互指，改一邊一定要改另一邊。
   */
  castStage: {
    topRatio: 0.56,   // 立繪區佔視口高的比例 ＝ style.css 的 `#storyStage{--story-top:56%}`
    btnTop:   10,     // 角落鈕距容器頂 ＝ style.css 的 `#storyExit/#exitBtn{top:…+10px}`
    btnH:     44,     // 角落鈕高       ＝ style.css 的 `.corner-btn{height:44px}`
    /* ══⚠⚠ 原則「戰鬥中對話立繪尺寸」（ver -878，Ray：「鹿主完成變身後恢復角色
       立繪，稍小一點，並列入原則『戰鬥中對話立繪尺寸』」「從鹿主出現時立繪就採
       戰鬥中對話立繪尺寸」）══ 敵人在畫面上的對話（戰鬥內對白、劇情頁的中景敵
       cgBack 在場）立繪一律乘這個縮小比 —— 人讓一點位給怪，怪才是那一幕的主體。
       單一真相（鐵律 7）：兩個消費者都讀這裡 ——
         · modules/tutorial.js sizePortrait（戰鬥內對白，永遠適用）
         · modules/story.js castLayout（stageCgBack 非空＝中景有敵人時）
       0.85 是暫定值，Ray 說了算。 */
    battleTalkScale: 0.85,
  },

  /* ------------------------------------------------------------------
   *  道具（ver -358）
   *  ------------------------------------------------------------------
   *  ⚠ 資料/程式分離（鐵律 1）：**所有道具都定義在這裡**，程式只認 id。
   *    來源有三條（戰鬥後獲取、商店購買、劇情取得），全部經 `script/inventory.js`
   *    的 `add()` 進道具欄 —— 不要有第二個地方記「玩家有什麼」。
   *  ⚠ 分類固定五種（Ray 指定）：道具 / 武器 / 素材 / 裝備 / 特殊。
   *    `cat` 只能是 `catOrder` 裡的鍵；驗稿與 UI 都按這個順序排。
   *  ⚠ 名稱先寫在這裡（中文）。要多語系再搬進 i18n —— 但**鍵名（id）永遠是英數**，
   *    存檔存的是 id，改名不會動到存檔。 */
  items: {
    /* ⚠ `charm`（ver -699）＝**強化護符**：掛在主武器兩支槍的掛件槽上（見 `mainGun`）。
       ver -2505 起 C01–C13 十三張已接（見下一段）；效果的計算點只有 combat 的 `charmSum` 那一組，
       要新效果就在那裡加，**不要另開第二個計算點**。 */
    /* ══ 迦尼米德雙槍・掛飾（ver -2505，Ray 定的 `掛飾_增益草案.xlsx`）══
       ⚠ `charm` 裡的數字一律是**增益量**（不是倍率）：0.08＝+8%。全部乘上 `charmScale`（＝表頭的全域係數）。
       ⚠ 條件與門檻不縮放：`charmTune`、C03 的「不顯示下一格」、C09 的「必爆」。
       ⚠ 計算點只有 combat 一處（`charmSum`，鐵律 7）。圖示 `icon` 在 resources/item/charm/。 */
    charmScale: 1,
    charmTune: { fastSecPerCell: 0.8, streakMax: 5 },   // 快速清盤的基準＝盤格數 × 0.8 秒（閃電徽章／銀色秒針共用）；秒針最多 5 層
    catOrder: ['item','weapon','charm','material','food','treasure','equip','special'],
    catName:  { item:i18nT('道具'), weapon:i18nT('武器'), charm:i18nT('護符'), material:i18nT('素材'), food:i18nT('食材'), treasure:i18nT('寶物'), equip:i18nT('裝備'), special:i18nT('特殊') },
    /* ⚠ `price`＝**市價**（買進的價）。賣出價由 `shop.sellRate` 折算（Ray：買收價為物價 50%）
       —— 一個道具只寫一個數字，折扣是店家的事，不是道具的屬性（鐵律 7 的精神）。
       ⚠ 沒寫 `price` 的道具**不能買也不能賣**（劇情道具、任務物品都該如此）。
       ⚠ `use`＝使用效果（目前只有恢復體力的數值；戰鬥外的使用系統還沒做，先把資料放著）。 */
    defs: {
      /* 掛飾 C01–C13（ver -2505）：效果文字＝Ray 原文；數值＝增益草案（表頭係數＝`charmScale`）。取得途徑未定。 */
      charm_C01: { name:i18nT('破碎的懷錶'), cat:'charm', icon:'resources/item/charm/charm_C01.webp', charm:{ lastHitPerSec:0.04, lastHitCap:0.5 }, desc:i18nT('清盤時間越長，該盤最後一擊傷害越高') },
      charm_C02: { name:i18nT('閃電徽章'), cat:'charm', icon:'resources/item/charm/charm_C02.webp', charm:{ fastPerSec:0.08, fastCap:0.5 }, desc:i18nT('清盤速度越快，該盤最後一擊傷害越高') },
      charm_C03: { name:i18nT('雙槍手徽章'), cat:'charm', icon:'resources/item/charm/charm_C03.webp', charm:{ extraShotDmg:0.5 }, desc:i18nT('每次點擊額外發射一發隨機射擊；盤面不再顯示下一格提示') },
      charm_C04: { name:i18nT('破甲吊墜'), cat:'charm', icon:'resources/item/charm/charm_C04.webp', charm:{ energyMul:0.15 }, desc:i18nT('破防值累積速度增加') },
      charm_C05: { name:i18nT('紅寶石耳墜（左）'), cat:'charm', icon:'resources/item/charm/charm_C05.webp', charm:{ critRate:0.1 }, desc:i18nT('爆擊率增加') },
      charm_C06: { name:i18nT('紅寶石耳墜（右）'), cat:'charm', icon:'resources/item/charm/charm_C06.webp', charm:{ critDmg:0.2 }, desc:i18nT('爆擊傷害增加') },
      charm_C07: { name:i18nT('黃銅彈吊飾'), cat:'charm', icon:'resources/item/charm/charm_C07.webp', charm:{ dmgMul:0.08 }, desc:i18nT('普攻攻擊力增加') },
      charm_C08: { name:i18nT('自信家徽章'), cat:'charm', icon:'resources/item/charm/charm_C08.webp', charm:{ dmgByEnergy:0.3 }, desc:i18nT('破防值越高，普攻傷害越高') },
      charm_C09: { name:i18nT('復仇手鍊'), cat:'charm', icon:'resources/item/charm/charm_C09.webp', charm:{ revengeCrit:1, revengeCritDmg:0.1 }, desc:i18nT('受到攻擊後，下一次普通攻擊必定爆擊') },
      charm_C10: { name:i18nT('幸運彈殼'), cat:'charm', icon:'resources/item/charm/charm_C10.webp', charm:{ critEchoRate:0.2, critEchoDmg:0.5 }, desc:i18nT('爆擊時有機率追加一次攻擊') },
      charm_C11: { name:i18nT('褪色軍牌'), cat:'charm', icon:'resources/item/charm/charm_C11.webp', charm:{ dmgByLowHp:0.4 }, desc:i18nT('生命值越低，普攻傷害越高') },
      charm_C12: { name:i18nT('銀色秒針'), cat:'charm', icon:'resources/item/charm/charm_C12.webp', charm:{ streakDmg:0.05 }, desc:i18nT('連續快速清盤，逐盤增加攻擊力') },
      charm_C13: { name:i18nT('黑曜石戒指'), cat:'charm', icon:'resources/item/charm/charm_C13.webp', charm:{ cleanLastHit:0.4 }, desc:i18nT('清盤零失誤時，最後一擊傷害增加') },
      /* ══⚠⚠ **薇拉馮德家的紋章**（ver -661，Ray 指定）══════════════════════
         「讓主角身上永遠有一個，數量無限，賣一次得錢 1000 元」。
         ⚠ `always:true` ＝ 它是道具**定義**的性質，不進道具欄的帳
           （不必存、不必清、賣掉不會變少）—— 見 script/inventory.js 的說明。
         ⚠ `sellValue` ＝**絕對值**（1000），不走 `shop.sellRate` 折算：
           Ray 說的是「賣一次得 1000」，不是「市價 2000 打五折」。
         ⚠ 沒有 `price` ＝ 商店不會拿出來賣（那是他家的東西）。 */
      /* ══⚠⚠⚠ **《戰鬥紀錄》—— 逐角色**（ver -1132，Ray：「每一次升級會產生一份
         特殊道具『戰鬥紀錄』」「戰鬥紀錄要分角色喔」）══════════════════════════
         她升一級就入袋一份（`progress.addGirlExp` 那個唯一的發放點），
         拿去整備頁的技能表點亮她的星（成本見 `girls.starCost`）。
         ⚠⚠ **名字不寫死**：只標 `girl:'<key>'`，顯示名由 `inventory.nameOf` 用
           `partners[key].name` 組成「<她>的戰鬥紀錄」（鐵律 7：她的名字只有一處）。
         ⚠ 沒有 `price`／`sellValue` ＝**不能買也不能賣**（那是她的東西，不是貨）。
         ⚠ `cat:'special'` ＝道具欄的「特殊」頁籤（`catOrder` 已有這一格）。 */
      rec_nouvelle: { girl:'nouvelle', cat:'special', desc:i18nT('與她並肩作戰的紀錄。整理之後，能看出下一步該練什麼。') },
      rec_anya:     { girl:'anya',     cat:'special', desc:i18nT('與她並肩作戰的紀錄。整理之後，能看出下一步該練什麼。') },
      rec_sorana:   { girl:'sorana',   cat:'special', desc:i18nT('與她並肩作戰的紀錄。整理之後，能看出下一步該練什麼。') },
      /* ══⚠⚠⚠ NIEM（ver -1186，Ray 交稿）══════════════════════════════════════
         > 蕾：「『神經介面擴張模組』。簡單來說，可以提升人的認知能力。」「太古文明的遺產。」
         遺蹟啟動的產物：每啟動一座拿一份，用在**一位女角**身上提升她的飛行能力
         （對應表在 `girls.niem`）。
         ⚠ 沒有 `price`／`sellValue` ＝**不能買也不能賣**（同戰鬥紀錄：那不是貨）。
         ⚠ `cat:'special'` ＝道具欄的「特殊」頁籤。
         ⚠⚠ **前文的「通用輸入介面」已正名為 NIEM**（Ray 指定，木雅克那一段也改了）
           —— 同一個東西只有一個名字（鐵律 7 的精神）。 */
      niem: { name:'NIEM', cat:'special',
              use:{ niem:true },          // ← 道具欄長「使　用」（見 loot.bagListHtml）
              desc:i18nT('神經介面擴張模組。太古文明的遺產，能擴張使用者的認知能力。') },
      verafond_crest: { name:i18nT('薇拉馮德家的紋章'), cat:'item', sellValue:10000, always:true,   /* ver -859：Ray 改 10000 */
                        desc:i18nT('薇拉馮德家的家徽。同樣的東西他身上似乎總還有一個。') },
      /* ══ 公會硬幣（ver -2964，Ray 交稿：帝都公會賞金獵人戰之後，獵人彈給主角的那一枚）══
         公會專用的貨幣，只拿去公會的「聖遺物」換封印盒（規則見下面的 `relicBox`）。
         ⚠ 名字是**暫定**（等 Ray 定）。⚠ 沒有 `price`／`sellValue` ＝不能買也不能賣。 */
      guild_coin: { name:i18nT('公會硬幣'), cat:'special',
                    desc:i18nT('賞金獵人公會專用的貨幣。可以在公會換取封印盒裝的聖遺物。') },
      saint_claw_low: { name:i18nT('聖徒之爪（低品質）'), cat:'material', price:24,
                        desc:i18nT('從訓練用聖徒上剝下來的爪。質地脆，勉強能當研磨材。') },
      /* 巨型蜈蚣的掉落（ver -423，Ray 的卡）。⚠ **價格是我填的**（卡上沒寫）——
         照既有素材的量級：常見的 6~8、稀有的 24 以上。要改直接動這裡。 */
      /* ══ 夏爾森林狩獵食材（ver -858，Ray 交稿）══ 森林戰鬥的掉落（掉落表
         等森林敵卡到了再接）；獵人謝尼每日收一種换獎勵（script/town.js 的
         svHunterTrade）。⚠ 價格是我擬的草案。 */
      meat_lynx:  { name:i18nT('山貓腿肉'), cat:'food', food:'meat', price:60,  desc:i18nT('緊實的山貓腿肉。烤過之後香氣四溢。') },
      meat_boar:  { name:i18nT('山豬腹肉'), cat:'food', food:'meat', price:80,  desc:i18nT('油花漂亮的山豬腹肉。獵人的最愛。') },
      /* ⚠ 這三樣是**食材**（ver -862 補正：-861 說「五食材改 cat:'food'」只改了兩樣）——
         「五食材」＝ huntExchange.foods 那五樣，獵人兌換表與料理都當食材看。 */
      antler_deer:{ name:i18nT('鹿角'),     cat:'food', price:50,  desc:i18nT('分岔漂亮的鹿角。可入藥也可做工藝。') },
      paw_bear:   { name:i18nT('熊掌'),     cat:'food', food:'meat', price:120, desc:i18nT('稀有的熊掌。燉煮費工，滋味濃厚。') },
      meat_snake: { name:i18nT('蛇肉'),     cat:'food', food:'meat', price:40,  desc:i18nT('處理乾淨的蛇肉。意外地清爽可口。') },
      /* ══ 料理食材（ver -953，Ray：「食材做成道具，準備十道菜…材料都是一肉一菜一調味」）══
         ⚠⚠ **`food` 這一格＝它在料理裡佔哪一格**（`meat` 肉／`veg` 菜／`season` 調味），
           只有這裡在說（鐵律 7）：`cooking.dishes` 的配方只列三個 id，
           哪個是肉哪個是調味由**道具自己**回答 —— 配方表再記一次必然走鐘。
         ⚠ 沒有 `food` 的食材（鹿角）＝不能下鍋，只能賣或兌換。
         ⚠⚠ `huntExchange.foods` 那五樣是**另一件事**（獵人每日兌換），
           不要因為這裡多了食材就去動那張表。
         ⚠ 價格是我擬的草案（照既有食材的量級：常見 20~60、費工的 80~120）。 */
      meat_deer:      { name:i18nT('鹿腿肉'),   cat:'food', food:'meat',   always:true, price:90,
                        desc:i18nT('厚實的鹿後腿肉。腥味淡，煎烤都合適。') },
      /* ⚠⚠⚠ **那三樣的 `always:true` 是測試期間的暫時措施**（ver -956，Ray：「設計上
         玩家此時一定會有鹿排食材，測試期間讓包裡永遠有那三樣就好」）——
         鹿腿肉／迷迭香／草原奶油**目前遊戲裡拿不到**（沒有怪掉、沒有店賣），
         而 Stage8 的料理那一段要玩家自己從菜單挑一道煮。
         ⚠ `always` ＝不進道具欄的帳、數量無限（同薇拉馮德家的紋章）——
           所以煮過一次也不會少。
         ⚠⚠ **正式版要把這三個 `always` 拿掉**，改成真的拿得到：怪的掉落（鹿腿肉）
           ／店貨（奶油）／野外採集（迷迭香）。拿掉的同時要確認 Stage8 那一段仍然
           煮得出第一道 —— 不然那一拍會開著菜單卻一道都按不下去。 */
      /* ── 菜（蔬菜與香草）── */
      herb_rosemary:  { name:i18nT('迷迭香'),   cat:'food', food:'veg',    always:true, price:25,
                        desc:i18nT('林間隨處可見的香草。一小把就能壓住肉的腥。') },
      veg_wildgarlic: { name:i18nT('野蒜'),     cat:'food', food:'veg',    price:20,
                        desc:i18nT('葉子寬而柔軟的野蒜。氣味比栽種的溫和些。') },
      veg_mushroom:   { name:i18nT('林地菇'),   cat:'food', food:'veg',    price:35,
                        desc:i18nT('長在倒木背面的菇。摘的人得認得清楚才行。') },
      veg_sorrel:     { name:i18nT('酸模葉'),   cat:'food', food:'veg',    price:20,
                        desc:i18nT('帶酸味的野菜。配油脂重的肉正好。') },
      veg_watercress: { name:i18nT('河芹'),     cat:'food', food:'veg',    price:30,
                        desc:i18nT('淺灘邊成叢的水芹。清爽，帶一點辛。') },
      /* ── 調味 ── */
      season_butter:  { name:i18nT('草原奶油'), cat:'food', food:'season', always:true, price:60,
                        desc:i18nT('草原牧場的奶油。煎過之後香得很霸道。') },
      /* ══ 北峰山羊奶油（ver -979，Ray 交辦）══ 北方泊地的居民在碼頭送行時塞給你的
         那一份心意（`np_farewell` 那一拍 `give`），**也在北方泊地的雜貨舖買得到**。
         ⚠ 它是**食材**（Ray 指定），佔調味那一格 —— 瑪麗亞第一道菜（奶油鹿腿排）
           要的就是它（-953 原本寫 `season_butter`，這一版換過來）。
         ⚠ **不是 `always`**：草原奶油掛 `always` 是因為它在遊戲裡拿不到（-955 的待辦），
           這一個既送又賣，本來就拿得到。
         ⚠⚠ 價格 90 是**我填的**（Ray 沒給）：調味這一族現在是岩鹽 20／萊姆皮 40／
           草原奶油 60／黑胡椒 70／森蜜 80，它是「跟一般的奶油可不一樣」的高級品，
           所以排在最上面。要改就改這一個數字。 */
      /* ⚠⚠ `devKit` ＝**章節跳關的測試補給要發幾個**（ver -999，Ray：「測試環境包裡
         要常備北峰奶油，不然會卡關」）。
         為什麼會卡：這一樣只有兩個來源 —— 北方泊地送行那一拍的 `give`，以及
         北方泊地的雜貨舖。**跳關直接進 Stage 8 的話兩個都沒經過**，而瑪麗亞的
         第一道菜（奶油鹿腿排）指名要它 → 那一段就過不去。
         ⚠ 寫成**道具身上的一格**不是在 `main.js` 寫死 id（鐵律 1，同那一批回復道具
           走 `use.hp` 的作法）—— 日後再有「劇情發的、跳關拿不到」的東西，
           加一格就自動進補給包。 */
      season_goatbutter:{ name:i18nT('北峰山羊奶油'), cat:'food', food:'season', price:90, devKit:5,
                        desc:i18nT('北峰山羊奶製的奶油。奶香濃得多，煎起來會回甘。') },
      season_rocksalt:{ name:i18nT('岩鹽'),     cat:'food', food:'season', price:20,
                        desc:i18nT('敲下來的粗粒岩鹽。撒上去就很夠味。') },
      season_honey:   { name:i18nT('森蜜'),     cat:'food', food:'season', price:80,
                        desc:i18nT('森林裡取的野蜂蜜。收得少，甜得深。') },
      season_pepper:  { name:i18nT('黑胡椒'),   cat:'food', food:'season', price:70,
                        desc:i18nT('從河港運來的黑胡椒。研碎了香氣才出得來。') },
      season_limezest:{ name:i18nT('萊姆皮'),   cat:'food', food:'season', price:40,
                        desc:i18nT('刨下來曬乾的萊姆皮。去油膩的一手。') },
      /* 禍魘素材（獵人兌換的獎勵；日後接九星配方）。⚠ 價格是我擬的草案。 */
      harm_claw_s:   { name:i18nT('禍魘的小爪'), cat:'material', price:60,  desc:i18nT('小型禍魘的爪。泛著不祥的光。') },
      harm_claw:     { name:i18nT('禍魘之爪'),   cat:'material', price:200, desc:i18nT('成體禍魘的利爪。堅硬異常。') },
      harm_bone_big: { name:i18nT('禍魘巨骨'),   cat:'material', price:350, desc:i18nT('大型禍魘的骨。沉重而緻密。') },
      harm_bone_frag:{ name:i18nT('禍魘碎骨'),   cat:'material', price:120, desc:i18nT('禍魘骨骼的碎片。仍殘留著微弱的脈動。') },
      harm_fang:     { name:i18nT('禍魘的細牙'), cat:'material', price:80,  desc:i18nT('細小的禍魘牙。串起來像一條項鍊。') },
      /* ══ 木雅克神殿的掉落（ver -919，Ray 交表）══ ⚠ **價格與說明是我擬的草案**
         （表上只有名字與機率）：照既有素材的量級 —— 10% 的稀有品 200~400、
         100% 的必掉品 120~350。要改直接動這裡（鐵律 1：數值住在資料上）。
         ⚠ 「禍魘之爪」表上有，但**既有的 `harm_claw` 就是它**，不另開一筆（鐵律 7）。 */
      harm_bone:      { name:i18nT('禍魘之骨'),   cat:'material', price:260,
                        desc:i18nT('成體禍魘的骨。比看起來輕，敲擊時會有餘響。') },
      bell_shard:     { name:i18nT('喪鐘碎片'),   cat:'material', price:300,
                        desc:i18nT('鏽蝕的鐘體碎片。貼近耳邊仍聽得見很遠的一聲。') },
      saint_claw:     { name:i18nT('聖徒之爪'),   cat:'material', price:220,
                        desc:i18nT('聖徒指端的角質。比鋼還硬，斷面像結晶。') },
      saint_fang:     { name:i18nT('聖徒之牙'),   cat:'material', price:240,
                        desc:i18nT('聖徒的牙。齒根仍連著一小截未腐的組織。') },
      saint_bone_big: { name:i18nT('聖徒巨骨'),   cat:'material', price:350,
                        desc:i18nT('大型聖徒的長骨。表面刻著看不懂的細密經文。') },
      saint_bone:     { name:i18nT('聖徒之骨'),   cat:'material', price:400,
                        desc:i18nT('聖徒的骨。溫的 —— 明明已經不會動了。') },
      /* 夏爾森林獸掉落的素材（ver -860，改槍用）。⚠ 價格草案。 */
      tiger_horn:  { name:i18nT('虎王的獨角'), cat:'material', price:400, desc:i18nT('森林之王額上的獨角。堅硬如鐵。') },
      crow_beak:   { name:i18nT('尖喙'),       cat:'material', price:90,  desc:i18nT('食腐鴉的利喙。意外地鋒利。') },
      elf_antler:  { name:i18nT('精靈鹿角'),   cat:'material', price:300, desc:i18nT('靈鹿的角。泛著淡淡螢光。') },
      venom_fang:     { name:i18nT('毒牙'),               cat:'material', price:30,
                        desc:i18nT('蜈蚣型禍魘的毒牙。稀有，硝製後可作彈頭。') },
      venom_claw:     { name:i18nT('毒爪'),               cat:'material', price:12,
                        desc:i18nT('蜈蚣型禍魘的節肢末端。仍帶著麻痺性的體液。') },
      chitin_wing:    { name:i18nT('飛翅'),               cat:'material', price:26,
                        desc:i18nT('極少數個體才長得出的薄翅。輕而不折。') },
      chitin_shell:   { name:i18nT('殼甲'),               cat:'material', price:10,
                        desc:i18nT('蜈蚣型禍魘的節甲。硬度足以擋下小口徑彈。') },
      /* 羽蛇的掉落（ver -500，Ray 的卡）。⚠ **價格是我填的**（卡上沒寫）——
         照 33% 掉落物的量級（殼甲 10、毒爪 12）。要改直接動這裡。 */
      azure_scale:    { name:i18nT('蒼鱗'),               cat:'material', price:12,
                        desc:i18nT('羽蛇的青色鱗片。輕薄而韌，映著天光。') },
      azure_feather:  { name:i18nT('蒼羽'),               cat:'material', price:14,
                        desc:i18nT('羽蛇翼上的長羽。飛行工匠拿它做配重翎。') },
      brass_casing:   { name:i18nT('黃銅彈殼'),           cat:'material', price:8,
                        desc:i18nT('打完的彈殼。收集起來能重新裝填，槍匠都收。') },
      scrap_iron:     { name:i18nT('碎鐵片'),             cat:'material', price:6,
                        desc:i18nT('地宮裡到處都有的碎片。攢多了能換點東西。') },
      milk:           { name:i18nT('牛奶'),   cat:'item', price:50,  use:{ hp:50 },
                        desc:i18nT('恢復 50 點體力。') },
      cheese:         { name:i18nT('起司'),   cat:'item', price:100, use:{ hp:100 },
                        desc:i18nT('恢復 100 點體力。') },
      lime_rum:       { name:i18nT('萊姆酒'), cat:'item', price:200, use:{ hp:200 },
                        desc:i18nT('恢復 200 點體力。') },
      /* ══ 驅魔香（ver -3192，Ray 12-04：「驅魔香：在地圖上降低遇怪率，長的地圖更好走」）══
         只在探索地圖、戰鬥外用（整備頁的「使　用」）；效果的實作只有 `town.fieldUse` 一支（gear 由 town 注入，鐵律 8）。
         `use.ward` ＝遇怪率的倍數（0.4 ＝ 降成四成），持續到**走進安全點**或離開這張圖；
         劇本的必出（`mustWild`／`wildForce`／`encounters`／`fixed`）不受影響。
         ⚠ 價格與存貨是我擬的草案（Ray：「價格和存貨你先擬」）。同一版的回城卷 Ray 撤了。 */
      ward_incense:   { name:i18nT('驅魔香'), cat:'item', price:150, use:{ ward:0.4 },
                        desc:i18nT('點燃後遇怪率降為四成，走進安全點或離開地圖就熄滅。只能在探索地圖上用。') },
      /* ══ 變身回填（ver -3194，Ray 12-04：「回填道具永遠買得到 身上最多帶兩個」）══
         `use.refill` ＝給哪一位搭檔（鍵）；只對現在跟著的那一位有效、這一局的變身還沒用掉就不能用（不扣）。
         戰鬥外用（整備頁）⇒ 下一隻怪開打就是滿槽。`maxCarry` ＝身上最多帶幾個（商店結帳擋）。
         上架：乾糧包／水果糖在雜貨舖、飛刀在槍店，不限量（shopcards 的純字串）。名字 Ray 12-04 定方向：「諾用煙燻肉乾 麵包 乳酪類 安雅用糖果類」。 */
      refill_nou:     { name:i18nT('燻肉乳酪乾糧包'), cat:'item', price:500, maxCarry:2, use:{ refill:'nouvelle' },
                        desc:i18nT('一大包煙燻肉乾、黑麥硬麵包和一整塊硬乳酪，是諾薇兒的份量。聖徒化用掉之後，吃了就能再用一次（下一隻怪起）。只在戰鬥外使用。') },
      refill_anya:    { name:i18nT('一罐水果硬糖'), cat:'item', price:500, maxCarry:2, use:{ refill:'anya' },
                        desc:i18nT('玻璃罐裝的彩色水果硬糖，安雅的最愛。夢魘化用掉之後，吃了就能再用一次（下一隻怪起）。只在戰鬥外使用。') },
      refill_sorana:  { name:i18nT('飛刀一組'), cat:'item', price:500, maxCarry:2, use:{ refill:'sorana' },
                        desc:i18nT('索菈娜的共鬥用掉之後，補上這一組就能再用一次（下一隻怪起）。只在戰鬥外使用。') },
      /* ══ 三種酒（ver -3194，Ray 12-04：「三種酒就不限量帶 一次只有一種酒能起效
         效果期間再喝會跳出 任務中還是節制一點吧」）══
         `use.drink` 的欄位：加總型 critRate／critDmg／energyMul（progress.bonus）、
         乘法型 dmgTaken／counterHit（progress.drinkMul）、blur（盤面數字模糊）。
         持續 `tuning.drinkFights` 場（清一隻怪算一場），走進安全點就退 —— 先到先算（待 Ray 確認）。 */
      vodka_frost:    { name:i18nT('伏特加「白霜」'), cat:'item', price:300, use:{ drink:{ energyMul:0.5, counterHit:0.8 } },
                        desc:i18nT('破防值累積 ×1.5，反擊命中率 ×0.8。三場或走進安全點為止。') },
      stout_ascetic:  { name:i18nT('修道院黑啤「苦行者」'), cat:'item', price:300, use:{ drink:{ dmgTaken:0.8, critRate:-0.10 } },
                        desc:i18nT('受到的傷害 −20%，爆擊率 −10%。三場或走進安全點為止。') },
      absinthe_fairy: { name:i18nT('苦艾酒「綠仙子」'), cat:'item', price:300, use:{ drink:{ critDmg:0.4, blur:true } },
                        desc:i18nT('爆擊傷害 +40%，但盤面數字會變模糊。三場或走進安全點為止。') },
    },
    /* 金錢的單位（Ray 指定：**G**）。⚠ 只有一種貨幣，不做多幣別。 */
    /* ⚠ ver -1024（Ray：「G 改為金錢」）：畫面上一律印「金錢」。
       ⚠ 這是**唯一的真相**（鐵律 7）—— 結算頁、道具欄、商店、戰利品視窗都問
         `inv.moneyName()`／`items.moneyName`，改這一個字全部一起換。 */
    moneyName: i18nT('金錢'),
  },

  /* 戰鬥掉落（ver -368（-893 前用詞），Ray：「戰鬥有機會掉落」）。
     ⚠ 教學戰**不吃這張表**：那一場的掉落是腳本寫死的教材（`tutorial.loot`）。
     ⚠ 機率與範圍都在這裡，程式不寫死（鐵律 1）。 */
  battleLoot: {
    money: { chance:0.7, min:12, max:48, bossMul:3 },
  },

  /* 商店（ver -368）。⚠ **買賣只能在這裡**（Ray 指定）——道具欄純顯示，不做交易。
     ⚠ `buy` 還沒有貨單：要賣什麼、賣多少，等 Ray 給。給了就填在這裡，程式不寫死。
     ⚠ `sellRate`＝實際收購價 ＝ `items.defs[].sell` × 這個係數（1 ＝ 照定價收）。
       日後要做「不同城鎮不同行情」就是每家店各帶一個 rate。 */
  shop: {
    /* Ray：「買收價為物價 50%」—— 店家收購時只給市價的一半。 */
    sellRate: 0.5,
    /* ══⚠⚠ **店的資料在 `script/shopcards.js`**（ver -1831，Ray：「製作 excel 商店卡之後我在表裡直接改了匯入」）══
       一家店一張卡：`{ city, title, art, tabs, tabName?, only?, compare?, challenge?, challengeLabel?, sale?, note, stock }`。
       那一檔由 `tools/shops_xlsx.py import` 產生（Excel ＝ 根目錄 `shops.xlsx`）；各店的說明在卡上的 `note`。
       這裡把它拆回舊的兩張表（`stock`／`shops`），讀取端（town／loot／shopstock）一個字都不必改。
       欄位的意義：
         stock   開店時的存貨 `[{id, n}]`；寫成單純字串＝**不限量**（永遠買得到、不記帳）。
                 賣光不自動補貨 —— 玩家賣給店家才入庫再賣（ver -405，Ray）。現在剩幾個由
                 `script/shopstock.js` 記帳（鑰匙＝店的 key，兩家店兩本帳）。
                 ⚠ 武器店賣的是**武器鑰匙**（`weapons` 的鍵），價格規格在武器卡上。
         title   頁首的字；tabs 要哪幾頁（buy／sell／mod／jero）；tabName 分頁的字
         only    只收哪一類（賣出頁的過濾）；compare 買的時候跟現有同類比數值（武器店）
         challenge／challengeLabel  櫃台可以再挑戰的那一場（`battles` 的鑰匙，各城自己的場次）
         sale    `{need, mul}`：那支旗插著時買價打折（loot.js 只乘買價）
         art     店主立繪 —— ⚠ **現在沒有人讀**（ver -387 起買賣視窗不放店主立繪，
                 畫出來的是節點上的 `keeperWho`）；路徑照樣寫對，留假路徑等於挖坑。
                 ⚠ 店主立繪住在 `resources/si/npc/`（ver -1411：搬檔沒改引用，六家店 404 了好幾百版）。 */
    stock: Object.fromEntries(Object.entries(SHOP_CARDS).map(([k, c]) => [k, c.stock || []])),
    shops: Object.fromEntries(Object.entries(SHOP_CARDS).map(([k, c]) => {
      const { stock, note, city, ...rest } = c; void stock; void note; void city;
      return [k, rest];
    })),
  },
  tutorial: {
    storageKey: 'tivot.tutorialSeen.v1',
    enemyKey: 'trainee',   // 教學專用敵（enemies.trainee＝訓練用聖徒；combat.startGame 於教學啟動時換上）
    startDelayMs: 700,     // 開戰後多久插入第一段對話（ms）
    lineTypeMs: 30,        // 打字機每字間隔（ms）；點擊對話中先跳完整句、再點下一句
    // 教學戰鬥的規則調整（只在 tutorialActive 期間生效）：
    enemyAtkDamage: 2,     // 敵方所有攻擊（大絕/按錯/延時）基礎傷害一律此值；Defense 格擋再減半（=1）
    noAssaultBoards: 1,        // 前 N 盤敵人不發動大絕（第一盤純練清盤，第二盤起反擊教學）
    /* 教學戰敵人血量：開場固定、全程不變（不再於聖徒化後壓血）。
       ⚠ **300**（ver -362，Ray 指定；原 500）。血量只影響**節奏**不影響流程：
         教學段落未播完前（tutorialActive）敵血夾底 1 不可被殺
         （見 combat.enemyDamage 的教學夾傷），所以調低不會提前結束教學。
       ⚠ 連帶的兩個比例是**跟著血量走的**，不必另外改：
         `dualForceHpRatio 0.5` → 150 以下強制進破防教學；
         `strikeForceHpRatio 0.3` → 90 以下強制進劇情殺。
       （原本的 500 是由「終盤 overkill」反推的：開場四回合 ≈190 ＋ 聖徒化+MB ≈260。） */
    enemyHp: 300,
    /* 教學戰的掉落（ver -358，Ray 指定：聖徒之爪（低品質）×1、碎鐵片×2）。
       ⚠ 走 `items.defs` 的 id，不要在這裡寫名字 —— 改名只改上面那一處。 */
    loot: [ { id:'saint_claw_low', n:1 }, { id:'scrap_iron', n:2 } ],
    /* 劇情版教學（教到破防為止）在破防那一盤打完時把敵血壓到這裡（ver -358，Ray：
       「聖徒 hp 改為破防結束以後可以一盤內收拾的血量」）。
       ⚠ 與 `finishEnemyHp`（聖徒化收尾用的 70）分開：劇情版沒有聖徒化那一段，
         玩家手上只有雙槍破防剛結束的普攻，一盤 16 格約打 90~120，故給 90。 */
    storyFinishEnemyHp: 90,
    preFullEnergy: 90,     // 第二回合清盤時破防值設為此值（＝100−5 擊×energyPerHit(2)：
                           //   第三回合點 5 個數字後才滿、滿了才跳蕾妮引導）；此前破防值也封頂於此
    // 削血保底觸發：玩家反擊削血過快時，教學段落不因「還沒輪到」而被跳過——
    //   敵 HP ≤ dualForceHpRatio 且破防教學未觸發 → 直接填滿破防值走原引導；
    //   敵 HP ≤ strikeForceHpRatio 且劇情殺未觸發 → 直接觸發「小心！」（聖徒化教學）。
    dualForceHpRatio:   0.5,
    strikeForceHpRatio: 0.3,
    // 聖徒化教學收尾（finishMB/finishLR 台詞開播）時敵殘血封頂：保證玩家「一盤內」殺進
    //   overkill 結束教學戰（16 格 × 基礎傷 3＋combo 斜率 ≳ 此值）。
    finishEnemyHp: 70,
    // 教學期間大絕紅點的生成範圍（%），避開左右立繪與下方對話框——只在中央帶出現。
    //   first＝反擊教學第一顆紅點的固定位置（畫面正中偏上，凍結講解時不壓立繪）；
    //   教學全程一次只出一顆（有紅點在場時暫緩下一發，見 tutorial.assaultSuppressed）。
    threatSpawn: { leftMin:38, leftMax:62, topMin:25, topMax:55, first:{ left:50, top:18 } },
    // 第四回合劇情殺（聖徒化前導）：玩家清滿 afterCells 格 → 監察官「小心！」→
    //   分三次擊倒（gapMs 間隔）；kinds 對應該敵 hitFx 三種受擊畫面（第二次＝三爪 ult）。
    //   dmg 為真實傷害（劇情殺不受 enemyAtkDamage=2 管制）；末段必致死 → 即死防禦保 1 HP。
    strike: { afterCells:8, gapMs:700, hits:[
      { kind:'delay', dmg:30 },    // 第一擊：血痕
      { kind:'ult',   dmg:40 },    // 第二擊：三爪
      { kind:'wrong', dmg:999 },   // 第三擊：紅刀痕，致死 → 即死防禦
    ]},
    // 立繪：portraitHeightPct＝基準高（佔敵人框高 %）；fit 逐角色取景——
    //   zoom：以監察官（芙蕾雅）「眼睛寬度」為基準縮放，使兩人五官等大、比例一致
    //         （兩圖同 1024×1536；實測眼寬 芙蕾雅≈53px、蕾妮≈65px → 蕾妮 53/65≈0.82）。
    //   drop：立繪往敵人框下緣外推的 %（被裁去下方）——不以全圖置入為原則，
    //         用來調兩人同框的站位與身高差（監察官略高）。
    portraitHeightPct: 88,
    /* ⚠ 有取景值（portraitFrames）的立繪走**飛行畫面那一套**：鎖身高、頭頂貼頂線、
       臉錨在 portraitFaceX（見 modules/tutorial.js 的 applyPortraitFit）。
       下面這三個值就是那一套的參數，與 modules/story.js / flight 同義同值。
       ⚠ portraitSoloScale 只留給**沒有取景值**的舊立繪（芙蕾雅／蕾妮）。 */
    /* ⚠⚠ **0.56，與劇情頁同值**（ver -352，Ray：「手機的戰鬥對話人太小，要與一般對話
       同比例同高度」）。
       歷程：0.56 → 0.68（ver -285「戰鬥立繪太滿，縮一下」）→ **0.56**（現在）。
       ⚠ 這個值只有在「兩邊用同一個參考框」時才代表同一件事 —— 見 tutorial.js 的
         `placePortraitX`：戰鬥那邊的分母已經改成劇情頁那個框（`#app` 高 × 56%），
         不是 `#top` 自己的高。要動大小就動這裡，不要回頭去改分母。 */
    castShow: 0.56,          // 最高的人露出身體的幾成（越小＝鏡頭越近＝人越大）
    castTall: 176,           // 最高的角色身高（索菈娜）——全域一致，換人要一起改
    portraitTopPct: 3,       // 頂線：佔敵人框高的 %（頭頂貼在這裡）
    portraitSoloScale: 1.8,
    /* 臉的橫向落點（佔敵人框寬的比例），**依站位分左右**——
       與飛行／劇情畫面同一組數字（story.js 的 solo 錨點 0.38／0.62），
       Ray：「戰鬥中的說明立繪太靠中了，跟飛行畫面立繪一樣分左右邊」。
       ⚠ 有取景值的立繪才用得到（見下方 frames）。 */
    /* ⚠⚠ 0.24／0.76 是**飛行畫面實際在用的值**（flight/index.html 的
       `const anchor=(c.side==='L') ? 0.24 : 0.76`）。先前抄成 0.38／0.62
       （那是 story.js 單人時的值），臉離中線太近，Ray 連續三次回報「太靠中間」。
       要「同飛行畫面」就抄飛行畫面那一行，不要抄別的地方的近似值。 */
    portraitFaceX: { left:0.24, right:0.76 },
    /* 逐張立繪的取景值：ASSETS 鍵 → speakers.js 量好的那一組。
       ⚠⚠ 沒有這張表的話，同一個角色**換表情就會橫向跳**：這些差分是不同姿勢，
         臉在圖上的位置差很多（front 0.564、Scared 0.397），而 CSS 只會把
         **圖框**貼齊左緣 —— 圖框對齊 ≠ 臉對齊，實測相鄰兩句臉會位移 71px。
       ⚠ 芙蕾雅／蕾妮沒有量過，查不到就退回原本的「圖框貼邊」（行為不變）。 */
    /* ⚠ 每一筆都要帶 cm（角色身高）—— 縮放是**鎖身高**算的（§6.5）。
       speakers.js 的 expr 只帶 top/bot/fx，cm 在角色那一層，所以這裡要合進來。 */
    portraitFrames: (()=>{
      const N = ART.nouvelle, R = ART.renna, A = ART.anya, F = {};
      /* ⚠⚠ 索菈娜與夏爾村那三位**也要有取景值**（ver -928，Ray：「夏爾圍城時村民立繪
         又跑掉，不要放全身，比照主角們的比例位置」）—— -839 把他們加進 `cast`
         與 `tutPortraits`，卻**漏了這張表**：查不到就退回「圖框貼邊」的舊路
         （不鎖身高、不錨臉），畫面上就是一張**整張的全身圖**貼在邊上，
         與旁邊鎖過身高的主角組完全不同尺。 */
      const S = ART.sorana, V1 = ART.sh_villager, V2 = ART.sh_villager2, C = ART.sh_chief;
      /* ⚠ 取景值一律**抄 `ART`**（speakers.js 量的那一份，鐵律 7）——
         不要在這裡另填一組數字。`cm` 在角色那一層、expr 只帶 top/bot/fx，所以合起來。 */
      /* ⚠ `cm` 與 `fxShift` 在**角色**那一層、`expr` 只帶 top/bot/fx，所以要合進來
         （`fxShift` ver -645：整個角色往左右挪的手調位移，見 speakers.js）。 */
      /* ⚠ `standCm` 與 `cm` 一樣住在**角色**那一層（ver -705），要一起帶進來。 */
      const put = (key, A, v) => { F[key] = Object.assign({ cm:A.cm, standCm:A.standCm, fxShift:A.fxShift, yShift:A.yShift }, v || A); };
      put('tut_nouvelle',           N);
      put('tut_nouvelle_cringe',    N, N.expr.cringe);
      put('tut_nouvelle_surprise',  N, N.expr.surprise);
      put('tut_nouvelle_desperate', N, N.expr.desperate);
      put('tut_nouvelle_saint',     N, { top:3, bot:1525, fx:0.503 });  // 只有教學用得到，量法同 speakers.js
      /* 船艦戰的戰鬥內對白（ver -429，Ray 交稿）用到的差分。 */
      put('tut_nouvelle_steady',    N, N.expr.steady);
      put('tut_nouvelle_run',       N, N.expr.run);
      put('tut_renna',              R);
      put('tut_renna_shock',      R, R.expr.shock);
      put('tut_renna_run',          R, R.expr.run);
      /* 北方泊地的聖徒化教學戰（ver -599，Ray 交稿）用到的差分。
         ⚠ 取景值一樣抄 `ART`（speakers.js 量的那一份，鐵律 7）。 */
      put('tut_renna_think',     R, R.expr.think);
      put('tut_renna_ask',          R, R.expr.ask);
      put('tut_renna_shout',        R, R.expr.shout);
      put('tut_nouvelle_saintinstall', N, N.expr.saintinstall);
      /* 禍魘娜塔莉戰（ver -671，Ray 交稿）用到的差分。 */
      put('tut_anya_terrify',    A, A.expr.terrify);
      put('tut_anya_ni',            A, A.expr.nightmareinstall);
      /* 夏爾村村戰的四位（ver -928）：索菈娜兩張差分＋三位村民的基本立繪。 */
      put('tut_sorana',             S);
      put('tut_sorana_guardtalk',   S, S.expr.guardtalk);
      put('tut_sorana_ready',       S, S.expr.ready);
      /* 地下古城第一場（怕蟲，12-15）用到的差分。 */
      for(const [w,P,es] of [['renna',R,['intense2','smile','upset']],['anya',A,['scare','nod','panic']],
                             ['sorana',S,['think','talk','panic']],['nouvelle',N,['stare','faint']]])
        for(const e of es) put('tut_'+w+'_'+e, P, Object.assign({}, P.expr[e]));
      put('tut_sh_villager',        V1);
      put('tut_sh_villager2',       V2);
      put('tut_sh_chief',           C);
      /* 賽西莉（ver -1886，帝都第一夜的夢境戰）。 */
      put('tut_cecilie_saintinstall', ART.cecilie, ART.cecilie.expr.saintinstall);
      return F;
    })(),
    cast: {
      /* 原版教學的芙蕾雅（inspector）／蕾妮（partner）站位已撤（ver -3133，原版教學隨挑戰回收；只剩劇情版教學）。 */
      /* 劇情版教學的唯一說話者。⚠ 站**左**：與地宮那一幕同側，玩家的空間記憶才連得起來
         （CLAUDE.md §6.5：同一個人每次都站同一邊）。 */
      /* ⚠⚠ 「這張畫能不能水平翻」寫在 **`speakers.js` 的 `ART[key].mirror`**（ver -625
         由這裡搬過去）—— 那是**這個角色的立繪**的性質，劇情頁與戰鬥對白共用一份
         （鐵律 7）。這裡只寫「戰鬥對白把她擺哪一邊」（`side`），那是兩件事。 */
      nouvelle:  { name:i18nT('諾薇兒'), image:'tut_nouvelle',    side:'left',  fit:{ zoom:0.92, drop:6 } },
      /* 蕾娜（ver -429，船艦戰的戰鬥內對白）。
         ⚠⚠ 站**右**：她與諾薇兒在 `speakers.js` 裡**都是左**（左 蕾娜・諾薇兒），
           兩個人同台會一直互相擠掉 —— 這是 §6.5 那條「一幕裡只有兩個人又剛好同側時
           可以整幕覆寫」的同一個情形。船塢那一幕（`sides:{RENNA:'R'}`）已經把她擺右，
           這裡跟著同一個安排，玩家的空間記憶才連得起來。 */
      renna:     { name:i18nT('蕾娜'),   image:'tut_renna',       side:'right', fit:{ zoom:0.92, drop:6 } },
      /* 夏爾村村戰的戰鬥內對白（ver -839）：索菈娜站左（搭檔側，ART.sorana.mirror
         會自己翻），村民村長站右（對面的人在右）。 */
      sorana:      { name:i18nT('索菈娜'), image:'tut_sorana',       side:'left',  fit:{ zoom:0.92, drop:6 } },
      sh_villager: { name:i18nT('村民'),   image:'tut_sh_villager',  side:'right', fit:{ zoom:0.92, drop:6 } },
      sh_villager2:{ name:i18nT('村民'),   image:'tut_sh_villager2', side:'right', fit:{ zoom:0.92, drop:6 } },
      sh_chief:    { name:i18nT('村長'),   image:'tut_sh_chief',     side:'right', fit:{ zoom:0.92, drop:6 } },
      /* 賽西莉（ver -1886）：夢境裡還沒報名 ⇒ 「？？？」；站**右**（搭檔側是她，但主角那一側沒有人講話，
         右邊才不會擋住盤面左上的清盤／敵圖鈕）。 */
      cecilie_x:   { name:i18nT('？？？'), image:'tut_cecilie_saintinstall', side:'right', fit:{ zoom:0.92, drop:6 } },
      /* 安雅（ver -671（-893 前用詞），禍魘娜塔莉戰）。⚠ 站**右**（`speakers.js` 的本位）——
         她與蕾娜同台時蕾娜本來就在右…… 所以這一場**蕾娜讓到左**：
         §6.5 的表「蕾娜原則右，碰到安雅就放左」。 */
      anya:      { name:i18nT('安雅'),   image:'tut_anya_terrify', side:'right', fit:{ zoom:0.92, drop:6 } },
    },
    // 罵人台詞（監察官）：教學中玩家「按錯 / 延時」即插入一句（隨機取、可重複觸發；
    //   defended 段講完後停用）。early＝太早防禦（Defense 格擋半傷）專用——不受 defended
    //   停用限制、聖徒化期間不插（見 tutorial.onEarlyBlock）。
    scold: {
      wrong: [
        i18nT('看清楚數字再出手。你的搭檔可不會替你挨這一下。'),
        i18nT('慌了？順序，是基本中的基本。'),
      ],
      delay: [
        i18nT('手停下來做什麼？敵人可不會等你。'),
        i18nT('猶豫的代價，記住這種痛。'),
      ],
      /* ⚠ 「太早了！看清楚一點！」Ray 指定**刪除**（ver -728）。
         ⚠ 空陣列是**有意義的**：`onEarlyBlock` 看到空的就跳過台詞、**直接重放
           反擊圈** —— 不要把這個鍵整個拿掉，留著才看得出「這裡本來有一段」。 */
      early: [],
    },
    steps: [
      // 第一盤：純清盤教學（noAssaultBoards=1 → 敵人不出大絕）
      { trigger:'battleStart', lines:[
        { who:'inspector', text:i18nT('開始實戰考核。HUND，讓我看看你的基礎是否紮實。') },
        { who:'partner',   text:i18nT('別緊張！照著數字順序點擊下方的盤面，每一次命中都會對敵人開火！') },
        { who:'partner',   text:i18nT('這一回合敵人還不會出手——先把手感練起來。不過按錯或停太久，還是會受傷的喔。') },
      ]},
      // 第二盤開始：反擊教學開場（此盤起敵人開始發動大絕）
      { trigger:'board:1', lines:[
        { who:'inspector', text:i18nT('基礎還行。接下來——敵人要開始反擊了。') },
        { who:'partner',   text:i18nT('敵人蓄力時，畫面上會出現光圈。那就是防禦的信號！') },
      ]},
      // 第一顆紅點生成瞬間（凍結在畫面上講解）——防禦分級講確實：
      //   太早＝格擋（仍受一半傷害）；時機正確＝完美防禦（免傷）
      /* ⚠⚠ **箭頭指著那個光圈、點掉才放行**（ver -938，Ray：「雪鐵龍箭向上指反擊圈，
         點擊發動」）—— 以前這一段只有台詞、沒有箭：第一次看到光圈的人不知道那是可以
         點的東西，而畫面又是凍結的，讀起來像卡住。
         ⚠ 閘門寫在**共用的步驟**上（劇情版與首頁教學版同一套流程，只有台詞分兩份）
           —— 那正是 tutorial.js 檔頭那條「只換台詞，不換流程」。
         ⚠ 完成＝**點掉那顆光圈**（tutorial.onThreatResolved 收門），不是點畫面。 */
      /* `release:true`（ver -3024，Ray：「諾薇兒說完『反擊』就要撤出畫面讓出戰鬥，打完才往下接」）：講完先撤立繪與對話框，箭頭留著等點光圈。 */
      { trigger:'threat', gate:{ type:'threat', immediate:true, release:true }, lines:[
        { who:'partner',   text:i18nT('光圈會越縮越小——太早出手雖然擋得下來，但反擊的傷害很有限！') },
        { who:'partner',   text:i18nT('等光圈收得夠小、時機正確，反擊才真的打得痛！') },
        { who:'inspector', text:i18nT('防住給我看。') },
      ]},
      // 首次成功防下攻擊（點掉紅點）之後：反擊與副武器說明。
      //   此段結束後直到第二盤清完不再插入任何提示（罵人停用、延時懲罰恢復）。
      { trigger:'defended', lines:[
        { who:'inspector', text:i18nT('擋得不錯。記住——在敵人出手的前一瞬反擊，就能用副武器造成大量傷害。') },
        { who:'partner',   text:i18nT('不過別勉強反擊，覺得危險的話，防下來就好。') },
        { who:'inspector', text:i18nT('那樣的話，我的評價可不會留情。') },
        { who:'inspector', text:i18nT('不同副武器的效果與反擊時機各不相同。選擇能發揮自己天賦的武器吧。') },
        // ver -2249（Ray：「反擊教學加一句指標 以及對白教學 點擊切換副武器」）
        { who:'partner', guide:'wswitch', text:i18nT('依戰況切換副武器吧！') },
      ]},
      // 第四回合：玩家清滿 strike.afterCells 格後觸發（收段後劇情殺三連擊 → 聖徒化引導）
      { trigger:'strike', lines:[
        { who:'inspector', text:i18nT('小心！') },
      ]},
    ],
    /* ── 腳本化段落（scripted）：由 tutorial 內部流程觸發，不走 steps 的 trigger ──
     *  dualReady  ＝第三盤破防值滿的瞬間（暫停＋箭頭指向計量表，點下才繼續）
     *  dualGo     ＝雙槍破防 cut-in 結束後（ver -1329 起：接著玩家**對著敵人立繪狂點**）
     *  saintCall  ＝三爪即死防禦 cut-in 結束後（暫停＋左側箭頭向右，滑動才繼續）
     *  saintStart ＝聖徒化降臨 cut-in 結束後（講完交還操作）
     *  saintFail  ＝聖徒化倒數槽推至臨界（99）仍未清盤（暫停＋箭頭向上，上滑發動生命歸還）
     *  finishMB   ＝Maximum Burst 結束後；finishLR＝生命歸還結束後（皆接「玩家收尾殺敵」）
     */
    script: {
      dualReady:  [ { who:'partner',   text:i18nT('敵人露出破綻了！就是現在！') } ],
      /* ⚠⚠ ver -1329：操作方式換了（Ray：「教學只要告訴玩家在敵人恢復態勢前
         對著視野中的敵人傾洩火力吧！畫面提示連點」）—— 舊台詞是
         「敵人無法抵抗，無視順序猛攻吧！」，那是**點盤面**時代的說法，
         現在盤面根本不能點，照唸會把玩家指到錯的地方。
         ⚠ ver -1332 起畫面上那行「連點！」已拿掉（Ray 指定）——要玩家點哪裡，
         由敵人身上的**瞄準點**自己說明。 */
      dualGo:     [ { who:'partner',   text:i18nT('在敵人恢復態勢前，對著視野中的敵人傾洩火力吧！') } ],
      // center:true → 立繪移到畫面正中（左側讓給向右滑的引導箭頭，箭頭不壓立繪）
      saintCall:  { center:true, lines:[ { who:'inspector', text:i18nT('沒時間了，立刻聖徒化！') } ] },
      saintStart: [ { who:'inspector', text:i18nT('在熔斷前你死不了，但承受攻擊會加速熔斷！') },
                    { who:'inspector', text:i18nT('別失誤！只要撐過這回合就有機會逆轉！') } ],
      saintFail:  [ { who:'partner',   text:i18nT('不行了！交給我！') } ],
      finishMB:   [ { who:'inspector', text:i18nT('總算撐過來了，體力也回復了一些，現在結束這場戰鬥吧！') } ],
      finishLR:   [ { who:'inspector', text:i18nT('總算撐過來了，現在結束這場戰鬥吧！') } ],
    },
    // 引導箭頭（雪鐵龍雙箭羽依次閃滅）文字標示
    guideLabels: { click:i18nT('CLICK！'), right:i18nT('向右側滑動'), up:i18nT('向上滑動'),
                   wswitch:i18nT('點擊切換') },   // 副武器切換教學（ver -478）
    /* ── 教學專屬結算（inspector.tutorialSettle 讀取；tutorialRun 旗標存續到結算）──
     *  ver -358 起教學結算**無監察官、不評等級**（Ray 指定），台詞欄位
     *  （usedLifeReturn／noLifeReturn／outro／buttonLine）已隨舊版 applyTutorialResult
     *  一併清掉（ver -567 清死碼）。⚠ 這一塊開機時被 i18n 整包蓋掉（i18n.js 的
     *  `tut.result={...L.tutorial.result}`）——改欄位要連 i18n 三份一起改。 */
    result: {
      buttonLabel:    i18nT('繼續'),            // ver -361：教學結算是「往下走」不是「離場」
    },
  },

  /* ------------------------------------------------------------------ *
   *  五、評價分級（EVALUATION）— 結算算分 → 六階 S/A/B/C/D/E
   *  ------------------------------------------------------------------
   *  結算時把「用時 + 反擊 + 完美防禦」換算成分數，再套加乘，
   *  最後對照 tiers 由高到低取第一個達標的等第。
   *  想調難度／手感就改這裡的係數與門檻。S 段刻意拉高，較難達成。
   *
   *  分數公式：
   *    raw   = max(0, timeBonus.base − 總用時秒數 × timeBonus.perSecond)
   *          + 反擊累計傷害 × counterCoef
   *          + 完美防禦次數 × perfectPerHit
   *    score = raw × (無傷? flawlessMult : 1) × (以MaxBurst擊殺? executionMult : 1)
   * ------------------------------------------------------------------ */
  evaluation: {
    score: {
      timeBonus:     { base:3000, perSecond:40 }, // 時間分：越短越高，扣到 0 為止
      counterCoef:   2.0,     // 反擊累計傷害 × 此係數
      perfectPerHit: 50,      // 每次完美防禦加分
      flawlessMult:  1.30,    // 全程無傷 → 總分 ×1.30
      executionMult: 1.10,    // 以 Maximum Burst 擊殺（EXSECUTIŌ）→ 總分 ×1.10
    },
    // 六階門檻（分數下限）；由高到低排列，S 段刻意拉高
    tiers: [
      { rank:'S', min:3600 },
      { rank:'A', min:2800 },
      { rank:'B', min:2100 },
      { rank:'C', min:1400 },
      { rank:'D', min: 700 },
      { rank:'E', min:   0 },
    ],
  },

  /* ------------------------------------------------------------------ *
   *  三之二、評價系統（rating）— 取代上方舊 evaluation
   *  ------------------------------------------------------------------
   *  結算以百分制計分（timeScore 為主 60 分 + 加分項 - 受擊扣分），對照 tiers 取等級，
   *  再把分數換算成 EXP。所有可調數值集中於此，程式碼不得硬編評分參數。
   *
   *  ⚠ 這一段是**舊百分制**的說明，已於 ver -600 退役（見下方 `rating` 的新註解）。
   *  設計新敵人只要給 hp，評價門檻即自動跟著調整。
   *  無傷 gate：hitsTaken===0 → 直接判 S（凌駕分數）。
   * ------------------------------------------------------------------ */
  /* ══════════════════════════════════════════════════════════════════════
     評價（ver -600（-893 前用詞） 改寫；-604 收斂成**單一係數**）
     ──────────────────────────────────────────────────────────────────────
     Ray：「我只要一個單一係數，用來把時間轉換成分數的係數，
           我先從單一係數來調整難度。」

     ── 算式（只有這一份，`inspector.evaluate()` 實作）───────────────────
         用時  ＝ 實際戰鬥秒數 ＋ 失誤秒 − 獎勵秒　　（夾在 0 以上）
         分數  ＝ 100 −（用時 ÷ 敵人總血量）×  timeK
         等第  ＝ 分數對照 `tiers`（S 80／A 65／B 50／C 35／D 兜底）

     ⚠⚠⚠ **要調難度就只動 `timeK` 這一個數字。**
       它就是「把時間換成分數」的比例：**調大＝更嚴**（同樣的時間扣更多分），
       調小＝更寬鬆。其餘兩組（`penalty`／`tiers`）是形狀，平常不必動。
     ⚠ 為什麼除以敵人總血量：血厚的怪本來就要打比較久（Ray：「現在都用 hp 來控」）
       —— 除掉之後 `timeK` 對每一種怪的意義才一致，一個數字就管得動全部。
     ⚠⚠ 分母是**真的遭遇到的敵人**的血量總和（ver -606，Ray：「血量總和是以遭遇
       的敵人為總和，地圖上有而未遭遇的不算」）：
         · 單敵的插入戰 → 就是那一隻（`state.enemyMax`）
         · 連戰序列    → 只加到 `lineupIndex` 指到的那一隻（`runTotalHp()`）
         · 城鎮戰的一張地圖 → 逐場累加，**打過的才進帳**（`bankSessionGain`）
       把地圖上還沒走到的怪也算進去的話，分母變大＝等第被灌水。
     ⚠ **Boss 沒有任何額外加成**（ver -602）：難度用牠的 `hp` 表達。
     ⚠ **沒有 E**（Ray 指定）：`tiers` 最後一級是兜底。
     ⚠⚠ **「一場」的定義**（ver -611，Ray）：**槍棺上彈 → 蕾娜評價**。
       中間走幾格、打幾隻都算同一場 —— 用時與失誤加總後**評一次**（不是各場各評），
       資源（HP／聖徒化／主動技／破防值）也連著算。收段之後才是新的一場：
       **HP 回滿、破防值歸零**（`combat.endSession`）。
       實作就是 `config.battles[].session`／`sessionEnd`（§6.5.4.3）。
     ══════════════════════════════════════════════════════════════════════ */
  rating: {
    /* ⚠⚠⚠ **唯一要調的數字**。分數 = 100 −（用時秒 ÷ 敵人總血量）× timeK。
       以 300 血為例（timeK 550）：
         11s → 80 分 S　　19s → 65 分 A　　27s → 50 分 B
         35s → 35 分 C　　46s → 15 分 D
       ⚠ 換算：S 要 `用時 ÷ 血量 ≤ 0.036`（每 100 血 3.6 秒）、A ≤ 0.064、B ≤ 0.091。
       ⚠⚠ **「用時」是含失誤／獎勵折算之後的內部值**；畫面上的「戰鬥用時」
         一律顯示**實際秒數**（ver -610，Ray 指定）。
       調大＝更嚴、調小＝更寬鬆。 */
    timeK: 400,
    /* 失誤／表現折算成秒（Ray 指定）。⚠ **負數＝減秒**（獎勵）。
       ⚠ 這是「形狀」不是難度旋鈕 —— 先調 `timeK`，這一組通常不必動。
       ⚠⚠ **`overkill` 不折秒**（ver -659，Ray：「OVK 還是不能算時間，否則不公平，
         因為 ovk 的量幾乎隨機」）—— ver -611 的「一格減 0.1 秒」已推翻：
         那個量取決於最後一擊溢出多少與敵人剩多少血，**不是玩家控制得了的**，
         折成秒數等於把隨機數寫進等第。⚠ **overkill 那一段照樣計時**（-611 那半條
         留著）、**EXP 照樣給**（`exp.overkillExp`）—— 它是「打爽的」不是「打好的」。
         ⚠ 欄位留著寫 0 不刪：日後要改回來只動這一個數字。
       ⚠⚠ `perfectBoard` ＝**完美清盤一盤折 1 秒**（ver -659，Ray 指定）。
         它與 overkill 正好相反：「這一盤沒點錯也沒被打到」是玩家**每一盤自己決定**
         的事，不隨機，所以折成秒數是公平的。條件＝`state.boardClean`
         （與清盤獎勵聖能同一個，鐵律 7）。 */
    /* ⚠ `execution` ＝以 **EXSECUTIŌ（處刑）** 收尾、`maxBurst` ＝以 **Maximum Burst**
       收尾（沒擊殺那一種）。兩者都是**一次性**折抵，**不乘次數**
       （它們是「這一場有沒有發生過」），而且**互斥**：擊殺的那一次是處決。
       ⚠ 秒數 ver -675（-893 前用詞） 由 Ray 改定：MB −10、處決 −15（原本處決是 −5）。
       ⚠⚠⚠ **折得重是刻意的，不要「平衡」掉它**（ver -676，Ray：「處決的發生率
         本來就不高，而且聖徒／夢魘既然高風險高回報，那就要在評價上也表現出來」）——
         處決要在倒數槽推滿前清完整盤而且那一擊剛好致死；而聖徒化／惡夢化本身
         就是拿 OBE／熔斷換來的。要調難度動 `timeK`，不要回頭削這兩項。
       ⚠⚠ 「小場＝好賺」是誤讀（ver -678，Ray）：小場多半是 BOSS 那種血戰，
         在那裡開得出聖徒化就代表被逼到**慘勝**；而監察官評的本來就是
         **主角對聖徒化的適性** —— 這不是數值上的例外，是這套評價的本意。
       ⚠ 惡夢化清空殘格也算 MB（Ray：「同 SI 的 MB」）。 */
    /* ══⚠⚠ 等第 → 好感（ver -723，Ray：「評價A好感度也給一半。跟別人相反的
       索菈娜則是評價D＋1 評價C+0.5」）══════════════════════════════════════
       -557 只有「S +1／索菈娜 C 以下 +1／蕾娜四次 S +1」，這一版把**次一級**
       也算進去，一律**給一半**：
       ⚠⚠ **ver -724 全面 ×2**（Ray：「好感度上限改成100，原本+1的地方變成+2，
         +5的變+10就解決了，每20一個tier」）—— 上限 50→100、一段 10→20，
         所有給好感的地方一律加倍。加倍的好處正是這個：蕾娜的 +0.125 本來會被
         `addAffection` 的 1/4 對齊吃掉，×2 之後變 +0.25，剛好落在格子上。
         · 搭檔（諾薇兒／安雅）  S **+2**、A **+1**
         · 索菈娜（方向相反）    D **+2**、C **+1**
         · 蕾娜（不是搭檔，最難） S **+0.5**、A **+0.25**
       ⚠ 沒有 E 那一格（Ray 指定沒有 E，`tiers` 最後一級是兜底）。 */
    /* ⚠⚠ **ver -970：打開了**（Ray：「現在重新把 exp 放回去」）—— -725 關掉它的
       理由是「等有了等級系統再打開」，那個系統就是這一版的女主九級（`girls`）。
       ⚠ **兩個顯示點都問這一支**（結算頁與戰利品視窗，鐵律 8）。 */
    showExp: true,
    /* ══⚠⚠ **Boss 的加成**（ver -1024，Ray：「boss 經驗 2 倍錢 2.5 倍」）══
       「這一場是不是 Boss」問**敵人卡的 `boss`**（每一張卡都有那一格，同 `story`／
       `counterStagger` 的作法）；判定與相乘只有 `inspector.bossMul` 一處（鐵律 7）。
       ⚠ 連戰整段以**收段那一場**（帶 `sessionEnd` 的那隻）為準 —— 結算是那一場的事。 */
    /* ⚠⚠ **ver -1878 改定**（Ray：「Boss=1 則全能力+20% 經驗+50% 錢+100%」）：
       `stat` ＝ HP 與攻擊力 ×1.2，乘在 `enemy.setEnemy`（與 stage 加成同一個計算點）。
       ⚠ 錢是 `總HP × 等第比例 × money`，而總HP 已經含那 +20% —— 實拿約 ×2.4。 */
    bossMul: { exp:1.5, money:2, stat:1.2 },
    affection: {
      /* ══ ver -2177（Ray：「S 級蕾娜 +1 A 級 +0.5，出戰伙伴基本 +1，安諾 S 級再 +2 A +1，諾有用聖徒化額外 +1，
         安沒用夢魘化額外 +1，索有共鬥額外 +1，S 額外 +1，D 額外 +3，C 額外 +2」）══
         · `always`＝出場基本分；等第那一格疊在上面；`installUsed`／`installUnused`＝這一局有／沒有發動過 Install 再加。
         · 「有沒有發動」看的是 `state.partnerInstalls`（一局一份）。 */
      /* ══⚠⚠⚠ ver -2890（Ray：「女主好感改成以該女主為伙伴時戰鬥造成的傷害計算」「不加防刷上限，本來就有事件鎖」）══
         每局結算、每位伙伴：她當伙伴那幾場**實際扣到敵人的血量**（overkill 不算）÷ `perDamage` × 等第倍率（`gradeMul`），
         再疊 `install`。對齊 1/4 由 `progress.addAffection` 做；事件鎖（`progress.AFF_CAPS`）照舊夾。
         取代 -921「出場數最多全拿／平手均分」與 -2177 的 `partner`／`sorana` 等第定額（那兩欄已拿掉）。
         ⚠ 算式只有 `progress.applyRankAffection` 一支（鐵律 7）；這裡只放數字（鐵律 1）。 */
      perDamage: 600,
      gradeMul: {
        _:      { S:1.5, A:1.2, B:1, C:0.8, D:0.8 },   // 安雅／諾薇兒（＝沒有自己那一列的伙伴）
        sorana: { S:1,   A:1,   B:1, C:1.2, D:1.5 },   // 索菈娜方向相反
      },
      install: { nouvelle:{ used:1 }, anya:{ unused:1 }, sorana:{ used:1 } },
      /* ══⚠⚠⚠ ver -1024（Ray：「索拉娜只要出場就會好感+1，D＋3 C+2」）══
         · `always` ＝**只要出場就給**（不看等第）—— 她的性格是「打得爛也開心」，
           所以連保底都給；別人沒有這一格（沒寫＝0）。
         · `D`／`C` 是**在那之上再加**：D 總共 +4、C 總共 +3、其餘 +1。
         ⚠ 加總只有 `progress.applyRankAffection` 一支在做（鐵律 7）——
           不要把 `always` 併進每一格（那會變成「同一個保底寫了五份」）。 */
      renna:   { S:1, A:0.5 },                // ver -2177：S +1／A +0.5（原 0.5／0.25）
    },
    /* ⚠⚠ `counter` 是**每一次完美反擊（紅圈）**折抵的秒數 —— 武器卡上可以覆寫
       （`weapons[].counterSec`，ver -721：狙擊 −3，Ray 指定）。狙擊的黃橘圈都要挨傷、
       只有紅圈有回報，折得重一點才對得上那個風險。
       ⚠⚠ **只有紅圈算**（ver -721 修）：-706 之後黃圈與橘圈也會呼叫 `weaponCounter`，
         而計數掛在那裡 —— 於是「完美反擊」把三帶全算進去，一次威脅折 1.5 秒而不是
         0.5 秒，等第被灌水。判定只有 `defense` 分得出帶（同明晰之夢那一條，鐵律 7）。 */
    /* ══⚠⚠⚠ **錢＝敵人血量 × 評價**（ver -950，Ray：「money 簡易化，一概取用
       敵 hp x 評價：S 90% A80% B70% C60% D50%」）══
       ⚠⚠ **連戰是用整局併帳後的等第算一次**（Ray 定案）—— 血量取 `stats.totalHP`
         （中間幾場已經由 `bankSessionGain` 加總），等第取那一次併完的評價。
         逐隻各算一次再相加是另一件事（等第會失真，同 -601 對分數的那一條）。
       ⚠ 取代了兩套舊寫法：敵人卡的 `money.hpRatio`（逐卡的隨機區間）與
         `battleLoot.money` 的逐場擲骰 —— 同一筆收入三個來源，調起來永遠對不準（鐵律 7）。
       ⚠ 沒有 E 了（`tiers` 是 S/A/B/C/D 五階，D 接住所有人）。查不到就當 D。 */
    moneyByGrade: { S:0.9, A:0.8, B:0.7, C:0.6, D:0.5 },
    /* ⚠ `coop` ＝**獵手的共鬥發動一次加 20 秒**（ver -958 立 5、-959 改 10、
       **-1002 由 Ray 改 20**：「每一次使用共鬥，評價 +20 秒」）——
       正號是刻意的：共鬥期間**無敵**，那一段本來就好打，評價要把它還回去
       （同索菈娜搭檔卡上的 `timeKBonus`）。它是這張表裡唯一「用了技能反而變嚴」的項。 */
    penalty: { wrong: 2, assault: 3, block: 1, delay: 1, counter: -0.5,
               overkill: 0, perfectBoard: -1, maxBurst: -10, execution: -15, coop: 20 },
    /* ══⚠⚠ **整場無傷 ＝ 等第下限**（ver -626（-893 前用詞），Ray：「無傷基本讓他保證 S」）══
       ver -620 是「折 10 秒」，已推翻 —— 定額折秒的份量被**場的大小稀釋**：
       同樣 10 秒在 300 血的場值 16.7 分、在 1500 血的城鎮戰只值 3.3 分（五倍差），
       而「保證 S」是一句**等第**的宣告，用等第表達才不會被場的大小改寫。
       ⚠ 判定是 `stats.hitsTaken===0` —— 而 `hitsTaken` 已經把**腳本演出的擊數**
         扣掉了（劇情殺三連擊，見 combat 的 `_scriptedHits`），
         所以「除了劇情殺之外沒被打到」照樣算無傷（Ray 指定）。
       ⚠⚠ **無傷是個很硬的條件**：全程不點錯、不逾時、每一發大絕都完美防禦或反擊
         —— 任何一項破功就掉血，`hitsTaken` 就不是 0 了。
       ⚠ **不必另外加「太慢就不給」的上限**：大絕每 4~8 秒一次，拖得越久要連續完美的
         次數越多（拖到 200 秒約要連過 33 次）—— 無傷這個條件**本身就隨時間變難**，
         慢慢磨的漏洞是自限的。多加一條時間上限只是多一個要調的數字。
       ⚠ 分數一起抬到那一級的門檻（EXP 由分數算，等第與 EXP 不該互相打架，鐵律 7）。
       ⚠ 寫等第代號不寫 80：門檻在 `tiers` 上，那裡改了這裡要跟著對（鐵律 7）。 */
    flawlessFloor: 'S',
    /* 等第門檻（分數下限，由高到低）。⚠ 同上：形狀，不是難度旋鈕。
       ⚠ 最後一級 D 是 0 ＝ 兜底，所以永遠評得出等第、而且**沒有 E**。 */
    tiers: [
      { grade: 'S', min: 80 },
      { grade: 'A', min: 65 },
      { grade: 'B', min: 50 },
      { grade: 'C', min: 35 },
      { grade: 'D', min:  0 },
    ],
    exp: {
      mult: 8.7,          // 非整數倍率，避免整齊倍數
      offset: 137,        // 質數基底，保證三位數起跳
      overkillExp: 3,     // 每點 overkill 額外 +3 EXP（EXP 展示用，不影響評價）
      jitterMod: 7,       // 用分數尾數做微擾，讓 EXP 數字不整齊
      /* ══⚠⚠⚠ **索菈娜的 EXP 方向相反**（ver -970，Ray：「如果是索拉娜拿 exp
         也就是 Rank 越低 exp 越高，跟其他兩人反過來」）══
         作法是**把分數鏡射**（`100 − 分數`）再走同一個式子（鐵律 7：不要另訂一條
         公式）—— 所以她的 D 約 1000、S 約 137，與另外兩位剛好對稱。
         ⚠ 這與好感那邊是**同一個性格**（`affection.sorana` 是 `{D:2, C:1}`，
           而 `affection.partner` 是 `{S:2, A:1}`）—— 一個角色一套方向，
           不要讓 EXP 與好感各講一套。
         ⚠⚠ **所以 EXP 是「逐個收款人各算一次」的**：同一局裡諾薇兒與索菈娜平手
           均分時，兩人各拿**自己那條公式**的一半，不是同一個數字對切。
           計算只有 `inspector.expForWho()` 一支（鐵律 7）。
         ⚠ 用名單不用布林：日後再有一位反向的角色就加進來（同 `except` 的寫法）。 */
      invertFor: ['sorana'],
      /* 女主拿到的 EXP 整體倍率（ver -1829，Ray：「女主們的經驗值取得量減半」）。
         乘在 `inspector.expForWho` 那一個計算點（鐵律 7），結算頁顯示的也是乘完的數字。 */
      girlMul: 0.5,
      /* ══ 升級的聲音（ver -1033，Ray：「升級播放 se_lvup…同時各角色語音」）══
         SE 是**全域**的一聲（誰升級都一樣），角色語音在各自的搭檔卡上
         （`partners[who].levelUpVoice`）—— 兩層同時播，播放只有
         `inspector.levelUpSound()` 一支（鐵律 8）。 */
      levelUpSe: 'se_lvup',
    },
  },

  /* ------------------------------------------------------------------ *
   *  三之三、過渡禎（transitions）— 開始/結束的淡入淡出全畫面轉場
   *  ------------------------------------------------------------------
   *  淡入後停留，等「輕觸畫面繼續」才淡出並進入下一畫面（不自動停留幾秒）。
   *  fadeMs = 淡入/淡出各自時長（同時作為「淡入完成、開放輕觸」的門檻）。
   *  hint   = 淡入完成後顯示的繼續提示文字。
   *  start  = 點「開始遊戲」→ 輕觸後才真正開戰（畫面在不透明遮罩後切換）。
   *  finish = 勝利進結算前；fail = 戰敗進結算前。cn 中文大字；en 英文小字（每元素一行）。
   * ------------------------------------------------------------------ */
  transitions: {
    fadeMs: 300,
    hint: i18nT('輕觸畫面繼續'),
    /* ⚠ **已停用**（ver -433，Ray：「戰鬥結算畫面放置過久會自動退回主頁，取消此機制」）。
       欄位留著當紀錄，`modules/inspector.js` 已經沒有人讀它 —— ver -430 之後這一頁
       常常是岔路（繼續／再戰／放棄），時間到了自己走人等於幫玩家做了決定。 */
    resultAutoMs: 70000,
    start: {
      cn: i18nT('驅逐開始'),
      autoMs: 3000,     // 3 秒內沒點 → 強制進入戰鬥
      en: [
        'For thou art of dust; unto dust shalt thou return.',
        'And in the end, thou shalt be brought unto silence.',
      ],
    },
    finish: {
      cn: i18nT('驅逐完成'),
      autoMs: 3000,     // 3 秒內沒點 → 自動進結算
      en: [
        'The Lord shall send forth Her apostles.',
        'The hour of Her revelation shall come.',
        'And all flesh shall repent.',
      ],
    },
    fail: {
      cn: i18nT('驅逐失敗'),
      fadeInMs: 2000,   // 黑白定格後，戰敗畫面慢慢浮現（淡入約 2 秒；淡出仍用全域 fadeMs）
      autoMs: 3000,     // 3 秒內沒點 → 自動進戰敗結算
      en: [
        'O lamb burdened with sin—follow thou thy Shepherd, and go forth unto the Beyond...',
      ],
    },
  },

  /* ------------------------------------------------------------------ *
   *  四、敵人（Enemy）
   *  name   = 顯示名稱（敵人區上方）
   *  image  = 敵人立繪鑰匙
   *  hp     = 血量（雜魚建議 ~150，測試耐打用 500；Boss 拉高血量即可）
   *  attack = 大絕一擊傷害
   *  image / sound 都對應最下面 ASSETS。
   *  新增敵人：複製一段，改鑰匙名、名稱、圖、血量。
   *  立繪檔名規約：角色_變體_CI（例 Saint_TR_CI／Saint_UG_CI／Saint_GT_CI／GunWitch_Boss_CI）。
   * ------------------------------------------------------------------ */
  enemies: ENEMIES,
  /* ══ 劇情插入戰（ver -375（-893 前用詞））══
     腳本裡寫 `{ battle:'guild_hunter' }` 時查這張表。**單敵一場**，打完直接交還劇情。
     ⚠ 與「教學戰」不同：教學那一場有台詞、有教到破防為止的閘門；這裡只是一場架。
     ⚠ 欄位只放「這一場」的規則，敵人本身的數值一律在 `enemies` 那張卡上 ——
       同一隻怪之後在別的場次登場時，卡不必抄第二份。
       noSaint / noPartner ＝ 這一場不能用聖徒化與搭檔技（Ray 的稿子指定）。 */
  battles: {
    /* `allowLose`（ver -376（-893 前用詞），Ray 定案）：**除標明劇情殺／可戰敗之外，戰敗一律接
       Game Over 畫面回主選單**。所以這一欄不寫＝打輸就 Game Over；
       只有「劇本要它被打輸」的場次才寫 `allowLose:true`（輸了接著演）。 */
    /* ⚠⚠ `special:true`（ver -698，Ray：「城鎮偶有特殊戰（賞金獵人挑釁、抓賊等
       非戰鬥探索），戰敗就後送旅店。特殊戰原則上不可重覆挑戰、過了就沒了，
       所以沒有劇情 flag 問題」）—— 戰敗按「放棄」回城時**不回檔**（main.giveUpToCity）。 */
    /* ⚠⚠ `noEvalBeforeStage:2`（ver -729（-893 前用詞） 原是 noEval:true；**-756 Ray 改**：
       「帝都賞金獵人戰如在 stage2 才打，就要放蕾娜評價」）——
       stage 0/1 打＝她還是「監察官」，不評（-729 的理由）；玩家拖到出航之後
       （stage2+）才回頭打，她已經在結算頁講評了，這一場照評。
       判定在 inspector.pickEvaluator（問結算那一刻的 stage，唯一讀點）。 */
    /* ⚠ ver -1060（Ray：「賞金獵人戰被加了一條沒有評價的註解，把它拿掉」）：
       `noEvalBeforeStage:2` 撤掉 —— 回到 -670 的通則「預設就有評價」。 */
    /* ⚠⚠⚠ **ver -1130 收斂成一條全域規則**（Ray：「stg1 以後打靶之外每場必出評價，
       就這麼簡單」）：這一場**不再自己寫** `noEvalBeforeStage` ——
       「第 0 章不評」現在是 `script/evaluation.js` 的 `FROM_STAGE`（全域一處），
       打靶則是卡上的 `noEval`。兩層加起來就是 Ray 那一句話。
       （-1129 曾在這裡填 `noEvalBeforeStage:2`，那會讓 stage1 也不評，與他的話相反。
         欄位機制留著給日後某一場真的要特例時用，目前沒有卡在用。） */
    guild_hunter: { enemy:'guild_hunter', bg:'../enemy/guild_hunter_battle_bg', special:true, noSaint:true, noPartner:true },   // bg（ver -2856）：專用戰鬥背景（背景副理 5506d021，Ray：「可以」；觀眾 Wan 動態待交，先靜態）—— 戰鬥卡的 bg 蓋過敵人卡的 captal_guild_day
    /* ══⚠⚠ 東方泊地・公會的賞金獵人（ver -1346，Ray 交稿：「先用帝都的賞金獵人圖
       敵卡也是」「（戰鬥結束）（無評價）」）══
       ⚠⚠ **另開一張卡、不直接借 `guild_hunter`**：`enemy` 是同一隻沒錯，但這一場
         的規則不同 ——
         · `noEval:true` ＝這一場**不評價**（Ray 明寫）。帝都那張沒有這一格，
           到了本章蕾娜是會評的（§6.5.2「預設就有評價，沒有的是特例」）。
         · **不寫 `special`** ＝這是約會途中的劇情戰，不是玩家自己走過去挑的特殊戰
           —— 戰敗走回檔（§6.5.2 那張表），不是「一次就送旅店」。
       ⚠ 照舊不給聖徒化／搭檔技（同帝都那一場：對手是人類，不是禍魘）。 */
    /* ⚠ ver -1375：`enemy` 由借來的 `guild_hunter` 改成東泊自己的 `bounty_ep`
       （Ray 交了 man_bounty_EP）。-1346 那句「先用帝都的」到此為止。 */
    ep_guild_hunter: { enemy:'bounty_ep', noEval:true, noSaint:true, noPartner:true },
    /* ══ 里朋莊園（ver -1793，Ray 交稿）══ 一路打進去算**同一局**（`session:'ss_raid'`），
       沙龍的馬努收段（`sessionEnd`）—— 中間幾格不結算、不閉棺（§6.5.4.3）。
       門房→棕櫚車道→噴泉前庭→馬車房→大廳→沙龍，敵人照稿。 */
    ss_lodge:     { enemy:'thug_squad_gate',  session:'ss_raid' },
    ss_avenue:    { enemy:'thug_squad_avenue',   session:'ss_raid' },
    ss_forecourt: { enemy:'thug_squad_forecourt', session:'ss_raid' },
    ss_carriage:  { enemy:'thug_squad_carriage', session:'ss_raid' },
    ss_hall:      { enemy:'thug_squad',   session:'ss_raid' },
    /* ver -2323／-2324：紫月軍小隊 1～7（溫斯摩爾港守城戰；守城戰玩法還沒做 ⇒ 先立卡，腳本還沒引用）。 */
    /* ver -2343（Ray：「剩下五場灰衣士兵是一局單獨結算」）：守城戰的五場灰衣＝同一局 `ws_def`；
       最後打掉的那一場由守城戰換成 `<卡>_end`（收段＝結算），見下面那段自動生成。 */
    ws_purple_1:  { enemy:'purple_squad_1', session:'ws_def' },
    ws_purple_2:  { enemy:'purple_squad_2', session:'ws_def' },
    ws_purple_3:  { enemy:'purple_squad_3', session:'ws_def' },
    ws_purple_4:  { enemy:'purple_squad_4', session:'ws_def' },
    ws_purple_5:  { enemy:'purple_squad_5', session:'ws_def' },
    ws_purple_6:  { enemy:'purple_squad_6' },
    ws_purple_7:  { enemy:'purple_squad_7' },
    /* ver -2327（Ray 的稿）：市政廳第一戰＝白衣衛隊；守城戰清完之後的米夏戰（打得贏：NI 回滿後再清一次）。都是劇情戰，打輸回檔到第一戰前的對話。 */
    ws_guards:    { enemy:'ws_guards', story:1 },
    ws_misha:     { enemy:'ws_misha', story:1 },
    /* ver -2335（Ray 的稿：「夢魘米夏戰，伙伴為尼莫」）：米夏單翼化之後那一場，搭檔強配尼莫；曲子＝尼莫（稿上那一段起就是尼莫 BGM）。 */
    ws_misha_ni:  { enemy:'ws_misha_ni', partner:'nemo', story:1, bgm:'nemo', bg:'uc_crown_altar_lit' },   // 背景＝深淵樹海祭壇紫紅暮色版（12-18 A.L.「夢魘米夏戰加背景」；卡上 bg 優先於城鎮那一格，劇情這一場也吃它）
    ss_manu:      { enemy:'manu',         session:'ss_raid', sessionEnd:true },
    /* ══ 羅賽爾廢城（ver -1839，Ray 的放怪表）══ 同一個遭遇段落 `dunmor_wild`，收局＝踏進安全區（rest）。
       ⚠ 借來的幾張敵人卡（王座徘徊者／守墓者／鹿主）在原本的地圖是劇情戰，這裡各開自己的戰鬥卡：
         原本那幾張戰鬥卡帶著那一段的對白與收段設定，不能直接借。 */
    /* ⚠ ver -1858：四座小祭壇的守護者＝**結算怪**（Ray 的稿：「ABCD 皆為結算怪」）⇒ `sessionEnd`；由那一格的劇情段落發動（script/town.js）。 */
    dm_ossuary: { enemy:'ph_mercy_remnant', session:'dunmor_wild', sessionEnd:true },   // 骨龕：慈愛殘像
    dm_cairn: { enemy:'ph_silent_waiter', session:'dunmor_wild', sessionEnd:true },   // 積石塚：靜默等待者
    dm_kingsbarrow: { enemy:'ph_hairbound', session:'dunmor_wild', sessionEnd:true, evalNoGrade:true },   // 蕾娜不給評價（只說「……」，evaluation.js 的 BY_BATTLE）   // 王塚：纏髮之人
    dm_brochtop: { enemy:'ph_gifted', session:'dunmor_wild', sessionEnd:true },   // 圓塔頂：才能祝福之人
    dm_nemeton: { enemy:'ph_sword_angel', session:'dunmor_wild' },   // 聖林祭場：執劍天使
    dm_southgate: { enemy:'dm_lost_guardian', session:'dunmor_wild' },   // 南壘門：逝去的守護者（夢魘娜塔莉改名）
    dm_watchW: { enemy:'bl_dragon_chase', session:'dunmor_wild' },   // 西望樓：王座徘徊者（ver -1840 Ray：「用 B 的那張」＝enemies.xlsx 上 tier B 的追逐戰那隻）
    dm_watchE: { enemy:'gk_seal', session:'dunmor_wild' },   // 東望樓：守墓者 seal
    dm_tannery: { enemy:'ph_slaughter_witch', session:'dunmor_wild' },   // 鞣皮坊：殺戮魔女
    dm_lakeshore: { enemy:'sf_deer_nightmare', session:'dunmor_wild' },   // 湖岸：變異樹靈鹿主
    dm_headshrine: { enemy:'ph_coffin_bearer', session:'dunmor_wild' },   // 石首龕：負棺者
    /* 野怪池：enemies.xlsx No.063～072（聖遺物系十隻），出怪率 30%（wildSpawn.rate）。 */
    dm_relic_mirrorchoir: { enemy:'relic_mirrorchoir', session:'dunmor_wild' },
    dm_relic_bellows: { enemy:'relic_bellows', session:'dunmor_wild' },
    dm_relic_confessional: { enemy:'relic_confessional', session:'dunmor_wild' },
    dm_relic_hourglass: { enemy:'relic_hourglass', session:'dunmor_wild' },
    dm_relic_keyward: { enemy:'relic_keyward', session:'dunmor_wild' },
    dm_relic_lectern: { enemy:'relic_lectern', session:'dunmor_wild' },
    dm_relic_censerlung: { enemy:'relic_censerlung', session:'dunmor_wild' },
    dm_relic_veilhands: { enemy:'relic_veilhands', session:'dunmor_wild' },
    dm_relic_wheelpsalm: { enemy:'relic_wheelpsalm', session:'dunmor_wild' },
    dm_relic_chalice: { enemy:'relic_chalice', session:'dunmor_wild' },
    /* ══⚠⚠⚠ 鏡湖・出口前的那一場（ver -1524，Ray 的 Stage10-A 稿）══════════════
       ⚠⚠ **`allowLose:true`** —— 稿上**勝敗都有台詞**（「不愧是學長」／「你是不是
         沒睡飽呀」），所以這是「劇本要它可以被打輸」的場次（§6.5.2）：
         輸了不走 Game Over，跳到腳本那一拍的 `onLose` 標籤接著演。
       ⚠ **不禁聖徒化／搭檔技**：Ray 沒說要禁，而憲法那條是「**禁了要明寫**」
         —— 不要因為對手是人就自己補上（賞金獵人那兩張是 Ray 明寫的）。
       ══⚠⚠ **音樂（ver -1542，Ray：「nemo 戰預設 bgm 為 PerituneMaterial_Prairie5_loop，
         評價結束後結束」）**══
         · `bgm:'nemo'`      ＝ Prairie5（-1508 就備好的那一支，`ASSETS.bgm_nemo`）
         · `bgmAfter:'@town'` ＝ **打完接回「這張圖的曲子」**（鏡湖＝`sylblanc`）
           —— 那就是「評價結束後結束」：`resumeFrom` 跑在**結算頁收掉、劇情接回來**
           那一刻（§6.5.2），所以尼莫那一首正好放到評價演完。
         ⚠ **不要寫成 `bgmAfter:'sylblanc'`**：曲名的真相只有 `TOWNS[].bgm` 一處
           （鐵律 7），卡上抄一份日後一定有一邊沒跟上。
         ⚠ `bgmAfter` **只有打贏才吃**（`res.lost` 就走回戰前那一首）—— 而這一場
           `allowLose`，戰前那一首本來也是鏡湖的 `sylblanc`，兩條路殊途同歸。
         ⚠⚠ **`bgmOnRise:true`（ver -1545，Ray：「推棺的時候就要換尼莫戰 bgm 了」）**：
           預設是**撞頂**才進曲（ver -356 定的：上推那一秒還是劇情的餘韻）——
           這一場改成**門開始上推那一瞬**就換。走既有的那一格（-1433 追擊戰同一支），
           `story` 那邊只問「要不要早播」，播放點仍然只有 `riseCue` 一個（鐵律 7）。 */
    lk_nemo: { enemy:'nemo', allowLose:true, bgm:'nemo', bgmAfter:'@town', bgmOnRise:true },
    /* ══ 薇拉馮德夜襲・尼莫（ver -2269，Ray：「戰鬥開始（搭檔限諾薇兒）」）══ 劇情戰（城鎮段落 `storyBattle`，打輸回檔）。
       `saintFlag` ＝打贏時這一場用過聖徒化就插這支旗 —— 戰後賽西莉那一句分兩種說法（combat.win 讀）。 */
    /* ver -2273（Ray）：戰後放 RetroRoman_Battle；背景＝窗戶破碎的房間。
       ⚠ ver -2277（Ray：「尼莫的戰鬥曲是固定的」）：戰鬥本身照舊是尼莫的 Prairie5（`bgm:'nemo'`）。
       ⚠ 破窗房間（`vela_innroom_broken`）與 `script/town.js` 的 `VF_ROOM_BG` 是同一張，改一邊要改另一邊。 */
    vf_raid: { enemy:'vf_nemo', partner:'nouvelle', story:1, bgm:'nemo', bgmAfter:'retroroman', bg:'vela_innroom_broken', saintFlag:'vf_raid_si' },
    /* ══ 孤舟島・尼莫戰（ver -2307，Ray 的稿）══ 回島那一段的劇情戰（城鎮段落 `storyBattle`，打輸回檔）。
       敵人卡沿用薇拉馮德那一隻（`vf_nemo`）；曲子同尼莫（Prairie5），打完接回島上的曲子。 */
    li_nemo: { enemy:'vf_nemo', story:1, bgm:'nemo', bgmAfter:'cecilie' },   // ver -2311（Ray）：打完接回賽西莉的曲子
    /* 米夏戰（ver -1957，測試用；Ray：「開個米夏戰來試試」）。⚠ 還沒有任何腳本用它 ——
       正式的米夏戰（STORY_ROADMAP：第四遺蹟「打不贏」、終戰）要另外開卡、另外決定 allowLose。
       曲子先借尼莫戰那一首。 */
    test_misha: { enemy:'misha', allowLose:true, bg:'holyseedungeonwhole' },   // 曲子跟著敵人卡（Havoc）
    test_nemo_dream: { enemy:'nemo_dream', hpLock:1, bgm:'nemo', bg:'lake_shingle_battle_day' },   // 尼莫夢境戰測試（12-21）：待機＋左閃開槍 D＋右閃開槍 M＋雙手開火 A；鎖血；背景＝鏡湖碎石灘戰鬥版（12-21 A.L. 四宮格選 1，路中間那排石頭換成平石板）
    test_nemo14: { enemy:'nemo14', hpLock:1, bgm:'nemo', bg:'lake_shingle_battle_day' },   // 14 歲尼莫（見習騎士）素材測試（12-22 A.L.「先進版，劇情還沒寫」）：剪好一支接一支；背景暫借夢境戰
    test_anya_nightmareboss: { enemy:'anya_nightmareboss', hpLock:1, bgm:'bgm_puppeteer', bg:'uc_crown_altar_lit' },   // 安雅夢魘 Boss 素材測試（12-25 A.L.「連卡一起開」）：先只有待機 I；背景暫借夢魘米夏戰
    test_anya_rampage: { enemy:'anya_rampage', hpLock:1, bgm:'bgm_puppeteer', bg:'uc_crown_altar_lit' },   // 暴走安雅待機測試（12-29）：先只有待機 I；背景、曲子同夢魘安雅測試戰
    test_misha_onewing: { enemy:'misha_onewing', hpLock:1, bgm:'bgm_puppeteer', bg:'uc_crown_altar_lit' },   // 單翼米夏測試（12-30）：待機＋A＋D；背景同夢魘米夏戰、曲子暫借
    test_nemo_saint: { enemy:'nemo_saint', hpLock:1, bgm:'nemo', bg:'lake_shingle_battle_day' },   // 聖徒尼莫待機＋金眼氣浪測試（12-25）
    test_nemo_heavy: { enemy:'nemo_heavy', hpLock:1, bgm:'nemo', bg:'lake_shingle_battle_day' },   // 重裝尼莫（MG08＋Kar98k）素材測試（12-23）：剪好一支接一支；背景暫借夢境戰
    /* 羅賽爾廢城主祭壇（ver -1969，Ray 的「羅塞爾廢城_台詞差分」）：護衛戰 → 米夏戰。
       ⚠ 米夏戰**打不贏**（卡上 lastStand：血到 1 → NI → 劇情殺）⇒ `allowLose`，腳本 `onLose` 接後面的戲。
       曲子沒指定，走預設戰鬥曲。 */
    dm_misha_guards: { enemy:'uc_guards', bg:'uc_crown_altar_lit' },   // 12-16：深淵樹海祭壇
    /* 地下古城 → 深淵樹海（12-14，A.L. 的稿；script/uc_story.js、flight UC_STORY）。
       · uc_bug_fight：地底河的第一場戰鬥（蟲）—— 諾薇兒昏倒 ⇒ 不能派她（夥伴限索菈娜／安雅）。敵人暫借吸根蚊（佔位，等敵人副理定）。
       · uc_lift_dragon：升降梯平台戰（龍趴在平台上跟著升降梯，背景不斷下移）—— ⚠ 佔位：暫借樹寄生龍的卡與背景，
         「背景不斷下移」的戰鬥演出要空戰／背景副理做。 */
    uc_bug_fight:   { enemy:'uglake_rootgnat', ship:true, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180, story:1, partner:'sorana', partners:['sorana','anya'],
      /* 怕蟲那一段：**進戰鬥才演**（12-15 A.L.），台詞照 12-14 的稿。站位同飛行段：蕾娜／諾薇兒左、索菈娜／安雅右。打贏過就不再講。 */
      talkOnce:'uc_bug_talk', talkSides:{ renna:'left', nouvelle:'left', sorana:'right', anya:'right' },
      talk:[ { trigger:'battleStart', lines:[
        { who:'renna',    img:'tut_renna_intense2', text:i18nT('果然有呢，禍魘。') },
        { who:'anya',     img:'tut_anya_scare',     text:i18nT('噫！'), se:'se_enemy_bug01' },
        { who:'renna',    img:'tut_renna_covermouth',    text:i18nT('啊，原來安雅小姐怕蟲啊。') },
        { who:'anya',     img:'tut_anya_nervous',       text:'蕾娜、不怕嗎？' },
        { who:'renna', img:'tut_renna_laugh', text:'怕啊，可是比幽靈可愛一萬倍！' },
        { who:'sorana',   img:'tut_sorana_think',   text:i18nT('我懂……看起來就很難吃的樣子。') },
        { who:'renna',    img:'tut_renna_arguecute',    text:i18nT('妳才不懂啊！評判的標準很奇怪吧！') },
        { who:'nouvelle', img:'tut_nouvelle_stare', text:i18nT('……') },
        { who:'sorana',   img:'tut_sorana_talk',    text:i18nT('哪有，妳看諾薇兒就很冷靜啊。') },
        { who:'nouvelle', img:'tut_nouvelle_faint', text:'' },
        { who:'anya',     img:'tut_anya_panic',     text:i18nT('昏倒了！') },
        { who:'sorana',   img:'tut_sorana_panic',   text:i18nT('現在這麼忙、別睡啊！') },
      ]} ] },
    uc_lift_dragon: { enemy:'tree_dragon_lift', story:1, bgm:'dramatic5' },   // bgm＝Dramatic5（12-18 A.L.「樹寄生二番戰用這首」；卡上寫死，蓋過安雅搭檔曲）   // 12-14 A.L.：二番戰改用攀在平台邊緣的那一張（背景 uc_lift_platform）
    dm_misha:        { enemy:'misha', allowLose:true, bg:'uc_crown_altar_lit' },   // 12-17 A.L.「背景改成 mishasting 的色調跟背景 但保留樹海」：同構圖的紫紅暮色版
    /* ══ 守墓者（ver -1525）══ 三張追擊、一張決戰（規格 §九）。
       ⚠ 都不寫 `sessionEnd`：追擊那三場是一場一結算（玩家被追上就打一場）；
         決戰那一張是這一段的終點，等 ⑨ 追逐機制接上時再決定要不要收段。
       ⚠ 不禁聖徒化／搭檔技（Ray 沒說要禁，憲法那條是「禁了要明寫」）。 */
    /* ══⚠⚠⚠ **古墓的每一場都屬於同一局**（ver -1601，Ray：「打完守墓者不應該結算，
       踩安全點才結算」）══ `session:'tomb_wild'` ＝與那張圖的雜兵**同一局**
       （§6.5.4.3：整張探索地圖算一局，中間打幾場都不結算，
       **走到安全點（`rest:true`）才閉棺**）。
       ⚠⚠ 局 id 與 `wildBattlesFromSpawnAt` 自動生的那 26 張**必須一樣** ——
         不一樣的話「守墓者那一場」自成一局，打完照樣結算一次。
       ⚠ **不寫 `sessionEnd`**：這張圖的收局點是**安全點**（二層梯廳／三層梯廳／
         底層祭壇），不是某一場戰鬥。離圖時 `leaveMapRitual` 會兜底。 */
    tomb_gk1:  { enemy:'gk_seal',   session:'tomb_wild' },
    tomb_gk2:  { enemy:'gk_seal',   session:'tomb_wild' },   // 12-04 Ray：「錯格重影拿掉 沒什麼意思」「兩場都改聖印失效」
    tomb_gk3:  { enemy:'gk_many',   session:'tomb_wild' },
    tomb_gk_final: { enemy:'gk_crypt', session:'tomb_wild' },
    /* ══⚠⚠⚠ **底層那一段的三場**（ver -1671，Ray 交稿＋指定用哪張卡：
       「獨戰場用 many／夢魘用 offset／終戰用 crypt」）══════════════════════════
       三場都**沿用既有的守墓者卡**，一隻新怪都沒開（鐵律 7：同一隻怪的數值只有一份）。
       ⚠ 三場都 `session:'tomb_wild'` ＝與整張圖同一局 —— 這一段的收局點是
         **底層梯廳那個 `rest:true`**（走進去就閉棺結算），不是某一場戰鬥，
         所以三張都**不寫 `sessionEnd`**。 */
    /* ① 墓主降臨（蕾娜「啊！」之後）—— **獨戰、沒有夥伴**。
       ⚠⚠ `noPartner` ＋ `noSaint` 兩格都要寫：ver -681 Ray 定的「沒有夥伴＝
         什麼技都沒有，也沒有聖徒化」是**規則**，但引擎不會自己推 ——
         少寫 `noSaint` 就變成「身邊沒有人，卻還聖徒化得出來」。 */
    /* ⚠⚠⚠ **`solo:true` ＝這一場身邊真的沒有人**（ver -1683，Ray：「無伙伴的那場
       戰鬥不能裝備任何夥伴，剛剛我跑給的是安雅」）——
       `combat.startGame` 看到它就 `setPickedPartner(null)`（`state` 的唯一真相）。
       ⚠⚠ `noPartner` **擋的是主動技**（「有人，但這一場不准用」），擋不掉
         「誰站在破防計量表上」—— 兩格語意不同，**要無夥伴就得寫 `solo`**。
         -1672 我只寫了 `noSaint`＋`noPartner`，所以安雅照樣跟著上場。 */
    /* ⚠⚠⚠ **ver -1715 改成有夥伴**（Ray：「原本無伙伴那場改成可用安雅與索，預設索」）——
       `solo`／`noSaint`／`noPartner` 三格一起拿掉（那三格是「身邊沒有人」的落地，
       人回來了就沒有理由留）。`partners` ＝這一場**准帶**的名單、`partner` ＝**預設**：
       玩家先前在整備頁選的是名單裡的人就照他的（安雅），否則落回預設（索菈娜）。
       判定只在 `combat.startGame` 一處（鐵律 8）。諾薇兒此時已熔斷出局，名單本來就不含她。 */
    tomb_low_solo: { enemy:'gk_many', session:'tomb_wild', partner:'sorana', partners:['sorana','anya'],
      enterClip:'resources/enemy/anim/mon_gravekeeper_seal_to_many_v1/' },   // 12-08 Ray「底層第一戰改成出場播放變身動畫就好 一進底層就把聖印失效清掉」：直接是數不清，出場片＝變身片（聖印失效的動檔一張都不載）；取代同日的 morph hp80   // 12-08 Ray「數不清第一次出場時是聖印失效 hp被打到80以後播變身動畫 變成數不清」（80＝80%）；換卡那一刻放掉聖印失效的動檔
    /* ② 安雅介入 —— **一開打就是惡夢化**（稿：「主角一開戰就是夢魘化的強化狀態」）。
       ⚠ `niStart` 的實作在 `combat.startGame` 尾端（走 `saint.activateNightmare`
         那個唯一入口，鐵律 8）；CI（`ci_anya_ni`）與 vo 由它播，**腳本那一拍不要再播一次**。
       ⚠⚠ `partner:'anya'` ＝這一場強制換安雅（同 `np_nightmare` 那一場的理由）：
         惡夢化是**她的**技，破防計量表上的臉與被動都要對得起來。
       ⚠ `noPartner` 照留：主動技仍然只由這張卡的 `niStart` 帶出來，玩家自己發動不了。 */
    /* ⚠⚠ `fullHp` ＋ `niBonusSec` 都是 ver -1672 Ray 追加的，**只限這一場**：
       「強制夢魘化的那一場要從滿血開始，並且加 5 秒」。
       前一場（`tomb_low_solo`）通常會把血打得很低，而惡夢化的長度是由發動時的
       血量算的（-974）⇒ 不滿血開場的話這一段只有一兩秒。 */
    tomb_low_ni: { enemy:'gk_many',   // 12-04 由 gk_offset 改成 gk_seal；12-08 Ray 改成數不清（聖印失效變身之後就不再出場）
      session:'tomb_wild',
      partner:'anya', niStart:true, noSaint:true, noPartner:true,
      fullHp:true, niBonusSec:5, allStars:'anya' },   // 12-08 Ray「只限該場安雅是九星全開的狀態」
    /* ③ 祭壇終戰 —— **最終型態**（稿：「怪名從守墓者換成『伊甸古墓』」「夥伴限安雅」）。
       ⚠⚠ `enemyName` 是**戰鬥卡**的覆寫（實作在 `enemy.setEnemy`）：那一場用的就是
         `gk_crypt`，而「牠其實是古墓本身」是**這一場的揭露**、不是那隻怪的屬性 ——
         改敵人卡會連追擊時遇到的同一張卡一起改名。
       ⚠ 「夥伴限安雅」＝ `partner:'anya'`（強配），**不寫 `noPartner`** ——
         她的主動技在這一場是可以用的（稿上沒有禁，而§6.5.2 那條是「禁了要明寫」）。 */
    /* ⚠⚠⚠ **`noSaint` 拿掉了**（ver -1700，Ray：「墓主終戰不知為何安雅無法 NI」）——
       這一場強配安雅，而右滑的唯一入口 `saint.activateSaint` **第一行**就擋 `noSaint`，
       擋在「搭檔是安雅 → 惡夢化」那個分流之前 ⇒ 寫了 `noSaint` 就等於**連 NI 一起禁**。
       ⚠ 諾薇兒已熔斷出局、夥伴強配安雅，這一場本來就不可能聖徒化，這一格是多寫的。 */
    tomb_low_final: { enemy:'gk_crypt', session:'tomb_wild', sessionEnd:true,   // 12-08 Ray「祭壇打完也要結算」（評價台詞在 evaluation.js 的 BY_BATTLE）
      partner:'anya', partners:['anya','sorana'], enemyName:i18nT('伊甸古墓') },   // 12-07 Ray「這一場只有安雅＋索拉娜」：墓穴突襲帶走一位就換另一位（combat.cryptTakePartner），開場仍派安雅
    /* ══⚠⚠ 貝利薩爾・祭壇的那一場（ver -1353，Ray 的稿：「進入戰鬥，雖是 boss
       但只是**略弱的中 boss 水準**」）══
       ⚠ 敵人是 `bl_dragon_chase`（古城裡的龍，拘束態立繪）—— 它的數值是 Ray 指定
         「先用獨角虎」（hp 500），正好就是「略弱的中 boss」那一級，不另調。
       ⚠ **打完牠會逃走**（稿：索「喔，逃了！」）⇒ 這一場是這一局的**結算點**：
         `sessionEnd` 不寫（它本來就不屬於任何 `session`），打完照常閉棺結算。
       ⚠ **不禁聖徒化／搭檔技**：Ray 沒說要禁（禁了要明寫，同北泊城鎮戰那一條）。
       ⚠ `bgm`／`bgmAfter` 都不寫：這一場是**遭遇龍之前**，照 Ray 的分法整段都是
         古城固有的 `numina`（戰前那一首，打完自己接回來）——
         `gothic` 要到那一夜的追擊才換（見下面那一組的說明）。 */
    ep_belisar_altar: { enemy:'bl_dragon_chase' },
    /* ══⚠⚠⚠ 那一夜的奪回戰（ver -1387，Ray 交稿）══════════════════════════════
       三張敵卡 ver -1343 就交了，當時的註解寫著「**還沒有任何戰鬥卡指到它們**
       —— 那是腳本那一批的事」。這一批就是它。

       ⚠⚠ **追逐戰一張卡打四次**（`bl_chase`）：四場是**同一隻怪**、同一組數值
         （鐵律 7：一張卡一組數值；開四張只會讓它們日後走鐘）。
         「第幾次」是**腳本的事**（那四拍各自的台詞），不是卡的事。
       ⚠ 追逐那四場**不結算**（`session` 同一段、只有王座那一場 `sessionEnd`）——
         照 §6.5.4.3：打掉一隻直接接下去，閉棺與結算留給收段那一場。
         ⚠ 空中那一場是**另一局**（中間上了船、換了場景），所以它自己收自己。
       ⚠ `noEval` 都不寫 ＝ 照舊由蕾娜評（§6.5.2「預設就有評價，沒有的是特例」）。
       ⚠ 聖徒化／搭檔技都不禁：那一夜四個人都在。 */
    /* ══⚠⚠⚠ **那一段的四首曲子**（ver -1398，Ray 交辦）══════════════════════
         遭遇龍**之前**  古城固有的 `numina`（`TOWNS.belisar.bgm`，這裡不抄第二份）
         遭遇＋追擊      `gothic` —— **一路播到王座戰結束為止**
         王座戰結束後    `crisis` —— 直到登船
         登船～空中戰前  `warhorn`（腳本那一拍，`DRAGON_LINES.throne`）
         對龍空戰        `irregular`
       ⚠⚠ **卡上的 `bgm` 是 ASSETS 的全名**（`bgm_gothic`）、**`bgmAfter` 是短名**
         （`crisis`）—— 兩格查的是不同的表，這是既有的慣例（同 `np_nightmare`）。
       ⚠⚠ **ver -1444 更正**：上面那句「chase① 的第一拍換成 gothic」**已經不成立** ——
         那一行是 -1398 的遺物，-1444 拿掉了（它讓音樂比槍棺早四拍起來，Ray 連報三次）。
         整段追擊不斷曲現在由**兩件事**接住：① 城上的 `bgmWhen`（`need:'bl_chase1'`，
         -1420 立）② 這張卡的 `bgmAfter:'gothic'`（補 ① 生效之前的那個空窗）。
       ⚠⚠ 只有**王座那一場**寫 `bgmAfter:'crisis'`：Ray 的「播到王座戰結束為止」
         指的就是這一刻換手。⚠ 戰敗不換（`resumeFrom` 本來就只在打贏時吃它）——
         再打一次當然還是 `gothic`。 */
    /* ⚠ `bgmOnRise:true`（ver -1433，Ray：「追擊戰 bgm 從槍棺推上開播，初戰也是」）——
       曲子在門**推上去**那一瞬就進，不等撞頂（預設值見 `story.playKerberos` 的 ②）。 */
    /* ⚠⚠ `bgmAfter:'gothic'`（ver -1444）＝打完**繼續**放追擊曲，不要接回戰前那一首。
       沒有它的話：第一場打完 → `resumeFrom` 接回 `pos.bgm`（＝古城的 `numina`，
       因為 `bl_chase1` 那支旗要**整段演完**才記，城上的 `bgmWhen` 還沒生效）
       ⇒ 打完那兩句對白會 snap 回古城的曲子。
       ⚠ 第二場之後城上的 `bgmWhen` 已經是 gothic，這一格就是同曲 no-op —— 無害。
       ⚠ **`bgmAfter` 要用短名**（`gothic`）不是 ASSETS 全名：它走 `story.bgmSrc`，
         而那一支查的是「檔名／別名／`ASSETS.bgm_<短名>`」三層 —— 寫 `bgm_gothic`
         會變成找 `ASSETS.bgm_bgm_gothic` ⇒ 查不到、**靜靜不換曲**。
         同一張卡上面那一格 `bgm` 反而是全名（它走 main 的 `asset()`）——
         兩格查的是不同的表，這是既有的慣例（見上面的說明）。 */
    bl_chase:  { enemy:'bl_dragon_chase',  session:'bl_night', bgm:'bgm_gothic',
                 bgmOnRise:true, bgmAfter:'gothic' },
    bl_throne: { enemy:'bl_dragon_throne', session:'bl_night', sessionEnd:true,
                 bgm:'bgm_gothic', bgmAfter:'crisis' },
    /* ⚠ 空中戰：`kind:'aerial'` 在敵卡上（降臨與淨化特效吃得到，§6.5.4.4）。
       ⚠ `bgmAfter` 不寫 ＝ 打完接回戰前那一首（`warhorn`）—— 之後那幾拍還在船上。 */
    /* ⚠ ver -1418：空中戰從**第三型態**（dragonfront）打起，
       掉到 50% 放光之後由卡上的 `morph` 換成第 4 型態（`bl_dragon_sky`）。 */
    /* ⚠⚠ `ship:true`（ver -1455，Ray：「三四態是空戰，怎麼不是用船戰重武裝？」）：
       這一場是**從船上打的** ⇒ BR 窗口期間吃 `tuning.shipDualBonus`（＝「重武裝」）。
       ⚠ 寫在**卡**上不是只靠發起端宣告：飛行頁交棒那條路本來就會帶 `ship:true`，
         但章節跳關／巡場／日後任何一條新的入口都不會 —— 卡上寫了就一律算數。
       ⚠ 第四型態（`bl_dragon_sky`）是同一場裡 `morph` 換卡，`state.shipBattle`
         在開場就定了、整場不變 ⇒ 兩個型態都吃得到。 */
    bl_sky:    { enemy:'bl_dragon_front', bgm:'bgm_irregular', ship:true,
                 /* ⚠⚠ **艦載武器音**（ver -1456，Ray：「三四態是空戰，怎麼不是用船戰
                    重武裝？」）—— 逐格照抄既有的船戰卡（同一套艦載音，鐵律 7：
                    那三張怎麼寫這張就怎麼寫）。數值照舊跟著玩家裝備的副武器，
                    聲音一律是艦載的那一套（ver -504 的原則）。
                    ⚠ `ship:true` 管的是**倍率與演出**（BR 加成、槍火 ×1.8、彈殼斜下拋），
                      `weaponSound` 管的是**聲音** —— 兩件事，兩個欄位（-1456 拆開）。 */
                 weaponSound:{ '重機槍':'se_ship_heavygun',
                               '霰彈槍':{ key:'se_spiltcannon', once:'se_weapon_cannonshell' },
                               '萊福槍':{ key:'se_weapon_cannon', once:'se_weapon_cannonshell' } },
                 /* 船戰的速射砲連射間隔（ver -476）：90ms → 180ms，同其餘三張船戰卡。 */
                 counterGapMs:180 },
    /* 北方泊地的城鎮戰（ver -583（-893 前用詞））：每一格走進去打一場，共用這一張佔位卡。
       ⚠ **不禁聖徒化／搭檔技**：Ray 沒說要禁（禁了要明寫 noSaint/noPartner）。
       ⚠ 打輸走一般流程 —— 城鎮插入戰的敗北會被抬回這座城的旅店（§6.5.2 那張表）。
         ⚠ 北方泊地的旅店還沒掛 `inn:true`，所以現在會退回「上次睡覺的旅店」
           （帝都）。要讓他被抬回這裡的旅店，得先把北方泊地的旅店大廳接起來。 */
    /* ⚠⚠ `session` ＝**整張戰鬥地圖算同一場**（ver -585（-893 前用詞），Ray：「城鎮戰內打掉一個怪
       不用閉棺，打掉 Boss 才閉，戰鬥地圖中移動期間算同一場，hp／聖徒化次數／
       主動技發動次數／破防值算同一場」）。同一段之內：開棺只演第一次，
       聖徒化／搭檔主動技／破防值不回滿（HP 本來就延續）。
       ⚠ **Boss 那一場要寫 `sessionEnd:true`** —— 打贏它才收段（＝閉棺、資源回滿）。
         Boss 的卡 Ray 還沒給，所以現在這一段**沒有出口**：五格打完段落仍開著，
         直到回首頁（`goHome`）才收。卡一到就補一張 `{…, session:'np_siege',
         sessionEnd:true }`。 */
    /* ⚠ `enemy` 是**陣列**＝這一場隨機抽一隻（ver -596（-893 前用詞））。抽的實作只有
       `combat.startGame` 的 `pickBattleEnemy()` 一支（鐵律 8）。 */
    np_harm: { enemy:['np_candletower','np_candlepenitent','np_coralman','np_reassembled'],
               session:'np_siege' },
    /* 教堂的 Boss（ver -586（-893 前用詞））：同一段連續戰鬥的**最後一場** ——
       `sessionEnd` ＝打贏它才閉棺、聖徒化／主動技／破防值回滿。 */
    np_boss: { enemy:'np_boss', session:'np_siege', sessionEnd:true },

    /* ══⚠⚠⚠ **RUSH**（ver -1584，Ray：「把首頁的腳本測試拿掉，換成 rush，
       進去就是隨機刷 EDCBAS 的一輪怪，然後結算」）══════════════════════════
       六場一局（`session:'rush'`），由弱到強各抽一隻那個等級的怪，打完 S 才結算。
       ⚠⚠ **`enemyTier` 不是 `enemy`**：抽的池子由 `combat.pickBattleEnemy` **算**
         （掃 `enemies` 的 `tier`）—— 那一欄正是 Ray 要在 Excel 裡補的東西，
         所以這裡列一份名單必然走鐘（鐵律 7）。
       ⚠ 這是**調數值用的試跑台**：`story:0`（不是劇情戰 ⇒ 不播開場白、
         `talkOnce` 不記旗）、六張卡除了等級以外一個字都不一樣。
       ⚠ 沒有那個等級的怪時 `pickBattleEnemy` 回 null ⇒ 那一場會被 `main.rushNext`
         跳過（Ray 還沒補等級之前 E 是空的，跳過比卡住好）。 */
    rush_e: { enemyTier:'E', session:'rush', story:0 },
    rush_d: { enemyTier:'D', session:'rush', story:0 },
    rush_c: { enemyTier:'C', session:'rush', story:0 },
    rush_b: { enemyTier:'B', session:'rush', story:0 },
    rush_a: { enemyTier:'A', session:'rush', story:0 },
    rush_s: { enemyTier:'S', session:'rush', story:0, sessionEnd:true },
    /* ══ 夏爾村村內戰（ver -802（-893 前用詞），Ray 交稿）══════════════════════════════════
       整張圍城算一場（`session:'shinier_siege'`）：格與格之間開棺原地開/關、
       hp／聖徒化／主動技／破防值不回滿。**收尾格＝野外那格**（`sv_wild`，
       `sessionEnd`）——Ray：「夏爾村 seige 無 boss…打到野外為止」，所以沒有一場
       戲劇性的 Boss，野外那格（熊骸）打完就閉棺、結算、解除圍城。
       ⚠ **搭檔強配索菈娜是在劇情設的**（ver -804，Ray：「在前一段劇情就先設置，
         出戰之前」）—— `storyPartnerBy` 的 `sv_night_done` 分支（那一夜演完就切她）。
         所以這裡**不寫 `partner`**（單一真相在 storyPartnerBy，不在戰鬥卡）。
       ⚠ 祭壇那格（`sv_altar`）是「最硬的一般格」，**不是 sessionEnd**（打不打隨
         玩家，走西側直接到野外可跳過）。 */
    sv_beast: { enemy:['sv_beast_organ','sv_stag','sv_beast_shackle'],
                session:'shinier_siege',
                /* ══ 村民的戰前對白（ver -839（-893 前用詞），Ray：「進入第一場戰鬥以後才發生，
                   有背景，有怪才開始對話」）══ 掛 battleStart（§6.5.2 的 talk）——
                   拓撲上第一場一定是東側（索菈娜家唯一的出口）。
                   ⚠⚠ `talkOnce` 是**卡層**的欄位（combat 的勝利收尾與 startBattleTalk
                   讀的都是 `sb.talkOnce`）——ver -839 一度寫進段落裡，引擎讀不到，
                   於是每一格都重講（Ray：「怎麼每打一次怪都出一次村民對話？」）。 */
                talkOnce:'sv_siege_talk',
                talk:[ { trigger:'battleStart', lines:[
                  { who:'sh_villager',  img:'tut_sh_villager',    text:i18nT('是……是獸骸！') },
                  { who:'sh_chief',     img:'tut_sh_chief',       text:i18nT('！！') },
                  { who:'sh_chief',     img:'tut_sh_chief',       text:i18nT('擋下來！絕不能讓牠們踏進村子一步！') },
                  { who:'sh_villager2', img:'tut_sh_villager2',   text:i18nT('不行！太多了！') },
                  { who:'sh_chief',     img:'tut_sh_chief',       text:i18nT('可惡！') },
                  { who:'sorana',       img:'tut_sorana_guardtalk', text:i18nT('盡量別殺！往森林裡趕！') },
                  { who:'sorana',       img:'tut_sorana_ready',   text:i18nT('要上了！') },
                ]} ] },
    /* ══ 帝都・教廷衛士戰（ver -2043，Ray 交辦）══ 旅店→上街區→廣場 同一局（廣場打完結算），
       舊街區另外一局（船塢 Boss 做好之後接成同一局、收尾移到船塢）。血量＝人數×100（敵人卡的 group）。 */
    cap_guard_inn: { enemy:'cap_guard_inn', session:'cap_raid' },
    cap_guard_uptown: { enemy:'cap_guard_uptown', session:'cap_raid' },
    cap_guard_square: { enemy:'cap_guard_square', session:'cap_raid', sessionEnd:true },
    cap_guard_oldtown: { enemy:'cap_guard_oldtown' },
    /* 碼頭戰・愛里歐（ver -2117）：數值暫用王座徘徊者（見 enemies.js 的 cap_mage）。 */
    /* 帝都外郊・殘破村落（ver -2200，Ray：「殘破村落放一隻 B 級怪」「這場戰鬥不能使用安雅，如果預設是安雅就改成索拉娜」）。
       怪是我挑的 B 級禍魘（熊骸），Ray 可換。曲子不換：外郊的 `bgmWhen` 上鎖（battleBgmOf 看到鎖就不動）。 */
    cr_outer_wild: { enemy:'sv_bear', partners:['nouvelle','sorana'], partner:'sorana' },
    cap_mage: { enemy:'cap_mage', bgm:'bgm_retroroman2', bg:'capital_dock_battle' },   // bg：碼頭戰專用背景，蓋過城鎮交棒的那一格（ver -2123）   // ver -2119（Ray：「PerituneMaterial_RetroRoman_Battle2 術師戰的音樂接上」）
    sv_altar: { enemy:'sv_reliquary', session:'shinier_siege' },
    sv_wild:  { enemy:'sv_bear', session:'shinier_siege', sessionEnd:true },
    /* ══ 夏爾森林野生遭遇（ver -862（-893 前用詞）；-869 掛 session）══
       由 modules/town.js 的 `wildActDue` 依 `shinier_forest.wildSpawn` 派場。
       ⚠⚠ **進野戰地圖＝「一場」**（ver -869，Ray：「進入野戰地圖以後就算一場，
       打到地圖結束才結算——夏爾森林打到斷崖邊的敵人消滅才算結束。戰利品也是
       到那個時候結算」）：全部掛 `session:'sf_wild'`，斷崖那隻（鹿骸，日夜兩張卡）
       ＝`sessionEnd`。中間場不結算、掉落與錢由 bankSessionGain 記帳、
       資源（HP/聖徒化/主動技/破防）整場連著算、格間原地開閉棺 —— 全是既有的
       session 機制（§6.5.4.3）。
       ⚠ 中途離開地圖＝收段不結算（帳與掉落作廢）——同城鎮戰半途離場的既有語意。
       ⚠⚠ **沒有 `sf_deer` 這一場**（ver -878，Ray：「鹿主不變異是不會有戰鬥的」）：
         未變異的樹靈鹿主是**演出**（中景 cgBack）不是敵人 —— 打得到的只有黃昏分支
         變異之後的 `sf_deer_nightmare`。-870 曾有一張 `sf_deer` 戰鬥卡＋遺蹟入口的
         必出設定，兩者已一起撤掉；敵人卡 `enemies.sf_deer` 也同步撤。 */
    sf_lynx:           { enemy:'sf_lynx',           session:'sf_wild' },
    sf_snake:          { enemy:'sf_snake',          session:'sf_wild' },
    sf_hog:            { enemy:'sf_hog',            session:'sf_wild' },
    sf_tiger:          { enemy:'sf_tiger',          session:'sf_wild' },
    sf_bear_husk:      { enemy:'sf_bear_husk',      session:'sf_wild' },
    sf_bear_nightmare: { enemy:'sf_bear_nightmare', session:'sf_wild' },
    sf_stag_rot:       { enemy:'sf_stag_rot',       session:'sf_wild', sessionEnd:true },
    sf_stag_nightmare: { enemy:'sf_stag_nightmare', session:'sf_wild', sessionEnd:true },
    /* ══ 木雅克神殿的野生遭遇（ver -919，Ray 交表）══
       全部掛 `session:'ruins_wild'`（同森林那一批：進圖＝一局，資源連著算、
       中間場不結算、格間原地開閉棺）。**三隻是結算怪**（`sessionEnd`）——
       鳴鐘者（開門事件後的巨像廳）、監查者（黑暗斷橋）、BOSS 節制（深部祭壇）：
       打贏牠就閉棺結算、收掉這一局。
       ⚠ 這張圖另外有三個**安全點**（前廳／深部祭壇／命之泉，ver -918）：
         走進去也會閉棺結算 —— 兩條路都收在同一個 `endSession`（鐵律 8）。
       ⚠ 巨型聖徒（劇情中第一隻）是**劇情戰**：`storyBattle` 寫在那一段 act 上
         （script/town.js 的 `wildSpawn.encounters`），不寫在卡上 —— 同鹿主那一場。 */
    ruins_bonemaw:      { enemy:'ruins_bonemaw',      session:'ruins_wild' },
    ruins_halo_ring:    { enemy:'ruins_halo_ring',    session:'ruins_wild' },
    ruins_heartripper:  { enemy:'ruins_heartripper',  session:'ruins_wild' },
    ruins_bellwalker:   { enemy:'ruins_bellwalker',   session:'ruins_wild' },
    ruins_saint_prison: { enemy:'ruins_saint_prison', session:'ruins_wild' },
    ruins_saint_thug:   { enemy:'ruins_saint_thug',   session:'ruins_wild' },
    ruins_bellreacher:  { enemy:'ruins_bellreacher',  session:'ruins_wild', sessionEnd:true },
    ruins_saint_inspector:{ enemy:'ruins_saint_inspector', session:'ruins_wild', sessionEnd:true },
    /* BOSS。⚠ 曲子還沒指定（Ray 沒說），沒寫＝走 main 的 battleBgmOf 預設。 */
    ruins_saint_temperance:{ enemy:'ruins_saint_temperance', session:'ruins_wild', sessionEnd:true },
    /* 鹿主變異（ver -870（-893 前用詞），G 稿的黃昏後分支）：劇情戰、自己一場（斷崖已收段）。 */
    sf_deer_nightmare: { enemy:'sf_deer_nightmare',
      /* 與異化那一段**同一首**（ver -877，Ray：「戰鬥用同一首」）——卡上明寫最優先，
         同曲重播由 playBgm 擋掉＝開打不換曲（同 man_sorana/whirlwind 的作法）。 */
      bgm:'bgm_lostplace',
      /* ══⚠⚠ 打完接回**這張圖的曲子**（ver -913，Ray：「鹿主戰結束後 BGM 換回
         森林用的」）══ 戰前那一首是異化那一段的 `lostplace`（跨句的持續狀態），
         所以「接回戰前」在這一場是錯的答案。
         ⚠ `'@town'` ＝現在站的那張圖的 `bgm`（`story.resumeFrom` 解，town 那邊
           只有 `townBgm()` 一個計算點）—— **不要在這裡寫死 `'misty'`**：
           森林那一首是暫代的（Ray：「森林曲後換」），寫死就是同一個量兩份真相（鐵律 7）。
         ⚠ 只有打贏才換（`resumeFrom` 那一條規矩）：戰敗要再打一次。 */
      bgmAfter:'@town' },
    /* ══⚠⚠ 瓦礫中的紫黑之爪 ＝ **聖徒化教學戰**（ver -595（-893 前用詞），Ray 交稿）══
       腳本節奏：BOSS HP ≤30% → 劇情殺（主角 HP 歸零）→ 諾薇兒「我準備好了，現在
       聖徒化！」→ 雪鐵龍教學**右滑**發動聖徒化 → 聖徒化戰鬥 → 血回 99% 自動觸發
       **主動技教學**（上滑生命歸還）→ 諾薇兒倒下 → 打完。
       ⚠⚠ **那一整套的機制還沒接** —— 現有的教學系統（`config.tutorial`）本來就有
         右滑／上滑那兩個閘門與劇情殺，但那是「首次出陣」那一場的腳本；
         這一場要的是**同一套機制、不同的稿與觸發條件**（門檻是 BOSS 血量而不是盤序）。
         接法要 Ray 拍板（沿用 tutorial 的腳本格式再加一組？還是走 battles 的 `talk`
         加上血量觸發？），所以現在這一場**只是一場普通的 Boss 戰**。
       ⚠ 不禁聖徒化／搭檔技：這一場的重點就是教它們。
       ⚠ 不掛 `session` —— 城鎮戰那一段已經在祭壇獸那一場收掉了，這是新的一場。 */
    np_claws: { enemy:'np_claws', bgm:'bgm_crimson',   // BOSS 專屬曲（ver -614，Ray 指定）
      /* 打完換回 Suspense6（ver -631，Ray：「黑爪戰完 bgm 換 Suspense6」）——
         不接回戰前那一首（Crimson Moon 是這一戰的曲子，安雅那一段要的是餘韻）。
         ⚠ 只有打贏才換（戰敗要再打一次，見 story.resumeFrom）。 */
      /* ⚠ 這裡的鍵走**劇情層那張表**（`story.js` 的 `BGM_ALIAS`／`BGM_FILES`），
         不是 `ASSETS` 的鍵 —— `resumeFrom` 是用 `story.ensureBgm` 播的。
         寫成 `bgm_suspense` 查不到（ver -637 抓到，-631 起一直是啞的）。 */
      bgmAfter:'suspense',
      /* ⚠⚠ **這一場的整幕站位覆寫**（ver -619（-893 前用詞），Ray：「諾要永遠站右側」
         ＋「人物要分站兩邊，如果同邊換人要用抽牌輪轉」）。
         寫在**場**上不是逐段寫：逐段寫必然漏掉其中一段，而站位錯了就是
         「同一個人一下左一下右」（§6.5 固定站位）。段落自己的 `sides` 仍可覆寫。
         ⚠⚠ **兩個人一定要分兩邊**：諾薇兒被指定站右，蕾娜（`cast.renna` 預設也是右，
           那是船艦戰的安排）就必須讓到左邊 —— 同側就是「同一個槽換人」，
           換人只能靠抽牌輪轉，一句一換讀起來很忙（§6.5）。
         ⚠ 蕾娜的立繪本來就是朝左側畫的（`ART.renna.side:'L'`），擺左不必翻。
           諾薇兒站到非預設側，由 `cast.nouvelle.mirror` 水平翻轉。 */
      talkSides:{ nouvelle:'right', renna:'left' },
      /* ══⚠⚠ **聖徒化教學戰**（ver -599，Ray：「戰鬥卡的 talk 加血量觸發，
         反正這個怪只會出現一次」）══ 走的是教學那一支對話實作（鐵律 8），
         但**這不是教學**（`tutorialActive` 一律不碰，同 §6.5.2「框是共用的」）。
         節奏（ver -619 依 Ray 改寫：「敵 hp 50% 以下時觸發劇情殺把主角三擊清零，
         一定要三擊，在三擊發生前讓蕾娜喊『小心！』；主角 hp 被清零後發動即死防禦，
         然後才進聖徒化教學」）：
           BOSS ≤50% → 蕾娜「小心！」→ **三連擊**打到 0 → **即死防禦**接住（cut-in）
           → 諾薇兒喊聖徒化 → **右滑**發動 → 聖徒化戰鬥
           → 血回 99% → 諾薇兒撐不住 → **上滑**生命歸還 → 她倒下
         ⚠ `hp:50`／`php:99` 是**血量觸發**（ver -599 新增，見 tutorial.onHpChange）：
           前者是敵人血掉到 50% 以下，後者是玩家血回到 99% 以上
           —— 聖徒化期間那條倒數槽走的就是玩家血，所以同一支吃得到。
         ⚠ `gate` 寫的是**具名動作**（`saint`／`partner`），不是函式：
           這裡是資料（config.js），函式寫不進來 —— 名字在 `tutorial.GATE_ACTIONS` 對。
         ⚠⚠ `strike:true` ＝ 這一段講完就打**劇情殺三連擊**，走的是**既有的**
           `config.tutorial.strike`（教學第四回合那一套，鐵律 8）：前兩擊必留 1 HP、
           第三擊必致死 → 搭檔的即死防禦接住並播 cut-in。
           ⚠ ver -599~-618 是 `drain:true`（一步把血設成 0），那**不是三擊**、
             也**不會發動即死防禦** —— 玩家看不到自己是怎麼倒下的，
             也看不到諾薇兒接住他。已整支移除。
           ⚠ `then` ＝ 三擊與 cut-in 都演完才接的下一個 trigger（等 `afterCutin`，
             不是固定秒數）。
         ⚠ `once` 不寫：Ray 說「這個怪只會出現一次」，敗北重來要重播（同 §6.5.2）。 */
      talk:[
        /* ── ① 蕾娜示警 → 劇情殺三連擊 ────────────────────────────────
           ⚠ 只有一句：喊完就打。她的驚呼與那三下之間不要再插別的話 ——
             「小心！」是**對那三下的預告**，隔了一段就成了無主的驚呼。 */
        { trigger:'hp:50', strike:true, then:'downed', soloLine:true, lines:[
          { who:'renna', img:'tut_renna_shout', text:i18nT('小心！') },
        ]},
        /* ── ② 倒下之後（即死防禦已經接住他）→ 聖徒化 ──────────────────
           ⚠ `soloLine`（ver -613，Ray：「蕾娜話講完立繪就移出，不然看不到雪鐵龍」）：
             右滑的箭貼在**敵人框左緣**，所以台上只留現在講話的那一位 ——
             蕾娜講完就滑出去，左邊空出來給箭（諾薇兒在右邊，不擋）。 */
        { trigger:'downed', soloLine:true, lines:[
          { who:'nouvelle', img:'tut_nouvelle_desperate', text:i18nT('不行！') },
          { who:'renna',    img:'tut_renna_think',     text:i18nT('到此為止了嗎？') },
          /* ⚠ 這一句用 `steady`（Ray 指定）不是 SAINTINSTALL —— 那張是發動的瞬間，
             這一拍她還在「準備好了」。 */
          { who:'nouvelle', img:'tut_nouvelle_steady',    text:i18nT('我準備好了，現在聖徒化！') },
          /* ⚠ **箭要等她說完才出**（ver -607，Ray 指定）：`immediate` 拿掉 ——
             `immediate:true` 是「段落一開就進閘、台詞照常可讀」，那樣箭會跟
             「不行！」一起亮，玩家還沒聽到她說要聖徒化就先被指著滑。
             不寫 `immediate` ＝ 講完最後一句才進閘，而最後一句正是那一句。
             ⚠ 原本後面還有一句蕾娜「！！」，Ray 指定拿掉 —— 留著的話箭會落在
               她的驚呼上，發動的理由就從諾薇兒身上跑掉了。 */
        ], gate:{ type:'right', action:'saint', then:'saintOn' } },
        { trigger:'saintOn', lines:[
          { who:'renna',    img:'tut_renna_shock',      text:i18nT('那就是……聖徒化？') },
          { who:'nouvelle', img:'tut_nouvelle_saintinstall',
            text:i18nT('在我熔斷之前你都會是不死之身！趁現在！') },
        ]},
        /* ⚠⚠ `when:'saint'`（ver -612，Ray：「boss 戰只要開一槍諾薇兒就會跳撐不住了」）：
           `php:99` 在**開場就成立**（玩家滿血），第一發傷害一觸發就把這一段吐出來。
           稿上這一句的意思是「**聖徒化期間**那條倒數槽被推回 99%」—— 加上條件才對。 */
        /* ⚠ 箭放中央（ver -613）；諾薇兒照 `talkSides` 站**右**（ver -619 改，
           原本這一段特地把她挪到左邊，那正是「一下左一下右」）。 */
        { trigger:'php:99', when:'saint', soloLine:true, lines:[
          { who:'nouvelle', img:'tut_nouvelle_desperate', text:i18nT('我撐不住了！至少……') },
        ], gate:{ type:'up', immediate:true, action:'partner', then:'partnerOn' } },
        { trigger:'partnerOn', lines:[
          { who:'renna',    img:'tut_renna_shock',      text:i18nT('諾薇兒！') },
          { who:'renna',    img:'tut_renna_shout',        text:i18nT('解決祂！不要白費諾薇兒的覺悟！') },
        ]},
      ] },
    /* 槍店的打靶（ver -377（-893 前用詞））。⚠ 這一場**可以輸**（`allowLose`）—— Ray 的稿子有
       「戰敗」與「戰勝」兩支台詞，所以輸了不是 Game Over，是接另一支分歧。
       ⚠ `record` ＝ 這一場自己的最佳紀錄（通關用時），破紀錄時結算頁加 NEW。
       ⚠ 敵人先用**訓練用聖徒**（Ray 指定「先用」）。它是原始數值（HP 500、大絕 45），
         不是教學那一場被鎖過的版本 —— 所以真的會輸，那正是分歧存在的理由。
       ⚠ 沒有禁聖徒化／搭檔技：Ray 沒說要禁。要禁再加 noSaint/noPartner。 */
    /* ══ 打靶場的計時挑戰（ver -396（-893 前用詞），Ray 改寫）══════════════════════════
       「敵 hp 300、**不攻擊**、點錯**加 3 秒**、播 se_dart_fail、
         敵 hp 清零結算時間、記錄玩家個人時間、破紀錄加 New Record 標籤」
       ⚠ `timeAttack` 一開就把**整條攻擊路徑**關掉（大絕排程、延時懲罰、按錯扣血）——
         見 `modules/combat.js` 的 `enemyAttack` 與 `modules/defense.js` 的 `scheduleAssault`。
         這樣紅點、蓄力槽、血條變化通通不會演，畫面上只剩「打靶」。
       ⚠ 因此**不可能戰敗**（`allowLose` 不寫）。但**有「沒過關」**：`parSec` ＝ 標準時間，
         超過就走腳本的 `onLose` 那一支台詞（ver -396，Ray：「時間超過 50 秒出失敗分支的台詞」）
         —— 對腳本而言「超時」與「打輸了」是同一件事，共用那條分歧路（鐵律 8）。
       ⚠ `record:'range'` 是既有機制（`modules/inspector.js` 的 `scriptSettle`）：
         存這一場自己的最佳用時、破了就掛 New Record —— 不必另寫一套。 */
    /* ⚠⚠ `prizeSec` / `prize`（ver -421，Ray：「30 秒內清完槍店的靶送你一支龍息」）：
         **破了紀錄就給獎品**，而店主台詞裡說的「目前最佳紀錄」就是這個數字 ——
         兩邊同源（`script/town.js` 的台詞由 `rangeParText()` 產生），改這裡台詞跟著改。
       ⚠ 與 `parSec` 是兩條線：`parSec`（50）＝**沒過關**的分歧；
         `prizeSec`（30）＝**拿獎品**的門檻。中間那一段是「過關但沒獎品」。
       ⚠ 已經有那把槍就不再給（見 inspector.scriptSettle）。 */
    /* ⚠⚠ `noReward`（ver -439，Ray：「靶不要給 exp 跟錢」）：這一場**不給 EXP、
         不給金錢**。它可以重打到膩 —— 給獎勵就是一台印鈔機。
         ⚠ 「不給評價」那一條 -1060 撤過一次，**ver -1127 又加回來**（見下）。
       ⚠ **破紀錄的獎品照給**（`timeAttack.prize`）：那是這一場的目的，不是報酬。
       ⚠ 判定在 `modules/inspector.js` 的 `scriptSettle` 讀這一欄，不認場次名。 */
    /* ⚠⚠ ver -1127（Ray：「帝都打靶出現蕾娜評價，打靶不該有評價」）：三場打靶的
       `noEval` **加回來**。-1060 曾經照 Ray 當時那句「打靶也是」把它撤掉，
       -1126 他推翻了 —— 打靶是可以重打到膩的小遊戲（`noReward` 也是同一個理由），
       每打一次被評一次等第讀起來像正式戰鬥。
       ⚠ 通則仍然是 -670 的「預設就有評價，沒有的是特例」：特例寫在**卡**上
         （`noEval` 永遠不評／`noEvalBeforeStage:N` 第 N 章之前不評），
         不要在 inspector 那邊另列一張不評的場次名單（鐵律 7）。 */
    /* ══ 帝都第一夜的夢境戰（ver -1886，Ray 交稿）══
       地下聖徒、在地宮（`bg`）、搭檔是賽西莉（諾薇兒九星全亮的那一套，見 `ceciliePartner`）、
       **一進戰鬥就聖徒化**（`autoSaint`）、聖徒化開始後她講兩句（`saintStart` 節點）。
       ⚠ `allowLose`：稿上「若戰敗劇情就直接進入第二天」—— 輸了照樣往下演（跳到收尾那一拍）。
       ⚠ `noEval`：這是夢，不給蕾娜評價。`talkOnce`：打贏過就不再講（§6.5.2）。 */
    cap_dream: { enemy:'faceless', enemyHp:330, startHp:1, partner:'cecilie', story:1, autoSaint:true, allowLose:true, noEval:true, dream:true,   // dream：夢境戰一概不評（ver -1891，見 inspector）
                 bgm:'bgm_retroroman', bgmAfter:'cecilie',   // ver -1888（Ray 指定；戰後＝賽西莉的專用曲）
                 bg:'../enemy/cap_dream_battle_bg',   /* ver -2851：專用戰鬥背景（背景副理 831f071d，GPT 聖座地宮中殿；Ray：「背景可以 交件」）。戰鬥卡的 bg 這一版起才有人讀（enemy.js 的 sbBg）；寫在戰鬥卡不寫敵人卡，挑戰模式的 faceless 不受影響。原本這格是 holyseedungeonwhole（沒人讀） */
                 talkOnce:'cap_dream_talk',
                 talk:[ { trigger:'saintStart', lines:[
                   { who:'cecilie_x', img:'tut_cecilie_saintinstall', text:i18nT('讓我使出這力量的，你是第一個。') },
                   { who:'cecilie_x', img:'tut_cecilie_saintinstall', text:i18nT('我可不允許你死在我面前！') },
                 ] } ] },
    /* ══ 碎片 02・卡耶爾山谷（ver -2134，Ray 的「卡耶爾山谷_碎片02_台詞差分」）══ 北方泊地那一夜之後的回憶：主角與賽西莉。
       ⚠ 暫用：卡耶爾山谷的 16 隻怪還沒有數值卡，先借北方泊地的禍魘（np_harm 那一池）→ ver -2138 改用山谷的群體小怪（數值套北泊禍魘，enemies.js 的 canyon_*）。搭檔賽西莉；
         回憶不評（dream）；打輸＝跳到收尾直接回北泊（allowLose＋腳本的 onLose，ver -2136）。 */
    frag02_a: { enemy:'canyon_bgcomp',   partner:'cecilie', story:1, allowLose:true, noEval:true, dream:true, session:'canyon_wild' },   // ver -2844（Ray：「改成讀背景編組」）：讀編輯器存的 bg_canyon_entry（canyon_bgcomp＝comp:'@bg'，照這一格背景取，同路上遇怪）；-2154 是寫死 mix7
    frag02_b: { enemy:'canyon_colossus', bgmAfter:'retroroman', partner:'cecilie', story:1, allowLose:true, noEval:true, dream:true, session:'canyon_wild', sessionEnd:true },   // ver -2139：開場戰＋路上遇怪＋這一場同一局，打完這一隻才結算   // ver -2160：Boss 崩岩巨像（單隻）
    /* 卡耶爾山谷的隨機遇怪（ver -2138；-2153 改成混編「禍魘大軍」canyon_mix1..12，3～5 隻、後排一隻大型）。同一局（`canyon_wild`），踏進安全點（入口／谷底祭場）才結算。 */
    /* 碎片 02 夢裡的路上遇怪（ver -2141，Ray：「風蝕迴廊也要放戰鬥，每一格都要有戰鬥」）：同一批群怪，但搭檔是賽西莉、夢境戰不評。城上 `wildForce` 換用這一池。 */
    /* 背景編組的遭遇（ver -2639）：那一格的背景存過編組才會抽到（modules/town.js 的 wildActDue），敵人卡 canyon_bgcomp 照背景取編組。 */
    canyon_w_bg_entry: { enemy:'canyon_bgcomp', session:'canyon_wild' },
    canyon_w_bg_altar: { enemy:'canyon_bgcomp', session:'canyon_wild' },
    frag02_w_bg_altar: { enemy:'canyon_bgcomp', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_bg_entry: { enemy:'canyon_bgcomp', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    canyon_w_bg_corridor: { enemy:'canyon_bgcomp', session:'canyon_wild' },
    canyon_w_bg_bones: { enemy:'canyon_bgcomp', session:'canyon_wild' },
    canyon_w_bg_bridge: { enemy:'canyon_bgcomp', session:'canyon_wild' },
    frag02_w_bg_corridor: { enemy:'canyon_bgcomp', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_bg_bones: { enemy:'canyon_bgcomp', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_bg_bridge: { enemy:'canyon_bgcomp', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    canyon_w_mix2: { enemy:'canyon_mix2', session:'canyon_wild' },
    canyon_w_mix3: { enemy:'canyon_mix3', session:'canyon_wild' },
    canyon_w_mix4: { enemy:'canyon_mix4', session:'canyon_wild' },
    canyon_w_mix5: { enemy:'canyon_mix5', session:'canyon_wild' },
    canyon_w_mix6: { enemy:'canyon_mix6', session:'canyon_wild' },
    canyon_w_mix7: { enemy:'canyon_mix7', session:'canyon_wild' },
    canyon_w_mix8: { enemy:'canyon_mix8', session:'canyon_wild' },
    canyon_w_mix9: { enemy:'canyon_mix9', session:'canyon_wild' },
    /* canyon_w_mix10 拿掉（ver -2631：香爐蠍組的成員全改單獨出怪，整組空了）。單隻 6 場： */
    canyon_w_solo_censer: { enemy:'canyon_solo_censer', session:'canyon_wild' },
    canyon_w_solo_houndbeast: { enemy:'canyon_solo_houndbeast', session:'canyon_wild' },
    canyon_w_solo_bellmite: { enemy:'canyon_solo_bellmite', session:'canyon_wild' },
    canyon_w_solo_chainhound: { enemy:'canyon_solo_chainhound', session:'canyon_wild' },
    canyon_w_solo_lanternimp: { enemy:'canyon_solo_lanternimp', session:'canyon_wild' },
    canyon_w_solo_crawler: { enemy:'canyon_solo_crawler', session:'canyon_wild' },
    canyon_w_test_coffinbeetle: { enemy:'canyon_test_coffinbeetle', session:'canyon_wild' },   // 單隻測試（ver -2672）
    canyon_w_test_bonecrab: { enemy:'canyon_test_bonecrab', session:'canyon_wild' },   // 單隻測試（ver -2672）
    canyon_w_test_pilgrimmass: { enemy:'canyon_test_pilgrimmass', session:'canyon_wild' },   // 單隻測試（ver -2672）
    canyon_w_test_bellwyrm: { enemy:'canyon_test_bellwyrm', session:'canyon_wild' },   // 單隻測試（ver -2672）
    canyon_w_test_ironpenitent: { enemy:'canyon_test_ironpenitent', session:'canyon_wild' },   // 單隻測試（ver -2672）
    canyon_w_test_ribcage: { enemy:'canyon_test_ribcage', session:'canyon_wild' },   // 單隻測試（ver -2672）
    canyon_w_test_stilt: { enemy:'canyon_test_stilt', session:'canyon_wild' },   // 單隻測試（ver -2672）
    canyon_w_test_hanged: { enemy:'canyon_test_hanged', session:'canyon_wild' },   // 單隻測試（ver -2672）
    canyon_w_test_saintvulture: { enemy:'canyon_test_saintvulture', session:'canyon_wild' },   // 單隻測試（ver -2672）
    canyon_w_test_bonecrow: { enemy:'canyon_test_bonecrow', session:'canyon_wild' },   // 單隻測試（ver -2672）
    canyon_w_test_colossus: { enemy:'canyon_colossus', session:'canyon_wild' },   // 單隻測試（ver -2672）
    np_test_candletower:    { enemy:'np_candletower' },      // 北泊單隻測試（ver -2732，車輪戰用）
    np_test_candlepenitent: { enemy:'np_candlepenitent' },
    np_test_coralman:       { enemy:'np_coralman' },
    np_test_reassembled:    { enemy:'np_reassembled' },
    np_test_boss:           { enemy:'np_boss' },
    np_test_claws:          { enemy:'np_claws' },
    np_test_sorana:         { enemy:'test_sorana' },      // 索菈娜閃避／格擋試演（ver -2805）
    /* 伊甸古墓單隻測試（車輪戰用，ver -2909） */
    tomb_test_arch_warden: { enemy:'arch_warden' },
    tomb_test_candelabra_fiend: { enemy:'candelabra_fiend' },
    tomb_test_crypt_centipede: { enemy:'crypt_centipede' },
    tomb_test_shroud_widow: { enemy:'shroud_widow' },
    tomb_test_slab_creeper: { enemy:'slab_creeper' },
    tomb_test_tomb_bear: { enemy:'tomb_bear' },
    tomb_test_twin_skull_hound: { enemy:'twin_skull_hound' },
    tomb_test_skull_cairn: { enemy:'skull_cairn' },
    tomb_test_reliquary_hand: { enemy:'reliquary_hand' },
    tomb_test_grave_censer: { enemy:'grave_censer' },
    tomb_test_chain_hanged: { enemy:'chain_hanged' },
    tomb_test_crypt_hound: { enemy:'crypt_hound' },
    tomb_test_sarcoph_crawler: { enemy:'sarcoph_crawler' },
    tomb_test_kneeling_penitent: { enemy:'kneeling_penitent' },
    tomb_test_choir_pale: { enemy:'choir_pale' },
    tomb_test_iron_maiden: { enemy:'iron_maiden' },
    /* 夏爾三區重做車輪戰測試（ver -2957 交件那 12 隻，Ray 11-24：「開目前接上的車輪戰給我測」） */
    shinier_test_wheel: { enemy:['sf_bear_husk','sv_beast_organ','sv_bear','sv_reliquary','sv_beast_shackle','ruins_halo_ring','ruins_bellreacher','ruins_bellwalker','ruins_heartripper','ruins_saint_temperance','ruins_temperance_spawn','ruins_saint_inspector','ruins_saint_thug','sv_stag'] },
    test_rootgnat: { enemy:'uglake_rootgnat', ship:true, hpLock:1, ucRoom:16, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },   // 吸根蚊吸血測試戰（12-12 Ray：「開遊戲鎖血給我測」）；不進任何怪池
    test_saccrown: { enemy:'uglake_saccrown', ship:true, hpLock:1, ucRoom:16, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },   // 囊冠飛魘噴幼蟲測試戰（12-13 Ray：「把囊冠飛魘的噴幼蟲接進戰鬥」）
    test_fireflyqueen: { enemy:'uglake_fireflyqueen', ship:true, hpLock:1, ucRoom:16, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },   // 螢光蟲后測試戰（12-13 Ray：「蟲后轉20度那份接進戰鬥」）
    test_barkwasp: { enemy:'uglake_barkwasp', ship:true, hpLock:1, ucRoom:16, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },   // 樹皮巢蜂測試戰（12-13 Ray：「現在開始做樹皮巢蜂」）
    test_misha_guard: { enemy:'ws_misha', story:1, hpLock:1, bg:'uc_crown_altar_lit' },   // 米夏劈落測試戰（12-16 A.L.「接進去試一次 鎖血」）
    test_treeseed: { enemy:'tree_dragon_lift', story:1, hpLock:1 },   // 樹寄生龍平台戰測試（12-15；寄生整套已併進母卡，與正式戰同一隻，只多鎖血）
    test_treelift: { enemy:'tree_dragon_lift', story:1, hpLock:1, bgm:'dramatic5' },   // 樹寄生龍平台戰測試（12-15）：跟正式的 uc_lift_dragon 同一隻，只多鎖血
    test_spider: { enemy:'uglake_spider', hpLock:1, ucRoom:6, ship:true, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },   // 12-18 A.L.「蜘蛛要算空戰」   // 骨蕨懸刺者噴絲測試戰（12-13 Ray：「先做噴絲程式」「背景是瘴氣森林的捲動地圖」＝6 瘴氣間長捲軸）；不進任何怪池
    /* ══ 地下古城遭遇（12-14 Ray：「怪的部署除了蜘蛛固定在瘴氣間 蟲后在星孔間 其他隨機 3d飛行怪也放入」）══
       飛行頁 battleIdFor('uglake_<名>') → 'flight_uglake_<名>'；腔室編號由飛行交棒帶（ucRoom）。蜘蛛貼牆＝不走船戰。 */
    flight_uglake_rootgnat: { enemy:'uglake_rootgnat', ship:true, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },
    flight_uglake_barkwasp: { enemy:'uglake_barkwasp', ship:true, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },
    flight_uglake_saccrown: { enemy:'uglake_saccrown', ship:true, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },
    flight_uglake_fireflyqueen: { enemy:'uglake_fireflyqueen', ship:true, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },
    flight_uglake_sewnwing: { enemy:'uglake_sewnwing', ship:true, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },
    flight_uglake_hornbeetle: { enemy:'uglake_hornbeetle', ship:true, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },
    flight_uglake_tailhawk: { enemy:'uglake_tailhawk', ship:true, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },
    flight_uglake_budlantern: { enemy:'uglake_budlantern', ship:true, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },
    flight_uglake_sicklearm: { enemy:'uglake_sicklearm', ship:true, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },
    flight_uglake_swarmling: { enemy:'uglake_swarmling', ship:true, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },
    flight_uglake_spider: { enemy:'uglake_spider', ship:true, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },   // 12-18 A.L.「蜘蛛要算空戰」
    uglake_test_wheel: { wheelSeq:1, hpLock:1, enemy:['uglake_spider','uglake_fireflyqueen','uglake_sewnwing','uglake_saccrown','uglake_sicklearm','uglake_swarmling','uglake_rootgnat','uglake_barkwasp'] },   // 地下湖車輪戰（12-14 Ray「開車輪測」）：洞裡會出的 11 隻（蜘蛛、蟲后＋隨機池 9 隻），鎖血   // 12-14 A.L.「翅甲移出地下都市」：根角鞘翅甲、長軀蜓、燈籠蠟蟬拿掉
    boss_wipe_test_wheel: { wheelSeq:1, hpLock:1, enemy:['ruins_saint_temperance','gk_crypt','bl_dragon_throne2','tree_dragon_lift','misha','ws_misha_ni'], bgBy:{ misha:'uc_crown_altar_lit', ws_misha_ni:'uc_crown_altar_lit' } },   // 12-18 A.L.「米夏一般型態也要開給我測」：夢魘米夏前加一般米夏   // Boss 大招前震盤車輪戰（12-18 A.L.「把這五個boss都開入車輪戰給我測」）：節制者（未接，對照）→守墓者→王座徘徊者二型→樹寄生龍二番戰→夢魘米夏
    gk_test_wheel: { wheelSeq:1, hpLock:1, enemy:['gk_seal','gk_many','gk_crypt'], partner:'anya', partners:['anya','sorana'] },   // 守墓者三態車輪戰（12-07 Ray：「開三態車輪給我測」）
    tomb_test_pallid_stag: { enemy:'pallid_stag' },
    tomb_test_bellfounder: { enemy:'bellfounder' },
    tomb_test_choir_organ: { enemy:'choir_organ' },
    canyon_w_mix11: { enemy:'canyon_mix11', session:'canyon_wild' },
    canyon_w_mix12: { enemy:'canyon_mix12', session:'canyon_wild' },
    frag02_w_mix2: { enemy:'canyon_mix2', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_mix3: { enemy:'canyon_mix3', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_mix4: { enemy:'canyon_mix4', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_mix5: { enemy:'canyon_mix5', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_mix6: { enemy:'canyon_mix6', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_mix7: { enemy:'canyon_mix7', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_mix8: { enemy:'canyon_mix8', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_mix9: { enemy:'canyon_mix9', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_solo_censer: { enemy:'canyon_solo_censer', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_solo_houndbeast: { enemy:'canyon_solo_houndbeast', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_solo_bellmite: { enemy:'canyon_solo_bellmite', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_solo_chainhound: { enemy:'canyon_solo_chainhound', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_solo_lanternimp: { enemy:'canyon_solo_lanternimp', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_solo_crawler: { enemy:'canyon_solo_crawler', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_mix11: { enemy:'canyon_mix11', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_w_mix12: { enemy:'canyon_mix12', partner:'cecilie', story:1, noEval:true, dream:true, session:'canyon_wild' },
    frag02_mid: { enemy:'canyon_bgcomp',   /* ver -2844（Ray：「改成讀背景編組」）：讀 tools/group_editor.html 存的 bg_canyon_corridor；-2631 是 canyon_solo_censer */ partner:'cecilie', story:1, allowLose:true, noEval:true, dream:true, session:'canyon_wild' },   // 風蝕迴廊那一場（ver -2141）
    range_trainee: { enemy:'dart_target', record:'range', noReward:true, noEval:true,
                     timeAttack:{ wrongPenaltySec:3, se:'se_dart_fail', parSec:50,
                                  prizeSec:30, prize:'Shotgun_Dragon' } },
    /* ══ 北方泊地的打靶（ver -655（-893 前用詞），Ray 交稿）══════════════════════════════
       「咱這一區的記錄可是25秒，破得了的話……現在我也拿不出像樣的東西，
         就免費幫你調校一下那兩把槍吧！」「挑戰費200G喔。」
       ⚠⚠ 這一場**只有一條門檻**（25 秒）：Ray 的稿只有「挑戰成功／挑戰失敗」
         兩支台詞，所以用 `parSec` 就夠了 —— **不寫 `prizeSec`/`prize`**。
         帝都那一場的「過關但沒獎品」中間帶在這裡不存在。
       ⚠ 獎品不是道具而是**主槍的強化**（見 tuning.gunTune）：由腳本那一拍
         `flags:['np_gun_tuned']` 記下去，不走 `timeAttack.prize`（那一欄只發道具）。
       ⚠ `record` 與帝都那一場**分開**（'np_range'）：那是兩間店各自的紀錄。
       ⚠ **挑戰費 200G 寫在腳本的選項上**（`choice` 的 `cost`），不寫在卡上 ——
         「打這一場要多少錢」是那家店的規矩，不是這場戰鬥的性質；
         而且要在**玩家答應的那一刻**扣，卡上沒有那個時機。 */
    np_range: { enemy:'dart_target', record:'np_range', noReward:true, noEval:true,
                timeAttack:{ wrongPenaltySec:3, se:'se_dart_fail', parSec:25 } },
    /* ══ 蕃茄人11號（ver -858，杰羅的修船打靶）══ 同帝都配置＋兩個新旋鈕：
       `assaultOn` 放行大絕排程（3 秒一發，defense.scheduleAssault 的例外）、
       `hitPenaltySec` 被打中＝碼表 +3 秒（combat.enemyAttack）。par 30 秒。 */
    /* ══ 東方泊地的打靶（ver -1350；**-1368 由 Ray 改定**：「打靶的台詞不要照帝都，
       也不會給龍息，**獎勵是吞噬者升一級**」）══════════════════════════════════
       ⚠⚠⚠ **`prizeSec`／`prize` 已拿掉** —— -1350 是照抄帝都（`Shotgun_Dragon`
         「龍息」），現在這一場**不發道具**。獎勵改成**主槍的強化**：腳本那一拍寫
         `gunStar:'albali'`（吞噬者＋1），走 `story` 的 `line.gunStar` 那一支
         （鐵律 8，與北方泊地打靶同一條路；`timeAttack.prize` 那一欄只發道具）。
       ⚠ 所以這張卡**只剩一條門檻**（`parSec`），形狀與北方泊地那一場一致 ——
         「過關但沒獎品」的中間帶在這裡不存在。
       ⚠⚠ **`parSec:50` 是留著的既有值，不是 Ray 這一版指定的** ——
         他這次只講了獎勵與台詞。要調門檻再說一聲（同一個數字也印在店主那一句上，
         兩邊註解互指）。
       ⚠ `record` 分開（`'ep_range'`）：那是各店各自的最佳紀錄，同北泊的作法。
       ⚠ **吞噬者可以重複點亮**（`config.gunStars` 的 `repeat`），所以在北方泊地
         拿過的人來這裡再拿一次是對的，不是漏擋。 */
    ep_range: { enemy:'dart_target', record:'ep_range', noReward:true, noEval:true,
                timeAttack:{ wrongPenaltySec:3, se:'se_dart_fail', parSec:50 } },
    sv_range: { enemy:'sv_dart', record:'sv_range', noReward:true, noEval:true,
                timeAttack:{ wrongPenaltySec:3, se:'se_dart_fail', parSec:30,
                             hitPenaltySec:3, assaultOn:true } },
    /* ══ 墓地那一場（ver -664（-893 前用詞），Ray：「教堂那隻中 boss，背景維持墓地」）══
       ⚠ **另開一張卡**不共用 `np_boss`：那一張是城鎮戰的收段場（`sessionEnd`、
         屬於 `siege` 那一段），這一場是自由探索期的單場遭遇 —— 同一隻怪、
         兩個場合，把場合寫在戰鬥卡上才分得開（鐵律 7）。
       ⚠ **背景不寫**：城鎮插入戰交棒時 `main.js` 會把「你站的那一格」設進
         `state.battleBg`（ver -592），所以自然就是墓地那一張。 */
    /* ⚠⚠ **這一場身邊沒有任何夥伴**（ver -681（-893 前用詞），Ray：「主角在沒有任何夥伴的狀況下
       不會有任何主被動技能，也沒有聖徒化，也就是娜塔莉戰的前一場」）——
       諾薇兒去了教堂、安雅還沒介入。所以聖徒化與搭檔技都關掉。
       ⚠ 禁令擋在**唯一的發動點**（`saint.activateSaint` 的 `noSaint`／
         `partner.tryActive` 的 `noPartner`），不是在手勢那邊各擋一次（鐵律 8）。 */
    /* ⚠⚠⚠ `solo:true`（ver -1127，Ray：「北泊墓地戰的第一戰是處於無夥伴的狀態，
         娜塔莉戰才強制換安雅」）＝**身邊真的沒有人**：`state.pickedPartner` 設 null
         （唯一真相，見 state.setPickedPartner）—— 破防計量表不放頭像、**即死防禦
         那類被動也不會發動**。
       ⚠ 與 `noPartner` 是兩件事：那一格是「有人但不准用主動技」，擋不住被動
         （-681 之後墓地第一場仍然會被諾薇兒接住一次，那就是這一版修掉的）。
         兩格都留著：`solo` 已經涵蓋 `noPartner`，但寫出來才讀得出意圖。 */
    /* `bg`（11-21 Ray：「北泊二戰是在墓地打」）：敵人卡 np_boss 的 bg 是教堂殘垣＋bgLock，這一場用戰鬥卡的 bg 蓋過去（enemy.js 的 sbBg）；教堂那一場（np_boss 戰鬥卡）照舊。 */
    np_cemetery: { enemy:'np_boss', solo:true, noSaint:true, noPartner:true, bg:'northport_cemetery_bf' },
    /* ══ 禍魘娜塔莉戰（ver -671（-893 前用詞），Ray 交稿）══════════════════════════════════
       敵 HP 50% 以下 → 劇情殺（**一擊**打到剩 1）→ 安雅接手惡夢化。
       ⚠ 與聖徒化教學那一場的三連擊是**兩種劇情殺**：那一套要走即死防禦
         （所以要三下），這一場接的是惡夢化（`strikeTo:1` ＝一下）。
       ⚠ `bgm` 不寫＝照舊 `bgm_battle`；背景照舊由城鎮交棒帶進來（墓地那一張）。 */
    /* ⚠⚠ 這一場**開場也沒有**（同上，Ray：「娜塔莉戰也是，等到安雅干涉才有
       聖徒化跟主動技」）：`noSaint`／`noPartner` 把玩家自己發動的那兩個入口關掉，
       惡夢化與夢境粉碎由**腳本的閘門**帶出來（`gate.action` 直接呼叫，不經過那兩道守門）。 */
    /* ⚠ `burstVoice`（ver -711（-893 前用詞），Ray：「vo_anya_dreambreaker2 目前只有娜塔莉戰使用」）
       —— 寫在**卡**上不寫死在程式裡（鐵律 1）：日後別的場次要換一支就加一行。 */
    /* ⚠ BGM 與黑爪戰同一首（ver -720，Ray 指定）：`bgm_crimson`。
       兩場都是這一章的 BOSS 級對決 —— 用同一首把它們讀成同一條線。
       ⚠ 只寫鑰匙不抄路徑（鐵律 7）：曲子換檔時 ASSETS 改一處就好。 */
    np_nightmare: { enemy:'nightmare_natalia', bgm:'bgm_crimson', bgmAfter:'suspense',
      /* ⚠ `bgmAfter` 的鍵走**劇情層那張表**（`story.js` 的 `BGM_ALIAS`／`BGM_FILES`），
         **不是** ASSETS 的鍵 —— 寫成 `bgm_suspense` 查不到（-631 起啞了六版，
         -637 才抓到）。與黑爪戰同一個收尾（ver -720，Ray 指定）。
         ⚠ 只有打贏才換：戰敗要再打一次，換了曲子等於先畫句點。 */
      /* ⚠⚠ **這一場強制換安雅**（ver -1127，Ray：「娜塔莉戰才強制換安雅」）：
         她是這一幕的主角（惡夢化與夢境粉碎都是她的），破防計量表上的臉、
         被動（明晰之夢）與 `burstVoice` 都要對得起來。
         ⚠ 走**戰鬥卡的 `partner` 覆寫**（combat.startGame 那條挑人鏈的第一順位）——
           不要為這一場在 `storyPartnerBy` 加一條：那張表管的是「這一章身邊是誰」，
           這裡要的是「這一場是誰」。
         ⚠ `noPartner` 照留：主動技仍然要等安雅干涉（腳本的閘門直接呼叫，
           不經過那道守門）。 */
      partner:'anya', burstVoice:'vo_anya_burst2', noSaint:true, noPartner:true,
      /* ⚠ 站位：安雅本位右 → 蕾娜讓到**左**（§6.5 的表）。 */
      talkSides:{ renna:'left', anya:'right' },
      talk:[
        /* ══⚠⚠ **不走劇情殺，改成玩家自己發動**（ver -672，Ray：「那就不要劇情殺，
           直接介入，右滑雪鐵龍」）══
           -671 曾經用 `strikeTo:1` 把血打到 1 再自動發動 —— 那一版有兩個問題：
             ① 安雅不是即死防禦的擁有者（諾薇兒才是），打到 1 沒有人接得住；
             ② 惡夢化「以現有的 hp 開始扣」在 hp=1 時當場熔斷。
           現在是**閘門**：講完那一句就亮雪鐵龍箭，玩家右滑發動（同聖徒化的手勢）。
           ⚠ 順序照 Ray 指定：安雅那一句 → **CI 先跑** → 蕾娜才說「聖徒化？」
             （`gate.then` 是 `afterCutin` 排的，所以一定在 CI 之後）。 */
        /* ⚠⚠ **觸發點由 50% 壓到 30%**（ver -689，Ray：「把夢魘化的時間壓後，最好讓
           夢境粉碎可以爆到她只剩 5% 血」）——
           算一下就知道為什麼是 30：夢境粉碎滿格是**敵最大 HP 的 25%**，加上惡夢化
           期間點掉那十幾格的傷（約一成），30% 打完正好落在 5% 那條下限上。
           50% 觸發的話爆完還剩兩成多，讀起來就不是「一擊把她打到只剩一口氣」。 */
        { trigger:'hp:30', lines:[
          { who:'anya', img:'tut_anya_terrify', text:i18nT('娜塔莉！') },
        ], gate:{ type:'right', immediate:true, action:'nightmare', then:'niCall', tone:'red' } },
        { trigger:'niCall', lines:[
          { who:'renna', img:'tut_renna_shock', text:i18nT('那是……！') },
          { who:'renna', img:'tut_renna_shock', text:i18nT('聖徒化？') },
          { who:'anya',  img:'tut_anya_ni',       text:i18nT('對不起……！') },
          { who:'anya',  img:'tut_anya_ni',       text:i18nT('請讓娜塔莉安息吧！') },
        ] },
        /* ══ 熔斷前教一次「上滑自爆」（ver -672，Ray：「在熔斷前增加一個教學
           上滑雪鐵龍發動自爆一次把娜塔莉炸死」）══
           ⚠⚠ `phplow:1` ＝**血被抽到只剩 1 的那一刻**（ver -705，Ray：「娜塔莉戰讓
           主角 hp 到 1 的時候再發動 dreambreaker」）。-672 原本是 20%，太早 ——
           那個時候玩家還沒被逼到底，讀不出「這是最後手段」。
           ⚠ 到 1 就熔斷，兩件事撞在同一個瞬間 —— 所以熔斷要**讓位**：
             `tutorial.niBurstPending()` 說還有人在等這一拍時，`saint.niDrain`
             把血停在 1 不熔斷（同生命歸還攔在滿−1 的作法，鐵律 8）。
           ⚠⚠ 這兩句是**我寫的**（Ray 只寫了「教學上滑雪鐵龍發動自爆」）。 */
        { trigger:'phplow:1', lines:[
          { who:'anya', img:'tut_anya_ni', text:i18nT('撐不住了……') },
          { who:'anya', img:'tut_anya_ni', text:i18nT('一起……結束吧，娜塔莉。') },
        ], gate:{ type:'up', immediate:true, action:'niBurst', tone:'red' } },
      ] },
    /* ══ 飛行頁的遭遇戰（ver -382）══ 怪撞上船 → 跳來這一頁打舒爾特盤。
       ⚠⚠ 三隻怪的**敵人卡 Ray 還沒給**，所以現在**一律先借巨型聖徒**跑流程
         （同打靶先用訓練用聖徒的作法）。卡到位之後只要改 `enemy` 這一欄。
       ⚠ 打輸走一般的失敗流程（Game Over → 主選單），打贏才回飛行頁 —— 見 main.js。 */
    /* ⚠ 船艦戰的武器音**整組換掉**（ver -423（-893 前用詞），Ray 指定）：機槍→重機槍音、
       霰彈→手槍音同時六聲、步槍→艦砲。`weaponSound` 是「這一場」的覆寫，
       武器卡本身不動（同一把槍在陸戰還是原本的聲音）。 */
    /* ⚠ `talk` ＝**這一場自己的**戰鬥內對話（ver -426（-893 前用詞））。走的是教學那一支對話實作
       （`modules/tutorial.js` 的 openStep，鐵律 8），但**不是教學** —— 鎖攻擊力、
       敵人打不死、教學結算那一整套只看 `tutorialActive`，這裡一律不碰。
       ⚠ trigger 沿用既有那幾個節點：`battleStart`／`board:N`／`threat`／`defended`。
       ⚠ `talkOnce` ＝這一輪遊戲只講一次（旗標走 `progress`，所以讀檔會跟著回去，§6.9）。
       ⚠⚠ 反擊短教學由**諾薇兒**帶，就這兩句（Ray 交稿，一字未改）。 */
    /* ⚠⚠⚠ `ship:true`（ver -1456）＝**這一場是船戰**。以前這件事沒有欄位，
       是靠「卡上有沒有 `weaponSound`」推的（`modules/weapon.js` 與 `main.battleBgmOf`
       各推一次）—— 那是第二份真相，而空中戰那張卡沒寫音效表就整組退回陸戰
       （Ray：「明明是空中遭遇戰　為何會默認成陸戰？」）。
       ⚠ 這三張的行為**一個字都沒變**：它們本來就由飛行頁交棒宣告 `ship:true`，
         這裡只是把同一件事寫在它該在的地方（場次的性質寫在場次上，鐵律 1）。 */
    flight_centipede: { enemy:'centipi', ship:true,
                        /* ⚠⚠ **這一場開啟蕾娜的結算評價**（ver -432（-893 前用詞），Ray：「第一次艦戰後
                           開啟蕾娜評價」）。旗標由 `inspector.pickEvaluator` 在結算那一刻記，
                           所以**這一場自己那一次就評得到**，之後每一場都有（打靶除外）。
                           ⚠ 寫在卡上不寫死是哪一場（鐵律 1）：日後改成別場開啟只動這一欄。 */
                        /* ⚠⚠ 船戰的武器音**按類別**固定（ver -504，Ray：「船戰武器的
                           數值都跟著玩家現在裝備的副武器，但是音效固定用船戰的」）——
                           換上哪一把（絞肉機改、龍息、遊隼…）數值都是那把槍的，
                           聲音一律是艦載的那一套。鑰匙＝武器類別（cat）；
                           也吃武器 id（特定武器要例外時寫 id，id 優先於類別）。
                           `once`（ver -503）：反擊開火同時疊播一支、整串只一次。 */
                        weaponSound:{ '重機槍':'se_ship_heavygun',
                                      /* ver -505（Ray：「發射音改 se_spiltcannon，跟 bulletpiece
                                         同時播，不要隨 hit 數疊加」）—— times 不寫＝1。 */
                                      '霰彈槍':{ key:'se_spiltcannon', once:'se_weapon_cannonshell' },
                                      /* ver -506（Ray：「單擊砲 se 換 se_weapon_cannon，發射
                                         瞬間播，0.2 秒後播 se_weapon_shell，可重疊」）——
                                         `after`＝延遲跟播（weapon.js，同 once 一組機制）。 */
                                      '萊福槍':{ key:'se_weapon_cannon',
                                                 once:'se_weapon_cannonshell' } },
                        /* 船戰的速射砲（機槍反擊）連射間隔（ver -476，Ray：「連射速度
                           調降50%」）：預設 90ms → 180ms。絕對值寫卡上（同敵人卡慣例）。 */
                        counterGapMs:180,
                        /* ⚠ talkOnce 自 ver -493 起**打贏才記**（combat.win／storyBattleEnd，
                           且僅劇情戰 state.storyBattle）：敗北重來每次都重播、
                           打贏之後永久停播；隨機遭遇共用這張卡也不播（判定由
                           發起端宣告，見 flight 的 toBattle `scripted`）。 */
                        talkOnce:'taught_ship_counter',
                        talk:[
                          /* ══ 進場（ver -429（-893 前用詞），Ray 交稿，一字未改；-478 改分鏡）══
                             ⚠ 分鏡（ver -478，Ray：「先進戰鬥畫面，咆哮震動再彈蕾娜
                               然後再彈諾薇兒 分左右」）：第一拍是**演出拍**（無人無框，
                               只有吼聲＋震動），蕾娜下一拍才滑入、諾薇兒再下一拍 ——
                               逐拍進場由 tutorial 的 syncCast(upto) 做，這裡只排拍。
                             ⚠ `sides` 不必寫 —— 站位在 `config.tutorial.cast`
                               （蕾娜右／諾薇兒左），那是整場一致的安排。 */
                          { trigger:'battleStart', lines:[
                            { se:'se_enemy_centipi', shake:true, hold:900 },   // 演出拍：牠先出聲
                            { who:'renna',    img:'tut_renna_shock',
                              text:i18nT('竟然在內陸碰到這麼巨大的禍魘……') },
                            { who:'nouvelle', img:'tut_nouvelle_steady', text:i18nT('交給我們！') },
                            { who:'nouvelle', img:'tut_nouvelle_steady', text:i18nT('大型敵人就要靠重武器！') },
                            /* 主角的空白對話框（他開口了，但沒有台詞 —— §6.5 的慣例）。
                               ver -507/-508（Ray 指定）：這一拍主音是 se_metalclip（上膛），
                               齒輪聲疊在底下、metalclip 停了齒輪就收（seFollow）——
                               他正在拆艦砲，下一句蕾娜才喊「單手就把艦砲……！」。 */
                            { blank:true, se:'se_metalclip', seFollow:'se_kerberos_gear' },
                            { who:'renna',    img:'tut_renna_shock',   text:i18nT('騙人的吧……單手就把艦砲……！') },
                            { who:'nouvelle', img:'tut_nouvelle_run',    text:i18nT('蕾娜小姐！請穩住船身！') },
                            { who:'nouvelle', img:'tut_nouvelle_run',    text:i18nT('這樣的話，那種東西對他來說就只是靶子！') },
                            { who:'renna',    img:'tut_renna_run',       text:i18nT('知道了！拜託了！') },
                          ]},
                          /* ══ 反擊短教學（諾薇兒帶，Ray 交稿）══
                             第一顆紅點生成的瞬間（對話會真暫停，圈就凍在畫面上）——
                             「抓準時機」要指著那個正在縮的圈講，講完才有東西可指。
                             ⚠ 兩句都擺在這裡（ver -429 由「開戰＋紅點」各一句移過來）：
                               進場那一段已經有諾薇兒「大型敵人就要靠重武器！」，
                               緊接著再講「用普通武器很難應付」會讀成她忘了自己剛說過。
                               隔著一段實際戰鬥再講，就變成「剛才你也試過了吧」。 */
                          { trigger:'threat', lines:[
                            { who:'nouvelle', img:'tut_nouvelle_cringe',
                              text:i18nT('大型敵人用普通武器很難應付！') },
                            { who:'nouvelle', img:'tut_nouvelle_steady',
                              text:i18nT('抓準時機，在敵人攻擊前的一瞬間用艦載武器反擊！') },
                          ]},
                          /* ══ 副武器切換教學（ver -478，Ray：「反擊教學加一段
                             副武器切換教學雪鐵龍」）：首次防禦成功後接一句，
                             雪鐵龍箭（guide:'wswitch'）指著血條右側的切換鈕。
                             ⚠ 台詞是暫擬的 —— Ray 要換稿直接改這一行。 */
                          { trigger:'defended', lines:[
                            { who:'nouvelle', img:'tut_nouvelle_steady', guide:'wswitch',
                              text:i18nT('點血條旁的武器圖可以切換艦載武器，反擊的時機與威力各有不同！') },
                          ]},
                        ] },
    /* ══ 森住民戰（man_sorana，ver -744，Ray 的 stage5 稿）══
       湖上甲板・索菈娜登場戰。`bgm`＝Peritune Whirlwind（Ray 指定，進 credit）；
       `bgmAfter`＝打贏換 Whistling Winds（ver -752 的續稿；-747 曾改 misty，
       Ray：「戰鬥結束。BGM Peritune_Whistling_Winds_loop」）。
       ⚠ `bgm` 與插畫登場那一拍（mainScript 的 bgm:'whirlwind'）是同一首同一個
       路徑：riseCue 的同曲判斷直接放行＝「戰鬥時不再更換音樂」。 */
    man_sorana:       { enemy:'man_sorana',
                        bgm:'bgm_whirlwind', bgmAfter:'whistling' },
    /* 羽蛇（ver -500（-893 前用詞））。艦戰的武器音／連射間隔與蜈蚣那一場同一套（都是船戰）。
       talk＝卡上的「劇情」：登場特效拍（出場音效＋震動）→ 兩句。
       ⚠ 只有**劇情戰**會播（state.storyBattle）：隨機遭遇共用這張卡不播；
         talkOnce 打贏才記（§6.5.2）。 */
    flight_serpent:   { enemy:'serpent', ship:true, noResult:true,
                        directExit:true,   // ver -3105（Ray：「完了以後直接帶劇情 不要再回到戰鬥畫面」）：擊敗演出劃完就全黑交棒，不演閉棺（combat.directExitCard；只在 noResult 場次成立）   // noResult（ver -3066，Ray：「這場沒有評價畫面，評價照算」）：評價／好感／EXP／金錢照算，不出結算頁
                        /* ⚠⚠ 船戰的武器音**按類別**固定（ver -504，Ray：「船戰武器的
                           數值都跟著玩家現在裝備的副武器，但是音效固定用船戰的」）——
                           換上哪一把（絞肉機改、龍息、遊隼…）數值都是那把槍的，
                           聲音一律是艦載的那一套。鑰匙＝武器類別（cat）；
                           也吃武器 id（特定武器要例外時寫 id，id 優先於類別）。
                           `once`（ver -503）：反擊開火同時疊播一支、整串只一次。 */
                        weaponSound:{ '重機槍':'se_ship_heavygun',
                                      /* ver -505（Ray：「發射音改 se_spiltcannon，跟 bulletpiece
                                         同時播，不要隨 hit 數疊加」）—— times 不寫＝1。 */
                                      '霰彈槍':{ key:'se_spiltcannon', once:'se_weapon_cannonshell' },
                                      /* ver -506（Ray：「單擊砲 se 換 se_weapon_cannon，發射
                                         瞬間播，0.2 秒後播 se_weapon_shell，可重疊」）——
                                         `after`＝延遲跟播（weapon.js，同 once 一組機制）。 */
                                      '萊福槍':{ key:'se_weapon_cannon',
                                                 once:'se_weapon_cannonshell' } },
                        counterGapMs:180 },
                        /* ⚠ 舊的戰內 talk（好快！／廣域破片砲）於 ver -741 移除 ——
                           Ray 的 stage2 稿把這段改成**戰前**的登場演出
                           （flight 的 runSerpentIntro：插圖＋對白＋換搭檔教學）。 */
    /* 空賊船（ver -509）。船戰的武器音／連射間隔同前兩場（都是船戰）。
       卡上出場音效／特效／背景＝0 ＝ 沒有開場演出、沒有 talk。 */
    ...Object.fromEntries(SKY_FLIGHT_KINDS.map(k=>['flight_'+k,
         { enemy:k, ship:true, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 }])),   // 空中怪 16 隻（ver -2268）
    /* 地下古城的樹寄生石龍（ver -2444，Ray：「在地下古城那個腔室中央大樹處遭遇，先側飛，玩家一看到他就轉正面朝玩家飛來進戰鬥」）：
       飛行頁地下古城的遭遇交棒進這一場；背景是四層視差（敵卡的 `sky:'undercity'` → `tuning.skyBattle.undercity`）。 */
    uc_treedragon: { enemy:'tree_dragon', ship:true, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180,
      /* 戰前對白**進戰鬥才講**（12-15 A.L.），台詞照 12-14 的稿；站位同飛行段。打贏過就不再講。 */
      talkOnce:'uc_drg_talk', talkSides:{ renna:'left', nouvelle:'left', sorana:'right', anya:'right' },
      talk:[ { trigger:'battleStart', lines:[
        { who:'sorana',   img:'tut_sorana_surprise',  text:i18nT('哇！那是什麼東西！'), se:'se_enemy_dragonroar' },
        { who:'anya',     img:'tut_anya_scare',       text:i18nT('沒有翅膀、也會飛！') },
        { who:'nouvelle', img:'tut_nouvelle_worry',   text:i18nT('總感覺跟一般的禍魘不一樣……') },
        { who:'renna',    img:'tut_renna_intense2',   text:i18nT('那大概……不是禍魘。') },
        { who:'nouvelle', img:'tut_nouvelle_shock2',  text:i18nT('！！') },
        { who:'renna',    img:'tut_renna_shock',      text:i18nT('深淵之主……想不到竟然在這種地方！') },
        { who:'sorana',   img:'tut_sorana_battlecry', text:i18nT('管牠什麼東西，不打下來的話倒楣的就是我們了！') },
      ]} ] },
    /* ══ 孤舟島・四個空之主（ver -2307，Ray 的稿）══ 飛行頁 `SCRIPTED_ENCOUNTERS` 的 `battle:'li_lord<N>'`。
       ⚠ 四隻是我挑的：前三隻＝已交飛行正面圖＋游動 loop 的浮空骨鯨／骨刺飛鰩／氣囊水母獸（ver -2308），第四隻懸環長鏈的飛行圖還欠，數值照空中怪的卡（暫代＝羽蛇）。
       第一場開場四句是稿上的（「好大！」…「要來了！」）。 */
    li_lord1: { enemy:'sky_ribwhale', ship:true, story:1, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180,
                talkOnce:'li_lord1_talk',
                talk:[ { trigger:'battleStart', lines:[
                  { who:'nouvelle', img:'tut_nouvelle_surprise', text:i18nT('好大！') },
                  { who:'anya',     img:'tut_anya_terrify',      text:i18nT('連太陽……都被遮住了！') },
                  { who:'sorana',   img:'tut_sorana_ready',      text:i18nT('嘿、這不是很有趣嗎？') },
                  { who:'renna',    img:'tut_renna_shout',       text:i18nT('要來了！') },
                ]} ] },
    li_lord2: { enemy:'sky_boneray',     ship:true, story:1, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },
    li_lord3: { enemy:'sky_gasjelly',    ship:true, story:1, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },
    li_lord4: { enemy:'sky2_ringchain',  ship:true, story:1, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },
    /* ══ 南天的霸王（ver -2317，Ray 的離島稿）══ 飛行頁 `SCRIPTED_ENCOUNTERS` 的 `battle:'li_south'`（戰前／戰後對白在飛行頁）。
       ⚠ 我挑的：借無面巨首 `sky2_maw` 的卡（數值暫代＝羽蛇，同其他空中怪）；Ray 定了傳說級的數值再換。 */
    li_south: { enemy:'sky2_maw', ship:true, story:1, weaponSound:SHIP_WEAPON_SOUND, counterGapMs:180 },
    flight_pirate:    { enemy:'pirate_ship', ship:true,
                        /* ver -741（Ray：「船戰的空賊戰定成這一首」）—— Seven Seas
                           （Alexander Nakarada），出處與授權字樣在 credit（index.html）。 */
                        bgm:'bgm_piratebattle',
                        weaponSound:{ '重機槍':'se_ship_heavygun',
                                      '霰彈槍':{ key:'se_spiltcannon', once:'se_weapon_cannonshell' },
                                      '萊福槍':{ key:'se_weapon_cannon',
                                                 once:'se_weapon_cannonshell' } },
                        counterGapMs:180 },
  },

  /* ══ 聖遺物販售（ver -2964，Ray 交稿）══ 公會櫃台拿公會硬幣換一個封印盒，當場開封。
     「頂級的聖遺物都被聖王廳收走了，只有一些流出的次品會連著封印盒一起販賣。」
     ⚠ 獎池**不列名單**：`items.defs` 裡 `cat:'charm'` 的全部（鐵律 7：掛飾只有那一張表），
       扣掉槍上原本就掛著的（`mainGun.barrels[].charm`，ver -2971／-2974）。
     ⚠ `weight` 沒寫的＝1（現在全等，等 Ray 定）。`rare` ＝開到時櫃台講「運氣不錯」那一組的名單（現在空，等 Ray 定）。
     ⚠ `firstFlag`：**誰插**＝第一次開封那一下（loot.showRelicShop）；**沒有人拔**。插了之後回到一般價。
     ⚠ `openAnim`：開盒動畫的影格資料夾（frame_NNN.webp ＋ anim.json，透明；ver -2993 起 v2，TO_CODE 第三十四支）。
       光是 **Wan 畫在影格裡的**（Ray：「ci/sealbox_open_ABC 是這一個，然後持續發光直到點掉對話框」）：
       開盒段 97 格播一次 → 循環段 48 格一直播到 close()（modules/sealbox.js）。null／載不到 ＝直接跳到獎品。 */
  /* ══ 試玩版的終點（ver -3005，Ray：「把到測試版結束為止的約會鈕都拿掉」）══
     終點＝索菈娜戰（man_sorana）打贏（HANDOFF「目標與試玩版」）。旗由 script/mainScript.js 的 `lake_deck` 那一幕
     `setFlags` 插（整幕演完才寫 ⇒ 打輸回捲不會插）；**沒有人拔**。⚠ 旗名兩處互指：改一邊要改另一邊。
     誰在讀：progress.datesUnlocked()（唯一的判定，鐵律 8）—— 旅店的伙伴門（約會入口）與城鎮的 dateOpen 都問它。 */
  /* `chapterStage` ＝章節 ≥ 這個數也算過了終點（索菈娜戰在 Stage 4，Stage 5 起是試玩版之後）：舊存檔與章節跳關沒有終點旗，靠這一條。 */
  /* 試玩建置（ver -3073）：試玩版裡演完插終點旗的那一幕 → 結束卡（endTitle／endSub，文案待 Ray 定）→ 回首頁。
     「是不是試玩版」不在這裡（建置設定 build.js，判定 progress.isDemo()）。 */
  /* endBattle（ver -3080）：試玩版裡這一場打贏、結算完就收尾（不演湖上甲板後面那段），終點旗在那一刻立（story.demoFinish）。 */
  demo: { endFlag:'demo_cleared', endBattle:'man_sorana', chapterStage:5, endTitle:'試玩版到此結束', endSub:'感謝遊玩 —— 正式版敬請期待',
    /* 試玩包裡有的 CI 影片（ver -3093／-3096 更正：試玩三位搭檔＋安雅惡夢再裝填＋**托爾斯坦（主角本人，{N}）**的雙槍／處決／MB）。⚠ 與 tools/release/build_demo.mjs 的 C2 那條 regex 是同一份規則的兩邊 —— 改一邊要改另一邊。
       遊戲端只有 saint.warmCutinAnim 在問（不在包裡＝不預熱、播靜態圖）。 */
    ciVideo:/cecilie|nouvelle|anya|nireload|torsten/ },

  relicBox: {
    coin:'guild_coin', price:2, firstPrice:1, firstFlag:'relic_first_bought',
    weight:{}, rare:[],
    openAnim:'resources/illustration/anim/sealbox_open_v2/',
    openSe:'se_sealbox_open',   // 開盒音效（ver -3030，ASSETS 鍵）：modules/sealbox.js 開盒那一刻播；town.loadSpec 在有聖遺物販售的城一起預載
  },

  /* ══ 懸賞（ver -375）══ 賞金獵人公會的委託榜。
     ⚠ 目前**只有展示**：接單／完成／領賞都還沒做（Ray 的稿到「登記」為止）。
       資料先照他給的樣子存著，之後接流程時不用重打。
     ⚠ `city` ＝ 在哪一座城的公會看得到（櫃台：「各個城市的委託也會不同」）。
     ⚠ `reward` 的單位同金錢（G，見 items.moneyName）—— 不要在文案裡再寫一次單位。 */
  bounties: {
    /* ══ 瓦爾士空賊：黑船洛爾夫一夥（ver -2892，Ray 點頭的草稿；500G → 1500G）══
       飛行劇本遭遇 `valse_pirate` 打贏插 `valse_pirate_sunk` → 帝都榜上拿掉、北泊榜上出「待兌付」那一筆；
       北泊公會領獎那一段（script/town.js，拍上 `bounty:'rolf'` 照這裡的 reward 入帳）插 `valse_pirate_paid` → 那一筆也拿掉。
       `need`／`until`＝這一筆什麼時候掛在榜上（loot.showBounty 讀）。 */
    rolf: { name:i18nT('黑船洛爾夫一夥'), city:'capital', reward:1500, until:'valse_pirate_sunk',
            desc:i18nT('在瓦爾士大公國上空劫掠商船的空賊，船身漆黑。擊沉後通報治安廳，各地公會皆可兌付。') },
    rolf_claim: { name:i18nT('黑船洛爾夫一夥（已擊沉・待兌付）'), city:'northport', reward:1500,
            need:'valse_pirate_sunk', until:'valse_pirate_paid',
            desc:i18nT('瓦爾士治安廳已確認擊沉。請洽櫃台。') },
    /* 北方泊地（ver -664，Ray 交稿）。 */
    arad: { name:i18nT('北海暴徒阿拉德'), city:'northport', reward:2000,   /* ver -858：Ray 改 2000G */
            desc:i18nT('出沒地：東北空域。') },
  },

  /* ══ 夏爾村獵人兌換表（ver -859，Ray：「獵人小屋要像賞金獵人公會一樣有表可以看…
     目標食材↔獎勵素材，配對隨機，每天更換」）══ 五種食材各配一個獎勵，
     配對每天洗牌（種子＝dayNo，見 loot.huntPairs）。玩家帶食材來換對應獎勵。 */
  huntExchange: {
    foods:  ['meat_lynx','meat_boar','antler_deer','paw_bear','meat_snake'],
    prizes: [ { id:'__money', amount:500 }, { id:'harm_claw_s' }, { id:'harm_claw' },
              { id:'harm_bone_big' }, { id:'harm_bone_frag' }, { id:'harm_fang' } ],
  },

  /* ══ 瑪麗亞的廚房（ver -953，Ray：「食材做成道具，準備十道菜就好，除了第一道以外
     其他你發揮，材料都是一肉一菜一調味」）══════════════════════════════════════
     夏爾村餐廳（`shinier.restaurant`，店主 COOK_SV 瑪麗亞）。stage8 那一場開張。

     ⚠⚠ **配方只列三個 id，不記「哪個是肉」** —— 那一格寫在**道具身上**
       （`items.defs[x].food`＝`meat`／`veg`／`season`，鐵律 7）。
       兩邊各記一次的話，同一樣東西會出現「在配方裡是調味、在道具欄是菜」。
     ⚠⚠ **`boon` 的欄位名一律沿用九星那一套**（`dmgMul`／`critRate`／`critDmg`／
       `energyMul`／`lootMul`／`moneyMul`），日後才接得回**同一個**加總點
       （`progress.bonus` 那一支）—— 料理另開一個計算點就是鐵律 7 的病。
       `hpMax` 是這一版新增的欄位（劇本：吃完第一道 HP 上限 ＋40）。
     ⚠⚠ **每一道固定 HP 上限 ＋40**（ver -953，Ray 定案）—— 十道吃滿 ＋400。
       ⚠ **每一道只算一次**：記的是「吃過哪幾道」不是「吃過幾次」
         （`progress.cookedDishes`），不然帶食材反覆煮同一道就能無限刷上限。
       ⚠ 一輪內：`newRun()` 清、存檔帶。上限的式子只有 `progress.playerMaxHp()` 一支。
       ⚠ 欄位名沿用九星那一套是為了**日後**要給別的加成時不必改結構 ——
         現在十道都是 `hpMax`，那是 Ray 的決定，不要「順手」調成各有各的。
     ⚠ 圖：`ci` 是插圖鑰匙。**目前只有第一道有圖**（`dish_deersteak`），
       其餘九道等美術 —— 沒有圖的那幾道演到時就不出插圖，不會壞。 */
  /* ══⚠⚠⚠ **RUSH 的背景**（ver -1665，Ray：「RUSH 裡出現槍店背景，**所有城鎮背景
     都不可參與**」「標記為船戰的敵人只會有天空背景」）══════════════════════
     ⚠⚠ **寫成白名單不是黑名單**（鐵律 13：漏寫的下場要落在安全的那一側）：
       -1664 那一版是「算出哪些是城鎮再排除」—— 而那個推導**壞了**：節點的 `bg`
       是**不帶時段的基底名**（`capital_square`），而 `bg_index` 索引的是**帶時段的
       檔名**（`capital_square_day`）⇒ 查不到資料夾 ⇒ 帝都／東泊／夏爾村整組沒被排除，
       槍店背景就這樣漏進來了（而且畫面上看不出哪裡不對）。
       白名單沒有這個失敗模式：**沒點名就不抽**，日後新增任何一座城都不會漏。
     ⚠ 名字是 `resources/background/` 底下的**資料夾**（＝`script/bg_index.js` 的值）。
       新交一批野外圖、想讓 RUSH 用得到，就把資料夾加進來。
     ⚠ 城鎮的那幾個（capital／eastport／northport／ravnsdal／shinier／sofia）**刻意不列**。 */
  rush: {
    bgDirs: ['belisar','canyon','deck','fallen','forest','holysee','lake','plains','ruins','tomb'],
    /* 船戰／空戰的怪只用天空背景（Ray）。⚠ 這幾張住在 `resources/background/` 的
       **根目錄**，而 `bg_index` 只索引子資料夾 —— 所以這裡只能列檔名（去副檔名）。
       ⚠ 列的是**真的存在的那幾張**（不是基底名）：`sky_cirrus` 本身沒有檔案，
         只有帶時段的那四張 —— 列基底名會 404，而背景載不到是**靜靜壞掉**。
       ⚠ 美術再交新的天空圖就加進來（同上，白名單）。 */
    skyBgs: ['sky_cirrus_dawn','sky_cirrus_day','sky_cirrus_dusk','sky_cirrus_night',
             'sky_cumulus_dawn','sky_cumulus_day','sky_cumulus_dusk','sky_cumulus_night',
             'sky_towers','sky_towers_dawn','sky_towers_day','sky_towers_dusk','sky_towers_night'],
    /* 哪幾種 `kind` 算「在天上／海上打」（＝走船戰那一套：天空背景 ＋ 副武重武裝）。
       ⚠ 判準是**敵人卡的 `kind`**（那一格本來就在回答「牠是什麼」，鐵律 7）——
         不要為 RUSH 另開一個「要不要船戰」的欄位。 */
    skyKinds: ['ship','aerial'],
  },

  cooking: {
    /* ── 演出的秒數（`story.playCooking`，鐵律 1：程式不寫死時間）──
       `panMs` 兩張鍋子交替的間隔（Ray 指定 0.75 秒）／`dotMs` COOKING 後面的點
       每隔多久多一個／`animMs` 煎多久（⚠ 不是音檔長度：`se_cooking` 有 39.7 秒，
       演出只用開頭，收尾把它淡掉）／`holdMs` 成品停多久／`boonDelayMs`＋`boonMs`
       加成大字的延遲與停留。 */
    /* ⚠⚠ `animMs` **對齊 `se_cooking` 的長度**（ver -954：Ray 換了新的音檔，
       39.7 秒 → **3.73 秒**）—— Ray 的稿寫「**音效期間** panup、pandown 交替」，
       所以煎多久就是那支音效多長。舊的 4800 是對著 39.7 秒那一版隨手取的段落。
       ⚠ 音檔再換就要回來對一次（`afinfo resources/audio/se/se_cooking.m4a`）。 */
    panMs:750, dotMs:420, animMs:3730, holdMs:1500, boonDelayMs:700, boonMs:1600,
    /* ══⚠⚠⚠ **第一餐的額外加成**（ver -1659，Ray 交辦）════════════════════════
       Ray：「主角吃了一樣永久 HP＋40。如果第一次來就有帶足食材，第一次料理就＋80。
       如果第一次來沒有食材先加了 40，那第一次料理就改成＋40。」
       ⇒ 那是一句「**第一餐總共 ＋80**」：每一道菜自己 ＋40（下面那十道，照舊），
         再加上這一份「這一輪的第一餐」＋40，**只給一次、任何一餐都算**。
           · 有食材：鹿排 40 ＋ 首餐 40 ＝ **80**
           · 沒食材：`usual` 0 ＋ 首餐 40 ＝ **40**；之後第一次真的料理 40 ＋ 0 ＝ **40**
           · 再吃一次 `usual`：那一道已經記過、首餐也用掉了 ⇒ **0**（刷不到）
       ⚠⚠ 「吃過第一餐了沒」**不另立旗標**（鐵律 9）：`cookedDishes()` 非空就是吃過了
         —— 那個狀態本來就存在，加總點 `progress.bonus()` 直接讀它。
       ⚠ 欄位名沿用同一套（`hpMax`／日後的 `dmgMul`…），所以它與十道菜走**同一個**
         加總點，不是第二個計算點。 */
    firstMeal: { hpMax:40 },
    dishes: {
      /* ══⚠⚠ **「跟平常一樣的」＝沒帶食材時的那一餐**（ver -1659，Ray：「如果身上
         沒有相應的食材，就不觸發選擇畫面，索菈娜說『跟平常一樣的！』瑪莉亞答
         『好喔』直接料理」）══
         · `hidden:true` ＝**廚房選單不列它**（它不是一道可以點的菜，是沒得點時的退路）。
         · **沒有 `mats`** ＝不需要食材（`loot.canCook` 因此永遠回 true）。
         · **沒有 `boon`** ＝它自己不帶加成 —— 那 ＋40 是上面的「首餐」給的。
           ⚠ 不要「順手」給它 `boon:{hpMax:40}`：那樣沒食材那一條會變成 80，
             而且之後真的料理還會再拿 40（總共 120），與 Ray 的三句話對不上。
         · 沒有 `ci`（成品圖）—— 它本來就不演成品，見 `playCooking` 的 `noAnim`。 */
      usual:      { name:i18nT('跟平常一樣的'), hidden:true,
                    desc:i18nT('瑪麗亞看你們沒帶東西來，隨手做的家常菜。') },
      /* 第一道是劇本指定的（Stage8 瑪麗亞的第一頓）。⚠ Ray 口頭說「羊腿排」，
         但稿上的台詞是「奶油鹿腿一份」、交件的插圖也是 `di_deersteak`（鹿）
         —— 以稿與圖為準寫成鹿腿。要改成羊的話，圖與台詞要一起改。 */
      /* ⚠ 調味 ver -979 由 `season_butter` 換成 `season_goatbutter`（Ray：「瑪莉亞
         第一道料理所需的就是這一個調味」）—— 那一份正是北方泊地居民送行時給的。
         連帶解掉 -955 的待辦「草原奶油目前遊戲裡拿不到」：第一道菜不再依賴它。 */
      deersteak:  { name:i18nT('奶油鹿腿排'),   ci:'dish_deersteak',
                    mats:['meat_deer','herb_rosemary','season_goatbutter'],
                    boon:{ hpMax:40 },
                    desc:i18nT('厚切鹿腿以奶油慢煎，最後撒上迷迭香。不用再調味就很好吃。') },
      lynxgrill:  { name:i18nT('香煎山貓腿'),   ci:'dish_lynxgrill',
                    mats:['meat_lynx','veg_wildgarlic','season_rocksalt'],
                    boon:{ hpMax:40 },
                    desc:i18nT('岩鹽抹過再下鍋，野蒜連葉子一起煎香。') },
      boarhoney:  { name:i18nT('蜜燒山豬腹肉'), ci:'dish_boarhoney',
                    mats:['meat_boar','veg_mushroom','season_honey'],
                    boon:{ hpMax:40 },
                    desc:i18nT('油花厚的腹肉裹上森蜜，慢火燒到收汁。') },
      snakestew:  { name:i18nT('胡椒燉蛇肉'),   ci:'dish_snakestew',
                    mats:['meat_snake','veg_watercress','season_pepper'],
                    boon:{ hpMax:40 },
                    desc:i18nT('清爽的蛇肉配河芹，起鍋前才磨黑胡椒。') },
      bearbutter: { name:i18nT('奶油燴熊掌'),   ci:'dish_bearbutter',
                    mats:['paw_bear','veg_mushroom','season_butter'],
                    boon:{ hpMax:40 },
                    desc:i18nT('燉了半天的熊掌，最後以奶油與林地菇收尾。費工，但值得。') },
      deersorrel: { name:i18nT('酸模烤鹿腿'),   ci:'dish_deersorrel',
                    mats:['meat_deer','veg_sorrel','season_pepper'],
                    boon:{ hpMax:40 },
                    desc:i18nT('烤得焦香的鹿腿，佐一把帶酸的酸模葉解膩。') },
      beargarlic: { name:i18nT('野蒜燜熊掌'),   ci:'dish_beargarlic',
                    mats:['paw_bear','veg_wildgarlic','season_rocksalt'],
                    boon:{ hpMax:40 },
                    desc:i18nT('整顆野蒜跟熊掌一起燜，鹹香得能配三碗飯。') },
      lynxhoney:  { name:i18nT('蜜漬山貓腿'),   ci:'dish_lynxhoney',
                    mats:['meat_lynx','veg_watercress','season_honey'],
                    boon:{ hpMax:40 },
                    desc:i18nT('先用森蜜漬過再烤，肉緊實卻不柴。') },
      boarlime:   { name:i18nT('萊姆烤山豬'),   ci:'dish_boarlime',
                    mats:['meat_boar','herb_rosemary','season_limezest'],
                    boon:{ hpMax:40 },
                    desc:i18nT('萊姆皮與迷迭香一起塞進肉裡，烤出來滿屋子都是香的。') },
      snakesteam: { name:i18nT('河芹清蒸蛇'),   ci:'dish_snakesteam',
                    mats:['meat_snake','veg_mushroom','season_limezest'],
                    boon:{ hpMax:40 },
                    desc:i18nT('幾乎不加東西的清蒸，吃的是食材本身。瑪麗亞說這道最難。') },
    },
  },

  /* currentEnemy／lineup（挑戰的連戰）、intruder（New Hustle 亂入與銭湯獎勵）已撤（ver -3133，挑戰回收）。 */

  /* ------------------------------------------------------------------ *
   *  五、數值總表（TUNING）— 對應說明書 §16 速查表
   *  想調手感就改這裡的數字，改完存檔重開即可。
   * ------------------------------------------------------------------ */
  tuning: {
    drinkFights: 3,   // 酒的持續場數（ver -3194；清一隻怪算一場，走進安全點提早退）—— progress.drink 讀
    /* ══ 動畫格的取樣解析度（ver -3127 效能副理，Ray：「照這個分級走 先修動畫記憶體」；基準機 Realme RMX1851）══
       動檔是逐格 webp，以前一律全解析度解碼、整支常駐 —— 卡耶爾群戰一組同時握 240～550 MB 點陣，4 GB 手機必卡。
       ⇒ 載入時只解到「螢幕上真的看得到的解析度」（modules/enemy.js 的 frameScale 一支算）：
       · headroom ＝ 顯示解析度再多留幾成（比例是開打前估的，留餘裕才不會糊）
       · minGain  ＝ 算出來的倍率 ≥ 這個就照原圖（省不到多少，不值得重編碼）
       · lowSpec  ＝ 低階機（modules/device.js 的 lowSpec）再乘這個 —— 分級：最低規格可以降畫質，高階機一個像素都不動。
       · bigPx／bigCap ＝ 一格超過 bigPx 像素的大片（Kling 1280×720 那一級）一律最多解到 bigCap 倍 —— **所有機型都吃**（12-04，Ray：「解析度太高的話可以降」；
         起因王座徘徊者：陸 A 光束 61 格 214 MB、空 飛入 44 格 155 MB，cover 鋪滿時算出來是 s=1，headroom 那一條省不到）。0.7 ＝ 記憶體約剩一半。 */
    frameRes: { headroom:1.15, minGain:0.85, lowSpec:0.6, bigPx:600000, bigCap:0.7 },
    groupRingGapMs: 700,   // 群戰一人一圈：成員與成員出圈錯開幾毫秒（ver -3015，Ray：「每個人出圈時間不一樣，要錯開」；defense.groupWave 讀）
    /* ══ 空戰的視差背景（ver -2444，Ray：「我想做出機戰那樣的背景效果」）══ 敵卡寫 `sky:'<鍵>'` 就換成這一套（modules/enemy.js 的 setSkyBattle）。
       由底至上：base（不透明、無縫、最慢）→ mid（alpha、無縫、較快）→ 敵人 → near（單根近景樹，不循環，每 nearEvery 秒從右往左一閃而過，蓋在敵人之上）＋程式跑的落葉／光點。
       世界往左捲（龍頭朝右＝往右飛）；`baseSec`／`midSec`＝捲過一整張要幾秒；`nearSweep`＝近景樹掃過畫面幾秒。 */
    /* 戶外空戰天空的分層（ver -2468，modules/enemy.js 的 setSkyPan）：鍵＝敵卡 `bg`（小寫）。
       每層 { src, sec:捲一輪幾秒（越遠越慢）, mirror:圖本身不無縫時用鏡像接, front:蓋在敵人前面 }。
       ⚠ 還沒交分層圖的天空不要寫進來 —— 沒寫就退回整張緩移。交件規格見 resources/background/_sky_parallax/_spec.md。 */
    missDelaySec: 0.5,   // 沒有 M（點錯）動作的敵人：點錯一次＝延時倒數提前這麼多秒、不出手（ver -2523，Ray）
    skyPan: {
      sky_cumulus_day: { layers:[ { src:'resources/background/sky_parallax/sky_cumulus_day_l0_far.webp?v=cc4c2904', sec:120 }, { src:'resources/background/sky_parallax/sky_cumulus_day_l1_mid.webp?v=138d532a', sec:40 }, { src:'resources/background/sky_parallax/sky_cumulus_day_l2_near.webp?v=4ee9b4ce', sec:12, front:true } ] },
      sky_cirrus_day: { layers:[ { src:'resources/background/sky_parallax/sky_cirrus_day_l0_far.webp?v=edc393a6', sec:120 }, { src:'resources/background/sky_parallax/sky_cirrus_day_l1_mid.webp?v=4bb52692', sec:40 }, { src:'resources/background/sky_parallax/sky_cirrus_day_l2_near.webp?v=3dc0a677', sec:12, front:true } ] },
      sky_towers: { layers:[ { src:'resources/background/sky_parallax/sky_towers_l0_far.webp?v=90c56c33', sec:120 }, { src:'resources/background/sky_parallax/sky_towers_moon.webp?v=b91ab87b', fixed:true }, { src:'resources/background/sky_parallax/sky_towers_l1_mid.webp?v=c4ea05d8', sec:40 }, { src:'resources/background/sky_parallax/sky_towers_l2_near.webp?v=b464572c', sec:12, front:true } ] },
      /* ver -2951：空戰背景鎖時段後，夜裡的高塔天空名字是 `sky_towers_night` —— 原本那組（含月亮）本來就是夜景，同一份。 */
      get sky_towers_night(){ return this.sky_towers; },
    },
    skyBattle: {
      undercity: { base:'resources/background/undercity_skybattle/uc_layer0_base_far.webp',
                   mid:'resources/background/undercity_skybattle/uc_layer2_mid_dark.webp',
                   near:['resources/background/undercity_skybattle/uc_near_trunk_a.webp?v=c342e024','resources/background/undercity_skybattle/uc_near_trunk_b.webp?v=6822ab4d'],
                   /* 各腔室的前後景件（12-14 Ray：「其他腔室要視3D狀況放石柱之類的前後景 給gpt生回來本機去背」→「接進遊戲」）：
                      rooms 那一間寫 `props:1`＝放 `<dir>uc_prop_<間>_a~c.webp` 三件；`'full'`＝那一間的件頂端是平切的（12 號鐘乳石柱），中景整根撐滿畫面高。
                      中景＝原色壓暗、縮小、比底圖快 midSpeed 倍、貼底；近景＝同三件壓成剪影，每 nearEvery 秒掃過一根（龍的攻擊演出也靠它遮）。數值照 _undercity_skybattle/base/props_test.html 試捲頁的預設 */
                   /* 腔室的 `dim`＝底圖壓暗（brightness）；`miasma:{k,h}`＝底部升起的瘴氣（濃度 k、高度 h＝畫面高的比例），畫在落葉那一層（怪之前）。
                      12-14 Ray：6 瘴氣間照 _undercity_skybattle/base/spider_test.html 調的值「接進遊戲」（背景亮度 0.6、瘴氣濃度 2.2、高度 0.51） */
                   props:{ dir:'resources/background/undercity_skybattle/props/', midScale:0.7, midSpeed:3, midBright:0.6, midGap:0.9, nearScale:1.8, nearBright:0.08, nearEvery:[9,11], nearSweep:1.1 },
                   /* 各腔室的底圖（-3423，Ray：「把各腔室都生空戰背景然後接上」）：鍵＝腔室編號；飛行頁交棒時記下最後進過的那一間（tivot_uc_room_v1），
                      enemy.setSkyBattle 換底圖。沒列的（10 地下都市、1 入口、15 出口）＝上面那張 base
                      `{ black:true, bugs:{n} }`＝黑幕＋程式跑的發光蟲（13 星孔廳，12-12 Ray：「應該是黑幕 然後光點用程式跑 顏色都偏黃」）：不用底圖、中景樹與落葉也不出，只留近景樹（龍的攻擊演出靠它遮） */
                   rooms:{ 2:{ src:'resources/background/undercity_skybattle/uc_room_2.webp?v=71720b76', aspect:9.098, tiles:{ n:8, w:9316 }, props:1 }, 3:{ src:'resources/background/undercity_skybattle/uc_room_3.webp?v=6d565775', aspect:9.290, tiles:{ n:8, w:9513 }, props:1 }, 4:{ src:'resources/background/undercity_skybattle/uc_room_4.webp?v=c70908fb', aspect:9.180, tiles:{ n:8, w:9400 }, props:1 }, 5:{ src:'resources/background/undercity_skybattle/uc_room_5.webp?v=70c5268d', aspect:6.000, tiles:{ n:8, w:3072 }, props:1 }, 6:{ src:'resources/background/undercity_skybattle/uc_room_6.webp?v=0adde34e', aspect:9.197, tiles:{ n:8, w:9418 }, dim:0.6, miasma:{ k:2.2, h:0.51 } }, 7:{ src:'resources/background/undercity_skybattle/uc_room_7.webp?v=43d4d65d', aspect:6.000, tiles:{ n:8, w:3072 }, props:1 }, 8:{ src:'resources/background/undercity_skybattle/uc_room_8.webp?v=62b9efe0', aspect:9.290, tiles:{ n:8, w:9513 }, props:1 }, 9:{ src:'resources/background/undercity_skybattle/uc_room_9.webp?v=bb66575e', aspect:9.161, tiles:{ n:8, w:9381 }, props:1 }, 11:{ src:'resources/background/undercity_skybattle/uc_room_11.webp?v=7aa450ce', aspect:9.152, tiles:{ n:8, w:9372 }, props:1 }, 12:{ src:'resources/background/undercity_skybattle/uc_room_12.webp?v=9afb0f63', aspect:11.287, tiles:{ n:8, w:9131 }, props:'full', fall:1, curve:0.9, far:0.78, water:{ src:'resources/background/undercity_skybattle/uc_water_12.webp?v=6ee90bdf', h:0.4598 } }, 13:{ black:true, bugs:{ n:150 } }, 14:{ src:'resources/background/undercity_skybattle/uc_room_14.webp?v=95020df0', aspect:9.226, tiles:{ n:8, w:9447 }, props:1 }, 16:{ src:'resources/background/undercity_skybattle/uc_room_16.webp?v=0b0d240f', aspect:10.855, tiles:{ n:8, w:9400 }, props:1 }, 17:{ src:'resources/background/undercity_skybattle/uc_room_17.webp?v=d97b036f', aspect:11.818, tiles:{ n:8, w:6051 }, props:1 } },   /* 12-13 Ray「本機改色調吧」「換上去」：各間換成 tools/strip_grade.py 調過色的長捲軸（約 9300×1024，收過環）；aspect＝寬÷高 */
                   aspect:1.5, nearAspect:0.357, nearScale:1.8, baseSec:70, midSec:16, nearEvery:[10,12], nearSweep:1.1, leaves:46 },   // nearScale：近樹整根放大幾倍（ver -2446 Ray：「近樹粗一點」）
    },
    /* 清過的格子再出怪的機率（ver -924，Ray：「已經擊敗敵人的區域，
       再出敵人的機率是 25%」）。⚠ 沒清過的那一格照舊看地圖自己的 `wildSpawn.rate`
       （神殿是 1＝必出）—— 這一格只管**回頭走**的那一次。 */
    wildRespawnRate: 0.25,
    /* ══⚠⚠ **立繪的色調要跟著場景**（ver -631，Ray：「人物色調要隨場景調整，
       安雅現在太亮」）══ 量背景的平均亮度 → 換成一組濾鏡套在立繪容器上
       （實作只有 `modules/tone.js` 一支）。
       形狀：以 `ref` 為中性點的線性斜率，再夾在 `min`~`max` 之間 ——
       中等亮度的場景幾乎不動（≈1.0），只有很暗／很亮才明顯偏。
       ⚠ 這幾個是**看出來的**數字，沒有客觀指標；放在這裡就是為了能不動程式就調。
       ⚠ 實測參考：北方泊地教堂（戰損）0.152 → 0.78（夾底）、重建版白天 0.433 → 0.985、
         帝都廣場白天 0.542 → 1.083；安雅的立繪本身是 0.573（全場最亮的一張）。
       ⚠ 舊值是 `ref` 隱含 0.5、`gain` 0.24、夾 ±12% —— 在 0.15 的教堂只給 0.916，
         等於沒調（那就是「安雅太亮」的成因）。調小 `gain` 或收窄 `min` 可以退回去。 */
    /* ⚠ ver -632：`min` 0.78 → **0.85**、`satMin` 0.86 → 0.90（Ray：「這邊立繪
       有點太暗了，調亮 30%」）—— 壓暗量由 22% 減為 **15%**（正好三成）。
       ⚠ 這裡動的是**夾底**不是斜率：教堂那種很暗的場景本來就被夾在底，
         中間亮度的場景走的是 `gain` 那條線，本來就沒問題，不必跟著動。 */
    /* ══⚠⚠⚠ **只准調暗，不准調亮**（ver -1565，Ray：「我有角色立繪隨場景光調整
       明度的規矩 但**只可調暗，不要調亮**」）══ 兩個上限都夾在 **1.00**。
       ⚠ 為什麼：立繪本身就是畫好的成品，**它的亮度是美術定的** —— 往上推等於
         替美術重新上色，白衣服會過曝、線稿會被洗掉。往下壓只是「她站在暗處」，
         那是物理上讀得通的事。
       ⚠ 所以很亮的場景現在是「立繪不動」而不是「立繪跟著亮」。要讓她在雪地裡
         不顯得暗，是**調 `min`** 的事（下限放寬），不是把上限拉高。
       ⚠ 舊值 `max:1.08`／`satMax:1.05` 留在這行註解裡當紀錄。 */
    portraitTone: { ref:0.45, gain:0.90, min:0.85, max:1.00,
                    satGain:0.35, satMin:0.90, satMax:1.00 },
    // 全域主音量（0~1）：所有 SFX/合成音/BGM 統一縮放（0.7 仍過大 → 再取其 70%＝0.49）。
    //   main.js 開機時經 SFX.setMasterVolume 套用；逐支的平衡走 fileGain（見下）。
    masterVolume:        0.49,

    // 玩家
    playerHp:            100,   // 我方血量

    // 傷害
    dmgBase:             3,     // 基礎單發傷害
    /* ══⚠⚠ **主槍的永久強化**（ver -655，Ray 的北方泊地槍店稿：「膛壓增強了，
         後座力也會強一點」）══
       `flag` 立起來之後，`dmgBase` 永久 +`dmgBase` 這麼多（`combat.hitDamage` 唯一那一處在讀）。
       ⚠ 它是**一輪遊戲內**的狀態：旗標走 `progress`，所以 `newRun()` 會清、讀檔會跟著回去（§6.9）。
       ⚠ **試玩版（出陣）吃不到**：那條路不跑主線，旗標永遠不存在 —— 與 `weapons[].story`
         那條「本篇與試玩版是兩套數值」同一個原則，只是這一支是用旗標分的。
       ⚠⚠ **+5%**（ver -656，Ray：「挑戰成功主槍普攻攻擊力強化5%」）——
         乘在**整個普攻傷害**上（含連擊加成），不是只加在基礎值。
         -655 那一版是 `dmgBase:1`（絕對值 +1），已被 Ray 的指定取代。 */
    /* ══⚠⚠ 主武器的**強化等級**（ver -700，Ray：「顯示強化等級就好…強化等級到 9」
       「現在強化一次就是 2」）══════════════════════════════════════════════
       等級 `base`(1) ~ `max`(9)，**出廠就是 1**；北方泊地打靶那一次強化 → 2。
       加成 ＝ `(等級 − base) × dmgMulPerLv` —— 所以 Lv2 正好是 +5%
       （＝ ver -655 Ray 給的「主槍普攻攻擊力強化 5%」，數字沒有變），Lv9 是 +40%。
       ⚠⚠ **等級是唯一真相**（`progress.gunLevel`，鐵律 9）：`flag` 已經**不再**
         決定加成，它只剩「北方泊地那一次做過了」這個意思（免除重挑戰的費用，
         見 `costUntil`）。兩者各有各的擁有事件，不要拿其中一個去推另一個。 */
    gunTune: { flag:'np_gun_tuned', base:1, max:9, dmgMulPerLv:0.05 },
    /* ══⚠⚠ 副武器的改裝（ver -714，Ray：「副武器可以直接升級，每次升級增加
       攻擊力 20%，最高五階，**花錢就好**。第一次是槍價的半額，第二次是全額，
       第三次 1.5，第四次兩倍，第五次三倍，**不加數值，加特殊能力**」）══════════
       · 上限讀**卡上的 `maxMod`**（三把初始槍都是 5）—— 那是那一把槍的性質。
       · `perLv` 每階 +20% 反擊傷害；⚠ **只加到 `statLv`（第 4 階）為止**，
         第 5 階換成**特殊能力**（見下）。所以滿階的數值加成是 +80%，不是 +100%。
       · `costMul[n]` ＝升到第 n+1 階要付「槍價」的幾倍。槍價＝卡上的
         `price`（店貨）或 `value`（開局那三把的市價）。
       ⚠ 只影響**反擊傷害**：副武器只在反擊時開火，普攻是主武器的事。
       ⚠⚠ **第 5 階的特殊能力還沒定**（Ray：「先留槽，我還沒想好，應該是類似
         雙槍的掛飾但是**固定不可換**」）—— `perks` 先空著。
         「固定不可換」是它與雙槍掛件的分野：掛件玩家自己換，這個是升上去就定了。 */
    weaponMod: { perLv:0.20, statLv:4, costMul:[0.5, 1, 1.5, 2, 3] },
    /* ══ 杰羅的賭博式改造（ver -866；-867 Ray 更正；ver -3022 Ray 再改）══
       「50%機率會失敗，白花錢。成功的話增加增益15~50%隨機」
       ⚠⚠ ver -3022（Ray：「馬上變強」）：加成**獨立乘在副武器火力上**：總乘數＝(1＋改造增益)×(1＋杰羅加成)，
         槍店改裝 0 階的槍賭中當下就變強（-867 是「1＋改造增益×(1＋杰羅加成)」，只放大改造增益）。
         乘點只有 progress.subgunPowerMul 一支（鐵律 7；weapon.js 的同名函式是別名）。
         沒改裝過的槍也收（ver -3021 Ray 拿掉前置條件）。
       ⚠ `costMul` 是**暫定**（Ray 沒給費用）：一次改造費＝槍價 × 0.5。 */
    jeroMod: { costMul:0.5, failP:0.5, bonus:[0.15, 0.50] },
    /* 陸戰反擊的「額外音」按類別（ver -816，Ray）——沒有艦載音覆寫（`state.weaponSound`）
       時才吃：只帶 once/after（發射殼音、延遲上膛），**不帶 key** → 保留武器原音效。
       實作只有 weapon.weaponCounter 一處（鐵律 8）。
       ⚠ 散射(霰彈槍)的發射殼音是**船戰限定**（Ray，-816），寫在船戰卡的 weaponSound
         （once:se_weapon_cannonshell），不在這裡。 */
    landCounterSound: {
      '萊福槍': { after:{ key:'se_weapon_riflereload', delayMs:500 } },   // 陸戰高爆：發射後 0.5s 上膛
    },
    /* ══⚠⚠ **打斷之後指一下正確的格子**（ver -717/-718，Ray：「受擊、點錯以後
       馬上提示正確的格子」→「反擊、格擋成功也顯示下一個正確格，**要爽就要降難度**」）══
       規則收斂成一句：**任何一次把玩家注意力從盤面拉走的事件之後，指一下**。
       兩個呼叫點（都走同一支 `combat.hintCurrentCell`，鐵律 8）：
         · `enemyAttack` —— 大絕／延時／點錯／格擋扣血（失誤那一半）
         · `defense.resolveThreat` 的收尾 —— 紅點解決了，**不分成功失敗**
           （反擊／完美防禦也算：那一刻畫面上是 cut-in、浮字、槍聲，眼睛不在盤上）
       ⚠ 一次性：點掉那一格提示就沒了（`.next` 由 `tap` 自己移除）——
         它是「把你接回軌道」，不是把整盤的提示打開。 */
    /* ══ 破防計量表的月彎中間放什麼（ver -1036，Ray：「試試看讓破防計量不顯示
       hit 數，把搭檔的頭像放月彎中間？」）══
         true  ＝ 搭檔頭像（連擊數與 HITS 小標一起不顯示）
         false ＝ 連擊數（ver -511 起的 VP1 風大白字）
       ⚠ 兩者**共用同一個錨**（月牙缺口中心）與同一條「不可蓋過 HP 條」的夾位，
         所以這是一個開關不是兩套版面（鐵律 7）。切回去只改這一個值。
       ⚠ 沒有搭檔（或她沒有立繪）時自動退回連擊數 —— 空的圓圈比較糟。 */
    claspFace: true,
    /* ══ 下滑換搭檔（ver -1040，Ray：「手勢下滑可以切換女主，測試期間先開放，
       正式版這功能是三女主好感都滿了以後才開放」）══
         keys          ＝ 輪替的順序（本篇三位；名單裡少於兩位就等於沒有這個功能）
         needAffection ＝ 正式版的解鎖門檻：**名單上每一位**都要到這個值
       ⚠ 測試期間由 `body.testmode` 直接放行 —— 那是明寫的開發梯子（同章節跳關），
         判定只有 `combat.partnerSwapUnlocked()` 一支（鐵律 8）。
       ⚠ 門檻寫成數字不寫「滿」：好感上限（`progress.AFF_MAX`）是程式那邊的常數，
         兩邊各寫一個「滿」的定義必然走鐘。要改門檻只動這裡。 */
    partnerSwap: { keys:['nouvelle','anya','sorana'], open:true, delayPush:0.5 },
    hintNextCell: true,
    /* ⚠ ver -1781：`weaponPerks`（第 5 階特殊能力）搬到**每一張武器卡的 `perk`**（script/weapons.js）。 */
    dmgPerCombo:         0.2,   // 每層連擊加成
    dmgComboCap:         20,    // 連擊加成計入上限
    /* ══⚠⚠ **BR（雙槍破防）的份量：次數＝殘格、每一擊＝一發普攻**
       （ver -1595，Ray：「把 BR 的次數改成跟殘格一致，攻擊力預設同普攻，
         留升級空間」）══════════════════════════════════════════════════════
       · `dualTapsPerCell:1` ⇒ **可點次數 ＝ 發動當下還沒點掉的格數**（一格一發）。
       · `dmgDualMult:1.0`   ⇒ **每一擊 ＝ 一發普攻**。
         ⚠ BR **不吃暴擊也不吃 `atkBuff`**（見 `combat` 那一行，刻意的安全牌）——
           所以 1.0 的意思是「與一發**沒有暴擊**的普攻等值」，不是兩倍普攻。
       ⚠⚠ **這兩個數字是一組的，只改其中一個會走鐘**：整段窗口打得出來的量
         ＝ 殘格 × `dualTapsPerCell` × `dmgDualMult`。
         歷代：-720 一格一發 ×1.0 ＝**殘格 ×1.0**／-1329 改成對著立繪狂點，
         殘格 ×2 × 0.6 ＝**殘格 ×1.2**／**-1595 回到殘格 ×1.0**（＝「同普攻」）。
       ⚠ **升級空間就是 `dmgDualMult` 這顆旋鈕本身**，而且已經有一條乘法掛鉤：
         `prog.girlBonus(搭檔,'brDmgMul')`（女主的九級／星）——
         日後要給雙槍九星或護符加 BR 傷，接在那一條上，**不要再開第二個倍率**（鐵律 7）。
       ⚠ 畫面上同時最多幾個瞄準點是另一件事（`brAimMax`），與份量無關。 */
    dmgDualMult:         1.0,   // 每一擊＝一發普攻（不吃暴擊／atkBuff）
    dualTapsPerCell:     1,     // 可點次數＝發動當下的殘格數
    /* 破防窗口的瞄準點（ver -1330，Ray：「在敵立繪範圍加入隨機的描準點，用鎖定的
       特效，一次最多出四個，點掉一個就再出一個」）。
       ⚠ 這是**畫面上同時存在幾個**，不是總共幾個 —— 總數由 `dualShotsLeft` 管。 */
    brAimMax:            4,

    // 暴擊（普攻）：暴擊率/暴擊加傷皆隨「連擊」成長；連擊於受擊或清盤中斷歸零。雙槍破防期間無暴擊。
    critBaseRate:        0.10,  // 普攻初始暴擊率（連擊 0 時）
    critPerCombo:        0.01,  // 每一連擊 +1% 暴擊率
    critDmgBase:         0.10,  // 普攻暴擊加傷（+10%，連擊 0 時）
    critDmgPerCombo:     0.01,  // 每一連擊 +1% 暴擊加傷
    // 暴擊（反擊武器）：固定暴擊率、固定加傷；每一 hit 各自獨立擲骰。
    counterCritRate:     0.20,  // 反擊武器固定暴擊率
    counterCritDmg:      0.10,  // 反擊武器暴擊加傷（+10%）

    dmgWrong:            10,    // 普通按錯受擊
    dmgHeavy:            18,    // 紅字期間按錯的重擊
    dmgDelay:            8,     // v17：延時（太慢）懲罰基礎傷害（一般怪；Boss 以 delayPenalty.dmgScale 縮放）
    /* ══ 壓制力（ver -3041，Ray：「停止力改成壓制力」）══ 每一下把**目前已累積的延時條**縮掉幾成（退回已走掉那一段的幾成）。
       · 普攻：`main`（30%）＋九顆星的 `suppress`，再**乘**怪卡的 `tapDelayClear`（較強的敵人自己的比例，沒寫＝×1）。
       · 副武器反擊：武器卡 `suppress`（沒寫＝`sub`）＋槍店改裝每階 `perModLv`；**整串反擊只算一次**、打不中不減。
       計算只在 progress 的 mainSuppress／subSuppress（鐵律 7）；用的地方：combat.tapEaseDelay、defense.staggerOnCounter、規格表。
       ⚠ 取代 -2834 的 `tapDelayClear` 全域預設 0.8 與 -2702 的 `counterStaggerClear`（依圈色 1/4、1/3、1/2）。 */
    /* `bandMul`＝副武器反擊依落在哪一帶，壓制力再乘的倍率（defense 的 grade：block 黃／perfect 橘／counter 紅）。
       · 紅 1.5（ver -3043，Ray：「紅圈多退」；原 `redMul`）。倍率待 Ray 調。
       · 黃 0（ver -3123，Ray：「黃圈反擊不扣延時」—— 新規則：黃圈反擊照樣開火、傷害與計數照舊，只是不退延時）。
       · 沒寫的帶＝×1。讀的只有 progress.subSuppress 與下方的武器規格表。
       ⚠ ver -3198（Ray 12-05：「把黃圈反擊改成+0.3秒D值 橘圈不加 紅圈你建議 不然做了一堆D動畫都放不出來」）：
         黃 0（不退）＋ `blockPushSec` 反過來把延時往前推；橘 0（不動）；紅 1（PM 建議：罰／平／獎三階，紅圈仍是獎勵）。
       · `blockPushSec`＝黃圈反擊把延時計時往前推幾秒（推到底就照常觸發延時）。只有 defense.staggerOnCounter 讀。
         ⚠ 12-22 A.L.「三圈都吃制止力」：黃＝推得少一點、橘＝退紅圈的一半（取代 -3198 的橘 0）、紅＝全額退。
         ⚠ 12-22 A.L.「換好槍就能減輕黃圈的 D…先做起來留著」：這個秒數是**壓制力＝`sub`（30%）的槍**的值，壓制力越高推得越少
           （秒數 × (1−壓制力)÷(1−sub)，改裝階也算；例：改滿 55% → 0.39 秒）。唯一算式在 blockPushSecOf。
           現在六把副武器都是 30%，做副武器特色時改 script/weapons.js 每張卡的 `suppress` 就好。 */
    adWipe:true,   // 12-19 A.L.「AD都改成觸發清盤 M不清」：A（圈沒擋下）／D（延時到）一觸發就清盤，新盤等那支動作演完。單隻關掉＝卡上 `adWipe:false`；唯一那一支在 combat.adWipe
    /* 敵人攻擊動畫中連點演出窗開槍減傷（2027-01-01 A.L.；modules/atkshoot.js）：每槍 −per、最多 −max、兩槍至少隔 minMs。⚠ 全部暫定，主線完成後 A.L. 一次調 */
    /* hold＝被抓住（米夏掐脖吸血、吸根蚊吸血、骨蕨懸刺者連砍）要點幾下演出窗才鬆手；單隻要不同＝卡上 `suck.hits` */
    atkShoot: { per:0.05, max:0.5, minMs:50, hold:16 },
    suppress: { main:0.10, sub:0.30, perModLv:0.05, bandMul:{ block:0, perfect:0.5, counter:1 }, blockPushSec:0.6 },   // 12-06 Ray「增加黃圈反擊的懲罰」：0.3→0.6；12-18 A.L.「點擊扣D值預設改成10%」main 0.30→0.10
    /* 爆擊命中特效（ver -3044，動畫副理交件 ef_crit_1~4；modules/critfx.js 播）：各格毫秒照交件建議，第 4 張邊播邊淡出；
       `sizeVw`＝特效框邊長佔畫面寬的比例（原尺寸下本體約 180～320 px／512）。PERFECT CRITICAL 定案後接上。 */
    critFx: { frames:['resources/effects/ef_crit_1.webp','resources/effects/ef_crit_2.webp','resources/effects/ef_crit_3.webp','resources/effects/ef_crit_4.webp'],
              ms:[50,70,90,120], sizeVw:0.6 },
    /* ══ 完美清盤的收尾一擊（ver -3045，Ray 11-26：「先進遊戲試看看清盤爆擊的效果」—— 數字全是暫定值）══
       E＝PERFECT CRITICAL：這一盤完美（`boardClean`）、點下最後一格那一發 → 擲 `chance[格數]`（＋掛飾 `critPerfect`）
         中了＝那一發傷害 ×`mul`（ver -3046 Ray 定 ×3）（取代一般爆擊倍率）、開槍進子彈時間 `bulletTime`、槍聲 `se`、命中那一刻播 critfx。
       D＝五連完美清盤：連續 `mbStreak` 盤完美 → 第 `mbStreak` 盤**固定**走 MB cut-in（不擲 E），
         追加「這幾盤造成的總傷害 ×`mbPct`」；觸發後從 0 重數。中間一盤不完美歸零、換怪不歸零、換局歸零。
       搭檔讚聲在搭檔卡的 `cheerVoice`（ver -3055 接上，E／D 發動時輪播）。
       實作只有 combat 的 perfectShotKind／perfectBoardCleared 兩支（鐵律 7／8）。 */
    /* 機率改看用時（ver -3166，Ray：「完美清盤最好有一個100%觸發的秒數 離該秒數越近 機率越高」「兩秒吧」「超過兩秒最高就50%」「保底要有20%」）：
       必中秒數 T＝格數 × `perCell`（九宮格 2 秒、十六宮格 3.6 秒）；用時 ≤ T ＝ 100%；
       超過 T：x＝(用時−T)÷(T×`win`)，機率＝`lo` + (`hi`−`lo`)×(1−smoothstep(x))（剛過 50% → 兩倍 T 以上 20%）。掛飾 critPerfect 照舊加在上面。
       實作只有 combat.perfectChance 一支（鐵律 7）。舊的固定機率表 `chance` 已不讀。 */
    perfectCrit: { time:{ perCell:2/9, hi:0.5, lo:0.2, win:1 }, mul:3, se:'se_sniper_falcon',
                   mbStreak:5, mbPct:0.20,
                   /* 子彈時間（ver -3048，Ray：「開槍那一瞬間有子彈時間那種時間變慢的效果」）：rate＝畫面動畫倍率、ms＝持續（子彈飛滿這段）、
                      ms 700→490（ver -3049，Ray：「子彈時間減30%」）→350（ver -3052，Ray：「子彈再飛快一點」）→400（ver -3054，Ray 定）；子彈飛滿這段，所以也就是子彈時間的長度、zoom＝拉近、se（＋可選 seMod 變調）＝子彈時間音（Ray 11-26：「用 holybeam」—— 專案裡沒有這個檔名，暫用 se_enemy_holyburst，待確認）、duckBgm＝期間壓低 BGM。 */
                   bulletTime: { rate:0.18, ms:400, zoom:1.04, se:'se_enemy_holyburst', duckBgm:true },
                   /* 打到那一刻的特效（ver -3051，Ray：GPT 那套 critfx 拿掉，改原本的槍火放大＋火星飛濺）：k＝槍火倍率、sparks＝加噴幾條火星、sparkReach＝飛濺距離倍率 */
                   hitBurst: { k:2.2, sparks:40, sparkReach:1.6 },
                   hitSe:'se_crit_hit' },   // 擊中那一刻的音（01-02 A.L. 選定 V5：重金屬命中＋乾淨深遠回音；取代 -3053 的神樂鈴）；連發時上一聲的尾音由 combat.perfectCritFx 淡掉；開槍用原本的槍聲，`se`（falcon）只剩五連 MB 在用
    /* counterStaggerClear（-2702）已由 `suppress` 取代（ver -3041），沒有人讀。 */   // ver -2702（Ray：「黃圈反擊只減 1/4 delay，橘圈 1/3，紅圈 1/2」）；舊值一律 0.5 ——   // 反擊硬直：被反擊時延時計時**已經走掉的那一段**清掉幾成（ver -2618，Ray：「反擊不應該全清延時 應該清1/2」；1＝舊的全清）。只有 defense.staggerOnCounter 讀

    // 聖能與大絕蓄力
    energyPerHit:        2,     // 每次正確點擊給的聖能
    /* 反擊給的破防值＝`energyPerHit × 這個 × (實傷/打滿的傷)`（ver -880，Ray：
       「反擊也要依傷害比例增加破防值，一次反擊打滿大概是普攻兩倍的增加量」）。
       ⚠ 2＝**打滿時**是普攻的兩倍（2×2＝4）；沒打滿就按比例縮 —— 機槍黃圈只有
         三成命中率，那一次自然只拿到約三成。實作只有 weapon.counterEnergy 一支。 */
    counterEnergyMul:    2,
    /* ══ BR 新規則（12-22 A.L.，**測試中**：只有戰鬥卡 `brRule:1` 的場次吃，現在＝首頁「對戰」勾「新 BR」）══
       tap＝普攻一下、clean＝完美清盤（固定值）、cleanCrit＝清盤爆擊再加、block／perfect＝黃／橘圈反擊開火就給、counter＝紅圈（逐武器類別，沒寫＝counterDef）；
       黃最多、橘次之、紅不給（A.L.「剛好跟D值的懲罰相反」）：紅的好處是傷害與增傷，黃的好處是存大招。
       量是照「小怪一場集不滿、跨戰鬥慢慢存」抓的（模擬：220 血一場約 +44～52，全程專點黃約 +70）。
       critPerCell＝清盤爆擊必中秒數（每格；九宮格 3.6 秒），蓋過 perfectCrit.time.perCell。
       一波多圈**每圈都給滿**（A.L.「高風險高報酬」）。shots＝固定發數（不看殘格）。 */
    brNew: { tap:0.5, clean:4, cleanCrit:12, block:8, perfect:4, counter:{}, counterDef:0, critPerCell:0.4,
             shots:16 },
    /* BR 會心圈（12-30 A.L.「br的會心圈是對所有敵人br時都會出」；以前只有 brRule 測試場有）：開窗出一個，之後每打 `every` 發再出一個，
       只留 `ms` 毫秒，點中＝該發 ×mul＋子彈時間（沿用 perfectCrit.bulletTime）。BRT 對射中點到＝那一發記帳 ×mul。教學不出。 */
    brWeak: { every:4, ms:600, mul:3 },
    chargeSeconds:       3,     // 敵人大絕蓄力窗口（秒）；原 4，ver -3087 Ray「所有怪的縮圈速度減1秒」（卡上寫死的 atkInterval 也各減 1，見 script/enemies.js）

    /* ══⚠⚠⚠ **OVK 與 BR 都改成「閒置逾時」**（ver -1434，Ray：「把 ovk 跟 br 的時限
       拿掉，改成**兩秒內不點下一格就結束**」）══
       以前是**固定的總長**（OVK 3 秒／BR 6 秒）—— 那會懲罰「打得好但打得久」的人：
       盤面還剩十幾格時，時間到就是到，玩家手上的節奏被一刀切斷。
       改成**距離上一次點擊**兩秒：只要還在打就一直開著，停手兩秒才收。
       ⚠⚠ **一個數字管兩邊**（鐵律 7）：兩段的結束條件現在是同一件事，
         分兩個常數必然走鐘（-1338 就踩過「有時候 3 秒有時候 6 秒」）。
       ⚠ 重設點只有兩處：OVK 走 `combat.armOverkillLimit()`（那一段的點擊分支），
         BR 走 `weapon.pokeDual()`（`combat.dualShot` 每打出一發就叫一次）。
       ⚠ 教學照舊**完全不設時限**（要讓玩家邊讀邊打）。 */
    idleEndMs:           2000,
    // Overkill 限時（敵死後的追加輸出窗口）
    /* ⚠ ver -1434 起**沒有人讀它**（改走 `idleEndMs` 的閒置逾時）—— 留著當紀錄。 */
    overkillLimitMs:     3000,  // （已退役）3 秒內沒清完 → 全數字磚破碎自動清盤
    overkillNextDelayMs: 0,     // 自動清盤後直接插入下一盤（原 1000ms 防連點誤觸，手感太拖已取消）
    // 照順序點的獎勵倍率：overkill 本身免順序（點到未消格就算命中），但若仍照數字順序
    //   接下去點，該擊傷害（＝overkill 點數，敵已死時傷害 1:1 進 overkill）×此值。
    //   1＝關閉獎勵。順序斷掉不罰，只是回到 1 倍；之後接回順序即可再拿獎勵。
    overkillOrderMult:   2,
    // 搭檔演出 SE 播放增益：母帶已重 master 至 RMS −11 dBFS（v2），播放端不再增幅；
    //   個別仍嫌大/小聲時微調這裡即可（>1 增幅、<1 衰減）
    //   vo_* 四支（技能 SE）：對齊 Luna 聖徒化語音的有效響度（RMS −14.4 dBFS）——
    //   依各檔母帶 RMS 差多少補多少，峰值略超滿刻度交給 SFX 匯流 limiter 軟接（不破音）。
    /* ══ 語音鏈（VO，ver -250）══
       只有語音走這一條（SFX.playVoice → audio.js 的 voiceChain），音效與音樂不走。

       為什麼要有：**耳機對了不代表手機對了**。手機單體 600 Hz 以下幾乎不發聲，
       而這幾支語音母帶有 45~92% 的能量落在 150~500 Hz。實測（tools/audio_probe.html）
       整層在耳機上齊平（落差 0.0 dB），到手機上卻散開成 9.7 dB：
         vo_luna_dualwield  −18.0（耳機）→ −25.2（手機）  92% 能量在 150~500 Hz
         vo_malzeno_hcrounds −18.0        → −22.3
       兩支都掉到音效層（−22）以下 —— 被槍聲蓋掉，聽起來就是「糊」。

       eq   切掉手機放不出來的低頻、壓渾濁段（低棚而不是戳一個點）、抬子音。
            存在/渾濁比因此從 −8~−21 dB 拉到 +1~−10 dB。
       comp ⚠ 不是為了更大聲，是為了**不要去踩 SFX 匯流的 limiter**
            （threshold −6／ratio 12／release 120ms）。峰值一過門檻整句被壓住
            120ms，那個 pumping 本身就是悶與糊。

       ⚠ **沒有收尾的 limiter 一節，而且不要加**：Chrome 的 DynamicsCompressor
         內建自動補償增益（跟 threshold 與 ratio 綁在一起），所以再串一顆
         「限幅器」的結果是**整體變大聲、峰值反而更高**。實測把 lim 的門檻從
         −1 降到 −4（照直覺應該壓更多），整層反而從 −17.9 變成 −16.0 LUFS、
         最高峰從 +1.4 升到 +2.6 dBFS。補償後仍過頭的那兩支（+0.5／+1.4）交給
         匯流 limiter 接就好 —— 那本來就是它的工作，而且只作用在瞬態。
       ⚠ 改這裡就要同步 tools/audio_probe.html 的 VO_EQ／VO_COMP，否則量到的
         不是實際播出的東西。 */
    /* ══ cut-in 逐張縮放（ver -837，Ray：「獵手的智慧發動時注意 CI 後方角色不要被
       裁掉太多」）══ #cutinImg 是 96% 高再乘 keyframe 的 scale 1.2~1.3 ——
       等於放大到約 120%，低角度構圖裡站在後方的角色頭部會被裁掉。
       這張表＝逐張的縮小倍率（乘進 keyframe 的 scale，見 style.css 的 var(--ci-s)），
       1＝照舊；saint.playCutin 讀（鐵律 1）。 */
    /* ver -859（Ray：「被動技圖不要放那麼大，後方的 Q 版角色也要入鏡，
       手機版幾乎全被裁掉」）：獵手戰吼三張縮到 0.62 —— 後方那位 Q 版夥伴才進得了框。 */
    /* ══ 插圖動畫（ver -2179，動畫 session 10-13／10-14 交件，說明 `resources/illustration/video/TO_CODE.md`）══
       鑰匙＝腳本裡 `cg:` 的基底名；`video`＝那一支 mp4；`loop`＝循環（只有首尾都鎖原圖的 043）。
       其餘播到尾巴前就把插畫淡出撤下（ver -2182，Ray：「動畫在停止前就要撤下」）。引擎在 story.js 的 `playCgAnim`。 */
    cgAnim: {
      '009_soranadebute': { video:'resources/illustration/video/009_soranadebute_v4.mp4' },   // ver -3033（Ray）：「soranadebute_wind7_cut 交上」v3 → v4（TO_CODE 第三十七支）
      '010_anyaheadrubbing': { video:'resources/illustration/video/010_anyaheadrubbing_v3.mp4' },   // ver -2617：v1 → v2（Ray 重剪，24fps）；ver -3034：v2 → v3（anyaheadrub_A_gpt_ab7mfix_cut_cut，TO_CODE 第四十支）
      '015-anyadessert': { video:'resources/illustration/video/015-anyadessert_v1.mp4' },
      '016-soranaaim': { video:'resources/illustration/video/016-soranaaim_v2.mp4' },   // ver -3034（Ray）：v1 → v2（soranaaim_vace_s7_cut_2，TO_CODE 第三十八支）
      '017_rennasmile': { video:'resources/illustration/video/017_rennasmile_v1.mp4' },
      '022_soranadrunk': { video:'resources/illustration/video/022_soranadrunk_v1.mp4' },
      '024_nouvellesmile': { video:'resources/illustration/video/024_nouvellesmile_v1.mp4' },
      '26_nouvellefaint': { video:'resources/illustration/video/26_nouvellefaint_v2.mp4' },
      '31-2_rennaprincesshold': { video:'resources/illustration/video/31-2_rennaprincesshold_v1.mp4' },
      '038_mishasting': { video:'resources/illustration/video/038_mishasting_v3.mp4' },   // ver -2617：v2 → v3（Kling 鎖尾格＝原圖）
      '043_eliointro': { video:'resources/illustration/video/043_eliointro_v1.mp4', loop:true },
      '044_soranahug': { video:'resources/illustration/video/044_soranahug_v3.mp4' },   // ver -2258：v2 → v3（Ray：「Soranahug 要接新檔」）
      /* ver -2258（Ray：「蕾娜 intro 動畫沒接上」「蕾娜抱安雅動畫沒接上」，動畫 10-18 交件）。 */
      /* ver -2967（Ray：「掃射換成這一個，機槍音從135格開始播，原本的掃射效果拿掉」，TO_CODE 第三十一支）：
         135 是 animechk 的原片格號 ＝ 這支片的第 77 格（24fps）＝ 3.208 秒（第一道槍口火光）。
         ver -2973（Ray：「對不起跟讓開都要以那個為底…動畫要配原本聖徒襲來的音效直到掃射完閉」）：
         從「對不起」那一拍開播、台詞疊在上面 ⇒ `under`（畫在立繪之下）＋`hold`（跨拍撐到 cg:null）＋`withText`（與台詞一起開始）；
         咆哮（原本那一拍的音）在 0 秒、機槍在 3.208 秒。逐句的時間表在 mainScript 的 `vidAt`。 */
      '002_saintassult': { video:'resources/illustration/video/002_saintassult_v1.mp4', under:true, hold:true, withText:true,
                           cue:[{ at:0, se:'se_saintroar' }, { at:77/24, se:'se_lunaMG' }] },
      '004_renna_intro': { video:'resources/illustration/video/004_renna_intro_v2.mp4', withText:true },   // ver -2962（Ray）：自報名號那句跟動畫一起播；ver -2963（Ray）：v1 → v2（silent7_cut，TO_CODE 第三十支）
      '008_rennaholdanya': { video:'resources/illustration/video/008_rennaholdanya_v1.mp4', withText:true },   // ver -3010（Ray）：「交給我們吧。死者的歸途……」跟動畫一起播
      /* ver -2184（動畫 10-14 交件）。35／044 首尾構圖可接 ⇒ 循環（044 那一拍之後還有台詞與轉泛黃，插圖要撐到淡出）。 */
      '001_nouvelle_fell': { video:'resources/illustration/video/001_nouvelle_fell_v1.mp4' },   // ver -3026（Ray）：「001_nouvelle_fell_plopL_cut 換上」；首尾≒原圖（TO_CODE 第三十五支）
      '003_lunaria_armed': { video:'resources/illustration/video/003_lunaria_armed_v3.mp4', loop:true },   // ver -2976（Ray）：「露娜登場做成 LOOP」；ver -2986：v1 → v2 無縫循環版；ver -3026（Ray：「太快」重剪 16fps）：v2 → v3（TO_CODE 第三十六支）
      '005_cecilieintro': { video:'resources/illustration/video/005_cecilieintro_v3.mp4' },   // ver -2617：v1 → v2（Ray 重剪，24fps）；ver -3034：v2 → v3（005_cecilieintro_toB7_cut，TO_CODE 第三十九支）
      '35_bellinda': { video:'resources/illustration/video/35_bellinda_v1.mp4', loop:true },
      '044_cecilietorsten': { video:'resources/illustration/video/044_cecilietorsten_v1.mp4', loop:true },
      '041_cecilienemo': { video:'resources/illustration/video/041_cecilienemo_v1.mp4', hold:true, withText:true },   // ver -2271 薇拉馮德夜襲：不循環、由下往上平移；ver -2273（Ray）：不自動消失（停最後一格）、對話框一出來就開播
      /* 劇情裡的「Execute 插圖」寫的是明確路徑（script/town.js），鑰匙就是那串路徑；影片與 CI 共用處決 v2。 */
      /* ver -2617（動畫 10-18 交件，`TO_CODE.md` 第二十三／二十五／二十八／二十九支）。013／30 第一格≠原圖，引擎黑幕下先擺第一格；
         ver -2620 起不循環的一律「播完停最後一格、點掉才推進」（story.cgAnimGate），014 不必另寫。
         `hold:true` 現在的意思是「點擊也不撤，撐到腳本自己 cg:null」（041 那種對白跟著動畫跑的）。 */
      '013_corvin_intro': { video:'resources/illustration/video/013_corvin_intro_v1.mp4' },
      '014-nouvelleeat': { video:'resources/illustration/video/014-nouvelleeat_v1.mp4' },
      '28_tordefeat': { video:'resources/illustration/video/28_tordefeat_v1.mp4' },
      '30_torstandup': { video:'resources/illustration/video/30_torstandup_v1.mp4' },
      'resources/ci/ci_torsten_execute.png': { video:'resources/ci/video/ci_torsten_execute_v2.mp4' },
    },
    cutinFit: { ci_sorana_supply:0.78,
                ci_sorana_roar_renna:0.62, ci_sorana_roar_anya:0.62, ci_sorana_roar_nouvelle:0.62 },
    /* ══ CI 的進場樣式（ver -2170，Ray：「賽西莉聖徒化 左下跳入回彈」）══ 鑰匙＝靜態圖的鍵，值＝ #cutin 上的 class
       （style.css：`br`＝從左下衝進來、過頭再拉回煞住，同 BR）。沒寫＝一般進場。呼叫端傳 opts.cls 時以呼叫端為準。
       saint.playCutin 讀（鐵律 1）。 */
    cutinEnter: { cutin_cecilie_saint:'br' },
    /* ══ CI 的長度（ver -2030，Ray：「諾的 SI CI 改成 2 秒看看」）══ 鑰匙＝靜態圖的鍵，值＝毫秒；
       沒寫＝1.5 秒。推入／停留／撤出的比例照 1.5 秒那一版放大（style.css 的 --ci-dur）。
       ⚠ 與 `cutinAnim` 的播放速度無關：動檔照自己的速度播，CI 時間到就撤。 */
    cutinDur: { cutin_exc_torsten:2440, cutin_mb_torsten:1750,   /* ver -2184：片長＝CI 長（處決 v2 39 格、MB v2 28 格，16fps） */
                cutin_nouvelle_saint:2000, ci_sorana_predator:1125, ci_anya_ni:2875,   // ver -2078：NI 換 v2（1.875 秒）＋Ray「安雅再延 1 秒」（播完停最後一格 1 秒）   // 安雅惡夢化 ver -2036（Ray：「動畫是 NI，DB 另外做」）
                ci_anya_obe:2000, cutin_obe_nouvelle:2000,
                cutin_cecilie_saint:2000,   /* ver -2170：v3 片長（v2 去掉開頭 6 格靜止＝48 格 24fps）；-2169 v2 是 2250、v1 是 3125 */ cutin_cecilie_obe:2000,
                ci_sorana_obe:1625,
                cutin_nouvelle_guard:2000, ci_sorana_supply:1917,   /* ver -2137：v2 片長（v1 是 1500） */
                ci_anya_dreambreaker:2813, ci_anya_lucid:1375,   /* ver -2096：清醒夢換 Ray 剪的 v3（片長 1.375 秒） */ cutin_return_nouvelle:2000,   // ver -2078：片長＝CI 長
                ci_sorana_roar_renna:2000, ci_sorana_roar_anya:2000, ci_sorana_roar_nouvelle:2000,
                cutin_nireload:2500,   // ver -2168：Ray「播 2.5 秒就要完成淡出」（撤出淡出吃在最後 0.25 秒內）；-2137 v4 是 2000
                cutin_nemo_brt:1833, cutin_nemo14_brt:1375,   // 尼莫的 BR（BRT 對射用）＝A.L. 剪 nemocross_hw_oneshot_cut_2（44 格，尾巴加髮飄衣飄）；14 歲＝n14_br_v1_cut（33 格），都是 24fps＝片長
                cutin_dual_torsten:1959,   // ver -2167：BR v7 片長（47 格 24fps；v5 是 1000）
                cutin_cecilie_guard:1000, cutin_cecilie_return:1750,   /* ver -3036：生命歸還 v2＝原片＋尾格循環（42 格 24fps＝1.75 秒）；v1 是 1042 */   // ver -2103：賽西莉即死防禦／生命歸還（片長＝CI 長）
                ci_misha_ni:4063 },   // ver -2617：米夏 NI v2（65 格 16fps＝片長，照 -2040「撤出時還在播」；同 cutinAnim 那一列）
    /* BR（彈雨傾洩）的進場（ver -2091，Ray：「發動瞬間快速淡入蓋一層 70% 不透明度的黑遮罩當背景，再移入 CI」）：
       `alpha`＝黑遮罩不透明度、`ms`＝淡入多久（淡完才開始滑入 CI）。weapon.activateDual 傳給 playCutin 的 opts.dim。 */
    /* ══ BRT（bullet rain tsubazeri，12-22 A.L.）：對手也會放 BR 的相殺對射 ══ 玩家的 BR CI 播完 → 對手的 BR CI → 對射。
       對射中雙方不扣血；BR 點存在超過 stealMs 就被對手奪走、玩家吃 stealDmg；一個都沒被奪、全部點完 ⇒ 最後一發爆擊，傷害＝這一窗每一發加總 × critMul。
       哪一隻會用＝敵人卡上的 `brt:{ cutin, voice }`（同名欄位可逐隻覆寫這裡的數字）；對射動作＝牠自己 A 片的 duel 那一段。之後尼莫二番戰、璐娜、貝琳妲都用這一套。
       ⚠ stealDmg／critMul／max 是暫定值。max＝同時最多幾個點（限時 0.5 秒，照一般 BR 的四個同時出，手機點不完）。 */
    brt: { stealMs:500, stealDmg:5, critMul:1.5, max:1, nextMs:60, clashGap:90,
           clash:['se_brt_clash1','se_brt_clash2','se_brt_clash3','se_brt_clash4'] },
    brDim: { alpha:0.7, ms:120 },   // ver -2088：托爾斯滕彈雨傾洩（Ray：「拉到 1 秒就好」；16 格 16fps＝片長）   // ver -2079：安雅夢魘再臨（Ray 剪 nr_blue77_cut，32 格 2 秒）   // ver -2076：即死防禦／補給影片（片長＝CI 長，撤出時還在播；同 cutinAnim 那兩列）   // 索拉娜飛刀耗盡 ver -2051（26 格 16fps，撤出時還在播；同 cutinAnim 的 ms，兩處互指）
    /* ⚠ ver -2040（Ray：「秒數控制在每一個在撤出時都還在播放狀態，不要停」）：索拉娜共鬥／賽西莉聖徒化／賽西莉 OBE
       的 CI 長度＝那段動檔的實際長度（格數 ÷ 16fps）—— 最後一格剛出現就撤，不會停格。
       改動檔的格數就要一起改這裡（同一個數字的兩處，兩邊互指：cutinAnim 的 ms）。 */   // 兩張 OBE ver -2038（Ray：「兩個都改 2 秒」）；結局全畫面 CI（playSaintCutin）也讀這張表   // 索拉娜共鬥 ver -2032（Ray：「2 秒可以」；_v7 動檔剛好 2 秒）
    /* ══ cut-in 動檔（ver -2021，美術交接 §十八：索拉娜共鬥）══ 鑰匙＝靜態圖的鍵（`cutin:` 那一格）；
       有這一列的那張 CI 播時逐格換圖（saint.playCutin），推入推出照舊是 CSS 那一套。
       有寫 `fps` ＝照那個速度播、播完停在最後一格到 cut-in 撤下（ver -2027）；沒寫 ＝ `frames` 格平均分在 `ms` 裡播完。
       `ms` ＝ 動檔**播完要多久**（只管播放速度）。⚠ **CI 的長度另外看 `cutinDur`**（預設 1.5 秒；ver -2029，Ray：「不管有沒有播完」）——
       動檔比 CI 長就在撤下那一刻被截掉。不循環、停在最後一格。
       ⚠ ver -2022（Ray：「取 48 格的前 16 格，1.5 秒播完」）：v1 是整段 49 格隔格抽 24 格，
         片子本身是持續晃動，播一輪看起來還是在 loop；改成只取原檔開頭那一下（ver -2023 再改 14 格，≈9.3fps）。
       ⚠ ver -2025（Ray：「索的共鬥新 CI 接上」）：換成美術重交的 24 格（4 秒原片切 #40~63，只彈一下）。
         美術交在舊資料夾名 `ci_sorana_predator/`，搬成 `_v3/` —— 那個名字手機快取裡還是 v1 的晃動版。
       ⚠ 格還沒全部解碼好就退回靜態圖（第 0 格≈靜態圖），不會等它。
       ⚠ 檔名 `frame_NN` 每一組都一樣 —— 同名覆蓋時 `ASSET_VER` 分不出是哪一組，
         **重交動檔請換資料夾名**，不要就地覆蓋。 */
    /* ══ ver -2057（動畫交件，Ray：「動畫都歸你管，程式負責接」）：CI 動檔**全部改成影片**
       （`resources/ci/video/<鍵>_v1.mp4`，H.264 480×720 16fps、無音軌、faststart，8 支 8.7 MB）。
       `{ video:'…' }` ＝ saint.playCiAnim 走 `<video>`：進圖／開戰排在預熱佇列最後把整支抓成 blob
       （不預先建 `<video>` 放著：閒置太久的預載影片會被瀏覽器收掉解碼器、之後播不動），開演才建元素播它；
       第一格出來前照舊顯示靜態圖、CI 撤下就停播並釋放元素（blob 等切地圖才放）。影片只留當前那一格（硬體解碼），
       **不吃逐格解碼的記憶體** ⇒ 畫質回到 480／16fps。序列格式（dir／frames）照舊支援。
       ⚠ 片長＝ cutinDur（撤出時還在播），改片子就一起改那一格。 */
    /* ══ ver -2055（Ray：「全部套 C 規格」）：所有 CI 動檔改成 **12 格／秒、360×540**（`_c12` 資料夾，由 16 格 480×720 的原片平均抽格＋縮圖；
       比較頁實測一位搭檔解碼後的記憶體約 87 MB → 36 MB）。長度不變（cutinDur 照舊），撤出時照舊還在播。
       ⚠ 新交的動檔照這個規格做（或交 16 格原片，由程式端抽格縮圖）。 */
    cutinAnim: { ci_sorana_predator:{ video:'resources/ci/video/ci_sorana_predator_v1.mp4' },   // ver -2040：Ray 的剪輯版（v7 剪 18 格，1.125 秒＝ cutinDur）
                 /* ver -2184：托爾斯坦處決 v2（新底圖＋迦尼米德大槍）、MB v2（單管、爆風吹髮）。 */
                 cutin_exc_torsten:{ video:'resources/ci/video/ci_torsten_execute_v2.mp4' },
                 cutin_mb_torsten:{ video:'resources/ci/video/ci_torsten_mb_v2.mp4' },
                 /* ver -2028：56 格平均分到 3.5 秒＝16fps。⚠ CI 長 2 秒（cutinDur，ver -2030），播到第 32 格左右就撤。 */
                 cutin_nouvelle_saint:{ video:'resources/ci/video/cutin_nouvelle_saint_v1.mp4' },
                 /* ver -2041：安雅惡夢化（NI）改用 Ray 剪的 ni3 版（ci_anya_dreambreaker0_ni3_s77_cut，45 格 2.8125 秒＝ cutinDur，撤出時還在播）。
                    -2034～-2036 那段（ci_anya_dreambreaker_v1 去頭去尾）已由這一版取代、資料夾已回收。DB（夢境粉碎）的動檔另外做。 */
                 /* ver -2617：米夏 NI 發動（動畫 10-16 交件 v2，`resources/ci/layers/misha_ni/TO_CODE.md`）；片長＝cutinDur 那一格（兩處互指）。 */
                 ci_misha_ni:{ video:'resources/ci/video/ci_misha_ni_v2.mp4' },
                 ci_anya_ni:{ video:'resources/ci/video/ci_anya_ni_v2.mp4' },   // ver -2078：新 NI（Ray 剪 anya_ni_s7_cut）；舊 v1 改做夢境粉碎
                 /* ver -2037（Ray：「兩個 obe 都可以交件」）：OBE 崩潰兩張，各 64 格 16fps＝4 秒。
                    安雅熔斷走 playCutin、諾薇兒 OBE 走結局全畫面 playSaintCutin，兩張 CI 都 2 秒（cutinDur，ver -2038），播到第 32 格左右。
                    ⚠ 諾薇兒的動檔是 2:3（靜態圖 4:5 左右各裁 94px），結局 CI 是 cover 滿版，看不出差。 */
                 ci_anya_obe:{ video:'resources/ci/video/ci_anya_obe_v1.mp4' },
                 cutin_obe_nouvelle:{ video:'resources/ci/video/cutin_obe_nouvelle_v1.mp4' },
                 /* ver -2040：Ray 的剪輯版（v1 剪 50 格，3.125 秒＝ cutinDur）；-2039 的「去頭 2 秒去尾 1 秒」已由這一版取代。 */
                 cutin_cecilie_saint:{ video:'resources/ci/video/cutin_cecilie_saint_v3.mp4' },   // ver -2170：v2 去掉開頭 6 格幾乎不動的格（Ray：「切入同時就在播」—— 那 0.25 秒正好等於左下切入的長度，看起來像切完才播）；-2169：Ray 剪的 cutin_cecilie_saint_cam_full_cut（2.25 秒）；v1 還在
                 /* ver -2040：賽西莉 OBE（Ray 剪的 _cut_2，32 格 2 秒＝ cutinDur；結局全畫面 CI）。 */
                 cutin_cecilie_obe:{ video:'resources/ci/video/cutin_cecilie_obe_v1.mp4' },
                 /* ver -2102（Ray：「賽西莉的即死防 CI 用 cec_guard_a2_2bounce_1.3_cut」）：**檔案還在動畫那台**，這台沒有 ——
                    先接鍵；mp4 進庫前預熱抓不到 ⇒ 照舊播靜態圖 `ci_cecilie_deathguard.webp`（warmCutinAnim 的 catch）。
                    ver -2103：動畫交件到了（24 格 24fps＝1.00 秒），cutinDur 已補。 */
                 cutin_cecilie_guard:{ video:'resources/ci/video/cutin_cecilie_guard_v1.mp4' },
                 /* ver -2102（Ray：「cec_return_A3_2bounce_1.3_3s_cut 賽西莉 lifereturn 接上」）：同上，**檔案也還在動畫那台** ——
                    先接鍵，進庫前播靜態圖 `ci_cecilie_lifereturn.webp`；到件後轉成這個檔名＋補 `cutinDur`（檔名寫 3s ⇒ 多半是 3000）。
                    ver -2103：動畫交件到了（25 格 24fps≈1.04 秒，不是 3 秒），cutinDur 補 1042；`returnCutin` 同一張，一起吃到。 */
                 cutin_cecilie_return:{ video:'resources/ci/video/cutin_cecilie_return_v2.mp4' },   // ver -3036（Ray：「cutin_cecilie_return_v1_cut 交件」）：v1 → v2，原片接尾格循環（呼吸／光／乳搖／髮飄），42 格 24fps＝1.75 秒（cutinDur 同步）
                 /* ver -2051（Ray：「sora_obe_A2_cl2_s77_cut 接上索拉娜飛刀用盡」）：26 格 16fps＝1.625 秒＝ cutinDur。 */
                 ci_sorana_obe:{ video:'resources/ci/video/ci_sorana_obe_v1.mp4' },
                 /* ver -2076（動畫 964946af／交接表「待程式接」）：諾薇兒即死防禦（被動，2.0 秒）、索拉娜前線補給（主動，1.5 秒）。
                    主被動技的 CI 名單本來就會預熱（config.partnerCiKeys 掃卡上的 *cutin），登記進這張表就自動接上。 */
                 cutin_nouvelle_guard:{ video:'resources/ci/video/ci_nouvelle_deathguard_v2.mp4' },   // ver -2081：Ray 剪 dg3j_s7_cut（32 格 2 秒，程式端轉 mp4）
                 ci_sorana_supply:{ video:'resources/ci/video/ci_sorana_supply_v2.mp4' },   // ver -2137：動畫 665f2c5b（46 格 24fps＝1.917 秒）；v1 還在
                 /* ver -2078（動畫交接表「待程式接」）：夢境粉碎（＝舊 NI 原片）、明晰之夢、諾薇兒魂之歸所、索拉娜怒吼三支。 */
                 ci_anya_dreambreaker:{ video:'resources/ci/video/ci_anya_dreambreaker_v1.mp4' },
                 ci_anya_lucid:{ video:'resources/ci/video/ci_anya_luciddream_v3.mp4' },   // ver -2096：Ray 剪的 ci_anya_luciddream_v2_cut（22 格 16fps＝1.375 秒，程式端轉 mp4）；v1/v2 還在，回收等 Ray
                 cutin_return_nouvelle:{ video:'resources/ci/video/ci_nouvelle_lifereturn_v1.mp4' },
                 ci_sorana_roar_renna:{ video:'resources/ci/video/ci_sorana_roar_renna_v1.mp4' },
                 ci_sorana_roar_anya:{ video:'resources/ci/video/ci_sorana_roar_anya_v1.mp4' },
                 ci_sorana_roar_nouvelle:{ video:'resources/ci/video/ci_sorana_roar_nouvelle_v1.mp4' },
                 /* ver -2079（Ray：「nr_blue77_cut，安雅被動動畫改這個」）：被動技裡的夢魘再臨（reloadCutin）。
                    Ray 的剪輯（tivot_wan/out/export/nr_blue77_cut，32 格 16fps）由程式端轉成 mp4（H.264 480×720 crf22 faststart）。 */
                 cutin_nireload:{ video:'resources/ci/video/cutin_nireload_v7.mp4' },   // ver -3036（Ray 交 cutin_nireload_v4_burst7_cut_2_cut）：v5 → v7（49 格 16fps＝3.06 秒，cutinDur 照 Ray 的 2.5 秒不動 ⇒ 撤出時還在播）；同時交的 cutin_nireload_v5_cut ＝ v6（48 格 24fps＝2.0 秒）備用 ／   // ver -2168：Ray 剪的 cutin_nireload_v4_burst7_cut（原 95 格 24fps，只壓前 66 格＝2.75 秒，比 cutinDur 多一點、撤出時還在動）；-2137：動畫 665f2c5b（Ray 剪 nr_A_body_5s_cut，48 格 24fps＝2 秒）；v1～v3 還在   // ver -2097：夢中夢換 Ray 剪的 ni_reload_auto24_cut（22 格 24fps＝0.917 秒，程式端轉 mp4）；v1/v2 還在
                 /* ver -2088（動畫交件，Ray 放行）：本篇破防 CI。VACE 釘關鍵格（Plan A）＋Ray 手剪，16 格 1 秒；靜態圖照舊當底。 */
                 cutin_nemo_brt:{ video:'resources/ci/video/cutin_nemo_brt_v2.mp4' },   // 敵方尼莫的 BR
                 cutin_nemo14_brt:{ video:'resources/ci/video/cutin_nemo14_brt_v1.mp4' },   // 14 歲尼莫的 BR
                 cutin_dual_torsten:{ video:'resources/ci/video/cutin_dual_torsten_v7.mp4' } },   // ver -2167：BR v7（5 秒原片重剪、鎖下半臉、虹膜修正，1.959 秒）；-2098：BR v5（火星改金色線狀火花、往右上飄；人物同 v4）；-2094 v4（v3 眼睛抖已固定；v2 虹膜糊已修；23 格 24fps＝0.96 秒，cutinDur 仍 1000）

    voiceChain: {
      eq:   [ ['highpass', 130, 0.707,  0],
              ['lowshelf', 500, 0.707, -5],
              ['peaking', 3000, 1.00,  +4] ],
      comp: { threshold:-26, knee:14, ratio:4, attack:0.005, release:0.12 },
    },

    /* ══════════════════════════════════════════════════════════════════
       全域響度：**每一支拉平到同一個目標，三層之間再給一組比例**
       （ver -441 重訂，Ray：「全域音效 bgm 語音響度拉平，語音 100%、
         音效 90%、音樂 80%」）。
       ──────────────────────────────────────────────────────────────────
       量測法沒變：BS.1770 K 加權 + 閘控積分響度（近似 LUFS），不是 RMS
       （RMS 低估人聲、高估低頻，那正是舊表把槍聲調得比語音還大的原因）。
       ⚠ 量兩次：**耳機**（原始）與**手機**（600 Hz 三階高通的小喇叭模型），
         反推用的是**兩者的平均** —— 只對其中一邊會把另一邊的平衡打壞（§6.6）。
       ⚠ 語音要**過完 voiceChain 之後**才量：它真正播出去是走那條鏈。
         動 voiceChain 就要把 vo 那幾支重算。

       ver -243 那套「VO −18／SE −22／BGM −28」的**分級已經取消** ——
       現在是一個目標 `targetLufs` 把 62 支全部拉平，層與層的關係
       只由 `layer` 這三個數字決定（改比例只改這三個，不必重算 60 幾支）。

       ⚠⚠ 分層基準**不乘進逐支的增益**：它在匯流那一節乘一次
         （audio.js 的 `_layerBase`，由 main.js 推進來）—— 一個量一個計算點。
       ⚠ 逐支的公式：gain = 10^((targetLufs − 平均LUFS)/20) ÷ masterVolume。
         除 master 是因為 SFX 匯流會再乘一次；**BGM 現在也吃 master**
         （audio.js 的 `bgmTargetVol`，ver -397 起），所以兩層同一條式子。
       ⚠ `peakCeilDb`：增益推到峰值超過這條線就**夾住**（表上標 CAP）。
         匯流的 limiter 門檻是 −6 dB／ratio 12，再往上推也只是被壓扁，
         不會更大聲，只會多一份失真。被夾住的那幾支（實測 8 支，多半是
         母帶動態很大的環境音）會低於目標，那是母帶的極限不是算錯。
       ⚠ 重量／新增音檔一律跑 `tools/audio_scan.html`：它現場列目錄、
         逐支量完直接印建議值，**不要憑感覺填**。 */
    loudness: {
      targetLufs: -20,       // 拉平的共同目標
      peakCeilDb: 2,         // 增益後的峰值上限（dBFS）
      /* ver -847（Ray：「語音全部被音樂壓住聽不見，調整響度讓語音清晰」「連開槍的
         音效都聽不見」）：bgm 由 -441 的 0.80 再壓一階到 **0.70** —— 音樂墊底，
         槍聲與語音才浮得出來。⚠ 飛行頁的 LAYER_BASE 是同一組數字的第二份
         （非 module 頁面），改一邊要改另一邊。
         ══⚠⚠ **ver -1058（Ray：「全域的語音都太小聲了，我捏著嗓子配的音給點面子」）**══
         vo **1.00 → 1.40**（＋2.9 dB）。
         ══⚠⚠⚠ **ver -1059（Ray：「最大的問題不是音效，是音樂太大聲」）**══
         **bgm 0.70 → 0.45**（−3.9 dB）—— 這一版真正的病灶。
         ══⚠⚠ **ver -1063（Ray：「音樂還是太大聲，iPhone 是有自動增益嗎？」）**══
         再壓一階：**bgm 0.45 → 0.32**（又 −2.9 dB，對 -1058 之前總共 −6.8 dB），
         語音時的閃避也更深（`voiceDuck.level` 0.35 → **0.25**）。
         ⚠ **iOS 沒有會影響網頁音訊的自動增益**（系統的「響度均衡」只作用在音樂 App）。
           手機上音樂顯得大是**喇叭的頻率響應**造成的（§6.6 的老問題）：
           600 Hz 以下幾乎不發聲，而語音的能量集中在被削掉的那一段、
           音樂的中高頻卻原樣送出來 —— 於是同一組數字在耳機上對、在手機上偏。
           真正的解法是逐支重量（`tools/audio_probe.html` 的手機喇叭模型），
           那要整批跑；在那之前先用層級把音樂壓下去。
         ══⚠⚠⚠ **ver -1066（Ray：「那就把語音跟音效的響度全部調高」）**══
         vo 1.40 → **1.85**（＋2.4 dB）、se 0.90 → **1.20**（＋2.5 dB）；bgm 維持 0.32。
         ⚠⚠ **這已經是靠 limiter 在推響度，不是靠峰值**：語音的 gain 本來就夾在
           `peakCeilDb`（+2 dBFS），乘完 master 之後 -1058 算出來約 −1.3 dBFS ——
           再 ×1.85 是 +1.1 dBFS，**超過滿刻度**。匯流的 limiter（門檻 −6 dB／
           ratio 12）會把超出的部分壓掉，所以輸出峰值幾乎不動、**RMS（聽感的大小）
           明顯上去**，代價是動態變小（大聲與小聲的差距被壓平）。
         ⚠⚠ **再往上就會開始聽得出失真**（壓縮比拉到那個程度會把子音削鈍）。
           要繼續大聲得走另一條路：提高 `targetLufs` 並**逐支重量**
           （`tools/audio_probe.html` 的耳機＋手機喇叭兩次量測），
           那才是把每一支的母帶餘裕真正用出來。
         ⚠ 飛行頁不受影響：那一頁的 `fileVol` 夾在 1（HTMLAudio 的上限），
           它的音效本來就早已滿刻度。
         ⚠ se 跟著**還原回 0.90**：-1058 我把它降到 0.80 是為了「讓出空間」給語音，
           但 Ray 說音效不是問題 —— 壓錯了層等於平白讓槍聲變小。
           要讓語音浮出來，動的應該是**音樂**（它是唯一從頭到尾都在響的那一層）。
         ⚠ 這一層是**相對比例**，不是絕對音量：逐支的 `fileGain` 已經把每一支拉到
           `targetLufs`，這裡只決定「語音比音效大多少」。
         ⚠⚠ **峰值幾乎不會變**：語音的 gain 本來就夾在 `peakCeilDb`（+2 dBFS），
           ×0.49 的 master 之後約 −6 dBFS，再 ×1.4 是 −3.3 dBFS ——
           剛好落在匯流 limiter 的門檻（−6 dB／ratio 12）上，被輕壓成 ≈−5.8。
           所以**變大的是響度（RMS）不是峰值**，不會削波。
         ⚠ 還嫌不夠的話要動的是 `targetLufs`（−20 往上），但那等於**全部的
           `fileGain` 都要重量**（每一支都是依它反推的）—— 不要只調其中幾支。
         ══⚠⚠ **ver -1291（Ray：「BGM 都太小聲，提高音量 10」）**══
         **bgm 0.32 → 0.42**（＋10 個百分點＝＋2.4 dB）。⚠ 這是把 -1063 那一階
         （0.45→0.32）退回去一半 —— 當時是為了讓語音浮出來而壓的，vo 隨後在 -1066
         已經自己抬到 1.85，所以音樂不必再墊那麼低。
         ⚠ vo／se 一個字不動：Ray 說的是 BGM 太小聲，動別的層等於改變它們之間的比例。
         ══⚠⚠⚠ **ver -2018：上面那一整串（-1058～-1291）都是在補一個看錯的病，全部歸位**══
         Ray：「音樂變太小聲了，應該是之前一直校正響度的影響現在才出來，現在把全域響度拉平，
         以 vo 為 1，se 跟 bgm 都 0.95」。
         真正的病是 **iPhone 的 HTMLAudio `volume` 沒有作用**（-2015～-2017 修掉）：手機上 BGM
         一直是全音量，所以語音怎麼調都被蓋過 —— 上面寫的「喇叭的頻率響應」是誤判，
         vo 推到 1.85、bgm 壓到 0.32／0.42 都是在拿層級去補那個洞。洞補好之後那些補償就變成
         「音樂太小聲」。⇒ 三層回到幾乎齊平，`fileGain` 已經把每一支拉到同一個 `targetLufs`。
         ⚠ 飛行頁 `LAYER_BASE` 是同一組數字（兩邊互指，改一邊要改另一邊）。 */
      layer: { vo:1.00, se:0.95, bgm:0.95 },
      /* 語音時 BGM 自動閃避（ver -847）：語音開播把 BGM 壓到 level 倍、結束淡回。
         audio.js 的 setVoiceDuck 吃這一組（main 開機推入）。 */
      voiceDuck: { level:0.25, attackMs:120, releaseMs:350 },   // ver -1063：閃避更深
    },

    /* 哪幾個 ASSETS 鍵是**語音**（走 voiceChain）。⚠ 這是**歸屬**不是增益 ——
       ver -441 之前這件事是靠「在不在 partnerSeGain 那張表裡」判的，
       增益一搬家那個判斷就會憑空消失。 */
    voiceKeys: ['se_luna_dual','se_luna_exc','se_luna_obe','voice_saint_luna',
                'vo_life_return','vo_death_guard','vo_supply_refill','vo_hc_rounds',
                'vo_dual_torsten',
                /* ver -711 這一批全是語音（走 voiceChain）。 */
                'vo_dual_torsten2','vo_torsten_mb','vo_torsten_exc',
                'vo_nou_saint','vo_nou_obe','vo_nou_guard','vo_nou_return',
                'vo_cec_saint','vo_cec_obe','vo_cec_guard','vo_cec_return',   // ver -1919：賽西莉
                'vo_nemo_play','vo_nemo_slow1','vo_nemo_slow2','vo_nemo_feint','vo_nemo_bulletrain','vo_nemo_win',   // ver -1920：尼莫
                'vo_misha_guard1','vo_misha_guard2','vo_misha_ni','vo_misha_attack',   // ver -1964：米夏
                'vo_misha_attack2','vo_misha_attack3','vo_misha_attack4','vo_misha_attack5','vo_misha_attack6','vo_misha_attack7','vo_misha_damage1','vo_misha_damage2','vo_misha_damage3','vo_misha_damage4','vo_misha_finish','vo_misha_guard3','vo_misha_guard4','vo_misha_guard5','vo_misha_hp20','vo_misha_hp50',   // ver -1967：米夏第二批
                'vo_anya_ni','vo_anya_burst','vo_anya_burst2','vo_anya_melt',
                'vo_anya_lucid',
                /* ver -818：索菈娜語音（共鬥/供給/共鬥結束）。 */
                'vo_sorana_pack','vo_sorana_pack2','vo_sorana_supply1','vo_sorana_supply2',
                'vo_sorana_obe1','vo_sorana_obe2','vo_sorana_roar','vo_sorana_roar2',
                /* ver -1033 補登記：**歸屬**的漏網之魚。這幾支目前都由呼叫端直接
                   `SFX.playVoice`（partner 的失誤語音、inspector 的升級語音），
                   所以現在聽起來是對的 —— 但這張表是「誰是語音」的唯一真相，
                   漏著就等於下一條改走通用 `SFX.play` 的路徑會把它當音效播。
                   ⚠ -1015 那六支失誤語音當初就漏了。 */
                'vo_nouvellemiss1','vo_nouvellemiss2','vo_nouvellemiss3',
                'vo_sorana_miss1','vo_sorana_miss2','vo_sorana_miss3','vo_sorana_miss4',
                'vo_cecilie_miss1','vo_cecilie_miss2','vo_cecilie_miss3','vo_cecilie_miss4','vo_cecilie_miss5',   // ver -2961：賽西莉失誤語音
                'vo_anya_miss_itai5','vo_anya_miss_machigai2','vo_anya_miss_miss4','vo_anya_miss_yudan1','vo_anya_miss_aseri3',   // 12-03：安雅失誤語音
                'vo_nouvelle_lvup','vo_anya_lvup','vo_sorana_lvup',
                'vo_cecilie_cheer1','vo_cecilie_cheer2','vo_cecilie_cheer3','vo_cecilie_cheer4','vo_cecilie_cheer5','vo_cecilie_cheer6','vo_nouvelle_cheer1','vo_nouvelle_cheer2','vo_nouvelle_cheer3','vo_nouvelle_cheer4','vo_nouvelle_cheer5','vo_nouvelle_cheer6','vo_sorana_cheer1','vo_sorana_cheer1b','vo_sorana_cheer2','vo_sorana_cheer3','vo_sorana_cheer4','vo_sorana_cheer5','vo_sorana_cheer6','vo_anya_cheer2','vo_anya_cheer2b','vo_anya_cheer3','vo_anya_cheer4','vo_anya_cheer4b','vo_anya_cheer5','vo_anya_cheer6','vo_anya_cheer6b',
                'vo_anya_cheerB2','vo_anya_cheerB2b','vo_anya_cheerB3','vo_anya_cheerB4','vo_anya_cheerB4b','vo_anya_cheerB5','vo_anya_cheerB6','vo_anya_cheerB6b','vo_cecilie_cheerB1','vo_cecilie_cheerB2','vo_cecilie_cheerB3','vo_cecilie_cheerB4','vo_cecilie_cheerB5','vo_cecilie_cheerB6','vo_nouvelle_cheerB1','vo_nouvelle_cheerB2','vo_nouvelle_cheerB3','vo_nouvelle_cheerB4','vo_nouvelle_cheerB5','vo_nouvelle_cheerB6','vo_sorana_cheerB1','vo_sorana_cheerB2','vo_sorana_cheerB3','vo_sorana_cheerB4','vo_sorana_cheerB5','vo_sorana_cheerB6'],   // 讚聲（ver -3055）

    /* ══ 逐支增益：鑰匙是**檔名**（去副檔名、轉小寫）══════════════════
       ⚠⚠ 鑰匙用檔名不用 ASSETS 鍵（ver -441）：**一支音檔只有一個響度**，
         而同一支檔案在專案裡有好幾種叫法（`sfx_saint` 與 `se_saint_install`
         是同一支；劇情層的 `SE_FILES` 根本沒有 ASSETS 鍵 —— 那正是
         `se_steps`／`se_Fall` 一直以 gain 1 播出、比別人小 12 dB 的原因）。
       ⚠ 沒列在這裡的檔案 ＝ 1（等於沒量過）。加音檔請跑 audio_scan 補一列。
       實測日期 ver -441；`CAP` 標記見上面 `peakCeilDb` 的說明。 */
    fileGain: {
      se_onewing_drain2:0.85,   // 2 號，全段 −13.0 LUFS、響的那段比 4 號小約 2dB；連續響的底聲壓低一點，槍聲蓋得過（12-31）
      /* ── 語音（過 voiceChain 後量）── */
      /* ══ ver -711 交件那一批 ══════════════════════════════════════════
         ⚠⚠ **語音要過完 `voiceChain` 之後才量**（§6.6）—— `tools/audio_scan.html`
           量的是**原始波形**，對語音會系統性低估約 5 dB（實測：它給
           `vo_torsten_dualcrush` 的建議是 1.34，而那一支 -479 過鏈量出來是 2.482）。
           所以這一批是另外量的：過 eq＋comp 之後，再取「耳機／手機（600Hz 三階高通）」
           兩次的平均，並以**已校準的 `vo_torsten_dualcrush`（2.482）當錨**換算 ——
           那一支重量回來是 2.48，方法自洽。
         ⚠ `vo_torsten_dualcrush` 本身不在這一批（它 -479 就有一列，見下）。 */
      vo_torsten_dualcrush2:2.83,
      vo_torsten_mb:3.53,            vo_torsten_execute:2.63,
      vo_nouvelle_saintinstall:0.581,   // ver -3029：換成付費期重生版 Aki_B（Ray：「用aki的Ｂ吧」），同 -3027 換算重量（新檔母帶大聲約 5 dB）
      /* ver -745：OBE 語音更新（Ray 交新檔，1.2 秒 —— 舊 10.6 秒那支的懸案結案）。
         錨換算（vo_nouvelle_saintinstall 2.43 ÷ 本機量 1.724 ＝鏈補償 1.41）。 */
      vo_nouvelle_obe:2.04,
      vo_nouvelle_deathguard:1.158,  vo_nouvelle_lifereturn:1.366,  // ver -3027：試玩重生（ElevenLabs 付費帳號）重量 —— 以舊檔增益為錨、同一套 K 加權閘控響度換算（播出音量不變）
      /* ver -1919：賽西莉四支。audio_scan 的建議值（原始波形）× 諾薇兒那四支的平均鏈補償 1.33
         （她的四支 config÷scan＝0.99／1.87／1.14／1.33）—— 同是女聲、同一條 voiceChain，近似可用；峰值都留在 −1 dBFS 以下。 */
      /* ver -1920：尼莫六支。audio_scan 建議值 × 主角三支（dualcrush／mb／execute）的平均鏈補償 1.72，
         再夾峰值 ≤ +2 dBFS（bulletrain／feint／play 被夾）。 */
      vo_nemo_play:4.22, vo_nemo_slow1:4.39, vo_nemo_slow2:4.39, vo_nemo_feint:2.09, vo_nemo_bulletrain:2.34, vo_nemo_win:4.28,
      /* ver -1964：米夏四支。對齊尼莫（vo_nemo_play 4.22 ＠ −26.7 LUFS ⇒ 播出約 −14.2）換算；
         guard2 被峰值上限夾住。⚠ 鄰居對照量的，要精修就跑 audio_scan。 */
      vo_misha_guard1:3.35, vo_misha_guard2:2.83, vo_misha_ni:2.88, vo_misha_attack:2.22,
      /* ver -1967：米夏第二批十六支，同一套換算（damage3／attack3／hp20 原檔很小聲，增益偏高是那樣來的）。 */
      vo_misha_attack2:6.18, vo_misha_attack3:9.59, vo_misha_attack4:3.53, vo_misha_attack5:3.39, vo_misha_attack6:3.62, vo_misha_attack7:3.62, vo_misha_damage1:4.30, vo_misha_damage2:3.63, vo_misha_damage3:11.34, vo_misha_damage4:5.38, vo_misha_finish:4.68, vo_misha_guard3:3.84, vo_misha_guard4:4.63, vo_misha_guard5:4.04, vo_misha_hp20:8.98, vo_misha_hp50:6.22,
      vo_cecilie_saintinstall:2.42, vo_cecilie_obe:4.10, vo_cecilie_deathguard:3.30, vo_cecilie_lifereturn:2.39,
      vo_anya_taken1:1.41, vo_sorana_taken:1.25,   // 墓穴突襲被帶走（ElevenLabs 12-07，−16.6／−15.7 LUFS）
      vo_anya_nightmareinstall:4.14, vo_anya_obe:0.653,   // obe ver -3028：換成付費期重生版 cut3「これ以上！！」（未過 RVC），同 -3027 換算重量
      vo_anya_dreambreaker1:5.15,    vo_anya_dreambreaker2:2.63,
      /* ver -881：Ray 重錄。瀏覽器內 BS.1770＋voiceChain 實測 —— 耳機 −14.88／
         手機 −12.11、平均 −13.50 LUFS（前一版是 −10.08，新錄音安靜 3.4 dB），
         峰值 −1.14 dBFS 未觸頂 ⇒ 0.77 → 1.141。 */
      vo_anya_luciddream:1.141,
      /* ver -894：Ray 重錄，兩支一起量（voiceChain 之後 BS.1770）。
         saintreload  耳機 −15.40／手機 −13.28、平均 −14.34、峰值 −1.28
         nightmarereload 耳機 −12.83／手機 −11.54、平均 −12.19、峰值 −0.62
         兩支都沒觸頂。 */
      vo_nouvelle_saintreload:1.267,   // ver -3027 重生重量（同上換算）
      vo_anya_nightmarereload:1.090,   // ver -3027 重生重量；換算值 1.294 被峰值 +2 dBFS 夾住（比目標小約 1.5 dB）
      /* ver -837 整批新錄音（BS.1770＋voiceChain EQ 實測，耳機/手機平均，峰值夾 +2dB；
         未過壓縮器 —— 同 -818 的方法）。⚠ obe2 是氣音收尾（−28 LUFS），增益 5.22 是對的。 */
      vo_sorana_pack:0.69,  vo_sorana_pack2:0.57,
      vo_sorana_supply1:0.98, vo_sorana_supply2:0.96,
      vo_sorana_obe1:1.17,  vo_sorana_obe2:5.22,
      /* 「發現了」（ver -1089，怪一出現時插播）：**只有飛行頁在播**，
         `flight/index.html` 的 `FILE_GAIN` 有同值的一份（兩邊互指，§6.10）。
         實測 LUFS −18.06／−13.81；search1 的增益被 `peakCeilDb`(+2) 夾在 1.69
         （母帶峰值 −2.54 dB，再推就削頂）。 */
      vo_sorana_search1:1.69, vo_sorana_search2:1.06, vo_sorana_search3:1.89,
      vo_sorana_found1:0.86,  vo_sorana_found2:0.75,   // 「找到了」（實測 LUFS −11.94／−10.82）
      vo_sorana_roar:0.76,  vo_sorana_roar2:0.69,
      /* ══ 點錯的失誤語音與擋下音（ver -1015）══ 依 §6.6 的公式反推：
         gain ＝ 10^((targetLufs − LUFS)/20) ÷ masterVolume，峰值超過 `peakCeilDb` 就夾住。
         實測（WebAudio 閘控積分，未過手機喇叭模型）：
           nouvellemiss1  −17.02／peak −1.36   miss2 −14.14／+0.11   miss3 −16.81／−2.31
         ⚠⚠ **`fileGain` 的鑰匙是「檔名」不是 ASSETS 鍵**（§6.6）—— 第一版把它寫成
           `vo_nouvelle_miss1`（我自己取的鍵名）而檔案叫 `vo_nouvellemiss1`，
           於是那三支查不到增益、以母帶響度播出。ASSETS 鍵現在一律與檔名同名。
           sorana_miss1   −23.78／peak −6.85（CAP）  miss2 −22.02／−7.58  miss3 −21.59／−10.27
           se_windblock   −19.52／peak −0.33（CAP）
         ⚠⚠ **這是第一手估值，不是定稿**：§6.6 要的是「耳機 ＋ 手機喇叭模型兩次量測的
           平均」，而且語音要**過完 voiceChain** 才量 —— 用 tools/audio_scan.html
           跑一次才是權威值。先補上是因為**沒補＝增益 1 ＝以母帶響度播出**
           （`se_steps` 就是這樣「永遠不出來」的）。 */
      /* ⚠⚠⚠ `vo_nouvellemiss1` **ver -1035 退回 -1015 的原始錄音**（Ray：「我聽到的
         就是那個行けまーす」）—— -1032 交進來的那一支**內容是安雅的夢魘裝填**
         （同一句台詞的另一個 take：1.80 秒，而三支 miss 是 1.42／0.88／0.59）。
         程式端沒有接錯：三個鍵各自指向同名的檔案，md5 與音訊指紋都不同 ——
         **是那個檔案本身放錯了**。從回收區的 wav 重轉回來，量測與 -1015 一字不差
         （−17.02／peak −1.36 → 增益 1.45），可以確認轉回的就是原本那一支。
         ⚠ 真的要換新錄音時重交一次，照 §5／§6.6 走：轉 m4a → 重量 → 升 `?v=`。 */
      vo_nouvellemiss1:1.45,  vo_nouvellemiss2:1.04,  vo_nouvellemiss3:1.41,   // ＝ flight/index.html 的 FILE_GAIN（地底穿瀑布，ver -2391；兩邊互指）
      vo_sorana_miss1:2.77,   vo_sorana_miss2:2.58,   vo_sorana_miss3:2.45,   // miss1 CAP
      /* 第四支（ver -1105，Ray：「wahetta.wav 現在被規到 sorana_miss 系列」）——
         本機 BS.1770 實測 −16.44 LUFS／peak −1.78 dB，**錨在 miss3**（同尺 −21.25
         ／表值 2.45）→ 2.45×10^((−21.25+16.44)/20)＝1.41；加上增益後峰值 +1.2 dBFS，
         沒頂到 `peakCeilDb`(+2)。⚠ 它比另外三支響 5 dB，所以增益低很多是對的。 */
      vo_sorana_miss4:1.41,
      /* 賽西莉的失誤語音（ver -2961）—— ffmpeg ebur128 實測，**錨在上面那幾支**（同尺：nouvellemiss1/2、sorana_miss3/4
         的 增益×10^(LUFS/20) 都落在 0.21～0.22，取 0.214）：
         ver -3031（Ray：「都用A」）：換成 ElevenLabs 付費期重生版（Ayaka、Eleven v4），同一把尺重量：
           miss1 −19.9／peak −4.1（CAP）   miss2 −16.9／−1.9   miss3 −20.9／−5.3（CAP）
           miss4 −21.0／−2.8（CAP，比目標小約 2.8 dB）   miss5 −20.2／−4.7（CAP） */
      vo_cecilie_miss1:2.02, vo_cecilie_miss2:1.50, vo_cecilie_miss3:2.32, vo_cecilie_miss4:1.74, vo_cecilie_miss5:2.16,
      /* 安雅失誤語音（12-03）：ebur128，平坦與 600Hz 高通兩次的平均拉到 −20 LUFS ÷ masterVolume；CAP＝峰值夾住 */
      vo_anya_miss_aseri3:3.253,
      vo_anya_miss_itai5:3.822,
      vo_anya_miss_machigai2:2.933,
      vo_anya_miss_miss4:2.850,
      vo_anya_miss_yudan1:5.461,
      se_windblock:1.31,      // CAP（峰值頂到 +2 dBFS）
      /* ══ 升級的 SE 與三支語音（ver -1033）══ 同上式反推，實測（WebAudio 閘控積分）：
           se_lvup        −21.42／peak −6.43
           nouvelle_lvup  −14.40／peak −0.54     anya_lvup −22.33／−11.97
           sorana_lvup    −10.71／peak +0.08  ← 母帶本來就大聲，所以增益 <1
         ⚠ 三支語音的母帶差了 11.6 dB（sorana 對 anya）—— 沒有這一列的話升級語音
           會「有的震耳、有的聽不見」，正是 §6.6 說的「沒補＝以母帶響度播出」。 */
      se_lvup:2.40,
      vo_nouvelle_lvup:1.230,   // ver -3027 重生重量（同上換算）
      /* 讚聲（ver -3055）：ffmpeg ebur128 耳機／手機（600Hz 三階高通）平均拉到 −20 LUFS，÷masterVolume；CAP＝被峰值上限夾住。 */
      vo_cecilie_cheer1:6.023, vo_cecilie_cheer2:5.306, vo_cecilie_cheer3:3.800, vo_cecilie_cheer4:21.868, vo_cecilie_cheer5:5.988, vo_cecilie_cheer6:26.903,
      vo_nouvelle_cheer1:3.671, vo_nouvelle_cheer2:11.676, vo_nouvelle_cheer3:6.307, vo_nouvelle_cheer4:3.650, vo_nouvelle_cheer5:7.582, vo_nouvelle_cheer6:2.660,
      vo_sorana_cheer1:2.511, vo_sorana_cheer1b:2.468, vo_sorana_cheer2:3.844, vo_sorana_cheer3:2.629, vo_sorana_cheer4:2.264, vo_sorana_cheer5:4.002, vo_sorana_cheer6:2.113,
      vo_anya_cheer2:12.440 /*CAP*/, vo_anya_cheer3:13.640, vo_anya_cheer4:12.156 /*CAP*/, vo_anya_cheer5:9.436, vo_anya_cheer6:12.729, vo_anya_cheer2b:10.467, vo_anya_cheer4b:10.170, vo_anya_cheer6b:9.768,
      /* B 版（ver -3060；增益表的鑰匙一律小寫，見 fileGain） */ vo_anya_cheerb2:14.448 /*CAP*/, vo_anya_cheerb2b:11.811, vo_anya_cheerb3:13.101, vo_anya_cheerb4:11.476, vo_anya_cheerb4b:11.215 /*CAP*/, vo_anya_cheerb5:9.712, vo_anya_cheerb6:9.824, vo_anya_cheerb6b:10.406, vo_cecilie_cheerb1:5.752, vo_cecilie_cheerb2:6.163, vo_cecilie_cheerb3:3.197, vo_cecilie_cheerb4:23.567, vo_cecilie_cheerb5:6.023, vo_cecilie_cheerb6:27.215, vo_nouvelle_cheerb1:3.466, vo_nouvelle_cheerb2:11.476, vo_nouvelle_cheerb3:7.325, vo_nouvelle_cheerb4:3.526, vo_nouvelle_cheerb5:6.836, vo_nouvelle_cheerb6:2.933, vo_sorana_cheerb1:2.199, vo_sorana_cheerb2:3.466, vo_sorana_cheerb3:2.850, vo_sorana_cheerb4:2.468, vo_sorana_cheerb5:3.800, vo_sorana_cheerb6:2.357,
       vo_anya_lvup:2.67,  vo_sorana_lvup:0.70,
      vo_luna_dualwield:1.483, vo_luna_execution:1.013, vo_luna_obe:1.163,
      vo_luna_saintinstall:1.345, vo_malzeno_hcrounds:2.647,
      vo_malzeno_supplyrefill:2.261, vo_renee_deathguard:1.563,
      vo_renee_lifereturn:3.712,
      /* ver -479 入表（本篇破防）：語音鏈近似（130Hz 高通）耳機 −18.7／手機 −20.7
         → 平均 −19.7 LUFS → 2.482 */
      vo_torsten_dualcrush:2.482,
      /* ══ Stage8（ver -953）══ `tools/audio_scan.html` 現場量的建議值。
         ⚠ 瑪麗亞這一支原始就有 −13.0 LUFS（比 −20 的目標**大聲**），所以建議值是
           **衰減**（0.91）—— §6.6 那條「語音要過完 voiceChain 再量、掃描會低估 5 dB」
           是針對**會被低估到聽不見**的情形；這一支不在那個風險裡。
         ⚠ 實測那張表本身是混的：33 支語音的「現值÷掃描建議」從 0.69 到 2.62、
           中位數 1.00 —— 多數本來就直接用掃描值，只有 -711 那一批過鏈另量。
           所以這裡不套任何「修正係數」（套了就是憑空發明一個數字）。 */
      se_cooking:1.59, se_openletter:3.70, se_paperfold:3.40 /* ver -2102 audio_scan：平均 −24.4 */, enemy_lowroar:1.15 /* ver -2102 audio_scan：平均 −15.0 */, se_kidlaughter:2.31 /* ver -2104 audio_scan：平均 −21.1 */, se_sneaky:12.44 /* ver -2114 audio_scan：平均 −47.9（想要 50.7，被 peakCeilDb 夾住）CAP */, se_clothes:2.09 /* ver -2117 audio_scan：平均 −20.2 */, se_battlefield:0.84 /* ver -2140 audio_scan：平均 −12.3 */, se_dooropen:2.55,   /* ver -1793 audio_scan：平均 −21.9 */ vo_maria_dishdone:0.91,   // ⚠ se_cooking ver -954 換新檔（39.7→3.73 秒）重量

      /* ── 武器 ── */
      se_weapon_pistol_01:0.607, se_weapon_pistol_02:1.165, se_weapon_pistol_03:1.751,
      se_weapon_mg_squall:0.854, se_weapon_shotgun_blast:0.530,
      se_weapon_sniper_falcon:1.023, se_weapon_guard:1.254, se_weapon_reload:1.143,
      /* se_weapon_heavygun ver -476 換新檔重量：平均（耳機/手機模型）−13.2 LUFS → 0.738 */
      se_weapon_sniper:0.839, se_weapon_heavygun:0.738,
      /* ── 敵人 ── */
      se_enemy_slash:0.602, se_enemy_smack:1.173, se_crash_rocks:1.258, se_enemy_beast02:1.884, se_enemy_bug01:1.379, se_barkwasp_wing:3.94, se_barkwasp_dash:2.03, se_barkwasp_swarm:17.8, se_spider_gas:1.81, se_spider_roar:2.11, se_spider_death:0.93, se_spider_crawl:7.37, se_spider_knock:2.77, se_spider_charge:7.41 /* 12-14 ffmpeg ebur128 耳機／手機平均 −18.95／−20.3／−13.15／−31.15／−22.65／−31.2 LUFS */, se_enemy_beast01:1.530, se_enemy_beast04:1.584, se_enemy_shot:0.854,
      /* 劈落（ver -1957，米夏）：實測 −16.2 LUFS、峰值 0 dBFS —— 照目標要 ×1.57，
         被 `peakCeilDb`（+2 dB）夾在 1.259。⚠ 鄰居對照量的，不是 audio_scan 那一套；要精修就跑一次。 */
      se_bulletguard:1.259, se_brt_clash1:0.72, se_brt_clash2:1.26, se_brt_clash3:0.91, se_brt_clash4:0.97,   // BRT 子彈互擊（11Labs，12-22 A.L. 挑 A1～A4；音量四支拉齊）
      se_sword_swing:1.3, se_sword_flash:0.9, se_sword_block:1.25, se_flesh:1.0,   // 12-17 米夏（ebur128：swing −17.0／block −17.7，峰值 0 dBFS 夾住；flash 太短量不到，照峰值）
      se_slash:0.869,   // 米夏突刺（ver -2000；對齊 se_enemy_slash 換算）
      se_enemy_revolver:0.732, se_enemy_dagger:2.192, se_enemy_centipi:1.272,
      /* ver -899 兩支新音。⚠⚠ **值是「對照鄰居」定的，不是照公式硬算**：
         本機用 numpy 重寫的 BS.1770 量出來，與這張表既有的值換算不回去
         （對 5 支已知的反推，比例從 0.15 到 0.88 都有 —— 那批多半被手調過）。
         所以改成**相對定位**：匕首對齊它自己的舊版（舊 −28.8 → 新 −23.7 LUFS，
         3.959→2.192）、櫻花對齊同級的 se_enemy_slash（0.602）。
         ⚠ 要精確就重跑 `tools/audio_scan.html`（瀏覽器內那一支才是這張表的來源）。 */
      se_enemy_sakura:0.836,
      se_enemy_saintroar:2.910,
      /* ── 聖徒化／搭檔 ── */
      se_saint_install:1.059, vo_saint_maxburst:0.955, vo_lunamg:2.066,   // se_lunaMG → vo_lunaMG（Ray 改名，ver -508）；se_saint_maxburst → vo_saint_maxburst（ver -641）
      /* ── UI ── */
      se_ui_click:4.750, se_ui_kagurabell:2.530, se_crit_hit:1.585, se_ui_pageflip:2.359,
      se_ui_sortie:1.184, se_ginclick:1.106, se_metalclip:1.139,
      /* stage7 兩支（ver -922）：⚠ 增益是**對著已校準的鄰居** `se_metalclip`（−17.1 LUFS
         → 1.139）推出來的 —— 實測 se_metalopen −16.7（大 0.4 dB）、
         se_monsterroardeep −16.2（大 0.9 dB），所以各自往下折那麼多。 */
      se_metalopen:1.09, se_monsterroardeep:1.03,
      se_buy:1.122, se_healing:1.461,   // ver -499（audio_scan 實測：−14.8／−17.1 LUFS）
      se_sealbox_open:1.188,            // ver -3030（ffmpeg ebur128：耳機 −14.6／手機模型 −16.0，平均 −15.3 LUFS；峰值 −3.2 dBFS）
      se_enemy_serpent:2.184,           // ver -500（audio_scan 實測：−20.6 LUFS）
      se_bulletpiece:1.49,              // ver -503（audio_scan 實測：−17.2 LUFS）
      se_spiltcannon:0.62,              // ver -505（audio_scan 實測：−9.7 LUFS，母帶很大聲）
      se_weapon_cannon:0.76,           // ver -816 更新素材（BS.1770 實測 −11.4 LUFS；-506 舊值 1.29）
      se_weapon_cannonshell:1.17,      // ver -816（BS.1770 實測 −15.2 LUFS）
      se_weapon_riflereload:1.26,      // ver -816（BS.1770 實測 −15.8 LUFS）
      se_weapon_shell:1.24,            // ver -506（audio_scan 實測 −15.7 LUFS；-816 起未用）
      se_dart_fail:2.792,
      /* ── 劇情／城鎮（這一批以前完全沒有增益，見上面的說明）── */
      se_lightup:1.34,   // ver -1859：本機量 −16.1 LUFS（耳機−15.2／手機−17.0 平均），以 se_steps 校正 +0.25 dB
      se_steps:4.92, se_flame:0.66 /* ver -2755 實測 −10.2 LUFS */, se_enemy_trainee_appear:1.77 /* ver -3001 roar 9 +5 半音，實測耳機 −14.5／手機 −23.0 LUFS */, se_enemy_trainee_atk:1.44 /* ver -3001 roar 7 原音，實測耳機 −13.2／手機 −20.7 LUFS */, se_enemy_snake:1.78 /* ver -2767 實測 −18.8 LUFS */, se_enemy_warpmagig:1.1 /* ver -2765 實測 −16.7 LUFS；播放時加失真會變大聲，比公式值 1.40 收一點 */, se_clickstep:5.9 /* ver -2724 實測 −28.8 LUFS、峰值 −5.2 dBFS（被 peakCeilDb 夾住）CAP */, se_stepsbig:6.96,   /* ver -1915：stepsbig 換新（Ray 交 wav，4.3 秒，原檔進 _originals，?v=4）；audio_scan 建議 7.84 × 校準比 7.198／8.11 */   /* ver -1914（Ray：「se_steps 改了，城鎮、室外都用這個；se_stepsbig 只用在遺跡內、地宮內的跑步聲」）：se_steps 換新（3.8 秒，原 mp3 在 se/_raw/，?v=3）；增益照 audio_scan 建議值 5.54 × 舊檔校準比（7.198／8.11）＝4.92 */   // ver -1871：se_steps 換新（ffmpeg ebur128 耳機−23.9／手機−24.8，以舊檔 7.198 校正 −6.8 dB）；se_stepsbig＝舊的那支原檔
      se_walk:4.481, se_fall:3.724, se_punch:1.596,
      se_tummy:8.268, se_sailorshout:2.048, se_sleep:1.708,
      se_kerberos_open:1.558, se_kerberos_pop:1.479, se_kerberos_steam:1.301,
      se_kerberos_gear:6.179, se_kerberos_drop:1.550,
      se_brickcrush:1.825,              // ver -624（audio_scan 實測：−19.0 LUFS）
      /* 子彈火線 ×4（ver -1622 本機 BS.1770，錨在 se_brickcrush 的 1.825）：
         四支都**撞到 `peakCeilDb`(+2 dBFS)**（母帶峰值幾乎頂到 0）⇒ 夾完就是下面這幾個數字，
         所以會比目標 −20 LUFS 低一點，那是母帶的極限（同 glass_cradle／echoed_art 那兩支）。 */
      se_bulletsfly1:1.259, se_bulletsfly2:1.304,   // CAP
      se_bulletsfly3:1.259, se_bulletsfly4:1.282,   // CAP
      /* 雪都圖書館（ver -1556）。⚠ `se_tablepunch` 是拍桌的**低頻**衝擊：
         耳機 −9.4 LUFS、過手機喇叭模型只剩 −24.8（差 15.4 dB，全專案最大的一支）——
         所以增益取**兩者的平均**（§6.6「耳機對了不代表手機對了」），只對耳機那一端
         會讓它在手機上幾乎聽不見、對手機那一端又會在耳機上炸開。 */
      se_tablepunch:1.464,              // ver -1556（耳機 −9.43／手機 −24.80，平均 −17.12）
      se_snatch:2.500,                  // ver -1556（平均 −23.09 → 想要 2.911，被 peakCeilDb 夾住）CAP
      se_troops:1.300,                  // ver -1732（平均 −22.0 → 想要 2.57，峰值 −0.3 dBFS 被 peakCeilDb +2 夾住）CAP
      se_preasure:1.221,                // ver -1561（耳機 −16.06／手機 −15.02，平均 −15.54；1.52 秒）
      se_page3:2.458,                   // ver -1564（平均 −22.25 → 想要 2.644，被 peakCeilDb 夾住）CAP
      peritunematerial_hesitation_loop:1.317,   // ver -1564（平均 −16.20）
      /* 流水聲（ver -1414，Ray 交件；-1413 我合的暫代品已進回收區）：
         與 `se_brickcrush` **同一拍一起播**，所以直接錨它 —— 本機 BS.1770 實測
         brickcrush −15.7（增益 1.825 ⇒ 實效 −10.47）／waterfall −18.2 LUFS
         ⇒ 齊平 ＝ 10^(7.73/20) ＝ **2.43**。
         峰值 −6.2 dBFS × 2.43 ＝ **+1.5 dBFS**，在 `peakCeilDb`(+2) 之內，**不必夾**。
         ⚠ 換檔就要重量（§6.6：一支音檔只有一個響度）—— 這一列是 -1414 重量過的。 */
      se_waterfall:2.43,
      /* ver -1715（Ray 交件，`tools/audio_scan.html` 實量，耳機／手機平均）：
         · 瀑布循環版 −17.0 LUFS ⇒ 1.44（峰值 −1.9 dBFS ⇒ +1.3，`peakCeilDb` 之內）
         · 拔刀 −18.6 ⇒ 想要 1.73，峰值 −0.9 dBFS ⇒ 夾到 **1.396**（+2 dBFS）CAP
         · 收刀 −19.1 ⇒ 想要 1.85，峰值 −1.4 dBFS ⇒ 夾到 **1.479**（+2 dBFS）CAP */
      se_lift_loop:1.0,   // 12-19 升降梯（−17.4 LUFS）
      se_waterfall_loop:1.44,   // ＝ flight/index.html 的 FILE_GAIN（地底瀑布，ver -2385；兩邊互指）
      se_sworddraw:1.396,               // CAP
      se_coins:1.549,                   // ver -1769（平均 −22.3 → 想要 2.65，峰值 −1.8 dBFS 被 peakCeilDb +2 夾住）CAP
      se_drawknife:1.928,               // ver -1769（平均 −19.7 → 想要 1.97，峰值 −3.7 dBFS）CAP
      se_swordcease:1.479,              // CAP
      /* ⚠ **還沒量**（ver -664 新加的音效）：跑一次 tools/audio_scan.html 貼回來（§6.6）。 */
      se_paniccrowd:1.0,
      /* ⚠ 由 `Se_enemy_Saintroar` 升 5 個半音另存（ver -671，Ray 指定）——
         增益沿用原音那一支（同一段素材，響度沒變）。 */
      se_nightmare_hp:1.0,
      se_earthquake:2.306,              // ver -636（audio_scan 實測：−21.1 LUFS）
      /* 樹靈鹿主的吼（ver -879，Ray 交件）——瀏覽器內 BS.1770 實測
         耳機 −19.64／手機 −24.18、平均 −21.91 LUFS，峰值 −8.33 dBFS（未觸頂）。 */
      se_enemy_roardeer:3.006,
      se_stomp:1.0, se_stomp_far:0.55,   // ver -1886 ebur128：stomp −13.8／far −12.8 LUFS（峰值觸頂，夾在 1.0）；far 刻意壓低約 5 dB＝遠處
      /* 敵人登場音（ver -1879，Ray 交件＋enemies.xlsx 指定）—— ffmpeg ebur128 實測（全頻，
         沒有手機模型那一次）：chant −32.1／magic −16.7／beastgrowl −13.1／beastgrowl2 −28.2／
         squeal −14.9／squeal2 −14.3 LUFS，峰值都沒觸頂。 */
      se_enemy_chant:8.219, se_enemy_magic:1.396, se_enemy_beastgrowl:0.922,
      se_enemy_beastgrowl2:5.246, se_enemy_squeal:1.134, se_enemy_squeal2:1.059, se_enemy_squeal_echo:2.343, se_enemy_bite:1.698, se_chain_heavy:0.631, se_crush_deepmetal:1.747, se_enemy_breathfire:3.09,
      se_treedragon_slide:1.2, se_treedragon_fallroar:1.4,   // 樹寄生龍擊敗（-15.5／-16.8 LUFS）
      se_dragon_beam:0.785, se_dragon_flapgust:0.794, se_dragon_flapaway:0.617, se_dragon_tailswipe:0.617, se_dragon_farroar:1,
      se_ship_crash_1:0.676, se_ship_crash_2:0.556, se_ship_crash_3:0.700, se_ship_crash_4:0.603,   // 12-03 空戰撞擊組（ElevenLabs 第二輪四版全收）ebur128：−14.6／−12.9／−14.9／−13.6 LUFS ⇒ 拉到 −18   // 12-03 ebur128：beam −15.9／flapgust −16.0／flapaway −13.8／tailswipe −13.8 LUFS ⇒ 拉到 −18
      /* ── 飛行頁（那一頁用 HTMLAudio，讀同一張表，見 flight/index.html）── */
      se_flight_heartbeat:5.064, se_flight_idle_loop:2.848,
      se_flight_sail_loop:7.928, se_flight_seagull:3.353, se_flight_train:5.059,
      sturm:1.709,
      /* stage2 甲板混亂那一段（ver -741，本機 BS.1770 實測，錨：se_earthquake 誤差
         <0.1%、sturm 6%）。飛行頁 FILE_GAIN 有第二份，改一邊要改另一邊。 */
      se_sail:2.056, se_shipcrush:2.358,
      se_wind_blizzard:1.92,   // 甲板俯衝的風聲（ver -3073；flight/index.html FILE_GAIN 同值，兩邊互指）

      /* ── 音樂 ── */
      bgm_title_elysium:1.23, bgm_mainmenu:1.735, bgm_battle:0.849, bgm_boss:0.665, bgm_result:0.855,
      /* ══⚠⚠⚠ 索菈娜的戰鬥曲（`Peritune_Whirlwind`）—— ver -1105 修**重複鑰匙**══
         Ray：「角色戰鬥曲音量現在太低了」。這一支在這張表裡**被寫了兩次**：
         -847 量出 0.80（索菈娜戰鬥曲），-744 的「湖上甲板三首」又寫了一次 0.588
         —— 物件字面值**後寫的贏**，所以實際播出來一直是 0.588，比該有的低 **3.1 dB**。
         ⚠ 這正是鐵律 7 的病：同一支檔案只有一個響度，這張表的鑰匙就是檔名，
           寫第二次必然走鐘。重複的那一列已經刪掉，這裡是唯一的一處。
         ⚠ 現值 0.842＝本機 BS.1770 實測 −8.29 LUFS，錨在 `bgm_battle`
           （同尺 −8.37／表值 0.849）—— 兩首幾乎同響度，所以增益也幾乎一樣。
         ⚠ 安雅的戰鬥曲（`peritunematerial_battlefield4`）同尺量是 −5.89 LUFS
           → 0.637，與表上的 0.636 相符＝**她那一首本來就是對的**，不要跟著調。 */
      peritune_whirlwind:0.842,
      peritune_deep_frost_calling:0.562, peritunematerial_retroroman_battle:0.754 /* ver -2152／-2161 Ray：「賽西莉 bgm 響度提高 10%」兩次（原 0.623 → 0.685 → 0.754） */, peritunematerial_retroroman_battle2:0.586 /* ver -2119：audio_scan 比 Battle 大 0.53 dB ⇒ 照它的 0.623 等比換算 */, peritunematerial_world_op2:0.628 /* ver -2152／-2161 同上（原 0.519 → 0.571 → 0.628） */,   // ver -1888 ebur128（−8.8／−9.7／−8.1 LUFS）
      se_soranacounter:1.47, se_soranacounterhit:1.04,   // 飛刀射出/命中（ver -839 實測；hit 峰值夾）
      se_glasscrack:1.94,   // 裂紋輻射（ver -839 實測 −19.5 LUFS）
      /* 墓穴突襲 ElevenLabs 12-07（Ray「全收」）：撞擊／撞破／石棺倒下／玻璃破碎／咬合，gain＝10^((−20−LUFS)/20)÷0.49，峰值夾 +2 dBFS */
      se_crypt_shroudheavy_1:2.19,   // ElevenLabs 12-07 射布（厚重版）（-20.6 LUFS，峰 -6.4 dBFS）
      se_crypt_shroudheavy_2:2.27,   // ElevenLabs 12-07 射布（厚重版）（-20.9 LUFS，峰 -7.1 dBFS）
      se_crypt_shroudheavy_3:2.95,   // ElevenLabs 12-07 射布（厚重版）（-23.2 LUFS，峰 -8.7 dBFS）
      se_crypt_shroudheavy_4:1.91,   // ElevenLabs 12-07 射布（厚重版）（-19.4 LUFS，峰 -3.4 dBFS）
      se_crypt_shroudshot_1:1.57,   // ElevenLabs 12-07 射布（緊繃）（-21.3 LUFS，峰 -1.3 dBFS）
      se_crypt_shroudshot_2:2.46,   // ElevenLabs 12-07 射布（緊繃）（-25.6 LUFS，峰 -5.2 dBFS）
      se_crypt_shroudshot_3:1.76,   // ElevenLabs 12-07 射布（緊繃）（-20.3 LUFS，峰 -2.3 dBFS）
      se_crypt_shroudshot_4:1.48,   // ElevenLabs 12-07 射布（緊繃）（-18.4 LUFS，峰 -0.8 dBFS）
      se_vinegrow_1:0.5,       se_vinegrow_2:0.5,       se_vinegrow_3:0.5,       se_vinegrow_4:0.5,       se_vinegrow_5:0.8,       se_vinewither:0.75,       se_vinebind_1:1,       se_vinebind_2:1,   // ElevenLabs 12-15 寄生花藤：生長（1~4 每格、5 一次跳兩格／花開）、枯掉、綁住
      se_crypt_shroudbind_1:1.53,   // ElevenLabs 12-07 綁布勒緊（-18.1 LUFS，峰 -1.1 dBFS）
      se_crypt_shroudbind_2:1.86,   // ElevenLabs 12-07 綁布勒緊（-28.8 LUFS，峰 -2.8 dBFS）
      se_crypt_shroudbind_3:1.41,   // ElevenLabs 12-07 綁布勒緊（-21.9 LUFS，峰 -0.4 dBFS）
      se_crypt_shroudbind_4:1.66,   // ElevenLabs 12-07 綁布勒緊（-23.0 LUFS，峰 -1.8 dBFS）
      se_sail_cloth_1:1.88,   // ElevenLabs 12-07 帆音（-19.3 LUFS，峰 -0.7 dBFS）
      se_sail_cloth_2:1.27,   // ElevenLabs 12-07 帆音（-15.9 LUFS，峰 -0.5 dBFS）
      se_sail_cloth_3:1.50,   // ElevenLabs 12-07 帆音（-17.3 LUFS，峰 0.7 dBFS）
      se_sail_cloth_4:2.07,   // ElevenLabs 12-07 帆音（-20.1 LUFS，峰 -1.6 dBFS）
      se_crypt_ghostshriek_1:0.73,   // ElevenLabs 12-07（-11.1 LUFS，峰 -0.7 dBFS）
      se_crypt_ghostshriek_2:0.78,   // ElevenLabs 12-07（-11.6 LUFS，峰 -0.7 dBFS）
      se_crypt_ghostshriek_3:0.79,   // ElevenLabs 12-07（-11.7 LUFS，峰 -1.1 dBFS）
      se_crypt_ghostshriek_4:0.68,   // ElevenLabs 12-07（-10.5 LUFS，峰 -0.7 dBFS）
      se_crypt_breakwall_1:2.69,   // ElevenLabs 12-07（-22.4 LUFS，峰 -5.6 dBFS）
      se_crypt_breakwall_2:1.95,   // ElevenLabs 12-07（-19.6 LUFS，峰 -5.6 dBFS）
      se_crypt_breakwall_3:1.68,   // ElevenLabs 12-07（-18.3 LUFS，峰 -1.9 dBFS）
      se_crypt_breakwall_4:2.37,   // ElevenLabs 12-07（-21.3 LUFS，峰 -3.3 dBFS）
      se_crypt_breakwall_5:1.68,   // ElevenLabs 12-07（-18.3 LUFS，峰 -1.7 dBFS）
      se_crypt_breakwall_6:2.98,   // ElevenLabs 12-07（-23.3 LUFS，峰 -4.9 dBFS）
      se_crypt_breakwall_7:1.97,   // ElevenLabs 12-07（-19.7 LUFS，峰 -2.4 dBFS）
      se_crypt_breakwall_8:1.46,   // ElevenLabs 12-07（-17.1 LUFS，峰 -2.2 dBFS）
      se_crypt_coffinland_1:2.92, se_crypt_coffinland_2:2.85, se_crypt_coffinland_3:2.45, se_crypt_coffinland_4:2.95,   // 同 coffinfall_N（從爆點前 0.3 秒剪出）
      se_crypt_coffinfall_1:2.92,   // ElevenLabs 12-07（-23.1 LUFS，峰 -4.9 dBFS）
      se_crypt_coffinfall_2:2.85,   // ElevenLabs 12-07（-23.3 LUFS，峰 -0.9 dBFS）
      se_crypt_coffinfall_3:2.45,   // ElevenLabs 12-07（-21.6 LUFS，峰 -0.5 dBFS）
      se_crypt_coffinfall_4:2.95,   // ElevenLabs 12-07（-23.2 LUFS，峰 -4.2 dBFS）
      se_crypt_glassbreak_1:0.95,   // ElevenLabs 12-07（-13.4 LUFS，峰 -0.1 dBFS）
      se_crypt_glassbreak_2:1.32,   // ElevenLabs 12-07（-16.2 LUFS，峰 -1.1 dBFS）
      se_crypt_glassbreak_3:1.29,   // ElevenLabs 12-07（-16.0 LUFS，峰 -0.3 dBFS）
      se_crypt_glassbreak_4:1.06,   // ElevenLabs 12-07（-14.3 LUFS，峰 -0.1 dBFS）
      se_crypt_impact_1:1.88,   // ElevenLabs 12-07（-19.3 LUFS，峰 -5.6 dBFS）
      se_crypt_impact_2:1.97,   // ElevenLabs 12-07（-19.7 LUFS，峰 -4.5 dBFS）
      se_crypt_impact_3:1.82,   // ElevenLabs 12-07（-19.0 LUFS，峰 -3.0 dBFS）
      se_crypt_impact_4:2.24,   // ElevenLabs 12-07（-20.8 LUFS，峰 -5.6 dBFS）
      se_crypt_jawslam_1:1.07,   // ElevenLabs 12-07（-14.4 LUFS，峰 -0.8 dBFS）
      se_crypt_jawslam_2:1.29,   // ElevenLabs 12-07（-16.0 LUFS，峰 -1.5 dBFS）
      se_crypt_jawslam_3:1.07,   // ElevenLabs 12-07（-14.4 LUFS，峰 -0.3 dBFS）
      se_crypt_jawslam_4:1.08,   // ElevenLabs 12-07（-14.5 LUFS，峰 -0.3 dBFS）
      bgm_missionfailed:1.995, bgm_capital_day:1.213, bgm_lunaria:1.230,
      peritunematerial_crisis_loop:1.077,
      /* 北方泊地那兩首（ver -624 補量，audio_scan 實測 −16.7／−12.7 LUFS）。 */
      peritunematerial_suspense6_loop:1.401,
      /* ⚠ **還沒量**（ver -656 新加的曲子）：1.0 ＝以母帶的響度播出。
         跑一次 `tools/audio_scan.html` 把建議值貼回來（§6.6）。 */
      peritunematerial_entangle:1.0,
      /* ⚠ 同上，**還沒量**（ver -658 新加的曲子）。 */
      peritune_hopstep_battle_loop:1.0,
      /* 船戰兩首（ver -741，本機 BS.1770 實測，同上錨）。 */
      peritunematerial_epicbattle_loop:0.523,
      peritunematerial_havoc_loop:0.442,   // 米夏戰（ver -1973；對齊 EpicBattle 換算）
      /* 安雅戰鬥曲（ver -873 本機 BS.1770 實測 −8.4 LUFS，錨校正 bgm_battle 0.849：
         尺差 ×1.18 對回表尺 → 0.636；峰值 1.1dB 未觸頂）。 */
      peritunematerial_battlefield4:0.636,
      /* 安雅戰鬥曲（12-18 A.L. 換曲）：ebur128 同尺 −6.4 LUFS（BattleField4 同尺 −5.9 → 0.636）
         → 0.636×10^(0.5/20)＝0.674；峰值 +0.8 未觸頂。 */
      peritunematerial_puppeteer_loop:0.674,
      /* 樹寄生二番戰（12-18 A.L.）：ebur128 −5.4 LUFS，錨 whirlwind 同尺 −8.29→0.842 ⇒ 0.604；峰值 +4.0 → 乘完 +1.1，未觸頂。 */
      peritunematerial_dramatic5_loop:0.604,
      /* 地底的飛行曲（12-18 A.L.）：ebur128 −9.6 LUFS，錨 whirlwind 同尺 −8.29→0.842 ⇒ 0.977（峰值 +1.7，+2 未觸頂）。
         ＝ flight/index.html 的 FILE_GAIN（兩邊互指）。 */
      peritunematerial_suspense:0.977,
      /* 深淵樹海（12-18 A.L.「深淵樹海用這個」）：ebur128 −10.9 LUFS，同錨 ⇒ 1.137；峰值 +0.9 → 夾 +2 dBFS＝1.135 CAP。 */
      peritunematerial_foreboding_loop:1.135,
      /* 木雅克神殿（ver -876 同尺實測 −14.4 LUFS → 1.265，**峰值觸頂夾到 1.175**
         （檔案峰值 +0.6dB、ceil +2）＝表上的 CAP。 */
      peritune_frosylva:1.175,
      /* 鹿主異化～戰鬥（ver -877 同尺實測 −11.2 LUFS → 0.880，峰值 -0.7dB 未觸頂）。 */
      peritunematerial_lost_place4_loop:0.880,
      /* ══ 兩座地點的 BGM（ver -1247，Ray 交件）══════════════════════════
         ⚠⚠ **一定要有這兩列**：沒有就是增益 1.0 ＝以母帶的響度播出（§6.6）——
           那正是 -441 之前「跌倒音永遠不出來」那一族 bug 的成因。
         量法（本機 BS.1770 K 加權＋閘控，另過一次「手機喇叭模型」600Hz 三階高通，
         取兩者平均，§6.6），**用 `bgm_battle` 當錨**（表上 0.849）：
           bgm_battle                       LUFS −8.37／手機 −12.34 → **平均 −10.36**
           Peritune_Moonlit_Dancer_loop     LUFS −7.90／手機 −14.14 → **平均 −11.02**
           Peritune_Black_Crystal_loop      LUFS −7.95／手機 −15.40 → **平均 −11.68**
         gain = 0.849 × 10^((L_battle − L_new)/20)。
         ⚠ 錨的合理性：用同一把尺回推 -873/-876/-877 那三筆，得到
           L_battle ≈ −10.9，與我量到的 −10.36 差 0.55 dB —— 同一把尺。
         ⚠ 峰值檢查（`peakCeilDb` +2 dBFS）：兩支母帶峰值都是 0.00 dBFS，
           增益 <1 ⇒ 不會觸頂。 */
      peritune_moonlit_dancer_loop:0.916,     // 聖索菲亞城（−11.02，比錨小聲 0.66dB ⇒ 0.849×10^(0.66/20)）
      peritune_black_crystal_loop:0.988,      // 伊甸古墓（−11.68，比錨小聲 1.32dB）
      /* 拉芬斯達爾城（ver -1248，同一把尺、同一個錨）：
           PerituneMaterial_TaishoRoman_Theme2_loop  LUFS −8.83／手機 −12.84 → 平均 **−10.84**
         ⇒ 0.849×10^(0.48/20)＝0.897。峰值 0.00 dBFS × 0.897 ＝ −0.94 dBFS，未觸頂。
         ⚠ 它的手機模型只低 4.0 dB（前兩首是 6.2／7.5）＝低頻沒那麼重，
           在手機上不會像那兩首一樣縮一截。 */
      peritunematerial_taishoroman_theme2_loop:0.897,
      /* ver -1350：`tools/audio_scan.html` 量的（耳機／手機兩次的平均，§6.6）。
         ⚠ 同一趟重量既有的兩支當校準點：TaishoRoman 建議 0.90（現值 0.897）、
           Suspense6 建議 1.40（現值 1.401）—— 方法自洽，所以下面三支直接採用。 */
      peritunematerial_numina_loop:0.98,
      /* 追擊戰（ver -1421 換成主體檔，重量）：本機 BS.1770 −6.2 LUFS／手機模型 −9.0
         ⇒ 平均 **−7.60**；錨 `bgm_battle`（平均 −9.90 × 0.849 ⇒ 實效 −11.32）
         ⇒ 10^((−11.32+7.60)/20) ＝ **0.651**。峰值 0.0 dBFS × 0.651 ＝ −3.7 dBFS，未觸頂。
         ⚠ `..._loop_intro` 那一列留著：檔案還在庫裡，日後真的要用 intro→loop
           的接法時它的響度已經量過了。 */
      peritunematerial_gothic_dark_loop:0.651,
      peritunematerial_gothic_dark_loop_intro:0.84,
      peritunematerial_irregular_loop:1.00,
      /* 王座徘徊者的放光音（ver -1351）。⚠ 鑰匙是**檔名**（去副檔名、轉小寫）——
         它住在 `bgm/` 但那是 SE，鑰匙與資料夾無關。
         ⚠ `audio_scan` 量到耳機 −10.9／手機 −19.6（差 8.7 dB）＝ 這一支低頻很重，
           手機上會明顯小聲；照 §6.6 取兩者平均（−15.3）反推，這是規約要的。 */
      enemy_firebeam:1.18,
      /* 東方泊地（ver -1251，同一把尺、同一個錨）：
           Peritune_Portside_Cafe_loop  LUFS −8.79／手機 −14.73 → 平均 **−11.76**
         ⇒ 0.849×10^(1.40/20)＝0.997。峰值 0.00 dBFS × 0.997 ＝ −0.03 dBFS，未觸頂。
         ⚠ 手機模型低 5.9 dB（中間值）。 */
      peritune_portside_cafe_loop:0.997,
      /* 孤舟島（ver -2298，Ray：「PerituneMaterial_Bustling_Village 孤舟島」；檔名改小寫）：
         ffmpeg ebur128 −9.4／手機模型 −12.8 → 平均 −11.1，對 Portside 同一把尺 ⇒ 0.997×10^(−0.66/20)＝0.924。 */
      peritunematerial_bustling_village:0.924,
      /* 平原古道（ver -1408）：本機 BS.1770 −7.2 LUFS／手機模型 −10.0 ⇒ 平均 **−8.60**，
         比錨（bgm_battle 平均 −9.90）大聲 1.30 dB ⇒ 0.849×10^(−1.30/20)＝0.731。
         峰值 0.0 dBFS × 0.731 ＝ −2.7 dBFS，未觸頂（peakCeilDb +2）。 */
      peritunematerial_prairie4_loop:0.731,
      /* 尼莫戰（ver -1508）：走 `tools/audio_scan.html` **自己那份** BS.1770 量測
         （耳機 −11.61／手機模型 −11.99 ⇒ 平均 **−11.80**），
         gain = 10^((−20 −(−11.80))/20) ÷ masterVolume(0.49) = **0.794**。
         峰值 0.73 dBFS，乘上去仍在 peakCeilDb(+2) 之下，沒有被夾。
         ⚠ 校準點：同一支程式量 Prairie4 得 0.754，而表上記載 0.731（差 0.26 dB）
           —— 量法對得上，沒有走鐘（§5：量化要有校準點）。 */
      peritunematerial_prairie5_loop:0.794,
      /* 鏡湖（ver -1542，Ray 指定的那一首）：耳機 −15.98／手機模型 −13.86
         ⇒ 平均 **−14.92**，建議 gain **1.137**。
         峰值 0.03 dBFS ＋ 1.12 dB ＝ **+1.15 dBFS**，在 `peakCeilDb`(+2) 之內，不必夾。 */
      peritune_sylblanc_loop:1.137,
      /* 薇拉馮德港（ver -1765，Ray 指定）：耳機 −11.38／手機模型 −9.59 ⇒ 平均 **−10.49**，
         建議 gain **0.682**（同一輪量 sylblanc 1.137、Prairie4 0.754，校準點對得上）。
         峰值 +0.32 dBFS，降增益不會碰到 `peakCeilDb`。 */
      peritune_emerald_hill_loop:0.682,
      /* 里朋莊園（ver -1785，Ray 指定）：耳機 −12.9／手機模型 −13.0 ⇒ 平均 **−13.0**，建議 **0.91**
         （同一輪 emerald_hill 仍量 0.68、sylblanc 1.14，校準點對得上）。峰值 +0.8 dBFS，降增益不碰 `peakCeilDb`。 */
      peritunematerial_folk_roma2_loop:0.91,
      /* ══ 東方泊地那一夜的兩首（ver -1520 交件、**ver -1542 補量**）══
         -1520 當下音檔還沒進這台機器所以刻意留空；這一輪檔案在了，
         跑 `tools/audio_scan.html` 量出來的：
           `Glass Cradle`：−16.61／−15.82 ⇒ 平均 −16.21，建議 1.320
           `Echoed Art`  ：−14.66／−20.01 ⇒ 平均 −17.33，建議 1.501
         ⚠⚠ **兩支都被 `peakCeilDb`(+2 dBFS) 夾住（CAP）**：母帶峰值幾乎頂到 0，
           推上去分別是 +2.67／+3.68 dBFS —— 再推也只是被匯流 limiter 壓扁。
           夾完 = 10^((2 − 峰值)/20) ⇒ **1.222／1.237**。
           所以這兩支會低於目標 −20 LUFS 約 1.2／2.2 dB，那是母帶的極限（§6.6）。
         ⚠ 校準點：同一支程式量 Prairie5 得 **0.794**，與表上那一列一字不差 ⇒ 量法沒走鐘。 */
      peritune_glass_cradle_loop:1.222,   // CAP（見上）；＝ flight/index.html 的 FILE_GAIN（地底曲，ver -2385；兩邊互指）
      peritune_echoed_art:1.237,          // CAP（見上）
      /* ⚠ 這兩首的「手機喇叭模型」比原始量測低 6.2／7.5 dB（一般曲子約 4~5）——
         它們的低頻本來就重。增益對的是**兩者的平均**（§6.6：只對其中一邊會讓
         低頻重的曲子在另一端突出 4~7 dB）。 */
      bgm_piratebattle:1.277,
      /* 湖上甲板三首＋著岸音（ver -744，同一把尺）。 */
      peritune_misty_hollow_loop:0.569,
      /* ⚠ `peritune_whirlwind` 原本在這裡還有第二份（-744 的 0.588）——
         ver -1105 刪掉，值在上面那一處（同一支檔案只有一個響度）。 */
      peritune_whistling_winds_loop:0.698,
      peritune_harbor_morning_loop:0.758,   // ver -753（measure_lufs 實測：平均 −11.4 LUFS）
      se_land:3.143,
      se_woodbreak:0.552,
      se_windowbreak:0.582, se_doorbreak:1.096,   // ver -2292（ffmpeg ebur128：−9.1／−14.6 LUFS，只量耳機那一次 —— 有空用 audio_scan 補手機模型）
      se_villagealarm:0.880,            // ver -772（measure_lufs 實測 −12.7）
      bgm_warhorn:1.275,                // ver -772（measure_lufs 實測 −15.9）               // ver -751（measure_lufs 實測：平均 −8.6 LUFS）
      peritune_crimson_moon_loop:0.879,
      /* ⚠ 母帶太小聲（−26 LUFS）：×master×層之後會撞上 HTMLAudio 的 1.0 上限，
         實際只到 −26 而不是目標的 −21.9。要救得重做母帶。 */
      /* ver -1615 本機 BS.1770 實測（K 加權閘控積分，原始 −5.62／手機模型 −8.53
         ⇒ 平均 **−7.07**）：10^((−20+7.07)/20) ÷ 0.49 ＝ **0.461**。
         ⚠ 量法的校準點：同一支程式量 `bgm_battle` 得原始 −8.37，與表上那一列
           （-8.37）一字不差；量 `peritune_harbor_morning_loop` 得平均 −11.39，
           反推 0.758 ＝ 表上那一列 ⇒ 量法沒走鐘。
         ⚠ 峰值 1.000 ⇒ 夾值 10^(2/20)＝1.259，0.461 沒有撞到 `peakCeilDb`。 */
      peritune_rituale_machina_loop:0.461, peritune_nocturnal_bloom_loop:0.67,   // ver -2126：audio_scan 0.96 × (Rituale 現值 0.461 ÷ 它的 0.66) —— 與 BGM 表既有的尺度對齊
      bgm_flight:4.056,
    },

    // 載入畫面教學 Hint 輪播（文案見 loadingHints）
    loadingHintHoldMs:   5000,  // 每句停留 5 秒
    loadingHintFadeMs:   400,   // 淡入/淡出時間

    // 三級防禦窗口（依紅點剩餘時間比例；大=早，小=晚）
    defDefenseMin:       0.35,  // 0.35~1.0 → Defense（傷害減半）
    defPerfectMin:       0.12,  // 0.12~0.35 → Perfect（免傷）
                                // 0~0.12 → Counter（免傷+武器反擊）

    /* ══⚠⚠⚠ **敵大絕（門檻波）的黃圈：反擊命中率一律 0**（ver -968，Ray 定案）══
       > Ray：「敵大絕 ult 的黃圈命中率皆為 0，**除非被安雅的技能壓過**」
       這是**規則不是卡的性質**（所以住在 tuning，不是逐張武器卡的 `bands.block.hit`）：
       大絕來的時候太早按，擋得住、但**打不到** —— 想punish 就得等到橘圈或紅圈。
       ⚠ 「大絕」＝卡上 `ult:{hp,…}` 那個血量門檻波生出來的圈（`th.ult`），
         不是每一發主動攻擊（同 ver -932 受擊特效分 `ult`／`assault` 的那條線）。
       ⚠⚠ **壓得過的有三個，兩條不同的路**（ver -969 補上共鬥）：
         · **安雅**（明晰之夢／惡夢化）把**任何一帶**一律判成紅圈
           （`defense.resolveThreat` 的 `lucid || niAll`）—— 那時根本走不到黃圈
           這一支，命中率自然是 100%。判定只有那一處（鐵律 7）。
         · **獵手的共鬥**（索菈娜）**整個繞過帶位系統**：圈一生成就被收掉、
           改由 `weapon.coopCounter` 打三把飛刀（固定傷害、沒有命中判定）。
           ⚠ 它仍要在黃圈那一支明寫排除 —— 收圈是**延後 90ms** 的，
             玩家手快點在那之前就會走到帶位系統裡（見 defense 那一段）。
       ⚠ 它**只改命中率**，不改減傷：黃圈該擋掉的照舊擋掉（`bands.block.take`）。
       ⚠ 連帶：那一次的破防值也自然是 0（`weapon.counterEnergy` 按實際打出的傷害給）。 */
    ultBlockHit:         0,

    /* ══ 惡夢化（Nightmare Install，ver -671，Ray 交稿）══
       ⚠ 它與聖徒化共用大部分數字（連擊斜率、反應時限、追加 20%）——
         那些一律讀 `saint*` 那一組，不要在這裡抄第二份（鐵律 7）。
         這裡只放**惡夢化自己才有**的那一個。 */
    nightmare: {
      /* ══⚠⚠⚠ **ver -967（Ray 改定）：最長 15 秒、依現有血量比例扣血** ══
         > Ray：「惡夢化改成最長 15 秒，**依玩家現有血量比例扣血**，扣到 1 時 OBE，
         >   期間受擊機制維持原案」
         · `maxSec` ＝**沒挨打的話**這一段有多長（受擊會抽掉額外的量 → 提早熔斷，
           所以是「最長」不是「固定」）。
         · **不再灌滿**：發動時血量原樣不動，從**現有血量**線性抽到 1 ——
           所以每一刻扣掉的量與你現在有多少血成正比（血少就扣得少），
           而**跑完整段的時間一樣是 15 秒**。實作見 `saint.startNightmareMode`。
         ⚠⚠ 連帶：**惡夢化現在是「血多才划算」** —— 與聖徒化正好相反（那一條槽是
           往上推、滿血發動當場 OBE，所以瀕死才划算）。兩個鏡像技能的最佳時機
           因此分開了，這是這一版的重點。
         ⚠ 被推翻的舊版（留著當紀錄）：`secPerCell:0.8` × 16 格 ＝ 12.8 秒，
           而且**發動時先 `setPlayerHpRatio(1)` 把血灌滿再抽**（那是 ver -671 我為了
           讓 Ray 稿裡打架的兩句都成立所做的判斷，程式裡當時就註明「這是我的判斷
           不是 Ray 的指定」）—— 這一版由 Ray 正式定案，那一行已移除。 */
      /* ══⚠⚠⚠ **ver -974（Ray 的雙子座卡）：13 秒，而且長度由血量決定** ══
         > 「夢魘降臨是以現有血量回扣倒數到 hp1 的時候熔斷，**13 秒**」
         > Q：13 秒是固定的還是滿血才有？　A：「**滿血才 13 秒**」
         · 抽血是**固定速率**（滿血 → 1 剛好 `maxSec` 秒），所以
           **半血發動只有一半的時間** —— 這一版與 -967 的差別就在這裡。
         ⚠⚠ -967 是「一律 15 秒、血少只是斜率變緩」，那讓 Lv6「前引星」
           （無視現有 HP、從滿 HP 開始算）**完全沒有作用** —— 那就是這一版改回來的原因。
         ⚠ 連帶：「血多才划算」比 -967 更強烈（血少不只傷害槽短，時間也短）。
         · `maxSec` 仍是「**最長**」：受擊會多抽，提早到底。 */
      maxSec: 13,
      /* ══⚠⚠⚠ `forcedCounterSec` ＝ **霸王條款的價目表**（ver -1012，Ray：
           「代價不要綁在反擊上，綁在霸王條款上…很合理，照這樣做」）══
         夢魘化期間，靠**命中霸王條款**（`partner.counterHitForced`）保證命中的那一發
         反擊，抽掉「相當於這麼多秒」的倒數槽；**玩家真的點到紅圈的完美反擊免費**。
         ⚠ 為什麼綁技能不綁反擊：這正是 ver -974 三分法的延伸 ——
           判定看 `ratio`（技術）、技能只覆蓋命中與攻擊力（外掛）。
           **技術不收費、外掛才收費**，安雅的玩法因此從「無腦點圈」變成
           「這一顆值不值得付」。
         ⚠ 它同時取代了「用武器擋角色」那條補丁的方向（萊福槍 5 秒拉栓，ver -1009）——
           那一條留著當武器自己的性格，但角色的失衡從此在角色這一端收。
         ⚠ 安雅 Lv9「孿生星」會先拿**破防計**來付（見 girls.levels.anya）。 */
      /* ══⚠⚠⚠ ver -1024（Ray：「安雅夢魘化扣秒依反擊照傷害為比例，秒數先以
         傷害額的 0.2 來計」）══ `秒 ＝ 傷害 × forcedCounterPerDmg`。
         推翻 -1012 的「一律 1 秒」—— 一發 112 的萊福槍與一串 40 的機槍付一樣的錢
         本來就講不通。
         ⚠⚠ **ver -1025：0.2 → 0.025**（Ray 看過試算後定的）。0.2 之下一發 112 的
           萊福槍要付 22 秒，而夢魘化全長只有 13 秒（`maxSec`）——**一發就熔斷**。
           0.025 的試算：
             · 機槍 8 發約 40 傷 → **1.0 秒**（≈ -1012 的固定 1 秒，一般武器手感不變）
             · 霰彈 6 發約 36 傷 → **0.9 秒**
             · 萊福槍 1 發 112（鹿主的 `weaponMod` ×2）→ **2.8 秒**
           ⇒ 這正是「依傷害為比例」要的形狀：打得越痛付越多，而不是每一發同價。
         ⚠ `forcedCounterSec` 留著當**退路**：傷害傳不進來（0）時用它，
           免得那一發變成免費。 */
      forcedCounterPerDmg: 0.025,
      forcedCounterSec: 1,
      /* ══ 自爆（上滑主動技 · 夢境粉碎）══
         `burstFloor` ＝自爆**打不死**：敵血最低留這個比例（ver -673（-893 前用詞），Ray：
           「炸不死也沒關係，最後留個 10%」）。
         `burstPct` / `burstFullCells` ＝傷害是**敵人最大 HP 的百分比**（ver -688，Ray：
           「夢境粉碎還是太弱，用百分比好了，滿格 16 可以帶敵最大 hp 25% 傷害走」）：
             傷害 ＝ 敵人最大 HP × `burstPct` × （惡夢化期間清掉的格數 ÷ `burstFullCells`）
         ⚠⚠ **改成百分比是為了讓它在大場也有份量**：-685 的「期間累積傷害 ×2」
           在 900 血的場只打得出百來點（累積傷害本身就只有幾十），大場等於沒有。
           綁在敵人最大 HP 上，同一招在哪一場都是同一個「份量」。
         ⚠ 分母是**滿盤 16 格**不是「這一盤幾格」：9 格盤清完不該與 16 格盤等值。
         ⚠ ver -673 的「下一盤普攻 2 倍 ×5 秒」已由 Ray 拿掉（-685）；
           -685 的 `burstMul` 由這一組取代（-688）。 */
      /* ══⚠⚠⚠ **ver -1696（Ray 定案）：夢境粉碎改成「強制消去敵最大 HP 的 20%」** ══
         > 「把 dreambreaker 改成**強制**消去敵最大 hp 的 20%（不是現有 hp，是 hp 上限的
         >   20%），敵若遭此技 hp 歸零**等同 execute**」

         兩件事一起改，**上面那一整段對這一招的說明已作廢**（留著當紀錄）：

         1. **不再乘「清掉的格數 ÷ 16」** —— 一律 20%。`burstPct` 由 0.25 降到 **0.20**。
            ⚠ 推翻 ver -897 的比例算法（「點掉的格子越多炸的傷害越高」）。
              換來的是**一個固定得可以規劃的份量**：玩家知道這一招就是兩成，
              不必先算自己清了幾格。⚠ 回血那一條**照舊吃比例**（它本來就是
              「視你在 NI 打掉的格數而定」，而且現在是 0）。
         2. **`burstFloor` 歸 0 ＝ 它現在打得死** —— 推翻 ver -673／-689 的
            「炸不死也沒關係，最後留個 10%／5%」。歸零那一下**等同處決**
            （`markExecution` ＋ 賺回一次 Install ＋ 回滿血，見 `saint.niBurstResolve`）。
            ⚠ 欄位留著寫 0 不刪（`saint.js` 是 `NI_BURST_FLOOR>0` 才夾）——
              要把「打不死」加回來只要填一個數字（鐵律 1）。
         ⚠ 「界心星」（安雅 Lv8 的 `burstLastCell`，剩最後一格 30%）**不受影響**：
           那是一顆星的覆寫，30% 本來就大於 20%。 */
      burstFloor: 0,
      burstPct: 0.20,
      /* ══ 夢境粉碎的回血（ver -888，Ray：「惡夢粉碎發動時可以回復最高 25% hp，
         視你在 NI 打掉的格數而定，NI 是 16 格，16 格都打掉就回最大 hp 的 25%」）══
             回血 ＝ 玩家最大 HP × `burstHealPct` × （惡夢化期間清掉的格數 ÷ `burstFullCells`）
         ⚠ 分母是**滿盤 16 格**（`burstFullCells`，與傷害那一條共用同一個數字）——
           不是「這一盤有幾格」：9 格盤清完不該與 16 格盤等值。
         ⚠ 這是**取代**「HP 剩 1」那一條，不是加在它上面：粉碎仍然先把血歸到 1
           （那是惡夢化的代價），再依戰果補回來 —— 一格都沒清就還是 1。 */
      /* ⚠⚠⚠ **ver -994：回血拿掉**（Ray 定案）—— 定稿的「夢境破碎」只寫
         「保留已削減之 HP」，不再回血：夢魘化的那一段失血就真的是它的代價。
         ⚠ 欄位留著寫 0 不刪（`saint.js` 是 `if(NI_BURST_HEAL>0)` 才回），
           要加回來只要填一個數字（鐵律 1）。
         ⚠ 被推翻的是 ver -888／-892（「惡夢粉碎發動時可以回復最高 25% hp，
           視你在 NI 打掉的格數而定」「是回血 25% 不是回血到 25%」）。 */
      burstHealPct: 0,
      /* ══ 盤面：**9 宮格、由大點到小**（ver -1832，Ray：「把 NI 改成 9 宮格，但是數字要由大點到小」）══
         推翻 ver -690 的「固定 16 格、跟聖徒化一樣」。倒數長度本來就由血量決定（`maxSec`），與格數無關。
         「滿格」（粉碎份量的分母）就是這個格數 —— 不另寫 `burstFullCells`（鐵律 7）。 */
      grid: 9, gridCols: 3,
      /* 自爆的名字與 cut-in（ver -674，Ray：「CI_Anya_Dreambreaker／夢境粉碎／
         這是安雅的主動技」）。
         ⚠ **不寫進她的搭檔卡的 `active`**：那一格是搭檔系統（`partner.tryActive`）
           在讀的 —— 寫進去的話聖徒化期間上滑會去問它，而夢境粉碎是**惡夢化自己的**
           主動技，只在 NI 期間存在（鐵律 8：一個動作一個入口）。 */
      burstName: i18nT('夢境粉碎'),
      /* ver -2089：-2084 把「主動技用紅色氣浪」誤讀成夢境粉碎 —— Ray 指的是主動技一般版（清醒夢，見安雅卡 `active.cutin`）。
         夢境粉碎回到原本的 `ci_anya_dreambreaker`（舊 NI 原片，ver -2078）。 */
      burstCutin: 'ci_anya_dreambreaker',
      /* ══⚠⚠ **熔斷就是 OBE**（ver -731（-893 前用詞），Ray 定案）══════════════════════════
         -692 的註解寫成「對稱的失敗結局，**不是**同一件事」—— 那是錯的，已更正：
         聖徒化推滿與惡夢化抽乾**是同一個結局的兩個方向**，所以行為要一致：
           · 都用那一張 cut-in（`CI_Anya_OBE`）
           · 都會被「有人在等這一拍」的閘門**擋住**，等玩家做完那個動作才輪到它
             （SI：生命歸還的上滑 → `saintCriticalPending`；
              NI：夢境粉碎的上滑 → `niBurstPending`）
           · 沒有人在等就照常發生
         ⚠ 螢幕上的字是 **DREAM AWAKE**（ver -731，Ray 指定）——「熔斷」是講機制時的
           說法，玩家看到的是這個字。⚠ 全大寫是跟著同一場的鄰居走
           （NIGHTMARE INSTALL／MAXIMUM BURST／EXSECUTIŌ 都是大寫）——
           同一場裡混大小寫會讀成排版失誤。 */
      meltdownName: 'DREAM AWAKE',
      meltdownCutin: 'ci_anya_obe',
    },

    // 雙槍
    dualSeconds:         6,     // 破防模式時長（秒）。ver -474：4→6（Ray：「雙槍破防時間＋2秒」）

    // 聖徒化（受擊競賽爆發）
    // v18：由「回血計時器」改為「受擊推進計時器」。血條＝倒數槽；只有真正受擊才推進，
    //      推進到滿＝OBE（沒守住）；滿前把盤面點完＝Maximum Burst（贏了就跑）。
    //      Counter／Perfect 維持免傷、不推進。維持 16 宮格、期間敵攻擊更密集保持忙碌爽快。
    saintGrid:           16,    // v18：聖徒化盤面格數（維持 16，不再擴成 25）
    saintGridCols:       4,     // v18：聖徒化盤面每列格數
    saintAdvanceDivisor: 15,    // v18：一次「受擊」（挨大絕／按錯／反應超時）推進量＝playerMax/此值（≈+1 秒）
    saintBlockDivisor:   30,    // v18：一次「格擋（Defense）」推進量＝playerMax/此值（≈+0.5 秒）
    saintPassiveHealSec: 10,    // v18b：被動回血打底——無受擊時，從現存血量回滿約需秒數（受擊會額外加速）
    saintReactSecInSaint:5,     // 聖徒化「發動期間」延時懲罰放寬（秒）：v16
    saintNoAtkAfterCutinSec: 3, // 聖徒化 cut-in 撤下後，敵不發動大絕的秒數（v16）
    /* ⚠⚠ **這兩個已經沒有人讀了**（ver -688，Ray：「把 boss 一進夢魘或聖徒就猛攻的
       設定拿掉」）—— 聖徒化／惡夢化期間不再改敵人的大絕頻率。欄位留著當紀錄，
       日後要恢復就把 `saint.js` 那兩行 `setAssaultRate` 加回去。 */
    saintUltMinMs:       1200,  // v18：聖徒化期間敵大絕發動頻率下限（毫秒；越小越密集）
    saintUltMaxMs:       2600,  // v18：聖徒化期間敵大絕發動頻率上限（毫秒）
    saintComboStep:      1.0,   // 聖徒化每 combo 疊傷斜率（無上限）。reference 為 0.5；本專案調 1.0
                                //   使單場 16 擊累計 ≈211（>200 目標）。見 DECISIONS.md D4。
    saintLastHitRatio:   0.20,  // 結束前清盤 → 追加期間總傷害的 20%（MB 爆發；維持 reference）

    // 攻擊加倍 buff
    atkBuffSeconds:      3,     // 攻擊加倍時長（秒）——完美反擊後的**唯一**獎勵（ver -947）
    /* 船戰（飛行頁交棒的那一場）BR 窗口期間敵人多吃的成數（ver -947，Ray：
       「只要船戰敵都吃這個就好了」）。取代逐卡的 `dualBonus`：那是**場次**的
       性質不是怪的性質，寫成規則之後新增飛行遭遇不必記得補欄位。 */
    shipDualBonus:       0.2,

    /* ══⚠⚠⚠ **怪的等級 × 類型 × stage 加成**（ver -1582，Ray 定案）══════════════
       > 等級分 SABCDE：S 強力boss／A Boss／B 中boss／C 略強小怪／D 弱小怪／
       >   E 劇情敵（一概先套帝都賞金獵人數值）
       > 類型：速度型 攻擊頻率 3（hp 較低）／力量型 4（hp 中等）／
       >   防禦型 5（hp 高，**BR 統一增傷 50%**）／**無分類的由我手動設製**
       > 「怪的強度係數有**天生的等級加成**，還有**後天的 stage 加成**」

       ⚠⚠⚠ **卡上存的是絕對值**（§6.5.2 的鐵條：卡上寫絕對值就存絕對值）——
         這張表是**算基準的那一把尺**，不是執行期再乘一次。`tools/enemies_baseline.py`
         用它把 hp／attack／assaultEvery／boardGrids 算出來寫進卡；stage 加成才是
         執行期的（見下面 `stageCurve`）。
       ⚠ 沒有 `tier`／`atype` 的卡（`atype:''`）＝**Ray 手動設製**，基準工具一律跳過。

       **基準是量出來的，不是拍的**：素身（不算女主升級／雙槍九星／副武器改裝／護符）
       全對不失誤時，`dmgBase 3 ＋ 每連擊 0.2`（上限 20）＋ 暴擊（率與加傷都
       隨 `critCombo` 走，而 `critCombo` **每盤歸零**）⇒ 一輪盤面的累計期望傷害：

           9 格盤 ×5     ：35 ／ 86 ／150 ／214 ／279
           9,9,9,9,16   ：35 ／ 86 ／150 ／214 ／330   ← C 級
           9,9,9,16,16  ：35 ／ 86 ／150 ／266 ／381   ← 中 boss 以上（一輪 59 下）

       ⚠ ver -1878 起 HP／攻擊改由 `enemyBase` 連乘算出（見下），上面那條曲線留著當
         「力量型 HP 大約要打幾盤」的對照：E 100 ≈ 2 盤、C 220 ≈ 4 盤、B 340 ≈ 5 盤、
         A 510 ≈ 7 盤、S 760 ≈ 10 盤。 */
    enemyTier: {
      /* lv＝從 E 往上第幾級（HP／攻擊見 `enemyBase`）；grids＝盤面序列；
         stack＝BR 圈可不可以疊（1 開 0 關，**C 以下預設不疊**，Ray 指定）。
         ⚠ `D 以下不出 16 格`（Ray 指定）—— D／E 一律 9 格盤。 */
      /* ⚠⚠ **16 格不要太多**（ver -1582b，Ray：「不要太多 16 格，會降低速度感與
         爽快感」）：中 boss 以上 `9,9,9,16,16`、C 只有**最後一盤**出 16、
         D 以下完全不出（Ray 原話「999 16 16」「只有最後一盤出 16」）。 */
      /* ══⚠⚠⚠ **ver -1878 統一化：以 E 為基準往上連乘**（Ray：「以 E rank 攻擊力10,
         hp100為標準，往上疊加」→ 每升一級 HP×1.5、攻擊×1.2）══
         `lv` ＝ 從 E 往上數第幾級；HP／攻擊由 `enemyBase` 算（`tools/enemies_baseline.py`
         是唯一計算點，算完寫進卡上的絕對值）。**這裡不再寫 hp／atk**（鐵律 7）。
         ⚠ -1582 那一版 E 是「劇情敵，套帝都賞金獵人 200」、D 比 E 弱 —— 已推翻：
           現在 E 是最底層。 */
      S: { lv:5, grids:[9,9,9,16,16], stack:1, desc:i18nT('強力boss') },
      A: { lv:4, grids:[9,9,9,16,16], stack:1, desc:'Boss' },
      B: { lv:3, grids:[9,9,9,16,16], stack:1, desc:i18nT('中boss') },
      C: { lv:2, grids:[9,9,9,9,16],  stack:0, desc:i18nT('略強小怪') },
      D: { lv:1, grids:[9,9,9,9,9],    stack:0, desc:i18nT('弱小怪') },
      E: { lv:0, grids:[9,9,9,9,9],    stack:0, desc:i18nT('基準') },
    },
    /* ══ 等級的基準與級距（ver -1878，Ray 定案）══
       HP ＝ `hp × hpStep^lv × 類型 hpMul`（取到十位）；攻擊 ＝ `atk × atkStep^lv`（四捨五入）。
       ⇒ 力量型：E 100/10、D 150/12、C 220/14、B 340/17、A 510/21、S 760/25。 */
    enemyBase: { hp:100, atk:10, hpStep:1.5, atkStep:1.2 },
    /* `every` ＝攻擊頻率（秒）。卡上的 `assaultEvery` 是 `[下限,上限]`，
       這裡取 **±1**（所以速度型剛好是既有的 `[2,4]`，其餘往後推）。
       `hpMul` ＝那一型的血量係數（Ray：速度型較低／力量型中等／防禦型高）。
       `brBonus` ＝BR（雙槍破防）窗口期間多吃的傷害 —— 只有防禦型有（Ray：統一 50%）。 */
    /* ⚠ 鑰匙是 Ray 在 Excel 裡填的**代號**（ver -1584b）：**P 力量型／S 速度型／
       D 防禦型**。⚠⚠ `S` 是**速度型不是等級 S** —— 等級在 `tier` 那一欄，
       兩欄各自獨立（一隻可以是「等級 S 的速度型」）。 */
    enemyType: {
      S: { name:i18nT('速度型'), every:3, hpMul:0.8, brBonus:0    },
      P: { name:i18nT('力量型'), every:4, hpMul:1.0, brBonus:0    },
      D: { name:i18nT('防禦型'), every:5, hpMul:1.3, brBonus:0.5  },
    },
    /* ══⚠⚠ 後天的 stage 加成（ver -1584b，Ray：「stage 加成從 stage8 開始算，
       每升一個 stage ×1.025（因為目前有很多 stage 沒有戰鬥只有劇情）」）══
       **`hp` 與 `atk` 各乘 `k^(現在的 stage − from)`**（連乘，不是加法）——
       S8 ＝×1、S12 ＝×1.104、S20 ＝×1.345。
       ⚠⚠ **唯一計算點在 `enemy.setEnemy`**（鐵律 7）：卡上存的永遠是**基準值**
         （＝S8 的值），執行期才乘 —— 不要把加成烘進卡裡，那樣就分不出
         「這是基準還是已經加過」。
       ⚠ 卡上的 `stageScale` 是**這一隻吃多少**：1＝標準、0＝完全不吃
         （「無分類的由我手動設製」那幾張填 0，數值就永遠是卡上寫的）。
       ⚠ `k` 這個係數也印在 Excel 那一欄的表頭上（Ray 指定）——
         **改這裡，表頭下次 export 就跟著變**（`enemies_xlsx.py` 讀它，鐵律 7）。 */
    stageCurve: { from:8, k:1.025 },

    // 榴彈
    grenades:            1,     // 開局榴彈數
  },

  /* ------------------------------------------------------------------ *
   *  六、盤面序列（Schulte 方格）— 進階，通常不用動
   *  grid=格數, cols=每列幾格, interval=間隔時限(秒), hint=是否高亮下一格
   * ------------------------------------------------------------------ */
  boards: [
    { grid:9,  cols:3, interval:2.0, hint:true  },
    { grid:9,  cols:3, interval:2.2, hint:false },
    { grid:16, cols:4, interval:2.8, hint:false },
    { grid:16, cols:4, interval:3.0, hint:false },
    { grid:16, cols:4, interval:3.2, hint:false },
  ],

};

/* ⚠⚠⚠ **預載頁的時機與那一批載什麼，唯一準則在 CLAUDE.md 鐵律 13**（ver -1579）——
   那五條是 Ray 的原話。**這裡不重寫理由**：各支檔案各寫一份必然過期，
   而過期的理由沒有人會回頭看（-1578 就照著一段 -934 的舊註解做錯了一次）。
   下面只寫「**這張表是什麼**」。 */
export const HOME_IMG = {
  /* 主頁／讀取頁／挑戰（出擊整備）真的看得到的圖。
     ⚠⚠⚠ **`partner_` 前綴太寬**（ver -1356 收窄）：`partners` 現在也裝著**本篇**的
       搭檔（索拉娜／諾薇兒／安雅），而**挑戰的選人畫面只列 `challengePartners`**
       （蕾妮／馬季諾，§6.5.2）—— 那三張在首頁與挑戰**都看不到**，卻每次開機都抓
       （實測 Sorana 215 KB ＋ Nouvelle 138 KB ＋ Anya 201 KB ＝ **554 KB**）。
     ⇒ 改成**從 `challengePartners` 推**（鐵律 7：名單只有一份，日後改可選搭檔
       這裡自動跟上）。列死一份的話必然走鐘。 */
  prefixes: ['home_', 'weapon_', 'switch_'],               // logo ＋ 出擊整備的武器卡與切換 vfx
  keys: []                                                 // ver -3111：開機讀取頁不放說明者立繪（bootLoaderHost:false），芙蕾雅不再預載
                                                           // ver -3133：挑戰搭檔的立繪隨挑戰撤，不再 concat challengePartners
};

export const HOME_SFX = {
  /* 首頁那一批的音效白名單（鐵律 13 的第 1 條）。
     ⚠ 劇情那一批（`story.seSources()`）不在 `ASSETS`，由 main.js 另外併進來。 */
  prefixes: [],
  keys: [
    'se_general_click',   // 所有鈕
    'se_pageflip',        // 翻頁
    'sfx_startbt',        // 出陣鈕
    'sfx_start',          // 起始
  ],
};

export const ASSETS = {
  // ── 圖片 ──
  /* ⚠⚠ ver -1408：改指 **webp**（542→253 KB）。它在 `HOME_IMG` 的白名單裡＝
     **每一次冷開機都要付的成本**（鐵律 13），而且與團徽同一個連線池。
     ⚠ `index.html` 的 `apple-touch-icon` **照舊指 `.png`** —— iOS 的觸控圖示
       吃不了 webp，所以那張 PNG 是**還在用的**，不要收進 `_originals`。 */
  home_emblem:    "resources/background/tivot_emblem.webp?v=4cf38d5f",   // 主畫面徽記（含 THE IV ORDER OF TESTAMENT 弧字）
  enemy_faceless: "resources/enemy/saint_ug_giant.webp",   // 地下聖徒（UG=underground）；ver -2845（Ray 改設定成巨型聖徒：掙脫的宗教枷具＋鐵處女鐵面具＋粗頸）換 GPT 真 alpha 立繪。⚠ 亂入者 intruderEnemy 仍指舊的 saint_ug_ci.jpg（要不要跟著換待 Ray）
  cutin_saint:    "resources/partner/luna_ci_saint.jpg",   // 聖徒化 cut-in 暫代圖
  inspector_freya: "resources/inspector/freya_si_01.webp",
  /* Boss 戰（挑戰的槍之魔女）勝利結算評價者：璐娜莉亞（ver -471，Ray 交稿）——
     坐姿立繪逐**等第**差分（S/A 共用 smirk）。lose 仍是芙蕾雅，這五張只有打贏用。 */
  inspector_luna_smirk:    "resources/si/luna_si_seat_smirk.webp?v=ebd94af4",
  inspector_luna_n:        "resources/si/luna_si_seat_n.webp",
  inspector_luna_lookdown: "resources/si/luna_si_seat_lookdown.webp",
  inspector_luna_angry:    "resources/si/luna_si_seat_angry.webp?v=a9b48e9c",
  inspector_luna_hand:     "resources/si/luna_si_seat_hand.webp?v=b16230b4",
  enemy_witch:    "resources/enemy/gunwitch_boss_ci.jpg",   // 槍之魔女（Boss）內嵌立繪
  /* 尼莫（ver -1524，Ray 的 Stage10-A 稿：鏡湖出口前那一場）。
     ⚠⚠ **這張圖的用途是美術推斷的**（-1503 的交接寫著「接卡之前要 Ray 確認一句
       『它是不是尼莫的戰鬥立繪』」）—— 到現在還沒確認過。**不是的話換這一行就好。** */
  enemy_nemo:     "resources/enemy/man_nemo.webp",          // 尼莫（劇情戰）
  enemy_nemo_dream: "resources/enemy/man_nemo_dream.webp",   // 尼莫・夢境戰（12-21）
  enemy_nemo14: "resources/enemy/man_nemo14.webp?v=03323f2f",   // 14 歲尼莫（12-22）
  enemy_nemo_heavy: "resources/enemy/man_nemo_heavy.webp",
  enemy_nemo_saint: "resources/enemy/man_nemo_saint.webp",   // 聖徒尼莫（12-25，GPT nemo_saint_v1）
  enemy_anya_nightmareboss: "resources/si/anya_si_nightmareboss.webp",   // 安雅夢魘 Boss（12-25，動畫線交的立繪：雙紫燄翼）   // 重裝尼莫（12-23）
  enemy_anya_rampage: "resources/si/anya_si_rampage.webp?v=c46c0a0a",   // 暴走安雅（12-29，GPT：夢魘安雅＋desperate 的姿勢，A.L. 點頭）
  enemy_misha_onewing: "resources/enemy/man_misha_onewing.webp",   // 單翼米夏（12-30，GPT misha_onewing v14：單手捂臉、赤眼、紫炎單翼，A.L. 點頭）
  /* 米夏（ver -1957，Ray：「用 fight 當初始立繪」）—— 兩張是 SI 的 fight／ni 複製過來的（man 編碼）。
     `misha_attack` 是大絕的殘影彈出圖（`HITFX.misha_attack`），不是立繪。 */
  enemy_misha:    "resources/enemy/man_misha.webp?v=89c56bd8",
  enemy_misha_ni: "resources/enemy/man_misha_ni_body.webp?v=3063e67c",      // 聖徒化版（卡還沒用到，備著）
  misha_attack:   "resources/enemy/man_misha_attack_v2.webp?v=662f99b7",
  /* ══ 守墓者・不死者之龍（ver -1525；美術 -1501 交件、規格
     `resources/enemy/_tomb_mon_spec.md` §八～九）══
     ⚠ **四張圖 ＝ 四張卡**（Ray：「四張是同一隻，程式上算四隻，
       三隻追擊輪出，一隻留做決戰」）。
     ⚠ 新檔名不是同名覆蓋 ⇒ `ASSET_VER` 不必動（§5：新增比覆蓋安全）。 */
  enemy_gk_seal:   "resources/enemy/mon_gravekeeper_seal.webp?v=a94669c5",     // 聖印失效（追擊）
  enemy_gk_offset: "resources/enemy/mon_gravekeeper_offset.webp?v=46c05edc",   // 錯格重影（追擊）
  enemy_gk_many:   "resources/enemy/mon_gravekeeper_many.webp?v=e64d8c82",     // 數不清（追擊）
  enemy_gk_crypt:  "resources/enemy/mon_gravekeeper_crypt_wide.webp",    // 墓室胸腔（決戰）；12-06 換展翅新 A（1536×1024 橫式，單爪前探；舊 mon_gravekeeper_crypt.webp 留著沒刪）
  enemy_gk_seal_wide: "resources/enemy/mon_gravekeeper_seal_wide.webp",   // 聖印失效 新 IAR 的生成空間（1344×768，海螺）：新待機第 0 格（12-05 Ray：「把現有的I A R接上」）
  enemy_gk_seal_down: "resources/enemy/mon_gravekeeper_seal_down.webp",  // 倒地差分：被擊退、停頓期間殘留在那一格（ver -1701，chase.downArt）
  enemy_facelessgiant: "resources/enemy/saint_gt_ci.webp?v=2c191ece",   // 連戰第二隻：巨型聖徒（GT=giant）
  enemy_trainee:  "resources/enemy/saint_tr_neutral2.webp",   // 教學專用敵：訓練用聖徒（ver -2527 換新架勢；-2520 的直立姿勢 saint_tr_neutral 那一組不用了）
  enemy_dart_target: "resources/enemy/dart_timeattack.webp?v=df0a5635",   // 打靶場：固定立靶（ver -396）
  enemy_dart_counter: "resources/enemy/dart_counter.webp",   // 蕃茄人11號：杰羅的自動人型靶（ver -862，Ray 交件）
  /* 禍魘娜塔莉（ver -671，Ray 交件）＋惡夢化 cut-in。
     ⚠ cut-in 住在 `resources/CI/`（Ray 指定；-672 曾誤指 `partner/`）。 */
  enemy_natalia:  "resources/enemy/mon_natalia_neutral.webp",   // ver -2472：換成中立站姿（攻擊／待機 v3 都是從它生成的；舊的撲擊姿勢 mon_natalia.webp 劇情立繪還在用）
  /* ⚠⚠ `?v=2`：這兩張是**同名覆蓋**的（ver -689，Ray：「這兩個 CI 都有改」）——
     檔名沒變、內容變了，瀏覽器照樣拿舊的那一份（§5 的老坑，娜塔莉那一組踩過
     四版才查出來）。**一組要一起帶**，漏掉哪一張哪一張就被快取住。 */
  ci_anya_ni:     "resources/ci/ci_anya_nightmareinstall.webp?v=26b448f3",
  /* 索菈娜的三張 CI（ver -803，Ray 交件於 resources/CI/）——共鬥／上滑 bullets rain／
     被動。⚠ 目前是 jpg/png（美術交件格式），轉 webp 後改副檔名（§5 轉檔三步）。
     ⚠ 伙伴立繪先用她的 SI 佔位（本篇強配不經選人，整備頁才顯示；Ray 交專用選人圖再換）。 */
  partner_sorana:     "resources/si/sorana_si_front.webp?v=c4629a3a",
  /* ver -837：索菈娜 CI 整批轉 webp（2.0~2.5MB 的 1024×1536 PNG → 0.10~0.27MB）——
     戰鬥中 cut-in 解碼那一口就是手機卡頓的主嫌之一；原 PNG 留在原位給美術 session。 */
  /* 東方泊地・那一夜（ver -1557，Ray 交件）：安雅打瞌睡那一拍閃過的米夏注視。
     ⚠ 它**不是插圖**（`cg`）而是 `fx:'stare'` 那一支的素材 —— 一瞬的半透明脈動。 */
  ci_mishastare:      "resources/ci/ci_mishastare.webp",
  ci_mishastare_red:  "resources/ci/ci_mishastare_red.webp?v=249493f3",   // 夢魘米夏點錯的注視（12-18，同一張、紅眼；卡上 missStare）
  ci_misha_ni:        "resources/ci/ci_misha_ni.webp?v=407d39b1",      // 米夏 NI 發動（ver -1964；原檔 ci_misha_dreambreaker.png 在 _originals）
  ci_sorana_predator: "resources/ci/ci_sorana_predator_start.webp",   // ver -2033：動檔 _v7 的第 0 格（Ray 新原圖 predator1）；舊的 ci_sorana_predator.webp 已沒有人用
  ci_sorana_supply:   "resources/ci/ci_sorana_supply.webp?v=2fcb31ce",   // -820 過渡圖 → -837 webp
  /* 獵手的直覺（被動）發動的 CI：三張隨機輪播（ver -809，Ray 指定）——與三位女角的合擊圖。 */
  ci_sorana_roar_renna:    "resources/ci/ci_sorana_roar_renna.webp?v=a9c77259",
  ci_sorana_roar_anya:     "resources/ci/ci_sorana_roar_anya.webp?v=d80e6c3b",
  ci_sorana_roar_nouvelle: "resources/ci/ci_sorana_roar_nouvelle.webp?v=5c3f9605",
  ci_sorana_obe:           "resources/ci/ci_sorana_obe_start.webp",   // 飛刀耗盡：動檔 _v1 的第 0 格（ver -2051）；舊的 ci_sorana_obe.webp 已沒有人用
  /* 共鬥反擊的飛刀（ver -839，Ray 交件 weapon/dagger）：黑底光暈圖，畫面上走
     mix-blend-mode:screen（黑自然消失，同星芒那條的理由）。刀尖朝下＝畫的 +90°。 */
  vfx_dagger:         "resources/weapon/dagger.webp",
  vfx_shroud_strip:   "resources/enemy/fx/shroud_strip.webp?v=7ae507bf",   // 裹屍寡婦的裹屍布（ver -2917，GPT 出）
  vfx_bsplat_0:      "resources/enemy/fx/blood16/splat_00.webp",   // 鐵處女血濺（GPT 16 格，ver -2940）
  vfx_bsplat_1:      "resources/enemy/fx/blood16/splat_01.webp",
  vfx_bsplat_2:      "resources/enemy/fx/blood16/splat_02.webp",
  vfx_bsplat_3:      "resources/enemy/fx/blood16/splat_03.webp",
  vfx_bsplat_4:      "resources/enemy/fx/blood16/splat_04.webp",
  vfx_bsplat_5:      "resources/enemy/fx/blood16/splat_05.webp",
  vfx_bsplat_6:      "resources/enemy/fx/blood16/splat_06.webp",
  vfx_bsplat_7:      "resources/enemy/fx/blood16/splat_07.webp",
  vfx_brun_0:        "resources/enemy/fx/blood16/run_08.webp",
  vfx_brun_1:        "resources/enemy/fx/blood16/run_09.webp",
  vfx_brun_2:        "resources/enemy/fx/blood16/run_10.webp",
  vfx_brun_3:        "resources/enemy/fx/blood16/run_11.webp",
  vfx_brun_4:        "resources/enemy/fx/blood16/run_12.webp",
  vfx_brun_5:        "resources/enemy/fx/blood16/run_13.webp",
  vfx_brun_6:        "resources/enemy/fx/blood16/run_14.webp",
  vfx_brun_7:        "resources/enemy/fx/blood16/run_15.webp",
  vfx_silk_00:        "resources/enemy/fx/silk_bind/silk_00.webp",   // 蛛絲束（12-13 骨蕨懸刺者綑盤的絲皮，Gemini 九宮格黑底→亮度轉 alpha）
  vfx_silk_01:        "resources/enemy/fx/silk_bind/silk_01.webp",
  vfx_silk_02:        "resources/enemy/fx/silk_bind/silk_02.webp",
  vfx_silk_03:        "resources/enemy/fx/silk_bind/silk_03.webp",
  vfx_silk_04:        "resources/enemy/fx/silk_bind/silk_04.webp",
  vfx_silk_05:        "resources/enemy/fx/silk_bind/silk_05.webp",
  vfx_silk_06:        "resources/enemy/fx/silk_bind/silk_06.webp",
  vfx_silk_07:        "resources/enemy/fx/silk_bind/silk_07.webp",
  vfx_silk_08:        "resources/enemy/fx/silk_bind/silk_08.webp",
  vfx_bind_00:        "resources/enemy/fx/shroud_bind/bind_00.webp",   // 纏布（繃緊，GPT 九宮格，ver -2924）
  vfx_bind_01:        "resources/enemy/fx/shroud_bind/bind_01.webp",
  vfx_bind_02:        "resources/enemy/fx/shroud_bind/bind_02.webp",
  vfx_bind_03:        "resources/enemy/fx/shroud_bind/bind_03.webp",
  vfx_bind_04:        "resources/enemy/fx/shroud_bind/bind_04.webp",
  vfx_bind_05:        "resources/enemy/fx/shroud_bind/bind_05.webp",
  vfx_bind_06:        "resources/enemy/fx/shroud_bind/bind_06.webp",
  vfx_bind_07:        "resources/enemy/fx/shroud_bind/bind_07.webp",
  vfx_bind_08:        "resources/enemy/fx/shroud_bind/bind_08.webp",
  vfx_bone_00:        "resources/enemy/fx/skull_cairn_bones/bone_00.webp",
  vfx_bone_01:        "resources/enemy/fx/skull_cairn_bones/bone_01.webp",
  vfx_bone_02:        "resources/enemy/fx/skull_cairn_bones/bone_02.webp",
  vfx_bone_03:        "resources/enemy/fx/skull_cairn_bones/bone_03.webp",
  vfx_bone_04:        "resources/enemy/fx/skull_cairn_bones/bone_04.webp",
  vfx_bone_05:        "resources/enemy/fx/skull_cairn_bones/bone_05.webp",
  vfx_bone_06:        "resources/enemy/fx/skull_cairn_bones/bone_06.webp",
  vfx_bone_07:        "resources/enemy/fx/skull_cairn_bones/bone_07.webp",
  vfx_bone_08:        "resources/enemy/fx/skull_cairn_bones/bone_08.webp",
  vfx_bone_09:        "resources/enemy/fx/skull_cairn_bones/bone_09.webp",
  vfx_bone_10:        "resources/enemy/fx/skull_cairn_bones/bone_10.webp",
  vfx_bone_11:        "resources/enemy/fx/skull_cairn_bones/bone_11.webp",
  vfx_bone_12:        "resources/enemy/fx/skull_cairn_bones/bone_12.webp",
  vfx_bone_13:        "resources/enemy/fx/skull_cairn_bones/bone_13.webp",
  vfx_bone_14:        "resources/enemy/fx/skull_cairn_bones/bone_14.webp",
  vfx_bone_15:        "resources/enemy/fx/skull_cairn_bones/bone_15.webp",
  vfx_bone_16:        "resources/enemy/fx/skull_cairn_bones/bone_16.webp",
  se_soranacounter:    "resources/audio/se/se_soranacounter.m4a",     // 飛刀射出（ver -839）
  se_soranacounterhit: "resources/audio/se/se_soranacounterhit.m4a",  // 飛刀命中
  se_glasscrack:       "resources/audio/se/se_glasscrack.m4a",        // 破防/ovk 裂紋輻射（ver -839）
  se_crypt_glassbreak: "resources/audio/se/se_crypt_glassbreak_1.m4a",   // 墓穴突襲的爆碎（12-07 ElevenLabs）；12-08 Ray「碎棺換音效 用墓襲的爆裂音效跟碎」＝上棺碎裂也用它（coffinseal）
  /* 夢境粉碎（ver -674，Ray 交件）：惡夢化期間上滑的那一發。 */
  ci_anya_dreambreaker: "resources/ci/ci_anya_dreambreaker.webp?v=5b660d7e",   // ver -702：Ray 又換了一版（ver -2036 改回：那段動檔是 NI 的，DB 另外做；ci_anya_dreambreaker_start.webp 目前沒人用）
  /* 惡夢化熔斷（ver -692，Ray 交件 `CI_Anya_OBE`）：倒數槽抽乾的那一結局。 */
  ci_anya_obe:    "resources/ci/ci_anya_obe.webp?v=f8337149",
  /* stage7・養息之間那一拍（ver -922，Ray 的稿：安：CI_Anya_scared）。 */
  ci_anya_scared: "resources/ci/ci_anya_scared.webp",
  /* 明晰之夢（ver -681 交件／-682 定中文名）：安雅的被動 —— HP≤30% 普攻加倍 5 秒。 */
  ci_anya_lucid:  "resources/ci/ci_anya_luciddream.webp?v=773af9dd",   // ver -708：Ray 換了一版（同名覆蓋 → 必掛 ?v，§5）
  /* 賞金獵人（ver -375）：戰鬥立繪＝對話立繪的 `attack` 那張（去背，配 `bg` 用）。 */
  /* ⚠⚠ **ver -975 修**（Ray 回報「賞金獵人戰中的敵人圖不見了」）：那 18 張 NPC 立繪
     ver -955 搬進 `resources/SI/NPC/` 時**這一條漏改**，於是這張圖一直是 404 ——
     而畫面上沒有任何錯誤訊息（同 -955 抓到的那一批）。
     ⚠ 它與 `speakers.js` 的 `ART.hunter.expr.attack` 是**同一張圖**（對話立繪借來當
       敵人立繪），那邊 -955 已經改對了，只有 ASSETS 這一份留在舊路徑。
     ⚠ 自檢法：把 config 裡所有 `"resources/…"` 字串抓出來逐個 `test -f` ——
       這一次全檔只有這一條是壞的。 */
  enemy_guild_hunter: "resources/enemy/npc_guildhunter_neutral.webp",   // ver -2854：戰鬥用中立立繪（敵人線 11-21：GPT 真 alpha，左輪已瞄準鏡頭）；劇情立繪 resources/si/npc/npc_guildhunter_si*.webp 不動
  /* 東方泊地的賞金獵人（ver -1375 交件）。⚠ 與帝都那一隻不同：那一張是把**對話立繪**
     借來當戰鬥圖，這一張是**專門畫的敵人圖**，所以它與 `NPC_ep_SI_bounty`（對話用）
     是兩張不同的圖 —— 不要互相借。 */
  enemy_bounty_ep: "resources/enemy/man_bounty_ep.webp",
  /* 聖索菲亞的惡棍六人（ver -1787，數值走賞金獵人，見 enemies.js 的 thug_*）。 */
  enemy_thug_pistol:  "resources/enemy/man_thug_pistol.webp",
  enemy_thug_rifle:   "resources/enemy/man_thug_rifle.webp",
  enemy_thug_dual:    "resources/enemy/man_thug_dual.webp",
  enemy_thug_shotgun: "resources/enemy/man_thug_shotgun.webp?v=504d26bc",
  enemy_thug_lookout: "resources/enemy/man_thug_lookout.webp",
  enemy_thug_boss:    "resources/enemy/man_thug_boss.webp",
  /* 惡棍四場的群戰圖（ver -1835，美術 9f030e84）：大門口＝馬車掩體、其餘＝木桶木箱。 */
  enemy_manu:         "resources/si/npc/ssophia_si_manu_draw.webp",   // ver -1793：沙龍的馬努（借立繪）
  /* ══⚠⚠ 北方泊地城鎮戰的雜怪（ver -596，Ray 指定四隻隨機出）＋教堂的 Boss（祭壇獸）══
     ⚠⚠ **一定要放在 `resources/enemy/` 底下，不可以留在 `_drafts`**（ver -595，
       Ray 回報「手機端讀不到怪的圖」）：靜態空間（GitHub Pages）跑的是 Jekyll，
       **底線開頭的檔案與資料夾整個被忽略**，而 `_drafts` 還正好是 Jekyll 的保留字
       —— 本機的 dev server 照給，線上一律 404，所以只有手機（吃線上版）看不到。
       ⚠ 順手補了根目錄的 `.nojekyll`（那才是根治：以後任何底線路徑都不會消失），
         但**草稿還是不要直接引用** —— `_drafts` 的意思就是「還沒選定」。 */
  enemy_np_candletower:    "resources/enemy/mon_relic_candletower.webp?v=d3ea7ec1",
  enemy_np_candlepenitent: "resources/enemy/mon_relic_candlepenitent.webp?v=c5142b92",
  enemy_np_coralman:       "resources/enemy/mon_sea_coralman.webp?v=754847d3",
  enemy_np_reassembled:    "resources/enemy/mon_relic_reassembled.webp?v=442fb824",
  /* ⚠ 美術把 `mon_beast_altar` 更名成 `mon_beast_reliquary`（ver -928 才發現）——
     舊檔名一直指著一個不存在的檔案＝北泊教堂 Boss 沒有立繪，而**畫面上不會有錯誤訊息**。
     自檢：把 config 裡所有 resources 路徑抓出來逐個 `test -f`（同 §5 的同名覆蓋自檢）。 */
  /* ⚠⚠ ver -1849 更正上面那段（Ray：「背負祭壇者的圖也錯很久了，不知為何用了熊的圖」）：
     **不是改名，是兩隻不同的怪** —— `mon_beast_altar`（背上扛著教堂的祭壇獸＝背負祭壇者）在
     ver -919（58533b9d）被刪掉，-928 把它誤判成「更名為 reliquary」，於是背負祭壇者一直借聖匣熊的圖。
     已從 git（fc0ba3a2）原樣放回 `mon_beast_altar.webp`。聖匣熊照舊給 `enemy_sv_reliquary`。 */
  enemy_np_boss: "resources/enemy/mon_beast_altar.webp?v=2e3ff58b",
  enemy_canyon_colossus: "resources/enemy/mon_canyon_colossus_dark.webp",   // 卡耶爾谷底 Boss（ver -2160）
  enemy_canyon_censer: "resources/enemy/mon_canyon_censer_dark.webp",   // 卡耶爾 香爐蠍 單隻（ver -2631）
  enemy_canyon_houndbeast: "resources/enemy/mon_canyon_houndbeast.webp",   // 卡耶爾 餓獸 單隻（ver -2631）
  enemy_canyon_bellmite: "resources/enemy/mon_canyon_bellmite_dark.webp",   // 卡耶爾 鐘殼蟲 單隻（ver -2631）
  enemy_canyon_chainhound: "resources/enemy/mon_canyon_chainhound_dark.webp",   // 卡耶爾 鎖鏈餓犬 單隻（ver -2631）
  enemy_canyon_lanternimp: "resources/enemy/mon_canyon_lanternimp_dark.webp",   // 卡耶爾 提燈小鬼 單隻（ver -2631）
  enemy_canyon_crawler: "resources/enemy/mon_canyon_crawler_dark.webp",   // 卡耶爾 爬行朝聖者 單隻（ver -2631）
  /* 教堂那一場之後的真 BOSS：**瓦礫中生出的紫黑之爪**（ver -595（-893 前用詞），Ray：「boss 圖為
     TheClaws」）。⚠ 這一張是**連背景一起畫的整張戰鬥圖**（規格見
     `resources/background/_boss_claw_spec.md`）—— 所以敵人卡**不給 `bg`、不給
     `fit.contain`**，走預設的 cover 滿版；那兩個是給去背立繪配背景用的。 */
  enemy_np_claws: "resources/enemy/mon_np_anyawings.webp",   // ver -2524：紫黑之爪換成瓦礫中安雅的光翼（舊 theclaws.webp 不用了）
  /* 夏爾村村內戰（ver -802，Ray 交稿）—— 敵人卡見 script/enemies.js 的 sv_*。
     ⚠ bear／stag 目前仍是 **.png**（美術尚未去背轉 webp）：先指 .png 讓它載得出來，
       轉檔後把副檔名改成 .webp（同 §5 的轉檔三步）。其餘四張已是 webp。 */
  enemy_sv_beast_organ:   "resources/enemy/mon_beast_organ.webp?v=868d4069",
  enemy_sv_stag:          "resources/enemy/mon_stag_nightmare.webp?v=f0940269",   // ver -845：2.4MB PNG → webp（手機發燙/圖讀不出來的調查）
  enemy_sv_beast_shackle: "resources/enemy/mon_beast_shackle.webp?v=3f7e0727",
  enemy_sv_bear:          "resources/enemy/mon_bear_nightmare.webp?v=8b9715dd",   // 同上
  enemy_sv_reliquary:     "resources/enemy/mon_beast_reliquary.webp?v=9e728c27",
  /* ══ 夏爾森林野生怪（ver -862，卡在 script/enemies.js 的 sf_ 系列）══
     ⚠ 夜間的熊骸/鹿骸**沿用 enemy_sv_bear／enemy_sv_stag**（同一張圖一個鍵，鐵律 7）。 */
  enemy_sf_lynx:      "resources/enemy/mon_shinierforest_lynx_neutral.webp",   // ver -2495：換中立站姿（攻擊／延時從它生成；中立待機美術在剪）
  enemy_sf_snake:     "resources/enemy/mon_shinierforest_snake_neutral.webp",   // ver -2498：換中立站姿（中立待機美術在剪）
  enemy_sf_hog:       "resources/enemy/mon_shinierforest_hog_neutral.webp",     // ver -2498：換中立站姿（中立待機美術在剪）
  enemy_sf_tiger:     "resources/enemy/mon_shinierforest_tiger_neutral.webp",   // ver -2493：換中立站姿（攻擊／延時動畫都是從它生成的；舊的撲擊姿勢待機 idle_v2 暫時沒有對應）
  enemy_sf_deer:      "resources/enemy/mon_shinierforest_deer.webp",
  enemy_sf_bear_husk: "resources/enemy/mon_bear_husk.webp?v=c5b1b887",
  enemy_sf_stag_rot:  "resources/enemy/mon_stag_rot_neutral.webp",   // ver -2620：換中立站姿（攻擊動畫是用它生成的；TO_CODE_attack 11-10）。⚠ 這張目前沒有待機
  enemy_sf_deer_nightmare: "resources/enemy/mon_shinierforest_deernightmare.webp",   // 鹿主變異（ver -870，G 稿）

  /* ══ 木雅克神殿的怪（ver -919，Ray 交表）══ 圖是 Ray 交的 PNG，這一版轉成 webp
     （原 PNG 進 `resources/_originals/enemy/`，§5 的三步）。
     ⚠ `mon_beast_bonemaw`（覆骨者）ver -920 補進庫（Ray），已放回刷怪池。 */
  enemy_ruins_bonemaw:           "resources/enemy/mon_beast_bonemaw.webp?v=3",
  enemy_ruins_bellreacher:       "resources/enemy/mon_relic_bellreacher.webp",
  enemy_ruins_halo_ring:         "resources/enemy/mon_halo_ring.webp?v=3",
  enemy_ruins_heartripper:       "resources/enemy/mon_relic_heartripper.webp",
  enemy_ruins_bellwalker:        "resources/enemy/mon_relic_bellwalker.webp",
  enemy_ruins_saint_prison:      "resources/enemy/mon_saint_prison.webp",
  enemy_ruins_saint_inspector:   "resources/enemy/mon_saint_inspector.webp",
  enemy_ruins_saint_thug:        "resources/enemy/mon_saint_thug.webp",
  enemy_ruins_saint_temperance:  "resources/enemy/mon_saint_temperance.webp",
  enemy_ruins_temperance_spawn:  "resources/enemy/mon_saint_temperance_spawn.webp",   // 節制者分離怪（ver -2970）
  enemy_ruins_temperance_spawn2: "resources/enemy/mon_saint_temperance_spawn2.webp",   // 節制者分離怪二・爬行型（ver -2985）
  enemy_ruins_temperance_spawn3: "resources/enemy/mon_saint_temperance_spawn3.webp",   // 節制者分離怪三・頭紗修女型（ver -2985）

  /* ══⚠⚠⚠ 王座徘徊者（ver -1343，Ray 交件指派）══════════════════════════════
     貝利薩爾那一段的龍。**三張是同一隻的三個階段**，不是三隻怪 ——
     古城裡（追逐）`shackled` → 逼進王座廳 `unsealed` → 空中戰 `ascendant`。
     ⚠⚠ **Ray 指名的是 v1 那一輪的草稿**（原本住 `resources/enemy/_drafts/dragon/`，
       ver -1343 搬出來變成正式素材；v2／v3 留在草稿區）——**不是** -1118 定案的
       `mon_dragon_throne_{dormant,awakened,roar}`。那三張仍在庫裡沒有人用。
       規格與兩輪的來龍去脈見 `resources/enemy/_dragon_spec.md`。
     ⚠ 這是他說的「**先用**這個」⇒ 日後換圖只要改這三行；卡與腳本不必動。 */
  /* ⚠⚠⚠ `?v=2`（ver -1450，§5 的 -650）：這兩張是**同名覆蓋**（美術重切，
     Ray：「未封印形態的龍立繪翅膀被裁掉」）—— 不掛版號的話瀏覽器照樣拿舊的那一份，
     而**畫面上不會有任何錯誤訊息**，症狀只是「翅膀還是被切掉的」。
     ⚠ 立繪這條路的路徑是**手寫字串**，所以直接把 `?v=` 打進去（背景才走 ASSET_VER）。 */
  enemy_bl_dragon_chase:  "resources/enemy/mon_dragon_v1_shackled.webp?v=19baca48",
  enemy_bl_dragon_throne: "resources/enemy/mon_dragon_v1_unsealed_wide.webp",   // 12-03 換新 A（翅膀完整、1536×1024；舊 unsealed 那張留著沒刪）
  enemy_cap_mage:         "resources/si/npc/mage_si_threat.webp",   // ver -2117：碼頭戰愛里歐（Ray 指定用 threat 立繪）
  /* 第三型態（空中戰第一形態，ver -1418 接線、**-1424 圖到了**）：
     美術去背完交的是 `mon_dragon_v1_flight.webp`（1536×1024，真 alpha：
     全透 48.6%／半透 10.0%）—— 這一格改指它。 */
  /* ══⚠⚠ **空中戰的兩階，對應美術 ver -1414 那張表**（-1427 確認）══
       階 3　開場 ～ HP 50%　→ `enemy_bl_dragon_front` ＝ `mon_dragon_v1_flight`（正面飛行）
       階 4　HP ≤ 50%　　　 → `enemy_bl_dragon_sky`　 ＝ `mon_dragon_v1_ascendant`（立姿）
     ⚠ 美術那張交接單寫「`enemy_bl_dragon_sky` 改指新的那一張」——那是**假設空中戰
       只有一張卡**。ver -1419 的 `morph` 是**兩張卡**：`bl_sky` 這一場的敵人是
       `bl_dragon_front`，打到 50% 由卡上的 `morph` 換成 `bl_dragon_sky`。
       **對應的圖完全一樣，只是鑰匙分兩支** —— 不要照字面把 sky 改指 flight，
       那會變成兩階都是同一張。 */
  enemy_bl_dragon_front:  "resources/enemy/mon_dragon_v1_flight.webp",
  enemy_sky_twinwyvern: "resources/enemy/mon_sky_twinwyvern.webp?v=8b23a136",   // 雙頭翼龍（ver -2268）
  enemy_sky_boneray: "resources/enemy/mon_sky_boneray.webp?v=534952bb",   // 骨刺飛鰩（ver -2268）
  enemy_sky_ribwhale: "resources/enemy/mon_sky_ribwhale.webp?v=a77e60f0",   // 浮空骨鯨（ver -2268）
  enemy_tree_dragon_low: "resources/enemy/mon_tree_dragon_low.webp",
  enemy_tree_dragon_lift: "resources/enemy/mon_tree_dragon_lift_slim.webp?v=609e235f",   // 樹寄生龍二番戰（升降梯平台，攀在邊緣）：A 造型細手版（12-15 A.L.「換上去」）
  se_enemy_dragonroar: "resources/audio/se/se_enemy_dragonroar.mp3",   // 樹寄生石龍主動攻擊（衝出那一刻，ver -2450）   // 樹寄生石龍（地下古城空戰，ver -2444）：從下方仰看、頭朝右
  enemy_sky_mawbat: "resources/enemy/mon_sky_mawbat.webp?v=ae6570e7",   // 裂口巨蝠（ver -2268）
  enemy_sky_eyemoth: "resources/enemy/mon_sky_eyemoth.webp?v=9c313139",   // 千眼巨蛾（ver -2268）
  enemy_sky_eelswarm: "resources/enemy/mon_sky_eelswarm.webp?v=be0d5d2f",   // 飛鰻群（ver -2268）
  enemy_sky_gasjelly: "resources/enemy/mon_sky_gasjelly.webp?v=905c019e",   // 氣囊水母獸（ver -2268）
  enemy_sky_armorcrab: "resources/enemy/mon_sky_armorcrab.webp?v=b14e80f8",   // 甲殼飛鱟（ver -2268）
  enemy_sky2_spine: "resources/enemy/mon_sky2_spine.webp",   // 骨脊長帶（ver -2268）
  enemy_sky2_maskbanner: "resources/enemy/mon_sky2_maskbanner.webp",   // 面具長幡（ver -2268）
  enemy_sky2_ringchain: "resources/enemy/mon_sky2_ringchain.webp",   // 懸環長鏈（ver -2268）
  enemy_sky2_mouthpillar: "resources/enemy/mon_sky2_mouthpillar.webp",   // 群口之柱（ver -2268）
  enemy_sky2_facecrown: "resources/enemy/mon_sky2_facecrown.webp",   // 人面花冠（ver -2268）
  enemy_sky2_eyeveil: "resources/enemy/mon_sky2_eyeveil.webp",   // 眼之幕（ver -2268）
  enemy_sky2_rift: "resources/enemy/mon_sky2_rift.webp",   // 天之裂隙（ver -2268）
  enemy_sky2_maw: "resources/enemy/mon_sky2_maw.webp",   // 無面巨首（ver -2268）
  /* 空戰側面飛行圖（ver -2471，Ray：「把空中戰的敵人全部畫成側面飛行圖」；美術 6468d3ce，1536×1024 橫式、頭朝左）。
     ⚠ 另開 *_side 鍵、不改舊鍵：舊檔還有別人在用（飛行頁的王座徘徊者 sprite 就是 enemy_bl_dragon_front 那張）。 */
  enemy_sky_twinwyvern_side: "resources/enemy/mon_sky_twinwyvern_side.webp",
  enemy_uglake_rootgnat_side: "resources/enemy/mon_uglake_rootgnat_side.webp",   // 吸根蚊（地下湖，12-12 測試卡 test_rootgnat）
  enemy_uglake_saccrown_side: "resources/enemy/mon_uglake_saccrown_side.webp",   // 囊冠飛魘（地下湖，12-13 測試卡 test_saccrown）
  enemy_uglake_fireflyqueen_side: "resources/enemy/mon_uglake_fireflyqueen_side.webp",   // 螢光蟲后（地下湖，12-13 測試卡 test_fireflyqueen；靜態＝I 第 0 格）
  enemy_uglake_barkwasp_side: "resources/enemy/mon_uglake_barkwasp_side.webp",   // 樹皮巢蜂（地下湖，12-13 測試卡 test_barkwasp）
  enemy_uglake_spider_front: "resources/enemy/mon_uglake_spider_front.webp",   // 骨蕨懸刺者（地下湖正面、爬牆，12-13 測試卡 test_spider）
  enemy_uglake_sewnwing_side: "resources/enemy/mon_uglake_sewnwing_side.webp?v=0c5a8285",   // 縫翅刃蟲（地下湖 3D 飛行怪，12-14 暫用卡：靜態側面圖）
  enemy_uglake_hornbeetle_side: "resources/enemy/mon_uglake_hornbeetle_side.webp",   // 根角鞘翅甲（地下湖類蟲第二批，12-14 暫用卡）
  enemy_uglake_tailhawk_side: "resources/enemy/mon_uglake_tailhawk_side.webp",   // 長軀蜓（地下湖類蟲第二批，12-14 暫用卡）
  enemy_uglake_budlantern_side: "resources/enemy/mon_uglake_budlantern_side.webp",   // 燈籠蠟蟬（地下湖類蟲第二批，12-14 暫用卡）
  enemy_uglake_sicklearm_side: "resources/enemy/mon_uglake_sicklearm_side.webp?v=16379145",   // 鐮臂掠飛者（地下湖 3D 飛行怪，12-14 暫用卡：靜態側面圖）
  enemy_uglake_swarmling_side: "resources/enemy/mon_uglake_swarmling_side.webp?v=c2c3d1f9",   // 群飛蟲（地下湖 3D 飛行怪，12-14 暫用卡：靜態側面圖）
  fx_babywasp_curl_0: "resources/enemy/fx/babywasp_curl/curl_0.webp",   // 樹皮巢蜂 D／M 射出的蜷縮小蜂（12-13，Gemini 九宮格去白底）
  fx_babywasp_curl_1: "resources/enemy/fx/babywasp_curl/curl_1.webp",
  fx_babywasp_curl_2: "resources/enemy/fx/babywasp_curl/curl_2.webp",
  fx_babywasp_curl_3: "resources/enemy/fx/babywasp_curl/curl_3.webp",
  fx_babywasp_curl_4: "resources/enemy/fx/babywasp_curl/curl_4.webp",
  fx_babywasp_curl_5: "resources/enemy/fx/babywasp_curl/curl_5.webp",
  fx_babywasp_curl_6: "resources/enemy/fx/babywasp_curl/curl_6.webp",
  fx_babywasp_curl_7: "resources/enemy/fx/babywasp_curl/curl_7.webp",
  enemy_sky_boneray_side: "resources/enemy/mon_sky_boneray_side.webp",
  enemy_sky_ribwhale_side: "resources/enemy/mon_sky_ribwhale_side.webp",
  enemy_sky_mawbat_side: "resources/enemy/mon_sky_mawbat_side.webp",
  enemy_sky_eyemoth_side: "resources/enemy/mon_sky_eyemoth_side.webp",
  enemy_sky_eelswarm_side: "resources/enemy/mon_sky_eelswarm_side.webp",
  enemy_sky_gasjelly_side: "resources/enemy/mon_sky_gasjelly_side.webp",
  enemy_sky_armorcrab_side: "resources/enemy/mon_sky_armorcrab_side.webp",
  enemy_sky2_spine_side: "resources/enemy/mon_sky2_spine_side.webp",
  enemy_sky2_maskbanner_side: "resources/enemy/mon_sky2_maskbanner_side.webp",
  enemy_sky2_ringchain_side: "resources/enemy/mon_sky2_ringchain_side.webp",
  enemy_sky2_mouthpillar_side: "resources/enemy/mon_sky2_mouthpillar_side.webp",
  enemy_sky2_facecrown_side: "resources/enemy/mon_sky2_facecrown_side.webp",
  enemy_sky2_eyeveil_side: "resources/enemy/mon_sky2_eyeveil_side.webp",
  enemy_sky2_rift_side: "resources/enemy/mon_sky2_rift_side.webp",
  enemy_sky2_maw_side: "resources/enemy/mon_sky2_maw_side.webp",
  enemy_serpent_side: "resources/enemy/mon_serpent_side_v2.webp",   // ver -2479：重畫長尾版（Ray：原圖身體太短）
  enemy_centipi_side: "resources/enemy/mon_centipi_side.webp",
  enemy_pirate_side: "resources/enemy/mon_pirateship_side_v2.webp",
  enemy_pirate_n1_side: "resources/enemy/mon_pirateship_n1_side.webp",   // ver -2859：空賊船 8 艘（空戰動畫副理 TO_CODE_pirateships.md，Ray 11-21「除了9都可以用」）；各開一張卡還是同卡隨機抽外觀 Ray 未定
  enemy_pirate_n2_side: "resources/enemy/mon_pirateship_n2_side.webp",
  enemy_pirate_n3_side: "resources/enemy/mon_pirateship_n3_side.webp",
  enemy_pirate_n4_side: "resources/enemy/mon_pirateship_n4_side.webp",
  enemy_pirate_n5_side: "resources/enemy/mon_pirateship_n5_side.webp",
  enemy_pirate_n6_side: "resources/enemy/mon_pirateship_n6_side.webp",
  enemy_pirate_n8_side: "resources/enemy/mon_pirateship_n8_side.webp",   // ver -2487：重畫加 9 門側舷砲（Ray：原圖沒畫側舷砲）
  enemy_pirate_n9_side: "resources/enemy/mon_pirateship_n9_side.webp",    // ver -2879 新四宮格 3 號：細長快船（銅殼、三斜桅、雙螺旋槳）
  enemy_pirate_n10_side: "resources/enemy/mon_pirateship_n10_side.webp",  // ver -2879 新四宮格 4 號：鐵甲蒸汽巡防艦（單煙囪、兩排砲門）
  enemy_bl_dragon_front_side: "resources/enemy/mon_dragon_v1_flight_side.webp",
  enemy_bl_dragon_front_top1: "resources/enemy/mon_dragon_v1_flight_top_1.webp",   // 一般態 M 衝撞劃過的俯視圖（兩張輪播＝飄帶鐵鍊快飄，12-03）
  enemy_bl_dragon_front_top2: "resources/enemy/mon_dragon_v1_flight_top_2.webp",
  enemy_bl_dragon_sky:    "resources/enemy/mon_dragon_v1_ascendant_wide.webp",   // 12-03 換寬幅 A（GPT 重出、翅膀完整、無碎石，1536×1024）；舊直式 mon_dragon_v1_ascendant 留著沒刪
  /* 王座徘徊者的放光音（ver -1351，Ray：「音效用 enemy_firebeam」）。
     ⚠⚠ 它**放在 `bgm/` 資料夾而且還是 `.mp3`** —— 那是 SE，照 §6.6 應該是
       `se/se_enemy_firebeam.m4a`。**我沒有搬**（搬檔要走 `tools/audio_reorg.py`，
       而且那是 Ray 放的位置）—— 已回報；搬了之後只要改這一行。 */
  em_firebeam:      "resources/audio/se/se_enemy_firebeam.mp3",   // ver -1866：檔已在 se/，舊路徑 404
  /* ⚠ 放光的音效（ver -1449，Ray：「音效用 se_enemy_holyburst」）——
     取代 -1351 起沿用的 `em_firebeam`。⚠ 它走 `playCue` 的把手（有頭有尾、收得掉），
     不是 `HITFX[].se`（那張表是一次性受擊音，combat 會直接播到底）。
     ⚠⚠ **`tuning.fileGain` 還沒量**：沒有那一列＝增益 1 ＝以母帶響度播出（§6.6）。 */
  se_enemy_holyburst: "resources/audio/se/se_enemy_holyburst.mp3",

  /* ══ 聖遺物系 10 隻 —— **先註解著，開峽谷的時候再放**（ver -934，Ray 定案）══
     卡已經備好（`script/enemies.js` 的 `relic_*`），圖也已經入庫。
     ⚠ 這是**內容**的決定（那一段還沒開），不是效能的決定 —— `ASSETS` 登記路徑
       本身不載任何位元組（見上面古墓那一段）。
     ⚠⚠ 要放回來時**這一段與戰鬥卡兩邊一起改**：只放這裡＝`asset()` 查得到但沒人用；
       只接戰鬥卡＝`asset()` 回空字串、怪沒有立繪，**而且畫面上不會有任何錯誤訊息**
       （-929 那隻教堂 Boss 踩過）。
     ⚠⚠ ver -1849：**已放回來** —— 羅賽爾廢城的野怪池（-1839 `dm_relic_*`）用的就是這十隻，
       而這一段一直註解著 ⇒ 廢城的野怪全部沒有立繪（Ray：「廢城的野怪圖都沒接好」）。 */
  enemy_relic_mirrorchoir:   "resources/enemy/mon_relic_mirrorchoir.webp",
  enemy_relic_bellows:       "resources/enemy/mon_relic_bellows.webp",
  enemy_relic_confessional:  "resources/enemy/mon_relic_confessional.webp",
  enemy_relic_hourglass:     "resources/enemy/mon_relic_hourglass.webp",
  enemy_relic_keyward:       "resources/enemy/mon_relic_keyward.webp",
  enemy_relic_lectern:       "resources/enemy/mon_relic_lectern.webp",
  enemy_relic_censerlung:    "resources/enemy/mon_relic_censerlung.webp",
  enemy_relic_veilhands:     "resources/enemy/mon_relic_veilhands.webp",
  enemy_relic_wheelpsalm:    "resources/enemy/mon_relic_wheelpsalm.webp",
  enemy_relic_chalice:       "resources/enemy/mon_relic_chalice.webp",

  /* ══ 伊甸古墓 26 隻 ＋ 王座間 2 隻（ver -1578）══ 卡在 `script/enemies.js`；
     圖的清單來源 `resources/enemy/_enemy_card_intake.md`。
     ⚠⚠⚠ **`ASSETS` 只是「這個鍵的檔在哪」，登記本身不載任何位元組**（鐵律 7）。
       圖由**用到它的那個畫面**自己載：進探索地圖時由 `town` 那道門背景預熱
       （`modules/town.js` 的 `warmEnemies` —— 名單是從 `wildSpawn`／`acts`／
       `chase.battles` **算出來**的，不是列出來的），戰鬥當下由
       `enemy.loadEnemyPortrait` 現抓。
     ⚠ 這 28 隻**還沒有任何戰鬥卡或刷怪池指到**（`config.battles`／`wildSpawn`
       一個字沒動）⇒ 現在遇不到，也因此一張都不會被預熱。接進去那一刻兩邊就通了。 */
  enemy_arch_warden:             "resources/enemy/mon_arch_warden.webp?v=69358667",
  enemy_sarcoph_crawler:         "resources/enemy/mon_sarcoph_crawler.webp?v=427145a4",
  enemy_slab_creeper:            "resources/enemy/mon_slab_creeper.webp?v=ae03c6f8",
  enemy_kneeling_penitent:       "resources/enemy/mon_kneeling_penitent.webp?v=df4ac8d2",
  enemy_chain_hanged:            "resources/enemy/mon_chain_hanged.webp?v=dfaaae52",
  enemy_iron_maiden:             "resources/enemy/mon_iron_maiden.webp?v=e0797afd",
  enemy_ossuary_rats:            "resources/enemy/mon_ossuary_rats.webp?v=7117d6e6",
  enemy_ossuary_wheel:           "resources/enemy/mon_ossuary_wheel.webp?v=afde9cd5",
  enemy_choir_organ:             "resources/enemy/mon_choir_organ.webp?v=15a645f4",
  enemy_choir_pale:              "resources/enemy/mon_choir_pale.webp?v=177e606d",
  enemy_bellfounder:             "resources/enemy/mon_bellfounder.webp?v=996b6674",
  enemy_grave_censer:            "resources/enemy/mon_grave_censer.webp?v=853df80f",
  enemy_candelabra_fiend:        "resources/enemy/mon_candelabra_fiend.webp?v=bedacbdc",
  enemy_reliquary_hand:          "resources/enemy/mon_reliquary_hand.webp?v=9216bd5c",
  enemy_spiral_veil:             "resources/enemy/mon_spiral_veil.webp?v=2418f6c6",
  enemy_shroud_widow:            "resources/enemy/mon_shroud_widow.webp?v=7cfbfa40",
  enemy_crypt_centipede:         "resources/enemy/mon_crypt_centipede.webp?v=d77b735b",
  enemy_crypt_hound:             "resources/enemy/mon_crypt_hound.webp?v=5d511a2d",
  enemy_twin_skull_hound:        "resources/enemy/mon_twin_skull_hound.webp?v=91ccfda0",
  enemy_vault_bat:               "resources/enemy/mon_vault_bat.webp?v=34f4b298",
  enemy_skull_cairn:             "resources/enemy/mon_skull_cairn.webp?v=ee510068",
  enemy_pall_bearers:            "resources/enemy/mon_pall_bearers.webp",
  enemy_tomb_bear:               "resources/enemy/mon_tomb_bear.webp?v=532d0a28",
  enemy_pallid_stag:             "resources/enemy/mon_pallid_stag.webp?v=b0bd8089",
  /* 幻影系（ver -1742，Ray 交件 resources/enemy/phamtoms/，原 PNG 在 _originals/enemy/phamtoms/） */
  enemy_ph_sword_angel:          "resources/enemy/phamtoms/ph_sword_angel.webp",   // 執劍天使
  enemy_ph_mercy_remnant:        "resources/enemy/phamtoms/ph_mercy_remnant.webp",   // 慈愛殘像
  enemy_ph_gifted:               "resources/enemy/phamtoms/ph_gifted.webp",   // 才能祝福之人
  enemy_ph_slaughter_witch:      "resources/enemy/phamtoms/ph_slaughter_witch.webp",   // 殺戮魔女
  enemy_ph_hairbound:            "resources/enemy/phamtoms/ph_hairbound.webp",   // 纏髮之人
  enemy_ph_coffin_bearer:        "resources/enemy/phamtoms/ph_coffin_bearer.webp",   // 負棺者
  enemy_ph_greed:                "resources/enemy/phamtoms/ph_greed.webp",   // 貪欲者
  enemy_ph_silent_waiter:        "resources/enemy/phamtoms/ph_silent_waiter.webp",   // 靜默等待者
  enemy_gorge_toad:              "resources/enemy/mon_gorge_toad.webp?v=fa0dc50f",
  enemy_stone_adder:             "resources/enemy/mon_stone_adder.webp?v=e3e8744c",
  enemy_dragon_throne_awakened:  "resources/enemy/mon_dragon_throne_awakened.webp",
  enemy_dragon_throne_roar:      "resources/enemy/mon_dragon_throne_roar.webp",

  // ── 五張 cut-in 圖（v17.7 嵌入）──
  cutin_saint_luna: "resources/partner/luna_ci_advent.jpg",   // 聖徒化降臨 cut-in（Luna）
  voice_saint_luna: "resources/audio/vo/vo_luna_saintinstall.m4a",       // 聖徒化發動語音（Luna，1.7s；與 sfx_saint 疊播）
  cutin_exc: "resources/partner/luna_ci_exc.webp",   // 處決 EXSECUTIŌ cut-in（Luna）
  cutin_obe: "resources/partner/luna_ci_obe.jpg",   // O.B.E. cut-in（Luna）
  cutin_mb: "resources/partner/luna_ci_maxburst.jpg",   // Maximum Burst cut-in（Luna）
  cutin_guard: "resources/partner/renee_ci_pas.jpg",   // 即死防禦 cut-in（蕾妮/Renee·被動；檔名 _pas＝passive）
  cutin_nouvelle_guard: "resources/ci/ci_nouvelle_deathguard.webp?v=5a505484",   // 諾薇兒的即死防禦 cut-in（ver -499，Ray 交件）
  cutin_return: "resources/partner/renee_ci_act.jpg",   // 生命歸還 cut-in（蕾妮/Renee·主動；檔名 _act＝active）
  cutin_malzeno_act: "resources/partner/malzeno_ci_act.webp",   // 前線補給 cut-in（馬季諾·主動）
  cutin_malzeno_pas: "resources/partner/malzeno_ci_pas.webp",   // 高裝藥彈 cut-in（馬季諾·被動；正式圖）

  // ── 搭檔選人畫面大立繪 ──
  partner_renee:   "resources/partner/renee_si_01.webp",     // 蕾妮 立繪
  /* 諾薇兒的搭檔立繪（ver -422）：先借對白用的正面全身圖。
     ⚠ 換成專屬的選人立繪時，`partners.nouvelle.siFit` 要重量（那是**那一張圖**的數字）。 */
  partner_nouvelle:"resources/si/nouvelle_si_front.webp?v=eb1ad716",     // 諾薇兒 立繪（暫用對白圖）
  /* 安雅（ver -671）。⚠ 暫用她的對白立繪，同諾薇兒那一張的作法。 */
  partner_anya:   "resources/si/anya_si_front.webp?v=390969c5",   // ver -1855：安雅整套重畫（同名覆蓋）
  /* ── 教學（劇情版）的諾薇兒立繪與差分（ver -323（-893 前用詞））──────────────────────
     ⚠ 這一組**只給劇情帶起來的教學**用（tutorial.isStoryRun()）。首頁「教學」鈕
       那一場仍是芙蕾雅／蕾妮 —— Ray 指定兩者要分開。 */
  tut_nouvelle:          "resources/si/nouvelle_si_front.webp?v=eb1ad716",
  tut_nouvelle_cringe:   "resources/si/nouvelle_si_cringe.webp",
  tut_nouvelle_surprise: "resources/si/nouvelle_si_surprise.webp",
  tut_nouvelle_desperate:"resources/si/nouvelle_si_desperate.webp",
  tut_nouvelle_saint:    "resources/si/nouvelle_si_saintinstall.webp",
  /* ══⚠⚠ **戰鬥內對白（`battles[].talk`）用到的立繪也要在這裡登記**
     （ver -607（-893 前用詞），Ray：「聖徒化教學的立繪一直沒讀到」）══
     `portraitFrames` 給的是**取景值**，圖的**路徑**要在 ASSETS 這一份 ——
     兩份都要有，少一邊就是「有位置沒有圖」。
     ⚠⚠ 船艦戰那一組（ver -429 的 `tut_renna*`／`tut_nouvelle_steady`／`_run`）
       **從來沒登記過** —— 那一場的立繪應該一直都是空的，順手一起補。
     ⚠ 路徑一律**抄 `ART`**（`script/speakers.js` 那一份，鐵律 7）：
       換圖只改那裡，這邊自動跟上；寫死字串必然走鐘。 */
  tut_renna:                ART.renna.base,
  tut_renna_shock:        ART.renna.expr.shock.src,
  tut_renna_run:            ART.renna.expr.run.src,
  tut_renna_think:       ART.renna.expr.think.src,
  tut_renna_ask:            ART.renna.expr.ask.src,
  tut_renna_shout:          ART.renna.expr.shout.src,
  tut_nouvelle_steady:      ART.nouvelle.expr.steady.src,
  tut_nouvelle_run:         ART.nouvelle.expr.run.src,
  tut_nouvelle_saintinstall:ART.nouvelle.expr.saintinstall.src,
  /* 禍魘娜塔莉戰（ver -671）。 */
  tut_anya_terrify:      ART.anya.expr.terrify.src,
  tut_anya_ni:              ART.anya.expr.nightmareinstall.src,
  /* ⚠ 檔名 ver -454 由 Ray 改為 `CI_` 前綴（`Nouvelle_SAINTINSTALL` → 同名加前綴）。 */
  cutin_nouvelle_saint:  "resources/ci/ci_nouvelle_saintinstall.webp?v=a8fa2804",   // 全畫面 cut-in
  /* ══ 本篇（story）的 cut-in 差分（ver -454，Ray 指定三張）══════════════
     試玩版照舊用 Luna／Renee 那一組；分流都走 `storyMode()`（鐵律 8）：
       破防     → weapon.activateDual
       聖徒化   → saint.activateSaint（搭檔為諾薇兒時）
       生命歸還 → saint.playSaintCutin('return') */
  cutin_dual_torsten:    "resources/ci/ci_torsten_dualcrush.webp?v=c3eae643",
  /* ══ 本篇的 MB／處決 cut-in（ver -702，Ray 交件）══ 試玩版照舊 Luna（見 cutin_mb／
     cutin_exc）；分流走 `storyMode()`，與破防／生命歸還那兩張同一套（鐵律 8）。
     ⚠ ver -703：檔名的拼字由 `Excute` 更正為 `Execute`（Ray 指定）。 */
  cutin_mb_torsten:      "resources/ci/ci_torsten_mb_v2.webp",   // ver -2184：佔位＝MB v2 影片首格（開槍前），舊的是開火瞬間
  /* ⚠ ver -1698：Ray 把這一張換成 `.png`（原本的 `.webp` 他自己刪了）。
     這條路徑是**寫死的完整字串**、沒有候選鏈 —— 副檔名對不上就是整張不出現，
     而畫面上不會有任何錯誤訊息。轉回 webp 的時候記得把這兩處一起改。 */
  cutin_exc_torsten:     "resources/ci/ci_torsten_execute_v2.webp",   // ver -2184：佔位＝處決 v2 新底圖（劇情插圖那一拍仍寫舊路徑，影片走 cgAnim）
  /* ══ 本篇的生命歸還／OBE cut-in（ver -703，Ray 交件）══
     ⚠ 生命歸還原本**借** `Nouvelle_Sturm`（ver -454 的權宜）—— 正牌的來了就換掉。
       那張 Sturm 留著（她自己的招，日後用得到）。
     ⚠ OBE 在本篇也換成諾薇兒：那一拍是**搭檔**把靈魂拉回來，本篇的搭檔是她。
       試玩版照舊 Luna。 */
  cutin_return_nouvelle: "resources/ci/ci_nouvelle_lifereturn.webp?v=1223b2d1",
  cutin_obe_nouvelle:    "resources/ci/ci_nouvelle_obe.webp?v=1b547b75",
  /* 賽西莉（ver -1886，帝都第一夜的夢境戰；美術交件 png→webp）。 */
  cutin_cecilie_saint:   "resources/ci/ci_cecilie_saintinstall.webp",

  cutin_cecilie_obe:     "resources/ci/ci_cecilie_obe.webp",
  cutin_cecilie_guard:   "resources/ci/ci_cecilie_deathguard.webp",
  cutin_cecilie_return:  "resources/ci/ci_cecilie_lifereturn.webp",
  partner_cecilie:       "resources/si/cecilie_si_front.webp?v=d57dbd14",
  partner_nemo:          "resources/si/nemo_si_front.webp",   // ver -2335：西泊夢魘米夏戰的搭檔
  cutin_nemo_brt:        "resources/ci/nemo_ci_brt_v2.webp?v=89152e62",   // 敵方尼莫的 BR（動檔的底圖）
  cutin_nemo14_brt:      "resources/ci/nemo14_ci_brt.webp?v=e4ede9ac",   // 14 歲尼莫的 BR（動檔的底圖）
  cutin_nemo_dual:       "resources/ci/nemo_ci_dual.webp",
  partner_malzeno: "resources/partner/malzeno_si_01.webp",   // 馬季諾 立繪
  cutin_boss: "resources/enemy/belinda_ci_boss.jpg",   // v18d：Boss（貝琳妲）遭遇 cut-in 專屬圖
  bg_sentou: "resources/background/sentouinstall.webp?v=91035904",
  /* 瑪麗亞的料理插圖（ver -953）。⚠ **只有第一道有圖**，其餘九道等美術；
     `cooking.dishes[x].ci` 查不到就不出插圖，不會壞。 */
  dish_deersteak: "resources/dishes/di_deersteak.webp",
  /* 料理演出用的兩張鍋子（0.75 秒交替＝煎的動作，見 Stage8 的廚房拍）。 */
  dish_panup:     "resources/dishes/panup.webp",
  dish_pandown:   "resources/dishes/pandown.webp", // Boss 戰 S 級獎勵畫面（銭湯インストール）

  // ── 副武器圖（換裝選單縮圖）：鑰匙對應 weapons.image；檔名＝類型_武器名 ──
  /* 巨型蜈蚣（ver -423）：**三張時段差分**（Ray 指定：上午下午 day、晚上 night、
     黃昏黎明 dd）。解析在 `modules/enemy.js` 的 `enemyImage()`，那裡是唯一一處。 */
  enemy_centipi_day:   "resources/enemy/centipi_day.webp?v=c86a074a",
  enemy_serpent_day:   "resources/enemy/serpent_day.webp?v=8b55f618",     // 羽蛇（ver -500，Ray 的卡）
  enemy_pirate_day:    "resources/enemy/pirateship_day.webp?v=052ea83c",   // 空賊船（ver -509，Ray 的卡）
  enemy_pirate_dd:     "resources/enemy/pirateship_dd.webp?v=ba5848b9",
  enemy_pirate_night:  "resources/enemy/pirateship_night.webp?v=830e4305",
  enemy_serpent_dd:    "resources/enemy/serpent_dd.webp?v=7574b2ec",
  enemy_serpent_night: "resources/enemy/serpent_night.webp?v=720cc1c8",
  enemy_centipi_night: "resources/enemy/centipi_night.webp?v=515d5f8b",
  enemy_centipi_dd:    "resources/enemy/centipi_dd.webp?v=2c254b24",
  /* ══ 新怪圖：卡是 `newcards` 建的「最普通的怪」，數值等 Ray 手動改 ══ */
  enemy_bug_mantis:               "resources/enemy/mon_bug_mantis.webp?v=5",
  enemy_relic_bellascetic:        "resources/enemy/mon_relic_bellascetic.webp?v=4",
  enemy_rictus_hooked:            "resources/enemy/mon_rictus_hooked.webp",
  enemy_saint_acolyte:            "resources/enemy/mon_saint_acolyte.webp",
  enemy_saint_blade:              "resources/enemy/mon_saint_blade.webp",
  enemy_saint_crawler:            "resources/enemy/mon_saint_crawler.webp",
  enemy_saint_fist:               "resources/enemy/mon_saint_fist.webp",
  enemy_saint_giant:              "resources/enemy/mon_saint_giant.webp",
  enemy_saint_haloed:             "resources/enemy/mon_saint_haloed.webp",
  enemy_saint_maw:                "resources/enemy/mon_saint_maw.webp",
  enemy_saint_palmeye:            "resources/enemy/mon_saint_palmeye.webp",
  enemy_saint_pillory:            "resources/enemy/mon_saint_pillory.webp",
  enemy_saint_prayerhead:         "resources/enemy/mon_saint_prayerhead.webp",
  inspector_renna:     "resources/si/renna_si_front.webp",         // 讀取頁的說明者（出航後）
  /* ⚠ ver -1037：破防計量表的月牙（`clasp_moon` / `clasp_moon_frame`）**已退場**
     —— Ray：「放棄原本的計量設計，改成以角色圓頭像為中心…」。兩張圖仍留在
     `resources/vfx/`（他的原圖，沒有回收），但**不再登記進 ASSETS**：留著只會讓
     開機那一批白抓兩張沒有人要用的圖。要回頭用把這兩行接回來就行。 */
  /* ── 副武器切換鈕的類別徽章（ver -549，Ray 交件：連射/散射/高爆）──
     原檔白底 → 轉檔時沿金環裁圓去背、縮 256（原 PNG 在 _originals/vfx）。 */
  switch_mg:    "resources/vfx/switch_mg.webp?v=a7138df0",
  switch_split: "resources/vfx/switch_split.webp?v=e5e02408",
  switch_hyper: "resources/vfx/switch_hyper.webp?v=be7a804d",
  /* 主武器（ver -699）：交叉雙槍＝整備頁的卡；單槍留著給日後的改裝頁。 */
  weapon_ganymede_ab:   "resources/weapon/ganymedeab.webp",       // 迦尼米德 α（上）＋β（下）＝整備頁的卡
  weapon_ganymede_twin: "resources/weapon/ganymedetwin.webp",     // 交叉雙槍（備用）
  weapon_ganymede:      "resources/weapon/ganymede.webp",         // 迦尼米德 單支（黑底）
  weapon_mg_squall:     "resources/weapon/mg_squall.webp",       // 重機槍 Squall
  weapon_shotgun_blast: "resources/weapon/shotgun_blast.webp",   // 散彈槍 Blast
  weapon_sniper_falcon: "resources/weapon/sniper_falcon.webp",   // 狙擊槍 Falcon

  /* ── 音效 / BGM / 語音（預留槽）───────────────────────────────────────────
   *  目前 audio.js 為 no-op 骨架（合成音尚未搬回），這裡先掛 null 佔位；
   *  日後填 base64 或路徑（建議 resources/audio/{sfx,bgm,voice}/…）即可，
   *  程式 asset(key) 已相容 null→""，故未填不會壞。
   *  命名慣例：SFX＝SE_… ／ BGM＝BGM_… ／ 語音＝VO_…（鑰匙小寫、檔名保留大小寫）  */

  /* ══ 音訊：resources/audio/{bgm,se,vo} ══
     命名規則（一看就知道是什麼，不用翻這份檔）：
       bgm_<場合>            背景音樂，場合＝它在哪一頁／哪個狀態播
       se_<分類>_<名稱>    音效，分類＝ui／weapon／enemy／saint／flight
       vo_<角色>_<技能>    語音，技能用正式名稱
     ⚠ 舊名的病灶是「看不出用途」：Renee_VC_Act / _Pas 要翻這份檔才知道
       哪個是生命歸還、哪個是即死防禦；Battle_01 / BOSS_01 的 _01 不代表任何意思；
       Start_01（出陣）與 StartBT_SE（神楽鈴）兩個都叫 start 却是不同的東西。
       新名一律用**用途**當主詞，不用來源或流水號。
     ⚠ 底線開頭的三個資料夾**不會被遊戲載入**：
       _master＝BGM 母帶（.m4a 由它們轉出），_unused＝目前沒接線的，
       _raw＝還沒處理的素材下載。
     ⚠ 搬檔與改名走 tools/audio_reorg.py，別手改 —— 它會一併改寫
       config.js 與 flight/index.html 兩邊的路徑，手改很容易漏掉後者。 */
  // 反擊武器音效（所有副武器各一支；鑰匙對應 weapons.sound）。
  /* 船艦戰用的武器音（ver -423／-425 補齊，Ray 指定）。
     ⚠ 艦砲的素材原檔叫 `se_weapon_spitCannon`（本來放在 `_unused/`）——
       Ray 確認「是要當艦砲用的」，轉檔時一併正名成 `se_weapon_cannon_120mm`。 */
  se_ship_cannon:    "resources/audio/se/se_weapon_sniper.m4a",   // 艦砲（步槍在船戰也用它）
  se_ship_heavygun:  "resources/audio/se/se_weapon_heavygun.m4a?v=35919155",       // 船戰的機槍
  se_enemy_centipi:  "resources/audio/se/se_enemy_centipi.m4a",         // 巨型蜈蚣（登場／攻擊）
  se_enemy_serpent:  "resources/audio/se/se_enemy_serpent.m4a",   // 羽蛇出場（ver -500）
  /* ⚠⚠⚠ 王座徘徊者的龍吟（ver -1434，Ray：「龍的追擊戰每一場出場都要有龍吟，
     同攻擊音效 `se_enemy_roardeer`」）—— 四張龍卡的 `entrance` 都指它。
     ⚠⚠ **登場音走 `asset(key)` 查的是這張表，不是 `SE_FILES`**：那一支
     （鹿主的吼）本來只登記在 `story.js` 的 `SE_FILES` ＋ `fileGain`，於是
     `playEntranceSe` 拿到空字串就**靜靜不播** —— 卡上寫了音效名、畫面上卻沒有聲音，
     而且沒有任何錯誤訊息。⚠ 自檢：卡上要用的音效，先確認它在 `ASSETS` 裡。 */
  se_enemy_roardeer: "resources/audio/se/se_enemy_roardeer.m4a",   // 龍吟／鹿主的吼
  /* 王座徘徊者空戰覺醒態：光點分出來的聲音（12-03 Ray 挑的四支：11labs 方案 A → 本機改小調＋降 5 半音；卡上 `orbSe`，每顆光點隨機一支） */
  se_dragon_orbsplit_1: "resources/audio/se/se_dragon_orbsplit_1.mp3",
  se_dragon_orbsplit_2: "resources/audio/se/se_dragon_orbsplit_2.mp3",
  se_dragon_orbsplit_3: "resources/audio/se/se_dragon_orbsplit_3.mp3",
  se_dragon_orbsplit_4: "resources/audio/se/se_dragon_orbsplit_4.mp3",
  /* 敵人登場音（ver -1879，enemies.xlsx 的「進場音效」指定；卡上的 `entrance` 查這裡） */
  se_enemy_chant:       "resources/audio/se/se_enemy_chant.m4a",
  se_enemy_magic:       "resources/audio/se/se_enemy_magic.m4a",
  se_enemy_beastgrowl:  "resources/audio/se/se_enemy_beastgrowl.m4a",
  se_enemy_beastgrowl2: "resources/audio/se/se_enemy_beastgrowl2.m4a",
  se_enemy_squeal:      "resources/audio/se/se_enemy_squeal.m4a",
  se_enemy_squeal2:     "resources/audio/se/se_enemy_squeal2.m4a",
  se_enemy_squeal_echo: "resources/audio/se/se_enemy_squeal_echo.m4a",   // squeal 加迴音尾（ffmpeg aecho 220/440/700ms），朝聖者團塊聲波（ver -2676）
  se_enemy_bite:      "resources/audio/se/se_enemy_bite.m4a",   // 喪鐘蠕蟲咬下（ver -2677）
  se_chain_heavy:     "resources/audio/se/se_chain_heavy.m4a",       // 鐵衣苦修者出手／收回的鐵鏈聲（ver -2680）
  se_dragon_beam:      "resources/audio/se/se_dragon_beam.mp3",
  /* 吸根蚊（地下湖）吸血動作音（12-12，Ray：「都用 #1」；ElevenLabs，候選在 se/_cand_rootgnat/） */
  se_rootgnat_idle:  "resources/audio/se/se_rootgnat_idle.mp3",    // I 期間循環
  se_rootgnat_dive:  "resources/audio/se/se_rootgnat_dive.mp3",    // A 第 0 格
  se_rootgnat_stab:  "resources/audio/se/se_rootgnat_stab.mp3",    // A 第 50 格（打到）
  se_onewing_drain:  "resources/audio/se/se_onewing_drain2.m4a",    // 單翼米夏掐脖吸命的能量氣浪（12-31 ElevenLabs，A.L. 挑 2 號：前奏只播一次，之後只循環卡上 suck.se.range 那段；候選在 se/_cand_onewing）
  se_rootgnat_suck:  "resources/audio/se/se_rootgnat_suck.mp3",    // 吸血循環
  se_rootgnat_hit:   "resources/audio/se/se_rootgnat_hit.mp3",     // R 第 0 格
  se_rootgnat_fall:  "resources/audio/se/se_rootgnat_fall.mp3",    // R 第 3 格
  se_rootgnat_flyin: "resources/audio/se/se_rootgnat_flyin.mp3",   // 飛回開始
  se_rootgnat_burst: "resources/audio/se/se_rootgnat_burst.mp3",
  /* 樹皮巢蜂（地下湖）音效（12-13 Ray：「音效生一個巨大昆蟲振翅音 還有小蜂的振翅音」「還有巨大昆蟲衝刺音」→「先都用 #1」；ElevenLabs，候選在 se/_cand_barkwasp/） */
  se_barkwasp_wing:  "resources/audio/se/se_barkwasp_wing.mp3",    // 主蜂 I 期間循環（巨大昆蟲振翅）
  se_barkwasp_dash:  "resources/audio/se/se_barkwasp_dash.mp3",    // A 衝刺劃過（峰值 1.05 秒對上打到）
  se_barkwasp_swarm: "resources/audio/se/se_barkwasp_swarm.mp3",   // 小蜂趴窗期間循環   // E 擊殺爆肚（12-12 Ray：「爆開用第一個」＝_cand_rootgnat/burst_1）
  /* 骨蕨懸刺者（地下湖蜘蛛）音效（12-14 A.L.：「蜘蛛音都先用1」；ElevenLabs，候選在 se/_cand_spider/，tools/spider_sfx_pick.html） */
  /* 囊冠飛魘（12-14 A.L.，ElevenLabs，候選在 se/_cand_saccrown/，tools/saccrown_sfx_pick.html）：爆破一律 burst_1；噴血分兩段＝spray（噴射）＋撞上用小聲點爆組連播；噴卵＝單顆濕噗連播（四支輪流） */
  se_saccrown_burst: "resources/audio/se/se_saccrown_burst.mp3",   // 幼體爆破（點爆／自己脹破／反擊打爆，不論怎麼爆）
  se_saccrown_bubble1: "resources/audio/se/se_saccrown_bubble1.mp3",   // 噴血球噴射段：泡泡噴射降調 0.75（候選 bubblelow_1~4），四支快速連播、可重疊（12-14 A.L.「用泡泡組快速連播 可以重疊」）
  se_saccrown_bubble2: "resources/audio/se/se_saccrown_bubble2.mp3",
  se_saccrown_bubble3: "resources/audio/se/se_saccrown_bubble3.mp3",
  se_saccrown_bubble4: "resources/audio/se/se_saccrown_bubble4.mp3",
  se_saccrown_pop1:  "resources/audio/se/se_saccrown_pop1.mp3",    // 噴血球撞上畫面：小聲點爆組連播
  se_saccrown_pop2:  "resources/audio/se/se_saccrown_pop2.mp3",
  se_saccrown_pop3:  "resources/audio/se/se_saccrown_pop3.mp3",
  se_saccrown_pop4:  "resources/audio/se/se_saccrown_pop4.mp3",
  se_saccrown_egg1:  "resources/audio/se/se_saccrown_egg1.mp3",    // 噴卵：單顆濕噗，噴卵期間連播（四支輪流）
  se_saccrown_egg2:  "resources/audio/se/se_saccrown_egg2.mp3",
  se_saccrown_egg3:  "resources/audio/se/se_saccrown_egg3.mp3",
  se_saccrown_egg4:  "resources/audio/se/se_saccrown_egg4.mp3",
  se_spider_gas:     "resources/audio/se/se_spider_gas.mp3",      // A 毒氣噴霧（5 秒）
  se_spider_roar:    "resources/audio/se/se_spider_roar.mp3",     // 清盤吼散毒霧
  se_spider_death:   "resources/audio/se/se_spider_death.mp3",    // 擊敗哀號（卡上 deathSe）
  se_spider_crawl:   "resources/audio/se/se_spider_crawl.mp3",    // 被擊落後爬回原位
  se_spider_knock:   "resources/audio/se/se_spider_knock.mp3",    // 被擊落撞地
  se_spider_charge:  "resources/audio/se/se_spider_charge.mp3",   // D 蓄力準備跳
  se_crypt_shroudheavy_1: "resources/audio/se/se_crypt_shroudheavy_1.m4a",   // 守墓者墓穴突襲型 D 射布第三版（12-07 ElevenLabs 可商用；Ray「新的音效太爛了 聽起來像鞭子」→ 厚重、低沉、無鞭響）
  se_crypt_shroudheavy_2: "resources/audio/se/se_crypt_shroudheavy_2.m4a",
  se_crypt_shroudheavy_3: "resources/audio/se/se_crypt_shroudheavy_3.m4a",
  se_crypt_shroudheavy_4: "resources/audio/se/se_crypt_shroudheavy_4.m4a",
  se_crypt_shroudshot_1: "resources/audio/se/se_crypt_shroudshot_1.m4a",   // 守墓者墓穴突襲型 D 射布（12-07 ElevenLabs 可商用；Ray「太飄了沒有緊張感」重生的緊繃版；Ray「聽起來像鞭子」＝不用，D 已撤下）
  se_crypt_shroudshot_2: "resources/audio/se/se_crypt_shroudshot_2.m4a",
  se_crypt_shroudshot_3: "resources/audio/se/se_crypt_shroudshot_3.m4a",
  se_crypt_shroudshot_4: "resources/audio/se/se_crypt_shroudshot_4.m4a",
  se_vinegrow_1: "resources/audio/se/se_vinegrow_1.m4a?v=59970906",
  se_vinegrow_2: "resources/audio/se/se_vinegrow_2.m4a?v=bc9465f8",
  se_vinegrow_3: "resources/audio/se/se_vinegrow_3.m4a?v=bc543030",
  se_vinegrow_4: "resources/audio/se/se_vinegrow_4.m4a?v=49a99720",
  se_vinegrow_5: "resources/audio/se/se_vinegrow_5.m4a?v=3502c3c3",
  se_vinewither: "resources/audio/se/se_vinewither.m4a?v=63ff2994",
  se_vinebind_1: "resources/audio/se/se_vinebind_1.m4a?v=4cd7ce2f",
  se_vinebind_2: "resources/audio/se/se_vinebind_2.m4a?v=2eab5ac2",
  se_crypt_shroudbind_1: "resources/audio/se/se_crypt_shroudbind_1.m4a",   // 守墓者墓穴突襲型 D 綁布勒緊（12-07 ElevenLabs 可商用；Ray「音效也沒有綁的感覺」）
  se_crypt_shroudbind_2: "resources/audio/se/se_crypt_shroudbind_2.m4a",
  se_crypt_shroudbind_3: "resources/audio/se/se_crypt_shroudbind_3.m4a",
  se_crypt_shroudbind_4: "resources/audio/se/se_crypt_shroudbind_4.m4a",
  se_sail_cloth_1: "resources/audio/se/se_sail_cloth_1.m4a",   // 帆音（12-07 ElevenLabs 付費帳號＝可商用；原為射布，Ray「太飄了沒有緊張感」「可以留著當帆音」）
  se_sail_cloth_2: "resources/audio/se/se_sail_cloth_2.m4a",
  se_sail_cloth_3: "resources/audio/se/se_sail_cloth_3.m4a",
  se_sail_cloth_4: "resources/audio/se/se_sail_cloth_4.m4a",
  se_crypt_ghostshriek_1: "resources/audio/se/se_crypt_ghostshriek_1.m4a",   // 守墓者墓穴突襲型 M 鬼魂尖嘯（12-07 ElevenLabs 付費帳號＝可商用；Ray 收 1、3 輪用）
  se_crypt_ghostshriek_2: "resources/audio/se/se_crypt_ghostshriek_2.m4a",
  se_crypt_ghostshriek_3: "resources/audio/se/se_crypt_ghostshriek_3.m4a",
  se_crypt_ghostshriek_4: "resources/audio/se/se_crypt_ghostshriek_4.m4a",
  se_ship_crash_1: "resources/audio/se/se_ship_crash_1.mp3",   // 空戰撞擊組：船被撞（12-03 Ray：「4個全收 船被撞時隨機輪播 空戰撞擊系都用這一組」；ElevenLabs 第二輪，原檔 resources/audio/_raw/dragon_air_11labs_1203/）
  se_ship_crash_2: "resources/audio/se/se_ship_crash_2.mp3",
  se_ship_crash_3: "resources/audio/se/se_ship_crash_3.mp3",
  se_ship_crash_4: "resources/audio/se/se_ship_crash_4.mp3",       // 王座徘徊者覺醒態 A 光束（12-03 ElevenLabs 付費帳號，四版挑第 4 版；原檔 resources/audio/_raw/dragon_11labs_1203/）
  se_dragon_flapgust:  "resources/audio/se/se_dragon_flapgust.mp3",   // 王座徘徊者 振翅攻擊（覺醒態 M 暴風；同上，第 1 版）
  se_dragon_flapaway:  "resources/audio/se/se_dragon_flapaway.mp3",   // 王座徘徊者 振翅飛走（追擊型撤離／覺醒態 E；同上，第 3 版）
  se_dragon_tailswipe: "resources/audio/se/se_dragon_tailswipe.mp3",  // 王座徘徊者追擊型 D 甩尾（同上，第 4 版）
  se_treedragon_slide:    "resources/audio/se/se_treedragon_slide.m4a?v=be3fce43",      // 樹寄生龍擊敗：爪子刮地滑落（tools/anim/treelift_down_se.py）
  se_treedragon_fallroar: "resources/audio/se/se_treedragon_fallroar.m4a?v=e3047b92",   // 樹寄生龍擊敗：掉下去、龍吼越來越遠（同上）
  se_dragon_farroar:   "resources/audio/se/se_dragon_farroar.mp3",   // 王座徘徊者遠影加速（音爆）那一刻的遠方龍吟（12-04 Ray：「音效配個遠方龍吟 用本機做一個」）：se_enemy_dragonroar 0.1~3.3 秒，降 12% 音高、低通 1.4k、三段回聲、淡入淡出，4.2 秒
  se_crush_deepmetal: "resources/audio/se/se_crush_deepmetal.m4a",
  se_shipcrush:       "resources/audio/se/se_shipcrush.m4a",   // 12-06 數不清：上棺被光束烘碎的爆裂音（coffinVeil.burstSe）
  se_clickstep: "resources/audio/se/se_clickstep.mp3",
  se_brickcrush: "resources/audio/se/se_brickcrush.m4a",   // 崩岩巨像咆哮清盤的碎瓦聲（ver -2728，Ray：「miss 音配碎瓦」；劇情那邊走 story.SE_FILES，同一支檔）   // 肋籠獸爪子踩地（ver -2724，Ray 找的）
  se_enemy_snake: "resources/audio/se/enemy_snake.mp3",   // 羽蛇攻擊（ver -2767，Ray）
  se_enemy_warpmagig: "resources/audio/se/se_enemy_warpmagig.mp3?v=e1723b23",   // 心魘的光波（ver -2765，Ray）
  se_flame: "resources/audio/se/se_flame.mp3",   // 紫黑之爪每一個動作的起手（ver -2755，Ray）
  se_enemy_trainee_appear: "resources/audio/se/se_enemy_trainee_appear.m4a?v=6bcc56a2",   // 訓練用聖徒 出場（ver -3001，Ray 選定：monster roar 9 號 +5 半音）
  se_enemy_trainee_atk: "resources/audio/se/se_enemy_trainee_atk.m4a?v=1e81c047",   // 訓練用聖徒 每次主動攻擊之後（ver -3001，Ray 選定：7 號原音）
  se_rockimpact: "resources/audio/se/se_rockimpact.mp3?v=d2a1f043",   // 崩岩巨像拳砸地（ver -2689；劇情那邊走 story.SE_FILES，同一支檔）   // 鐵衣苦修者錘砸中（ver -2680）
  se_enemy_breathfire: "resources/audio/se/se_enemy_breathfire.m4a",   // 肋籠獸噴火（ver -2686，取原檔 0.5～2.3 秒）
  se_brickcrush:        "resources/audio/se/se_brickcrush.m4a",   // 黑爪登場（原本只在 story 的 SE_FILES）
  se_mg_squall:      "resources/audio/se/se_weapon_mg_squall.m4a",       // 重機槍 反擊（連續感：整支播一次）
  se_woodbreak:     "resources/audio/se/se_woodbreak.m4a",   // 木裂（12-15 寄生種子：打斷藤蔓）
  se_shotgun_blast:  "resources/audio/se/se_weapon_shotgun_blast.m4a",   // 散彈槍 反擊（一次一發）
  se_sniper_falcon:  "resources/audio/se/se_weapon_sniper_falcon.m4a",   // 狙擊槍 反擊（單發）

  // 清盤換彈音（盤面清空、顯示 RELOADING 時播）
  /* ══⚠⚠ **子彈火線的飛行聲**（ver -1622，Ray：「音效 Se_Bulletsfly，做成略有變化的
     四個音檔，隨機輪播」）══ 由交件的 `Se_Bulletsfly.mp3` 重取樣出四個版本
     （速率 1.000／0.975／1.022／1.040 ＋ 微幅增益 —— 音高與長度一起動，
     讀起來像不同支槍管／不同距離），原檔已回收。
     ⚠⚠⚠ **尾端的「擊中血肉」音已淡出並截掉**（ver -1626，Ray：「把血肉音淡出」）：
       頻譜上 0.64 秒之後質心掉到 70~1000 Hz、低頻佔比 75~99%（前面那一段是
       3000~6000 Hz 的飛行咻聲）—— 餘弦淡出 0.62→0.85 秒，0.88 秒截斷，
       全長由 1.019 秒變 0.880 秒。
     ⚠⚠ **變化要「略有」＝半音差控制在 ±0.7 以內**（ver -1622b）：
       第一版用 0.945／1.055／1.115（±1.9 半音）**聽得出來是被變調的**，
       那不是「同一批子彈」，是「三支不同的音效」。第 1 支刻意與原檔一模一樣。
     ⚠ 隨機挑一支的實作只有 `modules/enemy.js` 的 `bulletsFlySe()`（鐵律 8）。 */
  se_bulletsfly1:    "resources/audio/se/se_bulletsfly1.m4a?v=7a3f47e9",
  se_bulletsfly2:    "resources/audio/se/se_bulletsfly2.m4a?v=0cf50f26",
  se_bulletsfly3:    "resources/audio/se/se_bulletsfly3.m4a?v=2cb3b08e",
  se_bulletsfly4:    "resources/audio/se/se_bulletsfly4.m4a?v=22517956",
  se_kerberos_pop:   "resources/audio/se/se_kerberos_pop.m4a",   // 槍棺撞頂音（劇情那邊走 story 的 KERB_SFX，同一支檔）；棺封落下借用（12-05 Ray：「落下用槍棺撞頂音」）
  se_gk_coffin_fly:     "resources/audio/se/se_gk_coffin_fly.m4a",       // 守墓者飛棺：巨石片＋碎石貼耳飛過（12-05 ElevenLabs，候選在 _cand_gk_coffin/fly1~4，暫用 1）
  se_gk_coffin_restore: "resources/audio/se/se_gk_coffin_restore.m4a",   // 守墓者收回棺（R 段棺歸位那一格；候選 restore1~4，暫用 1）
  sfx_reload:        "resources/audio/se/se_weapon_reload.m4a",

  // 開始遊戲 stinger（點下開始瞬間，蓋過 BGM 切歌的淡出/進入前段）
  sfx_start:         "resources/audio/se/se_ui_sortie.m4a",
  se_crit_hit:       "resources/audio/se/se_crit_hit.m4a",   // 會心一擊擊中（01-02；來源 resources/audio/_raw/crit_bat_11labs_0101/V5.wav）
  sfx_startbt:       "resources/audio/se/se_ui_kagurabell.m4a",   // 出陣鈕/overkill/Boss S 第一按（神楽鈴）
  // 通用 UI 音：所有未指定音效的按鈕（bindBtn/menuClick 統一出口）／搭檔選人換卡翻頁
  se_general_click:  "resources/audio/se/se_ui_click.m4a",
  se_dart_fail:      "resources/audio/se/se_dart_fail.m4a",   // 打靶失手（ver -396）
  se_pageflip:       "resources/audio/se/se_ui_pageflip.m4a",
  se_buy:            "resources/audio/se/se_buy.m4a",       // 商店結帳（ver -499，Ray 交件）
  se_sealbox_open:   "resources/audio/se/se_sealbox_open.m4a",   // 公會封印盒開盒（ver -3030，Ray：「開公會盒用這個」；來源素材站 dragon-studio-holy-spell-cast-450460.mp3，授權照該站）
  se_bulletpiece:    "resources/audio/se/se_bulletpiece.m4a",   // 船戰散射的彈幕聲（ver -503，兩支素材混剪）
  se_spiltcannon:    "resources/audio/se/se_spiltcannon.m4a",   // 船戰散射的發射音（ver -505，Ray 交件）
  se_weapon_cannon:  "resources/audio/se/se_weapon_cannon.m4a?v=5faf9cfe",   // 船戰高爆(爆發型)發射音（ver -816 Ray 更新素材）
  se_weapon_cannonshell: "resources/audio/se/se_weapon_cannonshell.m4a",  // 船戰高爆的彈殼音（發射同時，ver -816）
  se_weapon_riflereload: "resources/audio/se/se_weapon_riflereload.m4a",  // 陸戰高爆發射後 0.5s 上膛音（ver -816）
  se_weapon_shell:   "resources/audio/se/se_weapon_shell.m4a",    // 砲彈殼落地（舊船戰高爆跟播音，-816 起未用）
  se_healing:        "resources/audio/se/se_healing.m4a",   // 使用回復道具（ver -499，Ray 交件）
  /* 旅店「回房睡覺」（ver -430，Ray 交件）。⚠⚠ **淡出至黑的長度就是這支的長度** ——
     不要在別處寫一個秒數（鐵律 7）：`modules/inn.js` 問 `SFX.duration()` 拿實測值。
     ⚠ 它還是 **mp3**（316 KB）；§6.6 規約是 AAC/m4a，但這台機器沒有轉檔工具。
       轉檔時**檔名別改**（改了 ASSETS 與這一行的註解都要跟著動），
       而且轉檔不改響度，所以下面那個增益不必重算。 */
  se_sleep:          "resources/audio/se/se_sleep.mp3",
  // 聖徒化發動音效
  //  ⚠ 素材「內容」更新但檔名不變時,在路徑加/升 ?v=N 強制手機重抓(HTTP 快取以 URL 為鍵)。
/* 咬痕特效圖（ver -761，Ray 交件）：CSS 背景用同一路徑，這裡登記的是**路徑**
     （`asset()` 查得到）。⚠ 預熱是戰鬥那一邊的事（`combat.warmBattleFx`）——
     登記本身不載任何位元組（鐵律 13）。 */
  ef_bite: "resources/effects/ef_bite2.webp",   // ver -766 換 ef_bite2（舊 ef_bite.webp 留檔備選）
  sfx_saint:         "resources/audio/se/se_saint_install.m4a?v=3",

  // 完美防禦（完防）合成替代音（一般武器；散彈完防維持自己的槍聲）
  se_guard:          "resources/audio/se/se_weapon_guard.m4a",
  /* 點錯**被擋下來**的那一聲（ver -1015，Ray：「無敵期間點錯，容許點錯時與
     se_windblock 一同播放」）—— 與失誤語音是**同時**播的兩層：語音是她的反應，
     這一聲是「這一下沒有落在你身上」。鑰匙在搭檔卡上的 `missBlockSe`。 */
  se_windblock:      "resources/audio/se/se_windblock.m4a",
  /* 升級音（ver -1033，Ray：「升級播放 se_lvup」）——結算頁 EXP 條推過一級時響一聲，
     鑰匙在 `rating.exp.levelUpSe`（全域，不逐角色）。 */
  se_lvup:           "resources/audio/se/se_lvup.m4a",

  // 搭檔演出 SE（Luna）：發動/結局 cut-in 同步播。放 resources/partner/。
  //  v2：母帶重 master（RMS −28→−11 dBFS + 軟限幅），內容更新 → 升 ?v 強制重抓
  // v3：改「原始檔＋純線性增益到峰值 -1dB」重製（v2 的 tanh 軟限幅有飽和失真=聽感糊）。
  //     RMS 約 -14 dBFS；再大聲改 tuning.fileGain（播放端有 limiter 匯流，不會破音）。
  //  ⚠ 檔名的 VC＝voice（語音），與純音效的 SE 分家：這四支是搭檔的台詞，
  //     響度基準跟語音走（fileGain 拉平到 targetLufs），不是音效層。
  se_luna_dual:      "resources/audio/vo/vo_luna_dualwield.m4a",   // 雙槍破防發動
  /* 本篇的破防發動語音（ver -479，Ray 交檔 vo_Torsten_DualCrush）——
     -475 曾暫借馬季諾的高裝藥彈語音，正主到了。檔名照規約轉小寫（靜態空間分大小寫）。 */
  vo_dual_torsten:   "resources/audio/vo/vo_torsten_dualcrush.m4a",
  /* ══ ver -711：Ray 一次交了一批語音，逐支嵌到對應場合 ══════════════════════
     ⚠ **本篇與試玩版分家**：托爾斯滕／諾薇兒／安雅是本篇的人，露娜與蕾妮留給
       挑戰（出陣）—— 分流一律走 `storyMode()`（鐵律 8，同 cut-in 圖那一套）。 */
  vo_dual_torsten2:  "resources/audio/vo/vo_torsten_dualcrush2.m4a",   // 破防第二版（與上面交互）
  vo_torsten_mb:     "resources/audio/vo/vo_torsten_mb.m4a",           // Maximum Burst
  vo_torsten_exc:    "resources/audio/vo/vo_torsten_execute.m4a",      // 處決 EXSECUTIŌ
  vo_nou_saint:      "resources/audio/vo/vo_nouvelle_saintinstall.m4a?v=3dc76ded",// 聖徒化降臨（?v=2：ver -837 新錄音同名覆蓋）
  vo_nou_obe:        "resources/audio/vo/vo_nouvelle_obe.m4a?v=0c7d6842",         // O.B.E.
  vo_nou_guard:      "resources/audio/vo/vo_nouvelle_deathguard.m4a?v=d7510213",  // 即死防禦（?v=2 同上）
  vo_nou_return:     "resources/audio/vo/vo_nouvelle_lifereturn.m4a?v=b7e76fc6",  // 生命歸還（?v=2 同上）
  /* 賽西莉（ver -1919，Ray 交 wav：SI／即死防禦／生命歸還／OBE；原檔在 _originals/audio/vo/）。 */
  vo_cec_saint:      "resources/audio/vo/vo_cecilie_saintinstall.m4a",
  vo_cec_obe:        "resources/audio/vo/vo_cecilie_obe.m4a",
  vo_cec_guard:      "resources/audio/vo/vo_cecilie_deathguard.m4a",
  vo_cec_return:     "resources/audio/vo/vo_cecilie_lifereturn.m4a",
  /* 尼莫（ver -1920，Ray 交 mp3；原檔在 _originals/audio/vo/）。用法在敵人卡 `nemo` 的 entrance／hitVoice／loseVoice／winVoice。 */
  vo_nemo_play:      "resources/audio/vo/vo_nemo_play.m4a",
  vo_nemo_slow1:     "resources/audio/vo/vo_nemo_slow1.m4a",
  vo_nemo_slow2:     "resources/audio/vo/vo_nemo_slow2.m4a",
  vo_nemo_feint:     "resources/audio/vo/vo_nemo_feint.m4a",
  vo_nemo_bulletrain:"resources/audio/vo/vo_nemo_bulletrain.m4a",
  vo_nemo_win:       "resources/audio/vo/vo_nemo_win.m4a",
  /* 米夏（ver -1964，Ray 交 wav；原檔在 _originals/audio/vo/）。用法在敵人卡 `misha` 的
     parryVoice（劈落輪播）／lastStand.voice（NI 發動）／lastStand.killVoice＋assaultVoice（斬）。 */
  vo_misha_guard1:   "resources/audio/vo/vo_misha_guard1.m4a?v=84fd4682",
  vo_misha_guard2:   "resources/audio/vo/vo_misha_guard2.m4a?v=32f8b88c",
  vo_misha_ni:       "resources/audio/vo/vo_misha_ni.m4a?v=bada3c54",
  vo_misha_attack:   "resources/audio/vo/vo_misha_attack.m4a?v=b9e274ca",
  vo_misha_attack2:  "resources/audio/vo/vo_misha_attack2.m4a?v=73566366",
  vo_misha_attack3:  "resources/audio/vo/vo_misha_attack3.m4a?v=21c74ec4",
  vo_misha_attack4:  "resources/audio/vo/vo_misha_attack4.m4a?v=36747c50",
  vo_misha_attack5:  "resources/audio/vo/vo_misha_attack5.m4a?v=686be4d9",
  vo_misha_attack6:  "resources/audio/vo/vo_misha_attack6.m4a?v=a4700681",
  vo_misha_attack7:  "resources/audio/vo/vo_misha_attack7.m4a?v=a4700681",
  vo_misha_damage1:  "resources/audio/vo/vo_misha_damage1.m4a?v=482797fc",
  vo_misha_damage2:  "resources/audio/vo/vo_misha_damage2.m4a?v=060fbdd9",
  vo_misha_damage3:  "resources/audio/vo/vo_misha_damage3.m4a?v=6ac94d6f",
  vo_misha_damage4:  "resources/audio/vo/vo_misha_damage4.m4a?v=e1f4b9bc",
  vo_misha_finish:   "resources/audio/vo/vo_misha_finish.m4a?v=e3d92915",
  vo_misha_guard3:   "resources/audio/vo/vo_misha_guard3.m4a?v=a6979e8f",
  vo_misha_guard4:   "resources/audio/vo/vo_misha_guard4.m4a?v=c8ab9d76",
  vo_misha_guard5:   "resources/audio/vo/vo_misha_guard5.m4a?v=c8b74667",
  vo_misha_hp20:     "resources/audio/vo/vo_misha_hp20.m4a?v=a76ef440",
  vo_misha_hp50:     "resources/audio/vo/vo_misha_hp50.m4a?v=7117e605",
  vo_anya_ni:        "resources/audio/vo/vo_anya_nightmareinstall.m4a",// 惡夢化降臨
  vo_anya_burst:     "resources/audio/vo/vo_anya_dreambreaker1.m4a",   // 夢境粉碎（預設）
  vo_anya_burst2:    "resources/audio/vo/vo_anya_dreambreaker2.m4a",   // 夢境粉碎（娜塔莉戰，見戰鬥卡）
  vo_anya_taken:     "resources/audio/vo/vo_anya_taken1.m4a",     // 墓穴突襲被帶走：尖叫版只留第一聲「いやっ！」（12-07 Ray「安雅換成第一聲就好」，Suzu v4）
  vo_sorana_taken:   "resources/audio/vo/vo_sorana_taken.m4a",    // 墓穴突襲被帶走：うわっ！なんだここ！？（12-07 Ray，itsuki v4）
  vo_anya_melt:      "resources/audio/vo/vo_anya_obe.m4a?v=30d84ac4",             // 熔斷 MELTDOWN（?v=2 同上）
  /* 明晰之夢語音（ver -759 ×4 輪播 → ver -837 收成單支新錄音）。 */
  /* ?v=2：Ray 重錄後同名覆蓋（ver -881）——同名換檔一定要掛 cache-buster（§5）。 */
  vo_anya_lucid:     "resources/audio/vo/vo_anya_luciddream.m4a?v=60bed254",
  /* Reload 三兄弟（ver -894，Ray 交件）——聖徒／夢魘各自的 reload 語音與 CI。
     ⚠ `?v=2`：諾薇兒那支是**同名覆蓋**（-893 那版已被新錄音取代），必掛 buster（§5）。 */
  vo_nou_saintreload:"resources/audio/vo/vo_nouvelle_saintreload.m4a?v=ef54cb31",
  vo_anya_nireload:  "resources/audio/vo/vo_anya_nightmarereload.m4a?v=1943d140",
  cutin_saintreload: "resources/ci/ci_nouvelle_saintreload.webp",
  cutin_nireload:    "resources/ci/ci_anya_nightmarereload.webp",
  /* 索菈娜語音（ver -818，Ray 交件）——共鬥發動 pack/pack2 輪播、共鬥結束 obe、
     供給技 supply；pack2 另作 man_sorana 敵登場音。 */
  vo_sorana_pack:    "resources/audio/vo/vo_sorana_pack.m4a?v=417630a9",   // ?v=2：ver -837 新錄音同名覆蓋
  vo_sorana_pack2:   "resources/audio/vo/vo_sorana_pack2.m4a?v=57c876ef",
  vo_sorana_supply1: "resources/audio/vo/vo_sorana_supply1.m4a",   // ver -837：獵手的智慧 ×2 輪播
  vo_sorana_supply2: "resources/audio/vo/vo_sorana_supply2.m4a",
  vo_sorana_obe1:    "resources/audio/vo/vo_sorana_obe1.m4a",   // ver -837：飛刀耗盡 ×2 輪播
  vo_sorana_obe2:    "resources/audio/vo/vo_sorana_obe2.m4a",
  /* ══ 點錯的失誤語音（ver -1015，Ray 交檔）══ 三支輪播，走 `SFX.pickRot`（鐵律 8）。
     **只要點錯就出**（不分是不是被容錯／無敵擋下），鑰匙在搭檔卡上的 `missVoice`。
     ⚠ 交件是 wav，已照 §6.6 轉成 m4a（96k）、原檔進回收區。
     ⚠⚠ **`tuning.fileGain` 還沒量**（見那一節的說明）—— 沒補就是以母帶響度播出，
       §6.6 的 `se_steps` 事件就是這樣「永遠不出來」的。用 tools/audio_scan.html 量。 */
  /* ⚠ `?v=2`（ver -1032）：Ray 換了新錄音而**檔名沒變** —— 不加 cache-buster 的話
     已經載過舊檔的瀏覽器會一直拿舊的那一份（§5 那條「同名覆蓋的圖一定要加 ?v=N」，
     音檔同理）。⚠ `tuning.fileGain` 的鑰匙會**去掉 `?v=`** 再查，所以不受影響。 */
  /* ⚠⚠⚠ **`?v=3`：miss1 退回 -1015 的原始錄音**（ver -1035，Ray：「諾薇兒的 miss 音
     接錯了，有一個接到 vo_anya_nightmarereload 去」「我聽到的就是那個行けまーす」）。
     ⚠⚠ **接線沒有錯，錯的是那個檔案**：三個鍵各自指向同名的 m4a，三支的 md5 與
       音訊指紋彼此不同、也都不等於 `vo_anya_nightmarereload` —— -1032 交進來的
       那一支**內容本身**就是安雅那句台詞的另一個 take（1.80 秒，而三支 miss 是
       1.42／0.88／0.59）。所以**沒有第二個地方可以接錯**，只能換檔。
     ⚠ 這種錯**程式驗不出來**：檔名對、路徑對、載得到、響度也量得出來 ——
       只有聽的人分得出那是誰在講話。交檔換錄音時值得順手確認一次時長。
     ⚠ 三支**一起**掛 buster：`?v=` 漏掉哪一支，哪一支就被快取住（§5）。 */
  vo_nouvellemiss1:  "resources/audio/vo/vo_nouvellemiss1.m4a?v=1e056954",
  vo_nouvellemiss2:  "resources/audio/vo/vo_nouvellemiss2.m4a?v=3",
  vo_nouvellemiss3:  "resources/audio/vo/vo_nouvellemiss3.m4a?v=3",
  vo_sorana_miss1:   "resources/audio/vo/vo_sorana_miss1.m4a",
  vo_sorana_miss2:   "resources/audio/vo/vo_sorana_miss2.m4a",
  vo_sorana_miss3:   "resources/audio/vo/vo_sorana_miss3.m4a",
  vo_sorana_miss4:   "resources/audio/vo/vo_sorana_miss4.m4a",   // ver -1105（原 wahetta.wav）
  vo_anya_miss_itai5: "resources/audio/vo/vo_anya_miss_itai5.m4a",   // 12-03 安雅失誤語音（ElevenLabs Suzu，切成單句）；12-04 只留五支，其餘 16 支已回收
  vo_anya_miss_machigai2: "resources/audio/vo/vo_anya_miss_machigai2.m4a",
  vo_anya_miss_miss4: "resources/audio/vo/vo_anya_miss_miss4.m4a",
  vo_anya_miss_yudan1: "resources/audio/vo/vo_anya_miss_yudan1.m4a",
  vo_anya_miss_aseri3: "resources/audio/vo/vo_anya_miss_aseri3.m4a",
  vo_cecilie_miss1:  "resources/audio/vo/vo_cecilie_miss1.m4a?v=87712784",   // ver -2961：賽西莉失誤語音（ver -3031 換付費期重生版）
  vo_cecilie_miss2:  "resources/audio/vo/vo_cecilie_miss2.m4a?v=3a948a99",
  vo_cecilie_miss3:  "resources/audio/vo/vo_cecilie_miss3.m4a?v=1f3d3bc0",
  vo_cecilie_miss4:  "resources/audio/vo/vo_cecilie_miss4.m4a?v=f0480815",
  vo_cecilie_miss5:  "resources/audio/vo/vo_cecilie_miss5.m4a?v=8dda807f",
  /* ══ 升級語音（ver -1033，Ray 交檔）══ 三位各一支，與 `se_lvup` **同時**播：
     SE 是系統的一聲、語音是她的反應（同失誤那兩層的關係）。
     鑰匙在各自的搭檔卡 `levelUpVoice`（可寫陣列＝輪播）。
     ⚠ Ray 只點名了 anya 與 sorana，但 `vo_nouvelle_lvup` 也在交件裡 —— 三位都接上，
       少一位的話諾薇兒升級只有 SE，讀起來像漏了。 */
  vo_nouvelle_lvup:  "resources/audio/vo/vo_nouvelle_lvup.m4a?v=3417114e",
  /* 無傷清盤讚聲（ver -3055，11Labs 11-26 生成，A take＋後製版；原檔在 resources/audio/_raw/vo_cheer_1126/）。搭檔卡 `cheerVoice` 輪播。 */
  vo_cecilie_cheer1: "resources/audio/vo/vo_cecilie_cheer1.m4a",
  vo_cecilie_cheer2: "resources/audio/vo/vo_cecilie_cheer2.m4a?v=3e5c8359",
  vo_cecilie_cheer3: "resources/audio/vo/vo_cecilie_cheer3.m4a",
  vo_cecilie_cheer4: "resources/audio/vo/vo_cecilie_cheer4.m4a",
  vo_cecilie_cheer5: "resources/audio/vo/vo_cecilie_cheer5.m4a",
  vo_cecilie_cheer6: "resources/audio/vo/vo_cecilie_cheer6.m4a",
  vo_nouvelle_cheer1: "resources/audio/vo/vo_nouvelle_cheer1.m4a",
  vo_nouvelle_cheer2: "resources/audio/vo/vo_nouvelle_cheer2.m4a",
  vo_nouvelle_cheer3: "resources/audio/vo/vo_nouvelle_cheer3.m4a",
  vo_nouvelle_cheer4: "resources/audio/vo/vo_nouvelle_cheer4.m4a",
  vo_nouvelle_cheer5: "resources/audio/vo/vo_nouvelle_cheer5.m4a",
  vo_nouvelle_cheer6: "resources/audio/vo/vo_nouvelle_cheer6.m4a",
  vo_sorana_cheer1: "resources/audio/vo/vo_sorana_cheer1.m4a?v=fc6b6301",
  vo_sorana_cheer1b: "resources/audio/vo/vo_sorana_cheer1b.m4a",   // ver -3059：原檔連唸兩次，切出第二次
  vo_sorana_cheer2: "resources/audio/vo/vo_sorana_cheer2.m4a",
  vo_sorana_cheer3: "resources/audio/vo/vo_sorana_cheer3.m4a",
  vo_sorana_cheer4: "resources/audio/vo/vo_sorana_cheer4.m4a",
  vo_sorana_cheer5: "resources/audio/vo/vo_sorana_cheer5.m4a",
  vo_sorana_cheer6: "resources/audio/vo/vo_sorana_cheer6.m4a",
  vo_anya_cheer2: "resources/audio/vo/vo_anya_cheer2.m4a?v=406337c6",
  vo_anya_cheer2b: "resources/audio/vo/vo_anya_cheer2b.m4a",   // ver -3059
  vo_anya_cheer3: "resources/audio/vo/vo_anya_cheer3.m4a?v=6584712b",
  vo_anya_cheer4: "resources/audio/vo/vo_anya_cheer4.m4a?v=2c1621b9",
  vo_anya_cheer4b: "resources/audio/vo/vo_anya_cheer4b.m4a",   // ver -3059
  vo_anya_cheer5: "resources/audio/vo/vo_anya_cheer5.m4a?v=df1212f2",
  vo_anya_cheer6: "resources/audio/vo/vo_anya_cheer6.m4a?v=8a5cf46f",
  vo_anya_cheer6b: "resources/audio/vo/vo_anya_cheer6b.m4a",   // ver -3059
  /* 讚聲 B 版（ver -3060，Ray：「ＡＢ版全進輪播」）—— ⚠ 命名用 cheerB<n> 不用 cheer<n>B：Windows 不分大小寫，cheer2B 會撞到 cheer2b（A 版的第二次）。 */
  vo_anya_cheerB2: "resources/audio/vo/vo_anya_cheerB2.m4a",
  vo_anya_cheerB2b: "resources/audio/vo/vo_anya_cheerB2b.m4a",
  vo_anya_cheerB3: "resources/audio/vo/vo_anya_cheerB3.m4a",
  vo_anya_cheerB4: "resources/audio/vo/vo_anya_cheerB4.m4a",
  vo_anya_cheerB4b: "resources/audio/vo/vo_anya_cheerB4b.m4a",
  vo_anya_cheerB5: "resources/audio/vo/vo_anya_cheerB5.m4a",
  vo_anya_cheerB6: "resources/audio/vo/vo_anya_cheerB6.m4a",
  vo_anya_cheerB6b: "resources/audio/vo/vo_anya_cheerB6b.m4a",
  vo_cecilie_cheerB1: "resources/audio/vo/vo_cecilie_cheerB1.m4a",
  vo_cecilie_cheerB2: "resources/audio/vo/vo_cecilie_cheerB2.m4a?v=acf62c26",
  vo_cecilie_cheerB3: "resources/audio/vo/vo_cecilie_cheerB3.m4a",
  vo_cecilie_cheerB4: "resources/audio/vo/vo_cecilie_cheerB4.m4a",
  vo_cecilie_cheerB5: "resources/audio/vo/vo_cecilie_cheerB5.m4a",
  vo_cecilie_cheerB6: "resources/audio/vo/vo_cecilie_cheerB6.m4a",
  vo_nouvelle_cheerB1: "resources/audio/vo/vo_nouvelle_cheerB1.m4a",
  vo_nouvelle_cheerB2: "resources/audio/vo/vo_nouvelle_cheerB2.m4a",
  vo_nouvelle_cheerB3: "resources/audio/vo/vo_nouvelle_cheerB3.m4a",
  vo_nouvelle_cheerB4: "resources/audio/vo/vo_nouvelle_cheerB4.m4a",
  vo_nouvelle_cheerB5: "resources/audio/vo/vo_nouvelle_cheerB5.m4a",
  vo_nouvelle_cheerB6: "resources/audio/vo/vo_nouvelle_cheerB6.m4a",
  vo_sorana_cheerB1: "resources/audio/vo/vo_sorana_cheerB1.m4a",
  vo_sorana_cheerB2: "resources/audio/vo/vo_sorana_cheerB2.m4a",
  vo_sorana_cheerB3: "resources/audio/vo/vo_sorana_cheerB3.m4a",
  vo_sorana_cheerB4: "resources/audio/vo/vo_sorana_cheerB4.m4a",
  vo_sorana_cheerB5: "resources/audio/vo/vo_sorana_cheerB5.m4a",
  vo_sorana_cheerB6: "resources/audio/vo/vo_sorana_cheerB6.m4a",
  vo_anya_lvup:      "resources/audio/vo/vo_anya_lvup.m4a",
  vo_sorana_lvup:    "resources/audio/vo/vo_sorana_lvup.m4a",
  vo_sorana_roar:    "resources/audio/vo/vo_sorana_roar.m4a?v=184fbea0",   // ver -859：Ray 更新 5連完美戰吼   // 獵手的戰吼・連5盤那一發（ver -837 新錄音）
  vo_sorana_roar2:   "resources/audio/vo/vo_sorana_roar2.m4a",      // 獵手的戰吼・連3盤那一發
  se_luna_exc:       "resources/audio/vo/vo_luna_execution.m4a",    // 處決 EXSECUTIŌ cut-in
  /* ⚠ ver -641 改名 `se_saint_maxburst` → `vo_saint_maxburst`（它是語音）。
     ⚠ **檔案還躺在 `se/`**（同 `vo_lunaMG` 那一筆，等 Ray 點頭再搬 `vo/`）——
       所以路徑照實寫，不要照 `vo_` 前綴推資料夾。 */
  se_luna_mb:        "resources/audio/se/vo_saint_maxburst.m4a",     // Maximum Burst cut-in
  se_luna_obe:       "resources/audio/vo/vo_luna_obe.m4a",    // O.B.E. cut-in

  // 敵人攻擊音（依攻擊種類 kind：ult 大絕命中/不完美防禦格擋、delay 太慢、wrong 按錯）。
  em_slash:          "resources/audio/se/se_enemy_slash.m4a",    // 聖徒：大絕/不完美防禦/按錯
  se_slash:          "resources/audio/se/se_slash.m4a?v=1f6783d5",   // 米夏突刺（劇情 038）＋NI 劇情殺那一刀（ver -2019 由 story 的 SE_FILES 搬來：戰鬥那一邊只查 ASSETS）
  /* 米夏動作片的音（12-17 A.L.「先把可用的音效都接上」）：swing／flash／block 由庫裡的 _raw 揮刀聲剪出來 */
  se_preasure:       "resources/audio/se/se_preasure.m4a",       // 威壓（原劇情用，由 story 的 SE_FILES 搬來）
  se_clothes:        "resources/audio/se/se_clothes.m4a",        // 衣擺
  se_land:           "resources/audio/se/se_land.m4a",           // 落地
  se_flesh:          "resources/audio/se/se_flesh.mp3",          // 刀入肉
  se_sword_swing:    "resources/audio/se/se_sword_swing.m4a?v=65292ac9",    // 大揮刀（最響在 0.22 秒）
  se_sword_flash:    "resources/audio/se/se_sword_flash.m4a?v=6488e4bc",    // 閃身短風切（最響在 0.04 秒）
  se_sword_block:    "resources/audio/se/se_sword_block.m4a?v=04f03ca6",    // 雙手架刀硬擋的金屬聲
  em_smack:          "resources/audio/se/se_enemy_smack.m4a",    // 聖徒：延時懲罰
  se_crash_rocks:    "resources/audio/se/se_crash_rocks.m4a",    // 香爐蠍尾槌砸地（ver -2656）
  se_enemy_beast02:  "resources/audio/se/se_enemy_beast02.m4a?v=1ca22f42",  // 餓獸撲咬（ver -2657）
  se_enemy_bug01:    "resources/audio/se/se_enemy_bug01.m4a",    // 鐘殼蟲揮鉗（ver -2662）
  se_enemy_beast01:  "resources/audio/se/se_enemy_beast01.m4a?v=fa664115",  // 鎖鏈餓犬撲咬（ver -2664）
  se_enemy_beast04:  "resources/audio/se/se_enemy_beast04.m4a",  // 鎖鏈餓犬撲咬（ver -2666）
  em_shot:           "resources/audio/se/se_enemy_shot.m4a",     // Boss：延時懲罰
  em_revolver:       "resources/audio/se/se_enemy_revolver.m4a", // Boss：大絕/不完美防禦（左輪）
  em_dagger:         "resources/audio/se/se_enemy_dagger.m4a?v=608c768c", // Boss：按錯（ver -899 換新音，同名覆蓋 → ?v）
  se_brt_clash1:     "resources/audio/se/se_brt_clash1.m4a?v=1b4e028c",
  se_brt_clash2:     "resources/audio/se/se_brt_clash2.m4a?v=1a294a3b",
  se_brt_clash3:     "resources/audio/se/se_brt_clash3.m4a?v=92f09b4f",
  se_brt_clash4:     "resources/audio/se/se_brt_clash4.m4a?v=32348973",
  se_bulletguard:    "resources/audio/se/se_bulletguard.m4a?v=f8c96a23",   // 劈落：普攻被刀光擋下（ver -1957，米夏；由 enemy.spawnParry 播）
  /* 櫻花受擊（ver -899，Ray：「櫻花受擊音效是 se_enemy_sakura，只在第一 hit 播」）。
     ⚠ 它**不掛在 `HITFX.sakura.se` 上** —— 那條路是每一擊都播，而這一招一波三顆。
       由 `enemy.spawnSakura` 播，那一支「一陣風只跑一次」，所以自然只有第一下有聲。 */
  em_sakura:         "resources/audio/se/se_enemy_sakura.m4a",

  /* 普攻槍聲：**固定用 pistol_03，不隨機**（ver -37 定案；main.js 的 setShots）。
     pistol_01/02 的 ASSETS 鍵已清（ver -567）——音檔本身仍在 SE_FILES（劇情層在用），別刪檔。 */
  se_pistol_03:      "resources/audio/se/se_weapon_pistol_03.m4a",  // 普攻槍聲（現行）
  /* 鹿主的櫻花狂亂（ver -899，Ray：「音效用 sturm」）—— 與飛行頁的加速音同一支檔案
     （那邊是 `../resources/audio/se/sturm.m4a`，非 module 頁面自己 new Audio）。
     ⚠ 它**不是**一次性受擊音：由 `enemy.spawnSakura` 用 `SFX.playCue` 播、兩秒淡出，
       所以 `HITFX.sakura` 那一列刻意沒有 `se`（見那裡的說明）。
     ⚠ 增益查表的鑰匙是**檔名**（`sturm`），`tuning.fileGain` 早就有那一列。 */
  se_sturm:          "resources/audio/se/sturm.m4a",

  // BGM（loop、不可交疊，切歌時前一首淡出）。
  //  BGM 一律 .m4a（AAC-LC 96k，自 128k MP3 轉檔，體積 −24%）：全平台原生支援；
  //  .mp3 母帶在 resources/audio/bgm/_master/，需要重轉時用 ffmpeg -c:a aac -b:a 96k。
  bgm_home:      "resources/audio/bgm/bgm_title_elysium.m4a",  // 主選單（含次要選單）—— 12-07 Ray 換 Peritune「Elysium」（原 bgm_mainmenu，ogg 源轉 AAC 96k，7.0→3.5 MB）
  bgm_crisis:     "resources/audio/bgm/peritunematerial_crisis_loop.m4a?v=c8dffe27",   // 劇情/教學的緊張曲；教學結算也用它（ver -361，Ray：結算不要 result BGM）
  /* ══ 北方泊地那一段的三首（ver -614，Ray 交辦）══
       抵達／城鎮戰打完到 BOSS 登場前 → `bgm_suspense`（Suspense6）
       城鎮戰進行中                   → `bgm_crisis`（既有那一首）
       BOSS（紫黑之爪）               → `bgm_crimson`（Crimson Moon）
     ⚠ 兩首新的都要進 Credit（Ray 指定，見 index.html 的 BGM Source）。
     ⚠ 兩首都用 **m4a**（§6.6 的規約）：ogg 在 Safari 17 以前整個不支援，
       手機上會變成「那一段沒有音樂」。Crimson_Moon 的 m4a 版由 Ray 於 -615 補上。 */
  bgm_suspense:   "resources/audio/bgm/peritunematerial_suspense6_loop.m4a",
  /* 船戰兩首（ver -741，Ray：「船戰禍魘默認這一首」「船戰的空賊戰定成 bgm_piratebattle」）。
     空中戰的「默認」規則在 battleBgm.ship（main.battleBgmOf 讀）；
     空賊寫在 flight_pirate 卡上。 */
  bgm_epicbattle:   "resources/audio/bgm/peritunematerial_epicbattle_loop.m4a",
  bgm_havoc:        "resources/audio/bgm/peritunematerial_havoc_loop.m4a",   // 米夏戰（ver -1973，Ray 指定；原檔名 PerituneMaterial_Havoc_loop，改小寫）
  /* 安雅為夥伴時的戰鬥曲（ver -873，Ray 指定 BattleField4——混亂 session 遺失件補回）。 */
  bgm_battlefield4: "resources/audio/bgm/peritunematerial_battlefield4.m4a",
  bgm_foreboding:   "resources/audio/bgm/peritunematerial_foreboding_loop.m4a?v=cf4c4fe0",  // 深淵樹海（12-18 A.L.；uc_story 祭壇平台起，取代 misty）
  bgm_dramatic5:    "resources/audio/bgm/peritunematerial_dramatic5_loop.m4a?v=c901f20e",   // 樹寄生二番戰 uc_lift_dragon（12-18 A.L.）
  bgm_puppeteer:    "resources/audio/bgm/peritunematerial_puppeteer_loop.m4a?v=c14f9181",   // 安雅為夥伴時的戰鬥曲（12-18 A.L.；取代 BattleField4）
  bgm_frosylva:     "resources/audio/bgm/peritune_frosylva.m4a",   // 木雅克神殿（ver -876）
  bgm_lostplace:    "resources/audio/bgm/peritunematerial_lost_place4_loop.m4a",   // 鹿主異化～戰鬥（ver -877）
  bgm_moonlit:      "resources/audio/bgm/peritune_moonlit_dancer_loop.m4a",        // 聖索菲亞城（ver -1247）
  bgm_blackcrystal: "resources/audio/bgm/peritune_black_crystal_loop.m4a",         // 伊甸古墓（ver -1247）
  bgm_taisho2:      "resources/audio/bgm/peritunematerial_taishoroman_theme2_loop.m4a",   // 拉芬斯達爾城（ver -1248）
  /* ⚠⚠ 東方泊地（ver -1251，Ray：「東泊放這首」）。**這座城還沒有地圖內容**
     （`script/town.js` 沒有 `eastport`，12 張 `East_*` 背景一張都還沒交），
     所以這一首**現在還沒有人叫它** —— 素材、鑰匙、增益、Credit 先備好，
     `TOWNS.eastport` 建起來的那一刻只要寫 `bgm:'portside'` 就接上。
     ⚠ 先進來是刻意的：等到要用才補，就是 §6.6 那條「加音檔忘了補 fileGain」的溫床。 */
  bgm_portside:     "resources/audio/bgm/peritune_portside_cafe_loop.m4a",
  bgm_bustling:     "resources/audio/bgm/peritunematerial_bustling_village.m4a",          // 孤舟島（ver -2298，Ray 指定）                // 東方泊地（ver -1251，待 TOWNS.eastport）
  /* ══ 貝利薩爾那一段的三首（ver -1350，Ray 交件）══════════════════════════
     · `numina`    古城（`TOWNS.belisar.bgm`）
     · `gothic`    追擊戰開始之後 —— ⚠⚠ **到飛行畫面也要繼續不停**（見下）
     · `irregular` 飛行戰（空中戰）換成這一首
     ⚠⚠⚠ **`gothic` 只有 7.7 秒**（檔名就寫著 `loop_intro`，而庫裡沒有對應的
       loop 本體）—— 整段追擊＋上船都循環這 7.7 秒會很明顯。已回報 Ray。 */
  bgm_numina:       "resources/audio/bgm/peritunematerial_numina_loop.m4a",                 // 貝利薩爾古城（ver -1350）
  /* ⚠⚠ ver -1421（Ray：「追擊戰音樂改用這個 PerituneMaterial_Gothic_Dark_loop」）：
     原本指的是 `..._loop_intro` —— 那是 intro／loop 成對檔裡的 **intro 那一半**，
     只有 **7.78 秒**而且末秒仍滿音量沒收尾，所以聽起來是一段八秒的東西一直重播
     （-1420 Ray 回報「追擊戰的音樂是壞的」）。主體檔到了，改指它。 */
  bgm_gothic:       "resources/audio/bgm/peritunematerial_gothic_dark_loop.m4a",            // 追擊戰（-1350；-1421 改指主體檔）
  /* ══⚠⚠ **古墓・小隊分組之後那一段**（ver -1615，Ray：「劇情裡 execute 插畫那一拍起
     bgm 改成 PeriTune_Rituale Machina_loop，**直到我指定下一首**」）══
     ⚠ 檔名交件時是 `PeriTune_Rituale Machina_loop.m4a`（大寫＋空格）——
       已改成全小寫底線（ver -1554 的全庫規約，`check_lowercase_assets` 會擋）。
     ⚠ 「直到指定下一首」＝城上的 `bgmWhen` 那一條**刻意沒有 `until`**
       （`script/town.js` 的 `TOWNS.tomb.bgmWhen`）。要換就在那裡補一條排在它上面。 */
  bgm_rituale:      "resources/audio/bgm/peritune_rituale_machina_loop.m4a",
  bgm_nocturnal:    "resources/audio/bgm/peritune_nocturnal_bloom_loop.m4a",   // ver -2126：Stage 18 帝都旅店（Ray 交件，檔名改全小寫）
  bgm_irregular:    "resources/audio/bgm/peritunematerial_irregular_loop.m4a",
  bgm_prairie:      "resources/audio/bgm/peritunematerial_prairie4_loop.m4a",                // 平原古道（ver -1408，Ray 指定）
  /* 尼莫戰的預設曲（ver -1508，Ray：「PerituneMaterial_Prairie5_loop　Nemo 尼莫戰預設 bgm」）。
     ⚠ **尼莫那一場的戰鬥卡還不存在** —— 這一筆先把曲子接進管線（預載、音量、Credit），
       卡寫好之後在卡上寫 `bgm:'nemo'` 就會吃到它（`bgmSrc` 會退回 `asset('bgm_'+名字)`）。 */
  bgm_nemo:         "resources/audio/bgm/peritunematerial_prairie5_loop.m4a",                // 尼莫戰（ver -1508，Ray 指定）
  /* ══⚠⚠⚠ **東方泊地那一夜的兩首**（ver -1520，Ray 交件並指定進 Credit）══════════
     · `glasscradle` ＝ **安雅與米夏**那幾拍（旅店長談的米夏注視 CI、隔日審訊說破
       「謝索洛夫殿下」那一句）—— Ray 的括號寫的就是使用場景：`(Anya & Misha)`
     · `echoedart`   ＝ 守夜（獨自坐坐兩小時之後）
     ⚠⚠⚠ **這兩支音檔在這台 Windows 上還沒有**（Ray：「這台電腦沒有
       Peritune_Glass_Cradle_loop，**先寫，切回 mac 後就可以接上**」）——
       鑰匙、`BGM_FILES`、`BGM_ALIAS`、Credit 四個地方都已經備好，
       **檔案一放進 `resources/audio/bgm/` 就會響**，程式一個字都不必再動。
       ⚠ 在那之前 `playBgm` 抓不到只會靜靜地不出聲（不會壞、不會報錯）——
         所以**測不出來**，回到 Mac 要親耳聽一次。
     ⚠⚠ **檔名是照 Ray 給的字面 ＋ `.m4a`**（§6.6 的規約）。Mac 上跑一次
       `python3 tools/script_lint.py`：它會逐項對照資料夾，**名字拼錯就會報
       「BGM_FILES 表指到不存在的檔案」** —— 那一行就是答案，照著改。
     ⚠⚠ **`tuning.fileGain` 還沒量**（見那一節的空位）：沒有那一列＝增益 1
       ＝以母帶響度播出（§6.6）。檔案到了要跑 `tools/audio_scan.html` 補上，
       **不要憑感覺填一個數字**。 */
  bgm_glasscradle:  "resources/audio/bgm/peritune_glass_cradle_loop.m4a",                   // 安雅與米夏（ver -1520，Ray 指定）
  bgm_echoedart:    "resources/audio/bgm/peritune_echoed_art.m4a",                          // 守夜（ver -1520，Ray 指定）
  bgm_piratebattle: "resources/audio/bgm/bgm_piratebattle.m4a",
  /* 湖上甲板那一段（ver -744，Ray 的 stage5 稿）。 */
  /* 鏡湖的預設曲（ver -1542，Ray：「鏡湖預設 bgm 為 PeriTune_Sylblanc_loop」）。
     ⚠ 這是**這張圖自己的**那一首（`TOWNS.lake.bgm`）—— 尼莫戰的 `bgmAfter:'@town'`
       接回來的就是它（見那張卡）。 */
  bgm_sylblanc:     "resources/audio/bgm/peritune_sylblanc_loop.m4a",                     // 鏡湖（ver -1542，Ray 指定）
  bgm_emeraldhill:  "resources/audio/bgm/peritune_emerald_hill_loop.m4a",                 // 薇拉馮德港（ver -1765，Ray 指定）
  bgm_folkroma2:    "resources/audio/bgm/peritunematerial_folk_roma2_loop.m4a",           // 里朋莊園（ver -1785，Ray 指定；檔名改小寫）
  bgm_misty:        "resources/audio/bgm/peritune_misty_hollow_loop.m4a",
  bgm_whirlwind:    "resources/audio/bgm/peritune_whirlwind.m4a",   // 索菈娜為夥伴的戰鬥曲（ver -837；ver -1105 刪掉下面那份重複的）
  bgm_whistling:    "resources/audio/bgm/peritune_whistling_winds_loop.m4a",
  /* ver -745：Ray 交專用戰鬥圖（man_sorana.jpg → webp，原檔入 _originals）。 */
  enemy_man_sorana: "resources/enemy/man_sorana.webp?v=11180f49",
  enemy_sorana_guard: "resources/si/sorana_si_guard.webp?v=e18306d1",   // ver -2805：索菈娜敵人（閃避／格擋試演）的待機底圖
  bgm_crimson:    "resources/audio/bgm/peritune_crimson_moon_loop.m4a",
  /* 帝都第一夜的夢（ver -1888）。 */
  bgm_deepfrost:  "resources/audio/bgm/peritune_deep_frost_calling.m4a",
  bgm_retroroman: "resources/audio/bgm/peritunematerial_retroroman_battle.m4a",
  bgm_retroroman2: "resources/audio/bgm/peritunematerial_retroroman_battle2.m4a",   // ver -2119：碼頭戰・愛里歐
  bgm_cecilie:    "resources/audio/bgm/peritunematerial_world_op2.m4a",   // 賽西莉的專用曲（World OP2）
  /* 打靶場（計時挑戰）專屬曲（ver -658（-893 前用詞），Ray：「所有打靶遊戲都用這個音樂」）。
     ⚠ 哪一場用它**不寫在卡上**而是規則：見下面的 `battleBgm.timeAttack`。 */
  bgm_hopstep:    "resources/audio/bgm/peritune_hopstep_battle_loop.m4a",
  bgm_battle:    "resources/audio/bgm/bgm_battle.m4a",      // 戰鬥（驅逐開始插入瞬間起播）
  /* ⚠ ver -1564（Ray：「並把 mission faild 換成這一首」）：任務失敗改用 Hesitation。
     ⚠ `bgm_missionfailed.m4a` **留著不刪**（回收區是唯一的刪除出口，§5）——
       它現在沒有人讀，要換回來只動這一行。 */
  bgm_lose:      "resources/audio/bgm/peritunematerial_hesitation_loop.m4a", // 任務失敗（驅逐失敗插入起播）
  bgm_result:    "resources/audio/bgm/bgm_result.m4a",      // 結算（驅逐完成頁被點掉後起播）
  bgm_boss:      "resources/audio/bgm/bgm_boss.m4a",        // Boss 戰（點下迎擊起播）
  bgm_intruder:  null,   // （無獨立亂入曲；亂入＝Boss，走 bgm_boss）

  // 語音（每個 cut-in 各一支；檔名 VO_<情境>）
  vo_saint_install: null,   // 聖徒化降臨（SAINT INSTALL）→ VO_SaintInstall
  vo_maxburst:      null,   // Maximum Burst            → VO_MaxBurst
  vo_exsectio:      null,   // EXSECUTIŌ（處決）         → VO_Exsectio
  vo_obe:           null,   // O.B.E.                   → VO_OBE
  vo_life_return:   "resources/audio/vo/vo_renee_lifereturn.m4a",     // 生命歸還（蕾妮·主動）— partner.lifeReturn 播
  vo_death_guard:   "resources/audio/vo/vo_renee_deathguard.m4a",     // 即死防禦（蕾妮·被動）— partner.tryDeathGuard 播
  vo_supply_refill: "resources/audio/vo/vo_malzeno_supplyrefill.m4a",   // 前線補給（馬季諾·主動）— partner.supplyRefill 播
  vo_hc_rounds:     "resources/audio/vo/vo_malzeno_hcrounds.m4a",   // 高裝藥彈（馬季諾·被動）— partner.checkLowHpBuff 播
  vo_dual_wield:    null,   // 雙槍破防                 → VO_DualWield
  vo_new_hustle:    null,   // Boss 遭遇 / 亂入          → VO_NewHustle
};

/* ══ 戰鬥對白用的立繪鍵（ver -429）══════════════════════════════════════
   ⚠⚠ **路徑不在這裡寫死**：`script/speakers.js` 的 `ART` 才是立繪的唯一真相
     （檔名、取景值都在那邊，鐵律 7）。這裡只是把「戰鬥對白要用到的那幾張」
     掛上 ASSETS 鍵 —— `modules/tutorial.js` 的 `asset(key)` 與
     `config.tutorial.portraitFrames` 都以鍵查表。
   ⚠ **只列真的用得到的**：`ART` 每個角色有二十幾張差分，整批掛上去這張表就沒有
     「哪幾張是戰鬥對白要用的」這個資訊了（查起來也慢）。
   ⚠ 加一句新台詞要用新差分時，在這裡補一筆就好，取景值會自己跟著來。 */
/* ══⚠⚠⚠ **卡上宣告了出沒地的怪 → 自動生一張場次卡**（ver -1598）══════════════
   Excel 的「出沒地」（`spawnAt`）刷出來的是**敵人卡**的 key，而整個戰鬥層到處在問
   **`GAME_CONFIG.battles[id]`**（實測 9 處：`midSession`／`battleBgmOf`／
   `storyBattleEnd`／`saint`／`story` 的續播…）—— 表上沒有那一張的話，
   每一處都拿到 undefined，而**沒有任何一處會報錯**：
     · `midSession()` 回假 ⇒ **每打一場就結算一次**（Ray 連報兩次）
     · 交棒回程、BGM、劇情戰判定…全部走預設值
   ⚠⚠⚠ **-1594／-1597 我試過「就地合成一張 `{enemy,session}`」兩次，兩次都只治好
     自己看到的那一處** —— 那正是鐵律 8 的病：同一個判斷散在九個地方，
     合成的那一張**不在那張表上**，所以九處裡只有我改的那一處認得它。
   ⇒ 正解是**讓那張卡真的存在**：在這裡一次生好，九處自動都對。

   · `session:'<圖>_wild'` ＝整張探索地圖算**一局**（§6.5.4.3）：中間打幾場都不結算，
     **走到安全點（`rest:true`）才閉棺** —— 命名跟著既有的走（`sf_wild`／`ruins_wild`）。
   · 出沒地寫了好幾張圖時取**第一張**當局 id（同一隻在兩張圖都出，局跟著第一張）。
   ⚠ **已經有同名場次卡的不覆蓋**：手寫的那一張永遠優先（要 bgm／talk／sessionEnd
     就自己開一張）。 */
(function wildBattlesFromSpawnAt(){
  const B = GAME_CONFIG.battles, E = GAME_CONFIG.enemies;
  if(!B || !E) return;
  for(const k in E){
    const at = E[k] && E[k].spawnAt;
    if(!at || B[k]) continue;
    const first = String(at).split(/[，,]/)[0].trim();
    const map = (first.split(':')[0] || '').trim();
    if(!map) continue;
    B[k] = { enemy:k, session: map + '_wild' };
  }
})();

(function tutPortraits(){
  const need = { nouvelle:['steady','run','stare','faint'], renna:['shock','run','intense2','smile','upset'],
                 anya:['scare','nod','panic'],   // 地下古城第一場（怕蟲，12-15）
                 /* ver -839：夏爾村村戰的戰鬥內對白。 */
                 sorana:['guardtalk','ready','think','talk','panic'],
                 sh_villager:[], sh_villager2:[], sh_chief:[],
                 /* ver -1886：帝都第一夜的夢境戰。 */
                 cecilie:['saintinstall'] };
  for(const who in need){
    const A = ART[who]; if(!A) continue;
    ASSETS['tut_'+who] = A.base;
    for(const e of need[who]){
      const v = A.expr && A.expr[e];
      if(v && v.src) ASSETS['tut_'+who+'_'+e] = v.src;
    }
    /* 其餘差分也掛上（12-15）：✎ 對話編輯面板要能選這個角色的每一張。⚠ 登記本身不載任何東西（鐵律 13）；
       取景值同樣抄 `ART`，`portraitFrames` 已經有的那幾筆不動。 */
    const F = GAME_CONFIG.tutorial.portraitFrames;
    for(const e of Object.keys(A.expr||{})){
      const v = A.expr[e], k = 'tut_'+who+'_'+e;
      if(!v || typeof v!=='object' || !v.src) continue;
      if(!ASSETS[k]) ASSETS[k] = v.src;
      if(!F[k] && v.bot!=null) F[k] = Object.assign({ cm:A.cm, standCm:A.standCm, fxShift:A.fxShift, yShift:A.yShift }, v);
    }
  }
})();

/* ══⚠⚠ 賽西莉的搭檔卡（ver -1886，Ray：「賽西莉的能力就是九星滿級的諾薇兒」）══
   **照抄諾薇兒那張卡**（同一套被動／主動／聖徒化），只換掉「她是誰」的那幾格：名字、立繪、
   各種 cut-in（`ci_cecilie_*`）、語音（ver -1919 起有自己的四支 `vo_cec_*`）。
   ⚠ 用程式抄不手寫第二份：諾薇兒的卡日後改了數值，這一張自動跟上（鐵律 7）。
   ⚠ 「九星滿級」走 `girls.proxy`：`progress.girlBonus` 問到她時一律當作**諾薇兒九顆全亮**
     （唯一的計算點，鐵律 7）—— 她不在 `girls.who` 裡，整備頁不會出現她的升級條。
   ⚠ 她不在任何搭檔池裡：只有戰鬥卡明寫 `partner:'cecilie'` 的那一場會是她。 */
(function ceciliePartner(){
  const P = GAME_CONFIG.partners, N = P && P.nouvelle; if(!N) return;
  const C = JSON.parse(JSON.stringify(N));
  Object.assign(C, { name:i18nT('賽西莉'), image:'partner_cecilie', cutin:'cutin_cecilie_saint',
    selectVoice:null, levelUpVoice:null, faceSpent:null,
    cheerVoice:['vo_cecilie_cheer1','vo_cecilie_cheer2','vo_cecilie_cheer3','vo_cecilie_cheer4','vo_cecilie_cheer5','vo_cecilie_cheer6','vo_cecilie_cheerB1','vo_cecilie_cheerB2','vo_cecilie_cheerB3','vo_cecilie_cheerB4','vo_cecilie_cheerB5','vo_cecilie_cheerB6'],   // 讚聲（ver -3055）
    /* 聖徒化的發動／結局演出改讀這幾格（saint.js，沒寫＝照舊諾薇兒那一套）。 */
    /* ver -1919：她有配音了（SI／OBE／即死防禦／生命歸還）。 */
    saintCutin:'cutin_cecilie_saint', saintVoice:'vo_cec_saint',
    obeCutin:'cutin_cecilie_obe', obeVoice:'vo_cec_obe', returnCutin:'cutin_cecilie_return',
    /* 失誤語音（ver -2961，同諾薇兒／索菈娜的 missVoice，五支輪播）：
       1 ちゃんとやりなさい！／2 どこ狙ってるの？／3 訓練でもサボった？／4 （嘆）見てらんないわね。／5 足引っ張らないでちょうだい。
       ver -3031：已換成 ElevenLabs 付費帳號重生版（聲音 Ayaka，Ray：「都用A」）。 */
    missVoice:['vo_cecilie_miss1','vo_cecilie_miss2','vo_cecilie_miss3','vo_cecilie_miss4','vo_cecilie_miss5'] });
  if(C.passive) Object.assign(C.passive, { cutin:'cutin_cecilie_guard', voice:'vo_cec_guard' });
  if(C.active)  Object.assign(C.active,  { cutin:'cutin_cecilie_return', voice:'vo_cec_return' });
  P.cecilie = C;
  const G = GAME_CONFIG.girls = GAME_CONFIG.girls || {};
  G.proxy = Object.assign({}, G.proxy, { cecilie:{ as:'nouvelle', allStars:true } });
})();

/* 守城戰灰衣那一局的收段版（ver -2343）：`ws_purple_N_end` ＝同一張卡＋`sessionEnd`（town 的 defendActDue 挑最後一場用）。
   ⚠ 用程式抄不手寫第二份（鐵律 7）。 */
(function wsDefEnd(){
  const B = GAME_CONFIG.battles; if(!B) return;
  for(let n=1;n<=5;n++){ const k='ws_purple_'+n; if(B[k]) B[k+'_end'] = Object.assign({}, B[k], { sessionEnd:true }); }
})();

/* ══ 尼莫的搭檔卡（ver -2335，西泊夢魘米夏戰「伙伴為尼莫」）══
   底子照賽西莉的先例抄諾薇兒那張（共用的欄位與九星代理），三招在下面換成尼莫自己的（ver -2336）。
   ⚠ 不在任何搭檔池裡：只有戰鬥卡明寫 `partner:'nemo'` 的那一場會是他。 */
(function nemoPartner(){
  const P = GAME_CONFIG.partners, N = P && P.nouvelle; if(!N) return;
  const C = JSON.parse(JSON.stringify(N));
  Object.assign(C, { name:i18nT('尼莫'), image:'partner_nemo', cutin:'cutin_nemo_dual',
    selectVoice:null, levelUpVoice:null, faceSpent:null,
    saintCutin:'cutin_nemo_dual', saintVoice:null, obeCutin:'cutin_nemo_dual', obeVoice:null, returnCutin:'cutin_nemo_dual' });
  /* ver -2336（Ray 交卡）：三招換成尼莫自己的。
     · 變身＝戰犬圍獵（`hunt`，saint.activateHunt：右滑；破防計當時間、滿 15 秒、每 0.2~0.4 秒替玩家點一格、不佔 Install 槽）
     · 被動＝彈雨風暴（`bulletStorm`，combat.brFollow：BR 每一槍之後 0.1~0.3 秒尼莫跟一槍）—— 插圖已有、之後補上
     · 主動＝彈幕支援（`barrage`，partner.js：上滑清掉場上所有攻擊圈；破防計滿就 reload）—— 插圖還沒有，先不演 cut-in */
  C.install = { name:i18nT('戰犬圍獵'), en:'HOUND HUNT',
    desc:i18nT('發動方式：戰鬥畫面右滑<br>')+i18nT('消耗破防計，尼莫自動逐格擊破數字格。破防計全滿可持續 15 秒，同一場可重複使用。') };
  C.hunt = { name:i18nT('戰犬圍獵'), en:'HOUND HUNT', sec:15, gap:[0.2,0.4], cutin:'cutin_nemo_dual' };
  C.passive = { key:'bulletStorm', name:i18nT('彈雨風暴'), en:'Bullet Storm', delay:[0.1,0.3], cutin:null, voice:null,
    desc:i18nT('彈雨傾洩期間，每開一槍，尼莫也會跟著開一槍。') };
  C.active = { key:'barrage', name:i18nT('彈幕支援'), en:'Barrage Support', context:'board', reloadOnFull:true, cutin:null, voice:null,
    desc:i18nT('發動方式：戰鬥畫面上滑。<br>')+i18nT('清除畫面上所有攻擊圈。破防計集滿時可再次使用。') };
  C.perk = i18nT('彈雨風暴（被動）＋彈幕支援（主動）＋戰犬圍獵（變身）');
  P.nemo = C;
  const G = GAME_CONFIG.girls = GAME_CONFIG.girls || {};
  G.proxy = Object.assign({}, G.proxy, { nemo:{ as:'nouvelle', allStars:true } });
})();

/* ---- 小工具：從 ASSETS 取素材（找不到回傳空字串，不會壞）---- */
/* ══ 武器規格文字（ver -377）══
   ⚠⚠ **武器的數值只有一份**：`weapons[].hits/dmgPerHit/defenseDamageScale/…`。
     說明文字由這裡**算出來**，不要在 `desc` 裡再手寫一次數字（鐵律 7）——
     以前那樣寫，改了數值而忘了改文案，玩家看到的規格就是錯的。
     `flavor` 只留一句風味（「攻守均衡的可靠選擇」），那一句沒有數字。
   ⚠ 出擊整備的卡（`weapon.js`）與槍店（`loot.js`）**共用這一支**。 */
/* ⚠⚠ **武器數值的唯一入口**（ver -378）：`story` 為真時套上本篇的覆寫。
   試玩版（首頁出陣／教學）傳 false 或不傳 —— 那一組數值一個字都不會動。 */
export function weaponOf(key, story){
  const w=(GAME_CONFIG.weapons||{})[key];
  if(!w) return null;
  return (story && w.story) ? Object.assign({}, w, w.story) : w;
}
/* ══⚠⚠ 三級防禦逐帶的行為（ver -706，Ray 交規格）══════════════════════════
   Ray：「遊戲的爽感要大於難度，我把難度放在角色攻略與解鎖劇情還有升級素材」

   一張表講完三帶，**卡上寫、這裡讀，只有這一個計算點**（鐵律 1＋7）：
     `bands.block`（黃）／`bands.perfect`（橘）／`bands.counter`（紅，可省略）
   每一帶的欄位：
     `counter:true` 這一帶也反擊（紅圈永遠反擊，不必寫）
     `dmgPerHit:N`  這一帶的反擊**每發絕對傷害**（卡上寫幾就存幾，同敵人卡的原則）
     `dmgScale:x`   或用比例（沒寫 `dmgPerHit` 時才看）；兩個都沒寫＝全額
     `dmgRoll:[…]`  **每一發從這幾個值裡等機率抽**（ver -708，Ray：「1 跟 0 是黃圈的
                    時候跳的數字，只有 1 跟 0，機率一半，不要全都 1 很沒感」）——
                    它蓋過上面兩個。⚠ 與 `hit`（命中率）是**兩件事**：沒中跳 MISS，
                    抽到 0 跳的是**數字 0** —— 那是「打到了但只有一點」，讀感不同。
     `hit:0..1`     命中率（沒寫＝1）。⚠ **第一發一定命中**，見 weapon.weaponCounter
     `take:0..1`    這一帶挨多少大絕傷（沒寫＝0 免傷；紅圈永遠 0）
   ⚠⚠ **會反擊的帶就不挨傷**（ver -709，Ray：「現在點黃圈還是受擊」）——
     -706 我在機槍的黃圈留了 `take:0.5`（沿用舊的減傷 50%），那是我自己加的，
     Ray 的規格只講了命中率。整套的讀法是：**擋下來就是擋下來了**，
     「點了還是會挨打」是**狙擊獨有**的性格（黃 1/2、橘 1/4），不是通則。
   ⚠ 欄位保留（日後真的要一把「能反擊但擋不乾淨」的槍還是寫得出來），
     只是現在沒有人用它 —— 除了狙擊那兩帶。
   ⚠ 舊欄位 `defenseDamageScale`／`perfectDmgPerHit`／`noPerfectBand` **已退役**
     —— 六張卡全部改寫成 `bands`，不留第二套（鐵律 7）。
   ⚠ 本篇與試玩版**行為相同**（Ray：「試玩版跟著改」），所以 `bands` 只寫在卡本體；
     `story:{}` 只覆寫數值（hits／dmgPerHit）。 */
export function weaponBand(w, grade){
  const b = (w && w.bands && w.bands[grade]) || {};
  const full = (w && w.dmgPerHit) || 0;
  const dmgPerHit = (b.dmgPerHit!=null) ? b.dmgPerHit
                  : (b.dmgScale!=null ? Math.max(1, Math.round(full*b.dmgScale)) : full);
  return {
    counter: (grade==='counter') ? true : !!b.counter,
    dmgPerHit,
    scale: full ? (dmgPerHit/full) : 1,
    roll: Array.isArray(b.dmgRoll) ? b.dmgRoll.slice() : null,
    hit:  (b.hit!=null) ? b.hit : 1,
    take: (grade==='counter') ? 0 : ((b.take!=null) ? b.take : 0),
  };
}
/* 黃圈反擊把延時往前推幾秒（12-22）：`sup`＝這把槍現在的壓制力（progress.subSuppress(id)）。戰鬥（defense）與規格表都問這一支。 */
export function blockPushSecOf(sup){
  const S=(GAME_CONFIG.tuning||{}).suppress||{}, base=(S.sub!=null?S.sub:0.3), s=Math.max(0, Math.min(1, sup!=null?sup:base));
  return Math.max(0, (+S.blockPushSec||0) * (1-s)/Math.max(0.01, 1-base));
}
export function weaponStatRows(key, story, mul, sup){
  const w=weaponOf(key, story); if(!w) return [];
  /* ⚠ `mul`＝改裝後的火力乘數（ver -1881，Ray：「副武器花錢改裝也沒有看到效果」）——
     由呼叫端問 `progress.subgunPowerMul(id)` 傳進來（config 構不到 progress）。
     沒傳＝1＝印基礎值。 */
  const M = (mul>0) ? mul : 1;
  const sc = n => Math.round(n*M);
  const shots = n => (w.hits>1 ? w.hits+i18nT('發×')+n+i18nT('傷害') : i18nT('單發')+n+i18nT('傷害'));
  /* 一帶一句：會反擊就報反擊的份量（帶命中率），不反擊就報減傷。 */
  const line = (g)=>{
    const b=weaponBand(w,g);
    if(b.counter){
      const n = b.roll ? (sc(Math.min(...b.roll))+'~'+sc(Math.max(...b.roll))) : sc(b.dmgPerHit);
      return shots(n) + (b.hit<1 ? i18nT('（命中')+Math.round(b.hit*100)+i18nT('%）') : '');
    }
    return b.take>=1 ? i18nT('無減傷效果') : (b.take<=0 ? i18nT('完全防禦') : i18nT('減傷')+Math.round((1-b.take)*100)+'%');
  };
  const crit = (w.critRate!=null ? w.critRate : GAME_CONFIG.tuning.counterCritRate);
  const rows=[[i18nT('分類'), i18nT(w.cat)||'—'], [i18nT('黃圈'), line('block')], [i18nT('橘圈'), line('perfect')],
              [i18nT('反擊'), shots(sc(w.dmgPerHit))], [i18nT('暴擊率'), Math.round(crit*100)+'%']];
  if(M>1) rows.push([i18nT('改裝加成'), '+'+Math.round((M-1)*100)+'%']);
  /* 壓制力（ver -3041）：`sup`＝呼叫端問 progress.subSuppress(id) 傳進來（含改裝階；config 構不到 progress）；沒傳就印卡上的基礎值。只有本篇印。 */
  { const sp = (sup!=null) ? sup : (story ? (w.suppress!=null ? w.suppress : ((GAME_CONFIG.tuning||{}).suppress||{}).sub) : null);
    const rm=(((GAME_CONFIG.tuning||{}).suppress||{}).bandMul||{}).counter;
    const om=(((GAME_CONFIG.tuning||{}).suppress||{}).bandMul||{}).perfect||0;   // 橘圈退幾成（12-22 三圈都吃制止力）
    if(sp!=null) rows.push([i18nT('壓制力'), Math.round(sp*100)+'%'+((rm>0 && rm!==1) ? i18nT('（紅圈 ')+Math.round(Math.min(1,sp*rm)*100)+'%）' : (rm===1 ? i18nT('（紅圈）') : ''))]);
    if(sp!=null && om>0) rows.push([i18nT('橘圈壓制'), Math.round(Math.min(1,sp*om)*100)+'%']);
    if(sp!=null && blockPushSecOf(sp)>0) rows.push([i18nT('黃圈延時'), '+'+(Math.round(blockPushSecOf(sp)*100)/100)+i18nT(' 秒')]); }
  /* 裝填時間（ver -1009，Ray：「每一把步槍都描述加上裝填時間 3 秒」）：
     ⚠ **算出來的不是手寫的**（鐵律 7）—— 數字只有卡上的 `counterCdSec` 一份，
       改秒數不必回頭改文案；沒有這一格的槍不長這一列。 */
  /* ver -1781：彈數／裝填時間（卡上 `mag`／`reloadSec`，試玩版沒有這兩格就不長這兩列）。 */
  if(w.mag>0) rows.push([i18nT('彈數'), w.mag+i18nT(' 發')]);
  if(w.reloadSec>0) rows.push([i18nT('裝填時間'), w.reloadSec+i18nT(' 秒')]);
  if(w.maxMod) rows.push([i18nT('最大改裝等級'), String(w.maxMod)]);   // 卡上就寫「5」，不加單位
  /* 改造滿級特效（ver -1781，卡上的 `perk`）：還沒定就寫「未定」—— 欄位先讓玩家看得到。 */
  if(w.maxMod) rows.push([i18nT('改造滿級'), (w.perk && w.perk.name) ? w.perk.name : i18nT('（未定）')]);
  return rows;
}
/* 卡片上那一段（與 -376 之前手寫的 `desc` 同樣的排版，只是現在是算出來的）。 */
export function weaponDescText(key, story, mul, sup){
  const w=weaponOf(key, story); if(!w) return '';
  const rows=weaponStatRows(key, story, mul, sup).slice(1);   // 第一列一定是「分類」（ver -1909：不拿中文字串比對，切語言才不會壞）
  return i18nT('反擊效果\n') + rows.map(r=>r[0]+i18nT('：')+r[1]).join('\n') + (w.flavor ? '\n'+w.flavor : '');
}

/* ══ 搭檔的 CI 名單與「播得到幾格」—— **唯一的一份**（ver -2056，Ray：「做預算檢查，主被動技也接進預熱」）══
   遊戲（saint 的預熱／發動）與 `tools/script_lint.py` 的解碼預算檢查**都呼叫這兩支**（鐵律 7）：
   名單算錯一次，預熱與預算一起錯，不會出現「lint 說沒超、遊戲其實暖了更多」。
   · 名單＝**卡上所有叫 *cutin／*Cutin 的欄位**（字串或陣列，含主動技／被動技／共鬥收尾…巢狀也算）
     ＋本篇才有的那幾張（聖徒化降臨、OBE、惡夢化的 MB／熔斷）。⚠ 列死名單的話，下一張新技能 CI 就會漏。 */
export function installCiKey(pk, story){
  const pc=(GAME_CONFIG.partners||{})[pk]||{};
  if(story && pc.saintCutin) return pc.saintCutin;                 // 搭檔卡自己的那一張（ver -1886）
  if(story && pk==='nouvelle') return 'cutin_nouvelle_saint';
  return 'cutin_saint_luna';
}
/* 破防 cut-in 用哪一張（ver -454 分流：本篇＝托爾斯滕、試玩版＝Luna）。ver -2088 抽出來：
   weapon.activateDual 播它、partnerCiKeys 把它排進預熱 —— 只有這一處判定（鐵律 7）。 */
export function dualCiKey(story){ return story ? 'cutin_dual_torsten' : 'cutin_saint'; }
export function partnerCiKeys(pk, story){
  const pc=(GAME_CONFIG.partners||{})[pk];
  /* ⚠ 沒有搭檔（solo 戰／諾薇兒不在隊上）也要暖破防 CI（ver -2258，Ray：「無夥伴時 br 不跑動畫是錯的」）——
     以前這裡直接回空陣列，BR 的影片從來沒被預熱，`playCiAnim` 只好退成靜態圖。 */
  if(!pc) return story ? [dualCiKey(story), 'cutin_exc_torsten'] : [dualCiKey(story)];
  const out=[], add=k=>{ if(typeof k==='string' && k && out.indexOf(k)<0) out.push(k); };
  const walk=o=>{ if(!o || typeof o!=='object') return;
    for(const f in o){ const v=o[f];
      if(/cutin$/i.test(f)) (Array.isArray(v) ? v : [v]).forEach(add);
      else if(v && typeof v==='object') walk(v); } };
  walk(pc);
  const NI=(GAME_CONFIG.tuning||{}).nightmare||{};
  if(story && pk==='anya') [NI.burstCutin, NI.meltdownCutin].forEach(add);
  else if(story && pk==='sorana'){ /* 共鬥：卡上的 cutin／coop.endCutin 已由 walk 收進來 */ }
  else { add(installCiKey(pk, story)); add(story ? (pc.obeCutin || 'cutin_obe_nouvelle') : 'cutin_obe'); }
  add(dualCiKey(story));   // 破防 CI 每場都可能出（不分搭檔）；ver -2088 起本篇那張是影片，要暖
  /* 處決／MB（聖徒化結局那一層）：本篇是托爾斯坦的影片（ver -2184），每場都可能出 —— 一起暖，不然第一次只會播靜態佔位。 */
  if(story){ add('cutin_exc_torsten'); if(!(pk==='anya' || pk==='sorana')) add('cutin_mb_torsten'); }
  return out;
}
/* 這張 CI 的動檔**實際播得到幾格**：CI 只有 `cutinDur` 那麼長，撤出之後的格子永遠不會顯示 ——
   預熱只暖這幾格、預算也只算這幾格（ver -2053／-2056）。沒有動檔＝0。 */
export function ciShownFrames(key){
  const T=GAME_CONFIG.tuning||{}, A=(T.cutinAnim||{})[key]; if(!A || A.video) return 0;   // 影片不逐格解碼（ver -2057）
  const P=A.pick||{}, a=P.from||0, b=(P.to!=null?P.to:A.frames), st=P.step||1;
  const all=Math.max(0, Math.ceil((b-a)/st));
  const ms=A.fps ? 1000/A.fps : (A.ms||1500)/(all||1);
  const dur=((T.cutinDur||{})[key])||1500;
  return Math.min(all, Math.ceil(dur/ms)+1);
}
/* ══ 怪的待機循環（ver -2075，Ray：「把怪的待機動作都接上」）══ 立繪檔的基底名 → 待機動檔資料夾（anim.json＋frame_NN）。
   由 tools/anim/deliver_idle_lite.py 轉檔（動畫產線 tivot_wan/out/monsters，24 格 3 秒 8fps 循環；格子維持產出解析度的 3/4，解碼約 14 MB／隻）。
   enemy.idleDirFor 查這張表：卡上 `image` 指到的那張圖有登記就自動播（不必逐張改卡）；卡上寫 `idle:false` ＝個案關掉。
   ⚠ mon_beast_altar 沒收：動畫去背把身體吃掉一半（交件時剔除）。 */
/* 飛行怪（ver -2647，Ray：「中間那隻也是飛行怪 飛行的都要上下晃動」）：怪種（立繪檔名）層級 —— 群戰裡的這幾種一律上下晃。
   編組成員在編輯器勾了「飛行」（✈，`air`）的也晃（那一格同時管不畫影子）。實作只有 enemy 的 `bobOn`／`.eg-bob`。 */
export const ENEMY_FLY = ['mon_canyon_bonecrow_dark', 'mon_canyon_saintvulture_dark', 'mon_canyon_pilgrimmass_dark'];
export const ENEMY_IDLE = {
  /* 帝都追擊戰 教廷衛士 16 人 I（12-20；A.L. 剪的 capguards_cut 27 格，「idle都這樣剪」） */
  cap_hotel1: 'resources/enemy/anim/cap_hotel1_idle_v1_slim/',
  cap_hotel2: 'resources/enemy/anim/cap_hotel2_idle_v1_slim/',
  cap_hotel3: 'resources/enemy/anim/cap_hotel3_idle_v1_slim/',
  cap_uptown1: 'resources/enemy/anim/cap_uptown1_idle_v1_slim/',
  cap_uptown2: 'resources/enemy/anim/cap_uptown2_idle_v1_slim/',
  cap_uptown3: 'resources/enemy/anim/cap_uptown3_idle_v1_slim/',
  cap_uptown4: 'resources/enemy/anim/cap_uptown4_idle_v1_slim/',
  cap_square1: 'resources/enemy/anim/cap_square1_idle_v1_slim/',
  cap_square2: 'resources/enemy/anim/cap_square2_idle_v1_slim/',
  cap_square3: 'resources/enemy/anim/cap_square3_idle_v1_slim/',
  cap_square4: 'resources/enemy/anim/cap_square4_idle_v1_slim/',
  cap_square5: 'resources/enemy/anim/cap_square5_idle_v1_slim/',
  cap_downtown1: 'resources/enemy/anim/cap_downtown1_idle_v1_slim/',
  cap_downtown2: 'resources/enemy/anim/cap_downtown2_idle_v1_slim/',
  cap_downtown3: 'resources/enemy/anim/cap_downtown3_idle_v1_slim/',
  cap_downtown4: 'resources/enemy/anim/cap_downtown4_idle_v1_slim/',
  man_misha_guard1: 'resources/enemy/anim/man_misha_guard1_idle_v2_slim/',   // 米夏親衛隊 前景士官 I（12-20 A.L. 剪 miguards_cut_6 28 格，嘴閉上、下巴固定跟頭走）
  man_misha_guard2: 'resources/enemy/anim/man_misha_guard2_idle_v1_slim/',   // 米夏親衛隊 金髮 I（12-20 A.L. 剪 miguards_cut_4 28 格，補過腳）
  man_misha_guard3: 'resources/enemy/anim/man_misha_guard3_idle_v1_slim/',   // 米夏親衛隊 老兵 I（12-20 A.L. 剪 miguards_cut_5 27 格，補過腳）
  mon_tree_dragon_lift_slim: 'resources/enemy/anim/mon_tree_dragon_lift_slim_idle_v3/',   // 樹寄生龍二番戰 I（12-15 A.L. 剪 treeliftC_idle_fix_cut：48 張 64 拍，停格走 seq）
  mon_uglake_rootgnat_side: 'resources/enemy/anim/mon_uglake_rootgnat_idle_a0_v1_slim/',   // 吸根蚊 I（12-12 Ray：「不要縮 要接上 那就用A的第一格生I」→ Wan 以 A 第 0 格起訖循環，Ray 剪 uglake_rootgnat_wan_idle_a0_v1_cut 7 格）：box＝A 第 0 格同一個框（E 也是），A 從這裡直接放大到滿版
  mon_uglake_saccrown_side: 'resources/enemy/anim/mon_uglake_saccrown_side_idle_v1_slim/',   // 囊冠飛魘 I（Ray 剪過 22 格）
  mon_uglake_fireflyqueen_side: 'resources/enemy/anim/mon_uglake_fireflyqueen_side_idle_v1_slim/',   // 螢光蟲后 I（Ray 剪 Wan 21 格，再逆時針轉 20 度）
  mon_uglake_barkwasp_side: 'resources/enemy/anim/mon_uglake_barkwasp_side_idle_v1_slim/',   // 樹皮巢蜂 I（12-12 Ray 剪 28 格）
  mon_uglake_spider_front: 'resources/enemy/anim/mon_uglake_spider_front_crawl_idle_v1_slim/',   // 骨蕨懸刺者 I（Ray 剪 20 格，貼洞壁原地爬）
  mon_uglake_sewnwing_side: 'resources/enemy/anim/mon_uglake_sewnwing_side_idle_v1_slim/',   // 地下湖遭遇用 I（Ray 剪過，12-14 接進）
  mon_uglake_sicklearm_side: 'resources/enemy/anim/mon_uglake_sicklearm_side_idle_v1_slim/',   // 地下湖遭遇用 I（Ray 剪過，12-14 接進）
  mon_uglake_swarmling_side: 'resources/enemy/anim/mon_uglake_swarmling_side_idle_v1_slim/',   // 地下湖遭遇用 I（Ray 剪過，12-14 接進）
  mon_uglake_hornbeetle_side: 'resources/enemy/anim/mon_uglake_hornbeetle_side_idle_v1_slim/',   // 地下湖遭遇用 I（Ray 剪過，12-14 接進）
  mon_uglake_tailhawk_side: 'resources/enemy/anim/mon_uglake_tailhawk_side_idle_v1_slim/',   // 地下湖遭遇用 I（Ray 剪過，12-14 接進）
  mon_uglake_budlantern_side: 'resources/enemy/anim/mon_uglake_budlantern_side_idle_v1_slim/',   // 地下湖遭遇用 I（Ray 剪過，12-14 接進）
  /* ⚠ ver -2176（Ray：「人以外的待機全部 f 數減半 freeze x2 交件」→「把敵待機全接上」）：
     怪一律改指 `_idle_v2`（v1 的偶數格，12 格 4fps，總長仍 3 秒）；**人類不改**（米夏照舊 24 格 8fps）。
     v1 資料夾留著，Ray 確認後走 tools/recycle.sh 回收。 */
  saint_ug_giant: 'resources/enemy/anim/saint_ug_giant_idle_v1_slim/',   // 地下聖徒待機（ver -2850，Ray 剪的 faceless_idle2_cut：重呼吸＋反覆握拳，28 格 24fps loop）
  npc_guildhunter_neutral: 'resources/enemy/anim/npc_guildhunter_neutral_idle_v1_slim/',   // 賞金獵人待機（ver -2855，Ray 剪的 hunter_hunter_A_idle_cut，13 格 24fps loop）
  mon_pirateship_n1_side: 'resources/enemy/anim/mon_pirateship_n1_side_idle_v6airship_slim/',   // 空賊船 1 號待機（ver -2868，Ray 剪的 v6airship_cut，32 格 24fps；「飛空船」提示詞重跑，取代 idle_v1）
  mon_pirateship_n2_side: 'resources/enemy/anim/mon_pirateship_n2_side_idle_v6airship_slim/',   // 空賊船 2 號待機（ver -2869，Ray 剪的 v6airship_cut，32 格 24fps）
  mon_pirateship_n3_side: 'resources/enemy/anim/mon_pirateship_n3_side_idle_v6airship_slim/',   // 空賊船 3 號待機（ver -2871，Ray 剪的 v6airship_cut，31 格 24fps）；船身在片子裡不動 ⇒ 程式加船首起伏（SHIP_TRAIL.pitch）
  mon_pirateship_n6_side: 'resources/enemy/anim/mon_pirateship_n6_side_idle_v6airship_slim/',   // 空賊船 6 號待機（ver -2872，Ray 剪的 v6airship_cut，33 格 24fps）
  mon_pirateship_n4_side: 'resources/enemy/anim/mon_pirateship_n4_side_idle_v6airship_slim/',   // 4 號待機（ver -2865，Ray 剪的 v6airship_cut，35 格 24fps）：提示詞加「飛空船」重跑 ⇒ 船底沒有浪花、船首完整；取代 -2863 的兩版 _fade 陣列
  mon_pirateship_n5_side: 'resources/enemy/anim/mon_pirateship_n5_side_idle_v6airship_slim/',   // 5 號待機（ver -2866，Ray 剪的 v6airship_cut，33 格 24fps）：同 4 號，「飛空船」提示詞、無浪
  mon_pirateship_n8_side: 'resources/enemy/anim/mon_pirateship_n8_side_idle_v6airship_slim/',   // 8 號（ver -2878，Ray 剪的 v6airship_cut，29 格 24fps；取代 v3enh）
  mon_pirateship_n9_side: 'resources/enemy/anim/mon_pirateship_n9_side_idle_v6airship_slim/',   // 9 號（ver -2880，Ray 剪的 v6airship_cut）
  mon_pirateship_n10_side: 'resources/enemy/anim/mon_pirateship_n10_side_idle_v6airship_slim/',   // 10 號（ver -2893，Ray 剪的 v6airship_cut，26 格 24fps）
  sorana_si_guard: 'resources/enemy/anim/sorana_guard_idle_v1_slim/',   // 索菈娜待機（ver -2830，Ray 剪的 np_sorana_idle_wan7_cut 22 格 24fps：呼吸上下起伏＋乳搖）
  man_misha: 'resources/enemy/anim/man_misha_idle_v1_slim/',   // ver -2079：人類用「明顯深呼吸」提示詞、不掛 LoRA（Live2D LoRA 兩輪測不出效果）
  man_nemo_dream: 'resources/enemy/anim/man_nemo_dream_idle_v1_slim/',   // 尼莫・夢境戰待機（12-21，A.L. 剪，28 格）
  man_nemo14: 'resources/enemy/anim/man_nemo14_idle_v1_slim/',   // 14 歲尼莫待機（12-22，A.L. 剪 n14_I_cut，28 格）
  anya_si_nightmareboss: 'resources/enemy/anim/anya_nightmareboss_idle_v1_slim/',   // 安雅夢魘 Boss 待機（12-25，A.L. 剪 anya_nightmareboss_loop_v1_cut，75 格）
  anya_si_rampage: 'resources/enemy/anim/anya_rampage_idle_v1/',   // 暴走安雅待機（12-29，A.L. 剪 anya_rampage_I_v2_cut，46 張 56 拍）
  man_misha_onewing: 'resources/enemy/anim/misha_onewing_idle_v1_slim/',   // 單翼米夏待機（12-30，A.L. 剪 misha_onewing_I_v1_cut，46 張 68 拍）
  man_nemo_heavy: 'resources/enemy/anim/man_nemo_heavy_idle_v1_slim/',   // 重裝尼莫待機（12-23，A.L. 剪 nemo_heavy_I_v2_c_cut）
  man_nemo_saint: 'resources/enemy/anim/man_nemo_saint_idle_v1_slim/',   // 聖徒尼莫待機（12-25，A.L. 剪 nemo_saint_v1_idle_cut、張口 f01~06 修成閉嘴）；金眼＋氣浪由 niaura 畫（anim.json 的 aura）
  mon_arch_warden: 'resources/enemy/anim/mon_arch_warden_idle_v3_slim/',   // ver -2939 Ray 剪的 tomb_mon_arch_warden_idle_cut（重畫：舊 v2 出框）
  mon_bear_husk: 'resources/enemy/anim/mon_bear_husk_idle_v3_slim/',   // ver -2957 新 A（重去背）重跑的待機，Ray 剪的 sh_husk_idle_A_loop_cut
  mon_bear_nightmare: 'resources/enemy/anim/mon_bear_nightmare_idle_v2_slim/',
  mon_beast_bonemaw: 'resources/enemy/anim/mon_beast_bonemaw_idle_v2_slim/',
  mon_beast_organ: 'resources/enemy/anim/mon_beast_organ_idle_v3_slim/',   // ver -2959 新 A（去煙）重跑的待機，Ray 剪的 sh_organ_idle_A_loop3_cut
  mon_beast_reliquary: 'resources/enemy/anim/mon_beast_reliquary_idle_v2_slim/',
  mon_beast_shackle: 'resources/enemy/anim/mon_beast_shackle_idle_v2_slim/',
  mon_bellfounder: 'resources/enemy/anim/mon_bellfounder_idle_v2_slim/',
  mon_bug_mantis: 'resources/enemy/anim/mon_bug_mantis_idle_v2_slim/',
  mon_candelabra_fiend: 'resources/enemy/anim/mon_candelabra_fiend_idle_v2_slim/',
  mon_centipi_side: 'resources/enemy/anim/mon_centipi_side_idle_v1_slim/',   // 巨型蜈蚣側面待機（ver -2531，Ray 選 comp_v1：身體扭動＋四翅交替，48 格 24fps）
  mon_chain_hanged: 'resources/enemy/anim/mon_chain_hanged_idle_v2_slim/',
  mon_choir_organ: 'resources/enemy/anim/mon_choir_organ_idle_v2_slim/',
  mon_choir_pale: 'resources/enemy/anim/mon_choir_pale_idle_v2_slim/',
  mon_crypt_centipede: 'resources/enemy/anim/mon_crypt_centipede_idle_v2_slim/',
  mon_crypt_hound: 'resources/enemy/anim/mon_crypt_hound_idle_v2_slim/',
  mon_dragon_throne_awakened: 'resources/enemy/anim/mon_dragon_throne_awakened_idle_v2_slim/',
  mon_dragon_throne_roar: 'resources/enemy/anim/mon_dragon_throne_roar_idle_v2_slim/',
  mon_dragon_v1_ascendant: 'resources/enemy/anim/mon_dragon_v1_ascendant_idle_v2_slim/',
  mon_dragon_v1_ascendant_wide: 'resources/enemy/anim/mon_dragon_v1_ascendant_wide_idle_v1_slim/',   // 王座徘徊者空戰覺醒態 新 A 待機（12-03 Ray：「idle接最新的」＝Wan 鐵鍊擺動版 dragon_air_sky_idlechain，80 格 24fps 循環）
  mon_dragon_v1_flight: 'resources/enemy/anim/mon_dragon_v1_flight_idle_v2_slim/',
  mon_dragon_v1_shackled: 'resources/enemy/anim/mon_dragon_v1_shackled_idle_v2_slim/',
  mon_dragon_v1_unsealed: 'resources/enemy/anim/mon_dragon_v1_unsealed_idle_v2_slim/',
  mon_dragon_v1_unsealed_wide: 'resources/enemy/anim/mon_dragon_v1_unsealed_wide_idle_v1_slim/',   // 王座徘徊者覺醒態 新 A 呼吸待機（12-03）
  mon_gorge_toad: 'resources/enemy/anim/mon_gorge_toad_idle_v2_slim/',
  mon_gravekeeper_crypt: 'resources/enemy/anim/mon_gravekeeper_crypt_idle_v2_slim/',
  mon_gravekeeper_crypt_wide: 'resources/enemy/anim/mon_gravekeeper_crypt_wide_idle_v1_slim/',   // 祭壇型態 展翅呼吸待機（12-06，Ray 剪的 gk_crypt_wsidle4_cut 18 格＋Ray「要回放」接倒放 16 格＝34 格 24fps loop）
  mon_gravekeeper_many: 'resources/enemy/anim/mon_gravekeeper_many_idle_v3_slim/',   // 數不清 新待機（12-06，Ray 剪的 gk_many_idle_kling40_cut，35 格 24fps loop；v2 留著）
  mon_gravekeeper_offset: 'resources/enemy/anim/mon_gravekeeper_offset_idle_v2_slim/',
  mon_gravekeeper_seal: 'resources/enemy/anim/mon_gravekeeper_seal_idle_v2_slim/',
  mon_gravekeeper_seal_wide: 'resources/enemy/anim/mon_gravekeeper_seal_wide_idle_v1_slim/',   // 聖印失效 新待機（12-05，Ray 剪的 gk_seal_idle2_hailuo_h3_cut，26 格 loop）
  mon_grave_censer: 'resources/enemy/anim/mon_grave_censer_idle_v2_slim/',
  mon_halo_ring: 'resources/enemy/anim/mon_halo_ring_idle_v2_slim/',
  mon_iron_maiden: 'resources/enemy/anim/mon_iron_maiden_idle_v2_slim/',
  mon_kneeling_penitent: 'resources/enemy/anim/mon_kneeling_penitent_idle_v2_slim/',
  mon_natalia: 'resources/enemy/anim/mon_natalia_idle_v2_slim/',
  mon_ossuary_rats: 'resources/enemy/anim/mon_ossuary_rats_idle_v2_slim/',
  mon_ossuary_wheel: 'resources/enemy/anim/mon_ossuary_wheel_idle_v2_slim/',
  mon_pallid_stag: 'resources/enemy/anim/mon_pallid_stag_idle_v2_slim/',
  mon_pall_bearers: 'resources/enemy/anim/mon_pall_bearers_idle_v2_slim/',
  mon_relic_bellascetic: 'resources/enemy/anim/mon_relic_bellascetic_idle_v2_slim/',
  mon_relic_bellows: 'resources/enemy/anim/mon_relic_bellows_idle_v2_slim/',
  mon_relic_bellreacher: 'resources/enemy/anim/mon_relic_bellreacher_idle_v2_slim/',
  mon_relic_bellwalker: 'resources/enemy/anim/mon_relic_bellwalker_idle_v2_slim/',
  mon_relic_candlepenitent: 'resources/enemy/anim/mon_relic_candlepenitent_idle_v3_slim/',   // ver -2803：720×1080 motionfix 重跑（全身飄＋呼吸、頭不抬；48 格 24fps）
  mon_relic_candletower: 'resources/enemy/anim/mon_relic_candletower_idle_v3_slim/',   // ver -2796：Wan 重跑（GPT 補真 alpha 的立繪＋motionfix，全身呼吸、頭不仰；48 格 24fps）
  mon_relic_censerlung: 'resources/enemy/anim/mon_relic_censerlung_idle_v2_slim/',
  mon_relic_chalice: 'resources/enemy/anim/mon_relic_chalice_idle_v2_slim/',
  mon_relic_confessional: 'resources/enemy/anim/mon_relic_confessional_idle_v2_slim/',
  mon_relic_heartripper: 'resources/enemy/anim/mon_relic_heartripper_idle_v2_slim/',
  mon_relic_hourglass: 'resources/enemy/anim/mon_relic_hourglass_idle_v2_slim/',
  mon_relic_keyward: 'resources/enemy/anim/mon_relic_keyward_idle_v2_slim/',
  mon_relic_lectern: 'resources/enemy/anim/mon_relic_lectern_idle_v2_slim/',
  mon_relic_mirrorchoir: 'resources/enemy/anim/mon_relic_mirrorchoir_idle_v2_slim/',
  mon_relic_reassembled: 'resources/enemy/anim/mon_relic_reassembled_idle_v3_slim/',   // ver -2758：新立繪的呼吸＋心跳待機（Ray 剪的 np_reassembled_breath_cut）
  mon_relic_veilhands: 'resources/enemy/anim/mon_relic_veilhands_idle_v2_slim/',
  mon_relic_wheelpsalm: 'resources/enemy/anim/mon_relic_wheelpsalm_idle_v2_slim/',
  mon_reliquary_hand: 'resources/enemy/anim/mon_reliquary_hand_idle_v2_slim/',
  mon_rictus_hooked: 'resources/enemy/anim/mon_rictus_hooked_idle_v2_slim/',
  mon_saint_acolyte: 'resources/enemy/anim/mon_saint_acolyte_idle_v2_slim/',
  mon_saint_blade: 'resources/enemy/anim/mon_saint_blade_idle_v2_slim/',
  mon_saint_crawler: 'resources/enemy/anim/mon_saint_crawler_idle_v2_slim/',
  mon_saint_fist: 'resources/enemy/anim/mon_saint_fist_idle_v2_slim/',
  mon_saint_giant: 'resources/enemy/anim/mon_saint_giant_idle_v2_slim/',
  mon_saint_haloed: 'resources/enemy/anim/mon_saint_haloed_idle_v2_slim/',
  mon_saint_inspector: 'resources/enemy/anim/mon_saint_inspector_idle_v2_slim/',
  mon_saint_maw: 'resources/enemy/anim/mon_saint_maw_idle_v2_slim/',
  mon_saint_palmeye: 'resources/enemy/anim/mon_saint_palmeye_idle_v2_slim/',
  mon_saint_pillory: 'resources/enemy/anim/mon_saint_pillory_idle_v2_slim/',
  mon_saint_prayerhead: 'resources/enemy/anim/mon_saint_prayerhead_idle_v2_slim/',
  mon_saint_prison: 'resources/enemy/anim/mon_saint_prison_idle_v2_slim/',
  mon_saint_temperance: 'resources/enemy/anim/mon_saint_temperance_idle_v2_slim/',
  mon_saint_temperance_spawn: 'resources/enemy/anim/mon_saint_temperance_spawn_idle_v1_slim/',   // 節制者分離怪 待機（Ray 剪的 sh_tspawn_A_loop_cut）
  mon_saint_temperance_spawn2: 'resources/enemy/anim/mon_saint_temperance_spawn2_idle_v1_slim/',   // 分離怪二・爬行型 待機（Ray 剪的 sh_tspawn2_A_loop_cut）
  mon_saint_temperance_spawn3: 'resources/enemy/anim/mon_saint_temperance_spawn3_idle_v1_slim/',   // 分離怪三・頭紗修女型 待機（Ray 剪的 sh_tspawn3_A_loop_cut）
  mon_saint_thug: 'resources/enemy/anim/mon_saint_thug_idle_v2_slim/',
  mon_sarcoph_crawler: 'resources/enemy/anim/mon_sarcoph_crawler_idle_v2_slim/',
  mon_sea_coralman: 'resources/enemy/anim/mon_sea_coralman_idle_v3_slim/',   // ver -2804：720×1080 motionfix 重跑（全身飄＋呼吸、頭不抬；48 格 24fps）
  mon_shinierforest_deernightmare: 'resources/enemy/anim/mon_shinierforest_deernightmare_idle_v2_slim/',
  mon_shinierforest_hog: 'resources/enemy/anim/mon_shinierforest_hog_idle_v2_slim/',
  mon_shinierforest_lynx: 'resources/enemy/anim/mon_shinierforest_lynx_idle_v2_slim/',
  mon_shinierforest_snake: 'resources/enemy/anim/mon_shinierforest_snake_idle_v2_slim/',
  mon_shinierforest_tiger: 'resources/enemy/anim/mon_shinierforest_tiger_idle_v2_slim/',
  mon_shinierforest_tiger_neutral: 'resources/enemy/anim/mon_shinierforest_tiger_neutral_idle_v1_slim/',   // 中立立繪的待機（ver -2497）
  mon_shinierforest_lynx_neutral: 'resources/enemy/anim/mon_shinierforest_lynx_neutral_idle_v1_slim/',     // 中立立繪的待機（ver -2497）
  mon_shroud_widow: 'resources/enemy/anim/mon_shroud_widow_idle_v2_slim/',
  mon_skull_cairn: 'resources/enemy/anim/mon_skull_cairn_idle_v2_slim/',
  mon_slab_creeper: 'resources/enemy/anim/mon_slab_creeper_idle_v2_slim/',
  mon_spiral_veil: 'resources/enemy/anim/mon_spiral_veil_idle_v2_slim/',
  mon_stag_nightmare: 'resources/enemy/anim/mon_stag_nightmare_idle_v2_slim/',
  mon_stag_rot: 'resources/enemy/anim/mon_stag_rot_idle_v2_slim/',
  mon_stone_adder: 'resources/enemy/anim/mon_stone_adder_idle_v2_slim/',
  mon_tomb_bear: 'resources/enemy/anim/mon_tomb_bear_idle_v2_slim/',
  mon_twin_skull_hound: 'resources/enemy/anim/mon_twin_skull_hound_idle_v2_slim/',
  mon_vault_bat: 'resources/enemy/anim/mon_vault_bat_idle_v2_slim/',
  /* 新交（ver -2176，動畫 10-12；直接就是一拍二 12 格 4fps）。空中怪 8 隻**還沒有敵人卡** ——
     先登記，卡用到那張立繪就自動吃到（沒人用就不載）。⚠ 飛行怪的 box 有負數／比 canvas 寬（翼展），格式同 v1。 */
  mon_canyon_colossus_dark: 'resources/enemy/anim/mon_canyon_colossus_dark_idle_v1_slim/',   // 卡耶爾谷底 Boss（canyon_colossus）
  /* 卡耶爾群戰成員（ver -2623，TO_CODE_canyon 11-15 交件，Wan、快剪 24fps）：群戰卡由 script/group_members.js 查到 stem 再來這裡拿 */
  mon_canyon_coffinbeetle_dark: 'resources/enemy/anim/mon_canyon_coffinbeetle_dark_idle_v1_slim/',
  mon_canyon_bonecrab_dark: 'resources/enemy/anim/mon_canyon_bonecrab_dark_idle_v1_slim/',
  mon_canyon_pilgrimmass_dark: 'resources/enemy/anim/mon_canyon_pilgrimmass_dark_idle_v1_slim/',
  mon_canyon_bellwyrm_dark: 'resources/enemy/anim/mon_canyon_bellwyrm_dark_idle_v1_slim/',
  mon_canyon_ironpenitent_neutral: 'resources/enemy/anim/mon_canyon_ironpenitent_neutral_idle_v1_slim/',
  mon_canyon_ribcage_dark: 'resources/enemy/anim/mon_canyon_ribcage_dark_idle_v1_slim/',
  mon_canyon_stilt_neutral: 'resources/enemy/anim/mon_canyon_stilt_neutral_idle_v1_slim/',
  mon_canyon_saintvulture_dark: 'resources/enemy/anim/mon_canyon_saintvulture_dark_idle_v1_slim/',
  mon_canyon_bonecrow_dark: 'resources/enemy/anim/mon_canyon_bonecrow_dark_idle_v1_slim/',
  /* ↓ 11-15 補交（Wan，48 格 24fps，碰邊 0） */
  mon_canyon_censer_dark: 'resources/enemy/anim/mon_canyon_censer_dark_idle_v1_slim/',
  mon_canyon_hanged_dark: 'resources/enemy/anim/mon_canyon_hanged_dark_idle_v1_slim/',
  mon_canyon_houndbeast: 'resources/enemy/anim/mon_canyon_houndbeast_idle_v1_slim/',
  mon_canyon_bellmite_dark: 'resources/enemy/anim/mon_canyon_bellmite_dark_idle_v1_slim/',
  mon_canyon_chainhound_dark: 'resources/enemy/anim/mon_canyon_chainhound_dark_idle_v1_slim/',
  mon_canyon_lanternimp_dark: 'resources/enemy/anim/mon_canyon_lanternimp_dark_idle_v1_slim/',
  mon_canyon_crawler_dark: 'resources/enemy/anim/mon_canyon_crawler_dark_idle_v1_slim/',
  mon_sky_twinwyvern: 'resources/enemy/anim/mon_sky_twinwyvern_idle_v1_slim/',
  mon_sky_boneray: 'resources/enemy/anim/mon_sky_boneray_idle_v1_slim/',
  mon_sky_ribwhale: 'resources/enemy/anim/mon_sky_ribwhale_idle_v1_slim/',
  mon_tree_dragon_low: 'resources/enemy/anim/mon_tree_dragon_low_idle_slim/',   // 樹寄生石龍（ver -2444）：48 格 16fps，box 的 x 是 −15
  mon_sky_mawbat: 'resources/enemy/anim/mon_sky_mawbat_idle_v1_slim/',
  mon_sky_eyemoth: 'resources/enemy/anim/mon_sky_eyemoth_idle_v1_slim/',
  mon_sky_eelswarm: 'resources/enemy/anim/mon_sky_eelswarm_idle_v1_slim/',
  mon_sky_gasjelly: 'resources/enemy/anim/mon_sky_gasjelly_idle_v1_slim/',
  mon_sky_armorcrab: 'resources/enemy/anim/mon_sky_armorcrab_idle_v1_slim/',
  /* 空中怪第二批（10-27，本機 Wan，24 格 12fps ＝ Ray 在 animechk 剪的「每格停 2／24fps」）。同樣**還沒有敵人卡**。 */
  mon_sky2_spine: 'resources/enemy/anim/mon_sky2_spine_idle_v1_slim/',
  mon_sky2_maskbanner: 'resources/enemy/anim/mon_sky2_maskbanner_idle_v1_slim/',
  mon_sky2_mouthpillar: 'resources/enemy/anim/mon_sky2_mouthpillar_idle_v1_slim/',
  mon_sky2_ringchain: 'resources/enemy/anim/mon_sky2_ringchain_idle_v1_slim/',   // 振翅：翼展 2.9 倍，交件先整組縮回畫布（×0.34）全部顯示，遊戲內 Ray 手動調裁切
  mon_sky2_eyeveil: 'resources/enemy/anim/mon_sky2_eyeveil_idle_v1_slim/',
  mon_sky2_maw: 'resources/enemy/anim/mon_sky2_maw_idle_v1_slim/',
  /* ver -2472：娜塔莉換中立立繪後的待機（美術 79fb7c7a） */
  mon_natalia_neutral: 'resources/enemy/anim/mon_natalia_idle_v3_slim/',
  mon_np_anyawings: 'resources/enemy/anim/mon_np_anyawings_idle_v1_slim/',   // 安雅光翼 待機（ver -2524）
  saint_tr_neutral2: 'resources/enemy/anim/saint_tr_neutral2_idle_v1_slim/',   // 訓練用聖徒 新架勢待機（ver -2527，48 格 loop）
  mon_beast_altar: 'resources/enemy/anim/mon_beast_altar_idle_v3_slim/',   // ver -2946：效能副理縮到手機 1.0×（133→20 MB，格數不動）  // ver -2760：新立繪的布幡飄動＋呼吸待機（Ray 剪的 np_altar_breath_cut 的格子套在沒出框的 breath2 上）   // E019 背負祭壇者 待機（ver -2517，48 格 loop）
  /* 空戰側面待機（ver -2472，美術陸續交件；空戰剪法：48 格 24fps） */
  mon_sky_mawbat_side: 'resources/enemy/anim/mon_sky_mawbat_side_idle_v1_slim/',
  mon_sky_ribwhale_side: 'resources/enemy/anim/mon_sky_ribwhale_side_idle_v1_slim/',
  mon_sky_eyemoth_side: 'resources/enemy/anim/mon_sky_eyemoth_side_idle_v1_slim/',
  mon_sky2_spine_side: 'resources/enemy/anim/mon_sky2_spine_side_idle_v1_slim/',
  mon_sky2_ringchain_side: 'resources/enemy/anim/mon_sky2_ringchain_side_idle_v1_slim/',
  mon_dragon_v1_flight_side: 'resources/enemy/anim/mon_dragon_v1_flight_side_idle_v1_slim/',
  mon_serpent_side_v2: 'resources/enemy/anim/mon_serpent_side_v2_idle_v1_slim/',   // 羽蛇長尾版（ver -2479）
  mon_pirateship_side_v2: 'resources/enemy/anim/mon_pirateship_side_v2_idle_v1_slim/',   // 空賊船側舷砲版（ver -2487）
  mon_sky2_maskbanner_side: 'resources/enemy/anim/mon_sky2_maskbanner_side_idle_v1_slim/',   // 王座徘徊者空戰階（ver -2474，美術 56ec95c1：Ray 的 _cut 原樣，68 格 24fps）
};
/* ══ 空戰船的煙／雲線（ver -2866～-2870，空戰副理）══ 鍵＝立繪檔名；畫布座標 1536×1024，船頭朝左。實作 enemy.startShipAir。
   prop＝螺旋槳中心（Ray：「兩條細煙…前後關係…以旋槳為中心」；量自各船最右 40px 那段的上下緣中點）→ 遠細淡／近粗亮兩條。
   bow ＝船首下緣（Ray：「船首下緣也拉雲線」；量自船首弧線往下彎到底之前那一點）→ 一條較粗的雲線沿船底往後拖。
   pitch＝船首起伏（度；-2871 Ray：「船首要有一點顛 像前面幾艘船一樣」——那幾艘的起伏是 Wan 片子自帶的，3 號片子裡船身不動才補）。
   沒寫的船用預設點。 */
export const SHIP_TRAIL = {
  mon_pirateship_n1_side: { prop:[1336,738], bow:[417,812] }, mon_pirateship_n2_side: { prop:[1336,672], bow:[418,742], pitch:1.2 },
  mon_pirateship_n3_side: { prop:[1336,699], bow:[371,815], pitch:1.4 }, mon_pirateship_n4_side: { prop:[1336,716], bow:[417,804] },
  mon_pirateship_n5_side: { prop:[1336,716], bow:[417,806] }, mon_pirateship_n6_side: { prop:[1336,706], bow:[371,815], pitch:1.1 },
  mon_pirateship_n8_side: { prop:[1336,684], bow:[418,809] },
  mon_pirateship_n9_side: { prop:[1336,678], bow:[417,756], pitch:1.3 }, mon_pirateship_n10_side: { prop:[1336,702], bow:[417,829], pitch:1.1 },
};
/* ══ 敵人的攻擊／延時動畫（ver -2472，美術 TO_CODE_attack.md；Ray：「娜塔莉攻擊動作交件了，接上進遊戲測」）══
   鑰匙＝立繪檔名（同 ENEMY_IDLE）。`dir`＝動檔資料夾（anim.json loop:false）、`hit`＝哪一格打到玩家（扣血延到那一格）、
   `far`（只寫在 ATK）＝平時站多遠（縮放比例）、`near`＝攻擊撲近時放到多大（預設 1），演完退回 far。
   ATK：主動攻擊圈沒擋住、攻擊落下那一刻（defense.releaseAssault → enemy.onAssaultLand）；
   DELAY：延時／點錯懲罰那一刻（combat.enemyAttack）。播完切回待機 loop。沒登記的敵人照舊。 */
/* 空戰撞擊組（12-03 Ray）：船被撞的那一下從這四支隨機挑一支放（clipFx 的 `shipCrash`、exitDive 的 `crash`） */
export const SHIP_CRASH_SE = ['se_ship_crash_1','se_ship_crash_2','se_ship_crash_3','se_ship_crash_4'];
export const ENEMY_ATK = {
  anya_si_rampage: { dir:'resources/enemy/anim/anya_rampage_atk_v2/', hit:17, windupSe:'se_flame', fx:[{ frame:9, type:'flameBarrage', canvas:[1536,1024], wings:[[60,60],[200,20],[330,100],[120,230],[300,240],[420,170],[1180,20],[1320,60],[1080,100],[1260,230],[1100,240],[980,170]], n:320, ms:360, fly:340 }, { frame:9, se:'se_enemy_breathfire' }, { frame:10, type:'shake', level:'heavy' }, { frame:17, type:'shake', level:'heavy' }] },   // 暴走安雅 A（12-29 A.L.「奮力拍動翅膀 射出無數炎彈」「要往viewer方向扇 用力扇一下」「數不清拿掉」）：A.L. 剪 anya_rampage_flapatk_hw_v2_cut_2，21 格；第 9 格兩翼往鏡頭炸開＝程式炎彈齊射（modules/flamebarrage.js），第 17 格打到
  man_nemo_saint: { dir:'resources/enemy/anim/man_nemo_saint_x_v1_slim/', hit:7, sweepGuns:[[605,485],[1035,450]], sweepK:1.4, duel:{ loop:[7,24], exits:[13,19], tail:25, from:7, perSec:0, noGuard:1 }, fx:[{ frame:0, se:'se_clothes' }] },   // 聖徒尼莫 A＝BR（12-28 A.L.「就是交叉開火16發」）：CI（卡上 atkCutin）→ 舉槍 → 交叉開火循環，每 0.5 秒左右輪流一發打掉最大號那一格（卡上 atkSweep，最多 16 發、每發扣 1）→ 盤空或打滿就收槍；期間玩家普攻照打得進去（duel）
  man_nemo_heavy: { dir:'resources/enemy/anim/man_nemo_heavy_mg_v4/', hit:7, fx:[{ frame:2, se:'se_clothes' }, { frame:7, se:'em_shot' }, { frame:9, se:'em_shot' }, { frame:11, se:'em_shot' }, { frame:13, se:'em_shot' }, { frame:15, se:'em_shot' }, { frame:17, se:'em_shot' }, { frame:19, se:'em_shot' }, { frame:21, se:'em_shot' }, { frame:23, se:'em_shot' }, { frame:25, se:'em_shot' }, { frame:27, se:'em_shot' }, { frame:29, se:'em_shot' }, { frame:31, se:'em_shot' }, { frame:33, se:'em_shot' }, { frame:35, se:'em_shot' }, { frame:37, se:'em_shot' }] },   // 重裝尼莫 A＝機槍掃射 KF 版：右手甩起 MG08 腰射對鏡頭、左手舉步槍、左右微掃射（12-24 A.L. 剪 nemo_heavy_hw_mg_kf_1_cut，38 格；happywan 首尾格＝待機→B v5c）；第 7 格起開火，火光是片子自帶的；12-25 v4：後面接 Wan 生的 R（收槍回中立，不倒放；heavy_r.py 快剪 38+14＝52 格），收在待機第 0 格；計傷改 atkSweep 逐格（script/enemies.js）
  man_nemo_dream: { dir:'resources/enemy/anim/man_nemo_dream_atk_v4_slim/', hit:7,
    /* BRT 專用（12-22 A.L.）：雙臂交叉、左右輪流連射，BR CI 播完直接切進來一直繞；收尾接 join 進硬接。muzzle 那兩格＝牠開槍的那兩格 */
    brt:{ dir:'resources/enemy/anim/man_nemo_dream_xfire_v1_slim/', hit:3, duel:{ loop:[0,9], exits:[2,7], tail:10, from:1, perSec:0, clawFx:'nemo_shot' }, fx:[{ frame:3, type:'muzzle', gun:'player', at:[0.726,0.15], k:1.4 }, { frame:8, type:'muzzle', gun:'player', at:[0.213,0.169], k:1.4 }], join:{ dir:'resources/enemy/anim/man_nemo_dream_xjoin_v1_slim/' } },
    duel:{ loop:[7,30], exits:[11,15,19,23,27], tail:31, maxShots:4, from:1, perSec:0, claws:[7], clawDmg:5, clawFx:'nemo_shot', shake:0.006 }, fx:[{ frame:6, type:'actFx', key:'nemo_shot' }, { frame:7, type:'muzzle', gun:'player', at:[0.253,0.363], k:1.9 }, { frame:11, type:'muzzle', gun:'player', at:[0.365,0.478], k:2.2 }, { frame:11, type:'strike', key:'nemo_shot' }, { frame:15, type:'muzzle', gun:'player', at:[0.253,0.363], k:1.9 }, { frame:15, type:'strike', key:'nemo_shot' }, { frame:19, type:'muzzle', gun:'player', at:[0.365,0.478], k:2.2 }, { frame:19, type:'strike', key:'nemo_shot' }, { frame:23, type:'muzzle', gun:'player', at:[0.253,0.363], k:1.9 }, { frame:23, type:'strike', key:'nemo_shot' }, { frame:27, type:'muzzle', gun:'player', at:[0.365,0.478], k:2.2 }, { frame:27, type:'strike', key:'nemo_shot' }] },   // 尼莫 A＝雙槍左右輪射六槍（12-21 A.L.「連續左右射擊六槍 就位快一點」）：就位 7 格 → 每 4 格一槍（後手起、左右輪流）→ 收回 8 格；第一槍算打到，射擊段 12-21 重跑加大後座、槍火放大；後五槍各補一個彈孔＋槍聲；12-22 A.L.：不清盤，射擊段一直繞到清盤才收槍（duel，規則見 enemy.js），第二輪起每輪扣 5；人物縮回待機大小（v4）
  /* 14 歲尼莫 A＝前手槍、後手槍各一發，只開兩槍（12-22 A.L. 剪 n14_A_cut，26 格；「14的a只會開兩槍」）：就位 5 格 → 5、10 開火 → 收回；清盤就提早收。 */
  man_nemo14: { dir:'resources/enemy/anim/man_nemo14_atk_v1_slim/', hit:5,
    /* BRT 對射：交叉雙槍輪射（A.L. 剪 n14_crossL2_xa_cut，17 格循環）：左槍在 1、右槍在 8 開火 */
    brt:{ dir:'resources/enemy/anim/man_nemo14_xfire_v1_slim/', hit:1, duel:{ loop:[0,16], exits:[7], tail:17, from:1, perSec:0, clawFx:'nemo_shot' }, fx:[{ frame:1, type:'muzzle', gun:'player', at:[0.265,0.200], k:1.4 }, { frame:8, type:'muzzle', gun:'player', at:[0.731,0.202], k:1.4 }], join:{ dir:'resources/enemy/anim/man_nemo14_xjoin_v1_slim/' } },
    duel:{ loop:[5,14], exits:[10], tail:15, maxShots:2, from:1, perSec:0, claws:[5], clawDmg:5, clawFx:'nemo_shot', shake:0.006 }, fx:[{ frame:4, type:'actFx', key:'nemo_shot' }, { frame:5, type:'muzzle', gun:'player', at:[0.381,0.419], k:2.2 }, { frame:10, type:'muzzle', gun:'player', at:[0.211,0.3], k:1.9 }, { frame:10, type:'strike', key:'nemo_shot' }] },
  /* 帝都追擊戰 教廷衛士（12-20）：只登記 A ⇒ D／M 由群戰遞補演同一支；都留在自己那一層（stay）。
     槍兵＝槍口上揚（格號照米夏親衛隊 miguards_cut_3），槍火程式畫在第 0 格槍口；劍士＝踏前刺（A.L. 剪的 capguards_cut_2，第 14 格刺到底），受擊是斬不是彈孔。 */
  cap_hotel1: { dir:'resources/enemy/anim/cap_hotel1_thrust_v1_slim/', hit:14, stay:true, hitFx:'slash', fx:[{ frame:9, se:'se_sword_swing', vol:0.8 }] },
  cap_hotel2: { dir:'resources/enemy/anim/cap_hotel2_thrust_v1_slim/', hit:14, stay:true, hitFx:'slash', fx:[{ frame:9, se:'se_sword_swing', vol:0.8 }] },
  cap_hotel3: { dir:'resources/enemy/anim/cap_hotel3_thrust_v1_slim/', hit:14, stay:true, hitFx:'slash', fx:[{ frame:9, se:'se_sword_swing', vol:0.8 }] },
  cap_uptown1: { dir:'resources/enemy/anim/cap_uptown1_thrust_v1_slim/', hit:14, stay:true, hitFx:'slash', fx:[{ frame:9, se:'se_sword_swing', vol:0.8 }] },
  cap_uptown2: { dir:'resources/enemy/anim/cap_uptown2_thrust_v1_slim/', hit:14, stay:true, hitFx:'slash', fx:[{ frame:9, se:'se_sword_swing', vol:0.8 }] },
  cap_uptown3: { dir:'resources/enemy/anim/cap_uptown3_fire_v1_slim/', hit:1, stay:true, fx:[{ frame:0, type:'muzzle', at:[0.358,0.148], r:0.185 }] },
  cap_uptown4: { dir:'resources/enemy/anim/cap_uptown4_fire_v1_slim/', hit:1, stay:true, fx:[{ frame:0, type:'muzzle', at:[0.37,0.128], r:0.193 }] },
  cap_square1: { dir:'resources/enemy/anim/cap_square1_thrust_v1_slim/', hit:14, stay:true, hitFx:'slash', fx:[{ frame:9, se:'se_sword_swing', vol:0.8 }] },
  cap_square2: { dir:'resources/enemy/anim/cap_square2_thrust_v1_slim/', hit:14, stay:true, hitFx:'slash', fx:[{ frame:9, se:'se_sword_swing', vol:0.8 }] },
  cap_square3: { dir:'resources/enemy/anim/cap_square3_thrust_v1_slim/', hit:14, stay:true, hitFx:'slash', fx:[{ frame:9, se:'se_sword_swing', vol:0.8 }] },
  cap_square4: { dir:'resources/enemy/anim/cap_square4_fire_v1_slim/', hit:1, stay:true, fx:[{ frame:0, type:'muzzle', at:[0.288,0.158], r:0.205 }] },
  cap_square5: { dir:'resources/enemy/anim/cap_square5_fire_v1_slim/', hit:1, stay:true, fx:[{ frame:0, type:'muzzle', at:[0.646,0.13], r:0.193 }] },
  cap_downtown1: { dir:'resources/enemy/anim/cap_downtown1_thrust_v1_slim/', hit:14, stay:true, hitFx:'slash', fx:[{ frame:9, se:'se_sword_swing', vol:0.8 }] },
  cap_downtown2: { dir:'resources/enemy/anim/cap_downtown2_thrust_v1_slim/', hit:14, stay:true, hitFx:'slash', fx:[{ frame:9, se:'se_sword_swing', vol:0.8 }] },
  cap_downtown3: { dir:'resources/enemy/anim/cap_downtown3_fire_v1_slim/', hit:1, stay:true, fx:[{ frame:0, type:'muzzle', at:[0.236,0.159], r:0.206 }] },
  cap_downtown4: { dir:'resources/enemy/anim/cap_downtown4_fire_v1_slim/', hit:1, stay:true, fx:[{ frame:0, type:'muzzle', at:[0.282,0.168], r:0.221 }] },
  man_misha_guard1: { dir:'resources/enemy/anim/man_misha_guard1_fire_v1_slim/', hit:1, stay:true, fx:[{ frame:0, type:'muzzle', at:[0.41,0.57], r:0.26 }] },   // 米夏親衛隊開槍（12-20 A.L.「adm都用開槍動作 三個人分開做」「程式加槍火」）：三人各一支，只登記 A ⇒ D／M 由群戰遞補演同一支；槍火程式畫在第 0 格槍口
  man_misha_guard2: { dir:'resources/enemy/anim/man_misha_guard2_fire_v2_slim/', hit:1, stay:true, fx:[{ frame:0, type:'muzzle', at:[0.344,0.133], r:0.172 }] },   // v2＝補完被裁的腳（12-20 A.L.）
  man_misha_guard3: { dir:'resources/enemy/anim/man_misha_guard3_fire_v2_slim/', hit:1, stay:true, fx:[{ frame:0, type:'muzzle', at:[0.321,0.098], r:0.17 }] },
  man_misha_onewing: { dir:'resources/enemy/anim/misha_onewing_choke_v1_slim/', hit:8, fx:[{ frame:3, se:'se_clothes', vol:0.7 }, { frame:8, type:'shake', level:'heavy', se:'se_flesh', vol:0.8 }] },   // 撲上來單手掐脖（12-30 A.L.「這個接A 會一直掐著玩家扣血並回血直到清盤退回」）；循環與扣血＝卡上 suck
  man_misha_ni_body: { dir:'resources/enemy/anim/man_misha_ni_rush_v11/', hit:16, niFrom:21, cover:{ from:3, to:19, over:1.02 }, fx:[{ frame:1, se:'se_sword_flash' }, { frame:3, se:'se_clothes', vol:0.7 }, { frame:11, type:'riseSlash', ms:210, hold:50, fade:200, se:'se_sword_swing' }, { frame:16, type:'shake', level:'heavy', se:'se_flesh', vol:0.8 }, { frame:19, se:'se_land', vol:0.5 }, { frame:25, se:'se_sword_flash' }] },   // 夢魘米夏 A＝衝臉 17 拍（A.L. 剪法；震盤改在一開播＝卡上 bigWipe.on:'atk'，12-18）→ 第 17 拍從白光裡往後跳開、19 落地 → 21 站穩 → 25 血振甩出（R＋血振＝A.L. 的 misha_ni_nR_trim_cut） → 回待機（12-18 新畫風全套）；第 21 拍起法環／氣浪由程式回來（niFrom）
  man_misha: { dir:'resources/enemy/anim/man_misha_kesa_v1/', hit:15, fx:[{ frame:4, type:'pressure', at:[0.5,0.4], wipe:'hold', se:'se_preasure' }, { frame:4, type:'bgNeg', ms:1375 }, { frame:10, se:'se_sword_swing' }, { frame:15, type:'shake', level:'heavy', se:'se_flesh', vol:0.8 }, { frame:15, type:'figNeg', ms:917 }, { frame:37, se:'se_clothes', vol:0.5 }] },   // 米夏 A＝雙手袈裟斬（12-17 A.L.「雙手袈裟斬下 不是兜割」；HappyWan 跑斬＋收刀，A.L. 剪的 misha_kesa_full_cut 53 拍，第 15 拍劍光掃到底＝打到重震）；背景紫紅負片＝原片 23～88 格＝第 4～37 拍（33 拍 ×1000/24）。上一版四宮格 man_misha_chop2h_v1 hit:16（太卡通）
  mon_uglake_sewnwing_side: { dir:'resources/enemy/anim/mon_uglake_sewnwing_side_atk_v1/', hit:21, inPlace:true, cover:{ from:0 }, windupSe:'se_barkwasp_wing', windupMs:0, fx:[{ frame:21, se:'se_rootgnat_stab' }],   /* 起手昆蟲振翅、第 21 格尾針刺到＝刺擊音（12-14 A.L.，同掠飛者掛在片子上，ADM 一律響） */ flyBack:{ ms:1000, waitMs:300 } },   // 縫翅刃蟲 A＝邊轉身邊撲近→尾針螫→往下滑出畫面（12-11 Ray 剪 Kling 35 格，第 21 格尾針刺到最近＝打到；第 29 格起美術已烘進往下平移、末格空畫面 ⇒ 從畫面外飛回）；12-14 A.L.「縫翅刃蟲也接上 注意不要裁邊」：cover 蓋滿敵窗，片框邊不露；D／M 還沒做，三支先共用 A
  mon_uglake_sicklearm_side: { dir:'resources/enemy/anim/mon_uglake_sicklearm_side_atk_v1/', hit:16, inPlace:true, cover:{ from:0 }, windupSe:'se_dragon_flapgust', windupMs:0, fx:[{ frame:16, se:'se_slash' }],   /* 12-14 A.L.「不要振翅音 那是給蟲類用的」：起手改大翼拍風（se_dragon_flapgust）；振翅（起手）＋劈砍（打到那一格）都掛在片子上，ADM 一律同一套（12-14 A.L.） */ flyBack:{ ms:1000, waitMs:300 } },   // 鐮臂掠飛者 A＝飛近雙鐮劈下→快速飛遠（12-11 Ray 剪 Kling 32 格，第 16 格雙鐮交叉劈到最大＝打到；片尾已飛遠成空畫面 ⇒ 從畫面外飛回）；12-14 A.L.「掠飛者的 ADM 沒接上嗎」：D／M 還沒做，三支先共用 A
  mon_uglake_fireflyqueen_side: { dir:'resources/enemy/anim/mon_uglake_fireflyqueen_side_idle_v1_slim/', hit:10, inPlace:true },   // 螢光蟲后：A/D/M 還沒做，先播 I（第 10 格算打到）
  mon_uglake_barkwasp_side: { dir:'resources/enemy/anim/mon_uglake_barkwasp_side_atk_v1_slim/', hit:12, inPlace:true, flyBack:{ ms:900, waitMs:250 } }   /* 12-13 Ray：A＝往下飛出畫面（Wan，Ray 剪 13 格）→ 最後一格＝衝刺劃過打到 → 從畫面外飛回 */,   // 樹皮巢蜂：A/D/M 還沒做，先播 I（第 10 格算打到）
  mon_uglake_spider_front: {   /* 12-18 A.L.「spider ad對調」：A＝撲襲爪擊循環（原 D） */ dir:'resources/enemy/anim/mon_uglake_spider_front_pounce_v1/', hit:12, inPlace:true, cover:{ from:0 }, retMul:0.6,   // retMul：第 12 格（爪擊循環）起放慢到 0.6 倍（12-14 Ray：「為什麼突襲的loop攻擊那麼快」；一輪左右兩爪 1.1→1.9 秒）
    lead:{ dir:'resources/enemy/anim/mon_uglake_spider_front_jumpdown_v1/', hit:0, inPlace:true, windupSe:'se_spider_charge', windupMs:120, leap:{ se:'se_rootgnat_dive', from:22, turnFrom:4, ms:240, at:[0.50,0.52], ang:[-60,60], scale:1.5 } } },   // 12-14 Ray：「那是D的第一個動作」「往下跑的時候角度隨機在4~8點鐘方向」—— 先播蓄力下跳（lead），第 22 格起程式甩出敵窗，再接撲襲   // 12-14 Ray：「蜘蛛的D是撲襲」「左右攻擊loop直到清盤才接踉蹌」—— 海螺撲襲（空畫面從下方竄上→左爪 12／右爪 27），12~38 循環到清盤（卡上 suck.claws）；滿版蓋敵窗   // 12-13 Ray：「噴絲程式 朝viewer扇型放射噴出 纏住數字盤 邏輯同裹屍布」：Ray 剪的噴絲 14 格＋回檔 6 格接成一支，第 13 格尾器伸出噴絲（像雷射持續噴）、第 14 格綑盤（同守墓者 shroudBind，絲皮、點 10 下才散）；左右爪／瘴氣做好前 A/D/M 先都播這支   // 12-13 Ray：「噴絲程式 朝viewer扇型放射噴出 纏住數字盤 邏輯同裹屍布」：Ray 剪的噴絲 14 格＋回檔 6 格接成一支，第 13 格尾器伸出噴絲（像雷射持續噴）、第 14 格綑盤（同守墓者 shroudBind，絲皮、點 10 下才散）；左右爪／瘴氣做好前 A/D/M 先都播這支
  mon_uglake_rootgnat_side: { dir:'resources/enemy/anim/mon_uglake_rootgnat_suck_a_v1/', hit:50, inPlace:true, cover:{ from:18, rampMs:250 } },   // 12-12 Ray：「應該要往下飛的時候才縮放 不要一開始就縮放」：前 18 格跟 I 同一個框（anim.json box），第 18 格轉頭朝下起 250ms 放大到滿版（第 24 格飛出畫面）   // 吸根蚊 A（12-12）：打到第 50 格；之後的吸血循環／清盤 R／飛回由卡上的 `suck` 演（enemy.js suckStart）
  mon_uglake_saccrown_side: { dir:'resources/enemy/anim/mon_uglake_saccrown_side_spit_v3/', hit:12, inPlace:true, cover:{ from:0 }, flyBack:{ ms:1100 }, windupSe:'se_saccrown_bubble1', windupMs:0, fx:[{ frame:2, se:'se_saccrown_bubble2' },{ frame:4, se:'se_saccrown_bubble3' },{ frame:6, se:'se_saccrown_bubble4' },{ frame:8, se:'se_saccrown_bubble1' },{ frame:10, se:'se_saccrown_bubble2' },{ frame:12, se:'se_saccrown_pop1', vol:0.45 },{ frame:13, se:'se_saccrown_pop2', vol:0.4 },{ frame:15, se:'se_saccrown_pop3', vol:0.35 },{ frame:17, se:'se_saccrown_pop4', vol:0.3 }] },   /* 12-14 A.L.「噴血球更像是迎面噴來」「分兩段 撞上用小聲脹破音組連播」：起手噴射 spray、第 12 格撞上起小聲點爆連播 */   // 12-13 Ray「前噴時上下緣注意全屏」⇒ 第 0 格起就蓋滿（原本 0~1 格片框上下緣露在敵窗內 14／10px）   // 12-13 Ray「感覺沒接上 更像是放了兩段」⇒ 噴血剪到原片第 77 格就接 vanish（其首格＝原片第 80 格），共 40 格   // 12-13 Ray「uglake_saccrown_wan_vanish_v3_f_cut接上 然後蟲再從畫面外飛入」：轉頭噴血 24 格＋血球蓋滿散掉 24 格（蟲已不見）→ 程式從畫面外飛回   // 12-13 Ray 改戰法「ADM都是轉頭噴血」   // 12-13 Ray「噴卵是用i往畫面左方噴出去 然後幼體從左方飄入」：A／D 播 I（第 10 格算打到），卵＝程式從嘴往左噴（卡上 larvae.spray），幼體從左邊飄進來   // 囊冠飛魘噴卵（Ray 剪 Kling 24 格，第 12 格卵噴滿畫面）；12-13 Ray「A跟D都是噴幼蟲」⇒ A／D／M 暫用同一支，幼體由卡上 larvae 在第 20 格放出；12-13 Ray「轉頭噴血怎麼還是沒有全屏」⇒ 第 2 格轉頭起放大蓋滿敵窗（cover，同吸根蚊）
  mon_gravekeeper_many: { dir:'resources/enemy/anim/mon_gravekeeper_many_claw_v1/', hit:14, stepSe:{ se:'se_rockimpact', at:[14] }, fx:[{frame:14,type:'shake',level:'heavy'},{frame:14,type:'groundDust',n:18,ms:650,size:0.5,rise:0.4,spread:0.6},{frame:16,type:'groundDust',n:10,ms:550,size:0.45,rise:0.3,spread:0.5}] },   // 數不清 A（12-06 Ray「gk_many_claw_join_cut　上棺下棺都用這個　加煙塵　震動」；12-06 Ray「爪擊踏地要有重擊音效」⇒ 第 14 格 se_rockimpact，同崩岩巨像拳砸地）：舉爪擊地 36 格，第 14 格爪落地＝打到（下棺：A 命中落數字盤棺封）；光束 beam_v1 改只當破上棺的 crashClip（卡上 coffinVeil）
  mon_gravekeeper_seal_wide: { dir:'resources/enemy/anim/mon_gravekeeper_seal_wide_atk_v3/', hit:3, retractSe:'se_gk_coffin_restore', retractAt:36, fx:[{frame:1,type:'quake',on:1},{frame:36,type:'quake',on:0}] },   /* 12-05 Ray「震動要含動作射棺全程」：起手到棺開始歸位連震，歸位那格接大餘震 */   // 聖印失效 A＋R v3（12-05 Ray「飛棺那幾F的LOOP再長一點」）：v2 的 0~14 ＋ 飛棺 5~14 再一輪 ＋ 15~50 ＝ 61 格；打到＝射棺（3）；棺開始歸位＝36（收回音）。單 A 敵：D／M 共用（v1/v2 留著沒回收）
  mon_dragon_v1_ascendant_wide: { dir:'resources/enemy/anim/mon_dragon_v1_ascendant_wide_atk_v2_slim/', inPlace:true, orbAt:20, fx:[{ frame:14, type:'enemyShake', ms:300, amp:0.006 }] },   // 王座徘徊者空戰覺醒態 A＝光點攻擊（12-03 Ray：「A用M的前段縮緊的那一段 不會馬上攻擊 會從頭上光點飛出四個光點…沒點掉那個光點就會朝玩家射出光束」）：cut_2 的收翅段 0~20 格＋倒放回中立（41 格）；收到最緊（第 orbAt=20 格）才出四顆圈、每顆由頭上光點飛過去（卡上 orbAssault，defense／enemy.orb*）；傷害在各圈落下、光點射光束那一刻   // 王座徘徊者空戰覺醒態 A（12-03，Ray 剪的 dragon_air_sky_fold_A_AB_cut_2：收翅＋外06~16 展翅，25 格）：原地播（inPlace：不走空中生物的程式劃過；Ray：「不要有撲擊」）；原片第 34 格（第 14 格）起敵人輕震、外06（第 21 格）起震更強；最後一格＝打到＋從頭部放光（holyburst，圓心＝卡上 beamFrom）
  mon_dragon_v1_flight_side: { dir:'resources/enemy/anim/mon_dragon_v1_flight_side_atk_v3_slim/', pinBottom:true, idleNear:0.5, approachMs:600, hit:50, fx:[{ frame:50, type:'shake', level:'heavy' }, { frame:50, type:'shipCrash' }], stepSe:{ se:'se_dragon_beam', at:[30] }, topBurst:{ leadFrames:8, growMs:400, totalMs:1500, fadeMs:200, emptyMs:300, backMs:1100 }, zoomInMs:300 },   /* 白光撐 1.5 秒、光退後空畫面 0.3 秒、待機飛入（12-03 Ray）；光束音對到噴出那一格＝第 30 格（亮白面積 0.2%→8.6%；Ray：「光束音效出太慢 要對上噴出的那一f」） */   /* 12-03 Ray：換新剪的 dragon_air_front_beam_kling40_v1_cut_3（51 格，最後一格打到）；「光圈快一點」綻放 2500→1200→700→400ms、淡出 400→300→250→200ms；放大分兩段（approachShare 0.5：位移吃一半、開播頭 zoomInMs 300 吃另一半）；「攻擊發動時靠近先畫面再播」＝approachMs（260→600，Ray：「位移自然一點 不要那麼快」） */   /* 12-03 Ray：白光改用 holyburst、圓心在敵窗底緣、只蓋敵窗不遮數字盤（取代全畫面白 1 秒） */   // 王座徘徊者空戰一般態 A＝轉頭口噴光束往鏡頭掃（12-03，Ray：「一般態的A用轉頭口中噴出光束往Viewer掃射 同陸戰光束的概念 kling出」）：Ray 剪的 dragon_air_front_beam_kling40_v1_cut（49 格）；最後一格（光束蓋到 79%）＝打到＋震動，接著畫面全白 1 秒（白底下換回待機）再 0.6 秒淡出，不另做 R（Ray：「這樣就不用做r了」）。位置以 Kling 第 0 格（定稿 A）對齊遊戲裡的待機
  mon_dragon_v1_unsealed_wide: { dir:'resources/enemy/anim/mon_dragon_v1_unsealed_wide_atk_v1_slim/', hit:14, windupSe:'se_dragon_beam', windupMs:300, fx:[{ frame:14, type:'shake' }, { frame:14, type:'drainBR', pct:100 }, { frame:35, type:'shake' }] },   // 王座徘徊者覺醒態 A＝光束橫掃（12-03，Ray：「14 跟 35 畫面要震動」「光束攻擊 傷害最高 會清空破防值」）：第 14 格打到＋震動＋破防值歸零，第 35 格再震一次；傷害＝卡上 attack（四種攻擊裡最高）
  mon_dragon_v1_shackled: { dir:'resources/enemy/anim/mon_dragon_v1_shackled_atk_v2_slim/', strikes:[1,11], hitFx:'claw' },   // -3161 Ray：「A有2 hits 受擊效果跟音效配合動作」——第一爪（第 1 格）補一道爪痕＋音、第二爪（第 11 格，拖影最重那一格）扣血＋卡上的受擊；hit 由 strikes 最後一下取代   // 12-02 王座徘徊者追擊型：Kling 4.0 首尾同一張 A（爪擊→左右後撤→歸位），Ray 剪的 dragon_chase_kling40_v1_cut（39 格，開頭就是爪擊揮到鏡頭前、收在 A；不另做 R）
mon_bellfounder: { dir:'resources/enemy/anim/mon_bellfounder_atk_v1_slim/', hit:7 },   // ver -2944 Ray 剪的 tomb3_bellfounder_A_AB_cut（8 格）＋ R 原片倒放留 1/3
mon_pallid_stag: { dir:'resources/enemy/anim/mon_pallid_stag_atk_v1_slim/', hit:4 },   // ver -2943 Ray 剪的 tomb3_pallid_stag_A_AB_cut（5 格）＋ R 原片倒放留 1/3
  mon_choir_organ: { dir:'resources/enemy/anim/mon_choir_organ_atk_v1_slim/', hit:6, near:1.45, nearIn:120, nearHold:220, nearOut:120, nearSteps:2, nearOrigin:'50% 98%' },   // ver -2943 Ray：「位移要貼地不要浮空」→ 以腳底為軸；-2942 Ray：「風琴攻擊要位移拉近」（同雙頭骷髏犬）；-2941 Ray 剪的 tomb3_choir_organ_A_AB_cut（7 格）＋ R 原片倒放留 1/3
  mon_sarcoph_crawler: { dir:'resources/enemy/anim/mon_sarcoph_crawler_atk_v1_slim/', hit:6 },   // ver -2939 Ray 剪的 tomb_sarcoph_crawler_A_AB_cut ＋ R 原片倒放抽 2/3（留 1/3）
  mon_kneeling_penitent: { dir:'resources/enemy/anim/mon_kneeling_penitent_atk_v1_slim/', hit:12 },   // ver -2939 Ray 剪的 tomb_kneeling_penitent_A_AB_cut ＋ R 原片倒放抽 2/3（留 1/3）
  mon_choir_pale: { dir:'resources/enemy/anim/mon_choir_pale_atk_v1_slim/', hit:19, fx:[{ frame:19, type:'choirChant', at:[0.5,0.2] }] },   // ver -2939 Ray 剪的 tomb_choir_pale_A_AB_cut ＋ R 原片倒放抽 2/3（留 1/3）
  mon_iron_maiden: { dir:'resources/enemy/anim/mon_iron_maiden_atk_v1_slim/', hit:8, fx:[{ frame:8, type:'bloodVeil' }] },   // ver -2939 Ray 剪的 tomb_iron_maiden_A_AB_cut ＋ R 原片倒放抽 2/3（留 1/3）
  mon_chain_hanged: { dir:'resources/enemy/anim/mon_chain_hanged_atk_v1_slim/', hit:19 },   // ver -2937 Ray 在 animechk 剪的 tomb2_chain_hanged_A_AB（20 格，沒按輸出、從剪格紀錄取）＋ R 全格倒放抽半
  mon_crypt_hound: { dir:'resources/enemy/anim/mon_crypt_hound_atk_v1_slim/', hit:23 },   // ver -2937 Ray 在 animechk 剪的 tomb3_crypt_hound_A_AB（24 格，同上）＋ R 全格倒放抽半
  mon_grave_censer: { dir:'resources/enemy/anim/mon_grave_censer_atk_v1_slim/', hit:4 },   // ver -2929 Ray 剪的 tomb3_grave_censer_A_AB_cut（5 格，從原片第 27 格起）＋ R 全格倒放抽半（10 格），打到＝AB 最後一格
  mon_reliquary_hand: { dir:'resources/enemy/anim/mon_reliquary_hand_atk_v1_slim/', hit:16 },   // ver -2926 Ray 剪的 tomb2_reliquary_hand_A_AB_cut（17 格）＋ R 全格倒放抽半（24 格），打到＝AB 最後一格
  /* 伊甸古墓（ver -2909，敵人線 3060）：Ray 剪的 A→B ＋ R（原片全格倒放、去頭尾、抽半＝v3，ver -2914 Ray：「R 用 v3 抽半版」），一支到底；ADM 先共用。twin_skull_hound 打到＝R 第一格（Ray：「r 時第一格才出咬擊判定」） */
  mon_arch_warden: { dir:'resources/enemy/anim/mon_arch_warden_atk_v4_slim/', hit:5 },   // ver -2930 新 B（強透視、拱門內挖空）：Ray 剪的 tomb3_arch_warden_A_AB_cut（6 格）＋ R 全格倒放抽半（19 格）
  mon_candelabra_fiend: { dir:'resources/enemy/anim/mon_candelabra_fiend_atk_v3_slim/', hit:4 },
  mon_crypt_centipede: { dir:'resources/enemy/anim/mon_crypt_centipede_atk_v3_slim/', hit:9 },
  mon_shroud_widow: { dir:'resources/enemy/anim/mon_shroud_widow_atk_v3_slim/', hit:4, fx:[{ frame:4, type:'shroudShot', at:[[0.35,0.40],[0.72,0.33]] }] },   // ver -2919 Ray：「攻擊效果是從袖子射出兩束布」（蓋數字盤是另一件事，待定）
  mon_slab_creeper: { dir:'resources/enemy/anim/mon_slab_creeper_atk_v3_slim/', hit:3, near:1.45, nearIn:120, nearHold:220, nearOut:120, nearSteps:2 },   // ver -2916 Ray：「匍伏者也要放大到 1.45 倍」（同雙頭骷髏犬）
  mon_tomb_bear: { dir:'resources/enemy/anim/mon_tomb_bear_atk_v3_slim/', hit:5 },
  mon_twin_skull_hound: { dir:'resources/enemy/anim/mon_twin_skull_hound_atk_v3_slim/', hit:6, near:1.45, nearIn:120, nearHold:220, nearOut:120, nearSteps:2 },   // ver -2913 Ray：「播 a 時稍微移近到 viewer 要快 少幀」「是位移少幀」→ 快速拉近、位移每段只跳 2 格
  mon_skull_cairn: { dir:'resources/enemy/anim/mon_skull_cairn_atk_v3_slim/', hit:5, fx:[{ frame:5, type:'bones', at:[0.5,0.45], n:12 }, { frame:5, type:'drainBR', pct:15 }] },   /* -2925 Ray：顱石堆攻擊減 15% 破防值、HP 也扣 */   // ver -2917 Ray：「攻擊時是散骨高速飛向 VIEWER」
  npc_guildhunter_neutral: { dir:'resources/enemy/anim/npc_guildhunter_neutral_atk_v1_slim/', hit:1, fx:[{ frame:1, type:'muzzle', at:[0.35,0.21] }] },   // 賞金獵人開槍（ver -2854，Ray 剪的 hunter_fire_A_AB_cut，10 格 24fps，打到第 1 格；Ray：「用這個當 ADM」）；片子沒畫火光 ⇒ 程式在槍口補（fx muzzle）
  saint_ug_giant: { dir:'resources/enemy/anim/saint_ug_giant_atk_v1_slim/', hit:7 },   // 地下聖徒 A＝爪撲（ver -2845，Ray 剪的 AB＋BA，17 格 24fps，打到＝AB 最後一格）；受擊寫在卡上（script/enemies.js faceless.hitFx）
  sorana_si_guard: { dir:'resources/enemy/anim/sorana_guard_atk_v1_slim/', hit:1, near:1.35, nearIn:120 },   // 索菈娜 A＝撲斬（ver -2818，Ray 剪的 np_sorana_slash_full_cut 10 格；「要前撲位移 幀不要太高」→ 16fps、打到那一格撲近到 1.35）
  mon_relic_reassembled: { dir:'resources/enemy/anim/mon_relic_reassembled_pounce_v1_slim/', hit:7, hitFx:'reassembled_claw' },   // 心魘 A（ver -2773）：撲擊＋單爪
  mon_relic_candletower: { dir:'resources/enemy/anim/mon_relic_candletower_atk_v5_slim/', hit:9, hitFx:'candletower_claw' },   // 禍魘祭司（北泊）A：tiger rule 爪擊 AB＋BA（32 格），打到＝AB 最後一格（ver -2732）；v2（ver -2797，Ray：「A的最後一格破圖換掉、色調調成跟I一樣」）：逐格 LAB 對齊待機第 0 格，最後一格換成待機第 0 格；v3（ver -2798）：第 0 格也換成待機第 0 格、刪原第 30 格；v4（ver -2799，Ray：「A最後再抽一格」）：再刪倒數第二格；v5（ver -2800，Ray：「攻擊動畫會糊」→「交件」）：用補好 alpha 的立繪 864×864 重跑 AB＋BA、tiger 剪法、逐格對齊第 0 格色調
  mon_relic_candlepenitent: { dir:'resources/enemy/anim/mon_relic_candlepenitent_atk_v2_slim/', hit:13 },   // v2（ver -2803）：864×864 重跑 AB＋BA、tiger 撲擊 29 格、逐格對齊第 0 格色調； 罪之魔像（北泊）A：tiger rule 撲擊 AB＋BA（29 格），打到＝AB 最後一格（ver -2732）
  mon_serpent_side_v2: { dir:'resources/enemy/anim/mon_serpent_side_v2_atkprep_v1_slim/', prep:true, slideFrom:2, slide:{ rise:0.07, riseMs:320, dx:0.6, dy:1.1, scale:1.3, tail:260 }, sweepImg:'resources/enemy/mon_serpent_topdown_v3.webp' },   /* -2787/-2788 Ray：先往下潛的反方向上浮一點再轉身下潛；A 本體＝Ray 定稿的俯視圖（頭朝左）帶殘影快速劃過 */   // 羽蛇 A 的準備動作（ver -2786，Ray 剪的 serpent_pA_rollinB_cut，11 格：側身滾轉下降）；第 2 格起往機頭那側斜下平移出畫面、略拉近，再接程式的劃過
  mon_centipi_side: { dir:'resources/enemy/anim/mon_centipi_side_atkprep_v1_slim/', prep:true, slideFrom:16, sweep:'resources/enemy/anim/mon_centipi_side_atk_v1_slim/' },   /* sweep＝A 本體：腹面 loop（Ray 剪的 mon_centipi_belly_even2_wave_cut，48 格），放大從操作盤線下快速斜上衝（-2550） */   // 巨型蜈蚣 A 的準備動作（ver -2546，Ray 剪的 centipi_dive_joined_v2_cut，22 格：側面轉正、下潛）；第 16 格（頭出畫面、只剩身體尾巴）起邊播邊往下滑出畫面（-2547），再接劃過（A 動畫還沒交，先用程式的劃過）
  mon_np_anyawings: { dir:'resources/enemy/anim/mon_np_anyawings_atk_v1_slim/', hit:48, windupSe:'se_flame', fx:[{ frame:8, type:'rubble', se:'se_rockimpact' }, { frame:44, type:'violetFlash', se:'se_enemy_holyburst' }] },   // ver -2755 Ray：每個動作 se_flame、振石配 rock、放光配 holyburst   // A＝振翅接爆炎（64 格）；第 8 格下拍到底噴瓦礫、爆炎時紫白光芒籠罩畫面（ver -2525）
  saint_tr_neutral2: { dir:'resources/enemy/anim/saint_tr_neutral2_atk_v1_slim/', hit:7, near:1.35, nearIn:130, retractSe:'se_enemy_trainee_atk', retractAt:8 },   /* ver -2992 攻擊後（打到的下一格）吼一聲（Ray：7 號提 pitch）*/   /* nearIn：拉近只花打到前的這幾毫秒（-2530 Ray「拉近的速度快一點」） */   // 訓練用聖徒 新架勢 攻擊（ver -2527，31 格；-2529 Ray「攻擊時要拉近撲前」打到那一格放大到 1.35）
  mon_canyon_colossus_dark: { dir:'resources/enemy/anim/mon_canyon_colossus_dark_atk_v1_slim/', hit:7, hitFx:'colossus_smash' },   // ver -2689：打擊＝拳頭落地第 7 格（原 21 是拳停在鏡頭前），地面揚塵＋落石＋重金屬
  /* 卡耶爾群戰成員（ver -2623，Kling、快剪 24fps；片尾 B 停格約 1 秒）。hit＝主體最大那一格（交件單）。 */
  mon_canyon_coffinbeetle_dark: { dir:'resources/enemy/anim/mon_canyon_coffinbeetle_dark_atk_v3_slim/', hit:5, hitFx:'beetle_claw', windupSe:'se_enemy_bug01' },   // 一支到底（片尾回中立）；ver -2675：打到＝巨大化的第一格 16（主體面積由 129k 跳到 201k、之後撐到 21 格；Ray：「巨大化的第一幀就要放效果」），水平單爪痕＋揮砍音；嘶鳴起手放（Ray：「se_enemy_bug01 + slash 跟單爪痕」「固定橫痕 slash 在最大時出」）
  mon_canyon_bellwyrm_dark: { dir:'resources/enemy/anim/mon_canyon_bellwyrm_dark_atk_v1_slim/', hit:19, hitFx:'wyrm_bite' },   // ver -2709：Ray 剪的 cut（35 格）＋鎖尾部大小位置（tools/anim/lock_region.py）；打到＝原第 50 格＝剪後第 19 格
  mon_canyon_ribcage_dark: { dir:'resources/enemy/anim/mon_canyon_ribcage_dark_atk_v2_slim/', hit:10, hitFx:'rib_fire', flame:{ from:10, to:17, at:[0.687,0.51] }, stepSe:{ se:'se_clickstep', at:[5,8,22,24] } },   /* ver -2953 效能副理：Ray 剪幀 101→28 格（297→82 MB）；照 kept_index 換算：打到 30→10、噴火 原 28～70→10～17、腳步 11/17/87/93→5/8/22/24；skip 拿掉（中段定格已剪掉） */   /* ver -2724（Ray：「配合腳部給他爪在地上走的聲音」）：轉身側移與轉回收回各兩聲（Ray：「腳步兩聲就好」） */   // ver -2683（Ray：「換成從尾部噴射火燄的特效」）：長頸末端的嘴第 28～70 格朝鏡頭噴火（嘴的位置逐格量過，28～74 格穩在 0.687／0.51），打到＝火噴到第 2 格
  /* 卡耶爾 Wan 攻擊（ver -2637，敵人副理 f13d457f／ce7379fe；Ray：「有一些 WAN 的動畫也要接上」）。交件單沒寫打到格 ⇒ 取「與第 0 格差最多」那一格（動作最大的一刻）。
     （聖面鷲／骨鴉 -2641 起改成「一閃」，見下面 `issen` 那兩列。） */
  mon_canyon_hanged_dark: { dir:'resources/enemy/anim/mon_canyon_hanged_dark_atk_v2_slim/', hit:10, hitFx:'pilgrim_sonic' },   // ver -2953 效能副理：Ray 剪幀 99→22 格（93→21 MB），打到 19→10   // 崖縫吊屍者 張手咆哮（99 格，片尾已接 R 倒放）；打到時放音爆＝與朝聖者團塊同一組（聲波環＋數字淡出＋se_enemy_squeal_echo，ver -2688；-2687 先接，Ray：「崖縫吊屍者加入音爆效果」）
  /* 一閃（ver -2641，-2646 Ray 命名；憲法 natali rule 第 13 條）：`issen:true` ＝片子只演「殘影消失」（10 格），播完程式接一條刀斬光線隨機角度一閃
     （閃到滿那一刻＝打到、不放受擊特效）。`home` ＝之後怎麼歸位（Ray：「歸位另算」）：'dive'＝從上方略斜飛回、衝過頭拉回、拍翅；沒寫＝原地淡回。
     實作只有 enemy.memberIssen／issenHome 兩支。 */
  mon_canyon_bonecrow_dark: { dir:'resources/enemy/anim/mon_canyon_bonecrow_dark_atk_v1_slim/', issen:true, home:'dive', issenSe:'em_slash' },   // 骨鴉（ver -2727：同聖面鷲，刀光閃過放揮砍音）
  mon_canyon_saintvulture_dark: { dir:'resources/enemy/anim/mon_canyon_saintvulture_dark_atk_v1_slim/', issen:true, home:'dive', issenSe:'em_slash' },   // 聖面鷲（ver -2726，Ray：「爪擊音」：刀光閃過那一刻放揮砍音）
  /* 卡耶爾群戰小怪 A（ver -2625，TO_CODE_canyon 11-16：Kling 16:9 ABA 原片 73 格、片尾自帶歸位）。
     `fillFrame:true`＝攻擊時拉到畫面中間之後再放大到片框（box）蓋滿敵人區，裁切的硬邊落到畫面外（Ray：「出框的就讓敵在攻時放大到貼框」）；倍率現算，只有群戰逐人那一條讀（enemy.attackFocusAnim）。 */
  mon_canyon_censer_dark: { dir:'resources/enemy/anim/mon_canyon_censer_dark_atk_v2_slim/', hit:6, hitFx:'censer_crash', fillFrame:true },   // 香爐蠍（ver -2656：打到＝尾槌砸地那一格、砸地音 se_crash_rocks，Ray）
  mon_canyon_houndbeast: { dir:'resources/enemy/anim/mon_canyon_houndbeast_atk_v2_slim/', hit:20, hitFx:'hound_maul', windupSe:'se_enemy_beast02', fillFrame:true },   // 餓獸
  mon_canyon_bellmite_dark: { dir:'resources/enemy/anim/mon_canyon_bellmite_dark_atk_v2_slim/', strikes:[9,11,12], hitFx:'bell_claw', windupSe:'se_enemy_bug01', windupMs:40, fillFrame:true },   // ver -2954 效能副理：Ray 剪幀 73→28 格；三下 31/37/39→9/11/12（原 31/35/38）、嘶鳴 240ms→40ms（原第 6 格→新第 1 格）   // 鐘殼蟲：三下揮鉗（第 31／37／39 格，-2651 照片子量），每下一道單爪痕，最後一下扣血（Ray：「鉗類的受擊用單爪痕 要跟著打擊節奏」）
  mon_canyon_chainhound_dark: { dir:'resources/enemy/anim/mon_canyon_chainhound_dark_atk_v1_slim/', hit:45, hitFx:'chain_maul', windupSe:'se_enemy_beast04', windupMs:958, fillFrame:true },   // 吼聲從第 23 格轉正面那一刻放（23/24 秒，ver -2667，Ray：「從轉正開始放」）   // 鎖鏈餓犬
  mon_canyon_lanternimp_dark: { dir:'resources/enemy/anim/mon_canyon_lanternimp_dark_atk_v2_slim/', hit:7, fillFrame:true },   // 提燈小鬼
  /* 朝聖者團塊（ver -2652，Ray：「他是聲波攻擊 聲波用程式跑」「優先讓他先攻」）：A 借牠的點錯片（張手，打到＝第 20 格）演，打到時程式放聲波（`hitFx:'sonic'`：模糊聲波環＋盤面數字快速淡出再慢慢淡回）；`first`＝這一組的第一擊優先由牠；`last`＝這一組最後才倒（-2655，Ray：「那隻怪留到最後死」）。 */
  mon_canyon_pilgrimmass_dark: { dir:'resources/enemy/anim/mon_canyon_pilgrimmass_dark_miss_v2_slim/', hit:5, hitFx:'pilgrim_sonic', first:true, last:true },   // ver -2953 效能副理：Ray 剪幀 101→30 格（318→94 MB），打到 原第 20 格→第 5 格（原 23）
  mon_canyon_crawler_dark: { dir:'resources/enemy/anim/mon_canyon_crawler_dark_atk_v2_slim/', hit:6, hitFx:'crawler_hit', fillFrame:true },   // 爬行朝聖者   // 噴火交程式（數值待 Ray，還沒做）   // 崩岩巨像 拳砸地（ver -2620，KF 第二輪，36 格）
  mon_stag_rot_neutral: { dir:'resources/enemy/anim/mon_stag_rot_neutral_atk_v1_slim/', hit:17 },   // 腐鹿骸 角頂（ver -2620，KF 第二輪，30 格）
  mon_shinierforest_deernightmare: { dir:'resources/enemy/anim/mon_shinierforest_deernightmare_atk_v1_slim/', hit:32 },   // 變異樹靈鹿主 仰天咆哮（ver -2620，KF 第二輪，55 格；攻擊＝延時同一支）
  mon_beast_altar: { dir:'resources/enemy/anim/mon_beast_altar_atk_v3_slim/', hit:10, fx:[{ frame:16, type:'dust', n:4 }, { frame:24, type:'dust', n:3 }, { frame:31, type:'dust', n:3 }] },   // ver -2946：裁掉畫面外＋縮到手機 1.0×、Ray 在 animechk 減幀（altar10_atk_v2_cut：55→30 格＋停格＝38 格；811→32 MB）；hit／fx 照 kept_index 換算（20→10、29→16、40→24、48→31）  // ver -2776：新立繪的撲撞（Kling 5s，Ray 剪的 kling_altar_lunge_5s_cut 55 格；第一格對齊立繪大小，第 20 格撲到最近）   // E019 背負祭壇者 撲撞（ver -2517，29 格）
  mon_sea_coralman: { dir:'resources/enemy/anim/mon_sea_coralman_atk_v2_slim/', hit:13 },   // v2（ver -2804）：864×864 重跑 AB＋BA（補上收回段）、tiger 撲擊 29 格、逐格對齊第 0 格色調； E017 魘魔（ver -2503；只有撲出段，結尾停在撲擊姿勢，切回待機蓋在受擊特效下）
  mon_shinierforest_snake_neutral: { dir:'resources/enemy/anim/mon_shinierforest_snake_atk_v1_slim/', hit:13 },   // E066 水蛇（攻擊＝延時同一支，29 格）
  mon_shinierforest_hog_neutral: { dir:'resources/enemy/anim/mon_shinierforest_hog_atk_v1_slim/', hit:13 },       // E067 山豬（攻擊＝延時同一支，29 格）
  mon_shinierforest_lynx_neutral: { dir:'resources/enemy/anim/mon_shinierforest_lynx_atk_v1_slim/', hit:13 },   // E065 山貓 撲擊（29 格，第 13 格打到）
  mon_shinierforest_tiger_neutral: { dir:'resources/enemy/anim/mon_shinierforest_tiger_atk_v4_slim/', hit:13 },   // ver -2519 Ray：tiger rule（pounce）on biteAB＋biteBA2（不是 biteAB2）；兩段生成空間不同，BA 段照 B 姿勢對位換算   // E068 獨角虎 撲咬 v2（ver -2494：撲出 20 格＋收勢，共 41 格；咬到＝第 19 格）
  mon_natalia_neutral: { dir:'resources/enemy/anim/mon_natalia_atk_v8_slim/', hit:13, far:0.82, near:1.4, preMul:1.5, retMul:1.8 },   // -2515：v8＝撲出 biteAB2_cut_3_cut（14）＋收回 biteBA2_cut_4（27，Ray 21:29 剪），由 v5 已處理格子組   // -2514：v7＝撲出 biteAB2_cut_3_cut（14）＋收回 biteBA2_cut_3（29，Ray 21:27 剪，新生成那份來源），由 v5 的已處理格子組   // -2513 Ray：撲出改 biteAB2_cut_3_cut（cut_3 前 14 格）＋收回 biteBA2_cut ＝ v6（45 格，由 v4 的格子直接組，咬到第 13 格）   // -2512 Ray「收回加速 前撲也加速」：前撲 1.5 倍、收回 1.8 倍（收回沿用 -2486 的倍率）   // -2511 Ray 定案：撲出 biteAB2_cut_3＋收回 biteBA2_cut（＝v4，逐格驗過），原速播（不加 retMul）；舊註：retMul：咬完收回段以 1.8 倍速播（-2486 Ray「撲咬收回再快一點」）   // -2509：v5＝撲出 biteAB2_cut_3（17 格）＋收回 biteBA2_cut_2（31 格，Ray 指定的新生成那份），咬到第 16 格   // -2484：v3＝biteAB2_cut（16 格）＋biteBA2_cut（31 格，Ray 指定的收回）；咬到＝第 15 格（撲出段最後一格）。-2482 誤把 hit 量成 28（收回段雙爪張開輪廓最大），放大峰值落在收回段 ⇒ Ray 看成「收回被改了」
  /* 夏爾三區重做（ver -2957，Ray 11-24 交件）：Ray 在 animechk 剪的 sh_*_cut；兩段都剪＝AB＋BA，只剪 AB＝R 原片倒放留 1/3。hit＝AB 最後一格 */
  mon_bear_husk: { dir:'resources/enemy/anim/mon_bear_husk_atk_v1_slim/', hit:10 },   // 森林熊骸 撲擊（31 格）
  mon_halo_ring: { dir:'resources/enemy/anim/mon_halo_ring_atk_v1_slim/', hit:26 },   // 王的容器 內縮（40 格）⚠ 程式待接：吸收能量特效＋偷破防值
  mon_beast_organ: { dir:'resources/enemy/anim/mon_beast_organ_atk_v1_slim/', hit:8 },   // 裂肉獸 撲咬（28 格，R 眼睛挖黑）
  mon_bear_nightmare: { dir:'resources/enemy/anim/mon_bear_nightmare_atk_v1_slim/', hit:6 },   // 熊骸 撲擊（22 格）
  mon_beast_reliquary: { dir:'resources/enemy/anim/mon_beast_reliquary_atk_v1_slim/', hit:20 },   // 聖骨獸 胸口裂開（44 格）
  mon_relic_bellreacher: { dir:'resources/enemy/anim/mon_relic_bellreacher_atk_v1_slim/', hit:8 },   // 鳴鐘者 鐘砸（26 格）
  mon_relic_bellwalker: { dir:'resources/enemy/anim/mon_relic_bellwalker_atk_v1_slim/', hit:6 },   // 喪鐘 鐘砸地（24 格）
  mon_relic_heartripper: { dir:'resources/enemy/anim/mon_relic_heartripper_atk_v1_slim/', hit:4 },   // 撕心者 爪擊（22 格；延時同一支）
  mon_beast_shackle: { dir:'resources/enemy/anim/mon_beast_shackle_atk_v1_slim/', hit:4 },   // 枷獸 撲咬（23 格，R 第 13／17／20 格眼睛塗白；延時同一支，Ray：單爪擊用不到了）
  mon_saint_temperance: { dir:'resources/enemy/anim/mon_saint_temperance_atk_v1_slim/', hit:8 },   // 節制者 多手抓（26 格；延時同一支）
  mon_saint_inspector: { dir:'resources/enemy/anim/mon_saint_inspector_atk_v1_slim/', hit:8 },   // 監查者 鐮刀斬（26 格）
  mon_saint_thug: { dir:'resources/enemy/anim/mon_saint_thug_atk_v1_slim/', hit:2 },   // 巨型聖徒 直拳（ver -2980 Ray 重剪 sh_thug_punch_A_AB_cut_2＋R 倒放留 1/3，11 格）
  mon_saint_temperance_spawn: { dir:'resources/enemy/anim/mon_saint_temperance_spawn_atk_v1_slim/', hit:8 },   // 節制者分離怪 撲抓（ver -2970，Ray 剪的 sh_tspawn_lunge_A_AB_cut＋R 倒放留 1/3，22 格）
  mon_saint_temperance_spawn2: { dir:'resources/enemy/anim/mon_saint_temperance_spawn2_atk_v1_slim/', hit:8 },   // 分離怪二 撲抓（ver -2985，Ray 剪的 sh_tspawn2_lunge_A_AB2_cut＋R 倒放留 1/3，26 格）
  mon_saint_temperance_spawn3: { dir:'resources/enemy/anim/mon_saint_temperance_spawn3_atk_v1_slim/', hit:9 },   // 分離怪三 撲抓（ver -2985，Ray 剪的 sh_tspawn3_lunge_A_AB2_cut＋R 倒放留 1/3，27 格）
  mon_stag_nightmare: { dir:'resources/enemy/anim/mon_stag_nightmare_atk_v1_slim/', hit:10, flame:{ from:7, to:15, at:[0.45,0.76], tone:'purple' } },   // 鹿骸 黑炎（ver -2970，Ray 剪的 sh_stag_roar_A_AB_cut＋R 倒放留 1/3，28 格）：片子無火，火由程式從嘴噴；延時同一支
};
/* ══ 出場（ver -2527，訓練用聖徒新架勢：從半空落地停在架勢）══ 有寫的怪：不走降臨，門開那一刻播一次出場、播完接待機。
   鑰匙同 ENEMY_ATK（立繪檔名）。 */
/* ══ 倒地（E，ver -2858，敵人線 TO_CODE：賞金獵人「E也要跑」）══ 鑰匙＝立繪檔名（同其他動畫表）。
   擊敗時（enemy.purgeEnemy，「一隻怪倒下」的唯一入口）播一次、**停在最後一格**接結算，不切回待機；有這一支就不走淨化／其他死法。 */
export const ENEMY_DOWN = {
  man_misha_onewing: { dir:'resources/enemy/anim/misha_onewing_down_v1_slim/', loopDir:'resources/enemy/anim/misha_onewing_kneel_v2/', hang:0, fx:[{ frame:8, type:'shake', level:'light', se:'se_land' }] },   // 單翼米夏擊敗（12-30 A.L. 剪：腿軟跪地、拄刀低頭 → 「48以後loop」跪著喘氣循環；hang＝跪好後另外多停幾毫秒；win() 自己已經會等約 3.4 秒）
  /* 尼莫被擊敗＝放一次硬接、停在最後一格（12-25 A.L.「尼莫被擊敗都放硬接」）：片子同 ENEMY_DODGE 的 guard.heavy，改那邊要改這邊 */
  man_nemo_dream: { dir:'resources/enemy/anim/man_nemo_dream_guard_v2_slim/' },
  man_nemo_heavy: { dir:'resources/enemy/anim/man_nemo_heavy_guard_v2_slim/' },
  man_nemo14: { dir:'resources/enemy/anim/man_nemo14_guard_v1_slim/' },
  anya_si_rampage: { dir:'resources/enemy/anim/anya_rampage_down_v1/' },   // 暴走安雅擊敗（12-29 A.L.「擊敗畫面是抱頭 用m的前段做就可以」）：M（anya_rampage_miss_v1）第 0～13 格，停在抱頭
  mon_uglake_spider_front: { dir:'resources/enemy/anim/mon_uglake_spider_front_death_v1/', hit:0, inPlace:true },   // 骨蕨懸刺者死亡（12-14 A.L. 剪 uglake_spider_hailuo_cut_43_cut 14 格：原地往下掉出畫面）；由卡上 deathFx:'drop' 播（enemy.purgeEnemy），背景凍住
  mon_uglake_rootgnat_side: { dir:'resources/enemy/anim/mon_uglake_rootgnat_burst_e_v1/', windupSe:'se_rootgnat_burst', windupMs:157 },   // windupMs：音效峰值 0.51 秒對上第 16 格炸開（0.667 秒）   // 吸根蚊 E（12-12 Ray 剪的 uglake_rootgnat_kling40_burst_v1_cut 30 格：吸飽血肚子脹破爆開）：擊敗時播、停最後一格（空畫面）
  mon_gravekeeper_many: { dir:'resources/enemy/anim/mon_gravekeeper_many_down_v1/' },   // 數不清 倒地（12-06 Ray 剪的 gk_many_down_wan_cut 16 格：聖印失效倒地，Wan 同爪擊生成空間 960×544，box 同 claw_v1）；擊敗時播、停最後一格
  /* 守墓者・聖印失效 新 IAR（12-06 Ray：「倒地也接上」「CRITICAL也接上」）：直式的倒地／爆擊踉蹌搬進橫式生成空間（1344×768，腳底對齊待機、身高等比 ×0.491；frames 原樣、只換 box）。
     倒地＝擊敗時播、停最後一格（取代 deathFx quake 那一下）；`crit`＝被清盤爆擊打中沒死時播一次（不當擊敗前的 pre）。 */
  mon_gravekeeper_seal_wide: { critStagger:true, dir:'resources/enemy/anim/mon_gravekeeper_seal_wide_down_v1_slim/', crit:{ dir:'resources/enemy/anim/mon_gravekeeper_seal_wide_crit_v1_slim/' } },
  mon_dragon_v1_ascendant_wide: { dir:'resources/enemy/anim/mon_dragon_v1_ascendant_wide_down_v1_slim/', pinFrame:true, nearAt:0.2, nearMs:1200, nearZoom:1.12 },   // 12-04 Ray：「要貼底啊 下切線露餡了 hp見底的時候就開始貼近一點準備」⇒ pinFrame 片框貼敵窗、切邊推出去；敵血 ≤20% 起待機慢慢推到同一個框（enemy.nearTick）   // 王座徘徊者空戰覺醒態 擊墜（12-04 Ray 剪的 dragon_air_hitfall_wan_v1_cut，39 格）：受擊後仰→塌翅翻落→沉出畫面下緣→全空，停在空格接結算
  npc_guildhunter_neutral: { dir:'resources/enemy/anim/npc_guildhunter_neutral_down_v1_slim/' },
  mon_dragon_v1_unsealed_wide: { closeAfter:1000, dir:'resources/enemy/anim/mon_dragon_v1_unsealed_wide_exit_v1_slim/', flyOut:{ from:30, ms:778, scale:0.85, afterSe:'se_brickcrush', afterFx:[{ type:'topSmoke' }, { type:'topRubble' }] }, windupSe:'se_dragon_flapaway', fx:[{ frame:11, type:'groundDust' }, { frame:22, type:'groundDust', n:16 }] },   // 王座徘徊者覺醒態 E＝振翅飛走（12-03，Ray：「E飛走要有塵」）：兩次下拍（第 11、22 格）腳下揚塵，第 30 格起整張往上飛出畫面（12-03 Ray：「戰敗飛走位移慢 30%」340→486ms＝速度 ×0.7；同日「位移再慢 50%」486→972ms、「再快 25%」972→778ms；「上方煙之外還要落碎石」＝afterFx 加 topRubble；「飛出畫面後放碎瓦音 上方特效煙」）
  mon_dragon_v1_shackled: { closeAfter:1000, critStagger:true, windupSe:'se_dragon_flapaway', dir:'resources/enemy/anim/mon_dragon_v1_shackled_exit_v2_slim/', flyOut:{ from:25, ms:340, scale:0.85 }, fx:[{ frame:17, type:'groundDust' },{ frame:26, type:'groundDust', n:16 }],
    /* -3167 Ray：「打完怪往左走就播左 反之播右 往上就播飛」：方向由 town 開打前算好（龍在地圖上逃往哪一格）；exits 沒寫的方向＝本體（往上飛）。`pre`＝先演「微一踉嗆回到 IDLE」（Wan 跑好、Ray 剪完再填） */
    pre:{ dir:'resources/enemy/anim/mon_dragon_v1_shackled_stagger_v1_slim/' },   // -3169 Ray：「dragon_chase_stagger2_ABBA_cut 被擊敗時播這個 播完接各R」＝先原地踉蹌（Ray 剪 23 格含停格→28 格），再依方向接撤離
    exits:{ R:{ dir:'resources/enemy/anim/mon_dragon_v1_shackled_walkR_v1_slim/', pinTop:true, stepSe:{ se:'se_chain_heavy', at:[2,12,22] },  pre:{ dir:'resources/enemy/anim/mon_dragon_v1_shackled_stagger_to52_v1_slim/' } },   // R：-3172 同左，Ray 剪 walk52_exR_cut 32 格
            L:{ dir:'resources/enemy/anim/mon_dragon_v1_shackled_walkL_v1_slim/', stepSe:{ se:'se_chain_heavy', at:[2,12,22] },  pre:{ dir:'resources/enemy/anim/mon_dragon_v1_shackled_stagger_to52_v1_slim/' } } } },   // L：-3172 Ray「踉蹌跟左右走沒接上 把左右走給WAN跑 用踉蹌的第52格跑」→ 踉蹌只播到第 52 格（stagger_to52）接 Wan 往左走（Ray 剪 walk52_exL_cut 33 格，第 0 格對齊踉蹌第 52 格）   // -3160 Ray 重剪 dragon_chase_E_A_AB_cut_2（30 格，第一次振翅放慢）：格號照新剪法對（第二下振翅＝第 25 格起飛；揚塵第 17、26 格）   // -3159 Ray：第二下振翅（第 15 格）就上飛；兩次振翅（第 11、16 格）腳下揚塵、由中心往兩側吹   // 王座徘徊者追擊型「撤離（上）」（12-02，Ray 剪的 dragon_chase_E_A_AB_cut 20 格：蹲低→翼舉蹬地→下拍升高）；播完往上飛出畫面再閉棺   // 賞金獵人：單膝跪地、槍撐地（Ray 剪的 hunter_down_A_AB_cut，9 格 24fps）
};
/* 受擊（ver -2895，Ray 11-21：「賞金獵人的受擊也要放」）：玩家的傷害真的扣到血那一刻插播一次，播完回待機。
   攻擊／延時／點錯／倒地片優先（它們一接手就蓋掉受擊）；受擊播放中再被打到不重播。閃避型（ENEMY_DODGE）不吃。鑰匙＝立繪檔名。 */
export const ENEMY_HURT = {
  npc_guildhunter_neutral: { dir:'resources/enemy/anim/npc_guildhunter_neutral_hurt_v4_slim/' },   // 賞金獵人：中彈縮一下（倒放 3 格：原剪第 4、2、1 格，24fps；ver -2898 Ray 在 chk 再剪 hunter_hurt_v3_rev_cut）
};
export const ENEMY_ENTER = {
  mon_dragon_v1_ascendant_wide: { dir:'resources/enemy/anim/mon_dragon_v1_ascendant_wide_flyin_v1_slim/', farIntro:{ ms:1600 } },   // farIntro（12-04 Ray：「覺醒入場用遠景黑影開場 然後再飛入」）＝先演遠影黑影 1.6 秒、往左飛走，再播這支。12-04 Ray：「出場直接用遠景飛入」⇒ 不貼框、照待機的遠景框原尺寸播。王座徘徊者空戰覺醒態 登場＝Kling 飛入片（Ray 剪的 dragon_air_spin_flyin_kling40_v1_cut 44 格：右側畫面外側飛進來→翻滾減速→轉向鏡頭懸停，末格＝idle 構圖）；pinFrame＝片框貼敵窗上下緣、切邊推出敵窗（同飛離片）。遠影飛回也用這一支（enemies.js bl_dragon_sky 的 farD.backClip）
  saint_tr_neutral2: { dir:'resources/enemy/anim/saint_tr_neutral2_enter_v1_slim/', windupSe:'se_enemy_trainee_appear', windupMs:0 },   // ver -2992 出場一開始就吼（Ray：9 號提 pitch）
  mon_np_anyawings: { dir:'resources/enemy/anim/mon_np_anyawings_atk_v1_slim/', windupSe:'se_flame', fx:[{ frame:8, type:'rubble', se:'se_rockimpact' }] },   // 紫黑之爪（安雅光翼）出場＝牠自己攻擊片的那段飛石（ver -3012，Ray：「紫黑之翼的攻擊模式本來就有飛石，用那個」；同攻擊片的 rubble 參數與 se_rockimpact，不放攻擊那道紫白光）；出場片只演不打，不扣血、不算受擊

  mon_saint_temperance_spawn: { dir:'resources/enemy/anim/mon_saint_temperance_spawn_enter_v1_slim/', slideIn:{ over:0.04 } },   // 節制者分離怪 出場（ver -2970，Ray：撲抓的 BA 剪片＝SPAWN 用，程式從畫面底部平移入鏡、結尾回拉一下）
  mon_saint_temperance_spawn2: { dir:'resources/enemy/anim/mon_saint_temperance_spawn2_enter_v1_slim/', slideIn:{ over:0.04 } },   // 分離怪二 出場（ver -2988，Ray 剪的 sh_tspawn2_lunge_B_BA2_cut）
  mon_saint_temperance_spawn3: { dir:'resources/enemy/anim/mon_saint_temperance_spawn3_enter_v1_slim/', slideIn:{ over:0.04 } },   // 分離怪三 出場（ver -2988，Ray 剪的 sh_tspawn3_lunge_B_BA2_cut）
};
/* ══ 閃避／格擋（ver -2805，Ray 11-19 索菈娜）══ 鑰匙＝立繪檔名。每個動作 out（站姿→過渡模糊格→姿勢）＋ back（姿勢→站姿），
   同一個生成空間（box/px 相同，接著播不跳）。播放器 enemy.enemyEvade（閃出播完立刻接下一個或歸位，不停留，ver -2806）；chainFrom＝連續換閃避時從 out 的第幾格接（跳過開頭的站姿格）。 */
export const ENEMY_DODGE = {
  man_nemo_saint: { guard:{ shoot:{ dir:'resources/enemy/anim/man_nemo_saint_x_v1_slim/', hold:[7,24], from:3, holdMs:420, guns:[[605,485],[1035,450]], muzzleK:0.9, se:'em_shot' } } },   // 聖徒尼莫 X 擊落（12-27 A.L.「不是劈落 是擊落 所以是槍火 動畫是雙手射擊那一個」）：I→B 7＋交叉開火循環 18（7～24）＋R 6，腳底錨到待機；guns＝循環格兩把槍口（片子像素）；from:3＝從第 3 格起手（12-27 A.L.「舉槍快一點」：跳過開頭三格近待機的）
  man_nemo_dream: { dodge:{   // 尼莫夢境戰左右閃避（12-21 A.L. 剪 nemo_dodge_L／R_v1_cut，一段到底：閃出→落地→回待機）
    L:{ out:'resources/enemy/anim/man_nemo_dream_dodgel_v1_slim/', chainFrom:3 },
    R:{ out:'resources/enemy/anim/man_nemo_dream_dodger_v2_slim/', chainFrom:1 } },
    guard:{ heavy:{ dir:'resources/enemy/anim/man_nemo_dream_guard_v2_slim/', hold:[7,12], from:3, guns:[[225,338],[315,380],[397,338]], join:{ dir:'resources/enemy/anim/man_nemo_dream_join_v2_slim/' } } } },   // 雙槍交叉硬接（12-21 A.L. 剪 nemo_guard_v1_cut：擋→探頭→回待機）：副武反擊一律用它擋，架槍那幾格繞到那把槍打完才探頭（同米夏硬擋）；普攻／破防打進去的那一發也演這支
  man_nemo_heavy: { dodge:{   // 重裝尼莫左右閃避（12-25 A.L.「閃你剪吧」我剪；v2＝A.L.「擋跟閃都太拖 來回都要有瞬時感」抽成 out 6 格／back 5 格）：out＝DL1/DR1 [0,10,12-16]（待機→衝出殘影，一拍一）＋DL2/DR2 [2,4,6,8,11,14,16]（落地蹲姿，末格停 3）；back＝倒放（DL2 [11,6,2]＋DL1 [16,14,12,10,0]，末格停 2）
    L:{ out:'resources/enemy/anim/man_nemo_heavy_dodgel_v2_slim/', back:'resources/enemy/anim/man_nemo_heavy_dodgel_back_v2_slim/', chainFrom:1 },
    R:{ out:'resources/enemy/anim/man_nemo_heavy_dodger_v2_slim/', back:'resources/enemy/anim/man_nemo_heavy_dodger_back_v2_slim/', chainFrom:1 } },   // 不平移（12-25 A.L.「閃不要平移」）
    guard:{ heavy:{ dir:'resources/enemy/anim/man_nemo_heavy_guard_v2_slim/', hold:[2,5], from:0, guns:[[250,390],[320,480],[400,570]] } } },   // v2（12-25 瞬時感）＝v1 抽 [5,7,8-11,14,17,20,24,34] 11 格；重裝尼莫硬接＝槍棺斜擋（12-25 A.L.「nemo_dodge_idle_B1_cut 接上 用硬接的規則」）：B1_cut 11 格（甩棺→斜擋）＋Wan B2 原片 24 格收回待機，規則同夢境尼莫（副武反擊一律擋、清盤放一次）；guns＝棺面火花點
  man_nemo14: { dodge:{   // 14 歲尼莫（12-22 A.L. 剪 n14_dodgeL／R_cut、n14_G_cut）：規則同成年那張
    L:{ out:'resources/enemy/anim/man_nemo14_dodgel_v1_slim/', chainFrom:1 },
    R:{ out:'resources/enemy/anim/man_nemo14_dodger_v1_slim/', chainFrom:1 } },
    guard:{ heavy:{ dir:'resources/enemy/anim/man_nemo14_guard_v1_slim/', hold:[6,11], from:1, guns:[[253,325],[357,380],[457,325]], join:{ dir:'resources/enemy/anim/man_nemo14_join_v1_slim/' } } } },   // join／xjoin＝開槍中、對射中轉硬接的過渡（A.L.「過渡用的越短越好」：3 格、2 格）
  /* 帝都追擊戰 十個劍士（12-20，照米夏那一套）：普攻被擋＝劈落，被打穿／反擊＝雙手硬擋。群戰版的播放在 enemy.groupGuard（誰離彈著點近誰擋）。 */
  cap_hotel1: { guard:{ minMs:120, heavy:{ dir:'resources/enemy/anim/cap_hotel1_block_v1_slim/', hold:[1,6], se:'se_sword_block' }, cuts:[{ dir:'resources/enemy/anim/cap_hotel1_parry_v1_slim/', f:3 }] } },
  cap_hotel2: { guard:{ minMs:120, heavy:{ dir:'resources/enemy/anim/cap_hotel2_block_v1_slim/', hold:[1,6], se:'se_sword_block' }, cuts:[{ dir:'resources/enemy/anim/cap_hotel2_parry_v1_slim/', f:3 }] } },
  cap_hotel3: { guard:{ minMs:120, heavy:{ dir:'resources/enemy/anim/cap_hotel3_block_v1_slim/', hold:[1,6], se:'se_sword_block' }, cuts:[{ dir:'resources/enemy/anim/cap_hotel3_parry_v1_slim/', f:3 }] } },
  cap_uptown1: { guard:{ minMs:120, heavy:{ dir:'resources/enemy/anim/cap_uptown1_block_v1_slim/', hold:[1,6], se:'se_sword_block' }, cuts:[{ dir:'resources/enemy/anim/cap_uptown1_parry_v1_slim/', f:3 }] } },
  cap_uptown2: { guard:{ minMs:120, heavy:{ dir:'resources/enemy/anim/cap_uptown2_block_v1_slim/', hold:[1,6], se:'se_sword_block' }, cuts:[{ dir:'resources/enemy/anim/cap_uptown2_parry_v1_slim/', f:3 }] } },
  cap_square1: { guard:{ minMs:120, heavy:{ dir:'resources/enemy/anim/cap_square1_block_v1_slim/', hold:[1,6], se:'se_sword_block' }, cuts:[{ dir:'resources/enemy/anim/cap_square1_parry_v1_slim/', f:3 }] } },
  cap_square2: { guard:{ minMs:120, heavy:{ dir:'resources/enemy/anim/cap_square2_block_v1_slim/', hold:[1,6], se:'se_sword_block' }, cuts:[{ dir:'resources/enemy/anim/cap_square2_parry_v1_slim/', f:3 }] } },
  cap_square3: { guard:{ minMs:120, heavy:{ dir:'resources/enemy/anim/cap_square3_block_v1_slim/', hold:[1,6], se:'se_sword_block' }, cuts:[{ dir:'resources/enemy/anim/cap_square3_parry_v1_slim/', f:3 }] } },
  cap_downtown1: { guard:{ minMs:120, heavy:{ dir:'resources/enemy/anim/cap_downtown1_block_v1_slim/', hold:[1,6], se:'se_sword_block' }, cuts:[{ dir:'resources/enemy/anim/cap_downtown1_parry_v1_slim/', f:3 }] } },
  cap_downtown2: { guard:{ minMs:120, heavy:{ dir:'resources/enemy/anim/cap_downtown2_block_v1_slim/', hold:[1,6], se:'se_sword_block' }, cuts:[{ dir:'resources/enemy/anim/cap_downtown2_parry_v1_slim/', f:3 }] } },
  man_misha_ni_body: { guard:{ minMs:120, cuts:[
    { dir:'resources/enemy/anim/man_misha_ni_cutL_v2/', f:2 }, { dir:'resources/enemy/anim/man_misha_ni_cutR_v1/', f:2 } ] },   // 左右劈落（12-18）：普攻每被擋一發輪流播，規則同一般米夏
    catchGun:{ dir:'resources/enemy/anim/man_misha_ni_catch_v1/', from:0, hold:[8,28], fist:30, toss:38, palm:[429,166], hand:[690,305], lead:125 } },   // 夢魘米夏接彈（12-18 A.L. 剪 misha_ni_catch3_cut）：反擊打中＝伸掌擋彈，張掌循環到那把槍打完 → 握拳 → 甩手灑碎彈片（enemy.catchGun）
  man_misha: { guard:{ minMs:120, heavy:{ dir:'resources/enemy/anim/man_misha_guard_heavy_v1_slim/', hold:[1,6], se:'se_sword_block' }, cuts:[
    { dir:'resources/enemy/anim/man_misha_cut8s_dl_v1/', f:2 },   // 右上往左下劈
    { dir:'resources/enemy/anim/man_misha_cut8s_ur_v1/', f:2 },   // 左下往右上挑
    { dir:'resources/enemy/anim/man_misha_cut8s_dr_v1/', f:2 },   // 左上往右下劈
    { dir:'resources/enemy/anim/man_misha_cut8s_ul_v1/', f:2 },   // 右下往左上挑
  ] } },   // 劈落（12-16 A.L.「走索拉娜閃避那一套」）：普攻每被擋一發輪流播一支。f＝殘影掃完的那一格（播到這格之前不換下一支）；arc＝刀尖掃過的弧，有寫才由程式補畫刀光 —— 這四支（12-17 GPT alpha 四宮格；cut8s＝揮到底與站定各停一拍的「軟收」剪法，A.L. 自己剪的較短版是 man_misha_cut8_{dl_v1,ur_v2,dr_v1,ul_v1}）刀光已畫在殘影格裡，不寫
  sorana_si_guard: { chainFrom:3,
    dodge:{
      L:{ out:'resources/enemy/anim/sorana_guard_dodgeL_v4_slim/', chainFrom:0},   // Ray 剪的 np_sorana_dodgeL_full_cut_2：一段到底
      R:{ out:'resources/enemy/anim/sorana_guard_dodgeR_v3_slim/', chainFrom:0},   // Ray 剪的 np_sorana_dodgeR_full_cut：一段到底
      D:{ out:'resources/enemy/anim/sorana_guard_dodgeD_v3_slim/', chainFrom:0 },   // Ray 剪的 np_sorana_dodgeD2_full_cut：一段到底（過渡格→半劈腿→回站姿），沒有 back
    },
    parry:{ out:'resources/enemy/anim/sorana_guard_parry_v2_slim/', chainFrom:0 },   // Ray 剪的 np_sorana_parry2_test_cut：一段到底（過渡格→刀被震開→回站姿），沒有 back
  },
};
/* ══ 點錯（M）的動作（ver -2524，Ray 的 IADMR：A 攻擊／D 延時／M 點錯）══ 沒寫的怪點錯照舊播 ENEMY_DELAY 那一支。
   鑰匙同 ENEMY_ATK（立繪檔名）。 */
/* 只准打某個部位的怪（12-29 A.L.「安雅戰的射擊目標是雙翼 不可以射到安雅 反擊跟普攻或者索的共鬥都一樣」）：
   立繪檔名 → 可以中彈的點（立繪畫布的千分比 [x,y]）。由 `tools/anim/wing_aim.py <待機資料夾>` 從待機每一格算出，換待機要重跑。
   普攻、BR 準心、反擊、共鬥飛刀全部問 enemy.aimSpot 一支；打中的地方燒穿一個洞再補回來（enemy.wingHole）。 */
export const ENEMY_AIM = {
  mon_np_anyawings: [[195,267],[164,291],[180,291],[195,291],[211,291],[227,291],[242,291],[227,314],[242,314],[258,314],[773,314],[211,337],[227,337],[242,337],[258,337],[758,337],[773,337],[789,337],[805,337],[820,337],[836,337],[242,360],[258,360],[742,360],[758,360],[773,360],[789,360],[805,360],[820,360],[727,384],[742,384],[758,384],[773,384],[227,407],[242,407],[727,407],[742,407],[758,407],[773,407],[211,430],[227,430],[242,430],[727,430],[742,430],[758,430],[773,430],[195,453],[211,453],[227,453],[242,453],[711,453],[727,453],[742,453],[758,453],[773,453],[789,453],[180,477],[195,477],[211,477],[227,477],[242,477],[695,477],[711,477],[727,477],[742,477],[758,477],[773,477],[164,500],[180,500],[195,500],[211,500],[227,500],[367,500],[383,500],[398,500],[695,500],[711,500],[727,500],[742,500],[758,500],[773,500],[148,523],[164,523],[180,523],[195,523],[211,523],[320,523],[336,523],[352,523],[367,523],[383,523],[398,523],[664,523],[680,523],[695,523],[711,523],[727,523],[742,523],[758,523],[773,523],[148,547],[164,547],[180,547],[195,547],[336,547],[352,547],[367,547],[383,547],[398,547],[414,547],[430,547],[648,547],[664,547],[680,547],[695,547],[711,547],[727,547],[133,570],[148,570],[164,570],[180,570],[195,570],[367,570],[383,570],[398,570],[414,570],[430,570],[445,570],[633,570],[648,570],[664,570],[680,570],[695,570],[711,570],[133,593],[148,593],[367,593],[383,593],[398,593],[414,593],[430,593],[445,593],[461,593],[617,593],[633,593],[648,593],[664,593],[680,593],[117,616],[367,616],[383,616],[398,616],[414,616],[430,616],[445,616],[461,616],[602,616],[617,616],[633,616],[648,616],[664,616],[680,616],[117,640],[367,640],[383,640],[398,640],[414,640],[430,640],[445,640],[461,640],[477,640],[586,640],[602,640],[617,640],[633,640],[648,640],[664,640],[680,640],[695,640],[711,640],[727,640],[742,640],[758,640],[914,640],[367,663],[383,663],[398,663],[414,663],[430,663],[445,663],[461,663],[477,663],[555,663],[570,663],[586,663],[602,663],[617,663],[633,663],[648,663],[664,663],[680,663],[773,663],[914,663],[367,686],[383,686],[398,686],[414,686],[430,686],[445,686],[461,686],[477,686],[492,686],[555,686],[570,686],[586,686],[602,686],[617,686],[633,686],[914,686],[383,709],[398,709],[414,709],[430,709],[445,709],[461,709],[477,709],[492,709],[539,709],[555,709],[570,709],[586,709],[602,709],[617,709],[461,733],[477,733],[492,733],[523,733],[539,733],[555,733],[570,733],[461,756],[477,756],[492,756],[523,756],[539,756],[555,756],[477,779],[492,779],[508,779],[523,779],[539,779],[492,802],[508,802],[523,802],[508,826],[523,826],[508,849]],   // 紫黑之爪／翼（12-29 A.L.「紫黑之翼也用一樣的彈孔」）
  anya_si_rampage: [[914,58],[195,81],[211,81],[227,81],[242,81],[945,81],[164,105],[180,105],[195,105],[211,105],[227,105],[242,105],[258,105],[164,128],[180,128],[195,128],[211,128],[227,128],[242,128],[258,128],[961,128],[164,151],[180,151],[195,151],[211,151],[227,151],[242,151],[148,174],[164,174],[180,174],[195,174],[211,174],[227,174],[242,174],[133,198],[148,198],[164,198],[180,198],[195,198],[211,198],[227,198],[242,198],[664,198],[680,198],[695,198],[711,198],[133,221],[148,221],[164,221],[180,221],[195,221],[211,221],[227,221],[242,221],[648,221],[664,221],[680,221],[695,221],[711,221],[727,221],[133,244],[148,244],[164,244],[180,244],[195,244],[617,244],[633,244],[648,244],[664,244],[680,244],[695,244],[711,244],[727,244],[742,244],[758,244],[133,267],[148,267],[164,267],[180,267],[195,267],[633,267],[648,267],[664,267],[680,267],[695,267],[711,267],[727,267],[742,267],[758,267],[773,267],[789,267],[805,267],[820,267],[836,267],[852,267],[867,267],[117,291],[133,291],[148,291],[164,291],[180,291],[633,291],[648,291],[664,291],[680,291],[695,291],[711,291],[727,291],[742,291],[758,291],[773,291],[789,291],[805,291],[820,291],[102,314],[117,314],[133,314],[148,314],[164,314],[648,314],[664,314],[680,314],[695,314],[711,314],[727,314],[742,314],[758,314],[773,314],[789,314],[805,314],[820,314],[836,314],[852,314],[102,337],[117,337],[133,337],[148,337],[648,337],[664,337],[680,337],[695,337],[711,337],[727,337],[742,337],[758,337],[773,337],[789,337],[805,337],[820,337],[836,337],[852,337],[867,337],[86,360],[102,360],[117,360],[133,360],[148,360],[664,360],[680,360],[695,360],[711,360],[727,360],[805,360],[820,360],[836,360],[852,360],[86,384],[102,384],[117,384],[680,384],[695,384],[711,384],[727,384],[742,384],[86,407],[680,407],[695,407],[711,407],[727,407],[742,407],[86,430],[70,453],[86,477],[86,500],[86,523],[102,547],[102,570],[117,593],[133,616],[148,616],[164,640]],
  anya_si_nightmareboss: [[195,105],[211,105],[227,105],[242,105],[180,128],[242,128],[258,128],[227,151],[242,151],[258,151],[195,174],[211,174],[227,174],[242,174],[258,174],[164,198],[180,198],[195,198],[211,198],[227,198],[242,198],[164,221],[180,221],[648,244],[664,244],[680,244],[695,244],[711,244],[617,267],[633,267],[648,267],[664,267],[680,267],[695,267],[711,267],[727,267],[742,267],[758,267],[773,267],[789,267],[805,267],[852,267],[633,291],[648,291],[664,291],[680,291],[695,291],[711,291],[727,291],[742,291],[758,291],[773,291],[789,291],[805,291],[820,291],[836,291],[852,291],[133,314],[633,314],[648,314],[664,314],[680,314],[695,314],[711,314],[727,314],[742,314],[758,314],[773,314],[789,314],[117,337],[648,337],[664,337],[680,337],[695,337],[711,337],[117,360],[648,360],[664,360],[680,360],[695,360],[711,360],[117,384],[664,384],[680,384],[695,384],[711,384],[117,407],[711,407],[117,500],[117,523]],
};
export const ENEMY_MISS = {
  man_lunaria: { dir:'resources/enemy/anim/man_lunaria_miss_v1_slim/', hit:8, noDmg:1 },   // 璐娜莉亞 M＝殺氣（2027-01-02 A.L.「接M」）：狂風從第 5 格起，第 8 格全滿＝清玩家破防值（程式待接，見 TO_CODE）；第 42～46 格倒放開頭回 I
  man_misha_onewing: { dir:'resources/enemy/anim/misha_onewing_atk_v1_slim/', hit:10, windupSe:'se_flame', fx:[{ frame:4, se:'se_clothes', vol:0.7 }, { frame:9, se:'se_sword_swing' }, { frame:10, type:'shake', level:'heavy', se:'se_flesh', vol:0.8 }, { frame:10, se:'se_flame' }, { frame:18, se:'se_land', vol:0.5 }] },   // 單翼米夏 M：衝到鏡頭前紫光橫斬（12-30 A.L. 剪 misha_onewing_rush_hw_v1_cut，27 拍；原本是 A，改成「A 吸血，另外兩個 DM 輪播」＝卡上 admCycle:['delay','miss']）；音效暫配
  anya_si_rampage: { dir:'resources/enemy/anim/anya_rampage_miss_v1/', hit:20, windupSe:'se_flame', fx:[{ frame:20, type:'shake', level:'heavy' }, { frame:26, type:'shake', level:'heavy' }, { frame:26, se:'se_flame' }, { frame:32, type:'shake', level:'heavy' }, { frame:32, se:'se_flame' }] },   // 暴走安雅 M（12-29 A.L. 剪 anya_rampage_wing_hw_v1_cut，67 格）：抱頭、炎翼連打鏡頭三下；第 20 格打到
  man_nemo14: { dir:'resources/enemy/anim/man_nemo14_miss_v1_slim/', hit:4, fx:[{ frame:4, type:'muzzle', gun:'player', at:[0.547,0.566], k:2.2 }, { frame:4, type:'muzzle', gun:'player', at:[0.791,0.296], k:1.9 }, { frame:4, se:'em_shot' }, { frame:6, se:'em_shot' }] },   // 14 歲尼莫 M＝右閃開槍（12-22 A.L. 剪 n14_M3_opt_cut，21 格）：空中 4 開火 → 落地 → 起身回待機
  man_nemo_heavy: { dir:'resources/enemy/anim/man_nemo_heavy_sg_v1/', hit:18, fx:[{ frame:1, se:'se_clothes' }, { frame:4, se:'se_chain_heavy', vol:0.7 }, { frame:18, type:'muzzle', gun:'player', at:[0.372,0.348], k:2.2 }, { frame:18, type:'muzzle', gun:'player', at:[0.513,0.348], k:2.2 }, { frame:18, type:'gunBlast', ats:[[0.372,0.348],[0.513,0.348]], imgs:['resources/enemy/fx/nemo_gunfire_2.webp','resources/enemy/fx/nemo_gunfire_9.webp'], wipe:true }, { frame:18, se:'se_shotgun_blast' }] },   // 重裝尼莫 M（12-25 A.L.「踏步散彈會一次清盤 加入特效槍火爆出覆蓋整個演出窗」：第 18 格 gunBlast 清盤）＝轉身突刺散彈：往左踏、單腳轉身甩槍棺藏槍、蓄勢、撲向鏡頭雙管散彈刺出齊射（12-25 A.L. 剪 nemo_heavy_hw_sg_ISAB_2_cut_3，21 格；轉身段本機加向左位移、刺出撲回原位）；第 18 格開火，火光用程式的
  man_nemo_dream: { dir:'resources/enemy/anim/man_nemo_dream_miss_v3_slim/', hit:7, fx:[{ frame:7, type:'muzzle', gun:'player', at:[0.525,0.616], k:2.2 }, { frame:7, type:'muzzle', gun:'player', at:[0.799,0.364], k:2 }, { frame:7, se:'em_shot' }, { frame:9, se:'em_shot' }] },   // 尼莫 M＝右閃開槍：跳到槍口對準那一格雙槍齊射；槍火＝玩家同一份（12-21 A.L.）
  man_misha: { dir:'resources/enemy/anim/man_misha_chop1h_v1/', hit:7, fx:[{ frame:2, se:'se_sword_swing', vol:0.8 }, { frame:6, se:'se_land', vol:0.4 }] },   // 米夏 M＝單手踏出劈落（海螺片，副理剪 20 拍，第 7 拍打到；A.L. 自己剪的 8 格版是 man_misha_delay_v1 hit:3）；不借 D 的刺擊
  mon_uglake_sewnwing_side: { dir:'resources/enemy/anim/mon_uglake_sewnwing_side_atk_v1/', hit:21, inPlace:true, cover:{ from:0 }, windupSe:'se_barkwasp_wing', windupMs:0, fx:[{ frame:21, se:'se_rootgnat_stab' }],   /* 起手昆蟲振翅、第 21 格尾針刺到＝刺擊音（12-14 A.L.，同掠飛者掛在片子上，ADM 一律響） */ flyBack:{ ms:1000, waitMs:300 } },   // 縫翅刃蟲 A＝邊轉身邊撲近→尾針螫→往下滑出畫面（12-11 Ray 剪 Kling 35 格，第 21 格尾針刺到最近＝打到；第 29 格起美術已烘進往下平移、末格空畫面 ⇒ 從畫面外飛回）；12-14 A.L.「縫翅刃蟲也接上 注意不要裁邊」：cover 蓋滿敵窗，片框邊不露；D／M 還沒做，三支先共用 A
  mon_uglake_sicklearm_side: { dir:'resources/enemy/anim/mon_uglake_sicklearm_side_atk_v1/', hit:16, inPlace:true, cover:{ from:0 }, windupSe:'se_dragon_flapgust', windupMs:0, fx:[{ frame:16, se:'se_slash' }],   /* 12-14 A.L.「不要振翅音 那是給蟲類用的」：起手改大翼拍風（se_dragon_flapgust）；振翅（起手）＋劈砍（打到那一格）都掛在片子上，ADM 一律同一套（12-14 A.L.） */ flyBack:{ ms:1000, waitMs:300 } },   // 鐮臂掠飛者 A＝飛近雙鐮劈下→快速飛遠（12-11 Ray 剪 Kling 32 格，第 16 格雙鐮交叉劈到最大＝打到；片尾已飛遠成空畫面 ⇒ 從畫面外飛回）；12-14 A.L.「掠飛者的 ADM 沒接上嗎」：D／M 還沒做，三支先共用 A
  mon_uglake_fireflyqueen_side: { dir:'resources/enemy/anim/mon_uglake_fireflyqueen_side_idle_v1_slim/', hit:10, inPlace:true },   // 螢光蟲后：A/D/M 還沒做，先播 I（第 10 格算打到）
  mon_uglake_barkwasp_side: { dir:'resources/enemy/anim/mon_uglake_barkwasp_side_idle_v1_slim/', hit:27, inPlace:true }   /* 12-13：D／M 放小蜂纏窗，打到＝小蜂趴上演出窗 */,   // 樹皮巢蜂：A/D/M 還沒做，先播 I（第 10 格算打到）
  mon_uglake_spider_front: { dir:'resources/enemy/anim/mon_uglake_spider_front_silk_atk_v1_slim/', hit:13, inPlace:true, fx:[{ frame:13, type:'silkShot', at:[0.518,0.415] }, { frame:14, type:'shroudBind', silk:true }] },   // 12-13 Ray：「噴絲程式 朝viewer扇型放射噴出 纏住數字盤 邏輯同裹屍布」：Ray 剪的噴絲 14 格＋回檔 6 格接成一支，第 13 格尾器伸出噴絲（像雷射持續噴）、第 14 格綑盤（同守墓者 shroudBind，絲皮、點 10 下才散）；左右爪／瘴氣做好前 A/D/M 先都播這支
  mon_uglake_saccrown_side: { dir:'resources/enemy/anim/mon_uglake_saccrown_side_spit_v3/', hit:12, inPlace:true, cover:{ from:0 }, flyBack:{ ms:1100 }, windupSe:'se_saccrown_bubble1', windupMs:0, fx:[{ frame:2, se:'se_saccrown_bubble2' },{ frame:4, se:'se_saccrown_bubble3' },{ frame:6, se:'se_saccrown_bubble4' },{ frame:8, se:'se_saccrown_bubble1' },{ frame:10, se:'se_saccrown_bubble2' },{ frame:12, se:'se_saccrown_pop1', vol:0.45 },{ frame:13, se:'se_saccrown_pop2', vol:0.4 },{ frame:15, se:'se_saccrown_pop3', vol:0.35 },{ frame:17, se:'se_saccrown_pop4', vol:0.3 }] },   /* 12-14 A.L.「噴血球更像是迎面噴來」「分兩段 撞上用小聲脹破音組連播」：起手噴射 spray、第 12 格撞上起小聲點爆連播 */   // 12-13 Ray「前噴時上下緣注意全屏」⇒ 第 0 格起就蓋滿（原本 0~1 格片框上下緣露在敵窗內 14／10px）   // 12-13 Ray「感覺沒接上 更像是放了兩段」⇒ 噴血剪到原片第 77 格就接 vanish（其首格＝原片第 80 格），共 40 格   // 12-13 Ray「uglake_saccrown_wan_vanish_v3_f_cut接上 然後蟲再從畫面外飛入」：轉頭噴血 24 格＋血球蓋滿散掉 24 格（蟲已不見）→ 程式從畫面外飛回   // 囊冠飛魘噴卵（Ray 剪 Kling 24 格，第 12 格卵噴滿畫面）；12-13 Ray「A跟D都是噴幼蟲」⇒ A／D／M 暫用同一支，幼體由卡上 larvae 在第 20 格放出；12-13 Ray「轉頭噴血怎麼還是沒有全屏」⇒ 第 2 格轉頭起放大蓋滿敵窗（cover，同吸根蚊）
  mon_gravekeeper_crypt_wide: { dir:'resources/enemy/anim/mon_gravekeeper_crypt_wide_miss_v1/', hit:23, noDmg:1, stepSe:{ se:['se_crypt_ghostshriek_1','se_crypt_ghostshriek_3'], at:[5] }, fx:[13,15,17,19,21,23].map(frame=>({ frame, type:'bloodHand' })) },   /* 12-07 Ray「gk_crypt_ghost_kling40_v1_cut 這個給m 用特效把龍本體變成石質」（整段石質、淡入淡出，純視覺：stone_m_crypt.py 烘進片裡）；「鬼魂撲擊沒有傷害 按F有多段判定 每一個判定留下大小不一的血手印 遮擋畫面點不了反擊」⇒ 鬼撲到鏡頭那幾格（13/15/17/19/21/23）各拍一張血手印；清盤或被下一個攻擊打中才清（快速依序淡出） */
  mon_gravekeeper_many: { dir:'resources/enemy/anim/mon_gravekeeper_many_beam_v1/', hit:26, stepSe:{ se:'se_dragon_beam', at:[1] } },   // 12-06 Ray「M的光束沒音效」⇒ 光束出來那一格（第 1 格）放 se_dragon_beam（同上棺光束音）；數不清 M：12-06 Ray「M也要接R」⇒ 改用光束＋R 那支 60 格（m_v1 只有光束 47 格，已不接）；原註：（12-06 Ray「gk_many_beam_hailuo_h3_cut 這是M」）：光束上掃 47 格（不含 R，停在噴射姿勢、接回待機）；第 26 格打到
  mon_gravekeeper_seal_wide: { dir:'resources/enemy/anim/mon_gravekeeper_seal_wide_r_v1/', hit:12, windupSe:'se_gk_coffin_restore' },   /* 12-05 Ray「m就放R 效果是回血」「10%」：點錯＝只放 R 段（atk_v3 第 36~60 格，石棺歸位），第 12 格（棺歸位）結算＋敵回血（卡上 missHeal）；播放中連點錯累加不重播；不蓋敵窗棺 */
  mon_dragon_v1_ascendant_wide: { dir:'resources/enemy/anim/mon_dragon_v1_ascendant_wide_atk_v1_slim/', hit:24, fx:[{ frame:14, type:'enemyShake', ms:300, amp:0.006 }, { frame:21, type:'enemyShake', ms:600, amp:0.02 }, { frame:24, type:'holyburst', growMs:900, fadeMs:300 }, { frame:24, type:'boardBlank', delayMs:1200, ms:3000 }] },   /* 12-03 Ray：「m的光遮太久了」放光 2.9 秒→1.2 秒（綻放 900＋淡出 300）；「數字恢復要在光退去以後 淡入恢復」＝光退完（1.2 秒）才開始、3 秒內逐個淡入 */   // 王座徘徊者空戰覺醒態 M＝放光（12-03 Ray：「放光是m」「放光攻擊加入效果 數字面板數字全消失 然後在三秒內逐個隨機恢復」）：Ray 剪的 cut_2（收翅＋外06~16 展翅，25 格）；第 14 格起敵人輕震、第 21 格起強震；最後一格從頭部放光＋數字盤全消失、3 秒內逐個隨機恢復
  mon_dragon_v1_flight_side: { dir:'resources/enemy/anim/mon_dragon_v1_flight_side_miss_v1_slim/', exitDive:{ scale:2.4, ramMs:250, gapMs:300, backMs:1100, fx:'blunt', crash:true, sweepImgs:['enemy_bl_dragon_front_top1','enemy_bl_dragon_front_top2'], sweepSe:'se_enemy_roardeer', sweepMs:500, swapMs:60, sweepSize:2.6 } },   /* 12-03 Ray：衝撞改成俯視圖兩張輪播、隨機角度劃過（劃到一半＝打到）；「top down放大2倍」sweepSize 1.3→2.6 */   // 王座徘徊者空戰一般態 M（12-03，Ray：「一般態的M用dragon_air_front_dive_A_AB_cut 播放同時放大並往左下角位移出畫面 然後用畫面外的衝撞攻擊」）：16 格俯衝邊播邊放大滑出左下；播完 250ms 畫面外撞上來（重震＋鈍擊，打到＝這一刻），再從右側飛回待機。box 對齊遊戲裡的待機（比定稿小 0.79）
  mon_dragon_v1_unsealed_wide: { dir:'resources/enemy/anim/mon_dragon_v1_unsealed_wide_miss_v1_slim/', hit:22, windupSe:'se_dragon_flapgust', fx:[{ frame:8, type:'dustRush' }, { frame:8, type:'rubble' }, { frame:18, type:'dustRush' }, { frame:18, type:'rubble' }, { frame:22, type:'dustRush', n:36, streaks:24 }, { frame:22, type:'rubble' }, { frame:22, type:'shake' }, { frame:22, type:'shatterHalf' }] },   // 王座徘徊者覺醒態 M＝振翅暴風（12-03，Ray：「M加入風暴與碎石朝viewer襲來 並隨機碎掉盤面上一半格子」）：三次拍翅各噴一把碎石＋一陣襲向鏡頭的煙塵（dustRush；12-03 Ray：「振翅應該要風暴特效 現在怎麼是霧」⇒ 拿掉 smokeBurst），第 22 格（最後一拍到底）打到＋震動＋隨機碎掉一半格子
  mon_dragon_v1_shackled: { dir:'resources/enemy/anim/mon_dragon_v1_shackled_miss_v3_slim/', hit:6, loopSeg:{ from:5, to:11, ms:2520 } },   /* -3164 Ray：「m的r從27格倒放回i」＝吼完接原片第 27 格倒放回第 0 格（抽半：27,25…1,0，15 格），第 12 格起；-3165 Ray：「吼叫不要放大敵人」→ 選 B＝每格縮掉一半的「變大量」（份量比的 1/4 次方，腳底對齊中立）＝miss_v3 */   /* -3163 Ray：「42~48格要loop到音效播完 不要移近」＝剪後第 5～11 格（原片 42～48）循環到吼完 */   // 王座徘徊者追擊型 M＝吼（12-02，Ray：「M不是咬 是吼」；片子是 dragon_chase_bite_A_AB_cut_2 12 格，第 6 格嘴張到最大衝到鏡頭前＝吼到；受擊＝卡上 hitFx.wrong 的 dragon_rush：模糊速度線＋清盤）
  mon_saint_temperance: { dir:'resources/enemy/anim/mon_saint_temperance_split_v1_slim/', hit:12 },   // 節制者 點錯＝分離出蠟化人形（ver -2980，Ray：「節制者的點錯是 SPAWN 怪」；第 12 格分離怪成形＝敵人卡 missSpawn 生怪、HP+100、先吃傷害）
mon_bellfounder: { dir:'resources/enemy/anim/mon_bellfounder_atk_v1_slim/', hit:7 },   // ver -2944 Ray 剪的 tomb3_bellfounder_A_AB_cut（8 格）＋ R 原片倒放留 1/3
mon_pallid_stag: { dir:'resources/enemy/anim/mon_pallid_stag_atk_v1_slim/', hit:4 },   // ver -2943 Ray 剪的 tomb3_pallid_stag_A_AB_cut（5 格）＋ R 原片倒放留 1/3
  mon_choir_organ: { dir:'resources/enemy/anim/mon_choir_organ_atk_v1_slim/', hit:6, near:1.45, nearIn:120, nearHold:220, nearOut:120, nearSteps:2, nearOrigin:'50% 98%' },   // ver -2943 Ray：「位移要貼地不要浮空」→ 以腳底為軸；-2942 Ray：「風琴攻擊要位移拉近」（同雙頭骷髏犬）；-2941 Ray 剪的 tomb3_choir_organ_A_AB_cut（7 格）＋ R 原片倒放留 1/3
  mon_sarcoph_crawler: { dir:'resources/enemy/anim/mon_sarcoph_crawler_atk_v1_slim/', hit:6 },   // ver -2939 Ray 剪的 tomb_sarcoph_crawler_A_AB_cut ＋ R 原片倒放抽 2/3（留 1/3）
  mon_kneeling_penitent: { dir:'resources/enemy/anim/mon_kneeling_penitent_atk_v1_slim/', hit:12 },   // ver -2939 Ray 剪的 tomb_kneeling_penitent_A_AB_cut ＋ R 原片倒放抽 2/3（留 1/3）
  mon_choir_pale: { dir:'resources/enemy/anim/mon_choir_pale_atk_v1_slim/', hit:19, fx:[{ frame:19, type:'choirChant', at:[0.5,0.2] }] },   // ver -2939 Ray 剪的 tomb_choir_pale_A_AB_cut ＋ R 原片倒放抽 2/3（留 1/3）
  mon_iron_maiden: { dir:'resources/enemy/anim/mon_iron_maiden_atk_v1_slim/', hit:8, fx:[{ frame:8, type:'bloodVeil' }] },   // ver -2939 Ray 剪的 tomb_iron_maiden_A_AB_cut ＋ R 原片倒放抽 2/3（留 1/3）
  mon_chain_hanged: { dir:'resources/enemy/anim/mon_chain_hanged_atk_v1_slim/', hit:19 },   // ver -2937 Ray 在 animechk 剪的 tomb2_chain_hanged_A_AB（20 格，沒按輸出、從剪格紀錄取）＋ R 全格倒放抽半
  mon_crypt_hound: { dir:'resources/enemy/anim/mon_crypt_hound_atk_v1_slim/', hit:23 },   // ver -2937 Ray 在 animechk 剪的 tomb3_crypt_hound_A_AB（24 格，同上）＋ R 全格倒放抽半
  mon_grave_censer: { dir:'resources/enemy/anim/mon_grave_censer_atk_v1_slim/', hit:4 },   // ver -2929 Ray 剪的 tomb3_grave_censer_A_AB_cut（5 格，從原片第 27 格起）＋ R 全格倒放抽半（10 格），打到＝AB 最後一格
  mon_reliquary_hand: { dir:'resources/enemy/anim/mon_reliquary_hand_atk_v1_slim/', hit:16 },   // ver -2926 Ray 剪的 tomb2_reliquary_hand_A_AB_cut（17 格）＋ R 全格倒放抽半（24 格），打到＝AB 最後一格
  /* 伊甸古墓（ver -2909，敵人線 3060）：Ray 剪的 A→B ＋ R（原片全格倒放、去頭尾、抽半＝v3，ver -2914 Ray：「R 用 v3 抽半版」），一支到底；ADM 先共用。twin_skull_hound 打到＝R 第一格（Ray：「r 時第一格才出咬擊判定」） */
  mon_arch_warden: { dir:'resources/enemy/anim/mon_arch_warden_atk_v4_slim/', hit:5 },   // ver -2930 新 B（強透視、拱門內挖空）：Ray 剪的 tomb3_arch_warden_A_AB_cut（6 格）＋ R 全格倒放抽半（19 格）
  mon_candelabra_fiend: { dir:'resources/enemy/anim/mon_candelabra_fiend_atk_v3_slim/', hit:4 },
  mon_crypt_centipede: { dir:'resources/enemy/anim/mon_crypt_centipede_atk_v3_slim/', hit:9 },
  mon_shroud_widow: { dir:'resources/enemy/anim/mon_shroud_widow_atk_v3_slim/', hit:4, fx:[{ frame:4, type:'shroudShot', at:[[0.35,0.40],[0.72,0.33]] }, { frame:4, type:'shroudCover', at:[0.5,0.4] }] },   // ver -2922 Ray：「m 會附加纏布效果」＝射布＋纏布蓋數字盤
  mon_slab_creeper: { dir:'resources/enemy/anim/mon_slab_creeper_atk_v3_slim/', hit:3, near:1.45, nearIn:120, nearHold:220, nearOut:120, nearSteps:2 },   // ver -2916 Ray：「匍伏者也要放大到 1.45 倍」（同雙頭骷髏犬）
  mon_tomb_bear: { dir:'resources/enemy/anim/mon_tomb_bear_atk_v3_slim/', hit:5 },
  mon_twin_skull_hound: { dir:'resources/enemy/anim/mon_twin_skull_hound_atk_v3_slim/', hit:6, near:1.45, nearIn:120, nearHold:220, nearOut:120, nearSteps:2 },   // ver -2913 Ray：「播 a 時稍微移近到 viewer 要快 少幀」「是位移少幀」→ 快速拉近、位移每段只跳 2 格
  mon_skull_cairn: { dir:'resources/enemy/anim/mon_skull_cairn_atk_v3_slim/', hit:5 },
  npc_guildhunter_neutral: { dir:'resources/enemy/anim/npc_guildhunter_neutral_atk_v1_slim/', hit:1, fx:[{ frame:1, type:'muzzle', at:[0.35,0.21] }] },   // 賞金獵人點錯＝同一支開槍（ADM 共用）
  saint_ug_giant: { dir:'resources/enemy/anim/saint_ug_giant_miss_v1_slim/', hit:5, near:1.2, nearIn:100, nearOut:120 },   // 地下聖徒 M＝上勾拳（ver -2845，14 格，打到 5）；受擊＝迎面衝擊模糊；揮拳往鏡頭逼近 1.2 倍，前 100ms 衝上、打到後 120ms 退回（-2846，Ray：「揮拳時要帶一點位移 往viewer逼近 但位移不要太多幀」）
  mon_beast_altar: { dir:'resources/enemy/anim/mon_beast_altar_roar_v2_slim/', hit:9, windupSe:'se_enemy_beast02', fx:[{ frame:9, type:'roar', at:[0.53,0.25], wipe:true }] },   // ver -2777：新立繪的仰頭咆哮（Wan，Ray 剪的 np_altar_roar_cut 31 格 24fps），延時與點錯共用
  mon_relic_reassembled: { dir:'resources/enemy/anim/mon_relic_reassembled_atk_v1_slim/', hit:12, hitFx:'reassembled_wave' },   // 心魘 DM（ver -2773）：三手張開放光（偏橘光波＋抽掉一個數字）
  /* 崩岩巨像 M＝仰天咆哮（ver -2692，Ray 剪的 cut＋鎖雙腳：21 格 16fps）：第 12／14／17 格（原片 36／42／43）震畫面，第 12 格敵回血 10%＋盤面全清換下一盤、不傷敵（ver -2694，Ray：「咆效果是把盤面全清 但是不會對他造成傷害」）（Ray：「36 42 43 格播放時畫面震動 怪回血 10%」）；
     吼聲 se_enemy_dragonroar 取有聲的 0.1～3.5 秒、保持音高壓到第 9 格起到片尾（0.75 秒）（Ray：「時間壓縮到吼叫那幾格 pitch 保持低沉」「不要改原音效」）。R＝倒回（Ray：「咆的 r 用倒回」）：第 21 格起把第 16→0 格倒著接回中立（共 38 格），已烘進片裡。 */
  mon_canyon_colossus_dark: { dir:'resources/enemy/anim/mon_canyon_colossus_dark_miss_v1_slim/', hit:12,
    fx:[{ frame:12, type:'shake', heal:0.10, wipe:true, se:'se_brickcrush' }, { frame:14, type:'shake' }, { frame:17, type:'shake' }],
    windupSe:'se_enemy_dragonroar', windupMs:563, windupFit:{ from:0.1, to:3.5, dur:0.75 } },
  mon_canyon_pilgrimmass_dark: { dir:'resources/enemy/anim/mon_canyon_pilgrimmass_dark_miss_v2_slim/', hit:5 },   // 卡耶爾群戰（ver -2623）
  mon_canyon_stilt_neutral: { dir:'resources/enemy/anim/mon_canyon_stilt_neutral_miss_v1_slim/', hit:7, hitFx:'stilt_claw' },   // ver -2705：Ray 剪的 cut（18 格，原片 0,1,7,8,28,29,35,42,49,70…98），打到＝斜劈第 7 格（原 42）。ver -2704：換成 GPT 四宮格 1→2→3 ＋回中立 I 的橫框 Wan（99 格、未剪，先接上）；打到暫定斜劈中段第 55 格
  mon_bear_nightmare: { dir:'resources/enemy/anim/mon_bear_nightmare_miss_v1_slim/', hit:37 },   // 熊骸（夢魘）點錯＝爪擊（ver -2620，KF 第二輪，62 格）
  mon_np_anyawings: { dir:'resources/enemy/anim/mon_np_anyawings_flap_v1_slim/', hit:48, windupSe:'se_flame', fx:[{ frame:48, type:'rubble', se:'se_rockimpact' }] },   // M＝大力振翅（81 格），下拍到底噴瓦礫（ver -2525）
  man_nemo_saint: { dir:'resources/enemy/anim/man_nemo_saint_reload_v1_slim/', hit:28, fx:[{ frame:0, se:'se_clothes' }, { frame:3, type:'magSpin', from:[[0.40,0.29],[0.66,0.27]], ats:[[0.30,0.01],[0.74,0.0]], to:[[0.12,0.48],[0.90,0.48]], size:0.25, thin:0.65, ms:1042, upMs:300, hangMs:400, stepMs:35, dropMs:60, imgs:['resources/enemy/fx/nemo_mag_spinb_0.webp','resources/enemy/fx/nemo_mag_spinb_1.webp','resources/enemy/fx/nemo_mag_spinb_2.webp','resources/enemy/fx/nemo_mag_spinb_3.webp'] }, { frame:28, type:'reloadSnap' }, { frame:28, type:'burstImg', img:'resources/enemy/fx/nemo_reload_spark.webp', at:[[0.10,0.52],[0.91,0.52]], flip:[1,0], size:0.30, pivot:[0.411,0.493], aspect:1.299, ms:240 }, { frame:28, se:'se_weapon_reload' }] },   // 聖徒尼莫 M＝換彈（12-27 A.L.「換彈改成 M」：原本是 D，D 改成甩鍊；M 不清盤、不清 BR，同 reloadSnap 的 miss 分支）。原註：D＝換彈（12-26 A.L.）：交叉 rlcross 5 ＋ 定格 rlhold 10×2 ＋ 甩回 rlsnap 10＝35 格，腳底逐格錨到待機第 0 格；第 3 格起程式畫兩顆高速旋轉的彈匣（GPT 四格），第 28 格（smear）甩進手裡＝上彈：兩把槍各爆一團動漫星爆火花（GPT 九宮格 9 號，左邊那顆水平鏡像）＋清盤＋破防值歸零（12-26 A.L.「手甩下裝彈的瞬間加火花特效」）
};
export const ENEMY_DELAY = {
  anya_si_rampage: { dir:'resources/enemy/anim/anya_rampage_D_v2/', hit:18, windupSe:'se_flame', fx:[{ frame:14, type:'groundBurst', canvas:[1536,1024], foot:[641,985], size:1.25, storm:{ ms:850 } }, { frame:14, type:'shake', level:'heavy' }, { frame:14, se:'se_rockimpact' }, { frame:14, se:'se_enemy_holyburst' }, { frame:18, se:'se_crash_rocks' }, { frame:19, type:'shake', level:'heavy' }] },   // 暴走安雅 D（12-29 A.L. 剪 anya_rampage_D_R_v1_cut_2，55 格含 R）：振翅張翼狂燃，第 14 格半球圓頂從腳下一口氣炸到窗外、碎石沿球面往上捲（modules/groundburst.js），第 18 格打到；A.L.「爆發再多一個loop」：張滿狂燃那段動畫多一圈（第 15～32 格重複，地面爆炸只有一次），收翼回待機（tools/anim/deliver_anya_D.py）
  man_nemo_saint: { dir:'resources/enemy/anim/man_nemo_saint_chain_v5_slim/', hit:38, fx:[{ frame:0, se:'se_clothes' }, { frame:6, type:'dust', rate:3 }, { frame:7, se:'se_chain_heavy' }, { frame:32, se:'se_chain_heavy' }, { frame:35, se:'se_gk_coffin_fly' }, { frame:35, type:'coffinSweep', img:'resources/enemy/fx/nemo_coffin_sweep.webp', deg:-34, ms:380, size:6 }, { frame:38, se:'se_crush_deepmetal' }, { frame:38, type:'shake', level:'heavy' }] },   // 聖徒尼莫 D＝甩鍊（12-28 chain_v5 39 格）：0～6 收槍到腰後蹲下（A.L.「收槍蹲下也接上」，nemo_saint_holster_v2_cut 全 7 格）→ 7 抓鍊 → 8～16 拉起鐵鍊 → 17～30 撲到近景甩鍊 → 32 起拉遠甩出（A.L. 剪 nemo_chain_kling_v1_cut）；鐵鍊片子自己就斜跨全景，不用 chainLines。第 35 格槍棺沿鐵鍊角度掃過、第 38 格打到（se_crush_deepmetal，A.L.「棺擊中的音效選個合適的接上」）；棺 6 倍大、380ms，第 76～250ms 把人整個遮住，片尾換回待機藏在裡面，不做 R
  man_nemo_heavy: { dir:'resources/enemy/anim/man_nemo_heavy_rifle_v3/', hit:18, fx:[{ frame:3, se:'se_clothes' }, { frame:11, se:'se_land', vol:0.5 }, { frame:18, type:'muzzle', gun:'player', at:[0.785,0.443], k:1.7 }, { frame:18, se:'em_shot' }] },   // 重裝尼莫 D（12-25 起 M 有自己的散彈突刺 sg_v1；12-25 v3＝Wan 的 R 斷槍作廢，改用 D 倒放：A.L. 剪 man_nemo_heavy_DR_reverse_v1_cut（第 25 格→第 8~0 格），接在原 26 格後、去掉重複的第 25 格，26+9＝35 格）＝側閃腰射：右腳小步踏前側身、左手單手步槍腰射一發（12-23 A.L. 剪 nemo_heavy_rifle_hw2_cut，26 格），第 18 格開火；火光用程式的
  man_nemo14: { dir:'resources/enemy/anim/man_nemo14_delay_v2_slim/', hit:4, fx:[{ frame:4, type:'muzzle', gun:'player', at:[0.093,0.327], k:1.9 }, { frame:4, type:'muzzle', gun:'player', at:[0.428,0.233], k:1.9 }, { frame:4, se:'em_shot' }, { frame:6, se:'em_shot' }] },   // 14 歲尼莫 D＝左閃開槍（12-22 A.L. 剪 n14_D3_opt_cut，19 格）：空中 4 開火 → 6 落地 → 起身回待機
  man_nemo_dream: { dir:'resources/enemy/anim/man_nemo_dream_delay_v1_slim/', hit:9, fx:[{ frame:9, type:'muzzle', gun:'player', at:[0.418,0.183], k:1.9 }, { frame:9, type:'muzzle', gun:'player', at:[0.115,0.328], k:1.9 }, { frame:9, se:'em_shot' }, { frame:11, se:'em_shot' }] },   // 尼莫 D＝左閃開槍：同上
  man_misha_onewing: { dir:'resources/enemy/anim/misha_onewing_delay_v1_slim/', hit:20, windupSe:'se_flame', fx:[{ frame:3, se:'se_enemy_breathfire', vol:0.7 }, { frame:5, se:'se_clothes', vol:0.7 }, { frame:16, type:'riseSlash', line:[0.80,-0.12,0.05,1.45], ms:167, hold:40, fade:240, tint:{ halo:'150,20,255', thorn:'rgba(214,110,255,.95)', core:'#f6e6ff', fill:'#c77dff' } }, { frame:16, se:'se_sword_swing' }, { frame:20, type:'shake', level:'heavy', se:'se_flesh', vol:0.8 }, { frame:20, se:'se_flame' }] },   // 單翼米夏 D（12-30 A.L. 剪 misha_onewing_spin_hw_v1_cut，24 拍）：炎翼炸開→旋身→舉刀，一點往七點的紫色劍光由程式畫（riseSlash 改色，12-30 A.L.「紫燄太刀不夠利落 用劍光改色」；第 16～20 拍掃過、蓋住剪掉的那一段），第 20 拍劈完；音效暫配
  man_misha_ni_body: { dir:'resources/enemy/anim/man_misha_ni_dash_v1/', hit:5, preMul:1.7, blinkOut:{ ms:70, gapMs:110, slashMs:210, hold:120, fade:300, se:'se_clothes', slashSe:'se_sword_swing' }, fx:[{ frame:1, se:'se_sword_flash' }] },   // 夢魘米夏 D（M 借用）＝左閃（12-18 A.L. 剪 misha_ni_dashL_cut 6 格）：片尾瞬閃消失 → 刃光左掃到右跟 A 同一支，填白那一刻打到）→ 人在白光底下回站位，全由程式（enemy.js blinkOut）
  man_misha: { dir:'resources/enemy/anim/man_misha_stab_v2/', hit:18, invuln:1, wipe:1, fx:[{ frame:2, se:'se_sword_flash' }, { frame:6, se:'se_sword_flash' }, { frame:10, se:'se_sword_flash' }, { frame:13, se:'se_sword_flash' }, { frame:16, se:'se_slash' }, { frame:18, type:'shake', level:'heavy', se:'se_flesh' }, { frame:19, se:'se_clothes', vol:0.5 }, { frame:28, se:'se_land', vol:0.5 }] },   // 米夏 D＝左右閃逼近→刺向鏡頭（逐格放大）→後跳歸位，第 18 格刺中；血由 hitFx 的 misha_stab 噴。12-17 A.L.「D 開始播放後米夏不受傷害 刺下瞬間數字全清 不給米夏傷害」：invuln＝D 播放期間敵人不吃傷害、wipe＝打到那一格碎掉整盤換下一盤
  mon_uglake_sewnwing_side: { dir:'resources/enemy/anim/mon_uglake_sewnwing_side_atk_v1/', hit:21, inPlace:true, cover:{ from:0 }, windupSe:'se_barkwasp_wing', windupMs:0, fx:[{ frame:21, se:'se_rootgnat_stab' }],   /* 起手昆蟲振翅、第 21 格尾針刺到＝刺擊音（12-14 A.L.，同掠飛者掛在片子上，ADM 一律響） */ flyBack:{ ms:1000, waitMs:300 } },   // 縫翅刃蟲 A＝邊轉身邊撲近→尾針螫→往下滑出畫面（12-11 Ray 剪 Kling 35 格，第 21 格尾針刺到最近＝打到；第 29 格起美術已烘進往下平移、末格空畫面 ⇒ 從畫面外飛回）；12-14 A.L.「縫翅刃蟲也接上 注意不要裁邊」：cover 蓋滿敵窗，片框邊不露；D／M 還沒做，三支先共用 A
  mon_uglake_sicklearm_side: { dir:'resources/enemy/anim/mon_uglake_sicklearm_side_atk_v1/', hit:16, inPlace:true, cover:{ from:0 }, windupSe:'se_dragon_flapgust', windupMs:0, fx:[{ frame:16, se:'se_slash' }],   /* 12-14 A.L.「不要振翅音 那是給蟲類用的」：起手改大翼拍風（se_dragon_flapgust）；振翅（起手）＋劈砍（打到那一格）都掛在片子上，ADM 一律同一套（12-14 A.L.） */ flyBack:{ ms:1000, waitMs:300 } },   // 鐮臂掠飛者 A＝飛近雙鐮劈下→快速飛遠（12-11 Ray 剪 Kling 32 格，第 16 格雙鐮交叉劈到最大＝打到；片尾已飛遠成空畫面 ⇒ 從畫面外飛回）；12-14 A.L.「掠飛者的 ADM 沒接上嗎」：D／M 還沒做，三支先共用 A
  mon_uglake_fireflyqueen_side: { dir:'resources/enemy/anim/mon_uglake_fireflyqueen_side_summon_v1/', hit:20, inPlace:true },   // 12-13 Ray「女王發動光點攻擊要展翅震動張開手腳鳴叫再歸位」「uglake_fireflyqueen_wan_summon_v1_f_cut 接上」：D＝展翅鳴叫片（Ray 剪 24 格），第 10 格起放光點、第 20 格打到
  mon_uglake_barkwasp_side: { dir:'resources/enemy/anim/mon_uglake_barkwasp_side_idle_v1_slim/', hit:27, inPlace:true }   /* 12-13：D／M 放小蜂纏窗，打到＝小蜂趴上演出窗 */,   // 樹皮巢蜂：A/D/M 還沒做，先播 I（第 10 格算打到）
  mon_uglake_spider_front: {   /* 12-18 A.L.「spider ad對調」：D＝噴毒氣（原 A） */ dir:'resources/enemy/anim/mon_uglake_spider_front_mouth_v1_slim/', hit:3, inPlace:true, fx:[{ frame:1, type:'gasSpray', at:[0.50,0.47] }] },   // A＝毒氣（12-14 Ray：「uglake_spider_mouth_cut 噴毒氣用這個 A」「毒氣用程式」；張嘴向下噴大量毒氣遮演出窗、點不到反擊 —— 攻擊圈縮完（A 落下）才噴毒起霧（enemy.gasLand），霧在的期間新出的圈點不到，清盤吼散）
  mon_uglake_saccrown_side: { dir:'resources/enemy/anim/mon_uglake_saccrown_side_spit_v3/', hit:12, inPlace:true, cover:{ from:0 }, flyBack:{ ms:1100 }, windupSe:'se_saccrown_bubble1', windupMs:0, fx:[{ frame:2, se:'se_saccrown_bubble2' },{ frame:4, se:'se_saccrown_bubble3' },{ frame:6, se:'se_saccrown_bubble4' },{ frame:8, se:'se_saccrown_bubble1' },{ frame:10, se:'se_saccrown_bubble2' },{ frame:12, se:'se_saccrown_pop1', vol:0.45 },{ frame:13, se:'se_saccrown_pop2', vol:0.4 },{ frame:15, se:'se_saccrown_pop3', vol:0.35 },{ frame:17, se:'se_saccrown_pop4', vol:0.3 }] },   /* 12-14 A.L.「噴血球更像是迎面噴來」「分兩段 撞上用小聲脹破音組連播」：起手噴射 spray、第 12 格撞上起小聲點爆連播 */   // 12-13 Ray「前噴時上下緣注意全屏」⇒ 第 0 格起就蓋滿（原本 0~1 格片框上下緣露在敵窗內 14／10px）   // 12-13 Ray「感覺沒接上 更像是放了兩段」⇒ 噴血剪到原片第 77 格就接 vanish（其首格＝原片第 80 格），共 40 格   // 12-13 Ray「uglake_saccrown_wan_vanish_v3_f_cut接上 然後蟲再從畫面外飛入」：轉頭噴血 24 格＋血球蓋滿散掉 24 格（蟲已不見）→ 程式從畫面外飛回   // 12-13 Ray 改戰法「ADM都是轉頭噴血」   // 12-13 Ray「噴卵是用i往畫面左方噴出去 然後幼體從左方飄入」：A／D 播 I（第 10 格算打到），卵＝程式從嘴往左噴（卡上 larvae.spray），幼體從左邊飄進來   // 囊冠飛魘噴卵（Ray 剪 Kling 24 格，第 12 格卵噴滿畫面）；12-13 Ray「A跟D都是噴幼蟲」⇒ A／D／M 暫用同一支，幼體由卡上 larvae 在第 20 格放出；12-13 Ray「轉頭噴血怎麼還是沒有全屏」⇒ 第 2 格轉頭起放大蓋滿敵窗（cover，同吸根蚊）
  mon_gravekeeper_crypt_wide: { dir:'resources/enemy/anim/mon_gravekeeper_crypt_wide_delay_v1/', hit:21, stepSe:{ se:['se_crypt_shroudheavy_1','se_crypt_shroudheavy_2','se_crypt_shroudheavy_3','se_crypt_shroudheavy_4'], at:[7,18] }, fx:[{frame:10,type:'groundDust',n:8,ms:900,size:0.8,rise:0.6},{frame:22,type:'groundDust',n:10,ms:1000,size:0.8,rise:0.6},{frame:21,type:'shroudBind',taps:5,se:['se_crypt_shroudbind_1','se_crypt_shroudbind_2','se_crypt_shroudbind_3','se_crypt_shroudbind_4']}] },   /* 守墓者墓穴突襲型 D＝翅膀射出裹屍布（12-07 Ray 剪的 gk_crypt_shroud_fire_loopR_v1_cut 54 格：射出兩輪＋Kling 前跳滑步 R）。「擊中特效跟裹屍寡婦一樣 但是是好幾條把數字盤全覆蓋 要點10下才散開 子彈打在布上要有相應特效」⇒（12-07 Ray「不要跑射出特效 射出已經用動畫做了」）第 8～18 格噴布、20～28 格後撤，地上揚起少量煙塵（12-07 Ray 先要刮地火花、後改「火花拿掉改煙塵吧 不用太多」）；第 21 格打到＋綑盤（shroudBind：10 條布交叉綁滿、吃點擊、每點一下彈孔＋布屑，10 下散開） */
  /* 守墓者・聖印失效 D（12-06 Ray：「向上噴棺不好畫 讓海螺給他振翅往上衝出畫面」「gk_seal_Dfly_hailuo_v1_cut 交件 48格開始揚塵」）：
     海螺 124 格 Ray 剪 27 格；第 13 格（原片第 48 格）起揚塵；第 20 格龍已出畫面＝打到（敵窗石棺從上方砸下）。 */
  mon_gravekeeper_many: { dir:'resources/enemy/anim/mon_gravekeeper_many_claw_v1/', hit:14, stepSe:{ se:'se_rockimpact', at:[14] }, fx:[{frame:14,type:'shake',level:'heavy'},{frame:14,type:'groundDust',n:18,ms:650,size:0.5,rise:0.4,spread:0.6},{frame:16,type:'groundDust',n:10,ms:550,size:0.45,rise:0.3,spread:0.5}] },   // 數不清 D（12-06 Ray「上棺下棺都用這個」）：同 A 那支舉爪擊地；D＝上棺（卡上 coffinVeil.on）
  mon_gravekeeper_seal_wide: { dir:'resources/enemy/anim/mon_gravekeeper_seal_wide_delay_v1/', hit:14, windupSe:'se_dragon_flapaway', fx:[{frame:13,type:'groundDust',n:26,ms:1500},{frame:16,type:'groundDust',n:18,ms:1400},{frame:19,type:'groundDust',n:12,ms:1300}] },   /* 12-06 Ray「飛上去以後1秒才掉棺」hit 20→14（棺 0.58s 起掉、龍飛出那一刻落地）；「飛要有振翅音」windupSe 借王座徘徊者的振翅飛走 */
  mon_dragon_v1_flight_side: { dir:'resources/enemy/anim/mon_dragon_v1_flight_side_delay_v1_slim/', pinBottom:true, approachMs:600, zoomInMs:300, windupSe:'se_dragon_flapgust', hit:28, fx:[{ frame:28, type:'shake', level:'heavy' }, { frame:28, type:'shipCrash' }], flyBack:{ ms:1100 } },   // 王座徘徊者空戰一般態 D（12-03，Ray：「一般態的D用轉身近距劃過viewer眼前 kling出」）：Ray 剪的 dragon_air_front_swoop_kling40_v1_cut（45 格，從原片第 28 格起）；第 28 格＝最貼近鏡頭（佔畫面 99%）＝打到＋震動；片尾龍已飛出畫面 ⇒ 從右側飛回待機。位置以 Kling 第 0 格（定稿 A）對齊遊戲裡的待機
  mon_dragon_v1_shackled: { dir:'resources/enemy/anim/mon_dragon_v1_shackled_delay_v1_slim/', hit:3, windupSe:'se_dragon_tailswipe' },
  mon_dragon_v1_unsealed_wide: { dir:'resources/enemy/anim/mon_dragon_v1_unsealed_wide_delay_v1_slim/', hit:8, fx:[{ frame:8, type:'shake', wipe:true }, { frame:8, type:'dust', n:3 }] },   // 王座徘徊者覺醒態 D＝強透視下砸爪擊（12-03，Ray：「搭配震動與煙塵 還有格子全清」）：第 8 格砸到底＝打到＋震動＋煙塵＋震掉整盤   // 王座徘徊者追擊型 D＝甩尾（12-02 ver -3168，Ray：「dragon_chase_kling40_tail_cut D接上」）：Kling 4.0 首尾 A，Ray 剪 21 格；第 3 格尾巴橫掃滿畫面＝打到；首尾都是 A，不另做 R
mon_bellfounder: { dir:'resources/enemy/anim/mon_bellfounder_atk_v1_slim/', hit:7 },   // ver -2944 Ray 剪的 tomb3_bellfounder_A_AB_cut（8 格）＋ R 原片倒放留 1/3
mon_pallid_stag: { dir:'resources/enemy/anim/mon_pallid_stag_atk_v1_slim/', hit:4 },   // ver -2943 Ray 剪的 tomb3_pallid_stag_A_AB_cut（5 格）＋ R 原片倒放留 1/3
  mon_choir_organ: { dir:'resources/enemy/anim/mon_choir_organ_atk_v1_slim/', hit:6, near:1.45, nearIn:120, nearHold:220, nearOut:120, nearSteps:2, nearOrigin:'50% 98%' },   // ver -2943 Ray：「位移要貼地不要浮空」→ 以腳底為軸；-2942 Ray：「風琴攻擊要位移拉近」（同雙頭骷髏犬）；-2941 Ray 剪的 tomb3_choir_organ_A_AB_cut（7 格）＋ R 原片倒放留 1/3
  mon_sarcoph_crawler: { dir:'resources/enemy/anim/mon_sarcoph_crawler_atk_v1_slim/', hit:6 },   // ver -2939 Ray 剪的 tomb_sarcoph_crawler_A_AB_cut ＋ R 原片倒放抽 2/3（留 1/3）
  mon_kneeling_penitent: { dir:'resources/enemy/anim/mon_kneeling_penitent_atk_v1_slim/', hit:12 },   // ver -2939 Ray 剪的 tomb_kneeling_penitent_A_AB_cut ＋ R 原片倒放抽 2/3（留 1/3）
  mon_choir_pale: { dir:'resources/enemy/anim/mon_choir_pale_atk_v1_slim/', hit:19, fx:[{ frame:19, type:'choirChant', at:[0.5,0.2] }] },   // ver -2939 Ray 剪的 tomb_choir_pale_A_AB_cut ＋ R 原片倒放抽 2/3（留 1/3）
  mon_iron_maiden: { dir:'resources/enemy/anim/mon_iron_maiden_atk_v1_slim/', hit:8, fx:[{ frame:8, type:'bloodVeil' }] },   // ver -2939 Ray 剪的 tomb_iron_maiden_A_AB_cut ＋ R 原片倒放抽 2/3（留 1/3）
  mon_chain_hanged: { dir:'resources/enemy/anim/mon_chain_hanged_atk_v1_slim/', hit:19 },   // ver -2937 Ray 在 animechk 剪的 tomb2_chain_hanged_A_AB（20 格，沒按輸出、從剪格紀錄取）＋ R 全格倒放抽半
  mon_crypt_hound: { dir:'resources/enemy/anim/mon_crypt_hound_atk_v1_slim/', hit:23 },   // ver -2937 Ray 在 animechk 剪的 tomb3_crypt_hound_A_AB（24 格，同上）＋ R 全格倒放抽半
  mon_grave_censer: { dir:'resources/enemy/anim/mon_grave_censer_atk_v1_slim/', hit:4 },   // ver -2929 Ray 剪的 tomb3_grave_censer_A_AB_cut（5 格，從原片第 27 格起）＋ R 全格倒放抽半（10 格），打到＝AB 最後一格
  mon_reliquary_hand: { dir:'resources/enemy/anim/mon_reliquary_hand_atk_v1_slim/', hit:16 },   // ver -2926 Ray 剪的 tomb2_reliquary_hand_A_AB_cut（17 格）＋ R 全格倒放抽半（24 格），打到＝AB 最後一格
  /* 伊甸古墓（ver -2909，敵人線 3060）：Ray 剪的 A→B ＋ R（原片全格倒放、去頭尾、抽半＝v3，ver -2914 Ray：「R 用 v3 抽半版」），一支到底；ADM 先共用。twin_skull_hound 打到＝R 第一格（Ray：「r 時第一格才出咬擊判定」） */
  mon_arch_warden: { dir:'resources/enemy/anim/mon_arch_warden_atk_v4_slim/', hit:5 },   // ver -2930 新 B（強透視、拱門內挖空）：Ray 剪的 tomb3_arch_warden_A_AB_cut（6 格）＋ R 全格倒放抽半（19 格）
  mon_candelabra_fiend: { dir:'resources/enemy/anim/mon_candelabra_fiend_atk_v3_slim/', hit:4 },
  mon_crypt_centipede: { dir:'resources/enemy/anim/mon_crypt_centipede_atk_v3_slim/', hit:9 },
  mon_shroud_widow: { dir:'resources/enemy/anim/mon_shroud_widow_atk_v3_slim/', hit:4, fx:[{ frame:4, type:'shroudShot', at:[[0.35,0.40],[0.72,0.33]] }] },   // ver -2922 Ray：「da 是一般攻擊」＝同 A 射布
  mon_slab_creeper: { dir:'resources/enemy/anim/mon_slab_creeper_atk_v3_slim/', hit:3, near:1.45, nearIn:120, nearHold:220, nearOut:120, nearSteps:2 },   // ver -2916 Ray：「匍伏者也要放大到 1.45 倍」（同雙頭骷髏犬）
  mon_tomb_bear: { dir:'resources/enemy/anim/mon_tomb_bear_atk_v3_slim/', hit:5 },
  mon_twin_skull_hound: { dir:'resources/enemy/anim/mon_twin_skull_hound_atk_v3_slim/', hit:6, near:1.45, nearIn:120, nearHold:220, nearOut:120, nearSteps:2 },   // ver -2913 Ray：「播 a 時稍微移近到 viewer 要快 少幀」「是位移少幀」→ 快速拉近、位移每段只跳 2 格
  mon_skull_cairn: { dir:'resources/enemy/anim/mon_skull_cairn_atk_v3_slim/', hit:5 },
  npc_guildhunter_neutral: { dir:'resources/enemy/anim/npc_guildhunter_neutral_atk_v1_slim/', hit:1, fx:[{ frame:1, type:'muzzle', at:[0.35,0.21] }] },   // 賞金獵人延時＝同一支開槍（ADM 共用）
  saint_ug_giant: { dir:'resources/enemy/anim/saint_ug_giant_delay_v1_slim/', hit:4, near:1.2, nearIn:100, nearOut:120 },   // 地下聖徒 D＝直拳朝鏡頭（ver -2845，13 格，打到 4）；受擊＝迎面衝擊模糊；揮拳往鏡頭逼近 1.2 倍，前 100ms 衝上、打到後 120ms 退回（-2846，Ray：「揮拳時要帶一點位移 往viewer逼近 但位移不要太多幀」）
  sorana_si_guard: { dir:'resources/enemy/anim/sorana_guard_throw_v1_slim/', hit:2, fx:[{ frame:2, type:'knives', at:[0.78,0.36], n:3 }] },   // 索菈娜 DM＝擲飛刀（ver -2819，Ray 剪的 np_sorana_throw3_full_cut 12 格，第 5 格加一點揮動殘影；飛刀程式畫；ver -2822 Ray：「出刀點提早 在47格出刀」＝原始第 47 格＝交件第 2 格）
  mon_relic_candletower: { dir:'resources/enemy/anim/mon_relic_candletower_atk_v5_slim/', hit:9, hitFx:'candletower_claw', noMiss:true },   // 禍魘祭司 D＝同 A（ver -2801，Ray：「點錯扣秒就好 延時同A」）—— noMiss：點錯不借這一支
  mon_relic_reassembled: { dir:'resources/enemy/anim/mon_relic_reassembled_atk_v1_slim/', hit:12, hitFx:'reassembled_wave' },   // 心魘 DM（ver -2773）：三手張開放光（偏橘光波＋抽掉一個數字）
  mon_relic_candlepenitent: { dir:'resources/enemy/anim/mon_relic_candlepenitent_atk_v2_slim/', hit:13, noMiss:true },   // 罪之魔像 D＝同 A、點錯只扣秒（ver -2802，Ray：「罪之魔像的動畫時機跟這隻（禍魘祭司）一樣」；原 delay_v1 不用）
  /* 崩岩巨像 D＝正面出拳（ver -2700，Ray 剪的 cut：15 格 16fps，打到＝拳最大的第 5 格）：
     打到那一格從拳頭（畫面約 22%,30%）噴飛石朝鏡頭飛來＋石塊音 se_crash_rocks（Ray：「加入飛石朝 viewer 飛來特效 用石塊音效」）。 */
  mon_canyon_colossus_dark: { dir:'resources/enemy/anim/mon_canyon_colossus_dark_delay_v1_slim/', hit:5,
    fx:[{ frame:5, type:'rubble', at:[0.22,0.30], n:30, speed:1.8, se:'se_rockimpact' }] },   // ver -2701（Ray：「飛石快一點 石頭音用搥地的石頭音」）：1.8 倍速、音效換攻擊拳砸地那支
  mon_canyon_pilgrimmass_dark: { dir:'resources/enemy/anim/mon_canyon_pilgrimmass_dark_miss_v2_slim/', hit:5 },   // 朝聖者團塊＝D 的本職（ver -2655，Ray：「D 一定出聲波」；聲波本身在卡上 hitFx.delay:'sonic'）
  mon_canyon_bonecrab_dark: { dir:'resources/enemy/anim/mon_canyon_bonecrab_dark_delay_v1_slim/', hit:4 },   // 卡耶爾群戰（ver -2623）；ver -2736：換成橫框 Wan（主體 52%，不出框）＋Ray 剪的 canyon_crab_wide2_cut（21 格），身體不縮、張鉗那幾格往鏡頭推 1.25；打到＝張最開的第 4 格
  mon_canyon_ironpenitent_neutral: { dir:'resources/enemy/anim/mon_canyon_ironpenitent_neutral_delay_v2_slim/', hit:17, hitFx:'iron_smash', windupSe:'se_chain_heavy', retractSe:'se_chain_heavy', retractAt:21, fx:[{ frame:17, type:'shake' }, { frame:17, type:'dust', n:2 }] },   // ver -2953 效能副理：Ray 剪幀 98→41 格（334→140 MB）；Ray：「第 46 格要有畫面震動跟擊地煙」⇒ 打到＝原第 46 格＝第 17 格（停 ×2），震動＋擊地煙掛同一格（不論有沒有打到玩家都演）；收回音 原 53→第 21 格（原 59）   // ver -2723：換成 Ray 在 chk 逐格調好大小位置的 cut（iron_delay_orig_cut，98 格；打到＝原第 40 格＝第 38 格，收回音＝原第 56 格＝第 53 格）   // ver -2720（Ray：「關掉倒放」）：片子本身已含收回，拿掉 rev（群戰會整支再倒放一次＝砸兩次）；收回的鐵鏈聲改在第 51 格（retractAt）放   // ver -2680（Ray：「動作開始 se_chain_heavy／擊中 heavymetal／收回 se_chain_heavy」）   // rev＝播完倒放回中立（Ray 11-15「鐵衣 R＝倒放」；目前只有群戰讀）   // ver -2719：Ray 在對位頁逐格手調（resources/enemy/anim/_iron_delay_anchor.json），刪第 11、12、53～55 格（96 格），打到 40→38
  mon_np_anyawings: { dir:'resources/enemy/anim/mon_np_anyawings_burst_v1_slim/', hit:48, windupSe:'se_flame' },   // D＝爆炎（81 格；ver -2525 Ray 改：爆炎是 D，之後下一發攻擊 200%，見卡上 delayEmpowers）
  saint_tr_neutral2: { dir:'resources/enemy/anim/saint_tr_neutral2_atk_v1_slim/', hit:7 },   // 訓練用聖徒 新架勢 攻擊＝延時＝點錯（ver -2527，31 格，最後一格回到架勢）
  mon_saint_inspector: { dir:'resources/enemy/anim/mon_saint_inspector_delay_v1_slim/', hit:23 },   // 監查者 翅膀揮動（ver -2620，KF 第二輪，39 格）
  mon_shinierforest_deernightmare: { dir:'resources/enemy/anim/mon_shinierforest_deernightmare_atk_v1_slim/', hit:32 },   // 變異樹靈鹿主 延時＝攻擊同一支（ver -2620）
  mon_beast_altar: { dir:'resources/enemy/anim/mon_beast_altar_roar_v2_slim/', hit:9, windupSe:'se_enemy_beast02', fx:[{ frame:9, type:'roar', at:[0.53,0.25], wipe:true }] },   // ver -2777：新立繪的仰頭咆哮（Wan，Ray 剪的 np_altar_roar_cut 31 格 24fps），延時與點錯共用
  mon_shinierforest_snake_neutral: { dir:'resources/enemy/anim/mon_shinierforest_snake_atk_v1_slim/', hit:13 },   // E066 水蛇（攻擊＝延時同一支，29 格）
  mon_shinierforest_hog_neutral: { dir:'resources/enemy/anim/mon_shinierforest_hog_atk_v1_slim/', hit:13 },       // E067 山豬（攻擊＝延時同一支，29 格）
  mon_shinierforest_lynx_neutral: { dir:'resources/enemy/anim/mon_shinierforest_lynx_delay_v1_slim/', hit:9 },   // E065 山貓 橫向爪擊（32 格，第 9 格打到）
  mon_shinierforest_tiger_neutral: { dir:'resources/enemy/anim/mon_shinierforest_tiger_delay_v3_slim/', hit:9 },   // ver -2519 Ray：爪擊撲出＝他剪的 hswipeAB_cut（10 格）＋ tiger rule 的 hswipeBA   // E068 獨角虎 橫向爪擊（只有收回段，23 格：開頭就是爪掃到底 ⇒ 第 1 格打到）
  mon_natalia_neutral: { dir:'resources/enemy/anim/mon_natalia_delay_v1_slim/', hit:8, near:1.2 },   // -2476 Ray「DM（delay／miss）都用爪擊」：延時／點錯也演同一支撲擊
  mon_sea_coralman: { dir:'resources/enemy/anim/mon_sea_coralman_atk_v2_slim/', hit:13, noMiss:true },   // 魘魔 D＝同 A、點錯只扣秒（ver -2802，Ray：「魘魔也是」；原 delay_v1 不用）
  /* 夏爾三區重做（ver -2957，Ray 11-24 交件，同 ENEMY_ATK 那一段的作法） */
  mon_bear_husk: { dir:'resources/enemy/anim/mon_bear_husk_delay_v1_slim/', hit:7 },
  mon_bear_nightmare: { dir:'resources/enemy/anim/mon_bear_nightmare_delay_v1_slim/', hit:20, flame:{ from:12, to:24, at:[0.47,0.73], tone:'purple' } },   // 熊骸 黑炎（Ray 剪的 sh_bear_roar_A_AB_cut＋R 倒放留 1/3，33 格）：片子是無火咆哮，火由程式從嘴噴（第 12~24 格）   // 森林熊骸 前爪橫掃（26 格）
  mon_beast_organ: { dir:'resources/enemy/anim/mon_beast_organ_delay_v1_slim/', hit:19, fx:[{ frame:19, type:'smokeBurst', at:[0.5,0.3] }] },   // 裂肉獸 蓄力（38 格）：第 19 格程式爆煙遮住敵人區（ver -2976）
  mon_beast_reliquary: { dir:'resources/enemy/anim/mon_beast_reliquary_delay_v1_slim/', hit:7 },   // 聖骨獸 前爪橫掃（33 格）
  mon_saint_thug: { dir:'resources/enemy/anim/mon_saint_thug_delay_v1_slim/', hit:6 },   // 巨型聖徒 砸地（ver -2980 Ray 重剪 sh_thug_slam_A_AB_cut_2＋R 倒放留 1/3，22 格）
  mon_relic_bellreacher: { dir:'resources/enemy/anim/mon_relic_bellreacher_shake_v1_slim/', hit:6 },   // 鳴鐘者 劇烈震動（13 格）⚠ 程式待接：音波攻擊（淡出數字那一套）
  mon_relic_bellwalker: { dir:'resources/enemy/anim/mon_relic_bellwalker_shake_v1_slim/', hit:6 },   // 喪鐘 劇烈震動（13 格）⚠ 程式待接：音波攻擊（淡出數字那一套）
  mon_relic_heartripper: { dir:'resources/enemy/anim/mon_relic_heartripper_atk_v1_slim/', hit:4 },   // 撕心者：延時＝攻擊同一支
  mon_beast_shackle: { dir:'resources/enemy/anim/mon_beast_shackle_atk_v1_slim/', hit:4 },   // 枷獸：延時＝攻擊同一支
  mon_saint_temperance: { dir:'resources/enemy/anim/mon_saint_temperance_atk_v1_slim/', hit:8 },   // 節制者：延時＝攻擊同一支
  mon_saint_temperance_spawn: { dir:'resources/enemy/anim/mon_saint_temperance_spawn_atk_v1_slim/', hit:8 },   // 節制者分離怪：延時＝攻擊同一支
  mon_saint_temperance_spawn2: { dir:'resources/enemy/anim/mon_saint_temperance_spawn2_atk_v1_slim/', hit:8 },   // 分離怪二：延時＝攻擊同一支
  mon_saint_temperance_spawn3: { dir:'resources/enemy/anim/mon_saint_temperance_spawn3_atk_v1_slim/', hit:9 },   // 分離怪三：延時＝攻擊同一支
  mon_stag_nightmare: { dir:'resources/enemy/anim/mon_stag_nightmare_atk_v1_slim/', hit:10, flame:{ from:7, to:15, at:[0.45,0.76], tone:'purple' } },   // 鹿骸：延時＝攻擊同一支（程式紫黑火）
};

export function asset(key){ return (key && ASSETS[key] != null) ? ASSETS[key] : ""; }

/* ══⚠⚠⚠ 同名覆蓋的圖要換一次快取（ver -905）══════════════════════════════
   §5 的規約：「同名覆蓋的圖一定要加／改 `?v=N`」—— 但那條以前**只有 `ASSETS` 那條路
   走得到**（路徑是手寫的字串，可以直接把 `?v=2` 打進去）。**背景不是**：
   它的檔名是由 `bandNames` 把基底名＋時段＋副檔名**組出來的**，沒有地方讓人寫 `?v=`。
   於是美術同名覆蓋一張背景，玩家端就會抱著舊圖不放（-650 娜塔莉那張踩過的同一個坑，
   只是這次換成背景）。

   所以這裡開一張**逐檔的版本表**，鑰匙與 `tuning.fileGain` 同一套：
   **檔名、去副檔名、去 `?v=`、轉小寫**。沒列到的＝版本 1＝不加尾巴（不動快取）。
   ⚠ **不要改成「全域一個版本號」**：那會讓每次覆蓋一張圖就把**所有**背景重抓一遍，
     手機上是好幾 MB。只列真的被覆蓋過的那幾張。
   ⚠ 加在**組 URL 的那一支**（`story.bgUrl`，鐵律 7 的唯一計算點）—— 不要在
     呼叫端各自拼一次。 */
export const ASSET_VER = {
  '008_rennaholdanya': 2,   // ver -1882：美術重交（png→webp 同名覆蓋）
  '004_renna_intro':   2,   // ver -1916：美術重交（png→webp 同名覆蓋）
  /* ⚠ `tomb_landing3`（ver -1684，Ray 換了底層梯廳的背景）：**同名覆蓋**
     ⇒ 一定要跳版本，否則玩家的快取會抱著舊的那一張不放，而畫面上看起來
     就只是「圖沒換」，查不到原因（§5 的 -650／-905）。
     ⚠ 背景的檔名是**組出來的**（基底名＋時段），呼叫端手上沒有那個字串 ——
       所以走這張表，由唯一那支組 URL 的函式（`story.bgUrl`）掛上去。
     ⚠ 這一格**沒有時段差分**（節點寫 `noTime`），所以只要一列。 */
  'tomb_landing3':           2,
  /* ⚠ ver -1694（美術 `7bc8a36f`／`7e18b60d`／`faa927f1`／`b8c4e14f` 那四個 commit）：
     Ray 交辦「改畫成寬廣場地」，**六張全是同名覆蓋**，而版號一直沒有人跳
     —— 交接單 `_TO_CODE_20260922.md` §一 就列著，落了 23 版沒接。同 landing3 的理由。
     ⚠ `tomb_lowaltar`／`_off` 這一對**被覆蓋了兩次**（第二次是 Ray 定案的
       「`_off` 實心牆、`_on` 才裂開」）—— 兩次都沒跳，所以現在一起補成 2 就好
       （版號只要「與玩家快取裡那一份不同」，不必數覆蓋了幾次）。
     ⚠ 這六格都是 `noTime`，所以各只要一列。 */
  'tomb_vaultw':             2,
  'tomb_bonepit':            2,
  'tomb_gallery3':           2,
  'tomb_crypt':              2,
  'tomb_lowaltar':           2,
  'tomb_lowaltar_off':       2,
  /* ver -1403：貝利薩爾拓樸施工單（`resources/map/_belisar_worklist.md` §六）——
     這幾張**已交件、同名覆蓋**，而那份施工單（ver -1378 開的）一直沒有人套用，
     所以版號也一直沒跳 ⇒ 玩家的快取裡可能還是覆蓋前那一版（§5 的老坑：
     檔名沒變、內容變了，瀏覽器照樣拿舊的，而且畫面上沒有任何錯誤訊息）。 */
  'belisar_oldaltar':        2,
  'belisar_ossuary':         2,
  /* ⚠⚠⚠ ver -1432 補：同一批（commit `9a9014a`「補通道 6 —— 七條拓樸改動掛在原本是
     死路的房間上，那些圖畫不出那麼多門」）裡**還有五間也是同名覆蓋**，而版號只跳了
     納骨堂那一個。漏掉的那五格會讓玩家看到「牆上沒有那道門」的舊圖，
     然後按著一個畫面上不存在的方向走出去。 */
  'belisar_bellroom':        2,
  'belisar_cages':           2,
  'belisar_rooffall_dawn':   2,
  'belisar_rooffall_day':    2,
  'belisar_rooffall_dusk':   2,
  'belisar_rooffall_night':  2,
  /* ver -905：美術補跑 Gemini 去顆粒重繪、同名覆蓋（Ray：「顆粒多到刺眼」）。
     ⚠ 只有主圖被覆蓋，dawn/dusk/night 本來就是 Gemini 產物、沒有動 —— 所以不列。 */
  'ruins_shinier_crossway_day': 2,
  'ruins_shinier_brazier':      2,
  'ruins_shinier_hollow':       2,
  /* ver -909：Ray 換了兩張新圖（命之泉／圓井房，交件是 jpeg，已轉 webp），
     黑暗斷橋那張**水平翻轉**（Ray 指定）—— 三張都是同名覆蓋。 */
  'ruins_shinier_deepspring':   2,
  'ruins_shinier_well':         2,
  'ruins_shinier_darkbridge':   2,
  /* ver -910：Ray 又換了一批（交件是 jpeg，已轉 webp、原檔進 `_originals/background/`）。
     ⚠ `deepaltar` 不在這裡 —— 它是**新檔**（原本只有 _dawn/_day/_dusk/_night 四張，
       那四張被 Ray 刪掉了），新檔沒有快取問題。但那四張**可能還在玩家的快取裡**，
       而候選鏈會先試它們 ⇒ 節點改成 `noTime:true`，只試不帶時段的那一張。 */
  'ruins_shinier_machine':      2,
  'ruins_shinier_mosschamber':  2,
  'ruins_shinier_prison':       2,
  'ruins_shinier_rift':         2,
  'ruins_shinier_stairdeep':    2,
  'ruins_shinier_stairup':      2,
  /* ver -1146／-1147：墓門改用**開／關配對**的新構圖（美術 commit 6671993）。
     ⚠⚠ 四張「開著的」是**同名覆蓋** —— 舊的那一組還在玩家的快取裡，不帶 `?v=`
       就會拿到舊圖，而且畫面上沒有任何錯誤訊息（§5 那條的老坑）。
       實測舊／新的 8×8 像素指紋差 15.7~34.7，是真的換了圖。
     ⚠ **一組差分要一起帶**：漏掉哪一張，哪一張就被快取住。
     ⚠ `Tomb_Gate_Sealed_*`（關著的那四張）**不必列** —— 新檔名，快取裡沒有。
     背景為什麼走這張表而不是 `?v=`：檔名是 `bandNames` 組出來的，見本表檔頭。 */
  'tomb_gate_day':              2,
  'tomb_gate_dawn':             2,
  'tomb_gate_dusk':             2,
  'tomb_gate_night':            2,
  /* ver -1291：拉芬斯達爾「有店的七格改畫店內」（美術 commit 69a52a3）。
     ⚠⚠ 這五張是**同名覆蓋** —— 舊的還在玩家的快取裡，不帶 `?v=` 就會拿到舊圖，
       而且畫面上沒有任何錯誤訊息（§5 那條的老坑）。
       實測新／舊的 8×8 像素指紋差 27.6~46.1，是真的換了圖。
     ⚠ `Ravn_Cafe`／`Ravn_Restaurant` **不必列** —— 新檔名，快取裡沒有。
     ⚠ 這七格都是 `noTime:true`（沒有時段差分），所以一格只要帶一個名字。 */
  'ravn_bistro':                2,
  'ravn_firearm':               2,
  'ravn_grocerie':              2,
  'ravn_guild':                 2,
  'ravn_hotel':                 2,
  /* ver -1321：**攝政王廣場五張重畫**（Ray：「人太多、地上莫名其妙的矮柱太多」
     「燈的位置要合邏輯」）。地上那些莫名其妙的矮石柱清掉、行人收到適當量、
     街燈改成同規格等距繞圓環一圈；構圖、建築、雕像、花圃沒動。
     ⚠⚠ 五張都是**同名覆蓋** —— 舊的還在玩家的快取裡，不帶版本就會拿到舊圖，
       而且畫面上沒有任何錯誤訊息（§5 那條的老坑）。
     ⚠ **一組差分要一起帶**：漏掉哪一張，哪一張就被快取住。 */
  'capital_square_dawn':        2,
  'capital_square_day':         2,
  'capital_square_dusk':        2,
  'capital_square_night':       2,
  'capital_square_midnight':    2,
  /* ver -1324：**雪都（拉芬斯達爾）三格重修** —— Ray：「車站不要有火車頭朝外」
     「城內地面不要有輕軌」「1900 年北歐」。車站拱門下正對鏡頭的蒸汽火車頭與白煙移除、
     前庭與街上的電車軌道與架空接觸網全部清掉、改成連續石板鋪面。
     ⚠⚠ 12 張都是**同名覆蓋**；一組差分要一起帶，漏一張那一張就被快取住。 */
  'ravn_station_dawn':     2,
  'ravn_station_day':      2,
  'ravn_station_dusk':     2,
  'ravn_station_night':    2,
  'ravn_midtown_dawn':     2,
  'ravn_midtown_day':      2,
  'ravn_midtown_dusk':     2,
  'ravn_midtown_night':    2,
  'ravn_square_dawn':      2,
  'ravn_square_day':       2,
  'ravn_square_dusk':      2,
  'ravn_square_night':     2,
  /* ver -1371：美術 -20260916 那一輪的**同名覆蓋**（`resources/_HANDOFF_ART_20260916.md`
     §六 第 1 條指名要接）—— 東泊把街上的鐵軌拔掉了，兩張都是覆蓋上去的。
     ⚠ 這兩格是 `noTime` 之外的一般節點。-1371 當時**只有 day 被重畫**，所以只列 day。
     ⚠⚠⚠ **ver -1432 補上其餘三個時段**：美術在 commit `9a9014a` 又交了
       「鐵軌 6（Midtown／Square 的 dawn/dusk/night 是舊檔，鐵軌還在）」——
       那六張也是**同名覆蓋**，而版號一直停在只有 day ⇒ 玩家白天看到拔掉鐵軌的新圖、
       其餘時段還是舊圖（**而且沒有任何錯誤訊息**，§5 那個老坑）。
       這正是那條「**一組差分要一起帶**」的規矩：漏掉哪一張，哪一張就被快取住。 */
  /* ver -1432：石塚群照荒蕪梯度重畫（commit `24ce484`），**同名覆蓋**。 */
  'plains_cairn_day':      2,
  'east_midtown_day':      2,
  'east_midtown_dawn':     2,
  'east_midtown_dusk':     2,
  'east_midtown_night':    2,
  'east_square_day':       2,
  'east_square_dawn':      2,
  'east_square_dusk':      2,
  'east_square_night':     2,
  /* 廢城 dunmor（ver -1743，美術 §九④）：第四版**同名覆蓋**了第一版那 14 格，其餘 41 張是新增、不必跳。 */
  'dunmor_causeway': 2,
  'dunmor_southgate': 2,
  'dunmor_ditchw': 2,
  'dunmor_oghamrow': 2,
  'dunmor_gatecourt': 2,
  'dunmor_mainstreet': 2,
  'dunmor_marketcross': 2,
  'dunmor_boarstone': 2,
  'dunmor_innergate': 2,
  'dunmor_druidhouse': 2,
  'dunmor_oakgrove': 2,
  'dunmor_nemeton': 2,
  'dunmor_altar': 2,
  'dunmor_wellsq': 2,
  /* 羅賽爾廢城四座祭壇（ver -1837，美術 5ca80357）：骨龕／積石塚／王塚／圓塔頂**同名覆蓋**加了祭壇。
     點亮版 `_lit` 是新檔，不必跳。
     ver -1845（美術 401345d3，HANDOFF 27）：Ray 退第一版、改照瓦努努石陣 —— 八張同名覆蓋，
     本體 2→3、`_lit` 補 2（-1837 已上線過第一版的 _lit）。 */
  'dunmor_ossuary': 3,
  'dunmor_cairn': 3,
  'dunmor_kingsbarrow': 3,
  'dunmor_brochtop': 3,
  'dunmor_ossuary_lit': 2,
  'dunmor_cairn_lit': 2,
  'dunmor_kingsbarrow_lit': 2,
  'dunmor_brochtop_lit': 2,
  /* ══ BUST:ASSETVER START —— 由 tools/asset_bust.py 產生（同名覆蓋過的背景／插圖，值＝內容雜湊），不要手改 ══ */
  '001_nouvelle_fell': 'e9167e69',
  '002_saintassult': 'fd1c9d19',
  '003_lunaria_armed': '68fd7dff',
  '004_renna_intro': '7d0c2d39',
  '005-1_kerberos': 'c503a76b',
  '005_kerberos_day': '5926e3f7',
  '005_kerberos_dd': 'e4531a48',
  '006_ship': '9f4fd88c',
  '007-2_anya_awake': '42d4f49c',
  '007_anya_passout': 'f67aba29',
  '008_rennaholdanya': 'a6142239',
  '009_soranadebute': '43cf9606',
  '039_rennatears': '56d1e454',
  '040_torprotectrenna': '1e260310',
  '041_cecilienemo': '02bae284',
  '04ae70ed-bb61-4ce7-95a7-2233fd46bce3': '104876d4',
  '050_nemoentrance': '68635723',
  '051_nemobarrage_a': '712a6fda',
  '051_nemobarrage_b': 'd32e7733',
  '1ecacfb0-6e0b-44d2-bc6d-07bb502e02de': '5488fd77',
  '28fff50a-2904-4d7f-8176-437dda559f43': '06d3770e',
  '366f940f-4fbc-481f-afe8-a58ed24a695c': '000e9a21',
  '42452231-c355-429f-ba86-81c0d0c5e369': 'a1997305',
  '4e371955-0fdd-4c94-88eb-ec2f8a4d3b1a': 'cdba76c0',
  '4e672af0-1c8e-4ffa-9e05-225823f50205': '2bba5f22',
  '55e2af51-5ff6-45e6-abcc-9ac22b163193': 'dc6cec74',
  '69063c90-80b0-45b2-a2a1-f1aa8619347e': '3ee520e8',
  '7607eb61-fd2a-4908-9303-c083e92ee15f': 'ff3f7394',
  '7bba4a5e-6772-438a-807f-5a052c7b81ea': 'cda154b8',
  '826e1a00-7e30-4938-8959-9f50c71215ae': 'b1fbfa62',
  '8d288356-e686-4c5a-8ebf-7a6e6679c736': 'a83d5c19',
  '8f8b1fcb-f329-42d9-ad01-c5feb2c2d785': 'ca52ef8c',
  '_canyon_map': '3f7563d8',
  '_dunmor_all55_sheet': 'a5cae391',
  '_dunmor_altar8_sheet': '0eba8f83',
  '_dunmor_batch1_sheet': '2ab11fb2',
  '_dunmor_batch3_sheet': '62501d0e',
  '_layout_belisar': 'bfa9cad6',
  '_layout_dunmor': '8d75256e',
  '_layout_eastport': 'affe9040',
  '_layout_fallen': '66d4be48',
  '_layout_plainsroad': 'de8db36f',
  '_layout_santasofia': 'b8ad20f1',
  '_layout_sofiaout': '3a2297fe',
  '_layout_tomb': '1a47bf82',
  '_layout_undercity': '17f71d1b',
  '_layout_verafond': '9e42a900',
  '_layout_winsmoor_siege_v9b': '5a85b5f1',
  '_sample_square': '3ce71ff2',
  '_sheet13': 'd1fd230c',
  '_sheet15': '33f5011e',
  '_sheet4': 'e40cb92a',
  '_winsmoor_nodes_sheet': 'd9711a83',
  'a27c81d7-5f81-4de8-b0ee-825949729fa6': 'e9e07396',
  'ab40ead1-35b4-4b50-aefa-a04b5d318929': '5066752e',
  'anya_a': 'e441af7c',
  'anya_ad_si_front_closed': '4b5278ba',
  'anya_ad_si_front_half': '0c427692',
  'anya_ad_si_point_closed': '8444ead5',
  'anya_ad_si_point_half': 'bed70771',
  'anya_ad_si_scare_closed': 'c724b214',
  'anya_ad_si_scare_half': '2eda0048',
  'anya_ci_search': 'f9fd5aa6',
  'anya_si_amaze': 'f61132c2',
  'anya_si_amaze_closed': 'ab077d4c',
  'anya_si_amaze_half': 'dda66e72',
  'anya_si_angry': 'd59e9bd9',
  'anya_si_angry_closed': 'c3b84b82',
  'anya_si_angry_half': '77bbe551',
  'anya_si_answer': 'db505ca1',
  'anya_si_answer_closed': '1eaab5aa',
  'anya_si_answer_half': 'b3f36d91',
  'anya_si_argue': 'df7ed249',
  'anya_si_argue_closed': '76a04fd5',
  'anya_si_argue_half': '99f273db',
  'anya_si_armcross': '7d786d11',
  'anya_si_armcross_closed': '258a4113',
  'anya_si_armcross_half': '30961a85',
  'anya_si_back': '42e83426',
  'anya_si_clap': '47761974',
  'anya_si_clap_closed': '8273fe92',
  'anya_si_clap_half': '20cbb08b',
  'anya_si_cry': '9718e366',
  'anya_si_cry_closed': '24d058f0',
  'anya_si_cry_half': '3aad8bbf',
  'anya_si_crying': '8f61a530',
  'anya_si_crying_closed': 'c452dc5d',
  'anya_si_crying_half': '76f240e7',
  'anya_si_cryrun_closed': 'ae328d39',
  'anya_si_cryrun_half': '87366643',
  'anya_si_curious': 'aa9fd998',
  'anya_si_curious_closed': '378c8c37',
  'anya_si_curious_half': '8f5f120e',
  'anya_si_desperate': '55a4b871',
  'anya_si_determine': 'c6b1a1a5',
  'anya_si_determine_closed': '4373e1c9',
  'anya_si_determine_half': '5d09f37a',
  'anya_si_die': '6bf8f19e',
  'anya_si_eat': '86cf7818',
  'anya_si_eat_closed': '3a60acb8',
  'anya_si_eat_half': 'de50efa6',
  'anya_si_front': '390969c5',
  'anya_si_front_closed': '3d5e8d19',
  'anya_si_front_half': '91f04df6',
  'anya_si_front_te_mask': '713d6425',
  'anya_si_happy': '76e4bf93',
  'anya_si_hug': '723fb6dd',
  'anya_si_hug_closed': 'c8130948',
  'anya_si_hug_half': '62bbdbc1',
  'anya_si_laugh': '3c066055',
  'anya_si_lookback': 'd1b1ace1',
  'anya_si_lookback_closed': 'eb18e192',
  'anya_si_lookback_half': '5d315b23',
  'anya_si_lookup': 'b62b187e',
  'anya_si_lookup_closed': '813c7e8d',
  'anya_si_lookup_half': '896c51ae',
  'anya_si_makeface': 'fe17c6b1',
  'anya_si_makeface_closed': '44030758',
  'anya_si_makeface_half': '3132cc71',
  'anya_si_nervous': 'f425f52e',
  'anya_si_nervous_closed': '0911daeb',
  'anya_si_nervous_half': '3360a6b7',
  'anya_si_nightmareinstall': '0ed9e71f',
  'anya_si_nod': '3b3fd12d',
  'anya_si_panic': '960811a2',
  'anya_si_panic_closed': '6a2055b8',
  'anya_si_panic_half': 'e575e1b4',
  'anya_si_peace': 'dd38e70d',
  'anya_si_point': '183ee592',
  'anya_si_point_closed': '21127c58',
  'anya_si_point_half': '8e606056',
  'anya_si_read': '989b1c91',
  'anya_si_read_closed': '2c175fef',
  'anya_si_read_half': '03ad0cbd',
  'anya_si_relief': 'fa5a33fb',
  'anya_si_runworry': '447aadcf',
  'anya_si_runworry_closed': '5c64fe5d',
  'anya_si_runworry_half': 'c5ba1eb2',
  'anya_si_scare': '0c2554a9',
  'anya_si_scare2': 'fb151f9d',
  'anya_si_scare_closed': '83b05c58',
  'anya_si_scare_half': '9d1a0228',
  'anya_si_shakehead': '274438ab',
  'anya_si_shy': '4c36a30d',
  'anya_si_shy_closed': '9a62033f',
  'anya_si_shy_half': 'f49c35d1',
  'anya_si_side': '1deb739a',
  'anya_si_side_closed': 'aca70a95',
  'anya_si_side_half': 'f86c9417',
  'anya_si_silent': '5497fc32',
  'anya_si_silent_closed': '8f3a17ab',
  'anya_si_silent_half': 'beb91d24',
  'anya_si_sleep': 'a73888a2',
  'anya_si_sleepy': 'a3eaadb7',
  'anya_si_sleepy_closed': '831c0954',
  'anya_si_sleepy_half': '552e653e',
  'anya_si_smile': 'acf05d43',
  'anya_si_smileshy': '6c55f102',
  'anya_si_smilesneaky': '36640755',
  'anya_si_smilesneaky_closed': 'e3e49545',
  'anya_si_smilesneaky_half': '6424c2f3',
  'anya_si_sob': '0a1de04c',
  'anya_si_stare': '0bed1469',
  'anya_si_stare_closed': '90d86611',
  'anya_si_stare_half': '509d85dd',
  'anya_si_steady': '4688040a',
  'anya_si_steady_closed': 'f623cacb',
  'anya_si_steady_half': 'bfb0455f',
  'anya_si_surprise': '05df518b',
  'anya_si_surprise_closed': '26675e06',
  'anya_si_surprise_half': '141c41dd',
  'anya_si_talk': 'd6e12e73',
  'anya_si_talk_closed': '2f060947',
  'anya_si_talk_half': 'e05fad79',
  'anya_si_talkshy': 'b15938e5',
  'anya_si_talkshy_closed': 'f2f6f8a8',
  'anya_si_talkshy_half': 'c7c451ef',
  'anya_si_terrify': 'becb7f82',
  'anya_si_terrify_closed': '6761e03b',
  'anya_si_terrify_half': '261fb77d',
  'anya_si_think': 'e1f2808b',
  'anya_si_think_closed': '366d3fbe',
  'anya_si_think_half': '9573ef1b',
  'anya_si_upset': 'f748f150',
  'anya_si_upset_closed': 'e9bfb508',
  'anya_si_upset_half': 'b17d6fda',
  'anya_si_watch': '420108d5',
  'anya_si_watch_closed': '3ffccf95',
  'anya_si_watch_half': '7c553c0e',
  'anya_si_wave': '734870b6',
  'anya_si_wave_closed': '10aa5b0c',
  'anya_si_wave_half': '4d694362',
  'anya_si_wheel': '8719944a',
  'anya_si_wheel_closed': '87d936f5',
  'anya_si_wheel_half': '6b3d7e05',
  'anya_si_wheelback': '7296dc2d',
  'anya_si_wheelpoint': '232665e8',
  'anya_si_wheelpoint_closed': '9cbcfb36',
  'anya_si_wheelpoint_half': '6c336fce',
  'anya_si_wheeltalk': '90330ad3',
  'anya_si_wheeltalk_closed': 'ef5192a7',
  'anya_si_wheeltalk_half': '77e7a366',
  'anya_si_whisper': 'b8e7eea3',
  'anya_si_whisper_closed': '08f2cd8e',
  'anya_si_whisper_half': '4dd811b5',
  'anya_si_worry': '2c490215',
  'anya_si_worry_closed': 'a473d235',
  'anya_si_worry_half': '71ab9389',
  'arrhenius_si_lookdown': '71f8e683',
  'arrhenius_si_smileclose': '39affa34',
  'arrhenius_si_smileopen': 'd7dfdd59',
  'arrhenius_si_surprisejoy': 'eb69c002',
  'arrhenius_si_wrysmile': '0e40f4ad',
  'arrhenius_si_wrysmileopen': 'e7b05e04',
  'ashford_si_sweat': '743e8e4c',
  'atk_00': '09dc07a7',
  'atk_01': '5384df74',
  'atk_02': '6cb12f1f',
  'atk_03': 'ecb8a751',
  'atk_04': '526b846e',
  'atk_05': '3626ac59',
  'atk_06': '44346981',
  'atk_07': '245b78bc',
  'atk_08': '109419eb',
  'atk_09': '48c771d8',
  'atk_10': '6d1d692e',
  'atk_11': 'a7c2829d',
  'atk_12': 'c0f87c77',
  'atk_13': 'b6b1f0d6',
  'atk_14': 'cfb5622f',
  'atk_15': '9cfcf5b9',
  'b303787f-6bed-45b3-87cc-f8ea77d7041d': '573971ee',
  'belisar_antechamber': 'c12b218f',
  'belisar_armourgallery': '0fcccc86',
  'belisar_bellroom': '4b96b290',
  'belisar_cages': '2b990232',
  'belisar_candlewalk': '0e54906e',
  'belisar_capstan': '4ee344ae',
  'belisar_catacomb': '82133482',
  'belisar_chandelierhall': 'b5453286',
  'belisar_chrismroom': '68834ffc',
  'belisar_cistern': 'ccea4797',
  'belisar_crownroom': '92d64ee4',
  'belisar_culvert': 'c34b5fd1',
  'belisar_dragonrace_base_flowmask': '77d18fac',
  'belisar_draincliff_dawn': '27241df3',
  'belisar_draincliff_day': '5b9adc52',
  'belisar_draincliff_dusk': '568c83e3',
  'belisar_draincliff_night': '7287ef80',
  'belisar_drywell_dawn': 'eb344c5b',
  'belisar_drywell_day': '24f00adc',
  'belisar_drywell_dusk': '88441eed',
  'belisar_drywell_night': 'a0139981',
  'belisar_entryhall': 'f2ba6788',
  'belisar_entryhallactive': '4360d66a',
  'belisar_exterior_dawn': '8d5580ca',
  'belisar_exterior_day': '0bdbaefc',
  'belisar_exterior_dusk': '153bc68f',
  'belisar_exterior_night': '601ad579',
  'belisar_floodway': '6a7c7479',
  'belisar_forge_dawn': '5fbe5820',
  'belisar_forge_day': '261dd6d1',
  'belisar_forge_dusk': 'aba293b0',
  'belisar_forge_night': '6d4f9684',
  'belisar_foyer_dawn': '2fcf6cf4',
  'belisar_foyer_day': '6cf84750',
  'belisar_foyer_dusk': 'f31c8e24',
  'belisar_foyer_night': 'fba15454',
  'belisar_greatcourt_dawn': '80b18369',
  'belisar_greatcourt_day': 'f4b4e7e5',
  'belisar_greatcourt_dusk': '0bce4f80',
  'belisar_greatcourt_flood_dawn': '41aa2f98',
  'belisar_greatcourt_flood_day': '932cb16e',
  'belisar_greatcourt_flood_dusk': '153403ec',
  'belisar_greatcourt_flood_night': '86869fdf',
  'belisar_greatcourt_night': '7d095f58',
  'belisar_greathall_dawn': 'ee4237d8',
  'belisar_greathall_day': '2a903146',
  'belisar_greathall_dusk': 'a5bbc671',
  'belisar_greathall_night': 'f3f90108',
  'belisar_guardtomb': 'f8aff496',
  'belisar_lionspout': '06bf0100',
  'belisar_lionstair': 'e98ec286',
  'belisar_mirrorwalk': '432c355e',
  'belisar_muralgallery': '2ea90a66',
  'belisar_oldaltar': 'f2ba6788',
  'belisar_oldaltaractive': '4360d66a',
  'belisar_orrery_dawn': '06de7872',
  'belisar_orrery_day': '9435fe8b',
  'belisar_orrery_dusk': 'f0918b64',
  'belisar_orrery_night': '2fb39b5e',
  'belisar_ossuary': 'bbfd320b',
  'belisar_relicroom_dawn': '6913353a',
  'belisar_relicroom_day': '0f4531a4',
  'belisar_relicroom_dusk': '1be949bc',
  'belisar_relicroom_night': '18611366',
  'belisar_rooffall_dawn': '26966e73',
  'belisar_rooffall_day': 'ad437d18',
  'belisar_rooffall_dusk': 'ab48be65',
  'belisar_rooffall_night': 'd6ffaf54',
  'belisar_sarcophagi': 'ee0823b9',
  'belisar_spiralwell': '5cbda62c',
  'belisar_stairhall_dawn': '5a9ef7d5',
  'belisar_stairhall_day': '8ae043f9',
  'belisar_stairhall_dusk': 'bdc5ea95',
  'belisar_stairhall_night': 'f24a1cef',
  'belisar_stelewalk': '92a2ee23',
  'belisar_stillpool': 'ec5c6d6b',
  'belisar_sunkencourt_dawn': 'a8a5faa7',
  'belisar_sunkencourt_day': 'fa92270d',
  'belisar_sunkencourt_dusk': '8dfc8bf3',
  'belisar_sunkencourt_night': '9be7d55b',
  'belisar_thronehall_dawn': '4c9b9a1b',
  'belisar_thronehall_day': '547d49b2',
  'belisar_thronehall_dusk': '39e2c810',
  'belisar_thronehall_night': '6ed903a5',
  'belisar_triarch': 'b252dc36',
  'belisar_waterjail': '326cc1df',
  'bgm_lunaria': '8a61fc07',
  'canyon_altar_day': '27df4620',
  'canyon_altar_dusk': 'ac766316',
  'canyon_altar_night': '05561a62',
  'canyon_bones_day': 'd6506629',
  'canyon_bones_dusk': '3fdc34b3',
  'canyon_bones_night': '2be921ed',
  'canyon_bridge_day': '374c009d',
  'canyon_bridge_dusk': '543e652b',
  'canyon_bridge_night': '3391344e',
  'canyon_corridor_day': 'a3476d44',
  'canyon_corridor_dusk': 'b5b421f7',
  'canyon_corridor_night': '5e5fbf0d',
  'canyon_entry_day': '1fc2677a',
  'canyon_entry_dusk': '9d1ba7de',
  'canyon_entry_night': '184f599c',
  'capital_bistro_dawn': '68b6c0b6',
  'capital_bistro_day': '2a84b589',
  'capital_bistro_dusk': '0bb6f43b',
  'capital_bistro_night': '30c6535c',
  'capital_cafe': 'c7f05f6b',
  'capital_church_dawn': '90d6ab05',
  'capital_church_day': '1959cb91',
  'capital_church_dusk': '1776d0f1',
  'capital_church_midnight': '08aa3330',
  'capital_church_night': '0d6b8e30',
  'capital_cityhall_dawn': '66186919',
  'capital_cityhall_day': '9f059b3c',
  'capital_cityhall_dusk': '15d9c793',
  'capital_cityhall_midnight': '6cd68a99',
  'capital_cityhall_night': '4cbbcf54',
  'capital_dock_battle': '8deaa52e',
  'capital_dock_dawn': '145032e3',
  'capital_dock_day': '98b75a02',
  'capital_dock_dusk': '502673dd',
  'capital_dock_night': 'e79d2d9c',
  'capital_downtown_battle': 'dea82e1e',
  'capital_downtown_dawn': '406c51d7',
  'capital_downtown_day': '9ca3daac',
  'capital_downtown_dusk': 'cec70c50',
  'capital_downtown_fight': 'b5ec090f',
  'capital_downtown_midnight': '0948072a',
  'capital_downtown_night': '8be1154c',
  'capital_firearm_dawn': '08c5e6bb',
  'capital_firearm_day': '5eff666a',
  'capital_firearm_dusk': '05c31863',
  'capital_grocerie_dawn': '8c97d0a6',
  'capital_grocerie_day': 'd26ae384',
  'capital_grocerie_dusk': 'cf5af82e',
  'capital_hotel_battle': 'de119603',
  'capital_hotel_dawn': '08a3deca',
  'capital_hotel_day': '34675090',
  'capital_hotel_dusk': '872cbe50',
  'capital_hotel_fight': '7eb99226',
  'capital_hotel_night': '06329686',
  'capital_midtown_dawn': 'fa673c34',
  'capital_midtown_day': 'f58af784',
  'capital_midtown_dusk': '6b077134',
  'capital_midtown_midnight': 'af6b90b8',
  'capital_midtown_night': '39713523',
  'capital_outskirts_dusk': '7b7282a9',
  'capital_restaurant': '88520de2',
  'capital_square_battle': '629e6de1',
  'capital_square_dawn': '0945c024',
  'capital_square_day': 'fd73ecb5',
  'capital_square_dusk': '1724f653',
  'capital_square_fight': 'cdbfc73c',
  'capital_square_midnight': '8b9c468f',
  'capital_square_night': '24b78c11',
  'capital_sweets': 'aa58b41a',
  'capital_uptown_battle': '52b85bc6',
  'capital_uptown_dawn': '9c155467',
  'capital_uptown_day': '121f19da',
  'capital_uptown_dusk': 'adc12400',
  'capital_uptown_fight': 'b50d43a7',
  'capital_uptown_midnight': '4fe4e87d',
  'capital_uptown_night': '76b1a99f',
  'captal_guild_dawn': '097d2ba3',
  'captal_guild_day': '59dc4c61',
  'captal_guild_dusk': '5887e485',
  'cecilie_si_blush_closed': 'bec29dba',
  'cecilie_si_blush_half': 'd4688f86',
  'cecilie_si_fluster_closed': 'dd39833a',
  'cecilie_si_fluster_half': '937d953c',
  'cecilie_si_front': 'd57dbd14',
  'cecilie_si_front_closed': '0de47c23',
  'cecilie_si_front_half': '61def950',
  'cecilie_si_lookaside_closed': '436e4092',
  'cecilie_si_lookaside_half': 'ab0409a2',
  'cecilie_si_nolook_closed': '7c4c6dd1',
  'cecilie_si_nolook_half': 'f421d4cc',
  'cecilie_si_talk_closed': '21d7d136',
  'cecilie_si_talk_half': 'ce763931',
  'cecilie_si_tease_closed': 'b3beeaa3',
  'cecilie_si_tease_half': '97734166',
  'cecilie_si_think_closed': 'd9cd1733',
  'cecilie_si_think_half': 'ec8981cc',
  'cecilie_si_upset_closed': '5101801a',
  'cecilie_si_upset_half': '550bc131',
  'centipi_day': 'c86a074a',
  'centipi_dd': '2c254b24',
  'centipi_night': '515d5f8b',
  'ci_anya_dreambreaker': '5b660d7e',
  'ci_anya_luciddream': '773af9dd',
  'ci_anya_obe': 'f8337149',
  'ci_nouvelle_deathguard': '5a505484',
  'ci_nouvelle_lifereturn': '1223b2d1',
  'ci_nouvelle_obe': '1b547b75',
  'ci_nouvelle_saintinstall': 'a8fa2804',
  'ci_sorana_obe': '9137c47e',
  'ci_sorana_predator': '84e84cd8',
  'ci_sorana_roar_anya': 'd80e6c3b',
  'ci_sorana_roar_nouvelle': '5c3f9605',
  'ci_sorana_roar_renna': 'a9c77259',
  'ci_sorana_search': 'd044558c',
  'ci_sorana_supply': '2fcb31ce',
  'ci_torsten_dualcrush': 'c3eae643',
  'ci_torsten_mb': 'ba40bc80',
  'corvin_si_ecstasy': '7c3e1372',
  'corvin_si_ecstasy_closed': '85b6cb8f',
  'corvin_si_ecstasy_half': '8884e7a5',
  'corvin_si_front_closed': 'e42fd009',
  'corvin_si_front_half': 'be4bed80',
  'corvin_si_lookaside_closed': '6d29a5a9',
  'corvin_si_lookaside_half': 'cd7019ee',
  'corvin_si_read_closed': 'd249fdd7',
  'corvin_si_read_half': 'abdff013',
  'corvin_si_shock_closed': '265cdc07',
  'corvin_si_shock_half': '56ee9236',
  'corvin_si_stare_closed': '5ad8800d',
  'corvin_si_stare_half': 'c27aef04',
  'corvin_si_talk_closed': 'eb022855',
  'corvin_si_talk_half': 'ec97a8ee',
  'corvin_si_think_closed': '6ffdb04c',
  'corvin_si_think_half': '09845e3e',
  'dart_timeattack': 'df0a5635',
  'deck_battle_dawn': '685ec3a6',
  'deck_battle_day': '48f2483b',
  'deck_battle_dusk': '20a941f9',
  'deck_battle_night': '59b46e25',
  'deck_destroied': '3589da3d',
  'deck_rapidsail': '22c48e3b',
  'dunmor_altar': 'e493d177',
  'dunmor_altar_lit': '2afe81c9',
  'dunmor_altarcourt': '64e67620',
  'dunmor_bardsstep': '3fc444c7',
  'dunmor_barrowfield': 'd7777a41',
  'dunmor_boarstone': '02ee9dbd',
  'dunmor_boglane': 'dac02470',
  'dunmor_bogoffer': '2861c546',
  'dunmor_brochbase': 'bf9618c6',
  'dunmor_brochtop': '6e35449e',
  'dunmor_brochtop_lit': '99cd67d3',
  'dunmor_cairn': '390c28cc',
  'dunmor_cairn_lit': 'ddf181d3',
  'dunmor_causeway': '1c1fc3d8',
  'dunmor_chariotshed': 'b8adea6e',
  'dunmor_cistgrave': '452550a4',
  'dunmor_crannog': '40202e79',
  'dunmor_ditche': 'd80490b8',
  'dunmor_ditchw': '6540e6cc',
  'dunmor_dolmen': 'f8a4eb13',
  'dunmor_druidhouse': '473d86dd',
  'dunmor_fogou': '0a9e489b',
  'dunmor_gatecourt': '45e98e10',
  'dunmor_granary': '820497d7',
  'dunmor_hallcourt': '003afad6',
  'dunmor_headshrine': '62a3dead',
  'dunmor_henge': 'c7a02e3a',
  'dunmor_innerditch': 'a97bfcba',
  'dunmor_innergate': 'c504825f',
  'dunmor_kilnyard': 'e493182a',
  'dunmor_kingsbarrow': '4d883d72',
  'dunmor_kingsbarrow_lit': 'd7c30c71',
  'dunmor_kingshall': '76df343b',
  'dunmor_lakeshore': '716f940c',
  'dunmor_lawstone': '4ae6ba80',
  'dunmor_mainstreet': '6e2d7651',
  'dunmor_marketcross': '031aa22d',
  'dunmor_nemeton': '1afc4350',
  'dunmor_oakgrove': '6e9ff737',
  'dunmor_oghamrow': '2f9be57c',
  'dunmor_ossuary': '75d5b79d',
  'dunmor_ossuary_lit': '3995016c',
  'dunmor_potters': '23cd1984',
  'dunmor_ramparte': 'a6b0dcdf',
  'dunmor_rampartw': '35df9a4e',
  'dunmor_roundring': '1cef632b',
  'dunmor_sacredway': '7d2dcf1a',
  'dunmor_skullniche': '47baac2d',
  'dunmor_smithy': '98642e8c',
  'dunmor_souterrain': '37f16df9',
  'dunmor_southgate': '5e38f927',
  'dunmor_springpool': '95f5ca19',
  'dunmor_stonerow': 'c59800a1',
  'dunmor_tannery': 'd9566cf2',
  'dunmor_treasury': '1a3492fa',
  'dunmor_triskele': '2d1137d5',
  'dunmor_watche': 'bab868e6',
  'dunmor_watchw': 'b240b667',
  'dunmor_weaverhut': '7ac999b7',
  'dunmor_wellsq': 'cc62d13e',
  'east_bistro_dawn': 'c0f8dd3a',
  'east_bistro_day': 'b127e981',
  'east_bistro_dusk': '488f0fe8',
  'east_bistro_night': '9a84e91b',
  'east_cafe_dawn': 'c12ccefa',
  'east_cafe_day': 'dfe11ba2',
  'east_cafe_dusk': '80a63a5d',
  'east_cafe_night': '88c470f2',
  'east_church_dawn': '7b12c832',
  'east_church_day': 'be1eb538',
  'east_church_dusk': '63c8fe0a',
  'east_church_night': '48432704',
  'east_customs_dawn': '89cac48a',
  'east_customs_day': 'c21829c6',
  'east_customs_dusk': '4f21b4d1',
  'east_customs_night': 'f75b17c6',
  'east_dessert_dawn': '23695697',
  'east_dessert_day': 'cd69fa9e',
  'east_dessert_dusk': 'ae1d5cc1',
  'east_dessert_night': 'c0507250',
  'east_dining_dawn': '7a385727',
  'east_dining_day': '0ec9ceb4',
  'east_dining_dusk': 'f41f4f03',
  'east_dining_night': 'a6ce6294',
  'east_dock_dawn': 'fe835b53',
  'east_dock_day': 'e5d375e1',
  'east_dock_dusk': '39a9d186',
  'east_dock_night': '3a92c136',
  'east_firearm_dawn': '3e385daa',
  'east_firearm_day': 'c64e97a9',
  'east_firearm_dusk': '0475c80d',
  'east_firearm_night': 'd68946ba',
  'east_grocerie_dawn': '3fd82169',
  'east_grocerie_day': '292b1dfe',
  'east_grocerie_dusk': '84e0bd9c',
  'east_grocerie_night': '4db384c2',
  'east_guild_dawn': 'ff12c87a',
  'east_guild_day': '3d2cfbf2',
  'east_guild_dusk': '32234649',
  'east_guild_night': 'e48512e8',
  'east_hotel_dawn': '48df5796',
  'east_hotel_day': '41733e18',
  'east_hotel_dusk': '3d474ae0',
  'east_hotel_night': '4d1a9d75',
  'east_midtown_dawn': '3ea5fedc',
  'east_midtown_day': '53734775',
  'east_midtown_dusk': '0e83ccdf',
  'east_midtown_night': '1357118c',
  'east_oldtown_dawn': '04969cdb',
  'east_oldtown_day': 'bb93a2cd',
  'east_oldtown_dusk': '6cef5d38',
  'east_oldtown_night': '3be23bd1',
  'east_restaurant_dawn': '3af1ee7b',
  'east_restaurant_day': 'd8cb25f7',
  'east_restaurant_dusk': '1105e8b8',
  'east_restaurant_night': '3079df4a',
  'east_southgate_dawn': '48f40deb',
  'east_southgate_day': 'caafb30c',
  'east_southgate_dusk': '01a27678',
  'east_southgate_night': '01a27678',
  'east_square_dawn': '4ecfe8f9',
  'east_square_day': '735b55fa',
  'east_square_dusk': '067f41d3',
  'east_square_night': '7115ac02',
  'east_university_dawn': '1505c836',
  'east_university_day': 'fc0ad246',
  'east_university_dusk': 'a5927118',
  'east_university_night': 'ed2885a3',
  'east_uptown_dawn': 'ac3755ba',
  'east_uptown_day': '16bb3785',
  'east_uptown_dusk': '3504b700',
  'east_uptown_night': '674d22cf',
  'ef9380a6-9f3c-475e-adc1-c7f9f28896b3': 'd535c0ac',
  'ef_bullethole': '458e256a',
  'f4b7ac34-bf8c-4711-b6e1-a708b4f00607': '50699045',
  'fallen_altar_dawn': '22febfc3',
  'fallen_altar_day': '5deacf05',
  'fallen_altar_dusk': '1e9ba9ac',
  'fallen_altar_night': '3f271c09',
  'fallen_altaractive_dawn': '96c7797e',
  'fallen_altaractive_day': '2b324ed7',
  'fallen_altaractive_dusk': '3d4e25cb',
  'fallen_altaractive_night': '4a3fa216',
  'fallen_basin_dawn': '8787291d',
  'fallen_basin_day': 'd1f927bd',
  'fallen_basin_dusk': '78df177d',
  'fallen_basin_night': 'd411db18',
  'fallen_causeway_dawn': '96fbc585',
  'fallen_causeway_day': '3e0d5b96',
  'fallen_causeway_dusk': '5b284c93',
  'fallen_causeway_night': '28bd0af9',
  'fallen_entry_dawn': 'e92705c8',
  'fallen_entry_day': '54b99479',
  'fallen_entry_dusk': '3b66b2db',
  'fallen_entry_night': 'c8de4dd1',
  'fallen_fork_dawn': 'e9a7ed33',
  'fallen_fork_day': '37b8745d',
  'fallen_fork_dusk': '30996446',
  'fallen_fork_night': '80c31be4',
  'feather_00': '64589d6a',
  'feather_01': '7db3d12e',
  'feather_02': '2ff3a275',
  'feather_03': '6a4c1fbd',
  'feather_04': 'f88c7518',
  'feather_05': 'e2941028',
  'feather_06': '572ec540',
  'feather_07': 'a9f1d185',
  'feather_08': 'dfbf802f',
  'feather_09': '4758b8f7',
  'feather_10': 'e3cb5f2d',
  'feather_11': 'aa4e73e2',
  'feather_12': '08d7d730',
  'feather_13': '2e3d161e',
  'feather_14': '5338e633',
  'feather_15': '7432cc5d',
  'forest_cave_day': '58ceb63a',
  'forest_cave_dusk': '258e51a4',
  'forest_cave_night': '01e0adc3',
  'forest_cliff_day': 'ae6d1b75',
  'forest_cliff_dusk': 'b1abf9be',
  'forest_cliff_night': '0f6591d9',
  'forest_entry_day': '83ae7faa',
  'forest_entry_dusk': 'bde73251',
  'forest_entry_night': '8270e708',
  'forest_glade_day': '087594ce',
  'forest_glade_dusk': '377152b5',
  'forest_glade_night': '99056077',
  'forest_highland_day': '2bb0453a',
  'forest_highland_dusk': '67922dcd',
  'forest_highland_night': 'f6c6c90a',
  'forest_nest_day': '1a8d461d',
  'forest_nest_dusk': 'bb366083',
  'forest_nest_night': 'a27d42c1',
  'forest_shoal_day': '2f2b7376',
  'forest_shoal_dusk': '1b9c8fd9',
  'forest_shoal_night': '1dd0ceb2',
  'forest_trail_day': 'd545cef6',
  'forest_trail_dusk': 'e5806fe7',
  'forest_trail_night': '5c300886',
  'forest_valley_day': '0568f4fc',
  'forest_valley_dusk': '5f1c4cf2',
  'forest_valley_night': '56ddc754',
  'frame_100': '1e513895',
  'frame_101': 'b9094f0c',
  'frame_102': 'a40f63b2',
  'frame_103': '4f490479',
  'frame_104': '4396da1c',
  'frame_105': '9eadda24',
  'frame_106': '1e59c655',
  'frame_107': '77914363',
  'frame_108': 'e33d2747',
  'groundburst_rocks': 'de338aa5',
  'grow_00': 'f19090a4',
  'grow_01': 'abfaa44e',
  'grow_02': '93e50c0b',
  'grow_03': '69653a32',
  'grow_04': '475a44ed',
  'grow_05': '1af1168c',
  'grow_06': 'e06618f0',
  'grow_07': 'f7aa02de',
  'grow_08': '26278690',
  'grow_09': '4d981acb',
  'grow_10': 'c21baf72',
  'grow_11': '2eef0ffc',
  'grow_12': '68eee6cd',
  'grow_13': 'e1742d4b',
  'grow_14': 'fe8980bb',
  'grow_15': 'a604babb',
  'guard_5': '3c00ac54',
  'guildcounterca_si_closed': '80cc27b6',
  'guildcounterca_si_half': 'f341b6bb',
  'holyseedungeonlow': '2cf4a84c',
  'holyseedungeonwhole': '1332518e',
  'idle_00': 'b51b583d',
  'idle_01': 'c974f8a3',
  'idle_02': '73a83b9a',
  'idle_03': '9f7472a0',
  'idle_04': '50915c4e',
  'idle_05': 'eb7ee6bc',
  'idle_06': 'e1aafa7c',
  'idle_07': '412c687f',
  'idle_08': '1218fba0',
  'idle_09': '6ec2d80a',
  'idle_10': '056aea21',
  'idle_11': '9593bac4',
  'idle_12': '7f892326',
  'idle_13': 'ba3a35c2',
  'idle_14': '75e8daa3',
  'idle_15': '683924a2',
  'kidd_ci': 'a4cda953',
  'lake_boathouse_dawn': 'd091353c',
  'lake_boathouse_day': '2295e96e',
  'lake_boathouse_dusk': '29237da4',
  'lake_boathouse_night': '21e6982b',
  'lake_causeway_dawn': '3be463ee',
  'lake_causeway_day': '87b3a0fb',
  'lake_causeway_day_watermask': 'a52ee9ef',
  'lake_causeway_dusk': '8a7735e3',
  'lake_causeway_night': 'a5fae5bb',
  'lake_cave_dawn': '642ce4f3',
  'lake_cave_day': '508157d1',
  'lake_cave_dusk': '68727ea7',
  'lake_cave_night': 'b1f83cb0',
  'lake_deadfall_dawn': 'f8f380d5',
  'lake_deadfall_day': 'e24d972c',
  'lake_deadfall_dusk': '7d5148fe',
  'lake_deadfall_night': '30018dc1',
  'lake_eastshore_dawn': '398c3900',
  'lake_eastshore_day': '733f58e3',
  'lake_eastshore_dusk': '1fc807ea',
  'lake_eastshore_night': 'df50844b',
  'lake_fallbase_dawn': 'c9c5fb74',
  'lake_fallbase_day': '917a24d8',
  'lake_fallbase_day_watermask': 'fe3bb3c0',
  'lake_fallbase_dusk': '5065d57b',
  'lake_fallbase_night': 'ed98c642',
  'lake_grove_dawn': '95456ba0',
  'lake_grove_day': '4a9e4210',
  'lake_grove_dusk': 'de66e0ea',
  'lake_grove_glow_dawn': '52eadc73',
  'lake_grove_glow_day': '2f0ebea6',
  'lake_grove_glow_dusk': 'f7e719a8',
  'lake_grove_glow_night': 'd1dc0d9d',
  'lake_grove_night': '63788f11',
  'lake_inlet_dawn': 'd7280c0b',
  'lake_inlet_day': '2378fc9c',
  'lake_inlet_dusk': '1e0b33d4',
  'lake_inlet_night': '2a756954',
  'lake_northshore_dawn': '177ada00',
  'lake_northshore_day': 'c7176f9a',
  'lake_northshore_dusk': '3ba3ae64',
  'lake_northshore_night': '0193d691',
  'lake_shingle_battle_day': '33eaf4a5',
  'lake_shingle_dawn': '6f86b323',
  'lake_shingle_day': 'f7a4c6c3',
  'lake_shingle_dusk': '73405ee1',
  'lake_shingle_night': '91133f92',
  'laurie_si_bowsweat': 'd9af32d7',
  'laurie_si_cry_closed': '92edefcc',
  'laurie_si_cry_half': '8ed75dac',
  'laurie_si_front_closed': '68837dae',
  'laurie_si_front_half': '5f4f7753',
  'laurie_si_lookaside_closed': '4ec30422',
  'laurie_si_lookaside_half': '7b74d4a2',
  'loneisle_canteen_day': '4ce17ddf',
  'loneisle_chief_dawn': '150e0bbc',
  'loneisle_chief_day': '72423476',
  'loneisle_chief_dusk': '0724b40f',
  'loneisle_chief_night': 'a3759324',
  'loneisle_cliff_dawn': 'ce091a49',
  'loneisle_cliff_day': '8871b16e',
  'loneisle_cliff_dusk': 'b4f7df36',
  'loneisle_cliff_night': '8ed0809e',
  'loneisle_east_dawn': '4dc7f277',
  'loneisle_east_day': '1841cffc',
  'loneisle_east_dusk': '986bcb37',
  'loneisle_east_night': '7ab3745b',
  'loneisle_gunsmith_day': 'a4c56649',
  'loneisle_inn_dawn': 'cf461ca9',
  'loneisle_inn_day': 'a0f72474',
  'loneisle_inn_dusk': 'a26ea8ce',
  'loneisle_lighthouse_dawn': '8e394b03',
  'loneisle_lighthouse_day': '9e9bc5f1',
  'loneisle_lighthouse_dusk': 'b48d7eb5',
  'loneisle_lighthouse_night': 'ca48c72a',
  'loneisle_north_dawn': '1c286e4b',
  'loneisle_north_day': '12e4dd92',
  'loneisle_north_dusk': '949abd11',
  'loneisle_north_night': '317b648d',
  'loneisle_plaza_dawn': 'bb63bf6a',
  'loneisle_plaza_day': 'c20c97a3',
  'loneisle_plaza_dusk': '808e0f2c',
  'loneisle_plaza_night': '4b150f9d',
  'loneisle_slipway_dawn': '8cff87a7',
  'loneisle_slipway_day': '9d4f8914',
  'loneisle_slipway_dusk': 'e92b9992',
  'loneisle_slipway_night': '2f896e86',
  'loneisle_store_day': '7b9604ef',
  'loneisle_west_dawn': 'b8ada836',
  'loneisle_west_day': '8fbfb307',
  'loneisle_west_dusk': 'f92dba21',
  'loneisle_west_night': '8f49d421',
  'loneisle_wild_day': '3f715938',
  'luna_si_angry_closed': 'd9e50e23',
  'luna_si_angry_half': '11449e42',
  'luna_si_front_closed': '92d5ab8f',
  'luna_si_front_half': '820a518a',
  'luna_si_seat_angry': 'a9b48e9c',
  'luna_si_seat_angry_closed': 'fddb4843',
  'luna_si_seat_angry_half': '53ee1bd5',
  'luna_si_seat_hand': 'b16230b4',
  'luna_si_seat_hand_closed': '296e8a30',
  'luna_si_seat_hand_half': '339a6f44',
  'luna_si_seat_lookdown_closed': '32887b63',
  'luna_si_seat_lookdown_half': 'c3362ec8',
  'luna_si_seat_n_closed': '57d5a6af',
  'luna_si_seat_n_half': '8f4c6c67',
  'luna_si_seat_smirk': 'ebd94af4',
  'luna_si_taunt_closed': '7d06df2d',
  'luna_si_taunt_half': '13a82f50',
  'lunaria_si_arm_closed': '2f0bf75e',
  'lunaria_si_arm_half': 'a1db391e',
  'lunariaoffice': '379e7bcb',
  'mage_si_front': '6d3cf63f',
  'man_misha_guards': '5b0d73a9',
  'man_misha_ni': '1d6384ac',
  'man_misha_ni_body': '3063e67c',
  'man_skypirate_3': '33f9a349',
  'man_skypirate_7': '30bf8a26',
  'man_sorana': '11180f49',
  'man_thug_shotgun': '504d26bc',
  'man_thug_squad': 'dfd75032',
  'map_belisar': 'aa8a8214',
  'map_capital': '9b04a6c4',
  'map_northport': '2ef488d7',
  'map_plainsroad': '62fc80b7',
  'map_shinierforest': 'ad99358f',
  'map_tomb': 'cd3c27d3',
  'map_tomb_l1': '4e3e5aa0',
  'map_tomb_l2': '65f4ba57',
  'map_tomb_l3': '1593ff7f',
  'misha_si_back_closed': 'ed84b20f',
  'misha_si_back_half': '3db48266',
  'misha_si_close': '47dd4349',
  'misha_si_closeopen': '102292c5',
  'misha_si_closeopen_closed': '658c29c2',
  'misha_si_closeopen_half': '0379d48b',
  'misha_si_coverface': 'bcf9a94c',
  'misha_si_coverfaceni': 'd2e24e64',
  'misha_si_coverfaceshut': '58da9959',
  'misha_si_draw': '68b1b653',
  'misha_si_draw_closed': 'ff69810f',
  'misha_si_draw_half': '45f86f5a',
  'misha_si_drawopen': '9820e0a3',
  'misha_si_drawopen_closed': '2b167c35',
  'misha_si_drawopen_half': '0af68d79',
  'misha_si_fight_closed': 'a874e63c',
  'misha_si_fight_half': 'caf2160a',
  'misha_si_front_closed': '5345d455',
  'misha_si_front_half': '1eaba805',
  'misha_si_front_te_mask': '39e003fc',
  'misha_si_frontgrit_closed': 'aa4abda2',
  'misha_si_frontgrit_half': '87205976',
  'misha_si_frontopen_closed': 'b1f43c52',
  'misha_si_frontopen_half': '67ac61f0',
  'misha_si_frontshock': '83fbd0fe',
  'misha_si_frontshock_closed': '6aef2a02',
  'misha_si_frontshock_half': '2e3c175f',
  'misha_si_frown': 'b2049866',
  'misha_si_frown_closed': '98d74116',
  'misha_si_frown_half': 'b35eca57',
  'misha_si_frownopen': 'ed089647',
  'misha_si_frownopen_closed': 'e9a5521a',
  'misha_si_frownopen_half': '25133d57',
  'misha_si_guard_closed': '149e8b77',
  'misha_si_guard_half': 'aab11c9f',
  'misha_si_guardopen_closed': 'd8c08525',
  'misha_si_guardopen_half': '662dcc9a',
  'misha_si_ni': '1d6384ac',
  'misha_si_order': '78023185',
  'misha_si_order_closed': 'efdb7d9b',
  'misha_si_order_half': '9395a155',
  'misha_si_salute_closed': 'f638dd36',
  'misha_si_salute_half': '923aea5f',
  'misha_si_saluteopen_closed': '91c350eb',
  'misha_si_saluteopen_half': '3dd88c51',
  'misha_si_side_closed': 'b62b5c2a',
  'misha_si_side_half': 'af9c353d',
  'misha_si_sideopen_closed': 'e97129c5',
  'misha_si_sideopen_half': 'b1609a44',
  'misha_si_stare': '4d8a9846',
  'misha_si_stare_closed': '2e87ff26',
  'misha_si_stare_half': 'f064421c',
  'misha_si_stareopen': '8dc35b0a',
  'misha_si_stareopen_closed': 'b29e5bfe',
  'misha_si_stareopen_half': 'acebb38f',
  'misha_si_talk': 'd6a9b68a',
  'misha_si_talk_closed': '7ca22881',
  'misha_si_talk_half': 'f4ae180c',
  'misha_si_wound': '3a49219d',
  'misha_si_wound_closed': '7871cec2',
  'misha_si_wound_half': 'd345a384',
  'molly_si_ask': '1f0a0416',
  'molly_si_closedtalk': '25e454ad',
  'molly_si_eyesmile': 'b2557878',
  'molly_si_front': '6d2f15f2',
  'molly_si_gossip': 'ec7d0965',
  'molly_si_lookdown': 'ab83b79b',
  'molly_si_order': '3cdf657d',
  'molly_si_serious': '49dc7e15',
  'molly_si_softsmile': '86873b9c',
  'molly_si_stern': '788969f2',
  'molly_si_superior': '4982ed4e',
  'molly_si_surprise': 'f3dfda8c',
  'molly_si_talk': 'e0da83ad',
  'molly_si_think': '0ceca598',
  'molly_si_whisper': '54e5d7b3',
  'mon_arch_warden': '69358667',
  'mon_bear_husk': 'c5b1b887',
  'mon_bear_nightmare': '8b9715dd',
  'mon_beast_altar': '2e3ff58b',
  'mon_beast_organ': '868d4069',
  'mon_beast_reliquary': '9e728c27',
  'mon_beast_shackle': '3f7e0727',
  'mon_bellfounder': '996b6674',
  'mon_candelabra_fiend': 'bedacbdc',
  'mon_canyon_colossus': '20959d9a',
  'mon_chain_hanged': 'dfaaae52',
  'mon_choir_organ': '15a645f4',
  'mon_choir_pale': '177e606d',
  'mon_crypt_centipede': 'd77b735b',
  'mon_crypt_hound': '5d511a2d',
  'mon_dragon_v1_ascendant': 'd30dd2e3',
  'mon_dragon_v1_shackled': '19baca48',
  'mon_gorge_toad': 'fa0dc50f',
  'mon_grave_censer': '853df80f',
  'mon_gravekeeper_crypt': '9b1652d7',
  'mon_gravekeeper_many': 'e64d8c82',
  'mon_gravekeeper_offset': '46c05edc',
  'mon_gravekeeper_seal': 'a94669c5',
  'mon_iron_maiden': 'e0797afd',
  'mon_kneeling_penitent': 'df4ac8d2',
  'mon_natalia': '46dacdbf',
  'mon_ossuary_rats': '7117d6e6',
  'mon_ossuary_wheel': 'afde9cd5',
  'mon_pallid_stag': 'b0bd8089',
  'mon_relic_candlepenitent': 'c5142b92',
  'mon_relic_candletower': 'd3ea7ec1',
  'mon_relic_reassembled': '442fb824',
  'mon_reliquary_hand': '9216bd5c',
  'mon_sarcoph_crawler': '427145a4',
  'mon_sea_coralman': '754847d3',
  'mon_shroud_widow': '7cfbfa40',
  'mon_skull_cairn': 'ee510068',
  'mon_sky_armorcrab': 'b14e80f8',
  'mon_sky_boneray': '534952bb',
  'mon_sky_eelswarm': 'be0d5d2f',
  'mon_sky_eyemoth': '9c313139',
  'mon_sky_gasjelly': '905c019e',
  'mon_sky_mawbat': 'ae6570e7',
  'mon_sky_ribwhale': 'a77e60f0',
  'mon_sky_twinwyvern': '8b23a136',
  'mon_slab_creeper': 'ae03c6f8',
  'mon_spiral_veil': '2418f6c6',
  'mon_stag_nightmare': 'f0940269',
  'mon_stag_rot': '5671f64b',
  'mon_stone_adder': 'e3e8744c',
  'mon_tomb_bear': '532d0a28',
  'mon_tree_dragon_lift_slim': '609e235f',
  'mon_twin_skull_hound': '91ccfda0',
  'mon_uglake_scalewing_side': '940ef26d',
  'mon_uglake_sewnwing_side': '0c5a8285',
  'mon_uglake_shieldscorp_side': '715a495b',
  'mon_uglake_sicklearm_side': '16379145',
  'mon_uglake_swarmling_side': 'c2c3d1f9',
  'mon_uglake_twinhead_side': '24b36d8a',
  'mon_uglake_wallroot_side': 'a123761d',
  'mon_vault_bat': '34f4b298',
  'nemo_si_bore_closed': 'ca06a22e',
  'nemo_si_bore_half': 'a75ee3fe',
  'nemo_si_bye_closed': 'c5cb258f',
  'nemo_si_bye_half': '5ceea4c3',
  'nemo_si_front_closed': 'a3bd5c61',
  'nemo_si_front_half': '32966d66',
  'nemo_si_surprise_closed': '38ca89fa',
  'nemo_si_surprise_half': 'f027c2a4',
  'northport_cemetery_bf': 'efb77048',
  'northport_cemetery_dawn': 'ac2963ce',
  'northport_cemetery_day': '142bf65d',
  'northport_cemetery_dusk': 'b4d29a1a',
  'northport_cemetery_night': 'a5251274',
  'northport_church_dawn': 'b1e8aa0f',
  'northport_church_day': 'a2f1c821',
  'northport_church_dusk': 'e0ce0a3a',
  'northport_church_night': '66423f74',
  'northport_church_ruin': '4f129235',
  'northport_church_ruin_fg': '77ecab6c',
  'northport_cityhall_bf': '20146931',
  'northport_cityhall_dawn': 'ec0a8169',
  'northport_cityhall_day': 'b2eb0bca',
  'northport_cityhall_dusk': 'e5718fa6',
  'northport_cityhall_night': '0d363abc',
  'northport_east_bf': '7e6be207',
  'northport_east_dawn': '4184d14d',
  'northport_east_day': '8ad58794',
  'northport_east_dusk': '6c34d405',
  'northport_east_night': '5e21556b',
  'northport_grocery_bf': '118c701e',
  'northport_grocery_dawn': 'ce09ca00',
  'northport_grocery_day': '9f867ddf',
  'northport_grocery_dusk': '843b6bea',
  'northport_grocery_night': '9c6ed5a1',
  'northport_guild_bf': '2d74102c',
  'northport_guild_dawn': 'cc5ebea6',
  'northport_guild_day': '0dc196f3',
  'northport_guild_dusk': 'ccbda440',
  'northport_guild_night': '7eaceea5',
  'northport_gunstore_bf': 'e1f40e87',
  'northport_gunstore_dawn': '34d746a9',
  'northport_gunstore_day': '6ba34b52',
  'northport_gunstore_dusk': '9107a162',
  'northport_gunstore_night': '2870bb7b',
  'northport_hotel_bf': 'd596ff86',
  'northport_hotel_dawn': '791b1682',
  'northport_hotel_day': '58c868ec',
  'northport_hotel_dusk': '3086b804',
  'northport_hotel_night': 'a77f77e6',
  'northport_hotel_room_dawn': '8dd51c67',
  'northport_hotel_room_dusk': '33018283',
  'northport_hotel_room_night': '4d5a64fa',
  'northport_north_bf': '05af570c',
  'northport_north_dawn': '1cf7d877',
  'northport_north_day': 'f4596d16',
  'northport_north_dusk': '5e0aac69',
  'northport_north_night': 'fd92f3a1',
  'northport_port_bf': '267b9163',
  'northport_port_dawn': 'f23b5116',
  'northport_port_day': 'e7f0010b',
  'northport_port_dusk': '0f62de61',
  'northport_port_night': '8d6ae77f',
  'northport_square_bf': '32008aa6',
  'northport_square_dawn': '46a5cbab',
  'northport_square_day': '37abf264',
  'northport_square_dusk': '4d45fa47',
  'northport_square_night': '1f3de2dd',
  'northport_tavern_bf': '9dac5c03',
  'northport_tavern_dawn': '8a748417',
  'northport_tavern_day': 'cd232c72',
  'northport_tavern_dusk': 'db0c1bb5',
  'northport_tavern_night': '323bda01',
  'northport_west_bf': 'aa758036',
  'northport_west_dawn': '5b001389',
  'northport_west_day': '1cdbfe83',
  'northport_west_dusk': '4ed28e4d',
  'northport_west_night': 'f102dd08',
  'nouvelle_ad_si_coverfacepeek_closed': '1c052f59',
  'nouvelle_ad_si_coverfacepeek_half': '674c994e',
  'nouvelle_ad_si_front_closed': 'f0bad78c',
  'nouvelle_ad_si_front_half': 'cbe132bf',
  'nouvelle_ad_si_help_closed': 'c829b10d',
  'nouvelle_ad_si_help_half': 'b04deb0e',
  'nouvelle_nun_si_front_closed': '18d612d0',
  'nouvelle_nun_si_front_half': 'c6147abd',
  'nouvelle_si_angry': 'f0ab6dac',
  'nouvelle_si_angry_closed': 'b4aa8fb6',
  'nouvelle_si_angry_half': '422cac7c',
  'nouvelle_si_apologize': '674cbeca',
  'nouvelle_si_armcross': '8c2a0c93',
  'nouvelle_si_armcross_closed': 'c7176eb9',
  'nouvelle_si_armcross_half': 'e917bd23',
  'nouvelle_si_blush_closed': '954ec631',
  'nouvelle_si_blush_half': '2013541e',
  'nouvelle_si_bye_closed': '7c546d15',
  'nouvelle_si_bye_half': '9aa3156a',
  'nouvelle_si_coldstare': 'b3d25c77',
  'nouvelle_si_coldstare_closed': '20cddb9c',
  'nouvelle_si_coldstare_half': '79d8acb5',
  'nouvelle_si_covermouth': '6e81bf5c',
  'nouvelle_si_covermouth_closed': '4d45d51e',
  'nouvelle_si_covermouth_half': '766e3ad4',
  'nouvelle_si_cringe_closed': 'da3f6ebe',
  'nouvelle_si_cringe_half': 'b1dbf863',
  'nouvelle_si_cry': 'f417591d',
  'nouvelle_si_cry_closed': 'e433d824',
  'nouvelle_si_cry_half': '999030e7',
  'nouvelle_si_decode_closed': 'b7fdf46c',
  'nouvelle_si_decode_half': '143c01af',
  'nouvelle_si_eat': '4bc6c5cf',
  'nouvelle_si_expain2_closed': '008ea85a',
  'nouvelle_si_expain2_half': 'fccdbc26',
  'nouvelle_si_expain_closed': '6541c8bb',
  'nouvelle_si_expain_half': 'c7c67818',
  'nouvelle_si_expainsweat_closed': 'c1068402',
  'nouvelle_si_expainsweat_half': '4d9209ba',
  'nouvelle_si_front': 'eb1ad716',
  'nouvelle_si_front_closed': '5f0cbb45',
  'nouvelle_si_front_half': '632e60ef',
  'nouvelle_si_front_te_mask': 'c7e60670',
  'nouvelle_si_furious_closed': '80927e92',
  'nouvelle_si_furious_half': 'dc3200f9',
  'nouvelle_si_gossip1': 'fa5646f3',
  'nouvelle_si_gossip1_closed': '72e0aca5',
  'nouvelle_si_gossip1_half': '9d9e396f',
  'nouvelle_si_gossip2_closed': 'cf88ef1c',
  'nouvelle_si_gossip2_half': '640bc045',
  'nouvelle_si_handout': 'cfd114d6',
  'nouvelle_si_handout_closed': '18733602',
  'nouvelle_si_handout_half': '15616c2a',
  'nouvelle_si_happy_closed': '6beef67c',
  'nouvelle_si_happy_half': 'f0529432',
  'nouvelle_si_help_closed': 'b7e26342',
  'nouvelle_si_help_half': '0f0bb37e',
  'nouvelle_si_hungry_closed': '23c6ab90',
  'nouvelle_si_hungry_half': '5a505b61',
  'nouvelle_si_lookaway_closed': 'fdd3542c',
  'nouvelle_si_lookaway_half': '9fae8953',
  'nouvelle_si_lookback_closed': '1bddd76e',
  'nouvelle_si_lookback_half': 'b7e12e7d',
  'nouvelle_si_lookdown': 'd5415b93',
  'nouvelle_si_lookdown_closed': 'af374a8d',
  'nouvelle_si_lookdown_half': 'da2d630e',
  'nouvelle_si_meetagain_closed': '7f3979ff',
  'nouvelle_si_meetagain_half': '8a892329',
  'nouvelle_si_nod': 'fce9cd93',
  'nouvelle_si_point': '41b0b6aa',
  'nouvelle_si_point_closed': 'd553d3ed',
  'nouvelle_si_point_half': '05010457',
  'nouvelle_si_reach': 'ae7a251d',
  'nouvelle_si_reach_closed': '249e7497',
  'nouvelle_si_reach_half': '1da8803f',
  'nouvelle_si_risehand_closed': '89162028',
  'nouvelle_si_risehand_half': 'a4b5b24b',
  'nouvelle_si_run_closed': '04a3aafa',
  'nouvelle_si_run_half': 'd7a3bffa',
  'nouvelle_si_runcry': 'f4a57f27',
  'nouvelle_si_runserious_closed': '3908f208',
  'nouvelle_si_runserious_half': 'b1559abd',
  'nouvelle_si_sad_closed': '3a8501ea',
  'nouvelle_si_sad_half': 'a6cb3017',
  'nouvelle_si_sadsmile_closed': '605ffb15',
  'nouvelle_si_sadsmile_half': 'deec696b',
  'nouvelle_si_sadsmilenoeye': '04a5eb59',
  'nouvelle_si_salute': 'c06bb53a',
  'nouvelle_si_salute_closed': 'c67b60bc',
  'nouvelle_si_salute_half': '9d6c8f35',
  'nouvelle_si_scare2_closed': 'e6c0e51e',
  'nouvelle_si_scare2_half': '91ef0cb7',
  'nouvelle_si_scare_closed': 'fec30f44',
  'nouvelle_si_scare_half': '5e8221cc',
  'nouvelle_si_shock2_closed': 'f308b81e',
  'nouvelle_si_shock2_half': '2c1ca48e',
  'nouvelle_si_shock_closed': 'adfd1695',
  'nouvelle_si_shock_half': '533a064d',
  'nouvelle_si_shy_closed': 'b0c9275f',
  'nouvelle_si_shy_half': '81b02125',
  'nouvelle_si_shycoverpeek_closed': 'bce0e204',
  'nouvelle_si_shycoverpeek_half': '3404a09f',
  'nouvelle_si_side_closed': '18e790a1',
  'nouvelle_si_side_half': '453522ee',
  'nouvelle_si_sigh': '96d6cd1c',
  'nouvelle_si_sleep': '06247c0d',
  'nouvelle_si_sleepy_closed': 'e19387da',
  'nouvelle_si_sleepy_half': '273b7137',
  'nouvelle_si_smug': 'ead192bf',
  'nouvelle_si_smug_closed': 'ea3b5e90',
  'nouvelle_si_smug_half': 'f21a9ffd',
  'nouvelle_si_stare': '748130da',
  'nouvelle_si_stare_closed': '5c6b2099',
  'nouvelle_si_stare_half': 'c351e2c5',
  'nouvelle_si_steady_closed': '4b67cd84',
  'nouvelle_si_steady_half': 'c98cda2a',
  'nouvelle_si_surprise_closed': '7a4d540b',
  'nouvelle_si_surprise_half': '25b98505',
  'nouvelle_si_talk_closed': 'ebf02f33',
  'nouvelle_si_talk_half': '44d42542',
  'nouvelle_si_think_closed': '9ad57f9b',
  'nouvelle_si_think_half': 'd14ddece',
  'nouvelle_si_thinking_closed': 'ce276f93',
  'nouvelle_si_thinking_half': '4f9d7546',
  'nouvelle_si_wave_closed': 'd0475665',
  'nouvelle_si_wave_half': 'a9ea5279',
  'nouvelle_si_wet': 'a3153aed',
  'nouvelle_si_wet_closed': '1a9e2371',
  'nouvelle_si_wet_half': 'b56fe19f',
  'nouvelle_si_whisper_closed': 'f1131c32',
  'nouvelle_si_whisper_half': 'd20a7b57',
  'nouvelle_si_worry_closed': 'ffb9ab80',
  'nouvelle_si_worry_half': 'ee822645',
  'nouvelle_sturm': 'ea6a08c7',
  'npc_ep_si_bounty_closed': 'd9dd5a5f',
  'npc_ep_si_bounty_half': '905958ca',
  'npc_grocer_si_v1_closed': '096f7dd4',
  'npc_grocer_si_v1_half': 'e6f53e26',
  'npc_grocer_si_v2': 'c57d7891',
  'npc_grocer_si_v3': '0198dddd',
  'npc_grocer_si_v3_closed': '0ead8295',
  'npc_grocer_si_v3_half': '5b05dd06',
  'npc_grocer_si_v4': '0871fe0f',
  'npc_grocer_si_v4_closed': '6539d05c',
  'npc_grocer_si_v4_half': '16c5cdf2',
  'npc_grocer_si_v5': 'dcdbff19',
  'npc_grocer_si_v5_closed': '854e9c1d',
  'npc_grocer_si_v5_half': 'e980c768',
  'npc_grocery_si_northport_closed': '268e0e69',
  'npc_grocery_si_northport_half': 'a5c105b9',
  'npc_guildcounter_si_northport': '70fc48d6',
  'npc_guildcounter_si_northport_closed': 'f3fba7d1',
  'npc_guildcounter_si_northport_half': 'faf6eedb',
  'npc_guildcounter_si_northport_te_g0': '66ba009c',
  'npc_guildcounter_si_northport_te_g1': '7a899798',
  'npc_guildcounter_si_northport_te_g2': 'de54dd64',
  'npc_guildcounter_si_v1': 'cb74bb90',
  'npc_guildcounter_si_v1_closed': '195a4036',
  'npc_guildcounter_si_v1_half': '3a8afe8e',
  'npc_guildcounter_si_v3': '34bf88ad',
  'npc_guildcounter_si_v3_closed': '66b5214a',
  'npc_guildcounter_si_v3_half': '54ae1ae8',
  'npc_guildcounter_si_v4': 'e1e14d0f',
  'npc_guildcounter_si_v5': '0bc9f958',
  'npc_gunsmith_si_v1': '0a1369e8',
  'npc_gunsmith_si_v1_closed': 'f11d6571',
  'npc_gunsmith_si_v1_half': '01ead3b4',
  'npc_gunsmith_si_v2': '31a08b56',
  'npc_gunsmith_si_v3': 'f7f416c3',
  'npc_gunsmith_si_v4': 'cbc9fdad',
  'npc_gunsmith_si_v5': '3af0caca',
  'npc_hotel_capital_closed': '924edaa6',
  'npc_hotel_capital_half': 'e026792a',
  'npc_shinier_chief_si_closed': '70316f83',
  'npc_shinier_chief_si_half': '9dbb43c5',
  'npc_shinier_cook_si_closed': '4795231a',
  'npc_shinier_cook_si_half': '8ae3054b',
  'npc_ss_boss_clap_closed': '025be529',
  'npc_ss_boss_clap_half': 'e3865205',
  'npc_ss_cityhall_front': 'e84cc2c7',
  'npc_ss_cityhall_front_closed': 'f92d902c',
  'npc_ss_cityhall_front_half': '6883d1c1',
  'npc_ss_lofa_complain_closed': 'b58ef4ec',
  'npc_ss_lofa_complain_half': '79b4fe67',
  'npc_ss_lofa_cry_closed': '5a987bc4',
  'npc_ss_lofa_cry_half': '3783af8b',
  'npc_ss_lofa_cryhug_closed': '965dd9ea',
  'npc_ss_lofa_cryhug_half': 'fa103e84',
  'npc_ss_lofa_explain': '6df2c36d',
  'npc_ss_lofa_front_closed': '1579ef41',
  'npc_ss_lofa_front_half': '88aeb8b3',
  'npc_ss_lofa_lookaway_closed': '0e4c4779',
  'npc_ss_lofa_lookaway_half': '996fef71',
  'npc_ss_lofa_recall': '984b5754',
  'npc_ss_lofa_talk_closed': '678f585f',
  'npc_ss_lofa_talk_half': 'eed85b6f',
  'npc_ss_loti_ask_closed': 'd8486211',
  'npc_ss_loti_ask_half': '91d2d94e',
  'npc_ss_loti_cry': 'f76eaddc',
  'npc_ss_loti_cry_closed': '8a5327ea',
  'npc_ss_loti_cry_half': '6a7bfcce',
  'npc_ss_loti_give_closed': '496a5c1a',
  'npc_ss_loti_give_half': '9744d3bc',
  'npc_ss_loti_guard_closed': '5efaf47f',
  'npc_ss_loti_guard_half': '1d367b06',
  'npc_ss_loti_happy_closed': 'a4195eae',
  'npc_ss_loti_happy_half': 'f4eb0821',
  'npc_ss_loti_sad_closed': '170fcd48',
  'npc_ss_loti_sad_half': 'd4ba46c5',
  'npc_ss_loti_shock_closed': '40ef1365',
  'npc_ss_loti_shock_half': '7965f080',
  'npc_ss_worker_talk_closed': '2b5cc70d',
  'npc_ss_worker_talk_half': 'e1207d7b',
  'outer_gate_dusk': 'b2b0d68b',
  'outer_river_dusk': '7f16f74f',
  'outer_village_dusk': '6d2b8141',
  'outer_windmill_dusk': '812a89f0',
  'peritunematerial_crisis_loop': 'c8dffe27',
  'pirate_1': 'edfa1663',
  'pirate_3': '488126c6',
  'pirateship_day': '052ea83c',
  'pirateship_dd': 'ba5848b9',
  'pirateship_night': '830e4305',
  'plains_beacon_dawn': 'b7d4c59d',
  'plains_beacon_day': '1f3b499d',
  'plains_beacon_dusk': '4f580188',
  'plains_beacon_night': '2d12b79d',
  'plains_cairn_dawn': '450b7dd0',
  'plains_cairn_day': '743955b5',
  'plains_cairn_dusk': '668c630e',
  'plains_cairn_night': 'c4c3ce09',
  'plains_deadwood_dawn': 'f769e9bc',
  'plains_deadwood_day': '299600d6',
  'plains_deadwood_dusk': '7a1592a4',
  'plains_deadwood_night': '057195d2',
  'plains_entry_dawn': 'b4c5ae3a',
  'plains_entry_day': '3e1476ed',
  'plains_entry_dusk': '3f6aaabf',
  'plains_entry_night': '2003d5bc',
  'plains_gorge_dawn': 'ac68b597',
  'plains_gorge_day': '0a9bf76c',
  'plains_gorge_dusk': 'afc25c73',
  'plains_gorge_night': '6549d390',
  'plains_scree_dawn': '0977f00d',
  'plains_scree_day': '8073ff3a',
  'plains_scree_dusk': 'e636b87b',
  'plains_scree_night': '49916ae5',
  'plains_sea_dawn': 'b37b3d2a',
  'plains_sea_day': '0cd1c888',
  'plains_sea_dusk': '3443d752',
  'plains_sea_night': '972e4b61',
  'plains_stone_dawn': '50be90c5',
  'plains_stone_day': '296be850',
  'plains_stone_dusk': '5f08042e',
  'plains_stone_night': '624f84a9',
  'plains_well_dawn': '99f081c1',
  'plains_well_day': '11440162',
  'plains_well_dusk': '904792f2',
  'plains_well_night': 'e923c2df',
  'plains_windrock_dawn': '6c4cd8bb',
  'plains_windrock_day': '39d9647e',
  'plains_windrock_dusk': 'b716bf79',
  'plains_windrock_night': 'ca9994a8',
  'ravn_bistro': '17edd9b2',
  'ravn_cafe': 'c1dd38e6',
  'ravn_dessert': 'd3b07d9f',
  'ravn_dining_dawn': '56e5a159',
  'ravn_dining_day': '77762872',
  'ravn_dining_dusk': '721bc956',
  'ravn_dining_night': '3f5b2744',
  'ravn_firearm': '4bac0b06',
  'ravn_grocerie': 'ace26229',
  'ravn_guild': '269a0f98',
  'ravn_hotel': 'f5dbdb5d',
  'ravn_library': '001a081f',
  'ravn_lookout_dawn': '7eb928a9',
  'ravn_lookout_day': '268fd245',
  'ravn_lookout_dusk': 'c678dc0d',
  'ravn_lookout_night': '4dc963cd',
  'ravn_midtown_dawn': '4f78c552',
  'ravn_midtown_day': 'a570e93a',
  'ravn_midtown_dusk': 'f98ec309',
  'ravn_midtown_night': 'cb752396',
  'ravn_oldtown_dawn': '2f51a702',
  'ravn_oldtown_day': 'f467ae88',
  'ravn_oldtown_dusk': '852d13f7',
  'ravn_oldtown_night': '0d4534dc',
  'ravn_restaurant': 'f4470235',
  'ravn_square_dawn': '24ec5b24',
  'ravn_square_day': 'f50757c4',
  'ravn_square_dusk': '9fe31ef9',
  'ravn_square_night': '8ec1ff56',
  'ravn_station_dawn': '2ccba4df',
  'ravn_station_day': 'bfeb4c25',
  'ravn_station_dusk': 'b03f06a6',
  'ravn_station_night': '4a9b5656',
  'ravn_uptown_dawn': '0af0e391',
  'ravn_uptown_day': '6ebdee0c',
  'ravn_uptown_dusk': 'a8735174',
  'ravn_uptown_night': '4bc4d449',
  'renna_ad_si_bow': '3135fc88',
  'renna_ad_si_command': '4e9ddbfa',
  'renna_ad_si_command_closed': 'a404d9c4',
  'renna_ad_si_command_half': '43460777',
  'renna_ad_si_commandsoft': '1bd948f4',
  'renna_ad_si_commandsoft_closed': '91a7efa4',
  'renna_ad_si_commandsoft_half': '1b636440',
  'renna_ad_si_front_closed': '12c08a5b',
  'renna_ad_si_front_half': '4c70d50f',
  'renna_ad_si_lookaway': 'eb57314f',
  'renna_ad_si_lookaway_closed': '66468010',
  'renna_ad_si_lookaway_half': '6c4f6c7e',
  'renna_ad_si_remind': '4409cebc',
  'renna_ad_si_remind_closed': '31c68694',
  'renna_ad_si_remind_half': 'f97773b9',
  'renna_ad_si_smile': 'dad01c2a',
  'renna_ad_si_think': '5b5c49da',
  'renna_ad_si_think_closed': '5d8c535b',
  'renna_ad_si_think_half': '148b8b73',
  'renna_ad_si_watch': '783a9cea',
  'renna_ad_si_watch_closed': '9e36b2c7',
  'renna_ad_si_watch_half': '4d4be1e6',
  'renna_ad_si_write': '6fbb019e',
  'renna_ad_si_write_closed': '8fff8f60',
  'renna_ad_si_write_half': '799fb822',
  'renna_si_annoy_closed': 'e6615753',
  'renna_si_annoy_half': '11ac6a2a',
  'renna_si_apologize': '4f46910b',
  'renna_si_apologize_closed': '55e0ecb7',
  'renna_si_apologize_half': 'e75c10d8',
  'renna_si_argue_closed': 'b20b1539',
  'renna_si_argue_half': '50a5184d',
  'renna_si_arguecute_closed': '62959568',
  'renna_si_arguecute_half': 'c79127e5',
  'renna_si_armcross': 'ff5aa880',
  'renna_si_armcross_closed': '33107a89',
  'renna_si_armcross_half': '30d48647',
  'renna_si_ask_closed': '7e513aa8',
  'renna_si_ask_half': '89145314',
  'renna_si_askserious_closed': '1353154d',
  'renna_si_askserious_half': '8dd9f368',
  'renna_si_back': 'ff6b4da3',
  'renna_si_blush_closed': '7353688f',
  'renna_si_blush_half': 'a3150bc9',
  'renna_si_blushangry': 'f9c73fd5',
  'renna_si_blushangry_closed': 'f9591e00',
  'renna_si_blushangry_half': '5a1eb98e',
  'renna_si_callangry_closed': '585cc2ca',
  'renna_si_callangry_half': 'dce01d7f',
  'renna_si_chase2_closed': 'd8553dd9',
  'renna_si_chase2_half': '5397e0ea',
  'renna_si_chase_closed': 'f5e0392a',
  'renna_si_chase_half': '62e8d8d3',
  'renna_si_coldstare': '6c0d2f79',
  'renna_si_coldstare_closed': 'c3bfa757',
  'renna_si_coldstare_half': '783e4ef3',
  'renna_si_command_closed': '5d2a9316',
  'renna_si_command_half': '2e1fc129',
  'renna_si_commandsoft_closed': '2ce19608',
  'renna_si_commandsoft_half': '5a6cdd45',
  'renna_si_covermouth_closed': '89b9ce31',
  'renna_si_covermouth_half': '49a5326f',
  'renna_si_cringe_closed': '42442924',
  'renna_si_cringe_half': 'f9615a9e',
  'renna_si_cry_closed': '0f43d0c5',
  'renna_si_cry_half': '78a35946',
  'renna_si_curious_closed': 'f076cdc6',
  'renna_si_curious_half': 'b708955f',
  'renna_si_determine': '3cadfcd7',
  'renna_si_determine_closed': '5cdbdfed',
  'renna_si_determine_half': '337528ad',
  'renna_si_evaluate_closed': '14070ff8',
  'renna_si_evaluate_half': '2ab0b6b4',
  'renna_si_evaluateclosemouth_closed': '1b4d3bc7',
  'renna_si_evaluateclosemouth_half': '005fac0e',
  'renna_si_front_closed': '35358854',
  'renna_si_front_half': '3d289abf',
  'renna_si_front_te_mask': '63e68d2a',
  'renna_si_handout': '42b42b05',
  'renna_si_handout_closed': '049a9d93',
  'renna_si_handout_half': 'f4288ff0',
  'renna_si_holdfile': 'd5f548b1',
  'renna_si_holdfile_closed': 'f5b42fcc',
  'renna_si_holdfile_half': '799a9129',
  'renna_si_holdnouvelle_closed': '6916e649',
  'renna_si_holdnouvelle_half': 'beb23ca3',
  'renna_si_hug_closed': '06355319',
  'renna_si_hug_half': '3c97f7d4',
  'renna_si_huglookaway_closed': 'c5683d18',
  'renna_si_huglookaway_half': '27211a16',
  'renna_si_hugserious_closed': '04cc2085',
  'renna_si_hugserious_half': '2e0ca5f4',
  'renna_si_hugshock_closed': '1df34b34',
  'renna_si_hugshock_half': 'b6c06786',
  'renna_si_hugtalk2_closed': 'ea58439f',
  'renna_si_hugtalk2_half': '2b180a84',
  'renna_si_hugtalk_closed': '89e80c37',
  'renna_si_hugtalk_half': '2f89559c',
  'renna_si_intense2_closed': '5d825944',
  'renna_si_intense2_half': '28491127',
  'renna_si_intense_closed': 'dabbebea',
  'renna_si_intense_half': '2863f4a6',
  'renna_si_invite_closed': '58b39252',
  'renna_si_invite_half': 'f8ae408b',
  'renna_si_laugh': '376a90e7',
  'renna_si_lookaside': 'ef1b0822',
  'renna_si_lookaside_closed': '36da756b',
  'renna_si_lookaside_half': '405cab47',
  'renna_si_lookaway_closed': '345d416d',
  'renna_si_lookaway_half': 'c13bb2bc',
  'renna_si_lookawaytalk_closed': '1e6aef55',
  'renna_si_lookawaytalk_half': '76d7b019',
  'renna_si_lookdown_closed': 'e1751ecd',
  'renna_si_lookdown_half': '14d10427',
  'renna_si_lookfaropen_closed': '0f8a9bce',
  'renna_si_lookfaropen_half': '5392072e',
  'renna_si_lookup_closed': 'ad411a2b',
  'renna_si_lookup_half': '135f5954',
  'renna_si_meltdowncry_closed': '3fbf1566',
  'renna_si_meltdowncry_half': '38b570ec',
  'renna_si_nod': '14bc1ee3',
  'renna_si_pause_closed': 'b255c093',
  'renna_si_pause_half': '531eee1b',
  'renna_si_pointmap': '447e33de',
  'renna_si_pointmap_closed': 'c23b435d',
  'renna_si_pointmap_half': 'da05e932',
  'renna_si_reach_closed': 'b5e16937',
  'renna_si_reach_half': '4f33966a',
  'renna_si_reachcry_closed': '4297bfc4',
  'renna_si_reachcry_half': '50689eed',
  'renna_si_remind_closed': '82463cef',
  'renna_si_remind_half': '11c3dd8e',
  'renna_si_run_closed': '7eebf028',
  'renna_si_run_half': '8914ff29',
  'renna_si_sad_closed': '3f47aae9',
  'renna_si_sad_half': '03cc3b7c',
  'renna_si_salute': '27a9cc02',
  'renna_si_salute_closed': '5970c693',
  'renna_si_salute_half': '99218308',
  'renna_si_scare_closed': '295f3185',
  'renna_si_scare_half': 'd7496662',
  'renna_si_scarejump_closed': '325f405c',
  'renna_si_scarejump_half': 'ba14f2ac',
  'renna_si_scream': 'be6be86a',
  'renna_si_shock_closed': 'f289dc39',
  'renna_si_shock_half': '6726c36d',
  'renna_si_shockcalm_closed': '8332ceff',
  'renna_si_shockcalm_half': 'a4d492bd',
  'renna_si_shockopen_closed': 'a3638ff6',
  'renna_si_shockopen_half': 'b5cece7b',
  'renna_si_shockopen_tr_fill': '1416011e',
  'renna_si_shockopen_tr_iris': '5b7bea38',
  'renna_si_shockopen_tr_mask': 'a4c4e93e',
  'renna_si_shout_closed': 'fc2dd3cd',
  'renna_si_shout_half': '8b6ce3aa',
  'renna_si_side': '651c4bb5',
  'renna_si_side_closed': '04411f72',
  'renna_si_side_half': '8d67bded',
  'renna_si_sipdrink': '97a08595',
  'renna_si_sipdrink_closed': '5c2c4fdb',
  'renna_si_sipdrink_half': '0911b2a4',
  'renna_si_sleepdesk': 'a00b2045',
  'renna_si_smilesoft': 'd679a125',
  'renna_si_smilesoft_closed': '78bc7e87',
  'renna_si_smilesoft_half': '9df0ab02',
  'renna_si_stare_closed': '31d5a503',
  'renna_si_stare_half': '0c669dfd',
  'renna_si_surprise_closed': 'e7071260',
  'renna_si_surprise_half': 'e47740b2',
  'renna_si_surprised_closed': '9175103a',
  'renna_si_surprised_half': '72f11775',
  'renna_si_talkserious_closed': '6a378857',
  'renna_si_talkserious_half': '4b2977c8',
  'renna_si_talkwork_closed': 'ad843798',
  'renna_si_talkwork_half': '39a3341b',
  'renna_si_think_closed': '1bfa3eca',
  'renna_si_think_half': '53784ef3',
  'renna_si_unbraid_closed': '72cc6563',
  'renna_si_unbraid_half': 'adff2938',
  'renna_si_upset_closed': '277197f9',
  'renna_si_upset_half': '8a2d6936',
  'renna_si_upsetstare_closed': '53b14352',
  'renna_si_upsetstare_half': '29378841',
  'renna_si_watch_closed': '176328d9',
  'renna_si_watch_half': 'fdff9d56',
  'renna_si_whisper': '7f5b08ec',
  'renna_si_whisper_closed': '66c74903',
  'renna_si_whisper_half': '6b883499',
  'renna_si_worry_closed': 'bbaff461',
  'renna_si_worry_half': 'fae91ee3',
  'renna_si_write_closed': '6bfddf7b',
  'renna_si_write_half': '3637c074',
  'rennasorana_si_annoyedc_closed': 'ba228e10',
  'rennasorana_si_annoyedc_half': '8b73acc5',
  'rennasorana_si_annoyedd_closed': '8aaead36',
  'rennasorana_si_annoyedd_half': '3a63b8ef',
  'ruins_flooded': '20c751ee',
  'ruins_guardians': '3258ad58',
  'ruins_muralgallery': 'cdb65cc7',
  'ruins_observatory_dawn': 'fa342c0e',
  'ruins_observatory_day': 'ff52ed0c',
  'ruins_observatory_dusk': '679e620d',
  'ruins_observatory_night': '29f5eac6',
  'ruins_pillarhall_dawn': '4a2b8087',
  'ruins_pillarhall_day': '3e605162',
  'ruins_pillarhall_dusk': '011ad64d',
  'ruins_pillarhall_night': '3b6305a6',
  'ruins_ritual': '3f95e404',
  'ruins_rotunda_dawn': '2e222818',
  'ruins_rotunda_day': 'e72126ab',
  'ruins_rotunda_dusk': '02cdeafc',
  'ruins_rotunda_night': '49fa80f2',
  'ruins_sarcophagus_dawn': 'b0fba0d1',
  'ruins_sarcophagus_day': 'f5ef2f7e',
  'ruins_sarcophagus_dusk': '6c0b7cc8',
  'ruins_sarcophagus_night': '3e3d19e4',
  'ruins_shinier_antechamber_dawn': '90895990',
  'ruins_shinier_antechamber_day': '90895990',
  'ruins_shinier_antechamber_dusk': 'ba488ca4',
  'ruins_shinier_antechamber_night': '1d4b3793',
  'ruins_shinier_brazier': '8a56a971',
  'ruins_shinier_bridge': 'f887d4e6',
  'ruins_shinier_bridgeopen': 'a42ffcdd',
  'ruins_shinier_catacomb': '70d8beba',
  'ruins_shinier_collapsed_dawn': '4029a9d7',
  'ruins_shinier_collapsed_day': '4e98c83d',
  'ruins_shinier_collapsed_dusk': '138b7e04',
  'ruins_shinier_collapsed_night': 'c65edd52',
  'ruins_shinier_colossus': '19856d3d',
  'ruins_shinier_corridora_dawn': '8589c322',
  'ruins_shinier_corridora_day': '20d773fb',
  'ruins_shinier_corridora_dusk': '58b82f27',
  'ruins_shinier_corridora_night': '6be7ecde',
  'ruins_shinier_corridorb_dawn': '938fb9ed',
  'ruins_shinier_corridorb_day': '81939d75',
  'ruins_shinier_corridorb_dusk': 'b0c2aa0d',
  'ruins_shinier_corridorb_night': 'ea87f2ce',
  'ruins_shinier_crossway_dawn': 'f37f8dee',
  'ruins_shinier_crossway_day': '53ae9519',
  'ruins_shinier_crossway_dusk': 'eede360a',
  'ruins_shinier_crossway_night': '32e2de88',
  'ruins_shinier_darkbridge': '829e3e0d',
  'ruins_shinier_deepaltar': '1be2bba4',
  'ruins_shinier_deepaltaractive': 'd74f164e',
  'ruins_shinier_deepspring': '197207d2',
  'ruins_shinier_entrance': '80e79f66',
  'ruins_shinier_entrance_dawn': '5e53eaed',
  'ruins_shinier_entrance_day': '80e79f66',
  'ruins_shinier_entrance_dusk': '9985afdb',
  'ruins_shinier_entrance_night': '11de2b79',
  'ruins_shinier_hollow': 'aa34019a',
  'ruins_shinier_machine': '0768a7c5',
  'ruins_shinier_mosschamber': '24afe770',
  'ruins_shinier_mural': 'd3bab66b',
  'ruins_shinier_prison': 'bb7e1e1e',
  'ruins_shinier_rift': '54c57b63',
  'ruins_shinier_stairdeep': '4e3f80ef',
  'ruins_shinier_stairup': 'c36aa203',
  'ruins_shinier_well': 'b18a6e76',
  'ruins_spring_dawn': 'aa557966',
  'ruins_spring_day': 'e3ad3ab9',
  'ruins_spring_dusk': 'e80684c8',
  'ruins_spring_night': 'b2e0baff',
  'ruins_stairdown_dawn': '65555b16',
  'ruins_stairdown_day': '5f855d8c',
  'ruins_stairdown_dusk': '99623d5f',
  'ruins_stairdown_night': '8148a3b6',
  'ruins_throne_dawn': '1cae09bc',
  'ruins_throne_day': 'b193bbb0',
  'ruins_throne_dusk': '14873d42',
  'ruins_throne_night': '6b89c210',
  'ruins_vault_dawn': '80738919',
  'ruins_vault_day': 'b4e5db99',
  'ruins_vault_dusk': 'f650aec8',
  'ruins_vault_night': '3c27c264',
  'saint_gt_ci': '2c191ece',
  'saint_tr_ci': '1f885777',
  'se_brt_clash1': '1b4e028c',
  'se_brt_clash2': '1a294a3b',
  'se_brt_clash3': '92f09b4f',
  'se_brt_clash4': '32348973',
  'se_bulletsfly1': '7a3f47e9',
  'se_bulletsfly2': '0cf50f26',
  'se_bulletsfly3': '2cb3b08e',
  'se_bulletsfly4': '22517956',
  'se_enemy_beast01': 'fa664115',
  'se_enemy_beast02': '1ca22f42',
  'se_enemy_dagger': '608c768c',
  'se_enemy_trainee_appear': '6bcc56a2',
  'se_enemy_trainee_atk': '1e81c047',
  'se_rockimpact': 'd2a1f043',
  'se_steps': 'd271dff8',
  'se_stepsbig': 'c1670181',
  'se_waterfall': '8db65283',
  'se_weapon_cannon': '5faf9cfe',
  'se_weapon_heavygun': '35919155',
  'sentouinstall': '91035904',
  'serpent_day': '8b55f618',
  'serpent_dd': '7574b2ec',
  'serpent_night': '720cc1c8',
  'shinier_altar_dawn': '2dd038e3',
  'shinier_altar_day': '6e8c0b01',
  'shinier_altar_dusk': 'f9cdcda0',
  'shinier_altar_night': '7d8f81f5',
  'shinier_chiefhouse_dawn': '1bf14d31',
  'shinier_chiefhouse_day': 'b1f3bf21',
  'shinier_chiefhouse_dusk': 'c4a0d37e',
  'shinier_chiefhouse_night': '028f574f',
  'shinier_east_dawn': '9545fcae',
  'shinier_east_day': '5eb83de5',
  'shinier_east_dusk': 'a4230b76',
  'shinier_east_night': 'de8ad110',
  'shinier_grocery_dawn': '20ab91e0',
  'shinier_grocery_day': 'cf62ebed',
  'shinier_grocery_dusk': '21f3ad2f',
  'shinier_grocery_night': 'ede6bcaa',
  'shinier_huntercabin_dawn': '6045ac81',
  'shinier_huntercabin_day': '62d239c7',
  'shinier_huntercabin_dusk': '1fe5741b',
  'shinier_huntercabin_night': 'b23b15ba',
  'shinier_lakeside_dawn': '5a1c5945',
  'shinier_lakeside_day': '2f4eeab1',
  'shinier_lakeside_dusk': '2eb08ed8',
  'shinier_lakeside_night': '9f07b193',
  'shinier_north_dawn': '3d4682b9',
  'shinier_north_day': 'b0ce1820',
  'shinier_north_dusk': '9996367a',
  'shinier_north_night': 'df858512',
  'shinier_plaza_dawn': 'dfb99d47',
  'shinier_plaza_day': 'd9a52e3f',
  'shinier_plaza_dusk': 'bf2ff0d4',
  'shinier_plaza_night': '7dac1bb1',
  'shinier_restaurant_dawn': '81c9bde2',
  'shinier_restaurant_day': '5cf5cc6a',
  'shinier_restaurant_dusk': '726e2010',
  'shinier_restaurant_night': '521ee621',
  'shinier_soranahouse_dawn': '73c7e7c7',
  'shinier_soranahouse_day': '0878b05f',
  'shinier_soranahouse_dusk': '82e23f61',
  'shinier_soranahouse_night': 'd8a93b99',
  'shinier_west_dawn': 'd472eec6',
  'shinier_west_day': '58c5f9b4',
  'shinier_west_dusk': '95edcfc6',
  'shinier_west_night': 'ff1681c6',
  'shinier_wilds_dawn': '63bb027b',
  'shinier_wilds_day': '1ab87c53',
  'shinier_wilds_dusk': '3855c28e',
  'shinier_wilds_night': '596f52df',
  'shinier_workshop_dawn': '228014b8',
  'shinier_workshop_day': '6705d763',
  'shinier_workshop_dusk': '06599033',
  'shroud_strip': '7ae507bf',
  'sky_cirrus_dawn': 'e3fce9fa',
  'sky_cirrus_day': '6bfa8f79',
  'sky_cirrus_day_l0_far': 'edc393a6',
  'sky_cirrus_day_l1_mid': '4bb52692',
  'sky_cirrus_day_l2_near': '3dc0a677',
  'sky_cirrus_dusk': '87656312',
  'sky_cirrus_night': '5dea8ef9',
  'sky_cumulus_dawn': '8d5eb6bc',
  'sky_cumulus_day': 'b1fbb690',
  'sky_cumulus_day_l0_far': 'cc4c2904',
  'sky_cumulus_day_l1_mid': '138d532a',
  'sky_cumulus_day_l2_near': '4ee9b4ce',
  'sky_cumulus_dusk': 'ab4013fb',
  'sky_cumulus_night': '6d1d290f',
  'sky_towers': '39650fc9',
  'sky_towers_dawn': '81ea7dd4',
  'sky_towers_day': '3ad12a94',
  'sky_towers_dusk': 'f9886131',
  'sky_towers_l0_far': '90c56c33',
  'sky_towers_l1_mid': 'c4ea05d8',
  'sky_towers_l2_near': 'b464572c',
  'sky_towers_moon': 'b91ab87b',
  'sky_towers_night': '39650fc9',
  'sofia_bar_day': 'b9b99279',
  'sofia_bar_dusk': '5803898f',
  'sofia_bar_night': '97bc12ce',
  'sofia_bistro': '375b0067',
  'sofia_church': 'b34879cb',
  'sofia_cityhall': '32b4b6c7',
  'sofia_cityhall_in': '760d1cfe',
  'sofia_dock': '4b5efa65',
  'sofia_downtown': 'a317d24d',
  'sofia_firearm': 'a335ca87',
  'sofia_grocerie': 'b1908953',
  'sofia_guild': '42e6141e',
  'sofia_hotel': '5330bb3e',
  'sofia_inn_dawn': '11a496c4',
  'sofia_inn_day': '4c44428a',
  'sofia_inn_dusk': 'b59c56e2',
  'sofia_inn_night': '6549d626',
  'sofia_midtown': '4dab3551',
  'sofia_restaurant': '004675e7',
  'sofia_slum': '0c506e00',
  'sofia_square': '9db3a56d',
  'sofia_uptown': 'be92aebc',
  'sofiaout_avenue': '70842f84',
  'sofiaout_backhall': 'd096256c',
  'sofiaout_carriage': '77d16844',
  'sofiaout_cellar': 'bb635668',
  'sofiaout_forecourt': '8d10c46b',
  'sofiaout_hall': '2973e9f3',
  'sofiaout_lodge': '15afb13d',
  'sofiaout_road': 'c8702bd8',
  'sofiaout_salon': '43acbbe8',
  'sofiaout_terrace': '507dec39',
  'sorana_ad_si_amaze_closed': '68b98661',
  'sorana_ad_si_amaze_half': 'aa4b93e7',
  'sorana_ad_si_battlecry_closed': '690e11f1',
  'sorana_ad_si_battlecry_half': '1ccb6c79',
  'sorana_ad_si_battlecrylookaside_closed': '546b1554',
  'sorana_ad_si_battlecrylookaside_half': '10b99375',
  'sorana_ad_si_front': '20880b1e',
  'sorana_ad_si_front_closed': '1a513cf0',
  'sorana_ad_si_front_half': '2b24de4f',
  'sorana_ad_si_furious_closed': 'de6204b8',
  'sorana_ad_si_furious_half': 'dff42b74',
  'sorana_ad_si_guardtalk_closed': '94b5b686',
  'sorana_ad_si_guardtalk_half': '7e09202e',
  'sorana_ad_si_ready_closed': 'f9521099',
  'sorana_ad_si_ready_half': '3776dc9f',
  'sorana_ad_si_smile_closed': '0c5fe5b7',
  'sorana_ad_si_smile_half': '52a1dc44',
  'sorana_ad_si_smirk_closed': '3c9b6ea7',
  'sorana_ad_si_smirk_half': '32e4a87d',
  'sorana_ad_si_surprise_closed': 'db241cdb',
  'sorana_ad_si_surprise_half': '1f98bc2b',
  'sorana_ad_si_tease_closed': '449f651c',
  'sorana_ad_si_tease_half': '745ea99f',
  'sorana_battle_bg_v3_sky': '137fbe72',
  'sorana_si_amaze': '785ff8ea',
  'sorana_si_amaze_closed': '4f474001',
  'sorana_si_amaze_half': '7d5cd1ed',
  'sorana_si_angry': '0224ab8c',
  'sorana_si_angry_closed': 'a648e33f',
  'sorana_si_angry_half': 'b40e107a',
  'sorana_si_armcross': 'c6e3937f',
  'sorana_si_armcross_closed': '9d637ca5',
  'sorana_si_armcross_half': 'bac88047',
  'sorana_si_back': '3ce461d5',
  'sorana_si_battlecry': '13d82475',
  'sorana_si_battlecry_closed': '0f967bfc',
  'sorana_si_battlecry_half': '590b4444',
  'sorana_si_battlecrylook_closed': '90bea674',
  'sorana_si_battlecrylook_half': 'd38f1086',
  'sorana_si_battlecrylookaside_closed': '66f0ac49',
  'sorana_si_battlecrylookaside_half': 'd5a03ad7',
  'sorana_si_battlecrylookserious_closed': 'c0d0b165',
  'sorana_si_battlecrylookserious_half': '3da59cd7',
  'sorana_si_battlecrylookup_closed': '77275bb0',
  'sorana_si_battlecrylookup_half': 'e569d859',
  'sorana_si_battlecryserious_closed': 'c9d8c811',
  'sorana_si_battlecryserious_half': '0eaa882e',
  'sorana_si_blush': 'c185eb59',
  'sorana_si_blush_closed': 'da2b84bb',
  'sorana_si_blush_half': 'b268a152',
  'sorana_si_carrynouvellejealous': 'a80a5a30',
  'sorana_si_carrynouvellescream_closed': 'da526467',
  'sorana_si_carrynouvellescream_half': 'af171a50',
  'sorana_si_carrynouvelleshock': '523306f9',
  'sorana_si_carrynouvelleshock2_closed': 'e29c041a',
  'sorana_si_carrynouvelleshock2_half': '6866572f',
  'sorana_si_carrynouvellesmirk_closed': '94d0d867',
  'sorana_si_carrynouvellesmirk_half': 'a420246f',
  'sorana_si_confuse': '035963ac',
  'sorana_si_confuse_closed': '2c81bb10',
  'sorana_si_confuse_half': '8b1631f2',
  'sorana_si_cringe': '2304c98c',
  'sorana_si_cringe_closed': 'f3f840ba',
  'sorana_si_cringe_half': '13bbb7bd',
  'sorana_si_cry': '2d8d6fa3',
  'sorana_si_cry_closed': '24cb6dbe',
  'sorana_si_cry_half': '0d81cdeb',
  'sorana_si_crybig': '803e1af1',
  'sorana_si_determine': '48e30a47',
  'sorana_si_determine_closed': '8939a395',
  'sorana_si_determine_half': '0185c458',
  'sorana_si_die': '1bb0c105',
  'sorana_si_drink': '00f11fc3',
  'sorana_si_eat': '135f3f55',
  'sorana_si_embarrass': '4b2fec64',
  'sorana_si_excite2': '9326f8b8',
  'sorana_si_excite2_closed': '63319cf6',
  'sorana_si_excite2_half': '176c2ff0',
  'sorana_si_exhaust': '6690041f',
  'sorana_si_front': 'c4629a3a',
  'sorana_si_front_closed': '2865fe40',
  'sorana_si_front_half': '98759a0e',
  'sorana_si_furious_closed': 'd6c84dc4',
  'sorana_si_furious_half': '39f8cd7e',
  'sorana_si_furiousq': '11907382',
  'sorana_si_guard': 'e18306d1',
  'sorana_si_guard_closed': 'cf8f7d96',
  'sorana_si_guard_half': 'dc40d60f',
  'sorana_si_guardgrimace': '0a88b738',
  'sorana_si_guardtalk': '415fd57d',
  'sorana_si_guardtalk_closed': 'fe1d753c',
  'sorana_si_guardtalk_half': '1a94015d',
  'sorana_si_guardthink': 'eeda0c67',
  'sorana_si_hug': '7bbdeb5c',
  'sorana_si_hug_closed': '163b6f73',
  'sorana_si_hug_half': '8d8c8936',
  'sorana_si_idea': '743e875c',
  'sorana_si_ideasmile_closed': 'd93480d9',
  'sorana_si_ideasmile_half': 'fd5d99ec',
  'sorana_si_lauaghbig': '4012b7ec',
  'sorana_si_laugh': '2641bdd1',
  'sorana_si_lookaway': '153b094e',
  'sorana_si_lookaway_closed': 'cff9f2ef',
  'sorana_si_lookaway_half': 'c3f69f32',
  'sorana_si_lookawayupset_closed': '61a7d7d6',
  'sorana_si_lookawayupset_half': '6e7786b3',
  'sorana_si_nod': '619e6ebc',
  'sorana_si_panic': '13cf60c2',
  'sorana_si_panic_closed': 'e4a578cf',
  'sorana_si_panic_half': '7cec7468',
  'sorana_si_point': '0e7575dd',
  'sorana_si_point_closed': 'e95103c8',
  'sorana_si_point_half': '12aaeaf7',
  'sorana_si_q': '6c376662',
  'sorana_si_q_closed': '0734f3ae',
  'sorana_si_q_half': 'b20084d8',
  'sorana_si_read': 'bc4b1f6e',
  'sorana_si_read_closed': '00fc14a4',
  'sorana_si_read_half': '4a1144c5',
  'sorana_si_readconfuse': 'c3fc845f',
  'sorana_si_readconfuse_closed': 'd3b67077',
  'sorana_si_readconfuse_half': 'bd6be7b4',
  'sorana_si_readhappy': 'fe2488cf',
  'sorana_si_readsad': 'd8bfd951',
  'sorana_si_readsad_closed': '443eba62',
  'sorana_si_readsad_half': 'db08632d',
  'sorana_si_readshock': '480b822b',
  'sorana_si_readshock_closed': '3ce0811e',
  'sorana_si_readshock_half': '022e1775',
  'sorana_si_ready': '03ede89c',
  'sorana_si_readysmile': '205d5df6',
  'sorana_si_relief': 'b3419e81',
  'sorana_si_remind': 'ecad11dc',
  'sorana_si_remind_closed': '023aed21',
  'sorana_si_remind_half': 'ba0967ec',
  'sorana_si_sad': 'c1b7aeae',
  'sorana_si_sad_closed': 'db3896a1',
  'sorana_si_sad_half': '55ac7325',
  'sorana_si_salute': '83e6ced4',
  'sorana_si_scare': '0b58b11b',
  'sorana_si_scare_closed': 'f800af8b',
  'sorana_si_scare_half': '5f308e4c',
  'sorana_si_serious': '8120a7e9',
  'sorana_si_serious_closed': '7af30ccf',
  'sorana_si_serious_half': '792d7a24',
  'sorana_si_shy': 'a92e42c1',
  'sorana_si_shy_closed': 'ed43a2aa',
  'sorana_si_shy_half': 'eab9b148',
  'sorana_si_side': '5e97123e',
  'sorana_si_side_closed': '018465c0',
  'sorana_si_side_half': 'f800a91c',
  'sorana_si_side_te_mask': '80cdb1e4',
  'sorana_si_sleep': 'de017c28',
  'sorana_si_smile': '428a5d04',
  'sorana_si_smile_closed': '6b035b6e',
  'sorana_si_smile_half': 'aa5c22ea',
  'sorana_si_smirk': '27484329',
  'sorana_si_smirk_closed': '082bd701',
  'sorana_si_smirk_half': '58c8cc2b',
  'sorana_si_sorry': 'ab94f657',
  'sorana_si_stare': '6b3a1691',
  'sorana_si_stare_closed': '85763c99',
  'sorana_si_stare_half': 'be2454bf',
  'sorana_si_surprise': '2d1b7286',
  'sorana_si_surprise_closed': '395931eb',
  'sorana_si_surprise_half': '79f33c64',
  'sorana_si_talk': 'a8b9c3d4',
  'sorana_si_talk_closed': '3f44a436',
  'sorana_si_talk_half': '207c2f22',
  'sorana_si_talksmile_closed': 'deb7a2e6',
  'sorana_si_talksmile_half': 'facdd7be',
  'sorana_si_taunt_closed': '1f4a7a74',
  'sorana_si_taunt_half': 'a3eb4601',
  'sorana_si_tease': 'd54788f0',
  'sorana_si_tease_closed': '40c95d8f',
  'sorana_si_tease_half': 'ebaefdfb',
  'sorana_si_think': '60fe8a2c',
  'sorana_si_think_closed': 'c21867ce',
  'sorana_si_think_half': '304164a2',
  'sorana_si_tire': 'c8315709',
  'sorana_si_upset': '72a164d8',
  'sorana_si_upset_closed': '96b42fe5',
  'sorana_si_upset_half': '357eb617',
  'sorana_si_watch': '662a12d0',
  'sorana_si_watch_closed': '172c99ed',
  'sorana_si_watch_half': '8497f1ac',
  'sorana_si_wave': '9d90ee30',
  'sorana_si_whisper': '5a9fa56c',
  'sorana_si_whisper_closed': 'be88afe5',
  'sorana_si_whisper_half': '23f53d5d',
  'sorana_si_worry': '5cab263e',
  'sorana_si_worry_closed': 'a581baf1',
  'sorana_si_worry_half': 'bbdf7e79',
  'soranaanya_si_backcarry_closed': '3da55dcb',
  'soranaanya_si_backcarry_half': 'b3d81b89',
  'ssophia_si_manu_complain': '9ee1a687',
  'switch_hyper': 'be7a804d',
  'switch_mg': 'a7138df0',
  'switch_split': 'e5e02408',
  'theclaws': '0e70c2c5',
  'tomb_adit': '29775dc8',
  'tomb_aislew': 'dbd4753b',
  'tomb_ambulatory': 'c90353d8',
  'tomb_apse_dawn': '15c31db5',
  'tomb_apse_day': '204e0c11',
  'tomb_apse_dusk': '1b8b5c85',
  'tomb_apse_night': 'b00fb38c',
  'tomb_ashpit': 'c9230f85',
  'tomb_bonepit': 'c7dfbae3',
  'tomb_brokenhall': 'd8d122b1',
  'tomb_censerroom': 'c4bed3ac',
  'tomb_chantry': 'e3fa8561',
  'tomb_chapel': 'c4dd49da',
  'tomb_charnel': 'f0db50a8',
  'tomb_chimney': 'aae55383',
  'tomb_cistern': 'cd69491f',
  'tomb_cloister': '09325139',
  'tomb_colonnade': '29252248',
  'tomb_confessio': '03105e08',
  'tomb_corr2': 'a4564d83',
  'tomb_crossing': '9ab943dd',
  'tomb_crossvault': '5ceb47a2',
  'tomb_crypt': 'a0e9af58',
  'tomb_crypta': '4e6d6bce',
  'tomb_cryptwalk': '6de0821b',
  'tomb_deepwalk': '86f379d1',
  'tomb_falsestair': '1db1e7e6',
  'tomb_gallery3': '0fcc1822',
  'tomb_gate_dawn': 'a2b22336',
  'tomb_gate_day': 'e29c2514',
  'tomb_gate_dusk': '2b7f1188',
  'tomb_gate_night': '25d5f4d4',
  'tomb_gate_sealed_dawn': '3cd3a911',
  'tomb_gate_sealed_day': '4f94ad93',
  'tomb_gate_sealed_dusk': '74aba50f',
  'tomb_gate_sealed_night': '62d7768d',
  'tomb_graveldrop': '8adde76b',
  'tomb_hall2': '9a8d56de',
  'tomb_kiln': 'f6277e0e',
  'tomb_landing2': 'fa1bca05',
  'tomb_landing3': 'dbb2a857',
  'tomb_lapidarium': 'afa71b7f',
  'tomb_lowaltar': 'c9a73dc2',
  'tomb_lowaltar_off': '52d35f3b',
  'tomb_mason': '9b309f6f',
  'tomb_masonhall': '8cfe6dc3',
  'tomb_mudpit': '3c65e5d5',
  'tomb_nave': '045dccc9',
  'tomb_nichehall': 'e28f41a3',
  'tomb_nitrepit': '4b4d07f5',
  'tomb_ossuary': '75a897ea',
  'tomb_ossuary2': 'e43bb86d',
  'tomb_ossuarya': 'cdc4d76b',
  'tomb_reliquary': 'e7bdc789',
  'tomb_rotunda': '39758a63',
  'tomb_rubble': 'bd595b05',
  'tomb_sacristy': '363869eb',
  'tomb_saltroom': '5008ca3b',
  'tomb_sarce': 'f719a802',
  'tomb_scriptorium': 'd2261d25',
  'tomb_shaft': 'ee214f69',
  'tomb_stair1': '1aefc265',
  'tomb_stair2': '53975073',
  'tomb_sump': '9acbe389',
  'tomb_sunkhall': '20e5f9b7',
  'tomb_tombniche': '8f58996b',
  'tomb_toolniche': 'a9afddab',
  'tomb_urnvault': '07c34e97',
  'tomb_vaultw': '0cf069a8',
  'tomb_vestibule': 'f27e9c92',
  'tomb_waterstair': '5ee26f62',
  'tomb_wellyard': 'fe37cc69',
  'torsten_si_back': 'a56f91a6',
  'uc_near_trunk_a': 'c342e024',
  'uc_near_trunk_b': '6822ab4d',
  'uc_room_11': '7aa450ce',
  'uc_room_12': '9afb0f63',
  'uc_room_12_t0': '4500e88c',
  'uc_room_12_t1': 'c41258ad',
  'uc_room_12_t2': '9f876b8b',
  'uc_room_12_t3': '15d5ef7e',
  'uc_room_12_t4': 'f55c784a',
  'uc_room_12_t5': '1dab1261',
  'uc_room_12_t6': '197d14fc',
  'uc_room_12_t7': '9106f3df',
  'uc_room_14': '95020df0',
  'uc_room_16': '0b0d240f',
  'uc_room_16_t0': '44263675',
  'uc_room_16_t1': '75a7d74f',
  'uc_room_16_t2': 'eac1befe',
  'uc_room_16_t3': '570be9ff',
  'uc_room_16_t4': '444262b5',
  'uc_room_16_t5': '2e992819',
  'uc_room_16_t6': '3f35bacc',
  'uc_room_16_t7': '628adca6',
  'uc_room_17': 'd97b036f',
  'uc_room_17_t0': 'bba0142c',
  'uc_room_17_t1': '45503801',
  'uc_room_17_t2': '8d48bce7',
  'uc_room_17_t3': '1e465346',
  'uc_room_17_t4': '12b7befd',
  'uc_room_17_t5': '855d452d',
  'uc_room_17_t6': 'fdb1f401',
  'uc_room_17_t7': '3869a9c6',
  'uc_room_2': '71720b76',
  'uc_room_3': '6d565775',
  'uc_room_4': 'c70908fb',
  'uc_room_5': '70c5268d',
  'uc_room_5_t0': 'd2e4e08b',
  'uc_room_5_t1': '9dbb8e6d',
  'uc_room_5_t2': '4b8abd14',
  'uc_room_5_t3': '56710561',
  'uc_room_5_t4': '39a0f53a',
  'uc_room_5_t5': '56af6ab3',
  'uc_room_5_t6': '19a5e751',
  'uc_room_5_t7': '28a5e968',
  'uc_room_6': '0adde34e',
  'uc_room_7': '43d4d65d',
  'uc_room_7_t0': 'da8ede6b',
  'uc_room_7_t1': '12f6d28b',
  'uc_room_7_t2': '8635c3b8',
  'uc_room_7_t3': '368e4d0a',
  'uc_room_7_t4': '414a469a',
  'uc_room_7_t5': '89e55c21',
  'uc_room_7_t6': '3e08cc8c',
  'uc_room_7_t7': 'c99defa2',
  'uc_room_8': '62b9efe0',
  'uc_room_9': 'bb66575e',
  'uc_water_12': '6ee90bdf',
  'varn_bistro': '17edd9b2',
  'varn_cafe': 'c1dd38e6',
  'varn_church_dawn': 'd88dcb6c',
  'varn_church_day': '2240e73a',
  'varn_church_dusk': 'a739c987',
  'varn_church_night': '260b112a',
  'varn_dessert': 'd3b07d9f',
  'varn_dining_dawn': '56e5a159',
  'varn_dining_day': '77762872',
  'varn_dining_dusk': '721bc956',
  'varn_dining_night': '3f5b2744',
  'varn_firearm': '4bac0b06',
  'varn_grocerie': 'ace26229',
  'varn_guild': '269a0f98',
  'varn_hotel': 'f5dbdb5d',
  'varn_hotel_dawn': 'be41fdf3',
  'varn_hotel_day': '12d0a5db',
  'varn_hotel_dusk': '1e9a252b',
  'varn_hotel_night': '3bbff51a',
  'varn_library': '001a081f',
  'varn_lookout_dawn': '7eb928a9',
  'varn_lookout_day': '268fd245',
  'varn_lookout_dusk': 'c678dc0d',
  'varn_lookout_night': '4dc963cd',
  'varn_midtown_dawn': '4f78c552',
  'varn_midtown_day': 'a570e93a',
  'varn_midtown_dusk': 'f98ec309',
  'varn_midtown_night': 'cb752396',
  'varn_oldtown_dawn': '2f51a702',
  'varn_oldtown_day': 'f467ae88',
  'varn_oldtown_dusk': '852d13f7',
  'varn_oldtown_night': '0d4534dc',
  'varn_restaurant': 'f4470235',
  'varn_square_dawn': '24ec5b24',
  'varn_square_day': 'f50757c4',
  'varn_square_dusk': '9fe31ef9',
  'varn_square_night': '8ec1ff56',
  'varn_station_dawn': '2ccba4df',
  'varn_station_day': 'bfeb4c25',
  'varn_station_dusk': 'b03f06a6',
  'varn_station_night': '4a9b5656',
  'varn_uptown_dawn': '0af0e391',
  'varn_uptown_day': '6ebdee0c',
  'varn_uptown_dusk': 'a8735174',
  'varn_uptown_night': '4bc4d449',
  'vela_avenue_dawn': 'a3ee5ebe',
  'vela_avenue_day': 'f64608fb',
  'vela_avenue_dusk': 'e6f4a752',
  'vela_avenue_night': '8501c205',
  'vela_bar_day': 'aed14777',
  'vela_bar_dusk': 'ef85380f',
  'vela_bar_night': '465bcfb1',
  'vela_cafe': 'f780fbbe',
  'vela_cathedral_dawn': 'ca38d0bc',
  'vela_cathedral_day': '0c98a252',
  'vela_cathedral_dusk': 'c4c55275',
  'vela_cathedral_night': '74188a82',
  'vela_cityhall_dawn': '62f2975c',
  'vela_cityhall_day': 'd15567cf',
  'vela_cityhall_dusk': '6155f58c',
  'vela_cityhall_night': 'b93dea17',
  'vela_dessert': 'fe03d7a1',
  'vela_firearm': 'e6f84411',
  'vela_grocerie': '5bec0367',
  'vela_guild': '07879f43',
  'vela_harbor_dawn': '91372591',
  'vela_harbor_day': '0c330b7d',
  'vela_harbor_dusk': 'fc7ee037',
  'vela_harbor_night': 'a46771ba',
  'vela_inn_dawn': '91d9225a',
  'vela_inn_day': '6fa778ff',
  'vela_inn_dusk': 'ca2c626e',
  'vela_inn_night': 'b6b75b04',
  'vela_innroom_broken': '2e05063f',
  'vela_innroom_door': 'f22b9d80',
  'vela_lighthouse_dawn': '07afe0d7',
  'vela_lighthouse_day': '0d8d1768',
  'vela_lighthouse_dusk': '59c01477',
  'vela_lighthouse_night': 'e0dc99de',
  'vela_manor_dawn': 'c2bcfb7d',
  'vela_manor_day': 'c035bec4',
  'vela_manor_dusk': 'dd0d8064',
  'vela_manor_night': '35567e97',
  'vela_midtown_dawn': '2ae41aa8',
  'vela_midtown_day': '60a383e2',
  'vela_midtown_dusk': '17cd6061',
  'vela_midtown_night': 'f590417c',
  'vela_opera_dawn': '8240d8f0',
  'vela_opera_day': '2fbdcfbb',
  'vela_opera_dusk': '1c713c55',
  'vela_opera_night': '99eb5922',
  'vela_portmarket_dawn': 'aadb8691',
  'vela_portmarket_day': '952ecb35',
  'vela_portmarket_dusk': '029973e8',
  'vela_portmarket_night': '099d33d6',
  'vela_restaurant': 'b090c247',
  'vela_shipyard_dawn': '6ad0c2ca',
  'vela_shipyard_day': '8dc7850b',
  'vela_shipyard_dusk': '6d9aff8d',
  'vela_shipyard_night': '046b33c2',
  'vela_square_dawn': 'f190146e',
  'vela_square_day': '3fbd0827',
  'vela_square_dusk': 'fbaeb0d4',
  'vela_square_night': 'b5fc00fe',
  'vela_station_dawn': 'f45461fb',
  'vela_station_day': 'd0474e6c',
  'vela_station_dusk': '378dea8b',
  'vela_station_night': 'de56a8f7',
  'vela_tavern_dawn': 'ba16fe50',
  'vela_tavern_day': '50e1f812',
  'vela_tavern_dusk': '95ccea5e',
  'vela_tavern_night': 'd94d8f73',
  'vela_university_dawn': '139dccb1',
  'vela_university_day': '8fdfcc86',
  'vela_university_dusk': '4a3da23a',
  'vela_university_night': '33ff3caa',
  'vela_uptown_dawn': 'b029afe1',
  'vela_uptown_day': 'd93db6dd',
  'vela_uptown_dusk': '5d9e2caf',
  'vela_uptown_night': 'fdd3243f',
  'vo_anya_cheer2': '406337c6',
  'vo_anya_cheer3': '6584712b',
  'vo_anya_cheer4': '2c1621b9',
  'vo_anya_cheer5': 'df1212f2',
  'vo_anya_cheer6': '8a5cf46f',
  'vo_anya_luciddream': '60bed254',
  'vo_anya_nightmarereload': '1943d140',
  'vo_anya_obe': '30d84ac4',
  'vo_cecilie_cheer2': '3e5c8359',
  'vo_cecilie_cheerb2': 'acf62c26',
  'vo_cecilie_miss1': '87712784',
  'vo_cecilie_miss2': '3a948a99',
  'vo_cecilie_miss3': '1f3d3bc0',
  'vo_cecilie_miss4': 'f0480815',
  'vo_cecilie_miss5': '8dda807f',
  'vo_nouvelle_deathguard': 'd7510213',
  'vo_nouvelle_lifereturn': 'b7e76fc6',
  'vo_nouvelle_lvup': '3417114e',
  'vo_nouvelle_obe': '0c7d6842',
  'vo_nouvelle_saintinstall': '3dc76ded',
  'vo_nouvelle_saintreload': 'ef54cb31',
  'vo_nouvellemiss1': '1e056954',
  'vo_sorana_cheer1': 'fc6b6301',
  'vo_sorana_pack': '417630a9',
  'vo_sorana_pack2': '57c876ef',
  'vo_sorana_roar': '184fbea0',
  'ws_0_0_dusk': '08a6bd53',
  'ws_0_10_dusk': 'e91ecbd2',
  'ws_0_1_dusk': 'ff149bd6',
  'ws_0_2_dusk': 'b55fc433',
  'ws_0_3_dusk': '0b6c37d1',
  'ws_0_4_dusk': '7e87405a',
  'ws_0_5_dusk': 'f43b8f1a',
  'ws_0_6_dusk': 'e34e2d0b',
  'ws_0_7_dusk': '3059d8e6',
  'ws_0_8_dusk': 'cedcd3c0',
  'ws_0_9_dusk': '8427ddb9',
  'ws_10_0_dusk': '9db97c4c',
  'ws_10_1_dusk': 'b7e3bd15',
  'ws_10_3_dusk': 'd12b8bbd',
  'ws_10_4_dusk': '933b07e3',
  'ws_10_5_dusk': 'e66e034c',
  'ws_1_0_dusk': '86938f9f',
  'ws_1_10_dusk': '11a4aea3',
  'ws_1_2_dusk': '87e6782a',
  'ws_1_4_dusk': '52363ef1',
  'ws_1_6_dusk': '14051c31',
  'ws_1_8_dusk': '7defe50a',
  'ws_2_0_dusk': 'e63a7f7c',
  'ws_2_1_dusk': 'ad66e964',
  'ws_2_2_dusk': '2c1d5b77',
  'ws_2_4_dusk': '569c393a',
  'ws_2_5_dusk': '656d2856',
  'ws_2_6_dusk': 'de2e830b',
  'ws_2_7_dusk': 'a919d04c',
  'ws_2_8_dusk': 'b19dbf5a',
  'ws_2_9_dusk': 'd0dcf75a',
  'ws_3_0_dusk': '1cd04067',
  'ws_3_10_dusk': 'c7900ccf',
  'ws_3_2_dusk': '207b9a07',
  'ws_3_4_dusk': 'fbdbbbfc',
  'ws_3_6_dusk': 'b3cb0c97',
  'ws_3_8_dusk': 'a743e061',
  'ws_4_0_dusk': '269bf5df',
  'ws_4_10_dusk': 'f0218950',
  'ws_4_1_dusk': '011dac56',
  'ws_4_2_dusk': '249b557e',
  'ws_4_3_dusk': 'c9a01a0d',
  'ws_4_4_dusk': 'e5dfcd5b',
  'ws_4_5_dusk': '63f62bdc',
  'ws_4_6_dusk': '071b4f9f',
  'ws_4_7_dusk': 'fe870964',
  'ws_4_8_dusk': 'e6f525ea',
  'ws_4_9_dusk': 'cacf70a6',
  'ws_5_0_dusk': 'af53d2e4',
  'ws_5_10_dusk': 'd14a3007',
  'ws_5_2_dusk': '5c74d7e1',
  'ws_5_4_dusk': 'ed41da74',
  'ws_5_6_dusk': 'f320629d',
  'ws_5_8_dusk': '554b825d',
  'ws_6_0_dusk': '261ed073',
  'ws_6_1_dusk': '97badbfb',
  'ws_6_2_dusk': '3a9ff1fe',
  'ws_6_3_dusk': '4a16c9c7',
  'ws_6_4_dusk': '4545da36',
  'ws_6_5_dusk': 'e5601f6f',
  'ws_6_6_dusk': '7f2b447d',
  'ws_6_7_dusk': '68fc2596',
  'ws_6_8_dusk': '9b61db74',
  'ws_6_9_dusk': 'c832200d',
  'ws_7_0_dusk': 'e0cc2b4c',
  'ws_7_2_dusk': '0ef21802',
  'ws_7_4_dusk': '1ea91d1f',
  'ws_7_6_dusk': '46e6d462',
  'ws_7_8_dusk': 'b255e16a',
  'ws_8_0_dusk': '02ffe40c',
  'ws_8_1_dusk': '3844fe4c',
  'ws_8_2_dusk': '748e2624',
  'ws_8_3_dusk': '4161390d',
  'ws_8_4_dusk': 'ebfeaed4',
  'ws_8_5_dusk': '9b12b347',
  'ws_8_6_dusk': 'ba8290a5',
  'ws_8_7_dusk': '14813a6c',
  'ws_9_0_dusk': '40d6edd9',
  'ws_9_2_dusk': '9082ec7e',
  'ws_9_4_dusk': '933a1206',
  'ws_9_6_dusk': '61bd4779',
  'ws_arcade_day': 'c0113c54',
  'ws_brickworks_day': 'cf8a16d1',
  'ws_canallock_day': '3299dd73',
  'ws_cathedral_day': 'd603864a',
  'ws_cemetery_day': 'c1e283c1',
  'ws_cityhall_day': '59978e78',
  'ws_customs_day': 'c9454669',
  'ws_drydock_day': '82fd30a8',
  'ws_eastgate_day': 'ba4dc26a',
  'ws_eastpier_day': 'c3f64561',
  'ws_exchange_day': '294fb67f',
  'ws_farm_day': 'a86ce8bc',
  'ws_fishmarket_day': '8b051d48',
  'ws_freightyard_day': '8a2773fc',
  'ws_gasworks_day': 'a83edd60',
  'ws_harborave_day': 'f807479c',
  'ws_hospital_day': '460703f6',
  'ws_jetty_day': '8afc2b85',
  'ws_lighthouse_day': '9a888110',
  'ws_lodging_day': 'fb11c24d',
  'ws_mill_day': 'bc219c58',
  'ws_northgate_day': 'd6f159a2',
  'ws_pasture_day': 'aa1f0268',
  'ws_railworks_day': '0ff148bf',
  'ws_school_day': 'adef0afa',
  'ws_slum_day': '34860327',
  'ws_square_day': 'fbdefb1f',
  'ws_station_day': '7f5f8d0c',
  'ws_stationave_day': '82c457e8',
  'ws_tannery_day': '1b9896df',
  'ws_terrace_day': 'da922fcb',
  'ws_theatre_day': '4aa047e0',
  'ws_town_bar_day': '088e1f49',
  'ws_town_cafe_day': '5c0df0d7',
  'ws_town_church_day': '2fadaafc',
  'ws_town_cityhall_day': '4e48513c',
  'ws_town_dock_day': 'ce09ce98',
  'ws_town_grocery_day': '488ea1aa',
  'ws_town_guild_day': 'b74e6eb1',
  'ws_town_gunstore_day': '5c1f566b',
  'ws_town_inn_day': 'e2ebab9a',
  'ws_town_midtown_dawn': '6daf401b',
  'ws_town_midtown_day': 'f06bb0e4',
  'ws_town_midtown_dusk': 'f2e423c9',
  'ws_town_midtown_night': 'ee8360f7',
  'ws_town_oldtown_day': '35c169b3',
  'ws_town_restaurant_day': '79e53869',
  'ws_town_square_dawn': '5670f72b',
  'ws_town_square_day': '1904fc51',
  'ws_town_square_dusk': '901e4c62',
  'ws_town_square_night': '6cbc6cec',
  'ws_town_sweets_day': '70f948bb',
  'ws_town_uptown_day': 'c6c77119',
  'ws_viaduct_day': '51928cc2',
  'ws_warehouse_day': '4bd77447',
  'ws_watertower_day': '87954bf6',
  'ws_westgate_day': 'ef4c3fb2',
  'ws_westmole_day': '22beb4f6',
  'ws_westpier_day': '27c88b4f',
  'ws_windmill_day': 'aaa5fcae',
  'ws_workhouse_day': '571cae88',
  'xanya_si_front_closed': 'd8962805',
  'xanya_si_front_half': '929e8753',
  /* ══ BUST:ASSETVER END ══ */
};
/* ══ 戰鬥背景的「地面上緣」（ver -3004，Ray：「影子只會打在地上，其他地方不要有」）══
   鑰匙＝背景檔名（去路徑、去副檔名、去 ?v=、轉小寫，同 fileGain／ASSET_VER 那一套）；值＝**背景圖高度的比例**（0＝頂、1＝底）：地板跟牆或天空的交界。
   敵影（程式投影）在這條線以上一律裁掉。沒記的背景＝不裁（維持原樣）。
   ⚠ 不要手改：在敵圖面板的「地面」分頁拖那條線、按存檔（devserver `/__floor` 整段重寫 FLOOR 那一段）。 */
export const FLOOR_TOP = /*FLOOR*/{}/*END*/;
export function floorTop(nameOrPath){
  const n = String(nameOrPath||'').split('/').pop().split('?')[0].replace(/\.[^.]+$/,'').toLowerCase();
  return FLOOR_TOP[n] != null ? FLOOR_TOP[n] : null;
}

export function assetVer(nameOrPath){
  const n = String(nameOrPath||'').split('/').pop().split('?')[0]
              .replace(/\.[^.]+$/,'').toLowerCase();
  const v = ASSET_VER[n];
  return v ? ('?v='+v) : '';
}

/* ══ 逐支音檔的增益（ver -441）══════════════════════════════════════════
   ⚠⚠ **一支音檔只有一個響度**，所以查表的鑰匙是**檔名**（去副檔名、去 `?v=`、
     轉小寫），不是呼叫端手上的那個名字。傳 ASSETS 鍵或直接傳路徑都行 ——
     兩者都會被解析成同一個檔名（鐵律 7：一個量一個計算點）。
   ⚠ 未列入 ＝ 1（＝還沒量過）。加音檔請跑 `tools/audio_scan.html` 補一列。 */
export function fileGain(keyOrPath){
  const raw = (keyOrPath && ASSETS[keyOrPath] != null) ? ASSETS[keyOrPath] : keyOrPath;
  const name = String(raw||'').split('/').pop().split('?')[0].replace(/\.[^.]+$/,'').toLowerCase();
  const m = GAME_CONFIG.tuning.fileGain || {};
  return m[name] != null ? m[name] : 1;
}
/* 這兩支是**同一件事的兩個舊名字**，留著讓呼叫端讀起來仍然是「這是音效／這是音樂」。
   ⚠ 不要再往裡面加第二張表 —— 分層的差別在 `tuning.loudness.layer`（匯流那一節）。 */
export const bgmVol  = fileGain;
export const sfxGain = fileGain;

/* 這個 ASSETS 鍵是不是**語音**（走 voiceChain）。⚠ 歸屬與增益是兩件事，
   見 tuning.voiceKeys 的說明。 */
export function isVoiceKey(key){
  return (GAME_CONFIG.tuning.voiceKeys||[]).indexOf(key) >= 0;
}

/* ---- 遙測後端（零維運，Supabase REST）----
 * 玩家行為統計（來訪/挑戰/用時/配裝/原作點擊），上報端 telemetry.js、後台頁 stats.html
 * 都讀這一組設定。兩值未填時全部靜默停用（不發任何請求）。
 * 設定步驟：Supabase 建免費專案 → SQL Editor 跑 stats.html 頁尾註解的建表 SQL →
 * 把 Project URL 與 anon public key 填進來即生效（公開匿名寫入/讀取，不做防作弊）。 */
export const TELEMETRY = {
  url: 'https://yirmivtawwyhkftnaxbb.supabase.co',
  anonKey: 'sb_publishable_WRTo91T8Y4RIBULuIPWrRw_dXrVdQGb',   // 公開金鑰（publishable，本來就設計為前端可見）
};

/* 純資料卡（敵人／武器／商店，script/*.js，不 import 任何東西）的中文由這裡換（ver -1909；中文時什麼都不做）。 */
trTree(GAME_CONFIG);

/* ══ 空賊船新船測試戰（ver -2859，Ray：「要在遊戲裡測程式雲浪」）══ 照 flight_pirate 整張抄、只換敵人卡（script/enemies.js 的 test_pirate_nN）。
   正式要各開一張卡還是同卡隨機抽外觀 Ray 未定 —— 定了之後這幾張測試戰拿掉。 */
for(const n of [1,2,3,4,5,6,8,9,10]) GAME_CONFIG.battles['test_pirate_n'+n] = Object.assign({}, GAME_CONFIG.battles.flight_pirate, { enemy:'test_pirate_n'+n });
/* 瓦爾士的空賊（ver -2881）：flight 劇本遭遇 `battle:'valse_pirate'` 的戰鬥卡 —— 照 flight_pirate（BGM／武器音），只換敵人卡（script/enemies.js 的 valse_pirate）。 */
GAME_CONFIG.battles.valse_pirate = Object.assign({}, GAME_CONFIG.battles.flight_pirate, { enemy:'valse_pirate' });
