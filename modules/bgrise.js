/* ══════════════════════════════════════════════════════════════════════
   modules/bgrise.js —— 劇情背景「平台往上升」（12-15 A.L.：「快上船那一拍跟著鐵鍊音一起 背景的樹蔓開始往下移 表示平台上升了」）
   ──────────────────────────────────────────────────────────────────────
   作法：原圖拆成「後面的景」與「祭壇＋地板」。後面的景整張往下滑、沉到地板後面；
   它上面接的是同一張圖頂端那一段樹蔓（正、反相接，所以無縫），一直往下捲。從靜止慢慢加速，不跳圖。
   ⚠ 只在 `#storyBg` 還是那一張、而且舞台看得到的時候動（進戰鬥就停，回來接著捲）。收＝story.js 的 stopRise（換背景／換場／離場）。
   ⚠ 構圖比例一律照 `#storyBg` 的 object-fit:cover／object-position（同 bgAnimDraw 那把尺）。
   ══════════════════════════════════════════════════════════════════════ */
const D='resources/background/undercity/';
const RISE={ uc_altar_platform_glow:{ w:1536, h:1024, back:766, tile:680, fgY:340, v:120, ramp:4200,
  img:{ back:D+'uc_altar_rise_back.webp', tile:D+'uc_altar_rise_tile.webp', fg:D+'uc_altar_rise_fg.webp', glow:D+'uc_altar_rise_glow_v2.webp?v=6f909594' } } };
/* glow_v2（12-18 A.L.「升梯的背景有樹蔓白色殘影」）：舊的 glow 圖連後面的樹蔓也帶著一層暗影 —— 它是靜止的 screen 疊層，後景往下捲時就留成白色殘影。v2 只留綠光（g 明顯大於 r、b 的部分），其餘全黑。 */
let on=null;
const frac=(v,free)=>{ const s=String(v||'50%'); return s.endsWith('%') ? parseFloat(s)/100 : (free ? -parseFloat(s)/free : 0.5); };
export function riseAssets(stem){ const R=RISE[stem]; return R ? Object.values(R.img) : []; }
export function stopRise(){ if(!on) return; cancelAnimationFrame(on.raf); on.box.remove(); for(const e of on.hid||[]) e.style.visibility=''; on=null; }
/* run＝true：一開始就全速（打完那一場回來，平台早就在升了）。 */
export function startRise(img, stem, live, run){
  const R=RISE[stem]; if(!img || !R) return false;
  if(on && on.stem===stem) return true;
  stopRise();
  const box=document.createElement('div'); box.id='storyRise'; box.style.cssText='position:absolute;overflow:hidden;pointer-events:none;z-index:0;visibility:hidden;background:#000;';
  const sc=document.createElement('div'); sc.style.cssText='position:absolute;left:0;top:0;width:'+R.w+'px;height:'+R.h+'px;transform-origin:0 0;'; box.appendChild(sc);
  const mk=(css,p)=>{ const d=document.createElement('div'); d.style.cssText='position:absolute;left:0;width:100%;'+css; (p||sc).appendChild(d); return d; };
  const rear=mk('top:0;height:'+R.back+'px;overflow:hidden;');
  const tile=mk('top:'+(-R.tile)+'px;height:'+(R.back+R.tile*2)+'px;background:url("'+R.img.tile+'") repeat-y 0 0/'+R.w+'px '+R.tile+'px;will-change:transform;', rear);
  const back=mk('top:0;height:'+R.back+'px;background:url("'+R.img.back+'") no-repeat 0 0/'+R.w+'px '+R.back+'px;will-change:transform;', rear);
  mk('top:'+R.fgY+'px;height:'+(R.h-R.fgY)+'px;background:url("'+R.img.fg+'") no-repeat 0 0/'+R.w+'px '+(R.h-R.fgY)+'px;');
  const glow=mk('top:0;height:'+R.h+'px;background:url("'+R.img.glow+'") no-repeat 0 0/'+R.w+'px '+R.h+'px;mix-blend-mode:screen;');
  glow.animate([{ opacity:1 },{ opacity:0.72 },{ opacity:1 }],{ duration:3200, iterations:Infinity, easing:'ease-in-out' });
  const anim=img.parentNode.querySelector('.bg-anim'); (anim||img).after(box);
  const S=on={ stem, box, raf:0, last:0, t:run ? R.ramp : 0, d:run ? R.back : 0, ready:false };
  Promise.all(Object.values(R.img).map(u=>{ const i=new Image(); i.src=u; return i.decode().catch(()=>{}); })).then(()=>{ S.ready=true; });
  const tick=now=>{ if(on!==S) return; S.raf=requestAnimationFrame(tick);
    const dt=Math.min(60, now-(S.last||now)); S.last=now; if(!live() || !S.ready) return;
    const cs=getComputedStyle(img), W=img.offsetWidth, H=img.offsetHeight; if(!W||!H) return;
    const k=Math.max(W/R.w,H/R.h), pos=(cs.objectPosition||'50% 50%').split(/\s+/), fx=W-R.w*k, fy=H-R.h*k;
    const sig=[W,H,img.offsetLeft,img.offsetTop,cs.objectPosition].join();
    if(sig!==S.sig){ S.sig=sig; box.style.left=img.offsetLeft+'px'; box.style.top=img.offsetTop+'px'; box.style.width=W+'px'; box.style.height=H+'px';
      sc.style.transform='translate('+fx*frac(pos[0],-fx)+'px,'+fy*frac(pos[1],-fy)+'px) scale('+k+')'; }
    S.t+=dt; const u=Math.min(1,S.t/R.ramp), v=R.v*u*u*(3-2*u); S.d+=v*dt/1000;
    if(S.d<R.back+4) back.style.transform='translateY('+S.d.toFixed(1)+'px)'; else if(!S.gone){ S.gone=true; back.style.display='none'; }
    tile.style.transform='translateY('+(S.d%R.tile).toFixed(1)+'px)';
    if(box.style.visibility){ box.style.visibility='';
      /* 上升層接手之後底下的原圖（＋背景動畫層）一律藏起來（12-18 A.L.「升降梯上升時 背景舊樹蔓沒清乾淨」）：
         手機上縮放／微震只要差一點，原圖那一圈靜止的樹蔓就會從邊上露出來；藏掉就不可能露。stopRise 還原。 */
      S.hid=[img, ...img.parentNode.querySelectorAll('.bg-anim')]; for(const e of S.hid) e.style.visibility='hidden'; } };
  S.raf=requestAnimationFrame(tick);
  return true;
}
