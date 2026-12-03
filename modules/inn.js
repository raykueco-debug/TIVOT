/* ══════════════════════════════════════════════════════════════════════
   inn.js — 旅店大廳（ver -392，Ray 交稿）
   ──────────────────────────────────────────────────────────────────────
   旅店節點（`script/town.js` 的 `inn:true`）在進場對白演完之後多一層互動：

     伙伴門 ×4   亮起＝房裡有人、燈亮＝醒著、燈熄＝睡了。**敲門**有回應（單句）。
     獨自坐坐    畫面暗去再亮起，時間過兩小時 → 蕾娜回來那一幕
     回房睡覺    存檔

   ⚠ **內容全部在資料上**（`innBranch` / `innKnock` / `innRenna`），這裡只負責演（鐵律 1）。
   ⚠ 不 import `town.js`（會循環）：要用到城鎮那邊的東西一律走 `setup()` 注入。
   ⚠ 進度只有三段，由旗標推出來（`stage()`）——**不要另存一個狀態變數**：
     那個變數存檔存不到，讀檔回來就對不上（§6.9 那張清單）。
   ⚠ 頭像**不用新素材**：拿角色自己的立繪，用 `speakers.js` 量好的 `fx`
     把臉挪到框中央（鐵律 7：取景值只有那一份）。
   ══════════════════════════════════════════════════════════════════════ */

import { i18nT } from '../i18n/scriptTr.js';   // 介面字譯文（ver -1909；中文時原樣回傳）
import { asset, sfxGain } from '../config.js';   // 睡覺音（ver -430）：路徑與增益都只有 config 一份
import { SPEAKERS, faceStyle } from '../script/speakers.js';
import * as prog from '../script/progress.js';
import * as clock from '../script/clock.js';
import * as story from './story.js';
import * as save from './save.js';
import { SFX } from '../audio.js';

const $ = id => document.getElementById(id);

/* 旗標。⚠ 名字要與 `progress.newRun()` 清掉的那一組同源（flags 整組清，所以不必列名）。 */
const F_WAIT  = 'inn_wait';    // 分支二演完＝諾薇兒去休息了，玩家在等蕾娜
const F_RENNA = 'inn_renna';   // 蕾娜回來、碰到了、道過晚安
const F_MISS  = 'inn_missed';  // 過了時間才回來 → 她已經在房裡，碰不到

/* ══ 蕾娜的回店時刻（ver -395，Ray 交稿）══════════════════════════════
   「獨自坐坐會自動將時間推至 8 點；如果玩家選擇走出旅店，在 8~9 點時進去仍碰得到蕾娜，
     有碰到的話好感 +1，沒碰到的話蕾娜就已經在房內了。」
   ⚠ 8 點＝**晚上八點**（20:00）：城裡的店也是這個時間打烊，她辦完事回來剛好。
   ⚠ 所以「獨自坐坐」不是加固定時數，是**把時鐘推到 20:00**（已經過了就不動）。
   ⚠ 錯過（≥21:00 才進來）是**記旗標**的，不是每次看時鐘算 —— 隔天早上時鐘又會小於 21，
     不記的話她會「重新出現在大廳等你」。 */
const SIT_MIN    = 120;        // 「獨自坐坐」一次消磨多久（Ray：「消磨時間：2小時」）
const RENNA_BACK = 20;         // 她回到旅店的時刻
const RENNA_GONE = 21;         // 過了就回房了（碰不到）
const WAKE_HOUR  = 7;          // 「回房睡覺」推進到隔日的這個時刻（Ray 指定）
/* 這一格的起床時刻（ver -664）：節點寫 `innWake` 就用它，沒寫＝ `WAKE_HOUR`。
   ⚠ 北方泊地第三天那一段的戲排在 **08:00**，起床就該是八點 —— 不然睡醒之後
     還要在城裡走六趟才碰得到那個閘門。
   ⚠ **只有這一支在決定**（鐵律 7）：鈕上那行「到隔日 N:00」與真的推時鐘都問它。 */
function wakeHour(){ const h=node && node.innWake; return (h!=null) ? h : WAKE_HOUR; }
const AFF_MEET   = 5;          // 碰到她：好感 +5（Ray 指定 +1；ver -724 全面 ×2；ver -2133 Ray：「巧遇 +5」）
/* ══ 兩段轉場的時間（ver -430，Ray 指定）══════════════════════════════════
   ⚠⚠ 黑幕本身走 `story.veil()`（唯一那一片，鐵律 8）—— 舊版那一片
     （`#innLobby .inn-veil`）住在會被 `lock(true)` 藏起來的那一層裡，
     **從來沒有真的亮過**，所以「獨自坐坐暗去再亮起」一直只是乾等 1 秒。
   · 獨自坐坐：暗 → 停 → 亮，**合計約 3 秒**（Ray：「淡出至黑再回到原畫面，約3秒」）。
   · 回房睡覺：暗下去的長度＝**睡覺音檔的長度**（見 sleepHere），所以這裡只有
     「醒來亮回去」那一段的時間，以及音效還沒解碼完時的退路。 */
const SIT_FADE_MS = 700;       // 獨自坐坐：暗去／亮起各一段
const SIT_HOLD_MS = 1600;      // 全黑停留 → 700 + 1600 + 700 = 3.0 秒
const WAKE_FADE_MS = 450;      // 醒來：淡入回旅店（ver -433 由 900 減半）
/* 睡覺的淡出佔音檔長度的幾成（ver -433，Ray：「時間過長，減半，SE 不用改動」）。
   ⚠ 音效**照樣整支播完** —— 減的只有畫面漸暗的長度。 */
const SLEEP_FADE_RATIO = 0.5;
const SLEEP_FADE_FALLBACK = 3000;   // 拿不到音檔長度時的退路（正常不會走到，見 §6.6 預載）

/* 四個門位。⚠ **格數固定四格**（Ray：「共有四人，留出適當空間。目前只有一人」）——
   人還沒到齊，但位子要先看得出來，玩家才知道這裡以後會有誰。
   ⚠ 蕾娜那一格要等她回來才亮：她在外面辦事，門後面沒有人。
   ⚠⚠ **誰佔哪一格由城鎮傳進來**（ver -575，`st1.roster`＝`OUTING.who` 的順序，
     照 `from` 濾過）—— 這裡不再自己列一份名單（鐵律 7：她們入隊的章節只有一處在寫）。
     stage 0 的第一晚沒有 st1，走下面這份預設。 */
const DOORS0 = ['NOUVELLE', 'RENNA', null, null];
let DOORS = DOORS0.slice();
function setRoster(list){
  const r=(list && list.length) ? list.slice(0,4) : DOORS0.slice();
  while(r.length<4) r.push(null);
  DOORS=r;
}

let host = null;               // 注入進來的城鎮回呼（見 setup）
let layer = null;
let node = null;

export function setup(api){ host = api || null; }

/* ══ 進度 ══ 由旗標推出來，不另存狀態（讀檔回來才對得上）。 */
function stage(){
  if(prog.hasFlag(F_RENNA) || prog.hasFlag(F_MISS)) return 'slept';
  if(prog.hasFlag(F_WAIT))  return 'wait';
  return 'none';
}
/* 旅店的初入對白演過了沒 —— 「獨自坐坐」從那一刻起就能用（ver -401，Ray 指定）。
   ⚠ 問的是**節點自己的旗標**（`kind` 版），與 `stage()` 是兩件事：
     stage 管的是「蕾娜那條線走到哪」，這裡管的是「這個大廳開張了沒」。 */
let introFlag=null;                // 旗標名由城鎮傳進來（見 town.afterArrive）
let where=null;                    // {town,node}：這是哪座城的哪個旅店（ver -481）
/* 「還沒六點」的那個六點（ver -405）。⚠ 與**傍晚的提醒**是同一個時刻
   （`TOWNS[].evening.hour`）—— 由城鎮傳進來，不要在這裡另寫一個 18（鐵律 7）。 */
let eveningHour = 18;
/* 這一趟探索是「天黑之後才抵達這座城」嗎（ver -1658，見 `sleepOpened`）。
   ⚠ 由城鎮在 `open()` 判一次再傳進來（鐵律 7：時刻的比對只有那一處）。
   ⚠ 預設 **false** ＝安全的那一側：漏傳的下場是「照舊要等劇本開旗」，
     不是「任何一間旅店都能一鍵睡過去」（鐵律 13）。 */
let lateArrival = false;
/* 傍晚那一句的旗標（ver -427）。⚠ 規則四／五：18:00 那一格若在旅店裡成立，走的是
   下面的**分支二**（諾：「今天有點累了，我先去休息囉。」）—— 那一支演完要把
   傍晚的旗標一起記掉，否則走出去再回來又會被城鎮抓一次。名字由城鎮傳進來（鐵律 7）。 */
let eveningFlag = null;
/* Stage 1 起的房門（ver -566，由 town.afterArrive 傳進來）：
   `{ roster, inRoom(who), asleep(who), data, onInvite }` —— 四扇門是誰、誰在房內、
   敲門的台詞、約諾薇兒出門的回呼（ver -575 由「諾/蕾兩個布林」改成四人通用）。
   null＝還在 stage 0 的第一晚（走原本的劇本）。 */
let st1 = null;
/* 初見那一幕演完了沒。⚠⚠ **這一格根本沒有初見對白時算「演完」**（ver -656）：
   `introFlag` 由城鎮傳進來，**沒有 `lines` 就傳 null** —— 沒有要等的東西，
   大廳當然一開始就在。舊寫法（`introFlag && …`）會讓沒有初見戲的旅店
   （北方泊地）永遠等不到那面旗，門與鈕整組不出現（實測就是）。 */
function introDone(){ return !introFlag || prog.hasFlag(introFlag); }

/* ══ 一次性說明（遮罩＋箭頭）══════════════════════════════════════════
   ⚠ **一次性**（Ray 指定）：旗標記在 progress，看過就不再擋路。
   ⚠ 被說明的那顆要**抬到遮罩之上**（`.spot`），否則玩家看著一片暗、不知道在指什麼。
   ⚠ 一次只演一個：三個提示（坐、敲門、睡）會在不同時機到齊，排隊比疊在一起清楚。 */
const TIPS = {
  sit:   { flag:'inn_tip_sit',   sel:'[data-act="sit"]',   text:i18nT('長按一秒：坐下來消磨時間。一次過兩個小時。') },   // 「長按一秒」ver -3090（Ray：長按觸發的點都教一次）
  knock: { flag:'inn_tip_knock', sel:'.inn-door.awake, .inn-door.asleep',
           text:i18nT('敲敲伙伴的門，看看他們在做什麼。') },
  sleep: { flag:'inn_tip_sleep', sel:'[data-act="sleep"]',
           text:i18nT('長按一秒：推進時間至隔日早上七點，恢復體力並存檔。') },
  /* ══⚠⚠ **守夜那一晚，再指一次「獨自坐坐」**（ver -1511，Ray 的 Stage10-B 稿：
     「點擊睡覺提示『今晚好像不太安寧，先守著吧。』提示點擊獨自坐坐」）══
     上面那三則是**一輩子只教一次**的操作說明；這一則不是說明，是**那一夜的指路**
     —— 玩家早就學會怎麼坐了，缺的是「現在該坐」。所以它另有一支旗，
     而且用 `need`／`until` 把自己關在那一段時間裡。
     ⚠ 指的是同一顆鈕（`sel` 一樣）：那是同一個動作，不要另做一顆。 */
  watch: { flag:'ep_tip_watch', need:'ep_hairpin_talk', until:'ep_night_anya_out',
           sel:'[data-act="sit"]', text:i18nT('今晚先守著吧。　→　獨自坐坐') },
};
let guideKey=null;
function showGuide(key){
  const t=TIPS[key]; if(!t || !layer || guideKey) return;
  if(prog.hasFlag(t.flag)) return;
  /* ⚠ `need`／`until` ＝這一則只在某一段時間裡有效（ver -1511 的 `watch`）。
     不寫的那幾則行為完全不變（`undefined` 兩個條件都不成立）。 */
  if(t.need && !prog.hasFlag(t.need)) return;
  if(t.until && prog.hasFlag(t.until)) return;
  const tgt=layer.querySelector(t.sel); if(!tgt) return;
  /* ⚠ **量不到就先不要演**（ver -401 修）：被說明的那顆若還沒被 `relayout()` 擺好
     （背景還沒載完 → `bgPoint` 回 null → 鈕是隱藏的），rect 會是 0×0，
     說明文字就被算到畫面外（實測 `top:-74px`，整行看不見）。
     擺好之後 `relayout()` 會再叫一次（見那一支的收尾）。 */
  const r0=tgt.getBoundingClientRect();
  if(!r0.width || !r0.height) return;
  const g=layer.querySelector('.inn-guide'); if(!g) return;
  guideKey=key;
  /* ⚠⚠ **說明開著時，可按的東西全部留在遮罩之上**（ver -430，Ray：「教學雪鐵龍狀態下
     按鈕不作動」）。遮罩是**說明**不是**鎖** —— 它壓暗的是背景與立繪，不該把玩家
     真正要按的那幾顆一起關掉（實測：想按睡覺卻被指著坐坐的遮罩吃掉，讀起來就是壞了）。
     `.spot` 仍然只給被指的那一顆（那圈金光才是「指的是這個」的線索）。 */
  layer.classList.add('guiding');
  tgt.classList.add('spot');
  g.querySelector('.ig-text').textContent=t.text;
  /* 箭頭擺在目標的**正上方**（同雪鐵龍箭的作法）。位置問 rect，不要自己算。 */
  const st=story.stageEl(), sr=st.getBoundingClientRect(), r=tgt.getBoundingClientRect();
  const cx=r.left-sr.left+r.width/2, top=r.top-sr.top;
  const arw=g.querySelector('.ig-arrow');
  arw.style.left=cx+'px'; arw.style.top=(top-16)+'px';
  const tx=g.querySelector('.ig-text');
  tx.style.left='0px'; tx.style.right='0px'; tx.style.top=(top-74)+'px';
  g.classList.add('on');
}
/* `quiet`＝**這一下同時在做別的事**（按了某顆鈕），所以只收說明，不出音效、
   也不在這裡排下一個 —— 那個動作自己的收尾會 `refresh()`（ver -430）。
   ⚠⚠ **按下任何一顆鈕都要先叫它**：不叫的話遮罩會一直留在畫面上，其餘的鈕全被它
     吃掉，讀起來就是「按鈕不作動」（Ray 回報；實測坐坐按下去時間有走、遮罩沒收，
     之後整個大廳都按不動了）。
   ⚠ 玩家按的若不是被指的那一顆，照樣把這一則記成看過 —— 他用行動表示「知道了」，
     而說明本來就是一次性的（同 `story.openHint`「點提示本身也放行」）。 */
/* 玩家**做過**的事就不必再教（ver -430）：按下坐坐／睡覺／敲門的那一刻，把對應的
   那一則記成看過。⚠ 與 `closeGuide` 是兩件事 —— 那一支收的是「現在畫面上開著的
   那一則」，這一支記的是「他剛剛做的那一件」，兩者常常不是同一則。 */
function learnTip(key){ const t=TIPS[key]; if(t && t.flag) prog.addFlags([t.flag]); }
function closeGuide(quiet){
  if(!guideKey || !layer) return;
  const t=TIPS[guideKey];
  prog.addFlags([t.flag]);
  layer.querySelectorAll('.spot').forEach(e=>e.classList.remove('spot'));
  layer.classList.remove('guiding');
  const g=layer.querySelector('.inn-guide'); if(g) g.classList.remove('on');
  guideKey=null;
  if(quiet) return;
  try{ SFX.menuClick(); }catch(_){}
  refresh();                       // 收掉之後看看還有沒有下一個要演
}

/* ══ 版面 ══ 掛在劇情舞台上（與 `#townNav` 同一層）。 */
function ensureLayer(){
  if(layer && layer.parentNode) return layer;
  const st = story.stageEl(); if(!st) return null;
  layer = document.createElement('div'); layer.id = 'innLobby';
  layer.innerHTML =
      '<div class="inn-doors">'
    +   DOORS.map((who,i)=>
          '<button class="inn-door" type="button" data-i="'+i+'">'
        +   '<i class="inn-lamp"></i><span class="inn-face"></span>'
        +   '<b class="inn-name"></b></button>').join('')
    + '</div>'
    /* ⚠ 兩顆鈕**各自定位在背景的家具上**（ver -394）：位置由 `relayout()` 依
       `innSpots` 換算後寫 inline，所以這裡不需要一個排版用的容器。 */
    /* ⚠⚠ 兩顆鈕要**一眼看得出不是同一組**（ver -407，Ray：「兩顆都留，但擺開／改樣式」）：
       它們的份量差很多 —— 一個是消磨兩小時，一個是結束今天並存檔。
       作法是①各帶一行**時間成本**（時間是資源，按之前就該看得到代價）、
       ②睡覺那顆走實心的「主要動作」樣式、③位置拉到對角（見 script/town.js 的 innSpots）。
       ⚠ 成本那一行的字**寫在這裡**而不是資料上：它是那顆鈕的行為說明（`SIT_MIN` /
         `WAKE_HOUR` 就在這一支），不是內容 —— 改常數就要改字，放在一起才不會走鐘。 */
    +   '<button class="inn-btn" data-act="sit" type="button">'
    +     i18nT('<b>獨自坐坐</b><i>消磨 ')+(SIT_MIN/60)+i18nT(' 小時</i></button>')
    /* ⚠⚠⚠ 小睡那一晚，**這兩行字都要跟著改**（ver -1396 小字／**-1490 連大字**）：
       見 `refreshSleepLabel`。它與「到隔日 N:00・存檔」是同一顆鈕的兩種**結果**，
       而成本那一行的整個用意就是「按之前就看得到代價」—— 不改的話它在承諾一件
       不會發生的事。⚠ 這裡寫的是**一般版**（初值），小睡版由 `refresh()` 換上去。 */
    +   '<button class="inn-btn primary" data-act="sleep" type="button">'
    +     i18nT('<b>回房睡覺</b><i>到隔日 ')+wakeHour()+i18nT(':00・存檔</i></button>')
    /* ⚠ 常駐的雪鐵龍箭與說明**都撤掉了**（ver -401 撤說明、-402 撤箭，
       Ray：「說明都是一次性的」「雪鐵龍箭也都是一次性說明」）——
       箭與文字現在都只在下面 `.inn-guide` 那個一次性遮罩裡出現一次。 */
    + '<div class="inn-hint"></div>'
    /* 一次性說明（ver -401，Ray：「用遮罩跟箭頭說明…說明都是一次性的」）。
       ⚠ 遮罩壓暗全場、被說明的那顆抬到遮罩之上（`.spot`），箭頭指著它。點一下收掉。 */
    + '<div class="inn-guide"><div class="ig-arrow"><i></i><i></i></div>'
    +   i18nT('<div class="ig-text"></div><div class="ig-go">點一下繼續</div></div>');
  /* ⚠ 這一層**沒有自己的黑幕**（ver -430 移除）：暗場走 `story.veil()`。
     舊版在這裡放過一片 `.inn-veil`，但它住在 `#innLobby` 底下，而演出一開始就
     `lock(true)` 收掉導覽 → 整層 `display:none` → **那片黑幕從來沒有亮過**。
     黑幕不能住在會被收掉的那一層裡（同鐵律 8：一個動作一支實作，而且要放對地方）。 */
  st.appendChild(layer);
  /* ⚠ 這一層的每一顆都要 `stopPropagation`：舞台上還有城鎮的「點一下＝路人單句／
     按住滑動＝移動」，不擋的話按門會順便觸發那些。 */
  layer.addEventListener('pointerdown', e=>e.stopPropagation());
  /* ⚠ 每一顆都**先收說明再做事**（ver -430）：按下去就是「知道了」，
     遮罩留著的話後面每一次點擊都會被它吃掉（見 `closeGuide` 的說明）。
     ⚠ 順手把**這一顆自己的**那一則也記成看過（`learnTip`）—— 不然剛睡完醒來，
       還會被教一次「怎麼睡覺」。 */
  layer.querySelectorAll('.inn-door').forEach(b=>
    b.addEventListener('pointerup', e=>{ e.stopPropagation();
      learnTip('knock'); closeGuide(true); knock(+b.dataset.i); }));
  /* ⚠⚠ 兩顆行動鈕都要**長按一秒**才發動（ver -555，Ray 指定）：一顆消磨兩小時、
     一顆結束今天並存檔，都是收不回來的 —— 點一下就發動太容易誤觸。
     按住＝金色進度由左往右填滿（時長由 --hold-ms 餵給 CSS，同一個數字，鐵律 7）；
     放早了＝取消，什麼都不發生（填充條本身就是「要按著」的回饋）。 */
  const HOLD_MS=1000;
  function bindHold(b, fire){
    let t=0;
    b.style.setProperty('--hold-ms', HOLD_MS+'ms');
    const cancel=()=>{ if(t){ clearTimeout(t); t=0; } b.classList.remove('holding'); };
    b.addEventListener('pointerdown', e=>{ e.stopPropagation();
      /* ⚠⚠ **雪鐵龍教學開著時，兩顆行動鈕不可作動**（ver -569，Ray：「獨自坐坐跟
         回房睡覺在雪鐵龍教學時應該是不可以點的，點了只會推進教學」）。
         這一下只收掉當前那一則說明（`closeGuide()` 的收尾會 `refresh()` 接下一則），
         長按計時**不啟動** —— 連被指著的那顆也一樣：教學先看完，下一按才是真的。
         ⚠ 此條**取代** -430「被指的動作要能按」與 -440「坐坐由諾薇兒開口擋」
           在這兩顆鈕上的行為（敲門不在此列，照舊）。blockSit() 因此不再從這裡走。 */
      if(guideKey){ closeGuide(); return; }
      cancel(); b.classList.add('holding');
      t=setTimeout(()=>{ t=0; b.classList.remove('holding'); fire(); }, HOLD_MS);
    });
    ['pointerup','pointerleave','pointercancel'].forEach(ev=>
      b.addEventListener(ev, e=>{ e.stopPropagation(); cancel(); }));
  }
  layer.querySelectorAll('.inn-btn').forEach(b=>
    bindHold(b, ()=>{
      const act = (b.dataset.act==='sit') ? 'sit' : 'sleep';
      learnTip(act); closeGuide(true);
      if(act==='sit') sitAlone(); else sleepHere(); }));
  const g=layer.querySelector('.inn-guide');
  if(g) g.addEventListener('pointerup', e=>{ e.stopPropagation(); closeGuide(); });
  return layer;
}

/* 頭像：`speakers.faceStyle`（唯一那一支，ver -1035 搬過去 —— 破防計量表的月彎
   也在用它）。這裡不再自己寫一份（鐵律 8）。 */

/* 這一格現在是什麼狀態：`empty`（還沒有這個人）／`awake`／`asleep`。 */
function doorState(who){
  /* ══ Stage 1 起（ver -461，Ray：「夥伴進入城市就會自動亮旅店燈」）══
     在房內＝燈亮（awake）；出門／跟著玩家走＝空房。stage 0 的旗標不再管這裡。 */
  /* ⚠⚠ ver -575 起四人通用，而且問的是**函式**不是快照：大廳裡的時鐘會走
     （獨自坐坐兩小時），快照會過期。出門與同行都算「不在房裡」——
     Ray：「出門時不顯示頭像」，`refresh()` 看到 `empty` 就把臉與名字清掉。 */
  /* ⚠⚠ **睡著了＝門在、燈熄**（`asleep`，ver -660，Ray：「安雅跟諾薇兒此時
     都是熄燈的」）：`empty` 是「不在房裡」（臉都不畫），這一個是「人在裡面但
     睡著了」—— 臉照畫、壓暗、燈不亮。兩者不要混用。
     ⚠ 排在 `inRoom` 之前：她們確實在房裡，只是叫不醒。
     ⚠ 敲門仍由 `answerBy` 那一條接手（蕾娜應門），與這裡是兩件事。 */
  if(st1){
    /* ⚠ `out` ＝**資料指定的「不在房裡」**（ver -666）：諾薇兒隔天一早就去教堂了。
       排在 `asleep` 之前 —— 人都不在了就談不上睡不睡。 */
    if(st1.out && st1.out(who)) return 'empty';
    if(st1.asleep && st1.asleep(who)) return 'asleep';
    return (st1.inRoom && st1.inRoom(who)) ? 'awake' : 'empty';
  }
  const st = stage();
  /* ⚠ 大廳可能在**還沒住下**（`none`）時就開了（獨自坐坐從初入對白就能用，ver -401）——
     那時候還沒有人回房，四扇門都該是空的。不擋的話諾薇兒的門會在她還站在旁邊時就亮著。 */
  if(st==='none') return 'empty';
  if(who==='NOUVELLE') return st==='slept' ? 'asleep' : 'awake';
  if(who==='RENNA')    return st==='slept' ? 'asleep' : 'empty';
  return 'empty';
}

/* ══⚠⚠⚠ 睡覺鈕上的字（ver -1396；**ver -1490 連大字一起換**）══ 兩種結果、兩組字：
     一般　＝「回房睡覺」　　　＋「到隔日 7:00・存檔」
     小睡　＝「回房睡覺……？」＋「小睡 1 小時」
   ⚠⚠ **ver -1490（Ray：「髮飾事件的回房睡覺改成『回房睡覺……？』，只有那一次改」）**：
     -1396 這裡原本寫著「**只改那一行小字，`<b>回房睡覺</b>` 不動** —— 動作是同一個，
     變的是結果」。那句話**已經作廢**：那一晚他根本睡不著（躺下去一小時就爬起來想溜
     出去），大字照舊寫「回房睡覺」等於在陳述一件不會發生的事。那個刪節號與問號
     就是「真的要睡嗎……？」那一下的猶豫 —— 它是**這一晚**的語氣，不是那顆鈕的常態。
   ⚠⚠ **問的是同一支** `host.napAct()`（＝`actDue(n, true)`，鐵律 7／8）——
     字與行為若各自判斷一次，必然出現「寫著睡到隔天、按下去只過一小時」。
     大字與小字現在也是**同一個判斷**，不要拆成兩支。
   ⚠ 掛在 `refresh()` 裡：時鐘與旗每動一次它就重算，不必記得在別處呼叫。
   ⚠ **只有那一次**：`ep_night_raid` 演完就記旗，`actDue` 下一次跳過它 ⇒
     `napAct()` 回 null ⇒ 兩行字自己變回一般版。不必另外收。 */
/* ══⚠⚠⚠ **睡覺鈕：只要出現，按下去就一定睡得著**（ver -1570，Ray：「只要出睡覺鈕
     按了就一定有效果，平常是推到隔天，有特殊事件我另外寫。**從現在起睡覺鈕在跑劇情時
     只在我說開放的時候開放**」）══
   這**推翻了 §6.5.5 的 -659**（「還不能做不要靠藏起鈕擋，鈕要在、用一句話擋回來」）
   —— 那一條對**其他**鈕仍然有效，只有睡覺這一顆改成「有就能用」。
   ⚠ 為什麼這一顆可以例外：它的「不能按」不是狀態提示，是**劇本的節奏**
     （這一夜還沒到）。一句「現在不是睡覺的時候」重複十次只是噪音，而且
     玩家沒有任何辦法知道什麼時候才行。
   ⚠⚠ **判定只有這一支**（鐵律 7/8）：`refresh()` 拿它決定鈕出不出來、
     `sleepHere()` 拿它當保險絲 —— 兩邊各寫一份條件必然走鐘，
     而走鐘的長相正是「鈕在、按了沒反應」，也就是這一條要消滅的東西。
   ⚠ 三道門：任務鎖（`questLocked`）／這座旅店開放了沒（`sleepFlag`）／天黑了沒。 */
/* ══⚠⚠⚠ **這座旅店現在開放睡覺了沒**（ver -1658）══════════════════════════
   兩個來源，只有這一支在算（鐵律 7）——`canSleep()`（鈕出不出來）與
   `sleepHere()`（保險絲那一串台詞）都問它，不要各寫一份：
     ① 劇本插了那支旗（`sleepFlag`，ver -1382 的 flag 制）
     ② **這一趟是天黑之後才抵達的**（`lateArrival`，見下）

   Ray（ver -1658）：「如果船到城鎮時已經超過 1800 則旅店出睡覺鈕，按下直接到隔天，
   不然要晃到劇情時間點很痛苦」。
   -1382 把預設翻成「有旗才睡得著」，理由是「睡覺會跳掉一整段時間」—— 那個理由
   在**天黑之後才降落**的那一趟不成立：被跳掉的那一段本來就已經沒有內容了，
   而玩家唯一的推時鐘手段是一格一格走路（一步 10 分鐘）。
   ⚠⚠ 它**只開這一道**。另外兩道照舊：
     · `questLocked()` ＝劇本明講「現在有更急的事，不准睡」—— 那不是等時間，是劇情。
     · 「天還沒黑」（`eveningHour`）—— 這條路本來就要求 ≥18:00 才成立。
   ⚠ 「這一趟是不是天黑後抵達」由**城鎮那一側**在 `open()` 判一次（那是唯一
     「從別的畫面進城」的入口，鐵律 8），這裡只讀。
   ⚠⚠ **代價要知道**：玩家因此可以把當晚 20:00 那種 `hourOfDay` 的段落睡過去。
     那正是 Ray 要的「直接到隔天」，但新增這類夜間段落時要記得它的存在。 */
function sleepOpened(){
  if(lateArrival) return true;
  return !!(node && node.sleepFlag && prog.hasFlag(node.sleepFlag));
}
/* ══⚠⚠ **劇本有一段「按睡覺才演」到期 ＝ 鈕一定出來**（ver -2195，Ray：「蕾娜髮飾掉了以後回到東泊旅店
   睡覺鈕不見了 應該要有個『睡覺......？』推到下一個劇情」）══
   `sleepFirst` 那一段就是劇本明講「這裡要睡」（-1570 的「我說開放的時候開放」），而劇情要靠它往下推 ——
   再讓它去過 `sleepFlag`／「天黑了沒」那兩道門，等於劇本自己把自己卡死（實例：東泊第一晚天黑後才到、
   直接睡掉 ⇒ `ep_renna_night` 永遠沒插 ⇒ 髮飾掉了那晚的小睡按不到）。只有任務鎖那一道照舊。 */
function napDue(){ return !!(host && host.napAct && (host.napAct()||{}).sleepFirst); }
/* ══ 任務還沒完成，旅店不出「獨自坐坐」與「回房睡覺」（ver -2886，Ray：「陪諾薇兒逛逛帝都完成後，旅店才顯示獨坐跟睡覺」）══
   哪一條任務會押住旅店寫在任務資料上（`script/quests.classic.js` 的 `innHold`），這裡只問。 */
function innHeld(){ const q=prog.currentQuest(); return !!(q && q.innHold); }
function canSleep(){
  if(innHeld()) return false;
  if(st1 && st1.questLocked && st1.questLocked()) return false;
  if(napDue()) return true;
  if(!sleepOpened()) return false;
  if(clock.hourF() < eveningHour) return false;
  return true;
}
function refreshSleepLabel(){
  if(!layer) return;
  const btn = layer.querySelector('.inn-btn[data-act="sleep"]'); if(!btn) return;
  const b = btn.querySelector('b'), i = btn.querySelector('i'); if(!b || !i) return;
  const nap = (host && host.napAct) ? host.napAct() : null;
  /* `disguise:true`（ver -1886）＝鈕的字面照一般睡覺 —— 帝都第一夜的夢不可以先在鈕上劇透。 */
  const h = nap && nap.sleepFirst && !nap.sleepFirst.disguise && nap.sleepFirst.hours;
  b.textContent = h ? i18nT('回房睡覺……？') : i18nT('回房睡覺');
  i.textContent = h ? (i18nT('小睡 ')+h+i18nT(' 小時')) : (i18nT('到隔日 ')+wakeHour()+i18nT(':00・存檔'));
}
function refresh(){
  if(!layer) return;
  refreshSleepLabel();
  /* ⚠ ver -1570：鈕的存在＝一個承諾（見 `canSleep` 的說明）。 */
  /* ⚠⚠ ver -1727（Ray：「安雅感應到米夏後的回房睡覺鈕要留著，但是點了會顯示『似乎不太平靜，今晚還是守著吧。』」）：
     **任務鎖那一道不藏鈕** —— 那一句話就是這一夜的演出（主角自己決定守著）。另外兩道（旅店還沒開放睡覺／天還沒黑）
     照 -1570 藏著。`sleepHere()` 的第一道門本來就會回 `questSay('sleep')`，鈕出來它就接得住。 */
  { const sb = layer.querySelector('.inn-btn[data-act="sleep"]');
    const qlk = !!(st1 && st1.questLocked && st1.questLocked());
    if(sb) sb.style.display = ((canSleep() || qlk) && !innHeld()) ? '' : 'none'; }
  /* 伙伴門＝約會入口（敲門邀約）：試玩版終點之前整排不出現（ver -3005，判定在 progress.datesUnlocked）。
     ⚠ 藏的是整排門：試玩版範圍內的敲門都只是閒聊，沒有劇情要靠敲門推進；一次性的敲門說明量不到門就不演。 */
  { const dz=layer.querySelector('.inn-doors'); if(dz) dz.style.display = prog.datesUnlocked() ? '' : 'none'; }
  const st = stage();
  layer.querySelectorAll('.inn-door').forEach(b=>{
    const who = DOORS[+b.dataset.i];
    const s = who ? doorState(who) : 'empty';
    b.className = 'inn-door ' + s;
    const face = b.querySelector('.inn-face'), nm = b.querySelector('.inn-name');
    if(s==='empty'){ face.style.cssText=''; nm.textContent=''; }
    else{ face.style.cssText = faceStyle(who);
          nm.textContent = (SPEAKERS[who]||{}).name || ''; }
  });
  /* 兩顆鈕的出場時機（ver -408 統一）：**初入對白演完就都有，之後一直都在**。
     ⚠⚠ 坐坐原本睡下之後（`slept`）就收起來 —— Ray 回報「獨自坐坐又不見了」。
       那個限制是 ver -392 寫的（當時它的用途只有「等蕾娜」），但**消磨兩小時本身
       就是一個行動**：城裡的店有營業時間、打烊了走不進去（ver -406），
       「在旅店坐到店開門」是玩家真的需要的一步。
     ⚠ 「還不能做」一律**不是靠藏起鈕**擋，而是按下去由角色擋回來（見 sleepHere 的
       諾薇兒）—— 鈕不見了玩家只會以為壞了。 */
  wantSit   = introDone() && !innHeld();
  wantSleep = introDone() && !innHeld();
  relayout();
  /* 教學提示（Ray 稿上的兩句舞台指示）。⚠ 只在該做那件事的時候出現，不常駐。 */
  const hint = layer.querySelector('.inn-hint');
  /* ⚠ **不要寫「敲敲伙伴的門」**（ver -395，Ray 指定）—— 敲門是玩家自己會去試的事，
     寫出來反而像在派任務。這一行只留「現在該做什麼」。 */
  /* ⚠ **「大家都睡了。回房休息吧。」拿掉**（ver -396，Ray 指定）——
     那一段的引導改用**指著鈕的雪鐵龍箭 ＋ 一句說明**（見 relayout），
     比一行浮在半空的字明確得多。 */
  /* ⚠⚠ **「坐下來消磨時間吧。」也撤掉了**（ver -439，Ray 指定）—— 這一行是最後
     一句常駐提示。坐坐那顆鈕自己帶著「消磨 2 小時」的成本說明、又有一次性的雪鐵龍
     說明指過它，再浮一行字在半空只是重複第三次。
     ⚠ `.inn-hint` 這個節點先留著（CSS 與版面都掛在它身上）：日後真的有「現在該做
       什麼」要講時，寫回這一行就好。 */
  if(hint) hint.textContent = '';
  layer.classList.toggle('on', introDone() || st!=='none');
  /* 一次性說明：**一次排一個**，依「現在畫面上真的有那顆東西」決定演哪一個。
     ⚠ 要在 `relayout()` 之後 —— 鈕還沒擺好就量不到位置。 */
  maybeGuide();
}
/* 現在該演哪一個一次性說明。⚠ `refresh()` 與 `relayout()` 都會叫 —— 後者是為了
   「背景晚一步載完、鈕才被擺好」那一拍（那時 refresh 已經跑過了）。 */
function maybeGuide(){
  if(guideKey || !layer) return;
  /* ⚠ 這一格不教（`innNoGuide`，ver -659，Ray：「旅店可以不用再跑教學了」）：
     一次性說明是**第一次用到那個機制**時教的，玩家在帝都的旅店已經學過了。
     ⚠ 寫在**節點**上不是全域關掉：帝都那一次還是要教（那是他第一次看到大廳）。 */
  if(node && node.innNoGuide) return;
  const st=stage();
  /* 順序是**玩家會先碰到的那一個在前**：坐 → 睡 → 敲門。
     ⚠⚠ 要**逐個試到真的開起來為止**（ver -408 修）——不能寫成 `else if` 鏈：
       `showGuide` 在「已經看過」或「量不到位置」時是**靜靜地 return**，
       而 else-if 只看前一個條件成不成立，於是第一個候選一旦永遠成立
       （ver -408 起坐坐一直都在），後面兩個就再也輪不到了。 */
  const q=[];
  /* ⚠ 守夜那一則排在最前面（ver -1511）：它有時效，其餘三則沒有 —— 錯過這一夜
     就再也用不到了，而那三則哪一天教都可以。 */
  if(wantSit)     q.push('watch');
  if(wantSit)     q.push('sit');
  if(wantSleep)   q.push('sleep');
  if(st==='wait') q.push('knock');
  for(const k of q){ showGuide(k); if(guideKey) return; }
}

/* ══⚠⚠ 逐人的敲門詞（`innDoors[].say`）怎麼印（ver -1511）══
   值可以是**字串**（她本人說的，名字欄印她的名字）或 **`{text, narrate:true}`**
   （**旁白** —— 主角自己的觀察，名字欄留空）。
   ⚠ 為什麼要分：稿上「索：『可能只是夢遊吧。』」是她在講話，而
     「敲諾薇兒房門：『好像睡熟了。』」**沒有說話者** —— 那是門外的人看到的事。
     印成「諾薇兒：好像睡熟了」等於讓睡著的人自己報告她睡著了。
   ⚠ 這與 `nouAsleep`（ver -567，「敲門的時候沒有回應，大概睡著了」）是同一個
     慣例：那一句本來就寫成旁白（名字欄空）。這裡只是讓 `say` 也寫得出來。 */
function sayDoor(v, nm){
  if(!host || !host.say || !v) return;
  if(typeof v === 'string'){ host.say(v, nm); return; }
  host.say(v.text || '', v.narrate ? '' : nm);
}

/* ══⚠⚠ `rennaAlt`（ver -664）：某支旗立起來之後，敲蕾娜的門改演另一段（可多句）。
     北方泊地第三天出發前是「先去吧，我等等去找你們」；Stage10-B 那一夜是
     「……悄悄跟上去吧」（那一段還會插旗＋加好感，走腳本自己的 `flags`／`aff`）。
   ⚠ 走 `host.play`（劇情播放器）不是 `say` —— 兩句以上就要能推進。
   ⚠ Ray 標的是**無立繪**，所以那幾拍不寫 `portrait`。
   ⚠⚠ `needAnytime` ＝這一次是**宵禁之前**那一道在問（見 `knock` 裡的說明）：
     真的時候只有寫了 `anytime:true` 的那一段才准演。
   回傳 true ＝**我接手演了**（呼叫端就不要再往下走）。 */
function playRennaAlt(needAnytime){
  const alt = st1 && st1.data && st1.data.rennaAlt;
  if(!alt || !alt.lines || !alt.lines.length) return false;
  if(needAnytime && !alt.anytime) return false;
  if(alt.need && !prog.hasFlag(alt.need)) return false;
  /* ⚠ `until` ＝那支旗立了就不再演（同 acts 的規約）—— 不寫就是沒有終點。 */
  if(alt.until && prog.hasFlag(alt.until)) return false;
  if(!host || !host.play || busy) return true;   // 正在演別的：吃掉這一下，不要疊
  busy=true; if(host.lock) host.lock(true);
  host.play(alt.lines, ()=>{ story.clearCast(); busy=false;
    /* ⚠ 好感在**演完**才記（同 town 的 `applyAff`：中途離開就不算）。
       走注入進來的那一支，不要在這裡自己加一份（鐵律 8）。
       ⚠⚠ 它掛在 **`st1`** 上不是 `host` —— 這一整組旅店用的鉤子（`data`／
         `questLocked`／`onInvite`）都在那裡。寫成 `host.applyAff` 會是 `undefined`，
         而 `if(...)` 會把它靜靜跳過：**演了、旗也插了、好感就是不動**（實測踩到）。 */
    if(st1 && st1.applyAff) st1.applyAff(alt.lines);
    if(host.lock) host.lock(false); refresh();
    /* ver -2269：敲門那一段插的旗可能讓這一格的段落到期（薇拉馮德夜襲：夜談 → 槍擊）——
       同坐坐坐完那一條（settle），問城鎮一次「現在該演什麼」，走注入的 `rerun`（鐵律 8）。 */
    if(host.rerun) host.rerun(); });
  return true;
}

/* ══ 敲門 ══ 單句、沒有立繪（Ray：「未開門無立繪」），可以一直敲。 */
function knock(i){
  let who = DOORS[i];
  if(!who || doorState(who)==='empty') return;
  /* ⚠⚠ **這一段每一扇門都由同一個人應門**（`innStage1.answerBy`，ver -659，Ray：
     「安雅跟諾薇兒的頭像也要上，但是點下去都是蕾娜應門」）——
     她們躺在房裡，門是蕾娜開的。
     ⚠ 只換「誰回話」，**不換門上的臉**：`doorState`／`faceStyle` 照舊問真正的住客，
       所以三扇門還是三個人（那正是 Ray 要的）。
     ⚠ 換在**所有分支之前**：換完之後宵禁／今天約過了／她自己那一支照舊適用，
       不必為這一條再寫一份判斷（鐵律 8）。 */
  /* ⚠ `answerBy` 現在**跟著門的狀態走**（`st1.doors`，ver -666）：那一夜是
     「都由蕾娜應門」，隔天早上就沒有了（安雅自己回話）。
     ⚠ 舊的 `innStage1.answerBy` 仍然吃得到（帝都那一套沒有 `innDoors`）。 */
  const dset = (st1 && st1.doors) || {};
  const ansBy = dset.answerBy !== undefined ? dset.answerBy
              : (st1 && st1.data && st1.data.answerBy);
  if(ansBy) who = ansBy;
  /* ══ Stage 1 起的敲門（ver -461，Ray 交稿）══════════════════════════════
       蕾娜 → 「我得先寫報告，你們去吧。」
       諾薇兒（在房內）→ 好感 <10：「我想先休息一下。」；≥10：約她同行出門
         （演 `nouJoin` 那一小段，演完她離房、跟著玩家走 —— 門燈熄掉，
          她會插話的城鎮段落也解封，見 town.js 的 restingSet）。
     ⚠ 台詞在資料上（`innStage1`，鐵律 1）；「未達 10」＝ <10，所以答應的門檻是 ≥10。 */
  if(st1){
    const nm=(SPEAKERS[who]||{}).name||'';
    try{ SFX.unlock(); SFX.menuClick(); }catch(_){}
    /* ══ 宵禁（ver -576，Ray：「晚上九點以後女主角就不出門，約不出來。改放天晚
       休息了之類的台詞，到隔天七點以後才恢復」）══
       ⚠ 排在**所有分支之前**，而且**四扇門共用**：這是「現在是深夜」這件事，
         不是某一個人的狀態 —— 好感再高也約不出來。
       ⚠ 時刻的判定在 `modules/town.js` 的 `isCurfew()`（唯一那一支，鐵律 8），
         這裡只問它；台詞在節點資料的 `innStage1.nightRest`（鐵律 1）。 */
    /* ══⚠⚠⚠ **劇本指定的敲門回應排在「世界的門」之前**（ver -1511）══════════
       宵禁／任務探索／今天約過了那三道擋的是**約不約得出來**（約會）。
       但有一種敲門**不是約會**：劇本要你半夜去敲某扇門（Stage10-B 那一夜，
       Ray：「敲蕾娜房門 → 與蕾娜一起跟上，好感＋2」）。那一段**只發生在深夜**，
       而宵禁正好蓋在同一段時間上 —— 不讓開的話，**開啟那一段的條件同時把它擋死**
       （§6.5.4.2 的 -581 就是這個形狀的坑）。
       ⚠⚠ 但**不能無條件讓開**：北方泊地那幾扇門的 `say` 本來就該被宵禁蓋掉。
         所以做成**明寫的例外** `anytime:true` —— 漏寫的下場是「照舊被宵禁擋」
         （安全的那一側是預設，同 §鐵律 13 的白名單）。
       ⚠ `rennaAlt` 只有一支實作（`playRennaAlt`，鐵律 8）：這裡與下面的正常路徑
         叫的是同一支，差別只在要不要求 `anytime`。 */
    if(dset.anytime && dset.say && dset.say[who]){ sayDoor(dset.say[who], nm); return; }
    if(who==='RENNA' && playRennaAlt(true)) return;
    if(st1.night && st1.night()){
      /* ⚠ 專屬台詞優先（ver -576）：蕾娜是「那麼晚了你還不睡嗎？」，
         沒寫專屬的人才回共用那一句。 */
      const nl=(st1.data.nightRestBy||{})[who] || st1.data.nightRest;
      if(nl && host && host.say) host.say(nl, nm);
      return;
    }
    /* ══⚠⚠⚠ **任務期間約不出來**（ver -1360，Ray：「只有開放時間可約，不然任務中
       還約會就很怪」）══ 判定走**既有的**「劇情探索 ⇄ 自由探索」（§6.5.4 的 -666，
       `town.storyExploreOn()`）—— 劇情探索期間女角本來就不排外出行程、路上碰不到，
       那樣的期間約得出來才是矛盾（鐵律 7：不要為同一個狀態再開第二個開關）。
       ⚠ 排在**人的分支之前**（同宵禁／今天約過了）：那是世界的狀態，不是誰的心情。
       ⚠ 台詞在資料上（`innStage1.dateShut`）；沒寫就回一句旁白 ——
         §6.5.5：不可以「點了沒反應」，也不可以靠把門藏起來擋。 */
    if(st1.dateOpen && !st1.dateOpen()){
      const sl = st1.data.dateShut || i18nT('（現在不是約人出門的時候。）');
      if(host && host.say) host.say(sl, st1.data.dateShut ? nm : '');
      return;
    }
    /* ══ 一天內同一個人只能約一次（ver -576，Ray：「一天內同人不能約第二次，
       會拒絕」）══ 同宵禁：排在人的分支之前，好感再高也約不動。
       ⚠ 記帳與判定都在 `modules/town.js`（`datedToday`／`markDated`，鐵律 8），
         這裡只問；台詞在 `innStage1.dateDone`（鐵律 1）。 */
    if(st1.dated && st1.dated(who)){
      if(st1.data.dateDone && host && host.say) host.say(st1.data.dateDone, nm);
      return;
    }
    /* ⚠ 逐人的敲門詞（`innDoors[].say`，ver -666）：安雅隔天只回「……」。
       排在所有分支之前（換完 `answerBy` 之後）—— 它就是「這個人現在會說什麼」。 */
    if(dset.say && dset.say[who]){ sayDoor(dset.say[who], nm); return; }
    /* ══⚠⚠ 四個人共用的一張表（ver -1096，Ray 的 Stage9 稿）══════════════
       `innStage1.knock[WHO] = { low, date:[…] }`：
         · `low`  ＝好感不足時的婉拒（稿上的「T3 以下敲門」那一組）
         · `date` ＝約得出來時要演的那幾拍，演完就**設同行**（＝約會開始）
       門檻是 `st1.dateAff`（＝`OUTING.dateAff`，唯一那個數字，鐵律 7）。
       ⚠⚠ **這一支擺在蕾娜／諾薇兒那兩條硬寫的分支之前**：有這張表的城走它、
         沒有的（帝都）照舊走下面那兩條 —— 舊行為一個字不動。
         日後帝都也寫了表就自然收斂成一條路（鐵律 8）。
       ⚠⚠ **約會中其他人的門敲不動**（Ray：「無法再敲其他女主角的門」）：
         擋在這裡而不是把門收起來（§6.5.5：藏起來只會被當成壞了）——
         回一句話，玩家才知道為什麼。
       ⚠ 被約出去的那一位**頭像本來就不見了**（`inRoom` 扣掉同行的人，-575），
         所以這一條只會擋到「其他人」。 */
    const KT=(st1.data.knock||{})[who];
    if(KT){
      /* ⚠ **任務探索中約不出人**（ver -1416）：排在所有人的分支**之前** ——
         它是世界的狀態（現在有更急的事），不是某一個人的心情
         （同宵禁那一條排在人的分支前面的理由）。 */
      if(st1.questLocked && st1.questLocked()){
        if(host && host.say) host.say(st1.questSay('date') || i18nT('現在不是約人出門的時候。'), '');
        return;
      }
      /* ⚠ 問的是「正在約會嗎」（`dating`）不是「有沒有人同行」—— 殘留事件那一種
         同行不是約會，拿它當判準會把其他三扇門一起鎖住（見 town.js 的說明）。 */
      const esc = st1.dating && st1.dating();
      if(esc && esc!==who){
        const bl = KT.busy || st1.data.dateBusy;
        if(bl && host && host.say) host.say(bl, '');
        return;
      }
      /* ⚠ `need`／`needSay`（ver -1719）：這一段約會**某支旗立了才開**（雪都的蕾娜＝出墓合流之後）。
         還沒到就回 `needSay`（旁白＝主角自己的判斷，同 `low` 的退路），**不要靜靜 return**（§6.5.5）。 */
      if(KT.need && !prog.hasFlag(KT.need)){
        if(host && host.say) host.say(KT.needSay || KT.low || i18nT('（她好像沒什麼興趣。）'), '');
        return;
      }
      /* 好感的鑰匙是小寫的角色 id（`progress` 的 CHARS）—— speaker id 轉一下。 */
      const aff=(prog.getAffection()||{})[String(who).toLowerCase()]||0;
      if(aff < (st1.dateNeed ? st1.dateNeed(who) : (st1.dateAff!=null ? st1.dateAff : 20))){   // 逐人門檻（ver -1813：索菈娜 0）
        /* ⚠⚠ **沒寫 `low` 也要回一句**（ver -1360）：靜靜 return ＝「點了沒反應」，
           那是 §6.5.5 明令要避免的（「還不能做」不要靠藏起來或沒反應擋）。
           ⚠ 退路是**旁白**（名字欄空著）：那是主角自己的判斷，不是替她編一句話
             —— 同旅店 `noSleep` 那一句的作法。 */
        if(host && host.say) host.say(KT.low || i18nT('（她好像沒什麼興趣。）'), KT.low ? nm : '');
        return;
      }
      /* `stay`（ver -2294，孤舟島：「索菈娜無法出門，約她會觸發房內對話劇情」）：演 `date` 那幾拍但**不出門**（不設同行）。
         `stayFlag` 立了（那一段演過）之後改回 `stayAgain` 一句。 */
      if(KT.stay && KT.stayFlag && prog.hasFlag(KT.stayFlag)){
        if(host && host.say) host.say(KT.stayAgain || KT.low || i18nT('（她好像沒什麼興趣。）'), nm);
        return;
      }
      const lines=KT.date||[];
      if(!lines.length || !host || !host.play || busy) return;
      busy=true; if(host.lock) host.lock(true);
      host.play(lines, ()=>{ story.clearCast(); busy=false;
        if(host.lock) host.lock(false);
        /* ⚠ 同 `playRennaAlt`（ver -1511）：`date` 那幾拍若寫了 `aff` 也要記帳 ——
           這個洞兩條路都有。⚠ 掛在 `st1` 上不是 `host`。 */
        if(st1.applyAff) st1.applyAff(lines);
        if(KT.stay){ if(KT.stayFlag) prog.addFlags([KT.stayFlag]); refresh(); return; }
        /* ⚠ 門燈由 `st1.inRoom()` 現算：`onInvite` 一設同行，下一次 `refresh()`
           就是空房 —— 不必在這裡另外把旗放倒（鐵律 7）。 */
        if(st1.onInvite) st1.onInvite(who);
        refresh(); });
      return;
    }
    if(who==='RENNA'){
      if(playRennaAlt(false)) return;
      if(st1.data.renna && host && host.say) host.say(st1.data.renna, nm); return;
    }
    if(who==='NOUVELLE'){
      /* 同行結束回房（ver -567，Ray：「敲門的時候沒有回應，大概睡著了」）——
         **旁白**不是她說話，名字欄留空；好感再高也約不出來（人睡著了）。 */
      if(st1.asleep && st1.asleep(who)){ if(st1.data.nouAsleep && host && host.say) host.say(st1.data.nouAsleep, ''); return; }
      /* ⚠ -560 起好感 API 只剩 getAffection()（回四人物件），沒有逐人查詢 */
      const aff=(prog.getAffection()||{}).nouvelle||0;
      if(aff<10){ if(st1.data.nouRest && host && host.say) host.say(st1.data.nouRest, nm); return; }
      const lines=st1.data.nouJoin||[];
      if(!lines.length || !host || !host.play || busy) return;
      busy=true; if(host.lock) host.lock(true);
      host.play(lines, ()=>{ story.clearCast(); busy=false;
        if(host.lock) host.lock(false);
        /* ⚠ 門燈由 `st1.inRoom()` 現算（ver -575）：`onInvite` 一設同行，
           下一次 `refresh()` 就是空房 —— 不必在這裡另外把旗放倒（鐵律 7）。 */
        if(st1.onInvite) st1.onInvite(who);
        refresh(); });
      return;
    }
    return;
  }
  const tbl = (node && node.innKnock) || {};
  const set = tbl[stage()==='slept' ? 'slept' : 'wait'] || {};
  const line = set[who];
  if(!line) return;
  try{ SFX.unlock(); SFX.menuClick(); }catch(_){}
  if(host && host.say) host.say(line, (SPEAKERS[who]||{}).name || '');
}

/* ══ 獨自坐坐 ══ 暗去 → 時鐘推到 20:00 → 亮起 → 蕾娜回來那一幕。 */
let busy = false;

/* blockSit（-440「坐坐由諾薇兒開口擋」）已於 ver -569 被「教學開著時兩顆鈕
   一律只推進教學」取代（見 bindHold 的守門），死體移除；
   台詞資料 `innGuideSit`（town.js）留著 —— 日後要恢復開口擋再接。 */
function sitAlone(){
  /* ⚠ 守門看的是**那顆鈕現在在不在**（`wantSit`），不是 `stage()==='wait'`（ver -401 修）——
     ver -395 那個守門是「只有在等蕾娜時才能坐」寫的，但 Ray 已經把它改成
     「初入對白演完就能用」，再用舊守門的話按下去什麼都不會發生。 */
  if(busy || !wantSit) return;
  busy = true;
  if(host && host.lock) host.lock(true);
  try{ SFX.unlock(); SFX.menuClick(); }catch(_){}
  story.hideBubble();
  /* ⚠ 走 `story.veil()`（唯一那一片黑幕，鐵律 8）：舊版用 `#innLobby` 裡的
     `.inn-veil`，而上一行的 `lock(true)` 已經把整層藏起來了 —— 那片黑幕
     **從來沒有真的亮過**，這一段一直只是乾等（ver -430 修）。 */
  story.veil(true, SIT_FADE_MS);
  setTimeout(()=>{
    /* ⚠⚠ 一次**兩小時**（ver -401，Ray：「消磨時間：2小時」）——
       但**還在等蕾娜時不准跨過她回來的那一刻**：從 19:00 一口氣坐到 21:00 就整個錯過她了。
       所以在等她的那一段，這一次最多只坐到 20:00。 */
    let mins = SIT_MIN;
    if(stage()==='wait'){
      const toBack = Math.round((RENNA_BACK - clock.hourF())*60);
      if(toBack > 0) mins = Math.min(mins, toBack);
    }
    clock.advance(Math.max(1, mins));
    /* 坐坐也是**手動存檔**（ver -555，Ray：「進旅店手動存檔（坐坐或睡覺）」）——
       與睡覺同一格（save.storySave 的 main），存的是坐完那一刻。 */
    /* 坐完 → 待機的女伴隨機洗牌（ver -2242，Ray：「獨坐後會把旅店待機女伴隨機洗牌」）。
       ⚠ 排在存檔之前沒有差別（行程不進存檔），排在 `refresh()` 之前才會讓門燈立刻換。 */
    if(host && host.reshuffle) host.reshuffle();
    save.storySave();
    /* 時間變了 → **背景換成新時段的差分**（Ray 指定）。走城鎮那一支候選鏈。 */
    if(host && host.refreshBg) host.refreshBg();
    refresh();
    /* ⚠ **在全黑之下停一拍再亮**（ver -430，Ray：「約3秒」）：暗→亮直接相接的話
       換時段的背景是在觀眾眼前抽換的，讀起來像閃了一下，不像過了兩小時。
       ⚠ 坐完之後**不要在這裡自己判一次**「碰到蕾娜了沒／該不該去休息」——
         那是「現在站在旅店裡該發生什麼」，只有 `runBranch` 一支（鐵律 8）。
         ver -427 之前這裡有一份自己的判斷，於是「坐到過 18:00」那一條漏掉了。
       ⚠ 被強制移走時（時鐘剛好推過閘門）黑幕交給 `town.enter()` 收，同睡覺。 */
    setTimeout(()=>{
      if(endSit()) return;
      story.veil(false, SIT_FADE_MS);
    }, SIT_HOLD_MS);
  }, SIT_FADE_MS);
}
/* 一個行動做完了。⚠⚠ **時鐘可能已經推過某個閘門**（stage 0 的結尾＝隔天早上七點）——
   獨自坐坐與回房睡覺都會推時鐘，所以兩條路都走這一支問一次（鐵律 8）。
   回傳 true ＝城鎮已經接手強制轉場（玩家要被移到別的節點），這裡就不要再收尾了：
   `enter()` 會把大廳整個收掉。 */
/* ⚠ `sat` ＝這一次是**坐坐坐到的**（ver -439）：蕾娜的第一句話要分兩種說法
   （見 `playRenna`），而「怎麼碰到她的」只有呼叫端知道 —— 不要事後從時鐘反推。 */
function settle(sat){
  busy=false;
  if(host && host.onClock && host.onClock()) return true;
  if(host && host.lock) host.lock(false);
  /* ⚠ 時間變了，「現在該發生什麼」要重問一次（見 runBranch）。回 true ＝它接手演了。 */
  if(runBranch(false, sat)) return false;
  /* ══⚠⚠⚠ **旅店那一套沒事做，不代表這一格沒事做**（ver -1370，Ray：「獨自坐坐到
       時間蕾娜也沒回來啊」）══ `runBranch` 管的是 stage 0 那一晚的分支（等蕾娜、
       道晚安）；stage 1 起它整支讓位（`if(st1) return`），而東泊「晚上回旅店碰到
       蕾娜」是掛在**城鎮節點的 `acts`** 上（`hourOfDay:20`）—— 坐坐推完時鐘之後
       沒有人再問一次 `actDue`，那一段就永遠不會演。
     ⚠ 走城鎮注入的 `rerun`（＝店舖收尾那一支 `rerunIfDue`，鐵律 8），
       不要在這裡自己判「有沒有段落到期」—— 那個規則住在 town 那邊。
     ⚠ 排在 `runBranch` **之後**：兩邊都有戲時以旅店自己的為準（不會疊在一起）。
     ⚠ 黑幕仍然由呼叫端收（回 false）：演出要在畫面亮回來之後才看得到。 */
  if(host && host.rerun) host.rerun();
  return false;
}
/* 坐完但沒有演出：把鎖放掉、畫面接回來。
   ⚠ **要把 `settle()` 的回傳帶出去**（ver -430）：true ＝城鎮已經接手強制轉場，
     呼叫端就不該再把黑幕亮回來（新地點還沒擺好）。 */
function endSit(){ return settle(true); }   // ⚠ true ＝坐坐坐到的（見 settle 的 `sat`）
/* 蕾娜回來那一幕。⚠ 兩條路都走這一支（坐著等到她、或走出去 20~21 點回來撞見），
   所以好感也只在這裡加一次（鐵律 8）。 */
/* ⚠⚠ `sat` ＝**坐坐坐到她回來**（ver -439，Ray 指定）：那時玩家確實是在等她，
   她那句「你在等我嗎？」才有著落。走出旅店辦別的事、20~21 點才晃回來撞見的那一條
   沒有人在等 —— 她改說「真巧啊」。**兩支台詞都在資料上**（`innRenna.waited` /
   `.passing`，鐵律 1），這裡只負責挑哪一支。
   ⚠ 舊資料是一個陣列（沒有分支）→ 照舊直接用，不必為了改一句話動遍所有城的稿。 */
function playRenna(sat){
  busy = true;
  if(host && host.lock) host.lock(true);
  const tbl = (node && node.innRenna) || [];
  const lines = Array.isArray(tbl) ? tbl
              : ((sat ? tbl.waited : tbl.passing) || tbl.waited || []);
  if(!lines.length || !host || !host.play){ finishRenna(); return; }
  /* ⚠ 蕾娜站**右**：這一段她與玩家對話，台上只有她一個人，但沿用城鎮那一幕的
     整幕覆寫比較不會與日後多人同台打架（§6.5 的固定站位）。 */
  host.play(lines, finishRenna, { sides:{ RENNA:'R' } });
}
function finishRenna(){
  story.clearCast();
  prog.addFlags([F_RENNA]);
  prog.addAffection('renna', AFF_MEET);     // 碰到她：好感 +1（Ray 指定）
  settle();                                 // ⚠ 這一幕也可能剛好把時間推過閘門
}

/* ══ 回房睡覺 ══ 播睡覺音 → 跟它一樣長的淡出至黑 → 推進到**隔日早上七點**、
   恢復體力、**建立那唯一的一份存檔** → 沒有特別劇情就淡入回旅店。
   （ver -392（-893 前用詞） 只有存檔；-396 補時間與體力；**-430 Ray 改寫成一段演出**。）
   ⚠⚠ **不再開存檔欄位面板**（ver -430，Ray：「不要給存檔欄位，只有單檔，睡覺就是
     建立唯一存檔」）—— 走 `save.storySave()`（玩家那一格，不是 F4/F5 的開發格）。
   ⚠⚠ **淡出的長度＝音檔的長度**，問 `SFX.duration()` 拿實測值，**不要在這裡寫秒數**
     （鐵律 7：長度的真相在音檔身上，換一支音檔這裡不必改）。
   ⚠ 音效還沒解碼完就拿不到長度 → 退回 `SLEEP_FADE_FALLBACK`。照 §6.6 的預載順序
     （音效不載完不放行）正常情況下不會走到那條。
   ⚠⚠ **「特別劇情」才不淡回來**：睡到隔天七點就是 stage 0 的結尾，那一刻會被強制
     移到船塢 —— 那時黑幕留給 `town.enter()` 收（新地點擺好了才亮，一次乾淨的剪接）。
   ⚠⚠ **「恢復體力」目前沒有實體**：這個專案還沒有體力／疲勞系統（戰鬥的 HP 是每場重置的）。
     那一句話先照 Ray 的字寫在鈕的說明上，等體力系統做出來時**接在這裡**（就這一支）。 */
function sleepHere(){
  if(busy || !wantSleep) return;
  try{ SFX.unlock(); SFX.menuClick(); }catch(_){}
  story.hideBubble();
  /* ══ 太早（ver -405，Ray：「在晚上6點之前點的話會彈出諾薇兒 front
     『再逛一下嘛，還沒六點呢。』」）══
     ⚠ 那個時刻與**傍晚的提醒**是同一個（`TOWNS[].evening.hour`，18:00）——
       她說的「還沒六點」就是那條線，所以**問同一個地方**（鐵律 7），
       不要在這裡再寫一個 18。 */
  /* ══⚠⚠ **這座城現在還不能睡**（`noSleep`，ver -659，Ray：「回房睡覺也要有，
     但是點了會跳『現在不是睡覺的時候。』」）══
     ⚠ 鈕**要在**：藏起來玩家只會以為壞了（§6.5.5「還不能做不要靠藏起鈕擋」）——
       按下去由一句話擋回來才知道為什麼。
     ⚠ 排在「太早」之前：那一條看時刻，這一條是「這一段劇情還沒到能睡的時候」，
       與幾點無關。
     ⚠ **旁白**（名字欄空）：那是主角自己的念頭，不是誰在講話。 */
  /* ══⚠⚠⚠ **睡覺鈕走 flag 制：預設不能睡，劇情插了旗才開**（ver -1382，Ray 定案：
     「從現在起睡覺鈕走 flag 制　劇情中有 flag 才開」）══
     這是**把預設翻過來**：-664 那一版是「預設可以睡，要擋才寫 `noSleep`＋`noSleepUntil`」。
     現在是 `sleepFlag:'<旗>'` ＝**那支旗立起來才睡得著**，沒寫就是一直擋。

     ⚠⚠⚠ **翻面之後「漏寫」的下場是睡不著，不是隨便睡** —— 與鐵律 13 那條
       「安全的那一側是預設」方向相反，那是 Ray 這一版刻意要的：睡覺會**跳掉一整段
       時間**，而劇情要靠它推進；讓它預設開著，等於任何一張新地圖都能被一鍵睡過去。
       ⚠ 代價是**新開一間旅店時一定要記得給 `sleepFlag`**，否則玩家按下去只會看到
         一句話。那個失敗模式**看得見、而且有台詞**（不是靜靜壞掉），所以可以接受。
     ⚠ 鈕**照舊要在**（§6.5.5「還不能做不要靠藏起鈕擋」）：按下去由一句話擋回來。
     ⚠ 排在「太早」（`innEarly`）之前：那一條看時刻，這一條是劇情狀態，與幾點無關。
     ⚠ 沒寫 `noSleep` 就用通用那一句（旁白，名字欄空＝主角自己的念頭）。
     ⚠ 舊欄位 `noSleepUntil` **已經沒有人讀了** —— 資料那邊一併改成 `sleepFlag`，
       不要留兩個名字（鐵律 7：同一件事兩個開關必然有一個忘了改）。 */
  /* ⚠⚠ **任務探索中不能睡**（ver -1416，Ray：「不能約會　不能睡覺」）——
     排在 `sleepFlag` **之前**：那一條是「這座旅店開放睡覺了沒」（東泊早就開了），
     這一條是「現在有更急的事」。兩者都是劇情狀態，但答的不是同一個問題。
     ⚠ 旁白（名字欄空）＝主角自己的念頭，同下面那一句的作法。 */
  /* ⚠⚠ ver -1570：三道門現在由 `canSleep()` 一支回答，**而且鈕在關著的時候
     根本不出來**（見 `refresh`）。這裡留著只是**保險絲** —— 真的走到這裡就代表
     「鈕出來了卻按不動」，那正是 Ray 這一版要消滅的失敗模式，所以記一行 console。
     ⚠ 底下那三段台詞不刪：鍵盤／程式化入口（測試、章節跳關）仍可能繞過鈕。 */
  if(!canSleep() && !(st1 && st1.questLocked && st1.questLocked())) console.info('[inn] 睡覺鈕出來了卻按不動 —— 上游有路徑沒問 canSleep()');   // 任務鎖那一道是刻意讓鈕出來的（ver -1727）
  if(st1 && st1.questLocked && st1.questLocked()){
    if(host && host.say) host.say(st1.questSay('sleep') || i18nT('現在不是睡覺的時候。'), '');
    return;
  }
  const napNow = napDue();     // ver -2195：到期的小睡不吃下面兩道門（見 napDue）
  if(!napNow && !sleepOpened()){          // ver -1658：判準只有那一支（含「天黑後才抵達」那一條）
    if(host && host.say) host.say((node && node.noSleep) || i18nT('現在不是睡覺的時候。'), '');
    return;
  }
  if(!napNow && clock.hourF() < eveningHour){
    const lines = (node && node.innEarly) || [];
    if(lines.length && host && host.play){
      busy = true;
      if(host.lock) host.lock(true);
      host.play(lines, ()=>{ story.clearCast(); busy=false;
        if(host.lock) host.lock(false); refresh(); });
      return;
    }
    /* ⚠⚠⚠ **沒有 `innEarly` 也要有回應**（ver -1394，Ray：「現在的睡覺鈕是點了無效的」）══
       這一條原本是「有台詞才演，沒有就 return」—— 於是**沒寫 `innEarly` 的旅店
       （東方泊地就是）在傍晚之前按睡覺是完全沒有反應的**，而那是 §6.5.5 明令
       不可以的失敗模式（「還不能做不要靠藏起鈕擋」的同一條：按下去要知道為什麼）。
       ⚠⚠ 而且它**很難查**：`eveningHour` 的預設是 18（`let eveningHour = 18`），
         城上沒寫 `evening` 就沿用它 —— 資料上看不出這一格有一條 18:00 的線。
       ⚠ 旁白（名字欄空）＝主角自己的念頭，同 `noSleep` 那一句的作法。 */
    if(host && host.say) host.say(i18nT('……天還沒黑，先做點別的吧。'), '');
    return;
  }
  /* ⚠ 蕾娜還沒回來就先去睡 → 記「錯過」（ver -405）：她 20:00 才進門，人睡著了
     自然碰不到。不記的話 `stage()` 會卡在 `wait`／`none`，隔天早上大廳的狀態
     與「已經過了一夜」對不上（§6.9 那張清單：狀態要推得出來，不要留空窗）。 */
  busy = true;
  if(host && host.lock) host.lock(true);
  /* ══⚠⚠⚠ **小睡**（ver -1396，Ray：「強制回到東泊時的睡覺要處於可點狀態，
     但點下不會睡到隔天，會在一小時後起來移動到旅店大廳，觸發索菈娜對話」）══
     這一格現在有沒有「按睡覺才演」的段落到期？（`sleepFirst`，判定在城鎮那邊的
     `actDue(n, true)` —— 同一道門，鐵律 8）有就走小睡那一條：
       **同一套演出**（睡覺音＋淡黑）→ 只推 `hours` 小時 → 醒來演那一段。
     ⚠⚠ **鈕照舊可點、前面那幾道門照舊要過**（`sleepFlag`／「天還沒黑」）——
       小睡是「睡覺」的一種結果，不是另一顆鈕、也不是另一條規則。
     ⚠ 排在**這裡**（真的要睡了那一刻）不是排在函式開頭：擋在前面的那幾句話
       （還不能睡／天還沒黑）對小睡一樣成立。 */
  const nap = (host && host.napAct) ? host.napAct() : null;
  const napH = nap && nap.sleepFirst && nap.sleepFirst.hours;
  /* 睡覺音 ＋ 與它等長的淡出至黑（Ray 指定「配合音檔時間淡出至黑」）。 */
  const src = asset('se_sleep');
  try{ SFX.play(src, sfxGain('se_sleep')); }catch(_){}
  /* ══ BGM 讓位（ver -499，Ray：「播旅店睡覺音樂時原 bgm 要淡出，播完再淡入」）══
     淡出跟著畫面的淡黑走（半支音檔的長度）；**整支睡覺音播完**才淡回來 ——
     兩個長度都從音檔推（鐵律 7）。被強制移走（stage 0 結尾）時 town.enter 會換曲，
     晚到的 unduck 只是把新曲淡回它本來的音量，無害。 */
  const full = SFX.duration(src) || SLEEP_FADE_FALLBACK*2;
  /* ⚠⚠ **淡出只走音檔長度的一半**（ver -433，Ray：「睡覺淡入淡出時間過長，減半，
     SE 不用改動」）—— 音效照樣整支播完（它是那一段的聲音），畫面不必陪它等：
     9.9 秒的漸暗讀起來是卡住，不是入睡。
     ⚠ 長度仍然**從音檔推**（鐵律 7）：換一支音檔這裡不必改，比例還是一半。 */
  const ms = Math.round((SFX.duration(src) || SLEEP_FADE_FALLBACK) * SLEEP_FADE_RATIO);
  /* ══ 小睡後的全黑（ver -1893，Ray：「播完睡覺音效黑畫面三秒再開始夢」）══
     `sleepFirst.blackAfter`＝睡覺音**整支播完之後**再黑幾毫秒才醒（演那一段）。
     ⚠ 那一段 BGM 不淡回來（全黑、安靜）—— 接下來那一段自己會換曲；不寫 `blackAfter` 照舊。 */
  const blackAfter = napH && nap.sleepFirst.blackAfter!=null ? (nap.sleepFirst.blackAfter|0) : null;
  try{ SFX.duckBgm(ms); }catch(_){}
  if(blackAfter==null) setTimeout(()=>{ try{ SFX.unduckBgm(900); }catch(_){} }, Math.round(full));
  /* ⚠⚠ 入夢（有 `blackAfter`）只黑**上半**（ver -1921，Ray：「睡覺鈕轉夢境的時候槍棺被重讀了一次，閃了一下，槍棺維持」）——
     全畫面黑幕（`#storyVeil`）會連槍棺一起蓋黑，入夢那一刻又要瞬間掀掉換成只蓋上半的 `#storyFade`，
     槍棺就「啪」一下冒回來。直接用 `#storyFade` 淡黑（楣之下、只罩演出區），槍棺從頭到尾都在。 */
  if(blackAfter!=null){
    const f=document.getElementById('storyFade');
    if(f){ f.style.transitionDuration=ms+'ms'; void f.offsetWidth; f.classList.add('on');   // 同 story.veil 的寫法
           setTimeout(()=>{ f.style.transitionDuration=''; }, ms+120); }
  }else story.veil(true, ms);
  /* ⚠ 睡覺音第一次播時多半還沒解碼完 ⇒ 這一刻 `SFX.duration` 是空的（走退路）。有 `blackAfter` 的那一種
     等到淡黑走完再問一次真正的長度，補足「播完」那一段再加黑的毫秒數（ver -1894）。 */
  const t0 = performance.now();
  const wake = fn => blackAfter==null ? setTimeout(fn, ms)
    : setTimeout(()=>{ const len = SFX.duration(src) || full;
                       setTimeout(fn, Math.max(0, len + blackAfter - (performance.now()-t0))); }, ms);
  wake(()=>{
    /* ══⚠⚠⚠ **小睡那一條**（ver -1396）══ 只推 `hours` 小時就醒，
       **不記「錯過蕾娜」、不回滿體力、不記「上一次睡覺的旅店」、不存檔**：
       那四件都是「睡了一夜」的後果，而他只是躺了一個鐘頭爬起來。
       ⚠⚠ **不存檔**尤其重要：醒來接的是一條**強制鏈**（索菈娜 → `goto` 貝利薩爾），
         存在這裡等於把記錄點落在鏈子中間 —— §6.5.2 明寫那種記錄點等於沒有。
       ⚠ `napArm()` 要在**推完時鐘之後、`settle()` 之前**：`settle` 會去問城鎮
         「這一格現在該演什麼」，那一問就是要它取到 `sleepFirst` 那一段。
       ⚠ 黑幕照舊由這裡收（`settle()` 回 false 時）—— 與正常睡覺同一個收法。 */
    if(napH){
      /* ⚠ 小睡也是睡著了 → 蕾娜回來那一段**跳過**（ver -1892，Ray：「在帝都直接按睡覺蕾娜還是
         跑出來說真巧，睡過去就會跳過那一段了」）。不記的話 `settle → runBranch` 看到 20~21 點
         ＋ `wait`，會讓她在夢之前先上台。與整夜那一條同一句（見下）。 */
      if(stage()!=='slept') prog.addFlags([F_MISS]);
      clock.advance(Math.round(napH*60));
      if(host && host.refreshBg) host.refreshBg();   // 時段可能跨過去了
      refresh();
      if(host && host.napArm) host.napArm();
      /* ⚠⚠ 入夢（`blackAfter`）**不經過 `settle()`**（ver -1922）：那一支先 `lock(false)` ⇒ `showNav(true)`
         ⇒ 暗罩守望把黑幕清掉 ⇒ 旅店大廳與槍棺亮回來一格，下一拍夢才又蓋黑 —— 那就是「槍棺閃了一下」。
         夢那一段直接接上（`rerun`＝`town.rerunIfDue`），導覽由那一段演完自己開。 */
      if(blackAfter!=null && host && host.rerun){ busy=false; if(host.rerun()) return; }
      if(settle()) return;
      /* 有 `blackAfter` 的那一種（夢）：黑幕交給場景區那一片 `#storyFade`（＝那一段第一拍的 `fadeOut`），
         切景黑幕瞬間收掉 —— 不然中間會亮一下旅店（段落第一拍要先停一秒才演）。 */
      if(blackAfter!=null){
        const f=document.getElementById('storyFade');   // 入睡那一刻就已經是它在蓋（見上）；這裡只是保證還蓋著
        if(f && !f.classList.contains('on')){ f.style.transitionDuration='0ms'; f.classList.add('on'); void f.offsetWidth; f.style.transitionDuration=''; }
        return;
      }
      story.veil(false, WAKE_FADE_MS);
      return;
    }
    /* ⚠ 蕾娜還沒回來就先去睡 → 記「錯過」（ver -405）：她 20:00 才進門，人睡著了
       自然碰不到。不記的話 `stage()` 會卡在 `wait`／`none`，隔天早上大廳的狀態
       與「已經過了一夜」對不上（§6.9 那張清單：狀態要推得出來，不要留空窗）。 */
    if(stage()!=='slept') prog.addFlags([F_MISS]);
    /* 推進到**下一個** 07:00：晚上 21:00 睡 → 隔天 07:00（+10h）；
       凌晨 01:00 睡 → 同一天 07:00（+6h，那本來就已經是「隔日」了）。 */
    let mins = Math.round((wakeHour() - clock.hourF())*60);
    if(mins <= 0) mins += 24*60;
    clock.advance(mins);
    /* ══ 睡覺＝體力回滿＋記「上一次睡覺的旅店」（ver -481（-893 前用詞），Ray：「hp除非回旅店睡覺
       或者用道具補血，否則會延續上一場」「連敗三場被送到上一次睡覺的旅店」）══
       持久 HP 的鑰匙清掉＝滿血（combat.startGame 讀不到就開滿）。
       -430 那段「恢復體力目前沒有實體」的註記從此作廢 —— 實體就是這兩行。 */
    prog.clearHp();
    if(where) prog.setLastInn(where.town, where.node);
    prog.setFlightLossCount(0);   // 睡一覺＝連敗歸零（重新來過）
    if(host && host.refreshBg) host.refreshBg();   // 天亮了 → 換時段差分（同「獨自坐坐」）
    refresh();
    /* ⚠ 存檔要在**時鐘推完之後**：存的是「醒來的那一刻」，不是躺下的那一刻 ——
       讀檔回來才會接在早上七點的旅店，而不是又要睡一次。 */
    save.storySave();
    /* ══ 翌日卡（12-03，Ray：「睡覺醒來以後一定要有翌日提示」）══
       睡了一夜**一律**先出翌日卡（與腳本 `dayBreak` 同一支 `story.showTitleCard`，鐵律 8），
       黑透的卡蓋著場景區時把全畫面黑幕掀掉，點掉卡才往下問「現在該發生什麼」（`settle`）——
       有劇情就接劇情（stage 0 結尾 → 船塢那種強制轉場，黑幕交給 `town.enter()`），沒有就是回到旅店。
       ⚠ 小睡（上面那條，只推幾小時、多半接夢）不出這張卡：那不是「隔天」。 */
    story.showTitleCard({ title:i18nT('翌日'), sub:clock.dateText()+'　'+clock.timeText(), opaque:true },
                        ()=>{ settle(); });
    story.veil(false, WAKE_FADE_MS);
  });
}

/* ══ 進旅店 ══ 由 `modules/town.js` 的 `afterArrive` 呼叫（進場對白演完之後）。 */
let allSeenNow = false;         // 這一次進來時「城裡都走過了沒」（坐坐不會改變它）
export function arrive(n, ctx){
  /* ══⚠⚠ **走進來就把鎖歸零**（ver -667，Ray：「回房坐坐現在點了無效」）══
     `busy` 是「這一層正在演東西」的鎖，由敲門／坐坐／睡覺的**回呼**解開 ——
     而 `story.endAdhoc()`（換節點時一定會叫）**不會呼叫那個 done**。
     於是「敲蕾娜的門 → 對白還沒推完就走掉」會把鎖永遠留在身上，
     回到旅店之後兩顆行動鈕與敲門就全部按不動了（沒有任何錯誤訊息）。
     ⚠ 走進來是大廳唯一的入口，所以這裡歸零就涵蓋所有路徑（鐵律 8）——
       不要在每個可能被打斷的地方各補一次。
     ⚠ 這與 §6.5「上場是延後執行的，撤場要取消掉」是同一族：
       **任何可能不會被呼叫的回呼，都不可以是唯一的解鎖點。** */
  busy = false;
  node = n;
  /* ⚠ 旗標名**由城鎮算好傳進來**（ver -402）：旅店已經沒有 `kind` 了，
     `kind` 版／節點版兩種只有 `town.flagOf()` 知道 —— 自己拼會拼錯城（鐵律 7）。 */
  introFlag = (ctx && ctx.introFlag) || null;
  where = (ctx && ctx.where) || null;   // 這是哪座城的哪個節點（ver -481，睡覺時記檔用）
  if(ctx && ctx.eveningHour!=null) eveningHour = ctx.eveningHour;
  lateArrival = !!(ctx && ctx.lateArrival);   // ver -1658：天黑之後才抵達（見 sleepOpened）
  eveningFlag = (ctx && ctx.eveningFlag) || null;
  allSeenNow = !!(ctx && ctx.allSeen);
  st1 = (ctx && ctx.st1) || null;   // Stage 1 起的房門（ver -461，見 doorState/knock）
  setRoster(st1 && st1.roster);     // 誰佔哪一格（ver -575）：⚠ 要在 refresh 之前
  ensureLayer();
  runBranch(true);
}

/* ══⚠⚠ 「現在站在旅店裡，該發生什麼」只有這一支（ver -427，鐵律 8）══════════
   走進來、獨自坐坐坐完、蕾娜那一幕演完，三條路都問它 —— 以前只有「走進來」那一條
   問得到，於是**坐到過 18:00 諾薇兒不會去休息、坐到過 20:00 蕾娜不會回來**
   （那兩件事本來各寫了一份判斷在 `sitAlone` 裡）。
   由上往下：
     ① 還沒住下（`none`）→ 分支一／分支二
     ② 在等蕾娜（`wait`）→ 看時刻決定撞見她／她已經回房
     ③ 其他            → 只重畫
   ⚠ `arrived` ＝這一次是**走進來**（不是坐完）。分支一（「時間還早，我想去城裡逛逛呢」）
     是**招呼**，只在走進來時講；分支二（「今天有點累了」）是**狀態轉移**，時間到了就講，
     所以坐完也要判 —— 不分的話每坐兩小時她就把那句招呼再唸一次。
   ⚠⚠ **回傳 true ＝這一支接手演了**（ver -1370）：呼叫端（`settle`）據此決定
     要不要再去問城鎮「這一格還有沒有段落到期」—— 兩邊都演就會疊在一起。 */
function runBranch(arrived, sat){
  /* ══⚠⚠ Stage 1 起，stage 0 的旅店劇本整套讓位（ver -461）══════════════════
     這一支管的是第一晚的分支（「時間還早，我想去城裡逛逛呢」／等蕾娜／道晚安）——
     之後每次回旅店，諾薇兒**在房裡**（或跟著玩家），不可能在大廳招呼你。
     不讓位的話那句招呼會在 stage 1 的旅店卡住整個 arrive（實測就是）。
     大廳照開：門牌走 st1 的 doorState、坐坐與睡覺照常。 */
  if(st1){ refresh(); return false; }
  const b = (node && node.innBranch) || {};
  /* ⚠⚠ **分支二的條件是「走完了」或「時間到了」**（ver -427，Ray 的規則四／五：
       「若3發生而主角已在旅店，走5（諾：『今天有點累了，我先去休息囉。』）」）。
     這與城鎮那一格傍晚的兩條**是同一件事**，所以門檻用同一個數字
     （`eveningHour`，由城鎮傳進來，鐵律 7）。
     ⚠ 不要只判 `allSeen`：被強制抓回旅店的那條路上時鐘正好 18:00 而地點沒走完，
       只判 `allSeen` 的話她會說「時間還早，我想去城裡逛逛呢」—— 與剛剛那句話打架。 */
  const settled = allSeenNow || clock.hourF() >= eveningHour;
  const lines = settled ? b.settled : b.exploring;
  if(stage()==='none' && lines && lines.length && (settled || arrived)){
    if(host && host.lock) host.lock(true);
    if(host && host.play) host.play(lines, ()=>{
      story.clearCast();
      if(settled){
        prog.addFlags([F_WAIT]);                          // 住下了 → 大廳開張
        if(eveningFlag) prog.addFlags([eveningFlag]);     // 傍晚那一格＝這一段（規則四／五）
      }
      if(host && host.lock) host.lock(false);
      refresh();
    });
    return true;
  }
  /* ══ 蕾娜回來的那一小時（ver -395／-427）══
       20:00~21:00 → **碰得到她**（好感 +1）：走進來、或坐坐坐到那一刻，都算
                     （Ray：「不論是走進去或者是坐坐的時間會『經過』這個時段就觸發」——
                      坐坐在等她的那一段會被夾住不准跨過 20:00，見 `sitAlone`）
       ≥21:00      → 她已經回房了（記旗標，隔天時鐘小於 21 也不會又冒出來）
     ⚠ 這一段要在**分支二之後**才判：那幾句還沒演完就先讓蕾娜上台會疊在一起。 */
  if(stage()==='wait'){
    const h = clock.hourF();
    if(h >= RENNA_GONE){ prog.addFlags([F_MISS]); refresh(); return false; }
    if(h >= RENNA_BACK){ refresh(); playRenna(sat); return true; }
  }
  refresh();
  return false;
}

/* 初入對白剛演完 → 大廳開張（`introDone()` 是問旗標的，而旗標是**演完才記**的，
   所以 `town.enter` 的收尾要再叫一次 refresh —— 那正是 `arrive` 被呼叫的時機）。 */

/* ══ 把兩顆鈕擺到背景的家具上（ver -394）══
   ⚠ 座標是**背景圖上的比例**（`innSpots`），換算走城鎮注入的 `bgPoint` ——
     那是全專案唯一一支「圖上的一點 → 螢幕座標」（鐵律 7）。
   ⚠ **擺好了才亮**：背景還沒載完時 `bgPoint` 回 null，這時先不要顯示 ——
     一顆定位錯的鈕比晚一拍出現糟得多（同櫃台鈕的作法）。
   ⚠ 背景載完（`bgFor` 的 onload）會再呼叫一次，所以晚到的圖也擺得到。 */
let wantSit=false, wantSleep=false;
/* ══⚠⚠ 演完一段之後把大廳重畫一次（ver -1346）══
   門燈是 `doorState()` **現算**的，但那一支只在 `arrive`／敲門之後跑 ——
   於是「在旅店演完一段戲，中間時鐘走了、或旗立了」的時候，門還停在抵達那一刻的樣子。
   實測：蕾娜晚上回來那一段演完，`ep_renna_night` 立了、時鐘也過了 19:00
   （外出行程結束），但四扇門仍是進門時的狀態，要走出去再走回來才會更新。
   ⚠ 這一支只重畫，不改任何狀態 —— 呼叫端（town 的 act 收尾）不必知道門的規則。 */
export function refreshDoors(){ try{ refresh(); }catch(_){} }

export function relayout(){
  if(!layer) return;
  const spots = (node && node.innSpots) || {};
  /* 伙伴門那一排是**貼著畫面右緣**的（CSS 定位），而兩顆行動鈕是**貼著背景圖**的
     （`bgPoint`，會隨機器長寬比在圖上滑動）—— 兩套座標系，所以要真的量一次才知道會不會撞。
     ⚠ 回傳門欄的左緣（沒有門就回 null）。 */
  const doorLeft=()=>{
    const ds=[...layer.querySelectorAll('.inn-door')].filter(d=>!d.classList.contains('empty'));
    if(!ds.length) return null;
    return Math.min(...ds.map(d=>d.getBoundingClientRect().left));
  };
  /* ══⚠⚠⚠ **「獨自坐坐」固定在畫面偏左下**（ver -1028，Ray：「獨自坐坐鈕固定在
     畫面偏左下，不知道為什麼每點一次就跑掉」）══
     跑掉的原因是**夾的下界是「對話框的上緣」**，而對話框的高度**每一句都在變**
     （敲門的回話、路人單句字數不同）—— 於是每點一次、框一換高，鈕就被夾到
     不同的高度。⚠ `visibility:hidden` 的框照樣量得到 box，所以框沒顯示時
     也照夾（那正是「明明沒在講話也會跑」的原因）。
     ⇒ 兩件事一起改：
       ① **對話框那道夾整條拿掉** —— ver -478 已經改成「對白播放中鈕淡出讓開」
         （CSS 的 `body.story-talking`），同一件事有兩個機制就會走鐘（鐵律 7）。
       ② **坐坐改成畫面上的固定落點**（不再問背景圖的 `bgPoint`）：它是常駐的
         操作鈕，不是場景裡的一個物件 —— 錨在背景圖上就會隨機器長寬比滑動。
     ⚠ `innSpots.sit` 因此沒有人讀了（欄位留著不刪，日後要改回來只動這裡）。 */
  /* ══⚠⚠⚠ **行動鈕的下界是「楣的上緣」不是舞台底**（ver -1031，Ray：「獨自坐坐要在
     上方畫面，不要跑到槍棺上」）══
     `#storyStage` 是**整個舞台**（上半場景區 ＋ 下半槍棺）—— 拿 `sr.height` 當底
     就等於允許鈕落在槍棺上。場景區的底是**楣的實際上緣**，那個值由 `layoutKerberos`
     解出來並發佈成 `--kerb-clip-top`（ver -404 起也寫在 `:root`）。
     ⚠ **讀它、不要用等價的式子再算一次**（鐵律 7）：那個位置是解出來的，
       「舞台高 × 56%」在不同視窗比例下與它差好幾十 px（ver -364 的老教訓）。
     ⚠ 量不到（還沒排版完）才退回 56% —— 那是估值，只在第一幀用得到。 */
  const sceneBottom = (st, sr)=>{
    const v = parseFloat(getComputedStyle(st).getPropertyValue('--kerb-clip-top'));
    return (isFinite(v) && v > 0 && v <= sr.height) ? v : sr.height*0.56;
  };
  const SIT_AT = { x:0.20, y:0.80 };     // 場景區的偏左下（y 是**場景區**的比例，Ray 指定）
  const put=(sel, want, sp, fixed)=>{
    const b=layer.querySelector(sel); if(!b) return;
    const stF=story.stageEl();
    const p = !want ? null
            : (fixed && stF)
              ? (r=>({ x:Math.round(r.width*fixed.x),
                       y:Math.round(sceneBottom(stF, r)*fixed.y) }))(stF.getBoundingClientRect())
              : ((sp && host && host.bgPoint) ? host.bgPoint(sp.x, sp.y) : null);
    if(!p){ b.classList.remove('on'); return; }
    b.style.left=p.x+'px'; b.style.top=p.y+'px';
    b.classList.add('on');
    /* ⚠⚠ **擺好之後夾一次**（ver -407）：鈕錨在背景圖上、門欄錨在畫面右緣，
       兩套座標系在不同長寬比的機器上會撞在一起（實測 390×844：睡覺鈕右緣 338、
       門欄左緣 328 —— 疊了 10px）。夾的是**畫面內** ＋ **不進門欄**。
       ⚠ 要在 `.on` 之後量：沒顯示的元素量到 0×0（同 §6.5.4 那個字格的坑）。 */
    const st=story.stageEl(); if(!st) return;
    const sr=st.getBoundingClientRect(), br=b.getBoundingClientRect();
    if(!br.width) return;
    const half=br.width/2, halfH=br.height/2;
    let right = sr.width - half - 8;
    const dl = doorLeft();
    if(dl!=null) right = Math.min(right, dl - sr.left - half - 8);
    b.style.left = Math.min(Math.max(p.x, half+8), Math.max(half+8, right)) + 'px';
    /* ⚠⚠ **對話框那道夾已撤**（ver -1028）：-409 加它是為了「坐坐壓到對話框」，
       但 -478 之後鈕在對白期間本來就整顆淡出讓開（`body.story-talking`）——
       兩個機制管同一件事，而這一個還會**隨台詞長度把鈕挪來挪去**（見上面的說明）。
       下界改成單純的「畫面內」。 */
    /* 下界＝**楣的上緣**（ver -1031）：兩顆鈕都不准落到槍棺上。
       ⚠ 睡覺那顆錨在背景圖（櫃台）上，長寬比一變也可能被推下去 —— 同一道守門
         守住兩顆（鐵律 8），不要只修被回報的那一顆。 */
    const bottom = sceneBottom(st, sr) - halfH - 8;
    b.style.top = Math.min(Math.max(p.y, halfH+8), Math.max(halfH+8, bottom)) + 'px';
  };
  put('[data-act="sit"]',   wantSit,   spots.sit,   SIT_AT);   // 固定落點（ver -1028）
  put('[data-act="sleep"]', wantSleep, spots.sleep);            // 睡覺照舊錨在背景圖（櫃台上）
  /* ⚠⚠ **兩顆行動鈕互不相疊**（ver -478，Ray：「不要跟其他按鍵互相干擾」）：
     各自夾完畫面/門欄/對話框之後，可能被推進同一個夾角（實測就是這樣疊上的）。
     疊了就把「坐坐」往「睡覺」左側挪；左邊塞不下才改右側。
     ⚠ 夾完才量（同上：沒顯示量到 0×0）。 */
  {
    const bs=layer.querySelector('[data-act="sit"]'), bp=layer.querySelector('[data-act="sleep"]');
    if(bs && bp && bs.classList.contains('on') && bp.classList.contains('on')){
      const a=bs.getBoundingClientRect(), c=bp.getBoundingClientRect();
      if(a.width && c.width &&
         a.left < c.right+6 && a.right > c.left-6 && a.top < c.bottom+6 && a.bottom > c.top-6){
        /* ⚠ ver -1028：**坐坐是固定的那一顆**（Ray 指定偏左下），所以重疊時
           要挪的是**睡覺**不是坐坐 —— 挪固定的那一顆等於它又跑掉了。
           下面沿用同一套退路，只是把「基準」與「被挪的」對調。 */
        const st=story.stageEl(), sr=st.getBoundingClientRect();
        const half=c.width/2;
        let nx=(a.right-sr.left)+half+10;                                  // 坐坐右側
        if(nx > sr.width-half-8){
          /* ⚠⚠ 右側的退路也要**讓開門欄**（ver -857，Ray：「坐坐鈕移到諾薇兒門口，
             你是想幹什麼？」）：傍晚分支二之後對話框把兩顆鈕往上夾到重疊，
             這條退路把坐坐推到睡覺右側 —— 而右側就是伙伴門那一欄（-407 的夾
             只做在 put() 裡，這裡漏了同一道）。右側也塞不下＝改放睡覺鈕正上方。 */
          nx=(a.left-sr.left)-half-10;                                   // 改放坐坐左側
          if(nx < half+8){
            bp.style.left=((a.left+a.right)/2-sr.left)+'px';              // 兩邊都塞不下 → 坐坐正上方
            bp.style.top =Math.max(c.height/2+8, (a.top-sr.top)-c.height/2-10)+'px';
            nx=null;
          }
        }
        /* 右側的退路要**讓開門欄**（ver -857，Ray：「坐坐鈕移到諾薇兒門口，
           你是想幹什麼？」）—— 現在被挪的是睡覺，同一道照樣要守。 */
        if(nx!=null){
          const dl=doorLeft();
          if(dl!=null && nx > dl-sr.left-half-8) nx=(a.left-sr.left)-half-10;
          if(nx>=half+8) bp.style.left=nx+'px';
        }
      }
    }
  }
  maybeGuide();                      // 鈕剛擺好 → 現在才量得到位置（見 showGuide 的說明）
}

export function close(){
  busy = false;   // 同 arrive：收掉大廳就把鎖歸零（ver -667）
  if(layer) layer.classList.remove('on');
  node = null;
}
