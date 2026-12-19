/* ══════════════════════════════════════════════════════════════════════
   town.js — 城鎮節點（資料，ver -369）
   ──────────────────────────────────────────────────────────────────────
   城鎮探索是**非線性**的：玩家在節點之間走動，每個節點有自己的背景、出口箭頭，
   以及第一次進去時的對白。這裡只有資料，播放與互動在 `modules/town.js`。

   ── 節點格式 ──────────────────────────────────────────────────────
     bg:'capital_square'      背景**基底名**（不含時段）。實際檔名由 clock.bgName() 加尾巴
     name:'攝政王廣場'         情境卡上的地名
     exits:{ up/down/left/right:'節點id' }   箭頭。⚠ 方向就是畫面上的方向
     lines:[…]                進場對白（story 的 line 格式；`once:true` 的節點只播一次）
     once:true                對白只播第一次（旗標記在 progress 的 flags）
     shop:'grocery'           這個節點是商店（貨單見 config.shop）
     keeperWho:'SHOPKEEP'     店主是誰（`speakers.js` 的 id）；不寫就依店的種類給預設
     kind:'gunstore'          **這種店**的識別（ver -401；-402 由 Ray 縮到三家）。
                              寫了它，初見劇情的旗標就是「第一次走進**這種店**」——
                              在帝都沒看到的，到別的城的同一種店還會演；看過就不再重播。
                              ⚠⚠ **只有公會／槍店／雜貨舖有**（Ray 指定）。
                                餐酒館、船塢、行政廳那些是**這一座城自己的戲**：
                                跳過就跳過了，不會在別的城重現 —— 所以不要給它們 `kind`。
     hours:[開,關]            營業時間（小時，24 制；不寫＝全天）。跨午夜寫 [20,2] 也對
     closed:'…'              打烊時點畫面出現的那一句（沒寫就什麼都不出）
     sail:{flag,blocked}      這個節點的下方是「出航」（見 square）
     chatter:[…]              點畫面隨機路人單句（見下方「路人單句」）

   ⚠ 對白用的是**劇情播放器**（`story.playAdhoc`）—— 立繪取景、明暗、打字機、面盤手勢
     全部與主線同一套。不要在城鎮另寫一個對話框。
   ⚠ **路人單句**（`chatter`，ver -387 由酒館推廣到四處，Ray 指定）：
       酒館＝市井　教堂＝教廷　行政廳＝政治　船塢＝地理情報
     每個地方的內容要對得上那條線 —— 那是玩家在城裡「聽消息」的唯一管道，
     四個地方講一樣的東西就等於只有一個地方。
     ⚠ 這些是**背景人聲**：沒有立繪、也沒有名字，
       讀起來才像鄰桌／隔壁長椅傳來的，而不是有個 NPC 在對你說話。
     ⚠ 互動是**點一下出一句、再點一下收掉**（見 modules/town.js 的 `chatterOn`）——
       收掉之前不出下一句，玩家才有時間讀完。
   ⚠⚠ **店舖畫面**（ver -404，Ray：「把各商店的櫃台按鈕改成店主立繪…不用點擊，
     直接右店主左選單」）：走進商店／武器店／公會就是**右邊店主立繪、左邊選單**，
     不必按任何東西。ver -387 的櫃台鈕（`counter:{x,y}`）已經整個撤掉。
     ⚠ 店主**不放常駐對話框**（Ray：「騰空間出來給選單」）—— 一條全寬的框要吃掉 80px，
       而一張完整的商店單子在 390×844 上就要 306px，留著就塞不下。
     ⚠ 店主是誰寫在 `keeperWho`；沒寫就依店的種類給預設（見 modules/town.js 的 `keeperOf`）。
   ⚠⚠ **營業時間**（`hours`，ver -391，Ray：「城鎮的店鋪都在早上8點開門晚上8點關門，
     旅店24小時開門，酒吧開到00時」）：
       雜貨舖／武器店 `[8,20]`　餐酒館 `[8,24]`　旅店 不寫（全天）
     打烊時：店主與選單都不出現、地名後面加「已打烊」、**進場對白也不播**
     （在一間關著的店裡讓店主開口是錯的；那一段會留到下次營業時間再進來時才播）。
     ⚠ **賞金獵人公會沒有設時間** —— Ray 那一句列的是「店鋪／旅店／酒吧」，公會不在其中，
       所以維持全天。要給它時間就在這裡加 `hours`，程式端不必動。
   ⚠ 口氣守則見 flight/script/STYLE.md，這裡不重寫一份。
   ══════════════════════════════════════════════════════════════════════ */

import { UC_CROWN_XY, UC_CROWN_CLEARING, UC_CROWN_ALTAR } from './uc_story.js';   // 深淵樹海兩段（12-20）
import { trTree } from '../i18n/scriptTr.js';   // 劇本譯文（只在非中文時就地換字，ver -1908）
/* 諾薇兒的差分（縮寫，對到 speakers.js 的 expr）。寫成常數只是為了讓下面的稿子好讀。 */
const N = who => (expr, text, extra) => Object.assign(
  { speaker:who, text:text||'', portrait:{ char:who, expr:expr||null, show:!(extra && extra.show===false) } }, extra||{});
/* ⚠ ver -2181：`{ show:false }` 也算「這一句不放立繪」—— 以前只有 `{ portrait:{ show:false } }` 有效，
   最外層那一個被 portrait.show:true 蓋掉（碎片 02 插圖上士兵那句就這樣冒出立繪、卡住夢醒的黑幕）。 */
const nou = N('NOUVELLE'), ren = N('RENNA');
/* 公會那一場的兩位（ver -375（-893 前用詞））。⚠ 兩個都站**右**（見 speakers.js）——
   玩家的同伴在左、對面的人在右，與店主同一個邏輯。 */
const hun = N('HUNTER'), cnt = N('COUNTER');
const gun = N('GUNSMITH');   // 槍店店主（ver -377）
/* 阿瑞尼斯（ver -1522，Ray 的 Stage10-A 稿；立繪 -1504／-1509 已接）。
   ⚠ 稿上沒給他表情 ⇒ 一律 `null`（不動立繪，用底圖那一張）。 */
const arh = N('ARRHENIUS');
/* 鏡湖那一段的三個人（ver -1524）。⚠ **報上身分之前／之後是兩個 id**
   （`NEMO_X`／`CECILIE_X` 畫面上是「？？？」）—— 同 `PRIEST_X`／`MISHA_X` 的慣例。 */
const nmx = N('NEMO_X'), nmo = N('NEMO');
const csx = N('CECILIE_X'), cec = N('CECILIE'), lau = N('LAURIE');
/* Stage8（ver -953）：科爾文（第五騎士團作戰課副團長）與夏爾村餐廳的瑪麗亞。
   ⚠ 科爾文報上名字之前是 `CORVIN_Q`（顯示「？？？」）＋暗調剪影（稿上的「陰影立繪」）
     —— 同索菈娜／司祭的作法：顯示名不同就是兩個 id，art 同指（見 speakers.js）。 */
const cor = N('CORVIN'), corx = N('CORVIN_Q');


const mar = N('COOK_SV'), sld = N('SOLDIER');


/* 北方泊地的司祭（ver -582）。⚠ 兩個 id：報上身分之前是 `PRIEST_X`（顯示「？？？」），
   之後才是 `PRIEST` —— 畫面上同一個人，見 speakers.js 的說明。 */
const prx = N('PRIEST_X'), pri = N('PRIEST');
/* 北方泊地娜塔莉那一幕（ver -636）。安雅在報上名字之前有兩個顯示名：
   抱著娜塔莉哭的時候是「少女」、答話時是「？？？」，之後才是「安雅」（見 speakers.js）。 */
const nat = N('NATALIA'), grl = N('GIRL'), anx = N('ANYA_X'), any = N('ANYA');
const mis = N('MISHA');   // 米夏（ver -1707，走出墓門那一段起）
/* 北方泊地的兩位店主（ver -655）。⚠ 與帝都那兩位是**不同的人**（不同立繪），
   所以是不同的 speaker id —— 顯示名一樣都是「店主」（見 speakers.js）。 */
const gunN = N('GUNSMITH_NP'), groN = N('SHOPKEEP_NP');
/* 東方泊地的三位（ver -1340 交件、-1350 接上台詞）。 */
const gunE = N('GUNSMITH_EP'), groE = N('SHOPKEEP_EP'), cntE = N('COUNTER_EP');
/* 北方泊地的送行群眾（ver -741，stage2 碼頭道別）。 */
const crd = N('CROWD_NP');
const sor = N('SORANA');   // 夏爾村（ver -772）
/* 主角**要上台**的那幾拍（ver -1696，Ray 的修正稿：「主角：torsten_si_back.png」）。
   ⚠⚠ 不是 `PLAYER` —— 那一族是「主角的空白對話框」，§6.5 寫明那一拍**不動立繪**。
     兩者是**兩個 speaker id**，見 speakers.js 的 `TORSTEN`。 */
const tor = N('TORSTEN');
const vil = N('VILLAGER'), vil2 = N('VILLAGER2'), vil3 = N('VILLAGER3'), chf = N('CHIEF');   // 夏爾村村民×3/村長（-838/-842）
const jer = N('JERO'), shen = N('HUNTER_SV'), grcS = N('GROCER_SV');   // 杰羅／謝尼／村雜貨店主（ver -858）

/* ══════════════════════════════════════════════════════════════════════
   NIEM（ver -1186，Ray 交稿）—— **每一座遺蹟啟動之後共用的收尾**
   ──────────────────────────────────────────────────────────────────────
   Ray：「若為此為第二次獲得 NIEM（第一次為木雅克遺蹟，玩家如果乖乖地一開始就走進
     瓦努努石陣就是第二次，如果不探索任何隱藏遺蹟直衝主線，就會在下一個主線遺蹟的
     結束點拿到第二個）播放以下」

   ⚠⚠ **所以它不能寫死在某一座祭壇上**（鐵律 8）：哪一座是「第二次」是玩家走出來的。
     這一份接在**每一座**啟動段落的尾巴，由兩支旗自己分流：
       · `niem_got1`   ＝「已經拿過至少一份」→ 沒有它就是第一次，到此為止
       · `niem_taught` ＝「那一段解說演過了」→ 有它就不再演（第三次以後）
     ⚠ 順序**不能反**：先問旗、再插旗 —— 插在前面的話第一次就會演到解說。
     ⚠ `end:true` 那一拍會先 `applyPersist`（旗照插）再收段，所以「插旗＋結束」
       寫在同一拍是對的（見 modules/story.js 的 `line.end` 那一行）。
   ⚠ 鐵律 9：兩支旗都**沒有人拔**（拿過就是拿過、教過就是教過）。
   ⚠⚠ 最後一拍把整備頁叫出來（`gear:`）——「教學，跳出選單，直接開道具欄的
     特殊頁面，高光 NIEM」。真正的「只有索菈娜可點」是 `progress.canUseNiem`
     在判（鐵律 7），不是這一段寫死的。 */
const NIEM_TAIL = [
  { speaker:'NARRATION', text:'', give:{ niem:1 }, auto:900 },
  { end:true, onlyIf:'niem_taught' },                        // 教過了 → 只給道具
  { end:true, skipIf:'niem_got1', flags:['niem_got1'] },     // 這是第一份 → 插旗、收
  /* ── 第二次才演的那一段（Ray 的稿，一字未改） ── */
  nou('surprise','啊。'),
  { speaker:'PLAYER', blank:true },
  nou('shock','又是NIEM。'),
  sor('confuse','之前就想問了，那是什麼東西啊？'),
  ren('write','『神經介面擴張模組』。簡單來說，可以提升人的認知能力。'),
  ren('talkwork','太古文明的遺產。'),
  sor('amaze','認知能力？'),
  nou('expain2','比方說，如果讓我使用的話，就能提升術式的強度。'),
  nou('think','安雅小姐的話，或許感應能力會增強吧。'),
  sor('talk','喔……那他呢？'),
  { speaker:'PLAYER', blank:true },
  sor('amaze','用不了？為什麼？'),
  ren('lookawaytalk','很多原因啦。'),
  nou('explain','不、不曉得索菈娜小姐用了會有什麼效果喔？'),
  sor('amaze','欸？我也可以嗎？'),
  ren('stare','妳想試試嗎？'),
  sor('lauaghbig','嗯，好啊。'),
  ren('scarejump','妳也太隨便了吧！'),
  sor('lauaghbig','反正妳們也不會害我吧。正好我也想看看自己到底擅長什麼。'),
  any('smilesneaky','……搗蛋。'),
  sor('smirk','……妳等著，真是那樣的話我回頭先捉弄妳。'),
  any('die',''),
  Object.assign(nou('explain2','把它放在視線中心，然後讓雙眼散焦……'),
                { flags:['niem_taught'] }),
  /* 教學：直接把玩家放到「道具 → 特殊」那一頁，NIEM 那一列亮著。 */
  { speaker:'NARRATION', text:'', hide:['SORANA','RENNA','NOUVELLE','ANYA'],
    gear:{ tab:'items', itemCat:'special', spot:'niem' }, auto:400 },
];

/* ══════════════════════════════════════════════════════════════════════
   Stage 8（ver -953，Ray 交稿）—— 索菈娜家 → 自由探索 → 餐廳 → 索菈娜家
   ──────────────────────────────────────────────────────────────────────
   ⚠ 台詞一字未改（除了下面明寫的三處）。
   ⚠⚠ **稿上有兩處標記與說話者對不起來**，我按說話者處理，請 Ray 過目：
     · 「索：『瑪麗亞的料理可是很美味的喔。』NPC_shinier_cook_SI」與下一句 ——
       標的是瑪麗亞的立繪，但說話的是索菈娜（她在向大家介紹瑪麗亞）。
     · 稿上寫「第一道羊腿排」，但這一段的台詞是「奶油鹿腿一份」、交件插圖是
       `di_deersteak`（鹿）—— 以稿與圖為準寫成鹿。
   ⚠ 「（耳語）」**保留原文**：它是那一拍的全部內容，拿掉就只剩一個空框
     （§6.5 的「括號是舞台指示」是針對台詞**之外**的括號）。
   ══════════════════════════════════════════════════════════════════════ */
/* 餐廳那一段（掛在 restaurant 的 acts）。⚠ 寫成常數是因為它住在另一個節點上，
   而稿是連著的 —— 三段擺在一起才讀得出順序。 */
const SV_S8_DINE = { flag:'sv_s8_dine', need:'sv_s8_home', fromStage:8, lines:[
  mar(null,'索菈娜！好久不見！'),
  sor('side','噢！綠月好玩嗎？'),
  mar(null,'超開心，我差點都不想回來了！'),
  /* ⚠ 這兩句是**索菈娜**在介紹瑪麗亞（稿上標成瑪麗亞的立繪，見檔頭的說明）。 */
  sor('smile','瑪麗亞的料理可是很美味的喔。'),
  sor('remind','有時我都帶獵物來給她料理。'),
  mar(null,'『有時』而已嗎？'),
  sor('embarrass',''),
  mar(null,'這次的修行之旅學到了好多。我在莫塔鎮碰到了一個很厲害的料理人呢！'),
  nou('surprise','莫塔鎮？那個河港？'),
  mar(null,'對啊！港口就是好啊！什麼食材香料都拿得到。'),
  /* ⚠⚠ **這一句就是廚房開張**（`kitchenFrom:8` 已經讓那顆「料理」鈕在這一章出現）。 */
  mar(null,'我有好多想試的新菜式，要是能帶食材來，就能招待你們囉。'),
  /* ══⚠⚠ 三樣材料由劇情發（ver -953）══ 稿上是「此時行囊有草原奶油，鹿腿肉，
     迷迭香現場劇情採」—— 但 `meat_deer` 與 `season_butter` **目前遊戲裡拿不到**
     （沒有怪掉、沒有店賣，等 Ray 指派掉落／店貨）。不發的話這一段的 `cook` 會
     扣不到料 → 加成默默不生效，而畫面上看不出任何異常。所以三樣一起發。
     ⚠ 玩家本來就有的話會多出一份 —— 那比「+40 沒生效」好得多。 */
  /* ══⚠⚠ **只發迷迭香**（ver -1659）══ 稿上是「此時行囊有草原奶油、鹿腿肉，
     **迷迭香現場劇情採**」—— 也就是肉與調味本來就該是**玩家自己帶來的**。
     -953 為了「那時遊戲裡拿不到」把三樣一起發，於是 Ray 這一版要的
     「沒帶食材」那一條**永遠走不到**（發完一定煮得出來）。
     ⚠ 連帶修掉一個既有的走鐘：那一行發的是 `season_butter`，而 `deersteak` 的配方
       ver -979 已經換成 `season_goatbutter` —— 發的那一份根本不是要用的那一份
       （因為 `always:true` 在測試期間蓋住了，所以一直沒露餡）。
     ⚠ 北峰山羊奶油的來源：北泊送行那一拍與北泊雜貨舖；跳關進來的走
       `items.defs[].devKit`（main.js 的章節補給）。 */
  Object.assign(nou('front','（在路邊採了一把迷迭香）'),
                { text:'', se:'se_walk', give:{ herb_rosemary:1 } }),
  mar(null,'那，想吃什麼呢？'),
  /* ══ 玩家自己挑（ver -956，Ray：「料理情節是要開菜單畫面讓玩家點選可料理的東西」）══
     `{ kitchen:true }` ＝開菜單、挑一道煮了才往下演；演出與帳照舊走同一支。
     ⚠⚠ 稿上原本是瑪：「好的！奶油鹿腿一份，稍等一下喔！」—— 那一句**點名了菜色**，
       而菜色現在是玩家選的，所以改成點餐前的一問「那，想吃什麼呢？」。
       ⚠ 不要把它擺在 `kitchen` 之後：那一拍的回呼**直接接演出**，擺後面會變成
         「菜端上來了才說稍等一下」。
     ⚠ 設計上這時一定有鹿排的食材（Ray）；測試期間那三樣是 `always:true`。 */
  /* ⚠⚠ `noMats` ＝**一道都煮不出來時跳到哪一段**（ver -1659，Ray：「如果身上沒有
     相應的食材，就不觸發選擇畫面，索菈娜說『跟平常一樣的！』瑪莉亞答『好喔』
     直接料理，但只有聲音沒有料理動畫，後面一樣接對話」）。
     判定在引擎（`story.line.kitchen` → `town.openKitchenForStory` → `loot.canCookAny`），
     **台詞在這裡**（鐵律 1）。 */
  { speaker:'COOK_SV', kitchen:true, noMats:'s8_usual' },
  { goto:'s8_ate' },
  /* ── 沒帶食材的那一條 ─────────────────────────────────────────────── */
  Object.assign(sor('talksmile','跟平常一樣的！'), { label:'s8_usual' }),
  mar(null,'好喔。'),
  /* `noAnim` ＝只有炒菜聲，不演料理（Ray 指定）。那一餐是 `cooking.dishes.usual`
     （`hidden`＋沒有配方＋自己沒有加成）—— ＋40 是「這一輪第一餐」給的，
     見 `config.cooking.firstMeal`。 */
  { speaker:'COOK_SV', cook:'usual', noAnim:true },
  /* ── 合流 ──────────────────────────────────────────────────────── */
  Object.assign(nou('surprise','這個！好好吃！'), { label:'s8_ate' }),
  /* ⚠⚠ **不指名菜色**（ver -1660，Ray 定案）——稿上原本是「對吧！**綠月風格的
     奶油煎鹿肉**。不用再調味就很好吃。」，而**菜色是玩家選的**（`kitchen` 那一拍
     十道任挑），沒帶食材時還會是「跟平常一樣的」。指名等於這一句有很大機率在說謊
     （十道裡有九道講錯，而畫面上看不出哪裡不對）。
     ⚠ 只拿掉中間那一句，前後照留 —— 她的語氣與「不用再調味就很好吃」都是稿上的。 */
  mar(null,'對吧！不用再調味就很好吃。'),
  sor('surprise','！！'),
  sor('surprise','這個人竟然已經吃完了！'),
  /* HP 上限的大字（稿上排在這裡，不是接在料理完成那一刻 —— 見 story.showBoon）。
     ⚠ ver -1659：不再指名菜色 —— 它報的是**這一餐真的加了多少**
       （80／40／0，`story.lastCookGain`）。沒加到就整拍跳過。 */
  { speaker:'COOK_SV', boon:true },
  nou('bigsmile','很難得看到你露出那種表情呢。'),
  /* ══ 科爾文登場：報上名字之前是「？？？」＋**暗調剪影**（稿上的「陰影立繪」）══ */
  Object.assign(corx('smile','請問……'), { dark:true }),
  Object.assign(corx('smile','幾位可是第四騎士團的人？'), { dark:true }),
  nou('lookback','啊，我是十二課的支援人員，四課的是他。'),
  /* ⚠ ver -1061（Ray：「克爾文說『原來如此，你們的檢察官呢』的時候就不用再打黑影了」）：
     剪影（`dark`）到**上一句為止** —— 從這一句起他就站在燈下了，只是還沒報名字
     （說話者仍是 `CORVIN_Q`＝「？？？」）。
     ⚠ 「看清楚臉」與「知道名字」是兩件事，這樣拆開反而更像那一幕：
       他先走近、被看清，才自報家門（名字仍由插圖那一拍揭曉）。 */
  corx(null,'原來如此。你們的監察官呢？'),
  nou('cringe','這……'),
  { speaker:'PLAYER', blank:true },
  corx(null,'失禮了。'),
  /* ══ 稿上「插圖，由下而上：013_Corvin_intro」（ver -954，Ray 交件）══
     §6.5 的詞彙表：`平移 上` ＝**由下往上**（終點在上方）→ `cgPan:'up'`。
     ⚠ `cgNoTime` ＝這張沒有時段差分：不寫的話候選鏈會先吃 4~5 個 404，
       adhoc 段落不經預載頁，手機上圖就來不及上（-433 那條）。
     ⚠ 這一拍同時是**揭曉**：說話者由 `CORVIN_Q` 換成 `CORVIN` 且沒有 `dark`，
       剪影就在這裡收掉（見 story 的 darkWho）。 */
  Object.assign(cor(null,'我是第五騎士團的，'),
                { cg:'013_corvin_intro', cgNoTime:true, cgPan:'up' }),
  cor('smile','科爾文。請多指教。'),
  /* ⚠⚠ **報完名字就把插圖撤掉**（ver -956，Ray：「登場插畫以後就卡著了」）——
     插圖是**持續狀態**，那一張是「他登場」的畫，登場演完就該收，
     不然後面整段長對話都蓋在它底下（§6.5：一段演完就清）。 */
  Object.assign(nou('surprise','作戰課……？'), { cg:null }),
  sor('laugh','啊？這個跟豆芽一樣森住民能作什麼戰？'),
  sor('remind','你有好好吃飯嗎？'),
  cor('smile','並不是只有打打殺殺才叫作戰，敬愛的女士。'),
  sor('die',''),
  nou('whisper','他們是戰略情報、政治作戰的專家。'),
  sor('think','……就是比較聰明的人？'),
  cor('smile','您能這麼理解，光榮之至。'),
  sor('upset','你一定要那樣講話嗎？'),
  /* ⚠ ver -1002（Ray）：這一拍的腳步改用 **se_highheels** —— 走進來的是科爾文，
     那雙鞋的聲音就是蕾娜認出他的線索（`se_steps` 是一般腳步，誰都可能）。 */
  { speaker:'RENNA', text:'', se:'se_highheels', auto:1400 },   // （高跟鞋的腳步聲）
  ren('curious','科爾文……副團長！'),
  cor(null,'許久不見了，海森伯格小姐。'),
  ren('covermouth','怎麼會……勞您親自……'),
  cor(null,'收到您的報告後，我立即就動身了。'),
  cor('smile','萬幸，趕上了呢。'),
  ren('ask','趕上？'),
  cor('stare',''),
  any('scare',''),
  cor('talk','你在報告裡說，要把這位小姐帶回聖王廳吧？'),
  ren('talkwork','是的，我判斷她的狀況特殊，由騎士團加以保護較為穩妥。'),
  cor('talk','疑似聖徒之力的力量……跟呼喚禍魘的嫌疑，是嗎？'),
  ren('talkwork','是。'),
  cor('stare','……'),
  cor('smile','小姐，我該怎麼稱呼您呢？'),
  any('talk','……安雅。'),
  cor(null,'您是紫月的人士吧？隻身一人跑到銀月來，不會有些危險嗎？'),
  cor('smile','雖然沒有交戰，基本還是敵國吧？'),
  ren('lookaway','她的隨從在北方泊地亡故了。'),
  any('desperate','……'),
  cor('stare','隨從呀……？那真是令人遺憾。'),
  cor('stare','像您這樣的千金之軀，想必吃了不少苦頭吧。'),
  cor(null,'不如這樣。'),
  cor('smile','由在下為您在帝都找個安身之地，再作打算？'),
  ren('shockcalm','！！'),
  any('silent','……'),
  { speaker:'PLAYER', blank:true },
  cor('talk','HUND，我並沒有給你指令。'),
  cor('talk','退下。'),
  nou('angry',''),
  sor('confuse','你的禮儀是突然被狗吃了嗎？'),
  cor('smile','失禮。只是職業慣性罷了。'),
  ren('askserious','帝都平民眾多，若發生什麼事，戍衛軍恐怕應接不暇……'),
  cor(null,'真到那個時候，騎士團自會出兵相援。'),
  ren('talkserious','那還不如一開始就將她保護在聖王廳！'),
  ren('ask','我的意見，還是將安雅小姐先帶回聖域……'),
  cor('stare','既然知道她有可能呼喚禍魘，妳還打算把她帶回聖王廳？'),
  ren('shockcalm','……！！'),
  cor('stare','被人視為聖地的聖王廳，憑空出現禍魘。妳想讓人們怎麼看？'),
  cor('talk','帝國又會怎麼看？'),
  nou('furious','帝都的人們難道就無所謂嗎！'),
  ren('lookaway','......'),
  ren('lookawaytalk','十分抱歉。是我......思慮不周。'),
  { speaker:'SOLDIER', text:'', se:'se_steps', auto:1200 },   // （跑步聲）
  sld(null,'副座！'),
  cor('shock','！'),
  /* ⚠ 「（耳語）」是那一拍的全部內容，保留原文（見檔頭的說明）。 */
  sld(null,'（耳語）'),
  cor('ecstasy','是嗎？木雅克的遺蹟……！'),
  any('silent','……'),
  cor('think','……'),
  cor('talk','海森伯格小姐，關於這方面，能否請您分享一下情報呢？'),
  any('silent','……'),
  ren('pause','……我知道了。'),
] };


/* ══⚠⚠ 北方泊地槍店的射擊挑戰（ver -655，Ray 交稿）══════════════════════
   **這一段只寫一次**（鐵律 7）：初次進店的 `lines` 與店裡「射擊挑戰」鈕的
   `challengeLines` 用的是同一份 —— 兩邊各抄一份的話，改台詞一定只改到一邊。
   ⚠ 分歧：接受→`np_go`／拒絕→`np_no`；**挑戰失敗與拒絕共用同一句**
     （Ray 的稿兩處都是「可惜！下次再挑戰吧！」），所以 `onLose` 指的是同一個 label。
   ⚠ `{ end:true }` ＝拒絕／失敗那一條到此為止：它後面躺著挑戰成功那十幾拍，
     沒有它就會掉進去（見 modules/story.js 的說明）。
   ⚠ 挑戰費 **200G 扣在選項上**（`cost`）：錢不夠時那個選項是暗的、按不動。
   ⚠ 「25 秒」是 `config.battles.np_range.timeAttack.parSec`（改那個數字要改這一句，
     兩邊註解互指）。
   ⚠ 強化的旗標記在**「嗯……完成了。」**那一拍（`flags` 是演到就記）——
     不記在戰勝那一拍：他還沒動手。 */
const NP_RANGE_SEQ = [
  gunN(null,'喔！想打靶嗎？咱這一區的記錄可是25秒，破得了的話……'),
  /* 這兩拍是**還沒領過獎品**時才講（ver -656，Ray：「成功以後挑戰不用錢
     但也不會有強化事件」）—— 已經調校過了就不再提獎品，也不再收錢。 */
  Object.assign(gunN(null,'現在我也拿不出像樣的東西，就免費幫你調校一下那兩把槍吧！'),
                { skipIf:'np_gun_tuned' }),
  Object.assign(gunN(null,'挑戰費200G喔。'), { skipIf:'np_gun_tuned' }),
  /* ⚠ `costUntil` ＝那支旗立起來之後就**免費**（同上）。
     ⚠ 挑戰**失敗**不會立旗，所以要再挑戰就得再付一次 —— 那正是 Ray 要的。 */
  { choice:[ { text:'接受', goto:'np_go', cost:200, costUntil:'np_gun_tuned' },
             { text:'拒絕', goto:'np_no' } ] },
  /* —— 拒絕／挑戰失敗（同一句，Ray 的稿）—— */
  Object.assign(gunN(null,'可惜！下次再挑戰吧！'), { label:'np_no' }),
  { end:true },
  /* —— 接受 —— */
  Object.assign(gunN(null,'好！放開手腳上吧！'), { label:'np_go' }),
  { battle:'np_range', onLose:'np_no' },
  /* —— 挑戰成功 —— */
  gunN(null,'真是驚人啊！'),
  /* 已經調校過了 → 到此為止（ver -656）：獎品只有一次。 */
  { end:true, onlyIf:'np_gun_tuned' },
  gunN(null,'依照約定，我來幫你做些強化。'),
  /* 三個音效各一拍（Ray：「依序 se_ui_click, se_ginclick, se_ui_sortie」）。
     ⚠ 沒有台詞就一定要給 `auto`（沒有框就沒有 ▼，§6.5）；立繪維持在台上。
     ⚠⚠ `noHold:true`（ver -703，Ray：「要自動三連播，不要點擊才播下一個」）——
       台上有立繪的無台詞拍預設要點擊才推進（§6.5 的 -628），但**這三拍是一串
       音效**，中間要人點三下就斷了節奏。 */
  { speaker:'GUNSMITH_NP', text:'', auto:800, noHold:true, se:'se_ui_click',
    portrait:{ char:'GUNSMITH_NP', show:true } },
  { speaker:'GUNSMITH_NP', text:'', auto:800, noHold:true, se:'se_ginclick',
    portrait:{ char:'GUNSMITH_NP', show:true } },
  { speaker:'GUNSMITH_NP', text:'', auto:800, noHold:true, se:'se_ui_sortie',
    portrait:{ char:'GUNSMITH_NP', show:true } },
  /* ⚠ `gunStar:'albali'` ＝點亮**吞噬者**一次（ver -707；-700 的 `gunTune:1` 改寫）。
     九階改成非線性之後，「特殊事件給的強化」要指名是**哪一顆星** ——
     槍匠說的是「膛壓增強了」＝普攻攻擊力 +5%，正是吞噬者，也與 ver -655
     Ray 原本的「主槍普攻攻擊力強化 5%」完全對得上。
     旗標照舊記著：它管的是「重挑戰不必再付 200G」。 */
  Object.assign(gunN(null,'嗯……完成了。'), { flags:['np_gun_tuned'], gunStar:'albali' }),
  gunN(null,'膛壓增強了，後座力也會強一點，不過你應該沒問題。'),
  gunN(null,'不過，這兩把槍的名字是南方的古文吧。有什麼典故嗎？'),
  { speaker:'PLAYER', blank:true },
  gunN(null,'喔？哈哈哈！真是浪漫啊！'),
  gunN(null,'那就，祝你們一路順風！'),
];
/* 北方泊地雜貨店店主（ver -655，Ray 交稿）。⚠ 進場對白與「交談」鈕共用這一份。 */
/* ver -858（Ray 交稿）：城鎮被毀但積極樂觀、苦中作樂＋空賊情報兩則。
   ⚠ 第一句是我補的開場（Ray 給的是方向「積極樂觀，苦中作樂」）。 */
const NP_GROCER_LINES = [
  groN(null,'喲，還活著就是賺到啦！要買什麼儘管說。'),
  groN(null,'北部空域似乎有空賊出沒，懸賞金不少。'),
  groN(null,'打空賊除了領賞金，還可以搜刮他們的財寶，是趟好買賣呢。'),
  groN(null,'苦著臉也沒用，日子還是得過。物資都被徵調了，貨品有限，抱歉啊。'),
];

/* ══════════════════════════════════════════════════════════════════════
   女角外出（ver -575，Ray 交稿）
   ──────────────────────────────────────────────────────────────────────
   「現在進城旅店中，女主角們在早上 8:00 到下午 6 點可能會出門，出門時不顯示頭像，
     一天最多出門兩次。出現區域是所有的連接用場景（非末端），以及各角色不同。」

   ⚠⚠ 這一組**取代** ver -461 的 `rennaOut`（鐵律 8：一個動作一支實作）——
     那是只給蕾娜寫的一份，四個人各寫一份必然走鐘。舊欄位已刪。
   ⚠ **「連接用場景」是算出來的，不是列出來的**（鐵律 7）：節點的 `exits` 裡有
     `back` 以外的方向＝它通往別的地方＝連接用（帝都的廣場／中心區／舊街區／上街區、
     北方泊地的中央大道／西側／北側／東側）。大城地圖已經規則化，所以列表一寫死，
     日後加一座城就漏一次。判定只有 `modules/town.js` 的 `connectorIds()` 一支。
   ⚠ **餐飲街也是每個人的區域**：她有 `dine` 就上得了那一格（見下方 DINE）——
     所以 `nodes` 只寫「連接場景與餐飲街以外」的那幾格。
   ⚠ 旅店本身不算（她就住在那裡，「出門」的意思是不在旅店）。

   ── 排程 ─────────────────────────────────────────────────────────
   `hours` 這一段切成 `perDay` 個等寬的窗，每個窗各擲一次 `chance`：
   中了就在那個窗內隨機挑開始時刻與停留長度。**這樣「一天最多兩次」是結構保證的**，
   不是靠事後數次數 —— 而且兩次不會重疊。
   ⚠ 行程是**這一座城的這一天**的狀態，存在記憶體裡（`modules/town.js` 的 `outPlan`），
     不進存檔：睡覺一定跨到隔天 07:00，醒來本來就要重排（同 `escortNou` 那一組）。
   ⚠ `from`＝這一章之後她才在隊上（與 `flight/talks.js` 的 `PARTY` 同義，兩邊註解互指）。
     安雅與索菈娜**暫填 5**（Ray 還沒定她們哪一章入隊，同 §6.10 那條）——
     定案了就改這兩個數字，其餘什麼都不必動。
   ⚠ `line` 是**佔位稿**（Ray 給了規則、沒給句子）：碰到她時她說的那一句。要換直接改。
   ══════════════════════════════════════════════════════════════════════ */
/* ══════════════════════════════════════════════════════════════════════════
 *  王座徘徊者・那一夜的追逐（ver -1389，Ray 交稿）
 * ──────────────────────────────────────────────────────────────────────────
 *  `modules/town.js` 的 `dragonActDue` 只決定「第幾場」，台詞在這裡（鐵律 1）。
 *  ⚠ 每一筆就是一個 act：`flag` 演完才記、`lines` 裡的 `{battle:…}` 是那一場。
 *  ⚠ 稿上幾處說話者與立繪對不上，**照立繪判**（同 -1346 的作法）：
 *    「諾：『諾薇兒，安靜下！』」配 `Sorana_*` ⇒ 索菈娜；
 *    「安：『快下降！…』」配 `Nouvelle_*` ⇒ 諾薇兒。
 *  ⚠ 稿上還沒有圖的表情用最近的既有差分頂著（Ray：「立繪先沿用」）。
 * ════════════════════════════════════════════════════════════════════════ */
export const DRAGON_LINES = {
  chase: [
    /* ① 進入主廳 —— 那一夜的第一場。 */
    /* ══⚠⚠⚠ **這一拍以前會換曲，ver -1444 拿掉了**（Ray 第三次回報：「追擊音樂從
       槍棺推上才開始播，要講幾次」）══
       ⚠⚠⚠ **真因是「同一首曲子有兩個播放點，而早的那個先贏」**（鐵律 7）：
         · -1398 在**這一拍**寫了 `bgm:'gothic'` —— 於是音樂在索菈娜這句台詞就起來了，
           距離槍棺上推還有四拍。
         · -1433 依 Ray 的指示加了戰鬥卡的 `bgmOnRise:true`（門一推就進）——
           但那時**沒有把上面那一行拿掉**。門推上去時 `gothic` 早就在播，
           `playBgm` 判成同曲直接 return ⇒ **那個旗從頭到尾沒有作用過**，
           而畫面上什麼錯誤訊息都沒有。
         · 而「整段追擊不斷曲」**-1420 起早就由城上的 `bgmWhen` 負責**
           （`need:'bl_chase1'` → gothic），這一行留著純粹是 -1398 的遺物。
       ⇒ 拿掉它。這一拍到門推上去之前照舊是古城固有的 `numina`（Ray：「遭遇龍之前」）。
       ⚠⚠ 連帶：`bl_chase` 卡上補了 **`bgmAfter:'gothic'`** —— 打完第一場到
         `bl_chase1` 這支旗記下去之間，`resumeFrom` 會把曲子接回**戰前那一首**
         （＝numina），不補的話那兩句對白會snap回古城的曲子。 */
    { flag:'bl_chase1', sides:{ RENNA:'L' }, lines:[
      /* ══⚠⚠ **先降臨，再跑台詞**（ver -1462，Ray：「下一格遭遇龍時先降臨，
         再跑台詞」）══ 牠是**在這一拍出現的** —— 那幾句是對「牠出現了」的反應，
         順序反過來就變成「大家先喊完，牠才來」。
         ⚠ 走**中景層**的降臨（`cgBack` ＋ `cgBackRise`，ver -1414：「戰鬥中不播降臨，
           劇情出場時播」）—— 與祭壇那一段同一套（鐵律 8），不要另寫一個。
         ⚠ `cgBack` 寫**明確路徑**（它不走時段候選鏈），而且要帶 `?v=2`：
           那張圖是同名覆蓋（-1450 美術重切翅膀），不帶版號會吃到舊快取（§5 的 -650）。
         ⚠ **要有人收**：打完那一場的下一拍寫 `cgBack:null`（同祭壇那一段）。 */
      /* ⚠ ver -1465：`shake` → `roarBlast`（Ray -1443：龍吟是**迎面衝擊的模糊**，
         不是震動）。兩者不可以一起寫 —— 都動 transform，後掛的會蓋掉前一個。 */
      { speaker:'NARRATION', text:'', roarBlast:true, auto:900,
        se:'se_monsterroardeep', cgBackScale:0.9, cgBackRise:true, cgBackFit:'contain',
        cgBack:'resources/enemy/mon_dragon_v1_shackled.webp?v=19baca48' },
      sor('guardtalk','喔！學不乖的傢伙！'),
      any('argue','小偷龍！'),
      nou('awkward','叫人家小偷龍實在有點……'),
      ren('run','小心！要來了！'),
      { battle:'bl_chase' },
      /* ⚠ 收掉中景層那隻龍（牠跑了）—— 不收的話牠會一路跟著你逛古堡（同祭壇那一段）。 */
      Object.assign(nou('cringe','啊！又跑了！'), { cgBack:null }),
      sor('readysmile','別以為逃得過獵手的追蹤喔！'),
    ] },
    /* ② */
    { flag:'bl_chase2', sides:{ RENNA:'L' }, lines:[
      { battle:'bl_chase' },
      nou('surprise','往那邊去了！'),
      sor('ready','我怎麼覺得這傢伙在挑釁我！'),
    ] },
    /* ③ */
    { flag:'bl_chase3', sides:{ RENNA:'L' }, lines:[
      { battle:'bl_chase' },
      sor('furiousq','啊——！我受不了了！'),
      sor('furiousq','我要把那隻小偷龍烤來吃！'),
      nou('shock2','禍魘不能吃啦！'),
      /* ⚠ ver -1421（Ray：「諾薇兒說禍魘不能吃的時候，下一個 hungry 要播肚子餓音效」）
         —— 這一拍**沒有台詞**（只有立繪），聲音就是那句沒說出口的話。 */
      Object.assign(nou('hungry',''), { se:'se_tummy' }),
      any('nervous','肚子，餓了？'),
      nou('lookaway','不是那樣啦——今天實在走太多路了！'),
    ] },
    /* ④ 打完這一場就逼進王座廳（紅點從此亮起）。 */
    { flag:'bl_chase4', sides:{ RENNA:'L' }, lines:[
      { battle:'bl_chase' },
      ren('lookup','這樣下去沒完沒了！'),
      ren('think','牠在消耗我們體力。'),
      nou('cringe','那怎麼辦？'),
      ren('command','把他往死胡同逼！'),
      /* ══⚠⚠ **「交給我！」以後開小地圖，龍出現在當前格的隔壁任一位置**
         （ver -1421，Ray 交辦）══
         · `map:true` ＝這一拍把小地圖攤開（演出模式，不吃點擊；同安雅指路那一段）
         · `flags:['bl_dragon_seen']` ＝**從這一刻起牠在圖上看得見**
           —— `dragonAtNode()` 就是看這一支旗（在那之前照 Ray 的原話是「瞎找」）
         ⚠⚠ 「擺到隔壁」由 `modules/town.js` 的 `dragonPlaceNear(nodeId)` 做
           （鐵律 7：牠在哪一格只有那一支在答）—— 這裡只負責**讓它看得見**。
         ⚠ 下一句「那氣味我記住了！」**演在地圖上**（Ray 指定）：地圖是持續狀態，
           攤開之後一直在，段落講完才自己收（`clearCast`）。 */
      Object.assign(sor('guard','交給我！'), { map:true, flags:['bl_dragon_seen'] }),
      sor('back','那氣味我記住了！'),
      /* ══⚠⚠⚠ **開圖這一刻，她知不知道王座那一區在哪**（ver -1484，Ray 交辦）══
         > 「若在開小地圖前就已經踩過獅階／謁見／王座任一個 → 蕾：『把牠往王座之間
         >   趕就無處可逃了！』並移除獅階的那段趕龍對白；沒踩過 → 蕾：『得找一個
         >   能困住牠的地方！』，獅階那一段照舊。」
         ⚠⚠⚠ **一定要在這一刻把答案latch起來**（`bl_throne_known`）：
           判準是「**開圖之前**踩過沒」，而開圖之後玩家一定會再踩到更多格 ——
           獅階那一段又是**走進獅階時**才演的，那時 `seen_belisar_dragstair`
           早就被 `markSeen` 記上了（抵達就記）⇒ 現算的話**永遠成立**，
           那一段會被錯誤地砍掉。所以由上面這一句順手插旗，下面兩處都只讀旗。
         ⚠ `onlyIf`／`skipIf` 寫成**陣列 ＝ 任一支成立**（-1484 的新寫法，見 story.js）。
         ⚠ 三格的鑰匙是 `seen_<圖>_<節點>`（`town.markSeen`，抵達就記）。 */
      Object.assign(ren('command','把牠往王座之間趕就無處可逃了！'),
        { onlyIf:['seen_belisar_dragstair','seen_belisar_antecham','seen_belisar_throne'],
          flags:['bl_throne_known'] }),
      Object.assign(ren('think','得找一個能困住牠的地方！'),
        { skipIf:['seen_belisar_dragstair','seen_belisar_antecham','seen_belisar_throne'] }),
    ] },
  ],
  /* ══⚠⚠ **第五場以後**（ver -1421，Ray：「從開圖開始起算超過 5 場…」）══
     前四場是寫好的稿（各有旗、只演一次）；之後每一次追上牠就用這一段。
     ⚠ **沒有 `flag`** ＝可以重複（`actDue` 只跳過旗立了的段落）。不會無窮迴圈：
       打完牠就跑掉了（`dragonFleeStep`），玩家得再追上才會再觸發。
     ⚠ Ray 沒給這幾場的台詞 —— 只有戰鬥拍，不替他編。 */
  chaseMore: { sides:{ RENNA:'L' }, lines:[ { battle:'bl_chase' } ] },
  /* ══⚠⚠⚠ **開圖之後的第一戰**（ver -1433 交稿；**-1485 Ray 改時機**：
     「他一直往反方向跑那一段，移到開小地圖以後的第一戰」）══
     「開圖」＝索菈娜「交給我！」那一拍（`bl_dragon_seen`）；之後**打完第一場**
     就跳這一段 —— 它不必踩到牠，走一步就會演（判定與計數都在 `modules/town.js` 的
     `dragonTalkDue`／`DRAGON_TALK_AFTER`，鐵律 7：這裡只有台詞）。
     ⚠ 只演一次（`flag`）。⚠ 沒有戰鬥拍：這是打完之後的一段喘息，不是一場架。
     ⚠ 鍵名與旗名還是 `afterThree`／`bl_chase_talk3` —— 那兩個已經寫進 `CHAPTERS`
       與玩家的存檔，改名等於把它們打斷（旗標的名字不是規格）。 */
  afterThree: { flag:'bl_chase_talk3', sides:{ RENNA:'L' }, lines:[
    nou('cringe','牠一直往我們的反方向跑！'),
    sor('battlecry','這樣反而好預測！'),
    ren('command','把牠逼到最深處就無路可跑了！'),
    any('steady','小偷龍！'),
    nou('awkward','還在講那個……'),
  ] },
  /* ⑤⑥ 王座廳：**第二型態**決戰 → 轉空中 → 索菈娜索敵後出現 → 空中戰
     （Ray：「逼到王座廳以後第二型態決戰　戰勝後轉空中　索拉娜索敵後出現　展開空中戰」）。
     ⚠ 兩場在**同一段**裡：中間那幾拍是同一段演出（上船、索敵），拆成兩個 act
       會多一次「走到某一格」的要求，而船上沒有格子可以走。 */
  /* ⚠ ver -1420：`goto:'entrance'` **拿掉** —— 這一段的出口 -1417 起是 `goFlight`
     （上船追），不是走回中庭。留著的話 `endScene` 的收尾會在交棒前一刻
     再推一次強制轉場。⚠ `flag` 照舊記得到：`goFlight` 是先 `endScene()`（跑收尾、
     記旗）才叫開啟器的。 */
  /* ⚠⚠⚠ **出口走 `sailOut:true`，不是劇情層的 `{goFlight:true}`**（ver -1426，
     Ray：「上船追以後卡住不跑了」）══
     `{goFlight:true}` 是**主線 scene** 那一層的拍：它會先 `endScene()`，而城鎮段落的
     `endScene` 會把 **act 的收尾整條跑完** —— 裡面還有「還有下一段就原地接上」與
     開導覽。於是收尾把畫面要回去、`flightOpener` 又要開飛行頁，**兩邊搶同一個舞台**
     ⇒ 卡住。
     ⚠ `sailOut:true` 是城鎮段落**自己的**出航出口（ver -741 就有）：收尾跑到那裡
       `suspend()` → `flightOpener(sailFrom())` → **`return`**，不會再往下接。
     ⚠ 旗與曲子改掛在「上船追！」那一句上（`applyPersist` 逐拍套用）—— 那正是登船的那一刻。 */
  throne: { flag:'bl_night_throne', sailOut:true, sides:{ RENNA:'L' }, lines:[
    { battle:'bl_throne' },
    { speaker:'NARRATION', text:'', shake:true, auto:800 },
    /* ⚠⚠ ver -1416（Ray：「蕾娜的『小心！要垮了！』的時候畫面持續抖動，
       播放破瓦音直到音檔播完才停」）：`shakeHold:'se'` ＝抖到這一拍的音效播完
       （長度問音檔，不在這裡寫秒數 —— §6.5.5）。
       ⚠ `shakeHold` 是**跨句的狀態**，推對話不會收掉；出口是進戰鬥／換場／離場
         三個，全部走 `stopShake()`（§6.5 的 -638）。 */
    /* ⚠ ver -1433（Ray：「『小心！要垮了！』同時播 `se_rockimpact`」）——
       **一拍兩個聲音**（`se` 吃陣列）：崩瓦是碎、落石是砸，兩個一起才是「垮」。
       ⚠ `shakeHold:'se'` 的長度問的是**第一支**音檔（`se_brickcrush`）。 */
    Object.assign(ren('intense','小心！要垮了！'),
      { se:['se_brickcrush','se_rockimpact'], shakeHold:'se' }),
    sor('furiousq','跑出去了！'),
    nou('shock2','讓牠襲擊城鎮就不好了！'),
    /* ⚠⚠⚠ ver -1433（Ray：「上船追換 warhorn 是**進到飛行畫面以後**換」）——
       `bgm:'warhorn'` 從這一拍**拿掉**了：這一刻人還站在王座廳裡（-1398 的
       「登船前用 warhorn」被讀成了「說這句話的時候」）。曲子改由
       `config.flightBgmWhen` 在**進飛行畫面那一刻**決定（鐵律 7：只有一個地方在答）。
       ⚠ `bl_sky_hunt` 照舊掛在這裡 —— 那正是「上船」這個事件本身（鐵律 9）。 */
    Object.assign(ren('command','上船追！'), { flags:['bl_sky_hunt'], stage:11 }),   // ver -1741：Stage 11-B 起點（只升不降）
    /* ══⚠⚠⚠ **這一段到此為止，接下來在飛行頁演**（ver -1416，Ray：「蕾娜『上船追！』
       之後轉景，從古城升空…索『諾薇兒，安靜下』之後，提示長按…發動獵手之眼索敵。
       索敵後必出王座徘徊者…然後進入空戰」）══
       搬到 `flight/index.html` 的有三段（都在那邊，**這裡不要留第二份**）：
         · `SKY_HUNT_TALK`  諾「一片黑」／索「諾薇兒，安靜下！」＋ 索敵的教學閘門
         · 劇本遭遇 `bl_sky_hunt`（`onSense:true` ＝索敵完成才生）→ 戰鬥卡 `bl_sky`
         · `SKY_WIN_TALK`   打贏之後那三句
       ⚠⚠ `bl_night_sky` 由飛行頁的 `settleScriptResult` 依 `done` 記（**打贏才記**）
         —— 原本掛在最後一句上的 `flags` 拿掉了，兩個插旗點就是鐵律 9 的病。
       ⚠ `bgm:'warhorn'` 跟著搬不了（飛行頁有自己的一套音樂），改掛在這一拍：
         「登船進空中戰前用 warhorn」的登船就是**這一刻**。 */
  ] },
};

/* ══⚠⚠⚠ **任務探索：追蕾娜的髮飾**（ver -1416，Ray 交辦）══════════════════════
   > 「那傢伙比你還急之後任務探索　不能約會　不能睡覺　可以出航
   >   但不能降落在古城以外的地方　降其他地方就輪跳」

   **一個旗，一支判定**（鐵律 7/9）：誰插＝那一夜演完（`ep_night_raid` 最後一拍）、
   誰拔＝空中戰打完（`bl_night_sky`）。中間這一段玩家是**自由的**，只是路只有一條。

   ⚠⚠ **這一版把 `ep_night_raid` 的 `goto:'@belisar:greathall'` 拿掉了** ——
     Ray 說「可以出航」，那就表示**要玩家自己飛過去**；還留著強制轉場的話，
     那三條限制一條都碰不到（人已經被搬到古城裡了）。
     連帶：那一拍同時插 `belisar_land_ok` —— 在此之前古城是**降不下去**的
     （`flight/index.html` 的 `belisarLandGate`，-1279 立好的門，一直等著有人插旗）。
   ⚠ **降落限制那一份在飛行頁**（`flight/index.html` 的 `HUNT_*`）：那是另一個
     document，import 不到這裡（§6.10 的跨頁慣例，兩邊註解互指）。台詞也在那邊 ——
     **不要在這裡抄第二份**。
   ⚠ 「不能約會／不能睡覺」的那兩句是**旁白**（名字欄空）＝主角自己的念頭，
     同旅店 `noSleep` 那一句的作法（§6.5.5）。 */
/* ⚠⚠ ver -1511：**改成陣列** —— 同一輪會有好幾段「被任務押著」的時間，
   而它們的台詞不一樣。判定照舊只有 `town.questLocked()` 一支（鐵律 7），
   它由上往下取**第一扇成立的窗**。加一段任務只要加一筆。 */
/* ① 追髮飾那一夜（ver -1416）：插旗＝那一夜演完，拔旗＝空中戰打完。
   ⚠⚠ **它有名字是因為別處要指名它**：古城那三個節點的 `need`／`until` 直接讀
     這一扇窗的旗（「任務探索開著的時候才演」）。-1511 把 `QUEST_LOCK` 改成陣列時，
     那三處原本寫的是 `QUEST_LOCK.flag` —— 在陣列上那是 `undefined`，而
     **`need:undefined` ＝沒有條件 ⇒ 那幾段會立刻演**，畫面上不會有任何錯誤訊息。
     所以窗要有名字，指名的人讀名字，不要讀容器。 */
/* ⚠⚠ 守夜那一夜（安雅感應到米夏之後～她溜出房門）：**睡覺鈕與出旅店都留著、按了回這一句**
   （ver -1727，Ray：「回房睡覺鈕要留著，但是點了會顯示『似乎不太平靜，今晚還是守著吧。』出旅店鈕點下去
   也一樣。出旅店鈕到安雅偷偷走出門才解鎖」）。一句話一個常數：`QUEST_LOCK` 第二扇窗的 `sleep`
   與東泊旅店的 `lock` 都讀它（鐵律 7）。 */
const EP_VIGIL_SAY = '似乎不太平靜，今晚還是守著吧。';
const Q_HAIRPIN = {
  flag:  'ep_hairpin_hunt',
  /* ⚠⚠ ver -3194（Ray 12-04：「延到古城入口 打贏除了古城都不能降 飛出國界也會觸發吐槽」）：
     解鎖由空中戰打贏（bl_night_sky）延到古城入口那段演完（bl_night_done）。
     ⚠ 與 flight/index.html 的 `HUNT_UNTIL` 是同一個值，改一邊要改另一邊。
     ⚠ 前廳／中庭那兩段抵達戲（bl_night_foyer／bl_night_land）原本借這個 until，現在各自寫死 'bl_night_sky'，行為不變。 */
  until: 'bl_night_done',
  sleep: '（不是睡覺的時候。得快點追上去。）',
  date:  '（現在不是約人出門的時候。）',
};
export const QUEST_LOCK = [
  Q_HAIRPIN,
  /* ② 同一夜稍晚（ver -1511，Ray 的 Stage10-B 稿）：髮飾拿回來、大家回旅店之後，
     蕾娜說「真有什麼事的話，還有他在嘛」—— 主角決定守夜。
     ⚠ 拔旗的是**兩條路各自那一支**（`ep_m1_route`／`ep_m2_route`）：走哪一條都算
       那一夜結束了。`until` 只吃一支，所以這裡用 M1／M2 共同的收尾旗
       `ep_night_mi_done` —— 兩條路的最後一拍都插它（鐵律 9：一個狀態一個擁有事件，
       而「那一夜過完了」就是那一個狀態，路線是另一件事，另外兩支旗記）。 */
  /* ⚠ ver -1717：AB 順序（先跑古墓，`tomb_misha_met`）**沒有那一夜** —— 長談在索菈娜
     「滿足滿足！」收掉、直接可以睡，隔天走出旅店就是「只剩西邊廢城」。這扇窗在那支旗下不成立
     （`unless`，`modules/town.js` 的 `questWindow`），不然睡覺與約會會被鎖到天荒地老。 */
  { flag:  'ep_hairpin_talk',
    until: 'ep_night_mi_done',
    unless:'tomb_misha_met',
    sleep: EP_VIGIL_SAY,
    date:  '（都這個時間了，別吵人家。）' },
];
/* ══⚠⚠ **M2 的「第二天」＝走出旅店那段簡報，抵達旅店就直接播**（ver -1727，Ray：「M2 那一夜收尾
   不用走出旅店，直接播」）══ 台詞只有這一份：東泊旅店的 `onLeave`（M1：審訊完、離店時演）與
   M2 的抵達 act（`goto:'inn'` 那一刻）都讀它，旗同一支 `ep_leave_tomb` ⇒ 演過一次另一條路就不會再演。 */
const EP_LEAVE_TOMB_LINES = [
  ren('ask','那麼……'),
  ren('meltdown','唉——'),
  any('curious','？'),
  ren('lookdown','下一個要調查的遺蹟就是北方的伊甸古墓了。'),
  /* ⚠ 稿上沒標立繪 ⇒ 不動（她這一段還沒上場就是底圖那一張）。 */
  sor(null,'感覺妳很不情願啊？'),
  ren('lookdown','因為……說是遺蹟……'),
  ren('die','不就是墳墓嘛……'),
  nou('shock','？'),
  { speaker:'PLAYER', blank:true },
  ren('lookdown','你說得容易……'),
  ren('blush','絕對不可以離開我超過三步以上。不然我扣你分！'),
  sor('die','哇——濫用職權！'),
];

export const OUTING = {
  /* ⚠ ver -1102 由 [8,18] 改成 [9,19]（Ray 的 Stage9 稿：「夥伴有可能的出門時間
     是 09：00 到 19：00」）—— 上界與 `backHour` 是同一個鐘點（出了門就待到 19:00）。 */
  hours: [9, 19],
  /* ══ 宵禁（ver -576，Ray 定案）══════════════════════════════════════════
     「晚上九點以後女主角就不出門，約不出來。改放天晚休息了之類的台詞，
       到隔天七點以後才恢復。」
     ⚠ 跨午夜，上界不含（同節點的 `hours`）：21:00 ~ 06:59 成立。
     ⚠ 判定只有 `modules/town.js` 的 `isCurfew()` 一支：外出行程與旅店敲門
       都問它（鐵律 8）。敲門那一句在節點的 `innStage1.nightRest`。 */
  curfew: [21, 7],
  /* ══⚠⚠⚠ **送她回旅店：演完告別才解除同行**（ver -1369，Ray：「回旅店女主觸發
     告別對話後同行就會解除」）══════════════════════════════════════════════
     ⚠⚠ **ver -1097 曾經把「走進旅店就解除約會」整條拿掉** —— 當時的理由是
       「帝都還沒有設計約會事件，只會變成無意義的動作」（Ray 原話）。
       **那個理由現在不成立了**（東泊有整組約會戲），而且 Ray 這一次要的與 -576
       那一版**不一樣**：-576 是**默默解除**，這一版是**先演一段告別**再解除 ——
       多了那一段，它才不是「無意義的動作」。⇒ -1097 不是被推翻，是**前提變了**。
     ⚠⚠ 這是**世界規則**（同宵禁），所以機制全域；**台詞是資料**（鐵律 1）：
       城可以寫自己的 `dateBye:{ by:{ WHO:{lines} } }` 覆寫，沒寫就用這一組。
       ⚠ 同 `innStage1.nightRest` 那條的作法（四扇門共用一句、專屬的才另寫）。
     ⚠⚠⚠ **不掛旗**（與 `dateCurfew` 的差別）：那一段是「這一次的約會結束了」，
       **每一次送她回來都要演**。掛了旗第二次就不演 ⇒ `endDate` 也跟著不跑
       ⇒ **同行永遠解除不掉**。
     ⚠⚠⚠ **ver -1383：那一句暫代的旁白拿掉了**（Ray：「回到旅店不用顯示她停下腳步」）。
       ⚠⚠ **機制留著、只是沒有台詞**：`lines` 空陣列 ＝ `actDue` 取到之後直接跑收尾
         （同東泊那一段「安靜抵達」的作法）—— `endDate:true` 照樣會跑，
         **同行照樣解除得掉**。這一格不可以整個拿掉，拿掉就沒有人解除同行了。
       ⚠ 有各自的稿就往**城的** `dateBye.by[WHO].lines` 加，這裡一個字都不必動。 */
  dateBye: { node:'inn', lines:[] },
  /* ══⚠⚠ 約會的好感門檻（ver -1096，Ray：「T3 以上可以約會」→「不過這麼前期，
     還是設成 T2 吧，免得連教學都開不了」）══
     **一個數字一個地方**（鐵律 1/7）：`modules/town.js` 讀它、注入給 `inn.js`，
     敲門那一支只比大小，不自己記門檻。
     ⚠ 值＝**好感點數**不是段位號：段寬 20（`progress.tierOf`），T2 的地板就是 20。
       寫段位號的話這裡就得再算一次 `tierFloor`，那是第二個計算點。 */
  dateAff: 20,
  /* 逐人覆寫門檻（ver -1813，Ray：「索約會不設門檻，不論好感高低」）。沒寫的人照上面那一個數字。
     ⚠ 讀取只有 `modules/town.js` 的 `dateNeed(who)` 一支（旅店敲門與「好感不夠就不在房裡」兩邊都問它）。 */
  dateAffBy: { SORANA:0 },
  /* ══⚠⚠ **約會場景事件演完 +3 好感**（ver -1771，Ray：「四女主每次約會完成該場景事件後都 +3 好感」）══
     實作在 `modules/town.js` 段落收尾那一支（`withWho` 的段落演完就給那個人，鐵律 8）——
     不要再在各段落裡逐一寫 `aff`。一個事件拆成兩段（聖索菲亞索菈娜那一條）時，前半寫 `dateAff:0`。
     ⚠ 依路線給不同值寫成 `dateAff:{ <旗>:<值> }`（第一支插著的旗說了算，都沒插＝這裡的預設）——
       雪都瞭望台：`{ ep_m2_route:5 }`（Ray -1772：M2 +5、其他 +3）。 */
  /* ══ 約會好感（ver -2177，Ray：「每個城市第一個約的女孩 +10，一個城市可以觸發多次約會，但只有第一個會加好感 10，
       第二個以後都 +3」）══ 每座城（`townId`）第一次約會演完 +`dateFirstAff`，之後 +`dateMoreAff`。
     ⚠ 算法只有 `modules/town.js` 的 `grantDateAff` 一支；城的「第一次」旗由它插（`date_first_<城>`，一輪內）。
     ⚠ 特殊約會的**額外**加分寫在那一段上（`dateBonus`），疊在這一份上面。 */
  dateFirstAff: 10,
  dateMoreAff: 3,
  /* 巧遇（街上碰到外出的她）：每人每天第一次 +5（ver -2133，modules/town.js 的 meetBonus）。 */
  meetAff: 5,
  /* ══⚠⚠ **出了門就不回來，直到 19:00**（ver -1100，Ray：「角色如果出門，
     在 19:00 之前不會回來」）══
     原本是「一天最多兩次、每次待 `stay` 分鐘」（-575）—— 那會讓玩家走到那一格時
     她剛好回房，讀起來是撲空而不是「她今天出門了」。現在一旦排出門，
     結束時刻一律是這個鐘點。
     ⚠ `perDay` 因此實際上只會成真一次（排到第一次就佔滿到 19:00）——
       欄位留著：它仍然決定「一天有幾個機會擲」（時段切幾個窗），
       只是不會再出現「出門→回房→再出門」。 */
  backHour: 19,
  perDay: 2,             // Ray：一天最多出門兩次
  chance: 0.5,           // 每個窗各擲一次（Ray 只說「可能」，數字暫定）
  stay:  [60, 150],      // 一次在外面待多久（分鐘，窗內隨機；暫定）
  /* ⚠ 這張表的**順序就是旅店四扇門的順序**（modules/inn.js 的 `roster()`）——
     諾薇兒在第一格是既有的版面，不要換。 */
  /* ⚠⚠ **指定地點是逐城的**（ver -1100）：節點 id 本來就逐城不同（帝都的
     `cityhall` 在夏爾村根本不存在），而 Ray 的 Stage9 稿給了夏爾村四個專屬地點
     —— 餐廳（諾薇兒）／村長的家（蕾娜）／湖畔（安雅）／獵人小屋（索菈娜）。
     `nodes` 是不分城的預設，`nodesBy[城id]` 覆寫那一座。
     ⚠ 有指定地點的人**就只出現在那裡**（見 `modules/town.js` 的 `areaFor`）——
       不再加上連接場景，不然「她今天在湖畔」會變成「她可能在任何一條路上」。 */
  /* ══⚠⚠ **碰面的那一段戲**（`meetBy[城id]`，ver -1102，Ray 的 Stage9 稿）══
     `line` 是**單句**（路人單句那一套，點一下收掉）；`meetBy` 是**一整段對白**
     （走劇情播放器，立繪／明暗／打字機與別處一致）。
     · 沒寫 `meetBy` 的城照舊走 `line` —— **帝都一個字都不動**
       （Ray：「帝都還沒有設計約會事件，只會變成無意義的動作」）。
     · `lines`      ＝兩種情況都演的那一段。
     · `meet.lines` ＝**偶遇才有**的收尾（Ray：「約會的時候蕾娜是不會有『啊，你也來啦』
                      的，那是偶遇才會有」）—— 約會時整段跳過。
     · `date.lines` ＝**約會派生**：接在 `lines` 後面（不接 `meet`）。
     ⚠⚠⚠ **派生的判準是「現在正在跟她約會」，不是好感**（ver -1102，Ray：
       「通通約會才派生，全部改成T2」）—— 稿上獵人小屋那格寫的「T3 以上或約會」
       已由這句話統一掉：**四個地點一律只有約會才派生**，門檻一律 `dateAff`（T2＝20，
       那是**約不約得出來**的門檻，在旅店敲門那一關就判完了，這裡不再判一次）。
     ⚠ **地點就是 `nodesBy`／`nodes` 那一份**（鐵律 7）：不要在這裡再寫一次節點 id。
     ⚠ 好感走**既有的** `line.aff`（`modules/town.js` 的 `applyAff`，唯一那個記帳點）
       ＝**演完才記**，而且一天一次（見 `metSet`）。
     ⚠ 獵人小屋那一段**沒有好感**：Ray 的稿只給了另外三個地點的數字（+1／+2／+3），
       這一格他沒寫 —— 空著等他補，不要自己填一個。 */
  who: {
    NOUVELLE: { from:0, dine:'restaurant', nodes:['cityhall','church','grocery'],
                nodesBy:{ shinier:['restaurant'] },
                line:'啊，{N}！我正想著要不要買點什麼回去呢。',
                meetBy:{ shinier:{
                  lines:[ nou('concern','這麼棒的料理，我怕以後吃不到……') ],
                  date:{ lines:[ { speaker:'PLAYER', blank:true },
                                 nou('surprise','咦？你也是嗎？'),
                                 nou('bigsmile','那我們一起吃吧！'),
                                 nou('shy','……我可以再點一份嗎？') ] } } } },   // 約會好感走 grantDateAff（ver -2177）
    RENNA:    { from:0, dine:'cafe',       nodes:['cityhall','church','grocery'],
                nodesBy:{ shinier:['chief'] },
                line:'寫報告寫累了，出來透透氣。',
                /* ⚠ 蕾娜本位左、村長本位右（speakers.js）→ 兩個人自然分兩邊，
                     不必給 `sides` 覆寫（§6.5）。 */
                meetBy:{ shinier:{
                  lines:[ ren('write','原來如此……遺蹟從未有過那樣的反應？'),
                          chf(null,'這個村子建立也不過幾十年，再往前的事我也不清楚。'),
                          chf(null,'不過魔獸的量明顯減少了，謝謝你們啊。'),
                          ren('smile','不會，這是聖王廳應盡的職責……') ],
                  /* ⚠⚠ 「啊，你也來啦。」是**偶遇**才有的（ver -1102，Ray：「約會的時候
                     蕾娜是不會有『啊，你也來啦』的，那是偶遇才會有」）—— 約會是一起
                     走進來的，她不會對身邊的人說「你也來啦」。 */
                  meet:{ lines:[ { speaker:'PLAYER', blank:true },
                                 ren('ask','啊，你也來啦。') ] },
                  date:{ lines:[ { speaker:'PLAYER', blank:true },
                                 ren('arguecute','也不能怪我們啊！從來沒有收到過求救嘛！'),
                                 chf(null,'還不到需要求救的程度啦，魔獸的爪牙價格很好，源源不絕地自己送上門來也很不錯。'),
                                 ren('shockcalm','我這輩子沒想到能聽到這種話……') ] } } } },   // 約會好感走 grantDateAff（ver -2177）
    ANYA:     { from:3, dine:'dessert',    nodes:['grocery'],
                nodesBy:{ shinier:['lakeside'] },
                line:'……嗯。今天的份，還沒吃到。',
                meetBy:{ shinier:{
                  lines:[ any('watch','好漂亮……'),
                          { speaker:'PLAYER', blank:true },
                          any('talk','有，可是都結冰。') ],
                  date:{ lines:[ any('talk','這個地方，我很喜歡……'),
                                 { speaker:'PLAYER', blank:true },
                                 any('shy',''),
                                 any('talkshy','好。') ] } } } },   // 約會好感走 grantDateAff（ver -2177）
    /* ⚠⚠⚠ **索菈娜 S9 才入隊**（ver -1739，Ray：「索則是 stage9 才加入」；-1360 是 S8，
       再之前暫填 5）。安雅同版改 S3（Ray：「安雅在 stage3 才會加入」）。
       `girlsHere()` 依它濾旅店的四扇門 ⇒ S8 之前那一格根本不存在，
       不必再用「好感不夠就當她不在」去近似（見下面夏爾村那一段拔掉的 `absent`）。
       ⚠ `flight/talks.js` 的 `PARTY.sorana` 是**同一件事的另一份**（船上對話），
         兩邊註解互指 —— 改一邊要改另一邊（鐵律 7 的但書）。 */
    SORANA:   { from:9, dine:'bar',        nodes:['grocery','gunstore','guild'],
                nodesBy:{ shinier:['hunter'] },
                line:'喲。難得看你走這條路啊。',
                meetBy:{ shinier:{
                  lines:[ sor('lauaghbig','好，今天的目標是山豬！') ],
                  date:{ lines:[ sor('smirk','要不要來比賽呀？'),
                                 sor('tease','要是你贏的話……就……'),
                                 sor('idea','就算你贏啦！') ] } } } },   // 約會好感走 grantDateAff（ver -2177）
  },
};

/* ══════════════════════════════════════════════════════════════════════
   餐飲街的分店（ver -575；-578 把「店長什麼樣」搬到城上）
   ──────────────────────────────────────────────────────────────────────
   「大城地圖已經規則化，餐飲街方向會出什麼場景取決於同行女伴，或者當下是誰在那個
     區域。」「無女伴、且該場景無分配角色時就是酒吧。」

   判定順序（`modules/town.js` 的 `dineKey()`，只有那一支）：
     ① 同行女伴的 `dine`  ② 現在在餐飲街那一格的人的 `dine`  ③ 都沒有 → `fallback`
   ⚠ 分店只換**背景、地名與路人語**，不是另一個節點 —— 出口、營業時間、店主
     都還是那一格的。
   ⚠⚠ **「哪一家店」是全域概念，「那一家店長什麼樣」是這座城的事**（ver -578）：
     這裡只留店別的中文名；**背景檔名、要不要吃時段差分、路人語**寫在城的
     `dining.scenes[店別]` 上 —— 每座城的餐飲街是不同的四家店，
     用一個共同的檔名後綴去拼一定會走鐘（-575 曾經是 `<節點bg>_cafe`，
     而 Ray 交件的檔名是 `Capital_Cafe`，根本不同源）。
       dining:{ node:'tavern', scenes:{
         cafe:{ bg:'capital_cafe', noTime:true, chatter:[…] }, …
       }}
     · `bg` ＝**完整基底名**（不是後綴）。
     · `noTime:true` ＝這張圖沒有時段差分，候選鏈只試原名 —— 不寫的話會先吃
       `_Day`／`_Dusk`／`_night` 一輪 404（§6.5.4 的候選鏈）。
     · 城裡沒有那一家（`scenes` 沒這個鍵）→ **不換**，照節點原本那一張。
   ⚠ 只寫 `{ node:'tavern' }`（不給 `scenes`）＝那一格只是「可以碰到人的地方」，
     不換分店 —— 北方泊地的四張圖還沒交，現在就是這樣。
   ══════════════════════════════════════════════════════════════════════ */
/* ══ 全城共用的一次性操作提示（ver -3090，Ray：「城鎮移動 降落等需要長按觸發的點 放一次教學提示」）══
   與各城的 `TOWNS[].tips` 同一套（`modules/town.js` 的 tipDue／showTip，鐵律 8），差別只在**不分城**：
   第一次在任何一座城看得到可走的方向箭就教一次。排在各城的 tips 之後（那幾則有劇情條件，先讓它們）。
   · `at:'@arrow'` ＝指著槍棺上第一支亮著的方向箭（沒有亮著的箭就這一次先不教）。
   · 旗標：誰插的＝提示**彈出那一刻**（showTip）；存在 progress 的 flags（`tivot_flags_v1`）；`newRun()` 清 ⇒ 新開一輪會再教一次。
   ⚠ 出航走的是同一支「下」箭（§6.5.4），不另教。飛行頁的降落鈕那一則在 `flight/index.html`（`tip_hold_land`，同一份 flags）。 */
export const GLOBAL_TIPS = [
  { flag:'tip_hold_move', at:'@arrow', withMenu:true,
    text:'按住發光的方向箭　→　蓄滿才會移動（出航也一樣）' },
];

export const DINE = {
  fallback: 'bar',       // Ray：無女伴、該場景無分配角色 → 酒吧
  /* ⚠ `name` **不會出現在畫面上**（ver -580，Ray：地名一律是「餐飲街」）——
     它是除錯與文件用的（`town.outingDebug()` 印得出來）。玩家看得出自己在哪一家
     靠的是背景與路人語，那正是「點進去會進哪邊」這件事本身。 */
  scenes: {
    cafe:       { name:'咖啡廳' },
    restaurant: { name:'餐廳'   },
    dessert:    { name:'甜品店' },
    bar:        { name:'酒吧'   },
  },
};

/* ══⚠⚠⚠ 貝利薩爾：**第一次走到有水的地方**（ver -1409，Ray 交稿）══════════════
   Ray：「第一次走到有水的地方時會跳索拉娜『哇！這地方怎麼到處都是水』…」

   ⚠⚠ **一個段落物件，六格共用**（鐵律 7：一份真相）。「第一次」是**旗標**保證的
     —— `actDue` 跳過旗立起來的段落，所以**先踩到哪一格就在哪一格演**，之後五格
     全部安靜。逐格各抄一份的話，改台詞要改六次，而且必然有一次漏掉。
   ⚠ 也因此**不可以給它 `until`**：那是「別人那一段演完就不再演」，這一段要的是
     「自己演過就收工」＝`flag`（§6.5.4 的 -668）。

   ⚠⚠ **哪幾格「有水」照規格書逐格的描述，不照名字猜**
     （`resources/map/_undercity_spec.md`；憲法 -890：地圖的形狀是圖決定的）：

     | 格 | 規格書怎麼寫 |
     |---|---|
     | 千柱廳 `pillars`    | 柱子**泡在淺水裡** |
     | 獅口水道 `dragonrace` | 水從獅頭石雕口流出、**沿廊而下** |
     | 水牢 `waterjail`    | 地面全是**及膝**的水 |
     | 暗渠 `culvert`      | 水到**腳踝** |
     | 積水甬道 `floodway` | **積水到膝**，壁上一條清楚的水痕線 |
     | 靜水池 `mirrorpool` | 一池不流動的黑水 |

     ⛔ **枯井底 `drywell` 是乾的**（名字就寫著）、**排水崖口 `draincliff` 是排水道
       開在崖壁上的出口**（「腳下沒有路」，戶外）—— 兩格都不算，別被「井」「排水」
       這兩個字帶著走。

   ⚠ **不必寫 `skipIf:'ep_bel_altar'`**（三段提示要寫是因為它們沒有終點）：
     祭壇**只能從積水甬道進**（施工單的驗收條件），而積水甬道就在這張表上 ——
     所以這一段必定在龍出現之前就演完了。
   ⚠ `need:'ep_bel_enter'` ＝走進古城那一段演完才算，同三段提示的起算點。
   ⚠ `sides:{ RENNA:'L' }` ＝四個人同台：索菈娜與安雅本位右、諾薇兒本位左，
     蕾娜碰到安雅就放左（§6.5 那張表）。 */
const BEL_WATER_FIRST = {
  flag:'bel_water', need:'ep_bel_enter', sides:{ RENNA:'L' }, lines:[
    sor('cringe','哇！這地方怎麼到處都是水。'),
    ren('ask','不只是那樣……'),
    ren('talkwork','文獻裡的古城不是這樣子的。'),
    nou('surprise','不是這樣子的？'),
    ren('think','這是大陸曆之前的建築了，但現在看起來卻像是剛剛才被破壞一樣……'),
    any('silent','……'),
  ] };

/* ══⚠⚠ **章節起點：第一拍帶 `stage:N`**（ver -1741，Ray：「按數字升章就好」）══
   `story.js` 讀 `line.stage` 時**只升不降**（-1725），所以 AB／BA 兩條路共用 10～13 的號碼也不會倒退：
   先走的那條把號碼推上去，後走的那條那幾拍是 no-op。
   ⚠ 包在段落上而不是改第一拍：有的段落的台詞是共用常數（`EP_LEAVE_TOMB_LINES`），不可以動到另一個用處。
   ⚠ 各章起點（章節表 `script/progress.js` 的落點）：10-A 初入雪都／11-A 初入古墓／12-A 底層梯廳（那一拍自己寫）／
     10-B 二次進古城／11-B 上船追／12-B 東泊旅店長談／13 東泊隔日（M1 審訊・M2 離店簡報）與走出古墓／14 出墓合流演完。 */
/* 聖索菲亞的五位（Stage 14，ver -1769）：馬努（稿上一直是「？？？」）／小女孩 Loti／少女 Lofa／路人／市政廳櫃台。 */
const mnx = N('MANU_X'), lot = N('LOTI'), lof = N('LOFA'), wkr = N('WORKER_SS'), cnS = N('COUNTER_SS');
const lotN = N('LOTI_N');
const lofN = N('LOFA_N'), man = N('MANU'), rip = N('RIPON'), grd = N('GUARD_SS');   // ver -1793：里朋莊園
const door = (text, extra) => Object.assign({ speaker:'DOORMAN_SS', text }, extra||{});   // 門房：沒有立繪
/* ══ 羅賽爾廢城（ver -1858，Ray 的「羅塞爾廢城_台詞差分」）══════════════════════════════
   四座小祭壇（骨龕／積石塚／王塚／圓塔頂）的「戰後依第幾個跑劇情」共用這一段。
   ⚠ 四支點亮旗（`dunmor_lit_<格>`）就是那一格段落自己的 `flag`（演完才記，鐵律 9：誰插＝那一段演完）——
     背景的 `bgWhen` 靠它換點亮版；**這一次當場**換圖走 `bg:` 那一拍（在感應的白光底下換）。
   ⚠⚠ 四組依「已點亮幾座」（`countOf`）**由多到少**排：旗是整段演完才插的，所以同一段裡數字不會變，
     只會對上其中一組。 */
const DM_LIT = ['dunmor_lit_ossuary','dunmor_lit_cairn','dunmor_lit_kingsbarrow','dunmor_lit_brochtop'];   // ⚠ progress.js 的 Stage 16 章節抄了一份，改一邊要改另一邊
function dmLight(node){
  const sense = { speaker:'NARRATION', text:'', fx:'sense', auto:4400, noSkip:true };
  const lit   = { speaker:'NARRATION', text:'', bg:'dunmor_'+node+'_lit', auto:1500 };
  const at = k => b => Object.assign({}, b, { countOf:{ of:DM_LIT, eq:k } });
  return [
    /* 第四個（前面已點亮三座）。 */
    ...[ sor('point','這裡還有！'), any('scare','好。'), sense, lit,
         sor('watch','那個方向亮起來了。', { se:'se_lightup' }), ren('sigh','終於可以結束了嗎？'),   // 【SE】se_lightup（ver -1859 Ray 交件）
         Object.assign(nou('sadnoeye','趕快離開這個地方吧。'), { map:true }),   // 【開小地圖，標祭壇方向】
         any('silent',''), sor('confuse','你們是怎麼了……還好嗎？') ].map(at(3)),
    /* 第三個 */
    ...[ sor('wave','裝置在這邊！'), any('determine','交給我。'), sense, lit,
         sor('worry','小公主，會不會太累了？'), any('scare','……還好。') ].map(at(2)),
    /* 第二個 */
    ...[ sor('point','這邊，也有一樣的裝置！'), ren('ask','……安雅小姐？'), any('nod','好。'), sense, lit,
         nou('sigh','到底還有幾個呢……？') ].map(at(1)),
    /* 第一個 */
    ...[ sor('excite2','喔，這邊也有奇怪的裝置！'), ren('think','似乎是……比較小的祭壇？'), any('steady',''), sense, lit,
         any('watch','好像……還有。'), ren('think','不止這一個的意思嗎……？') ].map(at(0)),
  ];
}
const DM_SIDES = { RENNA:'L', NOUVELLE:'L' };
/* ══ 羅賽爾廢城・四座小祭壇點滿後的主祭壇（ver -1969，Ray 的「羅塞爾廢城_台詞差分」第 34 列起）══
   演完自動出航，從廢城起飛（Ray：「這一段跑完自動接回飛行畫面從廢城起飛」）＝段落的 `sailOut:true`。
   ⚠ 差分照表；表上查不到的三個：`deseprade`→`desperate`、`misha_si_frontgrit`→`frontgrit`、
     `nouvelle_si_sadnoeye`→`sadnoeye`（同一個鍵的寫法差）。`mishaattack`（米夏「這點成色…」那一拍）
     立繪庫沒有這張 —— ver -1985 那一拍改在刺穿插圖期間講，不放立繪。
   ⚠ 音效：稿上的 `se_drawdagger` → 現有的 `se_drawknife`；`se_march`（撤收）→ 米夏上一場撤收同一套
     `amb:'se_troops'` 三秒淡出；斬殺音 → `se_enemy_slash`；上膛 → `se_weapon_reload`。
   ⚠ 插圖：`037_mishamarch`（米夏的隊伍，行軍聲期間）、`038_mishasting`（主角被刺穿）—— ver -1985 Ray 交件。 */
const rtn = N('RETAINER');
const DM_RELOADS = [{ n:'se_weapon_reload' }, { n:'se_weapon_reload', delay:180 }, { n:'se_weapon_reload', delay:420 }, { n:'se_weapon_reload', delay:530 }];
const DM_ALTAR_MAIN = [
  Object.assign(nou('think','祭壇……好像已經在半啟動狀態了。'), { checkpoint:true, stage:16 }),   // stage 16＝進主祭壇這一拍（Ray -2001）
  any('stare','……'),
  /* 【白光，遺蹟啟動】—— 白光底下換成主祭壇點亮版（Ray：「祭壇沒有換成點亮的差分」）。
     `dunmor_altar_lit` 已交件（ver -1998，Gemini 畫、Ray 驗收；照四座小祭壇 `_lit` 的翡翠綠電路紋）。 */
  { speaker:'NARRATION', text:'', fx:'whiteflash', bgBand:'dunmor_altar_lit', bgNoTime:true, auto:1500 },
  any('surprise','！！'),
  any('nervous','我……明明還沒……'),
  ren('think','……'),
  ren('talkwork','如此一來，作戰課發布的任務就完成了。'),
  ren('smilesoft','一路以來，辛苦各位了。'),
  sor('confuse','老實說我一直覺得很奇怪，讓小公主點亮這些東西到底要幹嘛？'),
  nou('think','說是可以鎮壓禍魘……'),
  sor('confuse','是這樣嗎？完全沒感覺啊！'),
  ren('lookaway','……老實說，我也不確定。'),
  ren('talkserious','只是從送出第一份報告起，聖王廳就積極得可怕，簡直就像……'),
  ren('pause','早就知道安雅小姐的能力一樣。'),
  nou('surprise','欸？那為什麼科爾文副團長……'),
  ren('think','他不可能承認吧。一旦確認了謝索洛夫王女的身份，就必須把人交給帝國不是嗎？'),
  any('silent',''),
  ren('talkserious','下一步會給出什麼指示，我也不敢說，'),
  ren('ask','所以，在事情變得無法回頭之前，我還是想確認一下安雅小姐的想法。'),
  Object.assign(any('curious',''), { eyes:'tear' }),
  nou('bigsmile','不論安雅怎麼決定，我都會支持喔！'),
  ren('remindsmile','前提是在聖王廳的法度之內呢。'),
  { bubbleFx:'note', speaker:'PLAYER', blank:true },
  ren('blush','那、那是……'),
  sor('tease','不用裝啦，蕾娜妳的個性早就被摸透了。'),
  sor('smirk','嘴上說著這不行那不行，到最後出謀畫策的都是妳。'),
  ren('blush','……'),
  ren('blushangry','我、我的事不重要啦，重點是安雅小姐怎麼想！'),
  Object.assign(any('curious',''), { eyes:'tear' }),
  Object.assign(any('talk','……'), { eyes:'tear' }),
  /* 行軍聲（ver -1985，Ray：「安：大家……其實、我——　Se_march」「插圖 037_mishamarch　Se_march 續播」
     「諾：什麼時候……！　Se_march 停」）：稿上的 `se_march` 專案裡沒有這支，用 `se_troops`
     （米夏上一場撤收同一支行軍聲）當循環環境音 —— 安雅這一拍起播、經過插圖、諾薇兒那一拍淡出。 */
  Object.assign(any('talkshy','大家……其實、我——', { amb:'se_troops' }), { eyes:'tear' }),
  { speaker:'NARRATION', text:'', cg:'037_mishamarch', cgNoTime:true, cgPan:'up', auto:2600 },   // 插圖：米夏的隊伍（下往上平移，Ray -2000）
  { speaker:'NARRATION', text:'', cg:null, auto:200 },
  sor('guard','！！', { se:'se_drawknife' }),
  nou('shock2','什麼時候……！', { ambStop:1 }),                                       // 行軍聲停（淡出）
  ren('intense2','被埋伏了嗎……'),
  any('terrify','米夏！'),
  /* 【SE】上膛聲此起彼落（同米夏上一場那一組） */
  mis('frontopen','已經由不得妳任性了。現在就跟我走。', { se:DM_RELOADS }),
  any('desperate','……'),
  sor('guardtalk','看不出來她不願意嗎？虧你還是做哥哥的！'),
  mis('talk','正因為是哥哥，所以才看不下去。'),
  mis('talk','妳要被騙到什麼時候？'),
  Object.assign(any('talk','我……'), { eyes:'tear' }),
  mis('frownopen','這些傢伙只是在利用妳的惡夢之力，解放因果鎖而已！'),
  nou('furious','我們是為了鎮壓禍魘——'),
  mis('closeopen','愚昧。'),
  ren('coldstare','……'),
  mis('talk','你們啟動了遺蹟之後，禍魘有減少過一匹嗎？'),
  sor('guard','！！'),
  mis('sideopen','聖王廳覬覦失落遺蹟，可不是這一兩百年內的事。'),
  any('silent','……'),
  ren('determine','……'),
  ren('talkwork','沒錯，我確實是利用了安娜殿下。'),
  nou('shock2','！'),
  ren('talkserious','只要她還有利用價值，我就能用聖王廳的立場保護她。'),
  ren('shout','即使是……不知道要從誰的手上保護她！'),
  Object.assign(nou('happy','蕾娜小姐……'), { eyes:'tear' }),
  mis('closeopen','無恥之輩，多言無用。'),
  mis('frontgrit','拿人。'),
  { battle:'dm_misha_guards' },                                    // 護衛戰
  mis('sideopen','看來不只是裝飾啊。'),
  rtn('front','殿下，十分抱歉……'),
  mis('sideopen','退下吧，不能在這裡折損兵力。'),
  mis('draw','', { se:'se_sworddraw' }),                            // 【SE】拔刀
  mis('drawopen','由我來當你們對手。'),
  { battle:'dm_misha', onLose:'dm_misha_lost' },                    // 米夏戰（打不贏：NI → 劇情殺）
  sor('determine','呃——', { label:'dm_misha_lost' }),
  nou('desperate',''),
  ren('meltdown','怎麼會……'),
  ren('shockopen','竟然是團長級別的怪物……'),
  { speaker:'PLAYER', blank:true, se:'se_weapon_reload' },                             // 【SE】上膛音
  /* 【SE】斬殺音＋【插圖】主角被刺穿（ver -1985，Ray 交件 `038_mishasting`）。米夏那句在插圖期間講，不放立繪
     （表上寫的 `mishaattack` 立繪庫沒有 —— 有插圖就不需要了）。 */
  /* 突刺：`se_slash`＋震動與插圖**同一拍**（Ray -2002：「slash 播太慢，上膛音後馬上播」——
     -2000 拆成兩拍、等插圖亮出來才播，被退回）。 */
  { speaker:'NARRATION', text:'', cg:'038_mishasting', cgNoTime:true, cgPan:'up', se:'se_slash', shake:true, auto:2600 },
  mis(null,'這點成色還想成王……？不自量力。'),
  { speaker:'NARRATION', text:'', cg:null, auto:200 },
  any('crying','住手！'),
  any('crying','我會……照米夏說的做……所以住手！'),
  mis('fight','……'),
  mis('drawopen','也罷。', { se:'se_swordcease' }),                  // 【SE】入鞘音
  mis('talk','走。'),
  any('determine','我會、照米夏說的、做，但是！'),
  any('angry','要由他們，帶我、進帝都！'),
  mis('frownopen','……妳說什麼？'),
  any('argue','如果我、跟你走、你會把大家都殺掉！'),
  nou('shock','！！'),
  mis('close','……'),
  mis('closeopen','哼。'),
  mis('sideopen','畢竟是雙胞胎，沒人比妳更瞭解我。'),
  any('angry',''),
  rtn('front','殿下，與其由我軍護送安娜殿下到薩梅爾，不如……'),
  mis('close','……'),
  mis('closeopen','也罷。這次就依妳。'),
  mis('sideopen','但是別忘了，我仍然可以取他們性命。'),
  mis('back','我一個人就可以。'),
  { speaker:'PLAYER', blank:true, se:'se_weapon_reload' },                             // 【SE】上膛音
  mis('back',''),
  any('panic','不要！'),
  nou('help','別再動了！會死的！'),
  ren('determine','……'),
  ren('askserious','米海爾殿下，若我們護送安娜殿下進入帝都，您當真能放過我們？'),
  sor('angry','喂！蕾娜！'),
  mis('sideopen','……你們的命，我沒有興趣。'),
  ren('think','……'),
  mis('sideopen','到了帝都，自會有人接應。'),
  any('worry',''),
  mis('sideopen','安娜，'),
  any('terrify',''),
  mis('sideopen','完成妳的使命。這是妳僅存的價值。'),
  mis('back','撤收。'),
  Object.assign(any('desperate',''), { hide:['MISHA'], amb:'se_troops', ambStop:3000 }),   // 撤收（稿上 se_march ⇒ 同上一場的 troop 三秒淡出）
  sor('sad','小公主……'),
  any('runworry','', { se:'se_steps' }),          // 腳步聲在她跑過來這一拍（Ray -2002：「se_step 在前一拍播」）
  any('worry','你、沒事了嗎？'),
  { speaker:'PLAYER', blank:true },
  nou('sadnoeye','治癒術式在起作用了，沒事的。'),
  any('talk','對不起……大家、我……'),
  any('talk','我得到、薩梅爾的帝都去……'),
  ren('evaluate','……是有什麼想見的人嗎？'),
  any('silent','……'),
  nou('talk','如果只是到帝都，應該沒什麼問題吧？'),
  sor('talk','對呀！而且那個哥哥也不敢追到帝國中心吧？'),
  ren('think','……'),
  ren('talkwork','好。就回帝都。但是安雅小姐，'),
  ren('remind','有什麼其他的想法，隨時都可以告訴我們喔。'),
  any('silent','……'),
];
/* ══ 返回帝都（ver -2102，Ray 的稿，台詞一字未改）══════════════════════════════════
   廢城主祭壇那一段（`DM_ALTAR_MAIN`）演完自動出航 → 飛行畫面那一段在 `flight/index.html` 的 `crFlightMaybe`
   （開大地圖標帝都）→ 降落帝都，抵達攝政王廣場就演這一段（`need:'dm_altar_done'`）。
   ⚠ 帝都的章節窗是 [0,1]，這一段明寫 `fromStage:17` 才不會被窗擋掉（storyOff 的例外）。
   ⚠ **Stage 17**（ver -2107）＝廢城升空那一刻起（flight 的 crFlightMaybe 升章）。
   ⚠ 差分名照表；表上查不到的取最接近的：`lookasidetalk`→`lookawaytalk`、`raisehand`→`risehand`、
     `evalutating`→`evaluate`、`asksious`→`askserious`、`terrifying`→`terrify`、`sobbing`→`sob`、
     `deseprade`→`desperate`、`surprised`→`surprise`（索）、`smilebig`→`lauaghbig`（索）、
     諾 `confuse`（她沒有這張）→`surprise`、索 `furious`→`angry`；「索：小公主沒有訓練嗎？」稿上沒寫差分 →`talk`。
   ⚠ 「諾：『妳怎麼知道！』Sorana_SI_surprised」：圖是索菈娜的 ⇒ 當成索菈娜講（等 Ray 確認）。
   ⚠ 音效：`se_heels`→`se_highheels`、`se_sturm`→`sturm`（`ambVol:0.4` 小聲循環）、翻頁→`se_page3`、
     低頻魔物咆哮→`se_monsterroardeep`（ver -2110 Ray 改定）、`se_kidlaughter` 孩童笑聲（ver -2104 進庫）。
   ⚠ 蕾娜念的日期（ver -2111）照遊戲時間算：見那幾拍上面的說明。
   ⚠ 收尾：蕾娜說「想回旅店洗澡睡覺」⇒ 演完走回旅店（`goto:'inn'`，我的判讀，Ray 可改）。 */
const cbo = N('CAPI_BOY'), cmo = N('CAPI_MOM');
const CR_SIDES = { RENNA:'L', NOUVELLE:'L', SORANA:'R', ANYA:'R', CAPI_BOY:'R', CAPI_MOM:'R' };
const CAP_RETURN = [
  Object.assign(nou('shock','終於……回到本國了。'), { checkpoint:true }),
  nou('relief','總覺得經歷了好長的旅途。'),
  sor('surprise','這地方也太大了吧！跟這比起來雪都就像小鎮一樣。'),
  any('scare','', { se:'se_steps', amb:'se_kidlaughter' }),                 // 孩童笑聲＋腳步同時
  cbo('front','媽媽！我要吃蘋果派！'),
  cmo('front','好好，慢點跑，別撞到修女大人們——', { ambStop:1, hide:['CAPI_BOY'] }),   // 笑聲在這一格淡出
  any('silent','……', { hide:['CAPI_MOM'] }),
  any('nervous','人……'),
  nou('worry','安雅？怎麼了嗎？臉色看起來很蒼白喔？'),
  any('talkshy','這裡的人……很多……'),
  sor('side','那是當然的吧！這可是帝國的心臟啊。'),
  sor('lauaghbig','怎麼啦，被嚇到了嗎？'),
  ren('upset','說什麼傻話，人家可是謝索洛夫的公主。'),
  sor('amaze','對耶！'),
  /* 畫面猛烈紫紅負片瞬閃＋心跳重音＋遠處的低頻魔物咆哮。 */
  /* ver -2109／-2110（Ray）：低吼用 `se_monsterroardeep`、這一拍起 BGM 換 Anya & Misha（Glass Cradle）。 */
  { speaker:'NARRATION', text:'', tintHold:'nightmare', shake:true, auto:700, bgm:'glasscradle',
    se:['se_flight_heartbeat', { n:'se_monsterroardeep', delay:250 }] },
  any('terrify','！！', { tintHold:null }),
  any('terrify','不……不行……'),
  ren('curious','安雅小姐？'),
  any('sob','會死……'),
  any('desperate','大家……都會死掉的……！'),
  nou('surprise','安雅？'),
  { speaker:'NARRATION', text:'', se:'se_steps', hide:['ANYA'], auto:700 },
  sor('surprise','喂！小公主！？'),
  /* ver -2192（Ray 改稿）：火車經過擋路。ver -2193（Ray：「火車音要一直播到這一幕結束」）——
     走環境音循環（`amb`），收在下面換場那一拍的 `ambStop`（跟著黑幕淡出）。 */
  { speaker:'NARRATION', text:'', amb:'se_flight_train', auto:800 },
  ren('command','快追！她想往城外跑！'),
  sor('surprise','妳怎麼知道！'),
  nou('cringe','火車好礙事！'),
  { speaker:'PLAYER', blank:true },
  { speaker:'NARRATION', text:'', se:'se_steps', auto:600 },
  ren('command','別管我們，快去！'),
  sor('back','噢！'),
  { speaker:'NARRATION', text:'', se:'se_steps', auto:700, ambStop:1, hide:['RENNA','NOUVELLE','SORANA','ANYA'] },   // 火車聲在這裡淡出
];
/* ══【場景：帝都郊外 廢棄風車荒地】══（ver -2197 拆出來：前半在廣場演完 → 直接移到帝都外郊城外（ver -2199）→ 單向走到廢風車那一格演這一段）
   BGM：稿上寫 Entangle → Ray 改 result → ver -2109 再改 missionfailed ＝ Hesitation（`failed` 別名，ver -2110 Ray 確認）
   → ver -2200 拿掉換曲（Ray：「同一首播到完」），整段沿用 Glass Cradle。
   背景由節點給（`outer_windmill_dusk`），舊的厚塗 `capital_outskirts_dusk` 不再引用。 */
const CAP_RETURN_WINDMILL = [
  { speaker:'NARRATION', text:'', amb:'sturm', ambVol:0.4, auto:1400 },   // ver -2200：不換曲（Ray：同一首播到完），原本這裡換 `failed`
  any('sob','哈啊……哈啊……'),
  { speaker:'PLAYER', blank:true, se:'se_walk' },
  any('sob','……別管我'),
  { speaker:'NARRATION', text:'', se:'se_steps', auto:600 },
  sor('excite2','小公主！'),
  any('sob','拜託……別再管我了……讓我一個人……'),
  { speaker:'PLAYER', blank:true },
  any('desperate',''),
  sor('confuse','有你這麼安慰人的嗎？'),
  { speaker:'NARRATION', text:'', se:'se_steps', auto:600 },
  nou('worry','安雅！沒事吧？'),
  any('desperate','……'),
  { speaker:'NARRATION', text:'', se:'se_highheels', auto:700 },
  ren('pause','哈啊——真是的……'),
  ren('talkwork','答應米海爾殿下要進帝都的妳，一看到那些毫無防備的街道和平民……'),
  ren('askserious','就後悔了，是嗎？'),
  any('nervous','……！'),
  ren('commandsoft','安雅小姐。'),
  ren('evaluate','一路上妳好幾次想說，又好幾次吞回去的話，'),
  ren('invite','現在……可以告訴我們了嗎？'),
  any('silent','……'),
  any('talk','我……'),
  any('desperate','我是……『毒』……'),
  nou('shock','毒？'),
  any('talk','我和米夏，都是『惡夢之主』碎片的、憑依者。'),
  sor('confuse','惡夢……之主？'),
  nou('explain2','紫月神話的終焉之神喔。我記得文獻裡說的是——'),
  ren('lookawaytalk','『凌駕因果的無序惡夢』。'),
  sor('think','凌駕因果？什麼意思？'),
  ren('coldstare','就像夢境一樣。明明從未發生過的事，意識到的時候，卻已經成為了理所當然的『過去』。'),
  ren('determine','由『現在』決定『過去』的禁忌之力。'),
  sor('confuse','……怎麼感覺妳好像早就已經知道了？'),
  any('silent','……'),
  ren('invite','……抱歉，請安雅小姐繼續說下去。'),
  any('silent','……'),
  any('answer','永夜之後……我的力量失控、禍魘憑空、出現！'),
  any('answer','父王、為了控制、讓我把力量、灌注給別人……'),
  nou('surprise','就是……跟聖徒化很像的那個……？'),
  any('desperate',''),
  any('desperate','可是、人類、無法承受、'),
  any('desperate','每一次、精神都會被……燒燬……'),
  any('cryhard','只有娜塔莉！還有……'),
  { speaker:'PLAYER', blank:true },
  ren('think','天生高承受力的人類跟……HUND體制下完成的載體嗎？'),
  any('cryhard','燒燬的人、越來越多、禍魘、無法阻止！父王、最後、決定……'),
  any('cryhard','把我、處決……'),
  sor('angry','怎麼會有這種事！'),
  ren('sad','不是『埋葬』，而是『處決』嗎……？'),
  any('cryhard','父王也、不願意！但是！'),
  any('desperate','只要我、還活著、就會一直有人……死去。'),
  nou('sad','……'),
  any('cry','最後、是米夏、救了我……'),
  sor('amaze','那個哥哥……？'),
  any('cry','米夏說，讓我、潛進帝都、產生禍魘……'),
  ren('think','就可以擾亂後方，讓北方前線的帝國軍進退兩難吧。'),
  any('cry','……'),
  ren('lookaside','而且，禍魘如何產生根本無從得知，藏身帝都的安雅小姐就像一劑無法被找到的猛毒。'),
  any('cry','蕾娜……早就知道？'),
  ren('think','懷疑而已。襲擊北境的禍魘、願意跟著我們回聖王廳的妳、還有科爾文想將妳安置在帝都的意圖……'),
  ren('commandsoft','令兄的出現，才證明了我的猜想。'),
  nou('shock','科爾文副團長？他為什麼要讓禍魘出現在帝都……'),
  ren('lookaside','不完全是他。只是這樣對聖王廳更有利。'),
  sor('confuse','啥？那不是妳們自己的國家嗎？'),
  { speaker:'PLAYER', blank:true },
  ren('remind','沒錯。一般士兵難以應付禍魘。一旦爆發，帝國就必須向聖王廳的聖約騎士團求援。'),
  ren('remind','一切，都只是君權與神權間的博弈罷了。'),
  nou('cringe','好過份……'),
  sor('angry','那個豆芽男也太陰險了吧！'),
  { speaker:'PLAYER', blank:true },
  nou('shock','！！'),
  ren('coldstare','……是啊。一路執行聖王廳命令的我們和他，也差不了多少。'),
  ren('coldstare','不過……安雅小姐。'),
  ren('askserious','妳和令兄是雙胞胎吧？而且他明顯也承繼了惡夢之主的力量。'),
  ren('askserious','難道他不會產生禍魘嗎？'),
  any('talk','米夏從小、就被嚴格、訓練……跟我不同。'),
  any('talk','他可以駕馭、惡夢之力。'),
  sor('talk','小公主沒有訓練嗎？'),
  any('talkshy','父王、嬌縱我、所以……'),
  nou('worry','……您父親，一定也很痛苦吧？'),
  any('desperate','……'),
  ren('check','這就是我想確認的。'),
  { speaker:'NARRATION', text:'', se:'se_page3', auto:700 },               // 翻頁音
  /* 日期跟遊戲時間掛勾（ver -2112，Ray：「不是記進城，記事件」）：`{VD:事件?退路天數+加幾天}`（見 story.js 的 subst）。
     北泊＝娜塔莉戰打完那天（np_natalia）；瓦爾士＝羽蛇強制戰那天（valse_serpent）；
     木雅克＝第一次進木雅克神殿那天（muyak），之後依序再往後推 9／15／13 天（累加）。
     跳章沒有記錄：開局第 7 天起算（Ray）——北泊 7、瓦爾士 9、木雅克 10（後兩個我照順序排）。 */
  ren('checktalk','{VD:np_natalia?7}，北方泊地來源不明的禍魘討伐52體。'),
  ren('checktalk','{VD:valse_serpent?9}，瓦爾士空域大型禍魘一體。'),
  ren('checktalk','{VD:muyak?10}，木雅克遺蹟不明禍魘討伐43體。含一體異化禍魘……{VD:muyak?10+9}31體、{VD:muyak?10+24}27體、{VD:muyak?10+37}9體……'),
  nou('surprise','數量……在減少？'),
  ren('write','沒錯，從夏爾村開始我就把『永夜以來就存在的禍魘』跟『憑空出現的禍魘』分開記錄。'),
  ren('checktalk','到深淵樹海之前，懷疑因安雅小姐而生成的禍魘，幾乎可以說是歸零了。'),
  any('curious','為什麼……'),
  ren('think','我不確定……但是妳剛剛說了，令兄是在訓練中得到了控制力量的能力。'),
  { speaker:'PLAYER', blank:true },
  sor('surprise','啊！'),
  nou('happy','難道說，跟我們一起經歷的戰鬥……！'),
  ren('command','有可能。或許安雅小姐已經漸漸掌握了力量的使用方式。'),
  any('curious',''),
  sor('lauaghbig','還得多虧你耶！承受那種奇怪的力量那麼多次竟然跟沒事人一樣！'),
  { speaker:'PLAYER', blank:true },
  nou('sadsmile','跟沒事人一樣嗎……？'),
  ren('lookaside','……'),
  ren('lookawaytalk','總之，'),
  ren('laugh','我累了！好煩呀！'),
  nou('surprise','欸？'),
  ren('tire','一路奔波，又是古墓又是小偷龍的、從天上摔下來現在還被人追殺，'),
  ren('tire','啊——真想回旅店好好洗個澡睡一覺啊！'),
  sor('cringe','蕾娜……吃壞肚子了嗎？'),
  ren('upset',''),
  any('nervous','？？？'),
  ren('stare','所以說，安雅小姐，'),
  ren('smile','現在就先放心交給我們，好好休息一下吧。'),
  any('curious',''),
  nou('bigsmile','對呀！有什麼事，好好整理一下再說嘛！'),
  any('talk','可是……我……'),
  ren('bow','『安娜殿下』怎麼想，我管不著。'),
  any('silent',''),
  ren('remindsmile','但是，'),
  ren('remindsmile','要是『安雅小姐』能一起來就好了呢。'),
  any('shy',''),
  any('shysmile','嗯！'),
  { speaker:'NARRATION', text:'', fadeOut:3000, auto:3100, hide:['RENNA','NOUVELLE','SORANA','ANYA'] },   // 三秒轉景帝都旅店（ver -2114）
];
/* ══ 薇拉馮德（ver -2208，Ray 的稿＋差分表 `薇拉馮德_台詞差分.xlsx`，Ray：「先接到 206 列」）══════════════════════
   四段：① 抵達（圓環廣場，碼頭戰之後第一次進城）② 莊園大門＋大廳（走到莊園就演，演完回旅店）
         ③ 旅店（茉莉安排的酒店）④ 敲蕾娜的門：T2 以下「我累了」、T3 以上夜談（演到第 206 列「哈哈……」為止）。
   差分照 Ray 改過的那一份表（表上寫檔名的那幾格換成 expr 鍵）。
   ⚠ 暫代（等 Ray）：莊園大廳沒有室內背景 → 借里朋莊園大廳 `sofiaout_hall`；關門音沒有檔 → 借 `se_dooropen`；
     夜談的兩張拉門插圖（眼眶泛紅／偷笑）還沒有圖 → 先不放插圖，蕾娜那句用 `smile`。 */
const mol = N('MOLLY'), molQ = N('MOLLY_Q'), rob = N('ALBERT'), aar = N('AARON');
const VF_SIDES = { RENNA:'L', NOUVELLE:'L', SORANA:'L', ANYA:'L', AARON:'R', ALBERT:'R', MOLLY:'R', MOLLY_Q:'R' };
const VF_ARRIVE = [
  /* ver -2209（Ray）：之前來過（`vf_visited_early`）開頭兩句換掉，其餘相同。 */
  Object.assign(nou('happy','這就是……薇拉馮德！'), { checkpoint:true, skipIf:'vf_visited_early' }),
  sor('excite2','好熱鬧！跟帝都的感覺完全不一樣！', { skipIf:'vf_visited_early' }),
  Object.assign(nou('happy','薇拉馮德總是很熱鬧呢！'), { checkpoint:true, onlyIf:'vf_visited_early' }),
  sor('excite2','這裡的人不管什麼時候看都一副很忙的樣子呢！', { onlyIf:'vf_visited_early' }),
  ren('remind','這可是連敵對國都承認的『世界中心』啊。'),
  any('scare',''),
  ren('think','情報還被科爾封鎖著。眼下沒有比這裡更安全的地方了。'),
  nou('worry','可是……這裡還是聖王廳的教區……'),
  ren('remindsmile','說是教區，可是薇拉馮德的人討厭聖王廳喔。'),
  sor('confuse','啊？為啥？'),
  ren('awkward','很多原因啦。'),
  any('lookup',''),
  ren('command','不過，我們也沒有時間磨蹭。'),
  ren('determine','直接去敲薇拉馮德莊園的門吧。'),
  ren('lookdown','只是不知道……我這個名字還派不派得上用場……'),
  { speaker:'PLAYER', blank:true },
  nou('worry','對啊。第一次看到蕾娜小姐那麼緊張……'),
];
const VF_MANOR = [
  /* ── 莊園大門 ──（ver -2209，Ray：「第一次走進薇拉馮德莊園要長轉景三秒黑幕」「進莊園 bgm 改 result」）
     act 寫 `darkStart`＝黑著抵達；這裡停三秒再淡入，亞隆第一句換 Result（一路放到旅店那一格才回城的曲子）。 */
  { speaker:'NARRATION', text:'', auto:3000, checkpoint:true },
  { speaker:'NARRATION', text:'', fadeIn:1200, auto:1300 },
  aar('armscross','妳這麼說，讓我很為難啊。', { bgm:'result' }),
  aar(null,'就算妳真是蕾姬娜大人，也不能憑一句話就要見家主。'),
  aar('closedsmile','容我提醒，您可不是薇拉馮德家的人呢。'),
  ren('apologize','那件事……責任在我！但還請通報一下，我有至急之事……'),
  aar('attention','那就留下聯絡方式，靜候通知。'),
  sor('whisper','怎麼回事？蕾娜她們家，應該更高貴吧？', { bubbleFx:'whisper' }),
  nou('whisper','單論爵位的話是這樣，但是……', { bubbleFx:'whisper' }),
  aar(null,'不管有什麼事，都請先等著。'),
  aar('armscross','可我話放在前頭，聖王廳的人想進莊園，先讓治安廳開搜查令出來！'),
  ren('argue','不、我們不是……'),
  rob('talk','什麼事啊？在大門口吵吵嚷嚷的！'),
  aar('attention','父親！'),
  rob('sideeye','聖王廳的諸位，莫不是想又想把咱們家主押走吧？'),
  ren('argue','我們……不是以聖王廳的身份來拜訪的。'),
  ren('apologize','還希望，您能看在舍弟海里希的薄面上……'),
  rob('surprise','海里希？您難道是……蕾姬娜小姐嗎？'),
  ren('apologize','是。'),
  rob('closedtalk','看來您在聖王廳遲遲不肯還俗這件事不是假的呢。'),
  ren('apologize','……'),
  aar('armscross','哼，寧可一輩子待在聖王廳嗎？還真是瞧不起人啊。'),
  rob('talk','夠了，亞隆。太失禮了。'),
  aar('confuse',''),
  Object.assign(rob('bow','十分抱歉。正如您所知道的，我們南境重視契約精神，再加上聖王廳過去與主家的過節……'), { flip:true }),
  ren('talkserious','不瞞您說，正是因為那個『過節』，我才斗膽求見。'),
  ren('determine','我……不是來乞求原諒，而是帶著一筆『交易』來的。'),
  rob('surprise','……交易嗎？'),
  rob('sideeye','雷納德……子爵大人駐守在外，現在領內的事務……'),
  ren('determine','我知道。我就是來找那一位的。'),
  rob('closedtalk','好吧。您是做好相當覺悟才來的呢。'),
  ren('side','是。薇拉馮德的家風，我很清楚。'),
  rob('talk','那就好。亞隆，帶客人去見總管。'),
  rob('blindeye','要做『生意』，那就沒有不談的道理。'),
  aar('confuse','……知道了。'),
  /* ── 莊園大廳（暫借 `sofiaout_hall`，見檔頭）── */
  { speaker:'NARRATION', text:'', fadeOut:900, auto:1000, hide:['RENNA','NOUVELLE','SORANA','ANYA','AARON','ALBERT'] },
  { speaker:'NARRATION', text:'', bg:'sofiaout_hall', fadeIn:900, auto:1000 },
  sor('amaze','好誇張的房子……'),
  nou('surprise','跟聖王廳截然不同的氣派呢。'),
  { speaker:'NARRATION', text:'', se:'se_highheels', auto:900 },
  molQ('superior','貴安，蕾姬娜小姐。十多年沒見，長得亭亭玉立了啊。'),
  ren('surprise','瑪麗安小姐……還記得我嗎？'),
  molQ('eyesmile','當然。小時候的驕縱模樣還歷歷在目呢。'),
  mol('softsmile','還有，像以前一樣叫我茉莉就好了。'),
  sor('surprise','嬌縱？那個蕾娜嗎？'),
  nou('whisper','我也不知道啊！'),
  any('curious','？？？'),
  ren('cough',''),
  mol('talk','不過我倒是蠻意外的。您竟然會來敲薇拉馮德家的大門。'),
  mol('superior','事到如今，可別告訴我您回心轉意了。'),
  ren('apologize','……'),
  ren('talkserious','我就開門見山說了。'),
  ren('determine','我們正被聖王廳追捕，希望您能暫時提供庇護。'),
  mol('gossip','追捕？蕾姬娜小姐看起來並沒有以前那樣淘氣呀？'),
  ren('lookup','那是因為……'),
  mol('serious','不論如何，我們跟聖王廳的關係不好，也不代表家族願意為了您與教廷為敵。'),
  ren('apologize','……'),
  mol('closedtalk','特別是被放逐到修道院的您，怕是沒有什麼像樣的籌碼吧？'),
  nou('shock','放……逐？'),
  { speaker:'PLAYER', blank:true },
  ren('shout','快住口！'),
  sor('surprise',''),
  ren('apologize','對不起……我沒事的。'),
  ren('apologize','茉莉小姐說得沒錯。對海森伯格家來說，我已經是不存在的人。'),
  ren('talkserious','但是，海里希一再告訴我子爵是了不起的人物，前陣子被升為副官還開心得特地寫了信給我……'),
  ren('apologize','兩家雖無深交，還請您看在海里希與子爵的師徒之情……'),
  mol('stern','……'),
  mol('ask','就這樣？'),
  ren('lookdown','！！'),
  mol('talk','雷納德大人確實挺喜歡令弟。不過他只管軍務，領務是我說了算。'),
  mol('serious','恕我直言，要與聖王廳為敵，侯爵的嫡子連擔保品都算不上。'),
  mol('superior','特別是現在這個世道。聖王廳藉著禍事擴權，十三課的妳比我清楚。'),
  ren('lookdown','……'),
  mol('closedtalk','實在不好意思，請回吧。'),
  ren('apologize','……'),
  ren('sad','茉莉小姐，如果說我願意……'),
  mol('order','別太自大了。可別忘記您親手在薇拉馮德家紋上抹的泥。'),
  ren('apologize','我……'),
  any('determine','那、加上我的話呢？'),
  nou('surprise','安雅？'),
  sor('surprise','小公主？'),
  /* 插圖：安雅表明身份 → 回到背景（Ray 的稿） */
  any('determine','我、乃謝索洛夫皇國第二王女。', { cg:'042_annadeclare', cgNoTime:true, show:false }),
  any('determine','安娜˙謝琳娜˙謝索洛夫。', { show:false }),
  mol('surprise','……', { cg:null }),
  mol('ask','安娜殿下，怎會紆尊降貴到這敵陣之中？'),
  ren('command','安娜殿下有著聖王廳垂涎的才能……就像的當年阿奎盧斯大人那樣！'),
  ren('argue','聖王廳的追捕我自行應對，但請至少為她提供保護！'),
  mol('think','……'),
  mol('lookdown','第二王女，也不過是……第三順位繼承人吧？'),
  any('answer','……是。我有一個姐姐，和一個……。'),
  any('sad','……哥哥。'),
  mol('talk','那麼殿下，希望得到什麼樣的幫助？'),
  ren('argue','只要在我們跟——'),
  mol('order','蕾姬娜小姐，我是在跟安娜殿下說話。'),
  ren('apologize','……'),
  any('answer','讓我……向父王……向本國確認一些事、然後、我就離開！'),
  mol('stern','……'),
  mol('serious','這種事，要被解讀成間諜或叛國行為都不奇怪吧。'),
  nou('shock','！！'),
  ren('lookdown','……'),
  sor('serious','……'),
  mol('closedtalk','事關重大，我不能馬上決定。'),
  mol('think','不過，也不是完全沒有餘地。'),
  mol('softsmile','如果您願意相信我，就請先在薇拉馮德城歇腳吧。'),
  mol('talk','若是只有蕾姬娜小姐一行，我還能收留。'),
  mol('closedtalk','安娜殿下身份敏感，恕不能招待，還請諒解。'),
  any('determine','我明白。'),
  mol('order','亞隆。'),
  aar('attention','是。'),
  mol('order','在廣場酒店為安娜殿下準備最好的房間。'),
  nou('risehand','我、我們也一起！'),
  mol('surprise','全員嗎？'),
  sor('talksmile','當然！'),
  mol('talk','可以。那麼這位神父……'),
  ren('talkserious','他也跟我們一起。'),
  mol('surprise','唉呀。'),
  mol('surprise','好吧。保險起見，還是單獨為他備間房吧。'),
  sor('tease','我可以跟他一間房沒關係的喔。'),
  { speaker:'PLAYER', blank:true, bubbleFx:'blush' },   // 稿：主角空白，對話框泛紅
  ren('upsetstare',''),
  nou('stare',''),
  any('dizzy',''),
  aar('confuse','……這什麼情況？'),
  mol('gossip','好像比舞台劇更有意思呢。'),
  { speaker:'NARRATION', text:'', fadeOut:1200, auto:1300, hide:['RENNA','NOUVELLE','SORANA','ANYA','AARON','MOLLY'] },
];
const VF_INN = [
  Object.assign(ren('meltdown','……'), { checkpoint:true }),
  nou('worry','……'),
  nou('concern','……'),
  any('sad','蕾娜小姐……'),
  any('talkshy','對不起、我擅自……'),
  ren('smile','為什麼要道歉呢？要不是安雅小姐挺身而出，我們就沒有退路了。'),
  nou('worry','蕾娜小姐……妳還好嗎？'),
  ren('smile','沒事啦。'),
  ren('sigh','那是可『教母』瑪莉安啊，沒被她生吞活剝就不錯了。'),
  nou('concern','那個人……有點可怕。'),
  ren('remind','『南境三女傑』之一，能不可怕嗎？'),
  sor('confuse','那是什麼？很厲害嗎？'),
  nou('think','『教母』瑪莉安、『鐵夫人』奧莉薇亞，還有……'),
  nou('explain2','『女武神』黛菲娜！'),
  sor('surprise','這我知道！在綠月被暗殺的太子妃！'),
  ren('lookdown','沒錯。拿著父親和弟弟的名字就想來談判的我，實在太天真了。'),
  ren('apologize','對不起啊，沒幫上什麼忙。'),
  any('shakehead',''),
  any('answer','蕾娜小姐……比我認識的任何一個貴族、都高潔！'),
  any('talkshy','我、不會說……可是！'),
  ren('smile','謝謝。'),
  ren('smile','我還擔心老是擺貴族架子會惹人嫌呢。'),
  ren('meltdownsmile','明明，早就被家族給遺棄了……哈哈。'),
  nou('sad','蕾娜小姐……'),
  ren('smile','那，我有點累了。先去休息囉。'),
  sor('confuse','喔、喔……', { hide:['RENNA'] }),
  { speaker:'NARRATION', text:'', se:'se_dooropen', auto:800 },   // 稿：關門音（沒有檔，暫借開門音）
  sor('lookaway','她那是怎麼啦？家族什麼的，很嚴重嗎？'),
  nou('sad','……被送到修道院的貴族子女，一定背負著什麼過去。'),
  nou('steady','但是……我不認為那樣的蕾娜小姐，會犯什麼需要被流放的錯。'),
  any('silent','……'),
  sor('lookaway','誰知道呢？這種事得她自己願意講。'),
  sor('side','不過她那種人只會自己悶著。到了明天大概又是一如既往的笑容吧。'),
  nou('sad','要是……她願意和我們聊聊就好了。'),
  /* 稿：T3 以上主角會有提示訊息（旁白＝主角自己的念頭）。 */
  { speaker:'NARRATION', text:'還不算太晚……要找她聊聊嗎？', tierWho:'RENNA', tierMin:3, hide:['NOUVELLE','SORANA','ANYA'] },
];
/* 敲蕾娜的門（`innStage1.rennaAlt`）：T2 以下只回一句（每次都一樣）；T3 以上演夜談，演完插 `vf_renna_night` 就不再演。
   ⚠ 先接到第 206 列（Ray）——「蕾娜落淚」插圖之後、賽西莉與尼莫那一段還沒接。 */
/* 夜襲那一段的兩張背景（ver -2273，Ray）：敲門＝走廊房門前；尼莫戰與戰後＝窗戶破碎的房間。
   ⚠ 破窗房間（美術 ver -2277 交件，只有夜景、不帶時段）與 `config.js` 的 `battles.vf_raid.bg` 是同一張，改一邊要改另一邊。 */
const VF_DOOR_BG = 'vela_innroom_door';
const VF_ROOM_BG = 'vela_innroom_broken';
const VF_RENNA_NIGHT = [
  Object.assign(ren('tire','我累了，明天再談吧。'), { tierWho:'RENNA', tierMax:2 }),
  ...[
    /* 敲門後三秒轉景到房門前（ver -2273，Ray）：淡黑 1.5 秒 → 全黑底下換背景 → 淡回 1.5 秒。 */
    { speaker:'NARRATION', text:'', fadeOut:1500, auto:1500, show:false },
    { speaker:'NARRATION', text:'', bg:VF_DOOR_BG, fadeIn:1500, auto:1500 },
    ren('curious','怎麼了？這種時間。'),
    { speaker:'PLAYER', blank:true },   // （主角空白）妳，還好嗎？
    ren('awkward','沒事啦。怎麼你們一個個都這樣啦！'),
    ren('sigh','我有那麼失態嗎？'),
    ren('smile','好啦，那麼晚了，我要休息了——'),
    { speaker:'PLAYER', blank:true },   // （主角空白）又不是一天兩天的交情了。說來聽聽吧？我「姑且」也是個神父嘛。
    ren('smile','哪有你這種半夜敲淑女門的神父啦。'),
    ren('meltdownbite','……'),
    ren('meltdownsmile','我真的沒事……反正也是沒辦法的事。'),
    ren('lookaside','……你看我的頭髮，是金色的吧？'),
    ren('awkward','可是……我的父親，卻是像墨一樣濃的黑髮。'),
    { speaker:'PLAYER', blank:true },   // （主角空白）不是遺傳自母親的嗎？那有什麼奇怪？
    ren('lookdown','一開始大家也都說是像媽媽。可是……'),
    ren('meltdown','不知從什麼時候開始有人說，黑髮的父親怎麼可能生出金髮的孩子……'),
    ren('meltdown','父親他……一笑置之，但是母親……'),
    ren('meltdownsmile','搞得我都不確定，自己是不是父親的孩子……'),
    ren('meltdown','很可笑吧？只是因為頭髮的顏色隨了母親，就被當成了污點藏在修道院裡。但是…...'),
    /* 落淚插圖（039）從「明明拋棄了我」那一拍上、到「我沒事啦」那一拍收（ver -2291，Ray）。 */
    ren('snivel','他們……明明拋棄了我，等到有利用價值以後又馬上要我……！', { show:false, cg:'039_rennatears', cgNoTime:true, hide:'*' }),
    ren('snivel','……', { show:false }),
    ren('meltdown','我沒事啦。只是在大家面前被公開這件事，有點沒面子而已。', { cg:null }),
    ren('meltdownsmile','哈哈……'),
    /* ══ 接差分表《薇拉馮德_夜襲_台詞差分》分支 1（ver -2269）══ */
    { speaker:'PLAYER', blank:true },   // （主角空白）神父說了：乾脆找個黑髮的男人嫁了，生幾個金髮的孩子給他們看看啊。
    ren('snivelclose','……'),
    ren('sniveleyes','有你這樣安慰人的嗎？'),   // 蕾娜破涕為笑
    ren('snivelsmile','不過，我好受多了。謝謝。'),
    { speaker:'PLAYER', blank:true },   // （主角空白）「那就好。不良神父就不打擾淑女休息啦。晚安。」
    { speaker:'NARRATION', text:'', se:'se_walk', auto:900 },   // ver -2273（Ray）：walk 不是 step
    ren('reach','等等。'),
    ren('sad','你都沒說過……自己的事呢。'),
    { speaker:'PLAYER', blank:true },   // （主角空白）我哪有什麼事好說的。
    /* 最後一拍插 `vf_raid_knock` ⇒ 旅店那一格的夜襲段落（VF_RAID_KNOCK）到期，敲門演完由 inn 的 `rerun` 接上。 */
    Object.assign(ren('awkward','欸——那樣不公平啦。'), { flags:['vf_renna_night','vf_raid_knock'] }),
  ].map(l=>Object.assign(l, { tierWho:'RENNA', tierMin:3 })),
];
/* ══ 薇拉馮德夜襲（ver -2269，Ray 的《薇拉馮德_夜襲_台詞差分》，台詞一字未改）════════════════════════════
   兩條路進來、同一場戰鬥、同一段收尾：
     · 分支 1：敲蕾娜的門（T3 以上夜談）演完 → VF_RAID_KNOCK（旅店那一格的 act，`need:'vf_raid_knock'`）
     · 分支 2：沒敲門直接按「回房睡覺」 → VF_RAID_SLEEP（`sleepFirst`）
     兩段共用 `flag:'vf_raid'`（演過其中一條，另一條就不演）。
   ⚠ 戰鬥 `vf_raid`：對手尼莫（`vf_nemo`，數值暫抄初戰）、搭檔限諾薇兒；打贏時用過聖徒化插 `vf_raid_si`
     （戰後賽西莉那一句分兩種）。劇情戰（`storyBattle`）＝打輸回檔。
   ⚠ 稿上的（臉紅）＝對話框泛紅（`bubbleFx:'blush'`），不進台詞。
   ⚠ 「戰勝語音：諾『我才不是學姐的替代品！』」—— 語音檔還沒有，先做成戰後第一句字幕。
   ⚠ 041 是動畫：不循環、由下往上平移（ver -2271）；播完停在最後一格、等對話框出來才開播（cgAnim 的 `hold`／`withText`，ver -2273）——
     留到稿上「插圖撤下」那一拍（`cg:null`）才收。
   ⚠ 曲子：來襲（分支 1 的「呀！」、分支 2 的上膛那一拍）起換 RetroRoman_Battle；尼莫戰本身是他固定的 Prairie5（ver -2277），戰後接回 RetroRoman（ver -2273，Ray）。
   ⚠ 背景：敲門＝`VF_DOOR_BG`；插圖收掉起（戰前對峙、尼莫戰、戰後）＝`VF_ROOM_BG`（窗戶破碎的房間）。 */
/* 站位照四女主原則（§6.5，ver -2292，Ray）：諾薇兒左、索菈娜／安雅右；蕾娜跟第四課對峙（＋有安雅）放左。
   第四課／亞隆／蘿芮站右 —— 索菈娜與安雅輪到她們講話時同側抽牌輪轉。 */
const VF_RAID_SIDES = { RENNA:'L', NOUVELLE:'L', SORANA:'R', ANYA:'R', CECILIE:'R', CECILIE_X:'R', NEMO:'R', AARON:'R', LAURIE:'R' };
const VF_RAID_AFTER = [
  { battle:'vf_raid' },
  /* ── 戰鬥結束（兩分支合流）── */
  nou('steady','我才不是學姐的替代品！'),   // 稿：戰勝語音（檔案還沒有，先字幕）
  Object.assign(cec('cringe','比想像中棘手啊……'), { flip:true }),
  cec('gritteeth','不過你們已經沒有底牌了。', { onlyIf:'vf_raid_si' }),   // 戰鬥中使用了聖徒化
  cec('ready','那就只好，先下手為強！', { skipIf:'vf_raid_si' }),     // 戰鬥中未使用聖徒化
  cec('battlecry','SAINT……INSTALL！'),
  nmo('bore','等一下啦——賽西莉小姐——'),
  cec('disbelief','？？'),        // ver -2273 新差分：不可置信
  nmo('dryfirebore','我沒彈藥囉——'),   // ver -2273 新差分：雙槍彈盡、滑套後定
  cec('disbelief','哈？你的槍棺呢？'),   // ver -2273 新差分：生氣咬牙
  nmo('happy','寄放在酒店櫃檯了。'),
  cec('disbelief','寄……你在想什麼啊！'),
  nmo('happy','櫃檯告示寫的嘛——'),
  { speaker:'NARRATION', text:'', se:'se_weapon_reload', auto:700 },
  cec('upset','……'),
  cec('gritteeth','看來你們是鐵了心要和聖王廳開戰了。'),
  ren('talkserious','安娜王女身份特殊，不能讓聖王廳牽扯在內。這只是正確的判斷。'),
  ren('command','作戰課的作法，萬一情報外洩就會萬劫不復！'),
  cec('smirk','不愧是監察官，伶牙俐齒的。'),
  cec('spoild','不過……妳們團長，會接受這個理由嗎？'),
  ren('meltdown',''),
  nmo('bore','我累了。我想回去了。'),   // 尼莫打呵欠
  nou('shock','好驚人的鬆弛感……'),
  sor('amaze','……這傢伙是不是有點有趣？'),
  { speaker:'NARRATION', text:'', amb:'se_troops', ambStop:3000, auto:900 },   // 稿：march（ver -2278，Ray：「米夏就用過」）：同米夏撤收那一拍，troop 三秒淡出
  aar('attention','聖王廳的人為什麼會在領內交火？'),
  aar('armscross','能說明一下嗎？'),
  ren('intense','那是……！'),
  aar('signal',''),    // 亞隆使眼色
  ren('realize',''),   // 蕾娜會意（ver -2283，Ray：realize 放在「那是……！」下一拍）
  cec('command','這是聖王廳內部的事，毋須插手。'),
  aar('blindeye','妳這話，我可以當作是聖王廳對薇拉馮德領治安權的挑戰嗎？'),
  cec('gritteeth','還治安權……不過是收保護費的流氓貴族……！'),
  aar('closedsmile','哼，別忘了流氓貴族也有上議會的席次。'),
  aar('closedsmile','要我看，早該把騎士團收編國有。不過……'),
  aar('front','同為神的子民，這次我可以睜一隻眼閉一隻眼。'),
  aar('armscross','馬上離去，我可以當作什麼都沒發生。'),
  { speaker:'NARRATION', text:'', se:'se_steps', auto:900 },   // ver -2273（Ray）：蘿芮出現前
  { speaker:'LAURIE', text:'好的！我們馬上離開！', portrait:{ char:'LAURIE', expr:'cry', show:true } },
  { speaker:'CECILIE', text:'喂！虧妳還是監察官......', portrait:{ char:'CECILIE', expr:'talk', show:true } },
  { speaker:'LAURIE', text:'所以我早就說了不能在薇拉馮德動手嘛！', portrait:{ char:'LAURIE', expr:'lookaside', show:true } },
  cec('spoild','……嘖。走了。'),
  nmo('bye','學長，下次見囉——'),
  { speaker:'PLAYER', blank:true },   // （主角空白）「賽西莉。」
  cec('back','……！！'),
  { speaker:'PLAYER', blank:true },   // （主角空白）「沒有再流鼻血了吧？」
  cec('shynose','笨蛋。'),
  /* ── 賽西莉離開後（依各人好感）── */
  { speaker:'NARRATION', text:'', se:'se_highheels', auto:900, hide:['CECILIE','NEMO','LAURIE'] },   // ver -2281（Ray）：「笨蛋」完放高跟鞋聲（賽西莉走掉）
  Object.assign(ren('lookaway','……'), { tierWho:'RENNA', tierMin:3 }),
  Object.assign(nou('sadsmile','……'), { tierWho:'NOUVELLE', tierMin:3 }),
  Object.assign(nou('surprise','學姐……'), { tierWho:'NOUVELLE', tierMax:2 }),
  Object.assign(any('upset','……'), { tierWho:'ANYA', tierMin:3 }),
  Object.assign(any('scare','……'), { tierWho:'ANYA', tierMax:2 }),
  Object.assign(sor('upset','……那女的到底是怎樣啊？'), { tierWho:'SORANA', tierMin:3 }),
  Object.assign(sor('tease','前任喔？'), { tierWho:'SORANA', tierMax:2 }),
  aar('closedsmile','真慘啊，那麼好的房間都被打爛了。'),
  ren('coldstare','……您來的時間可真是恰到好處。'),
  aar('closedsmile',''),   // 亞隆笑
  ren('talkserious','如此一來，至少在薇拉馮得的這段時間，聖王廳很難出手了。'),
  ren('determine','……請向茉莉小姐表達我的感激。'),
  aar('front','您在說什麼我聽不懂。我們只是行使地方治安權而已。'),
  aar('closedsmile','造成的損害，可是要聖王廳買單的。'),
  ren('smilesoft','……謝謝。'),
  aar('attention','無須言謝。總管說了：『無關血緣，家族至上』。還請您謹記。'),
  ren('meltdown','……'),
  /* 夜襲演完直接三秒跳轉隔天 08:00（ver -2284，Ray）：三秒黑 → 全黑底下換回旅店大廳、時鐘推到下一個 08:00
     ＋隔天起放薇拉馮德的曲子（同城上 `bgm`，改一邊要改另一邊）→ 三秒亮回。 */
  { speaker:'NARRATION', text:'', fadeOut:3000, auto:3200, hide:'*' },
  { speaker:'NARRATION', text:'', bgBand:'vela_inn', clockToNext:8, bgm:'emeraldhill', auto:400 },   // 隔天＝薇拉馮德的曲子（同城上 bgm，ver -2290）
  { speaker:'NARRATION', text:'', auto:300, fadeIn:3000 },
];
/* ══ 薇拉馮德・隔日一日遊 → 快進三天 → 茉莉來訪 → 莊園大門（ver -2285，Ray 的稿；差分照《薇拉馮德_隔日_台詞差分》，ver -2288 已對 Ray 改過的那一份）══
   · 隔日（VF_DAY）：夜襲演完三秒黑跳到隔天 08:00 → 旅店大廳接這一段（acts 的接續）。演完＝全體約會（城上 `groupDate`）＋自由行動。
   · 那一天按睡覺（VF_SKIP，`sleepFirst`）：時鐘推到三天後 08:00 → 莊園（`goto:'manor'`）→ 莊園大廳演茉莉來訪（VF_MOLLY，`darkStart`）。
   · 茉莉演完走出莊園大廳，原地接莊園大門 VF_GATE（ver -2290）。
   ⚠ 插圖（蕾娜被拉著走）：T2 以下＝047 索菈娜 POV／T3 以上＝048 主角 POV（ver -2289 接上）。
   ⚠ 安雅 `sneakout` 沒有這張差分 —— 先借 `smilesneaky`；莊園大門的敬禮聲沒有音檔 —— 先不放。 */
const VF_DAY = [
  ren('ask','諾薇兒？妳要去哪？'),
  nou('shock2','啊！我……'),
  nou('awkward','第一次來薇拉馮德……想出去走走……'),
  nou('shy','果然……不行？'),
  ren('talkserious','我們現在可是被聖王廳追捕啊。'),
  sor('smile','有什麼關係嘛！他們應該不敢在這裡動手了吧？'),
  ren('think','話是這麼說……'),
  { speaker:'NARRATION', text:'', se:'se_dooropen', auto:800 },
  any('panic',''),   // 稿：sneakout（沒有這張，暫借）
  ren('stare','……'),
  any('scare',''),
  any('talkshy','那個、我……'),
  ren('sigh','知道啦。想看看世界的中心長什麼樣子吧？'),
  any('shy',''),
  ren('ask','那，她們就拜託你囉。別落單喔。'),
  nou('shock','蕾娜小姐呢？'),
  ren('pause','我得在旅店等——'),
  { speaker:'PLAYER', blank:true },   // （主角空白）那妳不就落單了嗎？
  ren('surprise','啊！'),
  /* 稿：插圖 —— 蕾娜 T2 以下被索菈娜拉著走（047）／T3 以上被主角拉著走（048）（ver -2289 美術交件）。台詞照講在插圖上。 */
  Object.assign(ren('','真是的！下不為例喔！', { show:false, cg:'047_rennapulled_sorana', cgNoTime:true, hide:'*' }), { tierWho:'RENNA', tierMax:2 }),
  Object.assign(ren('','真是的！下不為例喔！', { show:false, cg:'048_rennapulled_tor', cgNoTime:true, hide:'*' }), { tierWho:'RENNA', tierMin:3 }),
];
/* 那一天按睡覺：三天後 08:00，直接搬到莊園（黑幕不掀，交給莊園那一段的 `darkStart`＋`fadeIn`）。 */
const VF_SKIP = [
  { speaker:'NARRATION', text:'', clockToNext:8, clockAddDays:2, auto:300 },
];
const VF_MOLLY = [
  /* 「三天後」卡（12-03，Ray：「睡覺醒來以後一定要有翌日提示」）：`darkStart` 的黑底下換景出卡，點掉再亮回來（同 LI_REFIT）。 */
  { speaker:'NARRATION', text:'', bg:'sofiaout_hall', dayBreak:'三天後' },   // 莊園大廳（同 VF_MANOR 那一張）
  { speaker:'NARRATION', text:'', fadeIn:3000, auto:3100 },
  mol('talk','數日不見，各位看來休養得不錯。'),
  sor('smile','好棒的城市！如果第一晚沒被人襲擊就完美了呢。'),
  mol('softsmile','您能喜歡真是太好了。'),
  sor('smile','對不起呀，我就是個山裡長大的鄉下人。'),
  mol('softsmile','快別這麼說。我們薇拉馮德的主母，也是森住民呢。'),
  nou('surprise','欸？是這樣嗎？'),
  ren('curious','可是阿奎盧斯大人不是在災厄中……'),
  mol('eyesmile',''),   // 茉莉笑
  ren('realize','！！'),
  mol('talk','閒話先放一邊，關於安娜殿下的請求，我的主人已經給出裁示了。'),
  any('silent',''),
  mol('serious','我們可以提供地下聯絡管道，最壞的情況下也有可靠的人選將安娜殿下送回祖國。'),
  nou('happy',''),
  mol('stern','但是，有個條件。'),
  mol('serious','情資顯示，紫月聯合軍已在埃爾王國外海集結。目標……推測是西泊港。'),
  ren('pause','大陸北方最大的不凍港……'),
  mol('talk','不錯。埃爾王國並非盟邦，帝國就算想出手相助，也沒有立即出兵的法理。'),
  ren('think','況且……上議院多半樂見埃爾王國受創吧。'),
  mol('superior','……'),   // 茉莉打量
  mol('order','正是如此。先不論埃爾王國，若是西泊被奪，我們的航路勢必出現斷點。'),
  mol('stern','薇拉馮德不想看到這種結果。'),
  ren('askserious','那……我們能做什麼？'),
  mol('serious','聯軍的指揮官，是安娜殿下的哥哥，米海爾。'),
  any('scare','！！'),
  mol('order','以安娜殿下為人質，拖延敵方進軍直到帝國介入。'),
  sor('angry','可是那個哥哥——！'),
  ren('coldstare',''),   // 稿：starecalm（Ray 差分表：coldstare）
  sor('cringe',''),
  ren('askserious','若是——敵軍不顧及安娜殿下安危的話？'),
  mol('superior','那就把安娜殿下交還，賣謝索洛夫王室一個人情。'),
  ren('lookawaytalk','不愧是薇拉馮德，怎麼樣都不吃虧……'),
  sor('whisper','可是安雅她……', { tiny:true }),   // 耳語
  nou('whisper','先不要講話。', { tiny:true }),     // 耳語
  ren('determine','我知道了。我們立刻出發。'),
  mol('talk','埃爾王國的著陸許可，已經幫妳們打點好了，問題在於……'),
  mol('serious','聖王廳已經把妳們的船底紋章註銷了。'),
  nou('shock','！！'),
  sor('confuse','那會怎麼樣？'),
  ren('talkserious','只要一離開薩梅爾帝國境，就會被鄰國視為不明船隻攔截，或者……'),
  mol('stern','直接被防空砲擊落。'),
  any('scare',''),
  sor('confuse','不能借我們一艘船嗎？'),
  ren('coldstare','不行。因為這一切都與薇拉馮德無關，對吧？'),
  mol('eyesmile','您很清楚嘛。蕾姬娜小姐現在真是越看越教人喜歡呢。'),
  ren('lookaway','……'),
  nou('worry','那，我們要怎麼辦？'),
  mol('talk','大陸東南角的孤舟島，有一個造船工匠的聚落。'),
  mol('superior','去了就說是『阿爾馬扎的哈達德』介紹的。剩下就看他們，還有你們的膽識了。'),
  { speaker:'PLAYER', blank:true, se:'se_walk' },   // （主角空白）那就別囉唆，走吧。
  mol('softsmile','看來至少膽識沒有問題呢。'),
  ren('awkward','他比看起來……要可靠一些啦。'),
  mol('think','……'),
  mol('stern','……蕾姬娜小姐，事到如今應該不用我提醒，'),
  mol('stern','咱們兩家之間，還有一個約定等著妳履行呢。'),
  mol('order','這次可千萬別再讓薇拉馮德的家紋蒙灰了。'),
  ren('meltdownbite','……'),
  ren('determine','我明白……'),
  /* 莊園大廳出來直接接莊園大門那一段（ver -2290，Ray）：全黑底下換回莊園大門那一張。 */
  { speaker:'NARRATION', text:'', fadeOut:1200, auto:1300, hide:'*' },
  { speaker:'NARRATION', text:'', bgBand:'vela_manor', fadeIn:900, auto:1000 },
];
/* ══ 孤舟島・抵達 → 六號船塢 → 自由探索（ver -2294，Ray 的稿）══
   · 抵達（LI_ARRIVE）：薇拉馮德莊園大門演完（vf_gate）之後第一次降落 → 島心廣場；中途黑轉景到船台（六號船塢）。
   · 演完 `goto:'slipway'`、自由探索。旅舍可敲門：索菈娜**不出門**（`stay`），敲她的門演房內那一段（T3 以上多一段＋插圖）。
   ⚠ 胡安立繪 ver -2295 接上；另一個船匠 ver -2296 接上；索菈娜暈船差分 ver -2297 接上。
   ⚠ 稿上「亂起八糟」照「亂七八糟」改了（錯字）。 */
const jua = N('JUAN'), juQ = N('JUAN_Q');   // ver -2295 立繪交件
const swr = (text, extra) => N('SHIPWRIGHT_LI')('front', text, extra);   // ver -2296 立繪交件
const LI_SOR_T3 = { tierWho:'SORANA', tierMin:3 };
const LI_ARRIVE = [
  nou('surprise','好誇張的地方。'),
  sor('dizzy','噁……我頭好暈……'),
  any('scare','索菈娜！'),
  sor('covermouth','嘔……'),
  ren('scarejump',''),
  nou('worry','妳還好嗎？暈船了？'),
  sor('sick','不是……這地方……'),
  sor('vomit','嘔——'),
  any('scare',''),
  juQ('laugh','哈！森住民就是這樣！'),
  { speaker:'PLAYER', blank:true },          // （主角空白）森住民又怎麼樣了？
  juQ('talk','他們鼻子特別靈，受不了這裡的重油味啦！'),
  juQ('smirk','給她半天大概就沒事了吧。'),
  nou('relief','這樣啊，謝謝您！'),
  sor('sickembarrass','呃——不要看我啦！', LI_SOR_T3),   // 索 T3 以上派生
  juQ('serious','你們是聖王廳的人吧？這種舊船現在沒有收購了喔。'),
  ren('ask','不，我們是『阿爾馬扎的哈達德』介紹的……'),
  juQ('shock','妳說……哈達德？'),
  juQ('grin','哈！事情變得有趣起來了啊！'),
  any('curious','？？'),
  juQ('laugh','喂——有哈達德介紹的客人喔！'),
  swr('啥？現在這種狀況哪有辦法接那種麻煩事！'),
  ren('pause','……'),
  ren('awkward','不好意思，介紹人只交待了這句話，所以我們其實也……'),
  juQ('talk','啊——沒事沒事。聽到那個名字我們就懂了，'),
  juQ('sigh','一定又是『亂來的委託』。'),
  nou('think','亂來……？'),
  jua('front','我是胡安，六號船塢主任。'),
  jua('talk','有什麼要求，說來聽聽吧。'),
  ren('pause','就算你說要求……'),
  sor('vomit','嘔——'),
  ren('scarejump',''),
  /* 六號船塢（船匠船台那一張）。 */
  { speaker:'NARRATION', text:'', fadeOut:1200, auto:1300, hide:'*' },
  { speaker:'NARRATION', text:'', bgBand:'loneisle_slipway', fadeIn:1200, auto:1300 },
  jua('serious','所以說，妳要這艘舊船能夠穿過國境線。'),
  ren('determine','是。'),
  jua('serious','然後還不能被防空砲打到。'),
  ren('pause','是。'),
  jua('think','還要可以從各國的巡邏艦手上溜掉？'),
  ren('apologize','是……'),
  jua('think','……'),
  nou('worry','果然……不行？'),
  jua('laugh','開玩笑！怎麼可能不行！'),
  ren('surprise','那就是可以囉？'),
  jua('smirk','船可以，你們不行。'),
  sor('sick','什麼意思？'),
  jua('serious','你們現在的平均航行高度是？'),
  { speaker:'PLAYER', blank:true },          // （主角空白）七百。
  jua('talk','防空砲的有效射程大概一千二，超過這個高度，根本不會開火。'),
  nou('think','那，巡邏艦怎麼辦？'),
  jua('talk','那個高度，現在沒有人在巡邏了啦。'),
  ren('shock','沒有人……難道是！'),
  jua('serious','沒錯。那個海拔是『空之主』級別的禍魘的棲息地。'),
  any('scare','空之……主？'),
  nou('expain2','就是……很大的怪物。'),
  any('panic','！！'),
  ren('talkserious','牠們以其他禍魘為食，所以軍隊不會主動去驅逐……'),
  jua('worry','新式艦都不一定打得下來，就算提高陸浮引擎的出力，這種木造船馬上會成為餌食吧。'),
  any('silent','……'),
  { speaker:'PLAYER', blank:true },          // （主角空白）升級口徑就好了。
  jua('laugh','哈哈哈！想法很浪漫呢。可是不行。'),
  jua('talk','全部換成大口徑砲安上去，這種船體不用幾發就會散架了。'),
  jua('serious','木造船承受不了現代縮退砲的後座力呢。'),
  { speaker:'PLAYER', blank:true },          // （主角空白）一門，我手持發射的話？
  jua('smirk','手持？神父大人哪，你知道一門砲有多重嗎。'),
  { speaker:'NARRATION', text:'', se:'se_walk', auto:900 },
  /* 舉起重物＝槍棺的鎖鍊音（Ray：蜈蚣第一戰那一拍＝metalclip，齒輪疊在底下、metalclip 停了齒輪就收）。 */
  { speaker:'NARRATION', text:'', se:'se_metalclip', seFollow:'se_kerberos_gear', auto:1200 },
  jua('shock','喂！喂喂喂喂喂！'),
  { speaker:'NARRATION', text:'', se:'se_heavycursh', shake:true, auto:900 },   // 放下（Ray：heavy crush）
  jua('shock','什麼怪力……我看把你射出去把禍魘痛打一頓效率更好吧！'),
  sor('laugh','啊哈哈哈！'),
  sor('covermouthshock','嗚！'),
  sor('vomit','嘔——'),
  ren('scarejump','妳到底還有多少東西可以吐啦！'),
  jua('think','……如果你有辦法用肉體緩衝後座力，倒也不是不行。'),
  { speaker:'JUAN', text:'人肉旋轉砲台可比側舷砲靈活多了。', portrait:{ char:'JUAN', expr:'think', show:true } },
  { speaker:'NOUVELLE', text:'我們就是這樣一路走過來的......', portrait:{ char:'NOUVELLE', expr:'awkward', show:true } },
  jua('serious','但是甲板還是要強化。作用力可不會平白無故消失。'),
  nou('think','那……'),
  jua('grin','就試試看吧。可是不便宜喔。'),
  jua('talk','材料費，工錢，火砲升級，彈藥補充……'),
  nou('shock',''),
  jua('talk','大概二十萬吧。'),
  ren('shock','二……！'),
  jua('worry','已經很便宜了！這還是把你們的舊火砲折舊貼現的！'),
  nou('worry','怎麼辦？我們有那麼多錢嗎？'),
  /* 有錢（≥ 二十萬）：主角付錢被蕾娜攔下（不扣錢）；沒錢：直接接下面。 */
  { speaker:'PLAYER', blank:true, se:'se_coins', moneyMin:200000 },
  ren('smile','你給我慢著。', { moneyMin:200000 }),
  ren('talkserious','錢我們給不了那麼多，不過有個更好的方法。'),
  jua('think','喔？'),
  ren('talkserious','空之主的棲地都是固定的吧？如果我們協助掃盪鄰近的空之主……'),
  { speaker:'JUAN', text:'............', portrait:{ char:'JUAN', expr:'think', show:true } },
  jua('serious','……繼續說。'),
  ren('remind','這個空域的高空區淨空了，你們的造船空間也能打開吧？'),
  jua('think','……'),
  jua('serious','可是……'),
  ren('whisper','『永夜』以來的第一個高 空 港喔。'),
  jua('think','！！'),
  jua('sigh','妳這修女也太會拿捏人了。'),
  ren('smile','那您的意思是？'),
  jua('laugh','這單我接了！要是妳們被空之主吞了就算我看走眼吧！'),
  nou('happy',''),
  sor('tease','蕾娜，將來一定是個好老婆呢……'),
  any('nod',''),
  ren('blush','……'),
  jua('talk','我先跟幾個船塢長討論一下，馬上就能動工。'),
  jua('grin','妳們就先在島上逛逛吧！'),
  sor('dizzy','逛……'),
  nou('think','請問，大概要多久時間呢？'),
  jua('talk','五天到一週吧。'),
  sor('faint','一週……！'),
  sor('faint','', { se:'se_fall' }),   // 倒地音＋faint（ver -2305，留在台上）
  any('panic','索菈娜！'),
  ren('covermouth','……雖然不該這麼說，難得看到她這個樣子也挺有趣的呢。'),
  { speaker:'PLAYER', blank:true },          // （主角空白）同感。
  nou('angry','真是的，兩個人都是壞心眼！'),
];
/* 自由探索期：敲索菈娜的門＝房內那一段（她不出門）。T3 以上多一段＋插圖 049。 */
const LI_SOR_ROOM = [
  sor('sick','出門……？'),
  sor('sickpout','我不要。'),
  { speaker:'PLAYER', blank:true },          // （主角空白）不早點習慣的話，接下來幾天會更痛苦喔。
  sor('sick','我就是不要啦！'),
  /* 稿：插圖 049（T3 以上派生，ver -2299 接）。插圖期間台詞照講在插圖上、不上立繪（同 047／048 的作法）。 */
  sor('','我不想……再讓你看到難看的樣子嘛！', Object.assign({ show:false, cg:'049_soranaseasick', cgNoTime:true, hide:'*' }, LI_SOR_T3)),
  Object.assign({ speaker:'PLAYER', blank:true }, LI_SOR_T3),   // （主角空白）那有什麼難看的？古墓那次我膽汁都嘔出來了。
  sor('','那不一樣啦……', Object.assign({ show:false }, LI_SOR_T3)),
  sor('','……', Object.assign({ show:false }, LI_SOR_T3)),
  sor('','吶……', Object.assign({ show:false }, LI_SOR_T3)),
  sor('','如果我們有了孩子，吐得亂七八糟的，你也不會覺得難看嗎？', Object.assign({ show:false }, LI_SOR_T3)),
  Object.assign({ speaker:'PLAYER', blank:true }, LI_SOR_T3),   // （主角空白）看來是沒事了。還有力氣開玩笑呢。
  sor('','我是認真的喔。', Object.assign({ show:false }, LI_SOR_T3)),
  /* ver -2307（Ray 的稿）：主角溜走 → 索菈娜 T4 解鎖（`sorana_t4_ok`，progress.js 的 AFF_CAPS）。 */
  Object.assign({ speaker:'NARRATION', text:'', se:'se_walk', auto:900 }, LI_SOR_T3),
  sor('','喂、喂！', Object.assign({ show:false }, LI_SOR_T3)),
  sor('','竟然趁我虛弱逃走了……', Object.assign({ show:false, flags:['sorana_t4_ok'] }, LI_SOR_T3)),
];
/* ══ 孤舟島・改裝完成 → 空之主 → 尼莫戰 → 離島（ver -2307，Ray 的稿）══
   · 抵達演完之後在旅舍睡覺（LI_SKIP6）：時間推到六天後 08:00 → 船台（`goto:'slipway'`）演 LI_REFIT（`darkStart`）。
   · 改裝完成（`li_refit`）起飛行高度 800（flight 的 `cruiseAlt()`）；起飛對白＋四場空之主在飛行頁（`LI_HUNT_*`）。
   · 四場打完（`li_lord4`）回島 → 島心廣場演 LI_RETURN（尼莫戰）→ `sailOut` 離島 → 飛行頁 LI_LEAVE。
   ⚠ [索約會派生] 判成「演過索菈娜房內那一段」（`li_sor_room`）—— 她不出門，那一段就是她的約會。
   ⚠ 表情是我照語氣配的（Ray：「先全部接上」），跑的時候手動改。 */
const LI_SKIP6 = [
  { speaker:'NARRATION', text:'', clockToNext:8, clockAddDays:5, auto:300 },
];
const LI_REFIT = [
  /* ver -2308（Ray：「睡覺完加一個日期地點的遮罩 標六天後」）：黑幕底下換景出卡，點掉再亮回來。 */
  { speaker:'NARRATION', text:'', bgBand:'loneisle_slipway', dayBreak:'六天後', dayPlace:'孤舟島　船匠船台' },
  { speaker:'NARRATION', text:'', fadeIn:3000, auto:3100 },
  jua('smirk','改裝比想像中順利，這艘船的龍骨挺不賴的。'),
  jua('talk','陸浮引擎的出力限制也解除了，木製船的優勢就是垂直起降快。'),
  jua('grin','或許能發揮超出預期的性能。'),
  ren('smile','辛苦了。'),
  ren('ask','那麼，我們怎麼履約呢？'),
  jua('serious','就照原來的約定，由你們討伐這片空域的四個空之主。'),
  sor('tease','你不怕我們就這樣把船開走啊？'),
  jua('laugh','哈哈哈！真那樣我就去聖王廳要錢！'),
  nou('whisper','我覺得鐵定要不到。', { tiny:true }),   // 小聲
  any('die',''),
  ren('determine','請放心，以神之名，我們一定會履行約定。'),
  jua('smirk','那就，祝你們武運昌隆。'),
  jua('talk','高度升到1200以後，就算你不去找，他們也會自己撲上來的。'),
  any('scare','撲上來……要怎麼辦？'),
  { speaker:'PLAYER', blank:true },          // （主角空白）我們自己先撲上去不就好了？
  sor('lookaway','哼——只有這種時候知道要撲上去。', { onlyIf:'li_sor_room' }),   // [索約會派生]
  ren('talkserious','別太莽撞，那跟一般的大型禍魘不是同一個層級的。'),
  jua('serious','沒錯，我們只會造船，砲再利也拿那些東西沒辦法。'),
  jua('grin','靠你們啦！別讓我血本無歸喔。'),
];
const LI_RETURN = [
  jua('grin','漂亮的戰鬥！不愧是聖約騎士團啊！'),
  ren('pause','……'),
  nou('shock','我們……有提過自己是聖約騎士團嗎？'),
  jua('talk','沒有啊。但是同伴已經來迎接你們了喔。'),
  sor('confuse','同伴？'),
  any('scare','！！'),
  { speaker:'NARRATION', text:'', se:['se_weapon_pistol_01', { n:'se_bulletguard', delay:120 }], shake:true, auto:800 },   // 槍擊聲　擋彈聲
  jua('shock','怎、怎麼回事？', { bgm:'cecilie' }),   // ver -2309（Ray）：槍聲之後換賽西莉的戰鬥曲
  nmo('happy','又見面囉，學長。'),
  cec('smirk','這次可是好好帶著槍棺來的喔。'),
  cec('talk','乖乖跟我們回聖王廳，對大家都好。'),
  ren('talkserious','明明妳，也是HUND的支援人員，為什麼就不明白呢？'),
  cec('furiouscry','！！'),
  nou('worry','蕾娜小姐……'),
  { speaker:'PLAYER', blank:true },          // （主角空白）喂！
  ren('commandsoft','把無辜的女孩帶回聖王廳，讓她經歷妳們所經歷過的那一切……難道是『神』所允許的嗎？'),
  Object.assign(lau('lookaside','蕾姬娜學姐！那是……'), { flip:true }),
  cec('gritteeth','……十三課的，'),
  cec('gritteeth','HUND跟我們之間的繫絆，妳又懂什麼！'),
  ren('intense','！！'),
  cec('gritteeth','決定了！我就是綁也要把你們全綁回去！'),
  cec('command','尼莫！'),
  nmo('bore','好——啦。就是這樣囉，學長，'),
  nmo('dual','來、玩、吧。'),
  { battle:'li_nemo' },
  nmo('hurt','嗚……'),
  lau('shout','那個尼莫……竟然戰敗了！'),
  nmo('hurt','學長……變得更強了呢。'),
  cec('furiouscry','討厭……討厭！一個個都那麼礙事！'),
  cec('furiouscry','看我把你們碾成塵埃！'),
  lau('shout','停！停手！'),
  cec('upset','蘿芮！閃一邊去！'),
  lau('shout','賽西莉小姐才是！再打下去妳會熔斷的！'),
  cec('gritteeth','少囉唆！我要讓這些傢伙知道實力差距！'),
  lau('command','馬上收手！這是十三課監察官的命令！'),
  nmo('stubborn','我也……還能打。'),
  lau('lookaside','……'),
  lau('scheme','那就……怨不得我了。'),
  lau('scheme','……10月20日，攝政王廣場。尼莫你說了吧？'),
  lau('scheme','『璐娜莉亞團長的戰鬥方式就像個喝醉的大猩猩』。'),
  nmo('panic','！！'),
  nmo('panic','呃——'),
  cec('upset','什麼嘛！不過是蘿芮，少指手劃腳的——'),
  lau('scheme','11月5日，雪都餐酒館。'),
  cec('disbelief','等……！'),
  lau('scheme','喝了點酒的賽西莉哭著抱怨『那個人是不是根本不想把我搶回——'),
  cec('coverlaurie','哇——哇————！'),
  lau('scheme','願意聽話了嗎？'),                  // 被賽捂著嘴
  cec('pouttear','十三課的告狀精……'),             // 賽不甘含淚
  sor('confuse','這些傢伙怎麼回事？內鬨？'),
  nou('die','我再也不敢在蕾娜小姐面前說話了……'),
  ren('blushangry','我才不會那樣啦！'),
  lau('command','總之，蕾姬娜學姐。這次我們就先收兵了。'),
  Object.assign(lau('bow','希望下次碰上之前，您能夠回心轉意……'), { flip:true }),
  any('silent','……'),
  ren('lookdown','對不起啊，蘿芮。'),
  ren('determine','下一次見面，我們也不會輸的。'),
  lau('smile',''),                             // 蘿：微笑
  cec('teary','什麼嘛什麼嘛！明明不是戰鬥人員！臉皮真厚！'),
  any('angry','蕾娜、是我們的伙伴！'),
  sor('angry','沒錯，才輪不到妳這個外人說三道四的！'),
  cec('sulkshout','妳連聖王廳的人都不是吧！'),
  nmo('bore','好了啦，要走囉——'),           // 跌
  { speaker:'NEMO', text:'!!', portrait:{ char:'NEMO', expr:'stumble', show:true } },
  cec('supportnemo','真沒用！站都站不穩了！'),     // 扶
  nmo('happy','嘿嘿、學長太強了啦——'),
  { speaker:'PLAYER', blank:true },          // （主角空白）別嬉皮笑臉的，給我自己站好。
  nmo('saluteblush','是！'),                   // 驚　臉紅
  Object.assign(lau('bow','那麼，保重了，蕾姬娜學姐。'), { flip:true }),
  ren('smilesoft','妳也是啊，真是辛苦妳了呢。'),
  { speaker:'PLAYER', blank:true },          // （主角空白）賽西莉！妳也一樣，別太勉強了。
  cec('blush','……！'),
  cec('teary','事到如今不要裝得一副很在乎的樣子啦！'),
  cec('pouttear','哼！'),
  { speaker:'NARRATION', text:'', se:'se_walk', auto:900, hide:['NEMO','CECILIE','LAURIE'] },
  sor('think','結束了……嗎？'),
  ren('talkserious','大概沒那麼容易。HUND只要接受命令就一定會追咬到底。'),
  nou('worry','以賽西莉學姐的個性……一定不會輕易放過我們的。'),
  sor('confuse','那女人到底是怎麼回事啊？很強嗎？'),
  nou('concern','……很強。單論瞬間輸出效率的話，跟團長不相上下。'),
  any('curious','諾薇兒……也贏不了？'),
  nou('awkward','不可能啦！才能的差距太大了。'),
  jua('worry','喂、喂！剛才那到底是怎麼回事啊？妳們是通緝犯不成？'),
  jua('worry','我可不想跟異端管理局扯上關係喔！'),
  { speaker:'NARRATION', text:'', se:'se_weapon_reload', auto:700 },   // 主角上膛聲
  jua('shock','！'),
  { speaker:'NARRATION', text:'', se:['se_weapon_pistol_01', { n:'se_weapon_pistol_01', delay:220 }, { n:'se_weapon_pistol_01', delay:440 }], shake:true, auto:1200 },   // 槍擊數響
  jua('shock',''),                            // 胡：驚嚇
  ren('smile','一點小誤會而已。況且孤舟島也只是受了脅迫才給我們補給吧？'),
  jua('sigh','……幹都幹了，就當是那樣吧。'),
  jua('serious','但是，我沒辦法繼續留你們在這。'),
  ren('determine','我知道。麻煩您了。'),
];


/* ══ 溫斯摩爾港（西方泊地）抵達 → 自由行動 → 五點米夏攻城（ver -2317，Ray 的稿）══════════════
   · WS_ARRIVE：南天的霸王打贏（`li_south`，飛行頁）之後第一次降落 —— 中央廣場遇見阿什弗德爵士。演完自由行動。
   · WS_CALL_*：17:00 的閘門（`TOWNS.winsmoor.gates`）—— 視約會對象換人來通知（Ray：「如約安雅是諾薇兒／
     諾薇兒索菈娜互相／如約蕾娜是阿許弗德」）。⚠ 通知的那一句稿上沒有，是我暫填的；沒約人＝傳令兵（也是我定的）。
   · WS_SIEGE：強制移到**戰時地圖**的市政廳之後那一段（`winsmoor_siege.cityhall.acts`，ver -2321；-2327 Ray 改稿：含第一戰白衣衛隊與戰略圖）。
   · WS_MISHA：守城戰清完（`ws_defend_clear`）之後的米夏段 ＋ 米夏戰。守城戰本身（`ws_defend` 之後）見 `winsmoor_siege.defend`（ver -2328）。
   ⚠ 阿什弗德的立繪還沒交（front 等 Ray 定案）—— speakers.js 先 `art:null`；這裡寫的表情鍵就是要畫的差分清單。
   ⚠ 台詞一字照稿；其餘人的表情是我配的。 */
const ash = N('ASHFORD'), ashQ = N('ASHFORD_Q'), msg = N('MESSENGER');
const WS_SIDES = { RENNA:'L' };   // 站位原則：台上有安雅 → 蕾娜左
const WS_ARRIVE = [
  nou('surprise','竟然這麼簡單就放行了……'),
  { speaker:'PLAYER', blank:true },          // （主角空白）有點無趣啊。
  sor('smirk','對啊，我還以為又要費一番手腳咧。'),
  ren('sigh','你們兩個真是唯恐天下不亂。'),
  any('amaze','薇拉馮德、很厲害！'),
  ren('talkserious','是啊，僅憑一句話就能輕易進出非盟國，已經到了令人恐懼的程度了。'),
  nou('think','可是，城鎮看起來好和平，完全不像要打仗的樣子……'),
  ashQ('front','被表象迷惑可不行喔。'),
  ren('surprise','您是……？'),
  ash('bow','失禮。我是防務次官阿什弗德爵士。這位就是瑪麗安小姐的『客人』吧？'),
  any('nervous',''),
  ren('askserious','阿什弗德爵士，您所謂的表象是指什麼呢？'),
  ash('talk','大約一個月前，西海岸就有不明艦影在岸防砲的射程之外徘徊。'),
  ash('talk','驅逐艦一逼上去他們就退。神出鬼沒的，到現在有多少兵力、火力都不清楚。'),
  any('worry',''),
  ash('serious','但是，目標是我們錯不了。'),
  nou('sad','為什麼好好的，又要打仗呢？'),
  nou('sad','明明『永夜』之後活著都已經很辛苦了……'),
  ash('talk','祭司小姐是帝國民，大概感覺不到吧。'),
  ash('talk','航路被那些怪物截斷之後，薩梅爾帝國率先將軍力投入了航線確保。'),
  ash('talk','其他國家反應過來時，戰爭已經從『領土』移轉到『航路』上了。'),
  ren('talkserious','於是帝國與盟國壟斷了所有安全航線。'),
  ash('serious','沒錯。冰天雪地的紫月大陸，現在連糧食自給都有問題。'),
  any('sad',''),
  sor('think','所以才鋌而走險嗎……'),
  ash('talk','我們有西岸最密集的岸防砲陣地，想登陸也沒那麼容易。'),
  ren('talkserious','畢竟船艦要正面突破岸防砲，可行性不高。'),
  nou('think','為什麼？'),
  { speaker:'PLAYER', blank:true },          // （主角空白）岸防砲射程更遠，口徑也更大，打得還準。
  sor('confuse','還沒進入射程就會先被打沉的意思嗎？'),
  ash('smile','正是如此。千里迢迢到銀月西岸來當靶子，我不認為紫月軍有那麼傻。'),
  ash('bow','真有什麼萬一，還請安娜殿下多擔待了。'),
  ren('askserious','……具體上，爵士您有什麼打算？'),
  ash('talk','要向帝國求援、還是雇赤月傭兵，議會也還在爭執不休。'),
  ash('talk','最理想的狀況，就是把軍事衝突降級成政治衝突。只要王女殿下還在此作客，不至於沒有談判就打起來吧。'),
  sor('angry','到頭來，還是要把小公主當人質嗎？'),
  ash('serious','我無可辯駁。我軍已向紫月艦隊打出『安娜殿下蒞臨此地』的燈號，會怎麼反應就靜觀其變了。'),
  any('determine','索菈娜、我、可以的。'),
  any('determine','只要、大家沒事、我很樂意！'),
  nou('covermouth','安雅……'),
  ren('smile','正如您所看到的，安娜殿下不顧安危也要保護西泊人民周全，可別讓她委屈了。'),
  ash('bow','那是自然。我代表埃爾王國的人民，向您致上最高的謝意。'),
  any('shy',''),
  ren('whisper','有人情就要賣呀。'),     // （小聲）
  ash('smile','還請不要拘束，我已為各位備好行館。'),
  ash('smile','這段期間，不妨好好享受一下西岸風光吧？'),
  nou('talk','可以自由行動嗎？'),
  ash('front',''),
  ash('smile','當然了。妳們是瑪莉安小姐的客人啊。'),
  sor('think','……我開始相信那個什麼薇拉馮德的了。'),
];
/* 五點的通知（暫填，見檔頭）。⚠ 第一拍抖一下＝遠處的砲聲（沒有合適的音檔，先不放）。 */
/* 五點的通知（暫填，見檔頭）。第一拍＝遠處的砲聲（ver -2327，Ray 的稿：「砲聲」）。 */
const WS_BOOM = { se:'se_weapon_cannon', shake:true };
const WS_CALL = {
  ANYA:     [ nou('run','不好了！紫月軍打過來了！阿什弗德爵士要我們馬上回市政廳！', WS_BOOM) ],
  NOUVELLE: [ sor('runserious','找到你們了！紫月軍攻城了，快回市政廳！', WS_BOOM) ],
  SORANA:   [ nou('run','原來你們在這裡！紫月軍攻城了，快回市政廳！', WS_BOOM) ],
  RENNA:    [ ash('sweat','兩位，失禮了！紫月軍開始攻城，請立刻隨我回市政廳！', WS_BOOM) ],
  none:     [ msg('','聖約騎士團的各位！紫月軍攻城了！副座請各位立刻到市政廳！', WS_BOOM) ],
};
/* ══ 市政廳：攻城 → 第一戰（白衣衛隊）→ 戰略圖（ver -2327，Ray 改稿）══
   ⚠ 第一拍 `checkpoint` ＝守城戰一路到米夏戰，打輸都回到這裡（Ray：「輸了回到第一次親衛隊戰前的對話」）。
   ⚠ 掛上電話沒有音檔，先空一拍。 */
const WS_SIEGE = [
  Object.assign(ash('sweat','竟然無視安娜殿下的安危強行攻城！'), { checkpoint:true }),
  sor('angry','我就說那個哥哥沒安好心！'),
  any('terrify','怎麼會……！'),
  any('desperate','米夏……不要我了……！'),
  sor('sad','小公主……'),
  ren('worry','沒事的……或許是認為安雅不會輕易喪命——'),
  ash('phone','南門陷了？你再說一次！喂！喂！'),
  { speaker:'NARRATION', text:'', auto:900 },   // 掛上電話
  ash('disbelief','從接戰到陷落才不到十分鐘……城防到底發生什麼事了？'),
  ash('sweat','難道……有什麼我沒算到的東西被投入戰場了？'),
  any('terrify','是……米夏！'),
  msg('','敵軍入城了！', { se:'se_dooropen' }),
  ash('serious','人數呢？'),
  msg('','約五十人！'),
  ash('shout','立刻疏散民眾！準備應對游擊戰！'),
  msg('','岸防報告進來了！西海岸！艦影！十艘以上！'),
  ash('sweat','！！'),
  ren('shock','海上的，不只是疑兵嗎？'),
  ash('sweat','不、如果我沒料錯……'),
  N('SOLDIER')('','呃啊！', { shake:true }),
  msg('','殺、殺進來了！'),
  { speaker:'NARRATION', text:'', se:['se_weapon_pistol_01','se_battlefield'], shake:true, auto:900 },   // 槍響＋戰場音
  ash('disbelief','白衣的，是謝索洛夫衛隊吧？'),
  any('terrify','是、米夏直屬的、親衛隊！'),
  ren('intense2','逕直殺到市政廳來，難道目標是安雅？'),
  ash('sweat','不、這是斬首戰！敵人的目的……是癱瘓指揮中樞！'),
  ash('shout','這裡陷落的話，陸戰隊就有登岸窗口了！不論如何都死守住！'),
  { speaker:'PLAYER', blank:true, se:'se_weapon_reload' },   // 上膛音 ＋（主角空白）來得好。有筆帳還沒算呢。
  ash('talk','請各位稍安勿躁，這邊交給我們應付！'),
  ren('talkserious','恐怕沒那麼容易。城門陷落得太快，敵陣中有某種不講道理的異質。'),
  ren('determine','而能夠與之一戰的，只有他了！'),
  msg('','副座！東、東門陷落了！', { se:'se_dooropen' }),
  ash('sweat','！！'),
  ash('serious','我能夠……相信你們嗎？'),
  ren('salute','我們可是聖約騎士團啊。'),
  Object.assign(nou('awkward','不知道還算不算就是了。'), { bubbleFx:'whisper' }),
  { speaker:'PLAYER', blank:true },          // （主角空白）哈！先拿這些囉嘍開刀！
  sor('ready','噢！'),
  { battle:'ws_guards' },                    // 第一戰：白衣衛隊
];
/* 第一戰打完 → 戰略圖（ver -2343 拆出來）：守城戰打輸回到這一段開頭（Ray：「戰鬥敗北會回到戰鬥前那一幕的對話」）——
   第一戰那一段演完會自動存檔（有戰鬥的段落），讀回來就是這裡。 */
const WS_BRIEF = [
  ash('disbelief','那個謝索洛夫衛隊、竟然這麼簡單就……'),
  sor('smirk','我們是聖約騎士團啊。'),
  nou('awkward','妳不是吧……'),
  ash('smile','我打從心底感激有你們這樣的友軍。'),
  ash('talk','這是城鎮的戰略圖。我方大多軍力都在城防，以敵軍的行進速度，恐怕追不上。'),
  Object.assign(ash('serious','還請各位截擊來襲的敵軍。若是市政廳被攻入，一切就結束了。'), { map:true }),   // 打開地圖
  ash('talk','戰情中心會廣播敵軍的位置，若是能快速結束戰鬥，或許有機會比敵人的進擊快上一步吧。'),
  Object.assign(ren('determine','請交給我們。'), { map:false, flags:['ws_defend'] }),   // 關閉地圖；`ws_defend`＝守城戰開始（規則見 `TOWNS.winsmoor_siege.defend`，ver -2328）
];
/* ══ 守城戰清完（第六場白衣衛隊打完、結算）→ 米夏現身 → 米夏戰（ver -2327，Ray 的稿）══
   `ws_defend_clear` 由守城戰插。米夏戰：HP 打到 1 發動 NI、回滿、再清一次就結束（`ws_misha` 卡上的 `noKill`）；之後單翼化 → 尼莫登場 → 夢魘米夏戰（ver -2335）。 */
const WS_MISHA = [
  Object.assign(nou('cringe','廣播……停了？'), { checkpoint:true, amb:null }),   // amb:null＝戰場音到此停（ver -2361，Ray）   // 米夏戰打輸回到這裡（ver -2343）
  ren('intense','代表敵軍清掃完畢了嗎？還是……'),
  Object.assign(any('terrify',''), { fx:'stare', fxCi:'ci_mishastare', noSkip:true, bgm:'glasscradle' }),   // 安 terrify ＋米夏 CI；曲子換安雅與米夏那首（ver -2343，Ray）
  mis('stare','果然是妳們嗎？'),
  any('terrify','米夏！'),
  nou('steady','！！'),
  ren('intense2','米海爾˙謝索洛夫！'),
  mis('frown','聯合外敵攻擊本國的士兵，妳瘋了嗎？'),
  sor('angry','你才是！明知道安雅在敵陣——'),
  mis('talk','就是因為知道她在，才不得不出手的啊！'),
  any('answer','米夏！我已經、不會喚出禍魘了！'),
  mis('stare','！'),
  mis('close','是嗎……'),
  Object.assign(mis('draw','稍後再處置妳。在那之前——'), { se:'se_sworddraw' }),   // 拔刀音
  { speaker:'PLAYER', blank:true, se:'se_weapon_reload' },   // 上膛音 ＋（主角空白）欠你的，連本帶利。
  mis('drawopen','這次可不會再留你一命了。'),
  { battle:'ws_misha' },
];
/* ══ 第一場米夏戰之後（ver -2343 拆成自己一段：夢魘米夏戰打輸回到這一段開頭）══ */
const WS_MISHA2 = [
  /* ══ 第一場米夏戰之後（ver -2335，Ray 的稿）══
     ⚠ 稿上沒有素材的：米夏「左後方紫色極光單翼」（先用 NI 立繪 ＋ 閃白震動代）、主角與尼莫背靠背的插圖（先空一拍）。
     ⚠ 「蘿」＝蘿芮（尼莫／賽西莉那一組）。 */
  mis('抓臉','咕……'),   // ver -2346：按住整張臉
  nou('desperate','', { se:'se_pant' }),   // 喘
  sor('exhaust',''),                       // 喘（ver -2346：飛刀掉落、力竭）
  ren('intense','兩邊、都到極限了……'),
  any('shout','米夏！求求你！退兵吧！'),   // ver -2346：大喊
  mis('wound','退……兵？'),
  mis('wound','身為王族，竟說出如此不知廉恥的話！'),
  mis('wound','被父王和姐姐捧在手心裡的妳，簡直無知得令人作嘔！'),
  any('terrify','我……'),
  Object.assign(mis('暴走',''), { fx:'whiteflash', shake:true }),   // 米夏 NI：指縫紅光、左後方紫色極光單翼噴出（ver -2346 有圖了）
  mis('暴走','連喚出禍魘的力量都沒有的妳，'),
  mis('暴走','沒有價值！'),
  ren('shout','翼化了！危險！'),
  { speaker:'NARRATION', text:'', se:['se_weapon_guard','se_brickcrush'], shake:true, auto:900 },   // 隔擋音、爆碎音
  sor('guardgrimace','這個怪物……'),
  ren('shout','他已經控制不了出力了，撐不了多久的！'),
  nou('desperate','可是、我們也……'),
  { speaker:'NARRATION', text:'', se:'se_fall', show:false, hide:'NOUVELLE', auto:700 },   // 諾 faint ＋倒地音
  any('desperate',''),
  sor('guardgrimace','可惡……'),
  Object.assign(mis('暴走','就用你的命，告慰將士之靈吧！'), { se:'se_walk' }),
  { speaker:'NARRATION', text:'', se:'se_sworddraw', auto:600 },   // 拔刀音
  any('shout','不要——！！'),   // ver -2346：大喊
  { speaker:'NARRATION', text:'', se:'se_weapon_pistol_01', shake:true, auto:700 },   // 槍擊音
  mis('暴走','！'),
  { speaker:'NARRATION', text:'', se:'se_healing', fx:'goldmotes', auto:1200 },   // 治癒特效
  Object.assign(nou('surprise','治癒術式……！是誰？'), { bgm:'nemo' }),   // 這一句一出來就切尼莫戰鬥曲（ver -2346，Ray）
  { speaker:'NARRATION', text:'', show:false, cg:'050_nemoentrance', cgNoTime:true, cgPan:'up', hide:'*', auto:1600 },   // 尼莫出場插圖：坐在殘垣逆光、雙 M1911、賽西莉昂立身後（ver -2346）
  nmo('','學長好詐喔，自己玩得那麼開心。', { show:false }),
  cec('','不對！你是來抓他的吧！好好工作啊！', { show:false }),
  lau('','一邊哭一邊罵很沒有說服力喔。', { show:false }),
  cec('furiouscry','還不是因為諾薇兒沒把他顧好！', { cg:null }),
  nou('surprise','賽西莉學姐……！'),
  cec('sulkshout','別誤會了！只是因為跟你們比起來，那邊那個更麻煩！'),
  { speaker:'NARRATION', text:'', se:[{n:'se_weapon_pistol_01'},{n:'se_weapon_pistol_02',delay:180},{n:'se_weapon_pistol_03',delay:360},{n:'se_weapon_guard',delay:520}], shake:true, auto:1000 },   // 連續槍擊，劈落音
  nmo('dual','哈哈……！'),   // 興奮笑
  lau('shout','已經單翼化了……趁他還沒失控先撤退吧！'),
  nmo('dual','不行，會被學長罵的！'),
  { speaker:'PLAYER', blank:true },          // （主角空白）你很清楚嘛。
  nmo('dual','畢竟有這麼有趣的傢伙擺在眼前嘛！'),
  mis('ni','不過是聖王廳的狗……'),
  cec('lookaside','……去吧。'),
  cec('command','讓他見識見識，狂犬的骨氣！'),
  nmo('dual','要上囉！學長！'),
  { battle:'ws_misha_ni' },                  // 夢魘米夏戰，伙伴為尼莫
  nou('surprise','好厲害……'),
  sor('determine','竟然完全把那個怪物壓制住了！'),
  { speaker:'NARRATION', text:'', hide:'*', auto:1200 },   // 插圖：主角與尼莫背靠背（圖還沒有）
  cec('proud','那就是……最強的兩個HUND！'),
];

const VF_GATE = [
  /* 稿：敬禮聲（沒有音檔，先不放）。 */
  sor('amaze','哇！這是什麼陣仗！'),
  nou('surprise','明明之前還那麼討厭我們……'),
  { speaker:'PLAYER', blank:true },   // （主角空白）生意人的秉性吧。
  nou('awkward','是、是那樣嗎？'),
  ren('lookaside','……'),
  ren('determine','整備一下，就出發吧。'),
  ren('talkserious','接下來可能沒有辦法好好補給了呢。'),
];
/* 分支 1：敲門夜談演完接這一段（蕾娜的房間）。 */
const VF_RAID_KNOCK = [
  { speaker:'NARRATION', text:'', se:'se_weapon_reload', auto:700 },
  ren('scream','呀！', { bgm:'retroroman' }),   // ver -2273（Ray）：這一拍切 RetroRoman_Battle
  { speaker:'NARRATION', text:'', se:['se_windowbreak','se_doorbreak'], auto:250 },   // 破窗＝windowbreak＋doorbreak 一起播（ver -2292，Ray）
  { speaker:'NARRATION', text:'', se:'se_weapon_pistol_01', shake:true, cg:'040_torprotectrenna', cgNoTime:true, cgPan:'up', hide:'*', auto:2400 },   // 救蕾娜插圖由下往上平移（ver -2273）
  ren('','怎、怎麼了？', { show:false, bubbleFx:'blush' }),
  csx('','深夜幽會監察官，我該說你長進了嗎？', { show:false, cg:'041_cecilienemo', cgNoTime:true, cgPan:'up' }),
  ren('','才不是幽會！', { show:false, bubbleFx:'blush' }),
  cec('lookaside','哼。', { cg:null, bg:VF_ROOM_BG }),
  nmo('bore','啊——果然閃過了。'),
  nmo('happy','不愧是學長。'),
  ren('shock','你們是……第四課的！'),
  nmo('bye','晚安——'),
  ren('intense','這是什麼意思？'),
  cec('talk','問妳自己啊。任務只說了要把妳們帶回去。'),
  cec('command','不過除了安娜王女以外——'),
  nmo('happy','生死不問喔——'),
  { speaker:'NARRATION', text:'', se:'se_steps', auto:900 },
  nou('shock','賽西莉學姐！'),
  cec('lookaside','諾薇兒……'),
  cec('command','來得正好。勸勸妳的搭檔，投降吧。'),
  nou('shock2','投……'),
  { speaker:'NARRATION', text:'', se:'se_weapon_reload', auto:700 },
  nmo('dual','別動喔，學長——'),
  nmo('dual','沒有賽西莉小姐，不可能贏得了我吧——'),
  cec('smirk','就是。連跟我搭檔的時候都戰敗了，更何況是諾薇兒？'),
  cec('proud','難道你忘了我是怎麼從你身邊被搶走的嗎？'),
  nou('sad','……'),
  { speaker:'NARRATION', text:'', se:['se_weapon_pistol_01', { n:'se_bulletsfly2', delay:60 }], shake:true, auto:700 },   // 槍聲＋子彈飛過（ver -2292，Ray）
  cec('cringe','！！'),
  nou('shock','！！'),
  { speaker:'PLAYER', blank:true },   // （主角空白）「別小看她。我們是最強的搭檔！」
  Object.assign(nou('steady','沒、沒錯！我們才不會輸給學姐！'), { tierWho:'NOUVELLE', tierMin:3 }),
  nmo('dual','那就——開戰囉——'),
  ...VF_RAID_AFTER,
];
/* 分支 2：沒敲門，直接按回房睡覺（主角的房間）。 */
const VF_RAID_SLEEP = [
  { speaker:'NARRATION', text:'', fadeOut:1, se:'se_weapon_reload', bgm:'retroroman', auto:900, show:false },   // 畫面轉黑，上膛音；尼莫來襲換曲（ver -2273）
  { speaker:'NARRATION', text:'', se:['se_windowbreak','se_doorbreak'], auto:250 },   // 破窗＝windowbreak＋doorbreak 一起播（ver -2292，Ray）
  { speaker:'NARRATION', text:'', se:'se_weapon_pistol_01', shake:true, auto:700 },
  /* 插圖先在全黑底下換上，下一拍才掀黑幕（同夢境那一段的寫法，不露出背景）。 */
  { speaker:'NARRATION', text:'', fadeOut:1, cg:'041_cecilienemo', cgNoTime:true, bg:VF_ROOM_BG, auto:300 },
  nmo('bore','啊——果然閃過了。', { show:false, fadeIn:900, cgPan:'up' }),
  nmo('happy','不愧是學長。', { show:false }),
  cec('talk','又見面了呢。', { cg:null }),
  cec('smile','不過，我們不是來敘舊的。'),
  cec('command','乖乖把安娜王女交出來，我還能想點辦法——'),
  { speaker:'NARRATION', text:'', se:'se_steps', auto:900 },   // 四女主趕到
  ren('shock','那是……第四課的！'),
  nmo('bye','晚安啊——'),
  ren('intense','你們這是幹什麼？'),
  cec('tease','問妳自己啊，虧妳還是十三課監察官。'),
  nou('shock','賽西莉學姐！'),
  cec('lookaside','諾薇兒……'),
  cec('command','來得正好。勸勸妳的搭檔，投降吧。'),
  cec('smirk','別忘了，為什麼他的搭檔會換成妳。'),
  nou('shock2','！！'),
  { speaker:'NARRATION', text:'', se:'se_weapon_reload', auto:700 },
  nmo('dual','不要啦，學長——'),
  nmo('happy','沒有賽西莉小姐，你是贏不了我的吧——'),
  cec('smirk','就是。連跟我搭檔的時候都戰敗了，更何況是諾薇兒？'),
  cec('tease','難道你忘了我是怎麼從你身邊被搶走的嗎？'),
  nou('sad','……'),
  { speaker:'NARRATION', text:'', se:['se_weapon_pistol_01', { n:'se_bulletsfly2', delay:60 }], shake:true, auto:700 },   // 槍聲＋子彈飛過（ver -2292，Ray）
  cec('cringe','！！'),
  nou('shock','！！'),
  { speaker:'PLAYER', blank:true },   // （主角空白）
  Object.assign(nou('steady','沒、沒錯！我們才不會輸給學姐！'), { tierWho:'NOUVELLE', tierMin:3 }),
  nmo('dual','那就是——開戰囉——'),
  ...VF_RAID_AFTER,
];
/* ══ 帝都旅店・科爾文來襲（ver -2114 Ray 的稿；台詞 2026-12-20 A.L. 更新）══════════════════════════════════
   CAP_RETURN 演完（clockToday 22 ＋三秒黑）→ 走回旅店演這一段 → 科爾文「拿下」那一拍插 `cap_raid`、拔 `safehouse_capital`
   （鐵律 9：誰開戰誰拔）＝帝都進入教廷衛士戰（城上 `siege`）→ 第一場 `cap_guard_inn` → 演完自動走到上街區（`goto:'uptown'`），
   那一格既有的 `cap_clear_uptown` 接第二場；之後一路打到碼頭（廣場結算）。
   ⚠ `cap_clear_inn` 由這一段最後一拍插（旅店那一格既有的第一場段落就不會再打一次）。
   ⚠ 差分：諾 `smilebig`→`bigsmile`、索 `surpirse`→`surprise`、蕾 `shockcalmclose`→`shockcalm`；
     科爾文 `salute`→`bow`（美術交的「向女士致意」那張）、`hurtcoomand`→`hurtcommand`；
     沒寫差分的：蕾「副團長，您這是……？」→`ask`、科爾文→`talk`／`stare`／`smile`／`ecstasy`（照語氣）、索「！！」→`angry`。
   ⚠ 衛士＝`GUARD_CAP`（借旅店那一場的拔刀衛兵 `church_guard_si_draw`）。拔刀＋上膛錯落＝同主祭壇那套的寫法。
   ⚠ 安雅偷溜那一拍：`se_sneaky` 當 amb，「噫！」那一拍停。 */
const gcp = N('GUARD_CAP');
const CR_RAID_SIDES = { RENNA:'L', NOUVELLE:'L', SORANA:'R', ANYA:'R', CORVIN:'R', GUARD_CAP:'R' };
const CR_INN_RAID = [
  /* ══ Stage 18（ver -2125，Ray：「加入 stage 18，時間鎖在晚上 11:00，始於安雅偷溜被主角逮到」）══
     第一拍升 18、時鐘設成當晚 23:00（clockSet；之後走路照常推時間）。結束於碼頭戰最後一句（那一拍升 19、出航）。 */
  any('scare','', { amb:'se_sneaky', checkpoint:true, stage:18, clockSet:23, bgm:'nocturnal' }),
  { bubbleFx:['question','shout'], speaker:'PLAYER', blank:true },   // （主角空白）「又想去哪裡啊？」
  any('panic','噫！', { amb:null }),
  any('talkshy','不、不會再跑了啦！'),
  { speaker:'NARRATION', text:'', se:'se_highheels', auto:700 },
  ren('front','沒錯，現在暫時先跟著我們是最安全的。'),
  any('talk','不是那樣……'),
  any('talkshy','我想……跟大家在一起……很安心！'),
  nou('bigsmile',''),
  sor('smirk','那妳大晚上的又溜出房間幹嘛？'),
  any('silent','……'),
  any('answer','我有事想跟蕾娜……想跟大家說！'),
  ren('ask','跟我？'),
  any('silent',''),
  any('talk','是關於……我接下來……'),
  any('answer','我想、聯絡在紫月的父王和姐姐！'),
  sor('surprise','咦？可是他不是要殺妳……'),
  any('amaze','如果、他們知道、我不會再喚出禍魘！'),
  any('talk','或許……'),
  ren('evaluateclosemouth','……'),
  ren('evaluate','值得一試呢。'),
  any('surprise',''),
  nou('shock','可是，要怎麼聯絡？'),
  nou('shock2','弄不好，就是叛國罪……'),
  ren('think','的確，這一點連聖王廳都不能觸碰呢。'),
  any('sad',''),
  { speaker:'PLAYER', blank:true },
  sor('ready','喂，蕾娜，我們是在帝都內吧？', { bgm:'rituale', flags:['cr_rituale'] }),   // 換 Rituale Machina，鎖到愛里歐戰（城上 bgmWhen）
  ren('curious','這不是當然的嗎？'),
  sor('battlecrylookaside','那、為什麼我們被包圍了？', { se:'se_drawknife' }),   // ver -2201（Ray：這一拍加 knifedraw ＝ 既有的 se_drawknife）
  nou('surprise','！！'),
  any('terrify',''),
  ren('lookup','包圍？'),
  sor('guardthink','十……二十個以上，很安靜。'),
  nou('shock2','難道、我們帶著安雅的事被帝國……'),
  ren('determine','不……這大概是他說的『接應』。但是什麼人能在帝都明目張膽……'),
  { speaker:'NARRATION', text:'', se:['se_dooropen', { n:'se_walk', delay:300 }], auto:1000 },   // 推門音＋腳步
  sor('guard',''),
  sor('guardgrimace','呃！豆芽男！'),
  cor('bow','您還記得我，榮幸之至。'),
  ren('determine','副團長！您這是……？'),
  cor('talk','不用在意。諸君漂亮地完成了任務，從現在起那位大人就由我們接手監管。'),
  nou('shock',''),
  any('steady',''),
  ren('determine','……'),
  { speaker:'PLAYER', blank:true },   // （主角空白）這可是謝索洛夫的王女大人喔。作戰課想引火上身嗎？
  ren('shockcalm','！！'),
  cor('stare','……'),
  cor('talk','不用你說，王女殿下的身份我們早就知道。'),
  ren('command','副團長既然知道，是不是應該收手為好？'),
  ren('command','與他國產生紛爭，比出現一兩隻禍魘棘手吧？'),
  cor('smile','這就不是海森伯格小姐需要操心的事了。'),
  ren('commandsoft','那可不行。安娜殿下是敵國要人，根據永夜協定應該直接交給軍部！'),
  ren('command','還是說……作戰課一直以來都在勾結紫月軍？'),
  nou('shock','！！'),
  cor('stare','這可是很嚴重的指控。'),
  ren('commandsoft','我的指控無足輕重。但若帝國知曉此事，『通敵』與否就不是你我說了算的了。'),
  cor('stare','妳這是……打算背棄聖王廳嗎？'),
  ren('askserious','你才是。若帝國追究起來，聖王廳承受得住嗎？'),
  cor('ecstasy','……妳虛張聲勢的模樣，也是那麼美啊。'),
  { speaker:'PLAYER', blank:true, se:'se_snatch' },   // （主角空白）別撩撥我們的修女啊，「大司祭」。
  cor('talk','HUND，想對我提意見的話，先學會用兩隻腳走路吧。'),
  sor('angry','！！'),
  { speaker:'NARRATION', text:'', se:'se_punch', shake:true, auto:700 },   // 重擊音
  nou('shock2','索菈娜！'),
  sor('determine','抱歉，我果然還是討厭這傢伙。'),
  gcp('draw','副團長！', { se:[ { n:'se_sworddraw' }, { n:'se_weapon_reload', delay:180 }, { n:'se_sworddraw', delay:360 }, { n:'se_weapon_reload', delay:520 } ] }),   // 拔刀＋上膛錯落
  cor('hurthold','沒事。先退下。', { hide:['GUARD_CAP'] }),
  ren('determine','……'),
  cor('hurttalk','海森伯格小姐，我可以把這當作妳對聖王廳的回應嗎？'),
  ren('determine','在聖王廳之前，我也是帝國子民。事關重大，恕我不能從命。'),
  cor('hurttalk','這也是妳，身為貴族的氣節吧。'),
  cor('hurttalk','真是太可惜了。'),
  Object.assign(cor('hurtcommand','拿下。'), { flags:['cap_raid'], unflags:['safehouse_capital'] }),   // 開戰：帝都進入教廷衛士戰
  { battle:'cap_guard_inn' },                                                                        // 第一場
  gcp('draw','該死的……HUND！', { hide:['CORVIN'] }),
  { speaker:'NARRATION', text:'', se:'se_punch', shake:true, auto:600 },
  gcp('draw','呃！'),
  Object.assign(nou('shock2','索菈娜別打了！快走啦！', { hide:['GUARD_CAP'] }), { flags:['cap_clear_inn'] }),
];
/* ══ 碼頭戰・愛里歐（ver -2117，Ray 的稿，台詞一字未改）══════════════════════════════════
   帝都教廷衛士戰一路打到船塢（舊街區只通這裡）就演；演完直接出航（`sailOut`，往薇拉馮德 —— 我的判讀，
   稿上最後是「走」）。戰鬥 `cap_mage`（數值暫用王座徘徊者，立繪 mage_si_threat）。
   ⚠ 表明身分前是 `MAGE_X`（？？？），蕾娜叫出名字之後換 `MAGE`（愛里歐）。
   ⚠ 差分：愛里歐 `cast`（那張不是全身圖，沒接）→ `barrier`；蕾「刻意不帶武器…」沒寫 →`talkserious`；
     索「背起安雅」→ `backcarry`（背著安雅的合體立繪），那兩拍安雅下台。
   ⚠ 插圖 `043_eliointro`（Ray 交件，由下往上平移）；`se_clothes` 衣擺聲（現身／撤走各一次）；
     槍聲被術式擋下＝`se_weapon_pistol_01` 接 `se_bulletguard`；安雅「！！」那一拍紫紅負片，下一拍收。 */
const mgx = N('MAGE_X'), mg = N('MAGE');
const CR_DOCK_SIDES = { RENNA:'L', NOUVELLE:'L', SORANA:'R', ANYA:'R', MAGE:'R', MAGE_X:'R' };
const CR_DOCK = [
  Object.assign(nou('happy','船……還在！'), { checkpoint:true }),
  sor('ready','好，走吧！'),
  ren('lookup','有點……太安靜了。'),
  ren('lookup','那個科爾文，會算不到我們的目的？'),
  any('terrify','！！', { tintHold:'nightmare', se:'se_flight_heartbeat' }),
  /* ver -2129（Ray：「愛里歐的『嗨』不用立繪，直接先跑插圖，然後出對話框『嗨』」）：插圖先上（負片同時收），「嗨！」只出對話框。 */
  { speaker:'NARRATION', text:'', cg:'043_eliointro', cgNoTime:true, cgPan:'up', se:'se_clothes', tintHold:null, auto:2600 },
  { speaker:'MAGE_X', text:'嗨！' },
  mgx(null,'本來想等到船出航再動手的，還是被發現了呢。'),
  mgx(null,'不愧是惡夢之主啊。'),
  { speaker:'NARRATION', text:'', cg:null, auto:200 },
  Object.assign(mgx('shrug',''), { flip:true }),
  { speaker:'PLAYER', blank:true },
  Object.assign(ren('shockcalm','！！'), { flip:true }),
  { speaker:'NARRATION', text:'', se:['se_weapon_pistol_01', { n:'se_bulletguard', delay:120 }], shake:true, auto:800 },   // 槍聲，被術式擋下
  Object.assign(mgx('barrier','粗暴的招呼呢。'), { flip:true }),
  Object.assign(nou('cringe','術師！難道是……！'), { flip:true }),
  Object.assign(ren('intense2','第八騎士團的愛里歐副團長……？'), { flip:true }),
  Object.assign(mg('barrier','真討厭，藏起爪子是我的強項啊。', { hide:['MAGE_X'] }), { flip:true }),
  mg('barrier','不愧是HUND，嗅覺很靈敏呢。'),
  Object.assign(ren('talkserious','刻意不帶武器、屏退會被術式波擊的友軍，會這麼想很正常吧？'), { flip:true }),
  Object.assign(mg('shrug',''), { flip:true }),
  Object.assign(mg('front','我挺喜歡你們的，不過——'), { flip:true }),
  Object.assign(mg('threat','得請你們倒在這裡了。', { flags:['cr_mage_fight'] }), { flip:true }),   // 解開 Rituale 的鎖 ⇒ 愛里歐戰放自己的曲（ver -2126）
  { battle:'cap_mage' },
  mg('hurtdown','咕……'),
  mg('hurtdown','不愧是前第一後補，小瞧你了啊。'),   // ver -2131：美術交的 hurtdown（取代已回收的 hurtsmile）
  mg('hurt','跟賽西莉說的一樣呢。'),
  { speaker:'PLAYER', blank:true },
  mg('laugh','在這裡跟HUND死戰到底，我還沒有自大到那種程度。'),
  mg('leave','有緣再會吧。'),
  { speaker:'NARRATION', text:'', se:'se_clothes', hide:['MAGE'], auto:800 },
  sor('battlecrylookaside','嘖、跑得真快！'),
  ren('blushangry','得救的是我們啊，萬一剛才沒發現他就上了船……'),
  any('talk',''),
  nou('happy','安雅立功了呢。'),
  any('shysmile',''),
  ren('command','走吧，趁追兵還沒到啟航！'),
  sor('back','但是……我們還能到哪裡去啊？'),
  ren('talkserious','往東南、'),
  ren('invite','到薇拉馮德去！'),
  any('curious','薇拉……馮德？'),
  sor('backcarry','唷。', { hide:['ANYA'] }),
  sor('backcarry','既然蕾娜這麼說一定錯不了，走。'),
  nou('steady','嗯！', { stage:19 }),   // Stage 18 到這一句結束 → Stage 19：強制從帝都升空（段落的 sailOut，ver -2125）
];
/* ══ 碎片 02・卡耶爾山谷（ver -2134～-2138，Ray 的「卡耶爾山谷_碎片02_台詞差分」，台詞一字未改）══════════════════
   流程（ver -2138 Ray 定案）：
     北泊那一夜收尾 → **睡覺音＋長黑幕** → 讀取頁 → 卡耶爾山谷**峽谷入口**登場：黑幕裡戰場聲由遠到近、士兵第一句在黑幕出
     （照碎片一「不要睡」的節奏）→ 淡入背景 → 開場戲＋第一場 → 玩家**自己走**：
     下一格（風蝕迴廊）演中段 → 路上隨機遇怪（山谷群體小怪，一次 2～3 隻）→ 地圖末端（谷底祭場）演最後一場＋插圖
     （由下往上平移，跑完才出士兵那句）→ 三秒轉幕 → 讀取頁回北泊旅店，閘門 ③ 推到隔天 8:00、升 S3。
   ⚠ 只有夢境入口會觸發：北泊那一夜最後一拍插 `frag02_go`，三段都要它；`until:'frag02_done'`（最後一段演完插）。
   ⚠ 打輸＝這一段不演了，直接回北泊：劇情那兩場走 `onLose` 跳到收尾；路上的遇怪走城上的 `loseGoto`（main 的戰敗分流）。
   ⚠ 這段期間：背景鎖白天（節點的 `bgWhen`，稿上「應該中午就該到了」）、不能出航（`sail.hold`）。
   ⚠ 「？？？ 閃開」＝還沒報名的賽西莉（`CECILIE_X`）；之後叫她賽西莉。
   ⚠ 音效：戰場聲＝`se_battlefield`（**檔案還沒有**，進庫前那幾拍安靜）、轟擊＝`se_earthquake`、咆嘯＝`se_monsterroardeep`、
     上膛＝`se_weapon_reload`、跑步＝`se_steps`、槍擊＝`se_weapon_pistol_01`、蠢動＝`se_stepsbig`（暫代）。 */
const ims = N('IM_SOLDIER'), cmd = N('COMMANDER');
const FRAG02_SIDES = { COMMANDER:'L', CECILIE_X:'L', CECILIE:'L', IM_SOLDIER:'R' };
/* ① 峽谷入口：黑幕開場 → 第一場 */
/* 夢醒（ver -2142，Ray：「夢醒黑幕直接轉到隔天場景，不要再從場景走回去」「插圖與隔天之間除了黑幕轉景不可有其他畫面」）：
   碎片收尾的那一拍就把北泊那一夜的閘門（`np_day3`）做掉 —— 推到隔天 8:00、進 S3、插閘門的旗。
   於是回北泊旅店那一刻直接是「翌日」那一段（它寫 `darkStart`，抵達就全黑、卡出完才淡入），中間不會先露出夜裡的旅店再被閘門帶走。
   ⚠ 與北泊的 `np_day3` 閘門同一組值（clockTo 8／stage 3）—— 改一邊要改另一邊；打輸那條（城上 `loseGoto`）也照抄。 */
const FRAG02_WAKE = { clockToNext:8, stage:3, flags:['frag02_done','np_day3'] };
const FRAG02_OPEN = [
  { speaker:'NARRATION', text:'', auto:700, fadeOut:1, show:false, checkpoint:true },
  /* 戰場聲（ver -2140，Ray：「只播一次，由遠到近，五秒後壓低變成背景音，直到打完第一場」）：
     走環境音（循環）——3 秒由遠到近（`ambSwell`）、5 秒時壓到 30% 當背景（`ambDuck`）、打完第一場那一拍淡出（`ambStop`）。 */
  { speaker:'NARRATION', text:'', auto:1300, amb:'se_battlefield', ambSwell:3000, ambDuck:{ at:5000, vol:0.3 } },
  { speaker:'NARRATION', text:'', auto:1300 },
  { speaker:'NARRATION', text:'', auto:1300, shake:true },
  { speaker:'IM_SOLDIER', text:'不行了！數量太多！', autoText:900 },                       // 士兵第一句在黑幕出（同碎片一「不要睡」）
  { speaker:'NARRATION', text:'', auto:900, shake:true, hide:'*' },
  { speaker:'NARRATION', text:'', auto:1500, fadeIn:1500 },                              // 淡入背景
  cmd('urgent','援軍呢？還沒有到嗎？'),
  ims('worry','帝都回電，讓我們等西南戰區艦隊支援......'),
  { speaker:'COMMANDER', text:'開什麼玩笑！為什麼不從帝都直接支援？', portrait:{ char:'COMMANDER', expr:'shock', show:true } },
  { speaker:'IM_SOLDIER', text:'首都防空圈正與大型禍魘交戰中，分身乏術......', portrait:{ char:'IM_SOLDIER', expr:'worry', show:true } },
  { speaker:'NARRATION', text:'', se:'se_earthquake', shake:true, auto:900 },      // 轟擊聲
  { speaker:'NARRATION', text:'', se:'se_monsterroardeep', auto:1100 },          // 咆嘯
  ims('alarm','南門！進來了！'),
  csx('nolook','閃開。'),
  cmd('shock','！！'),
  { battle:'frag02_a', onLose:'frag02_lose' },
  cmd('surprise','援軍……你們是聖王廳的人？', { ambStop:1 }),   // 打完第一場：戰場聲淡出（ver -2140）
  ims('awe','竟然一個人就擋下了那種數量的禍魘……'),
  cec('smirk','是『兩個人』吧？', { hide:['CECILIE_X'] }),
  cmd('salute','失禮了。'),
  { speaker:'COMMANDER', text:'不過，兩位是怎麼穿過防空砲......', portrait:{ char:'COMMANDER', expr:'plead', show:true } },
  { speaker:'CECILIE', text:'這你不用管。有還沒撤退的人嗎？', portrait:{ char:'CECILIE', expr:'lookaside', show:true } },
  cmd('plead','出海口方向還有我軍殘部，能否……'),
  { speaker:'PLAYER', blank:true, se:'se_weapon_reload' },                       // 上膛音
  cec('talk','就是為了這個來的喔。'),
  { speaker:'NARRATION', text:'', se:'se_steps', auto:800 },                      // 跑步音
  cec('call','喂！等我一下！'),
  { goto:'frag02_end' },                                                         // 演完 → 玩家自己往前走
  /* 打輸（onLose 跳過來）：插 `frag02_done`（這一段結束了），段落收尾的 `gotoIf` 看到它就經讀取頁回北泊。 */
  { speaker:'NARRATION', text:'', label:'frag02_lose', fadeOut:3000, auto:3200, ambStop:1, hide:'*' },   // hide：轉景前先清場（ver -2181，Ray：「夢醒轉景時賽西莉立繪殘留」）
  Object.assign({ speaker:'NARRATION', text:'', auto:100 }, FRAG02_WAKE),   // 黑透了才推到隔天（推時鐘會換背景，不能在淡出途中）
  { speaker:'NARRATION', text:'', label:'frag02_end', auto:100 },
];
/* ② 下一格（風蝕迴廊） */
const FRAG02_MID = [
  cec('lookaside','……還殘部。基本全軍覆沒了吧。'),
  { speaker:'NARRATION', text:'', se:'se_monsterroardeep', auto:900 },           // 咆嘯
  { speaker:'NARRATION', text:'', se:'se_weapon_pistol_01', auto:600 },          // 槍擊音
  { speaker:'NARRATION', text:'', se:'se_stepsbig', auto:900 },                  // 蠢動音（暫代）
  cec('ready','數量不少。可以嗎？'),
  { speaker:'PLAYER', blank:true },
  cec('tease','狂妄的小鬼。'),
  cec('battlecry','那就把他們驅逐殆盡吧！'),
  { battle:'frag02_mid', onLose:'frag02_mid_lose' },
  { goto:'frag02_mid_end' },
  { speaker:'NARRATION', text:'', label:'frag02_mid_lose', fadeOut:3000, auto:3200, ambStop:1, hide:'*' },   // 打輸＝這一段不演了，回北泊（act 的 gotoIf）
  Object.assign({ speaker:'NARRATION', text:'', auto:100 }, FRAG02_WAKE),   // 黑透了才推到隔天（推時鐘會換背景，不能在淡出途中）
  { speaker:'NARRATION', text:'', label:'frag02_mid_end', auto:100 },
];
/* ③ 最後一格（谷底祭場）→ 插圖 → 三秒轉幕 → 回北泊 */
const FRAG02_LAST = [
  Object.assign(ims('rally','撐下去！援軍一定會到的！'), { flip:true }),
  Object.assign(cec('smirk','到了喔。'), { flip:true }),
  ims('doubt','就你們……兩個人？'),
  cec('command','往後撤，離開火線。被波擊可不負責喔。'),
  { speaker:'NARRATION', text:'', se:'se_monsterroardeep', auto:900 },           // 咆嘯
  { speaker:'PLAYER', blank:true, se:'se_weapon_reload', flags:['frag02_boss'] },   // 上膛音；插 frag02_boss ＝解開曲子的鎖，Boss 戰放賽西莉的戰鬥曲（ver -2163）
  { battle:'frag02_b', onLose:'frag02_last_end' },
  ims('awe','竟然......只憑兩個人就......'),   // ver -2141：進結尾插畫前士兵的驚訝
  /* 插圖由下往上平移，**跑完才出士兵的對話框**（平移 2.6 秒，style.css 的 storyPanUp）。 */
  { speaker:'NARRATION', text:'', cg:'044_cecilietorsten', cgNoTime:true, cgPan:'up', hide:'*', auto:3000 },
  ims(null,'那就是……聖約騎士團！', { portrait:{ show:false } }),
  { speaker:'NARRATION', text:'', cgTone:'sepia', auto:2200 },   // 插圖轉泛黃，再三秒淡入黑幕（ver -2156）
  { speaker:'NARRATION', text:'', auto:3200, fadeOut:3000, bgm:null, label:'frag02_last_end', hide:'*' },   // bgm:null：插圖收掉、曲子跟著淡出（ver -2145）   // 三秒轉幕（打輸也跳到這裡）
  Object.assign({ speaker:'NARRATION', text:'', cg:null, auto:100 }, FRAG02_WAKE),   // 黑透了才推到隔天（推時鐘會換背景，不能在淡出途中）
];
const atStage = (n, L) => (L||[]).map((l,i)=> i===0 ? Object.assign({}, l, { stage:n }) : l);

const UC_CROWN_SIDES = { RENNA:'L', NOUVELLE:'L', SORANA:'R', ANYA:'R' };   // 同 scene uc_altar
export const TOWNS = {
  capital: {
    /* ⚠⚠ **帝都預設就是安全區**（ver -634，Ray：「帝都其餘時間都插著 safehouse flag」）：
       進城時插上 `safehouse_capital`，城裡不會有遭遇戰。
       ⚠ 賞金獵人與打靶那兩場是**特殊戰**（玩家自己走過去挑的），
         那幾段 act 寫 `pullSafehouse:true`：開演前拔旗、演完插回去。 */
    safehouse: true,
    /* ══ 教廷衛士戰（ver -2043，Ray 交辦；劇情還沒推到，先由管理人章節進）══════════════
       插 `cap_raid` ＝帝都進入城鎮戰：只有「走」與「打」，末端只留旅店（起點）與船塢（之後的 Boss）。
       動線：旅店 → 上街區 → 攝政王廣場（打完結算）→ 舊街區（另一局）。中心區走得到但沒東西。
       ⚠ 安全區旗：城鎮戰期間進城**不插**（modules/town.js 的 `siegeArmed`）；開啟這一段的事件
         要負責把已經插著的 `safehouse_capital` 拔掉（鐵律 9：誰開戰誰拔）。
       ⚠ `until` ＝ `cr_dock`（碼頭愛里歐那一段演完）—— ver -2206 由 `cap_clear_oldtown` 改（Ray：「愛里歐戰為什麼會以
         沒有伙伴的狀態進入戰鬥？」）：舊街區清完城鎮戰就收了，走到船塢時 `dateParty` 當成平時自由活動
         「沒約人＝無夥伴」，愛里歐戰就沒有搭檔。 */
    siege: { from:'cap_raid', until:'cr_dock', keep:['inn','dock'], bgm:'crisis', stepSe:'se_steps', stepSeUntil:'cr_dock',   // stepSe：追擊戰走一步播跑步聲，到碼頭戰演完為止（ver -2118）
             route:['inn','uptown','square','oldtown','dock'] },   // 追擊期間只有這一條路：不能回頭、不能進中心區、不能出航（ver -2129）
    /* ⚠ 四場段落都寫 `fromStage:0`：帝都有章節窗（storyStages:[0,1]），窗外的段落一律不演 ——
       這一段的開關是 `cap_raid` 本身，不看章節（明寫的例外，見 modules/town.js 的 storyOff）。 */
    name: '帝都',
    noChatter: true,   // ver -2891（Ray：「帝都的路人閒聊都拿掉」）：整座城不出路人單句（modules/town.js 的 chatter）
    storyStages:[0,1],   // ver -1739 章節窗：窗外這座城的劇情一律不觸發（modules/town.js 的 storyWindow）
    /* ══ Stage 18 的曲子（ver -2126，Ray：「stage 18 開場音樂改成 Peritune_Nocturnal_Bloom_loop，到主角空白、索『！！』時
       改成 Rituale Machina，直到愛里歐戰」）══ 由上往下取第一個成立的（modules/town.js 的 bgmWhenRow）：
       · Rituale：索菈娜「！！」那一拍插 `cr_rituale` 起，到愛里歐「得請你們倒在這裡了」那一拍插 `cr_mage_fight` 為止；
         `lock` ＝中間三場衛士戰也不換曲（battleBgmOf 看到鎖就不動），解鎖之後愛里歐戰照卡上放 RetroRoman Battle2。
       · Nocturnal Bloom：返回帝都演完（`cr_return`）起 —— 走回旅店那一刻就是它（不會先閃一下帝都的曲子）。 */
    bgmWhen: [
      { need:'cr_rituale', until:'cr_mage_fight', bgm:'rituale', lock:true },
      { need:'cr_return',  until:'cr_rituale',    bgm:'nocturnal' },
    ],
    entry: 'square',
    /* 大城市不上迷霧（ver -913，Ray：「大城市 mist 都是 0」）——
       ⚠ **要明寫**：-913 起沒寫就是有霧（走過才亮、字格印「？？？」）。 */
    mist: 0,
    /* ══ 槍棺地圖（ver -916）══ 美術照 `resources/map/_layout_capital.png` 畫的
       （那張佈局圖是 `tools/map_layout.py` 從**這一份資料**讀出來的，所以圖與遊戲
       不會走鐘）。`spots`＝各節點的墨點在圖上的比例座標。
       ⚠⚠ **座標是量出來的**：唯一來源是美術跑 `tools/citycheck.py` 產出的
         `resources/map/_spots_capital.json`，這裡照抄 —— 不要用眼睛在圖上估。
       ⚠⚠ 抄完**驗過方向**：每一條出口的方向必須等於兩顆墨點的相對位置
         （`left` 的鄰居真的在左邊…），12 格全部過 —— 不然小地圖會與畫面上的箭頭矛盾。
       ⚠ 這座城 `mist:0`（大城市全開，見上面那一列）：每一格一開圖就看得到，
         沒有迷霧幫忙遮，所以墨點對齊要比荒野那幾張嚴。 */
    map: {
      img: 'resources/map/map_capital.webp?v=9b04a6c4',
      spots: {
        square:[0.500, 0.572], midtown:[0.500, 0.163], church:[0.667, 0.163],
        cityhall:[0.330, 0.163], oldtown:[0.251, 0.560], gunstore:[0.118, 0.562],
        dock:[0.251, 0.354], guild:[0.250, 0.819], tavern:[0.889, 0.560],
        grocery:[0.748, 0.818], uptown:[0.746, 0.560], inn:[0.748, 0.353],
      },
    },
    /* 這座城的 BGM（ver -375）。⚠ 有它才能在**插入戰打完回來**時把曲子接回去 ——
       戰鬥有自己的曲子，回城鎮時沒人接的話會一路放著戰鬥曲。 */
    bgm: 'capital',
    /* ══ 傍晚：**強制**回旅店（ver -427，Ray 重寫）══════════════════════════
       兩條觸發，各有各的台詞（Ray 交稿）：
         · 走完所有地點、**還沒到 18:00** → 諾：「時間差不多了，回旅店吧。」
         · **沒走完**、時間過了 18:00     → 諾：「天色不早了，我們先回廣場旅店吧？」
       講完**強制移轉到旅店**（`goto`），時鐘推到 18:00（`hour`）。
       ⚠⚠ 這一版與 ver -392 那一版的差別是「強制」：以前只是一句提醒，玩家可以不理，
         於是「回旅店」變成一句沒有後果的話。現在它是**流程的一站**。
       ⚠ 「回**廣場**旅店」那三個字 ver -393 曾被拿掉（旅店掛在上街區，會把玩家指錯
         方向）—— ver -427 Ray 又寫回來了，而這一版是**強制移轉**，玩家不必自己走，
         所以指不指錯已經不成立。照他的稿。
       ⚠ 兩條同時成立時（走完了而且過了 18:00）走**時間**那一句：那時「天色不早了」
         才是玩家看得到的事實。
       ⚠ **優先所有事件**：它會取代那一次抵達原本要演的進場對白 —— 那一段的旗標不會記，
         下次再進來還是會演（同「打烊不播」的作法）。
       ⚠ 只演一次（旗標 `town_evening_nudge`）。**在旅店裡不演** —— 那時走的是
         旅店自己的分支二（諾：「今天有點累了，我先去休息囉。」），旗標由那一支記
         （Ray 的規則四／五：「若3發生而主角已在旅店，走5」）。
       ⚠ `allSeen` 不算旅店自己（那是目的地）。 */
    evening: {
      hour: 18,
      flag: 'town_evening_nudge',
      goto: 'inn',
      bySeen: [ nou(null,'時間差不多了，回旅店吧。') ],
      byTime: [ nou(null,'天色不早了，我們先回廣場旅店吧？') ],
    },
    /* ══ 一次性的操作提示（ver -429）══════════════════════════════════════
       `need` 的旗標到齊了 → 下一次「走到某個地點、對白演完」時彈一次雪鐵龍箭，
       彈過就記 `flag` 不再出現。判定在 `modules/town.js` 的 `tipDue()`。
       ⚠⚠ 整備教學**移到取得「龍息」之後**（Ray 指定；原本掛在出航前那一幕）——
         那時玩家手上才真的多了一把可以換的槍，教他去換副武器才有意義。
       ⚠ `got_Shotgun_Dragon` 是**發獎品時記的**（`modules/inspector.js` 的 `scriptSettle`，
         旗標名由武器 id 推出來，不寫死是哪一把，鐵律 1）。
       ⚠ 為什麼不做成腳本裡的 `hint` 那一拍：獎品是**有條件**的（30 秒內、而且還沒有），
         而腳本沒有條件式的拍 —— 掛在旗標上才不會「沒拿到也教你去換」。 */
    tips: [
      { need:'got_Shotgun_Dragon', flag:'tip_gear',
        at:'pend', text:'點槍棺左上的吊墜　→　整備（選搭檔、換副武器）' },
      /* 聖遺物販售（ver -2964）：拿到第一枚公會硬幣之後，在公會裡教一次。`withMenu` ＝指的是店門那一排鈕，入口要先擺出來。 */
      { need:'relic_shop_open', flag:'tip_relic', withMenu:true, node:'guild',
        at:'townRelicBtn', text:'點「聖遺物」　→　用公會硬幣開封印盒' },
    ],
    /* ══ Stage 0 的結尾（ver -427，Ray 定案）══════════════════════════════
       「不論用任何方式到達／經過早上七點就進入 stage1，始於船塢。」
       ＝ 睡覺、獨自坐坐、在城裡亂逛通宵，三條路都算 —— 判定收在
       `modules/town.js` 的 `clockGate()` 那**一支**（鐵律 8）。
       ⚠ `hour:7` 指的是**開局之後的第一個 7 點**（開局是 6/13 11:00 → 6/14 07:00），
         由 `clock.firstHourAt` 換算成絕對分鐘數 —— 不是「每天早上七點」。
       ⚠ `stage:1` ＝ 同時把 `progress` 的章節推到 1（測試期間的預設是 3）。
       ⚠ 掛在**這座城**上：stage 0 整段都發生在帝都。日後別的城要有自己的閘門
         就在那座城上寫一個。 */
    /* ⚠ `lines`（ver -438，Ray：「讓蕾娜在旅店先講一句『好囉，該出發囉』
         再淡入淡出轉到下一幕」）：閘門成立時**先演這一段**，演完才強制移轉。
       ⚠ 睡醒那一刻黑幕還蓋著（旅店的睡覺演出留下來的）—— `clockGate()` 會先把
         畫面亮回來再放她上場，所以這裡不必寫任何演出指示。
       ⚠ 台詞一字照 Ray 的稿。 */
    /* ver -1898（Ray：「stage1 切點改成夢結束後開始」）：S1 改由**這一道閘門**設 ——
       夢的收尾推到隔天 07:00，正好觸發它；沒睡、坐到天亮也走同一道門。
       （-562 的「進帝都＝S1」已拿掉，見 modules/town.js 的 open 收尾。） */
    stage1: { hour: 7, flag: 'stage1_open', goto: 'dock', stage: 1,
              lines: [ ren(null,'好囉，該出發囉'),
                       { speaker:'NOUVELLE', text:'哇，你沒有睡好嗎？黑眼圈好重。', portrait:{ char:'NOUVELLE', expr:'surprise', show:true } },
                       { speaker:'RENNA', text:'是做了什麼惡夢嗎？', portrait:{ char:'RENNA', expr:'armcross', show:true } } ] },
    /* ══ 餐飲街的四家店（ver -578，Ray 交件）══════════════════════════════
       誰在店裡就開哪一家（判定見 DINE）。⚠ 檔名是 Ray 給的**完整基底名**，
       不是「餐酒館＋後綴」—— 這正是 -575 那版拼錯的地方。
       ⚠ 三張新圖**沒有時段差分**（Ray：「營業時間不跨黃昏，天色一律偏亮」），
         所以 `noTime:true`；**酒吧沿用既有的餐酒館原圖**（Ray 指定不另畫），
         而那一張本來就有 Day/Dusk/night —— 所以它**不加** `noTime`。
         （`noTime` 是逐張的，不是整組的：混在一起寫的話酒吧會去找不存在的
          `Capital_Bistro.webp`，整格沒有背景。）
       ⚠ 路人語照 §6.5.4：沒有立繪、名字欄是「路人」、點一下出一句再點一下收、
         不用「」包起來。酒吧沿用節點自己那一組市井線（`tavern.chatter`）——
         這裡不寫，`chatterOf()` 查不到就回去問節點。
       ⚠ 稿在 `resources/background/_dining_chatter.md`（美術端交件）。 */
    dining:{ node:'tavern', scenes:{
      cafe:{ bg:'capital_cafe', noTime:true, chatter:[
        '今天的報紙寫著北方泊地的補給線又斷了。',
        '這裡的豆子是南境來的，戰前一磅只要三分之一的價。',
        '聽說教廷又在招募了，這次連文書職都要。',
        '那位先生每天早上都坐同一個位子，從來不說話。',
        '加了牛奶就喝不出苦味了——現在的牛奶也不好買呢。',
        '永夜之後，能安靜坐著喝一杯就算奢侈了。',
      ]},
      restaurant:{ bg:'capital_restaurant', noTime:true, chatter:[
        '今日的湯是甜菜根，配給的關係，這禮拜第三次了。',
        '從前這裡的午市要排到街角，現在隨時都有位子。',
        '廚房那邊在吵什麼？大概又是肉送不到吧。',
        '那桌是市政廳的人，每次都點最貴的那道。',
        '孩子第一次進餐廳，別把叉子拿反了。',
        '吃完飯還是早點回家吧，天黑得越來越早了。',
      ]},
      dessert:{ bg:'capital_sweets', noTime:true, chatter:[
        '糖現在比銀還貴，這一份要價半天工錢呢。',
        '櫥窗裡那個栗子塔，我看了三天了。',
        '老闆娘說戰前的配方要用兩倍的奶油。',
        '小心別把糖霜沾到袖子上——洗不掉的。',
        '甜的東西吃了心情會好，母親以前是這麼說的。',
        '排隊的人比麵包店還多，真的有那麼好吃嗎。',
      ]},
      /* 酒吧＝原本的餐酒館（Ray 指定不另畫）。⚠ 不寫 `noTime`：這一張有時段差分。 */
      bar:{ bg:'capital_bistro' },
    }},
    /* ══ 同行的諾薇兒把殘留事件走完（ver -567，Ray 交稿）══════════════════
       「殘留的帝都諾薇兒劇情結束，諾薇兒會在下一次移動時提出他累了想要回去
         旅店休息，然後回到房間，敲門的時候沒有回應，大概睡著了」
       她最後一段演完的**下一次抵達**演這一段，演完她自己回房（門燈亮回來），
       這一趟探索裡敲門只會得到 `innStage1.nouAsleep` 那句旁白。
       ⚠ 台詞是佔位稿（Ray 給了流程、沒給句子）—— 要換直接改。
       ⚠ 城級不是節點級：她是在**任何**下一格提出的。 */
    nouTired:[ nou('sad','{N}，我今天有點累了……先回旅店休息囉。') ],
    nodes: {

      /* ══ 攝政王廣場 ══ 上＝中心區、左＝舊街區、右＝上街區（Ray 指定的三個方向） */
      square: {
        bg:'capital_square', name:'帝都　攝政王廣場',
        exits:{ up:'midtown', left:'oldtown', right:'uptown' },
        acts:[ { flag:'cap_clear_square', need:'cap_raid', fromStage:0, storyBattle:true, sides:CR_RAID_SIDES, lines:[ { battle:'cap_guard_square' },   // 第三場（指揮官，打完結算；ver -2043）
                 /* 攝政王廣場戰後（ver -2114，Ray 的稿）：邊跑邊講 —— `se_steps` 當 amb 從這裡開始、最後一句淡出。
                    差分：安雅沒有 `run` → `runworry`；索 `runserious` 是美術 -2114 交的正面奔跑。 */
                 sor('guardtalk','可惡！這些傢伙怎麼回事？太難纏了吧！'),
                 ren('lookup','這些只是騎士團的下級士兵而已！'),
                 any('runworry','！！', { amb:'se_steps' }),
                 nou('runserious','萬一、出動團長追擊的話……！'),
                 ren('run','不會的！'),
                 ren('run','團長級的戰力都在帝國的監視下！就是因為這樣才會由我們帶安雅小姐去開啟遺蹟！'),
                 sor('runserious','什麼啦越聽越糊塗！'),
                 nou('run','就是聖王廳不想讓帝國知道安雅跟著我們嗚——！'),
                 Object.assign(nou('runcry',''), { flip:true }),
                 ren('run','別說了！會咬到舌頭的！', { ambStop:1 }) ] },
               /* 返回帝都（ver -2102）：廢城主祭壇之後第一次回到廣場就演（見 CAP_RETURN 的說明）；演完走回旅店。 */
               /* ver -2197：前半演完插 `cr_chase`；
                  ver -2199 起演完直接 `goto` 帝都外郊城外（廣場不連城外），後半在外郊的廢風車那一格（`cr_return`）。 */
               { flag:'cr_chase', need:'dm_altar_done', until:'cr_return', fromStage:17, sides:CR_SIDES, goto:'@capital_outer:gate', lines:CAP_RETURN } ],
        once:true,
        lines:[ nou('surprise','帝都的攝政王廣場，好壯觀。'),
                nou('surprise','每次看都覺得很震撼呢。') ],
        /* ══ 出航（ver -387，Ray：「預設的城鎮入口下方為『出航』。在到達取得船支的
             劇情前，點擊出航諾薇兒會要求要等蕾娜，船還沒好」）══
           ⚠ 掛在**城鎮入口**這個節點上（`entry`），不是每個節點都有 —— 城裡走到一半
             隨處都能起飛的話，城鎮探索就沒有「要走回去」這件事了。
           ⚠ `flag` 還沒立起來之前一律攔下來。立旗標的是**主線**（拿到船的那一幕），
             這裡只讀（progress.js 的資料流：主線寫、其餘讀）。 */
        sail:{
          flag:'got_ship',
          blocked:[
            nou('surprise','現在就要出航嗎？'),
            nou('awkward','可是……蕾娜小姐還沒回來呢。'),
            { speaker:'PLAYER', blank:true },
            nou(null,'船也還沒整備好啦。再等等，好不好？'),
          ],
        },
      },

      /* ══ 一、中心區 ══ 左＝行政廳、右＝教堂、下＝廣場 */
      midtown: {
        bg:'capital_midtown', name:'帝都　中心區',
        exits:{ left:'cityhall', right:'church', down:'square' },
      },

      /* (1) 教堂 */
      church: {
        bg:'capital_church', name:'帝都　大教堂',
        exits:{ back:'midtown' },
        hours:[8,19], closed:'大門闔上了。晚禱之後不再受理訪客。',   // ver -864，Ray 確認教堂打烊
        once:true,
        lines:[
          /* ver -1739 Ray 改稿（stage0）：三拍，表情照稿。 */
          nou('surprise','雖說不及聖王廳，不過帝都的大教堂真是氣派呢。'),
          nou('sadsmile','上一次來，還是跟賽西莉學姐一起……'),
          nou('surprise','啊！對不起……'),
          { bubbleFx:'note', speaker:'PLAYER', blank:true },
          { speaker:'NOUVELLE', text:'......', portrait:{ char:'NOUVELLE', expr:'sad', show:true } },
          { speaker:'NOUVELLE', text:'騙人。', portrait:{ char:'NOUVELLE', expr:'sadnoeye', show:true } },

        ],
        /* 路人單句：**教廷**線（ver -387）。 */
        chatter:[
          '永夜以來，聖約騎士團變得比帝國軍還可靠呢。',
          '軍隊好像拿那些「禍魘」一點辦法都沒有。果然，還是要靠神的力量啊！',
          '『永夜』之後來告解的人多了一倍，長椅都不夠坐。',
          '將聖約騎士團投入戰鬥，換作兩年前根本無法想像。',
          '比起先皇，達米西安陛下與教廷的關係更緊密了。',
          '要不是有騎士團，就連這帝都也會「禍魘」橫行吧？',
          '聽說東邊有個小村子整個被「禍魘」吞噬了。啊，神啊！',
          '這「永夜」究竟要持續到什麼時候......該死的夜之魔女！',
        ],
      },

      /* (2) 行政廳 */
      cityhall: {
        bg:'capital_cityhall', name:'帝都　行政廳',
        exits:{ back:'midtown' },
        hours:[8,17], closed:'窗口都熄了燈。行政廳五點就下班了。',   // ver -864，Ray：「行政類都5點關門」
        /* ⚠ 蕾娜與諾薇兒**都是左側**（固定站位），這一段兩人同台 → 蕾娜暫時站右
           （§6.5：兩個角色要分左右；與 `capital_square` 那一幕同樣的整幕覆寫）。 */
        sides:{ RENNA:'R' },
        once:true,
        lines:[
          ren('surprise','你們兩個怎麼跑這裡來了？'),
          nou('awkward','四處逛逛一不自覺就……'),
          ren('smile','這地方挺無聊的，你們先去旅店安頓好吧？'),
          nou(null,'有沒有什麼我可以幫忙的？'),
          ren('stare','有。你的同伴已經走掉了，幫我看好他。', { se:'se_walk' }),
          nou('run','啊——！', { se:'se_steps' }),
        ],
        /* 路人單句：**政治**線（ver -387）。 */
        chatter:[
          '雖然蒼月戰爭結束了，可是帝國海軍又擴編了。',
          '「永夜」之後各國把大部份的軍力都用來確保航線，沒空打仗了吧。',
          '又是「禍魘」嗎？不知道這個帝都守不守得住......',
          '文件下個月再來吧，蓋章的那位休假。',
          '教廷插手軍務——換前任皇帝根本不可能。',
          '小聲點。帝都裡連路燈都有長耳朵。',
          '稅跟物價都越來越高了......這個國家到底怎麼了？',
        ],
      },

      /* ══ 二、舊街區 ══（ver -375；-376 由 Ray 定案出口與背景）
         左＝槍店、右＝賞金獵人公會、上＝船塢、下＝廣場。
         ⚠ 背景是 `Capital_Downtown`（Ray 指定）。`Capital_Uptown` 還給上街區 ——
           -371 那次是把兩張圖對調過，現在對回來了。 */
      oldtown: {
        bg:'capital_downtown', name:'帝都　舊街區',
        /* ver -788：左進（square 左→oldtown）→右出（右回 square）。原本 down→square
           違反「左進右出」，把 square 挪到 right、被佔的 guild 移到空出的 down。 */
        exits:{ left:'gunstore', right:'square', up:'dock', down:'guild' },
        acts:[ { flag:'cap_clear_oldtown', need:'cap_raid', fromStage:0, storyBattle:true, lines:[ { battle:'cap_guard_oldtown' } ] } ],   // 第四場（另一局；ver -2043）
        lines:[
          nou('cringe','這地方……好像很複雜。'),
          nou('surprise','啊，是要去保養武器嗎？'),
          { speaker:'PLAYER', blank:true },
          nou('bigsmile','沒關係，有你在啊。一起逛逛吧。'),
        ],
      },

      /* ══ 1. 武器店 ══（ver -377）
         ⚠ **還沒有背景**（Ray 還沒給 `Capital_Gunstore`）——`script_lint.py` 會報缺圖，
           那正是我們要的提醒，不要為了讓 lint 全綠而把節點的背景改掉。
         ⚠ 這一段中間插的是**可戰敗**的打靶（`config.battles.range_trainee`）：
           輸了跳到 `range_lose` 那一拍，贏了往下演再 `goto` 合流點。
           分歧的機制見 `modules/story.js` 的 `resumeFrom` 與 `label`/`goto`。 */
      gunstore: {
        /* 背景 `Capital_Firearm_Day`（Ray 於 ver -377 交件）。⚠ 基底名不含時段尾巴，
           其餘時段的差分還沒有 —— 會退回 `_Day`（`bgFor` 會在 console 記一筆）。 */
        bg:'capital_firearm', name:'帝都　武器店', kind:'gunstore',
        exits:{ back:'oldtown' },
        shop:'gunstore', keeperWho:'GUNSMITH',
        /* ══⚠⚠ **店舖是 08:00–17:00**（ver -1432 接上 Ray 於 -1378 的交辦：「餐廳
           公會 槍店 雜貨店這些**早上 8 點開下午 5 點關**，所以只有 day 不用四差分」）══
           ⚠ 上界不含（判定只有 `isOpenNow()` 一支，§6.5.4）。**四座城的槍店／公會／
             雜貨舖共 10 格一起改** —— 只改一座就會變成「同一種店在不同的城關門時間不同」。
           ⛔ 不在這一條裡的：酒吧 `[8,24]`（`lateNight`）／旅店（全天）／教堂 `[8,19]`／
              行政廳・市鎮中心 `[8,17]`（本來就對）／工坊 `[8,19]`。
           ⚠ 連帶：那幾格的 `_Dawn`／`_Dusk`／`_Night` 差分照新規格該回收（美術的活，
             見 `resources/_HANDOFF_ART_20260916.md` 第十節第 3 點）—— 回收之前候選鏈
             自己會退回 `_Day`，不會變空背景。
           ⚠⚠ **`noTime:true` 現在還補不了**：那一條的語意是「只試不帶時段的那一張」
             （`bandNames`），而這 10 格的檔名全部帶尾綴（`Capital_Firearm_Day.webp`…），
             補下去就是**整格空背景**。要等美術把 `_Day` 那張改名成不帶尾綴的基底名，
             程式端才補得上去。 */
        hours:[8,17], closed:'鐵門拉下來了。門邊的牌子寫著「八點開門」。',
        lines:[
          gun(null,'噢，客人，你腰上那把槍，我有否榮幸……'),
          /* 空畫面：主角把槍遞過去的那一拍（稿上寫「（空畫面）」）。 */
          { speaker:'PLAYER', text:'', auto:900, hide:['GUNSMITH'] },
          gun(null,'點五〇口徑七……不、八連發半自動，光後座力就能殺人吧！'),
          gun(null,'神父你是有大猩猩的腕力嗎？'),
          nou('gossip1','差不多吧。'),
          gun(null,'我還真沒見過有誰能自如使用這種口徑的手槍。'),
          gun(null,'能否讓我開開眼界？', { hide:['NOUVELLE'] }),
          /* ══ 試槍的邀請：**要／不要**（ver -396，Ray 指定）══
             ⚠ 兩個選項的字是**主角的回答**，所以用他的口吻寫（他不出聲，這是他點的頭）。 */
          { choice:[ { text:'答應', goto:'range_yes' },
                     { text:'拒絕',     goto:'range_no' } ] },
          /* —— 答應 ——
             ⚠ 這一場是**計時挑戰**（固定立靶，不攻擊、點錯加 3 秒）——「戰敗」不存在，
               但**超過 50 秒算沒過關**（`config.battles.range_trainee` 的 `parSec`），
               走的就是下面 `range_lose` 這一支（與打輸共用同一條分歧路）。 */
          Object.assign(gun(null,'好！那邊那個靶，儘管打。'), { label:'range_yes' }),
          /* ⚠⚠ 「三十秒」是 `config.battles.range_trainee.timeAttack.prizeSec`
             （ver -421，Ray：「讓槍店老闆在台詞中提出目前最佳紀錄是 30 秒，
             能突破的話可以得到獎品」）。**改那個數字要改這一句**（兩邊註解互指）——
             獎品也是卡上的 `prize`（現在是短板霰彈槍「龍息」）。 */
          gun(null,'先說好，聯盟這一區的最佳紀錄是三十秒。'),
          gun(null,'破得了的話，牆上那支短板霰彈槍「龍息」就是你的。'),
          { battle:'range_trainee', onLose:'range_lose' },
          /* —— 過關（50 秒內）—— */
          gun(null,'了不起，我們槍匠聯盟都會為您這種身手不凡的客人提供特別客製服務。'),
          { goto:'range_merge' },
          /* —— 婉拒（Ray 交稿）—— */
          Object.assign(gun(null,'是嗎？真可惜。'), { label:'range_no' }),
          { goto:'range_merge' },
          /* —— 沒過關（超過 50 秒）—— */
          Object.assign(gun(null,'果然調校不太行呢。'), { label:'range_lose' }),
          gun(null,'不過，我們槍匠聯盟都會為您這種身手不凡的客人提供特別客製服務。'),
          /* —— 合流 —— */
          Object.assign(gun(null,'一般人我們可不接這種單。'), { label:'range_merge' }),
          gun(null,'那麼，就由我來看看這一對美人是否還能更上一層樓。'),
          /* （修理音）Ray 指定用 `se_ginclick`（ver -378，原本先借的是 `se_metalclip`）。 */
          { speaker:'GUNSMITH', text:'', auto:1200, se:'se_ginclick',
            portrait:{ char:'GUNSMITH', show:true } },
          gun(null,'保養很細心，調校還不到位。如果是要獵殺『禍魘』的話，還需要若干改造才能更順手下來吧。'),
          gun(null,'素材到手之後就送來給我吧，馬上能幫你打出趁手的武器。'),
        ],
        /* 店主對話鈕：**隨機一句**（Ray：「隨機出武器改裝、戰鬥相關知識」）。
           ⚠ 與雜貨舖的 `keeper`（一整段對白）不同，所以欄位分開叫 `keeperRandom`。
           ⚠⚠ 這幾句是**我寫的**，Ray 還沒過目 —— 要換掉直接改這裡。
             內容刻意都是「玩得到的知識」：黃圈橘圈、暴擊怎麼擲、改裝的限制。 */
        /* ══ 再挑戰（ver -398（-893 前用詞），Ray：「槍店的選單要增加一個射擊挑戰的選項」）══
           櫃台 →「射擊挑戰」→ 走的是**同一場** `range_trainee`（同一份最佳紀錄）。
           ⚠⚠ 這三句是**我寫的**（Ray 只說要加那個選項）—— 要換掉直接改這裡。
           ⚠ 超過標準時間走 `retry_lose`，與劇情那一次共用同一條分歧路。 */
        challengeLines:[
          gun(null,'又想活動筋骨了？靶就在那兒。', { portrait:{ char:'GUNSMITH', show:true } }),
          /* ⚠ 同上：三十秒＝`prizeSec`，獎品＝`prize`。獎品只給一次（已持有就不再發，
             見 `modules/inspector.js` 的 `scriptSettle`），所以這一句寫成「還在檯面上」。 */
          gun(null,'三十秒。破得了，「龍息」歸你。', { skipIf:'got_Shotgun_Dragon' }),   // ver -2258：拿過就不再提獎品（Ray：重複挑戰不要有升階提示）
          { battle:'range_trainee', onLose:'retry_lose' },
          gun(null,'漂亮。這才是我想看的手。'),
          { goto:'retry_end' },
          Object.assign(gun(null,'手生了啊。多來幾趟吧。'), { label:'retry_lose' }),
          Object.assign(gun(null,'隨時歡迎。'), { label:'retry_end' }),
        ],
        keeperRandom:[
          '黃圈是硬扛、橘圈保命、紅圈才是真本事。分得清楚，命就長。',
          '霰彈容錯率高，防禦同時也能造成傷害，穩妥的選擇。',
          '栓動步槍沒有沒有容錯。要嘛全中，要嘛全挨，自己掂量。',
          '重機槍一梭子彈下去，打中痛點的機會也多了呢。',
          '『禍魘』可不比人類。本事不夠就躲遠一點吧。',
          '有不錯的素材就來問問，說不定還能將武器改裝一番。。',
          '素材決定上限。好鋼配好膛線，差一階就是差一階。',
          '每把槍都有自己的個性，選自己喜歡的吧。',
        ],
      },

      /* ══ 2. 船塢 ══（ver -379，背景 `Capital_Dock_Day` 由 Ray 交件）
         ⚠ 「明天要搭的船」是**下一段主線的伏筆** —— 這一段只有氣氛，沒有機能。 */
      dock: {
        bg:'capital_dock', name:'帝都　船塢',
        exits:{ back:'oldtown' },
        /* ⚠ 進場對白綁著**第一天**（「不知道**明天**要搭的船長什麼樣」）——
           夜一過就作廢（ver -460，Ray：「碼頭也是」）。第二天的出航戲在下面的
           `acts`，有自己的條件與旗標，不受這一條管。 */
        expire:'stage1_open',
        lines:[
          nou('happy','哇，好多船。'),
          nou('happy','不知道明天要搭的船長什麼樣子。'),
          /* 空畫面：遠處水手的吆喝。⚠ 沒有立繪、沒有框，只有聲音（§8.6 的空畫面拍）。 */
          { speaker:'PLAYER', text:'', auto:900, se:'se_sailorshout', hide:['NOUVELLE'] },
          /* 無台詞的立繪拍：她被那一聲嚇到，停一秒（§6.5，從立繪站定才起算）。 */
          { speaker:'NOUVELLE', text:'', auto:1000,
            portrait:{ char:'NOUVELLE', expr:'shock2', show:true } },
          nou('cringe','明天船上如果有很多人的話，我會緊張……'),
          { speaker:'PLAYER', blank:true },
          /* 稿上這一拍寫的是 `Nouvelle_SI_front`＝**基本立繪**（沒有表情差分）。 */
          nou(null,'嗯，謝謝。我安心多了。'),
        ],
        /* ══ 第二日：出航（ver -424（-893 前用詞），Ray 交稿；-427 換觸發條件）══════════════
           ⚠ `acts` 是**主線段落**（見 modules/town.js 的 `actDue`）：優先於傍晚提醒
             與進場對白，各自帶旗標與條件。
           ⚠⚠ 條件是 **`need:'stage1_open'`** 不是 `day:2`（ver -427，Ray 定案）：
             stage 0 的結尾是「到達／經過隔天早上七點」，而那一刻玩家會被**強制移到
             這裡**（見 `TOWNS.capital.stage1`）—— 觸發它的是那個閘門，不是日期。
             （`day:2` 那一版還有一個 bug：`dayNo` 算的是「開局起算的 24 小時塊」，
              開局 11:00 → 第 2 天要到隔天 11:00 才成立，早上七點整段不出來。）
           ⚠ 兩段是刻意的：第一段演完整場戲，最後問一次「準備出航」；玩家說「再等等」
             的話旗標照樣記下（那一場戲看過了），下次再來只演**第二段**那一句問答 ——
             不然玩家每次回船塢都要重看一次全部台詞。 */
        acts:[
          /* 碼頭戰・愛里歐（ver -2117，見 CR_DOCK）：教廷衛士戰打到船塢就演，演完出航。 */
          { flag:'cr_dock', need:'cr_inn_raid', fromStage:17, storyBattle:true, sailOut:true, sides:CR_DOCK_SIDES, lines:CR_DOCK },
          { flag:'dock_day2', need:'stage1_open', sides:{ RENNA:'R' },
            lines:[
              ren('watch','28號碼頭的白帆三桅船……有了。'),
              /* ══⚠⚠ 船是**背景**不是插圖（ver -439，Ray：「006_Ship 沒有載入成功，
                 是 stage1 開頭碼頭蕾娜說『找到了』之後**做為背景**繼續對話」）══
                 為什麼原本看不到：`#storyCg`（插圖層）是 **z-2**，壓在 `#storyCast`
                 （立繪，z-1）**之上** —— 它是「整片蓋上來的一張圖」，本來就不該讓
                 對話在它上面繼續演。改走 `bg` 之後圖進 `#storyBg`（z-0），
                 蕾娜與諾薇兒站在船前面把後面幾句講完，正是稿上要的。
                 ⚠ 路徑不必改：`imgSrc()` 認 `NNN_` 開頭 → 自動去 `resources/illustration/`
                   （§ 那一支的說明：「插圖也可以當背景用」）。
                 ⚠ 順帶把時段差分那一輪 404 也省掉了 —— `bg` 走的是單一路徑，
                   不像 `cg` 要先試 `_Day`/`_day`/`.png` 四五個候選才輪到真的那一張。
                 ⚠ 無台詞的拍要 `auto`（沒有框就沒有 ▼，§6.5）。 */
              { speaker:'RENNA', text:'', auto:1400, bg:'006_ship', se:'se_flight_seagull' },
              nou('happy','哇，是木造船！好大喔！'),
              ren(null,'瓦爾士戰爭留下來的輕砲艦，這還算小的呢。'),
              ren('watch','雖然是舊式船體，姑且還是裝載了甲板滑膛砲跟速射砲。'),
              ren('watch','航行途中碰到狀況，也不致於無法應對。'),
              nou('shock','可是…..這麼大的船要多少人才開得動啊？'),
              ren('watch','機械套索的，有個舵手就能動，至於帆手……這個季節沒有驟風，應該無所謂。'),
              ren('bow','操舵就交給你囉。'),
              ren(null,'那麼，前往第一個目的地，北方泊地。'),
              /* ⚠⚠ **不再問「準備出航／再等一下」，講完就走**（ver -429，Ray 指定）。
                 整備的操作提示也**移到取得「龍息」之後**（見 `TOWNS.capital.tips`）——
                 那時玩家手上才真的多了一把可以換的槍，教他去換才有意義。
                 ⚠ `set_sail` ＝讀取頁的說明者換成蕾娜的那一刻（`config.loadingHost`）。
                 ⚠ `got_ship` ＝廣場那一格「往下走＝出航」從此打得開 —— 這是**回程的路**：
                   從飛行頁回來之後要能再出航一次，而船塢這一段只演一次。 */
              { goFlight:true, flags:['set_sail','got_ship'] },
            ] },
        ],
        /* 路人單句：**地理情報**線（ver -387）。⚠ 這一條要對得上飛行頁的世界 ——
           講的是航線、風、哪裡有東西，玩家出航之後真的用得上。 */
        chatter:[
          '往薇拉馮德的航線改走南邊了。繞是繞，保險。',
          '這季節北邊的雲層不能飛，掉下去連骨頭都找不到。',
          '法爾登的港封了，貨全積在這裡。',
          '銀月山脈那一段有東西出沒，過那裡就飛高一點。',
          '。',
          '三代艦滿天飛，帝都這種舊河港也不合時宜了。',
          '跑遠洋的都知道：夜裡別關航燈，關了就再也沒人找得到你。',
        ],
      },

      /* ══ 二之一、賞金獵人公會 ══（ver -375）
         ⚠ 這是第一個**帶劇情插入戰**的城鎮節點：對白中間一句 `{ battle:'guild_hunter' }`，
           打完接著往下演（續播由 `story.resumeFrom` 負責，見那支的說明）。
         ⚠ 背景基底寫 `Captal_Guild`（Ray 的檔名就少一個 i，**照檔名**不要自作主張改）。 */
      guild: {
        bg:'captal_guild', name:'帝都　賞金獵人公會', kind:'guild',
        exits:{ back:'oldtown' },
        /* 登記完才開得了懸賞榜（旗標由 `modules/town.js` 在這段對白播完時記）。 */
        board:'capital', boardFlag:'guild_registered',
        hours:[8,17], closed:'大門上了閂。委託要等明天早上八點。',
        /* 櫃台接待員（ver -404，站右邊）。⚠ 沒登記過整個店舖畫面都不出現
           （`boardFlag`，旗標由下面那一段對白演完才記）。 */
        keeperWho:'COUNTER',
        /* ══ 聖遺物販售（ver -2964，Ray 交稿）══ 入口鈕「聖遺物」：這支旗插了才有（旗由下面那一段的硬幣那一拍插，沒有人拔）。
           規則與獎池在 `config.relicBox`；開封之後的櫃台台詞在 `relicLines`（modules/town.js 的 relicReveal）。 */
        relicShop:'relic_shop_open',
        relicLines:{
          rare:[ cnt(null,'喔？看來運氣不錯。'), cnt(null,'這可是難得一見的貨色，好好收著吧。') ],
          /* ver -2994（Ray 11-25 交稿，取代 -2964 那三句）：每次開完櫃台先講這一句；第一次接著演下面 howto 那一整段。 */
          normal:[ cnt(null,'還行呢，至少派得上用場。') ],
          /* 只演一次（旗 `relic_howto`，演完才插）。ver -2994（Ray 11-25）：整段換成這一版（耳環的梗＋交付信號槍）。
             ⚠ 信號槍目前**只在台詞裡**，沒有入袋（道具要不要做、怎麼用，等 Ray 定）。 */
          howto:[
            cnt(null,'運氣好的時候也能開到很不錯的東西喔。'),
            { speaker:'PLAYER', blank:true },
            cnt(null,'怎麼用？掛在武器上就好了。'),
            cnt(null,'唉呀，你已經有了啊？'),
            cnt(null,'……是說，你這是女用耳環吧？'),
            nou('awkward','不是啦，那個是……'),
            cnt(null,'好風流的神父。'),
            { speaker:'COUNTER', text:'', auto:900, se:'se_ginclick' },
            cnt(null,'總之，這把信號槍帶著，勦滅盜賊後射出，公會就會派人去收屍了。'),
            cnt(null,'三發要照順序打出去喔，不然對不上你的執照號碼。'),
            nou('relief','不用自己押回來真是太好了……'),
          ],
        },
        lines:[
          nou('surprise','人好多喔。'),
          nou('cringe','『永夜』以後治安變差，好像是真的。'),
          /* 空畫面、無立繪：諾薇兒退場，讓獵人上。⚠ 撤人與新人上場同一拍
             （§6.5 的輪轉換卡）—— 所以 `hide` 掛在獵人第一句上。 */
          hun(null,'生面孔啊，小子。大口徑雙槍，你以為你是那個『槍之魔女』嗎？',
              { hide:['NOUVELLE'] }),
          /* 主角上膛。⚠ 空畫面無立繪 → 獵人也先退場，只剩背景與聲音。 */
          { speaker:'PLAYER', text:'', auto:900, se:'se_ginclick', hide:['HUNTER'] },
          /* 一發。⚠ 仍是空畫面 —— 玩家只聽到槍響，下一拍才看到對方的臉。 */
          { speaker:'PLAYER', text:'', auto:900, se:'se_weapon_pistol_03' },
          /* 無台詞的立繪拍：停一秒（§6.5，從立繪站定才起算）。 */
          { speaker:'HUNTER', text:'', auto:1000,
            portrait:{ char:'HUNTER', expr:'shock', show:true } },
          hun('attack','你、小、子！'),
          /* ══ 推槍棺，進入戰鬥 ══ 這一場不能聖徒化、不能用搭檔技（見 config.battles）。 */
          { battle:'guild_hunter' },
          hun('lost','服了！我服了！'),
          hun('lost','小哥你其實是有名的獵人吧？'),
          hun('lost','咦？聖約騎士團？'),
          nou('awkward','報名號做什麼啦！'),
          hun('lost','這年頭連教廷都要來搶生意了？你們倒是對那些『禍魘』想點辦法啊！'),
          cnt(null,'算了，你來登記一下。盜賊也好異象也好人手都不夠，騎士也無所謂吧？有實力就好。',
              { hide:['HUNTER'] }),
          nou('surprise','那怎麼行！'),
          { speaker:'PLAYER', blank:true },
          nou('shock','就算你這麼說……'),
          { speaker:'PLAYER', blank:true },
          nou('concern','……也是，情報源多多益善。'),
          cnt(null,'常來啊，委託常常會更新。手腳得快點，盜賊都快被槍之魔女殺完了。'),
          cnt(null,'各個城市的委託也會不同，加油吧，神父弟弟。'),
          /* ══ 公會硬幣（ver -2964，Ray 交稿）══ 想開溜的獵人被櫃台叫住，彈了一枚硬幣過來。 */
          { speaker:'HUNTER', text:'', portrait:{ char:'HUNTER', expr:'lost', show:true } },
          cnt(null,'慢著，決鬥輸了就想走嗎？'),
          hun('front','呿。'),
          /* 彈硬幣。ver -2965（Ray）：是**立繪差分**不是插圖 —— `hunter` 的 `flick`。
             ver -2995：Ray 用管理人工具把它併進「這樣就可以了吧？」這一句（原本是一拍無台詞），
             音效（Ray：「彈硬幣那拍要有音效」）、入袋、插旗一起搬到這一句。
             ⚠ 硬幣在這一拍入袋＋插旗 `relic_shop_open`（公會的「聖遺物」入口從此出現；沒有人拔）。 */
          hun('flick','這樣就可以了吧？', { se:'se_coins', give:{ guild_coin:1 }, flags:['relic_shop_open'] }),
          nou('surprise','這個是？', { hide:['HUNTER'] }),
          cnt(null,'公會專用的貨幣。可以拿來換遺蹟裡挖出來的聖遺物。'),
          cnt(null,'不過開出來是什麼，連公會也不知道。頂級的聖遺物都被聖王廳收走了，流到這裡的只剩一些次品，連著封印盒一起賣。'),
          cnt(null,'一般要兩枚才能換一個。看在你新登錄的份上，一枚就讓你開一個看看。'),
          nou('happy','聽起來好有趣！你試試看嘛！'),
        ],
      },

      /* 1. 酒館 ⚠ 還沒有背景素材，暫借西區街道那張（見 HANDOFF 的缺口清單）。 */
      tavern: {
        /* ⚠ 地名是**餐飲街**不是「餐酒館」（ver -580，Ray 指定）：這一格是一整條街，
           點進去落在哪一家由同行女伴／現在誰在那裡決定（見 dining）。節點 id 沿用
           `tavern`（旗標、腳本、`nextFavor` 都指著它，改 id 等於把那些全打斷）。 */
        bg:'capital_bistro', name:'帝都　餐飲街',
        exits:{ back:'uptown' },
        /* 開到午夜（Ray 指定）。⚠ `[8,24]` 的意思是 23:59 還開著、00:00 就關 —— 見
           modules/town.js 的 `isOpenNow`（上界是**不含**的）。 */
        /* lateNight（ver -863）：-860 Ray 明說的例外「除了酒吧跟夏爾村餐廳」——
           餐飲街晚上開的就是酒吧那一面，19:00 上限不罩，照自己的 hours 到午夜。 */
        hours:[8,24], lateNight:true, closed:'椅子都翻上桌了。今晚的最後一輪早就結束。',
        once:true,
        /* ⚠ 那頓飯是上街區「肚子餓」的下文，同樣綁著第一天（ver -460，同上）。 */
        expire:'stage1_open',
        lines:[
          nou('pray','感謝神，賜與我們平安與食糧。願主降福於世——'),
          nou('surprise','你怎麼已經開始吃了？禱詞還沒——'),
          { bubbleFx:'vein', speaker:'PLAYER', blank:true },
          { speaker:'NOUVELLE', text:'', auto:1000,   /* 無台詞立繪拍：停一秒（§6.5） */
            portrait:{ char:'NOUVELLE', expr:'shock', show:true } },
          nou('lookaway','好好吃。'),
        ],
        /* 點畫面隨機一句（Ray：「隨便生個幾串輪播」）。⚠ 這些是**背景人聲**，
           沒有立繪、沒有名字 —— 讀起來才像鄰桌傳來的。 */
        chatter:[
          '——那批貨到底是被劫了還是被「禍魘」襲擊了，根本沒人知道！',
          '莫塔鎮那間餐酒館真的太棒了，店員小姐也好可愛。',
          '永夜之後什麼都貴，連麥酒都摻水了。',
          '好像又要徵兵了......明明沒有在打仗呢。',
          '別提戰爭了，喝你的。',
          '唉，南境葡萄酒變得好貴。',
          '那邊那個修女，好可愛啊。',
        ],
      },

      /* 2. 商店 */
      grocery: {
        /* ⚠ ver -400：Ray 交了時段差分（`_day` / `_dusk`），所以**拿掉 `noTime`** ——
           留著的話候選鏈只會找沒有時段尾巴的 `Capital_Grocerie`，而那張已經不存在了
           → 背景整個不見（Ray 回報「雜貨舖的背景圖不見了」）。 */
        bg:'capital_grocerie', name:'帝都　雜貨舖', kind:'grocery',
        exits:{ back:'uptown' },
        shop:'grocery', keeperWho:'SHOPKEEP',
        hours:[8,17], closed:'櫥窗裡的燈熄了，門板上掛著「已打烊」。',
        once:true,
        lines:[
            nou('surprise', '好多東西！連衣服都有！'),
            nou('awkward', '要是可以不穿用司祭服就好了。'),   /* 表情鍵是 awkward（錯字只在檔名上） */
          { speaker:'PLAYER', blank:true },
          /* 好感度 +1（Ray 指定）。⚠ 走 `aff` 這個欄位，由 modules/town.js 在演到這一拍時記帳；
             ⚠ **只加一次**：`once:true` 的節點對白本來就只播一次，所以不必另外擋。 */
          Object.assign(nou('shy','討厭啦，真會說話。要當神父的人油嘴滑舌可不行喔。'),
                        { aff:{ nouvelle:5 } }),   // ver -2177 Ray：+2/+3 一律改 +5（-724 是 2）
            {
                        speaker: 'SHOPKEEP', text: '歡迎光臨。最近航道受阻，貨物不那麼齊全，請見諒。',
            portrait:{ char:'SHOPKEEP', show:true } },
        ],
        /* 店主對話鈕（商店頁上的按鈕）→ **一段對白**，不是輪播單句（ver -371，Ray 改稿）。
           ⚠ 兩個人輪流講，所以走 `story.playAdhoc`（有立繪、有明暗、有推進），
             不是 `flashLine`。 */
        keeper:[
          { speaker:'SHOPKEEP', text:'『永夜』以來舶來品都漲翻天啦，這一年好不容易才穩定了點。',
            portrait:{ char:'SHOPKEEP', show:true } },
          nou('surprise','啊，是因為海運路線都被禍魘截斷了吧？'),
          { speaker:'SHOPKEEP', text:'是啊。要想買正常的物價，去薇拉馮德比較有機會。',
            portrait:{ char:'SHOPKEEP', show:true } },
          nou('bigsmile','薇拉馮德啊……真想去看看呢！'),
          { speaker:'SHOPKEEP', text:'那可是當今世界的中心，一輩子至少要去一次喔。',
            portrait:{ char:'SHOPKEEP', show:true } },
          nou('sadsmile','一輩子啊……'),
        ],
      },

      /* ⚠ 旅店**還沒有內容**（Ray 還沒給稿），連背景都沒有。先留節點讓箭頭指得到。 */
      /* ══ 三、上街區 ══（ver -376（-893 前用詞），Ray：「餐廳旅店跟商店放上街區」）
         左＝雜貨舖、右＝餐酒館、上＝旅店、下＝廣場。
         ⚠ 這一組本來掛在「西區街道」底下；那個節點被改名成舊街區、換了出口之後，
           三家店就跟著搬到這裡（Ray 定案）。背景也一併還原成 `Capital_Uptown`。
         ⚠ 進場對白（肚子餓）跟著一起搬 —— 那一段是**餐酒館的前因**
           （「剛剛才經歷一場死鬥，最後一餐差點就是黑麥麵包配豆子」），
           留在舊街區的話後面那頓飯就沒頭沒尾。要改地方再說。 */
      uptown: {
        bg:'capital_uptown', name:'帝都　上街區',
        /* ver -788：右進（square 右→uptown）→左出（左回 square）。square 挪到 left、
           被佔的 grocery 移到空出的 down。 */
        exits:{ left:'square', right:'tavern', up:'inn', down:'grocery' },
        acts:[ { flag:'cap_clear_uptown', need:'cap_raid', fromStage:0, storyBattle:true, sides:CR_RAID_SIDES, lines:[ { battle:'cap_guard_uptown' },
                 /* 第二場打完（ver -2114，Ray 的稿）。 */
                 sor('back','現在怎麼辦？'),
                 ren('command','到碼頭去！'),
                 ren('command','聖王廳不會通報帝國軍！趁船還沒被扣趕快走！') ] } ],   // 教廷衛士戰第二場（ver -2043）
        lines:[
          /* 肚子叫：沒有台詞的一拍（立繪＋音效），停一秒自己走（§6.5）。 */
          { speaker:'NOUVELLE', text:'', auto:1000, se:'se_tummy',
            portrait:{ char:'NOUVELLE', expr:'hungry', show:true } },
          Object.assign(nou('hungry','對不起，我肚子有點餓。'), { bubbleFx:'gloom' }),
          { bubbleFx:'question', speaker:'PLAYER', blank:true },
          Object.assign(nou('hungry','不、不用在意我啦。'), { bubbleFx:'nervous' }),
          { bubbleFx:'note', speaker:'PLAYER', blank:true },
          nou('surprise','咦？你也是？'),
          nou('awkward','也是啦……剛剛才經歷一場死鬥，最後一餐差點就是黑麥麵包配豆子了……'),
          nou('run','走吧！', { se:'se_steps' }),
        ],
        /* ══ 她說餓了，你下一步去哪（ver -440，Ray 交稿）══════════════════
           「不去其它地方而是**直接**往餐酒館走 → 諾薇兒好感 +1，反之不動。」
           ⚠ 這一段對白**演完**才開這一次機會，**下一次抵達**結算 ——
             判定在 `modules/town.js` 的 `armFavor` / `resolveFavor`（鐵律 8）。
           ⚠ 「反之」是**不動**不是扣分（Ray 明寫）：沒帶她去吃飯不是壞事，
             只是沒有那一分。 */
        nextFavor:{ to:'tavern', aff:{ nouvelle:5 }, flag:'fav_capital_meal' },   // ver -2177：+2→+5（Ray）
        /* ⚠ 這一段綁著**第一天**（「剛剛才經歷一場死鬥」）—— 夜一過就作廢，
           不留到隔天重播（ver -460（-893 前用詞），Ray 指定；expire 的機制見 modules/town.js）。 */
        expire:'stage1_open',
      },
      /* ══ 旅店 ══（ver -392，Ray 交稿）
         ⚠ 旅店**不寫 `hours`＝全天**（Ray：「旅店24小時開門」）—— 不是忘了填。
         ⚠ 背景基底改成 `Capital_Hotel`（Ray 交件的檔名；原本寫 `Capital_Inn`，
           那張圖從來就不存在）。晨／黃昏／夜的差分由 `bgFor` 的候選鏈自己挑。
         ⚠ `inn:true` ＝ 這個節點有**旅店大廳**（伙伴門／獨自坐坐／回房睡覺），
           實作在 `modules/inn.js`。 */
      inn: {
        bg:'capital_hotel', name:'帝都　旅店', exits:{ back:'uptown' },
        inn:true,
        /* ⚠⚠ ver -1382：睡覺鈕改成 flag 制（預設不能睡）之後**這一格一定要給旗**，
           否則 stage 0 的結尾整個走不下去 —— 睡覺正是「推到隔天 07:00 → 船塢 → 出航」
           的唯一出路。
           ⚠ 給的是**旅店初見對白演完**那一支（`inn_seen_<城>_<格>`，由
             `modules/town.js` 的 `innSeenFlag` 產、走進旅店那一刻插）——
             那正好等於**現行行為**：初入演完就按得到，六點以前再由諾薇兒的
             `innEarly` 擋回來（§6.5.5）。**這一版不改帝都的手感，只是把它寫明。** */
        sleepFlag:'inn_seen_capital_inn',
        /* 兩顆行動鈕擺在**背景裡的家具上**（ver -394，Ray：「獨自坐坐按鈕移到茶桌上，
           回房睡覺移到櫃台桌面上方」）。座標是**背景圖上的比例**，同櫃台鈕
           （由 `modules/town.js` 的 `bgPoint` 依 `object-fit:cover` 的裁切換算）。
           ⚠ 這張圖是 3:2 的橫幅、框是直幅 → cover 會把左右各裁掉約 22%，
             **只有 x∈[0.225,0.775] 看得到**。茶桌的圓心（x≈0.22）正好在裁切線上，
             所以錨在桌面**看得見的那半邊**（0.315），不是圓心。 */
        /* 兩顆行動鈕在背景圖上的位置（**圖上的比例**，換算見 modules/town.js 的 bgPoint）。
           ⚠⚠ **睡覺那顆固定在櫃台正上方**（ver -408，Ray 指定）。-407 曾把它移到 0.620
             想與坐坐拉成對角 —— 那個位置**就在蕾娜的門旁邊**，Ray：「搞得好像要去跟蕾娜睡
             一樣，害我產生不必要的期待」。**鈕的位置會被讀成語意**，不要只當版面問題挪。
             兩顆的區別交給樣式（實心／空心）與時間成本那一行，不是靠拉遠。
           ⚠ 坐坐由 `0.315/0.735` 上移到 `0.345/0.605`（ver -409，Ray：「壓到對話框了，
             往上移」）—— 落在**椅背上緣**，語意也對得上（要坐的就是那張椅子）。
             ⚠ x 收在 0.345 而不是 0.395：再往右會與上方的睡覺鈕在橫向上重疊一小段，
               兩顆疊成階梯狀又會被讀成一組選單（同 -407 那個坑）。
             ⚠ 這只是「看起來對」的落點；**真正保證不壓到框的是 `inn.relayout()` 的夾**
               （下界＝對話框上緣）—— 換一台長寬比不同的機器，圖上的同一點會落到不同高度。 */
        /* ⚠ 睡覺鈕由 y 0.450 上移到 **0.385**（ver -430，Ray：「睡覺鈕上移一些」）。
             橫向仍固定在櫃台正上方（0.490）—— 那個 x **不要動**（見上面 -408 的說明：
             往右就落到蕾娜的門旁邊，位置會被讀成語意）。 */
        innSpots:{ sit:{ x:0.345, y:0.605 }, sleep:{ x:0.490, y:0.450 } },
        /* ══ 被抬回來醒來的那一拍（ver -496，Ray：「城鎮中戰鬥死亡就回旅店，
           如果在那之前還沒觸發旅店初見就優先跑諾薇兒一句『啊，醒了。』」）══
           城鎮插入戰敗北 → 被抬回這座城的旅店。初見（上面那一幕棺材戲）還沒看過的話，
           讓被抬進來的人聽店員講「歡迎光臨」是錯的 —— 這一拍**取代**那一次的進場對白，
           而初見的旗標不記（同打烊／傍晚插隊的作法），下次正常走進來照演。 */
        wake:[ nou('sadsmile','啊，醒了。') ],
        /* ══⚠⚠ **第一夜的夢**（ver -1886，Ray 交稿）══ 按「回房睡覺」才演（`sleepFirst`，旅店那一支
           小睡機制，鐵律 8）：睡覺音＋淡黑照舊 → 推 1 小時 → 演這一段。
           · 夢境全程在地宮（`holyseedungeonwhole`，Ray 指定）；開頭畫面維持暗（`fadeOut`）。
           · 戰鬥 `cap_dream`：地下聖徒／搭檔賽西莉／一進戰鬥就聖徒化。打輸 ⇒ 跳到收尾（`onLose`）。
           · 收尾三秒轉幕（Ray：「結束三秒轉幕到隔天劇情」）＋推到隔天 07:00 ＋補滿體力 ＋記「錯過蕾娜」
             ⇒ 這一段收完，帝都的 07:00 閘門（`stage1`）接手：蕾娜「好囉，該出發囉」→ 船塢。
           ⚠ `until:'stage1_open'` ＝只在第一夜；`need` ＝旅店初見演完（同睡覺鈕的 `sleepFlag`）。
           ⚠ 「怎麼能讓你死在這裡」那兩句用 `fluster`（ver -1889，Ray：「cringe 改 cecilie_si_fluster」）。 */
        acts:[
          /* 教廷衛士戰第一場（ver -2043）：排在最前面 —— 城鎮戰開著時先打這一格。 */
          /* 帝都旅店・科爾文來襲（ver -2114，見 CR_INN_RAID）：返回帝都演完、走回旅店就演；演完自動走到上街區打第二場。 */
          { flag:'cr_inn_raid', need:'cr_return', fromStage:17, storyBattle:true, sides:CR_RAID_SIDES, goto:'uptown', lines:CR_INN_RAID },
          { flag:'cap_clear_inn', need:'cap_raid', fromStage:0, storyBattle:true, lines:[ { battle:'cap_guard_inn' } ] },
          { flag:'cap_dream', need:'inn_seen_capital_inn', until:'stage1_open', sleepFirst:{ hours:1, disguise:true, blackAfter:3000 },   /* 睡覺音播完再黑三秒才入夢（ver -1893，Ray） */
            storyBattle:true, lines:[
            /* 入夢與出夢各過一道讀取頁（ver -2884，Ray：「第一場夢境開始與結束都要跑預讀頁」）：門前的背景／立繪／BGM 全收，
               門後那幾拍的素材載完才演（`load:true`＝這一段自己的讀取頁，見 story.runLoadGate）。 */
            { load:true },
            { speaker:'NARRATION', text:'', auto:700, fadeOut:1, bg:'holyseedungeonwhole', bgm:'deepfrost', show:false },   // 場景曲（ver -1888，Ray 指定）
            { speaker:'NARRATION', text:'', auto:900, se:'se_stomp_far', shake:true },
            { speaker:'NARRATION', text:'', auto:900, se:'se_stomp_far', shake:true },
            { speaker:'NARRATION', text:'', auto:900, se:'se_stomp_far', shake:true },
            { speaker:'NARRATION', text:'', auto:1100, se:'se_stomp_far', shake:true },
            { speaker:'CECILIE_X', text:'不要睡！看我！', autoText:900 },   // ver -1910（Ray：「睡眠音播完直接播夢境 不要點」）
            /* `hide:'*'`（ver -1896，Ray：「黑畫面那幾拍改自動播」）：畫面還是全黑，她卻佔著槽 ⇒
               「台上有人的無台詞拍要點擊」把踩地／爆炸那幾拍卡住。撤掉（看不見）就照 auto 跑。 */
            { speaker:'NARRATION', text:'', auto:900, se:'se_stomp', shake:true, hide:'*' },
            { speaker:'NARRATION', text:'', auto:1200, se:'se_enemy_holyburst', shake:true },
            /* 由黑淡入、由下往上平移（ver -1892／-1897，Ray：「應該要由黑淡入，不要露出背景」）。
               ⚠ 分兩拍：插圖先在全黑底下換上（`#storyFade` 還蓋著），下一拍才掀黑幕＋起平移 ——
                 同一拍做的話黑幕先掀、插圖還在載，中間會露出地宮的背景（-1896 實測 0.4 秒）。 */
            { speaker:'NARRATION', text:'', auto:900, fadeOut:1, cg:'005_cecilieintro', cgNoTime:true },   // ver -1912（Ray：「夢境戰一開場的插圖改用 005_cecilieintro」）
            /* 插圖期間照樣隨踩地的拍子震（ver -1902，Ray：「夢中賽西莉插圖時也要隨 stomp 拍子震動」）——
               拆成三拍，每拍 shake（⚠ ver -1910 Ray：「se_stomp 只播一次」—— 那支音檔 9 秒、本身就是一串踩地，
               前面「不要睡」之後那一拍已經起播，這三拍不再各播一次，否則疊成好幾串）；只有第一拍寫 `cgPan`（後兩拍不寫＝不重置平移），總長照舊約 2.9 秒。 */
            { speaker:'NARRATION', text:'', auto:900,  fadeIn:1200, cgPan:'up', shake:true },
            { speaker:'NARRATION', text:'', auto:900,  shake:true },
            { speaker:'NARRATION', text:'', auto:1100, shake:true },
            /* ⚠ `cg:null`：插圖的層級在立繪之上，不收的話 cringe 那張立繪被整個蓋住。 */
            { speaker:'CECILIE_X', text:'怎麼能讓你死在這裡……怎麼能讓你死在這裡！', cg:null,
              portrait:{ char:'CECILIE_X', expr:'cringe', show:true } },
            { speaker:'CECILIE_X', text:'你可是……我的搭檔啊！',
              portrait:{ char:'CECILIE_X', expr:'cringe', show:true } },
            Object.assign({ battle:'cap_dream', onLose:'cap_dream_lose' }, { kerbRise:true }),
            /* 戰後直接出背景，停一拍，賽西莉自己滑進來（ver -1925，Ray：「夢境戰打完不要從背景到黑屏，直接出背景 一拍後賽西莉自動滑出真傻」）——
               取代 -1912／-1917 的三秒轉幕。`hide:'*'` ＝台上先清空（這一拍沒人，照 auto 自己走）。 */
            { speaker:'NARRATION', text:'', auto:1000, hide:'*' },
            { speaker:'CECILIE', text:'真傻。明明不要管我，直接反擊就不會被打成這樣了。',
              portrait:{ char:'CECILIE', expr:'spoild', show:true } },
            { speaker:'PLAYER', blank:true },
            { speaker:'CECILIE', text:'', portrait:{ char:'CECILIE', expr:'blush', show:true } },
            { speaker:'CECILIE', text:'你過來。', portrait:{ char:'CECILIE', expr:null, show:true }   /* front ＝基本立繪 */ },
            { speaker:'NARRATION', text:'', auto:1200, se:'se_healing', fx:'goldmotes' },   // 金光飄起消散（ver -1910，Ray）
            { speaker:'CECILIE', text:'真是的。技術是不錯，判斷還是太天真了。',
              portrait:{ char:'CECILIE', expr:null, show:true }   /* front ＝基本立繪 */ },
            { speaker:'CECILIE', text:'不過……我不討厭就是了。',
              portrait:{ char:'CECILIE', expr:'tease', show:true } },
            { bubbleFx:'note', speaker:'CECILIE', text:'多多指教囉，搭檔。', portrait:{ char:'CECILIE', expr:'smile', show:true } },
            { goto:'cap_dream_end' },
            { speaker:'NARRATION', text:'', auto:300, label:'cap_dream_lose' },
            /* ⚠ 這一拍**不撤立繪**（ver -1903，Ray：「我不討厭就是了那一拍不用撤立繪」）：賽西莉跟著場景一起淡入黑
               （`#storyFade` 在立繪之上）；下一拍換背景（`bgBand`）時在全黑底下才清場。
               `noHold`：她還站在台上，不寫的話這一拍會停下來等點擊（台上有人的無台詞拍），黑畫面就卡住。 */
            /* ══ 出夢＝三秒淡黑 ＋ 讀取頁（ver -3145，Ray：「第一場夢境轉景修壞了 第二天在旅店的對話背景還是地宮 我說了夢境前後都要加預載頁切開吧?」）══
               取代 -2936 的「只有三秒黑幕」：入夢與出夢都過一道讀取頁（`load:true`，門前的地宮背景／影片／立繪／BGM 全殺）。
               ① 三秒淡黑，夢的曲子跟著淡掉（`bgm:null`）；推時鐘到 07:00
               ② 讀取頁（門後那幾拍的旅店清晨圖載好才演）
               ③ 全黑底下換成旅店清晨（`bgBand`）→ 三秒亮回，帝都的曲子回來 → 07:00 閘門接手（蕾娜「好囉，該出發囉」）。 */
            { speaker:'NARRATION', text:'', label:'cap_dream_end', auto:3300, fadeOut:3000, noHold:true, bgm:null,
              clockToNext:7, healFull:true, flags:['inn_missed'] },
            { load:true },
            { speaker:'NARRATION', text:'', auto:900, fadeOut:1, bgBand:'capital_hotel', hide:'*', noSkip:true },
            /* 翌日卡（12-03，Ray：「睡覺醒來以後一定要有翌日提示」）：全黑底下出卡，點掉才亮回旅店清晨。 */
            { speaker:'NARRATION', text:'', dayBreak:true },
            { speaker:'NARRATION', text:'', auto:3300, bgm:'@town', fadeIn:3000 },
          ] },
        ],
        /* 初訪那一幕。⚠ 中間三拍是**演出**不是台詞：
             ① 畫面抖＋槍棺落地聲（無立繪）
             ② 插圖 `005_Kerberos` 由下往上平移（無立繪）
             ③ 收插圖，回到旅店大廳
           `hide` 要明寫 —— 立繪是持續狀態（§6.5）。 */
        lines:[
          { speaker:'CLERK', text:'歡迎光臨。兩位投宿……呃、客人、那個是……',
            portrait:{ char:'CLERK', show:true } },
          { speaker:'CLERK', text:'', auto:900, shake:true, se:'se_kerberos_drop',
            hide:['CLERK'] },
          { speaker:'CLERK', text:'棺材……？', cg:'005_kerberos', cgPan:'up', delay:600 },
          { speaker:'CLERK', text:'那麼大件的行李，小店恐怕……', cg:null,
            portrait:{ char:'CLERK', show:true } },
          { speaker:'PLAYER', blank:true },
          { speaker:'CLERK', text:'欸、武器……？',
            portrait:{ char:'CLERK', show:true } },
          nou('surprise','啊、啊啊——我們是聖王廳的僧侶，這不是棺材啦！'),
          nou('surprise','這是受過祝福的聖櫃！能帶來好運的！'),
          { speaker:'CLERK', text:'聖櫃……？', portrait:{ char:'CLERK', show:true } },
          nou('awkward','對對！停留過的地方都會生意昌隆喔！'),
          { speaker:'CLERK', text:'是、是嗎？', portrait:{ char:'CLERK', show:true } },
          nou('lookaway','我以二等司祭之名起誓！'),
          { speaker:'CLERK', text:'那……好吧。這邊請。', portrait:{ char:'CLERK', show:true } },
          nou('concern','唉……', { hide:['CLERK'] }),
          Object.assign(nou('concern','跟你在一起我越來越會胡說八道了。'), { bubbleFx:'sweat' }),
        ],
        /* ══ 分支：**每次進來都判一次**（不是只判一次）══
           走完城裡所有地點了沒，決定她說哪一句。判定在 `modules/town.js`（`allSeen`）。 */
        innBranch:{
          exploring:[ nou(null,'時間還早，我想去城裡逛逛呢。') ],
          settled:[
            nou(null,'今天有點累了，我先去休息囉。'),
            nou(null,'你還不累的話，可以在這邊等一下蕾娜小姐嗎？'),
          ],
        },
        /* ══ 太早就想睡（ver -405，Ray 交稿）══
           「回房睡覺」從初入就按得到，但**六點以前**按下去由諾薇兒擋回來。
           ⚠ 那個「六點」＝這座城 `evening.hour` 的同一個數字，由 `modules/town.js`
             傳進 `inn.arrive`（鐵律 7）—— 改集合時間只改 `evening.hour` 那一處。
           ⚠ Ray 指定 **front**（基本立繪），所以 expr 給 null。 */
        innEarly:[ nou(null,'再逛一下嘛，還沒六點呢。') ],
        /* ══ Stage 1 起的房門（ver -461，Ray 交稿）══════════════════════════
           「夥伴進入城市就會自動亮旅店燈」——之後每次進城，夥伴預設都住在旅店裡：
             蕾娜敲門 → 「我得先寫報告，你們去吧。」（她白天有機率出門，見 OUTING）
             諾薇兒：有殘留的帝都事件就跟著玩家走（房門暗）；沒有就在房內 ——
               敲門：好感 <10 → 「我想先休息一下。」；≥10 → 約她同行出門。
           ⚠ `nouJoin` 那句是**佔位**（Ray 給了拒絕、沒給答應）—— 要換直接改。
           ⚠ 「未達 10」＝ <10，所以答應的門檻取 **≥10**。
           ⚠ 好感預設已改全 0、進帝都諾薇兒初始化 5（ver -560）—— 玩家要靠互動
             把她加到 10 才約得動，這正是門檻的意義。 */
        innStage1:{
          renna:'我得先寫報告，你們去吧。',
          nouRest:'我想先休息一下。',
          nouJoin:[ nou('happy','好呀，我也想出去走走。') ],
          /* 同行結束回房之後敲門（ver -567，Ray：「敲門的時候沒有回應，大概睡著了」）
             —— **旁白**不是她說話，名字欄留空（modules/inn.js 那邊傳 ''）。 */
          nouAsleep:'（……沒有回應，大概已經睡著了。）',
          /* 宵禁（ver -576）：21:00~07:00 敲門一律回這一句，約不出來。
             ⚠ 名字欄放那扇門的主人（她在門內回話），所以共用得了。
             ⚠ `nightRestBy` ＝**專屬台詞**（有就用，沒有才回 `nightRest`）——
               蕾娜那一句是 Ray 交的稿，一字不要動。 */
          nightRest:'天色晚了，今天就先休息吧。明天見。',
          nightRestBy:{ RENNA:'那麼晚了你還不睡嗎？' },
          /* 今天已經約過一次了（ver -576）：出城鎮或回到旅店就算結束，同一天不再出門。 */
          dateDone:'今天已經走過一趟啦，我想休息一下。明天再一起出去，好不好？',
        },
        /* ══ 一次性說明開著時按到「獨自坐坐」（ver -440，Ray 交稿）══
           那一下多半是「想把遮罩點掉」的誤點，而坐坐要花掉兩個小時 ——
           由她問一句擋回來（§6.5.5：不要靜靜地把那一下吃掉）。 */
        innGuideSit:[ nou('surprise','咦？你累了嗎？') ],
        /* 敲門的回應：**單句、沒有立繪**（Ray：「未開門無立繪」），可以一直敲。
           `wait`＝還在等蕾娜的那一段；`slept`＝蕾娜回來、大家睡了之後。 */
        innKnock:{
          wait:  { NOUVELLE:'怎麼了？蕾娜小姐回來了嗎？' },
          slept: { NOUVELLE:'……', RENNA:'有事明天再說吧。' },
        },
        /* ══ 蕾娜回來那一幕 ══════════════════════════════════════════════
           ⚠⚠ **開場那一句分兩種**（ver -439，Ray 指定）：
             `waited`  「獨自坐坐」坐到她回來 —— 玩家真的在等她，「你在等我嗎？」成立。
             `passing` 走出旅店辦別的事，20~21 點晃回來撞見 —— 沒有人在等，
                        她說「真巧啊」。
           ⚠ 差的只有第一句，其餘四拍共用（`REST`）—— 抄兩份的話改一句要改兩處。
           ⚠ 第二句是**回答主角的**（「是嗎？她今天也很累了呢。」）—— 稿上沒寫那一拍，
             但沒有它這句話沒有對象，所以補一個主角的空框（§6.5 的慣例）。 */
        innRenna:(()=>{
          const REST=[
            { speaker:'PLAYER', blank:true },
            ren('stare','是嗎？她今天也很累了呢。'),
            ren('smile','時間不早了，你也早點休息吧。明天一早就要出航了喔。'),
            ren('stare','晚安。'),
          ];
          return {
            waited: [ ren('surprise','唉呀，你在等我嗎？真不好意思。'), ...REST ],
            passing:[ ren('surprise','真巧啊，我還以為你們都休息了。'),  ...REST ],
          };
        })(),
      },
    },
  },

  /* ══ 北方泊地（ver -565 骨架；ver -567 照 Citymap 模板長出全圖）══════════
     S2 的目的地。**節點圖照 `reference/Citymap.001.png`**（ver -567，Ray 交件
     「大城市地圖設計參考此檔」）—— 那張是大城市的通用骨架，與帝都同構：
       中央大道（樞紐；下＝離開/出航）
       ├ 西側：左＝武器店　右＝賞金獵人公會　上＝（圖上「空格」，Ray：先留空）
       ├ 北側：左＝市鎮中心　右＝教堂　上＝（圖上「空格」，Ray：**墓地**）
       └ 東側：左＝雜貨街　右＝餐飲街　上＝旅店
     Ray 三個定案（ver -567 問答）：
       ① 入口那一格**就是中央大道**（降落站樞紐、下＝出航，同帝都廣場）。
       ② 背景逐張到位中（ver -568 起）：中央大道＝Northport_Square_BF、
          西側＝Northport_west_BF（Ray 交件）；**還沒有圖的節點暫用 Square 佔位**，
          交圖後把 bg 改成該節點自己的基底名即可（時段差分自動吃）。
          ⚠ 原入口圖被 Ray 改名 Northport_port_BF —— 對應哪一格待 Ray 定。
       ③ 西側上方那個空格**先不開出口**（日後要加地點再開）。
     ⚠ 店家內容（貨單/店主/hours/進場對白/chatter/旅店大廳）**等 Ray 的稿**——
       這裡先只有「走得到的房間」：有地名、有佔位背景、沒有戲。
       所以 shop/kind/keeperWho/hours 一律先不寫（寫了 kind 會把「這種店的初見戲」
       在沒有店主的空房間裡演掉，那一戲就浪費了）。
     · 降落鈕：flight SETTLEMENTS 的 `town:'northport'`（兩邊互指）。
     · 出港位**不寫在這裡**（ver -1105）：起飛一律在城的正上方，座標由飛行頁的
       `SETTLEMENTS` 決定（Ray：「所有地圖都一樣」）—— -565 的 `sailFrom` 已刪。
     · 沒有 `evening`／`acts`：傍晚強制回旅店那一套是帝都 stage0 的流程。 */
  northport: {
    name: '北方泊地',
    storyStages:[2,3],   // ver -1739 章節窗：窗外這座城的劇情一律不觸發（modules/town.js 的 storyWindow）
    entry: 'entrance',
    /* 大城市不上迷霧（ver -913，Ray：「大城市 mist 都是 0」）—— 見帝都那一列。 */
    mist: 0,
    /* ══ 槍棺地圖（ver -916）══ 美術照 `resources/map/_layout_northport.png` 畫的
       （那張佈局圖是 `tools/map_layout.py` 從**這一份資料**讀出來的，所以圖與遊戲
       不會走鐘）。`spots`＝各節點的墨點在圖上的比例座標。
       ⚠⚠ **座標是量出來的**：唯一來源是美術跑 `tools/citycheck.py` 產出的
         `resources/map/_spots_northport.json`，這裡照抄 —— 不要用眼睛在圖上估。
       ⚠⚠ 抄完**驗過方向**：每一條出口的方向必須等於兩顆墨點的相對位置
         （`left` 的鄰居真的在左邊…），13 格全部過 —— 不然小地圖會與畫面上的箭頭矛盾。
       ⚠ 這座城 `mist:0`（大城市全開，見上面那一列）：每一格一開圖就看得到，
         沒有迷霧幫忙遮，所以墨點對齊要比荒野那幾張嚴。
       ⚠ 只有一張：這座城現在是戰損、日後會重建（`rebuild`），但地圖是主角畫的**街廓**，
         街還是那些街。真的要兩版再說。 */
    map: {
      img: 'resources/map/map_northport.webp?v=2ef488d7',
      spots: {
        entrance:[0.488, 0.584], west:[0.244, 0.583], port:[0.242, 0.422],
        north:[0.504, 0.240], east:[0.740, 0.584], gunstore:[0.111, 0.584],
        guild:[0.244, 0.814], cityhall:[0.337, 0.239], church:[0.678, 0.240],
        cemetery:[0.503, 0.137], grocery:[0.740, 0.816], tavern:[0.890, 0.582],
        inn:[0.740, 0.422],
      },
    },
    /* ══ 第一次（劇情）降落從**碼頭**進去（ver -582（-893 前用詞），Ray 指定）══════════════
       之後每次進城照舊從 `entry`（中央大道）開始。
       ⚠ 旗標是**那一段主線演完才記**的（`acts` 的收尾）—— 中途離開／打斷重來
         還是從碼頭進，那一場戲不會被跳過（同城鎮所有「演完才記」的旗標）。
       ⚠ 判定收在 `modules/town.js` 的 `open()`（進城的唯一入口，鐵律 8）：
         降落、讀檔、章節跳關全部經過它。明寫節點（讀檔）時不套用。 */
    firstEntry: { node:'port', until:'np_port_arrive' },
    /* ══ 這座城的曲子（ver -614，Ray 交辦）══
       抵達／城鎮戰打完到 BOSS 登場前 → **Suspense6**（`bgm_suspense`）
       城鎮戰進行中                   → **Crisis**（見下面 `siege.bgm`）
       ⚠ 兩者的切換是**同一支** `story.ensureBgm` 在做（每進一個節點問一次，
         同曲重播由 `playBgm` 自己擋掉）—— 不必在轉場那幾拍手動換曲。 */
    bgm: 'suspense',
    /* ⚠⚠ **這座城預設是劇情探索**（ver -666，Ray：「目前北泊都是插劇情探索旗」）：
       女角不排外出行程 —— 走到哪一格都不會碰到她們。
       ⚠ 要開放自由探索，在那一段 act 上寫 `endStoryExplore:true`（旗記在
         `free_explore_northport`）；要再鎖回來寫 `storyExplore:true`。
       ⚠ 帝都**不寫**這一欄 ＝ 一直都是自由探索。 */
    storyExplore: true,
    /* ══⚠⚠ 城鎮戰（ver -583（-893 前用詞），Ray 交辦）══════════════════════════════════
       「城鎮戰所以沿用原圖，但是末端只留教堂，其他末端不可進，不用顯示箭頭，
         測試期間每張先放 B2G05 當怪。」
       `from` 那支旗標成立、`until` 還沒成立時，這座城進入**城鎮戰**：
         · **背景與節點原封不動**（沿用原圖，Ray 指定）。
         · **末端只留 `keep` 列的那幾格**：其餘末端的箭頭直接不出現
           （不是走過去被擋，是根本沒有那個方向 —— Ray：「不用顯示箭頭」）。
         · 每一格自己的 `acts` 掛一場戰鬥（見下面各節點）。
       ⚠⚠ **「末端」是算出來的，不是列出來的**（鐵律 7）：`exits` 裡只有 `back`
         ＝它不通往別的地方（`connectorIds()` 的反面）。大城地圖已經規則化，
         列一張死名單日後加一格就漏一次。
       ⚠ 連接用場景一律留著 —— 不然玩家會被關在某一格裡出不去。
       ⚠ **城鎮戰的封路不擋出航**：Ray 說的是「末端」，出航不是末端（`exitsOf` 封完末端之後才另外擺出航）。
         ⚠⚠ 但**劇情上不准中途飛走**（ver -3125，Ray：「北泊在劇情戰結束前不能出航…探索中出航應該有鎖才對」）——
           城鎮戰期間由碼頭大道的 `sail.hold` 第一列擋（np_port_arrive → np_claws_done），不是由這裡擋。
       ⚠ `until` ＝**打贏教堂那一場 Boss**（ver -586）：`np_clear_church` 是那一格
         `acts` 打贏才記的旗標 —— 城裡的禍魘清掉了，末端就全部開回來。
         不另立一支 `np_siege_done`：同一件事兩個旗標一定會有一個忘了立（鐵律 7）。
       ⚠ Boss 的戰鬥卡上另有 `sessionEnd`（config.battles.np_boss）——
         那管的是「閉棺與資源回滿」，與「地圖解封」是兩件事，各自的擁有者不同。 */
    /* ⚠ `bgm`（ver -614）：城鎮戰**進行中**換這一首；打完（`until` 成立）
       自動回到城上那一首（Suspense6）—— 正好就是 Ray 說的
       「結束戰鬥，到 boss 登場前用 Suspense6」。 */
    /* ⚠⚠ **城鎮戰到「黑爪打完」才結束**（ver -633（-893 前用詞），Ray：「黑爪戰後進入城鎮探索模式，
       城鎮中不會再遇敵」）。`until` 以前是 `np_clear_church`（＝打贏祭壇獸）——
       那太早了：祭壇獸之後還有一整段戲＋黑爪那一場，中間城裡已經恢復成探索模式
       （店開了、路人講話了、末端解封了），與「禍魘還在城裡」對不起來。
       ⚠ `np_claws_done` 是教堂那一段**整段演完**才記的（含戰勝那一段對白），
         所以解封的時機正好是安雅跑掉、蕾娜追出去那一刻。 */
    /* ⚠⚠ **結束條件是這張地圖的安全區旗**（ver -634，Ray：「只要插 safehouse flag
       就不會有遭遇戰，黑爪戰後就插一個，拔 flag 才會遭遇」「flag 跟地圖，一插就是
       整個北泊」）—— 由教堂那一段演完時插（見 church 的 `safehouse:true`）。
       這裡不寫 `until`：同一件事只有一個開關（鐵律 7）。
       ⚠ 曲子有**自己的**結束點（`bgmUntil`）：怪清完就換回城的 Suspense6
       （ver -614 Ray 指定的節奏），而遇敵要到黑爪打完才停 —— 兩件事，見 townBgm。 */
    /* ⚠ `keep` 收 'port'（ver -732）：碼頭那一格在城鎮戰中擺著兩個**臨時攤**
       （見 port 節點的 `siegeShops`）—— 末端被封的話攤根本走不到。
       走回去的路上西側那一格的怪照舊要打（那是那一格自己的 act，這裡不另開後門）。 */
    siege: { from:'np_port_arrive', keep:['church','port'],
             bgm:'crisis', bgmUntil:'np_clear_church' },
    /* ══⚠⚠ 自由探索期的兩個強制轉場（ver -656，Ray 交稿）══════════════════
       ① 黑爪打完之後**一走動**，司祭就來找你幫忙安葬死者 → 強制移到墓地，
          時間推到**下一個**下午兩點（已經過了就是隔天的兩點）。
       ② 過了**六點**跳一個對話框「該回去看看了。」→ 強制回旅店，接那一夜的戲。
       ⚠ 判定與執行都在 `modules/town.js` 的 `stageGate`／`clockGate`（鐵律 8）——
         與帝都 stage 0 的結尾是**同一支**，這裡只是多了兩筆資料。
       ⚠ ①的旗標（`np_burial`）是**閘門自己**立的（立刻記），墓地那一段演完才記
         `np_burial_done` —— 兩支旗分別回答「祭司來過了沒」與「那場戲演完了沒」
         （鐵律 9：一個狀態一個擁有事件）。中途離開城鎮的話，②不會提早成立。
       ⚠ ②要 `enterAgain`：玩家可能**已經站在旅店裡**（在大廳待到六點），
         那時 `goto===nodeId`，不重新 enter 一次的話那一格的 `acts` 沒有人叫得動。
       ⚠⚠ **司祭那兩句是我寫的**（Ray 只寫了「祭司會出現，找你去協助安葬死者」，
         沒給台詞）—— 要換直接改這裡。 */
    gates: [
      /* ⚠ ver -2884 拿掉 `onMove`（Ray：「娜塔莉死亡劇情跑完，祭司請主角幫忙埋葬的劇情要直接接上，不用移動」）——
         同 ④ np_depart 的 -979：`clockGate()` 本來就在 act 演完當下跑，`onMove` 才是要玩家先抬腳的原因。 */
      { flag:'np_burial', need:'np_claws_done',
        goto:'cemetery', clockTo:14,
        lines:[ pri(null,'……那位騎士。'),
                pri(null,'死者還躺在瓦礫裡。方便的話，能請你幫忙送他們最後一程嗎？') ] },
      /* ⚠ `hourOfDay` 不是 `hour`：要的是「**今天**過了六點」（見 modules/town.js
         那一條的說明）—— 用 `hour` 的話那個點在開局那天早就過了，安葬一演完
         就會立刻被抓回旅店。 */
      /* ver -858（Ray：「以上 npc 都見過後，自動接上『該回去看看了』回旅店」）：
         雜貨店（np_med）與公會（np_guild_seen）都見過 → 一走動就被接回旅店。
         ⚠ 與下面 18:00 那一格**同一支旗**（np_night）＝天然去重：哪一個先成立
           就走哪一個，另一個永遠不會再觸發（gates 由上往下取第一個成立的）。
         ⚠ `need` 陣列＝全部都要（-858 讓 need 收陣列，見 modules/town.js）。 */
      /* ⚠⚠ ver -1062（Ray：「探索完所有的北泊強制回程，應該要在探索完的下一次移動
         觸發」）：`onMove` → **`afterMoves:1`**。
         `onMove` 只問「這一次抵達是走過來的」—— 而**最後一個 NPC 的那一段演完時，
         這一次抵達本來就是走過來的**（`backDir` 還在），於是旗一齊、當場就被接走。
         `afterMoves` 的語意是「可觸發之後**又走了 N 步**」，第一次看到它可以數了
         只記 0 不觸發 —— 正好是「探索完的**下一次**移動」。
         ⚠ `onMove` 留著：走一步一定有 `backDir`，兩個條件不衝突（and）。 */
      { flag:'np_night', need:['np_med','np_guild_seen','np_gunstore_seen'],
        onMove:true, afterMoves:1,
        goto:'inn', enterAgain:true,
        lines:[ { speaker:'NARRATION', text:'該回去看看了。' } ] },
      { flag:'np_night', need:'np_burial_done', hourOfDay:18,
        goto:'inn', enterAgain:true,
        lines:[ { speaker:'NARRATION', text:'該回去看看了。' } ] },
      /* ③ **隔日 08:00**（ver -664；-665 改成「不用睡，直接跑過去」）——
         Ray：「那一夜演完之後不用睡，直接往下跑劇情到八點。因為沒畫夜間差分，
         現階段玩家跑出去夜遊也沒東西。」
         ⚠⚠ 所以**沒有時刻條件**：那一夜演完（`np_night_done`）就立刻成立，
           由 `clockTo:8` 把時鐘推到**下一個**八點（＝隔天早上），
           `enterAgain` 讓它在原地重進一次，那一幕由旅店的 `acts` 接。
         ⚠ 中間的黑幕（`sceneCut`）就是那一夜過去的表示。
         ⚠ -664 曾經寫成 `hourOfDay:[8,18]`（等玩家自己睡到早上）——
           那條路現在走不到了，但那個時段寫法本身是對的，留在引擎裡備用。 */
      /* ⚠⚠ **這一格同時進 S4**（ver -674，Ray：「把 stage4 設在第二天旅店醒來」）。
         章節編號（ver -857 重編，Ray：「沒有第二章，把第三章變成第二章以降回推」）：
         S0 開頭／S1 進帝都／S2 出航＋北泊第一天／**S3 北泊第二天早上**／
         S4 北泊出航／S5 夏爾村。
         ⚠ 走閘門自己的 `stage` 欄位（`clockGate` 在演台詞之前就 `setStage`）——
           不要在腳本裡另外寫一拍去設它（鐵律 8：那一支已經在做這件事了）。 */
      { flag:'np_day3', need:'np_night_done', clockTo:8, stage:3,
        goto:'inn', enterAgain:true },
      /* ④ 墓地那一幕演完（翌朝的日期卡收尾）→ **一走動就被帶去碼頭道別**
         （ver -741，Ray 的 stage2 稿：「隔天八點，碼頭」）。
         道別那一段（port 的 `np_farewell`）演完直接出航（`sailOut`）。
         ⚠ `onMove` 同司祭那一格的理由：日期卡收在 act 裡，act 演完當下不重跑
           閘門 —— 玩家一抬腳就被接走，讀起來是「該出發了」。
         ⚠ 強制轉場現在是三秒黑幕（ver -739 的 forceGo）。 */
      /* ⚠⚠ **ver -979：拿掉 `onMove`**（Ray：「港口娜塔莉戰後的翌日要直接在碼頭」）——
         `clockGate()` 本來就在**那一段對白演完之後**跑（`town.enter` 的 act 收尾），
         而 `onMove` 讀的是「這一次抵達是走過來的」→ 演完當下沒有 `backDir`，
         於是玩家得先抬腳走一步才被接走。拿掉之後翌日卡一收就直接轉場到碼頭。
         ⚠ 上面那一段舊註解說「act 演完當下不重跑閘門」**是錯的**（-741 的判斷），
           `enter()` 的 act 收尾就有 `if(clockGate()) return;`。 */
      { flag:'np_depart', need:'np_grave_done',
        goto:'port', enterAgain:true },
    ],
    /* ══⚠⚠ **重建之後換一整組背景**（ver -627，Ray：「stage5 之後北泊改用這一組差分」）══
       節點的 `bg` 是**戰損版**（`_BF`，沒有時段差分）；到了 `fromStage` 這一章之後
       改吃這一組**已重建**的基底名，時段差分（Day／Night）由既有的候選鏈自己接
       （`story.bandNames` ＋ `BAND_FALL`，§6.5.4）—— 這裡只給基底名。
       ⚠⚠ **一定要逐格寫出檔名，不可以由 `_BF` 那個名字去推**：交件的大小寫是
         `Northport_West`，而戰損版是 `Northport_west_BF` —— **macOS 不分大小寫、
         靜態空間分**，用字串去 `_BF` 再首字母大寫這種推法在本機測不出問題，
         上線就整排 404（§6.5.4 的老坑）。
       ⚠ 只有 Day／Night 兩張：其餘時段由 `BAND_FALL` 退路吃掉
         （Dawn/Dusk→Day、midnight→night），不必補圖。
       ⚠ 判定與取用只有 `modules/town.js` 的 `bgCandsOf` 一處（鐵律 8）。
       ⚠ ver -857 重編號定案：`fromStage:4` ＝**北泊出航章（S4）**起吃重建組
         （原編號的 S5）。STAGE_DEFAULT／FEATURE_FROM 仍是 7（在所有內容之上，
         不必動）；talks 的 from 維持暫填（索菈娜/安雅入隊章 Ray 未定）。 */
    /* ══ ver -753（Ray）══ 北泊出航章起：曲子換 Harbor Morning（`bgm`，townBgm 讀，
       進 credit）；且 **stage4 之前的對話都不會再觸發**（`muteTalksFrom`，
       modules/town.js 的 mutedTalks —— 進場對白／acts／gates／onLeave 整批封存，
       日後 S4（重建後）的北泊稿在段落上標 `fromStage:4` 就能穿過封存）。 */
    /* muteTalksFrom:4 → ver -1739 併進 storyStages:[2,3] */
    rebuild: { fromStage:4, bgm:'harbor', bg:{
      entrance:'northport_square',   west:'northport_west',     north:'northport_north',
      east:'northport_east',         port:'northport_port',     church:'northport_church',
      cemetery:'northport_cemetery', cityhall:'northport_cityhall',
      guild:'northport_guild',       gunstore:'northport_gunstore',
      grocery:'northport_grocery',   tavern:'northport_tavern', inn:'northport_hotel',
    } },
    /* ══ 餐飲街（ver -575）══ 這座城的四家店**還沒有圖**，所以不給 `scenes`
       ＝不換分店，那一格只是「外出時碰得到人的地方」（見 OUTING）。
       圖交進來就照帝都那樣補一組 `scenes`（完整基底名＋逐張的 `noTime`），
       程式端不必動。 */
    dining:{ node:'tavern' },
    nodes: {
      /* 樞紐＝Citymap 的「中央大道」（Ray：入口那一格就是它）。
         ⚠ 「中央大道」是模板上的通名，這座城的街名 Ray 還沒給 —— 暫用。 */
      entrance: {
        /* ⚠ 街名由 Ray 定案為**碼頭大道**（ver -664 的稿：「兩點要回碼頭大道」）——
           「中央大道」是模板上的通名，之前是暫用的。
           ⚠ 節點 id 仍是 `entrance`（旗標、`firstEntry`、`sail` 都指著它，
             改 id 等於把那些一起打斷）—— 只改顯示名（`nameOf` 是唯一在算的那一支）。 */
        bg:'northport_square_bf', name:'北方泊地　碼頭大道',
        exits:{ up:'north', left:'west', right:'east' },
        /* 出航＝模板的「離開」，照 capital 的規矩掛在下；到得這裡船一定有了（同旗，只讀）。 */
        /* ⚠⚠ **不可離港**（ver -655，Ray：「自由探索，不可離港，離港會跳訊息：
           『不能丟下同伴。』」）：黑爪那一段演完（`np_claws_done`）起生效。
           ⚠ `until` 那支旗**還沒有人插** —— 下一段劇情的稿還沒到，所以現在走不掉，
             那正是這一版要的（鐵律 9：誰插的、誰拔的，這裡先把名字留好）。 */
        /* ⚠⚠ ver -3125（Ray：「北泊在劇情戰結束前不能出航 戰鬥中不會有出航鈕 探索中出航應該有鎖才對」）：
           補上**城鎮戰那一段**（np_port_arrive → np_claws_done）—— 城鎮戰只封末端、出航照樣擺得出來，
           以前那一段 hold 還沒生效，按下去就飛走了。台詞 Ray 定沿用「不能丟下同伴。」。
           由上往下取第一個成立的（`sailHeld`）。 */
        sail:{ flag:'got_ship',
               hold:[ { need:'np_port_arrive', until:'np_claws_done', text:'不能丟下同伴。' },
                      { need:'np_claws_done',  until:'np_leave_ok',  text:'不能丟下同伴。' } ] },

        /* 城鎮戰的一場（ver -583（-893 前用詞））：走進來就打。⚠ `need` ＝城鎮戰開著、
           `flag` ＝這一格清掉了（打贏才記，同所有城鎮段落「演完才記」的規矩，
           所以打輸回頭再走一次還會遇到）。 */
        acts:[ { flag:'np_clear_entrance', need:'np_port_arrive', lines:[ { battle:'np_harm' } ] },
               /* ══ 第三天：安雅想去看娜塔莉（ver -664，Ray 交稿）══
                  ⚠⚠ **好感 +5 的機會**掛在**這一段**上（不是節點上）：
                    `nextFavor` ＝這一段演完就開一次，下一步走去 `church` 就加。
                  ⚠ `throughConnectors:true` ＝**連接場景只是路**，走過去不算數 ——
                    Ray 說的是「若先進了其他**末端**地圖則失去此機會」，而從碼頭大道
                    到教堂中間一定要經過北側，不放行的話這個機會不可能達成。 */
               { flag:'np_dock_ask', need:'np_anya_join',
                 nextFavor:{ to:'church', aff:{ anya:10 },   /* ver -724：×2（原 5）*/ flag:'np_anya_grave',
                             throughConnectors:true },
                 lines:[
                 any('scare','那個……'),
                 any('sob','我想去教堂那裡，看看娜塔莉……'),
                 { speaker:'PLAYER', blank:true },
                 any('scare','謝謝……'),
               ] } ],
      },
      /* ── 三個街區樞紐 ── */
      west: {
        bg:'northport_west_bf', name:'北方泊地　西側',
        /* up＝Citymap 的空格 → ver -571 Ray 定案是**碼頭**（原入口圖 port_BF 的家）。 */
        /* ver -788：左進（entrance 左→west）→右出。entrance 挪到 right、guild 移到 down。 */
        exits:{ up:'port', left:'gunstore', right:'entrance', down:'guild' },
        /* 城鎮戰的一場（ver -583（-893 前用詞））：走進來就打。⚠ `need` ＝城鎮戰開著、
           `flag` ＝這一格清掉了（打贏才記，同所有城鎮段落「演完才記」的規矩，
           所以打輸回頭再走一次還會遇到）。 */
        acts:[ { flag:'np_clear_west', need:'np_port_arrive', lines:[ { battle:'np_harm' } ] } ],
      },
      /* 碼頭（ver -571，Ray：「西側北端加入碼頭 Northport_port_BF」）——
         擔架兵那張原「入口」圖歸位於此。 */
      port: {
        bg:'northport_port_bf', name:'北方泊地　碼頭',
        exits:{ back:'west' },
        /* ══⚠⚠ 臨時攤（ver -732，Ray：「碼頭劇情登陸後（戰鬥探索）在左右各設
           臨時的雜貨店跟武器店，黑爪戰後恢復城鎮探索後移除」）══════════════
           只在**城鎮戰開著時**存在（判定收在 modules/town.js 的 `stallsOf`，
           鐵律 8）—— 黑爪那一段演完插上安全區旗、`siegeOn()` 一變 false 就
           自動消失。「移除」是推出來的，不另立旗標（鐵律 9：不加沒有擁有者的旗）。
           ⚠ 店主與貨帳**沿用**這座城自己的兩家店（Ray 定案 ver -732）：
             在攤上買空的東西，戰後回本店也是空的（貨帳只有 shopstock 一處，鐵律 7）。
           ⚠ 攤只有買賣那張窗（含改裝頁 —— 那是 np_gunstore 這家店的性質）：
             店主立繪、交談、射擊挑戰是**本店節點**的設施，不跟過來。
           ⚠ 連帶城上的 `siege.keep` 要收 'port'（見上）：末端被封的話攤走不到。 */
        siegeShops:[
          { side:'left',  shop:'np_grocery',  label:'臨時雜貨店' },
          { side:'right', shop:'np_gunstore', label:'臨時武器店' },
        ],
        /* ══ 抵達北方泊地（ver -582（-893 前用詞），Ray 交稿）══════════════════════════════
           第一次劇情降落就落在這一格（見城上的 `firstEntry`），演完才記旗標。
           ⚠ 這是**主線段落**（`acts`）不是進場對白：它優先於傍晚提醒與 `lines`，
             而且不受「夥伴回房休息」擋（ver -581）。
           ⚠ 站位不必覆寫：蕾娜與諾薇兒本來就站左、司祭（NPC）站右 —— 同側的
             兩人由引擎輪轉換卡（§6.5）。
           ⚠ 司祭報上身分**之前**用 `PRIEST_X`（顯示「？？？」），蕾娜問完之後
             改用 `PRIEST` —— 兩個 id 同一張圖（同 OFFICER／RENNA 的作法）。
           ⚠ 「（尖叫，魔物吼叫）」那一拍是**空畫面拍**：沒有台詞就一定要給 `auto`
             （沒有框就沒有 ▼，§6.5），配 `se` ＋ `shake`。
             ⚠⚠ 音效**暫用** `se_saintroar`（現有唯一的怪物吼叫）—— 稿上寫的是
               「尖叫＋魔物吼叫」，尖叫那一支還沒有素材。要分開就交一支
               `se_scream`，登記進 `modules/story.js` 的 `SE_FILES` 再把這裡改掉。
           ⚠⚠ **這一段收在諾薇兒那句「我們上吧！」** —— 稿到此為止。
             接下來要往中心區打那一場（司祭說「守軍把禍魘吸引到城鎮中心去了」），
             但那一場的敵人卡與轉場 Ray 還沒給，所以這裡不自作主張接戰鬥。 */
        acts:[
          { flag:'np_port_arrive',
            lines:[
              ren('cringe','好慘……'),
              nou('pray','啊，神啊……'),
              prx(null,'你們是，聖王廳派來的人？'),
              ren('talkwork','是的。您是——本地的司祭嗎。'),
              pri(null,'沒錯。'),
              ren('talkwork','怎麼會這麼嚴重？'),
              pri(null,'如你所見，昨晚被禍魘襲擊了。'),
              pri(null,'『永夜』以來發生過好幾次，一直以來駐地的軍隊都能擊退。'),
              pri(null,'但昨晚那個，不一樣！'),
              nou('surprise','不一樣？'),
              pri(null,'突然，就出現了！像惡夢一樣，就好像一開始就在那裡！'),
              ren('think','惡夢……？'),
              pri(null,'聖王廳派來的支援，就只有妳們嗎？'),
              ren('talkwork','是的。'),
              pri(null,'太過份了！就算是瓦爾士，我們也是教區的子民啊！'),
              pri(null,'派聖約騎士團來啊！'),
              ren('talkserious','這兩位就是聖約騎士團的菁英喔。'),
              pri(null,'就這樣的孩子？'),
              ren('talkserious','他們的實力，我以十三課監察官的身份保證。'),
              pri(null,'十、十三課？'),
              pri(null,'……我知道了。'),
              pri(null,'守軍把禍魘吸引到城鎮中心去了。'),
              pri(null,'沒有援軍的話，不知道能撐到什麼時候……'),
              nou('steady','請交給我們吧。'),
              /* 尖叫、魔物吼叫（空畫面拍）。 */
              { speaker:'PLAYER', text:'', auto:1100, se:'se_saintroar', shake:true },
              ren('cringe','守軍要擋不住了嗎……？'),
              { speaker:'PLAYER', blank:true },
              nou('runserious','沒錯！我們上吧！'),
            ] },
          /* ══⚠⚠ 碼頭道別（ver -741，Ray 的 stage2 稿：「隔天八點，碼頭」）══
             翌朝（`np_grave_done` 收尾那張日期卡）之後由城上的閘門把玩家帶過來
             （見 gates 的 `np_depart`）。**排在 day3 那一段之前**：那一段沒看過的話
             `actDue` 會先取到它，把道別擠掉。
             ⚠ `sailOut:true`＝演完直接出航（modules/town.js 的 act 收尾，ver -741）。
             ⚠ **`np_leave_ok` 的擁有者就是這一段**（鐵律 9：-655 留名字等的那支旗）
               —— 揮手那一拍插上，「不能丟下同伴」的 hold 從此解除。
             ⚠ 站位用預設：諾／蕾本位左、安／群眾本位右 —— 兩側各自輪轉（§6.5）。 */
          /* ⚠ `stage:4`（-857 重編號；原 -742 的「北泊出航插 stage5」）——
             章節表：S3 北泊第二天早上 → **S4 北泊出航**。
             試飛預設與暫填組同步推到 7（STAGE_DEFAULT／FEATURE_FROM／索菈娜的
             talks from —— 安雅的留 5：她這一段起真的在船上）。 */
          { flag:'np_farewell', need:'np_grave_done', stage:4, lines:[
            /* bgm_flight（ver -745，Ray 指定）：送行就換上航行曲——啟程的語氣。 */
            Object.assign(nou('bigsmile','那麼，大家保重了！'), { bgm:'flight' }),
            crd(null,'諾薇兒小姐！'),
            crd(null,'這麼快就要回去了嗎？'),
            ren('surprise','好驚人的人氣……'),
            nou('awkward','我是十二騎士團的嘛，對人輸出術式本來就是看家本領。'),
            any('silent','……'),
            nou(null,'嗯？'),
            ren(null,'連這孩子都這麼親近妳，看來能療癒的不只是傷口呢。'),
            nou('awkward','沒有啦……'),
            { speaker:'PLAYER', blank:true },
            ren('talkwork','沒錯。雖然對不起大家的熱情，我們得快點啟航了。'),
            ren('talkserious','這也是，為了這裡的人好。對吧？'),
            any('silent','……'),
            /* ══ 居民的心意（ver -979，Ray 交稿，台詞一字未改）══
               ⚠ 奶油在**「不一樣喔！」那一句**才進袋（`give`）—— 東西是那一句遞出來的；
                 掛在「一點點心意」那一句上等於還沒說是什麼就已經在道具欄裡了。
               ⚠ 它是**食材**（`season_goatbutter`，調味那一格）：瑪麗亞第一道菜
                 「奶油鹿腿排」要的就是它。用掉之後北方泊地的雜貨舖買得回來。 */
            crd(null,'這是我們的一點點心意！'),
            nou('surprise','不用這樣啦……！'),
            Object.assign(crd(null,'北峰山羊奶製的奶油，跟一般的奶油可不一樣喔！'),
                          { give:{ season_goatbutter:1 } }),
            nou('lookaway','……'),
            crd(null,'諾薇兒小姐！請一定要再回來看我們啊！'),
            /* 揮手＝演出拍（台上有人、無台詞 → 點一下才過，§6.5）；
               `np_leave_ok` 在這一拍插上（見上）。 */
            { speaker:'NOUVELLE', text:'', flags:['np_leave_ok'],
              portrait:{ char:'NOUVELLE', expr:'wave', show:true } },
          ], sailOut:true },
          /* 第三天路過碼頭（ver -664，Ray 交稿）。 */
          { flag:'np_port_day3', need:'np_day3_done', lines:[
            pri(null,'真是多虧了你們，否則後果不堪設想。'),
            any('sob','……'),
          ] },
        ],
      },
      north: {
        bg:'northport_north_bf', name:'北方泊地　北側',
        exits:{ left:'cityhall', right:'church', up:'cemetery', down:'entrance' },
        /* 城鎮戰的一場（ver -583（-893 前用詞））：走進來就打。⚠ `need` ＝城鎮戰開著、
           `flag` ＝這一格清掉了（打贏才記，同所有城鎮段落「演完才記」的規矩，
           所以打輸回頭再走一次還會遇到）。 */
        acts:[ { flag:'np_clear_north', need:'np_port_arrive', lines:[ { battle:'np_harm' } ] } ],
      },
      east: {
        bg:'northport_east_bf', name:'北方泊地　東側',
        /* ver -788：右進（entrance 右→east）→左出。entrance 挪到 left、grocery 移到 down。 */
        exits:{ left:'entrance', right:'tavern', up:'inn', down:'grocery' },
        /* 城鎮戰的一場（ver -583（-893 前用詞））：走進來就打。⚠ `need` ＝城鎮戰開著、
           `flag` ＝這一格清掉了（打贏才記，同所有城鎮段落「演完才記」的規矩，
           所以打輸回頭再走一次還會遇到）。 */
        acts:[ { flag:'np_clear_east', need:'np_port_arrive', lines:[ { battle:'np_harm' } ] } ],
      },
      /* ── 葉節點（`back`＝回不到「來時反向」時的退路，同 capital）──
         ⚠ 全部還是空房間：等 Ray 的稿再補 shop/kind/keeperWho/hours/lines。 */
      /* ══ 武器店（ver -655，Ray 交稿）══ 功能與帝都相同（買／賣／改裝＋射擊挑戰），
         店主與貨單是這座城自己的（`config.shop` 的 `np_gunstore`）。 */
      gunstore: { bg:'northport_gunstore_bf', name:'北方泊地　武器店', kind:'gunstore',
        exits:{ back:'west' },
        shop:'np_gunstore', keeperWho:'GUNSMITH_NP',
        /* ver -859（Ray：「雜貨、公會、槍店三個都去過以後才會被拉回去」）：
           進槍店記一筆 np_gunstore_seen（安葬後自由探索期）—— 「該回去看看了」
           閘門的三旗之一。act 演完 afterArrive 照開店。 */
        acts:[ { flag:'np_gunstore_seen', need:'np_burial_done', lines:[
          gunN(null,'找槍嗎？物資都被徵調啦，能修的我幫你看看。') ] } ],
        hours:[8,17], closed:'鐵門拉下來了。門邊的牌子寫著「八點開門」。',
        lines:[ gunN(null,'武器都被徵調啦，沒什麼好東西。槍我倒是能幫你看看。') ]
                 .concat(NP_RANGE_SEQ),
        /* 「射擊挑戰」鈕 → **同一份**（見 NP_RANGE_SEQ 的說明）。 */
        challengeLines: NP_RANGE_SEQ },
      /* 賞金獵人公會（ver -664，Ray：「沒有人，只有張貼懸賞單，點擊查看」）。
         ⚠ 懸賞內容在 `config.bounties`（鐵律 1），這裡只指哪一座城。
         ⚠ 不寫 `keeperWho`＝沒有店主立繪，正合「沒有人」。 */
      guild:    { bg:'northport_guild_bf', name:'北方泊地　賞金獵人公會', exits:{ back:'west' },
        hours:[8,17], closed:'大門上了閂。委託要等明天早上八點。',   // ver -864，Ray 確認（同帝都公會）
        board:'northport',
        /* ⚠ ver -1062（Ray：「北泊的賞金獵人公會，原 npc 講完台詞以後就被換成帝都的
           npc 了」）：`keeperOf` 看到 `board` 就退回帝都的 `COUNTER` —— 那一段對白
           用的是 `COUNTER_NP`（櫃台小姐），講完換成店主立繪時就換了個人。
           ⚠ 兩位**顯示名一樣但不是同一個人**（§6.5.6 那一條的反面）：art 不同，
             所以不能共用 id，也不能靠預設值帶過去。 */
        keeperWho:'COUNTER_NP',
        /* 聖遺物販售（ver -3042，Ray：「每個城市的公會都要有聖遺物可以抽」）：入口旗沿用全域 `relic_shop_open`（帝都那一段插、沒有人拔），
           規則與獎池同 config.relicBox；開完這座城的櫃台講一句（第一次的使用說明只在帝都演）。 */
        relicShop:'relic_shop_open',
        relicLines:{ normal:[ { speaker:'COUNTER_NP', text:'還行呢，至少派得上用場。', portrait:{ char:'COUNTER_NP', show:true } } ] },
        /* ver -858（Ray 交稿）：櫃台小姐上任（COUNTER_NP）——安葬後的自由探索
           就見得到（原本 need np_day3_done 的沉默一句取代掉）。懸賞單照舊走
           `board`（阿拉德那一筆在 config.bounties，賞金 -858 改 2000）。 */
        acts:[
          /* ══ 黑船洛爾夫的懸賞領獎（ver -2892，Ray 點頭的草稿）══ 飛行中擊沉（`valse_pirate_sunk`）之後、安葬完第一次走進來就演。
             金額照 config.bounties.rolf（`bounty:'rolf'`）；收尾一併插 `np_guild_seen`（＝公會看過了，「人都跑光了」那一句不再演、
             「該回去看看了」的條件照樣成立）。排在 np_guild_seen 那一段**之前**，由上往下取第一個成立的。 */
          { flag:'valse_pirate_paid', need:['valse_pirate_sunk','np_burial_done'], lines:[
            { speaker:'COUNTER_NP', text:'黑船洛爾夫？瓦爾士治安廳的通報今早剛到……是你們擊沉的？',
              portrait:{ char:'COUNTER_NP', show:true } },
            { speaker:'PLAYER', blank:true },
            { speaker:'COUNTER_NP', text:'紅、黃、綠、綠......核對正確，懸賞金一千五百。',
              portrait:{ char:'COUNTER_NP', show:true }, bounty:'rolf', flags:['np_guild_seen'] },   // 諾薇兒那一句拿掉（Ray：「她當時不在」）
            /* ver -3015（Ray 交稿）：領獎之後再三句；公會幣 4 枚在第一句入袋（帝都聖遺物還沒開放也照給，之後用得到）。 */
            { speaker:'COUNTER_NP', text:'還有四枚公會幣。', give:{ guild_coin:4 } },
            { speaker:'COUNTER_NP', text:'唉，這些賞金獵人碰到禍魘就跑光了。' },
            { speaker:'COUNTER_NP', text:'辛苦你了。' },
          ] },
          { flag:'np_guild_seen', need:'np_burial_done', lines:[
          { speaker:'COUNTER_NP', text:'殺禍魘沒賞金領，人都跑光了。你隨意看看吧。',
            portrait:{ char:'COUNTER_NP', show:true } },
        ] } ] },
      cityhall: { bg:'northport_cityhall_bf', name:'北方泊地　市鎮中心',   exits:{ back:'north' },
        hours:[8,17], closed:'窗口都熄了燈。市鎮中心五點就下班了。' },   // ver -864，Ray：「行政類都5點關門」
      /* ⚠ **城鎮戰期間唯一走得進去的末端**（Ray 指定，見城上的 `siege.keep`）——
         因為 Boss 在這裡（司祭：「守軍把禍魘吸引到城鎮中心去了」）。 */
      church:   { bg:'northport_church_ruin', name:'北方泊地　教堂',       exits:{ back:'north' },   // 11-21 Ray：教堂背景換成新的殘垣（church_ruin）；重建後（rebuild）照舊吃時段差分
        hours:[8,19], closed:'大門闔上了。晚禱之後不再受理訪客。',   // ver -864，Ray 確認教堂打烊
        /* ⚠ 城鎮戰（siege）期間這一格是 Boss 房 —— 打烊擋的是 go()，而 siege 的
           路線管制走 exitsOf 的 keep 白名單，兩者不衝突；夜戰若被擋到要回報 Ray。 */
        /* ⚠ 這一格打的是 **Boss**（`np_boss`，ver -586）：戰鬥卡上有 `sessionEnd`，
           所以打贏它才閉棺、聖徒化／主動技／破防值回滿。
           ⚠ 它的 `flag` 同時是城鎮戰的**結束條件**（見城上的 `siege.until`）——
             打贏＝城裡的禍魘清掉了，末端全部開回來。 */
        acts:[
          { flag:'np_clear_church', need:'np_port_arrive', lines:[ { battle:'np_boss' } ] },
          /* ══ 教堂戰之後（ver -595（-893 前用詞），Ray 交稿）══════════════════════════════
             祭壇獸清掉了 → 這一段對白 → 瓦礫中生出紫黑之爪 → **聖徒化教學戰**。
             ⚠ 兩段拆開：`acts` 由上往下取**第一個到期的**，所以打完祭壇獸
               （記了 `np_clear_church`）**下一次抵達**才輪到這一段。
               ⚠ 玩家打完 Boss 就站在教堂裡，但 `enter()` 不會再跑一次 ——
                 所以這一段是走出去再回來才演。要它接著演的話得讓城鎮戰的
                 收尾自己再叫一次 `enter()`，那是另一件事，等 Ray 決定。
             ⚠ 「（震動）」那一拍是**演出拍**：沒有台詞就一定要給 `auto`，
               配 `shake`（§6.5 的空畫面拍）。
             ⚠⚠ **這一場是聖徒化教學戰**（`np_claws`）：劇情殺（BOSS ≤30% 打死玩家）、
               右滑發動聖徒化、血回 99% 教主動技、諾薇兒倒下 —— 那一整套的節奏
               還沒接（見 config.battles.np_claws 的 TODO），這裡先把**對白與交棒**
               鋪好。 */
          /* ⚠⚠ 站位（ver -625（-893 前用詞），Ray：「蕾娜原則右，碰到安雅就放左」）：
             這一幕**安雅在場**（後半），而她的固定側是右 —— 所以蕾娜讓到**左**
             （她的框細，換邊的影響小，而且她本來就是左）。
             前半的諾薇兒也是左，於是把她翻到**右**（`ART.nouvelle.mirror`，
             Ray：「諾薇兒跟索菈娜左右是對稱的，可以水平翻轉」）。
             ⚠ 諾薇兒與安雅共用右槽，但兩人不同台（中間隔著插圖那一段，台上已清空）。
             ⚠ 這也與**緊接在前面**的 BOSS 戰對白一致（那一場也是諾薇兒右、蕾娜左）
               —— 玩家的空間記憶才連得起來。
             ⚠ 一幕之內只能有一套站位（§6.5 不可以逐句換邊）。 */
          /* ⚠ `safehouse:true`（ver -634）：這一段演完＝**整個北方泊地**從此是安全區，
             不再有遭遇戰（旗名由 townId 推＝`safehouse_northport`，見 modules/town.js）。
             鐵律 9：誰插的寫在這裡；要拔只能由日後某個單一事件拔。 */
          { flag:'np_claws_done', need:'np_clear_church', safehouse:true, sides:{ NOUVELLE:'R' },
            lines:[
              /* ⚠⚠ 這一幕**開場就換 Suspense6**（ver -637，Ray：「總算是消滅那些東西了
                 的那一幕開始，bgm 換成 PerituneMaterial_Suspense6_loop」）。
                 ⚠ 為什麼要在這裡明寫：這一段多半是**打完祭壇獸直接接上的**
                   （ver -599 的原地接續），而戰鬥交棒回來時 `story.resumeFrom` 會把
                   **戰前那一首**接回去（＝城鎮戰的 Crisis）—— 城的 `bgm` 與
                   `siege.bgmUntil` 都管不到那一條路。
                 ⚠ `bgm` 是**持續狀態**，寫第一拍就好，整幕沿用（含後面娜塔莉那一段
                   換成 `bgm_missionfailed`）。 */
              nou('relief','總算是消滅掉那些東西了……', { bgm:'suspense' }),
              ren('think','……'),
              ren('think','……適性果然很不錯呢。'),
              { speaker:'PLAYER', blank:true },
              ren('talkwork','不，別在意。總之先確認生還者。'),
              ren('ask','諾薇兒，還有餘力嗎？'),
              nou('runserious','還可以。傷者就交給我。'),
              ren('ask','不愧是第十二騎士團的精銳呢。那麼接下來——'),
              /* （震動）：空畫面拍 —— 沒有台詞，所以給 auto。
                 ⚠ `se_earthquake`（ver -636，Ray 指定）：地鳴要與畫面震動同一拍，
                   晚一拍就變成「先震後響」。
                 ⚠⚠ `shakeHold:10000`（ver -638，Ray：「蕾娜的！！之前的畫面震動要
                   持續 10 秒，點擊推進對話也要繼續」「直到進戰鬥停止」）——
                   它是**跨句的狀態**不是這一拍的演出，所以推對話不會把它收掉；
                   真正的收尾是下面那一拍 `{battle:'np_claws'}`（見 story 的 stopShake）。
                   10 秒是保險（音檔 12 秒），正常會先被戰鬥收掉。 */
              { speaker:'PLAYER', text:'', auto:1200, shakeHold:10000, se:'se_earthquake' },
              ren('shockcalm','！！'),
              nou('shock2','有什麼……要來了！'),
              { battle:'np_claws' },
              /* ══ 戰勝（ver -624（-893 前用詞），Ray 交稿）══════════════════════════════════
                 ⚠ 接在 `{battle}` **後面**（同一段）：這樣打贏就直接接著演，
                   不必走出教堂再回來（`resumeFrom` 會把這一段剩下的拍續播）。
                 ⚠ `checkpoint:true`（ver -653，Ray：「黑爪戰後加一個記錄點」）：
                   這一段很長（對白 → 打一場 → 戰勝 → 娜塔莉那一幕 → 插圖），
                   而 act 的存檔點要**整段演完**才落 —— 打完那一場就先存一次。 */
              nou('desperate','哈啊——哈啊——', { checkpoint:true }),
              ren('worry','諾薇兒？妳還好嗎？'),
              ren('worry','竟然能把妳逼到聖徒化，剛剛那個到底是……'),
              nou('desperate','下面……'),
              ren('shockcalm','什麼？'),
              nou('desperate','廢墟下面，有人！'),
              { speaker:'PLAYER', blank:true, se:'se_brickcrush' },
              /* ══ 插圖：昏迷的安雅 ══ 稿上「以下對話以插圖為背景，無立繪」——
                 立繪是**持續狀態**，所以要明寫把兩個人請下台（§6.5）。
                 ⚠ 用 `hide` 不是 `show:false`：後者一句只能管一個角色。 */
              { speaker:'RENNA', text:'這孩子還有氣。有受傷嗎？',
                cg:'007_anya_passout', cgNoTime:true, cgPan:'up',
                hide:['NOUVELLE','RENNA'] },
              /* 差分：醒來。⚠ `cgSoft`（ver -628，Ray 指定）＝**淡入不轉黑**：
                 這是同一張插圖的差分（昏迷→醒來），中間插一片黑會把那個變化切斷。
                 ⚠ **不寫 `cgPan`**（ver -631，Ray：「awake 不用平移，直接疊在
                   平移後的 passout 上」）：它疊在上一拍平移完的取景上，
                   引擎會把第二層擺到同一個 object-position（見 story 的 cgCross）。
                 ⚠ 台上沒有人（上一拍 `hide` 過），所以照舊吃 `auto` 自己走完。 */
              { speaker:'PLAYER', text:'', auto:1200, cg:'007-2_anya_awake', cgNoTime:true, cgSoft:true },
              /* 收插圖回教堂（`cg:null`），立繪從這一拍開始恢復。 */
              { speaker:'ANYA_X', text:'！！', cg:null,
                portrait:{ char:'ANYA_X', expr:'scare', show:true } },
              ren('talkwork','先別亂動！妳剛剛還被壓瓦礫在下面呢！'),
              /* 她轉身就跑：換表情＋跑步音的**演出拍**，沒有台詞所以給 auto。 */
              { speaker:'ANYA_X', text:'', auto:900, se:'se_steps',
                portrait:{ char:'ANYA_X', expr:'runworry', show:true } },
              /* 人跑掉了 → 下一拍把她請下台（`hide` 是**立刻**執行的，不等 reveal）。 */
              ren('pause','啊——', { hide:['ANYA_X'] }),
              ren('upsetstare','……'),
              ren('stare','我說啊……'),
              /* ⚠⚠ 稿上這一句分 T1／T2 兩種說法 —— 走 `textByTier`（見 story.js 的
                 `lineText`）：**門檻不是等於**，看的是**蕾娜自己的**好感段位。
                 ⚠ `text` 要留著當退路（查不到好感時用）。 */
              { speaker:'RENNA', portrait:{ char:'RENNA', expr:'bow', show:true },
                text:'你好歹也是神職人員吧？那樣盯著人家小女生的腿合適嗎？',
                textByTier:{ 1:'你好歹也是神職人員吧？那樣盯著人家小女生的腿合適嗎？',
                             2:'眼睛看哪裡呢？' } },
              { speaker:'PLAYER', blank:true },
              ren('evaluate','……傷？'),
              ren('evaluateclosemouth','……有道理。被壓在這麼厚的石堆裡，怎麼連一道劃傷都沒有？'),
              /* 主角追出去（跑步音）。 */
              { speaker:'PLAYER', blank:true, se:'se_steps' },
              ren('chase','喂、喂！別丟下我們兩個啊！'),

              /* ══ 娜塔莉（ver -636，Ray 交稿）══════════════════════════════════
                 ⚠ 換景：背景切到北側、BGM 換 `bgm_missionfailed`（Ray 指定）。
                   兩個都是**持續狀態**，寫在第一拍就好（後面沿用）。
                 ⚠⚠ 站位：這一幕有**四個人**而槽只有兩個 —— 安雅整幕固定站**右**
                   （她是這一幕的主角），左槽依序是娜塔莉 → 蕾娜⇄諾薇兒。
                   蕾娜與諾薇兒同為左側，這裡走的是 §6.5 那條
                   「真的只剩同一邊可用時，換人＝抽牌輪轉」（引擎自己會滑出／滑入）。
                 ⚠ 娜塔莉倒在地上，`cm` 給的是「這張畫該佔多少公分」不是身高
                   （見 speakers.js 的說明）。 */
              /* ══ 教堂 → 北側（娜塔莉處）的轉景三秒（ver -755，Ray：「教堂內轉景
                 到娜塔莉處淡入淡出要三秒」）══ 同翌朝那一段的 fadeOut/fadeIn 拍
                 （-739 的 slowFade）：先三秒淡黑＋清場，背景與 BGM 在全黑之下換，
                 再三秒亮回、娜塔莉那一拍才上。 */
              { speaker:'PLAYER', text:'', auto:3200, fadeOut:3000,
                hide:['RENNA','NOUVELLE','ANYA_X'] },
              nat(null,'安娜……', { bg:'northport_north_bf', bgm:'failed', fadeIn:3000 }),
              grl('crying','娜塔莉……娜塔莉！'),
              nat(null,'Простите меня, ваше высочество… Я больше не смогу быть рядом с вами…'),
              grl('desperate','……'),
              nat(null,'Умоляю вас… живите. Будьте сильной…'),
              /* 斷氣：換成 `dead` 的**演出拍**（沒有台詞）。
                 ⚠ 台上有人 → 要點一下才推進（ver -628 那一條），所以不寫 `auto`。 */
              { speaker:'NATALIA', text:'', portrait:{ char:'NATALIA', expr:'dead', show:true } },
              grl('crying','娜塔莉？'),
              grl('crying','娜塔莉——'),
              nou('sad','是她的……親人嗎？', { hide:['NATALIA'] }),
              ren('pause','不，好像是侍女……還是侍衛之類的人。'),
              nou('sad','那是……是紫月語言？'),
              ren('pause','嗯。我也只聽得懂一些。'),
              grl('cryhard','……'),
              nou('sad','好可憐……那一定是很重要的人吧？'),
              ren('pause','妳，叫什麼名字？'),
              anx('sob','……'),
              anx('sob','安雅。'),
              ren('write','安雅小姐是紫月人吧？會說標準語嗎？'),
              any('sob','……'),
              /* 這兩句同一個立繪（稿上第一句沒標圖）—— 沿用上一拍的 `invite` 之前那一張。 */
              ren('write','我們不是帝國軍，是聖王廳的人。'),
              ren('invite','如果可以的話，讓我們幫幫妳，好嗎？'),
              ren('worry','否則讓死者就這麼客死異鄉，也太令人難過了。'),
              any('sob','……'),
              any('cryhard','拜託妳……把娜塔莉……拜託……'),
              /* ⚠ 插圖由**上往下**平移（Ray 指定）。ver -858（Ray：「不是無立繪，
                 是保持原立繪」）：-656 的 hide 拆掉 —— 台上的人留著，插圖疊在後面平移。 */
              { speaker:'RENNA', text:'交給我們吧。死者的歸途，是不分教派的。',
                cg:'008_rennaholdanya', cgNoTime:true, cgPan:'down' },
            ] },
          /* ══ 第三天：戰地醫院（ver -664，Ray 交稿）══
             ⚠ **不覆寫站位**：諾薇兒本位左、安雅本位右，本來就分開了。
               這一幕她們同台，把諾薇兒指到右就會與安雅擠同一個槽（§6.5）。 */
          { flag:'np_church_help', need:'np_day3_done', lines:[
            nou('surprise','撐著點，馬上就不痛了！'),
            nou('lookback','啊，你們是來幫忙的嗎？'),
            { speaker:'PLAYER', blank:true },
            nou('sad','這樣啊……我知道了。在那之前我都會在這裡幫忙。'),
            nou('pray','死者遺骨的話，都已經移到墓地了。'),
            any('sob','……'),
            any('sob','謝謝……'),
          ] },
          /* 再訪（ver -664）。⚠⚠ **不寫 `flag` ＝每次抵達都演**（`actDue` 只跳過
             「旗立了」的段落）—— 那正是「再訪教堂」要的行為。
             ⚠⚠ **一定要給它一個終點**（`until`，ver -668，Ray：「每進去一次觸發
               一次**直到下一個劇情事件結束解除**」）：沒有 `flag` 的段落不會自己
               停下來，不寫 `until` 就會演到天荒地老（Ray 回報「卡在不要催我」）。
               這裡的終點是**墓地那一幕演完**（`np_grave_done`）。 */
          { need:'np_church_help', until:'np_grave_done',
            lines:[ nou('lookback','等等啦！不要催我！') ] },
        ],
      },
      /* 墓地＝北側上方那個「空格」，Ray ver -567 定案是墓地。 */
      /* ══ 安葬死者（ver -656，Ray 交稿）══════════════════════════════════
         由城上的閘門 ① 帶進來（時間已經被推到下午兩點）。
         ⚠⚠ **三句都是司祭**：那時台上只有主角與他 —— 蕾娜在旅店照顧諾薇兒與安雅
           （見旅店那扇門的台詞），而「多虧有『你』」是單數。
         ⚠ Ray 的稿裡「辛苦你們了。多虧有你，才沒有更多人死去。」**重複了兩次**，
           這裡只演一次（同一個人連講兩遍同一句讀起來是 bug）。真要兩次再說。 */
      cemetery: { bg:'northport_cemetery_bf', name:'北方泊地　墓地', exits:{ back:'north' },
        acts:[
          { flag:'np_burial_done', need:'np_burial', lines:[
            pri(null,'這實在……不是人類應得的死法。'),
            pri(null,'辛苦你們了。多虧有你，才沒有更多人死去。'),
            pri(null,'願神庇佑這些無辜的靈魂。'),
          ] },
          /* ══ 第三天：墓地 → 惡夢 → 戰鬥（ver -664（-893 前用詞），Ray 交稿）══
             ⚠⚠ `storyBattle:true` ＝**這是劇情戰，安全區旗管不著**（ver -679，Ray：
               「stage4 在北泊的兩場都是劇情戰，不該插戰鬥探索 flag」）。
               ⚠ -671 曾經用 `pullSafehouse:true`（拔旗→打→插回去）——**那會出事**：
                 打輸的話這一段沒演完，旗就停在拔掉的狀態，整座城當場退回城鎮戰模式
                 （Ray 回報：第一場戰敗選繼續之後「整個城鎮就回到戰鬥探索了」）。
               ⚠ `pullSafehouse` 留給**特殊戰**（帝都的賞金獵人／打靶，玩家自己走
                 過去挑的）—— 那一種「這段期間真的不是安全區」才成立。
             ⚠⚠ **紫紅負片是跨句的**（`tintHold`）：從那一拍起一路撐到進戰鬥，
               推對話不會收掉（出口：進戰鬥／換場／離場，見 story 的 `stopTint`）。
             ⚠ 「（異國語言）」照稿保留括號 —— 那是**唸不出來的話**本身，
               不是舞台指示（§6.5.1 的括號規則不適用）。
             ⚠ 三個純音效拍：台上有安雅 → 要點一下才過（ver -628），這是要的。 */
          /* ⚠ ver -2181（Ray：「北泊墓地劇情應該要先去過教堂跟諾薇兒對話才能 trigger」）：
               加 `np_church_help`（教堂戰地醫院那一段演完才插）—— 沒先去教堂，走到墓地不會開演。 */
          { flag:'np_grave_done', need:['np_day3_done','np_church_help'], storyBattle:true, lines:[
            any('cry','娜塔莉……'),
            any('sob','Это всё я… Это всё из-за меня…'),
            { speaker:'PLAYER', blank:true },
            any('sob','我知道，可是……可是……'),
            any('desperate','都是我的錯……'),
            /* 惡夢滲進來。⚠ 染色與心跳同一拍起。 */
            { speaker:'ANYA', text:'', auto:1200, tintHold:'nightmare',
              se:'se_flight_heartbeat', portrait:{ char:'ANYA', expr:'desperate', show:true } },
            { speaker:'ANYA', text:'', auto:1100, se:'se_paniccrowd',
              portrait:{ char:'ANYA', expr:'desperate', show:true } },
            any('terrify','！！'),
            { speaker:'ANYA', text:'', auto:1100, se:'se_saintroar', shake:true,
              portrait:{ char:'ANYA', expr:'terrify', show:true } },
            any('terrify','不可以……'),
            { speaker:'ANYA', text:'', auto:900, se:'se_steps',
              portrait:{ char:'ANYA', expr:'terrify', show:true } },
            ren('shock','禍魘！是從哪裡——'),
            { battle:'np_cemetery' },
            /* ══ 第一場打完（ver -671（-893 前用詞），Ray 交稿）══
               ⚠ 染色**打完就沒了**（進戰鬥時 `stopTint` 收掉）—— 這裡不重新上，
                 因為下一段的緊張是靠聲音與立繪撐的；要再上就寫一次 `tintHold`。 */
            /* ⚠ `np_cem1_won`（ver -1881）＝墓地第一戰打贏了 —— 「紫黑之爪戰後到這裡為止
               主角身上沒有伙伴」的終點（config.storyPartnerNone，鐵律 9：只有這一拍插）。 */
            Object.assign(ren('think','……憑空生出的禍魘，『永夜』以來第一次發生這種狀況。'), { flags:['np_cem1_won'] }),
            ren('write','其他地方是否也有這種異象……？'),
            ren('write','還是……'),
            any('desperate','……'),
            /* 高音版的吼叫（`se_nightmare_hp`：原音升 5 個半音，Ray 指定另存）。 */
            { speaker:'ANYA', text:'', auto:1100, se:'se_nightmare_hp',
              portrait:{ char:'ANYA', expr:'desperate', show:true } },
            /* ══ 這一聲結束後**立繪清空、夢魘娜塔莉進入**（ver -681，Ray 指定）══
               ⚠ 同一拍做兩件事：`hide` 把台上的人請下去、`portrait` 把她放上來 ——
                 分兩拍的話中間會有一格空台，讀起來是「大家不見了」而不是「她來了」。
               ⚠ 空台詞不出對話框（ver -327），而台上有人 ＝ 要**點一下**才過
                 （ver -628）—— 那一拍就是給玩家看清楚她的。
               ⚠ 立繪就是敵人那一張（`natalia_x`，見 speakers.js）。 */
            { speaker:'NATALIA_X', text:'',
              hide:['RENNA','NOUVELLE','ANYA','ANYA_X','GIRL','NATALIA'],
              /* `slowMs`（ver -740，Ray：「禍魘娜塔莉立繪彈出的速度要慢一點」）：
                 禍魘不是跑上台的，是**滲出來**的 —— 進場滑入由 450ms 放慢到 1400ms。 */
              portrait:{ char:'NATALIA_X', show:true, slowMs:1400 } },
            any('terrify','騙……騙人……'),
            any('terrify','娜塔莉……不要……'),
            { speaker:'PLAYER', blank:true },
            /* ⚠ 這兩拍是**同一句「……」講兩次**（Ray 的稿），不是重複貼上：
               她說不出話來，所以連兩拍都是省略號、表情一樣。 */
            ren('meltdown','……'),
            ren('meltdown','……'),
            ren('meltdowncry','我不行……'),
            ren('meltdowncry','這種的我真的不行！'),
            Object.assign(ren('scarejump','！！'), { se:'se_nightmare_hp' }),
            { battle:'np_nightmare' },
            /* ══ 禍魘娜塔莉戰打完（ver -671，Ray 交稿）══
               ⚠ 依等第的那五句在**結算頁**上（`script/evaluation.js` 的 `BY_BATTLE`），
                 不在這裡 —— 那是蕾娜的評價，S 那一句還帶好感 +5。 */
            /* ⚠ ver -739：這一段照 Ray 的修正稿逐句對過 —— thinking 那一句改字、
               「如果是這樣的話」拆成獨立一拍（表情沿用 thinking）、
               「沒事了」回 base（front）、「刻不容緩」換 command。 */
            Object.assign(ren('shock','剛剛那是……禍魘？'), { eventDate:'np_natalia' }),   // 娜塔莉戰打完的日子（ver -2112，蕾娜返回帝都那一段念的日期）
            { speaker:'PLAYER', blank:true },
            ren('surprised','不要嚇我啦！'),
            ren('upsetstare','真是……'),
            ren('think','特定人物形象的禍魘、還有疑似『聖徒化』的力量……'),
            any('silent','……'),
            ren('think','如果是這樣的話，那這一切……'),
            ren('evaluate','一定和這女孩脫不了關係。'),
            nou('run','對不起！'),
            nou('run','我來遲了嗎？'),
            /* `ren(null)` ＝回 base（Renna_SI_front）—— 稿上指定 front。 */
            ren(null,'沒事了。幸虧有他。'),
            ren('command','但是，我們得把這女孩帶回聖王廳。刻不容緩。'),
            nou('surprise','發生什麼事了？'),
            { speaker:'PLAYER', blank:true },
            nou('shock2','欸？'),
            any('silent','……'),
            ren('talkserious','就是那樣了，在禍事發生前盡快動身。'),
            nou('run','好、好！我去準備一下！'),
            ren('chase2','等一下！妳要去哪？'),
            { speaker:'PLAYER', blank:true },
            ren('tire','……真是善良的孩子呢。'),
            ren('lookdown','…………！'),
            ren('blush','那個……'),
            ren('blush','能扶我一下嗎？'),
            ren('die','我站不起來了……'),
            /* ══ 翌朝（ver -739，Ray：「在這一幕結束轉景後，先上透黑遮罩顯示日期
               時間…時間是早上八點」「黑色淡入淡出時間長點，三秒」）══════════
               ① 三秒淡黑＋清場（台上沒人，auto 才走得動——§6.5 的空演出拍）
               ② 時鐘推到**下一個** 08:00（＝隔天早上）
               ③ 情境卡報日期時刻 —— {DATE}/{TIME} 顯示那一刻才問時鐘，
                 玩家在墓地拖到半夜日期也不會騙人（鐵律 7）；三秒亮回，
                 卡疊在亮回來的畫面上，點一下收場。
               ⚠⚠ **改用翌日卡**（ver -928，Ray：「北泊出航送行前翌日三秒淡入出」）：
                 原本是情境卡只印日期時刻 —— 那讀起來是「現在幾點」，不是「換了一天」。
                 §6.5.3.9 的 `dayBreak` 就是為這件事做的（大字「翌日」＋小字完整日期、
                 黑透罩、點一下收掉才往下演），三秒黑照舊走既有的 `fadeOut/fadeIn:3000`
                 （鐵律 8：不要再造第二套慢黑幕）。
               ⚠ `clockToNext:8` 移到 `dayBreak` 那一拍：卡上那一行日期是**顯示的那一刻**
                 才問時鐘的，推完才印得出跳完之後的時間。
               接下來就是碼頭道別（`np_farewell`，由 gates 的 `np_depart` 帶過去）。 */
            { speaker:'PLAYER', text:'', auto:3200, fadeOut:3000,
              hide:['RENNA','NOUVELLE','ANYA'] },
            { speaker:'PLAYER', text:'', dayBreak:true, clockToNext:8 },
            /* ⚠⚠⚠ **這一拍以前是 `fadeIn:3000`，ver -1362 拿掉**（Ray：「娜塔莉戰後
               對話結束的轉景應該要**直接從碼頭開始，不要從墓地走過去**」）——
               翌日卡收掉之後它會先把畫面**在墓地**亮回來，玩家看一眼清晨的墓地，
               下一秒才被 `np_depart` 那道閘門帶去碼頭。那一眼就是「從墓地走過去」。
               ⚠⚠ 正解是**留著黑幕不掀**：淡入的擁有者是 `enter()`（§6.5.4
                 「淡出與淡入的擁有者是分開的」）—— 這一段只負責黑下去，
                 碼頭那一格擺好了自己會亮。兩邊都淡入就是兩段過場打架。
               ⚠ **這不是「又被改回來」**：-979 修的是另一件事（拿掉 `onMove`，
                 那時要抬腳走一步才被接走），那個修正現在還在。
                 這一拍是 -928 加的，在今天之前**一次都沒有被動過** ——
                 兩個 bug 長得像同一件事，各修各的。
               ⚠ 黑著結束是安全的：真的沒有人掀它時 `assertNoDarkOverlay`
                 會在導覽箭頭出來那一刻清掉並記一筆（§「暗罩守望」）。 */
          ] },
        ] },
      /* ══ 雜貨店（ver -655，Ray 交稿）══ 功能與帝都相同（買／賣）。
         ⚠ 那一句同時當**進場對白**與**「交談」鈕**的內容 —— 只寫一次（鐵律 7）。 */
      grocery:  { bg:'northport_grocery_bf', name:'北方泊地　雜貨街', kind:'grocery',
        exits:{ back:'east' },
        shop:'np_grocery', keeperWho:'SHOPKEEP_NP',
        hours:[8,17], closed:'櫥窗裡的燈熄了，門板上掛著「已打烊」。',
        lines: NP_GROCER_LINES, keeper: NP_GROCER_LINES,
        /* ══ 退燒藥＋蕾娜（ver -858，Ray 交稿）══ 安葬（np_burial_done）之後的
           自由探索：18:00 前走進雜貨店會撞見來買退燒藥的蕾娜（諾薇兒發燒——
           聖徒化的後遺症）。⚠ 兩段同一支旗（np_med）：第一段限 18:00 前
           （actDue 的 hourOfDay，-858 新增），過了 18:00 走第二段退路
           （店主照樣給藥、蕾娜已回旅店）—— 不然錯過時窗會卡住「該回去」那道門。
           ⚠ 沒寫表情的拍＝沿用原立繪（Ray：「沒寫立繪的地方就放原立繪」）。
           ⚠ 好感（+5/+5）記在最後一拍（演完才記，town 的 line.aff 慣例）。 */
        acts:[
          { flag:'np_med', need:'np_burial_done', hourOfDay:[0,18], lines:[
            { speaker:'PLAYER', blank:true },
            groN(null,'退燒藥是嗎？來，拿著。'),
            groN(null,'不用錢啦，都什麼時候了。'),
            ren('surprise','唉呀。好巧喔。'),
            ren('curious','我來買退燒藥，諾薇兒發燒一直降不下來。'),
            { speaker:'PLAYER', blank:true },
            ren('covermouth','雖然一臉兇相，但是很體貼呢。刮目相看囉。'),
            ren('ask','不過……她每次都會那樣嗎？'),
            /* 稿上的 lookaside ＝ 現有的 lookaway 那張。 */
            ren('lookaway','聖徒化之後。'),
            { speaker:'PLAYER', blank:true },
            ren('meltdown','是嗎……'),
            ren('meltdown','……'),
            { speaker:'PLAYER', blank:true },
            ren('upsetstare','……別看我這樣，我身體可是很好的。'),
            Object.assign(ren('bow','還是謝謝你啦。'), { aff:{ renna:5, nouvelle:5 } }),
          ] },
          { flag:'np_med', need:'np_burial_done', lines:[
            groN(null,'退燒藥是嗎？來，拿著。'),
            groN(null,'不用錢啦，都什麼時候了。'),
          ] },
        ] },
      /* 餐飲街：廢墟（ver -664）。 */
      tavern:   { bg:'northport_tavern_bf', name:'北方泊地　餐飲街',     exits:{ back:'east' },
        hours:[8,24], lateNight:true, closed:'椅子都翻上桌了。今晚的最後一輪早就結束。',   // ver -864，Ray：「酒吧都是24:00才關」
        acts:[ { flag:'np_tavern_seen', need:'np_day3_done', lines:[ any('sob','……') ] } ] },
      /* ══ 旅店（ver -656，Ray 交稿）══════════════════════════════════════
         「六點前直接走進旅店，只有蕾娜會亮燈」＋「一過六點……強制轉移」那一夜。
         ⚠⚠ **兩顆行動鈕都要有**（ver -659，Ray：「旅店還是要有獨自坐坐，回房睡覺
           也要有，但是點了會跳『現在不是睡覺的時候。』」）。
           · 獨自坐坐 → 照常消磨兩小時（那正是把時間推過六點的手段之一）。
           · 回房睡覺 → `noSleep` 擋回來（**鈕留著**，§6.5.5：藏起來玩家只會以為壞了）。
           ⚠ -656 曾經整組不給（怕睡覺一口氣跳到隔天把那一夜跳過去）——
             Ray 退回：正解是**擋在按下去那一刻**，不是把鈕拿掉。
         ⚠ 落點錨在**背景圖上的比例**（同帝都）：沙發椅背上緣／櫃台檯面上方。
           真正保證不撞到門欄與對話框的是 `inn.relayout()` 的夾。
         ⚠ `innRoster:['RENNA']` ＝門口只有她一扇（諾薇兒與安雅躺在房裡）。
           不寫的話會照這一章入隊的所有人開四扇門，而那三扇都沒有戲。
         ⚠ 敲門那一句是 Ray 的稿，一字不要動。 */
      inn: {
        bg:'northport_hotel_bf', name:'北方泊地　旅店', exits:{ back:'east' },
        inn:true,
        innSpots:{ sit:{ x:0.310, y:0.630 }, sleep:{ x:0.700, y:0.585 } },
        /* ⚠⚠ 睡覺**一律擋著**（ver -665，Ray：「那一夜演完之後不用睡，直接往下
           跑劇情到八點。因為沒畫夜間差分，現階段玩家跑出去夜遊也沒東西」）——
           那一夜演完就由閘門③把時鐘推到隔天八點，玩家沒有需要睡的時刻。
           ⚠ 鈕**還是要在**（§6.5.5：藏起來玩家只會以為壞了），用一句話擋回來。
           ⚠ 所以也不寫 `innWake` —— 這座城根本走不到「睡醒」那一步。 */
        noSleep:'現在不是睡覺的時候。',
        /* ══⚠⚠ 門的狀態（`innDoors`，由上往下取第一個 `need` 成立的）══
           · **第三天早上之後**（ver -666，Ray：「諾薇兒在隔天就會恢復正常旅店功能，
             但她會馬上離開去教堂，安雅則是亮燈，點她只會說『........』」）：
               蕾娜 亮（敲門走 `rennaAlt`）／諾薇兒 **不在房裡**（去了教堂）／
               安雅 亮，只回「........」。**沒有 `answerBy`** —— 各人回各人的。
           · **那一夜**（ver -659／-660）：蕾娜亮、諾薇兒與安雅**熄燈**，
             而且**都由蕾娜應門**（她們躺在房裡，門是蕾娜開的）。
           ⚠ 三種狀態不要混用：`out` ＝不在房裡（臉不畫）、`asleep` ＝人在但睡著
             （門在、燈熄、臉照畫）、亮＝正常。 */
        innDoors:[
          /* ⚠ ver -1881（Ray：「安雅在北泊劇情中尚未入隊，所以在離開北泊前不會出現旅店頭像」）
             —— 兩個狀態的 roster 都拿掉安雅。 */
          { need:'np_day3_done', roster:['RENNA','NOUVELLE'],
            out:['NOUVELLE'] },
          { roster:['RENNA','NOUVELLE'],
            asleep:['NOUVELLE'], answerBy:'RENNA' },
        ],
        innStage1:{ renna:'你一個大男人不方便吧？我來照顧她們兩個就好了。',
                    /* 第三天出發前敲她的門（ver -664，Ray 交稿）。⚠ **無立繪**。 */
                    rennaAlt:{ need:'np_day3_done', lines:[
                      { speaker:'RENNA', text:'怎麼了？這麼快就回來了？' },
                      { speaker:'RENNA', text:'先去吧，我等等去找你們。' },
                    ] } },
        /* 這一格不教（ver -659）：一次性說明在帝都的旅店已經教過了。 */
        innNoGuide:true,
        /* ══ 那一夜（ver -656，Ray 交稿）══════════════════════════════════
           由城上的閘門 ② 帶進來。⚠ 背景換成**房間**那一張（`Northport_Hotel_room_Night`，
           檔名自帶時段，不吃候選鏈），BGM 換 Entangle（Credit 已加）——
           兩者都是**持續狀態**，寫第一拍就好。
           ⚠ 安雅與諾薇兒那兩句「……」**無立繪**（Ray 標的）：她們睡著了，
             `show:false` ＝不上台；蕾娜留在台上（她在講話之外的每一拍都在場）。
           ⚠ 站位不必覆寫：台上只有蕾娜一個人。 */
        acts:[
          /* `goto`（ver -2135，Ray：「這一段不在北泊，在另一個地方，來回要過預載頁」）：演完經讀取頁去卡耶爾山谷演碎片 02，
             那邊演完再經讀取頁回這間旅店 —— 閘門 ③ 照舊在回來那一刻把時鐘推到隔天 8:00、升 S3。 */
          { flag:'np_night_done', need:'np_night', goto:'@canyon:entry', lines:[
            { speaker:'RENNA', text:'結束了嗎？', bgm:'entangle',
              bg:'northport_hotel_room_night',
              portrait:{ char:'RENNA', expr:'ask', show:true } },
            { speaker:'PLAYER', blank:true },
            ren(null,'別擔心，兩個人都沒事。睡著了。'),
            { speaker:'ANYA',     text:'……', portrait:{ char:'ANYA',     show:false } },
            { speaker:'NOUVELLE', text:'……', portrait:{ char:'NOUVELLE', show:false } },
            ren(null,'你也早點休息吧。'),
            { speaker:'PLAYER', blank:true },
            ren('ask','你是說……今天的敵人？'),
            ren('think','確實有點不自然。'),
            ren('think','當我們看到祂的瞬間，大腦就已經接受祂「存在」的事實了。'),
            ren('think','連「為什麼」都沒去想。'),
            ren('think','理所當然地就好像……在夢中一樣。'),
            { speaker:'PLAYER', blank:true },
            ren('ask','你們......HUND過去所討伐的禍魘，有類似的狀況嗎？'),
            { speaker:'PLAYER', blank:true },
            ren('think','果然......過去我們所認知的禍魘都是「永夜」發生的那一天出現的。'),
            { speaker:'RENNA', text:'像今天一樣，從虛空中出現的話......', portrait:{ char:'RENNA', expr:'think', show:true } },
            { speaker:'PLAYER', blank:true },
            ren('talkwork','我不確定你的層級能否接觸這個情報，還是先打住吧。'),
            ren('stare','別擺出那種表情嘛，我們團長也是很嚴格的。'),
            ren('write','把那女孩帶回聖王廳，現在也只能這麼辦了。'),
            ren('stare','早點休息吧，辛苦你囉。'),
            /* ver -858（Ray：「三秒淡入黑」）：同教堂→娜塔莉的 slowFade 拍。 */
            { speaker:'PLAYER', text:'', auto:3200, fadeOut:3000,
              hide:['RENNA','NOUVELLE','ANYA'], flags:['frag02_go'] },   // frag02_go：碎片 02 的夢境入口（ver -2136，只有這裡插；卡耶爾那一段只認它）
            /* 睡覺音＋長黑幕（ver -2138，Ray：「進卡耶爾山谷前先放睡覺音樂、長黑幕」）—— 睡覺音約 10 秒，播完才過讀取頁。 */
            { speaker:'PLAYER', text:'', se:'se_sleep', bgm:null, auto:10500 },   // bgm:null：睡覺音一響、當前曲子就淡出（ver -2151）
          ] },
          /* ══ 第三天早上八點（ver -664，Ray 交稿）══════════════════════════
             ⚠ 「如果聽不懂的話也沒關係，先跟我們回聖王廳吧？」是**諾薇兒**
               （ver -665，Ray：「改回諾薇兒，是我放錯了」）—— 稿上那個
               `Renna_SI_smile` 是貼錯的。⚠ 表情是**我挑的**（`happy`）：
               Ray 只指定了說話的人。
             ⚠⚠ **不覆寫站位**：這一幕三個人同台，而本位就已經分開了 ——
               蕾娜左、諾薇兒左、安雅右。蕾娜與諾薇兒共用左槽，第三個人上場時
               由引擎抽牌輪轉（§6.5）。⚠ 這裡**不可以**把諾薇兒指到右：
               安雅本位就在右，兩個人擠同一槽會每換一句就換一次人。 */
          { flag:'np_day3_done', darkStart:true, need:'np_day3', lines:[   // darkStart：從夢裡回來直接黑著進「翌日」（ver -2142）
            /* ⚠⚠ **這一拍落一個檢查點**（ver -687，Ray：「劇情戰戰敗是回捲至上一段
               劇情，以這一段來說就是回捲到蕾娜問話」）—— 純對白的段落引擎不再自動
               落點（-687），所以這一段自己宣告：**它就是這一天的起點**。
               ⚠ 落在**第一拍**（旗標還沒記）：讀回來這一幕會重演，
                 好感、碼頭大道的請求、教堂那一段也跟著回到還沒發生。 */
            /* ver -858（Ray：「黑色遮罩：翌日」）：情境卡開場；檢查點跟著搬到
               這一天的第一拍（回捲回來整天重演，語意不變）。 */
            /* ⚠ fadeIn 與那一夜收尾的 fadeOut **成對**（同教堂→娜塔莉的 slowFade 對）：
               黑幕（storyFade）是跨段的持續狀態，沒有這一拍就一路黑到天亮之後。 */
            /* ver -2155（Ray：「把夢境後的翌日改成日期時間與地點北方泊地」）：大字地點＋小字完整日期時刻（`dayBreak` 的字卡，黑透罩、點掉才往下）。 */
            { speaker:'NARRATION', dayBreak:'北方泊地', checkpoint:true, fadeIn:3000 },
            ren('talkwork','薩梅爾的標準語，妳聽得懂的吧？'),
            any('silent','……'),
            /* 無台詞的立繪拍（換表情）：台上有人 → 要點一下才過（ver -628）。 */
            { speaker:'RENNA', text:'', portrait:{ char:'RENNA', expr:'tire', show:true } },
            nou('happy','如果聽不懂的話也沒關係，先跟我們回聖王廳吧？'),
            any('talk','聖王……廳？'),
            nou('surprise','說話了！'),
            any('talk','那裡……靠近帝都嗎？'),
            ren('evaluateclosemouth','……'),
            ren('evaluate','蠻近的。'),
            ren('evaluate','妳有事要去帝都嗎？'),
            any('talk','沒有……'),
            ren('evaluateclosemouth','……'),
            ren('evaluate','那就和我們走一趟吧。'),
            any('talk','……好。'),
            nou('shock2','竟然乾脆地答應了？'),
            nou('awkward','這孩子，戒心到底算高還是低呢？'),
            ren('talkserious','當事人願意就好說了。等船整備好了就出發吧。'),
            nou('runserious','等等，我先去戰地醫院幫忙！'),
            ren('reach','啊。'),
            ren('upsetstare','真是的。'),
            ren('ask','兩點要回碼頭大道，麻煩你再轉達她囉。'),
            ren('ask','我還有些報告要寫。'),
          ] },
        ],
        /* ══ 點擊離開旅店時（ver -664，Ray 交稿）══
           ⚠ 這是 `onLeave` 不是 `acts`：那一段的語意就是「你要走了」——
             按下移動的那一刻先演完，演完才走（見 modules/town.js 的 `leaveDue`）。 */
        onLeave:{ flag:'np_anya_join', need:'np_day3_done', lines:[
          any('silent','……'),
          { speaker:'RENNA', text:'？', portrait:{ char:'RENNA', show:true } },
          ren('ask','看起來是想跟你一起去的樣子呢。'),
          { speaker:'PLAYER', blank:true },
          ren('evaluateclosemouth','嗯……'),
          ren('smile','沒關係。好好保護她喔。'),
        ] },
      },
    },
  },
  /* ══════════════════════════════════════════════════════════════════════
     夏爾村（Shinier Village，ver -757）—— 索菈娜的故鄉，stage5 湖上甲板之後
     一行人被帶進來修舵的村子。
     ⚠ 節點與連線的唯一真相＝ `reference/ShinierVillage.png`；
       戰鬥探索版（末端只留五個）＝ `reference/ShinierVillageBattle.png`。
     ⚠ 背景檔名對照 `resources/background/_shinier_spec.md`（美術產圖中，
       16/39 已交 —— 缺圖的節點載不到就是空背景，交到就自動出現，骨架不必再動）。
     ⚠ **這裡只有骨架**：進場對白／店家／路人語／段落全部等 Ray 的稿。
     ══════════════════════════════════════════════════════════════════════ */
  shinier: {
    name: '夏爾村',
    visitEarly: { flag:'sv_visited_early', beforeStage:4 },   // 主線抵達（S4）之前來過 —— sv_arrive「之前我們好像來過」分歧讀它（ver -858）
    storyStages:[4,9],   // ver -1739 章節窗：窗外這座城的劇情一律不觸發（modules/town.js 的 storyWindow）
    entry: 'plaza',
    /* ⚠ 夏爾村也給 0（ver -913）：Ray 的原話是「大城市 mist 都是 0」，村子他沒點名 ——
       這裡照「有人帶路的落腳處」比照辦理（同森林 mist:0 的理由：索菈娜是本地人）。
       要改成走過才亮，把這一列拿掉就是預設值。 */
    mist: 0,
    /* ══ 槍棺地圖（ver -916）══ 美術照 `resources/map/_layout_shinier.png` 畫的
       （那張佈局圖是 `tools/map_layout.py` 從**這一份資料**讀出來的，所以圖與遊戲
       不會走鐘）。`spots`＝各節點的墨點在圖上的比例座標。
       ⚠⚠ **座標是量出來的**：唯一來源是美術跑 `tools/citycheck.py` 產出的
         `resources/map/_spots_shinier.json`，這裡照抄 —— 不要用眼睛在圖上估。
       ⚠⚠ 抄完**驗過方向**：每一條出口的方向必須等於兩顆墨點的相對位置
         （`left` 的鄰居真的在左邊…），13 格全部過 —— 不然小地圖會與畫面上的箭頭矛盾。
       ⚠ 這座城 `mist:0`（大城市全開，見上面那一列）：每一格一開圖就看得到，
         沒有迷霧幫忙遮，所以墨點對齊要比荒野那幾張嚴。
       ⚠ 圖上還有一顆 `Forest`（往夏爾森林的跨圖出口）—— 它**不是這張圖的節點**，
         所以 `spots` 裡沒有它（同神殿那張的 `Entrance`）。 */
    map: {
      img: 'resources/map/map_shinier.webp',
      spots: {
        plaza:[0.500, 0.621], north:[0.500, 0.326], west:[0.233, 0.618],
        east:[0.744, 0.620], lakeside:[0.499, 0.151], chief:[0.336, 0.337],
        altar:[0.635, 0.325], wild:[0.233, 0.441], workshop:[0.116, 0.624],
        hunter:[0.235, 0.816], sorahome:[0.743, 0.483], grocery:[0.746, 0.833],
        restaurant:[0.871, 0.622],
      },
    },
    /* 村的曲子＝Whistling Winds（ver -772，Ray：「轉景：夏爾村剝製廣場
       BGM Peritune_Whistling_Winds_loop」）——湖上戰後的 bgmAfter 也是它，
       進村無縫接續。-757 的 misty 暫代退場。 */
    bgm: 'whistling',
    /* ══⚠⚠ 出港位（ver -956 加、**ver -1105 移除**）══
       Ray：「從夏爾村升空時，要在夏爾村正上方升空，所有地圖都一樣」——
       起飛位置不再逐城手寫，一律取那座城在飛行頁 `SETTLEMENTS` 上的座標。
       ⚠ -956 那個「從夏爾村出航卻在帝都起飛」的舊坑由**傳城鎮鑰匙**解掉了
         （main.js 的 sailOut；查不到會在 console 吭一聲）。 */
    /* 主線帶進來的村子：預設劇情探索（同北方泊地，女角不排外出）。
       要開放自由探索＝那一段 act 寫 `endStoryExplore:true`（旗 free_explore_shinier）。 */
    storyExplore: true,
    /* ══ 戰鬥探索（村內戰，ver -802，Ray 交稿）══
       末端**只留祭壇與野外**（Ray：「末端地圖除了祭壇都不可進」＋「打到野外為止，
       野外也開放進入」）——其餘末端（湖畔／村長家／索菈娜家／工坊／獵人小屋／
       雜貨街／餐廳）在圍城期間一律收起；連接場景（廣場／北／西／東）照引擎規矩開著。
       ⚠ 收尾格＝野外（`sv_wild` 的 sessionEnd）：打贏它 → 那一段 `safehouse:true`
         插上 `safehouse_shinier`，`siegeOn()` 收場、末端全開、野外變成一般末端
         （它的 `up:@shinier_forest` 仍由 `shinier_forest_ok` 鎖著）。
       ⚠ `shinier_siege` 由 `sorahome` 的 `onLeave` 插（踏出家門那一刻，見下）。
       ⚠ 曲子＝警鐘後的 `warhorn`（那一夜的 bgm，無縫接續）；野外清掉就換回村的
         `whistling`（`bgmUntil`，同北泊 crisis→Suspense6 的作法）。 */
    siege: { from:'shinier_siege', keep:['altar','wild'],
             bgm:'warhorn', bgmUntil:'sv_clear_wild' },
    /* ══ 18:00 強制回索菈娜的家（ver -772，Ray：「18:00 後玩家未回到索菈娜的家，
       諾薇兒會來找玩家，強制移動」）══ 同北泊閘門那一套（clockGate）。
       ⚠ 諾薇兒那一句是**我寫的**（Ray 只寫了「諾薇兒會來找玩家」）。 */
    gates: [
      /* ⚠ 18:00 的 band 是 Dusk（ver -786）——索拉娜家補上 `Shinier_soranahouse_dusk`
         之後，band 系統在這個時段自然挑到黃昏圖（Dusk→Day→night 的候選鏈）。
         ⚠⚠ **強制回家時把時鐘定在晚上七點**（ver -805，Ray：「據情強制回到索拉娜家時，
           時間強制為晚上七點」）：`clockTo:19` ＝ advanceToNextHour(19)，觸發點在剛過
           18:00，所以是**當天 19:00**（clockGate 在演台詞/轉場之前先推）。 */
      /* ⚠ ver -1060（Ray：「夏爾村改成 17:00 諾薇兒會來喊人，原 18:00」）——
         推到的時刻跟著往前一小時（19:00 → 18:00），保持「喊完就過一小時」。 */
      /* ⚠⚠ ver -1881（Ray：「夏爾村圍城戰劇情固定在 19:00 開始，若回索菈娜家的時間超過
         19:00 則以當下時間開始，若已經超過夜間時間則改為 19:00 開始」）——
         `clockToday:19` ＝推到今天 19:00、已經過了就不動（不倒轉）；凌晨（夜間之後）
         「今天的 19:00」還在前面，所以推到 19:00。取代原本的 `clockTo:18`。 */
      { flag:'sv_evening', need:'sv_arrive', hourOfDay:17, clockToday:19,
        goto:'sorahome', enterAgain:true, stage:5,   // 回到索拉娜小屋後的劇情＝S5（-857 重編號；原 -821 的 S6）
        lines:[ nou('front','找到你了！大家都在索菈娜家等著喔。') ] },
      /* ══ 翌日 06:00（ver -870，Ray 的森林行稿：「三秒黑淡入淡出　翌日（黑透遮罩）
         背景：索拉娜家，06:00」）══ 獸骸夜戰那一段（sv_clear_wild）演完就跳到
         隔天清晨、人在索菈娜家 —— 晨戲掛在 sorahome 的 acts（need 這支旗）。
         ⚠ 「三秒黑」目前走 forceGo 的標準黑幕（~1s）——要真的 3 秒再跟 Ray 調。 */
      { flag:'sv_forest_morning', need:'sv_clear_wild', clockTo:6,
        goto:'sorahome', enterAgain:true },
      /* ══ Stage 8：逛太久就被抓去餐廳（ver -953，Ray：「超過一小時仍沒有去餐廳」
         →「不要那麼麻煩，移動六次就是一小時，第七次就出肚子餓劇情」）══
         ⚠ `afterMoves:6` ＝**這個閘門變成可觸發之後**又走了六步，第七步發動
           （走一步 10 分鐘）。計數是記憶體變數、不進存檔 —— 見 town.js 的 stageGate。
         ⚠⚠ **ver -1095 更正**：原本這裡寫「玩家自己走去餐廳的話這道閘門就再也
           不成立」—— 那是錯的。它的條件從頭到尾都還成立，只是玩家沒有機會走六步；
           真正擋住它的是「沒有自由探索」這個副作用，而那在 -1093 之後就沒有了。
           退場條件現在明寫成 `skipIf:'sv_s8_dine'`（見下）。 */
      /* ⚠⚠ `skipIf:'sv_s8_dine'`（ver -1095，Ray：「諾薇兒肚子餓在 stage9 又發生
         一次」）：玩家自己走去餐廳的話這一道**從來沒被觸發過，所以一直 armed**
         —— 上面那段註解說的「就再也不成立」是錯的，它只是**沒有地方走六步**。
         -1093 讓科爾文那一段演完就開放自由探索之後，六步湊得出來了，於是它在
         Stage9 又演了一次。飯都吃過了就該退休，這才是它真正的終點。 */
      /* ⚠ ver -2258：「快餓扁啦」改成**一往村外走就觸發**（Ray），搬到野外那一格的 `lock`（見 nodes.wild）。 */
      /* ══ Stage 8：餐廳那一段演完 → 換場到索菈娜家（稿上的「索菈娜家。」）══
         ⚠ 沒有台詞 ＝ 直接淡入淡出搬過去（`forceGo`），第三段的 acts 接手。
         ⚠ `clockGate()` 在**對白演完之後**才判（見 town.js 的 runArrival），
           所以這一道會緊接著餐廳那一段收尾發動，不必等玩家再走一步。 */
      { flag:'sv_s8_to_home', need:'sv_s8_dine', goto:'sorahome', enterAgain:true },
    ],
    nodes: {
      /* ── 樞紐：剝製廣場 ──「離開」＝下方出口（sail 那一套；舵還沒修好，
         旗 `shinier_leave_ok` 由修舵那一段劇情立，日後接大地圖）。 */
      plaza: { bg:'shinier_plaza', name:'夏爾村　剝製廣場',
        exits:{ up:'north', left:'west', right:'east' },
        /* ⚠ S5 出不了港：`shinier_leave_ok` 由「修舵」那一段劇情立（稿還沒到，所以
           現在誰都沒插＝一律擋，正是 Ray 要的「劇情船還沒修好」）。⚠ `blocked` 是
           **行物件陣列**（走 playAdhoc）不是字串——字串會在 `.map` 崩。NARRATION＝旁白，
           名字欄空（主角自己的念頭）。 */
        /* ══⚠⚠ **「船沒修好」只在一段窗口內擋**（ver -925，Ray：「stage4 前可自由
           進出夏爾村，不會跳船沒修好不能離開」「stage7 結束後夏爾村就恢復自由進出」）══
           · `blockFrom:4`  —— S4 之前是玩家自己亂飛進來的空村，那條劇情線還沒開始，
             跳「舵還沒修好」是在講一件還沒發生的事。
           · `blockUntil:'sr_altar'` —— 神殿深部祭壇那一段（＝stage7 的最後一段）
             演完就解除。⚠ 用**那一段自己的旗**不另立一支「stage7 結束了」
             （鐵律 9：答得出誰插的才是旗；那一段演完就是它）。
           ⚠ `flag:'shinier_leave_ok'`（修舵那一段立）照舊 —— 窗口內仍然是它說了算，
             日後 Ray 的修舵稿到了就是正規的解法。 */
        /* ⚠ ver -2258（Ray：「夏爾村任務中不可出航，到柯爾文事件後才可以出航」）：解除點由 `sr_altar` 延到 `sv_s8_corvin`
           （索菈娜家那一段科爾文來訪演完）。 */
        sail:{ flag:'shinier_leave_ok', blockFrom:4, blockUntil:'sv_s8_corvin', blocked:[
          { speaker:'NARRATION', text:'（舵還沒修好，現在還離不開夏爾村。）' } ] },
        /* ══ 抵達（ver -772，Ray 交稿）══ 湖上甲板 thenTown 進來的第一段。
           站位：索菈娜／安雅本位右，蕾娜整幕改左（同湖上甲板，§6.5）。
           ⚠ 最後一句稿上標 `Sorana_SI_think` 但說話的是**蕾娜** —— 判讀為筆誤，
             用她自己的 thinking；要照稿改回跟我說。 */
        /* ⚠ ver -859（Ray：「stage4 以前夏爾村不會出現索拉娜」）：加 fromStage:4 ——
           早訪（stage<4，玩家自己亂飛進來的空村）不演這段索菈娜帶路的歡迎戲。 */
        acts:[ { flag:'sv_arrive', fromStage:4, sides:{ RENNA:'L' }, lines:[
          sor('front','歡迎！這就是夏爾村囉！'),
          any('nervous','……'),
          sor('smirk','森住民那麼稀奇嗎？'),
          nou('explain','不是啦！她是紫月那邊的人，可能比較少見到吧？'),
          sor('amaze','嚄——'),
          sor('lauaghbig','我想說這傢伙怎麼看得眼睛都快掉出來了！哈哈哈！'),
          any('die',''),
          ren('die','妳也不擅長這種的吧……我懂。'),
          sor('side','不論如何，先到我家去吧，應該睡得下所有人。'),
          { speaker:'PLAYER', blank:true },
          sor('side','不用那麼客氣啦，睡船上很危險的。'),
          sor('remind','這附近偶爾有魔獸出沒，待在村子裡安全點。'),
          ren('shock','魔獸？難道是……禍魘？'),
          sor('think','好像也有人這麼叫，外地來的學者什麼的。'),
          ren('think','……妳說這裡是夏爾村？'),
          sor('smile','嗯啊。'),
          /* ver -858（Ray：「若在 stage5 前曾進入過夏爾村」）：早訪過（sv_visited_early，
             town.open 在 S4 前踏進來就插）才演這兩拍。 */
          Object.assign(nou('whisper','之前我們好像來過。'), { onlyIf:'sv_visited_early' }),
          Object.assign(ren('upsetstare','那是某個人不按路線亂飛，現在我也不知道這是哪。'),
                        { onlyIf:'sv_visited_early' }),
          ren('ask','聖王廳大概在哪個方向？多遠呢？'),
          sor('lauaghbig','那種事我哪知道啦。'),
          ren('die','是我不該問……'),
          sor('lauaghbig','反正，船一時半刻也修不好，先安頓下來比較重要吧。'),
          nou('awkward','也是，今天實在是太辛苦了。'),
          ren('askserious','但是……'),
          any('silent',''),
          ren('think','希望我是錯的吧。'),
        ] },
        /* 廣場（樞紐）在圍城期間也是一場（ver -802（-893 前用詞））：`sv_arrive` 早就演過，這時輪到
           戰鬥拍。 */
        { flag:'sv_clear_plaza', need:'shinier_siege', lines:[ { battle:'sv_beast' } ] } ],
        /* ══⚠⚠ 離村（ver -1103，Ray 交稿；Ray：「還有，出村時的劇情還沒做嗎？」）══
           「選擇離開夏爾村時，村子入口」＝**只有出航那一個出口**才演
           （`sailOnly:true`，見 modules/town.js 的 `leaveDue`）—— 走去北側不算離村。
           ⚠ `need:'sv_s9_order'` ＝聖皇諭令那一幕演完（Stage 9 的第一段）才有這一場；
             `flag` 演完才記（同所有城鎮段落），所以中途打斷還會再演。
           ⚠ 站位不覆寫：諾薇兒與蕾娜本位左、索菈娜與安雅本位右（speakers.js），
             同側換人走既有的抽牌輪轉（§6.5）。
           ⚠ 「安：驚」＝**只有立繪沒有台詞**的演出拍（台上有人 → 點擊推進，§6.5 -628）。
           ⚠ 收尾那一拍是稿上的「三秒轉場」：三秒淡黑＋清場，黑幕之下接出航
             （飛行畫面自己會把黑幕收掉）。
           ⚠⚠ **索菈娜入隊**目前只由這支旗代表（`sv_s9_leave`）—— 飛行段那一串
             （兩個教學＋三系統解鎖）還沒接，接的時候讀它。 */
        onLeave:{ flag:'sv_s9_leave', need:'sv_s9_order', sailOnly:true, lines:[
          /* ver -2191 Ray 改稿。 */
          nou('front','真是個不錯的村子呢。'),
          ren('watch','是啊。將來有機會的話——'),
          Object.assign(sor('wave','喂——'), { se:'se_steps' }),   // （跑步聲）
          nou('surprise','索菈娜小姐？'),
          ren('bow','叨擾那麼久，怎麼還好意思勞您遠送……'),
          sor('side','遠送？我是要跟你們一起走啊！'),
          ren('shockopen','什……'),
          any('surprise',''),                                   // 安：驚
          sor('remind','一個舵手就想操作三桅陸浮船，你們也太小看航海了吧？'),
          ren('shockcalm','本來只是短期任務所以……'),
          sor('smirk','所、以、說，'),
          sor('idea','帶上我吧？森住民可是天生的帆手喔！'),
          nou('surprise','欸——？'),
          ren('shockcalm','……'),
          ren('coldstare','妳的動機不純吧？'),
          sor('laugh','嘿嘿、我也想出去看看嘛！'),
          sor('smile','跟著你們，好像很好玩。'),
          ren('think','反正本來就要再招募……'),
          ren('invite','那好吧。薪資照三等海員的價格給妳。'),
          sor('excite','真的？好耶！'),
          ren('remind','但是！'),
          ren('remindsmile','不可以襲擊我們的神父喔。'),
          sor('lookaway','喔……好吧。'),
          nou('shock','答應得真爽快耶。'),
          sor('tease','如果是他來襲擊我就沒問題囉？'),
          ren('coldstare',''),
          nou('angry',''),
          any('scare',''),
          { speaker:'PLAYER', blank:true },                      // （看我幹嘛？）
          ren('sighsweat','哈……總覺得我一定會後悔。'),
          { speaker:'PLAYER', text:'', auto:3200, fadeOut:3000,
            hide:['RENNA','NOUVELLE','ANYA','SORANA'] },
        ] } },
      /* ── 三個支點 ── */
      /* 三個連接格在圍城期間各一場（`sv_beast` 怪池，抽不重覆的一隻，ver -802（-893 前用詞））。
         ⚠ 旗**打贏才記**（同城鎮戰通則）—— 打輸回頭再走一次還會遇到。 */
      north: { bg:'shinier_north', name:'夏爾村　北側',
        exits:{ up:'lakeside', left:'chief', right:'altar', down:'plaza' },
        acts:[ { flag:'sv_clear_north', need:'shinier_siege', lines:[ { battle:'sv_beast' } ] } ] },
      west:  { bg:'shinier_west', name:'夏爾村　西側',
        /* ver -788：左進（plaza 左→west）→右出。plaza 挪到 right、hunter 移到 down。 */
        exits:{ up:'wild', left:'workshop', right:'plaza', down:'hunter' },
        acts:[ { flag:'sv_clear_west', need:'shinier_siege', lines:[ { battle:'sv_beast' } ] } ] },
      east:  { bg:'shinier_east', name:'夏爾村　東側',
        /* ver -788：右進（plaza 右→east）→左出。plaza 挪到 left、grocery 移到 down。 */
        exits:{ up:'sorahome', left:'plaza', right:'restaurant', down:'grocery' },
        acts:[ { flag:'sv_clear_east', need:'shinier_siege', lines:[ { battle:'sv_beast' } ] } ] },
      /* ── 末端（北） ── */
      lakeside: { bg:'shinier_lakeside', name:'夏爾村　湖畔',   exits:{ back:'north' } },
      chief:    { bg:'shinier_chiefhouse', name:'夏爾村　村長的家', exits:{ back:'north' },
        /* ══ S5 前的早訪（ver -858，Ray 交稿）══ 村長在家：森住民聚落的由來
           （逃亡奴隸）＋警告別進森林（魔獸）。蕾娜兩句照稿；村長台詞是我
           照 Ray 給的方向寫的。untilStage:5 ＝ 到了夏爾村章就讓位給主線段。 */
        /* ══ 村長家（ver -859 重整，Ray 交稿）══ 三段，actDue 由上往下取第一個成立：
           · **早訪**（stage<4，untilStage:4）：森住民由來＋**魔獸警告**＋蕾娜起疑。
           · **正式初入**（stage>=4，need sv_arrive）：先蕾娜借電報事件（flag 只演一次）。
           · **正式再入**（電報演過後）：村長談話 —— 森住民由來，**不提魔獸**
             （Ray：「stage4 後的村長不會提魔獸」；那時魔獸已在早訪或劇情裡交代過）。 */
        acts:[
          { flag:'sv_chief_met', untilStage:4, lines:[
            chf(null,'外地來的客人？稀奇稀奇。'),
            chf(null,'這裡是森住民的聚落。最早以前，是逃亡的奴隸們建立起來的。'),
            chf(null,'大家逃到這片森林邊上，靠山吃山，就這麼一代代過下來了。'),
            chf(null,'不過啊——你們可別輕易踏進森林。有魔獸出沒。'),
            ren('ask','魔獸……？'),
            ren('think','看來之後有必要調查一下呢。'),
          ] },
          /* 正式初入：蕾娜借電報事件（ver -772 的電報機，-859 加 flag＋fromStage:4）。 */
          { flag:'sv_telegram_done', need:'sv_arrive', fromStage:4, until:'sv_evening', lines:[
            ren('talkwork','村長借我用電報機。得把這幾天的事回報聖王廳才行。'),
            ren('write','你先去忙吧，我把報告送完就回索菈娜家。'),
          ] },
          /* 正式再入：村長談話（不提魔獸）。無 flag＝每次再訪都在，收在傍晚閘門。 */
          { need:'sv_telegram_done', fromStage:4, until:'sv_evening', lines:[
            chf(null,'哦，是聖王廳的客人。索菈娜那丫頭給你們添麻煩了吧？'),
            chf(null,'這裡是森住民的聚落，最早是逃亡的奴隸建起來的。'),
            chf(null,'大家逃到森林邊上，靠山吃山，一代代過下來。'),
            chf(null,'難得有客人上門。安心住下吧。'),
          ] },
        ] },
      /* 祭壇＝圍城期間唯一走得進去的末端之一（另一個是野外）。這一格是「最硬的
         一般格」（`sv_altar`＝聖骨獸，數值同 np_boss）—— **不是**收尾格，打不打隨
         玩家（走西側直接到野外可跳過；ver -802）。 */
      altar:    { bg:'shinier_altar',   name:'夏爾村　祭壇',   exits:{ back:'north' },   // ver -786：祭壇圖已交（day/dd/night）
        acts:[ { flag:'sv_clear_altar', need:'shinier_siege', lines:[ { battle:'sv_altar' } ] } ] },
      /* ── 末端（西） ── */
      /* 野外＝**夏爾森林的入口**（ver -758，Ray：「野外是森林地圖」）：
         往上走就換到 shinier_forest 那張圖（跨地圖出口，modules/town.js 的 @ 語法）。 */
      wild:     { bg:'shinier_wilds',    name:'夏爾村　野外',
        exits:{ back:'west', up:'@shinier_forest' },
        /* ══ 餓扁（ver -2258，Ray：「諾的餓扁台詞一旦出村就要觸發 強制移轉至餐廳」）══
           S8 回到夏爾村（`sv_s8_home`）之後、餐廳那一段（`sv_s8_dine`）之前，往森林走就被拉去餐廳。
           ⚠ 村子另一個出口（廣場出航）這段期間本來就鎖著（`sail.blockUntil:'sv_s8_corvin'`）。 */
        lock:{ '@shinier_forest':{ need:'sv_s8_home', until:'sv_s8_dine', flag:'sv_s8_hungry', goto:'restaurant',
          lines:[ Object.assign(nou('hungry',''), { se:'se_tummy' }),
                  sor('surprise','哇！別亂逛了，諾薇兒快餓扁啦！'),
                  nou('lookaway','') ] } },
        /* ══ 圍城的**收尾格**（ver -802，Ray：「打到野外為止，野外也開放進入」）══
           `sv_wild`＝熊骸（`sessionEnd`＝打贏它才閉棺、資源回滿、結算）。
           `safehouse:true`＝這一段演完（＝打贏）插上 `safehouse_shinier`，`siegeOn()`
           收場：末端全開、野外從此是一般末端（它的森林出口仍由下面的 `lock` 鎖著）。
           ⚠ Ray 沒給打完的收尾對白（稿到「要上了」為止）——結算頁的蕾娜評價即收束；
             要補一段戰後對白再說。 */
        acts:[ { flag:'sv_clear_wild', need:'shinier_siege', safehouse:true,
                 sides:{ RENNA:'L' },   // 台上有安雅 → 蕾娜放左（§6.5 站位原則）
                 lines:[ { battle:'sv_wild' },
          /* ══ 戰後對白（ver -842，Ray 交稿，一字未改；「戰鬥結束，bgm 恢復村落
             bgm，原地展開對話」）══ 第一拍帶 bgm:'whistling'（村落那一首）。
             ⚠ 稿上「確實，這次是從村子外面跑進來的」那一句標了 Sorana_SI_think，
               說話者卻是蕾 —— 視為筆誤，暫用 talkwork（Ray 要換再說）。
             ⚠ T1/T2 的拍走 textByTier／exprByTier（門檻不是等於，§6.5）。 */
          Object.assign(ren('write','別怨我，搭檔無法聖徒化的話我也給不了什麼評價啊。'), { bgm:'whistling' }),
          ren('ask','不過……輕易就把那種數量的禍魘給擊敗，森住民的戰鬥力真的令人畏懼。'),
          nou('shock','既然那麼強，為什麼大家還那麼緊張呀？'),
          vil(null,'可惡......又是一堆屍體！'),
          vil3(null,'所以我才討厭獸骸型的嘛！'),
          chf(null,'別囉唆了，天亮前清掉！不然會發臭的！'),
          nou('awkward',''),
          ren('die','這裡的所有事我都搞不懂......'),
          ren('talkwork','不過……總感覺不像毫無瓜葛呢。'),
          any('silent','……'),
          nou('talk','也不一定是那樣吧……跟上次的，好像不太一樣。'),
          ren('talkwork','確實，這次是從村子外面跑進來的，但是——'),
          sor('tire','唉——又是南面那個遺蹟，沒完沒了！'),
          sor('tire','這個月都第三次了。'),
          nou('talk','這個月？'),
          ren('evaluateclosemouth','……'),
          ren('evaluate','這個狀況很久了嗎？'),
          sor('think','一兩年有了吧？'),
          ren('pause','！！'),
          ren('talkserious','也就是說，『永夜』以來這個村子一直被禍魘襲擊？'),
          sor('talk','永夜是啥我不曉得，不過那些東西也算不上什麼威脅。'),
          sor('idea','只要不是睡覺時間來，大家都不介意陪牠們玩玩。'),
          sor('embarrass','就是屍體很麻煩。'),
          ren('shockcalm','森住民……真是強得豈有此理。'),
          sor('think','所以當初才被你們從綠月抓來當奴隸嘛。'),
          nou('shock','！！'),
          ren('lookaway','！！'),
          sor('surprise',''),
          sor('embarrass','開玩笑、開玩笑的啦！'),
          sor('tease','都我祖奶奶那一輩的事了，誰還記得呀！'),
          ren('die','……'),
          ren('ask','不過，妳剛剛提到的遺蹟……知道名字嗎？'),
          sor('think','好像叫木雅克神殿吧？之前那個學者說的。'),
          ren('shockcalm','木雅克神殿！'),
          ren('think','原來我們掉到這裡來了......那表示離聖王廳不遠。'),
          nou('surprise','蕾娜小姐知道這個地方？'),
          ren('lookaway','......'),
          ren('lookawaytalk','『永夜』發生不久，聖王廳就接獲禍魘在此地頻繁出沒的報告。'),
          ren('ask','當時全大陸都還搞不清楚怎麼回事，派人調查過，至於後續......我就不曉得了。'),
          nou('whisper','至少可以確定這次跟安雅小姐無關吧？'),
          ren('lookaway','......或許吧。'),
          { speaker:'PLAYER', blank:true },
          nou('surprise','咦？不要吧？'),
          ren('think','不......倒也不是不能試試。'),
          sor('tire','就你們幾個人想去探遺蹟？別鬧了，會出人命的。'),
          /* ══ ver -843：這一拍原本是**好感分歧**（Ray：「兩句都跑出來了」）——
             ver -1033 Ray 交回定稿，**台詞兩個段位同一句**，分歧只剩表情
             （T1 front／T2 以上 talkwork）。所以不寫 `textByTier`：
             一句話寫兩次是同一個內容的兩個真相（鐵律 7），改一邊就會走鐘。 */
          { speaker:'RENNA', text:'討伐禍魘，本就是聖王廳的職責。',
            portrait:{ char:'RENNA', exprByTier:{ 1:'front', 2:'talkwork' }, show:true } },
          /* ver -2189 Ray 改稿：同上，台詞同一句、只有表情分段位（T1 front／T2 以上 bow）。 */
          { speaker:'RENNA', text:'況且有他在，區區禍魘威脅不了我們的。',
            portrait:{ char:'RENNA', exprByTier:{ 1:'front', 2:'bow' }, show:true } },
          sor('amaze','嚄——確實很強呢。'),
          sor('amaze','說起來，神父先生有妻子了嗎？'),
          nou('awkward','神父怎麼可能有妻子啦。'),
          sor('idea','那、你覺得我怎麼樣？'),
          { speaker:'PLAYER', blank:true, shake:'bubble' },
          sor('smirk','因為……感覺能生出強大的後代啊！'),
          nou('shock2','都說了他是神父！'),
          ren('scarejump','妳也太不檢點了吧！'),
          sor('confuse','欸？為什麼？生小孩不是很正常的事嗎？'),
          nou('shock','那種事請索菈娜小姐找別人啦！'),
          sor('think','就算妳說別人……我也沒離開過村子啊！這裡的傢伙都太熟了，感覺很奇怪嘛！'),
          ren('scarejump','奇怪的是妳吧！'),
          any('dizzy',''),
          { speaker:'PLAYER', blank:true },
          ren('cough','咳哼！沒錯，我們還有聖王廳的任務，不會在這裡逗留喔。'),
          nou('awkward','還得去看看那個遺蹟呢……'),
          sor('amaze','嚄——'),
          sor('laugh','那、我也一起去吧！'),
          nou('explain','索菈娜小姐也？'),
          sor('hug','總要有個帶路的吧？況且我的身手還算不錯吧？吶？'),
          /* 插圖 044（動畫版，config.tuning.cgAnim）：播完自己卸下（finishCgAnim），下一拍才回到對話。 */
          { speaker:'NARRATION', text:'', cg:'044_soranahug', cgNoTime:true, auto:2600 },
          { speaker:'PLAYER', blank:true, shake:'bubble' },
          nou('angry',''),
          ren('coldstare',''),   // 往旁邊看
          any('panic','頭都埋進去了......'),
        ] } ],
        /* stage5 森林不開放（ver -786，Ray：「野外是連接另一個地圖的地方，stage5 不
           開放『現在還是別亂跑吧。』」）：往上進森林的出口先鎖著，按了浮旁白。
           `shinier_forest_ok` 由開放森林那一段劇情立（鐵律 9：現在還沒有人插＝一律鎖）。 */
        /* ver -858（Ray：「Stage5 之前就可進入野外，並連結到夏爾森林，開啟地圖」）：
           -772 的 shinier_forest_ok 鎖拆除 —— 通道常開。圍城期間野外本身是戰鬥格
           （走進來就打），打贏＝圍城結束，所以戰時借道逃進森林實際上走不到。
           第一次踏進森林＝town.open 插 sv_forest_found（大地圖名牌＋可降落）。 */
        },
      workshop: { bg:'shinier_workshop', name:'夏爾村　工坊',   exits:{ back:'west' },
        hours:[8,19], closed:'爐子熄了。杰羅大概收工回去了。',   // ver -864，Ray 確認工坊打烊
        /* ══ 杰羅的槍店（ver -866，Ray：「杰羅的工坊就是槍店」「只改不賣」）══
           店＝config.shop.shops.sv_workshop（只有「改槍」分頁＝賭博式改造）。
           `shopFrom:4`＝修船那段 acts 的 fromStage 同步 —— 杰羅在，店才在。 */
        shop:'sv_workshop', keeperWho:'JERO', shopFrom:4,
        keeperRandom:[
          '船的事包在俺身上。槍嘛……嘿嘿，看運氣。',
          '制式槍就是保守才叫制式。俺改的槍，兇起來連俺都怕。',
          '別的槍匠收你錢保證成功。俺收你錢，保證刺激。',
        ],
        /* ══ 杰羅的修船委託（ver -858，Ray 交稿；取代 -772 的工匠佔位）══
           S5 之前他不在（fromStage:5 ＝ 空房）；S5 起「蕃茄人11號」打靶：
           30 秒內打完＝約定修船。旗照舊 **sv_craftsman**（晚上蕾娜那段分歧
           讀的就是它，零改動）；失敗不立旗＝可以一直重挑戰（until 收段）。
           ⚠ 兩種「接受」各走自己的戰鬥拍（onLose 分開）——不情願版的兩句
             台詞才對得上，不用旗記選擇（旗拔不掉，交錯選會亂）。
           ⚠ sv_range 的時限勝負：超過 30 秒＝timeOver＝走 onLose（同 np_range）。 */
        acts:[ { fromStage:4, until:'sv_craftsman', lines:[
          { speaker:'PLAYER', blank:true },
          jer(null,'小事啦，這種品質的東西我用廢料都能拼一個更好的給你！'),
          jer(null,'不過……可不能白白幫你。'),
          jer(null,'你是個槍手吧？來試試我的「蕃茄人11號」！'),
          jer(null,'被擊中的話，時間加3秒！'),
          jer(null,'打進30秒之內就幫你修？如何？'),
          { choice:[ { text:'接受', goto:'svr_go1' },
                     { text:'一臉不情願地接受', goto:'svr_go2' } ] },
          Object.assign(jer(null,'好——上吧！蕃茄人11號！'), { label:'svr_go1' }),
          { battle:'sv_range', onLose:'svr_fail1' },
          { goto:'svr_win' },
          Object.assign(jer(null,'用爛蕃茄好好招待這個傢伙吧！蕃茄人11號！'), { label:'svr_go2' }),
          { battle:'sv_range', onLose:'svr_fail2' },
          Object.assign(jer(null,'啊——還是比不上真正的槍手啊。'), { label:'svr_win' }),
          Object.assign(jer(null,'約定就是約定，船就交給我吧。明天下午就能給你。'),
                        { flags:['sv_craftsman'] }),
          { end:true },
          Object.assign(jer(null,'可——惜！再挑戰看看？'), { label:'svr_fail1' }),
          { end:true },
          Object.assign(jer(null,'蕃茄人11號大獲全勝！不甘心就再挑戰看看啊？'), { label:'svr_fail2' }),
        ] } ] },
      /* ══ 獵人小屋・謝尼（ver -859 改：Ray「要像賞金獵人公會一樣有表可以看」）══
         走進去＝店主立繪＋「兌換」鈕 → 開兌換表（showExchange，今日配對）。
         初見先演一次說明（act flag）。⚠ keeperWho 給謝尼的臉。 */
      hunter:   { bg:'shinier_huntercabin',   name:'夏爾村　獵人小屋', exits:{ back:'west' },
        exchange:'sv_hunt', keeperWho:'HUNTER_SV',
        hours:[6,20], closed:'小屋沒點燈。獵人大概進山了。',
        acts:[
          { flag:'sv_hunter_met', lines:[
            shen(null,'喔？生面孔。迷路了嗎？'),
            { speaker:'PLAYER', blank:true },
            shen(null,'哈，膽子不小。森林裡的獵物，肉跟角都是好東西。'),
            shen(null,'打到食材就拿來我這，我用手邊的好料跟你換。'),
            shen(null,'想收什麼每天不一樣，看牆上的單子吧。'),
          ] },
        ] },
      /* ── 末端（東） ── */
      sorahome: { bg:'shinier_soranahouse', name:'夏爾村　索菈娜的家', exits:{ back:'east' },
        /* ver -858（Ray：「Stage5 之前無法進入索拉娜家，連箭頭都不會有」）——
           主線抵達（S4）前這一格不存在（exitsOf 的 hideBelowStage）。 */
        hideBelowStage:4,
        /* ══ 索拉娜的家＝旅店（ver -786，Ray：「索拉娜的家就是旅店，功能一樣」）══
           `inn:true` 就會由 afterArrive2 自動接上 inn.arrive（伙伴門／獨自坐坐／
           回房睡覺），roster 預設 girlsHere()。
           ⚠ **睡覺先擋**（`noSleep`，同北泊的作法）：魔獸戰那一段還沒實裝
             （下面的 acts 收在「待續」），睡下去會一口氣跳到隔天、把那段跳過。
             鈕還是要在（§6.5.5：藏起來只會被當成壞了），用一句話擋回來。
           ⚠ innStage1／innSpots 是**佔位**（Ray 只給了「功能一樣」，敲門對白與
             roster 細節等他的 stage5 續稿）—— 缺這幾格 inn.js 的敲門路徑會取到
             undefined，所以先給安全值。 */
        /* ⚠ 旅店功能**村戰打完才開**（ver -827，Ray：「第六章起點已經是戰鬥探索，
           索拉娜家的旅店在當時是關掉的」）：那一夜（S6）＋圍城期間一律關；`safehouse_shinier`
           （＝清完野外、村子安全）立了才開放休息。 */
        /* ⚠⚠ ver -1382：睡覺鈕改 flag 制之後補上這一支（Ray：「順手替帝都／夏爾村
           補上開鎖的旗」）。⚠ **這是行為改變，不是原樣搬過來**：舊版是
           `noSleep` 不帶 `until` ＝**永遠擋著**（理由寫在上面：魔獸戰那一段還沒
           實裝，睡下去會把它跳過）。現在改成 `safehouse_shinier` —— 那支旗的意思
           正是「村戰打完、村子安全了」，擋著的理由到那一刻就消失了。
           ⚠ 它與同一行的 `innFrom` 是**兩件事**：那個管「大廳出不出現」，
             這個管「睡不睡得著」。 */
        inn:true, innFrom:'safehouse_shinier', innNoGuide:true,
        sleepFlag:'safehouse_shinier',
        innSpots:{ sit:{ x:0.30, y:0.62 }, sleep:{ x:0.300, y:0.600 } },
        noSleep:'……還是先別睡，總覺得今晚不會太平靜。',
        /* ══⚠⚠ 敲門（ver -1096，Ray 的 Stage9 稿）══════════════════════════
           `knock[WHO] = { low, date }` —— 四個人一張表，`inn.js` 只有一條路在走
           （鐵律 8；帝都沒有這張表，照舊走它自己那兩條硬寫的分支）。
             · `low`  ＝好感未達門檻的婉拒（稿上的「T3 以下敲門」那一組）
             · `date` ＝約得出來要演的那幾拍，演完就設同行 ＝ 約會開始
           門檻讀 `OUTING.dateAff`（**20**＝T2；Ray：「這麼前期還是設成 T2 吧，
           免得連教學都開不了」）。
           ⚠ 索菈娜的「T2 以下」是 `absent:true`（門上沒有臉），不是一句台詞 ——
             ver -1099 Ray 定案：「不在的角色頭像空」。
           ⚠⚠ `dateBusy` 也是**我暫代的**：稿上只寫「無法再敲其他女主角的門」，
             沒給台詞。沒有一句話的話那顆門就是「點了沒反應」（§6.5.5 明令要避免的）。 */
        innStage1:{ renna:'早點休息吧，明天還要趕路呢。',
                    nightRest:'這麼晚了，早點睡吧。',
                    dateDone:'今天已經聊夠多囉，明天再說吧。',
                    dateBusy:'（已經約好人了，等等再說吧。）',   // ⚠ 暫代，等 Ray 的詞
                    knock:{
          NOUVELLE:{ low:'要整理行李呢，對不起喔。',
                     date:[ nou('shy','我想……'),
                            nou('lookaway','離開前再去一次瑪麗亞的餐廳，可以嗎？'),
                            { speaker:'PLAYER', blank:true },
                            nou('bigsmileclose','') ] },
          ANYA:{     low:'我待在這裡就好……',
                     date:[ any('talk','我也想出去走走……'),
                            { speaker:'PLAYER', blank:true },
                            any('scare','湖？'),
                            any('smileshy','好。') ] },
          /* ⚠⚠ 索菈娜的「T3 以下」稿上是**「（不在）」** —— 那不是一句台詞，是
             **門上沒有臉**（ver -1099，Ray：「索拉娜不在的話頭像直接拿掉就好，
             不在的角色頭像空」）。`absent:true` ＝好感未達門檻就當她不在房裡，
             由 `modules/town.js` 併進 `out` 的答案（門的狀態只有 `doorState` 一支在算）。
             ⚠ 所以她**沒有 `low`**：那扇門是空的，根本點不到。 */
          /* ⚠⚠⚠ **`absent` 拔掉了**（ver -1360，Ray：「改掉好了，s8 之前她不論如何
             不會在，因為還沒入隊」）。ver -1099 用「好感 < T2 就當她不在」去近似
             「她還沒入隊」—— 那是**拿好感去表達入隊**，兩個不同的狀態共用一個判斷
             （鐵律 9：一個狀態一個擁有事件）。正解是 `OUTING.who.SORANA.from = 8`：
             S8 之前 `girlsHere()` 根本不會給她一扇門。
             ⚠⚠ 她原本**沒有 `low`**（那扇門是空的、根本點不到），門回來之後就不能
               「點了沒反應」（§6.5.5）—— 所以補一句。**這一句是我暫代的**
               （稿上那一格寫的是「（不在）」，沒有台詞），要換說一聲。 */
          SORANA:{   low:'今天想自己待著，改天吧。',
                     date:[ sor('ready','噢，來得正好！'),
                            sor('readysmile','謝尼要去森林裡打獵呢，一起來吧？') ] },
          RENNA:{    low:'抱歉，我還得規畫路線，你們去吧。',
                     date:[ ren('curious','出門？跟我？'),
                            ren('think','......'),
                            ren('front','正好我也想去村長那裡呢。要陪我一起去嗎？'),
                            ren('smile','那就走吧。') ] },
                    } },
        /* ══ 18:00 後（ver -772，Ray 交稿）══ 開頭依「找到工匠了沒」分歧
           （skipIf/onlyIf），未找到那句再依蕾娜好感 T1/T2 換字**與表情**
           （textByTier＋exprByTier，本版新增）。
           警鐘（se_villagealarm）響起後**不點擊**緊接 bgm_warhorn（loop）。
           ⚠ 收在 readysmile「一起上吧！」＋待續卡 —— 魔獸戰的敵人卡還沒交
             （美術的 mon_* 是圖、數值未定），戰鬥拍等卡到再接。 */
        acts:[
        /* ══ 翌日清晨：出發前（ver -870，Ray 的森林行稿，台詞一字未改）══
           時機＝sv_forest_morning 閘門把人搬回來的那一次抵達（06:00）。
           ⚠ 稿上「插圖，由上往下平移 010_Anyaheadrubbing」＝ cg＋cgPan:'down'；
             「回到原背景」＝下一拍 cg:null（收圖走黑幕，預設）。
           ⚠ 「安：Anya_SI_sleepy」這類**只有差分沒有台詞**的拍＝空框演出拍
             （台上有人→點擊推進，§6.5 -628）。 */
        /* 這一幕＝**S6**（ver -870，Ray：「加入stage6 翌日早上起床那一幕」）。 */
        /* `clockToday:7`（ver -1881，Ray：「出發前往遺蹟時間為 7 點」）＝晨戲演完、出門那一刻是 07:00。 */
        { flag:'sv_forest_go', need:'sv_forest_morning', stage:6, clockToday:7, lines:[
          sor('side','好啦，趁早趕快出發吧！'),
          any('sleepy',''),
          ren('wake','這麼早嗎？'),
          nou('sleepy',''),
          sor('think','黃昏過後魔獸會變得不好對付，現在進森林頂多遇到一些動物吧。'),
          ren('unbraid','『一些動物』？'),
          sor('idea','蛇啊、山貓啊、狼啊、獨角虎之類的。'),
          ren('upsetstare','最後那兩個是怎麼回事……'),
          sor('lauaghbig','沒事啦，都不好吃。'),
          ren('upsetstare','根本不構成對話……'),
          ren('think','算了，這也是安全起見。'),
          nou('front','安雅在這邊等我們回來喔。'),
          ren('lookaway','……'),
          ren('talkserious','不，安雅小姐要和我們一起走。'),
          nou('concern','可是……'),
          any('silent',''),
          /* ⚠ `cgNoTime`（ver -875，Ray：「手機版010插畫沒出來」）：這張沒有時段差分
             —— adhoc 段落不經預載頁，顯示時逐個試候選，手機上先吃 4~5 個 404
             圖就來不及上（-433 那條的 adhoc 版）。平移同版改**下到上**（Ray 指定）。 */
          { speaker:'ANYA', text:'', cg:'010_anyaheadrubbing', cgNoTime:true, cgPan:'up' },
          any(null,'！！'),
          { speaker:'PLAYER', blank:true },   // ver -875，Ray：「好。」之前插主角空白格
          Object.assign(any('smileshy','好。'), { cg:null }),   // 回到原背景
          nou('awkward','很有騎士精神呢。'),
          ren('awkward','不不，他本來就是騎士……'),
          sor('lauaghbig','好啦，吃完早飯就出發吧。'),
          ren('die','……'),
          nou('cringe','……'),
          any('die','……'),
          sor('smile','……是新鮮鹿肉啦，安心吧。'),
        ] },
        { flag:'sv_night_done', need:'sv_evening', sides:{ RENNA:'L' }, lines:[
          /* ver -858（Ray 交稿）：沒取得約定（sv_craftsman 未立）——
             T1 只有第一句；T2 追加吐槽一拍（tierMin，story.js -858 新增）。
             ⚠ 杰羅 -858 起 S5 才在工坊，所以第一晚**必然**走這一支 ——
               這正是這句「我已經跟工匠談妥了」要講的事（她自己去談的）。 */
          { speaker:'RENNA', skipIf:'sv_craftsman',
            text:'我已經跟工匠談妥了，明天就會去修。',
            portrait:{ char:'RENNA', expr:'front', show:true } },
          { speaker:'RENNA', skipIf:'sv_craftsman', tierMin:2,
            text:'你今天都去哪晃啦？',
            portrait:{ char:'RENNA', expr:'upsetstare', show:true } },
          { speaker:'RENNA', onlyIf:'sv_craftsman',
            text:'明天就能出發？太好了。',
            portrait:{ char:'RENNA', expr:'bow', show:true } },
          nou('awkward','蕾娜小姐太緊張了啦，放鬆點嘛。'),
          ren('talkwork','……我們可是帶著那女孩啊。'),
          ren('talkwork','要是那些憑空出現的禍魘跟她有什麼關聯的話……'),
          nou('surprise','咦？'),
          nou('awkward','不會啦！安雅那麼好的孩子。'),
          ren('talkserious','我沒說她不好，但是——'),
          /* 警鐘（演出拍）：Ray「不點擊緊接 bgm_warhorn」——這一拍 auto，
             下一拍（索菈娜起身）帶 bgm 自動接上。 */
          { speaker:'RENNA', text:'', auto:2600, se:'se_villagealarm' },
          Object.assign(sor('back','是魔獸！魔獸攻進村子了！'), { bgm:'warhorn' }),
          ren('shockcalm','！！'),
          nou('shock2','！！'),   // ver -839：Ray 現場指定 Shocked2 差分（expr 鍵，不是檔名）
          any('sleepy',''),
          sor('ready','我去迎擊！你們在這裡躲好！'),
          nou('surprise','好帥氣……'),
          { speaker:'PLAYER', blank:true },
          Object.assign(sor('readysmile','噢！幫大忙了！一起上吧！'), { checkpoint:true }),
          /* 索菈娜衝出去迎擊 —— 圍城由**踏出家門**（`onLeave`）接續（ver -802）。 */
        ] },
        /* ══ Stage 8 第一段（ver -953，Ray 交稿）══ 鹿主那一段之後（S7）回到村子。
           ⚠ `fromStage:7` 而不是某支旗：鹿主有**兩條分支**（白天牠走掉／黃昏打贏），
             兩條都升 S7 但插的旗不同（`sv_deer_met`／`sv_deer_harm`）——
             用旗當前置一定漏掉其中一條（鐵律 7：兩條路一個答案）。
           ⚠ `stage:8` 寫在**這一段上**（第一拍就升章），同 gates 的作法。
           ⚠ 四個人同台：蕾娜／諾薇兒本位左，索菈娜／安雅本位右 —— 同側換人由引擎
             抽牌輪轉（§6.5），不必寫站位。 */
        /* ══════════════════════════════════════════════════════════════
           Stage 9（ver -1095，Ray：「把『我好討厭他』作為 stage8 的結束，
           下一幕是 stage9，做入章節選擇」）
           ──────────────────────────────────────────────────────────────
           ⚠ 它住在**索菈娜家**不是餐廳（ver -1098）：科爾文那一段一收，閘門
             `sv_s8_to_home` 就把人（三秒黑）搬回家，這一段在那裡接手 ——
             玩家不必自己從餐廳走回去。
           ⚠ `stage:9` 由這一段自己升（同 Stage6 的 `sv_forest_go`）——
             不另外寫一道閘門，一個章一個升點（鐵律 9）。
           ⚠ `endStoryExplore:true` ＝演完開放自由探索（稿上接著就是「自由探索。
             敲敲看夥伴的門。」）。它掛在**這一段**不是 Stage8 那一段：
             Stage8 的結尾是「我好討厭他」，那時還沒有人說可以去逛。 */
        { flag:'sv_s9_order', need:'sv_s8_corvin', fromStage:8, stage:9,
          checkpoint:true, endStoryExplore:true, lines:[
          /* ⚠⚠ **三秒轉場不寫在這裡**（ver -1098，Ray：「第九章應該要直接從索菈家
             開始，幹嘛從餐廳走回去？」）——這一段現在演在**索菈娜家**，而把人從餐廳
             搬過來的是閘門 `sv_s8_to_home` 的強制轉場，那本來就是**三秒黑**
             （-739 的 forceGo）。再寫一次就是黑兩次（鐵律 7／8：一個動作一個實作）。
             ⚠ 稿上的「同場景」指的是科爾文那一段的下一拍不換人不換鏡；
               「回索菈娜家」是閘門的事，不是這一段的事。 */
          /* ══ 第 8 → 9 章的三秒轉景（ver -1874，Ray：「在 8 9 章之間放一個三秒轉景」）══
             科爾文那一段（Stage8 的結尾「我好討厭他」）與這一段都在索菈娜家，這一段是**緊接著**演的 ——
             下面那段註解說的「三秒黑」是餐廳→索菈娜家的閘門（Stage8 中間），不在這個交界上。
             寫法照北方泊地教堂→娜塔莉那一段（-755）：一拍淡黑三秒＋清場，下一拍淡回三秒。 */
          { speaker:'NARRATION', text:'', auto:3200, fadeOut:3000,
            hide:['RENNA','NOUVELLE','SORANA','ANYA','CORVIN'] },
          Object.assign(ren('talkwork','那麼，就照科爾文副團長所說的，由我們帶安雅小姐到剩下三個遺蹟探勘。'), { fadeIn:3000 }),
          nou('surprise','那樣真的可以嗎？我是十二課的倒還好……'),
          Object.assign(nou('shock2','隨意調動璐娜團長的人的話……'), { bubbleFx:'gloom' }),
          { bubbleFx:['gloom','fear'], speaker:'PLAYER', blank:true },
          ren('covermouth','真意外......連你也有怕的人啊？'),
          ren('ask','不用擔心，那個人什麼都準備好了才來的。'),
          /* （遞紙音）：走既有的 `se_openletter`（Stage8 那一幕拆電報用的同一支）——
             這裡遞的是諭令，同一種「紙」的聲音，不另外要一支新音檔（鐵律 8）。 */
          { speaker:'RENNA', text:'', se:'se_openletter', auto:1400 },
          nou('surprise','這是……聖皇大人的諭令！'),
          ren('evaluate','恐怕，聖王廳早就已經知道神殿甦醒的事了……'),
          ren('evaluateclosemouth','現在竟然連作戰課都摻和進來。'),
          any('talk','那，我……'),
          ren('smile','抱歉了，安雅小姐。還得委屈妳和我們同行一段時間，可以嗎？'),
          any('shy','好……好！'),
          /* ⚠ 稿上這一句沒有標差分 —— 立繪是**持續狀態**，不寫就是沿用上一張
             （§6.5：不要為了「補一個」而換掉導演沒有要換的表情）。 */
          sor(null,'看起來跟著你們反而比較開心呢。'),
          /* ⚠ 只有立繪沒有台詞的一拍：**不給 `auto`** —— 台上有人的無台詞拍要
             點一下才推進（§6.5 -628），那一拍是演給人看的。 */
          any('smileshy',''),
          { speaker:'NOUVELLE', text:'還可以消滅更多的禍魘呢！', portrait:{ char:'NOUVELLE', expr:'happy', show:true } },
          { speaker:'NOUVELLE', text:'這樣一來，評價也可以......', portrait:{ char:'NOUVELLE', expr:'nod', show:true } },
          ren('evaluateclosemouth','……'),
          ren('evaluate','那麼，在此地稍作休整，就出發吧。'),
        ] },
        { flag:'sv_s8_home', fromStage:7, stage:8, checkpoint:true, lines:[
          nou('risehand','我申請為安雅小姐宗教法庭辯護人！'),
          ren('awkward','冷靜點，我又沒有要審訊她。'),
          ren('smile','只是……想跟她單獨聊聊而已。'),
          any('silent',''),
          nou('shock','可是……'),
          ren('talkwork','妳難道不覺得奇怪嗎？'),
          ren('askserious','遠從紫月來的異國人，竟然能像妳一樣輸出聖徒之力。'),
          ren('talkserious','更不用提剛剛發生的事。'),
          nou('sad','……'),
          ren('write','總而言之，報告已經發出去了。'),
          ren('write','最快今天就會有回覆了吧？'),
          sor('remind','那也用不著單獨談嘛。妳看她嚇得都不會說話了。'),
          nou('awkwerd','啊，她那是本來就不太會說標準語……'),
          { speaker:'PLAYER', blank:true },
          /* ══ 依**蕾娜自己的**好感段位分歧（稿上的「分支T1／分支T2以上」）══
             ⚠ T1 一句、T2 兩句 —— 句數不同，所以走 `tierMax`／`tierMin`
               （`textByTier` 只能換字，變不出「多一拍」）。
             ⚠ 兩者都是**門檻**不是等於：日後多一段 T3 不必回頭改。 */
          Object.assign(ren('write','……放心，我會斟酌。'), { tierMax:1 }),
          Object.assign(ren('write','沒錯。聖王廳目前只知道疑似聖徒之力的情報，遺蹟的事我還沒有回報。'), { tierMin:2 }),
          Object.assign(ren('write','不好好利用這段時間差搞清楚狀況，反而幫不了安雅小姐。'), { tierMin:2 }),
          nou('concern','……'),
          any('talk','諾薇兒……不要擔心。'),
          any('answer','我……沒問題。'),
          nou('surprise','安雅……'),
          ren('front',''),
          sor('smile','那就走吧。反正修女小姐也不像會欺負她的樣子。'),
          sor('readysmile','也差不多到吃飯時間了，帶你們去瑪麗亞那邊吃一頓吧。'),
          Object.assign(nou('hungry',''), { se:'se_tummy' }),
          sor('amaze','沒錯沒錯，身體是不會騙人的喔。'),
          ren('front','妳們去吧，應該花不了太長時間。'),
          ren('front','一會我就帶她過去。'),
        ] },
        /* ══ Stage 8 第三段（ver -953）══ 餐廳那一段演完，被閘門搬回索菈娜家。 */
        /* ⚠ ver -1095：`endStoryExplore` 搬到下一段（Stage9）—— Stage8 的結尾是
           「我好討厭他」，那時還沒有人說可以去逛。 */
        { flag:'sv_s8_corvin', need:'sv_s8_dine', fromStage:8, checkpoint:true, lines:[
          cor('ecstasy','原來如此。『不知為何』啟動了遺蹟嗎……？'),
          ren('lookaway','是。'),
          cor('ecstasy','……'),
          cor('smile',''),
          cor(null,'那麼，就稍微改變一下計畫吧。'),
          cor('smile','海森伯格小姐，知道銀月的四大遺蹟嗎？'),
          ren('lookaway','......'),
          ren('pause','北境的伊甸古墓、東海的貝利薩爾舊址、南境的木雅克神殿……'),
          cor('talk','還有，位於羅賽爾王國的深淵樹海。'),
          cor('think','過去我們曾經派人巡訪，遺蹟都沒有作動的跡象。'),
          ren('talkwork','不論永夜前後呢。'),
          cor('stare','…….不如這樣吧。'),
          cor(null,'海森伯格監察官，就由您帶隊，前往剩下三個遺蹟勘探。'),
          cor(null,'也請安雅小姐隨行。'),
          any('surprise',''),
          ren('shockcalm','什……！'),
          { speaker:'CORVIN', text:'啟動的遺蹟有鎮壓禍魘的效果，也能改善人民的安全吧。', portrait:{ char:'CORVIN', expr:null, show:true } },
          { speaker:'RENNA', text:'......', portrait:{ char:'RENNA', expr:'think', show:true } },
          cor(null,'尤蒂雅團長那邊，我會妥善溝通。'),
          ren('askserious','……第四課的人只是借調人員，我無法替他決定。'),
          cor('smile','璐娜莉亞團長那邊，也交給我。'),
          { speaker:'PLAYER', blank:true },
          Object.assign(nou('angry','是真的喔。請副團長大人千萬小心用詞，別讓璐娜大人把您的頭給擰下來。'), { bubbleFx:'vein' }),
          cor('smile','真嚇人哪。'),
          cor('talk','好了，以上可以做為作戰課的正式指令。'),
          cor('read','務必在兩個月內完成任務。'),
          /* ══⚠⚠ 期限＝**當下日期＋60 天**（ver -953，Ray 指定）══
             ⚠ 寫成 `{D+60}`，**顯示的那一刻才代換**（同 `{P}`／`{N}`）——
               寫死一個日期的話，玩家幾號走到這一幕看到的都是同一天，而
               「兩個月內完成」這條期限日後真要用時，日期就只有一個計算點。 */
          ren('write','……{D+60}之前嗎？'),
          cor('read','航行、休整、探勘，這個時間算是相當寬裕了。'),
          ren('lookawaytalk','……'),
          ren('lookaway','我應該感到感激嗎？'),
          cor('smile','誰知道呢？這已經是我所能想到的最上策了。'),
          cor(null,'畢竟帝都的人們，也不是無所謂的。'),
          nou('shock','……'),
          sld(null,'傳令！'),
          cor('lookaside','喔，妳的電報回文了。'),
          cor('lookaside','接下來要怎麼做，就憑監察官您的判斷了。'),
          cor('talk','告辭。'),
          ren('upset','…….'),
          { speaker:'RENNA', text:'', se:'se_openletter', auto:1600 },   // 拆電報聲
          ren('shockcalm','！！'),
          ren('cringe','那個人……早就算好了……！'),
          sor('furiousq','我好討厭他！'),
        ] },
 ],
        /* ══ 踏出索菈娜家 → 村內戰開打（ver -802，Ray 交稿）══
           `flag:'shinier_siege'` ＝**它的已演旗就是圍城旗**（鐵律 9：插了就開圍城、
           只演一次）。演完才走（§6.5.4.3 onLeave），走到東側時 `siegeOn()` 已成立，
           那一格的戰鬥拍就會發動。⚠ 村民／村長沒有立繪（名字框），索菈娜說話才上場。 */
        onLeave:{ flag:'shinier_siege', need:'sv_night_done',
          /* ══ ver -839（-893 前用詞）（Ray 改稿）：村民的戰前對白**搬進第一場戰鬥**
             （config.battles.sv_beast.talk 的 battleStart —— 「有背景，有怪才開始
             對話」），這裡只剩兩件事：插圍城旗＋戰前強制整備。 */
          /* 戰前強制整備（ver -838/-839，Ray：「強制開整備畫面，高光伙伴欄，提示
             此場戰鬥由索拉娜搭檔出擊」「另外兩位伙伴不能選」）：`lock:true` ＝
             其他搭檔頁籤鎖住（看得到、按不動＋一句回饋，§6.5.5 不藏鈕）。 */
          gear:{ partner:'sorana', lock:true, msg:'這場戰鬥由索菈娜搭檔出擊！' },
        },
      },
      /* ══ 村雜貨街（ver -858，Ray 交稿）══ 退休行商（不是本地人、不是森住民，
         喜歡這裡與森住民率直開朗的生活方式）。S5 之前正常營業；一起經歷過
         魔獸圍城（safehouse_shinier）之後對話熱絡、**商品打 9 折**
         （config.shop.shops.sv_grocery 的 sale，loot.js -858 新增）。
         ⚠ 台詞是我照 Ray 給的人設寫的。 */
      grocery:  { bg:'shinier_grocery', name:'夏爾村　雜貨街', kind:'grocery',
        exits:{ back:'east' },
        shop:'sv_grocery', keeperWho:'GROCER_SV',
        hours:[8,17], closed:'門板上掛著小木牌：「明早見」。',
        lines:[
          Object.assign(grcS(null,'哎呀，稀客稀客。看看有沒有需要的吧。'), { skipIf:'safehouse_shinier' }),
          Object.assign(grcS(null,'那一晚多虧了你們。村子還在，生意就還能做，哈哈！'), { onlyIf:'safehouse_shinier' }),
        ],
        keeper:[
          Object.assign(grcS(null,'我啊，跑了半輩子商，最後就賴在這村子不走啦。'), { skipIf:'safehouse_shinier' }),
          Object.assign(grcS(null,'森住民做人率直，日子過得開朗。這種地方可不多了。'), { skipIf:'safehouse_shinier' }),
          Object.assign(grcS(null,'跟你們一起打過那一仗，就算半個自己人了。算你們便宜點！'), { onlyIf:'safehouse_shinier' }),
          Object.assign(grcS(null,'村裡人都在說你們的事呢。多虧有你們啊。'), { onlyIf:'safehouse_shinier' }),
        ] },
      restaurant:{ bg:'shinier_restaurant', name:'夏爾村　餐廳', exits:{ back:'east' },
        /* 駐店（ver -875，Ray：「餐廳早上6點到晚上6點有人，圖用cook，名字瑪麗亞」）
           —— 開放空間**不掛 hours**（掛了會被打烊擋在門外；時段外只是沒人）。 */
        /* ⚠⚠⚠ **`from:8` ＝ stage8 之前她根本不在**（ver -975，Ray：「夏爾村在
           stage8 之前不應該出現瑪麗亞」）。-875~-974 只掛了 `hours`，於是
           **廚房沒開、人卻站在那裡** —— `shopReady` 被 `kitchenFrom` 擋掉之後
           剛好掉進 host 那一支，六點到十八點照樣擺立繪。 */
        host:{ who:'COOK_SV', hours:[6,18], from:8 },
        /* ══ 瑪麗亞的廚房（ver -953，Ray 的 Stage8 稿）══ 廚房開張是這一章的事。
           ⚠ **章節不寫第二次**（鐵律 7）：`kitchenFrom` 沒寫就跟著 `host.from` 走
           —— 廚房是**這個人**開的，兩個 8 必然走鐘（見 `town.shopReady`）。 */
        kitchen:true,
        acts:[ SV_S8_DINE ] },
    },
  },

  /* ══════════════════════════════════════════════════════════════════════
     夏爾森林（ver -758，Ray：「依照城鎮地圖模式設計野戰地圖…最短路徑四場，
     中間有一些分支，終點不要一直線走到，要繞一下」＋「野外是森林地圖」）
     —— 設計圖＝scratchpad 的 field_map_design.png（已交 Ray 過目）。
     ⚠ 為什麼自成一張圖不掛在村子的節點樹上：安全區旗（safehouse_<map>）與
       遭遇戰「回入口」都是**每張地圖自己的** —— 村子平時安全、森林有怪，
       同一張圖裝不下這兩件事。與村子的走廊＝跨地圖出口（@ 語法）。
     ⚠ 最短路徑四場：林間空地①→淺灘②→舊獵道③→高地④；終點（遺蹟入口）在
       入口正北，但林間空地**沒有 up**（斷崖）——要往西繞上高地折回東側。
     ⚠ **骨架**：四場主線戰＋獸巢選打的怪卡、支線的寶箱／採集、各段對白全部
       等 Ray 的稿（戰鬥拍照城鎮戰掛 acts 的 {battle} 那一套）。
     背景已全部交件（Forest_<節點>_Day/_Dusk/_Night 共 27 張，ver -791）；
       終點直接用遺蹟那批的 Ruins_Entrance。 */
  /* ══⚠⚠⚠ 卡耶爾山谷（死亡峽谷）—— ver -1240，Ray：「美術很久以前有交一份山谷
     地形的背景，把那一組放在卡耶爾山谷」══════════════════════════════════
     美術 2026-09-06 交的 `Canyon_*` 那一組（15 張 ＝ 5 節點 × day/dusk/night），
     工單見 `resources/background/_canyon_spec.md` —— 它最後一條待辦就是
     「`script/town.js` 的節點資料還沒接（程式 session 的事）」，這一版接上。
     ⚠ 拓樸照美術一起交的 `_canyon_map.webp`（底線開頭＝設計參考，不會被載入）：
       **1 入口 → 2 迴廊 → 3 白骨 → 5 祭場**一條主線，**4 斷橋**從白骨之地
       往右岔出去的死路。
     ⚠ 出口方向兩端要相反（§6.5.4.3 的鐵條）：所以每一條都明寫反向，
       不用 `back` —— 這樣畫面上的箭頭與小地圖才對得起來。
     ⚠ `wilderness:true`＝野外沒有門可以關（19:00 全域打烊那條不罩這裡）。
     ⚠ `stepMin:60`＝野外每步一小時（同夏爾森林）。
     ⚠ `mist` 不寫＝**預設有霧**（走過的節點才亮）——只有大城市寫 `mist:0`。
     ⚠⚠ **還沒有小地圖**：`map` 先不給，點地圖鈕會回「這一帶還沒有留下地圖。」
       （§6.5.4「還不能做不要靠藏起鈕擋」）。美術工單已寫進 `_canyon_spec.md`。
     ⚠⚠ **還沒有遭遇戰**：`wildSpawn` 先不給 —— 那一組怪的敵人卡還沒有，
       自己發明數值會違反鐵律 1（內容歸資料、資料由 Ray 給）。
       祭場（`altar`）在工單上是 Boss 場，卡到了再接。 */
  canyon: {
    name: '卡耶爾山谷',
    entry: 'entry',
    bgm: 'lostplace',              // 荒廢之地（死谷）
    /* 碎片 02 夢境期間放 Rituale Machina（ver -2162，Ray）。⚠ -2163（Ray：「只有 boss 戰切賽西莉 bgm，中間不換曲」）：
       `lock` ＝路上的戰鬥也不換曲；谷底 Boss 戰前那一拍插 `frag02_boss` 解鎖，Boss 戰照搭檔表放賽西莉的戰鬥曲。 */
    bgmWhen: [ { need:'frag02_go', until:'frag02_boss', bgm:'rituale', lock:true },
               { need:'frag02_boss', until:'frag02_done', bgm:'retroroman' } ],   // Boss 戰的曲子一路放到夢境結束（ver -2165，Ray；卡上 bgmAfter 同一首）
    wilderness: true,
    stepMin: 60,
    /* 小地圖（ver -2073，美術 09-24 交件；座標照抄 resources/map/_spots_canyon.json）。沒寫 mist ⇒ 預設有霧（走過才亮）。 */
    map:{ img:'resources/map/map_canyon.webp',
          spots:{ entry:[0.1871,0.8952], corridor:[0.1871,0.6542], bones:[0.1871,0.4133],
                  bridge:[0.6157,0.4133], altar:[0.1871,0.1723] } },
    /* 隨機遇怪（ver -2138，Ray：「卡耶爾的怪一次會出兩到三隻」）：山谷的群體小怪 5 種 × 2／3 隻（config 的 canyon_w_*）。
       谷底祭場自 ver -2639 起也會遇怪（`rest` 照留）；入口自 ver -2638 起**走進來會遇怪**（`wildWalkIn`，Ray：「入口也遇怪」）。 */
    wildSpawn: { rate:0.5, bgComp:'canyon_w_bg_', pool:[ { battle:'canyon_w_mix2' }, { battle:'canyon_w_mix3' }, { battle:'canyon_w_mix4' }, { battle:'canyon_w_mix5' }, { battle:'canyon_w_mix6' }, { battle:'canyon_w_mix7' }, { battle:'canyon_w_mix8' }, { battle:'canyon_w_mix9' }, { battle:'canyon_w_solo_censer' }, { battle:'canyon_w_solo_houndbeast' }, { battle:'canyon_w_solo_bellmite' }, { battle:'canyon_w_solo_chainhound' }, { battle:'canyon_w_solo_lanternimp' }, { battle:'canyon_w_solo_crawler' }, { battle:'canyon_w_mix11' }, { battle:'canyon_w_mix12' } ] },
    /* 碎片 02 期間（ver -2141，Ray：「每一格都要有戰鬥」）：每一格必出怪（入口／谷底祭場照舊不刷），而且換用賽西莉當搭檔的那一池。 */
    wildForce: { need:'frag02_go', until:'frag02_done', bgComp:'frag02_w_bg_', pool:[ { battle:'frag02_w_mix2' }, { battle:'frag02_w_mix3' }, { battle:'frag02_w_mix4' }, { battle:'frag02_w_mix5' }, { battle:'frag02_w_mix6' }, { battle:'frag02_w_mix7' }, { battle:'frag02_w_mix8' }, { battle:'frag02_w_mix9' }, { battle:'frag02_w_solo_censer' }, { battle:'frag02_w_solo_houndbeast' }, { battle:'frag02_w_solo_bellmite' }, { battle:'frag02_w_solo_chainhound' }, { battle:'frag02_w_solo_lanternimp' }, { battle:'frag02_w_solo_crawler' }, { battle:'frag02_w_mix11' }, { battle:'frag02_w_mix12' } ] },
    /* 碎片 02 期間遇怪打輸＝這一段不演了，直接回北泊（ver -2138，main 的戰敗分流讀 `town.loseGoto()`）。 */
    noGear: { need:'frag02_go', until:'frag02_done', text:'……夢裡沒有整備的餘裕。' },   // 夢境不可入整備頁（ver -2141）
    loseGoto: { need:'frag02_go', until:'frag02_done', to:'@northport:inn', flags:['frag02_done','np_day3'], clockToNext:8, stage:3 },   // 同 FRAG02_WAKE
    nodes: {
      /* 入口＝復活點、安全點。往下＝出航離開這張圖 —— 玩家是從天上降落進來的，這裡沒有相鄰的城可以走回去。
         ⚠ 碎片 02 的開場在這裡（Ray：「從入口登場」），裡面有一場戲裡的戰鬥（入口不刷野怪的規則照舊）。
         碎片期間不能出航（`sail.hold`）、背景鎖白天（`bgWhen`）。 */
      /* ver -2638：拿掉 `noWild`、加 `wildWalkIn` —— 從迴廊走回入口會遇怪（只出這一格背景存的編組）；
         降落與戰敗復活在這一格照舊不出。`rest` 照留：揹著帳走進來先結算，那一次不擲。 */
      entry:    { bg:'canyon_entry',    name:'卡耶爾山谷　峽谷入口', rest:true, wildWalkIn:true,
                  restOff:{ need:'frag02_go', until:'frag02_done' },   // 碎片期間不結算：打到最後一隻（frag02_b）才結算（ver -2139）
                  bgWhen:[{ need:'frag02_go', not:'frag02_done', bg:'canyon_entry_day', noTime:true }],
                  exits:{ up:'corridor' },
                  sail:{ dir:'down', hold:{ need:'frag02_go', until:'frag02_done', text:'……現在不是離開的時候。' } },
                  acts:[ { flag:'frag02_open', darkStart:true, need:'frag02_go', until:'frag02_done', storyBattle:true, sides:FRAG02_SIDES,
                           gotoIf:{ flag:'frag02_done', to:'@northport:inn' }, lines:FRAG02_OPEN } ] },
      corridor: { bg:'canyon_corridor', name:'卡耶爾山谷　風蝕迴廊',
                  bgWhen:[{ need:'frag02_go', not:'frag02_done', bg:'canyon_corridor_day', noTime:true }],
                  exits:{ up:'bones', down:'entry' },
                  acts:[ { flag:'frag02_mid', need:['frag02_go','frag02_open'], until:'frag02_done', storyBattle:true, sides:FRAG02_SIDES,
                           gotoIf:{ flag:'frag02_done', to:'@northport:inn' }, lines:FRAG02_MID } ] },
      bones:    { bg:'canyon_bones',    name:'卡耶爾山谷　白骨之地',
                  bgWhen:[{ need:'frag02_go', not:'frag02_done', bg:'canyon_bones_day', noTime:true }],
                  exits:{ up:'altar', right:'bridge', down:'corridor' } },
      bridge:   { bg:'canyon_bridge',   name:'卡耶爾山谷　斷橋',
                  bgWhen:[{ need:'frag02_go', not:'frag02_done', bg:'canyon_bridge_day', noTime:true }],
                  exits:{ left:'bones' } },                    // 岔出去的死路
      /* ver -2639：拿掉 `noWild`（Ray：「祭場也遇怪」）—— 只出這一格背景存的編組（巨像）。`rest` 照留：揹著帳走進來先結算、那一次不擲；
         碎片 02 那一段（有 `flag` 的劇情）還沒演之前不擲（`storyFirst`）。 */
      altar:    { bg:'canyon_altar',    name:'卡耶爾山谷　谷底祭場', rest:true,
                  restOff:{ need:'frag02_go', until:'frag02_done' },
                  bgWhen:[{ need:'frag02_go', not:'frag02_done', bg:'canyon_altar_day', noTime:true }],
                  exits:{ down:'bones' },                      // 谷底盡頭（Boss 場）
                  /* 碎片 02 的最後一格（地圖末端）：演完插 `frag02_done`、經讀取頁回北泊旅店。 */
                  acts:[ { flag:'frag02_done', need:['frag02_go','frag02_open'], until:'frag02_done', storyBattle:true, sides:FRAG02_SIDES,
                           goto:'@northport:inn', lines:FRAG02_LAST } ] },
    },
  },
  /* ══ 聖王廳地宮（G3）—— 佔位（ver -2582）══ 從地底大空洞（飛行頁 ?world=sanctum）盡頭巨門前「降落 聖王廳地宮」進來。
     Ray：「聖王廳地宮只玩 G3、G4 兩層（一般拓樸＋追擊者）」—— 那張拓樸還沒定，現在只有一格（大門內），
     背景借夢境用的那張地宮全景。往下＝出航，回到地底大空洞的平台（`sailWorld`，main 的 sailOut／飛行頁的 loadCaveWorld）。 */
  holysee_g3: {
    name: '聖王廳地宮',
    entry: 'gate',
    bgm: 'lostplace',
    wilderness: true,
    sailWorld: 'sanctum',
    nodes: {
      gate: { bg:'holyseedungeonwhole', noTime:true, name:'聖王廳地宮　大門', rest:true, noWild:true,
              exits:{}, sail:{ dir:'down' } },
    },
  },
  shinier_forest: {
    name: '夏爾森林',
    storyStages:[6,7],   // ver -1739 章節窗：窗外這座城的劇情一律不觸發（modules/town.js 的 storyWindow）
    entry: 'entry',
    /* BGM 暫代 misty（同村；Ray 指定森林曲後換）。 */
    bgm: 'misty',
    storyExplore: true,
    /* 荒野圖（ver -862，Ray：「森林也會打烊是怎樣」）：19:00 全域打烊那條不罩這裡
       —— 野外的路沒有門可以關（判定在 modules/town.js 的 isOpenNow，鐵律 8）。 */
    wilderness: true,
    /* 小地圖特例（ver -877，Ray：「夏爾森林因為有索拉娜帶路所以一進去就全開」）
       —— mist:0＝全開；其他荒野/遺蹟預設走過才亮（mist:1）。 */
    mist: 0,
    /* 野外每步 1 小時（ver -871，Ray：「野外探索每次移動是1小時，遺蹟是半小時，
       城鎮村落是十分鐘」）—— ⚠ 遺蹟那一級 ver -917 由 30 改成 **10**（見神殿那一列）。 */
    stepMin: 60,
    /* ══ 槍棺地圖（ver -867，Ray 的 H 需求：「控制介面右下角放地圖選項，點開
       控制面板變成那張地圖，所在地閃爍光點」）══
       `spots`＝各節點在**圖上**的位置（比例座標，對著 Ray 交的手繪圖量的：
       Woods=入口／Forest=空地／Beast Nest=獸巢／Shallows=淺灘／River=河谷／
       Old Hunt=舊獵道／Cave=岩窟／Hill=高地／Cliff=斷崖／Ruins=遺蹟）。
       ⚠ 開圖規則（Ray）：**城村＝一進去就有全圖；荒野（wilderness）＝走過的
         節點才亮**（判定在 modules/town.js 的 renderMap，讀 seen_* 旗）。 */
    map: {
      /* ?v=2：去白背 alpha 版（ver -878，Ray：「小地圖要去白背，走alpha通道」）
         —— 同名覆蓋必掛 cache-buster（§5）。 */
      img: 'resources/map/map_shinierforest.webp?v=ad99358f',
      spots: {
        entry: [0.697, 0.857], glade: [0.635, 0.659], nest:  [0.846, 0.652],
        shoal: [0.423, 0.618], valley:[0.232, 0.672], trail: [0.383, 0.447],
        cave:  [0.187, 0.449], high:  [0.426, 0.223], cliff: [0.752, 0.313],
        ruins: [0.864, 0.168],
      },
    },
    /* ══ 野生刷怪（ver -862，Ray 的 F 表）══════════════════════════════════
       實作只有 modules/town.js 的 `wildActDue` 一支（鐵律 8）。規則：
       · `rate`＝隨機池的出怪率（每次抵達擲一次；踩過的格照樣擲）。
       · `fixed`＝必出格（每趟進圖各一次；「洞窟tiger只一次，下次進地圖再生」）。
       · **一趟進圖同一種怪不重複**（記在 town 的 wildDone，open() 歸零）。
       · 值寫 `{day,night}`＝日夜差分（日/晨＝day、黃昏/夜/午夜＝night，
         判定走 clock.band 的唯一一支 `wildVariant`）。
       · `where:'connector'`＝非末端限定（末端＝算出來的，鐵律 7）。
       · 入口不出怪（遭遇戰復活點）；safehouse 旗插著整套不動；acts 優先。 */
    wildSpawn: {
      rate: 0.25,
      fixed: {
        shoal:'sf_snake',                                        // 淺灘必出水蛇
        cave:'sf_tiger',                                         // 洞窟必出虎王（一趟一次）
        /* ⚠⚠ ver -1060（Ray：「夏爾森林斷崖邊固定出鹿骸」）：鹿骸回到**寫死一格**。
           -895 曾把它做成「擺在這一趟沒走進來的那個出口」，但 -1024 收局的條件
           已經改成「踏進結算點」，`endBattle` 那一套沒有人讀了 —— 現在它就是
           一隻**必出的野怪**，掛在 `fixed` 這條唯一還活著的路上。
           ⚠ 日夜差分照 `fixed` 的寫法（物件）。 */
        cliff:{ day:'sf_stag_rot', night:'sf_stag_nightmare' },  // 斷崖邊必出鹿骸
        /* ⚠ 鹿骸（結算怪）**不再寫死在斷崖**（ver -895）——見下面的 `endBattle`：
           它要擺在「這一趟沒走進來的那個出口」，寫死一格的話從神殿那頭下來的人
           第一格就撞到它。 */
        /* ⚠⚠ 遺蹟入口**不刷怪**（ver -878（-893 前用詞），Ray：「鹿主不變異是不會有戰鬥的」）——
           樹靈鹿主在這一格是**演出**不是遭遇：白天分支牠看一眼就走，黃昏分支
           變異成禍魘才開打（那一場是 acts 裡的 `sf_deer_nightmare`）。
           -870 這裡曾寫 `ruins:'sf_deer'`，那會讓沒變異的鹿主也被打一場。 */
      },
      /* ══⚠⚠ 結算怪（ver -895，Ray：「從 A 點進入，結算戰就發生在 B 點；從 B 點進入，
         結算戰就發生在 A 點；如果有 C 點，就發生在 A 或 B 點」）══
         夏爾森林兩個跨圖出口：`entry`（往下回夏爾村）與 `ruins`（往上進木雅克神殿）。
         從村子進來 ⇒ 鹿骸擺在 `ruins`；從神殿下來 ⇒ 擺在 `entry`。
         ⚠ 落點由 `modules/town.js` 的 `pickEndNode` 在**進圖那一刻**算一次並固定
           （鐵律 7/8：判定只有那一支，資料只說「結算怪是誰」）。
         ⚠ 日夜差分照舊（同 fixed 的寫法）。 */
      endBattle: { day:'sf_stag_rot', night:'sf_stag_nightmare' },
      pool: [
        { battle:{ day:'sf_bear_husk', night:'sf_bear_nightmare' } },  // 熊骸（日夜差分）
        { battle:'sf_hog' },
        { battle:'sf_lynx',  where:'connector' },                // 非末端限定
        /* 食腐鴉群 sf_crows：ver -2949 Ray「食腐鴉群整個回收掉」—— 卡、戰鬥卡、立繪、待機一起回收。 */
      ],
      /* ══ 鹿主的第二次機會（ver -879（-893 前用詞），Ray）══════════════════════════════
         「鹿主戰劇情只會出現一次，如果鹿主未變異日後則會在黃昏夜晚時段在夏爾森林
           隨機遇到，劇情從諾『牠好像不太歡迎我們』開始跑，進入戰鬥」
         「鹿主打完就沒了，不會出第二次，隨機遇到的機率是 5%」
         ＝白天在遺蹟入口碰到牠（牠看一眼就走）的那一輪，變異戰還沒發生 ——
           日後在森林裡任何一格（入口除外，那是復活點）的黃昏／夜晚有 5% 補演。
         ⚠ 三個條件各管一件事（鐵律 9）：
             need `sv_deer_met`  ＝見過牠（白天那一段演過了）
             not  `sv_deer_harm` ＝變異戰**還沒**打過（黃昏分支打完也會插這支旗）
             act.flag 同一支     ＝這一場演完就永遠不再出
         ⚠ `storyBattle:true`＝劇情戰（打輸回檔，不是被抬回旅店）；回檔點落在
           抵達這一格的第一拍 —— 讀回來是「站在這一格、還沒遇到」，95% 走得掉。 */
      encounters: [
        { need:'sv_deer_met', not:'sv_deer_harm', rate:0.05,
          band:['Dusk','night','midnight'],
          act:{ flag:'sv_deer_harm', storyBattle:true, lines:[
            /* 現身（獨場，同初見那一段的出場序：先出圖，才有人開口）。 */
            { speaker:'NOUVELLE', text:'', portrait:{ char:'NOUVELLE', show:false },
              hide:['SORANA','RENNA','NOUVELLE','ANYA'], checkpoint:true,
              cgBack:'resources/enemy/mon_shinierforest_deerlook.webp', auto:2000 },
            nou('cringe','牠好像不太歡迎我們……'),
            any('desperate','……！！'),
            Object.assign(any('terrify','有什麼……要來了！'),
              { tintHold:'nightmare', se:'se_flight_heartbeat', bgm:'lostplace' }),
            { speaker:'ANYA', text:'', portrait:{ char:'ANYA', show:false },
              hide:['SORANA','RENNA','NOUVELLE','ANYA'],
              fx:'purpleflame', se:'se_enemy_roardeer',
              cgBack:'resources/enemy/mon_shinierforest_deernightmare.webp', auto:2200 },
            ren('cringe','那是……'),
            ren('callangry','禍魘！'),
            { battle:'sf_deer_nightmare' },
            /* 戰後只收尾一句就放人走（**不接紮營那一段** —— 那是森林行第一天、
               在遺蹟入口的戲，接在這裡會把劇情推到不對的地方）。
               ⚠⚠ 這一句是**沿用**索菈娜在初見那一段的台詞（Ray 的稿），不是我寫的新詞
                 —— 這一段 Ray 只指定「從諾那句跑到進戰鬥」，戰後沒給稿，
                 所以只借一句收尾、不自己編對白。要加戲等 Ray 的稿。
               ⚠ 曲子要**自己接回**森林的 misty：`lostplace` 是持續狀態，
                 而這一段不經過 `enter()`（不會重新套節點的 bgm）。 */
            /* ⚠ 曲子**不寫在這裡**（ver -913）：戰鬥卡的 `bgmAfter:'@town'` 會把
               森林那一首接回來（-912 之前是靠這一拍手動寫 `bgm:'misty'`，而
               遺蹟入口那一段的同一場戰鬥沒有人寫 —— 那正是 Ray 回報的「打完還在放
               lostplace」）。鐵律 7/8：一件事一個地方做。 */
            Object.assign(sor('guardtalk','可惡！連森林的守護神都被侵蝕了！'),
              { cgBack:null, stage:7 }),   // 同一個里程碑（鹿主打完）＝同樣升 S7
          ] } },
      ],
    },
    /* ⚠ 地圖教學**已拉掉**（ver -928，Ray：「那就把地圖教學拉掉」）。
       原本是入口 intro 演完彈一次雪鐵龍箭指槍棺地圖鈕（`tips` 的 `at:'map'`）——
       但那個暗罩把整個上半壓黑、被指的鈕又被抬起來的槍棺蓋住，讀起來就是
       「索菈娜講完話畫面就黑了」（Ray 連報數次的那片黑幕）。地圖鈕自 ver -899
       起本來就常駐在槍棺上，不必再教一次。
       ⚠ `openHint` 那一邊的分層修正留著（見 modules/story.js）：吊墜／齒輪那兩則
         提示的箭以前同樣被門吃掉，那是另一個要修的洞。 */
    nodes: {
      /* 入口＝遭遇戰復活點，**不可以有戰鬥**（§6.5.2 的鐵條）。下方回村（野外）。 */
      /* ⚠ `rest:true`（ver -1026，Ray：「像夏爾森林這種連結兩個地圖的地方，就要把
         起點跟終點各設一個結算點」）—— 這張圖的兩端（`entry` 通夏爾村、`ruins`
         通神殿）都是結算點。哪一端是起點、哪一端是終點由**這一趟從哪邊進來**決定
         （判定在 modules/town.js 的 `pickEnds`）：起點不出怪、終點必出結算怪。 */
      entry: { bg:'forest_entry', name:'夏爾森林　森林入口', rest:true,
        exits:{ up:'glade', down:'@shinier:wild' },
        /* ══ 森林入口（ver -870，Ray 的森林行稿）══ 出發前的叮嚀＋地圖教學。 */
        acts:[ { flag:'sv_forest_intro', need:'sv_forest_go', lines:[
          sor('remind','別走散囉，真的迷路的話就看看地圖吧。'),
          sor('remind','往懸崖方向走，馬上就到。'),
          ren('smile','姑且問一下——『馬上』是……？'),
          sor('smile','大概天黑前能到吧。'),
          ren('die',''),
          any('die',''),
          nou('awkward',''),
          sor('readysmile','好啦，出發囉。'),
        ] } ] },
      /* 戰①。⚠ **沒有 up**：北面是斷崖（設計的「不要一直線走到」）。 */
      glade: { bg:'forest_glade', name:'夏爾森林　林間空地',
        exits:{ left:'shoal', right:'nest', down:'entry' } },
      nest:  { bg:'forest_nest', name:'夏爾森林　獸巢',
        exits:{ back:'glade' } },                       // 支線：選打，掉素材
      /* 戰②。 */
      shoal: { bg:'forest_shoal', name:'夏爾森林　淺灘',
        exits:{ up:'trail', left:'valley', right:'glade' } },
      valley:{ bg:'forest_valley', name:'夏爾森林　河谷',
        exits:{ back:'shoal' } },                       // 支線：採集
      /* 戰③。 */
      trail: { bg:'forest_trail', name:'夏爾森林　舊獵道',
        exits:{ up:'high', left:'cave', down:'shoal' } },
      cave:  { bg:'forest_cave', name:'夏爾森林　岩窟',
        exits:{ back:'trail' } },                       // 支線：寶箱
      /* 戰④。 */
      high:  { bg:'forest_highland', name:'夏爾森林　高地',
        exits:{ right:'cliff', down:'trail' },
        /* ⚠⚠ **stage6 之前走不到斷崖邊**（ver -925，Ray：「Stage6 之前夏爾森林
           只能走到懸崖邊的前一個圖，懸崖邊不開放」）—— 高地是「懸崖邊的前一個圖」，
           所以擋的是**它往右那一條**。擋在 `exitsOf`（`exitFrom`）＝箭頭不出現。
           ⚠ 斷崖邊是往遺蹟入口的唯一通路，所以這一條同時把神殿擋在 S6 之後。 */
        exitFrom:{ right:6 } },
      /* 終點前的喘息格（無戰）：日後 checkpoint／劇情拍放這裡。 */
      cliff: { bg:'forest_cliff', name:'夏爾森林　斷崖邊',
        exits:{ up:'ruins', left:'high' } },
      /* 終點：遺蹟入口 —— 背景 ver -870 換 Ray 新交的 ruins_shinier_entrance
         （單張、無時段差分；舊 Ruins_Entrance_* 已被美術收走）。
         進遺蹟本體是另一張圖，等 Ray 的規劃（遺蹟背景美術重製中）。 */
      /* ⚠ `rest:true`（ver -1026）：另一端，說明見上面的 `entry`。
         ⚠ 底下的 `noWild` 留著 —— 它擋的是**隨機雜怪**；結算怪是指定遭遇，照樣會出
           （正是 Ray 在 -879 說的「神殿入口**除了鹿主戰之外**是安全區」）。 */
      ruins: { bg:'ruins_shinier_entrance', name:'夏爾森林　遺蹟入口', rest:true,
        exits:{ back:'cliff', up:'@shinier_ruins' },   // 往上＝進神殿（ver -875）
        /* ══ 出航（ver -1221，Ray：「入口在遺跡入口，往左走是出航」）══
           木雅克神殿在大地圖上是**降落得了**的地點（flight 的 PLACES，stage8 起），
           所以這一格要有回天上的路。
           ⚠⚠ **掛在左邊**不是預設的下方：這一格的下方是 `back`（回斷崖邊），
             而 `exitsOf` 的 `back` 在沒有來時方向時就是退回「下」——
             兩者搶同一格的話，降落進來會**走不回斷崖邊**。
           ⚠ `flag:'got_ship'` 同其他城：船還沒到手就不給（那是一去不回的前置）。 */
        /* ⚠ `fromStage:8`（ver -2241，Ray：「神殿攻略完成才會開 用stage分」）：神殿收尾（deepaltar 的 sr_altar）演完
             被帶回夏爾村、`sv_s8_home` 第一拍升 S8 —— 所以 S8 ＝神殿攻略完成。之前這一格沒有出航方向。 */
        /* ⚠ ver -2258：夏爾村的任務（到科爾文來訪那一段）結束前，從這裡也不能出航（同村子廣場那一條）。 */
        sail:{ dir:'left', flag:'got_ship', fromStage:8,
               hold:{ until:'sv_s8_corvin', lines:[ { speaker:'NARRATION', text:'不能丟下伙伴。' } ] } },   // 台詞 ver -2260（Ray）
        /* ⚠⚠ **這一格不出野怪**（ver -879，Ray：「神殿入口除了鹿主戰之外是安全區，
           不出怪」）——它是神殿的門口／回程的落腳處，不是獵場。
           ⚠ 擋的只有 `wildSpawn` 的 fixed／pool；**指定遭遇（鹿主）照跑** ——
             那是劇本，不是遭遇（判定見 modules/town.js 的 wildActDue）。 */
        noWild: true,
        /* ══ 樹靈鹿主（ver -870，Ray 的森林行稿）══ 兩個分支＝兩段 acts（同一支
           flag，先到先演）：**黃昏前**（hourOfDay [5,17]）鹿主看一眼就走；
           **黃昏後**（沒寫 hourOfDay＝上面那段不成立就輪到它）鹿主變異成禍魘開打。
           ⚠ 鹿主的「出現」＝中景層 `cgBack`（背景之上、**立繪之下** —— Ray：
             「角色圖層應該在樹靈鹿主之上」）；差分切換走軟淡入不轉黑。
           ⚠ 稿上分支1「安：『祂在看我們……』Nouvelle_SI_Cringe」——說話者與差分
             對不上，視為筆誤照分支2的樣子用**諾**（Ray 要改再說）。 */
        acts:[
          { flag:'sv_deer_met', need:'sv_forest_intro', hourOfDay:[5,17], lines:[
            /* 出場序（ver -874，Ray：「先出背景，再出鹿主，然後才是立繪對話」）——
               背景在抵達那一拍已就位；這一拍鹿主獨場（無立繪），auto 一拍後才開講。 */
            { speaker:'SORANA', text:'', portrait:{ char:'SORANA', show:false },
              cgBack:'resources/enemy/mon_shinierforest_deer.webp', auto:2200 },
            /* ══ 立繪規則（ver -878，Ray 定案）══ 撤立繪**只為讓鹿主完整露出的那
               幾禎**（初登場／轉頭／異化的獨場拍＝hide 清場）；那一禎結束後對話照常
               上立繪，而且從鹿主現身起一律吃「戰鬥中對話立繪尺寸」（稍小 ——
               config.castStage.battleTalkScale，story.castLayout 看 stageCgBack 自動套）。 */
            sor('surprise','竟然是……樹靈鹿主！'),
            ren('shockcalm','那是什麼？很麻煩嗎？'),
            sor('remind','那是傳說中的森林之神，'),
            sor('remind','所以我也不知道好不好吃。'),
            ren('scarejump','妳就沒有一點敬畏之心嗎！'),
            /* 轉頭＝鹿主獨場（清場那一禎，ver -871/-878）。 */
            { speaker:'NOUVELLE', text:'', portrait:{ char:'NOUVELLE', show:false },
              hide:['SORANA','RENNA','NOUVELLE','ANYA'],
              cgBack:'resources/enemy/mon_shinierforest_deerlook.webp', auto:2000 },
            nou('cringe','祂在看我們……'),
            nou('surprise','啊。'),
            /* ⚠ stage6 的**另一個**結尾（ver -923，Ray：「stage6 結尾修正至擊敗鹿主，
               或鹿主離開以後」）：白天分支牠看一眼就走 —— 那一刻同樣進 S7
               （與黃昏分支打完鹿主是同一個里程碑，鐵律 7：兩條路一個答案）。 */
            Object.assign(nou('surprise','走掉了。'), { cgBack:null, stage:7 }),
            /* 自由行動，可直接進入遺蹟（遺蹟本體地圖未實裝——等 Ray 的規劃）。 */
          ] },
          { flag:'sv_deer_met', need:'sv_forest_intro', storyBattle:true, lines:[
            /* 出場序同上（ver -874（-893 前用詞））。
               ⚠⚠ **這一段不落回檔點**（ver -879，Ray：「鹿主戰戰敗退回懸崖戰後」）——
                 落在這裡的話讀回來是「站在遺蹟入口、鹿主正要現身」，那條路只有
                 一個方向：再打一次同一場。退回**斷崖那一場打完**才是「能去買藥、
                 換裝、再來一次」的地方（§6.5.2「落在強制鏈中間的 checkpoint 等於沒有」）。
                 那一筆是引擎自己落的（有戰鬥的段落演完 → enter() 的 act 收尾），
                 所以這裡**什麼都不用寫** —— 拿掉 -874 的 `checkpoint:true` 就是了。 */
            { speaker:'SORANA', text:'', portrait:{ char:'SORANA', show:false },
              cgBack:'resources/enemy/mon_shinierforest_deer.webp', auto:2200 },
            /* ══ 立繪規則同分支1（ver -878）：只有鹿主獨場的那幾禎清場，
               對話照常上立繪、吃「戰鬥中對話立繪尺寸」。 */
            sor('surprise','竟然是……樹靈鹿主！'),   // 劇情戰的回檔點：站在遺蹟入口、可自由行動
            ren('shockcalm','那是什麼？很麻煩嗎？'),
            sor('remind','那是傳說中的森林之神，'),
            sor('remind','所以我也不知道好不好吃。'),
            ren('scarejump','妳就沒有一點敬畏之心嗎！'),
            /* 轉頭＝鹿主獨場（清場那一禎，ver -871/-878）。 */
            { speaker:'NOUVELLE', text:'', portrait:{ char:'NOUVELLE', show:false },
              hide:['SORANA','RENNA','NOUVELLE','ANYA'],
              cgBack:'resources/enemy/mon_shinierforest_deerlook.webp', auto:2000 },
            nou('cringe','牠好像不太歡迎我們……'),
            any('desperate','……！！'),
            /* 紫紅負片＋心跳＋換曲（ver -877，Ray：「紫紅負片時播放心跳音，同時 BGM
               轉 Lost_place4，保持到進戰鬥」）——bgm 是持續狀態，battle 卡同一首
               ＝開打也不換；tint 的出口＝進戰鬥（story.stopTint 自動收）。 */
            Object.assign(any('terrify','有什麼……要來了！'),
              { tintHold:'nightmare', se:'se_flight_heartbeat', bgm:'lostplace' }),
            /* 異化＝鹿主獨場（ver -877/-878，Ray：「安雅說『有什麼要來了』之後就撤
               角色立繪」＋**一次性紫炎**蓋住換圖；負片持續到進戰鬥）。
               ⚠ 吼聲與紫炎**同一拍**（ver -879，Ray：「鹿主變異同時給這個音效」）——
                 se 與 fx 都在 fireOneShot 裡同步發（鐵律 8），不必另排時序。
                 音檔 2.4 秒，這一拍 auto 2200＋下一句的打字，聽得完。 */
            { speaker:'ANYA', text:'', portrait:{ char:'ANYA', show:false },
              hide:['SORANA','RENNA','NOUVELLE','ANYA'],
              fx:'purpleflame', se:'se_enemy_roardeer',
              cgBack:'resources/enemy/mon_shinierforest_deernightmare.webp', auto:2200 },
            /* 變身完成 → 立繪恢復（ver -878，Ray：「鹿主完成變身後恢復角色立繪」）。 */
            ren('cringe','那是……'),
            ren('callangry','禍魘！'),
            { battle:'sf_deer_nightmare' },
            /* ══ 戰後：紮營討論（Ray 稿，台詞一字未改）══
               ⚠ 收圖（cg:null）掛在**戰後第一拍**：battle 拍的分支先 return、
                 不跑 applyPersist —— 掛在它身上會被整個忽略（ver -870（-893 前用詞） 踩過）。
               ⚠⚠ `sv_deer_harm`＝**鹿主變異戰打完了**（ver -879，Ray：「鹿主打完就
                 沒了，不會出第二次」）。它與 `sv_deer_met`（見過鹿主）是兩件事：
                 白天分支只插後者，所以那一輪日後還會在黃昏／夜晚隨機遇到（見
                 wildSpawn.encounters）。誰插：這一段、或那一場隨機遭遇，**演完才插**
                 （打輸回頭還要能再打）；誰拔：沒有人。 */
            /* ⚠ `stage:7`（ver -884，Ray：「把擊敗鹿主後的對話劃作 stage7」）——
               **從這一句起**就是第七章（紮營討論那一整段）。寫在戰後第一拍：
               戰鬥拍的分支先 return、不跑 applyPersist（同 cgBack:null 那個坑）。 */
            Object.assign(sor('guardtalk','可惡！連森林的守護神都被侵蝕了！'),
              { cgBack:null, flags:['sv_deer_harm'], stage:7 }),
            ren('upsetstare','妳剛剛不是還想吃人家……'),
            sor('embarrass','好奇嘛！'),
            sor('smile','不過，天要黑了！不如先紮營吧？'),
            ren('think','……'),
            ren('talkwork','不。'),
            ren('ask','現在紮營，萬一有更多禍魘出沒，會被遺蹟跟森林夾擊。'),
            nou('shock','！！'),
            { speaker:'PLAYER', blank:true },
            ren('commandsoft','沒錯。要嘛回頭，要嘛在這裡直接把佔據遺蹟的禍魘掃蕩掉。'),
            ren('askserious','安雅小姐，妳可以嗎？'),
            any('answer','我、我沒問題！'),
            nou('steady','我也沒問題。'),
            ren('talkwork','那就這樣了。'),
            ren('bow','索菈娜小姐，感謝您的帶路。'),
            sor('talk','妳在說什麼啊？我當然也要一起去啊！'),
            ren('pause','欸？'),
            sor('talk','那是當然的吧！把你們拉到這裡來丟著，我晚上哪還睡得著？'),
            ren('smile','驅逐禍魘聖王廳的職責，索菈娜小姐不用在意的。'),
            sor('lauaghbig','嘴上越是說著不在意，心裡會越糾結吧！'),
            ren('lookaway','……'),
            ren('lookawaytalk','那……您的人身安全，恕我們無法負責了。'),
            Object.assign(sor('readysmile','噢！'), { flags:['sv_ruins_ready'] }),
            /* ⚠ ver -928：「待續」那張卡**撤了**（Ray：「戰勝鹿主後的待續移除」）——
               它是遺蹟本體還沒實裝時的收尾，現在神殿整張圖與 stage7 都在了，
               玩家自己走上去就是（`sv_ruins_ready` 那支旗照舊留著）。 */
          ] },
        ] },
    },
  },

  /* ══════════════════════════════════════════════════════════════════════
     木雅克神殿（ver -875；-876 依 Ray 更正縮編：「不是所有 ruin 都是木雅克神殿，
     只有 ruin_shinier 才是」——**只用 Ruins_shinier_* 那幾間**，
     其餘 Ruins_*（星象室/石柱林/圓形大廳/石棺室/地下泉/下行石階/王座間/寶物庫
     ＋平圖四張）是**別座遺蹟**的素材，留給日後的圖）
     · 主幹：前廳→長廊→三叉拱道（樞紐）→石橋→**深部祭壇（終點）**；
       三叉拱道直走＝崩塌走道（假正路），石橋右轉＝第二條崩塌走道。
     ⚠⚠ **這座圖沒有自己的入口節點**（ver -879，Ray：「遺蹟入口位於夏爾森林，
       木雅克神殿不要再擺一個入口」）：入口就是**夏爾森林的『遺蹟入口』那一格**
       （它的 bg 正是 ruins_shinier_entrance）—— 擺兩個等於同一個地方走兩次。
       所以 `entry` 是前廳，前廳往下退**直接回森林**。
     · 遺蹟每步 30 分鐘；荒野規則同森林（不打烊、開圖走過才亮）。
     · ⚠ 還沒有怪與劇情（Ray 的稿未到）；槍棺地圖的手繪圖未交（`map:` 空著）。 */
  shinier_ruins: {
    name: '木雅克神殿',
    eventDate: 'muyak',   // 第一次進來的日子（ver -2112，蕾娜返回帝都那一段念的日期；modules/town.js 的 open 記）
    storyStages:[6,7],   // ver -1739 章節窗：窗外這座城的劇情一律不觸發（modules/town.js 的 storyWindow）
    entry: 'antechamber',        // ＝這座圖的第一格（入口在森林那邊，見上）
    /* ══ Stage 8 的入口（ver -956，Ray：「神殿攻略結束後自動跳轉回索拉娜家，
       三秒淡入規則」＋「Stage8 起始時間是 stage7 結束後的下一個中午 12 點」）══
       神殿收尾那一段（`deepaltar` 的 `sr_altar`）演完 → 這道閘門接手：
       推時鐘到**下一個中午 12 點** → 三秒淡出 → 人放到索菈娜家 → 那一格的
       `sv_s8_home` 接著演。
       ⚠⚠ **`goto` 是跨圖的 `@地圖:節點`**（forceGo 的新分支，ver -956）：
         索菈娜家在 `shinier`，不是這張圖。
       ⚠ 兩件事併在同一道閘門是刻意的：它們是**同一個轉場**的兩半（時間跳過去、
         人搬回去）。拆成兩道的話，時鐘那一道會在玩家還沒離開神殿時就先跳。
       ⚠ 時鐘一定要在轉場**之前**推（clockGate 就是這個順序）：下一格的背景
         才會用推完之後的時段挑（半夜走出神殿不該看到夜景配中午的戲）。
       ⚠ `need` 用 `sr_altar`（那一段演完才記）—— 打輸回頭重演也不會提早觸發。 */
    gates: [
      { flag:'sv_s8_noon', need:'sr_altar', clockTo:12, goto:'@shinier:sorahome' },
    ],
    bgm: 'frosylva',         // PeriTune_Frosylva（ver -876，Ray 指定）
    storyExplore: true,
    wilderness: true,
    mist: 1,                 // 小地圖走過才亮（ver -877，Ray；沒人帶路）
    /* ══ 遺蹟每步 **10 分鐘**（ver -917，Ray：「遺蹟內每次移動10分鐘好了，
       比城市還大不合理」）══ -871 原本是半小時，那是照「野外60／遺蹟30／城村10」
       的分級來的 —— 但神殿有 21 格（帝都才 12），全清一趟要走 40 步：
       半小時一步＝遊戲內 20 小時，一座遺蹟吃掉快一天。
       ⚠ 森林那條（60）不動：Ray 只改遺蹟。 */
    stepMin: 10,
    /* ══ 槍棺地圖（ver -911；-912 換成極簡版）══ 美術照 ver -909 的拓樸畫
       （權威佈局＝`resources/map/_layout_shinier_ruins.png`）。
       `spots`＝各節點的墨點在圖上的比例座標。
       ⚠⚠ **是量出來的，不是估的**：座標的唯一來源是美術那邊跑
         `tools/map_check.py` 產出的 `resources/map/_spots_shinier_ruins.json`
         （抓墨點 → 用連通元件驗每一條邊真的有接上 → 印比例座標），
         這裡照抄，**不要用眼睛在圖上估**。
       ⚠ 圖上會有幾顆**畫線轉折用的墨點**，長得跟節點一樣但沒有名字 —— 不算節點。
       ⚠ 入口（Entrance）畫在圖上是為了讓玩家看得懂，但它是**夏爾森林**的格子，
         不是這張圖的節點，所以 `spots` 裡沒有它（json 裡有，抄過來時要濾掉）。
       ⚠⚠ 抄完要**驗一次方向**：每一條出口的方向必須等於兩顆墨點的相對位置
         （`left` 的鄰居在左…），否則小地圖與畫面上的箭頭會互相矛盾。
         判準同 `tools/map_layout.py` 那一支，21 格全部驗過。
       ⚠ `?v=5`：同一個檔名的第五版（18格 → -908 → -909 → 極簡重畫 → 拱門不描磚／
         齒輪收輻條／補齊墨點），同名覆蓋必掛（§5）—— 不掛的話瀏覽器會拿舊圖配新座標。
       ⚠⚠ **整份重量，不准沿用**（ver -914）：第五版只改了四格的畫法，但那是**整張
         重新生成**的圖 —— 21 格的墨點全部位移了 **16~64px**（`well` 0.371→0.392、
         `darkbridge` 0.120→0.183）。「只有四格變了所以其餘照抄」會讓十幾個光點
         偏出墨點，而且畫面上看起來只是「有點歪」，很難查。 */
    map: {
      img: 'resources/map/map_ruins_shinier.webp?v=a9959e65',
      spots: {
        antechamber:[0.544, 0.722], corridora:[0.394, 0.724], crossway:[0.392, 0.576],
        well:[0.392, 0.522], stairup:[0.232, 0.580], brazier:[0.236, 0.469],
        collapsed:[0.088, 0.474], mural:[0.085, 0.570], bridge:[0.232, 0.347],
        deepaltar:[0.231, 0.249], colossus:[0.356, 0.338], machine:[0.491, 0.336],
        corridorb:[0.750, 0.731], stairdeep:[0.768, 0.604], catacomb:[0.768, 0.463],
        hollow:[0.768, 0.362], prison:[0.653, 0.362], deepspring:[0.769, 0.246],
        rift:[0.905, 0.266], darkbridge:[0.908, 0.183], mosschamber:[0.896, 0.373],
      },
    },
    /* ══⚠⚠ 野生刷怪（ver -913，Ray：「不出怪的地方：樓梯、裂隙。其他地方必出怪，
       怪的清單等等再補」）══ 實作在 modules/town.js 的 `wildActDue`（鐵律 8）。
       ⚠⚠ **`pool` 還是空的**：Ray 的怪表還沒到 —— 空的就是「這一格擲了但抽不到人」，
         畫面上不會有任何錯誤訊息，也不會擋住探索。**不要自己填怪**（同護符與
         gunUpgrade 配方那兩批：卡沒到就先空著）。
       ⚠ `rate:1` ＝「其他地方必出怪」：不出怪的那幾格由節點自己的 `noWild` 宣告
         （樓梯兩格＋裂隙，加上三個安全點），不在這裡列名單 —— 名單會與節點走鐘。
       ⚠ 入口那一格（`entry`＝前廳）本來就不出怪（遭遇戰復活點，§6.5.2）。
       ⚠ 這張圖只有一個跨圖出口（末端型）⇒ `pickEndNode` 回 null，
         結算怪日後由 `fixed` 指定（等 Ray 的清單）。 */
    wildSpawn: {
      rate: 1,
      /* ══ 場域限定的兩隻 ＝ 必出格（`fixed`：一趟進圖各一次）══
         Ray 的表：鎖鍊聖徒「地牢限定」、監查者「斷橋限定，每次進地圖只出一次」。
         ⚠ `fixed` 的語意本來就是「這一格必出、一趟一次」，所以第二句不必另外做。 */
      fixed: {
        prison:'ruins_saint_prison',          // 地牢（石牢區）限定
        darkbridge:'ruins_saint_inspector',   // 斷橋限定（結算怪）
        /* ver -1060（Ray：「神殿壁畫廳固定出王的容器」）。
           ⚠ 牠也在 `pool` 裡（不限場域）—— 不必拿掉：`fixed` 先出，而一趟進圖
             **同種不重複**（`wildDone`），所以不會再抽到牠。 */
        mural:'ruins_halo_ring',              // 壁畫廳必出王的容器
      },
      /* ══ 隨機池（`rate:1` ＝其他每一格必出，除了 `noWild` 的那六格）══
         ⚠ 一趟進圖**同種不重複**（`wildDone`）：所以池子有幾隻，一趟就打幾場。
         ⚠ `where:'connector'` ＝非末端限定（末端是算出來的，鐵律 7）。 */
      pool: [
        { battle:'ruins_halo_ring' },     // 王的容器：不限場域
        { battle:'ruins_heartripper' },   // 撕心者：不限場域
        { battle:'ruins_bellwalker' },    // 喪鐘：不限場域
        /* 覆骨者：**非末端限定**（`where:'connector'`，末端是算出來的，鐵律 7）。
           ⚠ ver -920 圖進庫了（Ray：「mon_beast_bonemaw 補上」），-919 那一版
             因為缺圖暫時抽掉，現在放回來。 */
        { battle:'ruins_bonemaw', where:'connector' },
      ],
      /* ══ 指定遭遇（排在 fixed／pool 之前；由上往下取第一個成立的）══════════ */
      encounters: [
        /* ① **劇情中第一隻必定是巨型聖徒**（Ray 的表）＋打完那兩句。
           ⚠ `rate:1` ＋ `not` 那支旗 ⇒ 進圖之後**第一格出得了怪的地方**就是牠，
             打完插旗、這一輪不再出現（旗**演完才記**，打輸回頭還遇得到）。
           ⚠ `storyBattle:true` ＝劇情戰：打輸走回檔那條路，不是「回入口再打一次」。 */
        { not:'ruins_thug_met', rate:1,
          act:{ flag:'ruins_thug_met', storyBattle:true, lines:[
            { battle:'ruins_saint_thug' },
            nou('shock','剛剛那個是……聖徒？'),
            ren('pause','……'),
          ] } },
        /* ② **開門事件之後，巨像廳的鳴鐘者**（結算怪）。
           ⚠⚠ `need:'ruins_gate_open'` —— **這支旗還沒有人插**（鐵律 9）：
             「開門事件」是 Ray 的劇本（石橋盡頭那道門，圖已入庫＝
             `Ruins_shinier_Bridgeopen`）。旗名先取這個，插旗的那一拍由那一段自己認領；
             同一支旗也給石橋的 `bgWhen` 用（見那一格的註解）。
           ⚠ `at:'colossus'` ＝這一筆只在巨像廳成立（`wildActDue` 的欄位）。 */
        { at:'colossus', need:'ruins_gate_open', not:'ruins_bell_done', rate:1,
          act:{ flag:'ruins_bell_done', lines:[ { battle:'ruins_bellreacher' } ] } },
      ],
    },
    nodes: {
      /* ══ 21 格 —— **照 Ray 畫的 `resources/map/map_ruins_shinier.png` 排**（ver -907）══
         Ray：「map_ruins_shinier 照這張排」。那張圖是**權威佈局**：節點、連線、
         以及**每一格在圖上的相對位置**都照抄，方向就取那個相對位置
         （左邊的鄰居掛 `left`、上面的掛 `up`…）—— 這樣小地圖與畫面上的箭頭才一致。

         **形狀**（ver -908 Ray 再修：兩個環的合攏邊都切掉了 ⇒ 現在是**一棵樹**）：
           · 主幹　前廳 → 長廊 → 岔道 → 上行石階 → 養息之間 → 石橋 → 深部祭壇
           · 另一支　前廳 → 拱門長廊 → 下行深階 → 墓道 → 苔穴岔道 →（三個方向）
           · 抉擇點　前廳(3)・岔道(3)・養息之間(4)・苔穴岔道(4)・巨像廳(2)
           · 末端 7　圓井房・壁畫廳・深部祭壇・古代機械・石牢區・命之泉・黑暗斷橋
             （ver -909：黑暗斷橋改掛在地底裂隙上 ⇒ 石牢區變末端、地底裂隙變過道）
           ⚠ **沒有環是 Ray 的決定**（-908 明確要求斷開巨像廳↔深部祭壇、
             命之泉↔地底裂隙那兩條合攏邊）—— 不要「順手」把它接回去。

         ⚠⚠ **每一格的度數都在那張背景圖畫得出的範圍內**（-890 的規矩，逐張看過）：
           巨像廳 3（巨像在正後方不是路，左右各一道火光拱門＋來向 ⇒ 它的三向剛好
           就是 `left`／`right`／`down`，與 Ray 的圖完全對上）、前廳／岔道／火盆／
           苔穴岔道 4、其餘十六張只有一條路（過道 2 端、末端 1 端）。
         ⚠⚠ **同一條邊的兩端一定相反**（up↔down、left↔right，＝「左進右出、上進下出」，
           ver -405）—— 破了它就是 ver -902 那個「一直按同一個方向在兩格之間彈」。
           `tools/script_lint.py` 會驗這一條與單向邊。
         ⚠ 兩處「彎過去」的連線（深部祭壇↔巨像廳、地下泉水↔地底裂隙，圖上是繞一段的
           括號線）取**兩格的相對位置**定方向：巨像廳在祭壇的下方 ⇒ 祭壇 `up`／巨像 `down`；
           地底裂隙在地下泉水的右邊 ⇒ 泉水 `right`／裂隙 `left`。
         ⚠ 末端一律只寫 `back`：它由 `exitsOf` 現算成「來時方向的反向」，永遠不會反。
         ⚠ 這張圖沒有自己的入口節點（ver -879）：入口就是夏爾森林的「遺蹟入口」。 */

      /* ── 入口這一帶 ── */
      /* ══⚠⚠ **安全點（安全區）**（ver -913，Ray：「養息之間跟命之泉、前廳這三個是
         安全點，進入就結算戰鬥」）══ `rest:true` ＝走進去就閉棺結算（判定與交棒在
         modules/town.js 的 `restActDue`；沒打過架就不作動）。
         ⚠ 三格一律 `noWild`：Ray 點名的不出怪清單是「樓梯、裂隙」，但**安全點**
           三個字本身就是「這裡不會有東西撲上來」—— 而且它們是這一局的收尾點，
           在收尾點刷怪等於「先打一場再結算」。要改成會出怪，把 noWild 拿掉就好。 */
      antechamber:{ bg:'ruins_shinier_antechamber', name:'木雅克神殿　前廳',
        rest:true, noWild:true,
        /* 圖上：長廊在左、拱門長廊在右、遺蹟入口在下。 */
        exits:{ left:'corridora', right:'corridorb', down:'@shinier_forest:ruins' },
        /* ══ stage7 開場（ver -923，Ray 交稿）══ 走進神殿的第一段＋迷宮機制解說。
           ⚠ 機制那兩句是**旁白**（名字欄空著）：Ray 的稿沒有指定說話者，而它講的是
             規則不是劇情。要改成索菈娜說（她小時候來過）只要把那兩拍換成 `sor(...)`。 */
        acts:[ { flag:'sr_intro', lines:[
          nou('surprise','好厲害的遺蹟……！'),
          sor('amaze','會嗎？不就是些破石頭嘛。'),
          sor('lauaghbig','小時候我們還常跑來這邊探險呢。'),
          ren('ask','誰家小孩會跑整整一天路程——'),
          sor('idea',''),
          ren('sighsweat','當我沒說。'),
          any('scare',''),
          nou('worry','安雅小姐，妳還好嗎？'),
          any('nervous','這裡……很奇怪。'),
          ren('think','確實。有火有光，好像有人在使用這個地方一樣。'),
          sor('amaze','不可能吧？魔獸都從這邊冒出來耶？'),
          ren('talkwork','而且木雅克遺蹟是聖王廳列入目錄的禁地。'),
          ren('talkserious','當年考古人員可是摸著黑進去臨摹壁畫的。'),
          /* 深處傳來的嘶吼（Ray 的稿）：獨立一拍，`auto` 讓它自己過去 ——
             台上有人的無台詞拍本來要點擊（§6.5），但這一拍是**聲音**不是表演。 */
          { speaker:'NARRATION', text:'', se:'se_monsterroardeep', auto:1800 },
          any('nervous',''),
          nou('front','沒事，有我們在呢。'),
          ren('command','在這裡站著想也沒用，進去一探虛實吧！'),
          { speaker:'NARRATION', text:'踏破的區域會顯示在地圖上。' },
          { speaker:'NARRATION', text:'找到安全點可結算戰鬥，回復狀態。' },
        ] } ] },
      corridora:  { bg:'ruins_shinier_corridora', name:'木雅克神殿　長廊',
        exits:{ right:'antechamber', up:'crossway' } },
      crossway:   { bg:'ruins_shinier_crossway', name:'木雅克神殿　岔道',
        /* -900 的三岔（地表版，四時段差分）：長廊在下、上行石階在左、圓井房在**上**
           （ver -908，Ray：「把圓井房搬到岔道的上方」）。右邊那道留著不用。 */
        exits:{ down:'corridora', left:'stairup', up:'well' } },
      well:       { bg:'ruins_shinier_well', name:'木雅克神殿　圓井房',
        exits:{ back:'crossway' } },                    // 末端：一口深井，沒有出口
      /* 樓梯不出怪（ver -913，Ray：「不出怪的地方：樓梯、裂隙」）。 */
      stairup:    { bg:'ruins_shinier_stairup', name:'木雅克神殿　上行石階', noWild:true,
        /* ⚠ 階梯在正前方往上 ⇒ 按 `up` 就是拾級而上（Ray -890：「明明樓梯往上，
           箭頭卻只能往下」）；岔道在它右邊。 */
        exits:{ right:'crossway', up:'brazier' } },

      /* ── 火盆這一帶（環①） ── */
      /* ⚠ 養息之間**不是安全點**（ver -918，Ray：「把休養之間改成非安全區，
         把安全區移到 deepalter」）—— 它是這一層的十字路口（四向全用），
         安全點移到走到底的深部祭壇。名字留著（那是這個房間的樣子，不是機能）。 */
      /* ══ stage7 的兩段（ver -923，Ray 交稿）══
         ① 初次抵達：安雅指出「那個方向」。
         ② 開門之後再回來：A／B 兩種說法，差別在**開門之前有沒有去過石橋**
            —— 條件旗是 **`sr_bridge`**（石橋那一段對白的旗），見下方 `bridge`
            那一格的 ver -966 註解：那一段掛了 `until:'ruins_gate_open'`，
            所以 `sr_bridge` **只可能在開門之前立起來** ＝它本身就是那個快照，
            不必另外開一支旗（鐵律 7／9）。
            ⚠⚠ **ver -966 由 `seen_shinier_ruins_bridge` 改成 `sr_bridge`**
              （Ray：「應該要視開門事件前有沒有去過石橋來決定分支」）：
              `seen_*` 是「**現在**走過了沒」—— 開門之後才第一次走去石橋，
              它一樣會亮，回頭到這裡就跑出 A（「剛剛打開的，會是那扇門嗎？」），
              而那時他明明已經站在那扇開著的門前看過了。 */
      brazier:    { bg:'ruins_shinier_brazier', name:'木雅克神殿　養息之間',
        acts:[
          { flag:'sr_brazier', lines:[
            any('scare',''),
            nou('worry','安雅小姐，怎麼了嗎？'),
            any('point','那個方向……好像有什麼東西。'),
            ren('think',''),
            ren('talkwork','是什麼樣的東西呢？'),
            any('silent','我不知道……'),
            sor('amaze','嘿——'),
            sor('lauaghbig','好像小狗會說的話喔！'),
            /* 安雅的 Q 版驚嚇圖（Ray 的稿：安：CI_Anya_scared）。
               ⚠ ver -924 由**全螢幕插圖**改成**差分立繪**（Ray：「是 Q 版圖」「太大了」）
                 —— 它是反應圖不是場景畫，取景值與 cm/standCm 見 speakers.js。 */
            any('chibiscared',''),
          ] },
          { flag:'sr_gate_brazier', need:'ruins_gate_open', lines:[
            any('point','那邊……'),
            /* A：開門前去過石橋（`onlyIf`）／B：沒去過（`skipIf`）—— 同一段裡兩條
               支線，靠條件拍分岔（ver -656 的既有機制），不複製兩個 act。 */
            Object.assign(ren('think','……剛剛打開的，會是那扇門嗎？'),
                          { onlyIf:'sr_bridge' }),
            Object.assign(sor('lauaghbig','妳還真喜歡那個方向呢。'),
                          { skipIf:'sr_bridge' }),
            Object.assign(any('die',''),
                          { skipIf:'sr_bridge' }),
            Object.assign(ren('evaluate',''),
                          { skipIf:'sr_bridge' }),
            Object.assign(ren('evaluateclosemouth','就去看看吧。說不定跟剛才的機關有關聯呢。'),
                          { skipIf:'sr_bridge' }),
          ] },
        ],
        /* ⚠ 名字由「火盆」改成「養息之間」（ver -908，Ray）。**節點 id 不動** ——
           旗標（`seen_shinier_ruins_brazier`）、腳本、存檔都指著它，改 id 等於把
           那些全打斷；玩家看得到的只有 `name`。
           -900 的三岔（中層版）＝這張圖的十字路口：上行石階在下、崩塌走道在左、
           石橋在上、巨像廳在右。四向全用。 */
        exits:{ down:'stairup', left:'collapsed', up:'bridge', right:'colossus' } },
      collapsed:  { bg:'ruins_shinier_collapsed', name:'木雅克神殿　崩塌走道',
        exits:{ right:'brazier', down:'mural' } },
      mural:      { bg:'ruins_shinier_mural', name:'木雅克神殿　壁畫廳',
        exits:{ back:'collapsed' },                     // 末端
        acts:[ { flag:'sr_mural', lines:[
          sor('side','第一次看得這麼清楚耶！'),
          sor('tease','從來沒看懂在畫什麼就是了。'),
          ren('watch','伊甸的神王。'),
          sor('amaze','什麼？'),
          nou('front','是我們人類起源的故事喔。'),
          any('watch',''),
        ] } ] },
      /* ⚠⚠ `noTime`（ver -914，Ray：「石橋改用 Ruins_shinier_Bridge 不差分」）：
         四張時段差分已經撤掉、只留這一張（同深部祭壇）。**一定要明寫** ——
         不寫的話候選鏈會先試 `_Dawn/_Day/_Dusk/_night` 那四個名字，檔案雖然沒了，
         **玩家的瀏覽器快取裡可能還在**，於是拿出舊的那一張（-910 那個「檔案沒了但
         快取還在」的坑）。
         ⚠ Ray：「會有事件差分我再補上」—— **事件差分與時段差分是兩件事**：
           前者由劇情旗標換圖（節點的 `bgWhen`，見 modules/town.js 的 `bgCandsOf`），
           所以那一批到了也**不必**把這個 `noTime` 拿掉。
         ⚠⚠ **圖已經到了**（`Ruins_shinier_Bridgeopen`，美術 30206d2：走廊盡頭那道
           發光的門**開了**），但**還沒接** —— 「什麼事件會把門打開」是劇本的事，
           等 Ray 指定旗標（鐵律 9：旗要答得出誰插的）。接法是一行資料：
             `bgWhen:[{ need:'<那支旗>', bg:'ruins_shinier_bridgeopen', noTime:true }]` */
      bridge:     { bg:'ruins_shinier_bridge', name:'木雅克神殿　石橋', noTime:true,
        /* 事件差分（ver -923）：開門之後換成「盡頭那道門開了」的那一張。 */
        bgWhen:[ { need:'ruins_gate_open', bg:'ruins_shinier_bridgeopen', noTime:true } ],
        /* ⚠ 窄橋跨在深淵上，兩側是空的 ⇒ 只有前後（ver -890，Ray 點名的那一格）。 */
        exits:{ down:'brazier', up:'deepaltar' },
        /* ⚠⚠ **門開了才走得過去**（Ray 的稿：蕾「沒路了呢。」）——
           擋在 `exitsOf`（連箭頭都不出現，見 modules/town.js 的 `exitIf`）。 */
        exitIf:{ up:'ruins_gate_open' },
        acts:[
          /* ══⚠⚠⚠ **ver -966（Ray 回報）：開門之後這一段就不該再演** ══
             > Ray：「若沒去過石橋就發生開門事件，會把兩個分支都播出來，
             >   應該要視開門事件前有沒有去過石橋來決定分支」
             成因：沒來過石橋就先觸發開門事件的話，**`sr_bridge` 與 `sr_gate_bridge`
             同時到期** —— 而城鎮的 `acts` 是「還有下一段就原地接上」（ver -669），
             於是「沒路了呢」（門明明開著）接著「打開了……」（他根本沒看過門關著）
             一口氣播完，兩條支線疊在一起。
             ⚠ 修法是給它一個終點：`until:'ruins_gate_open'` ＝**開門那一刻，
               這一段就過期了**（`until` 的語意正是「別人那一段演完了就不再演」，
               modules/town.js 的 `actDue`）。
             ⚠⚠ **副作用正是我們要的快照**：加了它之後 `sr_bridge` 這支旗
               **只可能在開門之前立起來** —— 所以它就是「開門前有沒有去過石橋」
               的唯一真相（鐵律 7），底下那一段與養息之間的 A／B 都讀它，
               不必另開一支旗（鐵律 9：這支旗誰插的＝這一段演完；誰拔的＝沒有人）。
             ⚠ 邊角：來過石橋但對白沒推完就走掉（`flag` 是演完才記）→ 之後開門，
               會被當成「沒去過」走 B。那是刻意的：B 是比較通用的說法，
               而 A 那句「剛剛打開的，會是那扇門嗎？」預設玩家看過那扇門是關的。 */
          { flag:'sr_bridge', until:'ruins_gate_open', lines:[
            any('point','就在前面。'),
            nou('awkward','就算你這麼說……'),
            ren('think','沒路了呢。'),
            /* 安雅想做什麼（Ray 的稿只給了音效）：獨立一拍，auto 過去。 */
            { speaker:'ANYA', text:'', portrait:{ char:'ANYA', expr:'point', show:true },
              se:'se_ui_sortie', auto:1200 },
            ren('callangry','不可以！放下。'),
            sor('tease','這邊比較像小狗呢。'),
          ] },
          { flag:'sr_gate_bridge', need:'ruins_gate_open', lines:[
            /* A：**開門之前**來過（看過門是關的）才有「打開了……」這一句。
               ⚠ `sr_bridge` 只可能在開門前立起來（見上一段的 `until`），
                 所以這個條件問的就是「開門前去過石橋沒」—— 與養息之間那一段
                 讀的是**同一支旗**（ver -966，鐵律 7）。 */
            Object.assign(any('scare','打開了……'), { onlyIf:'sr_bridge' }),
            any('point','在……那邊的盡頭。'),
            ren('evaluate','妳怎麼會知道呢？'),
            any('talk','我……不知道。只是……'),
            nou('talk','大概是跟我類似的情形吧。'),
            sor('readysmile','反正都來了，就走吧。'),
          ] },
        ] },
      /* ⚠⚠ `noTime`（ver -910）：Ray 把它的 dawn/day/dusk/night 四張刪掉、只留一張。
         不寫的話候選鏈會先試那四個名字 —— 檔案雖然沒了，**玩家的瀏覽器快取裡可能還在**，
         於是會拿出舊的那一張（§5 的同名覆蓋快取坑，這次是「檔案沒了但快取還在」的變體）。
         ⚠ 日後若補了時段差分，把這一行拿掉。 */
      /* ══⚠⚠ **安全點**（ver -918，Ray：「把安全區移到 deepalter，平時不出怪，
         劇情才出 BOSS」）══ `rest`＝走進去就閉棺結算、`noWild`＝不刷野怪。
         ⚠ **BOSS 不受 `noWild` 管**：那一場是劇本（節點的 `acts` 那一拍），
           `noWild` 擋的只有 `wildSpawn` 的隨機刷怪 —— 兩件事各走各的路。
           所以「平時是安全區、劇情一到就在同一格開打」兩句話同時成立。 */
      deepaltar:  { bg:'ruins_shinier_deepaltar', name:'木雅克神殿　深部祭壇', noTime:true,
        rest:true, noWild:true,
        /* 事件差分（ver -923）：安雅把祭壇打開之後換成啟動版那一張。 */
        bgWhen:[ { need:'ruins_altar_on', bg:'ruins_shinier_deepaltaractive', noTime:true } ],
        /* ══ stage7 收尾（ver -923，Ray 交稿）══ 對話 → BOSS「節制」→ 安雅的感應
           → 祭壇啟動 → 插圖 012_thedisk → 收尾對話。
           ⚠ **BOSS 就掛在這一段裡**（Ray：「平時不出怪，劇情才出 BOSS」）——
             `noWild` 擋的是隨機刷怪，`acts` 是劇本，兩件事各走各的路。
           ⚠ `storyBattle:true` ＝打輸回檔（不是「回入口再打一次」）。回檔點：
             這張圖的三個安全點之一（前廳／命之泉／這裡）＋進圖時自動落的那一筆。
           ⚠ 旗**演完才記**：打輸回頭再走進來，整段（含 BOSS）重演。 */
        acts:[ { flag:'sr_altar', storyBattle:true, lines:[
          /* ══ ver -2190 Ray 改稿（虛數之海）══ */
          ren('watch','看起來只是某種祭壇呢。'),
          any('stare','虛數之海的……連接埠。'),
          ren('shockcalm','！！'),
          ren('shockopen','妳剛剛說……虛數之海？'),
          sor('confuse','那是什麼？'),
          any('nervous','我、不知道……但是……'),
          any('lookup','它在呼喚我……'),
          /* 禍魘咆哮 → 節制者降臨（中景層，同墓主那一套）→ 索菈娜警戒 → 開打。 */
          { speaker:'NARRATION', text:'', se:'se_monsterroardeep', auto:1600 },
          { speaker:'NARRATION', text:'', hide:'*',
            cgBack:'resources/enemy/mon_saint_temperance.webp',
            cgBackRise:true, cgBackAs:'ruins_saint_temperance', shake:true, auto:1800 },
          sor('guard','！！'),
          { battle:'ruins_saint_temperance' },
          /* ── 戰後 ── 收掉中景層的節制者 → 安雅聽見聲音 → 感應 → 祭壇啟動。 */
          Object.assign(nou('shock','那也是……聖徒？'), { cgBack:null }),
          nou('think','為什麼會在這種地方？'),
          ren('lookaway','……'),
          any('lookup','那個聲音……還在……'),
          any('stare','是要我……喚醒你？'),
          ren('shock','……安雅小姐？'),
          /* ══ 立繪撤出 → 感應演出（見 story 的 `senseFx`）══════════════════
             ⚠⚠ **ver -1185（Ray 再改）**：「ci 停留時間太短，應該是 CI 不縮放淡入，
               脈動三拍，第四拍白光從她手中圓型擴散到全畫面，用首頁讀取頁那個效果，
               然後再淡入到下一個畫面」。
             ⚠⚠ **拍子是心跳音檔決定的**（Ray：「拍子要對」「照搬探索動畫就好了啊」）：
               `se_flight_heartbeat` 的四下落在 0.45／1.61／2.78／**3.94** 秒 ——
               前兩下脈動（半透明殘影放大消失，同飛行頁探索那一支），
               **第三下**白光從她手中擴散（1.5s 蓋滿；Ray：「光圈速快一點，
               第三拍脈動就可以開始跑了」）⇒ **4.4s 之後畫面是純白**，
               所以這一拍 `auto:4400`。
             ⚠⚠ 拍子表只有一份（`story.js` 的 `SENSE_BEATS`，與飛行頁那一份互指）
               —— 這個 `auto` 是**讀**它算出來的，不要在這裡另外湊一組整數。
             ⚠ -1061 的 4200 與 -924 拆出來的那一拍 `fx:'whiteflash'` **都撤了** ——
               白光現在是感應演出自己的第四拍，不是另外補的一片白。 */
          { speaker:'ANYA', text:'', portrait:{ char:'ANYA', show:false },
            hide:['SORANA','RENNA','NOUVELLE','ANYA'], fx:'sense', auto:4400 },
          /* ══ 祭壇 normal → active ══ 在**全白之下**換圖，白光再淡出
             （Ray：「然後再淡入到下一個畫面」）。
             ⚠ 換圖一定要落在白的**中間**：同一拍又換圖又淡白的話，玩家會看到
               背景先跳一格再變白（同 §6.5「換場要在全黑之下換」那一條的道理）。
             ⚠ 白光是**跨句**的層（`#storySenseBurst`），所以撐得過這一拍 ——
               它在第三拍起算 2.0s（＝這一拍開始後 0.38s，換圖早就淡完了）才開始
               淡出、1.1s 淡完，故這一拍 `auto:1500`。
             ⚠ 旗與 act 的 `flag` 是兩支：一支說「那一段演完了」、一支說
               「祭壇開著」（鐵律 9：一個狀態一個擁有事件）。 */
          { speaker:'NARRATION', text:'', flags:['ruins_altar_on'],
            bg:'ruins_shinier_deepaltaractive', auto:1500 },
          nou('shock2','發、發生什麼事了？'),
          ren('shockcalm','遺蹟……啟動了？'),
          ren('shock','安雅小姐、妳到底是……！'),
          any('scare','我、我也不知道……'),
          sor('confuse','這算是把遺蹟修好了，還是弄壞了？'),
          ren('think','數百年來聖王廳一直在找尋的復甦之法，竟然這麼簡單就……'),
          nou('shock','復甦？可是這不是異教的遺蹟嗎？'),
          ren('lookaway','……'),
          ren('determine','安雅小姐，剛才說了『虛數之海』對吧？'),
          any('desperate','我、我不知道……'),
          ren('talkwork','稍晚，得跟妳好好聊聊呢。'),
          /* ══ 獲得 NIEM（ver -1186）══ 每一座遺蹟共用的收尾，見檔頭的 `NIEM_TAIL`。 */
          ...NIEM_TAIL,
        ] } ],
        /* ⚠ ver -908（Ray：「把巨像廳跟深部祭壇的連結給斷了」）：它現在是**末端**
           —— 走到底就是祭壇，沒有繞回去的路。 */
        exits:{ back:'bridge' } },
      colossus:   { bg:'ruins_shinier_colossus', name:'木雅克神殿　巨像廳',
        /* 巨像立在正後方（不是路），左右各一道有火光的拱門 ⇒ 圖上最多三向。
           ⚠ ver -908 斷掉往深部祭壇那一條之後只剩兩向 —— 少接只是「那邊沒路」，
             留一道拱門不用是可以的（多接才是說謊）。 */
        exits:{ left:'brazier', right:'machine' } },
      machine:    { bg:'ruins_shinier_machine', name:'木雅克神殿　古代機械',
        exits:{ back:'colossus' },                      // 末端：斷連桿，過不去
        /* ══ stage7・開門事件（ver -923，Ray 交稿）══════════════════════════
           諾薇兒把古代術式讀進腦袋 → 喚風 → 某處的門開了（`ruins_gate_open`）。
           ⚠⚠ **兩組分支都看「別人的」好感段位**（`tierWho`）：
             · 第一組看**蕾娜**（稿：「分支1（蕾娜T1）／分支2（蕾娜T2以上）」）——
               而兩條支線裡都有諾薇兒的台詞，所以不能只看說話者自己（ver -923 加的欄位）。
             · 第二組看**諾薇兒**（稿：「分支1（諾T1）／分支2（諾T2）」）。
           ⚠ 門檻不是等於：T1 那一條寫 `tierMax:1`、T2 以上寫 `tierMin:2`。
           ⚠ 旗**演完才記**（`flag`，同城鎮所有段落）——中途離開下次再演一次。 */
        acts:[ { flag:'ruins_gate_open', lines:[
          ren('shockopen','這個是……！'),
          nou('thinking','好像……在哪裡看過這個機械？'),
          nou('thinking','奇怪？想不起來……'),
          ren('lookaway',''),
          sor('think','好像是啟動的狀態耶，之前從來沒有這樣過。'),
          sor('think','寫了一堆奇怪的東西，看都看不懂。'),
          nou('talk','是古代文字……'),
          nou('surprise','這是……！'),
          any('nervous',''),
          nou('surprise','封裝術式……'),
          sor('think','封裝什麼？'),
          nou('talk','跟我的治癒術式一樣。'),
          nou('decode','個體運算元的算力不足以自行覆寫以預寫的封裝路徑完成小範圍干涉無迴圈及邏輯錯誤並寫入完整結束旗標'),
          ren('worry','諾、諾薇兒？'),
          nou('surprise','嗯？怎麼了？'),
          ren('lookawaytalk','……沒事。'),
          sor('amaze','這些文字，妳看得懂？'),
          nou('decode','看不懂，但是可以讀。'),
          sor('confuse','啥？'),
          { speaker:'PLAYER', blank:true },
          nou('talk','對。就像我可以把聖徒之力輸出給你那樣。'),
          nou('talk','這些東西，也可以強行刻進我的腦袋裡。'),
          nou('awkward','雖然我也不知道會被輸入什麼東西。'),
          /* ── 分支①：蕾娜 T1（她要這份技術） ── */
          Object.assign(ren('talkwork','是嗎？但是也不能放著不管呢。'), { tierWho:'RENNA', tierMax:1 }),
          Object.assign(ren('ask','魔術革命以後這些技術就變得很珍貴了。'), { tierWho:'RENNA', tierMax:1 }),
          Object.assign(ren('talkserious','對聖王廳而言也是。妳懂的吧？'), { tierWho:'RENNA', tierMax:1 }),
          Object.assign(nou('sadsmile','我知道。'), { tierWho:'RENNA', tierMax:1 }),
          Object.assign(nou('steady','那，我開始了。'), { tierWho:'RENNA', tierMax:1 }),
          /* ── 分支②：蕾娜 T2 以上（她先護著人） ── */
          Object.assign(ren('sigh','是嗎？不過應該也不是什麼大不了的東西。'), { tierWho:'RENNA', tierMin:2 }),
          Object.assign(ren('smile','別管了吧。'), { tierWho:'RENNA', tierMin:2 }),
          Object.assign(nou('awkward','……謝謝。妳在擔心我吧？'), { tierWho:'RENNA', tierMin:2 }),
          Object.assign(ren('lookaway',''), { tierWho:'RENNA', tierMin:2 }),
          Object.assign(nou('sadsmile','不要緊的。我知道這些東西對騎士團也很重要。'), { tierWho:'RENNA', tierMin:2 }),
          /* ── 分支③：諾薇兒 T1 ── */
          Object.assign({ speaker:'PLAYER', blank:true }, { tierWho:'NOUVELLE', tierMax:1 }),
          Object.assign(nou('awkward','沒關係，我可以的。'), { tierWho:'NOUVELLE', tierMax:1 }),
          /* ── 分支④：諾薇兒 T2 以上（多一句、而且白光） ── */
          Object.assign({ speaker:'PLAYER', blank:true }, { tierWho:'NOUVELLE', tierMin:2 }),
          Object.assign(nou('awkward','別這樣啦，我會想哭的。'), { tierWho:'NOUVELLE', tierMin:2 }),
          Object.assign(nou('steady','那，我要開始了。'), { tierWho:'NOUVELLE', tierMin:2 }),
          /* ── 合流：術式發動 ──
             ⚠ 白光只在諾薇兒 T2 那一條（稿上「白光淡入／淡出」寫在分支2）——
               所以 `fx:'whiteflash'` 掛在**帶 tierMin 的那一拍**上。 */
          { speaker:'NARRATION', text:'', se:'se_saint_install', auto:1400 },
          Object.assign({ speaker:'NARRATION', text:'', fx:'whiteflash', auto:900 },
                        { tierWho:'NOUVELLE', tierMin:2 }),
          any('scare','！！'),
          Object.assign(ren('intense2','那是……！'), { se:'sturm' }),
          /* 喚風（Ray 交件的插圖）。 */
          { speaker:'SORANA', text:'', portrait:{ char:'SORANA', show:false },
            hide:['SORANA','RENNA','NOUVELLE','ANYA'],
            /* ⚠ 下→上平移（ver -928，Ray：「諾插圖 breath 下至上平移」）——
               風是由下往上捲的，鏡頭跟著走才讀得出「喚風」。 */
            cg:'011_nouvellebreath', cgNoTime:true, cgPan:'up', auto:2400 },
          Object.assign(sor('ready','風？'), { cg:null }),
          nou('relief','呼——'),
          nou('bigsmile','似乎是喚風的術式呢。'),
          sor('tease','感覺在戰鬥中派不上用場。'),
          ren('sigh','但那也是珍貴的技術。辛苦妳了。'),
          any('talkshy','諾薇兒……很強。'),
          nou('bigsmileclose','謝謝。'),
          /* 某處的門開了 —— 這一拍就是 `ruins_gate_open` 那支旗的**唯一**插旗點
             （act 的 `flag`，演完才記；鐵律 9）。同一支旗餵三件事：石橋的背景差分、
             石橋往深部祭壇的出口、巨像廳的鳴鐘者。 */
          { speaker:'NARRATION', text:'', se:'se_metalclip', seFollow:'se_metalopen', auto:1600 },
          ren('ask','好像有什麼地方打開了？'),
        ] } ] },

      /* ── 拱門長廊往下深處 ── */
      corridorb:  { bg:'ruins_shinier_corridorb', name:'木雅克神殿　拱門長廊',
        /* ⚠ 名字不叫「三叉拱道」（ver -902 更正）：圖上只有正中一道拱門，
           兩側牆是實心的浮雕柱 —— 叫三叉會讓玩家一直在找不存在的岔路。 */
        exits:{ left:'antechamber', up:'stairdeep' } },
      /* ⚠ ver -908（Ray：「下行深階跟墓道位置對調」）：先下階梯，再走墓道。 */
      stairdeep:  { bg:'ruins_shinier_stairdeep', name:'木雅克神殿　下行深階', noWild:true,
        /* ⚠ 階梯在正前方往下 ⇒ 按 `up` 一樣是「走進畫面裡」，只是這一次是走下去。 */
        exits:{ down:'corridorb', up:'catacomb' } },
      catacomb:   { bg:'ruins_shinier_catacomb', name:'木雅克神殿　墓道',
        exits:{ down:'stairdeep', up:'hollow' } },      // 直廊：兩壁是骨龕，不是路

      /* ── 苔穴這一帶（環②） ── */
      hollow:     { bg:'ruins_shinier_hollow', name:'木雅克神殿　苔穴岔道',
        /* -900 的三岔（深層版）：墓道在下、石牢區在左、青苔密室在右、命之泉在上。 */
        exits:{ down:'catacomb', left:'prison', right:'mosschamber', up:'deepspring' } },
      prison:     { bg:'ruins_shinier_prison', name:'木雅克神殿　石牢區',
        /* ⚠ ver -909（Ray 把黑暗斷橋改掛到地底裂隙上）：這一格變成**末端**。
           用 `back` 不寫死 `right` —— 讓「回去」自己掛在來時方向的反向。 */
        exits:{ back:'hollow' } },                      // 末端
      mosschamber:{ bg:'ruins_shinier_mosschamber', name:'木雅克神殿　青苔密室',
        exits:{ left:'hollow', up:'rift' } },
      /* ⚠ ver -908（Ray：「把地下泉水跟地底裂隙的連結給斷了」）：兩格都變末端。
         ⚠ 泉水由「地下泉水」改名「命之泉」（Ray）—— 同養息之間，**id 不動**。 */
      deepspring: { bg:'ruins_shinier_deepspring', name:'木雅克神殿　命之泉',
        rest:true, noWild:true,                        // 安全點（見前廳那一段）
        exits:{ back:'hollow' } },                      // 末端
      rift:       { bg:'ruins_shinier_rift', name:'木雅克神殿　地底裂隙', noWild:true,   // 裂隙不出怪（ver -913，Ray）
        /* ⚠ ver -909（Ray：「把黑暗斷橋…接到地底裂隙上面」）：它不再是末端，
           往上通黑暗斷橋。 */
        exits:{ down:'mosschamber', up:'darkbridge' } },
      darkbridge: { bg:'ruins_shinier_darkbridge', name:'木雅克神殿　黑暗斷橋',
        /* ⚠ 那張圖 ver -909 **水平翻轉過**（Ray 指定）—— 同名覆蓋，見 config 的
           `ASSET_VER`。 */
        exits:{ back:'rift' } },                        // 末端：橋斷了，過不去
    },
  },

  /* ══════════════════════════════════════════════════════════════════════
     石製遺蹟（ver -1121；美術交件 `resources/map/HANDOFF_fallen.md`，
     權威規格 `resources/map/_fallen_spec.md`）
     ──────────────────────────────────────────────────────────────────────
     ⚠⚠ **本輪的範圍是「先搭景」**（Ray，2026-09-11：「沒關係，先搭景，交給 code
       動手」）：只做到「降得下去、五格走得通、背景跟著時段換」。
       **還沒接、等 Ray 的卡**：怪（`wildSpawn`）／劇情（`acts`）／安全區（`rest`）／
       結算怪／`bgm`／槍棺小地圖。
     ⚠ `map:` **整欄先不寫** —— 那張羊皮紙圖還沒畫（流程：程式先接進這裡 →
       `tools/map_layout.py` 產權威佈局 → 美術照它畫 → `tools/map_check.py` 量座標）。
       地圖鈕**照樣常駐**，點下去回一句「這一帶還沒有留下地圖。」（ver -899）。
     ⚠⚠ 名字與大地圖那一筆**一致**（`flight/index.html` 的 PLACES 是「石製遺蹟」）——
       地名只有 `nameOf` 一支在算（鐵律 7）。要正名兩邊一起改。
     ⚠ 背景是**新增**不是同名覆蓋 ⇒ 不必動 `ASSET_VER`；四時段差分全到齊，
       所以節點只寫基底名、**不寫 `noTime`**，時段由 `bandNames()` 的候選鏈挑。 */
  fallen: {
    name: '石製遺蹟',
    storyStages:[8,null],   // ver -1739 章節窗：窗外這座城的劇情一律不觸發（modules/town.js 的 storyWindow）
    visitFlag: 'fallen_seen',         // 同上（ver -1188）
    /* ══⚠⚠ 進去過就改叫「瓦努努石陣」（ver -1184，Ray 交稿：
         「石製遺蹟：（進入後改名為瓦努努石陣）」）══
       ⚠⚠ **不要直接把 `name` 改掉**：大地圖上那塊名牌、玩家還沒下去看之前，
         叫的就該是「石製遺蹟」（他只看得出那裡有一堆倒下的石柱）。名字是
         **走進去之後才知道的**，所以它是一個**狀態**，不是一個常數。
       ⚠ 由上往下取第一個成立的（同 `acts`／`bgWhen`／`innDoors` 的取法）；
         `need`／`not` 兩格都不寫的一筆不算（不然它永遠贏，等於把 `name` 換掉）。
       ⚠ 鐵律 9 —— **誰插**：入口那一段（`fallen_entry` 的收尾）演完才插。
         **誰拔**：沒有人（知道了就是知道了，同 `got_ship` 那一族）。
       ⚠⚠ 節點名的前綴（`石製遺蹟　崩塌門廊`）**不必逐格改**：`nameOf` 會拿
         現在的圖名換掉那個前綴（modules/town.js，鐵律 7 —— 一個名字一個計算點）。
       ⚠ 大地圖那一半是另一個 document：`flight/index.html` 的 PLACES 有一份
         **同義**的 `nameWhen`（同一支旗），兩邊註解互指（§6.10 的跨頁慣例）。 */
    nameWhen: [ { need:'fallen_named', name:'瓦努努石陣' } ],
    entry: 'entry',
    /* ══ 槍棺地圖（ver -1123，美術交件）══ 座標是**量出來的**：唯一來源是
       `resources/map/_spots_fallen.json`（美術跑 `tools/map_check2.py` 產），
       這裡照抄 —— **不要用眼睛在圖上估、也不要沿用別張圖**（§6.5.4.4）。
       ⚠ 第一次上線**不掛 `?v=`**（新增不是同名覆蓋）。日後同名覆蓋這張圖時
         才要加／改，而且整組一起帶（§5）。
       ⚠ 這張圖吃 `mist:1`（走過才亮）—— 那是刻意的：沒有人帶路。 */
    map: {
      img: 'resources/map/map_fallen.webp',
      spots: {
        entry:[0.7416, 0.8129], causeway:[0.6706, 0.5998], fork:[0.5870, 0.3769],
        basin:[0.1912, 0.4825], altar:[0.4443, 0.1854],
      },
    },

    storyExplore: true,   // 不是城：女角不排外出行程（§6.5.4.2）
    wilderness: true,     // 野外的路沒有門可以關（19:00 全域打烊不罩，ver -862）
    mist: 1,              // 迷霧是預設（ver -913）：沒有人帶路，走過才亮
    stepMin: 10,          // 遺蹟那一級（ver -917，Ray：「遺蹟內每次移動 10 分鐘」）
    /* ⚠ `bgm` 待定（Ray 還沒給）：不寫＝沿用進來之前那一首，不會變成一片安靜。 */
    nodes: {
      /* 入口＝遭遇戰的復活點，**不可以有戰鬥**（§6.5.2 的鐵條）。下方＝出航。
         ⚠⚠ 這座遺蹟在大地圖上是**獨立的一點**，沒有鄰接的地面圖 —— 進出就是
           降落／起飛，所以下方掛 `sail` 不是 `@某圖:某格`（美術那份交接檔標明
           這是它的判讀）。日後真要從夏爾森林走過去，換成跨圖出口即可，拓樸不動。 */
      entry:    { bg:'fallen_entry',    name:'石製遺蹟　崩塌門廊',
        exits:{ up:'causeway' },
        /* ⚠⚠ **不掛 `flag`**（ver -1154）：這裡是**只飛得到的地方**（上面那一段：
           大地圖上是獨立的一點，沒有鄰接的地面圖）—— 人能站在這裡，就表示他是
           飛來的。再要求 `got_ship` 在正常流程裡是多餘的，在其他路徑（試飛、
           跳關、讀舊檔）上就是**走得進來、出不去**。
           ⚠ 有陸路可以走到的地方（帝都／北方泊地／夏爾村）照舊要旗：那裡
             「還沒有船」是真的成立。 */
        sail:{},
        /* ══⚠⚠ 第一次踏進來（ver -1184，Ray 交稿：「石製遺蹟：入口：」）══
           ⚠ `flag` **演完才記**（城鎮所有段落的通則）—— 中途被打斷還會再演一次。
           ⚠⚠ 最後一拍插 `fallen_named` ＝ 從此這裡叫「瓦努努石陣」（見上面
             `nameWhen` 那一段的鐵律 9 說明）。**兩支旗是兩件事**：
             `fallen_entry` 回答「這一段演過了沒」、`fallen_named` 回答
             「玩家知道這裡的名字了沒」—— 合成一支的話，日後要在別處
             （例如索菈娜事後想起來）改名就沒有第二個插旗點。
           ⚠⚠ 四個人同台 ⇒ **要分兩邊**（§6.5）：諾薇兒本位左、索菈娜與安雅本位右，
             蕾娜的規矩是「原則右，碰到安雅就放左」—— 所以 `RENNA:'L'`，
             與夏爾村抵達那一幕（`sv_arrive`）同一個安排。
           ⚠ 稿上的差分名與 `speakers.js` 的鍵現在一致（ver -1555 去時態）——
             `shockcalm`／`think`／`scare`／`embarrass` 稿上寫什麼就是什麼。
           ⚠ 「蕾：「……」」那一拍沒有台詞但台上有人 ⇒ 要點一下才推進（ver -628），
             引擎自己判，這裡不必寫 `auto`。 */
        acts:[ { flag:'fallen_entry', sides:{ RENNA:'L' }, lines:[
          ren('watch',       '這種地方竟然有這種規模的遺蹟……！'),
          sor('think',       '奇怪，之前有這些東西嗎？'),
          ren('shockcalm', '！！'),
          nou('surprise',    '索菈娜小姐也不知道嗎？離夏爾村那麼近耶！'),
          sor('think',       '好像知道又好像不知道……不確定。'),
          sor('embarrass',  '我很少離開村子啦！'),
          ren('think',    '離驛道跟鐵路也不算遠……為什麼現在才……'),
          any('scare',      '……？'),
          ren('lookaway',    '……'),
          ren('lookawaytalk','恐怕這片大陸上，還有許多未知的秘境……'),
          sor('readysmile',  '那還等什麼？探險囉。'),
          /* ⚠ 改名插在**最後這一拍**（`line.flags`，story.js 的既有欄位）而不是
             段落層 —— 中途被打斷就不算數，下次重演一次才改名（同「演完才記」）。 */
          Object.assign(ren('chase','等、等一下！'), { flags:['fallen_named'] }),
        ] } ] },
      causeway: { bg:'fallen_causeway', name:'石製遺蹟　斷柱道',
        exits:{ up:'fork', back:'entry' } },            // 直廊：兩側是倒下的圓柱排
      /* 唯一的岔口（三向）：三塊斜倚石板撐出的三角空地，三個方向都是真的走得進去的路。 */
      fork:     { bg:'fallen_fork',     name:'石製遺蹟　傾石岔口',
        exits:{ up:'altar', left:'basin', back:'causeway' } },
      basin:    { bg:'fallen_basin',    name:'石製遺蹟　沉水石坑',
        exits:{ back:'fork' } },                        // 末端：四面被石牆與土坡圍死
      altar:    { bg:'fallen_altar',    name:'石製遺蹟　祭壇',
        exits:{ back:'fork' },                          // 末端：路的盡頭
        /* ══⚠⚠⚠ 瓦努努遺蹟・祭壇（ver -1186，Ray 交稿）══════════════════════
           > 「Boss 戰，戰後。」→ 對白 → 安雅發動探索 → 遺蹟啟動（走同樣的動畫）
           >   → 蕾娜三句 → 獲得 NIEM。
           ⚠⚠⚠ **Boss 那一拍還沒接：Ray 還沒給那張卡**（同護符與安雅／索菈娜的
             九星 —— 卡沒到就空著，不要自己發明一隻怪）。到時在 `lines` 最前面
             補一拍 `{ battle:'<id>' }` 就好，其餘一個字都不必動。
             ⚠ 補的時候記得這一段要寫 `storyBattle:true`（打輸回檔，不是回入口）。
           ⚠ 啟動的演出**與木雅克那一段完全一樣**（Ray：「走同樣的動畫」）——
             `fx:'sense'` ＋ 在全白之下換背景（見 modules/story.js 的 senseFx；
             秒數的由來寫在木雅克那一段，兩邊同一條時間軸）。
           ⚠ 旗與 act 的 `flag` 是兩支：一支說「這一段演完了」、一支說
             「祭壇開著」（鐵律 9：一個狀態一個擁有事件）。 */
        /* ⚠⚠ **不寫 `noTime`**（ver -1187，美術交件時特別點名）：這一組**四張時段
           差分都有**（`Fallen_Altaractive_{dawn,day,dusk,night}`）。
           先例 `Ruins_shinier_DeepAltaractive` 只有單張，那一張才要 `noTime:true`
           —— 兩者不要互抄（抄了就是「天亮之後還拿夜景」或「四張全部 404」）。
           ⚠ 新增不是同名覆蓋 ⇒ **不必動 `ASSET_VER`**（§5）。 */
        bgWhen:[ { need:'fallen_altar_on', bg:'fallen_altaractive' } ],
        acts:[ { flag:'fallen_altar', sides:{ RENNA:'L' }, lines:[
          ren('ask','跟木雅克遺蹟一樣的裝置……安雅小姐？'),
          any('talk','好。'),
          /* 立繪撤出 → 感應演出 → 在全白之下把祭壇換成啟動版（同木雅克）。 */
          { speaker:'ANYA', text:'', portrait:{ char:'ANYA', show:false },
            hide:['SORANA','RENNA','NOUVELLE','ANYA'], fx:'sense', auto:4400 },
          /* 在**全白之下**換成啟動版（ver -1187，圖到齊了）——同木雅克那一段。
             ⚠⚠ 用 `bgBand:` **不是** `bg:`：這一組有四時段差分，而 `bg:` 是硬指定
               （寫死某一個時段的話，半夜啟動祭壇、白光一退會是大白天）。
               `bgBand` 走的是與城鎮背景同一條候選鏈（鐵律 7）。
             ⚠ 旗與 act 的 `flag` 是兩支（鐵律 9）：一支說「這一段演完了」、
               一支說「祭壇開著」。 */
          { speaker:'NARRATION', text:'', flags:['fallen_altar_on'],
            bgBand:'fallen_altaractive', auto:1500 },
          ren('shockopen','果然，安雅小姐有感應並啟動遺蹟的能力。'),
          nou('talk','可是，這些遺蹟啟動以後會怎麼樣呢？'),
          ren('think','……不曉得。'),
          ren('lookawaytalk','曾經聖王廳跟諸國都試著重啟，卻全無反應。'),
          ren('lookaway','啟動的條件究竟是『永夜』，還是安雅小姐……。'),
          ren('lookawaytalk','或者……兩邊都是呢？'),
          /* ══ 獲得 NIEM（ver -1186）══ 每一座遺蹟共用的收尾，見檔頭的 `NIEM_TAIL`。 */
          ...NIEM_TAIL,
        ] } ] }
    },
  },

  /* ══════════════════════════════════════════════════════════════════════
     聖索菲亞城（ver -1121；美術交件 `resources/map/HANDOFF_santasofia.md`，
     權威規格 `resources/map/_santasofia_spec.md`）
     ──────────────────────────────────────────────────────────────────────
     ⚠⚠ **本輪的範圍是「先搭景」**（同上）：只做到「降得下去、12 格走得通、
       看得到背景」。**先不做**：店舖（`config.shop.shops.ss_*` 與各自的貨單鑰匙）／
       店主與接待員的 speaker id 與立繪／旅店大廳與四扇伙伴門（所以 `inn` 那一格
       **不寫 `inn:true`**）／餐飲街分店／`acts`／`bgm`／城鎮戰／安全區旗／小地圖。
     ⚠⚠ **拓樸＝帝都那一套**（§6.5.4.2「大城地圖已經規則化」）：節點 id、出口、
       樞紐與末端的分佈一格不改，只換 `name` 與 `bg`。
     ⚠ 節點 id 是 `oldtown`、背景檔名是 `Sofia_Downtown` —— 帝都本來就是這樣
       （id `oldtown` / bg `Capital_Downtown`），**不要順手統一成同一個字**。
     ⚠ 帝都的公會背景拼錯成 `Captal_Guild`（少一個 i），那是既有檔名；這邊是正確的
       `Sofia_Guild`，不要照抄那個錯字。 */
  santasofia: {
    name: '聖索菲亞城',
    storyStages:[14,null],   // ver -1769：Stage 14 起這座城才有劇情（modules/town.js 的 storyWindow）
    entry: 'square',
    /* ══⚠⚠ **Stage 14：下午四點回旅店**（ver -1769，Ray 的稿「下午四點觸發劇情，或回旅店直接觸發旅店合流」）══
       三條支線各有一段「有人跑來找你」—— 依**約了誰**分（旗由旅店敲門的約會那一拍插：`ss_date_*`）：
         · 沒約人（支線一：去市政廳）→ 諾薇兒跑來
         · 約安雅（支線二）       → 諾薇兒跑來、安雅在旁邊
         · 約諾薇兒（支線三）     → 安雅跑來
         · ⚠ 約索菈娜（支線四）**不走這一道**：她那一條自己在貧民窟的下一格強制回旅店；
           而這一道的台詞是「蕾娜小姐跟索菈娜吵起來了」—— 她就站在你旁邊，講不通。
       ⚠ `hourOfDay` 寫成時段 `[16,24]`（同 -664 的教訓：單值在隔天凌晨也成立）。
       ⚠⚠ 「旅店合流」那一段稿還沒到 —— 這一道只把人帶回旅店（`goto:'inn'`）。
       ⚠⚠ ver -1865（Ray）：旅店合流（換裝）演完就退休（`skipIf` 含 `ss_inn_merge`）——
         走市政廳／貧民窟那幾條先合流的，四點以後不准再冒出「吵起來了」。 */
    gates:[
      /* ══ 航行許可下來了（ver -1793）══ 稿：「明天航行許可就會下來了」「也可直接睡覺，隔日七點接劇情」。
         ⚠ 只立旗、不演（稿上沒給台詞）—— `ss_depart` 一立，碼頭的出航鎖（`sail.hold.until`）就解開。
         ⚠ 時段 `[7,10]`：睡一覺醒來一定是 07:00；當天回到旅店通常已經過中午，不會提早成立。 */
      { flag:'ss_depart', need:'ss_raid_home', hourOfDay:[7,10] },
      { flag:'ss_4pm', need:'ss_arrive', skipIf:['ss_date_sor','ss_inn_merge'], hourOfDay:[16,24],
        goto:'inn', enterAgain:true, sides:{ RENNA:'L' }, lines:[
        nou('run','啊！在這裡！',                                { skipIf:'ss_date_nou' }),
        any('scare','',                                          { onlyIf:'ss_date_anya' }),
        nou('cringe','快回旅店！蕾娜小姐跟索菈娜吵起來了！',     { skipIf:'ss_date_nou' }),
        any('surprise','',                                       { onlyIf:'ss_date_anya' }),   // 稿：shock（安雅沒有這張，用 surprise）
        any(null,'諾薇兒！',                                     { onlyIf:'ss_date_nou' }),
        nou('lookback','',                                       { onlyIf:'ss_date_nou' }),
        any('runworry','索菈娜……索菈娜跟蕾娜……！',              { onlyIf:'ss_date_nou' }),
        nou('shock','',                                          { onlyIf:'ss_date_nou' }),
      ] },
    ],
    /* BGM（ver -1247，Ray 交件 `Peritune_Moonlit_Dancer_loop.m4a`）。
       ⚠ 它原本**沒有 `bgm`** ＝ 進城沿用上一個畫面的曲子（走進來像沒換地方）。 */
    bgm: 'moonlit',
    /* ══ 槍棺地圖（ver -1123，美術交件）══ 座標量自
       `resources/map/_spots_santasofia.json`（同上，不要用眼睛估）。
       ⚠ 第一次上線不掛 `?v=`（新增不是同名覆蓋）。
       ⚠ 已知且**刻意留下**的一處：圖上 `midtown`—`square` 那條路走到噴泉就停，
         噴泉再連到廣場的墨點，中間有十幾 px 的白 —— 讀起來是「路走到廣場的噴泉」，
         玩家看得出是通的。重擲整張會讓十二顆墨點全部位移、座標要重量，所以收下。
         **日後誰再跑一次檢查器看到它，不要當成新 bug。** */
    map: {
      img: 'resources/map/map_santasofia.webp',
      spots: {
        square:[0.5103, 0.5475], midtown:[0.5107, 0.1953], church:[0.7108, 0.1955],
        cityhall:[0.3401, 0.1912], oldtown:[0.2775, 0.5418], gunstore:[0.1434, 0.5418],
        dock:[0.2769, 0.3558], guild:[0.2779, 0.7970], uptown:[0.7341, 0.5459],
        tavern:[0.8788, 0.5465], grocery:[0.7435, 0.8255], inn:[0.7404, 0.3593],
      },
    },

    /* 大城市不上迷霧（ver -913）—— ⚠ **要明寫**：沒寫就是有霧。 */
    mist: 0,
    /* ⚠ `dining`（分店機制）**已拆**（ver -1763，Ray：「聖索菲亞還留著舊的分店機制…現在已經沒有這個了，直接放拓樸就好」）——
       沒有同行女伴時 `DINE.fallback='bar'` 會把整格換成酒吧室內，站在街上卻看到店裡。
       同雪都 -1487／東泊 -1263：酒吧、餐廳各自是**走得進去的一格**（見 nodes 的 `bar`／`restaurant`）。 */
    /* ⚠⚠ **每一格都要 `noTime:true`**：這 12 張目前 0 張時段差分，不寫的話候選鏈
       會先去試 `_dawn/_day/_dusk/_night` 四個名字，**每一格白吃四個 404**。
       差分交件之後把這一批 `noTime` 一起拿掉。 */
    nodes: {
      /* ══ 主廣場 ══ 入口；上＝中心區、左＝舊街區、右＝上街區（照帝都）。
         ⚠ 入口那一格**不可以有戰鬥**（§6.5.2）。出航掛在下方。 */
      square:   { bg:'sofia_square',   name:'聖索菲亞　主廣場', noTime:true,
        exits:{ up:'midtown', left:'oldtown', right:'uptown' },
        /* ══⚠⚠⚠ **Stage 14：進入聖索菲亞城**（ver -1769，Ray 交稿「全支線合流 Stage14」，台詞一字未改）══
           `need` ＝三條路已經合流（ver -1773 改成**由既有的旗推出來**，不再另插一支 `s14_route`：
             那支旗插在合流段的最後一句，**已經演過那一段的存檔永遠拿不到**，新劇情整段接不上 —— 鐵律 9）：
             · AB：`ep_leave_final`（走出東泊旅店那一段）
             · BA：`vn_after_tomb`（雪都合流）＋`ep_leave_tomb`（B 先跑的人第一次離開東泊一定演過；AB 永遠演不到）
           飛行頁的 `S14_TALK` 用同一組條件（`s14Route()`，兩邊註解互指）。演完 ＝ 自由行動、可約會（旅店敲門）。
           ⚠ 稿上對不上的差分，取最接近的（Ray -1532：「寫錯不報錯先找 typo 或接近的」）：
             安 `sacre`→`scare`／`dying`→`die`；蕾 `softcommand`→`commandsoft`；
             諾 `back` → `lookback`（ver -1782，Ray 更正；-1769 曾另外登記 `back`，已拿掉）。
           ⚠ 馬努一路都是「？？？」（`MANU_X`）；他走掉那一拍（`Se_walk`）順手請他下台。 */
        acts:[
        { flag:'ss_arrive', need:{ any:[ 'ep_leave_final', ['vn_after_tomb','ep_leave_tomb'] ] }, sides:{ RENNA:'L' }, lines:[
          sor('watch','喔——總覺得……'),
          sor('watch','好像跟夏爾村的感覺有點像……說不上來。'),
          ren('write','因為最早引進森住民到銀月本土的就是瓦勒里亞王國啊。'),
          nou('shock2','蕾娜小姐！'),
          sor('idea','這我知道耶！小時候聽的故事裡壞人都是『瓦勒里亞奴隸主』！'),
          nou('shock',''),
          nou('concern','總覺得我的擔心是多餘的，像傻瓜一樣。'),
          ren('smile','這一段旅途下來，我徹底瞭解了索菈娜小姐的強大。'),
          sor('embarrass','也沒有啦……只是覺得那些事情跟我和蕾娜都無關吧？'),
          sor('remind','為了一件跟自己沒關係的事情生氣難過，反而很奇怪吧？'),
          ren('front','要是所有人都像索菈娜小姐一樣，或許就不會有戰爭了吧？'),
          any('panic','所有人……都變成索菈娜……'),
          { speaker:'ANYA', text:'……', cg:'33_worldofsorana', cgNoTime:true },
          any('die','', { cg:null }),
          sor('confuse','總覺得妳在想什麼很讓人火大的事啊。'),
          mnx('scream','喂！'),
          nou('lookback','？'),   // ver -1782：稿上 back → lookback（Ray）
          mnx('scream','不好好工作，跑來這裡幹什麼？'),
          any('scare','？？？'),
          mnx('front','難不成是想找神父告解嗎？啊？'),
          ren('upset','……'),
          sor('confuse','欸？'),
          sor('confuse','你是在跟我講話嗎？'),
          mnx('scream','不然我是在跟修女講話嗎？快回去幹活！'),
          sor('confuse','這傢伙是不是撞到頭啦？'),
          mnx('scream','區區舞妓還敢頂嘴——'),
          sor('guard','', { se:'se_drawknife' }),
          mnx('cringe','喂、喂！'),
          ren('upset','我們都是薩梅爾帝國的人，你認錯人了。'),
          mnx('cringe','是、是這樣嗎！'),
          nou('angry',''),
          any('angry',''),
          mnx('complain','也不能怪我啊！誰要你們和森住民走在一起……'),
          sor('guardtalk','森住民又怎麼了？'),
          mnx('front','呿……自以為高尚的偽善者……'),
          { speaker:'NARRATION', text:'', se:'se_walk', auto:1400, hide:['MANU_X'] },
          sor('confuse','這什麼跟什麼啊？'),
          ren('lookawaytalk','跟帝國不同，這裡的人對森住民還是以奴隸主自居呢。'),
          nou('furious','以前只有聽說過，沒想到這麼討厭！'),
          any('argue','我……很生氣！'),
          ren('lookawaytalk','他們是後殖民時代的失敗者，能握在手上的紅利也只有森住民的階級化了。'),
          ren('sigh','明明也是廢奴協約國呢。'),
          lot('ask','那個……'),
          nou('lookback','？'),
          lot('ask','祭司大人！'),
          nou('shock2','是！'),
          lot('ask','你們是神派來懲戒壞人的嗎？'),
          nou('shock',''),
          ren('bow','對不起啊，我們是……'),
          lot('sad',''),
          ren('worry',''),
          sor('nod','就是那樣喔。'),
          lot('happy','！！'),
          sor('back','剛剛那個，是壞人？'),
          wkr('talk','那是馬努，里朋家族的人。'),
          nou('shock2','里朋家族……'),
          wkr('talk','這裡的森住民，大多被他們控制著。'),
          ren('pause','……帝國境內也有他們的勢力呢。'),
          ren('think','只要有錢什麼都幹。賭場、走私、保護費，甚至是……'),
          ren('think','人口買賣。'),
          any('scare',''),
          lot('sad','我的姐姐……可能馬上就要被他們帶走了……'),
          lot('shock','祭司大人，能不能幫幫她……'),
          sor('angry','好！'),
          ren('command','索菈娜！'),
          ren('bow','對不起喔，這次我們是來消滅怪物的。'),
          ren('bow','壞人的話，要找治安廳喔。'),
          wkr('talk','沒有用的。馬努這種生死不問的通緝犯都能大搖大擺走在路上，'),
          wkr('talk','治安廳根本不會為了森住民採取行動。'),
          ren('think','……'),
          sor('angry','蕾娜！'),
          ren('lookawaytalk','現在先……回旅店等著。'),
          ren('commandsoft','等我把手續辦完再說。'),
          sor('confuse','……'),
          sor('ready','妳說的喔。', { se:'se_walk' }),   // ver -1786：同一拍播 se_walk（Ray）
          any('scare',''),
          nou('shock',''),
        ] } ],
        /* ⚠⚠ **不掛 `flag`**（ver -1341，同石製遺蹟 -1154 的理由）：這座城在大地圖上
           是**獨立的一點**，沒有任何跨圖陸路出口 —— 人能站在這裡，就表示他是飛來的。
           再要求 `got_ship` 在正常流程裡是多餘的，在其他路徑（試飛、跳關、讀舊檔）
           上就是**走得進來、出不去**（Ray 實測：stage 7／`got_ship` 沒插，進了東泊
           出不了港）。
           ⚠ 有陸路可以走到的地方（帝都／夏爾村那一族）照舊要旗：那裡「還沒有船」
             是真的成立。 */
        /* ══ 出航鎖（ver -1782，Ray：「初入聖索菲亞要上出航鎖『不能丟下夥伴』」）══ 同雪都那一條（`vn_arrive`／`vn_depart`）。
           ⚠ ver -1861（Ray：「14 結束後無法出航」）：`until` 由 `ss_depart` 改成 **`ss_raid_home`**（救回蘿法那一幕演完）——
             -1814 起兩支在同一幕插、意思一樣；但 -1814 之前演過那一幕的存檔只有後者（`ss_depart` 要等隔天早上的閘門），
             出航就一直被鎖著（同飛行頁出發對話 ④ 在 -1832 的同一個修法）。 */
        sail:{ hold:{ need:'ss_arrive', until:'ss_raid_home',
                      lines:[ { speaker:'NARRATION', text:'（大家都還在城裡。不能丟下夥伴。）' } ] } } },

      /* ── 一、中心區 ── 左＝市政廳、右＝大教堂、下＝廣場 */
      midtown:  { bg:'sofia_midtown',  name:'聖索菲亞　中心區', noTime:true,
        exits:{ left:'cityhall', right:'church', down:'square' } },
      church:   { bg:'sofia_church',   name:'聖索菲亞　大教堂', noTime:true,
        exits:{ back:'midtown' } },
      /* ver -1795：換成室內 `sofia_cityhall_in`（美術 3ddd9a6，營業時間內的單張）——整格就是與櫃台的對話，走進去就是室內。 */
      cityhall: { bg:'sofia_cityhall_in', name:'聖索菲亞　市政廳', noTime:true,
        exits:{ back:'midtown' },
        /* ══ Stage 14・支線一：不約會，去市政廳（ver -1769，Ray 的稿）══
           `noDate` ＝沒有在約會才演（同東泊大學巧遇蕾娜那一段）。
           ⚠ 「[T3以上分支]」看的是**蕾娜**的段位（`tierWho:'RENNA'`）：T3 以上走插圖
             `34_rennacityhall`（由下往上平移），T2 以下是一般對話；插圖那一支最後補一拍收圖。 */
        acts:[
        /* ver -1814 Ray：蕾娜的市政廳也要過期（`until:'ss_inn_merge'`，同貧民窟三條約會）。 */
        { flag:'ss_cityhall', need:'ss_arrive', until:'ss_inn_merge', noDate:true, sides:{ RENNA:'L' }, lines:[
          ren('surprise','欸——真的假的！我還以為是很龐大的組織呢！'),
          cnS('front','哪有啊！就一群舊奴隸主養的地痞。現在奴隸主沒了，自己變著花樣壓搾森住民而已。'),
          ren('think','所以才只敢找森住民麻煩……'),
          cnS('front','是啊。不過有廉價勞力可用，上面的人怎麼可能不要呢？就這麼默許著囉。'),
          ren('unbraid','可是他們不是有被賞金獵人公會通緝嗎？'),
          cnS('front','本地人誰想去惹那麻煩呀！'),
          cnS('front','不過嘛，聽說最近有個很厲害的賞金獵人。要是她來把那些傢伙全都幹掉就好了。'),
          ren('think','也就是說，如果不是本地人的話……'),
          cnS('front','說起本地人，修女小姐如果不嫌棄的話，下了班之後我帶妳到城裡逛逛？'),
          ren('laugh','不用了。'),
          cnS('front','別這麼說嘛！聖索菲亞的夜晚可是……'),
          /* [T3 以上] */
          { speaker:'NARRATION', text:'', cg:'34_rennacityhall', cgNoTime:true, cgPan:'up', auto:2600,
            se:'se_walk', tierWho:'RENNA', tierMin:3 },   // ver -1782：「噫」的前一拍播 se_walk（Ray）
          { speaker:'COUNTER_SS', text:'噫！', portrait:{ char:'COUNTER_SS', expr:'cringe', show:true }, tierWho:'RENNA', tierMin:3 },
          { speaker:'RENNA', text:'唉呀，在的話就出個聲啊。', tierWho:'RENNA', tierMin:3 },
          { speaker:'NARRATION', text:'', cg:null, auto:1, tierWho:'RENNA', tierMin:3 },
          /* [T2 以下] */
          { speaker:'NARRATION', text:'', se:'se_walk', auto:1200, tierWho:'RENNA', tierMax:2 },   // ver -1782：「噫」的前一拍播 se_walk
          cnS('cringe','噫！',                   { tierWho:'RENNA', tierMax:2 }),   // ver -1782：只有「噫」用 cringe（Ray）
          ren('ask','唉呀，在的話就出個聲啊。', { tierWho:'RENNA', tierMax:2 }),
          ren('think','我有一些想法……得再做些準備。'),
          ren('commandsoft','這邊還要一陣子，你先回旅店吧。'),
          ren('evaluate','好好養精蓄銳喔。', { aff:{ renna:5 } }),   // ver -2177：+3→+5（Ray）；-1771 去市政廳找她
        ] } ] },

      /* ── 二、舊街區（四向樞紐） ── 左＝武器店、右＝廣場、上＝船塢、下＝公會 */
      oldtown:  { bg:'sofia_downtown', name:'聖索菲亞　舊街區', noTime:true,
        exits:{ left:'gunstore', right:'square', up:'dock', down:'guild' },
        /* ══ Stage 14・支線四的後半：走出貧民窟的下一格（ver -1769）══
           貧民窟只通舊街區，所以「走到下一格」＝這裡。演完強制回旅店（`goto`）。 */
        acts:[
        /* ver -1810（Ray 的稿）：安雅那一支走出貧民窟的下一格。`dateAff:0` ＝約會 +3 已經在貧民窟那一段給過了。 */
        { flag:'ss_anya_after', need:'ss_slum_anya', until:'ss_inn_merge', withWho:'ANYA', dateAff:0, lines:[
          any('talk','為什麼……這裡明明沒有戰爭……'),
          any('sad','……'),
        ] },
        /* ver -1811（Ray 的稿）：諾薇兒那一支走出貧民窟的下一格。同上 `dateAff:0`。 */
        { flag:'ss_nou_after', need:'ss_slum_nou', until:'ss_inn_merge', withWho:'NOUVELLE', dateAff:0, lines:[
          nou('sad','就算在神的名下……就算身負奇蹟之力……'),
          nou('sadnoeye','我們還是……救不了所有人……'),
        ] },
        { flag:'ss_sor_resolve', need:'ss_slum_sor', until:'ss_inn_merge', withWho:'SORANA', dateBonus:10,   /* ver -2177 Ray：「聖索菲亞約索拉娜去貧民窟改成額外 +10」（疊在約會那一份上；-2133 是固定 +10） */ goto:'inn', sides:{ SORANA:'L' }, lines:[
          sor('sad','……'),
          sor('embarrass','說了那麼多漂亮話，其實我……一點辦法也沒有啊……'),
          sor('sad','……'),
          sor('tire','抱歉。'),
          sor('confuse','我沒辦法丟下她們不管。'),
          sor('lookaway','幫我跟大家說一下，我——'),
          { speaker:'NARRATION', text:'', se:'se_reload', auto:900 },
          sor('surprise','！！'),
          sor('surprise','你……願意跟我一起……'),
          { speaker:'PLAYER', blank:true },
          sor('shy','我知道啦！'),
          sor('shy','好……我相信蕾娜。'),
          sor('readysmile','回旅店去吧。'),
        ] } ] },
      gunstore: { bg:'sofia_firearm',  name:'聖索菲亞　武器店', noTime:true,
        shop:'ss_gunstore', keeperWho:'GUNSMITH', kind:'gunstore', hours:[8,17], closed:'鐵門拉下來了。門邊的牌子寫著「八點開門」。',   // 商店：通用帝都版本、店主暫用帝都（ver -1831，卡在 script/shopcards.js）
        exits:{ back:'oldtown' } },
      /* ver -1743（美術 §四③）：這一格改成**貧民窟**。id 不改（小地圖 spots 與出口都指著它）；
         ⚠ 中文名是美術的暫定，**等 Ray 正名**。舊的 `sofia_dock.webp` 留著沒刪。 */
      /* ⚠ ver -1797（Ray：「觸發旅店爭執『所以我說…』的時候，貧民窟所有的約會事件都要過期」）：
         三條約會事件＋索菈娜舊街區的後半（`ss_sor_resolve`，接在貧民窟那一段後面）都寫 `until:'ss_inn_merge'`。 */
      dock:     { bg:'sofia_slum',     name:'聖索菲亞　貧民窟', noTime:true,
        exits:{ back:'oldtown' },
        /* ══ Stage 14・支線二／三／四：約會中走到貧民窟（ver -1769，Ray 的稿）══
           `withWho` ＝正在跟她約會才演（東泊 -1344 那一套）。三段各自一支旗。
           ⚠ 站位：小女孩與少女都站右 —— 安雅（本位右、不可翻）這一段改站左；
             索菈娜那一段也站左（她可翻）；諾薇兒本來就在左。
           ⚠ 稿上「小女孩：「？」guard」＝`npc_ss_loti_guard`；少女只寫 talk／lookaway 的那幾拍照對。 */
        acts:[
        { flag:'ss_slum_anya', need:'ss_arrive', until:'ss_inn_merge', withWho:'ANYA', sides:{ ANYA:'L' }, lines:[
          lot('happy','神父大人！'),
          any('scare',''),
          lot('give','對不起，媽媽生病了，沒有什麼能貢獻的……'),
          { speaker:'PLAYER', blank:true },
          lof('complain','你們是走錯地方了吧？要討貢獻的話，到上街區去啊！'),
          any('answer','我、我們不是……'),
          lof('talk','穿得光鮮亮麗來看我們的慘狀，真是低級的趣味啊。'),
          any('silent','……'),
          lof('complain','還是說怎麼樣？我們像關在籠子裡的動物嗎？'),
          any('determine',''),
          any('argue','被關著的、不是、只有妳！'),
          lof('front','！！'),
          any('desperate','但是、我……'),
          lof('lookaway','什麼嘛！要說教還是要哭妳選一個好不好？'),
          { speaker:'PLAYER', blank:true },
          lof('talk','笑死人了。生在強國的帝國民，有什麼資格對我們指手劃腳？'),
          lof('talk','隨口說說，誰都會。'),
          lot('sad','姐姐……'),
          lof('lookaway','不要擔心。媽媽的藥錢，我會想辦法。'),
          any('talk','……'),
        ] },
        { flag:'ss_slum_nou', need:'ss_arrive', until:'ss_inn_merge', withWho:'NOUVELLE', lines:[
          nou('surprise','！！'),
          lot('happy','祭司大人！'),
          nou('scare2','這個地方……'),
          lot('happy','是我家喔。'),
          lot('give','對不起，媽媽生病了，沒有什麼能貢獻的……'),
          nou('explain','不、不用啦！'),        // 稿：expain（檔名的拼法；鍵是 explain）
          nou('front','來，這給妳。'),
          { speaker:'NARRATION', text:'', se:'se_coins', auto:1000 },
          lof('talk','那點錢給她也沒用喔。馬上就會被里朋家族吸乾了。'),
          nou('surprise','怎麼會……'),
          lot('happy','姐姐！她們是……'),
          lof('lookaway','聖王廳的祭司吧。不過，我早就不信神了。'),
          lof('talk','綠月的阿卡西克也好，銀月的神也好，到頭來沒人救得了我們。'),
          nou('sad','……'),
          lof('talk','還是說，妳有辦法施展奇蹟之力，讓媽媽的病好起來？'),
          nou('sad','新傷的話可以……生病的話就……'),
          lof('lookaway','看吧。'),
          nou('sad',''),
          { speaker:'PLAYER', blank:true },
          lof('complain','笑死人了。生在強國的帝國民，有什麼資格對我們指手劃腳？'),
          nou('sadsmile','我們兩個都是孤兒。而且……'),
          nou('sadnoeye','大概打出生起，就沒有被當成『人』看過。'),
          lof('lookaway','哼……隨口說說，誰都會。'),
          lot('sad','姐姐……'),
          lof('lookaway','不要擔心。媽媽的藥錢，我會想辦法。'),   // ver -1811 Ray 改稿（原「媽媽的病」）
          nou('sad','……'),
        ] },
        { flag:'ss_slum_sor', need:'ss_arrive', until:'ss_inn_merge', withWho:'SORANA', dateAff:0,   /* 後半（舊街區）演完才給 */ sides:{ SORANA:'L' }, lines:[
          sor('angry','！！'),
          sor('determine','竟然把森住民都趕到這種地方……！'),
          lot('happy','姐姐！'),
          sor('confuse','妳住在這種地方嗎！'),
          lot('ask','？'),
          lot('happy','對啊。'),
          sor('remind','……要不要，跟姐姐一起走？'),
          lof('talk','那可不行。'),
          lot('shock','蘿法！'),
          lof('talk','妳走了，誰來照顧媽媽？'),
          lof('lookaway','再說，里朋家族的那些傢伙是不會允許的。'),
          sor('confuse','……為什麼要他們允許？'),
          lof('talk','我們……欠了很多錢。這裡的大家幾乎都是。'),
          lof('lookaway','男人都被拉去做工了。女人……'),
          sor('angry','……'),
          sor('angry','我現在就去教訓那個腦滿腸肥的豬！'),
          lof('complain','那又能怎麼樣！少了一個馬努，還會有下一個！'),
          sor('sad','……'),
          lof('lookaway','真令人羨慕啊。同為森住民，出生在帝國領的妳生來就是自由的……'),
          sor('talk','……或許吧。'),
          sor('talk','但我的祖輩，也是拼上性命活了下來，才有了我。'),
          sor('talksmile','如果是我的話，也會這麼做。'),
          sor('talksmile','妳們呢？'),
          lof('lookaway','哼……嘴上說說，這誰都會。'),
          sor('talksmile','我們是天生的獵手，'),
          sor('talksmile','但你想活成獵物的話，我也管不著。'),
          lof('lookaway','……滾。'),
          sor('ready','不用妳趕。'),
        ] } ] },
      guild:    { bg:'sofia_guild',    name:'聖索菲亞　賞金獵人公會', noTime:true,
        exits:{ back:'oldtown' } },

      /* ── 三、上街區（四向樞紐） ── 左＝廣場、右＝餐飲街、上＝旅店、下＝雜貨舖 */
      uptown:   { bg:'sofia_uptown',   name:'聖索菲亞　上街區', noTime:true,
        exits:{ left:'square', right:'tavern', up:'inn', down:'grocery' } },
      tavern:   { bg:'sofia_bistro',   name:'聖索菲亞　餐飲街', noTime:true,
        /* `right:'@sofiaout'`（ver -1762，Ray：「接在餐飲街右邊」）＝往里朋莊園（入口：橄欖園道）。
           ver -1763：酒吧 `up`、餐廳 `down`（拆掉 `dining` 之後的兩個分支）；回上街區改明寫 `left`
           （上街區是 `right` 進來的，兩端相反）—— 用 `back` 的話沒有來向時會預設掛「下」，跟餐廳撞在一起。 */
        exits:{ up:'bar', left:'uptown', right:'@sofiaout', down:'restaurant' } },
      /* 酒吧／餐廳（ver -1763，接美術 `_sofia_add_spec.md` §七）：室內圖。酒吧三差分（day/dusk/night，八點才開，
         **不寫 `noTime`**）、餐廳只有 day（`noTime`，營業 `[8,17]` 見 §5）。 */
      bar:        { bg:'sofia_bar',        name:'聖索菲亞　酒吧', exits:{ back:'tavern' } },
      restaurant: { bg:'sofia_restaurant', name:'聖索菲亞　餐廳', noTime:true, exits:{ back:'tavern' } },
      grocery:  { bg:'sofia_grocerie', name:'聖索菲亞　雜貨舖', noTime:true,
        shop:'ss_grocery', keeperWho:'SHOPKEEP', kind:'grocery', hours:[8,17], closed:'櫥窗裡的燈熄了，門板上掛著「已打烊」。',   // 商店：通用帝都版本、店主暫用帝都（ver -1831，卡在 script/shopcards.js）
        exits:{ back:'uptown' } },
      /* ⚠ 這一格**沒有** `inn:true`：旅店大廳與四扇伙伴門這一輪不做（立繪還沒交）。
         只寫 `inn:true` 而沒有人應門的話，玩家會敲到一排空門。 */
      /* ver -1743（美術 §四①）：旅店換成 `sofia_inn`，**四差分齊**（dawn/day/dusk/night）⇒ 拿掉 `noTime`。 */
      inn:      { bg:'sofia_inn',      name:'聖索菲亞　旅店',
        exits:{ back:'uptown' },
        /* ══ Stage 14：自由行動、可約會（ver -1769）══
           ⚠ 上面那兩段「不寫 `inn:true`」的舊註解作廢：Stage 14 要敲門約人，所以開了。
           ⚠ 蕾娜去辦手續（`out`）—— 她的門敲不到。
           ⚠⚠ 三個人的**邀約台詞全是我暫代的**（稿上只寫「自由行動，可約會」）——
             每一句都插 `ss_date_*`（下午四點那一道要靠它分台詞），換稿時保留那支旗。
           ⚠ 不能睡：睡一覺會跳過下午四點那一道（旅店合流的稿還沒到）。 */
        inn:true, innNoGuide:true,
        innSpots:{ sit:{ x:0.22, y:0.68 }, sleep:{ x:0.410, y:0.555 } },
        noSleep:'……現在不是睡覺的時候。',
        sleepFlag:'ss_raid_home',   // ver -1793：救完人回到旅店之後才能睡（稿：「也可直接睡覺，隔日七點接劇情」）
        /* ══⚠⚠⚠ **Stage 14・旅店合流**（ver -1784，Ray 交稿「約會分支旅店合流」）══
           觸發：四條支線任一條演完之後走進旅店（或下午四點那一道把人帶回來）——
           `need` 用 `{any}`：市政廳 `ss_cityhall`／貧民窟 `ss_slum_anya`・`ss_slum_nou`／索菈娜的後半 `ss_sor_resolve`／四點 `ss_4pm`。
           ⚠ 小女孩那一句依**約了誰**分（`ss_date_*`，旅店敲門那一拍插的）：諾薇兒或沒約＝祭司大人、安雅＝神父大人、索菈娜＝姐姐。
           ⚠ 稿上對不上的差分取最接近的：諾 `smilebig`→`bigsmile`、`dying`→`die`。
             ver -1793：Ray 補交 `shycover`／`shycoverpeek`（稿上的 coverface）、小女孩 `cry`、蕾娜 `remind`，都已換上。
           ⚠ 「淪不到」照稿改成「輪不到」（錯字）；「開門聲」音效庫裡沒有，先空一拍（要補的音效見 HANDOFF）。
           ⚠ 「更衣後」＝同一個地方的時間跳躍，走 `fadeOut`／`fadeIn`（1.5 秒）。
           ⚠ 門房沒有立繪（`DOORMAN_SS`，只出聲）；稿上最後那段改叫名字（`LOTI_N`「蘿媞」，同一張立繪）。 */
        acts:[
        { flag:'ss_inn_merge', need:{ any:[ 'ss_cityhall','ss_slum_anya','ss_slum_nou','ss_sor_resolve','ss_4pm' ] },
          sides:{ RENNA:'L' }, lines:[
          ren('callangry','所以我說！聖王廳沒有治安權！更何況這裡還是外國！'),
          sor('angry','不是有那個什麼協定的嗎？'),
          ren('command','永夜協定只是聖王廳和帝國的軍事合作準則，他國內政根本輪不到我們插手！'),
          sor('ready','虧我還相信妳……那我自己去！'),
          ren('callangry','不可以！'),
          sor('angry',''),
          ren('argue','想清楚！贏了妳就一輩子在這裡蹲苦窯！輸了妳就……！'),
          ren('arguecute',''),
          nou('cringe','索菈娜小姐……'),   // ver -1800 Ray：門房那一拍的前一拍用 cringe
          door('喂、喂！誰讓妳進來的！'),
          { speaker:'NARRATION', text:'', se:'se_steps', auto:1200 },
          lot('cry','祭司大人！', { skipIf:['ss_date_anya','ss_date_sor'] }),
          lot('cry','神父大人！', { onlyIf:'ss_date_anya' }),
          lot('cry','姐姐！',     { onlyIf:'ss_date_sor' }),
          nou(null,'啊……'),
          { speaker:'NARRATION', text:'', se:'se_fall', auto:1000 },
          lot('cry','蘿法……他們把我姐姐……！'),
          sor('angry',''),
          sor('determine','對不起啊，蕾娜。'),
          sor('determine','要請妳們找個新的帆手了。'),
          { speaker:'NARRATION', text:'', se:'se_reload', auto:900 },
          { speaker:'SORANA', text:'', portrait:{ char:'SORANA', expr:'smile', show:true } },
          sor('readysmile','好......我們走。', { aff:{ sorana:5 } }),   // ver -2177：+3→+5（Ray）；-1793 稿補「走。」
          ren('callangry','都給我站住。'),
          sor('cringe',''),
          nou('scare',''),
          any('surprise',''),   // 稿：shock（安雅沒有這張）
          ren('holdfile','真是……一個個都不讓我把話說完。'),
          ren('holdfile','聖王廳沒立場插手，但是……'),
          ren('invite','賞金獵人執照，你有的吧？'),
          { speaker:'PLAYER', blank:true },
          nou('shock2','對耶！'),
          ren('pointmap','剛剛在市政廳我大概打聽了一下對方的底細……據點、人員構成、懸賞狀況……'),
          ren('pointmap','雖說小有規模，但把他們的老巢抹掉的火力……'),
          { speaker:'NARRATION', text:'', se:'se_reload', auto:900 },
          ren('determine','我們還是有的。'),
          any('steady',''),
          nou('bigsmile',''),
          sor('excite2','大家……'),
          ren('tire','不過，'),
          ren('lookaside','不能就穿這身衣服去。至少我跟諾薇兒不行。'),
          nou('shock',''),
          ren('invite','想像一下，帝都報紙的頭條：『聖王廳修女大鬧聖索菲亞』。'),
          nou('die',''),
          sor('think','那……'),
          door('海森伯格小姐？海森伯格小姐在嗎？'),
          ren('ask','是我。'),
          door('有您的包裹。'),
          ren('ask','來得正好。'),
          { speaker:'NARRATION', text:'', se:'se_openletter', auto:1000 },
          nou('happy','這些是……！'),
          ren('commandsoft','回來前我先去買了幾套衣服，尺寸將就一下吧。'),
          any('shy','也有……我的？'),
          ren('bow','嗯。有套好行動的衣服也比較好吧？'),
          ren('command','索菈娜小姐，這次請妳一定要把衣服換上囉。'),
          sor('sad','……'),
          sor('shy','唉呀……'),
          sor('shy','我真是……太喜歡你們啦。'),
          ren('stare','明明剛剛還說我冷血呢。'),
          /* ── 更衣後 ── 從這一拍起到里朋莊園收尾，四人都是冒險者裝（`ad_` 差分，ver -1863 美術 HANDOFF 35） */
          { speaker:'NARRATION', text:'', fadeOut:1500, auto:1700, hide:['RENNA','NOUVELLE','ANYA','SORANA'] },
          { speaker:'NARRATION', text:'', fadeIn:1500, auto:1700 },
          sor('ad_amaze','意外地還不錯。'),
          ren('ad_lookaway','冒險者的裝束，即使是索菈娜小姐也能活動自如。'),
          sor('ad_tease','我是說妳啦。'),
          ren('ad_smile','謝謝。'),
          sor('ad_amaze','哇，遊刃有餘。'),
          any('ad_scare',''),
          ren('ad_think','有點太大件了嗎……'),
          sor('ad_back','諾薇兒好慢啊！'),
          ren('ad_write','別急，他們跑不了……'),
          { speaker:'NARRATION', text:'', se:'se_dooropen', auto:800 },   // 開門聲（ver -1793 補上）
          sor('ad_surprise','喔！'),
          nou('ad_coverface',''),
          sor('ad_smirk','這也是……另外一種意義的不錯呢！'),
          nou('ad_coverface','沒有人能跟我換嗎……'),
          { speaker:'RENNA', text:'我明明是照資料選的尺寸啊......', portrait:{ char:'RENNA', expr:'ad_write', show:true } },
          /* [諾 T3 以上] */
          { speaker:'PLAYER', blank:true, tierWho:'NOUVELLE', tierMin:3 },
          nou('ad_coverface','',                                { tierWho:'NOUVELLE', tierMin:3 }),
          nou('ad_coverfacepeek','神父怎麼能講那種話……',        { tierWho:'NOUVELLE', tierMin:3 }),
        ] },
        /* ══ 救完人、被強制帶回旅店（ver -1793，Ray 的稿）══
           由里朋莊園沙龍那一段收尾的 `goto:'@santasofia:inn'` 帶過來，抵達就演。
           ⚠ 稿上寫「蘿姬」＝同一個孩子，照 Ray 的定名寫「蘿媞」（-1793 蘿奇 → -1801 蘿媞）。
           ⚠ 插圖 `36_loti_lofa` 稿上沒寫「插圖結束」—— 我讓它停在姐妹相擁那兩拍，索菈娜開口時收掉。
           ⚠ 演完才能睡（`sleepFlag:'ss_raid_home'`）；航行許可隔天早上才下來（`gates` 的 `ss_depart`）。 */
        { flag:'ss_raid_home', need:'ss_raid_done', sides:{ RENNA:'L', NOUVELLE:'L' }, lines:[
          Object.assign(lotN('happy','姐姐！'), { stage:15 }),   // ver -1850（Ray）：救回洛法這一幕起＝Stage 15（只升不降）
          lofN('cryhug','蘿媞！'),
          { speaker:'NARRATION', text:'', cg:'36_loti_lofa', cgNoTime:true, cgPan:'down', auto:2400 },
          sor('lauaghbig','算是告一段落了吧。', { cg:null }),
          nou('bigsmile','太好了呢。'),
          any('happy',''),
          ren('think','……'),
          ren('think','真是這樣就好了。'),
          sor('amaze','什麼意思？'),
          ren('lookawaytalk','少了一個里朋家族，不久之後還會有另一個的吧。'),
          ren('lookawaytalk','畢竟他們也只是替權貴幹髒活的工具而已。'),
          nou('sad','……'),
          nou('pray','我們……救不了所有人嗎？'),
          ren('write','誰知道呢？要拯救所有人，'),
          ren('write','那不應該是『神』該做的事嗎？'),
          nou('sad','……'),
          /* ══ ver -2099（Ray 修稿）：拿掉「修女不信神」那一段，改成蘿法道謝 → 蕾娜託她發報（一道保險）══
             蘿法 `shy`／`ask`／`lookdown`、蕾娜 `letter` 於 ver -2102 進庫登記（稿上的 tired＝既有 `tire`）；摺信聲 `se_paperfold` 同版進庫。 */
          ren('write','有能力幫助眼前的人，已經是最大的幸運了。'),
          lofN('shy','謝謝妳們……'),
          lofN('shy','我真的不知道該怎麼回報妳們……'),
          ren('write','……有件小事，倒是要請妳幫個忙。'),
          lofN('shy','只要是我辦得到的……'),
          { speaker:'NARRATION', text:'', se:'se_paperfold', auto:1400 },   // 摺信聲
          ren('letter','如果一個月內沒有收到我的消息，請妳把這封信的內容發報到西南戰區司令部。'),
          lofN('ask','給海里希˙馮˙海森伯格……？'),
          lofN('lookdown','就只是……這樣？'),
          ren('smile','就只是這樣。麻煩妳了。'),
          nou('shock','蕾娜小姐，那是……？'),
          ren('lookaside','一道保險罷了。'),
          any('curious',''),
          ren('tire','希望用不上吧。'),   // 稿上寫 tired ＝既有的 `tire`（-1555 統一無時態）
          ren('handout','明天航行許可就會下來了，今天先好好休息。'),
          /* ver -1814（Ray：「索菲雅事件結束後就不鎖出航」）：`ss_depart` 改在這裡插 —— 出航鎖（`sail.hold.until`）、
             飛行頁的出發對話 ④（開圖標廢城、解除禁航）都讀它，一起提前。隔天早上那道閘門看到旗已插就不再觸發。 */
          ren('handout','深淵樹海很大喔，養足體力再出發吧。', { aff:{ sorana:5 }, flags:['ss_depart'] }),   // ver -1813 Ray：聖索菲亞事件結束 索好感 +5
          { speaker:'LOFA_N', text:'妳們......要去深淵樹海？', portrait:{ char:'LOFA_N', expr:'lookaway', show:true } },
          { speaker:'NOUVELLE', text:'對呀。怎麼了嗎？', portrait:{ char:'NOUVELLE', expr:'front', show:true } },
          { speaker:'LOFA_N', text:'這個季節樹海的上升氣流很強，沒有船會帶你們去的。', portrait:{ char:'LOFA_N', expr:'lookaway', show:true } },
          { speaker:'RENNA', text:'上升氣流......？', portrait:{ char:'RENNA', expr:'shock', show:true } },
          { speaker:'SORANA', text:'哇，我們那艘破船鐵定沒辦法！', portrait:{ char:'SORANA', expr:'surprise', show:true } },
          { speaker:'NOUVELLE', text:'那遺蹟要怎麼辦？', portrait:{ char:'NOUVELLE', expr:'worry', show:true } },
          /* 12-19 A.L. 的稿：接在上面他用面板加的那六拍後面（稿上「蘿姬」＝蘿媞，同 -1793 的定名）。 */
          lofN('recall','要等來年春天了，陸上也沒有驛道。'),
          lofN('worry','畢竟從很久以前，就沒有人想靠近那個地方呢。'),
          lotN('ask','神父大人，你們要去那麼可怕的地方嗎？'),
          nou('surprise','很可怕嗎？'),
          lofN('recall','從無底深淵竄上天際的樹海……'),
          lofN('recall','在瓦勒里亞人傳說，是因傲慢之罪而受神罰的罪惡之都。'),
          any('scare','罪惡之都……？'),
          ren('talkserious','那是與古伊甸文明同一時期的文明。'),
          ren('talkserious','傳說在樹海深淵之下，存在著深淵之主守護的古代都市。'),
          ren('sigh','不過探勘隊沒找到地下都市，倒是碰到了一堆猛獸。'),
          lofN('explain','是啊，自古以來只有討生活的獵戶會在那裡活動，所以才被稱為『獵戶的腰帶』吧。'),
          sor('think','春天啊……怎麼辦？要等嗎？'),
          ren('argue','怎麼可能等啦！'),
          ren('think','只能到現地實際看看了。'),
          ren('determine','做好準備吧，可能是場硬仗呢。'),
          nou('risehand','要準備多一點食物才行！'),
          sor('tease','是誰說『不能再這樣吃下去了』啊？'),
          nou('blush',''),                                    // 稿：（臉紅）
        ] } ],
        /* ── 走出旅店（合流之後第一次離開這一格）── `onLeave`（同東泊 -1532）。
           ⚠ 蕾娜 `remind` ver -1793 交件，已換上。
           ⚠ `ss_raid_go` ＝往里朋家族據點出發；出航鎖（`ss_depart`）照舊鎖著 —— 據點那一段的稿到了再由它插。 */
        onLeave:[
          { flag:'ss_raid_go', need:'ss_inn_merge', sides:{ RENNA:'L' }, lines:[
            /* ⚠ `checkpoint`：里朋莊園那幾場是劇情戰（打輸回檔）—— 回檔點要落在**還能自由行動**的地方，
               就是出發前這一刻（人在旅店、這一段還沒記旗 ⇒ 讀回來會再演一次出發）。 */
            ren('ad_watch','他們的據點在市郊，穿過市集走一段就到了。', { checkpoint:true }),
            lotN('sad','修女大人……'),
            ren('ad_bow','別擔心，這個人很強的。'),
            ren('ad_remind','還有，不可以叫我修女大人。'),
            ren('ad_bow','這是我們的秘密喔。'),
            lotN('happy','嗯！'),
            sor('ad_ready','出發！'),
          ] } ],
        innDoors:[
          { roster:['RENNA','NOUVELLE','ANYA','SORANA'], out:['RENNA'] },
        ],
        innStage1:{ dateBusy:'（已經約好人了，等等再說吧。）',
                    dateDone:'今天已經聊夠多囉，明天再說吧。',
                    nightRest:'這麼晚了，早點睡吧。',
                    knock:{
          NOUVELLE:{ low:'我想在房裡整理一下行李呢。',
                     date:[ nou('front','出去走走？好啊，一起去吧。', { flags:['ss_date_nou'] }) ] },
          ANYA:{     low:'我想一個人待著。',
                     date:[ any('smileshy','……嗯，一起去。', { flags:['ss_date_anya'] }) ] },
          SORANA:{   low:'現在沒那個心情。',
                     date:[ sor('ready','正好，我也坐不住了。走吧！', { flags:['ss_date_sor'] }) ] },
        } } },
    },
  },

  /* ══════════════════════════════════════════════════════════════════════
     拉芬斯達爾城（ver -1220；Ray：「接下來做兩座城，東泊跟拉芬斯達爾」）
     ──────────────────────────────────────────────────────────────────────
     權威規格：`resources/map/_ravnsdal_spec.md`（美術交件，含逐格簡報與畫風）。
     **這裡照抄，一格都不改**（憲法 ver -907：地圖的拓樸是 Ray 的設計，不是我的）。

     **12 格・11 邊・環 0** —— 拓樸與 `capital`／`santasofia` 完全相同，只換名字與
     背景；兩格的**內容**換了（規格 ver -1162）：
       · `cityhall` → **`lookout` 瞭望台**（全城唯一看得到整座城的地方）
       · `dock`     → **`station` 火車站**（客貨上岸走河港、內陸轉運走鐵路）
     ⚠ **id 跟著內容改**：留著 `dock` 當火車站的鑰匙，下一個讀這份資料的人一定會
       以為那裡有船。⚠ 這與聖索菲亞那條「不要順手統一 id」不衝突 —— 那邊改的是
       顯示名，這邊改的是**那一格是什麼**。
     ⚠ **出航掛在 `square` 的下方**（§6.5.4），不是走 `station` 那一格 ——
       所以碼頭換成火車站，出航一行程式都不必動。
     ⚠ 入口 `square` **不可以有戰鬥**（§6.5.2：它是遭遇戰的復活點）。
     ⚠ 小地圖還沒有（規格 §六「槍棺小地圖 未開始」）⇒ **不寫 `map:`**，
       槍棺上那顆地圖鈕會回一句「這一帶還沒有留下地圖。」（§6.5.4 的既有行為）。
     ══════════════════════════════════════════════════════════════════════ */
  ravnsdal: {
    name: '雪都瓦恩霍姆',
    storyStages:[9,null],   // ver -1739 章節窗：窗外這座城的劇情一律不觸發（modules/town.js 的 storyWindow）
    entry: 'square',
    /* BGM（ver -1248，Ray 交件 `PerituneMaterial_TaishoRoman_Theme2_loop`）。
       ⚠ 它原本**沒有 `bgm`** ＝ 進城沿用上一個畫面的曲子（同聖索菲亞／伊甸古墓）。 */
    bgm: 'taisho2',
    /* ══⚠⚠ **圖書館那一段之後換曲，撐到隔天**（ver -1564，Ray：「諾：『索菈娜小姐！』
       那一拍，換 bgm PerituneMaterial_Hesitation_loop **到隔天才換**」）══
       拍上的 `bgm:` 只管換曲的那一刻；**這裡管「撐多久」** —— 少了它，
       演完走一格就被城上的 `taisho2` 打回去（同東方泊地那一組的分工說明）。
       ⚠ `need` 是**圖書館那一段演完**（`vn_lib_done`，演完才記），
         `until` 是**隔天**（`vn_day2`）。 */
    bgmWhen: [
      { need:'vn_lib_done', until:'vn_day2', bgm:'hesitation' },
    ],
    /* ══⚠⚠⚠ **六點回旅店**（ver -1522，Ray 的 Stage10-A 稿：「六點回到旅店」）══
       走城上的 `gates`（§6.5.4.1 的 `clockGate`，與帝都 stage 0 的結尾、北泊那兩道
       同一支，鐵律 8）。
       ⚠⚠ `hourOfDay` 寫成**時段** `[18,24]` 不是 `18` —— 「今天過了 18 點」在**隔天**
         凌晨照樣成立（ver -664 的教訓）。迄不含。
       ⚠ `enterAgain` ＝玩家可能**已經站在旅店裡**，那時 `goto===nodeId`，
         不重新 `enter()` 一次的話那一格的 `acts` 沒有人叫得動。
       ⚠⚠ **M1／M2 的分歧寫成「M2 才演 B、其餘演 A」**（不是兩個 `onlyIf`）：
         A route 與 B route 是**非線性**的 —— 先跑古墓的人兩支旗都沒有，
         兩個 `onlyIf` 會讓這一段**什麼都不演就結束**。
         鐵律 13：漏掉的那一側要落在安全的地方。
       ⚠⚠⚠ **判準是 `ep_m2_route`，不是 `ep_m1_route`**（ver -1530，Ray：
         「先 A 不是應該落 M1 嗎？**氣氛和諧沒有秘密的那一條路線**」）：
         · -1522 寫成「不是 M1 就演 M2」⇒ 兩支旗都沒有的人（先 A）落在 **M2**，
           而 M2 是「只有主角知道米夏、瞞著大家」那一條 —— 先 A 的人根本還沒有
           那個秘密，讀起來是憑空多出一層芥蒂。
         · 雪都其他三處（瞭望台／甜點店／約安雅）判的**本來就是 `ep_m2_route`**
           —— 只有這一段是反的。**一段用一個判準，全城要一致**（鐵律 7）。
         · 兩支旗互斥是資料保證的（M2 的 `until` 就是 M1 的 `need`），所以
           `skipIf:'ep_m2_route'` ＝「M1 或還沒發生」，正是 Ray 要的那一側。 */
    gates:[
      { flag:'vn_evening', need:'vn_arrive', hourOfDay:[18,24],
        goto:'inn', enterAgain:true, lines:[
        nou('cringe','蕾娜小姐還沒回來……有點擔心。'),
        sor('tire','沒事吧，這地方看起來挺安全的。'),
        nou('decode','可是……'),
        any('answer','那、我們去找她！',            { skipIf:'ep_m2_route' }),
        /* ⚠ 稿上寫 `smilebig`，索菈娜沒有那張 —— 用她的 `smile`。 */
        sor('smile','噢，小公主很有幹勁呢。',        { skipIf:'ep_m2_route' }),
        nou('run','嗯，走吧。',                      { skipIf:'ep_m2_route' }),
        sor(null,'真那麼不放心的話，我們去圖書館找她吧？', { onlyIf:'ep_m2_route' }),
        nou('lookback','嗯，走吧。',                 { onlyIf:'ep_m2_route' }),
        any('silent','',                             { onlyIf:'ep_m2_route' }),
        sor('smirk','小公主，累了？',                { onlyIf:'ep_m2_route' }),
        sor('tease','要不要姐姐背妳？',              { onlyIf:'ep_m2_route' }),
        any('silent','', { se:'se_walk', onlyIf:'ep_m2_route' }),
        sor('amaze','她這是怎麼啦？',               { onlyIf:'ep_m2_route' }),
      ] },
      /* ══⚠⚠⚠ **隔日出發**（ver -1523，Ray 的 Stage10-A 稿：「回到旅店。睡覺。隔日。」）══
         ⚠ `need:'vn_night_done'`（圖書館那一整段演完，＝旅店的 `sleepFlag`）
           ＋ `hourOfDay:[6,12]` ⇒ **睡一覺跨過午夜才成立**：插旗那一刻是傍晚 19 點，
           不在 [6,12] 裡（同 -664 那一課：寫成單一時刻會在當晚就演掉）。
         ⚠ `goto:'square'` ＝港口廣場（出航的那一格），稿上那兩個 `Se_walk`
           就是走出旅店的那一段路；後半在路上講完，收尾接著演上船的簡報。
         ⚠⚠⚠ **ver -1530：改成「M2 才演 B、其餘演 A」**（同上，Ray 定的那一側）。
           -1523 原本兩條都是 `onlyIf`，理由是「沒跑過東泊的人本來就不該有立場，
           這一拍不演，讀起來只是她沒接話」—— **那個理由在這裡不成立**：
           底下那一句是索菈娜的「**連小公主都生我的氣……**」，
           安雅什麼都沒說的話，那一句就**接在空氣上**（她沒反應，索菈娜卻說她生氣）。
           ⚠ 這正是「兩條都 `onlyIf`」最常見的破法：**沒演的那一拍不是沒事，
             是把下一拍的前提抽掉了。** 加分歧時要往下多讀一句。 */
      { flag:'vn_day2', need:'vn_night_done', hourOfDay:[6,12],
        goto:'square', enterAgain:true, sides:{ RENNA:'L' }, lines:[
        ren('lookawaytalk','好了，出發吧。'),
        Object.assign(sor('idea','墓門要怎麼辦？用艦砲轟掉？'), { bubbleFx:'sweat' }),
        Object.assign(nou('concern','那可是千年文物耶！'), { bubbleFx:'sweat' }),
        ren('lookawaytalk','上了船再說明會比較快，走吧。'),
        { speaker:'NARRATION', text:'', se:'se_walk', auto:1400 },
        Object.assign(sor('whisper','……還沒和好？'), { bubbleFx:'weak' }),
        { speaker:'NARRATION', text:'', se:'se_walk', auto:1400 },
        sor('confuse','喂……'),
        sor('sad','唉……為什麼我要幹那種蠢事呢……'),
        Object.assign(any('argue','對啊。', { skipIf:'ep_m2_route' }), { bubbleFx:'vein' }),
        any('upset','',       { onlyIf:'ep_m2_route' }),
        sor('cringe',''),
        nou('decode','也不能怪索菈娜啦……'),
        sor('surprise','諾薇兒……！'),
        nou('sadsmile','只能怪我拖後腿，沒辦法像上一個搭檔那樣支援他。'),
        Object.assign(sor('die','……我寧可妳罵我。'), { bubbleFx:'gloom' }),
      ] },
    ],
    /* 大城市不上迷霧（ver -913）—— ⚠ **要明寫**：沒寫就是有霧。 */
    mist: 0,
    /* ══⚠⚠ **`dining` 整段拿掉了**（ver -1487，Ray：「加入餐飲街三分支同東泊」）══
       -1291 的分店機制（`dining.scenes`：一格三張圖、同行女伴決定換哪一張）
       與新的三個節點是**同一件事的兩個真相**（鐵律 7）—— 留著的話 `dineKey()`
       還會依同行女伴去換 `tavern` 那一格的背景，而那一格現在是**室外街景**
       （`Varn_Dining`），換成某一家店的室內就變成「站在街上卻看到店裡」。
       ⚠ 東方泊地 -1263 就走完同一條路（那邊的註解寫著同樣的理由）。 */
    /* ══⚠⚠ **`noTime` 逐格看，不是整批**（ver -1293，室外六格的四時段差分到齊）══
       · **室外六格**（廣場／中心區／瞭望台／舊街區／火車站／上街區）＝四差分都在
         ⇒ **不寫 `noTime`**，讓候選鏈照 `BAND_FALL` 挑時段。
       · **室內六格**（武器店／公會／餐飲街／雜貨舖／旅店＋大教堂）＝單張
         ⇒ **要寫 `noTime:true`**，不寫就白吃四個 404（§5）。
       ⚠⚠⚠ **大教堂也拿掉了 `noTime`**，雖然它是室內 —— 它借用的是 `Varn_Midtown`，
         而**那張的無尾綴檔已經被回收**（美術只留四個時段版）。留著 `noTime` ＝
         只試 `Varn_Midtown.webp` ＝ 那一格整個空白，**而且畫面上沒有任何錯誤訊息**。
         `Varn_Church` 交件之後要把 `noTime:true` 加回來（它會是單張）。
       ⚠ 室內為什麼不做四差分：§5「有室外光才有差分」，同貝利薩爾那一把尺。 */
    /* ══ 槍棺小地圖（ver -1492 接上；美術 ver -1490 交件）══════════════════════
       ⚠⚠⚠ **`spots` 是 `tools/map_compose.py` 算出來的，不是量出來的**
         —— 它與地圖上的墨點來自同一份 `POS`（`tools/map_layout.py`），
         而 `POS` 又是照 `script/town.js` 的 `exits` 驗過方向的（鐵律 7）。
         所以**不要手調這幾個數字**：要動位置就去動 `POS` 再重跑那一支，
         兩邊一起變。手調的下場是「墨點在這裡、光點在那裡」，而且沒有錯誤訊息。
       ⚠ 原始檔在 `resources/map/_spots_ravnsdal.json`（交件時一起產的）——
         這裡是照抄，重跑之後要再抄一次。 */
    map: {
      img: 'resources/map/map_ravnsdal.webp',
      spots: {
        square:[0.4532, 0.6317], midtown:[0.4532, 0.3783], library:[0.4532, 0.125],
        church:[0.6005, 0.3783], lookout:[0.3059, 0.3783], oldtown:[0.2323, 0.6317],
        gunstore:[0.085, 0.6317], station:[0.2323, 0.3783], guild:[0.2323, 0.885],
        uptown:[0.6741, 0.6317], tavern:[0.8214, 0.6317], bar:[0.8214, 0.3783],
        cafe:[0.895, 0.6317], dessert:[0.8214, 0.885], grocery:[0.6741, 0.885],
        inn:[0.6741, 0.3783],
      },
    },
    nodes: {
      /* ══ 港口廣場 ══ 入口；上＝中心區、左＝舊街區、右＝上街區（照帝都）。 */
      square:   { bg:'varn_square',   name:'雪都瓦恩霍姆　港口廣場',
        exits:{ up:'midtown', left:'oldtown', right:'uptown' },
        /* ⚠⚠ **不掛 `flag`**（ver -1341，同石製遺蹟 -1154 的理由）：這座城在大地圖上
           是**獨立的一點**，沒有任何跨圖陸路出口 —— 人能站在這裡，就表示他是飛來的。
           再要求 `got_ship` 在正常流程裡是多餘的，在其他路徑（試飛、跳關、讀舊檔）
           上就是**走得進來、出不去**（Ray 實測：stage 7／`got_ship` 沒插，進了東泊
           出不了港）。
           ⚠ 有陸路可以走到的地方（帝都／夏爾村那一族）照舊要旗：那裡「還沒有船」
             是真的成立。 */
        /* ══⚠⚠⚠ **禁止出航：不能丟下夥伴**（ver -1522，Ray 的 Stage10-A 稿）══
           `hold` ＝「這一段劇情裡不准走」的**暫時**狀態，與 `flag`（船還沒到手，
           一去不回的前置）是兩件事，不要合併（同北泊 -655 那一條）。
           ⚠⚠ **鐵律 9：`vn_depart` 現在還沒有人插** —— 那是「隔日上船」那一段
             （Ray 的稿還沒做到，見 HANDOFF 第三節第 4 塊）的收尾要插的。
             名字先留好；在那之前這座城是真的走不掉。
           ⚠ 台詞是**旁白**（名字欄空＝主角自己的念頭，同旅店 `noSleep` 那一句）——
             ⚠⚠ **這一句是我暫代的**：Ray 只寫了「插禁止出航旗：不能丟下夥伴」，
               沒給句子。要換說一聲。 */
        sail:{ hold:{ need:'vn_arrive', until:'vn_depart',
                      lines:[ { speaker:'NARRATION', text:'（大家都還在城裡。不能丟下夥伴。）' } ] } },
        /* ══⚠⚠⚠ **抵達雪都**（ver -1522，Ray 的 Stage10-A 稿）══════════════════
           ⚠ `need:'tomb_gate'` ＝墓門那一段演完（蕾娜就是在那裡說「先到瓦恩霍姆城
             休整一下吧」）。**stage7 以前那一趟插的是 `tomb_gate_early`**，
             所以自己飛來看過古墓的人不會提前觸發這一段。
           ⚠ `endStoryExplore:true` ＝演完開放自由活動（＝可以約會，§6.5.4.2）——
             稿上那一行「（自由探索）」就是它。
           ⚠ 四人同台 ⇒ `sides:{ RENNA:'L' }`（§6.5 的站位表：碰到安雅蕾娜放左）。 */
        /* ══⚠⚠⚠ **上船的簡報**（ver -1523）══ 稿上的「上船：」那一段。
           ⚠⚠ **排在抵達那一段前面**：`actDue` 由上往下取第一個成立的，
             而它的 `need`（`vn_day2`）比抵達那一段晚成立。
           ⚠⚠⚠ **收尾插 `vn_depart`** ＝ 解除 `sail.hold`（「不能丟下夥伴」）——
             鐵律 9 那個「誰插」在這裡結案：**簡報講完才走得掉**。
           ⚠ 稿上「索：『生前？』」標的立繪是 `Nouvelle_SI_Shocked` —— 判成抄稿時的
             欄位錯位（下一句「好過份……」也是諾薇兒），照立繪改成她。錯了說一聲。 */
        acts:[ { flag:'vn_brief', need:'vn_day2', sides:{ RENNA:'L' }, lines:[
          ren('pointmap','古墓西南方的峰群，有一座石碑林。'),
          ren('pointmap','據說是建造古墓的工匠們生前立的碑。'),
          nou('shock','生前？'),
          ren('lookawaytalk','古墓建成的時候，他們也一併殉葬了。所以只立了碑。'),
          nou('shock2','好過份……'),
          ren('lookawaytalk','根據文獻，他們用自己的生命守護著古墓。或許在這裡能有進一步線索。'),
          /* ⚠⚠ **這一句是後面的伏筆**（ver -1696 改稿）：「身雖已朽，墓即其身」
             正是蕾娜在祭壇前想通「牠就是古墓本身」的那一句 —— 兩處要一字對得上。 */
          ren('think','『魂寄鏡湖，魄鎮幽宮；身雖已朽，墓即其身。』。'),
          sor(null,'……不是因為怕鬼所以胡謅的吧？'),
          ren('coldstare',''),
          Object.assign(sor('sorry','對不起，我再也不敢了。'), { bubbleFx:['fear','gloom'] }),
          nou('concern',''),
          ren('pointmap','位置是在群山中的一小片湖，應該不難找。'),
          ren('invite','船開到附近，再麻煩安雅小姐感知看看。'),
          any('answer','好、好！', { flags:['vn_depart'] }),
        ] },
        { flag:'vn_arrive', need:'tomb_gate', endStoryExplore:true,
                 sides:{ RENNA:'L' }, lines:atStage(10, [
          /* `clockToNext:12`（ver -1881，Ray：「去過古墓後第一次到雪都時間固定在 12:00」）。 */
          Object.assign(nou('surprise','哇，下雪了。'), { clockToNext:12 }),
          sor('think','有點冷。'),
          ren('upsetstare','妳穿那樣當然會冷。'),
          nou('front','安雅，會冷嗎？'),
          any('curious','？'),
          any('curious','蠻暖和的。'),
          ren('front','不愧是紫月出身的人，這點雪不算什麼呢。'),
          ren('smile','那麼，我去圖書館找些資料，大家先回旅店休息一會吧。'),
        ]) } ] },

      /* ── 一、中心區 ── 左＝瞭望台、右＝大教堂、下＝廣場 */
      midtown:  { bg:'varn_midtown',  name:'雪都瓦恩霍姆　中心區',  
        exits:{ left:'lookout', right:'church', down:'square', up:'library' },
        /* ══⚠⚠⚠ **圖書館那一段的後半**（ver -1522）══ 稿上「轉景中央區：」——
           圖書館那一段收尾 `goto:'midtown'`，這一次抵達由這一段接手（鐵律 8：
           接戲的門只有「抵達那一格」，同 -1517／-1519 那兩件）。
           ⚠ 收尾插 `vn_night_done` ＝**旅店的 `sleepFlag`**：在這之前按睡覺會被
             諾薇兒那句擋回來（§6.5.5「還不能做不要靠藏起鈕擋」）。 */
        acts:[ { flag:'vn_night_done', need:'vn_lib_done', sides:{ RENNA:'L' }, lines:[
          /* ⚠ ver -1564（Ray：「諾薇兒追出的『等一下等等我』那一拍 音效要用
             se_steps，跑步音」）——`se_walk` 是走路，這一拍她是追出來的。 */
          Object.assign(nou('run','等一下！等等我！'), { se:'se_steps' }),
          nou('shock','吶，這一定是有什麼誤會，聽聽蕾娜小姐怎麼說嘛！'),
          { speaker:'PLAYER', blank:true },
          /* 好感分歧：稿上是「諾T2以下」與「諾T3以下（＝T3 以上）」兩條。
             ⚠ `tierMin`／`tierMax` 是**一拍**的屬性（§6.5.4 的 -1515 那一課：
               `needTier` 是 `actDue` 在判的，寫在一拍上完全沒作用而且不報錯）。
             ⚠ 看的是**說話者自己**的段位，所以不必寫 `tierWho`。 */
          nou('sadsmile','我知道啦……',                                { tierMax:2 }),
          nou('decode','對不起……我沒有賽西莉學姐那麼優秀……但是！',        { tierMax:2 }),
          nou('shock','咦？',                                              { tierMin:3 }),
          nou('shy','我、我沒關係啦！',                                      { tierMin:3 }),
          nou('furious','一起努力吧！我一定會幫你把評價……',                  { tierMin:3 }),
          /* ⚠ ver -1564（Ray：「索菈娜的『喂——』不要放差分，後接『都是我不好啦』」）：
             這一拍**不放她的立繪**（台上維持諾薇兒），她的臉留到下一拍才出來。
             ⚠ 原本兩拍之間有一拍腳步聲（`se_walk`）—— 依「後接」拿掉了，
               那個聲音**移到這一拍身上**，不然她就是憑空出現在畫面裡。 */
          { speaker:'SORANA', text:'喂——', portrait:{ show:false }, se:'se_walk' },
          sor('worry','都是我不好啦，要怪就怪我，好嗎？'),
          /* M1／M2 的分歧（安雅站在誰那一邊）。⚠ 判準是 `ep_m2_route`（ver -1530）——
             兩支旗都沒有（先 A）時落在 M1 那一句，下一拍的「連小公主都生我的氣……」
             才接得住。理由見上面那道閘門的說明。 */
          any('argue','對。',   { skipIf:'ep_m2_route' }),
          any('upset','',       { onlyIf:'ep_m2_route' }),
          sor('cringe','連小公主都生我的氣……'),
          /* ⚠ 蕾娜追上來的腳步＝**高跟鞋**（ver -1622，Ray 指定；同 -1002 科爾文那一段）。 */
          { speaker:'NARRATION', text:'', se:'se_highheels', auto:1400 },
          ren('lookdown','時間也不早了，早點休息吧。'),
          ren('lookaway','關於古墓的大門我有點眉目了，明天一早動身。'),
          nou('awkwerd','蕾娜小姐，關於那個評價……'),
          ren('lookawaytalk','我不打算道歉，也不會修正。'),
          ren('invite','我只是盡我的職守而已，沒有理由被任何人非難。'),
          { speaker:'PLAYER', blank:true },
          { speaker:'NARRATION', text:'', se:'se_walk', auto:1400 },
          ren('reach',''),
          /* 稿上「T3以上派生」—— 她走了之後那一張。 */
          ren('meltdown','', { tierMin:3 }),
        ] } ] },
      /* ══ 圖書館（ver -1487 交件 `Varn_Library`）══ 中心區的 `up` 本來就空著。
         ⚠ `noTime:true` ＝室內單張（§5：不寫就白吃四個 404）。 */
      library:  { bg:'varn_library',  name:'雪都瓦恩霍姆　圖書館',  noTime:true,
        exits:{ back:'midtown' },
        /* ══⚠⚠⚠ **評鑑報告**（ver -1522，Ray 的 Stage10-A 稿）══════════════════
           六點那一段演完（`vn_evening`）之後走進來才演；收尾 `goto:'midtown'`，
           後半由中心區那一段接手（鐵律 8）。
           ⚠⚠⚠ **四條記事的日期時刻是我暫代的** —— 稿上寫的是
             「X月Y日Z時（首戰蜈蚣的日期時間）」那種**佔位**，而真正的時刻
             **每一輪都不一樣**（玩家走幾格、睡幾次都會變）。
             · 現在填的是照開局（`clock.EPOCH` ＝ 1908/10/11 11:00）推出來的
               **合理值**，不是量出來的。⚠ **它會說謊**，只是說得不離譜。
             · 要真的對，得在那四段戲各記一個時戳（`clock` 寫一支鑰匙、這裡讀它）
               —— 那是引擎的活，而且**舊存檔沒有那幾支戳**，要有退路。
             ⇒ **Ray 給數字、或說一聲要做時戳，兩條路都行。在那之前這四行是佔位。**
           ⚠ 插圖三張還沒有（蕾娜趴睡、以及約會那兩張）——**不寫 `cg:`**：
             寫了就是六個候選全 404（§6.5.4 的 -433 那一課）。圖到了補。
           ⚠ 翻頁音走既有的 `se_ui_pageflip`（§6.6：音效表只有一份，不要為了
             `se_page1/2/3` 三個名字另外加三支檔案）。⚠ 稿上的 `Se_pickup`
             **庫裡沒有對得上的**，這一版先空著（少一個聲音，不會壞）。 */
        acts:[ { flag:'vn_lib_done', need:'vn_evening', goto:'midtown',
                 sides:{ RENNA:'L' }, lines:[
          /* ══⚠⚠⚠ **趴睡的插圖：由上而下平移，四拍之後收掉**（ver -1557，Ray：
             「啊有了之後進插畫 025_rennasleepdesk 由上而下平移，直到安雅…… 後回到
               原背景。**插畫期間不放立繪**」）══
             ⚠⚠⚠ **「不放立繪」要逐拍明寫 `portrait:{show:false}`** —— 只是不寫
               `portrait` **沒有用**：引擎查不到 `line.portrait` 時會**退回 `line.speaker`**
               （`castShow` 的 `who = (line.portrait&&line.portrait.char) || line.speaker`），
               所以「沒寫」等於「把說話的人放上來」。
               ⚠ 實測就是這樣：第一版四拍都不寫 `portrait`，索菈娜與諾薇兒照樣一個個
                 站上來 —— 而且**不會有任何錯誤訊息**，只是插圖前面多了兩個人。
             ⚠ `cg:` 那一拍本來就清了場（§6.5 ver -1422：蓋上或收掉都算轉場），
               但清完之後**這一拍自己的立繪**還是會在 `reveal()` 裡上台 ——
               清場擋的是「上一個地方的人」，不是「這一拍的人」。
             ⚠ `cg:null` 那一拍（「喔。這是什麼？」）同樣算轉場 ⇒ 會再清一次場，
               然後**那一拍自己的立繪**在 `reveal()` 裡上台（跑在清場之後）——
               所以索菈娜照樣站得出來，不必特別寫什麼。
             ⚠ 平移用 `cgPan:'down'`（＝由上往下）。這張圖是 1536×1024 的**橫圖**，
               `cover` 之下垂直沒有餘裕 ⇒ 走 `pan-v` 那條（`scale` 撐高再 translate），
               所以要給 `cgPanK`；起訖用預設（正 → 負＝看到上半 → 看到下半）。 */
          /* ⚠ ver -1564（Ray：「索：『啊，有了』移出插圖，差分用 talk，講完才播插圖」）：
             這一拍**還在原背景**、她照常站著 —— 插圖從下一拍才開始。
             先有「她找到了」這件事，才有「我們看到蕾娜趴在那裡」那一眼。 */
          sor('talk','啊，有了。'),
          { speaker:'SORANA', text:'哇，睡到不省人事了。', portrait:{ show:false },
            cg:'025_rennasleepdesk', cgNoTime:true, cgPan:'down', cgPanK:1.45 },
          { speaker:'NOUVELLE', text:'她一定很累吧，我們在城裡閒逛的時候只有她一個人在忙……',
            portrait:{ show:false } },
          { speaker:'ANYA', text:'……', portrait:{ show:false } },
          /* ⚠ `se_page3`＝Ray 指定的翻頁音（ver -1564）。⚠ 這與檔頭那句「翻頁音走
             既有的 `se_ui_pageflip`」不衝突：那是**沒有檔案時**的權宜，現在他交了。 */
          Object.assign(sor('amaze','喔。這是什麼？'), { cg:null, se:'se_page3' }),
          Object.assign(nou('reach','那是我們的評價紀錄。不要拿啦！'), { bubbleFx:'nervous' }),
          Object.assign(sor('readshock','有什麼關係——喔？'), { se:'se_ui_pageflip' }),
          Object.assign(sor('readhappy','嗯——哈！真有意思！'), { bubbleFx:'note', se:'se_ui_pageflip' }),
          nou('shock','……'),
          { bubbleFx:'vein', speaker:'PLAYER', blank:true },
          Object.assign(sor('tease','少來，你也很想知道她怎麼看你吧？'), { bubbleFx:'whisper' }),
          Object.assign(nou('shock2','我們不能看啦！'), { bubbleFx:'exclaim' }),
          sor('read','不要看啊，我唸不就好了？'),
          Object.assign(nou('explain','哪有這種道理……'), { bubbleFx:'sweat' }),
          Object.assign(sor('whisper','想知道嗎？'), { bubbleFx:'heart' }),
          /* ⚠ ver -1564（Ray：「想知道嗎？後面的抖動只抖對話框，不要抖全畫面」）：
             這一下是**他心頭一跳**，不是世界在震 —— 抖整個畫面會讀成外面出事了。 */
          { bubbleFx:'weak', speaker:'PLAYER', blank:true, shake:'bubble' },
          sor('readshock','喔——原來是這麼評價的呀？'),
          Object.assign(sor('readhappy','嘿——'), { se:'se_ui_pageflip' }),
          nou('shock','……'),
          nou('shy','好啦！妳就唸吧！'),
          Object.assign(nou('lookaway','搞得我都跟著緊張了！'), { bubbleFx:'sweat' }),
          sor('readsad','咳哼。'),
          /* ══⚠⚠⚠ **這一段索菈娜的立繪由 Ray 逐句指定**（ver -1553）══
             -1550 的那條通則（「雙引號＋日期開頭 ⇒ `read`」）**被這一份逐句表取代**：
             現在是 `read`／`readshock`／`readhappy`／`readsad`／`readconfuse` 五張輪著用，
             她翻報告的情緒是一條線（好奇 → 得意 → 看不懂 → 出事），不是一個狀態。
             ⚠⚠ **整段之內她一拍都不寫 `sor(null,…)`** —— `null` ＝沿用上一張，
               而這一段每一拍的表情都是指定的；留一個 `null` 就是「改上一句會順手改到它」
               （-1550 就踩過這一下）。**要改哪一句就只改那一句。**
             ⚠ 前三條記事（10月12／13／14日）Ray 沒點名 ⇒ 維持 `read`。
             ⚠ 「只限那場戲」：`sor('tease','修女不都是只會『神啊～』…')` 也有雙引號，
               但那是學人講話，**不改**。 */
          Object.assign(sor('read','『10月12日14時，評測對象展現高超戰鬥技術，適性初步判斷：良好。』'),
                        { se:'se_ui_pageflip' }),
          Object.assign(sor('read','『10月13日16時，與隊友連攜狀況良好，適性判斷維持。』'),
                        { se:'se_ui_pageflip' }),
          nou('nod','嘿嘿……'),
          Object.assign(sor('read','『10月14日23時，疑似聖徒之力的不明力量輸入，初判仍能保持神經完整，適性判斷修正：極佳。』'),
                        { se:'se_ui_pageflip' }),
          any('curious','是在說……我？'),
          /* ⚠ 前面那半句是她自己喊的，但整拍的主體是**唸出來的那一條**（雙引號＋日期開頭）⇒ `read`。 */
          Object.assign(sor('readhappy','喔！講到我了！『10月16日20時，與一般人連攜戰鬥無阻滯誤傷。註記：此記事應比照現第四席戰鬥紀錄，著重評估。』'),
                        { se:'se_ui_pageflip' }),
          sor('readconfuse','看不懂。'),
          /* ⚠⚠ **ver -1536 改回諾薇兒**（Ray：「說璐娜敵我不分的是諾，不是安」）。
             -1522 我判成「抄稿時的欄位錯位」，把它改給安雅 —— **判錯了**：
             稿上標的立繪 `Nouvelle_SI_expain2` 才是對的那一半，說話者「安」是筆誤。
             ⚠ 她認得璐娜本來就合理：諾薇兒是第四騎士團的修女，璐娜是她的團長
               （序章那一幕就在她面前）；安雅是紫月來的外人。
             ⚠ **教訓**：說話者與立繪對不上時，§6.5 的規矩是「**照立繪判**」——
               我這一次反過來照說話者判，正好踩到那條規矩要避免的方向。 */
          nou('expain2','是在說第四課的團長璐娜大人……情緒上來基本就不分敵我了。'),
          sor('readhappy','什麼啊，好可怕。'),
          Object.assign(sor('readconfuse','後面大概都一個勁誇……'), { se:'se_ui_pageflip' }),
          Object.assign(sor('readshock','！！'), { se:'se_ui_pageflip' }),
          sor('readsad','……'),
          nou('lookback','怎麼了？'),
          Object.assign(sor('readhappy','沒、沒事啦！看來修女小姐對你們的評價很高呢！'), { bubbleFx:'nervous' }),
          nou('shock','……後面寫了什麼嗎？'),
          sor('sad','……'),
          /* ══⚠ ver -1564（Ray：「諾：『索菈娜小姐！』那一拍，換 bgm
             PerituneMaterial_Hesitation_loop 到隔天才換」）══
             ⚠⚠ 拍上的 `bgm:` 只管**換曲的那一刻**；「撐到隔天」是城上的 `bgmWhen`
               在管（`vn_lib_done` → `vn_day2`）—— 不然走一格就被打回 `taisho2`。
               兩者分工不同，不是抄兩份（同東方泊地那一組的說明）。 */
          Object.assign(nou('worry','索菈娜小姐！'), { bubbleFx:'shout' }),
          sor('readhappy','只是些評價而已，沒那麼重要啦！'),
          Object.assign(nou('furious','很重要！'), { bubbleFx:'shout' }),
          sor('cringe',''),
          /* ⚠ ver -1565（Ray：「把圖書館切 bgm 那一拍改到諾：『對他......很重要......』
             那一拍」）—— -1564 掛在「索菈娜小姐！」上，那時還只是在攔人；
             這一句才是那一段真正轉向的地方。撐到隔天由城上的 `bgmWhen` 管。 */
          Object.assign(nou('decode','對他……很重要……'), { bgm:'hesitation' }),
          sor('sad','……'),
          /* ⚠ ver -1568（Ray：「剔除候選資格的立繪跟前一張對調」）——
             -1553 那張逐句表是 `readconfuse` → `readsad`，這一版兩張換手：
             唸判詞時她已經笑不出來（`readsad`），唸到「剔除」才是**讀不懂**
             （`readconfuse`）—— 那一句的重量是「怎麼會寫這種東西」。 */
          Object.assign(sor('readsad','『適性無可挑剔，但有沉溺戰鬥傾向，且多次無視聖王廳法度，亦未表現對神之敬畏。考量其品性，應維持原判決……』'),
                        { se:'se_ui_pageflip' }),
          sor('readconfuse','『剔除候選資格……』'),
          nou('covermouth','怎麼會……！'),
          nou('cry','我們……這麼努力！'),
          { speaker:'PLAYER', text:'……' },
          /* ⚠ ver -1565（Ray：「敲桌時畫面全震」）：這一下是**世界在震**（桌子被捶），
             不是誰的心情 —— 所以是 `shake:true` 的全畫面，不是 -1564 那個只抖框的。 */
          { speaker:'NARRATION', text:'', se:'se_tablepunch', shake:true, auto:1200 },
          ren('scream','啊！'),
          ren('shockcalm','咦？怎麼大家都來了？'),
          nou('sad','……'),
          any('scare',''),
          sor('worry',''),
          ren('shout','我的評鑑報告！'),
          { speaker:'NARRATION', text:'', se:'se_snatch', auto:1200 },
          ren('shockopen','你們……都看了？'),
          sor('sad','抱歉，是我……'),
          { speaker:'NARRATION', text:'', se:'se_walk', auto:1400 },
          ren('reach','啊！'),
          nou('sad','……'),
          nou('sad','蕾娜小姐，真的是那樣看他的嗎？'),
          ren('sad','我……'),
          { speaker:'NARRATION', text:'', se:'se_walk', auto:1400 },
        ] } ] },
      /* ⚠⚠ **大教堂是規格上唯一留白的一格**（`_ravnsdal_spec.md` §三：宗教建築的
         形制是世界觀的事，Ray 還沒給方向）。`Varn_Church` 這張圖**還不存在**。
         ⚠⚠ 所以 `bg` **暫時指中心區那一張**，不是指一個不存在的檔名 ——
           候選鏈一張都載不到時 `bgFor` 是「照樣放行」，畫面會**停在前一格**，
           於是從瞭望台繞過來會看到瞭望台、從廣場上來會看到中心區：
           **同一格每次長得不一樣**，那比「暫時借一張」更糟（實測確認過）。
           借中心區也讀得通：那條側街本來就是從中心區往深處沒入海霧的那一條。
         ⚠ `bgPending` 寫成**還缺哪一張的檔名**（`script_lint.py` 會提醒）——
           圖交進來就只要把 `bg` 改成 `Varn_Church`、拔掉 `bgPending`，其餘不動。 */
      /* ⚠ ver -1679：圖交了（`varn_church_{dawn,day,dusk,night}`，美術 -1670 那一輪），
         `bg` 換成它、`bgPending` 拔掉 —— 上面那一段借中心區的說明到此結束。
         ⚠⚠ 換圖之後**一定要重跑 `py tools/bg_index.py`**（已跑：731 張／16 個區域）：
           不跑就是查不到區域資料夾 → 404 → `bgFor` 載不到就不換 ⇒
           **畫面留著上一格的背景，而且沒有任何錯誤訊息**（ver -1647 踩過）。
         ⚠ 四張時段差分都齊 ⇒ **不寫 `noTime`**；是**新增**不是覆蓋 ⇒ **不掛 `?v=`**。 */
      /* ⚠ ver -1957：鍵一律小寫 —— 原本寫 `Varn_Church`，Windows／Mac 不分大小寫看得到，
           手機連的靜態空間分大小寫 ⇒ 404、背景留著上一格（Ray：「手機板雪都教堂沒接上」）。 */
      church:   { bg:'varn_church',    name:'雪都瓦恩霍姆　大教堂',  
        exits:{ back:'midtown' },
        /* ══ 約會・諾薇兒（ver -1522）══ 阿瑞尼斯神父那一段。
           ⚠ 他的 speaker id 是 `ARRHENIUS`（`speakers.js` -1504 建、-1509 接了六張差分）
             —— 稿上沒給表情，所以一律用底圖那一張。
           ⚠ 收尾分歧：稿上「諾T3以上」多三拍、「諾T2以下」另一句收尾。
             走 `tierMin`／`tierMax`（一拍的屬性），不是 `needTier`（那是擋整段的）。 */
        acts:[ { flag:'vn_church_nou', withWho:'NOUVELLE', dateBonus:10,   /* ver -2177 Ray：雪都約諾去教堂額外 +10 */ lines:[
          arh('surprisejoy','喔！喔喔！這不是小諾微兒嗎？'),
          nou('happy','神父！'),
          { speaker:'PLAYER', blank:true },
          arh('smileopen','好久不見。你也長好大了呢。'),
          arh('smileclose','賽西莉呢？沒有一起來嗎？'),
          nou('explain','啊……學姐她現在……'),
          { speaker:'PLAYER', blank:true },
          arh('lookdown','是嗎……抱歉。'),
          arh('wrysmileopen','傻小子，你難不難受我會不知道嗎？'),
          arh('wrysmile','老愛逞強，反而會一步都踏不出去。'),
          { speaker:'PLAYER', blank:true, shake:true },
          arh('smileclose','試著邁開步伐吧。那是讓你比昨天的自己更強的唯一道路。'),
          nou('smug','神父又開始說教了。'),
          arh('wrysmileopen','他要是好好聽進去的話，下次來就能帶著賽西莉一起了吧。'),
          nou('sad','……'),
          /* ⚠ ver -1564（Ray：「出好感差分前補一個主角說話的拍」）：**無條件**的一拍。
             下面那一拍是 `tierMin:3` ——T2 以下的玩家看不到它，於是她那句「……」之後
             直接跳到神父的收尾，他等於沒有反應。這一拍讓兩條路都有他的反應。 */
          { speaker:'PLAYER', blank:true },
          /* ══⚠⚠⚠ **好感差分看的是「諾薇兒」的段位，所以每一拍都要寫 `tierWho`**
             （ver -1565，Ray：「教堂差分錯誤，諾好感夠高的時候神父應該會說
               『是嗎你已經往前走了啊』那一句」）══
             ⚠⚠ `tierWho` 不寫＝**看說話者自己** —— 而這幾拍的說話者是**神父與主角**，
               他們兩個在好感表上根本沒有鍵（`SPEAKERS[who].art` 查不到 ⇒ 段位當 0）。
               於是 `tierMin:3` **永遠不成立**、`tierMax:2` **永遠成立**：
               不管諾薇兒的好感多高，看到的都是 T2 那一句收尾。
             ⚠ 這不是資料打錯字，是「預設值是說話者」在這一段不適用 ——
               `tools/script_lint.py` 現在會擋（`tierWho` 指到沒有好感的人就報錯）。 */
          nou('surprise','！！',                    { tierMin:3, tierWho:'NOUVELLE' }),
          arh('surprisejoy','是嗎？你已經向前走了啊？',      { tierMin:3, tierWho:'NOUVELLE' }),
          arh('smileclose','真的長大了呢。',                { tierMin:3, tierWho:'NOUVELLE' }),
          /* 插圖 `024_nouvellesmile`（ver -1917，Ray：「024 掛在神父那段『真的長大了呢』之後」）—— 掛在後面那一拍（她的笑），
             只有 T3 那一支看得到；下一拍收掉。 */
          /* ver -2258（Ray：「阿瑞尼斯諾薇兒 t2 就出插畫」）：插圖這兩拍放寬到 T2（前面三句台詞照舊只有 T3）。 */
          nou('bigsmileclose','',                   { tierMin:2, tierWho:'NOUVELLE', cg:'024_nouvellesmile', cgNoTime:true }),
          { speaker:'NARRATION', text:'', cg:null, auto:600, noHold:true, tierMin:2, tierWho:'NOUVELLE' },
          arh('smileopen','坐下聊聊吧。說說這幾年都發生了什麼事。', { tierMax:2, tierWho:'NOUVELLE' }),
        ] } ] },
      lookout:  { bg:'varn_lookout',  name:'雪都瓦恩霍姆　瞭望台',  
        exits:{ back:'midtown' },
        /* ══ 約會・安雅（ver -1522）══ `withWho` ＝正在跟她約會才演。
           ⚠⚠ 兩套：`[已發生米夏事件，蕾娜不知]` ＝ **M2**（`ep_m2_route`），其餘走另一套
             —— 寫成「M2 才演 A、其餘演 B」（A route 先跑的人兩支旗都沒有）。
           ⚠ 好感：M2 +5、其他 +3（ver -1772，Ray）—— 走段落的 `dateAff`（約會統一 +3 那一支），不再掛在拍上。 */
        acts:[ { flag:'vn_lookout_anya', withWho:'ANYA',   /* ver -1772 Ray：M2 +5、其他 +3 → ver -2133 約會一律 +5，特例拿掉 */ lines:[
          any('watch','……'),
          { speaker:'PLAYER', blank:true },
          any('silent','一點點。',                        { skipIf:'ep_m2_route' }),
          any('lookup','但是……我的家鄉，比這裡還要大。', { skipIf:'ep_m2_route' }),
          any('lookup','一望無際。',                      { skipIf:'ep_m2_route' }),
          any('talk','因為米夏對帝國來說，是戰犯。',      { onlyIf:'ep_m2_route' }),
          any('talk','他、只是想保護我……',               { onlyIf:'ep_m2_route' }),
          /* ⚠ ver -1718（Ray）：出墓揭露之後（`tomb_misha_met`）大家都知道了，「要你瞞著」過期 ⇒ 改成「害你瞞著」。 */
          any('talk','對不起，要你瞞著大家……',           { onlyIf:'ep_m2_route', skipIf:'tomb_misha_met' }),
          any('talk','對不起，害你瞞著大家……',           { onlyIfAll:['ep_m2_route','tomb_misha_met'] }),
          { speaker:'PLAYER', blank:true, onlyIf:'ep_m2_route' },
          any('talkshy','好……', { onlyIf:'ep_m2_route' }),
        ] } ] },

      /* ── 二、舊街區（四向樞紐） ── 左＝武器店、右＝廣場、上＝火車站、下＝公會 */
      oldtown:  { bg:'varn_oldtown',  name:'雪都瓦恩霍姆　舊街區',  
        exits:{ left:'gunstore', right:'square', up:'station', down:'guild' } },
      gunstore: { bg:'varn_firearm',  name:'雪都瓦恩霍姆　武器店',   noTime:true,
        shop:'rv_gunstore', keeperWho:'GUNSMITH', kind:'gunstore', hours:[8,17], closed:'鐵門拉下來了。門邊的牌子寫著「八點開門」。',   // 商店：通用帝都版本、店主暫用帝都（ver -1831，卡在 script/shopcards.js）
        exits:{ back:'oldtown' } },
      /* ⚠⚠ 站房上那面大鐘的指針**由遊戲時間擺**（ver -1249，Ray：「不然背景的時間
         跟遊戲時間永遠對不上，對我來說那算 bug」）。**不轉動、進場抓一次。**

         ══⚠⚠⚠ ver -1541：**圖換過了，整組重量**（Ray：「瓦恩霍姆的火車站圖有改，
           時鐘的位置角度要修正」）══
         舊的那一組（錶心 (767,170)、r 50px、wipe 100.5°）是對著**上一張**站房量的，
         換圖之後那塊補丁落在石牆上，而真正的錶盤原封不動 —— 畫面上就是
         「牆上多一塊灰圓，鐘還是永遠停在同一個時間」。

         **現在這一組（`Varn_Station_*.webp`，1536×1024，逐張量過）：**
           · 錶心 (904, 255) ⇒ (0.58854, 0.24902)
           · 盤面半徑 44px ÷ 1536 ＝ 0.02865（奶油色盤面的外緣，外面是深色石框）
           · 畫上去的兩根指針：**48°** 與 **324°**，都由錶心伸到 r≈0.80

         ⚠⚠⚠ **這張錶盤不能整面蓋掉** —— 它有一圈羅馬數字（r≈0.65~1.0），
           所以 `faceR:0.22`（只補錶心那一塊）＋ 兩條 `wipe` 把指針各自抹掉。
           `face`／`hand` **不寫**：顏色由引擎量現在畫面上那一張（四個時段差很多，
           見 `modules/town.js` 的 `clockPalette`）。
         ⚠ `hLen`／`mLen` 跟著這張盤縮短：畫上去的兩根只到 0.80R，
           沿用預設的 1.06R 會讓分針戳出盤面壓到石框上。 */
      station:  { bg:'varn_station',  name:'雪都瓦恩霍姆　火車站',  
        /* `wipe` 一項＝[角度°, r0, r1, 半寬]，後三個以盤面半徑為單位。
           r1 取 0.86（指針到 0.80，留一點餘裕）、半寬 0.08（指針實寬約 4px＝0.09R）
           —— 再寬就會啃到相鄰的羅馬數字（I／II 在 30°／60°，XI 在 330°）。 */
        clock:{ x:0.58854, y:0.24902, r:0.02865, faceR:0.22, hLen:0.60, mLen:0.86,
                wipe:[[48, 0, 0.86, 0.08], [324, 0, 0.86, 0.08]] },
        exits:{ back:'oldtown' },
        /* ══ 約會・索菈娜（ver -1522）══ 稿上兩套，差別只在**先去過酒吧沒有**
           （`vn_bar_sor`）：去過的多一句「嚇得我酒都退了」。
           ⚠ 稿上第一拍是「汽笛」—— **庫裡沒有對得上的音效**（`se_flight_train`
             是飛行頁自己的環境音、`se_Kerberos_steam` 是槍棺的蒸氣），
             這一版寫成旁白、不掛 `se`（§6.6：音效名查不到是**靜靜不播**，
             掛一支對不上的比不掛更糟）。音效到了補 `se:` 在這一拍。 */
        acts:[ { flag:'vn_station_sor', withWho:'SORANA', lines:[
          { speaker:'NARRATION', text:'（汽笛。）', auto:1200 },
          sor('surprise','嗚哇！'),
          sor('lauaghbig','好大聲，嚇得我酒都退了。', { onlyIf:'vn_bar_sor' }),
          sor('watch','那就是火車喔？',               { onlyIf:'vn_bar_sor' }),
          sor('lauaghbig','好大聲，那就是火車喔？',   { skipIf:'vn_bar_sor' }),
          sor('lauaghbig','真想搭一次看看呢。'),
          { speaker:'PLAYER', blank:true },
          sor('relief','全身藏滿飛刀的森住民和軍火庫神父……多麼悲哀的組合啊……'),
        ] } ] },
      guild:    { bg:'varn_guild',    name:'雪都瓦恩霍姆　賞金獵人公會', noTime:true,
        exits:{ back:'oldtown' } },

      /* ── 三、上街區（四向樞紐） ── 左＝廣場、右＝餐飲街、上＝旅店、下＝雜貨舖 */
      uptown:   { bg:'varn_uptown',   name:'雪都瓦恩霍姆　上街區',  
        exits:{ left:'square', right:'tavern', up:'inn', down:'grocery' } },
      /* ══⚠⚠ **餐飲街是樞紐，不是分店**（ver -1487，Ray：「加入餐飲街三分支同東泊」）══
         照東方泊地 -1318 那一套：三家店是玩家自己走得進去的節點，那是拓樸不是差分。
         ⚠⚠⚠ **這一格的背景是「街」不是某一家店的室內**（同東泊 -1432 的教訓）：
           站在樞紐上卻看到店裡，讀起來是「我已經進去了」，而旁邊三條路又通向
           另外三家店。圖是 `Varn_Dining_{dawn,day,dusk,night}`（-1487 交件，
           **室外＝四差分到齊 ⇒ 不寫 `noTime`**）。
         ⚠⚠ 連帶：**`Varn_Restaurant.webp` 從此沒有節點在用** —— Ray 這一次點名的
           三家是甜品店／餐酒館／咖啡廳（東泊那邊的第三家是**餐廳**不是餐酒館，
           所以兩座城的三分支不完全一樣）。⛔ **那張先不要回收**：真的要開第四格
           或換掉餐酒館就立刻用得到。
         ⚠ **不寫 `left`**：這一格是從上街區往右走進來的，`back` 現算成 `left`
           （§6.5.4「回去掛在來時方向的反向」）—— 佔掉 `left` 會把退路擠掉。
         ⚠ 三家都只寫 `back`（同武器店／公會那一族）：同一條邊的兩端自動相反，
           不會踩到「一直按同一個方向走不出去」那個坑（憲法 ver -902）。
         ⚠ **不給 `chatter`**：分店的路人語是內容（Ray 還沒給），§6.5.4.2 寫明
           沒寫就回去用節點那一組 —— 不要自己編（鐵律 1）。東泊目前也是這樣。
         ⚠⚠ **`hours` 沒設**（同東泊那三格）：憲法 ver -1378 那張表（酒吧三差分
           `[8,24]`、餐廳只有 day）的前提是「那幾格的 `hours` 真的是表上那一組」，
           而這座城從來沒設過營業時間 —— 要設是 Ray 的決定，設了美術才知道要交幾張。 */
      tavern:   { bg:'varn_dining',   name:'雪都瓦恩霍姆　餐飲街',
        exits:{ back:'uptown', up:'bar', right:'cafe', down:'dessert' } },
      bar:      { bg:'varn_bistro',   name:'雪都瓦恩霍姆　餐酒館',   noTime:true,
        exits:{ back:'tavern' },
        /* ══ 約會・索菈娜（ver -1522；**ver -1536 圖到齊，補上**）══
           ⚠ `drink`／`shy` 兩張差分的**圖早就在版控裡**，只是 `speakers.js`
             沒登記那兩個鍵 —— -1536 補上（取景值 `measure_si.py` 實測）。
           ⚠ 微醺插圖 `021_soranadrunk` -1536 交件（-1732 美術改號成 `022_soranadrunk`，021 讓給 mishalookback）（PNG→WebP，原檔進 `_originals`）。
             ⚠ **`cgNoTime:true`**：它沒有時段差分，不寫就是先吃四個 404 才退回原名。
             ⚠ 收圖的位置照稿：稿上「插圖結束：」排在「（主角空白）」**之前**，
               所以 `cg:null` 掛在那一拍（-1522 的註解寫「哪有那麼了不起啦！」那一拍，
               差一拍 —— 以稿為準）。§6.5：插圖是持續狀態，要明寫收掉。
           ⚠ T3 以上多一句 ⇒ `tierMin:3`（一拍的屬性）。 */
        acts:[ { flag:'vn_bar_sor', withWho:'SORANA', lines:[
          sor('drink','噗哈——'),
          sor('drink','這比夏爾村自釀的酒還烈！'),
          sor('shy','身體好像暖起來了。'),
          { speaker:'PLAYER', blank:true },
          sor('drink','不用啦，外套你自己穿著。'),
          Object.assign(sor(null,'……'), { cg:'022_soranadrunk', cgNoTime:true }),
          sor(null,'其實我也知道穿這身走在城裡很奇怪啦。'),
          sor(null,'這是我奶奶留下來的衣服。'),
          sor(null,'是用傳統森住民服飾改的舞姬服喔。'),
          { speaker:'PLAYER', blank:true, cg:null },
          sor('shy','哪有那麼了不起啦！貴族養的舞妓罷了。'),
          sor('shy','後來跟我爺爺逃到了夏爾村，就變成這樣囉。'),
          sor('drink','也沒什麼特別的原因啦，我就喜歡這一件。活動方便料子也舒服。'),
          sor('tease','你也喜歡吧？獵手對視線很敏感的喔。', { tierMin:3 }),
          sor('drink','哈哈哈！不要囉唆了！再來一杯！'),
        ] } ] },
      cafe:     { bg:'varn_cafe',     name:'雪都瓦恩霍姆　咖啡廳',   noTime:true,
        exits:{ back:'tavern' } },
      dessert:  { bg:'varn_dessert',  name:'雪都瓦恩霍姆　甜品店',   noTime:true,
        exits:{ back:'tavern' },
        /* ══ 約會・諾薇兒（ver -1522）══ 收尾兩句依 M1／M2 分。
           ⚠ 寫成「M2 才演保密那一句、其餘演帶一份回去」——
             A route 先跑的人兩支旗都沒有，兩個 `onlyIf` 會讓這一段少一句收尾。 */
        acts:[ { flag:'vn_dessert_nou', withWho:'NOUVELLE', lines:[
          nou('eat','北國的甜點都暖烘烘的呢，真棒。'),
          nou('lookaway','要對安雅保密喔。',            { onlyIf:'ep_m2_route' }),
          nou('eat','要不要帶一份回去給安雅呢？',        { skipIf:'ep_m2_route' }),
        ] } ] },
      grocery:  { bg:'varn_grocerie', name:'雪都瓦恩霍姆　雜貨舖',   noTime:true,
        shop:'rv_grocery', keeperWho:'SHOPKEEP', kind:'grocery', hours:[8,17], closed:'櫥窗裡的燈熄了，門板上掛著「已打烊」。',   // 商店：通用帝都版本、店主暫用帝都（ver -1831，卡在 script/shopcards.js）
        exits:{ back:'uptown' },
        /* ══ 約會・安雅（ver -1522）══ 棉花糖。
           ⚠ 插圖 `023_anyacottoncandy`（ver -1916 接上）掛在「真的……跟雲朵一樣。」那一拍、下一拍 `cg:null` 收掉。 */
        acts:[ { flag:'vn_shop_anya', withWho:'ANYA', lines:[
          /* ver -1916：插圖 `023_anyacottoncandy` 到了 —— 掛在這一句，下一拍收掉。 */
          Object.assign(any('amaze','真的……跟雲朵一樣。'), { cg:'023_anyacottoncandy', cgNoTime:true }),
          Object.assign(any('smileshy','好甜。'), { cg:null }),
        ] } ] },
      /* ⚠ 這一格**沒有** `inn:true`：旅店大廳與四扇伙伴門這一輪不做（同聖索菲亞）
         —— 只寫 `inn:true` 而沒有人應門的話，玩家會敲到一排空門（§6.5.5）。 */
      /* ⚠⚠ **旅店拔掉 `noTime`**（ver -1492；美術 -1488 補齊 `Varn_Hotel_{dawn,day,
         dusk,night}`）：憲法 -1378「旅店是全專案唯一的四差分」，這座城以前只有一張。
         ⚠ 留著 `noTime` ＝只試不帶時段的那一個名字 ⇒ 四張新圖**一張都不會被用到**，
           而畫面上看起來完全正常（一直是同一張），沒有任何錯誤訊息。 */
      /* ══⚠⚠⚠ **這一格 ver -1522 起是真的旅店**（Ray 的 Stage10-A 稿要約會）══
         上面那一條「不做旅店大廳」的但書寫著理由：**只寫 `inn:true` 而沒有人應門，
         玩家會敲到一排空門**。現在四扇門與邀約詞都有了，所以開。
         ⚠ `innNoGuide:true` ＝不跑一次性說明（玩家在帝都學過了）。
         ⚠ `innSpots` 是**看著 `Varn_Hotel_day` 擺的**：坐坐＝壁爐邊那組扶手椅、
           睡覺＝右側上樓的階梯。位置只負責「看起來對」，不撞是由引擎那道夾保證的
           （§6.5.5：三套座標系，鈕擺好之後要夾回畫面內、不進門欄、不壓對話框）。
         ⚠⚠ `sleepFlag:'vn_night_done'` ＝**圖書館那一整段演完**才睡得著；
           在那之前按睡覺由 `noSleep` 那一句擋回來（§6.5.5：「還不能做」要開口擋，
           不要靠藏起鈕）。⚠ 那一句是**旁白**，而且是我暫代的（稿上沒給）。 */
      inn:      { bg:'varn_hotel',    name:'雪都瓦恩霍姆　旅店',
        exits:{ back:'uptown' },
        inn:true, innNoGuide:true,
        innSpots:{ sit:{ x:0.22, y:0.68 }, sleep:{ x:0.440, y:0.430 } },
        /* ══⚠⚠⚠ **劇情合流：古墓之後、隔日早上 08:00**（ver -1707，Ray 交稿「[非線性Stage 10 A route結束]」）══
           由墓門那一段的 `goto:'@ravnsdal:inn'` 帶過來（翌日卡之後），抵達就演。
           稿上兩個分支 × M1／M2，但**只有三個 act、共用一支 `flag`**（`vn_after_tomb`），由上往下取第一個成立的：
           · 分支 1＝還沒完成**古城**（`ep_belisar_done` 沒插，`until`）；分支 2＝已完成（Ray 確認：稿上的
             「古墓」是「古城」的筆誤）
           · M2＝`ep_m2_route` 插著；其餘（M1／還沒發生米夏事件）走 M1（Ray 確認 7）
           ⚠⚠ **沒有「分支 1 × M2」（AB・M2）**（ver -1714，Ray：「應該沒有 ABM2」「把那個死版本拿掉」）：
             M2 只在東泊那一夜選得到，而古城沒做完出不了東泊（`sail.hold until ep_belisar_done`）——
             「選了 M2、古城還沒完成、卻已經走出古墓」到不了。路線只有三條：AB・M1／BA・M1／BA・M2
             （原 `script/branches.js` 的 `ROUTES`，-1734 隨分歧鈕回收）。分支 1 那個 act 因此不帶 M 的條件。
           ⚠ 分支 2 那幾句「嗚——小公主也要來啊」「哇啊——」「說好了喔——」**是索菈娜說的**
             （Ray 確認 5：稿上標成諾薇兒是筆誤；`crybig` 本來就是她的差分）。
           ⚠ 「貝薩利爾古城」統一寫成遊戲裡的地名**貝利薩爾**（ver -1157 定名）；王國名 Ray 的 -1707 稿寫
             「貝薩利亞」、-1724 稿寫「貝薩利爾」—— 兩次不同，統一跟著地名寫**貝利薩爾**（他要改再說）。
           ⚠⚠ **ver -1724 Ray 重交三個版本的稿**：BA・M1 與 -1707 一字不差（沒動）；A 版尾巴由「不是墳墓就不怕了」
             換成「留在這裡」那一段（與 M2 同文）；BA・M2 尾巴多了「至於你嘛……扣分……扯平」六拍。
             ⚠ 蕾娜敲門的 M2 約會（下面 `knock.RENNA`）-1735 起不再講「扯平」（Ray 重交稿），不重複了。 */
        acts:[
        { flag:'vn_after_tomb', stage:14, need:['tomb_exit_done','ep_belisar_done','ep_m2_route'], sides:{ RENNA:'L' }, lines:[
          ren('write','那麼，就只剩下西邊羅賽爾王國的深淵樹海了。'),
          ren('tire','漫長的旅途也快要結束了。'),
          nou('awkward','總感覺有點捨不得呢。'),
          sor('cryclose',''),
          any('silent',''),
          nou('surprise','索菈娜小姐……'),
          ren('stare','真沒想到，妳也會因為這種事哭啊。'),
          sor('cry','因為……因為……'),
          sor('crybig','妳們都會回聖王廳，就剩我一個了啊！'),
          nou('awkward','我會去看妳啦，夏爾村那麼近。'),
          ren('smile','是啊，坐火車半天就到囉。雖然還要走一段。'),
          sor('cry','我會去接妳們啦！'),
          sor('cry','你也要來喔！'),
          { speaker:'PLAYER', blank:true },
          sor('crybig','瑪麗亞的料理比我重要嗎！'),
          nou('bigsmile','他害羞啦。'),
          sor('cry','嗚——小公主也要來啊！'),
          any('talk','我……'),
          any('silent','我就留在這裡就好了……'),
          nou('surprise','安雅……'),
          sor('surprise','為什麼！'),
          any('silent','……'),
          ren('stare','……那可不行。'),
          ren('talkwork','安娜殿下身為敵國王女，基於永夜協定我們應該將她交給帝國軍。'),
          nou('furious','那怎麼可以！'),
          any('silent','……'),
          ren('talkwork','但是，安娜殿下身上仍有不明的力量。'),
          ren('talkserious','我的判斷是……'),
          nou('shock',''),
          ren('smile','請安娜殿下再陪同我們探查遺蹟。畢竟這是聖王廳的指示呢。'),
          any('shy','……'),
          sor('confuse','……暫緩的意思嗎？'),
          ren('front','沒錯。'),
          ren('front','旅途還很長，如果在這期間安娜殿下有什麼想法……'),
          ren('smile','也不是不能商量。'),
          any('shy','……'),
          ren('front','一路上受到安娜殿下的幫助，就這麼恩將仇報也有違神的教誨呢。'),
          nou('bigsmile','太好了呢！安娜殿下！'),
          any('talk','……'),
          any('talkshy','安雅……'),
          sor('amaze','什麼？'),
          any('argue','請像以前一樣……叫我安雅……'),
          any('argue','我……只想當安雅而已！'),
          nou('covermouth','安雅……'),
          ren('awkward','對不起啊，使了壞心眼呢。'),
          sor('lauaghbig','那我就像以前一樣，叫小公主啦！'),
          { speaker:'PLAYER', blank:true },
          any('amaze','……！'),
          any('nod','嗯！'),
          ren('sigh',''),
          /* ── ver -1724 Ray 的 BA・M2 稿：「扯平」搬進合流必經（-1719 他自己預告過「辦不到的話回頭把扯平
             放到過場必經」）。⚠ 蕾娜沒有 `happy` 差分，「扣分。」取最接近的 `laugh`。
             ⚠ 「主角空白，對話框有尷尬線」＝ `blank:true, awk:true`（§SCRIPT_FORMAT 8.6）。 */
          ren('upsetstare','至於你嘛……'),
          ren('laugh','扣分。', { aff:{ renna:-10 } }),   // ver -1732：M2 的代價改成這裡直接扣（取代 -1719 的 T4 封頂）；−10＝半個段位，我訂的
          { speaker:'PLAYER', blank:true, awk:true },
          nou('concern','不要看我……這次確實是你不好。'),
          ren('smile','瞞著我的事，就這樣扯平吧。'),
          ren('stare','畢竟剩下的旅程，還得靠你呢。'),
        ] },
        { flag:'vn_after_tomb', stage:14, need:['tomb_exit_done','ep_belisar_done'], sides:{ RENNA:'L' }, lines:[
          ren('write','那麼，就只剩下西邊羅賽爾王國的深淵樹海了。'),
          ren('tire','漫長的旅途也快要結束了。'),
          nou('awkward','總感覺有點捨不得呢。'),
          sor('cryclose',''),
          any('panic',''),
          nou('surprise','索菈娜小姐……'),
          ren('stare','真沒想到，妳也會因為這種事哭啊。'),
          sor('cry','因為……因為……'),
          sor('crybig','妳們都會回聖王廳，就剩我一個了啊！'),
          nou('awkward','我會去看妳啦，夏爾村那麼近。'),
          ren('smile','是啊，坐火車半天就到囉。雖然還要走一段。'),
          sor('cry','我會去接妳們啦！'),
          sor('cry','你也要來喔！'),
          { speaker:'PLAYER', blank:true },
          sor('crybig','瑪麗亞的料理比我重要嗎！'),
          nou('bigsmile','他害羞啦。'),
          any('scare',''),
          sor('cry','嗚——小公主也要來啊！'),
          any('talk','我……不知道……'),
          sor('crybig','哇啊——'),
          any('panic','我會去！會去！'),
          sor('cry','說好了喔——'),
          ren('front',''),
          ren('smile','好啦，又不是現在就要分別。我們還有下一站呢。'),
          ren('smile','先到聖索菲亞城的領事館辦入境手續吧。'),
        ] },
        { flag:'vn_after_tomb', stage:14, need:'tomb_exit_done', until:'ep_belisar_done', sides:{ RENNA:'L' }, lines:[
          ren('write','那麼……'),
          ren('smile','下一個要調查的遺蹟就是東方的貝利薩爾古城了。'),
          sor('amaze','那是什麼地方？'),
          ren('pointmap','大陸曆前四世紀的古城。中世紀時舊貝利薩爾王國曾當成國都改建。'),
          ren('pointmap','不過在那之後王國馬上就因為儲位之爭衰亡了。'),
          nou('risehand','這我知道！極東的詛咒之城！'),
          ren('talkwork','沒錯。所以那座城一直被當成不祥之地無人靠近。'),
          ren('write','但是，聖王廳卻把它編入四大遺蹟……'),
          sor('tire','總覺得不會比前兩個輕鬆啊？'),
          ren('front','沒問題的，我們不也一路過來了嗎？'),
          /* ── 以下 ver -1724 Ray 的 A 路線稿：「留在這裡」那一段（與 BA・M2 版同文，蕾娜在古墓已經
             知道她是誰）。-1707 那段「不是墳墓，就不怕了？」已由這一版取代。 */
          any('talk','我……我就留在這裡就好了……'),
          nou('surprise','安雅……'),
          sor('surprise','為什麼！'),
          any('silent','……'),
          ren('stare','……那可不行。'),
          ren('talkwork','安娜殿下身為敵國王女，基於永夜協定我們應該將她交給帝國軍。'),
          nou('furious','那怎麼可以！'),
          any('silent','……'),
          ren('talkwork','但是，安娜殿下身上仍有不明的力量。'),
          ren('talkserious','我的判斷是……'),
          nou('shock',''),
          ren('smile','請安娜殿下再陪同我們探查遺蹟。畢竟這是聖王廳的指示呢。'),
          any('shy','……'),
          sor('confuse','……暫緩的意思嗎？'),
          ren('front','沒錯。'),
          ren('front','旅途還很長，如果在這期間安娜殿下有什麼想法……'),
          ren('smile','也不是不能商量。'),
          any('shy','……'),
          ren('front','一路上受到安娜殿下的幫助，就這麼恩將仇報也有違神的教誨呢。'),
          nou('bigsmile','太好了呢！安娜殿下！'),
          any('talk','……'),
          any('talkshy','安雅……'),
          sor('amaze','什麼？'),
          any('argue','請像以前一樣……叫我安雅……'),
          any('argue','我……只想當安雅而已！'),
          nou('covermouth','安雅……'),
          ren('awkward','對不起啊，使了壞心眼呢。'),
          sor('lauaghbig','那我就像以前一樣，叫小公主啦！'),
          { speaker:'PLAYER', blank:true },
          any('amaze','……！'),
          any('nod','嗯！'),
          ren('sigh',''),
        ] } ],
        sleepFlag:'vn_night_done',
        noSleep:'……蕾娜還沒回來。',
        innDoors:[
          { need:'vn_lib_done', roster:['RENNA','NOUVELLE','ANYA','SORANA'] },
          { roster:['RENNA','NOUVELLE','ANYA','SORANA'], out:['RENNA'] },
        ],
        /* ══⚠⚠ 敲門（四扇門一張表，同東泊那一份；`inn.js` 只有一條路在走，鐵律 8）══
           門檻讀 `OUTING.dateAff`（20＝T2，唯一那個數字，鐵律 7）——
           ⚠ 稿上只在安雅那一條標了「T2以上」，但**那道門是全域的**，三個人都吃。
           ⚠⚠ `low`／`dateBusy`／`dateDone`／`nightRest` 這幾句**全是我暫代的**
             （稿上沒給）—— 沒有一句話那顆門就是「點了沒反應」。要換說一聲。 */
        innStage1:{ dateBusy:'（已經約好人了，等等再說吧。）',
                    dateDone:'今天已經聊夠多囉，明天再說吧。',
                    nightRest:'這麼晚了，早點睡吧。',
                    knock:{
          NOUVELLE:{ low:'我想在房裡整理一下行李呢。',
                     date:[ nou('surprise','啊，我要去大教堂呢。'),
                            nou('think','阿瑞尼斯神父好像還在這裡喔。'),
                            nou('bigsmileclose','一起走吧？', { flags:['vn_date_nou'] }) ] },
          /* ⚠⚠⚠ **安雅有兩套邀約**（稿上的兩個中括號）：
             · `[發生米夏事件，主角知，蕾娜不知]` ＝ **M2**（`ep_m2_route`）——
               她把哥哥的事瞞著大家，所以不想出門。
             · `[尚未發生米夏事件，或已發生，蕾娜知]` ＝ **其餘**（沒跑過東泊、或 M1）。
             ⚠ 寫成「M2 才演 A、其餘演 B」（不是兩個 `onlyIf`）—— 同上面那一條：
               A route 先跑的人兩支旗都沒有，兩個 `onlyIf` 會讓她一句話都不說。 */
          ANYA:{     low:'我想一個人待著。',
                     date:[ any('answer','我、聽說雪都有一種糖！',  { skipIf:'ep_m2_route' }),
                            any('talkshy','像雲朵一樣！',            { skipIf:'ep_m2_route' }),
                            any('answer','我想試試看！',            { skipIf:'ep_m2_route' }),
                            any('silent','我想在房間裡待著就好……', { onlyIf:'ep_m2_route' }),
                            { speaker:'PLAYER', blank:true },
                            any('shy','棉花……糖？',                { onlyIf:'ep_m2_route' }),
                            any('silent','……',                      { onlyIf:'ep_m2_route' }),
                            any('talkshy','就……一下下。',           { onlyIf:'ep_m2_route', flags:['vn_date_anya'] }),
                            any('smileshy','嗯！',                   { skipIf:'ep_m2_route', flags:['vn_date_anya'] }) ] },
          SORANA:{   low:'現在還不太熟呢，改天吧？',
                     date:[ sor('front','喔！正好我想去酒吧喝一杯！'),
                            sor('tire','這裡實在是太冷啦！不過……'),
                            sor('tease','你這個神職人員能喝嗎？'),
                            { speaker:'PLAYER', blank:true },
                            sor('readysmile','那就走吧！', { flags:['vn_date_sor'] }) ] },
          /* ══⚠⚠ **蕾娜・出墓合流之後才開**（ver -1719，Ray 交稿：「自由探索，可出航。約會路線：蕾娜
             [M1分支]…[M2分支]…」）══ `need:'vn_after_tomb'`（那一段合流演完）—— 在那之前敲她的門
             回 `needSay`（旁白，暫代）。M1／M2 判準照全專案慣例 **`ep_m2_route` 插著才是 M2**
             （其餘＝M1，含先跑古墓的人）。
             ⚠ M1 的表情是我配的（write／whisper／smile／apologize／blush）；M2 的五張是 Ray -1735 稿上給的。
             ⚠ T4 派生的插圖 **`032_rennablush` 還沒有圖**（美術要交：蕾娜臉紅的插圖，見 HANDOFF）——
               圖沒到之前那兩拍照演，只是沒有插圖。
             ⚠ 「扯平」-1724 已搬進合流必經（`vn_after_tomb` 那一段），-1735 起這裡的 M2 不再講它。 */
          RENNA:{    need:'vn_after_tomb', needSay:'（蕾娜好像還在忙。）',
                     low:'我在整理報告呢，你們去吧。',
                     date:[ /* ── M1（含先跑古墓）── */
                            ren('write',    '我在整理報告呢。',                   { skipIf:'ep_m2_route' }),
                            ren('whisper',  '……想看嗎？',                         { skipIf:'ep_m2_route' }),   // 蕾娜沒有 tease，取最接近的 whisper
                            ren('smile',    '開玩笑的啦。',                       { skipIf:'ep_m2_route' }),
                            ren('apologize','寫了那些東西進去……對不起啊。',       { skipIf:'ep_m2_route' }),
                            /* T4 以上派生（M1 專屬）：主角空白 → 臉紅插圖 → 兩句 → 收圖 */
                            { speaker:'PLAYER', blank:true,                        skipIf:'ep_m2_route', tierMin:4, tierWho:'RENNA' },
                            ren('blush',    '你明明知道我不能說。',                { skipIf:'ep_m2_route', tierMin:4, tierWho:'RENNA', cg:'032_rennablush', cgNoTime:true }),
                            ren('blush',    '但是……我只是希望你……你們大家都能平安。', { skipIf:'ep_m2_route', tierMin:4, tierWho:'RENNA' }),
                            { speaker:'NARRATION', text:'', cg:null, auto:200,      skipIf:'ep_m2_route', tierMin:4, tierWho:'RENNA' },
                            /* ── M2（ver -1735 Ray 重交稿，表情是他給的）── 「扯平」那一句拿掉了（-1724 已搬進合流必經，
                               這裡不再重複），換成「評價不改、但可以考慮原諒你、好好努力吧」。 */
                            ren('lookawaytalk','我想休息一下。',                   { onlyIf:'ep_m2_route' }),
                            { speaker:'PLAYER', blank:true,                        onlyIf:'ep_m2_route' },
                            ren('coldstare','……',                                  { onlyIf:'ep_m2_route' }),
                            ren('upset',    '評價我是不會改的喔。',                { onlyIf:'ep_m2_route' }),
                            ren('upsetstare','但是可以考慮原諒你。',               { onlyIf:'ep_m2_route' }),
                            ren('smile',    '好好努力吧。',                        { onlyIf:'ep_m2_route', flags:['vn_date_renna'] }),
                            /* M1 的收尾旗（最後一拍演完才記；T4 那幾拍演不演都會經過這裡） */
                            { speaker:'NARRATION', text:'', auto:1, skipIf:'ep_m2_route', flags:['vn_date_renna'] } ] },
                    } } },
    },
  },

  /* ══════════════════════════════════════════════════════════════════════
     東方泊地（ver -1255；Ray：「做東泊城市，在中央區加一個大學分支」）
     ──────────────────────────────────────────────────────────────────────
     權威規格：`resources/map/_eastport_spec.md`（逐格美術簡報與畫風）。
     19 世紀地中海港都：曬白的石灰牆、赤陶筒瓦、窄巷、碼頭倉庫；亮、暖、光很硬
     —— ⚠ 與拉芬斯達爾（冷、低彩、暗）**要看得出是兩個地方**。

     **13 格・12 邊・環 0**＝ `capital` 那一套（12 格）**＋ 大學一格**。

     ⚠⚠⚠ **`midtown` 因此是四向，不是三向**（Ray 指定「在中央區加一個大學分支」）。
       這一條是**給美術的硬約束**，不是程式的方便：憲法 §6.5.4「地圖的形狀是圖
       決定的」—— 中心區那張圖必須畫得出**四條真的走得進去的路**（左＝海關署、
       右＝主教座堂、上＝大學、下＝回廣場）。規格 §三 那一列已經跟著改了。
       ⚠ 幸好這一批背景還沒開畫；反過來（圖畫完才排路線）就一定接不通。

     ⚠ 兩格與拉芬斯達爾不同，理由在規格 §一：
       · `dock` 留著是**倉庫碼頭**（這是海港，俯視插畫上碼頭邊就是一排倉庫）
       · `cityhall` 的**招牌**改成「海關署」（地中海港都的行政重心是關稅）——
         ⚠ **id 不動**：那一格仍然是「官方的辦公建築」，換的是招牌不是性質。
         （拉芬斯達爾那邊 `cityhall`→`lookout` 是因為**那一格變成了另一種東西**。）

     ⚠⚠⚠ **背景圖一張都還沒進來**（實測：全機 `East_*` ＝ 0 個檔案；
       已交的是**大地圖的俯視插畫** `flight/city/eastport_plan.webp`，那是另一件事）。
       所以 `flight/index.html` 的 `SETTLEMENTS` 那一列**還沒補 `town:'eastport'`**
       —— 規格 §六 記著理由：`bgFor` 在候選鏈全部載不到時是「照樣放行」，畫面會
       **停在前一格的背景**，於是同一格從不同方向走進來會長得不一樣。13 格全缺
       就是整座城都這樣，那比「還不能降落」糟得多（拉芬斯達爾的大教堂實測過）。
       ⇒ **圖到齊只要補那一行 `town:'eastport'`，這裡一個字都不必改。**

     ⚠ 這一輪**不做店舖與旅店大廳**（同聖索菲亞／拉芬斯達爾）：只寫 `inn:true`
       而沒有人應門的話，玩家會敲到一排空門（§6.5.5）。
     ⚠ 小地圖未做 ⇒ **不寫 `map:`**，槍棺那顆地圖鈕會回「這一帶還沒有留下地圖。」
     ══════════════════════════════════════════════════════════════════════ */
  eastport: {
    name: '東方泊地',
    storyStages:[9,null],   // ver -1739 章節窗：窗外這座城的劇情一律不觸發（modules/town.js 的 storyWindow）
    entry: 'square',
    /* ══⚠⚠ 「之前去過這座港沒有」（ver -1342）══ 飛行頁那一段（貝利薩爾降不下去 →
       蕾娜指路）要依它換一句台詞。誰插＝踏進這張圖、誰拔＝沒有人（同 `belisar_seen`
       ／`fallen_seen`／`tomb_seen` 那一族，鐵律 9）。
       ⚠ `flight/index.html` 的 `BELISAR_NOLAND_MAP*` 讀同一支旗，兩邊註解互指。 */
    visitFlag: 'eastport_seen',
    /* ══⚠⚠ 20:00 強制回旅店（ver -1342，Ray：「自由活動。20：00觸發『該回去看看了。』
       強制回旅店。」）══ 走城上的 `gates`（§6.5.4.1 的 `clockGate`，與帝都 stage 0
       的結尾、北方泊地那兩道同一支，鐵律 8）。
       ⚠⚠ `hourOfDay` 寫成**時段** `[20,24]` 不是 `20` —— 「今天過了 20 點」在**隔天**
         凌晨照樣成立（ver -664 的教訓：寫成單一時刻會在前一晚就演掉）。迄不含。
       ⚠ `need:'ep_arrive'` ＝抵達那一段演完才開始算；`flag` 立了就不再觸發。
       ⚠ `enterAgain` ＝玩家可能**已經站在旅店裡**（18 點就回來了、在大廳坐到 20 點），
         那時 `goto===nodeId`，不重新 `enter()` 一次的話那一格的 `acts` 沒有人叫得動。
       ⚠ 「該回去看看了。」是**旁白**（`NARRATION`：沒有立繪、名字欄空著）——
         同北方泊地那一句，不是某個人在講話。 */
    /* ══⚠⚠ 18:00 之後人不在旅店 → 她自己先回去（ver -1346，Ray 交稿）══
       判定與播放走 `modules/town.js` 的 `dateCurfewAct`（合成一個 act 交給既有的
       收尾，鐵律 8）。
       ⚠⚠ **索菈娜不在這張表裡** —— Ray：「索菈娜不會自主回去」。那是**資料**
         說的，程式不為她寫特例。 */
    dateCurfew:{ hour:18, notNode:'inn', by:{
      NOUVELLE:{ flag:'ep_nou_home', lines:[
        nou('shock2','哇，這麼晚了。'),
        nou('runserious','蕾娜小姐回來的時候沒人可不行，我先回去囉。') ] },
      ANYA:{     flag:'ep_anya_home', lines:[
        any('silent','……我有點累了。'),
        any('talk','先回旅店。') ] },
    } },
    /* ⚠ `nudge:true`（ver -1360，Ray：「時間到的時候如果人已經在旅店，就不用跑
       『該回去看看了』」）：這一句只是**催你回去** —— 人已經在那裡就不必講。
       旗照記、時鐘照推（`clockGate` 在它之前就做完了）。
       ⚠ 翌日那一道**不能**寫它：那一段的台詞就是那一幕，人在旅店照樣要演。 */
    /* ⚠⚠ ver -1726（Ray：「『該回去看看了』應該只在初入東泊自由活動時出現，10-B 以後永不觸發」）：
       `skipIf:'ep_day2'` ＝翌日那一道演過就退休（同 `sv_s8_hungry` 那條的作法）—— 第二天從古城回來、
       那一夜之後、BA・M2 的隔日，全部不再催。第一天沒催到（人一直在旅店）的旗照 `nudge` 記。 */
    gates:[ { flag:'ep_evening', need:'ep_arrive', hourOfDay:[20,24], skipIf:'ep_day2',
              goto:'inn', enterAgain:true, nudge:true,
              lines:[ { speaker:'NARRATION', text:'該回去看看了。' } ] },
      /* ══⚠⚠⚠ 翌日・出發前（ver -1352，Ray 交稿）══════════════════════════════
         睡醒（旅店把時鐘推到 07:00）之後那一次抵達就演。
         ⚠⚠ `hourOfDay` 寫成**時段** `[6,12]` 不是 `6` —— 單一時刻在當晚就會成立
           （ver -664 的教訓：那一幕會在前一晚演掉）。迄不含。
         ⚠ `need:'ep_renna_night'` ＝晚上碰過蕾娜（那一段才開睡覺鈕），所以這一段
           必然排在它之後。
         ⚠ `enterAgain` ＝玩家醒來時**人就在旅店**（`goto===nodeId`），不重新
           `enter()` 一次的話這一段沒有人叫得動。
         ⚠⚠ **四人同台要分兩邊**（§6.5）：蕾娜本位左、諾薇兒本位左 ⇒ 兩個人擠左邊。
           照 §6.5 那張表把蕾娜留在左、諾薇兒也在左…… 不行 —— 所以這裡只覆寫
           `RENNA:'L'`，其餘吃各自的本位（索菈娜右、安雅右、諾薇兒左），
           剛好兩邊各兩人（同 `tomb.gate` 那一段的安排）。
         ⚠⚠⚠ **四個分歧互斥是資料自己保證的**：約會與「巧遇蕾娜」不可能同時成立
           （巧遇那一段的條件就是 `noDate`），而一天只約得了一個人。
           所以四拍各掛 `onlyIf` 就夠，不必再寫互斥判斷（鐵律 7）。
           ⚠ 四個都不成立也可以（既沒約會也沒去大學）—— 那就直接跳到合流，
             那是對的：沒有那一段互動就沒有那一句玩笑。
         ⚠⚠ **安雅躲在主角身後** `019_anyahide`（ver -1379 交件；⚠ 美術 ver -1395
           把它由 `018-anyahide` **改號**成 019（018 讓給蕾娜的妄想那兩張），Ray：
           「在索拉娜說
           姐姐可以背你那一拍**後**」）：掛成「姐姐可以背妳喔？」**後面獨立的一拍**，
           而且**不帶 `onlyIf`** —— 它是對那句玩笑的反應，四條分支之前就發生了。
           ⚠ 掛在下一拍上不行：下一拍是分支的第一句（`onlyIf:'ep_date_anya'`），
             那樣只有約過安雅的人看得到。
         ⚠⚠⚠ **蕾娜的妄想是兩張、走淡入** `018_rennafantasy` → `018-1_rennafantasy`
           （Ray：「先放 18 再淡入到 18-1，然後再接『再怎麼樣也不行吧』」）：
           · 兩拍都帶 `onlyIf:'ep_renna_met'` ＝**只有分支 4** 看得到。
           · 第二拍寫 **`cgSoft:true`** ＝同一張插圖上的變化**疊上去淡入、不走黑幕**
             （§6.5 的 ver -628：黑幕是「換一個地方」的語氣，中間插一片黑會把那個
             變化切斷）。⚠ `cgSoft` 那一拍**不重置平移**，兩張會停在同一個取景。
           · 台詞那一句**不寫 `cg`** —— 插圖是持續狀態，18-1 一直蓋到她講完。
         ⚠⚠ **合流那一拍要 `cg:null`**：上面兩條路都會留著插圖（安雅那張是無條件的），
           不收的話「玩笑先放一邊」是講在插圖上，而且會一路蓋到出發。
         ⚠ 「Q版四人坐槍棺」那一張**還沒有**，先不寫。 */
      /* ⚠ `storyExplore:true` ＝**關閉自由活動**（Ray：「第二天醒來就要關掉約會」）——
         從這一刻起敲門約不出來，女角也不再排外出行程。
         ⚠ 再開在貝利薩爾那一段的收尾（`ep_belisar_done`，還沒寫）—— 見城上的說明。 */
      { flag:'ep_day2', need:'ep_renna_night', hourOfDay:[6,12], storyExplore:true,
        goto:'inn', enterAgain:true, sides:{ RENNA:'L' }, lines:[
        ren('write','往南大約半天路程，穿過輝煌平原的古道，繞過溪谷就能到了。'),
        nou('surprise','感覺好遠喔。'),
        ren('front','畢竟是舊道，應該還是比上次的山路好走吧。'),
        ren('tire','『永夜』之後沒有馬車願意載我們往那個方向去……馬匹也不好穿過溪谷呢。'),
        sor('think','有水的話……沒地方停船嗎？'),
        ren('think','地形不好，沒地方下錨。'),
        ren('tire','只能辛苦點囉。'),
        sor('laugh','我是無所謂啦，但是小公主可以嗎？'),
        any('answer','我、我可以！'),
        sor('smirk','走累了撒個嬌，姐姐可以背妳喔？'),
        /* 安雅躲到主角身後（無條件：那是對玩笑的反應，不分你前一天約了誰）。
           ⚠ `cgPan:'up'` ＝**由下而上**平移（ver -1384，Ray 指定；與那兩張約會插圖
             的 `'down'` 相反）。 */
        { speaker:'ANYA', text:'', cg:'019_anyahide', cgNoTime:true, cgPan:'up' },
        /* ⚠ ver -1401（Ray）：插圖上接一句，然後**回到原背景**再接諾薇兒那一句。
           ⚠ 這兩拍**不帶 `onlyIf`** —— 同上，那是對玩笑的反應，四條分支之前就發生。
           ⚠ `cg:null` ＝收圖（走黑幕，「這張插圖結束了」的語氣，§6.5 的 -628）；
             分支 4 之後會自己再放 018，兩者不衝突。 */
        ren(null,'唉呀。'),
        Object.assign(nou('surprise','感情真好呢。'), { cg:null }),
        /* ── 分支 1：前一天約了安雅 ── */
        Object.assign(sor('surprise','啊！奸詐！'), { onlyIf:'ep_date_anya' }),
        Object.assign(any('makeface',''),           { onlyIf:'ep_date_anya' }),
        /* ── 分支 2：前一天約了索菈娜 ── */
        Object.assign(sor('confuse','那我累了誰來背我？'),     { onlyIf:'ep_date_sor' }),
        Object.assign(ren('upsetstare','妳那麼高大誰背得了妳？'), { onlyIf:'ep_date_sor' }),
        /* ── 分支 3：前一天約了諾薇兒 ── */
        Object.assign(nou('awkward','可是不行喔，他還得背槍棺呢。'), { onlyIf:'ep_date_nou' }),
        /* ── 分支 4：前一天在大學巧遇蕾娜 ── */
        /* ⚠⚠ ver -1401（Ray）：**先一拍「……」**再跑插圖，最後那一句**無立繪**。
           ⚠ 妄想仍是兩張：先放 18、再**淡入**到 18-1（`cgSoft`）—— 18-1 是 18 的差分，
             -1384 那條「先放 18 再淡入到 18-1」沒有被這一版推翻。
           ⚠⚠ **無立繪＝把台上清空**（`hide`）：插圖裡已經有她了，台上再站一個
             就是同一個人出現兩次（同 `020_rennadrop` 那一拍的作法）。
             連帶：`sighbreath` 那張差分本來就不存在（lint 一直在唸），現在不必了。 */
        /* ⚠ 用既有的那一張，不要留一個查不到、會靜靜回退基本立繪的名字（lint 會唸）。 */
        Object.assign(ren('think','……'), { onlyIf:'ep_renna_met' }),
        { speaker:'RENNA', text:'', cg:'018_rennafantasy',   cgNoTime:true,
          onlyIf:'ep_renna_met' },
        { speaker:'RENNA', text:'', cg:'018-1_rennafantasy', cgNoTime:true, cgSoft:true,
          onlyIf:'ep_renna_met' },
        Object.assign(ren(null,'再怎麼樣也不行吧……'),
          { onlyIf:'ep_renna_met', hide:['SORANA','RENNA','NOUVELLE','ANYA'] }),
        /* ── 合流 ── ⚠ `cg:null` ＝收圖回背景（上面兩條路都會留著插圖）。 */
        Object.assign(ren('front','玩笑先放一邊，趁早出發吧。'), { cg:null }),
        ren('think','聽說古城裡沒有禍魘，入夜前能到的話會輕鬆很多。'),
        /* ⚠ ver -1401（Ray）：最後補一句指路。**地理對得上** ——
           南門驛站是節點 `dock`（-1383 由「倉庫碼頭」改名），它的 `up` 就是
           `@plainsroad`（平原古道＝「舊道」），而古道的入口 `entry.down`
           也正是 `@eastport:dock`（兩端相反）。 */
        ren(null,'從南門驛站出發，走舊道過去吧。'),
      ] },
    ],
    /* ══⚠⚠⚠ **自由活動是會開會關的**（ver -1360，Ray：「自由活動期間可以約會，
       而第二天就關閉自由活動，完成任務才開」「以東泊來說，第二天醒來就要關掉約會」）══
       ⚠⚠⚠ **這一條推翻 ver -1342 的寫法**（留著當紀錄）：那一版是
         「沒有 `storyExplore` ＝這座城一直是自由探索」，還特別寫了
         「**不要**補一支 `free_explore_eastport`」—— 那在當時是對的（沒有人要關它），
         但現在**要關**，而「一直開著」表達不了「開→關→再開」。
       ⇒ 改成既有的那一套（§6.5.4 的 -666，鐵律 7：不要為同一個狀態另立開關）：
         · 城上 `storyExplore:true` ＝**預設劇情探索**（那是資料，不是狀態）
         · 旗 `free_explore_eastport` ＝**已開放**（插了才算）
         · 誰插：抵達那一段 act 的 `endStoryExplore:true`（第一天的自由活動）
         · 誰拔：翌日那道閘門的 `storyExplore:true`（第二天醒來就關）
         · 誰再插：**貝利薩爾那一段的收尾**（`ep_belisar_done`）—— ⚠⚠ 那一段還沒寫，
           所以**現在是關了就不會再開**。寫那一段時要記得在它上面補 `endStoryExplore:true`
           （鐵律 9：每一支旗都要答得出誰插誰拔）。
       ⚠ 約會跟著這支旗走（`modules/inn.js` 的 `dateOpen`）—— 任務期間敲門會被擋回。 */
    storyExplore: true,
    /* BGM（ver -1251 就先接好了，Ray：「Peritune_Portside_Cafe_loop / 東泊放這首」）。
       那一版的註解寫著「等 TOWNS.eastport 建起來只要加這一行」—— 就是這一行。 */
    bgm: 'portside',
    /* ══⚠⚠⚠ **那一夜之後的三段換曲**（ver -1520，Ray 交辦）══════════════════
       > 「在米夏注視那一拍 bgm 換成 Peritune_Glass_Cradle_loop(Anya & Misha)」
       > 「休息兩小時後，音樂換成 Peritune_Echoed_Art」
       > 「第二天開始用 bgm_result」

       ⚠⚠⚠ **為什麼要寫在這裡，而不是只寫在那幾拍上**（ver -1420 的同一課）：
         **每走一格 `enter()` 都會 `ensureBgm(townBgm())`** —— 只寫在腳本那一拍上，
         下一步就被打回這座城的 `portside`。那正是「追擊戰期間不會換音樂」
         那一次的病灶。**「這一段期間放哪一首」是狀態，要寫成狀態。**
       ⚠⚠ 腳本那幾拍的 `bgm:` **照舊要寫**，兩者分工不同（不是抄兩份）：
         · 拍上的 `bgm:` ＝**換曲的那一刻**（那一段戲演到那一句才換）
         · 這張表　　　　＝**那一段期間**（走一格、進旅店、離開再回來都還是它）
         旗是**演完**才插的，所以中間那一段只有拍上那一支撐得住。
       ⚠⚠ **由上往下取第一個成立的**（同 `acts`／`innDoors`）：晚的排前面 ——
         `ep_night_mi_done` 成立時底下兩條也都成立，排錯就永遠取不到它。
       ⚠ `need`／`until` 都是旗：插了 `need`、而且 `until` 還沒插 ⇒ 用這一首。
       ⚠⚠⚠ **終點 ver -1527 由 Ray 定了**（「result bgm 在東泊**只有審訊時**播放，
         劇情結束要回到城鎮預設 bgm」）⇒ `until:'ep_interrogate'`。
         · 在此之前它**沒有終點** —— 於是第二天整座城、之後的每一次回東泊，
           放的都是結算曲（Ray 回報的就是這個）。
         · 旗是**演完**才插的，所以 `until` 指自己這一段的旗**剛好**把範圍圈成
           「審訊開演 → 審訊演完」：演的時候旗還沒插（這一條成立＝result），
           演完插了（這一條失效＝退回 `portside`）。
         ⚠ 換曲落在**演完之後的第一次 `enter()`**（走出旅店那一格）——
           這一支就是每進一格問一次的（見上面那段說明），不是演完當場換。 */
    bgmWhen: [
      /* 第二天的審訊（M1／M2 的收尾都插 `ep_night_mi_done`）：結算曲。
         ⚠ `until` ＝審訊演完（ver -1527，Ray 定的終點）。 */
      { need:'ep_night_mi_done', until:'ep_interrogate',     bgm:'result' },
      /* 守夜：獨自坐坐兩小時之後（安雅溜出房間那一段）。 */
      { need:'ep_night_anya_out', until:'ep_night_mi_done',  bgm:'echoedart' },
      /* 旅店長談的米夏注視那一拍之後，到坐滿兩小時為止。 */
      { need:'ep_hairpin_talk',   until:'ep_night_anya_out', not:'tomb_misha_met', bgm:'glasscradle' },   // AB 沒有那一夜，這一列不算（ver -1717）
    ],
    /* 大城市不上迷霧（ver -913）—— ⚠ **要明寫**：沒寫就是有霧。 */
    mist: 0,
    /* ══ 餐飲街一格三張圖（§6.5.4.2）══
       節點自己的 `bg` ＝ 酒吧（`DINE.fallback` 就是 `bar`），另外兩家寫在這裡。
       ⚠⚠ **沒有甜品店（`dessert`）**：安雅那一支在這座城查不到那個鍵 → 不換、
         退回節點原本那一張（＝酒吧）。那是既有行為不是壞掉；要給她一家店就再補一張圖。
       ⚠ 背景檔名寫**完整基底名**不是後綴（ver -578 的教訓：拼出來的名字一定走鐘）。 */
    /* ⚠⚠ **這座城沒有 `dining`**（ver -1318）：分店機制 -1263 就取消了，
       四家店改成走得進去的節點（見下面 `tavern` 那一組）。留著 `dining` 的話
       `dineKey()` 還是會依同行女伴換 `tavern` 的背景 —— 與「走進去的是哪一家」
       打架，而且玩家會看到自己明明站在酒吧、背景卻變成咖啡廳。 */
    /* ⚠⚠ **每一格都要 `noTime:true`**：這一批 0 張時段差分，不寫的話候選鏈會
       先去試 `_dawn/_day/_dusk/_night` 四個名字，**每一格白吃四個 404**。
       差分交件之後整批拿掉（同聖索菲亞／拉芬斯達爾）。
       ⚠⚠ **每一格也都寫 `bgPending:true`**（＝骨架先行、美術產圖中，ver -757 夏爾村
         與 -1134 伊甸古墓用的同一支旗）：`script_lint.py` 於是把「背景不存在」
         從**錯誤**降成**提醒**，而且**交件之後會自己反過來叫你拔掉它**
         （「背景 X 已交件，bgPending 可以拔了」）。
       ⚠ 這與拉芬斯達爾大教堂那種 `bgPending:'Varn_Church'`（字串形）是兩回事：
         那是「`bg` 先借別張、真正要的是這一張」；這裡 `bg` 寫的就是真正要的檔名，
         只是還沒到 —— 所以**圖一進來，這裡只要整批拔掉 `bgPending` 就好**。
       ══⚠⚠ **ver -1293：15 張全部交件，`bgPending` 已整批拔掉**（室外 8×4＝32
         ＋室內 7 單張）══
         · **室外八格**（廣場／中心區／大教堂／海關／大學／舊城區／船塢／上城區）
           ＝四差分都在 ⇒ **不寫 `noTime`**。
       ══⚠⚠⚠ **ver -1317：室內五格與餐飲街三張也交齊四時段了，`noTime` 整批拔掉** ══
         美術 -1263~-1268 交了 32 張（`East_*_{dawn,day,dusk,night}`），
         `HANDOFF.md`「程式端要接的三件」第 1 件就是這個。
         `East_Firearm`／`East_Guild`／`East_Bistro`／`East_Grocerie`／`East_Hotel`
         ＋ `dining.scenes` 的 `East_Cafe`／`East_Restaurant`／`East_Bistro`
         —— 八個基底名的 Dawn/Day/Dusk/night **逐一確認過檔案在**才拔。
         ⚠⚠ 留著 `noTime` 的代價不是白吃 404，是**整天都拿那張無尾綴的舊圖**：
           那八張無尾綴版還在庫裡（交件時刻意不刪，見 HANDOFF 第 3 件），
           所以症狀是「時段差分交了卻看不到」，而且**沒有任何錯誤訊息**。
         ⚠ 那批無尾綴舊檔要等這一版上線、確認四時段都吃得到之後才走 `recycle.sh`。 */
    /* ══ 槍棺小地圖（ver -1492 接上；美術 ver -1490 交件）══════════════════════
       ⚠⚠⚠ **`spots` 是 `tools/map_compose.py` 算出來的，不是量出來的**
         —— 它與地圖上的墨點來自同一份 `POS`（`tools/map_layout.py`），
         而 `POS` 又是照 `script/town.js` 的 `exits` 驗過方向的（鐵律 7）。
         所以**不要手調這幾個數字**：要動位置就去動 `POS` 再重跑那一支，
         兩邊一起變。手調的下場是「墨點在這裡、光點在那裡」，而且沒有錯誤訊息。
       ⚠ 原始檔在 `resources/map/_spots_eastport.json`（交件時一起產的）——
         這裡是照抄，重跑之後要再抄一次。 */
    map: {
      img: 'resources/map/map_eastport.webp',
      spots: {
        square:[0.4532, 0.6679], midtown:[0.4532, 0.3421], church:[0.6005, 0.3421],
        cityhall:[0.3059, 0.3421], university:[0.4532, 0.125],
        oldtown:[0.2323, 0.6679], gunstore:[0.085, 0.6679], dock:[0.2323, 0.4507],
        guild:[0.2323, 0.885], uptown:[0.6741, 0.6679], tavern:[0.8214, 0.6679],
        restaurant:[0.8214, 0.4507], cafe:[0.895, 0.6679], dessert:[0.8214, 0.885],
        grocery:[0.6741, 0.885], inn:[0.6741, 0.4507],
      },
    },
    nodes: {
      /* ══ 港口廣場 ══ 入口；上＝中心區、左＝舊城區、右＝上城區（照帝都）。
         ⚠ 入口那一格**不可以有戰鬥**（§6.5.2：它是遭遇戰的復活點）。
         ⚠ 出航掛在**下方**（§6.5.4）—— 所以碼頭是不是走得進去，與出航無關。 */
      square:     { bg:'east_square',     name:'東方泊地　港口廣場',
        exits:{ up:'midtown', left:'oldtown', right:'uptown' },
        /* ⚠⚠ **不掛 `flag`**（ver -1341，同石製遺蹟 -1154 的理由）：這座城在大地圖上
           是**獨立的一點**，沒有任何跨圖陸路出口 —— 人能站在這裡，就表示他是飛來的。
           再要求 `got_ship` 在正常流程裡是多餘的，在其他路徑（試飛、跳關、讀舊檔）
           上就是**走得進來、出不去**（Ray 實測：stage 7／`got_ship` 沒插，進了東泊
           出不了港）。
           ⚠ 有陸路可以走到的地方（帝都／夏爾村那一族）照舊要旗：那裡「還沒有船」
             是真的成立。 */
        /* ══⚠⚠ 翌日出發前**不可離港**（ver -1352，Ray：「城內自由行動，限制出航，
           若點出航跳出蕾娜」）══ `hold` ＝「這一段劇情裡不准走」的暫時狀態，
           與 `flag`（船還沒到手，一去不回的前置）是**兩件事**，不要合併。
           ⚠ `need` ＝翌日那一段演完才開始擋（在那之前隨便走）；
             `until:'ep_belisar_done'` ＝貝利薩爾那一段收尾才解除。
           ⚠⚠ **鐵律 9：`ep_belisar_done` 現在還沒有人插**（批次 3b 那一段的收尾
             才會插它）—— 所以這一版翌日之後是真的走不掉。名字先留好。 */
        /* ⚠⚠ ver -1806（Ray：「東泊在初入進入蕾娜去大學劇情後，就要有出航鎖，到找髮飾段落解封」）：
           擋的範圍改成 `ep_arrive` → `ep_hairpin_hunt`（追髮飾那一夜的任務探索＝「可以出航」）。
           兩列＝同一道鎖的兩段台詞：貝利薩爾回來之前／之後（之後再叫他「先去貝利薩爾」就錯了）。 */
        sail:{ hold:[
          { need:'ep_belisar_done', until:'ep_hairpin_hunt', sides:{ RENNA:'L' },
            lines:[ ren('meltdown','休整一下，明天就出發吧。') ] },
          /* ver -2258（Ray：「東泊初訪的出航鎖不該跳蕾娜」—— 她這時去大學了，不在身邊）：改旁白。 */
          { need:'ep_arrive', until:'ep_hairpin_hunt',
            lines:[ { speaker:'NARRATION', text:'不能丟下伙伴。' } ] },   // 台詞 ver -2260（Ray）
        ] },
        /* ══⚠⚠⚠ 抵達東方泊地（ver -1342，Ray 交稿）══════════════════════════
           飛行頁那一段（貝利薩爾沒有降落點 → 蕾娜指這裡）演完才有這一段 ——
           `need` 就是那一支旗（`flight/index.html` 的 `BELISAR_NOLAND_FLAG`，
           兩邊註解互指）。玩家自己先晃進來的話這一段不演，帶著旗再來才演。
           ⚠⚠ **`clockToNext:11`** ＝ Ray 的「入口：固定時間為最近的 AM 11:00」。
             走**下一個** 11:00（`clock.advanceToNextHour`，與城鎮閘門的 `clockTo`
             同一支，鐵律 8）不是「推到今天的 11:00」—— 後者在下午抵達時會倒轉，
             而時鐘只能往前（§6.5.4.1）。
             ⚠ 掛在**第一拍**：HUD 上那一行時刻要印**跳完之後**的時間。
           ⚠ 蕾娜講完就去大學了。她「不在旅店」是**行程**不是旗（§6.5.4.2 的
             `OUTING`）—— 16~18 點在大學巧遇那一段是下一批的事。 */
        /* ⚠ `endStoryExplore:true` ＝演完開放自由活動（＝可以約會）；
           第一天的四條約會線全部靠它（見城上那一段的說明）。 */
        /* ══ 貝利薩爾回來之後（ver -1387，Ray 交稿）══ 強制移轉落在這一格
           （`ep_bel_court` 的 `goto:'@eastport:square'`），那一次抵達就演這兩句。
           ⚠ 它是**T2／T3 兩條路的共同起點** —— 分歧在旅店那一格（見 `inn.acts`）。 */
        acts:[ { flag:'ep_bel_back', need:'ep_belisar_done', sides:{ RENNA:'L' }, lines:[
          ren('lookawaytalk','那麼下一站，就是北方的伊甸古墓了。', { skipIf:'tomb_done' }),   // AB 古墓已經打完（ver -1717）
          ren('meltdown','休整一下，明天就出發吧。'),
        ] },
        { flag:'ep_arrive', need:'belisar_noland_talk', endStoryExplore:true,
                 sides:{ RENNA:'L' }, lines:[
          Object.assign(ren('front','我先去大學研究一下貝利薩爾遺蹟的檔案。'),
                        { clockToNext:11 }),
          ren('ask','可能會花點時間，忙完就回旅店，你們先隨意逛逛吧。'),
        ] } ] },

      /* ── 一、中心區（**四向**樞紐）── 左＝海關署、右＝主教座堂、上＝大學、下＝廣場 */
      midtown:    { bg:'east_midtown',    name:'東方泊地　中心區',
        exits:{ left:'cityhall', right:'church', up:'university', down:'square' } },
      church:     { bg:'east_church',     name:'東方泊地　主教座堂',
        exits:{ back:'midtown' } },
      /* ⚠ id 是 `cityhall`（官方的辦公建築），招牌是「海關署」—— 見檔頭。 */
      cityhall:   { bg:'east_customs',    name:'東方泊地　海關署',
        exits:{ back:'midtown' } },
      /* ⚠⚠ 大學（ver -1255，Ray 指定）。**末端**：一格，與主教座堂／海關署同級。
         要擴成校門→講堂→圖書館那種一串的話再說 —— 那會讓中心區這一支變成一條
         走廊，`up` 的語意（走進畫面裡）照舊成立，只是多幾格。 */
      /* ══⚠⚠⚠ 16~18 點在大學巧遇蕾娜（ver -1344，Ray 交稿）══════════════════
         「**沒有在約會狀態**的話，可以在 16:00～18:00 前往大學遇見蕾娜。」
         ⚠ `noDate:true` ＝沒有人跟著你（`actDue` 的新條件，鐵律 8）。
         ⚠ `hourOfDay:[16,18]` ＝時段，迄不含（同 gates 的語意）。
         ⚠ `need:'ep_arrive'` ＝她真的去了大學之後才有這一段。
         ⚠⚠ 旗 `ep_renna_met` 同時是**兩件事的答案**：這一段演過了、
           而且「晚上在旅店那一段還要不要演」要讀它（稿：「若沒有觸發巧遇蕾娜，
           …回到旅店時就會碰到蕾娜」）—— 下一批接。
         ⚠ 插圖「黃昏與蕾娜的側臉」**還沒有**（Ray：插圖先空著）：那一拍先不寫 `cg`，
           圖到了補一行就好。 */
      university: { bg:'east_university', name:'東方泊地　大學',
        exits:{ back:'midtown' },
        /* ⚠⚠ **演完直接推回旅店**（ver -1360，Ray：「巧遇蕾娜以後直接推移動回旅店，
           從『有找到一些資料了』開始跑」）：`goto` ＝ act 收尾的強制轉場
           （與閘門的 `goto` 同一支 `forceGo`，鐵律 8）。
           ⚠ 落地之後接的是旅店那一格的第二段 `ep_renna_night`（`need:'ep_renna_met'`）
             —— 它就是**從那一句開始**的（ver -1396 拿掉了前面那句招呼語，
             理由寫在那一段上）。 */
        /* ⚠⚠ `clockToday:18` ＝這一段演完，時間就是**當天 18:00**（ver -1394，Ray：
             「巧遇蕾娜後回到旅店的時間是 18:00」）。它也是旅店那兩顆行動鈕的那一條線
             （`eveningHour` 預設 18）—— 不推的話 16~18 點巧遇完回到旅店，
             睡覺鈕會被「天還沒黑」擋住。
           ⚠⚠ `dateSpent:true` ＝**今天的約會額度用掉了**（Ray：「巧遇蕾娜後不能再約
             其他女孩出去／但是女角的頭像還是會在／改成敲房門」）——
             頭像照舊都在，敲下去由「今天約過了」那一句擋回來（見 modules/town.js
             的 `dateSpentToday`：它與「今天約了誰」是兩份狀態）。 */
        /* ⚠ ver -1401：時段由 `[16,18]` 改成 **`[17,19]`**（Ray 指定）——
             那正好是 `clock.band()` 的**黃昏**（Dusk：17:00~18:59），
             所以那一幕的背景與她的立繪色調都會是黃昏的（§6.5 的 `matchPortraits`）。
           ⚠ `clockToday:18` 照舊**只往前**：18:30 巧遇就停在 18:30，不會倒轉。 */
        acts:[ { flag:'ep_renna_met', need:'ep_arrive', noDate:true, hourOfDay:[17,19],
                 clockToday:18, dateSpent:true,
                 goto:'inn', sides:{ RENNA:'L' }, lines:[
          ren('curious','唉呀，真巧呢。'),
          ren('smile','怎麼一個人晃到這裡？'),
          { speaker:'PLAYER', blank:true },
          ren('stare','少來——你就是閒得慌吧？'),
          ren('bow','不過，還是謝謝啦。'),
          /* 好感 +3（ver -1771，Ray：「蕾娜有時不能約，但東泊去大學接她…可以 +3」；原 +1）。 */
          /* ⚠⚠ 微笑的插圖 `017_rennasmile`（ver -1379 交件）掛在**這一句**：
             整段的情緒落點就在這裡（也正是給好感的那一拍）。 */
          Object.assign(ren(null,'雖然是苦差事，但是很開心呢。'),
                        { aff:{ renna:5 }, cg:'017_rennasmile', cgNoTime:true }),   // ver -2177：+3→+5（Ray）
        ] } ] },

      /* ── 二、舊城區（四向樞紐） ── 左＝武器店、右＝廣場、上＝倉庫碼頭、下＝公會 */
      oldtown:    { bg:'east_oldtown',    name:'東方泊地　舊城區',
        exits:{ left:'gunstore', right:'square', up:'dock', down:'guild' } },
      /* ══ 武器店（ver -1340，Ray 交件指派店主 `NPC_Gunsmith_SI_v1`）══
         功能同帝都／北泊（買／賣／改裝），店主與貨單是這座城自己的
         （`config.shop` 的 `ep_gunstore`）。
         ⚠ **沒有射擊挑戰**：這座城還沒有打靶那一場。
         ⚠ **不寫 `kind`**（同聖索菲亞／拉芬斯達爾）：`kind` 會把進場對白的旗標
           換成跨城共用的 `town_kind_gunstore` —— 這一格還沒有 `lines`，先掛上去
           的話，日後真的寫了東泊自己的初見戲，會被「帝都那間已經看過了」吃掉。
           要走 -401 那條「同質店只演一次」時再補。 */
      gunstore:   { bg:'east_firearm',    name:'東方泊地　武器店',
        exits:{ back:'oldtown' },
        shop:'ep_gunstore', keeperWho:'GUNSMITH_EP',
        hours:[8,17], closed:'鐵捲門拉到底了。門邊的牌子寫著「八點開門」。',
        /* ══⚠⚠⚠ 約會・索菈娜（ver -1346，Ray 交稿）══════════════════════════
           稿上寫「武器店：**打靶挑戰後**：索：也讓我試試嘛！」—— 所以這一段的前提是
           玩家在**這座城**打過靶。
           ⚠⚠⚠ **東方泊地目前沒有打靶場次**（帝都是 `range_trainee`、北方泊地是
             `np_range`，各自一張戰鬥卡＋`config.shop.shops[].challenge`）——
             `ep_range_done` **還沒有人插**，所以這一段現在是**到不了的**。
             那是刻意的：沒有打靶就讓她說「也讓我試試」讀不通。
             ⇒ 要開的話 Ray 要給一張打靶卡（秒數門檻／獎品），程式端再補
               `challenge:'ep_range'` 與插旗那一拍。已回報。
           ⚠ 「索菈娜打靶插圖」還沒有（插圖先空著）；「槍聲」那一拍用既有的
             `se_weapon_pistol_03`（同公會那一場主角那一發，鐵律 8 —— 不另找一支）。 */
        /* ══⚠⚠ 射擊挑戰的對白（ver -1350，Ray：「打靶卡同帝都就好，台詞改一下」）══
           走既有的 `challengeLines`（槍店櫃台的「射擊挑戰」鈕 → 這一段）。
           ⚠⚠ **卡與帝都完全一樣**（`ep_range`，par 50 秒／30 秒有獎品／獎品是龍息），
             只有台詞是這位店主自己的 —— 所以「三十秒」那一句仍是
             `config.battles.ep_range.timeAttack.prizeSec`，**改那個數字要改這一句**
             （兩邊註解互指，同帝都那一條）。
           ⚠⚠⚠ **`ep_range_done` 兩支分歧都插** ＝ 索菈娜約會時的武器店那一段從此開得了
             （見下面那個 act 的 `need`）。稿上寫的是「打靶挑戰**後**」不是「過關後」——
             她起哄的理由是「你剛剛在打靶」，跟你打得好不好無關。
             ⚠ 所以**不要**改成只在過關那一支插：打不好的人反而看不到那一段，
               那與稿意相反。 */
        /* ══⚠⚠⚠ **獎勵改成「吞噬者升一級」，不給龍息**（ver -1368，Ray：
             「打靶的台詞不要照帝都，也不會給龍息，**獎勵是吞噬者升一級**」）══
           · 道具那一條（`timeAttack.prize`）已從戰鬥卡拿掉；強化走**過關那一拍**的
             `gunStar:'albali'`（＝吞噬者＋1，`story` 的 `line.gunStar`，鐵律 8 ——
             與北方泊地「免費幫你調校」同一條路）。
           · **只有過關那一支給**（失敗那一支只插 `ep_range_done`）：那是獎勵。
           ⚠⚠⚠ **下面的台詞是我暫代的，等 Ray 的稿**：-1350 那一版有兩句是照帝都的
             （「最佳紀錄是三十秒」「架上那支短板霰彈槍『龍息』就歸你」），
             這一版必須拿掉 —— 但 Ray 這次只給了「不要照帝都／改獎勵」，沒有給新的稿。
             改的三句：報紀錄那一句（秒數改讀卡上的 `parSec`，見下）、獎品那一句
             （改成調校雙槍）、過關那一拍（多一句交件的動作）。其餘兩句
             （「這雙手不是只會拿聖書的嘛」「海風會騙人的」）是 -1350 就寫給東泊的，留著。
           ⚠⚠ **「五十秒」是 `config.battles.ep_range.timeAttack.parSec` 的同一個數字**
             —— 改那個數字要改這一句（鐵律 7 的但書，兩邊註解互指）。
           ⚠⚠⚠ **`ep_range_done` 兩支分歧都插**（稿意是「打靶挑戰**後**」不是
             「過關後」）—— 索菈娜那一段起哄的理由是「你剛剛在打靶」，
             與打得好不好無關。⚠ 不要改成只在過關那一支插。 */
        challengeLines:[
          gunE(null,'想試試手？靶在那頭，隨便打。', { portrait:{ char:'GUNSMITH_EP', show:true } }),
          gunE(null,'這一區的線是五十秒。港邊的風亂，別拿內陸的數字來比。'),
          /* ⚠ ver -2258（Ray：「槍店重複挑戰不要有升階提示」）：升階只給一次（`ep_gun_tuned`）——
             之前每贏一次就再給一級吞噬者、也每次都講這兩句。重複挑戰兩句都跳過（同北泊 `np_gun_tuned`）。 */
          gunE(null,'破得了的話，我把你那對雙槍的擊發再開一階 —— 比塞你一把二手貨實在。', { skipIf:'ep_gun_tuned' }),
          { battle:'ep_range', onLose:'ep_retry_lose' },
          gunE(null,'漂亮。這雙手不是只會拿聖書的嘛。', { flags:['ep_range_done'] }),
          Object.assign(gunE(null,'借我一下……嗯，這樣咬得住了。'),
                        { skipIf:'ep_gun_tuned', flags:['ep_gun_tuned'], gunStar:'albali' }),
          { goto:'ep_retry_end' },
          Object.assign(gunE(null,'差得遠囉。海風會騙人的，多打幾趟就習慣了。'),
                        { label:'ep_retry_lose', flags:['ep_range_done'] }),
          Object.assign(gunE(null,'隨時歡迎。'), { label:'ep_retry_end' }),
        ],
        /* ⚠⚠ 瞄準的插圖 `016-soranaaim`（ver -1379 交件）掛在**開槍那一拍**
           （已經有槍聲了）—— 那一拍本來就沒有台詞，插圖就是它在演的東西。 */
        acts:[ { flag:'ep_range_sor', withWho:'SORANA', need:'ep_range_done', lines:[
          sor('hug','也讓我試試嘛！'),
          { speaker:'PLAYER', text:'', auto:900, se:'se_weapon_pistol_03',
            cg:'016-soranaaim', cgNoTime:true },
          sor('think','比想像中難耶！還是飛刀順手。'),
        ] } ] },
      /* ══ 約會・安雅（ver -1346）══ ⚠ 稿上是「尤拉西亞湖」—— 照稿寫，
         這個湖名目前只出現在台詞裡（沒有地點資料）。 */
      /* ══⚠⚠⚠ **碼頭＝前往舊道的出口**（ver -1358，Ray：「讓東泊碼頭成為前往
         舊道的出口」「不一定要有陸路入口」）══════════════════════════════════
         舊道 ＝ 蕾娜在翌日那一段講的那條：「往南大約半天路程，穿過輝煌平原的古道，
         繞過溪谷就能到了」（見上面 `ep_day2` 那一拍）。
         ⚠⚠ **它不是一張新地圖，是這個出口本身** —— 東泊 (2003,590) 到貝利薩爾
           (1972,656) 在大地圖上只差 73 格，正好是「半天路程」。
           ⚠ **不要拿卡耶爾山谷去湊**：那一組是交了、也接好了，但它在 (985,858)
             ＝地圖的**另一半**（靠帝都），與這條路無關。
         ⚠⚠⚠ **這一條把整個設計接起來了**：`belisar_land_ok` 沒有人插 ⇒ 貝利薩爾
           **降不下去**（`flight/index.html` 的 `BELISAR_LAND_OK`），而廣場的
           `sail.hold` 又從 `ep_day2` 擋到 `ep_belisar_done` ⇒ 飛也飛不走。
           在這一行之前，翌日之後**根本沒有路去貝利薩爾**。
         ⚠ 方向用 `up`（＝走進畫面裡，§6.5.4.3），不是「往高處」。
         ⚠⚠ **那一頭不給陸路入口是對的**（Ray 指定）：`belisar.entrance` 的「下」
           已經是**出航**（`sail:{}`），而 §6.5.4「出航先擺，『下』不能被『回去』
           擠掉」。走路過去、搭船離開 —— 不會卡死（§6.5.2 的防卡死看得到出路）。 */
      /* ⚠⚠ ver -1382：`up` 由 `@belisar` 改成 **`@plainsroad`** —— 古道那 20 張圖
         交齊了（Ray：「古道圖齊了　接上」），中間那一段路現在是**真的一張圖**，
         不再是碼頭直接接到古城。走法：碼頭 → 古道・道口 →（里程碑／草海）→ 溪谷口 → 古城。 */
      /* ⚠⚠ ver -1383 改名：**倉庫碼頭 → 南門驛站**（Ray）。這一格的用途 -1358 起
         就是「往南走上古道的出口」，「倉庫碼頭」那個名字與它現在做的事對不上。
         ⚠⚠ 圖**當天就交了**（`East_SouthGate_{dawn,day,dusk,night}`，15:00~15:04）——
           所以 `bgPending` 那一步直接跳過，`bg` 一次到位。
         ⚠⚠⚠ **檔名是 `East_SouthGate`（大寫 G）**，照交件抄 —— 寫成 `Southgate`
           在**本機看不出來**（Windows／macOS 不分大小寫），**靜態空間會整排 404**
           （§6.5.4 的老坑）。`bandNames` 只試「時段尾綴」的大小寫變體，**不試基底名**。
         ⚠⚠ 交件的 `_dusk` 與 `_night` **是同一張圖**（8×8 指紋一模一樣：
           70.1/70.1/87.4）—— 已回報美術。載得到、不會壞，但夜裡與黃昏長一樣。 */
      /* ══⚠⚠⚠ **任務探索期間走不了陸路**（ver -1433，Ray：「全員決定去奪回髮飾的
         時候，把南門驛站出口封起來：索『喂！開船去比較快啦！』confused」）══
         走 `lock` 那一套（ver -786 的既有機制，擋在 `go()` 不在 `exitsOf`）——
         **箭頭照樣在**，按下去由索菈娜擋回來，玩家才讀得出「不是壞了，是她不讓」。
         ⚠⚠ 旗名**讀 `QUEST_LOCK`**（同一支檔案上面那一組，鐵律 7）：插旗的是
           那一夜演完、拔旗的是空中戰打完 —— 抄一份旗名在這裡，哪天改名就走鐘。
         ⚠ 鎖的是 `up`（往古道），**不是這一格本身**：南門驛站進得去（安雅那一段
           約會戲在這裡），走不出城而已。開船比走路快，那正是她那句話的意思。 */
      dock:       { bg:'east_southgate',
        name:'東方泊地　南門驛站',
        exits:{ back:'oldtown', up:'@plainsroad' },
        /* ver -2195（Ray）：驛站 → 古道 2 小時，出發時刻固定 11:00（只往前推，見 modules/town.js 的 stepCost）。 */
        walk:{ '@plainsroad':{ min:120, departAt:11 } },
        /* ver -2258（Ray：「初訪時驛站出圖也要上鎖 髮飾事件之後才開放從那裡出去」）：第一列＝初訪時鎖。
           ⚠⚠⚠ ver -3150 修（Ray 12-02：「東泊要走古道去古城的劇情 驛站莫名被上鎖 走不出去」）：-2259 把這一列寫成 `until:Q_HAIRPIN.flag`（追髮飾那一夜），
             但劇情是**第二天蕾娜交代走舊道去古城（`ep_day2`）在前**、追髮飾在後（古城回來才夜襲）—— 而且那時飛行還降不了古城（`belisar_land_ok` 追髮飾才插）
             ⇒ 死鎖。解鎖點改成 `ep_day2`（蕾娜說「從南門驛站出發，走舊道過去吧」那一段演完）；追髮飾期間的第二列照舊。
             舊存檔不必補旗：鎖是每次按下去現算的，有 `ep_day2` 就自動放行。 */
        lock:{ up:[ { until:'ep_day2', lines:[ { speaker:'NARRATION', text:'（現在還不是走陸路的時候。）' } ] },
                    { need:Q_HAIRPIN.flag, until:Q_HAIRPIN.until,
                      lines:[ sor('confuse','喂！開船去比較快啦！') ] } ] },
        acts:[ { flag:'ep_dock_anya', withWho:'ANYA', lines:[
          any('curious','這就是……尤拉西亞湖？'),
          any('amaze','好壯觀……'),
        ] } ] },
      /* ══ 賞金獵人公會（ver -1340，Ray 交件指派櫃台 `NPC_GuildCounter_SI_v5`）══
         ⚠ **不寫 `boardFlag`**（同北泊）：登記是在帝都做的（`guild_registered`），
           到了別的城不必再登記一次。
         ⚠⚠ `config.bounties` **目前沒有 `city:'eastport'` 的委託** —— 懸賞榜會
           照樣開得起來，印「目前沒有委託。」（`showBounty` 的空清單分支）。
           那比「櫃台在但點不開」誠實；Ray 給了目標之後在 `config.bounties`
           加一筆、`city` 寫 `eastport` 就會自己出現，這裡一個字都不必改。 */
      guild:      { bg:'east_guild',      name:'東方泊地　賞金獵人公會',
        exits:{ back:'oldtown' },
        board:'eastport', keeperWho:'COUNTER_EP',
        /* 聖遺物販售（ver -3042，同北泊公會那一段的說明）。 */
        relicShop:'relic_shop_open',
        relicLines:{ normal:[ { speaker:'COUNTER_EP', text:'還行呢，至少派得上用場。', portrait:{ char:'COUNTER_EP', show:true } } ] },
        hours:[8,17], closed:'大門上了閂。委託要等明天早上八點。',
        /* ══⚠⚠⚠ 約會・索菈娜（ver -1346，Ray 交稿）══════════════════════════
           ⚠⚠ ver -1375：Ray 交了東泊自己的兩張圖（對話立繪 `NPC_ep_SI_bounty`、
             敵人圖 `man_bounty_EP`）⇒ speaker 由借來的 `HUNTER` 改成 **`HUNTER_EP`**、
             戰鬥卡 `ep_guild_hunter` 的敵人由 `guild_hunter` 改成 **`bounty_ep`**。
             -1346 那句「先用帝都的賞金獵人圖　敵卡也是」到此為止。
           ⚠ 這一場照舊**無評價**、**不是特殊戰**（理由見 config.js 那張卡的說明）。
           ⚠ 櫃台用這座城自己的 `COUNTER_EP`（不是帝都那一位 —— 顯示名一樣但是
             不同的人，§6.5.6）。
           ⚠⚠ 三個人同台要分兩邊（§6.5）：索菈娜本位右、獵人與櫃台也是右 ⇒
             `sides` 把索菈娜挪到左（她是我方，玩家的同伴在左）。 */
        acts:[ { flag:'ep_guild_sor', withWho:'SORANA',
                 sides:{ SORANA:'L' }, lines:[
          sor('confuse','……這些人幹嘛老盯著我看？'),
          { speaker:'HUNTER_EP', text:'唷喔！舞孃小姐，是不是走錯地方啦？',
            portrait:{ char:'HUNTER_EP', show:true } },
          sor('tire',''),
          sor('guard',''),
          { battle:'ep_guild_hunter' },
          { speaker:'COUNTER_EP', text:'你傻了啊？去挑釁森住民做什麼？',
            portrait:{ char:'COUNTER_EP', show:true } },
          sor('tease','哇超弱。'),
          sor('remind','我們的暴力神父可比你們強多囉。'),
          { speaker:'HUNTER_EP', text:'那麼厲害去就去討伐貝利薩爾的魔物啊！',
            portrait:{ char:'HUNTER_EP', show:true } },
          { speaker:'HUNTER_EP', text:'聖王廳的正事不幹跑來找我們打架幹什麼？' },
          { speaker:'COUNTER_EP', text:'是你找人家打架吧？',
            portrait:{ char:'COUNTER_EP', show:true } },
          { speaker:'HUNTER_EP', text:'呿。', portrait:{ char:'HUNTER_EP', show:true } },
        ] } ] },

      /* ── 三、上城區（四向樞紐） ── 左＝廣場、右＝餐飲街、上＝旅店、下＝雜貨舖 */
      uptown:     { bg:'east_uptown',     name:'東方泊地　上城區',
        exits:{ left:'square', right:'tavern', up:'inn', down:'grocery' },
        /* ══⚠⚠⚠ **那一夜的岔路**（ver -1511，Ray 的 Stage10-B 稿）══════════════
           安雅溜出房間之後，玩家要嘛**先敲蕾娜的門**（她會跟上 ⇒ `ep_night_renna`）、
           要嘛**直接走出旅店**獨自跟上。走出旅店就是往下走到上城區，所以兩條路
           都在這一格演 —— 差別只有「身邊有沒有蕾娜」。
           ⚠⚠ 分岔靠 `actDue` 由上往下取第一個成立的：M1 排前面（`need` 更嚴），
             M2 用 `until:'ep_night_renna'` 把自己讓開。**不要在一段裡用
             `onlyIf`／`skipIf` 硬塞兩條**：那會讓兩條路的立繪與站位混在同一段裡。
           ⚠⚠⚠ **俄語那幾句是刻意讓玩家看不懂的**（Ray -1511 確認）：
             蕾娜下一句「太遠了，聽不清楚……」就是它的註腳，所以
             **不要加中譯、也不要換成中文**。
           ⚠ `tiny:true` ＝極小字（ver -1511 新做的拍屬性，實作在 `modules/story.js`，
             樣式在 `style.css` 的 `#storyBubble.tiny`）—— 稿上「距離遠，所以用極小字體」。
           ⚠⚠⚠ **ver -1549：米夏的立繪接上了**（Ray：「misha 先接上所有他的對話」）。
             · 他走 **`dark:true`（剪影）**，而且**每一句都要寫**（ver -954：剪影是
               跟著人走的狀態，他自己開口而沒有 dark ＝ 揭曉，人當場變原色）——
               那一夜蕾娜的台詞就是「燈光不夠，但是……」，看得一清二楚就沒著落了。
             · 稿上的「**立繪撤出**」＝那兩拍腳步聲加 `hide:['MISHA_X']`
               （以前沒有人可以撤，所以只剩聲音）。
             ⚠⚠ **M1 把他覆寫成右**（`sides` 那一格）：那一段蕾娜在**左邊看著他**
               講「總覺得那個人……是不是跟安雅有點像？」—— 人要在畫面上才讀得通。
               代價是他與安雅（本位右）**同側換人**＝抽牌輪轉，但那一段安雅只有頭尾
               兩拍，正好是「妹妹講完 → 鏡頭給哥哥 → 被發現了 → 鏡頭回妹妹」。
               ⚠ M2 那一條**不覆寫**：兄妹來回四次，本位（他左她右）天生分兩邊。
           ⚠ 稿上「少年遠距離望了一眼主角」的插畫也還沒有檔案 —— 到了補 `cg:`
             （Ray -1549：「il 跟 ci 先不用管，之後我會編號命名」）。
           ⚠⚠ 兩條路的最後一拍都插 `ep_night_mi_done`（＝那一夜過完了，`QUEST_LOCK`
             第二扇窗的出口）＋各自的路線旗。`clockToday:8` 把時間推到早上八點，
             隔日審訊那一段（旅店）才接得上。
             ⚠⚠⚠ **是 `clockToday` 不是閘門的 `clockTo`** —— `clockTo` 只有 `gates`
               吃得到（`clockGate`），寫在 `acts` 上**不會有作用而且不報錯**；
               act 那一支讀的是 `clockToday`（`applyClockToday`）。
             ⚠ `clockToday` ＝推到**今天**的那個時刻、過了就不動。這一段一定發生在
               00:00~06:00（上面那一拍的 `hourOfDay` 卡著），所以「今天的 8 點」
               必然還在前面 —— 語意剛好對。 */
        acts:[
          /* ── 分支 1：與蕾娜同行（M1） ── */
          /* ══⚠⚠⚠ **ver -1519：收尾直接接隔日的審訊**（Ray：「蕾娜的拷問宣言之後
             直接接第二天劇情」）══ 宣言就是下面那句「就在這極東之境，用最殘酷的
             方式拷問妳吧。」，而「第二天劇情」＝旅店的 `ep_interrogate`。
             · `clockToday:8` 本來就把時鐘推到早上八點了（`ep_interrogate` 的
               `hourOfDay:[8,18]` 正好接得住），**缺的只是那段路** —— 玩家還得自己
               從上城區往上走一格回旅店。`goto:'inn'` 就是把那一步收掉。
             ⚠ 引擎的順序是**旗 → `clockToday` → `goto`**（`modules/town.js` 的
               `applyClockToday` 那一段就是為這件事排的）⇒ 抵達旅店那一刻時鐘已經是
               八點，審訊那一段當場成立（同 `bl_night_done → @eastport:inn` 的作法，
               鐵律 8：接戲只有「抵達那一格」這一道門）。
             ⚠ **同城不必寫 `@eastport:`**，`goto:'inn'` 就好（跨圖語法是另一件事）。
             ⚠ **不寫 `enterAgain`**：這一段演在上城區，人必然不在旅店裡。
             ⚠⚠ **M2（獨自跟上）不加** —— `ep_interrogate` 的 `need` 是 `ep_m1_route`，
               那一條本來就沒有隔日那一段（蕾娜沒跟去就沒看到米夏）。
               給它一個 `goto` 只會把玩家搬回旅店然後什麼都不演。 */
          { flag:'ep_m1_route', need:'ep_night_renna', clockToday:8, goto:'inn',
            sides:{ RENNA:'L', MISHA_X:'R' }, lines:[
            { speaker:'ANYA', text:'Мне кажется, я научилась владеть этой силой!',
              portrait:{ char:'ANYA', expr:'argue', show:true }, tiny:true },
            { speaker:'MISHA_X', tiny:true, dark:true,
              text:'А чем ты поручишься? И даже если так — разве тебе есть куда вернуться?' },
            ren('armcross','太遠了，聽不清楚……'),
            ren('whisper','是說安雅講話那麼快的嗎？'),
            { speaker:'PLAYER', blank:true },
            ren('watch','燈光不夠，但是……'),
            ren('whisper','總覺得那個人……是不是跟安雅有點像？'),
            /* ══⚠⚠ **米夏回頭那一張：速度模糊進入，一拍就收**（ver -1557，Ray：
               「播插畫 021_mishalookback，效果用速度模糊進入。一拍以後就回到原背景」）══
               ⚠ 這一拍**沒有台詞也沒有人在台上**（`cg:` 那一刻就清了場，§6.5 ver -1422）
                 ⇒ 吃得到 `auto`（§6.5 的 -628：台上沒人的純演出拍照舊自己跑）。
               ⚠ `cgRush` 與 `cgPan`／`cgZoom` 互斥（三者都在寫 `transform`）。 */
            /* ⚠⚠ **點不掉**（`noSkip`，ver -1658，Ray：「米夏的劇情 CI 動畫不可點掉」）：
               這一拍沒有字可讀，點一下就整段白做。保護期＝這一拍自己的 `auto`
               （1600ms，鐵律 7：時間的真相只有一份）。 */
            { speaker:'NARRATION', text:'', se:'se_preasure', noSkip:true,
              cg:'021_mishalookback', cgNoTime:true, auto:1600,
              /* ⚠ 消失點＝**米夏的眼睛**（ver -1562，Ray 指定）。那是**圖上**的
                 位置（0~1），引擎會用 `coverOrigin` 換算成框上的百分比 ——
                 插圖是 `object-fit:cover`，兩者不是同一個數字。
                 量法：把 `021_mishalookback.webp`（1024×1536）的頭部裁出來放大，
                 取兩眼虹膜中點 ⇒ (494.7, 362.3) px ⇒ (0.483, 0.236)。 */
              cgRush:{ x:0.483, y:0.236 } },
            { speaker:'NARRATION', text:'', cg:null, auto:600 },
            ren('shockcalm','！！'),
            { speaker:'PLAYER', blank:true },
            ren('intense','你說殺氣……？'),
            any('scare',''),
            ren('intense2','啊，被發現了。'),
            /* 稿上的「立繪撤出」：他轉身走掉（ver -1549 才真的撤得掉人）。 */
            { speaker:'NARRATION', text:'', se:'se_walk', auto:1400, hide:['MISHA_X'] },
            ren('evaluate','安雅小姐，剛剛那位是……'),
            any('talk','是我哥哥。他擔心我所以……'),
            ren('evaluateclosemouth','擔心的話不應該陪在妳身旁嗎？怎麼就走了呢？'),
            any('silent','……'),
            ren('evaluateclosemouth','……又不說了嗎？'),
            ren('holdfile','算了。明天有一整天的時間。'),
            ren('commandsoft','就在這極東之境，用最殘酷的方式拷問妳吧。'),
            Object.assign(any('desperate',''), { flags:['ep_night_mi_done'] }),
          ] },
          /* ── 分支 2：獨自跟上（M2） ── */
          /* ⚠⚠ ver -1726（Ray：「獨自偷偷跟上安雅事件結束以後自動接第二天 M2 劇情」）：
             與 M1 同樣 `goto:'inn'`（時鐘已是 08:00）。M2 沒有審訊，「第二天」＝走出旅店那段
             「下一個是伊甸古墓」的簡報（`onLeave` 的 `ep_leave_tomb`，-1726 起改認 `ep_night_mi_done`）
             ＋自由探索 —— 所以 `endStoryExplore` 也在這裡插（M1 是審訊那一段插的）。
             -1519 那句「M2 不加 goto」作廢。 */
          { flag:'ep_m2_route', need:'ep_night_anya_out', until:'ep_night_renna',
            clockToday:8, goto:'inn', endStoryExplore:true, lines:[
            { speaker:'ANYA', text:'Мне кажется, я научилась владеть этой силой!',
              portrait:{ char:'ANYA', expr:'argue', show:true }, tiny:true },
            { speaker:'MISHA_X', tiny:true, dark:true,
              text:'А чем ты поручишься? И даже если так — разве тебе есть куда вернуться?' },
            { speaker:'ANYA', tiny:true,
              text:'Позволь мне… позволь попробовать ещё раз! Умоляю тебя, Мишенька!' },
            /* ⚠ 他的**每一句**都要 `dark:true`（漏一句就是揭曉，見上面那一段）。 */
            { speaker:'MISHA_X', tiny:true, dark:true, text:'И что я скажу душам погибших?..' },
            { speaker:'MISHA_X', tiny:true, dark:true, text:'！！' },
            /* ══⚠⚠⚠ **米夏回頭：獨自跟上那一條也要**（ver -1560，Ray：「如果沒有叫
               蕾娜，獨自跟上安雅的路線，米夏回頭就插在？？？：『！！』後面一拍。
               他的下一句直接在插圖上跑對話框不跑立繪。然後就回到原背景，接安雅 scare」）══
               ⚠⚠ 與 M1 那一條**不同位置**：那邊插在蕾娜「是不是跟安雅有點像？」之後
                 （她是旁觀者，那一張是**她看到的**）；這一條沒有蕾娜，主角是自己躲著看的，
                 所以插在**他察覺有人**的「！！」那一刻 —— 那張圖就是他回頭看過來。
               ⚠ 這一拍沒有台詞、台上也沒有人（`cg:` 那一刻就清了場，§6.5 ver -1422）
                 ⇒ 吃得到 `auto`（-628：台上沒人的純演出拍照舊自己跑）。 */
            /* ⚠⚠ **點不掉**（同 M1 那一拍，ver -1658）：保護期＝`auto`（1400ms）。 */
            { speaker:'NARRATION', text:'', se:'se_preasure', noSkip:true,
              cg:'021_mishalookback', cgNoTime:true, auto:1400,
              cgRush:{ x:0.483, y:0.236 } },   // 消失點＝米夏的眼睛（同 M1，見那邊的量法）
            /* ⚠⚠ **「直接在插圖上跑對話框不跑立繪」**＝不寫 `cg`（插圖是持續狀態，
               留著）＋ **明寫 `portrait:{show:false}`** —— 只是不寫 `portrait` 沒有用，
               引擎查不到就退回 `line.speaker`，等於把他放上台（-1559 在圖書館踩過）。
               ⚠ `dark:true` 照舊要寫：**他的每一句都要**（漏一句就是揭曉）。 */
            { speaker:'MISHA_X', tiny:true, dark:true, text:'За тобой слежка.',
              portrait:{ show:false } },
            /* 回到原背景。⚠ `cg:null` 也算轉場 ⇒ 會清一次場，而**這一拍自己的立繪**
               在 `reveal()` 裡上台（跑在清場之後）—— 所以安雅照樣站得出來。 */
            Object.assign(any('scare',''), { cg:null }),
            /* 稿上的「立繪撤出」：哥哥走掉，安雅留在台上（下一句是她講的）。 */
            { speaker:'NARRATION', text:'', se:'se_walk', auto:1400, hide:['MISHA_X'] },
            any('scare','那、那是……'),
            any('talk','是我哥哥。他擔心我所以……'),
            any('worry','拜託，可以跟大家保密嗎？'),
            { speaker:'PLAYER', blank:true },
            any('talkshy','謝謝你……'),
            { speaker:'NARRATION', text:'', se:'se_walk', auto:1400 },
            Object.assign({ speaker:'PLAYER', text:'……' },
                          { flags:['ep_night_mi_done'] }),
          ] },
        ] },
      /* ══⚠⚠ **餐飲街是樞紐，不是分店**（ver -1318，Ray：「東泊餐飲街接成樞紐也就
         那三個，隨便排就好」＝ `_eastport_spec.md` §八 的 **(甲) 樞紐＝酒吧**）══
         §6.5.4.2 的分店機制（同行女伴決定進哪一家）**在這座城取消**（-1263 Ray 定案）：
         四家店是玩家自己走得進去的節點，那是拓樸不是差分。
         ⚠⚠⚠ **`tavern` 那一格的背景是「街」不是「酒吧的室內」**（ver -1432，Ray 於
           -1378 回報「餐飲街現在看起來還是室內」）：它在拓樸上是四向樞紐 ——
           站在樞紐上卻看到某一家店的室內，讀起來就是「我已經進去了」，而旁邊
           三條路又通向另外三家店。圖是 `East_Dining_{dawn,day,dusk,night}`（-1378 交件）。
           ⚠⚠ 連帶：**`East_Bistro`（酒吧室內）從此沒有節點在用** —— 酒吧要不要
             另開一格是 Ray 未決的那一題（`_eastport_spec.md` §八 的 A／B）。
             ⛔ 那四張**先不要回收**：真的另開一格就立刻用得到。
             ⚠ 這一格四個方向已經滿了（`back` 現算成 `left`，見下一條），
               所以「另開一格」不是加一行 —— 要動拓樸。
         ⚠ **不寫 `left`**：這一格是從上城區往右走進來的，`back` 現算成 `left`
           （§6.5.4「回去掛在來時方向的反向」）—— 佔掉 `left` 會把退路擠掉。
         ⚠ 三家都只寫 `back`（同武器店／公會那一族）：同一條邊的兩端自動相反，
           不會踩到「一直按同一個方向走不出去」那個坑（憲法 ver -902）。 */
      tavern:     { bg:'east_dining',     name:'東方泊地　餐飲街',
        exits:{ back:'uptown', up:'restaurant', right:'cafe', down:'dessert' } },
      /* ══ 約會・諾薇兒（ver -1346，Ray 交稿）══ `withWho` ＝正在跟她約會才演。
         ⚠ 「（肚子叫）」是**音效**，稿上沒指定是哪一支 —— 先不接，等 Ray 給鑰匙。
         ⚠⚠ 用餐插圖 `014-nouvelleeat`（ver -1379 交件）掛在**她說「好」之後**那一拍：
           那一句是「答應了」，吃是接著發生的事 —— 掛在同一拍等於「她一邊說好一邊在吃」。
         ⚠ 收圖不必寫 `cg:null`：`clearCast()` 會一起撤（ver -643 收在唯一的出口，鐵律 8）。 */
      restaurant: { bg:'east_restaurant', name:'東方泊地　餐廳',
        exits:{ back:'tavern' },
        acts:[ { flag:'ep_dine_nou', withWho:'NOUVELLE', lines:[
          nou('happy','東海的料理……'),
          { speaker:'PLAYER', blank:true },
          nou('shock','沒有啦，我沒有很餓！'),
          nou('hungry',''),
          { speaker:'PLAYER', blank:true },
          nou('concern','嗯……'),
          nou('bigsmile','好。'),   // ver -1771：原 +2 併進約會統一的那一份（ver -2177 起見 OUTING.dateFirstAff／dateMoreAff）
          /* ⚠ `cgPan:'down'` ＝**由上而下**平移（Ray 指定；`'up'` 是由下往上，
             見 story.js 的演出層說明）。台詞也是 Ray 這一版給的。 */
          Object.assign(nou('happy','東海的料理也別有一番風味呢！'),
                        { cg:'014-nouvelleeat', cgNoTime:true, cgPan:'down' }),
        ] } ] },
      cafe:       { bg:'east_cafe',       name:'東方泊地　咖啡廳',
        exits:{ back:'tavern' } },
      /* ══ 約會・安雅（ver -1346，Ray 交稿）══
         ⚠ `amazed`／`curious` 這兩張**還沒有圖**：查不到差分會自動退回本尊立繪
           （§6.10 的 `missingExpr`），台詞照播 —— 圖到了不必改這裡。
         ⚠⚠ 趴在櫥窗的插圖 `015-anyadessert`（ver -1379 交件）掛在**第一拍**：
           那一拍本來就是她看到櫥窗、說不出話的那一刻（`any('amaze','')` 沒有台詞），
           插圖就是那一拍在演的東西。 */
      dessert:    { bg:'east_dessert',    name:'東方泊地　甜品店',
        exits:{ back:'tavern' },
        acts:[ { flag:'ep_sweets_anya', withWho:'ANYA', lines:[
          Object.assign(any('amaze',''),
                        { cg:'015-anyadessert', cgNoTime:true, cgPan:'down' }),   // 由上而下（Ray）
          any('amaze','好可愛……'),
          any('curious','這真的是可以吃的嗎？'),   // ver -1771：原 +3 併進約會統一的 +3
        ] } ] },
      /* ══ 雜貨舖（ver -1340，Ray 交件指派店主 `NPC_Grocer_SI_v1`）══
         ⚠ 不寫 `kind`，理由同武器店那一格。 */
      grocery:    { bg:'east_grocerie',   name:'東方泊地　雜貨舖',
        exits:{ back:'uptown' },
        shop:'ep_grocery', keeperWho:'SHOPKEEP_EP',
        hours:[8,17], closed:'櫥窗的燈熄了，百葉窗放了下來。',
        /* ══ 約會・諾薇兒（ver -1346）══ */
        acts:[ { flag:'ep_shop_nou', withWho:'NOUVELLE', lines:[
          nou('surprise','哇，這裡東西好多。'),
          nou('happy','真不愧是港都耶。'),
        ] } ] },
      /* ══⚠⚠⚠ 旅店（ver -1344，Ray 的東泊稿）══════════════════════════════
         「18:00 前回旅店可與女主角約會，但蕾娜不在。」
         ⚠⚠ **蕾娜不在房裡**（`out:['RENNA']`）—— 她去大學查檔案了（抵達那一段
           `ep_arrive` 自己說的）。門上的臉照畫、燈不亮（§6.5.5 的三態：
           `out` ＝不在房裡、`asleep` ＝在裡面睡著了，兩件事不要混）。
         ⚠ `answerBy` **不寫**：這座城沒有「都由同一個人應門」那個安排。
         ⚠ `innNoGuide` ＝不跑一次性說明（玩家在帝都的旅店早就學過了）。
         ⚠⚠ **睡覺鈕擋著**（`sleepFlag`，Ray：「播完以上任一段，睡覺鈕才跳出」）：
           那一段＝晚上碰到蕾娜（旗 `ep_renna_night`，下一批接）。
           ⚠ 鈕**要在**，擋的方式是一句話（§6.5.5 -659：藏起來玩家只會以為壞了）。
         ⚠ `innSpots` 對著 `East_Hotel` 這張圖擺：坐坐＝左下那組藤椅、睡覺＝櫃台
           正上方（§6.5.5 -408：睡覺鈕不要擺到伙伴門欄旁邊，會被讀成別的意思）。
           ⚠ 真正保證不撞的是 inn.js 那個夾（夾回畫面內／不進門欄／不壓對話框）——
             這兩個座標只負責「看起來對」。 */
      inn:        { bg:'east_hotel',      name:'東方泊地　旅店',
        exits:{ back:'uptown' },
        /* ⚠⚠ 守夜那一夜出不了旅店（ver -1727，Ray：「出旅店鈕到安雅偷偷走出門才解鎖」）：鑰匙寫**目的地**
           `uptown`（`back` 是執行期算的，-1525 起兩種都吃）；`skipIf:'tomb_misha_met'` ＝ AB 順序沒有那一夜
           （`ep_night_anya_out` 永遠不會插，不寫就是鎖到天荒地老 —— 同 `QUEST_LOCK` 那扇窗的 `unless`）。 */
        lock:{ uptown:{ need:'ep_hairpin_talk', until:'ep_night_anya_out', skipIf:'tomb_misha_met', text:EP_VIGIL_SAY } },
        inn:true, innNoGuide:true,
        innSpots:{ sit:{ x:0.26, y:0.62 }, sleep:{ x:0.430, y:0.430 } },
        sleepFlag:'ep_renna_night',   // ver -1382：`noSleepUntil` 改名 `sleepFlag`（語意相同）
        noSleep:'……蕾娜還沒回來。',
        /* ══⚠⚠⚠ 門的狀態（由上往下取第一個 `need` 成立的，同 `acts`）══════════
           ⚠⚠ **「初入旅店四人都在、走出去才會排外出」是引擎既有的行為**
             （ver -1102 的 `innFirstVisit`；ver -1344 Ray 再次確認：「初入旅店
             默認四人都在，再出去旅店才會觸發女角出門」）—— 這裡**不必也不該**
             為它寫任何東西。
           ⚠⚠⚠ **蕾娜是那條規則的唯一例外**（Ray：「除非有特殊標記如東泊的蕾娜，
             但僅此一次」）：抵達那一段她自己說要去大學查檔案，所以她**不在房裡**。
             · `out` ＝不在房裡（臉不畫）；`asleep` ＝在裡面睡著了（臉照畫、燈熄）
               —— 兩件事不要混。
             · ⚠⚠ **要有終點**：她晚上會回來（`ep_renna_night`）。-1344 那一版
               漏了這一格，等於**整座城從此蕾娜永遠不在房裡** —— 連翌日那幾段都會
               錯，而且畫面上沒有任何錯誤訊息。所以第一列是「她回來了」那一態，
               排在前面先贏（同 `bgWhen`／`acts` 的取法）。
           ⚠ 這是**這座城的特例**，不要拿去別的城照抄。 */
        innDoors:[
          /* ══⚠⚠ **安雅溜出去的那一夜**（ver -1511）══ 排在最前面（由上往下取第一個
             `need` 成立的）。安雅 `out` ＝她真的不在房裡了（臉不畫）——
             不是 `asleep`：她人已經走了，那正是玩家要追的東西。
             ⚠ 諾薇兒／索菈娜的回話寫在 `say`；蕾娜的是一整段戲，走 `rennaAlt`。 */
          /* ⚠⚠ `anytime:true` ＝這幾句**不受宵禁擋**（ver -1511）：這一段本來就
             發生在深夜，而宵禁（21:00~07:00）正好蓋在同一段時間上 —— 不讓開的話
             開啟這一夜的條件同時把它擋死。實作見 `modules/inn.js` 的 `knock`。 */
          { need:'ep_night_anya_out', roster:['RENNA','NOUVELLE','ANYA','SORANA'],
            out:['ANYA'], anytime:true,
            /* ⚠ 諾薇兒那一句是**旁白**（稿上沒有說話者，與「索：…」不同）——
               門外的人看到的事，不是睡著的人自己說的。索拉娜那句才是她在講話。 */
            say:{ NOUVELLE:{ text:'（好像睡熟了。）', narrate:true },
                  SORANA:'可能只是夢遊吧。去抓回來啦。' } },
          { need:'ep_renna_night', roster:['RENNA','NOUVELLE','ANYA','SORANA'] },
          { roster:['RENNA','NOUVELLE','ANYA','SORANA'], out:['RENNA'] },
        ],
        /* ══⚠⚠ 敲門（四扇門一張表，同夏爾村那一份；`inn.js` 只有一條路在走，鐵律 8）══
             · `low`     ＝好感未達門檻的婉拒（稿上的「T2 以下」那一組）
             · `date`    ＝約得出來要演的那幾拍，演完就設同行 ＝ 約會開始
             · `absent`  ＝好感未達門檻時**門上沒有臉**（不是一句台詞）
           門檻讀 `OUTING.dateAff`（20＝T2，唯一那個數字，鐵律 7）。
           ⚠⚠ 索菈娜稿上寫「**T1 以下人不在**，T2 以上……」—— 所以她是 `absent`
             （同夏爾村 ver -1099 的作法），沒有 `low`：那扇門是空的，點不到。
           ⚠ 蕾娜沒有 `date`：她整個下午都在大學，門上的燈本來就不亮（`out`）。
           ⚠⚠ `dateBusy` 與 `dateDone` 是**我暫代的**（稿上沒給詞）—— 沒有一句話
             那顆門就是「點了沒反應」（§6.5.5 明令要避免的）。要換說一聲。 */
        innStage1:{ dateBusy:'（已經約好人了，等等再說吧。）',
                    dateDone:'今天已經聊夠多囉，明天再說吧。',
                    nightRest:'這麼晚了，早點睡吧。',
                    /* ══⚠⚠⚠ **半夜敲蕾娜的門**（ver -1511，Ray 的 Stage10-B 稿）══
                       這一扇門是**分支的岔口**：敲了＝跟她一起跟上去（M1 那一條），
                       不敲直接走出旅店＝獨自跟上（M2）。
                       ⚠⚠ 好感 +2 寫在**最後一拍**（演完才給，同城鎮所有段落的作法）
                         —— 中途離開就沒有，那是對的。
                       ⚠ `ep_night_renna` 是**這一條路的鑰匙**：上城區那兩段靠它分岔
                         （鐵律 9：誰插＝這一拍，誰拔＝沒有人，它是一次性的路線標記）。
                       ⚠ `unbraid` ＝她把辮子放下來了（半夜、剛起床）—— 稿上指定。 */
                    rennaAlt:{ need:'ep_night_anya_out', until:'ep_night_renna',
                               anytime:true, lines:[
                      ren('wake','怎麼了嗎？大半夜的。'),
                      { speaker:'PLAYER', blank:true },
                      ren('unbraid','咦？安雅小姐她……'),
                      ren('think','……'),
                      Object.assign(ren('commandsoft','……悄悄跟上去吧。'),
                                    { flags:['ep_night_renna'], aff:{ renna:5 } }),   // ver -2177：+3→+5（Ray）；-1771 是 +2→+3
                    ] },
                    knock:{
          NOUVELLE:{ low:'要有人在這邊等蕾娜小姐才行。',
                     date:[ nou('surprise','咦？好啊！'),
                            Object.assign(nou('bigsmile','一起逛逛吧！'), { flags:['ep_date_nou'] }) ] },
          ANYA:{     low:'我想一個人待著。',
                     /* ⚠ 稿上這三拍寫的是「諾：」，但立繪檔名全是 `Anya_SI_*`
                        （`answer`／`talkshy`／`smile`）、而且這是**安雅那一條**約會線
                        —— 照立繪與段落歸屬判成安雅（打字順手打成諾了）。
                        ⚠ `smile` 這張**還沒有圖**：查不到差分會自動退回本尊立繪
                        （§6.10 的 `missingExpr`），台詞照播。 */
                     date:[ any('answer','我、我有想去的地方！'),
                            { speaker:'PLAYER', blank:true },
                            any('talkshy','東海的甜點街……很有名……'),
                            { speaker:'PLAYER', blank:true },
                            Object.assign(any('smile','好！'), { flags:['ep_date_anya'] }) ] },
          /* ⚠⚠⚠ **`absent` 拔掉了**（ver -1360，Ray：「好感 < T2 就當她不在，
             是**夏爾村 s7 的規矩，不是全域**」）。-1352 建東泊時把夏爾村
             ver -1099 那條（「索拉娜不在的話頭像直接拿掉」）一起抄過來 ——
             於是**東泊的旅店永遠看不到索菈娜的頭像**（測試進度好感是 0，
             門檻 20 永遠不過），Ray 回報「旅店裡總是沒有索拉娜頭像」。
             ⚠⚠ **一座城的特例不要當成通則抄**：那條規矩是寫在夏爾村 s7 的稿上的。
               抄之前先問「這一句是誰的稿？」
             ⚠ 改成走 `low`（門上有臉、點得到、會回你一句）—— §6.5.5：
               「還不能做」不要靠藏起來擋。
             ⚠⚠ `low` 這一句是**我暫代的**（東泊的稿沒給 T2 以下的詞，
               同這一格的 `dateBusy`／`dateDone`）—— 要換說一聲。 */
          SORANA:{   low:'現在還不太熟呢，改天吧？',
                     /* ⚠ `shy` 還沒有圖（同上，會退回本尊）。 */
                     date:[ sor('side','噢！當然要去逛逛呀！'),
                            sor('embarrass','不過我也不知道要去哪就是了！'),
                            Object.assign(sor('readysmile','隨便走走囉！'), { flags:['ep_date_sor'] }) ] },
                    } },
        /* ══⚠⚠⚠ 回旅店的收尾（ver -1346，Ray 交稿）══════════════════════════
           「回旅店觸發對話，**不論女主角是否先回去**」—— 所以判的是
           **今天約過誰**（邀請那一拍插的旗）不是 `withWho`：她可能 18:00 就自己
           走了（`dateCurfew`），那時同行早就解除；而且走進旅店本來就會 `endDate()`。
           ⚠ 由上往下取第一個成立的，所以 20:00 的分歧寫成兩段、晚的排前面
             （`hourOfDay` 單值＝「今天過了這個時刻」）。
           ⚠ 索菈娜**沒有分歧**（稿上只有一組，依「有沒有觸發賞金獵人戰」分）。
           ⚠ 這幾段都在 `ep_renna_night` 那一段**之前**取到，所以先演約會收尾、
             下一次進旅店才輪到蕾娜 —— 稿上的順序就是這樣。 */
        /* ══⚠⚠⚠ **走出旅店**（ver -1532，Ray 交稿）══════════════════════════════
           > Ray：「走出旅店：[分支開始] 分支1：還沒完成古墓探索劇情…
           >        分支2：已完成古墓探索劇情… [分支結束]」

           ⚠⚠ 接在**審訊**（`ep_interrogate`）之後 —— 那是 Ray 回報的
             「M1 敲淑女門很失禮以後走出旅店為什麼沒接上劇情？」：那一支旗
             在此之前**沒有任何人讀**，10-B 演完就斷在旅店裡。
           ⚠ 用 `onLeave` 不是 `acts`：語意就是「你要走了」（同北泊 `np_anya_join`、
             夏爾村 `shinier_siege`）。**出航也吃得到** —— 那一樣是離開這一格。
           ⚠⚠ **兩個分支是兩段各自只演一次的戲**，一個 `flag` 記不了兩段
             ⇒ `onLeave` ver -1532 起可以是一張表（由上往下取第一個成立的，
             同 `acts`；引擎改在 `modules/town.js` 的 `leaveDue`）。
           ⚠ `tomb_done` **ver -1717 起由出墓那一段（`tomb_exit_done`）收尾插** —— 古墓那一段的收尾
             （決戰／分離）還沒寫（見 HANDOFF 的 ⑨）。名字先留好，那一段寫完
             由它插。**在那之前永遠走分支 1**，而那正是安全的那一側（鐵律 13）。
           ⚠ 分支 1 的 `until:'tomb_done'`：先跑完古墓再回東泊的人（先 A 後 B）
             直接看分支 2，不會補演一段「下一個是伊甸古墓」。
           ⚠ 四人同台分兩邊：只覆寫 `RENNA:'L'`（§6.5 的站位表，碰到安雅蕾娜放左）
             ⇒ 左：蕾娜・諾薇兒／右：索菈娜・安雅。
           ⚠⚠ **稿上三處說話者與立繪對不上，照立繪判**（同 -1346／-1523 的作法）：
             「諾：『嗚——小公主也要來啊！』」「諾：『哇啊——』」「諾：『說好了喔——』」
             三句配的都是 `Sorana_SI_crying` —— 而且內容就是索菈娜在哭著要大家去看她
             ⇒ 判成**索菈娜**。
           ⚠ 鍵就是 `shock2`（ver -1555 去時態前叫 `shocked2`；Ray -1532：
             「寫錯不報錯先找 typo 或接近的」）。其餘 expr 全部對得上，逐一比對過。
           ⚠ 沒標立繪的那幾拍 `expr` 給 null ＝**不動立繪**（立繪是持續狀態，§6.5）。 */
        onLeave:[
          /* ── 分支 2：古墓探索已完成 ── ⚠ 排前面（由上往下取第一個成立的）。
             `need` 是**陣列**＝兩支都要立（`needOk` 早就支援，-1532 起 onLeave 也吃）。 */
          /* ⚠ ver -1717：`need` 由「審訊演完」改成「長談演完」—— AB 沒有審訊；BA 出墓後不回東泊，
             所以這一段實際上只有 AB 演得到。`tomb_done` 由出墓那一段收尾插（ver -1717 起真的有人插了）。 */
          { flag:'ep_leave_final', need:['ep_hairpin_talk','tomb_done'],
            sides:{ RENNA:'L' }, lines:[
            ren('write','那麼，就只剩下西邊羅賽爾王國的深淵樹海了。'),
            ren('tire','漫長的旅途也快要結束了。'),
            nou('awkward','總感覺有點捨不得呢。'),
            sor('cry',''),
            any('nervous',''),
            nou('shock2','索菈娜小姐……'),
            ren('stare','真沒想到，妳也會因為這種事哭啊。'),
            sor('cry','因為……因為……'),
            sor('cry','妳們都會回聖王廳，就剩我一個了啊！'),
            nou('awkward','我會去看妳啦，夏爾村那麼近。'),
            ren('bow','是啊，坐火車半天就到囉。雖然還要走一段。'),
            sor('sad','我會去接妳們啦！'),
            sor('cry','你也要來喔！'),
            { speaker:'PLAYER', blank:true },
            sor('furiousq','瑪麗亞的料理比我重要嗎！'),
            nou('smug','他害羞啦。'),
            any('shy',''),
            /* ⚠ 稿上寫「諾」，立繪是 `Sorana_SI_crying` ⇒ 索菈娜（見上）。 */
            sor('cry','嗚——小公主也要來啊！'),
            any('silent','我……不知道……'),
            sor('cry','哇啊——'),
            any('panic','我會去！會去！'),
            sor('cry','說好了喔——'),
            ren('stare',''),
            ren('smile','好啦，又不是現在就要分別。我們還有下一站呢。'),
            ren('pointmap','先到聖索菲亞城的領事館辦入境手續吧。'),
          ] },
          /* ── 分支 1：古墓探索還沒完成 ── */
          /* ⚠ ver -1726：`need` 由 `ep_interrogate`（只有 M1 有）改成 `ep_night_mi_done`（兩條路的最後一拍都插）——
             M1 的審訊是抵達旅店那一刻演的，先於任何一次離店，順序不變；M2 從此也接得上這段簡報。 */
          { flag:'ep_leave_tomb', need:'ep_night_mi_done', until:'tomb_done',
            sides:{ RENNA:'L' }, lines:EP_LEAVE_TOMB_LINES },
        ],
        acts:[
        /* ══⚠⚠⚠ **那一夜之後・旅店**（ver -1511，Ray 的 Stage10-B 稿）══════════
           髮飾拿回來、從古城回到東泊之後的那一段長談。
           ⚠ 排在**最前面**：`actDue` 由上往下取第一個成立的，而它的 `need`
             （`bl_night_done` ＝中庭那一段演完）比底下每一段都晚成立。
           ⚠⚠⚠ **ver -1517：它現在是直接接上來的** —— 古城那一段收尾的 `goto`
             改指 `@eastport:inn`（見 `belisar.entrance` 的 `bl_night_done`），
             所以撿完髮飾演完就落在這一格，這一次抵達由這一段接手。
             **這一段本身一個字都沒改**：接戲的門是「抵達那一格」，不是這裡（鐵律 8）。
           ⚠⚠ **章節選單上它是 `Stage 12-B`**（ver -1517，Ray：「旅店對話定為
             stage 12B，列入章節選擇」）—— 落點就是這一格，`CHAPTERS` 的那一筆
             插到 `bl_night_done` 為止（`script/progress.js` 的 `stage12b`）。
             ⚠ `-B` 只在章節的 `name` 上，**這一段不掛 `stage:`** ——
               主線目前沒有任何一段會 `setStage(12)`（同 10-B／11-B 那兩筆的但書），
               哪一段負責升章由 Ray 定。
           ⚠⚠ 收尾插 `ep_hairpin_talk` ＝ **`QUEST_LOCK` 的第二扇窗**（守夜）：
             從這一刻起睡不著、約不了人（台詞在檔頭那一組，不在這裡寫第二份）。
           ⚠ 稿上「（以下開始回復有髮飾蕾娜立繪）」—— **無髮飾那一組還沒畫**
             （Ray -1511：「無髮飾先跳過，用原圖，之後再一次改」），所以這一段
             與中庭那一段一樣，用的都是現有的立繪。 */
        /* ⚠ ver -1717：`endStoryExplore:true` 移到這一段 —— 以前只掛在審訊（M1）上，AB（沒有審訊）
           與 BA・M2（沒有審訊）第二天永遠是劇情探索、沒有人出門。守夜那一扇窗照樣擋約會，
           外出行程是 9~19 點，深夜開回來沒有副作用。 */
        { flag:'ep_hairpin_talk', need:'bl_night_done', endStoryExplore:true, sides:{ RENNA:'L' }, lines:atStage(12, [
          /* ⚠⚠ ver -1806（Ray：「王座徘徊者戰後回到旅店的時間強制鎖在晚上十點，若已超過就推到隔天晚上十點」）：
             `clockToNext:22`（下一個 22:00，已過就是隔天；時鐘只往前）。掛第一拍＝HUD 印跳完之後的時刻。
             連帶讓守夜那兩小時（坐坐）剛好跨過午夜、接上安雅偷溜那一段的 `hourOfDay:[0,6]`。 */
          Object.assign(sor('tire','折騰一晚上，呼啊——'), { clockToNext:22 }),
          nou('sleepy',''),
          any('sleepy',''),
          ren('apologize','真的很對不起……'),
          nou('bigsmileclose','別這麼說啦！那是很重要的東西吧？'),
          ren('awkward','其實……好像也沒那麼重要……'),
          sor('back','哈？'),
          sor('confuse','為了撿那個妳當時差點被那隻龍吞了耶！'),
          nou('surprise','我也以為是比命還重要的東西耶！'),
          ren('blush','我、我也不知道啊！'),
          ren('blush','就是……不想丟下他嘛。'),
          sor('smirk','……戀人的禮物？'),
          { speaker:'PLAYER', blank:true },
          ren('blush','……'),
          ren('blush','我可是修女，哪來的戀人？'),
          nou('smug','那就是家人囉？'),
          ren('apologize','也不是……'),
          any('sleepy',''),
          ren('meltdown','其實……我也想不太起來這個是怎麼來的了。'),
          sor('tease','……'),
          nou('bigsmileclose','……'),
          ren('arguecute','真的啦！'),
          ren('apologize','仔細想想根本沒有捨命撿回來的必要，可是……'),
          ren('blush','不知道為什麼，就是會難受。'),
          sor('salute','反正就是……妳超喜歡那個髮飾的吧？'),
          ren('blush','……嗯。'),
          sor('side','妳高興就好啦！反正我也狠狠教訓了那隻小偷龍，滿足滿足！'),
          nou('awkward',''),
          /* ══⚠⚠⚠ **AB 順序在這裡收場**（ver -1717，Ray：「AB 順序時……結束劇情，可點睡眠，
             隔天直接開始旅店分支。米夏在這邊就不用出場，也沒有審訊」）══
             先跑古墓的人（`tomb_misha_met`）在墓門已經與米夏正面對峙過，下面那一段
             （安雅打瞌睡→米夏注視→守夜）與那一夜、審訊都是**初見**的戲，全部跳過。
             跳的是拍不是段：這一段的 `flag`／`endStoryExplore` 照舊在收尾插。 */
          /* ══⚠⚠⚠ **米夏注視：半透明、一閃而過**（ver -1557，Ray：「在索拉娜滿足滿足後，
             有一拍安雅的 sleepy，在那一拍加入半透明 ci_mishastare 一閃而過，用脈動效果
             （同探索動畫）跳一拍就消失，se 播 heart beat 但只響一聲，與 ci 動畫同步」）══
             ⚠⚠ **它掛在 `sleepy` 這一拍，不是下一拍的 `terrify`** —— 順序是
               「她打瞌睡 → 眼前閃過那雙眼睛 → 才驚醒」。掛到 terrify 上就變成
               「先嚇到、才看到」，因果會反過來。
             ⚠⚠ **不是 `cg:`**（-1511 的註解原本說圖到了補 `cg:'CI_Misha_eyes'`，
               **那一版的作法已被這一條取代**）：插圖是「換一個畫面」、會走黑幕、
               會清場、而且要再一拍才收得掉 —— Ray 要的是**一瞬**，所以走
               `fx:'stare'`（`#storyFx` 那一層，下一拍的 `stopFx()` 自己收，
               §6.5「跳一拍就消失」）。 */
          any('sleepy','', { skipIf:'tomb_misha_met' }),
          /* ══⚠⚠⚠ **米夏注視那一拍 → 換曲**（ver -1520，Ray：「在米夏注視那一拍
             bgm 換成 Peritune_Glass_Cradle_loop(Anya & Misha)」）══
             ⚠ 順序 Ray 已經確認過，而線上本來就是這樣：**諾薇兒立繪 → 安雅 →
               米夏注視 CI** —— 這一拍就是第三拍，所以曲子掛在它身上。
             ⚠⚠ 這一拍的 `bgm` 只管**換曲的那一刻**；那一段期間由城上的 `bgmWhen`
               撐著（不然走一格就被打回 `portside`，見那一段的說明）。
             ⚠ **圖仍然沒有**（`CI_Misha_eyes`）—— 見上一段註解：圖到了補 `cg:` 在
               這一拍，不要另開一拍。曲子與圖是兩件事，曲子先接。 */
          /* ⚠⚠⚠ **CI 出在「`sleepy` 被點掉的那一拍」，不是 `sleepy` 那一拍本身**
             （ver -1560，Ray：「米夏 ci 太快出，要安雅 sleepy 被點掉的那一拍出」）——
             -1559 掛在 `sleepy` 上，於是她一打瞌睡那雙眼睛就已經在閃，
             玩家還沒讀完「她睏了」就先看到嚇人的東西。
             ⇒ 掛在**這一拍**：玩家點掉睏意的那一下，眼睛與驚嚇同時來。
             ⚠ 所以這一拍現在有三件事同時發生：閃過的 CI、她的 `terrify`、換曲。
               那是對的 —— 它們本來就是同一個瞬間。 */
          /* ⚠⚠ **點不掉**（`noSkip`，ver -1658，Ray：「米夏的劇情 CI 動畫不可點掉」）：
             這一拍台上有人（安雅），所以它本來就在等點擊 —— 擋的是「玩家連點兩下
             把那一閃吃掉」。⚠ 保護期**不寫在這裡**：這一拍沒有 `auto`，長度是
             `fx:'stare'` 自己的 `STARE_MS`，由那一支 `holdSkip` 報上來（鐵律 7）。 */
          Object.assign(any('terrify',''),
                        { skipIf:'tomb_misha_met', bgm:'glasscradle', fx:'stare', fxCi:'ci_mishastare', noSkip:true }),
          { skipIf:'tomb_misha_met', speaker:'PLAYER', text:'！！' },
          sor('ready','小公主怎麼啦？', { skipIf:'tomb_misha_met' }),
          any('talk','沒……沒事……', { skipIf:'tomb_misha_met' }),
          { skipIf:'tomb_misha_met', speaker:'PLAYER', text:'……' },
          nou('sleepy','', { skipIf:'tomb_misha_met' }),
          ren('smile','明天我們就多留一天吧，養精蓄銳，再往下一個目標去。', { skipIf:'tomb_misha_met' }),
          nou('risehand','好棒，帶薪休假。', { skipIf:'tomb_misha_met' }),
          nou('happy','安雅，我們明天……', { skipIf:'tomb_misha_met' }),
          any('talk','我、我累了。先回房間……', { skipIf:'tomb_misha_met' }),
          nou('surprise','啊。', { skipIf:'tomb_misha_met' }),
          nou('gossip2','看起來真的很累了呢。', { skipIf:'tomb_misha_met' }),
          ren('coldstare','……', { skipIf:'tomb_misha_met' }),
          nou('bigsmileclose','？？', { skipIf:'tomb_misha_met' }),
          ren('ask','大家先休息吧。真有什麼事的話，', { skipIf:'tomb_misha_met' }),
          ren('bow','還有他在嘛。', { skipIf:'tomb_misha_met' }),
          { skipIf:'tomb_misha_met', speaker:'PLAYER', blank:true },
          ren('bow','別這麼說嘛。', { skipIf:'tomb_misha_met' }),
          /* ⚠⚠ 稿上「T3以上分支」＝**多講一句**，所以走 `tierMin`（ver -858 就是
             為這種稿做的）不是 `needTier` —— 後者是 `actDue` 在判的，它擋的是
             **整段**，寫在一拍上一點作用都沒有（而且不會報錯）。
             ⚠ 門檻不是等於：寫 3 ＝「T3 以上」，日後有 T4 不必回頭改。
             ⚠ 看的是說話者（蕾娜）自己的段位，所以不必寫 `tierWho`。 */
          Object.assign(ren('smilesoft','我很相信你喔。'), { skipIf:'tomb_misha_met', tierMin:3 }),
        ]) },
        /* ══⚠⚠⚠ **兩小時後：安雅偷溜出房間**（ver -1511，Ray 的 Stage10-B 稿）══
           ⚠⚠ 觸發靠**時刻**不是「坐過幾次」：`settle()`（坐坐的收尾）會再問一次
             城鎮的 `actDue`（ver -1370 接的那條 `rerun`），所以坐完兩小時就演得到。
             稿上的「兩小時後」正是坐坐那兩小時。
           ⚠ `hourOfDay:[0,6]` ＝**跨過午夜之後**。那一段長談結束時是深夜（空中戰
             打完 23 點左右再走回旅店），而這一窗 `QUEST_LOCK` 把睡覺擋著、
             提示又指著「獨自坐坐」—— 正常玩法就是坐一次跨過午夜。
             ⚠ 玩家若不坐、在城裡亂走到午夜也演得到：那不是漏洞，
               「兩小時後」本來就是時間到了，不是非坐不可。
           ⚠ 名字欄空＝旁白（主角自己看到的），同旅店 `noSleep` 那一句的作法。 */
        /* ⚠⚠ **ver -1520：這一段的第一拍換曲**（Ray：「休息兩小時後，音樂換成
           Peritune_Echoed_Art」）—— 「休息兩小時」就是旅店的「獨自坐坐」，
           而坐完之後演到的正是這一段。那一段期間由城上的 `bgmWhen` 撐著。 */
        /* ⚠ ver -1717：`until:'tomb_misha_met'` ＝ AB 順序沒有這一夜（米夏那一段古墓已經演過）。 */
        { flag:'ep_night_anya_out', need:'ep_hairpin_talk', until:'tomb_misha_met', hourOfDay:[0,6], lines:[
          { speaker:'NARRATION', text:'（房門輕輕開了。）', se:'se_walk', auto:1400,
            bgm:'echoedart' },
          /* ⚠ ver -1557（Ray：「安雅輕輕溜出房間那一拍放安雅的 scare」）——
             名字欄仍是旁白（主角看到的），立繪是**畫面上的她**：
             那一拍要讀得出她是「怕被發現」不是「偷偷摸摸去玩」。 */
          { speaker:'NARRATION', text:'（安雅悄悄地溜出了房間。）', auto:1600,
            portrait:{ char:'ANYA', expr:'scare', show:true } },
          { speaker:'PLAYER', text:'……' },
          { speaker:'NARRATION', text:'（要自己跟上去嗎？還是要叫醒夥伴呢？）' },
        ] },
        /* ══⚠⚠⚠ **隔日：審訊**（ver -1511）══ 只有 M1（與蕾娜同行）那一條走得到：
           蕾娜是在上城區親眼看到米夏才說破安雅身分的，沒跟去就沒有這一段。
           ⚠ `hourOfDay:[8,18]` ＝隔天白天（那一夜的 `clockTo` 之後）。
           ⚠⚠ **ver -1519 起它是直接接上來的**：M1 那一段收尾加了 `goto:'inn'`
             （Ray：「蕾娜的拷問宣言之後直接接第二天劇情」），`clockToday:8` 又排在
             `goto` 之前 ⇒ 抵達旅店那一刻就是早上八點，這一段當場成立。
             **這一段本身一個字都沒改** —— 接戲的門是「抵達那一格」，不是這裡。 */
        /* ⚠⚠⚠ **`endStoryExplore:true` ＝這一段演完就把自由活動開回來**（ver -1527）。
           城上那一段的說明早就寫著這件事在等人接：「誰拔：翌日那道閘門的
           `storyExplore:true`（第二天醒來就關）…… **所以現在是關了就不會再開**。
           寫那一段時要記得在它上面補 `endStoryExplore:true`」——
           **這一段就是那一段**（稿上的 `[非線性Stage 10 B route結束]`）。
           · 不補的下場：審訊演完之後東泊**永遠**是劇情探索 —— 敲門約不出人、
             女角不排外出行程、餐飲街不換店。玩家讀到的就是「劇情斷在這裡」
             （Ray, ver -1527：「半夜敲淑女的門……之後沒有接上劇情」）。
           ⚠ 它與 §6.5.4.2 的旗是同一支（`free_explore_eastport`），誰插＝這一段，
             誰拔＝沒有人（鐵律 9）。
           ⚠⚠ **Stage 10-A 的入口是玩家自己飛過去的**（Ray 的稿：
             `[非線性Stage 10 A route開始]` 就掛在伊甸古墓的墓門那一段上）——
             所以這裡**不掛 `goto`**，也不該有人在這裡指路。實測：審訊演完
             → 出航 → 降落伊甸古墓 ⇒ `tomb_gate` 那一整段正常演出。 */
        /* ── M2 的第二天（ver -1727）：那一夜收尾 `goto:'inn'` 到這裡就直接播簡報，不必走出旅店。
           `ep_night_mi_done` 一起要（那一夜過完），`until:'tomb_done'` 同 onLeave 那一份。 */
        { flag:'ep_leave_tomb', need:['ep_m2_route','ep_night_mi_done'], until:'tomb_done',
          sides:{ RENNA:'L' }, lines:atStage(13, EP_LEAVE_TOMB_LINES) },
        { flag:'ep_interrogate', need:'ep_m1_route', hourOfDay:[8,18],
          endStoryExplore:true,
          sides:{ RENNA:'L' }, lines:atStage(13, [
          /* ⚠⚠ **ver -1520：第二天開始用 `bgm_result`**（Ray 原話）——
             掛在這一段的第一拍（＝第二天的第一段戲）；那一整天由城上的
             `bgmWhen` 撐著（`need:'ep_night_mi_done'`，**沒有終點**，見那一段）。 */
          Object.assign(ren('holdfile','好的，安雅小姐。'), { bgm:'result' }),
          ren('holdfile','雖然一路上受到您許多幫助，但您畢竟是敵國人士。'),
          any('silent','……'),
          ren('coldstare','雖然這樣對您很殘酷，但是請您諒解。'),
          ren('commandsoft','諾薇兒修女。'),
          nou('concern','……'),
          /* ⚠ 紙袋音走既有的 `se_openletter`（Ray -1511：「拆電報用的那個音效」）——
             §6.6：音效表只有一份，不要為了一個紙袋名字另外加一支檔案。 */
          { speaker:'NARRATION', text:'', se:'se_openletter', auto:1200 },
          any('shy','……！'),
          ren('smile','這是宮廷果仁蜜餅。'),
          any('nervous','！！'),
          ren('smile','焦糖卡士達。'),
          ren('smile','甜栗蒙布朗。'),
          any('panic','？？？？？'),
          ren('bow','只要您如實回答我的問題，就可以自由享用。'),
          sor('scare','嗚哇——壞心眼——'),
          ren('holdfile','咳哼。'),
          ren('ask','那麼，安雅小姐。您的出身是紫月的哪一個國家呢？'),
          any('silent','……'),
          ren('holdfile','不說……是嗎？'),
          ren('ask','諾薇兒修女。'),
          nou('risehand','有！'),
          ren('bow','請選一個妳喜歡的點心享用吧。'),
          any('panic','！！！！'),
          /* ⚠⚠⚠ **插圖還沒有檔案**（稿上：諾薇兒拿著點心心虛遮嘴、眼睛往旁邊閃躲，
             安雅傷心地看著她）—— Ray -1511：「先不放圖，gpt 爆了，後面補」。
             圖到了就把 `cg:'…'` 補在諾薇兒那兩拍上、並在下一拍 `cg:null` 收掉
             （§6.5：插圖是持續狀態，收圖走黑幕）。 */
          nou('covermouth','……'),
          /* ⚠ ver -1520（Ray：「諾薇兒的好好吃立繪用 Lookaway」）——
             原本是 `bigsmileclose`。⚠ 檔名是 `Nouvelle_SI_Lookaway.webp`（大寫 L），
             但腳本寫的是 `speakers.js` 的**差分鍵** `lookaway`，不是檔名。 */
          nou('lookaway','好好吃。'),
          sor('die','從來沒看過這種酷刑……'),
          ren('smile','那麼，安雅小姐，可以回答我的問題了嗎？'),
          any('talkshy','……'),
          ren('sigh',''),
          ren('write','好啦。審訊紀錄結束。未能取得……情……報。'),
          any('nervous','？？'),
          ren('smile','對不起喔，這是例行公事。'),
          sor('amaze','原來只是做做樣子啊？'),
          ren('bow','作為賠禮，請盡情享用這些點心吧。'),
          any('shy',''),
          /* ⚠⚠ **ver -1520**（Ray：「蕾娜說出謝索洛夫殿下的時候 bgm 改
             Peritune_Glass_Cradle_loop(Anya & Misha)」）—— 與米夏注視那一拍同一首：
             那一首的使用場景 Ray 括號裡就寫著「Anya & Misha」，而這一句正是
             把安雅與米夏綁在一起說破的那一刻。
             ⚠ **這一段之後沒有人把它換回來** —— 城上的 `bgmWhen` 只到「第二天起
               用 result」為止，所以走出旅店那一格就會回到 `result`。
               要讓它撐到某一段為止，就在 `bgmWhen` 補一條排在 result 上面（等 Ray 定）。 */
          Object.assign(ren('talkserious','安娜˙謝琳娜˙謝索洛夫殿下。'), { bgm:'glasscradle' }),
          any('terrify',''),
          nou('shock2','謝索洛夫……？'),
          sor('surprise','殿下？'),
          any('desperate',''),
          ren('talkwork','看來我沒有猜錯呢。'),
          ren('invite','謝索洛夫皇國的第二皇女。'),
          sor('surprise','小公主竟然真的是公主？'),
          any('desperate','……'),
          nou('cringe','蕾娜小姐是怎麼……'),
          ren('talkwork','從她第一次啟動遺蹟的時候就懷疑了。'),
          ren('talkserious','原因……我不能說，但是昨天見到那個少年就確定了。'),
          ren('ask','那是您的哥哥，米海爾˙約瑟˙謝索洛夫第一皇子吧？'),
          any('silent','……'),
          ren('holdfile','那可是在北方戰場給帝國製造不少麻煩的人物……沒想到如此年輕。'),
          any('talk','我們是……雙胞胎。'),
          nou('surprise','那不就只有十六歲而已嗎？'),
          ren('holdfile','沒錯。而那個十六歲的少年早在兩年前就已經讓北方軍吃盡苦頭。'),
          ren('holdfile','當時戰區指揮官莫雷昂伯爵的評價是——'),
          ren('ask','『惡夢般的非人之力』。'),
          sor('confuse','惡夢……'),
          nou('risehand','我申請為安雅小姐的宗教法廷辯護人！'),
          ren('awkward','沒有要審判她啦。'),
          /* ⚠ ver -1520（Ray 指定）：原本是 `die`，改成 `evaluateclosemouth`。 */
          ren('evaluateclosemouth','我相信安娜殿下沒有惡意，但是……'),
          ren('evaluate','貴族這種東西，有時候就是身不由己，不是嗎？'),
          any('silent','……'),
          ren('front','這件事我暫時不會上報聖王廳。還請安娜殿下再隨我們探訪遺蹟吧。'),
          any('shy','……'),
          nou('surprise','欸？可以那樣嗎？'),
          ren('smile','佈達給我們的任務本來就是那樣。安娜殿下的身份，也只是我「瞎猜」的而已。'),
          ren('sigh','如果在審訊報告裡寫「嫌疑人因為想吃蒙布朗招供」，那才有問題。'),
          any('silent','……'),
          ren('stare','這麼處置，安娜殿下您意下如何呢？'),
          any('talk','……'),
          any('talkshy','安雅……'),
          sor('amaze','什麼？'),
          any('argue','請像以前一樣……叫我安雅……'),
          any('argue','我……只想當安雅而已！'),
          nou('covermouth','安雅……'),
          ren('awkward','對不起啊，使了壞心眼呢。'),
          /* ⚠⚠⚠ **插圖還沒有檔案**（稿上：諾薇兒抱安雅）—— 同上，圖到了補 `cg:`。 */
          sor('lauaghbig','那我就像以前一樣，叫小公主啦！'),
          ren('sigh',''),
          { speaker:'PLAYER', blank:true },
          ren('arguecute','還不都要怪你叫我起床……'),
          ren('blush','半夜敲淑女的門，可是很失禮的喔。'),
        ]) },
        /* ══⚠⚠⚠ **那一夜：奪回髮飾**（ver -1388，Ray 交稿）══════════════════════
           ⚠⚠⚠ **好感的門已經拿掉了**（ver -1489，Ray：「把髮飾事件的好感觸發鎖
             拿掉，讓髮飾劇情必跑」）：原本是 `needTier:{renna:3}`，照 -1387 那份稿的
             「若蕾娜 T2 隔日正常探索／若蕾娜 T3 …」分兩條。
             現在**沒有 T2 那一條** —— 只要 `ep_bel_back` 演完，任何好感都會跑這一段。
           ⚠⚠ 為什麼是拿掉而不是把門檻降到 1：**門檻 1 仍然是一道門**，
             而「必跑」的意思是這一段不再由好感決定（鐵律 9：旗與門要答得出
             「誰擋的」—— 答案是「沒有人擋」就不該留一個永遠成立的條件在那裡，
             下一個人會以為它還有作用）。
           ⚠ `needTier` 這個機制**留著**（`modules/town.js` 的 `actDue`）：它是通用的
             一格，只是目前**沒有任何一段在用**。
           ⚠⚠ 它掛在**走進旅店**那一次抵達，不掛時刻：`ep_bel_back` 演完玩家本來就
             要回旅店休整，而**睡覺鈕一按就跳到隔天 07:00**（`sleepFlag` 已經開著）
             —— 掛 `hourOfDay` 等於讓玩家先睡過去再也演不到。
           ⚠ 站位沿用 `ep_day2` 那一幕的安排（只覆寫 `RENNA:'L'`，其餘吃本位 ⇒
             左：蕾娜・諾薇兒／右：索菈娜・安雅，兩邊各兩人，§6.5）。
           ⚠⚠ **稿上幾處說話者與立繪對不上，照立繪判**（同 -1346 安雅那三拍的作法）：
             「諾：『諾薇兒，安靜下！』」配 `Sorana_*` ⇒ 索菈娜；「安：『快下降！』」
             配 `Nouvelle_*` ⇒ 諾薇兒。那兩處在下一段（追逐）裡。
           ⚠ 四個表情稿上有、線上還沒有圖 ⇒ **用最近的既有差分頂著**（Ray：「立繪先沿用」）：
             索菈娜 `laughbig`→`laugh`。圖交了再換回來。
             （蕾娜的 `shock`／`think`、諾薇兒的 `shock2` 現在稿上寫什麼就是什麼，ver -1555。）
           ⚠ `goto:'@belisar:greathall'` ＝停船、進主廳（追逐那一段接在那裡）。 */
        /* ══⚠⚠⚠ **改由「回房睡覺」觸發**（ver -1396，Ray：「強制回到東泊時的睡覺
           要處於可點狀態，但點下不會睡到隔天，會在一小時後起來移動到旅店大廳，
           觸發索菈娜對話」）══
           `sleepFirst:{ hours:1 }` ＝ 這一段**不是抵達要演的**，是**按下睡覺鈕**才演的；
           而且那一覺只睡 `hours` 小時（躺下去睡不著，爬起來想溜出去 ——
           索菈娜那句「想去哪啊？」正是等在大廳堵他）。
           ⚠⚠ 掛在**這一段自己身上**，不另開一個節點欄位（鐵律 8）：
             `actDue` 的那一整套門（`need`／`needTier`／`until`／`hourOfDay`…）
             就地全部適用 —— 另寫一份「這一晚能不能睡」的判斷必然與它走鐘。
           ⚠⚠ **小睡跟著這一段走**（ver -1489 起沒有好感的門，所以是「每一次」）：
             `ep_bel_back` 演完之後的第一次按睡覺一定是那一小時的小睡 ——
             這一段自己的 `flag` 演完就記，`actDue` 下一次就跳過它，
             之後按睡覺就是正常睡到隔天。
             ⚠ 舊版這裡是「`needTier` 連小睡一起管」（T2 那一晚睡得著、直接到隔天）
               —— 那一條分歧已經不存在了。
           ⚠ 它**不需要**另一支旗來收尾：這一段自己的 `flag`（`ep_night_raid`）
             演完就記，`actDue` 下一次就跳過它 ⇒ 之後按睡覺就是正常睡到隔天。 */
        {  flag:'ep_night_raid', need:'ep_bel_back',
                 sleepFirst:{ hours:1 },
                 /* ⚠⚠⚠ ver -1416：**`goto:'@belisar:greathall'` 已拿掉**（Ray：
                    「那傢伙比你還急之後任務探索…可以出航」）—— 強制轉場留著的話
                    人會被直接搬進古城，那三條限制一條都碰不到。改成**插旗**，
                    由玩家自己出航飛過去（說明在檔頭的 `QUEST_LOCK`）。 */
                 sides:{ RENNA:'L' }, lines:[
          sor('tease','想去哪啊？'),
          { speaker:'PLAYER', blank:true },
          sor('tire','少來了，大家想的都一樣啦？'),
          nou('steady','蕾娜小姐重要的髮飾，一定要奪回來！'),
          any('steady','嗯、嗯！'),
          ren('tire','……不要鬧了。'),
          nou('surprise','蕾娜小姐！'),
          ren('lookawaytalk','不要為了那種東西增加隊伍風險。'),
          nou('shock','可是……！'),
          ren('smile','謝謝妳們，有這份心意我很感激。'),
          /* ⚠⚠ ver -1433（Ray：「`walk` 在『喂你倒是聽我說話啊』的時候就播」）——
             聲音要**壓在她那一句上**：他是在她還在講的時候就走掉的，那個時間差
             正是這一句的笑點。-1416 原本掛在下一拍（主角的空白框），那就變成
             「她講完了，他才動」。
             ⚠ 這兩拍都是主角**走開**不是跑（`se_steps` 是跑步聲）。 */
          Object.assign(ren('argue','可是——喂你倒是聽我說話啊！'), { se:'se_walk' }),
          { speaker:'PLAYER', blank:true },
          /* 「臉紅。」＝**只有立繪沒有台詞**的演出拍（台上有人 ⇒ 點擊推進，§6.5 -628）。 */
          ren('shockcalm',''),
          ren('argue','不可以……你去的話，我扣你分喔！'),
          sor('tease','哈，我可沒有分給妳扣喔。'),
          ren('meltdown','……'),
          sor('side','坦率點啦，別老端著貴族架子。'),
          ren('argue','我哪有貴族架子！'),
          sor('remind','不敢麻煩別人，那也是架子啊。'),
          sor('idea','再說了，白天那傢伙那麼弱，沒什麼好怕的啦。'),
          nou('expain2','而且……現在整個中庭水都灌進來了，說不定……'),
          sor('amaze','就可以停船了？諾薇兒，天才？'),
          any('clap',''),                 // 面無表情鼓掌
          nou('awkward',''),
          ren('cry','你們真是……'),
          /* ⚠ ver -1416（Ray：「配的音是 walk」）：這兩拍是主角**走開**，不是跑 —— `se_steps` 是跑步聲。 */
          { speaker:'PLAYER', blank:true, se:'se_walk' },
          sor('smirk','怎麼那傢伙好像比妳還急呢？'),
          /* ⚠ 最後一拍插兩支旗（演完才記，同城鎮通則）：
             `ep_hairpin_hunt` ＝任務探索開始（`QUEST_LOCK`）；
             `belisar_land_ok` ＝古城從現在起降得下去（-1279 那道門等的就是它）。 */
          ren('lookfaropen','', { flags:['ep_hairpin_hunt','belisar_land_ok'] }),   // 遠望
          ] },
          /* ── 諾薇兒：20:00 之後 ── */
          { flag:'ep_end_nou', need:'ep_date_nou', hourOfDay:20, lines:[
            nou('bigsmileclose','謝謝你陪我，今天很開心。'),
            nou('think','蕾娜小姐好像回來了呢，不知道有沒有什麼收獲？') ] },
          /* ── 諾薇兒：20:00 之前 ── */
          { flag:'ep_end_nou', need:'ep_date_nou', lines:[
            nou('bigsmileclose','謝謝你陪我，今天很開心。'),
            nou('think','蕾娜小姐還沒回來呢。真是辛苦。') ] },
          /* ── 安雅 ── */
          { flag:'ep_end_anya', need:'ep_date_anya', lines:[
            any('talkshy','今天……謝謝你。'),
            any('talkshy','下次……我請你。') ] },
          /* ── 索菈娜：打過賞金獵人 ── */
          { flag:'ep_end_sor', need:'ep_guild_sor', lines:[
            sor('lauaghbig','今天真過癮，哈哈！'),
            Object.assign(sor('idea','下次也要找我一起玩喔！'), { aff:{ sorana:5 } }) ] },
          /* ── 索菈娜：沒打 ── */
          { flag:'ep_end_sor', need:'ep_date_sor', lines:[
            sor('lauaghbig','這地方也蠻有趣的嘛。'),
            Object.assign(sor('idea','下次再一起玩吧！'), { aff:{ sorana:5 } }) ] },
          /* ══⚠⚠ 晚上碰到蕾娜（ver -1346）══ 「不論有無約會，**若沒有觸發巧遇蕾娜**，
             …回到旅店時就會碰到蕾娜。」
             ⚠ `skipIf` 不是 `actDue` 的欄位 —— 用 `until:'ep_renna_met'`
               （那支旗立了就不再演，＝下午已經在大學碰過了）。
             ⚠ 這一段插 `ep_renna_night` ＝ **睡覺鈕從此跳得出來**
               （節點的 `sleepFlag` 讀它），而且四扇門的蕾娜跟著亮回來
               （`innDoors` 第一列）—— 一支旗三個用途，但它只回答一件事：
               「她今晚回來了沒」（鐵律 9）。
             ⚠⚠ **「獨自坐坐等到她」那一版還沒接**（稿上另有三句）：坐坐坐完走的是
               `inn.js` 的 `runBranch`，不會重跑 `actDue` —— 要接得動那一支。
               現在走得到的是「進旅店碰到她」這一版；而 20:00 的閘門本來就會把玩家
               強制抓回旅店（＝一次抵達），所以不會卡死。已回報。 */
          { flag:'ep_renna_night', need:'ep_arrive', until:'ep_renna_met',
            hourOfDay:20, sides:{ RENNA:'L' }, lines:[
            ren('curious','啊，回來了。'),
            ren('front','有找到一些資料了，明天就出發，早點休息吧。') ] },
          /* ⚠ 下午已經在大學碰過（`ep_renna_met`）⇒ 上面那一段被 `until` 擋掉，
             但**睡覺鈕還是要開** —— 所以另給一段只插旗的安靜抵達。
             稿上沒有台詞，那就沒有台詞（空 `lines` 由 `actDue` 取到之後直接記旗）。 */
          /* ⚠⚠ **不等 20:00**（ver -1360）：巧遇那一段演完會把人**直接推回這裡**
             （大學那一格的 `goto:'inn'`），所以這一段就是那一次抵達要演的 ——
             再掛 `hourOfDay:20` 等於推回來卻什麼都不演，玩家會以為壞了。
             ⚠ 上面那一段（沒巧遇的那一版）照舊等 20:00：那一條是「回旅店時碰到她」。
             ⚠⚠ 連帶：`sleepFlag:'ep_renna_night'` 會在**下午**就解鎖睡覺 ——
               這是 Ray 這一版指定的節奏（推回旅店＝今天的事辦完了）。
             ⚠⚠⚠ **這一版沒有「啊，回來了。」**（ver -1396，Ray：「巧遇是跟蕾娜
               一起回來的所以不會講這句話」）—— 那一句是「你自己回來了、她先到了」
               的招呼，而這條路上兩個人是**一起**走進門的。
               ⚠ 這正是 ver -1360 那句交代的原意：「從『有找到一些資料了』開始跑」
                 —— -1360 的註解把它讀成「那一段的第一句」，於是招呼語被留著，
                 而**上面那一段的第一句剛好也是招呼語**，所以看起來很合理。
                 ⇒ **『從某一句開始跑』要照字面找那一句，不要換算成「第幾句」。**
               ⚠ 交接檔 -1395 把「蕾娜不會說『啊，回來了』」列成重現不出來的疑案 ——
                 那不是 bug，是 Ray 要的行為；現在它由這裡保證。 */
          { flag:'ep_renna_night', need:'ep_renna_met', sides:{ RENNA:'L' }, lines:[
            ren('front','有找到一些資料了，明天就出發，早點休息吧。') ] },
        ] },
    },
  },

  /* ══════════════════════════════════════════════════════════════════════
     平原古道（ver -1382；Ray：「古道圖齊了　接上」）
     ──────────────────────────────────────────────────────────────────────
     權威規格：`resources/background/_plainsroad_spec.md`（美術交件，含拓樸／向數／
     色系／逐格畫面要求）；佈局圖 `resources/map/_layout_plainsroad.png`。
     **這裡照抄，一格都不改**（憲法 ver -907：拓樸是 Ray 的設計，不是我的）。

     **6 格・5 邊・環 0・2 抉擇點・2 末端・連結型**：

              @ 貝利薩爾遺址
                    |
              [溪谷口 ravine]      ← 跨圖出口・rest
                    |
        [古井驛 well] — [草海 sea]        ← 抉擇點 ②
                    |
      [烽燧臺 beacon] — [里程碑 stone]    ← 抉擇點 ①
                    |
              [道口 entry]         ← 跨圖出口・入口・rest
                    |
              @ 東方泊地

     ⚠⚠ **溪谷口不畫新圖**（Ray 指定）：直接用現有的 `Belisar_Exterior_*`（四時段都在）。
       它空出來正是因為貝利薩爾的入口 ver -1377 換成了大中庭（`Belisar_GreatCourt_day`）
       —— 那一步與這一張圖是同一件事的兩半。
     ⚠ **地名不帶方位**（規格書）：東泊在**東北**、古城在**西南**，寫「東口／西口」
       會與地理相反。
     ⚠ `mist` **不寫**＝有霧、走過才亮（規格書：沒人帶路 —— 夏爾森林的 `mist:0`
       是索菈娜帶路的特例）。
     ⚠ `wilderness:true`＝野外沒有門可以關（19:00 全域打烊不罩，同貝利薩爾）；
       `storyExplore:true`＝不是城，女角不排外出行程（§6.5.4.2）。
     ⚠⚠ 兩端 `rest:true`（安全區，§6.5.4.4 的第四條結算路徑）＝**連結型地圖的頭尾**，
       而且**入口那一格不可以有戰鬥**（§6.5.2：它是遭遇戰的復活點）。
     ⚠⚠⚠ **`wildSpawn` 先不給** —— Ray 還沒給這一帶的敵人卡（同卡耶爾山谷那一筆）。
       沒有它就不出怪，**不會壞**；卡來了再補，`pickEndNode()` 那一套自己會把
       結算怪擺到「你沒走進來的那個出口」（§6.5.4.3 的 ver -895/-898）。 */
  plainsroad: {
    name: '平原古道',
    storyStages:[9,null],   // ver -1739 章節窗：窗外這座城的劇情一律不觸發（modules/town.js 的 storyWindow）
    entry: 'entry',
    /* ⚠ 短名（`bgmSrc` 查不到就回頭問 `ASSETS.bgm_prairie`，ver -1398）。 */
    bgm: 'prairie',   // ver -1408，Ray：「PerituneMaterial_Prairie4_loop 平原古道用這一首」
    wilderness: true,
    storyExplore: true,
    /* ══ 小地圖（ver -1395，美術交件）══════════════════════════════════════
       6 格全部有點。
       ⚠⚠ 座標**照抄** `resources/map/_spots_plainsroad.json`（`tools/map_layout.py` 從
         `script/town.js` 的連線算出來的那一份）—— 一個數字都不要用眼睛估：
         圖上那顆點與這裡的數字是**同一次算出來的**，才不會走鐘（憲法 §6.5.4.4）。
       ⚠ 這張**有迷霧**（城上沒寫 `mist:0`）：沒走到的格子蓋在整片黑霧底下，
         走過的地方才化開（ver -1392）；全部踩過霧就整片撤掉（ver -1393）。
       ⚠ 第一次上線不掛 `?v=`（新增不是同名覆蓋）。 */
    /* ⚠⚠⚠ **ver -1447：小地圖的羊皮紙還是 6 格那一版，要重畫**（美術）——
       這一組座標是**新拓樸的版面**（10 格），方向與相對位置全部自檢過（見下）。
       在新的紙交件之前，畫面上會是「墨點與中文地名對，但底下的速寫與草書只有
       原本那 6 格」。⚠ 那是**看得出來的缺件**，不是壞掉；比留著 6 格的舊座標好
       —— 舊座標會讓探索率永遠停在 5/5＝100%，而實際上有一半的路沒走過（說謊）。
       ⚠ 新紙交件時要**同名覆蓋 ＋ 跳 `?v=`**（§5 ver -650）。 */
    map: {
      img: 'resources/map/map_plainsroad.webp?v=62fc80b7',
      /* ⚠⚠ **版面是菱形**：石塚群往上分左右兩條（碎石坡／枯木林），在風蝕岩匯合。
         那四條邊因此是 **L 形的**（先左／右再上），同貝利薩爾那三條 ——
         `script_lint.py` 會發提醒，**那是預期中的**，不要「修」掉。
         ⚠ 主軸維持在 x≈0.495（道口→風蝕岩→狹窄溪谷一條直線），兩條支線
           （烽燧臺 0.300、古井驛 0.740）與分岔（0.330／0.660）掛在兩側。 */
      spots: {
        ravine:[0.4300, 0.0850], gorge:[0.4300, 0.2150], windrock:[0.4300, 0.3450],
        scree:[0.4300, 0.4800],  deadwood:[0.7000, 0.4800],
        sea:[0.4300, 0.6250],    cairn:[0.7000, 0.6250],  well:[0.8800, 0.6250],
        beacon:[0.1200, 0.7850], stone:[0.4300, 0.7850],
        entry:[0.4300, 0.9300],
      },
    },
    /* ══⚠⚠ **一步 30 分鐘**（ver -1447，工單 `_plainsroad_spec.md`「時間：靠 `stepMin`
       不是靠格數」）══ Ray：「確保玩家踏入古城前就把時間磨到**至少 17:00**」。
       最短 6 步＝3 小時、迷霧下預期 12 步＝6 小時（11:00 出發 → 17:00）。
       ⚠ 那只是「預期」不是保證（直直走就只有 3 小時）—— 真正的保證是
         `belisar` 上那一格 `arriveNotBefore:17`（見那一座城）。兩件事都要有。 */
    /* ⚠ ver -2195（Ray：「古道平原每移動一格增加 1 小時」）：30 → 60。 */
    stepMin: 60,
    nodes: {
      /* 道口：古道自東泊的丘陵下來，遠處右緣看得到海灣。**只有兩條路**。 */
      entry:  { bg:'plains_entry',  name:'平原古道　道口',   rest:true, noWild:true,
        exits:{ up:'stone',  down:'@eastport:dock' },
        walk:{ '@eastport:dock':{ min:120 } } },   // ver -2195：古道 ⇄ 驛站 2 小時（回程同價）
      /* 里程碑：風化的古代里程碑立在岔口 —— 抉擇點①（正前一條、左邊一條＋身後）。 */
      stone:  { bg:'plains_stone',  name:'平原古道　里程碑',
        exits:{ up:'sea',    left:'beacon', down:'entry' } },
      /* 烽燧臺：塌了半邊，站在白灰岩脊上。**盡頭**（只有 `back`，引擎現算成來時的反向）。 */
      beacon: { bg:'plains_beacon', name:'平原古道　烽燧臺',
        exits:{ back:'stone' } },
      /* 草海：及腰的草幾乎吞掉路面 —— 抉擇點②（正前一條、右邊一條＋身後）。 */
      /* ⚠⚠ **抉擇點②：對的路 vs 整個死區**（ver -1461，Ray：「不用環　做岔路跟死路」）
         —— 上＝碎石坡（**對的路**，一路通到城外）、右＝石塚群（**死區**：往上是枯木林、
         往右是古井驛，兩條都是死路）。有霧時兩邊看起來一樣，走錯要原路退回來。
         ⚠ 這張圖**沒有環**：整張是一棵樹（11 格・10 邊），所以「走錯」是真的會罰時間，
           不是繞一圈自己接回去。 */
      sea:    { bg:'plains_sea',    name:'平原古道　草海',
        exits:{ up:'scree', right:'cairn', down:'stone' } },
      /* 古井驛：廢棄驛站與一口古井。**盡頭**。 */
      /* ⚠ 死路（ver -1461）。 */
      well:   { bg:'plains_well',   name:'平原古道　古井驛',
        exits:{ back:'cairn' } },
      /* ══⚠⚠⚠ **ver -1447：6 格 → 10 格**（Ray：「平原古道太小了，擴成迷宮，
         大概 10 格，確保玩家踏入古城前就把時間磨到至少 17:00。倒數最後一格是
         狹窄溪谷」；工單與地形／色系規格在 `resources/background/_plainsroad_spec.md`）══
         **10 格・10 邊・環 1**：石塚群往上分左右兩條（碎石坡／枯木林），
         在風蝕岩匯合 —— 有霧時兩條看起來一樣，走錯要繞回來但**不會卡死**
         （兩半等長）。死路仍然只有兩條（烽燧臺、古井驛）。
         ⚠⚠ **`ravine`（溪谷口）由 `gorge`（狹窄溪谷）取代**（工單：「Ray 要的是窄谷」）
           —— 連同它那一段 `ep_bel_sight` 一起搬過來。
           ⚠ 那一段原本借的是 `Belisar_Exterior`（古堡外觀），所以「裡面有燈光！」
             說得通；現在這一格是**窄谷**。台詞沒有改（那是 Ray 的稿），
             但**如果讀起來不對，要換的是台詞不是背景** —— 跟他確認過再動。
         ✔ ver -2011：dawn／dusk／night 早在 -1486 就交齊（「平原古道 20 張到齊」），這五格已改回基底名、拿掉 `noTime`。
           以下是當時暫接的紀錄。
         ⚠⚠⚠ **五張新圖目前只有 `_day`**（`Plains_Cairn`／`Scree`／`Deadwood`／
           `Windrock`／`Gorge`），所以這五格的 `bg` **暫時直接寫到帶尾綴的檔名
           ＋ `noTime:true`**，不是寫基底名。理由：
           · 候選鏈在 `Dawn`／`Dusk` 會退回 `_Day`（沒問題），但 **`night`／`midnight`
             的退路是 `Dusk→DD→無時段`，一個都不存在 ⇒ 夜裡走到這五格會是
             「整片空背景，而且沒有任何錯誤訊息」**（§6.5.4 的 -910 一次踩到六格）。
             主線那一趟是白天出發、傍晚抵達碰不到，但**自由探索碰得到**。
           · `noTime:true` ＝**只試不帶時段的那一個名字**（§6.5.4）—— 名字本身就是
             `Plains_Gorge_day`，所以**四個時段都命中同一張、而且一個 404 都不發**。
           ⚠⚠ **這是暫接，不是規格**：美術還欠 **15 張**（dawn／dusk／night × 5）。
             圖一交齊，這五格就改回基底名（`bg:'plains_gorge'`）**並拿掉 `noTime`**
             —— 忘了改的症狀是「走一整天天色都不會變」，不會壞但看得出來。 */
      /* 石塚群：一片矮石堆（古代路標堆），路在此分成左右兩條 —— 抉擇點③。
         ⚠ 荒蕪梯度的轉折點（工單 §荒蕪梯度）：它原本是全線最綠的一張，已重畫。 */
      cairn:  { bg:'plains_cairn', name:'平原古道　石塚群',
        exits:{ up:'deadwood', right:'well', left:'sea' } },
      /* 碎石坡：碎石鋪成的緩坡，路沿坡往上。 */
      scree:  { bg:'plains_scree', name:'平原古道　碎石坡',
        exits:{ up:'windrock', down:'sea' } },
      /* 枯木林：一小片枯死的樹幹，路從中間穿過。 */
      /* ⚠ 死路（ver -1461）：它的圖是「路從中間穿過」—— 走進來看得到路往前延伸，
         但那一段已經斷了。**少接只是「那邊沒路」，可以接受；多接才是說謊**（憲法 §6.5.4.3）。 */
      deadwood:{ bg:'plains_deadwood', name:'平原古道　枯木林',
        exits:{ back:'cairn' } },
      /* 風蝕岩：被風蝕成蕈狀的孤岩，兩條路在此匯合。
         ⚠⚠ **`right:'deadwood'` 是 L 形的邊**（工單寫的是 `left`）：
           版面上 `scree` 在石塚群的左邊、`deadwood` 在右邊，而風蝕岩要**直接在
           碎石坡的正上方**（`scree.up`／`windrock.down` 那一條要正交）——
           於是枯木林那一條只能是轉折的 L（先右再下），同貝利薩爾那三條。
           工單那一行假設的是另一種版面，**版面是這裡定的，所以以這裡為準**。
           ⚠ `script_lint.py` 會對 L 形邊發提醒 —— 那是預期中的，不要「修」掉。 */
      /* ⚠ 這一格的圖畫得出三條路，這一版只用了兩條（`up`／`down`）—— 同上，少接無妨。 */
      windrock:{ bg:'plains_windrock', name:'平原古道　風蝕岩',
        exits:{ up:'gorge', down:'scree' } },
      /* 狹窄溪谷：兩側岩壁夾著一條路，谷底一道細流 —— **倒數最後一格**（Ray 指定）。
         ⚠ ver -1447 由 `ravine`（借貝利薩爾外觀圖）換成這一格，見上面那一段的說明。
         ⚠ **那一頭不給陸路回程是對的**（同 -1358 的理由）：`belisar.entrance` 的
           「下」已經是**出航**（`sail:{}`），而 §6.5.4「出航先擺，『下』不能被
           『回去』擠掉」。走路過去、搭船離開 —— 不會卡死。 */
      /* ══⚠⚠⚠ **狹窄溪谷那一段：騎術**（ver -1448，Ray 交稿）══
         ⚠ ver -1459 起這一格是**倒數第二**（最後一格是城外，見下面 `ravine`）——
           「好窄喔，難怪不能騎馬來！」講的正是這一條窄谷，落在這裡才對。
         ⚠ 旗由 `ep_bel_sight` 改成 **`ep_bel_gorge`**：那支旗是「看到城裡的燈光」
           那一段的（現在還給城外那一格了），兩段是兩件事 ⇒ 兩支旗（鐵律 9）。

         ⚠⚠ **站位：蕾娜改站右**（`sides:{RENNA:'R'}`）。理由是台上有四個人，
           而諾薇兒是這一段講最多話的（12 拍裡佔 5 拍）：
           · 她的本位是左，`ART.renna.side` 也是左 ⇒ 不覆寫的話兩個人擠同一側，
             第 2→3→4 拍會「諾→蕾→諾」連換兩次卡（§6.5：那是閃爍不是演出）。
           · 改成**左邊只有諾薇兒、右邊蕾／安／索輪轉**：輪轉 4 次，而且最常講話的
             那一位從頭到尾不動。反過來把諾薇兒翻到右邊是 5 次、而且她自己一直被換掉。
           ⚠ §6.5 那條「蕾娜碰到安雅就放左」講的是**兩人同台**；四個人同台時
             上位規則是「同邊換人一律走抽牌輪轉」，這裡照它走。
           ⚠ 蕾娜 `mirror:false` ＝換邊就是換邊，不翻（§6.5 明文：分兩邊優先於站位原則）。
         ⚠ 最後兩拍（蕾娜的表情、安雅 nervous）**沒有台詞**：台上有人的無台詞拍
           要點擊才推進（§6.5 的 -628）—— 那兩個表情就是這一段的收尾。
         ⚠⚠ 蕾娜那一拍**依好感段位換表情**（Ray：「T2 以下 scarejump／T3 以上
           shockcalm」）⇒ 走 `portrait.exprByTier`（**門檻不是等於**，§6.5 的 -772）：
           `{1:'scarejump', 3:'shockcalm'}` ＝ T1/T2 嚇一跳、T3 以上只是無言。
           ⚠ 它掛在 `portrait` 上不是掛在 line 上，所以這一拍不用 `ren()` 那個縮寫。
         ⚠ 這一格是 `rest`（安全區），而 `actDue` 排在 `restActDue` 前面，
           所以這一段會先演；何況這一趟還沒打過架，安全區本來就不作動。 */
      gorge:  { bg:'plains_gorge', name:'平原古道　狹窄溪谷',
        exits:{ up:'ravine', down:'windrock' },
        walk:{ ravine:{ min:120 } },   // ver -2195（Ray）：溪谷 → 城外 2 小時
        acts:[ { flag:'ep_bel_gorge', need:'ep_day2', sides:{ RENNA:'R' }, lines:[
          nou('surprise','好窄喔，難怪不能騎馬來！'),
          nou('awkward','是說我也不會騎就是了。'),
          ren('ask','是啊，只有我跟安雅小姐通騎術，人數對不上嘛。'),
          nou('surprise','咦？安雅也會嗎？'),
          any('curious','會。'),
          nou('bigsmileclose','好厲害！'),
          sor('idea','我的話什麼都能騎喔！'),
          { speaker:'PLAYER', blank:true },
          sor('tease','……不相信？給我鞭子我連你都能騎。'),
          { speaker:'RENNA', text:'',
            portrait:{ char:'RENNA', exprByTier:{ 1:'scarejump', 3:'shockcalm' }, show:true } },
          nou('bigsmileclose','？？'),
          any('nervous',''),
        ] } ] },
      /* ══⚠⚠⚠ **最後一格：城外**（ver -1459，Ray：「最後一張應該是城外的圖，
         諾薇兒說『燈亮著』是那一幕」「之前我說窄河谷是**倒數第二**張，你把它做成
         第一張了」「城外圖是安全區」）══
         -1447 我把 `ravine` 整格換成窄谷，等於**把最後一格刪掉了** —— 於是
         「裡面有燈光！」那一段沒了落腳處（-1448 又拿騎術那一段頂上去），而且
         窄谷直接接到 `@belisar`，接圖讀起來是「走進一條窄縫就到城裡」。
         現在是 …→ 風蝕岩 → **狹窄溪谷**（倒數第二）→ **城外**（最後）→ 古城。
         ⚠ 圖用 `Belisar_Exterior`（古堡外觀，四時段都在）—— 「裡面有燈光」是
           **還在外面**才說得出口的話，那一格就該是看得到城的地方。
         ⚠⚠ **安全區**（Ray 指定）＝ `noWild`；同時是這張圖的**結算點**（`rest`）——
           §6.5.4.4：安全點一律 `noWild`，兩者本來就同進退。
         ⚠ **那一頭不給陸路回程是對的**（同 -1358 的理由）：`belisar.entrance` 的
           「下」已經是**出航**（`sail:{}`），而 §6.5.4「出航先擺，『下』不能被
           『回去』擠掉」。走路過去、搭船離開 —— 不會卡死。
         ⚠ 安雅那一拍**沒有台詞**：台上有人的無台詞拍要點擊才推進（§6.5 的 -628）
           —— 她抬頭看，那就是這一段的收尾。 */
      ravine: { bg:'belisar_exterior', name:'平原古道　城外', rest:true, noWild:true,
        exits:{ up:'@belisar', down:'gorge' },
        walk:{ gorge:{ min:120 } },    // ver -2195：城外 → 溪谷（回程同價）
        acts:[ { flag:'ep_bel_sight', need:'ep_day2', sides:{ RENNA:'L' }, lines:[
          nou('surprise','裡面有燈光！'),
          ren('watch','跟木雅克遺蹟的時候一樣嗎……'),
          any('lookup',''),
        ] } ] },
    },
  },

  /* ══════════════════════════════════════════════════════════════════════
     伊甸古墓（ver -1134；Ray：「在 735 196 放置地點伊甸古墓，拓樸跟圖已經交了」）
     ──────────────────────────────────────────────────────────────────────
     權威規格：`resources/map/_tomb_spec.md`（美術交件，含逐格特徵與畫風規格）；
     佈局圖：`resources/map/_layout_tomb.png`。**這裡照抄，一格都不改**
     （憲法 ver -907：地圖的拓樸是 Ray 的設計，不是我的）。

     **34 格・33 邊・環數 0（樹）**＝ Ray 要的「只有一條正確的路」：
     有環就有第二條走法，那句話就不成立。迷宮感靠**岔口多、而且大半通往死胡同**
     （perfect maze）—— 正確的路 19 格，其餘 15 格是死路。

       | 層 | 格數 | 死胡同 |
       | 一・上層   | 17 | A 家族墓室(3) / B 藏骨所(3) / C 誦經室(1) / D 聖骨匣室(1) |
       | 二・中層   | 12 | G 焚化窯(3) / E 蓄水池(1) / F 積水坑(1) |
       | 三・玄室層 |  5 | H 骨坑(2) |

     ⚠⚠ **兩道階梯是樹上的「橋」**（`stair1`／`stair2`）：找不到就真的下不去。
     ⚠ 只有一個對外出口（起飛）＝**末端型**，ver -895「結算怪擺在沒走進來的那個
       出口」不適用；結算點日後由資料指定（規格建議 `crypt`）。
     ⚠ **背景 40 / 40 已交件**（ver -1140，美術 commit 7475bbe）：檔名與這裡寫的
       `bg:` 全數吻合，所以 -1134 那一批 `bgPending:true` 已經整批拔掉。
       · 32 格不見天光＝單張、`noTime:true`
       · **墓門**與**後殿**帶 ☀＝四時段差分（`_dawn/_day/_dusk/_night`），
         所以那兩格**不寫 `noTime`**。
     ⚠ **小地圖已接上**（ver -1145；圖與座標是美術 ver -1144 的交件）——
       見下方 `map:`。
     ⚠ `bgm` 待定（Ray 還沒給）：不寫＝沿用進來之前那一首，不會變成一片安靜。
     ══════════════════════════════════════════════════════════════════════ */
  /* ══════════════════════════════════════════════════════════════════════
     鏡湖（ver -1501 接上；美術規格 `resources/map/_lake_spec.md`）
     ──────────────────────────────────────────────────────────────────────
     Ray：「畫一組背景，被山圍起來的小湖，拓樸終點是一個黑色石碑」
     **10 格・9 邊・樹狀（環 0）**，拓樸是 Ray 自己排的（`reference/lake_topology.pdf`）
     —— 憲法 -907：拓樸是他的設計，照抄，不要自己「優化」。

         causeway 湖心石堤（斷堤・末端）
              ↑up
     grove   northshore 北岸 ─right→ boathouse 廢船屋（死路）
      ↑up         ↑up
     cave    eastshore 東岸 ─right→ deadfall 倒木灣（死路）
      ↑up         ↑up
     fallbase ←left─ shingle 碎石灘
                    ↑up
                 inlet 山口（入口）

     ⚠⚠ **主軸走到湖心石堤，真正的終點藏在側鏈的底**（Ray -1494）：
       瀑布底 →（穿過水簾的）水蝕洞 → 石碑林。所以「走到最裡面忽然沒有湖了」
       是 `cave` 那一格在解釋的，不是 bug。
     ⚠ 節點 id 用 `grove` 不是 `monolith`（規格 §三：名字要說實話，是一片碑林）。
     ⚠⚠ **中間幾格要明寫 `back`**（規格那張表上標的「＋back」就是這個）：
       `exitsOf` 雖然會把「來時方向的反向」現算成 back，但那只在**真的走過來**
       的那一次成立 —— 讀檔／跳關／戰鬥交棒回來時沒有來時方向，沒寫就**出不去**。
       `script_lint.py` 的「單向邊」那一項抓的正是這個（實測一次抓出 5 條）。
     ⚠⚠ **一格都不寫 `noTime`**：10 格 ×4 時段 44 檔全部交齊（規格 §二之四）。
     ⚠ **迷霧是預設**（ver -913）—— 不要寫 `mist:0`：這是探索圖，走過才亮。
     ⚠ **入口（`inlet`）不可以有戰鬥**（§6.5.2：它是遭遇戰的復活點）——
       現在整張圖都還沒有怪，這一條先記著。
     ⚠⚠ **還沒給、所以沒有寫的**（鐵律 1：不要自己發明）：
       · `bgm` —— Ray 沒指定，不寫＝沿用進來之前那一首（同聖索菲亞／伊甸古墓）
       · 怪與劇情（`wildSpawn`／`acts`）—— 一個字都還沒有
       · **`Lake_Grove_glow_*`（符文發光差分，4 張）目前沒有人指到** ——
         「什麼時候亮」是劇本的事，等 Ray 一句話。⛔ 不要回收那四張。
     ⚠ 小地圖未做 ⇒ **不寫 `map:`**，槍棺那顆地圖鈕會回「這一帶還沒有留下地圖。」
     ⚠ 地名與 `Lake_` 前綴都還是**暫名**（規格 §一）—— 要改趁早，現在有 44 個檔名綁著。
     ══════════════════════════════════════════════════════════════════════ */
  lake: {
    name: '鏡湖',
    storyStages:[9,null],   // ver -1739 章節窗：窗外這座城的劇情一律不觸發（modules/town.js 的 storyWindow）
    entry: 'inlet',
    /* 這張圖的曲子（ver -1542，Ray：「鏡湖預設 bgm 為 PeriTune_Sylblanc_loop」）。
       ⚠ 它同時是尼莫戰 `bgmAfter:'@town'` 問到的那一首（鐵律 7：真相只有這一處）。 */
    bgm: 'sylblanc',
    storyExplore: true,   // 不是城：女角不排外出行程（§6.5.4.2）
    wilderness: true,     // 野外的路沒有門可以關（19:00 全域打烊不罩，ver -862）
    stepMin: 10,          // 遺蹟／野外那一級（ver -917）
    /* 小地圖（ver -2073，美術 09-24 交件；座標照抄 resources/map/_spots_lake.json）。沒寫 mist ⇒ 預設有霧（走過才亮）。 */
    map:{ img:'resources/map/map_lake.webp',
          spots:{ inlet:[0.431,0.915], shingle:[0.431,0.7212], fallbase:[0.131,0.7212],
                  cave:[0.131,0.5273], grove:[0.131,0.3335], eastshore:[0.431,0.5273],
                  deadfall:[0.731,0.5273], northshore:[0.431,0.3335],
                  boathouse:[0.731,0.3335], causeway:[0.431,0.1396] } },
    nodes: {
      /* ── 入口：隘口，前方第一次看到湖 ── */
      inlet:      { bg:'lake_inlet',      name:'鏡湖　山口',
        exits:{ up:'shingle' },
        /* ══⚠⚠⚠ **出航**（ver -1532，Ray 回報「鏡湖怎麼沒有出航口？」）══════════
           建圖時漏了 —— 上面那一段 `shingle` 的註解自己還寫著「出口是山口
           （`inlet`，**出航那一格**）」，但這一格從來沒有 `sail`
           ⇒ **降落到鏡湖之後整張圖出不去**（只有 `up` 一個方向，走到底是死路）。
           ⚠⚠ **不掛 `flag`**：同伊甸古墓／石製遺蹟 —— **只飛得到的地方，到得了
             就走得了**（ver -1154，Ray 回報過一模一樣的「進了遺蹟無法出航」）。
             要旗的是「有陸路可以走到」的那一族（帝都／夏爾村），那裡「還沒有船」
             才是真的成立。
           ⚠ 自檢（-1532 跑過一次）：把 `flight/index.html` 的 `PLACES` 裡所有
             `town:'…'`（降得下去的 12 張圖）對一次 `script/town.js`，
             **每一張都要有而且只有一個 `sail`**。當時只有 `lake` 是 0。 */
        sail:{},
        /* ══⚠⚠⚠ **抵達鏡湖**（ver -1523，Ray 的 Stage10-A 稿：「開船。感應捕捉到
           遺蹟。」那一段）══
           ⚠ 稿上這幾句是在**船上**講的，而「感應捕捉到遺蹟」是**飛行頁**那一邊的事
             （`lakestele_found` 由那裡插，見 `grove` 的 `bgWhen`）—— 這一版把它們
             放在**降落之後的第一格**：不必為了四句話在另一個 document 再開一條路
             （§6.10：跨頁的東西越少越好），而且降得下來就表示感應已經掃到了
             （`nearestTown` 的 `P.flag` 那道門）。
           ⚠ `need:'vn_brief'` ＝上船的簡報講完（不然玩家自己先飛來會演在錯的地方）。 */
        acts:[ { flag:'lk_arrive', need:'vn_brief', sides:{ RENNA:'L' }, lines:[
          sor('surprise','哇，還真有。'),
          ren('coldstare','雖然是靜水，但可著水面積不大，請索菈娜小姐妥善操帆。'),
          sor('cringe','是、遵命！'),
          nou('concern','蕾娜小姐完全生氣了……'),
          any('die','好可怕……'),
        ] } ] },
      /* ── 三向樞紐：正前方沿湖，左邊一條岔路往岩壁下 ── */
      shingle:    { bg:'lake_shingle',    name:'鏡湖　碎石灘',
        exits:{ back:'inlet', up:'eastshore', left:'fallbase' },
        /* ══⚠⚠⚠ **尼莫戰與那一場合流**（ver -1524，Ray 的 Stage10-A 稿）══════════
           稿上「往外走到出口前一格」—— 出口是山口（`inlet`，出航那一格），
           所以是**這一格**。`need:'lk_steles'` ＝石碑林那一段演完（回程路上才撞到）。
           ⚠⚠ **人影那兩拍走 `ci:`**（稿上「人影，暗階漸層由上到下」）——
             那是既有的暗調 CI 插入（`resources/SI/*.webp`，§6.5 的演出層）。
             ⚠ `ci` 是**持續狀態**：本人上台那一拍要 `ci:null` 收掉，
               不收的話那片暗影會一路留到段落結束。
           ⚠⚠ **勝敗分歧走 `onLose` ＋ `label`／`goto`**（§6.5.2 的既有機制）：
             戰鬥卡寫 `allowLose:true`，輸了跳 `nemo_lose`，贏的那一支用
             `{ goto:'nemo_join' }` 接回合流點。**不要用旗去分**：那一場輸了
             不會記任何旗（`talkOnce` 是打贏才記的）。
           ⚠ 蕾娜那句「那制服……是第四騎士團的人……？」**不在這裡** ——
             它是**結算頁的評價**（`script/evaluation.js` 的 `BY_BATTLE.lk_nemo`，
             六個等第同一句 ＝ Ray 的「不論 RANK」）。⚠ 戰敗看不到它（沒有結算頁），
             那是對的：稿上勝敗的分歧在腳本裡。
           ⚠ `Cecilie_SI_refusertemp.png` 庫裡沒有 ⇒「我不要。」那兩拍改用 `nolook`。 */
        acts:[ { flag:'lk_nemo_done', need:'lk_steles', sides:{ RENNA:'L' }, lines:[
          /* ══⚠⚠⚠ **人影走 `dark:true`，不是 `ci:`**（ver -1536，Ray：「尼莫初登場的
             尺寸不對，**不用把全身立繪都放入**，他的身高跟諾差不多」）══
             · `#storyCi` 是**半寬的側插**（`left:46%`＋`object-fit:cover`）——
               直式全身圖丟進那個窄高框，cover 會**整張縮進去** ⇒ 頭到靴子全在畫面上，
               人就比旁邊的諾薇兒小一大截。那一層本來是給半身／近景 CI 用的。
             · 「謎之人影」**早就有專用機制**：`dark:true`（ver -954，科爾文 `CORVIN_Q`
               那一套）—— 人正常上台、走**同一把尺**（所以 `cm` 就決定身高），
               只是渲染成剪影；**他自己講一句沒有 `dark` 的話就揭曉**（＝稿上的「轉身」）。
               ⚠ 剪影的人不會再吃非說話者的 `.dim`（那一段的註解就是為了這個寫的）。
             ⇒ 這一版：第一拍讓他**帶著剪影上台**（空台詞 ⇒ 對話框自己藏起來，
               `auto:1600` 維持原本那一拍的節奏），「！」那一句不帶 `dark` ＝轉身揭曉。
             ⚠ 至此 `ci:` 全庫**一處都沒有了** —— 它仍是合法的演出手段（半身 CI），
               只是這一段不該用它。 */
          /* 人影。 */
          Object.assign(nmx(null,''), { dark:true, auto:1600 }),
          nou('surprise','那是……'),
          nmx('surprise','！'),
          { battle:'lk_nemo', onLose:'nemo_lose' },
          /* ── 打贏 ── */
          nmx('happy','不愧是學長，能跟我打得有來有回的只有你了。'),
          { goto:'nemo_join' },
          /* ── 打輸 ── */
          nmx('happy','學長——你是不是沒睡飽呀——', { label:'nemo_lose' }),
          /* ── 合流 ── */
          sor('guardtalk','這傢伙是誰啊！', { label:'nemo_join' }),
          any('panic',''),
          lau('cry','蕾姬娜學姐——'),
          ren('chase','蘿芮？'),
          ren('chase','妳在這裡，那這個人——'),
          nou('decode','是的......他就是現在HUND的第一候補——'),
          nou('decode','尼莫。'),
          ren('chase','那個百年一遇的天才？'),
          /* `bgm:'cecilie'`（ver -1888，Ray：「鏡湖她出場前一拍也切這首」）＝賽西莉的專用曲 World OP2。 */
          Object.assign(nmo('bye','哪有那麼誇張啦——'), { bgm:'cecilie' }),
          /* ⚠⚠ **ver -1536：賽西莉沒有人影**（Ray：「賽西莉登場時**多放了一個**
             黑影全身立繪」）—— 回去對稿，她那一段是
               賽：「諾薇兒？是諾薇兒嗎？」
             **一個字都沒提人影**。人影是尼莫那一段才有的（稿上明寫「人影」）。
             -1524 我照著尼莫那一拍的形狀把 `ci:` 也給了她 ⇒ 憑空多一層黑影。
             ⚠ 她第一句仍是 `CECILIE_X`（畫面上「？？？」）：聲音先到、諾薇兒認出她
               之後才報名 —— 那是**名字**不是立繪，與人影是兩件事。
             ⚠ 這一拍**沒有 `portrait`** ⇒ 立繪是持續狀態，台上不會多一個人；
               她真正上台是下一句 `cec('upset')`。 */
          { speaker:'CECILIE_X', text:'諾薇兒？是諾薇兒嗎？' },
          nou('sadsmile','果然，賽西莉學姐也在啊......'),
          cec('upset','什麼嘛，妳是不想看到我嗎？'),
          cec('lookaside','啊，不想看到我的人，是另一個吧？'),
          { speaker:'PLAYER', blank:true },
          Object.assign(cec('talk','好久不見啊。'), { bubbleFx:'note' }),
          Object.assign(cec('tease','『前』第一候補。'), { bubbleFx:'heart' }),
          ren('coldstare','......'),
          nou('cringe','為什麼……要用那種說法……'),
          cec(null,'我沒說錯吧？'),
          cec('smile','輸掉了排位，連搭檔都拱手讓人的『第二名』。'),
          Object.assign(nou('furious','學姐！'), { bubbleFx:'vein' }),
          lau('idea','好、好啦！難得大家在這裡合流了——'),
          /* ⚠ ver -1565（Ray：「羅芮台詞錯誤，她不會喊蕾娜學姐，一概用蕾姬娜學姐」）。 */
          lau('idea','蕾姬娜學姐，妳們也是要去伊甸古墓吧？'),
          ren('ask','是那樣沒錯......'),
          lau('idea','那太好了！一起去的話——'),
          /* ⚠ ver -1545：這兩拍由 `nolook` 換成 **`spoild`**（Ray 指定）——
             `Cecilie_SI_refusertemp.png` 那個暫代檔的正解就是它，-1524 的但書到此結案。 */
          cec('spoild','我不要。'),
          lau('lookaside','咦？'),
          cec('spoild','我說：我、不、要。'),
          Object.assign(lau('idea','那個……我才是監察官……'), { bubbleFx:'sweat' }),
          cec('upset',''),
          Object.assign(lau('die','噫——'), { bubbleFx:'gloom' }),
          nmo('bore','啊——又來了。變成那樣以後就沒辦法了呢。'),
          lau('lookaside','那、我們去另一個遺蹟……？'),
          cec('talk','知道了還不快走？'),
          lau('die','是……'),
          Object.assign(nmo('bye','學長拜拜——下次再一起玩吧——'), { bubbleFx:'note' }),
          /* ══⚠ 腳步聲那一拍**擺賽西莉的背影**（ver -1545，Ray：「學長拜拜之後的
             腳步聲那一拍放一張 cecilie 的 back，**然後才是主角說話**」）══
             ⚠ 原本是 `NARRATION` 空拍（只有腳步聲）—— 現在由她轉身走人**演**那個腳步聲。
             ⚠ 台詞留空 ⇒ 對話框自己藏起來；`auto` 只有自動播放吃得到
               （台上有人的無台詞拍要點擊才推進，§6.5 的 -628），節奏與原本那一拍一樣。 */
          Object.assign(cec('back',''), { se:'se_walk', auto:1400 }),
          { bubbleFx:'question', speaker:'PLAYER', blank:true },
          Object.assign(cec('sadback','……'), { bubbleFx:'exclaim' }),
          cec('talk','你說呢？'),
          /* ══⚠ 她也走了（ver -1547，Ray：「你說呢之後**撤立繪**，**再放一次 se walk**」）══
             `hide:'*'` ＝把台上的人全撤（不是點名 —— 那一拍站著誰是演到那裡才知道的，
             寫死一定漏，見 story.js 那一段）。
             ⚠ 這是**第二次** `se_walk`：第一次是尼莫那一群走掉（賽西莉背影那一拍），
               這一次是她自己。⚠ 撤乾淨之後台上沒人 ⇒ `auto` 真的會跑（§6.5 的 -628
               只押「台上有人」的無台詞拍）。 */
          /* ⚠ ver -1565（Ray：「賽西莉的你說呢？之後，**左邊的立繪不用跟她一起離開**」）：
             `hide:'*'` 改成點名 —— 走掉的是她一個人，左邊那位留著聽下一句。
             ⚠ 所以台上還有人 ⇒ 這一拍的 `auto` **不會自己跑**（§6.5 的 -628：
               台上有人的無台詞拍要點擊才推進）。那是對的：她轉身走掉這件事
               值得玩家自己點一下。 */
          { speaker:'NARRATION', text:'', se:'se_walk', auto:1400, hide:['CECILIE'] },
          ren('determine','……'),
          sor('tire','誰快來解釋一下啊……'),
          nou('sadsmile',''),
        ] } ] },
      /* ⚠ 瀑布底**不是死路**：水簾後面看得到黑色洞口，路往裡面繼續。 */
      /* ⚠ ver -1565 建、**-1568 改成循環**（Ray：「水拾洞跟瀑布底兩個場景都要播
         se_waterfall」→「waterfall **在場景內要一直 loop**」）——
         節點層的 `amb`＝**走進來開、走出去收**（`modules/town.js` 的 `enter`
         每一格都叫一次，沒寫就是停）。 */
      /* ⚠ ver -1715：換成**循環版** `se_waterfall_loop`（Ray：「瀑布底的 se_waterfall 應該要連續
         loop 不要淡入淡出」）—— 舊的那一支 4.9 秒、頭尾各帶一段編碼靜音，每一圈都空一下。 */
      fallbase:   { bg:'lake_fallbase',   name:'鏡湖　瀑布底', amb:'se_waterfall_loop',
        exits:{ back:'shingle', up:'cave' },
        /* ver -2258（Ray：「在評價事件前瀑布後的路不開放」）：雪都圖書館那一段（`vn_lib_done`，偷看評價紀錄）演完之前，
           瀑布後面那條路走不進去。⚠ 鏡湖的劇情本來就要等 `vn_brief`（在那一段之後），早來的人照樣進得了湖、只是不演。 */
        exitIf:{ up:'vn_lib_done' } },   // ver -2260（Ray：「鏡湖瀑布不用提示 不出箭頭就好」）
      /* ⚠ 水蝕洞＝**穿過瀑布的洞**（左側水簾是來路、深處透出天光是去路）。 */
      cave:       { bg:'lake_cave',       name:'鏡湖　水蝕洞', amb:'se_waterfall_loop',
        exits:{ back:'fallbase', up:'grove' } },
      /* ⚠⚠ 終點：山谷盡頭的高地台地，一片十幾公尺高的黑色石碑林（規格 §三）。
         這一格**沒有湖**是刻意的（Ray -1493：末端點不必有湖）。 */
      /* ══⚠⚠ **符文在探知石碑之後就亮著**（ver -1502，Ray 指定）══
         走既有的 `bgWhen`（同石橋 `ruins_gate_open`／深部祭壇 `ruins_altar_on`）——
         旗就是大地圖那一筆自己的 `lakestele_found`（感應掃到那一刻插，鐵律 9：
         沒有人拔）。**不要另立第二支旗** —— 「探知石碑」與「碑林的符文亮了」
         是同一件事。
         ⚠ `noTime` 不寫：`Lake_Grove_glow` 四個時段都交齊了（規格 §二之四）。
         ⚠⚠ **熄滅那一組（`Lake_Grove_*`）現在是退路，不是「前一個階段」**：
           `nearestTown` 有 `if(P.flag && !flagOn(P.flag)) continue` ⇒
           **旗沒插根本降不下去**，所以正常流程進得來時符文一定是亮的。
           熄滅版會被看到的只有兩種情形：章節跳關／`town.open('lake')` 這種
           開發入口。⛔ **不要因為「看不到」就回收那四張** —— 日後真的開出
           「還沒感應就先走進來」的路（陸路、劇情強制），它立刻就對。 */
      grove:      { bg:'lake_grove',      name:'鏡湖　石碑林',
        bgWhen:[ { need:'lakestele_found', bg:'lake_grove_glow' } ],
        exits:{ back:'cave' },
        /* ══⚠⚠⚠ **石碑林・啟動**（ver -1523，Ray 的 Stage10-A 稿）══════════════
           ⚠⚠⚠ **`tomb_opened` 就是在這裡插的** —— 伊甸古墓的墓門從 ver -1142 起
             就寫著「⚠⚠ 鐵律 9：`tomb_opened` 誰插的 —— Ray 已經定了條件，實作後補
             （**要找到另一個遺蹟啟動才會開**）」。**這一段就是那個事件**，
             那一條懸著的但書在這裡結案（誰拔：沒有人，同 `got_ship` 那一族）。
           ⚠⚠⚠ **`...NIEM_TAIL` 一定要放在最後一拍** —— 它裡面有兩個 `end:true`
             （第一次拿／已經教過那兩條分流），**後面再寫什麼都不會演**。
             ⇒ 稿上「啟動 → 獲得 NIEM → 蕾娜『古墓應該開啟了』」的順序，這一版
               **把蕾娜那四拍挪到 NIEM 之前**：拿到道具的提示會晚幾拍出來。
               要照稿上的順序，就得把那一段拆成兩個 act（而第二個 act 需要
               「再抵達一次」才演得到）—— 不划算。⚠ 要改說一聲。
           ⚠ 「啟動動畫」走既有的 `fx:'sense'`（安雅啟動祭壇那一拍同一支，鐵律 8）
             ＋ `shake` —— 沒有為這一段另做一個動畫。
*/
        acts:[ { flag:'lk_steles', need:'lk_arrive', sides:{ RENNA:'L' }, lines:[
          ren('watch','應該就是這裡了。'),
          nou('surprise','跟遺蹟的祭壇好像……'),
          ren('watch','對。或許安雅小姐可以……'),
          Object.assign(any('answer','是！', { shake:true }), { bubbleFx:['hit','shout'] }),
          ren('shockcalm',''),
          ren('awkward','安雅小姐不用那麼緊張的。'),
          any('answer','好……好！'),
          ren('evaluateclosemouth',''),
          Object.assign(nou('whisper','安雅都嚇壞了……'), { bubbleFx:'weak' }),
          Object.assign(sor('die','都是我不好……'), { bubbleFx:'gloom' }),
          /* ══⚠⚠ **石碑啟動**（`fx:'sense'`，ver -1540 修時序）════════════════
             ⚠ **清場不寫在這裡** —— `senseFx()` 自己會把台上清空（見 story.js 的
               `senseClearCast`）。舊版另外三段寫的 `hide:[…]` 是那一版的寫法，
               這一段當初漏了，症狀就是 Ray 回報的「立繪跟 CI 都沒清」。
             ⚠⚠ `auto` 要 **4400**（同另外三段）：白光在 2780ms 才發、撐 2000ms，
               1600 會讓下一句壓在光圈中間，而白光**不進 `fxTimers`**、
               照樣會在玩家已經讀著下一句時閃出來。
             ⚠ `noSkip`：ver -1384 Ray 指定「感應動畫時不可點擊加速」。 */
          /* ⚠ ver -1570（Ray：「安雅感應時不要震動」）—— 感應是**她在讀**，
             不是地在動；震動把它讀成爆炸。 */
          { speaker:'NARRATION', text:'', fx:'sense', auto:4400, noSkip:true },
          /* ══⚠⚠ **感應完，碑林的符文亮起來**（ver -1565，Ray：「安雅在石碑林感應完
             石碑背景應該要換成發光版，**注意時間差分**」）══
             ⚠ 走 `bgBand:` 不是 `bg:` —— 那條路才會吃時段候選鏈
               （`lake_grove_glow_dawn/day/dusk/night` 四張都交齊了）。
             ⚠⚠ 這一拍是**空的**（Ray：「背景更改後空一拍才輪到蕾娜『如果文獻沒錯』」）：
               換背景與她開口是兩件事，壓在同一拍等於「她一邊說話畫面一邊變」。
             ⚠ 台上沒人（`fx:'sense'` 自己清過場）⇒ `auto` 真的會跑（§6.5 的 -628）。
             ⚠ **旗不在這裡插**：`lakestele_found` 是大地圖感應掃到那一刻插的
               （鐵律 9：一個狀態一個擁有事件），`grove` 的 `bgWhen` 靠它管**下次走進來**。
               這一拍管的是**這一次、當場**看到的那一下。 */
          { speaker:'NARRATION', text:'', bgBand:'lake_grove_glow', auto:1600 },
          /* ══⚠⚠⚠ **收尾改稿**（ver -1696，Ray）══ 原本是蕾娜一句「古墓應該開啟了」
             就帶過；現在是**遠方地鳴 → 她判斷方向 → 立刻出發**。
             ⚠⚠⚠ **`tomb_opened` 跟著搬到「馬上出發」那一拍** —— 那支旗是墓門開不開
               的唯一擁有者（鐵律 9，見 `tomb.gate` 的 `need`）。原本掛在被刪掉的
               那一句上，**不搬就是整座古墓永遠進不去**，而畫面上不會有任何錯誤訊息。
             ⚠ 「震動 ＋ se_earthquake，然後 deeproar」拆成兩拍：同一拍發兩支音
               會把「地鳴之後才是咆哮」演成同時發生。 */
          { speaker:'NARRATION', text:'', shake:true, se:'se_earthquake', auto:1200 },
          { speaker:'NARRATION', text:'', se:'se_monsterroardeep', auto:1400 },
          ren('intense','那是……古墓的方向！'),
          ren('command','如果裡面的東西跑出來就不好了，馬上出發。', { flags:['tomb_opened'] }),
          /* ⚠ 主角轉身先走（稿上「主角：torsten_si_back.png」）——
             台上有人的無台詞拍，點一下才推進（§6.5 的 -628）。 */
          /* ⚠ ver -1715：同一拍加 `se_walk`（Ray）；立繪的水平翻轉寫在 `ART.torsten.flip`（那是這張畫的性質）。 */
          tor('back','', { se:'se_walk' }),
          /* ⚠ ver -1565：這裡原本有一拍 `ren('reach','')`，Ray 指定拿掉。 */
          /* ══⚠⚠ **兩條互補的 T 分支**（ver -1572，Ray 補的）══
             T2 以下 ＝ `lookaside`（撇開眼）／T3 以上 ＝ `meltdown`（撐不住了）。
             ⚠⚠ **稿上第二條寫的是「蕾 T3 以下」** —— 那與第一條（T2 以下）重疊，
               所以判成筆誤，這一版接成 **T3 以上**（`tierMax:2` 的補集）。
               如果他真的要「T3 以下」那就是 `tierMax:3`，與上面那條會**同時成立**
               而變成連演兩拍 —— 要那樣說一聲，改一個字。
             ⚠ 兩拍都是無台詞的立繪拍，台上有人 ⇒ 點一下才推進（§6.5 的 -628）。 */
          ren('lookaside','', { tierMax:2, tierWho:'RENNA' }),
          ren('meltdown','',  { tierMin:3, tierWho:'RENNA' }),
          /* ⚠ ver -1565（Ray：「該場景最後一拍的諾差分換成 sadnoeye」）。 */
          nou('sad','……'),
          /* ══ 獲得 NIEM ══ 每一座遺蹟共用的收尾，見檔頭的 `NIEM_TAIL`。
             ⚠ **它必須是最後一拍**（見上面那一段的說明）。 */
          ...NIEM_TAIL,
        ] } ] },
      /* ── 三向樞紐：沿湖的路 ＋ 右側水邊一條岔路 ── */
      eastshore:  { bg:'lake_eastshore',  name:'鏡湖　東岸',
        exits:{ back:'shingle', up:'northshore', right:'deadfall' } },
      deadfall:   { bg:'lake_deadfall',   name:'鏡湖　倒木灣',
        exits:{ back:'eastshore' } },
      /* ── 三向樞紐：正前方石堤伸進湖心 ＋ 右側半沉的船屋 ── */
      northshore: { bg:'lake_northshore', name:'鏡湖　北岸',
        exits:{ back:'eastshore', up:'causeway', right:'boathouse' } },
      boathouse:  { bg:'lake_boathouse',  name:'鏡湖　廢船屋',
        exits:{ back:'northshore' } },
      /* ⚠⚠ **斷堤**（Ray -1495）：末端要有「為什麼到此為止」的交代 ——
         斷口前的淺水下看得到沉沒的堤石，更遠處浮著走不到的殘台。 */
      causeway:   { bg:'lake_causeway',   name:'鏡湖　湖心石堤',
        exits:{ back:'northshore' } },
    },
  },

  tomb: {
    name: '伊甸古墓',
    storyStages:[8,null],   // ver -1739 章節窗：窗外這座城的劇情一律不觸發（modules/town.js 的 storyWindow）
    entry: 'gate',
    /* BGM（ver -1247，Ray 交件 `Peritune_Black_Crystal_loop`）。同上：原本沒有。 */
    bgm: 'blackcrystal',
    /* ══⚠⚠⚠ **小隊分組之後換一首**（ver -1615，Ray：「劇情裡 execute 插畫那一拍起
       bgm 改成 Rituale Machina，**直到我指定下一首**」）══════════════════════════
       ⚠⚠ 拍上的 `bgm:'rituale'` 只管**換曲的那一刻**（Execute 插圖那一拍）；
         **每走一格 `enter()` 都會 `ensureBgm(townBgm())`** ⇒ 沒有這一條的話
         下一步就被打回 `blackcrystal`（ver -1420 在貝利薩爾踩過一模一樣的坑）。
       ⚠⚠ 門用 `tomb_split`（分組那一段的收尾旗）而不是另立一支：
         Execute 那一拍與插旗那一拍在**同一段 act 裡**（中間玩家離不開柱廳），
         所以「這一段期間」的起點是同一個時刻 —— 多一支旗只會多一個要記得插的東西。
       ⚠⚠⚠ **刻意沒有 `until`**（＝Ray 的「直到我指定下一首」）：
         要換就在這張表**上面**補一條（由上往下取第一個成立的）。 */
    bgmWhen: [
      /* ⚠⚠⚠ `lock:true` ＝**這一段期間連戰鬥都不換曲**（ver -1618，Ray：「換 bgm 後
         就算進戰鬥也不會換音樂，一路播這首到我指示換曲」）——
         讀它的是 `main.js` 的 `battleBgmOf`（那是「這一場放哪一首」的唯一計算點）。 */
      /* ══⚠⚠ **祭壇一亮就回預設**（ver -1683，Ray：「安雅的啟動動畫跑完
         bgm 回復預設」）══
         ⚠ **排在 `tomb_split` 那一條上面**：這張表由上往下取第一個成立的，
           排下面會被那一條（`lock:true`、而且刻意沒有終點）永遠吃掉。
         ⚠ 這一條管「之後每走一格都還是它」；**那一刻**的換曲由祭壇那一拍
           自己寫 `bgm:'blackcrystal'` —— `bgmWhen` 只在 `enter()` 重算，
           而啟動動畫是在同一格裡演的。兩件事，缺一不可。 */
      { need:'tomb_altar_on', bgm:'blackcrystal' },
      { need:'tomb_split', bgm:'rituale', lock:true },
    ],
    visitFlag: 'tomb_seen',            // 同上（ver -1188）
    storyExplore: true,   // 不是城：女角不排外出行程（§6.5.4.2）
    wilderness: true,     // 野外的路沒有門可以關（19:00 全域打烊不罩，ver -862）
    stepMin: 10,          // 遺蹟那一級（ver -917，Ray：「遺蹟內每次移動 10 分鐘」）
    /* ══⚠⚠⚠ **追逐機制的參數**（ver -1576，Ray 逐項定案；runtime 見 ver -1577）══
       資料先立在這裡（鐵律 1），程式接上時只讀它、不要把數字寫進 modules。
       ⚠ 讀它的是 `modules/town.js` 的 `chaseStep`／`chaseActDue`／`chaseAfterAct`
         那一族（ver -1577 接上，唯一的實作，鐵律 8）；狀態存在 `progress` 的
         `tivot_chase_v1`（一輪內，跟著存檔走）。
         完整說明（含逐項算出來的場數）在 `HANDOFF.md` 的「伊甸古墓・追逐機制」。
       ⚠⚠ **`wildRate`／`firstWildAt` 還沒有人讀** —— 那是雜兵那一半，古墓 28 隻的
         卡還沒到（`resources/enemy/_tomb_mon_spec.md`）。而且它們與 `wildSpawn.rate`
         是同一件事的兩個真相：卡到齊時**要先決定留哪一份**，不要兩邊都寫（鐵律 7）。

       · `startFights` ＝追兵**何時上線**：**打過 3 場之後的下一格**（ver -1593，Ray：
         「把規則改成三戰後下一格才出守護者劇情」）。
         ⚠⚠ **-1576 的「踩到第 4 格」那一條拿掉了**（`startStep`）：它與場數是
           「先到者」，而雜兵在 -1591 之前根本刷不出來 ⇒ 實際永遠是「走四格就撞上
           守墓者」，第一格就見到牠。Ray 回報的就是這個。
         ⚠ 「下一格」是字面的：第 3 場打完之後**再走一步**牠才出現。
       · `startStep` **已停用**（留著欄位當紀錄，沒有人讀）。
       · `gap` ＝**沒有用到了**（ver -1593）：現在是「三戰後下一格**就出現**」，
         牠直接站在你腳下那一格 —— 那一場就是守墓者的登場戲。欄位留著當紀錄。
       · `speed` ＝玩家每動一格牠推進幾格（擊退、停完 `stun` 之後才開始算）。
       · `onEncounter` ＝遭遇雜怪時牠**再**推進幾格（玩家停下來打了一場）。
       · `stun` ＝被追上、打贏之後牠停幾回合。
       · `resetAt` ＝這一格必觸戰鬥，戰後**牠的位置設成這一格**再停 `stun`
         （Ray：「從柱廳戰後從柱廳開始停 然後追」）。
       · `idleAt` ＝這幾格牠不推進（墓門）。
       · ⚠⚠ **安全點不重置牠的位置**（Ray 明講）—— 所以沒有 `resetAtRest` 這種欄位：
         安全點只結算＋回血。回頭走的話牠可能已經很近了，那正是這張圖的壓力來源。
       · ⚠⚠ **追兵與雜怪競合 ⇒ 追兵優先**（Ray 明講）。
       · ⚠⚠⚠ **打輸就是既有的那一頁**（ver -1577，Ray：「不用，就是**聖光黯滅**
         那一套」）—— **不新增 lose kind**。-1576 那一版寫的「要新開一種」已作廢，
         `loseKind:'gameover'` 這一格也拿掉了（沒有人讀的欄位就是下一個謊）。
         ⚠ 古墓沒有旅店、這幾場又是插入戰 ⇒ `main.js` 的 `setLoseKind` 現行分流
           本來就給 `rollback`（繼續＝回檔／放棄＝主畫面），不必為它動任何程式。

       ⚠⚠ **數字是算出來的，不是猜的**：`gap 6 / stun 4` ⇒ **直線衝剛好 5 場**
         （Ray 要的下限），逛完全圖 13 場。`stun 5` 會掉到 4 場（下限破功）。 */
    chase: {
      startFights: 2,            // 打過 2 場 → 下一格出現（ver -1616，Ray：「改成兩戰好了」）
      startStep: 0,              // ⚠ 停用（0＝不看步數）；-1576 的「第 4 格」已撤
      gap: 6, speed: 2, onEncounter: 1, stun: 4,
      /* ⚠⚠ **倒地差分**（ver -1701，Ray：「墓主被擊敗的畫背景殘留 seal_down」「停留期間
         保持 down 不動作，重新追擊才會觸發戰鬥」）—— 擊退後停頓的那幾回合，牠倒在那一格：
         站在同一格看得到這張圖，**踩上去不開打**；停頓數完、牠真的再走起來才會追上開打。
         判定在 `modules/town.js` 的 `c.down`（`chaseActDue`／`chaseAdvance`／`refreshChaseDown`）。 */
      /* ⚠ 寫的是**敵人鍵**：圖、倍數、下移、著地線全在那張卡的 `down`（ver -1703，
         與劇本的 `cgBackDown` 共用同一格，鐵律 7）。 */
      downArt: 'gk_seal',
      /* ══⚠⚠⚠ **被追上時要演哪一段：一張由上往下取第一個成立的表**（ver -1616）══
         台詞住在**柱廳（`hall2`）的 `acts`** 裡（見那一格），三段都標
         `chaseOnly:true` ＝走進柱廳不算，只有被追上帶得動。
         ⚠⚠⚠ **順序不靠被追上幾次，靠那三段自己的旗**（鐵律 9）：
           ① `tomb_gk1_done`  登場（首戰兩輪）—— 需要 `tomb_talk`
           ② `tomb_chase_taunt` 索「真是死纏濫打！」—— 需要 `tomb_carry`（背安雅演完）、
              **`until:'tomb_gk1_split'`**（到柱廳那一段演完還沒出就作廢，Ray 明講）
           ③ `tomb_chase_offer` 諾「我……我沒問題的！」—— `tomb_gk1_split` 之後
              **第 3 次**被追上（`afterHits:3`）
         ⚠ 三段都演完（或作廢）之後就只剩 `battles` 那一場純打的追擊戰。
         ⚠⚠ **`at` 指的是「那一段住在哪一格」，不是「在哪一格演」** —— 在哪演由
           追兵現在站在哪決定。擋住「走進柱廳就演掉」的是那三段自己的
           `chaseOnly:true`，不是把資料搬走。 */
      scenes: [
        { at:'hall2', flag:'tomb_gk1_done'    },
        { at:'hall2', flag:'tomb_chase_taunt' },
        /* ⚠⚠ `afterHits:3` ＝`tomb_gk1_split` 插上去之後**第 3 次**被追上才演
           （ver -1618，Ray：「改成字面的」）。前兩次照舊是純打的追擊戰。 */
        { at:'hall2', flag:'tomb_chase_offer', afterHits:3 },
      ],
      /* 登場戲之後**換一格就演**（ver -1608）：索菈娜背安雅那一段。
         ⚠ 稿上寫的是「下一個房間」—— ver -1526 把它讀成節點 id 釘在納骨龕廊上，
           那是誤讀。台詞仍然住在那一格的 `acts` 裡（好找），這裡只是指名它。 */
      next:  { at:'nichehall', flag:'tomb_carry' },
      /* ══⚠⚠⚠ **柱廳那一段演完 → 追擊變密急**（ver -1616，Ray 給的數字 3／2／2）══
         覆寫收在 `modules/town.js` 的 `chaseSpec()` 一支（鐵律 7）——
         `speed`／`onEncounter`／`stun` 有五個讀取點，在每一個讀取點各判一次
         「現在是不是密急階段」＝同一個判斷五份。
         ⚠ 門用**柱廳那一段自己的 flag**，不另立一支旗：「那一段演完了」與
           「追擊變密急了」是同一個時刻（諾薇兒「得趕快追上大家才行！」那一拍）。 */
      hard: { need:'tomb_gk1_split', speed:3, onEncounter:2, stun:2 },
      resetAt: 'hall2',           // 柱廳：必觸戰鬥，戰後牠在這裡
      idleAt: ['gate'],           // 墓門：不推進
      /* ⚠ `wildRate` 已移除（ver -1596）：遇敵率的唯一真相是城上的 `wildSpawn.rate`。 */
      firstWildAt: 4,             // 第一次雜怪遭遇必定發生在第幾格
      /* ══⚠⚠ **型態不輪播**（ver -1615，Ray：「型態不要輪出，之後追擊改回 gk_seal」）══
         追上時一律 `gk_seal`。`gk_offset` 留給柱廳那一場**指名**的再戰，
         `gk_many`／`gk_crypt` 還沒有人叫（玄室決戰的稿還沒到）。
         ⚠ 輪播那一版（`['tomb_gk1','tomb_gk2','tomb_gk3']`）會讓玩家在追擊裡就
           把三種型態看完 —— 劇情上那幾種是**一次比一次更壞**的揭露，
           被隨機輪出來就沒有揭露可言了。 */
      battles: ['tomb_gk1'],
      /* ⚠⚠ **啟動遺蹟就不再追**（ver -1683，Ray：「啟動遺蹟後就不會再有
         墓主攻擊」）—— 牠就是古墓本身，祭壇一亮就維持不住投影了
         （那正是蕾娜推理的那一段）。
         判定在 `modules/town.js` 的 `chaseSpec()` 一支（回 null ＝整個收掉）。 */
      until: 'tomb_altar_on',
      /* ══⚠⚠⚠ **第三層（底層）的追擊：緊貼在後**（ver -1715，Ray：「第三層追擊再密一點，
         只要走錯一次回頭就會被追上」「如果一路都沒被追上，在骨坑必遭遇，骨坑設為安全點」）══
         底層那七格全部是 `noWild`（-1683「三層不出怪」），所以在 -1715 之前牠在這一層
         **根本追不上任何人**。這一段改成一個確定性的模型，不靠機率：
         · `afterFlag` ＝底層梯廳那一段（墓主降臨／夢魘化那三場）演完 ⇒ 進入這一層的追擊；
           那一刻牠被擺到 `behind`（底層階梯，玩家背後一格）、停頓歸零。
         · `speed:1` ＝你走一格牠走一格：**直直走**牠永遠差你一格追不上；
           **走錯一次再折回**（例：玄室前廊→石棺主室→回玄室前廊）你原地踏步兩格、牠前進兩格
           ⇒ 正好撞上。這就是「走錯一次回頭就會被追上」的字面。
         · `catchAll:true` ＝這一層 `noWild` 的格子也追得上（**`rest` 的安全點仍然安全**）。
         · `mustAt:'bonepit'` ＝這一層**一次都沒被追上**就在骨坑必遭遇（打完照舊走骨坑的 `rest` 結算）。
         判定全在 `modules/town.js`（`chaseSpec`／`chaseActDue`／`chaseAfterAct`），這裡只有數字。 */
      /* 12-08 Ray「變身以後到祭壇之前再遭遇都是用數不清型態出現」：聖印失效在底層梯廳那一場（tomb_low_solo）變成數不清，
         而這一層的追擊從那一段演完才開始 ⇒ 這一層追上一律 `tomb_gk3`（gk_many）。數不清沒有倒地差分 ⇒ 不擺 seal_down。
         「第三層的骨穴必遇一次數不清」⇒ `mustAt` 不再看之前有沒有被追上，第一次走進骨坑一定遭遇一次（modules/town.js chaseActDue）。 */
      l3: { afterFlag:'tomb_low_arrive', behind:'stair2', speed:1, onEncounter:0, stun:1,
            catchAll:true, mustAt:'bonepit', battles:['tomb_gk3'], downArt:null },
    },
    /* ══⚠⚠ **遇敵率 50%**（ver -1614，Ray：「改成 50% 吧，遇敵率實在太低，
         我亂逛都能在三戰前走到柱廳」；-1596 曾是 33%、更早是全域的 0.25）══
       ⚠ 為什麼要這麼高：墓門→柱廳最短 **10 格**，扣掉沿路 `noWild` 的那幾格
         大約 9 次擲骰 —— 33% 的期望值剛好是 3 場，於是「三戰才出追兵」有
         四成機率在抵達柱廳前湊不滿（Ray 實測到的就是這個）。50% 之下
         擲不滿 3 場的機率降到約 9%。
       ⚠⚠ 寫在既有的 `wildSpawn.rate`（**這張圖的遇敵率只有這一個地方**，鐵律 7）——
         不寫的話會掉到全域的 `tuning.wildRespawnRate`（0.25）。
       ⚠ **`pool` 故意留空**：古墓那 26 隻是由**敵人卡自己**宣告住這裡的
         （Excel 的「出沒地」＝`spawnAt:'tomb'`），`modules/town.js` 的
         `cardSpawnPool` 會把它們聯集進來 —— 在這裡再列一份必然走鐘。
       ⚠ `chase.wildRate` 那一格已經拿掉了：同一個量兩個地方寫就是鐵律 7 的病。 */
    wildSpawn: { rate: 0.5 },
    /* ⚠ 迷霧是預設（ver -913）—— **不要寫 `mist:0`**：這張是迷宮，走過才亮
       正是它的玩法。 */
    /* ══ 槍棺地圖（ver -1145）══════════════════════════════════════════════
       圖與座標由美術 ver -1144 一次產出：`tools/map_compose.py` 依
       `tools/map_layout.py` 的 tomb 版面**算**出墨點位置，所以圖上那顆點與
       這裡的數字**同一次算出來的**，不會走鐘（憲法 §6.5.4.4 那條「手打一份
       等於同一個拓樸有兩個真相」正是在講這件事）。
       ⚠⚠ 座標**照抄** `resources/map/_spots_tomb.json`，一個數字都不要用眼睛估。
       ⚠ 已驗過：34 格全部有點、34 顆點全部有格，而且**每一條出口的方向等於兩顆
         墨點的相對位置**（`left` 的鄰居真的在左邊…），33 條邊全過 —— 不然
         小地圖會與畫面上的箭頭矛盾。
       ⚠ 第一次上線不掛 `?v=`（新增不是同名覆蓋）。日後**同名覆蓋**那張圖時，
         記得那是 §5「同名覆蓋要加 `?v=`」的情形。
       ⚠ 這張**有迷霧**（上面那一條）：沒走到的格子蓋一團霧，所以墨點準不準
         玩家是一格一格看出來的 —— 走錯一格就露餡。 */
    /* ══⚠⚠⚠ **小地圖：一層一張，共三張**（ver -1649，Ray：「一層一張，共三層」）══
       ⚠⚠ `sheets` 是**由上往下取第一個「裝得下你現在那一格」的那一張**
         （`modules/town.js` 的 `mapSheet()`，鐵律 7/8：挑哪一張只有那一支在算）。
       ⚠⚠⚠ **圖與墨點是同一次算出來的**（`tools/map_compose.py`，§6.5.4.4 的 -1145）
         —— 座標照抄 `resources/map/_spots_tomb_l?.json`，**一個數字都不要用眼睛估**。
         改動拓樸之後要重跑那一支，兩邊一起換。
       ⚠ 舊寫法（單張 `img`＋`spots`）照舊吃得到 —— 其他 12 座城還是單張。 */
    map: {
      sheets: [
        /* ── 一層（21 格）── */
        { img:'resources/map/map_tomb_l1.webp?v=4e3e5aa0', spots:{
          gate:[0.4551, 0.9150], vestibule:[0.4551, 0.7600], lapidarium:[0.6400, 0.7600],
          ossuaryA:[0.8249, 0.7600], cryptA:[0.8249, 0.6049], nave:[0.4551, 0.6049],
          aisleW:[0.2702, 0.6049], tombniche:[0.0853, 0.6049], charnel:[0.0853, 0.7600],
          crossing:[0.4551, 0.4498], chantry:[0.2702, 0.4498], scriptorium:[0.0853, 0.4498],
          chapel:[0.6400, 0.4498], confessio:[0.8249, 0.4498], ambulatory:[0.6400, 0.2947],
          sacristy:[0.6400, 0.1396], apse:[0.4551, 0.2947], reliquary:[0.4551, 0.1396],
          cloister:[0.2702, 0.2947], wellyard:[0.2702, 0.1396], stair1:[0.0853, 0.2947],
        } },
        /* ── 二層（33 格）── */
        { img:'resources/map/map_tomb_l2.webp?v=65f4ba57', spots:{
          landing2:[0.1777, 0.4304], hall2:[0.1777, 0.3335], colonnade:[0.0853, 0.3335],
          mason:[0.0853, 0.2366], cistern:[0.1777, 0.2366], waterstair:[0.1777, 0.1396],
          corr2:[0.2702, 0.3335], sump:[0.2702, 0.4304], rotunda:[0.3626, 0.3335],
          censerroom:[0.3626, 0.4304], sarcE:[0.4551, 0.3335], ossuary2:[0.5475, 0.3335],
          kiln:[0.5475, 0.2366], nichehall:[0.3626, 0.2366], ossuary:[0.2702, 0.2366],
          shaft:[0.4551, 0.4304], urnvault:[0.6400, 0.3335], ashpit:[0.6400, 0.4304],
          graveldrop:[0.5475, 0.4304], saltroom:[0.6400, 0.2366], chimney:[0.6400, 0.1396],
          nitrepit:[0.7324, 0.2366], masonhall:[0.7324, 0.3335], toolniche:[0.8249, 0.3335],
          rubble:[0.7324, 0.4304], cryptwalk:[0.6400, 0.5273], deepwalk:[0.6400, 0.6243],
          brokenhall:[0.5475, 0.6243], sunkhall:[0.6400, 0.8181], mudpit:[0.6400, 0.9150],
          crossvault:[0.6400, 0.7212], falsestair:[0.5475, 0.7212], stair2:[0.7324, 0.7212],
        } },
        /* ── 三層（7 格）── */
        { img:'resources/map/map_tomb_l3.webp?v=1593ff7f', spots:{
          landing3:[0.1871, 0.1723], gallery3:[0.1871, 0.4133], vaultW:[0.6157, 0.4133],
          crypt:[0.1871, 0.6542], bonepit:[0.6157, 0.6542], lowaltar:[0.6157, 0.8952],
          adit:[0.1871, 0.8952],
        } },
      ],
    },
    nodes: {
      /* 入口＝遭遇戰的復活點，**不可以有戰鬥**（§6.5.2）。下方＝起飛（獨立的一點，
         沒有鄰接的地面圖）。☀ 全圖唯一看得到天空的一格 → 有四時段差分。 */
      /* ⚠⚠ **墓門：不出怪、追兵也不推進，但它不是安全點**（ver -1576，Ray：
         「墓門不是安全區但是也不出怪也不會追」）——
         `noWild:true` 管前者；**沒有 `rest:true`** ＝走回來不結算、不回血。
         ⚠ 這個分別是刻意的：它是「還沒開始」的緩衝，不是「可以回來喘息」的地方。
           真的能喘息的只有三個安全點（二層梯廳／三層梯廳／底層祭壇）。
         ⚠ 追兵在這一格不推進 —— 那一條由 `chase.idleAt` 管（見城上的 `chase`）。 */
      gate:       { bg:'tomb_gate', noWild:true, name:'伊甸古墓　墓門',
        /* ══⚠⚠⚠ **門預設是關著的**（ver -1142，Ray：「做一張關閉的墓門」
           →「(A) 同一格的另一個狀態」）══
           · `not:'tomb_opened'` ＝那支旗**還沒立**的時候用「關著」那一張；
             立了就退回節點的 `bg`（＝已交件那張撬開一道縫的）。
           · **為什麼是 `not` 不是 `need`**：節點的 `bg` 同時是**退路** ——
             把「關著」寫成基底的話，那張圖還沒交件時這一格會變成空畫面。
             這樣寫則是「關著的那張載不到 → 自動退回開著的那張」，不會開天窗。
           ⚠⚠ **鐵律 9：`tomb_opened` 誰插的 —— Ray 已經定了條件，實作後補**
             （ver -1143，他的原話：「後面補，**要找到另一個遺蹟啟動才會開**」）：
             · **誰插**：那座遺蹟**啟動**的那一段（劇本還沒寫）。
             · **誰拔**：沒有人（一去不回，同 `got_ship` 那一族）。
             · ⚠ 寫那一段的人**不要再發明第三支旗**：現有的「遺蹟啟動」旗有兩支 ——
               `ruins_altar_on`（木雅克神殿・深部祭壇，ver -923 已接上事件差分）與
               `ruins_gate_open`（石橋那道門）。如果 Ray 指的就是其中一座，
               直接在**那一段的收尾**順手 `flags:['tomb_opened']` 即可，
               這一格不必改（鐵律 9：一個狀態一個擁有事件）。
             在那之前門一律是關的（圖到了就看得到）。
           ⚠⚠ **門關著就進不去**（ver -1154，Ray：「閉門狀態不能入內」）——
             見下面的 `exitIf`。
           ⚠ 這一格是 ☀（唯一看得到天空的一格），所以關著的那張**也要四時段差分**：
             `Tomb_Gate_Sealed_dawn/_day/_dusk/_night`（全小寫，同既有交件慣例）。 */
        /* ⚠⚠ 第二條（ver -1683，Ray：「墓門的圖在**第一次遭遇墓主後**
           就換成關閉的圖，**永不再開**」）：`tomb_gk1_done` ＝登場戲演過了。
           ⚠ 上面那一條是「**還沒開門**」，這一條是「**又關上了**」——
             兩件事，只是剛好用同一張圖；兩條並存，中間那一段才是開著的。
           ⚠ **刻意沒有 `until`**：那就是「永不再開」。 */
        bgWhen:[ { not:'tomb_opened', bg:'tomb_gate_sealed' },
                 { need:'tomb_gk1_done', bg:'tomb_gate_sealed' } ],
        exits:{ up:'vestibule', right:'adit' },
        /* ══⚠⚠⚠ **門關著就進不去**（ver -1154，Ray：「閉門狀態不能入內」）══
           `tomb_opened` 沒立 ⇒ 往上的箭頭**整個不出現**（`exitsOf` 的 `exitIf`）。
           ⚠ 擋在**出口表**不是擋在 `go()`：箭頭都不出現，玩家才讀得出「那邊過不去」，
             而不是「按了沒反應」（同城鎮戰末端那一條，§6.5.4.3）。
           ⚠ 為什麼不必再補一句台詞：**背景自己就說了** —— 這一格關著的時候用的是
             `Tomb_Gate_Sealed`（`bgWhen`），畫面上就是一扇完全閉合的青銅門。
             世界能解釋的事不必再讓旁白講一次。
           ⚠ 於是這一格關著時只剩一個出口：**出航**（下）。降落看一眼、再飛走，
             那正是「還打不開」該有的樣子。
           ⚠⚠ **所以現在整座墓是進不去的**（`tomb_opened` 還沒有人插，見上面鐵律 9
             那一段）。要測內容就先立那支旗。 */
        /* ⚠⚠⚠ **一個節點只有一份 `exitIf`**（ver -1643 踩過）：物件字面重複的鍵
           **後者勝** —— 我一度在上面另外寫了一份 `{ right:'tomb_altar_on' }`，
           結果被這一份整個蓋掉，而且**畫面上完全正常**（廢坑道的箭頭永遠出不來）。
           兩條件寫在同一個物件裡。
           · `up`    ＝墓門本身要 `tomb_opened` 才進得去
           · `right` ＝廢坑道要 `tomb_altar_on`（祭壇啟動）才開 */
        /* ⚠⚠⚠ ver -1715（Ray：「墓門自遭遇墓主後就永久關閉不再開啟，無法從墓門進出」）：
           `!tomb_gk1_done` ＝**那支旗插了就沒有這個出口**（`exitIf` 的否定寫法，-1715 加的）。
           前庭那一邊的 `back` 同樣寫著（兩端都要關，不然變成單向門）。
           ⚠ 之後出墓只剩廢坑道 → 墓門那一格 → `tomb_exit_done` 的 `goto`／出航。 */
        exitIf:{ up:['tomb_opened','!tomb_gk1_done'], right:'tomb_altar_on' },
        /* ⚠⚠ **不掛 `flag`**：同石製遺蹟 —— 只飛得到的地方，到得了就走得了
           （ver -1154，Ray 回報「進了遺蹟無法出航」）。 */
        sail:{},
        /* ══⚠⚠⚠ 墓門・初次抵達（ver -1188，Ray 交稿，stage8 以後）══════════════
           門是關著的（`tomb_opened` 還沒有人插），所以這一段就是**站在門外**
           的一場戲 —— 蕾娜那句「正好，石壁關著我們也進不去」正是那個狀態。
           ⚠⚠ **分歧的條件是「先去了哪一座」**（Ray：「如果先走伊甸古墓而非
             貝利薩爾：分支多一句」）—— 旗是 `belisar_seen`
             （進圖就插，見 `TOWNS.belisar.visitFlag`）。
             · **沒去過**貝利薩爾 ⇒ **多一句**「為什麼偏偏先來這裡……」
               （`onlyIf` 反過來寫成 `skipIf`）。
             · **其餘整段兩種情形都演。**
             ⚠⚠ 這一點 ver -1189 由 Ray 親口確認（「多一句是指『為什麼偏偏先來
               這裡……』這句」）—— 他的稿把長段落標在「已經去過貝利薩爾」那一行
               底下，容易被讀成「長段只有那一邊才演」。**不是**：那一行是他在標
               「正常的那條路長什麼樣」，分歧只有開頭這一句的有無。
               ⚠ 所以**不要**把下面那幾拍掛上 `onlyIf:'belisar_seen'`。
           ⚠ `fromStage:8`（Ray：「stage8 以後」）。
           ⚠ 四人同台 ⇒ 分兩邊：`RENNA:'L'`（§6.5 的站位表，碰到安雅蕾娜放左）。 */
        acts:[ { flag:'tomb_gate', fromStage:8, sides:{ RENNA:'L' }, lines:[
          /* 先來這裡（還沒去過貝利薩爾）才有的那一句。 */
          Object.assign(ren('intense2','為什麼偏偏先來這裡……'), { skipIf:'belisar_seen' }),
          sor('amaze','好寒酸的遺蹟。'),
          nou('awkward','竟然說寒酸……'),
          ren('ask','畢竟是墓穴嘛。聽說裡面有一整座城呢。'),
          nou('surprise','聽說？'),
          ren('write','因為進去的探勘隊，都沒回來。'),
          any('panic',''),
          ren('watch','正好，石壁關著我們也進不去。就這樣回報吧！'),
          { speaker:'PLAYER', blank:true },
          ren('smile','……'),
          ren('smile','對，我就是怕。'),
          ren('smile','打死我都不想進去。'),
          sor('talk','怕？怕什麼？'),
          ren('meltdown','就是……幽靈之類的。'),
          sor('surprise','船一樣大的魔獸妳都不怕，怕那個？'),
          ren('scarejump','有什麼辦法！人家就是怕嘛！'),
          nou('awkward',''),
          any('talk','幽靈……要是有就好了。'),
          ren('scarejump','連安雅小姐都……'),
          /* ⚠ 這兩拍稿上沒標表情 ⇒ **不動立繪**（立繪是持續狀態，§6.5）。 */
          nou('sadsmile','某種意義上來說，那些死去的人……'),
          nou('sadsmilenoeye','都曾經是對某人來說特別的存在吧？'),
          ren('sad','……'),
          any('sob',''),
          ren('sighsweat','好啦，反正打不開就是打不開。'),
          /* ⚠ 稿上那個 `Varnholm` 是**地名的西文**不是立繪（`resources/SI/` 沒有
             這張圖），這一拍照上一拍的表情演。
             ⚠⚠ 城名 ver -1191 由 Ray 改成**拉芬斯達爾城**（Ravnsdal，大地圖上
             (577,243)）—— 稿上原本寫的「瓦恩霍姆」已作廢，全稿只有這一處。 */
          /* ⚠⚠⚠ **ver -1521：城名由「拉芬斯達爾城」改成「瓦恩霍姆城」** ——
             -1191 定案的舊名，**-1491 已經整座城改名成「雪都瓦恩霍姆」**
             （`TOWNS.ravnsdal.name`），而這一句是全稿唯一提到城名的地方、
             **沒有人跟著改** ⇒ 演出來會是一個遊戲裡根本不存在的地名。
             ⚠ 這正是 -1491 那一輪自己的教訓（`SETTLE_RENAMES`）的另一半：
               那張表接得住**存檔裡的鑰匙**，接不住**台詞裡的字**。
               **改 `TOWNS[].name` 之前，順手 grep 一次舊名。** */
          ren(null,'先到瓦恩霍姆城休整一下吧，或許能有相關的情報吧。'),
          /* ⚠⚠ **ver -1521 新增**（Ray 的新稿：「分支派生，若還未去過貝利薩爾」）——
             與開頭那句「為什麼偏偏先來這裡……」同一個條件的另一半：
             **先來這裡的人**才聽得到她提議「不然先去貝利薩爾」。
             ⚠ 底下索菈娜／諾薇兒那兩句**不掛條件**：-1189 Ray 親口確認過
               「多一句是指那一句」，而那兩句在兩條路上都讀得通（她就是想逃離這裡）。
               ⚠ 新稿的排版把它們排在同一個「分支派生」底下，**讀得成兩種**；
                 沿用 -1189 已經確認過的那一種，要改說一聲。 */
          ren('smile','不然，我們就先去貝利薩爾遺址。好不好？', { skipIf:'belisar_seen' }),
          sor('whisper','我說……修女小姐是不是全力想逃離這裡？'),
          nou('awkward','好像是……'),
          /* ⚠⚠ **M1 路線派生**（Ray 的新稿：「M1路線派生」）——
             安雅敢說「交給我」是因為那一夜她被蕾娜跟上、身分說破了。
             ⚠⚠⚠ **ver -1531：判準由 `onlyIf:'ep_m1_route'` 改成
               `skipIf:'ep_m2_route'`**（Ray：「**先 A 走 M1 聽得到啊**」）——
               與雪都那三處同一條原則（ver -1530）：A route（古墓）與 B route
               （東泊）是**非線性**的，先跑古墓的人兩支旗都沒有，而**那個狀態
               算 M1**（＝氣氛和諧、沒有秘密的那一條）。
               · -1521 寫成 `onlyIf` ⇒ 先 A 的人聽不到這一句。那不是「少一句」，
                 是把先 A 默默歸給了 M2 那一側。
               · 兩支旗互斥是資料保證的（M2 的 `until` 就是 M1 的 `need`），
                 所以 `skipIf:'ep_m2_route'` ＝「M1 或還沒發生」。
               ⚠ **全專案判 M1／M2 一律用 `ep_m2_route` 當判準**（鐵律 7：
                 一個分叉一個判準）—— 用 `ep_m1_route` 判就會把先 A 丟到錯的那一邊。
             ⚠ 上面那兩句（「幽靈……要是有就好了。」與蕾娜的「連安雅小姐都……」）
               **不受這一條管** —— 稿上它們在分支之外。 */
          any('answer','幽靈……交給我。不要怕。', { skipIf:'ep_m2_route' }),
          /* ⚠ 稿上寫的 `dyingcute` 沒有這張圖，ver -1189 由 Ray 改指
             `Renna_SI_scarecute`（鍵 `scarecute`，與 `cutescare` 同一張）。 */
          ren('scarecute','啊——夠了！出發了！'),
        ] },
        /* ══⚠⚠⚠ **墓門・stage7 以前**（ver -1521，Ray 交稿：「伊甸古墓stage7以前」）══
           還沒接到任務就自己飛過來看的那一趟：**只有蕾娜與諾薇兒講話**
           （索菈娜與安雅那時還不一定在船上），六句就走。
           ⚠⚠ 與上面那一段是**靠章節互斥**的（`untilStage:8` vs `fromStage:8`），
             所以**順序不影響**誰先取到 —— 排在後面只是因為上面那一段先寫。
             ⚠ 兩段各有各的 `flag`：stage7 以前看過的人，到了 stage8 照樣演長的那一段
               （那是兩件事，不是同一段的兩個版本）。
           ⚠ 這一段**不寫 `sides`**：台上只有蕾娜（本位右）與諾薇兒（本位左），
             本來就分兩邊（§6.5 的站位表）—— 安雅不在場，蕾娜不必讓位。
           ⚠ 諾薇兒那兩句稿上沒標表情 ⇒ `expr` 給 null（不動立繪，同上一段的作法）；
             她這一段的第一次上場就是底圖那一張。 */
        { flag:'tomb_gate_early', untilStage:8, lines:[
          ren('cringe','為什麼會飛到這種地方來？'),
          nou(null,'這是……什麼地方？'),
          ren('talkwork','北境的伊甸古墓。'),
          nou(null,'咦——？我以為應該是更大的遺蹟呢！'),
          ren('watch','這只是入口而已。'),
          ren('smile','石壁關著也進不去。看夠了就走吧。'),
        ] },
        /* ══⚠⚠⚠ **門開了**（ver -1525，Ray 的 Stage10-A 稿：「古墓入口」）══
           `need:'tomb_opened'` ＝石碑林那一段插的旗（見 `lake.grove`）。
           ⚠⚠ **排在那兩段之後**：`actDue` 由上往下取第一個成立的 ——
             排前面的話，「先跑鏡湖、沒來過古墓」的玩家第一次抵達就聽到
             「門開了呢」，而那一整段初見的戲（`tomb_gate`）會被推到下一次抵達。
             排後面則兩條路都對：初見一定先演 `tomb_gate`（它有自己的 flag）。 */
        { flag:'tomb_enter', need:'tomb_opened', sides:{ RENNA:'L' }, lines:atStage(11, [
          ren('commandsoft','門果然開了呢。走吧。'),
          sor('amaze','修女小姐突然不怕鬼了……'),
          nou('cringe','我覺得她氣到連幽靈都可以一拳打飛了……'),
          any('panic',''),
        ]) },
        /* ══⚠⚠⚠ **走出古墓回到墓門**（ver -1707，Ray 交稿）══════════════════════════
           稿上 `[尚未發生米夏事件，或M1路線]` ／ `[發生米夏事件，M2路線]` 兩段 ⇒ **兩個 act、共用一支
           `flag`**（`tomb_exit_done`）：M2 那一段排前面（多一個 `need`），其餘落到 M1。
           判準照雪都那幾處的慣例：**`ep_m2_route` 插著才是 M2**，兩支都沒有的（先跑古墓）走 M1。
           ⚠ `need:'tomb_altar_done'` ＝祭壇終戰那一段演完（廢坑道開了、人從那裡走回來）。
           ⚠ H 路線（`tomb_h_route`）的派生與換圖寫成成對的 `onlyIf`／`skipIf`。
           ⚠ 收尾 `goto:'@ravnsdal:inn'`：劇情合流在雪都旅店（見那一格的 `acts`）。 */
        { flag:'tomb_exit_done', need:['tomb_altar_done','ep_m2_route'], goto:'@ravnsdal:inn',
          sides:{ RENNA:'L', MISHA:'R' }, lines:atStage(13, [
          sor('carrynouvellejealous','什麼啊！早知道剛剛就從這裡進來就沒那麼多事了！'),
          ren('hugangry','那種事怎麼可能事先知道嘛！',   { onlyIf:'tomb_h_route' }),
          ren('blush',   '那種事怎麼可能事先知道嘛！',   { skipIf:'tomb_h_route' }),
          ren('hugangry','大概是工匠當初偷偷留的暗道吧。', { onlyIf:'tomb_h_route' }),
          ren('blush',   '大概是工匠當初偷偷留的暗道吧。', { skipIf:'tomb_h_route' }),
          sor('carrynouvellejealous','喔——真奸詐呢。'),
          /* ver -1732 Ray 稿：軍隊圍上改成 `se_troops`（Ray 交件），插圖 32_mishamarch 由下而上平移
             （時段差分：day＝稿的 -1、night＝-2、dusk／dawn＝-3，檔名照候選鏈 `_day/_night/_dusk/_dawn`），
             索菈娜那一句在插圖上講（不出立繪），「插圖結束」落在安雅 desperate 那一拍。
             ⚠ 米夏不再另掛一拍上台：他第一句俄語（`mis('talk',…)`）自己會把他放上來。 */
          /* ver -1734（Ray：「米夏 CI 放錯了，你放的是插圖，我要的是東泊這一拍的動畫」）：
             照東泊 `sleepy` 那一拍 —— 安 sleepy → 下一拍 `fx:'stare'`＋`fxCi:'ci_mishastare'`（半透明一閃、
             脈動、`noSkip`）與她的 terrify、換曲 `glasscradle` 同一瞬（同一拍的音樂，Ray 指定）→ 主角「！！」。
             ⚠ -1733 那一版（`021_mishalookback` 插圖＋`echoedart`）已撤。
             troop（`amb`）改掛在行軍插圖那一拍起（`fireOneShot` 立刻播、不等黑幕），到索菈娜那一句為止、
             下一拍 `amb:null` 停。 */
          any('sleepy',''),
          Object.assign(any('terrify',''), { bgm:'glasscradle', fx:'stare', fxCi:'ci_mishastare', noSkip:true }),
          { speaker:'PLAYER', text:'！！' },
          { speaker:'NARRATION', text:'', cg:'32_mishamarch', cgPan:'up', auto:2600, amb:'se_troops' },
          sor(null,'這些傢伙是……？軍隊？', { portrait:{ show:false } }),
          /* ⚠ **米夏帶兵出現，索菈娜放下諾薇兒備戰**（ver -1707，Ray 確認 3b）——
             從下一拍起兩人各用自己的立繪（索菈娜的下一句換成單人表情，諾薇兒以 `faint` 站著）。 */
          Object.assign(any('desperate',''), { cg:null, amb:null }),   // 插圖結束（ver -1732）＋ troop 停（-1733）
          ren('hugserious','……', { onlyIf:'tomb_h_route' }),
          ren('coldstare', '……', { skipIf:'tomb_h_route' }),
          /* ── H 路線派生（M2）── */
          ren('hugserious','……',                  { onlyIf:'tomb_h_route' }),
          ren('hugshock',  '',                    { onlyIf:'tomb_h_route' }),
          ren('hugangry2', '好了啦！放我下來啦！', { onlyIf:'tomb_h_route' }),
          any('silent',''),
          mis('frontopen','Я тебя уже предупреждал. Похоже, ты напрочь забыла о своём долге.'),
          any(null,'米夏！'),   // ver -1715：差分沿用上一張（Ray）
          mis('sideopen','Ты уже забыла, ради чего погибла Натали?'),
          any('terrify','Нет… всё не так……'),
          nou('faint','跟安雅長得好像……是她的兄弟？'),
          sor('back','好像是。年紀看起來差不多。'),
          ren('coldstare','……'),
          ren('think','安雅……安娜……米夏跟……米海爾？'),
          ren('lookaway','雙胞胎……？'),
          { speaker:'PLAYER', blank:true },
          ren('shockcalm','！！'),
          ren('shout','為什麼沒有第一時間告訴我！'),
          sor('cringe','呃——'),
          ren('callangry','米海爾殿下！'),
          mis('side','！！'),
          any('terrify','！！'),
          nou('faint','？？'),
          ren('callangry','您是謝索洛夫皇國的第一皇子，米海爾殿下沒錯吧？'),
          mis('frown','……'),
          ren('salute','我是聖王廳第十三騎士團一等監察官，蕾姬娜˙海森伯格。'),
          ren('invite','基於永夜協議，我代表聖王廳要求說明，您所謂安娜殿下的使命是？'),
          mis('frownopen','一等監察官……看來你也懂我們的語言。'),
          mis('closeopen','安娜，竟然連身份都告訴他們了嗎？'),
          ren('command','不，她從未表明過自己的身份。證明我猜想的是此時此刻的您本人。'),
          mis('frontshock','！！'),
          /* 四個上膛音不規則此起彼落、可重疊（稿） */
          /* ⚠ ver -1715：同一拍再加拔刀音 `se_sworddraw`（Ray 交件＋交辦）。 */
          Object.assign(mis('drawopen','聖王廳的女狐……！'), { se:[{ n:'se_sworddraw' }, { n:'se_weapon_reload' }, { n:'se_weapon_reload', delay:180 }, { n:'se_weapon_reload', delay:420 }, { n:'se_weapon_reload', delay:530 }] }),
          ren('askserious','遺蹟已探明完成，聖約騎士團馬上就會前來調查了。'),
          ren('commandsoft','容我提醒您仍是薩梅爾帝國的甲級戰犯，可不要在這教區盟邦出了什麼差池才好。'),
          mis('draw','……'),
          mis('drawopen','自詡神的代行者，卻自甘墮落為帝國走狗的聖王廳，豈會是我們對手？'),
          /* ⚠ ver -1715：這一拍放士兵立繪（Ray；`ART.retainer`，站米夏那一側，抽牌輪轉）。 */
          { speaker:'RETAINER', text:'殿下……', portrait:{ char:'RETAINER', expr:'front', show:true } },
          mis('draw','……'),
          mis('sideopen','安娜。', { se:'se_swordcease' }),   // ver -1715：收刀音（Ray）
          any('silent','……'),
          mis('closeopen','不要忘記，妳早就已經是死過一次的人。'),
          any('terrify','！！'),
          mis('sideopen','別讓娜塔莉白白死了。'),
          mis('back','撤收。'),
          Object.assign(any('desperate','……'), { hide:['MISHA'], amb:'se_troops', ambStop:3000 }),   // ver -1734：撤收的音效也是 troop，三秒淡出（Ray；取代 -1715 的 se_steps）
          ren('coldstare','……'),
          any('talk','對不起，是我拜託他……'),
          ren('coldstare','我理解的，安娜殿下。'),
          ren('coldstare','只是……'),
          ren('upset',''),
          /* 蕾娜轉身離開：高跟鞋聲 ＋ 好感降到這一級的最低值（稿，`affToFloor`）。 */
          { speaker:'NARRATION', text:'', se:'se_highheels', hide:['RENNA'], affToFloor:'RENNA', auto:1400 },
          nou('faint','啊！蕾娜小姐！'),
          sor('tire','唉，好不容易才和好，換你搞砸了啊。'),
          /* 劇情合流：雪都旅店、隔日早上 08:00（同北方泊地送行那一套：三秒淡黑 → 翌日卡 → goto）。
             ⚠ `tomb_misha_met` ＝在古墓見過米夏（ver -1707，Ray：「要，得回修東泊腳本分支，
               先掛著提醒我」）—— **東泊那邊還沒有人讀它**，見 HANDOFF。 */
          { speaker:'PLAYER', text:'', auto:3200, fadeOut:3000, flags:['tomb_misha_met','tomb_done'],   // tomb_done：ver -1717 起由這裡插（東泊走出旅店／分歧面板讀它）
            hide:['RENNA','NOUVELLE','ANYA','SORANA','MISHA'] },
          { speaker:'PLAYER', text:'', dayBreak:true, clockToNext:8 },
        ]) },
        { flag:'tomb_exit_done', need:['tomb_altar_done','ep_belisar_done'], goto:'@ravnsdal:inn',
          sides:{ RENNA:'L', MISHA:'R' }, lines:atStage(13, [
          sor('carrynouvellejealous','什麼啊！早知道剛剛就從這裡進來就沒那麼多事了！'),
          ren('hugangry','那種事怎麼可能事先知道嘛！',   { onlyIf:'tomb_h_route' }),
          ren('blush',   '那種事怎麼可能事先知道嘛！',   { skipIf:'tomb_h_route' }),
          ren('hugangry','大概是工匠當初偷偷留的暗道吧。', { onlyIf:'tomb_h_route' }),
          ren('blush',   '大概是工匠當初偷偷留的暗道吧。', { skipIf:'tomb_h_route' }),
          sor('carrynouvellejealous','喔——真奸詐呢。'),
          /* ver -1732 Ray 稿：軍隊圍上改成 `se_troops`（Ray 交件），插圖 32_mishamarch 由下而上平移
             （時段差分：day＝稿的 -1、night＝-2、dusk／dawn＝-3，檔名照候選鏈 `_day/_night/_dusk/_dawn`），
             索菈娜那一句在插圖上講（不出立繪），「插圖結束」落在安雅 desperate 那一拍。
             ⚠ 米夏不再另掛一拍上台：他第一句俄語（`mis('talk',…)`）自己會把他放上來。 */
          /* ver -1734（Ray：「米夏 CI 放錯了，你放的是插圖，我要的是東泊這一拍的動畫」）：
             照東泊 `sleepy` 那一拍 —— 安 sleepy → 下一拍 `fx:'stare'`＋`fxCi:'ci_mishastare'`（半透明一閃、
             脈動、`noSkip`）與她的 terrify、換曲 `glasscradle` 同一瞬（同一拍的音樂，Ray 指定）→ 主角「！！」。
             ⚠ -1733 那一版（`021_mishalookback` 插圖＋`echoedart`）已撤。
             troop（`amb`）改掛在行軍插圖那一拍起（`fireOneShot` 立刻播、不等黑幕），到索菈娜那一句為止、
             下一拍 `amb:null` 停。 */
          any('sleepy',''),
          Object.assign(any('terrify',''), { bgm:'glasscradle', fx:'stare', fxCi:'ci_mishastare', noSkip:true }),
          { speaker:'PLAYER', text:'！！' },
          { speaker:'NARRATION', text:'', cg:'32_mishamarch', cgPan:'up', auto:2600, amb:'se_troops' },
          sor(null,'這些傢伙是……？軍隊？', { portrait:{ show:false } }),
          /* ⚠ **米夏帶兵出現，索菈娜放下諾薇兒備戰**（ver -1707，Ray 確認 3b）——
             從下一拍起兩人各用自己的立繪（索菈娜的下一句換成單人表情，諾薇兒以 `faint` 站著）。 */
          Object.assign(any('desperate',''), { cg:null, amb:null }),   // 插圖結束（ver -1732）＋ troop 停（-1733）
          ren('hugserious','……', { onlyIf:'tomb_h_route' }),
          ren('coldstare', '……', { skipIf:'tomb_h_route' }),
          mis('talk','Хватит валять дурака, когда ты наконец займёшься делом？'),
          any(null,'米夏！'),   // ver -1715：差分沿用上一張（Ray）
          any(null,'Миш, послушай меня! Я уже давно не вызывала кошмары……'),
          mis(null,'И что? По-твоему, это повод бросить наш долг?'),
          /* ══ **BA・M1 版**（先去過古城、那一夜敲了蕾娜的門）══ ver -1716 的 BA 分支，-1720 拆成獨立版本
             （Ray：「當初把 A 路線共用 M1 把我自己搞混了，分一下」）。M2 版在上面、A 版在下面 —— 三個版本
             共用 `flag:'tomb_exit_done'`，由 `need`／`until` 分：M2＝`ep_m2_route`、BA・M1＝`ep_belisar_done`
             （沒 M2）、A＝`until:'ep_belisar_done'`。H 派生仍是四拍 `onlyIf:'tomb_h_route'`。 */
          /* ver -1722：照 Ray 交的 BA・M1 稿 —— 「……哼」與「聽得懂我們的語言」拿掉、兩句改字、H 派生後補 `se_snatch` 一拍（同 A 版）。 */
          ren('hugserious','！！', { onlyIf:'tomb_h_route' }),
          ren('lookaway',  '！！', { skipIf:'tomb_h_route' }),
          ren('hugtalk', '米海爾殿下，我是聖王廳第十三騎士團一等監察官，蕾姬娜˙海森伯格！', { onlyIf:'tomb_h_route' }),
          ren('talkwork','米海爾殿下，我是聖王廳第十三騎士團一等監察官，蕾姬娜˙海森伯格！', { skipIf:'tomb_h_route' }),
          ren('hugtalk', '基於永夜協議，我要求說明，您方才所謂安娜殿下的使命是指……？',     { onlyIf:'tomb_h_route' }),   // 稿上這句沒給表情，沿用上一句
          ren('talkwork','基於永夜協議，我要求說明，您方才所謂安娜殿下的使命是指……？',     { skipIf:'tomb_h_route' }),
          /* ── H 路線派生 ── */
          mis('close','……',                                   { onlyIf:'tomb_h_route' }),
          mis('sideopen','……原來聖王廳的聖職者那麼不檢點的嗎？', { onlyIf:'tomb_h_route' }),
          ren('hugshock','！！',                               { onlyIf:'tomb_h_route' }),
          ren('hugangry2','好了啦！可以放我下來了啦！',         { onlyIf:'tomb_h_route' }),
          { speaker:'NARRATION', text:'', se:'se_snatch', auto:600, onlyIf:'tomb_h_route' },   // 稿：snatch
          mis('close','……安娜，'),
          mis('talk','妳竟然連身份都告訴他們了？'),
          any('silent','……'),
          ren('invite','她從未表明過自己的身份。證明我猜想的是此時此刻的您本人喔。'),
          mis('frontshock','！！'),   // 稿上的「shock」＝米夏現有的 frontshock（Ray 確認）
          /* ⚠ ver -1715：同一拍再加拔刀音 `se_sworddraw`（Ray 交件＋交辦）。 */
          Object.assign(mis('drawopen','聖王廳的女狐……！'), { se:[{ n:'se_sworddraw' }, { n:'se_weapon_reload' }, { n:'se_weapon_reload', delay:180 }, { n:'se_weapon_reload', delay:420 }, { n:'se_weapon_reload', delay:530 }] }),
          ren('invite','遺蹟已探明完成，聖約騎士團馬上就會前來調查了。'),
          ren('pause','容我提醒您仍是薩梅爾帝國的甲級戰犯，可不要在這教區盟邦出了什麼差池才好。'),
          mis('draw','……'),
          mis('drawopen','自詡神的代行者，卻自甘墮落為帝國走狗的聖王廳，豈是我們對手？'),
          /* ⚠ ver -1715：這一拍放士兵立繪（Ray；`ART.retainer`，站米夏那一側，抽牌輪轉）。 */
          { speaker:'RETAINER', text:'殿下……', portrait:{ char:'RETAINER', expr:'front', show:true } },
          mis('draw','……'),
          mis('close','安娜。', { se:'se_swordcease' }),   // ver -1715：收刀音（Ray；M1 版同一拍）
          any('silent','……'),
          mis('closeopen','不要忘記，妳早就已經是死過一次的人。'),
          any('terrify','！！'),
          mis('frownopen','別讓娜塔莉白白死了。'),
          mis('back','撤收。'),
          Object.assign(any('desperate',''), { hide:['MISHA'], amb:'se_troops', ambStop:3000 }),   // ver -1734：撤收的音效也是 troop，三秒淡出（Ray；取代 -1715 的 se_steps）
          ren('determine','……'),
          sor('guardtalk','什麼啊那傢伙……？'),
          nou('faint',''),
          { speaker:'PLAYER', blank:true },
          ren('determine','……沒錯。'),
          ren('determine','安雅小姐……'),
          any('silent','……'),
          ren('determine','如果妳還是什麼都不能說……也沒關係。'),
          ren('determine','但是如果妳需要幫助……'),
          /* 蕾娜＋索菈娜一張圖（Ray 確認 4）：蕾娜先下台，這一張同時代表兩人。 */
          Object.assign(sor('rennaannoy','我們都在喔！'), { hide:['RENNA'] }),   // 從左邊出（ver -1710，差分自己帶 side:'L'）
          nou('faint','在喔……'),
          any('amaze',''),
          any('nod','嗯！'),
          /* 劇情合流：雪都旅店、隔日早上 08:00（同北方泊地送行那一套：三秒淡黑 → 翌日卡 → goto）。
             ⚠ `tomb_misha_met` ＝在古墓見過米夏（ver -1707，Ray：「要，得回修東泊腳本分支，
               先掛著提醒我」）—— **東泊那邊還沒有人讀它**，見 HANDOFF。 */
          { speaker:'PLAYER', text:'', auto:3200, fadeOut:3000, flags:['tomb_misha_met','tomb_done'],   // tomb_done：ver -1717 起由這裡插（東泊走出旅店／分歧面板讀它）
            hide:['RENNA','NOUVELLE','ANYA','SORANA','MISHA'] },
          { speaker:'PLAYER', text:'', dayBreak:true, clockToNext:8 },
        ]) },
        { flag:'tomb_exit_done', need:'tomb_altar_done', until:'ep_belisar_done', goto:'@ravnsdal:inn',
          sides:{ RENNA:'L', MISHA:'R' }, lines:atStage(13, [
          sor('carrynouvellejealous','什麼啊！早知道剛剛就從這裡進來就沒那麼多事了！'),
          ren('hugangry','那種事怎麼可能事先知道嘛！',   { onlyIf:'tomb_h_route' }),
          ren('blush',   '那種事怎麼可能事先知道嘛！',   { skipIf:'tomb_h_route' }),
          ren('hugangry','大概是工匠當初偷偷留的暗道吧。', { onlyIf:'tomb_h_route' }),
          ren('blush',   '大概是工匠當初偷偷留的暗道吧。', { skipIf:'tomb_h_route' }),
          sor('carrynouvellejealous','喔——真奸詐呢。'),
          /* ver -1732 Ray 稿：軍隊圍上改成 `se_troops`（Ray 交件），插圖 32_mishamarch 由下而上平移
             （時段差分：day＝稿的 -1、night＝-2、dusk／dawn＝-3，檔名照候選鏈 `_day/_night/_dusk/_dawn`），
             索菈娜那一句在插圖上講（不出立繪），「插圖結束」落在安雅 desperate 那一拍。
             ⚠ 米夏不再另掛一拍上台：他第一句俄語（`mis('talk',…)`）自己會把他放上來。 */
          /* ver -1734（Ray：「米夏 CI 放錯了，你放的是插圖，我要的是東泊這一拍的動畫」）：
             照東泊 `sleepy` 那一拍 —— 安 sleepy → 下一拍 `fx:'stare'`＋`fxCi:'ci_mishastare'`（半透明一閃、
             脈動、`noSkip`）與她的 terrify、換曲 `glasscradle` 同一瞬（同一拍的音樂，Ray 指定）→ 主角「！！」。
             ⚠ -1733 那一版（`021_mishalookback` 插圖＋`echoedart`）已撤。
             troop（`amb`）改掛在行軍插圖那一拍起（`fireOneShot` 立刻播、不等黑幕），到索菈娜那一句為止、
             下一拍 `amb:null` 停。 */
          any('sleepy',''),
          Object.assign(any('terrify',''), { bgm:'glasscradle', fx:'stare', fxCi:'ci_mishastare', noSkip:true }),
          { speaker:'PLAYER', text:'！！' },
          { speaker:'NARRATION', text:'', cg:'32_mishamarch', cgPan:'up', auto:2600, amb:'se_troops' },
          sor(null,'這些傢伙是……？軍隊？', { portrait:{ show:false } }),
          /* ⚠ **米夏帶兵出現，索菈娜放下諾薇兒備戰**（ver -1707，Ray 確認 3b）——
             從下一拍起兩人各用自己的立繪（索菈娜的下一句換成單人表情，諾薇兒以 `faint` 站著）。 */
          Object.assign(any('desperate',''), { cg:null, amb:null }),   // 插圖結束（ver -1732）＋ troop 停（-1733）
          ren('hugserious','……', { onlyIf:'tomb_h_route' }),
          ren('coldstare', '……', { skipIf:'tomb_h_route' }),
          mis('talk','Хватит валять дурака, когда ты наконец займёшься делом？'),
          any(null,'米夏！'),   // ver -1715：差分沿用上一張（Ray）
          any(null,'Миш, послушай меня! Я уже давно не вызывала кошмары……'),
          mis(null,'И что? По-твоему, это повод бросить наш долг?'),
          /* ══ **A 路線版**（先跑古墓，還沒去古城 —— 蕾娜第一次見到米夏）══ ver -1720，Ray 交的 A 路線稿。
             開頭到俄語那三句與 BA・M1 版相同（上面），從蕾娜的反應起是 A 自己的：她當場推出
             「米海爾・謝索洛夫」、諾薇兒接話、蕾娜自報身分 —— 沒有「……哼」與「聽得懂我們的語言」。
             H 派生的最後多一拍 `se_snatch`（稿上獨立一行 ⇒ 放在她那句之後的一拍）；
             索菈娜「所以小公主……是真的公主？」在 H 派生之外（兩條路都演）。
             ⚠ 從「聖王廳的女狐……！」起與 BA・M1 版相同（稿到「米：！！ shock」為止，其餘沿用）。 */
          ren('hugserious','安娜跟……米夏……',        { onlyIf:'tomb_h_route' }),
          ren('lookaway',  '安娜跟……米夏……',        { skipIf:'tomb_h_route' }),
          ren('hugserious','米海爾……謝索洛夫？',     { onlyIf:'tomb_h_route' }),
          ren('lookawaytalk','米海爾……謝索洛夫？',   { skipIf:'tomb_h_route' }),
          nou('faint','米海爾˙謝索洛夫？那不是……'),
          ren('hugtalk', '米海爾殿下！',              { onlyIf:'tomb_h_route' }),
          ren('talkwork','米海爾殿下！',              { skipIf:'tomb_h_route' }),
          mis('front',''),   // 稿：「米：misha_si_front.webp」—— 轉回正面的無台詞拍
          ren('hugtalk', '我是聖王廳第十三騎士團一等監察官，蕾姬娜˙海森伯格。', { onlyIf:'tomb_h_route' }),
          ren('talkwork','我是聖王廳第十三騎士團一等監察官，蕾姬娜˙馮˙海森伯格。', { skipIf:'tomb_h_route' }),
          ren('hugtalk', '基於永夜協議，我要求說明，為何您會身在此處？',       { onlyIf:'tomb_h_route' }),
          ren('talkwork','基於永夜協議，我要求說明，為何您會身在此處？',       { skipIf:'tomb_h_route' }),
          ren('hugtalk', '謝索洛夫皇國的第一皇子！',                            { onlyIf:'tomb_h_route' }),
          ren('command', '謝索洛夫皇國的第一皇子！',                            { skipIf:'tomb_h_route' }),
          /* ── H 路線派生 ── */
          mis('close','……',                                   { onlyIf:'tomb_h_route' }),
          mis('sideopen','……原來聖王廳的聖職者那麼不檢點的嗎？', { onlyIf:'tomb_h_route' }),
          ren('hugshock','！！',                               { onlyIf:'tomb_h_route' }),
          ren('hugangry2','好了啦！可以放我下來了啦！',         { onlyIf:'tomb_h_route' }),
          { speaker:'NARRATION', text:'', se:'se_snatch', auto:600, onlyIf:'tomb_h_route' },   // 稿：se_snatch（她被放下來）
          sor('surprise','所以小公主……是真的公主？'),
          mis('close','……安娜，'),
          mis('talk','妳竟然連身份都告訴他們了？'),
          any('silent','……'),
          ren('invite','她從未表明過自己的身份。證明我猜想的是此時此刻的您本人喔。'),
          mis('frontshock','！！'),   // 稿上的「shock」＝米夏現有的 frontshock
          /* ⚠ ver -1715：同一拍再加拔刀音 `se_sworddraw`（Ray 交件＋交辦）。 */
          Object.assign(mis('drawopen','聖王廳的女狐……！'), { se:[{ n:'se_sworddraw' }, { n:'se_weapon_reload' }, { n:'se_weapon_reload', delay:180 }, { n:'se_weapon_reload', delay:420 }, { n:'se_weapon_reload', delay:530 }] }),
          ren('invite','遺蹟已探明完成，聖約騎士團馬上就會前來調查了。'),
          ren('pause','容我提醒您仍是薩梅爾帝國的甲級戰犯，可不要在這教區盟邦出了什麼差池才好。'),
          mis('draw','……'),
          mis('drawopen','自詡神的代行者，卻自甘墮落為帝國走狗的聖王廳，豈是我們對手？'),
          /* ⚠ ver -1715：這一拍放士兵立繪（Ray；`ART.retainer`，站米夏那一側，抽牌輪轉）。 */
          { speaker:'RETAINER', text:'殿下……', portrait:{ char:'RETAINER', expr:'front', show:true } },
          mis('draw','……'),
          mis('close','安娜。', { se:'se_swordcease' }),   // ver -1715：收刀音（Ray；M1 版同一拍）
          any('silent','……'),
          mis('closeopen','不要忘記，妳早就已經是死過一次的人。'),
          any('terrify','！！'),
          mis('frownopen','別讓娜塔莉白白死了。'),
          mis('back','撤收。'),
          Object.assign(any('desperate',''), { hide:['MISHA'], amb:'se_troops', ambStop:3000 }),   // ver -1734：撤收的音效也是 troop，三秒淡出（Ray；取代 -1715 的 se_steps）
          ren('determine','……'),
          sor('guardtalk','什麼啊那傢伙……？'),
          /* ⚠ ver -1726 Ray 的 A 路線修正：到蕾娜第二個「……」為止就收 —— 「……沒錯／安雅小姐／我們都在喔」
             那一段是 BA・M1 的（蕾娜那一夜跟去過、已經知道要她說什麼），A 路線她第一次見到米夏，只有沉默。 */
          ren('determine','……'),
          /* 劇情合流：雪都旅店、隔日早上 08:00（同北方泊地送行那一套：三秒淡黑 → 翌日卡 → goto）。
             ⚠ `tomb_misha_met` ＝在古墓見過米夏（ver -1707，Ray：「要，得回修東泊腳本分支，
               先掛著提醒我」）—— **東泊那邊還沒有人讀它**，見 HANDOFF。 */
          { speaker:'PLAYER', text:'', auto:3200, fadeOut:3000, flags:['tomb_misha_met','tomb_done'],   // tomb_done：ver -1717 起由這裡插（東泊走出旅店／分歧面板讀它）
            hide:['RENNA','NOUVELLE','ANYA','SORANA','MISHA'] },
          { speaker:'PLAYER', text:'', dayBreak:true, clockToNext:8 },
        ]) } ] },
      /* ⚠⚠ **這一趟第一次踏進來不出怪**（ver -1618，Ray：「門廳第一次進去不出怪」）——
         走出去再走回來就照常擲。⚠ 判讀：古墓裡「門」那一側只有墓門（`noWild`）與
         這一格，所以「門廳」＝前庭。 */
      vestibule:  { bg:'tomb_vestibule', name:'伊甸古墓　前庭', noTime:true, noWildFirst:true,
        exits:{ up:'nave', right:'lapidarium', back:'gate' },
        /* ⚠ ver -1715：遭遇墓主之後（`tomb_gk1_done`）通往墓門的那一條**整個不出現**
           （與墓門那一格的 `up` 成對）。下面那個 `lock` 管的是更早的「追逐開始～遭遇之間」。 */
        exitIf:{ back:'!tomb_gk1_done' },
        /* ══⚠⚠⚠ **墓門關上了**（ver -1525，Ray 的 Stage10-A 稿：「此時往古墓出口
           移動會顯示『墓門關上了』」）══ 走既有的 `lock`（-786 的出口鎖，鐵律 8）。
           ⚠⚠ **鑰匙寫的是目的地 `gate` 不是方向** —— 通往墓門的那一條是 `back`
             （執行期算出來的），從不同方向走進前庭會落在不同的 `dir` 上。
             `lock` 這一版起兩種鑰匙都吃（見 `modules/town.js` 的說明）。
           ⚠ 箭頭照樣顯示（Ray 要的是「按了出訊息」不是「沒有箭頭」）。
           ⚠⚠ **沒有寫 `until`** ＝ 從追逐開始就一直關著。Ray **沒說什麼時候開** ——
             決戰那一段（⑨ 還沒做）收尾時要不要開由他定，定了補一個 `until` 就好。
             ⚠ 鐵律 9：現在「誰拔」是**沒有人**，那是明寫的、不是忘了寫。
           ⚠ 這一句是**旁白**（名字欄空），照 Ray 的字面。 */
        lock:{ gate:{ need:'tomb_chase_on', text:'（墓門關上了。）' } },
        /* ══⚠⚠⚠ **進古墓**（ver -1525，Ray 的 Stage10-A 稿）══ 索菈娜與蕾娜和解
           （或者說，蕾娜終於說出她在氣誰）的那一段。
           ⚠ 「深遠咆哮」走既有的 `se_enemy_roardeer`（四張龍卡都指它）——
             稿上的 `Se_groawing`（`enemy_lowroar.mp3`）**還沒進 `ASSETS`／
             `tuning.fileGain`**，用它是靜靜不播（§6.5.4 的那個坑）。 */
        acts:[ { flag:'tomb_talk', need:'tomb_enter', sides:{ RENNA:'L' }, lines:[
          /* ══⚠⚠⚠ **咆哮有兩支，看牠在不在同一個房間**（ver -1622，Ray 定案）══
             · 同一個房間 → `se_enemy_roardeer`（近，聽得出是什麼東西）
             · 不同房間　 → `se_monsterroardeep`（遠，悶在石頭裡）
             這一拍牠還在墓的深處 ⇒ 遠吼。 */
          { speaker:'NARRATION', text:'', se:'se_monsterroardeep', auto:1600 },
          sor('cringe','哇，那什麼？'),
          ren('write','禍魘吧，還能是什麼。'),
          sor('confuse','……'),
          sor('relief','那個啊……'),
          sor('confuse','我知道是我不對，看妳要把我一腳踢走，還是要殺要剮我都認！'),
          sor('determine','但妳要我哭哭啼啼地道歉，這我真的不會。'),
          sor('angry','能不能給個痛快？'),
          ren('curious','……'),
          ren('lookdown','抱歉……讓妳誤會了。'),
          ren('lookaside','我並沒有生妳的氣。'),
          nou('whisper','騙人。'),
          any('steady',''),
          ren('ask','是真的。'),
          sor('confuse','但是妳在生氣吧？'),
          ren('lookaside','……是。'),
          sor('confuse','那是在生誰的氣？'),   // ver -1570（Ray 指定）
          /* ⚠ ver -1572（Ray 補的分支）：這一拍**只有蕾娜 T3 以上才演**
             —— 她把臉別開的那一下是「被戳中了」，關係還不夠近的時候她不會露出來。
             ⚠ 無台詞拍：台上有人 ⇒ 要點一下才推進（§6.5 的 -628），那正是要的節奏。 */
          ren('upset','', { tierMin:3, tierWho:'RENNA' }),
          ren('lookawaytalk','沒有誰。'),
          ren('write','只是想早點結束這一切而已。'),
        ] },
        /* ══⚠⚠⚠ **墓主遭遇之後回到門廳：門已經關上了**（ver -1635／**-1636 由墓門搬到前庭**，
           Ray：「門廳是前庭」）══
           ⚠ `need:'tomb_chase_on'` ＝與這一格 `lock.gate` 用**同一支旗**（鐵律 7）：
             「門關上了」與「那一段對白」是同一件事的兩面，不要另立一支。
           ⚠ 演完才記 `flag`（同城鎮所有段落）—— 中途離開會再演一次，那是對的。
           ⚠ 關門音走 `se_kerberos_open`（Ray 指定的那一支；槍棺那一族的門音，
             這裡借來當青銅門），索菈娜推不開那一下是 `se_kerberos_drop`。 */
        { flag:'tomb_sealed_in', need:'tomb_chase_on', sides:{ RENNA:'L' }, lines:[
          { speaker:'NARRATION', text:'', se:'se_kerberos_open', shake:true, auto:1600 },
          any('scare','！！'),
          Object.assign(sor('battlecry','可惡！打不開了！'), { se:'se_kerberos_drop' }),
          nou('cringe','可是......以前的探勘隊是怎麼進出的？'),
          ren('talkwork','說是探勘，其實都是中世紀的盜墓者。大概是從其他地方挖進來的，如果能找到的話......'),
          sor('lookaway','大概......已經沒有出入口了。'),
          ren('shockcalm','！！'),
          sor('lookaway','門關上以後風完全停下來了，連一丁點流動都沒有。'),
          any('nervous',''),
          ren('command','別停下！先找到遺蹟中心，或許安雅小姐能再啟動一次！'),
          sor('ready','噢！'),
        ] },
      ] },
      /* 死胡同 A 的第一格 —— 圖上**不可以畫得像盡頭**（見交接檔 §六）。 */
      lapidarium: { bg:'tomb_lapidarium', name:'伊甸古墓　碑廊', noTime:true,
        exits:{ left:'vestibule', right:'ossuaryA' } },
      ossuaryA:   { bg:'tomb_ossuarya', name:'伊甸古墓　骨甕廊', noTime:true,
        exits:{ left:'lapidarium', up:'cryptA' } },
      /* ← 死胡同 A（三格深） */
      cryptA:     { bg:'tomb_crypta', name:'伊甸古墓　家族墓室', noTime:true,
        exits:{ back:'ossuaryA' } },
      /* 全場最高的一格 */
      /* ══⚠⚠⚠ **中殿與後殿各必出一次怪**（ver -1616，Ray：「我在中殿跟後殿各加
         一次 100% 遇敵，這樣在走進柱廳之前必定觸發首戰兩輪」）══════════════════
         ⚠⚠ **這兩格是割點**：實測墓門→柱廳最短 10 格，而**拿掉其中任一格，
           墓門就到不了柱廳** ⇒ 兩場是保證的，不是機率。
           （最短路：墓門→前庭→**中殿**→十字交會→禮拜堂→繞行廊→**後殿**→
             迴廊→第一道階梯→二層梯廳→柱廳）
         ⚠ 其餘格子照舊吃 `wildSpawn.rate`（50%）—— Ray：「並不是只有 100% 那兩格
           才出怪，中間還是有 50% 的踩怪有可能提前觸發登場」。所以這兩格是**下限**，
           不是唯一來源。
         ⚠ 抽哪一隻照舊走池子（`mustWild` 只保證「有一隻」，`fixed` 才是指定誰）。 */
      nave:       { bg:'tomb_nave', name:'伊甸古墓　中殿', noTime:true, mustWild:true,
        exits:{ up:'crossing', left:'aisleW', down:'vestibule' } },
      aisleW:     { bg:'tomb_aislew', name:'伊甸古墓　側廊', noTime:true,
        exits:{ right:'nave', left:'tombniche' } },
      tombniche:  { bg:'tomb_tombniche', name:'伊甸古墓　墓龕', noTime:true,
        exits:{ right:'aisleW', down:'charnel' } },
      /* ← 死胡同 B（三格深） */
      charnel:    { bg:'tomb_charnel', name:'伊甸古墓　藏骨所', noTime:true,
        exits:{ back:'tombniche' } },
      /* 四條拱廊交會，但**只有三個方向通得過去**（第四個砌死了） */
      crossing:   { bg:'tomb_crossing', name:'伊甸古墓　十字交會', noTime:true,
        exits:{ right:'chapel', left:'chantry', down:'nave' } },
      /* ← 死胡同 C（一格） */
      chantry:    { bg:'tomb_chantry', name:'伊甸古墓　誦經室', noTime:true,
        exits:{ back:'crossing', left:'scriptorium' } },
      /* ← 死胡同 C2（誦經室再往裡一格，ver -1634 擴張） */
      scriptorium:{ bg:'tomb_scriptorium',
                    name:'伊甸古墓　抄經房', noTime:true,
        exits:{ back:'chantry' } },
      chapel:     { bg:'tomb_chapel', name:'伊甸古墓　禮拜堂', noTime:true,
        exits:{ left:'crossing', up:'ambulatory', right:'confessio' } },
      /* ← 死胡同（ver -1634 擴張） */
      confessio:  { bg:'tomb_confessio',
                    name:'伊甸古墓　告解所', noTime:true,
        exits:{ back:'chapel' } },
      ambulatory: { bg:'tomb_ambulatory', name:'伊甸古墓　繞行廊', noTime:true,
        exits:{ down:'chapel', left:'apse', up:'sacristy' } },
      /* ← 死胡同（ver -1634 擴張） */
      sacristy:   { bg:'tomb_sacristy',
                    name:'伊甸古墓　法衣室', noTime:true,
        exits:{ back:'ambulatory' } },
      /* ☀ 拱頂塌了一個洞，光柱斜插下來 → **有四時段差分**（另一格是墓門） */
      apse:       { bg:'tomb_apse', name:'伊甸古墓　後殿', mustWild:true,
        exits:{ right:'ambulatory', up:'reliquary', left:'cloister' } },
      /* ← 死胡同 D（一格） */
      reliquary:  { bg:'tomb_reliquary', name:'伊甸古墓　聖骨匣室', noTime:true,
        exits:{ back:'apse' } },
      cloister:   { bg:'tomb_cloister', name:'伊甸古墓　迴廊', noTime:true,
        exits:{ right:'apse', left:'stair1', up:'wellyard' } },
      /* ← 死胡同（ver -1634 擴張） */
      wellyard:   { bg:'tomb_wellyard',
                    name:'伊甸古墓　井庭', noTime:true,
        exits:{ back:'cloister' } },
      /* ⚠ 樹上的**橋**：找不到就真的下不去，沒有第二條路 */
      /* ══⚠⚠⚠ **安全點換了一組**（ver -1574，Ray：「安全點是二層梯廳、三層梯廳
         跟底層祭壇」）══ -1525 那一版是「**兩個樓梯**及最終房間前」
         （`stair1`／`stair2`／`gallery3`）—— **三格都已經拔掉**。
         ⚠⚠ 連 `noWild` 一起拔：那一格不再是安全點，就沒有理由不出怪
           （§6.5.4.3：安全點一律 `noWild`，反過來也一樣）。
           ⚠ 這表示**最終房間前（`gallery3`）現在會出怪** —— 那是這一版的結果，
             不是漏掉。要留一格喘息就說一聲。
         ⚠ 新的三格見下面各自的註解：`landing2`／`landing3`／`lowaltar`。 */
      /* ⚠⚠ ~~安全點之一~~（ver -1525，Ray：「整張地圖只有三處安全點，
         分別在**兩個樓梯**及**最終房間前**」）—— 走既有的 `rest:true`
         （§6.5.4.4 的安全區：走進去閉棺結算；沒打過架就不作動）。
         ⚠ `noWild` 照舊由那一條規矩帶（安全點不刷怪）——
           這張圖現在本來就沒有 `wildSpawn`，接上之後要記得。 */
      stair1:     { bg:'tomb_stair1', name:'伊甸古墓　表層階梯', noTime:true,
        exits:{ right:'cloister', up:'landing2' } },
      /* ⚠ ver -1572（Ray：「二階梯廳設為安全區」）：`noWild:true` ＝這一格不出野怪。
         ⚠ 它與**安全區旗**（`safehouse_<圖>`）是兩件事：那個是整張圖會開會關的狀態，
           這個是**這一格的性質**（同神殿入口那一條，§6.5.4.4 的 -879）。
         ⚠ 下一格（`hall2` 柱廳）是守墓者那一場 —— 一階一格，上來喘口氣就開打。 */
      /* ⚠⚠ **安全點之一**（ver -1574，Ray 指定）：`rest:true` ＝走進去就閉棺結算
         ＋資源回滿（§6.5.4.3）；`noWild` 是那一條規矩自己帶的（收尾點不刷怪）。
         ⚠ 它同時是「二層的入口」—— 上一格（柱廳）就是守墓者那一場，
           打完退回這裡喘一口氣，是這張圖唯一靠近前線的安全點。 */
      landing2:   { bg:'tomb_landing2', name:'伊甸古墓　二層梯廳', noTime:true,
        exits:{ up:'hall2', back:'stair1' }, rest:true, noWild:true },
      hall2:      { bg:'tomb_hall2', name:'伊甸古墓　柱廳', noTime:true,
        /* ⚠ 這一格**只演守墓者那幾場劇情戰**，不刷雜怪（ver -1612，Ray 指定）。 */
        noWild:true,
        exits:{ up:'cistern', right:'corr2', down:'landing2', left:'colonnade' },
        /* ══⚠⚠⚠ **守墓者・降臨**（ver -1525，Ray 的 Stage10-A 稿）══════════════
           ⚠⚠⚠ **觸發條件是暫代的**：稿上是「**三場戰鬥後**」，而**這張圖現在
             一隻雜怪都沒有**（`TOWNS.tomb` 沒有 `wildSpawn`，26 隻古墓怪的**數值卡
             還在等 Ray**，見 `resources/enemy/_tomb_mon_spec.md`）。
             ⇒ 這一版改成「**走到柱廳**才演」，`need:'tomb_talk'`。
             ⚠⚠ **ver -1570 由圓廳移到這裡**（Ray：「古墓中進到柱廳必觸發守墓者戰鬥
               與小隊分組事件」）—— 柱廳是二層的**第一個**大空間（從 `landing2` 上來
               就是它），圓廳在更裡面。擺在圓廳等於「先逛完半層才出事」。
             ⚠⚠⚠ **「小隊分組事件」Ray 還沒給稿** —— 這一段現在只有守墓者那一場。
               分組要決定的是「誰跟誰一組、分開之後畫面怎麼走」，那是劇本的事，
               不是我能填的。稿到了接在這一段的收尾（`tomb_chase_on` 之前）。
             ⚠ 雜怪的卡到齊、`wildSpawn` 接上之後，**把這一段改成數戰鬥次數**
               （現在沒有那個計數器；要做就照鐵律 9 先決定「誰加、誰歸零」）。
           ⚠ 「震動」「爆裂音」走 `shake`／既有的龍吟（稿上的 `Se_groawing` 那支
             音檔還沒登記，見前庭那一段的說明）。
           ⚠⚠ **打完不清場、也不淨化**：`gk_*` 四張卡都是 `kind:'multi'`（規格 §九）
             —— 那正是「沒有淨化反應」這句台詞成立的前提。
           ⚠⚠ 收尾插 **`tomb_chase_on`** ＝追逐開始（⑨ 那一塊要吃它：墓門關上、
             追兵推進、三處安全點）。**現在還沒有人讀它** —— 鐵律 9 的名字先留好。 */
        /* ══⚠⚠⚠ **這一格拆成兩段**（ver -1603）══════════════════════════════════
           · **柱廳的氣氛戲**（「這個地方好大……」那四句）—— 講的是**柱廳這個地方**
             （死胡同、先把地圖建立起來），**只在柱廳演**，不跟著追兵跑。
           · **守墓者的登場戲**（震動 → 「什麼東西？」→ 咆哮 → 開打 → 兩階段揭露
             → 小隊分組）—— 那是**牠**的戲，牠在哪裡現身就在哪裡演
             （追兵第一次現身時由 `chase.intro` 帶過去，見城上的 `chase`）。
           ⚠⚠ -1599 我把**整段**（含死胡同那四句）都拉去接，Ray 退回：
             「在柱廳才觸發的劇情被拉到直接接上」。-1602 整個撤掉之後又變成
             「打完第三隻直接出守墓者、沒跑劇情」。**兩個抱怨的交集就是這條分界線。**
           ⚠ 兩段各有各的 `flag`：柱廳那一段走到柱廳才演；登場戲哪邊先到哪邊演。 */
        acts:[ { flag:'tomb_hall2_arrive', need:'tomb_talk', sides:{ RENNA:'L' }, lines:[
          nou('shock','這個地方好大……'),
          sor('backcarry','還一堆死胡同，好像一直在走來走去而已。'),
          ren('write','先把地圖建立起來就輕鬆了。走過的每一步都不會白費。'),
          sor('tire','話是這麼說……'),
          /* ══⚠⚠⚠ **二戰・第一輪**（ver -1616，Ray：「移動到柱廳觸發畫地圖劇情，
             進入強制戰鬥，一戰完後觸發我們才不會輸劇情」）══
             ⚠⚠ **柱廳的戰鬥是這一格自己的劇情戰，不是追擊戰**：柱廳與二層梯廳
               都是 `noWild`，追兵站得上去但踩到不開打（`chaseActDue` 第一行）。
               所以「柱廳必為二戰兩輪」是**資料保證**的，不靠追兵剛好追到。
             ⚠ 兩拍前置照既有的寫法（震動＋龍吟＋再震一下）—— `gk_*` 四張卡
               自己帶 `entrance`＋`entranceBlast`，降臨演出由卡上的 `riseFx` 開
               （ver -1615，Ray：「每一次守墓者戰都要有降臨特效」）。 */
          /* ⚠⚠ **遠吼先響一秒，落石再砸下來**（ver -1650，Ray：「話是這麼說後面播
             rockimpact 跟 deeproar，deeproar 先播 1 秒」）——
             `se` 吃 `{n,delay}`（story.js 的 -1413）：先聽到牠在遠處，
             一秒之後天花板才開始掉。 */
          { speaker:'NARRATION', text:'', se:'se_monsterroardeep', auto:1000 },
          /* ⚠⚠ **震動要與落石同一拍**（ver -1652，Ray：「話是這麼說那一拍的震動沒加到
             rockimpact」）—— -1650 寫成同一拍的 `{n,delay:1000}`，但那一拍的 `auto`
             只有 1000ms ⇒ 落石正好落在**換拍的那一瞬**，震動早就演完了。
             拆成兩拍：遠吼先響一秒（不震），落石與震動一起來。 */
          { speaker:'NARRATION', text:'', shake:true, se:'se_rockimpact', auto:1400 },
          /* ⚠ **第二次震動加播瓦礫崩落**（ver -1650，Ray 指定）。 */
          { speaker:'NARRATION', text:'', shake:true, auto:1400,
            se:['se_enemy_roardeer','se_brickcrush'] },
          { battle:'tomb_gk2' },
        ] },
        /* ══⚠⚠ **追兵帶著走的三段戲**（`chase.scenes`，ver -1616）══════════════════
           三段都標 `chaseOnly:true` ＝**只有被追上帶得動，走進柱廳不算**
           （Ray -1616：「柱廳怎麼可能會有登場？登場是在進古墓後兩戰以後移動
             下一格觸發」）。台詞照舊住在這一格，**在哪演由追兵站在哪決定**。 */
        { flag:'tomb_gk1_done', need:'tomb_talk', chaseOnly:true, sides:{ RENNA:'L' }, lines:[
          /* ⚠ **第一次登場的震動要兩聲疊在一起**（ver -1622，Ray 指定）：
             `se_rockimpact`（落石砸下）＋`se_brickcrush`（瓦礫崩落）。
             ⚠ `se:` 本來就吃陣列（story.js 的 -1002：同一拍要同時發的音不要拆兩拍，
               拆了就把「同時發生」演成「先後發生」）。 */
          { speaker:'NARRATION', text:'', shake:true,
            se:['se_rockimpact','se_brickcrush'], auto:1200 },
          any('lookup',''),
          nou('shock2','什、什麼東西？'),
          { speaker:'NARRATION', text:'', se:'se_enemy_roardeer', shake:true, auto:1400 },
          sor('battlecry','麻煩的東西來了！'),
          /* ⚠⚠ **撤立繪，再降臨**（ver -1628，Ray 指定）：`hide:'*'` ＝把台上的人全撤
             （ver -1547 那一支，走同一個 `leaveSlot`）—— 舞台清空了，降臨才是這一拍
             唯一的主角；人留在台上的話牠是從立繪後面冒出來的。
             ⚠ 點名一個個寫也做得到，但那是**會過期的清單**：那一拍台上站著誰是
               演到那裡才知道的（先被追上／直接走到柱廳，台上的人不一樣）。 */
          /* ══⚠⚠⚠ **先在劇情層跑降臨，再推棺進戰鬥**（ver -1622，Ray 指定）══
             走既有的**中景層**（`cgBack` ＋ `cgBackRise`，與龍在祭壇那一段同一支，
             鐵律 8）—— 那是「有東西出現在這一景裡」，不是換插圖，所以不算轉場。
             ⚠ **要有人收**：打完那一場的下一拍寫 `cgBack:null`（同祭壇那一段）。 */
          /* ⚠⚠ `cgBackAs:'gk_seal'` ＝**與開打之後同一個大小**（ver -1703，Ray：「墓主劇情中
             降臨時還是小尺寸的，調成跟戰鬥畫面一樣大」）—— 取代 `cgBackFit`／`cgBackScale:0.9`。 */
          { speaker:'NARRATION', text:'', hide:'*',
            cgBack:'resources/enemy/mon_gravekeeper_seal_wide.webp',   // 12-08 Ray「劇情中的降臨都位移了」：卡的 fit 已換成新 IAR 寬畫布（1344×768）那一組，舊直式圖套上去整隻往上偏 ⇒ 改用同一張寬畫布（＝待機第 0 格），與開打之後同位同大
            cgBackRise:true, cgBackAs:'gk_seal', shake:true,   // ver -1881：降臨時畫面震動（Ray）
            se:'se_enemy_roardeer', auto:1800 },
          /* ⚠⚠ **只有這一拍推棺**（ver -1622，Ray 指定）：`kerbRise:true`。
             其餘每一場（含二戰兩輪與所有追擊戰）都是原地開棺 —— 完整的推棺儀式
             是「一場戰鬥開始了」的宣告，一段之內演五次就不是宣告了（§6.5.4.3 的 -587）。 */
          Object.assign({ battle:'tomb_gk1' }, { kerbRise:true }),
          /* ⚠ 打完了、牠倒在那裡 ⇒ 中景換成**倒地差分**（ver -1703，Ray：「嚇死我了的劇情時
             背景的墓主應該用 down」）。 */
          Object.assign(nou('relief','嚇、嚇死我了！'), { cgBackDown:'gk_seal' }),
          sor('guardtalk','棘手了點，但也不是不能應付。'),
          sor('guard','只是……好像哪裡不太對勁。'),
          ren('think','不對勁……'),
          ren('shockcalm','！！'),
          ren('shout','趕快走！離開這裡！'),
          any('scare',''),
          /* ⚠ **這一句自己就是一記震動**（ver -1622，Ray：「那東西沒有死震動同時播
             se_brickcrush」）—— 收掉 -1570 那一拍獨立的咆哮（咆哮移到下面的降臨拍上）。 */
          /* ⚠⚠ `force:true`（ver -1703，Ray：「沒有淨化反應那一拍要播 se_brickcrush」）——
             戰鬥收尾的倒地震動也是 brickcrush，常常還沒播完，被「不准疊自己」那條擋掉。 */
          Object.assign(ren('shout','沒有淨化反應，那東西沒有死！'),
                        { shake:true, se:{ n:'se_brickcrush', force:true } }),
          /* ⚠ 稿上寫的是 `Se_groawing` —— **庫裡沒有那一支**（整個 se/ 沒有任何
             growl／groan）。先用最接近的 `se_monsterroardeep`（低沉的獸吼）。
             真的要另一支音就補檔案，這裡改一個字。 */
          { speaker:'NARRATION', text:'', se:'se_monsterroardeep', auto:1000 },
          nou('shock','！！'),
          /* ⚠ 再下一個震動＝落石（ver -1622，Ray 指定）。 */
          { speaker:'NARRATION', text:'', shake:true, se:'se_rockimpact', auto:1200 },
          /* ⚠⚠ **再降臨一次，這次不推棺**（ver -1622，Ray 指定）——
             同一支中景層降臨，戰鬥那一拍不寫 `kerbRise` ＝原地開棺。 */
          /* ⚠ **這一次也撤立繪**（ver -1631，Ray 指定）—— 與第一次降臨同一個作法。 */
          /* ══⚠⚠⚠ **第二輪：倒地的屍體跑淨化 → 馬上進戰鬥 → 在戰鬥裡降臨**（ver -1703，Ray：
             「首戰第二輪讓背景墓主的 down 屍體跑淨化，然後馬上進戰鬥再降臨」
             「戰鬥中再降臨是 deerroar＋降臨音兩個音效同時，不要再有其他 se」）══
             ⚠ 這一拍**不寫 se**：兩聲都在戰鬥的著地那一刻（卡上 `entrance`＋`entranceAlso`）。
             ⚠ 戰鬥那一拍沒寫 `kerbRise` ⇒ 原地開棺、**照卡上 `riseFx` 在戰鬥裡降臨**。 */
          { speaker:'NARRATION', text:'', hide:'*', cgBackPurge:true, auto:700 },
          /* ══⚠⚠⚠ **牠又降臨了一次 ＝ 首戰的第二輪**（ver -1570；-1616 定名）══
             牠剛被打死、卻又整隻站回來 —— 蕾娜下一句「那不是再生……這個東西把
             『死亡』本身覆寫了」正是**看到第二次**才說得出口。
             ⚠⚠ **首戰兩輪都是 `gk_seal`（聖印失效）**，柱廳的二戰兩輪才換成
               `gk_offset`（錯格重影）—— Ray（-1616）：「型態不要輪出」。
               那幾個型態是**一次比一次更壞的揭露**，被隨機輪出來就沒有揭露可言。 */
          { battle:'tomb_gk1' },
          /* ⚠ 第二輪打贏：一樣換成倒地差分（ver -1703，Ray：「首戰第二輪打贏一樣」）。 */
          Object.assign(ren('intense','那不是再生……'), { cgBackDown:'gk_seal' }),
          ren('intense2','牠把『死亡』本身覆寫了！'),
          nou('shock2','那不就……跟聖徒化一樣……！'),   // ver -1703 Ray：用 si_shock2
          /* ⚠⚠⚠ **追逐正式開始的旗插在這一拍**（ver -1608）：牠登場了，門關上了。
             ⚠ 原本掛在**分組**那一段的收尾 —— 而分組是柱廳專屬的（-1607），
               先被追上的人走不到 ⇒ 後面吃這支旗的東西整串失效
               （`tomb_carry` 背安雅、墓門的 `lock`）。**旗要跟著「牠登場」走。** */
          /* ⚠ **中景層要有人收**（ver -1622）：降臨那兩拍放上去的去背圖是**持續狀態**，
             不寫 `cgBack:null` 它會一路留在後面的每一景前面（§6.5 的「立繪是持續狀態」
             同一條）。收在這一段的最後一拍。 */
          /* ⚠⚠ 倒地差分**不在這裡收**（ver -1703）：這一段演完追兵就進入倒地停頓，
             由 `town.refreshChaseDown` 接手（同一張圖、同一個框 ⇒ 不閃）；
             離開這一格那一支自己會收（-1622 的 `cgBack:null` 已撤）。 */
          Object.assign(sor('battlecry','什麼跟什麼啊沒完沒了！'),
                        { flags:['tomb_chase_on'] }),
          /* ⚠ ver -1628（Ray 交稿）：這一段的收尾 —— 牠被打退但沒死，所以是「快走」
             不是「打贏了」。 */
          ren('command','趁他還沒完成覆寫快走！'),
        ] },
        /* ② **二戰之前被追上**（ver -1616，Ray 交稿）。
           ⚠⚠⚠ `until:'tomb_gk1_split'` ＝Ray 明講「**如果到我們才不會輸之前沒出
             死纏濫打的話，就不會再出死纏爛打**」—— 過了時機就作廢，**不補演**。
             （`namedAct` 以前不判 `until`，-1616 補上，鐵律 7：與 `actDue` 同一個語意。） */
        { flag:'tomb_chase_taunt', need:'tomb_carry', until:'tomb_gk1_split',
          chaseOnly:true, sides:{ RENNA:'L' }, lines:[
          /* ⚠ **戰後才講**（ver -1618，Ray：「死纏爛打是戰後才出，不是先出」）。 */
          { battle:'tomb_gk1' },
          sor('backcarry','真是死纏濫打！'),
          ren('shout','這樣下去不是辦法！得盡快找到遺蹟中心！'),
        ] },
        /* ③ **二戰之後被追上**（ver -1616，Ray 交稿）。
           ⚠ 這時隊上只剩諾薇兒（分組演完了）—— `need` 指的正是那一段的旗。 */
        { flag:'tomb_chase_offer', need:'tomb_gk1_split',
          chaseOnly:true, lines:[
          /* ⚠ **戰後才講**（ver -1620，Ray 指定；同死纏濫打那一段）。 */
          { battle:'tomb_gk1' },
          nou('desperate','我......我沒問題的！'),
          nou('desperate','請盡量使用我！'),
        ] },
        /* ══⚠⚠⚠ **小隊分組 —— 這一段只在柱廳演**（ver -1607，Ray：「什麼跟什麼啊
           沒完沒了。**然後這一段劇情就結束了**…你又又又又又他媽的把踩到柱廳才觸發
           的劇情接上去」）══════════════════════════════════════════════════════
           追逐的登場戲（上一段）到「什麼跟什麼啊沒完沒了！」**就結束**；
           分組（含 Execute 插圖、`tomb_chase_on`／`tomb_split`）是**踩到柱廳**才演的。
           ⚠⚠ -1599／-1603／-1606 我連錯三次，每次都把這一段一起拖到追兵現身的
             那一格去接 —— **它不在 `chase.intro` 上**（那一支指名的是 `tomb_gk1_done`）。
           ⚠ `need:'tomb_gk1_done'` ＝登場戲演過了才輪到它：
             · 先被追上（在別的格子看到登場戲）→ 之後走到柱廳才演這一段
             · 直接走到柱廳 → 氣氛戲 → 登場戲 → 這一段，三段接續一次演完 */
        { flag:'tomb_gk1_split', need:'tomb_hall2_arrive', sides:{ RENNA:'L' }, lines:[
          /* ══⚠⚠⚠ **小隊分組**（ver -1571，Ray 交稿）══════════════════════════════
             這一段結束時**隊上只剩諾薇兒** —— 蕾娜帶安雅、索菈娜押後先撤。
             ⚠⚠ 收尾插兩支旗，各管一件事（鐵律 9：一個狀態一個擁有事件）：
               · `tomb_chase_on` ＝追逐開始（⑨ 那一塊要吃它）
               · `tomb_split`    ＝**分組了**（搭檔只剩諾薇兒／蕾娜不在場 ⇒ 沒有評價）
               ⚠ 不要合成一支：「追兵推進到哪裡」與「誰在你旁邊」是兩件事，
                 日後會合了追逐也可能還沒結束。
             ⚠ `tomb_chase_on` 由原本索菈娜那一句**移到這一段的最後一拍** ——
               分組完才算真的開始跑。 */
          /* ⚠⚠ **換曲從這一拍起**（ver -1615 立；-1618／**-1652 各往前挪一次**，
             Ray：「BGM 從蕾娜的別鬧了的前一拍，主角的對白開始換」）：
             這一拍只管**那一刻**，「撐到下一首被指定為止」是城上的 `bgmWhen`
             （`need:'tomb_split'` ＋ `lock`，沒有終點）。 */
          /* ⚠ 兩拍新增（ver -1696 改稿）：她先抱怨一句，主角的上膛音才有東西可以打斷。 */
          ren('intense2','一直被追著跑，根本沒辦法好好找路！'),
          { speaker:'PLAYER', blank:true, bgm:'rituale', se:'se_weapon_reload' },
          ren('shockcalm','！！'),
          ren('callangry','別鬧了！你一個人怎麼應付！'),
          nou('steady','我跟他留下！蕾娜小姐帶安雅小姐先走！'),
          any('crying','不要！'),   // ver -1704 Ray：二戰後這一句用 crying
          ren('callangry','別這樣！大家一起走！'),
          /* ⚠⚠ 稿上的「Execute 插圖」＝ `resources/ci/ci_torsten_execute.png`
             （`ASSETS.cutin_exc_torsten` 指的是同一張）。
             ⚠ 寫**明確路徑**（含 `/`）：那條路不吃時段候選鏈、也不掛 `CG_DIR`
               —— 這張圖住在 `resources/ci/`，不在 `illustration/`
               （鐵律 7：一張圖一份，不複製過去）。 */
          /* ⚠ 由下往上平移（ver -1603，Ray 指定）：`cgPan:'up'`。 */
          { speaker:'NARRATION', text:'', cg:'resources/ci/ci_torsten_execute.png',
            cgPan:'up', auto:1600 },
          { speaker:'PLAYER', blank:true },
          /* ⚠ 稿上寫 `Renna_SI_shocked` —— 去時態之後她的鍵是 `shock`（ver -1554）。 */
          ren('shock','！！'),
          /* 回原背景。⚠ `cg:null` 也算轉場 ⇒ 會清一次場，而**這一拍自己的立繪**
             在 `reveal()` 裡上台（跑在清場之後），所以蕾娜照樣站得出來。 */
          Object.assign(ren('reach','不是……不是那樣！'), { cg:null }),
          /* ══⚠ **蕾娜 T3 以上才多講這兩句**（ver -1572，Ray 補的分支）══
             ⚠ 看的是**蕾娜自己**的段位（說話者就是她），`tierWho` 寫出來只是讓它
               一眼讀得懂 —— 不寫也對，但這一段同時有「諾薇兒的 T 分支」在下面，
               兩組並排時不寫死看的是誰，下一個人一定會讀錯。 */
          ren('reach','你不用證明什麼！你什麼都不用證明啊！', { tierMin:3, tierWho:'RENNA' }),
          ren('reachcry','我……我是因為……！',                { tierMin:3, tierWho:'RENNA' }),
          nou('steady','索菈娜小姐，她們兩位就交給妳了。'),
          sor('ready','……知道了。'),
          /* ⚠⚠⚠ **兩支旗掛在這一拍，不掛在最後一拍** —— 最後那一拍是 `tierMin:3`，
             **T2 以下的玩家永遠走不到**，旗就永遠不會插（同 -1565 教堂那個坑的另一面：
             那次是條件判錯人，這次是把結果掛在只有一半玩家看得到的拍子上）。
             ⚠ 這一拍是**無條件**的，而且語意正好：她們要走了。 */
          /* ⚠⚠⚠ **`tomb_chase_on` 已移到登場戲的收尾**（ver -1608，見那一段）——
             這一拍只剩 `tomb_split`（＝分組了，搭檔只剩諾薇兒）。
             ⚠ 兩支旗本來就各管一件事（鐵律 9），-1607 把整段分組切成柱廳專屬之後，
               `tomb_chase_on` 跟著被關進來 ⇒ 先被追上的人永遠插不到它
               ⇒ **背安雅（`tomb_carry`，`need:'tomb_chase_on'`）整段不見**
               （Ray 回報）。 */
          Object.assign(sor('ready','一會見！'), { flags:['tomb_split'] }),
          /* ══ 好感分歧（諾薇兒）══
             ⚠⚠ `tierWho` **一定要寫**：不寫＝看說話者自己，而 T3 那一條的第一拍是
               **主角**（他不在好感表上）⇒ 整條永遠不成立（ver -1565 在教堂踩過的
               同一個坑，`script_lint.py` 現在會擋）。
             ⚠ 門檻不是等於：`tierMax:2`／`tierMin:3`，日後多一段 T4 不必回頭改。 */
          /* ══⚠⚠ **索菈娜講完「一會見！」就下台**（ver -1619，Ray 指定）══
             她要走了 —— 留在台上被壓暗，讀起來是「她還站在那裡沒動」。
             ⚠⚠ **兩條分支都要寫**：下面那兩拍是 `tierMax:2`／`tierMin:3` 的
               **互斥**分歧，只寫其中一條，另一半的玩家她就撤不掉
               （同這一段收尾插旗那條的同一個坑，只是方向相反：
                 旗不可以掛在分歧上，舞台指示則是**每一條分歧都要有**）。
             ⚠ `hide` 在那一拍**開頭**就執行（不跟著 `reveal` 延後），
               所以她是在諾薇兒開口的同時滑出去的，不會多佔一拍。 */
          nou('steady','我，一定會幫你把賽西莉學姐贏回來！',
              { tierMax:2, tierWho:'NOUVELLE', hide:['SORANA'] }),
          { speaker:'PLAYER', blank:true, tierMin:3, tierWho:'NOUVELLE', hide:['SORANA'] },
          nou('steady','嗯！',            { tierMin:3, tierWho:'NOUVELLE' }),
          nou('steady','我們……才不會輸給任何人！', { tierMin:3, tierWho:'NOUVELLE' }),
          /* ══⚠⚠⚠ **二戰・第二輪**（ver -1616，Ray：「諾薇兒『我們才不會輸』之後
             馬上同一個地點再戰」）══
             ⚠⚠ 上面那三拍是 `tierMin:3` 的分歧 —— **這幾拍一定要無條件**，
               不然 T2 以下的玩家永遠打不到第二輪，而且畫面上不會有任何錯誤訊息
               （同這一段收尾插旗那條：不要把結果掛在只有一半玩家看得到的拍子上）。 */
          /* ⚠⚠ 順序照**首戰的第二輪**：**咆哮在前、震動在後**（ver -1620）——
             那是「牠又站起來了」的讀法（先聽到，再感覺到牠落地）；
             輪1 與首戰輪1 一樣是震動在前（先感覺到，才知道有東西來了）。 */
          { speaker:'NARRATION', text:'', se:'se_enemy_roardeer', shake:true, auto:1400 },
          { speaker:'NARRATION', text:'', shake:true, auto:1200 },
          { battle:'tomb_gk2' },
          /* ══⚠⚠⚠ **從這一拍起追擊變密急**（ver -1616，Ray 給的數字 3／2／2）══
             參數在城上的 `chase.hard`，門就是**這一段自己的 `flag`**
             （`tomb_gk1_split`，段落演完才記）—— 不另立一支旗：
             「柱廳那一段演完了」與「追擊變密急了」是同一個時刻（鐵律 7）。 */
          nou('runserious','得趕快追上大家才行！'),
        ] } ] },

      /* ← 死胡同 E（一格） */
      /* ══ 柱廳往西的側翼（ver -1634 擴張）：列柱廊 → 石工房（死胡同） ══ */
      colonnade:  { bg:'tomb_colonnade',
                    name:'伊甸古墓　列柱廊', noTime:true,
        exits:{ right:'hall2', up:'mason' } },
      mason:      { bg:'tomb_mason',
                    name:'伊甸古墓　石工房', noTime:true,
        exits:{ back:'colonnade' } },
      cistern:    { bg:'tomb_cistern', name:'伊甸古墓　蓄水池', noTime:true,
        exits:{ back:'hall2', up:'waterstair' } },
      /* ← 死胡同 A2（蓄水池再往裡一格，ver -1634 擴張） */
      waterstair: { bg:'tomb_waterstair',
                    name:'伊甸古墓　汲水階', noTime:true,
        exits:{ back:'cistern' } },
      corr2:      { bg:'tomb_corr2', name:'伊甸古墓　長廊', noTime:true,
        exits:{ left:'hall2', down:'sump', right:'rotunda' } },
      /* ← 死胡同 F（一格） */
      sump:       { bg:'tomb_sump', name:'伊甸古墓　積水坑', noTime:true,
        exits:{ back:'corr2' } },
      rotunda:    { bg:'tomb_rotunda', name:'伊甸古墓　圓廳', noTime:true,
        exits:{ left:'corr2', up:'nichehall', right:'sarcE', down:'censerroom' } },
      /* ← 死胡同（ver -1634 擴張） */
      censerroom: { bg:'tomb_censerroom',
                    name:'伊甸古墓　香爐室', noTime:true,
        exits:{ back:'rotunda' } },

      /* 死胡同 G 的第一格 —— 圖要畫得**比正路還氣派**（把玩家騙進來） */
      sarcE:      { bg:'tomb_sarce', name:'伊甸古墓　石棺室', noTime:true,
        exits:{ left:'rotunda', right:'ossuary2', down:'shaft' } },
      ossuary2:   { bg:'tomb_ossuary2', name:'伊甸古墓　甕棺廊', noTime:true,
        exits:{ left:'sarcE', up:'kiln', right:'urnvault' } },
      /* ← 死胡同 G（三格深） */
      kiln:       { bg:'tomb_kiln', name:'伊甸古墓　焚化窯', noTime:true,
        exits:{ back:'ossuary2' } },
      nichehall:  { bg:'tomb_nichehall', name:'伊甸古墓　壁龕廊', noTime:true,
        exits:{ down:'rotunda', left:'ossuary' },
        /* ══⚠⚠⚠ **下一個房間**（ver -1525，Ray 的 Stage10-A 稿）══
           ⚠ 「索拉娜背著安雅插畫」**還沒有檔案** ⇒ **不寫 `cg:`**（寫了就是六個候選
             全 404，§6.5.4 的 -433 那一課）。圖到了補在「上來！」那一拍、
             下一拍 `cg:null` 收掉。 */
        acts:[ { flag:'tomb_carry', need:'tomb_chase_on', sides:{ RENNA:'L' }, lines:[
          /* ⚠ 腳步音是 `se_steps`（ver -1636，Ray 指定）—— 不是 `se_walk`。 */
          { speaker:'NARRATION', text:'', se:'se_stepsbig', auto:1200 },   // ver -1871（Ray）：遺蹟內改用 se_stepsbig（舊的那支腳步）
          any('talkshy',''),
          /* ⚠ **遠吼**（ver -1629，Ray 指定）：牠被打退之後留在上一格，這一段是
             「換一個房間」演的 ⇒ 照 -1622 那條規矩走 `se_monsterroardeep`
             （同一個房間才是 `se_enemy_roardeer`）。 */
          { speaker:'NARRATION', text:'', se:'se_monsterroardeep', auto:1400 },
          any('terrify',''),
          sor('ready','上來！'),
          any('nervous','！！'),
          sor('backcarry','打不死的東西我們耗不起！快走！'),
          nou('runserious',''),
          ren('run',''),
        ] } ] },
      /* 骨牆後面那一道窄門就是第二道階梯（很容易被當成裝飾） */
      ossuary:    { bg:'tomb_ossuary', name:'伊甸古墓　骨室', noTime:true,
        exits:{ right:'nichehall' } },
      /* ⚠ 同上：樹上的橋 */
      /* ══ ver -1638 擴張（Ray：「二層梯廳到三層梯廳的格數太少，至少 10 格，
         而且方向性我希望是往下，比較反直覺，第二層再多一點房間」）══════════════
         二層的主幹改成**一路往下**：梯廳→柱廳→列柱廊→長廊→圓廳→壁龕廊→石棺室
         →甕棺廊→骨室→墓道→第二道階梯（**10 步**），每一格再掛一條死路。 */
      shaft:      { bg:'tomb_shaft',
                    name:'伊甸古墓　豎井', noTime:true,
        exits:{ up:'sarcE', right:'graveldrop' } },
      urnvault:   { bg:'tomb_urnvault',
                    name:'伊甸古墓　甕窖', noTime:true,
        exits:{ left:'ossuary2', up:'saltroom', right:'masonhall', down:'ashpit' } },
      ashpit:     { bg:'tomb_ashpit',
                    name:'伊甸古墓　灰坑', noTime:true,
        exits:{ up:'urnvault', down:'cryptwalk', left:'graveldrop' } },
      graveldrop: { bg:'tomb_graveldrop',
                    name:'伊甸古墓　碎石陷落', noTime:true,
        exits:{ right:'ashpit', down:'brokenhall', left:'shaft' } },
      /* ══ ver -1641：**甕窖做成四岔路**（Ray：「每個方向都加入路線與岔路，
         不然就算往下，只有一條路也算不上迷宮」）══════════════════════════════
         甕窖 ＝ 來路（左・甕棺廊）／往下（灰坑→墓道→階梯）／
                 往上（硝室：再岔兩條）／往右（石工長廳：再岔兩條）。 */
      saltroom:   { bg:'tomb_saltroom',
                    name:'伊甸古墓　硝室', noTime:true,
        exits:{ down:'urnvault', up:'chimney', right:'nitrepit' } },
      chimney:    { bg:'tomb_chimney',
                    name:'伊甸古墓　排煙井', noTime:true,
        exits:{ down:'saltroom' } },
      nitrepit:   { bg:'tomb_nitrepit',
                    name:'伊甸古墓　硝坑', noTime:true,
        exits:{ left:'saltroom' } },
      masonhall:  { bg:'tomb_masonhall',
                    name:'伊甸古墓　石工長廳', noTime:true,
        exits:{ left:'urnvault', right:'toolniche', down:'rubble' } },
      toolniche:  { bg:'tomb_toolniche',
                    name:'伊甸古墓　工具龕', noTime:true,
        exits:{ left:'masonhall' } },
      rubble:     { bg:'tomb_rubble',
                    name:'伊甸古墓　落石堆', noTime:true,
        exits:{ up:'masonhall' } },
      cryptwalk:  { bg:'tomb_cryptwalk',
                    name:'伊甸古墓　墓道', noTime:true,
        exits:{ up:'ashpit', down:'deepwalk' } },
      /* ══ ver -1642：**墓道加深，而且要轉彎才到得了底層階梯**（Ray：「墓道再深
         一點，並在踩到底層階梯前再給岔路，要轉彎才能到底層階梯，不要讓玩家
         一直線就走得到」）══════════════════════════════════════════════════
         灰坑→墓道→墓道深處→十字墓窖（岔口）→**右**轉才是第二道階梯；
         往左是塌陷的階梯 —— 看起來像階梯的死路（那正是「試錯成本」）。 */
      deepwalk:   { bg:'tomb_deepwalk',
                    name:'伊甸古墓　墓道深處', noTime:true,
        exits:{ up:'cryptwalk', down:'crossvault' } },
      /* ══ ver -1643：破碎廊道 —— 塌陷的階梯往上一格，接回碎石陷落（再接豎井）══
         ⚠ 這是全圖第一個**環**：走到塌陷的階梯不再是白走，它通回上一層那一串。 */
      brokenhall: { bg:'tomb_brokenhall',
                    name:'伊甸古墓　破碎廊道', noTime:true,
        exits:{ down:'falsestair', up:'graveldrop' } },
      /* ══ ver -1643：十字墓窖往下那兩格（死路）══ 一直按「下」會走進這裡。 */
      sunkhall:   { bg:'tomb_sunkhall',
                    name:'伊甸古墓　沉陷廳', noTime:true,
        exits:{ up:'crossvault', down:'mudpit' } },
      mudpit:     { bg:'tomb_mudpit',
                    name:'伊甸古墓　淤泥坑', noTime:true,
        exits:{ up:'sunkhall' } },
      crossvault: { bg:'tomb_crossvault',
                    name:'伊甸古墓　十字墓窖', noTime:true,
        exits:{ up:'deepwalk', left:'falsestair', right:'stair2', down:'sunkhall' } },
      falsestair: { bg:'tomb_falsestair',
                    name:'伊甸古墓　塌陷的階梯', noTime:true,
        exits:{ right:'crossvault', up:'brokenhall' } },
      stair2:     { bg:'tomb_stair2', name:'伊甸古墓　底層階梯', noTime:true,
        exits:{ left:'crossvault', down:'landing3' } },
      /* ⚠⚠ **安全點之二**（ver -1574，Ray 指定）。 */
      /* ⚠ 名字由「三層梯廳」改成**底層梯廳**（ver -1671，Ray 指定）。
         ⚠⚠ 小地圖第三張（`map_tomb_l3.webp`）上的草書地名是**畫上去的** ——
           那張圖還寫著舊名，要改得回美術（鐵律 11）。這裡只改資料。 */
      landing3:   { bg:'tomb_landing3', name:'伊甸古墓　底層梯廳', noTime:true,
        exits:{ up:'stair2', down:'gallery3' }, rest:true, noWild:true,
        /* ══════════════════════════════════════════════════════════════════
           **底層梯廳（ver -1671，Ray 交稿）** —— 稿上第一句是「底層梯廳，**結算後**」
           ⚠⚠⚠ 「結算後」**不必寫任何東西**：這一格是 `rest:true`，而 §6.5.4.3 的
             全域規則（ver -1574，Ray：「安全點處如果有劇情**先跑結算再跑劇情**，
             這是全域規則」）已經保證了順序 —— `enter()` 會先讓 `restActDue` 收帳、
             收完才回頭演這一段。**不要在開頭補 `settle:true`**，那會結算兩次。
           ⚠ `need:'tomb_gk1_split'` ＝柱廳分組那一段演完（＝追逐已經開始）。
           ⚠ 站位沿用古墓其餘幾段的 `sides:{RENNA:'L'}`：安雅本位右且**不讓**
             （§6.5 的表），所以蕾娜一定要讓到左。四個人同台 ⇒ 同側換人走抽牌輪轉。
           ══════════════════════════════════════════════════════════════════ */
        acts:[ { flag:'tomb_low_arrive', need:'tomb_gk1_split', storyBattle:true, sides:{ RENNA:'L' }, lines:[
          /* ── 牠在外面撞入口 ── 一組 ＝ 撞擊 ＋0.2 秒的落磚 ＋**上方**落塵。
             ⚠⚠ `dust:'top'` 是**這一拍**的覆寫（ver -1671）：塵是從天花板被震下來的。
               不寫就是原本那一版（由下往上揚）—— 漏寫的下場是方向不對，不是沒有煙。 */
          /* ⚠⚠ **踏進底層梯廳 ＝ Stage 12**（ver -1681 定為 15；**ver -1725 改號成 12-A**，
             Ray：「stage 12-A 始於古墓第三層…把 13-BA 14BA 15 都刪掉」）。
             ⚠ 只升不降是 `story.js` 讀 `line.stage` 時夾的（-1725 才真的守住；`prog.setStage`
               本身原樣寫入）—— BA 順序的人走到這裡已經是 13，不會被拉回 12；
               回頭再走進來一次也不會把進度弄壞。
             ⚠ 掛在**這一段的第一拍**：那就是「他到了」的那一刻。 */
          { speaker:'NARRATION', text:'', stage:12,
            se:[{ n:'se_heavycursh', dust:'top' }, { n:'se_brickcrush', delay:200, dust:'top' }],
            shakeHold:900, auto:1200 },
          nou('cringe','入口太小了，牠進不來……'),
          { speaker:'NARRATION', text:'',
            se:[{ n:'se_heavycursh', dust:'top' }, { n:'se_brickcrush', delay:200, dust:'top' }],
            shakeHold:900, auto:1200 },
          nou('scare2','但是這樣撐不久……'),
          /* ⚠ 稿：「0.3 秒後再播一組，**四次**」⇒ 每組間隔 0.5 秒（組內 0.2 ＋ 隔 0.3）。
             ⚠ 四次寫成**明確的八個 delay**，不另做「重複 N 次」的機制 ——
               這是一次性的四下，不是狀態（狀態的那一版是下面的 `quakeHold`）。 */
          { speaker:'NARRATION', text:'', se:[
              { n:'se_heavycursh', dust:'top' },              { n:'se_brickcrush', delay: 200, dust:'top' },
              { n:'se_heavycursh', delay: 500, dust:'top' },  { n:'se_brickcrush', delay: 700, dust:'top' },
              { n:'se_heavycursh', delay:1000, dust:'top' },  { n:'se_brickcrush', delay:1200, dust:'top' },
              { n:'se_heavycursh', delay:1500, dust:'top' },  { n:'se_brickcrush', delay:1700, dust:'top' },
            ], shakeHold:2400, auto:2400 },
          /* ⚠⚠ **她這一句沒有立繪**（ver -1672，Ray：「索的『喂』本來就沒有立繪」）——
             `show:false` ＝**不要把她放上台**，台上維持諾薇兒。
             ⚠ 不可以只寫 `sor(null,…)`：`N(who)` 產生的 `portrait` 是 `show:true`，
               沒給表情只是「不換表情」，她照樣會帶著基本立繪滑進來。
               「沒有表情」與「不上台」是兩件事。
             ⚠ 這一拍讀起來正好是**畫外的那一聲喊**（她們三個剛趕到）。 */
          { speaker:'SORANA', text:'喂——', portrait:{ char:'SORANA', show:false } },
          nou('surprise','大家……！'),
          /* ⚠⚠⚠ **`tomb_rejoin` 在這一拍插**（ver -1672）—— 蕾娜回到隊上的那一刻。
             `script/evaluation.js` 的 `AWAY_WHEN` 從 -1571 就寫著
             `{ from:'tomb_split', until:'tomb_rejoin' }`，而那一行的註解說得很清楚：
             「`until` 還沒有人插是刻意的…**名字先留好，插旗的事件由那一段自己認領**」
             —— **這一段就是那個事件**（同 `tomb_altar_on` 的情形）。
             ⚠⚠ 不插的話**結算頁永遠寫「評價者不在場」**（實測 -1672 那一趟就是），
               而畫面上不會有任何錯誤訊息：等第照算、只是蕾娜那一格永遠不出來。
             ⚠ 掛在**蕾娜自己第一次開口**那一拍，不掛在「喂——」（那是索菈娜）：
               這支旗問的是「評價者在不在場」。 */
          Object.assign(ren('shockcalm','！！'), { flags:['tomb_rejoin'] }),
          ren('sad','這不是遍體鱗傷了嗎……'),
          { speaker:'NOUVELLE', text:'不要緊，我還可以......', portrait:{ char:'NOUVELLE', expr:'desperate', show:true } },
          /* ⚠⚠ **同一句話、兩張表情**（稿上那兩行的字一模一樣）：她說到一半就倒下去了
             ⇒ 第二拍**照抄同一句**、只換立繪。
             ⚠ 不要寫成「一拍換兩次立繪」：換圖是延後執行的（§6.5 的 -647），
               同一拍換兩次的話第二張根本來不及畫上去。 */
          /* ⚠⚠ **一句話、兩張臉**（ver -1684，Ray：「諾薇兒的第二句『不要緊有我在』
             其實是第一句，**同句換 si 而已**」）—— 她是說到一半倒下去的。
             -1671 寫成兩拍同樣的字，玩家讀到的是「這句話講了兩次」。
             ⚠ `exprThen` 的實作在 `story.js`（`reveal()` 裡那一段）：狀態立刻改成
               `faint`（她已經昏了），只有畫面上那一下是延後的。 */
          { speaker:'NARRATION', text:'', se:'se_fall', auto:900 },
          /* ══ 插圖 26（諾薇兒暈倒）—— **只有諾薇兒 T3 以上看得到**（Ray 的稿）══
             ⚠⚠ `tierWho:'NOUVELLE'` **一定要寫**：不寫＝看說話者自己，而這一拍的
               說話者是旁白（不在好感表上）⇒ 整條永遠不成立（-1565 那個坑，lint 會擋）。
             ⚠ 是 **.png**（規約 WebP）—— 候選鏈吃得到，但轉檔時這一行要跟著動。
             ⚠ 由下而上平移 ＝ `cgPan:'up'`。 */
          { speaker:'NARRATION', text:'', cg:'26_nouvellefaint', cgNoTime:true,
            cgPan:'up', auto:2200, tierMin:3, tierWho:'NOUVELLE' },
          { speaker:'NARRATION', text:'', cg:null, auto:200, tierMin:3, tierWho:'NOUVELLE' },
          { speaker:'NOUVELLE', text:'', portrait:{ char:'NOUVELLE', expr:'faint', show:true } },
          any('crying','諾薇兒！'),
          ren('worry','暈過去了……先給她退燒藥。'),
          /* ══⚠⚠ **從這一拍起持續撞到進戰鬥為止**（稿：「0.3～0.7 秒後再播一組…
             **持續播到拔旗**」）══ 跨句的狀態 ⇒ `quakeHold`（§6.5 的 -638 那一族）。
             ⚠⚠⚠ **不可以沿用 `se`／`shake`**：那兩個是一次性的，`stopFx` 每推一句
               就收掉 —— 而且不會有任何錯誤訊息，只是「撞一下就沒了」。
             ⚠ 出口是既有的那四個（進戰鬥／結算／換場／離場），下面墓主那一場就是它。 */
          { speaker:'NARRATION', text:'', quakeHold:true, auto:600 },
          sor('battlecry','可惡！那東西不知道什麼叫放棄嗎？'),
          sor('battlecrylookserious','！！'),
          sor('battlecrylookserious','有風……是外面的氣味！'),
          ren('chase','也就是說……'),
          sor('battlecrylookup','拜那傢伙大鬧之賜，外壁可能有什麼地方裂開了！'),
          /* ⚠ 稿：「`se_rockimpact`，`se_bricks` **同時**播…然後播 deeproar」
             ⇒ 前兩支 delay 都是 0（同時），吼聲排在後面。
             ⚠ `deeproar` ＝ `se_monsterroardeep`（「遠吼」那一條用的同一支）。 */
          { speaker:'NARRATION', text:'', se:[
              { n:'se_rockimpact', dust:'top' }, { n:'se_brickcrush', dust:'top' },
              { n:'se_monsterroardeep', delay:700 },
            ], shakeHold:1200, auto:1800 },
          any('panic','過來了！'),
          /* 上膛音 —— 主武器那一支（`se_weapon_reload`）。 */
          { speaker:'NARRATION', text:'', se:'se_weapon_reload', auto:900 },
          { speaker:'PLAYER', blank:true },
          ren('shockopen','！！'),
          /* ══ 好感分歧（**蕾娜**）══ 兩條互斥，都要寫完整（含收圖）。
             ⚠ 門檻不是等於：`tierMax:2`／`tierMin:3`，日後多一段 T4 不必回頭改。 */
          /* ── T3 以上：直接上插圖 27（**由下而上**平移）──
             ⚠⚠ ver -1699 照 Ray 重貼的分支全文改三件：
               ① **拿掉插圖前那一句** `ren('meltdown','別這樣……')` —— 他重貼的
                  `[分支開始]…[分支結束]` 裡沒有它，這一段是整條分支的全文。
               ② `cgPan` **`down` → `up`**（稿上「下向上平移」）—— 原本是反的。
               ③ 兩句台詞換字。 */
          { speaker:'NARRATION', text:'', cg:'27_rennapull', cgNoTime:true, cgPan:'up',
            auto:1400, tierMin:3, tierWho:'RENNA' },
          ren(null,'……一起走，好不好？',                         { tierMin:3, tierWho:'RENNA' }),
          ren(null,'諾薇兒熔斷了，已經沒有人可以幫你——',         { tierMin:3, tierWho:'RENNA' }),
          { speaker:'NARRATION', text:'', cg:null, auto:200, tierMin:3, tierWho:'RENNA' },
          /* ── T2 以下 ── */
          ren('callangry','別逞強，一起走！',             { tierMax:2, tierWho:'RENNA' }),
          ren('callangry','死在這裡的話，評價有什麼用！', { tierMax:2, tierWho:'RENNA' }),
          /* ══ 墓主降臨 ══ ⚠ 這幾拍**一定要無條件**：掛在分歧上的話有一半的玩家
             永遠打不到那一場（-1616 那個坑的同一面）。 */
          { speaker:'NARRATION', text:'', se:'se_monsterroardeep', shakeHold:1400, auto:1400 },
          /* ══⚠⚠ **順序：她先在台上 → 被推開 → 才落地**（ver -1684，Ray：「插圖後
             蕾娜的『啊』立繪**一開始就在畫面上**，然後撤走 **像被推開**，
             **然後才**放 se_fall」）══
             -1671 是「se_fall → 她才喊」，等於先聽到落地才看到人 —— 反了。
             ⚠ 「被推開」＝ `hide:['RENNA']` 的滑出（那本來就是往自己那一側退出去），
               配一記短震；落地音排在滑出跑完之後。 */
          ren('scream','啊！'),
          { speaker:'NARRATION', text:'', hide:['RENNA'], shakeHold:420, auto:520 },
          { speaker:'NARRATION', text:'', se:'se_fall', auto:700 },
          /* ⚠ ver -1715：不再是獨戰 —— 可帶安雅或索菈娜、預設索菈娜（卡上 `partners`／`partner`，見 config）。 */
          { battle:'tomb_low_solo' },
          sor('back','沒路了......但是確實是這個方向......'),
          nou('desperate','……'),
          any('point','祭壇，在那邊！'),
          sor('ready','好！照小狗的話走！'),
          ren('callangry','慢點、諾薇兒她......'),
          /* ⚠ 稿上寫「吼，**受擊音**，**斷骨音**」—— 受擊音 `se_punch`、
             **斷骨音 `se_rockimpact`**（ver -1672，Ray 指定；庫裡沒有真的斷骨音，
             他挑了這一支）。
             ⚠⚠ `se_rockimpact` 在 `DUST_SE` 裡 ⇒ **它自己會揚煙**（-1639「播就有」）。
               這一拍**刻意不寫 `dust`** ＝走預設的由下往上揚：那是被砸中時腳邊
               濺起來的碎屑，不是天花板落塵（上面那幾拍才是）。 */
          { speaker:'NARRATION', text:'', se:[
              { n:'se_monsterroardeep' }, { n:'se_punch', delay:600 },
              { n:'se_rockimpact', delay:900 },
            ], shakeHold:1400, auto:1800 },
          /* ⚠ ver -1684 Ray 改稿：「糟糕！」換成這兩句。
             ⚠ 第二句稿上沒給表情 ⇒ `null`（不動立繪，維持上一張）。 */
          /* ⚠⚠⚠ **插圖改名**（ver -1696）：稿上是 `28_tordefeat`，而磁碟上
             `28_rennanouvelle` 這個名字**已經不存在** —— 美術把那一張改號成
             `29_rennanouvelle`，`28_tordefeat` 是新交的另一張。
             ⇒ 這一行在改名之後一直是 **404、插圖整張不出現**（§5 的老坑：
               候選鏈全 404 只會安靜地不畫，畫面上沒有任何錯誤訊息）。
             ⚠ 兩句台詞也照改稿換掉（「糟糕！」那一句本來就在上一拍）。 */
          { speaker:'NARRATION', text:'', cg:'28_tordefeat', cgNoTime:true, cgPan:'up',
            shakeHold:1200, auto:2200 },
          sor(null,'喂！你沒事吧！'),
          Object.assign(sor('guardtalk','蕾娜！'), { cg:null }),
          /* ══⚠⚠ **這兩句共用一張「蕾娜扶著諾薇兒」的立繪**（ver -1696，Ray：
             「renna_si_holdnouvelle 左側」）══ 一張圖兩個人，所以**說話的人換了、
             台上那張圖不換**（同 `carrynouvelle` 一族的作法，§6.5 的 -649）。
             ⚠ `portrait.char` 指的是**那張圖是誰的**，`speaker` 才是**誰在講** ——
               諾薇兒那一句的名字欄照樣是她。
             ⚠ `side:'L'` ＝稿上的「左側」；那一幕 `sides:{RENNA:'L'}` 本來就把蕾娜
               放左，這裡明寫是為了諾薇兒那一句也落在同一邊（不寫就跑回她自己的本位）。 */
          { speaker:'NOUVELLE', text:'蕾娜小姐......妳自己快走......',
            portrait:{ char:'RENNA', expr:'holdnouvelle', show:true, side:'L' } },
          { speaker:'RENNA',    text:'那種事，怎麼可能做得到！',
            portrait:{ char:'RENNA', expr:'holdnouvelle', show:true, side:'L' } },
          { speaker:'NARRATION', text:'', se:'se_monsterroardeep', shakeHold:1400, auto:1400 },
          /* ══ 主角撐起來（ver -1696 新增）══ 上膛音 → 插圖 30（由下而上平移）＋
             瓦礫崩落 → 索菈娜喊他回來 → 收圖。
             ⚠ `30_torstandup` 交的是 **.jpeg**（不是規約的 webp）—— 候選鏈吃得到
               （§5 的 -910），但它是中間狀態，轉檔之後這一行不必動。 */
          { speaker:'NARRATION', text:'', se:'se_weapon_reload', auto:900 },
          { speaker:'NARRATION', text:'', cg:'30_torstandup', cgNoTime:true, cgPan:'up',
            se:'se_brickcrush', shakeHold:1200, auto:2200 },
          sor(null,'退回來！別再打了！'),
          { speaker:'NARRATION', text:'', cg:null, auto:200 },
          any('crying','不要！'),   // ver -1700 Ray：這一拍的立繪是 crying
          /* ══⚠⚠ **一開打就是惡夢化**（戰鬥卡 `tomb_low_ni` 的 `niStart`）══
             CI（`ci_anya_nightmareinstall`）與 vo 由**它**播，這一拍不要再播一次
             —— 兩邊都播就是同一個演出兩份（鐵律 7）。 */
          { battle:'tomb_low_ni' },
          /* ══⚠⚠⚠ **諾薇兒從這裡起出局**（ver -1679，Ray：「強制 NI 那一場以後
             諾薇兒到走出古墓為止都不能選做夥伴，選她時確定鈕會顯示熔斷」）══
             旗插在**戰鬥之後**（打輸要再打一次，那時她還沒倒下）。
             ⚠ 解除**不靠第二支旗**：`config.partnerBench` 那一條寫 `map:'tomb'`
               ⇒ 走出這張圖自動解除（鐵律 9：不要再發明一支沒有人拔的旗）。
             ⚠ 她仍然在池子裡、頁籤上看得到 —— 擋的是「配對」那一步。 */
          { speaker:'NARRATION', text:'', flags:['nou_melted'], auto:1 },
          /* 稿：「戰鬥結束。**結算**。」⇒ 明寫一拍（這一格雖然是 `rest`，但那一支
             只在**抵達**時收帳，打完架站在原地不會再收一次）。 */
          { speaker:'NARRATION', text:'', settle:true },
          ren('shockopen','牠好像......真的受到傷害了！'),
          any('desperate',''),
          /* ⚠ ver -1696 改稿：多了「是安雅小姐的力量？」與索菈娜那一句，
             蕾娜那段長台詞也換了說法（下面第二句）。 */
          ren('shockcalm','是……安雅小姐的力量？'),
          sor('guardtalk','……好像安份一點了？'),
          ren('shockcalm','不間斷的自我覆寫……就算是禍魘也不可能連續承載那樣的熵增......'),
          ren('shockcalm','如果跟聖徒化一樣……那就是有其它的參考系在觀測牠！'),
          /* ⚠ ver -1696：咆哮之後是**第四型態降臨**，蕾娜先唸出那句碑文才想通。 */
          { speaker:'NARRATION', text:'', se:'se_monsterroardeep', shakeHold:1200, auto:1400 },
          ren('shockcalm','『身雖已朽，墓即其身』……'),
          ren('shock','！！'),
          ren('shockopen','我們......想錯了！牠不是守墓者！'),
          ren('shout','牠就是古墓本身！'),
          sor('guardtalk','啥？那是什麼意思？'),
          ren('callangry','我們可能，一直在牠的體內！守墓者只是整座墓的算力投影出來的實體！'),
          ren('argue','而安雅小姐的力量干擾了牠……那就表示！'),
          sor('battlecry','講人話！'),
          ren('command','去祭壇！如果我猜得沒錯……'),
          ren('command','算力集線裝置一旦啟動，古墓就沒有足夠的算力投影自己了！'),
          { speaker:'NARRATION', text:'', se:'se_monsterroardeep', shakeHold:1400, auto:1400 },
          sor('ready','反正就是讓小公主點亮祭壇吧？走了！'),
        ] } ] },
      /* ⚠ ~~安全點之三~~（ver -1574 拔掉，見上面那一段）。 */
      gallery3:   { bg:'tomb_gallery3', name:'伊甸古墓　玄室前廊', noTime:true,
        exits:{ up:'landing3', down:'crypt', right:'vaultW' } , noWild:true },
      vaultW:     { bg:'tomb_vaultw', name:'伊甸古墓　側墓穴', noTime:true,
        exits:{ left:'gallery3', down:'bonepit' } , noWild:true },
      /* ← 死胡同 H（**ver -1574 起三格深**：骨坑後面接上底層祭壇） */
      /* ⚠⚠ **安全點**（ver -1700，Ray：「把祭壇前一個房間設成安全點讓她回填」）——
         祭壇終戰之前最後一格。走進來有帳就閉棺結算、收局（HP 回滿、Install 槽歸還），
         所以終戰一定是**新的一局**開打。沒打過架就不作動（`restActDue` 的規矩）。 */
      bonepit:    { bg:'tomb_bonepit', name:'伊甸古墓　骨坑', noTime:true,
        exits:{ up:'vaultW', down:'lowaltar' } , rest:true, noWild:true },
      /* ══⚠⚠⚠ **安全點之三：底層祭壇**（ver -1574，Ray：「底層祭壇在骨坑後面，
         還沒畫，明天補，**先重覆一次骨坑代替**」）══
         ⚠⚠⚠ **`bg` 現在借用骨坑那一張** —— 圖來了就把 `tomb_bonepit` 換成新的基底名，
           **只改這一行**（`rest`／`noWild`／`exits` 都不必動）。
           ⚠ 借圖期間玩家會看到「走進去還是骨坑」—— 那是已知的，不是 bug。
         ⚠⚠ 它是**整張圖最深處的安全點**（墓門走過來 20 步），而且藏在死胡同底 ——
           那正是 Ray 的「安全點就是迷宮出口，找不到就一直被追」。
         ⚠⚠⚠ **節點數變了（34→35）⇒ 手繪小地圖要重畫**（§6.5.4.4 的 -901）：
           `resources/map/map_tomb.webp` 上的光點是照拓樸畫的，多一格就對不上。
           `tools/map_layout.py` 的 `POS` 已經加了這一格（那是版面的唯一真相）。 */
      /* ══⚠⚠⚠ **底層祭壇：啟動前後兩張**（ver -1643，Ray 指定）══
         寫法照墓門那一格（`bgWhen` ＋ `not:`，-1142）：
         · 旗還沒插 ⇒ 用「未啟動」那一張；插了就退回節點的 `bg`（＝啟動後）。
         · **為什麼是 `not` 不是 `need`**：節點的 `bg` 同時是退路 ——
           把「未啟動」寫成基底的話，那張圖還沒交件時這一格會變成空畫面。
         ⚠⚠ **鐵律 9：`tomb_altar_on` 誰插的還沒定** —— 名字先留好（同 `tomb_opened`
           那一族）。那一段劇本還沒寫；**寫的人不要再發明第二支旗**。
         ⚠⚠ **往左的廢坑道要啟動才開**（Ray 指定）：走既有的 `exitIf`（-923 石橋那一支）
           —— 連箭頭都不出現，玩家讀得出「那邊還過不去」。 */
      lowaltar:   { bg:'tomb_lowaltar',
                    name:'伊甸古墓　底層祭壇', noTime:true,
        bgWhen:[ { not:'tomb_altar_on', bg:'tomb_lowaltar_off' } ],
        exits:{ up:'bonepit', left:'adit' },
        exitIf:{ left:'tomb_altar_on' },
        /* ⚠⚠⚠ **`rest` 拔掉了**（ver -1671，Ray：「結算點只有二層梯廳跟底層梯廳」）——
           -1574 把這一格也當成安全點，但**終戰就打在這裡**：走進來先結算一次，
           等於把「這一局」在決戰之前就收掉了。`noWild` 照留（這裡不刷雜兵）。 */
        noWild:true,
        /* ══════════════════════════════════════════════════════════════════
           **祭壇終戰與收場（ver -1671，Ray 交稿）**
           ⚠ 這一段接在底層梯廳那一段的尾巴（索「走了！」）—— 中間玩家要**自己走過來**
             （底層梯廳 → 玄室前廊 → 骨坑 → 底層祭壇），所以它是另一格的 `acts`。
           ⚠⚠ 開場就是那一場架（稿上「祭壇終戰」之前沒有台詞）。
           ══════════════════════════════════════════════════════════════════ */
        acts:[ { flag:'tomb_altar_done', need:'tomb_low_arrive', storyBattle:true, sides:{ RENNA:'L' }, lines:[
          /* 最終型態：怪名顯示成「伊甸古墓」、夥伴限安雅（都在戰鬥卡上，見 config）。 */
          { battle:'tomb_low_final' },
          /* 打完了、牠倒在祭壇前 ⇒ 中景掛倒地差分（ver -1704，Ray：「蕾娜趁現在！那一拍背景加入墓主 down」）。 */
          /* 12-08 Ray：「趁現在！」移到結算頁（蕾娜的評價台詞改成「倒下了！趁現在！」，見 evaluation.js 的 BY_BATTLE）；
             「回劇情播放器以後直接播安雅感應」⇒ 安雅「好！」那一拍拿掉，倒地差分掛到感應那一拍。 */
          /* ══ 感應動畫 ══ 走既有的 `fx:'sense'`（安雅啟動木雅克祭壇那一拍同一支，鐵律 8）。
             ⚠ `auto:4400` 是**讀**心跳音的拍子表算出來的（`story.js` 的 `SENSE_BEATS`）——
               不要在這裡另外湊一組整數；第四拍白光蓋滿畫面正好落在 4.4 秒。
             ⚠ 清場**不寫在這裡**：`senseFx()` 自己會把台上清空（`senseClearCast`）。 */
          { speaker:'ANYA', text:'', portrait:{ char:'ANYA', show:false }, cgBackDown:'gk_seal',
            fx:'sense', auto:4400 },
          /* ══ 遺蹟啟動 ══ 在**全白之下**換圖（同木雅克那一段：換圖要落在白的中間，
             不然玩家會看到背景先跳一格再變白）。
             ⚠⚠⚠ **`tomb_altar_on` 這支旗終於有人插了** —— HANDOFF 從 -1643 就記著
               「名字先留好，寫那一段的人**不要再發明第二支旗**」。插了它三件事一起發生：
                 · 背景由 `tomb_lowaltar_off` 換成 `tomb_lowaltar`（節點的 `bgWhen`）
                 · 廢坑道（`adit`）的出口開啟（節點的 `exitIf`）
                 · ⇒ 正好接上索菈娜那句「原來風是從這座牆後面出來的」
             ⚠ act 的 `flag` 與這支旗是**兩支**（鐵律 9）：一支說「那一段演完了」、
               一支說「祭壇開著」。 */
          /* ⚠ `bgm` ＝**這一刻**換回預設（Ray：「安雅的啟動動畫跑完 bgm 回復預設」）。
             之後每走一格還是它，靠城上的 `bgmWhen`（`need:'tomb_altar_on'`）——
             那一條只在 `enter()` 重算，而這一整段是在同一格裡演的，所以兩邊都要寫。
             ⚠ 曲名只寫**鑰匙**不抄路徑；`blackcrystal` ＝城上的 `bgm`（古墓的預設）。 */
          { speaker:'NARRATION', text:'', flags:['tomb_altar_on'],
            bg:'tomb_lowaltar', bgm:'blackcrystal', auto:1500 },
          { speaker:'NARRATION', text:'', se:'se_monsterroardeep', shakeHold:1400, auto:1400 },
          /* 祭壇一亮，投影維持不住 ⇒ 倒地的牠跑淨化收掉（ver -1704，Ray：「諾薇兒淨化反應……
             那一拍跑淨化特效把墓主收掉」）—— 與首戰第二輪那一拍同一支 `cgBackPurge`。 */
          Object.assign(nou('faint','淨化反應……'), { cgBackPurge:true }),
          sor('battlecrylookup','成功了！'),
          /* ⚠⚠ 稿：「`Se_Rockimpact`，**下方**煙塵，細微風聲，用 sturm **小聲**播」
             · 下方煙塵 ＝ **不寫 `dust`**（原本那一版就是由下往上揚，鐵律 13：預設是安全的那一側）
             · 「小聲」＝ `vol:0.4`（Ray 定：原響度 40%）——
               ⚠ 它**乘在拉平後的 `fileGain` 上**，不是取代它（§6.6 的逐支拉平）。 */
          { speaker:'NARRATION', text:'', se:[
              { n:'se_rockimpact' }, { n:'sturm', vol:0.4, delay:300 },
            ], shakeHold:900, auto:1800 },
          sor('stare','原來風是從這座牆後面出來的。'),
          sor('stare','看來可以出去了。'),
          ren('meltdown','……'),
          { speaker:'NARRATION', text:'', se:'se_fall', auto:800 },
          sor('back','喂、蕾娜！'),
          any('scare',''),
          nou('decode','蕾娜小姐！'),
          nou('faint','受傷了嗎？我來……'),
          { speaker:'NARRATION', text:'', se:'se_fall', auto:800 },
          sor('tire','妳就別亂動了吧。'),
          any('nervous','蕾……娜？'),
          ren('meltdown','……'),
          ren('meltdown','我沒事……'),
          ren('cry','我沒事啦……'),
          ren('meltdowncry','所以我最討厭這種地方了嘛！'),
          any('scare',''),
          sor('tire','啊——脫力以後就大哭嗎？'),
          ren('meltdowncry','因為……因為……我怕嘛！'),
          ren('snivel','而且大家都討厭我……'),
          sor('talk','為什麼？'),
          ren('snivel','因為我的報告……'),
          sor('tire',''),
          sor('think','我是不知道妳們的規矩啦，反正我看到的是——'),
          sor('side','妳這個怕得要死的傢伙，扶著諾薇兒到最後都沒鬆手。'),
          sor('readysmile','誰還管什麼『報告』啊。'),
          ren('snivel','……'),
          nou('sadsmile','對啊，要是沒有蕾娜小姐，我剛剛早就……'),
          ren('worry','……'),
          { speaker:'PLAYER', blank:true },
          ren('blush','不客氣啦……'),
          ren('lookdown','！！'),
          ren('blush','那個……'),
          ren('scarecute','我又站不起來了……'),
          /* ══⚠⚠⚠ **索菈娜背起諾薇兒 —— 兩個人在同一張立繪上**（ver -1671）══
             稿上下一句是「諾：『索菈娜！』**（與上一句話同側）**」——
             那一句的立繪指定的是 `sorana_si_carrynouvellescream`，也就是**同一張圖換臉**。
             ⚠⚠ 作法是 `portrait.char` 覆寫立繪槽（`story.js`：
               `const who = (line.portrait && line.portrait.char) || line.speaker`）：
               **說話的人是諾薇兒**（名字欄印她），**立繪走索菈娜那個槽** ⇒
               「同側」是**結果**，不必去動 `sides`。
             ⚠ 不要改成「讓諾薇兒也站右邊」：那會把她自己那張立繪叫出來，
               變成畫面上有兩個諾薇兒。 */
          sor('carrynouvellesmirk','別看我，諾薇兒背著比看起來重。'),
          { speaker:'NOUVELLE', text:'索菈娜！',
            portrait:{ char:'SORANA', expr:'carrynouvellescream', show:true } },
          /* ⚠ 先聽到一把抓住的聲音，插圖才上（ver -1705，Ray：「在諾薇兒大喊索菈娜的下一拍
             先播 se_snatch 再放插畫」）—— 獨立一拍，`auto` 讓音效起了頭再進插圖，
             兩條好感分歧共用（那一抓是分歧之前就發生的）。 */
          { speaker:'NARRATION', text:'', se:'se_snatch', auto:700 },
          /* ══ 好感分歧（**蕾娜**）══ 兩張插圖、兩個收場。 */
          /* ── T2 以下：插圖 29-1 ── */
          { speaker:'NARRATION', text:'', cg:'31-1_rennaholdhand', cgNoTime:true,
            cgPan:'up', auto:1600, tierMax:2, tierWho:'RENNA' },
          ren(null,'……',                 { tierMax:2, tierWho:'RENNA' }),
          ren(null,'評價，我不會修正的喔。', { tierMax:2, tierWho:'RENNA' }),
          ren(null,'絕對不會。',           { tierMax:2, tierWho:'RENNA' }),
          { speaker:'NARRATION', text:'', cg:null, auto:200, tierMax:2, tierWho:'RENNA' },
          /* ══ ── T3 以上：插圖 29-2（由下往上平移）── ══
             ⚠⚠ ver -1692（Ray 改稿）：**插圖只留到「等……等一下！」那一句**，
               之後整段改回立繪演 —— 公主抱那一串打鬧要看得到三個人的表情，
               壓在一張插圖底下就只剩字。 */
          { speaker:'NARRATION', text:'', cg:'31-2_rennaprincesshold', cgNoTime:true,
            cgPan:'up', auto:1600, tierMin:3, tierWho:'RENNA' },
          ren(null,'等……等一下！', { tierMin:3, tierWho:'RENNA' }),
          { speaker:'NARRATION', text:'', cg:null, auto:200, tierMin:3, tierWho:'RENNA' },
          any('panic','公主抱……！', { tierMin:3, tierWho:'RENNA' }),
          sor('carrynouvelleshock','哇喔。', { tierMin:3, tierWho:'RENNA' }),
          /* ⚠⚠⚠ **這一拍同時吃兩個人的段位**，而 `tierMin`/`tierWho` 一拍只能問一個人
             ⇒ 拆成**兩個機制**：
               · 這一拍在不在（蕾娜 T3 以上）→ `tierMin:3, tierWho:'RENNA'`
               · 這一拍印什麼字（諾薇兒 T2 以下講「好好喔。」、T3 以上不講話）
                 → `textByTier`（它看的正是**說話者自己**的段位，而說話者就是諾薇兒）
             ⚠ `textByTier` 的鑰匙是**門檻**不是等於：`1` 涵蓋 T1~T2、`3` 涵蓋 T3 以上。
             ⚠ 立繪兩條分支都是 `carrynouvellesmirk`（稿上 T3 那一條只寫了圖、沒有台詞）
               ⇒ 空字串那一拍是**有立繪的無台詞拍**，照 §6.5 的 -628 要點一下才推進。 */
          { speaker:'NOUVELLE', textByTier:{ 1:'好好喔。', 3:'' },
            portrait:{ char:'SORANA', expr:'carrynouvellesmirk', show:true },
            tierMin:3, tierWho:'RENNA' },
          /* ⚠⚠ 蕾娜這五句走**公主抱的立繪**（ver -1692，Ray 交件三張）——
             `hug`（睜眼講話）與 `hugclose`（閉眼）交錯，正是稿上標的那一組。
             ⚠ 取景值見 `speakers.js`：她是**被橫抱**的那一個，`fx` 錨的是她的臉。 */
          ren('hug',     '放、放我下來啦！太難為情了。',     { tierMin:3, tierWho:'RENNA' }),
          ren('hugclose','……',                             { tierMin:3, tierWho:'RENNA' }),
          /* ⚠ ver -1696：這兩句換成 `hugangry`（Ray 交件的新表情），
             收場也從「不要笑！」改成下面那三拍。 */
          ren('hugangry','就算這樣，評價，我也不會修正的喔。', { tierMin:3, tierWho:'RENNA' }),
          ren('hugangry','絕對不會。',                       { tierMin:3, tierWho:'RENNA' }),
          { speaker:'PLAYER', blank:true,                    tierMin:3, tierWho:'RENNA' },
          ren('hugclose','！！',                             { tierMin:3, tierWho:'RENNA' }),
          /* ⚠ 稿上寫的是 `renna_si_shy`，Ray 交件的檔名是 **`renna_si_hugshy`**
             （公主抱那一組的害羞臉）—— 是同一張，接的是檔名那個。 */
          /* ⚠⚠ **`tomb_h_route` ＝走了 H 路線**（ver -1707，稿：「T3 以上[H路線]差分結束 插旗[H路線]」）——
             插在 T3 分支的最後一拍（這一拍本來就只有 T3 以上演得到）。誰插＝這一拍、誰拔＝沒有人。
             走出墓門那一段的 H 派生與「H／非 H 換立繪」全部讀它（`onlyIf`／`skipIf`）。 */
          ren('hugshy',  '……嗯。謝謝你。',                  { tierMin:3, tierWho:'RENNA', flags:['tomb_h_route'] }),
          /* ══⚠⚠⚠ **這四拍是 T2 以下那一條的收場，T3 沒有**（ver -1684，Ray 更正：
             「『不要笑』劇情就待續了，不用接『謝謝你相信我』，**那是不同路線（T2 以下）**」）══
             ⚠⚠ -1672 我把它們讀成「兩條分支共同的結尾」，理由是「T3 停在『不要笑！』
               那一段沒有出口」—— **那個理由是錯的**：T3 那一條就是停在那裡，
               後面接的是下一段劇情（待續），不是這一段的出口。
             ⚠ 兩條路線的收場本來就不一樣：T2 是「道謝、走吧」，T3 是公主抱那一串
               打鬧收尾。把 T2 的結尾接到 T3 後面，等於讓同一個人講兩種收場。 */
          { speaker:'PLAYER', blank:true,              tierMax:2, tierWho:'RENNA' },
          ren('smile','謝謝你相信我囉。',             { tierMax:2, tierWho:'RENNA' }),
          any('point','外面，有光。',                 { tierMax:2, tierWho:'RENNA' }),
          sor('carrynouvellesmirk','往那邊走看看吧。',     { tierMax:2, tierWho:'RENNA' }),
        ] } ] },
      /* ══ ver -1643：**廢坑道**（祭壇啟動後開啟）—— 從最深處一路接回墓門。
         ⚠ 兩端都要寫：墓門那一格也有 `right:'adit'` ＋ 同一支 `exitIf`。 */
      adit:       { bg:'tomb_adit',
                    name:'伊甸古墓　廢坑道', noTime:true,
        exits:{ right:'lowaltar', left:'gate' } , noWild:true },
      /* ★ **終點**（最深處） */
      crypt:      { bg:'tomb_crypt', name:'伊甸古墓　石棺主室', noTime:true,
        exits:{ up:'gallery3' } , noWild:true },
    },
  },

  /* ══════════════════════════════════════════════════════════════════════
     貝利薩爾遺址（ver -1156；Ray：「在 1972,656 放一個崩壞的哥德式的古堡…
     地點為…遺址」→「**沒有地宮，就是整個哥德古堡**」→「地宮入口就是入口而已」）
     ⚠ **名字 ver -1157 改過一次**：原本叫「貝魯特遺址」，Ray：「古城名改 Belisar
       貝利薩爾，**貝魯特跟黎巴嫩撞名了**」。改的不只這裡 —— 帝都行政廳那一段
       司祭數四大遺蹟的台詞（「東海的貝魯特舊址」）也一起改了，那是**同一個地名**
       在劇本裡的另一處（鐵律 7：一個名字不要兩份，走鐘了玩家會以為是兩個地方）。
     ──────────────────────────────────────────────────────────────────────
     權威規格：`resources/map/_undercity_spec.md`（美術交件，含逐格特徵與畫風規格）；
     佈局圖：`resources/map/_layout_undercity.png`。
     ⚠⚠ 拓樸**照抄** `tools/map_undercity_draft.py` 的 `NODES`／`EDGES`（Ray ver -1049
       認可過的那一份），**方向由格子的相對位置算出來** —— 這樣小地圖與畫面上的箭頭
       必然一致（憲法 ver -907／-909），而且同一條邊兩端必為相反方向（ver -902）。
       ⚠ 那支產生器現在可以回收了：同一個拓樸不留兩份（鐵律 7）。

     **37 格・41 邊・環 4**。四向口 4（謁見前廳・甲冑廊・地下墓道・階梯大廳）、
     三向口 12、通道 8、端末 13（其中**戶外 4**：下沉中庭・崩頂坡・排水崖口・枯井底）。
     ⚠⚠ 王室層**掛在西側的甲冑廊，不掛中央大廳** —— 一路按↑會停在中央大廳，
       玩家得自己找到往西那一轉才上得去（憲法 ver -902 的自檢：主幹不該直達 BOSS）。

     ⚠⚠⚠ **佈局圖上那個「入口」格是真的一格**（ver -1157，Ray：「地宮入口就是入口
       而已」＋交件 `Belisar_Exterior`）：它在圖上被標成「跨圖出口」，但這裡沒有第二
       張圖 —— 它就是**站在堡外抬頭看這座城**的那一格。降落＝`entrance`、起飛也在
       `entrance`，同伊甸古墓的墓門：一格兼入口與起飛點。
       ⚠ -1156 曾經把它併進 `foyer`（那時還沒有外觀圖），外觀圖一交就拆回來了。
       ⚠ 它是遭遇戰的復活點 ⇒ **不可以有戰鬥**（§6.5.2），所以 `noWild`。

     ⚠⚠ **檔名 ver -1158 由 `Undercity_*` 改成 `Belisar_*`**（47 檔，含 `_originals`
       那一份）。**必須與這一段的 `bg:` 同一個 commit 改** —— 只改一邊的下場是
       背景全部載不到，而且**畫面上沒有任何錯誤訊息**（§5 那個坑）。
       ⚠ 還沒上線，所以沒有快取問題（不必動 `ASSET_VER`）。
       ⚠ 美術 ver -1147/-1148 交外觀圖時已經用了 `Belisar_` —— 兩套名字並存才是
         真正的風險，所以一次改完。
     ⚠ **時段差分只有三格交了**（下沉中庭・崩頂坡・排水崖口）：那三格不寫 `noTime`。
       前廳／階梯大廳／中央大廳／枯井底 **也該有**（規格 §五：畫面上看得到日光），
       但差分還沒做 —— 先寫 `noTime` 擋掉每格四個 404，交件後把它們的 `noTime` 拿掉。
     ⚠ **還沒有怪**（`wildSpawn` 整組沒寫）：美術 0 張、數值卡也還沒有。
       建議的結算點是**王座廳**的 BOSS（規格 §四）。
     ⚠ **小地圖還沒畫**（`map:` 空著）：節點數一變那張就得重畫，所以規格要求等拓樸
       真的落進這裡再請美術畫 —— 現在落好了，可以發需求了。
     ⚠ 迷霧是預設（不寫 `mist:0`）：這是迷宮，走過才亮正是它的玩法。
     ══════════════════════════════════════════════════════════════════════ */
  /* ══════════════════════════════════════════════════════════════════════
     薇拉馮德港（`verafond`，ver -1764，美術交件 `resources/background/_verafond_spec.md` §六，Ray：「薇拉馮德拓樸跟圖給 code」）
     ──────────────────────────────────────────────────────────────────────
     22 格照 `tools/map_verafond_draft.py` 的 NODES／EDGES（美術機器產生、bg 鑰匙逐一對過）原樣搬；那支草稿已回收，
     版面在 `tools/map_layout.py` 的 `POS.verafond`。背景全是新檔，不用跳 `ASSET_VER`。
     · 出航掛碼頭**右邊**（`sail:{dir:'right'}`）：碼頭的 `down` 是燈塔，圖的右側正好是泊船與海水（工單第 1 點）。
     · **不加 `dining`**（聖索菲亞 -1763 同一個坑）：`tavern` 是街道，咖啡廳／甜品店／餐廳是走得進去的三格。
     · 營業時間照帝都各店（Ray：「營業時間一樣」）：武器店／公會／雜貨舖／市政廳／咖啡廳／甜品店／餐廳 `[8,17]`、大教堂 `[8,19]`。
     ⚠ 跟工單不一樣的兩處（程式端的判斷）：
       · **旅店不寫 `inn:true`**：還沒有敲門的對白表 —— 只寫 `inn:true` 而沒有人應門，玩家會敲到一排空門（東泊／聖索菲亞的先例）。
       · **店沒有買賣介面**：`config.shop.shops` 裡沒有薇拉馮德的店 ⇒ 武器店／雜貨舖現在只是場景。
     ⚠ 還沒有的：`bgm`（等 Ray）、小地圖（美術另開一單）、酒吧 `vela_bar` 的掛點（工單第 3 點，等 Ray）。 */
  /* ══ 溫斯摩爾港（Winsmoor，暫名）—— 守城戰（戰時）地圖（ver -2321 換成 v9b，Ray：「五點回到市政廳時就已經要換成戰時地圖了」）══
     拓樸＝`resources/map/_winsmoor_spec.md` 的「A-定案 v9」（佈局圖 `_layout_winsmoor_siege_v9b.png`），82 格、背景 57 張裁成 82 格
     （`resources/background/winsmoor_siege/ws_<x>_<y>_dusk.webp`，黃昏單張 ⇒ `noTime`）。節點與出口**照 spec 那張出口表逐列抄**
     （x,y＝格座標；城鎮版有對應地點的格沿用城鎮版鍵名：cityhall／midtown／church／square／oldtown／uptown／inn／tavern／grocery／gunstore／dock／guild，其餘 `w<x>_<y>`）。
     · 進來的路：城鎮版 17:00 那道閘門 `goto:'@winsmoor_siege:cityhall'`（跨圖＝一道讀取頁，鐵律 13 第 6 條），市政廳演攻城那一段。
     · 入口＝市政廳（防衛目標，不放戰鬥）。標「敵人入口」的 10 格是 spec 的入口（守城戰玩法用）。
     · 守城戰規則（敵人怎麼走、截到打什麼、S／A／B 的回合效果）見 `defend`（ver -2328，引擎在 `modules/town.js` 的 `defend*`）。
     ⚠ ver -2166 那一版（7×7 40 格、日景遠景，Ray 10-16 判定不能當戰鬥背景）整張換掉；那 40 張圖還在 `resources/background/winsmoor/`，沒有人引用。 */
  winsmoor_siege: {
    name: '溫斯摩爾港',
    entry: 'cityhall',
    mist: 0,
    bgm: 'crisis',   // 戰時地圖的曲子＝北泊城鎮戰那一首（ver -2342，Ray：「戰時音樂用北泊戰那一首」）
    amb: 'se_battlefield', ambVol: 0.35, ambUntil: 'ws_defend_clear',   // 背景音＝低響度戰場音（ver -2343，Ray）；米夏登場起不播（-2361）
    /* 守城戰（ver -2328；規則＝`resources/map/_winsmoor_spec.md`「A-定案 v9」，引擎在 modules/town.js 的 `defend*`）。
       Ray：「前五場是灰衣 第六場是白衣衛隊」「B 不停（停 0 回合）」「輸了回到第一次親衛隊戰前的對話」。
       ⚠ `lostLines`（敵軍踏進市政廳那一句）稿上沒有，是我暫填的。 */
    defend: { from:'ws_defend', clear:'ws_defend_clear', goal:'cityhall', field:2,
              /* 入口（ver -2331，Ray：「敵軍會固定從東環一段 東環二段 三段 南環二段 南環三段進入」）：補兵從這五格隨機挑。 */
              entries:['w10_1','w10_3','w10_5','w3_10','w5_10'],
              battles:['ws_purple_1','ws_purple_2','ws_purple_3','ws_purple_4','ws_purple_5','ws_guards'],
              session:['ws_purple_1','ws_purple_2','ws_purple_3','ws_purple_4','ws_purple_5'],   // 灰衣五場一局（ver -2343）；白衣單獨一局
              freeze:{ S:2, A:1 },
              lostLines:[ { speaker:'MESSENGER', text:'市、市政廳……被突破了！', shake:true } ] },
    /* 小地圖（ver -2326，Ray：「開無遇敵的戰時圖給我走走看，小地圖附上」）：**臨時版** —— 美術的手繪版還沒交，
       由 `tools/siege_minimap.py` 從這一份資料畫連線、座標＝格子 (x,y)。手繪版交了就換 img 與 spots。 */
    map: { img:'resources/map/map_winsmoor_siege.webp',
      spots:{'cityhall':[0.2273,0.2273],'w2_1':[0.2273,0.1364],'w1_2':[0.1364,0.2273],'w3_2':[0.3182,0.2273],'w2_3':[0.2273,0.3182],'w2_0':[0.2273,0.0455],'w0_2':[0.0455,0.2273],'midtown':[0.4091,0.2273],'oldtown':[0.2273,0.4091],'w1_0':[0.1364,0.0455],'w3_0':[0.3182,0.0455],'w0_1':[0.0455,0.1364],'dock':[0.0455,0.3182],'w4_3':[0.4091,0.3182],'w3_4':[0.3182,0.4091],'w0_0':[0.0455,0.0455],'w4_0':[0.4091,0.0455],'gunstore':[0.0455,0.4091],'square':[0.4091,0.4091],'w5_0':[0.5,0.0455],'w4_1':[0.4091,0.1364],'w1_4':[0.1364,0.4091],'w5_4':[0.5,0.4091],'w0_5':[0.0455,0.5],'w4_5':[0.4091,0.5],'w6_0':[0.5909,0.0455],'uptown':[0.5909,0.4091],'w0_6':[0.0455,0.5909],'w4_6':[0.4091,0.5909],'w7_0':[0.6818,0.0455],'w6_1':[0.5909,0.1364],'inn':[0.5909,0.3182],'w7_4':[0.6818,0.4091],'w6_5':[0.5909,0.5],'w1_6':[0.1364,0.5909],'w3_6':[0.3182,0.5909],'w5_6':[0.5,0.5909],'w0_7':[0.0455,0.6818],'w4_7':[0.4091,0.6818],'w8_0':[0.7727,0.0455],'church':[0.5909,0.2273],'tavern':[0.7727,0.4091],'guild':[0.2273,0.5909],'grocery':[0.5909,0.5909],'w0_8':[0.0455,0.7727],'w4_8':[0.4091,0.7727],'w9_0':[0.8636,0.0455],'w8_1':[0.7727,0.1364],'w5_2':[0.5,0.2273],'w7_2':[0.6818,0.2273],'w8_3':[0.7727,0.3182],'w9_4':[0.8636,0.4091],'w2_5':[0.2273,0.5],'w8_5':[0.7727,0.5],'w7_6':[0.6818,0.5909],'w2_7':[0.2273,0.6818],'w6_7':[0.5909,0.6818],'w1_8':[0.1364,0.7727],'w3_8':[0.3182,0.7727],'w5_8':[0.5,0.7727],'w0_9':[0.0455,0.8636],'w4_9':[0.4091,0.8636],'w10_0':[0.9545,0.0455],'w8_2':[0.7727,0.2273],'w10_4':[0.9545,0.4091],'w8_6':[0.7727,0.5909],'w2_8':[0.2273,0.7727],'w6_8':[0.5909,0.7727],'w0_10':[0.0455,0.9545],'w4_10':[0.4091,0.9545],'w10_1':[0.9545,0.1364],'w9_2':[0.8636,0.2273],'w10_3':[0.9545,0.3182],'w10_5':[0.9545,0.5],'w9_6':[0.8636,0.5909],'w8_7':[0.7727,0.6818],'w7_8':[0.6818,0.7727],'w2_9':[0.2273,0.8636],'w6_9':[0.5909,0.8636],'w1_10':[0.1364,0.9545],'w3_10':[0.3182,0.9545],'w5_10':[0.5,0.9545]} },
    nodes: {
      /* 17:00 閘門強制移來這裡（跨圖）。演完攻城那一段，接著是守城戰（`defend`，ver -2328）。 */
      cityhall:   { bg:'ws_2_2_dusk', noTime:true, name:'溫斯摩爾港　市政廳', exits:{ left:'w1_2', up:'w2_1', down:'w2_3', right:'w3_2' },
        /* ver -2343（Ray：「戰鬥敗北會回到戰鬥前那一幕的對話」）：每一場戰鬥自己一段 —— 有戰鬥的段落演完會自動存檔，
           所以打輸讀回來就是「這一場之前那一段對話」的開頭。守城戰（地圖上那六場）不存檔 ⇒ 打輸回到戰略圖那一段。 */
        acts:[ { flag:'ws_guard1_done', need:'ws_siege_call', storyBattle:true, sides:WS_SIDES, lines:WS_SIEGE },
               { flag:'ws_siege_talk', need:'ws_guard1_done', sides:WS_SIDES, lines:WS_BRIEF },
               /* 守城戰清完（`ws_defend_clear`，守城戰插）→ 米夏。 */
               { flag:'ws_misha1_done', need:'ws_defend_clear', storyBattle:true, sides:WS_SIDES, lines:WS_MISHA },
               { flag:'ws_misha_done', need:'ws_misha1_done', storyBattle:true, sides:WS_SIDES, lines:WS_MISHA2 } ] },   // 米夏戰打輸也回第一段開頭那一筆（lint 那條提醒是刻意的）
      w2_1:       { bg:'ws_2_1_dusk', noTime:true, name:'溫斯摩爾港　市政廳街1段', exits:{ up:'w2_0', down:'cityhall' } },
      w1_2:       { bg:'ws_1_2_dusk', noTime:true, name:'溫斯摩爾港　議會街1段', exits:{ left:'w0_2', right:'cityhall' } },
      w3_2:       { bg:'ws_3_2_dusk', noTime:true, name:'溫斯摩爾港　議會街2段', exits:{ left:'cityhall', right:'midtown' } },
      /* ver -2325（Ray：「市政廳接雲海碼頭的邏輯很奇怪」）：碼頭由 (2,3) 移到西緣 (0,3)，(2,3) 改成市政廳街2段 —— 只換名字與背景，連線一條都沒動（模擬數字照舊有效）。
         ⚠ (2,3) 的街景還沒交，暫借同一條街的 1 段（ws_2_1）；碼頭那張原本的 ws_2_3 已改名成 ws_0_3。 */
      w2_3:       { bg:'ws_2_1_dusk', noTime:true, name:'溫斯摩爾港　市政廳街2段', exits:{ up:'cityhall', down:'oldtown' } },
      w2_0:       { bg:'ws_2_0_dusk', noTime:true, name:'溫斯摩爾港　市政×河岸', exits:{ left:'w1_0', down:'w2_1', right:'w3_0' } },
      w0_2:       { bg:'ws_0_2_dusk', noTime:true, name:'溫斯摩爾港　崖邊×議會', exits:{ up:'w0_1', down:'dock', right:'w1_2' } },
      midtown:    { bg:'ws_4_2_dusk', noTime:true, name:'溫斯摩爾港　港務大道', exits:{ left:'w3_2', down:'w4_3' } },
      oldtown:    { bg:'ws_2_4_dusk', noTime:true, name:'溫斯摩爾港　舊港町', exits:{ up:'w2_3', right:'w3_4' } },
      w1_0:       { bg:'ws_1_0_dusk', noTime:true, name:'溫斯摩爾港　河岸路1段', exits:{ left:'w0_0', right:'w2_0' } },
      w3_0:       { bg:'ws_3_0_dusk', noTime:true, name:'溫斯摩爾港　河岸路2段', exits:{ left:'w2_0', right:'w4_0' } },
      w0_1:       { bg:'ws_0_1_dusk', noTime:true, name:'溫斯摩爾港　崖邊路1段', exits:{ up:'w0_0', down:'w0_2' } },
      dock:       { bg:'ws_0_3_dusk', noTime:true, name:'溫斯摩爾港　雲海碼頭', exits:{ up:'w0_2', down:'gunstore' } },
      w4_3:       { bg:'ws_4_3_dusk', noTime:true, name:'溫斯摩爾港　中央路2段', exits:{ up:'midtown', down:'square' } },
      w3_4:       { bg:'ws_3_4_dusk', noTime:true, name:'溫斯摩爾港　廣場街2段', exits:{ left:'oldtown', right:'square' } },
      w0_0:       { bg:'ws_0_0_dusk', noTime:true, name:'溫斯摩爾港　崖邊×河岸', exits:{ down:'w0_1', right:'w1_0' } },
      w4_0:       { bg:'ws_4_0_dusk', noTime:true, name:'溫斯摩爾港　中央×河岸', exits:{ left:'w3_0', down:'w4_1', right:'w5_0' } },
      gunstore:   { bg:'ws_0_4_dusk', noTime:true, name:'溫斯摩爾港　槍匠店前', exits:{ up:'dock', down:'w0_5', right:'w1_4' } },
      square:     { bg:'ws_4_4_dusk', noTime:true, name:'溫斯摩爾港　中央廣場', exits:{ left:'w3_4', up:'w4_3', down:'w4_5', right:'w5_4' } },
      w5_0:       { bg:'ws_5_0_dusk', noTime:true, name:'溫斯摩爾港　河岸路3段', exits:{ left:'w4_0', right:'w6_0' } },
      w4_1:       { bg:'ws_4_1_dusk', noTime:true, name:'溫斯摩爾港　中央路1段', exits:{ up:'w4_0' } },
      w1_4:       { bg:'ws_1_4_dusk', noTime:true, name:'溫斯摩爾港　廣場街1段', exits:{ left:'gunstore' } },
      w5_4:       { bg:'ws_5_4_dusk', noTime:true, name:'溫斯摩爾港　廣場街3段', exits:{ left:'square', right:'uptown' } },
      w0_5:       { bg:'ws_0_5_dusk', noTime:true, name:'溫斯摩爾港　崖邊路3段', exits:{ up:'gunstore', down:'w0_6' } },
      w4_5:       { bg:'ws_4_5_dusk', noTime:true, name:'溫斯摩爾港　中央路3段', exits:{ up:'square', down:'w4_6' } },
      w6_0:       { bg:'ws_6_0_dusk', noTime:true, name:'溫斯摩爾港　聖堂×河岸', exits:{ left:'w5_0', down:'w6_1', right:'w7_0' } },
      uptown:     { bg:'ws_6_4_dusk', noTime:true, name:'溫斯摩爾港　上街區', exits:{ left:'w5_4', up:'inn', down:'w6_5', right:'w7_4' } },
      w0_6:       { bg:'ws_0_6_dusk', noTime:true, name:'溫斯摩爾港　崖邊×舊港', exits:{ up:'w0_5', down:'w0_7', right:'w1_6' } },
      w4_6:       { bg:'ws_4_6_dusk', noTime:true, name:'溫斯摩爾港　中央×舊港', exits:{ left:'w3_6', up:'w4_5', down:'w4_7', right:'w5_6' } },
      w7_0:       { bg:'ws_7_0_dusk', noTime:true, name:'溫斯摩爾港　河岸路4段', exits:{ left:'w6_0', right:'w8_0' } },
      w6_1:       { bg:'ws_6_1_dusk', noTime:true, name:'溫斯摩爾港　聖堂街1段', exits:{ up:'w6_0' } },
      inn:        { bg:'ws_6_3_dusk', noTime:true, name:'溫斯摩爾港　旅館前', exits:{ up:'church', down:'uptown' } },
      w7_4:       { bg:'ws_7_4_dusk', noTime:true, name:'溫斯摩爾港　廣場街4段', exits:{ left:'uptown', right:'tavern' } },
      w6_5:       { bg:'ws_6_5_dusk', noTime:true, name:'溫斯摩爾港　聖堂街3段', exits:{ up:'uptown', down:'grocery' } },
      w1_6:       { bg:'ws_1_6_dusk', noTime:true, name:'溫斯摩爾港　舊港町1段', exits:{ left:'w0_6' } },
      w3_6:       { bg:'ws_3_6_dusk', noTime:true, name:'溫斯摩爾港　舊港町2段', exits:{ left:'guild', right:'w4_6' } },
      w5_6:       { bg:'ws_5_6_dusk', noTime:true, name:'溫斯摩爾港　舊港町3段', exits:{ left:'w4_6', right:'grocery' } },
      w0_7:       { bg:'ws_0_7_dusk', noTime:true, name:'溫斯摩爾港　崖邊路4段', exits:{ up:'w0_6', down:'w0_8' } },
      w4_7:       { bg:'ws_4_7_dusk', noTime:true, name:'溫斯摩爾港　中央路4段', exits:{ up:'w4_6', down:'w4_8' } },
      w8_0:       { bg:'ws_8_0_dusk', noTime:true, name:'溫斯摩爾港　磨坊×河岸', exits:{ left:'w7_0', down:'w8_1', right:'w9_0' } },
      church:     { bg:'ws_6_2_dusk', noTime:true, name:'溫斯摩爾港　港區聖堂', exits:{ left:'w5_2', down:'inn', right:'w7_2' } },
      tavern:     { bg:'ws_8_4_dusk', noTime:true, name:'溫斯摩爾港　餐飲街', exits:{ left:'w7_4', up:'w8_3', down:'w8_5', right:'w9_4' } },
      guild:      { bg:'ws_2_6_dusk', noTime:true, name:'溫斯摩爾港　公會前', exits:{ up:'w2_5', down:'w2_7', right:'w3_6' } },
      grocery:    { bg:'ws_6_6_dusk', noTime:true, name:'溫斯摩爾港　雜貨舖前', exits:{ left:'w5_6', up:'w6_5', down:'w6_7', right:'w7_6' } },
      w0_8:       { bg:'ws_0_8_dusk', noTime:true, name:'溫斯摩爾港　崖邊×上街', exits:{ up:'w0_7', down:'w0_9', right:'w1_8' } },
      w4_8:       { bg:'ws_4_8_dusk', noTime:true, name:'溫斯摩爾港　中央×上街', exits:{ left:'w3_8', up:'w4_7', down:'w4_9', right:'w5_8' } },
      w9_0:       { bg:'ws_9_0_dusk', noTime:true, name:'溫斯摩爾港　河岸路5段', exits:{ left:'w8_0', right:'w10_0' } },
      w8_1:       { bg:'ws_8_1_dusk', noTime:true, name:'溫斯摩爾港　磨坊街1段', exits:{ up:'w8_0' } },
      w5_2:       { bg:'ws_5_2_dusk', noTime:true, name:'溫斯摩爾港　議會街3段', exits:{ right:'church' } },
      w7_2:       { bg:'ws_7_2_dusk', noTime:true, name:'溫斯摩爾港　議會街4段', exits:{ left:'church', right:'w8_2' } },
      w8_3:       { bg:'ws_8_3_dusk', noTime:true, name:'溫斯摩爾港　磨坊街2段', exits:{ up:'w8_2', down:'tavern' } },
      w9_4:       { bg:'ws_9_4_dusk', noTime:true, name:'溫斯摩爾港　廣場街5段', exits:{ left:'tavern', right:'w10_4' } },
      w2_5:       { bg:'ws_2_5_dusk', noTime:true, name:'溫斯摩爾港　市政廳街3段', exits:{ down:'guild' } },
      w8_5:       { bg:'ws_8_5_dusk', noTime:true, name:'溫斯摩爾港　磨坊街3段', exits:{ up:'tavern', down:'w8_6' } },
      w7_6:       { bg:'ws_7_6_dusk', noTime:true, name:'溫斯摩爾港　舊港町4段', exits:{ left:'grocery', right:'w8_6' } },
      w2_7:       { bg:'ws_2_7_dusk', noTime:true, name:'溫斯摩爾港　市政廳街4段', exits:{ up:'guild', down:'w2_8' } },
      w6_7:       { bg:'ws_6_7_dusk', noTime:true, name:'溫斯摩爾港　聖堂街4段', exits:{ up:'grocery', down:'w6_8' } },
      w1_8:       { bg:'ws_1_8_dusk', noTime:true, name:'溫斯摩爾港　上街1段', exits:{ left:'w0_8' } },
      w3_8:       { bg:'ws_3_8_dusk', noTime:true, name:'溫斯摩爾港　上街2段', exits:{ left:'w2_8', right:'w4_8' } },
      w5_8:       { bg:'ws_5_8_dusk', noTime:true, name:'溫斯摩爾港　上街3段', exits:{ left:'w4_8', right:'w6_8' } },
      w0_9:       { bg:'ws_0_9_dusk', noTime:true, name:'溫斯摩爾港　崖邊路5段', exits:{ up:'w0_8', down:'w0_10' } },
      w4_9:       { bg:'ws_4_9_dusk', noTime:true, name:'溫斯摩爾港　中央路5段', exits:{ up:'w4_8', down:'w4_10' } },
      w10_0:      { bg:'ws_10_0_dusk', noTime:true, name:'溫斯摩爾港　東環×河岸', exits:{ left:'w9_0', down:'w10_1' } },
      w8_2:       { bg:'ws_8_2_dusk', noTime:true, name:'溫斯摩爾港　磨坊×議會', exits:{ left:'w7_2', down:'w8_3', right:'w9_2' } },
      w10_4:      { bg:'ws_10_4_dusk', noTime:true, name:'溫斯摩爾港　東環×廣場', exits:{ left:'w9_4', up:'w10_3', down:'w10_5' } },
      w8_6:       { bg:'ws_8_6_dusk', noTime:true, name:'溫斯摩爾港　磨坊×舊港', exits:{ left:'w7_6', up:'w8_5', down:'w8_7', right:'w9_6' } },
      w2_8:       { bg:'ws_2_8_dusk', noTime:true, name:'溫斯摩爾港　市政×上街', exits:{ up:'w2_7', down:'w2_9', right:'w3_8' } },
      w6_8:       { bg:'ws_6_8_dusk', noTime:true, name:'溫斯摩爾港　聖堂×上街', exits:{ left:'w5_8', up:'w6_7', down:'w6_9', right:'w7_8' } },
      w0_10:      { bg:'ws_0_10_dusk', noTime:true, name:'溫斯摩爾港　崖邊×南環', exits:{ up:'w0_9', right:'w1_10' } },
      w4_10:      { bg:'ws_4_10_dusk', noTime:true, name:'溫斯摩爾港　中央×南環', exits:{ left:'w3_10', up:'w4_9', right:'w5_10' } },
      w10_1:      { bg:'ws_10_1_dusk', noTime:true, name:'溫斯摩爾港　東環路1段', exits:{ up:'w10_0' } },   // 敵人入口
      w9_2:       { bg:'ws_9_2_dusk', noTime:true, name:'溫斯摩爾港　議會街5段', exits:{ left:'w8_2' } },   // 敵人入口
      w10_3:      { bg:'ws_10_3_dusk', noTime:true, name:'溫斯摩爾港　東環路2段', exits:{ down:'w10_4' } },   // 敵人入口
      w10_5:      { bg:'ws_10_5_dusk', noTime:true, name:'溫斯摩爾港　東環路3段', exits:{ up:'w10_4' } },   // 敵人入口
      w9_6:       { bg:'ws_9_6_dusk', noTime:true, name:'溫斯摩爾港　舊港町5段', exits:{ left:'w8_6' } },   // 敵人入口
      w8_7:       { bg:'ws_8_7_dusk', noTime:true, name:'溫斯摩爾港　磨坊街4段', exits:{ up:'w8_6' } },
      w7_8:       { bg:'ws_7_8_dusk', noTime:true, name:'溫斯摩爾港　上街4段', exits:{ left:'w6_8' } },
      w2_9:       { bg:'ws_2_9_dusk', noTime:true, name:'溫斯摩爾港　市政廳街5段', exits:{ up:'w2_8' } },   // 敵人入口
      w6_9:       { bg:'ws_6_9_dusk', noTime:true, name:'溫斯摩爾港　聖堂街5段', exits:{ up:'w6_8' } },   // 敵人入口
      w1_10:      { bg:'ws_1_10_dusk', noTime:true, name:'溫斯摩爾港　南環路1段', exits:{ left:'w0_10' } },   // 敵人入口
      w3_10:      { bg:'ws_3_10_dusk', noTime:true, name:'溫斯摩爾港　南環路2段', exits:{ right:'w4_10' } },   // 敵人入口
      w5_10:      { bg:'ws_5_10_dusk', noTime:true, name:'溫斯摩爾港　南環路3段', exits:{ left:'w4_10' } },   // 敵人入口
    },
  },
  /* ══ 溫斯摩爾港（西泊，暫名）—— 城鎮版（ver -2221，美術 10-14 交日景 15 張；規格 `resources/background/winsmoor_town/_spec.md`）══
     拓樸照帝都（Ray：「拓樸照帝都，畫風照帝都，但是要畫出不一樣的東西」）：中央廣場＝攝政王廣場（進場、下＝出航）、
     港務大道＝中心區（左市政廳、右港區聖堂）、舊港町＝舊街區（左槍匠店、上碼頭、下公會）、上街區（上旅館、下雜貨、右餐飲街）。
     · 時段差分：只有 square／midtown 有四張（Gemini 10-14）；其餘室外與旅館**還欠**，先寫完整日景檔名＋`noTime`
       （不寫的話夜裡候選鏈找不到檔＝空背景）。差分交了就把那一格改成基底名、拿掉 `noTime`。
     · 餐飲街照帝都的 `dining`：同行女伴／當下誰在那裡決定開哪一家，都沒有＝酒館。
     ⚠ 先只有「走得到的房間」（同北方泊地當初）：**沒有店主、沒有買賣**（商店卡要走 shops.xlsx 匯入，等 Ray）、
       **旅館不寫 `inn:true`**（沒有敲門的對白表，寫了會敲到一排空門 —— 東泊／薇拉馮德的先例）、沒有 `bgm`、沒有小地圖、沒有劇情。
     ⚠ 守城戰是另一張（`winsmoor_siege`，v9b 82 格），17:00 那道閘門換過去。 */
  winsmoor: {
    name: '溫斯摩爾港',
    entry: 'square',
    /* ver -2322（Ray：「第一次進西泊場景是碼頭」）：抵達那一段演完（`ws_arrive`）之前，降落落在碼頭（同北方泊地 `firstEntry` 的作法）。 */
    firstEntry: { node:'dock', until:'ws_arrive' },
    mist: 0,   // 大城不上霧（§6.5.4 ver -913）
    /* ver -2317：五點米夏攻城（Ray 的稿：「到五點時米夏攻城，視約會對象不同，會有不同角色跑來通知回市政廳」）。
       `linesByDate` 由 modules/town.js 的 clockGate 依 `datingWho()` 挑（沒約人＝`none`）。
       ver -2321（Ray：「五點回到市政廳時就已經要換成戰時地圖了」）：goto 跨圖到 `winsmoor_siege` 的市政廳。 */
    gates:[ { flag:'ws_siege_call', need:'ws_arrive', hourOfDay:[17,24], goto:'@winsmoor_siege:cityhall',
              sides:WS_SIDES, lines:WS_CALL.none, linesByDate:WS_CALL } ],
    dining:{ node:'tavern', scenes:{
      cafe:      { bg:'ws_town_cafe_day', noTime:true },
      restaurant:{ bg:'ws_town_restaurant_day', noTime:true },
      dessert:   { bg:'ws_town_sweets_day', noTime:true },
      bar:       { bg:'ws_town_bar_day', noTime:true },
    } },
    nodes: {
      square:   { bg:'ws_town_square', name:'溫斯摩爾港　中央廣場',
        exits:{ up:'midtown', left:'oldtown', right:'uptown' },
        /* ver -2317：抵達之後不准離港（守城戰還沒定玩法 ⇒ `until` 那支旗現在還沒有人插，同 np_leave_ok 的先例）。 */
        sail:{ hold:{ need:'ws_arrive', until:'ws_siege_done',
                      lines:[ { speaker:'NARRATION', text:'（現在不是離開的時候。）' } ] } } },
      midtown:  { bg:'ws_town_midtown', name:'溫斯摩爾港　港務大道',
        exits:{ left:'cityhall', right:'church', down:'square' } },
      church:   { bg:'ws_town_church_day', noTime:true, name:'溫斯摩爾港　港區聖堂',
        hours:[8,19], closed:'大門闔上了。晚禱之後不再受理訪客。',
        exits:{ back:'midtown' } },
      cityhall: { bg:'ws_town_cityhall_day', noTime:true, name:'溫斯摩爾港　市政廳',
        hours:[8,17], closed:'窗口都熄了燈。市政廳五點就下班了。',
        exits:{ back:'midtown' } },
      oldtown:  { bg:'ws_town_oldtown_day', noTime:true, name:'溫斯摩爾港　舊港町',
        exits:{ left:'gunstore', right:'square', up:'dock', down:'guild' } },
      gunstore: { bg:'ws_town_gunstore_day', noTime:true, name:'溫斯摩爾港　槍匠店',
        hours:[8,17], closed:'鐵門拉下來了。門邊的牌子寫著「八點開門」。',
        exits:{ back:'oldtown' } },
      dock:     { bg:'ws_town_dock_day', noTime:true, name:'溫斯摩爾港　碼頭',
        exits:{ back:'oldtown' },
        /* ver -2317：南天的霸王打贏之後第一次降落＝遇見阿什弗德爵士，演完自由行動（ver -2322 由中央廣場搬來碼頭，見城上 firstEntry）。
           ver -2320：西泊＝Stage 23（Ray）。 */
        acts:[ { flag:'ws_arrive', need:'li_south', stage:23, sides:WS_SIDES, lines:WS_ARRIVE } ] },
      guild:    { bg:'ws_town_guild_day', noTime:true, name:'溫斯摩爾港　賞金獵人公會',
        hours:[8,17], closed:'大門上了閂。委託要等明天早上八點。',
        exits:{ back:'oldtown' } },
      uptown:   { bg:'ws_town_uptown_day', noTime:true, name:'溫斯摩爾港　上街區',
        exits:{ left:'square', right:'tavern', up:'inn', down:'grocery' } },
      inn:      { bg:'ws_town_inn_day', noTime:true, name:'溫斯摩爾港　海景旅館',
        exits:{ back:'uptown' },
        /* ver -2317：阿什弗德備好的「行館」＝這間旅館。開大廳讓玩家約人（五點的通知看約了誰）。
           ⚠ 沒寫 `sleepFlag` ＝睡不著（不能一覺睡過五點）。innSpots 照孤舟島暫填、邀約台詞是我暫代的。 */
        inn:true, innNoGuide:true,
        innSpots:{ sit:{ x:0.22, y:0.68 }, sleep:{ x:0.440, y:0.430 } },
        innDoors:[ { need:'ws_arrive', roster:['RENNA','NOUVELLE','ANYA','SORANA'] } ],
        innStage1:{ dateBusy:'（已經約好人了，等等再說吧。）',
                    dateDone:'今天已經聊夠多囉，明天再說吧。',
                    nightRest:'這麼晚了，早點睡吧。',
                    knock:{
          RENNA:{    low:'我在整理文件，等一下喔。',
                     date:[ ren('smile','西岸風光？好啊，就當是考察吧。') ] },
          NOUVELLE:{ low:'我想在房裡整理一下行李呢。',
                     date:[ nou('front','出去走走？好啊，一起去吧。') ] },
          ANYA:{     low:'我想一個人待著。',
                     date:[ any('smileshy','……嗯，一起去。') ] },
          SORANA:{   low:'我想睡個午覺。',
                     date:[ sor('smile','好啊，去逛逛吧。') ] },
        } } },
      grocery:  { bg:'ws_town_grocery_day', noTime:true, name:'溫斯摩爾港　雜貨舖',
        hours:[8,17], closed:'櫥窗裡的燈熄了，門板上掛著「已打烊」。',
        exits:{ back:'uptown' } },
      tavern:   { bg:'ws_town_bar_day', noTime:true, name:'溫斯摩爾港　餐飲街',
        hours:[8,24], lateNight:true, closed:'椅子都翻上桌了。今晚的最後一輪早就結束。',
        exits:{ back:'uptown' } },
    },
  },
  /* ══ 孤舟島（ver -2226，Ray：「接上孤舟島的城鎮節點（照 loneisle/_spec.md 的 13 格拓樸），讓飛行地圖能降落」）══
     雲海中的孤島、工匠村落（船匠、槍匠）。拓樸照夏爾村 13 格，鍵名照美術 `resources/background/loneisle/_spec.md`：
       plaza↔lakeside→cliff、altar→lighthouse、workshop→slipway、hunter→gunsmith、sorahome→inn、
       restaurant→canteen、grocery→store（其餘同名）。
     · 飛行地圖：`flight/index.html` 的 PLACES 那一筆（2012,1150）帶 `town:'loneisle'` ⇒ 降落鈕；地形 `build_loneisle.py`。
     · 時段差分：室外 8 格有 dawn／day／dusk／night；**wild、inn 還欠三時段**（等 Gemini）⇒ 先寫完整日景檔名＋`noTime`，
       交了就改成基底名、拿掉 `noTime`。槍匠／食堂／材料舖照 §5「有營業時間的店只有 day」。
     · 出島：島心廣場往下＝出航（同所有城）；島緣荒地往上也是出航（spec：「出口通飛行」）。
     ⚠ 先只有「走得到的房間」（同溫斯摩爾港城鎮版）：沒有店主與買賣（商店卡要走 shops.xlsx）、
       旅舍不寫 `inn:true`（沒有敲門的對白表）、沒有 `bgm`、沒有小地圖、沒有劇情、沒有遭遇戰。 */
  loneisle: {
    name: '孤舟島',
    entry: 'plaza',
    bgm: 'bustling',   // ver -2298（Ray：「PerituneMaterial_Bustling_Village 孤舟島」）
    mist: 0,   // 同夏爾村：村子一開始就全看得到
    nodes: {
      plaza:      { bg:'loneisle_plaza', name:'孤舟島　島心廣場',
        exits:{ up:'north', left:'west', right:'east' },
        sail:{},   // 出航＝下（預設方向）
        /* ver -2294：抵達＋六號船塢（演完搬到船台、自由探索）。站位原則：台上有安雅 → 蕾娜左。 */
        acts:[ { flag:'li_arrive', need:'vf_gate', stage:22, sides:{ RENNA:'L' }, goto:'slipway', lines:LI_ARRIVE },   // ver -2295：孤舟島＝Stage 22（Ray）
               /* ver -2307：四場空之主打完回島 → 尼莫戰（劇情戰）→ 離島（`sailOut`）。 */
               { flag:'li_report', need:'li_lord4', storyBattle:true, sailOut:true, sides:{ RENNA:'L' }, lines:LI_RETURN } ] },
      north:      { bg:'loneisle_north', name:'孤舟島　北坡',
        exits:{ up:'cliff', left:'chief', right:'lighthouse', down:'plaza' } },
      west:       { bg:'loneisle_west', name:'孤舟島　船匠街',
        exits:{ up:'wild', left:'slipway', right:'plaza', down:'gunsmith' } },
      east:       { bg:'loneisle_east', name:'孤舟島　東坡',
        exits:{ up:'inn', left:'plaza', right:'canteen', down:'store' } },
      cliff:      { bg:'loneisle_cliff', name:'孤舟島　雲海崖', exits:{ back:'north' } },
      chief:      { bg:'loneisle_chief', name:'孤舟島　工匠頭領之家', exits:{ back:'north' } },
      lighthouse: { bg:'loneisle_lighthouse', name:'孤舟島　引航燈塔', exits:{ back:'north' } },
      wild:       { bg:'loneisle_wild_day', noTime:true, name:'孤舟島　島緣荒地',
        exits:{ back:'west' }, sail:{ dir:'up' } },
      slipway:    { bg:'loneisle_slipway', name:'孤舟島　船匠船台', exits:{ back:'west' },
        /* ver -2307：六天後改裝完成（旅舍睡覺快進過來，`darkStart`）。演完自由行動（出航＝去打空之主）。 */
        acts:[ { flag:'li_refit', need:'li_6days', darkStart:true, sides:{ RENNA:'L' }, lines:LI_REFIT } ] },
      gunsmith:   { bg:'loneisle_gunsmith_day', noTime:true, name:'孤舟島　槍匠工坊',
        hours:[8,17], closed:'鍛爐熄了。門上掛著「明早八點開爐」。',
        exits:{ back:'west' } },
      inn:        { bg:'loneisle_inn_day', noTime:true, name:'孤舟島　工匠旅舍', exits:{ back:'east' },
        /* ver -2294：自由探索期開旅舍大廳（敲門約人）。innSpots 照薇拉馮德暫填，位置不對再調。
           ⚠ 諾薇兒／安雅／蕾娜的邀約台詞是我暫代的（稿上只寫索菈娜那一段）。 */
        inn:true, innNoGuide:true,
        innSpots:{ sit:{ x:0.22, y:0.68 }, sleep:{ x:0.440, y:0.430 } },
        sleepFlag:'li_arrive',   // 抵達演完之後，天黑才睡得著（同其他城）
        /* ver -2307（Ray：「當天睡覺後，時間向後推六天」）：同薇拉馮德 vf_3days 那一支。 */
        acts:[ { flag:'li_6days', need:'li_arrive', sleepFirst:{ hours:1, disguise:true, blackAfter:600 }, goto:'slipway', lines:LI_SKIP6 } ],
        innDoors:[ { need:'li_arrive', roster:['RENNA','NOUVELLE','ANYA','SORANA'] } ],
        innStage1:{ dateBusy:'（已經約好人了，等等再說吧。）',
                    dateDone:'今天已經聊夠多囉，明天再說吧。',
                    nightRest:'這麼晚了，早點睡吧。',
                    knock:{
          RENNA:{    low:'我在整理文件，等一下喔。',
                     date:[ ren('smile','逛逛？好啊，正好透透氣。') ] },
          NOUVELLE:{ low:'我想在房裡整理一下行李呢。',
                     date:[ nou('front','出去走走？好啊，一起去吧。') ] },
          ANYA:{     low:'我想一個人待著。',
                     date:[ any('smileshy','……嗯，一起去。') ] },
          SORANA:{   stay:true, stayFlag:'li_sor_room', stayAgain:'……不要。',
                     date:LI_SOR_ROOM },
        } } },
      canteen:    { bg:'loneisle_canteen_day', noTime:true, name:'孤舟島　工匠食堂',
        hours:[8,17], closed:'長凳都翻上桌了。食堂五點就收了。',
        exits:{ back:'east' } },
      store:      { bg:'loneisle_store_day', noTime:true, name:'孤舟島　材料舖',
        hours:[8,17], closed:'門板上掛著「已打烊」，木料堆用帆布蓋起來了。',
        exits:{ back:'east' } },
    },
  },
  verafond: {
    name: '薇拉馮德港',
    /* ver -2209（Ray：「入薇拉馮德要有差分…如果之前已經有到過」）：碼頭戰（`cr_dock`）之前來過就記 `vf_visited_early` ——
       ⚠ 看旗不看章節：第 19 章正常飛來也是 stage 19，用章節判會把正常抵達算成「早到過」。 */
    visitEarly: { flag:'vf_visited_early', untilFlag:'cr_dock' },
    entry: 'square',   // ver -2207（Ray：「進場就是圓環廣場，進場下方是出航，配置照雪都」）
    bgm: 'emeraldhill',      // ver -1765，Ray：「薇拉馮德用 PeriTune_Emerald_Hill_loop」
    /* ver -2273（Ray）：Stage 21 那一夜的旅店放 Entangle；夜襲演完（vf_raid）隔天起回到城的曲子（收尾那一拍寫了 emeraldhill，改一邊要改另一邊）。
       ⚠ 看 `vf_manor` 不看章節起點：stage 21 是旅店那一段（vf_inn）演完才插的，走進旅店那一刻還是 20。 */
    bgmWhen: [ { node:'inn', need:'vf_manor', until:'vf_raid', bgm:'entangle' } ],   // ver -2290（Ray）：隔天起旅店回到薇拉馮德的曲子
    /* ver -2285（Ray：「薇拉馮德一日遊，全體約會狀態」）：隔日那一段演完到快進三天之間 —— 四個人都跟著（見 modules/town.js 的 groupDateOn）。 */
    groupDate: { need:'vf_day', until:'vf_3days' },
    mist: 0,                 // 大城不上霧（§6.5.4 ver -913）
    nodes: {
      /* ══ 拓樸以帝都為原型（ver -2157，Ray：「以帝都為原型，分中央區、上街區、港町三大區，再向外拓樸其他格子，方向位置要一樣」）══
         圓環廣場＝帝都的攝政王廣場（上＝中央區、左＝港町、右＝上街區）；
         中央區＝帝都中心區（左市政廳、右大教堂）／港町＝帝都舊街區（左武器店、上碼頭、下公會）／上街區＝帝都上街區（上旅店、下雜貨、右餐飲街）。
         往外多出來的格子：廣場下＝火車站、中央區上＝林蔭大道、碼頭左右上＝造船廠／燈塔、餐飲街三家店。 */
      /* ══ ver -2207（Ray：「薇拉馮德的拓樸還是錯的，進場下方是出航，進場就是圓環廣場，配置照雪都」）══
         照雪都瓦恩霍姆：圓環廣場＝港口廣場（進場、下＝出航）；港町＝舊街區（左武器店、下公會、**上火車站**）；
         中央區＝中心區（左市政廳、右大教堂、上林蔭大道）；上街區照舊。
         ⚠ 碼頭／造船廠／燈塔三格**先拿掉**（Ray）：背景 `vela_harbor`／`vela_shipyard`／`vela_lighthouse` 還在，
           要接回來時補節點（lint 不准留走不到的格子）。 */
      portmarket:{ bg:'vela_portmarket', name:'薇拉馮德　港町',
        exits:{ right:'square', left:'gunstore', up:'station', down:'guild' } },
      gunstore:  { bg:'vela_firearm', name:'薇拉馮德　武器店', noTime:true, hours:[8,17], closed:'鐵門拉下來了。門邊的牌子寫著「八點開門」。',
        shop:'vf_gunstore', keeperWho:'GUNSMITH', kind:'gunstore',   // 商店：通用帝都版本、店主暫用帝都（ver -1831，卡在 script/shopcards.js）
        exits:{ back:'portmarket' } },
      guild:     { bg:'vela_guild', name:'薇拉馮德　賞金獵人公會', noTime:true, hours:[8,17], closed:'大門上了閂。委託要等明天早上八點。',
        exits:{ back:'portmarket' } },
      square:    { bg:'vela_square', name:'薇拉馮德　圓環廣場',
        exits:{ up:'midtown', left:'portmarket', right:'uptown' },
        sail:{},   // 出航＝下（預設方向）
        /* ver -2208：抵達（碼頭戰之後第一次進城） */
        acts:[ { flag:'vf_arrive', need:'cr_dock', stage:20, sides:CR_SIDES, lines:VF_ARRIVE } ] },   // ver -2209：薇拉馮德＝Stage 20（Ray）
      station:   { bg:'vela_station', name:'薇拉馮德　中央火車站',
        exits:{ back:'portmarket' } },
      midtown:   { bg:'vela_midtown', name:'薇拉馮德　中央區',
        exits:{ down:'square', left:'cityhall', right:'cathedral', up:'avenue' } },
      cityhall:  { bg:'vela_cityhall', name:'薇拉馮德　市政廳', hours:[8,17], closed:'窗口都熄了燈。市政廳五點就下班了。',
        exits:{ back:'midtown' } },
      cathedral: { bg:'vela_cathedral', name:'薇拉馮德　大教堂', hours:[8,19], closed:'大門闔上了。晚禱之後不再受理訪客。',
        exits:{ back:'midtown' } },
      avenue:    { bg:'vela_avenue', name:'薇拉馮德　林蔭大道',
        exits:{ down:'midtown', left:'university', right:'opera', up:'manor' } },
      university:{ bg:'vela_university', name:'薇拉馮德　大學',
        exits:{ back:'avenue' } },
      opera:     { bg:'vela_opera', name:'薇拉馮德　歌劇院',
        exits:{ back:'avenue' } },
      manor:     { bg:'vela_manor', name:'薇拉馮德　薇拉馮德莊園',
        /* ver -2208：莊園大門＋大廳，演完被安排到旅店（傍晚 20:00）。 */
        acts:[ { flag:'vf_manor', need:'vf_arrive', darkStart:true, sides:VF_SIDES, goto:'inn', clockToday:20, lines:VF_MANOR },
               /* ver -2285：快進三天後在莊園大廳（茉莉來訪）→ 演完回林蔭大道自由活動；之後再走到莊園大門。 */
               { flag:'vf_molly', need:'vf_3days', darkStart:true, sides:{ RENNA:'L' }, lines:VF_MOLLY },   // 演完原地接莊園大門（ver -2290，Ray）；站位原則：有安雅 → 蕾娜左
               { flag:'vf_gate', need:'vf_molly', sides:{ RENNA:'R' }, lines:VF_GATE } ],   // 站位原則：沒有安雅 → 蕾娜右   // darkStart：第一次走進莊園＝三秒黑幕長轉景（ver -2209）
        exits:{ back:'avenue' } },
      uptown:    { bg:'vela_uptown', name:'薇拉馮德　上街區',
        exits:{ left:'square', up:'inn', down:'grocery', right:'tavern' } },
      inn:       { bg:'vela_inn', name:'薇拉馮德　旅店',
        exits:{ back:'uptown' },
        /* ver -2208：茉莉安排的酒店。旅店大廳＋敲蕾娜的門（`rennaAlt`）。innSpots 照雪都暫填，位置不對再調。 */
        inn:true, innNoGuide:true,
        innSpots:{ sit:{ x:0.22, y:0.68 }, sleep:{ x:0.440, y:0.430 } },
        innStage1:{ renna:'早點休息吧。', nightRest:'這麼晚了，早點睡吧。',
                    rennaAlt:{ need:'vf_inn', until:'vf_renna_night', anytime:true, lines:VF_RENNA_NIGHT } },
        acts:[ { flag:'vf_inn', need:'vf_manor', stage:21, sides:CR_SIDES, lines:VF_INN },   // ver -2270：回到旅店＝Stage 21（Ray：「把章節拆成 stage21 從回到旅店開始」）
               /* 薇拉馮德夜襲（ver -2269）：分支 1＝敲門夜談演完（rennaAlt 最後一拍插 vf_raid_knock，inn 收尾 rerun 接上）；
                  分支 2＝沒敲門直接按睡覺（sleepFirst）。共用 flag，演過一條另一條就不演。 */
               { flag:'vf_raid', need:'vf_raid_knock', storyBattle:true, sides:VF_RAID_SIDES, lines:VF_RAID_KNOCK },
               { flag:'vf_raid', need:'vf_inn', sleepFirst:{ hours:1, disguise:true, blackAfter:600 },
                 storyBattle:true, sides:VF_RAID_SIDES, lines:VF_RAID_SLEEP },
               /* ver -2285：夜襲演完（三秒黑到隔天 08:00）接隔日那一段；那一天按睡覺＝快進三天搬到莊園。 */
               { flag:'vf_day', need:'vf_raid', sides:{ RENNA:'L' }, lines:VF_DAY },   // 四女主站位原則（§6.5）：台上有安雅 → 蕾娜放左，其餘照本位（ver -2290）
               { flag:'vf_3days', need:'vf_day', sleepFirst:{ hours:1, disguise:true, blackAfter:600 }, goto:'manor', lines:VF_SKIP } ],
        /* 全體約會那一天（vf_day 演完～快進三天）：四扇門全空（ver -2285，Ray：「全空」）。 */
        innDoors:[ { need:'vf_day', until:'vf_3days', out:['RENNA','NOUVELLE','SORANA','ANYA'] } ] },
      grocery:   { bg:'vela_grocerie', name:'薇拉馮德　雜貨舖', noTime:true, hours:[8,17], closed:'櫥窗裡的燈熄了，門板上掛著「已打烊」。',
        shop:'vf_grocery', keeperWho:'SHOPKEEP', kind:'grocery',   // 商店：通用帝都版本、店主暫用帝都（ver -1831，卡在 script/shopcards.js）
        exits:{ back:'uptown' } },
      tavern:    { bg:'vela_tavern', name:'薇拉馮德　餐飲街',
        exits:{ left:'uptown', up:'cafe', down:'dessert', right:'restaurant' } },
      cafe:      { bg:'vela_cafe', name:'薇拉馮德　咖啡廳', noTime:true, hours:[8,17], closed:'椅子都收進店裡了。咖啡廳五點打烊。',
        exits:{ back:'tavern' } },
      dessert:   { bg:'vela_dessert', name:'薇拉馮德　甜品店', noTime:true, hours:[8,17], closed:'玻璃櫃空了，門上掛著「明日請早」。',
        exits:{ back:'tavern' } },
      restaurant:{ bg:'vela_restaurant', name:'薇拉馮德　餐廳', noTime:true, hours:[8,17], closed:'廚房的火熄了。餐廳五點就收了。',
        exits:{ back:'tavern' } },
    },
  },

  /* ══════════════════════════════════════════════════════════════════════
     里朋莊園（`sofiaout`，ver -1762，Ray：「索菲亞連往莊園中間的路應該已經好了，接在餐飲街右邊」）
     ──────────────────────────────────────────────────────────────────────
     聖索菲亞郊外・里朋家族的豪宅（Stage 14 合流：救小女孩的姐姐）。拓樸＝`tools/map_sofiaout_draft.py` 的 v3
     原樣搬來（11 格含跨圖的 gate ⇒ 10 格），那支草稿已回收；版面在 `tools/map_layout.py` 的 `POS.sofiaout`。
     · **不在飛行地圖上**（-1761 Ray：「從城鎮進去就好」）⇒ 只從聖索菲亞的餐飲街走進來：
       餐飲街 `right:'@sofiaout'` → 入口 `road`（橄欖園道＝「中間的路」）；園道的回頭路 `back:'@santasofia:tavern'`，
       `back` 會掛在「來時方向的反向」＝左，兩端相反（§6.5.4）。
     · 每格 `noTime:true`（這一批 10 張都是下午硬光，沒有時段差分）、迷霧預設、`wilderness`（私人莊園沒有營業時間）。
     · 草稿標的：露台 `terrace`＝安全區（`rest`＋`noWild`）、地下囚室 `cellar`＝終點（馬努決戰）。
     ⚠ ver -1793：Ray 的稿到了 —— 門房／車道／前庭／馬車房／大廳各一場、沙龍是劇情＋馬努收段（同一局 `ss_raid`）。
       後廊、地下囚室、露台稿上沒用到，照舊是空的；`wildSpawn`、小地圖仍沒有。
     ⚠ `bgm:'folkroma2'`（ver -1785 Ray 指定；原本是程式端暫挑的 suspense）。 */
  /* ══ 帝都外郊（ver -2197，美術 10-15 交：城外→河畔→殘破村落→廢風車＝安雅躲藏處）══
     只在「返回帝都」追安雅那一段走得到：廣場那一段演完直接被帶到城外（ver -2199 起廣場不連城外）。
     背景只有黃昏（Ray 定）⇒ 每格 `noTime`。沒有 `wildSpawn` ＝不出怪。後半段對白在廢風車那一格演完回帝都旅店。 */
  capital_outer: {
    name: '帝都外郊',
    entry: 'gate',
    bgm: 'glasscradle',
    /* ver -2200（Ray：「戰鬥、找到安雅以後都不換 bgm，同一首播到完」）：追安雅這一段鎖住 Glass Cradle ——
       殘破村落那一場不換戰鬥曲、廢風車那一段也不換（舊的 `failed` 已拿掉），到 `cr_return`（廢風車演完）才解。 */
    bgmWhen: [ { need:'cr_chase', until:'cr_return', bgm:'glasscradle', lock:true } ],
    wilderness: true,
    nodes: {
      /* ver -2199（Ray：「對話結束後直接移動到城外，只有一個方向，回不了攝政王廣場，廣場也不要連城外」）：
         廣場那一段演完 `goto` 到這裡；外郊每一格只有往前那一個出口（追安雅不能回頭），廢風車演完回帝都旅店。 */
      gate:     { bg:'outer_gate_dusk',     noTime:true, name:'帝都外郊　城外', oneWay:true, exits:{ up:'river' },
        acts:[ { flag:'cr_outer_lost', need:'cr_chase', until:'cr_return', fromStage:17, sides:CR_SIDES, lines:[
          sor('confuse','跟丟了……小公主會往哪裡去？'),
          { speaker:'PLAYER', blank:true },
          ren('command','人少的地方！往那個方向去！'),
          nou('worry','蕾娜小姐為什麼能確定……'),
          ren('command','等等再解釋！天色暗了！禍魘要出來了！'),
          { speaker:'NARRATION', text:'', hide:['RENNA','NOUVELLE','SORANA'], auto:400 },
        ] } ] },
      river:    { bg:'outer_river_dusk',    noTime:true, name:'帝都外郊　河畔', oneWay:true, exits:{ up:'village' } },
      village:  { bg:'outer_village_dusk',  noTime:true, name:'帝都外郊　殘破村落', oneWay:true, exits:{ up:'windmill' },
        /* ver -2200：B 級禍魘一場（`cr_outer_wild`，不能帶安雅）→ 諾薇兒一句。打輸回到這一段開頭重打。 */
        acts:[ { flag:'cr_outer_wild', need:'cr_chase', until:'cr_return', fromStage:17, storyBattle:true, sides:CR_SIDES, lines:[
          { speaker:'NARRATION', text:'', checkpoint:true, auto:300 },
          { battle:'cr_outer_wild' },
          nou('worry','安雅……到哪裡去了？'),
        ] } ] },
      windmill: { bg:'outer_windmill_dusk', noTime:true, name:'帝都外郊　廢風車', exits:{},
        acts:[ { flag:'cr_return', need:'cr_chase', fromStage:17, sides:CR_SIDES, goto:'@capital:inn', lines:CAP_RETURN_WINDMILL,
                 /* ver -2205（Ray：「一回到帝都就先把旅店背景換成夜晚，不要從白天換到夜晚」）：
                    演完先推到 23:00（＝夜襲第一拍的 clockSet:23）再移到旅店 —— `clockToday` 排在 `goto` 之前。 */
                 clockToday:23 } ] },
    },
  },
  sofiaout: {
    name: '里朋莊園',
    entry: 'road',
    bgm: 'folkroma2',   // ver -1785：Ray 指定 PerituneMaterial_Folk_Roma2（原本是程式端暫挑的 suspense）
    /* ⚠⚠ ver -1814（Ray：「里朋戰全程戰鬥不切音樂，都用場地音樂，直到貝琳妲出場」）：攻打期間鎖曲
       （`lock` ⇒ `main.battleBgmOf` 回 null，六場戰鬥都不換）。終點 `ss_raid_done`＝沙龍那一段（貝琳妲出場那一段）演完。 */
    bgmWhen: [ { need:'ss_raid_go', until:'ss_raid_done', bgm:'folkroma2', lock:true } ],
    wilderness: true,
    nodes: {
      terrace:    { bg:'sofiaout_terrace', name:'里朋莊園　露台', noTime:true, rest:true, noWild:true, exits:{ down:'salon' } },
      backhall:   { bg:'sofiaout_backhall', name:'里朋莊園　後廊', noTime:true, exits:{ right:'hall', down:'cellar' } },
      hall:       { bg:'sofiaout_hall', name:'里朋莊園　大廳', noTime:true, exits:{ left:'backhall', up:'salon', down:'forecourt' },   // ver -1799 Ray：「大廳往沙龍應該是往上」
        acts:[ { flag:'ss_hall_done', need:'ss_raid_go', storyBattle:true, lines:[ { battle:'ss_hall' } ] } ] },
      /* ══ 沙龍：里朋 → 馬努戰 → 挾持 → 狙擊（ver -1793，Ray 的稿）══
         ⚠ 站位整幕固定：我方四人站左、對面的人（里朋／馬努／蘿法）站右 —— 對白在兩邊來回，
           不固定的話同一側會一直抽牌換人（§6.5）。
         ⚠ 挾持與狙擊那兩張是**雙人圖**（馬努＋蘿法，`withChar`）：蘿法那兩句寫成不帶立繪的台詞，
           由雙人圖點亮；「呀！」那一拍換成 `shot`（稿：`npc_ss_lofa_shoot`，交件那張是畫上去的棋盤格，
           用同一畫面的去背版 `cryshoot`）。
         ⚠ 馬努那一場是這一局的收段（`sessionEnd`，結算在他打完）；劇情戰，打輸回檔到出發前。
         ⚠ 「（槍聲）」＝里朋被自己人打中 → `se_enemy_revolver`（稿上沒指定哪一支，挑最接近的）。
         ⚠ 插圖 `35_bellinda` 由下往上平移，「插圖結束」＝蕾娜那一句收掉。
         ⚠ 演完 `goto:'@santasofia:inn'`（稿：「強制回到旅店」）—— 回旅店那一幕掛在旅店的 `acts`（`ss_raid_home`）。 */
      salon:      { bg:'sofiaout_salon', name:'里朋莊園　沙龍', noTime:true, exits:{ up:'terrace', down:'hall' },
        acts:[
        { flag:'ss_raid_done', need:['ss_raid_go','ss_hall_done'], storyBattle:true, goto:'@santasofia:inn',
          sides:{ RENNA:'L', NOUVELLE:'L', SORANA:'L', ANYA:'R', RIPON:'R', MANU:'R', LOFA:'R', LOFA_N:'R' }, lines:[   // ver -1802 Ray：安雅不要站左位
          lof('cry',''),
          sor('ad_furious','放開她！'),   // ver -1821 Ray 改稿（稿：furious ＝ sorana_si_furious.webp，鍵是 furiouscute）
          rip('clap','敢在我的地界鬧事，你們是外地的賞金獵人吧？'),
          rip('clap','身手不錯，出個價……'),
          { speaker:'NARRATION', text:'', se:'se_enemy_revolver', auto:700 },
          rip('hurt','啊……'),
          { speaker:'NARRATION', text:'', se:'se_dooropen', auto:800 },
          man('draw','你、是你們！'),
          { battle:'ss_manu' },
          man('draw','可、可惡！'),
          { speaker:'NARRATION', text:'', se:'se_reload', auto:900 },
          man('capture','都別動！'),
          { speaker:'LOFA_N', text:'啊！', portrait:{ char:'MANU', expr:'capture', show:true } },   // ver -1796 Ray：「啊！」也用 capture 那張
          man('capture','該死的，聖王廳的狗拿什麼耗子！'),
          sor('ad_guardtalk','卑鄙的傢伙！'),
          ren('ad_command','放開她，留你一條生路。'),
          man('capture','狗屁生路！進了治安廳他們一樣會吊死我！'),
          man('capture','既然如此，'),
          man('capture','我就帶這女的一起上路——'),
          { speaker:'LOFA_N', text:'呀！', se:'se_weapon_sniper', portrait:{ char:'MANU', expr:'shot', show:true } },
          sor('ad_battlecry','狙擊？從哪邊來的？'),
          any('ad_point',''),
          { speaker:'NARRATION', text:'', cg:'35_bellinda', cgNoTime:true, cgPan:'up', auto:2400 },
          sor('ad_battlecrylookaside','那是……賞金獵人？'),
          ren('ad_commandsoft','正好，這個功勞就讓給他們了。', { cg:null }),
          ren('ad_commandsoft','趁還沒驚動治安廳快走吧。'),
          nou('ad_help','來，站得起來嗎？'),
          lofN('cry','我……我還以為……'),
          lofN('cry',''),
          sor('ad_smile',''),   // ver -1821 Ray 改稿（原 tire）
        ] } ] },
      cellar:     { bg:'sofiaout_cellar', name:'里朋莊園　地下囚室', noTime:true, exits:{ up:'backhall' } },
      forecourt:  { bg:'sofiaout_forecourt', name:'里朋莊園　噴泉前庭', noTime:true, exits:{ up:'hall', right:'carriage', down:'avenue' },
        acts:[ { flag:'ss_forecourt_done', need:'ss_raid_go', storyBattle:true, lines:[ { battle:'ss_forecourt' } ] } ] },
      carriage:   { bg:'sofiaout_carriage', name:'里朋莊園　馬車房', noTime:true, exits:{ left:'forecourt' },
        acts:[ { flag:'ss_carriage_done', need:'ss_raid_go', storyBattle:true, lines:[ { battle:'ss_carriage' } ] } ] },
      /* ══ 莊園門房（ver -1793，Ray 的稿）══
         · 出發之前走到這裡（餐飲街右邊一直通著）：門衛喝斥、把人趕回園道 —— 每次都演（`until`），
           並記下「來過」（`ss_lodge_seen`）。⚠ 趕人那兩句是稿上門衛的前兩句，趕回去是我加的（不然走得進莊園）。
         · 出發之後：「若之前有來過」換成「不是跟你講了閒人勿近嗎！」，然後開打。 */
      lodge:      { bg:'sofiaout_lodge', name:'里朋莊園　莊園門房', noTime:true, exits:{ right:'avenue', down:'road' },
        acts:[
        { until:'ss_raid_go', goto:'road', lines:[
          grd(null,'！！', { flags:['ss_lodge_seen'] }),
          grd(null,'你們是幹什麼的！'),
        ] },
        { flag:'ss_lodge_done', need:'ss_raid_go', storyBattle:true, lines:[
          grd(null,'！！'),
          grd(null,'你們是幹什麼的！',        { skipIf:'ss_lodge_seen' }),
          grd(null,'不是跟你講了閒人勿近嗎！', { onlyIf:'ss_lodge_seen' }),
          { battle:'ss_lodge' },
        ] } ] },
      avenue:     { bg:'sofiaout_avenue', name:'里朋莊園　棕櫚車道', noTime:true, exits:{ up:'forecourt', left:'lodge' },
        acts:[ { flag:'ss_avenue_done', need:'ss_raid_go', storyBattle:true, lines:[ { battle:'ss_avenue' } ] } ] },
      road:       { bg:'sofiaout_road', name:'里朋莊園　橄欖園道', noTime:true, noWild:true, exits:{ up:'lodge', back:'@santasofia:tavern' } },
    },
  },

  /* ══════════════════════════════════════════════════════════════════════
     羅賽爾廢城（`dunmor`，ver -1753，Ray：「把無人廢城改成羅賽爾廢城，接上拓樸」）
     ──────────────────────────────────────────────────────────────────────
     拓樸＝`tools/map_dunmor_draft.py` 的 `NODES`／`EDGES`（Ray 2026-09-25 定案的 v2：55 格・5 環）原樣搬來；
     那支草稿已回收（鐵律 7：同一個拓樸不留兩份），版面在 `tools/map_layout.py` 的 `POS.dunmor`。
     · 方向＝草稿的相對位置（左邊的鄰居掛 `left`、列數小的掛 `up`），每條邊兩端自動相反。
     · 草稿上的 `gate`（跨圖出口）**不是一格**（55 張背景裡沒有它）⇒ 入口是堤道 `causeway`，
       往下（草稿上 gate 的方向）＝`sail`（回船上），同貝利薩爾入口的寫法。
     · 每格 `noTime:true`（Ray：「這張圖沒有四差分，都是同一天色」）、`wilderness:true`、**迷霧預設**（不寫 `mist:0`）。
     · 安全區三格（`wellsq`／`oakgrove`／`nemeton`）＝`rest:true`＋`noWild:true`；入口 `noWild`。
     ⚠ **還沒有的**：祭壇那一場（`sessionEnd`）、`wildSpawn`（遭遇的怪）、劇情、章節窗 —— 等 Ray。
       沒有 `wildSpawn` ＝現在走進去不會遇到任何怪。小地圖 -1755 接上了。
     · `bgm:'lostplace'`（卡耶爾山谷那一首）：程式端自己挑的，**Ray -1753 認可**（「接得不錯」）。
     ⚠ 飛行地圖上的地標在 `flight/index.html` 的 `PLACES`（183,762，`town:'dunmor'`），位於羅賽爾王國＝禁航區。 */
  /* ══ 深淵樹海（12-20，A.L.：「不要自動推進 要讓玩家自己走」）══ 主線 scene `uc_altar` 到站後 `thenTown` 進來。
     一條直路往上走；拱門、古道只有景沒有戲。米夏那一段演完自動出航，從深淵樹海上空起飛（`sailXY`）。
     ⚠ 沒有出航口（船吊在升降梯，劇情還沒完）⇒ 祭壇那一段 `noCheckpoint`：落在演完之後會讀回一張出不去的圖。
       打輸讀最新快照＝進這張圖那一筆（升降梯，走得動）。 */
  uc_crown: {
    name: '深淵樹海',
    entry: 'lift',
    bgm: 'foreboding',
    wilderness: true,
    sailXY: UC_CROWN_XY,
    nodes: {
      lift:     { bg:'uc_crown_lift', noTime:true, name:'深淵樹海　石碑升降梯', exits:{ up:'rootarch' } },
      rootarch: { bg:'uc_crown_rootarch', noTime:true, name:'深淵樹海　樹根拱門', exits:{ up:'road', down:'lift' } },
      road:     { bg:'uc_crown_road', noTime:true, name:'深淵樹海　石板古道', exits:{ up:'clearing', down:'rootarch' } },
      clearing: { bg:'uc_crown_clearing', noTime:true, name:'深淵樹海　林間空地', exits:{ up:'altar', down:'road' },
        acts:[{ flag:'uc_crown_watched', sides:UC_CROWN_SIDES, lines:UC_CROWN_CLEARING }] },
      altar:    { bg:'uc_crown_altar_bare', noTime:true, name:'深淵樹海　祭壇', exits:{ down:'clearing' },
        bgWhen:[{ need:'dm_altar_done', bg:'uc_crown_altar_lit', noTime:true }],
        /* `dm_altar_done` 沿用廢城那一版的旗名：返回帝都那一串（飛行段、帝都廣場、章節表）都讀它。 */
        acts:[{ flag:'dm_altar_done', storyBattle:true, sailOut:true, noCheckpoint:true, sides:UC_CROWN_SIDES,
                lines:[ ...UC_CROWN_ALTAR, { speaker:'NARRATION', text:'', auto:60, flags:['uc_altar_done'] } ] }] },
    },
  },
  dunmor: {
    name: '羅賽爾廢城',
    entry: 'causeway',
    /* 小地圖（ver -1755，美術交件 `resources/map/map_dunmor.webp`＋`_spots_dunmor.json`，map_compose 合成）。新增檔、不必 `?v=`。 */
    map:{ img:'resources/map/map_dunmor.webp', spots:{ kingsbarrow:[0.0853,0.1396], barrowfield:[0.1777,0.1396], altar:[0.2702,0.1396], springpool:[0.3626,0.1396], altarcourt:[0.4551,0.1396], skullniche:[0.5475,0.1396], headshrine:[0.0853,0.2366], dolmen:[0.1777,0.2366], nemeton:[0.2702,0.2366], triskele:[0.3626,0.2366], sacredway:[0.4551,0.2366], bardsstep:[0.5475,0.2366], brochtop:[0.64,0.2366], bogoffer:[0.7324,0.2366], stonerow:[0.1777,0.3335], oakgrove:[0.2702,0.3335], druidhouse:[0.3626,0.3335], henge:[0.4551,0.3335], brochbase:[0.5475,0.3335], boglane:[0.64,0.3335], lakeshore:[0.7324,0.3335], cairn:[0.8249,0.3335], ossuary:[0.0853,0.4304], fogou:[0.1777,0.4304], innerditch:[0.2702,0.4304], innergate:[0.3626,0.4304], lawstone:[0.4551,0.4304], hallcourt:[0.5475,0.4304], treasury:[0.64,0.4304], crannog:[0.7324,0.4304], cistgrave:[0.0853,0.5273], souterrain:[0.1777,0.5273], potters:[0.2702,0.5273], boarstone:[0.3626,0.5273], marketcross:[0.4551,0.5273], kingshall:[0.5475,0.5273], chariotshed:[0.64,0.5273], weaverhut:[0.1777,0.6243], roundring:[0.2702,0.6243], wellsq:[0.3626,0.6243], mainstreet:[0.4551,0.6243], smithy:[0.5475,0.6243], kilnyard:[0.64,0.6243], oghamrow:[0.3626,0.7212], gatecourt:[0.4551,0.7212], granary:[0.5475,0.7212], tannery:[0.64,0.7212], ditchW:[0.3626,0.8181], southgate:[0.4551,0.8181], ditchE:[0.5475,0.8181], watchW:[0.2702,0.915], rampartW:[0.3626,0.915], causeway:[0.4551,0.915], rampartE:[0.5475,0.915], watchE:[0.64,0.915] } },
    bgm: 'lostplace',
    wilderness: true,
    /* ══ 放怪（ver -1839，Ray 的表）══════════════════════════════════════════
       `fixed` ＝必出格（一趟進圖各一次、不吃機率）；`pool` ＝其餘格子 30% 抽聖遺物系十隻（enemies.xlsx No.063～072）。
       戰鬥卡都在 `config.battles.dm_*`（同一個遭遇段落 `dunmor_wild`，收局＝踏進安全區）。
       ⚠ 不出怪：入口（堤道）、安全區（`rest`＋`noWild`，走進去就結算這一局）——
         Ray 列的石棺墓／石棚墓／泉池／戰車棚（ver -1840：「休息區一律改稱安全區」＝就是結算點）。
         -1753 原本的橡樹林／聖井廣場 ver -1841 拿掉（Ray：「拿掉」），改回一般格。
       ⚠ 聖林祭場原本是安全區＋不出怪，Ray 在那裡放了執劍天使 ⇒ 兩條拿掉，改成戰鬥格
         （`noWild` 會連固定怪一起擋，兩者不能並存）。 */
    wildSpawn: {
      rate: [0.15, 0.20],   // ver -2220 Ray：「降到 15%~20% 浮動看看」（原 0.3）；區間的解讀見 modules/town.js 的 wildRateRoll
      respawn: 0.15,        // ver -2220 Ray：「重刷率也降到 15%」（池子打完一輪／回到出過怪的格子；原為全域 0.25）
      fixed: {
        /* ⚠ ver -1858：骨龕／積石塚／王塚／圓塔頂**不在這裡了** —— 那四場改成各自那一格的劇情段落
           （Ray 的稿：「ABCD 皆為結算怪；走到任一場景觸發戰鬥，戰後依第幾個跑劇情」），一輪一次。 */
        nemeton:'dm_nemeton',         // 聖林祭場：執劍天使
        southgate:{ day:'dm_southgate', night:'dm_southgate', need:'dm_gate_done' },   // 南壘門：逝去的守護者（夢魘娜塔莉）—— 第一次是劇情（見那一格的 acts），演完之後才照表每趟出現
        watchW:'dm_watchW',           // 西望樓：王座徘徊者
        watchE:'dm_watchE',           // 東望樓：守墓者 seal
        tannery:'dm_tannery',         // 鞣皮坊：殺戮魔女
        lakeshore:'dm_lakeshore',     // 湖岸：變異樹靈鹿主
        headshrine:'dm_headshrine',   // 石首龕：負棺者
      },
      pool: [
        { battle:'dm_relic_mirrorchoir' }, { battle:'dm_relic_bellows' },   { battle:'dm_relic_confessional' },
        { battle:'dm_relic_hourglass' },   { battle:'dm_relic_keyward' },   { battle:'dm_relic_lectern' },
        { battle:'dm_relic_censerlung' },  { battle:'dm_relic_veilhands' }, { battle:'dm_relic_wheelpsalm' },
        { battle:'dm_relic_chalice' },
      ],
    },
    nodes: {
      /* ══ 四座祭壇的點亮差分（ver -1837，美術 5ca80357；Ray：「加入祭壇元素並增繪祭壇點亮差分」）══
         `bgWhen`：旗 `dunmor_lit_<格>` 插著就換成 `_lit` 那一張（`_lit` 不是時段尾綴，四格都 `noTime`）。
         ⚠ 鐵律 9：**這四支旗現在還沒有人插** —— 點燃祭壇的劇情條件等 Ray；誰插就在那一段寫 `flags:['dunmor_lit_<格>']`。
         ⚠ 圓塔頂已重畫成寬闊石台（可以放戰鬥，spec §十一）。 */
      kingsbarrow:  { bg:'dunmor_kingsbarrow', name:'羅賽爾廢城　王塚', noTime:true, bgWhen:[{ need:'dunmor_lit_kingsbarrow', bg:'dunmor_kingsbarrow_lit', noTime:true }], exits:{ right:'barrowfield' },
        /* ══ C 王塚（纏髮者：戰後蕾娜不給評價 —— 戰鬥卡的 evalNoGrade ＋ evaluation.js 的那一句「……」）══ 結算怪。 */
        acts:[{ flag:'dunmor_lit_kingsbarrow', need:'dm_gate_done', storyBattle:true, sides:DM_SIDES, lines:[
          { battle:'dm_kingsbarrow' },
          ren('lookaway','……'),
          ...dmLight('kingsbarrow'),
        ] }],
      },
      barrowfield:  { bg:'dunmor_barrowfield', name:'羅賽爾廢城　塚原', noTime:true, exits:{ left:'kingsbarrow', down:'dolmen' } },
      /* `bgWhen`：主祭壇啟動之後（`dm_altar_done`，那一段演完才插）回來看到的是點亮版。
         ⚠ 圖還沒交（同上），載不到就退回 `dunmor_altar`。 */
      altar:        { bg:'dunmor_altar', name:'羅賽爾廢城　祭壇', noTime:true, exits:{ down:'nemeton' },
        bgWhen:[{ need:'dm_altar_done', bg:'dunmor_altar_lit', noTime:true }],
        /* ══ 四座小祭壇還沒點滿就先走到主祭壇（ver -1858）══ 整段只在「點亮不到四座」時演（`countOf max:3`）；
           最後兩句依「有沒有點過任何一座」分兩支。四座都點亮之後的主祭壇，等 Ray 的下一段稿。 */
        /* ⚠ 四座點滿之後的主祭壇排在**最前面**：一進來四座都亮了，就直接演這一段（先撞過祭壇的玩家也一樣）。 */
        acts:[{ flag:'dm_altar_done', need:['dm_gate_done', ...DM_LIT], storyBattle:true, sailOut:true,
                sides:DM_SIDES, lines:DM_ALTAR_MAIN },
              { flag:'dm_altar_first', need:'dm_gate_done', sides:DM_SIDES, lines:[
          ren('watch','這就是……最後的遺蹟了。'),
          sor('sad','真有點寂寞呢。'),
          nou('sad','……'),
          any('steady','那，開始了。'),
          { speaker:'NARRATION', text:'', fx:'senseDud', auto:4400, noSkip:true },   // 【感應動畫】無反應
          any('curious','？？'),
          nou('surprise','沒有反應？'),
          any('surprise','？？？'),
          ren('lookaway',''),
          ren('shockopen','！！'),
          ren('intense2','地上的紋路，一直通到祭壇之外！'),
          nou('surprise','連動封印……'),
          /* 【分支 1】已開啟任一座 */
          ren('think','剛剛那個小型祭壇，或許還有幾個。', { countOf:{ of:DM_LIT, min:1, max:3 } }),
          ren('determine','看來得一個一個找出來才行。',     { countOf:{ of:DM_LIT, min:1, max:3 } }),
          /* 【分支 2】一座都還沒踩到 */
          ren('sigh','姑且……先跟著紋路走看看吧。',          { countOf:{ of:DM_LIT, eq:0 } }),
          sor('amaze','四個方向都有欸！',                   { countOf:{ of:DM_LIT, eq:0 } }),
          ren('sighsweat','也只能試看看了。',               { countOf:{ of:DM_LIT, eq:0 } }),
        ].map(b => b.countOf ? b : Object.assign({}, b, { countOf:{ of:DM_LIT, max:3 } })) }],
      },
      springpool:   { bg:'dunmor_springpool', name:'羅賽爾廢城　泉池', noTime:true, rest:true, noWild:true, exits:{ right:'altarcourt', down:'triskele' } },
      altarcourt:   { bg:'dunmor_altarcourt', name:'羅賽爾廢城　祭壇前庭', noTime:true, exits:{ left:'springpool', right:'skullniche' } },
      skullniche:   { bg:'dunmor_skullniche', name:'羅賽爾廢城　顱骨壁龕', noTime:true, exits:{ left:'altarcourt', down:'bardsstep' } },
      headshrine:   { bg:'dunmor_headshrine', name:'羅賽爾廢城　石首龕', noTime:true, exits:{ right:'dolmen' } },
      dolmen:       { bg:'dunmor_dolmen', name:'羅賽爾廢城　石棚墓', noTime:true, rest:true, noWild:true, exits:{ up:'barrowfield', left:'headshrine', down:'stonerow' } },
      nemeton:      { bg:'dunmor_nemeton', name:'羅賽爾廢城　聖林祭場', noTime:true, exits:{ up:'altar', right:'triskele', down:'oakgrove' } },
      triskele:     { bg:'dunmor_triskele', name:'羅賽爾廢城　三曲紋廊', noTime:true, exits:{ up:'springpool', left:'nemeton', right:'sacredway' } },
      sacredway:    { bg:'dunmor_sacredway', name:'羅賽爾廢城　聖道', noTime:true, exits:{ left:'triskele', down:'henge' } },
      bardsstep:    { bg:'dunmor_bardsstep', name:'羅賽爾廢城　吟遊石階', noTime:true, exits:{ up:'skullniche', right:'brochtop', down:'brochbase' } },
      brochtop:     { bg:'dunmor_brochtop', name:'羅賽爾廢城　圓塔頂', noTime:true, bgWhen:[{ need:'dunmor_lit_brochtop', bg:'dunmor_brochtop_lit', noTime:true }], exits:{ left:'bardsstep' },
        /* ══ D 圓塔頂（天賦者：玩家普攻 +20%，卡上的 Ganymede）══ 結算怪。 */
        acts:[{ flag:'dunmor_lit_brochtop', need:'dm_gate_done', storyBattle:true, sides:DM_SIDES, lines:[
          { battle:'dm_brochtop' },
          ...dmLight('brochtop'),
        ] }],
      },
      bogoffer:     { bg:'dunmor_bogoffer', name:'羅賽爾廢城　沼澤獻祭處', noTime:true, exits:{ down:'lakeshore' } },
      stonerow:     { bg:'dunmor_stonerow', name:'羅賽爾廢城　立石列', noTime:true, exits:{ up:'dolmen', right:'oakgrove' } },
      oakgrove:     { bg:'dunmor_oakgrove', name:'羅賽爾廢城　橡樹林', noTime:true, exits:{ up:'nemeton', left:'stonerow', right:'druidhouse' } },
      druidhouse:   { bg:'dunmor_druidhouse', name:'羅賽爾廢城　德魯伊居所', noTime:true, exits:{ left:'oakgrove', down:'innergate' } },
      henge:        { bg:'dunmor_henge', name:'羅賽爾廢城　石環', noTime:true, exits:{ up:'sacredway', right:'brochbase', down:'lawstone' } },
      brochbase:    { bg:'dunmor_brochbase', name:'羅賽爾廢城　圓塔基座', noTime:true, exits:{ up:'bardsstep', left:'henge' } },
      boglane:      { bg:'dunmor_boglane', name:'羅賽爾廢城　泥沼小徑', noTime:true, exits:{ right:'lakeshore', down:'treasury' } },
      lakeshore:    { bg:'dunmor_lakeshore', name:'羅賽爾廢城　湖岸', noTime:true, exits:{ up:'bogoffer', left:'boglane', right:'cairn', down:'crannog' },
        /* ══ B 積石塚的前一格（ver -1858）══ 半透明的賽西莉背影（中景層 `cgBackAlpha`），諾薇兒追上去 →
           強制移動到積石塚（段落的 `goto:'cairn'`；同圖內直接寫格名，`@圖:格` 會走換圖那一道讀取頁），那一格接著演。 */
        acts:[{ flag:'dm_cairn_call', need:'dm_gate_done', goto:'cairn', sides:DM_SIDES, lines:[
          { speaker:'NARRATION', text:'', cgBack:'resources/si/cecilie_si_back.webp', cgBackFit:'contain', cgBackAlpha:0.45, auto:1600 },
          nou('shock2','那……那是！'),
          { speaker:'NARRATION', text:'', se:'se_stepsbig', cgBack:null, auto:900 },   // ver -1871（Ray）：遺蹟內改用 se_stepsbig
          sor('surprise','喂！'),
        ] }],
      },
      cairn:        { bg:'dunmor_cairn', name:'羅賽爾廢城　積石塚', noTime:true, bgWhen:[{ need:'dunmor_lit_cairn', bg:'dunmor_cairn_lit', noTime:true }], exits:{ left:'lakeshore' },
        /* ══ B 積石塚（沉默等待者：玩家普攻 −30%，卡上的 Ganymede）══ 結算怪（sessionEnd）。 */
        acts:[{ flag:'dunmor_lit_cairn', need:'dm_cairn_call', storyBattle:true, sides:DM_SIDES, lines:[
          sor('upset','別突然一個人跑那麼快啊！還有安雅在呢！'),
          { speaker:'PLAYER', blank:true },
          nou('shock','嗯！我也有看到！'),
          ren('curious','你們到底是看到什麼……'),
          { speaker:'NARRATION', text:'', cgBack:'resources/enemy/phamtoms/ph_silent_waiter.webp', cgBackAs:'ph_silent_waiter', cgBackRise:true, auto:1300 },   // 【沉默等待者降臨】
          nou('scare2','！！'),
          { battle:'dm_cairn' },
          Object.assign(nou('sad','這個地方……果然很奇怪……'), { cgBack:null }),
          nou('sadnoeye','可惡！'),
          any('nervous','諾……諾薇兒？'),
          nou('sadsmile','對不起……我沒事。'),
          ...dmLight('cairn'),
        ] }],
      },
      ossuary:      { bg:'dunmor_ossuary', name:'羅賽爾廢城　骨龕', noTime:true, bgWhen:[{ need:'dunmor_lit_ossuary', bg:'dunmor_ossuary_lit', noTime:true }], exits:{ down:'cistgrave' },
        /* ══ A 骨龕（慈愛的殘像：玩家點錯／受擊／超時 → 敵回血 10%，卡上的 healOnFault）══ 結算怪。 */
        acts:[{ flag:'dunmor_lit_ossuary', need:'dm_gate_done', storyBattle:true, sides:DM_SIDES, lines:[
          { battle:'dm_ossuary' },
          nou('desperate',''),
          ren('worry','諾薇兒？'),
          nou('sad','我……我沒事……'),
          ren('talkserious','剛剛那個，難道……'),
          nou('sadnoeye','絕對……不是。'),
          ren('sad','……'),
          ...dmLight('ossuary'),
        ] }],
      },
      fogou:        { bg:'dunmor_fogou', name:'羅賽爾廢城　石砌暗道', noTime:true, exits:{ right:'innerditch', down:'souterrain' } },
      innerditch:   { bg:'dunmor_innerditch', name:'羅賽爾廢城　內壕', noTime:true, exits:{ left:'fogou', right:'innergate', down:'potters' } },
      innergate:    { bg:'dunmor_innergate', name:'羅賽爾廢城　內壘門', noTime:true, exits:{ up:'druidhouse', left:'innerditch', down:'boarstone' } },
      lawstone:     { bg:'dunmor_lawstone', name:'羅賽爾廢城　律法石', noTime:true, exits:{ up:'henge', right:'hallcourt' } },
      hallcourt:    { bg:'dunmor_hallcourt', name:'羅賽爾廢城　王廳中庭', noTime:true, exits:{ left:'lawstone', down:'kingshall' } },
      treasury:     { bg:'dunmor_treasury', name:'羅賽爾廢城　頸環寶庫', noTime:true, exits:{ up:'boglane', down:'chariotshed' } },
      crannog:      { bg:'dunmor_crannog', name:'羅賽爾廢城　湖上木屋', noTime:true, exits:{ up:'lakeshore' } },
      cistgrave:    { bg:'dunmor_cistgrave', name:'羅賽爾廢城　石棺墓', noTime:true, rest:true, noWild:true, exits:{ up:'ossuary', right:'souterrain' } },
      souterrain:   { bg:'dunmor_souterrain', name:'羅賽爾廢城　地下甬道口', noTime:true, exits:{ up:'fogou', left:'cistgrave', down:'weaverhut' } },
      potters:      { bg:'dunmor_potters', name:'羅賽爾廢城　陶匠巷', noTime:true, exits:{ up:'innerditch', right:'boarstone', down:'roundring' } },
      boarstone:    { bg:'dunmor_boarstone', name:'羅賽爾廢城　野豬石', noTime:true, exits:{ up:'innergate', left:'potters', right:'marketcross' } },
      marketcross:  { bg:'dunmor_marketcross', name:'羅賽爾廢城　市集十字', noTime:true, exits:{ left:'boarstone', down:'mainstreet' } },
      kingshall:    { bg:'dunmor_kingshall', name:'羅賽爾廢城　王廳廢墟', noTime:true, exits:{ up:'hallcourt', right:'chariotshed', down:'smithy' } },
      chariotshed:  { bg:'dunmor_chariotshed', name:'羅賽爾廢城　戰車棚', noTime:true, rest:true, noWild:true, exits:{ up:'treasury', left:'kingshall' } },
      weaverhut:    { bg:'dunmor_weaverhut', name:'羅賽爾廢城　織工圓屋', noTime:true, exits:{ up:'souterrain', right:'roundring' } },
      roundring:    { bg:'dunmor_roundring', name:'羅賽爾廢城　圓屋環', noTime:true, exits:{ up:'potters', left:'weaverhut', right:'wellsq' } },
      wellsq:       { bg:'dunmor_wellsq', name:'羅賽爾廢城　聖井廣場', noTime:true, exits:{ left:'roundring' } },
      mainstreet:   { bg:'dunmor_mainstreet', name:'羅賽爾廢城　石板主街', noTime:true, exits:{ up:'marketcross', right:'smithy', down:'gatecourt' } },
      smithy:       { bg:'dunmor_smithy', name:'羅賽爾廢城　鐵匠爐', noTime:true, exits:{ up:'kingshall', left:'mainstreet', right:'kilnyard' } },
      kilnyard:     { bg:'dunmor_kilnyard', name:'羅賽爾廢城　陶窯場', noTime:true, exits:{ left:'smithy', down:'tannery' } },
      oghamrow:     { bg:'dunmor_oghamrow', name:'羅賽爾廢城　歐甘石列', noTime:true, exits:{ right:'gatecourt', down:'ditchW' } },
      gatecourt:    { bg:'dunmor_gatecourt', name:'羅賽爾廢城　門內廣場', noTime:true, exits:{ up:'mainstreet', left:'oghamrow', right:'granary' } },
      granary:      { bg:'dunmor_granary', name:'羅賽爾廢城　穀倉遺址', noTime:true, exits:{ left:'gatecourt', down:'ditchE' } },
      tannery:      { bg:'dunmor_tannery', name:'羅賽爾廢城　鞣皮坊', noTime:true, exits:{ up:'kilnyard' } },
      ditchW:       { bg:'dunmor_ditchw', name:'羅賽爾廢城　西壕', noTime:true, exits:{ up:'oghamrow', right:'southgate', down:'rampartW' } },
      southgate:    { bg:'dunmor_southgate', name:'羅賽爾廢城　南壘門', noTime:true, exits:{ left:'ditchW', right:'ditchE', down:'causeway' },
        /* ══ 進入遺蹟（ver -1858）══ 娜塔莉的幻影（逝去的守護者）。⚠ 劇情戰（`storyBattle`）：打輸回檔。 */
        acts:[{ flag:'dm_gate_done', need:'dm_arrive', storyBattle:true, sides:DM_SIDES, lines:[
          nou('cringe','感覺好奇怪……'),
          sor('watch','是啊，簡直就像前一秒還有人似地……'),
          { speaker:'NARRATION', text:'', se:'se_nightmare_hp', auto:1100 },   // ver -1859 Ray：稿上的 se_stepslow 改用夢魘娜塔莉第一次出場的吼聲
          any('scare',''),
          ren('scarejump','！！！！！'),
          any('terrify','欸……？'),
          any('terrify','娜塔……莉？'),
          { battle:'dm_southgate' },
          any('desperate','哈——哈——'),
          sor('panic','那是什麼啊！真的有幽靈啊！'),
          ren('meltdown','特定人物形象的禍魘……'),
          ren('intense','羅賽爾廢城……封印的記憶之都……'),
          nou('help','安雅？妳還好嗎？'),
          any('desperate','哈——哈——'),
          any('desperate','那不是娜塔莉……'),
          any('desperate','那不是娜塔莉那不是娜塔莉那不是娜塔莉那不是娜塔莉……！'),
          nou('help','安雅……'),
          { speaker:'PLAYER', blank:true },
          ren('talkserious','我也是這麼想的。'),
          ren('think','這個遺蹟，可能會比想像中棘手……'),
        ] }],
      },
      ditchE:       { bg:'dunmor_ditche', name:'羅賽爾廢城　東壕', noTime:true, exits:{ up:'granary', left:'southgate', down:'rampartE' } },
      watchW:       { bg:'dunmor_watchw', name:'羅賽爾廢城　西望樓', noTime:true, exits:{ right:'rampartW' } },
      rampartW:     { bg:'dunmor_rampartw', name:'羅賽爾廢城　西壘牆', noTime:true, exits:{ up:'ditchW', left:'watchW' } },
      causeway:     { bg:'dunmor_causeway', name:'羅賽爾廢城　堤道', noTime:true, noWild:true, sail:{}, exits:{ up:'southgate' },
        /* ══ 進入廢城（ver -1858）══ 天空的顏色：索菈娜看到的是「普通的」，只有她看不出來。
           【派生】非黃昏才多那一句（`skipBand`）；她的回答依時段換（`onlyBand`，`'Night'`＝夜晚與深夜）。 */
        acts:[{ flag:'dm_arrive', sides:DM_SIDES, lines:[
          nou('scare','這裡的天空……'),
          ren('watch','令人不安的顏色呢。'),
          any('scare',''),
          sor('confuse','天空？天空怎麼了？'),
          nou('cringe','索菈娜小姐不覺得天空的顏色……有點嚇人嗎？'),
          nou('cringe','如果是黃昏也就算了，這個時間……', { skipBand:'Dusk' }),
          sor('talk','不就是平常的天空嗎？'),
          ren('think','……'),
          ren('talkwork','索菈娜小姐看到的天空……是什麼顏色的？'),
          sor('think','就……'),
          sor('talk','藍色的啊。',   { onlyBand:'Day' }),
          sor('talk','普通的黃昏啊。', { onlyBand:'Dusk' }),
          sor('talk','普通的清晨啊。', { onlyBand:'Dawn' }),
          sor('talk','普通的夜空啊。', { onlyBand:'Night' }),
          ren('think','……'),
          ren('talkserious','我們到底是……從什麼時候開始發現天空的顏色不對勁呢？'),
          nou('shock','對耶！在船上的時候明明還……'),
          ren('ask','安雅小姐覺得呢？'),
          any('nervous','我……不知道……'),
          any('point','但是，那裡面有東西。'),
          ren('determine','那就只能一探究竟了呢。'),
        ] }],
      },
      rampartE:     { bg:'dunmor_ramparte', name:'羅賽爾廢城　東壘牆', noTime:true, exits:{ up:'ditchE', right:'watchE' } },
      watchE:       { bg:'dunmor_watche', name:'羅賽爾廢城　東望樓', noTime:true, exits:{ left:'rampartE' } },
    },
  },

  belisar: {
    name: '貝利薩爾遺址',
    storyStages:[9,null],   // ver -1739 章節窗：窗外這座城的劇情一律不觸發（modules/town.js 的 storyWindow）
    entry: 'entrance',
    /* 古城的曲子（ver -1350，Ray 交件 `PerituneMaterial_Numina_loop`）。
       ⚠ 它原本**沒有 `bgm`** ＝ 進去沿用上一個畫面的曲子（同伊甸古墓）。
       ⚠ 追擊戰開始之後換 `gothic`（戰鬥卡的 `bgmAfter`），那是腳本那一批的事。 */
    bgm: 'numina',
    /* ══⚠⚠⚠ **踏進古城不會早於 17:00**（ver -1447，Ray：「確保玩家踏入古城前就把
       時間磨到至少 17:00」）══ 古道那邊的 `stepMin:30` 只保證「預期」六小時，
       **直直走只要 3 小時** —— 所以真正的保證在這裡：進這張圖的那一刻，
       時鐘若還沒到 17:00 就推到 17:00。
       ⚠ 走 `clock.advanceToHour`（**只往前推、過了就不動**，時鐘不倒轉）——
         夜襲那一趟是搭船來的，那時早就過 17:00，這一格是 no-op。
       ⚠ 寫在**資料**上（鐵律 1），判定只有 `town.open` 一處（鐵律 7/8）。 */
    arriveNotBefore: 17,
    /* ══⚠⚠ **那一夜的三段曲子**（ver -1398 Ray 交辦、-1420 才真的接上）══
       Ray：「遭遇／追擊戰 bgm（播到王座戰結束為止）Gothic_Dark／遭遇龍之前
       古城固有 bgm Numina／王座戰結束後用 crisis 直到登船」。
       ⚠⚠ -1398 只寫在**腳本的那一拍**上，而走一步就被 `townBgm()` 打回 `numina`
         —— 那就是 Ray 回報的「追擊戰期間不會換音樂」。現在寫成**狀態**（見 townBgm）。
       ⚠ **由上往下取第一個成立的**：crisis 那一條要在 gothic 上面，
         不然王座戰打完之後還是會被 gothic 接住。
       ⚠ 「直到登船」＝`bl_sky_hunt`（上船追那一拍插的旗）—— 之後人就在飛行頁了，
         那一頁有自己的音樂。 */
    bgmWhen: [
      { need:'bl_night_throne', until:'bl_sky_hunt', bgm:'crisis' },
      /* ⚠⚠ ver -1424（Ray：「進入古城在遇到龍之前都先播古城自己的 bgm」）：
         門由 `ep_bel_altar`（祭壇首戰）改成 **`bl_chase1`（那一夜第一次撞見牠）**。
         首戰那一支是**白天那一趟**插的 —— 拿它當門的話，晚上一走進古城就直接是
         gothic，而 Ray 要的是「**遇到龍之前**」都放古城自己的 `numina`。
         ⚠ 第一次追擊戰**本身**照樣是 gothic：戰鬥卡自己寫了 `bgm:'bgm_gothic'`。 */
      { need:'bl_chase1',       until:'bl_night_throne', bgm:'gothic' },
    ],
    /* ══⚠⚠⚠ **初入探索的三段提示**（ver -1397，Ray 交稿）══════════════════════
       「初入探索超過 3 格還沒踩到祭壇，索菈娜會說『這裡太安靜了』；超過 6 格諾薇兒
         說『這麼空的城，感覺好奇怪』；超過 10 格安雅跳出提示『好像……是在那個
         方向』然後開小地圖，蕾娜在地圖上說『那就往那邊去看看吧』」

       **做成閘門而不是另一套計步**（鐵律 8）：`afterMoves` 那一整套條件本來就在
       `stageGate()` 裡 —— 這一版只是讓「沒有 `goto` 的閘門」可以原地講一段
       （見 `modules/town.js` 的 `clockGate`）。
       ⚠⚠ **起算點是 `ep_bel_enter`**（走進古城那一段演完）：`afterMoves` 算的是
         「這個閘門**變成可觸發之後**又走了幾步」，所以 3／6／10 正好是 Ray 說的
         「初入探索超過 N 格」。
         ⚠ 計數是**這一趟進圖的記憶體變數**（`gateMoves`），離圖再回來重算 ——
           那正合「初入」的語意。
       ⚠⚠ **`skipIf:'ep_bel_altar'` ＝踩到祭壇就全部退休**（同 acts 的 `until`）：
         不給終點的話，祭壇那一段演完、撤離的路上還會冒出「這裡太安靜了」。
       ⚠ 三道各有自己的 `flag`（演過就不再演），而且**由上往下取第一個成立的** ——
         所以一次只會講一段，10 格那一道不會與 6 格那一道疊在一起。
       ⚠ `map:true` ＝**那一拍攤開小地圖**（演出模式，不吃點擊；見 story.js）。
         蕾娜那一句就疊在地圖上，段落講完地圖自己收。 */
    gates:[
      /* ⚠⚠ ver -1434：**3 格那一道（索「這裡太安靜了」）已整段移到「初入前廳」那一拍**
         （Ray 指定）—— 它是走進去的第一印象，不是走了三格之後才想起來的事。
         ⚠ 移走的是**那一句**，不是那個機制：6／10 格那兩道照舊。 */
      { flag:'bel_hint2', need:'ep_bel_enter', skipIf:'ep_bel_altar', afterMoves:6,
        sides:{ RENNA:'L' }, lines:[
          nou('cringe','這麼空的城，感覺好奇怪。'),
          /* ⚠ 稿上寫 `think`，蕾娜那一族的鍵是 **`thinking`**（同一張圖）。 */
          ren('think','確實……永夜之後這種地方最容易聚集禍魘，為什麼……'),
          sor('tire','啊——真無聊。'),
        ] },
      { flag:'bel_hint3', need:'ep_bel_enter', skipIf:'ep_bel_altar', afterMoves:10,
        sides:{ RENNA:'L' }, lines:[
          any('point','好像……是在那個方向。'),
          Object.assign(ren('talkwork','那就往那邊去看看吧。'), { map:true }),
        ] },
    ],
    /* 「來過這張圖了」（ver -1188）：三座遺蹟的順序是玩家自己挑的，
       「先去了哪一座」是分歧的條件（見 `tomb.gate` 那一段）。誰插＝進圖、誰拔＝沒有人。 */
    visitFlag: 'belisar_seen',
    storyExplore: true,   // 不是城：女角不排外出行程（§6.5.4.2）
    wilderness: true,     // 野外的路沒有門可以關（19:00 全域打烊不罩）
    stepMin: 10,          // 遺蹟那一級（ver -917）
    /* ⚠⚠⚠ **王座徘徊者被擊敗之前，這座城一隻野怪都沒有**（ver -1399，Ray 指定）。
       `bl_night_sky` ＝空中戰打完那一拍插的旗（`DRAGON_LINES.throne` 最後一句）——
       那才是「牠死了」。⚠ 這座城**現在還沒有 `wildSpawn`**（怪的名單還沒給），
       所以這一行目前是**先立規矩**：名單一到就自動照這條走，不會有人忘記補。 */
    wildFrom: 'bl_night_sky',
    /* ══⚠⚠⚠ **追趕開始前，牠絕不出現在王座那一區**（ver -1425，Ray 指定）══
       > 「在追趕開始前龍絕不出現在獅階、謁見廳、王座廳、寶冠、聖物等房間」

       那一區正是**最後要把牠逼進去的地方** —— 還在找的階段就撞見牠，等於把
       「往死胡同逼」那一段的意義先用掉了。
       ⚠⚠ **只管刷新那一段**（`bl_dragon_seen` 之前）：追趕開始之後牠**本來就要**
         往那裡跑，王座廳更是決戰的那一格 —— 那時這張表不適用（判定見 `dragonActDue`）。
       ⚠ 獅階本來就被 `noWild` 擋著（它是安全區），列在這裡是**把 Ray 的話寫全**：
         日後那一格的 `noWild` 若因別的理由拿掉，這一條仍然守得住。 */
    dragonKeepOut: ['dragstair','antecham','throne','crown','offering'],
    /* ══⚠⚠ **龍踩到謁見前廳就往王座廳跑**（ver -1437，Ray 指定）══
       `dragonFunnel:{ <那一格>: <下一格> }` —— 牠**停在**那一格之後，
       下一次移動不再照「往玩家來的方向跑」，而是直接進目標那一格。
       ⚠ 這是**漏斗不是自動追蹤**：-1433 取消的是「超過五場就自己一路走向王座之間」
         （Ray：「讓玩家把他往那個方向趕」）—— 這一條只管**最後一步**：
         被逼到謁見前廳＝已經到死胡同口，再跑就是進王座廳。兩者不衝突。
       ⚠ 資料寫在城上（鐵律 1）：程式端一個格名都不寫死。 */
    /* ══⚠⚠ **漏斗：站在這一格，下一步就是定死的**（ver -1437／-1454，Ray：
       「龍的移動行為只要踩到謁見前廳就會往王座廳跑」「讓龍只要踩到甲冑廊就必往
       獅階走」）══ 判定只有 `modules/town.js` 的 `dragonFleeStep` 一處（鐵律 8）。
       ⚠⚠ **獅階是 `noWild` 的安全區**，龍停在那裡玩家踩不到（打不起來）⇒ 引擎會
         照「經過了不停留」把牠**穿過去**，落在**謁見前廳**；而那一格又接著這張表的
         第二條 ⇒ 甲冑廊打完一場 → 謁見前廳，再打一場 → 王座廳。
         那正是「把牠往那個方向逼」的路。 */
    dragonFunnel: { guardhall:'dragstair', antecham:'throne' },
    /* ══⚠⚠ **安雅指完方向，祭壇在小地圖上亮起（但不給地名）**（ver -1412，Ray 交辦）══
       `bel_hint3` ＝安雅那一段（初入探索走了 10 格還沒踩到祭壇）演完立的旗；
       `until:'ep_bel_altar'` ＝踩到祭壇就收掉（同三段提示的 `skipIf`：
       到了目的地還指著它只是髒）。
       ⚠⚠ **不給地名是刻意的**（Ray 指定，也與紅點同一條規矩）：霧照樣蓋著那一格的
         速寫與草書名 —— 玩家看得到「在那個方向」，那一帶長什麼樣還是要自己走過去。
       ⚠ 判定是**一支通用的** `hintNode()`（`modules/town.js`）：這裡只說「指哪一格、
         什麼時候開始指、什麼時候不指了」，不寫死是貝利薩爾（鐵律 1）。 */
    mapHint: { node:'altar', need:'bel_hint3', until:'ep_bel_altar' },
    /* ══ 小地圖（ver -1395，美術交件）══════════════════════════════════════
       38 格全部有點（38 顆點全部有格，實測對得上）。這張圖是紅點（王座徘徊者）的舞台
       —— ver -1390 那顆點做好的時候這張圖還沒交，所以一直看不到。
       ⚠⚠ 座標**照抄** `resources/map/_spots_belisar.json`（`tools/map_layout.py` 從
         `script/town.js` 的連線算出來的那一份）—— 一個數字都不要用眼睛估：
         圖上那顆點與這裡的數字是**同一次算出來的**，才不會走鐘（憲法 §6.5.4.4）。
       ⚠ 這張**有迷霧**（城上沒寫 `mist:0`）：沒走到的格子蓋在整片黑霧底下，
         走過的地方才化開（ver -1392）；全部踩過霧就整片撤掉（ver -1393）。
       ⚠⚠⚠ **ver -1450：美術改成 2400×2600 的「直式大張」重交**（Ray：「古城圖太小
         上字以後糊成一團　不用限定橫幅　長幅也可，保持相對關係把間距拉大」）——
         **37 個點又全部移位**，這一組照新的 `_spots_belisar.json` 抄。
         ⚠⚠ **長寬比從 1536×1024（橫）變成 2400×2600（直）** ⇒ `.tm-frame` 那個
           寫死的 `aspect-ratio:1536/1024` **不能再用**：現在由 JS 讀
           `naturalWidth/naturalHeight` 寫成 inline（鐵律 7：比例的真相是那張圖本身，
           不是 CSS 裡抄的一份）。日後任何一張地圖換方向都自動對。
       ⚠⚠ ver -1441 那一版（美術照 `reference/_topology.pdf`）
         —— 整張紙改成**格線版面**（欄距 0.1114、列距 0.1031），**37 個點全部移位**，
         這一組照新的 `resources/map/_spots_belisar.json` 抄（一個數字都沒有用眼睛估）。
       ⚠⚠ **接上去之前驗過一次**（照 §6.5.4.3／憲法 -907 的規矩）：46 條邊裡
         **43 條的方向與版面完全一致**（`left` 的鄰居真的畫在左邊），
         剩下 3 條是 Ray 圖上**刻意轉折的 L 形**，兩端各走轉折的第一段 ——
         `starroom.left↔forge.up`／`stairwell.down↔stephall.left`／
         `dragonrace.down↔waterjail.right`。**那不是斜線，是兩段正交線。**
       ⚠⚠⚠ **`?v=` 是必要的，不是裝飾**（§5 ver -650）：這是**同名覆蓋** ——
         不跳版的話瀏覽器照樣拿舊的那一張，而**畫面上不會有任何錯誤訊息**，
         症狀只是「點跟圖對不上」（下沉中庭還畫在紙上的那一版）。
         ⚠ 背景走 `ASSET_VER` 是因為檔名是組出來的；小地圖的路徑是**手寫字串**，
           所以直接把 `?v=` 打進去（同 `sfx_saint` 的作法）。 */
    map: {
      img: 'resources/map/map_belisar.webp?v=aa8a8214',
      spots: {
        altar:[0.7407, 0.8431], antecham:[0.3979, 0.1719], bellroom:[0.1693, 0.7312],
        bonerack:[0.5121, 0.3956], cages:[0.7407, 0.3956], candlewalk:[0.2836, 0.6194],
        capstan:[0.6264, 0.5075], crown:[0.2836, 0.0600], culvert:[0.7407, 0.2837],
        dragonrace:[0.8550, 0.3956], dragstair:[0.3979, 0.2837], draincliff:[0.8550, 0.2837],
        drywell:[0.0550, 0.3956], entrance:[0.6264, 0.9550], floodway:[0.7407, 0.7312],
        forge:[0.1693, 0.3956], foyer:[0.6264, 0.8431], greathall:[0.3979, 0.5075],
        guardhall:[0.3979, 0.3956], incense:[0.2836, 0.2837], lamphall:[0.2836, 0.5075],
        mirrorpool:[0.7407, 0.6194], mirrorway:[0.2836, 0.7312], muralwalk:[0.1693, 0.5075],
        offering:[0.5121, 0.0600], oldtomb:[0.5121, 0.5075], ossuary:[0.6264, 0.2837],
        pillars:[0.6264, 0.6194], rooffall:[0.0550, 0.5075], stairwell:[0.5121, 0.6194],
        starroom:[0.2836, 0.1719], stelae:[0.5121, 0.2837], stephall:[0.6264, 0.7312],
        throne:[0.3979, 0.0600], trihall:[0.2836, 0.3956], wardtomb:[0.5121, 0.1719],
        waterjail:[0.7407, 0.5075],
      },
    },
    nodes: {
      throne:    { bg:'belisar_thronehall', name:'貝利薩爾遺址　王座廳', exits:{ right:'offering', down:'antecham', left:'crown' } },
      crown:     { bg:'belisar_crownroom', name:'貝利薩爾遺址　寶冠室', noTime:true, exits:{ right:'throne' } },
      antecham:  { bg:'belisar_antechamber', name:'貝利薩爾遺址　謁見前廳', noTime:true, exits:{ up:'throne', right:'wardtomb', down:'dragstair' } },
      offering:  { bg:'belisar_relicroom', name:'貝利薩爾遺址　聖物室', exits:{ down:'wardtomb', left:'throne' } },
      /* ══⚠⚠⚠ **初踩獅階：把牠往這個方向逼**（ver -1433，Ray：「玩家只要初踩到
         獅階，就會觸發對話，**若觸發結算，結算完再跑對話**」）══
         獅階是**安全區**（`rest:true`）⇒ 帶著帳走進來會先閉棺結算。
         ⚠⚠ ~~`afterSettle:true`~~ **ver -1574 起是全域預設**（Ray：「安全點處如果有劇情
           先跑結算再跑劇情 這是全域規則」）—— 這一格留著它不會壞（結果一樣），
           但**不要再新增**。原本的意思是：這一格要結算的話，結算完再演我
           （見 `modules/town.js` 的 `runArrival`）。它是**逐段宣告**不是全域換順序：
           其餘六個「安全區＋acts」的格子（夏爾森林兩格、木雅克兩格、古道溪谷口）
           照舊是先講話 —— 那幾段是劇情，先被一頁戰績打斷讀起來是斷的。
         ⚠ `need:'bl_dragon_seen'` ＝**開圖之後**（索菈娜「交給我！」那一拍插的旗）。
           這是我的判讀：那兩句講的是「往這個方向逼」，而「往哪裡逼」要看得見牠
           才成立。白天那一趟踩過獅階不會用掉這一次（`need` 不成立＝不演也不記）。 */
      dragstair: { bg:'belisar_lionstair', name:'貝利薩爾遺址　獅階', noTime:true, noWild:true, rest:true, exits:{ up:'antecham', down:'guardhall' },
        /* ⚠ `until:'bl_throne_known'`（ver -1484）＝**開圖那一刻她就已經知道王座
           那一區在哪**（踩過獅階／謁見／王座任一格）⇒ 這一段「把牠往這個方向逼」
           的指路就不必再演了（Ray 指定）。旗是開圖那一拍插的，見 `chase` ④。
           ⚠ `until` 與 `flag` 是兩件事：`flag` ＝這一段演過了（自己記），
             `until` ＝別的條件成立了（別人記）—— 兩個都會讓這一段不演。 */
        acts:[ { flag:'bl_night_lionstair', need:'bl_dragon_seen', until:'bl_throne_known',
                 afterSettle:true, sides:{ RENNA:'L' }, lines:[
          ren('command','把牠往這個方向逼！'),
          sor('battlecry','瞭解！'),
        ] } ] },
      starroom:  { bg:'belisar_orrery', name:'貝利薩爾遺址　星象室', exits:{ down:'incense', left:'forge' } },
      guardhall: { bg:'belisar_armourgallery', name:'貝利薩爾遺址　甲冑廊', noTime:true, exits:{ up:'dragstair', right:'bonerack', down:'greathall', left:'trihall' } },
      greathall: { bg:'belisar_greathall', name:'貝利薩爾遺址　中央大廳', exits:{ up:'guardhall', right:'oldtomb', left:'lamphall' } },
      lamphall:  { bg:'belisar_chandelierhall', name:'貝利薩爾遺址　枝燈長廊', noTime:true, exits:{ up:'trihall', right:'greathall', down:'candlewalk' } },
      ossuary:   { bg:'belisar_ossuary', name:'貝利薩爾遺址　納骨堂', noTime:true, exits:{ right:'culvert', left:'stelae' } },
      mirrorpool:{ bg:'belisar_stillpool', name:'貝利薩爾遺址　靜水池', noTime:true, exits:{ up:'waterjail', down:'floodway', left:'pillars' }, acts:[BEL_WATER_FIRST] },
      /* ⚠ 枝燈長廊↔下沉中庭是 **`up`／`down`**（ver -1159，Ray：「枝燈長廊往下沉中庭
         應該往上吧」）—— 與佈局圖上的相對位置相反（圖上中庭畫在長廊**下面**）。
         ⚠⚠ **所以小地圖的版面要跟著改**：`tools/map_layout.py` 的 belisar 版面
           （還沒建）要把 `courtyard` 畫在 `lamphall` **上方**，不然那支工具的自動
           驗證會報錯，而且小地圖會與畫面上的箭頭矛盾（憲法 ver -907／-909）。 */
      /* ══⚠⚠⚠ 中庭場景（ver -1353，Ray 交稿）══ 收尾**強制移轉回東方泊地**。
         ⚠⚠ `ep_belisar_done` ＝出航的那道 `hold` 的終點（東泊 `square.sail.hold.until`，
           兩邊註解互指）—— 這一段演完才走得掉。
         ⚠ `rest:true` 照舊（它是安全區）：那一段演完之後這一格就是安全點。 */
      /* ⚠⚠⚠ ver -1403：**`courtyard`（下沉中庭）整格移除** —— `_belisar_patch.json`
         的 `_remove`（ver -1378，Ray：「把下沉中庭拿掉」）。連帶 `lamphall.up` 與
         `rooffall.left` 兩個指向它的出口也拆掉（施工單第一節）。
         ⚠ `Belisar_SunkenCourt` 那組圖從此沒有人用（美術**先不回收**，等確定不放回來）。
         ⚠⚠ **這座城的安全區因此只剩 `foyer` 前廳一個** —— 那是施工單的設計，不是漏掉。 */
      rooffall:  { bg:'belisar_rooffall', name:'貝利薩爾遺址　崩頂坡', noWild:true, exits:{ up:'drywell', right:'muralwalk' } },
      muralwalk: { bg:'belisar_muralgallery', name:'貝利薩爾遺址　壁畫長廊', noTime:true, exits:{ up:'forge', down:'bellroom', left:'rooffall' } },
      stairwell: { bg:'belisar_spiralwell', name:'貝利薩爾遺址　旋梯井', noTime:true, noWild:true, rest:true, exits:{ up:'oldtomb', right:'pillars', down:'stephall', left:'candlewalk' } },
      pillars:   { bg:'belisar_cistern', name:'貝利薩爾遺址　千柱廳', noTime:true, exits:{ up:'capstan', right:'mirrorpool', down:'stephall', left:'stairwell' }, acts:[BEL_WATER_FIRST] },
      dragonrace:{ bg:'belisar_lionspout', name:'貝利薩爾遺址　獅口水道', noTime:true, exits:{ up:'draincliff', down:'waterjail', left:'cages' }, acts:[BEL_WATER_FIRST] },
      draincliff:{ bg:'belisar_draincliff', name:'貝利薩爾遺址　排水崖口', exits:{ down:'dragonrace', left:'culvert' } },
      incense:   { bg:'belisar_chrismroom', name:'貝利薩爾遺址　聖油室', noTime:true, exits:{ up:'starroom', down:'trihall' } },
      bellroom:  { bg:'belisar_bellroom', name:'貝利薩爾遺址　鐘室', noTime:true, exits:{ up:'muralwalk', right:'mirrorway' } },
      drywell:   { bg:'belisar_drywell', name:'貝利薩爾遺址　枯井底',   /* ver -2011：四差分接上（原圖改名 _day） */ noWild:true, exits:{ right:'forge', down:'rooffall' } },
      /* ⚠ 安全點（ver -1397，Ray：「旋梯井　獅階　武器工坊為安全點　不出怪」）——
         另外兩格（`stairwell`／`dragstair`）本來就寫了 `noWild`。 */
      forge:     { bg:'belisar_forge', name:'貝利薩爾遺址　兵器工坊', noWild:true, exits:{ up:'starroom', right:'trihall', down:'muralwalk', left:'drywell' } },
      trihall:   { bg:'belisar_triarch', name:'貝利薩爾遺址　三拱廳', noTime:true, exits:{ up:'incense', right:'guardhall', down:'lamphall', left:'forge' } },
      waterjail: { bg:'belisar_waterjail', name:'貝利薩爾遺址　水牢', noTime:true, exits:{ up:'cages', right:'dragonrace', down:'mirrorpool', left:'capstan' }, acts:[BEL_WATER_FIRST] },
      bonerack:  { bg:'belisar_sarcophagi', name:'貝利薩爾遺址　石棺廊', noTime:true, exits:{ up:'stelae', left:'guardhall' } },
      /* ⚠ ver -1437（Ray：「近衛墓室設為安全點」）：`rest:true` ＝走進去就閉棺結算
         （§6.5.4.3 的第四條結算路徑，小地圖上會多一個墨圈＋「（安全區）」）。
         ⚠ 安全點一律 `noWild`：它是這一局的收尾點，在收尾點刷怪等於「先打一場再結算」。 */
      /* ══⚠⚠⚠ **ver -1438：整張圖的 `exits` 照 Ray 的新佈局重接**
         （`reference/_topology.pdf`，Ray：「用這張圖重接古城地圖」）══
         · 方向是從那份 PDF 的**向量**讀出來的（43 段線 → 串成 40 條折線 →
           兩端各自的走向），不是用眼睛judge的 —— 960px 的點陣圖判讀過，錯到不能用。
         · 40 條邊、37 格、4 個環；四向樞紐＝兵器工坊／甲冑廊／旋梯井／階梯大廳。
         · **三條是 L 形**（`starroom↔forge`／`stairwell↔stephall`／`draincliff↔waterjail`）
           —— 兩端不相反但也不同名，不會「一直按同方向在兩格之間彈」。
         ⚠⚠⚠ **判讀的坑（-1438 第一版錯在這裡，Ray 連指三處）**：一條線常常
           **橫跨好幾格**（他把格子排成一排，線就從第一格畫到最後一格）——
           把它當成「一條邊」就會**跳過中間那幾格**，於是納骨堂變成沒有線、
           獸欄與獅口水道成了孤島。
           ⇒ 正解是**逐對判定**：兩格在網格上相鄰（同欄鄰列／同列鄰欄）、
             而且**它們之間那段空隙被線覆蓋**，才算一條邊。
           ⚠ 折線（線在空白處轉彎）另外處理：它連的是**沿途碰到的第一個格子**，
             `dragonrace↔waterjail` 就是這樣（那條垂直線同時是排水崖口→獅口水道
             那一段，再往下轉左接到水牢）。 */
      wardtomb:  { bg:'belisar_guardtomb', name:'貝利薩爾遺址　近衛墓室', noTime:true,
        rest:true, noWild:true, exits:{ up:'offering', down:'stelae', left:'antecham' } },
      culvert:   { bg:'belisar_culvert', name:'貝利薩爾遺址　暗渠', noTime:true, exits:{ right:'draincliff', down:'cages', left:'ossuary' }, acts:[BEL_WATER_FIRST] },
      mirrorway: { bg:'belisar_mirrorwalk', name:'貝利薩爾遺址　鏡廊', noTime:true, exits:{ up:'candlewalk', left:'bellroom' } },
      cages:     { bg:'belisar_cages', name:'貝利薩爾遺址　獸欄', noTime:true, exits:{ up:'culvert', right:'dragonrace', down:'waterjail' } },
      oldtomb:   { bg:'belisar_catacomb', name:'貝利薩爾遺址　地下墓道', noTime:true, exits:{ right:'capstan', down:'stairwell', left:'greathall' } },
      capstan:   { bg:'belisar_capstan', name:'貝利薩爾遺址　絞盤室', noTime:true, exits:{ right:'waterjail', down:'pillars', left:'oldtomb' } },
      candlewalk:{ bg:'belisar_candlewalk', name:'貝利薩爾遺址　燭廊', noTime:true, exits:{ up:'lamphall', right:'stairwell', down:'mirrorway' } },
      stelae:    { bg:'belisar_stelewalk', name:'貝利薩爾遺址　銘碑廊', noTime:true, exits:{ up:'wardtomb', right:'ossuary', down:'bonerack' } },
      stephall:  { bg:'belisar_stairhall', name:'貝利薩爾遺址　階梯大廳', exits:{ up:'pillars', right:'floodway', down:'foyer', left:'stairwell' } },
      floodway:  { bg:'belisar_floodway', name:'貝利薩爾遺址　積水甬道', noTime:true, exits:{ up:'mirrorpool', down:'altar', left:'stephall' }, acts:[BEL_WATER_FIRST] },
      /* ══⚠⚠ **那一夜：走進前廳**（ver -1433，Ray 交稿）══ 索菈娜聞出牠還在。
         ⚠ `need` ＝任務探索開著（同中庭那一段，旗名讀 `QUEST_LOCK`）——
           白天那一趟走進前廳不演這一段。
         ⚠ 這一格是**安全區**（`rest:true`）：帶著帳走進來會先結算 —— 那一段
           ⚠⚠ **ver -1574 起這一句作廢**：先結算後劇情已經是全域規則，
             這一格（與其餘每一個「安全區＋acts」的格子）都跟著改了。 */
      foyer:     { bg:'belisar_foyer', name:'貝利薩爾遺址　前廳',   /* ver -2011：四差分接上（原圖改名 _day） */ noWild:true, rest:true, exits:{ up:'stephall', down:'entrance' },
        /* ══⚠⚠ **初入前廳**（ver -1434，Ray 交稿）══ `ep_bel_enter` 那一段的 `goto`
           就是這一格，所以白天走進古城的那一次抵達必定演到它。
           ⚠ 安雅與諾薇兒那兩拍**只有立繪沒有台詞**（稿上就是「安：lookup／諾：shock」）
             —— 台上有人 ⇒ 點擊推進（§6.5 的 -628）。
           ⚠ 索菈娜那一句是從 `gates` 的 3 格閘門搬過來的（見那邊的說明）。
           ⚠ 排在夜襲那一段**前面**：兩段的 `need` 不同（這一段是 `ep_bel_enter`），
             而白天一定先演完，不會互相插隊。 */
        acts:[ { flag:'bl_foyer_first', need:'ep_bel_enter', sides:{ RENNA:'L' }, lines:[
          any('lookup',''),
          nou('shock',''),
          sor('ready','這裡太安靜了。'),
        ] },
          { flag:'bl_night_foyer', need:Q_HAIRPIN.flag, until:'bl_night_sky',   /* ver -3194：Q_HAIRPIN.until 延到 bl_night_done，這段抵達戲維持空戰前 */
                 sides:{ RENNA:'L' }, lines:[
          /* ⚠⚠ **先停一拍**（ver -1462，Ray：「二進古城前廳先停一拍再讓索拉娜說話」）
             —— 走進來先給一段安靜，她那句「牠在。」才是**打破安靜**的那一句；
             一進門就開口讀起來是搶拍。
             ⚠ `NARRATION` ＋ 空字串 ＝不出對話框的純演出拍；台上這時還沒有人，
               所以照吃 `auto`（§6.5 的 -628：台上有人的無台詞拍才要點擊）。 */
          { speaker:'NARRATION', text:'', auto:1200 },
          sor('guardthink','牠在。'),
          nou('surprise','妳怎麼知道？'),
          sor('guardthink','氣味、聲音、溼度、痕跡……很多東西。'),
          any('smilesneaky','小狗？'),
          sor('smile','妳呀……'),
        ] } ] },
      /* ══⚠⚠ **入口改用大中庭那一張**（ver -1377，Ray：「Belisar_GreatCourt_day
           貝利薩爾的入口改成這一張」）══
         ⚠⚠⚠ **一定要配 `noTime:true`**，而且 `bg` 要寫到 `_day` 為止 —— 因為這個地點
           **只交了一張**（`Belisar_GreatCourt_day.webp`）。不寫的話夜裡是**一片空背景，
           而且畫面上沒有任何錯誤訊息**：候選鏈的退路是沿明暗軸走的
           （`BAND_FALL.night = night→midnight→Dusk→DD`，§6.5.4 的 ver -576），
           **暗的時段不准退回白天** ⇒ 四個候選全部 404，然後連不帶時段的
           `Belisar_GreatCourt.webp` 也不存在。
         ⚠ 代價要講明：這一格**因此不再有日夜變化**（上一張 `Belisar_Exterior` 有四張）。
           另外三張（`_dawn`／`_dusk`／`_night`）交件之後，這裡改回
           `bg:'belisar_greatcourt'` **並拿掉 `noTime`** 就好 —— 一行的事。
         ⚠ `Belisar_Exterior_*` 那四張**不要退役**：`script/enemies.js` 有一張敵卡的
           戰鬥背景還在指 `Belisar_Exterior`（-1377 查過）。
         ⚠ 同批還交了 `Belisar_GreatCourt_flood_day.webp`（淹水版）——**還沒有人用**，
           那是劇情狀態的差分，等 Ray 說接在哪一拍。

         ── 以下是上一張（`Belisar_Exterior`）的紀錄，留著 ──
         ══ 入口：站在堡外抬頭看這座城（ver -1157，Ray 交件 `Belisar_Exterior`）══
         ⚠ **只飛得到的地方不掛 `sail.flag`**（ver -1154 那條）：人能站在這裡就表示
           他是飛來的，再要求 `got_ship` 在其他路徑上就是「走得進來、出不去」。
         ⚠ 入口＝遭遇戰的復活點，**不可以有戰鬥**（§6.5.2）⇒ `noWild`。
         ⚠⚠ **四時段差分已交件**（ver -1161，美術 commit 570d5be）：`_dawn/_day/_dusk/
           _night` 四張，`_dusk` 就是原本拍板的那一張。所以這一格**不寫 `noTime`**
           —— 候選鏈自己會依 `clock.band()` 去挑（§6.5.4）。
           ⚠ 實測四張的 8×8 亮度：day 133.7 ＞ dawn 103.9 ＞ dusk 81.8 ＞ night 50.5，
             而 `_dusk` 與舊的無時段那張指紋差 0.0（同一張）。
           ⚠ 不帶時段的 `Belisar_Exterior.webp` 現在**沒有人讀**了，可以退役 ——
             那是美術的檔，由他們走 `tools/recycle.sh` 收（已回報）。
           ⚠ 這是**新增不是同名覆蓋**（四個都是新檔名）⇒ 不必動 `ASSET_VER`。 */
      /* ══ ver -1384 三件一起 ══
         ① **四時段交齊了**（`_dawn/_day/_dusk/_night` 都在）⇒ `bg` 回到基底名
            `Belisar_GreatCourt`、**`noTime` 拿掉** —— 那正是 -1377 註解裡寫的
            「另外三張交件之後…一行的事」。這一格從此又有日夜變化。
         ② **改名「古城中庭」**（`_plainsroad_spec.md`：「入口那一格叫『古城中庭』」）
            —— 圖早就是低窪巨大中庭了，「外廓」那個名字與畫面對不上。
         ③ ⚠⚠ **淹水版**（ver -1384，Ray：「中庭都淹滿水的 bg 是 flood 系列」）：
            走 `bgWhen`（旗標換圖，與時段候選鏈是兩件事 —— 那一筆自己也吃時段）。
            旗用 `ep_bel_altar` ＝**祭壇那一段演完**（水就是在那一段末尾湧出來的：
            安「水！淹出來了！」）。誰插的＝那一段的 `flag`，答得出來（鐵律 9）。
            ⚠ flood 四時段也齊了，所以這一筆**不寫 `noTime`**。 */
      entrance:  { bg:'belisar_greatcourt', name:'貝利薩爾遺址　古城中庭', noWild:true,
        bgWhen:[ { need:'ep_bel_altar', bg:'belisar_greatcourt_flood' } ],
        exits:{ up:'foyer' }, sail:{},
        /* ══⚠⚠⚠ 抵達古城入口（ver -1353，Ray 交稿）══════════════════════════
           ⚠ `need:'ep_day2'` ＝東泊那個翌日的閘門演完（＝這一趟就是為了來這裡）。
           ⚠ 收尾**強制移轉到祭壇**（`goto`）：稿上是「（厚重推門聲）→ 大廳祭壇」，
             玩家不是自己走過 12 格走進去的。
           ⚠⚠ **「大廳祭壇」＝ `altar`（古代祭壇）**，不是 `greathall`（中央大廳）——
             這是我的判讀：那一格的名字就是祭壇，而稿上接著要安雅對著**裝置**發動
             能力（同木雅克的 `deepaltar`／石製遺蹟的 `altar`）。
             ⚠ 若你要的是中央大廳，改這一行的 `goto` 就好。 */
        /* ══⚠⚠⚠ ver -1402（Ray）：前兩句搬到**古道的最後一格**（溪谷口，見那裡），
           這一段從「不過倒是挺安靜的」開始；收尾**推到前廳**不是祭壇 ——
           「蕾娜『打擾了』進去以後是在前廳開始自由探索，不是直接送到祭壇」。
           ⚠⚠ 所以祭壇那一段（`ep_bel_altar`）現在是**玩家自己走到**才觸發的：
             它的 `need:'ep_bel_enter'` 不變，只是不再被 `goto` 直接送過去。
           ⚠⚠⚠ 這一段 **ver -1397 就該改了，但那一批的寫檔被同一支 script 裡
             後面一個 assert 中斷，整批沒有落地**（-1397 的 commit 訊息因此是錯的）。
             ⇒ 教訓：**一支 script 改多處時，每一處各自寫檔**；
               或至少在寫檔之後 `grep` 驗一次，不要憑 script 印的「ok」。 */
        acts:[ { flag:'ep_bel_enter', need:'ep_day2', goto:'foyer', sides:{ RENNA:'L' }, lines:[
          sor('back','不過倒是挺安靜的。還真的沒什麼魔獸。'),
          ren('upset','那麼，事不宜遲。'),
          /* （厚重推門聲）—— 走既有的門音（鐵律 8，不另找一支）。 */
          /* ⚠ `se_Kerberos_open` 不是 `se_kerb_open`（ver -1361，`script_lint` 抓到）——
             音效名查表查不到就**靜靜不播**（只印一行 console），畫面上沒有任何錯誤訊息。
             這台裝了 node 之後 lint 才跑得動，第一次跑就抓到它。 */
          Object.assign(ren('ask','打擾囉。'), { se:'se_kerberos_open' }),
        ] },
          /* ══⚠⚠⚠ **撤離**（ver -1385 由 `courtyard` 搬過來，Ray：「把 goto 與那一段
             搬到 entrance」）══════════════════════════════════════════════════
             為什麼搬：這一段第一句就是「中庭都淹滿水了……」，而**真的會淹水的是
             這一格**（`bgWhen` 的 `Belisar_GreatCourt_flood`，ver -1384）——
             原本它掛在 `courtyard`（下沉中庭，`Belisar_SunkenCourt`），台詞與畫面
             對不上。而且這一格是**出口**：撤離本來就該演在要走出去的那一格。
             ⚠ 台詞一個字都沒改，只是換一格演。
             ⚠ `need:'ep_bel_altar'` ＝祭壇那一段演完（它的 `goto` 現在就指這裡），
               所以玩家被推回來的那一次抵達就演這一段。
             ⚠ 收尾 `goto:'@eastport:square'` ＝回東泊；`ep_belisar_done` 掛在
               倒數第二拍（出航的 `hold` 讀它）。 */
          /* ══⚠⚠⚠ **那一夜的收尾：髮飾奪回來了**（ver -1388，Ray 交稿）══════════
             ⚠⚠⚠ **`renna_t4_ok` 就插在這一段的最後** —— 那是 T4 的鎖
               （`script/progress.js` 的 `{ who:'renna', need:'renna_hairpin_lost',
                until:'renna_t4_ok', maxTier:3 }`，ver -1343 就寫好了、一直沒有人插）。
               Ray：「經過此事件才能上 T4，當前沒上 T4 無所謂，數字將來上得去。」
               ⇒ 這裡**不加好感**，只是**把天花板打開**（鐵律 9：一個狀態一個擁有事件）。
             ⚠ 稿上「（以下開始回復有髮飾蕾娜立繪）」—— 無髮飾那一組還沒畫
               （Ray：「立繪先沿用」），所以這一版沒有換圖這件事，整段都是現有的立繪。
             ⚠ `need:'bl_night_sky'` ＝空中那一場打完（追逐那一段還沒接，見回覆）。
             ⚠ 排在 `ep_bel_court` **前面**：`actDue` 由上往下取第一個成立的，
               而這一段的 `need` 更晚才成立 —— 兩者不會互相搶。
             ⚠⚠⚠ **ver -1517：收尾的 `goto` 由 `@eastport:square` 改成 `@eastport:inn`**
               （Ray：「把撿完髮飾後的劇情直接接到旅店對話」）——
               旅店那一段長談（`ep_hairpin_talk`，`need:'bl_night_done'`）本來就在
               等這一支旗，只是玩家得自己從廣場走兩格（廣場→上城區→旅店）過去。
               落在旅店那一格，那一次抵達就由 `inn.acts` 接手直接演（同
               `ep_bel_court` 落在廣場的作法，鐵律 8：接戲只有「抵達那一格」這一道門）。
               ⚠ 廣場那兩段（`ep_bel_back`／`ep_arrive`）**不會因此漏掉** ——
                 它們的 `need` 在白天那一趟就成立過了，這時候早就演完插旗了。
               ⚠ **不寫 `enterAgain`**：那是給「人已經站在那一格」用的，而這一段
                 演在古城入口（跨城 `goto`），必然是真的走進旅店。 */
          { flag:'bl_night_done', need:'bl_night_sky',
            goto:'@eastport:inn', sides:{ RENNA:'L' }, lines:[
            ren('stare','真的，非常謝謝你們大家。'),
            sor('laugh','還是這樣看起來比較習慣。'),      // 稿上 laughbig（還沒有圖）
            nou('awkward',''),
            any('smileshy','太好了'),
            sor('side','不過最辛苦的是這傢伙吧。'),
            nou('shock2','全身都濕透了！'),             // 稿上 shock2（還沒有圖）
            sor('tease','誰要那隻小偷龍偏偏掉水裡呢？'),
            { speaker:'PLAYER', blank:true },
            ren('blush','……'),
            Object.assign(ren('blush','嗯，謝謝。'), { flags:['renna_t4_ok'], aff:{ renna:10 } }),   // ver -2177 Ray：髮飾事件 +10（-1813 是 +3）
          ] },
          /* ══⚠⚠⚠ **回到東泊的時刻**（ver -1396，Ray：「第一次古城首戰發生後強制
             回到東泊的時間固定在 18:00，若在觸發首戰之前玩家時間已經超過 15:00，
             則每超過一小時就在 18:00 的基礎上加一小時」）══
             `clockToday:{ hour:18, lateFrom:15 }` ——
             目標 ＝ 18 ＋ max(0, floor(現在 − 15))；規則本身在 `modules/town.js`
             的 `applyClockToday` 一支（鐵律 7／8）。
             ⚠ 「每超過一小時」是**整小時**：15:30 不加、16:00 加一。
             ⚠⚠ 它讀的是**這一段演完那一刻**的時鐘 ＝ 首戰觸發時的時鐘：中間那幾步
               （首戰後的對白、`goto:'entrance'`、這一段的對白）**一步都不推時鐘**
               —— 城鎮只有「走一步」與旅店在推，而 `forceGo` 明寫不花時間。
               ⇒ 這不是「假設」，是**這條路上沒有推時鐘的人**。
             ⚠ 排在 `goto` 之前（見 `applyClockToday` 的說明）：東泊那一次抵達
               問到的才是對的時刻。 */
          { flag:'ep_bel_court', need:'ep_bel_altar',
            clockToday:{ hour:18, lateFrom:15 },
            goto:'@eastport:square', sides:{ RENNA:'L' }, lines:[
          nou('cringe','中庭都淹滿水了……'),
          ren('lookaway','……'),
          ren('meltdown','……'),
          ren('lookawaytalk','任務……完成了，撤離吧。'),
          nou('surprise','欸？可是蕾娜小姐的髮飾……'),
          ren('lookawaytalk','不重要。連我自己都不記得從什麼時候開始戴的。'),
          ren('meltdown','……'),
          Object.assign(ren('talkwork','走吧。'), { flags:['ep_belisar_done'] }),
          sor('confuse','……'),
        ] },
          /* ══⚠⚠⚠ **那一夜：降落古城中庭**（ver -1433，Ray 交稿）══════════════
             `need` ＝任務探索開著（`Q_HAIRPIN.flag`，那一夜演完插的）⇒ 這一段
             只在**重返**那一趟演；白天那兩段的旗早就立了，不會互相插隊。
             ⚠ 旗名讀 `QUEST_LOCK`（鐵律 7）—— 不抄第二份字串。
             ⚠ **不寫 `goto`**：降下來之後玩家是自由的（那正是 -1416 把強制轉場
               拿掉的理由），這一段只是抵達的戲。
             ⚠ 「(主角空白)se_walk」那一拍 —— 他往前走了一步，她伸手；
               下一拍 `reach` 的「啊……」就是伸出去的那隻手。
             ⚠ 稿上寫 smile，而諾薇兒**沒有 `smile` 這張差分** ——
               **ver -1434 Ray 指定用 `Nouvelle_SI_bigsmileclose.webp`**（＝`bigsmileclose`）。
               -1433 我先用最接近的 `happy` 頂著，已換掉。
             ⚠ 安雅那一拍**只有立繪沒有台詞**（稿上就是「安：steady」）——
               台上有人 ⇒ 點擊推進（§6.5 的 -628）。 */
          { flag:'bl_night_land', need:Q_HAIRPIN.flag, until:'bl_night_sky',   /* ver -3194：Q_HAIRPIN.until 延到 bl_night_done，這段抵達戲維持空戰前 */
            sides:{ RENNA:'L' }, lines:atStage(10, [
          sor('tire','呼，還真的能降落！'),
          nou('cringe','不知道那隻龍還在不在……'),
          ren('meltdown','……'),
          ren('cry','我覺得還是……'),
          { speaker:'PLAYER', blank:true, se:'se_walk' },
          ren('reach','啊……'),
          nou('bigsmileclose','我們走吧。'),
          any('steady',''),
          ren('blush','好……'),
        ]) } ] },
      /* ══⚠⚠⚠ 大廳祭壇的那一場戲（ver -1353，Ray 交稿）══════════════════════
         ⚠⚠ **髮飾脫落那一拍插 `renna_hairpin_lost`** ＝ 從此蕾娜好感封頂 T3
           （`progress.affCap`；解除的是 T3 夜襲那一段的 `renna_t4_ok`，鐵律 9）。
           ⚠⚠⚠ **無髮飾的立繪還沒有**（Ray：插圖先空著，差分也還沒交）——
             旗已經插著了，圖與切換機制到了再接；現在畫面上她仍是有髮飾那一張。
             稿上「（差分無髮飾）」那幾拍因此先照一般差分演。
         ⚠ `noWild` ＝這一格不刷野怪：它是這一段戲的舞台。
         ⚠ 收尾**強制移轉到下沉中庭**（稿：「中庭場景」）。 */
      /* ⚠⚠⚠ ver -1405：`bg` 由 `Belisar_OldAltar` 改成 **`Belisar_EntryHall`** ——
         Ray 交的 `belisar_topology.pptx` 每一格上貼著該用的那張圖，這一格貼的是
         EntryHall（37 格逐張比對過，只有這一格與線上不同；另外三格只是 `_day` 變體）。
         ⚠ `Belisar_OldAltar` 從此沒有任何節點在用。
         ⚠⚠ 庫裡還有 `Belisar_EntryHallactive.webp`（點亮版）**還沒有人接** ——
           安雅感應完裝置啟動那一拍應該要換成它（走 `bgWhen` 或那一拍的 `bg`）。
           Ray 沒交代，先不接。 */
      altar:     { bg:'belisar_oldaltar', name:'貝利薩爾遺址　古代祭壇', noTime:true,
        noWild:true, exits:{ up:'floodway' },
        /* ⚠ 啟動之後再走進來就是啟動版（ver -1420）——同木雅克／瓦努努的 `bgWhen`。
           `noTime:true` ＝這張只有單張，不走時段候選鏈（不寫的話每次進來先吃四個 404）。 */
        bgWhen:[ { need:'bel_altar_on', bg:'belisar_oldaltaractive', noTime:true } ],
        /* ⚠ ver -1385：`goto` 由 `courtyard`（下沉中庭）改成 **`entrance`（古城中庭）**
           —— 撤離那一段演在**出口**、也是真的淹水的那一格（`GreatCourt_flood`）。 */
        /* ⚠⚠⚠ `storyBattle:true`（ver -1412 補）—— **這一段有戰鬥拍，沒宣告的話
           安全區旗會把整段擋掉**（`actDue`：有戰鬥 ＋ 插著 `safehouse_<圖>` → 不演），
           而且**畫面上沒有任何錯誤訊息**：走到祭壇什麼都不會發生。
           憲法 -679 早就寫著「劇情戰不受安全區旗管」—— 漏的是這一格的宣告。
           ⚠ 它與 `pullSafehouse` 是兩件事：那是特殊戰（開演前拔旗、演完插回去），
             這是「這是劇本，旗一動都不動」。 */
        acts:[ { flag:'ep_bel_altar', need:'ep_bel_enter', goto:'entrance',
                 storyBattle:true, sides:{ RENNA:'L' }, lines:[
          ren('curious','竟然這麼快就找到了。'),
          nou('cringe','好像……已經在半啟動的狀態了。'),
          ren('think','會是感應到安雅小姐的關係嗎……？'),
          sor('side','好啦小公主，到妳上場了。'),
          any('silent',''),
          { speaker:'PLAYER', blank:true },
          any('amaze','！！'),
          any('answer','說好了喔！'),
          sor('die','甜品就能搞定了喔！'),
          /* 安雅發動能力、裝置啟動 —— 走既有的感應演出（同石製遺蹟那一段，鐵律 8）。 */
          /* ⚠ `noSkip:true`（ver -1384，Ray：「安雅在對話中播感應動畫時不可點擊加速」）
             ＝那 4.4 秒的感應動畫跑完之前，點擊（與自動／加速）都不推進。
             ⚠ 它只擋點擊，`auto` 照樣把這一拍走完 —— 不會卡死（見 story.js 的說明）。 */
          { speaker:'ANYA', text:'', portrait:{ char:'ANYA', show:false },
            hide:['SORANA','RENNA','NOUVELLE','ANYA'], fx:'sense', auto:4400, noSkip:true },
          /* ══⚠⚠⚠ **祭壇 normal → active**（ver -1420，Ray：「祭壇啟動的圖沒接上」）══
             圖 `Belisar_OldAltaractive.webp` **早就交了**（`resources/background/belisar/`），
             漏的是這一拍與節點上的 `bgWhen` —— 同木雅克（`ruins_altar_on`）與
             瓦努努（`fallen_altar_on`）那兩段一模一樣的作法，這一座沒跟上。
             ⚠ 換圖落在**白光的中間**（同那兩段）：同一拍又換圖又淡白的話，
               玩家會看到背景先跳一格再變白（§6.5「換場要在全黑之下換」的同一個道理）。
             ⚠ `bg:` 不是 `bgBand:`：這張**只有單張、沒有時段差分**（同
               `Ruins_shinier_DeepAltaractive`），所以硬指定。
             ⚠ 旗與 act 的 `flag` 是**兩支**（鐵律 9）：`ep_bel_altar` 說「那一段演完了」、
               `bel_altar_on` 說「祭壇開著」—— 後者是節點 `bgWhen` 讀的那一支。
             ⚠ `keepCast` 不用寫：台上本來就被上一拍 `hide` 光了。 */
          { speaker:'NARRATION', text:'', flags:['bel_altar_on'],
            bg:'belisar_oldaltaractive', auto:1500 },
          ren('ask','好，這樣就——'),
          /* ══⚠⚠ **王座徘徊者降臨**（ver -1384，Ray：「感應完蕾娜說『好　這樣就』
             以後發生震動　背景特效王座徘徊者降臨」）══
             走**中景層** `cgBack`（ver -870 為樹靈鹿主立的那一層：立繪之下、背景之上
             的去背圖）—— 那正是「背景特效」該待的地方，不是插圖也不是敵人立繪。
             ⚠⚠⚠ **降臨用「趴著」那一張**（ver -1396，Ray：「龍出場時用的是趴著的
               立繪」）＝ `mon_dragon_throne_dormant`（-1118 定案那一組的**蟄伏**：
               「四足伏地、前身壓低、翼收在背後；像一座趴著的山。眼已經亮著」——
               `_dragon_spec.md` 的原話，全庫只有這一張是趴著的）。
               ⚠⚠ **-1343 那一句「圖用戰鬥卡那一張」因此作廢**：戰鬥卡指的是
                 `enemy_bl_dragon_throne` ＝ `mon_dragon_v1_unsealed`（v1 那一輪的
                 草稿，展翅站姿），沒有一張是趴著的。
               ⚠⚠⚠ **連帶：現在降臨與開打是兩套設計**（降臨＝ -1118 定案的
                 `throne_*`，戰鬥立繪還是 `mon_dragon_v1_*` 的三張）——
                 **這是待決，不是現況正確**：要嘛把 `config.js` 的
                 `enemy_bl_dragon_{chase,throne,sky}` 三行一起換成
                 `mon_dragon_throne_{dormant,awakened,roar}`（卡與腳本不必動），
                 要嘛降臨改回 v1。**等 Ray 一句話**（見 HANDOFF）。
             ⚠ `cgBack` 一律寫**明確路徑**（不是基底名）：它不走時段候選鏈。
             ⚠⚠ **要有人收**：這一段打完在下面那一拍 `cgBack:null`（同鹿主那一段
               的作法）—— 中景層是持續狀態，不收就一路跟到回東泊。 */
          /* ⚠ ver -1413（Ray：「龍出現的那一拍沒有播龍犼，龍縮 10%」）：
             `se` ＝深沉的獸吼（`se_monsterroardeep`，原本掛在索菈娜那一句上，
             ver -1413 移到這裡 —— **聲音要跟著牠出現的那一刻**）；
             `cgBackScale:0.9` ＝中景層縮 10%（錨腳底，見 story.js）。 */
          /* ⚠⚠ `cgBackRise:true`（ver -1414，Ray：「戰鬥中不播降臨，劇情出場時播」）
             ＝**牠在這裡降臨**：走戰鬥那一套 `enemy-rise`（同一組 CSS keyframes）
             ＋ 著地的那一圈聖光。戰鬥那一側已經不播了（`ENTRANCE_KINDS` 拿掉 `multi`）。
             ⚠ 聲音與震動就是這一拍自己的 `se`／`shake` —— 不要再播一次登場音。 */
          /* ⚠ ver -1465：`shake` → `roarBlast`（同追擊二番戰那一拍）。 */
          { speaker:'NARRATION', text:'', roarBlast:true, auto:900,
            se:'se_monsterroardeep', cgBackScale:0.9, cgBackRise:true,
            /* ⚠ ver -1420（Ray：「龍降臨上半怎麼被裁了？」）：這一層預設 `cover`
               （為鹿主訂的，主體在下半）—— 龍是滿框展翅，要 `contain` 才不會被切頭。 */
            cgBackFit:'contain',
            cgBack:'resources/enemy/mon_dragon_v1_shackled.webp?v=19baca48' },
          /* ⚠ ver -1420（Ray 指定）：被嚇到那一聲配跌倒音。 */
          Object.assign(ren('scream','呀！'), { se:'se_fall' }),
          /* ══⚠⚠⚠ **蕾娜倒地・髮飾脫落**（ver -1397，Ray 交件 `020_rennadrop`）══
             稿：「龍出現後蕾娜『呀！』之後，接插圖 020 由下往上平移；在插圖背景
             蕾娜**無立繪**『啊……』；同背景索拉娜『危險！』畫面震動，龍咆音效
             緊接崩瓦聲；回到原背景；蕾娜『不要！』開始跑劇情」。
             ⚠⚠ **`hide` 那一行是「無立繪」的作法**：插圖裡已經有她了，台上再站一個
               就是同一個人出現兩次（同祭壇那一拍感應演出的寫法）。
             ⚠⚠ **旗還是掛在「啊……」那一拍**：髮飾就是在這一刻掉的（封頂 T3）。
             ⚠ 兩個音分兩拍：`se` 一拍只有一支 —— 龍咆掛在索菈娜那一句上，
               崩瓦聲接在它後面那個演出拍（「緊接」就是這個順序）。
             ⚠ `cgNoTime` ＝這張插圖沒有時段差分（不寫的話每次演到都要先吃幾個 404，
               §6.5.4 的 -433）。
             ⚠⚠ 收圖那一拍寫 `cg:null` ＝**回到原背景**（走黑幕，那是「這張插圖
               結束了」的語氣，§6.5 的 -628）。 */
          /* ⚠ ver -1433（Ray：「龍吃了髮飾的那拍播…」）—— 這一拍就是牠**咬下去**的
             那一刻（髮飾也是在這裡掉的，旗掛在同一拍）。
             ⚠⚠ ver -1443 Ray 換成 **`se_dragonbite`**（他交了那一支）——
               `se_enemy_throneattack` 從此沒有人播，`SE_FILES` 那邊的註解已標。 */
          /* ⚠⚠ ver -1441（Ray：「蕾娜跌倒插畫**由上到下**平移，**停下後才出對話框**，
             平移結尾**不要把蕾娜的臉移出畫面**」）：
             · `cgPan:'down'` ＝由上往下（-1397 寫的是 `up`）。
             · ⚠⚠ 這張是**橫圖**（1536×1024）擺在直框裡 —— `object-position` 的 Y
               在 `cover` 之下推不動它（上下本來就滿版），所以走 transform 版
               （`style.css` 的 `.pan-v`），三個參數是**這一張圖**的：
                 `cgPanK` 放大倍率／`cgPanA` 起點／`cgPanB` 終點。
             · ⚠⚠⚠ **ver -1443 重算**（Ray：「插圖平移要讓髮飾**整個**出現在畫面內，
               蕾娜的臉移出畫面也沒辦法」）—— -1441 那組（k 1.55／18%→8%）是為了
               「結尾保住臉」訂的，代價是**髮飾右半截被切掉**。優先序換了，參數就換：
                 · `k` 由 1.55 **降到 1.25** —— ⚠⚠ 這是**橫向**的事：放大倍率越高，
                   `cover` 之下看得到的寬度越窄（390÷(709.5k)：1.55 只剩 35%、
                   1.25 有 44%）。髮飾是**橫躺**的一長條，切掉的正是右邊那幾片葉子。
                 · 終點 `-16%` ＝髮飾整條落在畫面 227~409px（**楣壓住最後 60px**，
                   所以真正看得到的是 0~413 —— 不是 0~473，這一點漏算就會把它藏進楣裡）。
                 · 起點 `9.5%` ＝圖的上緣剛好貼齊框頂（再多一點就露黑邊），臉整個在框內。
               ⚠ 兩端都是**離線合成**出來比對過的，不是調出來的。 */
          Object.assign(ren(null,'啊……'),
            { flags:['renna_hairpin_lost'], cg:'020_rennadrop', cgNoTime:true,
              cgPan:'down', cgPanK:1.25, cgPanA:'9.5%', cgPanB:'-9.5%', delay:2750,   // ver -2195：-16% 超出 k1.25 的餘裕（±10%），底部露背景
              se:'se_dragonbite',
              hide:['SORANA','RENNA','NOUVELLE','ANYA'] }),
          /* ⚠ ver -1413（Ray：「索：『危險！』的時候播破瓦聲」）——
             龍咆已經移到牠出現那一拍，這裡改成崩瓦；後面那個演出拍**不再重複**
             （原本是「龍咆緊接崩瓦」兩拍，現在兩個聲音各自落在自己該在的時刻）。 */
          Object.assign(sor(null,'危險！'), { shake:true, se:'se_brickcrush' }),
          { speaker:'NARRATION', text:'', shake:true, auto:700 },
          Object.assign(ren('reachcry','不要！'), { cg:null }),
          /* ⚠ 表情沿用 `battlecry`（ver -1384，Ray 指定）—— 原本寫 null ＝沿用上一張。 */
          sor('battlecry','妳在想什麼啊！差一點被吞掉的就是妳不是那個髮飾了！'),
          ren('shockopen','！！'),
          nou('scare','要來了！'),
          { battle:'ep_belisar_altar' },
          /* ⚠ 收掉中景層那隻龍（牠逃了）—— 不收的話牠會一路跟到回東泊。 */
          Object.assign(sor('side','哈，虛有其表！'), { cgBack:null }),
          /* ⚠ ver -1422（Ray：「喔，逃了的時候播龍吼」）—— 牠在畫面外吼那一聲。 */
    Object.assign(sor('think','喔，逃了！'), { se:'se_monsterroardeep' }),
          /* ⚠⚠ ver -1413（Ray：「逃了以後的震動要播破瓦聲跟流水聲 se_waterfall」）——
             **一拍兩個聲音**（`se` 吃陣列，ver -1413 的引擎改動）：崩塌與湧水是
             同時發生的，拆成兩拍會演成「先塌、再淹」，而下一句正是安雅喊「淹出來了」。
             ⚠⚠⚠ **`se_waterfall` 的音檔還沒交**（庫裡只有 `se_Fall`／`se_brickcrush`／
               `se_shipcrush`）—— 音效名查不到是**靜靜不播**，不會壞，但也不會響。
               檔案一進 `resources/audio/se/` 並補進 `SE_FILES` 就自動有聲音。 */
          { speaker:'NARRATION', text:'', shake:true, auto:700,
            se:['se_brickcrush','se_waterfall'] },
          any('panic','水！淹出來了！'),
          sor('ready','要出去了！站起來！'),
          ren('meltdown','……'),
        ] } ] },
    },
  },
};

[DRAGON_LINES, QUEST_LOCK, OUTING, DINE, TOWNS].forEach(trTree);   // 劇本譯文：選了別的語言才會換（i18n/scriptTr.js）
