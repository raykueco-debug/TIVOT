/* ══ 棺封（守墓者・聖印失效 大絕命中，12-05 Ray 定案）══════════════════════
   Ray：「攻擊命中會被棺直著擋掉一排數字，要點五次才會打碎露出下面的數字，點棺不扣D」
        「直著擋掉一排」＝一整欄（12-05 確認）。
        「碎要爆碎 落下帶揚塵 震動 被遮的字不亮提示框 點擊一樣有槍響與子彈飛行音
          落下用槍棺撞頂音 碎掉用碎瓦音」（12-05）
   · A（主動攻擊圈，含門檻波）**命中**（不是格擋；12-06 起不限大絕）⇒ 一具石棺從上方砸下、直立蓋住盤面一整欄（揚塵＋震動），
     那一欄的格子點不到、也**不亮提示框**（被蓋的格子整格藏起來，`.coffined`）。
   · 點棺：槍響＋子彈飛行音＋彈殼（同普攻那一套，由 combat 注入 `onTap`）；
     第 1~4 下換成同一組裂痕的第 1~4 階（一具棺開場隨機挑一組）；第 5 下爆碎 ——
     碎裂由程式演（碎塊炸開＋碎屑＋揚塵＋震動＋碎瓦音），美術不交碎裂格（Ray 定案）。
   · 點棺不算點錯；延時倒數照走、不重設（12-05 Ray「點棺不減 D 值」）。
   · 數值與開關在敵人卡的 `coffinSeal:{ taps:5 }`（鐵律 1）；沒寫＝這隻怪沒有棺封。
   素材：resources/fx/gk_coffin/（gk_coffin_intact_1~3、gk_coffin_s{1~6}_{1~4}，同一個畫布 260×455）。
   ⚠ 盤面重建（換盤／聖徒化／惡夢化）、戰鬥結束一律 `clearAll()`（combat 的 buildGrid／stopAll 叫）。
   ⚠ 本模組不 import 其他戰鬥模組（CLAUDE.md §2）：槍響、震動都經 `setHooks` 由 combat 注入。 */
import { GAME_CONFIG, assetVer, asset, sfxGain } from '../config.js';
import { state } from '../state.js';
import { SFX } from '../audio.js';

const DIR = 'resources/fx/gk_coffin/';
const SETS = 6, STAGES = 4, INTACT = 3;
const IMG_W = 260;
/* 九宮切片（圖內像素）：太陽紋與上緣線腳在上片、下緣線腳在下片、左右線腳在側片 ——
   直排比圖高很多，只拉伸中段素石面，太陽紋與框角不變形。 */
const SLICE = { t:255, b:80, l:34, r:34 };
/* 落下的時間軸（12-05 Ray「一射棺就蓋下來」）：命中那一刻就從上方砸下，DROP_MS 落地。
   撞頂音（se_kerberos_pop）的撞擊峰值在 1002ms ⇒ 從 POP_PEAK−DROP_MS 那一秒起播，峰值正好落在落地那一格。 */
const DROP_MS = 260, POP_PEAK = 1.002;
/* 碎片（12-05 Ray「棺的碎片要有厚度」→「改用真 3D」）：每一片是一塊三角柱，在一張 canvas 上用透視投影畫 ——
   正面貼棺的圖、背面與三個斷面是實心石色，照翻轉角度打光。canvas 只活碎裂那一秒。 */
const SHARD_THICK = 0.11;   // 片小了，厚度跟著收   // 壁厚 ÷ 棺寬
const STONE = [128,121,108], STONE_BACK = [92,87,78];

const src = name => DIR + name + '.webp' + assetVer(name);
const intactSrc = i => src('gk_coffin_intact_' + i);
const crackSrc = (set, st) => src('gk_coffin_s' + set + '_' + st);

let coffins = [];          // { el, col, hits, set, landed, cells }
let hooks = { onTap:null, shake:null, quake:null, crash:null, broke:null, warmClip:null };
let warmed = false;

/* 音效：直接走 SFX（不走 story.playSe —— 那一支看到 brickcrush 會在劇情層噴全畫面揚煙）。
   還沒解碼就退回 <audio>（戰鬥那道門不一定載過這幾支）。 */
function seFrom(key, vol, off){
  const p = asset(key); if(!p) return;
  const g = sfxGain(key) * (vol==null ? 1 : vol);
  try{
    if(SFX.ready && !SFX.ready(p)){ const a=new Audio(p); a.volume=Math.min(1,g); a.currentTime=off; a.play().catch(()=>{}); }
    else if(SFX.playFrom) SFX.playFrom(p, g, off);
    else SFX.play(p, g);
  }catch(_){}
}
function se(key, vol){
  const p = asset(key); if(!p) return;
  const g = sfxGain(key) * (vol==null ? 1 : vol);
  try{
    if(SFX.ready && !SFX.ready(p)){ const a=new Audio(p); a.volume=Math.min(1,g); a.play().catch(()=>{}); }
    else SFX.play(p, g);
  }catch(_){}
}

/* combat 注入：onTap(el) ＝槍響／子彈飛行音／彈殼／重設延時；shake(level) ＝畫面震動。 */
export function setHooks(h){ hooks = Object.assign(hooks, h||{}); }

function card(){ return ((GAME_CONFIG.enemies||{})[state.currentEnemyKey]) || {}; }
export function enabled(){ return !!card().coffinSeal; }
function tapsNeeded(){ const c=card().coffinSeal; return Math.max(1, (c && c.taps) || 5); }

/* 預熱 27 張圖＋兩支音（冪等）：第一次挨打就叫（A 第一次命中前預熱）。 */
export function warm(){
  if(warmed || !enabled()) return; warmed = true;
  const all = [];
  for(let i=1;i<=INTACT;i++) all.push(intactSrc(i));
  for(let s=1;s<=SETS;s++) for(let k=1;k<=STAGES;k++) all.push(crackSrc(s,k));
  all.forEach(u=>{ const im=new Image(); im.decoding='async'; im.src=u; });
  try{ ['se_kerberos_pop','se_brickcrush'].forEach(k=>{ const p=asset(k); if(p && SFX.preload) SFX.preload([p]); }); }catch(_){}
}

/* 一欄的格子與矩形（相對 #grid）：由那一欄的格子量，不另算（鐵律 7）。 */
function colCells(col){ return state.cells.filter((c,i)=> i % state.cols === col); }
function colRect(cs){
  if(!cs.length) return null;
  const top = Math.min(...cs.map(c=>c.offsetTop));
  const bot = Math.max(...cs.map(c=>c.offsetTop + c.offsetHeight));
  return { left: cs[0].offsetLeft, top, width: cs[0].offsetWidth, height: bot - top };
}

function paint(el, url){ el.style.borderImageSource = `url("${url}")`;
  const im = new Image(); im.decoding='async'; im.src = url;
  if(el._faceImg && el._faceImg.complete && el._faceImg.naturalWidth) el._facePrev = el._faceImg;   // 新的還沒載好時碎裂 ⇒ 用上一張
  el._faceImg = im; }   // 碎裂時 canvas 要畫同一張（12-05 真 3D 碎片）
function layout(el, r){
  const k = r.width / IMG_W;
  Object.assign(el.style, {
    left: r.left+'px', top: r.top+'px', width: r.width+'px', height: r.height+'px',
    borderStyle:'solid',
    borderTopWidth: (SLICE.t*k)+'px', borderBottomWidth: (SLICE.b*k)+'px',
    borderLeftWidth: (SLICE.l*k)+'px', borderRightWidth: (SLICE.r*k)+'px',
    borderImageSlice: `${SLICE.t} ${SLICE.r} ${SLICE.b} ${SLICE.l} fill`,
    borderImageRepeat: 'stretch',
  });
}

/* 揚塵：一團團半透明的灰，從 (x,y) 往外脹開淡掉。spread＝往左右推多遠、up＝往上飄多少。 */
function dust(host, x, y, n, size, spread, up, dur){
  for(let i=0;i<n;i++){
    const d = document.createElement('div');
    d.className = 'coffin-dust';
    const s = size*(.6+Math.random()*.7);
    Object.assign(d.style, { width:s+'px', height:s+'px', left:(x - s/2)+'px', top:(y - s/2)+'px' });
    host.appendChild(d);
    const ang = Math.random()*Math.PI*2;
    const dx = Math.cos(ang)*spread*(.5+Math.random()*.7), dy = -up*(.4+Math.random()*.9) + Math.sin(ang)*spread*.25;
    d.animate([{ transform:'translate(0,0) scale(.35)', opacity:.85 },
               { transform:`translate(${(dx*.6).toFixed(1)}px,${(dy*.6).toFixed(1)}px) scale(1.1)`, opacity:.6, offset:.35 },
               { transform:`translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) scale(1.7)`, opacity:0 }],
              { duration:dur*(.75+Math.random()*.5), easing:'cubic-bezier(.15,.6,.3,1)', fill:'forwards' }).onfinish = ()=> d.remove();
  }
}

/* ══ A 命中 ⇒ 蓋一欄 ══ 挑「還沒被蓋、而且還有沒消的格子」的欄；
   12-05 Ray「最多三欄都可蓋」：全部欄位都可以蓋（只挑還有沒消格子的欄）。 */
/* 12-06 Ray「下棺一次掉兩個」（數不清）：卡上 coffinSeal.count ＝一次落幾具（各挑一欄，第二具晚 0.12 秒，不疊同一欄） */
export function sealOnHit(){
  const n=Math.max(1, (card().coffinSeal||{}).count|0 || 1);
  sealOne(); for(let i=1;i<n;i++) setTimeout(sealOne, i*120);
}
function sealOne(){
  if(!enabled() || state.over || state.saintMode || state.niMode || state.enemyHp<=0) return;
  const grid = document.getElementById('grid'); if(!grid || !state.cols) return;
  const taken = new Set(coffins.map(c=>c.col));
  const free = [];
  for(let col=0; col<state.cols; col++){
    if(taken.has(col)) continue;
    if(colCells(col).some(c=>!c.classList.contains('done'))) free.push(col);
  }
  if(!free.length){ if(veilCfg() && veilEnabled('delay')) veilOnHit('delay'); return; }   // 12-06 Ray「如果數字盤滿棺了　就強制上棺」：沒有空欄可落下棺 ⇒ 改落上棺（已有上棺就不重複）
  const col = free[(Math.random()*free.length)|0];
  const cells = colCells(col);
  const r = colRect(cells); if(!r) return;
  const el = document.createElement('div');
  el.className = 'coffin-seal';
  layout(el, r);
  paint(el, intactSrc(1 + ((Math.random()*INTACT)|0)));
  const rec = { el, col, hits:0, set: 1 + ((Math.random()*SETS)|0), landed:false, cells };
  let handled=false;
  const at = (x,y)=>{ const b=el.getBoundingClientRect(); return [x-b.left, y-b.top]; };
  el.addEventListener('touchstart', e=>{ e.preventDefault(); e.stopPropagation(); handled=true; const t=e.changedTouches[0]; onTap(rec, t ? at(t.clientX,t.clientY) : null); }, {passive:false});
  el.addEventListener('click', e=>{ e.stopPropagation(); if(handled){ handled=false; return; } onTap(rec, at(e.clientX,e.clientY)); });
  grid.appendChild(el);
  coffins.push(rec);
  seFrom('se_kerberos_pop', 1, Math.max(0, POP_PEAK - DROP_MS/1000));
  {
    /* 被蓋的格子：藏起來（不亮提示框、不透光）。打碎時放回來。 */
    cells.forEach(c=>c.classList.add('coffined'));
    if(hooks.quake) hooks.quake(true);   // 命中起劇烈連震，落地才收（12-05 Ray）
    el.animate([{ transform:`translateY(${(-(r.top + r.height)*1.05).toFixed(0)}px)` },
                { transform:'translateY(0)' }],
               { duration:DROP_MS, easing:'cubic-bezier(.55,0,1,.6)' }).onfinish = ()=>{
      if(!coffins.includes(rec)){ if(hooks.quake) hooks.quake(null); return; }
      if(hooks.quake) hooks.quake(false);   // 落地大餘震
      rec.landed = true;
      /* 落地：棺身一沉一彈＋腳下揚塵往兩側噴＋震動 */
      el.animate([{ transform:'translateY(0) scaleY(1)' },{ transform:'translateY(2%) scaleY(.97)', offset:.3 },{ transform:'translateY(0) scaleY(1)' }],
                 { duration:180, easing:'ease-out' });
      const bx = r.left + r.width/2, by = r.top + r.height;
      dust(grid, bx, by - r.width*.15, 10, r.width*1.1, r.width*1.3, r.width*.35, 900);
      dust(grid, bx, r.top + r.height*.5, 4, r.width*.9, r.width*.6, r.width*.5, 800);
    };
  }
}

function onTap(rec, pt){
  if(state.over || state.transitioning || state.cutinPlaying || state.dualWield) return;
  if(!coffins.includes(rec) || !rec.landed) return;
  if(hooks.onTap) hooks.onTap(rec.el);    // 槍響＋子彈飛行音＋彈殼（延時倒數照走）
  if(state.enemyHp<=0){ shatter(rec); return; }   // overkill 期間一下就碎（那段是免順序的追打）
  rec.hits++;
  /* 彈孔＋裂痕由程式畫（12-05 Ray「數字盤的也用同一個」，取代 s1~s6 的裂痕圖）：畫在棺上方一張同框的 canvas，碎裂時一起當貼圖 */
  const el=rec.el, W=el.offsetWidth, H=el.offsetHeight;
  if(!el._crack){ const dpr=Math.min(2, window.devicePixelRatio||1), cv=document.createElement('canvas');
    cv.className='coffin-crackcv'; cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr);
    Object.assign(cv.style,{ left:el.offsetLeft+'px', top:el.offsetTop+'px', width:W+'px', height:H+'px' });
    el.parentNode.appendChild(cv); el._crack=cv; el._crackDpr=dpr; }
  const [px,py] = pt || [W*(.25+Math.random()*.5), H*(.2+Math.random()*.6)];
  shotOn(el._crack.getContext('2d'), el._crackDpr, Math.max(W, H*.5), px, py, rec.hits/tapsNeeded());
  if(rec.hits >= tapsNeeded()){ shatter(rec); return; }
  const jolt=[{ transform:'translateX(0)' },{ transform:'translateX(-4px)' },{ transform:'translateX(3px)' },{ transform:'translateX(0)' }];
  el.animate(jolt, { duration:120 }); el._crack.animate(jolt, { duration:120 });   // 裂痕層跟著棺一起抖
  dust(rec.el.parentNode, rec.el.offsetLeft + W/2, rec.el.offsetTop + H*(.3+Math.random()*.4), 2, W*.5, W*.4, W*.2, 500);
}

/* 把棺當下的樣子（border-image 九宮）畫成一張貼圖：與 layout() 同一組 SLICE（鐵律 7）。 */
function faceCanvas(el, W, H, dpr){
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(W*dpr)); cv.height = Math.max(1, Math.round(H*dpr));
  if(el._tex){ cv.getContext('2d').drawImage(el._tex, 0, 0, cv.width, cv.height); return cv; }   // 敵窗石棺：自己就是一張 canvas（圖＋彈孔裂痕）
  const ok = x => x && x.complete && x.naturalWidth;
  const im = ok(el._faceImg) ? el._faceImg : ok(el._facePrev) ? el._facePrev : null; if(!im) return cv;
  const c = cv.getContext('2d'), iw = im.naturalWidth, ih = im.naturalHeight, k = (W/IMG_W)*dpr;
  const sx=[0,SLICE.l,iw-SLICE.r,iw], sy=[0,SLICE.t,ih-SLICE.b,ih];
  const dx=[0,SLICE.l*k,cv.width-SLICE.r*k,cv.width], dy=[0,SLICE.t*k,cv.height-SLICE.b*k,cv.height];
  for(let r=0;r<3;r++) for(let q=0;q<3;q++){
    const sw=sx[q+1]-sx[q], sh=sy[r+1]-sy[r], dw=dx[q+1]-dx[q], dh=dy[r+1]-dy[r];
    if(sw>0 && sh>0 && dw>0 && dh>0) c.drawImage(im, sx[q], sy[r], sw, sh, dx[q], dy[r], dw, dh);
  }
  if(el._crack) c.drawImage(el._crack, 0, 0, cv.width, cv.height);   // 程式畫的彈孔裂痕一起碎
  return cv;
}
function rotM(ax, ay, az){   // R = Rz·Ry·Rx（弧度）
  const cx=Math.cos(ax), sx=Math.sin(ax), cy=Math.cos(ay), sy=Math.sin(ay), cz=Math.cos(az), sz=Math.sin(az);
  return [ cz*cy, cz*sy*sx - sz*cx, cz*sy*cx + sz*sx,
           sz*cy, sz*sy*sx + cz*cx, sz*sy*cx - cz*sx,
           -sy,   cy*sx,            cy*cx ];
}
const mul = (m,v)=>[ m[0]*v[0]+m[1]*v[1]+m[2]*v[2], m[3]*v[0]+m[4]*v[1]+m[5]*v[2], m[6]*v[0]+m[7]*v[1]+m[8]*v[2] ];
const LIGHT = (()=>{ const v=[-.45,-.7,-1], n=Math.hypot(...v); return v.map(x=>x/n); })();   // 光從觀者左上來（z 往畫面裡是正）
function shade(n){ return .38 + .62*Math.max(0, n[0]*LIGHT[0]+n[1]*LIGHT[1]+n[2]*LIGHT[2]); }
const rgb = (c,l)=>`rgb(${Math.round(c[0]*l)},${Math.round(c[1]*l)},${Math.round(c[2]*l)})`;

/* 真 3D 碎片：一張蓋全視窗的 canvas（pointer-events:none），rAF 推到最後一片落完就移除。
   座標＝視窗 px，z 往畫面裡；相機在棺中心正前方 f＝棺寬×6（同舊 CSS perspective）。 */
function shards3d(el, polys, boom, lite){
  const R = el.getBoundingClientRect(), W = R.width, H = R.height;
  if(!W || !H) return;
  const dpr = lite ? 1 : Math.min(2, window.devicePixelRatio||1);   // lite：龍破上棺（12-08 降載）＝全螢幕碎片層 1 倍解析
  const tex = faceCanvas(el, W, H, dpr);
  const cv = document.createElement('canvas');
  cv.className = 'coffin-shard coffin-shard-cv';
  cv.width = Math.round(innerWidth*dpr); cv.height = Math.round(innerHeight*dpr);
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const f = W*6, ex = R.left + W/2, ey = R.top + H/2, D = W*SHARD_THICK;
  const proj = p => { const s = f/(f + p[2]); return [ ex + (p[0]-ex)*s, ey + (p[1]-ey)*s ]; };
  const list = polys.map(p=>{
    const v = p.map(q=>[ q[0]/100*W, q[1]/100*H ]);           // 棺內座標（px）
    const c = [ (v[0][0]+v[1][0]+v[2][0])/3, (v[0][1]+v[1][1]+v[2][1])/3 ];
    const loc = v.map(q=>[ q[0]-c[0], q[1]-c[1] ]);           // 以重心為原點
    const ox = c[0]-W/2, oy = c[1]-H/2, len = Math.hypot(ox, oy*.6) || 1;
    const sp = boom*(1.4 + Math.random()*1.3);   // 12-05 Ray「快一點」
    const sgn = ()=> Math.random()<.5 ? -1 : 1;
    return { v, loc, c,
      vx: (ox/len)*sp + (Math.random()-.5)*boom*.5,
      vy: (oy*.6/len)*sp*.8 - boom*(.35+Math.random()*.45),
      vz: -boom*(.1+Math.random()*.5),                          // 往鏡頭彈一點，炸開有縱深
      rx: sgn()*(.9+Math.random()*1.6), ry: sgn()*(.9+Math.random()*1.6), rz: (Math.random()-.5)*9.4,   // 總轉角（弧度）：翻 50~145°，正面（棺的圖）大多時間還看得到
      dur: 460 + Math.random()*220 };   // 12-05 Ray「快一點」：原 700~1050ms
  });
  const g = H*2.0, t0 = performance.now(), TMAX = Math.max(...list.map(s=>s.dur));
  function frame(now){
    if(!cv.isConnected) return;
    const T = now - t0;
    ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,cv.width,cv.height);
    const draw = [];
    for(const s of list){
      const t = Math.min(1, T/s.dur); if(t>=1) continue;
      const e = 1-Math.pow(1-t, 1.6);
      const m = rotM(s.rx*e, s.ry*e, s.rz*e), sc = 1-.25*t;
      const P = [ R.left + s.c[0] + s.vx*e, R.top + s.c[1] + s.vy*e + g*t*t, s.vz*e ];
      const pt = (x,y,z)=>{ const r = mul(m,[x*sc,y*sc,z*sc]); return [r[0]+P[0], r[1]+P[1], r[2]+P[2]]; };
      const F = s.loc.map(q=>pt(q[0],q[1],-D/2)), B = s.loc.map(q=>pt(q[0],q[1],D/2));
      const alpha = t<.6 ? 1 : 1-(t-.6)/.4;
      const faces = [];
      const vis = (n, a)=> n[0]*(ex-a[0]) + n[1]*(ey-a[1]) + n[2]*(-f-a[2]) > 0;
      const nF = mul(m,[0,0,-1]), nB = mul(m,[0,0,1]);
      if(vis(nF, F[0])) faces.push({ pts:F, z:(F[0][2]+F[1][2]+F[2][2])/3, tex:true, n:nF });
      if(vis(nB, B[0])) faces.push({ pts:B, z:(B[0][2]+B[1][2]+B[2][2])/3, col:STONE_BACK, n:nB });
      for(let k=0;k<3;k++){
        const a=s.loc[k], b=s.loc[(k+1)%3], mx=(a[0]+b[0])/2, my=(a[1]+b[1])/2;
        let nx = b[1]-a[1], ny = -(b[0]-a[0]); const nl = Math.hypot(nx,ny)||1; nx/=nl; ny/=nl;
        if(nx*mx + ny*my < 0){ nx=-nx; ny=-ny; }               // 朝外
        const n = mul(m,[nx,ny,0]), q=[F[k],F[(k+1)%3],B[(k+1)%3],B[k]];
        if(vis(n, q[0])) faces.push({ pts:q, z:(q[0][2]+q[1][2]+q[2][2]+q[3][2])/4, col:STONE, n });
      }
      faces.sort((a,b)=>b.z-a.z);
      draw.push({ z:P[2], faces, alpha, s });
    }
    draw.sort((a,b)=>b.z-a.z);
    for(const d of draw){
      ctx.globalAlpha = d.alpha;
      for(const fc of d.faces){
        const q = fc.pts.map(proj);
        ctx.setTransform(dpr,0,0,dpr,0,0);
        ctx.beginPath(); ctx.moveTo(q[0][0],q[0][1]); for(let i=1;i<q.length;i++) ctx.lineTo(q[i][0],q[i][1]); ctx.closePath();
        if(fc.tex){
          ctx.save(); ctx.clip();
          /* 仿射貼圖：棺內三點 → 投影後三點（碎片很小，仿射的誤差看不出來） */
          const s0=d.s.v[0], s1=d.s.v[1], s2=d.s.v[2];
          const x1=s1[0]-s0[0], y1=s1[1]-s0[1], x2=s2[0]-s0[0], y2=s2[1]-s0[1], det=x1*y2-x2*y1;
          if(Math.abs(det)>1e-6){
            const u1=q[1][0]-q[0][0], v1=q[1][1]-q[0][1], u2=q[2][0]-q[0][0], v2=q[2][1]-q[0][1];
            const a=(u1*y2-u2*y1)/det, b=(v1*y2-v2*y1)/det, c=(u2*x1-u1*x2)/det, dd=(v2*x1-v1*x2)/det;
            const e2=q[0][0]-a*s0[0]-c*s0[1], f2=q[0][1]-b*s0[0]-dd*s0[1];
            ctx.setTransform(dpr*a,dpr*b,dpr*c,dpr*dd,dpr*e2,dpr*f2);
            ctx.drawImage(tex, 0, 0, tex.width, tex.height, -1, -1, W+2, H+2);
          }
          ctx.restore();
          const l = shade(fc.n);
          if(l<1){ ctx.fillStyle = `rgba(0,0,0,${((1-l)*.7).toFixed(3)})`; ctx.fill(); }
        } else {
          ctx.fillStyle = rgb(fc.col, shade(fc.n)); ctx.fill();
          ctx.strokeStyle = 'rgba(30,26,20,.45)'; ctx.lineWidth = .8; ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
    if(T < TMAX) requestAnimationFrame(frame); else cv.remove();
  }
  requestAnimationFrame(frame);
}

/* ══ 爆碎（程式演）══ 把當下那一張切成不規則碎塊：抖動過的格點網 → 每格斜切成兩片三角，
   每一片是整具棺的複本加 clip-path（border-image 的切片排法完全一樣，碎塊接得上）；
   碎塊從中心往外炸開（初速大、旋轉大）再受重力落下，另外噴一把小碎屑＋一大團揚塵。 */
function shatter(rec){
  coffins = coffins.filter(c=>c!==rec);
  rec.cells.forEach(c=>c.classList.remove('coffined'));
  const el = rec.el, host = el.parentNode;
  if(!host){ return; }
  const W = el.offsetWidth, H = el.offsetHeight, L = el.offsetLeft, T = el.offsetTop;
  const NX = 3, NY = 8;   // 48 片（12-05 Ray「小一點 吃效能的話就少一點」：canvas 一幀約 150 個面，手機吃得下）
  const pt = [];
  for(let j=0;j<=NY;j++){ pt[j]=[];
    for(let i=0;i<=NX;i++){
      const edgeX = (i===0||i===NX), edgeY = (j===0||j===NY);
      const jx = edgeX ? 0 : (Math.random()-.5)*0.7/NX;
      const jy = edgeY ? 0 : (Math.random()-.5)*0.7/NY;
      pt[j][i] = [ (i/NX + jx)*100, (j/NY + jy)*100 ];
    } }
  const polys = [];
  for(let j=0;j<NY;j++) for(let i=0;i<NX;i++){
    const a=pt[j][i], b=pt[j][i+1], c=pt[j+1][i+1], d=pt[j+1][i];
    if(Math.random()<.5){ polys.push([a,b,c]); polys.push([a,c,d]); }
    else { polys.push([a,b,d]); polys.push([b,c,d]); }
  }
  const boom = Math.max(W, H*.45);   // 炸開的力道跟著棺的大小走
  shards3d(el, polys, boom);
  /* 小碎屑：石色的小碎塊往四面噴 */
  for(let n=0;n<18;n++){
    const b = document.createElement('div');
    b.className = 'coffin-chip';
    const s = W*(.05+Math.random()*.09);
    Object.assign(b.style, { width:s+'px', height:(s*(.6+Math.random()*.6))+'px',
      left:(L + W/2 + (Math.random()-.5)*W*.6)+'px', top:(T + H*(.15+Math.random()*.7))+'px' });
    host.appendChild(b);
    const a = Math.random()*Math.PI*2, sp = boom*(1.2+Math.random()*1.6);
    const vx = Math.cos(a)*sp, vy = Math.sin(a)*sp*.7 - boom*.4, g = H*1.4, rot=(Math.random()-.5)*900;
    const dur = 550 + Math.random()*400;
    const ks = [];
    for(let t=0;t<=1.0001;t+=.25){ const e=1-Math.pow(1-t,1.6);
      ks.push({ transform:`translate(${(vx*e).toFixed(1)}px,${(vy*e + g*t*t).toFixed(1)}px) rotate(${(rot*e).toFixed(0)}deg)`, opacity: t<.7?1:1-(t-.7)/.3, offset:Math.min(1,t) }); }
    b.animate(ks, { duration:dur, easing:'linear', fill:'forwards' }).onfinish = ()=> b.remove();
  }
  /* 揚塵：整具棺的範圍炸出一大團 */
  dust(host, L + W/2, T + H*.5, 9, W*1.4, W*1.2, H*.12, 1100);
  dust(host, L + W/2, T + H*.85, 6, W*1.2, W*1.5, W*.3, 1000);
  el.remove(); if(el._crack) el._crack.remove();
  se('se_brickcrush', 1);
  if(hooks.shake) hooks.shake('heavy');
}

/* ══════════════════════════════════════════════════════════════════════
   敵窗石棺（12-05 Ray）：D／M（延時／點錯）命中 ⇒ 一具橫躺的石棺蓋從上方墜下、蓋住敵窗；
   要在 `sec` 秒內快速連點 `taps` 下把它打爆 —— 每一下由程式畫彈孔＋隨機裂痕（粗細長短不一、不公整）。
   沒打爆 ⇒ 龍撞破石棺（衝撞傷害，combat 的 hooks.crash）。卡上 `coffinVeil:{ taps, sec, on:['delay','wrong'] }`（鐵律 1）。
   圖層：插在 #top 裡 z-index 5、整塊蓋滿敵窗 —— 血條／HUD（6）、紅點（9）、角落鈕在它之上（Ray：「要完全覆蓋敵窗，但是 HP 欄這些功能 HUD 圖層在上」）。
   素材：resources/fx/gk_veil/gk_veil_1~9.webp（GPT 九宮格切出來的九種棺蓋，橫躺正面）。
   ⚠ 敵窗比棺蓋方：cover 鋪滿（不變形、左右裁掉）。
   ══════════════════════════════════════════════════════════════════════ */
const VEIL_DIR = 'resources/fx/gk_veil/', VEIL_POOL = ['r1','r2','r3','r4','r5'];   // 12-08 Ray「上棺有生一批新的 換上」：寫實石板五張（tivot_wan out/enemy_atk/gk_veil_real_v1，暗底照背景色從四邊 flood 去背＋裁邊）。舊的 1~9 留著沒人讀（12-05 池子是 1,4,5,7,8）
const veilSrc = i => VEIL_DIR + 'gk_veil_' + i + '.webp' + assetVer('gk_veil_' + i);
let veil = null;   // { el, cv, ctx, W, H, hits, need, t0, ms, raf, done }
function veilCfg(){ return card().coffinVeil || null; }
export function veilEnabled(kind){ const c=veilCfg(); return !!c && (c.on||['delay','wrong']).includes(kind); }
export function veilWarm(){ if(!veilCfg()) return; if(hooks.warmClip){ { const rc=veilCfg().rClip; hooks.warmClip(rc && typeof rc==='object' ? rc.dir : rc); } if(veilCfg().crashClip) hooks.warmClip(veilCfg().crashClip.dir); } for(const i of VEIL_POOL){ if(veilImgs[i]) continue; const im=new Image(); im.decoding='async'; im.src=veilSrc(i); veilImgs[i]=im; if(im.decode) im.decode().catch(()=>{}); } }   // 12-08：留住參照並先解碼，落下那一刻直接畫（不再等 onload）
const veilImgs={};
export function veilActive(){ return !!veil; }

/* 棺蓋畫進 W×H：cover（不變形，比敵窗寬的部分左右裁掉 —— 讀起來是一塊巨大石板正好擋在鏡頭前）。 */
function composeLid(ctx, im, W, H){
  const iw=im.naturalWidth, ih=im.naturalHeight, k=Math.max(W/iw, H/ih);
  ctx.drawImage(im, (W-iw*k)/2, (H-ih*k)/2, iw*k, ih*k);
}

/* 彈孔：一圈崩落的淺色碎緣＋不規則的深洞＋右下的受光緣。 */
function bulletHole(ctx, x, y, r, lit){
  if(lit){ const g=ctx.createRadialGradient(x,y,0,x,y,r*3.4); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.35,'rgba(255,252,240,.75)'); g.addColorStop(1,'rgba(255,245,215,0)');   // 發光彈孔（ADM 發動後，12-06）
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y,r*3.4,0,Math.PI*2); ctx.fill(); return; }
  const poly=(rr,j,n)=>{ ctx.beginPath(); for(let i=0;i<n;i++){ const a=i/n*Math.PI*2+Math.random()*.3, d=rr*(1-j/2+Math.random()*j); i?ctx.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d):ctx.moveTo(x+Math.cos(a)*d,y+Math.sin(a)*d); } ctx.closePath(); };
  poly(r*2.1, .55, 11); ctx.fillStyle='rgba(176,168,150,.55)'; ctx.fill();          // 崩落的碎緣（比石面亮）
  poly(r*1.45, .45, 10); ctx.fillStyle='rgba(70,62,52,.75)'; ctx.fill();            // 坑壁
  poly(r, .4, 9); ctx.fillStyle='rgba(14,11,9,.95)'; ctx.fill();                     // 洞
  ctx.beginPath(); ctx.arc(x, y, r*1.05, Math.PI*.05, Math.PI*.65); ctx.strokeStyle='rgba(225,215,195,.55)'; ctx.lineWidth=Math.max(1,r*.22); ctx.stroke();   // 受光緣（光從左上來 ⇒ 坑的右下內壁亮）
}
/* 裂痕：鋸齒折線，起筆粗、越走越細；途中隨機分岔。長短粗細都抽，不要公整。 */
function crack(ctx, x, y, ang, len, w, depth, out, lit){   // out：收集這條裂痕的折線（上棺破棺發光要沿著玩家打出來的裂痕亮，12-06）
  const pts=[[x,y]]; let a=ang, L=0; if(out) out.push({ pts, w });
  while(L<len){ const seg=4+Math.random()*10; a+= (Math.random()-.5)*0.9; x+=Math.cos(a)*seg; y+=Math.sin(a)*seg; L+=seg; pts.push([x,y]);
    if(depth<2 && Math.random()<0.16) crack(ctx, x, y, a+(Math.random()<.5?-1:1)*(0.5+Math.random()*0.8), (len-L)*(0.3+Math.random()*0.5), w*(1-L/len)*0.7, depth+1, out, lit); }
  for(let i=1;i<pts.length;i++){
    const t=i/pts.length, lw=Math.max(.35, w*(1-t*.85));
    if(lit){ for(const [k,col] of [[7,'rgba(255,248,225,.10)'],[3,'rgba(255,252,240,.45)'],[1,'rgba(255,255,255,.97)']]){   // 發光裂縫（同 veilGlowCrash 的三層）
        ctx.beginPath(); ctx.moveTo(pts[i-1][0], pts[i-1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.strokeStyle=col; ctx.lineWidth=Math.max(.6, lw*k); ctx.lineCap='round'; ctx.stroke(); } continue; }
    ctx.beginPath(); ctx.moveTo(pts[i-1][0]+.8, pts[i-1][1]+.8); ctx.lineTo(pts[i][0]+.8, pts[i][1]+.8);
    ctx.strokeStyle='rgba(215,205,185,.35)'; ctx.lineWidth=lw*.8; ctx.stroke();   // 裂縫下緣受光
    ctx.beginPath(); ctx.moveTo(pts[i-1][0], pts[i-1][1]); ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle='rgba(18,14,10,.9)'; ctx.lineWidth=lw; ctx.lineCap='round'; ctx.stroke();
  }
}
/* 一發：彈孔＋2~6 條裂痕。S＝這塊石頭的尺度（裂痕長度跟著它走）、p＝打到第幾成（越後面裂得越長）。
   彈孔大小用固定像素（螢幕上一樣大），敵窗石棺與盤面棺封共用（12-05 Ray「數字盤的也用同一個」）。 */
function shotOn(ctx, dpr, S, px, py, p, out, lit){
  ctx.save(); ctx.setTransform(dpr,0,0,dpr,0,0);
  const n = 2 + ((Math.random()*4)|0) + (p>.5?1:0);
  for(let i=0;i<n;i++){
    const heavy=Math.random()<.35;
    const len = S*(heavy ? .14+Math.random()*.3 : .03+Math.random()*.12)*(0.8+p*.9);
    crack(ctx, px, py, Math.random()*Math.PI*2, len, heavy ? 2.2+Math.random()*2.4 : .7+Math.random()*1.2, 0, out, lit);
  }
  bulletHole(ctx, px, py, 4+Math.random()*3, lit);
  ctx.restore();
}
/* 12-06 Ray「只要ADM一發動 所有既有的新增的都是有光的裂縫跟彈孔 就這麼簡單 就一個條件」：v.lit＝ADM 發動過（veilLight）⇒ 新打的直接畫成發光的；既有的由 veilLight 那一刻整批重描成發光 */
function veilShot(px, py){ const v=veil; shotOn(v.ctx, v.dpr, v.W, px, py, v.hits/v.need, v.cracks||(v.cracks=[]), !!v.lit); (v.holes||(v.holes=[])).push([px,py]); }

/* D 一出手（棺還在天上）就先撤攻擊圈、停排程（12-05 Ray：「上棺出的時候攻擊圈就要撤了」）。
   棺真的蓋下來接手同一個旗；萬一沒蓋成（聖徒化／打死／換怪），veilOnHit 的早退與保險計時把旗收回。 */
let armT=0;
export function veilArm(kind){
  if(veil || !veilEnabled(kind) || state.over || state.saintMode || state.niMode || state.enemyHp<=0) return;
  state.coffinVeilUp=true; if(hooks.veilUp) hooks.veilUp();
  clearTimeout(armT); armT=setTimeout(()=>{ if(!veil) state.coffinVeilUp=false; }, 8000);
}
export function veilOnHit(kind){
  clearTimeout(armT);
  if(veil || !veilEnabled(kind) || state.over || state.saintMode || state.niMode || state.enemyHp<=0){ if(!veil) state.coffinVeilUp=false; return; }
  const top=document.getElementById('top'); if(!top){ state.coffinVeilUp=false; return; }
  const cfg=veilCfg(), PAD=Math.round(Math.max(top.clientWidth, top.clientHeight)*.12), L=-PAD, T=-PAD, W=top.clientWidth+PAD*2, H=top.clientHeight+PAD*2;   // 完全蓋滿敵窗、四邊再多出 12%（12-05 Ray：「棺要大一點 不然震動會漏邊」）；#top 會裁掉多的；HUD／血條／紅點／角落鈕的 z 在它之上
  const el=document.createElement('div'); el.className='coffin-veil';
  Object.assign(el.style,{ left:L+'px', top:T+'px', width:W+'px', height:H+'px' });
  const dpr=Math.min(1.5, window.devicePixelRatio||1), cv=document.createElement('canvas');   // 12-08：2→1.5（棺比敵窗大 24%，2 倍時畫布近 2600²）
  cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); el.appendChild(cv);
  const bar=document.createElement('i'); bar.className='coffin-veil-time'; bar.style.bottom=(PAD+6)+'px'; el.appendChild(bar);   // 時間條放回看得見的那一段（棺多出的邊被 #top 裁掉）
  const fx=document.getElementById('fxTop'); top.insertBefore(el, fx ? fx.nextSibling : null);
  el._tex=cv;
  state.coffinVeilUp=true; if(hooks.veilUp) hooks.veilUp();   // 攻擊圈停（defense.scheduleAssault 讀它）；場上已有的圈由 combat 收掉
  const v = veil = { el, cv, ctx:cv.getContext('2d'), W, H, dpr, hits:0, need:Math.max(1,cfg.taps||12), ms:(cfg.sec||3)*1000, t0:0, raf:0, done:false, bar };
  const pick=VEIL_POOL[(Math.random()*VEIL_POOL.length)|0], cached=veilImgs[pick];
  const im=(cached && cached.complete && cached.naturalWidth) ? cached : new Image(); if(im!==cached){ im.decoding='async'; veilImgs[pick]=im; }
  const paintLid=()=>{ if(veil!==v) return; v.ctx.save(); v.ctx.setTransform(dpr,0,0,dpr,0,0); v.ctx.globalCompositeOperation='destination-over'; composeLid(v.ctx, im, W, H); v.ctx.restore(); };
  if(im===cached) paintLid(); else im.onload=paintLid;   // 12-06 Ray「碎棺前的裂痕有時會不見或變動」：石板圖晚到時以前是蓋在已打出的裂痕上面（裂痕消失）—— 改墊在底下，已畫上去的裂痕一筆都不動
  if(im!==cached) im.src=veilSrc(pick);
  const hit=e=>{ e.preventDefault(); e.stopPropagation(); const r=el.getBoundingClientRect(); veilTap(v, e.clientX-r.left, e.clientY-r.top); };
  el.addEventListener('pointerdown', hit);
  /* 墜落：從敵窗上方砸下來，落地接大餘震＋揚塵，然後才開始計時 */
  seFrom('se_kerberos_pop', 1, Math.max(0, POP_PEAK - DROP_MS/1000));
  el.animate([{ transform:`translateY(${(-(T+H)*1.05).toFixed(0)}px)` },{ transform:'translateY(0)' }],
             { duration:DROP_MS, easing:'cubic-bezier(.55,0,1,.6)' }).onfinish=()=>{
    if(veil!==v) return;
    if(hooks.quake) hooks.quake(false);
    /* 落地不揚塵（12-08） */
    v.t0=performance.now();
    if(v.pendBeam){ veilCrash(v); return; }   // 墜落途中就有 A／D／M 來 ⇒ 一落地就光束破棺（veilBeamNow）
    const tick=now=>{ if(veil!==v || v.done) return;
      const left=1-(now-v.t0)/v.ms; v.bar.style.transform=`scaleX(${Math.max(0,left).toFixed(3)})`;
      if(state.over){ veilClear(); return; }
      if(left<=0){ veilCrash(v); return; }
      v.raf=requestAnimationFrame(tick); };
    v.raf=requestAnimationFrame(tick);
  };
}
function veilTap(v, x, y){
  if(veil!==v || !v.t0 || state.over) return;
  if(v.done){ if(!v.glowing) return;   // 12-06 Ray「上棺ADM觸發以後還是可以射擊　射出來的裂縫就要是有光的　但是打不碎」：發光中照樣射得到、裂縫照加（發光層每格重讀 v.cracks ⇒ 新的也亮），不計數、不會打碎
    if(hooks.onTap) hooks.onTap(v.el); veilShot(x, y); return; }
  if(hooks.onTap) hooks.onTap(v.el);   // 槍響＋子彈飛行音＋彈殼（同棺封）
  v.hits++;
  veilShot(x, y);
  v.el.animate([{ transform:'translate(0,0)' },{ transform:`translate(${((Math.random()-.5)*6).toFixed(1)}px,${(2+Math.random()*3).toFixed(1)}px)` },{ transform:'translate(0,0)' }],{ duration:90 });
  /* 點棺不揚塵（12-08） */
  if(v.hits>=v.need) veilBreak(v, false);
}
/* 打爆／被撞破：同一套 3D 碎片（shards3d），撞破那一下碎片往鏡頭噴得更兇。 */
function veilBreak(v, crash, noDust){
  v.done=true; cancelAnimationFrame(v.raf);
  const el=v.el, host=el.parentNode, NX=crash?4:5, NY=crash?3:4, pt=[];   // 龍破（crash）碎片 40→24 塊（12-08 降載）
  for(let j=0;j<=NY;j++){ pt[j]=[]; for(let i=0;i<=NX;i++){
    const jx=(i===0||i===NX)?0:(Math.random()-.5)*.7/NX, jy=(j===0||j===NY)?0:(Math.random()-.5)*.7/NY;
    pt[j][i]=[(i/NX+jx)*100,(j/NY+jy)*100]; } }
  const polys=[];
  for(let j=0;j<NY;j++) for(let i=0;i<NX;i++){ const a=pt[j][i],b=pt[j][i+1],c=pt[j+1][i+1],d=pt[j+1][i];
    if(Math.random()<.5){ polys.push([a,b,c],[a,c,d]); } else { polys.push([a,b,d],[b,c,d]); } }
  shards3d(el, polys, Math.max(v.W, v.H)*(crash ? .55 : .4), crash);
  /* 上棺不揚塵（12-08） */
  el.remove(); if(veil===v){ veil=null; state.coffinVeilUp=false; }
  se('se_glasscrack', 1); se('se_crypt_glassbreak', 1);   // 12-08 Ray「碎棺換音效 用墓襲的爆裂音效跟碎」：打爆／被光束烘碎都是墓穴突襲那一套（龜裂＋爆碎），取代 brickcrush 與卡上的 burstSe
  if(hooks.quake) hooks.quake(false);
  if(!crash && hooks.broke) hooks.broke(veilCfg() && veilCfg().rClip);   // 打爆那一瞬間播 R 段（不含射棺，12-05 Ray）
}
/* 12-08 Ray「聖印失效上棺還是有煙啊」：上棺（敵窗石棺）整套不揚塵 —— 墜落落地、點棺、打碎都拿掉 coffin-dust；破牆片自己的煙（crashClip.fx）照舊。 */
/* 12-06 Ray「換盤要碎」：換盤那一刻上棺照「打爆」演（碎片＋R 段）；還在墜落也算 */
/* 12-08 Ray「上棺落下 清盤時會直接破碎 要播破碎效果 還有踉蹌動畫 且玩家不受傷害 不要有煙霧」：
   清盤＝玩家打碎它 —— 碎片＋R 段（踉蹌），不放煙霧；正在發光等光束的也一樣當場碎、光束作廢（不扣血）。 */
export function veilBreakNow(){ const v=veil; if(!v) return;
  if(v.done){ if(!v.glowing || !v.cancelGlow) return; v.cancelGlow(); }
  veilBreak(v, false, true); }
/* 12-06 Ray「點一數字等於點棺3次」：上棺在時盤面點對一格 ＝ 點棺 n 下（棺落地之後才算，同點棺） */
export function veilTapBonus(n){ const v=veil; if(!v || !v.t0 || state.over) return;
  if(v.done){ if(v.glowing) v.el.animate([{ transform:'translate(0,0)' },{ transform:`translate(${((Math.random()-.5)*8).toFixed(1)}px,${(3+Math.random()*3).toFixed(1)}px)` },{ transform:'translate(0,0)' }],{ duration:110 }); return; }   // 發光中：打得到、打不碎
  v.hits+=n;
  v.el.animate([{ transform:'translate(0,0)' },{ transform:`translate(${((Math.random()-.5)*8).toFixed(1)}px,${(3+Math.random()*3).toFixed(1)}px)` },{ transform:'translate(0,0)' }],{ duration:110 });
  if(v.hits>=v.need) veilBreak(v, false); }
/* 12-06 Ray（數不清）「上棺存在時不論 ADM 都是播光束破棺」：卡上 coffinVeil.adBeam ⇒ 上棺在場時來的 A／D／M 不演自己那一支，
   直接走光束破棺（同時限到：裂縫發白光→碎→跳 R）。棺還在墜落就記著，落地那一刻破。回 true＝這一下被光束吃掉了。 */
export function veilBeamNow(){ const v=veil, c=veilCfg(); if(!v || !c || !c.adBeam || state.over) return false;
  veilLight(v);   // ADM 一發動：既有的全亮、之後打的也亮
  if(v.done) return true;   // 已經在光束破棺中（發光／碎）：這一下併進那一道光束，不另播片、不另放受擊
  if(hooks.beamSe && !v.beamSe){ v.beamSe=true; hooks.beamSe(); }   // 12-06 Ray「光束音要從 ADM 觸發時就放」（一塊棺只響一次）
  if(!v.t0){ v.pendBeam=true; return true; }
  veilCrash(v); return true; }
function veilLight(v){ if(v.lit) return; v.lit=true;
  const g=v.ctx; g.save(); g.setTransform(v.dpr,0,0,v.dpr,0,0); g.lineCap='round'; g.lineJoin='round';
  for(const c of (v.cracks||[])){ const P=c.pts; for(let i=1;i<P.length;i++){ const lw=Math.max(.35, c.w*(1-(i/P.length)*.85));
    for(const [k,col] of [[7,'rgba(255,248,225,.10)'],[3,'rgba(255,252,240,.45)'],[1,'rgba(255,255,255,.97)']]){ g.beginPath(); g.moveTo(P[i-1][0],P[i-1][1]); g.lineTo(P[i][0],P[i][1]); g.strokeStyle=col; g.lineWidth=Math.max(.6, lw*k); g.stroke(); } } }
  for(const h of (v.holes||[])) bulletHole(g, h[0], h[1], 5.5, true);
  g.restore(); }
function veilCrash(v){
  if(veilCfg() && veilCfg().crashGlow && hooks.crash){ veilGlowCrash(v); return; }
  veilBreak(v, true);
  if(hooks.crash) hooks.crash();   // 龍撞破石棺：衝撞傷害（combat）
}
/* 12-06 Ray「光束算A 用來擊破上棺　播動畫時上棺的裂縫發白光 抖動然後再碎掉」（數不清）：卡上 coffinVeil.crashGlow ⇒
   時限到不立刻碎 —— 棺留著、攻擊片在棺後面照播；裂縫一路長、透出白光，棺越抖越兇，片子打到那一格（crashClip.hit）才碎＋扣血。
   片子沒播成（沒載好）⇒ combat 那邊直接扣，這裡的 pre 立刻碎。 */
function veilGlowCrash(v){
  v.done=true; v.glowing=true; veilLight(v); cancelAnimationFrame(v.raf); v.bar.style.opacity='0';
  if(hooks.beamSe && !v.beamSe){ v.beamSe=true; hooks.beamSe(); }   // 12-06 Ray「光束音效為何時有時無」：時限到自己被烘碎這條路以前不響 —— 沒被 ADM 放過就在發光開始這一刻放
  const el=v.el, gl=document.createElement('canvas'); gl.width=Math.round(v.W); gl.height=Math.round(v.H); gl.className='coffin-veil-glow';   /* 12-08 Ray「龍破上棺有點重」：發光層畫 1 倍解析（CSS 拉滿），每格重畫的像素量 ÷4 */ el.appendChild(gl);
  const g=gl.getContext('2d'), S=Math.max(v.W,v.H);
  /* 12-06 Ray「光要由細變粗外滲　像被光束打穿」：裂縫先一次排好（不是每格亂長新的），之後每一格重畫 ——
     同一批裂縫由髮絲細一路變粗、往外延伸，白光從縫裡往外滲（外圈寬而淡的光暈一起長），中心那一點最後整個被打穿。 */
  const core=[v.W*(.42+Math.random()*.16), v.H*(.40+Math.random()*.14)];   // 光束打穿的那一點
  const seeds=[core, ...(v.holes||[]).slice(-5)];
  const paths=[];
  const mk=(x,y,ang,len,w,depth,delay)=>{ const pts=[[x,y]]; let a=ang,L=0;
    while(L<len){ const seg=5+Math.random()*12; a+=(Math.random()-.5)*.8; x+=Math.cos(a)*seg; y+=Math.sin(a)*seg; L+=seg; pts.push([x,y]);
      if(depth<2 && Math.random()<.16) mk(x,y,a+(Math.random()<.5?-1:1)*(.5+Math.random()*.8),(len-L)*(.35+Math.random()*.5),w*.6,depth+1,delay+L/len*.35); }
    paths.push({pts,w,delay}); };
  /* 12-06 Ray「裂痕發光要包括玩家打出來的裂痕」：玩家打出來的每一條裂痕也一起亮（沿原折線、粗細照原本比例），稍晚一點點跟著亮起 */
  /* 12-06 Ray「裂痕是用加的　已經畫上去的到碎掉為止都不要改　只能加不能減　玩家打的跟龍轟的在 ADM 觸發時都會發白光」：
     玩家打出來的裂痕照原樣（同一條折線、同一個粗細漸細）整條一起發白光，不重長、不變形；龍轟的那幾條另外一路往外長（只加）。 */
  const pcOf=()=>(v.cracks||[]).filter(c=>c.pts.length>=2);   // 每格重讀：發光中射出的新裂縫也一起亮
  seeds.forEach((sd,i)=>{ const n=i? 2+((Math.random()*2)|0) : 7; for(let k=0;k<n;k++) mk(sd[0],sd[1],(k/n)*Math.PI*2+Math.random()*.6, S*(i? .18+Math.random()*.2 : .35+Math.random()*.3), i? 1 : 1.5, 0, i? .15+Math.random()*.2 : 0); });
  const DUR=1050, t0=performance.now(); let raf=0, broke=false;
  const draw=t=>{ g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,gl.width,gl.height); g.lineCap='round'; g.lineJoin='round';
    const grow=.12+2.4*Math.pow(t,1.6);   // 髮絲 → 粗
    const gi=Math.min(1, .45+t*1.2);   // 玩家裂痕：觸發那一刻就亮，越來越亮
    for(const c of pcOf()){ const P=c.pts;
      for(let i=1;i<P.length;i++){ const lw=Math.max(.35, c.w*(1-(i/P.length)*.85));   // 同 crack() 的粗細漸細（原樣，不改）
        for(const [k,col] of [[7,`rgba(255,248,225,${(.10*gi).toFixed(3)})`],[3,`rgba(255,252,240,${(.45*gi).toFixed(3)})`],[1,`rgba(255,255,255,${(.97*gi).toFixed(3)})`]]){
          g.beginPath(); g.moveTo(P[i-1][0],P[i-1][1]); g.lineTo(P[i][0],P[i][1]); g.strokeStyle=col; g.lineWidth=Math.max(.6, lw*k); g.stroke(); } } }
    for(const h of (v.holes||[])){ const rr=7*(1+.4*gi), hg=g.createRadialGradient(h[0],h[1],0,h[0],h[1],rr*2.4);   // 12-06 Ray「上棺ADM觸發後再打出來的彈孔跟裂痕也要發光」：彈孔也亮（每格重讀 ⇒ 發光中新打的也亮）
      hg.addColorStop(0,`rgba(255,255,255,${(.95*gi).toFixed(3)})`); hg.addColorStop(.4,`rgba(255,252,240,${(.5*gi).toFixed(3)})`); hg.addColorStop(1,'rgba(255,245,215,0)');
      g.fillStyle=hg; g.beginPath(); g.arc(h[0],h[1],rr*2.4,0,Math.PI*2); g.fill(); }
    for(const p of paths){ const r=Math.min(1,Math.max(0,(t-p.delay)/.45)); if(r<=0 || p.pts.length<2) continue;   // 12-08：分岔在主幹超長後才長出 ⇒ len 負、只剩一點，跳過
      const n=Math.min(p.pts.length, Math.max(2,Math.ceil(p.pts.length*r))), w=p.w*grow;
      for(const [lw,col] of [[w*9,`rgba(255,248,225,${(.06+.14*t).toFixed(3)})`],[w*3.6,`rgba(255,252,240,${(.25+.3*t).toFixed(3)})`],[w,'rgba(255,255,255,.97)']]){
        g.beginPath(); g.moveTo(p.pts[0][0],p.pts[0][1]); for(let i=1;i<n;i++) g.lineTo(p.pts[i][0],p.pts[i][1]); g.strokeStyle=col; g.lineWidth=Math.max(.5,lw); g.stroke(); } }
    const rad=S*(.01+.16*Math.pow(t,2.2)), gr=g.createRadialGradient(core[0],core[1],0,core[0],core[1],rad*2.2);   // 打穿點：白光由一點往外滲
    gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.35,`rgba(255,253,240,${(.5+.5*t).toFixed(3)})`); gr.addColorStop(1,'rgba(255,245,215,0)');
    g.fillStyle=gr; g.beginPath(); g.arc(core[0],core[1],rad*2.2,0,Math.PI*2); g.fill(); };
  const tick=now=>{ if(broke || !el.isConnected) return; const t=Math.min(1,Math.max(0,(now-t0)/DUR));   // rAF 的 now 可能早於 t0 ⇒ 負數會讓 pow 變 NaN、整支 draw 丟例外（12-06 修）
    draw(t);
    const amp=1+t*t*10; el.style.transform=`translate(${((Math.random()-.5)*amp*2).toFixed(1)}px,${((Math.random()-.5)*amp*2).toFixed(1)}px)`;
    raf=requestAnimationFrame(tick); };
  raf=requestAnimationFrame(tick);
  if(hooks.quake) hooks.quake(true);
  v.cancelGlow=()=>{ broke=true; v.glowing=false; v.beamDead=true; cancelAnimationFrame(raf); if(hooks.quake) hooks.quake(null); el.style.transform=''; try{ gl.remove(); }catch(_){} };   // 清盤打碎（veilBreakNow）：光束作廢
  const pre=()=>{ if(broke) return; broke=true; v.glowing=false; cancelAnimationFrame(raf); if(hooks.quake) hooks.quake(null); el.style.transform=''; if(!el.isConnected) return;
    v.ctx.save(); v.ctx.setTransform(1,0,0,1,0,0); v.ctx.globalCompositeOperation='screen'; v.ctx.drawImage(gl,0,0,v.cv.width,v.cv.height); v.ctx.restore();   // 碎片也帶著發光的裂縫
    veilBreak(v, true); };
  /* 12-06 Ray「上棺存在時 不論 ADM 觸發 都在破的那一瞬間放光束從 53 格開始放」：卡上 crashAfterGlow ⇒ 棺後面不先播片；
     發光抖動跑完那一刻碎棺，碎的同一瞬間才開播光束片（crashClip.from＝53），扣血在開播那一刻。 */
  if(veilCfg() && veilCfg().crashAfterGlow){ setTimeout(()=>{ if(broke || !el.isConnected) return; pre(); hooks.crash(null); }, DUR); return; }
  hooks.crash(pre);
  setTimeout(pre, 4000);   // 保險：片子卡住也要碎
}
function veilClear(){ clearTimeout(armT); state.coffinVeilUp=false; if(!veil) return; cancelAnimationFrame(veil.raf); try{ veil.el.remove(); }catch(_){} veil=null; }

/* 盤面重建／戰鬥結束：不演、直接收（碎片與灰塵一起）。 */
export function clearAll(keepVeilFx){
  if(hooks.quake) hooks.quake(null);
  veilClear();
  coffins.forEach(c=>{ c.cells.forEach(x=>x.classList.remove('coffined')); try{ c.el.remove(); }catch(_){} });
  coffins = [];
  document.querySelectorAll('.coffin-shard,.coffin-dust,.coffin-chip,.coffin-crackcv').forEach(n=>{ if(keepVeilFx && n.closest && n.closest('#top')) return; n.remove(); });   // keepVeilFx：換盤時上棺剛打爆的碎片／灰塵（在 #top）讓它飛完
}
export function count(){ return coffins.length; }
