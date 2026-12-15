/* ══ 咬合的水平衝擊（12-15 A.L.，樹寄生龍突襲：「加入咬合的水平衝擊特效」）══ 葉節點。
   從咬合點往左右兩側炸開：橫向白光一線 → 貼地的扁氣浪兩圈 → 兩側的塵浪＋橫向速度線＋碎石。一張 canvas 畫完就收。
   play({ at:[x,y] 敵窗比例, ms, rot }) —— rot＝頭歪的角度（度，正＝右邊低；12-15 A.L.「咬合衝擊是斜的 跟著頭的角度」），碎石照舊往地上掉 */
const cl=v=>Math.max(0,Math.min(1,v)), rnd=(a,b)=>a+Math.random()*(b-a), eo=v=>1-Math.pow(1-v,3);
let cv=null, raf=0;
export function clear(){ if(raf) cancelAnimationFrame(raf); raf=0; if(cv) cv.remove(); cv=null; }
export function play(o){
  const top=document.getElementById('top'); if(!top) return; clear();
  const W=top.clientWidth, H=top.clientHeight; if(!W) return; const d=Math.min(1.5,devicePixelRatio||1), MS=o.ms||620, X=W*o.at[0], Y=H*o.at[1], ROT=(o.rot||0)*Math.PI/180;
  cv=document.createElement('canvas'); cv.className='bite-shock'; cv.width=Math.round(W*d); cv.height=Math.round(H*d); cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:13;'; top.appendChild(cv);
  const g=cv.getContext('2d'), puff=document.createElement('canvas'); puff.width=puff.height=96; { const p=puff.getContext('2d'), q=p.createRadialGradient(48,48,4,48,48,48); q.addColorStop(0,'rgba(196,186,172,.75)'); q.addColorStop(.5,'rgba(150,142,134,.4)'); q.addColorStop(1,'rgba(120,114,108,0)'); p.fillStyle=q; p.fillRect(0,0,96,96); }
  const side=k=>k&1?1:-1;
  const D=Array.from({length:26},(_,k)=>({ s:side(k), v:rnd(.35,1.05), y:rnd(-.03,.05), r:rnd(.07,.17), up:rnd(.02,.10), t:rnd(0,.10) }));
  const L=Array.from({length:22},(_,k)=>({ s:side(k), v:rnd(.6,1.2), y:rnd(-.17,.07), l:rnd(.14,.34), w:rnd(1.2,3.6), t:rnd(0,.14) }));
  const C=Array.from({length:20},(_,k)=>({ s:side(k), v:rnd(.2,.75), h:rnd(.06,.24), r:rnd(.008,.024), a:rnd(0,6), c:['#8d858b','#6d666c','#57524f','#a8a09b'][k&3] }));
  const t0=performance.now();
  const step=now=>{ raf=0; const t=(now-t0)/MS; if(!cv || !cv.isConnected || t>=1){ clear(); return; }
    g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,W,H); g.save(); g.translate(X,Y); g.rotate(ROT); g.translate(-X,-Y);
    for(const q of D){ const u=cl((t-q.t)/(1-q.t)); if(!u) continue; const e=eo(u), r=W*q.r*(.6+e*1.5); g.globalAlpha=cl(u*8)*(1-u)*.95; g.drawImage(puff, X+q.s*q.v*W*.72*e-r, Y+q.y*H-q.up*H*e-r*.62, r*2, r*1.24); }
    g.globalCompositeOperation='lighter';
    for(const [dl,al] of [[0,.95],[.10,.6]]){ const u=cl((t-dl)/.6); if(!u || u>=1) continue; const e=eo(u), rx=W*(.06+e*.98), ry=H*(.008+e*.085);   // 貼地的扁氣浪：橫向遠大於縱向，左右最亮
      for(const [w,a] of [[H*.034*(1-u)+2,.28],[H*.010*(1-u)+1.2,1]]){ const q=g.createLinearGradient(X-rx,0,X+rx,0); q.addColorStop(0,'rgba(255,246,228,1)'); q.addColorStop(.3,'rgba(255,236,210,.35)'); q.addColorStop(.5,'rgba(255,236,210,.18)'); q.addColorStop(.7,'rgba(255,236,210,.35)'); q.addColorStop(1,'rgba(255,246,228,1)');
        g.globalAlpha=al*a*(1-u); g.strokeStyle=q; g.lineWidth=w; g.beginPath(); g.ellipse(X,Y,rx,ry,0,0,6.2832); g.stroke(); } }
    for(const q of L){ const u=cl((t-q.t)/.5); if(!u || u>=1) continue; const e=eo(u), a=X+q.s*W*(.05+q.v*e), b=a-q.s*W*q.l*(1-u*.5), y=Y+q.y*H; const c=g.createLinearGradient(b,0,a,0); c.addColorStop(0,'rgba(255,240,220,0)'); c.addColorStop(1,'rgba(255,248,236,.95)'); g.globalAlpha=1-u; g.strokeStyle=c; g.lineWidth=q.w; g.beginPath(); g.moveTo(b,y); g.lineTo(a,y); g.stroke(); }
    { const u=cl(t/.30); if(u<1){ const hw=W*(.25+eo(u)*.9), h=H*.030*(1-u)+1, c=g.createRadialGradient(0,0,0,0,0,1); c.addColorStop(0,'rgba(255,255,250,1)'); c.addColorStop(.35,'rgba(255,240,215,.6)'); c.addColorStop(1,'rgba(255,230,200,0)'); g.save(); g.translate(X,Y); g.scale(hw,h*2.2); g.globalAlpha=1-u*u; g.fillStyle=c; g.beginPath(); g.arc(0,0,1,0,6.2832); g.fill(); g.restore(); } }   // 咬合那一瞬的橫向白光
    g.restore(); g.globalCompositeOperation='source-over';
    for(const q of C){ const x=X+q.s*q.v*W*eo(t), y=Y-q.h*H*Math.sin(Math.PI*cl(t*1.25)), r=q.r*W; g.globalAlpha=cl((1-t)*4); g.save(); g.translate(x,y); g.rotate(q.a+q.s*t*9); g.fillStyle=q.c; g.beginPath(); g.moveTo(-r,-r*.5); g.lineTo(r*.6,-r*.8); g.lineTo(r,r*.4); g.lineTo(-r*.5,r*.7); g.closePath(); g.fill(); g.restore(); }
    g.globalAlpha=1; raf=requestAnimationFrame(step); };
  raf=requestAnimationFrame(step); }
