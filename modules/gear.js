/* ══════════════════════════════════════════════════════════════════════
   gear.js — 本篇的整備畫面（ver -422，Ray 指定；由槍棺上的吊墜叫出來）
   ──────────────────────────────────────────────────────────────────────
   一張全螢幕視窗，三件事：
     ① **副武器**：三個類別各一格（一／二／三順位），**可拖曳改順序** ——
        那個順序就是戰鬥中切換鈕的順序。點一格 → 進道具欄的**那一個分類**換槍。
     ② **切換模式**：下方的開關。左＝固定順位、右＝輪轉（預設輪轉，Ray 指定）。
     ③ **搭檔**：右側立繪 ＋ 能力說明。本篇目前只有諾薇兒。

   ⚠⚠（試玩版的出擊整備 `#prepSheet` 已隨挑戰回收撤掉，ver -3132）這一頁與試玩版的**出擊整備**（`#prepSheet`）是兩頁：那一頁是出陣流程的一站
     （按「執槍」就開打），這一頁是城鎮／劇情裡的裝備管理。共用的是**資料**
     （`script/loadout.js`）不是版面。
   ⚠⚠ 編成存在 `script/loadout.js`（唯一的真相）；戰鬥中那顆切換鈕**讀它**
     （`modules/weapon.js`）—— 不要在這裡直接寫 `state.equippedWeapon`。
   ⚠ 從劇情層叫出來，所以整頁 z-index 要在 `#storyStage`（8300）之上。
   ══════════════════════════════════════════════════════════════════════ */

import { i18nT } from '../i18n/scriptTr.js';   // 介面字譯文（ver -1909；中文時原樣回傳）
import { GAME_CONFIG, asset, sfxGain, weaponDescText } from '../config.js';
import * as load from '../script/loadout.js';
import * as inv from '../script/inventory.js';
import * as prog from '../script/progress.js';
import { setPickedPartner, state } from '../state.js';
import { showBag, bagListHtml } from './loot.js';
import { refillCarriedInstall } from './combat.js';   // 回填道具（ver -3194）：解開連戰帶過場的變身槽
import * as partner from './partner.js';   // 本篇現在的搭檔是誰（ver -671，唯一那一支判定）
import { SFX } from '../audio.js';
import { ART } from '../script/speakers.js';   // 胸像取景（ver -3016）：立繪的 top/bot/fx 只有 ART 那一份（鐵律 7）

/* ══ 搭檔卡的胸像取景（ver -3016，Ray：「整備畫面的立繪再短一點，胸像就好，讓所有資訊不用捲動一頁就能看完」）══
   用 `speakers.js` 量好的那一張的取景值裁（不是把整張縮小）：頭頂往上留一點、往下到胸口（身高的 BUST_SPAN），
   橫向以臉中心（fx）置中。回 inline style 字串；這張圖在 ART 裡查不到（試玩版的蕾妮／馬季諾）回 null ＝照舊整張取景。
   ⚠ 立繪一律 1024×1536（§5 的規約），所以圖高寫成常數 SI_H。 */
const SI_H = 1536, BUST_SPAN = 0.40, BUST_HEAD = 0.035;
function bustStyle(src){
  const s0=String(src||'').split('?')[0]; if(!s0) return null;
  for(const a of Object.values(ART)){
    let f=null;
    if(String(a.base||'').split('?')[0]===s0) f=a;
    else for(const e of Object.values(a.expr||{})){ const es=(typeof e==='string')?e:(e&&e.src); if(String(es||'').split('?')[0]===s0){ f=(typeof e==='object')?Object.assign({},a,e):a; break; } }
    if(!f || f.top==null || f.bot==null) continue;
    const h=f.bot-f.top, y0=Math.max(0, f.top-h*BUST_HEAD), y1=f.top+h*BUST_SPAN, span=y1-y0;
    const fx=(f.fx!=null?f.fx:0.5);
    return 'height:'+(SI_H/span*100).toFixed(2)+'%;top:'+(-y0/span*100).toFixed(2)+'%;left:50%;transform:translateX(-'+(fx*100).toFixed(2)+'%);object-fit:fill;';
  }
  return null;
}

const $ = id => document.getElementById(id);
const W = () => GAME_CONFIG.weapons||{};

/* 本篇能用的搭檔。⚠ **只有諾薇兒**（Ray 指定）—— 試玩版的選人畫面照舊列全部，
   兩邊的清單是兩回事，不要合成一份。
   ⚠ ver -510：第一位＝`config.storyPartner`（唯一真相 —— combat.startGame 進劇情戰
   也切到它，不再依賴玩家先開過這一頁）。 */
/* ⚠ 現在是誰由 `partner.storyPartnerKey()` 決定（ver -671，安雅入隊之後換她）——
   所以這裡不能是**模組載入時**算好的常數：那時旗標還沒立起來。
   ⚠⚠ ver -741（Ray：「選安或諾都可以」）：改列**整個池子**（storyPartnerPool），
   池子裡不只一位時搭檔卡上長頁籤可切（見 render 的 gs-ptabs）。 */
const STORY_PARTNERS = () => partner.storyPartnerPool();

let el=null;
/* 待選搭檔（ver -743，Ray：「伙伴選了以後要有一個確認鈕，點下才生效」）：
   點頁籤只是**預覽**（卡換成那一位），按「確　認」才寫進 loadout＋pickedPartner，
   並播那一位的 `selectVoice`（config：安雅＝被動技語音、諾薇兒＝主動技語音）。
   開頁歸零（預覽不跨開關）。 */
let pendingPartner=null;
/* 現在開著哪一個分頁（ver -457，Ray：「在整備頁面加入道具分頁，道具要分類」）。
   ⚠ 不進存檔：這是「玩家現在在看哪一頁」，關掉重開回到整備即可。 */
let tab='gear';
/* 道具分頁裡現在看哪一個**類別**（ver -497，Ray：「道具按類別分頁，使用類的放第一」）。
   類別的順序＝config 的 `catOrder`（鐵律 1），而那張表本來就把 `item`（使用類）
   排第一 —— 這裡只是照抄，不另訂順序。 */
let itemCat='item';
/* 這一次開啟要高光哪一項道具（劇情教學用；`close()` 清掉）。 */
let spotItem=null;
/* NIEM 的對象選單開著嗎（`null`＝沒開）。⚠ 它是**這一頁上的一層**，
   不是另一個 frame —— 關頁面就跟著沒了。 */
let niemPick=false;

/* ══ 搭檔卡上的等級條（ver -970）══
   ⚠ 滿級不印「還差多少」，改印 MAX：印一條永遠滿的進度條讀起來像壞了。
   ⚠⚠ **ver -1132：不再印「這一級的星名」** —— 等級到了星**不會自動亮**了
     （要花《戰鬥紀錄》點亮），印星名會讓玩家以為那一顆已經有了。
     改印**已點亮幾顆 ＋ 手上幾份**，那才是現在真正的進度。 */
function girlLvHtml(key){
  if(!prog.isGirl(key)) return '';
  const g = prog.girlProgress(key);
  const nStar=prog.girlStarCount(key);   // ver -1776：等級上限 20，星還是九顆
  let lit=0; for(let i=1;i<=nStar;i++) if(prog.girlStarOn(key,i)) lit++;
  const star = '★'+lit+'/'+nStar+'　◆'+prog.girlRecords(key);
  const max = (g.to==null);
  /* ⚠⚠ **管理人模式可以直接點等級**（同九星那條梯子的作法，ver -714）：
     點一下 +1、滿級再點歸 Lv1。**那是明寫的開發梯子**（鐵律 9 的例外）——
     正規的路只有結算發 EXP，不然練一級要打好幾局，測技能根本測不動。 */
  const dev = document.body.classList.contains('testmode');
  return '<div class="gs-glv'+(dev?' dev':'')+'"'+(dev?' data-glv="'+key+'"':'')+'>'
       +   '<div class="gs-glv-top"><b>Lv'+g.lv+'</b>'
       +     (star ? '<span class="gs-glv-star">'+star+'</span>' : '')
       +     '<span class="gs-glv-exp">'+(max ? 'MAX' : (g.exp+' / '+g.to))+'</span>'
       +   '</div>'
       +   '<div class="gs-glv-bar"><i style="width:'+Math.round(g.ratio*100)+'%"></i></div>'
       + '</div>';
}

/* ══⚠⚠ **女主的九星：唯讀顯示 ＋ 管理人模式手動點亮**（ver -980，Ray：
   「開發者模式下讓角色技能可以手動點亮」）══
   版面**沿用主武器九星那一套**（`.gs-stars`／`.gs-star`，鐵律 8：同一個樣子
   只有一份 CSS）—— 差別只有「點亮的判準」與「點下去做什麼」：
     · 九星是**非線性**的：一顆一顆各自算次數（`starCount`）
     · 女主是**線性** Lv1→Lv9：第 i 顆亮不亮 ＝ `girlLevel(who) >= i`
   ⚠ 所以管理人點第 i 顆 ＝ **把等級設成 i**（等於「點到這裡」）；
     點**目前最高的那一顆**＝歸 Lv1（一顆鈕就能來回，同九星那條梯子的手感）。
   ⚠⚠ 這是**明寫的開發梯子**（鐵律 9 的例外，同 `setStarCount`／`setGirlLevel`）——
     正規的路只有結算發 EXP。沒有它，技能到了根本測不動。
   ⚠ 星名還沒填的（安雅／索菈娜的卡到之前是空的）就印「Lv N」當名字，
     **不要自己編一個**（同 `girlStarName` 那一條）。 */
/* ⚠ **好感的手動調整 ver -983 搬到飛行畫面的管理人進度面板**（Ray：「那就在
   飛行畫面調吧」）—— 整備頁不再顯示好感（Ray：「不要顯示好感」）。
   那一頁四個人都在（含蕾娜，她不是搭檔、伙伴欄本來就沒有她的格子）。 */
/* ══⚠⚠ **內文裡的技能名也要上對應色**（ver -992，Ray 指定）══
   說明文字裡提到「聖徒化」「獄門天鎖」「魂之歸所」時，那三個詞要各自穿上
   變身金／被動淡藍／主動淡紅 —— 玩家掃過去就知道這一句在講哪一招。
   ⚠ 名字**從卡上讀**（`install/passive/active` 的 `name`，鐵律 1）：
     安雅與索菈娜換一組名字就自動跟著換，這裡不寫死任何一個詞。
   ⚠ 先換成佔位符再一次貼回去 —— 直接連續 replace 的話，前一輪插進去的
     HTML（class 名）可能被後一輪的規則再咬一次。
   ⚠ 名字長的先換：日後若有「聖徒化」與「聖徒化・改」這種包含關係，
     短的先換會把長的切壞。 */
function colorSkillWords(text, p){
  if(!text || !p) return text || '';
  const map=[[p.install&&p.install.name,'sk-i'],[p.passive&&p.passive.name,'sk-p'],
             [p.active &&p.active.name, 'sk-a']].filter(x=>x[0]);
  map.sort((a,b)=>b[0].length-a[0].length);
  let out=String(text), slots=[];
  map.forEach(([nm,cls])=>{
    out = out.split(nm).join('\u0000'+slots.length+'\u0000');
    slots.push('<i class="'+cls+'">'+nm+'</i>');
  });
  return out.replace(/\u0000(\d+)\u0000/g, (_,i)=>slots[+i]);
}
function girlStarListHtml(key){
  if(!prog.isGirl(key)) return '';
  const arr=((GAME_CONFIG.girls||{}).levels||{})[key]||[];
  if(!arr.length) return '';
  const lv=prog.girlLevel(key);
  const dev=document.body.classList.contains('testmode');
  const rows=arr.map((st,i)=>{
    /* ══⚠⚠⚠ **ver -1132：亮不亮看「有沒有點亮」，不是看等級**（Ray：「女主的星要
       用戰鬥紀錄點亮，等級越高的星所需的戰鬥紀錄量越多」）══
       等級只決定**點不點得動**（門檻），真的要亮還得花《她的戰鬥紀錄》。
       判定全部問 `prog.canLightStar`（唯一一支，鐵律 7）—— 這裡只負責畫。 */
    const on=prog.girlStarOn(key, i+1);
    const can=prog.canLightStar(key, i+1);
    const cost=can.cost;
    /* 右邊那一顆的三種樣子：已點亮／點得動／點不動（等級不夠或份數不夠）。
       ⚠ **點不動也要看得見成本**（§6.5.5「還不能做不要靠藏起來擋」）：
         玩家要知道「差多少」才知道該去做什麼。 */
    const btn = on
      ? i18nT('<b class="gs-light on">已點亮</b>')
      : '<b class="gs-light'+(can.ok?' go':'')+'" data-glight="'+key+':'+(i+1)+'">'
        /* 三種字面：等級不夠＝報還要幾級；份數不夠＝只報成本（不寫「點亮」，
           那個詞是動作，按不動的東西不該假裝自己是鈕）；點得動＝「點亮 ◆N」。 */
        + (can.why==='cond'  ? i18nT('條件未達')                 // ver -1774：第 9 顆（特定條件，不花紀錄）
         : can.ok            ? (cost ? (i18nT('點亮 ◆')+cost) : i18nT('點亮'))
         :                     ('◆'+cost)) + '</b>';
    /* ══ 顏色與凹槽（ver -990，Ray：「在技能表裡也要標色」「讓每個星前面有一個凹槽，
       等級到了就點亮相對應的顏色」）══
       · `sk-<install|passive|active>` ＝這一顆強化哪一招（資料在卡上的 `skill`）；
         顏色與搭檔卡上那三行**同一套**（值在 CSS，鐵律 1）。
       · `.gs-gem` ＝那個凹槽：沒點亮是凹下去的暗孔，點亮就填上那一招的顏色。
       ⚠ 星名／說明的顏色**不分點亮與否**（分類是它的性質）；亮不亮交給
         整列的 opacity 與凹槽 —— 那才是「等級到了」這件事的載體。 */
    const sk = st.skill ? (' sk-'+st.skill) : '';
    return '<div class="gs-star gs-gstar'+sk+(on?' on':'')+(dev?' dev':'')+'"'
         /* ⚠ `who` 寫進屬性：卡上顯示的是**玩家正在看的那一頁籤**（`pk`，
            可能不是出戰中的那一位）—— 在事件那邊重推一次必然走鐘（鐵律 7）。 */
         +   (dev?' data-gstar="'+key+':'+i+'"':'')+'>'
         /* ══ 一列兩行（ver -991，Ray 指定的排法）══
              ○ LV.1 GUISUER 先鋒星
                    聖徒化的連擊疊傷…
            第一行是**一條**：凹槽／等級／西文星名／中文星名；說明縮排在第二行。
            ⚠ 三段字在同一行 ＝ 一眼看得出「第幾級的哪一顆」，
              舊版把西文名獨佔一行，九列就變成 27 行的字牆。 */
         +   '<div class="gs-shead">'
         +     '<u class="gs-gem"></u>'
         +     '<em class="gs-slv">★'+(i+1)+'</em>'   /* ver -1774：星不再用等級鎖，標序號不標 LV */
         +     '<i class="gs-starname">'+(st.star||'')+'</i>'
         +     '<b>'+(st.name||('Lv'+(i+1)))+'</b>'
         +     btn
         +   '</div>'
         +   '<span>'+colorSkillWords(st.desc||'—', (GAME_CONFIG.partners||{})[key])+'</span>'
         + '</div>';
  }).join('');
  return '<div class="gs-stars">'+rows+'</div>';
}
/* ══⚠⚠ **星辰收成一顆「技能表」鈕**（ver -983，Ray：「把星辰收斂成『技能表』，
   點開才開視窗展開」）══ 九列攤在搭檔卡下面正是把手機版撐成一長條的主因。
   ⚠ 鈕上順手報「已點亮幾顆」：收起來之後那是唯一看得到的進度線索。 */
let skillOpen = false;
function skillBtnHtml(key){
  if(!prog.isGirl(key)) return '';
  const arr=((GAME_CONFIG.girls||{}).levels||{})[key]||[];
  if(!arr.length) return '';
  /* ⚠ ver -1132：報的是**已點亮幾顆**（那才是現在的進度），順手報手上幾份
     《戰鬥紀錄》—— 收起來之後這是唯一看得到的線索。 */
  let lit=0; for(let i=1;i<=arr.length;i++) if(prog.girlStarOn(key,i)) lit++;
  const rec=prog.girlRecords(key);
  return '<div class="gs-skillbtn" data-skills="'+key+i18nT('">技　能　表　')
       +   lit+' / '+arr.length   // ver -1776：星數（9），不是等級上限（20）
       +   '<em class="gs-recn">◆'+rec+'</em></div>';
}
/* ══ 收回重新配點（ver -1777，Ray）══ 按一下＝亮出代價、3 秒內再按一下＝執行（不另開確認視窗）。
   判定與算法全在 `prog.respecCost／respecGirl`（鐵律 7），這裡只畫與接按鍵。 */
let respecArm=null, respecT=0;
function respecBtnHtml(key){
  const c=prog.respecCost(key);
  if(!c || !c.stars) return '';
  const armed = respecArm===key;
  const txt = armed
    ? (i18nT('再按一次確認：退回 ◆')+c.refund+'　'+(c.lostExp ? (i18nT('本級經驗 ')+c.lostExp+i18nT(' 歸零')) : i18nT('本級經驗為零（免費）')))
    : (i18nT('重　新　配　點　（退回 ◆')+c.refund+i18nT('）'));
  return '<div class="gs-swclose gs-respec'+(armed?' armed':'')+'" data-respec="'+key+'">'+txt+'</div>';
}
function skillWinHtml(key){
  if(!skillOpen || !prog.isGirl(key)) return '';
  const p=(GAME_CONFIG.partners||{})[key]||{};
  /* ⚠ ver -993（Ray：「技能表開個大小剛好的視窗就好，不用全屏」）：
     外層 `.gs-skillwin` 現在是**壓暗的底**（點它就關掉），真正的視窗是裡面那一盒
     `.gs-swbox`（置中、依內容給尺寸、有邊框）。 */
  return '<div class="gs-skillwin" data-skillclose="1">'
       +   '<div class="gs-swbox">'
       +     '<div class="gs-swtitle">'+(p.name||'')+i18nT('　技　能　表')
       +       i18nT('<em class="gs-recn">戰鬥紀錄 ◆')+prog.girlRecords(key)+'</em></div>'
       +     girlStarListHtml(key)
       +     respecBtnHtml(key)
       +     i18nT('<div class="gs-swclose" data-skillclose="1">關　閉</div>')
       +   '</div>'
       + '</div>';
}
function ensure(){
  if(el && el.parentNode) return el;
  el=document.createElement('div'); el.id='gearSheet';
  document.body.appendChild(el);
  return el;
}

/* ── 一格副武器（順位 n、類別 cat）── */
function slotHtml(cat, n){
  const key=load.pickOf(cat);
  const w=key ? W()[key] : null;
  const img=w ? (asset(w.image)||'') : '';
  /* 改裝階（ver -714）：**唯讀顯示**，升級在槍店（花錢，見 config.tuning.weaponMod）。
     ⚠ -714 初版曾做成 testmode 的 ± —— Ray 更正「不是管理人限定」，所以那個拿掉了：
       一個動作只留一個入口（鐵律 8）。 */
  const mod=key ? prog.weaponMod(key) : 0, modMax=key ? prog.weaponModMax(key) : 0;
  const devMod = (key && modMax && mod>0)
    ? i18nT('<span class="gs-mod">改 ')+mod+'/'+modMax+'</span>' : '';
  return '<div class="gs-slot" data-cat="'+cat+'">'
       +   '<i class="gs-no">'+n+'</i>'
       +   (img ? '<img src="'+img+'" alt="">' : '<span class="gs-none">—</span>')
       +   '<div class="gs-txt"><span class="gs-cat">'+i18nT(cat)+'</span>'
       +     '<b>'+(w ? (w.shortName||w.name) : i18nT('未持有'))+'</b></div>'
       +   devMod
       +   '<span class="gs-arrow">›</span>'
       + '</div>';
}

/* ══⚠⚠ 主武器（ver -699，Ray：「裝備欄加入雙槍…兩支算同一個武器，但是各有一個
   掛件槽，可以掛強化護符」「固定武器不可更換，但可以在槍店強化」）══════════
   ⚠ ver -700：只顯示**強化等級**（Ray：「顯示強化等級就好，不用寫槍店強化」），
     而且**一直顯示**（Lv1 也顯示）—— 玩家要看得出「這個東西可以練，練到 9」。
   ⚠⚠ ver -738：**整張卡可點展開九星現況，卡上有倒三角**（Ray：「主武器卡應該要
     可以點擊展開，看得到九星目前的狀況。要有一個倒三角讓玩家知到可點」）——
     -699 的「整張卡不可點」到此**推翻**：卡可點，但點下去做的是「看改裝狀況」，
     不是「換一把槍」（不可更換照舊）。-712 只有「強化」那一行是鈕、caret 小到
     看不見 —— 玩家不知道可點，正是這一版要修的。
     掛件槽仍是自己的熱區（stopPropagation），點槽不會把卡收合。
     **唯讀**照舊：升級要素材，素材在槍店，升級留在槍店那一頁。
   ⚠ 與槍店改裝頁（`loot.modRows`）**共用的是資料**（`config.gunStars` ＋
     `prog.starCount`），不是版面：那一頁要列素材需求、要能選；這一頁只報現況。 */
/* 九顆星的現況（唯讀）。已點亮＝金色＋✓（可多次的印 ×N）；未點亮＝暗。
   ⚠ 內部數值**不顯示**（Ray 指定）：只印星名、名稱與效果那一句。 */
let starsOpen = false;
function starListHtml(){
  /* ⚠⚠ **管理人模式可以自由點亮／熄滅**（ver -714，Ray 指定）：點一列 +1，
     到上限再點就歸零（`repeat` 的星上限 9，其餘 1）—— 一顆鈕就能來回，
     不必再擺一個「清除」。⚠ 只有 `body.testmode` 掛得上這個熱區。 */
  const dev=document.body.classList.contains('testmode');
  return (GAME_CONFIG.gunStars||[]).map(st=>{
    const n=prog.starCount(st.id);
    return '<div class="gs-star'+(n>0?' on':'')+(dev?' dev':'')+'"'
         +   (dev?' data-star="'+st.id+'"':'')+'>'
         +   '<i class="gs-starname">'+st.star+'</i>'
         +   '<b>'+st.name+(n>0 ? (st.repeat ? '　×'+n : '　✓') : '')+'</b>'
         +   '<span>'+st.desc+'</span>'
         + '</div>';
  }).join('');
}
function mainGunHtml(){
  const MG=GAME_CONFIG.mainGun; if(!MG) return '';
  const defs=(GAME_CONFIG.items||{}).defs||{};
  /* ver -707：顯示**已點亮幾顆星**（九階是非線性的，沒有「等級」可言）。 */
  const stars=(GAME_CONFIG.gunStars||[]);
  const lit=stars.filter(st=>prog.starCount(st.id)>0).length;
  const barrels=(MG.barrels||[]).map(b=>{
    const id=prog.charmOf(b.id), d=id?defs[id]:null;
    return '<div class="gs-barrel" data-barrel="'+b.id+'">'
         +   '<b>'+b.name+'</b>'
         +   '<span class="gs-charm'+(d?' on':'')+'">'
         +     (d && d.icon ? '<img class="gs-charm-ico" src="'+d.icon+'" alt="">' : '')
         +     i18nT('<i>掛件</i>')+(d ? (d.name||id) : '—')+'</span>'
         +   '<span class="gs-arrow">›</span>'
         + '</div>';
  }).join('');
  return i18nT('<div class="gs-sec">主武器</div>')
       + '<div class="gs-main">'
       +   (MG.image ? '<img class="gs-mimg" src="'+(asset(MG.image)||'')+'" alt="">' : '')
       +   '<div class="gs-mname">'+MG.name
       +     (MG.tag ? '<span class="gs-mfix">'+MG.tag+'</span>' : '')+'</div>'
       +   i18nT('<div class="gs-mtune">強　化　<b>')+lit+'</b>'
       +     i18nT('<span>／')+stars.length+'</span></div>'
       +   (starsOpen ? '<div class="gs-stars">'+starListHtml()+'</div>' : '')
       /* 倒三角＝「這張卡點得開」的記號（ver -738，Ray 指定）：收著 ▼、開著 ▲。
          放在星列之後 —— 開著時它在展開內容的底部，再點一下就收，動線自然。 */
       +   '<div class="gs-mopen">'+(starsOpen?'▲':'▼')+'</div>'
       +   '<div class="gs-barrels">'+barrels+'</div>'
       + '</div>';
}

function render(){
  /* ⚠⚠ **重繪不要把玩家捲回頂端**（ver -928，Ray：「整備頁選擇伙伴後會跳回頂端，
     還要再往下滑按一次確定，這不對」）：這一支是 `el.innerHTML = …` 整頁重建 ——
     捲動位置跟著 DOM 一起沒了，而換搭檔（頁籤→確認）要重繪兩次，於是玩家每點一下
     就被丟回最上面。作法：重建前把**現在在捲的那些元素**的位置記下來，
     重建後照 class 對回去（DOM 是新的，只能靠 class 認）。
     ⚠ 記整頁與逐塊都要：手機是整頁捲（`.gs-body` 直排），桌機是欄內各自捲。 */
  const keep=[];
  if(el) el.querySelectorAll('.gs-body,.gs-itemlist,.gs-perks,.gs-left,.gs-right')
           .forEach(n=>{ if(n.scrollTop>0) keep.push([n.className, n.scrollTop]); });
  const cats=load.order();
  const SP=STORY_PARTNERS();
  /* 顯示的是**現任**（旗標＋玩家選擇，ver -741）；有待選就先預覽待選那一位
     （ver -743：確認才生效）。 */
  const cur=partner.storyPartnerKey();
  const pk=(pendingPartner && GAME_CONFIG.partners[pendingPartner]) ? pendingPartner : cur;
  const p=GAME_CONFIG.partners[pk]||{};
  const fit=p.siFit||{};
  const rot = load.mode()==='rotate';
  /* 目前的體力（ver -497，Ray：「在整備頁顯示目前主角的hp」）。
     戰鬥外的 HP 只有一份真相：progress 的持久 HP（沒有鑰匙＝滿血）。
     ⚠⚠ 上限**不是** `tuning.playerHp` 那個常數（ver -953）：料理會把它墊高
       （`boon.hpMax`，一輪內）。式子只有 `progress.playerMaxHp()` 一支（鐵律 7）。
       ⚠ 不要改讀 `state.playerMax`：那一格是**戰鬥中**的值，整備頁在開戰前就打得開。 */
  const hpMax=prog.playerMaxHp();
  const hpG=prog.getHp();
  const hpCur=(hpG!=null) ? Math.min(hpG, hpMax) : hpMax;
  const hpHtml =
      i18nT('<div class="gs-hp"><span class="gs-hplab">體　力</span>')
    +   '<i class="gs-hpbar"><i style="width:'+Math.round(hpCur/hpMax*100)+'%"></i></i>'
    +   '<b>'+hpCur+i18nT('</b><span class="gs-hpmax">／')+hpMax+'</span></div>';
  /* 道具分頁（ver -457；-497 改成**類別分頁**，Ray：「道具按類別分頁，使用類的
     放第一」）：頁籤照 config 的 `catOrder`（item 本來就排第一），清單走
     `bagListHtml`（與道具欄同一份實作，鐵律 8），`use:true` 讓回復道具長出
     「使　用」（按下去走 `prog.useHealItem`，唯一的實作）。 */
  const IT=GAME_CONFIG.items||{};
  const icats=(IT.catOrder||['item']);
  const itemsBody =
      '<div class="gs-items">'
    +   '<div class="bag-money">'+inv.moneyName()+'　<b>'+inv.getMoney()+'</b></div>'
    +   '<div class="gs-icats">'
    +     icats.map(c=>'<button class="gs-icat'+(itemCat===c?' on':'')+'" data-cat="'+c+'"'
                     + ' type="button">'+((IT.catName||{})[c]||c)+'</button>').join('')
    +   '</div>'
    +   '<div class="gs-itemlist">'+bagListHtml(itemCat, { use:true })+'</div>'
    +   (niemPick ? niemPickHtml() : '')
    + '</div>';
  el.innerHTML =
      i18nT('<button class="gs-close" type="button" aria-label="關閉">✕</button>')
    + '<div class="gs-tabs">'
    +   '<button class="gs-tab'+(tab==='gear' ?' on':'')+i18nT('" data-tab="gear"  type="button">整　備</button>')
    +   '<button class="gs-tab'+(tab==='items'?' on':'')+i18nT('" data-tab="items" type="button">道　具</button>')
    + '</div>'
    + hpHtml
    + (tab==='items' ? itemsBody :
      '<div class="gs-body">'
    +   '<div class="gs-left">'
    +     mainGunHtml()
    +     i18nT('<div class="gs-sec">副武器・順位</div>')
    +     '<div class="gs-slots">' + cats.map((c,i)=>slotHtml(c,i+1)).join('') + '</div>'
    +     i18nT('<div class="gs-hint">長按拖曳可換順位</div>')
    +     '<div class="gs-mode">'
    +       '<span class="'+(rot?'':'on')+i18nT('">固定順序</span>')
    +       '<button class="gs-sw'+(rot?' right':'')+'" type="button"><i></i></button>'
    +       '<span class="'+(rot?'on':'')+i18nT('">輪轉順序</span>')
    +     '</div>'
    +     '<div class="gs-modedesc">' + (rot
          ? i18nT('按一下換下一順位，一直輪下去。')
          : i18nT('永遠從一順位開始；連按 N 下切到第 N 順位，發射完（或吃了黃／橘圈）自動歸位。'))
    +     '</div>'
    +   '</div>'
    +   '<div class="gs-right">'
    +     i18nT('<div class="gs-sec">搭　檔</div>')
    /* ══ 換搭檔（ver -741，Ray 的 stage2 稿：「進入整備畫面可以切換戰鬥搭檔…
       選安或諾都可以」）══ 池子裡不只一位才長頁籤（`storyPartnerPool`）；
       選擇存 loadout（跨輪偏好），套用走 `setPickedPartner`（唯一管道，§3.6）。 */
    +     (SP.length>1
            ? '<div class="gs-ptabs">'+SP.map(k=>{
                const pp=GAME_CONFIG.partners[k]||{};
                const lk=(lockedTo && k!==lockedTo);
                /* 出局中（ver -1679）：**照樣列出來、照樣按得下去預覽** ——
                   擋的是「確認」那一步（見下面的確認鈕）。 */
                const bn=partner.benchLabel(k);
                return '<button class="gs-ptab'+(k===pk?' on':'')+(lk?' gs-plock':'')
                     + (bn?' gs-pbench':'')+'" data-pk="'+k+'"'
                     + ' type="button">'+(pp.name||k)+'</button>';
              }).join('')+'</div>'
              /* 確認鈕（ver -743；-747 Ray：「當前伙伴也要顯示確認鈕，寫『已配對』」）
                 —— 現任那一頁換成不可按的「已配對」：鈕一直在，玩家才讀得出
                 「這一格是拿來按的」，只是現在沒有要換（§6.5.5：不要靠藏起鈕擋）。 */
            /* ══⚠⚠ **出局中的那一位：確認鈕換成原因**（ver -1679，Ray：「選她時
               確定鈕會顯示熔斷」）══ 順序在「已配對」之前 —— 她若剛好是現任，
               玩家更需要知道「她現在不能上」，而不是「已配對」。
               ⚠ 字在**資料**上（`config.partnerBench[].label`，鐵律 1）：
                 日後換個原因（重傷／離隊）只改那一行。 */
            + ((()=>{ const bn=partner.benchLabel(pk);
                if(bn) return '<button class="gs-pconfirm gs-paired" type="button" disabled>'+bn+'</button>';
                return pk!==cur
                  ? i18nT('<button class="gs-pconfirm" type="button">確　認</button>')
                  : i18nT('<button class="gs-pconfirm gs-paired" type="button" disabled>已配對</button>'); })())
            : '')
    +     (()=>{ const src=p.image ? (asset(p.image)||'') : ''; const bs=bustStyle(src);
                 return '<div class="gs-pcard'+(bs?' bust':'')+'">'
                   + (src ? '<img class="gs-pimg" src="'+src+'" alt=""'
                          + ' style="'+(bs || ('--gp-zoom:'+(fit.zoom||1)+';--gp-top:'+((fit.top||0)*100)+'%'))+'">' : ''); })()
    +       '<div class="gs-pname">'+(p.name||'—')+'</div>'
    +     '</div>'
    /* ══ 女主的九級（ver -970）══ 只有 `config.girls.who` 裡的那三位有這一條
       （蕾娜沒有；蕾妮／馬季諾是試玩版的）。⚠ 等級與進度全部問 `progress`
       那兩支（`girlLevel`／`girlProgress`，鐵律 7）—— 這裡一個數字都不自己算。 */
    +     girlLvHtml(pk)
    /* ⚠⚠ 技能說明包成自己的一塊（ver -715，Ray：「伙伴立繪太大了，下方要有足夠
       空間說明主備動技能」）—— 立繪改成**不伸展**（見 CSS 的 `gs-pcard`），
       多出來的高度歸這一塊，塞不下就它自己捲。
       ⚠ **常駐技能還沒實裝**（Ray：「先留空」）：欄位先擺著、內容空 ——
       留一格看得見的空位，比整個不出現好（玩家才知道還有這一欄）。 */
    +     '<div class="gs-perks">'
    /* 變身（ver -841，Ray：「伙伴卡也要記載聖徒化 夢魘化 共鬥的效果」）——
       文案在搭檔卡的 `install`（鐵律 1），排最前：那是這位搭檔的招牌系統。 */
    /* ══ 三種技能各自的顏色（ver -989，Ray：「聖徒化用金色字、主動技用淡紅、
       被動技用藍色。**包含「主動技」等字樣也要跟對應的技能同色**，不然光看到
       中二招式名玩家會搞不懂主被動」）══
       ⚠ 招式名與「（主動）」那三個字**在同一個 `<b>` 裡**，所以上色一次就兩者同色
         —— 那正是 Ray 要的（不要只有名字有顏色）。
       ⚠ 顏色寫在 class 上、值在 CSS（鐵律 1）：`gs-perk` 加 `install/passive/active`。 */
    /* ⚠⚠ **標題格式與順序由 Ray 定**（ver -997）：
         覺醒技：聖徒化／主動技：魂之歸所／被動技：獄門天鎖
       · 「（變身）」那個字面**撤掉** —— 這一族的正式稱呼是**覺醒技**。
       · 前綴在**名字前面**、與名字同一個 `<b>`（所以同色，那是 -989 要的）。
       · 順序改成 **覺醒 → 主動 → 被動**（-996 之前是 覺醒 → 被動 → 主動）。 */
    +       (p.install ? i18nT('<div class="gs-perk install"><b>覺醒技：')+p.install.name+'</b>'
                       + '<span>'+colorSkillWords(p.install.desc,p)+'</span></div>' : '')
    +       (p.active  ? i18nT('<div class="gs-perk active"><b>主動技：')+p.active.name+'</b>'
                       + '<span>'+colorSkillWords(p.active.desc,p)+'</span></div>' : '')
    +       (p.passive ? i18nT('<div class="gs-perk passive"><b>被動技：')+p.passive.name+'</b>'
                       + '<span>'+colorSkillWords(p.passive.desc,p)+'</span></div>' : '')
    +       i18nT('<div class="gs-perk empty"><b>常駐</b><span>—</span></div>')
    /* 女主的九星（ver -980）：唯讀，管理人模式整列可點（見 girlStarListHtml）。
       ⚠ 放在 `.gs-perks` 裡面 —— 那一塊本來就會自己捲，九列塞得下。 */
    +       skillBtnHtml(pk)          // 星辰收成一顆鈕（ver -983）
    +     '</div>'
    +   '</div>'
    +   skillWinHtml(pk)             // 技能表視窗（蓋在整備頁裡面，ver -983）
    + '</div>');
  bind();
  /* 捲動位置對回去（見這一支開頭）。⚠ 同一幀就設得回去 —— 版面在 innerHTML
     那一刻就已經算好了，不必等下一拍。 */
  for(const [cls, top] of keep){
    const n=el.querySelector('.'+String(cls).trim().split(/\s+/).join('.'));
    if(n) n.scrollTop=top;
  }
  /* ⚠ 提示要**等這一頁真的顯示了**才擺（`.on` 之前量到的 rect 全是 0，同 §6.5.4 的坑）——
     所以延到下一拍；`open()` 那邊也會在掛上 `.on` 之後再叫一次。 */
  setTimeout(maybeTip, 0);
}

/* ══ 夥伴欄聚光燈（ver -743）══ 壓暗其餘、給搭檔那一欄一圈金光＋一句話。
   ⚠ 遮罩 `pointer-events:none`：**什麼都不擋**（§6.5.5 的教訓：說明不是鎖），
   「指的是這一欄」交給金光。收場：點提示文字／按下確認／關頁。 */
let guideEls=null;
/* 鎖定搭檔（ver -839，Ray：「本場戰鬥強制索拉娜出戰，所以另外兩位伙伴不能選」）：
   開頁帶 lockPartner ＝其他頁籤鎖住 —— **看得到、按不動**（§6.5.5 不藏鈕），
   按下去浮一句回饋。close() 歸零（這是「這一次開頁」的狀態，不進存檔）。 */
let lockedTo=null;
function openGuide(msg){
  if(!el || guideEls) return;
  const tgt=el.querySelector('.gs-ptabs') || el.querySelector('.gs-pcard');
  if(!tgt) return;
  const r=tgt.getBoundingClientRect();
  const dim=document.createElement('div');
  dim.style.cssText='position:fixed;inset:0;z-index:8455;background:rgba(0,0,0,.45);pointer-events:none;';
  const ring=document.createElement('div');
  ring.style.cssText='position:fixed;z-index:8456;pointer-events:none;border:2px solid var(--gold);'
    +'border-radius:12px;box-shadow:0 0 18px rgba(212,169,74,.9),inset 0 0 12px rgba(212,169,74,.5);'
    +'left:'+(r.left-6)+'px;top:'+(r.top-6)+'px;width:'+(r.width+12)+'px;height:'+(r.height+12)+'px;';
  const tip=document.createElement('div');
  tip.style.cssText='position:fixed;z-index:8456;left:50%;top:'+(r.bottom+18)+'px;'
    +'transform:translateX(-50%);max-width:80%;padding:10px 14px;border:1px solid var(--gold-dim);'
    +'border-radius:10px;background:rgba(8,9,14,.92);color:var(--ink);font-size:13px;'
    +'line-height:1.7;letter-spacing:1px;text-align:center;pointer-events:auto;cursor:pointer;';
  tip.textContent=msg || i18nT('在這裡切換戰鬥搭檔——選好按「確　認」才會生效。');
  tip.addEventListener('click', e=>{ e.stopPropagation(); closeGuide(); });
  document.body.appendChild(dim); document.body.appendChild(ring); document.body.appendChild(tip);
  guideEls=[dim,ring,tip];
}
function closeGuide(){
  if(!guideEls) return;
  for(const e of guideEls){ try{ e.remove(); }catch(_){} }
  guideEls=null;
}

/* 小提示（ver -497）：使用道具的回饋一句話，浮在體力條旁邊，1.4 秒自己收。
   ⚠ 不用 alert 也不彈窗 —— 這只是回饋，不是要玩家做決定。 */
let noteT=0;
/* ══⚠⚠⚠ NIEM 的對象選單（ver -1186，Ray：「使用對象三女角，但只有索菈娜高光可點」）══
   ⚠⚠ **「能不能點」只問 `prog.canUseNiem`**（鐵律 7/8）：這裡只負責畫暗、
     按下去也再問它一次 —— UI 與判定各寫一份必然走鐘。
   ⚠ 名字讀 `partners[key].name`（鐵律 7：她的名字只有一處）；
     技能名與說明讀 `config.girls.niem.skill`（鐵律 1）。
   ⚠ 說明**不寫數字**（Ray：「括號內的字不用寫進 UI」）。 */
function niemPickHtml(){
  const who=(GAME_CONFIG.girls||{}).who||[];
  const rows=who.map(k=>{
    const sk=prog.girlNiemSkill(k); if(!sk) return '';
    const nm=((GAME_CONFIG.partners||{})[k]||{}).name || k;
    const can=prog.canUseNiem(k);
    const lv=prog.girlNiemLv(k);
    return '<button class="gs-niemrow'+(can.ok?'':' off')+'" data-who="'+k+'" type="button"'
         + (can.ok?'':' disabled')+'>'
         +   '<span class="gs-niemwho">'+nm+'</span>'
         +   '<span class="gs-niemsk">'+sk.name+'　<b>LV.'+lv+'</b></span>'
         +   '<span class="gs-niemdesc">'+sk.desc+'</span>'
         + '</button>';
  }).join('');
  return i18nT('<div class="gs-niem"><div class="gs-niemhd">要用在誰身上？</div>')+rows
       + i18nT('<button class="gs-niemcancel" type="button">取　消</button></div>');
}

function gsNote(txt){
  if(!el) return;
  let n=el.querySelector('.gs-note');
  if(!n){ n=document.createElement('div'); n.className='gs-note'; el.appendChild(n); }
  n.textContent=txt; n.classList.add('on');
  clearTimeout(noteT);
  noteT=setTimeout(()=>{ if(n) n.classList.remove('on'); }, 1400);
}

/* ── 綁事件 ── */
function bind(){
  el.querySelector('.gs-close').addEventListener('click', e=>{ e.stopPropagation(); close(); });
  el.querySelectorAll('.gs-tab').forEach(b=>b.addEventListener('click', e=>{ e.stopPropagation();
    if(b.dataset.tab===tab) return;
    try{ SFX.menuClick(); }catch(_){}
    tab=b.dataset.tab; render();
  }));
  /* 換搭檔（ver -741；-743 改成**確認制**，Ray：「伙伴選了以後要有一個確認鈕，
     點下才生效」）：頁籤＝預覽（卡先換給你看），「確　認」才寫進 loadout＋
     pickedPartner，並播那一位的 `selectVoice`。 */
  el.querySelectorAll('.gs-ptab').forEach(b=>b.addEventListener('click', e=>{ e.stopPropagation();
    const k=b.dataset.pk;
    if(!GAME_CONFIG.partners[k]) return;
    if(lockedTo && k!==lockedTo){ gsNote(i18nT('本場戰鬥由')+((GAME_CONFIG.partners[lockedTo]||{}).name||'')+i18nT('出擊')); return; }   // ver -839 鎖定
    try{ SFX.menuClick(); }catch(_){}
    pendingPartner = (k===partner.storyPartnerKey()) ? null : k;
    render();
  }));
  { const cf=el.querySelector('.gs-pconfirm');
    if(cf) cf.addEventListener('click', e=>{ e.stopPropagation();
      const k=pendingPartner;
      if(!k || !GAME_CONFIG.partners[k]) return;
      /* ⚠ 第二道門（ver -1679）：鈕已經 `disabled` 了，但**擋在真的寫進去那一步**
         才是安全的 —— 版面重繪與旗標變動之間有空窗（同 §6.5 那條「不要從畫面反推」）。 */
      { const bn=partner.benchLabel(k); if(bn){ gsNote((GAME_CONFIG.partners[k].name||'')+i18nT('現在無法出擊')); return; } }
      pendingPartner=null;
      load.setPartner(k);
      setPickedPartner(k);
      try{ window.dispatchEvent(new CustomEvent('tivot:partnerchange')); }catch(_){}   // 重選人 → 重暖 CI（main 接，ver -2053）
      const v=GAME_CONFIG.partners[k].selectVoice;
      try{ if(v && asset(v)) SFX.playVoice(asset(v), sfxGain(v)); else SFX.menuClick(); }catch(_){}
      closeGuide();          // 教學聚光燈（有開的話）到此收（ver -743）
      render();
    }); }
  /* 劇情指定的高光（ver -1186）：一圈金光框住那一列，玩家才知道要按哪個。
     ⚠ 只是**指**，不是鎖 —— 別的東西照樣按得到（§6.5.5「一次性說明的遮罩是
       說明不是鎖」的同一個精神）。 */
  if(spotItem){
    const ub=el.querySelector('.bag-use[data-id="'+spotItem+'"]');
    const row=ub && ub.closest('.loot-row');
    if(row) row.classList.add('spot');
  }
  /* NIEM 的對象選單（ver -1186）。 */
  const nc=el.querySelector('.gs-niemcancel');
  if(nc) nc.addEventListener('click', e=>{ e.stopPropagation();
    try{ SFX.menuClick(); }catch(_){} niemPick=false; render(); });
  el.querySelectorAll('.gs-niemrow').forEach(b=>b.addEventListener('click', e=>{ e.stopPropagation();
    const res=prog.useNiem(b.dataset.who);
    if(!res){ gsNote(i18nT('現在不能用在她身上。')); return; }
    /* 語音由卡上指定（`girls.niem.voice`，鐵律 1）：索菈娜 roar2／
       諾薇兒 saintreload／安雅 lvup —— Ray 逐位點名的那三支。 */
    if(res.voice){ try{ SFX.unlock(); SFX.playVoice(asset(res.voice), sfxGain(res.voice)); }catch(_){} }
    niemPick=false; spotItem=null; render();
    gsNote(i18nT('〈')+res.skill.name+i18nT('〉等級提升為 LV.')+res.lv);
  }));
  /* 道具的類別頁籤（ver -497）。 */
  el.querySelectorAll('.gs-icat').forEach(b=>b.addEventListener('click', e=>{ e.stopPropagation();
    if(b.dataset.cat===itemCat) return;
    try{ SFX.menuClick(); }catch(_){}
    itemCat=b.dataset.cat; render();
  }));
  /* 「使　用」：回復道具（ver -497）。滿血不消耗，浮一句說明；用掉就重畫
     （數量、體力條、錢那一行一起跟上）。 */
  el.querySelectorAll('.bag-use').forEach(b=>b.addEventListener('click', e=>{ e.stopPropagation();
    /* ══ NIEM：不是吃下去就好，要先挑對象（ver -1186）══
       ⚠ 分流看**那張卡怎麼說**（`use.niem`），不要在這裡比對 id（鐵律 1）。 */
    const def=inv.defOf(b.dataset.id)||{};
    if(def.use && def.use.niem){
      try{ SFX.menuClick(); }catch(_){}
      niemPick=true; render();
      return;
    }
    /* ══ 探索地圖的局內道具（ver -3192：驅魔香）══ 能不能用、用了怎樣只有 town 知道
       （這張圖會不會出怪）—— 交給注入的 `fieldUse`，這裡只負責說話與收頁。 */
    if(def.use && def.use.ward!=null){
      const r=fieldUse ? fieldUse(b.dataset.id, def.use) : null;
      try{ SFX.menuClick(); }catch(_){}
      if(!r){ gsNote(i18nT('現在不能用')); return; }
      render(); if(r.note) gsNote(r.note);
      return;
    }
    /* ══ 變身回填（ver -3194）══ 卡上 `use.refill` ＝這一樣給誰（搭檔鍵）。
       只對現在跟著的那一位有效；這一局的變身還沒用掉 ⇒ 不扣。 */
    if(def.use && def.use.refill){
      try{ SFX.menuClick(); }catch(_){}
      if(partner.storyPartnerKey()!==def.use.refill){ gsNote(i18nT('現在的夥伴用不上這個')); return; }
      if(!refillCarriedInstall()){ gsNote(i18nT('變身還沒用掉，現在用不上')); return; }
      inv.remove(b.dataset.id, 1);
      render(); gsNote(i18nT('變身回填了，下一隻怪就能再用'));
      return;
    }
    /* ══ 酒（ver -3194）══ 一次只有一種起效；起效中再喝 ⇒ 不扣、跳一句（Ray 的原話）。 */
    if(def.use && def.use.drink){
      try{ SFX.menuClick(); }catch(_){}
      const r=prog.drink(b.dataset.id);
      if(r && r.busy){ gsNote(i18nT('任務中還是節制一點吧')); return; }
      if(!r) return;
      render(); gsNote(i18nT('喝下了')+(def.name||'')+i18nT('。接下來三場，或走進安全點就退了'));
      return;
    }
    const res=prog.useHealItem(b.dataset.id);
    if(!res) return;
    if(res.full){ try{ SFX.menuClick(); }catch(_){} gsNote(i18nT('體力已滿')); return; }
    /* 回復音（ver -499，Ray：「使用道具恢復時跑 se_healing」）—— 真的補到血才響。 */
    try{ SFX.unlock(); SFX.play(asset('se_healing'), sfxGain('se_healing')); }catch(_){}
    render();                          // ⚠ 先重畫再浮字：render 會把整頁（含提示）洗掉
    /* ── 回血特效（ver -498，Ray：「回復體力的 hp 條加入回血特效」）──
       render 是整頁重建，條直接站在新寬度上不會動 —— 所以把填色**倒回舊寬度**、
       隔一幀再放到新寬度，讓 CSS 的 width 過場真的跑一次；同時掛 .heal
       （金光脈動＋亮一階的填色，約 0.9 秒自己退）。 */
    const bar=el.querySelector('.gs-hpbar'), fill=bar && bar.querySelector('i');
    if(fill){
      const p0=Math.round((res.hp-res.healed)/res.max*100);
      const p1=Math.round(res.hp/res.max*100);
      fill.style.transition='none'; fill.style.width=p0+'%';
      void fill.offsetWidth;                       // 隔一幀（同 story.veil 那條的理由）
      fill.style.transition=''; fill.style.width=p1+'%';
      bar.classList.add('heal');
      setTimeout(()=>{ bar.classList.remove('heal'); }, 900);
    }
    gsNote(i18nT('恢復了 ')+res.healed+i18nT(' 點體力'));
  }));
  const sw=el.querySelector('.gs-sw');
  if(sw) sw.addEventListener('click', e=>{ e.stopPropagation();
    try{ SFX.menuClick(); }catch(_){}
    load.setMode(load.mode()==='rotate' ? 'fixed' : 'rotate');
    render();
  });
  el.querySelectorAll('.gs-slot').forEach(s=>bindSlot(s));
  /* 掛件槽（ver -699）：點一下開道具欄的護符類。⚠ 不做拖曳 —— 兩支槍沒有順位。 */
  /* ver -738：**整張主武器卡**都是展開／收合的熱區（Ray 指定，取代 -712 只有
     「強化」那一行）。掛件槽與管理人的星列自己 stopPropagation，不會誤觸。 */
  { const m=el.querySelector('.gs-main');
    if(m) m.addEventListener('click', e=>{
      if(e.target.closest('.gs-barrel') || e.target.closest('.gs-star.dev')) return;
      try{ SFX.menuClick(); }catch(_){}
      starsOpen=!starsOpen; render(); }); }
  /* 管理人：點一顆星 → +1，到上限歸零（ver -714）。 */
  el.querySelectorAll('.gs-star.dev[data-star]').forEach(d=>d.addEventListener('click', e=>{
    e.stopPropagation();
    const id=d.dataset.star;
    const st=(GAME_CONFIG.gunStars||[]).find(x=>x.id===id); if(!st) return;
    const max=st.repeat ? 9 : 1;
    const cur=prog.starCount(id);
    prog.setStarCount(id, cur>=max ? 0 : cur+1);
    try{ SFX.menuClick(); }catch(_){}
    render();
  }));
  el.querySelectorAll('.gs-barrel').forEach(b=>b.addEventListener('click', e=>{
    e.stopPropagation(); openCharm(b.dataset.barrel);
  }));
  /* ══ 管理人：點第 i 顆星 → 等級設成 i（ver -980，Ray：「開發者模式下讓角色技能
     可以手動點亮」）══ 女主是線性九級，所以「點亮第 i 顆」就是「等級 ＝ i」。
     ⚠ 點**目前最高的那一顆**＝歸 Lv1（一顆鈕來回，同九星那條梯子的手感）——
       Lv1 是出廠等級，沒有「全部熄掉」這個狀態（`girlLevel` 最低就是 1）。 */
  /* ══ 點亮一顆星（ver -1132）══ 正式路徑：花掉《她的戰鬥紀錄》。
     ⚠ 判定不在這裡（`prog.lightGirlStar` 自己會問 `canLightStar`，鐵律 8）——
       這裡只負責「按下去」與回饋。 */
  el.querySelectorAll('.gs-respec[data-respec]').forEach(d=>d.addEventListener('click', e=>{
    e.stopPropagation();
    const who=d.dataset.respec;
    if(respecArm!==who){
      respecArm=who; clearTimeout(respecT);
      respecT=setTimeout(()=>{ respecArm=null; render(); }, 3000);
      try{ SFX.menuClick(); }catch(_){}
      render(); return;
    }
    respecArm=null; clearTimeout(respecT);
    const r=prog.respecGirl(who);
    try{ SFX.confirm ? SFX.confirm() : SFX.menuClick(); }catch(_){}
    render();
    if(r) gsNote(i18nT('已收回 ')+r.stars+i18nT(' 顆星，退回 ◆')+r.refund);
  }));
  el.querySelectorAll('.gs-light[data-glight]').forEach(d=>d.addEventListener('click', e=>{
    e.stopPropagation();
    const [who, idx] = String(d.dataset.glight||'').split(':');
    if(prog.lightGirlStar(who, idx|0, false)){
      try{ SFX.confirm ? SFX.confirm() : SFX.menuClick(); }catch(_){}
      render();
    }else{
      try{ SFX.wrong ? SFX.wrong() : SFX.menuClick(); }catch(_){}
    }
  }));
  /* ══ 管理人：點那一列 ＝ **免費點亮／熄滅**（ver -1132 改）══
     -980 這顆梯子原本是「點第 i 顆＝把等級設成 i」，但等級的梯子本來就有
     （`.gs-glv.dev`，點等級條 +1）—— 兩顆做同一件事沒有意義。現在它管的是
     **星本身**：免費點亮、再點一次熄掉，星的效果才測得動。
     ⚠ 明寫的開發梯子（鐵律 9 的例外），正規的路只有上面那一顆鈕。 */
  el.querySelectorAll('.gs-star.dev[data-gstar]').forEach(d=>d.addEventListener('click', e=>{
    e.stopPropagation();
    const [who, idx] = String(d.dataset.gstar||'').split(':');
    if(!prog.isGirl(who)) return;
    prog.lightGirlStar(who, (idx|0)+1, true);
    try{ SFX.menuClick(); }catch(_){}
    render();
  }));
  /* 技能表：開／關（ver -983）。⚠ 開著時**不重置捲動位置** —— render 那一支
     本來就會把 `.gs-stars` 的 scrollTop 記回去（見它開頭那一段）。 */
  el.querySelectorAll('.gs-skillbtn[data-skills]').forEach(d=>d.addEventListener('click', e=>{
    e.stopPropagation(); skillOpen=true;
    try{ SFX.menuClick(); }catch(_){}
    render();
  }));
  /* ⚠ 盒子自己吃掉點擊 —— 不然點視窗裡面任何一處都會關掉（底是關閉熱區）。 */
  { const box=el.querySelector('.gs-swbox');
    if(box) box.addEventListener('click', e=>e.stopPropagation()); }
  el.querySelectorAll('[data-skillclose]').forEach(d=>d.addEventListener('click', e=>{
    e.stopPropagation(); skillOpen=false;
    try{ SFX.menuClick(); }catch(_){}
    render();
  }));
  /* 管理人：點等級條 → +1，滿級歸 Lv1（ver -970，同九星那條梯子）。 */
  el.querySelectorAll('.gs-glv.dev').forEach(d=>d.addEventListener('click', e=>{
    e.stopPropagation();
    const who=d.dataset.glv;
    const lv=prog.girlLevel(who), max=prog.girlMaxLv();
    prog.setGirlLevel(who, lv>=max ? 1 : lv+1);
    try{ SFX.menuClick(); }catch(_){}
    render();
  }));
}

/* 點一個掛件槽 → 道具欄的護符類（走 `showBag` 的 equip 模式，與副武器同一支）。
   ⚠ ver -2505 起有 13 張掛飾（C01–C13）；清單只列**持有的**，掛著的那一張按下去＝卸下。 */
function openCharm(barrel){
  const MG=GAME_CONFIG.mainGun||{};
  try{ SFX.unlock(); SFX.menuClick(); }catch(_){}
  closeTip();
  showBag({ cat: MG.charmCat||'charm', equip:true, current:prog.charmOf(barrel), top:8460,
            onEquip(id){ prog.setCharm(barrel, id); },
            onClose(){ render(); } });
}

/* 一格：**點一下**開那個分類的道具欄換槍；**長按拖曳**改順位。
   ⚠ 用 pointer 事件自己做拖曳，不用 HTML5 的 drag —— 那一套在觸控上根本不會動。
   ══⚠⚠⚠ **ver -983：改成真的「長按」才起手**（Ray：「滑動時常常拖到武器順序」）══
     舊版只看位移門檻（6px），所以**手指從順位格上滑過去就開始拖** —— 而手機版
     那時整頁是可捲的（見 style.css 那條 480px 的媒體查詢），捲一下就把順序拖亂了。
     ⚠⚠ **格子下面那行提示本來就寫著「長按拖曳可換順位」** —— 程式沒做，字先寫了。
       這一版是把程式改成與那句話一致，不是加一條新規矩。
     作法：`pointerdown` 起一個 `HOLD_MS` 的計時器；**時間到之前只要移動就取消**
     （那是捲動或滑過去，不是要拖）。時間到才 `armed`，之後照舊按位移拖。
     ⚠ 版面 -983 起不再整頁可捲，這一條是第二道保險（兩件事一起做才乾淨）。 */
const SLOT_HOLD_MS = 230;
function bindSlot(s){
  let sy=0, moved=false, list=null, h=0, idx=0, armed=false, holdT=0;
  const disarm=()=>{ clearTimeout(holdT); holdT=0; };
  s.addEventListener('pointerdown', e=>{
    sy=e.clientY; moved=false; armed=false;
    list=[...el.querySelectorAll('.gs-slot')];
    idx=list.indexOf(s); h=s.getBoundingClientRect().height + 8;
    s.setPointerCapture(e.pointerId);
    disarm();
    holdT=setTimeout(()=>{ armed=true; s.classList.add('drag');
      try{ SFX.menuClick(); }catch(_){}   // 起手要有回饋，不然玩家不知道按夠久了沒
    }, SLOT_HOLD_MS);
  });
  s.addEventListener('pointermove', e=>{
    if(!list) return;
    const dy=e.clientY-sy;
    /* 還沒按夠久：一移動就取消長按（那是捲動／滑過去）。 */
    if(!armed){ if(Math.abs(dy)>=6) disarm(); return; }
    if(!moved && Math.abs(dy)<6) return;
    if(!moved){ moved=true; }
    e.preventDefault();
    s.style.transform='translateY('+dy+'px)';
    /* 其餘的格子讓位：跨過半格就位移一格。 */
    const to=Math.max(0, Math.min(list.length-1, idx + Math.round(dy/h)));
    list.forEach((o,i)=>{
      if(o===s) return;
      let sh=0;
      if(i>idx && i<=to) sh=-h;
      else if(i<idx && i>=to) sh=h;
      o.style.transform='translateY('+sh+'px)';
    });
  });
  const end=e=>{
    if(!list) return;
    disarm();
    if(!armed){ list=null; moved=false; s.classList.remove('drag');
                openCat(s.dataset.cat); return; }   // 沒按夠久 → 當成點一下
    armed=false;
    const dy=e.clientY-sy;
    const to=Math.max(0, Math.min(list.length-1, idx + Math.round(dy/h)));
    list.forEach(o=>{ o.style.transform=''; });
    s.classList.remove('drag');
    const wasMoved=moved; list=null; moved=false;
    if(wasMoved){
      if(to!==idx){
        const cats=load.order();
        const [c]=cats.splice(idx,1); cats.splice(to,0,c);
        load.setOrder(cats);
        try{ SFX.menuClick(); }catch(_){}
      }
      render();
    }else{
      openCat(s.dataset.cat);          // 沒有拖 → 當成點一下
    }
  };
  s.addEventListener('pointerup', end);
  s.addEventListener('pointercancel', ()=>{ disarm(); armed=false;
    if(list){ list.forEach(o=>o.style.transform='');
    s.classList.remove('drag'); list=null; moved=false; } });
}

/* 點一格 → 道具欄的那一個分類（Ray：「進入道具欄的對應分類」）。 */
function openCat(cat){
  try{ SFX.unlock(); SFX.menuClick(); }catch(_){}
  closeTip();
  showBag({ cat, equip:true, current:load.pickOf(cat), top:8460,
            onEquip(id){ load.setPick(cat, id); },
            onClose(){ render(); } });
}

/* ── 一次性教學：拿到「龍息」之後指著霰彈槍那一格（Ray 指定）──
   ⚠ 一次性：旗標記在 progress，看過就不再擋路（同旅店那三個說明）。
   ⚠ 條件是「**持有**那把槍」而不是「打完那一場」—— 買來的、日後別的管道拿到的
     都該看到這個提示（鐵律 8：條件寫在「事實」上，不寫在某一條路徑上）。 */
const TIP_FLAG='gear_tip_dragon';
const TIP_WEAPON='Shotgun_Dragon';
function maybeTip(){
  if(!el || !el.classList.contains('on')) return;
  if(el.querySelector('.gs-tip')) return;
  if(prog.hasFlag(TIP_FLAG)) return;
  if(!inv.hasWeapon(TIP_WEAPON)) return;
  const w=W()[TIP_WEAPON]; if(!w) return;
  if(load.pickOf(w.cat)===TIP_WEAPON) return;      // 已經裝上了就不用教
  const slot=el.querySelector('.gs-slot[data-cat="'+w.cat+'"]'); if(!slot) return;
  const r=slot.getBoundingClientRect(); if(!r.width) return;
  const t=document.createElement('div'); t.className='gs-tip';
  t.innerHTML=i18nT('<i class="gt-arrow">▼</i><div class="gt-txt">拿到了「')+(w.shortName||w.name)
            + i18nT('」。點這一格換上去。</div>');
  el.appendChild(t);
  /* ⚠ 箭擺在那一格的**正上方**（同旅店那一套）：擺右邊的話在窄螢幕上會被切掉
     （實測 390 寬時箭心落在 377）。文字再往上一行，不壓到格子本身。 */
  const a=t.querySelector('.gt-arrow');
  a.style.left=(r.left+r.width/2)+'px'; a.style.top=(r.top-6)+'px';
  const tx=t.querySelector('.gt-txt');
  tx.style.top=(Math.max(6, r.top-56))+'px';
  slot.classList.add('spot');
  t.addEventListener('click', e=>{ e.stopPropagation(); closeTip(); });
  /* ══⚠⚠ 說明不是鎖（ver -1881，Ray：「點開整備畫面後…只點得到箭頭點不到標籤」）══
     遮罩改成 `pointer-events:none`（CSS），頁裡**任何一處**照樣按得到；
     按下去的那一刻順手把這則說明收掉（同 §6.5.5 旅店那一套）。 */
  const once=()=>{ el.removeEventListener('pointerdown', once, true); closeTip(); };
  el.addEventListener('pointerdown', once, true);
}
function closeTip(){
  const t=el && el.querySelector('.gs-tip'); if(!t) return;
  prog.addFlags([TIP_FLAG]);
  el.querySelectorAll('.spot').forEach(x=>x.classList.remove('spot'));
  t.remove();
}

/* 開整備頁的守門（ver -2141，夢境不可入整備頁）：main 注入；回 true ＝擋下（它自己負責說一句）。
   ⚠ 擋在 open 這唯一的入口（鐵律 8）：吊墜、飛行面板、劇情的 `gear:` 那一拍全部經過這裡。 */
let blocker=null;
export function setBlocker(fn){ blocker=fn; }
/* 探索地圖的局內道具（ver -3192）：town 注入（town → gear 的依賴方向，反過來會循環）。
   回 { note }；null ＝這裡不能用。 */
let fieldUse=null;
export function setFieldUse(fn){ fieldUse=fn; }
export function open(opts){
  if(blocker){ try{ if(blocker(opts)) return; }catch(_){} }
  ensure();
  pendingPartner=null;   // 預覽不跨開關（ver -743）
  /* 蓋在飛行畫面上 → 底下整個暫停（ver -481，Ray 指定）。收場（close）放開。
     掛鉤走 window（main.js 掛的）：這一支是葉模組，構不到 iframe。 */
  if(document.body.classList.contains('flight-on') && window.__flightHoldToggle) window.__flightHoldToggle(true);
  tab='gear';        // 每次開都回到整備 —— 吊墜的語意是「整備」，道具是它的第二頁
  /* ══ 劇情把玩家直接帶到某一頁（ver -1186，Ray：「跳出選單，直接開道具欄的
     特殊頁面，高光 NIEM」）══ `opts.tab`／`opts.itemCat`／`opts.spot`。
     ⚠ 高光是**這一次開啟**的事，不是持久狀態：`close()` 會清掉（見那裡）。 */
  if(opts && opts.tab) tab=opts.tab;
  if(opts && opts.itemCat) itemCat=opts.itemCat;
  spotItem=(opts && opts.spot) || null;
  /* 本篇現任搭檔＝旗標＋玩家選擇（`storyPartnerKey`，ver -741）。
     ⚠ 走 `setPickedPartner`（唯一管道，§3.6）。 */
  /* 劇情強配（ver -838，夏爾村戰前的強制整備）：`opts.forcePartner` 先寫進
     loadout（唯一真相）——storyPartnerKey 之後自然回她，頁面顯示的就是她。 */
  if(opts && opts.forcePartner && GAME_CONFIG.partners[opts.forcePartner]) load.setPartner(opts.forcePartner);
  lockedTo = (opts && opts.lockPartner && opts.forcePartner) || null;   // ver -839：其他搭檔鎖住
  const pk=partner.storyPartnerKey();
  if(GAME_CONFIG.partners[pk] && state.pickedPartner!==pk) setPickedPartner(pk);
  render();
  el.classList.add('on');
  requestAnimationFrame(()=>{ el.classList.add('vis'); maybeTip();
    /* 夥伴欄聚光燈（ver -743，Ray：「同槍店教整備一樣，高光整備欄，再高光
       夥伴欄」）—— 飛行頁那一段高光了吊墜（整備欄），開進來接著高光**夥伴欄**。
       走 `opts.guidePartner`（橋上的一次性閂）。⚠ 等 `.on` 之後才量 rect（老坑）。 */
    if(opts && opts.guidePartner) setTimeout(()=>openGuide(opts.guideMsg), 120); });
  /* ⚠ **一般的 click 音就好**（ver -433，Ray 指定）。原本用 `sfx_saint`（聖徒化那一支）——
     那是「發動」的聲音，開一頁裝備管理配不上那個份量，而且它比其他 UI 音都響。
     ⚠ 走 `SFX.menuClick()`（＝ `se_general_click`，所有按鈕的統一出口）——
       這一頁裡其他三處本來就是它，這一行是唯一的例外。 */
  try{ SFX.menuClick(); }catch(_){}
}
export function close(){
  closeGuide();          // 教學聚光燈跟著頁一起收（ver -743）
  skillOpen=false;       // 技能表視窗不跨開關（ver -983，同 pendingPartner 的理由）
  niemPick=false; spotItem=null;   // NIEM 的選單與高光也不跨開關（ver -1186，同上）
  pendingPartner=null;
  lockedTo=null;         // 鎖定不跨開關（ver -839）
  if(!el) return;
  closeTip();
  if(document.body.classList.contains('flight-on') && window.__flightHoldToggle) window.__flightHoldToggle(false);
  el.classList.remove('vis');
  setTimeout(()=>{ if(el) el.classList.remove('on'); }, 300);
  /* ⚠ 通知**在這裡發**（唯一的收場，鐵律 8），不等 300ms 的動畫 ——
     等待者要接的是「玩家換完裝備了」這件事，不是滑出動畫的最後一格。 */
  const cbs=closedCbs; closedCbs=[];
  for(const cb of cbs){ try{ cb(); }catch(e){ console.warn('[gear] onceClosed', e); } }
}
/* ══ 「這一頁收掉了通知我」（ver -430）══════════════════════════════════
   城鎮的整備教學要等玩家**真的換完裝備**才把商店的單子擺出來（Ray 指定），
   而「換完」＝這一頁被收掉。
   ⚠ **沒開著就立刻放行**：玩家可能直接把提示點掉、根本沒按吊墜 ——
     不能把他鎖在教學裡（同 `story.openHint` 的原則）。
   ⚠ 一次性：叫過就從清單上拿掉，不會下次開整備頁又觸發一次。 */
let closedCbs=[];
export function isOpen(){ return !!(el && el.classList.contains('on')); }
export function onceClosed(cb){
  if(typeof cb!=='function') return;
  if(!isOpen()){ cb(); return; }
  closedCbs.push(cb);
}
