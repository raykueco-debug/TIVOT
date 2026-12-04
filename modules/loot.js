/* ══════════════════════════════════════════════════════════════════════
   loot.js — 拾得道具視窗 ＋ 道具欄（ver -358）
   ──────────────────────────────────────────────────────────────────────
   「你撿到了什麼」的那一頁。三條來源共用同一個視窗（戰鬥後獲取、商店購買、
   劇情取得）—— 不要為了商店或劇情各做一個。

   ⚠ **道具是在這裡真正入袋的**（`inventory.addMany`）：呼叫端只要把清單交出來，
     不必自己記得寫存檔 —— 少一個「顯示了但沒入袋」的破口。
   ⚠ DOM 動態生成（同 story.js 的讀取頁）：這一頁只在拿到東西時出現，
     常駐在 index.html 裡只是多一塊沒人看的節點。
   ══════════════════════════════════════════════════════════════════════ */

import { i18nT } from '../i18n/scriptTr.js';   // 介面字譯文（ver -1909；中文時原樣回傳）
import { GAME_CONFIG, weaponStatRows, weaponOf, weaponDescText, asset, sfxGain } from '../config.js';
import * as inv from '../script/inventory.js';
import * as shopStock from '../script/shopstock.js';   // 店鋪存貨（ver -405）
import * as prog from '../script/progress.js';         // 主武器的強化等級（ver -701）
import * as clock from '../script/clock.js';           // 獵人兌換表的每日配對種子（ver -859）
import { SFX } from '../audio.js';

/* ══ 樣式（ver -380）══
   這一套視窗的 CSS 抽在 `css/lootsheet.css`，**由這裡自己掛上來** ——
   主遊戲與飛行頁都 import 這支模組，兩邊就都有樣式，不必逐頁記得加 <link>（鐵律 8）。
   ⚠ 路徑由 `import.meta.url` 推出來，所以不管宿主頁面在哪一層（`/` 或 `/flight/`）都對。
   ⚠ 掛過就不再掛（`data-lootsheet` 當指紋）。 */
function ensureCss(){
  if(document.querySelector('link[data-lootsheet]')) return;
  const href=new URL('../css/lootsheet.css', import.meta.url).href;
  const l=document.createElement('link');
  l.rel='stylesheet'; l.href=href; l.dataset.lootsheet='1';
  document.head.appendChild(l);
}

/* 顯示並入袋。list＝`[{id,n},…]`；done＝按下確認之後要做的事。
   ⚠ 空清單直接跳過（連視窗都不出）—— 「你什麼都沒撿到」不需要一頁。 */
/* `list`＝`[{id,n},…]`；`money`＝這一次掉的錢（可省）；`opts`＝`{exp,title}`（可省）。
   ⚠ 金錢與道具**同一個視窗**（Ray：「併入道具欄顯示」）—— 分兩頁彈會讓玩家點兩次。
   ⚠⚠ **EXP 也在這一頁，而且與金錢同一列**（ver -439（-893 前用詞），Ray：「把獲得的錢跟 exp
     放同一排」）。原本 EXP 印在結算頁的等第那一行、金錢印在這一頁 —— 同樣是
     「這一場拿到什麼」，卻分在兩個畫面上。合成一列之後這一頁就是**這一場的收穫**，
     結算頁那一行只剩等第。
   ⚠ `title` 可換（戰後叫「戰利品」、商店／劇情取得仍是「拾得道具」）—— 那是
     **來源**的差別，不是這一頁的職責變了，所以是參數不是第二支實作（鐵律 8）。
   ⚠ ver -453 起**戰鬥的金錢與 EXP 不再走這一頁**（Ray：「exp 跟 g 直接放結算頁，
     有戰利品才跳」）—— 兩者印在結算頁、錢也在那裡入帳（inspector.scriptSettle）。
     money/exp 這兩個參數留著給日後別的來源用，battle 路徑一律傳 0。 */
export function showLoot(list, done, money, opts){
  ensureCss();
  const o=opts||{};
  const rows=(list||[]).filter(x=>x && x.id && (x.n==null || x.n>0));
  money=Math.max(0, money|0);
  /* ⚠ EXP 先不顯示（ver -725，Ray 指定）：開關在 `config.rating.showExp`，
     與結算頁同一支（鐵律 8）。關掉時當成 0 —— 連「有沒有東西可看」的判斷
     （下面那一行的 early return）也要跟著，不然會彈一張只有標題的空視窗。 */
  const exp=((GAME_CONFIG.rating||{}).showExp) ? Math.max(0, o.exp|0) : 0;
  if(!rows.length && !money && !exp){ done && done(); return; }
  inv.addMany(rows);                                   // ← 真正入袋
  if(money) inv.addMoney(money);

  /* 金錢＋EXP 那一列。⚠ 兩個都沒有就整列不出（例如打靶只拿到獎品那一次）。
     ⚠ 用 `.loot-gain` 這個新類，不沿用 `.loot-money`：那個類是「名稱＋數量」的
       兩欄版面，這一列是**兩組**名稱＋數量並排，撐不進同一份樣式。 */
  const gain = (money || exp)
    ? '<div class="loot-row loot-gain">'
      + (money ? '<span class="lg-item"><span class="loot-name">'+inv.moneyName()
               + i18nT('</span><span class="loot-n">＋')+money+'</span></span>' : '')
      + (exp   ? '<span class="lg-item"><span class="loot-name">EXP</span>'
               + i18nT('<span class="loot-n">＋')+exp+'</span></span>' : '')
      + '</div>'
    : '';

  const ov=document.createElement('div'); ov.id='lootSheet';
  ov.innerHTML =
      '<div class="loot-panel">'
    +   '<div class="loot-title">'+(o.title || i18nT('拾得道具'))+'</div>'
    +   '<div class="loot-list">'
    +     gain
    +     rows.map(r=>{
            const n = (r.n==null?1:r.n);
            const d = inv.defOf(r.id) || {};
            return '<div class="loot-row">'
                 +   '<span class="loot-name">'+inv.nameOf(r.id)+'</span>'
                 +   '<span class="loot-n">×'+qtyText(n)+'</span>'
                 +   (d.desc ? '<span class="loot-desc">'+d.desc+'</span>' : '')
                 + '</div>';
          }).join('')
    +   '</div>'
    +   i18nT('<button class="loot-ok" type="button">確認</button>')
    + '</div>';
  document.body.appendChild(ov);
  requestAnimationFrame(()=>ov.classList.add('on'));
  try{ SFX.menuClick(); }catch(e){}

  const close=()=>{
    ov.classList.remove('on');
    setTimeout(()=>{ if(ov.parentNode) ov.parentNode.removeChild(ov); done && done(); }, 220);
  };
  /* ⚠ 只有「確認」關得掉：點背景關掉的話，玩家常常還沒看清楚就手滑收了。 */
  const btn=ov.querySelector('.loot-ok');
  btn.addEventListener('click', e=>{ e.stopPropagation();
    try{ SFX.unlock(); SFX.menuClick(); }catch(_){}
    close(); });
}

/* ══ 道具欄 ══
   同一套外觀（共用 `#lootSheet` 的 CSS），差別只在「分類分組、可捲動、沒有入袋動作」。
   ⚠ 分類順序與名稱都讀 config（`items.catOrder` / `catName`）—— 這裡不寫死五種。
   ⚠ 空的分類**照樣列出標題**：玩家要看得出「素材我還沒有」，而不是以為沒這一類。 */
/* `opts`（ver -422，整備頁用）：
     cat      只列這一個分類（武器的分類就是 `重機槍`／`霰彈槍`／`萊福槍`）
     equip    每一列多一顆「裝　備」（目前使用中的那一把顯示「使用中」）
     onEquip  按下去回呼（由整備頁決定要把它記到哪一個順位）
     top      z-index 覆寫（從劇情層叫出來時要抬到 8300 之上）
   ⚠ 道具欄本來是**只顯示不交易**（ver -368，買賣只在商店）——「裝備」不是交易，
     所以放這裡是對的；買賣那條規矩不受影響。 */
/* 道具清單（分類標題＋逐列）的 HTML —— **只有這一份**（鐵律 8）：
   `showBag`（獨立視窗）與整備頁的「道具」分頁（ver -457）都用它。
   純顯示、不含裝備鈕（裝備那一版有自己的分支，見 showBag 的 equip 段）。 */
/* 數量的字面（ver -661）：永遠帶著的東西是 `Infinity` → 印「∞」。
   ⚠ 只有這一支在轉（鐵律 8）：四個印「×n」的地方都問它，漏一個就會出現「×Infinity」。 */
function qtyText(n){ return (n===Infinity || n===-Infinity || !isFinite(n)) ? '∞' : String(n); }

/* 道具圖示（`defs[].icon`，ver -2505 掛飾起）：有就在名字前面放一顆，沒有就不放。 */
function icoHtml(id){ const d=inv.defOf(id)||{}; return d.icon ? '<img class="loot-ico" src="'+d.icon+'" alt="">' : ''; }
export function bagListHtml(catFilter, opts){
  ensureCss();
  const o=opts||{};
  /* `catFilter` 吃分類鍵（'item'）或顯示名（'道具'）—— 呼叫端兩種都出現過。 */
  return inv.grouped().filter(g=>!catFilter || g.name===catFilter || g.cat===catFilter).map(g=>{
    const rows=g.rows.length
      ? g.rows.map(r=>{
          /* 「使　用」只長在**有使用效果**的道具上（`defs[].use`）——
             呼叫端開 `o.use` 才給（ver -497，整備頁；按下去做什麼由呼叫端綁）。
             ⚠ ver -1186 起不只回 HP：NIEM 的 `use.niem` 也長得出來
               （**按下去做什麼**照舊由呼叫端決定，這裡只管長不長）。
             ⚠ 判「有沒有使用效果」看**那張卡自己說的**，不要在這裡列白名單
               —— 日後多一種用途只要卡上寫 `use:{…}`（鐵律 1）。 */
          const u=o.use && ((inv.defOf(r.id)||{}).use||null);
          const useBtn=(u && (u.hp!=null || u.niem || u.ward!=null || u.refill || u.drink))   // ward＝驅魔香（ver -3192）；refill／drink＝回填道具與酒（ver -3194）

            ? '<button class="bag-use" data-id="'+r.id+i18nT('" type="button">使　用</button>') : '';
          return '<div class="loot-row"><span class="loot-name">'+icoHtml(r.id)+r.name+'</span>'
               + '<span class="loot-n">×'+qtyText(r.n)+'</span>'
               + (r.desc?'<span class="loot-desc">'+r.desc+'</span>':'')
               + useBtn + '</div>';
        }).join('')
      : '<div class="bag-empty">—</div>';
    /* 分頁模式（單一分類）不再印分類標題 —— 頁籤本身就是標題。 */
    return (catFilter ? '' : '<div class="bag-cat">'+g.name+'</div>')+rows;
  }).join('');
}

export function showBag(opts){
  ensureCss();
  const o=opts||{};
  const ov=document.createElement('div'); ov.id='lootSheet'; ov.classList.add('bag');
  if(o.top) ov.style.zIndex=o.top;
  document.body.appendChild(ov);
  /* ⚠ 內容**重畫**而不是局部更新：賣掉最後一個時整列要消失、分類可能變空、
     金額要跟著變 —— 局部更新要處理的分支比重畫多，而這一頁最多幾十列。 */
  const render=()=>{
    /* ⚠⚠ **裝備清單不能用 `inv.grouped()`**（ver -422）：那一支走的是道具袋
       （`{id:數量}`），而**開局就有的那三把槍從來沒進過袋子**（config 的 `owned:true`）
       —— 用它列的話玩家只看得到買來的槍，換不回原本那把。
       持有與否只有一支真相：`inv.hasWeapon()`／`inv.ownedWeapons()`（§6.5.3）。 */
    let groups;
    const charmCat=((GAME_CONFIG.mainGun||{}).charmCat||'charm');
    const isCharmView=!!(o.equip && o.cat===charmCat);
    if(isCharmView){
      /* 掛飾（ver -2505）：持有的護符，說明＝卡上的 desc。 */
      const D=(GAME_CONFIG.items||{}).defs||{};
      const ids=Object.keys(D).filter(k=>D[k].cat===charmCat && inv.count(k)>0);
      groups=[{ name:i18nT('掛飾'), rows:ids.map(id=>({ id, name:inv.nameOf(id), n:inv.count(id), desc:D[id].desc||'' })) }];
    }else if(o.equip && o.cat){
      const WP=GAME_CONFIG.weapons||{};
      const ids=inv.ownedWeapons().filter(k=>WP[k] && WP[k].cat===o.cat);
      groups=[{ name:o.cat, rows:ids.map(id=>({ id, name:inv.nameOf(id), n:1,
                 /* 規格用**本篇**那一組（這一頁只在城鎮／劇情裡開得到，§6.5.3）。 */
                 desc:weaponDescText(id, true, prog.subgunPowerMul(id), prog.subSuppress(id)) })) }];
    }else groups=null;   // 一般（非裝備）視圖 → 共用 bagListHtml（見上）
    const body=(groups||[]).map(g=>{
      /* ⚠ 道具欄**只顯示，不交易**（ver -368，Ray：「只有在商店能買賣」）。
         賣東西在 `showShop()`，那一頁才有價格與確認。 */
      const rows = g.rows.length
        ? g.rows.map(r=>{
            /* ⚠ 「裝備」只給**武器**：`inv.defOf` 查不到的道具沒有 `cat` 對得上，
               而且裝備的概念只存在於副武器（鐵律 8：不要讓別的道具也長出這顆鈕）。 */
            const isW = !!(GAME_CONFIG.weapons||{})[r.id] || isCharmView;   // 掛飾也長「裝備」鈕（ver -2505）
            const cur = o.equip && isW && o.current===r.id;
            /* 掛飾：已掛上的那一列按下去＝卸下（武器的「使用中」照舊不能按掉，副武器順位不能空） */
            const btn = (o.equip && isW)
              ? '<button class="bag-eq'+(cur?' cur':'')+'" data-id="'+(cur && isCharmView ? '' : r.id)+'" type="button">'
                + (cur ? (isCharmView ? i18nT('卸　下') : i18nT('使用中')) : i18nT('裝　備'))+'</button>' : '';
            return '<div class="loot-row"><span class="loot-name">'+icoHtml(r.id)+r.name+'</span>'
                 + (o.equip ? '' : '<span class="loot-n">×'+qtyText(r.n)+'</span>')
                 + (r.desc?'<span class="loot-desc">'+r.desc+'</span>':'')+btn+'</div>';
          }).join('')
        : '<div class="bag-empty">—</div>';
      return '<div class="bag-cat">'+g.name+'</div>'+rows;
    }).join('') || bagListHtml(o.cat);
    ov.innerHTML='<div class="loot-panel"><div class="loot-title">'+(isCharmView ? i18nT('掛飾') : (i18nT(o.cat)||i18nT('道具欄')))+'</div>'
               + '<div class="bag-money">'+inv.moneyName()+'　<b>'+inv.getMoney()+'</b></div>'
               + '<div class="loot-list">'+body+'</div>'
               + i18nT('<button class="loot-ok" type="button">關閉</button></div>');
    ov.querySelector('.loot-ok').addEventListener('click', e=>{ e.stopPropagation();
      try{ SFX.unlock(); SFX.menuClick(); }catch(_){} close(); });
    ov.querySelectorAll('.bag-eq').forEach(b=>b.addEventListener('click', e=>{
      e.stopPropagation();
      try{ SFX.unlock(); SFX.menuClick(); }catch(_){}
      o.current=b.dataset.id || null;   // 空字串＝卸下（掛飾）
      if(o.onEquip) o.onEquip(o.current);
      render();                       // 重畫：「使用中」要換到新的那一列
    }));
  };
  const close=()=>{ ov.classList.remove('on');
    setTimeout(()=>{ if(ov.parentNode) ov.parentNode.removeChild(ov); }, 220);
    if(o.onClose) o.onClose(); };
  render();
  requestAnimationFrame(()=>ov.classList.add('on'));
  return close;
}

/* ══ 商店（ver -368）══
   **買賣只能在這裡**（Ray 指定；道具欄純顯示）。
   ⚠ 目前只有「賣」：買什麼、賣多少是內容資料，`config.shop.buy` 還是空的 ——
     Ray 給貨單就填在那裡，這一頁不必改（鐵律 1）。
   ⚠ 賣價 ＝ `items.defs[].sell` × `config.shop.sellRate`。日後要做「不同城鎮不同行情」
     就是每家店各帶一個 rate，不要把價錢寫進這支 UI。
   ⚠ 沒寫 `sell` 的道具**不出現在賣的清單裡**（劇情道具／任務物品賣不掉）。 */
/* ══ 商店（ver -371 改版）══
   分頁：**買 / 賣**。店主立繪在一旁，點到的品項會出說明（Ray 指定）。
   ⚠ 賣什麼、多少錢**全在 config**，這一頁只負責演（鐵律 1）。
   ⚠ 特殊物品不能賣 —— 那條擋在 `inv.sellPrice()`（價錢層），不是這裡（見那支的說明）。
   ⚠ 店主對話是**一段對白**（兩個人輪流講），所以不塞進這一頁：
     按下去先收商店，交給劇情播放器演，演完再開回來（`onTalk` 由呼叫端提供）。 */
/* `onChallenge`（ver -398）：這一家店的「再挑戰」（槍店的射擊挑戰）。
   ⚠ 與 `onTalk` 同一個作法：**先收商店**，交給呼叫端去演，演完由呼叫端決定要不要開回來 ——
     戰鬥會蓋掉整個畫面，商店留在底下只會在回來時閃一格。 */
/* `opts.dock:'left'`（ver -404，Ray：「直接右店主左選單」）：這一張單子**靠左停**、
   背景不壓黑、也**不吃掉畫面其他地方的點擊** —— 因為右邊站著店主、底下的面盤還要
   能走出店門。⚠ 只有城鎮的店舖會給這個參數；拾得／道具欄仍是置中的強制視窗。
   `opts.info`：標題右邊那一行小字（地名＋時刻）。⚠ 停靠模式會蓋掉上緣的 `#townInfo`，
   所以那兩個資訊要在這張單子上找得到（見 modules/town.js 的說明）。
   回傳 `close` —— 呼叫端（走出店門、進戰鬥）要收得掉它。 */
export function showShop(stockKey, keeper, onTalk, onChallenge, opts){
  ensureCss();
  const o=opts||{};
  const ov=document.createElement('div'); ov.id='lootSheet'; ov.classList.add('bag','shop');
  if(o.dock) ov.classList.add('dock-'+o.dock);
  document.body.appendChild(ov);
  const SHOP=GAME_CONFIG.shop||{};
  /* ⚠ 貨架問 `shopStock`，不要直接讀 `config.shop.stock`（ver -405）——
     那裡只有**開店時**的數量，賣掉幾個、玩家又賣回來幾個是那一支在記帳（鐵律 7）。 */
  const shelf=()=>shopStock.list(stockKey);
  /* ══ 主武器的九階強化（ver -707，Ray 交卡：水瓶座九顆星）══════════════════
     **非線性**：九顆星各自獨立，玩家自由選要升哪一顆 —— 所以這一頁是「選一列
     再按強化」，不是「只有下一級可以按」（-701 的線性版已推翻）。
     ⚠ 星的資料、配方全在 config（鐵律 1）；`modReady` 是素材夠不夠的唯一判定（鐵律 7）。
     ⚠⚠ **內部數值不顯示給玩家**（Ray 指定）：只印星名、名稱與效果那一句。 */
  const STARS=()=>GAME_CONFIG.gunStars||[];
  const modRecipe=(id)=>((GAME_CONFIG.gunUpgrade||{}).recipes||{})[id]||null;
  const modDone=(st)=>prog.starCount(st.id)>0 && !st.repeat;    // 單次的星升過就滿了
  /* ══ 副武器的改裝（ver -714，Ray：「花錢就好」）══════════════════════════
     費用＝**槍價 × costMul[下一階−1]**；槍價是卡上的 `price`（店貨）或
     `value`（開局那三把的市價）。⚠ 只收錢，不收素材（素材那條是主武器的路）。 */
  const WM=()=>GAME_CONFIG.tuning.weaponMod||{};
  const wOwned=()=>inv.ownedWeapons();
  const wPrice=(id)=>{ const w=(GAME_CONFIG.weapons||{})[id]||{}; return (w.price||w.value||0)|0; };
  const wNext =(id)=>{ const n=prog.weaponMod(id)+1; return n<=prog.weaponModMax(id) ? n : 0; };
  const wCost =(id)=>{ const n=wNext(id); if(!n) return 0;
                       const m=(WM().costMul||[])[n-1]; return m ? Math.round(wPrice(id)*m) : 0; };
  /* ══ 杰羅的賭博式改造（ver -866，Ray 的 E 規格）══════════════════════════
     「50%失敗白花錢；成功隨機 +15~50%；改槍畫面點下去跳槍的圖與數值；
       成功額外顯示額外增益；杰羅自己坦白（不講百分比，只說比制式火力還強）」
     規則在 `tuning.jeroMod`（鐵律 1）；加成存 progress 的 jeroMod（一輪內），
     乘點只有 weapon.subgunPowerMul 一支（鐵律 7）。
     ⚠ 成功一次那把槍就**定住**（不再收第二次）；失敗可以一直重試 ——
       「重賭洗加成」要開再跟 Ray 確認。 */
  const JM=()=>GAME_CONFIG.tuning.jeroMod||{};
  const jeroCost=(id)=>Math.round(wPrice(id)*(JM().costMul==null?0.5:JM().costMul));
  const jeroReady=(sel)=>{
    if(!sel || sel.indexOf('jero:')!==0) return false;
    const id=sel.slice(5);
    if(wOwned().indexOf(id)<0) return false;
    if(prog.jeroMod(id)>0) return false;               // 改成的槍不再收
    /* ⚠ ver -3021（Ray：「杰羅的賭博式改造不應該要求槍改過才給改」）：拿掉 -867 的「沒改裝過不收」。
       ver -3022（Ray：「馬上變強」）起杰羅加成獨立乘在火力上（subgunPowerMul ＝（1＋改造增益）×（1＋杰羅加成）），
       沒改裝過的槍賭中當下就變強。 */
    return inv.getMoney() >= jeroCost(id);
  };
  let jeroMsg=null;   // 杰羅這一把的結果台詞（換頁／換槍就清）
  function jeroRows(){
    const head=i18nT('<div class="mod-head">「先說好——俺不是專業槍匠，改壞了不退錢。')
      +i18nT('不過改成的話，出來的傢伙比制式的火力還兇。要賭就把槍放上來。」</div>');
    const list=wOwned();
    if(!list.length) return head+i18nT('<div class="bag-empty">身上沒有可以改的副武器。</div>');
    return head + list.map(id=>{
      const w=(GAME_CONFIG.weapons||{})[id]||{};
      const b=prog.jeroMod(id), cost=jeroCost(id);
      /* 「額外顯示額外增益」（Ray）：成功的那把直接把加成標在列上。
         ⚠ ver -3022 起標**火力 +N%**（加成改成直接乘在火力上；-867 那時放大的是改造增益）。 */
      const tag = b>0
        ? i18nT('<span class="mod-mat">改造済　火力 +')+Math.round(b*100)+'%</span>'
        : '<span class="mod-mat'+(inv.getMoney()>=cost?'':' lack')+'">'+cost+' '+inv.moneyName()+'</span>';
      return '<div class="shop-row mod-row'+(b>0?' done':'')+(pick==='jero:'+id?' pick':'')+'"'
           +   ' data-id="jero:'+id+'">'
           + '<span class="loot-name"><i class="mod-star">'+i18nT(w.cat||'')+'</i>'
           +   (w.shortName||w.name||id)+'</span>'
           + '<span class="mod-need">'+tag+'</span></div>';
    }).join('');
  }
  /* 「點下去以後跳槍的圖與數值出來」（Ray）：說明區＝槍圖＋規格表＋改造狀態。 */
  function jeroDesc(){
    if(!pick || pick.indexOf('jero:')!==0) return i18nT('選一把槍看看。');
    const id=pick.slice(5), w=(GAME_CONFIG.weapons||{})[id]||{};
    const b=prog.jeroMod(id);
    return (w.image ? '<img class="jero-gunimg" src="'+asset(w.image)+'" alt="">' : '')
         + statTable(id)
         + (b>0 ? i18nT('<div class="wp-vs">杰羅改造済：火力 +')+Math.round(b*100)+'%</div>' : '')
         + (jeroMsg ? '<div class="wp-flavor">'+jeroMsg+'</div>' : '');
  }
  /* 選中的那一項：`star:<id>` 或 `wmod:<id>`（兩種東西同一個 `pick`，鐵律 8）。 */
  function modReady(sel){
    if(!sel) return false;
    if(sel.indexOf('wmod:')===0){
      const id=sel.slice(5);
      return !!wNext(id) && inv.getMoney() >= wCost(id);
    }
    const id=sel.indexOf('star:')===0 ? sel.slice(5) : sel;
    const st=STARS().find(d=>d.id===id); if(!st || modDone(st)) return false;
    /* `storyFirst`（ver -737，Ray：「北泊槍匠開啟至 LV.1 以後才走素材升級」）：
       第 1 級由劇情給（腳本 `gunStar:`），沒開之前素材升級不開放。 */
    if(st.storyFirst && prog.starCount(st.id)===0) return false;
    const r=modRecipe(id); if(!r) return false;
    if((r.money||0) > inv.getMoney()) return false;
    for(const k in (r.items||{})) if(inv.count(k) < r.items[k]) return false;
    return true;
  }
  /* ══ 改裝頁入口＝四大格（ver -857，Ray：「應該要分四大格，嘉尼美德（主武器）、
     機槍、霰彈、步槍，點進去才是各武器分類，現在的 ui 對手機不友好」）══
     modTab：null＝四大格入口／'main'＝九星頁／'cat:<類>'＝那一類的副武器頁。
     ⚠ 分類是**算出來的**（weapons 表的 cat 去重，鐵律 7）：日後加一類武器，
       格子自己多一格，不列死名單。-716 的「主／副」兩頁籤已被這一版取代。 */
  function weaponCats(){
    const seen=[]; const W=GAME_CONFIG.weapons||{};
    for(const id in W){ const c=W[id].cat; if(c && seen.indexOf(c)<0) seen.push(c); }
    return seen;
  }
  function modGrid(){
    const lit=STARS().filter(st=>prog.starCount(st.id)>0).length;
    const cells=[{k:'main', t:(GAME_CONFIG.mainGun||{}).name||i18nT('主武器'),
                  tag:(GAME_CONFIG.mainGun||{}).tag||'', s:i18nT('已點亮 ')+lit+' / '+STARS().length}]
      .concat(weaponCats().map(c=>{
        const n=wOwned().filter(id=>(GAME_CONFIG.weapons[id]||{}).cat===c).length;
        return {k:'cat:'+c, t:c, tag:i18nT('副武器'), s:i18nT('持有 ')+n+i18nT(' 把')};
      }));
    return '<div class="mod-grid">'+cells.map(c=>
        '<div class="mod-cell" data-modcell="'+c.k+'">'
      +   '<i>'+c.tag+'</i><b>'+c.t+'</b><span>'+c.s+'</span>'
      + '</div>').join('')+'</div>';
  }
  const modBack=i18nT('<div class="mod-back" data-modback="1" role="button">‹　返回分類</div>');
  function modRows(){
    if(!modTab) return modGrid();
    if(modTab!=='main') return modBack+modSubRows(modTab.slice(4));
    const lit=STARS().filter(st=>prog.starCount(st.id)>0).length;
    const rows=STARS().map(st=>{
      const n=prog.starCount(st.id), r=modRecipe(st.id), done=modDone(st);
      /* 還沒被劇情點開的 `storyFirst` 星（ver -737）：需求欄印 `lockText`，
         整列走 done 的壓暗（modReady 已經擋著，選了也按不動）。 */
      const locked=!!(st.storyFirst && n===0);
      const mats=locked
        ? '<span class="mod-mat lack">'+(st.lockText||i18nT('尚未開啟'))+'</span>'
        : r ? Object.keys(r.items||{}).map(id=>{
        const have=inv.count(id), need=r.items[id];
        return '<span class="mod-mat'+(have>=need?'':' lack')+'">'
             + inv.nameOf(id)+' '+(isFinite(have)?have:'∞')+'/'+need+'</span>';
      }).join('') : i18nT('<span class="mod-mat lack">配方未定</span>');
      return '<div class="shop-row mod-row'+((done||locked)?' done':'')+(pick==='star:'+st.id?' pick':'')+'"'
           +   ' data-id="star:'+st.id+'">'
           + '<span class="loot-name"><i class="mod-star">'+st.star+'</i>'+st.name
           +   (n>0 ? (st.repeat ? '　×'+n : '　✓') : '')+'</span>'
           + '<span class="mod-eff">'+st.desc+'</span>'
           + '<span class="mod-need">'+(done ? '' : mats
             + (!locked && r && r.money ? '<span class="mod-mat'+(inv.getMoney()>=r.money?'':' lack')+'">'
                           + r.money+' '+inv.moneyName()+'</span>' : ''))
           + '</span></div>';
    });
    return modBack
         + '<div class="mod-head">'+((GAME_CONFIG.mainGun||{}).name||i18nT('主武器'))
         + i18nT('　已點亮 ')+lit+' / '+STARS().length+'</div>' + rows.join('');
  }
  /* ── 副武器：一把一列，只收錢（ver -714；-857 起**逐類**進來，cat 由格子帶） ── */
  function modSubRows(cat){
    const list=wOwned().filter(id=>!cat || (GAME_CONFIG.weapons[id]||{}).cat===cat);
    if(!list.length)
      return '<div class="mod-head">'+(cat||i18nT('副武器'))+'</div>'
           + i18nT('<div class="bag-empty">還沒有這一類的武器。</div>');
    /* 每階加幾個百分點的壓制力（ver -3041，config.tuning.suppress.perModLv；顯示用，計算在 progress.subSuppress）。 */
    const SUP=()=>Math.round((((GAME_CONFIG.tuning||{}).suppress||{}).perModLv||0)*100);
    const sub=list.map(id=>{
      const w=GAME_CONFIG.weapons[id]||{};
      const lv=prog.weaponMod(id), max=prog.weaponModMax(id), nx=wNext(id), cost=wCost(id);
      const statLv=WM().statLv||max;
      /* ⚠ 第 5 階不加數值 —— 那一列要講清楚，不然玩家付了三倍價會覺得被騙。 */
      const nxt = !nx ? i18nT('<span class="mod-mat">已滿階</span>')
        : '<span class="mod-mat">→ '+nx+i18nT(' 階')+(nx>statLv?i18nT('（特殊能力、壓制力 +')+SUP()+i18nT('%）'):i18nT('（攻擊 +')
          + Math.round((WM().perLv||0)*100)+i18nT('%、壓制力 +')+SUP()+i18nT('%）'))+'</span>'
          + '<span class="mod-mat'+(inv.getMoney()>=cost?'':' lack')+'">'+cost+' '+inv.moneyName()+'</span>';
      return '<div class="shop-row mod-row'+(!nx?' done':'')+(pick==='wmod:'+id?' pick':'')+'"'
           +   ' data-id="wmod:'+id+'">'
           + '<span class="loot-name"><i class="mod-star">'+i18nT(w.cat||'')+'</i>'
           +   (w.shortName||w.name||id)+'　'+lv+'/'+max+'</span>'
           + '<span class="mod-need">'+nxt+'</span></div>';
    }).join('');
    return '<div class="mod-head">'+(cat||i18nT('副武器'))+i18nT('　改裝（每階 攻擊 +')
         + Math.round((WM().perLv||0)*100)+i18nT('%、壓制力 +')+SUP()+i18nT('%，第 ')+((WM().statLv||4)+1)+i18nT(' 階為特殊能力）</div>')
         + sub;
  }
  const cfg=((SHOP.shops||{})[stockKey])||{};
  const TABS=(cfg.tabs&&cfg.tabs.length)?cfg.tabs:['buy','sell'];
  const TABNAME=Object.assign({ buy:i18nT('買'), sell:i18nT('賣'), mod:i18nT('改裝'), jero:i18nT('改槍') }, cfg.tabName||{});
  let tab=TABS[0], pick=null;
  /* 改裝頁的導覽（ver -857 由 -716 的「主／副」兩頁籤改成四大格入口，見 modGrid）。
     ⚠ 換頁要清 `pick`：主副的 id 前綴不同，留著會讓結帳鈕亮著卻按不動。 */
  let modTab=null;
  /* ══ 購物車（ver -496，Ray：「商店購物可以選要購買的商品數量一次結帳」）══
     `cart[id]=n`：每一列自己的 −/＋ 加減，底下一顆「結帳」一次付清。
     取代 -405 的「選一項→調數量→買下」——那一套一次只能結一項。
     ⚠ 換頁籤一律清空：留著會把上一頁的總價帶進結帳鈕（-405 同一個理由）。
     ⚠ 上限照舊三個取最小（鐵律 7 的那組）：店裡剩幾個／錢夠付整車／武器的 1。 */
  /* ⚠⚠ **賣也走購物車**（ver -662，Ray：「賣沒有做結帳啊」）——-496 只把買的那一邊
     做成車，賣的那一邊還是「選一項→按一下賣一個」，兩邊的操作邏輯不一致。
     現在**同一台車、同一顆結帳鈕**（鐵律 8），差別只有單價從哪裡問、上限是誰。 */
  let cart={};
  const cartCount=()=>Object.values(cart).reduce((a,b)=>a+b,0);
  /* 這一頁的單價：買＝市價、賣＝收購價（唯一那一支在算，鐵律 7）。 */
  /* ══ 店家折扣（ver -858，Ray：「經歷過魔獸圍城…商品打 9 折」）══
     `cfg.sale:{need,mul}`＝那支旗立了，**買價**整店乘 mul（賣價不動——
     折扣是老闆的人情，不是市場崩盤）。只有 buyPrice 一個計算點（鐵律 7）：
     單價、＋號的錢上限、結帳、列上的標價全部問它。 */
  const saleMul=()=> (cfg.sale && prog.hasFlag(cfg.sale.need)) ? (cfg.sale.mul||1) : 1;
  const buyPrice=(id)=> Math.round(inv.priceOf(id)*saleMul());
  const unitOf=(id)=> (tab==='sell') ? inv.sellPrice(id) : buyPrice(id);
  const cartTotal=()=>Object.keys(cart).reduce((a,id)=>a+unitOf(id)*cart[id],0);
  /* 這一列最多能加幾個。
       買 → 店裡剩幾個／武器只有 1／上限 99
       賣 → 手上有幾個（`Infinity` 的夾成 99：一次賣 99 個已經夠，
             而 UI 上「×∞」那一列還是可以再結一次帳） */
  const capOf=(id)=>{
    if(tab==='sell'){ const h=inv.count(id); return isFinite(h) ? h : 99; }
    const left=shopStock.count(stockKey, id);
    const w=!!(GAME_CONFIG.weapons||{})[id];
    /* 身上最多帶幾個（卡上的 `maxCarry`，ver -3194 回填道具＝2）：扣掉手上已有的。 */
    const mc=(inv.defOf(id)||{}).maxCarry;
    const room=mc ? Math.max(0, mc-inv.count(id)) : 99;
    return Math.min(w?1:99, isFinite(left)?left:99, room);
  };
  /* 這一列的 −/＋（買賣共用的那一段 HTML）。 */
  const cartCtrl=(id)=>{ const n=cart[id]||0;
    return '<span class="shop-cartline">'
         + '<button class="cr-m'+(n<=0?' off':'')+'" type="button">−</button>'
         + '<b class="cr-n'+(n>0?' on':'')+'">×'+n+'</b>'
         + i18nT('<button class="cr-p" type="button">＋</button></span>'); };

  /* ⚠ `o.onClose`（ver -404）：**任何**收掉這張單子的路徑都要通知呼叫端 ——
     城鎮那邊記著「單子開著沒」，不通知的話玩家按了關閉之後就再也開不回來。
     `close` 是唯一的收尾（鐵律 8），所以掛在這裡就夠。 */
  const close=()=>{ ov.classList.remove('on');
    setTimeout(()=>{ if(ov.parentNode) ov.parentNode.removeChild(ov); }, 200);
    if(o.onClose){ const f=o.onClose; o.onClose=null; try{ f(); }catch(_){} } };

  /* 規格表（武器）。⚠ 數值一律問 `config.weaponStatRows`（唯一一處），這裡只排版。 */
  /* ⚠ 商店只存在於城鎮（本篇），所以規格一律顯示**本篇那一組**數值（ver -378）。
     試玩版的出陣整備頁顯示的是另一組 —— 那是刻意的，兩邊本來就是兩套。 */
  const statTable=(id, cls)=>{
    const rows=weaponStatRows(id, true, prog.subgunPowerMul(id), prog.subSuppress(id));
    if(!rows.length) return '';
    return '<div class="wp-stats '+(cls||'')+'">'
         + rows.map(r=>'<span class="wp-k">'+r[0]+'</span><span class="wp-v">'+r[1]+'</span>').join('')
         + '</div>';
  };
  /* 「跟現有的同類比一比」（Ray 指定）：找**持有中**、分類相同、且不是同一把的武器。
     ⚠ 只挑一把（第一把）—— 並排兩張表已經夠讀，三張以上會變成規格書。 */
  const rivalOf=(id)=>{
    const W=GAME_CONFIG.weapons||{}; const w=W[id]; if(!w||!cfg.compare) return null;
    return inv.ownedWeapons().find(k=>k!==id && W[k] && W[k].cat===w.cat) || null;
  };

  /* 結帳音（ver -499 買／-663 賣）：**只在真的成交那一刻**響，買賣共用一支
     （鐵律 8）—— 那是「結帳」的聲音，不是「買東西」的聲音。 */
  const checkoutSfx=()=>{ try{ SFX.play(asset('se_buy'), sfxGain('se_buy')); }catch(_){} };

  const render=()=>{
    /* 賣出清單。⚠ `only` 過濾（武器店只收武器）；賣價 0 的一律不列
       （沒定價的劇情道具、以及**開局就有的那幾把槍**——它們沒有 price）。 */
    const sellable=[];
    for(const g of inv.grouped()) for(const r of g.rows)
      if(inv.sellPrice(r.id)>0 && (!cfg.only || inv.catOf(r.id)===cfg.only)) sellable.push(r);

    const shelfNow = shelf();
    let rows='';
    if(tab==='buy'){
      rows = shelfNow.length ? shelfNow.map(e=>{
        const id=e.id, d=inv.defOf(id)||{}, price=buyPrice(id);
        const has=inv.count(id)>0 || ((GAME_CONFIG.weapons||{})[id]||{}).owned;
        /* 存貨：不限量的不標（標了反而讓人以為那是一個數字）；賣完的整列變暗、不能選。 */
        const out=(e.n<=0);
        const left = isFinite(e.n) ? ('<i class="wp-stock">'+(out?i18nT('售完'):i18nT('庫存 ')+e.n)+'</i>') : '';
        /* ⚠ 標籤（持有／庫存）自己一列（ver -405）：塞在品名後面的話，長品名一換行
           就會與右邊的價錢疊在一起（實測「短板霰彈槍『龍息』」那一列，
           `持有` 的框被拆成兩半夾著 3000 G）。 */
        const tags = (has?i18nT('<i class="wp-have">持有</i>'):'') + left;
        /* 這一列的 −/＋（ver -496 購物車）：買不到的不給 —— 售完、以及**已持有的武器**
           （`hasWeapon` 是布林，第二把在資料上表達不出來）。一般道具持有了照樣加購
           （-405 的 `owned` 擋掉整鈕是連牛奶都不能買第二瓶，那是 bug 不是規則）。
           數量為 0 時「−」暗掉 —— 控件常駐，玩家才知道每一列都能加。 */
        const isW=!!(GAME_CONFIG.weapons||{})[id];
        const ctrl = (!out && !(isW && has)) ? cartCtrl(id) : '';
        return '<div class="shop-row'+(pick===id?' pick':'')+(out?' out':'')+'" data-id="'+id+'">'
             + '<span class="loot-name">'+(d.name||id)+'</span>'
             + '<span class="loot-n">'+price+' '+inv.moneyName()+'</span>'
             + ((tags||ctrl) ? '<span class="shop-tags">'+tags+ctrl+'</span>' : '')+'</div>';
      }).join('') : i18nT('<div class="bag-empty">這家店沒有在賣東西。</div>');
    }else if(tab==='sell'){
      rows = sellable.length ? sellable.map(r=>
            '<div class="shop-row'+(pick===r.id?' pick':'')+'" data-id="'+r.id+'">'
          + '<span class="loot-name">'+r.name+'</span>'
          + '<span class="loot-n">×'+qtyText(r.n)+'　'+inv.sellPrice(r.id)+' '+inv.moneyName()+'</span>'
          + '<span class="shop-tags">'+cartCtrl(r.id)+'</span></div>'
          ).join('') : i18nT('<div class="bag-empty">沒有可以賣的東西。</div>');
    }else if(tab==='jero'){
      rows = jeroRows();          // 杰羅的賭博式改造（ver -866）
    }else{
      /* ══⚠⚠ 改裝＝**主武器的素材強化**（ver -701，Ray：「強化原則上走的是素材
         收集，打靶給強化是特殊事件」）══════════════════════════════════════
         九顆星全部列出來，玩家才知道**要去收什麼** —— 那正是這個玩法
         的內容。⚠ ver -707 改成**非線性**：九顆星各自獨立，選哪一列就升哪一顆。
         ⚠ 配方在 `config.gunUpgrade.recipes`（鐵律 1）；這裡只讀、不算。
         ⚠ 素材夠不夠**只有 `modReady` 一支在判**（鐵律 7）：列的樣式與底下那顆
           鈕都問它，各判一次必然出現「列是亮的、鈕卻按不動」。 */
      rows = modRows();
    }

    const d=pick ? (inv.defOf(pick)||{}) : null;
    const price = pick ? (tab==='buy' ? buyPrice(pick) : inv.sellPrice(pick)) : 0;
    /* 結帳鈕（ver -496 購物車）：車裡有東西才亮。「錢不夠」不會發生在這裡 ——
       每一列的「＋」在總價會超過持有金額的那一刻就擋掉了。 */
    const total = cartTotal();
    const can = (tab==='mod')  ? (!!pick && modReady(pick))
              : (tab==='jero') ? jeroReady(pick)
              : cartCount()>0;

    /* 說明區：武器 → 規格表（＋同類比較）；其餘 → 文字說明。 */
    let desc;
    if(tab==='jero') desc = jeroDesc();
    else if(!pick) desc = (tab==='mod') ? '' : i18nT('選一項看說明。');
    else if(weaponStatRows(pick, true).length){
      const rk=rivalOf(pick);
      desc = statTable(pick)
           + (rk ? i18nT('<div class="wp-vs">對比現有：')+(GAME_CONFIG.weapons[rk].shortName||rk)+'</div>'
                 + statTable(rk,'rival') : '')
           + (((GAME_CONFIG.weapons||{})[pick]||{}).flavor ?
              '<div class="wp-flavor">'+GAME_CONFIG.weapons[pick].flavor+'</div>' : '');
    }else desc = (d.desc||'');

    /* ⚠ 固定捲軸（ver -857，Ray：「按下改裝鈕會跳回頁首，這不行」）：
       render 是整張 innerHTML 重建，清單的捲動位置會歸零 ——
       重建前記下、重建後放回（鐵律 8：所有走 render 的路徑一次全好）。 */
    const _sl=ov.querySelector('.shop-list'); const _scroll=_sl?_sl.scrollTop:0;
    ov.innerHTML='<div class="loot-panel shop-panel">'
      + '<div class="loot-title">'+(cfg.title||i18nT('商店'))
      +   (o.info ? '<span class="shop-info">'+o.info+'</span>' : '')+'</div>'
      + (o.dock ? '<i class="lt-exp">'+(ov.classList.contains('dock-'+o.dock)?'⤢':'⤡')+'</i>' : '')
      + '<div class="bag-money">'+inv.moneyName()+'　<b>'+inv.getMoney()+'</b></div>'
      + '<div class="shop-tabs">'
      +   TABS.map(t=>'<button class="shop-tab'+(tab===t?' on':'')+'" data-tab="'+t+'" type="button">'
                    + (TABNAME[t]||t)+'</button>').join('')
      + '</div>'
      /* ⚠ **買賣視窗裡不放店主立繪**（ver -387，Ray 指定）：店主本來就畫在背景的
         櫃台後面，買賣視窗是**疊在他前面**的一張單子 —— 單子上再放一次同一個人，
         等於同一個角色在畫面上有兩份，而且把清單擠成半寬。
         ⚠ `config.shop.shops[].art` 這個欄位先留著（別家店日後要用得到），
           只是這一頁不再讀它。 */
      + '<div class="shop-body">'
      +   '<div class="shop-list">'+rows+'</div>'
      + '</div>'
      + '<div class="shop-desc">'+desc+'</div>'
      + '<div class="shop-acts">'
      +   (tab==='jero'
          ? ('<button class="shop-do'+(can?'':' broke')+i18nT('" type="button">改　造')
             +(can ? '　'+jeroCost(pick.slice(5))+' '+inv.moneyName() : '')+'</button>')
          : tab==='mod'
          ? ('<button class="shop-do'+(can?'':' broke')+i18nT('" type="button">強　化</button>'))
          : '<button class="shop-do'+(can?'':' broke')+'" type="button">'
            /* 結帳（ver -496）：整車一次付清；車是空的鈕就暗著（字不變，
               玩家看得到這一顆是幹嘛的）。售完／已持有的狀態在各自那一列上。 */
            /* ⚠ 賣的總價前面加「＋」：同一顆鈕在兩頁的金額方向相反，
               不標的話「結帳 1000」讀起來像要付錢。 */
            + (can ? (i18nT('結帳　')+(tab==='sell'?i18nT('＋'):'')+total+' '+inv.moneyName()) : i18nT('結　帳'))
            +'</button>')
      /* ⚠ 字短一點（ver -404 由「與店主交談」改）：靠左停的窄單子上，四顆鈕
         （買下／交談／挑戰／關閉）要排進一列，五個字會被擠成兩行。店主就站在右邊，
         「交談」跟誰交談不會有疑義。 */
      +   (keeper&&keeper.length ? i18nT('<button class="shop-talk" type="button">交　談</button>') : '')
      +   ((cfg.challenge && onChallenge)
          ? '<button class="shop-challenge" type="button">'+(cfg.challengeLabel||i18nT('挑戰'))+'</button>' : '')
      +   i18nT('<button class="loot-ok" type="button">關閉</button>')
      + '</div></div>';

    const _sl2=ov.querySelector('.shop-list'); if(_sl2 && _scroll) _sl2.scrollTop=_scroll;

    /* 點標題 → 靠左停 ⇄ 全寬（ver -404，Ray 指定）。⚠ 只是加減 `dock-left` 這個
       class，版面兩邊都用這一份的既有規則（鐵律 8）。 */
    if(o.dock){
      const t=ov.querySelector('.loot-title');
      if(t) t.addEventListener('click', e=>{ e.stopPropagation();
        try{ SFX.menuClick(); }catch(_){}
        ov.classList.toggle('dock-'+o.dock); render(); });
    }
    ov.querySelectorAll('.shop-tab').forEach(b=>b.addEventListener('click', e=>{
      e.stopPropagation(); tab=b.dataset.tab; pick=null; cart={}; jeroMsg=null;
      try{ SFX.menuClick(); }catch(_){} render(); }));
    ov.querySelectorAll('.mod-cell').forEach(b=>b.addEventListener('click', e=>{
      e.stopPropagation();
      try{ SFX.menuClick(); }catch(_){}
      modTab=b.dataset.modcell; pick=null; render();
    }));
    const mb=ov.querySelector('.mod-back');
    if(mb) mb.addEventListener('click', e=>{
      e.stopPropagation();
      try{ SFX.menuClick(); }catch(_){}
      modTab=null; pick=null; render();
    });
    ov.querySelectorAll('.shop-row').forEach(b=>b.addEventListener('click', e=>{
      e.stopPropagation();
      if(b.classList.contains('out')) return;      // 售完的那一列點不動
      if(pick!==b.dataset.id) jeroMsg=null;        // 換一把槍＝上一把的結果台詞收掉（ver -866）
      pick=b.dataset.id;
      try{ SFX.menuClick(); }catch(_){} render(); }));
    /* 每一列的 −/＋（ver -496 購物車）。上限三個取最小（店裡剩幾個／武器的 1），
       錢的上限擋在「＋」這一刻：整車總價要罩得住，罩不住就按不動。 */
    ov.querySelectorAll('.shop-row .cr-p').forEach(b=>b.addEventListener('click', e=>{
      e.stopPropagation();
      const id=b.closest('.shop-row').dataset.id;
      const n=cart[id]||0;
      if(n >= capOf(id)) return;
      /* 錢的上限只有**買**才擋（賣是進帳）。 */
      if(tab==='buy' && cartTotal()+buyPrice(id) > inv.getMoney()) return;
      cart[id]=n+1; pick=id;
      try{ SFX.menuClick(); }catch(_){} render(); }));
    ov.querySelectorAll('.shop-row .cr-m').forEach(b=>b.addEventListener('click', e=>{
      e.stopPropagation();
      const id=b.closest('.shop-row').dataset.id;
      const n=cart[id]||0; if(n<=0) return;
      if(n<=1) delete cart[id]; else cart[id]=n-1;
      pick=id;
      try{ SFX.menuClick(); }catch(_){} render(); }));
    const doBtn=ov.querySelector('.shop-do');
    if(doBtn) doBtn.addEventListener('click', e=>{
      e.stopPropagation();
      if(!can) return;
      if(tab!=='buy' && !pick) return;   // 賣與改裝都要先選一列（ver -707）
      /* ⚠ 結帳鈕的音在**成交那一刻**才響 —— 這裡只解鎖，不先「喀」一聲，
         不然會兩聲疊在一起。
         ⚠⚠ **買與賣同一支 `se_buy`**（ver -663，Ray：「賣也要有結帳音效喔」）：
           那是「結帳」的聲音，不是「買東西」的聲音 —— 兩邊是同一個動作。
           -662 之前賣走的是 `menuClick`，而且在**按下去**就響（不管成不成交）。 */
      try{ SFX.unlock(); }catch(_){}
      /* ══ 杰羅改造（ver -866）══ 扣錢 → 擲骰：失敗＝白花錢（Ray 的規格，錢不退）；
         成功＝隨機 +15~50% 存進 progress、結帳音、列上與說明區都標出額外增益。 */
      if(tab==='jero'){
        if(!jeroReady(pick)) return;
        const id=pick.slice(5), cost=jeroCost(id);
        if(!inv.spendMoney(cost)) return;
        const jm=JM();
        if(Math.random() < (jm.failP==null ? 0.5 : jm.failP)){
          jeroMsg=i18nT('「……嘖，搞砸了。說好的，錢不退。」');
          try{ SFX.wrong(); }catch(_){}
        }else{
          const rng=jm.bonus||[0.15,0.50];
          const b=Math.round((rng[0]+Math.random()*(rng[1]-rng[0]))*100)/100;
          prog.setJeroMod(id, b);
          jeroMsg=i18nT('「哈！成了！這把比制式的還兇——拿去試試。」');
          checkoutSfx();
        }
        render();
        return;
      }
      /* ══ 強化（ver -701）══ ⚠ **先扣素材再扣錢**（同買的那一支）：
         少扣可以，不能發生「錢扣了等級沒升」。⚠ `can` 已經確認過夠了。 */
      if(tab==='mod'){
        if(!modReady(pick)) return;
        if(pick.indexOf('wmod:')===0){          // 副武器：只收錢
          const id=pick.slice(5), cost=wCost(id);
          if(!inv.spendMoney(cost)) return;
          prog.setWeaponMod(id, prog.weaponMod(id)+1);
        }else{                                  // 主武器的星：收素材＋錢
          const id=pick.indexOf('star:')===0 ? pick.slice(5) : pick;
          const r=modRecipe(id); if(!r) return;
          for(const k in (r.items||{})) inv.remove(k, r.items[k]);
          if(r.money) inv.spendMoney(r.money);
          prog.addStar(id);
        }
        checkoutSfx();
        render();
        return;
      }
      if(tab==='buy'){
        /* ══ 一次結帳（ver -496 購物車）══
           ⚠ **先扣店裡的貨再扣錢**（-405 的原則不變）：`take` 回傳「真的拿到幾個」——
             貨不夠永遠只會少賣，不會發生「錢扣了東西沒拿到」。
           付不出來理論上不會發生（「＋」那一刻就擋了），真發生就整車放回。 */
        const got={}; let sum=0;
        for(const id of Object.keys(cart)){
          const g=shopStock.take(stockKey, id, cart[id]);
          if(g>0){ got[id]=g; sum+=buyPrice(id)*g; }
        }
        if(!sum) return;
        if(!inv.spendMoney(sum)){
          for(const id in got) shopStock.give(stockKey, id, got[id]);
          return;
        }
        for(const id in got) inv.add(id, got[id]);
        cart={};
        checkoutSfx();
      }else{
        /* ══ 一次結帳（賣，ver -662）══
           ⚠ **先確認手上真的有**（`count`），再扣、再入袋 —— 同買的那一支
             「先扣貨再扣錢」的精神：少賣可以，不能發生「錢進來了東西沒少」。 */
        let sum=0;
        for(const id of Object.keys(cart)){
          const have=inv.count(id);
          const n=Math.min(cart[id], isFinite(have)?have:cart[id]);
          if(n<=0) continue;
          inv.remove(id, n); sum += inv.sellPrice(id)*n;
          /* ⚠ **賣給店家＝入庫**（Ray 指定：「除非玩家賣給他才會入庫再賣」）——
             武器店那三把各只有一支，賣掉之後想反悔就得靠這一條。
             ⚠ **永遠帶著的東西不入庫**（ver -661）：那一條是給「真的會變少」的東西
               用的，紋章賣了還在他身上，再堆進貨架等於憑空生出一堆。 */
          if(!inv.isAlways(id)) shopStock.give(stockKey, id, n);
        }
        if(!sum) return;
        inv.addMoney(sum);
        cart={};
        checkoutSfx();
        if(pick && inv.count(pick)<=0) pick=null;     // 賣光了就取消選取
      }
      render();
    });
    const talk=ov.querySelector('.shop-talk');
    if(talk) talk.addEventListener('click', e=>{ e.stopPropagation();
      try{ SFX.unlock(); SFX.menuClick(); }catch(_){}
      close();
      if(onTalk) onTalk();                    // 收商店 → 演對白 → 呼叫端負責開回來
    });
    const ch=ov.querySelector('.shop-challenge');
    if(ch) ch.addEventListener('click', e=>{ e.stopPropagation();
      try{ SFX.unlock(); SFX.menuClick(); }catch(_){}
      close();
      if(onChallenge) onChallenge(cfg.challenge);   // 收商店 → 開打 → 呼叫端負責收尾
    });
    ov.querySelector('.loot-ok').addEventListener('click', e=>{ e.stopPropagation();
      try{ SFX.unlock(); SFX.menuClick(); }catch(_){} close(); });
  };
  render();
  requestAnimationFrame(()=>ov.classList.add('on'));
  return close;
}

/* ══ 懸賞榜（ver -375）══
   賞金獵人公會的委託榜。**目前只有展示** —— 接單／完成／領賞還沒做（Ray 的稿到「登記」
   為止），所以這一頁沒有按鈕，只有一張清單與關閉。
   ⚠ 委託內容在 `config.bounties`，這裡只負責演（鐵律 1）。要加委託就加資料，不動這支。
   ⚠ 依 `city` 篩選：櫃台說了「各個城市的委託也會不同」，那句話得在資料上成立。 */
/* ══ 獵人兌換表（ver -859）══ 五食材各配一個獎勵，每天洗牌（種子＝dayNo）。
   配對只有這一支在算（鐵律 7）：資料在 config.huntExchange，這裡讀它＋日序算。 */
export function huntPairs(){
  const H=GAME_CONFIG.huntExchange||{foods:[],prizes:[]};
  const d=clock.dayNo(), P=H.prizes.length||1;
  return (H.foods||[]).map((f,i)=>({ food:f, prize:H.prizes[(d*3+i*7+1)%P] }));
}
/* ══ 瑪麗亞的廚房（ver -953，Ray：「食材做成道具，準備十道菜…材料都是一肉一菜一調味」）══
   ⚠⚠ **交易只有這一支**（鐵律 8）：廚房介面那顆「煮」與腳本的 `cook:` 那一拍都走它 ——
     扣食材與記「吃過了」是同一筆帳，兩邊各寫一次必然走鐘（一邊扣了沒記、一邊記了沒扣）。
   ⚠ **演出不在這裡**（`story.playCooking`）：這一支只管帳，回傳讓演出知道要不要放大字。
   回傳 { ok, first }：`first`＝這一道**第一次**煮成（加成只算一次，見 progress.addCooked）。 */
export function dishMats(id){
  const d=((GAME_CONFIG.cooking||{}).dishes||{})[id];
  return (d && d.mats) ? d.mats.slice() : [];
}
/* ⚠⚠ 守門問的是「**有沒有這道菜**」，不是「配方長度大於 0」（ver -1659 改）：
   舊寫法用 `m.length>0` 兼差當存在性檢查，而「跟平常一樣的」(`usual`) 就是
   **沒有配方**的合法菜（沒帶食材時的那一餐）—— 沿用舊寫法會把它判成煮不出來。
   ⚠ 打錯字的 id 照舊擋得住：`dishes[id]` 查不到就 false。 */
export function canCook(id){
  const d=((GAME_CONFIG.cooking||{}).dishes||{})[id];
  if(!d) return false;
  return dishMats(id).every(x=> inv.count(x)>0);   // 沒有 mats ＝不需要食材
}
/* ══⚠⚠ **現在有沒有任何一道「真的菜」煮得出來**（ver -1659）══
   `hidden` 的那幾道不算（`usual` 永遠煮得出來，算進去這一支就永遠回 true）。
   ⚠ 判定只有這一支（鐵律 7）：選單的 `gate`、劇情那一拍要不要開選單，都問它。 */
export function canCookAny(){
  const D=(GAME_CONFIG.cooking||{}).dishes||{};
  return Object.keys(D).some(id=> !D[id].hidden && canCook(id));
}
/* 回傳 `{ ok, first, gain }`。
   ⚠⚠ `gain` ＝**這一次體力上限真的多了多少**，用「吃之前 vs 吃之後」的差算出來
   （ver -1659）—— 不是去讀 `boon.hpMax`。因為金額現在不只一個來源
   （那一道自己的 40 ＋「這一輪第一餐」的 40，見 config.cooking.firstMeal），
   在這裡照著加一次就是**第二個計算式**，而它一定會與 `progress.bonus()` 走鐘
   （鐵律 7）。差值天生與加總點一致，日後 boon 表怎麼改都不必回來動它。 */
export function cookDish(id){
  if(!canCook(id)) return { ok:false, first:false, gain:0 };
  for(const m of dishMats(id)) inv.remove(m,1);
  const before = prog.playerMaxHp();
  const first  = prog.addCooked(id);
  return { ok:true, first, gain: prog.playerMaxHp() - before };
}
/* ══ 廚房的單子（ver -953，Ray：「十道菜名跟材料都列出來」）══
   走 `showExchange` 那一套版面（同一份 CSS，鐵律 8）。逐道列出**三樣材料**，
   ⚠ 材料的槽位（肉／菜／調味）問**道具自己**（`items.defs[x].food`）不在這裡判 ——
     配方只列 id，那一格的真相在道具上（鐵律 7）。
   ⚠ 已經吃過的照樣煮得出來（吃飯不必只吃一次），但**不再加上限** ——
     所以那一列標「已習得」，免得玩家以為刷得到。 */
const FOOD_SLOT={ meat:i18nT('肉'), veg:i18nT('菜'), season:i18nT('調味') };
export function showKitchen(opts){
  ensureCss();
  const o=opts||{};
  const D=(GAME_CONFIG.cooking||{}).dishes||{};
  const ov=document.createElement('div'); ov.id='lootSheet'; ov.classList.add('bag','bounty','kitchen');
  if(o.dock) ov.classList.add('dock-'+o.dock);
  document.body.appendChild(ov);
  const close=()=>{ ov.classList.remove('on');
    setTimeout(()=>{ if(ov.parentNode) ov.parentNode.removeChild(ov); }, 220);
    if(o.onClose){ const f=o.onClose; o.onClose=null; try{ f(); }catch(_){} } };
  const render=()=>{
    /* ══ 一列＝一道菜（ver -954，Ray 重排）══
         左：菜圖（**還沒習得的一律「？？？」**）／中：菜名一列、材料一列／右：按鈕
       ⚠ 按鈕**三態互斥**（Ray 指定）：
         · 已習得  金色、按不動 —— 加成只給一次，再煮沒有意義，做成可按只會騙人
         · 料理    材料齊 → 可按
         · 料理    材料不齊 → 灰階、按不動
       ⚠ 圖只有第一道有（其餘九道等美術）—— 沒有圖就算已習得也是「？？？」，
         那是**缺圖**不是缺解鎖，但兩者長一樣不會誤導（都還沒東西可看）。 */
    /* ⚠ `hidden` 的不列（ver -1659）：`usual`（跟平常一樣的）不是一道可以點的菜。 */
    const body=Object.keys(D).filter(id=>!D[id].hidden).map(id=>{
      const d=D[id], mats=dishMats(id);
      const done=prog.hasCooked(id), can=canCook(id);
      const pic=(done && d.ci) ? asset(d.ci) : null;
      const mhtml=mats.map(m=>{
        const def=inv.defOf(m)||{}, have=inv.count(m);
        const slot=FOOD_SLOT[def.food]||'';
        return '<span class="cook-mat'+(have>0?'':' lack')+'">'
             + (slot?'<i>'+slot+'</i>':'') + inv.nameOf(m)
             + '<b>'+(have>0?have:0)+'</b></span>';
      }).join('');
      const btn = done ? i18nT('<span class="cook-do done">已習得</span>')
                : can  ? i18nT('<button class="cook-do" type="button">料　理</button>')
                       : i18nT('<span class="cook-do lack">料　理</span>');
      return '<div class="loot-row cook-row" data-id="'+id+'">'
           + '<span class="cook-pic'+(pic?'':' unknown')+'"'
           +   (pic?' style="background-image:url(\''+pic+'\')"':'')+'>'+(pic?'':i18nT('？？？'))+'</span>'
           + '<span class="cook-body"><b class="cook-name">'+d.name+'</b>'
           +   '<span class="cook-mats">'+mhtml+'</span></span>'
           + btn
           + '</div>';
    }).join('');
    /* ══ `mustCook`（ver -956，Stage8 的料理那一拍）══ 這一次是**閘門**：
       Ray 要「開菜單畫面讓玩家點選可料理的東西」，所以挑一道煮了才往下演。
       ⚠⚠ **只有真的有得煮才收掉「關閉」**：一道都按不動時還把出口拿掉就是卡死
         —— 那比 §6.5.5「還不能做不要靠藏起鈕擋」更糟（這裡連鈕都沒有）。
         測試期間三樣食材是 `always:true`，所以正常情況一定有得煮。 */
    /* ⚠ ver -1659：問 `canCookAny()`（同一支，鐵律 7）—— 直接 `some(canCook)` 會把
       `usual` 算進去（它不需要食材，永遠 true），於是「關閉」鈕永遠被收掉＝卡死。 */
    const gate = !!o.mustCook && canCookAny();
    ov.innerHTML=i18nT('<div class="loot-panel"><div class="loot-title">瑪麗亞的廚房')
               + (o.info ? '<span class="shop-info">'+o.info+'</span>' : '')+'</div>'
               + '<div class="shop-desc">'
               + (gate ? i18nT('想吃哪一道？') : i18nT('帶食材來，我做給你們吃。一道菜是一份肉、一份菜、一份調味。'))
               + '</div>'
               + '<div class="loot-list">'+body+'</div>'
               + (gate ? '' : i18nT('<button class="loot-ok" type="button">關閉</button>'))+'</div>';
    ov.querySelectorAll('.cook-row').forEach(row=>{
      const b=row.querySelector('button.cook-do'); if(!b) return;   // ⚠ 只有真的可按的那一態是 <button>
      b.addEventListener('click', e=>{ e.stopPropagation();
        const id=row.dataset.id;
        const r=cookDish(id);
        if(!r.ok){ render(); return; }
        try{ SFX.unlock(); SFX.menuClick(); }catch(_){}
        /* ⚠ **先收單子再演**：演出蓋滿場景區，單子留著會壓在上面。
           收尾交給呼叫端（town）—— 它才知道演完要不要把店門的鈕擺回來。 */
        close();
        /* ⚠ `gain` ＝這一次上限真的多了多少（ver -1659）：大字要報它，
           不是報那一道的 `boon.hpMax`（第一餐會多一份，見 config.cooking.firstMeal）。 */
        if(o.onCook) o.onCook(id, r.first, r.gain);
      });
    });
    const okBtn=ov.querySelector('.loot-ok');
    if(okBtn) okBtn.addEventListener('click', e=>{ e.stopPropagation();
      try{ SFX.unlock(); SFX.menuClick(); }catch(_){} close(); });
  };
  render();
  requestAnimationFrame(()=>ov.classList.add('on'));
  return close;
}

export function showExchange(opts){
  ensureCss();
  const o=opts||{};
  const unit=(GAME_CONFIG.items&&GAME_CONFIG.items.moneyName)||'G';
  const prizeName=(p)=> p.id==='__money' ? (p.amount+' '+unit) : inv.nameOf(p.id);
  const ov=document.createElement('div'); ov.id='lootSheet'; ov.classList.add('bag','bounty');
  if(o.dock) ov.classList.add('dock-'+o.dock);
  document.body.appendChild(ov);
  const render=()=>{
    const pairs=huntPairs();
    const body=pairs.map((pr,i)=>{
      const have=inv.count(pr.food);
      const can=have>0;
      return '<div class="loot-row exch-row"'+(can?' data-i="'+i+'"':'')+'>'
           + '<span class="loot-name">'+inv.nameOf(pr.food)+'　→　'+prizeName(pr.prize)+'</span>'
           + i18nT('<span class="loot-n">持有 ')+(isFinite(have)?have:'∞')+'</span>'
           + (can ? i18nT('<button class="exch-do" type="button">交　換</button>')
                  : i18nT('<span class="mod-mat lack">未持有</span>'))
           + '</div>';
    }).join('');
    ov.innerHTML=i18nT('<div class="loot-panel"><div class="loot-title">獵人的兌換')
               + (o.info ? '<span class="shop-info">'+o.info+'</span>' : '')+'</div>'
               + i18nT('<div class="shop-desc">今天想收的獵物。帶來就換。（每天不同）</div>')
               + '<div class="loot-list">'+body+'</div>'
               + i18nT('<button class="loot-ok" type="button">關閉</button></div>');
    ov.querySelectorAll('.exch-row[data-i]').forEach(row=>{
      const b=row.querySelector('.exch-do'); if(!b) return;
      b.addEventListener('click', e=>{ e.stopPropagation();
        const pr=huntPairs()[+row.dataset.i]; if(!pr || inv.count(pr.food)<=0) return;
        inv.remove(pr.food,1);
        if(pr.prize.id==='__money') inv.addMoney(pr.prize.amount||0);
        else inv.add(pr.prize.id,1);
        try{ SFX.unlock(); if(asset('se_buy')) SFX.play(asset('se_buy'),sfxGain('se_buy')); else SFX.menuClick(); }catch(_){}
        render();
      });
    });
    ov.querySelector('.loot-ok').addEventListener('click', e=>{ e.stopPropagation();
      try{ SFX.unlock(); SFX.menuClick(); }catch(_){} close(); });
  };
  const close=()=>{ ov.classList.remove('on');
    setTimeout(()=>{ if(ov.parentNode) ov.parentNode.removeChild(ov); }, 220);
    if(o.onClose){ const f=o.onClose; o.onClose=null; try{ f(); }catch(_){} } };
  render();
  requestAnimationFrame(()=>ov.classList.add('on'));
  return close;
}

/* ══ 聖遺物販售（ver -2964，Ray 交稿）══ 公會櫃台：拿公會硬幣換一個封印盒，當場開封。
   規則全在 `config.relicBox`（鐵律 1）；這裡只演那張單子與「扣幣＋抽獎」。
   ⚠ 價錢只有 `relicPrice()` 一支在算（鐵律 7）：顯示與真的扣幣都問它。
   ⚠ 抽到的掛飾**不在這裡入袋**：交給 `opts.onOpen(id)`，由城鎮演完開盒再用 `showLoot` 發
     （`showLoot` 自己會 `inv.addMany`，那是唯一的入袋點 —— 這裡再加一次就是兩個）。 */
export function relicPrice(){
  const R=GAME_CONFIG.relicBox||{};
  return (R.firstFlag && !prog.hasFlag(R.firstFlag)) ? (R.firstPrice|0) : (R.price|0);
}
export function relicPool(){
  const R=GAME_CONFIG.relicBox||{}, defs=(GAME_CONFIG.items||{}).defs||{}, w=R.weight||{};
  const innate=new Set((((GAME_CONFIG.mainGun||{}).barrels)||[]).map(b=>b.charm).filter(Boolean));   // 槍上原本就掛著的不開（ver -2971；名單＝barrels[].charm，-2974）
  return Object.keys(defs).filter(k=>defs[k] && defs[k].cat==='charm' && !innate.has(k))
               .map(k=>({ id:k, w:(w[k]!=null ? +w[k] : 1) })).filter(x=>x.w>0);
}
function rollRelic(){
  const pool=relicPool(); if(!pool.length) return null;
  let r=Math.random()*pool.reduce((a,x)=>a+x.w,0);
  for(const x of pool){ r-=x.w; if(r<0) return x.id; }
  return pool[pool.length-1].id;
}
export function showRelicShop(opts){
  ensureCss();
  const o=opts||{}, R=GAME_CONFIG.relicBox||{};
  const coin=R.coin||'guild_coin';
  const ov=document.createElement('div'); ov.id='lootSheet'; ov.classList.add('bag','bounty');
  document.body.appendChild(ov);
  const close=(after)=>{ ov.classList.remove('on');
    setTimeout(()=>{ if(ov.parentNode) ov.parentNode.removeChild(ov); }, 220);
    if(o.onClose){ const f=o.onClose; o.onClose=null; if(!after) try{ f(); }catch(_){} } };
  const render=()=>{
    const have=inv.count(coin), price=relicPrice(), can=have>=price && price>0;
    const first=R.firstFlag && !prog.hasFlag(R.firstFlag);
    ov.innerHTML=i18nT('<div class="loot-panel"><div class="loot-title">聖遺物')
      + (o.info ? '<span class="shop-info">'+o.info+'</span>' : '')+'</div>'
      + i18nT('<div class="shop-desc">流出的次品，連著封印盒一起賣。開出來是什麼，公會也不知道。</div>')
      + '<div class="loot-list">'
      +   '<div class="loot-row"><span class="loot-name">'+inv.nameOf(coin)+'</span>'
      +     i18nT('<span class="loot-n">持有 ')+have+'</span></div>'
      +   '<div class="loot-row exch-row"><span class="loot-name">'+i18nT('封印盒')
      +     (first ? i18nT('（新登錄優惠）') : '')+'</span>'
      +     '<span class="loot-n">'+inv.nameOf(coin)+' ×'+price+'</span>'
      +     (can ? i18nT('<button class="exch-do" type="button">開　封</button>')
                 : i18nT('<span class="mod-mat lack">硬幣不足</span>'))
      +   '</div>'
      + '</div>'
      + i18nT('<button class="loot-ok" type="button">關閉</button></div>');
    const b=ov.querySelector('.exch-do');
    if(b) b.addEventListener('click', e=>{ e.stopPropagation();
      const p=relicPrice(); if(inv.count(coin)<p) return;
      const id=rollRelic(); if(!id) return;
      inv.remove(coin, p);
      if(R.firstFlag) prog.addFlags([R.firstFlag]);       // 誰插：第一次開封；沒有人拔
      try{ SFX.unlock(); if(asset('se_buy')) SFX.play(asset('se_buy'),sfxGain('se_buy')); else SFX.menuClick(); }catch(_){}
      const f=o.onOpen; close(true);
      if(f) f(id);
    });
    ov.querySelector('.loot-ok').addEventListener('click', e=>{ e.stopPropagation();
      try{ SFX.unlock(); SFX.menuClick(); }catch(_){} close(); });
  };
  render();
  requestAnimationFrame(()=>ov.classList.add('on'));
  return ()=>close();
}

export function showBounty(city, opts){
  ensureCss();
  const o=opts||{};
  const all=GAME_CONFIG.bounties||{};
  /* `need`／`until`（ver -2892）：這一筆什麼時候掛在榜上（黑船洛爾夫：擊沉前在帝都、擊沉後到領獎前在北泊）。 */
  const listed = b => (!b.need || prog.hasFlag(b.need)) && !(b.until && prog.hasFlag(b.until));
  const list=Object.keys(all).filter(k=> (!city || all[k].city===city) && listed(all[k])).map(k=>all[k]);
  const unit=(GAME_CONFIG.items&&GAME_CONFIG.items.moneyName)||'G';
  const ov=document.createElement('div'); ov.id='lootSheet'; ov.classList.add('bag','bounty');
  if(o.dock) ov.classList.add('dock-'+o.dock);
  document.body.appendChild(ov);
  const body = list.length
    ? list.map(b=>'<div class="loot-row bounty-row"><span class="loot-name">'+b.name+'</span>'
        + '<span class="loot-n">'+b.reward+unit+'</span>'
        + (b.desc?'<span class="loot-desc">'+b.desc+'</span>':'')+'</div>').join('')
    : i18nT('<div class="bag-empty">目前沒有委託。</div>');
  ov.innerHTML=i18nT('<div class="loot-panel"><div class="loot-title">懸賞榜')
             + (o.info ? '<span class="shop-info">'+o.info+'</span>' : '')+'</div>'
             + (o.dock ? '<i class="lt-exp">⤢</i>' : '')
             + '<div class="loot-list">'+body+'</div>'
             + i18nT('<button class="loot-ok" type="button">關閉</button></div>');
  const close=()=>{ ov.classList.remove('on');
    setTimeout(()=>{ if(ov.parentNode) ov.parentNode.removeChild(ov); }, 220);
    if(o.onClose){ const f=o.onClose; o.onClose=null; try{ f(); }catch(_){} } };
  ov.querySelector('.loot-ok').addEventListener('click', e=>{ e.stopPropagation();
    try{ SFX.unlock(); SFX.menuClick(); }catch(_){} close(); });
  /* 點標題 → 靠左停 ⇄ 全寬（同 showShop）。 */
  if(o.dock){
    const t=ov.querySelector('.loot-title'), ic=ov.querySelector('.lt-exp');
    if(t) t.addEventListener('click', e=>{ e.stopPropagation();
      try{ SFX.menuClick(); }catch(_){}
      const on=ov.classList.toggle('dock-'+o.dock);
      if(ic) ic.textContent = on ? '⤢' : '⤡'; });
  }
  requestAnimationFrame(()=>ov.classList.add('on'));
  return close;
}
