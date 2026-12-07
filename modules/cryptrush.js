/* ══ 墓穴突襲（gk_crypt 的主動攻擊，12-07 Ray 定案）══════════════════════════════
   Ray：「gk_crypt_ribs_br_cut 接上 A 用這個 一發動就清盤 RELOAD 直到外 72 才出數字盤 必 16 宮格
        播到最後 1F 沒清完 最後一格用程式跑破碎特效回到原 IDLE 畫面 給大傷害 期間沒有 ADM
        就是時限內點完 16 格解除」
   · 輪到主動攻擊（defense.scheduleAssault）⇒ 不出攻擊圈，改呼叫本模組的 start()。
   · 一發動：盤面清掉、顯示 RELOADING；敵窗整個被那支片蓋住（POV：穿過肋骨→開棺→乾屍走出→咬下）。
   · 片子播到 `boardAt` 秒（＝Ray cut 的第 57 格〔v2〕，海螺開棺原片第 72 格）才出盤：固定 16 宮格。
   · 期間沒有 A／D／M：攻擊圈不排、延時倒數停、點錯只記帳不出手（12-07 Ray「片尾就是時限」）。
   · 解除（兩種，都是畫面破碎 → 回到原本的戰場待機）：
       1. 時限內點完 16 格 ⇒ 那一瞬破碎；敵人不給傷害；有點錯的話**破碎時一次結算**點錯傷害。
       2. 片子播完還沒點完 ⇒ 停在最後一格破碎；基礎大傷（玩家最大 HP × hpPct）＋點錯傷害，
          並且**帶走當前夥伴**（強制換名單上的下一位；都被帶走就無夥伴）。
   · 數值在敵人卡的 `cryptRush:{ src, boardAt, hpPct }`（鐵律 1）。
   ⚠ 本模組不 import 其他戰鬥模組（CLAUDE.md §2）：盤面、傷害、換人都經 `setHooks` 由 combat 注入。 */
import { asset, sfxGain } from '../config.js';
import { state } from '../state.js';
import { SFX } from '../audio.js';

let hooks = { clearBoard:null, showBoard:null, restore:null, settle:null, shake:null, reloadOn:null, reloadOff:null };
let wrap = null, video = null, rafId = 0, boardShown = false, cfg = null, warmedSrc = '';
let wrongs = 0;
let keyCv = null;
let sfxFired = null;   // 這一次突襲已經放過的時間軸音效（索引）

export function setHooks(h){ hooks = { ...hooks, ...h }; }
export function active(){ return !!state.cryptRush; }

function se(key){ const p=asset(key); if(!p) return; try{ SFX.play(p, sfxGain(key)); }catch(_){} }
/* 爆碎音：玻璃窗碎裂（12-07 Ray「為什麼會有水聲」—— 原本疊的 se_shipcrush 是船難音、帶水花，拿掉）。
   這支沒登記在 ASSETS（劇情的破窗是 story.js 的 SE_FILES 在用），直接走路徑；warm() 時先解碼。 */
const BREAK_SE = 'resources/audio/se/se_windowbreak.m4a';
function playPath(p){ try{ SFX.play(p, sfxGain(p)); }catch(_){} }
/* 時間軸音效（12-07 Ray：被吸進去／石棺倒下／殭屍／龍吼／咬下）：卡上 `sfx:[[格, 鍵或路徑, 爆點秒]]`。
   「格」是**爆點**要落的那一格，所以實際起播＝格 − 爆點秒×fps（音檔開頭的空白不吃掉對位）。 */
const sfxSrc = k => (k && k.includes('/')) ? k : asset(k);
function sfxTick(f){
  const list = cfg.sfx; if(!list) return;
  const fps = cfg.fps || 24;
  for(let i=0;i<list.length;i++){
    if(sfxFired[i]) continue;
    const [at, key, peak] = list[i];
    if(f >= at - (peak||0)*fps){ sfxFired[i] = true; const p = sfxSrc(key); if(p) playPath(p); }
  }
}

/* 預先把片子抓下來（idempotent）：第一次發動時才抓的話，手機上開頭會黑一拍。 */
let warmEl = null;
export function warm(c){
  if(!c || !c.src || warmedSrc===c.src) return;
  warmedSrc = c.src;
  try{ SFX.preload([BREAK_SE, asset('se_glasscrack'), ...(c.sfx||[]).map(x=>sfxSrc(x[1]))]); }catch(_){}
  warmEl = document.createElement('video');
  warmEl.muted = true; warmEl.playsInline = true; warmEl.preload = 'auto'; warmEl.src = c.src;
  try{ warmEl.load(); }catch(_){}
}

export function start(c){
  if(state.cryptRush) return false;
  const top = document.getElementById('top'); if(!top || !c || !c.src) return false;
  cfg = c; wrongs = 0; boardShown = false; sfxFired = [];
  state.cryptRush = true;
  if(hooks.clearBoard) hooks.clearBoard();          // 清盤＋停延時＋收攻擊圈
  if(hooks.reloadOn) hooks.reloadOn();               // RELOADING 一直亮到出盤
  wrap = document.createElement('div');
  wrap.className = 'crypt-rush';
  video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.setAttribute('playsinline',''); video.preload = 'auto';
  video.src = c.src;
  wrap.appendChild(video);
  /* 片頭綠幕（12-07 Ray「綠幕沒去背」）：守墓者朝鏡頭飛來那 keyUntil 格是綠底 ⇒ 即時去背畫進 canvas，
     底下露出戰鬥背景（#top 自己的背景圖）；立繪先藏起來（片子裡飛來的就是牠）。 */
  if(c.keyUntil){ keyCv = document.createElement('canvas'); keyCv.className='crypt-key'; wrap.appendChild(keyCv); wrap.classList.add('keying'); }
  top.classList.add('crypt-hide');
  top.appendChild(wrap);
  video.addEventListener('ended', onEnded);
  video.addEventListener('error', ()=>{ if(state.cryptRush) finish(false); });
  const p = video.play(); if(p && p.catch) p.catch(()=>{ /* 自動播放被擋：仍照時間軸走 */ });
  tick();
  return true;
}

/* 綠幕去背：綠色超出紅藍的量決定透明度，邊緣再壓綠（despill）。canvas 照 object-fit:cover 取景。 */
function drawKeyed(){
  if(!keyCv || !video || video.readyState < 2) return;
  const W = wrap.clientWidth, H = wrap.clientHeight, k = Math.min(1.5, window.devicePixelRatio||1);
  const cw = Math.max(1, Math.round(W*k)), ch = Math.max(1, Math.round(H*k));
  if(keyCv.width!==cw || keyCv.height!==ch){ keyCv.width=cw; keyCv.height=ch; }
  const g = keyCv.getContext('2d', { willReadFrequently:true });
  const vw = video.videoWidth||1280, vh = video.videoHeight||720, sc = Math.max(cw/vw, ch/vh);
  g.clearRect(0,0,cw,ch);
  g.drawImage(video, (cw-vw*sc)/2, (ch-vh*sc)/2, vw*sc, vh*sc);
  const im = g.getImageData(0,0,cw,ch), d = im.data;
  for(let i=0;i<d.length;i+=4){
    const r=d[i], gg=d[i+1], b=d[i+2], m = r>b ? r : b, e = gg - m;
    if(e > 30){
      const a = e >= 90 ? 0 : 1 - (e-30)/60;
      d[i+3] = Math.round(255*a);
      d[i+1] = m;                         // despill：邊緣的綠壓回紅藍的高點
    }else if(e > 0) d[i+1] = m + (e>>1);
  }
  g.putImageData(im,0,0);
}

function tick(){
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(()=>{
    if(!state.cryptRush || !video) return;
    if(state.over){ abort(); return; }
    if(state.enemyHp<=0){ finish(null); return; }   // BR 中把敵人打死：直接破碎收掉，不結算傷害
    const fps = cfg.fps || 24, f = video.currentTime*fps;
    sfxTick(f);
    if(keyCv){ if(f < cfg.keyUntil) drawKeyed(); else { keyCv.remove(); keyCv=null; if(wrap) wrap.classList.remove('keying'); } }
    /* 咬下那一格就碎（12-07 Ray「咬的那一幀就碎不要停頓」）：endFrame 就是時限，不等片子播完 */
    if(cfg.endFrame && f >= cfg.endFrame){ finish(false); return; }
    if(!boardShown && video.currentTime >= (cfg.boardAt||0)){
      boardShown = true;
      if(hooks.reloadOff) hooks.reloadOff();
      if(hooks.showBoard) hooks.showBoard();          // 16 宮格
    }
    tick();
  });
}

/* combat.tap 在 cryptRush 期間把點擊交給這裡。 */
export function tap(num, cell){
  if(!state.cryptRush || !boardShown || cracking) return;
  if(num===state.expect){
    cell.classList.add('done');
    if(hooks.hitCell) hooks.hitCell(cell);
    state.expect++;
    if(state.expect > state.N) finish(true);
  }else if(!cell.classList.contains('done')){
    wrongs++;
    state.boardClean = false; state.wrongTaps++;
    cell.classList.add('wrong'); setTimeout(()=>cell.classList.remove('wrong'),300);
    SFX.wrong();
  }
}


/* ══ 落彈點跟著屍體走（12-07 Ray：「落彈點也要跟著有屍的範圍飛 只有前面幾幀比較細 後面範圍就可以抓大」）══
   逐格量的屍體範圍（片子的比例座標 x0,y0,x1,y1；cut 片的格號，12-07 已對位到 v2），中間線性內插。
   前段屍體小、在走廊深處 ⇒ 範圍窄；越走越近範圍越大，咬下那段整個畫面都是。 */
const AIM = [
  [57,  [0.30,0.40,0.70,0.75]],
  [74, [0.36,0.38,0.64,0.75]],
  [107, [0.46,0.38,0.58,0.75]],
  [124, [0.50,0.42,0.62,0.78]],
  [142, [0.46,0.35,0.60,0.75]],
  [162, [0.49,0.38,0.62,0.78]],
  [182, [0.42,0.38,0.56,0.82]],
  [202, [0.46,0.38,0.60,0.82]],
  [222, [0.44,0.33,0.60,0.90]],
  [242, [0.42,0.25,0.60,0.92]],
  [262, [0.36,0.10,0.60,1.00]],
  [282, [0.05,0.05,0.80,0.95]],
  [292, [0.05,0.10,0.95,0.90]],
];
function aimBox(f){
  if(f<=AIM[0][0]) return AIM[0][1];
  for(let i=1;i<AIM.length;i++){ if(f<=AIM[i][0]){ const [fa,a]=AIM[i-1], [fb,b]=AIM[i], k=(f-fa)/(fb-fa); return a.map((v,j)=>v+(b[j]-v)*k); } }
  return AIM[AIM.length-1][1];
}
/* 回傳 #top 座標的落點；不在突襲中回 null（呼叫端照舊走敵人身上那一套）。 */
export function aim(W, H){
  if(!state.cryptRush || !video) return null;
  const fps = (cfg && cfg.fps) || 24;
  const b = aimBox(video.currentTime*fps);
  const vw=video.videoWidth||1280, vh=video.videoHeight||720, s=Math.max(W/vw, H/vh), ox=(W-vw*s)/2, oy=(H-vh*s)/2;
  const r=()=>(Math.random()+Math.random())/2;   // 偏中間
  let x = ox + (b[0]+(b[2]-b[0])*r())*vw*s, y = oy + (b[1]+(b[3]-b[1])*r())*vh*s;
  x=Math.max(4,Math.min(W-4,x)); y=Math.max(4,Math.min(H-4,y));
  return { x, y };
}

function onEnded(){ if(state.cryptRush) finish(false); }

/* ══ 解除＝先龜裂停格、再爆碎（12-07 Ray：「換個方法 先讓畫面龜裂停格 再爆裂」）══
   咬下那一格：片子停住（pause 就是停格），從咬點長出放射狀裂紋＋幾圈環狀裂紋 → 停 CRACK_HOLD_MS
   → 整格沿著**同一組裂紋**碎開飛走，底下回到戰場待機。結算（傷害／帶走夥伴）與盤面還原落在爆碎那一刻。
   停格期間 cryptRush 照舊為真（攻擊圈照樣延後），點擊不收（cracking）。 */
const CRACK_HOLD_MS = 600;
let cracking = false, holdTimer = 0, crackGeo = null;

function finish(cleared){
  if(!state.cryptRush || cracking) return;
  cancelAnimationFrame(rafId);
  try{ video.pause(); }catch(_){}
  if(keyCv){ keyCv.remove(); keyCv=null; if(wrap) wrap.classList.remove('keying'); }
  cracking = true;
  crackGeo = crack(wrap);
  holdTimer = setTimeout(()=>{
    holdTimer = 0; cracking = false;
    const w = wrap, v = video, geo = crackGeo;
    wrap = null; video = null; crackGeo = null;
    state.cryptRush = false;
    { const t=document.getElementById('top'); if(t) t.classList.remove('crypt-hide'); }
    if(hooks.reloadOff) hooks.reloadOff();
    shatter(w, v, geo);
    if(cleared!==null && hooks.settle) hooks.settle({ cleared, wrongs, hpPct: cfg.hpPct ?? 0.3 });
    if(hooks.restore) hooks.restore(cleared);
  }, CRACK_HOLD_MS);
}

/* 戰鬥中途結束（勝負／退出）：不演，直接收。 */
export function abort(){
  cancelAnimationFrame(rafId);
  if(holdTimer){ clearTimeout(holdTimer); holdTimer = 0; }
  cracking = false; crackGeo = null;
  if(video){ try{ video.pause(); }catch(_){} }
  if(wrap) wrap.remove();
  wrap = null; video = null; keyCv = null;
  { const t=document.getElementById('top'); if(t) t.classList.remove('crypt-hide'); }
  if(state.cryptRush){ state.cryptRush = false; if(hooks.reloadOff) hooks.reloadOff(); }
  document.querySelectorAll('#top > .crypt-shards').forEach(e=>e.remove());
}

/* 裂紋幾何：咬點為中心的極座標格（K 條放射線 × 幾圈環），點位帶抖動。
   龜裂畫的是這組格線，爆碎切的也是這組格 —— 碎片正好沿著看得到的裂紋分開。 */
function crackGrid(W, H){
  const cx = W*(0.42+Math.random()*0.16), cy = H*(0.40+Math.random()*0.18);
  const D = Math.hypot(W, H), K = 11;
  const ang = []; for(let k=0;k<K;k++) ang.push((k+0.5+(Math.random()-0.5)*0.55)/K*Math.PI*2);
  const RING = [0, 0.06, 0.15, 0.29, 0.5, 1.6];
  const P = RING.map((r,j)=>ang.map(a=>{
    if(j===0) return [cx, cy];
    const rr = r*D*(j===RING.length-1 ? 1 : (0.8+Math.random()*0.4)), aa = a + (j<RING.length-1 ? (Math.random()-0.5)*0.18 : 0);
    return [cx + Math.cos(aa)*rr, cy + Math.sin(aa)*rr];
  }));
  return { W, H, cx, cy, K, P };
}

/* 龜裂：在停住的那一格上畫裂紋，從咬點一口氣長出去（90ms），然後停著。 */
function crack(w){
  if(!w) return null;
  const W = w.clientWidth, H = w.clientHeight; if(!W || !H) return null;
  const geo = crackGrid(W, H), { K, P, cx, cy } = geo;
  const k = Math.min(2, window.devicePixelRatio||1);
  const cv = document.createElement('canvas'); cv.className = 'crypt-crack';
  cv.width = Math.round(W*k); cv.height = Math.round(H*k);
  const g = cv.getContext('2d'); g.scale(k,k); g.lineJoin = 'round'; g.lineCap = 'round';
  const jag = (a, b, n)=>{   // 一段裂紋：折成 n 小段，每段側偏一點
    const out=[a]; const dx=b[0]-a[0], dy=b[1]-a[1], L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L;
    for(let i=1;i<n;i++){ const t=i/n, o=(Math.random()-0.5)*Math.min(14, L*0.08); out.push([a[0]+dx*t+nx*o, a[1]+dy*t+ny*o]); }
    out.push(b); return out;
  };
  const paths = [];
  for(let kk=0;kk<K;kk++) for(let j=0;j<P.length-1;j++) paths.push({ pts: jag(P[j][kk], P[j+1][kk], 4), w: 2.2 - j*0.25 });
  for(let j=1;j<P.length-1;j++) for(let kk=0;kk<K;kk++){
    if(Math.random() < 0.25 + j*0.08) continue;          // 外圈的環裂比較零散
    paths.push({ pts: jag(P[j][kk], P[j][(kk+1)%K], 3), w: 1.5 });
  }
  const stroke = (col, add)=>{ g.strokeStyle = col; for(const p of paths){ g.lineWidth = Math.max(0.6, p.w + add); g.beginPath(); g.moveTo(p.pts[0][0], p.pts[0][1]); for(let i=1;i<p.pts.length;i++) g.lineTo(p.pts[i][0], p.pts[i][1]); g.stroke(); } };
  stroke('rgba(0,0,0,.55)', 2.2);              // 裂縫的暗面
  stroke('rgba(255,255,255,.92)', 0);          // 裂縫的反光
  /* 咬點：一小塊碎成粉的白 */
  const rg = g.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(W,H)*0.05);
  rg.addColorStop(0,'rgba(255,255,255,.85)'); rg.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0,0,W,H);
  w.appendChild(cv);
  const R = Math.hypot(Math.max(cx, W-cx), Math.max(cy, H-cy)) + 20;
  cv.animate([{ clipPath:`circle(0px at ${cx}px ${cy}px)` }, { clipPath:`circle(${R}px at ${cx}px ${cy}px)` }], { duration:90, easing:'cubic-bezier(.2,.7,.3,1)' });
  /* 裂開那一下整格頓一下（只動這一層，不是受擊震） */
  w.animate([{ transform:'scale(1)' }, { transform:'scale(1.025) translate(-3px,2px)', offset:0.3 }, { transform:'scale(1.012)' }], { duration:140, easing:'ease-out', fill:'forwards' });
  se('se_glasscrack');
  geo.cv = cv;
  return geo;
}

/* ══ 爆碎 ══ 停格那一張（含裂紋）沿裂紋切塊，由咬點向外炸開、翻轉、落下、淡出；碎片底下就是原本的戰場待機。 */
function shatter(w, v, geo){
  const top = document.getElementById('top');
  if(!w || !top){ if(w) w.remove(); return; }
  const W = top.clientWidth, H = top.clientHeight;
  let url = '';
  try{
    const cv = document.createElement('canvas'); cv.width = Math.max(1,Math.round(W)); cv.height = Math.max(1,Math.round(H));
    const g = cv.getContext('2d');
    const vw = v.videoWidth||1280, vh = v.videoHeight||720;
    const s = Math.max(W/vw, H/vh), dw = vw*s, dh = vh*s;      // 與 object-fit:cover 同一個取景
    g.drawImage(v, (W-dw)/2, (H-dh)/2, dw, dh);
    if(geo && geo.cv) g.drawImage(geo.cv, 0, 0, W, H);
    url = cv.toDataURL('image/jpeg', 0.85);
  }catch(_){}
  w.remove();
  if(!url) return;
  playPath(BREAK_SE);
  if(!geo || geo.W!==W || geo.H!==H) geo = crackGrid(W, H);
  const { K, P, cx, cy } = geo, D = Math.hypot(W, H);
  const box = document.createElement('div');
  box.className = 'crypt-shards';
  top.appendChild(box);
  const pct = p => (p[0]/W*100).toFixed(2)+'% '+(p[1]/H*100).toFixed(2)+'%';
  let longest = 0;
  for(let j=0;j<P.length-1;j++) for(let kk=0;kk<K;kk++){
    const k2 = (kk+1)%K;
    const poly = j===0 ? [P[0][0], P[1][kk], P[1][k2]] : [P[j][kk], P[j+1][kk], P[j+1][k2], P[j][k2]];
    const parts = (j>=2) ? [[poly[0],poly[1],poly[2]],[poly[0],poly[2],poly[3]]] : [poly];   // 外圈大塊再對切一刀
    for(const t of parts){
      const mx = t.reduce((a,p)=>a+p[0],0)/t.length, my = t.reduce((a,p)=>a+p[1],0)/t.length;
      const el = document.createElement('div');
      el.className = 'crypt-shard';
      el.style.backgroundImage = `url(${url})`;
      el.style.clipPath = `polygon(${t.map(pct).join(',')})`;
      el.style.transformOrigin = `${(mx/W*100).toFixed(1)}% ${(my/H*100).toFixed(1)}%`;
      box.appendChild(el);
      const dx=(mx-cx)/D, dy=(my-cy)/D, dist=Math.hypot(dx,dy)||0.01, near=Math.max(0, 1-dist/0.5);
      /* 停格之後一口氣炸開：0~12% 猛力噴出（越靠咬點越猛、朝鏡頭衝），之後減速翻轉落下 */
      const push = 0.45 + Math.random()*0.4 + near*0.45;
      const tx = dx/dist*push*W, ty = dy/dist*push*H*0.7 + H*(0.55+Math.random()*0.6);
      const tz = 200 + near*420 + Math.random()*120;
      const rot = (Math.random()-0.5)*360, rx=(Math.random()-0.5)*240, ry=(Math.random()-0.5)*200;
      const delay = dist*60, dur = 950 + Math.random()*400;
      longest = Math.max(longest, delay+dur);
      el.animate([
        { transform:'translate3d(0,0,0) rotate(0)', opacity:1, filter:'brightness(1.6)' },
        { transform:`translate3d(${tx*0.42}px,${(ty-H*0.55)*0.42}px,${tz}px) rotateX(${rx*0.35}deg) rotateY(${ry*0.35}deg) rotate(${rot*0.35}deg)`, opacity:1, filter:'brightness(1.15)', offset:0.12, easing:'cubic-bezier(.2,.6,.4,1)' },
        { transform:`translate3d(${tx}px,${ty}px,${tz*0.6}px) rotateX(${rx}deg) rotateY(${ry}deg) rotate(${rot}deg) scale(.85)`, opacity:0, filter:'brightness(.7)' },
      ], { duration:dur, delay, easing:'cubic-bezier(.35,.0,.75,1)', fill:'forwards' });
    }
  }
  box.animate([
    { transform:'scale(1.012) translate(0,0)' },
    { transform:'scale(1.07) translate(-6px,4px)', offset:0.18 },
    { transform:'scale(1.03) translate(7px,-5px)', offset:0.4 },
    { transform:'scale(1.01) translate(-3px,2px)', offset:0.65 },
    { transform:'scale(1) translate(0,0)' },
  ], { duration:260, easing:'ease-out' });
  setTimeout(()=>box.remove(), longest + 80);
}
