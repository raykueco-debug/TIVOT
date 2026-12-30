# 仿實戰（中等玩家）Boss 戰錄影場景 —— A.L. 2026-12-30：「模擬真實玩家手速 每個搭配不同伙伴及副武器 中等玩家 會被打到」
#   PROMO_SEED＝亂數種子（人的手速與遊戲的 Math.random 都吃它）。先用 PROMO_NOSHOT=1 試打幾個種子挑一場，再正式錄。
#   ⚠ 只改這個瀏覽器記憶體裡的戰鬥卡，不動 config。
import os, json
SEED = int(os.environ.get('PROMO_SEED', '1'))

# 中等玩家：
#   · 找下一格要時間：平均約 0.5 秒，格子越多、離得越遠越久；偶爾愣住 0.8～1.3 秒。
#   · 點錯：約 4%，點到旁邊那格，錯完停一下。
#   · 光圈：看到有反應時間；紅圈約兩成五、橘圈三成五、黃圈兩成，剩下兩成沒點到（被打）。
#   · 被打到會慌 0.3～0.6 秒；破防滿了不會馬上按；血少才想到用搭檔。
HUMAN_BOT = r"""
(i)=>{
  const P = window.__promo, S = P.S, out = [];
  if(i===0) P.reseed(P.seed);
  const R = P.rnd, sec = s => Math.round(s*60), rr = (a,b)=>a+R()*(b-a);
  const tapEl = (el, j) => { const c = P.center(el), r = el.getBoundingClientRect(), k = j||0.22;
    P.last = {x:c.x+(R()+R()-1)*r.width*k, y:c.y+(R()+R()-1)*r.height*k}; return P.last; };
  if(i < 30) return out;
  // 敵人不見的守門：每半秒看一次畫面上有沒有敵人（錄壞的話挑種子時就看得到）
  if(i%30===0 && S.enemyHp>0 && !S.cryptRush){ const v=[...document.querySelectorAll('#top .en-idle, #enemyGroup img, #enemyImg')].some(e=>getComputedStyle(e).visibility!=='hidden' && e.getAttribute('src') && e.offsetWidth); if(!v) P.gone=(P.gone||0)+1; }
  // 紀錄（挑種子與剪接用）
  if(P.hp0!=null && P.hp0-S.playerHp > 3.5) {   // 夢魘化自己抽的血不算被打
    P.log.push([i,'hit',Math.round(P.hp0-S.playerHp),Math.round(S.playerHp)]); P.nextTap = Math.max(P.nextTap||0, i+sec(rr(.3,.6))); }
  P.hp0 = S.playerHp;
  for(const k of ['saintMode','niMode','coopMode','dualWield','cryptRush']) if(!!S[k] !== !!P['w_'+k]){ P['w_'+k] = !!S[k]; P.log.push([i,k,S[k]?1:0]); }
  if(S.over || S.enemyHp<=0 && P.deadAt){ if(P.overAt==null && S.over){ P.overAt = i; P.log.push([i,'over',S.enemyHp<=0?'win':'lose',Math.round(S.playerHp)]); } }
  if(S.over){ if(i - P.overAt > P.tail) out.push({stop:1}); return out; }

  // 光圈：每一顆出現時就決定打算在哪個時機點
  for(const th of S.threats){
    if(th.__plan==null){ const d=R(); th.__plan = d<.25 ? rr(.03,.115) : d<.60 ? rr(.13,.34) : d<.80 ? rr(.36,.55) : -1; }
    if(th.__hit || th.__plan<0) continue;
    const ratio = (S.CHARGE_SECONDS - (Date.now()-th.t0)/1000) / S.CHARGE_SECONDS;
    if(ratio <= th.__plan && ratio > 0 && !S.cutinPlaying && i >= (P.handAt||0)){
      th.__hit = 1; P.handAt = i + sec(.12); P.nextTap = Math.max(P.nextTap||0, i + sec(rr(.28,.5)));   // 手移過去再移回來
      out.push(tapEl(th.el, .15)); return out; }
  }
  if(S.cutinPlaying || S.transitioning){ P.idle = i; return out; }
  if(P.idle!=null){ P.nextTap = Math.max(P.nextTap||0, i + sec(rr(.35,.7))); P.idle = null; P.expAt = null; }   // 演出收掉、新盤出來：先看一眼

  // 破防窗口：點敵人身上的瞄準點
  if(S.dualWield){
    if(i < (P.aimTap||0)) return out;
    const weak = document.querySelector('.braim.weak:not(.hit)');
    if(weak && !weak.__seen) weak.__seen = R()<.6 ? 1 : 2;
    const aims = [...document.querySelectorAll('#brAim .braim:not(.hit)')];
    const el = (weak && weak.__seen===1) ? weak : aims[Math.floor(R()*aims.length)];
    if(el){ out.push(tapEl(el,.12)); P.aimTap = i + sec(rr(.17,.33)); }
    return out;
  }
  // 破防滿了：過一下才發現、按下去
  if(S.energy >= 100 && !S.saintMode && !S.niMode && !S.coopMode && !S.cryptRush && S.enemyHp>0){
    if(P.dualAt==null) P.dualAt = i + sec(rr(.8,2.2));
    if(i >= P.dualAt && !S.threats.some(t=>!t.__hit)){ P.dualAt = null; const c = document.getElementById('energyClasp'); P.weapon.activateDual(); P.nextTap = i+sec(.4); return out; }
  }
  // 搭檔：血掉到一定程度（或打到後段）才用
  const low = S.playerHp < S.playerMax*P.saintHp || S.enemyHp < S.enemyMax*P.saintFoe;
  if(low && S.enemyHp>0 && !S.saintUsedThisBattle && !S.saintMode && !S.niMode && !S.dualWield && !S.cryptRush && !S.threats.length){
    if(P.siAt==null) P.siAt = i + sec(rr(.5,1.2));
    if(i >= P.siAt){ P.siAt = null; P.saint.activateSaint('right'); P.log.push([i,'install']); P.nextTap=i+sec(.5); return out; }
  }
  if(P.activeHp && S.playerHp < S.playerMax*P.activeHp && S.saintUsedThisBattle && !S.saintMode && !S.niMode && !S.coopMode && !S.partnerActiveUsed && !S.cryptRush && S.enemyHp>0 && !S.threats.length){
    if(P.actAt==null) P.actAt = i + sec(rr(.4,1));
    if(i >= P.actAt){ P.actAt = i + 600; if(P.partner.tryActive('board')) P.log.push([i,'active']); P.nextTap=i+sec(.5); return out; }
  }

  // 盤面：照順序找數字
  const cells = [...document.querySelectorAll('#grid .cell')];
  const cell = cells.find(e => e.textContent.trim() === String(S.expect) && !e.classList.contains('done'));
  if(!cell) return out;
  if(P.expAt !== S.expect){
    P.expAt = S.expect;
    const c = P.center(cell), d = P.last ? Math.hypot(c.x-P.last.x, c.y-P.last.y) : 150;
    let g = .20 + cells.length*.008 + d*.00045 + (-Math.log(1-R()*.97))*.13;      // 右偏的反應時間
    if(S.saintMode || S.niMode) g *= .82;                                            // 爆發中會拼一點
    if(R() < .05) g += rr(.45,.85);                                                 // 突然找不到
    P.nextTap = Math.max(P.nextTap||0, i + sec(g));
    P.wrong = R() < .04;
  }
  if(i < P.nextTap || i < (P.handAt||0)) return out;
  if(P.wrong){                                                                       // 點到隔壁
    P.wrong = false; const c = P.center(cell);
    const nb = cells.filter(e=>e!==cell && !e.classList.contains('done')).sort((a,b)=>{ const A=P.center(a),B=P.center(b); return Math.hypot(A.x-c.x,A.y-c.y)-Math.hypot(B.x-c.x,B.y-c.y); })[0];
    if(nb){ P.log.push([i,'wrong']); out.push(tapEl(nb)); P.nextTap = i + sec(rr(.45,.8)); return out; }
  }
  out.push(tapEl(cell)); P.nextTap = i + sec(.5);
  return out;
}
"""

def boss(src, partner, weapon, bgm=None, bg=None, partners=None, saintHp=.45, saintFoe=.35, activeHp=.4, look=''):
    over = {'story': 1, 'sessionEnd': True, 'session': 'promo_human', 'partner': partner, 'talk': None}
    if bgm: over['bgm'] = bgm
    if bg: over['bg'] = bg
    over['partners'] = partners
    return {'setup': r"""
      const C = P.cfgMod.GAME_CONFIG, inv = await import('./script/inventory.js'), load = await import('./script/loadout.js');
      C.battles.promo_human = Object.assign({}, C.battles['__SRC__'], __OVER__);
      const W = '__WPN__'; if(!inv.hasWeapon(W)) inv.add(W, 1);
      const cat = C.weapons[W].cat; load.setOrder([cat, ...load.allCats().filter(c=>c!==cat)]); load.setPick(cat, W);
      P.seed = __SEED__; P.log = []; P.tail = 60*7; P.saintHp=__SH__; P.saintFoe=__SF__; P.activeHp=__AH__;
      const mul = a => () => { a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
      P.reseed = s => { P.rnd = mul(s*7919+13); Math.random = mul(s*104729+7); };
      P.start = () => { P.combat.startScriptBattle('promo_human', {story:true}); };
      // 先開一次把這一場的圖、動檔、CI 都載好，正式錄的時候再從頭開一次（虛擬時間不等網路）
      P.start(); await P.boardReady();
      for(let t=0; t<200; t++){ const k=P.saint.ciWarmState(), s=JSON.stringify(k); if(t>60 && !/pend/.test(s)) break; await P.sleep(100); }
      await P.sleep(3000);
      // 重開一次：即時跑 0.5 秒讓待機動檔掛上去再開錄（虛擬時間裡掛不上，敵人會整場不見）
      P.combat.goHome(null, {noBgm:true}); await P.sleep(3500);
      P.start(); await P.sleep(500);
      console.error('[human] '+[P.S.currentEnemyKey, P.S.pickedPartner, P.S.equippedWeapon, 'foe '+P.S.enemyMax].join(' '));
    """.replace('__SRC__', src).replace('__OVER__', json.dumps(over)).replace('__WPN__', weapon).replace('__SEED__', str(SEED))
       .replace('__SH__', str(saintHp)).replace('__SF__', str(saintFoe)).replace('__AH__', str(activeHp)),
      'settle': 0, 'bot': HUMAN_BOT, 'secs': 170}

DUMP = "JSON.stringify({gone:window.__promo.gone||0, log:window.__promo.log, hp:window.__promo.S.playerHp, foe:window.__promo.S.enemyHp, max:window.__promo.S.enemyMax, wrong:window.__promo.S.wrongTaps, hits:window.__promo.S.hitsTaken, perfect:window.__promo.S.perfectCounters})"

SCENES = {
  'hp_claws':  boss('np_test_claws', 'nouvelle', 'MG_Squall', bgm='bgm_crimson'),       # 紫黑之爪 × 諾薇兒 × 絞肉機
  'hp_altar':  boss('np_test_boss', 'anya', 'Shotgun_Dragon'),                           # 背負祭壇者 × 安雅 × 龍息
  'hp_deer':   boss('sf_deer_nightmare', 'sorana', 'Rifle_Shahin'),                      # 變異樹靈鹿主 × 索菈娜 × 遊隼
  'hp_throne': boss('bl_throne', 'cecilie', 'Shotgun_Blast'),                            # 王座徘徊者 × 賽西莉 × 鐵拳
  'hp_tomb':   boss('tomb_low_final', 'sorana', 'Sniper_Falcon', partners=['sorana','anya']),   # 墓主（伊甸古墓）× 索菈娜 × 嗜心者；墓穴突襲沒解掉會換安雅
}
