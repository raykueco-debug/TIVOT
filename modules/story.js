/* ══════════════════════════════════════════════════════════════════════
   story.js — 主線 scene 播放器（TIVOT_SCRIPT_ARCHITECTURE §3 / §5）
   ──────────────────────────────────────────────────────────────────────
   吃 script/mainScript.js 的 scene 鏈，一句一句演出來；scene 播完寫
   stage / flags，再依 next 接下一段。

   ── 站位：固定 2/2 分邊（Ray 定案，ver -289；取代規格 §3 原有的逐句 pos）──
     右　索菈娜・安雅　　　左　蕾娜・諾薇兒
   站位寫在 speakers.js 的 ART[].side，**不隨台詞變動** —— 同一個人每次都站
   同一邊，玩家才記得住誰是誰。同側換人＝舊的滑出、新的滑入。
   ⚠ ver -288 曾短暫改成「發起位制」（發起人站右），**已退回** —— 立繪朝向是
     畫死的，換邊必須水平翻轉，而翻轉會把髮旋、配件、持物左右顛倒
     （實測蕾娜的板夾會換手）。正解是畫左右兩版圖，欄位見 ART[].alt。
   ⚠ 與飛行頁閒聊是**同一條規則同一組數值**，改一邊要改兩邊。

   ── 明暗（CLAUDE.md §6.5）────────────────────────────────────────
   說話者原色，其餘 brightness(.38) saturate(.75)。
   ⚠ 壓暗必須**不透明** —— DOM 版用 CSS filter 天生不透明，符合要求；
     那條「不可用透明度代替」的警告是給 canvas 版的。

   ── 取景（CLAUDE.md §6.5）────────────────────────────────────────
   縮放**鎖身高**不鎖眼寬；每公分像素與縮放自洽，四人腳底落同一條地平線。
   立繪不可越中線 —— 夾的是**輪廓**不是圖框（留白佔圖寬 2~5 成），
   輪廓界由 measureBounds 在載入時量一次。
   ══════════════════════════════════════════════════════════════════════ */

import { i18nT } from '../i18n/scriptTr.js';   // 介面字譯文（ver -1909；中文時原樣回傳）
import { GAME_CONFIG, fileGain, assetVer, asset, VERSION } from '../config.js';   // 舞台幾何常數（castStage）與逐支音量（fileGain）：鐵律 7 的單一真相；asset＝料理演出的鍋子與成品圖（ver -953）
import { MAIN_SCRIPT, MAIN_ENTRY } from '../script/mainScript.js';
import { SPEAKERS, ART, CAST_TALL, nameOf, artOf, exprSrc, frameOf } from '../script/speakers.js';
import * as blink from './blink.js';
import * as sway from './sway.js';   // 髮梢擺動（路線 B）
import * as breath from './breath.js';   // 呼吸：分段平移（選項 1）
import * as eyefx from './eyefx.js';     // 眼部特效：瞳孔顫動（ver -1945）   // 立繪眨眼（劇情頁與戰鬥對白共用；資料在 script/blink.js）
import * as prog from '../script/progress.js';
import { decorateLine } from '../i18n.js';
import * as sealbox from './sealbox.js';   // 封印盒開盒那一層（ver -2980）：clearStageLeftovers 收它
import { SFX } from '../audio.js';
import { matchPortraits } from './tone.js';
import * as groundShadow from './groundShadow.js';   // 中景層的接地陰影（ver -1702，葉節點）
/* 立繪的色調要跟著**玩家現在看到的那一層**走（ver -631）：有插圖時插圖就是場景，
   沒有才是背景。⚠ 只有這一支在決定「背後是什麼」（鐵律 8）—— 三個呼叫點都問它。 */
import * as settings from './settings.js';
import * as beatPick from './beatpick.js';   // 管理人：右鍵改這一拍的立繪（ver -1826，葉模組）   // 選單（音量／自動播放速度）；葉節點，只依賴 audio
import * as hap from './haptics.js';        // 震動（ver -398）
import * as clock from '../script/clock.js';   // 時段（插圖／背景的差分候選鏈，ver -427）
import { TEL } from '../telemetry.js';   // 試玩結束卡的統計（ver -3091）
import * as inv from '../script/inventory.js';  // 選項的挑戰費（ver -655）：葉節點，只依賴 config
import { bgFolder } from '../script/bg_index.js';  // 背景的區域資料夾（自動產生，ver -1376）：純查表，無相依
import { BG_ANIM } from '../script/bg_anim.js';     // 背景動畫對照表（自動產生，ver -2620）：純查表，無相依
import { bgFxOf } from '../script/bg_fx.js';         // 背景的程式層（水面／落水／光束／煙／水柱／雲，ver -2621）：純資料
import { prepFx, drawFx } from './bgfx.js';         // 程式層的畫法（只畫一格，播放與收掉照舊在這支）

const $ = id => document.getElementById(id);

/* ── 舞台幾何 ──
   CAST_SHOW：最高的人露出身體的幾成。**這是「立繪多大」的唯一旋鈕**，
   值越小＝鏡頭越近＝立繪越大（與 flight 同義同值）。 */
/* 「最高的人露出身體的幾成」—— **越小＝鏡頭越近＝人越大、露出的身體越少**。
   （飛行頁的對照：0.62＝頭到大腿、0.48＝頭到腰。） */
const CAST_SHOW = 0.56;
/* （CAST_SHOW_MAX 已拆，ver -495 清死碼：它是「依人數等比縮小」的膝部底線，
   而那套縮放 ver -320 就整個移除了 —— §6.5「同一張立繪＝同一個結果」。） */
const SLIDE_MS  = 450;          // 進場滑入（CLAUDE.md §6.5：450ms ease-out）
const TYPE_MS   = 22;           // 打字機每字間隔

let cur = null;                 // 目前 scene 物件
let lineIdx = 0;
/* 最近一次 `cgBackRise`（劇情層的降臨）發生在哪一段的第幾拍（ver -1715）。
   只給 `storyRoseBefore()` 讀：戰鬥拍問「前一拍是不是剛降臨過」。不進存檔、換段自然失效。 */
let storyRoseAt = null;
/* 免戰開著？（鑰匙在 settings.PEACE_KEY，現讀不快取；ver -1723） */
const peaceOn = () => { try{ return settings.peaceOn(); }catch(_){ return false; } };
function storyRoseBefore(){
  return !!(storyRoseAt && storyRoseAt.cur===cur && lineIdx - storyRoseAt.idx <= 2 && lineIdx > storyRoseAt.idx);
}
let slot = { L:null, R:null };  // 兩個位置目前站誰（角色 id）
/* 每個槽目前用的是哪張差分。⚠ 排版要用**那一張**的取景（top/bot/fx），
   不是角色的基本值 —— 差分是不同姿勢，見 speakers.js 的 frameOf。 */
let slotExpr = { L:null, R:null };
let shown = {};                 // 角色 id → 目前的 portrait 狀態 {expr, show}
let typing = null;              // 打字機 timer
let waitT  = null;              // delay：對話框延後出現的 timer（見 renderLine）
let autoT  = null;              // auto：沒有台詞的演出拍自己推進的 timer
let battleHandler = null;       // main.js 注入：遇到 {battle:id} 時怎麼發動（見 renderLine）
let active = false;
let onExit = null;              // 播完/退出後的回呼

const missingExpr = new Set();  // 已回報過的缺圖，避免洗版

/* ══ 面盤上的三種手勢與兩種模式（ver -367，Ray 指定）══
     按住下拉 → `fastMode`：打字加速 ＋ 自動點擊（放開就停）
     往右滑   → `autoPlay`：唸完自動推進（再滑一次關掉）
     往左滑   → 開啟「本場已播腳本」
   ⚠ 三者都掛在**面盤**（`--story-top` 之下那一塊）上，上半的場景區照舊是
     「點一下推一句」—— 手勢與推進共用同一個 `#storyTouch`，靠**起點在哪**分流。
   ⚠ 換場（`playScene`）要把兩個模式都關掉：模式是「玩家現在的操作意圖」，
     不是劇本狀態，跨場沿用會變成下一幕自己跑起來。 */
let fastMode=false, autoPlay=false, autoT2=null;
/* `noSkip:true` 那一拍的保護期（到這個時刻為止點擊都不推進）。見 `advance()` 的說明。
   ⚠ 用**時刻**不用布林：那一拍自己的 `auto` 計時器負責往下走，這裡只要「還沒到」就擋，
     不必再記得把布林關掉（少一個「誰關它」的狀態，鐵律 9）。 */
let noSkipUntil=0;
/* ══⚠⚠ **演出自己報長度**（ver -1658，Ray：「米夏的劇情 CI 動畫不可點掉」）══
   `noSkip:true` 的保護期預設是**這一拍自己的 `auto`**，但有些演出的長度不在腳本上
   —— 它在**演出那一支**裡（`fx:'stare'` 的 CI 一閃是 `STARE_MS`）。那時腳本沒有
   東西可以宣告，硬要寫就是把同一個毫秒數抄成兩份（鐵律 7）。
   ⚠ **只延長、不縮短**，而且**只對已經宣告 `noSkip` 的那一拍生效** ——
     沒宣告就是「這一拍本來就可以點掉」，演出不該替腳本做那個決定。
   ⚠ 每一拍都在 `renderLine` 重設 `noSkipUntil`，所以它不需要「誰清掉」（鐵律 9）。 */
function holdSkip(ms){
  if(noSkipUntil) noSkipUntil = Math.max(noSkipUntil, Date.now() + (ms|0));
}
let sceneLog=[];               // 本場已播的台詞（回顧用）：{name, text}

/* ══ 立繪素材解析 ══
   expr 查不到 → 回退 base 立繪，並在 console 記一筆（只記一次）。
   ⚠ 差分素材目前全部不存在，所以**每一句都會走回退**——這是預期狀態。
     console 那串正好就是「還缺哪些圖」的清單。 */
function srcFor(artKey, expr){
  const a = ART[artKey]; if(!a) return '';
  const es = exprSrc(a, expr);
  if(es) return es;
  if(expr){
    const tag = artKey+'/'+expr;
    if(!missingExpr.has(tag)){ missingExpr.add(tag);
      console.info('[story] 表情差分尚無素材，回退基本立繪：', tag); }
  }
  return a.base;
}

/* ══ 輪廓界：立繪不可越中線，夾的是輪廓不是圖框 ══
   ⚠⚠ **只量看得見的那一段**（CLAUDE.md §6.5）。整張圖一起量是錯的：
     蕾娜的散髮、諾薇兒的裙襬都在畫面外，卻會把輪廓撐寬一倍以上，
     夾中線時就把人整個推出畫面。實測蕾娜全圖輪廓 548px、
     只量頭到腰那段只有一半左右。
   y0/y1 是**圖檔像素**的列範圍。結果按範圍分桶快取，換句台詞不必重量。 */
function measureBounds(img, y0, y1){
  const H=img.naturalHeight, W=img.naturalWidth;
  if(!W||!H) return { l:0, r:W };
  y0=Math.max(0, Math.min(H-1, y0|0));
  y1=Math.max(y0+1, Math.min(H, y1|0));
  const key=(y0/16|0)+'_'+(y1/16|0);
  img._bcache = img._bcache || {};
  if(img._bcache[key]) return img._bcache[key];

  let b={ l:0, r:W };
  try{
    const sc=Math.min(1, 256/W);
    const cw=Math.max(1,(W*sc)|0), ch=Math.max(1,((y1-y0)*sc)|0);
    const c=document.createElement('canvas'); c.width=cw; c.height=ch;
    const g=c.getContext('2d',{willReadFrequently:true});
    g.drawImage(img, 0,y0,W,(y1-y0), 0,0,cw,ch);      // 只畫可見的那一段
    const d=g.getImageData(0,0,cw,ch).data;
    let l=cw, r=-1;
    for(let y=0;y<ch;y++) for(let x=0;x<cw;x++)
      if(d[(y*cw+x)*4+3]>16){ if(x<l)l=x; if(x>r)r=x; }
    if(r>=l) b={ l:l/sc, r:(r+1)/sc };
  }catch(e){ /* 跨來源會擋 getImageData；退回圖框（不夾中線也不會壞） */ }
  img._bcache[key]=b; return b;
}

/* ══ 取景：**兩槽一起算** ══
   ⚠ 不能各算各的：pxCm（每公分幾像素）是共用的，四個人的腳才會落在同一條
     地平線上（CLAUDE.md §6.5）。而「不可越中線」的縮限也必須套用到全體 ——
     只縮一個人會讓身高比例當場失真。 */
/* ⚠⚠ 相機**連頂線一起**快取（ver -350（-893 前用詞））。ver -346 只快取了 pxCm，但頂線
   `topLine()` 是每次都去量退出鈕的實際位置 —— 而 iOS 的 `env(safe-area-inset-top)`
   會隨網址列收合而變（47px ↔ 0），鈕跟著動，頂線就跟著動。尺寸沒變、**整個人上下跳**，
   讀起來還是「忽大忽小」（§6.5 早就記過：位移會被讀成縮放）。
   規則：一場之內取景是**常數**，寬度變了（轉向）才重量。 */
let cam = { w:0, h:0, px:0, top:0, head:0 };
function resetCamera(){ cam = { w:0, h:0, px:0, top:0, head:0 }; }
function camGeom(H, W){
  if(cam.px && cam.w===W && cam.h && Math.abs(H-cam.h)/cam.h < 0.18) return cam;
  const t = topLines();
  cam = { w:W, h:H, top:t.camTop, head:t.headTop,
          px:(H-t.camTop)/(CAST_SHOW*CAST_TALL) };
  return cam;
}
/* ══⚠⚠ **立繪調整工具**（ver -1812，Ray：「管理人模式下新增工具，劇情播放器期間可調整立繪位置與大小，
   儲存確認後永久寫入」）══════════════════════════════════════════════════════════
   台上那一張的三個旋鈕：`cm`（大小）／`yShift`（上下，公分，正＝上）／`fxShift`（左右，正＝左）。
   調的時候只存在 `tuneLive`（以那一張的路徑字串當鑰匙）＋ 即時重排；按「儲存」確認後
   `POST /__tune`，由 `tools/devserver.py` 改進 `script/speakers.js` 那一個物件 —— **真相仍只有
   speakers.js 一份**（鐵律 7），這裡不另存。
   ⚠ 改的是**那一張**：有差分物件（`src:`）就寫差分；只有基本立繪（`base:`）就寫角色層
     ＝ 沒有自己值的差分都會跟著變（面板上會標）。
   ⚠ 只在 `body.testmode`；存檔要 devserver（`python3 -m http.server` 沒有那個端點，會報錯）。 */
let tuneLive = {}, tuneOn = false, tuneSide = null, tuneBig = false;
/* ══ 改這一拍的立繪（ver -1826，管理人：右鍵點台上的立繪）══ 角色 → 設定他現在這張的那一拍。
   （`renderLine` 寫；換場由 `clearCast` 那一路不清也無妨 —— 只在右鍵時讀，而且會核對角色還在台上。） */
const beatOf = {};
export function beatEditAt(x, y){
  if(!document.body.classList.contains('testmode') || studioOn) return false;
  const st=$('storyStage'); if(!st || !st.classList.contains('on')) return false;
  let hit=null, z=-1;
  for(const sd of ['L','R']){
    const el=slotEl(sd); if(!el || !slot[sd] || !el.classList.contains('on')) continue;
    const r=el.getBoundingClientRect();
    if(x>=r.left && x<=r.right && y>=r.top && y<=r.bottom){ const zz=+(el.style.zIndex||0); if(zz>z){ z=zz; hit=sd; } }
  }
  if(!hit) return false;
  const who=slot[hit], art=artOf(who); if(!art) return false;
  const b=beatOf[who];
  const items=Object.keys(art.expr||{}).map(k=>({ key:k, label:k, src:exprSrc(art,k)||art.base })).filter(it=>it.src);
  beatPick.openPicker({
    title:(nameOf(who)||who)+i18nT('　目前：')+(slotExpr[hit]||i18nT('（基本）')),
    note: b ? i18nT('改寫的是這一拍：「')+(b.line.text||i18nT('（無台詞）'))+i18nT('」') : i18nT('⚠ 找不到設定這張的那一拍（可能是沿用上一段的立繪）—— 只換畫面，不寫檔'),
    items, cur:slotExpr[hit],
    onPick:(k)=>beatChangeAt(hit, k) });
  return true;
}
/* 換台上某一邊的差分，並改寫「設定它的那一拍」（右鍵挑選窗與面板的「差分」下拉共用這一支，鐵律 8）。 */
function beatChangeAt(side, k){
  const who=slot[side]; if(!who) return Promise.resolve({ ok:false, text:i18nT('台上沒有人') });
  const b=beatOf[who];
  const old = b ? (b.line.portrait && b.line.portrait.expr!==undefined ? b.line.portrait.expr : null) : null;
  ensureOn(who, k); if(shown[who]) shown[who].expr=k; layout();
  if(!b) return Promise.resolve({ ok:false, text:i18nT('只換了畫面（沒有可寫的那一拍）') });
  const body={ text:b.line.text||'', old, new:k, field:'expr',
               prev: b.lines[b.idx-1] ? (b.lines[b.idx-1].text||'') : undefined,
               next: b.lines[b.idx+1] ? (b.lines[b.idx+1].text||'') : undefined };
  return beatPick.postBeat(body).then(r=>{
    if(r.ok && b.line.portrait) b.line.portrait.expr=k;   // 這一輪重播也是新的
    return r;
  });
}
/* 存檔結果寫在面板上（ver -1824）：`alert` 在內建預覽視窗裡可能根本不出現 —— 那就是 Ray 存了三次都不知道失敗的原因。 */
let tuneMsg = '', tuneArm = null;   // tuneArm：按了一次儲存、等第二下確認的那一張
function tuneKey(id, expr){
  const art = artOf(id); if(!art) return null;
  const e = art.expr && art.expr[expr];
  if(e && typeof e==='object' && e.src) return { kind:'src', key:e.src, obj:e, expr };
  return art.base ? { kind:'base', key:art.base, obj:art, expr:expr||i18nT('(基本)') } : null;
}
function tuneCur(side){
  const id=slot[side]; if(!id) return null;
  const tk=tuneKey(id, slotExpr[side]); if(!tk) return null;
  const f=Object.assign({}, frameOf(id, slotExpr[side]) || {}, tuneLive[tk.key] || {});
  return { id, tk, f };
}
/* ══ 對話編輯（ver -1828 改台詞 → **ver -1866 擴成整合面板**，Ray：「除了編輯對話，也加入插入、刪除
   對話功能，同時在該功能下可選立繪，立繪編輯也整合進去，並且加入水平翻轉功能」）══
   對話框右上角的 ✎（或舞台左上的「立繪」鈕）打開**同一張**面板，五頁：
     台詞 ─ 改這一拍的原始台詞（`/__text`，{N}／{P} 照原樣）
     立繪 ─ 換這一拍說話者的差分（`/__beat`，改的是**這一拍自己那一行**）
     插入 ─ 在這一拍前／後插一拍：選人、選差分、打台詞（`/__line`）
     刪除 ─ 刪掉這一拍（`/__line`，按兩下確認）
     調整 ─ 原本的立繪調整（cm／上下／左右＋**水平翻轉**，`/__tune` 寫 speakers.js）
   ⚠ 定位一律是「原台詞＋差分＋前後一拍」要剛好一行，找不到或不只一行伺服器就拒絕（不猜）；
     插入／刪除只准動**整拍寫在同一行**的那種、而且只有主線與城鎮兩支腳本。
   ⚠ 面板停在控制區、不蓋演出區：邊改邊看得到立繪；推進／←→ 回播時面板跟著換到新的那一拍。
   ⚠ 插入／刪除同時改記憶體裡的這一段（不必重整就接得上）；回播歷史清空（索引已經錯開了）。 */
/* ══ 對話框效果（ver -1870，Ray：「為對話框加入抖動（害怕）震動（受擊）效果」「也加入一些其他
   可能用得到的特效」「三條線、冷汗之類的，可以複選」）══
   腳本那一拍寫 `bubbleFx:'fear'` 或 `bubbleFx:['fear','sweat']`（複選）。
   `move` ＝框本身的動作（CSS `bf-<名字>`）、`mark` ＝框左上角的漫畫符號（下面的 SVG）。
   ⚠ 掛與拔只有 `applyBubbleFx` 一支（鐵律 8）：renderLine 開頭拔、**框真的出現那一刻**掛
     （受擊那一下在框還藏著時播掉就白震了）。 */
export const BUBBLE_FX = [
  ['fear',i18nT('抖動（害怕）'),'move'], ['hit',i18nT('震動（受擊）'),'move'], ['shout',i18nT('吶喊'),'move'],
  ['whisper',i18nT('低語'),'move'], ['weak',i18nT('虛弱'),'move'], ['rage',i18nT('憤怒'),'move'],
  ['blush',i18nT('泛紅'),'move'],   // ver -2208（Ray 的薇拉馮德稿：「主角空白，對話框泛紅」）
  ['gloom',i18nT('三條線'),'mark'], ['sweat',i18nT('冷汗'),'mark'], ['vein',i18nT('怒筋'),'mark'],
  ['exclaim',i18nT('驚嘆'),'mark'], ['question',i18nT('疑問'),'mark'], ['heart',i18nT('心動'),'mark'], ['note',i18nT('哼歌'),'mark'],
  ['nervous',i18nT('緊張灑汗'),'mark'],   // ver -1883（Ray：「框加上緊張灑汗的特效」）；-1905 改：驚慌三珠汗（Ray 參考圖）
];
const BF_SVG = {
  gloom:'<path d="M6 3v13M12 3v17M18 3v11" stroke="#9fb3d8" stroke-width="2.2" stroke-linecap="round" fill="none"/>',
  sweat:'<path d="M12 3C12 3 6 11 6 15a6 6 0 0 0 12 0c0-4-6-12-6-12z" fill="#9fd4ff" stroke="#3d7fb8" stroke-width="1.5"/><ellipse cx="9.6" cy="15" rx="1.3" ry="2.2" fill="#fff" opacity=".85"/>',
  vein:'<g fill="none" stroke="#e0443c" stroke-width="2.6" stroke-linecap="round"><path d="M4 9q5 0 5-5"/><path d="M15 4q0 5 5 5"/><path d="M20 15q-5 0-5 5"/><path d="M9 20q0-5-5-5"/></g>',
  exclaim:'<path d="M12 3v11" stroke="#f5d06b" stroke-width="3.2" stroke-linecap="round"/><circle cx="12" cy="19.5" r="2" fill="#f5d06b"/>',
  question:'<path d="M8 8a4 4 0 1 1 5.5 3.7c-1 .5-1.5 1.2-1.5 2.3v1" fill="none" stroke="#f5d06b" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="19.5" r="1.8" fill="#f5d06b"/>',
  heart:'<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" fill="#ff7aa2" stroke="#c2185b" stroke-width="1.2"/>',
  /* 緊張灑汗（ver -1905，Ray 給的參考圖）：驚慌三珠汗 —— 淺藍水滴＋黑描邊＋白色高光，三滴各自朝外彈動（CSS `bfPanic`）。 */
  nervous:'<g transform="translate(7.5 8) rotate(40) scale(0.78)"><g class="sp"><path d="M0-6C2.6-3 4-.6 4 1.6a4 4 0 0 1-8 0C-4-.6-2.6-3 0-6z" fill="#a9d6f7" stroke="#111" stroke-width="1.05" stroke-linejoin="round"/><path d="M2.3.9a2.5 2.5 0 0 1-1.1 2.6" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/></g></g><g transform="translate(18.5 10.5) rotate(-68) scale(0.66)"><g class="sp"><path d="M0-6C2.6-3 4-.6 4 1.6a4 4 0 0 1-8 0C-4-.6-2.6-3 0-6z" fill="#a9d6f7" stroke="#111" stroke-width="1.05" stroke-linejoin="round"/><path d="M2.3.9a2.5 2.5 0 0 1-1.1 2.6" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/></g></g><g transform="translate(12.5 17.5) rotate(-78) scale(0.95)"><g class="sp"><path d="M0-6C2.6-3 4-.6 4 1.6a4 4 0 0 1-8 0C-4-.6-2.6-3 0-6z" fill="#a9d6f7" stroke="#111" stroke-width="1.05" stroke-linejoin="round"/><path d="M2.3.9a2.5 2.5 0 0 1-1.1 2.6" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/></g></g>',
  note:'<path d="M9 17V5l10-2v12" fill="none" stroke="#d4a94a" stroke-width="2"/><circle cx="7" cy="17" r="2.5" fill="#d4a94a"/><circle cx="17" cy="15" r="2.5" fill="#d4a94a"/>',
};
const BF_KIND = Object.fromEntries(BUBBLE_FX.map(([k,,t])=>[k,t]));
export function bubbleFxList(line){
  return [].concat((line && line.bubbleFx) || []).filter(k=>BF_KIND[k]);
}
function applyBubbleFx(bub, line){
  if(!bub) return;
  for(const [k] of BUBBLE_FX) bub.classList.remove('bf-'+k);
  const old=bub.querySelector('.bf-marks'); if(old) old.remove();
  const fx=bubbleFxList(line); if(!fx.length) return;
  void bub.offsetWidth;   // 同一幀拔了又掛會被合併，一次性的動畫（hit／shout）就不播
  const marks=[];
  for(const k of fx){
    if(BF_KIND[k]==='move') bub.classList.add('bf-'+k);
    else marks.push('<i class="bf-mark bf-m-'+k+'"><svg viewBox="0 0 24 24">'+BF_SVG[k]+'</svg></i>');
  }
  if(fx.indexOf('hit')>=0){ try{ hap.shake(); }catch(_){} }
  if(marks.length){ const m=document.createElement('div'); m.className='bf-marks'; m.innerHTML=marks.join(''); bub.appendChild(m); }
}
let edTab = null;                  // 面板開著時＝目前那一頁；null＝關著
let edArm = null;                  // 刪除要按兩下
let edMsg = '';
const edIns = { where:'after', speaker:null, expr:'', text:'', fx:[] };
let edFx = null;                  // 效果頁正在選的（null＝從這一拍讀）
function edLine(){ return cur && cur.lines && cur.lines[lineIdx]; }
function edLocate(){
  const lines=cur.lines, i=lineIdx, line=lines[i];
  /* 前後一拍只拿「有台詞字串」的當定位條件：空白框／分段台詞在檔裡沒有那個字串，拿來比只會一行都找不到。
     ver -1872：這一拍自己是空白框就帶 `blank:true`（伺服器改認 `blank:true` 那一行）。 */
  const ctx=l=> (l && typeof l.text==='string' && !l.blank) ? l.text : undefined;
  /* ver -1873／-1874：前後各 80 拍（＝通常就是整段）的台詞序列（由近到遠；空白框記 '\u0001B'、沒有台詞記 null）——
     前後一拍認不出唯一時，伺服器比「連續對得上幾拍」挑最長的那一個（devserver 的 `_pick_by_seq`）。 */
  /* ⚠ 鑰匙＝台詞＋'\u0002'＋差分（同一段對白抄在兩個分支時，常常只有表情不同）；
     格式與 devserver 的 `_beat_key` 一樣，改一邊要改另一邊。 */
  const key=l=> !l ? null : l.blank ? '\u0001B'
    : (typeof l.text==='string' ? l.text+'\u0002'+((l.portrait && typeof l.portrait.expr==='string') ? l.portrait.expr : '') : null);
  const before=[], after=[];
  for(let k=1;k<=80;k++){ if(i-k>=0) before.push(key(lines[i-k])); if(i+k<lines.length) after.push(key(lines[i+k])); }
  return { text: typeof line.text==='string' ? line.text : '', blank: line.blank ? true : undefined,
           mark:(line.portrait && typeof line.portrait.expr==='string') ? line.portrait.expr : undefined,
           prev: ctx(lines[i-1]), next: ctx(lines[i+1]), before, after };
}
function edPost(path, body){
  const url=new URL(path, new URL('../', import.meta.url)).pathname;
  return fetch(url, { method:'POST', body:JSON.stringify(body) })
    .then(r=>r.text().then(t=>({ ok:r.ok, text:t })))
    .catch(e=>({ ok:false, text:String(e) }));
}
/* 插入／刪除之後回播歷史跟著位移（ver -1870，Ray：「插入新的對話後會無法回捲」）——
   -1868 是整個清空，於是插完就退不回去了。歷史記的是**這一段的第幾拍**，在 `at` 之後的一律 ±1；
   刪掉的那一拍自己的快照丟掉（它已經不存在了）。 */
function histShift(at, d){
  rewindHist = rewindHist.filter(h=>!(h.cur===cur && d<0 && h.idx===at));
  for(const h of rewindHist) if(h.cur===cur && h.idx>=at + (d<0 ? 1 : 0)) h.idx += d;
}
function edSpeakers(){
  const out=[{ id:'NARRATION', name:i18nT('旁白') }, { id:'PLAYER', name:i18nT('主角（空白框）') }];
  for(const id of Object.keys(SPEAKERS)){
    if(id==='NARRATION' || id==='PLAYER' || !artOf(id)) continue;
    out.push({ id, name:(nameOf(id)||id)+'　'+id });
  }
  return out;
}
const esc = s=>String(s==null?'':s).replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function storyEditor(tab){
  if(!document.body.classList.contains('testmode') || studioOn) return;
  const st=$('storyStage'); if(!st) return;
  let p=$('storyEdit');
  if(!p){
    p=document.createElement('div'); p.id='storyEdit';
    ['pointerdown','pointerup','click','touchstart','keydown','keyup','wheel','contextmenu'].forEach(ev=>p.addEventListener(ev, e=>e.stopPropagation()));
    st.appendChild(p);
  }
  edTab = tab || edTab || 'text'; edArm=null; edMsg='';
  edRender();
}
function edClose(){
  edTab=null; tuneOn=false;
  const t=$('storyTune'), st=$('storyStage');
  if(t && st && t.parentNode!==st) st.appendChild(t);   // 還給舞台（工作室模式還要用它）
  const p=$('storyEdit'); if(p) p.remove();
  tuneRender();
}
function edRender(){
  const p=$('storyEdit'); if(!p || !edTab) return;
  const line=edLine();
  const tabs=[['text',i18nT('台詞')],['face',i18nT('立繪')],['fx',i18nT('效果')],['ins',i18nT('插入')],['del',i18nT('刪除')],['tune',i18nT('調整')]];
  const chips=(sel, attr)=>'<div class="ed-chips">'+BUBBLE_FX.map(([k,n,t])=>'<button data-'+attr+'="'+k+'" class="'+(sel.indexOf(k)>=0?'on':'')+(t==='mark'?' mk':'')+'">'+n+'</button>').join('')+'</div>';
  let body='';
  const who = line ? ((line.portrait && line.portrait.char) || line.speaker) : null;
  if(!line) body=i18nT('<div class="ed-note">現在沒有在播的對白</div>');
  else if(edTab==='text'){
    body = (line.textByTier || typeof line.text!=='string')
      ? i18nT('<div class="ed-note">⚠ 這一句依好感分段（textByTier），請直接改腳本檔</div>')
      : i18nT('<div class="ed-note">原始台詞（{N}／{P} 代換照原樣）</div><textarea data-t rows="3">')+esc(line.text)+'</textarea>'
       +i18nT('<div class="ed-row"><button data-go="text" class="ed-go">存檔</button></div>');
  }else if(edTab==='face'){
    const art=who && artOf(who);
    const hasP=line.portrait && line.portrait.expr!==undefined;
    body = !art ? i18nT('<div class="ed-note">這一拍的說話者沒有立繪</div>')
      : !hasP ? i18nT('<div class="ed-note">⚠ 這一拍沒有寫立繪（沿用前面的）—— 要換的話對台上的人按右鍵，改的是設定那張的那一拍</div>')
      : '<div class="ed-note">'+esc(nameOf(who)||who)+i18nT('　目前：')+esc(line.portrait.expr||i18nT('（基本）'))+i18nT('　點一張就寫進這一拍</div>')
       +'<div class="ed-grid">'+Object.keys(art.expr||{}).map(k=>{ const s=exprSrc(art,k)||art.base; return s ?
          '<button data-face="'+esc(k)+'" class="'+(k===line.portrait.expr?'on':'')+'"><img loading="lazy" src="'+esc(s)+'"><span>'+esc(k)+'</span></button>' : ''; }).join('')+'</div>';
  }else if(edTab==='fx'){
    if(edFx===null) edFx=bubbleFxList(line);
    /* 震動（ver -1881，Ray：「沒有我明示的對話框特效…讓我可以在編輯中拿掉」）：
       這一拍的 `shake`（只抖框 'bubble'／全畫面 true）也在這一頁看得到、改得掉。 */
    const sk = line.shake==='bubble' ? 'bubble' : (line.shake ? 'screen' : 'none');
    body=i18nT('<div class="ed-note">對話框效果（可複選；點了先預覽，按「套用」才寫進這一拍）</div>')+chips(edFx,'fxk')
       +i18nT('<div class="ed-row"><button data-fxclear>全部取消</button><button data-go="fx" class="ed-go">套用</button></div>')
       +i18nT('<div class="ed-note">震動（目前：')+({none:i18nT('無'),bubble:i18nT('只抖對話框'),screen:i18nT('全畫面')})[sk]+i18nT('）點一下就寫進這一拍</div>')
       +'<div class="ed-row">'+[['none',i18nT('無')],['bubble',i18nT('只抖對話框')],['screen',i18nT('全畫面')]].map(([k,n])=>
          '<button data-shake="'+k+'" class="'+(k===sk?'on':'')+'">'+n+'</button>').join('')+'</div>';
  }else if(edTab==='ins'){
    const sps=edSpeakers();
    if(!edIns.speaker) edIns.speaker = who && sps.some(x=>x.id===who) ? who : 'NARRATION';
    const art=artOf(edIns.speaker), ks=art ? abcSort(Object.keys(art.expr||{})) : [];
    body='<div class="ed-row"><button data-w="before" class="'+(edIns.where==='before'?'on':'')+i18nT('">插在這一拍前</button>')
       +'<button data-w="after" class="'+(edIns.where==='after'?'on':'')+i18nT('">插在這一拍後</button></div>')
       +i18nT('<div class="ed-row"><span>說話者</span><select data-sp>')+sps.map(x=>'<option value="'+x.id+'"'+(x.id===edIns.speaker?' selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></div>'
       +(art ? i18nT('<div class="ed-row"><span>差分</span><select data-ex><option value="">（基本）</option>')+ks.map(k=>'<option'+(k===edIns.expr?' selected':'')+'>'+esc(k)+'</option>').join('')+'</select></div>' : '')
       +i18nT('<textarea data-it rows="2" placeholder="台詞（空白＝無台詞拍）">')+esc(edIns.text)+'</textarea>'
       +i18nT('<div class="ed-note">對話框效果（可複選）</div>')+chips(edIns.fx,'ifx')
       +i18nT('<div class="ed-row"><button data-go="ins" class="ed-go">插入</button></div>');
  }else if(edTab==='del'){
    body=i18nT('<div class="ed-note">刪掉這一拍：「')+esc(nameOf(line.speaker)||line.speaker||'')+i18nT('：')+esc(typeof line.text==='string'?line.text:i18nT('（分段台詞）'))+i18nT('」</div>')
       +'<div class="ed-row"><button data-go="del" class="ed-go ed-danger">'+(edArm==='del'?i18nT('確認刪除？'):i18nT('刪除這一拍'))+'</button></div>';
  }else if(edTab==='tune'){
    body='<div data-tunehost></div>';
  }
  /* ⚠ 重畫前先把立繪調整面板還給舞台 —— 它若還在上一次的 tunehost 裡，innerHTML 會把它一起銷毀。 */
  { const t0=$('storyTune'), st=$('storyStage'); if(t0 && st && p.contains(t0)) st.appendChild(t0); }
  p.innerHTML='<div class="ed-head">'+tabs.map(([k,n])=>'<button data-tab="'+k+'" class="'+(k===edTab?'on':'')+'">'+n+'</button>').join('')
    +'<button data-x>✕</button></div>'
    +(line ? i18nT('<div class="ed-note">第 ')+(lineIdx+1)+i18nT(' 拍・')+esc(nameOf(line.speaker)||line.speaker||i18nT('（演出拍）'))+'</div>' : '')
    +body+(edMsg ? '<div class="ed-msg'+(/失敗|⚠/.test(edMsg)?' bad':'')+'">'+esc(edMsg)+'</div>' : '');
  /* 調整頁：把原本那張立繪調整面板搬進來（同一份實作，鐵律 8）。 */
  const t=$('storyTune'), host=p.querySelector('[data-tunehost]');
  if(host && t){ host.appendChild(t); tuneOn=true; tuneRender(); }
  else if(t && tuneOn){ tuneOn=false; const st=$('storyStage'); if(st && t.parentNode!==st) st.appendChild(t); tuneRender(); }
  p.querySelector('[data-x]').onclick=edClose;
  p.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{ edTab=b.dataset.tab; edArm=null; edMsg=''; edFx=null; edRender(); });
  p.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{ edIns.where=b.dataset.w; edRender(); });
  const sp=p.querySelector('[data-sp]'); if(sp) sp.onchange=()=>{ edIns.speaker=sp.value; edIns.expr=''; edIns.text=(p.querySelector('[data-it]')||{}).value||''; edRender(); };
  const ex=p.querySelector('[data-ex]'); if(ex) ex.onchange=()=>{ edIns.expr=ex.value; };
  const it=p.querySelector('[data-it]'); if(it) it.oninput=()=>{ edIns.text=it.value; };
  p.querySelectorAll('[data-face]').forEach(b=>b.onclick=()=>edFace(b.dataset.face));
  const tog=(arr,k)=>{ const i=arr.indexOf(k); if(i>=0) arr.splice(i,1); else arr.push(k); };
  p.querySelectorAll('[data-fxk]').forEach(b=>b.onclick=()=>{ tog(edFx,b.dataset.fxk);
    applyBubbleFx($('storyBubble'), { bubbleFx:edFx }); edRender(); });
  p.querySelectorAll('[data-ifx]').forEach(b=>b.onclick=()=>{ tog(edIns.fx,b.dataset.ifx); edIns.text=(p.querySelector('[data-it]')||{}).value||''; edRender(); });
  const fxc=p.querySelector('[data-fxclear]'); if(fxc) fxc.onclick=()=>{ edFx=[]; applyBubbleFx($('storyBubble'), null); edRender(); };
  p.querySelectorAll('[data-shake]').forEach(b=>b.onclick=()=>edGo('shake:'+b.dataset.shake));
  const go=p.querySelector('[data-go]'); if(go) go.onclick=()=>edGo(go.dataset.go);
}
function edDone(r, okMsg){ edMsg = r.ok ? okMsg+i18nT('（')+r.text+i18nT('）') : i18nT('寫入失敗：')+r.text; edRender(); return r; }
function edFace(k){
  const line=edLine(); if(!line || !line.portrait) return;
  const who=line.portrait.char || line.speaker, loc=edLocate(), i=lineIdx;
  edMsg=i18nT('寫入中…'); edRender();
  /* ⚠ ver -1881（Ray：「安雅說俄文時無法改差分，提示『有二行』」）：連同前後各 80 拍的序列一起送 ——
     同一句台詞抄在兩個分支時，伺服器的退路（整拍範圍）靠它挑出唯一那一拍（同 `/__line`）。 */
  edPost('__beat', { text:loc.text, old:line.portrait.expr==null?null:line.portrait.expr, new:k, field:'expr',
                     prev:loc.prev, next:loc.next, blank:loc.blank, mark:loc.mark, before:loc.before, after:loc.after })
    .then(r=>{
      if(r.ok){ line.portrait.expr=k;
        if(lineIdx===i){ const sd=['L','R'].find(s=>slot[s]===who); if(sd){ ensureOn(who, k); if(shown[who]) shown[who].expr=k; layout(); } } }
      edDone(r, i18nT('已換差分'));
    });
}
function edGo(what){
  const line=edLine(); if(!line) return;
  const loc=edLocate(), i=lineIdx, lines=cur.lines;
  if(what==='text'){
    const ta=$('storyEdit').querySelector('[data-t]'); if(!ta || ta.value===line.text) return;
    const v=ta.value; edMsg=i18nT('寫入中…'); edRender();
    edPost('__text', { text:line.text, new:v, mark:loc.mark, prev:loc.prev, next:loc.next, before:loc.before, after:loc.after })
      .then(r=>{ if(r.ok){ line.text=v; const t=$('storyText'); if(t && lineIdx===i) t.textContent=lineText(line); } edDone(r, i18nT('已改台詞')); });
    return;
  }
  if(String(what).indexOf('shake:')===0){
    const k=what.slice(6), v = k==='bubble' ? 'bubble' : (k==='screen' ? true : null);
    edMsg=i18nT('寫入中…'); edRender();
    edPost('__line', Object.assign({ op:'set', key:'shake', value:v }, loc)).then(r=>{
      if(r.ok){ if(v) line.shake=v; else delete line.shake; }
      edDone(r, v ? i18nT('已設定震動') : i18nT('已拿掉震動'));
    });
    return;
  }
  if(what==='fx'){
    const v=(edFx||[]).slice(); edMsg=i18nT('寫入中…'); edRender();
    edPost('__line', Object.assign({ op:'set', key:'bubbleFx', value:v.length?v:null }, loc)).then(r=>{
      if(r.ok){ if(v.length) line.bubbleFx = v.length===1 ? v[0] : v; else delete line.bubbleFx; edFx=null; }
      edDone(r, v.length ? i18nT('已套用效果') : i18nT('已拿掉效果'));
    });
    return;
  }
  if(what==='del'){
    if(edArm!=='del'){ edArm='del'; edRender(); return; }
    edArm=null; edMsg=i18nT('寫入中…'); edRender();
    edPost('__line', Object.assign({ op:'delete' }, loc)).then(r=>{
      if(r.ok){ lines.splice(i, 1); histShift(i, -1);
        if(lineIdx===i){ if(i<lines.length){ replaying=true; try{ renderLine(); } finally{ replaying=false; } } else edClose(); } }
      if(edTab) edDone(r, i18nT('已刪除'));
    });
    return;
  }
  if(what==='ins'){
    const beat={ speaker:edIns.speaker||'NARRATION', expr:edIns.expr||null, text:edIns.text||'', bubbleFx:edIns.fx.slice() };
    edMsg=i18nT('寫入中…'); edRender();
    edPost('__line', Object.assign({ op:'insert', where:edIns.where, beat }, loc)).then(r=>{
      if(r.ok){
        const sp=beat.speaker, obj = (sp==='PLAYER' && !beat.text) ? { speaker:'PLAYER', blank:true }
          : Object.assign({ speaker:sp, text:beat.text }, (sp!=='NARRATION' && sp!=='PLAYER') ? { portrait:{ char:sp, expr:beat.expr, show:true } } : {});
        if(obj.speaker && beat.bubbleFx.length) obj.bubbleFx = beat.bubbleFx.length===1 ? beat.bubbleFx[0] : beat.bubbleFx;
        const at = edIns.where==='before' ? i : i+1;
        lines.splice(at, 0, obj); histShift(at, +1);
        if(edIns.where==='before' && lineIdx===i) lineIdx++;   // 還停在原本那一拍
        edIns.text=''; edIns.fx=[];
      }
      edDone(r, edIns.where==='before' ? i18nT('已插在前面') : i18nT('已插在後面（推進就演到它）'));
    });
  }
}
function tuneEnsure(){
  if(!document.body.classList.contains('testmode')) return;
  beatPick.ensureEditBtn($('storyBubble'), ()=>storyEditor('text'));
  if(edTab && !studioOn) edRender();   // 面板開著：跟著換到這一拍
  /* ver -1869（Ray：「可以把立繪鈕拿掉了」）：舞台左上那顆「立繪」鈕已拿掉 —— 入口只剩 ✎ 的「調整」頁；
     面板本體照舊建（對話編輯的調整頁與首頁的立繪調整工作室都用它）。 */
  const st=$('storyStage'); if(!st || $('storyTune')) return;
  const stop=e=>e.stopPropagation();
  const p=document.createElement('div'); p.id='storyTune';
  ['pointerdown','pointerup','click','touchstart'].forEach(ev=>p.addEventListener(ev, stop));
  st.appendChild(p);
}
function tuneRender(){
  const p=$('storyTune'); if(!p) return;
  p.classList.toggle('on', tuneOn);
  if(!tuneOn) return;
  if(studioOn) studioZoomApply();   // 換人／換邊／新圖載好都會重排面板，特寫跟著重新對準臉
  const sides=['L','R'].filter(sd=>slot[sd]);
  /* 工作室的選角兩列（ver -1820）：角色一欄、差分一欄；選了就上台。 */
  let studio='';
  if(studioOn){
    const cat=tuneCatalog();
    const row=sd=>{ const cur=studioSel[sd]||{}; const c=cat.find(x=>x.id===cur.id);
      return '<div class="tn-row tn-pick"><span>'+(sd==='L'?i18nT('左'):i18nT('右'))+'</span>'
        +'<select data-sc="'+sd+i18nT('"><option value="">（無）</option>')+cat.map(x=>'<option value="'+x.id+'"'+(x.id===cur.id?' selected':'')+'>'+x.name+'</option>').join('')+'</select>'
        +'<select data-se="'+sd+'"'+(c?'':' disabled')+'><option value="">'+i18nT('（基本）')+(c&&studioHasBlink(c.id,null)?' ●':'')+'</option>'
        +(c?c.exprs:[]).map(e=>'<option value="'+e+'"'+(e===cur.expr?' selected':'')+'>'+e+(studioHasBlink(c.id,e)?' ●':'')+'</option>').join('')+'</select></div>'; };
    /* 眨眼（Ray 2026-10-03：「整合到首頁的立繪檢查鈕」）：● ＝這張有眨眼補丁（script/blink.js）；
       「眨一下」立刻演一次、「頻繁眨眼」約 1 秒一次 —— 驗補丁對位用。 */
    const bk=['L','R'].filter(sd=>slot[sd]).map(sd=>(sd==='L'?i18nT('左'):i18nT('右'))+(blink.has((slotImg(sd)||{}).getAttribute?slotImg(sd).getAttribute('src'):'')?i18nT('有'):i18nT('無'))).join(i18nT(' ／ '));
    studio=row('L')+row('R')
      +'<div class="tn-row"><span>'+i18nT('眨眼')+'</span><span class="tn-path" style="flex:1">'+(bk||'—')+'</span>'
      +'<button data-act="blinknow">'+i18nT('眨一下')+'</button><button data-act="blinkfast" class="'+(blink.isFast()?'on':'')+'">'+i18nT('頻繁眨眼')+'</button></div>'
      /* 檢視（ver -1941，Ray：「立繪調整加入面部特寫跟慢放」）：特寫＝舞台放大到目前選取那一邊的臉；
         慢放＝眨眼計時與 CSS 動畫（呼吸／髮梢）一起放慢。只在工作室有效，離開就還原。 */
      +'<div class="tn-row"><span>'+i18nT('檢視')+'</span>'
      +'<button data-act="zoom" class="'+(studioZoom?'on':'')+'">'+i18nT('面部特寫')+'</button>'
      +'<button data-act="step" class="'+(studioStepOn?'on':'')+'">'+i18nT('逐格')+'</button>'
      +(studioStepOn ? '<button data-act="stepnext">'+i18nT('下一格 ▶')+'</button><span class="tn-path">'+i18nT(FRAME_NAME[blink.FRAMES[studioFrame]])+'</span>' : '')
      +'</div>'
      +i18nT('<div class="tn-row"><button data-act="exit">離開</button></div>');
  }
  if(!sides.length){ p.innerHTML=studio+i18nT('<div class="tn-empty">台上沒有立繪</div>'); tuneBindStudio(p); return; }
  if(sides.indexOf(tuneSide)<0) tuneSide = sides[sides.length-1];
  const c=tuneCur(tuneSide);
  const live=c && tuneLive[c.tk.key];
  const n=v=>(v==null?'—':(+v).toFixed(3).replace(/\.?0+$/,''));
  p.innerHTML = studio +
    '<div class="tn-row tn-who">'+sides.map(sd=>'<button data-side="'+sd+'" class="'+(sd===tuneSide?'on':'')+'">'
      +(sd==='L'?i18nT('左 '):i18nT('右 '))+(nameOf(slot[sd])||slot[sd])+'</button>').join('')+'</div>'
   +(c ? '<div class="tn-path">'+c.tk.expr+(c.tk.kind==='base'?i18nT('（寫在角色層：沒有自己值的差分會一起變）'):'')+'</div>'
   /* 對話中換差分（ver -1827，Ray：「對話中要可以選擇更換立繪，不是只有移動縮放」）：改的是設定這張的那一拍，
      寫進腳本檔（`beatChangeAt`，同右鍵）。工作室模式上面已經有選角兩列，不重複。 */
   +(studioOn ? '' : (()=>{ const art=artOf(c.id), b=beatOf[c.id];
        const ks=abcSort(Object.keys((art&&art.expr)||{}));
        return i18nT('<div class="tn-row"><span>差分</span><select data-bx>')
          +ks.map(k=>'<option'+(k===slotExpr[tuneSide]?' selected':'')+'>'+k+'</option>').join('')+'</select></div>'
          +'<div class="tn-path">'+(b ? i18nT('改寫這一拍：「')+(b.line.text||i18nT('（無台詞）'))+i18nT('」') : i18nT('⚠ 這張是沿用前面的，換了不會寫檔'))+'</div>'; })())
   /* 數字可以直接打（ver -1825）：Enter 或離開那一格就套用。 */
   +i18nT('<div class="tn-row"><span>大小 cm</span><input data-in="cm" type="number" step="1" value="')+n(c.f.cm)+i18nT('"><button data-k="cm" data-d="-1">－</button><button data-k="cm" data-d="1">＋</button></div>')
   +i18nT('<div class="tn-row"><span>上下</span><input data-in="yShift" type="number" step="1" value="')+n(c.f.yShift||0)+'"><button data-k="yShift" data-d="1">↑</button><button data-k="yShift" data-d="-1">↓</button></div>'
   +i18nT('<div class="tn-row"><span>左右</span><input data-in="fxShift" type="number" step="0.005" value="')+n(c.f.fxShift||0)+'"><button data-k="fxShift" data-d="0.005">←</button><button data-k="fxShift" data-d="-0.005">→</button></div>'
   /* 站位（ver -1892，Ray：「立繪調整要可以決定人物站左或右」）＝這一張的 `side`（同 speakers.js 既有的差分 side）。 */
   /* 眨眼節奏（ver -1938，Ray）：寫這一張的 `blink`，存檔同大小／上下／左右那顆「儲存」。 */
   +(()=>{ const m=c.f.blink||'one', has=blink.has((slotImg(tuneSide)||{getAttribute:()=>''}).getAttribute('src'));
       const opts=[['one',i18nT('一般眨眼（平均時間單眨）')],['oneTwo',i18nT('一二拍眨眼')],['twoOne',i18nT('二一拍眨眼')],['off',i18nT('不眨眼')]];
       return '<div class="tn-row"><span>'+i18nT('眨眼')+'</span><select data-blink'+(has?'':' disabled')+'>'
         +opts.map(([v,t])=>'<option value="'+v+'"'+(v===m?' selected':'')+'>'+t+'</option>').join('')+'</select>'
         +(has?'':'<span class="tn-path">'+i18nT('（這張沒有眨眼補丁）')+'</span>')+'</div>'; })()
   /* 這一拍的眼睛（ver -1959，Ray：「半眨、瞳顫、淚眼…都是單獨標記在該拍」）：寫這一拍的 `eyes`（`/__line set`），
      不寫 speakers.js。工作室模式沒有「這一拍」，只做預覽。素材沒產生的那幾顆灰掉。 */
   +(()=>{ const src=(slotImg(tuneSide)||{getAttribute:()=>''}).getAttribute('src'), ey=eyesAt(tuneSide);
       const can={ half:blink.has(src), tremble:eyefx.has(src,'tremble'), trembleslow:eyefx.has(src,'trembleslow'), tear:eyefx.has(src,'tear') };
       const nm={ half:i18nT('半眨'), tremble:i18nT('瞳顫快'), trembleslow:i18nT('瞳顫慢'), tear:i18nT('淚眼') };
       return '<div class="tn-row"><span>'+(studioOn?i18nT('眼睛（預覽）'):i18nT('這一拍眼睛'))+'</span>'
         +eyefx.MARKS.map(k=>'<button data-eyes="'+k+'" class="'+(ey.list.includes(k)?'on':'')+'"'+(can[k]?'':' disabled')+'>'+nm[k]+'</button>').join('')+'</div>'; })()
   +i18nT('<div class="tn-row"><span>站位</span><button data-act="sideL" class="')+(tuneSide==='L'?'on':'')+i18nT('">站左</button><button data-act="sideR" class="')+(tuneSide==='R'?'on':'')+i18nT('">站右</button></div>')
   /* 水平翻轉（ver -1898 改，Ray：「立繪編輯的翻轉只是轉那一拍的圖而已」）＝**這一拍**的 `flip:true`，
      按下去直接寫進腳本那一行（`/__line set`），不寫 speakers.js。工作室模式沒有「這一拍」，不給。 */
   +(studioOn ? '' : (()=>{ const ln=edLine(); const on=!!(ln && ln.flip && beatFlip.has(c.id));
        return i18nT('<div class="tn-row"><span>這一拍翻轉</span><button data-act="flip" class="')+(on?'on':'')+'">'+(on?i18nT('翻轉中'):i18nT('未翻轉'))+'</button></div>'; })())
   +'<div class="tn-row"><button data-act="big" class="'+(tuneBig?'on':'')+i18nT('">步進×5</button>')
   +'<button data-act="undo"'+(live?'':' disabled')+i18nT('>還原</button>')
   +'<button data-act="save" class="tn-save"'+(live?'':' disabled')+'>'+(c && tuneArm===c.tk.key ? i18nT('確認寫入？') : i18nT('儲存'))+'</button>'
   +'<button data-act="std">'+(c && tuneArm==='std:'+c.id ? i18nT('確認標準化？') : i18nT('標準化'))+'</button></div>' : '')
   +(tuneMsg ? '<div class="tn-path" style="color:'+(/失敗/.test(tuneMsg)?'#e57373':'#8fd18f')+'">'+tuneMsg+'</div>' : '');
  tuneBindStudio(p);
  { const bx=p.querySelector('select[data-bx]');
    if(bx){ ['pointerdown','click','keydown'].forEach(ev=>bx.addEventListener(ev, e=>e.stopPropagation()));
      bx.addEventListener('change', ()=>{ tuneMsg=i18nT('寫入中…'); tuneRender();
        beatChangeAt(tuneSide, bx.value).then(r=>{ tuneMsg=(r.ok?i18nT('已換差分，寫入：'):i18nT('換差分失敗：'))+r.text; tuneRender(); }); }); } }
  p.querySelectorAll('button[data-eyes]').forEach(bt=>bt.addEventListener('click', e=>{
    e.stopPropagation();
    const cur=tuneCur(tuneSide); if(!cur) return;
    const k=bt.dataset.eyes, had=eyesAt(tuneSide).list;
    let nx=had.includes(k) ? had.filter(x=>x!==k) : had.filter(x=>!(k!=='half' && x!=='half')).concat([k]);   // 瞳顫快／慢／淚眼三選一（半眨可疊）
    nx=eyefx.MARKS.filter(x=>nx.includes(x));
    const val = nx.length ? (nx.length===1 ? nx[0] : nx) : null;
    if(studioOn){ studioEyes[tuneSide]=val; blinkBind(tuneSide); return tuneRender(); }
    const ln=edLine(); if(!ln) return;
    if(beatEyesWho && beatEyesWho!==cur.id && ln.eyes){ tuneMsg=i18nT('這一拍的眼睛標在另一個人身上，先取消那邊'); return tuneRender(); }
    tuneMsg=i18nT('寫入中…'); tuneRender();
    edPost('__line', Object.assign({ op:'set', key:'eyes', value:val }, edLocate())).then(r=>{
      if(r.ok){ if(val){ ln.eyes=val; beatEyesWho=cur.id; beatEyes=val; } else { delete ln.eyes; beatEyesWho=null; beatEyes=null; }
                if(eyefx.eyesOf(val).fx==='tear') heldTear[cur.id]=true; else delete heldTear[cur.id]; blinkBind(tuneSide); }
      tuneMsg=(r.ok?i18nT('這一拍眼睛已寫入：'):i18nT('寫入失敗：'))+r.text; tuneRender();
    });
  }));
  { const bs=p.querySelector('select[data-blink]');
    if(bs){ ['pointerdown','click','keydown'].forEach(ev=>bs.addEventListener(ev, e=>e.stopPropagation()));
      bs.addEventListener('change', ()=>{
        const cur=tuneCur(tuneSide); if(!cur) return;
        const L=Object.assign({}, tuneLive[cur.tk.key] || {}); L.blink=bs.value;
        tuneLive[cur.tk.key]=L; tuneArm=null; tuneMsg='';
        blinkBind(tuneSide);                       // 立刻換節奏預覽
        if(bs.value!=='off') blink.now(slotEl(tuneSide));
        tuneRender();
      }); } }
  p.querySelectorAll('input[data-in]').forEach(inp=>inp.addEventListener('change', ()=>{
    const cur=tuneCur(tuneSide); if(!cur) return;
    const v=parseFloat(inp.value); if(!isFinite(v)) return tuneRender();
    const L=Object.assign({}, tuneLive[cur.tk.key] || {}); L[inp.dataset.in]=v;
    tuneLive[cur.tk.key]=L; tuneArm=null; tuneMsg=''; layout(); tuneRender();
  }));
  p.querySelectorAll('input[data-in]').forEach(inp=>['pointerdown','click','keydown'].forEach(ev=>inp.addEventListener(ev, e=>e.stopPropagation())));
  p.querySelectorAll('button').forEach(btn=>btn.addEventListener('click', e=>{
    e.stopPropagation();
    if(btn.dataset.act==='exit') return;   // 工作室的離開由 tuneBindStudio 處理
    if(btn.dataset.side){ tuneSide=btn.dataset.side; return tuneRender(); }
    const cur=tuneCur(tuneSide); if(!cur) return;
    const k=btn.dataset.k, act=btn.dataset.act;
    if(k){
      const d=parseFloat(btn.dataset.d)*(tuneBig?5:1);
      const L=Object.assign({}, tuneLive[cur.tk.key] || {});
      const v=(k==='cm') ? (cur.f.cm||0) : (cur.f[k]||0);
      L[k]=Math.round((v+d)*1000)/1000;
      tuneLive[cur.tk.key]=L; tuneArm=null; tuneMsg=''; layout(); return tuneRender();
    }
    if(act==='big'){ tuneBig=!tuneBig; return tuneRender(); }
    if(act==='flip'){
      const ln=edLine(); if(!ln) return;
      const on=!(ln.flip && beatFlip.has(cur.id)), loc=edLocate();
      tuneMsg=i18nT('寫入中…'); tuneRender();
      edPost('__line', Object.assign({ op:'set', key:'flip', value:on||null }, loc)).then(r=>{
        if(r.ok){ if(on){ ln.flip=true; beatFlip.add(cur.id); } else { delete ln.flip; beatFlip.delete(cur.id); } layout(); }
        tuneMsg=(r.ok?(on?i18nT('這一拍已翻轉：'):i18nT('這一拍已取消翻轉：')):i18nT('寫入失敗：'))+r.text; tuneRender();
      });
      return;
    }
    if(act==='sideL' || act==='sideR'){
      const to = act==='sideL' ? 'L' : 'R';
      if(to===tuneSide) return;
      const L=Object.assign({}, tuneLive[cur.tk.key] || {}); L.side=to;
      tuneLive[cur.tk.key]=L; tuneArm=null; tuneMsg='';
      tuneMoveSide(tuneSide, to);
      return tuneRender();
    }
    if(act==='undo'){ delete tuneLive[cur.tk.key]; layout(); blinkBind(tuneSide); return tuneRender(); }
    if(act==='save') tuneSave(cur);
    if(act==='std') tuneStd(cur);
  }));
}
/* 立繪調整：把 `from` 那一邊的人搬到 `to`（ver -1892）。那一邊站著別人 ⇒ 對調（只是預覽，
   對方的站位用 `sideOverride` 暫時擺，不寫檔）。 */
function tuneMoveSide(from, to){
  const id=slot[from], ex=slotExpr[from]; if(!id) return;
  const oid=slot[to], oex=slotExpr[to];
  leaveSlot(from);
  if(oid){ leaveSlot(to); sideOverride[oid]=from; ensureOn(oid, oex); }
  sideOverride[id]=to;
  ensureOn(id, ex);
  tuneSide=to; layout();
}
/* ══ 標準化（ver -1825，Ray：「按下去會以當前的數值套用該角色所有立繪」）══
   目前面板上的 cm／yShift／fxShift 寫進這個角色的**基本立繪（角色層）＋每一張差分**，
   speakers.js 與飛行頁一起寫（`/__tune` 的批次）。同樣按兩下確認。
   ⚠ 差分自己寫過的 `standCm`（坐姿／近景）不動 —— 只改這三個數字。 */
function tuneStd(cur){
  const art=artOf(cur.id); if(!art) return;
  const f=cur.f, set={ cm:f.cm, yShift:f.yShift||0, fxShift:f.fxShift||0 };
  const items=[];
  if(art.base) items.push({ kind:'base', key:art.base });
  for(const k of Object.keys(art.expr||{})){ const e=art.expr[k]; if(e && typeof e==='object' && e.src) items.push({ kind:'src', key:e.src }); }
  const armKey='std:'+cur.id;
  if(tuneArm!==armKey){ tuneArm=armKey; tuneMsg=i18nT('再按一次「標準化」：')+(nameOf(cur.id)||cur.id)+i18nT(' 全部 ')+items.length+i18nT(' 張 → cm ')+set.cm+i18nT('，上下 ')+set.yShift+i18nT('，左右 ')+set.fxShift; tuneRender(); return; }
  tuneArm=null;
  const url=new URL('__tune', new URL('../', import.meta.url)).pathname;
  fetch(url, { method:'POST', body:JSON.stringify({ items, set }) })
    .then(r=>r.text().then(t=>({ ok:r.ok, st:r.status, t })))
    .then(({ok, st, t})=>{
      if(!ok){ tuneMsg=i18nT('標準化失敗（HTTP ')+st+i18nT('）：')+t; tuneRender(); return; }
      Object.assign(art, set);
      for(const k of Object.keys(art.expr||{})){ const e=art.expr[k]; if(e && typeof e==='object' && e.src) Object.assign(e, set); }
      for(const it of items) delete tuneLive[it.key];
      tuneMsg=i18nT('已標準化 speakers.js（')+t+i18nT('）'); layout(); tuneRender();
      /* 飛行頁直接讀 speakers.js（ver -1833），不必同步。 */
    })
    .catch(e=>{ tuneMsg=i18nT('標準化失敗：')+e; tuneRender(); });
}
function tuneBindStudio(p){
  if(!studioOn) return;
  p.querySelectorAll('select[data-sc]').forEach(sel=>sel.addEventListener('change', ()=>studioPut(sel.dataset.sc, sel.value||null, null)));
  p.querySelectorAll('select[data-se]').forEach(sel=>sel.addEventListener('change', ()=>{
    const sd=sel.dataset.se, cur=studioSel[sd]; if(cur) studioPut(sd, cur.id, sel.value||null); }));
  const ex=p.querySelector('[data-act="exit"]');
  if(ex) ex.addEventListener('click', e=>{ e.stopPropagation(); studioExit(); });
  const bn=p.querySelector('[data-act="blinknow"]');
  if(bn) bn.addEventListener('click', e=>{ e.stopPropagation(); for(const sd of ['L','R']) if(slot[sd]) blink.now(slotEl(sd)); });
  const bz=p.querySelector('[data-act="zoom"]');
  if(bz) bz.addEventListener('click', e=>{ e.stopPropagation(); studioZoom=!studioZoom; studioZoomApply(); tuneRender(); });
  const bst=p.querySelector('[data-act="step"]');
  if(bst) bst.addEventListener('click', e=>{ e.stopPropagation(); studioStep(!studioStepOn); tuneRender(); });
  const bsn=p.querySelector('[data-act="stepnext"]');
  if(bsn) bsn.addEventListener('click', e=>{ e.stopPropagation(); studioStepNext(); tuneRender(); });
  const bf=p.querySelector('[data-act="blinkfast"]');
  if(bf) bf.addEventListener('click', e=>{ e.stopPropagation(); blink.setFast(!blink.isFast());
    if(blink.isFast()) for(const sd of ['L','R']) if(slot[sd]) blink.now(slotEl(sd));
    tuneRender(); });
}
/* ══ 工作室的檢視工具（ver -1941）══ */
let studioZoom=false;
/* 面部特寫：#storyCast 整層放大 3 倍，把目前選取那一邊的臉移到畫面中上。
   臉的位置由取景值推（fx＝臉中心的橫向比例；縱向＝頭頂往下 0.55 頭身，同 breath.js 的頭身算法）。 */
function studioZoomApply(){
  const cast=$('storyCast'); if(!cast) return;
  const sd=slot[tuneSide] ? tuneSide : (slot.L ? 'L' : (slot.R ? 'R' : null));
  if(!studioOn || !studioZoom || !sd){ cast.style.transform=''; cast.style.transformOrigin=''; return; }
  const box=slotEl(sd), im=slotImg(sd), fr=frameOf(slot[sd], slotExpr[sd]);
  if(!box || !im || !im.naturalHeight || !fr){ cast.style.transform=''; return; }
  const NH=im.naturalHeight, w=box.offsetWidth, h=box.offsetHeight;
  const fx=box.classList.contains('mirrored') ? 1-fr.fx : fr.fx;
  const hh=(fr.bot-fr.top)/(fr.cm||160)*((fr.standCm||fr.cm||160)/7);
  const px=box.offsetLeft + w*fx, py=box.offsetTop + h*((fr.top + hh*0.55)/NH);
  const k=3, cx=cast.clientWidth/2, cy=cast.clientHeight*0.45;
  cast.style.transformOrigin='0 0';
  cast.style.transform='translate('+(cx-px*k)+'px,'+(cy-py*k)+'px) scale('+k+')';
}
/* 逐格（ver -1942，Ray：「應該只有睜、半、閉三格，逐格是指這三格」）：
   · 眨眼：blink.setStep 停掉自動眨眼；「下一格」＝睜 → 半閉 → 全閉 → 睜…（blink.frame），台上兩邊一起。
   · CSS 動畫（呼吸、髮梢）也一起停住，看眼睛時畫面不會動；逐格期間新起的動畫每 0.2 秒掃一次停住。 */
let studioStepOn=false, studioStepT=0, studioFrame=0;
const FRAME_NAME={ o:i18nT('睜'), h:i18nT('半'), c:i18nT('閉') };
function studioAnims(){ const c=$('storyCast'); return c ? c.getAnimations({subtree:true}) : []; }
function studioStep(on){
  studioStepOn=!!on; studioFrame=0; blink.setStep(studioStepOn);
  clearInterval(studioStepT); studioStepT=0;
  if(studioStepOn){
    const hold=()=>{ for(const a of studioAnims()) if(a.playState==='running') a.pause(); };
    hold(); studioStepT=setInterval(hold, 200);
  }else for(const a of studioAnims()) a.play();
}
function studioStepNext(){
  if(!studioStepOn) return;
  studioFrame=(studioFrame+1)%blink.FRAMES.length;
  for(const sd of ['L','R']) if(slot[sd]) blink.frame(slotEl(sd), blink.FRAMES[studioFrame]);
}
/* 工作室下拉選單的 ●：這個角色的這一張差分（null＝基本立繪）有沒有眨眼補丁。 */
function studioHasBlink(id, e){
  const sp=SPEAKERS[id]; if(!sp) return false;
  return blink.has(srcFor(sp.art, e||null));
}
function tuneSave(cur){
  const L=tuneLive[cur.tk.key]; if(!L) return;
  const base=frameOf(cur.id, slotExpr[tuneSide]) || {};
  const lines=Object.keys(L).map(k=>'  '+k+i18nT('：')+(base[k]==null?i18nT('（無）'):base[k])+' → '+L[k]);
  /* ⚠ 不用 `window.confirm`（ver -1824）：內建預覽視窗會把它吞掉、當成「取消」，連請求都不送 ——
     Ray 存了好幾次伺服器一筆都沒收到。改成面板上按兩下：第一下顯示要寫什麼，第二下才寫。 */
  if(tuneArm!==cur.tk.key){ tuneArm=cur.tk.key; tuneMsg=i18nT('再按一次「儲存」寫入：')+lines.join(i18nT('，')); tuneRender(); return; }
  tuneArm=null;
  const url=new URL('__tune', new URL('../', import.meta.url)).pathname;
  fetch(url, { method:'POST', body:JSON.stringify({ kind:cur.tk.kind, key:cur.tk.key, set:L }) })
    .then(r=>r.text().then(t=>({ ok:r.ok, st:r.status, t })))
    .then(({ok, st, t})=>{
      if(!ok){ tuneMsg=i18nT('寫入失敗（HTTP ')+st+i18nT('）：')+t+(st===404||st===501?i18nT('（這個伺服器沒有存檔功能，要重開 devserver）'):''); tuneRender(); return; }
      tuneMsg=i18nT('已寫入 speakers.js：')+cur.tk.key.split('/').pop();
      Object.assign(cur.tk.obj, L);          // 這一輪不必重載就生效（檔案已經是同一組值）
      delete tuneLive[cur.tk.key]; layout(); tuneRender();
      console.log('[立繪調整] 已寫入 speakers.js', cur.tk.key, L);
      /* 飛行頁不再有自己的一份（ver -1833：它直接讀 speakers.js），不必同步。 */
    })
    .catch(e=>{ tuneMsg=i18nT('寫入失敗：')+e; tuneRender(); });
}
/* ══ 立繪調整區（ver -1819，Ray：「出個立繪調整區，進去先選飛行或一般，然後選左右角色」）══
   首頁「立繪」鈕 → 一般 → 這兩支：`tuneCatalog()` 給名單、`tuneStudio()` 開工作室（見下）。
   ⚠ 名單以**立繪**為單位（同一張 ART 只列一次，取第一個指到它的 speaker id）—— 正名前後兩個 id
     指同一張圖（OFFICER／RENNA），列兩次只會讓人以為是兩組取景。 */
/* 編輯器的立繪／差分選單一律字母順序（ver -2008，Ray：「編輯器立繪選擇用字母順序排列」）。
   ⚠ 只排**選單**；`ART[].expr` 的原始順序不動（別處還有照它走的東西）。 */
const abcCmp = (a,b)=>String(a).localeCompare(String(b), 'en', { sensitivity:'base', numeric:true });
const abcSort = list => list.slice().sort(abcCmp);
export function tuneCatalog(){
  const seen={}, out=[];
  for(const id0 of Object.keys(SPEAKERS)){
    const k=SPEAKERS[id0] && SPEAKERS[id0].art, a=k && ART[k];
    if(!a || !a.base || seen[k]) continue; seen[k]=1;
    /* 優先用與立繪同名的那個 id（`renna` → RENNA，不是正名前的 OFFICER「監察官」）。 */
    const up=String(k).toUpperCase(), id=(SPEAKERS[up] && SPEAKERS[up].art===k) ? up : id0;
    out.push({ id, key:String(k), name:(nameOf(id)||id)+i18nT('（')+k+i18nT('）'), exprs:abcSort(Object.keys(a.expr||{})) });
  }
  return out.sort((x,y)=>abcCmp(x.key, y.key));   // 編輯器的立繪選單一律字母順序（ver -2008，Ray）
}
/* ══ 調整工作室（ver -1820，Ray：「立繪調整是用電腦進行…隨選隨上」「選擇角色，然後下一欄就可以下拉選擇差分」）══
   舞台開著但**不播任何劇本**：面板上兩列「左／右：角色 → 差分」下拉，選了就上台（`studioPut`），
   點畫面不推進任何東西（`advance` 開頭擋），要離開按面板的「離開」。
   ⚠ 站哪邊用 `sideOverride`（整幕站位覆寫那一份），不另外記一份。 */
let studioOn=false, studioDone=null;
const studioSel={ L:null, R:null };
export function tuneStudio(done){
  const st=$('storyStage'); if(!st) return;
  studioDone=done||null; studioOn=true; tuneOn=true;
  st.classList.add('on'); tuneEnsure(); hideBubble();   // 沒有台詞，收掉對話框
  for(const sd of ['L','R']) if(studioSel[sd]) studioPut(sd, studioSel[sd].id, studioSel[sd].expr);
  tuneRender();
}
/* 左右可以選同一人（ver -1821，Ray）：槽位以 speaker id 記，同一個 id 站不了兩邊 ——
   右邊那一位改用暫時的別名 id（`<id>__R`，指到同一張 ART），取景與存檔照立繪算，兩邊是同一組值。 */
function studioId(side, id){
  if(!id || side!=='R') return id;
  const al=id+'__R';
  if(!SPEAKERS[al]) SPEAKERS[al]=Object.assign({}, SPEAKERS[id]);
  return al;
}
function studioPut(side, id, expr){
  const pid=studioId(side, id);
  if(slot[side] && slot[side]!==pid) leaveSlot(side);
  studioSel[side] = id ? { id, expr:expr||null } : null;
  if(id){
    sideOverride[pid]=side;
    ensureOn(pid, expr||null);
  }
  for(const sd of ['L','R']){ const el=slotEl(sd); if(el){ el.classList.remove('dim'); } }   // 兩個都亮：調的是取景不是誰在講話
  const other = side==='L' ? 'R' : 'L';
  tuneSide = id ? side : (slot[other] ? other : side);
  layout(); tuneRender();
}
function studioExit(){
  studioOn=false; tuneOn=false;
  blink.setFast(false);   // 頻繁眨眼只給工作室驗補丁用，離開就回到正常節奏
  studioZoom=false; studioStep(false); studioZoomApply();   // 特寫與逐格也一樣（ver -1941／-1942）
  for(const sd of ['L','R']) if(slot[sd]) leaveSlot(sd);
  sideOverride={};
  tuneRender(); close();
  const cb=studioDone; studioDone=null; if(cb) cb();
}
let beatFlip = new Set();   // 現在翻著的人（renderLine 設；見那裡的說明；ver -2147 起可以同時好幾個）
/* 這一拍的眼睛標記（ver -1959）：`eyes`（half／tremble／tear，見 modules/eyefx.js 的 eyesOf）套在誰身上。
   同 flip：只管這一拍，下一拍沒寫就回到平常。`studioEyes`＝工作室模式（沒有「這一拍」）的預覽值。 */
let beatEyesWho = null, beatEyes = null;
/* ══ 淚眼是「狀態」，不是「這一拍」（ver -2006，Ray：「淚眼在人物不說話暗調時就會撤掉，這不對，應該維持」）══
   標了 tear 的人，換別人講話（她被壓暗）時淚光**照留**；要等**她自己的下一拍**才重新決定
   （那一拍還寫 tear 就續、沒寫就收）。半眨與瞳顫照舊只管那一拍 —— 那是動作，淚是狀態。
   擁有者：`renderLine`（她自己的拍）／`clearCast`（整段收場）／管理人改那一拍的眼睛。 */
const heldTear = {};
const studioEyes = { L:null, R:null };
function layout(){
  tuneEnsure();
  const stage=$('storyStage'); if(!stage) return;
  /* ⚠ 高度取**立繪區**（#storyCast）而不是整個舞台（ver -316）：下半是固定的
     戰鬥盤面，拿整個舞台高去算的話人會被畫到盤面底下，而且「腳落地平線」
     那條規則會落在錯的地方。 */
  const cast=$('storyCast');
  const W=stage.clientWidth;
  /* ⚠ 相機的分母用**視口高 × 56%**，不是 `#storyCast` 的即時高度（ver -355（-893 前用詞），
     照飛行畫面那一套：一個 rect 都不逐句量）。兩者在靜止時相等，但元素的高度會在
     轉場／網址列收合時被抓到中間值，那一瞬的值又被快取一整場。 */
  const VH = window.innerHeight || document.documentElement.clientHeight || 0;
  const H  = VH * STAGE().topRatio;         // 單一真相：config.castStage（見鐵律 7）
  if(!W || !H) return;
  const g=camGeom(H, W);
  const top=g.head;          // 頭頂落點（相機頂線是 g.top，只給 pxCm 用）

  /* 最高的人定義相機：頭頂貼頂線、身體露出 CAST_SHOW。
     ⚠⚠ 相機要**快取**（ver -346，與 modules/tutorial.js 同一個修法）：手機瀏覽器的
       工具列收合會讓 `#storyCast` 的高度變幾十像素，而這裡是**每一句**重算的 ——
       同一張立繪在相鄰兩句之間就會忽大忽小。寬度沒變、高度變化 18% 以內一律沿用；
       真的轉向（寬度變）或版面大改才重量。 */
  let pxCm = g.px;

  const on=[];
  for(const side of ['L','R']){
    const el=slotEl(side), im=slotImg(side), id=slot[side];
    if(!el || !im || !id || !im.naturalWidth) continue;
    const a0=frameOf(id, slotExpr[side]); if(!a0) continue;
    const tk=tuneKey(id, slotExpr[side]);
    const a=(tk && tuneLive[tk.key]) ? Object.assign({}, a0, tuneLive[tk.key]) : a0;   // 立繪調整工具的即時預覽（ver -1812）
    on.push({ el, im, a, side });
  }
  if(!on.length) return;
  const solo = on.length===1;

  /* 依 pxCm 求每個人的縮放、頭頂 y、以及**畫面內看得見的那一段圖列**，
     只拿那一段量輪廓（見 measureBounds 的警告）。 */
  const calc = ()=>on.map(o=>{
    const a=o.a;
    /* ══⚠⚠ `fitStage:true`（ver -744，Ray：「主角群高度固定，群眾全入鏡，
       小一點點沒關係」）══ 這一張**整張入鏡**：縮放＝貼滿立繪區高、底貼舞台底，
       完全不進身高那套（cm／讓位／shift 都與它無關）。
       第一個用例是北泊送行的群眾（一張圖畫好幾個人，鎖身高沒有意義）。
       ⚠ 它也**不得參與**下面的 shift：-743 的近景縮圖版就是踩了這個 ——
         群眾的腳高於畫面底，shift 把**全員**往下推，主角群高度跟著跑掉
         （Ray 回報的正是這個）。 */
    if(a.fitStage){
      /* ver -745（Ray：「群眾可以過中線，以全員入鏡為標準，腳部可以裁，
         左右上不可」）：改鎖**寬度**——整張圖貼滿舞台寬（過中線是當然的），
         上緣貼頂；比舞台高的部分裁**腳**（下緣），比舞台矮就底貼底。 */
      const s0 = W / o.im.naturalWidth;
      const ih = s0 * o.im.naturalHeight;
      const yT = (ih >= H) ? 0 : (H - ih);   // 高則頂貼頂裁腳；矮則底貼底
      return { ...o, s:s0, headY:yT+s0*a.top, yTop:yT, fitStage:true,
               b:measureBounds(o.im, a.top, a.bot) };
    }
    /* 縮放：鎖身高。faceAdj＝逐張的畫風補償（見 speakers.js 的說明），沒寫就是 1。
       ⚠⚠ 中景有敵人（stageCgBack 非空）時再乘「戰鬥中對話立繪尺寸」（ver -878，
       Ray：「從鹿主出現時立繪就採戰鬥中對話立繪尺寸」）—— 單一真相在
       config.castStage.battleTalkScale（鐵律 7），戰鬥內對白那邊（tutorial.js）
       讀同一個數字。頭頂錨不動、由下面的 shift 把腳落回畫面底。 */
    const btk   = stageCgBack ? (STAGE().battleTalkScale||1) : 1;
    const s     = pxCm*a.cm/(a.bot-a.top) * (a.faceAdj||1) * btk;
    /* ⚠ 身高差的縱向讓位**只在兩人同台時**才做（ver -319，Ray：「立繪太低」）。
       它的用意是「四個人的腳落在同一條地平線上」—— 台上只有一個人的時候沒有
       對象可以對齊，那 (CAST_TALL−cm)×pxCm 就只是在頭頂上方空出一塊
       （諾薇兒 165 vs 最高的 176，實測空掉 62px，在 494 高的立繪區裡很明顯）。 */
    /* ⚠⚠ 身高讓位**一律套用**，不再分單人／兩人（ver -336）。
       原本單人時不讓位，於是同一張立繪在「單人那一格」與「兩人那一格」高低不同 ——
       Ray 回報「『讓開』出來的時候諾薇兒立繪縮小了」，看到的就是這個位移
       （實測尺寸其實一樣，697=697，但整個人往下沉 46px，讀起來就是變小）。
       **原則：同一張立繪在任何場合都要算出同一個結果**（Ray 指定寫入原則）。
       代價：單人時頭頂上方會空出 (CAST_TALL−身高)×每公分像素，那是身高的誠實表現。
     ⚠ 頭頂用 standCm（站姿身高）不用 cm：cm 是縮放的分母／分子，改它連大小一起變。 */
    const headY = top + (CAST_TALL-(a.standCm||a.cm))*pxCm;
    const yTop  = headY - s*a.top;                    // 圖框上緣的螢幕 y
    const visLo = a.top;                              // 頭頂
    const visHi = Math.min(a.bot, a.top + (H-headY)/s);  // 畫面下緣對應的圖列
    /* ⚠ b（輪廓左右界）ver -325 起**沒有人用**了 —— 夾中線那道拿掉之後就沒有
       消費者。留著是因為它是唯一「量得出立繪實際佔多寬」的工具，日後要做
       任何位置自動調整都會需要它；量一次幾百微秒，不值得為省它而刪。 */
    return { ...o, s, headY, yTop, b:measureBounds(o.im, visLo, visHi) };
  });

  const m = calc();
  /* ⚠⚠ **不做「依人數縮放」**（ver -320，Ray：「同一張立繪不可有兩個大小」）。
     原本的作法是：兩人同台時每人只有半屏，輪廓超出就整體等比縮小。那會讓
     **同一張圖在不同場合有不同大小** —— 單人時大、兩人時小，換場就跳一下；
     而且縮到最後全身都出來，臉只剩幾十像素（Ray：「細節看不清」）。
     現在 pxCm 只由 CAST_SHOW 與畫面高決定，是個常數 → 同一張圖永遠同一個大小。
     ⚠ 代價是兩人的輪廓會**交疊**。Ray 定案：「多少有些交疊沒關係」。
     ⚠ 也不要改成鎖臉上的特徵（眼寬／耳寬）來解 —— 專案踩過：鎖眼寬會把
       **畫風差異放大成體型差異**（索菈娜眼睛被畫小 → 整個人放大 13%，
       實測螢幕身高比 1.249 vs 真實身高比 1.107）。見 flight/HANDOFF.md F 節。
       尺要鎖**身高**，那是角色的客觀屬性，不隨畫風跑。 */

  /* ⚠ 垂直落點：頂線是**上限**（不撞退出鈕），不是非貼不可。
     被輪廓預算縮小之後照樣把頭頂釘在頂線的話，畫面下方會空一大塊。
     所以縮小時改成**把腳落到畫面底**（那本來就是 §6.5 要的「四個人的腳
     落在同一條地平線上」）；沒縮小、腳本來就在畫面外時 shift=0，維持貼頂。 */
  /* ══⚠⚠⚠ **每個人只算自己的 shift**（ver -1881，Ray：「立繪在隨對話更迭時常常有新立繪
     擠壓到舊立繪使舊立繪大小突然變更…立繪只要上去就不要改變大小」）══
     以前是「台上所有人取最大」：新上來一張腳比較高的（近景／坐姿），**全員**就被一起
     往下推 —— 舊的那一位明明沒換圖，卻整個沉下去、下半截被裁，讀起來就是突然變小。
     改成逐人自己算：同一張立繪不論台上還有誰，都是同一個結果（§6.5 那條原則的落地）。 */
  const shiftOf = o => o.fitStage ? 0 : Math.max(0, H - (o.yTop + o.s*o.a.bot));

  for(const o of m){
    const a=o.a, el=o.el, NW=o.im.naturalWidth, NH=o.im.naturalHeight;
    const fx=a.fx;
    /* 橫向錨的是**臉的中心**（fx），不是圖框中心 —— 插畫左右留白差很多。 */
    /* ⚠ ver -316：**單人也站自己那一側**，不置中（Ray 指定「同一人物立繪需
       一直在同一側」）。置中的話同一個人會因為場上有幾個人而左右跳，
       玩家就記不住誰站哪邊了 —— 那正是固定站位要解決的事。
       單人時錨點往中間讓一點（0.38／0.62 而不是 0.26／0.74），畫面才不會太偏。 */
    /* ⚠⚠ ver -325：兩人同台的錨點由 0.26／0.74 收到 **0.34／0.66**，
       而且**不再夾中線**（Ray：「璐娜登場時兩人的立繪都太靠畫面邊緣」）。
       夾中線的作法是「輪廓不准越過中線，越了就往外推」—— 這些立繪的輪廓
       都比半個畫面寬，於是每次都推到底，兩個人各自貼著左右邊緣，臉有一半
       被 `#storyCast` 的 overflow 裁掉。
       現在只認錨點：臉一定落在 0.34W／0.66W，位置可預期。
       ⚠ 代價是兩人的輪廓會在中間交疊 —— Ray 早就定過「多少有些交疊沒關係」，
         而且交疊的是裙襬與頭髮的邊，臉各自在自己那 1/3 處，不會互相蓋住。
       ⚠ 不要再加「把輪廓拉回畫面內」那道（ver -320 踩過）：它與錨點的方向相反，
         排在後面會贏，結果是兩個人被一起推回中間疊成一團（實測重疊 197px）。 */
    /* ⚠⚠ 錨點**與飛行畫面／戰鬥教學同一組值**（0.24／0.76，見 flight/index.html
       的 `const anchor=(c.side==='L') ? 0.24 : 0.76`）。
       先前這裡是 0.38／0.62（單人）與 0.34／0.66（兩人），比飛行畫面靠中間
       0.10~0.14 個畫面寬 —— Ray 反覆回報「還是往中間放」就是這個。
       ⚠ **單人也用同一組**：站位是角色的屬性，不該因為台上有幾個人而改變。 */
    /* ⚠ `anchorX`（ver -1802，Ray：挾持雙人圖「幾乎置中」）＝這一張的錨點改在畫面寬的幾成，
       取代左右位的預設（0.24／0.76）。明寫才生效的例外，沒寫的一律照舊。 */
    const faceX = W*(a.anchorX!=null ? a.anchorX : (o.side==='R' ? 0.76 : 0.24));
    /* ══⚠⚠ **換到非預設那一側 → 水平翻轉**（ver -625，Ray：「諾薇兒跟索菈娜
       左右是對稱的，可以水平翻轉；蕾娜原則右，碰到安雅就放左，因為蕾娜整體框細，
       受左右影響小」）══
       §6.5 說「立繪朝向是畫死的」—— 所以**翻不翻是這張畫的性質**，
       寫在角色上（`ART[key].mirror`），預設不翻。判定只有這一處（鐵律 8）。
       ⚠ 翻轉之後**臉也跟著跑到鏡像的位置**：原本在圖左 `fx` 的臉，翻完落在 `1-fx`。
         不改的話翻轉會把臉整個推到框外（錨的永遠是臉，不是圖框）。
       ⚠ 只有「可以翻的人」才翻；不能翻的人（蕾娜）換邊就是換邊，
         她的框細，左右對她的影響本來就小。 */
    /* ⚠⚠ `flip` ＝**這張圖本來就畫反了**（ver -953，瑪麗亞）：不管站哪一邊都翻。
       與 `mirror`（可以翻 → 換邊才翻）是兩件事 —— 混成一個旗的話，本位在右的人
       站在右邊時就永遠翻不到。兩者相加是 XOR：可翻的人被翻到另一側時再翻回來。 */
    /* 立繪調整工作室不做「換邊就翻」（ver -1822，Ray：「不要水平翻轉」）—— 調的是這張圖本身；
       `flip`（圖本來就畫反了）照舊，那是遊戲裡永遠的樣子。 */
    const mir0 = (!!a.flip) !== !!(!studioOn && a.mirror && a.side && o.side && o.side !== a.side);
    const mir = mir0 !== !!(slot[o.side] && beatFlip.has(slot[o.side]));
    /* 翻轉不放動畫（ver -1898，Ray）：`mirrored` 與滑入共用同一條 transform 過場 —— 人已經站在台上時
       換翻轉會演成「轉身」。這一刻把過場關掉、強制排版一次再還回去。 */
    /* ⚠ ver -2131（Ray：「為什麼我只是翻轉立繪會跑出翻轉動畫？」）：翻轉時臉的錨點也換邊（fx → 1-fx），
       所以**位置**跟著變 —— 以前過場在翻轉那一行之後就還回去，下面改 left 時又演了一次「滑過去」。
       ⇒ 過場關到這一段的位置全部套完（見本函式這一輪的結尾 `snapFlip`）才還回去。 */
    let snapFlip=false;
    if(el.classList.contains('mirrored') !== mir){
      if(el.classList.contains('on')){ snapFlip=true; el.style.transition='none'; }
      el.classList.toggle('mirrored', mir);
    }
    /* 雙人立繪（`withChar`）進出場的幅度收小、改淡入淡出（ver -1710，Ray：「看起來好忙，
       圖的出入幅度太大了」）—— 位移與透明度寫在 CSS 的 `.duo`。 */
    el.classList.toggle('duo', !!(a.withChar && a.withChar.length));
    /* ⚠⚠ `fxShift` ＝**這個角色整個往左右挪一點**（ver -645）：加在角色層，
       所以他的每一張差分一起移，而 `fx` 永遠保持**實測值**（見 speakers.js）。
       ⚠ **正數往左、負數往右**（`fx` 越大＝臉在圖上越右＝圖被推得越左）。
       ⚠ 加在**鏡射之後**：這樣「往右」在翻轉與否之下都是同一個螢幕方向。
       ⚠ 它與 `fx` 是兩件事，不要合成一個數字 —— 合了就分不出「量到的」與
         「手調的」，下次重量那張圖會把手調一起洗掉。 */
    const x = o.fitStage ? 0
            : faceX - o.s*((mir ? 1-fx : fx) + (a.fxShift||0))*NW;
    el.style.width  = (o.s*NW)+'px';
    el.style.height = (o.s*NH)+'px';
    el.style.left   = x+'px';
    /* ⚠⚠ `yShift`（ver -1812，立繪調整工具）＝這一張**整個往上挪幾公分**（正＝上）。
       加在 `shift` **之後**、不參與它的計算：`shift` 會把「腳沒落到畫面底」的人往下推，
       用 `standCm` 往上調會被它推回來（蹲著／抱人的那幾張就是這樣「太低」調不上去）。 */
    el.style.top    = (o.yTop + (o.fitStage ? 0 : shiftOf(o) - (a.yShift||0)*pxCm))+'px';
    if(snapFlip){ void el.offsetWidth; el.style.transition=''; }   // 翻轉：位置一次到位，之後才恢復過場（ver -2131）
  }
  if(tuneOn) tuneRender();   // 台上換人時面板跟著換（ver -1812）
}

/* 頂線：**由退出鈕的實際位置量出來**，不寫死 —— 那顆鈕吃 safe-area，
   寫死在瀏海機上一定會撞到（作法同 flight 的 castMeasure 量 HUD）。 */
/* ⚠⚠ **相機的頂線**與**頭頂的落點**是兩件事（ver -352，與 tutorial.js 的 -350 同一個修法）：
     camTop  ＝ 算 pxCm 用的取景上緣（退出鈕的**下緣**再留 4px）—— 不動它，
               CAST_SHOW 是對著這個框調出來的，一改整個人就變大變小。
     headTop ＝ 頭頂真正擺哪，改夾退出鈕的**上緣**（Ray：「手機的對話人物太低，
               再往上一個臉的高度」）。鈕高 44px，正好是一個臉。
   ⚠ 手機上這一條特別有感：`#storyExit` 是 `top: env(safe-area-inset-top) + 10px`，
     瀏海機上鈕的下緣落在 ~101px（桌機 ~58px）—— 夾下緣等於把瀏海高度**再讓一次**。
     要閃開的是瀏海本身，鈕的上緣就是安全線。 */
/* ⚠⚠ **不要量那顆鈕的即時 rect**（ver -354（-893 前用詞））。量到的值取決於「第一次排版剛好發生在
     哪一刻」—— 鈕若正好被藏起來（`kerb-open` 期間、結算 banner 開著時）或版面還在轉場，
     `br.height` 是 0，整組取景就被那一瞬決定，而它又被快取一整場。
     實測同一段教學跑兩次，立繪高度 665 vs 732（差 10%）—— Ray 說的「忽高忽低」有一半
     是這個，不是手機的問題。
   改成**由 CSS 常數推**：`.corner-btn` 是 44px、`top:10px`，退出鈕吃 `--notch-bar-h`
     （劇情層是全螢幕，鈕相對它定位；戰鬥層的鈕在 `#top` 內、已在瀏海之下，故 notch=0）。
     這樣不管什麼時候算，結果都一樣。 */
/* 舞台幾何：**只有 config 是計算點**（鐵律 7）。這裡與 tutorial.js 都只是讀。 */
function STAGE(){ return GAME_CONFIG.castStage || { topRatio:0.56, btnTop:10, btnH:44 }; }
function notchPx(){
  const v = getComputedStyle(document.documentElement).getPropertyValue('--notch-bar-h');
  const n = parseFloat(v);
  return isFinite(n) ? n : 0;
}
function topLines(){
  const notch = notchPx();
  const G=STAGE();
  return { camTop: notch + G.btnTop + G.btnH + 4,   // 相機頂線：鈕的下緣再留 4px
           headTop: notch + G.btnTop };             // 頭頂落點：鈕的上緣（見 -352）
}

/* ══ 立繪槽 ══ */
function slotEl(side){ return $(side==='R' ? 'storyCastR' : 'storyCastL'); }
/* 立繪外框裡的圖本體（眨眼 step ③）。外框（slotEl）管位置／class／dataset；
   src／onload／naturalWidth 一律問這一支 —— 外框是 div，沒有那些屬性。 */
function slotImg(side){ const b=slotEl(side); return b ? b.querySelector('.sp-img') : null; }

/* ══ 立繪眨眼：實作在 modules/blink.js（劇情頁與戰鬥對白共用，鐵律 8）══
   這裡只回答兩件事：外框是哪一個、這一刻可不可以眨（人在台上、不在換圖中、舞台開著）。 */
function blinkLive(side){
  const box=slotEl(side), st=$('storyStage');
  return !!(box && box.classList.contains('on') && !box.classList.contains('fading') && st && st.classList.contains('on'));
}
/* 髮梢擺動（modules/sway.js）跟眨眼同一個綁定時機，一起掛在這兩支（不另開入口）。 */
/* 呼吸（modules/breath.js，分段平移）也同一個時機；順序固定：sway → breath（要讀 sway 的遮罩）→ blink。 */
function blinkBind(side){
  const box=slotEl(side), im=slotImg(side);
  sway.bind(box, im);
  breath.bind(box, im, slot[side] ? frameOf(slot[side], slotExpr[side]) : null);
  const ey=eyesAt(side);
  eyefx.bind(box, im, ey.fx);
  blink.bind(box, im, ()=>blinkLive(side), blinkModeOf(side), ey.half ? 'h' : null);
}
/* 這一側這一拍的眼睛（ver -1959）：工作室模式讀預覽值，否則讀這一拍的 `eyes`（只套在那一拍標記的人）。
   ⚠ 不讀 speakers.js —— 特效是「這一拍」的事，不是這張表情的屬性（Ray）。 */
function eyesAt(side){
  if(studioOn) return eyefx.eyesOf(studioEyes[side]);
  const id=slot[side];
  if(beatEyesWho && id===beatEyesWho) return eyefx.eyesOf(beatEyes);
  return eyefx.eyesOf(id && heldTear[id] ? 'tear' : null);
}
function eyesRefresh(){
  for(const sd of ['L','R']){ const im=slotImg(sd); if(im && im.complete && im.naturalWidth && slot[sd]) blinkBind(sd); }
}
/* 這一張的眨眼節奏：立繪工作室還沒存檔的即時值優先，其次 speakers.js 的 `blink`（沒寫＝one）。 */
function blinkModeOf(side){
  const id=slot[side]; if(!id) return 'one';
  const tk=tuneKey(id, slotExpr[side]), L=tk && tuneLive[tk.key];
  if(L && L.blink) return L.blink;
  return (frameOf(id, slotExpr[side]) || {}).blink || 'one';
}
function blinkUnbind(side){ blink.unbind(slotEl(side)); eyefx.unbind(slotEl(side)); breath.unbind(slotEl(side)); sway.unbind(slotEl(side)); }

/* ══ 站位（ver -360）══
   預設是角色的固定站位（`speakers.js` 的 `ART[].side`，§6.5：同一個人每次都站同一邊）。
   ⚠ **scene 可以覆寫**（`sides:{RENNA:'R'}`）—— 為的是「一幕裡只有兩個人、又剛好同側」
     那種場面：每換一個說話者就是一次滑出＋滑入，讀起來很忙（Ray 在帝都那一幕回報）。
   ⚠ 覆寫是**整幕**的，不是逐句 —— 逐句換邊就回到 ver -288 那個被退回的「發起位制」，
     而立繪朝向是畫死的，換邊得水平翻轉、髮旋與持物會左右顛倒。
   ⚠ 覆寫要小心與同側的人撞車：例如會客廳那一幕璐娜莉亞坐在右邊，蕾娜若也覆寫成右，
     兩人就會互相擠掉。加覆寫前先想清楚那一幕台上有誰。 */
let sideOverride = {};
function sideOf(id){
  if(sideOverride[id]) return sideOverride[id];
  const a=artOf(id); return (a && a.side) || 'L';
}

/* 讓某角色出現在他該在的位置；已在場就只更新表情。回傳他所在的 side。 */
/* 這一拍有沒有人「滑進來」（首次上場或同側換人）。給 renderLine 決定
   無台詞那一拍要多等多久 —— 見下方 `auto` 的說明。 */
let slidIn = false;
function ensureOn(id, expr){
  const sp = SPEAKERS[id]; if(!sp) return null;
  /* ⚠⚠ **沒有立繪資料的角色不准碰立繪槽**（ver -319 修）。
     「？？？」（UNKNOWN）與璐娜莉亞的 art 是 null —— 她們只用 CG／暗調 CI 登場。
     原本沒擋，`artOf` 回 null 之後 side 退回 'L'，於是她們去佔了左邊那個槽，
     把站在那裡的諾薇兒**整個清掉**（Ray 回報「讓開。」那一拍她不見了）。 */
  if(!artOf(id)) return null;
  /* ⚠ 差分自己可以指定擺哪一邊（`expr.side`，ver -1710）：雙人立繪的構圖是固定的
     （例：蕾娜＋索菈娜那張，Ray：「從左邊出」）—— 這是那一張圖的性質，不是站位覆寫。
     同一個人若正站在另一邊，先請她從那一邊下台，不然台上會有兩個她。 */
  const ex = expr && ((artOf(id)||{}).expr||{})[expr];
  /* 立繪調整工具的即時站位（ver -1892）：還沒存檔的 `side` 先蓋過去，存檔之後就是 `ex.side`／`a.side`。 */
  const tk0 = tuneOn ? tuneKey(id, expr) : null;
  const liveSide = tk0 && tuneLive[tk0.key] && tuneLive[tk0.key].side;
  const side = liveSide || (ex && typeof ex==='object' && ex.side) || sideOf(id);   // 固定站位（可由 scene 覆寫），見 sideOf
  { const other = side==='L' ? 'R' : 'L'; if(slot[other]===id){ leaveSlot(other); } }
  const el = slotEl(side), im = slotImg(side); if(!el || !im) return null;
  const src = srcFor(sp.art, expr);
  const swapping = (slot[side] && slot[side]!==id);
  /* ══⚠⚠ **取景要跟著「畫面上真的畫出來的那一張」走**（ver -647／-648，Ray：
     「娜塔莉說『安娜』的時候位置跑掉了，此時應該就是用 dead 了，但圖還是 dying」
      →「說完安娜以後她又跑了，而且用的也還是 dying」）══
     `slotExpr` 決定 `castLayout` 用哪一張的取景（`frameOf(id, slotExpr)`），
     而換圖有**兩段延遲**：① 排程（換表情 190ms／同側換人 203ms／首次 16ms）
     ② **圖自己的載入解碼**。
     · -647 只把它移到「設 `src` 的那一刻」—— 圖沒快取時 ② 還沒完成，
       畫面上仍是舊圖卻已經套上新取景，於是又跳一次（Ray 回報的第二次）。
     · 現在移到 **`onload`／`complete` 那一刻**：新的像素真的畫上去了才換取景。
     ⚠ 載不到圖時它**不會更新** —— 取景與畫面上那張（舊的）仍然一致，
       那正是我們要的失敗模式。
     ⚠ 娜塔莉 dying→dead 的 `fx` 差 0.23、`top` 差 56，跳起來是 45px，很顯眼。 */
  const setExpr = ()=>{ slotExpr[side]=expr||null; };

  if(slot[side]!==id || im.getAttribute('src')!==src){
    const apply = ()=>{
      /* ⚠⚠ **取景要跟著「畫面上真的是哪一張」走**（ver -647 修，Ray：「娜塔莉說
         『安娜』的時候位置跑掉了，此時應該就是用 dead 了，但圖還是 dying」）。
         `slotExpr` 決定 `castLayout` 用哪一張的取景（`frameOf(id, slotExpr)`），
         而換圖是**延後**的（換表情 190ms、同側換人 203ms、首次 16ms，外加 `onload`）。
         舊寫法在函式**最後**就把 `slotExpr` 設好 —— 於是那段延遲裡
         **舊圖被套上新圖的取景**：娜塔莉 dying→dead 的 `fx` 差 0.23、`top` 差 56，
         畫面上就是「圖還沒換、人先跳走」。
         正解：`slotExpr` 與 `src` **同一刻**更新，然後才 `layout()`。 */
      /* ⚠ 順手拿掉 `.fading`（ver -2273）：換表情的淡出排了 190ms，那段期間點下一句換成別人上台，
         換表情那支計時器被取消、`.fading` 就一直留著（opacity 0）—— 新上台的人整個看不見。 */
      const ready=()=>{ im.onload=null; setExpr(); layout(); el.classList.remove('fading'); el.classList.add('on'); blinkBind(side); };
      im.onload = ready;
      im.setAttribute('src', src);
      el.dataset.who = id;
      if(im.complete && im.naturalWidth) ready();
    };
    const first = !slot[side];
    if(swapping || first) slidIn = true;
    clearTimeout(slotT[side]); slotT[side]=0;   // 上一次還沒跑的換圖取消掉（不然它晚一拍把舊的那張蓋回來）
    blinkUnbind(side);   // 開始換圖：舊圖的眼睛補丁先撤（新圖畫上去那一刻再綁，見 ready／back）
    if(swapping){
      /* 同側換人：舊的先滑出，再換新的滑入（CLAUDE.md §6.5 的輪轉換卡，
         與飛行畫面同一套）。 */
      el.classList.remove('on');
      slotT[side]=setTimeout(apply, SLIDE_MS*0.45);
    }else if(first){
      el.classList.remove('on');            // 首次上場：從自己那一側滑入
      slotT[side]=setTimeout(apply, 16);
    }else{
      /* ⚠ 同一個人只換表情／換圖：走**淡入淡出**，不要滑出再滑進來
         （Ray 指定「立繪更換時要淡入淡出，不要直接切」）。
         人沒有離開舞台，滑一次會讀成「她走掉又走回來」。 */
      /* ⚠⚠ `.fading` 要等**新圖載好**才拿掉（ver -322 修）。
         舊寫法是換 src 之後**立刻**移除 —— 但載圖是非同步的，那一瞬間
         元素上還是**舊圖**，於是舊圖先淡回來、新圖才蓋上去，看起來就是
         兩張圖疊在一起（Ray：「同一角色的立繪切換淡入淡出時不可重疊」）。
         ⚠ 也要處理「新圖已在快取」的情況：那時 onload 不會再觸發，
           要靠 `complete && naturalWidth` 這條退路。 */
      el.classList.add('fading');
      slotT[side]=setTimeout(()=>{
        const back=()=>{ setExpr(); el.classList.remove('fading'); layout(); el.classList.add('on'); blinkBind(side); };
        im.onload=()=>{ im.onload=null; back(); };
        im.setAttribute('src', src);
        el.dataset.who = id;
        if(im.complete && im.naturalWidth){ im.onload=null; back(); }
      }, 190);
    }
    slot[side]=id;
  }else{
    /* 圖沒有變（同一張）→ 取景本來就一樣，立刻更新即可。 */
    setExpr();
  }
  return side;
}

/* ⚠⚠ **上場是「延後」執行的，所以撤場一定要把那個延後取消掉**（ver -433 修，
   Ray：「感覺是馬上點到路人對話立繪會卡」）。
   `ensureOn` 把真正 `classList.add('on')` 的那一步包在 `setTimeout`（首次上場 16ms、
   同側換人 203ms、換表情 190ms）與 `el.onload` 裡 —— 那兩個都**跑在 `leaveSlot`
   之後**。於是：對白最後一句剛把人放上來、玩家立刻點掉 → `clearCast()` 撤場（槽清空、
   `.on` 拿掉）→ 那個還在路上的 `apply()` 又把 `.on` 加回去。
   結果是**畫面上有人、資料上沒有人** —— 沒有人會再撤她，她就一直站在那裡。
   ⚠ `el.onload` 也要拔掉：圖還在載的話，載完那一刻同樣會補上 `.on`。 */
let slotT = { L:0, R:0 };
function leaveSlot(side){
  const el=slotEl(side); if(!el) return;
  clearTimeout(slotT[side]); slotT[side]=0;
  { const im=slotImg(side); if(im) im.onload=null; }
  blinkUnbind(side);
  el.classList.remove('on'); el.classList.remove('fading');
  slot[side]=null; slotExpr[side]=null;
  layout();                       // ⚠ 人數變了＝預算與縮限跟著變，剩下的人要重排
}

/* 明暗：說話者原色，其餘壓暗。 */
/* ══⚠⚠⚠ **轉場就清場 —— 只有這一支**（ver -1422，鐵律 8）══════════════════════
   > Ray（連報三次）：「切換場景時不要殘留立繪，要講幾次？憲法沒有嗎？
   >   每次轉場都要把前面的立繪清掉」「轉場立繪還是在，**播插圖也算轉場**」

   §6.5 早就有這條規矩，但它一直只收在**段落的收尾**（`clearCast`／`endScene`）——
   「段落中途換了個地方」那幾條路從來沒有人收。**現在「什麼算轉場」寫在呼叫端、
   「轉場要做什麼」寫在這裡**，日後多一條換景的路只要呼叫它。

   **現在有三條路算轉場**（都在 `renderLine` 裡）：
     ① `bg:`      硬指定換背景
     ② `bgBand:`  走時段候選鏈換背景（祭壇啟動、城重建都走它）
     ③ `cg:`      插圖**蓋上或收掉**（兩個方向都算）

   ⚠⚠ **不算轉場的**（刻意）：
     · `cgSoft` —— 同一張插圖的差分（ver -628）：同一個地方發生了變化，不是換地方
     · `cgBack` —— 中景層（樹靈鹿主／龍降臨）：那是**有東西出現在這一景裡**
   ⚠ **這一拍自己的立繪不受影響**：上台在 `reveal()` 裡（走黑幕時還會延後到全亮），
     跑在這之後。所以「換景＋這一句是誰講的」照樣把那個人放上來 —— 清掉的是上一景的人。
   ⚠ 要跨景留人寫 `keepCast:true` ——**明寫的例外**：漏寫的下場是「多清一次」
     （看得見、無害），不是殘留（Ray 連報三次的那一種）。 */
function cutCastForScene(line){
  if(line && line.keepCast) return;
  leaveSlot('L'); leaveSlot('R');
}
function highlight(side){
  for(const s of ['L','R']){
    const el=slotEl(s); if(!el) continue;
    el.classList.toggle('dim', slot[s] && s!==side);
    /* ⚠ **說話的人一定疊在另一個人之上**（ver -350，Ray 指定）。兩人的輪廓本來就
       允許交疊（§6.5），交疊處誰在前就成了「誰在講話」的視覺線索之一 ——
       壓在別人身後講話會讀成「她在後面自言自語」。
       ⚠ 用 inline z-index 不用 class：兩個槽是兄弟元素，DOM 序固定（L 在前 R 在後），
         光靠 class 沒辦法讓 L 蓋過 R。 */
    el.style.zIndex = (s===side) ? '2' : '1';
    /* ══ `layerBottom:true`（角色卡上，ver -1881）＝**這個人永遠在立繪層最底層**（Ray：「主角的
       背影預設在立繪層最底層」—— 鏡湖「馬上出發」之後那一拍，背影要壓在蕾娜之下）。
       他講話（空白格）也不抬上來：背影是「他走開了」，不是「他在說話」。 */
    { const fr = slot[s] && frameOf(slot[s], slotExpr[s]);
      if(fr && fr.layerBottom) el.style.zIndex = '0'; }
  }
}

/* ══ {P} 代換：**顯示的這一刻才換**（玩家中途改名，下一句就會是新名字）══ */
/* `{P}`＝名字、`{N}`＝暱稱（ver -395）。⚠ **顯示的那一刻才代換**（見 progress.js）。 */
/* ══⚠⚠ **依好感段位換一句台詞**（ver -624，Ray 的稿：「（T1）／（T2以上）」）══
   線上寫 `textByTier:{1:'…', 2:'…'}`。
   ⚠ 兩個數字是**門檻不是等於**（同 `config.inspectors.dialogues` 與
     `script/evaluation.js` 的兩層查表）：只寫 1 與 2 ＝「T1 一種說法、T2 以上另一種」，
     日後要給 T4 再加一把鑰匙，前面幾段自動沿用。
   ⚠ 看的是**這一句說話者自己的**好感段位 —— 那句話是她說的，門檻自然是她的。
     說話者沒有立繪（旁白／主角）就沒有好感可查，退回 `text`。
   ⚠⚠ 解析只有這一支（鐵律 8）：所有讀「這一句要印什麼字」的地方一律問 `lineText()`，
     不要有人直接讀 `line.text` —— 漏一處就會出現「打字打到一半換成另一句」。
   ⚠ 不要把結果寫回 `line.text`：那是資料模組上的常數，改了下次重播就跟著錯。 */
function lineText(line){
  if(!line) return '';
  const m = line.textByTier;
  if(!m) return line.text || '';
  const key = SPEAKERS[line.speaker] && SPEAKERS[line.speaker].art;
  if(!key) return line.text || '';
  const t = prog.tierOf((prog.getAffection()||{})[key] || 0);
  let picked = line.text || '';
  for(const k of Object.keys(m).map(Number).filter(n=>!isNaN(n)).sort((x,y)=>x-y)){
    if(t >= k) picked = m[k];
  }
  return picked;
}
/* ══ 台詞裡的代換（顯示的那一刻才做，§6.5.5）══
     {P} 名字／{N} 暱稱／**{D+N} ＝ 遊戲內「N 天之後」的日期**（ver -953）。
   ⚠⚠ `{D+N}` 為什麼不寫死一個日期（Stage8 的「兩個月內完成任務」）：玩家幾號走到
     那一幕是他自己決定的，寫死的話期限會與他的行程對不起來；而且日後真要用這條
     期限（過期會怎樣）時，日期只有 `clock` 一個計算點（鐵律 7）。
   ⚠ 數字寫在台詞裡（`{D+60}`）而不是另開欄位：它是**那一句話的內容**，
     不是那一拍的演出參數。 */
function subst(t){ return String(t==null?'':t)
  .split('{P}').join(prog.getPlayerName())
  .split('{N}').join(prog.getPlayerNick())
  .replace(/\{D\+(\d+)\}/g, (_,n)=>clock.dateTextIn(+n))
  /* `{VD:事件?退路天數+加幾天}`（ver -2111／-2112）＝那個事件的**日期**（progress 的 eventDate，事件第一次發生時記下的遊戲時間）＋N 天。
     沒有記錄（跳章／舊存檔）＝開局第「退路天數」天（不寫＝7，Ray：「跳章檢查時以遊戲初日後 7 天起算」）。 */
  .replace(/\{VD:([a-z_]+)(?:\?(\d+))?(?:\+(\d+))?\}/g, (_,p,fb,n)=>prog.eventDateText(p, +(n||0), fb==null?7:+fb)); }

/* ══ 打字機 ══ */
/* 打字機。⚠ 速度吃 `typeSpeed()` —— 按住下拉的加速模式要即時變快（ver -367），
   所以每一格都重新問一次，不是進來時決定好。
   ⚠ 打完要回呼 `onTyped`：自動播放靠它決定「這一句唸完了，可以走下一句」。 */
let onTyped = null, typingMs = 0;
function typeSpeed(){ return fastMode ? 4 : TYPE_MS; }
function typeOut(el, text){
  clearInterval(typing);
  const full = subst(text); let i=0;
  el.innerHTML='';
  const step=()=>{
    i++;
    el.innerHTML = decorateLine(full.slice(0,i));   // 逐字重繪：關鍵字補完最後一字才上色
    if(i>=full.length){ clearInterval(typing); typing=null; if(onTyped) onTyped(); return; }
    /* 速度變了就換一個間隔重掛（setInterval 的間隔不能中途改）。
       ⚠ 間隔記在**另一個變數**：瀏覽器的 `setInterval` 回傳的是 number，
         往上面掛屬性會直接 TypeError（實測踩到）。 */
    if(typing && typingMs!==typeSpeed()){
      clearInterval(typing); typingMs=typeSpeed(); typing=setInterval(step, typingMs);
    }
  };
  typingMs=typeSpeed(); typing=setInterval(step, typingMs);
}
/* ══⚠⚠ **停打字機**（ver -1062，Ray：「北泊雜貨店與蕾娜對話，主角的空白話框留了
   蕾娜上一句的『之後』」）══
   有台詞的那一拍不會有事（`typeOut` 一進來就 `clearInterval`），但**空框**
   （`line.blank`）與**空台詞的演出拍**只寫了 `textContent=''` —— 上一句的 interval
   還活著，下一格就把「之後。」接著打進那個本該空白的框裡。
   ⚠ 這正是 ver -430 註解裡描述過的同一個坑（那次只修了 `flushReveal` 那條路），
     所以收成**一支**（鐵律 8）：日後任何「把框清空」的路徑都叫它。
   ⚠ 不動 `onTyped`：那是自動播放用的回呼，兩條空框路徑都會自己 `scheduleAuto`。 */
function stopTyping(){ clearInterval(typing); typing=null; }
function typeFinish(el, text){
  clearInterval(typing); typing=null;
  el.innerHTML = decorateLine(subst(text));
  if(onTyped) onTyped();
}

/* ══ 演出層（ver -315）══════════════════════════════════════════════
   line 上的**演出欄位**，全部「只寫變化」：省略＝沿用上一句的狀態。

     bg:'holyseedungeonwhole'   背景（resources/background/*.webp）。bg:null 清掉
     cg:'001_nouvelle_fell'     全屏插圖（resources/illustration/*.webp）。cg:null 清掉
     cgPan:'up' / 'down'        這一句的 CG 平移（up＝由下往上、down＝由上往下）
     cgScale:1.18               插圖**直接放大**這個倍率（不做放大動畫，一上來就這麼大）；
                                要動的話配 cgPan 一起寫。與 cgZoom 互斥（那個是推近的過程）
     ci:'Lunaria_SI_Armed'      暗調 CI 插入（resources/SI/*.webp）。ci:null 收掉
     card:'1908年6月13日，聖王廳地宮G2區'   情境卡：背景上蓋半透黑＋置中文字
                                有 card 的那一句**不顯示對話框**（它不是台詞）
     bgm:'PerituneMaterial_Crisis_loop'   背景音樂（resources/audio/bgm/*.m4a）
                                bgm:null 停掉。與 bg 一樣是**持續**狀態。
     se:'se_steps'              音效；也可以給陣列做多發：
                                se:[{n:'se_weapon_reload'},{n:'se_weapon_reload',delay:500}]
     hide:'UNKNOWN'             把某個人（或陣列）請下台。⚠ portrait 一句只能指定
                                一個人，要**同時**讓另一個人退場就用這個
     dark:true                  這一句的說話者立繪壓成暗調（剪影感，還沒表明身分）
     delay:2600                 **先不出對話框**，等這麼久再打字（等平移／演出跑完）
     shake:true                 畫面抖一下（**同時震動**，ver -398）
     vibrate:true               只震動、畫面不抖（腳本上備註「震動」時用）
     bgPan:'up'|'down'          背景由下往上／由上往下平移（規則同 cgPan）
     nameInput:true             **輸入主角名與暱稱**（ver -395）。這一拍沒有台詞、
                                不出對話框 —— 它是一道閘門：填完按確定才往下走。
                                台詞裡用 `{P}`（名字）／`{N}`（暱稱）取用。
     load:'sceneId'             **標準讀取頁**：擋畫面把那個場景的素材抓完再往下演。
                                （ver -338，Ray 指定；插在哪由腳本決定）
                                ⚠ 這一行沒有台詞也沒有演出，它就是一道閘門。
     fx:'gunfire'               在 CG 上灑一串槍擊命中點

   ⚠ 這些是**演出**不是狀態機：`shake`／`fx`／`se` 是一次性的（每次演到就放），
     `bg`／`cg`／`ci` 是持續的（沿用到下一次改變）。混在一起寫會很難讀，
     所以分成 applyPersist 與 fireOneShot 兩支。 */
const BG_DIR='resources/background/', CG_DIR='resources/illustration/', SI_DIR='resources/si/';   // ver -1816：-1554 全面小寫化時漏改（Mac 不分大小寫、上線 404）
/* 背景的區域資料夾（自動產生，見 tools/bg_index.py 與 imgSrc 的說明）。 */
/* ══ BGM 表 ══
   ⚠ **逐支列出實際檔名**（不能拼副檔名）：這個資料夾裡 mp3 與 m4a 都有，
     拼出來的路徑會靜默 404（audio.js 載不到只 resolve(null)，不報錯）。
   鍵 ＝ 檔名去副檔名、**轉小寫**（查表也轉小寫，所以腳本裡大小寫寫錯照樣找得到）。
   ⚠ 這份清單由 `tools/script_lint.py` 對照 resources/audio/bgm/ 檢查；
     加了新檔案而忘了加進來，lint 會報「表裡沒有」。 */
const BGM_FILES=[
  'bgm_lunaria.m4a?v=8a61fc07', 'peritunematerial_crisis_loop.m4a?v=c8dffe27', 'bgm_capital_day.m4a',
  'bgm_battle.m4a', 'bgm_boss.m4a', 'bgm_flight.m4a', 'bgm_mainmenu.m4a',
  'bgm_missionfailed.m4a', 'bgm_result.m4a',
  /* 北方泊地那一段（ver -614；-615 Ray 補上 m4a 版）。
     ⚠ 一律用 m4a（§6.6 的規約）：ogg 在 Safari 17 以前整個不支援，
       手機上會變成「那一段沒有音樂」。 */
  'peritunematerial_suspense6_loop.m4a', 'peritune_crimson_moon_loop.m4a',
  'peritunematerial_entangle.m4a',   // 北方泊地那一夜（ver -656，Ray 指定；Credit 已加）
  /* 湖上甲板那一段（ver -744，Ray 的 stage5 稿；Credit 已加）。
     Whirlwind（-747）：索菈娜插畫登場那一拍就起，戰鬥卡同一首＝開打不換曲。 */
  'peritune_misty_hollow_loop.m4a', 'peritune_whistling_winds_loop.m4a',
  'peritune_whirlwind.m4a',
  'peritune_harbor_morning_loop.m4a',   // ver -753：stage5 起的北泊（rebuild.bgm；Credit 已加）
  'bgm_warhorn.m4a',   // ver -772：夏爾村魔獸來襲（警鐘後緊接，loop）
  'peritune_frosylva.m4a',   // ver -876：木雅克神殿（Ray 指定；Credit 已加）
  'peritunematerial_lost_place4_loop.m4a',   // ver -877：鹿主異化～戰鬥（Ray 指定；Credit 已加）
  /* ══⚠⚠ 四座城的曲子（ver -1294）══ 音檔、`fileGain`、Credit 早就到齊了，
     漏的一直是**這張表** —— 於是 `bgmSrc()` 回 null，進城只印一行
     「沒有這首 BGM」然後**延用進城前那一首**（不報錯、不靜音，所以很難發現）。
     ⚠⚠ 成因是鐵律 7：「有哪些 BGM」存在**兩個地方** —— `config.js` 的
       `ASSETS.bgm_*`（預載用）與這裡（播放用）。交件時只補了 config 那一半。
       **日後加曲子兩邊都要補**，或把這兩張表收斂成一份。 */
  'peritune_moonlit_dancer_loop.m4a',   // ver -1294：聖索菲亞城（config 的 bgm_moonlit）
  'peritune_black_crystal_loop.m4a',   // ver -1294：伊甸古墓（bgm_blackcrystal）
  'peritunematerial_taishoroman_theme2_loop.m4a',   // ver -1294：拉芬斯達爾城（bgm_taisho2）
  'peritune_portside_cafe_loop.m4a',   // ver -1294：東方泊地（bgm_portside）
  'peritunematerial_bustling_village.m4a',   // ver -2298：孤舟島（bgm_bustling）
  'peritunematerial_prairie4_loop.m4a',   // ver -1408：平原古道（bgm_prairie）
  'peritunematerial_gothic_dark_loop.m4a',   // ver -1421：追擊戰的**主體檔**（-1350 一直只有 7.8 秒的 intro）
  'peritunematerial_prairie5_loop.m4a',   // ver -1508：尼莫戰（bgm_nemo）
  /* ══⚠⚠⚠ 東方泊地那一夜的兩首（ver -1520，Ray 交件）══
     ⚠⚠ **這兩支在這台 Windows 上還沒有** —— Ray：「先寫，切回 mac 後就可以接上」。
       在那之前 `bgmSrc` 照樣回得出路徑、`playBgm` 抓不到就靜靜不出聲（不報錯）。
     ⚠⚠⚠ **Mac 上跑 `tools/script_lint.py` 會逐項對照資料夾** ——
       名字拼錯就報「BGM_FILES 表指到不存在的檔案」，照那一行改檔名。 */
  'peritune_glass_cradle_loop.m4a',   // ver -1520：安雅與米夏（bgm_glasscradle）
  'peritune_echoed_art.m4a',          // ver -1520：守夜（bgm_echoedart）
  /* ver -1564：雪都圖書館「索拉娜小姐！」那一拍起（bgm_hesitation）；
     **任務失敗也換成這一首**（`ASSETS.bgm_lose`，Ray 指定）。 */
  'peritunematerial_hesitation_loop.m4a',
  /* 帝都第一夜的夢（ver -1888，Ray 指定；Credit 已加）。⚠ config 的 `ASSETS.bgm_*` 也補了（兩張表，見上）。 */
  'peritune_deep_frost_calling.m4a', 'peritunematerial_retroroman_battle.m4a',
  'peritunematerial_retroroman_battle2.m4a',
  'peritune_nocturnal_bloom_loop.m4a',   // ver -2126：Stage 18 帝都旅店（Ray 交件；檔名改全小寫）   // ver -2119：碼頭戰・愛里歐（Ray 交 mp3 → m4a 128k，原檔進 bgm/_raw/）
  'peritunematerial_world_op2.m4a',   // 賽西莉的專用曲（夢境戰後、鏡湖她出場前一拍）
];
/* 別名：腳本裡慣用的短名 → 實際檔名（去副檔名）。加新別名只動這裡。 */
const BGM_ALIAS={ crisis:'peritunematerial_crisis_loop', lunaria:'bgm_lunaria',
                  mainmenu:'bgm_mainmenu', battle:'bgm_battle', boss:'bgm_boss',
                  result:'bgm_result',
                  /* ver -1564：任務失敗由 `bgm_missionfailed` 改成 Hesitation（Ray 指定）。 */
                  failed:'peritunematerial_hesitation_loop', flight:'bgm_flight',
                  capital:'bgm_capital_day',
                  suspense:'peritunematerial_suspense6_loop',   // ver -614
                  crimson:'peritune_crimson_moon_loop',
                  entangle:'peritunematerial_entangle',   // ver -656
                  misty:'peritune_misty_hollow_loop',       // ver -744：湖上甲板
                  deepfrost:'peritune_deep_frost_calling', retroroman:'peritunematerial_retroroman_battle', retroroman2:'peritunematerial_retroroman_battle2', nocturnal:'peritune_nocturnal_bloom_loop',   // ver -1888
                  cecilie:'peritunematerial_world_op2',   // ver -1888：賽西莉的專用曲（World OP2）
                  whistling:'peritune_whistling_winds_loop',   // ver -744；-752 起＝森住民戰後（bgmAfter）
                  whirlwind:'peritune_whirlwind',   // ver -747：索菈娜插畫登場～森住民戰
                  harbor:'peritune_harbor_morning_loop',   // ver -753：stage5 起的北泊
                  warhorn:'bgm_warhorn',   // ver -772：夏爾村魔獸來襲
                  frosylva:'peritune_frosylva',   // ver -876：木雅克神殿
                  lostplace:'peritunematerial_lost_place4_loop',   // ver -877：鹿主異化
                  moonlit:'peritune_moonlit_dancer_loop',   // ver -1294：聖索菲亞城
                  blackcrystal:'peritune_black_crystal_loop',   // ver -1294：伊甸古墓
                  taisho2:'peritunematerial_taishoroman_theme2_loop',   // ver -1294：拉芬斯達爾城
                  hesitation:'peritunematerial_hesitation_loop',   // ver -1564：雪都圖書館之後～隔天
                  portside:'peritune_portside_cafe_loop',   // ver -1294：東方泊地
                  bustling:'peritunematerial_bustling_village',   // ver -2298：孤舟島
                  /* ⚠ 這兩個短名與檔名對不起來（`glasscradle` vs
                     `peritune_glass_cradle_loop`）—— 那正是 `BGM_ALIAS` 留著的用途
                     （見下面 -1398 那一段）。`ASSETS.bgm_*` 的退路也接得住它們，
                     但 **`tools/script_lint.py` 只認這張表與 `BGM_FILES`** ——
                     不寫在這裡，腳本上的 `bgm:'glasscradle'` 會被 lint 判成
                     「沒有這首 BGM」（ver -1520）。 */
                  glasscradle:'peritune_glass_cradle_loop',   // ver -1520：安雅與米夏
                  echoedart:'peritune_echoed_art' };          // ver -1520：守夜
const BGM_SRC=(()=>{ const m={};
  for(const f of BGM_FILES) m[f.replace(/\.[^.]+$/,'').toLowerCase()]='resources/audio/bgm/'+f;
  return m; })();
/* ══⚠⚠⚠ **短名查不到就回頭問 `ASSETS.bgm_<短名>`**（ver -1398）══
   `BGM_ALIAS` 是**手維護的第二張表**，而「這首曲子存在」的真相在 `ASSETS` ——
   兩張表必然走鐘，而且**漏掉一列是靜靜壞掉的**：`bgmSrc` 回 null 只印一行 console，
   畫面上什麼事都沒有，曲子就是不響。
   ⚠⚠ **實測代價：貝利薩爾古城從 ver -1350 交件以來一首都沒播過** ——
     `TOWNS.belisar.bgm='numina'`，而 `numina` 沒有進 `BGM_ALIAS`
     （`gothic`／`irregular` 也沒有）。一次測試就印了 156 行「沒有這首 BGM：numina」。
   ⇒ 這一行把**預設的那一側翻成安全的**（鐵律 13）：以後在 `ASSETS` 加一首
     `bgm_xxx`，短名 `xxx` 自動就能用，不必記得回來補 `BGM_ALIAS`。
   ⚠ `BGM_ALIAS` 留著：它處理的是**短名與檔名對不起來**的那幾首
     （`suspense`→`…Suspense6…`、`battle`→`bgm_battle`），那不是這一條取代得了的。 */
/* ⚠⚠⚠ **`export`（ver -1565）：這是「BGM 名字 → 檔案」的唯一真相**（鐵律 7）——
   它同時吃三種寫法：檔名（`BGM_SRC`）、短別名（`BGM_ALIAS`，腳本慣用的
   `warhorn`／`crisis`／`nemo`…）、以及 `ASSETS` 的 `bgm_<名字>`。
   `main.js` 那邊的**戰鬥卡** `bgm:` 以前是直接 `asset(k)` ⇒ **短別名一律查不到**
   （`asset('nemo')` 是空字串），那一場就是無聲的 —— 而且不會有任何錯誤訊息。
   ⇒ 兩邊改成問同一支。 */
export function bgmSrc(n){ const k=String(n||'').toLowerCase();
  if(BGM_SRC[k]) return BGM_SRC[k];
  if(BGM_ALIAS[k] && BGM_SRC[BGM_ALIAS[k]]) return BGM_SRC[BGM_ALIAS[k]];
  try{ const a=asset('bgm_'+k); if(a) return a; }catch(_){}
  /* ⚠⚠ **也吃「直接寫 `ASSETS` 的鍵」**（ver -1565）：戰鬥卡上兩種寫法都有
     （`bgm:'nemo'` 短別名／`bgm:'bgm_gothic'` 資產鍵）—— 少了這一行，
     後者會查不到，而那是**靜靜壞掉**：曲子不響，畫面上什麼都沒有。
     ⚠ 排最後：短別名優先，不然 `bgm_*` 這種鍵會搶在別名前面。 */
  try{ const a2=asset(k); if(a2) return a2; }catch(_){}
  return null; }
/* 離開劇情要**回到主畫面的曲子**（Ray 指定）。⚠ 走 config 的鍵不要寫死路徑：
   主選單換曲時只改 config，這裡自動跟著。音量也用 config 那一份。 */
const HOME_BGM='resources/audio/bgm/bgm_mainmenu.m4a';   // ⚠ 音量問 fileGain(HOME_BGM)，不要在這裡記第二份（ver -441）
let stageBg=null, stageCg=null, stageCi=null, stageBgm=null;   // 目前的持續狀態
let stageCgBack=null;   // 中景層（ver -870）：立繪之下的去背圖（樹靈鹿主）

function setImg(el, src){
  if(!el) return;
  if(el.dataset && el.dataset.anim) delete el.dataset.anim;   // 換成靜態圖／收掉：動畫的標記跟著拿掉（ver -3135）
  if(src){ if(el.getAttribute('src')!==src) el.src=src; el.classList.add('on'); }
  else   { el.classList.remove('on'); }
}
/* ══ 會動的不放底圖（ver -3135，Ray：「寧願黑背也不要底圖」「所有會動的都不放底圖」「藏你媽底圖 我叫你不要放」）══
   有動畫的插圖／背景：元素**不設 src**（不載、不解碼、不畫靜態圖），只掛 `.on` 與 `data-anim`（＝這一格是誰），
   影片第一格畫上去之前就是黑的。誰要問「這一格現在是哪一張」一律問 shownName，不要直接讀 src（鐵律 7）。 */
function setAnimImg(el, name){
  if(!el) return;
  if(el.getAttribute('src')) el.removeAttribute('src');
  el.dataset.anim=name; el.classList.add('on');
}
/* 直接寫 src 的地方一律走這一支：換成靜態圖的那一刻，動畫標記一定要跟著拿掉 ——
   不拿的話 shownName 還回動畫的名字，背景影片會疊在新的靜態圖上繼續播（ver -3138 修 -3135 的漏洞）。 */
function putSrc(el, src){ if(el.dataset && el.dataset.anim) delete el.dataset.anim; el.setAttribute('src', src); }
export function shownName(el){ return el ? ((el.dataset && el.dataset.anim) || el.getAttribute('src') || '') : ''; }

/* ══ 時段差分的候選鏈（ver -427，鐵律 7／8 的單一真相）══════════════════════
   ⚠⚠ 這條規矩本來只長在 `modules/town.js` 的 `bgFor` 裡（背景用）；Ray ver -427
     把**插圖**也拆成時段差分（`005_Kerberos_day` / `_dusk`），所以規矩要抽出來 ——
     兩邊各寫一份的話一定會走鐘（其中一份漏了大小寫變體、或漏了 `.png` 那一級）。
     town 的 `bgFor` 現在讀這一支，插圖那一支也讀這一支。
   順序：`<base>_<時段>` → 大小寫變體 → `_Day`（＋變體）→ 無時段；
   每個名字再試 `.webp` → `.png`。
   ⚠ 為什麼要大小寫變體：`clock.band()` 出的是 `Dawn/Day/Dusk/night/midnight`
     （大小寫是 Ray 定的），但交件的檔名兩種都出現過。**macOS 不分大小寫，靜態空間分**
     —— 本機測不出來，上線才 404。
   ⚠ 為什麼要兩種副檔名：規約是 WebP（§5），但交件常常先是 PNG。
   ⚠ `noTime` ＝這張圖沒有時段差分（室內背景），只試原名。 */
/* ⚠⚠⚠ **`.jpeg`／`.jpg` 排在最後是保險**（ver -910，Ray 直接丟 jpeg 進 background/、
   同時把對應的 webp 刪掉 —— 那六格當場變成**空背景**，而且畫面上沒有任何錯誤訊息）。
   規約仍然是 WebP（§5），交件照樣要轉；但**候選鏈不該讓「還沒轉檔」＝「沒有背景」**
   —— 那正是 `.png` 當初被加進來的同一個理由（「交件常常先是 PNG」）。
   ⚠ 排最後：常見的 `.webp` 一次就中，只有真的沒有 webp 的那一格才多吃兩個 404，
     而且 `bgResolved` 記得贏家，同一格同一時段只試一輪。 */
const BAND_EXT = ['.webp', '.png', '.jpeg', '.jpg'];
function altCase(name){
  const i=name.lastIndexOf('_'); if(i<0) return null;
  const head=name.slice(0,i+1), tail=name.slice(i+1);
  if(!tail) return null;
  const alt = (tail[0]===tail[0].toUpperCase())
    ? tail[0].toLowerCase()+tail.slice(1) : tail[0].toUpperCase()+tail.slice(1);
  return alt===tail ? null : head+alt;
}
/* ══⚠⚠ 退路要沿著**明暗軸**走，暗的時段不准退回白天（ver -576）══════════════
   Ray：「攝政王廣場的夜間差分不正確」。成因：舊版的退路一律是
   `這個時段 → _Day → 原名`，而 `Capital_Square` 只有 Day／Dusk／midnight
   （**沒有 night**）—— 於是晚上 8 點到 12 點站在廣場看到的是大白天。
   ⚠ 同一個洞不只那一個地點：旅店與餐酒館沒有 midnight、雜貨舖與武器店只有
     day/dusk。改在這一支，全部一起好（鐵律 8）—— 不要在城鎮那邊為某個地點寫特例。
   ⚠ 這是**退路**不是替代品：該有的差分還是要交（退到 midnight 的夜晚廣場只是
     「不會錯得離譜」，不是「對」）。 */
/* ⚠⚠ **時段差分是四張：Dawn / Day / Dusk / night**（ver -734，Ray 最終定案）——
   一度改成「清晨與黃昏共用一張 `_DD`」，**已推翻**：Gemini 從 GPT 的原圖衍生差分
   又快又好，所以四時全生、清晨與黃昏分開，不必為了省一張圖去畫一個
   「沒有太陽、也不能太暗」的折衷版。
   ⚠ `DD` 留在鏈上最低優先，只為了 `resources/enemy/` 那幾張本來就叫 `_DD` 的戰鬥背景。
   ⚠ 退路仍沿著明暗軸走，暗的時段不准退回白天（ver -576 的教訓）。 */
const BAND_FALL = {
  Dawn:     ['Dawn','Day','Dusk','DD'],
  Day:      ['Day','Dawn','Dusk','DD'],
  Dusk:     ['Dusk','DD','Day','night'],
  night:    ['night','midnight','Dusk','DD'],
  midnight: ['midnight','night','Dusk','DD'],
};
export function bandNames(base, noTime){
  /* ══⚠⚠⚠ **大小寫變體要與本尊「貼在一起」，不是排在四個副檔名之後**（ver -1293）══
     `clock.band()` 出的是大寫（`Dawn/Day/Dusk/night/midnight`），而**新交件全是小寫**
     （實測全專案 198 張小寫 vs 161 張大寫 —— 帝都／夏爾／北方泊地／森林是大寫，
     貝利薩爾／山谷／東泊／拉芬／遺蹟／古墓／幽墓是小寫）。兩邊都有，所以不能靠
     「翻一下順序」解決。
     ⚠⚠ 舊的排法是 `for 名字 { for 副檔名 }` ⇒ 小寫那一張排在
       `_Dawn.webp/.png/.jpeg/.jpg` **四個 404 之後**才試得到（實測第 5 次才中）。
       macOS 不分大小寫所以本機測不出來，**靜態空間分** —— 那四個 404 是真的。
     ⚠ 改成**逐時段一組**（`groups`），組內先把兩種大小寫的同一個副檔名試完
       再換下一個副檔名 ⇒ 小寫那一張變成**第 2 次**就中。
     ⚠⚠ **不可以改成「所有名字的 .webp 先試完再試 .png」** —— 那會讓
       「退路時段的 webp」贏過「正確時段的 png」，暗的時段會退回白天
       （§6.5.4 的 ver -576 那條）。`.png`／`.jpeg` 是「還沒轉檔」的備援，
       **正確的時段永遠優先於正確的格式**。 */
  /* ⚠⚠ 大小寫變體**只套在帶時段尾綴的名字上**（`band:true`）。`altCase` 取的是
     「最後一個底線段」—— 對**沒有尾綴**的基底名（`East_Firearm`、`Capital_Square`）
     它會去改**名字本身**（→`East_firearm`），那不是時段變體，是把檔名寫錯。
     無害（排在真檔之後，永遠試不到）但語意是錯的，而且真檔缺席時會多一個
     看不懂的 404。 */
  /* ══⚠⚠⚠ **ver -1554：全庫檔名已改成小寫**（Ray：「把檔案全改成小寫吧」）══
     所以時段尾綴**一律先試小寫**（`clock.band()` 出的是 `Dawn/Day/Dusk/night/midnight`，
     大寫那一版現在一張都不存在）。
     ⚠ `altCase` 那條**留著不刪**：它是「美術交件大小寫不一致」的**保險絲**，
       而那正是這一輪的起因。留著的代價只有「真檔缺席時多一個 404」。 */
  const groups=[];
  const pushG=(n, band)=>{
    if(!n) return;
    const a = band ? altCase(n) : null;
    groups.push(a && a!==n ? [n,a] : [n]);
  };
  if(noTime) pushG(base, false);
  else{
    const cur=clock.band();
    for(const b of (BAND_FALL[cur] || [cur,'Day'])) pushG(base+'_'+b.toLowerCase(), true);
    pushG(base, false);
  }
  const out=[], seen=new Set();
  for(const g of groups) for(const e of BAND_EXT) for(const n of g){
    const f=n+e; if(!seen.has(f)){ seen.add(f); out.push(f); }
  }
  return out;
}
/* 背景／插圖的來源路徑。⚠ **插圖也可以當背景用**（ver -325，Ray：「『對不起，
   我已經…』的背景是插圖002」）—— 判斷靠命名慣例：插圖一律 `NNN_` 開頭
   （001_Nouvelle_Fell…），背景是名字（HolyseeDungeonWhole…）。
   這樣腳本裡照樣只寫一個名字，不必再記它放在哪個資料夾。 */
/* ⚠ `name` 可以自己帶副檔名（`Capital_Downtown_Day.png`）—— 城鎮的背景載入器
   （modules/town.js 的 `bgFor`）會逐個試 `.webp` / `.png`，試到哪一個就把**那一個**
   傳進來。沒帶就照預設補 `.webp`（§5 的規約：新圖一律轉 WebP）。 */
/* ══⚠⚠ **背景／插圖的 URL 只有這一支在組**（ver -905，鐵律 7）══
   -904 之前有**兩份**：這一支（顯示用）與 `modules/town.js` 的
   `img.src='resources/background/'+name`（探測用）。兩份組出來的字串一樣，
   所以一直沒出事 —— 但要加 `?v=` 的那一刻就露餡了：只改一邊，探測抓到帶版本的新圖、
   顯示卻抓沒版本的舊快取（或反過來），而且**看起來只是「圖沒換」**。
   現在 town 改叫 `bgUrl()`（就是這一支），版本尾巴自然兩邊一致。 */
/* ══⚠⚠ **背景依區域分資料夾**（ver -1376，Ray：「把背景按區域整理成資料夾」）══
   資料上寫的 `bg` 是**基底名**（`bg:'capital_square'`），裡面沒有資料夾資訊 ——
   由 `script/bg_index.js` 的 `bgFolder()` 補上那一段。
   ⚠⚠⚠ 那張表是 `tools/bg_index.py` **掃出來的**（事實），不是靠前綴推的（規則）：
     前綴怪的那十幾張（`Captal_Guild_*` 打錯字的帝都、`LunariaOffice`、`_canyon_map`…）
     不必寫特例，而且**日後新檔前綴打錯也不會變成靜靜的空背景**
     —— 那正是 §6.5.4 的 ver -910 一次踩到六格的失敗模式（畫面上沒有錯誤訊息）。
   ⚠⚠⚠ **查不到一律回空字串＝根目錄**（＝搬檔之前的現況）：美術把新檔丟進根目錄
     照樣跑得動，忘了重跑工具的下場是「照舊」不是「壞掉」（鐵律 13：安全的那一側是預設）。
   ⚠ 插圖（`CG_DIR`，`^\d{3}_`）**不分資料夾** —— 它們沒有區域可分。 */
function imgSrc(name){
  const cg = /^\d{3}_/.test(name);
  const dir = cg ? CG_DIR : BG_DIR + bgFolder(name);
  const file = name + (/\.(webp|png|jpe?g)$/i.test(name) ? '' : '.webp');
  return dir + file + assetVer(file);
}
/* 給 `modules/town.js` 的背景探測用（同一支，見上）。 */
export function bgUrl(name){ return imgSrc(name); }
/* 換圖：淡出 → 換 → 淡入。FADE_MS 與 style.css 的 transition 同值。
   ⚠⚠ `.fading` 要等**新圖載好**才拿掉（同 ver -322 立繪那個坑）：移除 class 的
     那一瞬間元素上還是舊圖，於是**舊圖先淡回來、新圖才蓋上去**＝兩張疊在一起。
   ⚠ 場上還沒有圖時直接上（不淡入淡出）—— 否則開場會先黑一段莫名的空白。 */
const FADE_MS = 220;
/* 這個 `<img>` 真的把圖畫上去了嗎 —— 沒載完就等 `onload`（載不到也要放行，
   不能讓等它的人卡住）。⚠ 只有一支（鐵律 8）：凡是「等新圖上去了再做事」都叫它。 */
/* 這一張背景會動嗎（有影片）——會動就不放底圖（ver -3135）。名字可以是基底名、檔名或網址。 */
export function bgVideoOf(name){ return name ? (BG_ANIM[bgStemOf(name)] || null) : null; }
/* ══ 這一張背景會不會動（11-28，Ray：「背景的舊圖還是沒拿掉 導致每次讀背景天空都會跳一下」）══
   會動＝**有影片或有程式層**（雲／水／煙…）。-3135 只看影片 ⇒ 守城戰、北方泊地那一套「靜態地面＋程式天空」被當成靜態背景，
   `#storyBg` 先貼上畫著舊天空的原圖、程式層第一格才蓋上去 ⇒ 天空跳一下。
   ⚠ 誰要決定「貼不貼靜態圖」一律問這一支（城鎮、劇情、戰鬥上半，鐵律 8）；程式層要的地面圖由播放器自己載進記憶體當素材，不上畫面。 */
export function bgMoves(name){ if(!name) return false; const st=bgStemOf(name); return !!(BG_ANIM[st] || bgFxOf(st, prog.hasFlag)); }
/* 換成會動的背景：不設 src，掛 data-anim（見 setAnimImg）；done＝影片第一格畫上去（最多等 1.5 秒）。 */
function swapAnimBg(el, name, done){
  const fin=()=>{ if(done) done(); };
  if(el.classList.contains('on') && shownName(el)===name){ fin(); return; }
  const put=()=>{ el.classList.remove('fading'); setAnimImg(el, name); syncBgAnim();
    const t0=performance.now(); (function wait(){ if((bgAnimOn && bgAnimOn.img===el && bgAnimOn.shown) || performance.now()-t0>1500) fin(); else setTimeout(wait, 40); })(); };
  if(!el.classList.contains('on') || veilOn()){ put(); return; }
  el.classList.add('fading'); setTimeout(put, FADE_MS);
}
/* 背景的唯一換法（ver -3135）：會動的走 swapAnimBg，其餘照舊 swapImg。 */
function swapBg(el, name, done, opts){ if(name && bgMoves(name)) swapAnimBg(el, name, done); else swapImg(el, name ? imgSrc(name) : '', done, opts); }
function whenPainted(el, fn){
  if(!el || !el.getAttribute('src')){ fn && fn(); return; }
  if(el.complete && el.naturalWidth){ fn && fn(); return; }
  el.onload =()=>{ el.onload=null; el.onerror=null; fn && fn(); };
  el.onerror=()=>{ el.onload=null; el.onerror=null; fn && fn(); };
}
/* `done`＝**新圖真的在畫面上了**（ver -442）。城鎮的切景要靠它才知道什麼時候
   可以把黑幕掀開 —— 見 modules/town.js 的 `reveal`。 */
function swapImg(el, src, done, opts){
  const fin=()=>{ if(done) done(); };
  if(!el){ fin(); return; }
  const on  = el.classList.contains('on');
  const cur = on ? el.getAttribute('src') : null;
  if(cur===src){ fin(); return; }
  /* ⚠⚠ **「從無到有」也要淡入**（ver -879，Ray：「鹿主登場用淡入」）——
     只在呼叫端明講 `fadeInFirst` 時才走這一條。下面那條「場上還沒有圖就直接上」
     是給**背景／插圖**用的（開場直接上，不然會先黑一段空白）；
     而中景層的第一張是「**牠出現了**」，直接跳出來讀起來是貼上去的。
     作法：先掛 `.on.fading`（opacity 0）→ 等圖真的畫上去 → 拿掉 `.fading` 淡進來。 */
  if(!on && src && opts && (opts.fadeInFirst || opts.inMs)){   // inMs：場上原本沒有背景也一樣慢慢淡進來（ver -1917）
    el.classList.add('fading');
    const up=()=>{ el.onload=null;
      if(opts.inMs){ el.style.transitionDuration=opts.inMs+'ms'; setTimeout(()=>{ el.style.transitionDuration=''; }, opts.inMs+60); }
      requestAnimationFrame(()=>requestAnimationFrame(()=>{ el.classList.remove('fading'); fin(); })); };
    el.onload=up;
    putSrc(el, src);
    el.classList.add('on');
    if(el.complete && el.naturalWidth) up();
    return;
  }
  /* ⚠⚠ **黑幕蓋著就直接換，不要再淡一次**（ver -442，Ray：「城鎮場景切換都會
     多閃一下原場景」）。那一片黑本身就是這一次的轉場，在它底下淡出淡入
     沒有人看得到，卻要多花 `FADE_MS`：於是「換好了」比實際晚 220ms 才成立 ——
     黑幕先掀開，畫面上還是**上一個地點**，一下子才換成新的 ＝ 那一下閃。
     ⚠ 場上還沒有圖時本來就直接上（否則開場會先黑一段空白），兩種情形同一條路。 */
  if(!on || veilOn()){ setImg(el, src); whenPainted(el, fin); return; }
  el.classList.add('fading');
  setTimeout(()=>{
    if(!src){ el.classList.remove('on','fading'); if(el.dataset.anim) delete el.dataset.anim; fin(); return; }
    const back=()=>{ el.onload=null;
      /* `opts.inMs`＝淡回來那一段要多久（ver -1917，插圖當背景用，Ray：「saintassault 淡入太快」）。 */
      if(opts && opts.inMs){ el.style.transitionDuration=opts.inMs+'ms'; setTimeout(()=>{ el.style.transitionDuration=''; }, opts.inMs+60); }
      el.classList.remove('fading'); el.classList.add('on'); fin(); };
    el.onload=back;
    putSrc(el, src);
    if(el.complete && el.naturalWidth) back();
  }, FADE_MS);
}
/* object-fit:cover 之下，把「圖上的一點」換算成「框上的百分比」。
   ⚠ cover 會把圖等比放大到蓋滿框，再從中央裁掉多出來的那一邊 ——
     所以圖上的 0.09 不等於框上的 0.09，直接拿來當 transform-origin 會偏。 */
/* ══⚠⚠ **放射狀模糊的疊影：唯一那支收尾**（ver -1562）══
   它蓋在插圖上，留著就是一層半透明殘影黏在畫面上 —— 所以**只有這一支**在收，
   而且每一條會讓它過期的路都要叫它（換插圖／收插圖／換場／離場／清舞台殘留）。
   ⚠ 同 §6.5.4 那張檢查表的第一句：「換畫面時誰收它？」——
     答不出來的層就不要上線。 */
let cgRushTimer=0;
function killCgRush(){
  clearTimeout(cgRushTimer); cgRushTimer=0;
  const b=document.getElementById('storyCgRush'); if(b) b.remove();
}
/* ══⚠⚠⚠ **「這一句是不是主角在說話」只有這一支在答**（ver -1564，Ray：
     「主角的台詞如果是 `……` 或者是其他無文字的符號，對話框一樣要換藍色」）══
   藍框（`.self`）本來只認 `blank:true` —— 但主角**也會說「……」「！！」**那種
   只有符號的台詞（`{ speaker:'PLAYER', text:'……' }`），那幾拍的框是別人的顏色，
   讀起來就不是他在講話。
   ⚠⚠ 判準是**有沒有字**不是「是不是主角」：他日後真的講出一句有內容的話時，
     那一句該走一般的框（有台詞就照常演）。所以這裡看的是
     「除掉標點與空白之後還剩不剩東西」。
   ⚠ 涵蓋的符號要連**全形**一起（`…‥・—－～！？、。「」`）—— 稿上寫的是中文標點，
     只濾 ASCII 等於沒濾。
   ⚠ 對話**回顧**（`sceneLog` 的 `me`）問的是同一支：那是同一個問題，
     不要在兩邊各判一次（鐵律 7）。 */
const WORDLESS = /^[\s.,!?'"~\-–—…‥・。、，．！？：；「」『』（）()《》〈〉〜～ー－]*$/;
function isSelfLine(line){
  if(!line || line.speaker!=='PLAYER') return false;
  if(line.blank) return true;
  const s = lineText(line);
  return s!=null && WORDLESS.test(String(s));
}
/* ══ 畫面上那一張的原始尺寸／等它真的畫上去（11-28，Ray：「動畫的平移全都不見了 放回去」）══
   -3135 起會動的插圖／背景**不設 src** ⇒ `naturalWidth` 永遠 0、`load` 永遠不來 —— 平移、推近、放射模糊三種都在等那個 load，
   於是一次都沒起跑。改問這兩支（鐵律 8）：靜態圖照舊看 naturalWidth／load；會動的看那一層的影片（或程式層地面）的尺寸，
   等它**第一格真的畫上去**（on.shown）才起跑 —— 平移套在元素上，畫布每格照抄 transform／object-position，動的就是影片本身。 */
function animLayerOf(el){ return (cgAnimOn && cgAnimOn.img===el) ? cgAnimOn : (bgAnimOn && bgAnimOn.img===el) ? bgAnimOn : null; }
function natSize(el){
  if(!el) return null;
  if(el.naturalWidth) return { w:el.naturalWidth, h:el.naturalHeight };
  const on=animLayerOf(el), v=on && on.v, b=on && on.base;
  if(v && v.videoWidth) return { w:v.videoWidth, h:v.videoHeight };
  if(b && b.naturalWidth) return { w:b.naturalWidth, h:b.naturalHeight };
  return null;
}
function whenShown(el, fn){
  if(!el) return;
  if(el.getAttribute('src')){ if(el.complete && el.naturalWidth) fn(); else el.addEventListener('load', fn, { once:true }); return; }
  const name=shownName(el), t0=performance.now();
  (function wait(){
    if(shownName(el)!==name) return;                       // 等的期間換掉了：這一次作廢
    const on=animLayerOf(el);
    if(on && on.shown && natSize(el)) fn();
    else if(performance.now()-t0<6000) setTimeout(wait, 40);
  })();
}
function coverOrigin(el, p){
  const W=el.clientWidth, H=el.clientHeight;
  const ns=natSize(el), nw=(ns && ns.w)||1, nh=(ns && ns.h)||1;
  if(!W||!H) return '50% 50%';
  const s=Math.max(W/nw, H/nh);                    // cover 的縮放
  const dw=nw*s, dh=nh*s;                          // 圖在框裡的實際大小
  const x=(p.x*dw-(dw-W)/2)/W, y=(p.y*dh-(dh-H)/2)/H;
  const cl=v=>Math.max(0,Math.min(1,v));
  return (cl(x)*100).toFixed(1)+'% '+(cl(y)*100).toFixed(1)+'%';
}

/* 插圖換圖：**黑幕淡出 → 換圖 → 黑幕淡入**，總長 1 秒（Ray 指定）。
   ⚠ 為什麼不用一般的淡入淡出或斜切揭幕，見 style.css 的 #storyFade。
   ⚠ 換圖要壓在**全黑的那一刻**做：早一點或晚一點都會被看見，那就是 Ray 說的
     「多跳了一下」。所以等 transition 的 500ms 走完才換。
   ⚠ 場上還沒有插圖時（第一次上圖）不走黑幕 —— 開場黑一下沒有意義，
     只會讓玩家覺得卡住。 */
const CG_FADE_MS = 500;
let slowFadeSeq = 0;      // 慢黑幕（ver -739）的 inline duration 歸還序號，見 renderLine
/* ══ 齒輪的跳動（ver -755，Ray：「手機版齒輪不跳動」）══
   原本是 CSS `steps()` 動畫（60s/30s 一圈、一秒一格）—— iOS Safari 對這種
   「長週期＋一秒才變一格」的動畫重繪非常不可靠，手機上齒輪常整個不動。
   改由 JS 一秒撥一格（節奏同舊 CSS：大 6°/s、小 −12°/s，方向相反＝咬合）。
   ⚠ 轉的是**裡面那張 img**：鈕身上的 transform 是門在用的（開關門位移），
     疊上去會互相蓋掉 —— 與舊 CSS 那一條同一個理由。
   ⚠ 劇情層沒開就跳過（一秒一次的 no-op，成本可忽略）。 */
let gearDeg=0;
/* ══ 齒輪／吊墜的反光（ver -1790，Ray：「城鎮仍然大發熱」）══
   以前是兩條 CSS 無限動畫（11s／9s，只有前一成在掃），整個週期逐幀重畫。
   改成**一次性**：這裡倒數，到了就掛 `.sweep`（CSS 那一條只跑一次），跑完拿掉 ——
   中間沒有任何動畫在跑，畫面靜止時合成器才睡得著。
   ⚠ 兩者各自倒數（齒輪約 11 秒、吊墜約 9 秒，各加 0~2 秒亂數），才不會永遠同時閃。
   ⚠ 閒置熄滅中（`perf-idle`）與分頁在背景時不掃 —— 同那一條省電機制的語意。 */
let shineGear=11, shinePend=9;
function sweepShine(sel){
  const el=document.querySelector(sel); if(!el) return;
  el.classList.remove('sweep'); void el.offsetWidth; el.classList.add('sweep');
  el.addEventListener('animationend', ()=>el.classList.remove('sweep'), { once:true });
}
setInterval(()=>{
  if(!document.body.classList.contains('story-on')) return;
  if(document.body.classList.contains('flight-on')) return;   // ver -1729：飛行畫面蓋著時劇情層是藏的，不要在底下轉
  if(document.body.classList.contains('heat-notick')) return; // 發熱排除（ver -1846）
  { const quiet=document.hidden || document.body.classList.contains('perf-idle');
    if(--shineGear<=0){ shineGear=11+((Math.random()*3)|0); if(!quiet) sweepShine('#storyExit .ke-shine'); }
    if(--shinePend<=0){ shinePend=9+((Math.random()*3)|0);  if(!quiet) sweepShine('#kerbPend .kp-shine'); } }
  gearDeg=(gearDeg+6)%360;
  const a=$('storyExit'), b=$('kerbGearSm');
  const ai=a && a.querySelector('img'), bi=b && b.querySelector('img');
  if(ai) ai.style.transform='rotate('+gearDeg+'deg)';
  if(bi) bi.style.transform='rotate('+(-gearDeg*2)+'deg)';
}, 1000);
let slowSlideSeq = 0;     // 慢速上場（ver -740）同上 —— 立繪槽的 inline duration 歸還
/* 情境卡的日期時刻代換（ver -739）：{DATE}／{TIME} **顯示的那一刻**才問時鐘
   （鐵律 7：日期不寫死 —— 寫死的卡在玩家拖過半夜之後就是騙人的）。 */
function cardText(t){
  return String(t)
    .replace(/\{DATE\}/g, ()=>{ try{ return clock.dateText(); }catch(_){ return ''; } })
    .replace(/\{TIME\}/g, ()=>{ try{ return clock.timeText(); }catch(_){ return ''; } });
}
/* 現在是不是「持續震動」中（ver -638，見 renderLine 的 `shakeHold`）。 */
let sustainShake = false;
function stopShake(){
  sustainShake = false;
  const st=$('storyStage');
  if(st){ clearTimeout(st.__shakeT); st.classList.remove('shake','hold'); }
}
/* ══⚠⚠⚠ **跨句的持續崩塌**（`quakeHold`，ver -1671，Ray 的古墓底層稿：
   「`se_heavycursh` 0.2 秒後 `se_bricks`，特效上方煙塵，0.3～0.7 秒後再播一組，
     畫面震動，**持續播到拔旗**」）══════════════════════════════════════════════
   牠在外面一下一下撞入口 —— 那不是「這一拍抖一下」，是**一段時間裡的環境**。
   ⚠⚠ 所以它與 `shakeHold`／`tintHold` **同族**（§6.5 的 -638）：跨句的狀態要另開
     一個欄位，**沿用一次性的那個（`shake`／`se`）一定會在下一句被 `stopFx` 收掉**，
     而且不會有任何錯誤訊息。
   ⚠⚠⚠ 出口**與那兩個完全一樣、而且走同一批呼叫點**（鐵律 8）：
     進戰鬥（`line.battle`）／結算（`line.settle`）／換場（`playScene`）／離場（`close`）。
     —— 不要為它另外想一個「拔旗」的條件：這一段的下一件事就是墓主降臨那一場架，
     「進戰鬥就停」本來就是 Ray 要的那個時刻。
   ⚠ 間隔是**亂的**（0.3~0.7 秒）不是固定的：等間隔讀起來是機器，不是有東西在撞。
   ⚠ 一組 ＝ 撞擊音 ＋ 0.2 秒後的落磚音 ＋ **上方**落塵（`dust:'top'`，見 `dustPlume`）。 */
let quakeT = null;
function stopQuake(){
  if(quakeT){ clearTimeout(quakeT); quakeT=null; }
}
function startQuake(){
  stopQuake();
  const tick = ()=>{
    playSe([{ n:'se_heavycursh', dust:'top' },
            { n:'se_brickcrush', delay:200, dust:'top' }]);
    hap.shake();
    const st=$('storyStage');
    if(st){
      clearTimeout(st.__shakeT);
      st.classList.remove('shake','hold'); void st.offsetWidth;
      st.classList.add('shake','hold');
      sustainShake = true;
      /* ⚠ 每一組自己收（900ms）：不收的話 `sustainShake` 會一直是真，
         而**真正把它關掉的是 `stopQuake` 之後的那一次逾時** —— 下一組會再開一次。 */
      st.__shakeT = setTimeout(stopShake, 900);
    }
    /* ══⚠⚠ **間隔 ×3，而且要等落磚音播完**（ver -1672，Ray：「撞擊太密集了，
       把區間改成 3 倍，**brick 播完前不播下一次 brick**」）══
       · 稿上的 0.3~0.7 秒 ×3 ⇒ **0.9~2.1 秒**（組內那 0.2 秒照舊）
       · 下界再夾一次「這一支音真的多長」—— ⚠ 長度**問音檔**不要寫秒數
         （§6.5.5 的 -433：真相在音檔身上，換一支音檔程式不必改）。
       ⚠ 拿不到（還沒解碼）就只用上面那個區間 —— 依 §6.6「音效不載完不放行」
         正常情況下走不到那條退路。 */
    let brick = 0;
    try{ brick = (SFX.duration && SFX.duration(seSrc('se_brickcrush')) || 0) * 1000; }catch(_){}
    const gap = Math.max(900 + Math.random()*1200, brick + 200);
    quakeT = setTimeout(tick, gap);
  };
  tick();
}
/* ══⚠⚠ **跨句的畫面染色**（`tintHold`，ver -664，Ray：「畫面變色，紫紅負片」）══
   與 `shakeHold` 同族：那一拍寫 `tintHold:'<名字>'` ＝整個舞台換上那組濾鏡，
   **推對話不會收掉**，一路撐到出口為止。
   ⚠⚠ 跨句的狀態一定要有**明確的出口清單**，而且全部走同一支收尾（§6.5）：
     進戰鬥（`line.battle`）／換場（`playScene`）／離場（`close`）—— 與持續震動同三個。
   ⚠ 它**不是** `line.bg` 那種持續狀態（那些要寫 null 才收）：這是一段演出，
     沒有人會記得在最後一拍寫 `tintHold:null`。
   ⚠ 名字對到 CSS 的 `.story-tint-<名字>`（現在只有 `nightmare`）——
     腳本只寫名字，配方在 CSS（鐵律 1）。 */
let tintName=null;
function stopTint(){
  if(!tintName) return;
  const st=$('storyStage'); if(st) st.classList.remove('story-tint-'+tintName);
  tintName=null;
}
function setTint(name){
  if(name===tintName) return;
  stopTint();
  if(!name) return;
  const st=$('storyStage'); if(!st) return;
  tintName=name; st.classList.add('story-tint-'+name);
}
/* 見檔頭 import 處的說明。⚠ 判「看不看得見」用實際尺寸不用 class（同 tone.js）。 */
function toneSrcEl(){
  const cg=$('storyCg');
  if(cg && cg.getAttribute('src') && cg.offsetWidth>0) return cg;
  return $('storyBg');
}
/* ⚠⚠ 黑幕的計時器**自己一組**，不掛在 `fxTimers` 上（ver -351 修）。
     原本掛在一起，而 `renderLine` 一開頭就 `stopFx()` 把 fxTimers 全清 ——
     玩家在 500ms 的淡黑期間點了下一句，那個「換圖並收黑幕」的計時器就被取消，
     **黑幕永遠留在畫面上**（實測：卡片那一拍點快一點，之後整段都是黑的）。
   現在改成：黑幕有自己的 `cgFadeT` 與 `cgFinish`，`renderLine` 進來時**先把它做完**
     （`flushCgFade`）而不是取消 —— 玩家想快轉就立刻換好圖、收黑幕，不會卡住。
   ⚠ `fadeOwner` 是為了分辨黑幕是誰掛上去的：場景之間的讀取閘門也用同一塊黑幕，
     那一塊**不能**被 flush 收掉（它要蓋到新場景第一拍演完）。 */
let cgFadeT=[], cgFinish=null, fadeOwner=null;
/* ══⚠⚠⚠ **插圖的世代**（ver -979，Ray：「對話點太快還是常常卡插畫」）══
   `cgFade`／`cgCross` 都是**逐個試候選**的非同步鏈（`onerror` → 下一個），而
   `cgFadeT.forEach(clearTimeout)` 只清得掉**計時器**，清不掉掛在 `<img>` 上的
   `onload`／`onerror`。於是被下一次換圖／收圖取代之後，**舊的那條鏈還在跑**：
   它的 `onerror` 繼續 `setImg` 回同一個 `#storyCg`、或把 `#storyCg2` 的 `.on`
   加回去 —— **把已經清掉的插圖再貼回畫面上**，那就是「卡插畫」。
   ⚠⚠ ver -643 的 `flushCgCross` 修的是「**已經載完、等著交棒**」那一半；
     這一條修的是「**還在試候選**」那一半 —— 那時 `cgCrossFinish` 還是 null，
     flush 什麼都收不到（安雅醒來那兩張走的正是這一條，Ray 指名的就是它）。
   作法：換圖／收圖一律 `++cgSeq`，每一個**非同步的續集**進來先問
   「我還是最新的那一代嗎」，不是就收手（不要順手清畫面 —— 那是新的那一代的事）。
   ⚠ `flushCgFade`／`flushCgCross` **不**動世代：它們是「把這一代做完」不是「換一代」。
   ⚠ 實測（快點 12 下、每下 45ms）：修之前一段演完 `#storyCg` 還掛著上一張插圖。 */
let cgSeq = 0;
const missingCg=new Set();   // 退回過的插圖：只提示一次，不然每一句都印一行
/* ══⚠⚠ **場景區的黑幕是持續狀態，換畫面就要收**（ver -881（-893 前用詞），Ray：「森林入口就會
   開始變暗」「不是時間分差」「好像不會每次都發作」）══
   `#storyFade` 是**場景區那半片**黑幕（`top:0; height:--story-top; z-index:4`），
   由三種人掛上去：插圖換場（`cgFade`）／場景讀取閘門（`runLoadGate`）／
   腳本拍上的慢黑幕（`fadeOut:3000`，北泊那幾段用了三次）。
   ⚠⚠ **以前沒有任何人在「換到別的畫面」時收它**：`resetStage()` 收了情境卡卻漏了它，
     城鎮那條路徑（`town.enter`）根本不經過 resetStage —— 於是帶著 `fadeOut` 那一拍
     離開場景（或那一段被城鎮接手）之後，那片黑幕就一直蓋在場景區上，**點不掉**
     （`pointer-events:none`），而槍棺（z-6）在它之上所以看起來正常。
     慢黑幕的 inline `transitionDuration` 還留著 3 秒，讀起來就是「**開始**變暗」。
   ⚠ 這是鐵律 8 那張檢查表漏掉的一項：**新增任何進入/切換畫面的路徑，
     先問「上一個畫面的持續狀態我收了哪些？」** —— 立繪、對白、計時器都寫進去了，
     黑幕沒有。現在收在**這一支**，`resetStage` 與 `town.enter` 都叫它。
   ⚠ 連 `fadeOwner` 與排隊中的 `cgFadeT` 一起清：留著的話下一次 `cgFade` 的收尾
     會被上一場的計時器搶著關掉。 */
/* ══⚠⚠⚠ **換畫面時要收的「上一個畫面的舞台層」——收在這一支**（ver -896，Ray：
   「我被 5% 出現的鹿主打死按了繼續，結果鹿主霸屏」「走到哪都有他」）══
   同一族的病已經抓到第三次了，每次都是「**某一個蓋在畫面上的層沒有人在換畫面時收它**」：
     · ver -881 `#storyFade`（場景區黑幕）—— 帶著 `fadeOut` 離場就一直黑
     · ver -885 `#storyHint`（提示遮罩）—— 會疊，一次比一次暗
     · ver -896 `#storyCgBack`（中景層）—— 劇情戰打輸回檔，鹿主跟著你走遍全圖
   ⚠⚠ 所以**不要再逐個補**：新增任何舞台層時，把它加進這一支，
     然後所有「換到別的畫面」的路徑只要叫這一支就好（鐵律 8）。
   ⚠ 現在的呼叫端：`resetStage()`（腳本播放器換場）／`town.enter()`（城鎮換節點、
     進城、讀檔回來、回檔）。
   ⚠ 這一支**只收「上一個畫面的殘留」**，不碰立繪（那是 `clearCast` 的事）
     與背景（那是 `enter()` 自己要換的）。 */
/* ══ 金色光芒飄起消散（ver -1910，Ray：「夢境中放恢復音效時畫面特效，金色光芒飄起消散，禍魘淨化有類似特效，
     用那個，全畫面寬度，圖層在楣以下」）══ 腳本那一拍寫 `fx:'goldmotes'`。
   ⚠ 光斑本身**就是淨化那一套**（CSS `.fx-star` ＋ `purgeStar`，enemy.js 的 `spawnPurgeStars`），只多 `.gold` 換色 ——
     不另寫一套動畫（鐵律 8）。撒滿演出區整個寬度、由下往上飄。
   ⚠ 容器自己一層（`.story-motes`，幾何同 `#storyFx`、z 3 ＝楣之下）：`#storyFx` 每推一句就被 `stopFx` 清空，
     光還沒飄完就沒了。這一層由自己的計時器收，換畫面時 `clearStageLeftovers` 再保險一次。 */
function goldMotes(){
  const st=$('storyStage'); if(!st) return;
  const box=document.createElement('div'); box.className='story-motes'; st.appendChild(box);
  let end=0;
  for(let i=0;i<34;i++){
    const d=document.createElement('div'); d.className='fx-star gold';
    d.appendChild(document.createElement('i'));
    const life=1800+Math.random()*1000, delay=Math.random()*900;   // ver -1922：飄久一點（金光是「升起消散」，不是爆散）
    d.style.left=(2+Math.random()*96)+'%'; d.style.top=(45+Math.random()*52)+'%';
    d.style.setProperty('--s', (12+Math.random()*26).toFixed(0)+'px');
    d.style.setProperty('--r', (Math.random()*90).toFixed(0)+'deg');
    d.style.setProperty('--dx', ((Math.random()*2-1)*40).toFixed(0)+'px');
    d.style.setProperty('--dy', (-90-Math.random()*170).toFixed(0)+'px');
    d.style.setProperty('--life', life.toFixed(0)+'ms');
    d.style.animationDelay=delay.toFixed(0)+'ms';
    box.appendChild(d); end=Math.max(end, life+delay);
  }
  setTimeout(()=>box.remove(), end+120);
}
export function clearStageLeftovers(){
  stopCgAnim();   // 插圖動畫（ver -2181）：換畫面就收
  sealbox.closeAll();   // 封印盒開盒那一層（ver -2980）：全螢幕暗幕，換畫面時要有人收
  document.querySelectorAll('#storyStage .story-motes').forEach(e=>e.remove());   // 金光（ver -1910）
  stopDust();     // 揚煙（ver -1639）：換畫面就收，不要飄到下一景去
  killCgRush();   // 放射狀疊影（ver -1562）：換畫面時的第二道保險
  /* ⚠ 龍吟的模糊（ver -1465）：`forwards` 的一次性動畫，換畫面時一起拔
     —— 同 -1449 `pan-v` 那條教訓（「凡是 forwards 的一次性動畫，每一條收尾的路
     都要把它拔掉」）。 */
  { const st0=$('storyStage'); if(st0){ clearTimeout(st0.__blastT); st0.classList.remove('roarblast'); } }
  clearTimeout(cardAutoT); cardAutoT=null;   // 自動播放的卡自收計時器（ver -940）
  clearSceneFade();                    // 場景區黑幕（ver -881）
  { const c=$('storyCg'); if(c) c.classList.remove('cg-sepia'); }   // 插圖的泛黃（ver -2156）
  closeHint();                         // 一次性提示遮罩（ver -885）
  /* 跨句的染色（紫紅負片）。⚠ 除了走 `stopTint()`（它只認自己記著的那個名字），
     再**把任何 `story-tint-*` 掃掉** —— 殘留的那一件正是它認不得的（實測踩過）。 */
  stopTint();
  { const st=$('storyStage');
    if(st) [...st.classList].forEach(c=>{ if(c.indexOf('story-tint-')===0) st.classList.remove(c); }); }
  /* 中景層（ver -870 的 `#storyCgBack`）：它是**持續狀態**，沒人撤就一直站在那裡。
     劇情戰打輸走的是回檔（`save.loadLatest`→`town.open`），那條路不經過
     `resetStage`，於是鹿主就留在畫面上跟著玩家走（Ray：「走到哪都有他」）。 */
  stageCgBack=null;
  { const el=$('storyCgBack');
    if(el){ el.classList.remove('on','fading','enemy-purge'); el.removeAttribute('src'); cgBackBox(el, null); } }
  groundShadow.hide($('storyCgBackShadow'));
  /* 報一件事的卡（圖名／翌日，ver -899）：它也是「蓋在畫面上、沒人收就一直在」的層。
     ⚠⚠ **丟掉那個回呼、不要補跑它**（同 `closeHint` 不叫 `done` 的理由）：
       這一支跑在換畫面的時候，補跑等於把上一個地點的抵達演出請到新畫面上來。 */
  cardDone=null;
  { const c=$('storyTitleCard'); if(c){ clearTimeout(c.__hideT); c.classList.remove('on','show','opaque'); }
    const g=$('storyCardCatch'); if(g) g.classList.remove('on'); }
  /* ⚠⚠ 攤開的**槍棺地圖**（`#townMapView`，ver -899）：它是 88% 的暗罩蓋滿整個舞台
     —— 開著的時候換場，畫面就是「整個變暗、點不掉」，與 -885 那個提示遮罩
     一模一樣的病（§6.5.4 檢查表：新增任何蓋在畫面上的層，先回答「換畫面時誰收它？」）。
     ⚠ 這裡只拔 class，不 import town（方向不對）—— 而它「開著沒」是**現讀 DOM** 的
       （`town.mapIsOn`），所以拔掉就真的關了，不會有第二份狀態停在 true。 */
  { const v=$('townMapView'); if(v) v.classList.remove('on');
    const nv=$('townNav'); if(nv) nv.classList.remove('map-on'); }
  /* ⚠⚠ 關棺收尾的 72% 暗罩（`kerb-veil`，ver -903）：它的擁有者是 `stopKerberos`，
     這裡是**第二道保險** —— 換畫面時舞台上不該還有任何一片暗罩。
     ⚠ 真的掃到就記一筆 console：那代表上游有一條路徑沒走 `stopKerberos`，
       靜靜清掉會讓下一個同類 bug 查不出來（同 `verifyCastCleared` 的作法）。 */
  /* ⚠⚠ 料理演出（`#storyCook` 86% 暗罩＋`#storyBoon`，ver -953）：同上一條 ——
     **新增任何一個蓋在畫面上、會變暗的層，當場就要寫進這一支**（-903 的規矩）。
     ⚠ 丟掉回呼不補跑（同圖名卡）：補跑等於把上一個地點的演出請到新畫面上。 */
  stopCooking();
  /* ⚠⚠ 安雅感應的第四拍那片**白光**（`#storySenseBurst`，ver -1185）：它跨句，
     所以 `stopFx` 收不到它 —— 換畫面時留著就是「整個場景區一片白、點不掉」，
     與那幾片黑幕是同一種病（-903 的規矩不分顏色）。 */
  stopSenseBurst();
  { const st2=$('storyStage');
    if(st2 && st2.classList.contains('kerb-veil')){
      st2.classList.remove('kerb-veil');
      console.info('[story] 換畫面時還留著 kerb-veil（關棺暗罩）—— 上游有路徑沒收它');
    } }
}
export function clearSceneFade(){
  liftCb=null;
  cgFadeT.forEach(clearTimeout); cgFadeT=[];
  cgFinish=null; fadeOwner=null;
  cgSeq++;                       // ver -979：同 clearCg —— 舊的候選鏈不要再回頭貼圖
  const f=$('storyFade');
  if(f){ f.classList.remove('on'); f.style.transitionDuration=''; }
}
/* 插圖黑幕在等動畫第一格（cgFade 的 back 輪詢中）。 */
let cgBackPoll=null;
function flushCgFade(){
  cgFadeT.forEach(clearTimeout); cgFadeT=[];
  const poll=cgBackPoll; cgBackPoll=null;
  if(cgFinish) cgFinish();
  flushCgCross();
  /* 被清掉的輪詢接回去（ver -2884，Ray：「插圖連點會卡」）：它自己有 3 秒上限，接回去不會卡；不接就是黑幕永遠不掀。 */
  if(poll && !cgBackPoll) cgFadeT.push(setTimeout(poll, 50));
}
/* ══⚠⚠ **淡入中的第二層要能被「立刻做完」**（ver -643，Ray：「有時按太快會卡插畫」）══
   `cgCross`（`cgSoft` 的疊上去淡入，ver -628）把交棒排在 `CG_FADE_MS` 之後，
   而且 `#storyCg2` 上還可能掛著沒回來的 `onload`。玩家在那半秒內點下一句時：
     · 交棒的計時器被 `flushCgFade` 清掉 → **主圖層永遠拿不到新的那一張**
     · 第二層停在 `.on`（不透明）→ **它就蓋在畫面上不走了** ＝ 卡插畫
   作法與 `cgFinish` 同一個模式：**被打斷就把它做完**（把該交的交完、把第二層收掉），
   不是「取消」—— 取消等於讓畫面停在半路（同 ver -430 `pendingReveal` 的教訓）。
   ⚠ 冪等：沒有在跑就什麼都不做。 */
let cgCrossFinish = null;
function flushCgCross(){
  const f = cgCrossFinish; cgCrossFinish = null;
  if(f) f();
}
/* `src` 可以是一個**候選陣列**（時段差分，ver -427）：由前往後試，第一張載得起來的
   就是它。⚠ 試的那一次**就是**要用的那一次載入（設 `el.src` 再看 onload/onerror），
   不另外開一輪探測 —— 那等於同一張圖抓兩次。 */
/* ══ 插圖的候選解析（ver -433）══════════════════════════════════════════
   ⚠⚠ **問題**：`bandNames` 對一張沒有時段差分的插圖會生出六個候選
   （`_Day` / `_day` / 原名 × `.webp`/`.png`），而 `cgFade` 是**顯示的當下**才逐個試 ——
   於是每次演到那一拍都要先吃 4~5 個 404 才輪到真的那一張。慢網下這比
   「黑幕最多蓋 900ms」還久，黑幕先掀開了、插圖還沒到 ＝ **插圖沒出現**
   （Ray：「插畫載入有問題」）。
   **作法**：解析一次就記起來，之後只請求那一張；而且**在預載那一段就先解析好**，
   所以第一次演到也是一個請求。
   ⚠⚠ 快取的鑰匙是**第一個候選**（`list[0]`）不是基底名 —— 它已經把「現在是哪個時段」
     編進去了。用基底名當鑰匙的話，天亮之後還會拿出黃昏那一張（時段差分整個失效）。
   ⚠ 一個都載不到就記 `null`（＝這張插圖不存在），下次不必再試一輪。 */
const cgResolved = new Map();
function cgList(base, noTime){
  /* ver -870：含 `/` 的插圖名＝**明確路徑**（含副檔名）——不吃時段候選鏈、不掛
     CG_DIR。樹靈鹿主那三張住在 resources/enemy/（同時是戰鬥立繪；鐵律 7：
     一張圖一份，不複製進 illustration/）。 */
  /* ⚠⚠ 插圖也要掛 `ASSET_VER`（ver -1917，Ray：「rennaintro 我重開 server 還是沒看到」）——
     以前只有背景的 `imgSrc` 掛，插圖這條沒掛 ⇒ 同名覆蓋的插圖永遠吃舊快取（008 的 2、004 的 2 都是白寫）。 */
  if(String(base).indexOf('/')>=0){ const b=String(base); return [b.indexOf('?')<0 ? b+assetVer(b) : b]; }
  return bandNames(base, noTime).map(n=>CG_DIR+n+assetVer(n));
}
/* 顯示時要試哪幾個：解析過就只回那一個，沒解析過就回整串（照舊逐個試）。 */
function cgCandidates(base, noTime){
  const list = cgList(base, noTime);
  if(!list.length) return list;
  if(cgResolved.has(list[0])){ const r=cgResolved.get(list[0]); return r ? [r] : []; }
  return list;
}
/* 預載時先把它解出來（回傳 Promise，解完才算這一張載好）。 */
function resolveCg(base, noTime){
  const list = cgList(base, noTime);
  if(!list.length) return Promise.resolve(null);
  if(cgResolved.has(list[0])) return Promise.resolve(cgResolved.get(list[0]));
  return new Promise(res=>{
    const step=(i)=>{
      if(i>=list.length){
        cgResolved.set(list[0], null);
        console.info('[story] 這張插圖一個候選都載不到：', base);
        res(null); return;
      }
      const im=new Image();
      im.onload =()=>{ cgResolved.set(list[0], list[i]); res(list[i]); };
      im.onerror=()=>step(i+1);
      im.src=list[i];
    };
    step(0);
  });
}
/* ══⚠⚠ **`cgSoft:true` ＝這一張換圖用淡入，不走黑幕**（ver -628，Ray：
   「007_Anya_passout / 007-2_Anya_awake 兩張的切換直接用淡入，不用轉黑」）══
   黑幕（淡黑→換→淡回）是「換一個地方」的語氣；**同一張插圖的差分**（昏迷→醒來）
   要的是「同一個畫面上發生了變化」，中間插一片黑等於把那個變化切斷。
   ⚠ 作法是把新圖疊在舊圖上淡入（`#storyCg2`），淡完再把它換成主圖層 ——
     不是「先清空再淡入」（那會閃一格空白，跟黑幕一樣糟）。
   ⚠ 只有**明寫**的那幾拍走這條：預設仍是黑幕（§6.5 的通則不變）。 */
function cgCross(el, src){
  const list = Array.isArray(src) ? src : (src ? [src] : []);
  const top = $('storyCg2');
  if(!top || !list.length) return false;
  /* ⚠⚠ 第二層要與主圖層**同一個取景**（ver -631）：主圖層可能停在平移／放大的
     結果上（`pan-up` 跑完是 `object-position:50% 0%`），第二層用預設值的話
     淡入的是「另一個構圖」，讀起來是跳了一下而不是同一張圖變了。
     ⚠ 讀**computed** 值不是 class：平移是 animation 的 forwards 結果，
       class 名字不告訴你它停在哪（同「不要從畫面反推」的反面 —— 這裡要的
       正是那個算出來的結果）。 */
  { const cs=getComputedStyle(el);
    top.style.objectPosition = cs.objectPosition;
    top.style.transform      = cs.transform==='none' ? '' : cs.transform;
    top.style.transformOrigin= cs.transformOrigin; }
  const my = ++cgSeq;                              // ver -979：這一次換圖的世代（見 cgSeq）
  const tryAt=(i)=>{
    /* ⚠⚠ **世代守門**（ver -979，Ray：「對話點太快還是常常卡插畫」；安雅醒來那兩張
       走的正是這一條）：被下一次換圖／收圖取代了就收手 —— 不然這條鏈載完之後
       會把第二層的 `.on` 加回去，那一層是不透明的，就這麼蓋在畫面上不走了。
       ⚠ ver -643 的 `flushCgCross` 只收得到「**已經載完、等著交棒**」那一半；
         還在試候選時 `cgCrossFinish` 還是 null，flush 什麼都收不到。 */
    if(my!==cgSeq){ top.onload=null; top.onerror=null; return; }
    if(i>=list.length){ cgCrossFinish=null; top.classList.remove('on'); setImg(top,''); return; }
    setImg(top, list[i]);
    const done=()=>{ top.onload=null; top.onerror=null;
      if(my!==cgSeq) return;                      // 同上：這一代已經不是最新的了
      cgResolved.set(list[0], list[i]);
      top.classList.add('on');                    // 淡入（CSS transition）
      /* 交棒：把第二層那一張交給主圖層。⚠⚠ **取景要一起交**（ver -631）：
         主圖層那個 `pan-up` 的位置是 animation 的 forwards 結果，換掉 `src` 之後
         它未必守得住 —— 把第二層算好的那組值寫成 inline，交棒才不會跳回正中。
         ⚠ 下一次真的要重新平移時，`startMove` 會把這幾個 inline 清掉（見那裡）。
         ⚠ 冪等：被 `flushCgCross` 提前叫過就不再做第二次。 */
      let handed=false;
      const handoff=()=>{
        if(handed) return; handed=true;
        cgCrossFinish=null;
        /* ⚠ 交棒也要守世代（ver -979）：被取代之後交棒＝把舊的那張塞回主圖層。
           ⚠ 但第二層一定要收掉 —— 它是不透明的，留著就是那張卡住的圖。 */
        if(my!==cgSeq){ top.classList.remove('on'); setImg(top,''); return; }
        el.style.objectPosition = top.style.objectPosition;
        if(top.style.transform){ el.style.transform=top.style.transform;
                                 el.style.transformOrigin=top.style.transformOrigin; }
        setImg(el, list[i]); top.classList.remove('on');
        cgFadeT.push(setTimeout(()=>{ if(!top.classList.contains('on')) setImg(top,''); }, 60));
      };
      cgCrossFinish = handoff;                    // 被打斷就立刻做完（見 flushCgCross）
      cgFadeT.push(setTimeout(handoff, CG_FADE_MS));
    };
    if(top.complete && top.naturalWidth){ done(); return; }
    top.onload=done; top.onerror=()=>{ top.onload=null; top.onerror=null; tryAt(i+1); };
  };
  flushCgCross();                                 // 上一次還沒交棒的，先做完（不要疊兩層）
  cgFadeT.forEach(clearTimeout); cgFadeT=[];
  tryAt(0);
  return true;
}
/* ══⚠⚠ **一段演完就把插圖撤掉**（ver -643，Ray：「插畫播完強制撤掉」）══
   插圖與立繪一樣是**持續狀態** —— 沒人撤它就一直蓋在畫面上。以前靠腳本自己寫
   `cg:null`，漏寫就卡著（而且新增的每一條路徑都會再漏一次，同 §6.5「清場」那條）。
   ⚠ 收在 `clearCast()` 裡：那一支已經是「這一段講完了」的唯一出口（鐵律 8）。
   ⚠ 連第二層與正在跑的淡入一起收，不然被打斷的那一張會留在最上面。 */

/* ══⚠⚠ 插圖動畫（ver -2179，Ray：「把動畫新交的都接上」）══════════════════════════════
   表在 `config.tuning.cgAnim[插圖基底名] = { video, loop? }`（鐵律 1）。腳本照樣只寫 `cg:'017_rennasmile'`，
   有登記的就在那張插圖上**疊一張 canvas 播影片**；沒登記的照舊是靜態圖。
   作法照 CI 那一套（ver -2063）：影片抓成 blob、`<video>` 藏在畫面外播、逐格畫進 canvas
   （iPhone 的 `<video>` 是獨立硬體圖層，疊放順序會亂）。
   ⚠ canvas **每一格照抄 `#storyCg` 的框與取景**（位置、寬高、object-position、transform、filter、opacity）——
     平移（cgPan）、放大（setCgScale）、泛黃（cgTone）、淡出全部跟著走，不必另寫一套。
   ⚠ 不循環的**播完停在最後一格、點掉才推進**（ver -2620 推翻 -2182 的「停止前就撤下」，見 `cgAnimGate`）；`loop:true` 的循環播。
   ⚠ 黑幕還蓋著時先把**第一格**擺上去（多數支的第一格也不是原圖），等黑幕掀開才開始播。
   ⚠ 收掉只有 `stopCgAnim` 一支（鐵律 8）：換插圖／收插圖（`clearCg`）都叫它。 */
let cgAnimOn=null;
function cgAnimSpec(name){ return name ? (((GAME_CONFIG.tuning||{}).cgAnim||{})[name] || null) : null; }
function warmCgAnim(name){ const A=cgAnimSpec(name); if(A && A.video){ try{ fetch(A.video).catch(()=>{}); }catch(_){} } }
function stopCgAnim(){
  const on=cgAnimOn; cgAnimOn=null;
  if(!on) return;
  if(on.vfc && on.v.cancelVideoFrameCallback) try{ on.v.cancelVideoFrameCallback(on.vfc); }catch(_){}
  cancelAnimationFrame(on.raf); clearTimeout(on.t);
  try{ on.v.pause(); }catch(_){}
  on.v.removeAttribute('src'); try{ on.v.load(); }catch(_){}
  on.v.remove(); on.cv.remove();
  if(on.img) on.img.classList.remove('cg-anim-hide');
  if(on.url) try{ URL.revokeObjectURL(on.url); }catch(_){}
}
/* object-position 的一個分量 → 0..1（只認 % 與 px；cover 下 px 換算成比例）。 */
function cgPosFrac(tok, free){
  tok=String(tok||'50%').trim();
  if(tok.endsWith('%')) return (parseFloat(tok)||0)/100;
  if(tok.endsWith('px')) return free ? (parseFloat(tok)||0)/free : 0.5;
  const kw={left:0,top:0,center:0.5,right:1,bottom:1};
  return (tok in kw) ? kw[tok] : 0.5;
}
function cgAnimDraw(on){
  const v=on.v, cv=on.cv, ctx=on.ctx, img=on.img;
  if(!v.videoWidth || v.readyState<2) return;
  /* ⚠⚠ 自我檢查（ver -2181，Ray：「插圖動畫有霸屏不卸的狀況」）：插圖已經不在、或換成別張了 ⇒ 自己收掉。
     收插圖的路不只 clearCg（飛行頁前直接清、resetStage…），漏一條就是一張 canvas 蓋在畫面上不走 ——
     與其逐條補，不如讓它看著自己的那張圖（同「暗罩守望」的思路）。 */
  /* ⚠ 黑幕換圖還沒換完（`cgFinish` 還在等）時不判（ver -2977）：底下那張要等全黑才換成新的，影片若已在快取裡、第一格先畫上去，
     這裡會看到「圖還是上一張」就把自己收掉 —— 而且收掉時把上一張的靜態圖放了出來（實測 003 接在 002 後面就是這樣）。 */
  if(on.shown && !cgFinish && (!img.isConnected || !img.classList.contains('on') || shownName(img).indexOf(on.name)<0)){ stopCgAnim(); return; }
  const W=img.offsetWidth, H=img.offsetHeight; if(!W||!H) return;
  const dpr=Math.min(2, window.devicePixelRatio||1);
  const cw=Math.round(W*dpr), ch=Math.round(H*dpr);
  if(cv.width!==cw || cv.height!==ch){ cv.width=cw; cv.height=ch; }
  const cs=getComputedStyle(img);
  /* 播完之後只在取景真的變了才重畫（平移還在跑時照畫）—— 停著不動就不燒手機（鐵律 12）。 */
  const fk=cgAnimFade(on);
  const sig=[W,H,cs.objectPosition,cs.transform,cs.filter,cs.opacity,img.className,v.currentTime,fk].join('|');
  if(sig===on.sig) return; on.sig=sig;
  cv.style.left=img.offsetLeft+'px'; cv.style.top=img.offsetTop+'px';
  cv.style.width=W+'px'; cv.style.height=H+'px';
  cv.style.transform=cs.transform==='none'?'':cs.transform; cv.style.transformOrigin=cs.transformOrigin;
  cv.style.filter=cs.filter==='none'?'':cs.filter; cv.style.opacity=String((+cs.opacity||0)*fk);
  cv.style.display = img.classList.contains('on') ? 'block' : 'none';
  /* object-fit:cover：等比放大到蓋滿框，被裁掉的那一截照 object-position 分配。 */
  const k=Math.max(cw/v.videoWidth, ch/v.videoHeight), dw=v.videoWidth*k, dh=v.videoHeight*k;
  const pos=(cs.objectPosition||'50% 50%').split(/\s+/);
  const fx=cgPosFrac(pos[0], (dw-cw)/dpr), fy=cgPosFrac(pos[1], (dh-ch)/dpr);
  ctx.drawImage(v, (cw-dw)*fx, (ch-dh)*fy, dw, dh);
  /* 黑幕換圖還沒換完就先別亮出來（ver -2977）：黑幕淡入那半秒會透出新的第一格。sig 清掉，下一次一定再走到這裡。 */
  if(!on.shown){ if(cgFinish){ on.sig=null; return; } on.shown=true; cv.style.visibility=''; }
}
const CG_ANIM_OUT_MS = 400;   // 點掉之後淡出撤下要多久
const CG_ANIM_LOAD_MS = 5000; // 影片幾秒畫不出第一格就退回靜態圖（ver -2908）
/* ══⚠⚠ 過場動畫**播完停在最後一格，點掉才推進**（ver -2620，Ray：「所有過場動畫播完就定在最後一格 點掉才會推進下一幕」）══
   推翻 -2182／-2186 的「播到片尾前就自己淡出撤下」。現在不循環的每一支都是：
   ① 播放中點一下 ＝ 跳到最後一格（同「一拍還沒演完，點下去就把這一拍演完」，不推進）；
   ② 停在最後一格，**等玩家點**（這一拍自己的 `auto` 計時器也押住，不會自己走）；
   ③ 點下去 ＝ 插圖淡出撤下 ＋ 推進下一句。判定只有 `advance()` 裡的 `cgAnimGate` 一處（鐵律 8）。
   ⚠ 自動播放：播完自己往下（玩家明講「不要等我」）；加速：直接跳到最後一格。
   ⚠ `hold:true`（041）是另一件事：插圖撐到腳本自己 `cg:null`，點擊不撤（對白跟著動畫一起跑那種）。
   ⚠ 淡出照**實際時間**算、收掉也在畫格那一刻做（rAF），不靠 setTimeout（-2186 的教訓：計時器在背景會被延）。 */
function cgAnimFade(on){
  if(!on.leaving || !on.leaveAt) return 1;
  return Math.max(0, Math.min(1, 1 - (performance.now() - on.leaveAt) / CG_ANIM_OUT_MS));
}
function finishCgAnim(on){
  if(cgAnimOn!==on) return;
  const img=on.img;
  /* ⚠ 那張圖已經被換成別張（下一拍自己換了插圖）就不要清它 —— 清的是別人的插圖。 */
  if(img && shownName(img).indexOf(on.name)>=0){
    stageCg = null;                    // 這一張插圖結束了（下一拍寫 cg:null 也是 no-op）
    img.classList.remove('on','fading'); img.removeAttribute('src'); delete img.dataset.anim;
  }
  stopCgAnim();
}
function withdrawCgAnim(on){ if(!on.leaving){ on.leaving = true; on.leaveAt = performance.now(); } kickCgAnim(on); }
/* 影片停了（播完／跳到尾巴）之後 requestVideoFrameCallback 不會再來 —— 畫格迴圈要改由 rAF 接手，
   不然停格之後的淡出永遠不會跑（ver -2620 實測）。 */
function kickCgAnim(on){
  if(!on || !on.loop) return;
  if(on.vfc && on.v.cancelVideoFrameCallback) try{ on.v.cancelVideoFrameCallback(on.vfc); }catch(_){}
  on.vfc=0; cancelAnimationFrame(on.raf); on.raf=requestAnimationFrame(on.loop);
}
function cgAnimEnded(on){ const v=on.v; return v.ended || (v.duration>0 && v.currentTime >= v.duration - 0.06); }
/* 點擊／計時器要推進時先問它。回傳 true ＝這一下被動畫吃掉了（不推進）。 */
function cgAnimGate(byUser){
  const on=cgAnimOn;
  if(!on || on.v.loop || on.keep || on.leaving) return false;
  /* ══⚠⚠⚠ 不押人的三種情況（ver -2936，Ray：「第一場夢境會卡住無法進行」）══
     夢境開場的 `005_cecilieintro`：那一拍自己 `fadeOut:1`（全黑），影片要等黑幕掀開才開播，而黑幕是**下一拍**才掀 ——
     這裡押住「這一拍的 auto」等影片播完、影片又等這一拍走掉才開播 ⇒ 死鎖（-2908 把點擊也擋到播完之後，連點都點不動）。
     ① **影片還沒開播**（`started`）不押 —— 沒開始的東西不會自己結束
     ② **只押掛上這張動畫插圖的那一拍**（`beatCur`／`beatIdx`）—— 後面幾拍照自己的節奏走，影片在底下照播
     ③ 超過保險上限（`CG_BEAT_CAP_MS`）不押 */
  if(!on.started) return false;
  if(on.beatCur!==cur || on.beatIdx!==lineIdx) return false;
  if(Date.now() - cgBeatAt > CG_BEAT_CAP_MS) return false;
  if(!cgAnimEnded(on)){
    if(byUser || fastMode){
      const v=on.v;
      /* ver -2908（Ray：「插圖不要被立刻點掉」）：玩家的點擊在影片播完前已經被 advance 的 cgBeatBusy 擋掉了 ——
         走到這裡的只剩加速。影片還沒載好就等它（載不到的退路在 playCgAnim：5 秒沒有第一格就退回靜態圖）。 */
      if(v.duration>0 && fastMode){ try{ v.pause(); v.currentTime = Math.max(0, v.duration - 0.02); }catch(_){} on.sig=null; kickCgAnim(on); }
    }else on.afterEnd = autoPlay;      // 自動播放：播完自己推進；手動模式的 auto 計時器：押住等點
    return true;
  }
  if(!byUser && !autoPlay && !fastMode) return true;   // 停在最後一格：手動模式只認玩家的點擊
  withdrawCgAnim(on);
  return false;
}
/* ══ `cue:[{ at:<秒>, se:<音效> }]`（ver -2967，Ray：「機槍音從 135 格開始播」）══ 登記在 cgAnim 那一筆上：
   影片**播到那一秒**才響 —— 對的是影片的時間，不是這一拍開始的時間（影片要等載好／黑幕掀開才開播，用 delay 會走鐘）。
   ⚠ 每一支動畫各記各的（`on.cued`），config 那一份是常數不寫回。
   ⚠ 被加速一口氣跳過去的（超過 0.5 秒才看到）就不補響：那一刻已經不在畫面上了。 */
function cgAnimCue(on, A){
  if(!on.started) return;
  const t=on.v.currentTime; on.cued=on.cued||{};
  (A.cue||[]).forEach((c,i)=>{ if(on.cued[i] || t < c.at) return; on.cued[i]=true;
    if(t - c.at < 0.5) [].concat(c.se||[]).forEach(playSe); });
  cgAnimSchedule(on, t);
}
/* ══ 台詞跟著影片時間走（ver -2973，Ray：「如果玩家不點的話也要自動推進確保135格開始掃射」）══
   · 拍上的 `vidAt:<秒>` ＝影片播到這一秒，劇情**至少**要演到這一拍：還沒到就直接跳過去（中間沒演的拍略過，
     那一拍之前的 reveal 先補完，台上的人才不會亂）。點得比時間表快不受影響 —— 只會往前跳，不會往回。
     範圍只到下一個換插圖的拍（`cg` 有寫）為止，而且只在掛上這支影片的那一段場景裡。
   · 拍上的 `vidEnd:true` ＝影片播完之前不放行（`advance` 那一關）；被擋過的那一下，播完自己補推一次。 */
function cgAnimSchedule(on, t){
  if(!active || !cur || cur!==on.beatCur) return;
  const L=cur.lines; let to=-1;
  for(let j=lineIdx+1; j<L.length; j++){
    const ln=L[j]; if(!ln || ln.cg!==undefined) break;
    if(ln.vidAt!=null && t>=ln.vidAt) to=j;
  }
  if(to>lineIdx){
    flushReveal();
    clearTimeout(autoT); autoT=null; clearTimeout(waitT); waitT=null; cgTap=null;
    stopTyping();
    lineIdx=to; renderLine(); return;
  }
  /* 停在 `vidEnd` 那一拍、影片播完了 ⇒ 自己往下（玩家不點也推進）。⚠ 不靠那一拍的 `auto`：台上留著人時 auto 不排（-628），
     那樣就永遠等不到（ver -2976 實測）。每一支影片只補推一次。 */
  const cl=L[lineIdx];
  if(cgAnimEnded(on) && !on.endDone && (on.endKick || (cl && cl.vidEnd))){ on.endDone=true; on.endKick=false; advance(); }
}
/* 換插圖走黑幕的那一刻（ver -2977，Ray：「不要拿原插畫當底圖，不然播完會漏底」）：舊影片**不要立刻拆** ——
   拆了畫布、靜態圖就露出來（播完的影片停在最後一格，而靜態圖是第一格那張），黑幕淡入那半秒看得到它。
   作法：影片停掉、畫布留著（它記得最後畫上去的那一格）、靜態圖繼續藏著，黑幕全黑之後才拆。 */
function retireCgAnim(){
  const on=cgAnimOn; cgAnimOn=null; if(!on) return;
  if(on.vfc && on.v.cancelVideoFrameCallback) try{ on.v.cancelVideoFrameCallback(on.vfc); }catch(_){}
  cancelAnimationFrame(on.raf); clearTimeout(on.t);
  try{ on.v.pause(); }catch(_){}
  setTimeout(()=>{
    on.v.removeAttribute('src'); try{ on.v.load(); }catch(_){}
    on.v.remove(); on.cv.remove();
    if(on.img && !(cgAnimOn && cgAnimOn.img===on.img)) on.img.classList.remove('cg-anim-hide');   // 新的一支掛在同一張上就別替它解藏
    if(on.url) try{ URL.revokeObjectURL(on.url); }catch(_){}
  }, CG_FADE_MS + 60);
}
function playCgAnim(name){
  { const f=$('storyFade'); if(cgAnimOn && f && f.classList.contains('on')) retireCgAnim(); else stopCgAnim(); }
  const A=cgAnimSpec(name); if(!A || !A.video) return;
  const img=$('storyCg'); if(!img || !img.parentNode) return;
  const v=document.createElement('video');
  v.muted=true; v.defaultMuted=true; v.playsInline=true; v.preload='auto'; v.loop=!!A.loop;
  v.setAttribute('muted',''); v.setAttribute('playsinline',''); v.setAttribute('webkit-playsinline','');
  v.style.cssText='position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1;';
  const cv=document.createElement('canvas');
  /* `under:true`（ver -2973）＝畫在立繪之下（z 0，同背景那一層；DOM 在背景之後所以蓋得住它）—— 台詞疊在影片上、人照樣站得出來。 */
  cv.className='cg-anim'; cv.style.cssText='position:absolute;z-index:'+(A.under?0:2)+';pointer-events:none;visibility:hidden;';
  img.after(cv); document.body.appendChild(v);
  /* ⚠⚠ ver -2183（Ray：「只要播動畫就不要有底圖，不然撤掉會穿幫」）：靜態圖從開播起就藏（`visibility`，不是 display ——
     它還得留在版面上讓 canvas 照抄框、取景、平移與淡出）。影片載不到才放回來（退回靜態圖）。 */
  img.classList.add('cg-anim-hide');
  /* ══ `hold:true`（ver -2273，Ray：「尼莫跟賽西莉的動畫不要自動消失」）══ 不循環、播完**停在最後一格**，
     插圖留到腳本自己 `cg:null` 才收（上面 -2182「停止前就撤下」那一條的明寫例外）。
     `withText:true` ＝**對話框與動畫一起開始**（同版：「從一開始動畫就要開始跑對話框」）：
     那一拍不押「點一下才出框」（-1881 的插圖規矩，renderLine 那一段的明寫例外），
     影片則等打字機真的開始打字才放（黑幕／reveal 都還沒好時先停在第一格）。 */
  const on={ name:name, v:v, cv:cv, ctx:cv.getContext('2d'), img:img, raf:0, vfc:0, t:0, url:null, shown:false, keep:!!A.hold,
              started:false, beatCur:cur, beatIdx:lineIdx };   // 掛上它的是哪一拍（ver -2936，見 cgAnimGate）
  cgAnimOn=on;
  const loop=()=>{
    if(cgAnimOn!==on) return;
    /* 點掉之後的淡出跑完才收（ver -2620，見 cgAnimGate）。 */
    if(on.leaving && cgAnimFade(on)<=0){ finishCgAnim(on); return; }
    cgAnimCue(on, A);
    cgAnimDraw(on);
    if(v.requestVideoFrameCallback && !v.paused) on.vfc=v.requestVideoFrameCallback(loop);
    else on.raf=requestAnimationFrame(loop);
  };
  on.loop=loop;
  /* 黑幕掀開才開始播（`#storyFade` 是插圖轉場的那一片）；在那之前停在第一格。 */
  const go=()=>{
    if(cgAnimOn!==on) return;
    const f=$('storyFade');
    /* ⚠ 等黑幕時也要把第一格擺上去（ver -2620 實測）：黑幕那一邊（cgFade 的 back）正是在等「第一格畫上去了沒」才掀，
       而 onloadeddata 那一次常常畫不上（插圖那時還沒 .on、框是 0）—— 兩邊互等，黑幕要撐到 3 秒保險才放。 */
    if(f && f.classList.contains('on')){ cgAnimDraw(on); on.t=setTimeout(go, A.withText ? 16 : 60); return; }   // withText：黑幕一掀就要接上（11-28）
    /* 對話框真的開始打字才放（打字機可能還排在立繪／淡入之後）；等不到 3 秒就照放，不卡住。 */
    if(A.withText && (on.wt=(on.wt||performance.now())) && performance.now()-on.wt<3000){
      /* ⚠ 要問對話框**看得見**（ver -2973）：框還藏著時 `#storyText` 常常留著上一句的字，只看字會提早放行。 */
      const tx=$('storyText'), bb=$('storyBubble');
      if(pendingReveal || !(tx && tx.textContent) || (bb && bb.style.visibility==='hidden')){ on.t=setTimeout(go, 16); return; } }
    const p=v.play(); if(p && p.catch) p.catch(()=>{});
    on.started=true;     // 真的開播了（cgAnimGate／cgBeatBusy 只在這之後才等它播完，ver -2936）
    loop();
  };
  v.onloadeddata=()=>{ if(cgAnimOn===on){ cgAnimDraw(on); go(); } };
  /* 播完停在最後一格（ver -2620）；自動播放中被押住的那一下，播完才放行。 */
  v.onended=()=>{ if(cgAnimOn!==on || v.loop) return; on.sig=null; kickCgAnim(on);
    if(on.afterEnd){ on.afterEnd=false; if(active && (autoPlay||fastMode)) advance(); } };
  const fallback=()=>{ if(cgAnimOn===on) stopCgAnim(); };   // 影片載不到：收掉動畫層（ver -3135 起元素本來就沒掛靜態圖 ⇒ 留黑，不退回底圖）
  v.onerror=fallback;
  /* 5 秒還沒畫出第一格＝當作載不到（ver -2908）：退回靜態圖，這一拍才放得掉（點擊在影片播完前是被擋的）。 */
  setTimeout(()=>{ if(cgAnimOn===on && !on.shown) fallback(); }, CG_ANIM_LOAD_MS);
  fetch(A.video).then(r=>r.ok?r.blob():null).then(b=>{
    if(cgAnimOn!==on) return;
    if(!b){ fallback(); return; }
    on.url=URL.createObjectURL(b); v.src=on.url;
    try{ v.currentTime=0; }catch(_){}
  }).catch(fallback);
}
/* ══⚠⚠ 背景動畫（ver -2620，Ray：「把已交件的都接上」；交件單 resources/background/anim/TO_CODE_bg_anim.md）══
   表在 `script/bg_anim.js`（`tools/bg_anim_index.py` 掃磁碟產生，鐵律 1）：鑰匙＝**靜態背景的檔名**（含時段），值＝整張影片。
   ⇒ 時段、分店、重建版、戰損版全部照舊由背景那條候選鏈決定（鐵律 8）—— 畫面上換成哪一張靜態圖，就播那一張的影片；
     那一張沒有影片（例如只交了 day，現在是黃昏）就照舊靜態。
   作法同插圖動畫：`<video>` 藏在畫面外播、逐格畫進一張 canvas（iPhone 的 `<video>` 是獨立硬體圖層，疊放會亂）；
   canvas 緊貼在 `#storyBg` 之後（同一層，在中景／插圖／立繪之下），每格照抄背景的框、取景、transform、filter、opacity
   （城鎮的去顆粒 blur、負片染色、翻轉全部跟著走）。第一格畫上去之前底下照舊是靜態圖，不會黑一下。
   ⚠ **收掉只有 `stopBgAnim` 一支**（鐵律 8）。誰來叫它不靠清單：一個 MutationObserver 看著 `#storyBg` 的 src／class
     與舞台的 class，再加上每一格的自我檢查（同插圖動畫 -2181 的「看著自己那張圖」）——
     換背景、收舞台、進戰鬥（舞台被蓋住）都會自己停（鐵律 10：被蓋住的層不准在底下跑）。
   ⚠⚠ **程式層（ver -2621）走同一個播放器**：`script/bg_fx.js` 有那一張的鑰匙，就在影片（或靜態圖、或程式層自己的底圖）
     上面再疊水面／落水／水霧／光束／煙／獅口水柱／天空雲，畫法在 `modules/bgfx.js`。有程式層時改用 rAF（上限每秒 30 格），
     因為沒有新的影片格時水也要動；只有影片時照舊跟著影片的格。程式層載不到就退回「只播影片」，兩樣都沒有就收掉。 */
let bgAnimOn=null;
/* 會動的背景沒有靜態圖可量尺寸（ver -3135）：影片的長寬一到就告訴城鎮（旅店行動鈕照背景比例擺，town.bgPoint）。 */
let bgSizeHook=null;
export function setBgSizeHook(fn){ bgSizeHook=fn; }
const BG_FX_FRAME_MS=33;   // 程式層的格率上限（手機發熱，鐵律 12）
const BG_VID_FAIL_MS=4000; // 背景影片幾秒還畫不出第一格＝當它播不起來，改畫靜態背景（11-29）
function bgStemOf(src){
  const p=String(src||'').split('?')[0];
  let f=p.slice(p.lastIndexOf('/')+1); try{ f=decodeURIComponent(f); }catch(_){}
  return f.replace(/\.\w+$/,'').toLowerCase();
}
function bgStageLive(){
  const st=$('storyStage'), img=$('storyBg');
  if(!st || !img || !st.classList.contains('on') || !img.classList.contains('on')) return false;
  if(document.hidden) return false;
  const cs=getComputedStyle(st);
  return cs.visibility!=='hidden' && cs.display!=='none';
}
function stopBgAnim(){
  const on=bgAnimOn; bgAnimOn=null;
  if(!on) return;
  if(on.v){
    if(on.vfc && on.v.cancelVideoFrameCallback) try{ on.v.cancelVideoFrameCallback(on.vfc); }catch(_){}
    try{ on.v.pause(); }catch(_){}
    on.v.removeAttribute('src'); try{ on.v.load(); }catch(_){}
    on.v.remove();
  }
  cancelAnimationFrame(on.raf);
  if(on.hid) on.img.style.visibility='';
  on.cv.remove();
}
function bgAnimDraw(on, now){
  const v=on.v, cv=on.cv, img=on.img;
  /* 來源：影片的這一格 → 程式層自己的底圖 → 畫面上那張靜態圖。 */
  /* 來源（11-28）：影片的這一格 → 程式層自己的底圖（spec.base）→ 播放器自己載的地面圖（on.base，**不上畫面**）。
     ⚠ `#storyBg` 上已經沒有靜態圖可借（會動的不貼圖，bgMoves）。程式層還沒好之前**不先畫裸地面**——
       那張的天空是原圖畫死的，先畫它再換成程式雲就是「跳一下」；寧可黑。程式層載不到（fxFailed）才退回只畫地面。 */
  let src=null, sw=0, sh=0, live=false;
  const base=on.base && on.base.complete && on.base.naturalWidth ? on.base : null;
  /* ⚠ 影片要**真的開播過**（`playing`）才拿來畫（12-02，Ray：「第一場夢境背景缺失 變成黑畫面了」）：
     iOS 上沒播過的影片 `readyState` 照樣到 2、`loadeddata` 照樣來，但畫進畫布是**黑的** ——
     v3148 拿「畫過第一格」當成功，於是黑格算數、退路永遠不觸發。 */
  if(v && on.playing && v.videoWidth && v.readyState>=2){ src=v; sw=v.videoWidth; sh=v.videoHeight; live=true; }
  else if(on.fx && on.fx.ready){
    const b=on.fx.img.base || base;
    if(b){ src=b; sw=b.naturalWidth; sh=b.naturalHeight; }
  }
  else if(on.fxFailed && base){ src=base; sw=base.naturalWidth; sh=base.naturalHeight; }
  if(!src) return;
  if(on.fx && on.fx.ready){ src=drawFx(on.fx, src, sw, sh, ((now||performance.now())-on.t0)/1000, live); sw=src.width; sh=src.height; }
  else if(!v && !on.fxFailed) return;
  const W=img.offsetWidth, H=img.offsetHeight; if(!W||!H) return;
  const dpr=Math.min(2, window.devicePixelRatio||1);
  const cw=Math.round(W*dpr), ch=Math.round(H*dpr);
  const cs=getComputedStyle(img);
  /* 只剩一張不會動的地面（fxFailed）時，取景沒變就不重畫（平移還在跑時照畫）。 */
  if(!live && !(on.fx && on.fx.ready)){ const sig=[cw,ch,cs.objectPosition,cs.transform,cs.filter,cs.opacity].join('|'); if(sig===on.sig) return; on.sig=sig; }
  if(cv.width!==cw || cv.height!==ch){ cv.width=cw; cv.height=ch; }
  cv.style.left=img.offsetLeft+'px'; cv.style.top=img.offsetTop+'px';
  cv.style.width=W+'px'; cv.style.height=H+'px';
  cv.style.transform=cs.transform==='none'?'':cs.transform; cv.style.transformOrigin=cs.transformOrigin;
  cv.style.filter=cs.filter==='none'?'':cs.filter; cv.style.opacity=cs.opacity;
  const k=Math.max(cw/sw, ch/sh), dw=sw*k, dh=sh*k;
  const pos=(cs.objectPosition||'50% 50%').split(/\s+/);
  const fx=cgPosFrac(pos[0], (dw-cw)/dpr), fy=cgPosFrac(pos[1], (dh-ch)/dpr);
  on.ctx.drawImage(src, (cw-dw)*fx, (ch-dh)*fy, dw, dh);
  if(!on.shown){ on.shown=true; cv.style.visibility=''; }
}
function playBgAnim(img, src, video, fxSpec){
  const cv=document.createElement('canvas');
  cv.className='bg-anim'; cv.style.cssText='position:absolute;z-index:0;pointer-events:none;visibility:hidden;';
  img.after(cv);
  const on={ v:null, cv, ctx:cv.getContext('2d'), img, src, video, fxSpec, fx:fxSpec?prepFx(fxSpec):null,
             raf:0, vfc:0, shown:false, t0:performance.now(), last:0, hid:false, base:null, fxFailed:false, sig:'', playing:false };
  bgAnimOn=on;
  /* 程式層的地面＝那一張靜態背景（沒有影片、spec 也沒給 base 時）：自己載進記憶體當素材，不貼到 `#storyBg` 上（11-28）。 */
  const loadBase=()=>{ if(on.base) return; const b=new Image(); b.decoding='async'; on.base=b;
    b.onload=()=>{ if(bgAnimOn!==on) return; if(bgSizeHook && b.naturalWidth) try{ bgSizeHook(src, b.naturalWidth, b.naturalHeight); }catch(_){} on.sig=''; };
    b.src=/[\/]/.test(src) ? src : imgSrc(src); };
  if(fxSpec && !video && !fxSpec.base) loadBase();
  /* ══ 影片播不起來的退路（11-29，Ray：「第一場夢境的對話劇情背景是不是不見了」）══
     -3144 起會動的背景不墊靜態圖 —— 影片出不來（iPhone 低耗電模式擋自動播放、解碼失敗、載不到）就整片黑。
     影片**真的失敗**（onerror，或 BG_VID_FAIL_MS 內一格都沒畫上去）才把那張靜態背景畫進畫布（fxFailed 那一條，取景沒變不重畫）。
     正常能播的時候照舊一格靜態都不出（不跳）。 */
  const vidFail=()=>{ if(bgAnimOn!==on || on.playing && on.v) return;
    if(on.v){ try{ on.v.pause(); on.v.removeAttribute('src'); on.v.load(); on.v.remove(); }catch(_){} on.v=null; }
    loadBase();                                        // 程式層也要地面（spec.base 沒給時就是這一張）
    if(on.fx) return;                                  // 程式層照跑（來源改成地面圖）
    on.fxFailed=true; console.warn('[bg] 背景影片播不起來，改畫靜態背景：'+src);
    cancelAnimationFrame(on.raf); on.raf=requestAnimationFrame(loop); };
  /* 靜態圖與程式層的構圖不一樣（獅口水道）：程式層畫上去之前先藏起來，不然會先閃一張別的構圖。 */
  if(fxSpec && fxSpec.hideStatic){ on.hid=true; img.style.visibility='hidden'; }
  const loop=(now)=>{
    if(bgAnimOn!==on) return;
    /* 自我檢查：背景換了／舞台收了／被蓋住了 ⇒ 收掉（不靠呼叫端記得叫）。 */
    if(shownName(img)!==src || !bgStageLive()){ stopBgAnim(); return; }
    if(on.fx && on.fx.failed){
      on.fx=null; if(on.hid){ on.hid=false; img.style.visibility=''; }
      if(!on.v){
        if(!on.base){ stopBgAnim(); return; }
        on.fxFailed=true;   // 只有程式層而它載不到：畫布改畫那張地面（取景沒變就不重畫，見 bgAnimDraw）
      }
    }
    if(on.fx){
      on.raf=requestAnimationFrame(loop);
      now=now||performance.now();
      if(now-on.last>=BG_FX_FRAME_MS){ on.last=now; bgAnimDraw(on, now); }
      return;
    }
    bgAnimDraw(on);
    if(on.v && on.v.requestVideoFrameCallback && !on.v.paused) on.vfc=on.v.requestVideoFrameCallback(()=>loop());
    else on.raf=requestAnimationFrame(loop);
  };
  if(video){
    const v=document.createElement('video'); on.v=v;
    v.muted=true; v.defaultMuted=true; v.playsInline=true; v.loop=true; v.preload='auto';
    v.setAttribute('muted',''); v.setAttribute('playsinline',''); v.setAttribute('webkit-playsinline','');
    v.style.cssText='position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1;';
    document.body.appendChild(v);
    let started=false;
    v.onloadedmetadata=()=>{ if(bgAnimOn===on && bgSizeHook && v.videoWidth) try{ bgSizeHook(src, v.videoWidth, v.videoHeight); }catch(_){} };
    v.onloadeddata=()=>{ if(bgAnimOn!==on) return; const p=v.play(); if(p && p.catch) p.catch(()=>{}); if(!started && !on.fx){ started=true; loop(); } };
    v.onplaying=()=>{ if(bgAnimOn===on) on.playing=true; };   // 真的開播了（見 bgAnimDraw）
    v.onerror=()=>{ if(bgAnimOn!==on) return; vidFail(); };   // 載不到：程式層照跑；沒有程式層就退回靜態背景（11-29）
    v.src=video;
    /* 期限內**沒開播**就退回靜態背景（不是「沒畫過」—— 見 bgAnimDraw 的 iOS 黑格）。分頁在背景時不算（回來再等一輪）。 */
    const failCheck=()=>{ if(bgAnimOn!==on || on.v!==v || on.playing) return;
      if(document.hidden){ setTimeout(failCheck, BG_VID_FAIL_MS); return; }
      vidFail(); };
    setTimeout(failCheck, BG_VID_FAIL_MS);
  }
  if(on.fx) loop();
}
/* 唯一的判斷點：現在 `#storyBg` 是哪一張、舞台活不活著 → 該不該播、播哪一支、疊哪些程式層。 */
function bgWant(img){
  const src=shownName(img);
  if(!src || !bgStageLive()) return null;
  const stem=bgStemOf(src), video=BG_ANIM[stem]||null, fx=bgFxOf(stem, prog.hasFlag);
  return (video||fx) ? { src, video, fx } : null;
}
function syncBgAnim(){
  const img=$('storyBg'), w=bgWant(img);
  if(bgAnimOn && w && bgAnimOn.src===w.src && bgAnimOn.video===w.video && bgAnimOn.fxSpec===w.fx) return;
  stopBgAnim();
  if(w) playBgAnim(img, w.src, w.video, w.fx);
}
function watchBgAnim(){
  const img=$('storyBg'), st=$('storyStage'); if(!img || !st) return;
  let t=0; const kick=()=>{ clearTimeout(t); t=setTimeout(syncBgAnim, 30); };
  try{
    const mo=new MutationObserver(kick);
    mo.observe(img, { attributes:true, attributeFilter:['src','class','data-anim'] });
    mo.observe(st, { attributes:true, attributeFilter:['class','style'] });
  }catch(_){}
  img.addEventListener('load', kick);
  document.addEventListener('visibilitychange', kick);
  /* 被別的畫面層蓋住（戰鬥把舞台 visibility 藏起來）不一定會動到上面那幾個屬性 —— 慢慢巡一下（只讀幾個 class，很便宜）。 */
  setInterval(()=>{ if(!!bgAnimOn !== !!bgWant(img)) syncBgAnim(); }, 1000);
}

export function clearCg(){
  stopCgAnim();   // 插圖動畫跟著收（ver -2179）
  flushCgCross();
  cgFadeT.forEach(clearTimeout); cgFadeT=[];
  cgCrossFinish=null; cgFinish=null; cgBackPoll=null;
  cgSeq++;                       // ver -979：讓還在試候選的舊鏈收手（見 cgSeq 的說明）
  stageCg=null;
  /* ⚠ 插圖自己蓋的黑幕（`fadeOwner==='cg'`）跟著收（ver -2884）：上面把會掀它的回呼都丟了 ——
     一段在插圖黑幕還沒掀時被點完（clearCast → 這裡），那片黑就留著沒人掀。腳本／讀取頁蓋的不動。 */
  { const f=$('storyFade'); if(f && fadeOwner==='cg'){ f.classList.remove('on'); fadeOwner=null; } }
  const top=$('storyCg2'); if(top){ top.classList.remove('on'); setImg(top,''); }
  const cg=$('storyCg');
  /* ⚠⚠⚠ **`pan-v` 一定要一起拔**（ver -1449，Ray：「蕾娜跌倒插圖不知道為什麼
     連播了三次」）—— 見下面 `startMove` 那一段的完整說明。 */
  if(cg){ cg.classList.remove('pan-up','pan-down','pan-v','zoom-in','cg-rush');
          cg.style.objectPosition=''; cg.style.transform=''; cg.style.transformOrigin='';
          cg.style.removeProperty('--cg-pan-k'); cg.style.removeProperty('--cg-pan-a');
          cg.style.removeProperty('--cg-pan-b');
          setImg(cg,''); }
}
function cgFade(el, src){
  const fade=$('storyFade');
  /* ⚠ **插圖一出現就要走黑幕**，不是只有「插圖換插圖」才走 —— Ray 抱怨的正是
     「插進來那一下」在跳。第一版只在場上已有插圖時才淡，於是最常見的
     「沒有插圖 → 插入插圖」完全沒吃到，等於沒改。 */
  if(!el || !fade){ if(src && src.anim) setAnimImg(el, src.anim); else setImg(el, src); return false; }
  cgFadeT.forEach(clearTimeout); cgFadeT=[];
  const my = ++cgSeq;                      // ver -979：這一次換圖的世代（見 cgSeq）
  /* ⚠⚠ 黑幕本來就由腳本／讀取頁蓋著（`fadeOwner` 是 'beat'／'gate'）時，換圖**不接手**（ver -2144，Ray：「插畫跑完又是先回場景，
     然後再放腳步聲走到次日」「跟之前娜塔莉戰後接碼頭一樣」）—— 接手的話換完圖就由這裡掀開，「fadeOut 之後 `cg:null`」那種收尾
     會露出底下的場景，接著 town.forceGo 看到畫面是亮的就播腳步聲、再淡出一次。黑幕留給腳本自己的 `fadeIn` 掀。 */
  const keepOwner = fade.classList.contains('on') && fadeOwner && fadeOwner!=='cg';
  fade.classList.add('on'); if(!keepOwner) fadeOwner='cg';
  cgFinish=()=>{
    cgFinish=null;
    if(my!==cgSeq) return;                 // 已經被下一次換圖／收圖取代
    const list = (src && src.anim) ? [] : Array.isArray(src) ? src : (src ? [src] : []);
    /* 等新圖真的畫上去再收黑幕 —— 沒載完就收，會先看到一格舊圖或空白
       （同 ver -322 立繪、ver -325 背景踩過的那個坑）。 */
    /* ⚠ 有動畫的插圖（ver -2292，Ray：「已經有動畫的插圖就不要再放底圖」）：靜態圖本來就藏著（cg-anim-hide），
       黑幕要等**影片第一格真的畫上去**才掀 —— 不然影片還在載的那一段，掀開看到的是插圖底下的場景。等不到 3 秒照掀。 */
    const t0=performance.now();
    const back=()=>{ el.onload=null; el.onerror=null;
      if(my!==cgSeq){ cgBackPoll=null; return; }   // 黑幕現在是新的那一代的，不要替它掀
      /* ⚠ 等動畫第一格的輪詢記在 `cgBackPoll`（ver -2884）：`flushCgFade` 會清掉 cgFadeT，以前連這個輪詢一起清 ⇒ 黑幕沒人掀。 */
      const A=cgAnimOn; if(A && A.img===el && !A.shown && performance.now()-t0<3000){ cgBackPoll=back; cgFadeT.push(setTimeout(back, 50)); return; }
      cgBackPoll=null;
      if(fadeOwner==='cg'){ fade.classList.remove('on'); fadeOwner=null; } };
    /* ⚠ 試出來的結果要**記起來**（ver -433）：下一次演到同一張就只請求那一張。
       鑰匙是 `list[0]`（已經把時段編進去了，見 cgCandidates 的說明）。 */
    const win=(src2)=>{ if(list.length) cgResolved.set(list[0], src2||null); };
    const tryAt=(i)=>{
      /* ⚠⚠ **世代守門**（ver -979）：被取代了就收手，而且**什麼都不要清** ——
         畫面現在是新的那一代擺的，清掉等於幫倒忙。 */
      if(my!==cgSeq){ el.onload=null; el.onerror=null; return; }
      if(i>=list.length){ win(null); setImg(el, ''); back(); return; }   // 一張都載不到：等於沒有插圖
      setImg(el, list[i]);
      if(el.complete && el.naturalWidth) { win(list[i]); back(); return; }
      el.onload=()=>{ if(my!==cgSeq){ el.onload=null; el.onerror=null; return; }
                      win(list[i]); back(); };
      el.onerror=()=>{ el.onload=null; el.onerror=null;
        if(i===0 && !missingCg.has(list[0])){ missingCg.add(list[0]);
          console.info('[story] 沒有這個時段的插圖，往下試：', list[0]); }
        tryAt(i+1); };
    };
    if(src && src.anim){ setAnimImg(el, src.anim); back(); return; }   // 有動畫：不放底圖，黑幕等影片第一格（back 自己等，最多 3 秒）
    if(!list.length){ setImg(el, ''); back(); return; }
    cgFadeT.push(setTimeout(back, 900));    // 保險：候選全都很慢時別把黑幕卡住（動畫插圖那一支自己再等到第一格，最多 3 秒）
    tryAt(0);
  };
  cgFadeT.push(setTimeout(()=>{ if(cgFinish) cgFinish(); }, CG_FADE_MS));
  return true;
}

/* ══ 插圖「直接放大」＝**把元素加寬**，不是 transform: scale ══
   ⚠⚠ 用 transform 放大**幾乎不會讓平移變長**：object-fit:cover 的可平移量是
     「圖被裁掉的那一截」，transform 只是把整個裁好的窗一起放大，裁掉多少不變。
     實測 003（1085×1450）在 375×455 的框裡只裁掉 **46px** —— 那點行程肉眼看不出在動，
     Ray 要的「從下上移到頂」等於沒發生。
   作法：元素寬度給 k×100%、左邊往外拉 (k−1)/2，cover 就以**更大的寬**去鋪圖 →
     圖等比放大 k 倍、被裁掉的高度變成 k×501−455（k=1.18 時 137px，約三倍行程），
     `storyPanUp` 那組 object-position 動畫不必改就一路推到頂。
   ⚠ 橫向多出來的部分往兩側溢出，由舞台的 overflow 收掉 —— 這正是「放大＝裁掉兩側」。
   ⚠ 不要順手改成改高度：高度是場景區的高（--story-top），一改對話框與楣的錨點全歪。 */
function setCgScale(k){
  const cg=$('storyCg'); if(!cg) return;
  if(k && k>0 && k!==1){ cg.style.width=(k*100)+'%'; cg.style.left=(-(k-1)*50)+'%'; }
  else { cg.style.width=''; cg.style.left=''; }
}
/* applyPersist 這一拍有沒有走黑幕（換插圖／收插圖）。用模組變數不用回傳值：
   這支函式的呼叫點只有一個，回傳值改起來要動一串解構，得不償失。 */
let persistFaded=false;
function applyPersist(line){
  /* ⚠ **這一拍要立的旗標**（ver -425）：`flags:['set_sail']`。
     scene 有 `setFlags`（收尾才寫），但城鎮的 `acts` 不是 scene —— 這一條是逐拍的。
     ⚠ 演到就記（不是演完），所以只放「這一刻確實發生了」的事（出航、拿到東西…）。 */
  if(!replaying){   // 管理人回播（←）重演這一拍時不再記帳（見 rewindLine）
  if(line.flags && line.flags.length) prog.addFlags(line.flags);
  /* `unflags:[…]`（ver -2114）＝這一拍**拔掉**旗（帝都教廷衛士戰：開戰那一拍拔 `safehouse_capital`，鐵律 9：誰開戰誰拔）。 */
  if(line.unflags && line.unflags.length) prog.removeFlags(line.unflags);
  /* `affToFloor:'RENNA'` ＝這一拍把那個人的好感降到**這一級的最低值**（ver -1707，
     實作只有 `prog.affToTierFloor` 一支）。演到就記，同 `flags`。 */
  if(line.affToFloor) prog.affToTierFloor(String(line.affToFloor).toLowerCase());
  /* ⚠⚠ **這一拍起算的章節**（ver -884，Ray：「把擊敗鹿主後的對話劃作 stage7」）：
     拍上寫 `stage:7`。與 `act.stage`（演完才記）／閘門的 `stage`（演台詞前先設）
     是同一族的第三個時機 —— 「**從這一句起就是新的一章**」。
     ⚠ 與 `flags` 同一個時機（演到就記），所以它也只該放「這一刻確實發生了」的事。
     ⚠⚠ **只升不降在這裡夾**（ver -1725）：`prog.setStage` 本身是**原樣寫入**的 ——
       它得是，讀舊檔（`runRestore`）與章節跳關都要能把段數往回寫。舊註解說「由 setStage
       負責」是錯的，實際上沒有任何人守；非線性之後（BA 順序的人 13 走進 A 編號 12 的底層梯廳）
       這一條才真的會被踩到。重播由段落自己的 `flag` 擋著，讀檔到更後面的章節時那支旗早就立了。
     ⚠ **戰鬥拍寫了沒有用**：`line.battle` 的分支先 return、不跑 applyPersist
       （同 `cg:null` 那個坑，ver -870 踩過）—— 要寫在戰後的第一拍。 */
  if(line.stage!=null && (line.stage|0) > prog.getStage()) prog.setStage(line.stage);
  /* 主武器的強化（ver -707）：那一拍寫 `gunStar:'<星id>'` ＝**點亮那一顆星**
     （可多次的星就 +1 次）。Ray：「部分關鍵素材由劇情控制產出」——
     劇情直接給強化是**特殊事件**，一般的路是拿素材去槍店換（見 config.gunStars）。
     ⚠ 與 `flags` 是兩件事：旗記「這件事發生過」（免除重挑戰的費用），
       星是**加成的唯一真相**。北方泊地那一拍兩個都寫。 */
  if(line.gunStar) prog.addStar(line.gunStar);
  /* ══ 行內交易（ver -858，獵人的每日兌換）══ 逐拍處理（同 flags/gunStar：
     走到這一拍才算數 —— 分歧沒走到的那一支不記帳，這正是 applyAff 那條
     整段盲加做不到的）。`take` 先於 `give`（同商店「先扣再給」的原則）。 */
  if(line.take) for(const k in line.take) inv.remove(k, line.take[k]);
  if(line.give) for(const k in line.give) inv.add(k, line.give[k]);
  if(line.money) inv.addMoney(line.money);
  /* `bounty:'<鍵>'`（ver -2892）＝領那一筆懸賞：金額照 `config.bounties[鍵].reward`（鐵律 7，台本不抄數字）。 */
  if(line.bounty){ const b=(GAME_CONFIG.bounties||{})[line.bounty]; if(b && b.reward) inv.addMoney(b.reward); }
  }   // !replaying
  persistFaded=false;
  let bgChanged=false;
  if(line.bg!==undefined && line.bg!==stageBg){
    bgChanged=true;
    lineBgAt=performance.now();   // 腳本這一拍親自換了背景（見 setSceneBg 的 reqAt）
    stageBg=line.bg;
    setBgFlip(false);   // 主線場景不吃翻轉（那是城鎮節點的資料，ver -877）
    /* 立繪的色調跟著背景走一點點（見 modules/tone.js）。
       ⚠⚠ **在 swapImg 的收尾回呼裡量，不要用固定秒數猜**（ver -880（-893 前用詞））：
         -631 是 `setTimeout(…,420)`，而 swapImg 的長度是「淡出 FADE_MS ＋ 圖自己的
         載入解碼」—— 圖沒進快取時 420ms 根本不夠，於是量到的是**上一個場景**的背景，
         還被寫進上一張的快取，畫面上就成了「這一場的立繪套著上一場的色調」，
         要等下一次換場才會被蓋掉。這就是 Ray 回報的「好像不會每次都發作」。
         `swapImg` 的第三個參數是 `whenPainted` 之後才叫的 —— 新的像素真的畫上去了。
       ⚠ 同 §6.5「取景在 onload 那一刻才換」那一條的同族：凡是「依畫面算」的東西，
         都要等畫面真的換好，不要另外猜一個秒數（鐵律 7）。 */
    /* ⚠ 插圖（`NNN_` 開頭）當背景時淡回來放慢到 CG_FADE_MS×2（ver -1917，Ray：「saintassault 又沒有好好淡入了，淡入太快」）。 */
    swapBg($('storyBg'), line.bg||'',
            ()=>matchPortraits(toneSrcEl(), $('storyCast')),
            /^\d{3}_/.test(String(line.bg||'')) ? { inMs: CG_FADE_MS*2 } : undefined);
  }
  /* ══⚠⚠⚠ **換背景＝換場，台上的人先下去**（ver -1420，Ray：「切換場景時不要殘留
     立繪，要講幾次？憲法沒有嗎？**每次轉場都要把前面的立繪清掉**」）══
     §6.5 早就有這條規矩（「一段對白演完就清掉畫面上所有立繪」「立繪是持續狀態」），
     但它只收在**段落的收尾**（`clearCast`／`endScene`）—— **段落中途換一張背景**
     那一條路從來沒有人收，於是上一個地方的人就站在新的背景前面。
     ⚠⚠ 這是鐵律 8 的同一種漏接：**規矩做成函式了，新路徑沒有呼叫它**
       （§6.5 的 -370 原文就是這個）。現在收在**唯一的換背景點**，
       所有腳本、所有城鎮、所有事件差分一次吃到。
     ⚠ **這一拍自己的立繪不受影響**：上台是在 renderLine 後段才做的（`line.portrait`），
       所以「換背景＋這一句是誰講的」照樣會把那個人放上來 —— 清掉的是**上一景**的人。
     ⚠ 真的要讓人跨背景留著（同一個人走進另一個房間繼續講）就寫 `keepCast:true`。
       ⚠ 那是**明寫的例外**：預設是清掉 —— 漏寫的下場是「多清一次」（看得見、無害），
         不是「殘留」（Ray 連報好幾次的那一種）。 */
  if(bgChanged) cutCastForScene(line);          // ① 換背景＝轉場（見 cutCastForScene）
  /* ══⚠⚠ `bgBand:'<基底名>'` ＝ **走時段候選鏈**的換背景（ver -1187）══════════
     `bg:` 是**硬指定**（一個檔名、不吃時段）—— 只有單張的圖用它就好
     （`Ruins_shinier_DeepAltaractive` 就是那一種）。
     但有四時段差分的圖（`Fallen_Altaractive_{dawn,day,dusk,night}`）用 `bg:` 的話，
     腳本就得**寫死某一個時段** —— 玩家半夜啟動祭壇，白光一退是大白天，
     要走出去再走回來才會變成夜景。那是 §6.5.4「退路沿明暗軸走」那條的反面。
     ⚠⚠ 候選鏈**只有一份**（`bandNames`，鐵律 7）：城鎮背景、插圖、這裡都問它。
     ⚠ 逐個試到載得動為止（同 `story.resolveCg`／`town.bgFor` 的作法）——
       非同步，但這種拍本來就藏在白光／黑幕底下，有的是時間。
     ⚠ 只認**這一次**的解析結果：解完才動 `stageBg`，中途被下一拍換掉就作廢。 */
  if(line.bgBand){
    /* ⚠⚠ **`bgBand` 也是換背景**（ver -1422）：-1420 只收了 `bg:` 那一條 ——
       這一條是走時段候選鏈的同一件事（祭壇啟動、重建後的城都走它）。
       ⚠⚠⚠ **判斷與清場都要「同步」做**：真正換圖是在 `im.onload` 裡（非同步），
         把清場放進去的話會跑在**這一拍的立繪上台之後** —— 等於把現在講話的人
         也一起掃掉。所以在這裡先比一次 `stageBg`，同步決定。 */
    if(stageBg!==line.bgBand) cutCastForScene(line);   // ② 時段候選鏈換背景也是
    const cands=bandNames(line.bgBand, line.bgNoTime);
    const want=line.bgBand;
    (function tryNext(i){
      if(i>=cands.length){ console.warn('[story] bgBand 一張都載不到：', want); return; }
      const nm=cands[i], im=new Image();
      /* 會動的那一張不探測、不載靜態圖（ver -3135）：影片表本來就是照磁碟上的靜態圖掃出來的，有鑰匙＝這一張存在。 */
      if(bgMoves(nm)){ if(stageBg!==want){ stageBg=want; swapBg($('storyBg'), nm, ()=>matchPortraits(toneSrcEl(), $('storyCast'))); } return; }
      im.onload=()=>{
        if(stageBg===want) return;              // 已經在這一張上了
        stageBg=want;                           // ⚠ 記**基底名**：下一拍寫同一個才不會重換
        swapImg($('storyBg'), imgSrc(nm), ()=>matchPortraits(toneSrcEl(), $('storyCast')));
      };
      im.onerror=()=>tryNext(i+1);
      im.src=imgSrc(nm);
    })(0);
  }
  let cgChanged=false, cgFaded=false;
  if(line.cg!==undefined && line.cg!==stageCg){
    cgChanged=true;
    stageCg=line.cg;
    killCgRush();   // ⚠ 上一張的放射狀疊影要跟著走，不然會黏在新的圖上（ver -1562）
    /* ⚠ 插圖**也吃時段差分**（ver -427，Ray 指定）：`005_Kerberos` →
       `005_Kerberos_dusk` / `_day` 由 `clock.band()` 挑，走與背景**同一條**候選鏈。
       ⚠ `cgNoTime:true` ＝這張沒有差分（多數插圖都是），只試原名。 */
    /* ⚠ 走 `cgCandidates`（ver -433）：已經解析過就只請求那一張，
       不必每次把四五個 404 再走一遍（見那一支的說明）。 */
    /* `cgSoft`：同一張插圖的差分 → 淡入不轉黑（ver -628，見 cgCross）。
       ⚠ 收圖（`cg:null`）不吃這一條 —— 那是「這張插圖結束了」，該走黑幕。 */
    /* 插圖換了 → 色調來源也換了（ver -631）：等它畫上去再量。 */
    fxTimers.push(setTimeout(()=>matchPortraits(toneSrcEl(), $('storyCast')), CG_FADE_MS+80));
    const cgMoves = !!(line.cg && (cgAnimSpec(line.cg)||{}).video);   // 會動的插圖不放底圖（ver -3135）
    cgFaded = (line.cgSoft && line.cg && !cgMoves)
      ? !cgCross($('storyCg'), cgCandidates(line.cg, line.cgNoTime))
      : cgFade($('storyCg'), cgMoves ? { anim:line.cg } : line.cg ? cgCandidates(line.cg, line.cgNoTime) : '');
    playCgAnim(line.cg);   // 有登記動畫的插圖疊影片播（ver -2179）；沒登記／收圖＝停掉上一支
  }
  /* ══⚠⚠⚠ **插圖也算轉場，台上的人先下去**（ver -1422，Ray：「轉場立繪還是在，
     **播插圖也算轉場**」）══ -1420 只收了**換背景**那一條路，而插圖是另一條 ——
     `cg:'…'`（蓋上插圖）與 `cg:null`（回到原背景）**兩個方向都是轉場**。
     ⚠⚠ 實例（祭壇那一段）：插圖上索菈娜喊「危險！」→ 下一拍 `cg:null` 回到原背景
       → 她就**留在原背景前面**。腳本那邊已經寫了 `hide:[…]` 把人清掉，但那是
       **進插圖**那一拍寫的；**出插圖**沒有人寫，也不該要求腳本每次記得寫
       （鐵律 8：規矩要做成引擎的一支函式，不是寫給腳本）。
     ⚠⚠ **`cgSoft` 不清**：那是「同一張插圖的差分」（ver -628 的淡入切換）——
       同一個地方發生了變化，不是換了個地方。清掉的話 007 那一對會在差分之間
       把人閃掉一次。
     ⚠ 這一拍自己的立繪不受影響：上台在 `reveal()` 裡（走黑幕時還會延後到全亮）。
     ⚠ 要跨插圖留人就寫 `keepCast:true`（同換背景那一條的逃生口）。 */
  if(cgChanged && !line.cgSoft) cutCastForScene(line);  // ③ 插圖蓋上／收掉都算
  /* 中景層（ver -870，Ray：「角色圖層應該在樹靈鹿主之上」）：`cgBack:'<明確路徑>'`
     疊在背景上、立繪之下；null 收掉。換圖走 swapImg（軟淡入，同背景那一套）——
     差分切換（deer→deerlook→deernightmare）不轉黑。 */
  if(line.cgBack!==undefined && line.cgBack!==stageCgBack){
    const first = !stageCgBack;      // 場上還沒有中景圖＝這是「牠出現了」那一拍
    stageCgBack=line.cgBack;
    swapImg($('storyCgBack'), line.cgBack||'', null, { fadeInFirst:first });
    /* `cgBackAlpha:0.45` ＝這一張中景圖半透明（殘影、幽靈，ver -1858）。走 CSS 變數不寫 inline opacity ——
       inline 會蓋掉 `.fading` 的淡出，收不掉。換下一張／收掉就還原。 */
    { const el=$('storyCgBack'); if(el){ if(line.cgBack && line.cgBackAlpha!=null) el.style.setProperty('--cgback-a', line.cgBackAlpha);
                                          else el.style.removeProperty('--cgback-a'); } }
    /* ⚠⚠ `cgBackScale`（ver -1413，Ray：「龍縮 10%」）＝這一層的縮放。
       **錨在腳底**（`transform-origin:center bottom`）：這一層是 `object-fit:cover`
       ＋ `object-position:center bottom`，錨中心的話縮小＝整隻往下沉進地面。
       ⚠⚠ **每次換圖都要重設**（不寫就是 1）：中景層是**持續狀態**，
         縮放留著會跟到下一張圖上 —— 同「誰收它」那一族的坑（§6.5.4 的檢查表）。 */
    /* ══⚠⚠ `cgBackFit:'contain'`（ver -1420，Ray：「龍降臨上半怎麼被裁了？」）══
       這一層預設是 `object-fit:cover` ＋ `object-position:center bottom`
       —— 那是為**鹿主**訂的（橫式 1536×1024，主體在下半，`contain` 會縮成一小條）。
       龍是**滿框的正面展翅**：`cover` 以高補滿，等於把翅膀與頭整個切掉。
       ⚠ 不改預設（改了鹿主那一段會壞）：**逐拍指定**，寫了才換。 */
    /* ══⚠⚠ `cgBackAs:'<敵人鍵>'` ＝**與開打之後同一個大小**（ver -1703，Ray：「墓主劇情中
       降臨時還是小尺寸的，調成跟戰鬥畫面一樣大」）—— 框照 `battleBox`（卡上的 fit）算，
       fit 也照卡。沒寫就回預設的框（`cgBackBox(null)`）。 */
    { const el=$('storyCgBack');
      if(el){ el.classList.remove('enemy-purge'); groundShadow.hide($('storyCgBackShadow'));
              cgBackBox(el, line.cgBackAs ? battleBox(cardOf(line.cgBackAs)) : null); } }
    { const el=$('storyCgBack'), k=+line.cgBackScale||1;
      if(el){ el.style.transformOrigin='center bottom';
              const asFit = line.cgBackAs && ((cardOf(line.cgBackAs)||{}).fit||{}).mode;
              if(line.cgBackFit || asFit) el.style.objectFit=line.cgBackFit || asFit;
              else               el.style.removeProperty('object-fit');
              el.style.setProperty('--rise-k', k);   // 降臨那組 keyframes 的收尾尺寸（ver -1414）
              el.style.transform = k===1 ? '' : 'scale('+k+')'; } }
    /* ══⚠⚠⚠ **降臨演在劇情這一側**（ver -1414，Ray：「戰鬥中不播降臨，劇情出場時播」）══
       `cgBackRise:true` ＝這一拍讓中景層跑**戰鬥那一套** `enemy-rise`
       （CSS 是同一組 keyframes，鐵律 8）＋ 著地的那一圈聖光。
       ⚠⚠ **聲音與震動不在這裡**：那一拍自己的 `se`／`shake` 就是（龍犼＋畫面震），
         在這裡再播一次 `sfx_saint` 會變成兩個登場音疊在一起。
       ⚠ 著地光環的延遲寫在 CSS（`.702s`），所以這一側**一個時間常數都不抄**。
       ⚠ 收尾：動畫跑完拔掉 class（`enemy-rise` 帶 `both` 填充，留著會壓住之後的
         `transform`／`filter`，同 ver -598 在戰鬥那邊踩過的坑），光環自己移除。 */
    if(line.cgBackRise && line.cgBack){
      storyRoseAt = { cur, idx: lineIdx };   // 這一拍在劇情層降臨過了（見 storyRoseBefore）
      const el=$('storyCgBack'), st=$('storyStage');
      /* ⚠ `cgBackAs` 那張卡寫了 `riseStyle:'unpurge'` 就跑淨化倒放（ver -1704）——
         與戰鬥那一側同一個判斷（`riseClass`，story 不 import enemy，所以照抄那一行：
         **改一邊要改另一邊**，`enemy.riseClass` 的註解互指）。 */
      const rc = ((cardOf(line.cgBackAs)||{}).riseStyle==='unpurge') ? 'enemy-unpurge' : 'enemy-rise';
      if(el){ el.classList.remove('enemy-rise','enemy-unpurge'); void el.offsetWidth;
              el.classList.add(rc);
              el.addEventListener('animationend', function off(e){
                if(e.animationName!=='enemyRise' && e.animationName!=='enemyPurge') return;
                el.removeEventListener('animationend', off);
                el.classList.remove(rc); }); }
      if(st){ const ring=document.createElement('div');
              ring.className='enemy-land'; st.appendChild(ring);
              setTimeout(()=>ring.remove(), 1500); }
      /* ══⚠⚠ **著地那一刻的降臨音**（ver -1428，Ray：「龍登場時的降臨音沒有出來
         SE_SAINTINSTALL」）══ 與戰鬥那一側**同一支鐘聲**（`enemy.js` 的
         `playEntranceSe(… || 'sfx_saint')`，ver -649 的原音）。
         ⚠⚠ -1414 我刻意沒放，理由寫的是「這一拍自己的 `se` 就是登場音，再播一次
           會疊在一起」—— **那是錯的**：那一拍的 `se` 是**龍犼**（牠在吼），
           降臨音是**牠落地**，兩件事。少了它，劇情這一側的降臨就只有畫面沒有重量。
         ⚠ 時機對齊 CSS 的著地格（`.702s` ＝ 0.9s×78%，與光環同一個延遲）——
           光環的延遲寫在 CSS，這一支只好在這裡等同一個數字（兩邊註解互指）。 */
      setTimeout(()=>{ try{ playSe('se_saint_install'); }catch(_){} }, 702);
    }
  }
  /* ══ `cgBackDown:'<敵人鍵>'` ＝中景層換成那隻怪的**倒地差分**（ver -1703，Ray：「嚇死我了
     的劇情時背景的墓主應該用 down」「首戰第二輪打贏一樣」）══ 圖與框在敵人卡的 `down`，
     與城鎮追兵擊退後殘留的那一張**同一支**（`setSceneCgBack`＋`downSpec`，鐵律 8）。 */
  if(line.cgBackDown){
    const d=downSpec(line.cgBackDown);
    if(d) setSceneCgBack(d.src, { box:d.box, shadow:true, groundV:d.groundV });
  }
  /* ══ `cgBackPurge:true` ＝中景層那一張跑**淨化**再收掉（ver -1703，Ray：「首戰第二輪
     讓背景墓主的 down 屍體跑淨化，然後馬上進戰鬥再降臨」）══ 動畫與戰鬥那一側同一組
     keyframes（CSS 的 `enemyPurge`）；跑完才真的收掉那一層（持續狀態要有人收）。 */
  if(line.cgBackPurge && stageCgBack){
    const el=$('storyCgBack'), mine=stageCgBack;
    groundShadow.hide($('storyCgBackShadow'));
    if(el){ el.classList.remove('enemy-purge'); void el.offsetWidth; el.classList.add('enemy-purge');
            setTimeout(()=>{ if(stageCgBack===mine){ setSceneCgBack(null); } el.classList.remove('enemy-purge'); }, 640); }
  }
  if(line.ci!==undefined){ stageCi=line.ci; setImg($('storyCi'), line.ci?SI_DIR+line.ci+'.webp'+assetVer(line.ci):''); }
  /* 推時鐘（ver -739，Ray：「這一幕結束轉景後…時間是早上八點」）：拍上寫
     `clockToNext:8` ＝推到**下一個** 8:00（過了就是隔天）—— 走城鎮閘門同一支
     `clock.advanceToNextHour`（鐵律 8）。⚠ 在情境卡代換**之前**做：
     卡上要印的常常就是跳完之後的日期。 */
  /* ⚠ 已經在進圖時先套過的那幾拍（`preApplyClock`，ver -2244）不再套一次 —— `clockToNext` 套兩次會跳到隔天。 */
  const clockDone = clockPreApplied.has(line); if(clockDone) clockPreApplied.delete(line);
  if(line.clockToNext!=null && !replaying && !clockDone){ try{ clock.advanceToNextHour(line.clockToNext); }catch(_){} }
  /* `clockAddDays:2` ＝再往後推整整 N 天（ver -2285，Ray：「快進三天」）—— 排在 clockToNext 之後：`{ clockToNext:8, clockAddDays:2 }` ＝三天後的 8:00。 */
  if(line.clockAddDays>0 && !replaying && !clockDone){ try{ clock.advance((line.clockAddDays|0)*1440); }catch(_){} }
  /* `clockSet:23` ＝這一拍把時鐘設成**今天的 23:00**（ver -2125；可能倒轉，只給「這一段開場就是幾點」用，見 clock.setHourToday）。 */
  if(line.clockSet!=null && !replaying && !clockDone){ try{ clock.setHourToday(line.clockSet); }catch(_){} }
  /* `healFull:true` ＝這一拍把主角的體力補滿（ver -1886，帝都第一夜：夢醒＝睡了一整夜，
     同旅店睡覺那一條的「持久 HP 鑰匙清掉＝滿血」，走同一支 `prog.clearHp`）。 */
  if(line.healFull && !replaying){ try{ prog.clearHp(); }catch(_){} }
  /* 慢黑幕（ver -739，Ray：「劇情場景轉換的黑色淡入淡出時間長點，三秒」）：
     拍上寫 `fadeOut:3000`／`fadeIn:3000` ＝用指定毫秒把場景區那片 `#storyFade`
     蓋上／掀開。inline 的 transitionDuration 用完要歸還 —— `cgFade` 的 0.5s 是
     CSS 在管，殘留的 inline 值會把之後每一次換插圖一起拖慢。
     ⚠ 歸還的計時器**不進 fxTimers**（那一組每推一句就被清空，同「跨句的演出
       要另開一個欄位」那條的理由）；用序號擋過期的歸還。 */
  /* 插圖的色調（ver -2156）：`cgTone:'sepia'` ＝這張插圖慢慢轉泛黃（CSS 的 `.cg-sepia`，1.8 秒）；換插圖或收圖就拿掉。 */
  if(line.cg!==undefined && !line.cgTone){ const c=$('storyCg'); if(c) c.classList.remove('cg-sepia'); }
  if(line.cgTone){ const c=$('storyCg'); if(c){ void c.offsetWidth; c.classList.add('cg-'+line.cgTone); } }
  if(line.fadeOut!=null || line.fadeIn!=null){
    const f=$('storyFade');
    if(f){
      const ms=((line.fadeOut!=null?line.fadeOut:line.fadeIn)|0)||1;
      const my=++slowFadeSeq;
      f.style.transitionDuration=ms+'ms';
      void f.offsetWidth;                 // 同 veil：先讓瀏覽器看到起始狀態
      f.classList.toggle('on', line.fadeOut!=null);
      /* ⚠ 拍上明寫的黑幕歸**這一拍**（ver -1899）：同一拍換插圖時 `cgFade` 先把擁有者記成 'cg'，
         圖一載好就自己掀 —— 「插圖在黑底下換好、下一拍才 `fadeIn`」那種寫法就會提早露出來
         （賽西莉的夢，Ray：「應該要由黑淡入」）。寫了 `fadeOut` ＝等腳本自己的 `fadeIn` 來掀。 */
      fadeOwner = line.fadeOut!=null ? 'beat' : null;
      if(line.fadeIn!=null && liftCb){ const cb=liftCb; liftCb=null; try{ cb(); }catch(_){} }   // 黑幕亮起才放這一格的曲子（holdSceneFade）
      setTimeout(()=>{ if(my===slowFadeSeq) f.style.transitionDuration=''; }, ms+120);
    }
  }
  /* 情境卡：⚠ 它是**一次性的畫面狀態**（下一句沒寫就收掉），所以每一句都要判，
     不能只在有 card 的那一句處理。 */
  const card=$('storyCard'), bub=$('storyBubble');
  if(card){
    if(line.card){ card.textContent=cardText(line.card); card.classList.add('on'); }
    else card.classList.remove('on');
  }
  if(bub) bub.style.display = line.card ? 'none' : '';
  /* BGM：⚠ 同一首重複指定不會重播（playBgm 自己擋掉），所以每一句都寫也無妨；
     但照「只寫變化」的規矩，正常只在換曲那一句寫。 */
  const _bgmK = line.bgm===undefined ? undefined : lineBgmKey(line);
  if(_bgmK!==undefined && _bgmK!==stageBgm){
    stageBgm=_bgmK;
    try{
      if(_bgmK){ const src=bgmSrc(_bgmK);
        /* ⚠⚠ 音量**問 config**（ver -441）：以前這裡寫死 0.62，於是**每一首**
           劇情曲都用同一個數字播 —— 母帶差 6 dB 的兩首曲子就差 6 dB。
           現在逐曲的增益只有 `tuning.fileGain` 那一份（鐵律 7），
           而且與別處起播同一首時算出來的值一定相同（playBgm 對同曲直接 return，
           誰先起播誰的音量就定了 —— 兩邊不一致就會「看是誰起播的」而大小聲）。 */
        if(src) SFX.playBgm(src, {fadeInMs:800, volume:fileGain(src)});
        else { const tag='bgm/'+_bgmK;
          if(!missingExpr.has(tag)){ missingExpr.add(tag); console.info('[story] 沒有這首 BGM：', _bgmK); } }
      }else SFX.stopBgm(900);
    }catch(_){}
  }
  /* 平移是**這一句**的效果，不沿用 —— 每次都要先拿掉再加，否則第二次不會重播
     （同一個 class 還在，animation 不會重新開始）。 */
  /* ── 平移 ────────────────────────────────────────────────────────
     ⚠⚠ **沒指定 cgPan 的句子不要碰平移**（Ray：「『你……！』的時候不要重置
       插圖平移」）。原本是每一句都先 `remove('pan-up','pan-down')` —— 平移要
       2.6 秒，而一句台詞常常一兩秒就被點過去，於是下一句一進來就把動畫掐掉，
       插圖「啪」一聲跳回原位。
     規則：
       · 這一句寫了 cgPan  → 重播那個方向（先移除再加，否則不會重新開始）
       · 這一句**換了圖**  → 清掉（新圖不該繼承舊圖的平移）
       · 其餘             → **不動**，讓它自己跑完
     ⚠ `cgPan:null` 是明確要求停下來，與「沒寫」不同。 */
  /* ⚠ 走黑幕換圖時，平移／推近要**等新圖上去**才開始 —— 立刻開始的話動的是
     還沒被換掉的舊圖，黑幕收起來時動畫已經跑掉一截，看起來就是「跳了一下」。 */
  const cg=$('storyCg');
  const startMove=()=>{
    /* 直接放大（ver -343，Ray：「璐娜莉亞的插圖不要做放大效果，直接放大，
       然後從下上移到頂」）。⚠ 它與 `cgZoom` 是**兩件事**：
         · cgZoom  ＝推近的**過程**（6 秒的 scale 動畫）—— 滿版插圖上任何會動的
                     縮放都會被讀成畫面在抖，這正是 Ray 要拿掉的東西。
         · cgScale ＝**一上來就是這個大小**，不動；要動的只有平移。 */
    if(line.cgScale!==undefined){
      cg.classList.remove('zoom-in');
      cg.style.transform=''; cg.style.transformOrigin='';
      setCgScale(line.cgScale);
    }else if(cgChanged){ cg.style.transform=''; setCgScale(0); }   // 新圖不繼承舊圖的放大
    if(line.cgPan==='up' || line.cgPan==='down'){
      cg.style.objectPosition='';                // 上一次交棒留下的 inline 取景（見 cgCross）
      cg.classList.remove('pan-up','pan-down','pan-v','zoom-in','cg-rush');
      cg.style.transform=''; 
      /* ══⚠⚠⚠ **「跌倒插圖連播三次」的真因**（ver -1449，Ray 回報）══════════════
         `.pan-v` 的 animation 帶 `forwards`，而 **-1441 加它的時候只在這一支裡拔**
         —— 收圖那一支（`clearCg`）與「沒寫 cgPan」的那一支都只拔
         `pan-up/pan-down/zoom-in`，**漏了它**。於是那一拍演完之後 `.pan-v`
         就一直掛在 `#storyCg` 上。
         ⚠⚠ 而 `setImg` 是用 **`.on`（display:none/block）** 在開關這個元素的 ——
           **CSS animation 在 display 由 none 變回 block 的那一刻會從頭重播**。
           所以之後每出現一張插圖，那個平移就再跑一次（而且是跑在**別張圖**上）。
           -1441 之前 `cgPan` 走的是 `object-position`，在這種寬扁圖上**推不動**
           ⇒ 同一個漏拔一直都在，只是看不出來。
         ⇒ 規矩：**凡是 `forwards` 的一次性動畫，每一條收尾的路都要把它拔掉**
           —— 與 §「暗罩守望」是同一族的問題（「換畫面時誰收它？」）。 */
      /* ══⚠⚠ **橫圖在直框裡沒有垂直餘裕 → 改走 transform 版**（ver -1441，說明在
         `style.css` 的 `.pan-v`）══ `cover` 以較大的那一軸對齊：圖比框「寬扁」時
         上下就是滿版，`object-position` 的 Y 推不動它（畫面上看起來就是沒有平移）。
         ⚠ 判斷用**圖與框的長寬比**，不是寫死哪一張圖 —— 換一張圖自己會對。
         ⚠ 起訖與放大倍率由那一拍給（`cgPanA`／`cgPanB`／`cgPanK`）：
           「結尾不要把臉移出畫面」是**那一張圖**的事，引擎不知道臉在哪。 */
      const go=()=>{
        const ns=natSize(cg), iw=(ns && ns.w)||0, ih=(ns && ns.h)||1;
        const bw=cg.clientWidth||1, bh=cg.clientHeight||1;
        const noRoom = iw/ih > bw/bh + 0.01;     // 圖更寬扁 ⇒ cover 之下垂直滿版
        if(noRoom){
          if(line.cgPanK) cg.style.setProperty('--cg-pan-k', line.cgPanK);
          const a=line.cgPanA, b=line.cgPanB;
          if(a!=null) cg.style.setProperty('--cg-pan-a', line.cgPan==='down'?a:b??a);
          if(b!=null) cg.style.setProperty('--cg-pan-b', line.cgPan==='down'?b:a??b);
          void cg.offsetWidth; cg.classList.add('pan-v');
        }else{
          void cg.offsetWidth;
          cg.classList.add(line.cgPan==='up'?'pan-up':'pan-down');
        }
      };
      whenShown(cg, go);
    }else if(line.cgRush){
      /* ══⚠⚠ **放射狀動態模糊（zoom blur）**（ver -1557 建、**-1562 重做**，Ray：
         「動態模糊不夠，應該以米夏眼睛為消失點進行動態模糊」）══
         腳本寫 `cgRush:{x,y}`（消失點在**圖上**的位置，0~1）；`cgRush:true`
         ＝退回圖框中心。
         ⚠⚠ -1557 那一版是 `filter:blur()` ＋ 橫移 —— **`blur()` 是各向同性的**，
           只會讓整張圖變糊（讀成「對焦中」），做不出從一點往外拉開的速度線。
           正解是**疊影**：同一張圖疊幾份，各自以消失點為 `transform-origin`
           放大不同倍率、透明度遞減。
         ⚠⚠⚠ `transform-origin` 一律走 `coverOrigin()`（鐵律 7：與 `cgZoom`
           「以臉為中心推近」同一支）—— 插圖是 `object-fit:cover`，**圖上的 0.48
           不等於框上的 0.48**，直接拿去當百分比消失點會偏掉。
         ⚠ 疊影裝在自己的容器 `#storyCgRush` 裡，**用完整個拿掉**：它蓋在插圖上，
           留著就是一層半透明的殘影黏在畫面上（§6.5.4 那張表：「換畫面時誰收它？」）。
         ⚠ 與 `cgPan`／`cgZoom` 互斥（三者都在寫 `transform`）。
         ⚠ 要等圖真的載到才起跑：沒載到就播，疊的是幾張空圖。 */
      cg.classList.remove('pan-up','pan-down','pan-v','zoom-in','cg-rush');
      cg.style.objectPosition=''; cg.style.transform='';
      const go=()=>{
        const org = coverOrigin(cg, (line.cgRush && line.cgRush.x!=null)
                                    ? line.cgRush : { x:0.5, y:0.5 });
        cg.style.transformOrigin = org;
        killCgRush();
        /* 會動的插圖沒有 src：疊影拿畫布當下那一格（畫布本來就是照框的大小畫的，cover 之後一模一樣）。 */
        const al=animLayerOf(cg);
        let rushSrc=cg.getAttribute('src')||'';
        if(!rushSrc && al && al.cv && al.cv.width){ try{ rushSrc=al.cv.toDataURL('image/webp', 0.85); }catch(_){} }
        const box=document.createElement('div'); box.id='storyCgRush';
        /* 疊影由**外往內**收：層數越多拉得越順，但每一層都是一張滿版圖
           —— 手機上 5 層已經夠（鐵律 12：先問「這在手機上成立嗎」）。 */
        const N=5, K=0.052, A=0.44;
        for(let i=N;i>=1;i--){
          const g=document.createElement('img'); g.src=rushSrc;
          g.alt=''; g.style.transformOrigin=org;
          g.style.setProperty('--zb-k', (1+K*i).toFixed(3));
          g.style.setProperty('--zb-a', (A/i).toFixed(3));
          g.style.animationDelay = (i*8)+'ms';   // 一點點錯開＝拖尾，不是一起閃
          box.appendChild(g);
        }
        cg.parentNode.insertBefore(box, cg.nextSibling);
        /* ⚠⚠ **收尾聽 `animationend`，不要另外寫一個秒數**（鐵律 7）：
           動畫多長是 **CSS** 的事（`.32s` ＋ 逐層 `animationDelay`），在這裡再寫
           一個 520ms 就是同一個量的第二個計算點 —— CSS 改長了它會提早把疊影砍掉，
           改短了又會多黏一段。`animationend` 會冒泡，最後一層跑完就收。
           ⚠ 那個 `setTimeout` 留著當**保險絲**（分頁被節流／動畫被中斷時
           `animationend` 不一定來），所以給得很寬，不是「時間到就收」。 */
        let left=box.children.length;
        box.addEventListener('animationend', ()=>{ if(--left<=0) killCgRush(); });
        cgRushTimer = setTimeout(killCgRush, 4000);   // 保險絲，不是時長
        void cg.offsetWidth; cg.classList.add('cg-rush');
      };
      whenShown(cg, go);
    }else if(line.cgZoom){
      /* 以臉為中心緩慢推近。cgZoom 給的是**臉在圖上**的位置（0~1）——
         要換成**元素座標**的 transform-origin，因為 object-fit:cover 會把圖裁掉一圈，
         圖上的 0.09 不等於框上的 0.09。 */
      cg.classList.remove('pan-up','pan-down','pan-v','zoom-in','cg-rush');
      const go=()=>{ cg.style.transformOrigin = coverOrigin(cg, line.cgZoom);
                     void cg.offsetWidth; cg.classList.add('zoom-in'); };
      whenShown(cg, go);
    }else if(line.cgPan===null || (cgChanged && !line.cgSoft)){
      /* ⚠⚠ `cgSoft` 的那一拍**不重置平移**（ver -631，Ray：「awake 直接疊在平移後的
         passout 上」）：它是同一張圖的差分、疊上去淡入的 —— 平移是上一拍跑完
         停在那裡的取景，重置等於把畫面「啪」一聲拉回原位，那正是這條要避免的。
         ⚠ 所以 `cgCross` 也要把第二層擺到**同一個** object-position（見那裡）。 */
      cg.style.objectPosition='';                // 同上：回到預設取景
      cg.classList.remove('pan-up','pan-down','pan-v','zoom-in','cg-rush');
      cg.style.transform='';
    }
  };
  if(cg){
    if(cgFaded) fxTimers.push(setTimeout(startMove, CG_FADE_MS+20));
    else startMove();
  }
  persistFaded = cgFaded;   // 這一拍走了黑幕 → renderLine 要等畫面全亮才放人出來
  /* 背景的平移（`bgPan`）。規則與插圖那一套相同：
       · 這一句寫了 bgPan → 重播那個方向（先移除再加，否則不會重新開始）
       · 這一句換了背景   → 清掉（新背景不該繼承舊背景的平移）
       · 其餘             → **不動**，讓它自己跑完
     ⚠ 背景換圖走的是淡入淡出（swapImg，等 onload），所以要**等新圖上去才開始平移** ——
       立刻開始的話動的是還沒換掉的舊背景。 */
  const bgEl=$('storyBg');
  if(bgEl){
    const startBgMove=()=>{
      if(line.bgPan==='up' || line.bgPan==='down'){
        bgEl.classList.remove('pan-up','pan-down');
        void bgEl.offsetWidth;
        bgEl.classList.add(line.bgPan==='up'?'pan-up':'pan-down');
      }else if(line.bgPan===null || bgChanged){
        bgEl.classList.remove('pan-up','pan-down');
      }
    };
    if(bgChanged) fxTimers.push(setTimeout(startBgMove, FADE_MS+40));
    else startBgMove();
  }
}
/* ══ 音效表 ══
   ⚠ **逐支列出實際檔名**，不要用字串拼副檔名 —— 這個資料夾裡 mp3/m4a/wav 都有，
     拼出來的路徑會靜默 404（audio.js 載不到只會 resolve(null)，不報錯）。
   鍵 ＝ 檔名去副檔名、**轉小寫**（查表也轉小寫 → 腳本寫 `se_Fall` 或 `se_fall` 都行）。
   ⚠ 這份清單由 `tools/script_lint.py` 對照 resources/audio/se/ 檢查。 */
const SE_FILES=[
  'se_enemy_saintroar.m4a', 'sturm.m4a', 'se_fall.m4a', 'se_kerberos_gear.m4a',
  'se_kerberos_open.m4a', 'se_kerberos_pop.m4a', 'se_kerberos_steam.m4a',
  'se_kerberos_drop.m4a',                                    // 槍棺落地（旅店那一幕，ver -392）
  'se_lightup.m4a',                                          // 羅賽爾廢城：第四座小祭壇點亮、遠方亮起來（ver -1859，Ray 交件）
  'se_enemy_dagger.m4a?v=608c768c', 'se_dart_fail.m4a',                 // 固定立靶點錯（ver -397）
  /* 船艦戰（ver -423／-425）：蜈蚣的攻擊音、艦砲、船戰用的機槍。 */
  'se_enemy_centipi.m4a', 'se_weapon_sniper.m4a', 'se_weapon_heavygun.m4a?v=35919155',
  'se_enemy_revolver.m4a', 'se_enemy_shot.m4a', 'se_enemy_slash.m4a', 'se_enemy_smack.m4a',
  'se_land.m4a',   // 著岸（ver -744，湖上甲板）
  'se_woodbreak.m4a',   // 舵斷裂的木裂聲（ver -751，Ray 交件；取代暫代的 se_brickcrush）
  'se_windowbreak.m4a', 'se_doorbreak.m4a',   // 薇拉馮德夜襲的破窗（ver -2292，Ray 交 mp3，轉 AAC 96k，原檔進 _originals/audio/se；兩支一起播）
  /* 高跟鞋的腳步（ver -1002，Ray：「蕾娜在說科爾文……副團長之前的 se 用 se_highheels」）。
     ⚠⚠ 它是 **.mp3**（規約是 m4a，§6.6）—— 轉檔時**檔名別改**，改了這一行與
       `tuning.fileGain` 都要跟著動。
     ⚠⚠ **`fileGain` 還沒量**（沒有量測工具在手）：沒有那一列＝增益 1 ＝以母帶的響度播出，
       正是 -441 抓到「跌倒音永遠不出來」的成因。要 Ray 用 `tools/audio_scan.html` 量一次。 */
  'se_highheels.mp3',
  /* ══ Stage8（ver -953）══ 瑪麗亞的廚房與科爾文那一幕。
     ⚠ `se_cooking` 有 **39.7 秒**（一整段煎煮）—— 演出只用前面幾秒，
       所以它走 `SFX.playCue` 的把手收掉，不是 `playSe`（那一支會放到底）。 */
  'se_cooking.m4a', 'se_openletter.m4a', 'se_dooropen.m4a', 'vo_maria_dishdone.m4a',
  /* 摺信聲（ver -2100，Ray：「摺紙音在另一台電腦上，你先接，另一台 git 的時候接上」）——
     ver -2102 進庫（Ray 的 mp3 → m4a 96k），`fileGain` 3.40（audio_scan 量）。 */
  'se_paperfold.m4a',
  /* 返回帝都（ver -2102，Ray 的稿）：`enemy_lowroar`＝低頻魔物咆哮（Ray 交的 mp3；敵人卡 script/enemies.js 也直接引用這一支，
     所以不轉檔改名；返回帝都那一拍 ver -2110 改用 `se_monsterroardeep`）；`se_kidlaughter`＝孩童笑聲（ver -2104 Ray 交 mp3 → m4a 96k，8 秒，當 `amb` 循環、母親那一拍淡出）。 */
  'enemy_lowroar.mp3', 'se_kidlaughter.m4a',
  'se_sneaky.m4a',
  'se_clothes.m4a',
  'se_battlefield.m4a',   // ver -2138：碎片 02 開場黑幕裡由遠到近的戰場聲 —— ⚠ 檔案還沒有（交件用這個檔名），進庫前那幾拍安靜   // ver -2117：碼頭戰，愛里歐現身／撤走的衣擺聲（Ray 交 mp3 → m4a 96k）   // ver -2114：帝都旅店，安雅偷溜出房間（Ray 交 mp3 → m4a 96k，18.8 秒，當 amb）

  'se_villagealarm.m4a',   // 夏爾村警鐘（ver -772，Ray 交件）
  'se_enemy_roardeer.m4a',   // 樹靈鹿主的吼（ver -879，Ray 交件；配變異那一拍的紫炎）
  'se_enemy_sakura.m4a',     // 櫻花狂亂的受擊音（ver -899，鹿主的主動攻擊）
  'se_flight_heartbeat.m4a', 'se_flight_idle_loop.mp3', 'se_flight_sail_loop.mp3',
  'se_flight_seagull.m4a', 'se_flight_train.mp3', 'vo_lunamg.m4a', 'se_punch.m4a',
  'se_pant.m4a',   // 喘息（ver -2335，西泊米夏戰後；Ray 交 mp3 → m4a 96k，原檔在 _originals/audio/se）
  'se_brickcrush.m4a',                                       // 瓦礫崩落（北方泊地教堂，ver -624）
  /* ══ 王座徘徊者那一段（ver -1433，Ray 交辦；-1443 補 `se_dragonbite`）══
     · **`se_dragonbite`**      牠咬下去（蕾娜「啊……」＝吞掉髮飾那一拍，ver -1443 Ray 指定）
     · `se_rockimpact`         落石砸下（蕾娜「小心！要垮了！」與崩瓦聲同一拍）
     · `se_enemy_throneattack` ⚠ **現在沒有人播它** —— -1433 原本掛在「啊……」那一拍，
       -1443 由 Ray 換成 `se_dragonbite`。留著當備用，不要以為它還在用。
     ⚠⚠ 三支都是 **.mp3**（規約是 m4a，§6.6）—— 轉檔時**檔名別改**，
       改了這幾行與 `tuning.fileGain` 都要跟著動。
     ⚠⚠ **`fileGain` 還沒量**：沒有那一列＝增益 1 ＝以母帶的響度播出，
       正是 -441 抓到「跌倒音永遠不出來」的成因。要 Ray 用 `tools/audio_scan.html` 量。 */
  'se_dragonbite.mp3', 'se_enemy_throneattack.mp3', 'se_rockimpact.mp3?v=d2a1f043',
  'se_stomp.m4a', 'se_stomp_far.m4a',   // 帝都第一夜的夢境（ver -1886）
  /* ══ 伊甸古墓・底層（ver -1671，Ray 交件＋交稿）══
     `se_heavycursh` ＝ 牠在入口外面撞擊的悶響（稿上一律「`se_heavycursh` 0.2 秒後
     `se_bricks`」成一組，＝先是撞擊、再是被震落的碎磚）。
     ⚠ 檔案 -1670 那一輪就進庫了，但**沒有人登記進這張表** ⇒ 遊戲根本載不到
       （`script_lint.py` 每一次都在叫）。同 §6.6 的 -433：清單裡沒有的東西，
       排第幾都一樣。
     ⚠⚠ 是 **.mp3**（規約是 m4a，§6.6）—— 轉檔時檔名別改。
     ⚠⚠ **`fileGain` 還沒量** ＝ 增益 1 ＝ 以母帶的響度播出（-441 那個「跌倒音
       永遠不出來」的反面：也可能大得刺耳）。要 Ray 用 `tools/audio_scan.html` 量。 */
  'se_heavycursh.mp3',
  'se_earthquake.m4a',                                       // 地鳴（教堂那一拍的震動，ver -636）
  'se_paniccrowd.mp3',                                       // 人群尖叫（墓地那一幕，ver -664）
  /* 高音版的怪物吼叫（ver -671，Ray：「pitch 高 5 個半音，另存為 se_nightmare_hp」）。
     ⚠ 由 `Se_enemy_Saintroar` 升 5 個半音另存 —— **不是**執行期變調
     （那一套在 ver -649 被 Ray 撤掉了，見 enemy.js 著地音的說明）。 */
  'se_nightmare_hp.m4a',
  /* ⚠ `se_saint_maxburst` 於 ver -641 改名成 `vo_saint_maxburst`，而它**還躺在 `se/`**
     —— 這張表是照 `vo_` 前綴推資料夾的，列進來會指到 `vo/` 而 404。
     它本來就在 `ASSETS.se_luna_mb`（開機那一批照樣預載得到），所以這裡直接不列。 */
  'se_saint_install.m4a', 'se_steps.m4a?v=d271dff8', 'se_stepsbig.m4a?v=c1670181', 'se_ui_click.m4a',   // ver -1871：se_steps 換新（同名覆蓋 ?v=2），舊的那支改名 se_stepsbig（遺蹟內用）
  'se_ginclick.m4a', 'se_tummy.m4a', 'se_metalclip.m4a', 'se_sailorshout.mp3',
  /* stage7・木雅克神殿（ver -922，Ray 交件）：古代機械開門的金屬聲、深處的禍魘咆哮。 */
  'se_metalopen.m4a', 'se_monsterroardeep.m4a',
  /* `se_waterfall`（ver -1413 接線、**-1414 Ray 交了真檔**）——
     交來的是 256 kbps 的 mp3，照 §6.6 轉成 AAC 96k（167→61 KB），
     原檔進 `resources/audio/se/_raw/`（底線開頭＝不會被載入）。
     ⚠ -1413 我程序合成的那支暫代品已走 `tools/recycle.sh` 進回收區。 */
  'se_waterfall.m4a?v=8db65283',
  /* 雪都圖書館（ver -1556，Ray 交件）：蕾娜拍桌／搶回報告。
     交來的是 wav／mp3，照 §6.6 轉成 AAC 96k，原檔走 tools/recycle.sh。 */
  'se_tablepunch.m4a', 'se_snatch.m4a',
  /* 米夏回頭那一拍的壓迫感（ver -1561，Ray 交件）。同上：交來的 mp3 轉 AAC 96k，
     原檔進 `resources/audio/se/_raw/`（底線開頭＝不會被遊戲載入）。 */
  'se_preasure.m4a',
  'se_troops.m4a',   // ver -1732：墓門軍隊圍上（Ray 交 mp3，轉 AAC 96k，原檔進 _originals/audio/se）
  'se_page3.m4a',   // ver -1564：圖書館「喔。這是什麼？」那一拍（Ray 指定）
  'se_ui_kagurabell.m4a', 'se_ui_pageflip.m4a', 'se_ui_sortie.m4a', 'se_walk.m4a',
  'se_weapon_guard.m4a', 'se_weapon_mg_squall.m4a', 'se_weapon_pistol_01.m4a',
  'se_weapon_pistol_02.m4a', 'se_weapon_pistol_03.m4a', 'se_weapon_reload.m4a',
  'se_weapon_shotgun_blast.m4a', 'se_weapon_sniper_falcon.m4a',
  /* ver -1715（Ray 交件 + 交辦）：瀑布的**循環版**（11.8 秒、頭尾無靜音，給節點的 `amb` 用；
     舊的 `se_waterfall` 4.9 秒那一支留給一次性的 `se:` 用）、拔刀／收刀（墓門米夏那一段）。
     原 mp3 在 `se/_raw/`。 */
  'se_waterfall_loop.m4a', 'se_sworddraw.m4a', 'se_swordcease.m4a',   // se_slash 搬去 config 的 ASSETS（ver -2019：戰鬥也要用，asset() 才查得到）
  'se_coins.m4a', 'se_drawknife.m4a',   // ver -1769：Stage 14 聖索菲亞（Ray 交 mp3，轉 AAC 96k，原檔進 se/_raw/）
];
/* 別名：腳本裡慣用的短名 → 實際檔名（去副檔名）。 */
const SE_ALIAS={ se_saintroar:'se_enemy_saintroar', se_mg_squall:'se_weapon_mg_squall',
                 se_reload:'se_weapon_reload',
                 /* Ray 於 ver -508 把 se_lunaMG 改名 vo_lunaMG（檔案已歸位 vo/，ver -566）——
                    腳本照舊寫 se_lunaMG，這裡接住（稿子不必回頭改）。 */
                 se_lunamg:'vo_lunamg' };
/* vo_ 開頭的檔住在 vo/（§6.6 的命名規約），其餘住 se/ —— 路徑由檔名推，只有這一處。 */
const SE_SRC=(()=>{ const m={};
  for(const f of SE_FILES) m[f.replace(/\.[^.]+$/,'').toLowerCase()]=
    'resources/audio/'+(/^vo_/i.test(f)?'vo/':'se/')+f;
  return m; })();
/* ══⚠⚠ **音效名 → 檔案：兩張登記表都要查**（ver -1003，Ray：「hp+40 的 se_healing
   沒出來」）══ 這個專案的音效登記在**兩個地方**：
     · `SE_FILES`（這一支上面那張）＝劇情層自己用的那 20 幾支，沒有 ASSETS 鍵
     · `config.js` 的 `ASSETS`＝全遊戲共用的（`se_healing`／`se_buy`／武器音…）
   `playSe` 以前只查前者，所以拿 ASSETS 那一族的名字來叫**靜靜不播**
   （只印一行 console）—— 回復音就是這樣掉的。
   ⚠⚠ 修在**這一支**、不要把檔名抄一份進 `SE_FILES`（鐵律 7：那會變成同一個檔案
     兩張表，改檔名只改得到一邊 —— 上面那段註解警告的正是反方向的同一件事）。
   ⚠ 增益不受影響：`fileGain` 的鑰匙是**檔名**，兩條路拿到的都是同一個路徑字串。 */
/* ⚠ ver -1297 起**匯出**：`town.loadSpec` 要把城上的 `se:[…]`（寫的是名字）
   換成路徑餵給 `loadScene`。不要在別處再寫一份解析（鐵律 7）——
   這一支比名字查表多兩層退路（`SE_ALIAS`、ASSETS 的鍵）。 */
export function seSrc(n){ const k=String(n||'').toLowerCase();
  return SE_SRC[k] || SE_SRC[SE_ALIAS[k]] || asset(n) || asset(SE_ALIAS[k]) || null; }
/* ⚠⚠ **劇情用的音效要一起進開機預載**（ver -433，Ray：「為什麼不能把 se 放在預載
   第一位？se 永遠都出不來，一開始的 step 跟 fall 在手機從來沒播過」）。
   ⚠ 真正的原因**不是順序**：`main.js` 的開機批次是從 `ASSETS` 掃出來的，而
     `se_steps` / `se_Fall` 這 20 幾支**根本不在 `ASSETS` 裡**（它們只登記在這裡的
     `SE_FILES`）—— 所以那一批從頭到尾就沒有它們，排第一也沒用。
     它們原本只在 `story.preloadStory` 那一道門才抓，慢網下第一次演到就來不及
     （`LATE_PLAY_MS` 1.5 秒沒等到就乾脆不播）。
   ⚠ **不要把它們抄一份進 `ASSETS`**（鐵律 7）：那會變成兩張表，改檔名只改得到一邊。
     開機那邊 import 這一支，兩邊永遠一致。 */
export function seSources(){ return Object.keys(SE_SRC).map(k=>SE_SRC[k]); }
/* ⚠ 沒解碼完就退回 `HTMLAudio`（ver -354）。`SFX.play` 走 Web Audio，buffer 沒好時
   它只會「限時補播」，超過 1.5 秒就乾脆不播 —— 手機上開場那兩支就是這樣消失的。
   `new Audio(src).play()` 是串流，馬上就能出聲；而且這一下是**使用者點擊**推進的，
   還在手勢的同步區間裡，iOS 不會擋。
   ⚠ 只當退路：Web Audio 那條有匯流 limiter 與音量分層，能走就走那條。 */
function playSeFallback(src, gain){
  /* ⚠ 退路也要吃逐支增益（ver -441），不然「解碼好了」與「還沒好」是兩個響度。
     ⚠ HTMLAudio 的 volume 只能 0~1，而增益可以大於 1 —— 夾住就是了：
       這條路本來就是「先出聲比較重要」的權宜之計。
     ⚠ 這裡不乘 master 與分軌音量：那兩個在 Web Audio 匯流上，HTMLAudio 走不到。
       近似值比沒有聲音好，但**別把它當成正規路徑**。 */
  if(SFX.isSilent && SFX.isSilent()) return;   // 靜音（ver -1808：iOS 上 volume 無效，這條退路要自己閃）
  try{ const a=new Audio(src); a.volume=Math.max(0, Math.min(1, (gain==null?0.9:gain)));
       const p=a.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){}
}
/* ⚠ `export`（ver -429）：戰鬥內的對白（`modules/tutorial.js`）也要放音效，而
   **音效名 → 檔案的那張表只有這裡一份**（`SE_FILES`／`SE_ALIAS`，鐵律 7）。
   抄一份到 tutorial 去必然走鐘（改了檔名只改得到一邊）。 */
/* ══⚠⚠⚠ **場景環境音：一支在放、一支在收**（ver -1568，Ray：「waterfall 在場景內
     要一直 loop」）══
   `playAmb(name)` ＝**換成**這一支（傳 null／空 ＝停）。它是**持續狀態**，
   所以整個專案只有這一對在動它（鐵律 8）——`stopAmb()` 是那個「誰收它」的答案。
   ⚠⚠ 同名再叫一次**不重播**：走一步到隔壁格、對白推一句，都會再經過
     `enter()` —— 每次都重播就是每走一步瀑布就重新「嘩」一聲。
   ⚠ 走 `seSrc`＋`fileGain`（與 `playSe` 同一張表、同一份增益，鐵律 7）。
   ⚠ 它是 SE 那一軌不是 BGM（§6.6：環境音與音樂是**堆疊**，不是輪播）——
     所以它不會把城鎮的曲子擠掉，兩者同時響是對的。 */
let _amb=null, _ambName=null;
/* ══⚠⚠ **`ambStop:<ms>` ＝這一拍起的環境音只放 N 毫秒就淡出**（ver -1734，Ray：「米夏的『撤收』
   音效走的也是 troop，三秒就淡出」）══ 計時器是**跨句的狀態**（§6.5 的 -638：不進 `fxTimers`，
   推一句不會被清掉），擁有者與 `_amb` 同一對：換成別支／明寫 `amb:null`／`stopAmb()` 都把它取消。
   淡出走 `_amb.stop(AMB_STOP_FADE)`（playLoop 的把手），不是硬切。 */
let _ambTimer=null;
const AMB_STOP_FADE = 800;
function ambStopAfter(ms){
  if(_ambTimer){ clearTimeout(_ambTimer); _ambTimer=null; }
  if(!_amb || !(ms>0)) return;
  _ambTimer = setTimeout(()=>{ _ambTimer=null; stopAmb(AMB_STOP_FADE); }, ms);
}
/* ⚠⚠ **不做淡入淡出**（ver -1570，Ray：「waterfall loop 時直接無縫連播不要淡入淡出」）：
   `stop(0)` ＝立刻切。循環本身走 BufferSource 的 `loop`（樣本級接回開頭，
   中間一格都不會少）—— 真正會聽到接縫的是**音檔自己的頭尾**，那是素材的事，
   不是這裡加淡出補得掉的（加了只會變成「每一圈都淡一次」，更明顯）。
   ⚠ 留一個很短的預設（60ms）只為了避開 `stop()` 那一聲「喀」（audio.js 的註解）。 */
export function stopAmb(ms){
  if(_ambTimer){ clearTimeout(_ambTimer); _ambTimer=null; }
  if(_ambDuckT){ clearTimeout(_ambDuckT); _ambDuckT=null; }
  if(_amb){ try{ _amb.stop(ms==null?60:ms); }catch(_){} }
  _amb=null; _ambName=null;
}
/* `vol`（ver -2102，Ray：「荒草風聲 se_sturm 小聲播放」）＝乘在 fileGain 上（同 `se` 的 `vol`），腳本寫 `ambVol:0.4`。
   `opts`（ver -2140，碎片 02 的戰場聲：「由遠到近，五秒後壓低變成背景音，直到打完第一場」）：
     · `swell:<ms>`            ＝開頭由小漸大（腳本 `ambSwell`）
     · `duck:{ at, vol, ms }`  ＝`at` 毫秒後在 `ms`（預設 1500）內降到 `vol` 倍（腳本 `ambDuck`），之後照這個音量循環 */
let _ambDuckT=null;
export function playAmb(name, vol, opts){
  const n = name || null;
  if(n === _ambName) return;            // 同一支還在響 ⇒ 什麼都不做
  stopAmb(60);
  if(!n) return;
  const src = seSrc(n);
  if(!src){ console.info('[story] 沒有這個環境音：', n); return; }
  const o=opts||{};
  try{ _amb = SFX.playLoop(src, fileGain(src)*(vol>0?vol:1), o.swell ? { from:0.12, ms:o.swell } : null); _ambName = n; }catch(_){ _amb=null; _ambName=null; }
  if(_amb && o.duck && o.duck.at>0){
    const h=_amb, to=(o.duck.vol!=null ? o.duck.vol : 0.3), d=Math.max(0.05,(o.duck.ms||1500)/1000);
    _ambDuckT=setTimeout(()=>{ _ambDuckT=null; try{ if(!h.gain||!h.ctx) return;
      const t=h.ctx.currentTime, g=h.gain.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value,t);
      g.linearRampToValueAtTime(Math.max(0.0001, g.value*to), t+d); }catch(_){} }, o.duck.at);
  }
}
/* ══⚠⚠⚠ **崩塌音 ⇒ 演出區最前景揚煙**（ver -1639，Ray：「只要播 se_brickcrush 或
   se_rockimpact 演出畫面就給揚煙特效在最前景」）══════════════════════════════
   ⚠⚠⚠ **規矩掛在「音效播出去」那一點，不是掛在腳本上**（鐵律 8）：
     那兩支音現在散在墓主登場戲、北方泊地教堂、貝利薩爾…逐拍去寫 `dust:true`
     就是一份**會過期的清單** —— 日後誰再寫一拍崩塌音，煙就漏了，而且不會報錯。
     掛在 `playSe` 的唯一入口，**播就有**。
   ⚠ 只認這兩支（`DUST_SE`）：別的音不要順手掛進來 —— 那會變成「哪些音有煙」
     的第二份真相。要多一支就加進這一組。
   ⚠ 純程式繪製（一叢半透明的土灰圓斑往上飄），不用素材。 */
const DUST_SE = { se_brickcrush:1, se_rockimpact:1, se_heavycursh:1 };
const DUST_MS = 2200;
const DUST_CAP = 120;        // 同時在場的落塵上限（見 dustPlume 尾端）
/* ══⚠⚠ **`dir:'top'` ＝從上面掉下來**（ver -1671，Ray 的古墓底層稿：「特效**上方**煙塵」）══
   ⚠⚠⚠ **方向是「那一拍」的性質，不是那一支音的性質** —— 同一支 `se_rockimpact`
     在這一段裡**兩種都出現**（牠在外面撞 ⇒ 上方落塵；最後打穿外壁 ⇒ 下方揚塵），
     所以不可以做成 `DUST_SE` 的一格（那會變成「一支音只有一個方向」）。
   ⚠⚠ 但「播就有煙」那一條**沒有被推翻**（-1639）：方向是**可選的覆寫**，
     腳本寫 `se:[{n:'…', dust:'top'}]`；**不寫就是原本那一版（往上揚）**
     —— 漏寫的下場是「方向不對」而不是「沒有煙」（鐵律 13：安全的那一側是預設）。 */
export function dustPlume(dir){
  const host=$('storyDust'); if(!host) return;
  /* ⚠⚠⚠ **插圖播放中不揚煙**（ver -1672，Ray：「插圖時不要有煙霧特效」）——
     插圖是**另一個鏡頭**：煙是演出區那個場景的東西，蓋上插圖之後它就不在畫面裡了，
     飄在插圖前面讀起來是「畫面髒了」不是「那邊在崩」。
     ⚠ 判定收在**這一支**（鐵律 8）：`quakeHold` 跨句、而插圖是逐拍蓋上來的 ——
       寫在腳本上等於每一個插圖拍都要記得關一次、回來再開一次，漏一拍就露餡。 */
  { const cg=$('storyCg'); if(cg && cg.classList.contains('on')) return; }
  const top = (dir === 'top');
  const n = 16;
  for(let i=0;i<n;i++){
    const el=document.createElement('i');
    el.className = top ? 'dustpuff top' : 'dustpuff';
    /* 起點沿著演出區底緣散開（崩塌是從下面揚起來的）；`top` 則沿上緣。 */
    el.style.setProperty('--x',  (4 + Math.random()*92).toFixed(1)+'%');
    el.style.setProperty('--sz', (54 + Math.random()*120).toFixed(0)+'px');
    el.style.setProperty('--dx', (Math.random()*80-40).toFixed(0)+'px');
    el.style.setProperty('--dy', top ? (104 + Math.random()*196).toFixed(0)+'px'
                                     : (-90 - Math.random()*170).toFixed(0)+'px');
    el.style.setProperty('--d',  (Math.random()*420).toFixed(0)+'ms');
    el.style.setProperty('--t',  (1200 + Math.random()*900).toFixed(0)+'ms');
    /* ⚠⚠⚠ **每一顆自己收**（ver -1672 修）—— 以前是「整個 host 在最後一次呼叫的
       2.2 秒後清空」，那個共用計時器**每呼叫一次就被往後推**：
       `quakeHold` 每 0.5~0.9 秒放一組（兩支音都在 `DUST_SE` ⇒ 32 顆），
       於是它**永遠不會到期** ⇒ 節點無限長。實測那一段跑到一半就 **2624 個**，
       佔全頁節點的 83%，而且每秒還在 +45 —— 手機上這就是發燙與掉幀（鐵律 12），
       **畫面上完全看不出來**。
       ⚠ 動畫跑完就 remove；另外掛一個**保底**的 timeout：分頁在背景、或使用者開了
         `prefers-reduced-motion` 時 `animationend` 不一定會來。 */
    el.addEventListener('animationend', ()=>el.remove(), { once:true });
    setTimeout(()=>el.remove(), DUST_MS);
    host.appendChild(el);
  }
  /* ⚠ 上限（保險）：真的同時堆超過這個數就先砍最舊的 ——
     `quakeHold` 的穩態約 32×(2.2/0.7) ≈ 100，所以正常不會碰到它；
     它擋的是「日後有人把間隔調更密」那一種。 */
  while(host.childElementCount > DUST_CAP) host.removeChild(host.firstElementChild);
}
export function stopDust(){ const h=$('storyDust'); if(h) h.innerHTML=''; }   // ⚠ 逐顆自己收之後，這裡不再需要清共用計時器（-1672）
/* ══⚠⚠ **一支音可以帶 `vol` 與 `dust`**（ver -1671）══
   · `vol` ＝**乘在那一支的 `fileGain` 上**（Ray 的古墓稿：「用 sturm 小聲播」＝原響度 40%）。
     ⚠⚠ 乘的是拉平後的增益，不是取代它 —— `fileGain` 是「這一支拉到目標響度要多少」
       （§6.6 的逐支拉平），拿一個絕對值蓋掉它就等於把那一支排除在響度系統外。
     ⚠ 它是**這一拍**的演出，不是那一支音的性質 ⇒ 寫在腳本、不寫進 `tuning.fileGain`。
   · `dust` ＝ 揚煙的方向（見 `dustPlume`）。
   腳本寫法：`se:[{ n:'sturm', vol:0.4 }, { n:'se_rockimpact', dust:'top', delay:200 }]` */
/* ══⚠⚠ **不准疊自己**（ver -1684，Ray：「brickcrush 播完之前不可再播 brickcrush」）══
   一支還在響的時候再播一次，兩份同一個波形疊起來只會變成一團糊掉的噪音
   （崩塌音尤其明顯：它本來就是寬頻的）。
   ⚠⚠ 收在 `playSe` **這唯一的入口**（鐵律 8）：`quakeHold` 的間隔、那一拍四連的
     `delay`、日後任何一處寫到它，全部自動吃到 —— 不要在各個呼叫端各自算間隔，
     那就是一份會過期的清單。
   ⚠ 長度**問音檔**（`SFX.duration`），不要寫死秒數（§6.5.5 的 -433：真相在音檔身上）。
     拿不到（還沒解碼）就退回 800ms 的保守值。
   ⚠ 這張表只放「疊起來會糊」的那幾支；槍聲那一族本來就該疊。 */
const NO_OVERLAP = { se_brickcrush:1 };
const _seBusyUntil = Object.create(null);
export function playSe(spec){
  const one=(n,delay,opt)=>{ const src=seSrc(n);
    if(!src){ const tag='se/'+n;
      if(!missingExpr.has(tag)){ missingExpr.add(tag); console.info('[story] 沒有這個音效：', n); }
      return; }
    /* ⚠⚠ **增益要帶**（ver -441）：以前這裡是 `SFX.play(src)`＝增益 1，
       而這一批（`SE_FILES`）沒有 ASSETS 鍵、拿不到舊的 `sfxGain` ——
       於是整批以母帶的響度播出。實測 `se_steps` −32 LUFS、`se_walk` −34，
       比拉平後的目標低了 12~14 dB ＝ **在手機上根本聽不見**
       （Ray：「跌倒音跟跑步音永遠不出來」，一直被當成預載沒趕上）。
       ⚠ `fileGain` 的鑰匙是檔名，所以路徑丟進去就有值（鐵律 7）。 */
    const v = (opt && opt.vol!=null) ? +opt.vol : 1;
    const g=fileGain(src) * (isFinite(v) ? v : 1);
    const go=()=>{
      /* 不准疊自己（見 NO_OVERLAP）：上一發還沒播完就整個跳過這一次 ——
         **連揚煙也跳過**，那一下本來就沒有發生。 */
      if(NO_OVERLAP[n]){
        const now=Date.now();
        /* `force:true` ＝這一拍**一定要響**（ver -1703，Ray：「沒有淨化反應那一拍要播
           se_brickcrush」）—— 前一發（戰鬥收尾的倒地震動）常常還沒播完，被這條擋掉。 */
        if(!(opt && opt.force) && (_seBusyUntil[n]||0) > now) return;
        let d=0; try{ d=(SFX.duration && SFX.duration(src))||0; }catch(_){}
        _seBusyUntil[n] = now + (d>0 ? d*1000 : 800);
      }
      /* `swell:<ms>`（ver -2140，Ray：「se_battlefield 由遠到近」）＝**只播一次**、音量從 `swellFrom`（預設 0.12）漸大到正常。 */
      /* `stopAfter:<ms>`（ver -2140，Ray：「只播一次，五秒後淡出掉」）＝播到那一刻就淡掉（800ms），不必等整支播完。 */
      if(opt && (opt.swell || opt.stopAfter)){ try{
        const h=SFX.playCue(src, g, opt.swell ? { from: opt.swellFrom!=null ? opt.swellFrom : 0.12, ms: opt.swell } : null);
        if(opt.stopAfter) setTimeout(()=>{ try{ h.stop(800); }catch(_){} }, opt.stopAfter); }catch(_){} }
      else try{ if(SFX.ready && !SFX.ready(src)) playSeFallback(src, g); else SFX.play(src, g); }catch(_){} 
                   if(DUST_SE[n]) dustPlume(opt && opt.dust); };   // 崩塌音 ⇒ 揚煙（ver -1639，見上）
    if(delay>0) setTimeout(go, delay); else go(); };
  if(!spec) return;
  if(Array.isArray(spec)) spec.forEach(x=> typeof x==='string' ? one(x,0,null) : one(x.n, x.delay||0, x));
  else if(typeof spec === 'object') one(spec.n, spec.delay||0, spec);
  else one(spec, 0, null);
}
/* ══ 同拍疊播、跟著主音收（ver -508，Ray：「se_metalclip 應該播這個才對，跟 gear
   一起，但是 se_metalclip 停了 gear 就要停」）══
   `main` 照常播；`follow` 用**可中止的 cue** 疊上去，主音的長度一到就把 cue 淡掉
   （同 Kerberos 之門收齒輪的作法：齒輪素材 6.9 秒，不收會自己響完）。
   長度問 `SFX.duration`（鐵律 7：真相在音檔身上）；還沒解碼就退 1.5 秒。 */
export function playSePair(main, follow){
  playSe(main);
  const fsrc=seSrc(follow);
  if(!fsrc){ playSe(follow); return; }
  let cue=null;
  try{ cue=SFX.playCue(fsrc, fileGain(fsrc)); }catch(_){ playSe(follow); return; }
  const ms=(SFX.duration && SFX.duration(seSrc(main))) || 1500;
  setTimeout(()=>{ try{ cue.fade(120); }catch(_){} }, ms);
}
/* 槍擊：**機關槍掃射**（Ray 指定）——沿著一條斜線由一端掃到另一端，火花大、
   持續兩秒。⚠ 不是「隨機灑點」：隨機讀起來是一片斑點，沿線推進才讀得出
   「掃過去」。線的角度每次隨機一點，不要每次都同一條。 */
/* 一次性演出的計時器（掃射的每一發、抖動的收尾）。
   ⚠ 要能**中途收掉**：玩家可以在演出跑完之前就點掉這一拍，殘留的抖動會跟著
     蓋到下一句上 —— 在會抖的畫面上讀字很難受。renderLine 一開頭就收一次。 */
let fxTimers = [];
function stopFx(){
  fxTimers.forEach(clearTimeout); fxTimers=[];
  const box=$('storyFx'); if(box) box.innerHTML='';
  const st=$('storyStage');
  /* ⚠⚠ **持續抖不受 `stopFx` 管**（ver -638）：它是跨句的狀態（見 `shakeHold`），
     而 `stopFx` 是「上一句的一次性演出收掉」—— 每推一句就把它收掉的話，
     Ray 要的「點擊推進對話也要繼續」就永遠做不到。 */
  if(st && !sustainShake){ clearTimeout(st.__shakeT); st.classList.remove('shake','hold'); }
}
function fireHits(ms){
  const box=$('storyFx'); if(!box) return;
  box.innerHTML='';
  const W=box.clientWidth||360, H=box.clientHeight||640;
  const N=96;                                  // 兩秒內的發數（約 48 發/秒；Ray：「大量密集」）
  /* 掃射線：由左下往右上或反向，落在畫面中上段（插圖裡聖徒的位置）。 */
  const dir=Math.random()<0.5?1:-1;
  const x0=dir>0?W*0.14:W*0.86, x1=dir>0?W*0.86:W*0.14;
  const y0=H*0.60, y1=H*0.18;
  for(let i=0;i<N;i++){
    fxTimers.push(setTimeout(()=>{
      const u=i/(N-1);
      const d2=document.createElement('div'); d2.className='story-hit';
      /* 沿線推進，再加一點抖動 —— 完全在線上會像雷射，不像掃射。 */
      d2.style.left=Math.round(x0+(x1-x0)*u + (Math.random()-0.5)*W*0.13)+'px';
      d2.style.top =Math.round(y0+(y1-y0)*u + (Math.random()-0.5)*H*0.10)+'px';
      const sz=1.0+Math.random()*1.3;            // 火花大小有差才有能量感（Ray：「火花大一點」）
      d2.style.transform='scale('+sz.toFixed(2)+')';
      box.appendChild(d2);
      fxTimers.push(setTimeout(()=>d2.remove(), 320));
    }, Math.round(ms*i/N)));
  }
}
const GUNFIRE_MS = 2000;        // 掃射演出長度（Ray 指定：視覺持續兩秒）
/* ══ 一次性紫炎（ver -877，Ray：「帶個一次性的紫炎特效把圖換成夢魘鹿主」）══
   撒在**中景（鹿主）站的那一塊**：紫紅色火舌自下而上竄、中央一記紫閃 ——
   蓋住 cgBack 的 swapImg 淡入交換，讀起來是「火裡換了一隻」。
   樣式在 style.css 的 .fx-pflame*；粒子逐顆隨機（同淨化星芒的作法）。 */
function purpleFlame(){
  const box=$('storyFx'); if(!box) return;
  const flash=document.createElement('div');
  flash.className='fx-pflash';
  box.appendChild(flash);
  setTimeout(()=>flash.remove(), 900);
  const N=18;
  for(let i=0;i<N;i++){
    const f=document.createElement('i');
    f.className='fx-pflame';
    f.style.left=(28+Math.random()*44)+'%';
    f.style.bottom=(2+Math.random()*18)+'%';
    f.style.setProperty('--dx', ((Math.random()*2-1)*30).toFixed(0)+'px');
    f.style.setProperty('--h',  (90+Math.random()*160).toFixed(0)+'px');
    f.style.setProperty('--sc', (0.6+Math.random()*0.9).toFixed(2));
    f.style.animationDelay=(Math.random()*260|0)+'ms';
    box.appendChild(f);
    fxTimers.push(setTimeout(()=>f.remove(), 1500));
  }
}
/* ══⚠⚠ 安雅的**感應演出**（ver -923，Ray 的 stage7 稿：「安雅感應動畫。
   （飛行畫面的搜索動畫整套）／白光隨光圈快速淡入／白光淡出」）══
   飛行頁那一套的三件事：**心跳 → 由胸針放出的光圈掃滿全景 → 白光**。
   ⚠ 這裡是**劇情層的版本**：飛行頁的立繪畫在 canvas 上（要被面板蓋住），
     劇情層沒有那個需求 —— 立繪由腳本自己用 `portrait` 擺（稿上就是「立繪撤出」
     之後才放安雅），這一支只負責光圈與白光。
   ⚠ 光圈的配方**與飛行頁同一份**（`.sense-ring` 的漸層與 1.15s 曲線）——
     兩邊各一份 CSS 是既有的跨頁慣例（§6.10），改一邊要改另一邊。
   ⚠ 白光「隨光圈」＝同一拍發，不是等光圈跑完（Ray 的稿：「白光隨光圈快速淡入」）。 */
/* ══⚠⚠ 第四拍的白光（`#storySenseBurst`）════════════════════════════════
   Ray（ver -1185）：「第四拍白光從她手中圓型擴散到全畫面，用首頁讀取頁那個效果，
   然後再淡入到下一個畫面」。
   ⚠⚠ 它是**跨句的層**（§6.5：跨句的演出要另開一個欄位，不要沿用一次性的那個）
     —— 換背景那一拍要藏在白裡，所以它的計時器**不進 `fxTimers`**（那一組每推一句
     就被 `stopFx` 清掉，連 `#storyFx` 整層一起清）。
   ⚠⚠ 出口清單（鐵律 8，全部走 `stopSenseBurst()`）：換場（`playScene`）／
     離場（`close`）／換畫面（`clearStageLeftovers`）。它是會蓋滿畫面的層，
     留著就是「整個場景區一片白、而且沒有任何錯誤訊息」（-903 那條規矩的白色版）。 */
let senseBurstT=[];
function stopSenseBurst(){
  senseBurstT.forEach(clearTimeout); senseBurstT=[];
  const el=$('storySenseBurst');
  if(el){ el.className=''; el.innerHTML=''; }
}
/* ══⚠⚠⚠ **照搬飛行頁的探索動畫**（ver -1185，Ray 說了三次）══════════════
   > Ray：「照搬探索動畫就好了啊」「她要一邊淡入一邊縮小一邊脈動」
   下面這一組取景／透明度的數字**全部是 `flight/index.html` 的原值**
   （`SENSE_FIT`／`SENSE_BROOCH`／`SENSE_ALPHA0/1`／`SENSE_HOLD_MS`／`SENSE_GHOST_*`）
   —— 兩個 document 各存一份是 §6.10 的既有慣例，**改一邊要改另一邊**
   （鐵律 7 的但書，兩邊註解互指）。
   ⚠⚠ 這一版**推翻 -928／-966**（「不縮放、不半透、`cover` 佔滿上方」）：那兩版是
     「把探索的 CI 搬過來、但另外重做一套演出」，而 Ray 要的是**同一段演出**
     （淡入 ＋ 一路縮小 ＋ 踩著心跳脈動）。
   ⚠ 與飛行頁的差別只有兩件事，都是 Ray 這一輪明講的：
     ① **第四拍放的是白光**（從她手中擴散，開機那一頁的聖光），不是藍光圈收尾；
     ② 這裡沒有舵輪，所以 `floorY` 就是場景區的高。 */
const SENSE_FIT={ s0:1.604, s1:1.021, bx0:0.470, bx1:0.486,
                  by0:0.414, by1:0.429, w0:1.10, w1:1.005 };
const SENSE_BROOCH={ x:0.4934, y:0.3864 };     // 胸針＝縮放與脈動的錨點
const SENSE_HAND=[0.529, 0.548];               // 手＝白光的圓心（Ray：「從她手中」）
const SENSE_ALPHA0=0.72, SENSE_ALPHA1=0.26;    // 透明度緩降
const SENSE_HOLD_MS=3560;                      // 縮小走完（＝第四拍 − 380ms，同飛行頁）
/* k=0..1 → 這一刻的尺寸與左上角（與飛行頁的 `senseGeom` 同一條式子）。 */
function senseGeom(k,w,h){
  const F=SENSE_FIT, L=(a,b)=>a+(b-a)*k;
  const S=Math.max(h*L(F.s0,F.s1), w*L(F.w0,F.w1));
  return { S, left:w*L(F.bx0,F.bx1)-SENSE_BROOCH.x*S,
               top: h*L(F.by0,F.by1)-SENSE_BROOCH.y*S };
}
/* ══⚠⚠⚠ 拍子表 ＝ **心跳音檔上那四下的時刻**（ver -1185，Ray：「拍子要對」
   「照搬探索動畫就好了啊」）════════════════════════════════════════════
   `se_flight_heartbeat`（5.0s）的四下心跳落在 0.45／1.61／2.78／3.94 秒。
   ⚠⚠ **這一份與 `flight/index.html` 的 `SENSE_BEATS` 是同一組數字**（那邊是秒、
     這邊是毫秒）—— 兩個 document，各存一份是 §6.10 的既有慣例，
     **改一邊要改另一邊**（鐵律 7 的但書，兩邊註解互指）。
   ⚠ 拍子不是「每 620ms 一下」那種湊出來的整數：它是**那支音檔**的節奏，
     自己訂一組必然與聽到的心跳錯開 —— 那就是 Ray 說的「拍子不對」。
   前三下＝脈動（半透明殘影放大消失），**第四下＝白光從她手中擴散**（同一瞬）。 */
const SENSE_BEATS=[450, 1610, 2780, 3940];
/* 一閃而過的 CI（`fx:'stare'`，ver -1559）活多久 —— **這裡是唯一的那一個數字**
   （ver -1658）：殘影的收尾與 `noSkip` 的保護期都讀它（鐵律 7）。 */
const STARE_MS = 4500;   // ver -1806 ×3（Ray：「米夏眼部 CI 太短」）；CSS 的 `storyStare` 4.2s 同步改，兩邊互指
/* ⚠⚠ 白光**第三拍就開始跑**（ver -1185，Ray：「光圈速快一點，第三拍脈動就可以
   開始跑了」）—— 原本排在第四拍（3.94s），整段拖到 8 秒才收。
   climax 的殘影（`amp 2.2`）也跟著移到第三拍：它與白光**必須同一瞬**。 */
const SENSE_CLIMAX=2;
/* ⚠ 同一張圖兩邊共用（飛行頁 canvas／這裡 DOM）—— 路徑帶 `?v=2`：Ray 換過圖，
   不掛 cache-buster 會拿到舊的那一份（§5）。 */
const SENSE_CI_SRC='resources/partner/anya_ci_search.webp?v=f9fd5aa6';
const SENSE_BURST_AT=SENSE_BEATS[SENSE_CLIMAX];
/* ⚠ `HOLD` 要**撐過換背景那一拍**：那一拍在 4400ms 起跑（`town.js` 的 `auto`），
   `swapImg` 再淡 220ms —— 所以白光最早只能在 2780+2000＝4780ms 才開始淡，
   不然玩家會看到背景在半透的白底下換過去。
   ⚠ 擴散 1.5s（Ray：「光圈速快一點」）。秒數與 `style.css` 的 `.sb-glow`
   transition 是同一個數字（鐵律 7 的但書，兩邊註解互指）。 */
const SENSE_BURST_GROW=1500, SENSE_BURST_HOLD=2000;
/* 「她的手」在容器裡的座標。⚠ 取 **k=1**（第四拍那一刻她已經縮到定位）——
   白光的圓心要與那一刻畫面上的手對得起來（鐵律 7：只有這一支在算）。 */
function senseHandAt(w,h){
  const g=senseGeom(1,w,h);
  return [ g.left+SENSE_HAND[0]*g.S, g.top+SENSE_HAND[1]*g.S ];
}
function senseBurst(){
  const el=$('storySenseBurst'), box=$('storyFx'); if(!el||!box) return;
  const w=box.clientWidth||360, h=box.clientHeight||420;
  const [hx,hy]=senseHandAt(w,h);
  /* 起手是她手中的一小團光；要放到多大＝「圓心到最遠角 ×2」，
     再除以 0.30（光暈的實心區只到半徑的 30%）—— 與開機那一頁同一條式子。 */
  const d0=Math.max(44, Math.min(w,h)*0.13);
  const need=2*Math.hypot(Math.max(hx,w-hx), Math.max(hy,h-hy));
  el.innerHTML='<i class="sb-glow"></i>';
  const g=el.firstChild;
  g.style.left=hx+'px'; g.style.top=hy+'px';
  g.style.width=d0+'px'; g.style.height=d0+'px';
  /* ⚠ **不加餘裕**（-1185 的第一版乘了 1.25）：那等於把終點推遠、前段跑得更快，
     擴散的過程反而被吃掉。與開機那一頁同一條式子就好。 */
  el.style.setProperty('--sb-scale', (need/d0/0.30).toFixed(2));
  /* ⚠⚠⚠ **要先逼一次排版，起點才算得出來**（-1185 實測，查了三輪）：
     這一層平常是 `display:none`，`display:none → block` 的同一拍就加 `.grow` 的話，
     瀏覽器**從來沒有算過起始的 transform**，於是整段 transition 被跳過 ——
     畫面上是「瞬間全白」，而且沒有任何錯誤訊息（我連調兩次曲線都沒用，
     因為根本沒有在跑）。`void offsetWidth` 就是 `story.veil` 那條同樣的理由。
     ⚠ `requestAnimationFrame` **不夠**：它排在同一幀的樣式計算之前。 */
  el.className='on';
  void el.offsetWidth;
  el.classList.add('grow');
  senseBurstT.push(setTimeout(()=>el.classList.add('fade'), SENSE_BURST_HOLD));
  senseBurstT.push(setTimeout(stopSenseBurst, SENSE_BURST_HOLD+1200));
}
/* ══⚠⚠⚠ **感應演出自己清場**（ver -1540，Ray：「鏡湖感應動畫後沒有清到立繪跟 CI」）══
   這一段是**鋪滿場景區的 CI**（安雅那張半透明的搜索圖 ＋ 壓暗層 ＋ 第四拍的白光），
   台上有人就是「立繪疊在 CI 上」，而且**那不只是難看**：

   · §6.5 的 -628 規矩是「**台上有人的無台詞拍要點擊才推進**」——
     於是那一拍的 `auto` **整個失效**，劇情停在那裡等玩家點；
   · 而 `#storyFx` 是**下一句的 `stopFx()`** 才清的 ⇒ 沒人點就沒有下一句
     ⇒ 半透明的安雅與壓暗層**一直留在畫面上**。
   ⚠⚠ 兩個症狀（立繪沒清、CI 沒清）**是同一個原因**：沒有清場。

   ⚠⚠⚠ 為什麼收在這裡而不是寫在腳本：清場本來就是這段演出的一部分，而它先前
     **被寫成一份清單** —— 三個呼叫端各自寫 `hide:['SORANA','RENNA','NOUVELLE','ANYA']`
     （石製遺蹟、木雅克、貝利薩爾），**第四個（鏡湖石碑林）忘了寫，而且不會報錯**。
     那正是鐵律 8／10 講的「『每次 X 都要 Y』寫成清單＝沒有實作」。
     ⇒ **規矩改成一道門：任何 `fx:'sense'` 的拍子，台上一律清空。**
   ⚠ 三個呼叫端的 `hide:[…]` **留著不刪**：它是冪等的，而且讀起來就是那一拍的舞台指示
     （同 `story.clearCast()` 留在呼叫端的理由）。
   ⚠ 時序與 `line.hide` 那一段**完全一樣**：`fireOneShot` 就排在 `hide` 的前幾行，
     兩者都在 `reveal()` 之前 —— 所以既有那三段的行為一個字都沒變。
   ⚠ `shown[id].show=false` 要一起做（抄 `hide` 那一段）：只清槽的話，那個人下一次
     說話時 `prev` 還停在「她站著」，狀態與畫面對不起來。 */
function senseClearCast(){
  for(const s of ['L','R']){
    const id=slot[s]; if(!id) continue;
    if(shown[id]) shown[id].show=false;
    leaveSlot(s);
  }
}
function senseFx(dud){
  const box=$('storyFx'); if(!box) return;
  senseClearCast();
  playSe('se_flight_heartbeat');
  const w=box.clientWidth||360, h=box.clientHeight||420;
  const g0=senseGeom(0,w,h), g1=senseGeom(1,w,h);
  /* 背景壓暗（飛行頁那一層 `rgba(3,3,7,.55)`）—— 她是半透明的，
     少了這一層背景會從她身上整片透出來。 */
  box.appendChild(Object.assign(document.createElement('div'),{className:'fx-sense-dim'}));
  /* 取景層：**只負責「縮小」**（位置與大小都在這一層），裡面的東西自動跟著走。
     ⚠ 基底擺在 k=0 的幾何，再用 transform 走到 k=1 —— `S`／`left`／`top` 三者都是
       k 的線性函式，所以「線性內插的 transform」與逐幀重算**完全一致**。 */
  const fit=document.createElement('div'); fit.className='fx-sense-fit';
  fit.style.left=g0.left+'px'; fit.style.top=g0.top+'px';
  fit.style.width=g0.S+'px';   fit.style.height=g0.S+'px';
  fit.style.setProperty('--fit-dx',(g1.left-g0.left).toFixed(2)+'px');
  fit.style.setProperty('--fit-dy',(g1.top -g0.top ).toFixed(2)+'px');
  fit.style.setProperty('--fit-k', (g1.S/g0.S).toFixed(5));
  box.appendChild(fit);
  /* ══ 脈動 ＝ 每一下心跳一層**半透明的殘影，繞著胸針放大、淡掉**（飛行頁的
     `senseGhost`）══
     ⚠⚠ 殘影排在本體**之前**（底下）：中間被本體蓋住，只有往外撐出來的那一圈
       看得到 —— 那才是「以胸針為中心擴散」。畫在上面會整個人糊掉（飛行頁原話）。
       ⚠ 這條成立的前提是**本體半透明**（.72→.26）；-1185 中途做成不透明時，
         殘影放底下會被蓋死，那是「沒照搬」造成的，不是這條規矩錯。
     ⚠ 逐拍的強度不同，因為本體的不透明度一路降：`a = base(k) × amp × 0.85`。
       第四拍是 climax（`amp 2.2`），與白光同一瞬。 */
  SENSE_BEATS.forEach((at,i)=>{
    const k=Math.min(1, at/SENSE_HOLD_MS);
    const base=SENSE_ALPHA0+(SENSE_ALPHA1-SENSE_ALPHA0)*k;
    const amp=(i===SENSE_CLIMAX)?2.2:1;
    const gh=document.createElement('img'); gh.className='fx-sense-ghost';
    gh.src=SENSE_CI_SRC; gh.alt='';
    gh.style.animationDelay=at+'ms';
    gh.style.setProperty('--g-a',    Math.min(1, base*amp*0.85).toFixed(3));
    gh.style.setProperty('--g-grow', (1+0.45*amp).toFixed(3));
    fit.appendChild(gh);
  });
  /* 本體：**淡入 260ms ＋ 透明度緩降 .72→.26**（位置與大小交給外層那一層）。 */
  const ci=document.createElement('img'); ci.className='fx-sense-ci';
  ci.src=SENSE_CI_SRC; ci.alt='';
  fit.appendChild(ci);
  /* 光圈：與白光**同一個圓心（她的手）**、同一拍發 —— 它是白光的前緣。
     ⚠ 延遲交給 CSS 的 `--ring-delay`，不要另外開一個 `setTimeout`
       （那一組會被 `stopFx` 清掉，而這一拍還沒結束）。 */
  { const [hx,hy]=senseHandAt(w,h);
    const ring=document.createElement('i'); ring.className='fx-sense-ring';
    ring.style.setProperty('--hx', hx+'px');
    ring.style.setProperty('--hy', hy+'px');
    ring.style.setProperty('--ring-delay', SENSE_BURST_AT+'ms');
    box.appendChild(ring); }
  /* 第四拍：白光。**不進 fxTimers** —— 它要撐過下一拍（換背景），見 senseBurst。 */
  stopSenseBurst();
  if(!dud) senseBurstT.push(setTimeout(senseBurst, SENSE_BURST_AT));
}
function fireOneShot(line){
  /* `eventDate:'<事件名>'`（ver -2112）＝這一拍記下那個事件的日期（第一次才記，見 progress 的 K.eventDate）。 */
  if(line.eventDate) try{ prog.markEventDate(line.eventDate); }catch(_){}
  /* ⚠⚠ `se` 可以是**陣列**（ver -1413，Ray：「逃了以後的震動要播破瓦聲跟流水聲」）——
     一拍兩個聲音以前只能拆成兩拍（見貝利薩爾那一段的舊註解「`se` 一拍只有一支」），
     而那會把「同時發生」演成「先後發生」。收在這一支（鐵律 8）：所有讀 `line.se`
     的路徑都吃到，腳本那邊寫 `se:['a','b']` 就好。 */
  /* `seFollow`（ver -2294，同戰鬥對白那一支）：與 `se` 同拍疊播、長度夾在 `se` 的長度 —— 主角舉艦砲的「鎖鍊音」＝metalclip＋齒輪。 */
  if(line.se && line.seFollow && !Array.isArray(line.se)) playSePair(line.se, line.seFollow);
  else if(line.se) (Array.isArray(line.se) ? line.se : [line.se]).forEach(playSe);
  /* ══ `amb:'<名>'`／`amb:null` ＝這一拍**開／停一支循環的環境音**（ver -1733，Ray：「troop 只播到
     『這些傢伙是……？軍隊？』那一拍就停」）══ 走城鎮節點同一支 `playAmb`（鐵律 8：環境音只有那一對
     在動；換節點時 `enter()` 照舊會把它換成那一格的 `amb`，所以停不掉的風險不存在）。
     ⚠ 用 `hasOwnProperty`：`amb:null` 是「停」，不寫是「不動」。 */
  if(Object.prototype.hasOwnProperty.call(line,'amb')) playAmb(line.amb, line.ambVol, { swell:line.ambSwell, duck:line.ambDuck });
  /* `ambStop:<ms>`：這一拍起的環境音放 N 毫秒就淡出（ver -1734，見 `ambStopAfter`）。
     ⚠ 只對「這一拍真的有 amb 在響」有效；寫在沒有 `amb` 的拍上也接得到（對現在在響的那一支計時）。 */
  if(line.ambStop) ambStopAfter(line.ambStop);
  /* ══⚠⚠ **`roarBlast:true` ＝這一拍來一記迎面衝擊的模糊**（ver -1465）══
     龍吟的特效（Ray -1443：「不應該是震動，應該是動態模糊，像被迎面衝擊那樣」）。
     ⚠ 與 `shake` 是**兩件事**，不要一起寫：兩個都動 `transform`，後掛上去的那一個
       會把前一個整條蓋掉（§6.10 踩過兩次）。龍吟用這一支，別的撞擊照舊用 shake。
     ⚠ 配方在 CSS 的 `#storyStage.roarblast`，與戰鬥那一半（`#app.roarblast`）
       是同一組數字。 */
  if(line.roarBlast){
    const st0=$('storyStage');
    if(st0){ clearTimeout(st0.__blastT);
      st0.classList.remove('roarblast'); void st0.offsetWidth; st0.classList.add('roarblast');
      st0.__blastT=setTimeout(()=>st0.classList.remove('roarblast'), 520); }
  }
  /* ⚠ 抖動要**跟著演出的長度**（ver -327，Ray：「畫面抖動要連續直到射擊效果停止」）。
     單發 0.42 秒的抖法配上兩秒的掃射，會變成「槍還在打、畫面已經定住」。
     有掃射就抖滿掃射的長度（`.hold`＝無限循環），沒有就照舊抖一下。 */
  const hold = (line.fx==='gunfire') ? GUNFIRE_MS : 0;
  /* 腳本備註「震動」但畫面不抖（ver -398，Ray：「我備註震動時震動」）。
     ⚠ 與 `shake` 分開：有時候要的是「手上感覺到」而不是「畫面在晃」。 */
  /* `noSkip:true`：這一拍的演出跑完之前點擊不推進（ver -1384，見 `advance()`）。
     ⚠ 保護期＝這一拍自己的 `auto`（沒寫就給 `BLANK_BEAT` 當底）—— **時間的真相
       只有 `line.auto` 一份**（鐵律 7），不要在這裡另外寫一個秒數。
     ⚠ 每一拍都重設（沒寫 `noSkip` 就歸零）：它是**這一拍**的性質，不是跨句狀態。 */
  noSkipUntil = line.noSkip ? (Date.now() + (line.auto>0 ? line.auto : BLANK_BEAT)) : 0;
  /* ══⚠⚠ **安雅的感應動畫一律不可點擊跳過**（ver -1715，Ray 定案）══
     規矩寫在**引擎**不寫在腳本（鐵律 8）：`fx:'sense'` 的拍子有五處，-1540 只有兩處記得寫
     `noSkip`，其餘三處點一下就把光圈與白光整段跳掉。保護期＝這一拍的 `auto` 與感應
     演出本身的長度（白光起點＋長成）取大者 —— 長度的真相在那組常數上，不抄秒數。 */
  if(line.fx==='sense' || line.fx==='senseDud')
    noSkipUntil = Math.max(noSkipUntil, Date.now() + Math.max(line.auto|0, SENSE_BURST_AT + SENSE_BURST_GROW));
  /* ══ 慢黑幕沒蓋滿之前點擊不推進（ver -2258，Ray：「夢境一要完全黑幕以後才更換背景」）══
     `fadeOut:3000` 那一拍點一下就跳到下一拍 ⇒ 下一拍的 `bg`／`bgBand` 在半黑的時候就換上去，看得到換圖。
     規矩寫在引擎（鐵律 8）：任何帶 `fadeOut` 的拍子，保護期＝黑幕的長度（真相是拍上那個毫秒數，鐵律 7）。 */
  if(line.fadeOut>1) noSkipUntil = Math.max(noSkipUntil, Date.now() + (line.fadeOut|0));
  /* 淡入也一樣（ver -2936，Ray：「三秒轉場」）：慢黑幕亮回來的那幾秒點不掉，不然一點就把轉場縮成一瞬。 */
  if(line.fadeIn>1) noSkipUntil = Math.max(noSkipUntil, Date.now() + (line.fadeIn|0));
  if(line.checkpoint && !replaying) lineCheckpoint();   // 腳本上的存檔點（ver -653，見 lineCheckpoint）
  if(line.vibrate) hap.shake();
  /* ══⚠⚠ **持續震動**（ver -638，Ray：「蕾娜的！！之前的畫面震動要持續 10 秒，
     點擊推進對話也要繼續」「直到進戰鬥停止」）══
     腳本寫 `shakeHold:<毫秒>`。它與 `shake` 是**兩件事**：
       · `shake`     ＝這一拍抖一下（一次性，`stopFx` 會收掉）
       · `shakeHold` ＝**跨句的狀態**，一路抖到「進戰鬥」或時間到為止
     ⚠ 收尾有三個出口，全部走 `stopShake()`（鐵律 8）：
       進戰鬥（`line.battle` 那一支）／換場（`playScene`）／離場（`close`）。
     ⚠ 計時器**不進 `fxTimers`**：那一組是給一次性演出用的，每推一句就被清掉。 */
  /* 跨句的染色（ver -664）：只有寫了才動；沒寫的拍不會把它收掉。 */
  if(line.tintHold!==undefined) setTint(line.tintHold||null);
  /* ⚠⚠ `shakeHold:'se'` ＝**抖到這一拍的音效播完為止**（ver -1416，Ray：「蕾娜的
     『小心！要垮了！』的時候畫面持續抖動，播放破瓦音直到音檔播完才停」）。
     ⚠⚠⚠ **長度問音檔，不要在演出這邊寫秒數**（§6.5.5 的 -433 那條：長度的真相在
       音檔身上，換一支音檔程式不必改）。拿不到（還沒解碼）才退回 1.5 秒 ——
       依 §6.6「音效不載完不放行」正常情況下走不到那條退路。
     ⚠ `se` 是陣列時取**最長的那一支**（ver -1413 起一拍可以有兩個聲音）。 */
  const holdMs = (line.shakeHold==='se')
    ? (()=>{ const ns=line.se ? (Array.isArray(line.se)?line.se:[line.se]) : [];
             let m=0; for(const n of ns){
               try{ const d=SFX.duration && SFX.duration(seSrc(n)); if(d>m) m=d; }catch(_){} }
             return m || 1500; })()
    : (+line.shakeHold||0);
  if(holdMs>0){
    hap.shake();
    const st=$('storyStage');
    if(st){
      clearTimeout(st.__shakeT);
      st.classList.remove('shake','hold'); void st.offsetWidth;
      st.classList.add('shake','hold');
      sustainShake = true;
      st.__shakeT = setTimeout(stopShake, holdMs);
    }
  }
  /* 跨句的持續崩塌（ver -1671）：`quakeHold:true` 開始、`quakeHold:false` 收掉。
     ⚠ 只有**寫了**才動（`!==undefined`）—— 同 `tintHold`：沒寫的拍不該把它關掉，
       不然玩家每推一句就停一次，讀起來是「撞一下停一下」。 */
  if(line.quakeHold!==undefined){ if(line.quakeHold) startQuake(); else stopQuake(); }
  /* `map:true` ＝這一拍把小地圖攤開（ver -1397，安雅指路那一段）。
     ⚠ 它是**持續狀態**：攤開之後一直在，收在 `clearCast`（那一段講完了）——
       與 `shake` 那種一次性的演出不同族，所以不進 `fxTimers`。 */
  if(line.map) storyMap(true);
  else if(line.map===false) storyMap(false);   // `map:false`＝這一拍收起來（ver -2327，西泊守城戰「關閉地圖」）
  /* ══⚠ **`shake:'bubble'` ＝只抖對話框**（ver -1564，Ray：「想知道嗎？後面的抖動
     只抖對話框，不要抖全畫面」）══ 全畫面那一種是「世界在震」，而這一拍震的是
     **他的反應** —— 抖整個畫面會把那一下讀成外面出事了。
     ⚠ 手上照舊震：那是「他心頭一跳」，與畫面抖不抖是兩件事。
     ⚠ 一次性演出 ⇒ 計時器進 `fxTimers`（推下一句就收），同全畫面那一支。 */
  if(line.shake==='bubble'){
    hap.shake();
    const bb=$('storyBubble');
    if(bb){
      bb.classList.remove('shake'); void bb.offsetWidth; bb.classList.add('shake');
      clearTimeout(bb.__shakeT);
      bb.__shakeT=setTimeout(()=>bb.classList.remove('shake'), 460);
      fxTimers.push(bb.__shakeT);
    }
  }else if(line.shake){
    hap.shake();                 // 畫面震動＝手上也震（Ray 指定）
    const st=$('storyStage');
    if(st){
      st.classList.remove('shake','hold'); void st.offsetWidth;
      st.classList.add('shake'); if(hold) st.classList.add('hold');
      /* ⚠⚠ 動畫跑完要**把 class 拿掉**（ver -318 修）。留著的話那些場景層一旦
         重新顯示（插圖換圖是 display:none→block），animation 會**再跑一次** ——
         Ray 回報「最後一格不要抖」就是這個：抖的是上一句的 shake 殘留。 */
      clearTimeout(st.__shakeT);
      st.__shakeT=setTimeout(()=>st.classList.remove('shake','hold'), hold || 460);
      fxTimers.push(st.__shakeT);
    }
  }
  /* ══⚠⚠ 這一拍**把整備頁叫出來**（ver -1186，Ray：「教學，跳出選單，直接開道具欄的
     特殊頁面，高光 NIEM」）══ 腳本寫 `gear:{tab:'items', itemCat:'special', spot:'niem'}`。
     ⚠ 走**既有的** `prepOpener`（＝吊墜那顆鈕的同一支，鐵律 8）——
       不要為了劇情再開一條進整備頁的路。
     ⚠ 這是「指給玩家看」不是閘門：頁一開就交還給他，劇情這一段到此為止。 */
  if(line.gear && prepOpener) prepOpener(line.gear);
  if(line.fx==='gunfire') fireHits(GUNFIRE_MS);
  if(line.fx==='purpleflame') purpleFlame();
  if(line.fx==='sense') senseFx();
  /* `fx:'senseDud'` ＝感應了但**沒有反應**（ver -1858，羅賽爾主祭壇）：同一套演出，少了最後那道白光。 */
  else if(line.fx==='senseDud') senseFx(true);
  /* 白光一閃（ver -923，stage7 諾薇兒讀術式那一拍）：與感應那一支共用同一片白
     （`.fx-sense-flash`）—— 差別只有「有沒有光圈」，不另做一份配方（鐵律 7）。 */
  /* ══⚠⚠ **半透明 CI 一閃而過**（ver -1557，Ray：「加入半透明 ci_mishastare
     一閃而過，用脈動效果（同探索動畫）跳一拍就消失，se 播 heart beat 但只響一聲，
     與 ci 動畫同步」）══ 腳本寫 `fx:'stare'` ＋ `fxCi:'<ASSETS 鍵或路徑>'`。
     ⚠⚠ **與 `fx:'sense'` 是兩件事**：那一支是安雅的感應（3.5 秒、壓暗、光圈、
       白光、而且會清場），這一支是**一瞬的驚嚇**。共用的只有**脈動那一段的
       CSS 配方**（`storySenseGhost`）與心跳那一支音檔 —— 不共用流程（鐵律 8：
       共用的是那一個動作，不是整段演出）。
     ⚠⚠⚠ **心跳只響一聲**：`se_flight_heartbeat` 是 5.064 秒**四下**
       （0.45／1.61／2.78／3.94，`SENSE_BEATS`）—— 整支播完會在一拍之內敲四下。
       所以走 `SFX.playCue` 的把手，在第二下之前（1.15 秒）淡掉。
       ⚠ 不要為了「一聲」另外切一支音檔：同一個聲音兩份檔案必然走鐘（鐵律 7）。
     ⚠ 那個停音的計時器**要進 `fxTimers`**：這一拍被點掉時它要跟著死，
       不然下一拍還會聽到殘響。 */
  /* CI 一閃活多久（ver -1559 起就是 1500，-1658 抽成常數）：
     `fxTimers` 的收尾與 `holdSkip` 的保護期讀**同一個數字**（鐵律 7）。 */
  if(line.fx==='stare'){
    const b=$('storyFx');
    const src = line.fxCi ? (asset(line.fxCi) || line.fxCi) : null;
    if(b && src){
      const gh=document.createElement('img'); gh.className='fx-stare-ghost';
      gh.src=src; gh.alt=''; gh.style.setProperty('--g-a','.30');
      gh.style.setProperty('--g-grow','1.22');
      const ci=document.createElement('img'); ci.className='fx-stare';
      ci.src=src; ci.alt='';
      b.appendChild(gh); b.appendChild(ci);
      const cue = SFX.playCue ? SFX.playCue(seSrc('se_flight_heartbeat'),
                                            fileGain('se_flight_heartbeat')) : null;
      if(cue && cue.stop) fxTimers.push(setTimeout(()=>cue.stop(120), 1150));
      else playSe('se_flight_heartbeat');
      fxTimers.push(setTimeout(()=>{ gh.remove(); ci.remove(); }, STARE_MS));
      /* 這一拍寫了 `noSkip` 就撐滿整個一閃（ver -1658）：長度的真相在這裡，
         不在腳本上（見 `holdSkip`）。沒寫 `noSkip` ＝照舊點得掉。 */
      holdSkip(STARE_MS);
    }
  }
  if(line.fx==='goldmotes') goldMotes();
  if(line.fx==='whiteflash'){ const b=$('storyFx');
    if(b){ const f=document.createElement('div'); f.className='fx-sense-flash';
           b.appendChild(f); fxTimers.push(setTimeout(()=>f.remove(), 2200)); } }
}

/* ══════════════════════════════════════════════════════════════════════
   Kerberos 之門（ver -329）
   ──────────────────────────────────────────────────────────────────────
   下半盤面區的門。進戰鬥時：
     由下往上升（clip 同時打開到全畫面）→ 撞頂震動 → 四箭彈開 →
     紋章浮起旋轉 180° → 門由中縫拉開，縫裡露出的**就是戰鬥畫面**。

   ⚠ 門與紋章是 **Ray 畫的分件**（ver -330 換上）：門本身就已經把紋章挖掉，
     不再是程式合成的凹槽。四支箭暫時仍由最早那張合成圖切 —— Ray 的 arm.png
     是自己的畫布尺寸，沒有對位資訊（見 tools/kerberos_cut.py 的說明）。
   ⚠ KERB_META 的數字由 tools/kerberos_cut.py 印出來，**改圖要重跑腳本再貼回來**。
   ⚠ 四支箭飛出去的是**複製品**，圓盤上的箭不會消失 —— 它們不是獨立零件
     （上下兩支是同一支十字架的兩端），挖掉會把紋章弄壞。理由記在那支腳本裡。 */
const KERB_DIR='resources/vfx/';
/* ⚠⚠ 門的素材是**會被同名覆蓋**的（ver -1215 削掉了 alpha 底噪），所以一定要帶
   cache-buster（§5：檔名沒變、內容變了，瀏覽器照樣拿舊的那一份，而症狀只是
   「看起來沒變」）。版本號**直接讀 `config.js` 的 `VERSION`**（ver -2833：以前是 `bust.py`
   每版改寫一個字面值，而改版的人只 add 自己的檔，連漏三版 —— 副本不要存在，鐵律 7），
   路徑只由 `kerbUrl()` 組（鐵律 8）。飛行頁那一半是另一個 document，由 `bust.py` 蓋版號。 */
const KERB_V='?v='+VERSION.split('-').pop();
const kerbUrl=n=>KERB_DIR+n+'.webp'+KERB_V;
/* 門的圖（ver -2218）：**每一道門都要先載完**（劇情讀取頁 `preloadStory`、城鎮那道 `loadScene`）——
   Ray：「讀圖的時候先跑槍棺出來才讀楣」「往上推的時候楣會消失」：合成後的 `kerberos_gate`（門＋楣）
   以前只在劇情讀取頁預載，城鎮那條路要等畫面用到才抓 —— 小零件早在快取裡先出現，門與楣晚一拍才補上。
   清單只有這一份（鐵律 7）。 */
const KERB_IMGS=['kerberos_gate','kerberos_plate','kerberos_arrow','kerberos_rivet','kerberos_pendant','kerberos_gear'];
const kerbImgUrls=()=>KERB_IMGS.map(kerbUrl);
/* 幾何：由 tools/kerberos_cut.py 印出來的（門座標的比例）。**改圖要重跑腳本再貼回來。**
   ⚠ 箭與鉚釘給的是**中心點**與**未旋轉**的尺寸 —— CSS 的 rotate 是繞元素中心轉的，
     只要中心擺對，轉幾度都落在該落的地方。 */
/* ⚠⚠ `top.ar` / `top.dip` 與 `flight/index.html` 的 `FKERB` **是同一組數字** ——
   飛行頁是另一個 HTML（非 module），import 不到這一份，只能各存一份。
   **改圖重跑 tools/kerberos_cut.py 之後，兩邊都要貼**（鐵律 7 的但書：兩邊註解互指）。 */
const KERB_META={"w":853,"h":1844,"seam":0.506,
 "plate":{"x":0.18171,"y":0.05152,"w":0.63892,"h":0.30206},
 "top":{"ar":0.11159,"dip":0.11915},
 /* ver -2217（Ray：「把楣跟槍棺做成同一張圖，不要再分」）：楣併進門圖 `kerberos_gate.webp`（tools/kerberos_gate.py），
    楣改成**跟門一樣寬**。`off` ＝門本體在合成圖裡從哪一列開始（÷門高）—— 楣的上緣＝門頂往上 off×門高。
    ⚠ 與 flight/index.html 的 FKERB.gate 同一個數字（重跑 kerberos_gate.py 之後兩邊都要貼）。 */
 "gate":{"off":0.04555},
 "arrows":{"n":{"cx":0.50117,"cy":0.09138,"w":0.07737,"h":0.10033,"rot":0,  "ux":0, "uy":-1},
           "e":{"cx":0.73632,"cy":0.20255,"w":0.07737,"h":0.10033,"rot":90, "ux":1, "uy":0},
           "s":{"cx":0.50117,"cy":0.31372,"w":0.07737,"h":0.10033,"rot":180,"ux":0, "uy":1},
           "w":{"cx":0.26602,"cy":0.20255,"w":0.07737,"h":0.10033,"rot":270,"ux":-1,"uy":0}},
 "rivets":{"r10":{"cx":0.24113,"cy":0.09834,"w":0.05393,"h":0.02657,"fx":1, "fy":1, "ux":-0.7558,"uy":-0.6548},
           "r2": {"cx":0.76121,"cy":0.09834,"w":0.05393,"h":0.02657,"fx":-1,"fy":1, "ux":0.7558, "uy":-0.6548},
           "r8": {"cx":0.24113,"cy":0.30676,"w":0.05393,"h":0.02657,"fx":1, "fy":-1,"ux":-0.7558,"uy":0.6548},
           "r4": {"cx":0.76121,"cy":0.30676,"w":0.05393,"h":0.02657,"fx":-1,"fy":-1,"ux":0.7558, "uy":0.6548}}};
const KERB_POP={ arrow:0.045, rivet:0.026 };   // 彈開距離，佔門寬的比例（箭 ver -336 由 0.016 加大）
/* 吊墜（ver -411，Ray 指定）。⚠ `ar` 是**那張圖**的高寬比（1536/1024），量出來的；
   `fill` 是「左側空隙要吃掉幾成」—— Ray：「在不擺動的狀況下不可碰觸到圓盤」，
   所以留了 14% 的餘裕，不要調到 1。`drop` 是吊掛點往下離門頂多遠（佔門高）：
   0 會讓鏈子的頂端正好在門頂，被楣壓住一點才像是從楣底下垂下來的。 */
/* 齒輪（ver -413／-414，Ray 指定）。⚠⚠ **這裡沒有位置與大小** —— 兩顆齒輪的圓心與半徑
   都是 `layoutKerberos` 解出來的（大：右上三角區的內接圓；小：同時咬住團徽與大齒輪、
   且避開鉚釘的最小惰輪）。
   ⚠ `bite`＝小齒輪要**咬進**團徽多少 px（Ray：「小齒輪的邊要稍稍被團徽壓到」）——
     它排在 `#kerbPlate` 之前，所以壓過去的那一小段自然被團徽蓋住，看起來就是嵌進去的。 */
/* ⚠ `bandC`／`size`／`gap` 於 ver -414 **拿掉了** —— 大齒輪的位置與大小改成
   「右上三角區的內接圓」解出來的（見 layoutKerberos），不再有可調的落點。
   剩下的只有 `bite`：小齒輪要咬進團徽多少 px（Ray：「邊要稍稍被團徽壓到」）。 */
/* ══ 齒輪（ver -417，Ray 直接在門的圖上標了位置與大小）══════════════════
   ⚠⚠ **座標是「門圖上的比例」，不是螢幕比例**（同紋章／箭／鉚釘那一套）——
     Ray 給的是一張門的貼圖，上面畫著齒輪該在哪、多大。門比畫面寬（`Wd ≥ W`），
     拿螢幕比例去擺會隨機器長寬比在門上滑動。
   ⚠⚠ **不要再解「內接圓」了**（ver -414~-416 那一套已經拿掉）：Ray 的指示是
     「**先以 UI 美觀做大小位置放置準則**」—— 位置與大小是**設計決定**，
     不是幾何最佳化的結果。解出來的那顆又大又居中，他退了兩次。
   ⚠ **小齒輪只有一顆**（ver -418，Ray：「兩個小齒輪太醜了」→「還是要有一個小齒輪
     接到團徽下方」）。它咬在團徽的**右下**（`smAngle`＝從水平往下量的角度），
     ⚠ 為什麼不放正下方：門的中縫在 0.506，正下方會**跨在縫上** —— 開門那一拍
       小齒輪會被撕成兩半。放右下就整顆待在右半扇上。
     ⚠ 角度也要閃開 4 點鐘那顆鉚釘（`r4`）：60° 時距離 48.6，需要 24.75，很寬裕。
     cx/cy 佔門的寬／高，d／smD 佔門寬，smAngle 是度。 */
/* ⚠⚠ ver -419：**齒輪的大小與位置由吊墜推出來**（Ray：「齒輪位置大小依據吊墜調整，
   使兩邊看起來平衡」）—— 左邊掛吊墜、右邊嵌齒輪，兩個是一對配件，所以只留**一組**
   設計數字（吊墜），另一邊鏡射過去。ver -417 那組寫死的 `cx/cy/d` 因此拿掉。
     rel    齒輪直徑 ÷ 吊墜寬
     smRel  小齒輪直徑 ÷ 齒輪直徑
     smAngle 小齒輪咬在團徽的哪個角度（度，從水平往下量；60°＝右下，Ray 指定「團徽下方」）
   ⚠ 位置：**橫向鏡射吊墜的中心**（左緣到吊墜 ＝ 右緣到齒輪），
     **縱向對齊吊墜的「身體中心」**（不是圖框中心 —— 圖的上面 12% 是鏈子）。 */
/* ⚠⚠ **小齒輪是惰輪：同時咬住團徽與大齒輪**（ver -420，Ray：「小齒輪要連結大齒輪跟
   團徽啊」）。所以它的半徑與位置**不能填**，是解出來的：兩個圓都相切 →
   圓心落在兩條軌跡的交點，半徑越大離「兩圓心連線」越遠。
   ⚠⚠ **為什麼它沒辦法很小**：2 點鐘那顆鉚釘（`r2`）幾乎正好落在「團徽圓心 → 右上角」
     那條線上（實測鉚釘在 −40.8°、大齒輪在 −45.8°，只差 5°），而惰輪最小的時候正好
     **在那條線上** —— 一定壓到它。要閃開就得把惰輪撐大讓它滾到線的一側。
     實測最小可行半徑 20.3（＝大齒輪的 0.74 倍）。
   ⚠ `smAllowRivet:true` ＝ 允許壓過鉚釘，惰輪就能縮到 0.61 倍（⌀34）。
     兩者只能二選一（見 HANDOFF 的說明），開關留在這裡。 */
const KERB_GEAR={ rel:0.92, bodyC:0.45, smAllowRivet:false };
const KERB_PEND={
  ar:1536/1024,   // 那張圖的高寬比（量出來的）
  bandC:0.145,    // 吊墜中心在畫面寬的哪個比例（ver -412 由 0.115 往右，Ray 指定）
  /* ⚠⚠ **吊墜是那一組的基準**（ver -419 由 -418 反過來）：齒輪的大小與位置都是從它推的
     （見 `KERB_GEAR`）。所以這裡是唯一填設計數字的地方。 */
  wantW:0.155,    // 設計寬度（佔畫面寬）
  maxW:0.32,      // 保險上限 —— 空間不夠時由輪廓那一段再往下收
  drop:0.004,     // 吊掛點離門頂多遠（佔門高）：鏈子頂端被楣壓住一點才像從楣底下垂下來
  /* ⚠⚠ **輪廓**（`[y佔圖高, 半寬佔圖寬]`，由那張圖的 alpha 逐列量出來）。
     為什麼不用外框：這個吊墜是個 X 形 —— **最寬的地方在很上面**（y=0.21 半寬 0.49），
     往下越來越窄，0.79 以下只剩一根細刺（半寬 0.03）。拿外框去閃圓盤的話，
     等於用「右下角那一大塊空白」去頂著圓盤，吊墜會被壓成只剩一半大、細節全糊掉。
     ⚠ 只列右半（左半對稱，而圓盤在右邊，只有右半會撞到）。 */
  prof:[[0.13,0.41],[0.17,0.45],[0.21,0.49],[0.25,0.45],[0.31,0.40],[0.38,0.31],
        [0.44,0.24],[0.48,0.36],[0.52,0.25],[0.58,0.21],[0.65,0.27],[0.69,0.35],
        [0.75,0.26],[0.78,0.18],[0.86,0.03],[1.00,0.01]],
};
const KERB_ARROWS=['n','e','s','w'];             // 箭：正四向
const KERB_RIVETS=['r10','r2','r4','r8'];        // 鉚釘：10/2/4/8 點鐘，依這個順序彈開
let kerbReady=false;
let kerbGearWarned=false;    // 齒輪撞鉚釘只警告一次（layout 每次 resize 都會跑）

/* 幾何：門要多寬，是**解出來的**不是調出來的 ——
   兩個條件同時成立：①圓盤圓心落在下半面板正中 ②升到頂時蓋滿整個畫面。
     令 cy＝圓心佔門高的比例、AR＝門的高寬比
     門頂 = 面板中心y − cy·AR·Wd，要求 ≤ 面板頂 → Wd ≥ (面板高/2)/(cy·AR)
   再與「至少要有畫面那麼寬」取大的。上升距離就是門頂那個值（升完門頂貼齊 y=0）。
   ⚠ 每次開場與 resize 都要重算 —— 面板高吃 safe-area，寫死在瀏海機上會錯位。
   ⚠ 要在舞台已經 `.on` 之後才量，display:none 的元素量出來全是 0。 */
/* ══ 幾何覆寫（ver -388（-893 前用詞））══════════════════════════════════════════════
   飛行頁交棒過來的那一場：門是**在飛行頁解出來的**（那一頁沒有「下半面板」，
   它的條件是「推到頂要蓋得滿畫面」）。這邊照自己的公式再算一次會得到不同的寬度
   （實測差 8.6%），交棒那一格紋章就會忽然變大 —— 那正是鐵律 7 說的「兩處各算一次」。
   所以：**算的那一支發佈出去，這邊只讀**（`fkerbGeom` → `showKerbGate(geom)`）。
   ⚠ 用完要清（`clearKerbForce`），否則之後的劇情場次會沿用飛行頁那組尺寸。 */
let kerbForce=null;
function layoutKerberos(){
  const st=$('storyStage'), kb=$('kerb'), dr=$('kerbDoor'), bd=$('storyBoard');
  if(!st || !kb || !dr || !bd) return;
  /* ══⚠⚠ ver -2219（Ray：「往上推的時候楣會消失」「讀圖時是由上而下掃出來的」）══
     `#kerb` 的 clip 掛著 1 秒的過渡（推門時要跟門同速）—— 但**重新排版**時（進城、開棺前的
     stopKerberos＋layoutKerberos）新的 `--kerb-clip-top` 也會被它慢慢滑過去：
     那 1 秒裡 clip 線不在楣的上緣，楣就被一路切掉（＝掃出來／推門時消失）。
     ⇒ 不在演出中的排版一律**瞬間到位**（`kerb-instant`，同 playKerberosClose 擺起始狀態的作法）；
       演出中（kerbPlaying）照舊，不打斷正在跑的門。 */
  const R=st.getBoundingClientRect(), B=bd.getBoundingClientRect();
  const W=R.width, panelTop=B.top-R.top, panelH=B.height;
  if(!W || !panelH) return;
  const snap=!kerbPlaying;           // 見函式開頭那段說明（ver -2219）
  if(snap) kb.classList.add('kerb-instant');
  const AR=KERB_META.h/KERB_META.w;
  const P=KERB_META.plate, cy=P.y+P.h/2;
  const Wd=kerbForce ? kerbForce.Wd : Math.max(W, (panelH/2)/(cy*AR));
  const Hd=Wd*AR;
  const top=kerbForce ? kerbForce.top : (panelTop + panelH/2 - cy*Hd);
  const dx=(W-Wd)/2;
  dr.style.width=Wd+'px'; dr.style.height=Hd+'px';
  dr.style.left=dx+'px'; dr.style.top=top+'px';
  kb.style.setProperty('--kerb-rise', Math.max(0,top)+'px');
  /* 楣（ver -2217 起是門圖的一部分）：高＝門寬×ar、上緣＝門頂往上 off×門高（門座標，負值）。
     兩個數字只在這裡算一次（鐵律 7），下面的惰輪閃避、clip、對話框錨點都讀它們。 */
  const th=Wd*KERB_META.top.ar, tpTop=-KERB_META.gate.off*Hd;
  kb.style.setProperty('--kerb-door', 'url("'+kerbUrl('kerberos_gate')+'")');
  kb.style.setProperty('--kerb-gate-top', tpTop+'px');   // 兩扇門往上延伸到楣的上緣
  /* 開門時「左半扇＋圓盤」這個剛體要走多遠：兩者取大的 ——
       ① 左扇自己出畫面：半扇寬 ×1.04
       ② 圓盤的右緣也要出畫面（要算 lift 放大之後的，係數 1.14＝1.11 再留餘裕）
     ⚠ 用同一個 px 值餵給兩者，不能各自寫 %：% 相對**自己**的寬度，
       兩者寬度不同就會走不同距離、當場脫節。 */
  const pW=P.w*Wd, pCx=(P.x+P.w/2)*Wd+dx;
  kb.style.setProperty('--kerb-open-x', Math.max(Wd/2*1.04, pCx+pW/2*1.14)+'px');

  const pl=$('kerbPlate');
  if(pl){ pl.style.left=(P.x*Wd)+'px'; pl.style.top=(P.y*Hd)+'px'; pl.style.width=pW+'px'; }
  /* 箭與鉚釘：擺中心。⚠ 尺寸用**未旋轉**的寬高，旋轉交給 CSS 的 --kerb-rot。 */
  /* 擺件：中心對位 ＋ 外向彈開量。
     ⚠ 彈開量寫成**父座標系**的 px（--kerb-px/py）：鉚釘是鏡射擺的，
       若寫成 rotate 後的 translateY，下面兩顆會往內彈（見 style.css）。 */
  const put=(el,b,pop)=>{ if(!el) return;
    const w=b.w*Wd, h=b.h*Hd;
    el.style.width=w+'px'; el.style.height=h+'px';
    el.style.left=(b.cx*Wd-w/2)+'px'; el.style.top=(b.cy*Hd-h/2)+'px';
    if(b.rot!=null) el.style.setProperty('--kerb-rot', b.rot+'deg');
    if(b.fx!=null){ el.style.setProperty('--kerb-fx', b.fx); el.style.setProperty('--kerb-fy', b.fy); }
    const d=pop*Wd;
    el.style.setProperty('--kerb-px', (b.ux*d).toFixed(2)+'px');
    el.style.setProperty('--kerb-py', (b.uy*d).toFixed(2)+'px'); };
  for(const k of KERB_ARROWS) put(kb.querySelector('.kerb-arrow.'+k), KERB_META.arrows[k], KERB_POP.arrow);
  KERB_RIVETS.forEach((k,i)=>{
    const rv=kb.querySelector('.kerb-rivet.'+k);
    put(rv, KERB_META.rivets[k], KERB_POP.rivet);
    if(rv) rv.style.setProperty('--kerb-d', (i*90)+'ms');   // 依次，不是同時
  });
  /* ── 吊墜（ver -411）──
     ⚠⚠ 左側能用的寬度是**「畫面左緣 → 圓盤左緣」**，那是解出來的（門比畫面寬時
       `dx` 是負的，圓盤會往左靠）—— CSS 猜不到，所以在這裡算好寫成 inline（鐵律 7）。
     ⚠ 吊掛點是圖的**上緣中點**（實測鏈子中心 x=511.5/1024，正好是中線），
       所以 `transform-origin:50% 0` 就是那個點，元素本身只要擺對位置。 */
  let pendW=0, pendCx=0, pendTop=0;     // 吊墜的實際尺寸／位置（齒輪要鏡射它，見下）
  const pd=$('kerbPend');
  if(pd){
    /* ⚠⚠ **「不碰到圓盤」要對著圓、不是對著方框**（Ray 指定）。圓盤的外框左緣很靠左，
       但吊墜掛在**它的上方**，那一段圓周是縮進去的 —— 拿方框當界線會把吊墜壓成
       只剩一半大，細節全糊掉。所以：解出「與圓周保持 `clear` 距離」的最大寬度。
       圓心與半徑都由圓盤那一組數字來（鐵律 7），這裡不另外量。 */
    const cx = (P.x+P.w/2)*Wd + dx;                   // 圓心（螢幕座標）
    const cy = (P.y+P.h/2)*Hd;
    const r  = pW/2;
    const top = KERB_PEND.drop*Hd;
    const clear = Math.max(4, W*0.010);              // 與圓周的最小距離
    const pcx = W*KERB_PEND.bandC;                   // 吊墜中心（螢幕座標）
    const fits = w => {
      const h = w*KERB_PEND.ar;
      for(const [fy, fh] of KERB_PEND.prof){
        if(Math.hypot(cx-(pcx+fh*w), cy-(top+fy*h)) <= r + clear) return false;
      }
      return true;
    };
    /* 由大往小試（步進 1px）：第一個過關的就是答案。
       ⚠ 起點是**設計寬度**（`wantW`）；輪廓那一段只負責「真的塞不下時往下收」。 */
    const want = Math.min(W*KERB_PEND.maxW, W*KERB_PEND.wantW);
    let pw = 0;
    for(let w=Math.round(want); w>=14; w--){ if(fits(w)){ pw=w; break; } }
    pd.style.width = pw+'px';
    pd.style.height= (pw*KERB_PEND.ar)+'px';
    /* 橫向錨在畫面左側的 `bandC`（佔畫面寬的比例）；`left` 是門座標，要把 dx 扣回去。 */
    pd.style.left  = (pcx - pw/2 - dx)+'px';
    pd.style.top   = top+'px';
    /* ⚠ **飛行交棒來的門不掛吊墜**（ver -485，Ray：「飛行畫面彈出的槍棺不應該有
       掛飾」——飛行頁那一半自 -481 起吊墜固定在面板上，接手的這一半也不掛，
       交棒前後才是同一扇門）。尺寸照算（齒輪的大小位置由它推，鐵律 7），只藏顯示。 */
    pd.style.display = (pw>=14 && !kerbNoPend) ? '' : 'none';
    pendW=pw; pendCx=pcx; pendTop=top;                // 發佈給齒輪（鐵律 7：算的那一支發佈）
  }
  /* ── 齒輪（ver -419）── **大小與位置都由吊墜推出來**（Ray：「依據吊墜調整，
     使兩邊看起來平衡」）：
       直徑 ＝ 吊墜寬 × `rel`
       橫向 ＝ 鏡射吊墜的中心（左緣到吊墜 ＝ 右緣到齒輪）
       縱向 ＝ 對齊吊墜的**身體中心**（圖的上面 12% 是鏈子，用圖框中心會偏高）
     ⚠ 這裡沒有可調的落點 —— 要動就動吊墜那一組（`KERB_PEND.wantW` / `bandC`）。
     ⚠ 轉速由半徑比來（嚙合 ω ∝ 1/r）：團徽轉 180°，齒輪與小齒輪各自 180·(r團徽/r)，
       方向與團徽相反。 */
  const gb=$('storyExit'), gsm=$('kerbGearSm');
  if(gb && pendW>0){
    const gr  = pendW*KERB_GEAR.rel/2;
    const gcx = (W - pendCx) - dx;                     // 螢幕鏡射 → 換回門座標
    const gcy = pendTop + KERB_GEAR.bodyC*pendW*KERB_PEND.ar;
    gb.style.width=(gr*2)+'px'; gb.style.height=(gr*2)+'px';
    gb.style.left=(gcx-gr)+'px'; gb.style.top=(gcy-gr)+'px';
    gb.style.display='';
    const er=pW/2, ecx=(P.x+P.w/2)*Wd, ecy=(P.y+P.h/2)*Hd;
    kb.style.setProperty('--kerb-gear-rot', (-180*er/gr).toFixed(1)+'deg');
    /* 小齒輪：咬在團徽上（`smAngle`）。⚠ 位置是「團徽圓心 ＋ (er+sr−bite) 沿那個角度」，
       所以它一定貼著團徽；`bite` 讓邊緣被團徽壓住（齒輪排在團徽之前）。 */
    if(gsm){
      /* 惰輪：同時與團徽、大齒輪相切。半徑由最小可行值往上加，
         第一個「離鉚釘與邊界都夠遠」的就是答案（允許壓鉚釘時第一個就成立）。 */
      const RV=[];
      for(const k of KERB_RIVETS){ const b2=KERB_META.rivets[k];
        RV.push([b2.cx*Wd, b2.cy*Hd, Math.max(b2.w*Wd, b2.h*Hd)/2]); }
      const M=Math.max(3, W*0.008), rightX=W-dx;
      const topY=tpTop+th;                     // 楣的下緣（門座標）
      const D=Math.hypot(gcx-ecx, gcy-ecy), sMin=(D-er-gr)/2;
      let sol=null;
      for(let i=0; i<=140 && !sol; i++){
        const sr=sMin + i*Math.max(0.4, W*0.0012);
        const r1=er+sr, r2=sr+gr;
        if(r1+r2 < D) continue;
        const a2=(r1*r1-r2*r2+D*D)/(2*D), h2=r1*r1-a2*a2;
        if(h2<0) continue;
        const h=Math.sqrt(h2), mx=ecx+a2*(gcx-ecx)/D, my=ecy+a2*(gcy-ecy)/D;
        for(const sg of [1,-1]){
          const sx=mx+sg*h*(gcy-ecy)/D, sy=my-sg*h*(gcx-ecx)/D;
          let cl=Math.min(rightX-M-sx-sr, sy-(topY+M)-sr);
          if(!KERB_GEAR.smAllowRivet)
            for(const [rx,ry,rr] of RV) cl=Math.min(cl, Math.hypot(sx-rx,sy-ry)-rr-sr-M);
          if(cl>0){ sol={sr,sx,sy}; break; }
        }
      }
      if(sol){
        gsm.style.width=(sol.sr*2)+'px'; gsm.style.height=(sol.sr*2)+'px';
        gsm.style.left=(sol.sx-sol.sr)+'px'; gsm.style.top=(sol.sy-sol.sr)+'px';
        gsm.style.display='';
        kb.style.setProperty('--kerb-gear-rot-s', (-180*er/sol.sr).toFixed(1)+'deg');
        /* 惰輪在鏈上多一級 → 大齒輪的方向要翻回來（團徽 + → 惰輪 − → 大齒輪 +）。 */
        kb.style.setProperty('--kerb-gear-rot', (180*er/gr).toFixed(1)+'deg');
      }else{
        gsm.style.display='none';
        if(!kerbGearWarned){ kerbGearWarned=true;
          console.warn('[kerb] 找不到能同時咬住團徽與大齒輪、又閃得開鉚釘的惰輪'); }
      }
    }
    /* 右半扇開門走的距離（左半扇是 `--kerb-open-x`）：`.kerb-half.r` 是 `translateX(104%)`
       而它的寬度是門的一半 —— 齒輪要跟著它走，就得換算成同一個 px（% 是相對自己的寬）。 */
    kb.style.setProperty('--kerb-open-rx', (Wd/2*1.04)+'px');
    /* ⚠ 驗算：不可以壓到鉚釘。撞到只警告一次 —— 動吊墜那一組的人才知道弄壞了什麼。 */
    if(!kerbGearWarned){
      for(const k of KERB_RIVETS){ const b2=KERB_META.rivets[k];
        const rr=Math.max(b2.w*Wd, b2.h*Hd)/2;
        if(Math.hypot(gcx-b2.cx*Wd, gcy-b2.cy*Hd) < gr+rr){
          kerbGearWarned=true; console.warn('[kerb] 齒輪壓到鉚釘', k, '—— 調 KERB_PEND.wantW/bandC'); }
      }
    }
  }else if(gb){ gb.style.display='none'; if(gsm) gsm.style.display='none'; }
  /* 楣：橫跨整個畫面寬，**下緣貼齊門的上緣**（往下壓 1px 免得留一條髮絲縫）。 */
  /* 十字亮光：豎的沿門的中縫、橫的沿紋章的橫軸（＝箭的那一條線）。
     ⚠ 縫的位置吃 KERB_META.seam，不是寫死 50% —— 門的中縫實測在 0.506。 */
  const gl=$('kerbGlow');
  if(gl){
    const v=gl.querySelector('.kg-v'), h=gl.querySelector('.kg-h');
    const vw=Math.max(10, Wd*0.055), hh=Math.max(10, Hd*0.024);
    const axis=KERB_META.arrows.e.cy*Hd;                 // 橫軸＝左右兩支箭的中心線
    if(v){ v.style.left=(KERB_META.seam*Wd-vw/2)+'px'; v.style.top='0px';
           v.style.width=vw+'px'; v.style.height=Hd+'px'; }
    if(h){ h.style.left='0px'; h.style.top=(axis-hh/2)+'px';
           h.style.width=Wd+'px'; h.style.height=hh+'px'; }
    /* 環狀溢光：比圓盤大一圈（1.16），圓心對齊圓盤圓心。 */
    const rg=gl.querySelector('.kg-r');
    if(rg){ const P2=KERB_META.plate, d=P2.w*Wd*1.16;
      rg.style.width=d+'px'; rg.style.height=d+'px';
      rg.style.left=((P2.x+P2.w/2)*Wd-d/2)+'px';
      rg.style.top =((P2.y+P2.h/2)*Hd-d/2)+'px'; }
  }
  /* 楣：ver -2217 起畫在門圖裡（`kerberos_gate`），這裡只**發佈**它的上緣與高度給別人讀。
     ⚠ 對齊的仍是**中段的下緣**（dip，見 tools/kerberos_gate.py）—— 合成時就壓好了。 */
  {
    kb.style.setProperty('--kerb-top-h', th+'px');
    /* ⚠⚠ **clip 的起點要用楣的實際上緣**，不能用「面板頂 − 楣高」（ver -364）。
       兩者只有在「門頂剛好等於面板頂」時才相等，而門多高是 layoutKerberos 依實際尺寸
       **解出來**的 —— 這一版的視窗比例下實測門頂 447、面板頂 494，差了 47px，
       於是 clip 從 432 開始、楣卻從 393 開始 → **楣的上緣 39px 被自己的容器切掉**。
       Ray 回報「楣又被遮了」就是這個：不是被立繪蓋住，是被裁掉，
       露出來的是後面的立繪與背景。 */
    st.style.setProperty('--kerb-clip-top', (top + tpTop) + 'px');
    /* ⚠ 也發佈到 `:root`（ver -404）：城鎮店舖那張靠左停的單子（`#lootSheet.dock-left`）
       是 body 底下的兄弟元素，讀不到 `#storyStage` 上的變數，而它的高度上限正是
       「楣的上緣」。**同一個解，兩個地方讀**（鐵律 7：算的那一支發佈出去，
       不要讓別人用等價的式子再算一次）。 */
    document.documentElement.style.setProperty('--kerb-clip-top', (top + tpTop) + 'px');
    kb.style.setProperty('--kerb-clip-top', (top + tpTop) + 'px');
    /* ⚠ 也寫到舞台上：對話框要拿它把底邊錨在楣的上緣（見 style.css 的 #storyBubble）。
       CSS 變數只往**子孫**繼承，寫在 #kerb 上對話框讀不到。 */
    st.style.setProperty('--kerb-top-h', th+'px');
  }
  if(!kerbReady){
    kerbReady=true;
    const src={ kerbPlate:'kerberos_plate', kerbPendImg:'kerberos_pendant',
                kerbGearImg:'kerberos_gear' };
    for(const id in src){ const el=$(id); if(el) el.src=kerbUrl(src[id]); }
    const gsi=$('kerbGearSm'), gsimg=gsi && gsi.querySelector('img');
    if(gsimg) gsimg.src=kerbUrl('kerberos_gear');
    const gbb=$('storyExit');
    if(gbb) gbb.style.setProperty('--kg-mask', 'url("'+kerbUrl('kerberos_gear')+'")');
    /* 高光的遮罩＝**吊墜自己那張圖**（鐵律 7：路徑只有 `KERB_DIR` 這一份）。 */
    const pdw=$('kerbPend');
    if(pdw) pdw.style.setProperty('--kp-mask', 'url("'+kerbUrl('kerberos_pendant')+'")');
    bindPend();
    for(const k of KERB_ARROWS){ const a=kb.querySelector('.kerb-arrow.'+k); if(a) a.src=kerbUrl('kerberos_arrow'); }
    for(const k of KERB_RIVETS){ const r=kb.querySelector('.kerb-rivet.'+k); if(r) r.src=kerbUrl('kerberos_rivet'); }
  }
  if(snap){ void kb.offsetWidth; kb.classList.remove('kerb-instant'); }
}

/* ══ 吊墜被甩一下（ver -411）══════════════════════════════════════════
   Ray：「槍棺上彈、開、閉的時候進行自然的劇烈擺動」。
   ⚠ **只有這一支**（鐵律 8）：三個時機都叫它，不要各寫一段動畫。
   ⚠ `amp` 是「這一下有多重」—— 撞頂最重、開關門次之、起步最輕。
   ⚠ 要 reflow（`void offsetWidth`）才重播得動：同一個 class 再加一次，
     瀏覽器不會重新開始動畫。 */
/* 吊墜按下去 ＝ 開整備頁（換搭檔／換副武器）。
   ⚠ 綁一次就好（`__bound`）：`layoutKerberos` 每次 resize 都會跑。
   ⚠ 推棺之後不能按（CSS 的 `#kerb.rise #kerbPend`），與齒輪同一條規矩。 */
/* ══⚠⚠ 槍棺上那兩顆功能鍵**不是「點畫面」**（ver -440）══════════════════
   Ray：「在槍店的整備教學點吊墜第一下會先跳買賣出來，應該直接跳整備畫面。」
   ⚠⚠ 成因：`stopPropagation` 只擋了 **click**，而「點畫面」聽的是 **pointerup** ——
     城鎮那一支（`modules/town.js` 的 `st.pointerup`：店裡點畫面＝把買賣鈕交還）
     與劇情的推進都在那一發上。於是按吊墜等於同時按了畫面：買賣鈕先跳出來，
     而教學要的「先整備、單子押後」整個被繞過去。
   ⚠ 三種事件一起擋（down/up/click）：面盤的手勢（按住下拉＝加速、右滑＝自動）
     是從 pointerdown 起算的，從鈕上起手不該被算成手勢。
   ⚠ 收成**一支**（鐵律 8）：吊墜、齒輪、日後任何長在槍棺上的鈕都叫它，
     不要每顆各記得擋一次 —— 漏掉的那一顆就是下一個同款 bug。 */
function swallowTap(el){
  if(!el || el.__swallow) return;
  el.__swallow=true;
  el.addEventListener('pointerdown', e=>e.stopPropagation());
  el.addEventListener('pointerup',   e=>e.stopPropagation());
}
function bindPend(){
  const pd=$('kerbPend'); if(!pd || pd.__bound) return;
  pd.__bound=true;
  swallowTap(pd);
  pd.addEventListener('click', e=>{ e.stopPropagation();
    try{ SFX.unlock(); }catch(_){}
    if(prepOpener) prepOpener();
  });
}

export function kerbPendSwing(amp, dur){
  const pd=$('kerbPend'); if(!pd) return;
  const sw=pd.querySelector('.kp-swing'); if(!sw) return;
  pd.style.setProperty('--kp-amp', (amp||14)+'deg');
  pd.style.setProperty('--kp-dur', (dur||2.2)+'s');
  sw.classList.remove('swing'); void sw.offsetWidth; sw.classList.add('swing');
}

/* 鉚釘彈開處的煙（Ray 指定）。⚠ 掛在 #kerbSmoke（門的子元素）——
   煙要跟著門一起動，掛在舞台上的話門在升、煙站著不動。 */
function kerbPuff(el){
  const box=$('kerbSmoke'), dr=$('kerbDoor');
  if(!box || !el || !dr) return;
  const r=el.getBoundingClientRect(), d=dr.getBoundingClientRect();
  const cx=r.left-d.left+r.width/2, cy=r.top-d.top+r.height/2;
  for(let i=0;i<4;i++){
    const p=document.createElement('i');
    p.style.left=cx+'px'; p.style.top=cy+'px';
    p.style.setProperty('--sx', ((Math.random()*2-1)*26).toFixed(0)+'px');
    p.style.setProperty('--sy', (-14-Math.random()*30).toFixed(0)+'px');
    p.style.animationDelay=(i*45)+'ms';
    box.appendChild(p);
    fxTimers.push(setTimeout(()=>p.remove(), 900+i*45));
  }
}

/* 演出。onGap 在門要拉開之前呼叫（讓底下先開戰），onDone 在門全開之後。
   ⚠ 音效還沒有素材（Ray：先不配音）。每一拍的接點留在 KERB_SFX，填路徑就會響。 */
/* ── 音效（ver -336）────────────────────────────────────────────────
   ⚠⚠ 這三支的**時間點是由音檔本身反推的**，不是隨便對齊動畫起點：
     · pop  2.088 秒，撞擊峰值在 **1.002 秒** → 從演出一開始就播，
       並把「上推」的長度定成 1000ms，讓門撞到頂的那一瞬正好是撞擊音
       （Ray：「以槍棺撞頂的那一瞬為撞擊音回推播放時間」）。
     · gear 6.864 秒，遠長於圓盤旋轉 → 旋轉開始播、**旋轉結束就收掉**
       （Ray：「以圓盤轉動開始，停轉結束」）。收要斜降，直接停會有一聲喀，
       所以走 SFX.playCue 的把手。旋轉也拉長到 1600ms，多聽到一點齒輪。
     · open 2.376 秒、可聞段收在 **1.921 秒** → 從「門全開的時刻」往回推
       1921ms 開始播（Ray：「以槍棺全開為結束，回推播放時間，可與 gear 重疊」）。
   ⚠ 換音檔要**重量這三個數字**（工具：瀏覽器 decodeAudioData 後找峰值與首尾過門檻點）。 */
const KERB_SE_DIR='resources/audio/se/';
/* ⚠⚠ ver -1866：名字一律小寫＝磁碟上的檔名。這一組是**自己拼路徑**的（不經過 `seSrc` 的轉小寫查表），
   大寫的 `se_Kerberos_*` 在分大小寫的主機上 404、在不分的主機上又與預載的快取鑰匙對不上 —— 手機上蒸氣音不響就是這個。 */
const KERB_SFX={ pop:'se_kerberos_pop', gear:'se_kerberos_gear',
                 open:'se_kerberos_open', steam:'se_kerberos_steam',
                 /* 關門用（ver -366，Ray：「不要有蒸氣，原蒸氣音改為 se_metalclip」）。
                    ⚠ 只用在**關門**那一套；進場那一套維持原樣（Ray 沒要求改）。 */
                 clip:'se_metalclip' };
/* ⚠ 門的五支音效**全部是 m4a**（ver -384 全部重轉 AAC，原本 256kbps 的 mp3）。
   預設改成 m4a，例外表留著給日後不同副檔名的素材用。
   ⚠ 改副檔名要三個地方一起改：這裡的預設、下面 `playKerberosClose` 裡那一行
     寫死 `.mp3` 的齒輪音、以及預載清單（1469 行那一段）—— 前兩者以前不一致過。 */
const KERB_SFX_EXT={};   // 預設 m4a，例外寫這裡
/* ══⚠⚠ 門的那幾支音效（ver -1299 匯出）══ 進飛行畫面時主頁會把音訊整個放掉
   （`openFlight`），但**這幾支不能放**：飛行頁交棒進戰鬥時，門是**父頁**直接
   `playKerberosFromRisen` 演的，那條路上**沒有預載門**（`bootBattleGate` 是
   獨立飛行頁那一條）。放掉的話撞頂那一聲要現抓現解碼，一定落進
   `LATE_PLAY_MS`（1.5 秒）的「遲到就不播」規則 —— 也就是門開了沒聲音。
   ⚠ 只有五支、都很短，留著幾乎沒有成本。 */
export function kerbSeSources(){
  const out=[];
  for(const k in KERB_SFX) if(KERB_SFX[k])
    out.push(KERB_SE_DIR + KERB_SFX[k] + '.' + (KERB_SFX_EXT[k] || 'm4a'));
  return out;
}
/* ver -1866：槍棺在劇情、城鎮、戰鬥三種畫面都會開關 —— 登記成常駐，任何一道門都不放它（載由 loadScene／戰鬥的門做）。 */
try{ SFX.addResident(kerbSeSources()); }catch(_){}
const KERB_SE_T={ popPeak:1002, openTail:1921 };
const KERB_T={ rise:1000, thud:420, rivet:460, arrow:340, lift:1600, open:900 };
let kerbTimers=[];
let kerbPlaying=false;   // 演出期間鎖住點擊推進（不然一點就跳到下一句，門還開著）
let kerbGear=null;       // 齒輪聲的把手（演出中止時要收掉，見 stopKerberos）
/* ══ 門開期間戰鬥不計時（ver -466，Ray：「槍棺動畫的時候延時就在偷跑了，
   要在槍棺全開以後才開始計時」）══
   onGap（底下開戰）那一拍立刻把戰鬥真暫停，門全開才放行 —— 延時倒數、攻擊圈、
   碼表、敵大絕排程全部等門。掛在 playKerberos **這一支**（鐵律 8）：
   開門演出的所有路徑（劇情插入戰、飛行頁交棒）都經過這裡，各呼叫端不必自己記。
   由 main.js 用 setGateHold 注入 combat 的 pauseForDialog/resumeFromDialog
   （story 不 import combat，維持依賴方向）。 */
let gateHold=null;       // {pause, resume}
let kerbHeld=false;      // 門正押著戰鬥（中止演出時要放行，否則戰鬥凍死）
/* 這一扇門是**飛行交棒來的** → 不掛吊墜（ver -485）：showKerbGate／FromRisen 設，
   回到劇情側的門（playKerberos 非 fromRisen）清。layoutKerberos 讀它決定顯示。 */
let kerbNoPend=false;
export function setGateHold(o){ gateHold = o || null; }
/* ══⚠⚠ 這一場要不要演開棺（ver -585（-893 前用詞），Ray：「城鎮戰內打掉一個怪不用閉棺，
   打掉 Boss 才閉」）══ 連續戰鬥（`config.battles[].session`）在段落**開始**時演一次，
   段落之內每一格直接接上去 —— 一格演一次開棺，五格就是五次儀式，那不是同一場戰鬥。
   ⚠ 判定的**真相在 combat**（`state.battleSession`，鐵律 7），這裡只問；
     由 `main.js` 注入（story 不 import combat，維持依賴方向）。
   ⚠ 沒注入＝一律演（舊行為），所以漏接不會壞。 */
let gateSkip=null;
export function setGateSkip(fn){ gateSkip = fn || null; }
function gatePause(){ if(gateHold && !kerbHeld){ kerbHeld=true; gateHold.pause(); } }
function gateResume(){ if(kerbHeld){ kerbHeld=false; gateHold && gateHold.resume(); } }
function stopKerberos(){
  kerbPlaying=false;
  gateResume();          // 演出被中止：把押著的戰鬥放行（冪等；正常結束時已放行過）
  if(kerbGear){ try{ kerbGear.stop(120); }catch(e){} kerbGear=null; }
  kerbTimers.forEach(clearTimeout); kerbTimers=[];
  const kb=$('kerb'), st=$('storyStage'), sm=$('kerbSmoke');
  if(kb) kb.classList.remove('rise','full','unlock','lift','open','glow','kerb-shut','kerb-low','kerb-lowrise');
  if(sm) sm.innerHTML='';
  /* ⚠⚠⚠ **`kerb-veil` 一定要一起拔**（ver -903，Ray：「變黑那件事還是沒解決」）：
     它是關棺收尾那一串計時器的第 ④ 步掛上的 **72% 全舞台暗罩**（`#storyStage.kerb-veil::after`），
     第 ⑤ 步（460ms 後）才拔 —— 而這一支的第一件事就是 `kerbTimers.forEach(clearTimeout)`。
     **在那 460ms 之間被中止（進戰鬥／回檔／換場／再演一次門），第 ⑤ 步就永遠不會跑**，
     暗罩留在舞台上，症狀正是「整個畫面變暗、而且點不掉」。
     -903 之前這裡只拔 `kerb-open`，等於漏了那一片真正會變暗的。 */
  if(st) st.classList.remove('kerb-top','kerb-open','kerb-veil');
}
/* `opts.fromRisen`（ver -387）：**門已經在飛行頁推上來了** —— 從「已推到頂」的狀態
   接下去演（撞頂 → 解鎖 → 圓盤 → 開門），不重演上推、也不再播一次撞擊音。
   ⚠ 起始狀態要在 `kerb-instant` 之下擺（同 `playKerberosClose`），否則一掛上 class
     就會從沉在底下的狀態演一次上推。 */
function playKerberos(onGap, onDone, opts){
  const kb=$('kerb'), st=$('storyStage');
  if(!kb || !st){ onGap&&onGap(); onDone&&onDone(); return; }
  const fromRisen = !!(opts && opts.fromRisen);
  if(!fromRisen) kerbNoPend=false;   // 劇情側自己的門：吊墜照掛（ver -485）
  stopKerberos(); layoutKerberos();
  /* 挑戰（ver -2225）：起點擺在畫面外的底部（連楣一起藏在下緣之外）。⚠ 要在 stopKerberos 之後擺 —— 它會清掉這兩個 class。 */
  if(opts && opts.fromLow){
    const dr=$('kerbDoor');
    if(dr){
      const gt=parseFloat(getComputedStyle(kb).getPropertyValue('--kerb-gate-top'))||0;
      kb.style.setProperty('--kerb-low', Math.max(0, window.innerHeight-(dr.getBoundingClientRect().top+gt)+4)+'px');
    }
    kb.classList.add('kerb-instant','kerb-low','kerb-lowrise');
    void kb.offsetWidth;                       // 起點先落地，下面拿掉 kerb-low 時才有過場
    kb.classList.remove('kerb-instant');
  }
  kerbPlaying=true;
  /* ⚠ 槍棺一動，對話框就要**先消失**（Ray 指定，且「以後推槍棺都要這樣處理」）——
     門推上來會蓋掉整個畫面，框留著等於一句台詞被門壓在底下。
     打字機也要停，不然框收了字還在跑。 */
  clearInterval(typing); typing=null;
  const bub=$('storyBubble'); if(bub) bub.style.visibility='hidden';
  const at=(ms,fn)=>kerbTimers.push(setTimeout(fn,ms));
  /* ⚠ 查不到就**不要拼路徑**（ver -344）：`se('arrow')` 沒有素材，原本會拼出
     `resources/audio/se/undefined.mp3` → 404 → 拿到一頁 HTML 去 decodeAudioData
     → console 一個 EncodingError。每次進戰鬥都白發一次請求。
     缺素材是常態（門的箭聲還沒做），所以查不到＝安靜跳過，只記一次。 */
  const src=k=>KERB_SFX[k] ? KERB_SE_DIR+KERB_SFX[k]+'.'+(KERB_SFX_EXT[k]||'m4a') : null;
  const se=k=>{ const u=src(k); if(!u){ const tag='kerb/'+k;
      if(!missingExpr.has(tag)){ missingExpr.add(tag); console.info('[story] 門的音效尚無素材：', k); }
      return; }
    try{ SFX.play(u, fileGain(u)); }catch(e){} };   // 逐支增益：config 那一份（ver -441）
  let t=0;
  if(fromRisen){
    /* ①' 飛行頁已經推完了：直接擺成「推到頂」，撞擊音也已經在那邊播過。 */
    kb.classList.add('kerb-instant');
    kb.classList.add('rise','full');
    void kb.offsetWidth;
    kb.classList.remove('kerb-instant');
  }else{
    /* ① 撞擊音：立刻播，撞擊峰值（1002ms）正好落在門撞頂那一瞬（rise 也是 1000ms）。 */
    se('pop');
    kb.classList.remove('kerb-low');                       // 挑戰：從畫面外底部起推（playKerberosChallenge 擺的起點）
    kb.classList.add('rise','full');                     // ① 槍棺上推（楣跟著走）
    /* ⚠ ver -1433：這一場宣告了 `bgmOnRise` ＝曲子**從這一刻**起（見 `riseEarly`）。 */
    if(riseEarly()) riseCue();
    /* 吊墜：門往上竄，它因為慣性落後 → 先往外盪（ver -411）。起步這一下最輕。 */
    kerbPendSwing(9, 2.0);
    t+=KERB_T.rise;
  }
  at(t,()=>{                                             // ② 撞頂：震動＋門縫透出十字亮光
    /* ⚠ 戰鬥音樂在**撞頂之後**才進（ver -356，Ray 指定；-355 曾放在「開始上推」那一瞬）。
       上推那一秒還是劇情的餘韻，音樂壓在撞擊上等於把那一下的重量分掉；
       撞頂＝門被頂開的那一刻，音樂從這裡起來才是「戰鬥開始」。
       ⚠ ver -1433：卡上寫 `bgmOnRise` 的那幾場**已經在上推那一瞬播過**，這裡跳過
         （再叫一次是同一首，`playBgm` 會當成同曲 —— 但那就有兩個播放點了，鐵律 7）。 */
    if(!riseEarly()) riseCue();
    /* 門已經蓋滿整個畫面：原本的對話場景（背景／背景動畫／插圖／立繪）在這一刻就清掉（12-15 A.L.「推棺到頂以後就要把原本的對話背景清掉」）。
       拔掉的是 stopKerberos（close 也走它）。 */
    st.classList.add('kerb-top');
    hap.kerbThud();              // 撞頂：全場最重的一下（ver -398，Ray 指定）
    kerbPendSwing(22, 2.6);      // 吊墜也是：撞頂＝甩得最兇的那一下（ver -411）
    st.classList.remove('shake','hold'); void st.offsetWidth; st.classList.add('shake');
    kerbTimers.push(setTimeout(()=>st.classList.remove('shake'), KERB_T.thud));
    kb.classList.remove('glow'); void kb.offsetWidth; kb.classList.add('glow');
    /* 齒輪聲**從撞頂就開始**（Ray 指定）——機關是撞到頂才被頂開的，
       聲音比畫面早一步起來才像「裡面的東西動起來了」。收在旋轉結束（見下）。 */
    try{ const g=src('gear'); kerbGear = g ? SFX.playCue(g, 1) : null; }catch(e){ kerbGear=null; }
  });
  t+=200;
  at(t,()=>{                                             // ③ 解鎖：四向鉚釘依次彈開＋冒煙，箭微幅外推
    se('arrow'); kb.classList.add('unlock');
    KERB_RIVETS.forEach((k,i)=>kerbTimers.push(setTimeout(()=>{
      if(i===0) se('steam');        // 噴氣聲只在**第一顆**跳開時（Ray 指定），四顆各播會糊成一片
      kerbPuff(kb.querySelector('.kerb-rivet.'+k));
    }, i*90)));
  });
  t+=KERB_T.rivet + 90*3;
  /* ④ 圓盤浮起＋旋轉 180°（圓心不動）。齒輪聲跟著轉動起訖 —— 素材 6.9 秒，
     不收的話門都開完了還在轉，所以用 playCue 拿把手，轉完斜降收掉。 */
  at(t,()=>{ kb.classList.add('lift'); sparkRing(Math.PI); });   // 轉 180°：沿外緣擦出圓形火花（ver -2211）
  t+=KERB_T.lift;
  at(t,()=>{ if(kerbGear){ kerbGear.stop(220); kerbGear=null; } });
  at(t,()=>{                                             // ⑤ 讓出舞台 → 底下開戰
    st.classList.add('kerb-open');
    onGap&&onGap();
    gatePause();   // 開戰即押住（同一拍，計時器一毫秒都不偷跑）；門全開放行（ver -466）
  });
  t+=260;                                                // 給底下一拍把畫面建起來
  const openAt = t;
  at(t,()=>{ kb.classList.add('open'); kerbPendSwing(15, 2.2); });   // ⑥ 開門（吊墜跟著甩）
  /* 開門音：可聞段收在 1921ms，要讓它**結束在門全開的那一刻** → 往回推。
     推出來的時間點通常落在旋轉那一段，與齒輪重疊 —— Ray 說可以重疊。
     ⚠ 夾在 0 以上：畫面時序若被縮短到比音檔還短，就從頭播（寧可提前，不要不播）。 */
  at(Math.max(0, openAt + KERB_T.open - KERB_SE_T.openTail), ()=>se('open'));
  t+=KERB_T.open;
  at(t,()=>{ gateResume(); onDone&&onDone(); });          // 門全開 → 計時開始（ver -466）
}

/* ══ 飛行頁交棒過來的那一場：門是**在飛行頁推上來的**（ver -387（-893 前用詞））══════════
   飛行頁與主遊戲是兩個 HTML，中間隔著一次跳頁 —— 所以上推在那邊演完，這邊接手時
   槍棺已經蓋滿畫面。這兩支就是那個交棒：
     `showKerbGate()`        擺出「已推到頂」的靜止畫面（讀取期間玩家看到的就是它）
     `playKerberosFromRisen` 接著演完（撞頂 → 解鎖 → 圓盤 → 開門）
   ⚠ 為什麼要有一顆「點一下」擋在中間：跳頁＝新的 document，音訊要**這一頁的**
     使用者手勢才解得開（iOS 一定要）。門的齒輪／開門音、戰鬥 BGM 全靠它。
   ⚠ 舞台要自己開（`on` ＋ `story-on`）：這條路徑不經過 `open()`，劇情層本來是收著的。 */
export function showKerbGate(geom){
  const st=$('storyStage'), kb=$('kerb');
  if(!st || !kb) return;
  /* 飛行頁量好的門幾何（內嵌模式會帶過來）。沒帶就照自己的公式算。 */
  kerbForce = (geom && geom.Wd>0 && isFinite(geom.top)) ? { Wd:geom.Wd, top:geom.top } : null;
  kerbNoPend = true;   // 飛行交棒來的門不掛吊墜（ver -485，Ray 指定）
  stopKerberos();
  st.classList.add('on');
  /* ⚠ `kerb-gate`：這一段**沒有劇情**，所以對話框、離開鈕、跳段鈕都要收掉 ——
     舞台一 `.on` 那三個是預設出現的（空的對話框浮在門中間、✕ 讓玩家逃出這一拍）。
     一路留到門全開才拿掉（見 playKerberosFromRisen）。 */
  st.classList.add('kerb-gate');
  document.body.classList.add('story-on');
  layoutKerberos();
  kb.classList.add('kerb-instant');
  kb.classList.add('rise','full');
  void kb.offsetWidth;
  kb.classList.remove('kerb-instant');
}
/* 挑戰的推棺開戰（`playKerberosChallenge`，ver -2225）已撤（ver -3132，挑戰回收）。 */
export function playKerberosFromRisen(onGap, onDone){
  const st=$('storyStage');
  if(st) st.classList.add('on','kerb-gate');
  document.body.classList.add('story-on');
  playKerberos(onGap, ()=>{
    if(st) st.classList.remove('kerb-gate');
    kerbForce=null;                 // ⚠ 用完就清：不清的話之後的劇情場次會沿用飛行頁那組尺寸
    onDone&&onDone();
  }, { fromRisen:true });
}

/* ══ 金屬磨擦火花（ver -366，關門演出用）══
   ⚠ 掛在 `#kerbSmoke`（門的子元素）——與煙同一個容器，理由也一樣：火花要跟著門走，
     掛在舞台上的話門在動、火花站著不動。
   ⚠ 與煙的差別寫在 CSS：煙是慢的灰團，火花是**快、亮、帶重力**的細粒
     （0.5 秒內落完），否則兩者會讀成同一種東西。 */
function kerbSpark(cx, cy, n, spread){
  const box=$('kerbSmoke'); if(!box) return;
  n=n||8; spread=spread||34;
  for(let i=0;i<n;i++){
    const p=document.createElement('b');           // <b>＝火花，<i>＝煙（CSS 分開）
    p.style.left=cx+'px'; p.style.top=cy+'px';
    p.style.setProperty('--sx', ((Math.random()*2-1)*spread).toFixed(0)+'px');
    p.style.setProperty('--sy', (-6-Math.random()*22).toFixed(0)+'px');
    p.style.animationDelay=(Math.random()*90|0)+'ms';
    box.appendChild(p);
    kerbTimers.push(setTimeout(()=>p.remove(), 800));
  }
}
/* 元素中心（門座標）→ 火花。 */
function sparkAt(el, n){
  const dr=$('kerbDoor'); if(!el||!dr) return;
  const r=el.getBoundingClientRect(), d=dr.getBoundingClientRect();
  kerbSpark(r.left-d.left+r.width/2, r.top-d.top+r.height/2, n||6, 26);
}
/* 中縫：沿著門縫灑一排（兩扇金屬互相磨過去）。 */
function sparkSeam(){
  const dr=$('kerbDoor'); if(!dr) return;
  const w=dr.getBoundingClientRect().width, h=dr.getBoundingClientRect().height;
  const x=KERB_META.seam*w;
  for(let i=0;i<7;i++) kerbTimers.push(setTimeout(
    ()=>kerbSpark(x, h*(0.18+0.1*i), 5, 20), i*70));
}
/* ══ 團徽旋轉時沿外緣擦出圓形火花（ver -2211，Ray：「槍棺的團徽旋轉時要擦出圓形火花」）══
   ⚠ ver -2224（Ray：「槍棺的團徽火花退回第一板」）：-2212～-2217 的「奇異博士傳送門式噴濺火光」（canvas 粒子）整段撤掉，回到這一版。
   轉動期間每 40ms 在外緣**三個等分點**各噴一顆，三個點跟著團徽一起轉（同一條緩動），
   火花沿**切線**甩出去 —— 一路拖出來就是一圈圓形的火花軌跡，像金屬盤在框上磨。
   `sweep` ＝這一次轉幾弧度（正＝順時針，與 CSS 的 rotate 同向）；`dur` ＝轉多久（＝CSS 的 .9s）。
   ⚠ 火花掛在 `#kerbSmoke`（門的子元素，同 kerbSpark）：門在動火花跟著走。 */
const KERB_SPIN_MS = 900;   // ＝ style.css `#kerbPlate` 的 transition .9s（改一邊要改另一邊）
function sparkRing(sweep, dur){
  const dr=$('kerbDoor'), pl=$('kerbPlate'), box=$('kerbSmoke'); if(!dr||!pl||!box) return;
  dur=dur||KERB_SPIN_MS;
  const r=pl.getBoundingClientRect(), d=dr.getBoundingClientRect();
  const cx=r.left-d.left+r.width/2, cy=r.top-d.top+r.height/2, R=r.width*0.5;
  const dir = sweep>=0 ? 1 : -1, a0 = Math.random()*Math.PI*2;
  const ease = p => 1-Math.pow(1-p, 3);          // 轉得快的頭段火花密、尾段收斂
  const step=40, n=Math.ceil(dur/step);
  for(let i=0;i<n;i++) kerbTimers.push(setTimeout(()=>{
    const p=i/n, a=a0+sweep*ease(p), heat=1-p*0.7;
    for(let k=0;k<6;k++){                          // 三個點 × 每點兩顆
      const ak=a+Math.floor(k/2)*Math.PI*2/3+(Math.random()*2-1)*0.06, px=cx+Math.cos(ak)*R, py=cy+Math.sin(ak)*R;
      const v=(30+Math.random()*30)*heat;
      const s=document.createElement('b'); s.className='ring';
      s.style.left=px+'px'; s.style.top=py+'px';
      s.style.setProperty('--sx', (-Math.sin(ak)*v*dir + (Math.random()*2-1)*5).toFixed(0)+'px');
      s.style.setProperty('--sy', ( Math.cos(ak)*v*dir + (Math.random()*2-1)*5).toFixed(0)+'px');
      box.appendChild(s);
      kerbTimers.push(setTimeout(()=>s.remove(), 800));
    }
  }, i*step));
}
/* 圓盤：沿著紋章外緣灑一圈（機構轉回去時的摩擦）。 */
function sparkPlate(){
  const dr=$('kerbDoor'), pl=$('kerbPlate'); if(!dr||!pl) return;
  const r=pl.getBoundingClientRect(), d=dr.getBoundingClientRect();
  const cx=r.left-d.left+r.width/2, cy=r.top-d.top+r.height/2, R=r.width*0.5;
  for(let i=0;i<8;i++){
    const a=Math.PI*2*i/8;
    kerbTimers.push(setTimeout(()=>kerbSpark(cx+Math.cos(a)*R, cy+Math.sin(a)*R, 4, 18), i*55));
  }
}

/* 門的音效（模組級，兩支原地演出與關門都用它）。⚠ 查不到就安靜跳過（見 playKerberos）。 */
function kerbSe(k){
  const u = KERB_SFX[k] ? KERB_SE_DIR+KERB_SFX[k]+'.'+(KERB_SFX_EXT[k]||'m4a') : null;
  if(!u) return;
  try{ SFX.play(u, fileGain(u)); }catch(e){}
}

/* ══⚠⚠ 城鎮戰：**在控制盤高度原地開／關**（ver -587（-893 前用詞），Ray：「雜怪 hp 清零後槍棺
   在原高度閉棺成為控制板，移動後遭遇下一個怪時直接原高度開棺不上彈，
   露出數字面盤」）══════════════════════════════════════════════════════════
   整張戰鬥地圖是**同一場**（§ 上面那一段），所以格與格之間不該再演一次
   「上推 → 撞頂 → 解鎖 → 圓盤 → 開門」的完整儀式 —— 那是「一場戰鬥開始了」的儀式。
   中間只演**門**：開＝露出數字面盤、關＝變回控制板。
   ⚠⚠ **「原高度」＝控制盤高度**：不加 `rise`/`full`（那兩個才是上推）。
     戰鬥期間槍棺根本不在畫面上（舞台是收著的），所以起始狀態由這兩支自己擺 ——
     擺在控制盤高度，玩家看到的就是「面盤打開／闔上」，中間沒有位移。
   ⚠ `kerb-open` 讓舞台透明並藏起場景各層 —— 門一開，底下 `#app` 的數字盤就露出來。
   ⚠ 不演解鎖與圓盤（`unlock`/`lift`）：那是「上彈」的一部分，Ray 明說不上彈。
     紋章與左半扇是同一個剛體（ver -389），所以不掀圓盤也不會把紋章撕成兩半。 */
export function playKerberosInPlace(onGap, onDone){
  const kb=$('kerb'), st=$('storyStage');
  if(!kb || !st){ onGap&&onGap(); onDone&&onDone(); return; }
  stopKerberos(); layoutKerberos();
  kerbPlaying=true;
  clearInterval(typing); typing=null;
  const bub=$('storyBubble'); if(bub) bub.style.visibility='hidden';
  const at=(ms,fn)=>kerbTimers.push(setTimeout(fn,ms));
  st.classList.add('on','kerb-open');
  document.body.classList.add('story-on');
  onGap&&onGap();
  gatePause();                       // 同 playKerberos：門沒全開，戰鬥不計時（ver -466）
  at(60,()=>{ kb.classList.add('open'); kerbPendSwing(15,2.2); kerbSe('open'); });
  at(60+KERB_T.open, ()=>{ gateResume(); kerbPlaying=false; onDone&&onDone(); });
}
/* 原地閉棺 → 成為控制板（同上那一段的說明）。 */
export function playKerberosShut(onDone){
  const st=$('storyStage'), kb=$('kerb');
  if(!st || !kb){ onDone&&onDone(); return; }
  stopKerberos();
  st.classList.add('on','kerb-open');
  document.body.classList.add('story-on');
  layoutKerberos();
  /* 起始＝「開著、在控制盤高度」。⚠ 要在 `kerb-instant` 之下擺，
     否則一掛上 class 就會從關著的狀態先演一次開門（同 playKerberosClose）。 */
  kb.classList.add('kerb-instant');
  kb.classList.add('open');
  void kb.offsetWidth;
  kb.classList.remove('kerb-instant');
  kerbPlaying=true;
  const at=(ms,fn)=>kerbTimers.push(setTimeout(fn,ms));
  at(0,()=>{ kb.classList.add('kerb-shut'); kb.classList.remove('open');
             kerbPendSwing(15,2.2); kerbSe('clip'); sparkSeam(); });
  at(KERB_T.open, ()=>{
    kb.classList.remove('kerb-shut');
    st.classList.remove('kerb-open');   // 場景各層回來 ＝ 變回城鎮的控制板
    kerbPlaying=false;
    onDone&&onDone();
  });
}

/* ══ 關門：**進場那一套的倒放**（ver -366，Ray 指定）══════════════════════
   戰鬥打完 → 兩扇從兩邊合上 → 倒置的紋章轉回並縮小 → 箭與鉚釘依次扣回
   → 上一層黑透遮罩 → 交給結算。每一步都有金屬磨擦火花；**沒有蒸氣**。
   ⚠ 進場結束時舞台已經被 `close({keepBgm:true})` 收掉了，所以這裡要**重新開場**：
     `on` ＋ `kerb-open`（那個 class 會把場景各層與對話框藏起來，只留門）。
   ⚠ 擺「門是開著的」這個起始狀態時要先關掉過場（`kerb-instant`），
     否則一掛上 class 就會從關著的狀態演一次開門。
   ⚠ 收尾要把舞台收掉再叫結算：劇情層是 z-8300，比結算頁（banner z-30）高，
     不收的話門會蓋在結算上面。 */
export function playKerberosClose(onDone){
  const st=$('storyStage'), kb=$('kerb');
  if(!st || !kb){ onDone&&onDone(); return; }
  stopKerberos();
  st.classList.add('on','kerb-open');
  document.body.classList.add('story-on');
  layoutKerberos();
  kb.classList.add('kerb-instant');
  kb.classList.add('rise','full','unlock','lift','open');
  void kb.offsetWidth;                       // 讓「開著」的狀態先落地，再開過場
  kb.classList.remove('kerb-instant');
  kerbPlaying=true;
  const at=(ms,fn)=>kerbTimers.push(setTimeout(fn,ms));
  const se=k=>{ const u=(KERB_SFX[k] ? KERB_SE_DIR+KERB_SFX[k]+'.'+(KERB_SFX_EXT[k]||'m4a') : null);
    if(u) try{ SFX.play(u, fileGain(u)); }catch(e){} };   // 同上（ver -441）
  let t=0;
  /* ① 兩扇合上。⚠ **紋章、箭、鉚釘與左半扇是同一個剛體**（Ray 指定）—— `kerb-shut`
     把門的過場曲線（與零延遲）借給那三組，不借的話它們會掉回自己那條帶回彈、帶逐顆
     延遲的曲線，四顆零件先飛回去、門才關上（見 style.css 那一段的說明）。 */
  at(t,()=>{ kb.classList.add('kerb-shut'); kb.classList.remove('open'); kerbPendSwing(15, 2.2);
             se('clip'); sparkSeam(); });                                   // ① 兩扇合上
  t+=KERB_T.open;
  at(t,()=>{                                                              // ② 紋章轉回並縮小
    /* ⚠ `kerb-shut` 與 `lift` 一起拿掉：接下來兩拍（紋章轉回並縮小、箭與鉚釘依次扣回）
       各自該用本來那條帶回彈、帶逐顆延遲的曲線 —— 借門的曲線只到上一拍為止。 */
    kb.classList.remove('kerb-shut','lift'); se('clip'); sparkPlate(); sparkRing(-Math.PI);   // 轉回去也擦（ver -2211）
    /* ⚠ 副檔名要跟上面那支 `se()` 同一套 —— 寫死 `.mp3` 在 -384 全部轉 m4a 之後就 404 了。 */
    try{ const g=KERB_SE_DIR+KERB_SFX.gear+'.'+(KERB_SFX_EXT.gear||'m4a'); kerbGear=SFX.playCue(g,1); }catch(e){ kerbGear=null; }
  });
  t+=KERB_T.lift;
  at(t,()=>{ if(kerbGear){ try{ kerbGear.stop(220); }catch(e){} kerbGear=null; } });
  at(t,()=>{                                                              // ③ 箭與鉚釘依次扣回
    kb.classList.remove('unlock'); se('clip');
    KERB_RIVETS.forEach((k,i)=>kerbTimers.push(setTimeout(
      ()=>sparkAt(kb.querySelector('.kerb-rivet.'+k)), i*90)));
    KERB_ARROWS.forEach((k,i)=>kerbTimers.push(setTimeout(
      ()=>sparkAt(kb.querySelector('.kerb-arrow.'+k)), i*90)));
  });
  t+=KERB_T.rivet + 90*3;
  at(t,()=>{ st.classList.add('kerb-veil'); });                           // ④ 黑透遮罩
  t+=460;
  at(t,()=>{                                                              // ⑤ 收舞台 → 結算
    kerbPlaying=false;
    st.classList.remove('on','kerb-open','kerb-veil');
    document.body.classList.remove('story-on');
    stopKerberos();
    onDone&&onDone();
  });
}

/* ══ 演一句 ══ */
function renderLine(){
  const line = cur.lines[lineIdx];
  if(!line) return;
  /* 這一拍的水平翻轉（ver -1898，Ray：「立繪編輯的翻轉只是轉那一拍的圖而已」）：拍上寫 `flip:true`
     ＝說話者（或 portrait.char）這一拍的立繪左右翻；翻了就一直翻到她下台（ver -2148，見下）。與圖本身的 `flip`（畫反了）是 XOR。 */
  /* ⚠ ver -2146（Ray：「翻轉的角色，在暗調的時候也一樣翻轉」）：翻過的人**換別人講話（她被壓暗）時照樣翻著**，
     **一直翻到她下台**（兩個槽都不是她）才收掉（ver -2148 Ray 改定；-2146 原本是「她自己的下一拍沒寫 flip 就翻回」）。
     「她自己的拍」＝說話者或 portrait.char 是她（旁白／主角空白框不算）。 */
  { const fc=(line.portrait && line.portrait.char) || line.speaker;
    if(line.flip) beatFlip.add(fc);   // 翻了就一直翻到下台（ver -2148，Ray）—— 自己的下一拍沒寫 flip 也不翻回
    /* 每個人各記各的（ver -2147，Ray：士兵翻了、下一句賽西莉也翻，士兵又轉回去 —— 以前只記得一個人）。 */
    for(const w of [...beatFlip]) if(w!==fc && slot.L!==w && slot.R!==w) beatFlip.delete(w); }
  beatEyesWho = line.eyes ? ((line.portrait && line.portrait.char) || line.speaker) : null;
  beatEyes = line.eyes || null;
  { const who=(line.portrait && line.portrait.char) || line.speaker;   // 她自己的這一拍才重新決定淚眼（見 heldTear）
    if(who){ if(beatEyesWho===who && eyefx.eyesOf(beatEyes).fx==='tear') heldTear[who]=true; else delete heldTear[who]; } }
  eyesRefresh();   // 圖沒換的人也要換到這一拍的眼睛（換圖的人等 onload 那一刻自己綁）
  tuneEnsure();   // 管理人的 ✎／立繪鈕（ver -1828：沒有立繪的拍也要掛得上）
  /* ══⚠⚠ **換一拍就先停上一拍的打字機**（ver -1127）══
     -1062 把它補在空框與演出拍那兩個分支裡，但那是「哪幾種拍會出事」的清單 ——
     清單就是會漏（黑幕底下延後的 `reveal`、`goto`／`label` 跳轉、閘門自己 advance
     這幾條都不經過那兩個分支，卻一樣把框交給了下一拍）。
     規矩是「**這一拍開始了，上一句就不准再往框裡打字**」，所以收在**唯一的入口**
     （鐵律 8）：有台詞的那一拍照樣會被 `typeOut` 重設，這一行對它是冪等的。 */
  stopTyping();
  if(line.cg) cgBeatAt = Date.now();   // 插圖拍的起點（cgBeatBusy 的保險用，ver -2908）
  lookAheadBattle();   // 戰前預載的起點（ver -3064）
  stopFx();       // 上一拍的演出（掃射／持續抖動）到此為止，別讓它蓋到這一句上
  flushCgFade();  // 上一拍的黑幕若還沒收，**立刻做完**（見 cgFade 的說明），不要取消
  /* ⚠ 上一拍**還沒演的立繪指令**要先補完（ver -430）：`stopFx()` 只是把計時器清掉，
     那一拍的「誰上台、誰下台」還在 `pendingReveal` 手上 —— 不補就是立繪殘留。
     ⚠ 正常路徑上 `advance()` 已經先補過了，這一道是給**不經過 advance** 的入口
       （`goto`／`label` 跳轉、讀取閘門自己 advance）用的保險。
     ⚠ 補完要把打字機收掉：`reveal` 的尾巴會開始打**上一句**的字，而這一句若是
       空框／演出拍就只寫 `textContent=''`、不會去停那個 interval —— 舊句子會一個字
       一個字爬回新的框上。 */
  if(flushReveal()){ clearInterval(typing); typing=null; onTyped=null; }

  /* ── 插入戰鬥（ver -321）───────────────────────────────────────────
     ⚠ story.js **不 import 戰鬥模組**（單向資料流：劇情不該知道戰鬥怎麼跑）。
       改由 main.js 用 setBattleHandler 注入一支發動函式，並負責在戰鬥結束、
       回到首頁時把劇情從 `resume` 這個位置接回去。
     ⚠ 交棒前要先把舞台收掉，否則劇情層（z-index 8300）會蓋住戰鬥畫面。
     ⚠ 收掉時**不要接回首頁 BGM** —— 戰鬥有自己的曲子，接回去會打架。 */
  /* 讀取頁：`{ load:'sceneId' }` —— 擋畫面把那個場景的素材抓完再往下演。
     ⚠ 它自己會 advance()，所以這裡直接 return，不要再走下面的演出流程。 */
  if(line.load){ runLoadGate(line.load); return; }

  /* 跳到某一個 `label`（ver -377）。用途：分歧演完之後跳過另一支、回到合流點。
     ⚠ 找不到就當作這一段結束 —— 打錯字要看得出來，不要靜靜地演下去。 */
  /* ══ 條件拍（`onlyIf` / `skipIf`，ver -656）══════════════════════════════
     這一拍要不要演，看一支旗標：`onlyIf` ＝旗立著才演、`skipIf` ＝旗立著就跳過。
     ⚠ 為什麼需要：同一段對白會被走第二次（店裡的「射擊挑戰」可以一直挑），
       而第二次之後有些拍不該再出現（獎品已經領過了、費用已經免了）。
       腳本層用旗標表達「這一次跟上一次不一樣」，不必為此複製一份對白（鐵律 7）。
     ⚠ 它**只跳過這一拍**，不是跳到別的地方 —— 要跳走請用 `goto`。
       配 `{ end:true, onlyIf:'…' }` 就是「某個條件下這一段提早結束」。
     ⚠ 條件是 progress 的旗標（唯一的真相），不接受任意運算式：
       腳本是資料，資料裡不放程式。 */
  /* ⚠⚠ **寫成陣列＝「任一支成立」**（ver -1484）：`onlyIf:['a','b']` ＝ a 或 b 立著
     才演、`skipIf:['a','b']` ＝ 其中一支立著就跳過。
     ⚠ 單值的行為一個字都沒變（向後相容）。
     ⚠ 為什麼是「或」不是「且」：`need` 那一族（`needOk`）已經是**且**了 ——
       兩種語意各有一個入口，不要在同一個欄位裡混（鐵律 7）。 */
  const _anyFlag = v => Array.isArray(v) ? v.some(f=>prog.hasFlag(f)) : prog.hasFlag(v);
  /* ⚠⚠ **`onlyIfAll:[…]` ＝「全部成立」才演**（ver -1716，墓門 M1 版的 BA×H 那幾拍：
     要「去過古城」**而且**「走了 H 路線」）。`onlyIf` 的陣列是「或」（上面 -1484 那一條，
     不動它），「且」另開一個欄位 —— 同一個欄位不混兩種語意（鐵律 7）。
     ⚠ 四選一的寫法：BA×H `onlyIfAll:[BA,H]`／BA×一般 `onlyIf:BA, skipIf:H`／
       A×H `skipIf:BA, onlyIf:H`／A×一般 `skipIf:[BA,H]`（skipIf 的「或」正好＝兩支都沒插）。 */
  const _allFlag = v => Array.isArray(v) ? v.every(f=>prog.hasFlag(f)) : prog.hasFlag(v);
  /* ══ `onlyBand`／`skipBand`（ver -1858，羅賽爾稿的「依時間差分」）══ 值是 `clock.band()` 的字面
     （Dawn／Day／Dusk／night／midnight），可給陣列；`'Night'` 同時代表 night 與 midnight。
     ⚠ 看的是**演到這一拍當下**的時段（同背景的時段差分）。 */
  const _bandIs = v => { const b=clock.band(); const L=(Array.isArray(v)?v:[v]).flatMap(x=> x==='Night'?['night','midnight']:[x]);
                         return L.some(x=>String(x).toLowerCase()===String(b).toLowerCase()); };
  if((line.onlyBand && !_bandIs(line.onlyBand)) || (line.skipBand && _bandIs(line.skipBand))) return advance();
  /* ══ `countOf:{of:[旗…], eq|min|max}`（ver -1858，羅賽爾「戰後依第幾個跑劇情」）══
     數 `of` 裡**已插的**有幾支，符合才演。⚠ 同一段裡要數的旗不要在這一段中途插（數到一半會變）——
     插旗放在那一段的最後一拍。 */
  if(line.countOf){
    const c=line.countOf, n=(c.of||[]).filter(f=>prog.hasFlag(f)).length;
    if((c.eq!=null && n!==c.eq) || (c.min!=null && n<c.min) || (c.max!=null && n>c.max)) return advance();
  }
  /* `moneyMin`／`moneyMax`（ver -2294，孤舟島「有錢／沒錢」兩支）：手上的錢達標／不超過才演（看演到這一拍當下）。 */
  if((line.moneyMin!=null && inv.getMoney() < line.moneyMin) ||
     (line.moneyMax!=null && inv.getMoney() > line.moneyMax)) return advance();
  if((line.onlyIf && !_anyFlag(line.onlyIf)) ||
     (line.onlyIfAll && !_allFlag(line.onlyIfAll)) ||
     (line.skipIf &&  _anyFlag(line.skipIf))) return advance();
  /* `tierMin`（ver -858）：**說話者自己的**好感段位達標才演這一拍 ——
     「T2 才多講一句」這種稿（textByTier 換字做不到「多一拍」）。
     段位解析同 lineText（門檻不是等於）。 */
  /* ⚠⚠ `tierWho` 與 `tierMax`（ver -923）：**分支不一定是說話者自己的段位**。
     stage7 古代機械那一段的稿是「（蕾娜T1）… ／（蕾娜T2以上）…」，而**兩條支線裡
     都有諾薇兒的台詞** —— 只看說話者的話，那幾拍就會照諾薇兒的好感分歧，分支會混。
     · `tierWho:'<speaker id>'` ＝看**那個人**的段位（不寫＝說話者自己，舊行為不變）。
     · `tierMax:N` ＝段位**不超過** N 才演（＝「T1 那一條」）。與 `tierMin` 一組。
     ⚠ 兩者都是**門檻**不是等於（同 textByTier 的規約）：T1 那一條寫 `tierMax:1`、
       T2 以上那一條寫 `tierMin:2`，日後多一段 T3 不必回頭改。 */
  if(line.tierMin!=null || line.tierMax!=null){
    const who = line.tierWho || line.speaker;
    const k = SPEAKERS[who] && SPEAKERS[who].art;
    const t = k ? prog.tierOf((prog.getAffection()||{})[k] || 0) : 0;
    if(line.tierMin!=null && t < line.tierMin) return advance();
    if(line.tierMax!=null && t > line.tierMax) return advance();
  }

  histPush(line);   // 管理人回播用的快照（這一拍套用之前的狀態，見 rewindLine）
  if(line.goto){
    const at=indexOfLabel(cur.lines, line.goto);
    if(at<0){ console.info('[story] 沒有這個 label：', line.goto); return endScene(); }
    lineIdx=at; return renderLine();
  }

  /* ══ 這一段到此為止（`{ end:true }`，ver -655）══════════════════════════
     分歧的**收尾**：一條支線講完了，而它後面還躺著另一條支線的拍。
     ⚠ 為什麼需要它：`goto`／`label` 只做得到「跳到某一拍」，做不到「結束」——
       兩條支線沒有共用結尾時（北方泊地槍店：拒絕／失敗一句話就結束，
       挑戰成功還有十幾拍），先講完的那一條就會**掉進**另一條裡。
       以前的作法是 `goto` 到一個不存在的 label（靠 `endScene` 的退路收場）——
       那會印一行「沒有這個 label」的警告，把真正的打錯字淹掉。 */
  if(line.end){ applyPersist(line); return endScene(); }

  /* ══ 選項（ver -396）══ 這一拍是**閘門**：列出幾個選擇，點下去跳到那個 `label`。
     ⚠ 不出對話框 —— 前一句就是問句，選項是**回答**，再包一層框只會多一次點擊。 */
  if(line.choice){
    /* ⚠⚠ **選項要停自動播放**（ver -940，Ray 指定的兩個例外之一）：那一拍是要
       玩家做決定的，自動播下去等於幫他選了。⚠ 加速也一起關（同一個理由）。 */
    stopModes();
    applyPersist(line);
    openChoice(line.choice, to=>{
      const at=indexOfLabel(cur.lines, to);
      if(at<0){ console.info('[story] choice 指到不存在的 label：', to); return advance(); }
      lineIdx=at; renderLine();
    });
    return;
  }

  /* ══ 輸入主角名與暱稱（ver -395）══ 這一拍是**閘門**：不出對話框，
     填完按確定才往下走。⚠ 只演一次由腳本自己保證（它在 `once` 的段落裡）。 */
  if(line.nameInput){
    applyPersist(line);            // 這一拍還是可以帶背景／立繪的變化
    openNameInput(()=>advance());
    return;
  }

  /* ══ 操作提示（`hint`，ver -424，Ray：「操作提示，雪鐵龍指示點擊吊飾進入整備畫面」）══
     一個**閘門拍**：指著畫面上某個東西，玩家真的去點過（或點掉提示）才往下走。
     ⚠ 目標寫成**代號**（`pend`／`gear`）不是選擇器 —— 腳本不該知道 DOM 的 id。 */
  if(line.hint){
    applyPersist(line);
    openHint(line.hint, ()=>advance());
    return;
  }

  /* ══ 翌日（`dayBreak`，ver -899，Ray 的稿：「三秒黑淡入淡出／翌日（黑透遮罩）」）══
     一個**閘門拍**：黑透的罩子上寫「翌日」，底下一行是**完整的年月日與時刻**，
     點畫面任一處收掉才往下演。
     ⚠ 那三秒黑用**既有的** `fadeOut:3000`／`fadeIn:3000`（ver -739 就有了）——
       這一拍只負責那張卡，不要再造第二套慢黑幕（鐵律 8）。寫法：
         { fadeOut:3000, auto:3200 }              ← 三秒黑下去
         { dayBreak:true, clockToNext:6, bg:'…' } ← 黑幕底下換景＋推時鐘，出卡
         { fadeIn:3000, auto:3200 }               ← 三秒亮回來
     ⚠ `applyPersist` 排在出卡**之前**：這一拍要換的背景／推的時鐘都在黑幕底下做完，
       卡上那一行日期才印得出**跳完之後**的時間（同 `clockToNext` 排在情境卡之前）。
     ⚠ 字面寫在**資料**上（鐵律 1）：`dayBreak:true` ＝「翌日」，
       要別的說法就寫 `dayBreak:'三日後'`。 */
  if(line.dayBreak){
    applyPersist(line);
    /* ⚠ **台上要空、框要收**：這是一個換幕的分隔，上一幕的人與那一句話不該印在
       翌日的卡上（對話框 z-7 在卡之上，不收的話字會浮在「翌日」上面）。 */
    clearCast(); hideBubble();
    const t = (typeof line.dayBreak==='string') ? line.dayBreak : i18nT('翌日');
    /* `dayPlace`（ver -2308，Ray：「睡覺完加一個日期地點的遮罩 標六天後」）＝小字那一行後面接地點。 */
    showTitleCard({ title:t, sub:clock.dateText()+'　'+clock.timeText()+(line.dayPlace ? '　'+line.dayPlace : ''), opaque:true },
                  ()=>advance());
    return;
  }
  /* 出航：交給啟動層開飛行頁（`setFlightOpener` 注入）。⚠ 這一拍之後劇情就結束了。 */
  if(line.goFlight){
    /* ⚠ 旗標要**在開飛行頁之前**寫下去（ver -425）：讀取頁的說明者是由
       `config.loadingHost.flag` 當場判的（`set_sail` → 蕾娜）。寫在後面的話
       那一頁已經決定好說明者了，這一趟還是芙蕾雅。 */
    applyPersist(line);
    /* ⚠⚠ **走之前把插圖清掉**（ver -428）：插圖是**持續狀態**（§6.5）——
       不清的話飛行頁一收（按返回／打完回來）畫面上就是那張船的插圖卡在城鎮前面。
       這一拍之後劇情就結束了，清場是**這一拍**的責任，不要求腳本記得寫 `cg:null`
       （鐵律 8：一個動作一支實作）。
       ⚠ 不走 `cgFade`：那要 CG_FADE_MS 才收得掉，而下一格畫面就是飛行頁的讀取頁 ——
         直接拿掉最乾淨（Ray：「用加載頁洗掉」）。 */
    flushCgFade(); stageCg=null; stopCgAnim(); setImg($('storyCg'), '');
    stageCgBack=null; setImg($('storyCgBack'), '');   // 中景也是持續狀態（ver -870）
    { const el=$('storyCgBack'); if(el){ cgBackBox(el, null); el.classList.remove('enemy-purge'); } }
    groundShadow.hide($('storyCgBackShadow'));
    { const el=$('storyCgBack');                                   // 連縮放與降臨一起收（-1413／-1414）
      if(el){ el.style.transform=''; el.style.removeProperty('--rise-k');
              el.style.removeProperty('object-fit');          // 連 fit 一起收（ver -1420）
              el.classList.remove('enemy-rise','enemy-unpurge'); } }
    clearCast(); hideBubble();
    if(flightOpener){ endScene(); try{ flightOpener(line.goFlight); }catch(_){} return; }
    console.info('[story] 沒有註冊飛行頁開啟器，跳過 goFlight');
    return advance();
  }

  /* ══ 安全區：閉棺結算（ver -913；-914 補上「閉棺」那一段，見 setSettleHandler）══
     `{ settle:true }` ＝把畫面交給結算頁；回程與 `line.battle` 完全同一套
     （`storyResume` → `resumeFrom`），所以續播位置照那邊的寫法組。
     ⚠⚠ **一定要演關門**（ver -914，Ray：「應該是閉棺，結算，盤面早就清掉了，
       棺直接把背景閉掉啊」）——走 **`playKerberosClose`**（＝戰鬥打完上結算的那一套，
       鐵律 8）：兩扇合上 → 紋章轉回 → 鉚釘扣回 → **黑透遮罩** → 收舞台 → 結算。
       · -913 那一版偷懶不演門（理由是「探索期間棺本來就闔著」），於是結算頁是
         **半透地疊在 `#app` 上** —— 而這條路底下沒有剛打完的那一場，透出來的是
         上一場的殘影。門與那片黑透遮罩本來就是這一段的「幕」，不演就會露出後臺。
       · 所以**不要**在這裡自己 `close()`：那一支的第 ⑤ 步會收舞台，收完才叫結算
         （結算頁住在 `#app`，而 `#storyStage.on` 時 `#app` 整層 `visibility:hidden`）。 */
  /* ══ 料理那一拍（ver -953，Stage8）══ `{ cook:'<菜id>' }`
     ⚠⚠ **帳與演出分開**：扣食材／記「吃過了」走注入的 `cookHandler`（＝`loot.cookDish`，
       廚房介面那顆「煮」走的是同一支，鐵律 8）；演出走 `playCooking`（也是同一支）。
     ⚠ 沒註冊 handler 就當**第一次**演一遍：那是開發時直接跑腳本的情形，
       演出照演比整段卡住好（同其他 handler 缺席時的作法）。
     ⚠ 對話框要先收：它會留著上一句的字壓在演出下面。 */
  /* `{ boon:'<菜id>' }` ＝那一道的加成大字（ver -953）。見 showBoon 的說明：
     它與 `cook` 是**兩拍**，因為稿上中間夾著四句台詞。 */
  if(line.boon){
    /* ⚠ **沒有真的加到就不要報**：玩家可能在這一段之前就自己去廚房煮過同一道
       （加成只算一次）。那時照報一次「＋40」是騙人的。
       ⚠⚠ ver -1659：判準由 `lastCookFirst` 換成 **`lastCookGain>0`** —— 金額現在
         不只一個來源（那一道的 40 ＋ 這一輪第一餐的 40），「第一次煮」與
         「真的加到了」已經不是同一件事。問「加了多少」才是問對問題。 */
    if(!(lastCookGain>0)) return advance();
    hideBubble(); showBoon(lastCookGain, ()=>advance()); return;
  }

  /* ══ `{ kitchen:true }` ＝**把菜單交給玩家**（ver -956，Ray：「料理情節是要開菜單
     畫面讓玩家點選可料理的東西」）══
     ⚠ 它是**閘門**：挑一道煮了才往下演（`mustCook`）。演出與帳照舊走同一支
       （`playCooking`／`cookDish`）—— 這一拍只是把「煮哪一道」交還給玩家。
     ⚠ 沒註冊 handler 就跳過（開發時直接跑腳本的情形），不要卡住。 */
  /* ══⚠⚠⚠ **一道都煮不出來 ⇒ 不開選單，跳到 `noMats` 那一段**（ver -1659，Ray：
     「如果身上沒有相應的食材，就不觸發選擇畫面，索菈娜說『跟平常一樣的！』
     瑪莉亞答『好喔』直接料理」）══
     ⚠ 判定**不在這裡算**：story 不認識道具袋。`kitchenHandler` 回 `false`
       ＝「沒得煮，我沒開」（`town.openKitchenForStory` 問 `loot.canCookAny()`，
       鐵律 7）—— 不另開一個注入點。
     ⚠ 台詞走**既有的 label 分歧**（同 `onLose`）：`noMats:'<label>'`。
       那幾句是資料，不是程式（鐵律 1）。
     ⚠ 沒寫 `noMats` 就照舊往下走（選單開不起來也不會卡死 —— 沒有 `mustCook` 的
       閘門效果，`showKitchen` 自己留著「關閉」鈕）。 */
  if(line.kitchen){
    hideBubble();
    if(!kitchenHandler){ console.info('[story] 沒有註冊廚房開啟器，跳過'); return advance(); }
    kitchenOpen=true;
    let opened=true;
    try{ opened = kitchenHandler((id, first, gain)=>{ kitchenOpen=false;
           lastCookGain=gain||0;
           playCooking(id, {}, ()=>advance()); }) !== false; }
    catch(e){ kitchenOpen=false; console.info('[story] kitchenHandler 出錯', e); return advance(); }
    if(!opened){
      kitchenOpen=false;
      if(line.noMats){
        const at=indexOfLabel(cur.lines, line.noMats);
        if(at>=0){ lineIdx=at; return renderLine(); }
        console.info('[story] noMats 指到不存在的 label：', line.noMats);
      }
      return advance();
    }
    return;
  }

  /* `{ cook:'<菜id>' }`。`noAnim:true` ＝**只有聲音、不演料理**（ver -1659）——
     「跟平常一樣的」那一條走它（Ray：「直接料理，但只有聲音沒有料理動畫」）。 */
  if(line.cook){
    hideBubble();
    lastCookGain=0;
    if(cookHandler){ try{ const r=cookHandler(line.cook); lastCookGain=(r && r.gain)||0; }
                     catch(e){ console.info('[story] cookHandler 出錯', e); } }
    playCooking(line.cook, { noAnim:!!line.noAnim }, ()=>advance());
    return;
  }

  if(line.settle){
    stopShake(); stopQuake(); stopTint(); stopSenseBurst();
    /* 免戰（ver -1723，Ray：「免戰是移除一切戰鬥行為，棺都不推，直接跳過」）：結算是戰鬥的收尾，
       沒打過架就沒有帳好結 —— 連關棺都不演，直接下一拍。 */
    if(peaceOn()){ console.info('[免戰] 跳過結算'); return advance(); }
    if(!settleHandler){
      console.info('[story] 沒有註冊結算發動器，跳過 settle');
      return advance();
    }
    if(settleDue && !settleDue()){ console.info('[story] 沒有帳可結（上一場已自帶結算），跳過 settle'); return advance(); }
    const rsm = cur.__adhoc
      ? { adhoc: cur.lines, line: lineIdx+1, done: cur.__done, sides: sideOverride, bgm: stageBgm }
      : { scene: cur.sceneId, line: lineIdx+1, bgm: stageBgm };
    clearCast(); hideBubble();
    playKerberosClose(()=>{
      /* `settleTitle` ＝這一頁的大標（ver -928）：不寫＝安全區那一頁的預設。 */
      try{ settleHandler(rsm, line.settleTitle||null); }catch(e){ console.info('[story] settleHandler 出錯', e); }
    });
    return;
  }

  /* ══ 免戰（ver -1723，Ray：「加入一個免戰選項在設定內，迴避所有戰鬥把三大分支跑一次」）══
     鑰匙＝飛行頁那顆免戰鈕的 `tivot_flight_peace_v1`（`settings.PEACE_KEY`，一份真相），**現讀不快取**。
     開著時這一拍當成**打贏**：跨句演出照進戰鬥的出口收掉、`bgmAfter` 照接（那是「打完之後是什麼氣氛」）、
     直接推進下一拍。⚠ 不經過 combat：`talkOnce`／戰績的帳／檢查點都不會落 —— 它是測試梯子，不是玩法。 */
  if(line.battle && peaceOn()){
    stopShake(); stopQuake(); stopTint(); stopSenseBurst();
    const _bc = GAME_CONFIG.battles && GAME_CONFIG.battles[line.battle];
    let _after = (_bc && _bc.bgmAfter) || null;
    if(_after==='@town') _after = (townBgmFn ? townBgmFn() : null) || null;
    if(_after) ensureBgm(_after);
    console.info('[免戰] 跳過戰鬥（當成打贏）：', line.battle);
    return advance();
  }
  if(line.battle){
    stopShake(); stopQuake(); stopTint(); stopSenseBurst();   // 進戰鬥就停（-638／-664／-1185）
    /* ⚠⚠ **戰鬥要停自動播放**（ver -940，Ray 指定的另一個例外）：畫面要交給玩家打，
       打完回來還開著的話，他剛從戰鬥抬起頭就有台詞自己跑掉了。 */
    stopModes();
    if(!battleHandler){
      console.info('[story] 沒有註冊戰鬥發動器，跳過：', line.battle);
      return advance();
    }
    /* 預載終點（ver -3064）：開棺之前等這一場「開場要看到的」到齊 —— 不准門開了才出怪。
       等的期間點擊無效（advance 擋 battleGateWaiting）；超過半秒才亮讀取小圈，免得每一場都閃一下。 */
    if(battleGateHook && battleGatePass!==line){
      battleGateWaiting=true; const ln=line, at=lineIdx, sc=cur;
      const spin=setTimeout(()=>document.body.classList.add('battle-loading'), 500);
      Promise.resolve().then(()=>battleGateHook(ln.battle)).catch(()=>{}).then(()=>{
        clearTimeout(spin); document.body.classList.remove('battle-loading'); battleGateWaiting=false;
        if(cur!==sc || lineIdx!==at) return;   // 等的期間換了場／離場：這一拍作廢
        battleGatePass=ln; renderLine(); });
      return;
    }
    battleGatePass=null; preloadedBattle=null;   // 這一場開打了：下一場重新起跑
    /* 續播位置。⚠ **臨時段落（城鎮）不是 scene**（ver -375）：`__town` 在 MAIN_SCRIPT 裡
       查不到，照 `{scene,line}` 交棒回來會從主線開頭重播。臨時段落改帶著**那一份台詞**
       與它的收尾回呼一起交棒，由 `resumeFrom` 分流。 */
    /* ⚠ 連**現在在放哪一首**一起交棒（ver -375）：戰鬥有自己的曲子，`close()` 會把
       `stageBgm` 歸零 —— 不帶著回來的話，打完接回劇情時整段都還在放戰鬥曲。 */
    /* `onLose`（ver -377（-893 前用詞））：**這一場可以打輸**，輸了跳到帶那個 `label` 的拍。
       ⚠ 只在戰鬥卡上寫了「可戰敗」（`config.battles[].allowLose`）時才走得到 ——
         其餘場次輸了是 Game Over 回主選單（-376 的規矩），根本不會回到這裡。 */
    /* ⚠ `battleId` 一起帶著（ver -631（-893 前用詞））：回程要問那張卡「打完換哪一首」
       （`bgmAfter`）—— 不帶的話 `resumeFrom` 認不出剛剛打的是哪一場。 */
    const resume = cur.__adhoc
      ? { adhoc: cur.lines, line: lineIdx+1, done: cur.__done, sides: sideOverride, bgm: stageBgm, onLose: line.onLose, battleId: line.battle }
      : { scene: cur.sceneId, line: lineIdx+1, bgm: stageBgm, onLose: line.onLose, battleId: line.battle };
    const id = line.battle;
    /* Kerberos 之門（ver -329）：門開的**縫裡露出的就是戰鬥畫面**，所以順序反過來 ——
       先讓底下開戰（onGap），門才拉開；門全開之後才把劇情層收掉。
       ⚠ 舊寫法是「先 close 再交棒」，那樣門一開只會露出黑幕。
       ⚠ close 一定要等門全開（onDone）—— 提早收掉的話門會憑空消失。 */
    /* 連續戰鬥的第二格起：**原地開棺**（ver -587）—— 不上推、不解鎖、不掀圓盤，
       門在控制盤的高度直接分開，露出底下的數字面盤。 */
    battleCueId = id;
    /* 門全開才放行降臨（ver -875）：gateOpened＝main 注入的 combat.releaseEnemyRise。 */
    const opened=()=>{ close({ keepBgm:true }); if(gateOpened) try{ gateOpened(); }catch(_){} };
    /* ══⚠⚠⚠ **`kerbRise:true` ＝這一拍要推棺**（ver -1622，Ray：「墓主先跑降臨，
       再推棺進入戰鬥，**只有這一拍推棺**」）══
       `gateSkip` 只認得「這一場的 id」（＝同一段連續戰鬥的第二格起原地開棺，ver -587），
       而「這一場是不是那一段戲的高潮」是**腳本**才知道的事 —— 同一張卡
       （`tomb_gk1`）在登場戲要推棺、在追擊戰不要推。
       ⚠ 只能往「要推」的方向覆寫：不寫就照舊問 `gateSkip`（漏寫的下場是原地開棺，
         看得見、無害；反過來預設推棺的話每一格都會演一次完整儀式）。 */
    /* ══⚠⚠ **前一拍劇情已經降臨過，戰鬥裡就不要再降一次**（ver -1715，Ray：「墓主一次戰鬥
       只跑一次降臨音跟咆哮，如果前一拍劇情已跑降臨音進入戰鬥就不要再跑」）══
       -1650 只認「完整推棺」那一條（`kerbRise`）；柱廳第二輪是**原地開棺**（`cgBackRise`
       之後直接 `{battle}`），於是牠在劇情層降完、門一開又在戰鬥裡降一次 —— 鐘聲＋咆哮
       各兩遍。story 不認得 enemy／combat，所以只把事實傳過去（`storyRose`），
       要不要壓由 main／enemy 決定。「前一拍」＝同一段、兩拍之內（中間准有一拍純演出）。 */
    const storyRose = storyRoseBefore();
    if(!line.kerbRise && gateSkip && !gateSkip(id)){
      playKerberosInPlace(()=>battleHandler(id, resume, { kerbRise:false, storyRose }), opened);
      return;
    }
    battleCueId = id;          // 這一場的曲子（ver -614）：撞頂那一拍的 riseCue 要用
    /* ⚠ 第三個參數 ＝**這一拍走的是完整推棺**（ver -1650）：呼叫端用它決定
       「牠要不要在戰鬥裡再降臨一次」。story 不認得 enemy／combat，所以只傳事實。 */
    playKerberos(()=>battleHandler(id, resume, { kerbRise:true, storyRose }), opened);
    return;
  }

  applyPersist(line);
  fireOneShot(line);

  /* ⚠⚠ **插圖轉回對話時，要等畫面全亮才彈出角色與對話框**（ver -351，Ray 指定原則）。
     換插圖／收插圖走的是黑幕（1 秒：淡黑 → 換圖 → 淡回），而立繪與對話框原本是
     **這一拍一開始就上**的 —— 於是它們在黑幕還蓋著時就出現，黑幕一收，畫面上是
     「已經站好的人」，讀起來像少了一拍。等全亮再放人出來，才是一次乾淨的剪接。
     ⚠ 等的長度＝黑幕淡入 + 換圖 + 淡出（CG_FADE_MS×2 再留一點餘裕）。
     ⚠ 這一段包成 `reveal()` 是為了「延後執行」，內容一行都沒改。 */
  /* ⚠⚠ **請人下台要立刻做，不能跟著 `reveal` 延後**（ver -354，Ray：「G2 場景切換時
     仍有諾薇兒立繪殘留」）。走黑幕的那一拍 `reveal` 會等到畫面全亮才跑，於是她是
     **在觀眾眼前**滑出去的 —— 黑幕收起來時她還站著，然後才走。
     要撤的人在黑幕**蓋著的時候**就該撤乾淨。 */
  /* ⚠⚠ `hide:'*'` ＝**把台上的人全撤**（ver -1547，Ray：「你說呢之後撤立繪，
     再放一次 se walk」）。點名一個個寫也做得到，但那是一份**會過期的清單**
     （鐵律 8）：那一拍台上站著誰是**演到那裡才知道**的，腳本寫死一定漏掉某個人，
     而漏掉的下場是「那個人留在台上」——沒有任何錯誤訊息。
     ⚠ 它走**同一支** `leaveSlot`（與具名的 hide、`clearCast` 同一個實作）；
       不碰對話框與 `story-talking`，所以那一拍照樣可以有 `se`／`auto`。 */
  if(line.hide){
    const _ids = (line.hide==='*') ? ['L','R'].map(s3=>slot[s3]).filter(Boolean)
                                   : [].concat(line.hide);
    for(const id of _ids){
      const a3=artOf(id); if(!a3) continue;
      const s3=sideOf(id);
      if(slot[s3]===id) leaveSlot(s3);
      if(shown[id]) shown[id].show=false;
    }
  }
  /* ══⚠⚠ **雙人立繪話講完就撤**（ver -1709，Ray：「雙人立繪話講完就要撤，不然畫面很亂」）══
     「雙人」＝那一張差分寫了 `withChar`（圖裡還有誰，例：索菈娜背著諾薇兒、主角抱著蕾娜）。
     這一拍**與那張圖無關**就請它下台：說話的人不是它、立繪不是指它、也不是圖裡的另一個人。
     ⚠ 沒有台詞也沒有立繪的純演出拍（音效／震動／黑幕，`NARRATION`）不算「別人開口」——
       不撤，否則背景音一響人就先走了。 */
  { const neutral = line.speaker==='NARRATION' && !line.portrait && !(line.text||'').trim();
    if(!neutral) for(const s4 of ['L','R']){
      const w4=slot[s4]; if(!w4) continue;
      const f4=frameOf(w4, shown[w4] && shown[w4].expr);
      if(!f4 || !f4.withChar || !f4.withChar.length) continue;
      /* ⚠ `duoStay`（ver -1802，Ray：「對話中不退出，直到出 shoot 後立繪才撤出」）＝這一張雙人圖
         對話中留在台上 —— 由下一張差分把它換掉（或換場清場），不因別人開口而撤。明寫才生效的例外。 */
      if(f4.duoStay) continue;
      const mine = line.speaker===w4 || (line.portrait && line.portrait.char===w4)
                || f4.withChar.indexOf(line.speaker)>=0;
      if(!mine){ leaveSlot(s4); if(shown[w4]) shown[w4].show=false; }
    } }

  const reveal = ()=>{
  slidIn = false;
  const who = (line.portrait && line.portrait.char) || line.speaker;
  const p   = line.portrait || {};

  /* 只寫變化的部分：省略 ＝ 沿用上一狀態。 */
  const prev = shown[who] || {};
  /* `exprByTier`（ver -772，夏爾村晚上蕾娜那一句：T1/T2 連**表情**都不同——
     textByTier 只管字）：{1:'front',2:'upsetstare'} —— 門檻不是等於，
     看**這一句說話者自己的**好感段位（與 lineText 同一把尺）。 */
  let pexpr = p.expr;
  if(p.exprByTier){
    const ak = SPEAKERS[line.speaker] && SPEAKERS[line.speaker].art;
    if(ak){
      const t = prog.tierOf((prog.getAffection()||{})[ak] || 0);
      for(const k of Object.keys(p.exprByTier).map(Number).filter(n=>!isNaN(n)).sort((x,y)=>x-y)){
        if(t >= k) pexpr = p.exprByTier[k];
      }
    }
  }
  const st   = { expr: (pexpr!==undefined ? pexpr : prev.expr),
                 show: (p.show!==undefined ? p.show : (prev.show!==undefined ? prev.show : true)) };
  shown[who] = st;

  /* （請人下台已在上面**立刻**做完，見那一段的說明。） */

  let side = null;
  /* ⚠ 沒有立繪資料的角色（UNKNOWN／LUNARIA）整段跳過 —— 不上場也不下場，
     台上原本站著的人維持原樣。 */
  if(artOf(who)){
    /* 慢速上場（ver -740，Ray：「禍魘娜塔莉立繪彈出的速度要慢一點」）：
       拍上寫 `portrait.slowMs` ＝這一次進場用指定毫秒滑入（inline duration，
       用完歸還 —— 殘留會把之後每一次換表情的淡入淡出一起拖慢，同慢黑幕那條）。
       ⚠ 歸還要蓋過 ensureOn 的排程延遲與載圖，多留 500ms。 */
    if(st.show && p.slowMs){
      const sEl=slotEl(sideOf(who));
      if(sEl){
        const my=++slowSlideSeq;
        sEl.style.transitionDuration=(p.slowMs|0)+'ms';
        setTimeout(()=>{ if(my===slowSlideSeq) sEl.style.transitionDuration=''; },
                   (p.slowMs|0)+500);
      }
    }
    if(st.show) side = ensureOn(who, st.expr);
    else { const s2=sideOf(who); if(slot[s2]===who) leaveSlot(s2); }
    /* 改拍工具（ver -1826）：這一拍**明寫了**差分 ⇒ 記下「他現在這張是這一拍設的」。 */
    if(st.show && p.expr!==undefined && !p.exprByTier) beatOf[who]={ line, lines:cur.lines, idx:lineIdx };
    /* ══⚠⚠ **同一句話裡換立繪**（`exprThen`，ver -1684，Ray：「諾薇兒的第二句
       『不要緊有我在』其實是第一句，**同句換 si 而已**」）══
       她是**說到一半倒下去**的 —— 寫成兩拍同樣的字，玩家讀到的是「這句話講了兩次」。
       ⚠⚠ 狀態（`shown[who].expr`）**立刻**就改成新的那一張：那才是事實
         （她已經昏過去了），所以後面任何一拍再碰到她都會拿到 `faint`。
         **只有畫面上那一下**是延後的 —— 玩家點太快就直接跳到結果，不會卡住。
       ⚠ 計時器進 `fxTimers`（推一句就清）：這是**這一拍**的演出，不是跨句狀態
         （§6.5 的 -638：跨句的要另開欄位）。
       ⚠ 與 §6.5「取景要跟著畫面上真的是哪一張走」（-647）不衝突：
         `ensureOn` 本來就是在圖真的換好之後才更新取景的那一支。
       ⚠⚠⚠ **位置一定要在上面那個 `if/else` 的後面**（ver -1684 當場踩到）：
         第一版插在 `if(st.show) …;` 與它的 `else` **中間** —— JS 沒有語法錯誤，
         那個 `else` 直接改綁到這個 `if` 上 ⇒ **每一句沒寫 `exprThen` 的話都會
         去 `leaveSlot()` 把說話者請下台** ⇒ Ray 回報「立繪都沒出來」。
         `node --check` 抓不到（它是合法的語法），畫面上也不報錯。
         ⇒ **在既有的 `if` 後面插東西之前，先確認它下一行不是 `else`。** */
    if(st.show && line.exprThen && artOf(who)){
      const _w=who, _e=line.exprThen;
      if(shown[_w]) shown[_w].expr=_e;
      fxTimers.push(setTimeout(()=>{ try{ ensureOn(_w, _e); }catch(_){} },
                               (line.exprAt!=null ? +line.exprAt : 1100)));
    }
  }

  /* 高亮跟著 speaker 走（speaker 與畫面上的人可以不同）。 */
  /* ⚠ 說話者沒有立繪時**誰都不亮**（傳 null）—— 台上的人不是在講話，
     照原本的邏輯會誤把左邊那位當成說話者點亮。 */
  const spA=artOf(line.speaker);
  /* ⚠ 一張圖兩個人（`expr.withChar`，ver -1704：公主抱那一組抱著她的就是主角）——
     說話的人**畫在台上某一張圖裡**就點亮那一張，不論他自己有沒有立繪。 */
  const withSide = ['L','R'].find(s=>{ const w=slot[s]; if(!w) return false;
    const f=frameOf(w, shown[w] && shown[w].expr); return !!(f && f.withChar && f.withChar.indexOf(line.speaker)>=0); });
  if(withSide) highlight(withSide);
  else if(!spA) highlight(null);
  else { const spSide=sideOf(line.speaker); highlight(slot[spSide]===line.speaker ? spSide : side); }

  /* CG／背景／CI 由 applyPersist 處理（上面），這裡不再重複。 */

  /* ══⚠⚠ 暗調（剪影）＝**跟著那個人走的狀態，不是句子屬性**（ver -954，Ray：
       「謎之人影不說話時不要再加黑遮罩，不然會重疊，**全域原則**」）══
     舊版是「每一句清一次、只套在這一句的說話者身上」—— 兩個毛病：
       ① 謎之人影**在別人講話的那幾句會露臉**（他還沒報上名字，卻看得一清二楚），
          輪到他說話又黑回去 —— 讀起來是閃爍。
       ② 他不說話時拿到的是非說話者的壓暗（`.dim`），那是**另一層**黑 ——
          兩層疊在一起就是 Ray 說的「重疊」。
     現在：`dark:true` 那一句起，這個人就進入「還沒表明身分」的狀態，一直到
     **他自己開口而那一句沒有 dark**（＝報上名字了）或離場為止。
     ⚠⚠ 剪影的人**不再加 `.dim`**：他已經是黑的了，再壓一層只會更黑而且沒有意義
       （`.dark` 與 `.dim` 都是 filter，同一個元素只會生效一個 —— 但把 `.dim` 拿掉
        才是**意圖明確**的寫法，不要靠 CSS 的宣告順序去贏）。
     ⚠ 判「是不是同一個人」比的是 **art**：報上名字前後是兩個 speaker id
       （`CORVIN_Q` → `CORVIN`），但畫面上是同一個人（見 speakers.js）。 */
  const spArt = artOf(line.speaker);
  if(line.dark && line.speaker) darkWho = line.speaker;
  else if(darkWho && spArt && spArt===artOf(darkWho)) darkWho = null;   // 他自己開口且沒 dark ＝ 揭曉
  const dkArt = darkWho ? artOf(darkWho) : null;
  for(const s2 of ['L','R']){
    const el=slotEl(s2); if(!el) continue;
    const isDark = !!(dkArt && slot[s2] && artOf(slot[s2])===dkArt);
    el.classList.toggle('dark', isDark);
    if(isDark) el.classList.remove('dim');
  }

  /* 本場回顧：有台詞的才記（演出拍不是台詞）。⚠ 記的是**代換後**的字，
     玩家看到什麼、回顧就是什麼。 */
  /* ══⚠⚠ **主角的空白框也要進回顧**（ver -1545，Ray：「主角說話也要載進對話記錄，
       藍框，寫名字然後直接空白就好」）══
     他「說話」的唯一長相就是那顆空白氣泡（`blank:true`，§6.5.7）——
     以前 `if(lineText(line))` 把它擋在門外，於是回顧裡整段都是別人在講話，
     讀起來像他從頭到尾不在場。
     ⚠ 記的是**空字串**不是「……」：那一拍本來就沒有台詞，補字等於替他講話。
     ⚠ `me:true` 只是給版面用的標記（藍框，見 style.css 的 `.log-row.me`）——
       不要拿它去判「這一句是誰講的」，那是 `name` 的事。 */
  const _me = isSelfLine(line);
  if((lineText(line) || _me) && !replaying) sceneLog.push({ name:(line.speaker==='PLAYER' ? prog.getPlayerNick() : nameOf(line.speaker)),
                                text:subst(lineText(line)), me:_me });
  const nm=$('storyName'), tx=$('storyText');
  /* 主角沒有立繪、名字由玩家取（存檔裡），所以不走 speakers.js 的查表。
     ⚠ 代換要在**顯示的這一刻**做（同 `{P}` 的規矩）：玩家中途改名，
       正在播的這一段也要跟著換。 */
  /* ⚠ 主角的名牌用**暱稱**（ver -396，Ray：「主角的空對話格用暱稱」）——
     隊上的人平常就是這樣叫他的；全名只在正式場合／台詞裡用 `{P}` 明寫。 */
  if(nm) nm.textContent = (line.speaker==='PLAYER') ? prog.getPlayerNick() : nameOf(line.speaker);
  /* ⚠ delay：對話框**先不出**，等演出（平移／滑入）跑完再打字（Ray 指定）。
     ⚠ 等待中點畫面要能**跳過等待**而不是直接推到下一句 —— 不然玩家會覺得
       「點了沒反應」然後連點兩下，一次跳掉兩句。 */
  const bub2=$('storyBubble');
  /* ⚠ 每一句都先拔掉主角那個顏色（ver -1323）：只有下面 `line.blank` 那一拍會加回去。
     留著的話下一個人的框也會是藍的 —— 那正是「持續狀態忘了收」的老坑。 */
  /* ⚠ `.blank`（小氣泡＋「...」，ver -1503）與 `.self` 同一個理由：它是**這一拍**
     的性質，留著的話下一個人的框會縮成一顆小氣泡。兩個一起拔。 */
  applyBubbleFx(bub2, null);   // 對話框效果是這一拍的性質（ver -1870），出框那一刻才掛
  if(bub2) bub2.classList.remove('self','blank','awk');   // awk：尷尬線（ver -1724），同 blank 是這一拍的性質
  /* ══⚠⚠ **`tiny:true` ＝這一句用極小字**（ver -1511，Ray 的 Stage10-B 稿：
     「距離遠，所以用極小字體」）══
     上城區那一段玩家是**站在遠處偷看**：安雅與那個少年的對話要讀得出「聽不清楚」，
     所以字小是**演出**，不是排版意外 —— 蕾娜下一句「太遠了，聽不清楚……」正是它的註腳。
     ⚠ 與 `body.dlg-large`（選單的「對話文字：加大」）是**兩件事**：那是玩家的偏好、
       套在所有對白上；這是**某一拍**的性質，所以做成 class 掛在框上、每一句都拔。
     ⚠ 字級寫在 CSS（鐵律 1），不在這裡寫 px。 */
  if(bub2) bub2.classList.remove('tiny');
  blankUntil=0;                       // 空白格的保護期也是這一拍的性質（ver -1503）
  cgTap=null;                         // 插圖等點擊出框也是這一拍的性質（ver -1881）
  clearTimeout(waitT); waitT=null;
  clearTimeout(autoT);  autoT=null;
  /* ⚠ **空台詞不出對話框**（ver -327，Ray：「插圖002出來的時候不要先出空白的
     諾薇兒對話框」）。那一拍是演出（咆哮／掃射），不是對白 —— 掛一個只有名字的
     空框在畫面上，讀起來像「她有話要說但沒說出來」。 */
  /* `blank:true` ＝ **出框、但框裡沒有字**（ver -348，Ray 的稿：「主角說話空白頓點，
     空白對話框，點擊接下句」）。主角沒有配音也沒有台詞，但「他確實開口了」這件事
     要在畫面上有份量 —— 空框就是那個份量。
     ⚠ 與「空台詞」是**兩回事**：空台詞是演出拍（咆哮／掃射），那一拍畫面上不該有框。
       兩者都沒有字，差別在**有沒有人在說話**。 */
  /* ⚠ 符號拍（「……」「！！」）也是他在說話 ⇒ 一樣給藍框，但**不給 `.blank`**
     （那是「小氣泡＋…」的空框長相，這一拍是有字要印的）。ver -1564。 */
  if(bub2 && !line.blank && isSelfLine(line)) bub2.classList.add('self');
  if(line.blank){
    if(bub2){
      bub2.style.visibility='';
      /* ⚠⚠ 先 reflow 再加 class（ver -1503）：上面才剛把 `.blank` 拔掉，同一幀加回去
         會被瀏覽器合併成一次計算 → 連兩拍空框時彈出動畫**整個不播**
         （同 `story.veil` 那條 `offsetWidth` 的理由）。 */
      void bub2.offsetWidth;
      bub2.classList.add('self','blank');   // -1323 主角的顏色 ＋ -1503 小氣泡與「...」
      applyBubbleFx(bub2, line);
      /* `awk:true` ＝ 稿上的「對話框有尷尬線」（ver -1724，Ray 的 BA・M2 合流稿）：
         小氣泡右上角畫幾條漫畫式的縱線。長相在 CSS（鐵律 1），這裡只掛 class。 */
      if(line.awk) bub2.classList.add('awk');
    }
    stopTyping();                       // ver -1062：不然上一句會接著打進這個空框
    if(tx) tx.textContent='';
    /* ⚠⚠ **空框也是快進／自動播放的對象**（ver -427，Ray：「主角的空白對話框也是
       快進對象，不停，自動播放也不停」）。以前這裡直接 return，於是那兩個模式都
       **卡在他這一拍**等玩家點 —— 而框裡根本沒有字可讀。
       ⚠ 停的長度另給（`blankHold()`，ver -1503 由 `BLANK_BEAT` 改）不照 `autoDelayMs`：
         那個間隔的語意是「一句**唸完**之後停多久」，而空框一出現就等於唸完了。 */
    /* ══⚠⚠ **不走 `scheduleAuto`**（ver -1503）══
       那一支在加速模式下一律排 120ms（「一路衝過去」是它的語意），而這一拍的
       保護期是 0.7 秒 —— 計時器先到、`advance()` 被 `noSkipUntil` 擋掉，
       就**再也沒有人排下一次**（卡死）。所以這裡自己排，長度問同一支
       `blankHold()`，與保護期同進同退。
       ⚠ 這不牴觸 -427 那條「空框是快進與自動播放的對象，不停」：它要的是
         「**不要停下來等玩家點**」，而不是「零停留」—— 這一拍照樣自己走掉。
       ⚠ 只有兩個模式開著才排（同無台詞那一拍的作法）；手動照舊點一下推進，
         只是 0.7 秒之內點不動。 */
    blankUntil = Date.now() + blankHold(line);          // 0 ＝加速模式，等於沒有保護期
    if(fastMode){
      /* 加速豁免（ver -1504）：交還給 `scheduleAuto` 的 120ms ＝ -427 原本的行為。 */
      scheduleAuto();
    }else if(autoPlay){
      clearTimeout(autoT);
      /* ver -2202：跟一般對話一樣 —— 沒寫 `auto` 就停自動播放的間隔（選單的設定）。 */
      autoT=setTimeout(()=>{ autoT=null; if(autoPlay||fastMode) advance(); }, blankHold(line) || settings.autoDelayMs());
    }
    return;
  }
  if(!lineText(line)){
    if(bub2) bub2.style.visibility='hidden';
    stopTyping();                       // 同上：演出拍也要停（框藏起來了，字還在跑）
    if(tx) tx.textContent='';
    /* auto：這一拍**自己走完**，不等玩家點（Ray：「對話框在播放完
       Se_enemy_Saintroar 後與立繪一同出現」）。
       ⚠ 只給**沒有台詞**的演出拍用 —— 有台詞的一律點擊推進（CLAUDE.md §6.5
         「不自動跳拍」）。玩家想快轉照樣可以點，點了就提前推進。 */
    /* ⚠⚠ **立繪滑入的 450ms 不算在那一秒裡**（ver -351，Ray：「璐娜說好好保護侯爵千金
       的時候，監察官立繪撤太快」）。她的立繪要滑 450ms 才站定，若那一秒從這一拍
       的第 0 毫秒起算，實際站定的時間只剩半秒 —— 讀起來就是「才剛出來就走了」。
       規則：**無台詞的立繪拍，等她站定之後再停 `auto` 那麼久**。 */
    /* ══⚠⚠ **有立繪的無台詞拍要點擊才往下播**（ver -628，Ray：「角色立繪無對白時
       也要點擊才往下播，除非自動播放」）══
       那一拍是**演給人看的**（換表情、轉身要跑、站定不說話）—— 自己跑掉的話
       玩家還沒看清楚就沒了，而它又沒有字可以讀、連「剛剛演了什麼」都回想不起來。
       ⚠ 判定看**這一拍有沒有人在台上**（`slot.L`／`slot.R`），不是看有沒有寫
         `portrait` —— 立繪是持續狀態，上一拍放上來的人這一拍還站著。
       ⚠ **自動播放模式照跑**：那是玩家明確要求「不要等我」（`autoPlay`／`fastMode`
         由 `scheduleAuto` 接手，見那裡）。
       ⚠ 純演出拍（震動、空畫面、換插圖）**台上沒人**，照舊吃 `auto` —— 那些沒有
         「要看清楚的東西」，停在那裡只是空等。 */
    /* ⚠⚠ `noHold:true` ＝**這一拍不押著等點擊，照 `auto` 自己跑**（ver -703，Ray：
       「北泊槍匠的音效要自動三連播，不要點擊才播下一個」）。
       -628 那條規矩是為了「演給人**看**的那一拍」（換表情、轉身）；
       **一串音效**是演給人**聽**的，而且是一個序列 —— 中間要人點三下就斷了節奏。
       ⚠ 它是明寫的例外，不是自動判斷：「這一拍不必看清楚」只有寫劇本的人知道。 */
    const onStage = !!(slot.L || slot.R);
    if(line.auto>0 && !(onStage && !autoPlay && !fastMode && !line.noHold)){
      const wait = line.auto + (slidIn ? SLIDE_MS : 0);
      autoT=setTimeout(()=>{ autoT=null; advance(); }, wait);
      return;
    }
    /* ══⚠⚠ **自動播放碰到「沒台詞的純立繪拍」會卡住**（ver -953，Ray 回報）══
       自動播放的推進掛在**「這一句唸完」**的回呼上（`onTyped` → `scheduleAuto`，
       §6.5「自動推進掛在這一句唸完，不是固定秒數」）—— 而這一種拍**沒有字**，
       打字機根本不會跑，那個回呼永遠不來。上面那一條又只在**寫了 `auto:`** 時
       才排計時器，所以 `any('silent','')` 這種拍（本章有十幾拍）就停在那裡不動了。
       ⚠ 停多久用 `line.auto`（有寫就照寫的）否則 `BLANK_BEAT` ——
         同空框那一拍的理由：那個值的語意是「**唸完**之後停多久」，
         而這一拍一出現就等於唸完了。
       ⚠ 立繪滑入的 450ms 照樣要加（同上一條 -351 的規矩）：不加的話自動播放下
         她才剛滑到一半就被推走。
       ⚠ 只補**自動／加速**這一條路：手動照舊等點擊（-628 那條規矩沒有變）。 */
    if(autoPlay || fastMode){
      const wait = (line.auto>0 ? line.auto : BLANK_BEAT) + (slidIn ? SLIDE_MS : 0);
      autoT=setTimeout(()=>{ autoT=null; if(autoPlay||fastMode) advance(); }, wait);
    }
    return;
  }
  if(line.tiny && bub2) bub2.classList.add('tiny');   // ver -1511：遠處聽不清的那幾句
  /* ══⚠⚠ **插圖那一拍：點一下才出對話框**（ver -1881，Ray：「所有插圖在點擊前不出對話框」）══
     插圖是要先**看**的 —— 框一上來就蓋掉下半張。所以帶 `cg:` 的那一拍先只放圖，
     玩家點一下（`advance` 的 `cgTap`）才出框打字；那一下**不推進**（同 delay／打字的規矩）。
     ⚠ 自動播放／加速照舊直接出框（玩家明講「不要等我」）；回播（`replaying`）也不押。 */
  /* ⚠ 例外：插圖動畫登記了 `withText`（ver -2273，Ray：「從一開始動畫就要開始跑對話框」）＝框跟著動畫一起出，不押點擊。 */
  if(line.cg && !autoPlay && !fastMode && !replaying && !(cgAnimSpec(line.cg)||{}).withText){
    if(bub2) bub2.style.visibility='hidden';
    stopTyping(); if(tx) tx.textContent='';
    cgTap = ()=>{ if(bub2) bub2.style.visibility='';
      applyBubbleFx(bub2, line);
      if(tx) typeOut(tx, lineText(line)); };
  }else if(line.delay>0){
    if(bub2) bub2.style.visibility='hidden';
    waitT=setTimeout(()=>{ waitT=null;
      if(bub2) bub2.style.visibility='';
      applyBubbleFx(bub2, line);
      if(tx) typeOut(tx, lineText(line)); }, line.delay);
  }else{
    if(bub2) bub2.style.visibility='';
    applyBubbleFx(bub2, line);
    if(tx) typeOut(tx, lineText(line));
  }
  /* 自動播放／加速：這一句唸完就排下一句。⚠ 掛在 `onTyped` 而不是固定秒數 ——
     長句與短句該停一樣久的「讀完之後」，不是一樣久的「出現之後」。 */
  onTyped = ()=>{ onTyped=null; scheduleAuto(); };
  /* ⚠ `autoText:<毫秒>` ＝**有台詞**的這一拍唸完之後自己往下走，不等點擊（ver -1910，Ray：「點睡覺以後，
     睡眠音播完直接播夢境 不要點」）。`auto` 只管無台詞拍；這是明寫的例外，預設照舊等點擊。 */
  if(line.autoText>0) onTyped = ()=>{ onTyped=null;
    clearTimeout(autoT2); autoT2=setTimeout(()=>{ autoT2=null; if(active) advance(); }, line.autoText); };
  };   // reveal 結束

  markTalking(true);   // ver -385：這一拍開始演了（收場在 clearCast／close）
  if(persistFaded){
    /* 黑幕期間先把對話框藏起來（立繪本來就還沒上）—— 不藏的話上一句的框會留在黑幕上。 */
    const b=$('storyBubble'); if(b) b.style.visibility='hidden';
    /* ⚠⚠ **情境卡也等黑幕掀完才上**（ver -756，Ray：「璐娜莉亞登場時會被加兩層
       黑遮罩，一層就好」）—— 帶 card 的那一拍常常同時在收插圖／換背景（走黑幕），
       上面那段把卡立刻 `add('on')`，於是卡的半透黑罩疊在全黑的 `#storyFade` 上
       （實測兩層同時掛了 1.35 秒）。黑幕蓋著時先收下來，掀開那一刻（reveal）再上
       —— 玩家看到的永遠只有一層。 */
    { const c=$('storyCard');
      if(c && line.card) c.classList.remove('on'); }
    /* ⚠⚠ **這一拍還沒演的部分要記下來**（ver -430，Ray：「對話點擊太快（或者點到箭頭）
       會有立繪殘留」）。`reveal` 裡面才是「誰上台、誰下台、誰高亮」——
       它被延後了，而玩家在黑幕那一秒是**點得動**的（那時既沒在打字也沒在等 delay），
       於是 `advance()` 直接跳到下一句、`renderLine` 的 `stopFx()` 把這個計時器清掉：
       **這一拍的立繪指令整段沒有執行**。上一個人於是留在台上（`shown[who]` 還是舊的）。
       正解與「還在打字就先補完」是同一條規矩：**點下去先把這一拍演完，不推進**。
       ⚠ 卡的重上包在這一層（`reveal` 是 const，不能重指）—— flushReveal 補演時
         卡也跟著回來，不會漏。 */
    pendingReveal = ()=>{ const c=$('storyCard');
      if(c && line.card) c.classList.add('on');
      reveal(); };
    /* ══ `withText` 的插圖動畫：黑幕**開始掀的那一刻**就出字（11-28，Ray：「照這樣改」）══
       平常走黑幕的一拍要等「全亮」才放人出來（CG_FADE_MS×2＋140）；但 withText 的影片是等字出來才開播 ——
       兩條疊在一起，黑幕掀開後畫面停在影片第一格 0.5～0.65 秒（002／004／008 實測），讀起來就是「先放了底圖」。
       ⇒ 這種拍子改成盯著黑幕：`#storyFade` 一拿掉 `.on`（cgFade 的 back＝影片第一格已畫上去）就立刻補演，影片那邊同一刻開播。
       ⚠ 立繪就算這一拍有上台，也在插圖底下（插圖層在立繪之上），提早上台看不出來。
       ⚠ 黑幕若是腳本／讀取頁的（不由插圖掀），3 秒保險照舊放行，不卡住。 */
    if(line.cg && (cgAnimSpec(line.cg)||{}).withText){
      const f=$('storyFade'), mine=pendingReveal;
      const poll=()=>{ if(pendingReveal!==mine) return;
        if(!f || !f.classList.contains('on')) flushReveal(); else fxTimers.push(setTimeout(poll, 16)); };
      poll();
      fxTimers.push(setTimeout(flushReveal, 3000));
    }else fxTimers.push(setTimeout(flushReveal, CG_FADE_MS*2 + 140));
  }else reveal();
}
/* 黑幕期間還沒跑的 `reveal`（見上）。⚠ 只有一個 —— `renderLine` 一開頭就歸零，
   所以不會累積成一疊。 */
let pendingReveal = null;
let cgTap = null;   // 插圖那一拍等點擊出框（ver -1881）；renderLine／換場／離場一律歸零
/* 把還沒演的那一拍**立刻演完**。回傳 true ＝真的有東西被補上（呼叫端據此吃掉這一下點擊）。 */
function flushReveal(){
  const r = pendingReveal; if(!r) return false;
  pendingReveal = null;
  r();
  return true;
}

/* ══ 管理人：←／→ 回播與續播（ver -1842，Ray：「跑劇情時管理者可用鍵盤方向箭左右回播
   或續播對話與立繪」）══
   → ＝ `advance()`（同空白鍵，鐵律 8）；← ＝退回上一句對白。
   作法：每一句對白**套用之前**存一份舞台快照（誰站哪邊、哪張差分、背景／插圖、站位覆寫），
   ← 就把快照放回去、再**重演那一句**（`replaying`）—— 那一句自己的立繪指令照樣跑，
   畫面就與第一次演到時一樣。
   ⚠⚠ 重演時**不記帳**：旗標／章節／好感地板／錢／道具／星／時鐘／存檔點／已播腳本
     一律跳過（`applyPersist` 與 renderLine 裡那幾處看 `replaying`）—— 回播是看，不是再發生一次。
   ⚠ 只記**對白拍**；閘門（戰鬥／選項／讀取／結算／提示／翌日）不進歷史，所以回播不會
     再開一場戰鬥。⚠ 不跨段：換了一段（`cur` 不同）就停在這一段的第一句。
   ⚠ 管理人限定（`body.testmode`）；一般玩家的鍵盤行為一個字都沒動。 */
let rewindHist = [];
let replaying = false;
const isTestmode = ()=>document.body.classList.contains('testmode');
function histPush(line){
  if(!isTestmode()) return;
  if(!(line.text!=null || line.textByTier || line.speaker || line.blank)) return;
  if(isGateLine(line) || line.hint || line.dayBreak) return;
  const top = rewindHist[rewindHist.length-1];
  if(top && top.cur===cur && top.idx===lineIdx) return;
  const bg=$('storyBg'), cg=$('storyCg');
  rewindHist.push({ cur, idx:lineIdx,
    slot:{...slot}, slotExpr:{...slotExpr}, shown:JSON.parse(JSON.stringify(shown||{})),
    sides:{...sideOverride}, darkWho, stageBg, stageCg,
    bgSrc: bg ? bg.getAttribute('src') : null, bgOn: !!(bg && bg.classList.contains('on')),
    cgSrc: cg ? cg.getAttribute('src') : null, cgOn: !!(cg && cg.classList.contains('on')) });
  if(rewindHist.length>300) rewindHist.shift();
}
function rewindLine(){
  if(!active || !cur) return;
  let top = rewindHist[rewindHist.length-1];
  if(top && top.cur===cur && top.idx===lineIdx){ rewindHist.pop(); top = rewindHist[rewindHist.length-1]; }
  if(!top || top.cur!==cur) return;              // 已經是這一段的第一句
  rewindHist.pop();                               // 重演時 histPush 會把它原樣放回去
  clearTimeout(autoT); autoT=null; clearTimeout(waitT); waitT=null;
  clearTimeout(autoT2); autoT2=null; onTyped=null;
  pendingReveal=null; cookWaitTap=null; noSkipUntil=0; blankUntil=0;
  stopTyping(); stopFx(); flushCgFade();
  leaveSlot('L'); leaveSlot('R');
  sideOverride = {...top.sides}; darkWho = top.darkWho;
  for(const s of ['L','R']) if(top.slot[s]) ensureOn(top.slot[s], top.slotExpr[s]);
  shown = top.shown;
  const bg=$('storyBg'), cg=$('storyCg');
  stageBg = top.stageBg;
  if(bg){ if(top.bgSrc && bg.getAttribute('src')!==top.bgSrc) putSrc(bg, top.bgSrc);
          bg.classList.toggle('on', top.bgOn); }
  stageCg = top.stageCg;
  if(cg){ if(top.cgSrc && cg.getAttribute('src')!==top.cgSrc) putSrc(cg, top.cgSrc);
          cg.classList.toggle('on', top.cgOn); }
  const cg2=$('storyCg2'); if(cg2) cg2.classList.remove('on');
  lineIdx = top.idx;
  replaying = true;
  try{ renderLine(); } finally { replaying = false; }
}

/* ══ 推進 ══ */
/* 插圖那一拍是不是還在演（ver -2908，見 advance）。問**畫面**正在跑的動畫（`getAnimations`：黑幕的淡入淡出、平移、第二層淡入），
   不抄一份秒數（鐵律 7）；再加上還沒收的延後工作（黑幕底下的 reveal、換圖回呼、等點出框之前的 delay、打字）與影片。 */
let cgBeatAt = 0;           // 這一拍開始的時刻（renderLine 記）；保險：超過 CG_BEAT_CAP_MS 一律放行
const CG_BEAT_CAP_MS = 20000;
function cgBeatBusy(line){
  if(!line || !line.cg) return false;                       // 收圖（cg:null）與沒有插圖的拍不管
  if(Date.now() - cgBeatAt > CG_BEAT_CAP_MS) return false;
  if(pendingReveal || cgFinish || cgCrossFinish || cgBackPoll || waitT || typing) return true;
  if(fadeOwner==='cg' && ($('storyFade')||{classList:{contains:()=>false}}).classList.contains('on')) return true;
  for(const id of ['storyCg','storyCg2','storyFade']){
    const el=$(id);
    /* ⚠ 無限循環的動畫（持續震動 shakeHold 疊在平移上那一種）不算「還在演」—— 它不會自己停。 */
    try{ if(el && el.getAnimations && el.getAnimations().some(a=>a.playState==='running'
            && !(a.effect && a.effect.getComputedTiming && a.effect.getComputedTiming().endTime===Infinity))) return true; }catch(_){}
  }
  const on=cgAnimOn;
  if(on && on.started && on.beatCur===cur && on.beatIdx===lineIdx
     && !on.v.loop && !on.keep && !on.leaving && !cgAnimEnded(on)) return true;   // 影片開播了才等它播完（ver -2936；載不到的退路在 playCgAnim）
  return false;
}
/* 這一次推進是不是玩家自己點的（點畫面／空白鍵／管理人的 →）—— 只有過場動畫要分（cgAnimGate）。 */
let advByUser = false;
function userAdvance(){ advByUser = true; try{ advance(); } finally { advByUser = false; } }
function advance(){
  if(studioOn) return;               // 立繪調整工作室：點畫面不推進（ver -1820）
  if(kerbPlaying) return;            // Kerberos 之門演出中：點擊無效（不然會跳過整段演出）
  /* 廚房菜單開著：那一拍是**閘門**（挑一道煮了才過）—— 點畫面不該把它跳過去。
     ⚠ 實測時就是這樣跳過去的（單子在 z-9600、真的玩點不到底下，但程式化的點擊
       打得到）。同 `kerbPlaying` 的理由：演出／閘門進行中，點擊無效。 */
  if(kitchenOpen) return;
  if(battleGateWaiting) return;     // 開棺前在等這一場的怪載完（ver -3064）
  /* ══⚠⚠ **`noSkip:true` ＝這一拍的演出跑完之前，點擊不推進**（ver -1384，Ray：
     「安雅在對話中播感應動畫時不可點擊加速」）══
     那一拍是**演給人看的**（感應動畫 4.4 秒），而它沒有字可讀 —— 點一下就跳過去
     等於整段特效白做。
     ⚠⚠ 它與 `kerbPlaying`／`kitchenOpen` 同一族（演出／閘門進行中，點擊無效），
       所以擋在**同一個地方**（鐵律 8：不要在手勢、鍵盤各擋一次）。
     ⚠⚠ **只擋點擊，不擋那一拍自己的 `auto` 計時器** —— 計時器一到照樣往下走，
       所以**不可能卡死**。這也是為什麼它不需要「出口清單」（同 `shakeHold` 那一條
       要出口是因為它是跨句狀態；這一條只活在這一拍）。
     ⚠ **自動播放／加速也擋**：那兩個模式走的是 `scheduleAuto`→`advance()`，
       從這裡一起擋掉才叫「不可加速」（Ray 的原話就是「不可點擊加速」）。 */
  if(noSkipUntil && Date.now() < noSkipUntil){
    /* ══⚠⚠ **擋掉之後要把自動／加速那條線重新接上**（ver -1503）══
       那兩個模式的計時器**可能比保護期先到** —— 加速一律排 120ms（`scheduleAuto`），
       而保護期是這一拍自己的長度；擋掉就**再也沒有人排下一次** ＝ 卡死，
       而且畫面上完全正常（框好好地掛在那裡），只是再也不動。
       ⚠ 最容易踩到的路：玩家在空框那 0.7 秒之內按住下拉開加速。
       ⚠ 一個地方同時保護 `noSkip`（-1384）與空框（-1503）—— 不要在各自那一支
         再補一次（鐵律 8）。 */
    if(autoPlay || fastMode){
      clearTimeout(autoT2);
      autoT2=setTimeout(()=>{ autoT2=null; if(active && (autoPlay||fastMode)) advance(); },
                        Math.max(30, noSkipUntil - Date.now()));
    }
    return;
  }
  /* ══⚠⚠ **主角空白格的最短停留**（ver -1503／-1504）══
     那一拍要演「他正在說話」，連點兩下就整個看不到了。
     ⚠ **加速豁免**：條件問 `blankHold()`（唯一算「停多久」的那一支）——
       加速時它回 0，這一整條自然不成立，不必在這裡再判一次 `fastMode`。
     ⚠ **不傳 `line`**：這裡只要問「現在還押不押著」，真正的期限已經編在
       `blankUntil` 裡了。⚠⚠ 而且 `const line` 在下面才宣告 —— 傳它會撞 TDZ
       （`ReferenceError`，而它落在每一次點擊上）。
     ⚠⚠ 擋掉之後**自動播放那條線要重新接上**（同上面 `noSkipUntil` 那一條）：
       玩家可能在這 0.7 秒之內才打開自動播放，而 `scheduleAuto` 排的間隔
       可能比保護期短 —— 擋掉就再也沒有人排下一次 ＝ 卡死。 */
  if(blankUntil && Date.now() < blankUntil && blankHold() > 0){
    if(autoPlay){
      clearTimeout(autoT2);
      autoT2=setTimeout(()=>{ autoT2=null; if(active && (autoPlay||fastMode)) advance(); },
                        Math.max(30, blankUntil - Date.now()));
    }
    return;
  }
  /* 料理的「成品登場」在等點擊（ver -1000）：把它做完，**這一次點擊不推進對白**
     —— 同 `flushReveal` 的規矩（一拍還沒演完，點下去就是把那一拍演完）。 */
  if(cookWaitTap){ const f=cookWaitTap; cookWaitTap=null; try{ f(); }catch(_){} return; }
  const line = cur && cur.lines[lineIdx];
  const tx = $('storyText');
  /* ══⚠⚠⚠ **插圖那一拍演完之前，玩家的點擊一律無效**（ver -2908，Ray：「插圖不要被立刻點掉」）══
     帶插圖（`cg:`／`cgSoft`／動畫插圖／`cgPan`）的那一拍：黑幕／淡入、平移、影片、等點出框、打字 —— 全部演完才收點擊，
     **不推進、也不補完**（取代 -430 那條「點下去先把這一拍演完」在插圖拍上的用法）。
     ⚠ 只擋**玩家的點擊**（`advByUser`）：自動播放／加速、這一拍自己的 `auto` 計時器照走，所以不會卡死；另有 20 秒保險。
     ⚠ 判定只有 `cgBeatBusy()` 一支（鐵律 8）。 */
  if(advByUser && !autoPlay && !fastMode && cgBeatBusy(line)) return;
  clearTimeout(autoT); autoT=null;   // 玩家點了 → 演出拍提前收，別讓計時器再推一次
  /* ⚠⚠ 這一拍還在黑幕底下沒演完 → **先把它演完，不推進**（ver -430，Ray：「對話點擊
     太快（或者點到箭頭）會有立繪殘留」）。
     黑幕那一秒既沒在打字、也沒在等 `delay`，所以舊寫法會直接跳到下一句 ——
     而「誰上台、誰下台」全在那個還沒跑的 `reveal` 裡，於是上一個人就留在台上了。
     ⚠ 這與下面兩條（等 delay／還在打字）是**同一條規矩**：點下去先把這一拍做完。
     ⚠ 順序要在它們之前：黑幕期間那兩個都還沒開始。 */
  if(flushReveal()) return;
  /* 插圖那一拍在等點擊出框（ver -1881）：這一下只出框，不推進。 */
  if(cgTap){ const f=cgTap; cgTap=null; clearTimeout(waitT); waitT=null; try{ f(); }catch(_){} return; }
  /* 還在等 delay → 這一下先把對話框叫出來，不推進（同「還在打字」的規矩）。 */
  if(waitT){
    clearTimeout(waitT); waitT=null;
    const b=$('storyBubble'); if(b) b.style.visibility='';
    applyBubbleFx(b, line);
    if(tx && line) typeOut(tx, lineText(line));
    return;
  }
  /* 還在打字 → 這一下先補完，不推進（對話演出通則）。 */
  if(typing && line && tx){ typeFinish(tx, lineText(line)); return; }
  /* 過場動畫還在播／停在最後一格等點（ver -2620，見 cgAnimGate）。 */
  if(cgAnimGate(advByUser)) return;
  /* `vidEnd:true`（ver -2973）：插圖動畫播完之前這一拍不放行；播完由 cgAnimSchedule 補推。 */
  if(line && line.vidEnd){ const on=cgAnimOn; if(on && on.started && !on.leaving && !cgAnimEnded(on)){ on.endKick=true; return; } }

  lineIdx++;
  if(lineIdx < cur.lines.length){ renderLine(); return; }
  endScene();
}

function endScene(){
  /* 城鎮的臨時段落：不寫進度、不收舞台，把控制權交回城鎮（ver -369）。 */
  if(cur && cur.__adhoc){
    const cb=cur.__done; cur=null; active=false;
    stopModes(); clearTimeout(autoT2); autoT2=null; onTyped=null;
    /* ⚠⚠ **一段對白演完就清場**（ver -430，Ray 指定寫進憲法 §6.5）。
       立繪是**持續狀態**：不撤的話上一段的人會站在下一個畫面前面。
       ⚠ 以前這裡只收對話框，清場交給各個呼叫端的 `done` 自己記得做 ——
         那正是鐵律 8 說的「規矩寫給呼叫端」：目前四個呼叫端剛好都寫對了，
         但下一條新路徑一定會漏。**收在這一支唯一的出口**才不會漏。
       ⚠ `clearCast()` 同時收對話框與「正在演」的旗標，所以不必再自己藏一次框；
         呼叫端已經寫了的那幾支照留著不必刪（它是冪等的）。 */
    clearCast();
    if(cb) cb();
    return;
  }
  /* scene 收尾才寫進度（規格 §0.2：主線寫，其餘讀）。 */
  if(cur.setStage!=null) prog.setStage(cur.setStage);
  if(cur.setFlags)       prog.addFlags(cur.setFlags);
  /* ⚠ `initAffection`＝**好感度起算**（ver -359，Ray：「以下不顯示於任何玩家可見 UI，
     僅為好感度計數起點」）。設的是**絕對值**不是加減 —— 隊伍成形的那一刻把四個人的
     計數歸到指定值。
     ⚠ 只設一次：用 flag 擋（`aff_init_<sceneId>`），否則重看這一幕會把玩家累積的好感洗掉。
     ⚠ 走 `prog.setAffection`（直接寫值）而不是 `addAffection`（帶棘輪與夾限）——
       起算點就是地板本身，不該被上一輪的棘輪擋住。 */
  if(cur.initAffection){
    const mark='aff_init_'+cur.sceneId;
    if(!prog.hasFlag(mark)){
      const aff=prog.getAffection();
      for(const k in cur.initAffection) aff[k]=cur.initAffection[k];
      prog.setAffection(aff);
      prog.addFlags([mark]);
    }
  }

  /* ══ 試玩版到此結束（ver -3073，Ray：「切試玩版出來」）══ 試玩建置裡，插了終點旗（config.demo.endFlag）的那一幕
     演完不接後面（thenTown／next），蓋一張黑透的結束卡，點掉回首頁。判定只問 prog.isDemo()；開發機不受影響。 */
  { const D=GAME_CONFIG.demo||{};
    if(prog.isDemo() && D.endFlag && (cur.setFlags||[]).indexOf(D.endFlag)>=0){ active=false; cur=null; demoFinish(); return; } }
  /* 這一段演完直接進城鎮（Ray：黑幕過場之後回到廣場，開始非線性探索）。 */
  if(cur.thenTown && townOpener){
    const t=cur.thenTown;
    active=false; cur=null;
    const fade=$('storyFade'); if(fade) fade.classList.add('on');
    setTimeout(()=>{ townOpener(t);
      setTimeout(()=>{ if(fade) fade.classList.remove('on'); }, 160); }, 520);
    return;
  }
  const nx = cur.next;
  if(nx && MAIN_SCRIPT[nx]){ playScene(nx); return; }
  if(nx) console.warn('[story] next 指向不存在的 scene：', nx);
  /* `endHome:true`（ver -744（-893 前用詞））：這一幕演完回主選單 —— 走**唯一那一支**
     goHomeNow（＝選單「回到主選單」與 leaveToHome 同一條，鐵律 8），
     不能只 close()：底下的 #app 是上一場戰鬥的盤面（§6.5.6 的老坑）。
     給「稿還沒到、故事先收在這裡」的幕用（lake_deck 是第一個）。 */
  if(cur.endHome){ active=false; cur=null; goHomeNow(); return; }
  close();
}

function playScene(id){
  stopShake(); stopQuake(); stopTint(); stopSenseBurst();   // 換場一定停（跨句演出的出口，-638／-664／-1185）
  const sc = MAIN_SCRIPT[id];
  if(!sc){ console.warn('[story] 找不到 scene：', id); close(); return; }
  cur = sc; lineIdx = 0; rewindHist = [];
  /* ⚠ 換場要**丟掉**上一幕還沒演的那一拍（ver -430），不是補演它 ——
     下面立刻就把台上清空了，補演等於把上一幕的人又請回來。
     （`renderLine` 那一道保險是給「同一段之內」用的，換場走這裡。） */
  pendingReveal = null; cgTap = null;
  sceneLog = [];                        // 回顧只留這一場（見 showBacklog）
  /* ══⚠⚠⚠ **自動播放要跨場**（ver -940，Ray：「自動播放時不要被選項、戰鬥以外的
     東西打斷，一路播到該段劇情結束」）══ 這一行原本是 `stopModes()`（§6.5 的
     「兩種模式不跨場」）—— 但玩家心裡的「一段劇情」是**整條 `next` 鏈**，不是一個
     scene：每接一幕就把自動播放關掉，等於他每隔幾句就要再滑一次。
     ⚠ **加速（按住下拉）照舊關掉**：那是「手還按著」的狀態，換場之後手指早就
       不在原來的地方了，留著會變成放開了還在衝。
     ⚠ 打斷自動播放的只剩兩件事（Ray 指定）：**選項**與**戰鬥**，
       各自在那一拍自己關（見 `line.choice`／`line.battle`）。
     ⚠ 離場（`close`）與段落結束（`endScene` 的 adhoc 分支）照舊全關 ——
       那才是「該段劇情結束」。 */
  setFast(false);
  sideOverride = sc.sides || {};        // 這一幕的站位覆寫（見 sideOf）
  slot={L:null,R:null}; slotExpr={L:null,R:null}; shown={};
  leaveSlot('L'); leaveSlot('R');
  renderLine();
}

/* ══ 對外 ══ */
/* 存檔要帶的劇情位置。 */
export function getPosition(){ return active && cur ? { scene:cur.sceneId, line:lineIdx } : null; }

/* ⚠ 每次**進劇情**都要把舞台清乾淨（ver -316 修）。
   Bug：第二次點 story 會卡在上一次的結束畫面 —— 因為 stageBg/stageCg/stageCi
   是模組級狀態，關閉時沒清；重開時第一句只寫了 bg，沒寫 cg，於是上一輪最後
   那張插圖就一直蓋在上面。
   ⚠ 清除要放在 **open** 不是 playScene：scene 之間是**接續**的，bg 要能跨場沿用，
     每次 playScene 都清的話換場就會閃一下黑。 */
function resetStage(){
  stageBg=stageCg=stageCi=null; stageBgm=null; stageCgBack=null;
  { const el=$('storyCgBack'); if(el) cgBackBox(el, null); }
  groundShadow.hide($('storyCgBackShadow'));
  for(const id of ['storyBg','storyCg','storyCgBack','storyCi']){
    const el=$(id); if(el){ el.classList.remove('on','fading','pan-up'); el.removeAttribute('src'); }
  }
  const fx=$('storyFx'); if(fx) fx.innerHTML='';
  const card=$('storyCard'); if(card) card.classList.remove('on');
  clearStageLeftovers();                  // 黑幕／提示遮罩／染色／中景層（ver -896，見那一支）
  const st2=$('storyStage'); if(st2) st2.classList.remove('shake','hold');
  slot={L:null,R:null}; slotExpr={L:null,R:null}; shown={};
  for(const s2 of ['L','R']){ const el=slotEl(s2);
    if(el){ el.classList.remove('on','dim','fading'); blinkUnbind(s2); const im=slotImg(s2); if(im){ im.onload=null; im.removeAttribute('src'); } } }
}

/* 這一段（整條 scene 鏈）要用到的圖／音效／音樂。
   ⚠ 走**整條 scene 鏈**掃，不是只掃第一段 —— 中途才換的插圖若沒先抓，
     切過去那一刻會是空白（圖是 display:block 之後才開始下載）。
   ⚠ 「什麼時候跳讀取頁」不在這裡判斷，看 CLAUDE.md 鐵律 13 那五條。 */
function collectAssets(startId){
  const imgs=new Set(), bgms=new Set(), ses=new Set();
  const cgs=new Map();   // 插圖基底名 → 有沒有 cgNoTime（ver -433，見下方 resolveCg）
  const seen=new Set();
  let id=startId;
  while(id && MAIN_SCRIPT[id] && !seen.has(id)){
    seen.add(id);
    const sc=MAIN_SCRIPT[id];
    /* ⚠ 這一段裡若有 `{ load:'下一段' }`，代表**下一段自己有讀取閘門**（ver -348）——
       它的素材不該算進「這一道門」，否則開場那一頁要等整條鏈載完才開演。
       這正是 `load` 存在的意義：把一條長鏈切成幾段各自載。 */
    let gated=false;
    for(const ln of (sc.lines||[])) if(ln.load && ln.load===sc.next) gated=true;
    collectLines(sc.lines||[], imgs, bgms, ses, cgs);
    id = gated ? null : sc.next;
  }
  return { imgs:[...imgs], bgms:[...bgms], ses:[...ses], cgs };
}
/* 一串拍要用到的素材（`collectAssets` 與城鎮段落的 `load:true` 共用，鐵律 8）。 */
function collectLines(lines, imgs, bgms, ses, cgs){
    /* 試玩包（ver -3093）：終點那一場（`config.demo.endBattle`，索菈娜戰）打贏就收尾（demoFinish），
       同一幕後面那幾拍演不到、素材也不在包裡 —— 收集到那一拍為止。 */
    const endB = prog.isDemo() ? ((GAME_CONFIG.demo||{}).endBattle || null) : null;
    for(const ln of (lines||[])){
      if(!ln || typeof ln!=='object') continue;
      if(endB && ln.battle===endB) break;
      if(ln.bg) imgs.add(imgSrc(ln.bg));
      /* `bgBand`：時段候選鏈 → 整串當一筆（預載端依序試、中一張就停）。 */
      if(ln.bgBand) imgs.add(bandNames(ln.bgBand, ln.bgNoTime).map(n=>imgSrc(n)));
      /* 插圖有時段差分（ver -427）。⚠⚠ ver -433 起**不再把候選整批丟進圖片清單** ——
         那樣預載會抓一堆必然 404 的名字，而且**顯示的當下還要再試一次**（那一輪
         404 才是「插圖沒出現」的成因，見 `resolveCg`）。改成收基底名，
         預載時解析**一次**，之後顯示只請求解出來的那一張。 */
      if(ln.cg && !cgs.has(ln.cg)) cgs.set(ln.cg, !!ln.cgNoTime);
      /* 插圖動畫上對著影片時間播的音效（`cue`，ver -2967）也是這一幕要的音效：一起等它載完（§6.6）。 */
      for(const c of ((cgAnimSpec(ln.cg)||{}).cue||[])) for(const n of [].concat(c.se||[])){ const k=(typeof n==='string')?n:n.n;
        if(seSrc(k)) ses.add(seSrc(k)); }
      if(ln.ci) imgs.add(SI_DIR+ln.ci+'.webp'+assetVer(ln.ci));
      for(const n of [].concat(ln.se||[])){ const k=(typeof n==='string')?n:n.n;
        if(seSrc(k)) ses.add(seSrc(k)); }
      /* 立繪：說話者與被指定的角色都要（含表情差分）。 */
      for(const who of [ln.speaker, ln.portrait&&ln.portrait.char].filter(Boolean)){
        const sp=SPEAKERS[who]; if(!sp||!sp.art) continue;
        const art=ART[sp.art]; if(!art) continue;
        imgs.add(art.base);
        const es=exprSrc(art, ln.portrait&&ln.portrait.expr);
        if(es) imgs.add(es);
      }
      const bk = lineBgmKey(ln);
      if(bk && bgmSrc(bk)) bgms.add(bgmSrc(bk));
    }
}
/* 預載：整條 scene 鏈要用到的圖／音效／音樂，**載完（且解碼完）才開演**。
   ⚠⚠ 圖要 `decode()` 不能只等 `onload`（ver -327（-893 前用詞））。`onload` 只代表**下載完**，
     1024×1536 的 webp 真正解碼是在第一次要畫的時候 —— 那一刻剛好是立繪滑入／
     插圖切換，於是第一格會頓一下或空一拍。`decode()` 把解碼也搬到預載頁裡做完。
   ⚠ SE 走 `SFX.preload`（解到 AudioBuffer）、BGM 走 `preloadBgm`（抓成 blob），
     兩者都是真的把資料吃進來，不是只發個請求。
   ⚠ 保底時間拉到 25 秒（原本 8 秒）：Ray 要的是「載完才開始」，8 秒在慢網下
     常常是「還沒載完就開演」。但完全不設上限的話，一個卡住的請求會把人鎖在
     預載頁 —— 所以保留上限，只是拉到不會誤觸的長度。
   ⚠ 每一張圖的 promise 都不會 reject（onerror 也 resolve）：**缺一張圖不該擋住整場**。 */
const PRELOAD_CAP_MS = 25000;
function preloadStory(startId, onProgress, pre){
  const A=pre || collectAssets(startId);
  /* ⚠ 門的素材也要預載：它是**進戰鬥那一刻**才動起來的，沒先抓的話升上去是一片空白。 */
  A.imgs.push(...kerbImgUrls());
  /* ⚠ 門的三支音效也要預載：撞擊音在演出**第 0 毫秒**就要響，
     現抓的話一定遲到（audio.js 的 LATE_PLAY_MS 是 1.5 秒，遲到就乾脆不播）。 */
  for(const k in KERB_SFX) if(KERB_SFX[k]) A.ses.push(KERB_SE_DIR+KERB_SFX[k]+'.'+(KERB_SFX_EXT[k]||'m4a'));
  /* ⚠⚠ **音效先載，圖片後載**（ver -346，Ray：「腳步聲跟跌倒音沒載到」）。
     原本二十幾個請求一起開跑，手機的頻寬全被 3.3 MB 的圖吃掉；只要整包沒在
     `PRELOAD_CAP_MS` 內載完（慢網下很常見），閘門就照樣放行 —— 這時圖已經在
     快取裡、**音效卻還沒解碼完**，於是開場那兩支（`se_steps` / `se_Fall`）
     一播就落進 `LATE_PLAY_MS`（1.5 秒）的「遲到不播」規則，整個消失。
     音效總共只有幾百 KB，先讓它們跑完再抓圖，代價是零。
   ⚠ 圖沒載完最多是晚一拍淡進來；音效沒載完是**直接不響**，兩者的失敗代價不對等。
   ⚠ 順序＝**音效 → 圖 → BGM** 三段串接，總上限**只罩後兩段**（§6.6）。 */
  /* ⚠⚠ **背景排最前**（ver -790，Ray：「城鎮預載優先讀背景」，入憲 §6.6）：背景是
     鋪滿畫面的那一張 —— 手機的連線數有限，瀏覽器按陣列順序發請求，背景排前面就
     先搶到連線、先畫上去；立繪晚一拍淡進來無妨（同 §6.6「圖沒載完最多晚一拍、
     音效沒載完直接不響」的失敗代價不對等）。門的素材（KERB_*）是戰鬥那一刻才用，
     一併排到背景之後。 */
  const isBg = v => String(Array.isArray(v) ? v[0] : v).startsWith(BG_DIR);
  A.imgs.sort((a,b)=>(isBg(a)?0:1)-(isBg(b)?0:1));
  const AUDIO_FIRST_MS = 6000;
  /* 一筆可以是候選鏈（`bgBand` 那一串）：依序試、中一張就停（同 `loadScene` 的 group）。 */
  const imgJobs = ()=> A.imgs.map(src=>new Promise(res=>{
    const list = Array.isArray(src) ? src : [src];
    let i=0;
    const next=()=>{
      if(i>=list.length){ res(); return; }
      const im=new Image();
      im.onerror=next;
      im.onload=()=>{ (im.decode ? im.decode() : Promise.resolve()).then(()=>res(), ()=>res()); };
      im.src=list[i++];
    };
    next();
  }));
  /* 插圖：**先解析出哪一個候選真的存在**，解出來的那一張就是這一次要載的（ver -433）。
     ⚠ 這一步取代了以前「把六個候選整批丟進圖片清單」的作法 —— 那樣不但預載會抓一堆
       必然 404 的名字，**顯示的當下還要再試一輪**，那一輪才是「插圖沒出現」的成因。
     ⚠ 算在圖片那一段（第②段）：它就是圖。 */
  for(const base of A.cgs.keys()) warmCgAnim(base);   // 插圖動畫的影片先抓進快取（ver -2179）
  const cgJobs = ()=> [...A.cgs.keys()].filter(base=>!(cgAnimSpec(base)||{}).video).map(base=>   // 會動的不載靜態圖（ver -3135）
    resolveCg(base, A.cgs.get(base)).then(src=> src ? new Promise(res=>{
      const im=new Image();
      const fin=()=>res();
      im.onerror=fin;
      im.onload=()=>{ (im.decode ? im.decode() : Promise.resolve()).then(fin, fin); };
      im.src=src;
    }) : null));
  const total = A.imgs.length + A.cgs.size + 2;
  let done=0;
  const tick = p => Promise.resolve(p).then(()=>{ done++; onProgress(done/total); });
  /* ① 音效：**沒有時限**（Ray：「音效不載完不放行」）。 */
  const sfxDone = tick(SFX.preload(A.ses).catch(()=>{}));
  /* ② 圖：音效好了才開跑。⚠ `AUDIO_FIRST_MS` 是「圖片**最多**讓路這麼久」
     —— 音效真的卡住時圖片還是要動，不然整頁看起來是死的。
     ⚠ 它**不是**「音效等這麼久就算了」（ver -354 的坑）：下面的 gate 仍然等 `sfxDone`。 */
  const imgsDone = Promise.race([sfxDone, new Promise(r=>setTimeout(r, AUDIO_FIRST_MS))])
    .then(()=> Promise.all([...imgJobs(), ...cgJobs()].map(tick)));
  /* ③ 音樂：排最後。⚠ 晚到不會壞 —— `playBgm` 自己會 `ensureBlob`，最多晚幾百毫秒起播。 */
  const bgmDone = imgsDone.then(()=> tick(SFX.preloadBgm(A.bgms).catch(()=>{})));
  /* ⚠⚠ **總上限只罩後兩段**（ver -430）：25 秒一到就放行的話，那正是
     「音效不載完不放行」的破口。閘門一律等 `sfxDone`。 */
  return sfxDone.then(()=> Promise.race([
    Promise.all([imgsDone, bgmDone]),
    new Promise(r=>setTimeout(r, PRELOAD_CAP_MS)),
  ]));
}

/* ══ 場景之間的「標準讀取頁」（ver -338，Ray 指定）══════════════════════
   與開機那一頁**同一個外觀**（同 id、同 CSS）：金色進度圈 ＋ 百分比 ＋ SAINT INSTALL。
   用途是把**下一個場景**的素材先抓完再演，插在哪由腳本決定（line 的 `load` 欄位）。

   ⚠ 為什麼直接重建同 id 的元素、而不是把開機那一顆留著：開機那顆在揭幕後就被
     main.js 移除了（它掛著語言鈕與提示輪播，留著會一直吃資源）。這裡要的只是外觀，
     重建一顆最單純 —— CSS 已經在 style.css 裡，不必再寫一份。
   ⚠ 不掛語言鈕與提示輪播：那些是開機頁的職責，這裡是**場景之間的過場**，
     停留通常一兩秒，掛上去只會閃一下。
   ⚠ 進度圈的周長 301.59 與 main.js 的 RING_C 是同一個數字（r=48 的 viewBox 100）。
     改一邊要改兩邊 —— 它是 SVG 幾何，不是設定值。 */
const AL_RING_C = 301.59;
/* ══⚠⚠⚠ **讀取頁是門：過了門，門前的東西全殺**（ver -1848，Ray：「探索的時候跑探索，飛行的時候就跑
   飛行，首頁的時候就跑首頁，這些絕不可能出現兩立的狀況／只要過一次預載頁，就是殺光，預載頁以前的東西
   通通殺…不准給我偷藏在下面」）══
   `dest` ＝這道門通往哪裡（'town'／'story'／'battle'）。讀取頁**全黑蓋滿那一刻**叫 `gateHook(dest)`
   （main.js 的 `passGate`，唯一那一支）—— 在任何呼叫端自己的 `onCovered` 之前。
   ⚠ 門的殺法只寫在 `passGate` 一處（鐵律 8）；這裡只負責「在對的時刻、帶著目的地」叫它。 */
let gateHook=null;
export function setGateHook(fn){ gateHook=fn||null; }
function showLoader(dest){
  let ov=document.getElementById('assetLoader');
  /* ⚠ 撿回**正在收**的那一顆：把它的收尾計時器取消，否則等一下它會被移除
     （見 `close()` 的說明）。 */
  if(ov && ov.__closeT){ ov.__closeT.forEach(clearTimeout); ov.__closeT=null; }
  if(!ov){
    ov=document.createElement('div'); ov.id='assetLoader';
    ov.innerHTML='<div id="alRing">'
      + '<svg viewBox="0 0 100 100"><circle class="al-rail" cx="50" cy="50" r="48"/>'
      + '<circle id="alRingProg" class="al-prog" cx="50" cy="50" r="48" stroke-dasharray="'+AL_RING_C+'" stroke-dashoffset="'+AL_RING_C+'"/></svg>'
      + '<div id="alRingTxt"><div id="assetLoaderPct">0%</div><div id="alRingCap">SAINT INSTALL</div></div>'
      + '</div>';
    document.body.appendChild(ov);
  }
  ov.classList.remove('al-done');
  /* ⚠⚠ **進出都走黑色淡入淡出**（ver -433，Ray 指定）。以前是 `appendChild` /
     `removeChild` 硬切：前一幕「啪」一聲被蓋掉、載完又「啪」一聲換成新場景 ——
     兩次硬切。⚠ `#assetLoader` 的底色本來就是近黑（`#0a0812`）、`transition:opacity`
     也早就在 CSS 上，這裡只是給它一個起點與終點。
     ⚠ 淡入要**隔一幀**才拿掉起始的 `.al-fade`：同一幀加上又拿掉的話瀏覽器會把兩次
       計算合併，過場整個跳掉（同 `story.veil` 那一支的 `offsetWidth` 理由）。
     ⚠⚠ **兩段**（ver -439，Ray：「進預載頁、結束預載頁都要黑色淡入淡出」）：
       `.al-blank` ＝這一層已經全黑、但光圈還沒亮。-433 那一版只淡整層，於是
       光圈與底色一起淡進來 ＝ 城鎮的畫面與金色光圈半透明地疊在一起，
       那是溶接不是轉場。順序改成「城鎮 → 黑 → 光圈」、出場反過來走。 */
  ov.classList.add('al-fade','al-blank');
  /* ══⚠⚠⚠ **「已經蓋滿了」要能被等**（ver -1321，Ray：「為什麼我進探索地圖會跳
     首頁圖? 應該是跳讀取圖啊?」）══════════════════════════════════════════
     這一層是**淡入**的 —— 實測前 ~96ms 完全透明、之後還有約 240ms 半透明。
     呼叫端若在那之前就把底下那一層收掉（`enterTown` 以前就是同步 `home.remove('on')`），
     那 300 多毫秒露出來的就是**再底下的東西**：首頁，或 `#app`（＝挑戰那張敵人立繪）。
     ⇒ `covered` 在**真的全黑之後**才 resolve，收底下那一層的動作掛在它上面。
     ⚠ 不要改成「一開始就不透明」：淡入是 -433/-439 Ray 指定的（進出都要黑色淡入
       淡出），而且在**有東西在底下**的正常情況它是對的 —— 錯的是呼叫端提早收。 */
  let _cov; const covered=new Promise(r=>{ _cov=r; });
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(!ov || !ov.parentNode){ _cov(); return; }
    ov.classList.remove('al-fade');                       // ① 黑幕淡入
    setTimeout(()=>{ if(ov && ov.parentNode) ov.classList.remove('al-blank');
                     if(gateHook) try{ gateHook(dest||'story'); }catch(e){ console.warn('[gate]', e); }
                     _cov(); },
               AL_FADE_MS);                               // ② 全黑之後才亮光圈（也是「蓋滿了」）
  }));
  return {
    covered,
    set(p){
      const pr=document.getElementById('alRingProg'), pc=document.getElementById('assetLoaderPct');
      if(pr) pr.style.strokeDashoffset=(AL_RING_C*(1-p)).toFixed(1);
      if(pc) pc.textContent=Math.round(p*100)+'%';
    },
    /* 淡出，淡完才真的拿掉。⚠ 呼叫端（`runLoadGate`）要把黑幕留到淡完，
       否則讀取頁還在淡出、底下的黑幕就先掀開了。
       ⚠ 兩段（ver -439）：**先收光圈剩一片黑，再把黑掀開** —— 直接淡整層的話
         玩家會看到光圈與新場景疊在一起。整段的長度是 `AL_CLOSE_MS`，
         呼叫端要等的是那一個，不是 `AL_FADE_MS`。 */
    /* ⚠⚠ 收場的計時器**掛在元素身上**（`__closeT`）：收一次要花 `AL_CLOSE_MS`，
       這段期間若又有一道讀取閘門開起來，`showLoader()` 會撿到這一顆**正在死的**
       元素當成新的用 —— 然後舊的收尾計時器一到就把它整個移除，新的讀取頁等於
       沒出現過（實測連按兩下 SKIP 就會撞到）。撿回去的那一支負責把它們清掉。 */
    close(){ if(!ov) return;
      const T=[]; ov.__closeT=T;
      ov.classList.add('al-blank');                       // ① 光圈淡掉，只剩全黑
      T.push(setTimeout(()=>{
        if(!ov || !ov.parentNode) return;
        ov.classList.add('al-fade');                      // ② 黑幕淡出，揭開新畫面
        T.push(setTimeout(()=>{
          if(ov && ov.parentNode) ov.parentNode.removeChild(ov);
          if(ov) ov.__closeT=null;
        }, AL_FADE_MS+60));
      }, AL_BLANK_MS)); }
  };
}
/* 讀取頁淡入／淡出的長度。⚠ 與 `style.css` 的 `#assetLoader{transition:opacity .5s}`
   是同一個量，這裡取略短一點當「什麼時候可以拿掉」的依據（鐵律 7 的但書：
   改一邊要看另一邊）。 */
const AL_FADE_MS = 420;
/* 光圈自己淡進／淡出的長度。⚠ 與 `style.css` 的 `#alRing{transition:opacity .26s}`
   同一個量（同 `AL_FADE_MS` 的但書：改一邊要看另一邊）。 */
const AL_BLANK_MS = 260;
/* 收掉讀取頁**整段**要多久（收光圈 ＋ 掀黑幕）。⚠ 呼叫端等的是這一個 ——
   等成 `AL_FADE_MS` 的話黑幕會在光圈還沒收完時就先掀開。 */
const AL_CLOSE_MS = AL_BLANK_MS + AL_FADE_MS;

/* 演到 `{ load:'sceneId' }` 這一行：擋上標準讀取頁，把那個場景的素材抓完再往下走。
   ⚠ 停留有**下限 600ms**：快取全中時只要一百多毫秒，閃一下讀起來像破圖不像在載入
     （同 ver -327 劇情預載頁的理由）。 */
/* ⚠ 前後包一層**黑幕**（ver -350，Ray：「從地宮收尾到會客廳黑色淡入淡出」）：
     黑幕淡入 → 讀取頁 → 讀完收掉讀取頁 → **在全黑之下**演出新場景的第一拍 → 黑幕淡出。
   為什麼要包：讀取頁是硬切上來的，前一幕的畫面「啪」一聲被蓋掉、載完又「啪」一聲換成
   新場景 —— 兩次硬切。黑幕把兩次都藏起來，讀起來是一次剪接。
   ⚠ 新場景的第一拍要在**黑幕還蓋著的時候**演（先 advance 再淡出），否則玩家會看到
     舊畫面殘留一格才換 —— 那正是 -340 換插圖時解過的同一個問題。 */
/* ══ 換場**唯一**的那道門 —— 先放掉上一個畫面的，再只載這一段要的 ══
   ⚠⚠ **所有換場的路徑都要走這一支**（鐵律 8）。寫成「每個轉場記得清」的話，
     新增第五條路徑必漏 —— 那正是 ver -370 那一課（規矩寫給呼叫端就會被繞過）。
   ⚠ **什麼時候該跳讀取頁**：CLAUDE.md 鐵律 13 那五條，不要在這裡另立一套。
   ⚠ `spec` 四欄，都可以省略：
       ses  : 音效**名**（story 的 SE 表）或已解析路徑 —— 這一段真的會用到的那幾支
       bgms : BGM **短名**（`BGM_ALIAS`）或已解析路徑
       imgs : **馬上要畫**的圖（城鎮的入口背景／劇情的第一張）→ 真的解碼
       warm : 這一段其餘的圖 → **只暖 HTTP 快取，不解碼**（見 warmUp）
   ⚠⚠ 順序照 §6.6：**音效 → 圖 → 音樂**，音效那一段**沒有時限**；
     總上限只罩後兩段 —— 罩到音效就是那條規矩的破口。
   ⚠ 清場排在最前面，而且**只留接下來要用的**：`releaseAudio` 會自己保住正在播的
     那一首 BGM，所以不必在呼叫端記得把它加進 keep。
   ⚠ `onReady` 是在**黑幕還蓋著**的時候呼叫的（同 `runLoadGate` 的 `advance()`）：
     新畫面要在讀取頁淡出之前擺好，不然會看到它「長出來」。 */
/* ⚠ 第三個參數 `onCovered`（ver -1321）＝**讀取頁已經全黑**那一刻。
   「把底下那一層收掉」一律掛在它上面，不要在叫 `loadScene` 的當下就收
   —— 讀取頁是淡入的，提早收就會露出再底下的東西（見 `showLoader` 的說明）。 */
/* 目前這個場景（劇情／城鎮）那道門載的音訊（ver -1866）。戰鬥是**疊在場景上**的一段，
   打完回到同一個場景而且不經過讀取頁 —— 戰鬥的門放音訊時要保住這一份（main.enterBattleAssets）。 */
let _sceneAudio = [];
export function sceneAudio(){ return _sceneAudio.slice(); }
/* ══ 進圖前先把時間定好（ver -2244，Ray：「進入地圖後先讀時間再放背景差分 不要進了圖以後再改」）══
   一段劇情**開頭**（第一句有字的台詞之前）就改時間的拍（`clockSet`／`clockToNext`，例：夜襲開場設成 23:00），
   以前是演到那一拍才改 —— 而背景在那之前就照舊時間畫上去了，於是一進圖背景就在眼前換一次時段。
   城鎮畫背景之前先呼叫這一支：把那幾拍的時間先套用、記在 `clockPreApplied`，演到那一拍時跳過不再套。
   ⚠ 只看**開頭**那幾拍：劇情中途的改時間是演出（「時間過去了」），那一拍換背景是對的。 */
const clockPreApplied = new WeakSet();
/* 呼叫端把某一拍複製一份（例：城鎮給第一句加 `delay`）時，標記要跟著過去，不然複製品會被當成沒套過、再推一次時鐘。 */
export function copyLine(orig, extra){
  const c=Object.assign({}, orig, extra||{});
  if(clockPreApplied.has(orig)) clockPreApplied.add(c);
  return c;
}
export function preApplyClock(lines){
  for(const ln of (lines||[])){
    if(!ln || typeof ln!=='object') continue;
    const said = (ln.text!=null && String(ln.text).trim()!=='') || ln.blank;
    if(ln.clockToNext!=null || ln.clockSet!=null || ln.clockAddDays>0){
      if(ln.clockToNext!=null){ try{ clock.advanceToNextHour(ln.clockToNext); }catch(_){} }
      if(ln.clockSet!=null){ try{ clock.setHourToday(ln.clockSet); }catch(_){} }
      if(ln.clockAddDays>0){ try{ clock.advance((ln.clockAddDays|0)*1440); }catch(_){} }
      clockPreApplied.add(ln);
    }
    if(said || ln.battle || ln.goFlight) break;
  }
}
export function loadScene(spec, onReady, onCovered){
  spec = spec || {};
  const path = (v, f) => (typeof v === 'string' && v.indexOf('/') < 0) ? f(v) : v;
  /* ver -1866：常駐那幾支（槍棺／點擊音）一併載 —— 城鎮的 `TOWN_SE` 裡沒有它們，
     第一次開棺就得現抓，手機上超過 LATE_PLAY_MS 就整聲不響。已經在的不會重抓。 */
  const ses  = [...new Set((spec.ses  || []).map(v => path(v, seSrc)).concat(SFX.residents()))].filter(Boolean);
  const bgms = (spec.bgms || []).map(v => path(v, bgmSrc)).filter(Boolean);
  const imgs = (spec.imgs || []).filter(Boolean).concat(kerbImgUrls());   // 門的圖每一道門都載（ver -2218，見 KERB_IMGS）
  const warm = typeof spec.warm==='function' ? spec.warm : (spec.warm || []).filter(Boolean);
  _sceneAudio = ses.concat(bgms);
  try{ SFX.releaseAudio(ses.concat(bgms)); }catch(e){}      // ① 放掉上一個場景
  const ui = showLoader(spec.dest || 'story');
  /* ⚠⚠ 過門＝門前的曲子收掉（ver -2884，Ray：「只要有預讀頁，前面的東西全部清掉」）—— 門後由 onReady
     （`town.open`／`resumeFrom`）放這一張圖／這一段的曲子；同一首也是重新起播。戰鬥那一道門由戰鬥自己放曲。 */
  if(spec.dest!=='battle') ui.covered.then(()=>{ stageBgm=null; try{ SFX.stopBgm(0); }catch(_){} });
  if(typeof onCovered==='function') ui.covered.then(()=>{ try{ onCovered(); }catch(e){ console.warn('[load] onCovered', e); } });
  const t0 = Date.now();
  const total = ses.length + imgs.length + bgms.length + (typeof spec.pre==='function'?1:0) + 1;
  let done = 0;
  const tick = p => Promise.resolve(p).then(()=>{}, ()=>{})
                      .then(()=>{ done++; ui.set(Math.min(1, done/total)); });
  const sfxDone  = tick(SFX.preload(ses).catch(()=>{}));     // ② 音效：無時限
  /* ③ 圖：入口那一張真的解碼。
     ⚠⚠ **一筆可以是「候選鏈」**（時段差分那一串，`town.bgCandsOf` 回的就是）——
       那時要**依序試、中一張就停**（同 `town.bgFor` 的 `tryAt`），
       不可以整串平行丟出去：北方泊地的廣場一格會生出 **36 個候選**，
       平行丟＝35 個 404，而那正是 -1293「候選鏈少吃 429 個 404」在修的事。
     ⚠ 裸名（沒有 `/`）走 `imgSrc()` 補目錄與副檔名 —— `bgCandsOf` 回的是**基底名**，
       直接當 src 會去要網站根目錄，整串必然 404（ver -1297 實測踩到）。 */
  const one = src => new Promise(res=>{
    const im=new Image(); const fin=()=>res();
    im.onerror=fin;
    im.onload=()=>{ (im.decode ? im.decode() : Promise.resolve()).then(fin, fin); };
    im.src = (typeof src==='string' && src.indexOf('/')<0) ? imgSrc(src) : src;
  });
  const group = list => new Promise(res=>{
    let i=0;
    const next=()=>{
      if(i>=list.length){ res(); return; }                  // 一個都載不到也放行（同 bgFor）
      const nm=list[i++];
      const im=new Image();
      im.onerror=next;
      im.onload=()=>{ (im.decode ? im.decode() : Promise.resolve()).then(res, res); };
      im.src = (typeof nm==='string' && nm.indexOf('/')<0) ? imgSrc(nm) : nm;
    };
    next();
  });
  /* ⚠⚠ `spec.pre` ＝**由擁有那份資料的那一層自己把圖解出來**（回一個 Promise）。
     城鎮用它：候選鏈探測一次、答案記回 `bgResolved`，進城後 `bgFor` 直接命中。
     不給它的話同一串候選會被探兩次（這裡一次、`bgFor` 再一次），而 **404 不進
     HTTP 快取** —— 實測北方泊地旅店那一格白吃 35 個 404 兩輪（ver -1297）。 */
  const preJob = typeof spec.pre === 'function' ? Promise.resolve().then(spec.pre) : null;
  const imgsDone = sfxDone.then(()=> Promise.all(
    imgs.map(v => tick(Array.isArray(v) ? group(v) : one(v)))
        .concat(preJob ? [tick(preJob.catch(()=>{}))] : [])));
  const bgmDone  = imgsDone.then(()=> tick(SFX.preloadBgm(bgms).catch(()=>{})));  // ④ 音樂
  return sfxDone.then(()=> Promise.race([
      Promise.all([imgsDone, bgmDone]),
      new Promise(r=>setTimeout(r, PRELOAD_CAP_MS)),
    ])).then(()=>{
      ui.set(1);
      /* 至少讓讀取頁停 600ms：載得太快的話它只會閃一下，比沒有還糟（同 runLoadGate）。 */
      setTimeout(()=>{
        ui.close();
        try{ if(onReady) onReady(); }catch(e){ console.warn('[loadScene] onReady 爆了：', e); }
        /* ⚠ `warm` 可以是**一支函式**：候選鏈要依序試、答案要記回擁有它的那一層
           （城鎮的 `bgResolved`），那一段邏輯不該搬進這裡（鐵律 7/8）。 */
        try{ if(typeof warm==='function') warm(); else warmUp(warm); }catch(e){}
      }, Math.max(0, 600-(Date.now()-t0)));
    });
}
/* 這一段其餘的圖：**只暖 HTTP 快取，絕不 `new Image()`**（ver -1295 的坑）——
   一座城十幾格，解碼後上百 MB。走過去時 `<img>` 現抓即顯示，而且只解碼那一張。
   ⚠ 同時只開 3 條：讀取頁剛收掉、玩家正在操作，這一批不該跟真的要用的圖搶連線。 */
function warmUp(list){
  let i = 0;
  const next = ()=>{ if(i >= list.length) return; fetch(list[i++]).catch(()=>{}).then(next); };
  for(let k=0; k<3; k++) next();
}

/* ══⚠⚠⚠ `{ load:true }` ＝**這一段自己的讀取頁**（ver -2884，Ray：「只要有預讀頁，前面的東西全部清掉，
   不然網路版會有劇情推進但背景或音樂沒換的狀況」）══
   城鎮／旅店的臨時段落不是 `MAIN_SCRIPT` 的一場，`load:'sceneId'` 用不上 —— `true` ＝收**這一拍之後、
   到下一個 `load` 為止**那幾拍要用的素材（`collectLines`，同一支）。門開在 `'town'`（人還在這座城裡，
   城鎮介面不 suspend）；主線那一種照舊 `'story'`。
   ⚠⚠ 讀取頁**全黑蓋滿那一刻**把門前的舞台全收（`wipeForGate`）：背景／插圖／中景／立繪／對白框／BGM／
     story 自己的循環音效。門後第一拍等素材**全部載完**才演，所以它寫的 `bg:`／`bgm:` 一定換得上。 */
/* 舞台上「畫出來的東西」全收：背景／插圖／中景／立繪／對白框／情境卡／fx。
   讀取頁（wipeForGate）與 main 的 passGate（killStage）共用這一支（鐵律 8）。 */
function clearStageVisuals(){
  clearCast();
  clearCg();
  clearStageLeftovers();                 // ⚠ 會收 #storyFade
  stageBg=null; stageCi=null;
  /* ⚠ 會動的背景（-3135 起不設 src、掛 `data-anim`）也要一起拿掉並停影片（ver -3142，Ray：「第一場夢境…第二天在旅店的對話背景還是地宮」）——
     只拿 `src` 的話 `shownName` 還回動畫的名字，地宮的影片會穿過讀取頁一路疊到門後的旅店上。 */
  for(const id of ['storyBg','storyCi']){ const el=$(id); if(el){ el.classList.remove('on','fading','pan-up'); el.removeAttribute('src'); if(el.dataset && el.dataset.anim) delete el.dataset.anim; } }
  stopBgAnim();
  const fx=$('storyFx'); if(fx) fx.innerHTML='';
  const card=$('storyCard'); if(card) card.classList.remove('on');
  const b=$('storyBubble'); if(b) b.style.visibility='hidden';
  stopTyping(); { const tx=$('storyText'); if(tx) tx.textContent=''; }
}
/* 門（main 的 passGate）殺舞台：收場＋把畫面上的東西全拿掉。
   只 `close()` 的話舞台藏起來了，`#storyBg` 的圖還掛著 —— 下一次有人把舞台打開
   （飛行交棒的槍棺門 `showKerbGate`）它就回來了（ver -3088，羽蛇戰門後的北泊港口）。
   ⚠ 門＝passGate／回首頁（killAllPages、setHomeReturn）一律走這支；`close()` 只留給
     「槍棺門開了進戰鬥」那幾處 —— 那是同一張地圖上打一場，打完要回到同一張背景。
   `opts` 照傳給 `close`（回首頁要接首頁曲與離場回呼）；不給＝門的預設，舞台沒開就不收場。 */
export function killStage(opts){
  const st=$('storyStage');
  if(opts) close(opts);
  else if(st && st.classList.contains('on')) close({ keepBgm:true, noExit:true });
  clearStageVisuals();
  if(st) st.classList.remove('town-on');
}
function wipeForGate(){
  clearStageVisuals();                   // ⚠ 收了 #storyFade —— 下面重新蓋回去（讀取頁收掉前它要在）
  stageBgm=null; try{ SFX.stopBgm(0); }catch(_){}
  try{ stopFx(); }catch(_){}
  const fade=$('storyFade');
  if(fade){ fade.style.transitionDuration='0ms'; fade.classList.add('on'); void fade.offsetWidth; fade.style.transitionDuration=''; fadeOwner='gate'; }
}
function runLoadGate(sceneId){
  const fade=$('storyFade');
  if(fade){ fade.classList.add('on'); fadeOwner='gate'; }   // 這一塊不給 flushCgFade 收
  const here = sceneId===true;
  let A=null;
  if(here){
    const imgs=new Set(), bgms=new Set(), ses=new Set(), cgs=new Map();
    const rest=[];
    for(let i=lineIdx+1; i<cur.lines.length; i++){ const ln=cur.lines[i]; if(ln && ln.load) break; rest.push(ln); }
    collectLines(rest, imgs, bgms, ses, cgs);
    A={ imgs:[...imgs], bgms:[...bgms], ses:[...ses], cgs };
  }
  /* 上一個場景的音訊放掉（ver -1297，同 `loadScene` 的①）。⚠ `collectAssets` 收的是
     **這一段**要用的，所以 keep 就是它 —— 正在播的那一首由 releaseAudio 自己保住。 */
  try{ const A2=A||collectAssets(sceneId); _sceneAudio=A2.ses.concat(A2.bgms.map(b=>bgmSrc(b)||b)); SFX.releaseAudio(_sceneAudio); }catch(e){}
  const ui=showLoader(here ? 'town' : 'story');
  ui.covered.then(()=>{ try{ wipeForGate(); }catch(e){ console.warn('[load] wipe', e); } });
  const t0=Date.now();
  const gateCur=cur;
  Promise.all([ui.covered, preloadStory(sceneId, p=>ui.set(p), A)]).then(()=>{
    if(cur!==gateCur) return;                    // 這一段已經被別的畫面接手了
    ui.set(1);
    setTimeout(()=>{
      ui.close();                                  // 讀取頁開始淡出（ver -433）
      noSkipUntil=0; blankUntil=0;                 // 門前那一拍的保護期不准擋住門後第一拍（擋了就沒人再推）
      advance();                                   // 在黑幕底下把新場景的第一拍演出來
      /* 讀取頁檢查點（ver -555，Ray：「沒有旅店手動存檔就以上一次讀取頁之後的
         那一幕開始銜接」）：新場景第一拍已演出來 → 此刻的位置寫進 auto 格
         （main.js 掛 save.autoSave 進來，story 不 import 存檔系統——會循環）。 */
      /* ⚠ 城鎮段落自己的讀取頁（`load:true`）不落點：那是一段戲的中間（夢境），存在這裡＝記錄點落在鏈子中間（同 inn 小睡不存檔）。 */
      if(checkpointHook && !here) try{ checkpointHook(); }catch(e){}
      /* ⚠ 黑幕要等**讀取頁淡完**才掀（ver -433）：以前 120ms 就掀，那時讀取頁還沒
         淡走 —— 現在它是淡的，先掀黑幕會看到「讀取頁疊在新場景上一起變淡」。 */
      /* ⚠ 只掀**自己**蓋的那一塊：新場景第一拍若是 `fadeOut`（夢境開場那種），黑幕已經交給那一拍了。 */
      setTimeout(()=>{ if(fade && fadeOwner==='gate'){ fade.classList.remove('on'); fadeOwner=null; } }, AL_CLOSE_MS+120);
    }, Math.max(0, 600-(Date.now()-t0)));
  });
}
/* 讀取頁檢查點的掛鉤（ver -555）：main.js 注入 save.autoSave —— 同 battleHandler
   的作法（story 不認識存檔系統，單向資料流）。 */
let checkpointHook = null;
export function setCheckpointHook(fn){ checkpointHook = fn || null; }
/* ══⚠⚠ **腳本上的存檔點**：那一拍寫 `checkpoint:true`（ver -653（-893 前用詞），Ray：「黑爪戰後
   加一個記錄點」）══
   ⚠ 為什麼需要它：城鎮的 act 是**整段演完**才落點（`town.enter` 的收尾），而一個 act
   可能很長（教堂那一段是「對白 → 打一場 → 戰勝 → 娜塔莉那一幕 → 插圖」）——
   中間想存就得有一個「這一拍存」的辦法。
   ⚠ 走的是**同一支** `checkpointHook`（＝ `save.autoSave`，鐵律 8）：
   讀取頁、城鎮、腳本三條路都存進同一格。
   ⚠ 它與「一場之內不落點」（ver -639）不衝突：那一條看的是 `battleSession`，
   而寫得出 `checkpoint:true` 的地方都是段落之間，不會在連續戰鬥中途。 */
function lineCheckpoint(){ if(checkpointHook) try{ checkpointHook(); }catch(e){} }

export function open(pos, done){
  const st=$('storyStage'); if(!st) return;
  resetStage();
  stopKerberos();                       // 上一場的門要歸位（不然這次一進來門就是開的）
  onExit = done || null;
  active = true;
  st.classList.add('on');
  document.body.classList.add('story-on');
  resetCamera();                        // 這一場重新量一次相機（見 camPxCm）
  SFX.unlock();
  const id = (pos && pos.scene && MAIN_SCRIPT[pos.scene]) ? pos.scene : MAIN_ENTRY;
  /* 預載頁：先擋著，載完才開演。⚠ 從戰鬥接回來（pos.line>0）時不再擋一次 ——
     那些圖上一輪已經抓過了，再擋一次只是多一個黑畫面。 */
  const go=()=>{
    layoutKerberos();     // ⚠ 要在舞台已經 .on 之後量 —— display:none 的元素量出來全是 0
    playScene(id);
    if(pos && pos.line>0 && cur){
      /* ⚠⚠ 續播位置**可能剛好等於該段的長度**（ver -322 修）。
         戰鬥若是一段的最後一句，resume 就是 `lines.length` —— 舊寫法用
         `pos.line < cur.lines.length` 擋掉，於是條件不成立、停在第 0 句
         ＝**打完教學回到故事開頭**（Ray 回報）。
         正解是「超出就走 next 接下一段」，那本來就是 endScene 的行為。 */
      if(pos.line < cur.lines.length){ lineIdx=pos.line; renderLine(); }
      else { lineIdx = cur.lines.length; endScene(); }
    }
  };
  if(pos && pos.line>0){ go(); return; }
  /* ⚠ 讀取頁走**開機那一頁的標準外觀**（Ray 指定：「story 按下時就要跑讀取」）——
     不再用劇情自己那一顆簡版（#storyLoad 已停用，DOM 與 CSS 先留著）。
     ⚠ 最短顯示 600ms：快取全中的時候只要一百多毫秒，閃一下讀起來像破圖。 */
  const ui=showLoader('story');
  ui.covered.then(()=>{ stageBgm=null; try{ SFX.stopBgm(0); }catch(_){} });   // 過門＝門前的曲子收掉（ver -2884，同 loadScene）
  const t0=Date.now();
  Promise.all([ui.covered, preloadStory(id, p=>ui.set(p))]).then(()=>{
    ui.set(1);
    /* 開場那一頁也是讀取頁（ver -555）：第一拍演出來就落一次檢查點 ——
       玩家在第一個 {load} 閘門之前退出，「繼續」也接得回這一幕。 */
    setTimeout(()=>{ ui.close(); go(); if(checkpointHook) try{ checkpointHook(); }catch(e){} },
               Math.max(0, 600-(Date.now()-t0)));
  });
}

/* main.js 注入戰鬥發動器：fn(battleId, resumePos)。
   ⚠ 回來時由 main.js 呼叫 `open(resumePos)` 續播 —— story 自己不知道戰鬥何時結束。 */
export function setBattleHandler(fn){ battleHandler = fn || null; }
/* ══ 戰前預載的起點與終點（ver -3064，docs/PRELOAD_PLAN_BATTLE.md）══════════════════════
   起點：每一拍往後掃到**這一段裡下一個 `{battle}`**（掃不到再看下一幕、遇到讀取頁那一拍就停）；
     拍上寫 `preload:'<battleId>'` 可以更早起跑（戰鬥在更後面的段落時用）。
   終點：`{battle}` 那一拍，開棺之前等 main 注入的 `battleGate`（它有上限，不會卡死）。
   ⚠ story 不認得 combat／enemy：兩支都由 main 注入，這裡只傳 id。 */
let battlePreloadHook=null, battleGateHook=null, preloadedBattle=null, battleGatePass=null, battleGateWaiting=false;
export function setBattlePreload(fn){ battlePreloadHook = fn || null; }
export function setBattleGate(fn){ battleGateHook = fn || null; }
function lookAheadBattle(){
  if(!battlePreloadHook || !cur || !cur.lines) return;
  const L=cur.lines, here=L[lineIdx];
  let id = (here && typeof here.preload==='string') ? here.preload : null;
  if(!id) for(let i=lineIdx;i<L.length;i++){ const b=L[i] && L[i].battle; if(typeof b==='string'){ id=b; break; } }
  if(!id && cur.next && MAIN_SCRIPT[cur.next])
    for(const ln of (MAIN_SCRIPT[cur.next].lines||[])){ if(ln.load) break; if(typeof ln.battle==='string'){ id=ln.battle; break; } }
  if(id && id!==preloadedBattle){ preloadedBattle=id; try{ battlePreloadHook(id); }catch(_){} }
}
/* ══⚠⚠ **「這張圖現在該放哪一首」**（ver -913）══ 給 `bgmAfter:'@town'` 用的。
   ⚠ 為什麼不在戰鬥卡上直接寫曲名：那會變成同一個量兩個計算點（鐵律 7）——
     森林現在的 `misty` 是**暫代**（Ray：「森林曲後換」），換的時候只該改
     `TOWNS[].bgm` 一處；卡上再抄一份，日後一定有一邊沒跟上。
   ⚠ 注入不 import（story 不認識城鎮，同 `setTownOpener`）；不在城裡就回 null，
     `resumeFrom` 自己退回「戰前那一首」。 */
let townBgmFn = null;
export function setTownBgm(fn){ townBgmFn = fn || null; }
/* 這一拍的 `bgm:` 解成曲名。`bgm:'@town'` ＝這張圖現在的曲子（同 `bgmAfter:'@town'`，真相在 `TOWNS[].bgm`／`bgmWhen`）；
   問不到（不在城裡）回 undefined ＝這一拍不動曲子。 */
/* 一段戲**開頭**（第一句台詞／戰鬥為止）就換的曲子（ver -2884，Ray：「北泊送行那一段 BGM 一開始就是航行用的那一首」）——
   城鎮抵達時拿它取代這張圖的曲子，不要先放舊曲再換。沒有就回 null。 */
export function openingBgm(lines){
  for(const ln of (lines||[])){
    if(!ln || typeof ln!=='object') continue;
    const k=lineBgmKey(ln); if(k) return k;
    const said = (ln.text!=null && String(ln.text).trim()!=='') || ln.blank;
    if(said || ln.battle || ln.goFlight || ln.load) break;
  }
  return null;
}
function lineBgmKey(ln){
  if(!ln || ln.bgm===undefined) return undefined;
  if(ln.bgm==='@town'){ const k = townBgmFn ? townBgmFn() : null; return k || undefined; }
  return ln.bgm;
}
/* ══⚠⚠⚠ **腳本攤得開小地圖**（`map:true`，ver -1397）══ 由 main 注入
   （`town.showMapForStory`；story 不 import town，方向不可以反過來）。
   ⚠⚠ **只收自己開的那一次**（`mapByLine`）：玩家可能是自己按鈕把它攤開的，
     清場時一起收掉等於幫他關掉他打開的東西（鐵律 9：誰開的誰收）。
   ⚠ 城裡沒有地圖時 `showMapForStory` 回 false ⇒ 什麼都不記，收尾也不會去動它。 */
let mapViewFn = null, mapByLine = false;
export function setMapView(fn){ mapViewFn = fn || null; }
function storyMap(on){
  if(on){ if(mapViewFn && mapViewFn(true)) mapByLine = true; return; }
  if(!mapByLine) return;
  mapByLine = false;
  try{ if(mapViewFn) mapViewFn(false); }catch(_){}
}
/* ══⚠⚠ **安全區：閉棺結算**（ver -913，Ray：「走進就閉棺，跳結算頁。但若之前
   沒有發生戰鬥就不會作動」）══ 腳本／段落寫 `{ settle:true }` 那一拍。
   ⚠ 它與 `line.battle` 是**同一族**（把畫面交出去、打完接回來），所以續播位置、
     回程、收尾全部沿用那一套（鐵律 8）—— 差別只有「交給誰」：那一支交給戰鬥，
     這一支交給結算頁。
   ⚠ **沒有帳就不該走到這裡**：判斷在呼叫端（城鎮的 `restActDue` 問
     `state.sessionStats`）—— 這裡只負責交棒。 */
let settleHandler = null;
export function setSettleHandler(fn){ settleHandler = fn || null; }
/* ══⚠⚠ **腳本那一拍也要先問「有沒有帳」**（ver -2947，Ray：「古墓戰強制安雅那一場打完會卡住
   會多閉一次棺然後卡在那裡」）══
   城鎮的 `restActDue` 會先問帳，但**腳本寫死的 `{ settle:true }` 沒有人問**。
   -2258 起 B 級以上的怪打贏就自帶閉棺結算（並清帳）—— 緊接著的 `settle` 拍再關一次棺，
   `restSettle` 發現沒帳回 false，劇情就沒人接回來（古墓 `tomb_low_ni` 的 gk_offset 是 B 級）。
   ⇒ 由 main 注入 `combat.hasSessionBank`；沒帳＝**連關棺都不演**，直接下一拍（同免戰那條）。 */
let settleDue = null;
export function setSettleDue(fn){ settleDue = fn || null; }
/* 料理的**帳**（ver -953）：`loot.cookDish` 由 main 注入 —— story 不 import loot
   （那一層是道具與單子，方向不對）。回傳 { ok, first }。 */
let cookHandler=null;
export function setCookHandler(fn){ cookHandler = fn || null; }
/* 打開廚房菜單（ver -956）：由 main 注入（story 不 import loot／town）。
   參數是一個 `onCook(id, first)` 回呼 —— 玩家挑好之後由這裡接手演出。 */
let kitchenHandler=null, kitchenOpen=false;
export function setKitchenHandler(fn){ kitchenHandler = fn || null; }
/* 門全開的掛鉤（ver -875）：main 注入 combat.releaseEnemyRise——降臨等門開。 */
let gateOpened=null;
export function setGateOpened(fn){ gateOpened = fn || null; }
/* 門**撞頂**那一刻要做的事（ver -356 由「開始上推」改到這裡，Ray 指定）。
   ⚠ 由 main.js 注入，story.js 不去認識「戰鬥的曲子叫什麼」——單向資料流。
   ⚠ 為什麼不放在 `battleHandler` 裡：那一支是在門**開到縫**（onGap）才呼叫的，
     距離開始上推有 3 秒多（rise 1000 ＋ 撞頂 ＋ 解鎖 ＋ 紋章浮起 1600）。 */
/* ⚠ 把**這一場的 id** 交給 cue（ver -614（-893 前用詞））：戰鬥卡可以指定自己的曲子
   （`config.battles[].bgm`），撞頂那一拍就得放對的那一首 —— 沒有 id 的話
   啟動層只能一律放 `bgm_battle`。 */
let battleCueId=null;
/* 飛行頁交棒的兩條路（橋接 battle／開機 bootBattleGate）不經過腳本的 battle 拍，
   battleCueId 沒人設 → riseCue 一律放回預設 bgm_battle（ver -746（-893 前用詞） 修，Ray：
   「羽蛇戰 bgm 不對」）—— 交棒端用這一支把「這一場是誰」告訴撞頂那一拍。
   曲子仍由 main 的 battleBgmOf 一處決定（鐵律 7），這裡只傳遞 id。 */
export function setBattleCueId(id){ battleCueId = id || null; }
function riseCue(){ if(battleCue) try{ battleCue(battleCueId); }catch(e){} }
let battleCue = null;
export function setBattleCue(fn){ battleCue = fn || null; }
/* ══⚠⚠ **這一場的曲子要在「門推上去」那一瞬就進**（ver -1433，Ray：「追擊戰 bgm
   從槍棺推上開播，初戰也是」）══
   預設是**撞頂**才進（ver -356，說明在 `playKerberos` 的 ②）—— 那是通則，
   這是**逐場的宣告**：戰鬥卡寫 `bgmOnRise:true`。
   ⚠ 為什麼是卡上的旗不是全域改：-356 那條「上推那一秒還是劇情的餘韻」
     對一般戰鬥仍然成立；追擊戰不一樣 —— 它整段都在追，門一動音樂就該起來。
   ⚠ 判斷由 main 注入（story 不 import config，同 `battleCue` 的理由）。 */
let battleEarly = null;
export function setBattleEarly(fn){ battleEarly = fn || null; }
function riseEarly(){
  if(!battleEarly) return false;
  try{ return !!battleEarly(battleCueId); }catch(e){ return false; }
}
/* scene 的 `thenTown:'capital'`：這一段演完就進城鎮探索（ver -369）。
   ⚠ 注入而不是 import —— 城鎮不在劇情的依賴圖裡（同 battleHandler 的作法）。 */
let townOpener = null;
export function setTownOpener(fn){ townOpener = fn || null; }

export function close(opts){
  if(edTab) edClose();   // 管理人的對話編輯面板（ver -1866）
  stopShake(); stopQuake(); stopTint(); stopSenseBurst();   // 離場一定停（跨句演出的出口，-638／-664／-1185）
  clearInterval(typing); typing=null;
  pendingReveal=null; cgTap=null;    // ⚠ 離場：還沒演的那一拍**丟掉**（同 playScene，ver -430）
  clearTimeout(waitT); waitT=null;
  clearTimeout(autoT); autoT=null;   // ⚠ 沒清的話劇情關掉之後還會推一句（然後在關著的舞台上演）
  const b0=$('storyBubble'); if(b0) b0.style.visibility='';
  active=false; cur=null;
  stopModes(); clearTimeout(autoT2); autoT2=null; onTyped=null;
  kerbNoPend=false;   // 飛行門的「不掛吊墜」只到這一幕為止（ver -485）——城鎮的吊墜是整備入口，不能被殘留旗標藏掉
  stopKerberos();
  const st=$('storyStage'); if(st) st.classList.remove('on');
  document.body.classList.remove('story-on');
  leaveSlot('L'); leaveSlot('R');
  /* ⚠ 黑幕歸位（ver -430）：它是持續狀態，離場時還蓋著的話下次一進來就是一片全黑。
     ⚠ **0ms**：這是重置不是演出 —— 舞台已經收掉了，沒有人看得到它淡出。 */
  veil(false, 0);
  /* ⚠ 劇情有自己的 BGM，離場一定要把主畫面那首接回來 —— 不接的話回到首頁
     還在放劇情曲，而首頁的播放邏輯只在「進首頁」那一刻跑一次，不會自己修正。 */
  stageBgm=null;
  /* ⚠ 交棒給戰鬥時**不要**接回首頁 BGM（keepBgm）—— 戰鬥有自己的曲子。 */
  if(!(opts && opts.keepBgm)){
    try{ SFX.playBgm(HOME_BGM, {fadeInMs:600, volume:fileGain(HOME_BGM)}); }catch(_){}
  }
  document.body.classList.remove('story-talking');   // ver -385
  /* ⚠⚠ **這裡不收城鎮**（ver -399 修）。ver -394 曾經在這裡呼叫 `townCloser()`，
     結果把「交棒給戰鬥」也一起收掉了 —— 推槍棺進戰鬥時走的正是
     `close({keepBgm:true})`（見 playKerberos 的 onDone），於是 `townId` 被清成 null；
     打完回來 `resumeFrom` 雖然把舞台開回來，但 `showNav`／`refreshArrows` 都查不到節點
     → **箭頭與櫃台鈕全不見，玩家被關在店裡**（Ray 回報「打完靶跟賞金獵人後返回鍵不見了」）。
     收城鎮是「**離開這一切**」才要做的事 → 移到 `goHomeNow()`。 */
  /* `noExit`（ver -1848）：讀取頁那道門殺掉舞台時**不接**離場回呼 —— 那是門在殺，不是這一段演完。 */
  const cb=onExit; onExit=null; if(cb && !(opts && opts.noExit)) cb();
}
/* 城鎮的收場器（注入，同 `setTownOpener`）。 */
let townCloser=null;
export function setTownCloser(fn){ townCloser=fn; }
/* 點吊墜 → 整備頁（ver -421，Ray 指定）。⚠ 由 main.js 注入：劇情層不認識啟動層。 */
let prepOpener=null;
export function setPrepOpener(fn){ prepOpener=fn; }
/* 出航（`goFlight` 那一拍）：由 main.js 注入 —— 劇情層不認識啟動層。 */
let flightOpener=null;
export function setFlightOpener(fn){ flightOpener=fn; }

/* ══ 「回到主選單」（ver -398（-893 前用詞））══════════════════════════════════════════
   ⚠⚠ **只收劇情層是不夠的**（Ray 回報「回到主選單的畫面一直變成試玩版戰鬥畫面」）：
     劇情層底下是 `#app`，而 `#home` 早就被別的路徑關掉了（`combat.startGame`、
     `openFlight`、飛行頁交棒…都會 `home.classList.remove('on')`）。只 `close()` 的話
     掀開來就是那一場戰鬥的盤面。
   ⚠ 正解是走**唯一那支「回主選單」**（`combat.goHome`，注入進來）——
     它會把 banner／過渡禎／獎勵層收乾淨、把 `#home` 開回來、接回主選單 BGM，
     而且自帶黑幕。劇情層在**黑幕全蓋的那一刻**才收，所以看不到中間那一格（同交棒的作法）。
   ⚠ 查不到注入的實體才退回只 `close()` —— 那是舊行為，總比什麼都不做好。 */
let homeReturn=null;
export function setHomeReturn(fn){ homeReturn=fn; }
/* ⚠⚠ **「離開這一切回主選單」只有這一支**（ver -430 改成匯出，鐵律 8）：
   選單的「回到主選單」與戰敗那一頁的「放棄」走的是同一件事 —— 收城鎮、收劇情層、
   走 `combat.goHome`。兩邊各寫一份的話，其中一邊遲早會漏掉收城鎮那一步
   （ver -399 就是這樣讓玩家被關在店裡的）。 */
export function leaveToHome(){ goHomeNow(); }
function goHomeNow(){
  /* ⚠ 城鎮在這裡收（不是在 `close()` 裡）—— 只有「回到主選單」才是離開這一切；
     交棒給戰鬥同樣走 `close()`，那時城鎮必須留著（見 close 的說明）。 */
  if(townCloser) try{ townCloser(); }catch(_){}
  if(homeReturn) homeReturn(); else close();
}

/* ══ 給城鎮探索用的三個接口（ver -369）══
   城鎮是**非線性**的（玩家在節點之間走動），不走 MAIN_SCRIPT 的 scene 鏈；
   但對白的演出（立繪取景、明暗、打字機、對話框、面盤手勢）**必須是同一套** ——
   所以不另寫一個播放器，而是把「播一段臨時台詞」與「換背景」開出來給城鎮呼叫。
   ⚠ `playAdhoc` 不做預載也不寫進度：城鎮的素材由城鎮自己顧，進度只有主線能寫（規格 §0.2）。 */
export function stageEl(){ return $('storyStage'); }
/* ⚠⚠ **清場**：把兩個立繪槽清空、對話框收掉（ver -370）。
   「換場景要清場」原本只寫成**腳本**的規矩（第一拍要 `show:false` / `hide`），
   於是城鎮那條**新的程式路徑**（不經過 scene 渲染）就漏掉了 —— Ray 回報「換場景時
   前一幕立繪都沒清」。規矩因此改寫成引擎層級：**任何切換場景／節點的程式路徑都要
   呼叫這一支**，而且只有這一支會清（鐵律 7：一個動作一個實作）。 */
/* 中止還在播的**臨時段落**（城鎮換節點時用，ver -373）。
   ⚠ 不呼叫它的話：舊那一段的推進與計時器還活著，會**在新的地點上把上一段演完**
     （實測換節點時上一段的立繪又跑出來）。`__done` 不呼叫 —— 那一段沒有演完。
   ⚠ 只中止臨時段落：主線 scene 有它自己的收尾（進度、next），不能被城鎮打斷。 */
export function endAdhoc(){
  if(!cur || !cur.__adhoc) return;
  sideOverride = {};
  clearInterval(typing); typing=null;
  clearTimeout(waitT); waitT=null;
  clearTimeout(autoT); autoT=null;
  clearTimeout(autoT2); autoT2=null;
  onTyped=null; stopModes(); stopFx();
  cur=null; active=false;
  clearCast();
}
/* ══ 「現在正在演對白」的旗標（ver -385）══
   ⚠⚠ Ray：「有人物立繪、對話播放中不要放時間地點」。城鎮的地名／時刻（`#townInfo`）
     壓在畫面上緣，正好是立繪的臉的高度。
   ⚠ **靠狀態不靠呼叫點**：原本是由 `town.js` 在兩個 showNav 的呼叫點決定，
     於是任何一條沒經過那兩點的路徑（閒聊、店主對話、戰鬥交棒回來…）就漏掉。
     改成由**演出層**在每次改變畫面時宣告一次 —— 誰在演誰就負責說（鐵律 8）。
   ⚠ 判斷條件是「對話框看得見 **或** 台上有人」，不是「在播 scene」：
     無台詞的立繪拍沒有框，但人還站著，那時候也不該出現地名。 */
/* ⚠⚠ **不要去「量 DOM」判斷有沒有在講話**（ver -385 踩過）：立繪的 `.on` 與對話框的
   `visibility` 都是這一拍**稍後**才套上／撤掉的（滑入 450ms、延遲打字、滑出動畫），
   當場量會量到上一個狀態，量出來的結果是**顛倒的**（實測：對白中 false、結束後 true）。
   正解是**演出層自己宣告**：開始演一拍 → true，收場（clearCast／離場）→ false。 */
export function markTalking(on){ document.body.classList.toggle('story-talking', !!on); }

/* ══ 常駐立繪（ver -404）══════════════════════════════════════════════
   把**一個**角色放上台、保持原色，另一側清空。**不接管推進** ——
   給「店裡的店主一直站在那裡」這種**持續狀態**用（城鎮的店舖畫面）。
   ⚠⚠ 走的是與對白**同一支** `ensureOn`、同一把尺（§6.5：同一張立繪＝同一個結果，
     不因場合而變大小或站位）。店舖不准另算一次（鐵律 7）。
   ⚠ 收場走 `clearCast()` —— 它同時收對話框與「正在演」的旗標，是唯一的收尾（鐵律 8）。 */
export function castSolo(id, expr){
  const side = ensureOn(id, expr||null);
  if(!side) return null;
  const other = side==='R' ? 'L' : 'R';
  if(slot[other]) leaveSlot(other);
  highlight(side);
  return side;
}

/* ══ 全畫面黑幕（ver -430）══════════════════════════════════════════════
   「暗下去 → 做點事 → 亮回來」**只有這一支**（鐵律 8）：旅店的睡覺／獨自坐坐是
   第一批用它的，日後任何畫面要同樣的轉場都叫它，不要各自再貼一片黑。
     on  true＝暗下去、false＝亮回來
     ms  這一次要花多久（毫秒）；不給就用 CSS 的預設。
   ⚠ 黑幕**不能住在會被收掉的那一層裡**：旅店舊版那一片在 `#innLobby` 底下，
     而演出一開始就 `lock(true)` 收掉導覽 → 整層 `display:none` → 黑幕從來沒亮過。
   ⚠ 時間是**逐次**指定的（inline 覆寫），因為它由呼叫端的事件決定 ——
     睡覺那一次就是「音檔多長就多長」（鐵律 7：長度的真相在音檔身上）。 */
export function veil(on, ms){
  const v=$('storyVeil'); if(!v) return;
  v.style.transitionDuration = (ms!=null) ? (ms+'ms') : '';
  /* ⚠ 從「沒掛過」到「掛上」要讓瀏覽器先看到起始狀態，否則同一幀改 duration ＋ 加 class
     會被合併成一次計算，過場直接跳掉（實測：黑幕瞬間全黑，沒有淡入）。 */
  void v.offsetWidth;
  v.classList.toggle('on', !!on);
}
/* 黑幕現在蓋著嗎（收場時要確認有沒有人忘了亮回來）。 */
export function veilOn(){ const v=$('storyVeil'); return !!(v && v.classList.contains('on')); }
/* ══⚠ **場景區那半片黑幕蓋著嗎**（`#storyFade`，ver -1658）══
   腳本用 `fadeOut:3000` 把一段戲黑著收掉時（翌日轉場就是），接手的人要知道
   「畫面已經黑了」——不知道的話它會**再暗一次**，而玩家看到的是中間亮回來的那一眼。
   ⚠ 它與 `veilOn()` 是**兩片不同的黑幕**：這一片只罩演出區（`z-4`），
     那一片罩整個舞台（`z-20`）。要問「畫面是不是已經被蓋住了」就兩片都問
     —— 不要把它們合成一個（擁有者不同，鐵律 7/9）。 */
/* 抵達就全黑（ver -2141，Ray：「睡覺音播了以後保持上半全黑…全黑狀態出士兵第一句話」）：
   城鎮那一段寫 `darkStart:true` 時，town.enter 在背景擺上之前就把演出區蓋黑（不淡），
   擁有者記成 'beat' ＝等腳本自己的 `fadeIn` 來掀（同拍上的 fadeOut）。 */
/* `onLift` ＝黑幕被腳本的 `fadeIn` 掀開那一刻才做的事（ver -2142，Ray：「場景 bgm 從黑幕亮起才開始放」）——
   town 把這一格的曲子交進來；黑著的期間把上一首收掉（黑幕裡只有腳本自己放的聲音）。 */
let liftCb=null;
export function holdSceneFade(onLift){
  const f=$('storyFade'); if(!f) return;
  f.style.transitionDuration='0ms'; f.classList.add('on'); void f.offsetWidth;
  f.style.transitionDuration=''; fadeOwner='beat';
  liftCb = onLift || null;
  if(liftCb){ stageBgm=null; try{ SFX.stopBgm(600); }catch(_){} }
}
export function sceneFadeOn(){ const f=$('storyFade'); return !!(f && f.classList.contains('on')); }

export function clearCast(){
  beatFlip.clear(); beatEyesWho = null; beatEyes = null;
  for(const k in heldTear) delete heldTear[k];   // 整段收場：淚眼一起收（見 heldTear）
  stopTyping();   // ver -1127：清場＝這一段結束，框裡不可以還有字在跑（同 renderLine）
  storyMap(false);   // 這一段攤開的小地圖跟著收（ver -1397；只收自己開的那一次）
  kitchenOpen=false;   // 閘門的鎖：清場就一定解掉（不然下一段點不動，ver -956）
  darkWho=null;   // 剪影是「還沒表明身分」的狀態，清場就結束（ver -954）
  slot={L:null,R:null}; slotExpr={L:null,R:null}; shown={};
  leaveSlot('L'); leaveSlot('R');
  const b=$('storyBubble'); if(b) b.style.visibility='hidden';
  markTalking(false);
  /* ⚠⚠ **插圖也一起撤**（ver -643，Ray：「插畫播完強制撤掉」）：它與立繪一樣是
     **持續狀態**，沒人撤就一直蓋在畫面上。以前靠腳本自己寫 `cg:null`，
     漏寫就卡著 —— 而新增的每一條路徑都會再漏一次（同 §6.5「清場」那條的教訓）。
     ⚠ 收在這一支＝「這一段講完了」的唯一出口（鐵律 8）。 */
  clearCg();
  /* ⚠ **情境卡也一樣**（ver -739 發現）：它是逐拍判的（下一拍沒寫就收），但
     卡是**最後一拍**時沒有下一拍 —— 對話收場後就一直蓋著（翌朝那張卡實測卡住）。
     同插圖：持續畫面狀態收在這唯一的收尾。 */
  { const c=$('storyCard'); if(c) c.classList.remove('on'); }
  verifyCastCleared();
}
/* ⚠⚠ **撤場之後再驗收一次台上真的空了**（ver -433，Ray：「在播放結束後放一個檢查，
   清除所有立繪」）。`leaveSlot` 已經把該取消的都取消了，這一支是**保險**：
   滑出動畫跑完之後，若畫面上還有人掛著 `.on`、而資料上那個槽是空的 —— 就是漏了。
   ⚠ 判斷看**資料**（`slot[side]`）不是看畫面：撤場之後有人可能立刻被**合法地**
     放上來（店主 `castSolo`、下一段對白的第一拍），那時槽是有值的，不能一起清掉。
   ⚠ 這是「驗收」不是「規矩」：真的驗到東西就是上游有 bug，順手記一筆 console，
     不要靜靜地修掉 —— 靜靜地修會讓下一個同類 bug 永遠查不出來。 */
function verifyCastCleared(){
  clearTimeout(verifyCastCleared._t);
  verifyCastCleared._t = setTimeout(()=>{
    for(const s of ['L','R']){
      if(slot[s]) continue;                       // 有人合法站著 → 不動
      const el=slotEl(s); if(!el) continue;
      if(!el.classList.contains('on')) continue;
      console.info('[story] 撤場後仍有立繪殘留，已清除：', s, el.dataset.who||'');
      clearTimeout(slotT[s]); slotT[s]=0; { const im=slotImg(s); if(im) im.onload=null; } blinkUnbind(s);
      el.classList.remove('on','fading');
    }
  }, SLIDE_MS+80);
}
/* 單句提示（城鎮的路人閒聊用，ver -370）：**不進對話模式**，只把一句話放進對話框。
   ⚠ 與 `playAdhoc` 是兩回事：那個會接管推進（點畫面＝下一句）；這個只是「浮一句話」，
     玩家再點一下就換下一句，不會卡在對話裡。 */
export function flashLine(text, name){
  const bub=$('storyBubble'), nm=$('storyName'), tx=$('storyText');
  applyBubbleFx(bub, null);   // 路人單句不帶上一拍的效果（ver -1870）
  if(!bub||!tx) return;
  clearInterval(typing); typing=null;
  if(nm) nm.textContent=name||'';
  bub.style.visibility='';
  typeOut(tx, text||'');
  markTalking(true);      // 路人閒聊也是對白（ver -385）
}
/* 收掉對話框。⚠ 順便宣告「現在沒有在演」（ver -387）—— `flashLine` 開場時
   `markTalking(true)`，收場就該由**同一個層**關掉（§6.5：誰在演，誰負責宣告）。
   不關的話城鎮的地名／時刻會一直讓開，玩家看不到自己在哪、幾點。 */
/* ══⚠⚠⚠ 暗罩守望（`assertNoDarkOverlay`，ver -903）══════════════════════
   Ray：「變黑那件事還是沒解決」——**同一類 bug 已經第五次**，所以不再逐個猜，
   改成「在玩家可以動的那一刻，檢查舞台上還有沒有暗罩」。

   ⚠⚠ **判準是「玩家可以動了」**，不是「過了幾秒」：這幾片黑幕本來就會合法地
     蓋著一段時間（切景 260ms、睡覺 10 秒、劇本指定的三秒黑），用時間去判一定誤殺。
     但**只要導覽箭頭出來了、或對話框開始等你點**，畫面就不該還有任何一片黑 ——
     那一刻還在的，一定是某條路徑忘了收。
   ⚠ 這裡只列**沒有「點一下就收掉」出路**的那幾片：
     `#storyHint` 與 `#townMapView` 點畫面就收，卡住也自己救得回來，不必守。
   ⚠⚠ **清掉之後一定要留一行 console**（同 `verifyCastCleared`）：
     這一支是**驗收**不是規矩 —— 真的驗到就是上游有 bug，靜靜清掉會讓下一次查不出來。
     測試模式再多浮一行字，Ray 在手機上看得到是哪一片，回報時直接講名字。 */
const DARK_LAYERS = [
  { id:'storyVeil',  name:i18nT('切景黑幕 #storyVeil') },
  { id:'storyFade',  name:i18nT('場景區黑幕 #storyFade') },
  { id:'transition', name:i18nT('戰鬥過場 #transition') },
  { id:'storyCook',  name:i18nT('料理演出 #storyCook') },   // ver -953：86% 暗罩，沒有「點一下收掉」的出路
];
export function assertNoDarkOverlay(where){
  const stuck=[];
  for(const L of DARK_LAYERS){
    const el=$(L.id);
    if(el && el.classList.contains('on')){ el.classList.remove('on'); el.style.transitionDuration=''; stuck.push(L.name); }
  }
  { const st=$('storyStage');
    if(st && st.classList.contains('kerb-veil')){ st.classList.remove('kerb-veil'); stuck.push(i18nT('關棺暗罩 kerb-veil')); } }
  if(!stuck.length) return false;
  const msg='['+(where||'?')+i18nT('] 畫面該亮了卻還蓋著：')+stuck.join(i18nT('、'))+i18nT(' —— 已清掉，上游有路徑沒收它');
  /* ⚠⚠ **不浮字**（ver -926，Ray：「現在遊戲中控制面板會一直跳一條訊息出來擋住…
     把它拿掉」）：-904 那條紅字是給管理人讀的，但它蓋在控制面板上、而且一有
     誤報就一直跳。**留 console 就夠了** —— 它是驗收不是通知，真的驗到東西時
     翻 console 看得到（同 `verifyCastCleared` 的作法：靜靜修掉但留一筆紀錄）。 */
  console.warn('[story] '+msg);
  return true;
}

/* ══⚠⚠ 報一件事的卡（`showTitleCard`，ver -899）══════════════════════════
   大字一行＋小一級的字一行，罩在場景區上，**點畫面任一處收掉、收掉才往下演**。
   現在有兩個用途，**共用這一支**（鐵律 8）：
     · **圖名卡** —— 踏進一張新地圖（`modules/town.js` 的 `showMapCard`，ver -879）
     · **翌日卡** —— 腳本的 `dayBreak` 那一拍（ver -899，Ray 的稿：「翌日（黑透遮罩）」）
   ⚠⚠ 兩者長得一模一樣、規矩也一模一樣（大字／小字／點掉才放行），**所以不准
     各寫一份**：-880 光是字級與那兩條細橫線就調過兩輪，兩份必然走鐘。
     差別只有三件事，全部是參數：印什麼字、罩子透不透、誰在等它收掉。
   ⚠ **圖層在楣之下**（`z-5`，ver -880，Ray：「地名遮罩要在楣的下層，整體長度要
     長過楣」）—— 它是報地點的卡，不是對話框（§6.5「楣是畫框」那一條）。
   ⚠⚠ 但**接點要在所有可按的東西之上**（ver -899，Ray：「顯示地名時點畫面任一處
     就可關」）：卡只罩上半，下半的導覽箭頭／地圖鈕／角落鈕照樣吃得到點擊，
     玩家點下半只會走一步、卡還留著。所以另外掛一片**透明、滿版**的接手層
     （`#storyCardCatch`）—— 視覺在楣下、接點在最上，是兩條互相拉扯的要求
     各自的落點，不是重複的兩個東西。
   ⚠ 兩層一起生一起收：卡不在的時候畫面上不可以有任何一層在吃點擊。 */
/* 現在誰還「沒表明身分」（剪影）。⚠ 鐵律 9：誰插＝`dark:true` 的那一句；
   誰拔＝他自己開口而那一句沒有 dark、或清場（`clearCast`／`playScene`）。 */
let darkWho=null;
let cardDone=null;
/* 自動播放時這張卡自己撐多久（ver -940）。⚠ 與 `autoDelayMs` 是兩件事，見 showTitleCard。 */
const CARD_AUTO_MS = 2200;
let cardAutoT = null;
export function hideTitleCard(){
  clearTimeout(cardAutoT); cardAutoT=null;
  const g=$('storyCardCatch'); if(g) g.classList.remove('on');
  const c=$('storyTitleCard');
  if(c){ c.classList.remove('show');
    /* 淡完才收掉 display，否則 transition 沒有機會跑（同 `#boot` 那一條）。 */
    clearTimeout(c.__hideT);
    c.__hideT=setTimeout(()=>c.classList.remove('on','opaque'), 460); }
  /* 放行等它收掉的那一段。⚠ **先清再叫**：那一段裡可能又開一張卡，
     留著會被下一次 `hideTitleCard` 重跑一次。 */
  const f=cardDone; cardDone=null; if(f) try{ f(); }catch(_){}
}
export function showTitleCard(spec, done){
  const st=$('storyStage'); const o=spec||{};
  if(!st || !o.title){ done && done(); return false; }
  cardDone = done || null;
  let c=$('storyTitleCard');
  if(!c){
    c=document.createElement('div'); c.id='storyTitleCard';
    /* ⚠ `pointerup` 不是 `click`：這一層蓋在導覽之上，用 click 的話那一下會穿透
       下去按到方向鈕。 */
    c.addEventListener('pointerup', e=>{ e.stopPropagation(); hideTitleCard(); });
    st.appendChild(c);
  }
  let g=$('storyCardCatch');
  if(!g){
    g=document.createElement('div'); g.id='storyCardCatch';
    g.addEventListener('pointerdown', e=>e.stopPropagation());
    g.addEventListener('pointerup', e=>{ e.stopPropagation(); hideTitleCard(); });
    st.appendChild(g);
  }
  c.innerHTML='<b></b><i></i>';
  c.querySelector('b').textContent = o.title;
  c.querySelector('i').textContent = o.sub || '';
  /* `opaque` ＝黑透（翌日那一張，Ray：「黑透遮罩」）；圖名卡是半透的。 */
  c.classList.toggle('opaque', !!o.opaque);
  /* 先 `.on`（display 打開）→ 逼一次排版 → 再 `.show` 觸發 opacity 的 transition。
     ⚠ 同一幀加上又加上會被合併成一次計算，淡入整個跳掉（同 `veil` 那條
     `offsetWidth` 的理由）。 */
  c.classList.remove('show');
  c.classList.add('on');
  void c.offsetWidth;
  c.classList.add('show');
  g.classList.add('on');
  /* ══⚠⚠ **自動播放時它自己收掉**（ver -940，Ray：「自動播放時不要被選項、戰鬥
     以外的東西打斷」）══ 這張卡平常是「點畫面任一處收掉」的閘門 —— 自動播放中
     沒有人點，整段就停在這裡，那正是「被打斷」。
     ⚠ 停的長度用 `CARD_AUTO_MS` 不是 `autoDelayMs`：那個值的語意是「一句**唸完**
       之後停多久」，而這張卡是要**讀完一整張**（大字＋日期）。
     ⚠ 玩家先點掉也沒關係：`hideTitleCard` 是冪等的（`cardDone` 先清再叫）。
     ⚠ 加速模式不另外處理 —— 它本來就會一路點過去。 */
  clearTimeout(cardAutoT); cardAutoT=null;
  if(autoPlay) cardAutoT=setTimeout(()=>{ cardAutoT=null; if(autoPlay) hideTitleCard(); }, CARD_AUTO_MS);
  return true;
}
/* ══⚠⚠ 料理演出（ver -953，Ray 的 Stage8 稿）═════════════════════════════
   「（料理音效）se_cooking，音效期間 panup、pandown 兩張圖交替播放成動畫，
     0.75 秒交替一次；下面用較可愛的字寫 COOKING…（三個點重覆接連出現至完成）；
     完成 vo_maria_dishdone，料理 CI 插入 di_deersteak；HP 上限增＋40（SI 級大字）」

   ⚠⚠ **實作只有這一支**（鐵律 8）：腳本的 `cook:` 那一拍與**廚房介面**那顆「煮」
     都走它 —— 兩邊各演一次必然走鐘（而且第二份一定會漏掉收尾）。
   ⚠⚠ **帳不在這裡**：扣食材與記「吃過了」是 `loot.cookDish` 的事（那一支同時被
     介面與腳本用）。這裡只收 `first` 決定要不要放大字。
   ⚠ 秒數全在 `config.cooking`（鐵律 1）。
   ⚠ `se_cooking` 有 39.7 秒（一整段煎煮）—— 走 `SFX.playCue` 的把手，動畫一停就
     淡掉；用 `playSe` 的話它會在對話演到下一幕時還在響。
   ⚠ 成品**不走 `#storyCi`**：那一格是半寬的側插（給角色立繪用的，left:46%），
     一張料理照片擠進去只看得到一半。做在自己這一層、全幅呈現。 */
let cookT=[], cookCue=null, cookDone=null;
/* 剛剛那一餐**真的**把體力上限加了多少（ver -1659）——`{ boon }` 那一拍靠它決定
   要不要報大字、以及報幾點。
   ⚠ 金額由 `loot.cookDish` 用「吃之前 vs 吃之後」算出來（鐵律 7：只有一個算式），
     這裡只是把它帶到那一拍。 */
let lastCookGain=0;
function cookClear(){
  cookWaitTap = null;                  // ver -1000：重來一次就不要留著上一次的等待
  cookT.forEach(clearTimeout); cookT=[];
  if(cookCue){ try{ cookCue.stop(420); }catch(_){} cookCue=null; }
}
export function stopCooking(){
  /* ⚠ 換畫面時**丟掉**那個等點擊的回呼，不補跑（同 `pendingReveal` 的規矩：
     補跑等於把上一個畫面的演出請到新畫面上來）。 */
  cookClear(); cookDone=null;
  const c=$('storyCook'); if(c){ c.classList.remove('show','on','dish','dish-pre','tap'); const im=c.querySelector('img'); if(im) im.onload=null; }
  const b=$('storyBoon'); if(b){ b.classList.remove('show'); b.classList.remove('on'); }
}
/* ══ 「成品登場」那一拍在等點擊（ver -1000）══ 存的是**還沒做完的那一件事**
   （`finish`），`advance()` 進來第一件事就是把它做完並吃掉這一次點擊。
   ⚠ 與 `pendingReveal` 同一個模式（鐵律 8）：被打斷就**做完**，不是取消。
   ⚠ `cookClear`／`stopCooking` 要一起清掉它 —— 換畫面時不可以留著一個等點擊的殘念。 */
let cookWaitTap = null;
export function playCooking(dishId, opts, done){
  const st=$('storyStage'); const o=opts||{};
  const C=(GAME_CONFIG.cooking||{}), D=(C.dishes||{})[dishId];
  cookClear();
  cookDone = done || null;
  const finish=()=>{ const f=cookDone; cookDone=null; stopCooking(); if(f) try{ f(); }catch(_){} };
  /* ══⚠⚠ **`noAnim` ＝只有聲音，不演**（ver -1659，Ray：「直接料理，但只有聲音
     沒有料理動畫，後面一樣接對話」）══「跟平常一樣的」那一餐走這條。
     ⚠ 排在 `!D` 的守門**之前**：這一條不需要菜的資料（沒有成品圖、不印菜名）。
     ⚠ **不設 `cookWaitTap`**：沒有成品可看就不要叫玩家點一下 —— 音效跑完自己接下去
       （-1000 那條「菜做好要點一下」管的是那盤菜，這裡沒有那盤菜）。
     ⚠ 長度照舊讀 `animMs`（＝`se_cooking` 的長度，鐵律 7），不要另寫一個秒數。 */
  if(o.noAnim){
    try{ SFX.unlock(); const src=seSrc('se_cooking');
         if(src) cookCue=SFX.playCue(src, fileGain(src)); }catch(_){}
    cookT.push(setTimeout(()=>{ playSe('vo_maria_dishdone'); }, C.animMs||3730));
    cookT.push(setTimeout(finish, (C.animMs||3730)+600));
    return true;
  }
  /* ⚠ 這一條在 `cookClear()` 之後，所以要把 `cookDone` 收掉再直接叫 —— 留著的話
     下一次 `stopCooking()` 會以為還有人在等（它只清不叫）。 */
  if(!st || !D){ cookDone=null; done && done(); return false; }

  let c=$('storyCook');
  if(!c){ c=document.createElement('div'); c.id='storyCook'; st.appendChild(c); }
  c.classList.remove('dish','dish-pre');
  c.innerHTML='<i class="cook-rays"></i><img alt=""><div class="cook-label">COOKING<i></i></div>';
  const img=c.querySelector('img'), dots=c.querySelector('.cook-label i');
  const panA=asset('dish_panup'), panB=asset('dish_pandown');
  img.src = panA || '';
  c.classList.remove('show'); c.classList.add('on'); void c.offsetWidth; c.classList.add('show');

  /* 鍋子交替與點點：兩個獨立的節奏，都用 setInterval 的等價寫法（逐次排程），
     ⚠ 存進 `cookT` 才收得掉（同 fxTimers 那一族）。 */
  const panMs=C.panMs||750, dotMs=C.dotMs||420, animMs=C.animMs||4800;
  let up=true;
  const tickPan=()=>{ up=!up; img.src=(up?panA:panB)||''; cookT.push(setTimeout(tickPan, panMs)); };
  cookT.push(setTimeout(tickPan, panMs));
  let n=0;
  const tickDot=()=>{ n=(n+1)%4; dots.textContent='.'.repeat(n); cookT.push(setTimeout(tickDot, dotMs)); };
  cookT.push(setTimeout(tickDot, dotMs));

  try{ SFX.unlock(); const src=seSrc('se_cooking');
       if(src) cookCue=SFX.playCue(src, fileGain(src)); }catch(_){}

  /* ── 完成：收鍋子、放語音、換成成品 ── */
  cookT.push(setTimeout(()=>{
    cookClear();                                   // 停交替、停點點、淡掉料理音
    playSe('vo_maria_dishdone');
    /* ══ 成品登場（ver -953，Ray：「縮小彈出，登場那一刻背後有金色光線旋轉」）══
       `.dish` 這個 class 同時開兩件事：菜的過衝彈出、背後的金色放射光旋轉（CSS）。
       ⚠ **等圖真的畫上去再彈**：`src` 一設就加 class 的話，圖還在解碼時彈的是
         一張空白（同 §6.5「取景在 onload 那一刻才換」的道理）。快取命中走 complete。 */
    const dish=D.ci ? asset(D.ci) : null;
    /* ⚠ 兩段式：先 `dish-pre`（縮小、透明）→ 逼一次排版 → 再換成 `dish`（放大、實心）。
       同一幀加上又拿掉會被合併成一次計算，transition 整個跳掉（同 `veil` 的 offsetWidth）。 */
    const pop=()=>{ c.classList.remove('dish'); c.classList.add('dish-pre');
                    void c.offsetWidth;
                    c.classList.remove('dish-pre'); c.classList.add('dish'); };
    if(dish){
      img.onload=()=>{ img.onload=null; pop(); };
      img.src=dish;
      if(img.complete && img.naturalWidth) { img.onload=null; pop(); }
    }else pop();
    const lab=c.querySelector('.cook-label'); if(lab) lab.textContent=D.name||'';
    /* ══⚠⚠ **菜做好之後要點一下才往下推**（ver -1000，Ray：「菜作好以後要點擊才會
       往下推進，跟對話一樣」）══ 原本是 `setTimeout(finish, holdMs)` 自己走掉 ——
       那一拍是「成品登場」，玩家還在看那盤菜，時間到就跳掉等於沒給他看。
       ⚠ 作法與對白同一族（ver -430 的 `flushReveal`）：把「還沒做完的那一件事」
         存起來，`advance()` 第一件事就是把它做完 —— **不是**在 `#storyTouch` 上
         另掛一個 listener（那會與 `advance` 打架：一次點擊兩邊都收到）。
       ⚠ `.tap` ＝畫面上那個閃爍的 ▼（不給提示玩家不知道要點）。 */
    c.classList.add('tap');
    cookWaitTap = finish;
  }, animMs));
  return true;
}
/* ══ 加成的大字（ver -953，Ray：「HP 上限增＋40（SI 級大字）」）══
   ⚠⚠ **刻意不放進 `playCooking`**：Ray 的稿把它排在「索菈娜驚訝那幾句」**之後**，
     不是接在料理完成那一刻 —— 而廚房介面那條路沒有那幾句，是煮完就報。
     兩種時機不一樣，所以規則定成**演出永遠不含大字，大字永遠是另一次呼叫**：
     腳本用 `{ boon:'<菜id>' }` 那一拍，介面在 `playCooking` 的回呼裡叫。
     （做成 `playCooking` 的參數也可以，但那個參數一定會有人忘記傳，
       而忘記的症狀是「加成默默生效、玩家不知道」。） */
/* ⚠⚠ ver -1659：參數由**菜 id** 改成**「真的加了多少」**。
   金額現在不只一個來源（那一道自己的 `boon.hpMax` ＋ 這一輪第一餐的那一份，
   見 `config.cooking.firstMeal`）—— 在這裡讀 `boon.hpMax` 就是**第二個計算式**，
   而它一定會與 `progress.bonus()` 走鐘（鐵律 7）。呼叫端傳 `loot.cookDish` 回來的
   `gain`（用「吃之前 vs 吃之後」算出來的差），這一支只負責印。
   ⚠ 順帶修掉一個既有的小謊：腳本那一拍寫死 `boon:'deersteak'`，而玩家選的可能
     是別道菜 —— 十道剛好都是 40 所以看不出來。 */
export function showBoon(up, done){
  const st=$('storyStage');
  if(!st || !(up>0)){ done && done(); return false; }
  const C=(GAME_CONFIG.cooking||{});
  let b=$('storyBoon');
  if(!b){ b=document.createElement('div'); b.id='storyBoon'; st.appendChild(b); }
  /* ══⚠⚠ **ver -1000：改成「浮字上飄淡出」＋回復音**（Ray：「體力上限＋40 要像
     回復道具特效一樣字往上飄然後淡出，搭 se_heal。字不要擺那麼大那麼開，
     確保能看到的大小就好」）══
     · 原本是一段 SI 級的巨大字淡入淡出（`clamp(24px,7.4vw,44px)`、字距 .1em）——
       在場景區中央擋掉整盤菜。
     · 現在：小一級、字距收緊，**升起同時淡出**（CSS 的 `.show` → `.out` 兩段）。
     ⚠ 兩段要分開的 class：只靠移除 `.show` 的話它會**滑回原位**才消失，
       讀起來是「掉下去」不是「飄上去」。
     ⚠ 音效走既有的 `se_healing`（＝使用回復道具那一支，鐵律 8）—— 這一份加成
       就是「補了體力上限」，用同一個聲音玩家一聽就懂。 */
  b.innerHTML=i18nT('<b>體力上限　＋')+up+'</b>';
  b.classList.remove('show','out'); b.classList.add('on'); void b.offsetWidth;
  playSe('se_healing');
  cookT.push(setTimeout(()=>{ b.classList.add('show'); }, 40));
  cookT.push(setTimeout(()=>{
    b.classList.add('out');
    cookT.push(setTimeout(()=>{ b.classList.remove('on','show','out');
                                if(done) try{ done(); }catch(_){} }, 520));
  }, (C.boonMs||1600)));
  return true;
}

/* ══ 操作提示（ver -424）══════════════════════════════════════════════
   雪鐵龍箭指著畫面上的一個東西 ＋ 一句說明；點那個東西（或點說明）才過關。
   ⚠ 目標的代號 → DOM 的對照**只有這一張表**（腳本只寫代號，鐵律 7）。
   ⚠ 箭與文字的位置**每次現量**：這一頁的元素位置是 `layoutKerberos` 解出來的，
     而且會隨轉向變。⚠ 量不到（還沒排版）就直接放行 —— 卡住比沒教學糟得多。 */
const HINT_TARGET = { pend:'kerbPend', gear:'storyExit', map:'townMapBtn' };   // map＝槍棺地圖鈕（ver -870）
/* 城鎮的一次性提示（ver -429）：與腳本的 `hint` 那一拍**走同一支**（鐵律 8）——
   遮罩、箭、抬層、關掉才過那一套只有一份。差別只在沒有「下一拍」要接。 */
export function showHint(spec, done){ openHint(spec, done || (()=>{})); }
/* ══⚠⚠ **提示遮罩是持續狀態，而且絕對不准疊**（ver -885，Ray：「又黑掉囉」）══
   `#storyHint` 是 `inset:0` 蓋滿整個舞台的 62% 深色罩（z-9，在對話框之上），
   而 CSS 的 `#storyStage:has(#storyHint) #kerb{z-index:10}` 把槍棺抬到它之上
   —— **所以症狀是「整個畫面連字都變暗、只有槍棺是亮的」**（Ray 的截圖）。
   ⚠⚠ 兩個舊毛病，缺一不可地湊成這個 bug：
     ① **只有兩個出口**（點被指的那顆鈕／點遮罩本身）—— 換節點、進戰鬥、演對白、
        離城都不收它，於是它一直蓋著。
     ② **每次都 `createElement` 新建**，沒有先收舊的 —— 提示的旗標是在 `done`
        （＝`finish`）裡才記的，而 `finish` 沒跑過，所以**下一次抵達又會再彈一次**：
        兩層 0.62 疊起來是 0.86、三層 0.95…… 畫面一次比一次黑。
        這正是 Ray 的「**開始**變暗」與「好像不會每次都發作」。
   ⚠ `closeHint()` **不叫 `done`**：玩家根本沒看到那一課，記成看過就等於把它吃掉了。
     不記＝下次抵達會再教一次，那是對的行為（而且現在不會疊了）。
   ⚠ 同 `clearSceneFade` 那一條的同族 —— §6.5.4 的檢查表再補一項：
     **新增任何蓋在畫面上的層，先回答「換畫面時誰收它？」** */
/* ══⚠⚠⚠ **暗罩與「箭＋說明」要分成兩層**（ver -928，Ray：「黑幕仍在，總是從進入
     夏爾森林索拉娜講完話後開始」）══════════════════════════════════════════
   那一刻彈的正是這一支（森林入口的地圖教學，`TOWNS.shinier_forest.tips`）。
   舊版只有一層：暗罩 z-9，而 `#storyStage:has(#storyHint) #kerb{z-index:10}`
   把整台槍棺抬到它之上（那是為了讓吊墜／齒輪這兩個**住在 `#kerb` 裡**的目標
   看得見）。地圖鈕不住在 `#kerb` 裡 —— 它是舞台的兄弟元素、z-8，而它就**貼在
   槍棺上**（實測 top 988，正落在門的範圍內）：
     · 鈕 z-8 < 槍棺 z-10 → **被門整個蓋掉**（連 `.hint-spot` 的光都看不到）
     · 箭與說明是暗罩的子孫 → 跟著暗罩的 z-9 一起被門蓋掉
   結果畫面上只剩「整個上半變暗、什麼都沒有在指」＝ Ray 說的黑幕。
   ⚠ 修法不是把暗罩抬上去（抬了吊墜／齒輪那兩個目標就反過來被壓在暗罩底下）——
     是把**箭＋說明**拆成自己的一層 `#storyHintMark`（z-11，在抬起來的槍棺之上），
     暗罩留在 z-9。這樣兩種目標都成立：
       · 住在槍棺裡的（吊墜／齒輪）＝ 槍棺 10 > 暗罩 9，本來就亮著
       · 貼在槍棺上的（地圖鈕）＝ `.hint-spot` 自己抬到 11
     而箭永遠在最上面 —— 以前指吊墜時那支箭其實也被門吃掉了，一起修好。
   ⚠ 標記層 `pointer-events:none`：點擊要落到暗罩（收掉）或目標（過關）身上。 */
let hintOv=null, hintMk=null, hintTgt=null, hintOff=null;
export function closeHint(){
  if(hintTgt) hintTgt.classList.remove('hint-spot');
  if(hintOff){ try{ hintOff(); }catch(_){} }
  if(hintOv && hintOv.parentNode) hintOv.parentNode.removeChild(hintOv);
  if(hintMk && hintMk.parentNode) hintMk.parentNode.removeChild(hintMk);
  hintOv=hintMk=hintTgt=hintOff=null;
  document.body.classList.remove('story-hint-on');
  /* 保險：萬一有更早的殘留（同一個 id 疊了好幾層），一次掃乾淨。 */
  document.querySelectorAll('#storyHint,#storyHintMark').forEach(n=>n.remove());
  document.querySelectorAll('.hint-spot').forEach(n=>n.classList.remove('hint-spot'));
}
function openHint(spec, done){
  closeHint();                     // ⚠ 絕對不准疊（見上）
  const o = (typeof spec==='string') ? { at:spec } : (spec||{});
  /* `el` ＝直接給元素（ver -3090：槍棺的方向箭沒有 id，城鎮那邊挑好亮著的那一支交過來）。 */
  const tgt = o.el || document.getElementById(HINT_TARGET[o.at] || o.at);
  const st = $('storyStage');
  if(!tgt || !st){ done && done(); return; }
  const r = tgt.getBoundingClientRect();
  if(!r.width){ done && done(); return; }
  const sr = st.getBoundingClientRect();
  const ov = document.createElement('div'); ov.id='storyHint';
  st.appendChild(ov);
  const mk = document.createElement('div'); mk.id='storyHintMark';
  mk.innerHTML = '<i class="sh-arrow">▼</i><div class="sh-txt">'+(o.text||'')+'</div>';
  st.appendChild(mk);
  const a = mk.querySelector('.sh-arrow');
  a.style.left = (r.left - sr.left + r.width/2)+'px';
  a.style.top  = (r.top  - sr.top  - 6)+'px';
  mk.querySelector('.sh-txt').style.top = Math.max(8, r.top - sr.top - 62)+'px';
  tgt.classList.add('hint-spot');
  /* 提示在畫面上＝台上的立繪撤開（ver -3090，Ray：「有提示時都要撤立繪」；同戰鬥教學的 `tut-guide-on`）。
     撤法在 CSS（`body.story-hint-on`，獨立的 translate 屬性）；收掉的兩個出口（closeHint／finish）都拿掉這個 class。 */
  document.body.classList.add('story-hint-on');
  hintOv=ov; hintMk=mk; hintTgt=tgt;
  hintOff=()=>tgt.removeEventListener('click', onTgt, true);
  let fired=false;
  const finish=()=>{ if(fired) return; fired=true;
    tgt.classList.remove('hint-spot');
    tgt.removeEventListener('click', onTgt, true);
    if(ov.parentNode) ov.parentNode.removeChild(ov);
    if(mk.parentNode) mk.parentNode.removeChild(mk);
    hintOv=hintMk=hintTgt=hintOff=null;
    document.body.classList.remove('story-hint-on');
    done && done();
  };
  /* ⚠ 點**目標**才算學會（那是這一拍要教的動作）；點提示本身只是收掉它，
     一樣放行 —— 不要把玩家鎖在教學裡。 */
  const onTgt = ()=>setTimeout(finish, 60);
  tgt.addEventListener('click', onTgt, true);
  /* ⚠ 遮罩自己也要吃掉 pointer 那一發（ver -440，同 `swallowTap` 的理由）：
     它蓋在整個舞台上，不擋的話點遮罩＝順手點了畫面（在店裡就把買賣鈕叫出來、
     在劇情裡就多推一句）。 */
  ov.addEventListener('pointerdown', e=>e.stopPropagation());
  ov.addEventListener('pointerup',   e=>e.stopPropagation());
  ov.addEventListener('click', e=>{ e.stopPropagation(); finish(); });
}

/* ══ 選項面板（ver -396）══
   ⚠ 蓋在對話框**之上**並吃掉點擊：這一拍是閘門，不能點畫面跳過去。
   ⚠ 內容全在腳本上（`choice:[{text,goto}]`），這裡只負責演（鐵律 1）。 */
/* 選項面板開著時的鍵盤操作（ver -427）。⚠ 由 `openChoice` 掛上、選完清掉 ——
   鍵盤那一支只要問「現在有沒有選項在等」，不必自己去翻 DOM。 */
let choiceNav=null;
/* 這個選項現在按不按得動（ver -655）：`cost` ＝ 選下去要付的錢（挑戰費、過路費…）。
   ⚠ 錢在**按下去那一刻**扣（見下面的 click），不是演到那一拍就扣 ——
     玩家還沒答應。 */
/* 這個選項現在要付多少（ver -656）：`costUntil` ＝**那支旗立起來之後就免費**
   （Ray：「挑戰失敗就要再花錢挑戰，成功以後挑戰不用錢」）。
   ⚠ 一個計算點：要不要收錢、收多少，只有這一支在算（鐵律 7）—— 顯示（變暗）
     與真的扣錢都問它。 */
function choiceCost(o){
  if(!o || !o.cost) return 0;
  if(o.costUntil && prog.hasFlag(o.costUntil)) return 0;
  return o.cost|0;
}
function choiceAfford(o){ return inv.getMoney() >= choiceCost(o); }
function openChoice(opts, pick){
  if($('choiceSheet') || !opts || !opts.length) return;
  const ov=document.createElement('div'); ov.id='choiceSheet';
  ov.innerHTML='<div class="ch-panel">'
    + opts.map((o,i)=>'<button class="ch-opt'+(choiceAfford(o)?'':' off')+'" type="button" data-i="'+i+'"'
                    + (choiceAfford(o)?'':' disabled')+'>'
                    + String(o.text||'').replace(/</g,'&lt;')+'</button>').join('')
    + '</div>';
  document.body.appendChild(ov);
  ov.addEventListener('pointerdown', e=>e.stopPropagation());
  ov.addEventListener('click', e=>e.stopPropagation());
  ov.querySelectorAll('.ch-opt').forEach(b=>b.addEventListener('click', e=>{
    e.stopPropagation();
    try{ SFX.menuClick(); }catch(_){}
    choiceNav=null;
    const o=opts[+b.dataset.i]||{};
    /* 挑戰費：**按下去才扣**（ver -655）。⚠ 錢不夠的選項本來就 disabled，
       這裡再擋一次是保險（鍵盤那條路也走同一顆鈕的 click）。 */
    const need=choiceCost(o);
    if(need && !inv.spendMoney(need)) return;
    ov.classList.remove('on');
    setTimeout(()=>{ if(ov.parentNode) ov.parentNode.removeChild(ov); pick&&pick(o.goto); }, 180);
  }));
  /* 鍵盤：W/S（或上下鍵）移動、空白／Enter 確定（ver -427，Ray：「空白鍵推進、選擇」）。
     ⚠ 確定走的是**那顆鈕自己的 click**（鐵律 8）—— 不要另寫一條選定的路，
       不然音效、關閉動畫、`pick` 的呼叫時序會有兩份。 */
  const btns=[...ov.querySelectorAll('.ch-opt:not([disabled])')];
  let sel=0, armed=false;
  const paint=()=>btns.forEach((b,i)=>b.classList.toggle('sel', armed && i===sel));
  /* ⚠⚠ **第一下空白只是「亮出游標」，不會選下去**：玩家是一路按空白推對白進來的，
     選項一跳出來就被下一下空白選掉是很糟的意外（而且看不出選了哪一個）。
     `armed` 之前畫面上沒有任何高亮，所以純觸控的玩家也不會憑空多一個「已選取」的框。 */
  choiceNav={
    move(d){ const was=armed; armed=true;
             if(was && btns.length>1) sel=(sel+d+btns.length)%btns.length;
             paint(); try{ SFX.menuClick(); }catch(_){} },
    confirm(){ if(!armed){ armed=true; paint(); try{ SFX.menuClick(); }catch(_){} return; }
               const b=btns[sel]; if(b) b.click(); },
  };
  requestAnimationFrame(()=>ov.classList.add('on'));
}

/* ══ 輸入主角名與暱稱（ver -395，Ray 交稿：「輸入主角名及暱稱／默認為凱勞諾斯、暱稱為凱」；ver -477 預設改托爾斯坦／托爾）══
   ⚠ 預設值問 `progress`（`PLAYER_DEFAULT` / `NICK_DEFAULT`），**不要在這裡再打一次字串**
     （鐵律 7）。留空按確定＝沿用預設。
   ⚠ 這一拍**鎖住推進**：面板開著時點畫面不能跳過去（`kerbPlaying` 那一套的理由相同），
     所以面板自己蓋在最上層並吃掉點擊。 */
function openNameInput(done){
  if($('nameSheet')) return;
  const ov=document.createElement('div'); ov.id='nameSheet';
  /* ⚠ 輸入框裡預填的是**預設名**（托爾斯坦／托爾），不是現在顯示的那個 ——
     取名之前顯示的是 `HUND`（見 progress.js），把它填進去等於要玩家自己刪掉。 */
  const named = prog.isNamed();
  const nm = named ? prog.getPlayerName() : prog.PLAYER_DEFAULT;
  const nk = named ? prog.getPlayerNick() : prog.NICK_DEFAULT;
  ov.innerHTML='<div class="ns-panel">'
    + i18nT('<div class="ns-title">請問您的名字是？</div>')
    + i18nT('<label class="ns-row"><span>名　字</span>')
    +   '<input id="nsName" type="text" maxlength="12" value="'+nm.replace(/"/g,'&quot;')+'"></label>'
    + i18nT('<label class="ns-row"><span>暱　稱</span>')
    +   '<input id="nsNick" type="text" maxlength="8" value="'+nk.replace(/"/g,'&quot;')+'"></label>'
    + i18nT('<button class="ns-ok" type="button">確　定</button></div>');
  document.body.appendChild(ov);
  ov.addEventListener('pointerdown', e=>e.stopPropagation());
  ov.addEventListener('click', e=>e.stopPropagation());
  const ok=()=>{
    prog.setPlayerName(($('nsName')||{}).value);
    prog.setPlayerNick(($('nsNick')||{}).value);
    try{ SFX.menuClick(); }catch(_){}
    ov.classList.remove('on');
    setTimeout(()=>{ if(ov.parentNode) ov.parentNode.removeChild(ov); done&&done(); }, 200);
  };
  ov.querySelector('.ns-ok').addEventListener('click', e=>{ e.stopPropagation(); ok(); });
  ov.querySelectorAll('input').forEach(i=>i.addEventListener('keydown', e=>{
    if(e.key==='Enter'){ e.preventDefault(); ok(); } }));
  requestAnimationFrame(()=>ov.classList.add('on'));
}

export function hideBubble(){
  const b=$('storyBubble'); if(b) b.style.visibility='hidden';
  markTalking(false);
}
/* 城鎮用：確保某一首 BGM 在放（ver -375（-893 前用詞））。
   ⚠ 為什麼要有：城鎮中間會插進一場戰鬥，戰鬥有自己的曲子；回到城鎮時要把地方的曲子
     接回來。**同曲重播由 `playBgm` 自己擋掉**，所以每次進節點都呼叫是安全的。
   ⚠ 走 `stageBgm` 記帳與腳本的 `bgm:` 同一份 —— 不然兩邊會各自以為自己在放。 */
/* 背景水平翻轉（ver -877）：城鎮節點 `bgFlip:true` 用——鏡像沿用同一張圖
   （崩塌走道×2）。唯一實作（鐵律 8）；town.enter 每次抵達都設。 */
export function setBgFlip(on){
  const el=$('storyBg'); if(el) el.classList.toggle('flip', !!on);
}
export function ensureBgm(name){
  if(!name) return;
  const src=bgmSrc(name);
  if(!src){ console.info('[story] 沒有這首 BGM：', name); return; }
  stageBgm=name;
  try{ SFX.playBgm(src, {fadeInMs:800, volume:fileGain(src)}); }catch(_){}   // 逐曲增益只有 config 那一份（ver -441）
}
/* 城鎮用：把下半的面盤（槍棺/團徽）擺好。⚠ 不做的話面盤是一片全黑 ——
   那塊是 `layoutKerberos` 依實際尺寸算出來的，不是 CSS 就有的。 */
export function showPanel(){ layoutKerberos(); }
export function isPlaying(){ return active && !!cur; }
/* `done`＝新圖真的上去了（ver -442，見 `swapImg`）。⚠ 同一張圖時要**立刻**回報：
   那就是「已經擺好了」，等它等不到第二次（城鎮的黑幕會一直蓋著）。 */
/* ══ 城鎮用：中景層（`#storyCgBack`）直接掛一張圖（ver -1701）══
   給「有東西**留在**這一格」用 —— 現在只有古墓追兵被擊退後的倒地差分
   （`town.refreshChaseDown`）。與腳本的 `cgBack:` 是**同一層、同一支 swapImg**（鐵律 8），
   差別只是呼叫端不是一拍台詞。`src` 空＝收掉。
   ⚠ `fit` 預設 contain：這一層原本的 cover 是給橫式的鹿主訂的，直式怪立繪會被裁。 */
/* ══ 中景層的框（ver -1703）══ 中景層預設是 `top:0; height:--story-top` 滿寬的一條。
   要放大就**改框**（left/top/width/height），不動 `transform` —— transform 是降臨
   （`enemy-rise`）與淨化（`enemy-purge`）兩組動畫在用的，寫上去會在動畫那一刻被蓋掉。
   · `downBox(k, ty)` ＝以底邊中點放大 k 倍、再下移 ty（單位＝層高）—— 倒地差分用
   · `battleBox(card)` ＝**與戰鬥畫面同一個框**（`#top` ＋ 卡上的 fit.scale／shiftY）——
     劇情降臨要和開打之後一樣大（ver -1703，Ray）。⚠ 框的算法照抄 `enemy.setEnemy`
     的 inset＋寬高那一段，**改一邊要改另一邊**（兩邊註解互指）。 */
function cgBackBox(el, box){
  for(const p of ['left','right','top','width','height']) el.style.removeProperty(p);
  if(!box) return;
  el.style.left=box.l; el.style.top=box.t; el.style.width=box.w; el.style.height=box.h;
  el.style.right='auto';
}
function downBox(k, ty){
  return { l:((1-k)/2*100)+'%', w:(k*100)+'%',
           t:'calc(var(--story-top) * '+(1+ty-k)+')', h:'calc(var(--story-top) * '+k+')' };
}
function battleBox(card){
  const top=document.getElementById('top'), st=$('storyStage');
  if(!top || !st || !card) return null;
  const a=top.getBoundingClientRect(), b=st.getBoundingClientRect();
  if(!a.height) return null;
  const f=card.fit||{}, k=+f.scale||1, dy=+f.shiftY||0;
  return { l:(a.left-b.left+(1-k)/2*a.width)+'px', t:(a.top-b.top+((1-k)/2+dy)*a.height)+'px',
           w:(k*a.width)+'px', h:(k*a.height)+'px' };
}
function cardOf(key){ return (GAME_CONFIG.enemies||{})[key] || null; }
/* 倒地差分（敵人卡的 `down:{image, scale, shiftY, groundV}`）的圖與框 —— 劇本的
   `cgBackDown:'<敵人鍵>'` 與城鎮追兵（`town.refreshChaseDown`）都走這一支（鐵律 8）。 */
export function downSpec(key){
  const c=cardOf(key), d=c && c.down;
  if(!d || !d.image) return null;
  return { src:asset(d.image), box:downBox(+d.scale||1, +d.shiftY||0), groundV:d.groundV };
}
/* 城鎮用：中景層直接掛一張圖（給「有東西**留在**這一格」用）。
   與腳本的 `cgBack:` 是**同一層、同一支 swapImg**（鐵律 8）。`src` 空＝收掉。
   `opts.box` ＝框（見上）；`opts.shadow` ＝腳下畫接地陰影（`groundShadow`，
   `opts.groundV` ＝指定哪一條橫線算「著地」，圖內比例）。
   ⚠ `fit` 預設 contain：這一層原本的 cover 是給橫式的鹿主訂的，直式怪立繪會被裁。 */
export function setSceneCgBack(src, opts){
  const el=$('storyCgBack'); if(!el) return;
  const sh=$('storyCgBackShadow');
  src = src || null;
  const o = opts || {};
  const shade = ()=>{ if(src && o.shadow && stageCgBack===src) groundShadow.place(el, sh, null, { groundV:o.groundV }); };
  if(src===stageCgBack){ cgBackBox(el, o.box||null); shade(); return; }
  const first = !stageCgBack;
  stageCgBack = src;
  groundShadow.hide(sh);
  el.classList.remove('enemy-rise','enemy-unpurge','enemy-purge');
  el.style.transform=''; el.style.removeProperty('--rise-k');
  cgBackBox(el, src ? (o.box||null) : null);
  if(src) el.style.objectFit=o.fit || 'contain';
  else    el.style.removeProperty('object-fit');
  swapImg(el, src||'', shade, { fadeInFirst:first });
}
/* ⚠⚠ `reqAt`＝呼叫端**開始探測**那一刻（ver -1910）：城鎮的 `bgFor` 是非同步的（逐個試候選、等 onload），
   手機上它可能在**腳本那一拍已經換了背景之後**才回來 —— 那時再換回城鎮那一張，就是「夢境背景讀不到」
   （旅店小睡：refreshBg 先起跑、夢的第一拍 `bg:` 先畫上、旅店那一張晚到蓋掉）。
   腳本的 `bg:` 比這個請求晚 ⇒ 這個請求過期，不換。 */
let lineBgAt=0;
export function setSceneBg(name, done, reqAt){
  const el=$('storyBg'); if(!el){ done&&done(); return; }
  if(reqAt!=null && lineBgAt>reqAt){ done&&done(); return; }
  if(name===stageBg){ done&&done(); return; }
  stageBg=name;
  swapBg(el, name, done);
  setTimeout(()=>matchPortraits(toneSrcEl(), $('storyCast')), 420);
}
/* 播一段臨時台詞（城鎮節點的進場對白）。done 在最後一句被點掉之後呼叫。
   ⚠ 播完**不收舞台**（城鎮還要留在畫面上），與 scene 鏈的 endScene 不同。 */
/* `opts.sides`＝這一段的站位覆寫（`{RENNA:'R'}`），與 scene 的 `sides` **同一個機制**
   （ver -374）。⚠ 兩個角色同台時要分左右，那是 §6.5 的規矩 —— 城鎮這條新路徑
   一樣要吃得到，不能只有主線 scene 有。 */
export function playAdhoc(lines, done, opts){
  const st=$('storyStage'); if(!st || !lines || !lines.length){ done&&done(); return; }
  /* ══⚠⚠⚠ **這一段裡的插圖先解析**（ver -975，Ray：「旅店的槍棺插畫很常跑不出來」）══
     ver -433 立過規矩：「插圖的候選只解析一次，而且**在預載那一段就解好**」——
     但那一段（`collectAssets`）只走 `MAIN_SCRIPT`，**城鎮／旅店的臨時段落從來沒吃到**，
     於是每次演到都在顯示的當下才逐個試候選。
     實測 `005_Kerberos`（只有 `_day` 與 `_DD` 兩張）：白天第一個候選就中，
     **傍晚要 8 個請求、夜裡要 24 個**（4 種副檔名 × 大小寫變體 × 退路時段）才輪到
     `_DD` —— 遠比黑幕那 900ms 久，黑幕先掀開了、圖還沒到 ＝ **插圖沒出現**。
     那正是「白天好好的、晚上就不見」的成因。
     ⚠ 不 await：解析與這一段的第一句同時起跑，而 `cgCandidates` 讀的是同一份快取
       —— 解完之後只請求那一張。最壞情況（第一句就有插圖、又還沒解完）也不會比
       以前差（顯示端那條路自己也會解析並寫回同一份快取）。
     ⚠ 一段之內同一張只解一次（`resolveCg` 自己有快取）。 */
  for(const ln of lines){ if(ln && ln.cg){ if(!(cgAnimSpec(ln.cg)||{}).video) resolveCg(ln.cg, ln.cgNoTime); warmCgAnim(ln.cg); } }
  /* ⚠ 這一段自己寫的 `bg:` 也先暖起來（ver -1910，Ray：「手機上夢境的背景讀不到」）——
     城鎮段落不經過 `collectAssets`，第一次演到才抓；手機上那一張還沒到，黑幕就已經掀了。 */
  for(const ln of lines){ if(ln && typeof ln.bg==='string' && ln.bg){ const im=new Image(); im.src=imgSrc(ln.bg); } }
  st.classList.add('on'); document.body.classList.add('story-on');
  active=true;
  clearCast();                      // ⚠ 新的一段＝新的台上（見 clearCast 的說明）
  sideOverride = (opts && opts.sides) || {};
  cur={ sceneId:'__town', lines, next:null, __adhoc:true, __done:done };
  /* ⚠ 同 `playScene`（ver -940）：只關加速、**留著自動播放** —— 城鎮的段落常常
     一段接一段（進場對白 → 主線段落 → 戰後對白），每一段都關一次等於沒有自動播放。 */
  lineIdx=0; sceneLog=[]; rewindHist=[]; setFast(false);
  renderLine();
}

/* ══ 從戰鬥接回來（ver -375）══
   `main.js` 打完戰鬥就呼叫這一支，不必自己判斷這一段是主線還是城鎮的臨時段落。
   ⚠ 一個入口分流兩種續播（鐵律 8）：主線走 `open(pos)`（會重建場景），
     臨時段落走 `playAdhoc` 續播剩下的幾句 —— 城鎮的背景與導覽層都還在畫面上，
     重建一次只會把它們洗掉。
   ⚠ 續播位置**可能剛好等於長度**（戰鬥是最後一句）：那就直接收尾呼叫 done。 */
export function indexOfLabel(lines, label){
  if(!lines || !label) return -1;
  for(let i=0;i<lines.length;i++) if(lines[i] && lines[i].label===label) return i;
  return -1;
}
/* ══ 試玩版到此結束（ver -3080）══ 唯一那一支（鐵律 8）：立終點旗 → 黑透結束卡 → 點掉回首頁。
   入口：終點那一場（config.demo.endBattle）打贏閉棺、結算之後（resumeFrom）；讀到已過終點的存檔（save.loadLatest）；
   保險：插終點旗那一幕演完（endScene）。 */
export function demoFinish(){
  const D=GAME_CONFIG.demo||{};
  if(D.endFlag) prog.addFlags([D.endFlag]);
  TEL.demoClear();   // 統計：打到結束卡＋累計遊玩時間（同一台只記第一次，遙測那邊自己擋）
  const st=$('storyStage'); if(st) st.classList.add('on'); document.body.classList.add('story-on');
  clearCast();   // 清場：上一句的立繪與對話框不要留在結束卡後面
  const ok=showTitleCard({ title:D.endTitle?i18nT(D.endTitle):i18nT('試玩版到此結束'), sub:D.endSub?i18nT(D.endSub):i18nT('感謝遊玩'), opaque:true }, ()=>goHomeNow());
  if(!ok) goHomeNow();
}
export function resumeFrom(pos, res){
  if(!pos) return;
  /* 試玩版終點（ver -3080，Ray：「湖上甲板那一段不用演完，戰鬥結束閉棺，然後就可以跳試玩版結束」）。 */
  { const D=GAME_CONFIG.demo||{};
    if(prog.isDemo() && D.endBattle && pos.battleId===D.endBattle && !(res && res.lost)){ active=false; cur=null; demoFinish(); return; } }
  /* ══⚠⚠ **打完換一首**（ver -631（-893 前用詞），Ray：「黑爪戰完 bgm 換 Suspense6」）══
     戰鬥卡上寫 `bgmAfter:'<鑰匙>'`；沒寫就照舊接回**戰前那一首**（`pos.bgm`）。
     ⚠ **只有打贏才換**：戰敗要再打一次，這一場還沒結束 —— 換了曲子等於幫劇情
       先畫了句點。`res.lost` 為真時走回原本那一首。
     ⚠ 寫在**卡**上不寫在腳本裡（鐵律 1）：「這一場打完之後是什麼氣氛」是那一場
       的性質，日後同一隻怪在別的地方出現也該接同一首。 */
  const _bc = pos.battleId && GAME_CONFIG.battles && GAME_CONFIG.battles[pos.battleId];
  let _after = (_bc && _bc.bgmAfter && !(res && res.lost)) ? _bc.bgmAfter : null;
  /* ══⚠ `bgmAfter:'@town'` ＝**接回這張圖的曲子**（ver -913，Ray：「鹿主戰結束後
     BGM 換回森林用的」）══ 這一場的戰前那一首是異化那一段的 `lostplace`（持續狀態），
     所以「接回戰前」是錯的答案 —— 要接的是森林自己那一首。
     ⚠ 曲名不寫在卡上：真相只有 `TOWNS[].bgm` 一處（見 setTownBgm 那一段）。
     ⚠ 問不到（不在城裡／沒注入）就退回戰前那一首，不會變成一片安靜。 */
  if(_after==='@town') _after = (townBgmFn ? townBgmFn() : null) || null;
  ensureBgm(_after || pos.bgm);             // 戰前那一首（見 renderLine 的 resume）
  /* ══⚠⚠ ver -430（-893 前用詞） 的「再戰＝回這一幕的第 0 句」**已在 ver -697 推翻**══════════
     那一顆現在叫「繼續」，做的是**回檔**（`save.loadLatest`，分流在 main 的
     `setStoryReturn`）—— 所以敗北根本走不到這一支了。
     為什麼推翻：跳回某一句只還原了「播到哪裡」，旗標／好感／道具／時鐘全部停在
     戰前 —— 那不是 §6.5.2 說的「這一場還沒發生過」。實測就出過事（Ray 連報兩次
     「安雅的好感還在，也沒有觸發要求去教堂」）。
     ⚠ **回檔＝讀一份完整快照**，所以「這一段對白是初見還是二見」由快照裡的旗標
       回答，不必判斷（鐵律 9）。 */
  /* 打輸了而且這一場有寫 `onLose` → 從那個 label 接下去（ver -377（-893 前用詞））。 */
  if(res && res.lost && pos.onLose){
    const lines = pos.adhoc || ((MAIN_SCRIPT[pos.scene]||{}).lines);
    const at = indexOfLabel(lines, pos.onLose);
    if(at>=0) pos = Object.assign({}, pos, { line:at });
    else console.info('[story] onLose 指到不存在的 label：', pos.onLose);
  }
  if(pos.adhoc){
    const rest = pos.adhoc.slice(pos.line||0);
    /* ⚠⚠ **舞台要先開回來**（ver -585 修）：戰鬥交棒時 `close()` 把 `#storyStage.on`
       與 `body.story-on` 拿掉了，而 `#home` 在 `goHome` 那一刻被加上 `.on` ——
       舞台沒開回來的話，打完回到的是**首頁**，城鎮明明還開著卻看不見
       （`town.isOpen()` 真、`getPosition()` 有值，但整層 display:none）。
       ⚠ 有剩幾句時 `playAdhoc` 自己會開（它第一行就做這件事），
         但**戰鬥是最後一句**時走的是下面那條捷徑 —— 那一條以前就漏了。
         城鎮的 `acts` 常常整段只有一拍 `{battle:…}`，所以那是常態不是邊角。
       ⚠ 這一支不是「開一個新場」：`active` 不動、不清台上 —— 城鎮的背景與導覽
         都還在，重建一次只會把它們洗掉（同下面 playAdhoc 那條註解）。 */
    const stg=$('storyStage');
    if(stg){ stg.classList.add('on'); document.body.classList.add('story-on'); }
    layoutKerberos();                       // 門被戰鬥收過了，回來要重新擺（不擺是一片黑）
    if(!rest.length){ const d=pos.done; if(d) d(); return; }
    playAdhoc(rest, pos.done, { sides: pos.sides });
    return;
  }
  open(pos);
}

/* 讀檔：跳到指定位置（劇情播放中或不在播都可用）。 */
export function jumpTo(pos){
  if(!pos || !pos.scene) return;
  if(!active) return open(pos);
  playScene(pos.scene);
  if(pos.line>0 && cur && pos.line<cur.lines.length){ lineIdx=pos.line; renderLine(); }
}

/* ══ 跳段（開發者限定，ver -363）══
   「跳到下一個加載頁」＝從目前這一句往後找第一個 `{ load:… }`，直接演它
   （那一行本身就是讀取閘門，會把下一段的素材抓完再接下去）。
   找不到就直接收掉這一段，交給 `endScene` 走 `next`。
   ⚠ 只在管理人模式出現（CSS 的 `body.testmode`）—— 這是開發用的梯子，不是玩家功能。
   ⚠ 跳之前要把還在跑的東西收乾淨（打字機、等待、auto、演出計時器、黑幕），
     否則上一句的殘留會蓋到新段落上。 */
/* ══⚠⚠⚠ **跳段 ＝「快轉」不是「跳過」**（ver -1029，Ray：「那就用快轉吧」）══════
   ver -1028 之前是「把 `lineIdx` 直接搬到下一個閘門」——**中間那幾拍整個沒有執行**，
   於是 `flags`／`checkpoint`／`give`／`nextFavor`／換場全部沒發生：段落「演完了」
   但世界沒有變，接手的那一邊自然接不上（Ray：「事件不會自動跟上就卡了」）。

   現在改成**逐拍照常執行**，只是不等 —— 作法是**反覆呼叫既有的 `advance()`**：
     · 效果與演出**完全走原路**（`renderLine`），所以不會有第二份實作（鐵律 8）——
       這正是 Ray 擔心的「出包」最容易發生的地方，所以刻意不拆那一支。
     · 迴圈是**同步**的：中間那些幀根本不會畫出來，只有最後停下來的那一拍會 ——
       視覺上就是「唰一下跳到那裡」，而該發生的事一件都沒少。
     · `advance()` 自己會把每一種等待收掉（黑幕底下沒演完的 `pendingReveal`、
       還在等的 `delay`、還在打的字）—— 那幾條各花一次迴圈，不必在這裡重寫。

   **四道停下來的守門**（缺一就會出包，逐條寫明）：
     ① **閘門**：渲染完那一拍就停 —— `battle`／`choice`／`nameInput`／`settle`／
        `gate`／`load`。⚠ 是「**渲染完**才停」不是「看到就停」：看到就停等於那一拍
        沒被執行，玩家還要自己點一下（那正是 -1028 之前的症狀）。
     ② **段落結束**：`endScene` 會把 `active` 清掉 → 跳出。
     ③ **換場**：`cur` 換了一本就停 —— 不然主線會從這裡一路快轉到結局。
     ④ **演出／閘門正在跑**：`kerbPlaying`（槍棺）／`kitchenOpen`（廚房單子）
        —— `advance()` 對它們是 no-op，不停下來就會空轉到上限。
   ⚠ 上限 `FF_MAX` 是**保險絲**不是設計：真的撞到就是有一拍沒推進，
     記一行 console 讓下一次查得出來（同 `verifyCastCleared` 的作法）。
   ⚠ 名字留著 `skipToNextGate`：`main.js` 綁的是它，而且它做的事仍然是
     「快轉到下一個閘門」。 */
const FF_GATES = ['load','battle','choice','nameInput','settle','gate'];
const isGateLine = (l)=> !!(l && FF_GATES.some(k=>l[k]!=null && l[k]!==false));
const FF_MAX = 4000;
let ffRunning = false;
export function skipToNextGate(){
  if(!active || !cur || ffRunning) return;
  ffRunning = true;
  const book = cur;                                   // ③ 換場就停
  try{
    for(let n=0; n<FF_MAX; n++){
      if(!active || !cur || cur!==book) return;        // ②③
      if(kerbPlaying || kitchenOpen) return;           // ④
      advance();
      if(!active || !cur || cur!==book) return;        // ②③（advance 之後再驗一次）
      if(isGateLine(cur.lines[lineIdx])) return;       // ① 那一拍已經渲染完了，交出去
    }
    console.warn('[story] 快轉撞到上限（'+FF_MAX+' 拍）—— 有一拍沒有推進，位置：',
                 (cur && cur.sceneId) || 'adhoc', lineIdx);
  } finally { ffRunning = false; }
}

/* 空框（`blank:true`）那一拍在自動播放下停多久（ver -427）。⚠ 不用 `autoDelayMs`
   —— 那個值的語意是「**唸完**之後停多久」，而空框一出現就等於唸完了。
   ⚠⚠ 它現在只剩「**沒有寫 auto 的演出拍**」在用了 —— 空框那一拍改吃下面的
     `BLANK_HOLD`（ver -1503）。兩個值分開是刻意的：那一拍是「他在說話」，
     這一個是「這一格沒東西可看」，該停多久本來就不是同一件事。 */
const BLANK_BEAT = 420;
/* ══⚠⚠ **主角空白格的最短停留**（ver -1503，Ray：「讓每次主角空白時停至少 0.7 秒，
   並加入一個小氣泡對話框動畫，框裡跑著『...』」）══════════════════════════
   那一拍要演的是「他正在說話」，而一個 0.12~0.42 秒就被推走的框演不了這件事
   —— 三顆點連一輪都跑不完。
   ⚠⚠ 它**同時**是兩件事的來源，而且必須是同一個數字（鐵律 7）：
     ① 自動／加速那一拍的計時器　② `noSkipUntil`（這段時間內點擊不推進）
     兩邊不同步就會**卡死**：計時器先到 → `advance()` 被 `noSkipUntil` 擋掉 →
     再也沒有人排下一次。所以只准問 `blankHold()` 這一支。
   ⚠ 「至少」＝腳本自己寫了更長的 `auto` 就照它的（同 `noSkip` 的作法）。
   ⚠⚠⚠ **加速模式豁免**（ver -1504，Ray：「加速模式豁免」）：按住下拉／按住空白
     是玩家**正握著一個控制**說「現在衝過去」（§6.5.7 的用語是「一路衝過去」）——
     他不是在讀，那 0.7 秒對他只是卡頓。**自動播放不豁免**：那是「照我讀得完的
     節奏跑」，該看的還是要看得到。
   ⚠⚠ 豁免寫在**這一支**（唯一算「停多久」的地方），不是寫在 advance／排程各判一次
     —— 那就是同一條規則兩個計算點（鐵律 7）。
   ⚠ 飛行頁是另一個 document，那裡另有一份（`FBLANK_HOLD_MS`）—— 改一邊要改另一邊。
     ⚠ 那一頁**沒有加速模式**，所以沒有這條豁免；戰鬥對白（tutorial.js）同理。 */
/* ⚠⚠⚠ ver -2202（Ray：「主角空白那一拍有 0.7 秒拿掉，讓他跟一般對話一樣」）：**最短停留整個拿掉** ——
     點一下就推進、SKIP／加速照常衝過去；只有腳本自己寫了 `auto` 才照它的。
     ⚠ `BLANK_HOLD` 歸 0 而不刪：飛行頁的 `FBLANK_HOLD_MS` 與它互指（一起歸 0）。 */
export const BLANK_HOLD = 0;
export function blankHold(line){
  if(fastMode || ffRunning) return 0;
  return Math.max(BLANK_HOLD, (line && line.auto>0) ? line.auto : 0);
}
/* 空白格的保護期到什麼時候（ver -1503）。⚠ **不共用 `noSkipUntil`**：那一支是
   「這一拍的演出跑完之前不准跳」（-1384），加速也擋；這一支要能被加速豁免，
   兩者的規則不同 ⇒ 兩個狀態（鐵律 9：一個狀態一個擁有事件）。
   ⚠ 每一拍都重設（renderLine 開頭歸零）：它是**這一拍**的性質，不是跨句狀態。 */
let blankUntil=0;
/* 自動推進的排程。fast＝按住下拉／按住空白（很快）、auto＝自動播放（讀得完的節奏）。
   `ms`（選填）＝這一拍改停多久，蓋掉自動播放的間隔（空框用）。加速模式不吃它。 */
function scheduleAuto(ms){
  clearTimeout(autoT2); autoT2=null;
  if(!active) return;
  if(!fastMode && !autoPlay) return;
  /* ⚠ 自動播放的間隔改由**選單**決定（ver -397）—— 讀 `settings`，不要在這裡寫死。
     加速模式（按住下拉）維持固定的 120ms：那是「一路衝過去」，不是節奏偏好。 */
  autoT2=setTimeout(()=>{ autoT2=null; if(active && (fastMode||autoPlay)) advance(); },
                    fastMode ? 120 : (ms!=null ? ms : settings.autoDelayMs()));
}
function setFast(on){
  if(fastMode===on) return;
  fastMode=on;
  const st=$('storyStage'); if(st) st.classList.toggle('story-fast', on);
  if(on) scheduleAuto(); else { clearTimeout(autoT2); autoT2=null; }
}
function setAuto(on){
  autoPlay=on;
  const st=$('storyStage'); if(st) st.classList.toggle('story-auto', on);
  if(on) scheduleAuto(); else { clearTimeout(autoT2); autoT2=null; }
}
function stopModes(){ setFast(false); setAuto(false); }

/* ══ 本場已播腳本（往左滑開啟）══
   ⚠ 只列**這一場**的：跨場的回顧要另一套資料（存檔級），現在還沒有。 */
function showBacklog(){
  if(document.getElementById('storyLog')) return;
  const ov=document.createElement('div'); ov.id='storyLog';
  const rows = sceneLog.length
    ? sceneLog.map(r=>'<div class="log-row'+(r.me?' me':'')+'"><span class="log-name">'+r.name+'</span>'
                     +'<span class="log-text">'+r.text+'</span></div>').join('')
    : i18nT('<div class="log-empty">（這一場還沒有台詞）</div>');
  ov.innerHTML=i18nT('<div class="log-panel"><div class="log-title">已播腳本</div>')
             + '<div class="log-list">'+rows+'</div>'
             + i18nT('<button class="log-ok" type="button">關閉</button></div>');
  document.body.appendChild(ov);
  requestAnimationFrame(()=>{ ov.classList.add('on');
    const list=ov.querySelector('.log-list'); if(list) list.scrollTop=list.scrollHeight; });
  const close=()=>{ ov.classList.remove('on');
    setTimeout(()=>{ if(ov.parentNode) ov.parentNode.removeChild(ov); }, 200); };
  ov.querySelector('.log-ok').addEventListener('click', e=>{ e.stopPropagation();
    try{ SFX.menuClick(); }catch(_){} close(); });
}

export function init(){
  /* ⚠⚠ **立繪的色調要綁在背景「真的載好」那一刻**（ver -396，Ray：「全場景角色立繪
     都要依背景調整亮度」）。原本是換背景之後 `setTimeout(…, 420)` 去量 ——
     但 `swapImg` 是**先預載、載好才換 src**，慢一點的圖 420ms 還沒換上去，
     於是量到的是**上一張**，而且會用上一張的 src 當快取鍵存起來 →
     那張新背景從此再也不會被量到（沒有人會再叫它一次）。
     綁 `load` 事件就沒有這個問題：換幾次量幾次，主線／城鎮／旅店全部一體適用。
     ⚠ 原本那兩處 `setTimeout` 留著不礙事（同一張圖有快取，第二次是 no-op）。 */
  const bgEl=$('storyBg');
  if(bgEl) bgEl.addEventListener('load', ()=>matchPortraits(toneSrcEl(), $('storyCast')));
  watchBgAnim();   // 背景動畫（ver -2620）
  const touch=$('storyTouch');
  /* ══ 面盤手勢（ver -367）══
     起點在**面盤**（`--story-top` 之下）才算手勢；起點在上半就是單純的「點一下推一句」。
     ⚠ 用 pointer 事件自己判，不要用 click：click 沒有起點資訊，分不出「點」與「滑」。
     ⚠ 判定門檻：橫向 40px 決定左右滑；縱向下拉 30px 進加速模式（放開即停）。
       兩者取先達到的那一個，避免斜著滑時同時觸發。 */
  if(touch){
    let p0=null, mode=null;
    /* 面盤的上緣＝立繪區的下緣。⚠ 走 `STAGE()`（鐵律 7 的單一真相），不要在這裡
       再讀一次 config —— 那就是「同一個量兩處各算一次」。 */
    const panelTop = ()=>{ const st=$('storyStage');
      return st ? st.getBoundingClientRect().height*STAGE().topRatio : 0; };
    touch.addEventListener('pointerdown', e=>{
      if(!active) return;
      const st=$('storyStage'); const r=st.getBoundingClientRect();
      const onPanel = (e.clientY - r.top) > panelTop();
      p0 = { x:e.clientX, y:e.clientY, panel:onPanel, moved:false };
      mode = null;
    });
    touch.addEventListener('pointermove', e=>{
      if(!p0 || !p0.panel) return;
      const dx=e.clientX-p0.x, dy=e.clientY-p0.y;
      if(!mode){
        if(Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)){ mode = dx>0 ? 'auto' : 'log'; p0.moved=true;
          if(mode==='auto') setAuto(!autoPlay); else { stopModes(); showBacklog(); } }
        else if(dy>30 && dy>Math.abs(dx)){ mode='fast'; p0.moved=true; setFast(true); }
      }
    });
    const end=()=>{ if(mode==='fast') setFast(false); p0=null; mode=null; };
    touch.addEventListener('pointerup', end);
    touch.addEventListener('pointercancel', end);
    /* 點擊推進：⚠ 滑動過就不算點（不然放開手會多推一句）。 */
    touch.addEventListener('click', e=>{ if(!active) return;
      if(mode || (p0 && p0.moved)) return;
      userAdvance(); });
  }
  /* ══ 鍵盤（ver -427，Ray 指定）══════════════════════════════════════════
     空白／Enter ＝**推進**（＝點畫面一下）；**按住**空白＝加速（放開即停）；
     選項面板開著時 W/S（上下鍵）選、空白確定。
     ⚠⚠ **走同一支** `advance()` / `setFast()`（鐵律 8）：鍵盤不是另一套推進，
       是同一套的另一個入口 —— 打字補完、等 delay、選項閘門那些規矩自動一致。
     ⚠ 「按住」用 `e.repeat`：第一下推進，之後的自動連發轉成加速模式。
       這樣一顆鍵同時是「點一下」與「按住」，與面盤那邊的分流（點／下拉）是同一個語意。
     ⚠ 焦點在輸入框（取名那一拍）時整支讓位 —— 不然打字會一路推掉劇情。
     ⚠ Esc **不在這裡**：關面板是全站的事（選單／已播腳本／存讀檔都要），
       收在 `main.js` 那一支通用的（同一個理由：不要每個面板各綁一次）。 */
  const inField = ()=>{ const a=document.activeElement;
    return !!a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
  const isGo = k => (k===' ' || k==='Spacebar' || k==='Enter');
  window.addEventListener('keydown', e=>{
    if(!active || inField()) return;
    if(e.ctrlKey||e.altKey||e.metaKey) return;
    /* 選項是**閘門**：開著的時候只受理選與確定，空白不可以拿來跳過去。 */
    if(choiceNav){
      if(e.key==='ArrowUp'   || e.key==='w' || e.key==='W'){ e.preventDefault(); choiceNav.move(-1); return; }
      if(e.key==='ArrowDown' || e.key==='s' || e.key==='S'){ e.preventDefault(); choiceNav.move( 1); return; }
      if(isGo(e.key)){ e.preventDefault(); choiceNav.confirm(); }
      return;
    }
    /* 管理人：← 回播上一句、→ 續播（＝推進），見 rewindLine。 */
    /* ver -1889：A／D 也是回播／推進（Ray 指定，同 ←／→）。 */
    if(isTestmode() && (e.key==='ArrowLeft' || e.key==='ArrowRight' || /^[adAD]$/.test(e.key))){
      e.preventDefault();
      if(e.key==='ArrowLeft' || e.key==='a' || e.key==='A') rewindLine(); else userAdvance();
      return;
    }
    if(!isGo(e.key)) return;
    e.preventDefault();                 // 空白鍵預設會捲動頁面
    try{ SFX.unlock(); }catch(_){}      // 鍵盤也是使用者手勢
    if(e.repeat){ setFast(true); return; }
    userAdvance();
  });
  window.addEventListener('keyup', e=>{ if(isGo(e.key)) setFast(false); });
  /* ⚠ 視窗失焦要把加速關掉：按著空白切走的話 keyup 收不到，回來會一路自己播完。 */
  window.addEventListener('blur', ()=>setFast(false));

  /* 「選單」（ver -394 由 ✕ 改名；-397 改成開一個真的選單）。
     ⚠ 「回到主選單」才是原本那顆 ✕ 的行為 —— 收劇情層（順帶收城鎮，見 close）。 */
  const ex=$('storyExit');
  /* ⚠ 齒輪與吊墜同一條規矩（ver -440）：它不是「點畫面」，見 `swallowTap`。 */
  swallowTap(ex);
  if(ex) ex.addEventListener('click', e=>{ e.stopPropagation();
    settings.open({ onHome: goHomeNow }); });
  window.addEventListener('resize', ()=>{ if(active){ layout(); layoutKerberos(); } });
}
